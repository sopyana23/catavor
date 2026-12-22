package services

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"sync"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/rs/zerolog/log"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

const (
	TelegramCatTransaction    = "transaction"
	TelegramCatRegistration   = "registration"
	TelegramCatSupport        = "support"
	TelegramCatModeration     = "moderation"
	TelegramCatSystemError    = "system_error"
	TelegramCatSecurityAudit  = "security_audit"
	TelegramCatDatabaseBackup = "database_backup"
	TelegramCatTest           = "test"

	TelegramDispatchSmartDigest  = "smart_digest"
	TelegramDispatchInstantPaced = "instant_paced"

	TelegramSeverityInfo     = "info"
	TelegramSeverityWarning  = "warning"
	TelegramSeverityCritical = "critical"

	DefaultTelegramGroupIntervalMs = 3500
	MinTelegramGroupIntervalMs     = 1500
	MaxTelegramGroupIntervalMs     = 60000
	DefaultTelegramBurstWindowSec  = 20
	MinTelegramBurstWindowSec      = 5
	MaxTelegramBurstWindowSec      = 300
	DefaultTelegramBotSpacingMs    = 120
	DefaultTelegramSentRetention   = 30
	DefaultTelegramFailedRetention = 60
	maxTelegramBatchItemsStored    = 25
)

// TelegramEventCategoryMeta describes a routable event category shown in Admin Pengelola.
type TelegramEventCategoryMeta struct {
	Code        string `json:"code"`
	Label       string `json:"label"`
	Description string `json:"description"`
}

// TelegramEventCatalog returns the canonical list of routable Telegram notification categories.
func TelegramEventCatalog() []TelegramEventCategoryMeta {
	return []TelegramEventCategoryMeta{
		{
			Code:        TelegramCatTransaction,
			Label:       "Transaksi & Billing",
			Description: "Pembayaran langganan, iklan, verifikasi bukti manual, dan penolakan tagihan.",
		},
		{
			Code:        TelegramCatRegistration,
			Label:       "Registrasi Merchant",
			Description: "Pendaftaran akun dan katalog toko baru melalui email maupun Google SSO.",
		},
		{
			Code:        TelegramCatSupport,
			Label:       "Tiket Bantuan & SLA",
			Description: "Tiket helpdesk baru, balasan merchant, dan peringatan pelanggaran target SLA.",
		},
		{
			Code:        TelegramCatModeration,
			Label:       "Laporan & Moderasi",
			Description: "Laporan pelanggaran, keputusan moderasi (peringatan/suspend/banned/pulihkan), dan hasil banding kepatuhan.",
		},
		{
			Code:        TelegramCatSystemError,
			Label:       "Error Sistem & Webhook",
			Description: "Panic recovery, alert infrastruktur VPS (Prometheus Alertmanager & Healthcheck), kegagalan transaksi DB/ekspor, dan anomali webhook pembayaran.",
		},
		{
			Code:        TelegramCatSecurityAudit,
			Label:       "Keamanan & Audit Staf",
			Description: "Lockout brute-force login serta aksi kritis Admin Pengelola (RBAC, suspend, kebijakan, pengaturan).",
		},
		{
			Code:        TelegramCatDatabaseBackup,
			Label:       "Backup Database",
			Description: "Laporan kritis eksekusi backup database terjadwal (sukses maupun gagal), verifikasi enkripsi GPG/R2/PITR, dan peringatan keterlambatan jadwal backup.",
		},
		{
			Code:        TelegramCatTest,
			Label:       "Pesan Uji Coba",
			Description: "Pesan uji koneksi dan verifikasi pengiriman bot/grup/topik Telegram dari panel admin.",
		},
	}
}

// NormalizeTelegramEventCategories filters and deduplicates category codes against the canonical catalog.
func NormalizeTelegramEventCategories(raw []string) []string {
	allowed := map[string]bool{
		TelegramCatTransaction:    true,
		TelegramCatRegistration:   true,
		TelegramCatSupport:        true,
		TelegramCatModeration:     true,
		TelegramCatSystemError:    true,
		TelegramCatSecurityAudit:  true,
		TelegramCatDatabaseBackup: true,
		TelegramCatTest:           true,
	}
	seen := make(map[string]bool, len(raw))
	out := make([]string, 0, len(raw))
	for _, item := range raw {
		code := strings.ToLower(strings.TrimSpace(item))
		if allowed[code] && !seen[code] {
			seen[code] = true
			out = append(out, code)
		}
	}
	return out
}

// TelegramEventCategoryLabel resolves a human-readable Indonesian label for a category code.
func TelegramEventCategoryLabel(code string) string {
	switch strings.ToLower(strings.TrimSpace(code)) {
	case TelegramCatTransaction:
		return "Transaksi & Billing"
	case TelegramCatRegistration:
		return "Registrasi Merchant"
	case TelegramCatSupport:
		return "Tiket Bantuan & SLA"
	case TelegramCatModeration:
		return "Laporan & Moderasi"
	case TelegramCatSystemError:
		return "Error Sistem & Webhook"
	case TelegramCatSecurityAudit:
		return "Keamanan & Audit Staf"
	case TelegramCatDatabaseBackup:
		return "Backup Database"
	case TelegramCatTest:
		return "Pesan Uji Coba"
	default:
		return strings.ToUpper(strings.TrimSpace(code))
	}
}

// NormalizeTelegramMinSeverity canonicalizes a severity threshold ('info' | 'warning' | 'critical').
func NormalizeTelegramMinSeverity(raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case TelegramSeverityCritical, "critical_only", "error":
		return TelegramSeverityCritical
	case TelegramSeverityWarning, "warn", "warning_critical", "warning_plus":
		return TelegramSeverityWarning
	default:
		return TelegramSeverityInfo
	}
}

// TelegramSeverityRank maps canonical severities onto an ordered integer scale.
func TelegramSeverityRank(sev string) int {
	switch NormalizeTelegramMinSeverity(sev) {
	case TelegramSeverityCritical:
		return 3
	case TelegramSeverityWarning:
		return 2
	default:
		return 1
	}
}

// TelegramSeverityMatchesMin reports whether eventSeverity meets or exceeds minSeverity.
func TelegramSeverityMatchesMin(eventSeverity, minSeverity string) bool {
	return TelegramSeverityRank(eventSeverity) >= TelegramSeverityRank(minSeverity)
}

// TelegramEventInput carries a normalized event to be routed and persisted into telegram_outbox_logs.
type TelegramEventInput struct {
	Category     string
	EventKey     string
	Severity     string
	DedupKey     string
	DedupWindow  time.Duration
	Title        string
	ShortSummary string
	MessageText  string
}

// TelegramBatchItem stores a single event entry inside a Smart Burst Digest payload.
type TelegramBatchItem struct {
	At      string `json:"at"`
	Title   string `json:"title"`
	Summary string `json:"summary"`
}

type resolvedTelegramRoute struct {
	BotID          uint
	BotName        string
	BotUsername    string
	TokenEncrypted string
	GroupID        uint
	GroupName      string
	ChatID         string
	MinIntervalMs  int
	TopicID        uint
	TopicName      string
	ThreadID       int
	DispatchMode   string
	BurstWindowSec int
	MinSeverity    string
}

type telegramOutboxEngine struct {
	db          *gorm.DB
	keyMaterial string

	routeMu       sync.RWMutex
	routeLoadedAt time.Time
	hasAnyBots    bool
	routesByCat   map[string][]resolvedTelegramRoute

	paceMu          sync.Mutex
	lastGroupSentAt map[string]time.Time
	lastBotSentAt   map[uint]time.Time

	triggerCh chan struct{}
	stopCh    chan struct{}
	doneCh    chan struct{}
	stopOnce  sync.Once
}

var (
	telegramOutboxMu     sync.RWMutex
	globalTelegramOutbox *telegramOutboxEngine
)

