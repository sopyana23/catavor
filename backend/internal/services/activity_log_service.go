package services

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/csv"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"catavor-backend/internal/models"

	"github.com/rs/zerolog/log"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

const (
	auditChainLockKey    int64 = 72819401
	auditGenesisPrevHash       = "GENESIS"
	defaultTestHMACSeed        = "catavor-audit-chain-test-fallback-v1"
)

var (
	activityChainMu    sync.Mutex
	auditKeyMu         sync.RWMutex
	auditHMACKey       []byte
	auditVerifyKeys    [][]byte
	auditWriteFailures atomic.Uint64
)

func init() {
	envKey := strings.TrimSpace(os.Getenv("AUDIT_HMAC_KEY"))
	jwtSecret := strings.TrimSpace(os.Getenv("JWT_SECRET"))
	ConfigureAuditHMACKey(envKey, jwtSecret)
}

func deriveAuditKeyBytes(material string) []byte {
	sum := sha256.Sum256([]byte("catavor-audit-hmac-v1|" + strings.TrimSpace(material)))
	out := make([]byte, len(sum))
	copy(out, sum[:])
	return out
}

// DeriveAuditHMACDigestHex computes the one-way 64-hex SHA-256 HMAC key digest for a key material.
// Storing this digest in AUDIT_HMAC_LEGACY_DIGESTS allows verifying historical rows after key rotation
// without retaining the prior plaintext secret.
func DeriveAuditHMACDigestHex(material string) string {
	return hex.EncodeToString(deriveAuditKeyBytes(material))
}

func appendUniqueAuditKey(keys [][]byte, candidate []byte) [][]byte {
	if len(candidate) != sha256.Size {
		return keys
	}
	for _, existing := range keys {
		if hmac.Equal(existing, candidate) {
			return keys
		}
	}
	cp := make([]byte, len(candidate))
	copy(cp, candidate)
	return append(keys, cp)
}

// ConfigureAuditHMACKey configures the domain-separated HMAC-SHA256 signing key
// and verification key ring (supporting zero-downtime key rotation via
// AUDIT_HMAC_LEGACY_DIGESTS and AUDIT_HMAC_PREVIOUS_KEYS without mutating historical rows).
func ConfigureAuditHMACKey(explicitAuditKey, jwtSecret string) {
	explicit := strings.TrimSpace(explicitAuditKey)
	jwt := strings.TrimSpace(jwtSecret)
	material := explicit
	if material == "" {
		material = jwt
	}
	if material == "" {
		material = defaultTestHMACSeed
	}
	primary := deriveAuditKeyBytes(material)
	ring := appendUniqueAuditKey(nil, primary)

	// 1. One-way 64-hex SHA-256 digests of retired audit signing keys (preimage-resistant).
	for _, part := range strings.Split(os.Getenv("AUDIT_HMAC_LEGACY_DIGESTS"), ",") {
		clean := strings.TrimSpace(part)
		if len(clean) == sha256.Size*2 {
			if decoded, err := hex.DecodeString(clean); err == nil && len(decoded) == sha256.Size {
				ring = appendUniqueAuditKey(ring, decoded)
			}
		}
	}
	// 2. Optional previous raw audit keys (derived identically).
	for _, part := range strings.Split(os.Getenv("AUDIT_HMAC_PREVIOUS_KEYS"), ",") {
		clean := strings.TrimSpace(part)
		if clean != "" {
			ring = appendUniqueAuditKey(ring, deriveAuditKeyBytes(clean))
		}
	}
	// 3. Seamless read-only verification of legacy rows when migrating from JWT_SECRET -> AUDIT_HMAC_KEY.
	if explicit != "" && jwt != "" && explicit != jwt {
		ring = appendUniqueAuditKey(ring, deriveAuditKeyBytes(jwt))
	}

	auditKeyMu.Lock()
	auditHMACKey = primary
	auditVerifyKeys = ring
	auditKeyMu.Unlock()
}

func getAuditHMACKey() []byte {
	auditKeyMu.RLock()
	defer auditKeyMu.RUnlock()
	if len(auditHMACKey) == 0 {
		return deriveAuditKeyBytes(defaultTestHMACSeed)
	}
	out := make([]byte, len(auditHMACKey))
	copy(out, auditHMACKey)
	return out
}

