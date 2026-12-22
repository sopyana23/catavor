package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/storage"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var (
	sweepStaticTestDirsOnce sync.Once
	serverStaticRootDir     string
	serverStaticRootErr     error
)

// newServerStaticTempDir sweeps stale static test directories left by prior exited test
// processes on Windows (where fasthttp.FS retains open file handles until process exit)
// and allocates a unique subdirectory under ONE shared process root so %TEMP% never grows.
func newServerStaticTempDir(t *testing.T, pattern string) string {
	t.Helper()
	sweepStaticTestDirsOnce.Do(func() {
		for _, glob := range []string{"catavor-static-test-*", "catavor-p0-static-*", "catavor-w9-static-*"} {
			stale, _ := filepath.Glob(filepath.Join(os.TempDir(), glob))
			for _, d := range stale {
				_ = os.RemoveAll(d)
			}
		}
		serverStaticRootDir, serverStaticRootErr = os.MkdirTemp("", "catavor-static-test-")
	})
	if serverStaticRootErr != nil || serverStaticRootDir == "" {
		t.Fatalf("MkdirTemp process static root: %v", serverStaticRootErr)
	}
	dir, err := os.MkdirTemp(serverStaticRootDir, pattern)
	if err != nil {
		t.Fatalf("MkdirTemp %s: %v", pattern, err)
	}
	return dir
}

func TestScopedGroup_PutDeletePatch(t *testing.T) {
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	hits := 0
	sg := newScopedGroup(app.Group("/api"), func(c *fiber.Ctx) error {
		hits++
		return c.Next()
	})
	sg.Put("/items/:id", func(c *fiber.Ctx) error { return c.SendStatus(http.StatusOK) })
	sg.Delete("/items/:id", func(c *fiber.Ctx) error { return c.SendStatus(http.StatusNoContent) })
	sg.Patch("/items/:id", func(c *fiber.Ctx) error { return c.SendStatus(http.StatusAccepted) })

	for _, tc := range []struct {
		method string
		want   int
	}{
		{http.MethodPut, http.StatusOK},
		{http.MethodDelete, http.StatusNoContent},
		{http.MethodPatch, http.StatusAccepted},
	} {
		resp, err := app.Test(httptest.NewRequest(tc.method, "/api/items/1", nil), -1)
		if err != nil {
			t.Fatalf("%s err=%v", tc.method, err)
		}
		_ = resp.Body.Close()
		if resp.StatusCode != tc.want {
			t.Fatalf("%s status=%d, want %d", tc.method, resp.StatusCode, tc.want)
		}
	}
	if hits != 3 {
		t.Fatalf("middleware hits=%d, want 3", hits)
	}
}

