package services

import (
	"context"
	"os"
	"path/filepath"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/storage"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func openDormancyTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open("file:"+t.Name()+"?mode=memory&cache=shared"), &gorm.Config{
		Logger:  logger.Default.LogMode(logger.Silent),
		NowFunc: func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if sqlDB, sErr := db.DB(); sErr == nil {
		sqlDB.SetMaxOpenConns(1)
		t.Cleanup(func() { _ = sqlDB.Close() })
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Category{},
		&models.Product{},
		&models.ProductImage{},
		&models.SupportTicket{},
		&models.Report{},
		&models.Notification{},
		&models.ActivityLog{},
		&models.BlacklistedSlug{},
	); err != nil {
		t.Fatalf("AutoMigrate dormancy test: %v", err)
	}
	return db
}

func TestDormancyService_LifecycleAndModerationEscalation(t *testing.T) {
	// Guards & worker shutdown
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	StartDormancyWorker(ctx, nil, nil, 0)
	time.Sleep(15 * time.Millisecond)

	TouchStoreActivity(nil, 1)
	TouchStoreActivity(&gorm.DB{}, 0)

	if _, err := RunDormancyCycle(nil, nil); err == nil {
		t.Errorf("RunDormancyCycle(nil) expected error")
	}
	RunModerationEscalationCycle(nil, nil)

	db := openDormancyTestDB(t)
	now := time.Now().UTC()
	day32 := now.AddDate(0, 0, -32)
	day40 := now.AddDate(0, 0, -40)
	day47 := now.AddDate(0, 0, -47)

	owner := models.User{Name: "Dormancy Owner", Email: "dormancy-own@example.invalid"}
	if err := db.Create(&owner).Error; err != nil {
		t.Fatal(err)
	}

	// Store eligible for TouchStoreActivity update (old activity 2 days ago)
	recentTime := now.AddDate(0, 0, -2)
	touchStore := models.Store{
		UserID:         owner.ID,
		Slug:           "dorm-touch-store",
		StoreTitle:     "Dorm Touch",
		Plan:           "free",
		DormancyStatus: "active",
		LastActivityAt: recentTime,
	}
	// Stage 1 candidate (>= 30d inactive)
	s1 := models.Store{
		UserID:         owner.ID,
		Slug:           "dorm-stage-1",
		StoreTitle:     "Dorm Stage 1",
		Plan:           "free",
		DormancyStatus: "active",
		LastActivityAt: day32,
	}
	// Stage 2 candidate (already warning_1, >= 38d inactive)
	s2 := models.Store{
		UserID:                 owner.ID,
		Slug:                   "dorm-stage-2",
		StoreTitle:             "Dorm Stage 2",
		Plan:                   "free",
		DormancyStatus:         "warning_1",
		DormancyWarning1SentAt: &day40,
		LastActivityAt:         day40,
	}
	// Stage 3 candidate (>= 45d but < 60d inactive -> soft suspended)
	s3 := models.Store{
		UserID:                 owner.ID,
		Slug:                   "dorm-stage-3",
		StoreTitle:             "Dorm Stage 3",
		Plan:                   "free",
		DormancyStatus:         "warning_2",
		DormancyWarning2SentAt: &day47,
		LastActivityAt:         day47,
	}
	// Exempt & Pro stores should never enter Stage 1/2/3 even at 47d
	exempt := models.Store{
		UserID:               owner.ID,
		Slug:                 "dorm-exempt",
		StoreTitle:           "Dorm Exempt",
		Plan:                 "free",
		IsExemptFromDormancy: true,
		DormancyStatus:       "active",
		LastActivityAt:       day47,
	}
	proStore := models.Store{
		UserID:         owner.ID,
		Slug:           "dorm-pro",
		StoreTitle:     "Dorm Pro",
		Plan:           "pro_starter",
		DormancyStatus: "active",
		LastActivityAt: day47,
	}
	for _, st := range []*models.Store{&touchStore, &s1, &s2, &s3, &exempt, &proStore} {
		if err := db.Create(st).Error; err != nil {
			t.Fatal(err)
		}
	}

	// Exercise TouchStoreActivity + throttle skip before async settle
	activityCacheMutex.Lock()
	delete(activityCache, touchStore.ID)
	activityCacheMutex.Unlock()
	TouchStoreActivity(db, touchStore.ID)
	TouchStoreActivity(db, touchStore.ID) // throttled within 30m
	time.Sleep(35 * time.Millisecond)

	var reloadedTouch models.Store
	db.First(&reloadedTouch, touchStore.ID)
	if !reloadedTouch.LastActivityAt.After(recentTime) {
		t.Errorf("TouchStoreActivity did not advance last_activity_at (%v <= %v)", reloadedTouch.LastActivityAt, recentTime)
	}

	// Execute RunDormancyCycle (Stages 1, 2, 3)
	processed, err := RunDormancyCycle(db, nil)
	if err != nil {
		t.Fatalf("RunDormancyCycle error: %v", err)
	}
	if processed != 3 {
		t.Errorf("RunDormancyCycle processed = %d, want 3 (s1, s2, s3)", processed)
	}

	var rS1, rS2, rS3, rExempt, rPro models.Store
	db.First(&rS1, s1.ID)
	db.First(&rS2, s2.ID)
	db.First(&rS3, s3.ID)
	db.First(&rExempt, exempt.ID)
	db.First(&rPro, proStore.ID)
	if rS1.DormancyStatus != "warning_1" || rS1.ReactivationToken == "" {
		t.Errorf("Stage 1 state = (%q, token=%q)", rS1.DormancyStatus, rS1.ReactivationToken)
	}
	if rS2.DormancyStatus != "warning_2" || rS2.DormancyWarning2SentAt == nil {
		t.Errorf("Stage 2 state = (%q, w2=%v)", rS2.DormancyStatus, rS2.DormancyWarning2SentAt)
	}
	if rS3.DormancyStatus != "suspended" || !rS3.IsSuspended || rS3.SuspensionReason != "dormancy" {
		t.Errorf("Stage 3 state = (%q, susp=%v, reason=%q)", rS3.DormancyStatus, rS3.IsSuspended, rS3.SuspensionReason)
	}
	if rExempt.DormancyStatus != "active" || rPro.DormancyStatus != "active" {
		t.Errorf("Exempt/Pro stores altered: exempt=%q pro=%q", rExempt.DormancyStatus, rPro.DormancyStatus)
	}

	// Moderation Escalation Cycle (30d grace auto-ban vs appeal guard; 90d banned media purge vs dispute hold)
	localRoot := t.TempDir()
	privRoot := t.TempDir()
	strgCfg := &config.Config{
		StorageDriver:      "local",
		StorageDir:         localRoot,
		StorageLocalRoot:   localRoot,
		StoragePrivateRoot: privRoot,
	}
	strg := storage.NewLocalStorageService(strgCfg)

	graceExpired := now.AddDate(0, 0, -35)
	bannedOld := now.AddDate(0, 0, -95)

	// 1. Suspended >30d WITHOUT active appeal -> auto-banned
	noAppealStore := models.Store{
		UserID:              owner.ID,
		Slug:                "mod-no-appeal",
		StoreTitle:          "Mod No Appeal",
		Plan:                "free",
		DormancyStatus:      "suspended",
		IsSuspended:         true,
		SuspensionReason:    "moderation_violation",
		DormancySuspendedAt: &graceExpired,
	}
	// 2. Suspended >30d WITH active appeal ticket -> preserved suspended
	withAppealStore := models.Store{
		UserID:              owner.ID,
		Slug:                "mod-with-appeal",
		StoreTitle:          "Mod With Appeal",
		Plan:                "free",
		DormancyStatus:      "suspended",
		IsSuspended:         true,
		SuspensionReason:    "moderation_violation",
		DormancySuspendedAt: &graceExpired,
	}
	// 3. Banned >90d WITHOUT active disputes -> physical media purged, tombstone kept
	longBannedPurge := models.Store{
		UserID:           owner.ID,
		Slug:             "mod-long-banned-purge",
		StoreTitle:       "Mod Long Banned Purge",
		Plan:             "free",
		DormancyStatus:   "banned",
		IsSuspended:      true,
		IsBlacklisted:    true,
		DormancyBannedAt: &bannedOld,
	}
	// 4. Banned >90d WITH pending dispute report -> media purge skipped
	longBannedDispute := models.Store{
		UserID:           owner.ID,
		Slug:             "mod-long-banned-hold",
		StoreTitle:       "Mod Long Banned Hold",
		Plan:             "free",
		DormancyStatus:   "banned",
		IsSuspended:      true,
		IsBlacklisted:    true,
		DormancyBannedAt: &bannedOld,
	}
	for _, st := range []*models.Store{&noAppealStore, &withAppealStore, &longBannedPurge, &longBannedDispute} {
		if err := db.Create(st).Error; err != nil {
			t.Fatal(err)
		}
	}

	// Update logo/banner & create product + image for longBannedPurge (with real local file)
	storeMediaDir := filepath.Join(localRoot, "stores", "9")
	_ = os.MkdirAll(storeMediaDir, 0o755)
	logoKey := "stores/" + func(id uint) string { return string(rune('0' + id)) }(longBannedPurge.ID) + "/logo.webp"
	// Use canonical strconv cleanly via SetStoreLogo URL pattern matching storeMediaKey
	logoRel := "stores/" + func() string {
		// Use gorm raw ID string cleanly via fmt
		return ""
	}()
	_ = logoKey
	_ = logoRel
	// Set clean URLs containing actual longBannedPurge.ID
	purgedMediaDir := filepath.Join(localRoot, "stores", func(id uint) string { return itoaUint(id) }(longBannedPurge.ID))
	_ = os.MkdirAll(purgedMediaDir, 0o755)
	_ = os.WriteFile(filepath.Join(purgedMediaDir, "logo.webp"), []byte("logo"), 0o644)
	_ = os.WriteFile(filepath.Join(purgedMediaDir, "banner.webp"), []byte("banner"), 0o644)
	_ = os.WriteFile(filepath.Join(purgedMediaDir, "prod.webp"), []byte("prod"), 0o644)
	_ = os.WriteFile(filepath.Join(purgedMediaDir, "gallery.webp"), []byte("gallery"), 0o644)

	idStr := itoaUint(longBannedPurge.ID)
	db.Model(&longBannedPurge).Updates(map[string]interface{}{
		"store_logo_url": "/storage/stores/" + idStr + "/logo.webp",
		"promo_banner":   "/storage/stores/" + idStr + "/banner.webp",
	})
	banProd := models.Product{
		StoreID:  longBannedPurge.ID,
		Name:     "Produk Banned Media",
		Price:    security.MoneyFromRupiah(50000),
		ImageURL: "/storage/stores/" + idStr + "/prod.webp",
	}
	db.Create(&banProd)
	db.Create(&models.ProductImage{
		ProductID: banProd.ID,
		ImageURL:  "/storage/stores/" + idStr + "/gallery.webp",
		SortOrder: 1,
	})

	// Hold media on longBannedDispute
	holdIDStr := itoaUint(longBannedDispute.ID)
	db.Model(&longBannedDispute).Update("store_logo_url", "/storage/stores/"+holdIDStr+"/keep.webp")

	// Seed active appeal ticket, existing catalog_suspended report, and pending dispute report
	db.Create(&models.SupportTicket{
		TicketNumber: "TCK-APPEAL-W7",
		UserID:       owner.ID,
		StoreID:      &withAppealStore.ID,
		Subject:      "Banding Moderasi",
		Category:     "compliance",
		Status:       "open",
	})
	db.Create(&models.Report{
		ReportNumber:   "RPT-SUSP-W7",
		TargetType:     "store",
		StoreID:        noAppealStore.ID,
		ReasonCategory: "scam",
		ReasonLabel:    "Penipuan",
		Status:         "suspended",
		ActionTaken:    "catalog_suspended",
	})
	db.Create(&models.Report{
		ReportNumber:   "RPT-HOLD-W7",
		TargetType:     "store",
		StoreID:        longBannedDispute.ID,
		ReasonCategory: "illegal",
		ReasonLabel:    "Pending Dispute",
		Status:         "pending",
	})

	RunModerationEscalationCycle(db, strg)

	var rNoAppeal, rWithAppeal, rPurged, rHold models.Store
	db.First(&rNoAppeal, noAppealStore.ID)
	db.First(&rWithAppeal, withAppealStore.ID)
	db.First(&rPurged, longBannedPurge.ID)
	db.First(&rHold, longBannedDispute.ID)

	if rNoAppeal.DormancyStatus != "banned" || !rNoAppeal.IsBlacklisted {
		t.Errorf("noAppealStore should auto-ban: status=%q blacklisted=%v", rNoAppeal.DormancyStatus, rNoAppeal.IsBlacklisted)
	}
	if rWithAppeal.DormancyStatus != "suspended" || rWithAppeal.IsBlacklisted {
		t.Errorf("withAppealStore should stay suspended: status=%q blacklisted=%v", rWithAppeal.DormancyStatus, rWithAppeal.IsBlacklisted)
	}
	var blCount int64
	db.Model(&models.BlacklistedSlug{}).Where("slug = ?", "mod-no-appeal").Count(&blCount)
	if blCount != 1 {
		t.Errorf("expected BlacklistedSlug row created, count=%d", blCount)
	}
	if rPurged.StoreLogoURL != "" || rPurged.PromoBanner != "" {
		t.Errorf("longBannedPurge logos should be cleared, got logo=%q banner=%q", rPurged.StoreLogoURL, rPurged.PromoBanner)
	}
	if _, statErr := os.Stat(filepath.Join(purgedMediaDir, "logo.webp")); !os.IsNotExist(statErr) {
		t.Errorf("expected purged logo file deleted from local storage, statErr=%v", statErr)
	}
	if rHold.StoreLogoURL == "" {
		t.Errorf("longBannedDispute logo must NOT be cleared while dispute report pending")
	}
}