// InitTelegramOutbox starts the DB-backed transactional Telegram outbox worker.
func InitTelegramOutbox(db *gorm.DB, cfg *config.Config) {
	if db == nil {
		return
	}
	mfaKey, jwtSecret := "", ""
	if cfg != nil {
		mfaKey = cfg.MFAEncryptionKey
		jwtSecret = cfg.JWTSecret
	}
	keyMat := security.ResolveTelegramKeyMaterial(mfaKey, jwtSecret)

	eng := &telegramOutboxEngine{
		db:              db,
		keyMaterial:     keyMat,
		routesByCat:     make(map[string][]resolvedTelegramRoute),
		lastGroupSentAt: make(map[string]time.Time),
		lastBotSentAt:   make(map[uint]time.Time),
		triggerCh:       make(chan struct{}, 64),
		stopCh:          make(chan struct{}),
		doneCh:          make(chan struct{}),
	}

	telegramOutboxMu.Lock()
	prev := globalTelegramOutbox
	globalTelegramOutbox = eng
	telegramOutboxMu.Unlock()

	if prev != nil {
		prev.stop(2 * time.Second)
	}

	go eng.runLoop()
	log.Info().Msg("Telegram Transactional Outbox & Anti-Spam Pacing Worker initialized successfully")
}

// ConfigureTelegramOutboxForTest attaches a synchronous DB-backed engine without launching background goroutines.
func ConfigureTelegramOutboxForTest(db *gorm.DB, keyMaterial string) {
	eng := &telegramOutboxEngine{
		db:              db,
		keyMaterial:     security.ResolveTelegramKeyMaterial(keyMaterial, ""),
		routesByCat:     make(map[string][]resolvedTelegramRoute),
		lastGroupSentAt: make(map[string]time.Time),
		lastBotSentAt:   make(map[uint]time.Time),
		triggerCh:       make(chan struct{}, 64),
	}
	telegramOutboxMu.Lock()
	prev := globalTelegramOutbox
	globalTelegramOutbox = eng
	telegramOutboxMu.Unlock()
	if prev != nil && prev.stopCh != nil {
		prev.stop(1 * time.Second)
	}
}

// ResetTelegramOutboxForTest tears down any test engine so legacy .env tests stay isolated.
func ResetTelegramOutboxForTest() {
	telegramOutboxMu.Lock()
	prev := globalTelegramOutbox
	globalTelegramOutbox = nil
	telegramOutboxMu.Unlock()
	if prev != nil && prev.stopCh != nil {
		prev.stop(1 * time.Second)
	}
}

func getTelegramOutboxEngine() *telegramOutboxEngine {
	telegramOutboxMu.RLock()
	defer telegramOutboxMu.RUnlock()
	return globalTelegramOutbox
}

func (e *telegramOutboxEngine) stop(timeout time.Duration) {
	if e == nil || e.stopCh == nil || e.doneCh == nil {
		return
	}
	e.stopOnce.Do(func() {
		close(e.stopCh)
	})
	select {
	case <-e.doneCh:
	case <-time.After(timeout):
	}
}

// ShutdownTelegramOutbox drains/stops the DB-backed Telegram outbox worker cleanly.
func ShutdownTelegramOutbox(ctx context.Context) {
	eng := getTelegramOutboxEngine()
	if eng == nil || eng.stopCh == nil || eng.doneCh == nil {
		return
	}
	eng.stopOnce.Do(func() {
		close(eng.stopCh)
	})
	select {
	case <-eng.doneCh:
	case <-ctx.Done():
	}
}

// InvalidateTelegramRoutingCache forces the routing cache to reload on next dispatch.
func InvalidateTelegramRoutingCache() {
	eng := getTelegramOutboxEngine()
	if eng == nil {
		return
	}
	eng.routeMu.Lock()
	eng.routeLoadedAt = time.Time{}
	eng.routeMu.Unlock()
}

// TriggerTelegramOutboxWorker signals the outbox worker immediately (non-blocking).
func TriggerTelegramOutboxWorker() {
	eng := getTelegramOutboxEngine()
	if eng == nil || eng.triggerCh == nil {
		return
	}
	select {
	case eng.triggerCh <- struct{}{}:
	default:
	}
}

func (e *telegramOutboxEngine) runLoop() {
	defer func() {
		if r := recover(); r != nil {
			log.Error().Interface("panic", r).Msg("telegram-outbox: worker panic recovered")
		}
		close(e.doneCh)
	}()

	ticker := time.NewTicker(1500 * time.Millisecond)
	defer ticker.Stop()

	for {
		select {
		case <-e.triggerCh:
			if processed, err := e.processBatch(time.Now().UTC()); processed > 0 || err != nil {
				observeCycle("telegram_outbox", 1500*time.Millisecond, int64(processed), err)
			}
		case <-ticker.C:
			if processed, err := e.processBatch(time.Now().UTC()); processed > 0 || err != nil {
				observeCycle("telegram_outbox", 1500*time.Millisecond, int64(processed), err)
			}
		case <-e.stopCh:
			_, _ = e.processBatch(time.Now().UTC())
			return
		}
	}
}

func (e *telegramOutboxEngine) loadRoutes(now time.Time) (bool, map[string][]resolvedTelegramRoute) {
	e.routeMu.RLock()
	if !e.routeLoadedAt.IsZero() && now.Sub(e.routeLoadedAt) < 30*time.Second {
		hasBots := e.hasAnyBots
		routes := e.routesByCat
		e.routeMu.RUnlock()
		return hasBots, routes
	}
	e.routeMu.RUnlock()

	if e.db == nil || !e.db.Migrator().HasTable(&models.TelegramBot{}) || !e.db.Migrator().HasTable(&models.TelegramTopic{}) {
		return false, nil
	}

	var botCount int64
	if err := e.db.Model(&models.TelegramBot{}).Count(&botCount).Error; err != nil {
		return false, nil
	}
	if botCount == 0 {
		e.routeMu.Lock()
		e.hasAnyBots = false
		e.routesByCat = make(map[string][]resolvedTelegramRoute)
		e.routeLoadedAt = now
		e.routeMu.Unlock()
		return false, nil
	}

	var bots []models.TelegramBot
	_ = e.db.Where("is_active = ?", true).Find(&bots).Error
	botMap := make(map[uint]models.TelegramBot, len(bots))
	for _, b := range bots {
		botMap[b.ID] = b
	}

	var groups []models.TelegramGroup
	_ = e.db.Where("is_active = ?", true).Find(&groups).Error
	groupMap := make(map[uint]models.TelegramGroup, len(groups))
	for _, g := range groups {
		groupMap[g.ID] = g
	}

	var topics []models.TelegramTopic
	_ = e.db.Where("is_active = ?", true).Find(&topics).Error

	byCat := make(map[string][]resolvedTelegramRoute)
	for _, t := range topics {
		g, ok := groupMap[t.GroupID]
		if !ok {
			continue
		}
		effBotID := g.DefaultBotID
		if t.BotOverrideID != nil && *t.BotOverrideID > 0 {
			effBotID = *t.BotOverrideID
		}
		b, ok := botMap[effBotID]
		if !ok {
			continue
		}

		var cats []string
		if len(t.EventCategories) > 0 {
			_ = json.Unmarshal(t.EventCategories, &cats)
		}
		cats = NormalizeTelegramEventCategories(cats)
		if len(cats) == 0 {
			continue
		}

		minInt := g.MinIntervalMs
		if minInt < MinTelegramGroupIntervalMs {
			minInt = DefaultTelegramGroupIntervalMs
		}
		mode := t.DispatchMode
		if mode != TelegramDispatchInstantPaced {
			mode = TelegramDispatchSmartDigest
		}
		burstSec := t.BurstWindowSec
		if burstSec < MinTelegramBurstWindowSec || burstSec > MaxTelegramBurstWindowSec {
			burstSec = DefaultTelegramBurstWindowSec
		}

		route := resolvedTelegramRoute{
			BotID:          b.ID,
			BotName:        b.Name,
			BotUsername:    b.BotUsername,
			TokenEncrypted: b.TokenEncrypted,
			GroupID:        g.ID,
			GroupName:      g.Name,
			ChatID:         g.ChatID,
			MinIntervalMs:  minInt,
			TopicID:        t.ID,
			TopicName:      t.Name,
			ThreadID:       t.ThreadID,
			DispatchMode:   mode,
			BurstWindowSec: burstSec,
			MinSeverity:    NormalizeTelegramMinSeverity(t.MinSeverity),
		}
		for _, c := range cats {
			byCat[c] = append(byCat[c], route)
		}
	}

	e.routeMu.Lock()
	e.hasAnyBots = true
	e.routesByCat = byCat
	e.routeLoadedAt = now
	e.routeMu.Unlock()
	return true, byCat
}

