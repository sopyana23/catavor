package handlers

import (
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func w6DoHostReq(t *testing.T, app *fiber.App, host, method, path string, headers map[string]string) (*http.Response, string) {
	t.Helper()
	req := httptest.NewRequest(method, path, nil)
	req.Host = host
	req.Header.Set("Host", host)
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	resp, err := app.Test(req, 30000)
	if err != nil {
		t.Fatalf("%s http://%s%s failed: %v", method, host, path, err)
	}
	raw, _ := io.ReadAll(resp.Body)
	_ = resp.Body.Close()
	return resp, string(raw)
}

func w6SetupSPADB(t *testing.T, prefix string) *gorm.DB {
	t.Helper()
	db := w4OpenSharedMemoryDB(t, prefix)
	if sqlDB, err := db.DB(); err == nil {
		sqlDB.SetMaxOpenConns(1)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Product{},
		&models.Setting{},
		&models.BlacklistedSlug{},
		&models.SafeDomain{},
		&models.ActivityLog{},
		&models.SubscriptionPlan{},
	); err != nil {
		t.Fatalf("automigrate %s: %v", prefix, err)
	}
	return db
}

func TestW6_SPAHandler_FullRoutingSEOGuardsAndNilConfig(t *testing.T) {
	t.Cleanup(InvalidateSPAPlatformBrandingCache)

	// 1. Nil config & nil DB safety (proves Step 2 fix in ServeSPA)
	nilSPA := NewSPAHandler(nil, nil)
	nilApp := fiber.New()
	nilApp.Get("/*", nilSPA.ServeSPA)

	if code, body := w5Req(t, nilApp, "GET", "/", "", nil); code != fiber.StatusOK || !strings.Contains(body, "Frontend belum di-build") {
		t.Fatalf("nil-cfg ServeSPA expected 200 fallback, got %d body=%s", code, body)
	}
	if code, _ := w5Req(t, nilApp, "GET", "/api/v1/missing", "", nil); code != fiber.StatusNotFound {
		t.Fatalf("/api/* expected 404, got %d", code)
	}
	if code, _ := w5Req(t, nilApp, "GET", "/sanctum/csrf-cookie", "", nil); code != fiber.StatusNotFound {
		t.Fatalf("/sanctum/* expected 404, got %d", code)
	}
	resp, _ := w5DoReq(t, nilApp, "GET", "/storage/missing.png", "", nil)
	if resp.StatusCode != fiber.StatusNotFound || resp.Header.Get("Cache-Control") != "no-store" {
		t.Fatalf("/storage/* expected 404 no-store, got %d cc=%q", resp.StatusCode, resp.Header.Get("Cache-Control"))
	}
	if code, _ := w5Req(t, nilApp, "GET", "/assets/missing.js", "", nil); code != fiber.StatusNotFound {
		t.Fatalf("/assets/* expected 404, got %d", code)
	}

	// 2. Unit coverage of brand assets cache & helpers
	InvalidateSPAPlatformBrandingCache()
	if title, logo, fav := GetPlatformBrandAssets(nil); title != "Catavor" || logo != "" || fav != "" {
		t.Fatalf("GetPlatformBrandAssets(nil) unexpected: %q %q %q", title, logo, fav)
	}
	brokenDB := w4OpenSharedMemoryDB(t, "w6_spa_broken_brand")
	if sqlDB, err := brokenDB.DB(); err == nil {
		sqlDB.SetMaxOpenConns(1)
	}
	if title, _, _ := GetPlatformBrandAssets(brokenDB); title != "Catavor" {
		t.Fatalf("GetPlatformBrandAssets(broken) expected Catavor, got %q", title)
	}
	if slug, ok := extractSPAStoreSlug("/u/admin", nil); ok || slug != "" {
		t.Fatalf("reserved second segment expected false, got %q %v", slug, ok)
	}
	if title, _ := resolvePlatformPublicSEOMeta("/unknown-page", ""); !strings.Contains(title, "Catavor") {
		t.Fatalf("resolvePlatformPublicSEOMeta fallback unexpected: %q", title)
	}
	if got := truncateSEODescription("halo", 2); got != "halo" {
		t.Fatalf("truncateSEODescription(maxRunes<=3) expected halo, got %q", got)
	}
	var sb strings.Builder
	appendSocialMeta(&sb, "", "website", "Judul", "Desc", "", "")
	if !strings.Contains(sb.String(), `summary"`) || !strings.Contains(sb.String(), `Catavor`) {
		t.Fatalf("appendSocialMeta fallback unexpected: %s", sb.String())
	}
	if got := sanitizeOGImageURL("https://cdn.catavor.com/pic.png", "https://catavor.com"); got != "https://cdn.catavor.com/pic.png" {
		t.Fatalf("sanitizeOGImageURL https unexpected: %q", got)
	}
	if got := sanitizeOGImageURL("ftp://cdn.catavor.com/pic.png", "https://catavor.com"); got != "" {
		t.Fatalf("sanitizeOGImageURL ftp expected empty, got %q", got)
	}
	if got := sanitizeOGImageURL("://bad-url", "https://catavor.com"); got != "" {
		t.Fatalf("sanitizeOGImageURL invalid expected empty, got %q", got)
	}

	// 3. Full SPA dist directories (desktop, tablet, mobile) + DB with branding, stores, custom domains, products
	db := w6SetupSPADB(t, "w6_spa_main")
	mustCreate(t, db, &models.Setting{Key: "store_title", Value: "Catavor Brand W6"})
	mustCreate(t, db, &models.Setting{Key: "platform_logo_primary_url", Value: "/storage/platform/logo.png"})
	mustCreate(t, db, &models.Setting{Key: "platform_favicon_url", Value: "/storage/platform/fav.ico"})
	InvalidateSPAPlatformBrandingCache()

	owner := models.User{Name: "SPA Owner", Email: "spa-owner@w6.test", Password: "x", PlatformRole: "merchant"}
	mustCreate(t, db, &owner)
	customDom := "etalase-w6.example.com"
	now := time.Now().UTC()
	futureExp := now.Add(30 * 24 * time.Hour)
	mustCreate(t, db, &models.SubscriptionPlan{Code: "pro_business", Name: "Pro Bisnis", HasCustomDomain: true})

	store := models.Store{
		UserID:             owner.ID,
		Slug:               "toko-spa-w6",
		StoreTitle:         "", // intentionally empty to exercise fallback to store.Slug
		StoreSlogan:        "Slogan Katalog W6",
		StoreLogoURL:       "/storage/stores/1/logo.png",
		Plan:               "pro_business",
		PlanStatus:         "active",
		PlanExpiresAt:      &futureExp,
		CustomDomain:       &customDom,
		CustomDomainStatus: "active",
	}
	mustCreate(t, db, &store)

	prodPriced := models.Product{
		StoreID:     store.ID,
		Name:        "Produk Berharga",
		Description: "Deskripsi produk",
		Price:       security.MoneyFromRupiah(50000),
		ImageURL:    "/storage/stores/1/p1.png",
		IsActive:    true,
	}
	mustCreate(t, db, &prodPriced)
	prodFree := models.Product{
		StoreID:     store.ID,
		Name:        "Produk Gratis",
		Description: "Tanpa harga",
		Price:       security.ZeroMoney(),
		IsActive:    true,
	}
	mustCreate(t, db, &prodFree)
	mustCreate(t, db, &models.BlacklistedSlug{Slug: "toko-banned-spa", Reason: "banned"})

	rootTmp := t.TempDir()
	desktopDir := filepath.Join(rootTmp, "desktop")
	tabletDir := filepath.Join(rootTmp, "tablet")
	mobileDir := filepath.Join(rootTmp, "mobile")
	for _, d := range []string{desktopDir, tabletDir, mobileDir} {
		if err := os.MkdirAll(d, 0o755); err != nil {
			t.Fatalf("mkdir %s: %v", d, err)
		}
	}
	// Desktop has existing title/description/icon tags; tablet has bare head (exercises insert fallback branches)
	_ = os.WriteFile(filepath.Join(desktopDir, "index.html"), []byte(`<!doctype html><html><head><title>Old</title><meta name="description" content="Old"><link rel="icon" href="/old.ico"></head><body>DESKTOP-BUILD</body></html>`), 0o644)
	_ = os.WriteFile(filepath.Join(tabletDir, "index.html"), []byte(`<!doctype html><html><head></head><body>TABLET-BUILD</body></html>`), 0o644)
	_ = os.WriteFile(filepath.Join(mobileDir, "index.html"), []byte(`<!doctype html><html><head><title>OldMob</title></head><body>MOBILE-BUILD</body></html>`), 0o644)

	cfg := &config.Config{
		AppURL:         "https://catavor.com",
		DesktopDistDir: desktopDir,
		TabletDistDir:  tabletDir,
		MobileDistDir:  mobileDir,
	}
	spa := NewSPAHandler(cfg, db)
	app := fiber.New()
	app.Get("/*", spa.ServeSPA)

	// Legal alias 301 redirect preserving query string
	resp, _ = w6DoHostReq(t, app, "catavor.com", "GET", "/tentang?ref=w6", nil)
	if resp.StatusCode != fiber.StatusMovedPermanently || resp.Header.Get("Location") != "/tentang-kami?ref=w6" {
		t.Fatalf("legal alias expected 301 /tentang-kami?ref=w6, got %d loc=%q", resp.StatusCode, resp.Header.Get("Location"))
	}

	// Viewport overrides: ?view=tablet, ?view=mobile, ?view=desktop
	resp, body := w6DoHostReq(t, app, "catavor.com", "GET", "/?view=tablet", nil)
	if resp.StatusCode != 200 || !strings.Contains(body, "TABLET-BUILD") || !strings.Contains(body, "Catavor Brand W6") {
		t.Fatalf("?view=tablet failed: code=%d body=%s", resp.StatusCode, body)
	}
	_, body = w6DoHostReq(t, app, "catavor.com", "GET", "/?view=mobile", nil)
	if !strings.Contains(body, "MOBILE-BUILD") {
		t.Fatalf("?view=mobile expected MOBILE-BUILD, got %s", body)
	}
	_, body = w6DoHostReq(t, app, "catavor.com", "GET", "/?view=desktop", nil)
	if !strings.Contains(body, "DESKTOP-BUILD") {
		t.Fatalf("?view=desktop expected DESKTOP-BUILD, got %s", body)
	}

	// User-Agent & cookie & Sec-CH-UA-Mobile detection
	_, body = w6DoHostReq(t, app, "catavor.com", "GET", "/", map[string]string{"User-Agent": "Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)"})
	if !strings.Contains(body, "TABLET-BUILD") {
		t.Fatalf("iPad UA expected TABLET-BUILD")
	}
	_, body = w6DoHostReq(t, app, "catavor.com", "GET", "/", map[string]string{"User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) Mobile"})
	if !strings.Contains(body, "MOBILE-BUILD") {
		t.Fatalf("iPhone UA expected MOBILE-BUILD")
	}
	_, body = w6DoHostReq(t, app, "catavor.com", "GET", "/", map[string]string{"Cookie": "catavor_device=tablet"})
	if !strings.Contains(body, "TABLET-BUILD") {
		t.Fatalf("cookie tablet expected TABLET-BUILD")
	}
	_, body = w6DoHostReq(t, app, "catavor.com", "GET", "/", map[string]string{"Cookie": "catavor_device=mobile"})
	if !strings.Contains(body, "MOBILE-BUILD") {
		t.Fatalf("cookie mobile expected MOBILE-BUILD")
	}
	_, body = w6DoHostReq(t, app, "catavor.com", "GET", "/", map[string]string{"Cookie": "catavor_device=desktop"})
	if !strings.Contains(body, "DESKTOP-BUILD") {
		t.Fatalf("cookie desktop expected DESKTOP-BUILD")
	}
	_, body = w6DoHostReq(t, app, "catavor.com", "GET", "/", map[string]string{"Sec-CH-UA-Mobile": "?1"})
	if !strings.Contains(body, "MOBILE-BUILD") {
		t.Fatalf("Sec-CH-UA-Mobile expected MOBILE-BUILD")
	}

	// Storefront OG meta: store + priced item + zero-price item + missing store + blacklisted slug
	resp, body = w6DoHostReq(t, app, "127.0.0.1:8080", "GET", "/toko-spa-w6", nil)
	if resp.StatusCode != 200 || !strings.Contains(body, `https://etalase-w6.example.com`) {
		t.Fatalf("storefront OG expected canonical custom domain, got %d body=%s", resp.StatusCode, body)
	}
	resp, body = w6DoHostReq(t, app, "catavor.com", "GET", fmt.Sprintf("/toko-spa-w6?item=%d", prodPriced.ID), nil)
	if resp.StatusCode != 200 || !strings.Contains(body, "Rp 50.000") {
		t.Fatalf("priced item OG expected Rp 50.000, got %d body=%s", resp.StatusCode, body)
	}
	resp, body = w6DoHostReq(t, app, "catavor.com", "GET", fmt.Sprintf("/toko-spa-w6?item=%d", prodFree.ID), nil)
	if resp.StatusCode != 200 || !strings.Contains(body, "Produk Gratis") {
		t.Fatalf("free item OG expected Produk Gratis, got %d body=%s", resp.StatusCode, body)
	}
	if resp, _ := w6DoHostReq(t, app, "catavor.com", "GET", "/toko-tidak-ada-w6", nil); resp.StatusCode != 200 {
		t.Fatalf("unknown slug SPA expected 200, got %d", resp.StatusCode)
	}
	if resp, _ := w6DoHostReq(t, app, "catavor.com", "GET", "/toko-banned-spa", nil); resp.StatusCode != fiber.StatusNotFound {
		t.Fatalf("blacklisted slug expected 404, got %d", resp.StatusCode)
	}

	// Custom domain host branches: unverified 404, verified /admin 302, verified /u/other 404, verified / 200
	if resp, _ := w6DoHostReq(t, app, "belum-aktif.example.org", "GET", "/", nil); resp.StatusCode != fiber.StatusNotFound {
		t.Fatalf("unverified custom domain expected 404, got %d", resp.StatusCode)
	}
	resp, _ = w6DoHostReq(t, app, customDom, "GET", "/admin", nil)
	if resp.StatusCode != fiber.StatusFound || resp.Header.Get("Location") != "https://catavor.com/toko-spa-w6/admin" {
		t.Fatalf("custom domain /admin expected 302 to canonical store admin, got %d loc=%q", resp.StatusCode, resp.Header.Get("Location"))
	}
	if resp, _ := w6DoHostReq(t, app, customDom, "GET", "/u/toko-lain", nil); resp.StatusCode != fiber.StatusNotFound {
		t.Fatalf("custom domain /u/other expected 404, got %d", resp.StatusCode)
	}
	resp, body = w6DoHostReq(t, app, customDom, "GET", "/", nil)
	if resp.StatusCode != 200 || !strings.Contains(body, `name="catavor-custom-domain"`) {
		t.Fatalf("verified custom domain root expected 200 meta tag, got %d", resp.StatusCode)
	}

	// resolveSPAOrigin with empty AppURL on platform host & unknown host
	emptyCfgSPA := NewSPAHandler(&config.Config{DesktopDistDir: desktopDir}, db)
	emptyApp := fiber.New()
	emptyApp.Get("/origin", func(c *fiber.Ctx) error {
		return c.SendString(resolveSPAOrigin(c, emptyCfgSPA.cfg, nil))
	})
	_, originPlat := w6DoHostReq(t, emptyApp, "catavor.com", "GET", "/origin", nil)
	if originPlat != "https://catavor.com" {
		t.Fatalf("platform host origin expected https://catavor.com, got %q", originPlat)
	}
	_, originFallback := w6DoHostReq(t, emptyApp, "other-unknown.invalid", "GET", "/origin", nil)
	if originFallback != "https://catavor.com" {
		t.Fatalf("fallback origin expected https://catavor.com, got %q", originFallback)
	}
	// Suppress unused import warning if services isn't directly referenced above
	_ = services.ResolveRequestHost("catavor.com", "catavor.com")
}

func TestW6_SafeDomainHandler_ValidationAndFullCRUD(t *testing.T) {
	// 1. normalizeAndValidateSafeDomain comprehensive edge matrix (does not modify safe_domain_handler.go)
	validCases := map[string]string{
		"http://www.Example.COM:443/path?x=1": "example.com",
		"https://sub.tokopedia.com/a":         "sub.tokopedia.com",
		"localhost":                           "localhost",
		"127.0.0.1":                           "127.0.0.1",
		"example.com:8080":                    "example.com",
	}
	for input, want := range validCases {
		got, err := normalizeAndValidateSafeDomain(input)
		if err != nil || got != want {
			t.Fatalf("normalizeAndValidateSafeDomain(%q) = (%q, %v), want (%q, nil)", input, got, err, want)
		}
	}

	invalidCases := []string{
		"",
		"bad domain.com",
		"bad\tdomain.com",
		"//evil.com",
		"javascript:alert(1)",
		"user@example.com",
		"*.example.com",
		"example\\foo.com",
		"[::1]",
		"example.com:",
		"example.com:0",
		"example.com:70000",
		"www.",
		strings.Repeat("a", 250) + ".com",
		"singlelabel",
		"-leading.com",
		"trailing-.com",
		"empty..label.com",
		"bad_char.com",
		"short.a",
		"numeric.123",
		"xn--bad---punycode.com",
	}
	for _, input := range invalidCases {
		if got, err := normalizeAndValidateSafeDomain(input); err == nil {
			t.Fatalf("normalizeAndValidateSafeDomain(%q) expected error, got %q", input, got)
		}
	}

	// safeDomainAuditActor fallback when ctx is nil
	if uid, role, _, _ := safeDomainAuditActor(nil); uid != nil || role != "superadmin" {
		t.Fatalf("safeDomainAuditActor(nil) unexpected: %v %q", uid, role)
	}

	// 2. Nil-DB 503 guards across all 6 endpoints
	nilH := NewSafeDomainHandler(nil)
	nilApp := fiber.New()
	nilApp.Get("/pub", nilH.GetPublicSafeDomains)
	nilApp.Get("/admin", nilH.GetAdminSafeDomains)
	nilApp.Post("/admin", nilH.CreateSafeDomain)
	nilApp.Put("/admin/:id", nilH.UpdateSafeDomain)
	nilApp.Delete("/admin/:id", nilH.DeleteSafeDomain)
	nilApp.Post("/admin/reset", nilH.ResetDefaultSafeDomains)
	for _, tc := range [][2]string{
		{"GET", "/pub"}, {"GET", "/admin"}, {"POST", "/admin"},
		{"PUT", "/admin/1"}, {"DELETE", "/admin/1"}, {"POST", "/admin/reset"},
	} {
		if code, _ := w5Req(t, nilApp, tc[0], tc[1], `{}`, nil); code != fiber.StatusServiceUnavailable {
			t.Fatalf("SafeDomainHandler nil-db %s %s expected 503, got %d", tc[0], tc[1], code)
		}
	}

	// 3. Full CRUD + filter/pagination + system domain protection + idempotent reset
	db := w6SetupSPADB(t, "w6_safedom")
	admin := models.User{Name: "SD Admin", Email: "sd@w6.test", Password: "x", PlatformRole: ""} // empty PlatformRole exercises fallback role="superadmin"
	mustCreate(t, db, &admin)

	h := NewSafeDomainHandler(db)
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		c.Locals("user", &admin)
		return c.Next()
	})
	app.Get("/pub", h.GetPublicSafeDomains)
	app.Get("/admin", h.GetAdminSafeDomains)
	app.Post("/admin", h.CreateSafeDomain)
	app.Put("/admin/:id", h.UpdateSafeDomain)
	app.Delete("/admin/:id", h.DeleteSafeDomain)
	app.Post("/admin/reset", h.ResetDefaultSafeDomains)

	// ResetDefaultSafeDomains creates system defaults
	if code, _ := w5Req(t, app, "POST", "/admin/reset", `{}`, nil); code != fiber.StatusOK {
		t.Fatalf("ResetDefaultSafeDomains first call expected 200, got %d", code)
	}
	// Mark one system domain inactive, then reset again -> exercises existing reactivation branch
	db.Model(&models.SafeDomain{}).Where("domain = ?", "catavor.com").Update("is_active", false)
	if code, _ := w5Req(t, app, "POST", "/admin/reset", `{}`, nil); code != fiber.StatusOK {
		t.Fatalf("ResetDefaultSafeDomains second call expected 200, got %d", code)
	}

	// CreateSafeDomain validation & inactive creation & duplicate conflict
	if code, _ := w5Req(t, app, "POST", "/admin", `{bad`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("CreateSafeDomain bad json expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/admin", `{"domain":"javascript:alert(1)"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("CreateSafeDomain invalid domain expected 400, got %d", code)
	}
	code, body := w5Req(t, app, "POST", "/admin", `{"domain":"https://www.Mitra-W6.id/shop","category":"","description":"Mitra","is_active":false}`, nil)
	if code != fiber.StatusCreated {
		t.Fatalf("CreateSafeDomain inactive expected 201, got %d body=%s", code, body)
	}
	sdData := w4ParseJSONBody(t, body)["data"].(map[string]interface{})
	sdID := uint(sdData["id"].(float64))
	if sdData["domain"] != "mitra-w6.id" || sdData["category"] != "Umum" || sdData["is_active"] != false {
		t.Fatalf("CreateSafeDomain unexpected data: %+v", sdData)
	}
	if code, _ := w5Req(t, app, "POST", "/admin", `{"domain":"mitra-w6.id"}`, nil); code != fiber.StatusConflict {
		t.Fatalf("CreateSafeDomain duplicate expected 409, got %d", code)
	}

	// GetPublicSafeDomains & GetAdminSafeDomains with Semua/category/q/page/limit clamping
	if code, pubBody := w5Req(t, app, "GET", "/pub", "", nil); code != fiber.StatusOK || !strings.Contains(pubBody, "catavor.com") {
		t.Fatalf("GetPublicSafeDomains unexpected: %d %s", code, pubBody)
	}
	if code, _ := w5Req(t, app, "GET", "/admin?category=Semua&page=0&limit=0", "", nil); code != fiber.StatusOK {
		t.Fatalf("GetAdminSafeDomains clamp low expected 200, got %d", code)
	}
	if code, _ := w5Req(t, app, "GET", "/admin?category=Platform&q=catavor&limit=500", "", nil); code != fiber.StatusOK {
		t.Fatalf("GetAdminSafeDomains filter + clamp high expected 200, got %d", code)
	}

	// UpdateSafeDomain error & success branches
	if code, _ := w5Req(t, app, "PUT", "/admin/99999", `{"domain":"baru.id"}`, nil); code != fiber.StatusNotFound {
		t.Fatalf("UpdateSafeDomain missing expected 404, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", fmt.Sprintf("/admin/%d", sdID), `{bad`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("UpdateSafeDomain bad json expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", fmt.Sprintf("/admin/%d", sdID), `{"domain":"[::1]"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("UpdateSafeDomain invalid domain expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", fmt.Sprintf("/admin/%d", sdID), `{"domain":"catavor.com"}`, nil); code != fiber.StatusConflict {
		t.Fatalf("UpdateSafeDomain dup expected 409, got %d", code)
	}
	code, body = w5Req(t, app, "PUT", fmt.Sprintf("/admin/%d", sdID), `{"domain":"mitra-baru-w6.id","category":"Marketplace","description":"Updated","is_active":true}`, nil)
	if code != fiber.StatusOK || !strings.Contains(body, "mitra-baru-w6.id") {
		t.Fatalf("UpdateSafeDomain valid expected 200, got %d body=%s", code, body)
	}

	// DeleteSafeDomain: missing 404, system domain 403, custom domain 200
	if code, _ := w5Req(t, app, "DELETE", "/admin/99999", "", nil); code != fiber.StatusNotFound {
		t.Fatalf("DeleteSafeDomain missing expected 404, got %d", code)
	}
	var sysDomain models.SafeDomain
	if err := db.Where("domain = ?", "catavor.com").First(&sysDomain).Error; err != nil {
		t.Fatalf("find system domain: %v", err)
	}
	if code, _ := w5Req(t, app, "DELETE", fmt.Sprintf("/admin/%d", sysDomain.ID), "", nil); code != fiber.StatusForbidden {
		t.Fatalf("DeleteSafeDomain system expected 403, got %d", code)
	}
	if code, _ := w5Req(t, app, "DELETE", fmt.Sprintf("/admin/%d", sdID), "", nil); code != fiber.StatusOK {
		t.Fatalf("DeleteSafeDomain custom expected 200, got %d", code)
	}

	// Broken DB 500 error branches
	brokenDB := w4OpenSharedMemoryDB(t, "w6_safedom_broken")
	if sqlDB, err := brokenDB.DB(); err == nil {
		sqlDB.SetMaxOpenConns(1)
	}
	bh := NewSafeDomainHandler(brokenDB)
	bApp := fiber.New()
	bApp.Get("/pub", bh.GetPublicSafeDomains)
	bApp.Get("/admin", bh.GetAdminSafeDomains)
	bApp.Post("/admin", bh.CreateSafeDomain)
	if code, _ := w5Req(t, bApp, "GET", "/pub", "", nil); code != fiber.StatusInternalServerError {
		t.Fatalf("broken DB GetPublicSafeDomains expected 500, got %d", code)
	}
	if code, _ := w5Req(t, bApp, "GET", "/admin", "", nil); code != fiber.StatusInternalServerError {
		t.Fatalf("broken DB GetAdminSafeDomains expected 500, got %d", code)
	}
	if code, _ := w5Req(t, bApp, "POST", "/admin", `{"domain":"ok-w6.com"}`, nil); code != fiber.StatusInternalServerError {
		t.Fatalf("broken DB CreateSafeDomain expected 500, got %d", code)
	}
}
