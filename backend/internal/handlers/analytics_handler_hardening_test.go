package handlers

import (
	"fmt"
	"net/http"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func w5SetupAnalyticsDB(t *testing.T, prefix string) *gorm.DB {
	t.Helper()
	db := w4OpenSharedMemoryDB(t, prefix)
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Category{},
		&models.Product{},
		&models.ProductImage{},
		&models.StoreDailyAnalytics{},
		&models.ProductDailyAnalytics{},
		&models.StoreDailyTrafficSource{},
		&models.StoreDailyAudienceMetric{},
		&models.RecentVisitorEvent{},
		&models.SearchAnalytics{},
		&models.SearchDailyRollup{},
		&models.MarketDailyRollup{},
		&models.CategoryPriceBenchmark{},
		&models.Setting{},
		&models.ActivityLog{},
	); err != nil {
		t.Fatalf("automigrate analytics tables: %v", err)
	}
	return db
}

func TestW5AnalyticsHandler_CacheAudienceTrackingAndStoreOverview(t *testing.T) {
	t.Cleanup(InvalidateMarketListCache)

	// 1. Local sessionSearchCache eviction (both >5000 stale sweep and >=maxSessionSearchCacheEntries oldest eviction)
	localCache := &sessionSearchCache{entries: make(map[string]sessionSearchEntry)}
	nowUnix := time.Now().Unix()
	for i := 0; i < 5010; i++ {
		localCache.entries[fmt.Sprintf("stale:%d", i)] = sessionSearchEntry{
			keyword:     "old",
			productType: "all",
			timestamp:   nowUnix - 500,
		}
	}
	localCache.put("10.0.0.1", "s-fresh", "gecko", "fauna")
	if len(localCache.entries) != 1 {
		t.Fatalf("stale sweep expected 1 surviving entry, got %d", len(localCache.entries))
	}
	if entry, ok := localCache.pop("10.0.0.1", "s-fresh"); !ok || entry.keyword != "gecko" {
		t.Fatalf("pop fresh entry got %+v ok=%v", entry, ok)
	}
	if _, ok := localCache.pop("10.0.0.1", "missing"); ok {
		t.Fatalf("pop missing expected false")
	}

	// Fill to maxSessionSearchCacheEntries with fresh entries to trigger oldest-entry eviction
	for i := 0; i < maxSessionSearchCacheEntries; i++ {
		localCache.entries[fmt.Sprintf("fresh:%d", i)] = sessionSearchEntry{
			keyword:     "k",
			productType: "all",
			timestamp:   nowUnix - int64(i%100),
		}
	}
	localCache.put("10.0.0.2", "overflow", "kucing", "fauna")
	if len(localCache.entries) > maxSessionSearchCacheEntries {
		t.Fatalf("cache exceeded max capacity: %d", len(localCache.entries))
	}

	// 2. Nil-DB guards across AnalyticsHandler endpoints
	hNil := NewAnalyticsHandler(&config.Config{AppEnv: "local"}, nil)
	appNil := fiber.New()
	appNil.Post("/track", hNil.TrackEvent)
	appNil.Post("/search", hNil.TrackSearchEvent)
	appNil.Get("/store", hNil.GetStoreAnalytics)
	appNil.Get("/global", hNil.GetGlobalAnalyticsOverview)
	appNil.Get("/market/summary", hNil.GetMarketIntelligenceSummary)
	appNil.Get("/market/export", hNil.ExportMarketIntelligenceData)
	appNil.Get("/market/trending", hNil.GetTrendingKeywords)
	appNil.Get("/market/gaps", hNil.GetDemandGaps)
	for _, tc := range []struct {
		method string
		path   string
	}{
		{http.MethodPost, "/track"},
		{http.MethodPost, "/search"},
		{http.MethodGet, "/store"},
		{http.MethodGet, "/global"},
		{http.MethodGet, "/market/summary"},
		{http.MethodGet, "/market/export"},
		{http.MethodGet, "/market/trending"},
		{http.MethodGet, "/market/gaps"},
	} {
		resp, body := doHardeningReq(t, appNil, tc.method, tc.path, `{}`, nil)
		if resp.StatusCode != http.StatusServiceUnavailable {
			t.Fatalf("nil-db %s %s status=%d body=%s, want 503", tc.method, tc.path, resp.StatusCode, body)
		}
	}

	// 3. Seed realistic multi-type store + analytics metrics
	db := w5SetupAnalyticsDB(t, "w5_analytics")
	owner := models.User{Name: "Analytics Owner", Email: "w5-an-owner@test.com", PlatformRole: "merchant"}
	mustCreate(t, db, &owner)
	staff := models.User{Name: "Analytics Staff", Email: "w5-an-staff@test.com", PlatformRole: "superadmin"}
	mustCreate(t, db, &staff)

	storeHigh := models.Store{UserID: owner.ID, Slug: "w5-an-high", StoreTitle: "High Conv Store", Plan: "pro_business", Timezone: "Asia/Jakarta"}
	mustCreate(t, db, &storeHigh)
	storeLow := models.Store{UserID: owner.ID, Slug: "w5-an-low", StoreTitle: "Low Conv Store", Plan: "pro_starter", Timezone: "Asia/Jakarta"}
	mustCreate(t, db, &storeLow)

	prod1 := models.Product{StoreID: storeHigh.ID, Name: "Leopard Gecko", ProductType: "fauna", Class: "Reptil", Price: security.MoneyFromRupiah(250000), IsActive: true, ViewCount: 60, WaClicksCount: 5, MarketplaceClicksCount: 12, RekberClicksCount: 4, VideoViewsCount: 3}
	mustCreate(t, db, &prod1)
	prod2 := models.Product{StoreID: storeHigh.ID, Name: "Pakan Gecko", ProductType: "food", Class: "Pakan", Price: security.MoneyFromRupiah(35000), IsActive: true, ViewCount: 60, WaClicksCount: 2, MarketplaceClicksCount: 8, RekberClicksCount: 1}
	mustCreate(t, db, &prod2)
	prod3 := models.Product{StoreID: storeHigh.ID, Name: "Terrarium Mini", ProductType: "physical", Class: "Aksesoris", Price: security.MoneyFromRupiah(150000), IsActive: true, ViewCount: 40, WaClicksCount: 1}
	mustCreate(t, db, &prod3)

	today := time.Now().UTC().Format("2006-01-02")
	yesterday := time.Now().UTC().AddDate(0, 0, -1).Format("2006-01-02")
	prevPeriodDate := time.Now().UTC().AddDate(0, 0, -10).Format("2006-01-02")

	// Audience dimensions for storeHigh & global (store_id=0)
	for _, sID := range []uint{storeHigh.ID, 0} {
		for _, m := range []models.StoreDailyAudienceMetric{
			{StoreID: sID, Date: today, DimensionType: "device", DimensionValue: "mobile", Views: 80, UniqueVisitors: 60, TotalActions: 20},
			{StoreID: sID, Date: today, DimensionType: "device", DimensionValue: "desktop", Views: 40, UniqueVisitors: 30, TotalActions: 50},
			{StoreID: sID, Date: today, DimensionType: "os", DimensionValue: "Android", Views: 70, UniqueVisitors: 50, TotalActions: 15},
			{StoreID: sID, Date: today, DimensionType: "browser", DimensionValue: "Chrome", Views: 90, UniqueVisitors: 70, TotalActions: 25},
			{StoreID: sID, Date: today, DimensionType: "city", DimensionValue: "Jakarta", Views: 60, UniqueVisitors: 45, TotalActions: 12},
			{StoreID: sID, Date: today, DimensionType: "city", DimensionValue: "Bandung", Views: 60, UniqueVisitors: 40, TotalActions: 12},
			{StoreID: sID, Date: today, DimensionType: "hour", DimensionValue: "09", Views: 25},
			{StoreID: sID, Date: today, DimensionType: "hour", DimensionValue: "21", Views: 45},
			{StoreID: sID, Date: today, DimensionType: "campaign", DimensionValue: "ig_launch", Views: 30, UniqueVisitors: 25, TotalActions: 10},
			{StoreID: sID, Date: today, DimensionType: "city", DimensionValue: "   ", Views: 5},
		} {
			row := m
			mustCreate(t, db, &row)
		}
	}

	devs, oss, browsers, locs, hours, camps := fetchAudienceDimensions(db, storeHigh.ID, yesterday)
	if len(devs) != 2 || len(oss) != 1 || len(browsers) != 1 || len(locs) != 2 || len(hours) != 24 || len(camps) != 1 {
		t.Fatalf("fetchAudienceDimensions counts dev=%d os=%d br=%d loc=%d hr=%d camp=%d", len(devs), len(oss), len(browsers), len(locs), len(hours), len(camps))
	}
	if devs[1].ConversionRatePercent != 100.0 {
		t.Fatalf("expected desktop CTR capped at 100.0, got %.2f", devs[1].ConversionRatePercent)
	}

	// StoreDailyAnalytics current + previous periods for storeHigh & storeLow
	mustCreate(t, db, &models.StoreDailyAnalytics{
		StoreID: storeHigh.ID, Date: today, StoreViews: 100, UniqueVisitors: 80, ProductViews: 75, Bounces: 20,
		DirectWaClicks: 5, MarketplaceClicks: 18, RekberClicks: 6, VideoViews: 4, TotalActions: 33,
	})
	mustCreate(t, db, &models.StoreDailyAnalytics{
		StoreID: storeHigh.ID, Date: prevPeriodDate, StoreViews: 50, UniqueVisitors: 40, WaClicks: 4, MarketplaceClicks: 6,
	})
	// Traffic sources for storeHigh (instagram, tiktok, custom_partner, and empty fallback to direct)
	for _, ts := range []models.StoreDailyTrafficSource{
		{StoreID: storeHigh.ID, Date: today, Source: "instagram", Views: 45, TotalActions: 15},
		{StoreID: storeHigh.ID, Date: today, Source: "tiktok", Views: 35, TotalActions: 50},
		{StoreID: storeHigh.ID, Date: today, Source: "partner_blog", Views: 15, TotalActions: 3},
		{StoreID: storeHigh.ID, Date: today, Source: "", Views: 5, TotalActions: 1},
	} {
		row := ts
		mustCreate(t, db, &row)
	}

	// storeLow has views > 20, conversion < 2%, and 0 traffic sources (exercises low-conv insight + direct fallback!)
	mustCreate(t, db, &models.StoreDailyAnalytics{
		StoreID: storeLow.ID, Date: today, StoreViews: 100, UniqueVisitors: 90, ProductViews: 30, Bounces: 60,
		DirectWaClicks: 1, TotalActions: 1,
	})

	h := NewAnalyticsHandler(&config.Config{AppEnv: "local"}, db)
	var curUser *models.User
	var curStore interface{}
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		if curUser != nil {
			c.Locals("user", curUser)
		}
		if curStore != nil {
			c.Locals("store", curStore)
		}
		return c.Next()
	})
	app.Post("/track", h.TrackEvent)
	app.Post("/search", h.TrackSearchEvent)
	app.Get("/store", h.GetStoreAnalytics)
	app.Get("/store/export", h.ExportStoreAnalytics)
	app.Get("/global", h.GetGlobalAnalyticsOverview)
	app.Get("/market/summary", h.GetMarketIntelligenceSummary)
	app.Get("/market/export", h.ExportMarketIntelligenceData)
	app.Get("/market/trending", h.GetTrendingKeywords)
	app.Get("/market/gaps", h.GetDemandGaps)
	app.Get("/market/benchmarks", h.GetCategoryPriceBenchmarks)

	// 4. TrackEvent metadata + regional timezone mapping + CDN headers + burst dedup
	tzZones := []string{
		"Asia/Jakarta", "Asia/Pontianak", "Asia/Makassar", "Asia/Jayapura",
		"Asia/Singapore", "Asia/Kuala_Lumpur", "Asia/Bangkok", "Asia/Tokyo", "Australia/Sydney",
	}
	for i, tz := range tzZones {
		payload := fmt.Sprintf(`{"store_slug":%q,"event":"store_view","session_id":"w5-tz-%d","metadata":{"referrer":"https://instagram.com","product_name":"Gecko %d","timezone":%q}}`,
			storeHigh.Slug, i, i, tz)
		resp, body := doHardeningReq(t, app, http.MethodPost, "/track", payload, map[string]string{
			"User-Agent":   "Mozilla/5.0 (Linux; Android 14)",
			"CF-IPCountry": "ID",
		})
		if (resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusAccepted) || !strings.Contains(body, `"success":true`) {
			t.Fatalf("TrackEvent tz=%s status=%d body=%s", tz, resp.StatusCode, body)
		}
	}
	// CDN header city fallback + metadata city/source
	resp, _ := doHardeningReq(t, app, http.MethodPost, "/track",
		fmt.Sprintf(`{"store_slug":%q,"event":"product_view","product_id":%d,"session_id":"w5-cdn-1","metadata":{"source":"whatsapp","country":"ID"}}`, storeHigh.Slug, prod1.ID),
		map[string]string{"User-Agent": "Mozilla/5.0 (Windows NT 10.0)", "CF-IPCity": "Surabaya"})
	if resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusAccepted {
		t.Fatalf("TrackEvent CDN city status=%d, want 200/202", resp.StatusCode)
	}

	// 5. TrackSearchEvent validations + dedup
	resp, _ = doHardeningReq(t, app, http.MethodPost, "/search", `{bad`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("TrackSearchEvent bad JSON status=%d, want 400", resp.StatusCode)
	}
	resp, _ = doHardeningReq(t, app, http.MethodPost, "/search", `{"keyword":"gecko","_hp_check":"bot"}`, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("TrackSearchEvent honeypot status=%d, want 200", resp.StatusCode)
	}
	resp, _ = doHardeningReq(t, app, http.MethodPost, "/search", `{"keyword":"gecko"}`, map[string]string{"User-Agent": "Googlebot/2.1"})
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("TrackSearchEvent bot UA status=%d, want 200", resp.StatusCode)
	}
	searchPayload := fmt.Sprintf(`{"keyword":"leopard gecko","store_slug":%q,"category_slug":"reptil\n<script>","product_type":"fauna","result_count":-2,"city":"Bandung\tBarat","session_id":"w5-srch-1"}`, storeHigh.Slug)
	resp, _ = doHardeningReq(t, app, http.MethodPost, "/search", searchPayload, map[string]string{"User-Agent": "Mozilla/5.0"})
	if resp.StatusCode != http.StatusAccepted && resp.StatusCode != http.StatusOK {
		t.Fatalf("TrackSearchEvent valid status=%d", resp.StatusCode)
	}
	// Duplicate search within 60s window
	resp, body := doHardeningReq(t, app, http.MethodPost, "/search", searchPayload, map[string]string{"User-Agent": "Mozilla/5.0"})
	if resp.StatusCode != http.StatusAccepted || !strings.Contains(body, "deduplicated") {
		t.Fatalf("TrackSearchEvent duplicate status=%d body=%s", resp.StatusCode, body)
	}

	// 6. GetStoreAnalytics (high conv + low conv + periods 7d/30d/90d) & ExportStoreAnalytics
	curUser = &owner
	curStore = &storeHigh
	for _, period := range []string{"7d", "30d", "90d"} {
		resp, body = doHardeningReq(t, app, http.MethodGet, "/store?period="+period, "", nil)
		if resp.StatusCode != http.StatusOK || !strings.Contains(body, "Performa Konversi Sangat Optimal") || !strings.Contains(body, "Peminat Rekber Syariah") {
			t.Fatalf("GetStoreAnalytics high period=%s status=%d body=%s", period, resp.StatusCode, body)
		}
	}
	curStore = &storeLow
	resp, body = doHardeningReq(t, app, http.MethodGet, "/store?period=7d", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, "Peluang Tingkatkan Konversi") || !strings.Contains(body, "Direct / Link Langsung") {
		t.Fatalf("GetStoreAnalytics low status=%d body=%s", resp.StatusCode, body)
	}
	resp, _ = doHardeningReq(t, app, http.MethodGet, "/store/export?period=30d&format=csv", "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("ExportStoreAnalytics csv status=%d, want 200", resp.StatusCode)
	}

	// 7. GetGlobalAnalyticsOverview auth & 30d/90d periods
	curUser = &owner
	resp, _ = doHardeningReq(t, app, http.MethodGet, "/global", "", nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("merchant GetGlobalAnalyticsOverview status=%d, want 403", resp.StatusCode)
	}
	curUser = &staff
	for _, period := range []string{"7d", "30d", "90d"} {
		resp, body = doHardeningReq(t, app, http.MethodGet, "/global?period="+period, "", nil)
		if resp.StatusCode != http.StatusOK || !strings.Contains(body, "w5-an-high") {
			t.Fatalf("staff GetGlobalAnalyticsOverview period=%s status=%d body=%s", period, resp.StatusCode, body)
		}
	}

	// 8. Market Intelligence toggle, export (json + csv + audit log with pointer & value store), trending & gaps (raw fallback -> rollup -> cache hit)
	mustCreate(t, db, &models.SearchAnalytics{
		Keyword: "Gecko Albino", CleanKeyword: "gecko albino", ProductType: "fauna",
		City: "Jakarta", ResultCount: 0, IsZeroResult: true, Date: today, CreatedAt: time.Now().UTC(),
	})
	mustCreate(t, db, &models.CategoryPriceBenchmark{
		Date: today, ProductType: "fauna", CategoryName: "Reptil",
		MinPrice: security.MoneyFromRupiah(100000), P25Price: security.MoneyFromRupiah(150000),
		MedianPrice: security.MoneyFromRupiah(250000), P75Price: security.MoneyFromRupiah(350000),
		MaxPrice: security.MoneyFromRupiah(500000), SampleCount: 60,
	})

	// Disable market_intel_enabled -> merchant 403, staff bypasses -> 200
	mustCreate(t, db, &models.Setting{Key: "market_intel_enabled", Value: "false"})
	curUser = &owner
	curStore = &storeHigh
	for _, path := range []string{"/market/summary", "/market/export", "/market/trending", "/market/gaps"} {
		resp, _ = doHardeningReq(t, app, http.MethodGet, path, "", nil)
		if resp.StatusCode != http.StatusForbidden {
			t.Fatalf("disabled market intel merchant %s status=%d, want 403", path, resp.StatusCode)
		}
	}
	curUser = &staff
	resp, _ = doHardeningReq(t, app, http.MethodGet, "/market/summary", "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("disabled market intel staff summary status=%d, want 200", resp.StatusCode)
	}

	// Re-enable market_intel_enabled
	db.Model(&models.Setting{}).Where("key = ?", "market_intel_enabled").Update("value", "true")
	curUser = &owner
	curStore = &storeHigh

	resp, _ = doHardeningReq(t, app, http.MethodGet, "/market/export?format=xml", "", nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("ExportMarketIntelligenceData invalid format status=%d, want 400", resp.StatusCode)
	}
	resp, _ = doHardeningReq(t, app, http.MethodGet, "/market/export?format=json", "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("ExportMarketIntelligenceData json status=%d, want 200", resp.StatusCode)
	}
	// Value models.Store in Locals("store") for recordMarketIntelExportAudit
	curStore = storeHigh
	resp, _ = doHardeningReq(t, app, http.MethodGet, "/market/export?format=csv", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(resp.Header.Get("Content-Type"), "text/csv") {
		t.Fatalf("ExportMarketIntelligenceData csv status=%d ct=%q", resp.StatusCode, resp.Header.Get("Content-Type"))
	}

	// Raw search_analytics fallback first
	InvalidateMarketListCache()
	resp, body = doHardeningReq(t, app, http.MethodGet, "/market/trending", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, "gecko albino") {
		t.Fatalf("GetTrendingKeywords raw fallback status=%d body=%s", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, app, http.MethodGet, "/market/gaps", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, "gecko albino") {
		t.Fatalf("GetDemandGaps raw fallback status=%d body=%s", resp.StatusCode, body)
	}

	// Now seed SearchDailyRollup (CTR > 100 clamped to 100) + verify rollup query & cache hit
	InvalidateMarketListCache()
	mustCreate(t, db, &models.SearchDailyRollup{
		Date: today, Keyword: "ball python", ProductType: "fauna",
		SearchVolume: 10, ZeroResultCount: 6, ClickedProductCount: 15,
	})
	resp, body = doHardeningReq(t, app, http.MethodGet, "/market/trending", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, "ball python") {
		t.Fatalf("GetTrendingKeywords rollup status=%d body=%s", resp.StatusCode, body)
	}
	// Immediate cache hit
	resp, body = doHardeningReq(t, app, http.MethodGet, "/market/trending", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, "ball python") {
		t.Fatalf("GetTrendingKeywords cache hit status=%d body=%s", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, app, http.MethodGet, "/market/gaps", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, "ball python") {
		t.Fatalf("GetDemandGaps rollup status=%d body=%s", resp.StatusCode, body)
	}
	resp, _ = doHardeningReq(t, app, http.MethodGet, "/market/gaps", "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("GetDemandGaps cache hit status=%d, want 200", resp.StatusCode)
	}
	resp, _ = doHardeningReq(t, app, http.MethodGet, "/market/benchmarks", "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("GetCategoryPriceBenchmarks status=%d, want 200", resp.StatusCode)
	}
}
