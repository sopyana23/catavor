package services

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"time"

	"catavor-backend/internal/models"

	"gorm.io/gorm"
)

const (
	BackupJobKindPGDump           = "pg_dump"
	BackupJobKindPITRBasebackup   = "pitr_basebackup"
	BackupJobKindPITRRestoreDrill = "pitr_restore_drill"
	BackupJobKindWatchdogSLA      = "watchdog_sla"

	BackupStatusSuccess = "success"
	BackupStatusFailed  = "failed"
	BackupStatusOverdue = "overdue"
)

// backupR2StateFilePath points to the VPS JSON state file written by catavor-pg-backup.sh / catavor-r2-sync.py.
// Overridable in unit tests.
var backupR2StateFilePath = "/var/log/catavor-r2-sync-state.json"

// DatabaseBackupPolicyInput carries admin updates to backup SLA & alerting rules.
type DatabaseBackupPolicyInput struct {
	ExpectedIntervalHours       *int  `json:"expected_interval_hours"`
	GraceMinutes                *int  `json:"grace_minutes"`
	PITRBasebackupIntervalHours *int  `json:"pitr_basebackup_interval_hours"`
	NotifyOnSuccess             *bool `json:"notify_on_success"`
	NotifyOnFailure             *bool `json:"notify_on_failure"`
	WatchdogEnabled             *bool `json:"watchdog_enabled"`
}

// DatabaseBackupEventInput carries a structured backup execution report from VPS scripts or watchdog.
type DatabaseBackupEventInput struct {
	JobKind        string
	Status         string
	TriggerSource  string
	ArtifactName   string
	SizeBytes      int64
	ChecksumSHA256 string
	DurationMs     int64
	EncryptedGPG   bool
	R2Synced       bool
	ErrorMessage   string
	FinishedAt     time.Time
}

// DatabaseBackupComplianceStatus summarizes real-time adherence to backup rules for Admin Pengelola.
type DatabaseBackupComplianceStatus struct {
	State                 string                    `json:"state"` // healthy | overdue | failed | awaiting_first_run
	Policy                models.DatabaseBackupPolicy `json:"policy"`
	MaxAllowedMinutes     int                       `json:"max_allowed_minutes"`
	AgeMinutes            *int64                    `json:"age_minutes,omitempty"`
	LastSuccessAt         *time.Time                `json:"last_success_at,omitempty"`
	NextDeadlineAt        *time.Time                `json:"next_deadline_at,omitempty"`
	LastRun               *models.DatabaseBackupRun `json:"last_run,omitempty"`
	SuccessCount7d        int64                     `json:"success_count_7d"`
	FailedCount7d         int64                     `json:"failed_count_7d"`
	SubscribedTopicsCount int64                     `json:"subscribed_topics_count"`
}

func normalizeBackupJobKind(raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case BackupJobKindPITRBasebackup, "pitr_basebackup_daily", "basebackup":
		return BackupJobKindPITRBasebackup
	case BackupJobKindPITRRestoreDrill, "pitr_restore_drill_weekly", "restore_drill":
		return BackupJobKindPITRRestoreDrill
	case BackupJobKindWatchdogSLA, "watchdog":
		return BackupJobKindWatchdogSLA
	default:
		return BackupJobKindPGDump
	}
}

func normalizeBackupStatus(raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case BackupStatusSuccess, "ok", "passed":
		return BackupStatusSuccess
	case BackupStatusOverdue, "stale":
		return BackupStatusOverdue
	default:
		return BackupStatusFailed
	}
}

func backupJobKindLabel(kind string) string {
	switch kind {
	case BackupJobKindPGDump:
		return "Backup Rutin PostgreSQL (pg_dump)"
	case BackupJobKindPITRBasebackup:
		return "Basebackup Fisik PITR (pg_basebackup)"
	case BackupJobKindPITRRestoreDrill:
		return "Uji Restore PITR Offsite (R2 Drill)"
	case BackupJobKindWatchdogSLA:
		return "Watchdog Kepatuhan Jadwal Backup"
	default:
		return kind
	}
}