func buildDigestMessageText(category, topicName string, items []TelegramBatchItem, totalCount int) string {
	var b strings.Builder
	fmt.Fprintf(&b, "[RINGKASAN ANTI-SPAM · %d KEJADIAN — %s]\n", totalCount, TelegramEventCategoryLabel(category))
	if strings.TrimSpace(topicName) != "" {
		fmt.Fprintf(&b, "Topik: %s\n", topicName)
	}
	b.WriteString("\n")
	shown := len(items)
	if shown > 12 {
		shown = 12
	}
	for i := 0; i < shown; i++ {
		it := items[i]
		line := strings.TrimSpace(it.Summary)
		if line == "" {
			line = strings.TrimSpace(it.Title)
		}
		fmt.Fprintf(&b, "%d. [%s] %s\n", i+1, it.At, truncateTextForAlert(line, 160))
	}
	if totalCount > shown {
		fmt.Fprintf(&b, "... dan %d kejadian lainnya (detail lengkap tersimpan di database Admin Pengelola).\n", totalCount-shown)
	}
	fmt.Fprintf(&b, "\nDiperbarui: %s", wibTimestampNow())
	return b.String()
}

// DispatchTelegramEvent persists and routes an event through dynamic DB Telegram bots/groups/topics.
// Returns true when dynamic DB configuration is active (whether >=1 topics matched or all were muted),
// and returns false ONLY when zero bots exist in DB so legacy .env fallback remains intact.
func DispatchTelegramEvent(ev TelegramEventInput) bool {
	eng := getTelegramOutboxEngine()
	if eng == nil || eng.db == nil || strings.TrimSpace(ev.MessageText) == "" {
		return false
	}

	now := time.Now().UTC()
	hasBots, routesByCat := eng.loadRoutes(now)
	if !hasBots {
		return false
	}

	cat := strings.ToLower(strings.TrimSpace(ev.Category))
	routes := routesByCat[cat]
	if len(routes) == 0 {
		return true
	}

	sev := NormalizeTelegramMinSeverity(ev.Severity)
	title := truncateTextForAlert(ev.Title, 190)
	if title == "" {
		title = TelegramEventCategoryLabel(cat)
	}
	shortSummary := truncateTextForAlert(ev.ShortSummary, 180)
	if shortSummary == "" {
		shortSummary = truncateTextForAlert(ev.MessageText, 180)
	}
	dedupKey := truncateTextForAlert(ev.DedupKey, 185)
	if dedupKey == "-" {
		dedupKey = ""
	}

	enqueuedAny := false
	for _, route := range routes {
		if !TelegramSeverityMatchesMin(sev, route.MinSeverity) {
			continue
		}
		if dedupKey != "" && ev.DedupWindow > 0 {
			var dupCount int64
			_ = eng.db.Model(&models.TelegramOutboxLog{}).
				Where("topic_id = ? AND dedup_key = ? AND status <> 'cancelled' AND created_at >= ?", route.TopicID, dedupKey, now.Add(-ev.DedupWindow)).
				Count(&dupCount).Error
			if dupCount > 0 {
				continue
			}
		}

		botID := route.BotID
		groupID := route.GroupID
		topicID := route.TopicID

		err := eng.db.Transaction(func(tx *gorm.DB) error {
			// Bypass smart-digest coalescing for moderation & appeal decisions so enforcement
			// outcomes always persist as distinct auditable rows (never absorbed under report.created).
			isExplicitModerationDecision := strings.HasPrefix(ev.EventKey, "moderation.decision.") || strings.HasPrefix(ev.EventKey, "appeal.decision.")
			if route.DispatchMode == TelegramDispatchSmartDigest && cat != TelegramCatTest && cat != TelegramCatDatabaseBackup && !isExplicitModerationDecision {
				burstDur := time.Duration(route.BurstWindowSec) * time.Second
				windowStart := now.Add(-burstDur)

				// 1. Coalesce into an already-queued row inside the burst window
				var pending models.TelegramOutboxLog
				findErr := tx.Where(
					"topic_id = ? AND event_category = ? AND status = 'queued' AND created_at >= ?",
					topicID, cat, windowStart,
				).Order("id DESC").First(&pending).Error
				if findErr == nil && pending.ID > 0 {
					var items []TelegramBatchItem
					if len(pending.BatchItems) > 0 {
						_ = json.Unmarshal(pending.BatchItems, &items)
					}
					if len(items) == 0 {
						items = append(items, TelegramBatchItem{
							At:      pending.CreatedAt.In(time.FixedZone("WIB", 7*3600)).Format("15:04:05"),
							Title:   pending.Title,
							Summary: truncateTextForAlert(pending.MessageText, 160),
						})
					}
					if len(items) < maxTelegramBatchItemsStored {
						items = append(items, TelegramBatchItem{
							At:      now.In(time.FixedZone("WIB", 7*3600)).Format("15:04:05"),
							Title:   title,
							Summary: shortSummary,
						})
					}
					nextCount := pending.BatchCount + 1
					rawItems, _ := json.Marshal(items)
					nextText := buildDigestMessageText(cat, route.TopicName, items, nextCount)
					nextSev := pending.Severity
					if sev == "critical" || (sev == "warning" && nextSev == "info") {
						nextSev = sev
					}
					return tx.Model(&models.TelegramOutboxLog{}).Where("id = ?", pending.ID).Updates(map[string]interface{}{
						"batch_count":  nextCount,
						"batch_items":  datatypes.JSON(rawItems),
						"message_text": nextText,
						"severity":     nextSev,
						"title":        fmt.Sprintf("%s (%d kejadian)", TelegramEventCategoryLabel(cat), nextCount),
						"updated_at":   now,
					}).Error
				}

				// 2. If a message for this (topic, category) was just sent within the burst window,
				// schedule this new row at the end of the burst window so subsequent spikes coalesce cleanly.
				scheduledAt := now
				var recent models.TelegramOutboxLog
				recentErr := tx.Where(
					"topic_id = ? AND event_category = ? AND status IN ('sent', 'processing', 'rate_limited') AND created_at >= ?",
					topicID, cat, windowStart,
				).Order("id DESC").First(&recent).Error
				if recentErr == nil && recent.ID > 0 {
					anchor := recent.CreatedAt
					if recent.SentAt != nil && recent.SentAt.After(anchor) {
						anchor = *recent.SentAt
					}
					candidate := anchor.Add(burstDur)
					if candidate.After(now) {
						scheduledAt = candidate
					}
				}

				seedItems, _ := json.Marshal([]TelegramBatchItem{{
					At:      now.In(time.FixedZone("WIB", 7*3600)).Format("15:04:05"),
					Title:   title,
					Summary: shortSummary,
				}})
				entry := models.TelegramOutboxLog{
					BotID:               &botID,
					BotNameSnapshot:     route.BotName,
					BotUsernameSnapshot: route.BotUsername,
					GroupID:             &groupID,
					GroupNameSnapshot:   route.GroupName,
					ChatIDSnapshot:      route.ChatID,
					TopicID:             &topicID,
					TopicNameSnapshot:   route.TopicName,
					ThreadIDSnapshot:    route.ThreadID,
					EventCategory:       cat,
					EventKey:            truncateTextForAlert(ev.EventKey, 95),
					Severity:            sev,
					DedupKey:            dedupKey,
					Title:               title,
					MessageText:         ev.MessageText,
					BatchCount:          1,
					BatchItems:          datatypes.JSON(seedItems),
					Status:              "queued",
					Attempts:            0,
					MaxAttempts:         5,
					ScheduledAt:         scheduledAt,
					CreatedAt:           now,
					UpdatedAt:           now,
				}
				return tx.Create(&entry).Error
			}

			entry := models.TelegramOutboxLog{
				BotID:               &botID,
				BotNameSnapshot:     route.BotName,
				BotUsernameSnapshot: route.BotUsername,
				GroupID:             &groupID,
				GroupNameSnapshot:   route.GroupName,
				ChatIDSnapshot:      route.ChatID,
				TopicID:             &topicID,
				TopicNameSnapshot:   route.TopicName,
				ThreadIDSnapshot:    route.ThreadID,
				EventCategory:       cat,
				EventKey:            truncateTextForAlert(ev.EventKey, 95),
				Severity:            sev,
				DedupKey:            dedupKey,
				Title:               title,
				MessageText:         ev.MessageText,
				BatchCount:          1,
				Status:              "queued",
				Attempts:            0,
				MaxAttempts:         5,
				ScheduledAt:         now,
				CreatedAt:           now,
				UpdatedAt:           now,
			}
			return tx.Create(&entry).Error
		})
		if err != nil {
			log.Warn().Err(err).Uint("topic_id", route.TopicID).Str("category", cat).Msg("telegram-outbox: gagal mencatat log ke database")
			continue
		}
		enqueuedAny = true
	}

	if enqueuedAny {
		TriggerTelegramOutboxWorker()
	}
	return true
}

