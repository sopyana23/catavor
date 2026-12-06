package services

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"gorm.io/datatypes"
)

func TestW7_SubscriptionAndCouponNilDBGuards(t *testing.T) {
	if err := SeedSubscriptionPlans(nil); err == nil {
		t.Fatal("SeedSubscriptionPlans(nil) expected error")
	}
	if _, err := GetSubscriptionPlans(nil); err == nil {
		t.Fatal("GetSubscriptionPlans(nil) expected error")
	}
	if _, err := GetAllSubscriptionPlans(nil); err == nil {
		t.Fatal("GetAllSubscriptionPlans(nil) expected error")
	}
	if _, err := GetPlanByCode(nil, "pro_starter"); err == nil {
		t.Fatal("GetPlanByCode(nil) expected error")
	}
	if _, err := GetStoreQuotaInfo(nil, 1); err == nil {
		t.Fatal("GetStoreQuotaInfo(nil, 1) expected error")
	}
	if _, err := GetStoreQuotaInfo(nil, 0); err == nil {
		t.Fatal("GetStoreQuotaInfo(nil, 0) expected error")
	}
	if ok, msg := CanEditOrReactivateProduct(nil, 1, 1, true); ok || msg == "" {
		t.Fatalf("CanEditOrReactivateProduct(nil) expected false+msg, got %v %q", ok, msg)
	}
	if _, err := getPlanByCodeStrict(nil, "free"); err == nil {
		t.Fatal("getPlanByCodeStrict(nil) expected error")
	}
	if _, err := UpgradeStorePlan(nil, 1, "pro_starter", 1); err == nil {
		t.Fatal("UpgradeStorePlan(nil) expected error")
	}
	if _, err := ScheduleStoreDowngrade(nil, 1, "free"); err == nil {
		t.Fatal("ScheduleStoreDowngrade(nil) expected error")
	}
	if _, _, err := CreateSubscriptionOrder(nil, 1, 1, CreateOrderRequest{PlanCode: "pro_starter"}); err == nil {
		t.Fatal("CreateSubscriptionOrder(nil) expected error")
	}
	if err := ReconcileStorePlanAfterOrderRevertInTx(nil, 1, 1); err == nil {
		t.Fatal("ReconcileStorePlanAfterOrderRevertInTx(nil) expected error")
	}
	if _, err := RejectSubscriptionOrder(nil, 1, 1, "bad"); err == nil {
		t.Fatal("RejectSubscriptionOrder(nil) expected error")
	}
	if _, err := ResetSubscriptionOrderToPending(nil, 1, 1); err == nil {
		t.Fatal("ResetSubscriptionOrderToPending(nil) expected error")
	}
	if _, err := GetStoreSubscriptionOrders(nil, 1); err == nil {
		t.Fatal("GetStoreSubscriptionOrders(nil) expected error")
	}
	if _, err := CancelStoreDowngrade(nil, 1); err == nil {
		t.Fatal("CancelStoreDowngrade(nil) expected error")
	}
	if got := SyncStoreStorageUsed(nil, 1); got != 0 {
		t.Fatalf("SyncStoreStorageUsed(nil, 1) = %d, want 0", got)
	}
	if got := cachedStorageUsageAfterScanError(nil, 1, errors.New("boom")); got != 0 {
		t.Fatalf("cachedStorageUsageAfterScanError(nil) = %d, want 0", got)
	}
	if _, _, err := UpdateSubscriptionPlan(nil, "pro_starter", AdminUpdatePlanRequest{}); err == nil {
		t.Fatal("UpdateSubscriptionPlan(nil) expected error")
	}
	if _, _, err := ApproveSubscriptionOrder(nil, 1, 1); err == nil {
		t.Fatal("ApproveSubscriptionOrder(nil) expected error")
	}
	if _, _, err := RestoreArchivedProducts(nil, 1); err == nil {
		t.Fatal("RestoreArchivedProducts(nil) expected error")
	}
	if _, _, err := CancelPendingSubscriptionOrder(nil, 1, 1); err == nil {
		t.Fatal("CancelPendingSubscriptionOrder(nil) expected error")
	}

	// Coupon nil-DB safety
	if list, err := GetMasterCoupons(nil); err != nil || len(list) != 0 {
		t.Fatalf("GetMasterCoupons(nil) = %v, %v", list, err)
	}
	if err := SaveMasterCoupons(nil, nil); err == nil {
		t.Fatal("SaveMasterCoupons(nil) expected error")
	}
	if _, err := CreateCoupon(nil, MasterCoupon{Code: "X"}); err == nil {
		t.Fatal("CreateCoupon(nil) expected error")
	}
	if _, err := UpdateCoupon(nil, "X", CouponUpdatePatch{}); err == nil {
		t.Fatal("UpdateCoupon(nil) expected error")
	}
	if _, err := DeleteCoupon(nil, "X"); err == nil {
		t.Fatal("DeleteCoupon(nil) expected error")
	}
	if _, err := ToggleCoupon(nil, "X"); err == nil {
		t.Fatal("ToggleCoupon(nil) expected error")
	}
}

