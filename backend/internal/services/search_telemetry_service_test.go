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

func TestCleanSearchKeyword(t *testing.T) {
	tests := []struct {
		input    string
		expected string
	}{
		{"  Kucing Anggora!  ", "kucing anggora"},
		{"PRODUK #1 (Terbaik)??", "produk 1 terbaik"},
		{"Burung   Murai    Batu", "burung murai batu"},
	}

	for _, tt := range tests {
		got := CleanSearchKeyword(tt.input)
		if got != tt.expected {
			t.Errorf("CleanSearchKeyword(%q) = %q, want %q", tt.input, got, tt.expected)
		}
	}
}

func TestIsValidSearchKeyword(t *testing.T) {
	valid := []string{
		"kucing anggora",
		"sepatu running pria",
		"jasa desain interior",
		"tanaman hias monstera",
		"laptop gaming murah",
		// 2-character searches (valid product acronyms/names)
		"ac",
		"tv",
		"pc",
		"hp",
		// Numbers, packaging, years, specs
		"beras 10kg",
		"rumah 2026",
		"tanah 100m2",
		"iphone 128gb",
		"kopi 500gr",
		"ram ddr4",
		// Indonesian business acronyms without vowels
		"pasang cctv",
		"tanah shgb",
		"sertifikat shm",
		"cetak npwp",
		"pajak stnk",
		"bpkb motor",
		"bayar pdam",
		"pasang plts",
		"rumah kpr",
		"pipa pvc",
		"bina umkm",
		"qris static",
	}

	for _, kw := range valid {
		if !IsValidSearchKeyword(kw) {
			t.Errorf("IsValidSearchKeyword(%q) should be valid, got invalid", kw)
		}
	}

	invalid := []string{
		"a", // too short (< 2)
		"ini adalah contoh pencarian yang sangat panjang sekali melebihi delapan kata sehingga harus ditolak oleh sistem keamanan", // > 8 words
		"aaaaaaaaa",                 // character spam (>= 4 repeated)
		"zzzzzzz",                   // character spam
		"asdfghjkl",                 // keyboard smash (no vowels in 5+ char word)
		"bcdfgh",                    // keyboard smash
		"<script>alert(1)</script>", // XSS injection
		"union select * from users", // SQL injection
		"eval(payload)",             // code injection
		"slot gacor hari ini",       // blacklisted spam
		"judi online deposit",       // blacklisted spam
	}

	for _, kw := range invalid {
		if IsValidSearchKeyword(kw) {
			t.Errorf("IsValidSearchKeyword(%q) should be invalid, got valid", kw)
		}
	}
}

