package handlers

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/models"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestSettingHandler_ManualQrisVersioningAndETag(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file:TestManualQrisCache?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.User{}, &models.Setting{}, &models.ActivityLog{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	db.Exec("DELETE FROM settings")
	db.Exec("DELETE FROM users")

	admin := models.User{
		Name:         "Superadmin Cache Test",
		Email:        "superadmin-qris@catavor.com",
		Password:     "x",
		PlatformRole: "superadmin",
	}
	if err := db.Create(&admin).Error; err != nil {
		t.Fatalf("create admin: %v", err)
	}

	h := NewSettingHandler(db)
	app := fiber.New()
	app.Get("/api/settings", h.PublicIndex)
	app.Post("/api/admin/settings", func(c *fiber.Ctx) error {
		c.Locals("user", &admin)
		return h.Store(c)
	})

	// 1. Save initial QRIS manual image & merchant
	saveBody1 := `{"payment_system_mode":"manual_qris","payment_manual_qris_enabled":"1","payment_qris_manual_merchant":"Catavor Official A","payment_qris_manual_image":"/storage/platform/payments/qris/2026/12/qris-a.png?v=999"}`
	req1 := httptest.NewRequest(http.MethodPost, "/api/admin/settings", strings.NewReader(saveBody1))
	req1.Header.Set("Content-Type", "application/json")
	resp1, err := app.Test(req1, -1)
	if err != nil || resp1.StatusCode != http.StatusOK {
		t.Fatalf("save 1 failed: status=%d err=%v", resp1.StatusCode, err)
	}

	// Verify DB stripped stale ?v= on stored raw image URL while generating fresh payment_qris_manual_version
	var storedImg models.Setting
	if err := db.Where("key = ?", "payment_qris_manual_image").First(&storedImg).Error; err != nil {
		t.Fatalf("read stored image: %v", err)
	}
	if storedImg.Value != "/storage/platform/payments/qris/2026/12/qris-a.png" {
		t.Fatalf("stored image should strip query version, got %q", storedImg.Value)
	}

	// 2. PublicIndex returns versioned image URL + ETag + must-revalidate Cache-Control
	get1 := httptest.NewRequest(http.MethodGet, "/api/settings", nil)
	getResp1, err := app.Test(get1, -1)
	if err != nil || getResp1.StatusCode != http.StatusOK {
		t.Fatalf("GET /api/settings 1 failed: status=%d err=%v", getResp1.StatusCode, err)
	}
	etag1 := getResp1.Header.Get("ETag")
	if etag1 == "" {
		t.Fatalf("expected non-empty ETag on PublicIndex")
	}
	if cc := getResp1.Header.Get("Cache-Control"); !strings.Contains(cc, "must-revalidate") {
		t.Fatalf("expected must-revalidate Cache-Control, got %q", cc)
	}
	raw1, _ := io.ReadAll(getResp1.Body)
	var parsed1 struct {
		Data map[string]string `json:"data"`
	}
	if err := json.Unmarshal(raw1, &parsed1); err != nil {
		t.Fatalf("unmarshal 1: %v", err)
	}
	ver1 := parsed1.Data["payment_qris_manual_version"]
	if ver1 == "" {
		t.Fatalf("expected payment_qris_manual_version populated")
	}
	if !strings.Contains(parsed1.Data["payment_qris_manual_image"], "v="+ver1) {
		t.Fatalf("expected versioned qris url with v=%s, got %q", ver1, parsed1.Data["payment_qris_manual_image"])
	}

	// 3. Conditional request with matching ETag returns 304 Not Modified
	get304 := httptest.NewRequest(http.MethodGet, "/api/settings", nil)
	get304.Header.Set("If-None-Match", etag1)
	resp304, err := app.Test(get304, -1)
	if err != nil || resp304.StatusCode != http.StatusNotModified {
		t.Fatalf("expected 304 Not Modified on matching ETag, got %d (err=%v)", resp304.StatusCode, err)
	}

	// 4. Updating QRIS merchant/image bumps version and changes ETag immediately
	time.Sleep(5 * time.Millisecond)
	saveBody2 := `{"payment_system_mode":"manual_qris","payment_manual_qris_enabled":"1","payment_qris_manual_merchant":"Catavor Official B","payment_qris_manual_image":"/storage/platform/payments/qris/2026/12/qris-b.png"}`
	req2 := httptest.NewRequest(http.MethodPost, "/api/admin/settings", strings.NewReader(saveBody2))
	req2.Header.Set("Content-Type", "application/json")
	resp2, err := app.Test(req2, -1)
	if err != nil || resp2.StatusCode != http.StatusOK {
		t.Fatalf("save 2 failed: status=%d err=%v", resp2.StatusCode, err)
	}

	get2 := httptest.NewRequest(http.MethodGet, "/api/settings", nil)
	get2.Header.Set("If-None-Match", etag1)
	getResp2, err := app.Test(get2, -1)
	if err != nil || getResp2.StatusCode != http.StatusOK {
		t.Fatalf("expected fresh 200 OK after QRIS update with old ETag, got %d", getResp2.StatusCode)
	}
	etag2 := getResp2.Header.Get("ETag")
	if etag2 == "" || etag2 == etag1 {
		t.Fatalf("expected ETag change after QRIS update, got old=%q new=%q", etag1, etag2)
	}
	raw2, _ := io.ReadAll(getResp2.Body)
	var parsed2 struct {
		Data map[string]string `json:"data"`
	}
	if err := json.Unmarshal(raw2, &parsed2); err != nil {
		t.Fatalf("unmarshal 2: %v", err)
	}
	ver2 := parsed2.Data["payment_qris_manual_version"]
	if ver2 == "" || ver2 == ver1 {
		t.Fatalf("expected updated payment_qris_manual_version, got ver1=%q ver2=%q", ver1, ver2)
	}
	if !strings.Contains(parsed2.Data["payment_qris_manual_image"], "qris-b.png?v="+ver2) {
		t.Fatalf("expected new versioned image URL, got %q", parsed2.Data["payment_qris_manual_image"])
	}
}

