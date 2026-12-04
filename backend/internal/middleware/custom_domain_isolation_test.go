package middleware

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/services"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func setupCustomDomainIsolationTestDB(t *testing.T) (*gorm.DB, *config.Config, models.Store) {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.SubscriptionPlan{}, &models.User{}, &models.Store{}); err != nil {
		t.Fatalf("migrate: %v", err)
	}

	plan := models.SubscriptionPlan{
		Code:            "pro_business",
		Name:            "Pro Bisnis",
		HasCustomDomain: true,
		IsActive:        true,
	}
	if err := db.Create(&plan).Error; err != nil {
		t.Fatalf("create plan: %v", err)
	}

	user := models.User{
		Name:     "Pemilik Custom",
		Email:    "owner-cd@example.test",
		Password: "hashed-password",
	}
	if err := db.Create(&user).Error; err != nil {
		t.Fatalf("create user: %v", err)
	}

	domain := "toko-custom.example.id"
	now := time.Now().UTC()
	store := models.Store{
		UserID:                 user.ID,
		StoreTitle:             "Toko Custom",
		Slug:                   "toko-custom",
		Plan:                   "pro_business",
		PlanStatus:             "active",
		CustomDomain:           &domain,
		CustomDomainStatus:     "active",
		CustomDomainVerifiedAt: &now,
	}
	if err := db.Create(&store).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}

	cfg := &config.Config{
		AppURL:          "https://catavor.com",
		PlatformDomains: []string{"catavor.com", "www.catavor.com"},
	}
	return db, cfg, store
}

func TestCustomDomainTenantIsolation_MethodAndTenantGuards(t *testing.T) {
	db, cfg, store := setupCustomDomainIsolationTestDB(t)

	app := fiber.New()
	app.Use(CustomDomainTenantIsolation(db, cfg))
	app.All("/*", func(c *fiber.Ctx) error {
		return c.Status(fiber.StatusOK).JSON(fiber.Map{
			"ok":          true,
			"store_id":    c.Locals("custom_domain_store_id"),
			"store_slug":  c.Locals("custom_domain_store_slug"),
			"method":      c.Method(),
			"path":        c.Path(),
		})
	})

	doReq := func(method, host, path string, headers map[string]string) (int, map[string]interface{}) {
		t.Helper()
		req := httptest.NewRequest(method, path, nil)
		req.Host = host
		req.Header.Set("Host", host)
		for k, v := range headers {
			req.Header.Set(k, v)
		}
		resp, err := app.Test(req, -1)
		if err != nil {
			t.Fatalf("app.Test %s %s: %v", method, path, err)
		}
		defer resp.Body.Close()
		var body map[string]interface{}
		_ = json.NewDecoder(resp.Body).Decode(&body)
		return resp.StatusCode, body
	}

	// 1. Platform host bypasses isolation completely
	status, _ := doReq(http.MethodPost, "catavor.com", "/api/admin/settings", nil)
	if status != fiber.StatusOK {
		t.Fatalf("platform host expected 200, got %d", status)
	}

	// 2. /api/domain/resolve passes through on custom domain
	status, _ = doReq(http.MethodGet, "toko-custom.example.id", "/api/domain/resolve", nil)
	if status != fiber.StatusOK {
		t.Fatalf("/api/domain/resolve expected 200, got %d", status)
	}

	// 3. Restricted endpoints (admin/auth/export/policy-audit-logs) blocked with 403
	for _, restrictedPath := range []string{
		"/api/login",
		"/api/admin/orders",
		"/api/products/export",
		"/api/settings/policy-audit-logs",
		"/api/stores/update",
	} {
		st, body := doReq(http.MethodGet, "toko-custom.example.id", restrictedPath, nil)
		if st != fiber.StatusForbidden || body["code"] != "CUSTOM_DOMAIN_ENDPOINT_RESTRICTED" {
			t.Fatalf("path %s expected 403 CUSTOM_DOMAIN_ENDPOINT_RESTRICTED, got %d %v", restrictedPath, st, body)
		}
	}

	// 4. Write methods on read-only storefront prefixes MUST be rejected (AUDIT-MED-01)
	for _, tc := range []struct {
		method string
		path   string
	}{
		{http.MethodPost, "/api/products"},
		{http.MethodPut, "/api/products/1"},
		{http.MethodDelete, "/api/categories/2"},
		{http.MethodPost, "/api/settings"},
		{http.MethodPatch, "/api/policies/1"},
	} {
		st, body := doReq(tc.method, "toko-custom.example.id", tc.path, nil)
		if st != fiber.StatusForbidden || body["code"] != "CUSTOM_DOMAIN_METHOD_RESTRICTED" {
			t.Fatalf("%s %s expected 403 CUSTOM_DOMAIN_METHOD_RESTRICTED, got %d %v", tc.method, tc.path, st, body)
		}
	}

	// 5. Explicit public storefront POST endpoints remain allowed on verified custom domain
	for _, postPath := range []string{
		"/api/reports",
		"/api/analytics/track",
		"/api/telemetry/search",
		"/api/client-logs",
		"/api/ads/click",
		"/api/public/ads/impressions/batch",
	} {
		st, _ := doReq(http.MethodPost, "toko-custom.example.id", postPath, nil)
		if st != fiber.StatusOK {
			t.Fatalf("POST %s on verified custom domain expected 200, got %d", postPath, st)
		}
	}

	// 6. Unknown/unverified custom domain rejected with 403 CUSTOM_DOMAIN_NOT_FOUND
	st, body := doReq(http.MethodGet, "unknown-shop.example.id", "/api/products", nil)
	if st != fiber.StatusForbidden || body["code"] != "CUSTOM_DOMAIN_NOT_FOUND" {
		t.Fatalf("unknown custom domain expected 403 CUSTOM_DOMAIN_NOT_FOUND, got %d %v", st, body)
	}

	// 7. Cross-tenant /api/u/:slug and query/header slug manipulation rejected
	st, body = doReq(http.MethodGet, "toko-custom.example.id", "/api/u/toko-lain/products", nil)
	if st != fiber.StatusForbidden || body["code"] != "CUSTOM_DOMAIN_TENANT_MISMATCH" {
		t.Fatalf("cross-tenant /api/u/toko-lain expected 403 CUSTOM_DOMAIN_TENANT_MISMATCH, got %d %v", st, body)
	}
	st, body = doReq(http.MethodGet, "toko-custom.example.id", "/api/products?slug=toko-lain", nil)
	if st != fiber.StatusForbidden || body["code"] != "CUSTOM_DOMAIN_TENANT_MISMATCH" {
		t.Fatalf("cross-tenant ?slug=toko-lain expected 403 CUSTOM_DOMAIN_TENANT_MISMATCH, got %d %v", st, body)
	}
	st, body = doReq(http.MethodGet, "toko-custom.example.id", "/api/products", map[string]string{"X-Store-Slug": "toko-lain"})
	if st != fiber.StatusForbidden || body["code"] != "CUSTOM_DOMAIN_TENANT_MISMATCH" {
		t.Fatalf("cross-tenant X-Store-Slug expected 403 CUSTOM_DOMAIN_TENANT_MISMATCH, got %d %v", st, body)
	}

	// 8. Own-store /api/u/:slug and GET/HEAD/OPTIONS succeed with locals populated
	st, body = doReq(http.MethodGet, "toko-custom.example.id", "/api/u/toko-custom/products", nil)
	if st != fiber.StatusOK || body["store_slug"] != store.Slug {
		t.Fatalf("own /api/u/%s expected 200 with slug local, got %d %v", store.Slug, st, body)
	}
	st, _ = doReq(http.MethodOptions, "toko-custom.example.id", "/api/products", nil)
	if st != fiber.StatusOK {
		t.Fatalf("OPTIONS /api/products expected 200, got %d", st)
	}

	// 9. Failed custom domain MUST NOT be authorized for On-Demand TLS (AUDIT-MED-01)
	if err := db.Model(&models.Store{}).Where("id = ?", store.ID).Update("custom_domain_status", "failed").Error; err != nil {
		t.Fatalf("update store status to failed: %v", err)
	}
	if services.IsAllowedForTLSAsk(db, cfg, "toko-custom.example.id") {
		t.Fatalf("failed custom domain must NOT be allowed by IsAllowedForTLSAsk even if verified_at was set")
	}
}