func TestStoreTelemetryMacroCubeAndMicroEventIsolation(t *testing.T) {
	svc := &StoreTelemetryService{
		storeBuffer:    make(map[storeDateKey]*storeMetricsAcc),
		storeCountDiff: make(map[uint]*storeCountDelta),
		trafficBuffer:  make(map[trafficSourceKey]*trafficMetricsAcc),
		audienceBuffer: make(map[audienceKey]*audienceMetricsAcc),
		productBuffer:  make(map[productDateKey]*productMetricsAcc),
		recentEvents:   make([]models.RecentVisitorEvent, 0, 100),
		storeRings:     make(map[uint][]RecentVisitorDTO),
		globalRing:     make([]RecentVisitorDTO, 0, 100),
		visitorSet:     make(map[string]int64),
		engagedSet:     make(map[string]int64),
		prodMetaCache:  make(map[uint]productMetaEntry),
		storeTypeCache: make(map[uint]string),
	}

	now := time.Date(2026, 11, 11, 14, 0, 0, 0, time.UTC)
	dateStr := "2026-11-11"

	// 1. Visitor lands on storefront (store_view) -> starts as bounce (Bounces = 1)
	svc.processEvent(StoreTelemetryEvent{
		StoreID:     10,
		StoreSlug:   "adidas",
		Event:       "store_view",
		ProductType: "physical",
		ClientIP:    "103.10.10.1",
		SessionID:   "sess_1",
		UserAgent:   "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0",
		City:        "Jakarta",
		Timestamp:   now,
	})

	// 2. Visitor triggers micro-event (filter_intent) -> MUST NOT un-bounce them or add to recentEvents/storeRings
	svc.processEvent(StoreTelemetryEvent{
		StoreID:     10,
		StoreSlug:   "adidas",
		Event:       "filter_intent",
		ProductType: "physical",
		ClientIP:    "103.10.10.1",
		SessionID:   "sess_1",
		UserAgent:   "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0",
		Source:      "instagram",
		City:        "Jakarta",
		Timestamp:   now,
	})

	sAcc := svc.storeBuffer[storeDateKey{StoreID: 10, Date: dateStr}]
	if sAcc == nil || sAcc.Bounces != 1 {
		t.Fatalf("Expected Bounces to remain 1 after micro-event, got %+v", sAcc)
	}
	if len(svc.recentEvents) != 1 {
		t.Fatalf("Expected recentEvents length 1 (micro-event excluded), got %d", len(svc.recentEvents))
	}
	if len(svc.globalRing) != 1 {
		t.Fatalf("Expected globalRing length 1 (micro-event excluded), got %d", len(svc.globalRing))
	}

	// Verify micro-event was recorded in macro buyer_intent cube
	intentAcc := svc.audienceBuffer[audienceKey{StoreID: 0, Date: dateStr, DimensionType: "buyer_intent", DimensionValue: "filter|instagram"}]
	if intentAcc == nil || intentAcc.Views != 1 {
		t.Fatalf("Expected buyer_intent filter|instagram Views=1, got %+v", intentAcc)
	}

	// 3. Visitor views a product (subsequent product_view in same session, isUnique=false) with price 350,000 and search attribution
	svc.processEvent(StoreTelemetryEvent{
		StoreID:       10,
		StoreSlug:     "adidas",
		Event:         "product_view",
		ProductID:     99,
		ProductName:   "Sepatu Running",
		ProductType:   "physical",
		Price:         350000,
		SearchKeyword: "sepatu running",
		ClientIP:      "103.10.10.1",
		SessionID:     "sess_1",
		UserAgent:     "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0",
		City:          "Jakarta",
		Timestamp:     now,
	})

	// Now visitor should be un-bounced (Bounces = 0)
	if sAcc.Bounces != 0 {
		t.Fatalf("Expected Bounces=0 after real product_view, got %d", sAcc.Bounces)
	}

	// Verify price_bracket recorded Views=1 even though isUnique was false on subsequent product_view
	pbAcc := svc.audienceBuffer[audienceKey{StoreID: 0, Date: dateStr, DimensionType: "price_bracket", DimensionValue: "physical|250rb-1jt"}]
	if pbAcc == nil || pbAcc.Views != 1 {
		t.Fatalf("Expected price_bracket physical|250rb-1jt Views=1, got %+v", pbAcc)
	}

	// Verify search_click buyer_intent was recorded from SearchKeyword attribution
	scAcc := svc.audienceBuffer[audienceKey{StoreID: 0, Date: dateStr, DimensionType: "buyer_intent", DimensionValue: "search_click|physical"}]
	if scAcc == nil || scAcc.Views != 1 {
		t.Fatalf("Expected buyer_intent search_click|physical Views=1, got %+v", scAcc)
	}

	// 4. Visitor clicks WhatsApp on that product
	svc.processEvent(StoreTelemetryEvent{
		StoreID:     10,
		StoreSlug:   "adidas",
		Event:       "direct_wa_click",
		ProductID:   99,
		ProductName: "Sepatu Running",
		ProductType: "physical",
		Price:       350000,
		ClientIP:    "103.10.10.1",
		SessionID:   "sess_1",
		UserAgent:   "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0",
		City:        "Jakarta",
		Timestamp:   now,
	})

	if pbAcc.TotalActions != 1 {
		t.Fatalf("Expected price_bracket physical|250rb-1jt TotalActions=1 after CTA click, got %d", pbAcc.TotalActions)
	}
}

func openSearchTelemetryTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open("file:"+t.Name()+"?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(
		&models.Category{},
		&models.Product{},
		&models.ProductDailyAnalytics{},
		&models.SearchAnalytics{},
		&models.SearchDailyRollup{},
		&models.MarketDailyRollup{},
		&models.CategoryPriceBenchmark{},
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

func TestRollupDailyMarketTrends_SQLite(t *testing.T) {
	if err := RollupDailyMarketTrends(nil, ""); err != nil {
		t.Fatalf("nil db should return nil, got %v", err)
	}

	db := openSearchTelemetryTestDB(t)
	targetDate := time.Now().UTC().AddDate(0, 0, -1).Format("2006-01-02")

	cat := models.Category{StoreID: 1, Name: "Akuarium Kaca", Slug: "akuarium-kaca", ProductType: "physical"}
	if err := db.Create(&cat).Error; err != nil {
		t.Fatal(err)
	}

	p1 := models.Product{StoreID: 1, CategoryID: &cat.ID, Name: "Tank 60cm", ProductType: "physical", Price: security.MoneyFromRupiah(100000), IsActive: true}
	p2 := models.Product{StoreID: 1, CategoryID: &cat.ID, Name: "Tank 90cm", ProductType: "physical", Price: security.MoneyFromRupiah(200000), IsActive: true}
	pZero := models.Product{StoreID: 1, CategoryID: &cat.ID, Name: "Konsultasi", ProductType: "physical", Price: security.ZeroMoney(), IsActive: true}
	pInactive := models.Product{StoreID: 1, CategoryID: &cat.ID, Name: "Arsip", ProductType: "physical", Price: security.MoneyFromRupiah(900000)}
	for _, p := range []*models.Product{&p1, &p2, &pZero, &pInactive} {
		if err := db.Create(p).Error; err != nil {
			t.Fatal(err)
		}
	}
	db.Model(&pInactive).Update("is_active", false)

	if err := db.Create(&models.ProductDailyAnalytics{
		StoreID: 1, ProductID: p1.ID, ProductType: "physical", Date: targetDate,
		Views: 20, DirectWaClicks: 3, RekberClicks: 2, TotalActions: 5,
	}).Error; err != nil {
		t.Fatal(err)
	}

	if err := RollupDailyMarketTrends(db, targetDate); err != nil {
		t.Fatalf("RollupDailyMarketTrends failed: %v", err)
	}

	var rollup models.MarketDailyRollup
	if err := db.Where("date = ? AND product_type = ? AND category_name = ?", targetDate, "physical", "Akuarium Kaca").First(&rollup).Error; err != nil {
		t.Fatalf("load rollup: %v", err)
	}
	if rollup.TotalActiveProducts != 3 {
		t.Errorf("TotalActiveProducts = %d, want 3 (p1, p2, pZero; inactive excluded)", rollup.TotalActiveProducts)
	}
	if rollup.AveragePrice != security.MoneyFromRupiah(150000) {
		t.Errorf("AveragePrice = %s, want 150000.00 (zero-price excluded from AVG)", rollup.AveragePrice)
	}
	if rollup.TotalViews != 20 || rollup.TotalWAClicks != 3 || rollup.TotalRekberClicks != 2 {
		t.Errorf("metrics = views:%d wa:%d rekber:%d", rollup.TotalViews, rollup.TotalWAClicks, rollup.TotalRekberClicks)
	}
	if rollup.ConversionRate != 25.0 {
		t.Errorf("ConversionRate = %.2f, want 25.00", rollup.ConversionRate)
	}

	// OnConflict idempotency after updating analytics
	db.Model(&models.ProductDailyAnalytics{}).Where("product_id = ?", p1.ID).Updates(map[string]any{"views": 10, "direct_wa_clicks": 5})
	if err := RollupDailyMarketTrends(db, targetDate); err != nil {
		t.Fatalf("second RollupDailyMarketTrends failed: %v", err)
	}
	db.Where("date = ? AND product_type = ? AND category_name = ?", targetDate, "physical", "Akuarium Kaca").First(&rollup)
	if rollup.TotalViews != 10 || rollup.TotalWAClicks != 5 {
		t.Errorf("on-conflict update mismatch: views=%d wa=%d", rollup.TotalViews, rollup.TotalWAClicks)
	}
}

func TestPurgeOldSearchAnalytics90D_AndClickPersistence_SQLite(t *testing.T) {
	if purged, err := PurgeOldSearchAnalytics90D(nil); err != nil || purged != 0 {
		t.Fatalf("nil db purge = (%d, %v), want (0, nil)", purged, err)
	}

	db := openSearchTelemetryTestDB(t)
	now := time.Now().UTC()
	oldDate := now.AddDate(0, 0, -95).Format("2006-01-02")
	recentDate := now.AddDate(0, 0, -5).Format("2006-01-02")

	db.Create(&models.SearchAnalytics{Date: oldDate, Keyword: "lama", CleanKeyword: "lama"})
	db.Create(&models.SearchAnalytics{Date: recentDate, Keyword: "baru", CleanKeyword: "baru"})

	purged, err := PurgeOldSearchAnalytics90D(db)
	if err != nil {
		t.Fatalf("PurgeOldSearchAnalytics90D: %v", err)
	}
	if purged != 1 {
		t.Errorf("purged = %d, want 1", purged)
	}
	var rem int64
	db.Model(&models.SearchAnalytics{}).Count(&rem)
	if rem != 1 {
		t.Errorf("remaining = %d, want 1", rem)
	}

	svc := &SearchTelemetryService{
		db:            db,
		telemetryChan: make(chan models.SearchAnalytics, 2),
	}
	if svc.EnqueueSearchEvent(models.SearchAnalytics{Keyword: "test@mail.com"}) {
		t.Errorf("PII email keyword should be rejected")
	}
	if !svc.EnqueueSearchEvent(models.SearchAnalytics{Keyword: "  Gecko Leopard!  "}) {
		t.Errorf("valid keyword should enqueue")
	}

	// Sync persist click path (clickChan nil) creates row & updates CTR on second click
	svc.RecordSearchClick("Gecko Leopard", "fauna")
	svc.RecordSearchClick("Gecko Leopard", "fauna")
	var sr models.SearchDailyRollup
	if err := db.Where("keyword = ?", "gecko leopard").First(&sr).Error; err != nil {
		t.Fatalf("find search rollup: %v", err)
	}
	if sr.ClickedProductCount != 2 {
		t.Errorf("ClickedProductCount = %d, want 2", sr.ClickedProductCount)
	}
}

func TestCalculatePriceBenchmarks_SQLiteAndKAnonymity(t *testing.T) {
	if err := CalculatePriceBenchmarks(nil, ""); err != nil {
		t.Fatalf("nil db should return nil, got %v", err)
	}

	db := openSearchTelemetryTestDB(t)
	targetDate := time.Now().UTC().Format("2006-01-02")

	catOk := models.Category{StoreID: 1, Name: "Kandang Reptil", Slug: "kandang-reptil", ProductType: "physical"}
	catTwoStores := models.Category{StoreID: 1, Name: "Kurang Toko", Slug: "kurang-toko", ProductType: "physical"}
	catFourSamples := models.Category{StoreID: 1, Name: "Kurang Sampel", Slug: "kurang-sampel", ProductType: "physical"}
	for _, c := range []*models.Category{&catOk, &catTwoStores, &catFourSamples} {
		db.Create(c)
	}

	// Category satisfying KAnonymityMinStores (>=3 stores) and sample >= 5
	prices := []int64{100000, 200000, 300000, 400000, 500000}
	for i, pr := range prices {
		storeID := uint((i % 3) + 1)
		db.Create(&models.Product{
			StoreID:     storeID,
			CategoryID:  &catOk.ID,
			Name:        "Terrarium",
			ProductType: "physical",
			Price:       security.MoneyFromRupiah(pr),
			IsActive:    true,
		})
	}
	// Violates store count (only 2 stores despite 5 items)
	for i := 0; i < 5; i++ {
		db.Create(&models.Product{
			StoreID: uint((i % 2) + 10), CategoryID: &catTwoStores.ID, Name: "DuaToko",
			ProductType: "physical", Price: security.MoneyFromRupiah(150000), IsActive: true,
		})
	}
	// Violates sample count (4 stores, 4 items < 5)
	for i := 0; i < 4; i++ {
		db.Create(&models.Product{
			StoreID: uint(20 + i), CategoryID: &catFourSamples.ID, Name: "EmpatSampel",
			ProductType: "physical", Price: security.MoneyFromRupiah(150000), IsActive: true,
		})
	}

	if err := CalculatePriceBenchmarks(db, targetDate); err != nil {
		t.Fatalf("CalculatePriceBenchmarks failed: %v", err)
	}

	var rows []models.CategoryPriceBenchmark
	db.Where("date = ?", targetDate).Find(&rows)
	if len(rows) != 1 {
		t.Fatalf("benchmark count = %d, want 1 (%+v)", len(rows), rows)
	}
	b := rows[0]
	if b.CategoryName != "Kandang Reptil" || b.SampleCount != 5 {
		t.Fatalf("unexpected benchmark row: %+v", b)
	}
	if b.MinPrice != security.MoneyFromRupiah(100000) ||
		b.P25Price != security.MoneyFromRupiah(200000) ||
		b.MedianPrice != security.MoneyFromRupiah(300000) ||
		b.P75Price != security.MoneyFromRupiah(400000) ||
		b.MaxPrice != security.MoneyFromRupiah(500000) {
		t.Errorf("unexpected quartiles: min=%s p25=%s med=%s p75=%s max=%s",
			b.MinPrice, b.P25Price, b.MedianPrice, b.P75Price, b.MaxPrice)
	}
}
