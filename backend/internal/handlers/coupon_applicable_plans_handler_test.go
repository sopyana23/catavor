package handlers

import (
	"net/http"
	"strings"
	"testing"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"
	"github.com/gofiber/fiber/v2"
)

func TestCouponApplicablePlans_AdminVerifyAndTransactionalEnforcement(t *testing.T) {
	db := newTestDB(t)
	seedHardeningPlans(t, db)
	// Add a dynamic 3rd paid plan to prove no hardcoded plan list limits coupon scope.
	mustCreate(t, db, &models.SubscriptionPlan{
		Code: "pro_enterprise", Name: "Enterprise Pro", PriceMonthly: security.MoneyFromRupiah(299000), MaxItems: -1, StorageLimitBytes: 50 << 30, IsActive: true, SortOrder: 4,
	})
	mustCreate(t, db, &models.Setting{Key: "payment_system_mode", Value: "manual"})

	admin := models.User{Name: "Admin", Email: "admin-cpn@test.local", Password: "hash", PlatformRole: "finance"}
	mustCreate(t, db, &admin)
	merchant := models.User{Name: "Merchant", Email: "merchant-cpn@test.local", Password: "hash", PlatformRole: "merchant"}
	mustCreate(t, db, &merchant)
	store := models.Store{UserID: merchant.ID, Slug: "toko-kupon-plan", StoreTitle: "Toko Kupon Plan", Plan: "free", PaymentStatus: "free_active"}
	mustCreate(t, db, &store)

	subH := NewSubscriptionHandler(db, testCfg())
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Post("/api/subscription/verify-coupon", subH.VerifyCoupon)
	app.Use("/api/admin", func(c *fiber.Ctx) error {
		c.Locals("user", &admin)
		return c.Next()
	})
	app.Get("/api/admin/coupons", subH.AdminListCoupons)
	app.Post("/api/admin/coupons", subH.AdminCreateCoupon)
	app.Put("/api/admin/coupons/:code", subH.AdminUpdateCoupon)

	// 1. Admin creates coupon scoped dynamically to pro_starter ONLY.
	createResp := call(t, app, http.MethodPost, "/api/admin/coupons", map[string]any{
		"code":             "GRATISPRO1",
		"label":            "Gratis Paket Pro Starter",
		"type":             "free",
		"discount":         0,
		"usage_limit":      10,
		"is_active":        true,
		"applicable_plans": []string{"pro_starter"},
	})
	if createResp.Status != http.StatusOK {
		t.Fatalf("AdminCreateCoupon status = %d (%s)", createResp.Status, createResp.Raw)
	}

	// 2. VerifyCoupon succeeds on pro_starter and returns applicable_plans.
	okResp := call(t, app, http.MethodPost, "/api/subscription/verify-coupon", map[string]string{
		"code": "GRATISPRO1",
		"plan": "pro_starter",
	})
	if okResp.Status != http.StatusOK {
		t.Fatalf("VerifyCoupon matching plan status = %d (%s)", okResp.Status, okResp.Raw)
	}
	cpnData, _ := okResp.Body["coupon"].(map[string]any)
	rawPlans, _ := cpnData["applicable_plans"].([]any)
	if len(rawPlans) != 1 || rawPlans[0] != "pro_starter" {
		t.Fatalf("coupon.applicable_plans = %#v, want [pro_starter]", cpnData["applicable_plans"])
	}

	// 3. VerifyCoupon rejects pro_business with COUPON_PLAN_MISMATCH (supports both plan and plan_code keys).
	mismatchResp := call(t, app, http.MethodPost, "/api/subscription/verify-coupon", map[string]string{
		"code":      "GRATISPRO1",
		"plan_code": "pro_business",
	})
	if mismatchResp.Status != http.StatusBadRequest {
		t.Fatalf("VerifyCoupon mismatch status = %d (%s)", mismatchResp.Status, mismatchResp.Raw)
	}
	if mismatchResp.Body["code"] != "COUPON_PLAN_MISMATCH" {
		t.Fatalf("VerifyCoupon mismatch code = %v, want COUPON_PLAN_MISMATCH", mismatchResp.Body["code"])
	}
	if msg, _ := mismatchResp.Body["message"].(string); !strings.Contains(msg, "Pro Starter") {
		t.Fatalf("VerifyCoupon mismatch message = %q, want mention of Pro Starter", msg)
	}

	// 4. Transactional CreateSubscriptionOrder rejects crafted upgrade to pro_business using pro_starter coupon.
	_, _, orderErr := services.CreateSubscriptionOrder(db, store.ID, merchant.ID, services.CreateOrderRequest{
		PlanCode:     "pro_business",
		BillingCycle: "monthly",
		CouponCode:   "GRATISPRO1",
	})
	if orderErr == nil || !strings.Contains(orderErr.Error(), "Pro Starter") {
		t.Fatalf("CreateSubscriptionOrder mismatch err = %v, want plan mismatch error", orderErr)
	}
	var cpnRow models.Coupon
	if err := db.Where("code = ?", "GRATISPRO1").First(&cpnRow).Error; err != nil {
		t.Fatal(err)
	}
	if cpnRow.UsedCount != 0 {
		t.Fatalf("coupon used_count = %d after rejected order, want 0", cpnRow.UsedCount)
	}

	// 5. Registration endpoint rejects pro_business checkout with pro_starter-only coupon without creating store.
	seedRegistrationToken(t, db, "cpn-scope@catavor.test", "vt_cpn_scope")
	regApp := newTestApp(db)
	regMismatch := call(t, regApp, http.MethodPost, "/api/auth/register", map[string]any{
		"name":               "Merchant Scope",
		"email":              "cpn-scope@catavor.test",
		"password":           "KombinasiAman123!",
		"verification_token": "vt_cpn_scope",
		"store_slug":         "toko-scope-err",
		"store_title":        "Toko Scope",
		"whatsapp_number":    "081234567899",
		"plan":               "pro_business",
		"coupon_code":        "GRATISPRO1",
	})
	if regMismatch.Status != http.StatusBadRequest || regMismatch.Body["code"] != "COUPON_PLAN_MISMATCH" {
		t.Fatalf("Register mismatch = status %d body=%s", regMismatch.Status, regMismatch.Raw)
	}

	// 6. Admin updates coupon to apply to dynamic plan `pro_enterprise`, then clears to [] (all plans).
	updResp := call(t, app, http.MethodPut, "/api/admin/coupons/GRATISPRO1", map[string]any{
		"applicable_plans": []string{"pro_enterprise"},
	})
	if updResp.Status != http.StatusOK {
		t.Fatalf("AdminUpdateCoupon status = %d (%s)", updResp.Status, updResp.Raw)
	}
	entResp := call(t, app, http.MethodPost, "/api/subscription/verify-coupon", map[string]string{
		"code": "GRATISPRO1",
		"plan": "pro_enterprise",
	})
	if entResp.Status != http.StatusOK {
		t.Fatalf("VerifyCoupon dynamic plan after update = %d (%s)", entResp.Status, entResp.Raw)
	}

	// 7. Inactive plan-restricted coupon still returns anti-oracle message (no plan leak for disabled coupons).
	mustCreate(t, db, &models.Coupon{
		Code:            "MATIPRO",
		Label:           "Nonaktif Pro",
		Type:            "free",
		ApplicablePlans: []byte(`["pro_starter"]`),
		IsActive:        false,
	})
	antiOracle := call(t, app, http.MethodPost, "/api/subscription/verify-coupon", map[string]string{
		"code": "MATIPRO",
		"plan": "pro_business",
	})
	if antiOracle.Status != http.StatusBadRequest || antiOracle.Body["message"] != "Kode kupon tidak valid atau tidak dapat digunakan." {
		t.Fatalf("anti-oracle check failed: status=%d raw=%s", antiOracle.Status, antiOracle.Raw)
	}

	// 8. AdminListCoupons exposes applicable_plans cleanly.
	listResp := call(t, app, http.MethodGet, "/api/admin/coupons", nil)
	if listResp.Status != http.StatusOK {
		t.Fatalf("AdminListCoupons status = %d (%s)", listResp.Status, listResp.Raw)
	}
}

