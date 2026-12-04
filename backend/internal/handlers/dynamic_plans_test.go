package handlers

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
)

func TestDynamicSubscriptionPlans_AdminEditNonDestructiveSeedAndGuards(t *testing.T) {
	db := newTestDB(t)
	if err := services.SeedSubscriptionPlans(db); err != nil {
		t.Fatalf("SeedSubscriptionPlans: %v", err)
	}

	h := NewSubscriptionHandler(db, testCfg(), nil)
	app := fiber.New()
	app.Get("/api/subscription/plans", h.GetPlans)
	app.Get("/api/admin/subscription/plans", h.AdminListPlans)
	app.Put("/api/admin/subscription/plans/:code", func(c *fiber.Ctx) error {
		c.Locals("user", &models.User{ID: 1, Email: "owner@catavor.com", PlatformRole: "super_admin"})
		c.Locals("role", "super_admin")
		return h.AdminUpdatePlan(c)
	})

	// 1. Update pro_starter with valid strikethrough promo price
	promoStart := time.Now().UTC().Add(-1 * time.Hour)
	promoEnd := time.Now().UTC().Add(24 * time.Hour)
	updatePayload := map[string]interface{}{
		"expected_version":    1,
		"name":                "Pro Starter Kilat",
		"badge_label":         "HEMAT 40%",
		"description":         "Paket hemat dengan fitur pro lengkap untuk katalog aktif.",
		"price_monthly":       50000,
		"promo_price_monthly": 30000,
		"promo_label":         "Promo Launching",
		"promo_starts_at":     promoStart,
		"promo_ends_at":       promoEnd,
		"is_highlighted":      true,
		"storage_limit_bytes": 3 * 1024 * 1024 * 1024,
		"max_items":           200,
		"max_images_per_item": 12,
		"has_custom_domain":   false,
		"has_verified_badge":  true,
		"has_priority_search": true,
		"features": []map[string]interface{}{
			{"label": "200 Item Katalog", "highlight": true, "included": true},
			{"label": "3 GB Storage HD", "highlight": false, "included": true},
		},
	}
	bodyBytes, _ := json.Marshal(updatePayload)
	req := httptest.NewRequest(http.MethodPut, "/api/admin/subscription/plans/pro_starter", bytes.NewReader(bodyBytes))
	req.Header.Set("Content-Type", "application/json")
	res, err := app.Test(req, 10000)
	if err != nil {
		t.Fatalf("PUT AdminUpdatePlan: %v", err)
	}
	if res.StatusCode != http.StatusOK {
		t.Fatalf("AdminUpdatePlan status = %d, want 200", res.StatusCode)
	}
	var putBody struct {
		Success bool                    `json:"success"`
		Data    models.SubscriptionPlan `json:"data"`
	}
	if err := json.NewDecoder(res.Body).Decode(&putBody); err != nil {
		t.Fatalf("decode AdminUpdatePlan: %v", err)
	}
	if putBody.Data.Version != 2 || !putBody.Data.IsPromoActive || putBody.Data.EffectivePrice.RupiahInt64() != 30000 || putBody.Data.CompareAtPrice.RupiahInt64() != 50000 || putBody.Data.DiscountPercent != 40 {
		t.Fatalf("unexpected computed plan pricing: %+v", putBody.Data)
	}

	// 2. Re-running SeedSubscriptionPlans MUST NOT overwrite admin edits!
	if err := services.SeedSubscriptionPlans(db); err != nil {
		t.Fatalf("re-run SeedSubscriptionPlans: %v", err)
	}
	var reloaded models.SubscriptionPlan
	if err := db.Where("code = ?", "pro_starter").First(&reloaded).Error; err != nil {
		t.Fatalf("reload pro_starter: %v", err)
	}
	if reloaded.Name != "Pro Starter Kilat" || reloaded.PriceMonthly.RupiahInt64() != 50000 || reloaded.MaxItems != 200 {
		t.Fatalf("SeedSubscriptionPlans overwrote admin changes: %+v", reloaded)
	}

	// 3. Stale expected_version MUST fail with 409 Conflict (optimistic locking)
	staleReq := httptest.NewRequest(http.MethodPut, "/api/admin/subscription/plans/pro_starter", bytes.NewReader(bodyBytes))
	staleReq.Header.Set("Content-Type", "application/json")
	staleRes, _ := app.Test(staleReq, 10000)
	if staleRes.StatusCode != http.StatusConflict {
		t.Fatalf("stale expected_version status = %d, want 409", staleRes.StatusCode)
	}

	// 4. Anti zero-price exploit on paid plan + invalid promo >= normal price
	for _, tc := range []struct {
		name  string
		price int64
		promo int64
	}{
		{"below minimum paid", 0, 0},
		{"promo below minimum", 50000, 500},
		{"promo not cheaper than base", 50000, 60000},
	} {
		badPayload := map[string]interface{}{
			"expected_version":    2,
			"name":                "Pro Starter Invalid",
			"badge_label":         "BAD",
			"description":         "Deskripsi paket pengujian validasi harga.",
			"price_monthly":       tc.price,
			"promo_price_monthly": tc.promo,
			"storage_limit_bytes": 2 * 1024 * 1024 * 1024,
			"max_items":           150,
			"max_images_per_item": 10,
			"features":            []map[string]interface{}{{"label": "150 Item", "highlight": false, "included": true}},
		}
		b, _ := json.Marshal(badPayload)
		r := httptest.NewRequest(http.MethodPut, "/api/admin/subscription/plans/pro_starter", bytes.NewReader(b))
		r.Header.Set("Content-Type", "application/json")
		resp, _ := app.Test(r, 10000)
		if resp.StatusCode != http.StatusBadRequest {
			t.Fatalf("%s: status = %d, want 400", tc.name, resp.StatusCode)
		}
	}

	// 5. Public GET /api/subscription/plans sets Cache-Control: no-store
	pubRes, _ := app.Test(httptest.NewRequest(http.MethodGet, "/api/subscription/plans", nil), 10000)
	if pubRes.StatusCode != http.StatusOK {
		t.Fatalf("GET /api/subscription/plans status = %d", pubRes.StatusCode)
	}
	if cc := pubRes.Header.Get("Cache-Control"); cc != "no-store, max-age=0" {
		t.Fatalf("Cache-Control = %q, want no-store, max-age=0", cc)
	}

	// 6. Registration helper uses effective promo price (30000) when promo is active
	code, amt := resolvePlanForCheckoutOrRegister(db, "pro_starter", "free")
	if code != "pro_starter" || amt.RupiahInt64() != 30000 {
		t.Fatalf("resolvePlanForCheckoutOrRegister = (%q, %d), want (pro_starter, 30000)", code, amt.RupiahInt64())
	}

	// 7. ActivityLog audit record exists
	var logCount int64
	if err := db.Model(&models.ActivityLog{}).Where("action = ?", "subscription_plan.update").Count(&logCount).Error; err != nil || logCount != 1 {
		t.Fatalf("expected 1 subscription_plan.update audit log, got %d (err=%v)", logCount, err)
	}
}