func formatBackupBytesHuman(n int64) string {
	if n <= 0 {
		return "0 B"
	}
	const unit = 1024
	if n < unit {
		return fmt.Sprintf("%d B", n)
	}
	div, exp := int64(unit), 0
	for v := n / unit; v >= unit && exp < 3; v /= unit {
		div *= unit
		exp++
	}
	suffixes := []string{"KB", "MB", "GB", "TB"}
	return fmt.Sprintf("%.2f %s", float64(n)/float64(div), suffixes[exp])
}

func formatBackupDurationHuman(ms int64) string {
	if ms <= 0 {
		return "-"
	}
	if ms < 1000 {
		return fmt.Sprintf("%d ms", ms)
	}
	return fmt.Sprintf("%.1f detik", float64(ms)/1000.0)
}

func boolLabelID(v bool) string {
	if v {
		return "Ya"
	}
	return "Tidak"
}

// GetOrCreateDatabaseBackupPolicy loads singleton backup monitoring policy (id=1),
// creating defaults matching VPS schedule (every 6h + 60m grace, 24h PITR) if absent.
func GetOrCreateDatabaseBackupPolicy(db *gorm.DB) (models.DatabaseBackupPolicy, error) {
	now := time.Now().UTC()
	def := models.DatabaseBackupPolicy{
		ID:                          1,
		ExpectedIntervalHours:       6,
		GraceMinutes:                60,
		PITRBasebackupIntervalHours: 24,
		NotifyOnSuccess:             true,
		NotifyOnFailure:             true,
		WatchdogEnabled:             true,
		CreatedAt:                   now,
		UpdatedAt:                   now,
	}
	if db == nil || !db.Migrator().HasTable(&models.DatabaseBackupPolicy{}) {
		return def, nil
	}
	var policy models.DatabaseBackupPolicy
	if err := db.First(&policy, 1).Error; err == nil {
		return policy, nil
	}
	if err := db.Create(&def).Error; err != nil {
		// Handle concurrent creation cleanly
		if retryErr := db.First(&policy, 1).Error; retryErr == nil {
			return policy, nil
		}
		return def, err
	}
	return def, nil
}

// UpdateDatabaseBackupPolicy validates, clamps, and persists backup SLA & alerting rules.
func UpdateDatabaseBackupPolicy(db *gorm.DB, input DatabaseBackupPolicyInput) (models.DatabaseBackupPolicy, error) {
	policy, err := GetOrCreateDatabaseBackupPolicy(db)
	if err != nil {
		return policy, err
	}
	if input.ExpectedIntervalHours != nil {
		v := *input.ExpectedIntervalHours
		if v < 1 {
			v = 1
		}
		if v > 168 {
			v = 168
		}
		policy.ExpectedIntervalHours = v
	}
	if input.GraceMinutes != nil {
		v := *input.GraceMinutes
		if v < 5 {
			v = 5
		}
		if v > 720 {
			v = 720
		}
		policy.GraceMinutes = v
	}
	if input.PITRBasebackupIntervalHours != nil {
		v := *input.PITRBasebackupIntervalHours
		if v < 6 {
			v = 6
		}
		if v > 336 {
			v = 336
		}
		policy.PITRBasebackupIntervalHours = v
	}
	if input.NotifyOnSuccess != nil {
		policy.NotifyOnSuccess = *input.NotifyOnSuccess
	}
	if input.NotifyOnFailure != nil {
		policy.NotifyOnFailure = *input.NotifyOnFailure
	}
	if input.WatchdogEnabled != nil {
		policy.WatchdogEnabled = *input.WatchdogEnabled
	}
	policy.UpdatedAt = time.Now().UTC()
	if err := db.Save(&policy).Error; err != nil {
		return policy, err
	}
	return policy, nil
}