func getAuditVerifyKeys() [][]byte {
	auditKeyMu.RLock()
	defer auditKeyMu.RUnlock()
	if len(auditVerifyKeys) == 0 {
		return [][]byte{deriveAuditKeyBytes(defaultTestHMACSeed)}
	}
	out := make([][]byte, len(auditVerifyKeys))
	for i, k := range auditVerifyKeys {
		cp := make([]byte, len(k))
		copy(cp, k)
		out[i] = cp
	}
	return out
}

func matchesAnyAuditKey(entry *models.ActivityLog, storedHash string, keys [][]byte) bool {
	storedBytes := []byte(storedHash)
	for _, k := range keys {
		computed := ComputeActivityHash(entry, k)
		if hmac.Equal([]byte(computed), storedBytes) {
			return true
		}
	}
	return false
}

// GetAuditWriteFailures returns the total count of failed audit persistence attempts since boot.
func GetAuditWriteFailures() uint64 {
	return auditWriteFailures.Load()
}

type RecordActivityParams struct {
	DB          *gorm.DB
	StoreID     *uint
	UserID      *uint
	ActorRole   string // "merchant" | "superadmin" | "system" | staff slug
	ActorName   string
	ActorEmail  string
	Action      string // e.g. "product.create", "product.price_change", "admin.broadcast_notification"
	Category    string // "security" | "catalog" | "store" | "billing" | "superadmin" | "moderation" | "system" | "market_intel"
	EntityType  string // "product", "store", "notification", "plan", "policy", "report", "user", "safe_domain", "user_session"
	EntityID    *uint
	EntityTitle string
	Description string
	Changes     interface{} // Struct or map that will be redacted and JSON-marshaled
	IPAddress   string
	UserAgent   string
}

// AuditChainReport describes cryptographic verification results across stored activity logs.
type AuditChainReport struct {
	Intact               bool   `json:"intact"`
	CheckedCount         int    `json:"checked_count"`
	ChainedCount         int    `json:"chained_count"`
	UnchainedLegacyCount int    `json:"unchained_legacy_count"`
	LastChainSeq         uint64 `json:"last_chain_seq"`
	HeadHash             string `json:"head_hash,omitempty"`
	BrokenAtID           *uint  `json:"broken_at_id,omitempty"`
	Reason               string `json:"reason"`
}

func isSensitiveAuditKey(key string) bool {
	k := strings.ToLower(strings.TrimSpace(key))
	if k == "" {
		return false
	}
	sensitiveTokens := []string{
		"password", "passwd", "passphrase", "secret", "token",
		"otp", "backup_code", "private_key", "api_key", "apikey",
		"authorization", "cookie", "credential", "smtp_pass", "webhook_secret",
	}
	for _, tok := range sensitiveTokens {
		if strings.Contains(k, tok) {
			return true
		}
	}
	return false
}

func redactAuditValue(v interface{}) interface{} {
	switch typed := v.(type) {
	case map[string]interface{}:
		out := make(map[string]interface{}, len(typed))
		for k, val := range typed {
			if isSensitiveAuditKey(k) {
				out[k] = "[REDACTED]"
			} else {
				out[k] = redactAuditValue(val)
			}
		}
		return out
	case map[string]string:
		out := make(map[string]interface{}, len(typed))
		for k, val := range typed {
			if isSensitiveAuditKey(k) {
				out[k] = "[REDACTED]"
			} else {
				out[k] = val
			}
		}
		return out
	case []interface{}:
		out := make([]interface{}, len(typed))
		for i, item := range typed {
			out[i] = redactAuditValue(item)
		}
		return out
	default:
		return v
	}
}

func sanitizeAuditChangesJSON(changes interface{}) datatypes.JSON {
	if changes == nil {
		return nil
	}
	rawBytes, err := json.Marshal(changes)
	if err != nil || len(rawBytes) == 0 || string(rawBytes) == "null" {
		return nil
	}
	var generic interface{}
	if err := json.Unmarshal(rawBytes, &generic); err != nil {
		return datatypes.JSON(rawBytes)
	}
	sanitized := redactAuditValue(generic)
	cleanBytes, err := json.Marshal(sanitized)
	if err != nil {
		return datatypes.JSON(rawBytes)
	}
	return datatypes.JSON(cleanBytes)
}