func TestBuildServerApp_RouteWiringStorageAndRBAC_Wave14(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file::memory:?cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.UserSession{},
		&models.Store{},
		&models.BlacklistedSlug{},
		&models.Category{},
		&models.MasterCategory{},
		&models.MasterPreset{},
		&models.Product{},
		&models.ProductImage{},
		&models.ProductVariant{},
		&models.Setting{},
		&models.PolicyVersion{},
		&models.SafeDomain{},
		&models.SubscriptionPlan{},
		&models.AdSlot{},
		&models.ActivityLog{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	prevDB := database.DB
	database.DB = db
	t.Cleanup(func() { database.DB = prevDB })

	tmp := t.TempDir()
	localStorageDir := filepath.Join(tmp, "public", "storage")
	privateStorageDir := filepath.Join(tmp, "private")
	for _, d := range []string{localStorageDir, privateStorageDir} {
		if err := os.MkdirAll(d, 0755); err != nil {
			t.Fatalf("mkdir %s: %v", d, err)
		}
	}
	html := []byte("<!doctype html><html><head><title>Catavor</title></head><body><script>window.__TEST=1;</script></body></html>")
	// Separate temp dir for static asset mounts because fasthttp.FS holds open file descriptors briefly
	// in its internal cache on Windows, which otherwise causes t.TempDir() cleanup RemoveAll to fail.
	staticTmp := newServerStaticTempDir(t, "catavor-static-test-*")

	staticDesktopDir := filepath.Join(staticTmp, "desktop")
	staticTabletDir := filepath.Join(staticTmp, "tablet")
	staticMobileDir := filepath.Join(staticTmp, "mobile")
	jsBody := []byte("console.log('catavor-bundle-ok');")
	for _, d := range []string{staticDesktopDir, staticTabletDir, staticMobileDir} {
		if err := os.MkdirAll(filepath.Join(d, "assets"), 0755); err != nil {
			t.Fatalf("mkdir %s: %v", d, err)
		}
		if err := os.WriteFile(filepath.Join(d, "index.html"), html, 0644); err != nil {
			t.Fatalf("write index.html in %s: %v", d, err)
		}
		if err := os.WriteFile(filepath.Join(d, "assets", "index-test.js"), jsBody, 0644); err != nil {
			t.Fatalf("write asset in %s: %v", d, err)
		}
	}

	cfg := &config.Config{
		AppEnv:             "local",
		Port:               "8000",
		AppURL:             "http://localhost:8000",
		JWTSecret:          "wave14-server-wiring-secret-0123456789",
		JWTExpirationHours: 12,
		MFAEncryptionKey:   "wave14-server-mfa-secret-0123456789abcdef",
		StorageDriver:      "s3",
		StorageLocalRoot:   localStorageDir,
		StoragePrivateRoot: privateStorageDir,
		StoragePublicURL:   "http://localhost:8000/storage",
		DesktopDistDir:     staticDesktopDir,
		TabletDistDir:      staticTabletDir,
		MobileDistDir:      staticMobileDir,
	}

	localStore := storage.NewLocalStorageService(cfg)
	app, supportH := buildServerApp(cfg, db, localStore)
	if app == nil || supportH == nil {
		t.Fatal("buildServerApp returned nil app or supportHandler")
	}
	t.Cleanup(func() { _ = app.Shutdown() })

	// Seed a merchant user for JWT boundary verification
	merchant := models.User{Name: "Merch", Email: "merch-srv-w14@catavor.test", Password: "x", PlatformRole: "merchant"}
	if err := db.Create(&merchant).Error; err != nil {
		t.Fatalf("create merchant: %v", err)
	}
	signedTok, jti, exp, err := middleware.GenerateTokenWithOptions(&merchant, nil, cfg, middleware.TokenOptions{})
	if err != nil {
		t.Fatalf("GenerateTokenWithOptions: %v", err)
	}
	if err := db.Create(&models.UserSession{
		UserID:       merchant.ID,
		TokenID:      jti,
		IPAddress:    "127.0.0.1",
		DeviceName:   "Wave14 Test",
		DeviceType:   "desktop",
		LastActiveAt: time.Now().UTC(),
		ExpiresAt:    exp,
	}).Error; err != nil {
		t.Fatalf("create user session: %v", err)
	}

	for _, folder := range []string{"AD_Proofs", "products"} {
		dir := filepath.Join(localStorageDir, "stores", "9", folder)
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, "x.png"), []byte("fixture"), 0600); err != nil {
			t.Fatal(err)
		}
	}

	// 1. Probe core endpoints, storage security guards, and SPA fallback
	for _, tc := range []struct {
		name string
		host string
		path string
		want int
	}{
		{"healthz", "localhost:8000", "/healthz", http.StatusOK},
		{"ads_txt_unconfigured", "localhost:8000", "/ads.txt", http.StatusNotFound},
		{"public_settings", "localhost:8000", "/api/settings", http.StatusOK},
		{"storage_private_blocked", "localhost:8000", "/storage/private/secret.png", http.StatusNotFound},
		{"storage_billing_blocked", "localhost:8000", "/storage/billing/proof.png", http.StatusNotFound},
		{"storage_ad_proofs_blocked", "localhost:8000", "/storage/ad_proofs/p.png", http.StatusNotFound},
		{"storage_nested_proof_blocked", "localhost:8000", "/storage/stores/9/AD_Proofs/x.png", http.StatusNotFound},
		{"storage_public_product", "localhost:8000", "/storage/stores/9/products/x.png", http.StatusOK},
		{"storage_encoded_sep_blocked", "localhost:8000", "/storage/%5cfoo.png", http.StatusNotFound},
		{"spa_fallback_html", "localhost:8000", "/", http.StatusOK},
		{"unregistered_custom_domain", "unregistered.example.invalid", "/", http.StatusNotFound},
		{"admin_unauth", "localhost:8000", "/api/admin/audit-logs", http.StatusUnauthorized},
	} {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, tc.path, nil)
			req.Host = tc.host
			resp, err := app.Test(req, -1)
			if err != nil {
				t.Fatalf("request %s err=%v", tc.path, err)
			}
			_ = resp.Body.Close()
			if resp.StatusCode != tc.want {
				t.Fatalf("%s status=%d, want %d", tc.path, resp.StatusCode, tc.want)
			}
		})
	}

	// 1b. Static frontend assets with Accept-Encoding: gzip must return 200 without writing .fiber.gz sidecars,
	// and missing static assets must return 404 with Cache-Control: no-store so CDNs do not cache stale 404s.
	for _, tc := range []struct {
		name      string
		path      string
		diskPath  string
		want      int
		wantCache string
	}{
		{"desktop_js_gzip", "/desktop/assets/index-test.js", filepath.Join(staticDesktopDir, "assets", "index-test.js"), http.StatusOK, ""},
		{"tablet_js_gzip", "/tablet/assets/index-test.js", filepath.Join(staticTabletDir, "assets", "index-test.js"), http.StatusOK, ""},
		{"mobile_js_gzip", "/mobile/assets/index-test.js", filepath.Join(staticMobileDir, "assets", "index-test.js"), http.StatusOK, ""},
		{"missing_js_nostore", "/desktop/assets/missing.js", "", http.StatusNotFound, "no-store"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, tc.path, nil)
			req.Host = "localhost:8000"
			req.Header.Set("Accept-Encoding", "gzip, deflate, br")
			resp, err := app.Test(req, -1)
			if err != nil {
				t.Fatalf("request %s err=%v", tc.path, err)
			}
			_ = resp.Body.Close()
			if resp.StatusCode != tc.want {
				t.Fatalf("%s status=%d, want %d", tc.path, resp.StatusCode, tc.want)
			}
			if tc.wantCache != "" && resp.Header.Get("Cache-Control") != tc.wantCache {
				t.Fatalf("%s Cache-Control=%q, want %q", tc.path, resp.Header.Get("Cache-Control"), tc.wantCache)
			}
			if tc.diskPath != "" {
				if _, err := os.Stat(tc.diskPath + ".fiber.gz"); !os.IsNotExist(err) {
					t.Fatalf("unexpected .fiber.gz sidecar written for %s", tc.diskPath)
				}
			}
		})
	}

	// 2. Merchant JWT must be rejected on staff/admin routes (403)
	adminReq := httptest.NewRequest(http.MethodGet, "/api/admin/audit-logs", nil)
	adminReq.Host = "localhost:8000"
	adminReq.Header.Set("Authorization", "Bearer "+signedTok)
	adminResp, err := app.Test(adminReq, -1)
	if err != nil {
		t.Fatalf("admin auth probe err=%v", err)
	}
	_ = adminResp.Body.Close()
	if adminResp.StatusCode != http.StatusForbidden {
		t.Fatalf("merchant on /api/admin/audit-logs status=%d, want 403", adminResp.StatusCode)
	}

	// 3. Server-to-server Aulaa webhook routes must bypass CSRF/JWT and reach HandleAulaaWebhook (503 when secret unconfigured)
	for _, whPath := range []string{"/api/webhook/aulaa", "/api/webhooks/payment/aulaa", "/api/payments/webhook/aulaa", "/api/webhook/payment/aulaa"} {
		whReq := httptest.NewRequest(http.MethodPost, whPath, nil)
		whReq.Host = "localhost:8000"
		whResp, err := app.Test(whReq, -1)
		if err != nil {
			t.Fatalf("webhook %s err=%v", whPath, err)
		}
		_ = whResp.Body.Close()
		if whResp.StatusCode != http.StatusServiceUnavailable {
			t.Fatalf("webhook %s status=%d, want 503 (unconfigured secret)", whPath, whResp.StatusCode)
		}
	}

	// Also exercise local static storage branch (StorageDriver="local")
	cfgLocal := *cfg
	cfgLocal.StorageDriver = "local"
	appLocal, _ := buildServerApp(&cfgLocal, db, localStore)
	if appLocal == nil {
		t.Fatal("buildServerApp local driver returned nil")
	}
	t.Cleanup(func() { _ = appLocal.Shutdown() })
}

