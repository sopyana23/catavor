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
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestPublicVsPreviewIsolationAndSecurity(t *testing.T) {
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
		&models.UserSession{},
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

	cfg := &config.Config{
		AppURL:    "https://catavor.com",
		JWTSecret: "preview-isolation-jwt-secret-32chars",
	}

	ownerA := models.User{Name: "Owner A", Email: "ownera@test.local", Password: "x"}
	ownerB := models.User{Name: "Owner B", Email: "ownerb@test.local", Password: "x"}
	staffUser := models.User{Name: "Staff", Email: "staff@test.local", Password: "x", PlatformRole: "support"}
	for _, u := range []*models.User{&ownerA, &ownerB, &staffUser} {
		if err := db.Create(u).Error; err != nil {
			t.Fatalf("create user: %v", err)
		}
	}

	storeA := models.Store{
		UserID:         ownerA.ID,
		Slug:           "toko-a",
		StoreTitle:     "Toko A",
		Plan:           "free",
		DormancyStatus: "warning_1",
	}
	storeB := models.Store{
		UserID:         ownerB.ID,
		Slug:           "toko-b",
		StoreTitle:     "Toko B",
		Plan:           "free",
		DormancyStatus: "active",
	}
	for _, s := range []*models.Store{&storeA, &storeB} {
		if err := db.Create(s).Error; err != nil {
			t.Fatalf("create store: %v", err)
		}
	}

	activeA := models.Product{
		StoreID:     storeA.ID,
		Name:        "Produk Aktif A",
		ProductType: "physical",
		Price:       security.MoneyFromRupiah(50000),
		IsActive:    true,
		ViewCount:   10,
	}
	inactiveA := models.Product{
		StoreID:     storeA.ID,
		Name:        "Produk Arsip A",
		ProductType: "physical",
		Price:       security.MoneyFromRupiah(60000),
		IsActive:    false,
	}
	activeB := models.Product{
		StoreID:     storeB.ID,
		Name:        "Produk Aktif B",
		ProductType: "physical",
		Price:       security.MoneyFromRupiah(70000),
		IsActive:    true,
	}
	for _, p := range []*models.Product{&activeA, &inactiveA, &activeB} {
		if err := db.Create(p).Error; err != nil {
			t.Fatalf("create product: %v", err)
		}
	}
	// SQLite GORM default:true overrides IsActive:false on Create, so update explicitly
	if err := db.Model(&inactiveA).Update("is_active", false).Error; err != nil {
		t.Fatalf("deactivate product: %v", err)
	}

	mint := func(u *models.User, s *models.Store) string {
		tok, jti, exp, err := middleware.GenerateTokenWithOptions(u, s, cfg, middleware.TokenOptions{
			MFAVerified:       true,
			AuthAt:            time.Now().UTC(),
			AbsoluteExpiresAt: time.Now().UTC().Add(24 * time.Hour),
		})
		if err != nil {
			t.Fatalf("mint token: %v", err)
		}
		if err := db.Create(&models.UserSession{
			UserID:       u.ID,
			TokenID:      jti,
			DeviceName:   "test",
			DeviceType:   "desktop",
			IPAddress:    "127.0.0.1",
			ExpiresAt:    exp,
			LastActiveAt: time.Now().UTC(),
		}).Error; err != nil {
			t.Fatalf("create session: %v", err)
		}
		return tok
	}

	tokA := mint(&ownerA, &storeA)
	tokB := mint(&ownerB, &storeB)
	tokStaff := mint(&staffUser, nil)

	sh := NewStoreHandler(db, cfg)
	ph := NewProductHandler(cfg, db)
	app := fiber.New()
	app.Get("/api/u/:slug", sh.ShowStore)
	app.Get("/api/u/:slug/catalog-metrics", sh.CatalogMetrics)
	app.Get("/api/products", ph.Index)
	app.Get("/api/products/:id", ph.Show)
	app.Get("/api/products/:id/recommendations", ph.GetRecommendations)

	doJSON := func(target, tok string) (int, map[string]any) {
		req := httptest.NewRequest(http.MethodGet, target, nil)
		req.Host = "catavor.com"
		if tok != "" {
			req.Header.Set("Authorization", "Bearer "+tok)
		}
		res, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("request %s: %v", target, err)
		}
		defer res.Body.Close()
		raw, _ := io.ReadAll(res.Body)
		var parsed map[string]any
		_ = json.Unmarshal(raw, &parsed)
		return res.StatusCode, parsed
	}

	// 1. Authenticated owner accessing own store with scope=public sees strict public DTO (warning_1 masked to active)
	st, body := doJSON("/api/u/toko-a?scope=public", tokA)
	if st != http.StatusOK {
		t.Fatalf("owner public ShowStore status=%d body=%v", st, body)
	}
	if data, _ := body["data"].(map[string]any); data["dormancy_status"] != "active" {
		t.Fatalf("expected dormancy_status=active on scope=public even with owner JWT, got %v", data["dormancy_status"])
	}

	// 2. Owner accessing own store with scope=preview sees genuine warning_1
	st, body = doJSON("/api/u/toko-a?scope=preview", tokA)
	if st != http.StatusOK {
		t.Fatalf("owner preview ShowStore status=%d body=%v", st, body)
	}
	if data, _ := body["data"].(map[string]any); data["dormancy_status"] != "warning_1" {
		t.Fatalf("expected dormancy_status=warning_1 on scope=preview for owner, got %v", data["dormancy_status"])
	}

	// 3. Different merchant, anon, or non-owner platform staff requesting scope=preview gets 403 PREVIEW_FORBIDDEN
	for label, tok := range map[string]string{"anon": "", "ownerB": tokB, "staff": tokStaff} {
		for _, ep := range []string{
			"/api/u/toko-a?scope=preview",
			"/api/u/toko-a/catalog-metrics?scope=preview",
			"/api/products?slug=toko-a&scope=preview",
			fmt.Sprintf("/api/products/%d?slug=toko-a&scope=preview", activeA.ID),
			fmt.Sprintf("/api/products/%d/recommendations?slug=toko-a&scope=preview", activeA.ID),
		} {
			st, b := doJSON(ep, tok)
			if st != http.StatusForbidden || b["code"] != "PREVIEW_FORBIDDEN" {
				t.Fatalf("%s on %s expected 403 PREVIEW_FORBIDDEN, got %d %v", label, ep, st, b)
			}
		}
	}

	// 4. Cross-slug item IDOR prevented on Show & Recommendations (?slug=toko-a with activeB.ID -> 404)
	st, _ = doJSON(fmt.Sprintf("/api/products/%d?slug=toko-a&scope=public", activeB.ID), tokA)
	if st != http.StatusNotFound {
		t.Fatalf("cross-slug Show expected 404, got %d", st)
	}
	st, _ = doJSON(fmt.Sprintf("/api/products/%d/recommendations?slug=toko-a&scope=public", activeB.ID), tokA)
	if st != http.StatusNotFound {
		t.Fatalf("cross-slug Recommendations expected 404, got %d", st)
	}

	// 5. Owner on scope=public cannot view inactive item (mirrors visitor 404)
	st, _ = doJSON(fmt.Sprintf("/api/products/%d?slug=toko-a&scope=public", inactiveA.ID), tokA)
	if st != http.StatusNotFound {
		t.Fatalf("inactive item on scope=public expected 404 even for owner, got %d", st)
	}

	// 6. Owner on scope=preview sees own active item WITHOUT incrementing view_count
	st, _ = doJSON(fmt.Sprintf("/api/products/%d?slug=toko-a&scope=preview", activeA.ID), tokA)
	if st != http.StatusOK {
		t.Fatalf("preview Show owner expected 200, got %d", st)
	}
	var refreshed models.Product
	if err := db.First(&refreshed, activeA.ID).Error; err != nil {
		t.Fatalf("reload product: %v", err)
	}
	if refreshed.ViewCount != 10 {
		t.Fatalf("preview Show incremented view_count to %d, want 10", refreshed.ViewCount)
	}
}