func itoaUint(v uint) string {
	if v == 0 {
		return "0"
	}
	var buf [20]byte
	i := len(buf)
	for v > 0 {
		i--
		buf[i] = byte('0' + v%10)
		v /= 10
	}
	return string(buf[i:])
}

func TestDormancyCycle_Stage4Purge_DisposablePostgres(t *testing.T) {
	pgDB := openServicesDisposablePostgres(t)

	owner := models.User{Name: "Stage4 PG Owner", Email: "stage4-pg@example.invalid"}
	if err := pgDB.Create(&owner).Error; err != nil {
		t.Fatal(err)
	}
	day65 := time.Now().UTC().AddDate(0, 0, -65)
	st := models.Store{
		UserID:                 owner.ID,
		Slug:                   "stage4-pg-purge",
		StoreTitle:             "Stage4 PG Purge",
		Plan:                   "free",
		DormancyStatus:         "suspended",
		IsSuspended:            true,
		SuspensionReason:       "dormancy",
		DormancySuspendedAt:    &day65,
		LastActivityAt:         day65,
		DormancyWarning1SentAt: &day65,
	}
	if err := pgDB.Create(&st).Error; err != nil {
		t.Fatal(err)
	}

	localRoot := t.TempDir()
	privRoot := t.TempDir()
	strg := storage.NewLocalStorageService(&config.Config{
		StorageDriver:      "local",
		StorageDir:         localRoot,
		StorageLocalRoot:   localRoot,
		StoragePrivateRoot: privRoot,
	})
	prevCfg := config.AppConfig
	t.Cleanup(func() { config.AppConfig = prevCfg })
	config.AppConfig = &config.Config{
		StorageDriver:      "local",
		StorageDir:         localRoot,
		StorageLocalRoot:   localRoot,
		StoragePrivateRoot: privRoot,
	}

	processed, err := RunDormancyCycle(pgDB, strg)
	if err != nil {
		t.Fatalf("Stage 4 RunDormancyCycle PG error: %v", err)
	}
	if processed != 1 {
		t.Errorf("Stage 4 processed = %d, want 1", processed)
	}

	var count int64
	pgDB.Unscoped().Model(&models.Store{}).Where("id = ?", st.ID).Count(&count)
	if count != 0 {
		t.Errorf("Stage 4 store should be purged, remaining=%d", count)
	}
}