// RecordDatabaseBackupEvent stores a durable backup run record in database_backup_runs
// and dispatches the notification to all Telegram topics subscribed to database_backup.
func RecordDatabaseBackupEvent(db *gorm.DB, input DatabaseBackupEventInput) (*models.DatabaseBackupRun, bool, error) {
	if db == nil {
		return nil, false, fmt.Errorf("database tidak tersedia")
	}
	policy, err := GetOrCreateDatabaseBackupPolicy(db)
	if err != nil {
		return nil, false, err
	}

	now := time.Now().UTC()
	finished := input.FinishedAt.UTC()
	if finished.IsZero() {
		finished = now
	}
	kind := normalizeBackupJobKind(input.JobKind)
	status := normalizeBackupStatus(input.Status)
	source := strings.ToLower(strings.TrimSpace(input.TriggerSource))
	if source == "" {
		source = "cron"
	}

	run := models.DatabaseBackupRun{
		JobKind:        kind,
		Status:         status,
		TriggerSource:  truncateTextForAlert(source, 30),
		ArtifactName:   truncateTextForAlert(strings.TrimSpace(input.ArtifactName), 250),
		SizeBytes:      input.SizeBytes,
		ChecksumSHA256: truncateTextForAlert(strings.TrimSpace(input.ChecksumSHA256), 64),
		DurationMs:     input.DurationMs,
		EncryptedGPG:   input.EncryptedGPG,
		R2Synced:       input.R2Synced,
		ErrorMessage:   truncateTextForAlert(strings.TrimSpace(input.ErrorMessage), 1200),
		FinishedAt:     finished,
		CreatedAt:      now,
	}
	if run.ArtifactName == "-" {
		run.ArtifactName = ""
	}
	if run.ChecksumSHA256 == "-" {
		run.ChecksumSHA256 = ""
	}
	if run.ErrorMessage == "-" {
		run.ErrorMessage = ""
	}

	if err := db.Create(&run).Error; err != nil {
		return nil, false, err
	}

	// Clear overdue alert cooldown once a fresh pg_dump succeeds
	if status == BackupStatusSuccess && kind == BackupJobKindPGDump && policy.LastOverdueAlertAt != nil {
		_ = db.Model(&models.DatabaseBackupPolicy{}).Where("id = ?", 1).Updates(map[string]interface{}{
			"last_overdue_alert_at": nil,
			"updated_at":            now,
		}).Error
	}

	shouldNotify := (status == BackupStatusSuccess && policy.NotifyOnSuccess) ||
		(status != BackupStatusSuccess && policy.NotifyOnFailure)
	if !shouldNotify {
		return &run, false, nil
	}

	wib := finished.In(time.FixedZone("WIB", 7*3600)).Format("02 Jan 2006 15:04:05 WIB")
	shaShort := run.ChecksumSHA256
	if len(shaShort) > 16 {
		shaShort = shaShort[:16] + "..."
	}
	if shaShort == "" {
		shaShort = "-"
	}

	var title, summary, body, severity string
	eventKey := fmt.Sprintf("backup.%s.%s", kind, status)
	switch status {
	case BackupStatusSuccess:
		severity = "info"
		title = fmt.Sprintf("Backup Database Sukses · %s", backupJobKindLabel(kind))
		summary = fmt.Sprintf("%s selesai (%s, GPG=%s, R2=%s)", run.ArtifactName, formatBackupBytesHuman(run.SizeBytes), boolLabelID(run.EncryptedGPG), boolLabelID(run.R2Synced))
		body = fmt.Sprintf(
			"[BACKUP DATABASE SUKSES]\nJenis: %s\nSumber: %s\nBerkas: %s\nUkuran: %s\nSHA-256: %s\nEnkripsi GPG AES-256: %s | Sinkron R2: %s\nDurasi: %s\nAturan SLA: setiap %d jam (+%d menit toleransi)\nWaktu Selesai: %s",
			backupJobKindLabel(kind),
			run.TriggerSource,
			defaultIfBlank(run.ArtifactName, "-"),
			formatBackupBytesHuman(run.SizeBytes),
			shaShort,
			boolLabelID(run.EncryptedGPG),
			boolLabelID(run.R2Synced),
			formatBackupDurationHuman(run.DurationMs),
			policy.ExpectedIntervalHours,
			policy.GraceMinutes,
			wib,
		)
	case BackupStatusOverdue:
		severity = "critical"
		title = fmt.Sprintf("KRITIS: Jadwal Backup Database Terlewat · %s", backupJobKindLabel(kind))
		summary = defaultIfBlank(run.ErrorMessage, "Backup rutin melewati batas waktu yang ditetapkan")
		body = fmt.Sprintf(
			"[KRITIS: JADWAL BACKUP DATABASE TERLEWAT]\nJenis: %s\nAturan Jadwal: setiap %d jam (+%d menit toleransi)\nDetail: %s\nWaktu Deteksi: %s\nTindakan: Periksa cron /etc/cron.d/catavor-pg-backup dan /var/log/catavor-pg-backup.log segera.",
			backupJobKindLabel(kind),
			policy.ExpectedIntervalHours,
			policy.GraceMinutes,
			defaultIfBlank(run.ErrorMessage, "Tidak ada backup sukses dalam jendela SLA."),
			wib,
		)
	default:
		severity = "critical"
		title = fmt.Sprintf("KRITIS: Backup Database Gagal · %s", backupJobKindLabel(kind))
		summary = defaultIfBlank(run.ErrorMessage, "Eksekusi backup database gagal")
		body = fmt.Sprintf(
			"[KRITIS: BACKUP DATABASE GAGAL]\nJenis: %s\nSumber: %s\nBerkas: %s\nError: %s\nAturan SLA: setiap %d jam (+%d menit toleransi)\nWaktu Kejadian: %s\nTindakan: Periksa log backup VPS dan status Cloudflare R2 segera.",
			backupJobKindLabel(kind),
			run.TriggerSource,
			defaultIfBlank(run.ArtifactName, "-"),
			defaultIfBlank(run.ErrorMessage, "Kegagalan tidak terinci."),
			policy.ExpectedIntervalHours,
			policy.GraceMinutes,
			wib,
		)
	}

	targetCat := TelegramCatDatabaseBackup
	dedupKey := fmt.Sprintf("db_backup:%d:%s:%s", run.ID, kind, status)
	dedupWindow := 60 * time.Second
	if status != BackupStatusSuccess {
		// Shared dedup key lets backup scripts call catavor-healthcheck.py --send-alert for SMTP + fallback
		// without sending duplicate Telegram messages when the backend outbox already accepted the failure.
		dedupKey = fmt.Sprintf("backup_alert:%s:%s", kind, status)
		dedupWindow = 90 * time.Second
		if !HasActiveTelegramCategoryRoute(TelegramCatDatabaseBackup) && HasActiveTelegramCategoryRoute(TelegramCatSystemError) {
			targetCat = TelegramCatSystemError
		}
	}

	dispatched := DispatchTelegramEvent(TelegramEventInput{
		Category:     targetCat,
		EventKey:     eventKey,
		Severity:     severity,
		DedupKey:     dedupKey,
		DedupWindow:  dedupWindow,
		Title:        title,
		ShortSummary: summary,
		MessageText:  body,
	})

	// If no active dynamic route exists for a critical failure/overdue event, protect delivery via legacy .env fallback.
	if status != BackupStatusSuccess && (!dispatched || !HasActiveTelegramCategoryRoute(targetCat)) {
		NotifyTelegramSystemError("database_backup_"+kind, defaultIfBlank(run.ErrorMessage, title))
	}

	return &run, dispatched, nil
}

