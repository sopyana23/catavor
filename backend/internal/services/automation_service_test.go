package services

import (
	"context"
	"testing"
	"time"

	"catavor-backend/internal/models"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func openAutomationTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open("file:"+t.Name()+"?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Product{},
		&models.ProductImage{},
		&models.ProductVariant{},
		&models.SupportTicket{},
		&models.SupportMessage{},
		&models.SupportAttachment{},
		&models.Notification{},
		&models.NotificationRead{},
		&models.AutomationLog{},
		&models.SearchAnalytics{},
		&models.SearchDailyRollup{},
		&models.MarketDailyRollup{},
		&models.CategoryPriceBenchmark{},
		&models.Category{},
		&models.ProductDailyAnalytics{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	if err := db.Exec(`CREATE TABLE IF NOT EXISTS pending_store_media_deletions (store_id INTEGER PRIMARY KEY, last_attempt_at DATETIME)`).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Exec(`CREATE TABLE IF NOT EXISTS pending_owner_media_deletions (owner_id INTEGER PRIMARY KEY, support_keys TEXT, last_attempt_at DATETIME)`).Error; err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if sqlDB, err := db.DB(); err == nil {
			_ = sqlDB.Close()
		}
	})
	return db
}

func newIsolatedAutomationTracker(db *gorm.DB) *AutomationTracker {
	tr := &AutomationTracker{
		workers:     make(map[string]*WorkerStatus),
		logs:        make([]AutomationLogEntry, 0, 64),
		maxLogs:     200,
		runningBots: make(map[string]bool),
		db:          db,
	}
	for _, w := range []struct{ name, title, interval string }{
		{"promo_expiry", "Promo Expiry", "Manual"},
		{"flash_sale", "Flash Sale", "Manual"},
		{"weekly_summary", "Weekly Summary", "24h"},
		{"item_retention_worker", "Item Retention", "24h"},
		{"ticket_retention_worker", "Ticket Retention", "15m"},
		{"support_lifecycle", "Support Lifecycle", "5m"},
		{"storage_sweeper", "Storage Sweeper", "1h"},
		{"market_intel_worker", "Market Intel", "24h"},
		{"cleaner_worker", "Cleaner", "1h"},
	} {
		tr.workers[w.name] = &WorkerStatus{Name: w.name, Title: w.title, IntervalDesc: w.interval}
	}
	return tr
}

