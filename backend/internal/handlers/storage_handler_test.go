package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/jpeg"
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

// TestPDFUploadGating_N47 menguji bahwa dokumen PDF hanya diizinkan untuk category=support,
// dan ditolak dengan HTTP 415 untuk category produk maupun billing.
func TestPDFUploadGating_N47(t *testing.T) {
	db := newTestDB(t)
	cfg := &config.Config{
		AppEnv:             "local",
		StorageLocalRoot:   t.TempDir(),
		StoragePrivateRoot: t.TempDir(),
		StoragePublicURL:   "http://localhost:8000/storage",
	}

	localStorage := storage.NewLocalStorageService(cfg)
	h := NewStorageHandler(cfg, localStorage, db)

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	// Mock middleware to inject user and store context
	app.Use(func(c *fiber.Ctx) error {
		u := &models.User{Name: "Uji User", Email: "user@test.local"}
		u.ID = 1
		s := &models.Store{UserID: 1, Slug: "toko-uji"}
		s.ID = 1
		c.Locals("user", u)
		c.Locals("store", s)
		return c.Next()
	})
	app.Post("/upload", h.Upload)

	makePDFRequest := func(category string) *http.Response {
		body := &bytes.Buffer{}
		writer := multipart.NewWriter(body)
		part, err := writer.CreateFormFile("file", "test-doc.pdf")
		if err != nil {
			t.Fatalf("CreateFormFile: %v", err)
		}
		// Valid PDF magic header
		_, _ = part.Write([]byte("%PDF-1.7\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"))
		_ = writer.Close()

		req := httptest.NewRequest("POST", "/upload?category="+category, body)
		req.Header.Set("Content-Type", writer.FormDataContentType())

		resp, err := app.Test(req, 5000)
		if err != nil {
			t.Fatalf("app.Test error: %v", err)
		}
		return resp
	}

	// 1. PDF pada kategori products wajib ditolak 415
	respProd := makePDFRequest("products")
	defer respProd.Body.Close()
	if respProd.StatusCode != fiber.StatusUnsupportedMediaType {
		t.Fatalf("Upload PDF category=products: status %d, want 415", respProd.StatusCode)
	}

	// 2. PDF pada kategori billing wajib ditolak 415
	respBilling := makePDFRequest("billing")
	defer respBilling.Body.Close()
	if respBilling.StatusCode != fiber.StatusUnsupportedMediaType {
		t.Fatalf("Upload PDF category=billing: status %d, want 415", respBilling.StatusCode)
	}

	// 3. PDF pada kategori support wajib diterima 200 dan menghasilkan storage_key di namespace private/
	respSupport := makePDFRequest("support")
	defer respSupport.Body.Close()
	if respSupport.StatusCode != fiber.StatusOK {
		t.Fatalf("Upload PDF category=support: status %d, want 200", respSupport.StatusCode)
	}

	var resData struct {
		Success    bool   `json:"success"`
		StorageKey string `json:"storage_key"`
		Key        string `json:"key"`
		URL        string `json:"url"`
	}
	bodyBytes, err := io.ReadAll(respSupport.Body)
	if err != nil {
		t.Fatalf("ReadAll body: %v", err)
	}
	if err := json.Unmarshal(bodyBytes, &resData); err != nil {
		t.Fatalf("Unmarshal response: %v", err)
	}
	if !resData.Success {
		t.Fatalf("Upload PDF category=support tidak success: %s", string(bodyBytes))
	}
	if !strings.HasPrefix(resData.StorageKey, "private/") {
		t.Fatalf("storage_key PDF support tidak berawalan private/: got %q", resData.StorageKey)
	}
}