func TestSPAPreviewRobotsAndCustomDomainRedirect(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	_ = db.AutoMigrate(&models.User{}, &models.Store{}, &models.BlacklistedSlug{}, &models.Setting{}, &models.SubscriptionPlan{})
	_ = db.Create(&models.SubscriptionPlan{Code: "pro_business", Name: "Pro Bisnis", HasCustomDomain: true, IsActive: true}).Error
	owner := models.User{Name: "Owner", Email: "spaprev@test.local", Password: "x"}
	_ = db.Create(&owner).Error
	custom := "tokoprevcd.example.id"
	_ = db.Create(&models.Store{
		UserID:             owner.ID,
		Slug:               "tokosaya",
		StoreTitle:         "Toko Saya",
		Plan:               "pro_business",
		PlanStatus:         "active",
		CustomDomain:       &custom,
		CustomDomainStatus: "active",
	}).Error

	tmpDir := t.TempDir()
	desktopDir := filepath.Join(tmpDir, "desktop")
	_ = os.MkdirAll(desktopDir, 0o755)
	_ = os.WriteFile(filepath.Join(desktopDir, "index.html"), []byte("<!doctype html><html><head><title>Catavor</title></head><body></body></html>"), 0o644)

	cfg := &config.Config{
		AppURL:         "https://catavor.com",
		DesktopDistDir: desktopDir,
		TabletDistDir:  desktopDir,
		MobileDistDir:  desktopDir,
	}
	spa := NewSPAHandler(cfg, db)
	app := fiber.New()
	app.Get("/*", spa.ServeSPA)

	// 1. Platform preview route injects X-Robots-Tag + noindex meta + public canonical
	req := httptest.NewRequest(http.MethodGet, "/tokosaya/preview/about", nil)
	req.Host = "catavor.com"
	res, err := app.Test(req, 10000)
	if err != nil || res.StatusCode != http.StatusOK {
		t.Fatalf("preview SSR status=%d err=%v", res.StatusCode, err)
	}
	if xRobots := res.Header.Get("X-Robots-Tag"); !strings.Contains(xRobots, "noindex") || !strings.Contains(xRobots, "nofollow") {
		t.Fatalf("expected X-Robots-Tag noindex,nofollow, got %q", xRobots)
	}
	rawHTML, _ := io.ReadAll(res.Body)
	htmlStr := string(rawHTML)
	if !strings.Contains(htmlStr, `<meta name="robots" content="noindex, nofollow" />`) {
		t.Fatalf("expected robots noindex meta in HTML, got: %s", htmlStr)
	}
	if !strings.Contains(htmlStr, `<link rel="canonical" href="https://catavor.com/tokosaya" />`) {
		t.Fatalf("expected canonical public URL link in preview HTML, got: %s", htmlStr)
	}

	// 2. Public route does NOT get X-Robots-Tag noindex
	reqPub := httptest.NewRequest(http.MethodGet, "/tokosaya", nil)
	reqPub.Host = "catavor.com"
	resPub, _ := app.Test(reqPub, 10000)
	if xRobots := resPub.Header.Get("X-Robots-Tag"); xRobots != "" {
		t.Fatalf("public route should not emit X-Robots-Tag, got %q", xRobots)
	}

	// 3. Custom domain /preview redirects 302 to canonical platform preview URL
	reqCD := httptest.NewRequest(http.MethodGet, "/preview?item=7", nil)
	reqCD.Host = "tokoprevcd.example.id"
	resCD, _ := app.Test(reqCD, 10000)
	if resCD.StatusCode != http.StatusFound {
		t.Fatalf("custom domain /preview expected 302 redirect, got %d", resCD.StatusCode)
	}
	if loc := resCD.Header.Get("Location"); loc != "https://catavor.com/tokosaya/preview?item=7" {
		t.Fatalf("custom domain /preview redirect location = %q", loc)
	}
}
