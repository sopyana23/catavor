package services

import (
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestProcessItemRetentionCycle_PurgeBannedStorePreservesReportsWithoutFKError(t *testing.T) {
	dsn := "file:TestProcessItemRetentionCycle_PurgeBannedStore?mode=memory&cache=shared"
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{
		Logger:  logger.Default.LogMode(logger.Silent),
		NowFunc: func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		t.Fatalf("gorm.Open: %v", err)
	}

	if err := db.Exec("PRAGMA foreign_keys = ON;").Error; err != nil {
		t.Fatalf("enable pragma foreign_keys: %v", err)
	}

	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Category{},
		&models.Product{},
		&models.ProductImage{},
		&models.ProductVariant{},
		&models.Report{},
	); err != nil {
		t.Fatalf("AutoMigrate: %v", err)
	}

	oldTime := time.Now().UTC().AddDate(0, 0, -95)
	owner := models.User{Name: "Banned Owner", Email: "banned-owner-ret@example.invalid"}
	if err := db.Create(&owner).Error; err != nil {
		t.Fatalf("create owner: %v", err)
	}

	store := models.Store{
		UserID:           owner.ID,
		Slug:             "qa-ret-banned-store",
		StoreTitle:       "QA Retention Banned Store",
		DormancyStatus:   "banned",
		IsSuspended:      true,
		IsBlacklisted:    true,
		DormancyBannedAt: &oldTime,
	}
	if err := db.Create(&store).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}

	// Also test H-90 item retention nullifies both product_id and fauna_id without FK errors,
	// and banned store purge (with product ModeratedAt == nil so it runs via BannedStoresPurged).
	prod := models.Product{
		StoreID:          store.ID,
		Name:             "Produk Terlarang Banned",
		ProductType:      "physical",
		Price:            security.MoneyFromRupiah(100000),
		IsActive:         false,
		ModerationStatus: "banned",
	}
	if err := db.Create(&prod).Error; err != nil {
		t.Fatalf("create product: %v", err)
	}

	// Historical resolved/banned report still referencing BOTH product_id and fauna_id
	histReport := models.Report{
		ReportNumber:   "RPT-20260101-RET01",
		TargetType:     "item",
		StoreID:        store.ID,
		ProductID:      &prod.ID,
		FaunaID:        &prod.ID,
		StoreSlug:      store.Slug,
		StoreTitle:     store.StoreTitle,
		ItemName:       prod.Name,
		ItemType:       "physical",
		ReasonCategory: "illegal",
		ReasonLabel:    "Pelanggaran Berat",
		Status:         "banned",
		ActionTaken:    "item_banned",
	}
	if err := db.Create(&histReport).Error; err != nil {
		t.Fatalf("create report: %v", err)
	}

	stats, cycleErr := ProcessItemRetentionCycle(db, nil)
	if cycleErr != nil {
		t.Fatalf("ProcessItemRetentionCycle failed: %v", cycleErr)
	}
	if stats.BannedStoresPurged != 1 {
		t.Fatalf("expected BannedStoresPurged=1, got %+v", stats)
	}

	var prodCount int64
	db.Unscoped().Model(&models.Product{}).Where("id = ?", prod.ID).Count(&prodCount)
	if prodCount != 0 {
		t.Fatalf("expected purged product removed, count=%d", prodCount)
	}

	var updatedStore models.Store
	if err := db.First(&updatedStore, store.ID).Error; err != nil {
		t.Fatalf("load purged store: %v", err)
	}
	if updatedStore.DormancyStatus != "purged" {
		t.Fatalf("expected dormancy_status='purged', got %q", updatedStore.DormancyStatus)
	}

	var preservedReport models.Report
	if err := db.First(&preservedReport, histReport.ID).Error; err != nil {
		t.Fatalf("expected historical report preserved, err=%v", err)
	}
	if preservedReport.ProductID != nil || preservedReport.FaunaID != nil {
		t.Fatalf("expected product_id & fauna_id nullified on purge, got pid=%v fid=%v",
			preservedReport.ProductID, preservedReport.FaunaID)
	}
	if preservedReport.ItemName != prod.Name {
		t.Fatalf("expected item_name snapshot preserved, got %q", preservedReport.ItemName)
	}
}