// HasActiveTelegramCategoryRoute reports whether at least one active Telegram topic
// (with an active group and active bot) is currently subscribed to the given category.
func HasActiveTelegramCategoryRoute(category string) bool {
	eng := getTelegramOutboxEngine()
	if eng == nil || eng.db == nil {
		return false
	}
	hasBots, routesByCat := eng.loadRoutes(time.Now().UTC())
	if !hasBots {
		return false
	}
	cat := strings.ToLower(strings.TrimSpace(category))
	return len(routesByCat[cat]) > 0
}

// ExternalMonitoringAlertInput carries a structured monitoring/infrastructure alert from
// local VPS daemons (Prometheus Alertmanager relay or catavor-healthcheck.py).
type ExternalMonitoringAlertInput struct {
	Source         string
	Category       string
	EventKey       string
	Severity       string
	DedupKey       string
	DedupWindowSec int
	Title          string
	ShortSummary   string
	MessageText    string
}

// ExternalMonitoringAlertResult reports whether the dynamic DB outbox durably accepted
// the monitoring alert (or rejected it so the caller immediately runs direct Telegram fallback).
type ExternalMonitoringAlertResult struct {
	Accepted         bool   `json:"accepted"`
	Deduplicated     bool   `json:"deduplicated"`
	ResolvedCategory string `json:"resolved_category"`
	EnqueuedCount    int    `json:"enqueued_count"`
	Reason           string `json:"reason,omitempty"`
}

var monitoringDedupLocks [32]sync.Mutex

// IngestExternalMonitoringAlert persists an external VPS monitoring alert (Prometheus / healthcheck)
// intact into telegram_outbox_logs (bypassing 20s Smart Digest truncation while keeping 3.5s/group pacing).
// Returns Accepted=false whenever zero usable routes exist, the worker is shutting down, or DB persistence fails,
// guaranteeing callers fall back to direct out-of-band Telegram delivery with zero silent blackholes.
func IngestExternalMonitoringAlert(in ExternalMonitoringAlertInput) ExternalMonitoringAlertResult {
	eng := getTelegramOutboxEngine()
	if eng == nil || eng.db == nil {
		return ExternalMonitoringAlertResult{Accepted: false, Reason: "outbox_unavailable"}
	}
	if eng.stopCh != nil {
		select {
		case <-eng.stopCh:
			return ExternalMonitoringAlertResult{Accepted: false, Reason: "outbox_shutting_down"}
		default:
		}
	}

	msgText := strings.TrimSpace(in.MessageText)
	if msgText == "" {
		return ExternalMonitoringAlertResult{Accepted: false, Reason: "empty_message"}
	}
	if runes := []rune(msgText); len(runes) > 3900 {
		msgText = string(runes[:3900]) + "\n..."
	}

	now := time.Now().UTC()
	hasBots, routesByCat := eng.loadRoutes(now)
	if !hasBots {
		return ExternalMonitoringAlertResult{Accepted: false, Reason: "no_active_bots"}
	}

	reqCat := strings.ToLower(strings.TrimSpace(in.Category))
	resolvedCat := TelegramCatSystemError
	var candidates []resolvedTelegramRoute
	if reqCat == TelegramCatDatabaseBackup && len(routesByCat[TelegramCatDatabaseBackup]) > 0 {
		resolvedCat = TelegramCatDatabaseBackup
		candidates = routesByCat[TelegramCatDatabaseBackup]
	} else {
		resolvedCat = TelegramCatSystemError
		candidates = routesByCat[TelegramCatSystemError]
	}
	if len(candidates) == 0 {
		return ExternalMonitoringAlertResult{Accepted: false, ResolvedCategory: resolvedCat, Reason: "no_active_routes"}
	}

	// Verify upfront that at least one matched route has a decryptable bot token.
	usable := make([]resolvedTelegramRoute, 0, len(candidates))
	for _, r := range candidates {
		plainTok, decErr := security.OpenTelegramBotToken(eng.keyMaterial, r.TokenEncrypted)
		if decErr == nil && strings.TrimSpace(plainTok) != "" {
			usable = append(usable, r)
		}
	}
	if len(usable) == 0 {
		return ExternalMonitoringAlertResult{Accepted: false, ResolvedCategory: resolvedCat, Reason: "bot_token_unusable"}
	}

	sev := strings.ToLower(strings.TrimSpace(in.Severity))
	if sev != "warning" && sev != "critical" {
		sev = "info"
	}
	eventKey := truncateTextForAlert(strings.TrimSpace(in.EventKey), 95)
	if eventKey == "" || eventKey == "-" {
		eventKey = "monitoring.alert"
	}
	title := truncateTextForAlert(strings.TrimSpace(in.Title), 190)
	if title == "" || title == "-" {
		title = TelegramEventCategoryLabel(resolvedCat)
	}
	dedupKey := truncateTextForAlert(strings.TrimSpace(in.DedupKey), 185)
	if dedupKey == "-" {
		dedupKey = ""
	}
	dedupSec := in.DedupWindowSec
	// Alertmanager may retry a POST after a slow response. Keep firing and resolved distinct.
	if in.Source == "prometheus_alertmanager" && dedupKey == "" && dedupSec == 0 {
		sum := sha256.Sum256([]byte(resolvedCat + "\x00" + eventKey + "\x00" + sev + "\x00" + in.MessageText))
		dedupKey = fmt.Sprintf("alertmanager:%x", sum)
		dedupSec = 300
		// Keep the lookup and enqueue together for identical concurrent requests in this process.
		lock := &monitoringDedupLocks[int(sum[0])%len(monitoringDedupLocks)]
		lock.Lock()
		defer lock.Unlock()
	}
	if dedupSec < 0 {
		dedupSec = 0
	}
	if dedupSec > 3600 {
		dedupSec = 3600
	}

	enqueued := 0
	dedupHits := 0
	filteredBySeverity := 0
	for _, route := range usable {
		if !TelegramSeverityMatchesMin(sev, route.MinSeverity) {
			filteredBySeverity++
			continue
		}
		if dedupKey != "" && dedupSec > 0 {
			var dupCount int64
			dupErr := eng.db.Model(&models.TelegramOutboxLog{}).
				Where("topic_id = ? AND dedup_key = ? AND status NOT IN ('cancelled', 'failed') AND created_at >= ?",
					route.TopicID, dedupKey, now.Add(-time.Duration(dedupSec)*time.Second)).
				Count(&dupCount).Error
			if dupErr == nil && dupCount > 0 {
				dedupHits++
				continue
			}
		}

		botID := route.BotID
		groupID := route.GroupID
		topicID := route.TopicID
		entry := models.TelegramOutboxLog{
			BotID:               &botID,
			BotNameSnapshot:     route.BotName,
			BotUsernameSnapshot: route.BotUsername,
			GroupID:             &groupID,
			GroupNameSnapshot:   route.GroupName,
			ChatIDSnapshot:      route.ChatID,
			TopicID:             &topicID,
			TopicNameSnapshot:   route.TopicName,
			ThreadIDSnapshot:    route.ThreadID,
			EventCategory:       resolvedCat,
			EventKey:            eventKey,
			Severity:            sev,
			DedupKey:            dedupKey,
			Title:               title,
			MessageText:         msgText,
			BatchCount:          1,
			Status:              "queued",
			Attempts:            0,
			MaxAttempts:         5,
			ScheduledAt:         now,
			CreatedAt:           now,
			UpdatedAt:           now,
		}
		if err := eng.db.Create(&entry).Error; err != nil {
			log.Warn().Err(err).Uint("topic_id", route.TopicID).Str("category", resolvedCat).Str("source", in.Source).Msg("telegram-outbox: gagal menyimpan alert monitoring eksternal ke database")
			continue
		}
		enqueued++
	}

	if enqueued > 0 {
		TriggerTelegramOutboxWorker()
		return ExternalMonitoringAlertResult{
			Accepted:         true,
			Deduplicated:     false,
			ResolvedCategory: resolvedCat,
			EnqueuedCount:    enqueued,
		}
	}
	if dedupHits > 0 {
		return ExternalMonitoringAlertResult{
			Accepted:         true,
			Deduplicated:     true,
			ResolvedCategory: resolvedCat,
			EnqueuedCount:    0,
		}
	}
	if filteredBySeverity > 0 && filteredBySeverity == len(usable) {
		return ExternalMonitoringAlertResult{
			Accepted:         false,
			ResolvedCategory: resolvedCat,
			Reason:           "filtered_by_severity",
		}
	}
	return ExternalMonitoringAlertResult{
		Accepted:         false,
		ResolvedCategory: resolvedCat,
		Reason:           "db_persist_failed",
	}
}