func TestW7_SeedAndListSubscriptionPlans_AndQuotaSync(t *testing.T) {
	db := openServicesCovDB(t,
		&models.User{},
		&models.Store{},
		&models.Product{},
		&models.ProductImage{},
		&models.SubscriptionPlan{},
		&models.SubscriptionOrder{},
		&models.Setting{},
	)

	// Seed empty DB -> creates 3 plans
	if err := SeedSubscriptionPlans(db); err != nil {
		t.Fatalf("SeedSubscriptionPlans empty: %v", err)
	}
	// Strip v2 metadata on pro_starter to exercise backfill path
	if err := db.Model(&models.SubscriptionPlan{}).Where("code = ?", "pro_starter").Updates(map[string]interface{}{
		"features":    datatypes.JSON([]byte("[]")),
		"badge_label": "",
		"version":     0,
	}).Error; err != nil {
		t.Fatalf("strip plan metadata: %v", err)
	}
	if err := SeedSubscriptionPlans(db); err != nil {
		t.Fatalf("SeedSubscriptionPlans backfill: %v", err)
	}
	var starter models.SubscriptionPlan
	if err := db.Where("code = ?", "pro_starter").First(&starter).Error; err != nil {
		t.Fatalf("reload starter: %v", err)
	}
	if starter.BadgeLabel == "" || starter.Version < 1 || len(starter.FeaturesRaw) <= 2 {
		t.Fatalf("expected backfilled metadata, got badge=%q ver=%d feat=%s", starter.BadgeLabel, starter.Version, string(starter.FeaturesRaw))
	}

	activePlans, err := GetSubscriptionPlans(db)
	if err != nil || len(activePlans) != 3 {
		t.Fatalf("GetSubscriptionPlans = %d, err=%v", len(activePlans), err)
	}
	allPlans, err := GetAllSubscriptionPlans(db)
	if err != nil || len(allPlans) != 3 {
		t.Fatalf("GetAllSubscriptionPlans = %d, err=%v", len(allPlans), err)
	}

	// Unknown plan code falls back to free
	fb, err := GetPlanByCode(db, "nonexistent_tier")
	if err != nil || fb.Code != "free" {
		t.Fatalf("GetPlanByCode fallback = %+v, err=%v", fb, err)
	}
	if _, err := getPlanByCodeStrict(db, "   "); err == nil {
		t.Fatal("getPlanByCodeStrict empty code expected error")
	}

	// BroadcastStoreQuotaSync covers storeID=0, missing store, and valid store
	BroadcastStoreQuotaSync(db, 0)
	BroadcastStoreQuotaSync(db, 999999)
	_, st := seedHardeningUserStore(t, db, "w7-sync-store", "pro_starter", nil)
	BroadcastStoreQuotaSync(db, st.ID)
	// emitStoreQuotaRealtimeSync nil guard
	emitStoreQuotaRealtimeSync(db, 0, nil)
}

