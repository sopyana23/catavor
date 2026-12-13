package handlers

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/datatypes"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func setupPublicCacheTestDB(t *testing.T) (*gorm.DB, models.Store, models.Product, models.Product) {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if sqlDB, err := db.DB(); err == nil {
		sqlDB.SetMaxOpenConns(1)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Category{},
		&models.Product{},
		&models.ProductImage{},
		&models.ProductVariant{},
		&models.BlacklistedSlug{},
		&models.Report{},
		&models.Setting{},
	); err != nil {
		t.Fatalf("migrate: %v", err)
	}

	user := models.User{
		Name:     "Cache Owner",
		Email:    "owner-cache@test.local",
		Password: "hashed-password",
	}
	if err := db.Create(&user).Error; err != nil {
		t.Fatalf("create user: %v", err)
	}

	store := models.Store{
		UserID:           user.ID,
		Slug:             "kopi-senja",
		StoreTitle:       "Kopi Senja Roastery",
		StoreSlogan:      "Biji kopi sangrai segar harian.",
		AboutDescription: "Profil roastery independen sejak 2019 di Bandung.",
		StoreTheme:       "obsidian",
		ThemeConfig:      datatypes.JSON([]byte(`{"palette":"obsidian","surface_style":"sketch","font_pairing":"editorial","canvas_bg":"dots"}`)),
		Plan:             "pro_business",
		DormancyStatus:   "active",
	}
	if err := db.Create(&store).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}

	p1 := models.Product{
		StoreID:            store.ID,
		Name:               "Arabika Gayo Honey 250g",
		Class:              "Kopi Biji",
		Habitat:            "Single Origin",
		ConservationStatus: "Ready Stock",
		Price:              security.MoneyFromRupiah(95000),
		ProductType:        "food",
		Description:        "Catatan rasa cokelat hitam dan madu hutan.",
		IsActive:           true,
		ModerationStatus:   "none",
		ViewCount:          77,
		WaClicksCount:      12,
	}
	p2 := models.Product{
		StoreID:            store.ID,
		Name:               "Matcha Ceremonial Tin",
		Class:              "Teh Artisan",
		Habitat:            "Uji Japan",
		ConservationStatus: "Ready Stock",
		Price:              security.MoneyFromRupiah(140000),
		ProductType:        "food",
		Description:        "Matcha grade ceremonial lembut.",
		IsActive:           true,
		ModerationStatus:   "none",
	}
	if err := db.Create(&p1).Error; err != nil {
		t.Fatalf("create p1: %v", err)
	}
	if err := db.Create(&p2).Error; err != nil {
		t.Fatalf("create p2: %v", err)
	}
	return db, store, p1, p2
}

