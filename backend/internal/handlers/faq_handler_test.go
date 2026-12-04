package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	"catavor-backend/internal/database"
	"catavor-backend/internal/models"

	"github.com/alicebob/miniredis/v2"
	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"github.com/redis/go-redis/v9"
	"gorm.io/gorm"
)

func setupFAQTestApp(t *testing.T) (*fiber.App, *gorm.DB) {
	t.Helper()
	dsn := fmt.Sprintf("file:%s?mode=memory&cache=shared", t.Name())
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{})
	if err != nil {
		t.Fatalf("failed to open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.PlatformFAQ{}, &models.ActivityLog{}, &models.Setting{}, &models.User{}); err != nil {
		t.Fatalf("failed to migrate: %v", err)
	}

	database.DB = db
	t.Cleanup(func() {
		if database.DB == db {
			database.DB = nil
		}
	})

	h := NewFAQHandler(db)
	sh := NewSettingHandler(db)
	app := fiber.New()
	superadmin := &models.User{ID: 1, Name: "Admin", Email: "admin@catavor.test", PlatformRole: "superadmin"}
	app.Use(func(c *fiber.Ctx) error {
		c.Locals("user", superadmin)
		c.Locals("user_id", superadmin.ID)
		return c.Next()
	})
	app.Get("/api/faqs", h.GetPublicFAQs)
	app.Get("/api/admin/faqs", h.GetAdminFAQs)
	app.Post("/api/admin/faqs", h.CreateFAQ)
	app.Put("/api/admin/faqs/reorder", h.ReorderFAQs)
	app.Put("/api/admin/faqs/:id", h.UpdateFAQ)
	app.Delete("/api/admin/faqs/:id", h.DeleteFAQ)
	app.Post("/api/admin/faqs/reset-defaults", h.ResetDefaultFAQs)
	app.Get("/api/settings", sh.PublicIndex)
	app.Post("/api/admin/settings", sh.Store)
	return app, db
}

