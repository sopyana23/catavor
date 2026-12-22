package handlers

import (
	"bytes"
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/storage"

	"github.com/gofiber/fiber/v2"
)

func buildRGBAWatermarkPNG(w, h int) []byte {
	img := image.NewNRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			if x >= w/4 && x < 3*w/4 && y >= h/4 && y < 3*h/4 {
				img.SetNRGBA(x, y, color.NRGBA{R: 15, G: 23, B: 42, A: 200})
			} else {
				img.SetNRGBA(x, y, color.NRGBA{R: 0, G: 0, B: 0, A: 0})
			}
		}
	}
	var buf bytes.Buffer
	_ = png.Encode(&buf, img)
	return buf.Bytes()
}

func TestPlatformBrandingUpload_PreservesPNGAlphaAndVariants(t *testing.T) {
	db := newTestDB(t)
	_ = db.AutoMigrate(&models.Setting{})

	cfg := &config.Config{
		AppEnv:             "local",
		StorageLocalRoot:   t.TempDir(),
		StoragePrivateRoot: t.TempDir(),
		StoragePublicURL:   "http://localhost:8000/storage",
	}
	localStorage := storage.NewLocalStorageService(cfg)
	h := NewStorageHandler(cfg, localStorage, db)

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Use(func(c *fiber.Ctx) error {
		// Platform staff without an owned store can still upload platform_branding.
		u := &models.User{Name: "Super Admin", Email: "root@catavor.com", PlatformRole: "superadmin"}
		u.ID = 99
		c.Locals("user", u)
		c.Locals("platform_role", "superadmin")
		return c.Next()
	})
	app.Post("/upload", h.Upload)

	runUpload := func(variant string, w, hPx int) (string, image.Image) {
		rawPNG := buildRGBAWatermarkPNG(w, hPx)
		body := &bytes.Buffer{}
		writer := multipart.NewWriter(body)
		part, err := writer.CreateFormFile("image", "logo.png")
		if err != nil {
			t.Fatalf("CreateFormFile: %v", err)
		}
		_, _ = part.Write(rawPNG)
		_ = writer.Close()

		req := httptest.NewRequest(http.MethodPost, "/upload?category=platform_branding&variant="+variant, body)
		req.Header.Set("Content-Type", writer.FormDataContentType())
		resp, err := app.Test(req, 5000)
		if err != nil {
			t.Fatalf("app.Test(%s, 10000): %v", variant, err)
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			raw, _ := io.ReadAll(resp.Body)
			t.Fatalf("upload %s status=%d body=%s", variant, resp.StatusCode, string(raw))
		}
		var out struct {
			Success bool   `json:"success"`
			Key     string `json:"key"`
			URL     string `json:"url"`
		}
		if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
			t.Fatalf("decode response: %v", err)
		}
		wantExt, wantCT := ".webp", "image/webp"
		if variant == "favicon" || variant == "email" {
			wantExt, wantCT = ".png", "image/png"
		}
		if !out.Success || !strings.HasSuffix(out.Key, wantExt) {
			t.Fatalf("expected %s output for %s, got %+v", wantExt, variant, out)
		}
		rc, ct, _, err := localStorage.Get(t.Context(), out.Key)
		if err != nil {
			t.Fatalf("localStorage.Get(%s): %v", out.Key, err)
		}
		defer rc.Close()
		if ct != wantCT {
			t.Fatalf("content type=%s, want %s", ct, wantCT)
		}
		decoded, _, err := image.Decode(rc)
		if err != nil {
			t.Fatalf("decode saved image: %v", err)
		}
		return out.URL, decoded
	}

	_, favImg := runUpload("favicon", 640, 640)
	if favImg.Bounds().Dx() > 256 || favImg.Bounds().Dy() > 256 {
		t.Fatalf("favicon bounds=%v exceeded 256x256", favImg.Bounds())
	}
	_, _, _, cornerAlpha := favImg.At(0, 0).RGBA()
	if cornerAlpha != 0 {
		t.Fatalf("expected transparent PNG corner alpha=0, got %d", cornerAlpha)
	}

	_, emailImg := runUpload("email", 1200, 480)
	if emailImg.Bounds().Dx() > 600 || emailImg.Bounds().Dy() > 240 {
		t.Fatalf("email logo bounds=%v exceeded 600x240", emailImg.Bounds())
	}
	_, _, _, emailCornerAlpha := emailImg.At(0, 0).RGBA()
	if emailCornerAlpha != 0 {
		t.Fatalf("expected transparent PNG corner alpha=0 for email logo, got %d", emailCornerAlpha)
	}

	for _, tc := range []struct {
		variant string
		inW     int
		inH     int
		maxW    int
		maxH    int
	}{
		{variant: "landing_desktop", inW: 1600, inH: 800, maxW: 1024, maxH: 512},
		{variant: "landing_tablet", inW: 1200, inH: 600, maxW: 768, maxH: 384},
		{variant: "landing_mobile", inW: 800, inH: 400, maxW: 512, maxH: 256},
	} {
		_, variantImg := runUpload(tc.variant, tc.inW, tc.inH)
		if variantImg.Bounds().Dx() > tc.maxW || variantImg.Bounds().Dy() > tc.maxH {
			t.Fatalf("%s logo bounds=%v exceeded %dx%d", tc.variant, variantImg.Bounds(), tc.maxW, tc.maxH)
		}
		_, _, _, cornerA := variantImg.At(0, 0).RGBA()
		if cornerA != 0 {
			t.Fatalf("expected transparent PNG corner alpha=0 for %s logo, got %d", tc.variant, cornerA)
		}
	}
}

