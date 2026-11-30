package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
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
	desktopDir := filepath.Join(tmp, "public", "desktop")
	tabletDir := filepath.Join(tmp, "public", "tablet")
	mobileDir := filepath.Join(tmp, "public", "mobile")
	localStorageDir := filepath.Join(tmp, "public", "storage")
	privateStorageDir := filepath.Join(tmp, "private")
	for _, d := range []string{desktopDir, tabletDir, mobileDir, localStorageDir, privateStorageDir} {
		if err := os.MkdirAll(d, 0755); err != nil {
			t.Fatalf("mkdir %s: %v", d, err)
		}
	}
	html := []byte("<!doctype html><html><head><title>Catavor</title></head><body><script>window.__TEST=1;</script></body></html>")
	for _, f := range []string{
		filepath.Join(desktopDir, "index.html"),
		filepath.Join(tabletDir, "index.html"),
		filepath.Join(mobileDir, "index.html"),
	} {
		if err := os.WriteFile(f, html, 0644); err != nil {
			t.Fatalf("write %s: %v", f, err)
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
		DesktopDistDir:     desktopDir,
		TabletDistDir:      tabletDir,
		MobileDistDir:      mobileDir,
	}

	localStore := storage.NewLocalStorageService(cfg)
	app, supportH := buildServerApp(cfg, db, localStore)
	if app == nil || supportH == nil {
		t.Fatal("buildServerApp returned nil app or supportHandler")
	}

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

	// Also exercise local static storage branch (StorageDriver="local")
	cfgLocal := *cfg
	cfgLocal.StorageDriver = "local"
	appLocal, _ := buildServerApp(&cfgLocal, db, localStore)
	if appLocal == nil {
		t.Fatal("buildServerApp local driver returned nil")
	}
}
