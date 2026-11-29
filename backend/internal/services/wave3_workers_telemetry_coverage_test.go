package services

import (
	"context"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/models"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func openWave3ServicesDB(t *testing.T) *gorm.DB {
	t.Helper()
	name := strings.NewReplacer("/", "_", " ", "_").Replace(t.Name())
	db, err := gorm.Open(sqlite.Open("file:"+name+"?mode=memory&cache=shared"),
		&gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.UserSession{},
		&models.Store{},
		&models.Notification{},
		&models.NotificationRecipient{},
		&models.NotificationRead{},
		&models.SupportTicket{},
		&models.AutomationLog{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	sqlDB, _ := db.DB()
	sqlDB.SetMaxOpenConns(1)
	return db
}

func TestNotificationCleanerPublishAudienceAndCleanup(t *testing.T) {
	if _, err := PublishDueScheduledBroadcasts(nil); err == nil {
		t.Fatal("PublishDueScheduledBroadcasts(nil) must error")
	}
	if err := runCleanup(nil); err == nil {
		t.Fatal("runCleanup(nil) must error")
	}
	if got := EstimateBroadcastAudience(nil, "all", "", 0, 0); got != 0 {
		t.Errorf("EstimateBroadcastAudience(nil) = %d, want 0", got)
	}

	db := openWave3ServicesDB(t)
	now := time.Now().UTC()

	// Stores: 2 eligible (1 pro_starter, 1 free) + 1 blacklisted + 1 dormancy banned.
	stores := []models.Store{
		{UserID: 1, Slug: "s-free", StoreTitle: "Free", Plan: "free", DormancyStatus: "active"},
		{UserID: 2, Slug: "s-pro", StoreTitle: "Pro", Plan: "pro_starter", DormancyStatus: "active"},
		{UserID: 3, Slug: "s-black", StoreTitle: "Black", Plan: "free", DormancyStatus: "active", IsBlacklisted: true},
		{UserID: 4, Slug: "s-ban", StoreTitle: "Ban", Plan: "free", DormancyStatus: "banned"},
	}
	for i := range stores {
		if err := db.Create(&stores[i]).Error; err != nil {
			t.Fatal(err)
		}
	}

	if got := EstimateBroadcastAudience(db, "all", "", 0, 0); got != 2 {
		t.Errorf("EstimateBroadcastAudience(all) = %d, want 2 (exclude blacklisted/banned)", got)
	}
	if got := EstimateBroadcastAudience(db, "plan", "pro", 0, 0); got != 1 {
		t.Errorf("EstimateBroadcastAudience(plan=pro) = %d, want 1", got)
	}
	if got := EstimateBroadcastAudience(db, "plan", "free", 0, 0); got != 1 {
		t.Errorf("EstimateBroadcastAudience(plan=free) = %d, want 1", got)
	}
	if got := EstimateBroadcastAudience(db, "plan", "", 0, 0); got != 0 {
		t.Errorf("EstimateBroadcastAudience(plan empty) = %d, want 0", got)
	}
	if got := EstimateBroadcastAudience(db, "specific", "", 0, 7); got != 7 {
		t.Errorf("EstimateBroadcastAudience(specific) = %d, want 7", got)
	}
	if got := EstimateBroadcastAudience(db, "single_store", "", 10, 0); got != 1 {
		t.Errorf("EstimateBroadcastAudience(single_store) = %d, want 1", got)
	}
	if got := EstimateBroadcastAudience(db, "single_user", "", 0, 0); got != 0 {
		t.Errorf("EstimateBroadcastAudience(single_user zero) = %d, want 0", got)
	}
	if got := EstimateBroadcastAudience(db, "unknown", "", 0, 0); got != 0 {
		t.Errorf("EstimateBroadcastAudience(unknown) = %d, want 0", got)
	}

	// Scheduled broadcasts: 1 due specific, 1 future scheduled, 1 expired + old targeted/revoked/read cleanup cases.
	pastDue := now.Add(-5 * time.Minute)
	future := now.Add(2 * time.Hour)
	expiredAt := now.Add(-1 * time.Hour)
	fortyDaysAgo := now.Add(-40 * 24 * time.Hour)
	hundredDaysAgo := now.Add(-100 * 24 * time.Hour)

	notifs := []models.Notification{
		{
			ID: "due-spec-1", TargetType: "specific", TargetID: 0, Category: "INFO",
			Title: "Siaran Due", Message: "Halo", Status: "scheduled", ScheduledAt: &pastDue,
		},
		{
			ID: "future-1", TargetType: "all", Category: "INFO",
			Title: "Masa Depan", Message: "Nanti", Status: "scheduled", ScheduledAt: &future,
		},
		{
			ID: "expired-1", TargetType: "all", Category: "INFO",
			Title: "Kedaluwarsa", Message: "Hapus", Status: "published", ExpiresAt: &expiredAt,
		},
		{
			ID: "old-promo", TargetType: "single_store", TargetID: 1, Category: "PROMO",
			Title: "Promo Lama", Message: "Hapus", Status: "published", CreatedAt: fortyDaysAgo,
		},
		{
			ID: "old-sec", TargetType: "single_store", TargetID: 1, Category: "KEAMANAN",
			Title: "Audit Keamanan", Message: "Simpan", Status: "published", CreatedAt: fortyDaysAgo,
		},
		{
			ID: "revoked-old", TargetType: "all", Category: "INFO",
			Title: "Revoked Lama", Message: "Hapus", Status: "revoked", RevokedAt: &hundredDaysAgo,
		},
	}
	for i := range notifs {
		if err := db.Create(&notifs[i]).Error; err != nil {
			t.Fatal(err)
		}
	}
	sid := stores[0].ID
	if err := db.Create(&models.NotificationRecipient{NotificationID: "due-spec-1", RecipientType: "store", RecipientID: sid}).Error; err != nil {
		t.Fatal(err)
	}
	// Add orphaned read receipt & old dismissed read receipt + expired user session.
	_ = db.Create(&models.NotificationRead{NotificationID: "ghost-notif", StoreID: &sid, UserID: 1, ReadAt: now}).Error
	_ = db.Create(&models.NotificationRead{NotificationID: "old-sec", StoreID: &sid, UserID: 1, ReadAt: fortyDaysAgo, DismissedAt: &fortyDaysAgo}).Error
	_ = db.Create(&models.UserSession{UserID: 1, TokenID: "old-sess-jti", ExpiresAt: fortyDaysAgo}).Error

	pubCount, err := PublishDueScheduledBroadcasts(db)
	if err != nil || pubCount != 1 {
		t.Fatalf("PublishDueScheduledBroadcasts = (count=%d, err=%v), want (1, nil)", pubCount, err)
	}
	var pubRow models.Notification
	_ = db.First(&pubRow, "id = ?", "due-spec-1").Error
	if pubRow.Status != "published" || pubRow.TargetAudienceCount != 1 {
		t.Errorf("expected due-spec-1 published with audience=1, got %+v", pubRow)
	}

	if err := runCleanup(db); err != nil {
		t.Fatalf("runCleanup: %v", err)
	}
	var remExpired, remPromo, remRevoked, remSec, remGhostRead int64
	_ = db.Model(&models.Notification{}).Where("id = ?", "expired-1").Count(&remExpired).Error
	_ = db.Model(&models.Notification{}).Where("id = ?", "old-promo").Count(&remPromo).Error
	_ = db.Model(&models.Notification{}).Where("id = ?", "revoked-old").Count(&remRevoked).Error
	_ = db.Model(&models.Notification{}).Where("id = ?", "old-sec").Count(&remSec).Error
	_ = db.Model(&models.NotificationRead{}).Where("notification_id = ?", "ghost-notif").Count(&remGhostRead).Error
	if remExpired != 0 || remPromo != 0 || remRevoked != 0 || remGhostRead != 0 {
		t.Errorf("expected cleanup to purge expired/oldPromo/revoked/ghostRead, got (%d,%d,%d,%d)", remExpired, remPromo, remRevoked, remGhostRead)
	}
	if remSec != 1 {
		t.Errorf("KEAMANAN notification must be preserved past 30d, got count=%d", remSec)
	}

	// Background goroutines start and exit cleanly on cancel.
	ctx, cancel := context.WithCancel(context.Background())
	StartNotificationCleaner(ctx, db, 10*time.Millisecond)
	StartBroadcastScheduler(ctx, db, 10*time.Millisecond)
	time.Sleep(30 * time.Millisecond)
	cancel()
}

func TestDormancyTokenValidationReactivationAndMetrics(t *testing.T) {
	// canSelfReactivateDormancy policy matrix.
	if canSelfReactivateDormancy(nil) {
		t.Error("nil store must not self-reactivate")
	}
	for _, tc := range []struct {
		name  string
		store models.Store
		want  bool
	}{
		{"banned_status", models.Store{DormancyStatus: "banned"}, false},
		{"purged_status", models.Store{DormancyStatus: "purged"}, false},
		{"blacklisted", models.Store{IsBlacklisted: true}, false},
		{"moderation_violation", models.Store{IsSuspended: true, DormancyStatus: "suspended", SuspensionReason: "moderation_violation"}, false},
		{"manual_suspend_fail_closed", models.Store{IsSuspended: true, DormancyStatus: "active", SuspensionReason: "manual"}, false},
		{"dormancy_suspended", models.Store{IsSuspended: true, DormancyStatus: "suspended", SuspensionReason: "dormancy"}, true},
	} {
		if got := canSelfReactivateDormancy(&tc.store); got != tc.want {
			t.Errorf("%s: canSelfReactivateDormancy = %v, want %v", tc.name, got, tc.want)
		}
	}

	nilMetrics := GetDormancyMetrics(nil)
	if nilMetrics["total_stores"].(int64) != 0 {
		t.Errorf("nil GetDormancyMetrics = %v", nilMetrics)
	}

	db := openWave3ServicesDB(t)
	user := models.User{Name: "Pemilik", Email: "dorm@example.test", Password: "x"}
	if err := db.Create(&user).Error; err != nil {
		t.Fatal(err)
	}

	tok := generateSecureToken()
	if len(tok) != 64 {
		t.Fatalf("generateSecureToken len=%d, want 64", len(tok))
	}

	dormantStore := models.Store{
		UserID:            user.ID,
		Slug:              "toko-dorman",
		StoreTitle:        "Toko Dorman",
		Plan:              "free",
		DormancyStatus:    "suspended",
		IsSuspended:       true,
		SuspensionReason:  "dormancy",
		ReactivationToken: tok,
	}
	modStore := models.Store{
		UserID:            user.ID,
		Slug:              "toko-mod",
		StoreTitle:        "Toko Mod",
		Plan:              "free",
		DormancyStatus:    "suspended",
		IsSuspended:       true,
		SuspensionReason:  "moderation_violation",
		ReactivationToken: "mod-token-123",
	}
	warnStore := models.Store{
		UserID:         user.ID,
		Slug:           "toko-warn",
		StoreTitle:     "Toko Warn",
		Plan:           "free",
		DormancyStatus: "warning_1",
	}
	for _, s := range []*models.Store{&dormantStore, &modStore, &warnStore} {
		if err := db.Create(s).Error; err != nil {
			t.Fatal(err)
		}
	}

	// Metrics before reactivation.
	mBefore := GetDormancyMetrics(db)
	if mBefore["suspended_free"].(int64) != 2 || mBefore["warning_1_free"].(int64) != 1 || mBefore["total_stores"].(int64) != 3 {
		t.Fatalf("unexpected GetDormancyMetrics: %+v", mBefore)
	}

	// Create 1 dormancy ticket + 1 moderation appeal ticket on dormantStore.
	now := time.Now().UTC()
	dormTicket := models.SupportTicket{TicketNumber: "TCK-D1", UserID: user.ID, StoreID: &dormantStore.ID, Subject: "Perpanjang masa aktif katalog", Category: "account", Status: "open", LastMessageAt: now}
	appealTicket := models.SupportTicket{TicketNumber: "TCK-M1", UserID: user.ID, StoreID: &dormantStore.ID, Subject: "Banding Pelanggaran", Category: "account", Status: "open", LastMessageAt: now}
	_ = db.Create(&dormTicket).Error
	_ = db.Create(&appealTicket).Error
	createInAppDormancyNotification(db, dormantStore.ID, "Peringatan", "Aktifkan kembali", "warning")

	// Token validation checks.
	if _, err := ValidateReactivationToken(db, ""); err == nil {
		t.Fatal("empty reactivation token must error")
	}
	if _, err := ValidateReactivationToken(db, "mod-token-123"); err == nil {
		t.Fatal("moderation violation store must be rejected by ValidateReactivationToken")
	}
	validated, err := ValidateReactivationToken(db, tok)
	if err != nil || validated.ID != dormantStore.ID {
		t.Fatalf("ValidateReactivationToken = (%+v, %v)", validated, err)
	}

	// ReactivateStoreByToken clears token + dormancy ticket while leaving moderation appeal open.
	reactivated, err := ReactivateStoreByToken(db, tok)
	if err != nil || reactivated.DormancyStatus != "active" || reactivated.IsSuspended || reactivated.ReactivationToken != "" {
		t.Fatalf("ReactivateStoreByToken = (%+v, %v)", reactivated, err)
	}
	// Token cannot be replayed once consumed.
	if _, err := ValidateReactivationToken(db, tok); err == nil {
		t.Fatal("consumed reactivation token must not replay")
	}
	var gotDormTk, gotAppealTk models.SupportTicket
	_ = db.First(&gotDormTk, dormTicket.ID).Error
	_ = db.First(&gotAppealTk, appealTicket.ID).Error
	if gotDormTk.Status != "resolved" {
		t.Errorf("dormancy ticket status=%q, want resolved", gotDormTk.Status)
	}
	if gotAppealTk.Status != "open" {
		t.Errorf("moderation appeal ticket must stay open, got %q", gotAppealTk.Status)
	}

	// ReactivateStoreByID checks.
	if _, err := ReactivateStoreByID(db, 0); err == nil {
		t.Fatal("ReactivateStoreByID(0) must error")
	}
	if _, err := ReactivateStoreByID(db, modStore.ID); err == nil {
		t.Fatal("ReactivateStoreByID on moderation store must error")
	}
	if resWarn, err := ReactivateStoreByID(db, warnStore.ID); err != nil || resWarn.DormancyStatus != "active" {
		t.Fatalf("ReactivateStoreByID(warnStore) = (%+v, %v)", resWarn, err)
	}

	t.Setenv("APP_BASE_URL", "https://catavor.com/")
	if got := getAppBaseURL(); got != "https://catavor.com" {
		t.Errorf("getAppBaseURL = %q, want https://catavor.com", got)
	}
	if k := extractStorageKeyFromURL("/storage/stores/5/logo.webp"); k != "stores/5/logo.webp" {
		t.Errorf("extractStorageKeyFromURL = %q", k)
	}
}

func TestSearchTelemetrySanitizerAndTrendingNilGuard(t *testing.T) {
	if got := CleanSearchKeyword("  Kandang!!  Besi  #1  "); got != "kandang besi 1" {
		t.Errorf("CleanSearchKeyword = %q", got)
	}

	for _, invalid := range []string{
		"a",
		strings.Repeat("x ", 10),
		strings.Repeat("a", 65),
		"aaaaaa",
		"user@example.com",
		"https://wa.me/6281234567",
		"081234567890",
		"qwrtypsdfg",
	} {
		if IsValidSearchKeyword(invalid) {
			t.Errorf("expected IsValidSearchKeyword(%q) = false", invalid)
		}
	}

	for _, valid := range []string{"ac", "cctv", "umkm", "beras 10kg", "murai batu", "rumah shm"} {
		if !IsValidSearchKeyword(valid) {
			t.Errorf("expected IsValidSearchKeyword(%q) = true", valid)
		}
	}

	if err := CalculateRolling7DayTrendingScores(nil); err == nil {
		t.Fatal("CalculateRolling7DayTrendingScores(nil) must error")
	}
}