func TestPublicStorefrontETag304EpochInvalidationAndSlimDTO(t *testing.T) {
	db, store, p1, _ := setupPublicCacheTestDB(t)
	cfg := &config.Config{AppURL: "https://catavor.com"}
	storeHandler := NewStoreHandler(db, cfg, nil)
	productHandler := NewProductHandler(cfg, db, nil)

	app := fiber.New()
	app.Get("/api/u/:slug", storeHandler.ShowStore)
	app.Get("/api/u/:slug/products", storeHandler.IndexProducts)
	app.Get("/api/u/:slug/catalog-metrics", storeHandler.CatalogMetrics)
	app.Get("/api/products/:id", productHandler.Show)
	app.Get("/api/products/:id/recommendations", productHandler.GetRecommendations)

	// 1. Public list with canonical filter aliases (?cat=&sub=&q=) returns slim DTO (no internal metrics/moderation/empty description)
	req := httptest.NewRequest(http.MethodGet, "/api/u/kopi-senja/products?page=1&limit=12&cat=Kopi+Biji&sub=Single+Origin&q=gayo", nil)
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("list request failed: %v", err)
	}
	if resp.StatusCode != http.StatusOK {
		b, _ := io.ReadAll(resp.Body)
		t.Fatalf("expected 200, got %d: %s", resp.StatusCode, string(b))
	}
	etag1 := resp.Header.Get("ETag")
	cc1 := resp.Header.Get("Cache-Control")
	if etag1 == "" || !strings.HasPrefix(etag1, `W/"products-`) {
		t.Fatalf("expected weak products ETag, got %q", etag1)
	}
	if !strings.Contains(cc1, "public") || !strings.Contains(cc1, "must-revalidate") {
		t.Fatalf("expected public must-revalidate Cache-Control, got %q", cc1)
	}

	bodyBytes, _ := io.ReadAll(resp.Body)
	var listPayload map[string]any
	if err := json.Unmarshal(bodyBytes, &listPayload); err != nil {
		t.Fatalf("decode list json: %v", err)
	}
	items := listPayload["data"].([]any)
	if len(items) != 1 {
		t.Fatalf("expected 1 filtered item, got %d", len(items))
	}
	firstItem := items[0].(map[string]any)
	for _, forbiddenKey := range []string{"view_count", "wa_clicks_count", "moderation_status", "description", "detailed_info", "deleted_at"} {
		if _, exists := firstItem[forbiddenKey]; exists {
			t.Fatalf("public slim DTO must omit %q, got keys: %v", forbiddenKey, firstItem)
		}
	}

	// 2. Conditional If-None-Match returns 304 Not Modified with empty body
	req304 := httptest.NewRequest(http.MethodGet, "/api/u/kopi-senja/products?page=1&limit=12&cat=Kopi+Biji&sub=Single+Origin&q=gayo", nil)
	req304.Header.Set("If-None-Match", etag1)
	resp304, err := app.Test(req304)
	if err != nil {
		t.Fatalf("304 request failed: %v", err)
	}
	if resp304.StatusCode != http.StatusNotModified {
		t.Fatalf("expected 304 Not Modified, got %d", resp304.StatusCode)
	}

	// 3. O(1) Store Epoch Bump invalidates old ETag immediately -> returns fresh 200 + new ETag
	InvalidateStoreProductsCache(store.ID)
	reqAfterBump := httptest.NewRequest(http.MethodGet, "/api/u/kopi-senja/products?page=1&limit=12&cat=Kopi+Biji&sub=Single+Origin&q=gayo", nil)
	reqAfterBump.Header.Set("If-None-Match", etag1)
	respAfterBump, err := app.Test(reqAfterBump)
	if err != nil {
		t.Fatalf("post-invalidation request failed: %v", err)
	}
	if respAfterBump.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 after epoch bump, got %d", respAfterBump.StatusCode)
	}
	if respAfterBump.Header.Get("ETag") == etag1 {
		t.Fatalf("expected new ETag after epoch bump, still got %q", etag1)
	}

	// 4. ShowStore, CatalogMetrics, Product Show & Recommendations all emit ETag and support 304
	endpoints := []string{
		"/api/u/kopi-senja",
		"/api/u/kopi-senja/catalog-metrics",
		fmt.Sprintf("/api/products/%d", p1.ID),
		fmt.Sprintf("/api/products/%d/recommendations", p1.ID),
	}
	for _, ep := range endpoints {
		r1, err := app.Test(httptest.NewRequest(http.MethodGet, ep, nil))
		if err != nil || r1.StatusCode != http.StatusOK {
			t.Fatalf("GET %s failed: err=%v status=%v", ep, err, r1.StatusCode)
		}
		tag := r1.Header.Get("ETag")
		if tag == "" {
			t.Fatalf("GET %s missing ETag header", ep)
		}
		req2 := httptest.NewRequest(http.MethodGet, ep, nil)
		req2.Header.Set("If-None-Match", tag)
		r2, err := app.Test(req2)
		if err != nil || r2.StatusCode != http.StatusNotModified {
			t.Fatalf("GET %s with If-None-Match expected 304, got %d (err=%v)", ep, r2.StatusCode, err)
		}
	}

	// 5. Suspended store MUST NEVER get 304 on Product Show even with old ETag
	rItem1, _ := app.Test(httptest.NewRequest(http.MethodGet, fmt.Sprintf("/api/products/%d", p1.ID), nil))
	itemTag := rItem1.Header.Get("ETag")
	db.Model(&models.Store{}).Where("id = ?", store.ID).Update("is_suspended", true)
	reqSuspended := httptest.NewRequest(http.MethodGet, fmt.Sprintf("/api/products/%d", p1.ID), nil)
	reqSuspended.Header.Set("If-None-Match", itemTag)
	rSusp, err := app.Test(reqSuspended)
	if err != nil {
		t.Fatalf("suspended item request failed: %v", err)
	}
	if rSusp.StatusCode != http.StatusNotFound {
		t.Fatalf("expected 404 for suspended store product, got %d", rSusp.StatusCode)
	}
}

