package services

import (
	"testing"
	"time"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"gorm.io/gorm"
)

func newPaymentPolicyTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	db := newHardeningDB(t)
	if err := db.AutoMigrate(
		&models.AdSlot{},
		&models.AdCampaign{},
		&models.AdOrder{},
	); err != nil {
		t.Fatalf("automigrate ads tables: %v", err)
	}
	return db
}

func TestResolveAulaaAPIMethodCode(t *testing.T) {
	cases := []struct {
		in   string
		want string
	}{
		{"qris", "qris"},
		{"va", ""},
		{"ewallet", ""},
		{"cc", "credit_card"},
		{"credit_card", "credit_card"},
		{"bca_va", "bca_va"},
		{"dana", "dana"},
	}
	for _, tc := range cases {
		if got := ResolveAulaaAPIMethodCode(tc.in); got != tc.want {
			t.Errorf("ResolveAulaaAPIMethodCode(%q) = %q, want %q", tc.in, got, tc.want)
		}
	}
}

func TestPlatformPaymentPolicy_DynamicManualAndAulaaSubsets(t *testing.T) {
	db := newPaymentPolicyTestDB(t)

	// 1. Enable ONLY manual E-Wallet
	seedSettings := []models.Setting{
		{Key: "payment_system_mode", Value: "manual_ewallet"},
		{Key: "payment_manual_qris_enabled", Value: "0"},
		{Key: "payment_manual_bank_enabled", Value: "0"},
		{Key: "payment_manual_ewallet_enabled", Value: "1"},
		{Key: "payment_ewallet_provider", Value: "DANA"},
		{Key: "payment_ewallet_number", Value: "081234567890"},
		{Key: "payment_ewallet_holder", Value: "PT Catavor"},
	}
	for _, s := range seedSettings {
		db.Where("key = ?", s.Key).Assign(models.Setting{Value: s.Value}).FirstOrCreate(&models.Setting{Key: s.Key, Value: s.Value})
	}

	policy := LoadPlatformPaymentPolicy(db)
	if !policy.ManualEWalletEnabled || policy.ManualBankEnabled || policy.ManualQRISEnabled {
		t.Fatalf("unexpected manual flags: %+v", policy)
	}
	if got := policy.FirstEnabledManualMethod(); got != "ewallet" {
		t.Fatalf("FirstEnabledManualMethod = %q, want ewallet", got)
	}
	if fam, mode, meth, err := ValidatePaidCheckoutSelection(policy, "manual_ewallet", "ewallet"); err != nil || fam != "manual" || mode != "manual_ewallet" || meth != "ewallet" {
		t.Fatalf("ewallet selection failed: fam=%q mode=%q meth=%q err=%v", fam, mode, meth, err)
	}
	if _, _, _, err := ValidatePaidCheckoutSelection(policy, "manual_bank", "bank"); err == nil {
		t.Fatalf("disabled manual bank should fail validation")
	}
	if _, _, _, err := ValidatePaidCheckoutSelection(policy, "gateway_aulaa", "qris"); err == nil {
		t.Fatalf("cross-family gateway tamper should fail validation")
	}

	// 2. Switch to Aulaa Gateway with subset: QRIS + Credit Card only
	aulaaSettings := []models.Setting{
		{Key: "payment_system_mode", Value: "gateway_aulaa"},
		{Key: "payment_aulaa_channel_qris", Value: "1"},
		{Key: "payment_aulaa_channel_va", Value: "0"},
		{Key: "payment_aulaa_channel_ewallet", Value: "0"},
		{Key: "payment_aulaa_channel_cc", Value: "1"},
	}
	for _, s := range aulaaSettings {
		db.Where("key = ?", s.Key).Assign(models.Setting{Value: s.Value}).FirstOrCreate(&models.Setting{Key: s.Key, Value: s.Value})
	}
	policy = LoadPlatformPaymentPolicy(db)
	if fam, mode, meth, err := ValidatePaidCheckoutSelection(policy, "gateway_aulaa", "credit_card"); err != nil || fam != "gateway_aulaa" || mode != "gateway_aulaa" || meth != "credit_card" {
		t.Fatalf("cc subset selection failed: fam=%q mode=%q meth=%q err=%v", fam, mode, meth, err)
	}
	if _, _, _, err := ValidatePaidCheckoutSelection(policy, "gateway_aulaa", "bca_va"); err == nil {
		t.Fatalf("disabled VA channel should fail validation")
	}
	if _, _, _, err := ValidatePaidCheckoutSelection(policy, "gateway_aulaa", "ovo"); err == nil {
		t.Fatalf("disabled ewallet channel should fail validation")
	}
}