func defaultIfBlank(v, fallback string) string {
	if strings.TrimSpace(v) == "" {
		return fallback
	}
	return strings.TrimSpace(v)
}

// ReconcileLocalR2BackupStateFile imports newly completed VPS cron backup runs recorded in
// /var/log/catavor-r2-sync-state.json idempotently (deduplicated by ts_utc).
func ReconcileLocalR2BackupStateFile(db *gorm.DB, stateFilePath string) (*models.DatabaseBackupRun, error) {
	if db == nil {
		return nil, nil
	}
	path := strings.TrimSpace(stateFilePath)
	if path == "" {
		path = backupR2StateFilePath
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return nil, nil
		}
		return nil, nil
	}
	var st struct {
		TSUTC      string `json:"ts_utc"`
		OK         bool   `json:"ok"`
		DumpFile   string `json:"dump_file"`
		DumpBytes  int64  `json:"dump_bytes"`
		DumpSHA256 string `json:"dump_sha256"`
		Error      string `json:"error"`
	}
	if err := json.Unmarshal(raw, &st); err != nil {
		return nil, nil
	}
	tsStr := strings.TrimSpace(st.TSUTC)
	if tsStr == "" {
		return nil, nil
	}

	policy, err := GetOrCreateDatabaseBackupPolicy(db)
	if err != nil {
		return nil, err
	}
	if policy.LastReconciledStateTS == tsStr {
		return nil, nil
	}

	finishedAt, parseErr := time.Parse(time.RFC3339, tsStr)
	if parseErr != nil {
		finishedAt = time.Now().UTC()
	}

	// Skip if an identical run (same artifact + status) was already ingested via direct loopback hook
	if st.DumpFile != "" {
		var existing int64
		statusWant := BackupStatusFailed
		if st.OK {
			statusWant = BackupStatusSuccess
		}
		_ = db.Model(&models.DatabaseBackupRun{}).
			Where("job_kind = ? AND status = ? AND artifact_name = ?", BackupJobKindPGDump, statusWant, st.DumpFile).
			Count(&existing).Error
		if existing > 0 {
			_ = db.Model(&models.DatabaseBackupPolicy{}).Where("id = ?", 1).Update("last_reconciled_state_ts", tsStr).Error
			return nil, nil
		}
	}

	_ = db.Model(&models.DatabaseBackupPolicy{}).Where("id = ?", 1).Update("last_reconciled_state_ts", tsStr).Error

	status := BackupStatusFailed
	if st.OK {
		status = BackupStatusSuccess
	}
	run, _, recErr := RecordDatabaseBackupEvent(db, DatabaseBackupEventInput{
		JobKind:        BackupJobKindPGDump,
		Status:         status,
		TriggerSource:  "r2_state_sync",
		ArtifactName:   st.DumpFile,
		SizeBytes:      st.DumpBytes,
		ChecksumSHA256: st.DumpSHA256,
		EncryptedGPG:   strings.HasSuffix(strings.ToLower(st.DumpFile), ".gpg"),
		R2Synced:       st.OK,
		ErrorMessage:   st.Error,
		FinishedAt:     finishedAt,
	})
	return run, recErr
}

