package handlers

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func setupAulaaCheckoutFlowDB(t *testing.T) (*gorm.DB, models.User, models.Store) {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatalf("failed to open sqlite db: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Product{},
		&models.SubscriptionPlan{},
		&models.SubscriptionOrder{},
		&models.Coupon{},
		&models.CouponRedemption{},
		&models.Setting{},
		&models.Notification{},
		&models.NotificationRead{},
		&models.NotificationRecipient{},
		&models.EmailJob{},
		&models.AdSlot{},
		&models.AdCampaign{},
		&models.AdOrder{},
		&models.ActivityLog{},
		&models.EmailVerificationOTP{},
		&models.UserSession{},
		&models.BlacklistedSlug{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
	); err != nil {
		t.Fatalf("failed to migrate sqlite db: %v", err)
	}

	finPerm := models.PlatformPermission{Key: "finance:orders:read", Group: "finance", Name: "Lihat Order"}
	finRole := models.PlatformRole{Slug: "finance", Name: "Finance"}
	db.Create(&finPerm)
	db.Create(&finRole)
	db.Create(&models.PlatformRolePermission{RoleID: finRole.ID, PermissionID: finPerm.ID})
	services.InitRBACService(db)

	db.Create(&models.Setting{Key: "payment_system_mode", Value: "combined"})
	db.Create(&models.Setting{Key: "payment_gateway_aulaa_enabled", Value: "1"})
	db.Create(&models.Setting{Key: "payment_manual_enabled", Value: "1"})
	db.Create(&models.Setting{Key: "payment_manual_qris_enabled", Value: "1"})
	db.Create(&models.Setting{Key: "payment_aulaa_channel_ewallet", Value: "1"})
	db.Create(&models.Setting{Key: "payment_aulaa_channel_va", Value: "1"})
	db.Create(&models.Setting{Key: "payment_aulaa_channel_qris", Value: "0"})

	db.Create(&models.SubscriptionPlan{
		Code:              "free",
		Name:              "Starter Gratis",
		PriceMonthly:      security.ZeroMoney(),
		MaxItems:          15,
		StorageLimitBytes: 100 * 1024 * 1024,
		IsActive:          true,
	})
	db.Create(&models.SubscriptionPlan{
		Code:              "pro_starter",
		Name:              "Pro Starter",
		PriceMonthly:      security.MoneyFromRupiah(30000),
		MaxItems:          150,
		StorageLimitBytes: 1024 * 1024 * 1024,
		IsActive:          true,
	})

	user := models.User{Name: "Merchant Demo", Email: "merchant-aulaa@example.com"}
	user.Password = fixturePasswordHash(t, "Password123!")
	db.Create(&user)

	store := models.Store{
		UserID:     user.ID,
		Slug:       "toko-aulaa",
		StoreTitle: "Toko Aulaa",
		Plan:       "free",
		PlanStatus: "active",
	}
	db.Create(&store)

	services.InitOTPService(db)
	services.InvalidateAulaaMethodsCache()
	return db, user, store
}

func TestAulaaCheckout_FailFastWhenUnconfiguredLeavesZeroOrders(t *testing.T) {
	t.Setenv("AULAA_API_KEY", "")
	t.Setenv("AULAA_BASE_URL", "")
	db, user, store := setupAulaaCheckoutFlowDB(t)
	subH := NewSubscriptionHandler(db)

	app := fiber.New()
	app.Post("/api/subscription/order", func(c *fiber.Ctx) error {
		c.Locals("user_id", user.ID)
		c.Locals("store_id", store.ID)
		return subH.CreateOrder(c)
	})

	for _, ch := range []string{"ewallet", "va"} {
		body, _ := json.Marshal(map[string]interface{}{
			"plan_code":      "pro_starter",
			"order_type":     "upgrade",
			"billing_cycle":  "monthly",
			"payment_mode":   "gateway_aulaa",
			"payment_method": ch,
		})
		req := httptest.NewRequest(http.MethodPost, "/api/subscription/order", bytes.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		resp, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("channel %s: app.Test failed: %v", ch, err)
		}
		if resp.StatusCode != fiber.StatusServiceUnavailable {
			t.Fatalf("channel %s: status = %d, want 503", ch, resp.StatusCode)
		}
		var payload map[string]interface{}
		_ = json.NewDecoder(resp.Body).Decode(&payload)
		if payload["code"] != "GATEWAY_NOT_CONFIGURED" {
			t.Fatalf("channel %s: code = %v, want GATEWAY_NOT_CONFIGURED", ch, payload["code"])
		}
		if payload["gateway_error"] != true || payload["manual_fallback_available"] != true {
			t.Fatalf("channel %s: expected gateway_error=true & manual_fallback_available=true, got %+v", ch, payload)
		}
	}

	var count int64
	db.Model(&models.SubscriptionOrder{}).Where("store_id = ?", store.ID).Count(&count)
	if count != 0 {
		t.Fatalf("expected 0 zombie subscription_orders after unconfigured gateway checkout, got %d", count)
	}
}

func TestAulaaCheckout_UpstreamFailureRollsBackOrderAndCoupon(t *testing.T) {
	t.Setenv("AULAA_ALLOW_LOCAL_HTTP", "true")
	t.Setenv("AULAA_API_KEY", "")
	db, user, store := setupAulaaCheckoutFlowDB(t)

	// Mock Aulaa returning 500 error
	mockErrServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusInternalServerError)
		_, _ = w.Write([]byte(`{"error":"upstream timeout"}`))
	}))
	defer mockErrServer.Close()

	db.Create(&models.Setting{Key: "aulaa_api_key", Value: "test_live_key_valid"})
	db.Create(&models.Setting{Key: "aulaa_base_url", Value: mockErrServer.URL})

	subH := NewSubscriptionHandler(db)
	app := fiber.New()
	app.Post("/api/subscription/order", func(c *fiber.Ctx) error {
		c.Locals("user_id", user.ID)
		c.Locals("store_id", store.ID)
		return subH.CreateOrder(c)
	})

	body, _ := json.Marshal(map[string]interface{}{
		"plan_code":      "pro_starter",
		"order_type":     "upgrade",
		"billing_cycle":  "monthly",
		"payment_mode":   "gateway_aulaa",
		"payment_method": "va",
	})
	req := httptest.NewRequest(http.MethodPost, "/api/subscription/order", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	resp, err := app.Test(req, 10000)
	if err != nil {
		t.Fatalf("app.Test failed: %v", err)
	}
	if resp.StatusCode != fiber.StatusBadGateway {
		t.Fatalf("status = %d, want 502", resp.StatusCode)
	}
	var payload map[string]interface{}
	_ = json.NewDecoder(resp.Body).Decode(&payload)
	if payload["code"] != "GATEWAY_UNAVAILABLE" {
		t.Fatalf("code = %v, want GATEWAY_UNAVAILABLE", payload["code"])
	}

	var count int64
	db.Model(&models.SubscriptionOrder{}).Where("store_id = ?", store.ID).Count(&count)
	if count != 0 {
		t.Fatalf("expected 0 subscription_orders after upstream 500 rollback, got %d", count)
	}
}

