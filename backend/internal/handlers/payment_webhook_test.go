package handlers

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func signAulaaWebhookBody(raw []byte, secret string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(raw)
	return hex.EncodeToString(mac.Sum(nil))
}

func setupAulaaWebhookTestApp(t *testing.T) (*fiber.App, *gorm.DB, models.Store) {
	t.Helper()
	db, err := gorm.Open(sqlite.Open("file::memory:?cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.SubscriptionPlan{},
		&models.SubscriptionOrder{},
		&models.AdSlot{},
		&models.AdCampaign{},
		&models.AdOrder{},
		&models.Setting{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	// Clean tables for shared in-memory SQLite isolation across test runs
	for _, tbl := range []string{"ad_orders", "ad_campaigns", "ad_slots", "subscription_orders", "subscription_plans", "stores", "users", "settings"} {
		db.Exec("DELETE FROM " + tbl)
	}

	user := models.User{
		Name:         "Merchant Aulaa Test",
		Email:        "aulaa-merchant@catavor.test",
		Password:     "hashed",
		PlatformRole: "merchant",
	}
	if err := db.Create(&user).Error; err != nil {
		t.Fatalf("create user: %v", err)
	}
	store := models.Store{
		UserID:     user.ID,
		StoreTitle: "Toko Uji Aulaa",
		Slug:       "toko-uji-aulaa",
		Plan:       "free",
		PlanStatus: "active",
	}
	if err := db.Create(&store).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}
	plans := []models.SubscriptionPlan{
		{Code: "free", Name: "Free", PriceMonthly: security.MoneyFromFloat(0), StorageLimitBytes: 100 << 20, MaxItems: 15, MaxImagesPerItem: 10, IsActive: true},
		{Code: "pro_starter", Name: "Pro Starter", PriceMonthly: security.MoneyFromFloat(50000), StorageLimitBytes: 2 << 30, MaxItems: 150, MaxImagesPerItem: 10, HasVerifiedBadge: true, HasPrioritySearch: true, IsActive: true},
	}
	for _, p := range plans {
		if err := db.Create(&p).Error; err != nil {
			t.Fatalf("create plan %s: %v", p.Code, err)
		}
	}

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	h := NewPaymentHandler(db)
	app.Post("/api/webhook/aulaa", h.HandleAulaaWebhook)
	return app, db, store
}

func sendSignedWebhook(t *testing.T, app *fiber.App, rawBody []byte, sig string) (*http.Response, map[string]interface{}) {
	t.Helper()
	req := httptest.NewRequest(http.MethodPost, "/api/webhook/aulaa", bytes.NewReader(rawBody))
	req.Header.Set("Content-Type", "application/json")
	if sig != "" {
		req.Header.Set("X-Webhook-Signature", sig)
	}
	resp, err := app.Test(req, -1)
	if err != nil {
		t.Fatalf("app.Test err=%v", err)
	}
	var parsed map[string]interface{}
	_ = json.NewDecoder(resp.Body).Decode(&parsed)
	_ = resp.Body.Close()
	return resp, parsed
}

func TestHandleAulaaWebhook_OfficialDocsSpec(t *testing.T) {
	app, db, store := setupAulaaWebhookTestApp(t)
	secret := "whsec_aulaa_test_secret_123456"

	subOrder := models.SubscriptionOrder{
		StoreID:        store.ID,
		UserID:         store.UserID,
		OrderNumber:    "INV-SUB-20261130-001",
		Type:           "upgrade",
		PlanCode:       "pro_starter",
		BillingCycle:   "monthly",
		DurationMonths: 1,
		OriginalAmount: security.MoneyFromFloat(50000),
		FinalAmount:    security.MoneyFromFloat(50000),
		PaymentMode:    "gateway_aulaa",
		PaymentStatus:  "pending",
	}
	if err := db.Create(&subOrder).Error; err != nil {
		t.Fatalf("create subOrder: %v", err)
	}

	rawPaid := []byte(`{"order_id":"INV-SUB-20261130-001","amount":50000,"currency":"IDR","country_code":"ID","status":"paid","payment_method":"qris","formatted_amount":"Rp 50.000","paid_at":"2026-06-27T07:15:32Z"}`)

	// 1. Missing webhook secret in DB -> 503
	resp, _ := sendSignedWebhook(t, app, rawPaid, signAulaaWebhookBody(rawPaid, secret))
	if resp.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("missing secret status=%d, want 503", resp.StatusCode)
	}

	// Configure webhook secret
	if err := db.Create(&models.Setting{Key: "aulaa_webhook_secret", Value: secret}).Error; err != nil {
		t.Fatalf("save secret setting: %v", err)
	}

	// 2. Invalid signature -> 401
	resp, _ = sendSignedWebhook(t, app, rawPaid, "deadbeef")
	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("invalid sig status=%d, want 401", resp.StatusCode)
	}

	// 3. Underpayment must be rejected with 400
	rawUnderpay := []byte(`{"order_id":"INV-SUB-20261130-001","amount":10000,"currency":"IDR","country_code":"ID","status":"paid","payment_method":"qris","formatted_amount":"Rp 10.000","paid_at":"2026-06-27T07:15:32Z"}`)
	resp, _ = sendSignedWebhook(t, app, rawUnderpay, signAulaaWebhookBody(rawUnderpay, secret))
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("underpayment status=%d, want 400", resp.StatusCode)
	}

	// 4. Valid paid webhook upgrades store plan, preserves paid_at, and returns received=true
	resp, body := sendSignedWebhook(t, app, rawPaid, signAulaaWebhookBody(rawPaid, secret))
	if resp.StatusCode != http.StatusOK || body["received"] != true || body["success"] != true {
		t.Fatalf("valid paid webhook status=%d body=%+v", resp.StatusCode, body)
	}
	var updatedSub models.SubscriptionOrder
	if err := db.First(&updatedSub, subOrder.ID).Error; err != nil {
		t.Fatalf("reload subOrder: %v", err)
	}
	if updatedSub.PaymentStatus != "paid" || updatedSub.PaymentMethod != "qris" {
		t.Fatalf("unexpected subOrder state: %+v", updatedSub)
	}
	wantPaidAt, _ := time.Parse(time.RFC3339, "2026-06-27T07:15:32Z")
	if updatedSub.PaidAt == nil || !updatedSub.PaidAt.UTC().Equal(wantPaidAt) {
		t.Fatalf("PaidAt=%v, want %v", updatedSub.PaidAt, wantPaidAt)
	}
	var updatedStore models.Store
	if err := db.First(&updatedStore, store.ID).Error; err != nil {
		t.Fatalf("reload store: %v", err)
	}
	if updatedStore.Plan != "pro_starter" {
		t.Fatalf("store.Plan=%q, want pro_starter", updatedStore.Plan)
	}

	// 5. Idempotent duplicate paid webhook -> 200 OK
	resp, body = sendSignedWebhook(t, app, rawPaid, signAulaaWebhookBody(rawPaid, secret))
	if resp.StatusCode != http.StatusOK || body["received"] != true {
		t.Fatalf("duplicate paid webhook status=%d body=%+v", resp.StatusCode, body)
	}

	// 6. Refund webhook transitions paid order to refunded (never swallowed by paid guard)
	rawRefund := []byte(`{"order_id":"INV-SUB-20261130-001","amount":50000,"currency":"IDR","country_code":"ID","status":"refunded","payment_method":"qris","formatted_amount":"Rp 50.000"}`)
	resp, body = sendSignedWebhook(t, app, rawRefund, signAulaaWebhookBody(rawRefund, secret))
	if resp.StatusCode != http.StatusOK || body["received"] != true {
		t.Fatalf("refund webhook status=%d body=%+v", resp.StatusCode, body)
	}
	if err := db.First(&updatedSub, subOrder.ID).Error; err != nil {
		t.Fatalf("reload subOrder after refund: %v", err)
	}
	if updatedSub.PaymentStatus != "refunded" {
		t.Fatalf("PaymentStatus after refund=%q, want refunded", updatedSub.PaymentStatus)
	}

	// 7. Pending failure statuses (failed) on another order
	failedOrder := models.SubscriptionOrder{
		StoreID:        store.ID,
		UserID:         store.UserID,
		OrderNumber:    "INV-SUB-20261130-002",
		Type:           "upgrade",
		PlanCode:       "pro_starter",
		OriginalAmount: security.MoneyFromFloat(50000),
		FinalAmount:    security.MoneyFromFloat(50000),
		PaymentMode:    "gateway_aulaa",
		PaymentStatus:  "pending",
	}
	if err := db.Create(&failedOrder).Error; err != nil {
		t.Fatalf("create failedOrder: %v", err)
	}
	rawFailed := []byte(`{"order_id":"INV-SUB-20261130-002","amount":50000,"currency":"IDR","country_code":"ID","status":"failed","payment_method":"va_bca","formatted_amount":"Rp 50.000"}`)
	resp, _ = sendSignedWebhook(t, app, rawFailed, signAulaaWebhookBody(rawFailed, secret))
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("failed webhook status=%d, want 200", resp.StatusCode)
	}
	_ = db.First(&failedOrder, failedOrder.ID)
	if failedOrder.PaymentStatus != "failed" {
		t.Fatalf("failedOrder.PaymentStatus=%q, want failed", failedOrder.PaymentStatus)
	}

	// 8. AdOrder paid + refunded lifecycle updates AdCampaign status
	slot := models.AdSlot{
		SlotCode:          "hero_top",
		Name:              "Hero Top",
		TargetEntity:      "store",
		DefaultRatePerDay: security.MoneyFromFloat(10000),
	}
	if err := db.Create(&slot).Error; err != nil {
		t.Fatalf("create slot: %v", err)
	}
	camp := models.AdCampaign{
		CampaignCode: "CMP-AULAA-001",
		StoreID:      store.ID,
		AdSlotID:     slot.ID,
		TargetID:     uint64(store.ID),
		CampaignName: "Promo Iklan",
		StartAt:      time.Now().UTC(),
		EndAt:        time.Now().UTC().Add(48 * time.Hour),
		Status:       "pending_payment",
	}
	if err := db.Create(&camp).Error; err != nil {
		t.Fatalf("create campaign: %v", err)
	}
	adOrder := models.AdOrder{
		OrderNumber:          "INV-AD-20261130-001",
		CampaignID:           camp.ID,
		StoreID:              store.ID,
		UserID:               store.UserID,
		SlotNameSnapshot:     "Hero Top",
		PricingModelSnapshot: "flat_daily",
		DurationDays:         5,
		OriginalAmount:       security.MoneyFromFloat(50000),
		FinalAmount:          security.MoneyFromFloat(50000),
		PaymentStatus:        "pending",
	}
	if err := db.Create(&adOrder).Error; err != nil {
		t.Fatalf("create adOrder: %v", err)
	}
	rawAdPaid := []byte(`{"order_id":"INV-AD-20261130-001","amount":50000,"currency":"IDR","country_code":"ID","status":"paid","payment_method":"qris","formatted_amount":"Rp 50.000","paid_at":"2026-06-27T08:00:00Z"}`)
	resp, _ = sendSignedWebhook(t, app, rawAdPaid, signAulaaWebhookBody(rawAdPaid, secret))
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("adOrder paid webhook status=%d, want 200", resp.StatusCode)
	}
	_ = db.First(&camp, camp.ID)
	if camp.Status != "active" {
		t.Fatalf("camp.Status=%q, want active", camp.Status)
	}
	rawAdRefund := []byte(`{"order_id":"INV-AD-20261130-001","amount":50000,"currency":"IDR","country_code":"ID","status":"refunded","payment_method":"qris","formatted_amount":"Rp 50.000"}`)
	resp, _ = sendSignedWebhook(t, app, rawAdRefund, signAulaaWebhookBody(rawAdRefund, secret))
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("adOrder refund webhook status=%d, want 200", resp.StatusCode)
	}
	_ = db.First(&camp, camp.ID)
	_ = db.First(&adOrder, adOrder.ID)
	if camp.Status != "cancelled" || adOrder.PaymentStatus != "refunded" {
		t.Fatalf("after ad refund camp.Status=%q adOrder.PaymentStatus=%q, want cancelled/refunded", camp.Status, adOrder.PaymentStatus)
	}
}