// countDatabaseBackupSubscribedTopics returns how many active TelegramTopic rows subscribe to database_backup.
func countDatabaseBackupSubscribedTopics(db *gorm.DB) int64 {
	if db == nil || !db.Migrator().HasTable(&models.TelegramTopic{}) {
		return 0
	}
	var topics []models.TelegramTopic
	if err := db.Where("is_active = ?", true).Find(&topics).Error; err != nil {
		return 0
	}
	var count int64
	for _, t := range topics {
		var cats []string
		if len(t.EventCategories) > 0 {
			_ = json.Unmarshal(t.EventCategories, &cats)
		}
		for _, c := range cats {
			if strings.EqualFold(strings.TrimSpace(c), TelegramCatDatabaseBackup) {
				count++
				break
			}
		}
	}
	return count
}

// EvaluateDatabaseBackupCompliance inspects recorded backup runs against DatabaseBackupPolicy
// and optionally emits a deduplicated overdue alert if the scheduled cadence has been breached.
func EvaluateDatabaseBackupCompliance(db *gorm.DB, now time.Time, emitOverdueAlert bool) (*DatabaseBackupComplianceStatus, error) {
	if now.IsZero() {
		now = time.Now().UTC()
	}
	policy, err := GetOrCreateDatabaseBackupPolicy(db)
	if err != nil {
		return nil, err
	}
	maxAllowedMin := policy.ExpectedIntervalHours*60 + policy.GraceMinutes
	res := &DatabaseBackupComplianceStatus{
		State:                 "awaiting_first_run",
		Policy:                policy,
		MaxAllowedMinutes:     maxAllowedMin,
		SubscribedTopicsCount: countDatabaseBackupSubscribedTopics(db),
	}
	if db == nil || !db.Migrator().HasTable(&models.DatabaseBackupRun{}) {
		return res, nil
	}

	since7d := now.AddDate(0, 0, -7)
	_ = db.Model(&models.DatabaseBackupRun{}).Where("status = ? AND created_at >= ?", BackupStatusSuccess, since7d).Count(&res.SuccessCount7d).Error
	_ = db.Model(&models.DatabaseBackupRun{}).Where("status IN (?, ?) AND created_at >= ?", BackupStatusFailed, BackupStatusOverdue, since7d).Count(&res.FailedCount7d).Error

	var lastRun models.DatabaseBackupRun
	if err := db.Order("finished_at DESC, id DESC").First(&lastRun).Error; err == nil && lastRun.ID > 0 {
		copied := lastRun
		res.LastRun = &copied
	}

	var lastPGSuccess models.DatabaseBackupRun
	hasSuccess := db.Where("job_kind = ? AND status = ?", BackupJobKindPGDump, BackupStatusSuccess).
		Order("finished_at DESC, id DESC").First(&lastPGSuccess).Error == nil && lastPGSuccess.ID > 0

	if hasSuccess {
		t := lastPGSuccess.FinishedAt.UTC()
		res.LastSuccessAt = &t
		deadline := t.Add(time.Duration(maxAllowedMin) * time.Minute)
		res.NextDeadlineAt = &deadline
		ageMin := int64(now.Sub(t).Minutes())
		if ageMin < 0 {
			ageMin = 0
		}
		res.AgeMinutes = &ageMin

		if now.After(deadline) {
			res.State = "overdue"
		} else if res.LastRun != nil && res.LastRun.JobKind == BackupJobKindPGDump && res.LastRun.Status == BackupStatusFailed && res.LastRun.FinishedAt.After(t) {
			res.State = "failed"
		} else {
			res.State = "healthy"
		}
	} else if res.LastRun != nil {
		if res.LastRun.Status == BackupStatusFailed {
			res.State = "failed"
		} else if res.LastRun.Status == BackupStatusOverdue {
			res.State = "overdue"
		} else {
			res.State = "healthy"
		}
	}

	if emitOverdueAlert && policy.WatchdogEnabled && res.State == "overdue" {
		cooldownDur := time.Duration(policy.ExpectedIntervalHours) * time.Hour
		shouldEmit := policy.LastOverdueAlertAt == nil || now.Sub(*policy.LastOverdueAlertAt) >= cooldownDur
		if shouldEmit {
			_ = db.Model(&models.DatabaseBackupPolicy{}).Where("id = ?", 1).Updates(map[string]interface{}{
				"last_overdue_alert_at": &now,
				"updated_at":            now,
			}).Error
			ageDesc := "tidak diketahui"
			if res.AgeMinutes != nil {
				ageDesc = fmt.Sprintf("%d menit (batas maksimal %d menit)", *res.AgeMinutes, maxAllowedMin)
			}
			_, _, _ = RecordDatabaseBackupEvent(db, DatabaseBackupEventInput{
				JobKind:       BackupJobKindWatchdogSLA,
				Status:        BackupStatusOverdue,
				TriggerSource: "watchdog",
				ErrorMessage:  fmt.Sprintf("Backup rutin PostgreSQL terakhir sudah berumur %s dan melewati aturan jadwal.", ageDesc),
				FinishedAt:    now,
			})
		}
	}

	return res, nil
}