func TestSPAMetaForAboutFilteredAndStoreLogin(t *testing.T) {
	db, _, _, _ := setupPublicCacheTestDB(t)
	tmpDir := t.TempDir()
	desktopDir := filepath.Join(tmpDir, "desktop")
	if err := os.MkdirAll(desktopDir, 0o755); err != nil {
		t.Fatalf("mkdir: %v", err)
	}
	baseHTML := `<!doctype html><html><head><title>Catavor</title><meta name="description" content="default" /></head><body><div id="root"></div></body></html>`
	if err := os.WriteFile(filepath.Join(desktopDir, "index.html"), []byte(baseHTML), 0o644); err != nil {
		t.Fatalf("write index: %v", err)
	}

	cfg := &config.Config{
		AppURL:         "https://catavor.com",
		DesktopDistDir: desktopDir,
		TabletDistDir:  desktopDir,
		MobileDistDir:  desktopDir,
	}
	spa := NewSPAHandler(cfg, db)
	app := fiber.New()
	app.Get("/*", spa.ServeSPA)

	newHostReq := func(target string) *http.Request {
		r := httptest.NewRequest(http.MethodGet, target, nil)
		r.Host = "catavor.com"
		return r
	}

	// 1. /:slug/about emits About-specific OG title, description, and /about canonical URL
	resAbout, err := app.Test(newHostReq("/kopi-senja/about"))
	if err != nil || resAbout.StatusCode != http.StatusOK {
		var status int
		var body []byte
		if resAbout != nil {
			status = resAbout.StatusCode
			body, _ = io.ReadAll(resAbout.Body)
		}
		t.Fatalf("about SSR failed: err=%v status=%d body=%s", err, status, string(body))
	}
	aboutHTMLBytes, _ := io.ReadAll(resAbout.Body)
	aboutHTML := string(aboutHTMLBytes)
	if !strings.Contains(aboutHTML, "Tentang Kami — Kopi Senja Roastery") {
		t.Fatalf("about SSR missing About title, got: %s", aboutHTML)
	}
	if !strings.Contains(aboutHTML, `property="og:url" content="https://catavor.com/kopi-senja/about"`) {
		t.Fatalf("about SSR missing /about og:url, got: %s", aboutHTML)
	}
	if !strings.Contains(aboutHTML, "Profil roastery independen sejak 2019") {
		t.Fatalf("about SSR missing about_description, got: %s", aboutHTML)
	}

	// 2. /:slug/login injects store theme meta + noindex for 0ms FOUC branded login
	resLogin, err := app.Test(newHostReq("/kopi-senja/login"))
	if err != nil || resLogin.StatusCode != http.StatusOK {
		t.Fatalf("login SSR failed: %v", err)
	}
	loginHTMLBytes, _ := io.ReadAll(resLogin.Body)
	loginHTML := string(loginHTMLBytes)
	if !strings.Contains(loginHTML, `name="catavor-store-theme" content="obsidian"`) {
		t.Fatalf("login SSR missing store theme meta, got: %s", loginHTML)
	}
	if !strings.Contains(loginHTML, `name="catavor-store-theme-config"`) {
		t.Fatalf("login SSR missing store theme config meta, got: %s", loginHTML)
	}
	if !strings.Contains(loginHTML, `name="robots" content="noindex, nofollow"`) {
		t.Fatalf("login SSR missing noindex robots meta, got: %s", loginHTML)
	}

	// 3. /:slug?type=food&cat=Kopi+Biji emits contextual OG title + og:url while keeping canonical clean at /:slug
	resFilt, err := app.Test(newHostReq("/kopi-senja?type=food&cat=Kopi+Biji"))
	if err != nil || resFilt.StatusCode != http.StatusOK {
		t.Fatalf("filtered SSR failed: %v", err)
	}
	filtHTMLBytes, _ := io.ReadAll(resFilt.Body)
	filtHTML := string(filtHTMLBytes)
	if !strings.Contains(filtHTML, "Kuliner &amp; F&amp;B · Kopi Biji — Kopi Senja Roastery") {
		t.Fatalf("filtered SSR missing contextual OG title, got: %s", filtHTML)
	}
	if !strings.Contains(filtHTML, `<link rel="canonical" href="https://catavor.com/kopi-senja" />`) {
		t.Fatalf("filtered SSR should keep canonical clean at store root, got: %s", filtHTML)
	}

	// 4. Public SPA emits private revalidation + ETag supporting instant 304 Not Modified
	etag := resAbout.Header.Get("ETag")
	if etag == "" || !strings.Contains(resAbout.Header.Get("Cache-Control"), "no-cache") || strings.Contains(resAbout.Header.Get("Cache-Control"), "no-store") {
		t.Fatalf("expected weak ETag + Cache-Control without no-store on public SSR route, got ETag=%q Cache-Control=%q", etag, resAbout.Header.Get("Cache-Control"))
	}
	req304 := newHostReq("/kopi-senja/about")
	req304.Header.Set("If-None-Match", etag)
	res304, err := app.Test(req304)
	if err != nil {
		t.Fatalf("SPA 304 check error: %v", err)
	}
	if res304.StatusCode != http.StatusNotModified {
		t.Fatalf("expected 304 Not Modified on matching ETag, got %d", res304.StatusCode)
	}
}
