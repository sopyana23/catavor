package main

import (
	"bytes"
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/handlers"
	"catavor-backend/internal/models"
	"catavor-backend/internal/services"

	"github.com/alicebob/miniredis/v2"
	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"github.com/redis/go-redis/v9"
	"github.com/rs/zerolog"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

type w9FakeDNSResolver struct {
	cname string
	txt   []string
	addrs []string
	err   error
}

func (f w9FakeDNSResolver) LookupTXT(_ context.Context, _ string) ([]string, error) {
	return f.txt, f.err
}

func (f w9FakeDNSResolver) LookupCNAME(_ context.Context, _ string) (string, error) {
	return f.cname, f.err
}

func (f w9FakeDNSResolver) LookupHost(_ context.Context, _ string) ([]string, error) {
	return f.addrs, f.err
}

type w9MemoryStorage struct {
	files map[string]struct {
		body        []byte
		contentType string
	}
}

func (m *w9MemoryStorage) Upload(_ context.Context, key string, r io.Reader, _ int64, ct string) (string, error) {
	b, err := io.ReadAll(r)
	if err != nil {
		return "", err
	}
	m.files[key] = struct {
		body        []byte
		contentType string
	}{body: b, contentType: ct}
	return "/storage/" + key, nil
}

func (m *w9MemoryStorage) Delete(_ context.Context, key string) error {
	delete(m.files, key)
	return nil
}

func (m *w9MemoryStorage) DeletePrefix(_ context.Context, prefix string) error {
	for k := range m.files {
		if strings.HasPrefix(k, prefix) {
			delete(m.files, k)
		}
	}
	return nil
}

func (m *w9MemoryStorage) GetURL(key string) string { return "/storage/" + key }
func (m *w9MemoryStorage) GetDriverName() string    { return "s3" }

func (m *w9MemoryStorage) Get(_ context.Context, key string) (io.ReadCloser, string, int64, error) {
	entry, ok := m.files[key]
	if !ok {
		return nil, "", 0, os.ErrNotExist
	}
	return io.NopCloser(bytes.NewReader(entry.body)), entry.contentType, int64(len(entry.body)), nil
}

func (m *w9MemoryStorage) GetPresignedURL(_ context.Context, key string, _ time.Duration) (string, error) {
	return "/storage/" + key, nil
}

func TestW9_ConfigureLogger_ConsoleNilWritersAndInvalidLevel(t *testing.T) {
	prevLevel := zerolog.GlobalLevel()
	t.Cleanup(func() { zerolog.SetGlobalLevel(prevLevel) })

	// Local console with explicit buffer + invalid level falls back to InfoLevel
	var consoleBuf bytes.Buffer
	lConsole := configureLogger("local", "not-a-valid-level", "", nil, &consoleBuf)
	if zerolog.GlobalLevel() != zerolog.InfoLevel {
		t.Fatalf("expected InfoLevel fallback, got %v", zerolog.GlobalLevel())
	}
	lConsole.Info().Msg("console-local-line")
	if !strings.Contains(consoleBuf.String(), "console-local-line") {
		t.Fatalf("expected console output, got %q", consoleBuf.String())
	}

	// Production overridden by LOG_FORMAT=console with nil consoleOut defaults to os.Stderr without panicking
	_ = configureLogger("production", "debug", "console", nil, nil)
	if zerolog.GlobalLevel() != zerolog.DebugLevel {
		t.Fatalf("expected DebugLevel, got %v", zerolog.GlobalLevel())
	}

	// Staging JSON mode with nil jsonOut defaults to os.Stdout without panicking
	_ = configureLogger("staging", "info", "", nil, nil)
}

func TestW9_ListenTargetWorkersAndGracefulShutdown(t *testing.T) {
	// 1. resolveListenTarget matrix
	if addr, scheme, tls := resolveListenTarget(nil); addr != "0.0.0.0:8000" || scheme != "http" || tls {
		t.Fatalf("nil cfg = (%q,%q,%v)", addr, scheme, tls)
	}
	if addr, scheme, tls := resolveListenTarget(&config.Config{BindAddr: "127.0.0.1", Port: "9001"}); addr != "127.0.0.1:9001" || scheme != "http" || tls {
		t.Fatalf("custom HTTP = (%q,%q,%v)", addr, scheme, tls)
	}
	if addr, scheme, tls := resolveListenTarget(&config.Config{Port: "8443", TLSCertFile: "/etc/cert.pem", TLSKeyFile: "/etc/key.pem"}); addr != "0.0.0.0:8443" || scheme != "https" || !tls {
		t.Fatalf("TLS cfg = (%q,%q,%v)", addr, scheme, tls)
	}
	if addr, scheme, tls := resolveListenTarget(&config.Config{Port: "8080", TLSCertFile: "/etc/cert.pem"}); addr != "0.0.0.0:8080" || scheme != "http" || tls {
		t.Fatalf("partial TLS must stay HTTP: (%q,%q,%v)", addr, scheme, tls)
	}

	// 2. Worker cycle helpers against in-memory SQLite + error paths
	db, err := gorm.Open(sqlite.Open("file:w9_workers?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if sqlDB, err := db.DB(); err == nil {
		t.Cleanup(func() { _ = sqlDB.Close() })
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Product{},
		&models.ProductImage{},
		&models.SubscriptionPlan{},
		&models.SubscriptionOrder{},
		&models.ActivityLog{},
		&models.Setting{},
		&models.Notification{},
		&models.AdCampaign{},
		&models.AdDailyMetric{},
		&models.StoreDailyAnalytics{},
		&models.StoreDailyTrafficSource{},
		&models.StoreDailyAudienceMetric{},
		&models.RecentVisitorEvent{},
		&models.SearchAnalytics{},
		&models.SupportTicket{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	cfg := &config.Config{
		AppEnv:                  "local",
		CustomDomainCNAMETarget: "domains.catavor.com",
	}

	// Subscription lifecycle cycle: success on live DB, error on closed DB
	if err := runSubscriptionLifecycleCycle(db, "boot"); err != nil {
		t.Fatalf("runSubscriptionLifecycleCycle live DB err=%v", err)
	}
	closedDB, _ := gorm.Open(sqlite.Open("file:w9_closed?mode=memory"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if sdb, err := closedDB.DB(); err == nil {
		_ = sdb.Close()
	}
	if err := runSubscriptionLifecycleCycle(closedDB, "periodic"); err == nil {
		t.Fatal("expected error from runSubscriptionLifecycleCycle on closed DB")
	}

	// Item retention cycle: error on nil DB + non-zero stats logging on seeded soft-deletable rejected item
	if err := runItemRetentionCycle(nil, cfg, "boot"); err == nil {
		t.Fatal("expected error from runItemRetentionCycle(nil)")
	}
	owner := models.User{Name: "Owner W9", Email: "owner-w9@catavor.test", Password: "x", PlatformRole: "merchant"}
	if err := db.Create(&owner).Error; err != nil {
		t.Fatal(err)
	}
	oldCheck := time.Now().UTC().Add(-15 * time.Hour)
	domainHost := "shop.w9.example.com"
	store := models.Store{
		UserID:                        owner.ID,
		Slug:                          "toko-w9-reverify",
		StoreTitle:                    "Toko W9",
		Plan:                          "pro_business",
		CustomDomain:                  &domainHost,
		CustomDomainStatus:            "active",
		CustomDomainVerifiedAt:        &oldCheck,
		CustomDomainLastCheckedAt:     &oldCheck,
		CustomDomainVerificationToken: strings.Repeat("v", 12),
		DormancyStatus:                "active",
	}
	if err := db.Create(&store).Error; err != nil {
		t.Fatal(err)
	}
	h25Ago := time.Now().UTC().AddDate(0, 0, -25)
	moderatedProd := models.Product{
		StoreID:          store.ID,
		Name:             "NeedsFix Item W9",
		ModerationStatus: "needs_fix",
		ModeratedAt:      &h25Ago,
	}
	if err := db.Create(&moderatedProd).Error; err != nil {
		t.Fatal(err)
	}
	if err := runItemRetentionCycle(db, cfg, "boot"); err != nil {
		t.Fatalf("runItemRetentionCycle err=%v", err)
	}

	// Custom domain reverify cycle: closed DB error + healthy CNAME check (stats.Checked > 0) + resolver error
	if err := runCustomDomainReverifyCycle(nil, closedDB, cfg, nil, "boot"); err == nil {
		t.Fatal("expected error from runCustomDomainReverifyCycle(closedDB)")
	}
	if err := runCustomDomainReverifyCycle(context.Background(), db, cfg, w9FakeDNSResolver{cname: "domains.catavor.com."}, "boot"); err != nil {
		t.Fatalf("runCustomDomainReverifyCycle healthy err=%v", err)
	}
	// Reset last check time and run with failing resolver to cover warning/warned stats too
	db.Model(&store).Update("custom_domain_last_checked_at", &oldCheck)
	if err := runCustomDomainReverifyCycle(context.Background(), db, cfg, w9FakeDNSResolver{err: errors.New("nxdomain")}, "periodic"); err != nil {
		t.Fatalf("runCustomDomainReverifyCycle nxdomain err=%v", err)
	}

	// 3. gracefulShutdownServer: verify worker cancel + telemetry stop + Redis close order
	mr := miniredis.RunT(t)
	rdb := redis.NewClient(&redis.Options{Addr: mr.Addr()})
	restoreRedis := database.SetRedisClientForTesting(rdb, true)
	t.Cleanup(restoreRedis)

	workerCtx, workerCancel := context.WithCancel(context.Background())
	services.InitStoreTelemetryService(db)
	services.InitSearchTelemetryService(db)

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	pool, err := db.DB()
	if err != nil || pool.Ping() != nil {
		t.Fatal("expected an available database pool before shutdown")
	}
	gracefulShutdownServer(app, workerCancel, db)
	if err := pool.Ping(); err == nil {
		t.Fatal("database pool still accepts connections after shutdown")
	}
	if workerCtx.Err() == nil {
		t.Fatal("expected workerCtx cancelled during gracefulShutdownServer")
	}
	if database.IsRedisAvailable() {
		t.Fatal("expected Redis closed during gracefulShutdownServer")
	}

	// Nil app and nil cancel must also execute safely
	gracefulShutdownServer(nil, nil, db)
}

func TestW9_CloudStorageRoute_LocalFallbackActiveDocsQRISAndBrandAssets(t *testing.T) {
	prevAppCfg := config.AppConfig
	prevDB := database.DB
	handlers.InvalidateSPAPlatformBrandingCache()
	t.Cleanup(func() {
		config.AppConfig = prevAppCfg
		database.DB = prevDB
		handlers.InvalidateSPAPlatformBrandingCache()
	})

	db, err := gorm.Open(sqlite.Open("file:w9_cloud_route?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if sqlDB, err := db.DB(); err == nil {
		t.Cleanup(func() { _ = sqlDB.Close() })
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
	database.DB = db

	// Use single-process static temp root (NEVER t.TempDir() for c.SendFile / app.Static on Windows)
	staticBase := newServerStaticTempDir(t, "w9-cloud-")
	publicRoot := filepath.Join(staticBase, "public")
	localStorageRoot := filepath.Join(publicRoot, "storage")
	privateRoot := filepath.Join(staticBase, "private")
	desktopDir := filepath.Join(staticBase, "desktop")
	tabletDir := filepath.Join(staticBase, "tablet")
	mobileDir := filepath.Join(staticBase, "mobile")

	for _, d := range []string{
		filepath.Join(localStorageRoot, "fallback"),
		filepath.Join(publicRoot, "img"),
		filepath.Join(publicRoot, "assets"),
		privateRoot,
		desktopDir,
		tabletDir,
		mobileDir,
	} {
		if err := os.MkdirAll(d, 0755); err != nil {
			t.Fatalf("mkdir %s: %v", d, err)
		}
	}
	for _, d := range []string{desktopDir, tabletDir, mobileDir} {
		if err := os.WriteFile(filepath.Join(d, "index.html"), []byte("<!doctype html><html></html>"), 0644); err != nil {
			t.Fatal(err)
		}
	}
	// Seed /img and /assets so static candidate mounts execute
	_ = os.WriteFile(filepath.Join(publicRoot, "img", "default.png"), []byte("PNG"), 0644)
	_ = os.WriteFile(filepath.Join(publicRoot, "assets", "style.css"), []byte("body{}"), 0644)

	// Seed local fallback files for .jpg, .png, .webp, and .svg active document
	_ = os.WriteFile(filepath.Join(localStorageRoot, "fallback", "photo.jpg"), []byte("JPGDATA"), 0644)
	_ = os.WriteFile(filepath.Join(localStorageRoot, "fallback", "icon.png"), []byte("PNGDATA"), 0644)
	_ = os.WriteFile(filepath.Join(localStorageRoot, "fallback", "pic.webp"), []byte("WEBPDATA"), 0644)
	_ = os.WriteFile(filepath.Join(localStorageRoot, "fallback", "doc.svg"), []byte("<svg></svg>"), 0644)

	cfg := &config.Config{
		AppEnv:             "local",
		Port:               "8000",
		AppURL:             "http://localhost:8000",
		JWTSecret:          "w9-server-cloud-secret-0123456789abcdef",
		JWTExpirationHours: 12,
		MFAEncryptionKey:   "w9-server-mfa-secret-0123456789abcdef",
		StorageDriver:      "r2",
		StorageLocalRoot:   localStorageRoot,
		StoragePrivateRoot: privateRoot,
		StoragePublicURL:   "http://localhost:8000/storage",
		DesktopDistDir:     desktopDir,
		TabletDistDir:      tabletDir,
		MobileDistDir:      mobileDir,
	}
	config.AppConfig = cfg

	memStore := &w9MemoryStorage{
		files: map[string]struct {
			body        []byte
			contentType string
		}{
			"stores/1/banner.png":               {body: []byte("CLOUDPNG"), contentType: "image/png"},
			"platform/payments/qris/qris.png":   {body: []byte("QRISPNG"), contentType: "image/png"},
			"stores/1/vector.svg":               {body: []byte("<svg/>"), contentType: "image/svg+xml"},
			"platform/branding/brand-no-ct.png": {body: []byte("BRANDPNG"), contentType: ""},
		},
	}

	app, _ := buildServerApp(cfg, db, memStore)
	t.Cleanup(func() { _ = app.Shutdown() })

	doReq := func(a *fiber.App, path string) (*http.Response, []byte) {
		t.Helper()
		req := httptest.NewRequest(http.MethodGet, path, nil)
		req.Host = "localhost:8000"
		resp, err := a.Test(req, -1)
		if err != nil {
			t.Fatalf("GET %s: %v", path, err)
		}
		body, _ := io.ReadAll(resp.Body)
		_ = resp.Body.Close()
		return resp, body
	}

	// 1. Cloud hits: regular PNG, QRIS without/with ?v=, active SVG document
	if resp, body := doReq(app, "/storage/stores/1/banner.png"); resp.StatusCode != 200 || string(body) != "CLOUDPNG" || resp.Header.Get("Cache-Control") != "public, max-age=2592000, immutable" {
		t.Fatalf("cloud PNG: status=%d cc=%q body=%q", resp.StatusCode, resp.Header.Get("Cache-Control"), string(body))
	}
	if resp, _ := doReq(app, "/storage/platform/payments/qris/qris.png"); resp.StatusCode != 200 || resp.Header.Get("Cache-Control") != "public, max-age=300, must-revalidate" {
		t.Fatalf("cloud QRIS unversioned: status=%d cc=%q", resp.StatusCode, resp.Header.Get("Cache-Control"))
	}
	if resp, _ := doReq(app, "/storage/platform/payments/qris/qris.png?v=2"); resp.StatusCode != 200 || resp.Header.Get("Cache-Control") != "public, max-age=2592000, immutable" {
		t.Fatalf("cloud QRIS versioned: status=%d cc=%q", resp.StatusCode, resp.Header.Get("Cache-Control"))
	}
	if resp, _ := doReq(app, "/storage/stores/1/vector.svg"); resp.StatusCode != 200 || !strings.Contains(resp.Header.Get("Content-Disposition"), "attachment") {
		t.Fatalf("cloud SVG active doc: status=%d cd=%q", resp.StatusCode, resp.Header.Get("Content-Disposition"))
	}

	// 2. Cloud miss -> local disk fallback (.jpg, .png, .webp, .svg) + missing 404 + empty/colon key 404
	for _, tc := range []struct {
		path   string
		wantCT string
		wantCC string
	}{
		{"/storage/fallback/photo.jpg", "image/jpeg", "public, max-age=86400"},
		{"/storage/fallback/icon.png?v=5", "image/png", "public, max-age=2592000, immutable"},
		{"/storage/fallback/pic.webp", "image/webp", "public, max-age=86400"},
	} {
		resp, _ := doReq(app, tc.path)
		if resp.StatusCode != 200 || resp.Header.Get("Content-Type") != tc.wantCT || resp.Header.Get("Cache-Control") != tc.wantCC {
			t.Fatalf("fallback %s: status=%d ct=%q cc=%q", tc.path, resp.StatusCode, resp.Header.Get("Content-Type"), resp.Header.Get("Cache-Control"))
		}
	}
	if resp, _ := doReq(app, "/storage/fallback/doc.svg"); resp.StatusCode != 200 || !strings.Contains(resp.Header.Get("Content-Disposition"), "attachment") {
		t.Fatalf("fallback SVG active doc: status=%d cd=%q", resp.StatusCode, resp.Header.Get("Content-Disposition"))
	}
	if resp, _ := doReq(app, "/storage/fallback/not-there.png"); resp.StatusCode != 404 {
		t.Fatalf("missing fallback expected 404, got %d", resp.StatusCode)
	}
	if resp, _ := doReq(app, "/storage/"); resp.StatusCode != 404 {
		t.Fatalf("empty storage key expected 404, got %d", resp.StatusCode)
	}
	if resp, _ := doReq(app, "/storage/C:evil.png"); resp.StatusCode != 404 {
		t.Fatalf("colon storage key expected 404, got %d", resp.StatusCode)
	}

	// 3. /img and /assets mounts serve seeded files cleanly
	if resp, body := doReq(app, "/img/default.png"); resp.StatusCode != 200 || string(body) != "PNG" {
		t.Fatalf("/img/default.png: status=%d body=%q", resp.StatusCode, string(body))
	}
	if resp, body := doReq(app, "/assets/style.css"); resp.StatusCode != 200 || string(body) != "body{}" {
		t.Fatalf("/assets/style.css: status=%d body=%q", resp.StatusCode, string(body))
	}

	// 4. servePlatformBrandAsset: disk candidate fallbacks (.ico & .png), favicon fallback with empty ct, and 404 when nothing exists
	// First: seed publicRoot/favicon.ico and desktopDir/logo.png
	_ = os.WriteFile(filepath.Join(publicRoot, "favicon.ico"), []byte("ICODATA"), 0644)
	_ = os.WriteFile(filepath.Join(desktopDir, "logo.png"), []byte("DISKLOGO"), 0644)

	if resp, body := doReq(app, "/favicon.ico"); resp.StatusCode != 200 || resp.Header.Get("Content-Type") != "image/x-icon" || string(body) != "ICODATA" {
		t.Fatalf("/favicon.ico disk fallback: status=%d ct=%q body=%q", resp.StatusCode, resp.Header.Get("Content-Type"), string(body))
	}
	if resp, body := doReq(app, "/logo.png"); resp.StatusCode != 200 || resp.Header.Get("Content-Type") != "image/png" || string(body) != "DISKLOGO" {
		t.Fatalf("/logo.png disk fallback: status=%d ct=%q body=%q", resp.StatusCode, resp.Header.Get("Content-Type"), string(body))
	}

	// Seed only platform_favicon_url pointing to storage entry with empty Content-Type -> /logo.png falls back to faviconURL and defaults ct="image/png"
	handlers.InvalidateSPAPlatformBrandingCache()
	db.Create(&models.Setting{Key: "platform_favicon_url", Value: "/storage/platform/branding/brand-no-ct.png"})
	if resp, body := doReq(app, "/logo.png"); resp.StatusCode != 200 || resp.Header.Get("Content-Type") != "image/png" || string(body) != "BRANDPNG" {
		t.Fatalf("/logo.png storage empty-ct fallback: status=%d ct=%q body=%q", resp.StatusCode, resp.Header.Get("Content-Type"), string(body))
	}

	// Direct isolated servePlatformBrandAsset 404 with nil cfg and empty temp root (no files on disk; run from isolated dir so relative ./public candidates don't hit repo files)
	handlers.InvalidateSPAPlatformBrandingCache()
	db.Where("1 = 1").Delete(&models.Setting{})
	emptyDir := t.TempDir()
	origWD, _ := os.Getwd()
	if err := os.Chdir(emptyDir); err == nil {
		t.Cleanup(func() { _ = os.Chdir(origWD) })
		app404 := fiber.New(fiber.Config{DisableStartupMessage: true})
		app404.Get("/brand404", func(c *fiber.Ctx) error {
			return servePlatformBrandAsset(c, db, nil, nil, emptyDir, false)
		})
		if resp, _ := doReq(app404, "/brand404"); resp.StatusCode != 404 {
			t.Fatalf("expected 404 when no brand assets exist, got %d", resp.StatusCode)
		}
		_ = os.Chdir(origWD)
	}

	// 5. buildServerApp nil cfg & nil storageService guard (must not panic)
	appNilCfg, supH := buildServerApp(nil, db, nil)
	if appNilCfg == nil || supH == nil {
		t.Fatal("buildServerApp(nil, db, nil) returned nil")
	}
	t.Cleanup(func() { _ = appNilCfg.Shutdown() })

	// Cloud driver with nil storageService falls through to local disk fallback cleanly
	appNilStorage, _ := buildServerApp(cfg, db, nil)
	t.Cleanup(func() { _ = appNilStorage.Shutdown() })
	if resp, _ := doReq(appNilStorage, "/storage/fallback/photo.jpg"); resp.StatusCode != 200 {
		t.Fatalf("nil storageService fallback expected 200, got %d", resp.StatusCode)
	}
}