func TestCustomDomainSPARateLimiter(t *testing.T) {
	cfg := &config.Config{
		AppURL:          "https://catavor.com",
		PlatformDomains: []string{"catavor.com"},
	}
	app := fiber.New()
	app.Use(CustomDomainSPARateLimiter(cfg))
	app.Get("/", func(c *fiber.Ctx) error {
		return c.SendStatus(fiber.StatusOK)
	})

	// Platform host skips limiter
	reqPlat := httptest.NewRequest(http.MethodGet, "/", nil)
	reqPlat.Host = "catavor.com"
	reqPlat.Header.Set("Host", "catavor.com")
	respPlat, err := app.Test(reqPlat, -1)
	if err != nil {
		t.Fatalf("platform host app.Test err=%v", err)
	}
	if respPlat.StatusCode != fiber.StatusOK {
		t.Fatalf("platform host expected 200, got %d", respPlat.StatusCode)
	}
	_ = respPlat.Body.Close()

	// Custom domain host passes initial requests and hits 429 past Max=120
	hit429 := false
	for i := 0; i < 125; i++ {
		reqCD := httptest.NewRequest(http.MethodGet, "/", nil)
		reqCD.Host = "rate-limit-cd.example.id"
		reqCD.Header.Set("Host", "rate-limit-cd.example.id")
		resp, err := app.Test(reqCD, -1)
		if err != nil {
			t.Fatalf("iter %d app.Test: %v", i, err)
		}
		_ = resp.Body.Close()
		if resp.StatusCode == fiber.StatusTooManyRequests {
			hit429 = true
			break
		}
	}
	if !hit429 {
		t.Fatalf("expected CustomDomainSPARateLimiter to return 429 after 120 requests")
	}
}
