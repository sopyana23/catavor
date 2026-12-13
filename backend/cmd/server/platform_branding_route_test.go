package main

import (
	"bytes"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"catavor-backend/internal/config"
	"catavor-backend/internal/handlers"
	"catavor-backend/internal/models"
	"catavor-backend/internal/storage"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestServePlatformBrandAsset_FaviconAndLogoPNG(t *testing.T) {
	handlers.InvalidateSPAPlatformBrandingCache()
	t.Cleanup(handlers.InvalidateSPAPlatformBrandingCache)

	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.Setting{}); err != nil {
		t.Fatalf("migrate setting: %v", err)
	}

	cfg := &config.Config{
		AppEnv:             "local",
		StorageLocalRoot:   t.TempDir(),
		StoragePrivateRoot: t.TempDir(),
		StoragePublicURL:   "/storage",
	}
	store := storage.NewLocalStorageService(cfg)

	faviconBytes := []byte("\x89PNG\r\n\x1a\nFAVICON")
	logoBytes := []byte("\x89PNG\r\n\x1a\nPRIMARYLOGO")
	if _, err := store.Upload(t.Context(), "platform/branding/fav-unit.png", bytes.NewReader(faviconBytes), int64(len(faviconBytes)), "image/png"); err != nil {
		t.Fatalf("upload favicon: %v", err)
	}
	if _, err := store.Upload(t.Context(), "platform/branding/logo-unit.png", bytes.NewReader(logoBytes), int64(len(logoBytes)), "image/png"); err != nil {
		t.Fatalf("upload logo: %v", err)
	}

	db.Create(&models.Setting{Key: "platform_favicon_url", Value: "/storage/platform/branding/fav-unit.png"})
	db.Create(&models.Setting{Key: "platform_logo_primary_url", Value: "/storage/platform/branding/logo-unit.png"})

	publicRoot := t.TempDir()
	_ = os.WriteFile(filepath.Join(publicRoot, "favicon.ico"), []byte{}, 0o644) // 0-byte placeholder should be skipped

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Get("/favicon.ico", func(c *fiber.Ctx) error {
		return servePlatformBrandAsset(c, db, cfg, store, publicRoot, true)
	})
	app.Get("/logo.png", func(c *fiber.Ctx) error {
		return servePlatformBrandAsset(c, db, cfg, store, publicRoot, false)
	})

	respFav, err := app.Test(httptest.NewRequest(http.MethodGet, "/favicon.ico", nil), 5000)
	if err != nil {
		t.Fatalf("GET /favicon.ico: %v", err)
	}
	defer respFav.Body.Close()
	gotFav, _ := io.ReadAll(respFav.Body)
	if respFav.StatusCode != http.StatusOK || !bytes.Equal(gotFav, faviconBytes) {
		t.Fatalf("/favicon.ico status=%d body=%q, want %q", respFav.StatusCode, string(gotFav), string(faviconBytes))
	}
	etagFav := respFav.Header.Get("ETag")
	if etagFav == "" {
		t.Fatal("expected ETag header on /favicon.ico")
	}

	// Second hit serves from in-memory cache (HIT-MEM) and validates If-None-Match -> 304
	respFav2, err := app.Test(httptest.NewRequest(http.MethodGet, "/favicon.ico", nil), 5000)
	if err != nil {
		t.Fatalf("2nd GET /favicon.ico: %v", err)
	}
	_ = respFav2.Body.Close()
	if respFav2.Header.Get("X-Cache") != "HIT-MEM" {
		t.Fatalf("expected X-Cache=HIT-MEM on second request, got %q", respFav2.Header.Get("X-Cache"))
	}

	req304 := httptest.NewRequest(http.MethodGet, "/favicon.ico", nil)
	req304.Header.Set("If-None-Match", etagFav)
	resp304, err := app.Test(req304, 5000)
	if err != nil {
		t.Fatalf("304 GET /favicon.ico: %v", err)
	}
	_ = resp304.Body.Close()
	if resp304.StatusCode != http.StatusNotModified {
		t.Fatalf("expected 304 Not Modified on matching ETag, got %d", resp304.StatusCode)
	}

	respLogo, err := app.Test(httptest.NewRequest(http.MethodGet, "/logo.png", nil), 5000)
	if err != nil {
		t.Fatalf("GET /logo.png: %v", err)
	}
	defer respLogo.Body.Close()
	gotLogo, _ := io.ReadAll(respLogo.Body)
	if respLogo.StatusCode != http.StatusOK || !bytes.Equal(gotLogo, logoBytes) {
		t.Fatalf("/logo.png status=%d body=%q, want %q", respLogo.StatusCode, string(gotLogo), string(logoBytes))
	}
}