func TestManualEWalletOrder_UniqueCodeAndAdOrderCollisionAvoidance(t *testing.T) {
	db := newPaymentPolicyTestDB(t)
	db.Where("key = ?", "payment_system_mode").Delete(&models.Setting{})
	for _, s := range []models.Setting{
		{Key: "payment_system_mode", Value: "manual_ewallet"},
		{Key: "payment_manual_qris_enabled", Value: "0"},
		{Key: "payment_manual_bank_enabled", Value: "0"},
		{Key: "payment_manual_ewallet_enabled", Value: "1"},
	} {
		db.Create(&s)
	}

	u, st := seedHardeningUserStore(t, db, "ewallet-u", "free", nil)

	// Create an existing pending AdOrder with 30123 so AllocateUniqueNominal skips 30123 even across tables
	adOrd := models.AdOrder{
		OrderNumber:          "INV-AD-COLL-1",
		CampaignID:           1,
		StoreID:              st.ID,
		UserID:               u.ID,
		SlotNameSnapshot:     "Slot Test",
		PricingModelSnapshot: "flat_daily",
		DurationDays:         3,
		OriginalAmount:       security.MoneyFromRupiah(30000),
		UniqueCode:           123,
		FinalAmount:          security.MoneyFromRupiah(30123),
		PaymentMode:          "manual_ewallet",
		PaymentMethod:        "ewallet",
		PaymentStatus:        "pending",
	}
	if err := db.Create(&adOrd).Error; err != nil {
		t.Fatalf("seed adOrd: %v", err)
	}

	ord, _, err := CreateSubscriptionOrder(db, st.ID, u.ID, CreateOrderRequest{
		PlanCode:          "pro_starter",
		PaymentMode:       "manual_ewallet",
		PaymentMethod:     "ewallet",
		PaymentProofURL:   "data:image/png;base64,iVBORw0KGgo=",
		SenderAccountName: "Dzikri Ewallet",
	})
	if err != nil {
		t.Fatalf("CreateSubscriptionOrder ewallet failed: %v", err)
	}
	if ord.PaymentMode != "manual_ewallet" || ord.PaymentMethod != "ewallet" {
		t.Fatalf("unexpected order mode/method: %q / %q", ord.PaymentMode, ord.PaymentMethod)
	}
	if ord.UniqueCode < 1 || ord.UniqueCode > 999 {
		t.Fatalf("manual ewallet should allocate 3-digit unique code, got %d", ord.UniqueCode)
	}
}

func TestProcessExpiredPendingOrders_ExpiresAdOrdersAndCompletesCampaigns(t *testing.T) {
	db := newPaymentPolicyTestDB(t)
	u, st := seedHardeningUserStore(t, db, "exp-ads", "pro_starter", nil)

	past := time.Now().UTC().Add(-2 * time.Hour)
	campPending := models.AdCampaign{
		CampaignCode: "CMP-EXP-1",
		StoreID:      st.ID,
		AdSlotID:     1,
		TargetID:     uint64(st.ID),
		CampaignName: "Expired Pending Camp",
		Status:       "pending_payment",
	}
	db.Create(&campPending)
	adOrd := models.AdOrder{
		OrderNumber:          "INV-AD-EXP-1",
		CampaignID:           campPending.ID,
		StoreID:              st.ID,
		UserID:               u.ID,
		SlotNameSnapshot:     "Slot",
		PricingModelSnapshot: "flat_daily",
		DurationDays:         3,
		OriginalAmount:       security.MoneyFromRupiah(50000),
		FinalAmount:          security.MoneyFromRupiah(50000),
		PaymentMode:          "gateway_aulaa",
		PaymentMethod:        "qris",
		PaymentStatus:        "pending",
		ExpiresAt:            &past,
	}
	db.Create(&adOrd)

	campEnded := models.AdCampaign{
		CampaignCode: "CMP-DONE-1",
		StoreID:      st.ID,
		AdSlotID:     1,
		TargetID:     uint64(st.ID),
		CampaignName: "Ended Active Camp",
		StartAt:      past.Add(-48 * time.Hour),
		EndAt:        past,
		Status:       "active",
	}
	db.Create(&campEnded)

	if err := ProcessExpiredPendingOrders(db); err != nil {
		t.Fatalf("ProcessExpiredPendingOrders: %v", err)
	}

	var refreshedOrd models.AdOrder
	db.First(&refreshedOrd, adOrd.ID)
	if refreshedOrd.PaymentStatus != "expired" {
		t.Fatalf("adOrd.PaymentStatus = %q, want expired", refreshedOrd.PaymentStatus)
	}
	var refreshedPendingCamp models.AdCampaign
	db.First(&refreshedPendingCamp, campPending.ID)
	if refreshedPendingCamp.Status != "cancelled" {
		t.Fatalf("campPending.Status = %q, want cancelled", refreshedPendingCamp.Status)
	}
	var refreshedEndedCamp models.AdCampaign
	db.First(&refreshedEndedCamp, campEnded.ID)
	if refreshedEndedCamp.Status != "completed" {
		t.Fatalf("campEnded.Status = %q, want completed", refreshedEndedCamp.Status)
	}
}

