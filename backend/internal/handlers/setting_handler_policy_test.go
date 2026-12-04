package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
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

func setupPolicyTestApp(t *testing.T) (*fiber.App, *gorm.DB, *SettingHandler) {
	db, err := gorm.Open(sqlite.Open("file::memory:?cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("failed to open sqlite: %v", err)
	}

	_ = db.AutoMigrate(
		&models.User{},
		&models.Setting{},
		&models.PolicyVersion{},
		&models.PolicyAuditLog{},
		&models.UserPolicyAgreement{},
	)

	h := NewSettingHandler(db)

	app := fiber.New(fiber.Config{
		DisableStartupMessage: true,
	})

	return app, db, h
}

func TestSettingHandler_PoliciesLazyHydrationAndAliases(t *testing.T) {
	app, _, h := setupPolicyTestApp(t)

	app.Get("/api/policies", h.GetPolicies)

	req := httptest.NewRequest("GET", "/api/policies", nil)
	resp, err := app.Test(req, 5000)
	if err != nil {
		t.Fatalf("request failed: %v", err)
	}
	if resp.StatusCode != fiber.StatusOK {
		t.Fatalf("expected 200, got %d", resp.StatusCode)
	}

	var res struct {
		Success bool                            `json:"success"`
		Data    map[string]models.PolicyVersion `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&res); err != nil {
		t.Fatalf("failed to decode response: %v", err)
	}

	if !res.Success {
		t.Fatalf("expected success true")
	}

	// Verify all 6 pillars exist + acceptable_use alias
	expectedKeys := []string{"terms", "prohibited", "privacy", "moderation", "transactions", "subscription", "acceptable_use"}
	for _, k := range expectedKeys {
		p, exists := res.Data[k]
		if !exists {
			t.Errorf("expected policy key '%s' to exist in policies response", k)
			continue
		}
		if p.Title == "" {
			t.Errorf("expected non-empty title for '%s'", k)
		}
		if len(p.Content) == 0 {
			t.Errorf("expected non-empty markdown content for '%s'", k)
		}
		if len(p.Sections) == 0 {
			t.Errorf("expected non-empty structured sections for '%s'", k)
		}
	}
}

func TestSettingHandler_UpdatePolicyAndAuditLog(t *testing.T) {
	app, db, h := setupPolicyTestApp(t)

	adminUser := &models.User{
		ID:           99,
		Email:        "legal.admin@catavor.com",
		PlatformRole: "superadmin",
	}
	db.Create(adminUser)

	// Protected route with user injection
	app.Post("/api/admin/settings/policies", func(c *fiber.Ctx) error {
		c.Locals("user", adminUser)
		return h.UpdatePolicy(c)
	})

	secData := database.PolicySectionData{
		Category: "Ketentuan Khusus",
		Badge:    "Edisi Khusus",
		Summary:  "Ringkasan pembaruan klausul transaksi.",
		Articles: []database.PolicyArticle{
			{
				Number:  "Pasal 1",
				Heading: "Klausul Tambahan Kepatuhan",
				Content: "Seluruh pengelola wajib mematuhi aturan baru.",
				Highlights: []string{
					"Poin kepatuhan 1",
					"Poin kepatuhan 2",
				},
			},
		},
	}
	secBytes, _ := json.Marshal(secData)

	updatePayload := map[string]interface{}{
		"type":                "terms",
		"title":               "Syarat & Ketentuan Layanan Versi 2.5",
		"version":             "v2.5",
		"sections":            json.RawMessage(secBytes),
		"summary_of_changes":  "Penambahan klausul kepatuhan edisi 2.5",
		"change_type":         "minor",
		"requires_acceptance": true,
	}
	bodyBytes, _ := json.Marshal(updatePayload)

	req := httptest.NewRequest("POST", "/api/admin/settings/policies", bytes.NewReader(bodyBytes))
	req.Header.Set("Content-Type", "application/json")

	resp, err := app.Test(req, 5000)
	if err != nil {
		t.Fatalf("request failed: %v", err)
	}
	if resp.StatusCode != fiber.StatusOK {
		t.Fatalf("expected 200, got %d", resp.StatusCode)
	}

	// Verify DB record
	var activeTerms models.PolicyVersion
	if err := db.Where("type = ? AND is_active = true", "terms").First(&activeTerms).Error; err != nil {
		t.Fatalf("failed to query active terms: %v", err)
	}
	if activeTerms.Version != "v2.5" {
		t.Errorf("expected version v2.5, got %s", activeTerms.Version)
	}
	// Verify auto-synthesized markdown content
	if len(activeTerms.Content) == 0 || !bytes.Contains([]byte(activeTerms.Content), []byte("Klausul Tambahan Kepatuhan")) {
		t.Errorf("expected auto-synthesized markdown content containing article heading, got: %s", activeTerms.Content)
	}

	// Verify SOC 2 audit log
	var auditLog models.PolicyAuditLog
	if err := db.Where("policy_type = ? AND action = ?", "terms", "update").Order("id desc").First(&auditLog).Error; err != nil {
		t.Fatalf("failed to query audit log: %v", err)
	}
	if auditLog.NewVersion != "v2.5" {
		t.Errorf("expected audit log new version v2.5, got %s", auditLog.NewVersion)
	}
	if auditLog.AdminEmail != "legal.admin@catavor.com" {
		t.Errorf("expected admin email legal.admin@catavor.com, got %s", auditLog.AdminEmail)
	}
}

func TestSettingHandler_ResetDefaultPolicies(t *testing.T) {
	app, db, h := setupPolicyTestApp(t)

	adminUser := &models.User{
		ID:           99,
		Email:        "superadmin@catavor.com",
		PlatformRole: "superadmin",
	}
	db.Create(adminUser)

	app.Post("/api/admin/settings/policies/reset-defaults", func(c *fiber.Ctx) error {
		c.Locals("user", adminUser)
		return h.ResetDefaultPolicies(c)
	})

	resetPayload := map[string]interface{}{
		"type": "all",
	}
	bodyBytes, _ := json.Marshal(resetPayload)

	req := httptest.NewRequest("POST", "/api/admin/settings/policies/reset-defaults", bytes.NewReader(bodyBytes))
	req.Header.Set("Content-Type", "application/json")

	resp, err := app.Test(req, 5000)
	if err != nil {
		t.Fatalf("request failed: %v", err)
	}
	if resp.StatusCode != fiber.StatusOK {
		t.Fatalf("expected 200, got %d", resp.StatusCode)
	}

	var auditCount int64
	db.Model(&models.PolicyAuditLog{}).Where("action = ?", "reset_defaults").Count(&auditCount)
	if auditCount == 0 {
		t.Errorf("expected audit log recorded for reset_defaults")
	}
}

func TestSettingHandler_PublicLegalSettingsFallbacks(t *testing.T) {
	app, _, h := setupPolicyTestApp(t)

	app.Get("/api/settings/public", h.PublicIndex)

	req := httptest.NewRequest("GET", "/api/settings/public", nil)
	resp, err := app.Test(req, 5000)
	if err != nil {
		t.Fatalf("request failed: %v", err)
	}
	if resp.StatusCode != fiber.StatusOK {
		t.Fatalf("expected 200, got %d", resp.StatusCode)
	}

	var res struct {
		Success bool              `json:"success"`
		Data    map[string]string `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&res); err != nil {
		t.Fatalf("failed to decode response: %v", err)
	}

	if res.Data["legal_entity_name"] != "PT Catavor Media Digital" {
		t.Errorf("expected fallback legal_entity_name 'PT Catavor Media Digital', got '%s'", res.Data["legal_entity_name"])
	}
	if res.Data["legal_jurisdiction"] != "Hukum Republik Indonesia" {
		t.Errorf("expected fallback legal_jurisdiction 'Hukum Republik Indonesia', got '%s'", res.Data["legal_jurisdiction"])
	}
	if len(res.Data["legal_warning_banner"]) == 0 {
		t.Errorf("expected non-empty legal_warning_banner")
	}
}

func TestSettingHandler_LegalWarningBannerDecodesLegacyAmpersand(t *testing.T) {
	app, db, h := setupPolicyTestApp(t)
	db.Where("key = ?", "legal_warning_banner").Delete(&models.Setting{})

	adminUser := &models.User{
		ID:           199,
		Email:        "superadmin-legal@catavor.com",
		PlatformRole: "superadmin",
	}
	_ = db.Where("id = ?", adminUser.ID).FirstOrCreate(adminUser).Error

	if err := db.Create(&models.Setting{
		Key:   "legal_warning_banner",
		Value: "Tunduk pada Syarat &amp; Ketentuan serta Kebijakan Privasi resmi Catavor.",
	}).Error; err != nil {
		t.Fatalf("failed to seed setting: %v", err)
	}

	app.Get("/api/settings", h.PublicIndex)
	app.Post("/api/admin/settings", func(c *fiber.Ctx) error {
		c.Locals("user", adminUser)
		return h.Store(c)
	})

	// 1. Existing DB row with legacy &amp; must be served decoded as plain '&'
	req := httptest.NewRequest("GET", "/api/settings", nil)
	resp, err := app.Test(req, 5000)
	if err != nil {
		t.Fatalf("GET /api/settings failed: %v", err)
	}
	var pub struct {
		Data map[string]string `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&pub); err != nil {
		t.Fatalf("decode GET /api/settings failed: %v", err)
	}
	gotBanner := pub.Data["legal_warning_banner"]
	if strings.Contains(gotBanner, "&amp;") || !strings.Contains(gotBanner, "Syarat & Ketentuan") {
		t.Fatalf("expected plain ampersand without &amp;, got: %q", gotBanner)
	}

	// 2. Saving a new banner containing '&' must persist plain '&', not '&amp;'
	body := `{"legal_warning_banner":"Patuhi Syarat & Ketentuan Catavor"}`
	saveReq := httptest.NewRequest("POST", "/api/admin/settings", strings.NewReader(body))
	saveReq.Header.Set("Content-Type", "application/json")
	saveResp, err := app.Test(saveReq, 5000)
	if err != nil || saveResp.StatusCode != fiber.StatusOK {
		t.Fatalf("POST /api/admin/settings failed: status=%v err=%v", saveResp.StatusCode, err)
	}
	var saved models.Setting
	if err := db.Where("key = ?", "legal_warning_banner").First(&saved).Error; err != nil {
		t.Fatalf("query saved setting failed: %v", err)
	}
	if strings.Contains(saved.Value, "&amp;") || saved.Value != "Patuhi Syarat & Ketentuan Catavor" {
		t.Fatalf("expected unescaped persisted value 'Patuhi Syarat & Ketentuan Catavor', got %q", saved.Value)
	}
}

type rekberDeleteSpyStorage struct {
	deletedCh chan string
}

func (s *rekberDeleteSpyStorage) Upload(context.Context, string, io.Reader, int64, string) (string, error) {
	return "", nil
}

func (s *rekberDeleteSpyStorage) Delete(_ context.Context, key string) error {
	s.deletedCh <- key
	return nil
}

func (s *rekberDeleteSpyStorage) DeletePrefix(context.Context, string) error { return nil }
func (s *rekberDeleteSpyStorage) GetURL(key string) string                   { return "/storage/" + key }
func (s *rekberDeleteSpyStorage) GetDriverName() string                      { return "local" }
func (s *rekberDeleteSpyStorage) Get(context.Context, string) (io.ReadCloser, string, int64, error) {
	return io.NopCloser(strings.NewReader("")), "application/octet-stream", 0, nil
}
func (s *rekberDeleteSpyStorage) GetPresignedURL(context.Context, string, time.Duration) (string, error) {
	return "", nil
}

var _ storage.StorageService = (*rekberDeleteSpyStorage)(nil)

func TestSettingHandler_RekberResetAgreementsAndMonetization(t *testing.T) {
	if got := extractPlatformStorageKey(""); got != "" {
		t.Fatalf("extractPlatformStorageKey(\"\")=%q, want empty", got)
	}
	if got := extractPlatformStorageKey("https://cdn.example/uploads/avatar.png"); got != "" {
		t.Fatalf("extractPlatformStorageKey non-platform=%q, want empty", got)
	}
	if got := extractPlatformStorageKey("https://cdn.example/storage/platform/partners/logo.png"); got != "platform/partners/logo.png" {
		t.Fatalf("extractPlatformStorageKey platform=%q, want platform/partners/logo.png", got)
	}

	for _, tc := range []struct {
		raw     string
		want    string
		wantErr bool
	}{
		{"true", "1", false},
		{"1", "1", false},
		{"FALSE", "0", false},
		{"", "0", false},
		{"maybe", "", true},
	} {
		got, err := normalizeBoolSettingValue(tc.raw)
		if (err != nil) != tc.wantErr || got != tc.want {
			t.Fatalf("normalizeBoolSettingValue(%q)=(%q,%v), want (%q,err=%v)", tc.raw, got, err, tc.want, tc.wantErr)
		}
	}

	// Nil DB guards
	nilH := NewSettingHandler(nil)
	nilApp := fiber.New()
	nilApp.Post("/rekber/reset", nilH.ResetRekberDefaults)
	nilApp.Post("/agreements", nilH.RecordAgreement)
	nilApp.Get("/monetization", nilH.GetMonetizationSettings)
	nilApp.Post("/monetization", nilH.StoreMonetization)
	for _, route := range []struct {
		method string
		path   string
	}{
		{http.MethodPost, "/rekber/reset"},
		{http.MethodPost, "/agreements"},
		{http.MethodGet, "/monetization"},
		{http.MethodPost, "/monetization"},
	} {
		resp, err := nilApp.Test(httptest.NewRequest(route.method, route.path, nil), 10000)
		if err != nil {
			t.Fatalf("%s %s err=%v", route.method, route.path, err)
		}
		_ = resp.Body.Close()
		if resp.StatusCode != http.StatusServiceUnavailable {
			t.Fatalf("nil DB %s %s status=%d, want 503", route.method, route.path, resp.StatusCode)
		}
	}

	db, err := gorm.Open(sqlite.Open("file::memory:?cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.User{}, &models.Setting{}, &models.ActivityLog{}, &models.UserPolicyAgreement{}, &models.PolicyVersion{}, &models.PolicyAuditLog{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	spy := &rekberDeleteSpyStorage{deletedCh: make(chan string, 1)}
	h := NewSettingHandler(db, spy)

	staff := models.User{Name: "Root", Email: "root-wave12@catavor.test", Password: "x", PlatformRole: "superadmin"}
	merchant := models.User{Name: "Toko", Email: "merchant-wave12@catavor.test", Password: "x", PlatformRole: "merchant"}
	if err := db.Create(&staff).Error; err != nil {
		t.Fatalf("create staff: %v", err)
	}
	if err := db.Create(&merchant).Error; err != nil {
		t.Fatalf("create merchant: %v", err)
	}

	if err := db.Create(&models.Setting{Key: "rekber_enabled", Value: "1"}).Error; err != nil {
		t.Fatalf("seed rekber_enabled: %v", err)
	}
	if err := db.Create(&models.Setting{Key: "rekber_logo_url", Value: "https://cdn.example/storage/platform/partners/rekber.png"}).Error; err != nil {
		t.Fatalf("seed rekber_logo_url: %v", err)
	}

	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		switch c.Get("X-Actor") {
		case "merchant":
			c.Locals("user", &merchant)
		case "staff-id":
			c.Locals("user_id", staff.ID)
		case "staff":
			c.Locals("user", &staff)
		}
		return c.Next()
	})
	app.Post("/rekber/reset", h.ResetRekberDefaults)
	app.Post("/agreements", h.RecordAgreement)
	app.Get("/monetization", h.GetMonetizationSettings)

	// 1. ResetRekberDefaults auth guards: 401 -> 403 -> 200 (resolved via user_id)
	r401, _ := app.Test(httptest.NewRequest(http.MethodPost, "/rekber/reset", nil), 10000)
	_ = r401.Body.Close()
	if r401.StatusCode != http.StatusUnauthorized {
		t.Fatalf("ResetRekberDefaults anon=%d, want 401", r401.StatusCode)
	}

	req403 := httptest.NewRequest(http.MethodPost, "/rekber/reset", nil)
	req403.Header.Set("X-Actor", "merchant")
	r403, _ := app.Test(req403, 10000)
	_ = r403.Body.Close()
	if r403.StatusCode != http.StatusForbidden {
		t.Fatalf("ResetRekberDefaults merchant=%d, want 403", r403.StatusCode)
	}

	reqReset := httptest.NewRequest(http.MethodPost, "/rekber/reset", nil)
	reqReset.Header.Set("X-Actor", "staff-id")
	rReset, err := app.Test(reqReset, 10000)
	if err != nil {
		t.Fatalf("ResetRekberDefaults err=%v", err)
	}
	_ = rReset.Body.Close()
	if rReset.StatusCode != http.StatusOK {
		t.Fatalf("ResetRekberDefaults staff status=%d, want 200", rReset.StatusCode)
	}
	select {
	case deletedKey := <-spy.deletedCh:
		if deletedKey != "platform/partners/rekber.png" {
			t.Fatalf("deleted key=%q, want platform/partners/rekber.png", deletedKey)
		}
	case <-time.After(2 * time.Second):
		t.Fatalf("timed out waiting for async rekber logo deletion")
	}

	var count int64
	db.Model(&models.Setting{}).Where("key IN ?", []string{"rekber_enabled", "rekber_logo_url"}).Count(&count)
	if count != 0 {
		t.Fatalf("expected rekber keys deleted, remaining=%d", count)
	}

	// 2. RecordAgreement: invalid JSON -> 400, valid JSON -> 200 persisted
	badAg := httptest.NewRequest(http.MethodPost, "/agreements", strings.NewReader("{bad"))
	badAg.Header.Set("Content-Type", "application/json")
	rBadAg, _ := app.Test(badAg, 10000)
	_ = rBadAg.Body.Close()
	if rBadAg.StatusCode != http.StatusBadRequest {
		t.Fatalf("RecordAgreement bad json=%d, want 400", rBadAg.StatusCode)
	}

	agBody := `{"policy_type":"terms","policy_version":"v1.0","agreed_context":"checkout","customer_contact":"081234"}`
	okAg := httptest.NewRequest(http.MethodPost, "/agreements", strings.NewReader(agBody))
	okAg.Header.Set("Content-Type", "application/json")
	rOkAg, err := app.Test(okAg, 10000)
	if err != nil {
		t.Fatalf("RecordAgreement err=%v", err)
	}
	_ = rOkAg.Body.Close()
	if rOkAg.StatusCode != http.StatusOK {
		t.Fatalf("RecordAgreement valid=%d, want 200", rOkAg.StatusCode)
	}
	var agCount int64
	db.Model(&models.UserPolicyAgreement{}).Where("policy_type = ? AND policy_version = ?", "terms", "v1.0").Count(&agCount)
	if agCount != 1 {
		t.Fatalf("expected 1 agreement row, got %d", agCount)
	}

	// 3. GetMonetizationSettings returns seeded monetization value + never leaks unrelated secret
	_ = db.Create(&models.Setting{Key: "ads_enabled", Value: "1"}).Error
	_ = db.Create(&models.Setting{Key: "jwt_secret_leak", Value: "secret"}).Error
	rMon, err := app.Test(httptest.NewRequest(http.MethodGet, "/monetization", nil), 10000)
	if err != nil {
		t.Fatalf("GetMonetizationSettings err=%v", err)
	}
	var monRes struct {
		Success bool              `json:"success"`
		Data    map[string]string `json:"data"`
	}
	_ = json.NewDecoder(rMon.Body).Decode(&monRes)
	_ = rMon.Body.Close()
	if rMon.StatusCode != http.StatusOK || !monRes.Success {
		t.Fatalf("GetMonetizationSettings status=%d success=%v", rMon.StatusCode, monRes.Success)
	}
	if monRes.Data["ads_enabled"] != "1" {
		t.Fatalf("GetMonetizationSettings ads_enabled=%q, want 1", monRes.Data["ads_enabled"])
	}
	if _, leaked := monRes.Data["jwt_secret_leak"]; leaked {
		t.Fatalf("GetMonetizationSettings leaked non-monetization key")
	}

	// 4. ResetDefaultPolicies: nil DB -> 503, merchant -> 403, invalid json -> 400, missing type -> 400, "all" -> 200
	nilApp.Post("/policies/reset", nilH.ResetDefaultPolicies)
	rPolNil, _ := nilApp.Test(httptest.NewRequest(http.MethodPost, "/policies/reset", nil), 10000)
	_ = rPolNil.Body.Close()
	if rPolNil.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("nil ResetDefaultPolicies=%d, want 503", rPolNil.StatusCode)
	}

	app.Post("/policies/reset", h.ResetDefaultPolicies)
	rPolMerchReq := httptest.NewRequest(http.MethodPost, "/policies/reset", strings.NewReader(`{"type":"all"}`))
	rPolMerchReq.Header.Set("Content-Type", "application/json")
	rPolMerchReq.Header.Set("X-Actor", "merchant")
	rPolMerch, _ := app.Test(rPolMerchReq, 10000)
	_ = rPolMerch.Body.Close()
	if rPolMerch.StatusCode != http.StatusForbidden {
		t.Fatalf("merchant ResetDefaultPolicies=%d, want 403", rPolMerch.StatusCode)
	}

	for _, tc := range []struct {
		name string
		body string
		want int
	}{
		{"bad_json", `{bad`, 400},
		{"empty_target", `{"type":""}`, 400},
		{"invalid_target", `{"type":"nonexistent_pillar"}`, 400},
		{"alias_acceptable_use", `{"policy_type":"acceptable_use"}`, 200},
		{"reset_all", `{"type":"all"}`, 200},
	} {
		req := httptest.NewRequest(http.MethodPost, "/policies/reset", strings.NewReader(tc.body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Actor", "staff")
		resp, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("ResetDefaultPolicies %s err=%v", tc.name, err)
		}
		_ = resp.Body.Close()
		if resp.StatusCode != tc.want {
			t.Fatalf("ResetDefaultPolicies %s status=%d, want %d", tc.name, resp.StatusCode, tc.want)
		}
	}
	var allPolicyCount int64
	db.Model(&models.PolicyVersion{}).Where("is_active = ?", true).Count(&allPolicyCount)
	if allPolicyCount < 6 {
		t.Fatalf("expected >=6 active default policies after reset all, got %d", allPolicyCount)
	}

	// 5. Store: nil DB -> 503, anon -> 401, merchant -> 403, bad json -> 400, unknown key -> 400, superadmin valid -> 200
	nilApp.Post("/settings", nilH.Store)
	rSetNil, _ := nilApp.Test(httptest.NewRequest(http.MethodPost, "/settings", nil), 10000)
	_ = rSetNil.Body.Close()
	if rSetNil.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("nil Store=%d, want 503", rSetNil.StatusCode)
	}

	app.Post("/settings", h.Store)
	for _, tc := range []struct {
		name  string
		actor string
		body  string
		want  int
	}{
		{"anon", "", `{"store_title":"Catavor"}`, 401},
		{"merchant", "merchant", `{"store_title":"Catavor"}`, 403},
		{"bad_json", "staff", `{bad`, 400},
		{"unknown_key", "staff", `{"forbidden_random_key":"abc"}`, 400},
		{"bad_aulaa_url", "staff", `{"aulaa_base_url":"http://127.0.0.1:8080"}`, 400},
		{"valid_superadmin", "staff", `{"store_title":"Catavor ID","articles_enabled":"false","ads_client_id":"ca-pub-1234567890123456","ads_enabled":"true"}`, 200},
	} {
		req := httptest.NewRequest(http.MethodPost, "/settings", strings.NewReader(tc.body))
		req.Header.Set("Content-Type", "application/json")
		if tc.actor != "" {
			req.Header.Set("X-Actor", tc.actor)
		}
		resp, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("Store %s err=%v", tc.name, err)
		}
		_ = resp.Body.Close()
		if resp.StatusCode != tc.want {
			t.Fatalf("Store %s status=%d, want %d", tc.name, resp.StatusCode, tc.want)
		}
	}
}

func TestRecordAgreement_StoreOwnershipGuard(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file:record_agreement_guard?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.User{}, &models.Store{}, &models.UserPolicyAgreement{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	cfg := &config.Config{JWTSecret: "test-secret-for-agreement-ownership-123456"}
	h := NewSettingHandler(db).WithConfig(cfg)

	owner := models.User{Name: "Owner", Email: "owner-agree@catavor.test", Password: "x", PlatformRole: "merchant", TokenVersion: 1}
	other := models.User{Name: "Other", Email: "other-agree@catavor.test", Password: "x", PlatformRole: "merchant", TokenVersion: 1}
	if err := db.Create(&owner).Error; err != nil {
		t.Fatalf("create owner: %v", err)
	}
	if err := db.Create(&other).Error; err != nil {
		t.Fatalf("create other: %v", err)
	}
	store := models.Store{UserID: owner.ID, Slug: "owner-agree-store", StoreTitle: "Owner Agree"}
	if err := db.Create(&store).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}

	ownerTok, _, _, err := middleware.GenerateTokenWithID(&owner, &store, cfg)
	if err != nil {
		t.Fatalf("generate owner token: %v", err)
	}
	otherTok, _, _, err := middleware.GenerateTokenWithID(&other, nil, cfg)
	if err != nil {
		t.Fatalf("generate other token: %v", err)
	}

	app := fiber.New()
	app.Post("/policies/agree", h.RecordAgreement)

	storePayloadV1, _ := json.Marshal(map[string]any{
		"store_id":       store.ID,
		"policy_type":    "terms",
		"policy_version": "v1",
		"agreed_context": "checkout",
	})
	storePayloadV2, _ := json.Marshal(map[string]any{
		"store_id":       store.ID,
		"policy_type":    "terms",
		"policy_version": "v2",
		"agreed_context": "checkout",
	})

	// 1. Anonymous caller without store_id -> 200 OK
	reqAnonNoStore := httptest.NewRequest(http.MethodPost, "/policies/agree", strings.NewReader(`{"policy_type":"terms","policy_version":"v1","agreed_context":"checkout"}`))
	reqAnonNoStore.Header.Set("Content-Type", "application/json")
	respAnonNoStore, _ := app.Test(reqAnonNoStore, 10000)
	_ = respAnonNoStore.Body.Close()
	if respAnonNoStore.StatusCode != http.StatusOK {
		t.Fatalf("anon nil store_id status=%d, want 200", respAnonNoStore.StatusCode)
	}

	// 2. Anonymous caller spoofing store_id -> 401 Unauthorized
	reqAnonSpoof := httptest.NewRequest(http.MethodPost, "/policies/agree", bytes.NewReader(storePayloadV1))
	reqAnonSpoof.Header.Set("Content-Type", "application/json")
	respAnonSpoof, _ := app.Test(reqAnonSpoof, 10000)
	_ = respAnonSpoof.Body.Close()
	if respAnonSpoof.StatusCode != http.StatusUnauthorized {
		t.Fatalf("anon spoofed store_id status=%d, want 401", respAnonSpoof.StatusCode)
	}

	// 3. Other authenticated merchant targeting owner's store_id -> 403 Forbidden
	reqOther := httptest.NewRequest(http.MethodPost, "/policies/agree", bytes.NewReader(storePayloadV1))
	reqOther.Header.Set("Content-Type", "application/json")
	reqOther.Header.Set("Authorization", "Bearer "+otherTok)
	respOther, _ := app.Test(reqOther, 10000)
	_ = respOther.Body.Close()
	if respOther.StatusCode != http.StatusForbidden {
		t.Fatalf("non-owner store_id status=%d, want 403", respOther.StatusCode)
	}

	// 4. Verified store owner targeting own store_id -> 200 OK and user_id recorded
	reqOwner := httptest.NewRequest(http.MethodPost, "/policies/agree", bytes.NewReader(storePayloadV2))
	reqOwner.Header.Set("Content-Type", "application/json")
	reqOwner.Header.Set("Authorization", "Bearer "+ownerTok)
	respOwner, _ := app.Test(reqOwner, 10000)
	_ = respOwner.Body.Close()
	if respOwner.StatusCode != http.StatusOK {
		t.Fatalf("owner store_id status=%d, want 200", respOwner.StatusCode)
	}

	var saved models.UserPolicyAgreement
	if err := db.Where("store_id = ? AND policy_version = ?", store.ID, "v2").First(&saved).Error; err != nil {
		t.Fatalf("query saved agreement: %v", err)
	}
	if saved.UserID == nil || *saved.UserID != owner.ID {
		t.Fatalf("saved.UserID=%v, want %d", saved.UserID, owner.ID)
	}
}
