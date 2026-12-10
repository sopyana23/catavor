package services

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/models"

	"github.com/glebarez/sqlite"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

func setupBackupMonitorTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatalf("open sqlite db: %v", err)
	}
	if err := db.AutoMigrate(
		&models.TelegramBot{},
		&models.TelegramGroup{},
		&models.TelegramTopic{},
		&models.TelegramOutboxLog{},
		&models.DatabaseBackupPolicy{},
		&models.DatabaseBackupRun{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	return db
}

func TestDatabaseBackupMonitor_RecordsBothSuccessAndFailureIsolatedToBackupTopic(t *testing.T) {
	db := setupBackupMonitorTestDB(t)
	keyMat := "unit-test-backup-monitor-key-v1"
	plainToken := "7555111222:AAH1234567890abcdefghijkLMNOPQRSTUV"

	ConfigureTelegramOutboxForTest(db, keyMat)
	defer ResetTelegramOutboxForTest()

	// Seed Topic #1 subscribed ONLY to system_error, and Topic #2 subscribed ONLY to database_backup.
	_, grp, errTopic := seedTelegramRoutingFixture(
		t, db, keyMat, plainToken, "-100999888777", 11,
		[]string{TelegramCatSystemError}, TelegramDispatchSmartDigest, 20,
	)
	rawBackupCat, _ := json.Marshal([]string{TelegramCatDatabaseBackup})
	backupTopic := models.TelegramTopic{
		GroupID:         grp.ID,
		Name:            "Backup Database Kritis",
		ThreadID:        99,
		EventCategories: datatypes.JSON(rawBackupCat),
		DispatchMode:    TelegramDispatchSmartDigest, // Even if smart_digest, database_backup must NOT coalesce!
		BurstWindowSec:  20,
		IsActive:        true,
		CreatedAt:       time.Now().UTC(),
		UpdatedAt:       time.Now().UTC(),
	}
	if err := db.Create(&backupTopic).Error; err != nil {
		t.Fatalf("create backup topic: %v", err)
	}
	InvalidateTelegramRoutingCache()

	// 1. Record SUCCESS backup
	runOK, dispatchedOK, err := RecordDatabaseBackupEvent(db, DatabaseBackupEventInput{
		JobKind:        BackupJobKindPGDump,
		Status:         BackupStatusSuccess,
		TriggerSource:  "cron",
		ArtifactName:   "catavor-20261210-121501.dump.gpg",
		SizeBytes:      283545,
		ChecksumSHA256: "abcdef0123456789abcdef0123456789",
		DurationMs:     4200,
		EncryptedGPG:   true,
		R2Synced:       true,
	})
	if err != nil {
		t.Fatalf("record success backup: %v", err)
	}
	if !dispatchedOK || runOK.Status != BackupStatusSuccess {
		t.Fatalf("expected dispatched success run, got dispatched=%v status=%s", dispatchedOK, runOK.Status)
	}

	// 2. Record FAILED backup
	runFail, dispatchedFail, err := RecordDatabaseBackupEvent(db, DatabaseBackupEventInput{
		JobKind:       BackupJobKindPGDump,
		Status:        BackupStatusFailed,
		TriggerSource: "cron",
		ErrorMessage:  "pg_dump exit=1: connection refused",
	})
	if err != nil {
		t.Fatalf("record failed backup: %v", err)
	}
	if !dispatchedFail || runFail.Status != BackupStatusFailed {
		t.Fatalf("expected dispatched failed run, got dispatched=%v status=%s", dispatchedFail, runFail.Status)
	}

	// Verify BOTH runs persisted in database_backup_runs
	var runs []models.DatabaseBackupRun
	_ = db.Order("id ASC").Find(&runs).Error
	if len(runs) != 2 {
		t.Fatalf("expected 2 database_backup_runs rows, got %d", len(runs))
	}

	// Verify BOTH events queued ONLY into backupTopic (0 into errTopic) and NOT coalesced into 1 row!
	var errTopicLogs int64
	_ = db.Model(&models.TelegramOutboxLog{}).Where("topic_id = ?", errTopic.ID).Count(&errTopicLogs).Error
	if errTopicLogs != 0 {
		t.Fatalf("database_backup MUST stay isolated from system_error topic, got %d rows", errTopicLogs)
	}

	var backupLogs []models.TelegramOutboxLog
	_ = db.Where("topic_id = ?", backupTopic.ID).Order("id ASC").Find(&backupLogs).Error
	if len(backupLogs) != 2 {
		t.Fatalf("expected 2 separate non-coalesced Telegram outbox logs for success & failure, got %d", len(backupLogs))
	}
	if backupLogs[0].Severity != "info" || !strings.Contains(backupLogs[0].MessageText, "[BACKUP DATABASE SUKSES]") {
		t.Fatalf("unexpected success message: sev=%s text=%s", backupLogs[0].Severity, backupLogs[0].MessageText)
	}
	if backupLogs[1].Severity != "critical" || !strings.Contains(backupLogs[1].MessageText, "[KRITIS: BACKUP DATABASE GAGAL]") {
		t.Fatalf("unexpected failure message: sev=%s text=%s", backupLogs[1].Severity, backupLogs[1].MessageText)
	}
}

func TestDatabaseBackupMonitor_R2StateReconcileAndOverdueWatchdog(t *testing.T) {
	db := setupBackupMonitorTestDB(t)
	keyMat := "unit-test-backup-watchdog-key"
	plainToken := "7555111333:AAH1234567890abcdefghijkLMNOPQRSTUV"

	ConfigureTelegramOutboxForTest(db, keyMat)
	defer ResetTelegramOutboxForTest()

	seedTelegramRoutingFixture(
		t, db, keyMat, plainToken, "-100999888666", 77,
		[]string{TelegramCatDatabaseBackup}, TelegramDispatchInstantPaced, 20,
	)

	// Write a temp JSON state file mirroring VPS /var/log/catavor-r2-sync-state.json (8 hours old)
	oldTS := time.Now().UTC().Add(-8 * time.Hour).Truncate(time.Second)
	statePath := filepath.Join(t.TempDir(), "r2-sync-state.json")
	stateJSON, _ := json.Marshal(map[string]interface{}{
		"ts_utc":      oldTS.Format(time.RFC3339),
		"ok":          true,
		"dump_file":   "catavor-20261210-001501.dump.gpg",
		"dump_bytes":  281283,
		"dump_sha256": "11223344556677889900aabbccddeeff",
	})
	if err := os.WriteFile(statePath, stateJSON, 0600); err != nil {
		t.Fatalf("write temp state file: %v", err)
	}

	// First reconcile imports the run
	run1, err := ReconcileLocalR2BackupStateFile(db, statePath)
	if err != nil || run1 == nil {
		t.Fatalf("expected reconciled run, got run=%v err=%v", run1, err)
	}
	// Second reconcile with same ts_utc must be idempotent no-op
	run2, err := ReconcileLocalR2BackupStateFile(db, statePath)
	if err != nil || run2 != nil {
		t.Fatalf("expected idempotent skip on duplicate ts_utc, got run=%v err=%v", run2, err)
	}

	// Evaluate compliance at now (8h > 6h + 60m = 7h default SLA) -> MUST detect overdue and emit 1 critical alert
	now := time.Now().UTC()
	st, err := EvaluateDatabaseBackupCompliance(db, now, true)
	if err != nil {
		t.Fatalf("EvaluateDatabaseBackupCompliance: %v", err)
	}
	if st.State != "overdue" {
		t.Fatalf("expected state=overdue for 8h old backup under 6h+60m policy, got %s", st.State)
	}
	if st.SubscribedTopicsCount != 1 {
		t.Fatalf("expected SubscribedTopicsCount=1, got %d", st.SubscribedTopicsCount)
	}

	var overdueLogs int64
	_ = db.Model(&models.TelegramOutboxLog{}).Where("event_key = ?", "backup.watchdog_sla.overdue").Count(&overdueLogs).Error
	if overdueLogs != 1 {
		t.Fatalf("expected exactly 1 overdue alert emitted, got %d", overdueLogs)
	}

	// Re-running watchdog 15 minutes later must NOT spam duplicate overdue alerts within the 6h cooldown
	_, _ = EvaluateDatabaseBackupCompliance(db, now.Add(15*time.Minute), true)
	_ = db.Model(&models.TelegramOutboxLog{}).Where("event_key = ?", "backup.watchdog_sla.overdue").Count(&overdueLogs).Error
	if overdueLogs != 1 {
		t.Fatalf("expected overdue alert deduplicated within cooldown window, got %d", overdueLogs)
	}

	// Once a fresh pg_dump succeeds, compliance flips back to healthy
	_, _, err = RecordDatabaseBackupEvent(db, DatabaseBackupEventInput{
		JobKind:      BackupJobKindPGDump,
		Status:       BackupStatusSuccess,
		ArtifactName: "catavor-fresh.dump.gpg",
		SizeBytes:    290000,
		EncryptedGPG: true,
		R2Synced:     true,
		FinishedAt:   now.Add(20 * time.Minute),
	})
	if err != nil {
		t.Fatalf("record recovery backup: %v", err)
	}
	stAfter, _ := EvaluateDatabaseBackupCompliance(db, now.Add(25*time.Minute), true)
	if stAfter.State != "healthy" {
		t.Fatalf("expected state=healthy after fresh success backup, got %s", stAfter.State)
	}
}
