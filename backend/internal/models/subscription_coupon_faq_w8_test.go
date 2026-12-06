package models

import (
	"testing"
	"time"

	"catavor-backend/internal/security"
	"gorm.io/datatypes"
)

func TestW8_PlatformFAQ_TableName(t *testing.T) {
	if got := (PlatformFAQ{}).TableName(); got != "platform_faqs" {
		t.Fatalf("expected table name platform_faqs, got %q", got)
	}
}

func TestW8_Coupon_TableNamesAndApplicablePlans(t *testing.T) {
	if got := (Coupon{}).TableName(); got != "coupons" {
		t.Fatalf("expected coupons, got %q", got)
	}
	if got := (CouponRedemption{}).TableName(); got != "coupon_redemptions" {
		t.Fatalf("expected coupon_redemptions, got %q", got)
	}

	cases := []struct {
		name string
		raw  datatypes.JSON
		want []string
	}{
		{name: "empty json", raw: nil, want: []string{}},
		{name: "invalid json", raw: datatypes.JSON(`{not-an-array`), want: []string{}},
		{
			name: "normalizes deduplicates skips blank and free",
			raw:  datatypes.JSON(`[" Pro_Starter ", "", "FREE", "pro_starter", "PRO_BUSINESS", "  "]`),
			want: []string{"pro_starter", "pro_business"},
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := (Coupon{ApplicablePlans: tc.raw}).GetApplicablePlans()
			if len(got) != len(tc.want) {
				t.Fatalf("expected %v, got %v", tc.want, got)
			}
			for i := range tc.want {
				if got[i] != tc.want[i] {
					t.Fatalf("index %d: expected %q, got %q", i, tc.want[i], got[i])
				}
			}
		})
	}
}

func TestW8_SubscriptionPlan_PricingHydrationAndAfterFind(t *testing.T) {
	if got := (SubscriptionPlan{}).TableName(); got != "subscription_plans" {
		t.Fatalf("expected subscription_plans, got %q", got)
	}

	now := time.Date(2026, 6, 15, 12, 0, 0, 0, time.UTC)
	past := now.Add(-1 * time.Hour)
	future := now.Add(2 * time.Hour)

	var nilPlan *SubscriptionPlan
	if got := nilPlan.ResolveEffectivePricingAt(now); got.IsPromoActive || got.EffectivePrice.IsPositive() {
		t.Fatalf("expected zero pricing for nil plan, got %+v", got)
	}
	nilPlan.HydrateComputedFields(now) // must not panic

	freePlan := &SubscriptionPlan{
		Code:         " FREE ",
		PriceMonthly: security.MoneyFromRupiah(50000),
	}
	freeResolved := freePlan.ResolveEffectivePricingAt(now)
	if freeResolved.EffectivePrice.IsPositive() || freeResolved.IsPromoActive {
		t.Fatalf("free plan should always resolve to 0, got %+v", freeResolved)
	}

	zeroBase := &SubscriptionPlan{
		Code:         "pro_starter",
		PriceMonthly: security.ZeroMoney(),
	}
	if zeroResolved := zeroBase.ResolveEffectivePricingAt(now); zeroResolved.EffectivePrice.IsPositive() {
		t.Fatalf("non-positive base price should resolve to 0, got %+v", zeroResolved)
	}

	// Active promo with typical discount (~40%)
	promoNormal := security.MoneyFromRupiah(60000)
	planActive := &SubscriptionPlan{
		Code:              "pro_starter",
		PriceMonthly:      security.MoneyFromRupiah(100000),
		PromoPriceMonthly: &promoNormal,
		PromoStartsAt:     &past,
		PromoEndsAt:       &future,
		Version:           0,
		FeaturesRaw:       datatypes.JSON(`[{"label":"Domain kustom","highlight":true,"included":true}]`),
	}
	planActive.HydrateComputedFields(now)
	if !planActive.IsPromoActive || planActive.EffectivePrice.RupiahInt64() != 60000 || planActive.CompareAtPrice.RupiahInt64() != 100000 || planActive.DiscountPercent != 40 {
		t.Fatalf("unexpected active promo hydration: %+v", planActive)
	}
	if planActive.Version != 1 {
		t.Fatalf("expected Version clamped to 1, got %d", planActive.Version)
	}
	if len(planActive.Features) != 1 || planActive.Features[0].Label != "Domain kustom" {
		t.Fatalf("expected 1 decoded feature, got %+v", planActive.Features)
	}

	// Tiny discount (<0.5%) clamps DiscountPercent up to 1
	promoTiny := security.MoneyFromRupiah(999900)
	planTiny := &SubscriptionPlan{
		Code:              "pro_business",
		PriceMonthly:      security.MoneyFromRupiah(1000000),
		PromoPriceMonthly: &promoTiny,
	}
	if res := planTiny.ResolveEffectivePricingAt(now); !res.IsPromoActive || res.DiscountPercent != 1 {
		t.Fatalf("expected tiny discount clamped to 1%%, got %+v", res)
	}

	// Extreme discount (>99.5%) clamps DiscountPercent down to 99
	promoHuge := security.MoneyFromRupiah(1)
	planHuge := &SubscriptionPlan{
		Code:              "pro_business",
		PriceMonthly:      security.MoneyFromRupiah(1000000),
		PromoPriceMonthly: &promoHuge,
	}
	if res := planHuge.ResolveEffectivePricingAt(now); !res.IsPromoActive || res.DiscountPercent != 99 {
		t.Fatalf("expected huge discount clamped to 99%%, got %+v", res)
	}

	// Promo outside active window (not started yet or already expired) falls back to base price
	planFuture := &SubscriptionPlan{
		Code:              "pro_starter",
		PriceMonthly:      security.MoneyFromRupiah(100000),
		PromoPriceMonthly: &promoNormal,
		PromoStartsAt:     &future,
	}
	if res := planFuture.ResolveEffectivePricingAt(now); res.IsPromoActive || res.EffectivePrice.RupiahInt64() != 100000 {
		t.Fatalf("expected future promo inactive, got %+v", res)
	}

	planExpired := &SubscriptionPlan{
		Code:              "pro_starter",
		PriceMonthly:      security.MoneyFromRupiah(100000),
		PromoPriceMonthly: &promoNormal,
		PromoEndsAt:       &past,
	}
	if res := planExpired.ResolveEffectivePricingAt(now); res.IsPromoActive || res.EffectivePrice.RupiahInt64() != 100000 {
		t.Fatalf("expected expired promo inactive, got %+v", res)
	}

	// Invalid features JSON + AfterFind hook
	planAfterFind := &SubscriptionPlan{
		Code:         "pro_starter",
		PriceMonthly: security.MoneyFromRupiah(75000),
		FeaturesRaw:  datatypes.JSON(`invalid-json`),
	}
	if err := planAfterFind.AfterFind(nil); err != nil {
		t.Fatalf("AfterFind returned unexpected error: %v", err)
	}
	if planAfterFind.Features == nil || len(planAfterFind.Features) != 0 {
		t.Fatalf("expected empty non-nil features slice on invalid JSON, got %#v", planAfterFind.Features)
	}
	if planAfterFind.EffectivePrice.RupiahInt64() != 75000 {
		t.Fatalf("expected EffectivePrice 75000 after AfterFind, got %d", planAfterFind.EffectivePrice.RupiahInt64())
	}
}