func TestW7_UpdateSubscriptionPlan_ValidationAndPromoLifecycle(t *testing.T) {
	db := newHardeningDB(t)
	_, _ = seedHardeningUserStore(t, db, "w7-plan-affected", "pro_starter", nil)

	validFeatures := []models.PlanFeatureItem{
		{Label: "Bebas Iklan Sponsor", Highlight: true, Included: true},
		{Label: "   ", Highlight: false, Included: false}, // blank item skipped
	}
	baseReq := func() AdminUpdatePlanRequest {
		return AdminUpdatePlanRequest{
			Name:              "Pro Starter Plus",
			BadgeLabel:        "TERLARIS",
			Description:       "Paket bisnis lengkap untuk toko berkembang.",
			PriceMonthly:      security.MoneyFromRupiah(45000),
			StorageLimitBytes: 2 << 30,
			MaxItems:          200,
			MaxImagesPerItem:  10,
			Features:          validFeatures,
		}
	}

	// Unknown code
	if _, _, err := UpdateSubscriptionPlan(db, "enterprise", baseReq()); !errors.Is(err, ErrPlanNotFound) {
		t.Fatalf("expected ErrPlanNotFound, got %v", err)
	}

	// Name too short
	r := baseReq()
	r.Name = "ab"
	if _, _, err := UpdateSubscriptionPlan(db, "pro_starter", r); err == nil {
		t.Fatal("expected short name error")
	}

	// Description too short
	r = baseReq()
	r.Description = "pendek"
	if _, _, err := UpdateSubscriptionPlan(db, "pro_starter", r); err == nil {
		t.Fatal("expected short description error")
	}

	// Invalid MaxItems
	r = baseReq()
	r.MaxItems = 0
	if _, _, err := UpdateSubscriptionPlan(db, "pro_starter", r); err == nil {
		t.Fatal("expected invalid max_items error")
	}

	// Invalid StorageLimitBytes
	r = baseReq()
	r.StorageLimitBytes = 1024
	if _, _, err := UpdateSubscriptionPlan(db, "pro_starter", r); err == nil {
		t.Fatal("expected invalid storage limit error")
	}

	// Invalid MaxImagesPerItem
	r = baseReq()
	r.MaxImagesPerItem = 31
	if _, _, err := UpdateSubscriptionPlan(db, "pro_starter", r); err == nil {
		t.Fatal("expected invalid max_images error")
	}

	// Free plan rejects positive normal or promo price
	rFree := baseReq()
	rFree.PriceMonthly = security.MoneyFromRupiah(15000)
	if _, _, err := UpdateSubscriptionPlan(db, "free", rFree); err == nil {
		t.Fatal("expected free plan price error")
	}
	rFree.PriceMonthly = security.ZeroMoney()
	badFreePromo := security.MoneyFromRupiah(10000)
	rFree.PromoPriceMonthly = &badFreePromo
	if _, _, err := UpdateSubscriptionPlan(db, "free", rFree); err == nil {
		t.Fatal("expected free plan promo error")
	}
	rFree.PromoPriceMonthly = nil
	if updatedFree, _, err := UpdateSubscriptionPlan(db, "free", rFree); err != nil || updatedFree.Version != 2 {
		t.Fatalf("valid free plan update failed: %+v, err=%v", updatedFree, err)
	}

	// Paid plan min price, promo min price, promo >= normal, invalid promo dates
	r = baseReq()
	r.PriceMonthly = security.MoneyFromRupiah(5000)
	if _, _, err := UpdateSubscriptionPlan(db, "pro_starter", r); err == nil {
		t.Fatal("expected min paid price error")
	}

	r = baseReq()
	lowPromo := security.MoneyFromRupiah(5000)
	r.PromoPriceMonthly = &lowPromo
	if _, _, err := UpdateSubscriptionPlan(db, "pro_starter", r); err == nil {
		t.Fatal("expected min promo price error")
	}

	r = baseReq()
	highPromo := security.MoneyFromRupiah(45000)
	r.PromoPriceMonthly = &highPromo
	if _, _, err := UpdateSubscriptionPlan(db, "pro_starter", r); err == nil {
		t.Fatal("expected promo >= normal error")
	}

	now := time.Now().UTC()
	r = baseReq()
	goodPromo := security.MoneyFromRupiah(35000)
	start := now.Add(2 * time.Hour)
	endBeforeStart := now.Add(1 * time.Hour)
	r.PromoPriceMonthly = &goodPromo
	r.PromoStartsAt = &start
	r.PromoEndsAt = &endBeforeStart
	if _, _, err := UpdateSubscriptionPlan(db, "pro_starter", r); err == nil {
		t.Fatal("expected promo end <= start error")
	}

	// Features validation: >12 and 0 non-empty
	r = baseReq()
	tooMany := make([]models.PlanFeatureItem, 13)
	for i := range tooMany {
		tooMany[i] = models.PlanFeatureItem{Label: fmt.Sprintf("Poin %d", i+1), Included: true}
	}
	r.Features = tooMany
	if _, _, err := UpdateSubscriptionPlan(db, "pro_starter", r); err == nil {
		t.Fatal("expected >12 features error")
	}
	r.Features = []models.PlanFeatureItem{{Label: "   "}}
	if _, _, err := UpdateSubscriptionPlan(db, "pro_starter", r); err == nil {
		t.Fatal("expected empty features error")
	}

	// Version conflict
	r = baseReq()
	r.ExpectedVersion = 99
	if _, _, err := UpdateSubscriptionPlan(db, "pro_starter", r); !errors.Is(err, ErrPlanVersionConflict) {
		t.Fatalf("expected ErrPlanVersionConflict, got %v", err)
	}

	// Valid paid update with active promo + IsActive pointer
	r = baseReq()
	promoStart := now.Add(-1 * time.Hour)
	promoEnd := now.Add(24 * time.Hour)
	isAct := true
	r.ExpectedVersion = 1
	r.PromoPriceMonthly = &goodPromo
	r.PromoLabel = "FLASH SALE"
	r.PromoStartsAt = &promoStart
	r.PromoEndsAt = &promoEnd
	r.IsActive = &isAct
	updated, diff, err := UpdateSubscriptionPlan(db, "pro_starter", r)
	if err != nil {
		t.Fatalf("valid UpdateSubscriptionPlan failed: %v", err)
	}
	if updated.Version != 2 || !updated.IsPromoActive || updated.EffectivePrice != goodPromo {
		t.Fatalf("unexpected updated plan: ver=%d promoActive=%v eff=%v", updated.Version, updated.IsPromoActive, updated.EffectivePrice)
	}
	if diff["code"] != "pro_starter" || diff["before"] == nil || diff["after"] == nil {
		t.Fatalf("unexpected audit diff: %+v", diff)
	}

	// ClearPromo=true clears promo cleanly
	r.ExpectedVersion = 2
	r.ClearPromo = true
	cleared, _, err := UpdateSubscriptionPlan(db, "pro_starter", r)
	if err != nil || cleared.PromoPriceMonthly != nil || cleared.Version != 3 {
		t.Fatalf("clear promo failed: %+v, err=%v", cleared, err)
	}
}