func TestDynamicSubscriptionPlans_CheckoutPriceAndTOCTOUGuard(t *testing.T) {
	db := newTestDB(t)
	if err := services.SeedSubscriptionPlans(db); err != nil {
		t.Fatalf("SeedSubscriptionPlans: %v", err)
	}

	mustCreate(t, db, &models.Setting{Key: "payment_system_mode", Value: "manual_qris"})
	mustCreate(t, db, &models.User{ID: 77, Name: "Merchant", Email: "m@catavor.com", Password: "x", PlatformRole: "merchant"})
	mustCreate(t, db, &models.Store{ID: 77, UserID: 77, Slug: "toko-uji", StoreTitle: "Toko Uji", Plan: "free", PlanStatus: "active"})

	promo := security.MoneyFromRupiah(25000)
	if _, _, err := services.UpdateSubscriptionPlan(db, "pro_starter", services.AdminUpdatePlanRequest{
		ExpectedVersion:   1,
		Name:              "Pro Starter Promo",
		BadgeLabel:        "PROMO",
		Description:       "Paket promo dengan harga diskon sementara untuk UKM.",
		PriceMonthly:      security.MoneyFromRupiah(45000),
		PromoPriceMonthly: &promo,
		StorageLimitBytes: 2 * 1024 * 1024 * 1024,
		MaxItems:          150,
		MaxImagesPerItem:  10,
		Features:          []models.PlanFeatureItem{{Label: "150 Item", Highlight: true, Included: true}},
	}); err != nil {
		t.Fatalf("UpdateSubscriptionPlan: %v", err)
	}

	// TOCTOU: if frontend expects stale 45000 when promo 25000 is active, reject with PRICE_CHANGED
	staleAmt := security.MoneyFromRupiah(45000)
	_, _, err := services.CreateSubscriptionOrder(db, 77, 77, services.CreateOrderRequest{
		PlanCode:          "pro_starter",
		PaymentMethod:     "qris",
		SenderAccountName: "Budi",
		PaymentProofURL:   "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
		ExpectedUnitPrice: &staleAmt,
	})
	if err == nil {
		t.Fatal("expected PRICE_CHANGED error when expected_unit_price mismatches active effective price")
	}

	// Matching active promo price succeeds and snapshots OriginalAmount = 25000
	expectedAmt := security.MoneyFromRupiah(25000)
	ord, _, err := services.CreateSubscriptionOrder(db, 77, 77, services.CreateOrderRequest{
		PlanCode:          "pro_starter",
		PaymentMethod:     "qris",
		SenderAccountName: "Budi",
		PaymentProofURL:   "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
		ExpectedUnitPrice: &expectedAmt,
	})
	if err != nil {
		t.Fatalf("CreateSubscriptionOrder with matching promo price failed: %v", err)
	}
	if ord.OriginalAmount.RupiahInt64() != 25000 || ord.FinalAmount.RupiahInt64() != 25000 {
		t.Fatalf("order amounts = (%d, %d), want (25000, 25000)", ord.OriginalAmount.RupiahInt64(), ord.FinalAmount.RupiahInt64())
	}
}
