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

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func setupTestDBForPayment(t *testing.T) *gorm.DB {
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatalf("failed to open in-memory db: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.SubscriptionPlan{},
		&models.SubscriptionOrder{},
		&models.Setting{},
		&models.ActivityLog{},
	); err != nil {
		t.Fatalf("migration failed: %v", err)
	}

	// Seed settings
	db.Create(&models.Setting{Key: "aulaa_webhook_secret", Value: "test_secret_123"})
	db.Create(&models.Setting{Key: "payment_system_mode", Value: "gateway_aulaa"})

	// Seed subscription plan
	db.Create(&models.SubscriptionPlan{
		Code:         "pro_starter",
		Name:         "Pro Starter",
		PriceMonthly: security.MoneyFromRupiah(50000),
		IsActive:     true,
	})

	// Seed user & store
	user := models.User{Email: "merchant@test.com", Name: "Test Merchant"}
	db.Create(&user)

	store := models.Store{UserID: user.ID, Slug: "test-store", StoreTitle: "Test Store", Plan: "free", PlanStatus: "active"}
	db.Create(&store)

	return db
}

func TestPaymentHandler_HandleAulaaWebhook(t *testing.T) {
	db := setupTestDBForPayment(t)
	handler := NewPaymentHandler(db)

	app := fiber.New()
	app.Post("/api/webhooks/payment/aulaa", handler.HandleAulaaWebhook)

	// Create a pending subscription order
	order := models.SubscriptionOrder{
		StoreID:       1,
		UserID:        1,
		OrderNumber:   "INV-SUB-TEST-001",
		PlanCode:      "pro_starter",
		PaymentStatus: "pending",
		FinalAmount:   security.MoneyFromRupiah(50000),
	}
	db.Create(&order)

	secret := "test_secret_123"
	payloadMap := map[string]interface{}{
		"order_id":       "INV-SUB-TEST-001",
		"amount":         50000,
		"currency":       "IDR",
		"country_code":   "ID",
		"status":         "paid",
		"payment_method": "qris",
	}
	payloadBytes, _ := json.Marshal(payloadMap)

	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(payloadBytes)
	validSig := hex.EncodeToString(mac.Sum(nil))

	t.Run("valid webhook should approve order and activate plan", func(t *testing.T) {
		req := httptest.NewRequest("POST", "/api/webhooks/payment/aulaa", bytes.NewBuffer(payloadBytes))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Webhook-Signature", validSig)

		resp, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("request failed: %v", err)
		}
		if resp.StatusCode != fiber.StatusOK {
			t.Errorf("status = %d, want 200", resp.StatusCode)
		}

		var updated models.SubscriptionOrder
		db.First(&updated, order.ID)
		if updated.PaymentStatus != "paid" {
			t.Errorf("order.PaymentStatus = %q, want 'paid'", updated.PaymentStatus)
		}
		if updated.PaidAt == nil {
			t.Errorf("order.PaidAt should not be nil")
		}
	})

	t.Run("invalid signature should be rejected with 401", func(t *testing.T) {
		req := httptest.NewRequest("POST", "/api/webhooks/payment/aulaa", bytes.NewBuffer(payloadBytes))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Webhook-Signature", "wrong_signature_hex")

		resp, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("request failed: %v", err)
		}
		if resp.StatusCode != fiber.StatusUnauthorized {
			t.Errorf("status = %d, want 401", resp.StatusCode)
		}
	})

	t.Run("missing signature header should be rejected with 401", func(t *testing.T) {
		req := httptest.NewRequest("POST", "/api/webhooks/payment/aulaa", bytes.NewBuffer(payloadBytes))
		req.Header.Set("Content-Type", "application/json")

		resp, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("request failed: %v", err)
		}
		if resp.StatusCode != fiber.StatusUnauthorized {
			t.Errorf("status = %d, want 401", resp.StatusCode)
		}
	})

	t.Run("underpayment should be rejected with 400 Bad Request", func(t *testing.T) {
		underpaidOrder := models.SubscriptionOrder{
			StoreID:       1,
			UserID:        1,
			OrderNumber:   "INV-SUB-UNDERPAID-001",
			PlanCode:      "pro_starter",
			PaymentStatus: "pending",
			FinalAmount:   security.MoneyFromRupiah(50000),
		}
		db.Create(&underpaidOrder)

		underpaidPayload := map[string]interface{}{
			"order_id":       "INV-SUB-UNDERPAID-001",
			"amount":         25000, // Kurang dari 50000
			"currency":       "IDR",
			"status":         "paid",
			"payment_method": "qris",
		}
		upBytes, _ := json.Marshal(underpaidPayload)
		upMac := hmac.New(sha256.New, []byte(secret))
		upMac.Write(upBytes)
		upSig := hex.EncodeToString(upMac.Sum(nil))

		req := httptest.NewRequest("POST", "/api/webhooks/payment/aulaa", bytes.NewBuffer(upBytes))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Webhook-Signature", upSig)

		resp, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("request failed: %v", err)
		}
		if resp.StatusCode != fiber.StatusBadRequest {
			t.Errorf("status = %d, want 400 for underpayment", resp.StatusCode)
		}
	})

	t.Run("unconfigured webhook secret should fail-closed with 503", func(t *testing.T) {
		// Clear secret from DB
		db.Model(&models.Setting{}).Where("key = ?", "aulaa_webhook_secret").Update("value", "")

		req := httptest.NewRequest("POST", "/api/webhooks/payment/aulaa", bytes.NewBuffer(payloadBytes))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Webhook-Signature", validSig)

		resp, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("request failed: %v", err)
		}
		if resp.StatusCode != fiber.StatusServiceUnavailable {
			t.Errorf("status = %d, want 503 when secret is unconfigured", resp.StatusCode)
		}

		// Restore secret
		db.Model(&models.Setting{}).Where("key = ?", "aulaa_webhook_secret").Update("value", secret)
	})
}