func TestW7_CanUploadStorage_AndModerationReactivationGuards(t *testing.T) {
	db := newHardeningDB(t)
	_, st := seedHardeningUserStore(t, db, "w7-quota-guards", "free", nil)

	// Set free storage limit tiny so over-quota triggers cleanly
	if err := db.Model(&models.SubscriptionPlan{}).Where("code = ?", "free").Update("storage_limit_bytes", int64(2*1024*1024)).Error; err != nil {
		t.Fatalf("shrink storage limit: %v", err)
	}
	if ok, msg := CanUploadStorage(db, st.ID, 512*1024); !ok || msg != "" {
		t.Fatalf("CanUploadStorage within limit = %v %q", ok, msg)
	}
	if ok, msg := CanUploadStorage(db, st.ID, 5*1024*1024); ok || !strings.Contains(msg, "Kapasitas penyimpanan") {
		t.Fatalf("CanUploadStorage over limit = %v %q", ok, msg)
	}

	// Moderation states on CanEditOrReactivateProduct
	cases := []struct {
		status     string
		wantActive bool
		expectOK   bool
		substr     string
	}{
		{"banned", false, false, "diblokir permanen"},
		{"locked", false, false, "dikunci"},
		{"in_review", false, false, "peninjauan ulang"},
		{"needs_fix", true, false, "peninjauan kepatuhan"},
		{"needs_fix", false, true, ""},
		{"hidden", true, false, "peninjauan kepatuhan"},
	}
	for i, tc := range cases {
		p := models.Product{
			StoreID:          st.ID,
			Name:             fmt.Sprintf("Mod %d", i),
			Price:            security.MoneyFromRupiah(10000),
			IsActive:         false,
			ModerationStatus: tc.status,
		}
		if err := db.Create(&p).Error; err != nil {
			t.Fatalf("seed mod product: %v", err)
		}
		if err := db.Model(&p).Update("is_active", false).Error; err != nil {
			t.Fatalf("deactivate mod product: %v", err)
		}
		ok, msg := CanEditOrReactivateProduct(db, st.ID, p.ID, tc.wantActive)
		if ok != tc.expectOK || (tc.substr != "" && !strings.Contains(msg, tc.substr)) {
			t.Fatalf("status=%s wantActive=%v got ok=%v msg=%q", tc.status, tc.wantActive, ok, msg)
		}
	}
}