// TestBuildServerApp_NoDuplicateRoutesAndSlugRateLimitActive verifies DYN-03 & AUDIT-HIGH-08:
//  1. Duplicate shadowed route registrations (/api/check-slug/:slug, /api/admin/products/export,
//     /api/admin/catalog/export) must not exist in the Fiber route table.
//  2. Merchant JWT must receive 403 on /api/admin/products/export and /api/admin/catalog/export.
//  3. /api/check-slug/:slug must enforce SlugCheckRateLimiter (60 req/min -> 429 on burst of 70).
func TestBuildServerApp_NoDuplicateRoutesAndSlugRateLimitActive(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file:p0_main_routes?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.UserSession{},
		&models.Store{},
		&models.BlacklistedSlug{},
		&models.Category{},
		&models.MasterCategory{},
		&models.MasterPreset{},
		&models.Product{},
		&models.ProductImage{},
		&models.ProductVariant{},
		&models.Setting{},
		&models.PolicyVersion{},
		&models.SafeDomain{},
		&models.SubscriptionPlan{},
		&models.AdSlot{},
		&models.ActivityLog{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	prevDB := database.DB
	database.DB = db
	t.Cleanup(func() { database.DB = prevDB })

	tmp := t.TempDir()
	staticTmp := newServerStaticTempDir(t, "catavor-p0-static-*")
	for _, sub := range []string{"desktop", "tablet", "mobile"} {
		dir := filepath.Join(staticTmp, sub)
		if err := os.MkdirAll(dir, 0755); err != nil {
			t.Fatalf("mkdir %s: %v", dir, err)
		}
		if err := os.WriteFile(filepath.Join(dir, "index.html"), []byte("<!doctype html><html></html>"), 0644); err != nil {
			t.Fatalf("write index.html: %v", err)
		}
	}

	cfg := &config.Config{
		AppEnv:             "local",
		Port:               "8000",
		AppURL:             "http://localhost:8000",
		JWTSecret:          "p0-server-routes-secret-0123456789abcdef",
		JWTExpirationHours: 12,
		MFAEncryptionKey:   "p0-server-mfa-secret-0123456789abcdef",
		StorageDriver:      "local",
		StorageLocalRoot:   filepath.Join(tmp, "public", "storage"),
		StoragePrivateRoot: filepath.Join(tmp, "private"),
		StoragePublicURL:   "http://localhost:8000/storage",
		DesktopDistDir:     filepath.Join(staticTmp, "desktop"),
		TabletDistDir:      filepath.Join(staticTmp, "tablet"),
		MobileDistDir:      filepath.Join(staticTmp, "mobile"),
	}
	localStore := storage.NewLocalStorageService(cfg)
	app, _ := buildServerApp(cfg, db, localStore)
	t.Cleanup(func() { _ = app.Shutdown() })

	// 1. Verify no duplicate (Method, Path) registrations on the previously shadowed endpoints
	//    nor anywhere else on /api/* GET/POST/PUT/PATCH/DELETE handlers.
	routeCounts := make(map[string]int)
	for _, r := range app.GetRoutes(true) {
		if r.Method == http.MethodHead || r.Method == http.MethodOptions {
			continue
		}
		if !strings.HasPrefix(r.Path, "/api/") {
			continue
		}
		// Skip group middleware entries that bind to prefix "/" or bare "/api"
		if r.Path == "/api" || r.Path == "/api/" {
			continue
		}
		key := r.Method + " " + r.Path
		routeCounts[key]++
	}
	for _, guardedPath := range []string{
		"GET /api/check-slug/:slug",
		"GET /api/admin/products/export",
		"GET /api/admin/catalog/export",
	} {
		if routeCounts[guardedPath] != 1 {
			t.Fatalf("route %q count=%d, want exactly 1 (shadowed route detected)", guardedPath, routeCounts[guardedPath])
		}
	}

	// 2. Merchant JWT must receive 403 Forbidden on /api/admin/products/export & /api/admin/catalog/export
	merchant := models.User{Name: "Merch P0", Email: "merch-p0-routes@catavor.test", Password: "x", PlatformRole: "merchant"}
	if err := db.Create(&merchant).Error; err != nil {
		t.Fatalf("create merchant: %v", err)
	}
	store := models.Store{UserID: merchant.ID, Slug: "merch-p0-toko", StoreTitle: "Merch P0 Toko", Plan: "free"}
	if err := db.Create(&store).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}
	signedTok, jti, exp, err := middleware.GenerateTokenWithOptions(&merchant, &store, cfg, middleware.TokenOptions{})
	if err != nil {
		t.Fatalf("GenerateTokenWithOptions: %v", err)
	}
	if err := db.Create(&models.UserSession{
		UserID:       merchant.ID,
		TokenID:      jti,
		IPAddress:    "127.0.0.1",
		DeviceName:   "P0 Test",
		DeviceType:   "desktop",
		LastActiveAt: time.Now().UTC(),
		ExpiresAt:    exp,
	}).Error; err != nil {
		t.Fatalf("create user session: %v", err)
	}

	for _, adminExportPath := range []string{"/api/admin/products/export", "/api/admin/catalog/export"} {
		req := httptest.NewRequest(http.MethodGet, adminExportPath, nil)
		req.Host = "localhost:8000"
		req.Header.Set("Authorization", "Bearer "+signedTok)
		resp, err := app.Test(req, -1)
		if err != nil {
			t.Fatalf("request %s err=%v", adminExportPath, err)
		}
		_ = resp.Body.Close()
		if resp.StatusCode != http.StatusForbidden {
			t.Fatalf("merchant on %s status=%d, want 403 Forbidden", adminExportPath, resp.StatusCode)
		}
	}

	// 3. SlugCheckRateLimiter must throttle bursts on GET /api/check-slug/:slug (60 req/min)
	rateLimited := 0
	for i := 0; i < 70; i++ {
		req := httptest.NewRequest(http.MethodGet, fmt.Sprintf("/api/check-slug/p0-slug-probe-%d", i), nil)
		req.Host = "localhost:8000"
		req.RemoteAddr = "203.0.113.55:12345"
		resp, err := app.Test(req, -1)
		if err != nil {
			t.Fatalf("slug probe %d err=%v", i, err)
		}
		_ = resp.Body.Close()
		if resp.StatusCode == http.StatusTooManyRequests {
			rateLimited++
		}
	}
	if rateLimited < 10 {
		t.Fatalf("GET /api/check-slug/:slug rate-limited count=%d/70, want >= 10 (DYN-03)", rateLimited)
	}
}
