package handlers

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestSessionCookieWrappers_SecurityAttributesAndDuration(t *testing.T) {
	if got := sessionCookieMaxAge(nil); got != 12*time.Hour {
		t.Fatalf("nil cfg sessionCookieMaxAge = %v, want 12h", got)
	}
	if got := sessionCookieMaxAge(&config.Config{JWTExpirationHours: 6}); got != 6*time.Hour {
		t.Fatalf("custom 6h sessionCookieMaxAge = %v, want 6h", got)
	}
	if got := sessionCookieMaxAge(&config.Config{JWTExpirationHours: 48}); got != 12*time.Hour {
		t.Fatalf("over-limit 48h sessionCookieMaxAge = %v, want fallback 12h", got)
	}

	if isSecureEnv(nil) || isSecureEnv(&config.Config{AppEnv: "local"}) {
		t.Fatalf("expected isSecureEnv=false for nil/local")
	}
	if !isSecureEnv(&config.Config{AppEnv: "production"}) || !isSecureEnv(&config.Config{AppEnv: "staging"}) {
		t.Fatalf("expected isSecureEnv=true for production/staging")
	}

	app := fiber.New()
	prodCfg := &config.Config{AppEnv: "production", JWTExpirationHours: 4}
	localCfg := &config.Config{AppEnv: "local", JWTExpirationHours: 4}

	app.Post("/set-prod", func(c *fiber.Ctx) error {
		setSessionCookie(c, prodCfg, "jwt-token-prod")
		return c.SendStatus(fiber.StatusOK)
	})
	app.Post("/set-local", func(c *fiber.Ctx) error {
		setSessionCookie(c, localCfg, "jwt-token-local")
		return c.SendStatus(fiber.StatusOK)
	})
	app.Post("/clear-prod", func(c *fiber.Ctx) error {
		clearSessionCookie(c, prodCfg)
		return c.SendStatus(fiber.StatusOK)
	})

	resp, err := app.Test(httptest.NewRequest(http.MethodPost, "/set-prod", nil), -1)
	if err != nil {
		t.Fatalf("set-prod req: %v", err)
	}
	resp.Body.Close()
	setCookie := resp.Header.Get("Set-Cookie")
	if !strings.Contains(setCookie, middleware.SessionCookieName+"=jwt-token-prod") ||
		!strings.Contains(strings.ToLower(setCookie), "httponly") ||
		!strings.Contains(strings.ToLower(setCookie), "secure") ||
		!strings.Contains(strings.ToLower(setCookie), "samesite=strict") {
		t.Fatalf("prod session cookie missing security flags: %q", setCookie)
	}

	respLocal, err := app.Test(httptest.NewRequest(http.MethodPost, "/set-local", nil), -1)
	if err != nil {
		t.Fatalf("set-local req: %v", err)
	}
	respLocal.Body.Close()
	localCookie := respLocal.Header.Get("Set-Cookie")
	if !strings.Contains(localCookie, "jwt-token-local") || strings.Contains(strings.ToLower(localCookie), "; secure") {
		t.Fatalf("local HTTP session cookie should not set Secure flag: %q", localCookie)
	}

	respClear, err := app.Test(httptest.NewRequest(http.MethodPost, "/clear-prod", nil), -1)
	if err != nil {
		t.Fatalf("clear-prod req: %v", err)
	}
	respClear.Body.Close()
	clearCookie := respClear.Header.Get("Set-Cookie")
	if !strings.Contains(clearCookie, middleware.SessionCookieName+"=;") &&
		!strings.Contains(strings.ToLower(clearCookie), "max-age=0") &&
		!strings.Contains(strings.ToLower(clearCookie), "expires=") {
		t.Fatalf("clear session cookie did not expire cookie: %q", clearCookie)
	}
}