func TestW7_ProcessSubscriptionLifecycle_H3GraceAndAutoDowngrade(t *testing.T) {
	db := openServicesCovDB(t,
		&models.User{},
		&models.Store{},
		&models.Product{},
		&models.ProductImage{},
		&models.SubscriptionPlan{},
		&models.SubscriptionOrder{},
		&models.Notification{},
		&models.EmailJob{},
		&models.Setting{},
	)
	if err := SeedSubscriptionPlans(db); err != nil {
		t.Fatalf("seed plans: %v", err)
	}
	// Make free MaxItems = 2 so excess archival triggers fast
	if err := db.Model(&models.SubscriptionPlan{}).Where("code = ?", "free").Update("max_items", 2).Error; err != nil {
		t.Fatalf("update free max_items: %v", err)
	}

	now := time.Now().UTC()
	h3Exp := now.Add(24 * time.Hour)
	nextStarter := "pro_starter"
	_, stH3 := seedHardeningUserStore(t, db, "w7-life-h3", "pro_business", &h3Exp)
	_ = db.Model(stH3).Update("next_plan_code", &nextStarter).Error

	exp1hAgo := now.Add(-1 * time.Hour)
	_, stGrace := seedHardeningUserStore(t, db, "w7-life-grace", "pro_starter", &exp1hAgo)

	exp10dAgo := now.Add(-10 * 24 * time.Hour)
	graceExpired := now.Add(-2 * time.Hour)
	_, stDown := seedHardeningUserStore(t, db, "w7-life-down", "pro_business", &exp10dAgo)
	_ = db.Model(stDown).Updates(map[string]interface{}{
		"plan_status":          "grace_period",
		"grace_period_until":   &graceExpired,
		"custom_domain_status": "active",
	}).Error
	for i := 0; i < 4; i++ {
		_ = db.Create(&models.Product{
			StoreID:  stDown.ID,
			Name:     fmt.Sprintf("Item %d", i),
			Price:    security.MoneyFromRupiah(15000),
			IsActive: true,
		}).Error
	}

	if err := ProcessSubscriptionLifecycle(db); err != nil {
		t.Fatalf("ProcessSubscriptionLifecycle: %v", err)
	}

	// Verify H-3 reminder enqueued email + notification
	var h3Emails int64
	db.Model(&models.EmailJob{}).Where("category = ?", "subscription_renewal_reminder_h3").Count(&h3Emails)
	if h3Emails != 1 {
		t.Fatalf("expected 1 H-3 email, got %d", h3Emails)
	}

	// Verify Grace store entered grace_period
	var reloadGrace models.Store
	_ = db.First(&reloadGrace, stGrace.ID).Error
	if reloadGrace.PlanStatus != "grace_period" || reloadGrace.GracePeriodUntil == nil {
		t.Fatalf("expected grace_period, got status=%q until=%v", reloadGrace.PlanStatus, reloadGrace.GracePeriodUntil)
	}

	// Verify Downgraded store fell back to free, custom domain expired, and 2 excess items archived
	var reloadDown models.Store
	_ = db.First(&reloadDown, stDown.ID).Error
	if reloadDown.Plan != "free" || reloadDown.CustomDomainStatus != "inactive_expired" {
		t.Fatalf("expected free + inactive_expired, got plan=%q domain=%q", reloadDown.Plan, reloadDown.CustomDomainStatus)
	}
	var activeCount, archivedCount int64
	db.Model(&models.Product{}).Where("store_id = ? AND is_active = ?", stDown.ID, true).Count(&activeCount)
	db.Model(&models.Product{}).Where("store_id = ? AND is_active = ? AND archived_at IS NOT NULL", stDown.ID, false).Count(&archivedCount)
	if activeCount != 2 || archivedCount != 2 {
		t.Fatalf("expected 2 active + 2 archived, got active=%d archived=%d", activeCount, archivedCount)
	}

	// RestoreArchivedProducts fails when free quota full, then succeeds after upgrading to pro_starter
	if _, _, err := RestoreArchivedProducts(db, stDown.ID); err == nil {
		t.Fatal("RestoreArchivedProducts expected full-quota error on free plan")
	}
	if _, err := UpgradeStorePlan(db, stDown.ID, "pro_starter", 1); err != nil {
		t.Fatalf("UpgradeStorePlan: %v", err)
	}
	restored, _, err := RestoreArchivedProducts(db, stDown.ID)
	if err != nil || restored != 2 {
		t.Fatalf("RestoreArchivedProducts after upgrade = %d, err=%v", restored, err)
	}
}

