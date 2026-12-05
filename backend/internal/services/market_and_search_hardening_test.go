package services

import (
	"fmt"
	"strings"
	"sync"
	"testing"
	"time"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/glebarez/sqlite"
	"gorm.io/datatypes"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func openMarketAndSearchSQLiteDB(t *testing.T) *gorm.DB {
	t.Helper()
	dsn := "file:mkt_srch_" + strings.ReplaceAll(t.Name(), "/", "_") + "?mode=memory&cache=shared"
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{
		Logger:  logger.Default.LogMode(logger.Silent),
		NowFunc: func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Category{},
		&models.Product{},
		&models.ProductImage{},
		&models.StoreDailyAnalytics{},
		&models.ProductDailyAnalytics{},
		&models.StoreDailyAudienceMetric{},
		&models.SearchAnalytics{},
		&models.SearchDailyRollup{},
		&models.MarketDailyRollup{},
		&models.CategoryPriceBenchmark{},
	); err != nil {
		t.Fatalf("automigrate sqlite: %v", err)
	}
	t.Cleanup(func() {
		if sqlDB, err := db.DB(); err == nil {
			_ = sqlDB.Close()
		}
	})
	return db
}

func resetMarketIntelCacheForTest(t *testing.T) {
	t.Helper()
	globalMarketIntelCache.mu.Lock()
	origInvalidators := append([]func(){}, globalMarketIntelCache.invalidators...)
	globalMarketIntelCache.cachedAt = 0
	globalMarketIntelCache.summary = nil
	globalMarketIntelCache.mu.Unlock()

	t.Cleanup(func() {
		globalMarketIntelCache.mu.Lock()
		globalMarketIntelCache.invalidators = origInvalidators
		globalMarketIntelCache.cachedAt = 0
		globalMarketIntelCache.summary = nil
		globalMarketIntelCache.mu.Unlock()
	})
}

func TestMarketIntel_NilGuardsHelpersCacheAndKeywordValidation(t *testing.T) {
	resetMarketIntelCacheForTest(t)

	// 1. Nil DB guards on GetMacroMarketSummary and GenerateMarketIntelligenceCSV fail-fast without panicking.
	if _, err := GetMacroMarketSummary(nil); err == nil {
		t.Fatal("GetMacroMarketSummary(nil) must return error")
	}
	if _, err := GenerateMarketIntelligenceCSV(nil); err == nil {
		t.Fatal("GenerateMarketIntelligenceCSV(nil) must return error")
	}

	// Nil DB guards on search/market rollup & purge helpers return cleanly.
	if err := RollupDailySearchTrends(nil, ""); err != nil {
		t.Fatalf("RollupDailySearchTrends(nil) = %v", err)
	}
	if err := RollupDailyMarketTrends(nil, ""); err != nil {
		t.Fatalf("RollupDailyMarketTrends(nil) = %v", err)
	}
	if err := CalculatePriceBenchmarks(nil, ""); err != nil {
		t.Fatalf("CalculatePriceBenchmarks(nil) = %v", err)
	}
	if n, err := PurgeOldSearchAnalytics90D(nil); n != 0 || err != nil {
		t.Fatalf("PurgeOldSearchAnalytics90D(nil) = (%d, %v)", n, err)
	}

	// 2. Cache invalidator registration (nil ignored, callback invoked).
	RegisterMarketCacheInvalidator(nil)
	invoked := 0
	RegisterMarketCacheInvalidator(func() { invoked++ })
	InvalidateMarketIntelCache()
	if invoked != 1 {
		t.Fatalf("expected invalidator invoked once, got %d", invoked)
	}

	// 3. Pure math helpers: clampRate & computeLinearPercentile.
	if clampRate(0, 100) != 0 || clampRate(50, 0) != 0 || clampRate(500, 100) != 100.0 || clampRate(25, 100) != 25.0 {
		t.Fatal("clampRate mismatch")
	}
	if computeLinearPercentile(nil, 0.5) != 0 || computeLinearPercentile([]float64{42}, 0.5) != 42 {
		t.Fatal("computeLinearPercentile edge cases mismatch")
	}
	if got := computeLinearPercentile([]float64{10, 20, 30, 40}, 0.5); got != 25 {
		t.Fatalf("computeLinearPercentile interpolation = %v, want 25", got)
	}

	// 4. Exhaustive IsValidSearchKeyword & CleanSearchKeyword quality/security matrix.
	if CleanSearchKeyword("  Kopi---Susu!!   Gula   ") != "kopi susu gula" {
		t.Fatalf("CleanSearchKeyword mismatch: %q", CleanSearchKeyword("  Kopi---Susu!!   Gula   "))
	}
	invalidKeywords := []string{
		"a",                         // too short
		strings.Repeat("kopi ", 15), // >60 chars
		"satu dua tiga empat lima enam tujuh delapan sembilan", // >8 words
		"kooooopi",                  // repeated >=4 chars
		"user@example.com",          // email PII
		"kontak @toko",              // @ symbol
		"https://evil.example/a",    // URL
		"wa.me/628123",              // wa.me URL
		"0812345678",                // Indonesian phone
		"+62812345678",              // +62 phone
		"nik 12345678",              // >=8 total digits
		"<script>alert(1)</script>", // XSS
		"kopi union select 1",       // SQLi
		"slot gacor hari ini",       // spam
		"abc123456789012345678901",  // >20-char digit word
		"strng kopi",                // >=5 consecutive consonants
		"bcdf kopi",                 // >=4-char vowelless non-acronym
	}
	for _, kw := range invalidKeywords {
		if IsValidSearchKeyword(kw) {
			t.Errorf("IsValidSearchKeyword(%q) = true, want false", kw)
		}
	}
	validKeywords := []string{
		"tv",
		"ac",
		"cctv rumah",
		"qris meja",
		"shgb bekasi",
		"beras 10kg",
		"ram ddr4 16gb",
		"kopi arabika gayo",
	}
	for _, kw := range validKeywords {
		if !IsValidSearchKeyword(kw) {
			t.Errorf("IsValidSearchKeyword(%q) = false, want true", kw)
		}
	}
}

func seedRichMarketFixture(t *testing.T, db *gorm.DB, includeRollups bool) string {
	t.Helper()
	now := time.Now().UTC()
	today := now.Format("2006-01-02")

	owner := models.User{Name: "Mkt Owner", Email: "mkt-owner@catavor.test"}
	if err := db.Create(&owner).Error; err != nil {
		t.Fatalf("seed owner: %v", err)
	}
	stores := make([]models.Store, 3)
	for i := 0; i < 3; i++ {
		stores[i] = models.Store{
			UserID:         owner.ID,
			Slug:           fmt.Sprintf("mkt-store-%d", i+1),
			StoreTitle:     fmt.Sprintf("Toko Market %d", i+1),
			DormancyStatus: "active",
		}
		if err := db.Create(&stores[i]).Error; err != nil {
			t.Fatalf("seed store %d: %v", i, err)
		}
	}

	// Shared category across 3 stores (>= KAnonymityMinStores) and private category on only 1 store (< KAnonymityMinStores).
	sharedCats := make([]models.Category, 3)
	for i := 0; i < 3; i++ {
		sharedCats[i] = models.Category{StoreID: stores[i].ID, Name: "Kopi Bubuk", Slug: fmt.Sprintf("kopi-bubuk-%d", i+1), ProductType: "food", IsActive: true}
		if err := db.Create(&sharedCats[i]).Error; err != nil {
			t.Fatal(err)
		}
	}
	privateCat := models.Category{StoreID: stores[0].ID, Name: "Rahasia Tunggal", Slug: "rahasia-tunggal", ProductType: "food", IsActive: true}
	if err := db.Create(&privateCat).Error; err != nil {
		t.Fatal(err)
	}

	// Seed 6 products in "Kopi Bubuk" across 3 stores (prices 10k..60k) + 1 in "Rahasia Tunggal".
	prices := []int64{10000, 20000, 30000, 40000, 50000, 60000}
	var products []models.Product
	for i, pr := range prices {
		stIdx := i % 3
		p := models.Product{
			StoreID:     stores[stIdx].ID,
			CategoryID:  &sharedCats[stIdx].ID,
			Name:        fmt.Sprintf("Kopi Varian %d", i+1),
			ProductType: "food",
			Price:       security.MoneyFromRupiah(pr),
			IsActive:    true,
			CreatedAt:   now.AddDate(0, 0, -5),
			UpdatedAt:   now.AddDate(0, 0, -1),
		}
		if i == 0 {
			p.VideoURL = "https://cdn.example.invalid/demo.mp4"
			p.DetailedInfo = datatypes.JSON(`{"rekber_enabled":true}`)
		}
		if i == 1 {
			p.ConservationStatus = "sold_out"
		}
		if err := db.Create(&p).Error; err != nil {
			t.Fatal(err)
		}
		products = append(products, p)
	}
	// Product 0 gets 4 gallery images (multi-photo >= 4); Product 1 gets 1 image (single-photo <= 1).
	for j := 0; j < 4; j++ {
		db.Create(&models.ProductImage{ProductID: products[0].ID, ImageURL: fmt.Sprintf("/storage/stores/1/p0_%d.webp", j), SortOrder: j})
	}
	db.Create(&models.ProductImage{ProductID: products[1].ID, ImageURL: "/storage/stores/2/p1_0.webp", SortOrder: 0})

	// Single-store private category item (must be suppressed by K-Anonymity < 3!).
	db.Create(&models.Product{
		StoreID:     stores[0].ID,
		CategoryID:  &privateCat.ID,
		Name:        "Item Rahasia",
		ProductType: "food",
		Price:       security.MoneyFromRupiah(77000),
		IsActive:    true,
	})

	// StoreDailyAnalytics (TotalActions = 0 when !includeRollups to test fallback sum; explicit >0 when includeRollups).
	totalAct := 0
	if includeRollups {
		totalAct = 30
	}
	db.Create(&models.StoreDailyAnalytics{
		StoreID:           stores[0].ID,
		Date:              today,
		StoreViews:        120,
		DirectWaClicks:    15,
		MarketplaceClicks: 8,
		RekberClicks:      4,
		VideoViews:        3,
		TotalActions:      totalAct,
	})
	db.Create(&models.ProductDailyAnalytics{StoreID: stores[0].ID, ProductID: products[0].ID, Date: today, Views: 60, DirectWaClicks: 12, RekberClicks: 3, TotalActions: 15})
	db.Create(&models.ProductDailyAnalytics{StoreID: stores[1].ID, ProductID: products[1].ID, Date: today, Views: 40, DirectWaClicks: 4, TotalActions: 4})

	// Ecosystem-level audience & supply-side dimensions (store_id = 0).
	dims := []models.StoreDailyAudienceMetric{
		{StoreID: 0, Date: today, DimensionType: "price_bracket", DimensionValue: "food|10k-50k", Views: 80, TotalActions: 12},
		{StoreID: 0, Date: today, DimensionType: "geo_type", DimensionValue: "Bandung|food", Views: 50, TotalActions: 10},
		{StoreID: 0, Date: today, DimensionType: "device_type", DimensionValue: "Android|food", Views: 70, TotalActions: 14},
		{StoreID: 0, Date: today, DimensionType: "supply_price_delta", DimensionValue: "up_food", Views: 6},
		{StoreID: 0, Date: today, DimensionType: "supply_price_delta", DimensionValue: "down_food", Views: 4},
		{StoreID: 0, Date: today, DimensionType: "supply_stock_turn", DimensionValue: "new_listing_food", Views: 9},
	}
	for i := range dims {
		if err := db.Create(&dims[i]).Error; err != nil {
			t.Fatal(err)
		}
	}

	// Raw search analytics (recent zero-result + stale >90 days for purge test).
	db.Create(&models.SearchAnalytics{
		Keyword: "kopi luwak", CleanKeyword: "kopi luwak", ProductType: "food",
		City: "Bandung", ResultCount: 0, IsZeroResult: true, Date: today, CreatedAt: now,
	})
	db.Create(&models.SearchAnalytics{
		Keyword: "kopi lama", CleanKeyword: "kopi lama", ProductType: "food",
		City: "Jakarta", ResultCount: 2, IsZeroResult: false,
		Date: now.AddDate(0, 0, -100).Format("2006-01-02"), CreatedAt: now.AddDate(0, 0, -100),
	})

	if includeRollups {
		db.Create(&models.SearchDailyRollup{
			Date: today, Keyword: "kopi luwak", ProductType: "food",
			SearchVolume: 5, ZeroResultCount: 4, ClickedProductCount: 1, CTRPercentage: 20.0,
			CreatedAt: now, UpdatedAt: now,
		})
	}

	return today
}

func exerciseSearchTelemetryLifecycle(t *testing.T, db *gorm.DB, today string) {
	t.Helper()

	// Nil receiver guards.
	var nilSvc *SearchTelemetryService
	if nilSvc.EnqueueSearchEvent(models.SearchAnalytics{Keyword: "kopi arabika"}) {
		t.Fatal("nil SearchTelemetryService must reject enqueue")
	}
	nilSvc.RecordSearchClick("kopi arabika", "food")
	nilSvc.Stop()

	// Direct click path when clickChan == nil.
	directSvc := &SearchTelemetryService{db: db}
	directSvc.RecordSearchClick("   ", "food") // empty clean keyword ignored
	directSvc.RecordSearchClick("kopi tubruk", "")

	// Full channel drop checks (telemetryChan & clickChan size 1 already full, no workers running).
	fullSvc := &SearchTelemetryService{
		db:            db,
		telemetryChan: make(chan models.SearchAnalytics, 1),
		clickChan:     make(chan searchClickEvent, 1),
	}
	fullSvc.telemetryChan <- models.SearchAnalytics{Keyword: "padat"}
	if fullSvc.EnqueueSearchEvent(models.SearchAnalytics{Keyword: "kopi susu"}) {
		t.Fatal("expected full telemetryChan to drop safely")
	}
	fullSvc.clickChan <- searchClickEvent{date: today, keyword: "padat", productType: "all"}
	fullSvc.RecordSearchClick("kopi susu", "food")

	// Live isolated service with both batch flusher and click worker.
	svc := &SearchTelemetryService{
		db:            db,
		telemetryChan: make(chan models.SearchAnalytics, 32),
		clickChan:     make(chan searchClickEvent, 32),
		stopChan:      make(chan struct{}),
	}
	var wg sync.WaitGroup
	wg.Add(2)
	go func() { defer wg.Done(); svc.startBatchFlusher() }()
	go func() { defer wg.Done(); svc.startClickWorker() }()

	if svc.EnqueueSearchEvent(models.SearchAnalytics{Keyword: "aaaa"}) {
		t.Fatal("invalid keyword must be rejected by EnqueueSearchEvent")
	}
	if !svc.EnqueueSearchEvent(models.SearchAnalytics{Keyword: "Kopi Robusta", IsZeroResult: true}) {
		t.Fatal("valid search event enqueue failed")
	}
	if !svc.EnqueueSearchEvent(models.SearchAnalytics{Keyword: "Kopi Robusta", ProductType: "food"}) {
		t.Fatal("second search event enqueue failed")
	}
	svc.RecordSearchClick("Kopi Robusta", "food")

	// Wait until buffered channels drain before calling Stop() so click worker processes the click deterministically.
	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		if len(svc.telemetryChan) == 0 && len(svc.clickChan) == 0 {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}
	// Give workers a brief moment to complete in-flight SQL before Stop flushes any remaining batch.
	time.Sleep(30 * time.Millisecond)
	svc.Stop()
	wg.Wait()

	var rollup models.SearchDailyRollup
	if err := db.Where("date = ? AND keyword = ?", today, "kopi robusta").First(&rollup).Error; err != nil {
		t.Fatalf("expected search_daily_rollups row for 'kopi robusta': %v", err)
	}
	if rollup.SearchVolume < 2 || rollup.ClickedProductCount < 1 {
		t.Fatalf("unexpected SearchDailyRollup metrics: %+v", rollup)
	}
}

func TestMarketIntelAndSearchTelemetry_SQLitePortableAndKAnonymity(t *testing.T) {
	resetMarketIntelCacheForTest(t)
	db := openMarketAndSearchSQLiteDB(t)
	today := seedRichMarketFixture(t, db, false)

	// 1. Portable SQLite GetMacroMarketSummary (covers portable percentile, json_extract, raw demand gaps, cache hit).
	summary, err := GetMacroMarketSummary(db)
	if err != nil {
		t.Fatalf("GetMacroMarketSummary SQLite failed: %v", err)
	}
	if summary.TotalActiveStores != 3 || summary.TotalActiveProducts != 7 {
		t.Fatalf("macro counts = (%d stores, %d products), want (3, 7)", summary.TotalActiveStores, summary.TotalActiveProducts)
	}
	if len(summary.TopCategories) != 1 || summary.TopCategories[0].CategoryName != "Kopi Bubuk" {
		t.Fatalf("expected only K-anonymous 'Kopi Bubuk' in TopCategories, got %+v", summary.TopCategories)
	}
	if len(summary.PriceBenchmarks) != 1 || summary.PriceBenchmarks[0].CategoryName != "Kopi Bubuk" {
		t.Fatalf("expected only K-anonymous 'Kopi Bubuk' in PriceBenchmarks, got %+v", summary.PriceBenchmarks)
	}
	if summary.CatalogQualityBenchmarks.VideoBoostMultiplier <= 0 || summary.CatalogQualityBenchmarks.RekberTrustAdoptionRate <= 0 {
		t.Fatalf("expected non-zero catalog quality metrics, got %+v", summary.CatalogQualityBenchmarks)
	}
	if summary.SupplySideDynamics.PriceIncreaseRatio != 60.0 || summary.SupplySideDynamics.PriceDecreaseRatio != 40.0 || summary.SupplySideDynamics.NewListings30D != 9 || summary.SupplySideDynamics.SoldOutVelocityAvgDays <= 0 {
		t.Fatalf("unexpected SupplySideDynamics: %+v", summary.SupplySideDynamics)
	}
	if len(summary.TopSearchDemandGaps) == 0 || summary.TopSearchDemandGaps[0].Keyword != "kopi luwak" {
		t.Fatalf("expected raw fallback search demand gap 'kopi luwak', got %+v", summary.TopSearchDemandGaps)
	}

	// Second call hits 180s in-memory cache (same pointer).
	cached, err := GetMacroMarketSummary(db)
	if err != nil || cached != summary {
		t.Fatalf("expected 2nd GetMacroMarketSummary to return cached pointer")
	}

	// 2. GenerateMarketIntelligenceCSV covers all 7 sections and never leaks non-K-anonymous category.
	csvBytes, err := GenerateMarketIntelligenceCSV(db)
	if err != nil {
		t.Fatalf("GenerateMarketIntelligenceCSV failed: %v", err)
	}
	csvStr := string(csvBytes)
	if !strings.HasPrefix(csvStr, "\xef\xbb\xbf") {
		t.Fatal("Market Intelligence CSV missing UTF-8 BOM")
	}
	for _, sec := range []string{"SECTION 1:", "SECTION 2:", "SECTION 3:", "SECTION 4:", "SECTION 5:", "SECTION 6:", "SECTION 7:"} {
		if !strings.Contains(csvStr, sec) {
			t.Fatalf("CSV missing %s", sec)
		}
	}
	if strings.Contains(csvStr, "Rahasia Tunggal") {
		t.Fatal("K-Anonymity violation: single-store category leaked into CSV")
	}

	// 3. Portable SQLite CalculatePriceBenchmarks (L636-695) + RollupDailyMarketTrends + PurgeOldSearchAnalytics90D.
	if err := CalculatePriceBenchmarks(db, ""); err != nil {
		t.Fatalf("CalculatePriceBenchmarks SQLite failed: %v", err)
	}
	if err := RollupDailyMarketTrends(db, today); err != nil {
		t.Fatalf("RollupDailyMarketTrends SQLite failed: %v", err)
	}
	purged, err := PurgeOldSearchAnalytics90D(db)
	if err != nil || purged != 1 {
		t.Fatalf("PurgeOldSearchAnalytics90D SQLite = (%d, %v), want (1, nil)", purged, err)
	}

	// 4. Isolated SearchTelemetryService SQLite upsert & click worker paths.
	exerciseSearchTelemetryLifecycle(t, db, today)

	// 5. Batch-size-50 flush trigger + closed-DB resilience across market intel & search telemetry.
	batchSvc := &SearchTelemetryService{
		db:            db,
		telemetryChan: make(chan models.SearchAnalytics, 64),
		clickChan:     make(chan searchClickEvent, 8),
		stopChan:      make(chan struct{}),
	}
	var bwg sync.WaitGroup
	bwg.Add(1)
	go func() { defer bwg.Done(); batchSvc.startBatchFlusher() }()
	for i := 0; i < 50; i++ {
		batchSvc.EnqueueSearchEvent(models.SearchAnalytics{Keyword: "kopi batch", ProductType: "food"})
	}
	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) && len(batchSvc.telemetryChan) > 0 {
		time.Sleep(10 * time.Millisecond)
	}
	time.Sleep(30 * time.Millisecond)
	batchSvc.Stop()
	bwg.Wait()

	// Closed DB resilience: GetMacroMarketSummary logs section warnings without panicking, and rollup/purge return errors cleanly.
	closedDB := openMarketAndSearchSQLiteDB(t)
	if sqlDB, err := closedDB.DB(); err == nil {
		_ = sqlDB.Close()
	}
	InvalidateMarketIntelCache()
	if sClosed, err := GetMacroMarketSummary(closedDB); err != nil || sClosed == nil {
		t.Fatalf("GetMacroMarketSummary(closedDB) expected resilient empty summary, got (%+v, %v)", sClosed, err)
	}
	if err := RollupDailyMarketTrends(closedDB, today); err == nil {
		t.Fatal("RollupDailyMarketTrends(closedDB) must error")
	}
	if err := CalculatePriceBenchmarks(closedDB, today); err == nil {
		t.Fatal("CalculatePriceBenchmarks(closedDB) must error")
	}
	if _, err := PurgeOldSearchAnalytics90D(closedDB); err == nil {
		t.Fatal("PurgeOldSearchAnalytics90D(closedDB) must error")
	}
	// persistSearchClick with nil DB and closed DB must not panic.
	(&SearchTelemetryService{}).persistSearchClick(searchClickEvent{date: today, keyword: "x", productType: "all"})
	(&SearchTelemetryService{db: closedDB}).persistSearchClick(searchClickEvent{date: today, keyword: "x", productType: "all"})
	closedSvc := &SearchTelemetryService{
		db:            closedDB,
		telemetryChan: make(chan models.SearchAnalytics, 4),
		stopChan:      make(chan struct{}),
	}
	var cwg sync.WaitGroup
	cwg.Add(1)
	go func() { defer cwg.Done(); closedSvc.startBatchFlusher() }()
	closedSvc.EnqueueSearchEvent(models.SearchAnalytics{Keyword: "kopi error"})
	time.Sleep(30 * time.Millisecond)
	closedSvc.Stop()
	cwg.Wait()
}

