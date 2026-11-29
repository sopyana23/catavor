package services

import (
	"fmt"
	"os"
	"path/filepath"
	"testing"
	"time"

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