// EnqueueTelegramTestMessage inserts a real test message into telegram_outbox_logs and wakes the worker.
func EnqueueTelegramTestMessage(db *gorm.DB, topicID uint, customMessage, actorName string) (*models.TelegramOutboxLog, error) {
	if db == nil {
		return nil, fmt.Errorf("database tidak tersedia")
	}
	var topic models.TelegramTopic
	if err := db.Preload("Group").Preload("BotOverride").First(&topic, topicID).Error; err != nil {
		return nil, fmt.Errorf("topik Telegram tidak ditemukan")
	}
	if topic.Group == nil {
		return nil, fmt.Errorf("grup induk untuk topik ini tidak ditemukan")
	}
	effBotID := topic.Group.DefaultBotID
	if topic.BotOverrideID != nil && *topic.BotOverrideID > 0 {
		effBotID = *topic.BotOverrideID
	}
	var bot models.TelegramBot
	if err := db.First(&bot, effBotID).Error; err != nil {
		return nil, fmt.Errorf("bot Telegram untuk topik ini tidak ditemukan")
	}

	now := time.Now().UTC()
	body := strings.TrimSpace(customMessage)
	if body == "" {
		body = fmt.Sprintf(
			"[TES KONEKSI BOT TELEGRAM CATAVOR]\nBot: %s\nGrup: %s (%s)\nTopik: %s (Thread #%d)\nPengirim: %s\nWaktu: %s",
			bot.Name, topic.Group.Name, topic.Group.ChatID, topic.Name, topic.ThreadID,
			truncateTextForAlert(actorName, 60), wibTimestampNow(),
		)
	}
	botID := bot.ID
	groupID := topic.Group.ID
	tid := topic.ID
	entry := models.TelegramOutboxLog{
		BotID:               &botID,
		BotNameSnapshot:     bot.Name,
		BotUsernameSnapshot: bot.BotUsername,
		GroupID:             &groupID,
		GroupNameSnapshot:   topic.Group.Name,
		ChatIDSnapshot:      topic.Group.ChatID,
		TopicID:             &tid,
		TopicNameSnapshot:   topic.Name,
		ThreadIDSnapshot:    topic.ThreadID,
		EventCategory:       TelegramCatTest,
		EventKey:            "telegram.test_send",
		Severity:            "info",
		Title:               fmt.Sprintf("Pesan Tes · %s", topic.Name),
		MessageText:         body,
		BatchCount:          1,
		Status:              "queued",
		Attempts:            0,
		MaxAttempts:         3,
		ScheduledAt:         now,
		CreatedAt:           now,
		UpdatedAt:           now,
	}
	if err := db.Create(&entry).Error; err != nil {
		return nil, err
	}
	TriggerTelegramOutboxWorker()
	return &entry, nil
}

// ProcessTelegramOutboxBatch executes one delivery pass synchronously (used by worker loop and unit tests).
func ProcessTelegramOutboxBatch(now time.Time) (int, error) {
	eng := getTelegramOutboxEngine()
	if eng == nil {
		return 0, nil
	}
	return eng.processBatch(now)
}