// canonicalJSONString produces deterministic sorted-key compact JSON so PostgreSQL JSONB
// and SQLite TEXT yield identical byte sequences when verifying hashes.
func canonicalJSONString(raw datatypes.JSON) string {
	trimmed := strings.TrimSpace(string(raw))
	if trimmed == "" || trimmed == "null" {
		return ""
	}
	var v interface{}
	if err := json.Unmarshal([]byte(trimmed), &v); err != nil {
		return trimmed
	}
	out, err := json.Marshal(v)
	if err != nil {
		return trimmed
	}
	return string(out)
}

func formatUintPtr(v *uint) string {
	if v == nil {
		return ""
	}
	return fmt.Sprintf("%d", *v)
}

func truncateString(s string, maxLen int) string {
	s = strings.TrimSpace(s)
	if maxLen <= 0 || len(s) <= maxLen {
		return s
	}
	r := []rune(s)
	if len(r) <= maxLen {
		return s
	}
	return string(r[:maxLen])
}

// ComputeActivityHash calculates the HMAC-SHA256 integrity digest linking an ActivityLog entry
// to the preceding entry in the chain.
func ComputeActivityHash(entry *models.ActivityLog, key []byte) string {
	if entry == nil {
		return ""
	}
	if len(key) == 0 {
		key = getAuditHMACKey()
	}
	prev := strings.TrimSpace(entry.PrevHash)
	if prev == "" {
		prev = auditGenesisPrevHash
	}
	ts := entry.CreatedAt.UTC().Truncate(time.Microsecond).Format("2006-01-02T15:04:05.000000Z")
	canonicalPayload := strings.Join([]string{
		fmt.Sprintf("%d", entry.ChainSeq),
		prev,
		ts,
		formatUintPtr(entry.StoreID),
		formatUintPtr(entry.UserID),
		strings.TrimSpace(entry.ActorRole),
		strings.TrimSpace(entry.ActorName),
		strings.TrimSpace(entry.ActorEmail),
		strings.TrimSpace(entry.Action),
		strings.TrimSpace(entry.Category),
		strings.TrimSpace(entry.EntityType),
		formatUintPtr(entry.EntityID),
		strings.TrimSpace(entry.EntityTitle),
		strings.TrimSpace(entry.Description),
		canonicalJSONString(entry.Changes),
		strings.TrimSpace(entry.IPAddress),
		strings.TrimSpace(entry.UserAgent),
	}, "\x1f")

	mac := hmac.New(sha256.New, key)
	mac.Write([]byte(canonicalPayload))
	return hex.EncodeToString(mac.Sum(nil))
}

// RecordActivity safely records an append-only, hash-chained audit entry.
// Callers inside critical ACID transactions should prefer RecordActivityErr so audit
// persistence failure rolls back the transaction cleanly.
func RecordActivity(params RecordActivityParams) {
	if err := RecordActivityErr(params); err != nil {
		auditWriteFailures.Add(1)
		log.Error().Err(err).Str("action", params.Action).Msg("Failed to persist activity log entry")
	}
}