func TestDeleteFileOwnershipTraversalAndCleanup(t *testing.T) {
	db := newTestDB(t)
	localRoot := t.TempDir()
	privateRoot := t.TempDir()
	cfg := &config.Config{
		AppEnv:             "local",
		StorageLocalRoot:   localRoot,
		StoragePrivateRoot: privateRoot,
		StoragePublicURL:   "http://localhost:8000/storage",
	}

	prevCfg := config.AppConfig
	config.AppConfig = cfg
	t.Cleanup(func() { config.AppConfig = prevCfg })

	localStorage := storage.NewLocalStorageService(cfg)
	h := NewStorageHandler(cfg, localStorage, db)

	merchant := models.User{Name: "Merchant", Email: "m-del@test.local", PlatformRole: "merchant"}
	if err := db.Create(&merchant).Error; err != nil {
		t.Fatal(err)
	}
	store := models.Store{UserID: merchant.ID, Slug: "toko-del", StoreTitle: "Toko Del"}
	if err := db.Create(&store).Error; err != nil {
		t.Fatal(err)
	}
	staffUser := models.User{Name: "Content", Email: "c-del@test.local", PlatformRole: "content"}
	if err := db.Create(&staffUser).Error; err != nil {
		t.Fatal(err)
	}

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Use(func(c *fiber.Ctx) error {
		switch c.Get("X-Actor") {
		case "merchant":
			c.Locals("user", &merchant)
			c.Locals("store", &store)
		case "no-store":
			c.Locals("user", &merchant)
		case "staff-no-perm":
			c.Locals("user", &staffUser)
		}
		return c.Next()
	})
	app.Delete("/storage", h.DeleteFile)

	doDel := func(actor, key string) int {
		body := `{"key":"` + key + `"}`
		if key == "" {
			body = `{}`
		}
		req := httptest.NewRequest("DELETE", "/storage", strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		if actor != "" {
			req.Header.Set("X-Actor", actor)
		}
		resp, err := app.Test(req, -1)
		if err != nil {
			t.Fatalf("app.Test: %v", err)
		}
		_ = resp.Body.Close()
		return resp.StatusCode
	}

	if code := doDel("merchant", ""); code != 400 {
		t.Errorf("empty key code=%d, want 400", code)
	}
	if code := doDel("no-store", "stores/1/a.webp"); code != 403 {
		t.Errorf("no-store code=%d, want 403", code)
	}
	if code := doDel("merchant", "private/stores/1/support/doc.pdf"); code != 403 {
		t.Errorf("merchant delete private key code=%d, want 403", code)
	}
	if code := doDel("merchant", "stores/1/billing/proof.webp"); code != 403 {
		t.Errorf("merchant delete billing proof code=%d, want 403", code)
	}
	if code := doDel("merchant", "stores/999/other.webp"); code != 403 {
		t.Errorf("cross-tenant store delete code=%d, want 403", code)
	}
	if code := doDel("merchant", "stores/1/../../999/escape.webp"); code != 403 {
		t.Errorf("path traversal delete code=%d, want 403", code)
	}
	if code := doDel("staff-no-perm", "platform/hero.webp"); code != 403 {
		t.Errorf("unauthorized staff platform asset delete code=%d, want 403", code)
	}

	// Valid own store file deletion via HTTP DELETE /storage.
	storeKey := fmt.Sprintf("stores/%d/item.webp", store.ID)
	payload := []byte("webpdata")
	if _, err := localStorage.Upload(t.Context(), storeKey, bytes.NewReader(payload), int64(len(payload)), "image/webp"); err != nil {
		t.Fatalf("seed file via storage: %v", err)
	}
	if code := doDel("merchant", storeKey); code != 200 {
		t.Fatalf("valid merchant DeleteFile code=%d, want 200", code)
	}
	if _, err := os.Stat(filepath.Join(localRoot, storeKey)); !os.IsNotExist(err) {
		t.Errorf("expected %q removed from storage after DeleteFile, stat err=%v", storeKey, err)
	}
}

func TestImageUploadAutoConvertsToWebP(t *testing.T) {
	db := newTestDB(t)
	localRoot := t.TempDir()
	privateRoot := t.TempDir()
	cfg := &config.Config{
		AppEnv:             "local",
		StorageLocalRoot:   localRoot,
		StoragePrivateRoot: privateRoot,
		StoragePublicURL:   "http://localhost:8000/storage",
	}

	localStorage := storage.NewLocalStorageService(cfg)
	h := NewStorageHandler(cfg, localStorage, db)

	merchant := models.User{Name: "Merchant WebP", Email: "webp@test.local", PlatformRole: "merchant"}
	if err := db.Create(&merchant).Error; err != nil {
		t.Fatal(err)
	}
	store := models.Store{UserID: merchant.ID, Slug: "toko-webp", StoreTitle: "Toko WebP"}
	if err := db.Create(&store).Error; err != nil {
		t.Fatal(err)
	}

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Use(func(c *fiber.Ctx) error {
		c.Locals("user", &merchant)
		c.Locals("store", &store)
		return c.Next()
	})
	app.Post("/upload", h.Upload)

	uploadImg := func(query, filename string, raw []byte) (string, string, string) {
		body := &bytes.Buffer{}
		writer := multipart.NewWriter(body)
		part, err := writer.CreateFormFile("image", filename)
		if err != nil {
			t.Fatalf("CreateFormFile: %v", err)
		}
		_, _ = part.Write(raw)
		_ = writer.Close()

		req := httptest.NewRequest(http.MethodPost, "/upload?"+query, body)
		req.Header.Set("Content-Type", writer.FormDataContentType())
		resp, err := app.Test(req, 15000)
		if err != nil {
			t.Fatalf("app.Test %s: %v", filename, err)
		}
		defer resp.Body.Close()
		respBytes, _ := io.ReadAll(resp.Body)
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("upload %s status=%d body=%s", filename, resp.StatusCode, string(respBytes))
		}
		var out struct {
			Success  bool   `json:"success"`
			Key      string `json:"key"`
			URL      string `json:"url"`
			FileType string `json:"file_type"`
		}
		if err := json.Unmarshal(respBytes, &out); err != nil || !out.Success {
			t.Fatalf("decode upload %s resp=%s err=%v", filename, string(respBytes), err)
		}
		return out.Key, out.URL, out.FileType
	}

	// 1. JPEG photo -> automatically converted to .webp
	jpgImg := image.NewRGBA(image.Rect(0, 0, 120, 80))
	for y := 0; y < 80; y++ {
		for x := 0; x < 120; x++ {
			jpgImg.Set(x, y, color.RGBA{R: 180, G: 90, B: 45, A: 255})
		}
	}
	var jpgBuf bytes.Buffer
	if err := jpeg.Encode(&jpgBuf, jpgImg, &jpeg.Options{Quality: 90}); err != nil {
		t.Fatal(err)
	}
	key1, url1, ft1 := uploadImg("category=branding", "photo.jpg", jpgBuf.Bytes())
	if !strings.HasSuffix(key1, ".webp") || !strings.HasSuffix(url1, ".webp") || ft1 != "image/webp" {
		t.Fatalf("JPEG upload not converted to webp: key=%q url=%q type=%q", key1, url1, ft1)
	}
	disk1, err := os.ReadFile(filepath.Join(localRoot, key1))
	if err != nil || !bytes.HasPrefix(disk1, []byte("RIFF")) || !bytes.Contains(disk1[:16], []byte("WEBP")) {
		t.Fatalf("saved JPEG->WebP missing RIFF/WEBP header: err=%v len=%d", err, len(disk1))
	}

	// 2. Transparent PNG logo -> lossless WebP preserving alpha transparency
	alphaImg := image.NewNRGBA(image.Rect(0, 0, 64, 64))
	alphaImg.SetNRGBA(10, 10, color.NRGBA{R: 37, G: 99, B: 235, A: 120})
	var alphaBuf bytes.Buffer
	if err := png.Encode(&alphaBuf, alphaImg); err != nil {
		t.Fatal(err)
	}
	key2, _, ft2 := uploadImg("category=branding", "logo.png", alphaBuf.Bytes())
	if !strings.HasSuffix(key2, ".webp") || ft2 != "image/webp" {
		t.Fatalf("PNG logo upload not converted to webp: key=%q type=%q", key2, ft2)
	}
	disk2, err := os.ReadFile(filepath.Join(localRoot, key2))
	if err != nil {
		t.Fatalf("read saved logo webp: %v", err)
	}
	decodedLogo, decodedFmt, err := image.Decode(bytes.NewReader(disk2))
	if err != nil || decodedFmt != "webp" {
		t.Fatalf("decode saved logo webp failed: fmt=%q err=%v", decodedFmt, err)
	}
	_, _, _, gotA := decodedLogo.At(10, 10).RGBA()
	if gotA == 0 || gotA == 0xffff {
		t.Fatalf("expected semi-transparent alpha preserved in lossless WebP, got A=%d", gotA)
	}

	// 3. Oversized opaque PNG store_cover -> resized within 1600x640 AND converted to WebP
	coverImg := image.NewRGBA(image.Rect(0, 0, 2400, 1200))
	for y := 0; y < 1200; y += 20 {
		for x := 0; x < 2400; x += 20 {
			coverImg.Set(x, y, color.RGBA{R: 30, G: 41, B: 59, A: 255})
		}
	}
	var coverBuf bytes.Buffer
	if err := png.Encode(&coverBuf, coverImg); err != nil {
		t.Fatal(err)
	}
	key3, _, ft3 := uploadImg("category=branding&variant=store_cover", "hero-cover.png", coverBuf.Bytes())
	if !strings.HasSuffix(key3, ".webp") || ft3 != "image/webp" {
		t.Fatalf("store_cover upload not converted to webp: key=%q type=%q", key3, ft3)
	}
	disk3, err := os.ReadFile(filepath.Join(localRoot, key3))
	if err != nil {
		t.Fatalf("read saved cover webp: %v", err)
	}
	cfg3, fmt3, err := image.DecodeConfig(bytes.NewReader(disk3))
	if err != nil || fmt3 != "webp" {
		t.Fatalf("decode cover webp config failed: fmt=%q err=%v", fmt3, err)
	}
	if cfg3.Width > 1600 || cfg3.Height > 640 {
		t.Fatalf("cover webp exceeds 1600x640 bounds: got %dx%d", cfg3.Width, cfg3.Height)
	}

	// 4. Oversized square store_logo -> resized within 224x224 AND converted to WebP
	logoBig := image.NewRGBA(image.Rect(0, 0, 1024, 1024))
	for y := 0; y < 1024; y += 16 {
		for x := 0; x < 1024; x += 16 {
			logoBig.Set(x, y, color.RGBA{R: 37, G: 99, B: 235, A: 255})
		}
	}
	var logoBigBuf bytes.Buffer
	if err := png.Encode(&logoBigBuf, logoBig); err != nil {
		t.Fatal(err)
	}
	key4, _, ft4 := uploadImg("category=branding&variant=store_logo", "store-avatar.png", logoBigBuf.Bytes())
	if !strings.HasSuffix(key4, ".webp") || ft4 != "image/webp" {
		t.Fatalf("store_logo upload not converted to webp: key=%q type=%q", key4, ft4)
	}
	disk4, err := os.ReadFile(filepath.Join(localRoot, key4))
	if err != nil {
		t.Fatalf("read saved store_logo webp: %v", err)
	}
	cfg4, fmt4, err := image.DecodeConfig(bytes.NewReader(disk4))
	if err != nil || fmt4 != "webp" {
		t.Fatalf("decode store_logo webp config failed: fmt=%q err=%v", fmt4, err)
	}
	if cfg4.Width > 224 || cfg4.Height > 224 {
		t.Fatalf("store_logo webp exceeds 224x224 bounds: got %dx%d", cfg4.Width, cfg4.Height)
	}
}