func TestFAQHandlerCRUDReorderResetAndPublicFilter(t *testing.T) {
	app, _ := setupFAQTestApp(t)

	// Create 2 FAQs (1 active, 1 inactive)
	for _, body := range []map[string]interface{}{
		{"question": "Q1?", "answer": "A1", "category": "platform", "is_active": true},
		{"question": "Q2?", "answer": "A2", "category": "biaya", "is_active": false},
	} {
		b, _ := json.Marshal(body)
		req := httptest.NewRequest(http.MethodPost, "/api/admin/faqs", bytes.NewReader(b))
		req.Header.Set("Content-Type", "application/json")
		resp, err := app.Test(req, 10000)
		if err != nil || resp.StatusCode != http.StatusCreated {
			t.Fatalf("create faq failed: err=%v status=%v", err, resp.StatusCode)
		}
	}

	// Public endpoint returns only active FAQs + no-store header
	reqPub := httptest.NewRequest(http.MethodGet, "/api/faqs", nil)
	respPub, err := app.Test(reqPub, 10000)
	if err != nil || respPub.StatusCode != http.StatusOK {
		t.Fatalf("get public faqs failed: err=%v", err)
	}
	if cc := respPub.Header.Get("Cache-Control"); cc == "" {
		t.Fatalf("expected Cache-Control header on public faqs")
	}
	var pubOut struct {
		Success bool                 `json:"success"`
		Data    []models.PlatformFAQ `json:"data"`
	}
	_ = json.NewDecoder(respPub.Body).Decode(&pubOut)
	if len(pubOut.Data) != 1 || pubOut.Data[0].Question != "Q1?" {
		t.Fatalf("expected 1 active public faq Q1?, got %+v", pubOut.Data)
	}

	// Admin endpoint returns both active + inactive
	reqAdm := httptest.NewRequest(http.MethodGet, "/api/admin/faqs", nil)
	respAdm, err := app.Test(reqAdm, 10000)
	if err != nil || respAdm.StatusCode != http.StatusOK {
		t.Fatalf("get admin faqs failed: err=%v", err)
	}
	var admOut struct {
		Success bool                 `json:"success"`
		Data    []models.PlatformFAQ `json:"data"`
	}
	_ = json.NewDecoder(respAdm.Body).Decode(&admOut)
	if len(admOut.Data) != 2 {
		t.Fatalf("expected 2 admin faqs, got %d", len(admOut.Data))
	}

	// Activate FAQ #2 and reorder [#2, #1]
	updBody, _ := json.Marshal(map[string]interface{}{"is_active": true, "question": "Q2 Updated?"})
	reqUpd := httptest.NewRequest(http.MethodPut, fmt.Sprintf("/api/admin/faqs/%d", admOut.Data[1].ID), bytes.NewReader(updBody))
	reqUpd.Header.Set("Content-Type", "application/json")
	if r, err := app.Test(reqUpd, 10000); err != nil || r.StatusCode != http.StatusOK {
		t.Fatalf("update faq failed: err=%v", err)
	}

	reordBody, _ := json.Marshal(map[string]interface{}{"ids": []uint{admOut.Data[1].ID, admOut.Data[0].ID}})
	reqReord := httptest.NewRequest(http.MethodPut, "/api/admin/faqs/reorder", bytes.NewReader(reordBody))
	reqReord.Header.Set("Content-Type", "application/json")
	if r, err := app.Test(reqReord, 10000); err != nil || r.StatusCode != http.StatusOK {
		t.Fatalf("reorder faqs failed: err=%v", err)
	}

	respPub2, _ := app.Test(httptest.NewRequest(http.MethodGet, "/api/faqs", nil), 10000)
	var pubOut2 struct {
		Data []models.PlatformFAQ `json:"data"`
	}
	_ = json.NewDecoder(respPub2.Body).Decode(&pubOut2)
	if len(pubOut2.Data) != 2 || pubOut2.Data[0].Question != "Q2 Updated?" {
		t.Fatalf("expected Q2 Updated? first after reorder, got %+v", pubOut2.Data)
	}

	// Delete #1 and Reset defaults
	if r, err := app.Test(httptest.NewRequest(http.MethodDelete, fmt.Sprintf("/api/admin/faqs/%d", admOut.Data[0].ID), nil), 10000); err != nil || r.StatusCode != http.StatusOK {
		t.Fatalf("delete faq failed: err=%v", err)
	}
	if r, err := app.Test(httptest.NewRequest(http.MethodPost, "/api/admin/faqs/reset-defaults", nil), 10000); err != nil || r.StatusCode != http.StatusOK {
		t.Fatalf("reset faqs failed: err=%v", err)
	}
}

func TestCompanyProfileSettingsRoundTripAndEntitySync(t *testing.T) {
	app, _ := setupFAQTestApp(t)

	payload := map[string]string{
		"store_title":               "NusaKatalog",
		"company_name":              "PT Nusa Katalog Digital",
		"company_address":           "Jl. Jenderal Sudirman Kav. 52, Jakarta Selatan",
		"company_phone":             "(021) 555-0199",
		"company_operational_hours": "Senin - Sabtu, 08:00 - 18:00 WIB",
		"company_website_url":       "https://nusakatalog.example",
		"company_copyright_text":    "© 2026 PT Nusa Katalog Digital. Seluruh Hak Dilindungi.",
		"platform_official_email":   "halo@nusakatalog.example",
	}
	b, _ := json.Marshal(payload)
	req := httptest.NewRequest(http.MethodPost, "/api/admin/settings", bytes.NewReader(b))
	req.Header.Set("Content-Type", "application/json")
	if r, err := app.Test(req, 10000); err != nil || r.StatusCode != http.StatusOK {
		t.Fatalf("save settings failed: err=%v status=%v", err, r.StatusCode)
	}

	resp, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/settings", nil), 10000)
	if err != nil || resp.StatusCode != http.StatusOK {
		t.Fatalf("get public settings failed: err=%v", err)
	}
	var out struct {
		Data map[string]string `json:"data"`
	}
	_ = json.NewDecoder(resp.Body).Decode(&out)
	if out.Data["company_name"] != "PT Nusa Katalog Digital" || out.Data["legal_entity_name"] != "PT Nusa Katalog Digital" {
		t.Fatalf("expected company_name and legal_entity_name aligned, got company_name=%q legal_entity_name=%q", out.Data["company_name"], out.Data["legal_entity_name"])
	}
	if out.Data["company_address"] != "Jl. Jenderal Sudirman Kav. 52, Jakarta Selatan" {
		t.Fatalf("expected saved company_address, got %q", out.Data["company_address"])
	}
	if out.Data["company_copyright_text"] == "" {
		t.Fatalf("expected saved company_copyright_text")
	}
}