func TestAulaaCheckout_MockSuccessPersistsGatewaySession(t *testing.T) {
	t.Setenv("AULAA_ALLOW_LOCAL_HTTP", "true")
	t.Setenv("AULAA_API_KEY", "")
	db, user, store := setupAulaaCheckoutFlowDB(t)

	mockOKServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/payments" && r.Method == http.MethodPost {
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte(`{"id":"pay_aulaa_va_001","status":"pending","payment_link":"https://pay.aulaa.co/checkout/pay_aulaa_va_001"}`))
			return
		}
		w.WriteHeader(http.StatusNotFound)
	}))
	defer mockOKServer.Close()

	db.Create(&models.Setting{Key: "aulaa_api_key", Value: "test_live_key_valid"})
	db.Create(&models.Setting{Key: "aulaa_base_url", Value: mockOKServer.URL})

	subH := NewSubscriptionHandler(db)
	app := fiber.New()
	app.Post("/api/subscription/order", func(c *fiber.Ctx) error {
		c.Locals("user_id", user.ID)
		c.Locals("store_id", store.ID)
		return subH.CreateOrder(c)
	})

	body, _ := json.Marshal(map[string]interface{}{
		"plan_code":      "pro_starter",
		"order_type":     "upgrade",
		"billing_cycle":  "monthly",
		"payment_mode":   "gateway_aulaa",
		"payment_method": "va",
	})
	req := httptest.NewRequest(http.MethodPost, "/api/subscription/order", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	resp, err := app.Test(req, 10000)
	if err != nil {
		t.Fatalf("app.Test failed: %v", err)
	}
	if resp.StatusCode != fiber.StatusOK {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	var saved models.SubscriptionOrder
	if err := db.Where("store_id = ?", store.ID).First(&saved).Error; err != nil {
		t.Fatalf("expected persisted order: %v", err)
	}
	if saved.GatewayReference != "pay_aulaa_va_001" || saved.GatewayPaymentLink != "https://pay.aulaa.co/checkout/pay_aulaa_va_001" {
		t.Fatalf("unexpected gateway session saved: ref=%q link=%q", saved.GatewayReference, saved.GatewayPaymentLink)
	}
}

func TestAulaaRegister_FailFastPreservesOTPForManualRetry(t *testing.T) {
	t.Setenv("AULAA_API_KEY", "")
	t.Setenv("AULAA_BASE_URL", "")
	db, _, _ := setupAulaaCheckoutFlowDB(t)

	cfg := &config.Config{
		JWTSecret:          "test-jwt-secret-aulaa-flow-0123456789",
		JWTExpirationHours: 24,
		AppURL:             "https://catavor.com",
	}
	authH := NewAuthHandler(cfg, db)

	// Seed a verified registration OTP token
	regEmail := "new-buyer@example.com"
	regToken := "verif_token_preserved_12345"
	seedRegistrationToken(t, db, regEmail, regToken)

	app := fiber.New()
	app.Post("/api/register", authH.Register)

	// Attempt 1: Paid registration via unconfigured Aulaa ewallet -> must return 503 and NOT consume OTP token or create store
	reqBody1, _ := json.Marshal(map[string]interface{}{
		"name":               "Buyer Demo",
		"email":              regEmail,
		"password":           "StrongPass123!",
		"verification_token": regToken,
		"store_name":         "Kopi Preserved",
		"store_slug":         "kopi-preserved",
		"whatsapp_number":    "081234567890",
		"plan":               "pro_starter",
		"billing_cycle":      "monthly",
		"payment_mode":       "gateway_aulaa",
		"payment_method":     "ewallet",
	})
	req1 := httptest.NewRequest(http.MethodPost, "/api/register", bytes.NewReader(reqBody1))
	req1.Header.Set("Content-Type", "application/json")
	resp1, err := app.Test(req1, 10000)
	if err != nil {
		t.Fatalf("attempt 1 app.Test failed: %v", err)
	}
	if resp1.StatusCode != fiber.StatusServiceUnavailable {
		t.Fatalf("attempt 1 status = %d, want 503", resp1.StatusCode)
	}
	var p1 map[string]interface{}
	_ = json.NewDecoder(resp1.Body).Decode(&p1)
	if p1["code"] != "GATEWAY_NOT_CONFIGURED" || p1["gateway_error"] != true {
		t.Fatalf("attempt 1 unexpected payload: %+v", p1)
	}

	var storeCount int64
	db.Model(&models.Store{}).Where("slug = ?", "kopi-preserved").Count(&storeCount)
	if storeCount != 0 {
		t.Fatalf("expected 0 orphan stores after rolled-back gateway register, got %d", storeCount)
	}

	// Attempt 2: User switches to Free plan (or Manual QRIS) immediately with the SAME verification_token -> must succeed!
	reqBody2, _ := json.Marshal(map[string]interface{}{
		"name":               "Buyer Demo",
		"email":              regEmail,
		"password":           "StrongPass123!",
		"verification_token": regToken,
		"store_name":         "Kopi Preserved",
		"store_slug":         "kopi-preserved",
		"whatsapp_number":    "081234567890",
		"plan":               "free",
		"billing_cycle":      "monthly",
		"payment_mode":       "free",
		"payment_method":     "free",
	})
	req2 := httptest.NewRequest(http.MethodPost, "/api/register", bytes.NewReader(reqBody2))
	req2.Header.Set("Content-Type", "application/json")
	resp2, err := app.Test(req2, 10000)
	if err != nil {
		t.Fatalf("attempt 2 app.Test failed: %v", err)
	}
	if resp2.StatusCode != fiber.StatusOK && resp2.StatusCode != fiber.StatusCreated {
		var p2 map[string]interface{}
		_ = json.NewDecoder(resp2.Body).Decode(&p2)
		t.Fatalf("attempt 2 status = %d (want 200/201), payload=%+v", resp2.StatusCode, p2)
	}
}

func TestAulaaSyncAndApproveGuard_UninitializedOrder(t *testing.T) {
	t.Setenv("AULAA_ALLOW_LOCAL_HTTP", "true")
	t.Setenv("AULAA_API_KEY", "")
	db, user, store := setupAulaaCheckoutFlowDB(t)

	// Legacy broken pending Aulaa order (same state as production Order #3 on kopi-senja)
	brokenOrder := models.SubscriptionOrder{
		StoreID:            store.ID,
		UserID:             user.ID,
		OrderNumber:        "INV-SUB-LEGACY-BROKEN-003",
		Type:               "upgrade",
		PlanCode:           "pro_starter",
		BillingCycle:       "monthly",
		DurationMonths:     1,
		OriginalAmount:     security.MoneyFromRupiah(30000),
		FinalAmount:        security.MoneyFromRupiah(30000),
		PaymentMethod:      "va",
		PaymentMode:        "gateway_aulaa",
		GatewayProvider:    "aulaa",
		GatewayReference:   "",
		GatewayPaymentLink: "",
		PaymentStatus:      "pending",
	}
	db.Create(&brokenOrder)

	payH := NewPaymentHandler(db)
	subH := NewSubscriptionHandler(db)
	app := fiber.New()
	app.Post("/api/subscription/orders/:id/sync", func(c *fiber.Ctx) error {
		c.Locals("user_id", user.ID)
		c.Locals("store_id", store.ID)
		return payH.SyncOrderStatus(c)
	})
	app.Post("/api/admin/subscription/orders/:id/approve", func(c *fiber.Ctx) error {
		c.Locals("user_id", uint(99))
		c.Locals("email", "admin@catavor.com")
		return subH.ApproveOrder(c)
	})

	// 1. Sync when unconfigured -> must return 409 GATEWAY_SESSION_UNINITIALIZED (NOT silent 200!)
	reqSync1 := httptest.NewRequest(http.MethodPost, "/api/subscription/orders/1/sync", nil)
	respSync1, err := app.Test(reqSync1, 10000)
	if err != nil {
		t.Fatalf("sync1 failed: %v", err)
	}
	if respSync1.StatusCode != fiber.StatusConflict {
		t.Fatalf("sync1 status = %d, want 409", respSync1.StatusCode)
	}
	var syncBody1 map[string]interface{}
	_ = json.NewDecoder(respSync1.Body).Decode(&syncBody1)
	if syncBody1["code"] != "GATEWAY_SESSION_UNINITIALIZED" || syncBody1["can_cancel"] != true {
		t.Fatalf("sync1 unexpected payload: %+v", syncBody1)
	}

	// 2. Admin manual Approve on uninitialized gateway order (no ref & no proof) -> rejected with 409
	reqApprove := httptest.NewRequest(http.MethodPost, "/api/admin/subscription/orders/1/approve", nil)
	respApprove, err := app.Test(reqApprove, 10000)
	if err != nil {
		t.Fatalf("approve failed: %v", err)
	}
	if respApprove.StatusCode != fiber.StatusConflict {
		t.Fatalf("approve uninitialized gateway order status = %d, want 409", respApprove.StatusCode)
	}

	// 3. Once Aulaa is configured & reachable, Sync self-heals the missing session and returns payment_url!
	mockHealServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/payments" && r.Method == http.MethodPost {
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte(`{"id":"pay_healed_003","status":"pending","payment_link":"https://pay.aulaa.co/checkout/pay_healed_003"}`))
			return
		}
		w.WriteHeader(http.StatusNotFound)
	}))
	defer mockHealServer.Close()
	db.Create(&models.Setting{Key: "aulaa_api_key", Value: "test_healed_key"})
	db.Create(&models.Setting{Key: "aulaa_base_url", Value: mockHealServer.URL})

	reqSync2 := httptest.NewRequest(http.MethodPost, "/api/subscription/orders/1/sync", nil)
	respSync2, err := app.Test(reqSync2, 10000)
	if err != nil {
		t.Fatalf("sync2 failed: %v", err)
	}
	if respSync2.StatusCode != fiber.StatusOK {
		t.Fatalf("sync2 status = %d, want 200", respSync2.StatusCode)
	}
	var syncBody2 map[string]interface{}
	_ = json.NewDecoder(respSync2.Body).Decode(&syncBody2)
	if syncBody2["sync_action"] != "session_created" || syncBody2["payment_url"] != "https://pay.aulaa.co/checkout/pay_healed_003" {
		t.Fatalf("sync2 unexpected payload: %+v", syncBody2)
	}
}