func TestSafeErrMsg_HidesDBAndRuntimeLeaksButPreservesBusinessErrors(t *testing.T) {
	const fallback = "Terjadi kesalahan pada server."

	if got := safeErrMsg(nil, fallback); got != fallback {
		t.Fatalf("nil err -> %q, want %q", got, fallback)
	}
	if got := safeErrMsg(gorm.ErrRecordNotFound, fallback); got != "Data tidak ditemukan." {
		t.Fatalf("ErrRecordNotFound -> %q", got)
	}
	if got := safeErrMsg(gorm.ErrDuplicatedKey, fallback); got != "Data sudah ada." {
		t.Fatalf("ErrDuplicatedKey -> %q", got)
	}

	leakyErrors := []string{
		"sql: no rows in result set",
		"ERROR: duplicate key value violates unique constraint (SQLSTATE 23505)",
		"pq: relation \"users\" does not exist",
		"dial tcp 127.0.0.1:5432: connect: connection refused",
		"runtime error: invalid memory address or nil pointer dereference",
		"gorm syntax error near column secret_key",
		"lookup db.internal: no such host",
		"driver: bad connection",
		"timeout expired waiting for lock",
		"panic recovered in handler",
	}
	for _, raw := range leakyErrors {
		if got := safeErrMsg(errors.New(raw), fallback); got != fallback {
			t.Fatalf("leaky error %q was NOT sanitized: got %q", raw, got)
		}
	}

	businessErr := "Batas kuota produk untuk paket Gratis telah tercapai."
	if got := safeErrMsg(errors.New(businessErr), fallback); got != businessErr {
		t.Fatalf("business error should pass through, got %q", got)
	}
}

func TestHealthConfigHandler_ExposesOnlyNonSensitiveFields(t *testing.T) {
	app := fiber.New()
	cfgNoTLS := &config.Config{
		AppEnv:           "staging",
		JWTSecret:        "super-secret-jwt-value",
		DBPassword:       "super-secret-db-pass",
		MFAEncryptionKey: "super-secret-mfa-key",
	}
	cfgTLS := &config.Config{
		AppEnv:      "production",
		TLSCertFile: "/etc/ssl/cert.pem",
		TLSKeyFile:  "/etc/ssl/key.pem",
	}
	app.Get("/cfg-no-tls", ConfigHandler(cfgNoTLS))
	app.Get("/cfg-tls", ConfigHandler(cfgTLS))

	resp1, err := app.Test(httptest.NewRequest(http.MethodGet, "/cfg-no-tls", nil), -1)
	if err != nil {
		t.Fatalf("cfg-no-tls req: %v", err)
	}
	body1, _ := io.ReadAll(resp1.Body)
	resp1.Body.Close()
	if resp1.StatusCode != http.StatusOK {
		t.Fatalf("status=%d, want 200", resp1.StatusCode)
	}
	raw1 := string(body1)
	if strings.Contains(raw1, "super-secret") {
		t.Fatalf("ConfigHandler leaked secret material: %s", raw1)
	}
	var payload1 map[string]any
	if err := json.Unmarshal(body1, &payload1); err != nil {
		t.Fatalf("unmarshal payload1: %v", err)
	}
	if payload1["environment"] != "staging" || payload1["tls_enabled"] != false || payload1["body_limit_mb"] != float64(12) {
		t.Fatalf("unexpected payload1: %+v", payload1)
	}

	resp2, err := app.Test(httptest.NewRequest(http.MethodGet, "/cfg-tls", nil), -1)
	if err != nil {
		t.Fatalf("cfg-tls req: %v", err)
	}
	body2, _ := io.ReadAll(resp2.Body)
	resp2.Body.Close()
	var payload2 map[string]any
	if err := json.Unmarshal(body2, &payload2); err != nil {
		t.Fatalf("unmarshal payload2: %v", err)
	}
	if payload2["environment"] != "production" || payload2["tls_enabled"] != true {
		t.Fatalf("unexpected payload2: %+v", payload2)
	}
}

func TestSanitizePublicStoreThemeTokenWrapper(t *testing.T) {
	if got := sanitizePublicStoreThemeToken("atelier"); got != "atelier" {
		t.Fatalf("valid theme = %q, want atelier", got)
	}
	if got := sanitizePublicStoreThemeToken("<script>alert(1)</script>"); got == "<script>alert(1)</script>" || got == "" {
		t.Fatalf("malicious theme not sanitized: %q", got)
	}
}