func TestPaymentHandler_SyncOrderStatus(t *testing.T) {
	db := setupTestDBForPayment(t)
	handler := NewPaymentHandler(db)

	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		c.Locals("store_id", uint(1))
		return c.Next()
	})
	app.Post("/api/subscription/orders/:id/sync", handler.SyncOrderStatus)

	paidOrder := models.SubscriptionOrder{
		StoreID:       1,
		UserID:        1,
		OrderNumber:   "ORD-SYNC-PAID-001",
		PlanCode:      "pro_starter",
		PaymentStatus: "paid",
		FinalAmount:   security.MoneyFromRupiah(50000),
	}
	db.Create(&paidOrder)

	t.Run("sync by numeric ID should return order and quota", func(t *testing.T) {
		req := httptest.NewRequest("POST", fmt.Sprintf("/api/subscription/orders/%d/sync", paidOrder.ID), nil)
		resp, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("request failed: %v", err)
		}
		if resp.StatusCode != fiber.StatusOK {
			t.Errorf("status = %d, want 200", resp.StatusCode)
		}
		var result map[string]interface{}
		_ = json.NewDecoder(resp.Body).Decode(&result)
		if result["success"] != true {
			t.Errorf("expected success = true, got %v", result["success"])
		}
	})

	t.Run("sync by order_number string should succeed and return order and quota", func(t *testing.T) {
		req := httptest.NewRequest("POST", "/api/subscription/orders/ORD-SYNC-PAID-001/sync", nil)
		resp, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("request failed: %v", err)
		}
		if resp.StatusCode != fiber.StatusOK {
			t.Errorf("status = %d, want 200", resp.StatusCode)
		}
		var result map[string]interface{}
		_ = json.NewDecoder(resp.Body).Decode(&result)
		if result["success"] != true {
			t.Errorf("expected success = true, got %v", result["success"])
		}
	})

	t.Run("sync by unauthorized store caller should return 404 anti-idor (N-41)", func(t *testing.T) {
		appDiffStore := fiber.New()
		appDiffStore.Use(func(c *fiber.Ctx) error {
			c.Locals("store_id", uint(999)) // Toko lain (penyusup)
			return c.Next()
		})
		appDiffStore.Post("/api/subscription/orders/:id/sync", handler.SyncOrderStatus)

		req := httptest.NewRequest("POST", fmt.Sprintf("/api/subscription/orders/%d/sync", paidOrder.ID), nil)
		resp, err := appDiffStore.Test(req, 10000)
		if err != nil {
			t.Fatalf("request failed: %v", err)
		}
		if resp.StatusCode != fiber.StatusNotFound {
			t.Errorf("status = %d, want 404 (anti-IDOR blocking)", resp.StatusCode)
		}
	})
}