func TestAulaaWebhook_EnvelopeFormatAndZeroAmountGuard(t *testing.T) {
	app, db, store := setupAulaaWebhookTestApp(t)
	secret := "whsec_envelope_guard_secret"
	if err := db.Create(&models.Setting{Key: "aulaa_webhook_secret", Value: secret}).Error; err != nil {
		t.Fatalf("save secret: %v", err)
	}

	// 1. Zero or negative amount webhook MUST NOT bypass underpayment protection
	zeroOrd := models.SubscriptionOrder{
		OrderNumber:    "INV-SUB-ZERO-001",
		StoreID:        store.ID,
		UserID:         store.UserID,
		PlanCode:       "pro_starter",
		DurationMonths: 1,
		OriginalAmount: security.MoneyFromFloat(50000),
		FinalAmount:    security.MoneyFromFloat(50000),
		PaymentStatus:  "pending",
	}
	if err := db.Create(&zeroOrd).Error; err != nil {
		t.Fatalf("create zeroOrd: %v", err)
	}
	zeroEnvelope := []byte(`{"event":"payment.paid","data":{"id":"pay_zero_1","order_id":"INV-SUB-ZERO-001","amount":0,"status":"paid","payment_method":"qris"}}`)
	resp, _ := sendSignedWebhook(t, app, zeroEnvelope, signAulaaWebhookBody(zeroEnvelope, secret))
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("zero-amount webhook status=%d, want 400", resp.StatusCode)
	}
	_ = db.First(&zeroOrd, zeroOrd.ID)
	if zeroOrd.PaymentStatus != "pending" {
		t.Fatalf("zero-amount order status=%q, want pending", zeroOrd.PaymentStatus)
	}

	// 2. Documented Aulaa {event, data} envelope with valid full amount succeeds & upgrades store
	paidEnvelope := []byte(`{"event":"payment.paid","data":{"id":"pay_env_1","order_id":"INV-SUB-ZERO-001","amount":50000,"status":"paid","payment_method":"credit_card","paid_at":"2026-12-03T10:00:00Z"}}`)
	resp, _ = sendSignedWebhook(t, app, paidEnvelope, signAulaaWebhookBody(paidEnvelope, secret))
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("valid envelope webhook status=%d, want 200", resp.StatusCode)
	}
	_ = db.First(&zeroOrd, zeroOrd.ID)
	_ = db.First(&store, store.ID)
	if zeroOrd.PaymentStatus != "paid" || store.Plan != "pro_starter" {
		t.Fatalf("after envelope paid: order=%q plan=%q, want paid/pro_starter", zeroOrd.PaymentStatus, store.Plan)
	}
}