// RecordActivityErr persists a sanitized, hash-chained audit trail record and returns any DB error.
func RecordActivityErr(params RecordActivityParams) error {
	if params.DB == nil {
		return nil
	}

	role := strings.TrimSpace(params.ActorRole)
	if role == "" {
		role = "merchant"
	}
	actorName := truncateString(params.ActorName, 255)
	if actorName == "" {
		actorName = "System"
	}
	actorEmail := truncateString(params.ActorEmail, 255)
	if actorEmail == "" {
		actorEmail = "system@catavor.com"
	}

	changesJSON := sanitizeAuditChangesJSON(params.Changes)
	now := time.Now().UTC().Truncate(time.Microsecond)

	activity := models.ActivityLog{
		StoreID:     params.StoreID,
		UserID:      params.UserID,
		ActorRole:   truncateString(role, 50),
		ActorName:   actorName,
		ActorEmail:  actorEmail,
		Action:      truncateString(params.Action, 100),
		Category:    truncateString(params.Category, 50),
		EntityType:  truncateString(params.EntityType, 50),
		EntityID:    params.EntityID,
		EntityTitle: truncateString(params.EntityTitle, 255),
		Description: strings.TrimSpace(params.Description),
		Changes:     changesJSON,
		IPAddress:   truncateString(params.IPAddress, 100),
		UserAgent:   truncateString(params.UserAgent, 512),
		CreatedAt:   now,
	}

	activityChainMu.Lock()
	defer activityChainMu.Unlock()

	err := params.DB.Transaction(func(tx *gorm.DB) error {
		if tx.Dialector.Name() == "postgres" {
			_ = tx.Exec("SELECT pg_advisory_xact_lock(?)", auditChainLockKey).Error
		}

		var prevRow struct {
			ChainSeq  uint64
			EntryHash string
		}
		err := tx.Model(&models.ActivityLog{}).
			Select("chain_seq, entry_hash").
			Where("entry_hash <> ''").
			Order("chain_seq DESC, id DESC").
			Limit(1).
			Take(&prevRow).Error
		if err != nil && err != gorm.ErrRecordNotFound {
			return err
		}

		// Also consult cold archive table so chain_seq never resets to 1 even if all hot rows were archived.
		if tx.Migrator().HasTable(&models.ArchivedActivityLog{}) {
			var archPrev struct {
				ChainSeq  uint64
				EntryHash string
			}
			archErr := tx.Model(&models.ArchivedActivityLog{}).
				Select("chain_seq, entry_hash").
				Where("entry_hash <> ''").
				Order("chain_seq DESC, original_id DESC").
				Limit(1).
				Take(&archPrev).Error
			if archErr == nil && strings.TrimSpace(archPrev.EntryHash) != "" {
				if err == gorm.ErrRecordNotFound || archPrev.ChainSeq > prevRow.ChainSeq {
					prevRow = archPrev
					err = nil
				}
			}
		}

		prevHash := auditGenesisPrevHash
		var nextSeq uint64 = 1
		if err == nil && strings.TrimSpace(prevRow.EntryHash) != "" {
			prevHash = strings.TrimSpace(prevRow.EntryHash)
			nextSeq = prevRow.ChainSeq + 1
		}

		activity.ChainSeq = nextSeq
		activity.PrevHash = prevHash
		activity.EntryHash = ComputeActivityHash(&activity, getAuditHMACKey())

		return tx.Create(&activity).Error
	})
	if err == nil && isCriticalPlatformAuditForTelegram(&activity) {
		snapshot := activity
		NotifyTelegramAdminAudit(&snapshot)
	}
	return err
}