func TestPlatformPaymentPolicy_CombinedModeAndSecurityTamper(t *testing.T) {
	db := newPaymentPolicyTestDB(t)

	// Combined mode: Manual QRIS active + Aulaa Gateway (QRIS, VA, E-Wallet active, CC disabled)
	seed := []models.Setting{
		{Key: "payment_system_mode", Value: "combined"},
		{Key: "payment_gateway_aulaa_enabled", Value: "1"},
		{Key: "payment_manual_enabled", Value: "1"},
		{Key: "payment_manual_qris_enabled", Value: "1"},
		{Key: "payment_manual_bank_enabled", Value: "0"},
		{Key: "payment_manual_ewallet_enabled", Value: "0"},
		{Key: "payment_aulaa_channel_qris", Value: "1"},
		{Key: "payment_aulaa_channel_va", Value: "1"},
		{Key: "payment_aulaa_channel_ewallet", Value: "1"},
		{Key: "payment_aulaa_channel_cc", Value: "0"},
	}
	for _, s := range seed {
		db.Where("key = ?", s.Key).Assign(models.Setting{Value: s.Value}).FirstOrCreate(&models.Setting{Key: s.Key, Value: s.Value})
	}

	policy := LoadPlatformPaymentPolicy(db)
	if !policy.AllowsGatewayAulaa() || !policy.AllowsManual() || policy.IsMaintenance() {
		t.Fatalf("expected both gateway and manual enabled in combined mode, got %+v", policy)
	}

	// 1. Both QRIS manual AND Aulaa non-QRIS/QRIS must pass with explicit modes
	if fam, mode, meth, err := ValidatePaidCheckoutSelection(policy, "manual_qris", "qris"); err != nil || fam != "manual" || mode != "manual_qris" || meth != "qris" {
		t.Fatalf("combined manual qris failed: fam=%q mode=%q meth=%q err=%v", fam, mode, meth, err)
	}
	if fam, mode, meth, err := ValidatePaidCheckoutSelection(policy, "gateway_aulaa", "qris"); err != nil || fam != "gateway_aulaa" || mode != "gateway_aulaa" || meth != "qris" {
		t.Fatalf("combined aulaa qris failed: fam=%q mode=%q meth=%q err=%v", fam, mode, meth, err)
	}
	if fam, mode, meth, err := ValidatePaidCheckoutSelection(policy, "gateway_aulaa", "va"); err != nil || fam != "gateway_aulaa" || mode != "gateway_aulaa" || meth != "va" {
		t.Fatalf("combined aulaa va failed: fam=%q mode=%q meth=%q err=%v", fam, mode, meth, err)
	}
	if fam, mode, meth, err := ValidatePaidCheckoutSelection(policy, "gateway_aulaa", "bca_va"); err != nil || fam != "gateway_aulaa" || mode != "gateway_aulaa" || meth != "bca_va" {
		t.Fatalf("combined aulaa bca_va failed: fam=%q mode=%q meth=%q err=%v", fam, mode, meth, err)
	}
	if fam, mode, meth, err := ValidatePaidCheckoutSelection(policy, "gateway_aulaa", "dana"); err != nil || fam != "gateway_aulaa" || mode != "gateway_aulaa" || meth != "dana" {
		t.Fatalf("combined aulaa dana failed: fam=%q mode=%q meth=%q err=%v", fam, mode, meth, err)
	}

	// 2. Disabled sub-channels and invalid mode names must still fail strictly
	if _, _, _, err := ValidatePaidCheckoutSelection(policy, "manual_bank", "bank"); err == nil {
		t.Fatal("disabled manual bank should fail in combined mode")
	}
	if _, _, _, err := ValidatePaidCheckoutSelection(policy, "gateway_aulaa", "credit_card"); err == nil {
		t.Fatal("disabled aulaa cc should fail in combined mode")
	}
	if _, _, _, err := ValidatePaidCheckoutSelection(policy, "combined", "qris"); err == nil {
		t.Fatal("ambiguous 'combined' as checkout payment_mode should fail")
	}

	// 3. Maintenance overrides even if family flags remain '1'
	db.Model(&models.Setting{}).Where("key = ?", "payment_system_mode").Update("value", "maintenance")
	maintPolicy := LoadPlatformPaymentPolicy(db)
	if !maintPolicy.IsMaintenance() || maintPolicy.AllowsGatewayAulaa() || maintPolicy.AllowsManual() {
		t.Fatalf("maintenance mode must block both families: %+v", maintPolicy)
	}
	if _, _, _, err := ValidatePaidCheckoutSelection(maintPolicy, "gateway_aulaa", "qris"); err == nil {
		t.Fatal("maintenance must block gateway checkout")
	}
	if _, _, _, err := ValidatePaidCheckoutSelection(maintPolicy, "manual_qris", "qris"); err == nil {
		t.Fatal("maintenance must block manual checkout")
	}
}
