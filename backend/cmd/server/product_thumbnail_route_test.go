package main

import (
	"bytes"
	"image"
	"image/color"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"catavor-backend/internal/config"
	"catavor-backend/internal/services"
	"catavor-backend/internal/storage"

	"github.com/gen2brain/webp"
	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func makeTestProductWebP(t *testing.T, w, h int) []byte {
	t.Helper()
	src := image.NewNRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			src.SetNRGBA(x, y, color.NRGBA{
				R: uint8((x * 5) % 255),
				G: uint8((y * 7) % 255),
				B: 160,
				A: 255,
			})
		}
	}
	var primaryBuf bytes.Buffer
	if err := webp.Encode(&primaryBuf, src, webp.Options{Quality: 82, Method: 4}); err != nil {
		t.Fatalf("encode primary webp: %v", err)
	}
	return primaryBuf.Bytes()
}

func TestStorageRoute_CloudLazyProductThumbnailBackfillAndMissing404(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}

	tmpDir := t.TempDir()
	distDir := filepath.Join(tmpDir, "dist")
	if err := os.MkdirAll(distDir, 0o755); err != nil {
		t.Fatalf("mkdir dist: %v", err)
	}

	cfg := &config.Config{
		AppEnv:             "production",
		StorageDriver:      "s3",
		StorageLocalRoot:   filepath.Join(tmpDir, "storage"),
		StoragePrivateRoot: filepath.Join(tmpDir, "private"),
		StoragePublicURL:   "/storage",
		DesktopDistDir:     distDir,
		TabletDistDir:      distDir,
		MobileDistDir:      distDir,
		JWTSecret:          "unit-test-secret-key-at-least-32-chars!!",
	}

	primaryKey := "stores/7/products/2026/12/cloud-legacy.webp"
	thumbKey := services.ProductThumbnailKeyFor(primaryKey)
	cloudStrg := &w9MemoryStorage{
		files: map[string]struct {
			body        []byte
			contentType string
		}{
			primaryKey: {
				body:        makeTestProductWebP(t, 1200, 900),
				contentType: "image/webp",
			},
		},
	}

	app, _ := buildServerApp(cfg, db, cloudStrg)

	// 1. First GET to _thumb.webp lazily generates 480x360 WebP, persists to cloud storage, returns 200
	resp, err := app.Test(httptest.NewRequest(http.MethodGet, "/storage/"+thumbKey, nil), 10000)
	if err != nil {
		t.Fatalf("GET cloud lazy thumb failed: %v", err)
	}
	bodyBytes, _ := io.ReadAll(resp.Body)
	_ = resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		t.Fatalf("GET cloud lazy thumb status=%d body=%s, want 200", resp.StatusCode, string(bodyBytes))
	}
	if ct := resp.Header.Get("Content-Type"); ct != "image/webp" {
		t.Fatalf("GET cloud lazy thumb Content-Type=%q, want image/webp", ct)
	}
	decoded, _, err := image.Decode(bytes.NewReader(bodyBytes))
	if err != nil {
		t.Fatalf("decode cloud lazy thumb failed: %v", err)
	}
	if decoded.Bounds().Dx() != 480 || decoded.Bounds().Dy() != 360 {
		t.Fatalf("cloud lazy thumb dims=%dx%d, want 480x360", decoded.Bounds().Dx(), decoded.Bounds().Dy())
	}
	persisted, ok := cloudStrg.files[thumbKey]
	if !ok || !bytes.Equal(persisted.body, bodyBytes) {
		t.Fatalf("expected _thumb.webp persisted back to cloud storage under %q", thumbKey)
	}

	// 2. Second GET hits persisted cloud object directly even if primary were absent
	delete(cloudStrg.files, primaryKey)
	resp2, err := app.Test(httptest.NewRequest(http.MethodGet, "/storage/"+thumbKey, nil), 5000)
	if err != nil {
		t.Fatalf("second GET cloud thumb failed: %v", err)
	}
	body2, _ := io.ReadAll(resp2.Body)
	_ = resp2.Body.Close()
	if resp2.StatusCode != http.StatusOK || !bytes.Equal(body2, bodyBytes) {
		t.Fatalf("second GET cloud thumb status=%d len=%d, want 200 len=%d", resp2.StatusCode, len(body2), len(bodyBytes))
	}

	// 3. Missing primary returns HTTP 404
	resp404, err := app.Test(httptest.NewRequest(http.MethodGet, "/storage/stores/7/products/2026/12/missing_thumb.webp", nil), 5000)
	if err != nil {
		t.Fatalf("GET missing cloud thumb failed: %v", err)
	}
	_ = resp404.Body.Close()
	if resp404.StatusCode != http.StatusNotFound {
		t.Fatalf("GET missing cloud thumb status=%d, want 404", resp404.StatusCode)
	}
}