func (e *telegramOutboxEngine) processBatch(now time.Time) (int, error) {
	if e.db == nil || !e.db.Migrator().HasTable(&models.TelegramOutboxLog{}) {
		return 0, nil
	}

	// 1. Recover stale processing rows (> 2 minutes locked without completion)
	staleCutoff := now.Add(-2 * time.Minute)
	_ = e.db.Model(&models.TelegramOutboxLog{}).
		Where("status = 'processing' AND locked_at IS NOT NULL AND locked_at < ?", staleCutoff).
		Updates(map[string]interface{}{
			"status":       "queued",
			"locked_at":    nil,
			"scheduled_at": now,
			"updated_at":   now,
		}).Error

	var due []models.TelegramOutboxLog
	if err := e.db.Where("status IN ('queued', 'rate_limited') AND scheduled_at <= ?", now).
		Order("scheduled_at ASC, id ASC").
		Limit(25).
		Find(&due).Error; err != nil {
		return 0, err
	}
	if len(due) == 0 {
		return 0, nil
	}

	// Preload bots and groups needed for this batch
	botIDs := make([]uint, 0, len(due))
	groupIDs := make([]uint, 0, len(due))
	seenBot := make(map[uint]bool)
	seenGroup := make(map[uint]bool)
	for _, row := range due {
		if row.BotID != nil && *row.BotID > 0 && !seenBot[*row.BotID] {
			seenBot[*row.BotID] = true
			botIDs = append(botIDs, *row.BotID)
		}
		if row.GroupID != nil && *row.GroupID > 0 && !seenGroup[*row.GroupID] {
			seenGroup[*row.GroupID] = true
			groupIDs = append(groupIDs, *row.GroupID)
		}
	}

	botMap := make(map[uint]models.TelegramBot)
	if len(botIDs) > 0 {
		var bots []models.TelegramBot
		_ = e.db.Where("id IN ?", botIDs).Find(&bots).Error
		for _, b := range bots {
			botMap[b.ID] = b
		}
	}
	groupMap := make(map[uint]models.TelegramGroup)
	if len(groupIDs) > 0 {
		var groups []models.TelegramGroup
		_ = e.db.Where("id IN ?", groupIDs).Find(&groups).Error
		for _, g := range groups {
			groupMap[g.ID] = g
		}
	}

	processed := 0
	var lastBatchErr error
	backoffSchedule := []int{5, 15, 45, 120, 300}

	for _, row := range due {
		if row.BotID == nil || *row.BotID == 0 {
			_ = e.db.Model(&models.TelegramOutboxLog{}).Where("id = ?", row.ID).Updates(map[string]interface{}{
				"status":     "failed",
				"last_error": "Bot pengirim tidak terhubung atau sudah dihapus.",
				"updated_at": now,
			}).Error
			processed++
			continue
		}
		bot, ok := botMap[*row.BotID]
		if !ok {
			_ = e.db.Model(&models.TelegramOutboxLog{}).Where("id = ?", row.ID).Updates(map[string]interface{}{
				"status":     "failed",
				"last_error": "Data bot pengirim tidak lagi ditemukan di database.",
				"updated_at": now,
			}).Error
			processed++
			continue
		}

		minIntervalMs := DefaultTelegramGroupIntervalMs
		var groupRateLimitedUntil *time.Time
		if row.GroupID != nil {
			if g, gOk := groupMap[*row.GroupID]; gOk {
				if g.MinIntervalMs >= MinTelegramGroupIntervalMs {
					minIntervalMs = g.MinIntervalMs
				}
				groupRateLimitedUntil = g.RateLimitedUntil
			}
		}

		// Dual Rate-Limiter Check (Non-blocking reschedule per chat_id & per bot_id)
		if groupRateLimitedUntil != nil && groupRateLimitedUntil.After(now) {
			_ = e.db.Model(&models.TelegramOutboxLog{}).Where("id = ?", row.ID).Updates(map[string]interface{}{
				"status":       "rate_limited",
				"scheduled_at": *groupRateLimitedUntil,
				"updated_at":   now,
			}).Error
			continue
		}

		e.paceMu.Lock()
		lastGrp := e.lastGroupSentAt[row.ChatIDSnapshot]
		lastBot := e.lastBotSentAt[bot.ID]
		e.paceMu.Unlock()

		if !lastGrp.IsZero() {
			nextGroupAllowed := lastGrp.Add(time.Duration(minIntervalMs) * time.Millisecond)
			if nextGroupAllowed.After(now) {
				_ = e.db.Model(&models.TelegramOutboxLog{}).Where("id = ?", row.ID).Updates(map[string]interface{}{
					"scheduled_at": nextGroupAllowed,
					"updated_at":   now,
				}).Error
				continue
			}
		}
		if !lastBot.IsZero() {
			nextBotAllowed := lastBot.Add(DefaultTelegramBotSpacingMs * time.Millisecond)
			if nextBotAllowed.After(now) {
				_ = e.db.Model(&models.TelegramOutboxLog{}).Where("id = ?", row.ID).Updates(map[string]interface{}{
					"scheduled_at": nextBotAllowed,
					"updated_at":   now,
				}).Error
				continue
			}
		}

		// Optimistic lock claim
		claim := e.db.Model(&models.TelegramOutboxLog{}).
			Where("id = ? AND status IN ('queued', 'rate_limited')", row.ID).
			Updates(map[string]interface{}{
				"status":     "processing",
				"locked_at":  &now,
				"updated_at": now,
			})
		if claim.Error != nil || claim.RowsAffected == 0 {
			continue
		}

		plainToken, decErr := security.OpenTelegramBotToken(e.keyMaterial, bot.TokenEncrypted)
		if decErr != nil {
			_ = e.db.Model(&models.TelegramOutboxLog{}).Where("id = ?", row.ID).Updates(map[string]interface{}{
				"status":     "failed",
				"locked_at":  nil,
				"last_error": "Gagal mendekripsi token bot (silakan perbarui token di pengaturan Bot Telegram).",
				"updated_at": now,
			}).Error
			processed++
			continue
		}

		statusCode, tgMsgID, retryAfter, apiDesc, sendErr := postTelegramSendMessageDetailed(
			plainToken, row.ChatIDSnapshot, row.ThreadIDSnapshot, row.MessageText,
		)
		attemptTime := time.Now().UTC()
		if now.After(attemptTime) {
			attemptTime = now
		}
		nextAttempts := row.Attempts + 1
		maxAttempts := row.MaxAttempts
		if maxAttempts <= 0 {
			maxAttempts = 5
		}

		// Record pacing timestamp on any live attempt to avoid tight retry loops
		e.paceMu.Lock()
		e.lastGroupSentAt[row.ChatIDSnapshot] = attemptTime
		e.lastBotSentAt[bot.ID] = attemptTime
		e.paceMu.Unlock()

		if sendErr == nil && statusCode >= 200 && statusCode < 300 {
			_ = e.db.Model(&models.TelegramOutboxLog{}).Where("id = ?", row.ID).Updates(map[string]interface{}{
				"status":              "sent",
				"attempts":            nextAttempts,
				"http_status":         statusCode,
				"telegram_message_id": tgMsgID,
				"retry_after_sec":     0,
				"last_error":          "",
				"locked_at":           nil,
				"sent_at":             &attemptTime,
				"updated_at":          attemptTime,
			}).Error
			processed++
			continue
		}

		if statusCode == http.StatusTooManyRequests {
			waitSec := retryAfter
			if waitSec < 5 {
				waitSec = 5
			}
			cooldownUntil := attemptTime.Add(time.Duration(waitSec+1) * time.Second)
			if row.GroupID != nil && *row.GroupID > 0 {
				_ = e.db.Model(&models.TelegramGroup{}).Where("id = ?", *row.GroupID).Updates(map[string]interface{}{
					"rate_limited_until": &cooldownUntil,
					"updated_at":         attemptTime,
				}).Error
				if g, ok := groupMap[*row.GroupID]; ok {
					g.RateLimitedUntil = &cooldownUntil
					groupMap[*row.GroupID] = g
				}
			}
			nextStatus := "rate_limited"
			if nextAttempts >= maxAttempts {
				nextStatus = "failed"
			}
			errMsg := fmt.Sprintf("HTTP 429 Too Many Requests (retry_after=%ds): %s", waitSec, truncateTextForAlert(apiDesc, 180))
			_ = e.db.Model(&models.TelegramOutboxLog{}).Where("id = ?", row.ID).Updates(map[string]interface{}{
				"status":          nextStatus,
				"attempts":        nextAttempts,
				"http_status":     statusCode,
				"retry_after_sec": waitSec,
				"last_error":      errMsg,
				"locked_at":       nil,
				"scheduled_at":    cooldownUntil,
				"updated_at":      attemptTime,
			}).Error
			processed++
			continue
		}

		// Permanent 4xx (bad chat_id, revoked token, bot kicked) fails immediately without wasting retries
		if sendErr == nil && statusCode >= 400 && statusCode < 500 {
			errMsg := fmt.Sprintf("HTTP %d: %s", statusCode, truncateTextForAlert(apiDesc, 220))
			_ = e.db.Model(&models.TelegramOutboxLog{}).Where("id = ?", row.ID).Updates(map[string]interface{}{
				"status":      "failed",
				"attempts":    nextAttempts,
				"http_status": statusCode,
				"last_error":  errMsg,
				"locked_at":   nil,
				"updated_at":  attemptTime,
			}).Error
			if statusCode == http.StatusUnauthorized {
				_ = e.db.Model(&models.TelegramBot{}).Where("id = ?", bot.ID).Updates(map[string]interface{}{
					"last_error": errMsg,
					"updated_at": attemptTime,
				}).Error
			}
			lastBatchErr = fmt.Errorf("%s", errMsg)
			processed++
			continue
		}

		// Transient 5xx or network error: exponential backoff up to MaxAttempts
		errMsg := ""
		if sendErr != nil {
			errMsg = redactTelegramErr(sendErr, plainToken).Error()
		} else {
			errMsg = fmt.Sprintf("HTTP %d: %s", statusCode, truncateTextForAlert(apiDesc, 220))
		}
		lastBatchErr = fmt.Errorf("%s", errMsg)

		nextStatus := "queued"
		idx := nextAttempts - 1
		if idx < 0 {
			idx = 0
		}
		if idx >= len(backoffSchedule) {
			idx = len(backoffSchedule) - 1
		}
		nextSched := attemptTime.Add(time.Duration(backoffSchedule[idx]) * time.Second)
		if nextAttempts >= maxAttempts {
			nextStatus = "failed"
		}
		_ = e.db.Model(&models.TelegramOutboxLog{}).Where("id = ?", row.ID).Updates(map[string]interface{}{
			"status":       nextStatus,
			"attempts":     nextAttempts,
			"http_status":  statusCode,
			"last_error":   truncateTextForAlert(errMsg, 320),
			"locked_at":    nil,
			"scheduled_at": nextSched,
			"updated_at":   attemptTime,
		}).Error
		processed++
	}

	return processed, lastBatchErr
}

