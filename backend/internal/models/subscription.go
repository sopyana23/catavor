package models

import (
	"encoding/json"
	"strings"
	"time"

	"catavor-backend/internal/security"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

// PlanFeatureItem represents one customizable benefit bullet displayed on plan cards.
type PlanFeatureItem struct {
	Label     string `json:"label"`
	Highlight bool   `json:"highlight"`
	Included  bool   `json:"included"`
}

// EffectivePlanPricing captures server-authoritative base, promo, and active billing unit price.
type EffectivePlanPricing struct {
	EffectivePrice  security.Money
	CompareAtPrice  security.Money
	IsPromoActive   bool
	DiscountPercent int
}

// SubscriptionPlan represents a dynamically configured subscription tier.
type SubscriptionPlan struct {
	ID                 uint              `gorm:"primaryKey;autoIncrement" json:"id"`
	Code               string            `gorm:"size:50;uniqueIndex;not null" json:"code"` // free | pro_starter | pro_business
	Name               string            `gorm:"size:100;not null" json:"name"`
	BadgeLabel         string            `gorm:"size:50" json:"badge_label"`
	Description        string            `gorm:"type:text" json:"description"`
	PriceMonthly       security.Money    `gorm:"type:decimal(15,2);default:0" json:"price_monthly"`
	PriceAnnual        security.Money    `gorm:"type:decimal(15,2);default:0" json:"price_annual"`
	PromoPriceMonthly  *security.Money   `gorm:"type:decimal(15,2)" json:"promo_price_monthly,omitempty"`
	PromoLabel         string            `gorm:"size:60" json:"promo_label"`
	PromoStartsAt      *time.Time        `json:"promo_starts_at,omitempty"`
	PromoEndsAt        *time.Time        `json:"promo_ends_at,omitempty"`
	FeaturesRaw        datatypes.JSON    `gorm:"column:features;type:jsonb" json:"-"`
	Features           []PlanFeatureItem `gorm:"-" json:"features"`
	IsHighlighted      bool              `gorm:"default:false" json:"is_highlighted"`
	Version            int               `gorm:"default:1;not null" json:"version"`
	StorageLimitBytes  int64             `gorm:"default:104857600" json:"storage_limit_bytes"` // 100MB, 2GB, 10GB
	MaxItems           int               `gorm:"default:15" json:"max_items"`                  // 15, 150, -1 (unlimited)
	MaxImagesPerItem   int               `gorm:"default:10" json:"max_images_per_item"`        // Standard 10 photos
	HasCustomDomain    bool              `gorm:"default:false" json:"has_custom_domain"`
	HasVerifiedBadge   bool              `gorm:"default:false" json:"has_verified_badge"`
	HasPrioritySearch  bool              `json:"has_priority_search" gorm:"default:false"`
	HasPrioritySupport bool              `json:"has_priority_support" gorm:"default:false"`
	IsActive           bool              `gorm:"default:true" json:"is_active"`
	SortOrder          int               `gorm:"default:0" json:"sort_order"`
	EffectivePrice     security.Money    `gorm:"-" json:"effective_price_monthly"`
	CompareAtPrice     security.Money    `gorm:"-" json:"compare_at_price_monthly"`
	IsPromoActive      bool              `gorm:"-" json:"is_promo_active"`
	DiscountPercent    int               `gorm:"-" json:"discount_percent"`
	CreatedAt          time.Time         `json:"created_at"`
	UpdatedAt          time.Time         `json:"updated_at"`
}

// TableName explicitly maps to 'subscription_plans' table.
func (SubscriptionPlan) TableName() string {
	return "subscription_plans"
}

// ResolveEffectivePricingAt computes whether promotional strikethrough pricing applies at `now`.
func (p *SubscriptionPlan) ResolveEffectivePricingAt(now time.Time) EffectivePlanPricing {
	if p == nil {
		return EffectivePlanPricing{}
	}
	base := p.PriceMonthly.ClampZero()
	if strings.EqualFold(strings.TrimSpace(p.Code), "free") || !base.IsPositive() {
		return EffectivePlanPricing{
			EffectivePrice: security.ZeroMoney(),
			CompareAtPrice: security.ZeroMoney(),
		}
	}

	if p.PromoPriceMonthly != nil && p.PromoPriceMonthly.IsPositive() && p.PromoPriceMonthly.Lt(base) {
		startsOK := p.PromoStartsAt == nil || !now.Before(*p.PromoStartsAt)
		endsOK := p.PromoEndsAt == nil || !now.After(*p.PromoEndsAt)
		if startsOK && endsOK {
			promo := *p.PromoPriceMonthly
			baseRp := base.RupiahInt64()
			promoRp := promo.RupiahInt64()
			pct := 0
			if baseRp > 0 {
				pct = int(((baseRp - promoRp)*100 + baseRp/2) / baseRp)
				if pct < 1 {
					pct = 1
				} else if pct > 99 {
					pct = 99
				}
			}
			return EffectivePlanPricing{
				EffectivePrice:  promo,
				CompareAtPrice:  base,
				IsPromoActive:   true,
				DiscountPercent: pct,
			}
		}
	}

	return EffectivePlanPricing{
		EffectivePrice: base,
		CompareAtPrice: security.ZeroMoney(),
	}
}

// HydrateComputedFields populates computed pricing fields and decodes the JSONB feature list.
func (p *SubscriptionPlan) HydrateComputedFields(now time.Time) {
	if p == nil {
		return
	}
	resolved := p.ResolveEffectivePricingAt(now)
	p.EffectivePrice = resolved.EffectivePrice
	p.CompareAtPrice = resolved.CompareAtPrice
	p.IsPromoActive = resolved.IsPromoActive
	p.DiscountPercent = resolved.DiscountPercent

	if p.Version < 1 {
		p.Version = 1
	}

	var items []PlanFeatureItem
	if len(p.FeaturesRaw) > 0 {
		_ = json.Unmarshal(p.FeaturesRaw, &items)
	}
	if items == nil {
		items = []PlanFeatureItem{}
	}
	p.Features = items
}

// AfterFind automatically hydrates computed pricing and feature slices after GORM loads a row.
func (p *SubscriptionPlan) AfterFind(_ *gorm.DB) error {
	p.HydrateComputedFields(time.Now().UTC())
	return nil
}