func TestStorageRoute_LocalLazyProductThumbnailBackfillAndMissing404(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}

	tmpDir := t.TempDir()
	storageRoot := filepath.Join(tmpDir, "storage")
	if err := os.MkdirAll(storageRoot, 0o755); err != nil {
		t.Fatalf("mkdir storage root: %v", err)
	}
	distDir := filepath.Join(tmpDir, "dist")
	if err := os.MkdirAll(distDir, 0o755); err != nil {
		t.Fatalf("mkdir dist: %v", err)
	}

	cfg := &config.Config{
		AppEnv:             "local",
		StorageDriver:      "local",
		StorageLocalRoot:   storageRoot,
		StoragePrivateRoot: filepath.Join(tmpDir, "private"),
		StoragePublicURL:   "/storage",
		DesktopDistDir:     distDir,
		TabletDistDir:      distDir,
		MobileDistDir:      distDir,
		JWTSecret:          "unit-test-secret-key-at-least-32-chars!!",
	}
	localStrg := storage.NewLocalStorageService(cfg)

	primaryKey := "stores/7/products/2026/12/legacy-card.webp"
	thumbKey := services.ProductThumbnailKeyFor(primaryKey)
	primaryBytes := makeTestProductWebP(t, 1200, 900)
	if _, err := localStrg.Upload(t.Context(), primaryKey, bytes.NewReader(primaryBytes), int64(len(primaryBytes)), "image/webp"); err != nil {
		t.Fatalf("upload primary webp: %v", err)
	}

	app, _ := buildServerApp(cfg, db, localStrg)

	// 1. Lazy backfill on first GET returns 200 image/webp (480x360) and writes _thumb.webp to disk
	resp, err := app.Test(httptest.NewRequest(http.MethodGet, "/storage/"+thumbKey, nil), 10000)
	if err != nil {
		t.Fatalf("GET local lazy thumb failed: %v", err)
	}
	bodyBytes, _ := io.ReadAll(resp.Body)
	_ = resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		t.Fatalf("GET local lazy thumb status=%d body=%s, want 200", resp.StatusCode, string(bodyBytes))
	}
	if ct := resp.Header.Get("Content-Type"); ct != "image/webp" {
		t.Fatalf("GET local lazy thumb Content-Type=%q, want image/webp", ct)
	}
	decoded, _, err := image.Decode(bytes.NewReader(bodyBytes))
	if err != nil {
		t.Fatalf("decode local lazy thumb failed: %v", err)
	}
	if decoded.Bounds().Dx() != 480 || decoded.Bounds().Dy() != 360 {
		t.Fatalf("local lazy thumb dims=%dx%d, want 480x360", decoded.Bounds().Dx(), decoded.Bounds().Dy())
	}

	thumbDiskPath := filepath.Join(storageRoot, filepath.FromSlash(thumbKey))
	diskBytes, err := os.ReadFile(thumbDiskPath)
	if err != nil || !bytes.Equal(diskBytes, bodyBytes) {
		t.Fatalf("expected persisted _thumb.webp at %s matching response bytes, err=%v", thumbDiskPath, err)
	}

	// 2. Missing primary returns clean HTTP 404 (never falls through to SPA HTML)
	resp404, err := app.Test(httptest.NewRequest(http.MethodGet, "/storage/stores/7/products/2026/12/does-not-exist_thumb.webp", nil), 5000)
	if err != nil {
		t.Fatalf("GET missing local thumb failed: %v", err)
	}
	_ = resp404.Body.Close()
	if resp404.StatusCode != http.StatusNotFound {
		t.Fatalf("GET missing local thumb status=%d, want 404", resp404.StatusCode)
	}
}