// VerifyActivityLogChain verifies hash-chain continuity and per-row HMAC integrity.
// Unchained legacy rows before the first chained record are counted honestly in UnchainedLegacyCount;
// any unchained row injected AFTER the chain started is flagged as tampering.
func VerifyActivityLogChain(db *gorm.DB, limit int) (*AuditChainReport, error) {
	if db == nil {
		return nil, fmt.Errorf("database unavailable")
	}
	if limit <= 0 || limit > 20000 {
		limit = 5000
	}

	var hotRows []models.ActivityLog
	if err := db.Order("chain_seq DESC, id DESC").Limit(limit).Find(&hotRows).Error; err != nil {
		return nil, err
	}

	hasArchive := db.Migrator().HasTable(&models.ArchivedActivityLog{})
	rows := make([]models.ActivityLog, 0, len(hotRows))
	seenChained := make(map[uint64]bool, len(hotRows))
	for _, r := range hotRows {
		if r.ChainSeq > 0 {
			seenChained[r.ChainSeq] = true
		}
		rows = append(rows, r)
	}

	if hasArchive {
		var archRows []models.ArchivedActivityLog
		if err := db.Order("chain_seq DESC, original_id DESC").Limit(limit).Find(&archRows).Error; err != nil {
			return nil, err
		}
		for _, a := range archRows {
			if a.ChainSeq > 0 && seenChained[a.ChainSeq] {
				continue
			}
			if a.ChainSeq > 0 {
				seenChained[a.ChainSeq] = true
			}
			rows = append(rows, models.ActivityLog{
				ID:          a.OriginalID,
				StoreID:     a.StoreID,
				UserID:      a.UserID,
				ActorRole:   a.ActorRole,
				ActorName:   a.ActorName,
				ActorEmail:  a.ActorEmail,
				Action:      a.Action,
				Category:    a.Category,
				EntityType:  a.EntityType,
				EntityID:    a.EntityID,
				EntityTitle: a.EntityTitle,
				Description: a.Description,
				Changes:     a.Changes,
				IPAddress:   a.IPAddress,
				UserAgent:   a.UserAgent,
				ChainSeq:    a.ChainSeq,
				PrevHash:    a.PrevHash,
				EntryHash:   a.EntryHash,
				CreatedAt:   a.CreatedAt,
			})
		}
	}

	// Sort descending to keep the newest `limit` head window, then reverse to chronological ascending order.
	sort.Slice(rows, func(i, j int) bool {
		if rows[i].ChainSeq != rows[j].ChainSeq {
			return rows[i].ChainSeq > rows[j].ChainSeq
		}
		return rows[i].ID > rows[j].ID
	})
	if len(rows) > limit {
		rows = rows[:limit]
	}
	for i, j := 0, len(rows)-1; i < j; i, j = i+1, j-1 {
		rows[i], rows[j] = rows[j], rows[i]
	}

	report := &AuditChainReport{
		Intact: true,
		Reason: "Rantai integritas audit trail utuh dan terverifikasi.",
	}
	if len(rows) == 0 {
		report.Reason = "Belum ada rekaman audit pada basis data."
		return report, nil
	}

	verifyKeys := getAuditVerifyKeys()
	chainStarted := false
	expectedPrev := auditGenesisPrevHash
	var expectedSeq uint64 = 1

	lookupPredecessorHash := func(seq uint64) (string, bool) {
		var hotPred struct {
			EntryHash string
		}
		if err := db.Model(&models.ActivityLog{}).Select("entry_hash").Where("chain_seq = ? AND entry_hash <> ''", seq).Take(&hotPred).Error; err == nil && strings.TrimSpace(hotPred.EntryHash) != "" {
			return strings.TrimSpace(hotPred.EntryHash), true
		}
		if hasArchive {
			var archPred struct {
				EntryHash string
			}
			if err := db.Model(&models.ArchivedActivityLog{}).Select("entry_hash").Where("chain_seq = ? AND entry_hash <> ''", seq).Take(&archPred).Error; err == nil && strings.TrimSpace(archPred.EntryHash) != "" {
				return strings.TrimSpace(archPred.EntryHash), true
			}
		}
		return "", false
	}

	for i := range rows {
		r := rows[i]
		report.CheckedCount++

		if strings.TrimSpace(r.EntryHash) == "" {
			if chainStarted {
				idCopy := r.ID
				report.Intact = false
				report.BrokenAtID = &idCopy
				report.Reason = fmt.Sprintf("Anomali: baris log #%d tidak memiliki tanda tangan hash setelah rantai audit aktif.", r.ID)
				return report, nil
			}
			report.UnchainedLegacyCount++
			continue
		}

		if !chainStarted {
			chainStarted = true
			// Support windowed head verification starting past seq=1; validate against immediate predecessor
			// across activity_logs / archived_activity_logs whenever that predecessor exists in DB.
			if r.ChainSeq > 1 && r.PrevHash != auditGenesisPrevHash {
				if predHash, found := lookupPredecessorHash(r.ChainSeq - 1); found {
					expectedSeq = r.ChainSeq
					expectedPrev = predHash
				} else {
					expectedSeq = r.ChainSeq
					expectedPrev = r.PrevHash
				}
			}
		}

		if r.ChainSeq != expectedSeq {
			idCopy := r.ID
			report.Intact = false
			report.BrokenAtID = &idCopy
			report.Reason = fmt.Sprintf("Urutan rantai terputus pada log #%d (expected chain_seq=%d, got=%d).", r.ID, expectedSeq, r.ChainSeq)
			return report, nil
		}

		if r.PrevHash != expectedPrev {
			idCopy := r.ID
			report.Intact = false
			report.BrokenAtID = &idCopy
			report.Reason = fmt.Sprintf("Hash tautan sebelumnya tidak cocok pada log #%d (indikasi penyisipan/penghapusan baris).", r.ID)
			return report, nil
		}

		if !matchesAnyAuditKey(&r, r.EntryHash, verifyKeys) {
			idCopy := r.ID
			report.Intact = false
			report.BrokenAtID = &idCopy
			report.Reason = fmt.Sprintf("Integritas isi log #%d gagal diverifikasi (indikasi modifikasi data di basis data).", r.ID)
			return report, nil
		}

		report.ChainedCount++
		report.LastChainSeq = r.ChainSeq
		report.HeadHash = r.EntryHash
		expectedPrev = r.EntryHash
		expectedSeq = r.ChainSeq + 1
	}

	if report.ChainedCount == 0 && report.UnchainedLegacyCount > 0 {
		report.Reason = fmt.Sprintf("Seluruh %d rekaman berasal dari baseline lama sebelum aktivasi hash-chain.", report.UnchainedLegacyCount)
	}
	return report, nil
}