func postTelegramSendMessageDetailed(botToken, chatID string, threadID int, text string) (statusCode int, telegramMsgID int64, retryAfterSec int, apiDesc string, err error) {
	msg := text
	if runes := []rune(msg); len(runes) > 3900 {
		msg = string(runes[:3900]) + "\n..."
	}
	payload := map[string]interface{}{
		"chat_id":                  chatID,
		"text":                     msg,
		"disable_web_page_preview": true,
	}
	if threadID > 0 {
		payload["message_thread_id"] = threadID
	}
	bodyBytes, err := json.Marshal(payload)
	if err != nil {
		return 0, 0, 0, "", err
	}

	endpoint := fmt.Sprintf("%s/bot%s/sendMessage", strings.TrimRight(telegramAPIBaseURL, "/"), botToken)
	ctx, cancel := context.WithTimeout(context.Background(), 6*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(bodyBytes))
	if err != nil {
		return 0, 0, 0, "", redactTelegramErr(err, botToken)
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := telegramHTTPClient.Do(req)
	if err != nil {
		return 0, 0, 0, "", redactTelegramErr(err, botToken)
	}
	rawResp, _ := io.ReadAll(io.LimitReader(resp.Body, 8192))
	_ = resp.Body.Close()

	var tgResp struct {
		OK          bool   `json:"ok"`
		Description string `json:"description"`
		Result      struct {
			MessageID int64 `json:"message_id"`
		} `json:"result"`
		Parameters struct {
			RetryAfter int `json:"retry_after"`
		} `json:"parameters"`
	}
	_ = json.Unmarshal(rawResp, &tgResp)
	return resp.StatusCode, tgResp.Result.MessageID, tgResp.Parameters.RetryAfter, strings.TrimSpace(tgResp.Description), nil
}

// VerifyTelegramBotTokenOnline validates a bot token against Telegram's getMe endpoint
// and returns the bot's username (without leading '@') on success.
func VerifyTelegramBotTokenOnline(botToken string) (string, error) {
	cleaned := strings.TrimSpace(botToken)
	if cleaned == "" {
		return "", security.ErrInvalidTelegramBotToken
	}
	endpoint := fmt.Sprintf("%s/bot%s/getMe", strings.TrimRight(telegramAPIBaseURL, "/"), cleaned)
	ctx, cancel := context.WithTimeout(context.Background(), 6*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return "", redactTelegramErr(err, cleaned)
	}
	resp, err := telegramHTTPClient.Do(req)
	if err != nil {
		return "", redactTelegramErr(err, cleaned)
	}
	rawResp, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
	_ = resp.Body.Close()

	var payload struct {
		OK          bool   `json:"ok"`
		Description string `json:"description"`
		Result      struct {
			Username  string `json:"username"`
			FirstName string `json:"first_name"`
		} `json:"result"`
	}
	_ = json.Unmarshal(rawResp, &payload)
	if resp.StatusCode < 200 || resp.StatusCode >= 300 || !payload.OK {
		desc := strings.TrimSpace(payload.Description)
		if desc == "" {
			desc = fmt.Sprintf("HTTP %d", resp.StatusCode)
		}
		return "", fmt.Errorf("verifikasi Telegram getMe gagal: %s", desc)
	}
	return strings.TrimPrefix(strings.TrimSpace(payload.Result.Username), "@"), nil
}

// PurgeOldTelegramOutboxLogs enforces retention (default 30d sent/cancelled, 60d failed).
func PurgeOldTelegramOutboxLogs(db *gorm.DB, sentRetentionDays, failedRetentionDays int) (int64, error) {
	if db == nil || !db.Migrator().HasTable(&models.TelegramOutboxLog{}) {
		return 0, nil
	}
	if sentRetentionDays <= 0 {
		sentRetentionDays = DefaultTelegramSentRetention
	}
	if failedRetentionDays <= 0 {
		failedRetentionDays = DefaultTelegramFailedRetention
	}
	now := time.Now().UTC()
	var totalDeleted int64

	res1 := db.Where("status IN ('sent', 'cancelled') AND created_at < ?", now.AddDate(0, 0, -sentRetentionDays)).
		Delete(&models.TelegramOutboxLog{})
	if res1.Error != nil {
		return 0, res1.Error
	}
	totalDeleted += res1.RowsAffected

	res2 := db.Where("status = 'failed' AND created_at < ?", now.AddDate(0, 0, -failedRetentionDays)).
		Delete(&models.TelegramOutboxLog{})
	if res2.Error != nil {
		return totalDeleted, res2.Error
	}
	totalDeleted += res2.RowsAffected

	if db.Migrator().HasTable(&models.DatabaseBackupRun{}) {
		_ = db.Where("created_at < ?", now.AddDate(0, 0, -90)).Delete(&models.DatabaseBackupRun{}).Error
	}

	return totalDeleted, nil
}

// StartTelegramOutboxRetentionCleaner runs the periodic 30-day Telegram outbox retention job.
func StartTelegramOutboxRetentionCleaner(ctx context.Context, db *gorm.DB, interval time.Duration) {
	if db == nil {
		return
	}
	if interval <= 0 {
		interval = 24 * time.Hour
	}
	SafeGo("telegram_outbox_cleaner", func() {
		ticker := time.NewTicker(interval)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				deleted, err := PurgeOldTelegramOutboxLogs(db, DefaultTelegramSentRetention, DefaultTelegramFailedRetention)
				observeCycle("telegram_outbox_cleaner", interval, deleted, err)
			}
		}
	})
}

// HasLegacyTelegramEnvConfig reports whether server environment variables define legacy Telegram targets.
func HasLegacyTelegramEnvConfig() bool {
	for _, kind := range []string{"TX", "ERR", "REG", "TICKET", "REPORT"} {
		if loadTelegramTarget(kind).isConfigured() {
			return true
		}
	}
	return false
}