func TestSubscriptionHandler_RejectAndApprove(t *testing.T) {
	db := setupTestDBForPayment(t)
	subHandler := NewSubscriptionHandler(db)

	app := fiber.New()
	app.Post("/api/admin/subscription/orders/:id/approve", func(c *fiber.Ctx) error {
		c.Locals("user_id", uint(99))
		c.Locals("email", "admin@test.com")
		return subHandler.ApproveOrder(c)
	})
	app.Post("/api/admin/subscription/orders/:id/reject", func(c *fiber.Ctx) error {
		c.Locals("user_id", uint(99))
		c.Locals("email", "admin@test.com")
		return subHandler.RejectOrder(c)
	})
	app.Put("/api/admin/subscription/orders/:id", func(c *fiber.Ctx) error {
		c.Locals("user_id", uint(99))
		c.Locals("email", "admin@test.com")
		return subHandler.AdminUpdateOrder(c)
	})

	t.Run("reject order with reason", func(t *testing.T) {
		order := models.SubscriptionOrder{
			StoreID:       1,
			UserID:        1,
			OrderNumber:   "INV-SUB-REJECT-01",
			PlanCode:      "pro_starter",
			PaymentStatus: "pending_verification",
			FinalAmount:   security.MoneyFromRupiah(50000),
		}
		db.Create(&order)

		body := bytes.NewBufferString(`{"reason": "Bukti transfer buram dan tidak terbaca."}`)
		req := httptest.NewRequest("POST", "/api/admin/subscription/orders/1/reject", body)
		req.Header.Set("Content-Type", "application/json")

		resp, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("request failed: %v", err)
		}
		if resp.StatusCode != fiber.StatusOK {
			t.Errorf("status = %d, want 200", resp.StatusCode)
		}

		var updated models.SubscriptionOrder
		db.First(&updated, order.ID)
		if updated.PaymentStatus != "rejected" {
			t.Errorf("status = %q, want 'rejected'", updated.PaymentStatus)
		}
		if updated.RejectionReason != "Bukti transfer buram dan tidak terbaca." {
			t.Errorf("reason = %q, want 'Bukti transfer buram dan tidak terbaca.'", updated.RejectionReason)
		}
	})

	t.Run("PUT compatibility endpoint sets active", func(t *testing.T) {
		order := models.SubscriptionOrder{
			StoreID:        1,
			UserID:         1,
			OrderNumber:    "INV-SUB-PUT-01",
			PlanCode:       "pro_starter",
			DurationMonths: 1,
			PaymentStatus:  "pending_verification",
			FinalAmount:    security.MoneyFromRupiah(50000),
		}
		db.Create(&order)

		body := bytes.NewBufferString(`{"status": "active"}`)
		req := httptest.NewRequest("PUT", "/api/admin/subscription/orders/2", body)
		req.Header.Set("Content-Type", "application/json")

		resp, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("request failed: %v", err)
		}
		if resp.StatusCode != fiber.StatusOK {
			t.Errorf("status = %d, want 200", resp.StatusCode)
		}

		var updated models.SubscriptionOrder
		db.First(&updated, order.ID)
		if updated.PaymentStatus != "paid" {
			t.Errorf("status = %q, want 'paid'", updated.PaymentStatus)
		}
	})
}

func TestPaymentHandler_TestAulaaConnection(t *testing.T) {
	db := setupTestDBForPayment(t)
	handler := NewPaymentHandler(db)

	app := fiber.New()
	app.Post("/api/admin/payments/aulaa/test-connection", handler.TestAulaaConnection)

	t.Run("empty API key returns 400 Bad Request", func(t *testing.T) {
		req := httptest.NewRequest("POST", "/api/admin/payments/aulaa/test-connection", bytes.NewBufferString(`{"api_key": ""}`))
		req.Header.Set("Content-Type", "application/json")
		resp, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("request failed: %v", err)
		}
		if resp.StatusCode != fiber.StatusBadRequest {
			t.Errorf("status = %d, want 400", resp.StatusCode)
		}
	})
}

func signPaymentWebhookBody(secret string, body []byte) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(body)
	return hex.EncodeToString(mac.Sum(nil))
}