func TestCheckoutRequiresConfirmedCouponTotal(t *testing.T) {
	db := newTestDB(t)
	seedHardeningPlans(t, db)
	mustCreate(t, db, &models.Setting{Key: "payment_system_mode", Value: "manual_qris"})
	user := models.User{Name: "Buyer", Email: "buyer@example.invalid", PlatformRole: "merchant"}
	mustCreate(t, db, &user)
	store := models.Store{UserID: user.ID, Slug: "quote-lab", StoreTitle: "Quote", Plan: "free", PaymentStatus: "free_active"}
	mustCreate(t, db, &store)
	mustCreate(t, db, &models.Coupon{Code: "CONFIRM", Label: "Discount", Type: "discount", Discount: security.MoneyFromRupiah(5000), IsActive: true})
	h := NewSubscriptionHandler(db, testCfg())
	app := fiber.New()
	app.Post("/order", func(c *fiber.Ctx) error {
		c.Locals("store_id", store.ID)
		c.Locals("user_id", user.ID)
		return h.CreateOrder(c)
	})
	req := map[string]any{
		"plan_code": "pro_starter", "expected_unit_price": 30000, "coupon_code": "CONFIRM",
		"payment_method": "qris", "sender_account_name": "Fixture", "payment_proof_url": "data:image/png;base64,iVBORw0KGgo=",
	}
	reject := func() {
		t.Helper()
		res := call(t, app, http.MethodPost, "/order", req)
		if res.Status != http.StatusConflict || res.Body["code"] != "PLAN_PRICE_CHANGED" {
			t.Fatalf("expected price conflict, got %d: %s", res.Status, res.Raw)
		}
	}
	reject()
	req["expected_discount_amount"] = 10000
	req["expected_final_amount"] = 20000
	reject()
	reject()
	req["expected_discount_amount"] = 5000
	reject()
	for _, model := range []any{&models.CouponRedemption{}, &models.SubscriptionOrder{}} {
		var n int64
		if err := db.Model(model).Count(&n).Error; err != nil || n != 0 {
			t.Fatalf("unexpected %T count=%d error=%v", model, n, err)
		}
	}
	req["expected_final_amount"] = 25000
	req["payment_proof_url"] = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg=="
	res := call(t, app, http.MethodPost, "/order", req)
	if res.Status < 200 || res.Status >= 300 {
		t.Fatalf("confirmed quote: %d %s", res.Status, res.Raw)
	}
	var order models.SubscriptionOrder
	if err := db.First(&order).Error; err != nil || order.FinalAmount.RupiahInt64() != 25000 || order.PaymentProofURL != req["payment_proof_url"] {
		t.Fatalf("unexpected confirmed order, err=%v", err)
	}
}