func TestGetPublicAulaaMethods_ExposesReadinessStatus(t *testing.T) {
	t.Setenv("AULAA_ALLOW_LOCAL_HTTP", "true")
	t.Setenv("AULAA_API_KEY", "")
	db, _, _ := setupAulaaCheckoutFlowDB(t)
	payH := NewPaymentHandler(db)
	app := fiber.New()
	app.Get("/api/payments/aulaa/methods", payH.GetPublicAulaaMethods)

	// 1. Unconfigured
	resp1, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/payments/aulaa/methods", nil), 10000)
	if err != nil {
		t.Fatalf("methods1 failed: %v", err)
	}
	var m1 map[string]interface{}
	_ = json.NewDecoder(resp1.Body).Decode(&m1)
	if m1["gateway_configured"] != false || m1["gateway_ready"] != false || m1["gateway_status"] != "unconfigured" {
		t.Fatalf("expected unconfigured readiness, got %+v", m1)
	}

	// 2. Configured & reachable
	mockMethods := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasSuffix(r.URL.Path, "/payments/methods") {
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte(`{"data":[{"code":"bca_va","name":"BCA Virtual Account","type":"virtual_account"},{"code":"dana","name":"DANA","type":"ewallet"}]}`))
			return
		}
		w.WriteHeader(http.StatusNotFound)
	}))
	defer mockMethods.Close()

	db.Create(&models.Setting{Key: "aulaa_api_key", Value: "test_methods_key"})
	db.Create(&models.Setting{Key: "aulaa_base_url", Value: mockMethods.URL})
	services.InvalidateAulaaMethodsCache()

	resp2, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/payments/aulaa/methods", nil), 10000)
	if err != nil {
		t.Fatalf("methods2 failed: %v", err)
	}
	var m2 map[string]interface{}
	_ = json.NewDecoder(resp2.Body).Decode(&m2)
	if m2["gateway_configured"] != true || m2["gateway_ready"] != true || m2["gateway_status"] != "ready" {
		t.Fatalf("expected ready status, got %+v", m2)
	}
}

func signTestAulaaBody(body []byte, secret string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(body)
	return hex.EncodeToString(mac.Sum(nil))
}