func TestPaymentHandler_AdOrderWebhookAndUnderpayment_A911(t *testing.T) {
	db := setupTestDBForPayment(t)
	if err := db.AutoMigrate(&models.AdSlot{}, &models.AdCampaign{}, &models.AdOrder{}); err != nil {
		t.Fatalf("automigrate ads: %v", err)
	}
	handler := NewPaymentHandler(db)
	app := fiber.New()
	app.Post("/api/webhooks/payment/aulaa", handler.HandleAulaaWebhook)

	secret := "test_secret_123"
	slot := models.AdSlot{SlotCode: "home_spot", Name: "Spotlight", DefaultRatePerDay: security.MoneyFromRupiah(25000), IsActive: true}
	mustCreate(t, db, &slot)

	now := time.Now().UTC()
	camp := models.AdCampaign{
		CampaignCode: "CMP-WH-01",
		StoreID:      1,
		AdSlotID:     slot.ID,
		TargetType:   "store",
		TargetID:     1,
		CampaignName: "Promo Webhook",
		StartAt:      now,
		EndAt:        now.Add(48 * time.Hour),
		Status:       "pending_payment",
		BudgetAmount: security.MoneyFromRupiah(50000),
	}
	mustCreate(t, db, &camp)

	adOrder := models.AdOrder{
		OrderNumber:          "INV-AD-WH-001",
		CampaignID:           camp.ID,
		StoreID:              1,
		UserID:               1,
		SlotNameSnapshot:     "Spotlight",
		PricingModelSnapshot: "flat_daily",
		DurationDays:         2,
		OriginalAmount:       security.MoneyFromRupiah(50000),
		FinalAmount:          security.MoneyFromRupiah(50000),
		PaymentMethod:        "qris",
		PaymentStatus:        "pending",
	}
	mustCreate(t, db, &adOrder)

	t.Run("underpayment_rejected_400_keeps_campaign_pending", func(t *testing.T) {
		body, _ := json.Marshal(map[string]any{
			"order_id": "INV-AD-WH-001",
			"amount":   49999.50,
			"status":   "paid",
		})
		req := httptest.NewRequest(http.MethodPost, "/api/webhooks/payment/aulaa", bytes.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Webhook-Signature", signPaymentWebhookBody(secret, body))
		resp, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("req: %v", err)
		}
		_ = resp.Body.Close()
		if resp.StatusCode != http.StatusBadRequest {
			t.Fatalf("status = %d, want 400", resp.StatusCode)
		}
		var reloadOrd models.AdOrder
		db.First(&reloadOrd, adOrder.ID)
		if reloadOrd.PaymentStatus != "pending" {
			t.Errorf("adOrder status = %q, want pending", reloadOrd.PaymentStatus)
		}
	})

	t.Run("exact_paid_activates_campaign_and_duplicate_is_idempotent", func(t *testing.T) {
		body, _ := json.Marshal(map[string]any{
			"order_id":       "INV-AD-WH-001",
			"amount":         50000,
			"status":         "paid",
			"payment_method": "QRIS",
		})
		for i := 0; i < 2; i++ {
			req := httptest.NewRequest(http.MethodPost, "/api/webhooks/payment/aulaa", bytes.NewReader(body))
			req.Header.Set("Content-Type", "application/json")
			req.Header.Set("X-Webhook-Signature", signPaymentWebhookBody(secret, body))
			resp, err := app.Test(req, 10000)
			if err != nil {
				t.Fatalf("req #%d: %v", i+1, err)
			}
			_ = resp.Body.Close()
			if resp.StatusCode != http.StatusOK {
				t.Fatalf("req #%d status = %d, want 200", i+1, resp.StatusCode)
			}
		}
		var reloadCamp models.AdCampaign
		db.First(&reloadCamp, camp.ID)
		if reloadCamp.Status != "active" {
			t.Errorf("campaign status = %q, want active", reloadCamp.Status)
		}
		var reloadOrd models.AdOrder
		db.First(&reloadOrd, adOrder.ID)
		if reloadOrd.PaymentStatus != "paid" || reloadOrd.PaymentMethod != "qris" {
			t.Errorf("adOrder = %q/%q, want paid/qris", reloadOrd.PaymentStatus, reloadOrd.PaymentMethod)
		}
	})

	t.Run("expired_webhook_cancels_pending_ad_and_unknown_returns_404", func(t *testing.T) {
		camp2 := models.AdCampaign{
			CampaignCode: "CMP-WH-02",
			StoreID:      1,
			AdSlotID:     slot.ID,
			TargetType:   "store",
			TargetID:     1,
			CampaignName: "Promo Expired",
			StartAt:      now,
			EndAt:        now.Add(24 * time.Hour),
			Status:       "pending_payment",
			BudgetAmount: security.MoneyFromRupiah(25000),
		}
		mustCreate(t, db, &camp2)
		ord2 := models.AdOrder{
			OrderNumber:          "INV-AD-WH-002",
			CampaignID:           camp2.ID,
			StoreID:              1,
			UserID:               1,
			SlotNameSnapshot:     "Spotlight",
			PricingModelSnapshot: "flat_daily",
			DurationDays:         1,
			OriginalAmount:       security.MoneyFromRupiah(25000),
			FinalAmount:          security.MoneyFromRupiah(25000),
			PaymentStatus:        "pending",
		}
		mustCreate(t, db, &ord2)

		expBody, _ := json.Marshal(map[string]any{"order_id": "INV-AD-WH-002", "status": "expired"})
		req := httptest.NewRequest(http.MethodPost, "/api/webhooks/payment/aulaa", bytes.NewReader(expBody))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Webhook-Signature", signPaymentWebhookBody(secret, expBody))
		res, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("req: %v", err)
		}
		_ = res.Body.Close()
		if res.StatusCode != http.StatusOK {
			t.Fatalf("expired webhook status = %d, want 200", res.StatusCode)
		}
		var reloadCamp2 models.AdCampaign
		db.First(&reloadCamp2, camp2.ID)
		if reloadCamp2.Status != "cancelled" {
			t.Errorf("expired campaign status = %q, want cancelled", reloadCamp2.Status)
		}

		missBody, _ := json.Marshal(map[string]any{"order_id": "INV-NOT-FOUND", "status": "paid"})
		missReq := httptest.NewRequest(http.MethodPost, "/api/webhooks/payment/aulaa", bytes.NewReader(missBody))
		missReq.Header.Set("Content-Type", "application/json")
		missReq.Header.Set("X-Webhook-Signature", signPaymentWebhookBody(secret, missBody))
		missRes, err := app.Test(missReq, 10000)
		if err != nil {
			t.Fatalf("miss req: %v", err)
		}
		_ = missRes.Body.Close()
		if missRes.StatusCode != http.StatusNotFound {
			t.Errorf("unknown order status = %d, want 404", missRes.StatusCode)
		}
	})
}

