package services

import (
	"context"
	"fmt"
	"os"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func openServicesDisposablePostgres(t *testing.T) *gorm.DB {
	t.Helper()
	dsn := strings.TrimSpace(os.Getenv("CATAVOR_SERVICES_PGTEST_DSN"))
	if dsn == "" {
		dsn = strings.TrimSpace(os.Getenv("CATAVOR_PGTEST_DSN"))
	}
	if dsn == "" {
		dsn = strings.TrimSpace(os.Getenv("CATAVOR_MIGTEST_DSN"))
	}
	if dsn == "" {
		t.Skip("CATAVOR_SERVICES_PGTEST_DSN / CATAVOR_PGTEST_DSN / CATAVOR_MIGTEST_DSN tidak diset; lewati tes PostgreSQL disposable")
	}

	// Buka koneksi pengunci terpisah agar advisory lock dikunci SEBELUM pool tes dibuka
	// dan dilepas SETELAH seluruh koneksi pool tes ditutup (LIFO cleanup).
	lockGormDB, err := gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger:  logger.Default.LogMode(logger.Silent),
		NowFunc: func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		t.Fatalf("koneksi lock PostgreSQL disposable gagal: %v", err)
	}
	var currentDB string
	if err := lockGormDB.Raw("SELECT current_database()").Scan(&currentDB).Error; err != nil {
		t.Fatalf("SELECT current_database(): %v", err)
	}
	lowerDB := strings.ToLower(strings.TrimSpace(currentDB))
	if lowerDB == "" || lowerDB == "catavor" || lowerDB == "postgres" ||
		(!strings.Contains(lowerDB, "test") && !strings.Contains(lowerDB, "disp")) {
		t.Fatalf("SAFETY GUARD: menolak menjalankan tes destruktif pada database %q", currentDB)
	}

	lockSqlDB, err := lockGormDB.DB()
	if err != nil {
		t.Fatalf("handle lock DB PostgreSQL disposable gagal: %v", err)
	}
	lockSqlDB.SetMaxOpenConns(1)
	lockSqlDB.SetMaxIdleConns(1)
	lockConn, lockConnErr := lockSqlDB.Conn(context.Background())
	if lockConnErr != nil {
		_ = lockSqlDB.Close()
		t.Fatalf("membuka koneksi advisory lock tes PG disposable: %v", lockConnErr)
	}
	const pgDisposableTestLockKey int64 = 918273645
	if _, lockErr := lockConn.ExecContext(context.Background(), "SELECT pg_advisory_lock($1)", pgDisposableTestLockKey); lockErr != nil {
		_ = lockConn.Close()
		_ = lockSqlDB.Close()
		t.Fatalf("mengunci advisory lock tes PG disposable: %v", lockErr)
	}
	t.Cleanup(func() {
		_, _ = lockConn.ExecContext(context.Background(), "SELECT pg_advisory_unlock($1)", pgDisposableTestLockKey)
		_ = lockConn.Close()
		_ = lockSqlDB.Close()
	})

	pgDB, err := gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger:  logger.Default.LogMode(logger.Silent),
		NowFunc: func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		t.Fatalf("koneksi PostgreSQL disposable gagal: %v", err)
	}
	if pgSqlDB, err := pgDB.DB(); err == nil {
		t.Cleanup(func() { _ = pgSqlDB.Close() })
	}

	if err := pgDB.Exec("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;").Error; err != nil {
		t.Fatalf("reset schema PostgreSQL disposable: %v", err)
	}
	if err := database.BootstrapProductionSchema(pgDB); err != nil {
		t.Fatalf("BootstrapProductionSchema di PostgreSQL disposable: %v", err)
	}
	return pgDB
}