func TestAulaaGatewayGuidance_ConditionalManualCopy(t *testing.T) {
	t.Setenv("AULAA_API_KEY", "")
	db, user, store := setupAulaaCheckoutFlowDB(t)
	db.Create(&models.Setting{Key: "payment_manual_bank_enabled", Value: "0"})
	db.Create(&models.Setting{Key: "payment_manual_ewallet_enabled", Value: "0"})

	subH := NewSubscriptionHandler(db, nil)
	payH := NewPaymentHandler(db)

	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		c.Locals("user", &user)
		c.Locals("user_id", user.ID)
		c.Locals("store_id", store.ID)
		return c.Next()
	})
	app.Post("/api/subscription/order", subH.CreateOrder)
	app.Post("/api/subscription/orders/:id/sync", payH.SyncOrderStatus)

	// 1. Combined mode with QRIS Manual enabled -> MUST direct user to Pembayaran Manual (QRIS Manual)
	reqCombined := httptest.NewRequest(http.MethodPost, "/api/subscription/order", bytes.NewBufferString(`{"plan_code":"pro_starter","billing_cycle":"monthly","payment_mode":"gateway_aulaa","payment_method":"va"}`))
	reqCombined.Header.Set("Content-Type", "application/json")
	respCombined, err := app.Test(reqCombined, 10000)
	if err != nil {
		t.Fatalf("combined create order failed: %v", err)
	}
	if respCombined.StatusCode != fiber.StatusServiceUnavailable {
		t.Fatalf("combined status = %d, want 503", respCombined.StatusCode)
	}
	var bodyCombined map[string]interface{}
	_ = json.NewDecoder(respCombined.Body).Decode(&bodyCombined)
	msgCombined, _ := bodyCombined["message"].(string)
	if bodyCombined["manual_fallback_available"] != true {
		t.Fatalf("combined: expected manual_fallback_available=true, got %+v", bodyCombined)
	}
	if !strings.Contains(msgCombined, "Pembayaran Manual") || !strings.Contains(msgCombined, "QRIS Manual") {
		t.Fatalf("combined: expected Pembayaran Manual (QRIS Manual) guidance, got %q", msgCombined)
	}

	// 2. Gateway-only mode (Manual disabled by Admin Pengelola) -> MUST NOT mention Pembayaran Manual!
	db.Model(&models.Setting{}).Where("key = ?", "payment_system_mode").Update("value", "gateway_aulaa")
	db.Model(&models.Setting{}).Where("key = ?", "payment_manual_enabled").Update("value", "0")

	reqGwOnly := httptest.NewRequest(http.MethodPost, "/api/subscription/order", bytes.NewBufferString(`{"plan_code":"pro_starter","billing_cycle":"monthly","payment_mode":"gateway_aulaa","payment_method":"va"}`))
	reqGwOnly.Header.Set("Content-Type", "application/json")
	respGwOnly, err := app.Test(reqGwOnly, 10000)
	if err != nil {
		t.Fatalf("gateway-only create order failed: %v", err)
	}
	if respGwOnly.StatusCode != fiber.StatusServiceUnavailable {
		t.Fatalf("gateway-only status = %d, want 503", respGwOnly.StatusCode)
	}
	var bodyGwOnly map[string]interface{}
	_ = json.NewDecoder(respGwOnly.Body).Decode(&bodyGwOnly)
	msgGwOnly, _ := bodyGwOnly["message"].(string)
	if bodyGwOnly["manual_fallback_available"] != false {
		t.Fatalf("gateway-only: expected manual_fallback_available=false, got %+v", bodyGwOnly)
	}
	if strings.Contains(strings.ToLower(msgGwOnly), "pembayaran manual") || strings.Contains(strings.ToLower(msgGwOnly), "manual") {
		t.Fatalf("gateway-only: MUST NOT mention manual payment when disabled, got %q", msgGwOnly)
	}

	// 3. Uninitialized sync in gateway-only mode -> also MUST NOT mention Pembayaran Manual!
	broken := models.SubscriptionOrder{
		StoreID:         store.ID,
		UserID:          user.ID,
		OrderNumber:     "INV-SUB-GWONLY-BROKEN-1",
		Type:            "upgrade",
		PlanCode:        "pro_starter",
		BillingCycle:    "monthly",
		DurationMonths:  1,
		OriginalAmount:  security.MoneyFromRupiah(30000),
		FinalAmount:     security.MoneyFromRupiah(30000),
		PaymentMode:     "gateway_aulaa",
		PaymentMethod:   "va",
		PaymentStatus:   "pending",
		GatewayProvider: "aulaa",
	}
	if err := db.Create(&broken).Error; err != nil {
		t.Fatalf("create broken order: %v", err)
	}
	respSync, err := app.Test(httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/subscription/orders/%d/sync", broken.ID), nil), 10000)
	if err != nil {
		t.Fatalf("sync broken order: %v", err)
	}
	if respSync.StatusCode != fiber.StatusConflict {
		t.Fatalf("sync broken status = %d, want 409", respSync.StatusCode)
	}
	var syncBody map[string]interface{}
	_ = json.NewDecoder(respSync.Body).Decode(&syncBody)
	syncMsg, _ := syncBody["message"].(string)
	if syncBody["manual_fallback_available"] != false || strings.Contains(strings.ToLower(syncMsg), "manual") {
		t.Fatalf("gateway-only sync: expected no manual fallback mention, got %+v", syncBody)
	}
}