func TestFinancePages_ValidationAndSQLiteCouponsPagination(t *testing.T) {
	if (financeStore{}).TableName() != "stores" {
		t.Fatalf("financeStore.TableName = %q, want stores", (financeStore{}).TableName())
	}
	if (financeUser{}).TableName() != "users" {
		t.Fatalf("financeUser.TableName = %q, want users", (financeUser{}).TableName())
	}

	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.Coupon{}, &models.SubscriptionOrder{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	// Verify financeOrderBase query builder constructs query safely for empty & non-empty keyword
	baseEmpty := financeOrderBase(db, "")
	if baseEmpty == nil {
		t.Fatalf("financeOrderBase empty returned nil")
	}
	baseWithQ := financeOrderBase(db, "100%_test")
	if baseWithQ == nil {
		t.Fatalf("financeOrderBase with keyword returned nil")
	}

	// Seed active & inactive coupons (note GORM default:true on IsActive requires explicit Update after Create)
	c1 := models.Coupon{Code: "HEMAT10", Label: "Diskon 10%", Type: "discount", IsActive: true}
	c2 := models.Coupon{Code: "GRATIS30", Label: "Gratis 1 Bulan", Type: "free", IsActive: true}
	c3 := models.Coupon{Code: "OFF50", Label: "Nonaktif", Type: "discount", IsActive: true}
	for _, c := range []*models.Coupon{&c1, &c2, &c3} {
		if err := db.Create(c).Error; err != nil {
			t.Fatalf("create coupon %s: %v", c.Code, err)
		}
	}
	if err := db.Model(&c3).Update("is_active", false).Error; err != nil {
		t.Fatalf("deactivate c3: %v", err)
	}

	h := &SubscriptionHandler{db: db}
	app := fiber.New()
	app.Get("/orders", h.financeOrdersPage)
	app.Get("/coupons", h.financeCouponsPage)

	// 1. Query validation guards on both orders and coupons (must fail fast with 400 + Indonesian message)
	badQueries := []struct {
		path    string
		wantMsg string
	}{
		{"/orders?page=0", "Halaman tidak valid"},
		{"/orders?limit=101", "Batas halaman harus antara 1 dan 100"},
		{"/orders?q=" + strings.Repeat("a", 151), "Kata kunci terlalu panjang"},
		{"/coupons?page=-1", "Halaman tidak valid"},
		{"/coupons?limit=0", "Batas halaman harus antara 1 dan 100"},
	}
	for _, tc := range badQueries {
		resp, err := app.Test(httptest.NewRequest(http.MethodGet, tc.path, nil), -1)
		if err != nil {
			t.Fatalf("%s req: %v", tc.path, err)
		}
		raw, _ := io.ReadAll(resp.Body)
		resp.Body.Close()
		if resp.StatusCode != http.StatusBadRequest || !strings.Contains(string(raw), tc.wantMsg) {
			t.Fatalf("%s: status=%d body=%q, want 400 containing %q", tc.path, resp.StatusCode, string(raw), tc.wantMsg)
		}
	}

	// 2. Coupons pagination + status & type facets in SQLite
	resp, err := app.Test(httptest.NewRequest(http.MethodGet, "/coupons?status=active&type=discount&page=1&limit=10", nil), -1)
	if err != nil {
		t.Fatalf("coupons filtered req: %v", err)
	}
	raw, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("coupons filtered status=%d body=%s", resp.StatusCode, string(raw))
	}
	var page struct {
		Success bool                      `json:"success"`
		Total   int                       `json:"total"`
		Data    []map[string]any          `json:"data"`
		Facets  map[string]map[string]int `json:"facets"`
	}
	if err := json.Unmarshal(raw, &page); err != nil {
		t.Fatalf("unmarshal coupons page: %v", err)
	}
	if !page.Success || page.Total != 1 || len(page.Data) != 1 || page.Data[0]["code"] != "HEMAT10" {
		t.Fatalf("unexpected filtered coupons page: %+v", page)
	}
	if page.Facets["status"]["active"] != 1 || page.Facets["status"]["inactive"] != 1 {
		t.Fatalf("unexpected coupon status facets: %+v", page.Facets)
	}

	// 3. Empty result set (filter matching 0 rows)
	respEmpty, err := app.Test(httptest.NewRequest(http.MethodGet, "/coupons?status=inactive&type=free", nil), -1)
	if err != nil {
		t.Fatalf("coupons empty req: %v", err)
	}
	rawEmpty, _ := io.ReadAll(respEmpty.Body)
	respEmpty.Body.Close()
	if respEmpty.StatusCode != http.StatusOK {
		t.Fatalf("coupons empty status=%d body=%s", respEmpty.StatusCode, string(rawEmpty))
	}
	var emptyPage struct {
		Total int   `json:"total"`
		Data  []any `json:"data"`
	}
	if err := json.Unmarshal(rawEmpty, &emptyPage); err != nil {
		t.Fatalf("unmarshal empty page: %v", err)
	}
	if emptyPage.Total != 0 || len(emptyPage.Data) != 0 {
		t.Fatalf("expected 0 matching coupons, got %+v", emptyPage)
	}
}