func TestAutomationTracker_SnapshotLogsDiagnosticsAndManualTriggers(t *testing.T) {
	db := openAutomationTestDB(t)
	tr := newIsolatedAutomationTracker(nil)
	tr.SetDB(db)

	// DB-backed logs & in-memory fallback logs
	now := time.Now().UTC()
	tr.RecordLog(AutomationLogEntry{
		BotName:     "promo_expiry",
		BotTitle:    "Promo Expiry",
		Target:      "Toko Demo",
		Action:      "diagnostic",
		TriggerType: "manual_admin",
		TriggeredBy: "Admin",
		Status:      "success",
		Details:     "Ditemukan 2 banner promo.",
		Timestamp:   now,
	})
	tr.RecordLog(AutomationLogEntry{
		BotName:     "flash_sale",
		BotTitle:    "Flash Sale",
		Target:      "Platform",
		Action:      "cycle",
		TriggerType: "cron",
		TriggeredBy: "Daemon",
		Status:      "error",
		Details:     "Timeout koneksi",
		Timestamp:   now,
	})

	// Test DB-backed GetLogs with botFilter, statusFilter, searchQuery, pagination bounds
	logs, total, err := tr.GetLogs("promo_expiry", "success", "banner", 200, 0)
	if err != nil {
		t.Fatalf("GetLogs DB failed: %v", err)
	}
	if total != 1 || len(logs) != 1 || logs[0].BotName != "promo_expiry" {
		t.Errorf("filtered GetLogs DB = (%d, %+v), want 1 promo_expiry", total, logs)
	}

	// Test memory fallback GetLogs when db is nil
	memTr := newIsolatedAutomationTracker(nil)
	memTr.RecordWorkerHeartbeat("weekly_summary", "running", "OK", "", 3, now.Add(-5*time.Minute)) // triggers "late" in snapshot
	memTr.RecordWorkerHeartbeat("flash_sale", "running", "OK", "", 1, now.Add(time.Hour))
	memTr.RecordLog(AutomationLogEntry{BotName: "weekly_summary", BotTitle: "Weekly", Target: "All", Status: "success", Details: "Ringkas harian", Timestamp: now})
	memTr.RecordLog(AutomationLogEntry{BotName: "flash_sale", BotTitle: "Flash", Target: "Item", Status: "error", Details: "Gagal", Timestamp: now})
	memTr.RecordLog(AutomationLogEntry{BotName: "system_boot", Status: "success", Timestamp: now}) // ignored in snapshot stats

	mLogs, mTotal, err := memTr.GetLogs("weekly_summary", "all", "ringkas", 10, 1)
	if err != nil || mTotal != 1 || len(mLogs) != 1 {
		t.Errorf("memory GetLogs = (%d, %v, %v), want 1", mTotal, err, mLogs)
	}
	if outOfBounds, _, _ := memTr.GetLogs("all", "all", "", 10, 99); len(outOfBounds) != 0 {
		t.Errorf("out-of-bounds page should return empty slice, got %d", len(outOfBounds))
	}

	// GetStatusSnapshot (memory branch + TryLockBot executing status + late status)
	memTr.TryLockBot("flash_sale")
	memSnap := memTr.GetStatusSnapshot(context.Background())
	if memSnap["executions_24h"] != int64(2) || memSnap["errors_24h"] != int64(1) {
		t.Errorf("memory snapshot metrics = total:%v err:%v", memSnap["executions_24h"], memSnap["errors_24h"])
	}
	memTr.UnlockBot("flash_sale")

	// DB-backed GetStatusSnapshot
	u := models.User{Name: "Auto User", Email: "auto-u@example.invalid"}
	db.Create(&u)
	db.Create(&models.Store{UserID: u.ID, Slug: "auto-store", StoreTitle: "Auto Store", PromoBanner: "promo.webp"})
	db.Create(&models.Product{StoreID: 1, Name: "Auto Prod", IsActive: true})

	dbSnap := tr.GetStatusSnapshot(context.Background())
	if dbSnap["executions_24h"] != int64(2) || dbSnap["errors_24h"] != int64(1) || dbSnap["success_rate_24h"] != "50.0%" {
		t.Errorf("DB snapshot metrics = %v", dbSnap)
	}

	// RunDiagnostic valid + unknown + panic recovery
	for _, name := range []string{"promo_expiry", "flash_sale", "weekly_summary"} {
		sum, dErr := tr.RunDiagnostic(db, name, "Tester")
		if dErr != nil || sum == "" {
			t.Errorf("RunDiagnostic(%s) = (%q, %v)", name, sum, dErr)
		}
	}
	if _, dErr := tr.RunDiagnostic(db, "unknown_diag", "Tester"); dErr == nil {
		t.Errorf("unknown diagnostic must return error")
	}
	func() {
		defer tr.recoverCycle("flash_sale")
		panic("simulated cycle failure")
	}()

	// TriggerSandboxTestGuide guards & success
	if _, sErr := memTr.TriggerSandboxTestGuide(nil, &u); sErr == nil {
		t.Errorf("nil db sandbox guide must error")
	}
	if _, sErr := tr.TriggerSandboxTestGuide(db, nil); sErr == nil {
		t.Errorf("nil user sandbox guide must error")
	}
	notif, sErr := tr.TriggerSandboxTestGuide(db, &u)
	if sErr != nil || notif == nil || notif.TargetID != u.ID {
		t.Fatalf("TriggerSandboxTestGuide failed: (%+v, %v)", notif, sErr)
	}

	// Synchronous manual triggers
	if stats, iErr := tr.TriggerItemRetentionManual(db, nil); iErr != nil || stats == nil {
		t.Errorf("TriggerItemRetentionManual = (%+v, %v)", stats, iErr)
	}
	if tStats, tErr := tr.TriggerTicketRetentionManual(db); tErr != nil || tStats == nil {
		t.Errorf("TriggerTicketRetentionManual = (%+v, %v)", tStats, tErr)
	}
	if _, slErr := tr.TriggerSupportLifecycleManual(db, "Tester"); slErr != nil {
		t.Errorf("TriggerSupportLifecycleManual = %v", slErr)
	}

	// TriggerStorageSweeperManual already-locked vs normal
	if audited, swErr := tr.TriggerStorageSweeperManual(db); swErr != nil || audited != 1 {
		t.Errorf("TriggerStorageSweeperManual = (%d, %v), want (1, nil)", audited, swErr)
	}
	tr.TryLockBot("storage_sweeper")
	if _, lockErr := tr.TriggerStorageSweeperManual(db); lockErr == nil {
		t.Errorf("locked storage_sweeper should fail second trigger")
	}
	tr.UnlockBot("storage_sweeper")

	// StartStorageSweeper immediate cancel covers worker shutdown cleanly
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	StartStorageSweeper(ctx, db, 0)
	time.Sleep(15 * time.Millisecond)

	// Market rollup & locked manual guards (synchronous path covers runMarketRollup cleanly)
	if dErr := memTr.TriggerDormancyManual(nil, nil); dErr == nil {
		t.Errorf("memTr.TriggerDormancyManual(nil) should return error")
	}
	tr.TryLockBot("store_expiry")
	if dErr := tr.TriggerDormancyManual(db, nil); dErr == nil {
		t.Errorf("locked store_expiry should reject TriggerDormancyManual")
	}
	tr.UnlockBot("store_expiry")
	if cErr := memTr.TriggerCleanerManual(nil); cErr == nil {
		t.Errorf("TriggerCleanerManual(nil) should return error")
	}
	tr.TryLockBot("cleaner_worker")
	if cErr := tr.TriggerCleanerManual(db); cErr == nil {
		t.Errorf("locked cleaner_worker should reject TriggerCleanerManual")
	}
	tr.UnlockBot("cleaner_worker")
	tr.TryLockBot("market_intel_worker")
	if mErr := tr.TriggerMarketIntelManual(db); mErr == nil {
		t.Errorf("locked market_intel_worker should reject manual trigger")
	}
	tr.ScheduledMarketRollup(db) // immediate no-op when locked
	tr.UnlockBot("market_intel_worker")
	tr.ScheduledMarketRollup(db)
}