// ImportTelegramEnvToDB migrates legacy .env Telegram variables into encrypted DB records idempotently.
func ImportTelegramEnvToDB(db *gorm.DB, keyMaterial string) (botsCreated, groupsCreated, topicsCreated int, err error) {
	if db == nil {
		return 0, 0, 0, fmt.Errorf("database tidak tersedia")
	}
	type envSpec struct {
		kind     string
		botName  string
		topic    string
		category string
	}
	specs := []envSpec{
		{kind: "TX", botName: "Catavor Transaksi Bot (.env)", topic: "Transaksi & Billing", category: TelegramCatTransaction},
		{kind: "REG", botName: "Catavor Registrasi Bot (.env)", topic: "Registrasi Merchant", category: TelegramCatRegistration},
		{kind: "TICKET", botName: "Catavor Helpdesk Bot (.env)", topic: "Tiket Bantuan & SLA", category: TelegramCatSupport},
		{kind: "REPORT", botName: "Catavor Moderasi Bot (.env)", topic: "Laporan & Moderasi", category: TelegramCatModeration},
		{kind: "ERR", botName: "Catavor System Error Bot (.env)", topic: "Error Sistem & Keamanan", category: TelegramCatSystemError},
	}

	now := time.Now().UTC()
	err = db.Transaction(func(tx *gorm.DB) error {
		for _, sp := range specs {
			tgt := loadTelegramTarget(sp.kind)
			if !tgt.isConfigured() {
				continue
			}

			enc, masked, fp, sealErr := security.SealTelegramBotToken(keyMaterial, tgt.BotToken)
			if sealErr != nil {
				return sealErr
			}

			var bot models.TelegramBot
			if findErr := tx.Where("token_fingerprint = ?", fp).First(&bot).Error; findErr != nil {
				bot = models.TelegramBot{
					Name:             sp.botName,
					TokenEncrypted:   enc,
					TokenMasked:      masked,
					TokenFingerprint: fp,
					Description:      "Diimpor otomatis dari konfigurasi .env server",
					IsActive:         true,
					CreatedAt:        now,
					UpdatedAt:        now,
				}
				if err := tx.Create(&bot).Error; err != nil {
					return err
				}
				botsCreated++
			}

			var grp models.TelegramGroup
			if findErr := tx.Where("chat_id = ?", tgt.ChatID).First(&grp).Error; findErr != nil {
				grp = models.TelegramGroup{
					DefaultBotID:  bot.ID,
					Name:          fmt.Sprintf("Grup %s (%s)", sp.kind, tgt.ChatID),
					ChatID:        tgt.ChatID,
					ChatType:      "supergroup",
					IsForum:       tgt.ThreadID > 0,
					MinIntervalMs: DefaultTelegramGroupIntervalMs,
					IsActive:      true,
					CreatedAt:     now,
					UpdatedAt:     now,
				}
				if err := tx.Create(&grp).Error; err != nil {
					return err
				}
				groupsCreated++
			}

			var topic models.TelegramTopic
			if findErr := tx.Where("group_id = ? AND thread_id = ?", grp.ID, tgt.ThreadID).First(&topic).Error; findErr != nil {
				cats := []string{sp.category}
				if sp.kind == "ERR" {
					cats = append(cats, TelegramCatSecurityAudit)
				}
				rawCats, _ := json.Marshal(cats)
				var botOverride *uint
				if bot.ID != grp.DefaultBotID {
					bid := bot.ID
					botOverride = &bid
				}
				topic = models.TelegramTopic{
					GroupID:         grp.ID,
					BotOverrideID:   botOverride,
					Name:            sp.topic,
					ThreadID:        tgt.ThreadID,
					EventCategories: datatypes.JSON(rawCats),
					DispatchMode:    TelegramDispatchSmartDigest,
					BurstWindowSec:  DefaultTelegramBurstWindowSec,
					IsActive:        true,
					CreatedAt:       now,
					UpdatedAt:       now,
				}
				if err := tx.Create(&topic).Error; err != nil {
					return err
				}
				topicsCreated++
			}
		}
		return nil
	})
	if err == nil {
		InvalidateTelegramRoutingCache()
	}
	return botsCreated, groupsCreated, topicsCreated, err
}

func isCriticalPlatformAuditForTelegram(entry *models.ActivityLog) bool {
	if entry == nil {
		return false
	}
	act := strings.ToLower(strings.TrimSpace(entry.Action))
	desc := strings.ToLower(strings.TrimSpace(entry.Description))

	if act == "" || act == "telegram.test_send" {
		return false
	}
	// Integrity break / account lockout / hash tampering MUST always alert regardless of action name.
	if strings.Contains(desc, "intact=false") || strings.Contains(act, "lockout") || strings.Contains(act, "tamper") {
		return true
	}

	// Explicit denylist for routine activity that MUST stay in activity_logs DB without flooding Telegram.
	switch act {
	case "auth.login",
		"auth_mfa_challenge",
		"auth_mfa_success",
		"auth_login_failed",
		"auth.profile_updated",
		"auth.session_revoke",
		"auth.sessions_revoke_others",
		"audit.chain_verified",
		"admin.ad_slot_updated",
		"storage.platform_image_upload",
		"storage.platform_image_delete":
		return false
	}
	for _, noisyPrefix := range []string{"faq.", "platform_faq.", "coupon."} {
		if strings.HasPrefix(act, noisyPrefix) {
			return false
		}
	}

	// Strict critical allowlist: account security changes, auth/RBAC anomalies, and privileged platform mutations.
	switch act {
	case "auth.password_changed",
		"auth.email_changed",
		"auth.password_reset_via_otp",
		"auth_mfa_enabled",
		"auth_mfa_disabled",
		"auth_mfa_locked",
		"auth_mfa_setup_required",
		"rbac_access_denied",
		"auth_login_portal_mismatch",
		"auth_google_identity_mismatch",
		"auth_google_email_mismatch",
		"account.delete",
		"custom_domain_auto_revoked":
		return true
	}
	for _, criticalPrefix := range []string{
		"rbac.",
		"rbac_",
		"policy.",
		"mfa.",
		"security.",
		"moderation.",
		"report.moderation",
		"appeal.",
		"store.suspend",
		"store.ban",
		"store.blacklist",
		"store.auto_purge_banned",
		"telegram.bot_",
		"telegram.group_",
		"telegram.topic_",
		"telegram.import_env",
		"telegram.backup_policy_",
		"admin.mfa_policy",
		"admin.settings_updated",
		"admin.monetization_settings_updated",
		"admin.rekber_settings_reset",
		"admin.safe_domain_",
		"admin.broadcast_notification",
		"admin.publish_notification",
		"admin.revoke_notification",
	} {
		if strings.HasPrefix(act, criticalPrefix) {
			return true
		}
	}
	return false
}

// NotifyTelegramAdminAudit dispatches critical Platform Admin audit trail entries to security_audit topics.
func NotifyTelegramAdminAudit(entry *models.ActivityLog) {
	if !isCriticalPlatformAuditForTelegram(entry) {
		return
	}
	sev := TelegramSeverityInfo
	lowAct := strings.ToLower(strings.TrimSpace(entry.Action))
	lowDesc := strings.ToLower(strings.TrimSpace(entry.Description))
	switch {
	case strings.Contains(lowDesc, "intact=false") || strings.Contains(lowAct, "lockout") || strings.Contains(lowAct, "tamper") || lowAct == "auth_mfa_locked":
		sev = TelegramSeverityCritical
	case strings.Contains(lowAct, "delete") ||
		strings.Contains(lowAct, "ban") ||
		strings.Contains(lowAct, "suspend") ||
		strings.Contains(lowAct, "revoke") ||
		strings.Contains(lowAct, "blacklist") ||
		strings.Contains(lowAct, "purge") ||
		strings.Contains(lowAct, "denied") ||
		strings.Contains(lowAct, "mismatch") ||
		lowAct == "auth_mfa_disabled":
		sev = TelegramSeverityWarning
	}
	target := truncateTextForAlert(entry.EntityTitle, 80)
	if target == "-" && entry.EntityType != "" {
		target = entry.EntityType
	}
	msg := fmt.Sprintf(
		"[AUDIT KRITIS ADMIN]\nAksi: %s (%s)\nPelaku: %s [%s]\nTarget: %s\nDetail: %s\nWaktu: %s",
		entry.Action, entry.Category,
		truncateTextForAlert(entry.ActorName, 50), entry.ActorRole,
		target, truncateTextForAlert(entry.Description, 220),
		wibTimestampNow(),
	)
	_ = DispatchTelegramEvent(TelegramEventInput{
		Category:     TelegramCatSecurityAudit,
		EventKey:     entry.Action,
		Severity:     sev,
		DedupKey:     fmt.Sprintf("audit:%d:%s", entry.ID, entry.Action),
		DedupWindow:  30 * time.Second,
		Title:        fmt.Sprintf("Audit · %s", entry.Action),
		ShortSummary: fmt.Sprintf("%s oleh %s — %s", entry.Action, entry.ActorName, truncateTextForAlert(entry.Description, 100)),
		MessageText:  msg,
	})
}