func TestPlatformBrandingSettings_AllowlistAndMultiSlotOrphanProtection(t *testing.T) {
	app, db, _ := setupPolicyTestApp(t)
	_ = db.AutoMigrate(&models.ActivityLog{})
	localRoot := t.TempDir()
	cfg := &config.Config{
		AppEnv:             "local",
		StorageLocalRoot:   localRoot,
		StoragePrivateRoot: t.TempDir(),
		StoragePublicURL:   "/storage",
	}
	localStore := storage.NewLocalStorageService(cfg)
	h := NewSettingHandler(db, localStore)

	app.Get("/api/settings", h.PublicIndex)
	app.Post("/api/admin/settings", func(c *fiber.Ctx) error {
		u := &models.User{Name: "Super Admin", Email: "root@catavor.com", PlatformRole: "superadmin"}
		u.ID = 1
		c.Locals("user", u)
		c.Locals("platform_role", "superadmin")
		return c.Next()
	}, h.Store)

	// Seed shared file under platform/branding/shared.png referenced by BOTH primary and favicon initially.
	assetKey := "platform/branding/shared.png"
	rawSeed := buildRGBAWatermarkPNG(64, 64)
	if _, err := localStore.Upload(t.Context(), assetKey, bytes.NewReader(rawSeed), int64(len(rawSeed)), "image/png"); err != nil {
		t.Fatalf("seed storage upload: %v", err)
	}
	assetDiskPath := filepath.Join(localRoot, filepath.FromSlash(assetKey))

	payload1 := map[string]string{
		"platform_logo_primary_url": "/storage/platform/branding/shared.png",
		"platform_favicon_url":      "/storage/platform/branding/shared.png",
		"platform_logo_dark_url":    "javascript:alert(1)",
	}
	raw1, _ := json.Marshal(payload1)
	req1 := httptest.NewRequest(http.MethodPost, "/api/admin/settings", bytes.NewReader(raw1))
	req1.Header.Set("Content-Type", "application/json")
	resp1, err := app.Test(req1, 5000)
	if err != nil {
		t.Fatalf("POST settings #1: %v", err)
	}
	_ = resp1.Body.Close()
	if resp1.StatusCode != http.StatusBadRequest {
		t.Fatalf("expected 400 for javascript: logo url, got %d", resp1.StatusCode)
	}

	payloadValid := map[string]string{
		"platform_logo_primary_url":         "/storage/platform/branding/shared.png",
		"platform_favicon_url":              "/storage/platform/branding/shared.png",
		"platform_logo_dark_url":            "/storage/platform/branding/shared.png",
		"platform_logo_landing_desktop_url": "/storage/platform/branding/shared.png",
		"platform_logo_landing_tablet_url":  "/storage/platform/branding/shared.png",
		"platform_logo_landing_mobile_url":  "/storage/platform/branding/shared.png",
	}
	rawValid, _ := json.Marshal(payloadValid)
	reqSave := httptest.NewRequest(http.MethodPost, "/api/admin/settings", bytes.NewReader(rawValid))
	reqSave.Header.Set("Content-Type", "application/json")
	respSave, err := app.Test(reqSave, 5000)
	if err != nil {
		t.Fatalf("POST settings valid: %v", err)
	}
	_ = respSave.Body.Close()
	if respSave.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 on valid branding save, got %d", respSave.StatusCode)
	}

	// Verify GET /api/settings returns platform branding keys & google_client_id fallback publicly
	t.Setenv("GOOGLE_CLIENT_ID", "580067295416-test.apps.googleusercontent.com")
	respPub, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/settings", nil), 5000)
	if err != nil {
		t.Fatalf("GET /api/settings: %v", err)
	}
	defer respPub.Body.Close()
	var pubJSON struct {
		Success bool              `json:"success"`
		Data    map[string]string `json:"data"`
	}
	if err := json.NewDecoder(respPub.Body).Decode(&pubJSON); err != nil {
		t.Fatalf("decode public settings: %v", err)
	}
	if pubJSON.Data["platform_logo_primary_url"] != "/storage/platform/branding/shared.png" ||
		pubJSON.Data["platform_logo_landing_desktop_url"] != "/storage/platform/branding/shared.png" ||
		pubJSON.Data["platform_logo_landing_tablet_url"] != "/storage/platform/branding/shared.png" ||
		pubJSON.Data["platform_logo_landing_mobile_url"] != "/storage/platform/branding/shared.png" {
		t.Fatalf("public landing/primary logos mismatch: %+v", pubJSON.Data)
	}
	if pubJSON.Data["google_client_id"] != "580067295416-test.apps.googleusercontent.com" {
		t.Fatalf("public google_client_id mismatch: %q", pubJSON.Data["google_client_id"])
	}

	// Clear ONLY dark_url and desktop/tablet landing -> physical file MUST survive because primary_url, favicon_url & landing_mobile still use it.
	rawClearOne, _ := json.Marshal(map[string]string{
		"platform_logo_dark_url":            "",
		"platform_logo_landing_desktop_url": "",
		"platform_logo_landing_tablet_url":  "",
	})
	reqClearOne := httptest.NewRequest(http.MethodPost, "/api/admin/settings", bytes.NewReader(rawClearOne))
	reqClearOne.Header.Set("Content-Type", "application/json")
	respClearOne, _ := app.Test(reqClearOne, 5000)
	_ = respClearOne.Body.Close()
	if _, statErr := os.Stat(assetDiskPath); statErr != nil {
		t.Fatalf("shared branding file was prematurely deleted while still referenced: %v", statErr)
	}

	// Clear ALL remaining slots referencing shared.png -> orphan file cleanup SHOULD delete it from disk.
	_ = db
	rawClearAll, _ := json.Marshal(map[string]string{
		"platform_logo_primary_url":        "",
		"platform_favicon_url":             "",
		"platform_logo_landing_mobile_url": "",
	})
	reqClearAll := httptest.NewRequest(http.MethodPost, "/api/admin/settings", bytes.NewReader(rawClearAll))
	reqClearAll.Header.Set("Content-Type", "application/json")
	respClearAll, _ := app.Test(reqClearAll, 5000)
	_ = respClearAll.Body.Close()
	if _, statErr := os.Stat(assetDiskPath); !os.IsNotExist(statErr) {
		t.Fatalf("expected unreferenced orphan branding file to be deleted, statErr=%v", statErr)
	}
}