func TestPublicAulaaMethods_And_SyncAdOrderStatus(t *testing.T) {
	t.Setenv("AULAA_ALLOW_LOCAL_HTTP", "true")
	_, db, store := setupAulaaWebhookTestApp(t)
	services.InvalidateAulaaMethodsCache()

	mockAulaa := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/v1/payments/methods":
			_, _ = w.Write([]byte(`{"country":"ID","currency":"IDR","methods":[{"code":"qris","name":"QRIS","type":"qris","is_available":true,"min_amount":1000,"max_amount":10000000},{"code":"bca_va","name":"BCA Virtual Account","type":"virtual_account","is_available":true,"min_amount":10000,"max_amount":50000000},{"code":"credit_card","name":"Credit/Debit Card","type":"credit_card","is_available":true,"min_amount":10000,"max_amount":50000000}]}`))
		case "/v1/payments/pay_ad_sync_1":
			_, _ = w.Write([]byte(`{"id":"pay_ad_sync_1","order_id":"INV-AD-SYNC-1","amount":50000,"status":"paid","payment_method":"bca_va"}`))
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer mockAulaa.Close()

	for _, s := range []models.Setting{
		{Key: "aulaa_api_key", Value: "au_test_mock_key"},
		{Key: "aulaa_base_url", Value: mockAulaa.URL + "/v1"},
		{Key: "payment_aulaa_channel_qris", Value: "1"},
		{Key: "payment_aulaa_channel_va", Value: "1"},
		{Key: "payment_aulaa_channel_ewallet", Value: "0"},
		{Key: "payment_aulaa_channel_cc", Value: "0"},
	} {
		db.Where("key = ?", s.Key).Assign(models.Setting{Value: s.Value}).FirstOrCreate(&models.Setting{Key: s.Key, Value: s.Value})
	}

	var owner models.User
	if err := db.First(&owner, store.UserID).Error; err != nil {
		t.Fatalf("load owner: %v", err)
	}

	handler := NewPaymentHandler(db)
	app := fiber.New()
	app.Get("/api/payments/aulaa/methods", handler.GetPublicAulaaMethods)
	app.Post("/api/ads/orders/:order_id/sync", func(c *fiber.Ctx) error {
		c.Locals("user", &owner)
		c.Locals("store_id", store.ID)
		return handler.SyncAdOrderStatus(c)
	})

	// 1. Public methods should include qris + bca_va, and omit disabled credit_card
	mReq := httptest.NewRequest(http.MethodGet, "/api/payments/aulaa/methods", nil)
	mResp, err := app.Test(mReq, -1)
	if err != nil || mResp.StatusCode != http.StatusOK {
		t.Fatalf("GET /api/payments/aulaa/methods failed: status=%d err=%v", mResp.StatusCode, err)
	}
	var mBody struct {
		Success bool `json:"success"`
		Methods []struct {
			Code     string `json:"code"`
			Category string `json:"category"`
		} `json:"methods"`
	}
	_ = json.NewDecoder(mResp.Body).Decode(&mBody)
	if !mBody.Success || len(mBody.Methods) != 2 {
		t.Fatalf("expected 2 filtered methods (qris + bca_va), got %+v", mBody.Methods)
	}

	// 2. SyncAdOrderStatus reconciles gateway AdOrder -> paid and activates campaign dates
	slot := models.AdSlot{SlotCode: "sync_slot", Name: "Sync Slot", TargetEntity: "store", DefaultRatePerDay: security.MoneyFromFloat(10000)}
	db.Create(&slot)
	camp := models.AdCampaign{CampaignCode: "CMP-SYNC-1", StoreID: store.ID, AdSlotID: slot.ID, TargetID: uint64(store.ID), CampaignName: "Sync Camp", Status: "pending_payment"}
	db.Create(&camp)
	adOrd := models.AdOrder{
		OrderNumber:          "INV-AD-SYNC-1",
		CampaignID:           camp.ID,
		StoreID:              store.ID,
		UserID:               store.UserID,
		SlotNameSnapshot:     "Sync Slot",
		PricingModelSnapshot: "flat_daily",
		DurationDays:         5,
		OriginalAmount:       security.MoneyFromFloat(50000),
		FinalAmount:          security.MoneyFromFloat(50000),
		PaymentMode:          "gateway_aulaa",
		PaymentMethod:        "bca_va",
		PaymentStatus:        "pending",
		GatewayProvider:      "aulaa",
		GatewayReference:     "pay_ad_sync_1",
	}
	db.Create(&adOrd)

	sReq := httptest.NewRequest(http.MethodPost, "/api/ads/orders/INV-AD-SYNC-1/sync", nil)
	sResp, err := app.Test(sReq, -1)
	if err != nil || sResp.StatusCode != http.StatusOK {
		t.Fatalf("SyncAdOrderStatus failed: status=%d err=%v", sResp.StatusCode, err)
	}
	_ = db.First(&adOrd, adOrd.ID)
	_ = db.First(&camp, camp.ID)
	if adOrd.PaymentStatus != "paid" || camp.Status != "active" || camp.StartAt.IsZero() || camp.EndAt.IsZero() {
		t.Fatalf("sync mismatch: adOrd.PaymentStatus=%q camp.Status=%q start=%v end=%v", adOrd.PaymentStatus, camp.Status, camp.StartAt, camp.EndAt)
	}
}

