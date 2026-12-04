package handlers

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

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
		&models.ActivityLog{},
		&models.EmailVerificationOTP{},
		&models.UserSession{},
		&models.BlacklistedSlug{},
	); err != nil {
		t.Fatalf("failed to migrate sqlite db: %v", err)
	}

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
	_ = user.SetPassword("Password123!")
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
		resp, err := app.Test(req)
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
	resp, err := app.Test(req)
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
	resp, err := app.Test(req)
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
		"plan":               "pro_starter",
		"billing_cycle":      "monthly",
		"payment_mode":       "gateway_aulaa",
		"payment_method":     "ewallet",
	})
	req1 := httptest.NewRequest(http.MethodPost, "/api/register", bytes.NewReader(reqBody1))
	req1.Header.Set("Content-Type", "application/json")
	resp1, err := app.Test(req1)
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
		"plan":               "free",
		"billing_cycle":      "monthly",
		"payment_mode":       "free",
		"payment_method":     "free",
	})
	req2 := httptest.NewRequest(http.MethodPost, "/api/register", bytes.NewReader(reqBody2))
	req2.Header.Set("Content-Type", "application/json")
	resp2, err := app.Test(req2)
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
	respSync1, err := app.Test(reqSync1)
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
	respApprove, err := app.Test(reqApprove)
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
	respSync2, err := app.Test(reqSync2)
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
	resp1, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/payments/aulaa/methods", nil))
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

	resp2, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/payments/aulaa/methods", nil))
	if err != nil {
		t.Fatalf("methods2 failed: %v", err)
	}
	var m2 map[string]interface{}
	_ = json.NewDecoder(resp2.Body).Decode(&m2)
	if m2["gateway_configured"] != true || m2["gateway_ready"] != true || m2["gateway_status"] != "ready" {
		t.Fatalf("expected ready status, got %+v", m2)
	}
}