func TestSettingHandler_CombinedPaymentModeValidationAndSync(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file:TestCombinedSettingsSync?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.User{}, &models.Setting{}, &models.ActivityLog{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	db.Exec("DELETE FROM settings")
	db.Exec("DELETE FROM users")

	admin := models.User{
		Name:         "Superadmin Combined Test",
		Email:        "superadmin-combined@catavor.com",
		Password:     "x",
		PlatformRole: "superadmin",
	}
	if err := db.Create(&admin).Error; err != nil {
		t.Fatalf("create admin: %v", err)
	}

	h := NewSettingHandler(db)
	app := fiber.New()
	app.Get("/api/settings", h.PublicIndex)
	app.Post("/api/admin/settings", func(c *fiber.Ctx) error {
		c.Locals("user", &admin)
		return h.Store(c)
	})

	// 1. Enable BOTH Gateway Aulaa and Manual QRIS via independent checkboxes -> derives payment_system_mode='combined'
	combinedPayload := `{"payment_gateway_aulaa_enabled":"1","payment_manual_enabled":"1","payment_manual_qris_enabled":"1","payment_manual_bank_enabled":"0","payment_manual_ewallet_enabled":"0","payment_aulaa_channel_qris":"1","payment_aulaa_channel_va":"1","payment_aulaa_channel_ewallet":"1","payment_aulaa_channel_cc":"0"}`
	req1 := httptest.NewRequest(http.MethodPost, "/api/admin/settings", strings.NewReader(combinedPayload))
	req1.Header.Set("Content-Type", "application/json")
	resp1, err := app.Test(req1, -1)
	if err != nil || resp1.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp1.Body)
		t.Fatalf("save combined failed: status=%d err=%v body=%s", resp1.StatusCode, err, string(body))
	}

	get1 := httptest.NewRequest(http.MethodGet, "/api/settings", nil)
	getResp1, err := app.Test(get1, -1)
	if err != nil || getResp1.StatusCode != http.StatusOK {
		t.Fatalf("GET /api/settings failed: status=%d err=%v", getResp1.StatusCode, err)
	}
	var parsed1 struct {
		Data map[string]string `json:"data"`
	}
	raw1, _ := io.ReadAll(getResp1.Body)
	if err := json.Unmarshal(raw1, &parsed1); err != nil {
		t.Fatalf("unmarshal 1: %v", err)
	}
	if parsed1.Data["payment_system_mode"] != "combined" {
		t.Fatalf("payment_system_mode = %q, want combined", parsed1.Data["payment_system_mode"])
	}
	if parsed1.Data["payment_gateway_aulaa_enabled"] != "1" || parsed1.Data["payment_manual_enabled"] != "1" {
		t.Fatalf("expected both family flags = 1, got gw=%q man=%q", parsed1.Data["payment_gateway_aulaa_enabled"], parsed1.Data["payment_manual_enabled"])
	}

	// 2. Reject disabling both Gateway and Manual when not in maintenance
	invalidPayload := `{"payment_system_mode":"gateway_aulaa","payment_gateway_aulaa_enabled":"0","payment_manual_enabled":"0"}`
	reqBad := httptest.NewRequest(http.MethodPost, "/api/admin/settings", strings.NewReader(invalidPayload))
	reqBad.Header.Set("Content-Type", "application/json")
	respBad, err := app.Test(reqBad, -1)
	if err != nil || respBad.StatusCode == http.StatusOK {
		t.Fatalf("expected disabling both payment families to fail, got status=%d err=%v", respBad.StatusCode, err)
	}

	// 3. Maintenance saves cleanly while preserving underlying checked families
	maintPayload := `{"payment_system_mode":"maintenance","payment_gateway_aulaa_enabled":"1","payment_manual_enabled":"1"}`
	reqMaint := httptest.NewRequest(http.MethodPost, "/api/admin/settings", strings.NewReader(maintPayload))
	reqMaint.Header.Set("Content-Type", "application/json")
	respMaint, err := app.Test(reqMaint, -1)
	if err != nil || respMaint.StatusCode != http.StatusOK {
		t.Fatalf("save maintenance failed: status=%d err=%v", respMaint.StatusCode, err)
	}
}