func TestMarketIntelAndSearchTelemetry_DisposablePostgres(t *testing.T) {
	resetMarketIntelCacheForTest(t)
	pgDB := openServicesDisposablePostgres(t)
	today := seedRichMarketFixture(t, pgDB, true)

	// 1. PostgreSQL-native RollupDailySearchTrends (MODE() WITHIN GROUP) + default yesterday date branch.
	if err := RollupDailySearchTrends(pgDB, ""); err != nil {
		t.Fatalf("RollupDailySearchTrends(yesterday) PG failed: %v", err)
	}
	if err := RollupDailySearchTrends(pgDB, today); err != nil {
		t.Fatalf("RollupDailySearchTrends(today) PG failed: %v", err)
	}
	var sr models.SearchDailyRollup
	if err := pgDB.Where("date = ? AND keyword = ?", today, "kopi luwak").First(&sr).Error; err != nil {
		t.Fatalf("load PG search rollup: %v", err)
	}
	if sr.ProductType != "food" || sr.ZeroResultCount < 1 {
		t.Fatalf("unexpected PG search rollup: %+v", sr)
	}

	// 2. RollupDailyMarketTrends on PG17 (default yesterday & today).
	if err := RollupDailyMarketTrends(pgDB, ""); err != nil {
		t.Fatalf("RollupDailyMarketTrends(yesterday) PG failed: %v", err)
	}
	if err := RollupDailyMarketTrends(pgDB, today); err != nil {
		t.Fatalf("RollupDailyMarketTrends(today) PG failed: %v", err)
	}

	// 3. PurgeOldSearchAnalytics90D on PG17 removes the 100-day-old row and retains today's row.
	purged, err := PurgeOldSearchAnalytics90D(pgDB)
	if err != nil || purged != 1 {
		t.Fatalf("PurgeOldSearchAnalytics90D PG = (%d, %v), want (1, nil)", purged, err)
	}

	// 4. SearchTelemetryService PG17 upsert & click attribution (LEAST/GREATEST ::numeric SQL).
	exerciseSearchTelemetryLifecycle(t, pgDB, today)

	// 5. GetMacroMarketSummary & GenerateMarketIntelligenceCSV on PG17 (PERCENTILE_CONT + ->> JSON + search_daily_rollups).
	InvalidateMarketIntelCache()
	summary, err := GetMacroMarketSummary(pgDB)
	if err != nil {
		t.Fatalf("GetMacroMarketSummary PG failed: %v", err)
	}
	if len(summary.PriceBenchmarks) != 1 || summary.PriceBenchmarks[0].CategoryName != "Kopi Bubuk" || !summary.PriceBenchmarks[0].IsKAnonymous {
		t.Fatalf("unexpected PG PriceBenchmarks: %+v", summary.PriceBenchmarks)
	}
	if len(summary.TopSearchDemandGaps) == 0 {
		t.Fatal("expected PG TopSearchDemandGaps from search_daily_rollups")
	}
	csvBytes, err := GenerateMarketIntelligenceCSV(pgDB)
	if err != nil || !strings.Contains(string(csvBytes), "Kopi Bubuk") || strings.Contains(string(csvBytes), "Rahasia Tunggal") {
		t.Fatalf("GenerateMarketIntelligenceCSV PG unexpected: err=%v", err)
	}
}