// CleanOldActivityLogs archives stale operational logs into archived_activity_logs before
// removing them from hot activity_logs:
// - Free stores (>90 days): operational catalog/store logs (never deletes security/superadmin/billing/moderation prematurely).
// - All records (>365 days): moved to archived_activity_logs before hot pruning.
func CleanOldActivityLogs(db *gorm.DB) (processed int64, cycleErr error) {
	defer func() { observeCycle("activity_log_cleaner", 24*time.Hour, processed, cycleErr) }()
	if db == nil {
		return 0, fmt.Errorf("database unavailable")
	}
	now := time.Now().UTC()
	freeCutoff := now.AddDate(0, 0, -90)
	globalCutoff := now.AddDate(0, 0, -365)

	// Only delete records returned by this transaction's successful archive insert.
	// A missing table, conflicting original_id or failed copy must leave the hot log intact.
	const columns = `store_id, user_id, actor_role, actor_name, actor_email, action, category,
		entity_type, entity_id, entity_title, description, changes, ip_address, user_agent,
		chain_seq, prev_hash, entry_hash, created_at`
	err := db.Transaction(func(tx *gorm.DB) error {
		var ids []uint
		if err := tx.Raw(`
			INSERT INTO archived_activity_logs (original_id, `+columns+`, archived_at)
			SELECT id, `+columns+`, ? FROM activity_logs
			WHERE created_at < ? OR (
				created_at < ?
				AND category NOT IN ('security', 'superadmin', 'billing', 'moderation')
				AND store_id IN (SELECT id FROM stores WHERE plan = 'free' OR plan IS NULL)
			)
			RETURNING original_id`, now, globalCutoff, freeCutoff).Scan(&ids).Error; err != nil {
			return fmt.Errorf("archive activity logs: %w", err)
		}
		if len(ids) == 0 {
			return nil
		}
		if tx.Dialector.Name() == "postgres" {
			if err := tx.Exec("SET LOCAL catavor.audit_retention_purge = 'authorized'").Error; err != nil {
				return err
			}
			if err := tx.Exec(`
				WITH affected_days AS (
					SELECT DISTINCT date_trunc('day', a.created_at) AS day_start
					FROM archived_activity_logs a JOIN activity_logs h ON h.id = a.original_id
					WHERE a.archived_at = ? AND a.action = 'product.price_change'
				)
				INSERT INTO store_daily_audience_metrics (store_id, date, dimension_type, dimension_value, views, unique_visitors, total_actions, created_at, updated_at)
				SELECT 0, TO_CHAR(d.day_start, 'YYYY-MM-DD'), 'hist_price_chg', 'catalog|price_change',
					COUNT(*), COUNT(DISTINCT a.store_id), COUNT(*), NOW(), NOW()
				FROM affected_days d JOIN archived_activity_logs a
					ON a.created_at >= d.day_start AND a.created_at < d.day_start + INTERVAL '1 day'
				WHERE a.action = 'product.price_change'
				GROUP BY d.day_start
				ON CONFLICT (store_id, date, dimension_type, dimension_value) DO UPDATE SET
					views = EXCLUDED.views,
					unique_visitors = EXCLUDED.unique_visitors,
					total_actions = EXCLUDED.total_actions,
					updated_at = NOW()`, now).Error; err != nil {
				return fmt.Errorf("aggregate archived price changes: %w", err)
			}
		}
		for len(ids) > 0 {
			batch := ids[:min(len(ids), 500)]
			result := tx.Where("id IN ?", batch).Delete(&models.ActivityLog{})
			if result.Error != nil {
				return result.Error
			}
			if result.RowsAffected != int64(len(batch)) {
				return fmt.Errorf("activity log archive and deletion counts differ")
			}
			processed += result.RowsAffected
			ids = ids[len(batch):]
		}
		return nil
	})
	if err != nil {
		return 0, err
	}
	return processed, nil
}