func TestPublicFAQsAndSettings_RedisCacheAndInvalidation(t *testing.T) {
	app, _ := setupFAQTestApp(t)

	mr := miniredis.RunT(t)
	rc := redis.NewClient(&redis.Options{Addr: mr.Addr()})
	restore := database.SetRedisClientForTesting(rc, true)
	defer func() {
		restore()
		_ = rc.Close()
	}()

	// Seed 1 FAQ via POST
	b, _ := json.Marshal(map[string]interface{}{"question": "Q Cache?", "answer": "A Cache", "is_active": true})
	cReq := httptest.NewRequest(http.MethodPost, "/api/admin/faqs", bytes.NewReader(b))
	cReq.Header.Set("Content-Type", "application/json")
	if r, err := app.Test(cReq, 10000); err != nil || r.StatusCode != http.StatusCreated {
		t.Fatalf("create faq err=%v status=%v", err, r.StatusCode)
	}

	// FAQs 1st GET -> MISS-REDIS, 2nd GET -> HIT-REDIS
	r1, _ := app.Test(httptest.NewRequest(http.MethodGet, "/api/faqs", nil), 10000)
	if r1.Header.Get("X-Cache") != "MISS-REDIS" {
		t.Fatalf("1st /api/faqs X-Cache = %q, want MISS-REDIS", r1.Header.Get("X-Cache"))
	}
	r2, _ := app.Test(httptest.NewRequest(http.MethodGet, "/api/faqs", nil), 10000)
	if r2.Header.Get("X-Cache") != "HIT-REDIS" {
		t.Fatalf("2nd /api/faqs X-Cache = %q, want HIT-REDIS", r2.Header.Get("X-Cache"))
	}

	// Admin mutation invalidates FAQ cache
	b2, _ := json.Marshal(map[string]interface{}{"question": "Q2 Cache?", "answer": "A2 Cache", "is_active": true})
	cReq2 := httptest.NewRequest(http.MethodPost, "/api/admin/faqs", bytes.NewReader(b2))
	cReq2.Header.Set("Content-Type", "application/json")
	_, _ = app.Test(cReq2, 10000)
	r3, _ := app.Test(httptest.NewRequest(http.MethodGet, "/api/faqs", nil), 10000)
	if r3.Header.Get("X-Cache") != "MISS-REDIS" {
		t.Fatalf("post-mutation /api/faqs X-Cache = %q, want MISS-REDIS", r3.Header.Get("X-Cache"))
	}

	// Public settings 1st GET -> MISS-REDIS, 2nd GET -> HIT-REDIS, admin POST invalidates
	s1, _ := app.Test(httptest.NewRequest(http.MethodGet, "/api/settings", nil), 10000)
	if s1.Header.Get("X-Cache") != "MISS-REDIS" {
		t.Fatalf("1st /api/settings X-Cache = %q, want MISS-REDIS", s1.Header.Get("X-Cache"))
	}
	s2, _ := app.Test(httptest.NewRequest(http.MethodGet, "/api/settings", nil), 10000)
	if s2.Header.Get("X-Cache") != "HIT-REDIS" {
		t.Fatalf("2nd /api/settings X-Cache = %q, want HIT-REDIS", s2.Header.Get("X-Cache"))
	}

	sb, _ := json.Marshal(map[string]string{"store_title": "Catavor Updated"})
	sPost := httptest.NewRequest(http.MethodPost, "/api/admin/settings", bytes.NewReader(sb))
	sPost.Header.Set("Content-Type", "application/json")
	if sr, err := app.Test(sPost, 10000); err != nil || sr.StatusCode != http.StatusOK {
		t.Fatalf("save settings err=%v status=%v", err, sr.StatusCode)
	}
	s3, _ := app.Test(httptest.NewRequest(http.MethodGet, "/api/settings", nil), 10000)
	if s3.Header.Get("X-Cache") != "MISS-REDIS" {
		t.Fatalf("post-mutation /api/settings X-Cache = %q, want MISS-REDIS", s3.Header.Get("X-Cache"))
	}
}