func TestAulaaWebhookAndSync_PaidDispatchesMerchantPlatformAndEmailOnce(t *testing.T) {
	t.Setenv("AULAA_ALLOW_LOCAL_HTTP", "true")
	db, user, store := setupAulaaCheckoutFlowDB(t)
	webhookSecret := "test_aulaa_webhook_secret_64chars_secure_value"
	db.Create(&models.Setting{Key: "aulaa_api_key", Value: "test_live_key"})
	db.Create(&models.Setting{Key: "aulaa_webhook_secret", Value: webhookSecret})

	adminUser := models.User{
		Name:         "Finance Staff",
		Email:        "finance@catavor.test",
		PlatformRole: "finance",
	}
	if err := db.Create(&adminUser).Error; err != nil {
		t.Fatalf("create admin user: %v", err)
	}

	order := models.SubscriptionOrder{
		StoreID:            store.ID,
		UserID:             user.ID,
		OrderNumber:        "INV-SUB-WEBHOOK-PAID-001",
		Type:               "upgrade",
		PlanCode:           "pro_starter",
		BillingCycle:       "monthly",
		DurationMonths:     1,
		OriginalAmount:     security.MoneyFromRupiah(30000),
		FinalAmount:        security.MoneyFromRupiah(30000),
		PaymentMode:        "gateway_aulaa",
		PaymentMethod:      "dana",
		PaymentStatus:      "pending",
		GatewayProvider:    "aulaa",
		GatewayReference:   "pay_aulaa_live_001",
		GatewayPaymentLink: "https://pay.aulaa.co/checkout/pay_aulaa_live_001",
	}
	if err := db.Create(&order).Error; err != nil {
		t.Fatalf("create pending order: %v", err)
	}

	// Seed stale pending notification + pending registration welcome notification
	now := time.Now().UTC()
	db.Create(&models.Notification{
		ID:         fmt.Sprintf("notif_sub_pending_%d", order.ID),
		TargetType: "single_store",
		TargetID:   store.ID,
		Title:      "Tagihan Pro Starter Menunggu Pembayaran",
		Category:   "TAGIHAN",
		Message:    "Menunggu pembayaran.",
		Type:       "warning",
		Status:     "published",
		CreatedAt:  now,
		UpdatedAt:  now,
	})
	db.Create(&models.Notification{
		ID:         fmt.Sprintf("notif_welcome_%d", store.ID),
		TargetType: "single_store",
		TargetID:   store.ID,
		Title:      "Status Pembayaran Paket Pro Starter: Menunggu Pembayaran",
		Category:   "TAGIHAN",
		Message:    "Menunggu pembayaran.",
		Type:       "warning",
		Status:     "published",
		CreatedAt:  now,
		UpdatedAt:  now,
	})

	payH := NewPaymentHandler(db)
	notifH := NewNotificationHandler(db)
	app := fiber.New()
	app.Post("/api/payments/webhook/aulaa", payH.HandleAulaaWebhook)
	app.Post("/api/subscription/orders/:id/sync", func(c *fiber.Ctx) error {
		c.Locals("user", &user)
		c.Locals("user_id", user.ID)
		c.Locals("store_id", store.ID)
		return payH.SyncOrderStatus(c)
	})
	app.Get("/api/notifications", func(c *fiber.Ctx) error {
		c.Locals("user", &adminUser)
		c.Locals("user_id", adminUser.ID)
		if c.Query("with_store") == "1" {
			c.Locals("store", &store)
		}
		return notifH.GetNotifications(c)
	})
	app.Post("/api/notifications/:id/read", func(c *fiber.Ctx) error {
		c.Locals("user", &adminUser)
		c.Locals("user_id", adminUser.ID)
		if c.Query("with_store") == "1" {
			c.Locals("store", &store)
		}
		return notifH.MarkAsRead(c)
	})

	// 1. Fire signed Aulaa webhook (paid)
	webhookPayload := []byte(`{"event":"payment.paid","data":{"id":"pay_aulaa_live_001","order_id":"INV-SUB-WEBHOOK-PAID-001","amount":30000,"status":"paid","payment_method":"dana","paid_at":"2026-12-04T11:58:10Z"}}`)
	reqWh := httptest.NewRequest(http.MethodPost, "/api/payments/webhook/aulaa", bytes.NewReader(webhookPayload))
	reqWh.Header.Set("Content-Type", "application/json")
	reqWh.Header.Set("X-Webhook-Signature", signTestAulaaBody(webhookPayload, webhookSecret))
	respWh, err := app.Test(reqWh, 10000)
	if err != nil {
		t.Fatalf("webhook call failed: %v", err)
	}
	if respWh.StatusCode != fiber.StatusOK {
		t.Fatalf("webhook status = %d, want 200", respWh.StatusCode)
	}

	// 2. Immediately call /sync (simulating browser return 2 seconds after webhook)
	respSync, err := app.Test(httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/subscription/orders/%s/sync", order.OrderNumber), nil), 10000)
	if err != nil {
		t.Fatalf("sync call failed: %v", err)
	}
	if respSync.StatusCode != fiber.StatusOK {
		t.Fatalf("sync status = %d, want 200", respSync.StatusCode)
	}
	var syncPayload map[string]interface{}
	_ = json.NewDecoder(respSync.Body).Decode(&syncPayload)
	if syncPayload["sync_action"] != "already_paid" || syncPayload["remote_status"] != "paid" || syncPayload["plan_name"] != "Pro Starter" {
		t.Fatalf("unexpected already_paid sync payload: %+v", syncPayload)
	}

	// 3. Assert Merchant in-app notification created ONCE & mentions upgraded paid plan + Aulaa channel
	var merchantNotifs []models.Notification
	db.Where("id = ?", fmt.Sprintf("notif_sub_active_%d", order.ID)).Find(&merchantNotifs)
	if len(merchantNotifs) != 1 {
		t.Fatalf("expected 1 merchant activation notification, got %d", len(merchantNotifs))
	}
	if !strings.Contains(merchantNotifs[0].Title, "Pro Starter") || !strings.Contains(merchantNotifs[0].Message, "Aulaa Payment Gateway (DANA)") {
		t.Fatalf("merchant notification copy missing plan/channel: title=%q msg=%q", merchantNotifs[0].Title, merchantNotifs[0].Message)
	}

	// 4. Assert stale pending notification revoked & welcome upgraded to success
	var stalePending models.Notification
	db.Where("id = ?", fmt.Sprintf("notif_sub_pending_%d", order.ID)).First(&stalePending)
	if stalePending.Status != "revoked" || stalePending.RevokedAt == nil {
		t.Fatalf("expected stale pending notification to be revoked, got status=%q revoked_at=%v", stalePending.Status, stalePending.RevokedAt)
	}
	var welcomeNotif models.Notification
	db.Where("id = ?", fmt.Sprintf("notif_welcome_%d", store.ID)).First(&welcomeNotif)
	if welcomeNotif.Type != "success" || !strings.Contains(welcomeNotif.Title, "Pro Starter") {
		t.Fatalf("expected welcome notification upgraded to Pro Starter success, got type=%q title=%q", welcomeNotif.Type, welcomeNotif.Title)
	}

	// 5. Assert Platform Admin in-app notification created ONCE and visible to Finance staff on GET /api/notifications
	var platformNotifs []models.Notification
	db.Where("id = ?", fmt.Sprintf("notif_admin_sub_paid_%d", order.ID)).Find(&platformNotifs)
	if len(platformNotifs) != 1 || platformNotifs[0].TargetType != "superadmin" || platformNotifs[0].IsBroadcast {
		t.Fatalf("expected 1 internal superadmin platform notification, got %+v", platformNotifs)
	}
	respAdminNotif, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/notifications", nil), 10000)
	if err != nil || respAdminNotif.StatusCode != fiber.StatusOK {
		t.Fatalf("admin GET /api/notifications failed: err=%v status=%v", err, respAdminNotif)
	}
	var adminNotifBody map[string]interface{}
	_ = json.NewDecoder(respAdminNotif.Body).Decode(&adminNotifBody)
	rawAdminJSON, _ := json.Marshal(adminNotifBody)
	if !strings.Contains(string(rawAdminJSON), fmt.Sprintf("notif_admin_sub_paid_%d", order.ID)) {
		t.Fatalf("expected finance staff GET /api/notifications to include platform paid notification, got %s", string(rawAdminJSON))
	}

	// 5b. Assert ?scope=platform isolates platform alerts even if staff user also has c.Locals("store")
	respScopePlat, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/notifications?scope=platform&with_store=1", nil), 10000)
	if err != nil || respScopePlat.StatusCode != fiber.StatusOK {
		t.Fatalf("scope=platform GET /api/notifications failed: err=%v status=%v", err, respScopePlat)
	}
	var scopePlatBody map[string]interface{}
	_ = json.NewDecoder(respScopePlat.Body).Decode(&scopePlatBody)
	rawScopePlatJSON, _ := json.Marshal(scopePlatBody)
	if !strings.Contains(string(rawScopePlatJSON), fmt.Sprintf("notif_admin_sub_paid_%d", order.ID)) {
		t.Fatalf("expected scope=platform to include notif_admin_sub_paid, got %s", string(rawScopePlatJSON))
	}
	if strings.Contains(string(rawScopePlatJSON), fmt.Sprintf("notif_sub_active_%d", order.ID)) {
		t.Fatalf("expected scope=platform NOT to leak merchant store notification, got %s", string(rawScopePlatJSON))
	}
	if unread, _ := scopePlatBody["unread_count"].(float64); unread < 1 {
		t.Fatalf("expected unread_count >= 1 before mark-as-read, got %+v", scopePlatBody["unread_count"])
	}
	respMarkRead, err := app.Test(httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/notifications/notif_admin_sub_paid_%d/read?scope=platform&with_store=1", order.ID), nil), 10000)
	if err != nil || respMarkRead.StatusCode != fiber.StatusOK {
		t.Fatalf("scope=platform mark-as-read failed: err=%v status=%v", err, respMarkRead)
	}
	respScopePlatAfter, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/notifications?scope=platform&with_store=1", nil), 10000)
	if err != nil || respScopePlatAfter.StatusCode != fiber.StatusOK {
		t.Fatalf("scope=platform GET after mark-as-read failed: err=%v status=%v", err, respScopePlatAfter)
	}
	var scopePlatAfterBody map[string]interface{}
	_ = json.NewDecoder(respScopePlatAfter.Body).Decode(&scopePlatAfterBody)
	if unread, _ := scopePlatAfterBody["unread_count"].(float64); unread != 0 {
		t.Fatalf("expected unread_count == 0 after mark-as-read, got %+v", scopePlatAfterBody["unread_count"])
	}

	// 6. Assert Transactional Email job queued ONCE with upgraded plan, LUNAS, and Aulaa channel
	var emailJobs []models.EmailJob
	db.Where("reference_id = ?", fmt.Sprintf("sub_active_%d", order.ID)).Find(&emailJobs)
	if len(emailJobs) != 1 {
		t.Fatalf("expected 1 activation email job, got %d", len(emailJobs))
	}
	if !strings.Contains(emailJobs[0].Subject, "Pro Starter") || !strings.Contains(emailJobs[0].BodyHTML, "LUNAS") || !strings.Contains(emailJobs[0].BodyHTML, "Aulaa Payment Gateway (DANA)") {
		t.Fatalf("activation email missing expected receipt details: subject=%q", emailJobs[0].Subject)
	}

	// 7. Assert Audit Trail entry recorded for Aulaa webhook
	var auditCount int64
	db.Model(&models.ActivityLog{}).Where("action = ? AND entity_title = ?", "billing.subscription_webhook_paid", order.OrderNumber).Count(&auditCount)
	if auditCount != 1 {
		t.Fatalf("expected 1 billing.subscription_webhook_paid audit log, got %d", auditCount)
	}
}

func TestAulaaAdWebhook_PaidDispatchesMerchantPlatformAndEmailOnce(t *testing.T) {
	db, user, store := setupAulaaCheckoutFlowDB(t)
	webhookSecret := "test_ad_webhook_secret_64chars_secure"
	db.Create(&models.Setting{Key: "aulaa_webhook_secret", Value: webhookSecret})

	camp := models.AdCampaign{
		CampaignCode: "CMP-E2E-001",
		StoreID:      store.ID,
		TargetType:   "store",
		TargetID:     uint64(store.ID),
		CampaignName: "Promo Kopi Unggulan",
		Status:       "pending_payment",
		BudgetAmount: security.MoneyFromRupiah(50000),
	}
	if err := db.Create(&camp).Error; err != nil {
		t.Fatalf("create ad campaign: %v", err)
	}
	adOrder := models.AdOrder{
		OrderNumber:      "INV-AD-20261204-001",
		CampaignID:       camp.ID,
		StoreID:          store.ID,
		UserID:           user.ID,
		SlotNameSnapshot: "Banner Utama",
		DurationDays:     7,
		OriginalAmount:   security.MoneyFromRupiah(50000),
		FinalAmount:      security.MoneyFromRupiah(50000),
		PaymentMode:      "gateway_aulaa",
		PaymentMethod:    "qris",
		PaymentStatus:    "pending",
		GatewayProvider:  "aulaa",
		GatewayReference: "pay_ad_001",
	}
	if err := db.Create(&adOrder).Error; err != nil {
		t.Fatalf("create ad order: %v", err)
	}

	payH := NewPaymentHandler(db)
	app := fiber.New()
	app.Post("/api/payments/webhook/aulaa", payH.HandleAulaaWebhook)

	body := []byte(`{"event":"payment.paid","data":{"id":"pay_ad_001","order_id":"INV-AD-20261204-001","amount":50000,"status":"paid","payment_method":"qris","paid_at":"2026-12-04T12:00:00Z"}}`)
	req := httptest.NewRequest(http.MethodPost, "/api/payments/webhook/aulaa", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Webhook-Signature", signTestAulaaBody(body, webhookSecret))
	resp, err := app.Test(req, 10000)
	if err != nil || resp.StatusCode != fiber.StatusOK {
		t.Fatalf("ad webhook failed: err=%v status=%v", err, resp)
	}

	var mCount, pCount, eCount int64
	db.Model(&models.Notification{}).Where("id = ?", fmt.Sprintf("notif_ad_active_%d", adOrder.ID)).Count(&mCount)
	db.Model(&models.Notification{}).Where("id = ?", fmt.Sprintf("notif_admin_ad_paid_%d", adOrder.ID)).Count(&pCount)
	db.Model(&models.EmailJob{}).Where("reference_id = ?", fmt.Sprintf("ad_active_%d", adOrder.ID)).Count(&eCount)
	if mCount != 1 || pCount != 1 || eCount != 1 {
		t.Fatalf("expected 1 merchant notif, 1 platform notif, 1 email job for ad order; got m=%d p=%d e=%d", mCount, pCount, eCount)
	}
}

func TestAulaaWebhookAndSync_ExpiredDispatchesMerchantAndEmailOnce_RevokesPending(t *testing.T) {
	db, user, store := setupAulaaCheckoutFlowDB(t)
	webhookSecret := "test_expired_webhook_secret_64chars"
	for k, v := range map[string]string{
		"aulaa_webhook_secret":          webhookSecret,
		"payment_system_mode":           "combined",
		"payment_gateway_aulaa_enabled": "1",
		"payment_manual_enabled":        "1",
		"payment_manual_qris_enabled":   "1",
		"payment_manual_bank_enabled":   "0",
	} {
		var s models.Setting
		db.Where("key = ?", k).Assign(models.Setting{Key: k, Value: v}).FirstOrCreate(&s)
	}

	order := models.SubscriptionOrder{
		OrderNumber:      "INV-SUB-WEBHOOK-EXP-001",
		StoreID:          store.ID,
		UserID:           user.ID,
		PlanCode:         "pro_starter",
		DurationMonths:   1,
		OriginalAmount:   security.MoneyFromRupiah(30000),
		FinalAmount:      security.MoneyFromRupiah(30000),
		PaymentMode:      "gateway_aulaa",
		PaymentMethod:    "qris",
		PaymentStatus:    "pending",
		GatewayProvider:  "aulaa",
		GatewayReference: "pay_aulaa_exp_001",
	}
	if err := db.Create(&order).Error; err != nil {
		t.Fatalf("create pending order: %v", err)
	}

	now := time.Now().UTC()
	db.Create(&models.Notification{
		ID:         fmt.Sprintf("notif_sub_pending_%d", order.ID),
		TargetType: "single_store",
		TargetID:   store.ID,
		Title:      "Tagihan Pro Starter Menunggu Pembayaran",
		Category:   "TAGIHAN",
		Message:    "Menunggu pembayaran.",
		Type:       "warning",
		Status:     "published",
		CreatedAt:  now,
		UpdatedAt:  now,
	})
	db.Create(&models.Notification{
		ID:         fmt.Sprintf("notif_welcome_%d", store.ID),
		TargetType: "single_store",
		TargetID:   store.ID,
		Title:      "Status Pembayaran Paket Pro Starter: Menunggu Pembayaran",
		Category:   "TAGIHAN",
		Message:    "Menunggu pembayaran.",
		Type:       "warning",
		Status:     "published",
		CreatedAt:  now,
		UpdatedAt:  now,
	})

	payH := NewPaymentHandler(db)
	app := fiber.New()
	app.Post("/api/payments/webhook/aulaa", payH.HandleAulaaWebhook)
	app.Post("/api/subscription/orders/:id/sync", func(c *fiber.Ctx) error {
		c.Locals("user", &user)
		c.Locals("user_id", user.ID)
		c.Locals("store_id", store.ID)
		return payH.SyncOrderStatus(c)
	})

	body := []byte(`{"event":"payment.expired","data":{"id":"pay_aulaa_exp_001","order_id":"INV-SUB-WEBHOOK-EXP-001","amount":30000,"status":"expired","payment_method":"qris"}}`)
	req := httptest.NewRequest(http.MethodPost, "/api/payments/webhook/aulaa", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Webhook-Signature", signTestAulaaBody(body, webhookSecret))
	resp, err := app.Test(req, 10000)
	if err != nil || resp.StatusCode != fiber.StatusOK {
		t.Fatalf("expired webhook failed: err=%v status=%v", err, resp)
	}

	// Replay duplicate webhook -> idempotent 200 OK
	req2 := httptest.NewRequest(http.MethodPost, "/api/payments/webhook/aulaa", bytes.NewReader(body))
	req2.Header.Set("Content-Type", "application/json")
	req2.Header.Set("X-Webhook-Signature", signTestAulaaBody(body, webhookSecret))
	resp2, err := app.Test(req2, 10000)
	if err != nil || resp2.StatusCode != fiber.StatusOK {
		t.Fatalf("duplicate expired webhook failed: err=%v status=%v", err, resp2)
	}

	// Browser return calls /sync -> must short-circuit as already_expired without external API call
	respSync, err := app.Test(httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/subscription/orders/%s/sync", order.OrderNumber), nil), 10000)
	if err != nil || respSync.StatusCode != fiber.StatusOK {
		t.Fatalf("sync after expired failed: err=%v status=%v", err, respSync)
	}
	var syncPayload map[string]interface{}
	_ = json.NewDecoder(respSync.Body).Decode(&syncPayload)
	if syncPayload["sync_action"] != "already_expired" || syncPayload["remote_status"] != "expired" || syncPayload["plan_name"] != "Pro Starter" {
		t.Fatalf("unexpected already_expired sync payload: %+v", syncPayload)
	}

	// Assert stale pending revoked & welcome restored from warning
	var stalePending models.Notification
	db.Where("id = ?", fmt.Sprintf("notif_sub_pending_%d", order.ID)).First(&stalePending)
	if stalePending.Status != "revoked" || stalePending.RevokedAt == nil {
		t.Fatalf("expected stale pending notif revoked, got status=%q revoked_at=%v", stalePending.Status, stalePending.RevokedAt)
	}
	var welcomeNotif models.Notification
	db.Where("id = ?", fmt.Sprintf("notif_welcome_%d", store.ID)).First(&welcomeNotif)
	if welcomeNotif.Type == "warning" {
		t.Fatalf("expected welcome notif restored out of warning state, got type=%q title=%q", welcomeNotif.Type, welcomeNotif.Title)
	}

	// Assert expired notif & email created ONCE and include manual guidance because combined mode is active
	var expNotifs []models.Notification
	db.Where("id = ?", fmt.Sprintf("notif_sub_expired_%d", order.ID)).Find(&expNotifs)
	if len(expNotifs) != 1 || !strings.Contains(expNotifs[0].Message, "Pembayaran Manual") || !strings.Contains(expNotifs[0].Message, "QRIS Manual") {
		t.Fatalf("expected 1 expired notif mentioning QRIS Manual, got %+v", expNotifs)
	}
	var expEmails []models.EmailJob
	db.Where("reference_id = ?", fmt.Sprintf("sub_expired_%d", order.ID)).Find(&expEmails)
	if len(expEmails) != 1 || !strings.Contains(expEmails[0].BodyHTML, "KEDALUWARSA") || !strings.Contains(expEmails[0].BodyHTML, "Pembayaran Manual") {
		t.Fatalf("expected 1 expired email mentioning KEDALUWARSA & Pembayaran Manual, got %d", len(expEmails))
	}

	// Assert Audit Trail recorded ONCE
	var auditCount int64
	db.Model(&models.ActivityLog{}).Where("action = ? AND entity_title = ?", "billing.subscription_webhook_expired", order.OrderNumber).Count(&auditCount)
	if auditCount != 1 {
		t.Fatalf("expected 1 billing.subscription_webhook_expired audit log, got %d", auditCount)
	}
}

func TestAulaaWebhookAndSync_FailedDispatchesOnce_ConditionalManualAndFinanceFacet(t *testing.T) {
	db, user, store := setupAulaaCheckoutFlowDB(t)
	webhookSecret := "test_failed_webhook_secret_64chars"
	// Gateway-only mode: manual payment DISABLED -> ZERO mention of "Pembayaran Manual" allowed!
	for k, v := range map[string]string{
		"aulaa_webhook_secret":           webhookSecret,
		"payment_system_mode":            "gateway_aulaa",
		"payment_gateway_aulaa_enabled":  "1",
		"payment_manual_enabled":         "0",
		"payment_manual_qris_enabled":    "0",
		"payment_manual_bank_enabled":    "0",
		"payment_manual_ewallet_enabled": "0",
	} {
		var s models.Setting
		db.Where("key = ?", k).Assign(models.Setting{Key: k, Value: v}).FirstOrCreate(&s)
	}

	order := models.SubscriptionOrder{
		OrderNumber:      "INV-SUB-WEBHOOK-FAIL-001",
		StoreID:          store.ID,
		UserID:           user.ID,
		PlanCode:         "pro_business",
		DurationMonths:   1,
		OriginalAmount:   security.MoneyFromRupiah(99000),
		FinalAmount:      security.MoneyFromRupiah(99000),
		PaymentMode:      "gateway_aulaa",
		PaymentMethod:    "dana",
		PaymentStatus:    "pending",
		GatewayProvider:  "aulaa",
		GatewayReference: "pay_aulaa_fail_001",
	}
	if err := db.Create(&order).Error; err != nil {
		t.Fatalf("create pending order: %v", err)
	}

	payH := NewPaymentHandler(db)
	app := fiber.New()
	app.Post("/api/payments/webhook/aulaa", payH.HandleAulaaWebhook)

	body := []byte(`{"event":"payment.failed","data":{"id":"pay_aulaa_fail_001","order_id":"INV-SUB-WEBHOOK-FAIL-001","amount":99000,"status":"failed","payment_method":"dana"}}`)
	req := httptest.NewRequest(http.MethodPost, "/api/payments/webhook/aulaa", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Webhook-Signature", signTestAulaaBody(body, webhookSecret))
	resp, err := app.Test(req, 10000)
	if err != nil || resp.StatusCode != fiber.StatusOK {
		t.Fatalf("failed webhook error: err=%v status=%v", err, resp)
	}

	var failNotifs []models.Notification
	db.Where("id = ?", fmt.Sprintf("notif_sub_failed_%d", order.ID)).Find(&failNotifs)
	if len(failNotifs) != 1 {
		t.Fatalf("expected 1 failed notif, got %d", len(failNotifs))
	}
	if strings.Contains(failNotifs[0].Message, "Pembayaran Manual") || strings.Contains(failNotifs[0].DetailContent, "Pembayaran Manual") {
		t.Fatalf("gateway-only failed notif must NOT mention Pembayaran Manual: %q", failNotifs[0].Message)
	}

	var failEmails []models.EmailJob
	db.Where("reference_id = ?", fmt.Sprintf("sub_failed_%d", order.ID)).Find(&failEmails)
	if len(failEmails) != 1 || !strings.Contains(failEmails[0].BodyHTML, "GAGAL DIPROSES") {
		t.Fatalf("expected 1 failed email with GAGAL DIPROSES, got %d", len(failEmails))
	}
	if strings.Contains(failEmails[0].BodyHTML, "Pembayaran Manual") {
		t.Fatalf("gateway-only failed email must NOT mention Pembayaran Manual")
	}

	// Assert financeStatusSQL buckets 'failed' under 'rejected' facet (never pending)
	var buckets []financeBucket
	if err := db.Table("subscription_orders AS o").
		Select(financeStatusSQL+" AS state, "+financeChannelSQL+" AS kind, o.payment_status AS raw, count(*) AS n").
		Where("o.order_number = ?", order.OrderNumber).
		Group("1,2,3").
		Scan(&buckets).Error; err != nil {
		t.Fatalf("financeStatusSQL scan failed: %v", err)
	}
	if len(buckets) != 1 || buckets[0].State != "rejected" || buckets[0].Kind != "gateway_aulaa" {
		t.Fatalf("expected failed order bucketed under state=rejected kind=gateway_aulaa, got %+v", buckets)
	}
	agg := (financeQuery{Page: 1, Limit: 10, Status: "rejected"}).aggregate(buckets, "channel")
	if agg.Summary["rejected"] != 1 || agg.Summary["pending"] != 0 {
		t.Fatalf("expected finance summary rejected=1 pending=0, got %+v", agg.Summary)
	}
}

func TestAulaaAdWebhook_ExpiredAndFailedDispatchOnce(t *testing.T) {
	db, user, store := setupAulaaCheckoutFlowDB(t)
	webhookSecret := "test_ad_exp_fail_secret_64chars"
	db.Create(&models.Setting{Key: "aulaa_webhook_secret", Value: webhookSecret})

	makeAd := func(code, ordNum, ref string) (models.AdCampaign, models.AdOrder) {
		c := models.AdCampaign{
			CampaignCode: code,
			StoreID:      store.ID,
			TargetType:   "store",
			TargetID:     uint64(store.ID),
			CampaignName: "Promo " + code,
			Status:       "pending_payment",
			BudgetAmount: security.MoneyFromRupiah(40000),
		}
		if err := db.Create(&c).Error; err != nil {
			t.Fatalf("create ad camp: %v", err)
		}
		o := models.AdOrder{
			OrderNumber:      ordNum,
			CampaignID:       c.ID,
			StoreID:          store.ID,
			UserID:           user.ID,
			SlotNameSnapshot: "Banner Atas",
			DurationDays:     5,
			OriginalAmount:   security.MoneyFromRupiah(40000),
			FinalAmount:      security.MoneyFromRupiah(40000),
			PaymentMode:      "gateway_aulaa",
			PaymentMethod:    "qris",
			PaymentStatus:    "pending",
			GatewayProvider:  "aulaa",
			GatewayReference: ref,
		}
		if err := db.Create(&o).Error; err != nil {
			t.Fatalf("create ad order: %v", err)
		}
		return c, o
	}

	campExp, ordExp := makeAd("CMP-EXP-1", "INV-AD-EXP-001", "pay_ad_exp_1")
	campFail, ordFail := makeAd("CMP-FAIL-1", "INV-AD-FAIL-001", "pay_ad_fail_1")

	payH := NewPaymentHandler(db)
	app := fiber.New()
	app.Post("/api/payments/webhook/aulaa", payH.HandleAulaaWebhook)

	for _, tc := range []struct {
		body string
	}{
		{`{"event":"payment.expired","data":{"id":"pay_ad_exp_1","order_id":"INV-AD-EXP-001","amount":40000,"status":"expired","payment_method":"qris"}}`},
		{`{"event":"payment.failed","data":{"id":"pay_ad_fail_1","order_id":"INV-AD-FAIL-001","amount":40000,"status":"failed","payment_method":"dana"}}`},
	} {
		raw := []byte(tc.body)
		req := httptest.NewRequest(http.MethodPost, "/api/payments/webhook/aulaa", bytes.NewReader(raw))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Webhook-Signature", signTestAulaaBody(raw, webhookSecret))
		resp, err := app.Test(req, 10000)
		if err != nil || resp.StatusCode != fiber.StatusOK {
			t.Fatalf("ad webhook failed: err=%v status=%v", err, resp)
		}
	}

	var c1, c2 models.AdCampaign
	db.First(&c1, campExp.ID)
	db.First(&c2, campFail.ID)
	if c1.Status != "cancelled" || c2.Status != "cancelled" {
		t.Fatalf("expected both ad campaigns cancelled, got %q and %q", c1.Status, c2.Status)
	}
	var nExp, eExp, nFail, eFail int64
	db.Model(&models.Notification{}).Where("id = ?", fmt.Sprintf("notif_ad_expired_%d", ordExp.ID)).Count(&nExp)
	db.Model(&models.EmailJob{}).Where("reference_id = ?", fmt.Sprintf("ad_expired_%d", ordExp.ID)).Count(&eExp)
	db.Model(&models.Notification{}).Where("id = ?", fmt.Sprintf("notif_ad_failed_%d", ordFail.ID)).Count(&nFail)
	db.Model(&models.EmailJob{}).Where("reference_id = ?", fmt.Sprintf("ad_failed_%d", ordFail.ID)).Count(&eFail)
	if nExp != 1 || eExp != 1 || nFail != 1 || eFail != 1 {
		t.Fatalf("expected 1 notif & 1 email each for expired/failed ads; got exp=(%d,%d) fail=(%d,%d)", nExp, eExp, nFail, eFail)
	}
}