func TestW7_CreateOrder_GatewayManualProof_AndRevertReconcile(t *testing.T) {
	t.Setenv("AULAA_ALLOW_LOCAL_HTTP", "true")
	db := newHardeningDB(t)
	_ = db.AutoMigrate(&models.Notification{}, &models.EmailJob{})
	u, st := seedHardeningUserStore(t, db, "w7-ord-flow", "free", nil)

	// 1. Manual proof ownership and missing-field rejections
	manualRejectCases := []CreateOrderRequest{
		{PlanCode: "pro_starter", PaymentMethod: "qris", SenderAccountName: "", PaymentProofURL: "data:image/png;base64,AA=="},
		{PlanCode: "pro_starter", PaymentMethod: "qris", SenderAccountName: "Budi", PaymentProofURL: ""},
		{PlanCode: "pro_starter", PaymentMethod: "qris", SenderAccountName: "Budi", PaymentProofURL: "stores/99999/billing/proof.jpg"},
		{PlanCode: "pro_starter", PaymentMethod: "qris", SenderAccountName: "Budi", PaymentProofURL: "billing/users/99999/proof.jpg"},
		{PlanCode: "pro_starter", PaymentMethod: "qris", SenderAccountName: "Budi", PaymentProofURL: "platform/proof.jpg"},
	}
	for i, req := range manualRejectCases {
		if _, _, err := CreateSubscriptionOrder(db, st.ID, u.ID, req); err == nil {
			t.Fatalf("manual case %d expected error", i)
		}
	}

	// ExpectedUnitPrice mismatch
	wrongPrice := security.MoneyFromRupiah(999999)
	if _, _, err := CreateSubscriptionOrder(db, st.ID, u.ID, CreateOrderRequest{
		PlanCode:          "pro_starter",
		PaymentMethod:     "qris",
		SenderAccountName: "Budi",
		PaymentProofURL:   "data:image/png;base64,AA==",
		ExpectedUnitPrice: &wrongPrice,
	}); err == nil || !strings.Contains(err.Error(), "PRICE_CHANGED") {
		t.Fatalf("expected PRICE_CHANGED, got %v", err)
	}

	// 2. Gateway Aulaa mode: not configured, error rollback, and success with RedirectURL query merge
	_ = db.Model(&models.Setting{}).Where("key = ?", "payment_system_mode").Update("value", "gateway_aulaa").Error
	if _, _, err := CreateSubscriptionOrder(db, st.ID, u.ID, CreateOrderRequest{
		PlanCode:      "pro_starter",
		PaymentMode:   "gateway_aulaa",
		PaymentMethod: "qris",
	}); err == nil || !strings.Contains(err.Error(), "GATEWAY_NOT_CONFIGURED") {
		t.Fatalf("expected GATEWAY_NOT_CONFIGURED, got %v", err)
	}

	var shouldFail bool
	var capturedRedirect string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body AulaaCreatePaymentRequest
		_ = json.NewDecoder(r.Body).Decode(&body)
		capturedRedirect = body.RedirectURL
		if shouldFail {
			w.WriteHeader(http.StatusBadGateway)
			_, _ = w.Write([]byte(`{"error":"upstream down"}`))
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(AulaaCreatePaymentResponse{
			ID:          "pay_w7_001",
			OrderID:     body.OrderID,
			Amount:      body.Amount,
			Status:      "pending",
			PaymentLink: "https://pay.aulaa.example/pay_w7_001",
			ExpiredAt:   time.Now().UTC().Add(12 * time.Hour).Format(time.RFC3339),
		})
	}))
	defer srv.Close()

	_ = db.Create(&models.Setting{Key: "aulaa_base_url", Value: srv.URL}).Error
	_ = db.Create(&models.Setting{Key: "aulaa_api_key", Value: "live_real_key_123456"}).Error

	// Failure rolls back order cleanly
	shouldFail = true
	if _, _, err := CreateSubscriptionOrder(db, st.ID, u.ID, CreateOrderRequest{
		PlanCode:      "pro_starter",
		PaymentMode:   "gateway_aulaa",
		PaymentMethod: "qris",
	}); err == nil || !strings.Contains(err.Error(), "GATEWAY_UNAVAILABLE") {
		t.Fatalf("expected GATEWAY_UNAVAILABLE, got %v", err)
	}
	var leftover int64
	db.Model(&models.SubscriptionOrder{}).Where("store_id = ?", st.ID).Count(&leftover)
	if leftover != 0 {
		t.Fatalf("expected 0 orders after gateway rollback, got %d", leftover)
	}

	// Success with RedirectURL query merge
	shouldFail = false
	ord, _, err := CreateSubscriptionOrder(db, st.ID, u.ID, CreateOrderRequest{
		PlanCode:      "pro_starter",
		PaymentMode:   "gateway_aulaa",
		PaymentMethod: "qris",
		RedirectURL:   "https://catavor.com/admin?tab=sub",
	})
	if err != nil {
		t.Fatalf("CreateSubscriptionOrder gateway success failed: %v", err)
	}
	if ord.GatewayReference != "pay_w7_001" || !strings.Contains(capturedRedirect, "order_number="+ord.OrderNumber) {
		t.Fatalf("unexpected gateway order=%+v redirect=%q", ord, capturedRedirect)
	}

	orders, err := GetStoreSubscriptionOrders(db, st.ID)
	if err != nil || len(orders) != 1 {
		t.Fatalf("GetStoreSubscriptionOrders = %d, err=%v", len(orders), err)
	}

	// Approve -> then create a second paid pro_business order -> revert the second order and verify store falls back to pro_starter (not free!)
	if _, _, err := ApproveSubscriptionOrder(db, ord.ID, 99); err != nil {
		t.Fatalf("ApproveSubscriptionOrder #1: %v", err)
	}
	now := time.Now().UTC()
	paidAt := now.Add(-1 * time.Hour)
	ord2 := models.SubscriptionOrder{
		StoreID:        st.ID,
		UserID:         u.ID,
		OrderNumber:    "INV-SUB-W7-SECOND",
		PlanCode:       "pro_business",
		DurationMonths: 1,
		OriginalAmount: security.MoneyFromRupiah(129000),
		FinalAmount:    security.MoneyFromRupiah(129000),
		PaymentMode:    "manual_qris",
		PaymentMethod:  "qris",
		PaymentStatus:  "paid",
		PaidAt:         &paidAt,
	}
	if err := db.Create(&ord2).Error; err != nil {
		t.Fatalf("create ord2: %v", err)
	}
	_ = db.Model(&models.Store{}).Where("id = ?", st.ID).Updates(map[string]interface{}{
		"plan":                 "pro_business",
		"custom_domain_status": "active",
	}).Error

	// Reject ord2 -> ReconcileStorePlanAfterOrderRevertInTx restores pro_starter & expires custom domain
	rej, err := RejectSubscriptionOrder(db, ord2.ID, 77, "")
	if err != nil || rej.PaymentStatus != "rejected" || rej.RejectionReason == "" {
		t.Fatalf("RejectSubscriptionOrder = %+v, err=%v", rej, err)
	}
	// Idempotent re-reject returns without error
	if _, err := RejectSubscriptionOrder(db, ord2.ID, 77, "again"); err != nil {
		t.Fatalf("idempotent RejectSubscriptionOrder: %v", err)
	}
	var stAfter models.Store
	_ = db.First(&stAfter, st.ID).Error
	if stAfter.Plan != "pro_starter" || stAfter.CustomDomainStatus != "inactive_expired" {
		t.Fatalf("expected reconcile back to pro_starter + inactive_expired, got plan=%q dom=%q", stAfter.Plan, stAfter.CustomDomainStatus)
	}

	// Rejecting a cancelled order fails
	_ = db.Model(&models.SubscriptionOrder{}).Where("id = ?", ord2.ID).Update("payment_status", "cancelled").Error
	if _, err := RejectSubscriptionOrder(db, ord2.ID, 77, "nope"); err == nil {
		t.Fatal("RejectSubscriptionOrder on cancelled order expected error")
	}

	// ResetSubscriptionOrderToPending without proof -> pending; with proof -> pending_verification
	reset1, err := ResetSubscriptionOrderToPending(db, ord2.ID, 77)
	if err != nil || reset1.PaymentStatus != "pending" {
		t.Fatalf("ResetSubscriptionOrderToPending no-proof = %+v, err=%v", reset1, err)
	}
	_ = db.Model(&models.SubscriptionOrder{}).Where("id = ?", ord.ID).Update("payment_proof_url", "data:image/png;base64,AA==").Error
	reset2, err := ResetSubscriptionOrderToPending(db, ord.ID, 77)
	if err != nil || reset2.PaymentStatus != "pending_verification" {
		t.Fatalf("ResetSubscriptionOrderToPending with-proof = %+v, err=%v", reset2, err)
	}
	if _, err := ResetSubscriptionOrderToPending(db, 999999, 77); err == nil {
		t.Fatal("ResetSubscriptionOrderToPending missing id expected error")
	}
}