func TestServeSPA_InjectsDynamicPlatformFaviconAndOG(t *testing.T) {
	db := newTestDB(t)
	_ = db.AutoMigrate(&models.Setting{})
	InvalidateSPAPlatformBrandingCache()
	t.Cleanup(InvalidateSPAPlatformBrandingCache)

	tmpRoot := t.TempDir()
	desktopDir := filepath.Join(tmpRoot, "public", "desktop")
	if err := os.MkdirAll(desktopDir, 0o755); err != nil {
		t.Fatalf("mkdir desktop: %v", err)
	}
	baseHTML := `<!doctype html><html><head>
<title>Catavor</title>
<link rel="icon" type="image/png" href="/logo.png" />
</head><body><div id="root"></div></body></html>`
	if err := os.WriteFile(filepath.Join(desktopDir, "index.html"), []byte(baseHTML), 0o644); err != nil {
		t.Fatalf("write index.html: %v", err)
	}

	db.Create(&models.Setting{Key: "platform_favicon_url", Value: "/storage/platform/branding/fav-v2.png"})
	db.Create(&models.Setting{Key: "platform_logo_primary_url", Value: "/storage/platform/branding/logo-v2.png"})

	origWD, _ := os.Getwd()
	if err := os.Chdir(tmpRoot); err != nil {
		t.Fatalf("chdir: %v", err)
	}
	t.Cleanup(func() { _ = os.Chdir(origWD) })

	cfg := &config.Config{
		AppURL:         "https://catavor.com",
		DesktopDistDir: desktopDir,
	}
	spa := NewSPAHandler(cfg, db)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Get("/*", spa.ServeSPA)

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.Host = "catavor.com"
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)")
	resp, err := app.Test(req, 5000)
	if err != nil {
		t.Fatalf("ServeSPA error: %v", err)
	}
	defer resp.Body.Close()
	bodyBytes, _ := io.ReadAll(resp.Body)
	body := string(bodyBytes)

	if !strings.Contains(body, `href="/storage/platform/branding/fav-v2.png"`) {
		t.Fatalf("expected dynamic favicon href in SPA html, got:\n%s", body)
	}
	if !strings.Contains(body, `rel="apple-touch-icon" href="/storage/platform/branding/fav-v2.png"`) {
		t.Fatalf("expected apple-touch-icon injection in SPA html, got:\n%s", body)
	}
	if !strings.Contains(body, `property="og:image" content="https://catavor.com/storage/platform/branding/fav-v2.png"`) {
		t.Fatalf("expected dynamic non-store og:image injection in SPA html, got:\n%s", body)
	}
}

