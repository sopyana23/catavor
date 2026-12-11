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

func openStoreTelemetryTestDB(t *testing.T) *gorm.DB {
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
		&models.StoreDailyAnalytics{},
		&models.StoreDailyTrafficSource{},
		&models.StoreDailyAudienceMetric{},
		&models.ProductDailyAnalytics{},
		&models.RecentVisitorEvent{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	t.Cleanup(func() {
		if sqlDB, err := db.DB(); err == nil {
			_ = sqlDB.Close()
		}
	})
	return db
}

func newIsolatedStoreTelemetry(db *gorm.DB) *StoreTelemetryService {
	return &StoreTelemetryService{
		db:             db,
		eventChan:      make(chan StoreTelemetryEvent, 128),
		stopChan:       make(chan struct{}),
		visitorSet:     make(map[string]int64),
		engagedSet:     make(map[string]int64),
		storeBuffer:    make(map[storeDateKey]*storeMetricsAcc),
		storeCountDiff: make(map[uint]*storeCountDelta),
		trafficBuffer:  make(map[trafficSourceKey]*trafficMetricsAcc),
		audienceBuffer: make(map[audienceKey]*audienceMetricsAcc),
		productBuffer:  make(map[productDateKey]*productMetricsAcc),
		recentEvents:   make([]models.RecentVisitorEvent, 0, 100),
		storeRings:     make(map[uint][]RecentVisitorDTO),
		globalRing:     make([]RecentVisitorDTO, 0, 100),
		prodMetaCache:  make(map[uint]productMetaEntry),
		storeTypeCache: make(map[uint]string),
		storeTzCache:   make(map[uint]string),
	}
}

func TestStoreTelemetryService_ProcessFlushWarmupAndRecentVisitors(t *testing.T) {
	db := openStoreTelemetryTestDB(t)
	u := models.User{Name: "Telemetry Merchant", Email: "t-merch@example.invalid"}
	db.Create(&u)
	st := models.Store{UserID: u.ID, Slug: "toko-tele", StoreTitle: "Toko Tele", PrimaryProductType: "fauna"}
	db.Create(&st)
	prod := models.Product{StoreID: st.ID, Name: "Ikan Koi", ProductType: "fauna", Price: security.MoneyFromRupiah(450000), IsActive: true}
	db.Create(&prod)

	svc := newIsolatedStoreTelemetry(db)
	now := AnalyticsNow()

	// Enqueue guards: nil receiver & full channel drop safely
	var nilSvc *StoreTelemetryService
	if nilSvc.EnqueueEvent(StoreTelemetryEvent{StoreID: st.ID, Event: "store_view"}) {
		t.Fatalf("nil StoreTelemetryService must return false")
	}
	fullSvc := &StoreTelemetryService{eventChan: make(chan StoreTelemetryEvent, 1)}
	if !fullSvc.EnqueueEvent(StoreTelemetryEvent{StoreID: st.ID, Event: "store_view"}) ||
		fullSvc.EnqueueEvent(StoreTelemetryEvent{StoreID: st.ID, Event: "store_view"}) {
		t.Fatalf("full queue must accept 1 and drop overflow cleanly")
	}
	ua := "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0"
	if !svc.EnqueueEvent(StoreTelemetryEvent{
		StoreID:   st.ID,
		StoreSlug: st.Slug,
		Event:     "store_view",
		ClientIP:  "198.51.100.1",
		SessionID: "sess-one",
		UserAgent: ua,
		Source:    "instagram",
		City:      "Bandung",
		Country:   "ID",
		Timestamp: now,
	}) {
		t.Fatalf("store_view should enqueue")
	}

	// Enqueue product_view + CTA clicks + video_view as same visitor (FIFO drained by FlushNow)
	if !svc.EnqueueEvent(StoreTelemetryEvent{
		StoreID:   st.ID,
		StoreSlug: st.Slug,
		Event:     "product_view",
		ProductID: prod.ID,
		ClientIP:  "198.51.100.1",
		SessionID: "sess-one",
		UserAgent: ua,
		Source:    "shopee",
		City:      "Jakarta",
		Timestamp: now,
	}) {
		t.Fatalf("product_view should enqueue")
	}
	for _, evName := range []string{"direct_wa_click", "marketplace_click", "rekber_click", "video_view"} {
		if !svc.EnqueueEvent(StoreTelemetryEvent{
			StoreID: st.ID, StoreSlug: st.Slug, Event: evName, ProductID: prod.ID,
			ClientIP: "198.51.100.1", SessionID: "sess-one", UserAgent: ua, Timestamp: now,
		}) {
			t.Fatalf("%s should enqueue", evName)
		}
	}
	svc.EnqueueSupplySignal("fauna", "supply_price_change", "up_5_20pct")

	// FlushNow drains queued eventChan & writes batch into SQLite
	svc.FlushNow()
	// Immediate second FlushNow is gated by 3-second cooldown (no panic / no error)
	svc.FlushNow()

	var sa models.StoreDailyAnalytics
	if err := db.Where("store_id = ? AND date = ?", st.ID, now.Format("2006-01-02")).First(&sa).Error; err != nil {
		t.Fatalf("StoreDailyAnalytics missing after flush: %v", err)
	}
	if sa.StoreViews != 1 || sa.ProductViews != 1 || sa.UniqueVisitors != 1 || sa.Bounces != 0 ||
		sa.DirectWaClicks != 1 || sa.MarketplaceClicks != 1 || sa.RekberClicks != 1 || sa.VideoViews != 1 || sa.TotalActions != 4 {
		t.Fatalf("unexpected StoreDailyAnalytics: %+v", sa)
	}

	var reloadStore models.Store
	db.First(&reloadStore, st.ID)
	if reloadStore.ViewCount != 2 || reloadStore.TotalActionsCount != 4 {
		t.Errorf("store counters = views:%d actions:%d, want 2/4", reloadStore.ViewCount, reloadStore.TotalActionsCount)
	}

	var pa models.ProductDailyAnalytics
	if err := db.Where("product_id = ? AND date = ?", prod.ID, now.Format("2006-01-02")).First(&pa).Error; err != nil {
		t.Fatalf("ProductDailyAnalytics missing: %v", err)
	}
	if pa.Views != 1 || pa.DirectWaClicks != 1 || pa.MarketplaceClicks != 1 || pa.RekberClicks != 1 || pa.VideoViews != 1 {
		t.Errorf("unexpected ProductDailyAnalytics: %+v", pa)
	}

	var supplyRow models.StoreDailyAudienceMetric
	if err := db.Where("store_id = 0 AND dimension_type = ? AND dimension_value = ?", "supply_price_change", "up_5_20pct").First(&supplyRow).Error; err != nil {
		t.Fatalf("supply signal missing: %v", err)
	}

	// Incremental second flush via Stop() exercises OnConflict additions cleanly
	svc.processEvent(StoreTelemetryEvent{
		StoreID: st.ID, StoreSlug: st.Slug, Event: "store_view",
		ClientIP: "198.51.100.2", SessionID: "sess-two", Source: "tiktok", Timestamp: now,
	})
	svc.Stop()
	svc.Stop() // idempotent second call
	db.Where("store_id = ? AND date = ?", st.ID, now.Format("2006-01-02")).First(&sa)
	if sa.StoreViews != 2 || sa.UniqueVisitors != 2 {
		t.Errorf("incremental StoreDailyAnalytics = views:%d uniq:%d, want 2/2", sa.StoreViews, sa.UniqueVisitors)
	}

	// Warmup into a fresh service verifies ring buffer reads from RecentVisitorEvent
	svc2 := newIsolatedStoreTelemetry(db)
	svc2.warmupRecentVisitors()
	if got := svc2.GetRecentVisitors(st.ID, 10); len(got) == 0 {
		t.Errorf("expected store recent visitors after warmup")
	}
	if got := svc2.GetGlobalRecentVisitors(10); len(got) == 0 {
		t.Errorf("expected global recent visitors after warmup")
	}

	// Helper unit assertions
	if got := sanitizeGeoLabel("   <Jakarta>\n\t ", "Unknown"); got != "Jakarta" {
		t.Errorf("sanitizeGeoLabel = %q, want Jakarta", got)
	}
	if got := sanitizeGeoLabel("!!!", "Indonesia"); got != "Indonesia" {
		t.Errorf("sanitizeGeoLabel fallback = %q, want Indonesia", got)
	}
	ref := time.Date(2026, 11, 29, 12, 0, 0, 0, time.UTC)
	if formatRelativeTime(ref, ref.Add(-3*time.Second)) != "Baru saja" ||
		formatRelativeTime(ref, ref.Add(-30*time.Second)) != "30 dtk lalu" ||
		formatRelativeTime(ref, ref.Add(-5*time.Minute)) != "5 mnt lalu" ||
		formatRelativeTime(ref, ref.Add(-2*time.Hour)) != "2 jam lalu" {
		t.Errorf("formatRelativeTime unexpected label")
	}
}

func TestStoreTelemetryService_PerStoreTimezoneBucketing(t *testing.T) {
	db := openStoreTelemetryTestDB(t)
	u := models.User{Name: "Tokyo Owner", Email: "tokyo-tz@example.invalid"}
	db.Create(&u)
	st := models.Store{
		UserID:     u.ID,
		Slug:       "tokyo-store-tz",
		StoreTitle: "Tokyo Store",
		Timezone:   "Asia/Tokyo", // UTC+9
	}
	db.Create(&st)

	svc := newIsolatedStoreTelemetry(db)
	// 2026-12-03 16:30 UTC -> 2026-12-03 23:30 WIB (platform macro), 2026-12-04 01:30 JST (store local)
	evTime := time.Date(2026, 12, 3, 16, 30, 0, 0, time.UTC)
	svc.processEvent(StoreTelemetryEvent{
		StoreID:   st.ID,
		StoreSlug: st.Slug,
		Event:     "store_view",
		ClientIP:  "203.0.113.55",
		SessionID: "tokyo-sess-1",
		UserAgent: "Mozilla/5.0 Chrome/121.0.0.0",
		Timestamp: evTime,
	})
	svc.FlushNow()
	svc.Stop()

	var storeDaily models.StoreDailyAnalytics
	if err := db.Where("store_id = ? AND date = ?", st.ID, "2026-12-04").First(&storeDaily).Error; err != nil {
		t.Fatalf("expected Tokyo store daily metric bucketed on 2026-12-04: %v", err)
	}
	if storeDaily.StoreViews != 1 {
		t.Fatalf("storeDaily views = %d, want 1", storeDaily.StoreViews)
	}

	var storeHourMetric models.StoreDailyAudienceMetric
	if err := db.Where("store_id = ? AND date = ? AND dimension_type = 'hour' AND dimension_value = ?", st.ID, "2026-12-04", "01").First(&storeHourMetric).Error; err != nil {
		t.Fatalf("expected Tokyo hour=01 on 2026-12-04: %v", err)
	}

	var globalHourMetric models.StoreDailyAudienceMetric
	if err := db.Where("store_id = 0 AND date = ? AND dimension_type = 'hour' AND dimension_value = ?", "2026-12-03", "23").First(&globalHourMetric).Error; err != nil {
		t.Fatalf("expected global macro hour=23 WIB on 2026-12-03: %v", err)
	}
}

func TestStoreTelemetryService_NormalizeAliasesAndViewInvariant(t *testing.T) {
	db := openStoreTelemetryTestDB(t)
	u := models.User{Name: "Alias Owner", Email: "alias-owner@example.invalid"}
	db.Create(&u)
	st := models.Store{UserID: u.ID, Slug: "alias-store", StoreTitle: "Alias Store"}
	db.Create(&st)
	prod := models.Product{StoreID: st.ID, Name: "Tas Kanvas", ProductType: "physical", Price: security.MoneyFromRupiah(125000), IsActive: true}
	db.Create(&prod)

	svc := newIsolatedStoreTelemetry(db)
	evTime := AnalyticsNow()
	loc, _ := ResolveStoreLocation(&st)
	dateStr := evTime.In(loc).Format("2006-01-02")

	// Visitor 1 sends mobile frontend alias page_view + item_view
	svc.processEvent(StoreTelemetryEvent{
		StoreID:   st.ID,
		StoreSlug: st.Slug,
		Event:     "page_view",
		ClientIP:  "198.51.100.10",
		SessionID: "sess-a",
		UserAgent: "Mozilla/5.0 Mobile",
		Timestamp: evTime,
	})
	svc.processEvent(StoreTelemetryEvent{
		StoreID:     st.ID,
		StoreSlug:   st.Slug,
		Event:       "item_view",
		ProductID:   prod.ID,
		ProductType: "physical",
		ClientIP:    "198.51.100.10",
		SessionID:   "sess-a",
		UserAgent:   "Mozilla/5.0 Mobile",
		Timestamp:   evTime,
	})

	// Visitor 2 sends direct action click first (e.g. after server restart)
	svc.processEvent(StoreTelemetryEvent{
		StoreID:     st.ID,
		StoreSlug:   st.Slug,
		Event:       "direct_wa_click",
		ProductID:   prod.ID,
		ProductType: "physical",
		ClientIP:    "198.51.100.11",
		SessionID:   "sess-b",
		UserAgent:   "Mozilla/5.0 Desktop",
		Timestamp:   evTime,
	})

	svc.FlushNow()
	svc.Stop()

	var daily models.StoreDailyAnalytics
	if err := db.Where("store_id = ? AND date = ?", st.ID, dateStr).First(&daily).Error; err != nil {
		t.Fatalf("expected daily record for %s: %v", dateStr, err)
	}
	if daily.UniqueVisitors != 2 {
		t.Fatalf("UniqueVisitors = %d, want 2", daily.UniqueVisitors)
	}
	if daily.StoreViews < daily.UniqueVisitors {
		t.Fatalf("invariant violated: StoreViews (%d) < UniqueVisitors (%d)", daily.StoreViews, daily.UniqueVisitors)
	}
	if daily.ProductViews != 1 {
		t.Fatalf("ProductViews = %d, want 1", daily.ProductViews)
	}
	if daily.DirectWaClicks != 1 {
		t.Fatalf("DirectWaClicks = %d, want 1", daily.DirectWaClicks)
	}
}