func TestProcessItemRetentionCycle_GuardsNeedsFixAndExactTicketIDBoundary(t *testing.T) {
	dsn := "file:TestItemRetentionBoundary?mode=memory&cache=shared"
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{
		Logger:  logger.Default.LogMode(logger.Silent),
		NowFunc: func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		t.Fatalf("gorm.Open: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Category{},
		&models.Product{},
		&models.ProductImage{},
		&models.ProductVariant{},
		&models.SupportTicket{},
		&models.Report{},
	); err != nil {
		t.Fatalf("AutoMigrate: %v", err)
	}

	now := time.Now().UTC()
	fourDaysAgo := now.Add(-96 * time.Hour)
	owner := models.User{Name: "Boundary Owner", Email: "boundary-ret@example.invalid"}
	db.Create(&owner)
	store := models.Store{UserID: owner.ID, Slug: "qa-boundary-store", StoreTitle: "QA Boundary Store", DormancyStatus: "active"}
	db.Create(&store)

	// 1. Soft-deleted 'needs_fix' item older than 72h must NOT be purged by Phase 4 regular purge
	needsFixProd := models.Product{
		StoreID:          store.ID,
		Name:             "Produk Perlu Perbaikan",
		ProductType:      "physical",
		ModerationStatus: "needs_fix",
		ModeratedAt:      &fourDaysAgo,
		IsActive:         false,
		DeletedAt:        gorm.DeletedAt{Time: fourDaysAgo, Valid: true},
	}
	db.Create(&needsFixProd)

	// 2. Active ticket for #10 (substring prefix similarity with #1)
	prod1 := models.Product{ID: 1, StoreID: store.ID, Name: "Item Satu", ProductType: "physical", ModerationStatus: "hidden", ModeratedAt: &fourDaysAgo, IsActive: true}
	prod10 := models.Product{ID: 10, StoreID: store.ID, Name: "Item Sepuluh", ProductType: "physical", ModerationStatus: "hidden", ModeratedAt: &fourDaysAgo, IsActive: true}
	db.Create(&prod1)
	db.Create(&prod10)

	db.Create(&models.SupportTicket{
		TicketNumber: "TCK-EXACT-1",
		UserID:       owner.ID,
		StoreID:      &store.ID,
		Status:       "open",
		Category:     "compliance",
		Subject:      fmt.Sprintf("Banding Item #%d", prod10.ID),
	})

	if !hasActiveTicket(db, store.ID, prod10.ID) {
		t.Fatalf("expected hasActiveTicket=true for prod10 (#%d)", prod10.ID)
	}
	if hasActiveTicket(db, store.ID, prod1.ID) {
		t.Fatalf("expected hasActiveTicket=false for prod1 (#%d) when compliance ticket targets #%d", prod1.ID, prod10.ID)
	}

	stats, cycleErr := ProcessItemRetentionCycle(db, nil)
	if cycleErr != nil {
		t.Fatalf("ProcessItemRetentionCycle failed: %v", cycleErr)
	}
	if stats.RegularPurged != 0 {
		t.Fatalf("expected RegularPurged=0 so needs_fix is not purged early, got %+v", stats)
	}

	var countNeedsFix int64
	db.Unscoped().Model(&models.Product{}).Where("id = ?", needsFixProd.ID).Count(&countNeedsFix)
	if countNeedsFix != 1 {
		t.Fatalf("needs_fix product should remain intact in DB, count=%d", countNeedsFix)
	}
}

func TestItemRetentionHelpers_FilterMediaSymlinkAndActiveReport(t *testing.T) {
	if got := filterUnreferencedMedia(nil, 1, []string{"/storage/a.webp"}); got != nil {
		t.Fatalf("nil db filter = %v, want nil", got)
	}

	db, err := gorm.Open(sqlite.Open("file:"+t.Name()+"?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.User{}, &models.Store{}, &models.Product{}, &models.ProductImage{}, &models.Report{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	t.Cleanup(func() {
		if sqlDB, err := db.DB(); err == nil {
			_ = sqlDB.Close()
		}
	})

	u := models.User{Name: "Ret Helper", Email: "rethelper@example.invalid"}
	db.Create(&u)
	st := models.Store{UserID: u.ID, Slug: "ret-helper", StoreTitle: "Ret Helper", StoreLogoURL: "/storage/shared-logo.webp"}
	db.Create(&st)

	pTarget := models.Product{StoreID: st.ID, Name: "Target", Price: security.MoneyFromRupiah(10000)}
	pOther := models.Product{StoreID: st.ID, Name: "Other", ImageURL: "/storage/shared-prod.webp", Price: security.MoneyFromRupiah(10000)}
	db.Create(&pTarget)
	db.Create(&pOther)
	db.Create(&models.ProductImage{ProductID: pOther.ID, ImageURL: "/storage/shared-gallery.webp", SortOrder: 1})

	unref := filterUnreferencedMedia(db, pTarget.ID, []string{
		"",
		"/storage/shared-prod.webp",
		"/storage/shared-gallery.webp",
		"/storage/shared-logo.webp",
		"/storage/orphan-only.webp",
		"/storage/orphan-only.webp", // dup should be deduplicated
	})
	if len(unref) != 1 || unref[0] != "/storage/orphan-only.webp" {
		t.Fatalf("unreferenced = %v, want [/storage/orphan-only.webp]", unref)
	}

	// Active vs resolved report guard
	if hasActiveReport(db, pTarget.ID) {
		t.Fatalf("expected false with no reports")
	}
	fID := pTarget.ID
	db.Create(&models.Report{ReportNumber: "RPT-RET-01", TargetType: "item", FaunaID: &fID, ReasonCategory: "spam", ReasonLabel: "Test", Status: "resolved"})
	if hasActiveReport(db, pTarget.ID) {
		t.Fatalf("resolved report should not block retention")
	}
	db.Create(&models.Report{ReportNumber: "RPT-RET-02", TargetType: "item", FaunaID: &fID, ReasonCategory: "illegal", ReasonLabel: "Pending", Status: "pending"})
	if !hasActiveReport(db, pTarget.ID) {
		t.Fatalf("pending report must block retention")
	}

	// safeRemoveDirIfNoSymlink checks
	safeRemoveDirIfNoSymlink("")
	safeRemoveDirIfNoSymlink(filepath.Join(t.TempDir(), "does-not-exist"))
	realDir := filepath.Join(t.TempDir(), "store-folder")
	if err := os.MkdirAll(realDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(realDir, "a.txt"), []byte("x"), 0o644); err != nil {
		t.Fatal(err)
	}
	safeRemoveDirIfNoSymlink(realDir)
	if _, statErr := os.Stat(realDir); !os.IsNotExist(statErr) {
		t.Errorf("expected real dir removed, statErr=%v", statErr)
	}
}

func TestProcessItemRetentionCycle_AllFourPhasesAndGuards(t *testing.T) {
	if _, err := ProcessItemRetentionCycle(nil, nil); err == nil {
		t.Errorf("expected error for nil db")
	}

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
		&models.ProductVariant{},
		&models.SupportTicket{},
		&models.Report{},
		&models.Notification{},
		&models.ActivityLog{},
	); err != nil {
		t.Fatalf("AutoMigrate: %v", err)
	}

	now := time.Now().UTC()
	owner := models.User{Name: "Retention Owner", Email: "ret-all@example.invalid"}
	db.Create(&owner)
	store := models.Store{UserID: owner.ID, Slug: "ret-all-store", StoreTitle: "Ret All Store", DormancyStatus: "active"}
	db.Create(&store)

	localRoot := t.TempDir()
	privRoot := t.TempDir()
	cfg := &config.Config{
		StorageDriver:      "local",
		StorageDir:         localRoot,
		StorageLocalRoot:   localRoot,
		StoragePrivateRoot: privRoot,
	}

	storeDir := filepath.Join(localRoot, "stores", strconv.FormatUint(uint64(store.ID), 10))
	_ = os.MkdirAll(storeDir, 0o755)
	_ = os.WriteFile(filepath.Join(storeDir, "p2.webp"), []byte("p2"), 0o644)
	_ = os.WriteFile(filepath.Join(storeDir, "p2g.webp"), []byte("p2g"), 0o644)
	_ = os.WriteFile(filepath.Join(storeDir, "p3.webp"), []byte("p3"), 0o644)
	_ = os.WriteFile(filepath.Join(storeDir, "p4.webp"), []byte("p4"), 0o644)
	prefix := "/storage/stores/" + strconv.FormatUint(uint64(store.ID), 10) + "/"

	day25 := now.AddDate(0, 0, -25)
	day26 := now.AddDate(0, 0, -26)
	day45 := now.AddDate(0, 0, -45)
	day95 := now.AddDate(0, 0, -95)
	hr80 := now.Add(-80 * time.Hour)

	// Phase 1: H-7 reminders (needs_fix + hidden) + 1 skipped due to active ticket
	p1Fix := models.Product{StoreID: store.ID, Name: "Item Needs Fix H7", ModerationStatus: "needs_fix", ModeratedAt: &day25, IsActive: false}
	p1Hidden := models.Product{StoreID: store.ID, Name: "Item Hidden H7", ModerationStatus: "hidden", ModeratedAt: &day26, IsActive: false}
	p1Ticket := models.Product{StoreID: store.ID, Name: "Item Active Ticket", ModerationStatus: "hidden", ModeratedAt: &day25, IsActive: false}
	db.Create(&p1Fix)
	db.Create(&p1Hidden)
	db.Create(&p1Ticket)
	db.Create(&models.SupportTicket{
		TicketNumber: "TCK-RET-SKIP1",
		UserID:       owner.ID,
		StoreID:      &store.ID,
		Status:       "open",
		Category:     "compliance",
		Subject:      fmt.Sprintf("Banding #%d", p1Ticket.ID),
	})

	// Phase 2: H-30 soft-delete + media prune
	p2Soft := models.Product{StoreID: store.ID, Name: "Item SoftDel H45", ModerationStatus: "hidden", ModeratedAt: &day45, IsActive: false, ImageURL: prefix + "p2.webp"}
	db.Create(&p2Soft)
	db.Create(&models.ProductImage{ProductID: p2Soft.ID, ImageURL: prefix + "p2g.webp", SortOrder: 1})

	// Phase 3: H-90 already soft-deleted -> hard-delete purge + Report FK nullified
	p3Hard := models.Product{StoreID: store.ID, Name: "Item HardDel H95", ModerationStatus: "banned", ModeratedAt: &day95, IsActive: false, ImageURL: prefix + "p3.webp", DeletedAt: gorm.DeletedAt{Time: day45, Valid: true}}
	db.Create(&p3Hard)
	db.Create(&models.ProductVariant{ProductID: p3Hard.ID, VariantName: "Default", StockQty: 2, IsActive: true})
	rpt3 := models.Report{ReportNumber: "RPT-H90-W7", TargetType: "item", StoreID: store.ID, ProductID: &p3Hard.ID, ItemName: p3Hard.Name, ReasonCategory: "illegal", ReasonLabel: "Banned", Status: "banned"}
	db.Create(&rpt3)

	// Phase 4: Regular 72h soft-deleted purge + 1 skipped by active report
	p4Reg := models.Product{StoreID: store.ID, Name: "Regular Purged", ProductType: "physical", ImageURL: prefix + "p4.webp", DeletedAt: gorm.DeletedAt{Time: hr80, Valid: true}}
	p4Held := models.Product{StoreID: store.ID, Name: "Regular Held Report", ProductType: "physical", DeletedAt: gorm.DeletedAt{Time: hr80, Valid: true}}
	db.Create(&p4Reg)
	db.Create(&p4Held)
	db.Create(&models.Report{ReportNumber: "RPT-P4-HOLD", TargetType: "item", StoreID: store.ID, ProductID: &p4Held.ID, ItemName: p4Held.Name, ReasonCategory: "spam", ReasonLabel: "Hold", Status: "pending"})

	stats, cycleErr := ProcessItemRetentionCycle(db, cfg)
	if cycleErr != nil {
		t.Fatalf("ProcessItemRetentionCycle error: %v", cycleErr)
	}
	if stats.RemindersSent != 2 {
		t.Errorf("RemindersSent = %d, want 2", stats.RemindersSent)
	}
	if stats.SoftDeleted != 1 {
		t.Errorf("SoftDeleted = %d, want 1", stats.SoftDeleted)
	}
	if stats.HardDeleted != 1 {
		t.Errorf("HardDeleted = %d, want 1", stats.HardDeleted)
	}
	if stats.RegularPurged != 1 {
		t.Errorf("RegularPurged = %d, want 1", stats.RegularPurged)
	}
	if stats.SkippedActive < 2 {
		t.Errorf("SkippedActive = %d, want >= 2", stats.SkippedActive)
	}

	// Verify DB outcomes across phases
	var rP2 models.Product
	db.Unscoped().First(&rP2, p2Soft.ID)
	if !rP2.DeletedAt.Valid {
		t.Errorf("Phase 2 item should be soft-deleted")
	}
	var cP3, cP4, cHeld int64
	db.Unscoped().Model(&models.Product{}).Where("id = ?", p3Hard.ID).Count(&cP3)
	db.Unscoped().Model(&models.Product{}).Where("id = ?", p4Reg.ID).Count(&cP4)
	db.Unscoped().Model(&models.Product{}).Where("id = ?", p4Held.ID).Count(&cHeld)
	if cP3 != 0 || cP4 != 0 || cHeld != 1 {
		t.Errorf("hard purge counts mismatch: p3=%d p4=%d held=%d", cP3, cP4, cHeld)
	}
	var rRpt models.Report
	db.First(&rRpt, rpt3.ID)
	if rRpt.ProductID != nil {
		t.Errorf("Phase 3 should nullify report.product_id")
	}
	if _, statErr := os.Stat(filepath.Join(storeDir, "p2.webp")); !os.IsNotExist(statErr) {
		t.Errorf("Phase 2 local media should be pruned via LocalStorageService, statErr=%v", statErr)
	}

	// Second immediate run should deduplicate Phase 1 reminders within 10 days -> RemindersSent == 0
	stats2, err2 := ProcessItemRetentionCycle(db, cfg)
	if err2 != nil {
		t.Fatalf("2nd ProcessItemRetentionCycle error: %v", err2)
	}
	if stats2.RemindersSent != 0 {
		t.Errorf("2nd run RemindersSent = %d, want 0 (10d dedup)", stats2.RemindersSent)
	}
}