func TestPlatformLinkPreviewFollowsBranding(t *testing.T) {
	db := newTestDB(t)
	if err := db.AutoMigrate(&models.Setting{}); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(InvalidateSPAPlatformBrandingCache)
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "index.html"), []byte("<html><head><title>Catavor</title></head><body></body></html>"), 0644); err != nil {
		t.Fatal(err)
	}
	app := fiber.New()
	app.Get("/*", NewSPAHandler(&config.Config{AppURL: "https://catavor.com", DesktopDistDir: dir}, db).ServeSPA)
	for _, tc := range []struct{ key, image string }{
		{"", "/desktop/logo.png?v=41be5d43"},
		{"platform_logo_primary_url", "/storage/platform/branding/primary.png"},
		{"platform_favicon_url", "/storage/platform/branding/icon.png"},
		{"platform_favicon_url", "/storage/platform/branding/replacement.png"},
	} {
		if tc.key != "" {
			if err := db.Where("key = ?", tc.key).Assign(models.Setting{Value: tc.image}).FirstOrCreate(&models.Setting{Key: tc.key}).Error; err != nil {
				t.Fatal(err)
			}
		}
		InvalidateSPAPlatformBrandingCache()
		req := httptest.NewRequest(http.MethodGet, "/", nil)
		req.Host = "catavor.com"
		req.Header.Set("User-Agent", "facebookexternalhit/1.1")
		resp, err := app.Test(req, 5000)
		if err != nil {
			t.Fatal(err)
		}
		body, err := io.ReadAll(resp.Body)
		resp.Body.Close()
		if err != nil || resp.StatusCode != http.StatusOK {
			t.Fatalf("status=%d, error=%v", resp.StatusCode, err)
		}
		for _, tag := range []string{"og:image", "twitter:image"} {
			want := tag + `" content="https://catavor.com` + tc.image + `"`
			if !strings.Contains(string(body), want) || strings.Count(string(body), tag+`"`) != 1 {
				t.Fatalf("setting %q expected %q, got %s", tc.key, want, body)
			}
		}
	}
}

func TestExtractPlatformStorageKey_StripsQueryFragmentAndTraversal(t *testing.T) {
	cases := []struct {
		raw  string
		want string
	}{
		{"https://catavor.com/storage/platform/branding/2026/12/a.png?v=123#top", "platform/branding/2026/12/a.png"},
		{"/storage/platform/payments/qris/2026/12/q.png?t=99", "platform/payments/qris/2026/12/q.png"},
		{"https://catavor.com/storage/stores/5/products/a.png", ""},
		{"/storage/platform/branding/../../etc/passwd", ""},
		{"", ""},
	}
	for _, tc := range cases {
		if got := extractPlatformStorageKey(tc.raw); got != tc.want {
			t.Fatalf("extractPlatformStorageKey(%q) = %q, want %q", tc.raw, got, tc.want)
		}
	}
}