func TestAulaaWebhook_SubscriptionRefundRevertsPlanAndCustomDomain(t *testing.T) {
	app, db, store := setupAulaaWebhookTestApp(t)
	_ = db.AutoMigrate(&models.Coupon{}, &models.CouponRedemption{})
	secret := "whsec_sub_refund_guard"
	if err := db.Create(&models.Setting{Key: "aulaa_webhook_secret", Value: secret}).Error; err != nil {
		t.Fatalf("save secret: %v", err)
	}
	proBiz := models.SubscriptionPlan{
		Code:              "pro_business",
		Name:              "Pro Bisnis",
		PriceMonthly:      security.MoneyFromRupiah(129000),
		StorageLimitBytes: 10 << 30,
		MaxItems:          -1,
		MaxImagesPerItem:  10,
		HasCustomDomain:   true,
		HasVerifiedBadge:  true,
		HasPrioritySearch: true,
		SortOrder:         3,
		IsActive:          true,
	}
	if err := db.Where("code = ?", proBiz.Code).FirstOrCreate(&proBiz).Error; err != nil {
		t.Fatalf("seed pro_business: %v", err)
	}

	dom := "refunded-shop.brand.id"
	now := time.Now().UTC()
	db.Model(&store).Updates(map[string]interface{}{
		"plan":                      "pro_business",
		"plan_status":               "active",
		"custom_domain":             &dom,
		"custom_domain_status":      "active",
		"custom_domain_verified_at": &now,
	})

	subOrd := models.SubscriptionOrder{
		StoreID:        store.ID,
		UserID:         store.UserID,
		OrderNumber:    "INV-SUB-REFUND-001",
		Type:           "upgrade",
		PlanCode:       "pro_business",
		DurationMonths: 1,
		OriginalAmount: security.MoneyFromRupiah(129000),
		FinalAmount:    security.MoneyFromRupiah(129000),
		PaymentMode:    "gateway_aulaa",
		PaymentMethod:  "qris",
		PaymentStatus:  "paid",
		PaidAt:         &now,
	}
	if err := db.Create(&subOrd).Error; err != nil {
		t.Fatalf("create subOrd: %v", err)
	}

	rawRefund := []byte(`{"order_id":"INV-SUB-REFUND-001","amount":129000,"currency":"IDR","country_code":"ID","status":"refunded","payment_method":"qris","formatted_amount":"Rp 129.000"}`)
	resp, body := sendSignedWebhook(t, app, rawRefund, signAulaaWebhookBody(rawRefund, secret))
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("refund webhook status=%d body=%v, want 200", resp.StatusCode, body)
	}

	var refreshedStore models.Store
	var refreshedOrder models.SubscriptionOrder
	_ = db.First(&refreshedStore, store.ID)
	_ = db.First(&refreshedOrder, subOrd.ID)

	if refreshedOrder.PaymentStatus != "refunded" || refreshedOrder.PaidAt != nil {
		t.Fatalf("order status=%q paidAt=%v, want refunded / nil", refreshedOrder.PaymentStatus, refreshedOrder.PaidAt)
	}
	if refreshedStore.Plan != "free" {
		t.Fatalf("store.Plan after subscription refund = %q, want free", refreshedStore.Plan)
	}
	if refreshedStore.CustomDomainStatus != "inactive_expired" || refreshedStore.CustomDomainVerifiedAt != nil {
		t.Fatalf("custom domain after refund status=%q verified_at=%v, want inactive_expired / nil", refreshedStore.CustomDomainStatus, refreshedStore.CustomDomainVerifiedAt)
	}
}