func TestW7_CouponService_ErrorsLegacySyncAndPatchMatrix(t *testing.T) {
	// 1. CouponPlanMismatchError formatting (0, 1, 2, 3 plans + AllowedPlans fallback)
	e0 := &CouponPlanMismatchError{Code: "C0"}
	if !errors.Is(e0, ErrCouponPlanMismatch) || !strings.Contains(e0.Error(), "C0") {
		t.Fatalf("e0 mismatch: %v", e0.Error())
	}
	e1 := &CouponPlanMismatchError{Code: "C1", AllowedPlans: []string{"pro_starter"}}
	if !strings.Contains(e1.Error(), "pro_starter") {
		t.Fatalf("e1 mismatch: %v", e1.Error())
	}
	e2 := &CouponPlanMismatchError{Code: "C2", PlanNames: []string{"Pro Starter", "Pro Bisnis"}}
	if !strings.Contains(e2.Error(), "Pro Starter atau Pro Bisnis") {
		t.Fatalf("e2 mismatch: %v", e2.Error())
	}
	e3 := &CouponPlanMismatchError{Code: "C3", PlanNames: []string{"A", "B", "C"}}
	if !strings.Contains(e3.Error(), "A, B, atau C") {
		t.Fatalf("e3 mismatch: %v", e3.Error())
	}

	// canonicalPlanCode & resolvePlanDisplayName fallbacks
	if got := canonicalPlanCode(nil, ""); got != "" {
		t.Fatalf("canonical empty = %q", got)
	}
	if got := canonicalPlanCode(nil, "pro"); got != "pro_starter" {
		t.Fatalf("canonical pro = %q", got)
	}
	if got := canonicalPlanCode(nil, "business"); got != "pro_business" {
		t.Fatalf("canonical business = %q", got)
	}
	if got := resolvePlanDisplayName(nil, "pro_starter"); got != "Pro Starter" {
		t.Fatalf("display pro_starter = %q", got)
	}
	if got := resolvePlanDisplayName(nil, "pro_business"); got != "Pro Bisnis" {
		t.Fatalf("display pro_business = %q", got)
	}
	if got := resolvePlanDisplayName(nil, "vip_tier"); got != "VIP TIER" {
		t.Fatalf("display vip_tier = %q", got)
	}

	// 2. Legacy master_coupons setting sync + SaveMasterCoupons upsert/delete
	db := newHardeningDB(t)
	legacyPayload := `[{"code":"leg10","label":"","type":"other","discount":-500,"usage_limit":-1,"used_count":-2,"max_uses_per_store":-1,"is_active":true}]`
	_ = db.Create(&models.Setting{Key: "master_coupons", Value: legacyPayload}).Error

	list, err := GetMasterCoupons(db)
	if err != nil || len(list) != 1 || list[0].Code != "LEG10" || list[0].MaxUsesPerStore != 1 {
		t.Fatalf("legacy sync GetMasterCoupons = %+v, err=%v", list, err)
	}
	if err := SaveMasterCoupons(db, []MasterCoupon{
		{Code: "   "},
		{Code: "LEG10", Label: "", Type: "discount", Discount: security.MoneyFromRupiah(10000), MaxUsesPerStore: -1, IsActive: true},
		{Code: "NEWFREE", Label: "Gratis", Type: "free", IsActive: true},
	}); err != nil {
		t.Fatalf("SaveMasterCoupons upsert: %v", err)
	}
	if err := SaveMasterCoupons(db, []MasterCoupon{
		{Code: "NEWFREE", Label: "Gratis 2", Type: "free", IsActive: true},
	}); err != nil {
		t.Fatalf("SaveMasterCoupons prune: %v", err)
	}

	// 3. UpdateCoupon validation matrix + ClearExpiry + ToggleCoupon + DeleteCoupon
	negDisc := security.MoneyFromRupiah(-100)
	if _, err := UpdateCoupon(db, "NEWFREE", CouponUpdatePatch{Discount: &negDisc}); err == nil {
		t.Fatal("expected negative discount error")
	}
	discType := "discount"
	zeroDisc := security.ZeroMoney()
	if _, err := UpdateCoupon(db, "NEWFREE", CouponUpdatePatch{Type: &discType, Discount: &zeroDisc}); err == nil {
		t.Fatal("expected zero discount error for discount type")
	}
	goodDisc := security.MoneyFromRupiah(12000)
	negLim := -5
	if _, err := UpdateCoupon(db, "NEWFREE", CouponUpdatePatch{Type: &discType, Discount: &goodDisc, UsageLimit: &negLim}); err == nil {
		t.Fatal("expected negative usage_limit error")
	}
	if _, err := UpdateCoupon(db, "NEWFREE", CouponUpdatePatch{Type: &discType, Discount: &goodDisc, MaxUsesPerStore: &negLim}); err == nil {
		t.Fatal("expected negative max_uses_per_store error")
	}
	freeScope := []string{"free"}
	if _, err := UpdateCoupon(db, "NEWFREE", CouponUpdatePatch{ApplicablePlans: &freeScope}); err == nil {
		t.Fatal("expected free scope rejection")
	}
	badScope := []string{"no_such_plan"}
	if _, err := UpdateCoupon(db, "NEWFREE", CouponUpdatePatch{ApplicablePlans: &badScope}); err == nil {
		t.Fatal("expected unknown plan scope rejection")
	}

	exp := time.Now().UTC().Add(48 * time.Hour)
	lim := 10
	perStore := 2
	inactive := false
	lbl := "Diskon W7"
	validScope := []string{"pro", "pro_starter", ""}
	upd, err := UpdateCoupon(db, "NEWFREE", CouponUpdatePatch{
		Label:           &lbl,
		Type:            &discType,
		Discount:        &goodDisc,
		ApplicablePlans: &validScope,
		UsageLimit:      &lim,
		MaxUsesPerStore: &perStore,
		IsActive:        &inactive,
		ExpiresAt:       &exp,
	})
	if err != nil || upd.Discount != goodDisc || upd.IsActive || upd.ExpiresAt == nil || len(upd.ApplicablePlans) != 1 {
		t.Fatalf("valid UpdateCoupon = %+v, err=%v", upd, err)
	}
	upd2, err := UpdateCoupon(db, "NEWFREE", CouponUpdatePatch{ClearExpiry: true})
	if err != nil || upd2.ExpiresAt != nil {
		t.Fatalf("ClearExpiry failed: %+v, err=%v", upd2, err)
	}
	toggled, err := ToggleCoupon(db, "NEWFREE")
	if err != nil || !toggled.IsActive {
		t.Fatalf("ToggleCoupon = %+v, err=%v", toggled, err)
	}
	deleted, err := DeleteCoupon(db, "NEWFREE")
	if err != nil || deleted.Code != "NEWFREE" {
		t.Fatalf("DeleteCoupon = %+v, err=%v", deleted, err)
	}
}
