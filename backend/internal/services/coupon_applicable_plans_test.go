package services

import (
	"errors"
	"strings"
	"testing"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
)

func openCouponPlanTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.SubscriptionPlan{}, &models.Coupon{}, &models.CouponRedemption{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	seedPlans := []models.SubscriptionPlan{
		{Code: "free", Name: "Gratis", PriceMonthly: security.ZeroMoney(), IsActive: true, SortOrder: 1},
		{Code: "pro_starter", Name: "Pro Starter", PriceMonthly: security.MoneyFromRupiah(30000), IsActive: true, SortOrder: 2},
		{Code: "pro_business", Name: "Pro Bisnis", PriceMonthly: security.MoneyFromRupiah(129000), IsActive: true, SortOrder: 3},
		{Code: "pro_enterprise", Name: "Enterprise", PriceMonthly: security.MoneyFromRupiah(299000), IsActive: true, SortOrder: 4},
	}
	for _, p := range seedPlans {
		if err := db.Create(&p).Error; err != nil {
			t.Fatalf("seed plan %s: %v", p.Code, err)
		}
	}
	return db
}

func TestCouponApplicablePlans_LifecycleAndValidation(t *testing.T) {
	db := openCouponPlanTestDB(t)

	// 1. Admin cannot restrict a coupon to "free" or an unknown plan code.
	if _, err := CreateCoupon(db, MasterCoupon{
		Code:            "BADFREE",
		Label:           "Invalid Free",
		Type:            "free",
		ApplicablePlans: []string{"free"},
		IsActive:        true,
	}); err == nil {
		t.Fatal("expected error when restricting coupon to free plan")
	}
	if _, err := CreateCoupon(db, MasterCoupon{
		Code:            "BADPLAN",
		Label:           "Invalid Plan",
		Type:            "free",
		ApplicablePlans: []string{"paket_khayalan"},
		IsActive:        true,
	}); err == nil {
		t.Fatal("expected error when restricting coupon to unknown plan")
	}

	// 2. Create pro_starter-only free coupon (normalizes duplicates cleanly).
	created, err := CreateCoupon(db, MasterCoupon{
		Code:            "FREEPRO",
		Label:           "Gratis 1 Bulan Pro Starter",
		Type:            "free",
		ApplicablePlans: []string{"pro_starter", "PRO_STARTER"},
		UsageLimit:      5,
		MaxUsesPerStore: 1,
		IsActive:        true,
	})
	if err != nil {
		t.Fatalf("CreateCoupon FREEPRO: %v", err)
	}
	if len(created.ApplicablePlans) != 1 || created.ApplicablePlans[0] != "pro_starter" {
		t.Fatalf("ApplicablePlans = %v, want [pro_starter]", created.ApplicablePlans)
	}

	// 3. Allowed on pro_starter, rejected with ErrCouponPlanMismatch on pro_business.
	if _, disc, fin, err := ValidateCoupon(db, "FREEPRO", "pro_starter", security.MoneyFromRupiah(30000)); err != nil || disc != security.MoneyFromRupiah(30000) || !fin.IsZero() {
		t.Fatalf("ValidateCoupon pro_starter = (disc=%s, fin=%s, err=%v)", disc, fin, err)
	}
	_, _, _, mismatchErr := ValidateCoupon(db, "FREEPRO", "pro_business", security.MoneyFromRupiah(129000))
	if !errors.Is(mismatchErr, ErrCouponPlanMismatch) {
		t.Fatalf("expected ErrCouponPlanMismatch for pro_business, got: %v", mismatchErr)
	}
	if !strings.Contains(mismatchErr.Error(), "Pro Starter") {
		t.Fatalf("mismatch error should name Pro Starter, got: %q", mismatchErr.Error())
	}

	// 4. Transactional reserve rejects wrong plan WITHOUT incrementing used_count.
	if txErr := db.Transaction(func(tx *gorm.DB) error {
		_, _, _, _, rErr := ValidateAndReserveCouponForPlanInTx(tx, "FREEPRO", 1, 10, nil, "pro_business", security.MoneyFromRupiah(129000))
		return rErr
	}); !errors.Is(txErr, ErrCouponPlanMismatch) {
		t.Fatalf("ValidateAndReserveCouponForPlanInTx mismatch err = %v", txErr)
	}
	var refreshed models.Coupon
	if err := db.Where("code = ?", "FREEPRO").First(&refreshed).Error; err != nil {
		t.Fatal(err)
	}
	if refreshed.UsedCount != 0 {
		t.Fatalf("UsedCount incremented after mismatch = %d, want 0", refreshed.UsedCount)
	}

	// 5. UpdateCoupon expands to multi-plan (pro_starter + pro_enterprise), then clears back to empty [].
	multi := []string{"pro_starter", "pro_enterprise"}
	updated, err := UpdateCoupon(db, "FREEPRO", CouponUpdatePatch{
		ApplicablePlans: &multi,
	})
	if err != nil {
		t.Fatalf("UpdateCoupon multi: %v", err)
	}
	if len(updated.ApplicablePlans) != 2 {
		t.Fatalf("Updated ApplicablePlans = %v, want 2 items", updated.ApplicablePlans)
	}
	if _, _, _, err := ValidateCoupon(db, "FREEPRO", "pro_enterprise", security.MoneyFromRupiah(299000)); err != nil {
		t.Fatalf("expected dynamic pro_enterprise to pass: %v", err)
	}
	if _, _, _, err := ValidateCoupon(db, "FREEPRO", "pro_business", security.MoneyFromRupiah(129000)); !errors.Is(err, ErrCouponPlanMismatch) {
		t.Fatalf("expected pro_business to still be rejected: %v", err)
	}

	clearAll := []string{}
	cleared, err := UpdateCoupon(db, "FREEPRO", CouponUpdatePatch{
		ApplicablePlans: &clearAll,
	})
	if err != nil {
		t.Fatalf("UpdateCoupon clearAll: %v", err)
	}
	if len(cleared.ApplicablePlans) != 0 {
		t.Fatalf("Cleared ApplicablePlans = %v, want empty []", cleared.ApplicablePlans)
	}
	if _, _, _, err := ValidateCoupon(db, "FREEPRO", "pro_business", security.MoneyFromRupiah(129000)); err != nil {
		t.Fatalf("cleared coupon must work for all paid plans: %v", err)
	}
}