// StartActivityLogCleaner starts the periodic background cleaner goroutine.
func StartActivityLogCleaner(ctx context.Context, db *gorm.DB, interval time.Duration) {
	SafeGo("activity_log_cleaner", func() {
		runClean := func(stage string) {
			_ = GuardCycle("activity_log_cleaner", func() error {
				purged, err := CleanOldActivityLogs(db)
				if err == nil && purged > 0 {
					log.Info().Str("stage", stage).Int64("purged_count", purged).Msg("Activity logs archival cleanup completed")
				}
				return err
			})
		}

		runClean("boot")

		ticker := time.NewTicker(interval)
		defer ticker.Stop()

		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				runClean("periodic")
			}
		}
	})
}

// ExportActivityLogsCSV writes audit log entries as UTF-8 BOM Excel-safe CSV with formula neutralization.
func ExportActivityLogsCSV(w io.Writer, logs []models.ActivityLog, tz ...string) error {
	if _, err := w.Write([]byte{0xEF, 0xBB, 0xBF}); err != nil {
		return err
	}
	cw := csv.NewWriter(w)
	defer cw.Flush()

	targetTz := DefaultStoreTimezone
	if len(tz) > 0 && strings.TrimSpace(tz[0]) != "" {
		targetTz = tz[0]
	}
	loc, normTz := ResolveLocationByIANA(targetTz)
	tzLabel := TimezoneShortLabel(normTz)

	header := []string{
		"ID", "ChainSeq", fmt.Sprintf("Waktu_Lokal (%s)", tzLabel), "Waktu_UTC", "Kategori", "Aksi",
		"Peran_Aktor", "Nama_Aktor", "Email_Aktor", "Store_ID",
		"Entitas", "ID_Entitas", "Judul_Entitas", "Deskripsi",
		"IP_Address", "User_Agent", "Prev_Hash", "Entry_Hash",
	}
	if err := cw.Write(header); err != nil {
		return err
	}

	for _, l := range logs {
		row := []string{
			fmt.Sprintf("%d", l.ID),
			fmt.Sprintf("%d", l.ChainSeq),
			SanitizeCSVField(FormatTimestampInTimezone(l.CreatedAt, loc.String(), "2006-01-02 15:04:05")),
			SanitizeCSVField(l.CreatedAt.UTC().Format(time.RFC3339)),
			SanitizeCSVField(l.Category),
			SanitizeCSVField(l.Action),
			SanitizeCSVField(l.ActorRole),
			SanitizeCSVField(l.ActorName),
			SanitizeCSVField(l.ActorEmail),
			SanitizeCSVField(formatUintPtr(l.StoreID)),
			SanitizeCSVField(l.EntityType),
			SanitizeCSVField(formatUintPtr(l.EntityID)),
			SanitizeCSVField(l.EntityTitle),
			SanitizeCSVField(l.Description),
			SanitizeCSVField(l.IPAddress),
			SanitizeCSVField(l.UserAgent),
			SanitizeCSVField(l.PrevHash),
			SanitizeCSVField(l.EntryHash),
		}
		if err := cw.Write(row); err != nil {
			return err
		}
	}

	cw.Flush()
	return cw.Error()
}