// SendDatabaseBackupComplianceReport dispatches an on-demand compliance snapshot to database_backup topics.
func SendDatabaseBackupComplianceReport(db *gorm.DB, actorName string) (*DatabaseBackupComplianceStatus, bool, error) {
	_, _ = ReconcileLocalR2BackupStateFile(db, backupR2StateFilePath)
	now := time.Now().UTC()
	status, err := EvaluateDatabaseBackupCompliance(db, now, false)
	if err != nil {
		return nil, false, err
	}

	stateLabel := "MENUNGGU EKSEKUSI PERTAMA"
	sev := "info"
	switch status.State {
	case "healthy":
		stateLabel = "SESUAI JADWAL (SEHAT)"
	case "overdue":
		stateLabel = "TERLAMBAT / MELEWATI ATURAN JADWAL"
		sev = "critical"
	case "failed":
		stateLabel = "BACKUP TERAKHIR GAGAL"
		sev = "critical"
	}

	lastSuccessLine := "Belum tercatat"
	if status.LastSuccessAt != nil {
		lastSuccessLine = status.LastSuccessAt.In(time.FixedZone("WIB", 7*3600)).Format("02 Jan 2006 15:04:05 WIB")
	}
	nextDeadlineLine := "-"
	if status.NextDeadlineAt != nil {
		nextDeadlineLine = status.NextDeadlineAt.In(time.FixedZone("WIB", 7*3600)).Format("02 Jan 2006 15:04:05 WIB")
	}

	msg := fmt.Sprintf(
		"[LAPORAN KEPATUHAN BACKUP DATABASE]\nStatus: %s\nAturan Jadwal: setiap %d jam (+%d menit toleransi)\nBackup Sukses Terakhir: %s\nBatas Jadwal Berikutnya: %s\nStatistik 7 Hari: %d sukses · %d gagal/terlambat\nDiminta Oleh: %s\nWaktu Cek: %s",
		stateLabel,
		status.Policy.ExpectedIntervalHours,
		status.Policy.GraceMinutes,
		lastSuccessLine,
		nextDeadlineLine,
		status.SuccessCount7d,
		status.FailedCount7d,
		truncateTextForAlert(actorName, 60),
		wibTimestampNow(),
	)

	dispatched := DispatchTelegramEvent(TelegramEventInput{
		Category:     TelegramCatDatabaseBackup,
		EventKey:     "backup.compliance_report",
		Severity:     sev,
		Title:        fmt.Sprintf("Laporan Status Backup Database · %s", stateLabel),
		ShortSummary: fmt.Sprintf("Status: %s (7h: %d sukses, %d gagal)", stateLabel, status.SuccessCount7d, status.FailedCount7d),
		MessageText:  msg,
	})

	return status, dispatched, nil
}

// StartDatabaseBackupWatchdog periodically reconciles VPS backup state and checks backup SLA compliance.
func StartDatabaseBackupWatchdog(ctx context.Context, db *gorm.DB, interval time.Duration) {
	if db == nil {
		return
	}
	if interval <= 0 {
		interval = 15 * time.Minute
	}
	SafeGo("database_backup_watchdog", func() {
		runPass := func() {
			_, _ = ReconcileLocalR2BackupStateFile(db, backupR2StateFilePath)
			st, err := EvaluateDatabaseBackupCompliance(db, time.Now().UTC(), true)
			var metricCount int64
			if st != nil {
				metricCount = st.SuccessCount7d
			}
			observeCycle("database_backup_watchdog", interval, metricCount, err)
		}

		// Initial reconcile shortly after boot
		runPass()

		ticker := time.NewTicker(interval)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				runPass()
			}
		}
	})
}