func TestPaymentHandler_SyncOrderStatus_AuthIDORAndMockGateway(t *testing.T) {
	t.Setenv("AULAA_ALLOW_LOCAL_HTTP", "true")

	db := setupTestDBForPayment(t)
	if err := db.AutoMigrate(&models.Notification{}, &models.Product{}); err != nil {
		t.Fatalf("automigrate extra models: %v", err)
	}
	mustCreate(t, db, &models.SubscriptionPlan{Code: "free", Name: "Free", MaxItems: 15, StorageLimitBytes: 100 << 20, IsActive: true})

	gatewayStatus := "paid"
	gatewayAmount := 50000.0
	gatewayHTTPCode := http.StatusOK
	mockGW := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if gatewayHTTPCode != http.StatusOK {
			w.WriteHeader(gatewayHTTPCode)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = fmt.Fprintf(w, `{"id":%q,"status":%q,"amount":%.2f,"payment_method":"qris"}`,
			strings.TrimPrefix(r.URL.Path, "/payments/"), gatewayStatus, gatewayAmount)
	}))
	defer mockGW.Close()

	mustCreate(t, db, &models.Setting{Key: "aulaa_base_url", Value: mockGW.URL})
	mustCreate(t, db, &models.Setting{Key: "aulaa_api_key", Value: "aulaa_test_live_key"})

	otherOwner := models.User{Email: "other-m@test.com", Name: "Other Merchant", PlatformRole: "merchant"}
	staffNoPerm := models.User{Email: "staff-noperm@test.com", Name: "Staff Support", PlatformRole: "support"}
	mustCreate(t, db, &otherOwner)
	mustCreate(t, db, &staffNoPerm)
	otherStore := models.Store{UserID: otherOwner.ID, Slug: "other-store", StoreTitle: "Other Store", Plan: "free"}
	mustCreate(t, db, &otherStore)

	manualOrd := models.SubscriptionOrder{
		StoreID: 1, UserID: 1, OrderNumber: "INV-SYNC-MANUAL", PlanCode: "pro_starter",
		DurationMonths: 1, PaymentStatus: "pending", FinalAmount: security.MoneyFromRupiah(50000),
	}
	gwOrd := models.SubscriptionOrder{
		StoreID: 1, UserID: 1, OrderNumber: "INV-SYNC-GW", PlanCode: "pro_starter",
		DurationMonths: 1, PaymentStatus: "pending", GatewayProvider: "aulaa",
		GatewayReference: "pay_ref_001", FinalAmount: security.MoneyFromRupiah(50000),
	}
	mustCreate(t, db, &manualOrd)
	mustCreate(t, db, &gwOrd)

	h := NewPaymentHandler(db)
	makeApp := func(user *models.User, storeID uint) *fiber.App {
		app := fiber.New()
		app.Post("/sync/:id", func(c *fiber.Ctx) error {
			if user != nil {
				c.Locals("user", user)
			}
			if storeID > 0 {
				c.Locals("store_id", storeID)
			}
			return h.SyncOrderStatus(c)
		})
		return app
	}

	// nil DB -> 503
	nilRes, _ := fiber.New().Test(httptest.NewRequest(http.MethodGet, "/", nil))
	if nilRes != nil {
		_ = nilRes.Body.Close()
	}
	nilApp := fiber.New()
	nilApp.Post("/sync/:id", NewPaymentHandler(nil).SyncOrderStatus)
	r503, err := nilApp.Test(httptest.NewRequest(http.MethodPost, "/sync/1", nil), 10000)
	if err != nil {
		t.Fatalf("nil db req: %v", err)
	}
	_ = r503.Body.Close()
	if r503.StatusCode != http.StatusServiceUnavailable {
		t.Errorf("nil db status = %d, want 503", r503.StatusCode)
	}

	// IDOR cross-tenant by merchant B -> 404
	rIDOR, _ := makeApp(&otherOwner, otherStore.ID).Test(httptest.NewRequest(http.MethodPost, "/sync/INV-SYNC-GW", nil))
	_ = rIDOR.Body.Close()
	if rIDOR.StatusCode != http.StatusNotFound {
		t.Errorf("cross-tenant status = %d, want 404", rIDOR.StatusCode)
	}

	// Staff without finance permission -> 403
	rStaff, _ := makeApp(&staffNoPerm, 0).Test(httptest.NewRequest(http.MethodPost, "/sync/INV-SYNC-GW", nil))
	_ = rStaff.Body.Close()
	if rStaff.StatusCode != http.StatusForbidden {
		t.Errorf("staff no perm status = %d, want 403", rStaff.StatusCode)
	}

	// Manual order explicitly rejected from gateway sync -> 400 MANUAL_ORDER_NO_GATEWAY_SYNC
	rMan, _ := makeApp(&models.User{ID: 1, PlatformRole: "merchant"}, 1).Test(httptest.NewRequest(http.MethodPost, "/sync/INV-SYNC-MANUAL", nil))
	_ = rMan.Body.Close()
	if rMan.StatusCode != http.StatusBadRequest {
		t.Errorf("manual sync status = %d, want 400", rMan.StatusCode)
	}

	// Underpayment from gateway -> 400
	gatewayAmount = 40000
	rUnder, _ := makeApp(&models.User{ID: 1, PlatformRole: "merchant"}, 1).Test(httptest.NewRequest(http.MethodPost, "/sync/INV-SYNC-GW", nil))
	_ = rUnder.Body.Close()
	if rUnder.StatusCode != http.StatusBadRequest {
		t.Errorf("underpayment sync status = %d, want 400", rUnder.StatusCode)
	}

	// Gateway failure -> 502
	gatewayHTTPCode = http.StatusBadGateway
	r502, _ := makeApp(&models.User{ID: 1, PlatformRole: "merchant"}, 1).Test(httptest.NewRequest(http.MethodPost, "/sync/INV-SYNC-GW", nil))
	_ = r502.Body.Close()
	if r502.StatusCode != http.StatusBadGateway {
		t.Errorf("gateway fail sync status = %d, want 502", r502.StatusCode)
	}

	// Paid matching amount -> 200 & activates pro_starter plan on Store 1
	gatewayHTTPCode = http.StatusOK
	gatewayAmount = 50000
	rPaid, _ := makeApp(&models.User{ID: 1, PlatformRole: "merchant"}, 1).Test(httptest.NewRequest(http.MethodPost, "/sync/INV-SYNC-GW", nil))
	_ = rPaid.Body.Close()
	if rPaid.StatusCode != http.StatusOK {
		t.Errorf("paid sync status = %d, want 200", rPaid.StatusCode)
	}
	var st models.Store
	db.First(&st, 1)
	if st.Plan != "pro_starter" {
		t.Errorf("store.Plan = %q, want pro_starter", st.Plan)
	}
}
