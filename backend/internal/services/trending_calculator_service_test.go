package services

import (
	"testing"
	"time"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestCalculateRolling7DayTrendingScores_SQLite(t *testing.T) {
	if err := CalculateRolling7DayTrendingScores(nil); err == nil {
		t.Fatalf("expected error for nil db")
	}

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
		&models.ProductDailyAnalytics{},
		&models.StoreDailyAnalytics{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	t.Cleanup(func() {
		if sqlDB, err := db.DB(); err == nil {
			_ = sqlDB.Close()
		}
	})

	u := models.User{Name: "Trend Owner", Email: "trend@example.invalid"}
	db.Create(&u)
	stHot := models.Store{UserID: u.ID, Slug: "toko-hot", StoreTitle: "Toko Hot", TrendingScore7D: 1}
	stCold := models.Store{UserID: u.ID, Slug: "toko-cold", StoreTitle: "Toko Cold", TrendingScore7D: 999}
	db.Create(&stHot)
	db.Create(&stCold)

	pHot := models.Product{StoreID: stHot.ID, Name: "Produk Viral", ProductType: "physical", Price: security.MoneyFromRupiah(50000), IsActive: true, TrendingScore7D: 5}
	pOld := models.Product{StoreID: stCold.ID, Name: "Produk Lawas", ProductType: "physical", Price: security.MoneyFromRupiah(50000), IsActive: true, TrendingScore7D: 888}
	db.Create(&pHot)
	db.Create(&pOld)

	now := time.Now().UTC()
	recentDate := now.AddDate(0, 0, -2).Format("2006-01-02")
	staleDate := now.AddDate(0, 0, -14).Format("2006-01-02")

	// Hot product: views(10)*1 + wa(2)*5 + rekber(1)*10 = 30
	db.Create(&models.ProductDailyAnalytics{
		StoreID: stHot.ID, ProductID: pHot.ID, Date: recentDate,
		Views: 10, DirectWaClicks: 2, RekberClicks: 1,
	})
	// Old product only has stale row (>7 days) -> score must decay to 0
	db.Create(&models.ProductDailyAnalytics{
		StoreID: stCold.ID, ProductID: pOld.ID, Date: staleDate,
		Views: 500, DirectWaClicks: 50, RekberClicks: 20,
	})

	// Hot store: views(20)*1 + wa(3)*5 + rekber(2)*10 = 55
	db.Create(&models.StoreDailyAnalytics{
		StoreID: stHot.ID, Date: recentDate,
		StoreViews: 20, DirectWaClicks: 3, RekberClicks: 2,
	})
	db.Create(&models.StoreDailyAnalytics{
		StoreID: stCold.ID, Date: staleDate,
		StoreViews: 900, DirectWaClicks: 40, RekberClicks: 10,
	})

	if err := CalculateRolling7DayTrendingScores(db); err != nil {
		t.Fatalf("CalculateRolling7DayTrendingScores failed: %v", err)
	}

	var gotHotProd, gotOldProd models.Product
	db.First(&gotHotProd, pHot.ID)
	db.First(&gotOldProd, pOld.ID)
	if gotHotProd.TrendingScore7D != 30 {
		t.Errorf("pHot TrendingScore7D = %d, want 30", gotHotProd.TrendingScore7D)
	}
	if gotOldProd.TrendingScore7D != 0 {
		t.Errorf("pOld TrendingScore7D = %d, want 0 (stale decay)", gotOldProd.TrendingScore7D)
	}

	var gotHotStore, gotColdStore models.Store
	db.First(&gotHotStore, stHot.ID)
	db.First(&gotColdStore, stCold.ID)
	if gotHotStore.TrendingScore7D != 55 {
		t.Errorf("stHot TrendingScore7D = %d, want 55", gotHotStore.TrendingScore7D)
	}
	if gotColdStore.TrendingScore7D != 0 {
		t.Errorf("stCold TrendingScore7D = %d, want 0 (stale decay)", gotColdStore.TrendingScore7D)
	}
}
