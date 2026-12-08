package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"catavor-backend/internal/config"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestFrontendStaticAssets_ImmutableCacheControlWhileIndexUncached(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}

	tmpDir := newServerStaticTempDir(t, "cache-headers-*")
	deviceDirs := map[string]string{
		"desktop": filepath.Join(tmpDir, "desktop"),
		"tablet":  filepath.Join(tmpDir, "tablet"),
		"mobile":  filepath.Join(tmpDir, "mobile"),
	}
	for dev, dir := range deviceDirs {
		assetsDir := filepath.Join(dir, "assets")
		if err := os.MkdirAll(assetsDir, 0o755); err != nil {
			t.Fatalf("mkdir %s assets: %v", dev, err)
		}
		if err := os.WriteFile(filepath.Join(dir, "index.html"), []byte("<!doctype html><html><body>"+dev+"</body></html>"), 0o644); err != nil {
			t.Fatalf("write %s index.html: %v", dev, err)
		}
		if err := os.WriteFile(filepath.Join(assetsDir, "index-Ab12Cd34.js"), []byte("console.log('"+dev+"');"), 0o644); err != nil {
			t.Fatalf("write %s asset js: %v", dev, err)
		}
		if err := os.WriteFile(filepath.Join(assetsDir, "index-Ef56Gh78.css"), []byte("body{color:#000}"), 0o644); err != nil {
			t.Fatalf("write %s asset css: %v", dev, err)
		}
	}

	cfg := &config.Config{
		AppEnv:             "production",
		StorageDriver:      "local",
		StorageLocalRoot:   filepath.Join(tmpDir, "storage"),
		StoragePrivateRoot: filepath.Join(tmpDir, "private"),
		StoragePublicURL:   "/storage",
		DesktopDistDir:     deviceDirs["desktop"],
		TabletDistDir:      deviceDirs["tablet"],
		MobileDistDir:      deviceDirs["mobile"],
		JWTSecret:          "unit-test-secret-key-at-least-32-chars!!",
	}

	app, _ := buildServerApp(cfg, db, nil)

	for _, dev := range []string{"desktop", "tablet", "mobile"} {
		for _, assetPath := range []string{
			"/" + dev + "/assets/index-Ab12Cd34.js",
			"/" + dev + "/assets/index-Ef56Gh78.css",
		} {
			resp, err := app.Test(httptest.NewRequest(http.MethodGet, assetPath, nil), 5000)
			if err != nil {
				t.Fatalf("GET %s failed: %v", assetPath, err)
			}
			if resp.StatusCode != http.StatusOK {
				t.Fatalf("GET %s status = %d, want 200", assetPath, resp.StatusCode)
			}
			gotCC := resp.Header.Get("Cache-Control")
			if gotCC != "public, max-age=31536000, immutable" {
				t.Fatalf("GET %s Cache-Control = %q, want %q", assetPath, gotCC, "public, max-age=31536000, immutable")
			}
			_ = resp.Body.Close()
		}

		// Direct index.html must never receive immutable caching
		idxPath := "/" + dev + "/index.html"
		respIdx, err := app.Test(httptest.NewRequest(http.MethodGet, idxPath, nil), 5000)
		if err != nil {
			t.Fatalf("GET %s failed: %v", idxPath, err)
		}
		if strings.Contains(strings.ToLower(respIdx.Header.Get("Cache-Control")), "immutable") {
			t.Fatalf("GET %s must not be immutable, got Cache-Control=%q", idxPath, respIdx.Header.Get("Cache-Control"))
		}
		_ = respIdx.Body.Close()

		// Missing asset must not receive 200 or immutable caching
		missPath := "/" + dev + "/assets/does-not-exist-9999.js"
		respMiss, err := app.Test(httptest.NewRequest(http.MethodGet, missPath, nil), 5000)
		if err != nil {
			t.Fatalf("GET %s failed: %v", missPath, err)
		}
		if respMiss.StatusCode == http.StatusOK {
			t.Fatalf("GET %s returned 200 for missing asset", missPath)
		}
		if strings.Contains(strings.ToLower(respMiss.Header.Get("Cache-Control")), "immutable") {
			t.Fatalf("GET %s missing asset must not be immutable, got Cache-Control=%q", missPath, respMiss.Header.Get("Cache-Control"))
		}
		_ = respMiss.Body.Close()
	}
}