func TestAutomationCatalog_AllEntriesHaveMetadataAndSearchRollup(t *testing.T) {
	catalog := automationWorkers()
	if len(catalog) != 29 {
		t.Fatalf("automationWorkers() len = %d, want 29", len(catalog))
	}
	if _, ok := catalog["telegram_outbox"]; !ok {
		t.Fatal("automationWorkers() missing telegram_outbox")
	}
	if _, ok := catalog["telegram_outbox_cleaner"]; !ok {
		t.Fatal("automationWorkers() missing telegram_outbox_cleaner")
	}
	if _, ok := catalog["database_backup_watchdog"]; !ok {
		t.Fatal("automationWorkers() missing database_backup_watchdog")
	}
	rollup, ok := catalog["search_rollup"]
	if !ok || rollup == nil {
		t.Fatal("automationWorkers() missing search_rollup")
	}
	if rollup.Category != "analytics" || rollup.Title == "search_rollup" {
		t.Fatalf("unexpected search_rollup metadata: %+v", rollup)
	}
	manual := 0
	for id, w := range catalog {
		if w.Title == "" || w.Category == "" || w.IntervalDesc == "" || w.Conditions == "" {
			t.Errorf("worker %q missing metadata: %+v", id, w)
		}
		if w.Manual {
			manual++
		}
	}
	if manual != 11 {
		t.Errorf("manual worker count = %d, want 11", manual)
	}
}
