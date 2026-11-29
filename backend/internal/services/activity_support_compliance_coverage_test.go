package services

import (
	"bytes"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/models"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func openWave2ServicesDB(t *testing.T) *gorm.DB {
	t.Helper()
	name := strings.NewReplacer("/", "_", " ", "_").Replace(t.Name())
	db, err := gorm.Open(sqlite.Open("file:"+name+"?mode=memory&cache=shared"),
		&gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.ActivityLog{},
		&models.ArchivedActivityLog{},
		&models.SupportTicket{},
		&models.SupportMessage{},
		&models.SupportAttachment{},
		&models.AutomationLog{},
		&models.EmailJob{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	sqlDB, _ := db.DB()
	sqlDB.SetMaxOpenConns(1)
	return db
}

func TestActivityLogRedactionChainVerifyCleanAndCSV(t *testing.T) {
	if _, err := VerifyActivityLogChain(nil, 100); err == nil {
		t.Fatal("VerifyActivityLogChain(nil) must error")
	}

	ConfigureAuditHMACKey("wave2-test-audit-secret-0123456789", "")
	t.Cleanup(func() { ConfigureAuditHMACKey("", "") })

	// 1. Sensitive key detection & recursive redaction.
	for _, k := range []string{"password", "refresh_token", "api_key", "webhook_secret"} {
		if !isSensitiveAuditKey(k) {
			t.Errorf("expected key %q to be treated as sensitive", k)
		}
	}
	if isSensitiveAuditKey("") || isSensitiveAuditKey("product_name") {
		t.Error("empty or benign key flagged as sensitive")
	}

	sanitized := redactAuditValue(map[string]interface{}{
		"password": "super-secret-value",
		"nested": map[string]string{
			"Authorization": "Bearer abc",
			"title":         "Kandang Kucing",
		},
		"items": []interface{}{
			map[string]interface{}{"webhook_secret": "whsec_123", "ok": "yes"},
		},
	}).(map[string]interface{})
	if sanitized["password"] != "[REDACTED]" {
		t.Errorf("top-level password not redacted: %v", sanitized["password"])
	}
	if nested, _ := sanitized["nested"].(map[string]interface{}); nested["Authorization"] != "[REDACTED]" || nested["title"] != "Kandang Kucing" {
		t.Errorf("nested map redaction wrong: %v", nested)
	}

	db := openWave2ServicesDB(t)

	// Empty DB report.
	emptyReport, err := VerifyActivityLogChain(db, 10)
	if err != nil || !emptyReport.Intact || emptyReport.CheckedCount != 0 {
		t.Fatalf("empty VerifyActivityLogChain = (%+v, %v)", emptyReport, err)
	}

	// Legacy unchained baseline row before hash-chain starts must remain Intact.
	legacy := models.ActivityLog{
		ActorName: "Legacy Bot",
		Action:    "legacy.seed",
		Category:  "system",
		CreatedAt: time.Now().UTC().Add(-2 * time.Hour),
	}
	if err := db.Create(&legacy).Error; err != nil {
		t.Fatal(err)
	}

	storeID := uint(4)
	userID := uint(8)
	RecordActivity(RecordActivityParams{
		DB:          db,
		StoreID:     &storeID,
		UserID:      &userID,
		ActorRole:   "merchant",
		ActorName:   "=MaliciousUser",
		ActorEmail:  "m@example.test",
		Action:      "product.create",
		Category:    "catalog",
		EntityType:  "product",
		EntityTitle: "+SUM(A1)",
		Description: "Tambah produk aman",
		Changes:     map[string]interface{}{"api_key": "secret-123", "price": 50000},
		IPAddress:   "127.0.0.1",
	})
	RecordActivity(RecordActivityParams{
		DB:         db,
		StoreID:    &storeID,
		UserID:     &userID,
		ActorRole:  "superadmin",
		ActorName:  "Admin",
		Action:     "billing.adjust",
		Category:   "billing",
		EntityType: "plan",
	})
	_ = GetAuditWriteFailures()

	intactReport, err := VerifyActivityLogChain(db, 100)
	if err != nil || !intactReport.Intact || intactReport.UnchainedLegacyCount != 1 || intactReport.ChainedCount != 2 {
		t.Fatalf("expected intact report with 1 legacy + 2 chained, got %+v err=%v", intactReport, err)
	}

	// CSV export writes BOM + neutralizes leading '=' / '+'.
	var logs []models.ActivityLog
	if err := db.Order("id ASC").Find(&logs).Error; err != nil {
		t.Fatal(err)
	}
	var csvBuf bytes.Buffer
	if err := ExportActivityLogsCSV(&csvBuf, logs); err != nil {
		t.Fatalf("ExportActivityLogsCSV: %v", err)
	}
	csvStr := csvBuf.String()
	if !strings.HasPrefix(csvStr, "\xEF\xBB\xBF") || !strings.Contains(csvStr, "'=MaliciousUser") || !strings.Contains(csvStr, "'+SUM(A1)") {
		t.Fatalf("CSV BOM/formula sanitization failed:\n%s", csvStr)
	}

	// Tampering content breaks HMAC verification.
	var target models.ActivityLog
	if err := db.Where("chain_seq = ?", 2).First(&target).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Model(&models.ActivityLog{}).Where("id = ?", target.ID).Update("description", "TAMPERED").Error; err != nil {
		t.Fatal(err)
	}
	tamperReport, err := VerifyActivityLogChain(db, 100)
	if err != nil || tamperReport.Intact || tamperReport.BrokenAtID == nil || *tamperReport.BrokenAtID != target.ID {
		t.Fatalf("expected tamper detection at id=%d, got %+v err=%v", target.ID, tamperReport, err)
	}

	// CleanOldActivityLogs archives >90d free-store non-critical logs and preserves security/billing logs.
	freeStore := models.Store{UserID: 1, Slug: "free-clean", StoreTitle: "Free Clean", Plan: "free"}
	if err := db.Create(&freeStore).Error; err != nil {
		t.Fatal(err)
	}
	oldTime := time.Now().UTC().AddDate(0, 0, -120)
	oldCatalog := models.ActivityLog{
		StoreID:   &freeStore.ID,
		ActorName: "M",
		Action:    "product.update",
		Category:  "catalog",
		CreatedAt: oldTime,
	}
	oldSecurity := models.ActivityLog{
		StoreID:   &freeStore.ID,
		ActorName: "M",
		Action:    "auth.login",
		Category:  "security",
		CreatedAt: oldTime,
	}
	if err := db.Create(&oldCatalog).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&oldSecurity).Error; err != nil {
		t.Fatal(err)
	}
	processed, err := CleanOldActivityLogs(db)
	if err != nil || processed != 1 {
		t.Fatalf("CleanOldActivityLogs = (processed=%d, err=%v), want (1, nil)", processed, err)
	}
	var archivedCount int64
	_ = db.Model(&models.ArchivedActivityLog{}).Where("original_id = ?", oldCatalog.ID).Count(&archivedCount).Error
	if archivedCount != 1 {
		t.Errorf("archivedCount = %d, want 1", archivedCount)
	}
	var retainedSec int64
	_ = db.Model(&models.ActivityLog{}).Where("id = ?", oldSecurity.ID).Count(&retainedSec).Error
	if retainedSec != 1 {
		t.Errorf("security log <365d must NOT be pruned early, retained=%d", retainedSec)
	}
}

func TestSupportLifecycleAndComplianceEmails(t *testing.T) {
	if _, err := RunSupportLifecycle(nil, nil, "cron", "system"); err == nil {
		t.Fatal("RunSupportLifecycle(nil) must error")
	}

	db := openWave2ServicesDB(t)
	now := time.Now().UTC()

	owner := models.User{Name: "Pemilik Toko", Email: "owner-sup@example.test", Password: "x"}
	if err := db.Create(&owner).Error; err != nil {
		t.Fatal(err)
	}

	tRemind := models.SupportTicket{
		TicketNumber:  "TCK-R1",
		UserID:        owner.ID,
		Subject:       "Reminder",
		Category:      "general",
		Status:        "waiting_user",
		ReminderCount: 0,
		LastMessageAt: now.Add(-80 * time.Hour),
	}
	remSent := now.Add(-50 * time.Hour)
	tResolve := models.SupportTicket{
		TicketNumber:   "TCK-RES",
		UserID:         owner.ID,
		Subject:        "Resolve",
		Category:       "general",
		Status:         "waiting_user",
		ReminderCount:  1,
		LastMessageAt:  now.Add(-140 * time.Hour),
		ReminderSentAt: &remSent,
	}
	resAt := now.AddDate(0, 0, -8)
	tClose := models.SupportTicket{
		TicketNumber:  "TCK-CLS",
		UserID:        owner.ID,
		Subject:       "Close",
		Category:      "general",
		Status:        "resolved",
		LastMessageAt: now.AddDate(0, 0, -10),
		ResolvedAt:    &resAt,
	}
	slaDue := now.Add(-2 * time.Hour)
	tSLA := models.SupportTicket{
		TicketNumber:  "TCK-SLA",
		UserID:        owner.ID,
		Subject:       "SLA Breach",
		Category:      "billing",
		Status:        "open",
		LastMessageAt: now.Add(-4 * time.Hour),
		SLADueAt:      &slaDue,
	}
	for _, tk := range []*models.SupportTicket{&tRemind, &tResolve, &tClose, &tSLA} {
		if err := db.Create(tk).Error; err != nil {
			t.Fatal(err)
		}
	}

	strg := &mockRetentionStorage{}
	summary, err := RunSupportLifecycle(db, strg, "manual", "admin")
	if err != nil {
		t.Fatalf("RunSupportLifecycle: %v (summary=%s)", err, summary)
	}

	var gotRemind, gotResolve, gotClose, gotSLA models.SupportTicket
	_ = db.First(&gotRemind, tRemind.ID).Error
	_ = db.First(&gotResolve, tResolve.ID).Error
	_ = db.First(&gotClose, tClose.ID).Error
	_ = db.First(&gotSLA, tSLA.ID).Error
	if gotRemind.ReminderCount != 1 {
		t.Errorf("tRemind.ReminderCount = %d, want 1", gotRemind.ReminderCount)
	}
	if gotResolve.Status != "resolved" {
		t.Errorf("tResolve.Status = %q, want resolved", gotResolve.Status)
	}
	if gotClose.Status != "closed" {
		t.Errorf("tClose.Status = %q, want closed", gotClose.Status)
	}
	if !gotSLA.SLABreached {
		t.Errorf("tSLA.SLABreached = false, want true")
	}

	// Compliance email templates queue HTML-escaped notifications cleanly.
	prevQueue := globalEmailQueue
	globalEmailQueue = &EmailQueueService{db: db}
	t.Cleanup(func() { globalEmailQueue = prevQueue })

	SendSingleCatalogBannedEmail("", "Ignored", "ignored", "", "", "")
	SendIdentityBannedEmail("", "Ignored", "", "", "")
	SendSingleCatalogBannedEmail("merchant-ban@example.test", "<script>alert(1)</script>", "toko-xss", "", "", "")
	SendIdentityBannedEmail("id-ban@example.test", "<b>Nama</b>", "", "", "<b>Catatan</b>")

	var jobs []models.EmailJob
	if err := db.Where("category = ?", "compliance_banned").Find(&jobs).Error; err != nil {
		t.Fatal(err)
	}
	if len(jobs) != 2 {
		t.Fatalf("queued compliance_banned jobs = %d, want 2", len(jobs))
	}
	for _, j := range jobs {
		if strings.Contains(j.BodyHTML, "<script>") {
			t.Errorf("XSS payload was not HTML-escaped in EmailJob body")
		}
	}
}
