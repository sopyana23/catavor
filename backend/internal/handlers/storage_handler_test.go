package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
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