func TestTelemetryAndBenchmarks_DisposablePostgres(t *testing.T) {
	pgDB := openServicesDisposablePostgres(t)

	now := time.Now().UTC()
	todayStr := now.Format("2006-01-02")
	recentDate := now.AddDate(0, 0, -2).Format("2006-01-02")
	staleDate := now.AddDate(0, 0, -15).Format("2006-01-02")

	// Seed 3 stores & 5 products in shared category for PERCENTILE_CONT benchmark check
	owner := models.User{Name: "PG Owner", Email: "pg-tele@example.invalid"}
	if err := pgDB.Create(&owner).Error; err != nil {
		t.Fatal(err)
	}
	var stores []models.Store
	for i := 1; i <= 3; i++ {
		st := models.Store{
			UserID:          owner.ID,
			Slug:            fmt.Sprintf("pg-tele-%d", i),
			StoreTitle:      fmt.Sprintf("PG Tele %d", i),
			TrendingScore7D: 900,
		}
		if err := pgDB.Create(&st).Error; err != nil {
			t.Fatal(err)
		}
		stores = append(stores, st)
	}
	cat := models.Category{StoreID: stores[0].ID, Name: "Akuarium PG", Slug: "akuarium-pg", ProductType: "physical"}
	if err := pgDB.Create(&cat).Error; err != nil {
		t.Fatal(err)
	}

	prices := []int64{100000, 200000, 300000, 400000, 500000}
	var firstProd models.Product
	for i, pr := range prices {
		p := models.Product{
			StoreID:         stores[i%3].ID,
			CategoryID:      &cat.ID,
			Name:            fmt.Sprintf("Item PG %d", i+1),
			ProductType:     "physical",
			Price:           security.MoneyFromRupiah(pr),
			IsActive:        true,
			TrendingScore7D: 777,
		}
		if err := pgDB.Create(&p).Error; err != nil {
			t.Fatal(err)
		}
		if i == 0 {
			firstProd = p
		}
	}

	t.Run("calculate_price_benchmarks_percentile_cont", func(t *testing.T) {
		if err := CalculatePriceBenchmarks(pgDB, todayStr); err != nil {
			t.Fatalf("CalculatePriceBenchmarks PG: %v", err)
		}
		var b models.CategoryPriceBenchmark
		if err := pgDB.Where("date = ? AND category_name = ?", todayStr, "Akuarium PG").First(&b).Error; err != nil {
			t.Fatalf("load benchmark: %v", err)
		}
		if b.MinPrice != security.MoneyFromRupiah(100000) ||
			b.P25Price != security.MoneyFromRupiah(200000) ||
			b.MedianPrice != security.MoneyFromRupiah(300000) ||
			b.P75Price != security.MoneyFromRupiah(400000) ||
			b.MaxPrice != security.MoneyFromRupiah(500000) {
			t.Errorf("unexpected PG quartiles: min=%s p25=%s med=%s p75=%s max=%s",
				b.MinPrice, b.P25Price, b.MedianPrice, b.P75Price, b.MaxPrice)
		}
	})

	t.Run("trending_calculator_pg_update_from_and_decay", func(t *testing.T) {
		pgDB.Create(&models.ProductDailyAnalytics{
			StoreID: stores[0].ID, ProductID: firstProd.ID, Date: recentDate,
			Views: 4, DirectWaClicks: 2, RekberClicks: 1, // 4 + 10 + 10 = 24
		})
		pgDB.Create(&models.StoreDailyAnalytics{
			StoreID: stores[0].ID, Date: recentDate,
			StoreViews: 10, DirectWaClicks: 1, RekberClicks: 1, // 10 + 5 + 10 = 25
		})
		pgDB.Create(&models.StoreDailyAnalytics{
			StoreID: stores[1].ID, Date: staleDate,
			StoreViews: 100, DirectWaClicks: 10, RekberClicks: 5,
		})

		if err := CalculateRolling7DayTrendingScores(pgDB); err != nil {
			t.Fatalf("CalculateRolling7DayTrendingScores PG: %v", err)
		}
		var gotProd models.Product
		pgDB.First(&gotProd, firstProd.ID)
		if gotProd.TrendingScore7D != 24 {
			t.Errorf("firstProd TrendingScore7D = %d, want 24", gotProd.TrendingScore7D)
		}
		var gotStore0, gotStore1 models.Store
		pgDB.First(&gotStore0, stores[0].ID)
		pgDB.First(&gotStore1, stores[1].ID)
		if gotStore0.TrendingScore7D != 25 || gotStore1.TrendingScore7D != 0 {
			t.Errorf("stores trending = (%d, %d), want (25, 0)", gotStore0.TrendingScore7D, gotStore1.TrendingScore7D)
		}
	})

	t.Run("ad_telemetry_flush_pg_upsert_and_ctr", func(t *testing.T) {
		slot := models.AdSlot{SlotCode: "pg_ad_slot", Name: "PG Slot", DefaultRatePerDay: security.MoneyFromRupiah(10000), IsActive: true}
		if err := pgDB.Create(&slot).Error; err != nil {
			t.Fatal(err)
		}
		camp := models.AdCampaign{
			CampaignCode: "CMP-PG-1", StoreID: stores[0].ID, AdSlotID: slot.ID,
			TargetType: "store", TargetStoreID: &stores[0].ID, TargetID: uint64(stores[0].ID), CampaignName: "PG Ad",
			StartAt: now, EndAt: now.Add(24 * time.Hour), BudgetAmount: security.MoneyFromRupiah(10000),
		}
		if err := pgDB.Create(&camp).Error; err != nil {
			t.Fatal(err)
		}

		adSvc := &AdTelemetryService{
			buffer:            make(map[telemetryKey]*telemetryCounters),
			clickTracker:      make(map[string]int64),
			impressionTracker: make(map[string]int64),
		}
		for i := 0; i < 4; i++ {
			adSvc.RecordImpression(camp.ID, slot.ID, stores[0].ID)
		}
		adSvc.RecordClick(camp.ID, slot.ID, stores[0].ID, "198.51.100.5", "pgs1", true)

		if err := adSvc.FlushToDatabase(pgDB); err != nil {
			t.Fatalf("FlushToDatabase PG: %v", err)
		}
		var m models.AdDailyMetric
		if err := pgDB.Where("campaign_id = ? AND date = ?", camp.ID, todayStr).First(&m).Error; err != nil {
			t.Fatalf("load AdDailyMetric: %v", err)
		}
		if m.ImpressionsCount != 4 || m.ClicksCount != 1 || m.WaClicksCount != 1 || m.CTRPercentage != 25.0 {
			t.Errorf("unexpected AdDailyMetric: %+v", m)
		}
	})

	t.Run("prune_recent_visitors_pg_co_visit", func(t *testing.T) {
		oldTime := now.AddDate(0, 0, -10)
		pgDB.Create(&models.RecentVisitorEvent{
			StoreID: stores[0].ID, StoreSlug: stores[0].Slug, Event: "direct_wa_click",
			DeviceType: "mobile", City: "Surabaya", CreatedAt: oldTime,
		})
		svc := newIsolatedStoreTelemetry(pgDB)
		if err := svc.PruneRecentVisitors(now); err != nil {
			t.Fatalf("PruneRecentVisitors PG: %v", err)
		}
		var count int64
		pgDB.Model(&models.RecentVisitorEvent{}).Where("store_id = ?", stores[0].ID).Count(&count)
		if count != 0 {
			t.Errorf("expired recent_visitor_events remaining = %d, want 0", count)
		}
		var coVisit models.StoreDailyAudienceMetric
		if err := pgDB.Where("store_id = 0 AND dimension_type = 'co_visit' AND dimension_value = ?", "mobile|Surabaya").First(&coVisit).Error; err != nil {
			t.Fatalf("expected co_visit rollup: %v", err)
		}
		if coVisit.Views != 1 || coVisit.TotalActions != 1 {
			t.Errorf("unexpected co_visit metrics: %+v", coVisit)
		}
	})
}
