package services

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/storage"

	"github.com/rs/zerolog/log"
	"golang.org/x/sync/singleflight"
	"gorm.io/datatypes"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var (
	quotaSingleflight    singleflight.Group
	subOrderTablePresent sync.Map // keyed by *gorm.DB pointer to avoid repeated information_schema queries
)

func hasSubscriptionOrderTable(db *gorm.DB) bool {
	if db == nil {
		return false
	}
	if v, ok := subOrderTablePresent.Load(db); ok {
		return v.(bool)
	}
	has := db.Migrator().HasTable(&models.SubscriptionOrder{})
	// Cache positive results (and negative ones if table isn't created on that test DB)
	subOrderTablePresent.Store(db, has)
	return has
}

type PendingSubscriptionOrderSummary struct {
	ID                 uint           `json:"id"`
	OrderNumber        string         `json:"order_number"`
	PlanCode           string         `json:"plan_code"`
	PlanName           string         `json:"plan_name"`
	FinalAmount        security.Money `json:"final_amount"`
	UniqueCode         int            `json:"unique_code"`
	PaymentMethod      string         `json:"payment_method"`
	PaymentMode        string         `json:"payment_mode"`
	GatewayProvider    string         `json:"gateway_provider,omitempty"`
	GatewayReference   string         `json:"gateway_reference,omitempty"`
	GatewayPaymentLink string         `json:"gateway_payment_link,omitempty"`
	PaymentStatus      string         `json:"payment_status"`
	CreatedAt          time.Time      `json:"created_at"`
	ExpiresAt          *time.Time     `json:"expires_at,omitempty"`
}

type StoreQuotaInfo struct {
	StoreID                       uint                             `json:"store_id"`
	StoreSlug                     string                           `json:"store_slug"`
	StoreTitle                    string                           `json:"store_title"`
	Timezone                      string                           `json:"timezone"`
	TimezoneLabel                 string                           `json:"timezone_label"`
	Plan                          models.SubscriptionPlan          `json:"plan"`
	NextPlan                      *models.SubscriptionPlan         `json:"next_plan,omitempty"`
	PendingOrder                  *PendingSubscriptionOrderSummary `json:"pending_order,omitempty"`
	PlanStatus                    string                           `json:"plan_status"` // active | grace_period | expired
	PlanExpiresAt                 *time.Time                       `json:"plan_expires_at,omitempty"`
	GracePeriodUntil              *time.Time                       `json:"grace_period_until,omitempty"`
	DaysRemaining                 int                              `json:"days_remaining"`
	IsInGracePeriod               bool                             `json:"is_in_grace_period"`
	RemainingCreditAmount         security.Money                   `json:"remaining_credit_amount"`
	ActiveItemsCount              int64                            `json:"active_items_count"`
	ArchivedItemsCount            int64                            `json:"archived_items_count"`
	TotalItemsCount               int64                            `json:"total_items_count"`
	MaxItems                      int                              `json:"max_items"`
	StorageUsedBytes              int64                            `json:"storage_used_bytes"`
	StorageLimitBytes             int64                            `json:"storage_limit_bytes"`
	StorageUsagePercent           float64                          `json:"storage_usage_percent"`
	ItemsUsagePercent             float64                          `json:"items_usage_percent"`
	IsStorageOverLimit            bool                             `json:"is_storage_over_limit"`
	IsItemsOverLimit              bool                             `json:"is_items_over_limit"`
	CustomDomain                  *string                          `json:"custom_domain,omitempty"`
	CustomDomainStatus            string                           `json:"custom_domain_status"`
	CustomDomainVerificationToken string                           `json:"custom_domain_verification_token,omitempty"`
	CustomDomainVerifiedAt        *time.Time                       `json:"custom_domain_verified_at,omitempty"`
	CustomDomainLastCheckedAt     *time.Time                       `json:"custom_domain_last_checked_at,omitempty"`
	CustomDomainError             string                           `json:"custom_domain_error,omitempty"`
	CustomDomainDNSTarget         string                           `json:"custom_domain_dns_target,omitempty"`
	CustomDomainEdgeIP            string                           `json:"custom_domain_edge_ip,omitempty"`
	CustomDomainTXTHost           string                           `json:"custom_domain_txt_host,omitempty"`
	CustomDomainTXTRecordHost     string                           `json:"custom_domain_txt_record_host,omitempty"`
	CustomDomainIsApex            bool                             `json:"custom_domain_is_apex"`
}

func encodeDefaultPlanFeatures(items []models.PlanFeatureItem) datatypes.JSON {
	raw, err := json.Marshal(items)
	if err != nil {
		return datatypes.JSON([]byte("[]"))
	}
	return datatypes.JSON(raw)
}

func defaultPlanFeaturesByCode(code string) []models.PlanFeatureItem {
	switch strings.ToLower(strings.TrimSpace(code)) {
	case "free":
		return []models.PlanFeatureItem{
			{Label: "Maksimal 15 item produk aktif", Highlight: false, Included: true},
			{Label: "Hingga 10 foto HD/item (WebP otomatis)", Highlight: false, Included: true},
			{Label: "Halaman profil bisnis Tentang Kami", Highlight: false, Included: true},
			{Label: "Tautan toko kustom & QR Code cetak", Highlight: false, Included: true},
			{Label: "WhatsApp Direct Order", Highlight: false, Included: true},
			{Label: "Watermark Catavor aktif", Highlight: false, Included: false},
		}
	case "pro_starter":
		return []models.PlanFeatureItem{
			{Label: "150 item produk aktif", Highlight: true, Included: true},
			{Label: "Hingga 10 foto HD/item (WebP otomatis)", Highlight: true, Included: true},
			{Label: "Lencana Toko Terverifikasi", Highlight: false, Included: true},
			{Label: "Prioritas Pencarian Platform", Highlight: false, Included: true},
			{Label: "100% Bebas Watermark & Iklan", Highlight: true, Included: true},
		}
	case "pro_business":
		return []models.PlanFeatureItem{
			{Label: "Unlimited Produk & Jasa", Highlight: true, Included: true},
			{Label: "Hingga 10 foto HD/item (WebP otomatis)", Highlight: true, Included: true},
			{Label: "Custom Domain (toko.com)", Highlight: true, Included: true},
			{Label: "Lencana Toko Terverifikasi VIP", Highlight: false, Included: true},
			{Label: "Prioritas VIP Support 24/7", Highlight: false, Included: true},
		}
	default:
		return []models.PlanFeatureItem{}
	}
}

// SeedSubscriptionPlans inserts default subscription tiers only if missing; existing rows
// preserve administrator-configured pricing, promos, descriptions, and features.
func SeedSubscriptionPlans(db *gorm.DB) error {
	if db == nil {
		return errors.New("database connection unavailable")
	}
	defaultPlans := []models.SubscriptionPlan{
		{
			Code:               "free",
			Name:               "Gratis Terbatas",
			BadgeLabel:         "Merchant",
			Description:        "Katalog digital esensial gratis hingga 15 item (didukung iklan sponsor). Cocok untuk toko pemula & hobi.",
			PriceMonthly:       security.ZeroMoney(),
			PriceAnnual:        security.ZeroMoney(),
			FeaturesRaw:        encodeDefaultPlanFeatures(defaultPlanFeaturesByCode("free")),
			IsHighlighted:      false,
			Version:            1,
			StorageLimitBytes:  100 * 1024 * 1024, // 100 MB (~350-500 foto HD)
			MaxItems:           15,                // 15 items
			MaxImagesPerItem:   10,                // Standard 10 photos
			HasCustomDomain:    false,
			HasVerifiedBadge:   false,
			HasPrioritySearch:  false,
			HasPrioritySupport: false,
			IsActive:           true,
			SortOrder:          1,
		},
		{
			Code:               "pro_starter",
			Name:               "Pro Starter",
			BadgeLabel:         "POPULER",
			Description:        "Solusi bisnis berkembang dengan 100% bebas iklan sponsor, kuota 150 item & badge terpercaya.",
			PriceMonthly:       security.MoneyFromRupiah(30000),
			PriceAnnual:        security.MoneyFromRupiah(300000),
			FeaturesRaw:        encodeDefaultPlanFeatures(defaultPlanFeaturesByCode("pro_starter")),
			IsHighlighted:      true,
			Version:            1,
			StorageLimitBytes:  2 * 1024 * 1024 * 1024, // 2 GB (~7.000-10.000 foto HD)
			MaxItems:           150,                    // 150 items
			MaxImagesPerItem:   10,                     // Standard 10 photos
			HasCustomDomain:    false,
			HasVerifiedBadge:   true,
			HasPrioritySearch:  true,
			HasPrioritySupport: false,
			IsActive:           true,
			SortOrder:          2,
		},
		{
			Code:               "pro_business",
			Name:               "Pro Bisnis",
			BadgeLabel:         "UNLIMITED + DOMAIN",
			Description:        "Kapasitas tanpa batas untuk brand & bisnis besar: 100% bebas iklan sponsor, Custom Domain & VIP Support.",
			PriceMonthly:       security.MoneyFromRupiah(129000),
			PriceAnnual:        security.MoneyFromRupiah(1290000),
			FeaturesRaw:        encodeDefaultPlanFeatures(defaultPlanFeaturesByCode("pro_business")),
			IsHighlighted:      false,
			Version:            1,
			StorageLimitBytes:  10 * 1024 * 1024 * 1024, // 10 GB (~35.000+ foto HD)
			MaxItems:           -1,                      // Unlimited
			MaxImagesPerItem:   10,                      // Standard 10 photos
			HasCustomDomain:    true,
			HasVerifiedBadge:   true,
			HasPrioritySearch:  true,
			HasPrioritySupport: true,
			IsActive:           true,
			SortOrder:          3,
		},
	}

	for _, p := range defaultPlans {
		var existing models.SubscriptionPlan
		err := db.Where("code = ?", p.Code).First(&existing).Error
		if err == gorm.ErrRecordNotFound {
			if err := db.Create(&p).Error; err != nil {
				return err
			}
			log.Info().Str("plan", p.Code).Msg("Seeded subscription plan")
		} else if err == nil {
			// Backfill only missing v2 metadata without overwriting admin-edited values.
			updates := map[string]interface{}{}
			trimmedFeat := strings.TrimSpace(string(existing.FeaturesRaw))
			if trimmedFeat == "" || trimmedFeat == "[]" || trimmedFeat == "null" {
				updates["features"] = p.FeaturesRaw
			}
			if strings.TrimSpace(existing.BadgeLabel) == "" && p.BadgeLabel != "" {
				updates["badge_label"] = p.BadgeLabel
			}
			if existing.Version < 1 {
				updates["version"] = 1
			}
			if len(updates) > 0 {
				if upErr := db.Model(&existing).Updates(updates).Error; upErr != nil {
					return upErr
				}
			}
		}
	}
	return nil
}

// GetSubscriptionPlans returns all active subscription plans ordered by SortOrder.
func GetSubscriptionPlans(db *gorm.DB) ([]models.SubscriptionPlan, error) {
	if db == nil {
		return nil, errors.New("database connection unavailable")
	}
	var plans []models.SubscriptionPlan
	err := db.Where("is_active = ?", true).Order("sort_order asc").Find(&plans).Error
	return plans, err
}

// GetAllSubscriptionPlans returns all plans (including inactive ones) for platform admin consoles.
func GetAllSubscriptionPlans(db *gorm.DB) ([]models.SubscriptionPlan, error) {
	if db == nil {
		return nil, errors.New("database connection unavailable")
	}
	var plans []models.SubscriptionPlan
	err := db.Order("sort_order asc, id asc").Find(&plans).Error
	return plans, err
}

var (
	ErrPlanNotFound        = errors.New("paket langganan tidak ditemukan")
	ErrPlanVersionConflict = errors.New("data paket telah diubah oleh admin lain; silakan muat ulang sebelum menyimpan")
)

const minPaidPlanPriceRupiah = 10000

// AdminUpdatePlanRequest represents editable fields for a subscription tier in Admin Pengelola.
type AdminUpdatePlanRequest struct {
	ExpectedVersion    int                      `json:"expected_version"`
	Name               string                   `json:"name"`
	BadgeLabel         string                   `json:"badge_label"`
	Description        string                   `json:"description"`
	PriceMonthly       security.Money           `json:"price_monthly"`
	PromoPriceMonthly  *security.Money          `json:"promo_price_monthly"`
	PromoLabel         string                   `json:"promo_label"`
	PromoStartsAt      *time.Time               `json:"promo_starts_at"`
	PromoEndsAt        *time.Time               `json:"promo_ends_at"`
	ClearPromo         bool                     `json:"clear_promo"`
	IsHighlighted      bool                     `json:"is_highlighted"`
	StorageLimitBytes  int64                    `json:"storage_limit_bytes"`
	MaxItems           int                      `json:"max_items"`
	MaxImagesPerItem   int                      `json:"max_images_per_item"`
	HasCustomDomain    bool                     `json:"has_custom_domain"`
	HasVerifiedBadge   bool                     `json:"has_verified_badge"`
	HasPrioritySearch  bool                     `json:"has_priority_search"`
	HasPrioritySupport bool                     `json:"has_priority_support"`
	IsActive           *bool                    `json:"is_active"`
	Features           []models.PlanFeatureItem `json:"features"`
}

// UpdateSubscriptionPlan atomically validates and updates a plan tier with optimistic locking and audit diffs.
func UpdateSubscriptionPlan(db *gorm.DB, rawCode string, req AdminUpdatePlanRequest) (*models.SubscriptionPlan, map[string]interface{}, error) {
	if db == nil {
		return nil, nil, fmt.Errorf("database belum diinisialisasi")
	}
	code := strings.ToLower(strings.TrimSpace(rawCode))
	if code != "free" && code != "pro_starter" && code != "pro_business" {
		return nil, nil, ErrPlanNotFound
	}

	name := security.SanitizePlainText(strings.TrimSpace(req.Name), 80)
	if len(name) < 3 {
		return nil, nil, fmt.Errorf("nama paket wajib diisi minimal 3 karakter")
	}
	badge := security.SanitizePlainText(strings.TrimSpace(req.BadgeLabel), 40)
	desc := security.SanitizePlainText(strings.TrimSpace(req.Description), 500)
	if len(desc) < 10 {
		return nil, nil, fmt.Errorf("deskripsi paket wajib diisi minimal 10 karakter")
	}
	promoLabel := security.SanitizePlainText(strings.TrimSpace(req.PromoLabel), 60)

	if req.MaxItems != -1 && (req.MaxItems < 1 || req.MaxItems > 1000000) {
		return nil, nil, fmt.Errorf("kuota item harus bernilai 1–1.000.000 atau -1 (Unlimited)")
	}
	const minStorageBytes = int64(10 * 1024 * 1024)
	const maxStorageBytes = int64(1024) * 1024 * 1024 * 1024
	if req.StorageLimitBytes < minStorageBytes || req.StorageLimitBytes > maxStorageBytes {
		return nil, nil, fmt.Errorf("kapasitas storage harus antara 10 MB dan 1 TB")
	}
	if req.MaxImagesPerItem < 1 || req.MaxImagesPerItem > 30 {
		return nil, nil, fmt.Errorf("maksimal foto per item harus antara 1 dan 30")
	}

	// Monetary integrity guardrails (anti zero-price exploit & misleading strikethrough)
	minPaid := security.MoneyFromRupiah(minPaidPlanPriceRupiah)
	var cleanPromoPrice *security.Money
	var cleanStartsAt, cleanEndsAt *time.Time
	cleanPromoLabel := ""

	if code == "free" {
		if req.PriceMonthly.IsPositive() {
			return nil, nil, fmt.Errorf("paket gratis wajib memiliki harga normal Rp 0")
		}
		if req.PromoPriceMonthly != nil && req.PromoPriceMonthly.IsPositive() {
			return nil, nil, fmt.Errorf("paket gratis tidak dapat memiliki promo harga coret")
		}
		req.PriceMonthly = security.ZeroMoney()
	} else {
		if req.PriceMonthly.Lt(minPaid) {
			return nil, nil, fmt.Errorf("harga normal paket berbayar minimal Rp %d untuk keamanan pembayaran", minPaidPlanPriceRupiah)
		}
		if !req.ClearPromo && req.PromoPriceMonthly != nil && req.PromoPriceMonthly.IsPositive() {
			if req.PromoPriceMonthly.Lt(minPaid) {
				return nil, nil, fmt.Errorf("harga promo paket berbayar minimal Rp %d", minPaidPlanPriceRupiah)
			}
			if !req.PromoPriceMonthly.Lt(req.PriceMonthly) {
				return nil, nil, fmt.Errorf("harga promo harus lebih rendah dari harga normal agar diskon coret valid")
			}
			if req.PromoStartsAt != nil && req.PromoEndsAt != nil && !req.PromoEndsAt.After(*req.PromoStartsAt) {
				return nil, nil, fmt.Errorf("tanggal selesai promo harus setelah tanggal mulai promo")
			}
			pCopy := *req.PromoPriceMonthly
			cleanPromoPrice = &pCopy
			cleanStartsAt = req.PromoStartsAt
			cleanEndsAt = req.PromoEndsAt
			cleanPromoLabel = promoLabel
		}
	}

	if len(req.Features) > 12 {
		return nil, nil, fmt.Errorf("maksimal 12 poin keuntungan per paket")
	}
	cleanFeatures := make([]models.PlanFeatureItem, 0, len(req.Features))
	for _, item := range req.Features {
		lbl := security.SanitizePlainText(strings.TrimSpace(item.Label), 120)
		if lbl == "" {
			continue
		}
		cleanFeatures = append(cleanFeatures, models.PlanFeatureItem{
			Label:     lbl,
			Highlight: item.Highlight,
			Included:  item.Included,
		})
	}
	if len(cleanFeatures) == 0 {
		return nil, nil, fmt.Errorf("minimal harus ada 1 poin keuntungan paket")
	}
	featuresJSON := encodeDefaultPlanFeatures(cleanFeatures)

	var updatedPlan models.SubscriptionPlan
	var diff map[string]interface{}
	var affectedStoreIDs []uint

	txErr := db.Transaction(func(tx *gorm.DB) error {
		var existing models.SubscriptionPlan
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("code = ?", code).First(&existing).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrPlanNotFound
			}
			return err
		}

		currentVersion := existing.Version
		if currentVersion < 1 {
			currentVersion = 1
		}
		if req.ExpectedVersion > 0 && req.ExpectedVersion != currentVersion {
			return ErrPlanVersionConflict
		}

		diff = map[string]interface{}{
			"code": code,
			"before": map[string]interface{}{
				"name":                existing.Name,
				"price_monthly":       existing.PriceMonthly,
				"promo_price_monthly": existing.PromoPriceMonthly,
				"promo_label":         existing.PromoLabel,
				"max_items":           existing.MaxItems,
				"storage_limit_bytes": existing.StorageLimitBytes,
				"version":             currentVersion,
			},
		}

		// Sync stale numeric quota text in features/description when max_items changes (prevents 150 vs 200 desync)
		if existing.MaxItems > 0 && req.MaxItems > 0 && existing.MaxItems != req.MaxItems {
			oldNum := fmt.Sprintf("%d", existing.MaxItems)
			newNum := fmt.Sprintf("%d", req.MaxItems)
			syncedFeatures := make([]models.PlanFeatureItem, len(cleanFeatures))
			for i, f := range cleanFeatures {
				lowerF := strings.ToLower(f.Label)
				if strings.Contains(f.Label, oldNum) && (strings.Contains(lowerF, "item") || strings.Contains(lowerF, "produk") || strings.Contains(lowerF, "kuota")) {
					f.Label = strings.ReplaceAll(f.Label, oldNum, newNum)
				}
				syncedFeatures[i] = f
			}
			featuresJSON = encodeDefaultPlanFeatures(syncedFeatures)
			lowerDesc := strings.ToLower(desc)
			if strings.Contains(desc, oldNum) && (strings.Contains(lowerDesc, "item") || strings.Contains(lowerDesc, "produk") || strings.Contains(lowerDesc, "kuota")) {
				desc = strings.ReplaceAll(desc, oldNum, newNum)
			}
		}

		existing.Name = name
		existing.BadgeLabel = badge
		existing.Description = desc
		existing.PriceMonthly = req.PriceMonthly
		existing.PromoPriceMonthly = cleanPromoPrice
		existing.PromoLabel = cleanPromoLabel
		existing.PromoStartsAt = cleanStartsAt
		existing.PromoEndsAt = cleanEndsAt
		existing.FeaturesRaw = featuresJSON
		existing.IsHighlighted = req.IsHighlighted
		existing.StorageLimitBytes = req.StorageLimitBytes
		existing.MaxItems = req.MaxItems
		existing.MaxImagesPerItem = req.MaxImagesPerItem
		existing.HasCustomDomain = req.HasCustomDomain
		existing.HasVerifiedBadge = req.HasVerifiedBadge
		existing.HasPrioritySearch = req.HasPrioritySearch
		existing.HasPrioritySupport = req.HasPrioritySupport
		if req.IsActive != nil && code != "free" {
			existing.IsActive = *req.IsActive
		}
		existing.Version = currentVersion + 1

		if err := tx.Save(&existing).Error; err != nil {
			return err
		}

		_ = tx.Model(&models.Store{}).
			Where("LOWER(plan) = ? OR LOWER(next_plan_code) = ?", code, code).
			Pluck("id", &affectedStoreIDs).Error

		existing.HydrateComputedFields(time.Now().UTC())
		updatedPlan = existing
		diff["after"] = map[string]interface{}{
			"name":                existing.Name,
			"price_monthly":       existing.PriceMonthly,
			"promo_price_monthly": existing.PromoPriceMonthly,
			"promo_label":         existing.PromoLabel,
			"effective_price":     existing.EffectivePrice,
			"is_promo_active":     existing.IsPromoActive,
			"max_items":           existing.MaxItems,
			"storage_limit_bytes": existing.StorageLimitBytes,
			"version":             existing.Version,
		}
		return nil
	})
	if txErr != nil {
		return nil, nil, txErr
	}

	ctx := context.Background()
	for _, sid := range affectedStoreIDs {
		database.InvalidateStoreQuotaCache(ctx, sid)
	}

	return &updatedPlan, diff, nil
}

// GetPlanByCode retrieves a specific plan by its code (e.g. 'free', 'pro_starter', 'pro_business').
func GetPlanByCode(db *gorm.DB, code string) (*models.SubscriptionPlan, error) {
	if db == nil {
		return nil, errors.New("database connection unavailable")
	}
	var plan models.SubscriptionPlan
	err := db.Where("code = ?", code).First(&plan).Error
	if err != nil {
		// Fallback to free plan
		if err := db.Where("code = ?", "free").First(&plan).Error; err != nil {
			return nil, err
		}
	}
	return &plan, nil
}

// GetStoreQuotaInfo calculates comprehensive quota usage and plan status for a store with Redis Cache-Aside.
func GetStoreQuotaInfo(db *gorm.DB, storeID uint, strg ...storage.StorageService) (*StoreQuotaInfo, error) {
	if storeID == 0 {
		return nil, fmt.Errorf("invalid store id")
	}
	if db == nil {
		return nil, errors.New("database connection unavailable")
	}
	_ = strg

	// 1. Try Redis Cache HIT (termasuk toko dengan StorageUsedBytes == 0 agar tidak sinkronisasi disk tiap request)
	if cachedVal, ok := database.GetStoreQuotaCache(context.Background(), storeID); ok && cachedVal != "" {
		var cachedQuota StoreQuotaInfo
		if err := json.Unmarshal([]byte(cachedVal), &cachedQuota); err == nil {
			if cachedQuota.StoreID == storeID && cachedQuota.Plan.Code != "" {
				return &cachedQuota, nil
			}
		}
	}

	sfKey := fmt.Sprintf("%p:%d", db, storeID)
	resVal, err, _ := quotaSingleflight.Do(sfKey, func() (interface{}, error) {
		return buildAndCacheStoreQuotaInfo(db, storeID)
	})
	if err != nil {
		return nil, err
	}
	if resVal == nil {
		return nil, errors.New("failed to build store quota")
	}
	return resVal.(*StoreQuotaInfo), nil
}

func buildAndCacheStoreQuotaInfo(db *gorm.DB, storeID uint) (*StoreQuotaInfo, error) {
	// Double-check Redis inside singleflight in case an earlier waiter just populated it
	if cachedVal, ok := database.GetStoreQuotaCache(context.Background(), storeID); ok && cachedVal != "" {
		var cachedQuota StoreQuotaInfo
		if err := json.Unmarshal([]byte(cachedVal), &cachedQuota); err == nil {
			if cachedQuota.StoreID == storeID && cachedQuota.Plan.Code != "" {
				return &cachedQuota, nil
			}
		}
	}

	// 2. Cache MISS: query PostgreSQL database (storage_used_bytes is kept fresh synchronously on writes and by periodic sweeper)
	var store models.Store
	if err := db.First(&store, storeID).Error; err != nil {
		return nil, err
	}

	planCode := store.Plan
	if planCode == "" {
		planCode = "free"
	}

	plan, err := GetPlanByCode(db, planCode)
	if err != nil {
		return nil, err
	}

	var nextPlan *models.SubscriptionPlan
	if store.NextPlanCode != nil && *store.NextPlanCode != "" {
		if np, err := GetPlanByCode(db, *store.NextPlanCode); err == nil {
			nextPlan = np
		}
	}

	// Count active and archived products in a single conditional aggregate scan
	var prodCounts struct {
		ActiveCount   int64
		ArchivedCount int64
	}
	db.Model(&models.Product{}).
		Select("COALESCE(SUM(CASE WHEN is_active THEN 1 ELSE 0 END), 0) AS active_count, COALESCE(SUM(CASE WHEN NOT is_active AND (moderation_status IS NULL OR moderation_status NOT IN ('locked', 'hidden', 'banned', 'needs_fix', 'suspended')) THEN 1 ELSE 0 END), 0) AS archived_count").
		Where("store_id = ? AND deleted_at IS NULL", storeID).
		Scan(&prodCounts)
	activeCount := prodCounts.ActiveCount
	archivedCount := prodCounts.ArchivedCount

	// Calculate days remaining
	daysRemaining := 0
	isInGrace := false
	now := time.Now().UTC()

	if store.PlanExpiresAt != nil {
		if store.PlanExpiresAt.After(now) {
			daysRemaining = int(time.Until(*store.PlanExpiresAt).Hours() / 24)
			if daysRemaining < 0 {
				daysRemaining = 0
			}
		} else {
			daysRemaining = 0
		}
	}

	if store.PlanStatus == "grace_period" || (store.GracePeriodUntil != nil && store.GracePeriodUntil.After(now) && (store.PlanExpiresAt != nil && store.PlanExpiresAt.Before(now))) {
		isInGrace = true
	}

	// Calculate percentages
	storagePercent := float64(0)
	if plan.StorageLimitBytes > 0 {
		storagePercent = float64(store.StorageUsedBytes) / float64(plan.StorageLimitBytes) * 100.0
		if storagePercent > 100.0 {
			storagePercent = 100.0
		}
	}

	totalCount := activeCount + archivedCount
	itemsPercent := float64(0)
	if plan.MaxItems > 0 {
		itemsPercent = float64(totalCount) / float64(plan.MaxItems) * 100.0
		if itemsPercent > 100.0 {
			itemsPercent = 100.0
		}
	}

	isStorageOver := plan.StorageLimitBytes > 0 && store.StorageUsedBytes > plan.StorageLimitBytes
	isItemsOver := plan.MaxItems > 0 && totalCount >= int64(plan.MaxItems)

	cnameTarget := "cname.catavor.com"
	edgeIP := ""
	if config.AppConfig != nil {
		if t := strings.TrimSpace(config.AppConfig.CustomDomainCNAMETarget); t != "" {
			cnameTarget = t
		}
		edgeIP = strings.TrimSpace(config.AppConfig.CustomDomainEdgeIP)
	}
	var txtHost, txtRecordHost string
	isApex := false
	if store.CustomDomain != nil && strings.TrimSpace(*store.CustomDomain) != "" {
		txtHost = BuildCustomDomainTXTFullHost(*store.CustomDomain)
		txtRecordHost = BuildCustomDomainTXTHost(*store.CustomDomain)
		isApex = IsApexDomain(*store.CustomDomain)
	}

	var pendingSummary *PendingSubscriptionOrderSummary
	if hasSubscriptionOrderTable(db) {
		var pendingOrd models.SubscriptionOrder
		if err := db.Where("store_id = ? AND payment_status IN ?", store.ID, []string{"pending", "pending_verification"}).
			Order("created_at DESC, id DESC").First(&pendingOrd).Error; err == nil {
			pendingSummary = &PendingSubscriptionOrderSummary{
				ID:                 pendingOrd.ID,
				OrderNumber:        pendingOrd.OrderNumber,
				PlanCode:           pendingOrd.PlanCode,
				PlanName:           resolveFriendlyPlanName(db, pendingOrd.PlanCode),
				FinalAmount:        pendingOrd.FinalAmount,
				UniqueCode:         pendingOrd.UniqueCode,
				PaymentMethod:      pendingOrd.PaymentMethod,
				PaymentMode:        pendingOrd.PaymentMode,
				GatewayProvider:    pendingOrd.GatewayProvider,
				GatewayReference:   pendingOrd.GatewayReference,
				GatewayPaymentLink: pendingOrd.GatewayPaymentLink,
				PaymentStatus:      pendingOrd.PaymentStatus,
				CreatedAt:          pendingOrd.CreatedAt,
				ExpiresAt:          pendingOrd.ExpiresAt,
			}
		}
	}

	_, storeTz := ResolveStoreLocation(&store)
	storeTzLabel := TimezoneShortLabel(storeTz, now)

	quota := &StoreQuotaInfo{
		StoreID:                       store.ID,
		StoreSlug:                     store.Slug,
		StoreTitle:                    store.StoreTitle,
		Timezone:                      storeTz,
		TimezoneLabel:                 storeTzLabel,
		Plan:                          *plan,
		NextPlan:                      nextPlan,
		PendingOrder:                  pendingSummary,
		PlanStatus:                    store.PlanStatus,
		PlanExpiresAt:                 store.PlanExpiresAt,
		GracePeriodUntil:              store.GracePeriodUntil,
		DaysRemaining:                 daysRemaining,
		IsInGracePeriod:               isInGrace,
		RemainingCreditAmount:         CalculateRemainingPlanCredit(db, &store, plan, now),
		ActiveItemsCount:              activeCount,
		ArchivedItemsCount:            archivedCount,
		TotalItemsCount:               totalCount,
		MaxItems:                      plan.MaxItems,
		StorageUsedBytes:              store.StorageUsedBytes,
		StorageLimitBytes:             plan.StorageLimitBytes,
		StorageUsagePercent:           storagePercent,
		ItemsUsagePercent:             itemsPercent,
		IsStorageOverLimit:            isStorageOver,
		IsItemsOverLimit:              isItemsOver,
		CustomDomain:                  store.CustomDomain,
		CustomDomainStatus:            store.CustomDomainStatus,
		CustomDomainVerificationToken: store.CustomDomainVerificationToken,
		CustomDomainVerifiedAt:        store.CustomDomainVerifiedAt,
		CustomDomainLastCheckedAt:     store.CustomDomainLastCheckedAt,
		CustomDomainError:             store.CustomDomainError,
		CustomDomainDNSTarget:         cnameTarget,
		CustomDomainEdgeIP:            edgeIP,
		CustomDomainTXTHost:           txtHost,
		CustomDomainTXTRecordHost:     txtRecordHost,
		CustomDomainIsApex:            isApex,
	}

	// Cache in Redis with 10-minute safety TTL
	if bytes, err := json.Marshal(quota); err == nil {
		database.SetStoreQuotaCache(context.Background(), storeID, string(bytes), 10*time.Minute)
	}

	return quota, nil
}

// InvalidateStoreBillingCaches clears quota, products, storefront public profile, and custom-domain caches for a store.
func InvalidateStoreBillingCaches(ctx context.Context, db *gorm.DB, storeID uint, storeHint ...*models.Store) {
	if storeID == 0 {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	database.InvalidateStoreQuotaCache(ctx, storeID)
	database.InvalidateStoreProductsCache(ctx, storeID)
	database.InvalidateFeaturedStoresCache(ctx)

	var st *models.Store
	if len(storeHint) > 0 && storeHint[0] != nil {
		st = storeHint[0]
	} else if db != nil {
		var loaded models.Store
		if err := db.Select("id, slug, custom_domain").First(&loaded, storeID).Error; err == nil {
			st = &loaded
		}
	}
	if st == nil {
		return
	}
	if strings.TrimSpace(st.Slug) != "" {
		database.InvalidateStoreProfileCache(ctx, st.Slug)
	}
	if st.CustomDomain != nil && strings.TrimSpace(*st.CustomDomain) != "" {
		database.InvalidateCustomDomainCache(ctx, *st.CustomDomain)
	}
}

// GetStoreQuotaInfoFresh forces a database query by invalidating the cache first.
func GetStoreQuotaInfoFresh(db *gorm.DB, storeID uint, strg ...storage.StorageService) (*StoreQuotaInfo, error) {
	database.InvalidateStoreQuotaCache(context.Background(), storeID)
	return GetStoreQuotaInfo(db, storeID, strg...)
}

// CanAddProduct checks if the store is eligible to add a new product (active or archived).
func CanAddProduct(db *gorm.DB, storeID uint) (bool, string) {
	quota, err := GetStoreQuotaInfo(db, storeID)
	if err != nil {
		return false, "Gagal memverifikasi kuota toko."
	}

	totalItems := quota.ActiveItemsCount + quota.ArchivedItemsCount
	if quota.MaxItems != -1 && totalItems >= int64(quota.MaxItems) {
		return false, fmt.Sprintf("Batas jumlah total produk (termasuk item arsip) untuk paket %s telah tercapai (%d/%d produk). Silakan upgrade paket Anda untuk menambah produk.", quota.Plan.Name, totalItems, quota.MaxItems)
	}

	return true, ""
}

// CanUploadStorage checks if an incoming file upload exceeds the store's storage quota.
func CanUploadStorage(db *gorm.DB, storeID uint, incomingBytes int64) (bool, string) {
	quota, err := GetStoreQuotaInfo(db, storeID)
	if err != nil {
		return false, "Gagal memverifikasi kapasitas storage toko."
	}

	if quota.StorageLimitBytes > 0 && (quota.StorageUsedBytes+incomingBytes) > quota.StorageLimitBytes {
		return false, "Kapasitas penyimpanan wajar (Fair Usage) media toko Anda telah tercapai. Silakan hapus foto produk lama yang tidak terpakai atau tingkatkan paket Anda."
	}

	return true, ""
}

// CanEditOrReactivateProduct guards against anti-cheat bypasses on archived products.
func CanEditOrReactivateProduct(db *gorm.DB, storeID uint, productID uint, willBeActive bool) (bool, string) {
	if db == nil {
		return false, "Layanan basis data sedang tidak tersedia."
	}
	var product models.Product
	if err := db.Where("id = ? AND store_id = ?", productID, storeID).First(&product).Error; err != nil {
		return false, "Produk tidak ditemukan."
	}

	// 1. Compliance Takedown Guard:
	// If product is banned, it is permanently terminated and cannot be edited or activated
	if product.ModerationStatus == "banned" {
		return false, "Produk ini telah diblokir permanen oleh Tim Kepatuhan platform dan tidak dapat diakses atau diedit kembali."
	}
	// If product is locked by platform admin, merchant CANNOT edit or activate it
	if product.ModerationStatus == "locked" {
		return false, "Produk ini dinonaktifkan & dikunci oleh Tim Kepatuhan platform karena pelanggaran kebijakan komoditas. Pengeditan dinonaktifkan."
	}
	// If product is under review, merchant cannot edit until review completes
	if product.ModerationStatus == "in_review" {
		return false, "Produk ini sedang dalam peninjauan ulang oleh Tim Kepatuhan. Mohon tunggu proses verifikasi selesai."
	}
	// If product needs fix, merchant can edit, but CANNOT directly activate it to public
	if (product.ModerationStatus == "needs_fix" || product.ModerationStatus == "hidden") && willBeActive {
		return false, "Produk ini sedang dalam peninjauan kepatuhan. Anda dapat memperbarui data produk, namun tidak dapat langsung mengaktifkannya ke publik secara mandiri sebelum disetujui Tim Kepatuhan."
	}

	// 2. If product was archived and user tries to set it active (or edit it)
	if !product.IsActive && willBeActive {
		quota, err := GetStoreQuotaInfo(db, storeID)
		if err != nil {
			return false, "Gagal memverifikasi kuota produk."
		}

		if quota.MaxItems != -1 && quota.ActiveItemsCount >= int64(quota.MaxItems) {
			return false, fmt.Sprintf("Tidak dapat mengaktifkan produk ini. Kuota produk aktif paket %s Anda sudah penuh (%d/%d). Silakan arsipkan produk lain atau upgrade paket Anda.", quota.Plan.Name, quota.ActiveItemsCount, quota.MaxItems)
		}
	}

	return true, ""
}

// getPlanByCodeStrict memuat paket berdasarkan kode tanpa fallback.
//
// GetPlanByCode sengaja fallback ke paket free agar kuota toko lama tetap bisa
// dihitung. Untuk transaksi (upgrade/downgrade) fallback itu berbahaya: kode
// paket yang salah ketik akan diterima diam-diam dan toko terikat ke kode yang
// tidak ada, sementara kuotanya diam-diam memakai kuota paket free.
func getPlanByCodeStrict(db *gorm.DB, code string) (*models.SubscriptionPlan, error) {
	if db == nil {
		return nil, errors.New("database connection unavailable")
	}
	code = strings.ToLower(strings.TrimSpace(code))
	if code == "" {
		return nil, fmt.Errorf("kode paket langganan kosong")
	}
	var plan models.SubscriptionPlan
	if err := db.Where("code = ?", code).First(&plan).Error; err != nil {
		return nil, fmt.Errorf("paket langganan '%s' tidak ditemukan", code)
	}
	return &plan, nil
}

// UpgradeStorePlan handles instant upgrade or renewal of a store subscription.
func UpgradeStorePlan(db *gorm.DB, storeID uint, targetPlanCode string, durationMonths int) (*StoreQuotaInfo, error) {
	if db == nil {
		return nil, errors.New("database connection unavailable")
	}
	if durationMonths <= 0 {
		durationMonths = 1
	}

	targetPlanCode = strings.ToLower(strings.TrimSpace(targetPlanCode))
	plan, err := getPlanByCodeStrict(db, targetPlanCode)
	if err != nil {
		return nil, err
	}

	var store models.Store
	if err := db.First(&store, storeID).Error; err != nil {
		return nil, err
	}

	now := time.Now().UTC()
	var newExpiresAt time.Time

	if targetPlanCode == "free" {
		store.Plan = "free"
		store.PlanStatus = "active"
		store.PlanExpiresAt = nil
		store.GracePeriodUntil = nil
		store.NextPlanCode = nil
		if store.CustomDomainStatus == "active" {
			store.CustomDomainStatus = "inactive_expired"
			store.CustomDomainVerifiedAt = nil
		}
	} else {
		if store.Plan == targetPlanCode && store.PlanExpiresAt != nil && store.PlanExpiresAt.After(now) {
			// Renewal: Extend from current expiration date
			newExpiresAt = store.PlanExpiresAt.AddDate(0, durationMonths, 0)
		} else {
			// New upgrade or expired renewal: Start from now
			newExpiresAt = now.AddDate(0, durationMonths, 0)
		}

		store.Plan = targetPlanCode
		store.PlanStatus = "active"
		store.PlanExpiresAt = &newExpiresAt
		store.GracePeriodUntil = nil
		store.NextPlanCode = nil

		if plan.HasCustomDomain && store.CustomDomain != nil && *store.CustomDomain != "" {
			if store.CustomDomainStatus == "inactive_expired" || store.CustomDomainStatus == "none" {
				// Wajib verifikasi ulang DNS setelah paket sempat kedaluwarsa/turun agar tidak memakai
				// domain yang mungkin sudah berpindah kepemilikan atau dilepas DNS-nya.
				store.CustomDomainStatus = "pending"
				store.CustomDomainVerifiedAt = nil
				store.CustomDomainError = ""
			}
		} else if !plan.HasCustomDomain && store.CustomDomainStatus == "active" {
			store.CustomDomainStatus = "inactive_expired"
			store.CustomDomainVerifiedAt = nil
		}
	}

	if err := db.Save(&store).Error; err != nil {
		return nil, err
	}

	if plan.MaxItems > 0 {
		_ = archiveExcessProducts(db, storeID, plan.MaxItems, now)
	}

	log.Info().
		Uint("store_id", store.ID).
		Str("plan", store.Plan).
		Time("expires_at", newExpiresAt).
		Msg("Store subscription successfully updated")

	InvalidateStoreBillingCaches(context.Background(), db, storeID, &store)
	freshQuota, qErr := GetStoreQuotaInfo(db, storeID)
	if qErr == nil && freshQuota != nil {
		emitStoreQuotaRealtimeSync(db, storeID, freshQuota, store.UserID)
	}
	return freshQuota, qErr
}

// ScheduleStoreDowngrade sets a scheduled downgrade for the end of the current billing cycle.
// SECURITY (SEC-01): Penjadwalan perubahan paket HANYA diizinkan dari paket berbayar aktif
// menuju paket dengan SortOrder lebih rendah (mis. pro_business -> pro_starter / free, atau
// pro_starter -> free), atau pembatalan kembali ke paket aktif saat ini.
func ScheduleStoreDowngrade(db *gorm.DB, storeID uint, targetPlanCode string) (*StoreQuotaInfo, error) {
	if db == nil {
		return nil, errors.New("database connection unavailable")
	}
	targetPlanCode = strings.ToLower(strings.TrimSpace(targetPlanCode))
	targetPlan, err := getPlanByCodeStrict(db, targetPlanCode)
	if err != nil {
		return nil, fmt.Errorf("paket target '%s' tidak valid: %w", targetPlanCode, err)
	}

	var store models.Store
	var currentPlan *models.SubscriptionPlan
	var shouldSendEmail bool
	var isCancelling bool

	txErr := db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&store, storeID).Error; err != nil {
			return err
		}

		currentCode := strings.ToLower(strings.TrimSpace(store.Plan))
		if currentCode == "" {
			currentCode = "free"
		}

		if targetPlanCode == currentCode {
			isCancelling = true
			if store.NextPlanCode == nil || strings.TrimSpace(*store.NextPlanCode) == "" {
				// Idempotent no-op: tidak ada jadwal downgrade aktif, jangan kirim spam email.
				return nil
			}
			store.NextPlanCode = nil
			shouldSendEmail = true
			cp, _ := GetPlanByCode(tx, currentCode)
			currentPlan = cp
			return tx.Save(&store).Error
		}

		var existingPending models.SubscriptionOrder
		if err := tx.Where("store_id = ? AND payment_status IN ?", storeID, []string{"pending", "pending_verification"}).
			Order("created_at DESC, id DESC").
			First(&existingPending).Error; err == nil {
			return fmt.Errorf("PENDING_ORDER_EXISTS: Tidak dapat menjadwalkan perubahan paket karena tagihan %s masih dalam proses pembayaran atau verifikasi.", existingPending.OrderNumber)
		}

		if currentCode == "free" {
			return fmt.Errorf("toko pada paket Gratis Terbatas tidak dapat menjadwalkan penurunan paket; silakan lakukan upgrade berbayar")
		}

		cp, err := getPlanByCodeStrict(tx, currentCode)
		if err != nil {
			return fmt.Errorf("paket aktif toko '%s' tidak dikenali", currentCode)
		}
		currentPlan = cp

		if targetPlan.SortOrder >= currentPlan.SortOrder {
			return fmt.Errorf("penjadwalan akhir siklus hanya berlaku untuk penurunan paket (downgrade); untuk beralih ke '%s' silakan gunakan jalur upgrade berbayar", targetPlan.Name)
		}

		if store.NextPlanCode != nil && strings.EqualFold(strings.TrimSpace(*store.NextPlanCode), targetPlanCode) {
			// Idempotent no-op: target yang sama sudah terjadwal.
			return nil
		}

		codeCopy := targetPlanCode
		store.NextPlanCode = &codeCopy
		shouldSendEmail = true
		return tx.Save(&store).Error
	})
	if txErr != nil {
		return nil, txErr
	}

	database.InvalidateStoreQuotaCache(context.Background(), storeID)

	if shouldSendEmail {
		var user models.User
		if err := db.First(&user, store.UserID).Error; err == nil && user.Email != "" {
			effectiveDateStr := "akhir periode aktif saat ini"
			if store.PlanExpiresAt != nil {
				_, storeTz := ResolveStoreLocation(&store)
				effectiveDateStr = FormatIndonesianDate(*store.PlanExpiresAt, storeTz)
			}

			nowKey := time.Now().UTC().Format("2006010215")
			if isCancelling {
				currName := store.Plan
				if currentPlan != nil {
					currName = currentPlan.Name
				}
				subj, body := BuildSubscriptionDowngradeCancelledEmail(store.StoreTitle, currName, effectiveDateStr, store.Slug)
				_, _ = EnqueueEmail(user.Email, user.Name, "Catavor Tagihan", subj, body, "subscription_downgrade_cancelled", fmt.Sprintf("store_%d_cancel_downgrade_%s", store.ID, nowKey))
				DispatchSubscriptionLifecycleInApp(db, store.ID, fmt.Sprintf("notif_sub_cancel_dg_%d_%s", store.ID, nowKey),
					"Jadwal Penurunan Paket Dibatalkan", "LANGGANAN",
					fmt.Sprintf("Perubahan paket dibatalkan. Katalog \"%s\" tetap melanjutkan paket %s sampai %s.", store.StoreTitle, currName, effectiveDateStr),
					fmt.Sprintf("Jadwal perubahan paket telah dibatalkan. Seluruh fitur paket %s tetap aktif hingga %s.", currName, effectiveDateStr),
					"success", "Lihat Paket Langganan ->")
			} else {
				targetPrice := "Gratis"
				effTarget := targetPlan.ResolveEffectivePricingAt(time.Now().UTC()).EffectivePrice
				if effTarget.IsPositive() {
					targetPrice = fmt.Sprintf("Rp %d / bulan", effTarget.RupiahInt64())
				}
				subj, body := BuildSubscriptionDowngradeScheduledEmail(store.StoreTitle, targetPlan.Name, targetPrice, effectiveDateStr, store.Slug)
				_, _ = EnqueueEmail(user.Email, user.Name, "Catavor Tagihan", subj, body, "subscription_downgrade_scheduled", fmt.Sprintf("store_%d_downgrade_%s_%s", store.ID, targetPlanCode, nowKey))
				DispatchSubscriptionLifecycleInApp(db, store.ID, fmt.Sprintf("notif_sub_sched_dg_%d_%s_%s", store.ID, targetPlanCode, nowKey),
					fmt.Sprintf("Jadwal Perubahan ke %s Disimpan", targetPlan.Name), "LANGGANAN",
					fmt.Sprintf("Katalog \"%s\" dijadwalkan beralih ke paket %s pada %s. Fitur saat ini tetap penuh sampai periode berakhir.", store.StoreTitle, targetPlan.Name, effectiveDateStr),
					fmt.Sprintf("Perubahan ke paket %s akan berlaku efektif pada %s. Anda tetap dapat membatalkannya kapan saja sebelum tanggal efektif.", targetPlan.Name, effectiveDateStr),
					"info", "Kelola Jadwal Paket ->")
			}
		}
	}

	return GetStoreQuotaInfo(db, storeID)
}

// ProcessSubscriptionLifecycle handles background expiration, grace periods, auto-downgrades, overage archiving, and H-3 renewal notices.
func ProcessSubscriptionLifecycle(db *gorm.DB) (cycleErr error) {
	defer func() { observeCycle("subscription_lifecycle", time.Hour, 0, cycleErr) }()
	if db == nil {
		return nil
	}
	if err := ProcessExpiredPendingOrders(db); err != nil {
		return err
	}
	now := time.Now().UTC()

	// Preload active subscription plans once to eliminate N+1 queries inside lifecycle loops.
	planMap := make(map[string]models.SubscriptionPlan)
	var allPlans []models.SubscriptionPlan
	if err := db.Find(&allPlans).Error; err == nil {
		for _, p := range allPlans {
			planMap[strings.ToLower(strings.TrimSpace(p.Code))] = p
		}
	}
	freePlan, hasFreePlan := planMap["free"]
	if !hasFreePlan {
		if fp, err := GetPlanByCode(db, "free"); err == nil && fp != nil {
			freePlan = *fp
			hasFreePlan = true
		} else {
			freePlan = models.SubscriptionPlan{
				Code:            "free",
				Name:            "Gratis Terbatas",
				MaxItems:        15,
				HasCustomDomain: false,
			}
		}
	}

	// 1. Advance Renewal Reminder Scans (H-7, H-3, and H-1 before expiration — deduplicated per expiry cycle!)
	type reminderStage struct {
		days     int
		window   time.Duration
		minRem   time.Duration
		tag      string
		category string
		col      string
	}
	reminderStages := []reminderStage{
		{days: 7, window: 7 * 24 * time.Hour, minRem: 72 * time.Hour, tag: "h7", category: "subscription_renewal_reminder_h7", col: "plan_h7_reminded_at"},
		{days: 3, window: 72 * time.Hour, minRem: 0, tag: "h3", category: "subscription_renewal_reminder_h3", col: ""},
		{days: 1, window: 24 * time.Hour, minRem: 0, tag: "h1", category: "subscription_renewal_reminder_h1", col: "plan_h1_reminded_at"},
	}

	for _, stg := range reminderStages {
		upperBound := now.Add(stg.window)
		lowerBound := now.Add(stg.minRem)
		var stageStores []models.Store
		q := db.Where("plan != ? AND plan_status = ? AND plan_expires_at IS NOT NULL AND plan_expires_at > ? AND plan_expires_at <= ?", "free", "active", lowerBound, upperBound)
		if stg.col != "" {
			q = q.Where(stg.col+" IS NULL OR "+stg.col+" < ?", now.Add(-15*24*time.Hour))
		}
		if err := q.Find(&stageStores).Error; err != nil {
			continue
		}
		for _, store := range stageStores {
			if store.PlanExpiresAt == nil {
				continue
			}
			targetPlanCode := strings.ToLower(strings.TrimSpace(store.Plan))
			if store.NextPlanCode != nil && strings.TrimSpace(*store.NextPlanCode) != "" {
				cand := strings.ToLower(strings.TrimSpace(*store.NextPlanCode))
				currP, okCurr := planMap[targetPlanCode]
				candP, okCand := planMap[cand]
				if okCurr && okCand && candP.SortOrder < currP.SortOrder {
					targetPlanCode = cand
				}
			}

			targetName := targetPlanCode
			targetPrice := "Gratis"
			if tp, ok := planMap[targetPlanCode]; ok {
				targetName = tp.Name
				effTp := tp.ResolveEffectivePricingAt(now).EffectivePrice
				if effTp.IsPositive() {
					targetPrice = fmt.Sprintf("Rp %d / bulan", effTp.RupiahInt64())
				}
			}

			var user models.User
			if err := db.First(&user, store.UserID).Error; err == nil && user.Email != "" {
				_, storeTz := ResolveStoreLocation(&store)
				expStr := FormatIndonesianDate(*store.PlanExpiresAt, storeTz)
				refID := fmt.Sprintf("store_%d_%s_%s", store.ID, stg.tag, FormatWIB(*store.PlanExpiresAt, "20060102"))
				subj, body := BuildSubscriptionRenewalReminderEmail(store.StoreTitle, targetName, targetPrice, expStr, store.Slug, stg.days)
				_, _ = EnqueueLifecycleEmailOnce(db, user.Email, user.Name, "Catavor Tagihan", subj, body, stg.category, refID)
				DispatchSubscriptionLifecycleInApp(db, store.ID, fmt.Sprintf("notif_%s", refID),
					fmt.Sprintf("Pengingat H-%d: Paket Berakhir %s", stg.days, expStr), "LANGGANAN",
					fmt.Sprintf("Masa aktif paket toko \"%s\" berakhir dalam %d hari (%s). Lanjutkan ke %s (%s) atau biarkan berakhir tanpa auto-debit.", store.StoreTitle, stg.days, expStr, targetName, targetPrice),
					fmt.Sprintf("Masa aktif paket akan berakhir pada %s. Platform tidak melakukan auto-debit. Silakan selesaikan pembayaran melalui menu Langganan bila ingin melanjutkan.", expStr),
					"warning", "Kelola Perpanjangan ->")
				if stg.col != "" {
					_ = db.Model(&models.Store{}).Where("id = ?", store.ID).Update(stg.col, now).Error
				}
			}
		}
	}

	// 2. Scan expired stores (plan_expires_at <= now)
	var stores []models.Store
	if err := db.Where("plan != ? AND plan_expires_at IS NOT NULL AND plan_expires_at <= ?", "free", now).Find(&stores).Error; err != nil {
		return err
	}

	for _, store := range stores {
		if store.PlanExpiresAt == nil {
			continue
		}
		graceDuration := 7 * 24 * time.Hour

		if store.GracePeriodUntil == nil {
			graceEnd := store.PlanExpiresAt.Add(graceDuration)
			res := db.Model(&models.Store{}).
				Where("id = ? AND plan != ? AND plan_expires_at IS NOT NULL AND plan_expires_at <= ? AND grace_period_until IS NULL",
					store.ID, "free", now).
				Updates(map[string]interface{}{
					"plan_status":        "grace_period",
					"grace_period_until": &graceEnd,
					"updated_at":         now,
				})
			if res.Error != nil || res.RowsAffected == 0 {
				continue
			}
			database.InvalidateStoreQuotaCache(context.Background(), store.ID)
			log.Info().Uint("store_id", store.ID).Time("grace_until", graceEnd).Msg("Store entered subscription grace period")

			var user models.User
			if err := db.First(&user, store.UserID).Error; err == nil && user.Email != "" {
				pName := store.Plan
				if cp, ok := planMap[strings.ToLower(strings.TrimSpace(store.Plan))]; ok {
					pName = cp.Name
				}
				_, storeTz := ResolveStoreLocation(&store)
				graceStr := FormatIndonesianDate(graceEnd, storeTz)
				subj, body := BuildSubscriptionGracePeriodEmail(store.StoreTitle, pName, graceStr, store.Slug)
				refID := fmt.Sprintf("store_%d_grace_%s", store.ID, FormatWIB(graceEnd, "20060102"))
				_, _ = EnqueueLifecycleEmailOnce(db, user.Email, user.Name, "Catavor Tagihan", subj, body, "subscription_grace_period", refID)
				DispatchSubscriptionLifecycleInApp(db, store.ID, fmt.Sprintf("notif_%s", refID),
					"Masa Tenggang Langganan 7 Hari Dimulai", "LANGGANAN",
					fmt.Sprintf("Paket %s toko \"%s\" memasuki masa tenggang hingga %s. Perpanjang sebelum berakhir agar produk tidak diarsipkan.", pName, store.StoreTitle, graceStr),
					fmt.Sprintf("Katalog Anda tetap aktif selama masa tenggang 7 hari (hingga %s). Selesaikan perpanjangan di menu Langganan agar hak akses paket tetap utuh.", graceStr),
					"warning", "Perpanjang Sekarang ->")
			}
			continue
		}

		if store.GracePeriodUntil.After(now) {
			continue
		}

		// SECURITY (SEC-01): Pada sistem prabayar, saat masa tenggang 7 hari habis TANPA
		// pelunasan tagihan perpanjangan, toko WAJIB selalu turun ke paket "free".
		// Dilarang keras mengaktifkan paket berbayar dari NextPlanCode tanpa pembayaran!
		const targetPlanCode = "free"
		targetPlan := freePlan

		archivedCount := 0
		transitionApplied := false
		graceCycleKey := store.GracePeriodUntil.Format("20060102")

		txErr := db.Transaction(func(tx *gorm.DB) error {
			updates := map[string]interface{}{
				"plan":               targetPlanCode,
				"plan_status":        "active",
				"plan_expires_at":    nil,
				"grace_period_until": nil,
				"next_plan_code":     nil,
				"updated_at":         now,
			}
			if !targetPlan.HasCustomDomain && store.CustomDomainStatus == "active" {
				updates["custom_domain_status"] = "inactive_expired"
				updates["custom_domain_verified_at"] = nil
			}

			res := tx.Model(&models.Store{}).
				Where("id = ? AND plan != ? AND plan_expires_at IS NOT NULL AND plan_expires_at <= ? AND grace_period_until IS NOT NULL AND grace_period_until <= ?",
					store.ID, "free", now, now).
				Updates(updates)
			if res.Error != nil {
				return res.Error
			}
			if res.RowsAffected == 0 {
				return nil
			}
			transitionApplied = true

			if targetPlan.MaxItems > 0 {
				var activeProductIDs []uint
				if err := tx.Model(&models.Product{}).
					Where("store_id = ? AND is_active = ?", store.ID, true).
					Order("created_at desc, id desc").
					Pluck("id", &activeProductIDs).Error; err != nil {
					return err
				}

				if len(activeProductIDs) > targetPlan.MaxItems {
					archiveIDs := activeProductIDs[targetPlan.MaxItems:]
					archivedCount = len(archiveIDs)
					if err := tx.Model(&models.Product{}).
						Where("store_id = ? AND id IN ?", store.ID, archiveIDs).
						Updates(map[string]interface{}{
							"is_active":   false,
							"archived_at": now,
						}).Error; err != nil {
						return err
					}
				}
			}
			return nil
		})
		if txErr != nil {
			log.Error().Err(txErr).Uint("store_id", store.ID).Msg("Failed to execute subscription grace-period downgrade transaction")
			NotifyTelegramSystemError("subscription_downgrade", fmt.Sprintf("Store #%d (%s): %s", store.ID, store.Slug, txErr.Error()))
			continue
		}
		if !transitionApplied {
			continue
		}

		InvalidateStoreBillingCaches(context.Background(), db, store.ID, &store)
		GetNotificationHub().UpdateStorePlan(store.ID, targetPlanCode)
		GetAutomationTracker().RecordLog(AutomationLogEntry{
			BotName:       "subscription_lifecycle",
			BotTitle:      "Siklus Langganan & Masa Tenggang",
			Target:        fmt.Sprintf("%s (@%s)", store.StoreTitle, store.Slug),
			TargetID:      store.ID,
			Action:        "auto_downgrade",
			TriggerType:   "cron",
			TriggeredBy:   "System Daemon",
			Status:        "success",
			AffectedCount: int64(archivedCount),
			Details:       fmt.Sprintf("Masa tenggang berakhir: beralih %s -> %s, %d produk diarsipkan.", store.Plan, targetPlanCode, archivedCount),
			Timestamp:     now,
		})
		log.Info().
			Uint("store_id", store.ID).
			Str("old_plan", store.Plan).
			Str("new_plan", targetPlanCode).
			Int("archived_count", archivedCount).
			Msg("Grace period expired: executed auto-downgrade to free plan")

		var user models.User
		if err := db.First(&user, store.UserID).Error; err == nil && user.Email != "" {
			subj, body := BuildSubscriptionTransitionExecutedEmail(store.StoreTitle, targetPlan.Name, targetPlan.MaxItems, archivedCount, store.Slug)
			refID := fmt.Sprintf("store_%d_transition_%s", store.ID, graceCycleKey)
			_, _ = EnqueueLifecycleEmailOnce(db, user.Email, user.Name, "Catavor Tagihan", subj, body, "subscription_transition_executed", refID)
			DispatchSubscriptionLifecycleInApp(db, store.ID, fmt.Sprintf("notif_%s", refID),
				fmt.Sprintf("Paket Toko Kini Aktif di %s", targetPlan.Name), "LANGGANAN",
				fmt.Sprintf("Masa tenggang berakhir. Katalog \"%s\" kini beralih ke %s (%d item diarsipkan ke draft agar sesuai kuota).", store.StoreTitle, targetPlan.Name, archivedCount),
				fmt.Sprintf("Profil katalog Anda sekarang menggunakan paket %s. Sebanyak %d produk yang melampaui kuota dipindahkan sementara ke arsip dan tetap aman di database.", targetPlan.Name, archivedCount),
				"info", "Kelola Paket & Arsip ->")
		}
	}

	return nil
}

type CreateOrderRequest struct {
	PlanCode               string          `json:"plan_code"`
	BillingCycle           string          `json:"billing_cycle"` // monthly | annual
	CouponCode             string          `json:"coupon_code"`
	PaymentMethod          string          `json:"payment_method"` // bank | qris | coupon_free
	PaymentMode            string          `json:"payment_mode"`   // gateway_aulaa | manual_qris | coupon_free
	PaymentProofURL        string          `json:"payment_proof_url"`
	Type                   string          `json:"type"`       // upgrade | renewal
	OrderType              string          `json:"order_type"` // alias to prevent frontend contract mismatch
	SenderAccountName      string          `json:"sender_account_name"`
	SenderPhone            string          `json:"sender_phone"`
	RedirectURL            string          `json:"redirect_url"`
	Notes                  string          `json:"notes"`
	ExpectedUnitPrice      *security.Money `json:"expected_unit_price,omitempty"`
	ExpectedDiscountAmount *security.Money `json:"expected_discount_amount,omitempty"`
	ExpectedFinalAmount    *security.Money `json:"expected_final_amount,omitempty"`
}

// CalculateRemainingPlanCredit computes unused plan monetary value (rounded to nearest Rp 100)
// for transparent mid-cycle upgrade proration.
func CalculateRemainingPlanCredit(db *gorm.DB, store *models.Store, currentPlan *models.SubscriptionPlan, now time.Time) security.Money {
	if store == nil || currentPlan == nil || strings.EqualFold(strings.TrimSpace(store.Plan), "free") {
		return security.ZeroMoney()
	}
	effCurrPrice := currentPlan.ResolveEffectivePricingAt(now).EffectivePrice
	if !strings.EqualFold(store.PlanStatus, "active") || store.PlanExpiresAt == nil || !store.PlanExpiresAt.After(now) || !effCurrPrice.IsPositive() {
		return security.ZeroMoney()
	}
	remainingDur := store.PlanExpiresAt.Sub(now)
	if remainingDur <= 0 {
		return security.ZeroMoney()
	}
	const thirtyDays = 720 * time.Hour
	if remainingDur > thirtyDays {
		remainingDur = thirtyDays
	}
	return effCurrPrice.Prorate(remainingDur, thirtyDays).RoundToRupiahStep(100).ClampZero()
}

// CalculateUpgradeProrationCredit calculates prorated credit when upgrading from an active paid tier to a higher tier.
func CalculateUpgradeProrationCredit(db *gorm.DB, store *models.Store, targetPlan *models.SubscriptionPlan, now time.Time) security.Money {
	if db == nil || store == nil || targetPlan == nil {
		return security.ZeroMoney()
	}
	currentCode := strings.ToLower(strings.TrimSpace(store.Plan))
	if currentCode == "" || currentCode == "free" {
		return security.ZeroMoney()
	}
	oldPlan, err := getPlanByCodeStrict(db, currentCode)
	if err != nil || oldPlan == nil || targetPlan.SortOrder <= oldPlan.SortOrder {
		return security.ZeroMoney()
	}
	credit := CalculateRemainingPlanCredit(db, store, oldPlan, now)
	targetEff := targetPlan.ResolveEffectivePricingAt(now).EffectivePrice
	if credit.Gt(targetEff) {
		credit = targetEff
	}
	return credit
}

func archiveExcessProducts(db *gorm.DB, storeID uint, maxItems int, now time.Time) error {
	if db == nil || storeID == 0 || maxItems <= 0 {
		return nil
	}
	var activeProductIDs []uint
	if err := db.Model(&models.Product{}).
		Where("store_id = ? AND is_active = ?", storeID, true).
		Order("created_at desc, id desc").
		Pluck("id", &activeProductIDs).Error; err != nil {
		return err
	}
	if len(activeProductIDs) <= maxItems {
		return nil
	}
	archiveIDs := activeProductIDs[maxItems:]
	return db.Model(&models.Product{}).
		Where("store_id = ? AND id IN ?", storeID, archiveIDs).
		Updates(map[string]interface{}{
			"is_active":   false,
			"archived_at": now,
		}).Error
}

// AllocateUniqueNominal generates a non-colliding 3-digit unique code matching uq_sub_orders_active_unique_code
// across both active subscription orders and ad orders so bank/e-wallet mutations never collide.
func AllocateUniqueNominal(db *gorm.DB, baseAmount security.Money) (int, security.Money) {
	if db != nil && db.Dialector.Name() == "postgres" {
		_ = db.Exec("SELECT pg_advisory_xact_lock(918273645)").Error
	}
	var usedSubCodes []int
	var usedAdCodes []int
	if db != nil {
		db.Model(&models.SubscriptionOrder{}).
			Where("payment_status IN ? AND unique_code > 0", []string{"pending", "pending_verification"}).
			Pluck("unique_code", &usedSubCodes)
		if db.Migrator().HasTable(&models.AdOrder{}) {
			db.Model(&models.AdOrder{}).
				Where("payment_status IN ? AND unique_code > 0", []string{"pending", "pending_verification"}).
				Pluck("unique_code", &usedAdCodes)
		}
	}

	usedMap := make(map[int]bool, len(usedSubCodes)+len(usedAdCodes))
	for _, c := range usedSubCodes {
		usedMap[c] = true
	}
	for _, c := range usedAdCodes {
		usedMap[c] = true
	}

	randOffset := int(time.Now().UnixNano()%999) + 1
	selectedCode := 0
	for i := 0; i < 999; i++ {
		candidate := ((randOffset + i - 1) % 999) + 1
		if !usedMap[candidate] {
			selectedCode = candidate
			break
		}
	}
	if selectedCode == 0 {
		selectedCode = int(time.Now().UnixNano()%999) + 1
	}

	finalAmount := baseAmount.Add(security.MoneyFromRupiah(int64(selectedCode)))
	return selectedCode, finalAmount
}

// ProcessExpiredPendingOrders expires manual orders that exceeded TTL and releases any reserved coupon quota.
func ProcessExpiredPendingOrders(db *gorm.DB) error {
	if db == nil {
		return nil
	}
	now := time.Now().UTC()
	var expiredOrders []models.SubscriptionOrder
	txErr := db.Transaction(func(tx *gorm.DB) error {
		var expired []models.SubscriptionOrder
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("payment_status = ? AND expires_at IS NOT NULL AND expires_at <= ?", "pending", now).
			Find(&expired).Error; err != nil {
			return err
		}
		for _, ord := range expired {
			if err := tx.Model(&models.SubscriptionOrder{}).Where("id = ?", ord.ID).Updates(map[string]interface{}{
				"payment_status": "expired",
				"updated_at":     now,
			}).Error; err != nil {
				return err
			}
			_ = ReleaseCouponRedemptionInTx(tx, ord.ID, ord.CouponCode)
			ord.PaymentStatus = "expired"
			expiredOrders = append(expiredOrders, ord)
		}
		return nil
	})
	if txErr != nil {
		return txErr
	}
	for i := range expiredOrders {
		ord := expiredOrders[i]
		database.InvalidateStoreQuotaCache(context.Background(), ord.StoreID)
		if freshQuota, err := GetStoreQuotaInfo(db, ord.StoreID); err == nil && freshQuota != nil {
			emitStoreQuotaRealtimeSync(db, ord.StoreID, freshQuota)
		}
		DispatchSubscriptionOrderExpired(db, &ord)
	}

	// Expire stale pending AdOrders and mark finished active AdCampaigns completed.
	if db.Migrator().HasTable(&models.AdOrder{}) && db.Migrator().HasTable(&models.AdCampaign{}) {
		type expiredAdItem struct {
			order        models.AdOrder
			campaignName string
		}
		var expiredAdItems []expiredAdItem
		_ = db.Transaction(func(tx *gorm.DB) error {
			var expiredAds []models.AdOrder
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
				Where("payment_status = ? AND expires_at IS NOT NULL AND expires_at <= ?", "pending", now).
				Find(&expiredAds).Error; err != nil {
				return err
			}
			for _, adOrd := range expiredAds {
				if err := tx.Model(&models.AdOrder{}).Where("id = ?", adOrd.ID).Updates(map[string]interface{}{
					"payment_status": "expired",
					"updated_at":     now,
				}).Error; err != nil {
					return err
				}
				var camp models.AdCampaign
				campName := ""
				if err := tx.Select("campaign_name").First(&camp, adOrd.CampaignID).Error; err == nil {
					campName = camp.CampaignName
				}
				_ = tx.Model(&models.AdCampaign{}).
					Where("id = ? AND status = ?", adOrd.CampaignID, "pending_payment").
					Updates(map[string]interface{}{
						"status":     "cancelled",
						"updated_at": now,
					}).Error
				adOrd.PaymentStatus = "expired"
				expiredAdItems = append(expiredAdItems, expiredAdItem{order: adOrd, campaignName: campName})
			}
			_ = tx.Model(&models.AdCampaign{}).
				Where("status = ? AND end_at <= ?", "active", now).
				Updates(map[string]interface{}{
					"status":     "completed",
					"updated_at": now,
				}).Error
			return nil
		})
		for i := range expiredAdItems {
			item := expiredAdItems[i]
			DispatchAdOrderExpiredOrFailed(db, &item.order, item.campaignName, "expired")
		}
	}
	return nil
}

func resolveOrderPaymentFamily(mode string) string {
	return PaymentModeFamily(mode)
}

// CreateSubscriptionOrder handles checkout calculation, mid-cycle proration, relational coupon reservation, invoice creation, and plan activation.
func CreateSubscriptionOrder(db *gorm.DB, storeID uint, userID uint, req CreateOrderRequest) (*models.SubscriptionOrder, *StoreQuotaInfo, error) {
	if db == nil {
		return nil, nil, errors.New("database connection unavailable")
	}
	// Sweep expired pending invoices first so freed unique_codes & coupons are immediately available.
	_ = ProcessExpiredPendingOrders(db)

	// Guard: Single in-flight order per store (block duplicate/spam invoices when pending or pending_verification exists)
	var prePending models.SubscriptionOrder
	if err := db.Where("store_id = ? AND payment_status IN ?", storeID, []string{"pending", "pending_verification"}).
		Order("created_at DESC, id DESC").
		First(&prePending).Error; err == nil {
		if prePending.PaymentStatus == "pending_verification" {
			return nil, nil, fmt.Errorf("PENDING_ORDER_EXISTS: Tagihan %s sedang dalam proses verifikasi Tim Finance. Harap tunggu verifikasi selesai sebelum memilih atau mengubah paket.", prePending.OrderNumber)
		}
		return nil, nil, fmt.Errorf("PENDING_ORDER_EXISTS: Anda masih memiliki tagihan %s yang menunggu pembayaran. Selesaikan atau batalkan tagihan tersebut terlebih dahulu sebelum memilih paket lain.", prePending.OrderNumber)
	}

	// Guard: Check Platform Payment System Policy (gateway_aulaa | manual_* | maintenance)
	policy := LoadPlatformPaymentPolicy(db)
	if policy.IsMaintenance() {
		return nil, nil, fmt.Errorf("PAYMENT_GATEWAY_MAINTENANCE: Layanan transaksi pembayaran sedang dalam masa pemeliharaan berkala.")
	}

	planCode := strings.ToLower(strings.TrimSpace(req.PlanCode))
	if planCode == "" {
		planCode = "pro_starter"
	}
	if planCode == "free" {
		return nil, nil, fmt.Errorf("penurunan ke paket Gratis hanya dapat dijadwalkan untuk akhir periode aktif melalui menu jadwal penurunan paket")
	}

	plan, err := getPlanByCodeStrict(db, planCode)
	if err != nil {
		return nil, nil, fmt.Errorf("paket langganan '%s' tidak valid", planCode)
	}

	// SECURITY (SEC-09 & Entitlement Guard): Validasi status toko, jendela perpanjangan H-3, dan arah transisi tier
	orderType := strings.ToLower(strings.TrimSpace(req.Type))
	if orderType == "" {
		orderType = strings.ToLower(strings.TrimSpace(req.OrderType))
	}
	now := time.Now().UTC()
	var currentStore models.Store
	if err := db.First(&currentStore, storeID).Error; err == nil {
		currCode := strings.ToLower(strings.TrimSpace(currentStore.Plan))
		if currCode == "" {
			currCode = "free"
		}
		currPlan, _ := getPlanByCodeStrict(db, currCode)

		if strings.EqualFold(currCode, planCode) {
			orderType = "renewal"
			if currentStore.PlanStatus == "active" && currentStore.PlanExpiresAt != nil {
				renewalWindowStart := currentStore.PlanExpiresAt.Add(-3 * 24 * time.Hour)
				if now.Before(renewalWindowStart) {
					daysRemaining := int(currentStore.PlanExpiresAt.Sub(now).Hours() / 24)
					if daysRemaining < 1 {
						daysRemaining = 1
					}
					return nil, nil, fmt.Errorf("paket langganan Anda masih aktif (%d hari tersisa). Perpanjangan baru dapat dilakukan saat memasuki masa kedaluwarsa (H-3) atau masa tenggang", daysRemaining)
				}
			}
		} else if currCode != "free" && currPlan != nil && plan.SortOrder < currPlan.SortOrder {
			inGrace := strings.EqualFold(currentStore.PlanStatus, "grace_period") ||
				(currentStore.PlanExpiresAt != nil && !currentStore.PlanExpiresAt.After(now))
			inH3Window := currentStore.PlanExpiresAt != nil && !now.Before(currentStore.PlanExpiresAt.Add(-3*24*time.Hour))
			hasMatchingSchedule := currentStore.NextPlanCode != nil && strings.EqualFold(strings.TrimSpace(*currentStore.NextPlanCode), planCode)
			if !(hasMatchingSchedule && (inGrace || inH3Window)) {
				return nil, nil, fmt.Errorf("penurunan paket dari %s ke %s tidak dapat diproses langsung; silakan jadwalkan untuk akhir periode aktif Anda", currPlan.Name, plan.Name)
			}
			orderType = "downgrade_renewal"
		} else if orderType == "" {
			orderType = "upgrade"
		}
	} else if orderType == "" {
		orderType = "upgrade"
	}

	// Strict platform policy: Only monthly billing cycle (1 month) is supported (no annual)
	req.BillingCycle = "monthly"
	durationMonths := 1
	originalAmount := plan.ResolveEffectivePricingAt(now).EffectivePrice
	if req.ExpectedUnitPrice != nil && req.ExpectedUnitPrice.Minor() != originalAmount.Minor() {
		return nil, nil, fmt.Errorf("PRICE_CHANGED: Harga paket %s baru saja diperbarui menjadi Rp %d. Silakan muat ulang halaman untuk memastikan nominal terbaru.", plan.Name, originalAmount.RupiahInt64())
	}

	// Mid-cycle upgrade proration credit from remaining active paid plan duration
	prorationCredit := CalculateUpgradeProrationCredit(db, &currentStore, plan, now)
	netAfterProration := originalAmount.Sub(prorationCredit).ClampZero()

	// Pre-validate coupon cleanly (legacy master_coupons JSON backfilled into relational coupons): NEVER drop invalid coupon silently!
	var discountAmount security.Money
	cleanCoupon := strings.ToUpper(strings.TrimSpace(req.CouponCode))
	if cleanCoupon != "" {
		_, disc, _, err := ValidateCouponForStoreWithPlan(db, cleanCoupon, storeID, planCode, netAfterProration)
		if err != nil {
			if errors.Is(err, ErrCouponPlanMismatch) {
				return nil, nil, err
			}
			return nil, nil, fmt.Errorf("kupon tidak valid: %w", err)
		}
		discountAmount = disc
	}

	if discountAmount.Gt(netAfterProration) {
		discountAmount = netAfterProration
	}
	baseFinalAmount := netAfterProration.Sub(discountAmount).ClampZero()
	// Compare the buyer's confirmation before allocating a unique transfer code or reserving quota.
	if req.ExpectedDiscountAmount != nil || req.ExpectedFinalAmount != nil {
		if req.ExpectedDiscountAmount == nil || req.ExpectedFinalAmount == nil ||
			req.ExpectedDiscountAmount.Minor() != discountAmount.Minor() ||
			req.ExpectedFinalAmount.Minor() != baseFinalAmount.Minor() {
			return nil, nil, errors.New("PRICE_CHANGED: Diskon atau total pembayaran berubah. Periksa kembali tagihan Anda.")
		}
	}

	nowWIB := NowWIB()
	orderNumber := fmt.Sprintf("INV-SUB-%s-%04d-%04d", nowWIB.Format("20060102150405"), storeID%10000, (nowWIB.Nanosecond()/1000)%10000)

	// Server-authoritative payment_mode & enabled channel enforcement
	var serverFamily, paymentMode, paymentMethod string
	if baseFinalAmount.IsPositive() {
		var selErr error
		serverFamily, paymentMode, paymentMethod, selErr = ValidatePaidCheckoutSelection(policy, req.PaymentMode, req.PaymentMethod)
		if selErr != nil {
			return nil, nil, selErr
		}
	}

	paymentStatus := "pending"
	var paidAt *time.Time = nil
	uniqueCode := 0
	finalAmount := baseFinalAmount
	var expiresAt *time.Time = nil
	var gatewayProvider string
	var gatewayReference string
	var gatewayPaymentLink string
	var gatewayRawResponse datatypes.JSON

	if baseFinalAmount.IsZero() {
		paymentMethod = "coupon_free"
		paymentMode = "coupon_free"
		paymentStatus = "paid"
		paidAt = &now
		// SECURITY (N-61 Defense-in-Depth): Pesanan gratis/kupon 100% tidak pernah memiliki
		// bukti transfer manual. Kosongkan agar input liar tidak tersimpan dan dibaca GetOrderProof.
		req.PaymentProofURL = ""
	} else if serverFamily == "manual" {
		// Strict manual payment integrity (B6): require sender name AND valid uploaded proof
		if strings.TrimSpace(req.SenderAccountName) == "" {
			return nil, nil, fmt.Errorf("nama pengirim / pemilik akun wajib diisi untuk pembayaran manual")
		}
		if strings.TrimSpace(req.PaymentProofURL) == "" {
			return nil, nil, fmt.Errorf("bukti pembayaran wajib diunggah untuk pembayaran manual")
		}
		cleanedProof, proofErr := security.ValidatePaymentProofURL(req.PaymentProofURL)
		if proofErr != nil {
			return nil, nil, fmt.Errorf("bukti pembayaran tidak valid: %w", proofErr)
		}
		lowerProof := strings.ToLower(cleanedProof)
		subKey := strings.TrimPrefix(lowerProof, "private/")
		if strings.HasPrefix(subKey, "stores/") {
			expectedPrefix := fmt.Sprintf("stores/%d/billing/", storeID)
			if !strings.HasPrefix(subKey, expectedPrefix) {
				return nil, nil, fmt.Errorf("bukti pembayaran tidak valid: berkas bukan milik toko Anda")
			}
		} else if strings.HasPrefix(subKey, "billing/users/") {
			expectedPrefix := fmt.Sprintf("billing/users/%d/", userID)
			if !strings.HasPrefix(subKey, expectedPrefix) {
				return nil, nil, fmt.Errorf("bukti pembayaran tidak valid: berkas bukan milik akun Anda")
			}
		} else if !strings.HasPrefix(lowerProof, "data:image/") {
			return nil, nil, fmt.Errorf("bukti pembayaran tidak valid: namespace penyimpanan tidak memiliki identitas pemilik")
		}
		req.PaymentProofURL = cleanedProof
		paymentStatus = "pending_verification"
		exp := now.Add(2 * time.Hour)
		expiresAt = &exp
	} else if paymentMode == "gateway_aulaa" {
		aulaaPrecheckCfg := GetAulaaConfig(db)
		if !IsAulaaConfigured(aulaaPrecheckCfg) {
			msg, _ := FormatGatewayIssueGuidance(policy, "not_configured", false)
			return nil, nil, fmt.Errorf("GATEWAY_NOT_CONFIGURED: %s", msg)
		}
		req.PaymentProofURL = ""
		gatewayProvider = "aulaa"
		exp := now.Add(24 * time.Hour)
		expiresAt = &exp
	} else {
		req.PaymentProofURL = ""
	}

	notes := strings.TrimSpace(req.Notes)

	planNameSnap := planCode
	planVersionSnap := 1
	maxItemsSnap := 0
	maxImagesSnap := 0
	storageLimitSnap := int64(0)
	if plan != nil {
		if strings.TrimSpace(plan.Name) != "" {
			planNameSnap = plan.Name
		}
		if plan.Version > 0 {
			planVersionSnap = plan.Version
		}
		maxItemsSnap = plan.MaxItems
		maxImagesSnap = plan.MaxImagesPerItem
		storageLimitSnap = plan.StorageLimitBytes
	}

	order := models.SubscriptionOrder{
		StoreID:                   storeID,
		UserID:                    userID,
		OrderNumber:               orderNumber,
		Type:                      orderType,
		PlanCode:                  planCode,
		PlanNameSnapshot:          planNameSnap,
		PlanVersionSnapshot:       planVersionSnap,
		MaxItemsSnapshot:          maxItemsSnap,
		MaxImagesPerItemSnapshot:  maxImagesSnap,
		StorageLimitBytesSnapshot: storageLimitSnap,
		BillingCycle:              req.BillingCycle,
		DurationMonths:            durationMonths,
		OriginalAmount:            originalAmount,
		ProrationCreditAmount:     prorationCredit,
		DiscountAmount:            discountAmount,
		FinalAmount:               finalAmount,
		CouponCode:                cleanCoupon,
		PaymentMethod:             paymentMethod,
		PaymentMode:               paymentMode,
		UniqueCode:                uniqueCode,
		SenderAccountName:         strings.TrimSpace(req.SenderAccountName),
		SenderPhone:               security.NormalizeWhatsAppNumber(req.SenderPhone),
		PaymentProofURL:           req.PaymentProofURL,
		PaymentStatus:             paymentStatus,
		Notes:                     notes,
		GatewayProvider:           gatewayProvider,
		GatewayReference:          gatewayReference,
		GatewayPaymentLink:        gatewayPaymentLink,
		GatewayRawResponse:        gatewayRawResponse,
		ExpiresAt:                 expiresAt,
		PaidAt:                    paidAt,
	}

	var quota *StoreQuotaInfo
	txErr := db.Transaction(func(tx *gorm.DB) error {
		var lockedStore models.Store
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&lockedStore, storeID).Error; err != nil {
			return err
		}
		var inFlight models.SubscriptionOrder
		if err := tx.Where("store_id = ? AND payment_status IN ?", storeID, []string{"pending", "pending_verification"}).
			Order("created_at DESC, id DESC").
			First(&inFlight).Error; err == nil {
			if inFlight.PaymentStatus == "pending_verification" {
				return fmt.Errorf("PENDING_ORDER_EXISTS: Tagihan %s sedang dalam proses verifikasi Tim Finance. Harap tunggu verifikasi selesai sebelum memilih atau mengubah paket.", inFlight.OrderNumber)
			}
			return fmt.Errorf("PENDING_ORDER_EXISTS: Anda masih memiliki tagihan %s yang menunggu pembayaran. Selesaikan atau batalkan tagihan tersebut terlebih dahulu sebelum memilih paket lain.", inFlight.OrderNumber)
		}

		// A plan update or a change in the store's remaining credit can also invalidate the quote.
		lockedPlan, priceErr := getPlanByCodeStrict(tx.Clauses(clause.Locking{Strength: "SHARE"}), planCode)
		if priceErr != nil || !lockedPlan.IsActive ||
			lockedPlan.ResolveEffectivePricingAt(now).EffectivePrice.Minor() != originalAmount.Minor() ||
			CalculateUpgradeProrationCredit(tx, &lockedStore, lockedPlan, now).Minor() != prorationCredit.Minor() {
			return errors.New("PRICE_CHANGED: Harga paket atau sisa kredit berubah. Muat ulang untuk memeriksa tagihan terbaru.")
		}
		var redemption *models.CouponRedemption
		if cleanCoupon != "" {
			_, lockedDiscount, lockedFinal, red, cErr := ValidateAndReserveCouponForPlanInTx(tx, cleanCoupon, storeID, userID, nil, planCode, netAfterProration)
			if cErr != nil {
				return cErr
			}
			// The selected payment channel and any submitted proof belong to the initial quote.
			if lockedDiscount.Minor() != discountAmount.Minor() || lockedFinal.Minor() != baseFinalAmount.Minor() {
				return fmt.Errorf("PRICE_CHANGED: Nilai kupon berubah. Periksa kembali total pembayaran sebelum melanjutkan.")
			}
			redemption = red
		}
		if baseFinalAmount.IsPositive() && serverFamily == "manual" && ManualMethodNeedsUniqueCode(paymentMethod) {
			codeAlloc, finAlloc := AllocateUniqueNominal(tx, baseFinalAmount)
			order.UniqueCode = codeAlloc
			order.FinalAmount = finAlloc
		}
		if err := tx.Create(&order).Error; err != nil {
			return err
		}
		if redemption != nil {
			if err := AttachOrderToCouponRedemptionInTx(tx, redemption.ID, order.ID, storeID); err != nil {
				return err
			}
		}
		if baseFinalAmount.IsZero() {
			var uErr error
			quota, uErr = UpgradeStorePlan(tx, storeID, planCode, durationMonths)
			return uErr
		}
		return nil
	})
	if txErr != nil {
		if strings.Contains(txErr.Error(), "PENDING_ORDER_EXISTS:") || strings.HasPrefix(txErr.Error(), "PRICE_CHANGED:") {
			return nil, nil, txErr
		}
		return nil, nil, fmt.Errorf("gagal membuat pesanan langganan: %w", txErr)
	}

	if baseFinalAmount.IsPositive() && paymentMode == "gateway_aulaa" {
		aulaaCfg := GetAulaaConfig(db)
		rollbackUninitializedGatewayOrder := func() {
			_ = db.Transaction(func(tx *gorm.DB) error {
				_ = ReleaseCouponRedemptionInTx(tx, order.ID, order.CouponCode)
				return tx.Unscoped().Delete(&models.SubscriptionOrder{}, order.ID).Error
			})
			database.InvalidateStoreQuotaCache(context.Background(), storeID)
		}
		if !IsAulaaConfigured(aulaaCfg) {
			rollbackUninitializedGatewayOrder()
			msg, _ := FormatGatewayIssueGuidance(policy, "not_configured", false)
			return nil, nil, fmt.Errorf("GATEWAY_NOT_CONFIGURED: %s", msg)
		}
		redirectURL := strings.TrimSpace(req.RedirectURL)
		if redirectURL == "" {
			redirectURL = fmt.Sprintf("/admin/subscription?payment=success&order_number=%s", orderNumber)
		} else if parsed, pErr := url.Parse(redirectURL); pErr == nil {
			q := parsed.Query()
			if q.Get("payment") == "" {
				q.Set("payment", "success")
			}
			if q.Get("order_number") == "" {
				q.Set("order_number", orderNumber)
			}
			parsed.RawQuery = q.Encode()
			redirectURL = parsed.String()
		} else {
			separator := "?"
			if strings.Contains(redirectURL, "?") {
				separator = "&"
			}
			redirectURL = fmt.Sprintf("%s%spayment=success&order_number=%s", redirectURL, separator, orderNumber)
		}
		aulaaResp, aErr := CreateAulaaPayment(aulaaCfg, AulaaCreatePaymentRequest{
			OrderID:       order.OrderNumber,
			Amount:        order.FinalAmount.Float64(),
			RedirectURL:   redirectURL,
			PaymentMethod: order.PaymentMethod,
		})
		if aErr != nil || aulaaResp == nil || strings.TrimSpace(aulaaResp.PaymentLink) == "" {
			log.Warn().Err(aErr).Str("order_number", order.OrderNumber).Msg("Aulaa CreatePayment gagal atau tanpa payment_link; membatalkan tagihan gateway agar toko tidak terkunci")
			rollbackUninitializedGatewayOrder()
			msg, _ := FormatGatewayIssueGuidance(policy, "unavailable", false)
			return nil, nil, fmt.Errorf("GATEWAY_UNAVAILABLE: %s", msg)
		}
		order.GatewayReference = aulaaResp.ID
		order.GatewayPaymentLink = aulaaResp.PaymentLink
		rawB, _ := json.Marshal(aulaaResp)
		order.GatewayRawResponse = datatypes.JSON(rawB)
		updates := map[string]interface{}{
			"gateway_reference":    order.GatewayReference,
			"gateway_payment_link": order.GatewayPaymentLink,
			"gateway_raw_response": order.GatewayRawResponse,
		}
		if parsedExp := ParseAulaaPaidAt(aulaaResp.ExpiredAt, time.Time{}); !parsedExp.IsZero() {
			order.ExpiresAt = &parsedExp
			updates["expires_at"] = order.ExpiresAt
		}
		_ = db.Model(&models.SubscriptionOrder{}).Where("id = ?", order.ID).Updates(updates).Error
	}

	if baseFinalAmount.IsPositive() {
		database.InvalidateStoreQuotaCache(context.Background(), storeID)
		quota, _ = GetStoreQuotaInfo(db, storeID)
		if quota != nil {
			emitStoreQuotaRealtimeSync(db, storeID, quota)
		}
		DispatchSubscriptionOrderPending(db, &order)
	} else {
		InvalidateStoreBillingCaches(context.Background(), db, storeID)
		var expiresAt *time.Time
		if quota != nil {
			expiresAt = quota.PlanExpiresAt
		}
		DispatchSubscriptionOrderActivated(db, &order, plan, expiresAt)
	}
	return &order, quota, nil
}

// ReconcileStorePlanAfterOrderRevertInTx ensures reverting/refunding a paid invoice only rolls back the store
// when no other active paid invoice currently entitles the store to a plan.
func ReconcileStorePlanAfterOrderRevertInTx(tx *gorm.DB, storeID uint, revertedOrderID uint) error {
	if tx == nil {
		return errors.New("database transaction unavailable")
	}
	now := time.Now().UTC()
	var candidates []models.SubscriptionOrder
	if err := tx.Where("store_id = ? AND payment_status = ? AND id <> ? AND plan_code <> ?",
		storeID, "paid", revertedOrderID, "free").
		Order("paid_at DESC, id DESC").Find(&candidates).Error; err == nil {
		for _, cand := range candidates {
			if cand.PaidAt == nil {
				continue
			}
			dur := cand.DurationMonths
			if dur <= 0 {
				dur = 1
			}
			calcExp := cand.PaidAt.AddDate(0, dur, 0)
			if calcExp.After(now) {
				plan, pErr := getPlanByCodeStrict(tx, cand.PlanCode)
				if pErr != nil || plan == nil {
					continue
				}
				var st models.Store
				if err := tx.First(&st, storeID).Error; err != nil {
					return err
				}
				st.Plan = cand.PlanCode
				st.PlanStatus = "active"
				st.PlanExpiresAt = &calcExp
				st.GracePeriodUntil = nil
				st.NextPlanCode = nil
				if !plan.HasCustomDomain && st.CustomDomainStatus == "active" {
					st.CustomDomainStatus = "inactive_expired"
					st.CustomDomainVerifiedAt = nil
				}
				if err := tx.Save(&st).Error; err != nil {
					return err
				}
				InvalidateStoreBillingCaches(context.Background(), tx, storeID, &st)
				return nil
			}
		}
	}
	_, err := UpgradeStorePlan(tx, storeID, "free", 0)
	return err
}

// RejectSubscriptionOrder marks a subscription invoice as rejected, releases reserved coupon quota,
// and reconciles store tier cleanly without wiping a newer active paid plan.
func RejectSubscriptionOrder(db *gorm.DB, orderID uint, adminID uint, reason string) (*models.SubscriptionOrder, error) {
	if db == nil {
		return nil, errors.New("database connection unavailable")
	}
	var order models.SubscriptionOrder
	cleanReason := strings.TrimSpace(reason)
	if cleanReason == "" {
		cleanReason = "Bukti transfer tidak valid atau dana belum masuk mutasi rekening."
	}

	alreadyRejected := false
	txErr := db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&order, orderID).Error; err != nil {
			return fmt.Errorf("invoice langganan tidak ditemukan: %w", err)
		}
		switch strings.ToLower(strings.TrimSpace(order.PaymentStatus)) {
		case "rejected":
			alreadyRejected = true
			return nil
		case "cancelled", "expired", "refunded":
			return fmt.Errorf("invoice berstatus %s tidak dapat ditolak", order.PaymentStatus)
		}
		wasPaid := order.PaymentStatus == "paid"
		order.PaymentStatus = "rejected"
		order.PaidAt = nil
		order.RejectionReason = cleanReason
		if adminID > 0 {
			order.ApprovedByUserID = &adminID
		}
		if err := tx.Save(&order).Error; err != nil {
			return fmt.Errorf("gagal memperbarui status penolakan invoice: %w", err)
		}
		if err := ReleaseCouponRedemptionInTx(tx, order.ID, order.CouponCode); err != nil {
			return err
		}
		if wasPaid {
			return ReconcileStorePlanAfterOrderRevertInTx(tx, order.StoreID, order.ID)
		}
		return nil
	})
	if txErr != nil {
		return nil, txErr
	}
	if alreadyRejected {
		return &order, nil
	}

	log.Info().
		Uint("order_id", order.ID).
		Uint("store_id", order.StoreID).
		Uint("rejected_by_admin", adminID).
		Str("reason", cleanReason).
		Msg("Subscription order rejected by finance admin")

	InvalidateStoreBillingCaches(context.Background(), db, order.StoreID)
	if freshQuota, qErr := GetStoreQuotaInfo(db, order.StoreID); qErr == nil && freshQuota != nil {
		emitStoreQuotaRealtimeSync(db, order.StoreID, freshQuota)
	}
	DispatchSubscriptionOrderRejected(db, &order)

	return &order, nil
}

// ResetSubscriptionOrderToPending returns an invoice back to pending verification queue cleanly
// without wiping a newer active paid plan when resetting an older historical invoice.
func ResetSubscriptionOrderToPending(db *gorm.DB, orderID uint, adminID uint) (*models.SubscriptionOrder, error) {
	if db == nil {
		return nil, errors.New("database connection unavailable")
	}
	var order models.SubscriptionOrder
	txErr := db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&order, orderID).Error; err != nil {
			return fmt.Errorf("invoice langganan tidak ditemukan: %w", err)
		}
		wasPaid := order.PaymentStatus == "paid"
		if strings.TrimSpace(order.PaymentProofURL) != "" {
			order.PaymentStatus = "pending_verification"
		} else {
			order.PaymentStatus = "pending"
		}
		order.PaidAt = nil
		order.RejectionReason = ""
		if adminID > 0 {
			order.ApprovedByUserID = &adminID
		}
		if err := tx.Save(&order).Error; err != nil {
			return fmt.Errorf("gagal mengembalikan status invoice ke antrean verifikasi: %w", err)
		}
		if wasPaid {
			return ReconcileStorePlanAfterOrderRevertInTx(tx, order.StoreID, order.ID)
		}
		return nil
	})
	if txErr != nil {
		return nil, txErr
	}

	InvalidateStoreBillingCaches(context.Background(), db, order.StoreID)
	if freshQuota, qErr := GetStoreQuotaInfo(db, order.StoreID); qErr == nil && freshQuota != nil {
		emitStoreQuotaRealtimeSync(db, order.StoreID, freshQuota)
	}

	return &order, nil
}

// ApproveSubscriptionOrder confirms payment and activates the subscription plan for an order
// strictly allowing transitions only from pending or pending_verification states.
func ApproveSubscriptionOrder(db *gorm.DB, orderID uint, adminID uint) (*models.SubscriptionOrder, *StoreQuotaInfo, error) {
	if db == nil {
		return nil, nil, errors.New("database connection unavailable")
	}

	var order models.SubscriptionOrder
	var quota *StoreQuotaInfo
	wasAlreadyPaid := false
	now := time.Now().UTC()

	txErr := db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&order, orderID).Error; err != nil {
			return fmt.Errorf("invoice langganan tidak ditemukan: %w", err)
		}

		if order.PaymentStatus == "paid" {
			wasAlreadyPaid = true
			var qErr error
			quota, qErr = GetStoreQuotaInfo(tx, order.StoreID)
			return qErr
		}
		if order.PaymentStatus != "pending" && order.PaymentStatus != "pending_verification" {
			return fmt.Errorf("INVALID_ORDER_STATE: invoice berstatus '%s' tidak dapat disetujui", order.PaymentStatus)
		}
		isGatewayOrder := strings.EqualFold(strings.TrimSpace(order.PaymentMode), "gateway_aulaa") ||
			strings.EqualFold(strings.TrimSpace(order.GatewayProvider), "aulaa")
		if isGatewayOrder && strings.TrimSpace(order.GatewayReference) == "" && strings.TrimSpace(order.PaymentProofURL) == "" {
			return fmt.Errorf("INVALID_ORDER_STATE: tagihan gateway Aulaa ini belum memiliki sesi pembayaran maupun bukti bayar sehingga tidak dapat disetujui secara manual")
		}

		order.PaymentStatus = "paid"
		order.PaidAt = &now
		if adminID > 0 {
			order.ApprovedByUserID = &adminID
		}

		if err := tx.Save(&order).Error; err != nil {
			return fmt.Errorf("gagal memperbarui status invoice: %w", err)
		}
		_ = CommitCouponRedemptionInTx(tx, order.ID)

		var err error
		quota, err = UpgradeStorePlan(tx, order.StoreID, order.PlanCode, order.DurationMonths)
		if err != nil {
			return fmt.Errorf("gagal mengaktifkan paket langganan: %w", err)
		}
		return nil
	})

	if txErr != nil {
		return nil, nil, txErr
	}

	InvalidateStoreBillingCaches(context.Background(), db, order.StoreID)

	log.Info().
		Uint("order_id", order.ID).
		Uint("store_id", order.StoreID).
		Str("plan", order.PlanCode).
		Uint("approved_by_admin", adminID).
		Msg("Subscription order approved and store plan activated")

	if !wasAlreadyPaid {
		var activatedPlan *models.SubscriptionPlan
		var expiresAt *time.Time
		if quota != nil {
			activatedPlan = &quota.Plan
			expiresAt = quota.PlanExpiresAt
		}
		DispatchSubscriptionOrderActivated(db, &order, activatedPlan, expiresAt)
	}

	return &order, quota, nil
}

// RestoreArchivedProducts reactivates non-moderated system-archived products up to the current plan limit.
func RestoreArchivedProducts(db *gorm.DB, storeID uint) (int64, *StoreQuotaInfo, error) {
	if db == nil || storeID == 0 {
		return 0, nil, errors.New("database connection unavailable")
	}
	var restored int64
	err := db.Transaction(func(tx *gorm.DB) error {
		quota, qErr := GetStoreQuotaInfo(tx, storeID)
		if qErr != nil {
			return qErr
		}
		var candidateIDs []uint
		q := tx.Model(&models.Product{}).
			Where("store_id = ? AND is_active = ? AND archived_at IS NOT NULL AND (moderation_status IS NULL OR moderation_status NOT IN ('locked','hidden','banned','needs_fix','suspended','in_review'))",
				storeID, false).
			Order("archived_at DESC, id DESC")
		if quota.MaxItems > 0 {
			remainingSlots := int64(quota.MaxItems) - quota.ActiveItemsCount
			if remainingSlots <= 0 {
				return fmt.Errorf("kuota produk aktif paket %s sudah penuh (%d/%d)", quota.Plan.Name, quota.ActiveItemsCount, quota.MaxItems)
			}
			q = q.Limit(int(remainingSlots))
		}
		if err := q.Pluck("id", &candidateIDs).Error; err != nil {
			return err
		}
		if len(candidateIDs) == 0 {
			return nil
		}
		res := tx.Model(&models.Product{}).
			Where("store_id = ? AND id IN ?", storeID, candidateIDs).
			Updates(map[string]interface{}{
				"is_active":   true,
				"archived_at": nil,
				"updated_at":  time.Now().UTC(),
			})
		if res.Error != nil {
			return res.Error
		}
		restored = res.RowsAffected
		return nil
	})
	if err != nil {
		return 0, nil, err
	}
	ctx := context.Background()
	database.InvalidateStoreQuotaCache(ctx, storeID)
	database.InvalidateStoreProductsCache(ctx, storeID)
	database.InvalidateFeaturedStoresCache(ctx)
	freshQuota, qErr := GetStoreQuotaInfo(db, storeID)
	return restored, freshQuota, qErr
}

// GetStoreSubscriptionOrders returns all subscription invoices / orders for a store.
func GetStoreSubscriptionOrders(db *gorm.DB, storeID uint) ([]models.SubscriptionOrder, error) {
	if db == nil {
		return nil, errors.New("database connection unavailable")
	}
	var orders []models.SubscriptionOrder
	err := db.Where("store_id = ?", storeID).Order("created_at desc").Find(&orders).Error
	return orders, err
}

// CancelPendingSubscriptionOrder allows a merchant to self-cancel an unpaid ('pending') order
// and atomically release any reserved coupon quota or unique code.
// Orders already in 'pending_verification' (proof submitted) are strictly rejected.
func CancelPendingSubscriptionOrder(db *gorm.DB, storeID uint, orderID uint) (*models.SubscriptionOrder, *StoreQuotaInfo, error) {
	if db == nil {
		return nil, nil, errors.New("database connection unavailable")
	}

	var order models.SubscriptionOrder
	txErr := db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ? AND store_id = ?", orderID, storeID).
			First(&order).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return fmt.Errorf("ORDER_NOT_FOUND: Tagihan langganan tidak ditemukan.")
			}
			return err
		}

		if order.PaymentStatus == "pending_verification" {
			return fmt.Errorf("CANNOT_CANCEL_VERIFYING: Bukti pembayaran tagihan ini sudah diterima dan sedang diverifikasi Tim Finance sehingga tidak dapat dibatalkan mandiri. Silakan hubungi Admin melalui Pusat Bantuan jika ingin mengajukan perubahan paket.")
		}
		if order.PaymentStatus != "pending" {
			return fmt.Errorf("INVALID_ORDER_STATE: Tagihan dengan status '%s' tidak dapat dibatalkan.", order.PaymentStatus)
		}

		order.PaymentStatus = "cancelled"
		order.RejectionReason = "Dibatalkan oleh pemilik toko sebelum pembayaran diselesaikan."
		if err := tx.Save(&order).Error; err != nil {
			return err
		}
		return ReleaseCouponRedemptionInTx(tx, order.ID, order.CouponCode)
	})
	if txErr != nil {
		return nil, nil, txErr
	}

	database.InvalidateStoreQuotaCache(context.Background(), storeID)
	freshQuota, _ := GetStoreQuotaInfo(db, storeID)
	if freshQuota != nil {
		emitStoreQuotaRealtimeSync(db, storeID, freshQuota)
	}
	DispatchSubscriptionOrderCancelled(db, &order, false)
	return &order, freshQuota, nil
}

// CancelStoreDowngrade removes any scheduled plan downgrade.
func CancelStoreDowngrade(db *gorm.DB, storeID uint) (*StoreQuotaInfo, error) {
	if db == nil {
		return nil, errors.New("database connection unavailable")
	}
	var store models.Store
	var hadScheduledDowngrade bool

	txErr := db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&store, storeID).Error; err != nil {
			return err
		}
		if store.NextPlanCode == nil || strings.TrimSpace(*store.NextPlanCode) == "" {
			return nil
		}
		hadScheduledDowngrade = true
		store.NextPlanCode = nil
		return tx.Save(&store).Error
	})
	if txErr != nil {
		return nil, txErr
	}
	if !hadScheduledDowngrade {
		return GetStoreQuotaInfo(db, storeID)
	}

	database.InvalidateStoreQuotaCache(context.Background(), storeID)

	var user models.User
	if err := db.First(&user, store.UserID).Error; err == nil && user.Email != "" {
		currPlan, _ := GetPlanByCode(db, store.Plan)
		currName := store.Plan
		if currPlan != nil {
			currName = currPlan.Name
		}
		effectiveDateStr := "akhir periode aktif"
		if store.PlanExpiresAt != nil {
			_, storeTz := ResolveStoreLocation(&store)
			effectiveDateStr = FormatIndonesianDate(*store.PlanExpiresAt, storeTz)
		}
		subj, body := BuildSubscriptionDowngradeCancelledEmail(store.StoreTitle, currName, effectiveDateStr, store.Slug)
		nowKey := time.Now().UTC().Format("2006010215")
		refKey := fmt.Sprintf("store_%d_cancel_downgrade_%s", store.ID, nowKey)
		_, _ = EnqueueEmail(user.Email, user.Name, "Catavor Tagihan", subj, body, "subscription_downgrade_cancelled", refKey)
		DispatchSubscriptionLifecycleInApp(db, store.ID, fmt.Sprintf("notif_sub_cancel_dg_%d_%s", store.ID, nowKey),
			"Jadwal Penurunan Paket Dibatalkan", "LANGGANAN",
			fmt.Sprintf("Perubahan paket dibatalkan. Katalog \"%s\" tetap melanjutkan paket %s sampai %s.", store.StoreTitle, currName, effectiveDateStr),
			fmt.Sprintf("Jadwal perubahan paket telah dibatalkan. Seluruh fitur paket %s tetap aktif hingga %s.", currName, effectiveDateStr),
			"success", "Lihat Paket Langganan ->")
	}

	return GetStoreQuotaInfo(db, storeID)
}

// GetStorageRootAbs mengembalikan storage root sebagai path absolut.
// SECURITY (N-03): ResolveInsideRoot membutuhkan root absolut yang sudah
// dinormalisasi agar perbandingan relatif tidak bisa diakali.
func GetStorageRootAbs() (string, bool) {
	root := GetStorageRoot()
	if root == "" {
		return "", false
	}
	abs, err := filepath.Abs(root)
	if err != nil {
		return "", false
	}
	return abs, true
}

// GetStoragePrivateRootAbs mengembalikan direktori absolut untuk object privat
// (namespace key "private/"). Direktori ini sengaja berada di luar pohon yang
// dilayani route statis /storage.
func GetStoragePrivateRootAbs() (string, bool) {
	if config.AppConfig == nil || config.AppConfig.StoragePrivateRoot == "" {
		return "", false
	}
	abs, err := filepath.Abs(config.AppConfig.StoragePrivateRoot)
	if err != nil {
		return "", false
	}
	return abs, true
}

// GetStorageRoot returns the absolute directory for local storage
func GetStorageRoot() string {
	if config.AppConfig != nil && config.AppConfig.StorageLocalRoot != "" {
		if fi, err := os.Stat(config.AppConfig.StorageLocalRoot); err == nil && fi.IsDir() {
			return config.AppConfig.StorageLocalRoot
		}
	}
	candidates := []string{"public/storage", "../public/storage"}
	for _, c := range candidates {
		if fi, err := os.Stat(c); err == nil && fi.IsDir() {
			abs, err := filepath.Abs(c)
			if err == nil {
				return abs
			}
			return c
		}
	}
	return "public/storage"
}

// ExtractStorageKey extracts the object key from a full URL, relative path, or storage key.
func ExtractStorageKey(rawURL string) string {
	clean := strings.TrimSpace(rawURL)
	if clean == "" {
		return ""
	}
	if strings.Contains(clean, "://") {
		if u, err := url.Parse(clean); err == nil && u.Path != "" {
			clean = u.Path
		}
	}
	if qIdx := strings.IndexAny(clean, "?#"); qIdx != -1 {
		clean = clean[:qIdx]
	}
	clean = strings.TrimLeft(strings.ReplaceAll(filepath.ToSlash(clean), "\\", "/"), "/")
	if idx := strings.Index(clean, "storage/"); idx != -1 {
		clean = clean[idx+len("storage/"):]
	} else if idx := strings.Index(clean, "uploads/"); idx != -1 {
		clean = clean[idx+len("uploads/"):]
	}
	clean = strings.TrimLeft(clean, "/")
	if strings.Contains(clean, "..") {
		return ""
	}
	return clean
}

// HardDeleteFile securely deletes a file from cloud object storage (Cloudflare R2 / S3)
// and from local storage (if present), fulfilling Rule 4 & UU PDP Right to Erasure standards.
func HardDeleteFile(rawURL string, strg ...storage.StorageService) (int64, error) {
	if strings.TrimSpace(rawURL) == "" {
		return 0, nil
	}

	cleanKey := ExtractStorageKey(rawURL)
	if cleanKey == "" {
		return 0, nil
	}

	ctx := context.Background()
	var activeStrg storage.StorageService

	if len(strg) > 0 && strg[0] != nil {
		activeStrg = strg[0]
	} else if config.AppConfig != nil {
		if s, err := storage.NewStorageService(config.AppConfig); err == nil {
			activeStrg = s
		}
	}

	// 1. Delete from Cloud Storage (R2 / S3 / MinIO)
	// SECURITY (AUDIT-CRIT-01): Never blindly delete "private/"+cleanKey when deleting a public key;
	// private objects must only be removed via explicit private-namespace deletion flows.
	thumbKey := ""
	if !storage.IsPrivateKey(cleanKey) {
		thumbKey = ProductThumbnailKeyFor(cleanKey)
	}
	if activeStrg != nil {
		_ = activeStrg.Delete(ctx, cleanKey)
		if thumbKey != "" {
			_ = activeStrg.Delete(ctx, thumbKey)
		}
	}

	// 2. Also remove from local disk if file or gzip twin exists locally (strictly confined inside storage root)
	var freedBytes int64 = 0
	if absRoot, ok := GetStorageRootAbs(); ok {
		relKey := strings.TrimPrefix(cleanKey, storage.PrivateKeyPrefix)
		if diskPath, safe := ResolveInsideRoot(absRoot, relKey); safe {
			if fi, err := os.Stat(diskPath); err == nil && !fi.IsDir() {
				freedBytes = fi.Size()
				_ = os.Remove(diskPath)
			}
			_ = os.Remove(diskPath + ".fiber.gz")
		}
		if thumbKey != "" {
			if thumbDiskPath, safe := ResolveInsideRoot(absRoot, thumbKey); safe {
				if fi, err := os.Stat(thumbDiskPath); err == nil && !fi.IsDir() {
					freedBytes += fi.Size()
					_ = os.Remove(thumbDiskPath)
				}
				_ = os.Remove(thumbDiskPath + ".fiber.gz")
			}
		}
	}

	return freedBytes, nil
}

// HardDeleteLocalStorageFile safely deletes a file across storage backends (backward-compatible alias).
func HardDeleteLocalStorageFile(rawURL string) (int64, error) {
	return HardDeleteFile(rawURL)
}

func normalizeStorageKeyForLookup(raw string) string {
	return strings.ToLower(strings.TrimLeft(filepath.ToSlash(strings.TrimSpace(raw)), "/"))
}

func collectStoreProductMediaKeys(db *gorm.DB, products []models.Product, unscoped bool, dest map[string]bool) error {
	registerURL := func(rawURL string) {
		if cleanKey := ExtractStorageKey(rawURL); cleanKey != "" {
			dest[normalizeStorageKeyForLookup(cleanKey)] = true
			if thumbKey := ProductThumbnailKeyFor(cleanKey); thumbKey != "" {
				dest[normalizeStorageKeyForLookup(thumbKey)] = true
			}
		}
	}
	for _, p := range products {
		registerURL(p.ImageURL)
		registerURL(p.VideoURL)

		imgQuery := db.Select("image_url").Where("product_id = ?", p.ID)
		if unscoped {
			imgQuery = db.Unscoped().Select("image_url").Where("product_id = ?", p.ID)
		}
		var prodImages []models.ProductImage
		if err := imgQuery.Find(&prodImages).Error; err != nil {
			return err
		}
		for _, pi := range prodImages {
			registerURL(pi.ImageURL)
		}

		if len(p.DetailedInfo) > 0 {
			var dInfo map[string]interface{}
			if err := json.Unmarshal(p.DetailedInfo, &dInfo); err == nil {
				if rawImages, ok := dInfo["images"].([]interface{}); ok {
					for _, itm := range rawImages {
						if str, ok := itm.(string); ok {
							registerURL(str)
						}
					}
				}
			}
		}
	}
	return nil
}

func newLocalFallbackStorage() *storage.LocalStorageService {
	privRoot, _ := GetStoragePrivateRootAbs()
	return storage.NewLocalStorageService(&config.Config{
		StorageLocalRoot:   GetStorageRoot(),
		StoragePrivateRoot: privRoot,
	})
}

func resolveSyncStorageDriver(strg ...storage.StorageService) (storage.StorageService, storage.ObjectLister) {
	var candidate storage.StorageService
	for _, s := range strg {
		if s != nil {
			candidate = s
			break
		}
	}
	if candidate == nil && config.AppConfig != nil {
		if s, err := storage.NewStorageService(config.AppConfig); err == nil {
			candidate = s
		}
	}
	if candidate != nil {
		if lister, ok := candidate.(storage.ObjectLister); ok {
			return candidate, lister
		}
		// Mock non-S3 storage in unit tests does not implement ObjectLister; inspect local root if configured.
		if candidate.GetDriverName() != "s3" {
			return candidate, newLocalFallbackStorage()
		}
		return candidate, nil
	}
	localFallback := newLocalFallbackStorage()
	return localFallback, localFallback
}

func reconcileStoreObjects(
	objects []storage.StoredObjectInfo,
	activeKeys map[string]bool,
	retainedKeys map[string]bool,
	alreadyCountedKeys map[string]bool,
	deleter storage.StorageService,
) (int64, map[string]bool) {
	var totalBytes int64
	seenKeys := make(map[string]bool, len(objects))
	for _, obj := range objects {
		normObjKey := normalizeStorageKeyForLookup(obj.Key)
		if normObjKey == "" || strings.HasSuffix(normObjKey, ".fiber.gz") {
			continue
		}
		if alreadyCountedKeys != nil && alreadyCountedKeys[normObjKey] {
			continue
		}
		seenKeys[normObjKey] = true

		// Quota policy: ONLY catalog product media (stores/<id>/products/) counts toward store storage quota;
		// retain 72h soft-deleted and 90d moderated violation assets excluded from active quota.
		if !activeKeys[normObjKey] {
			if retainedKeys[normObjKey] {
				continue
			}
			// Protect recently uploaded files (drafts / pending form saves) with a 2-hour grace period
			if !obj.LastModified.IsZero() && time.Since(obj.LastModified) < 2*time.Hour {
				totalBytes += obj.Size
				continue
			}
			// Prune abandoned orphans older than 2 hours
			if deleter != nil {
				delCtx, delCancel := context.WithTimeout(context.Background(), 10*time.Second)
				_ = deleter.Delete(delCtx, obj.Key)
				delCancel()
			}
			continue
		}

		totalBytes += obj.Size
	}
	return totalBytes, seenKeys
}

// SyncStoreStorageUsed audits and calculates the live storage usage of a store
// across both local disk and cloud object storage (Cloudflare R2/S3),
// while pruning abandoned orphaned files (>2 hours) in the store's product prefix.
func SyncStoreStorageUsed(db *gorm.DB, storeID uint, strg ...storage.StorageService) int64 {
	if db == nil || storeID == 0 {
		return 0
	}
	var totalBytes int64 = 0

	// 1. Gather all active referenced storage keys for this store
	activeKeys := make(map[string]bool)

	var products []models.Product
	if err := db.Select("id, image_url, video_url, detailed_info").
		Where("store_id = ? AND deleted_at IS NULL AND (moderation_status IS NULL OR moderation_status NOT IN ('locked', 'hidden', 'banned', 'needs_fix', 'suspended'))", storeID).
		Find(&products).Error; err != nil {
		return cachedStorageUsageAfterScanError(db, storeID, err)
	}
	if err := collectStoreProductMediaKeys(db, products, false, activeKeys); err != nil {
		return cachedStorageUsageAfterScanError(db, storeID, err)
	}

	var store models.Store
	if err := db.Select("id, store_logo_url, store_cover_url, promo_banner, dormancy_status").First(&store, storeID).Error; err == nil {
		if store.DormancyStatus != "banned" {
			if k := ExtractStorageKey(store.StoreLogoURL); k != "" {
				activeKeys[normalizeStorageKeyForLookup(k)] = true
			}
			if k := ExtractStorageKey(store.StoreCoverURL); k != "" {
				activeKeys[normalizeStorageKeyForLookup(k)] = true
			}
			if k := ExtractStorageKey(store.PromoBanner); k != "" {
				activeKeys[normalizeStorageKeyForLookup(k)] = true
			}
		}
	} else {
		return cachedStorageUsageAfterScanError(db, storeID, err)
	}

	// 1b. Gather keys belonging to recently soft-deleted products (72h retention) & moderated violation products (90d retention)
	retainedKeys := make(map[string]bool)
	if store.DormancyStatus == "banned" {
		if k := ExtractStorageKey(store.StoreLogoURL); k != "" {
			retainedKeys[normalizeStorageKeyForLookup(k)] = true
		}
		if k := ExtractStorageKey(store.StoreCoverURL); k != "" {
			retainedKeys[normalizeStorageKeyForLookup(k)] = true
		}
		if k := ExtractStorageKey(store.PromoBanner); k != "" {
			retainedKeys[normalizeStorageKeyForLookup(k)] = true
		}
	}

	var softDeletedProducts []models.Product
	if err := db.Unscoped().Select("id, image_url, video_url, detailed_info").
		Where("store_id = ? AND deleted_at IS NOT NULL AND deleted_at > ?", storeID, time.Now().UTC().Add(-72*time.Hour)).
		Find(&softDeletedProducts).Error; err != nil {
		return cachedStorageUsageAfterScanError(db, storeID, err)
	}
	if err := collectStoreProductMediaKeys(db, softDeletedProducts, true, retainedKeys); err != nil {
		return cachedStorageUsageAfterScanError(db, storeID, err)
	}

	var moderatedProducts []models.Product
	if err := db.Unscoped().Select("id, image_url, video_url, detailed_info").
		Where("store_id = ? AND moderation_status IN ('locked', 'hidden', 'banned', 'needs_fix', 'suspended') AND (moderated_at IS NULL OR moderated_at > ?)", storeID, time.Now().UTC().AddDate(0, 0, -90)).
		Find(&moderatedProducts).Error; err != nil {
		return cachedStorageUsageAfterScanError(db, storeID, err)
	}
	if err := collectStoreProductMediaKeys(db, moderatedProducts, true, retainedKeys); err != nil {
		return cachedStorageUsageAfterScanError(db, storeID, err)
	}

	// 2. Enumerate objects under stores/<storeID>/products/ using unified ObjectLister (R2/S3 or Local)
	activeDriver, lister := resolveSyncStorageDriver(strg...)
	if lister == nil {
		return cachedStorageUsageAfterScanError(db, storeID, fmt.Errorf("storage driver does not support object listing"))
	}

	prodPrefix := fmt.Sprintf("stores/%d/products/", storeID)
	listCtx, cancelList := context.WithTimeout(context.Background(), 30*time.Second)
	objects, listErr := lister.ListObjects(listCtx, prodPrefix)
	cancelList()
	if listErr != nil {
		return cachedStorageUsageAfterScanError(db, storeID, listErr)
	}

	primaryBytes, seenPrimaryKeys := reconcileStoreObjects(objects, activeKeys, retainedKeys, nil, activeDriver)
	totalBytes = primaryBytes

	// Hybrid fallback accounting: /storage/* serves R2 first then StorageLocalRoot; include active local-only
	// objects (pre-R2 or local fallback) without double-counting objects already present in R2.
	if activeDriver.GetDriverName() == "s3" {
		localFallback := newLocalFallbackStorage()
		localCtx, cancelLocal := context.WithTimeout(context.Background(), 15*time.Second)
		localObjects, localErr := localFallback.ListObjects(localCtx, prodPrefix)
		cancelLocal()
		if localErr != nil {
			log.Warn().Err(localErr).Uint("store_id", storeID).Msg("Hybrid local fallback storage scan skipped")
		} else if len(localObjects) > 0 {
			localBytes, _ := reconcileStoreObjects(localObjects, activeKeys, retainedKeys, seenPrimaryKeys, localFallback)
			totalBytes += localBytes
		}
	}

	// 3. Persist reconciled quota bytes to DB across both R2 and Local storage modes
	db.Model(&models.Store{}).Where("id = ?", storeID).UpdateColumn("storage_used_bytes", totalBytes)
	return totalBytes
}

func cachedStorageUsageAfterScanError(db *gorm.DB, storeID uint, err error) int64 {
	log.Warn().Err(err).Uint("store_id", storeID).Msg("Storage scan skipped: media references unavailable")
	if db == nil || storeID == 0 {
		return 0
	}
	var store models.Store
	if db.Select("storage_used_bytes").First(&store, storeID).Error != nil {
		return 0
	}
	return store.StorageUsedBytes
}

// emitStoreQuotaRealtimeSync keeps live SSE store plan state and quota listeners synchronized across scoped and portal tabs.
func emitStoreQuotaRealtimeSync(db *gorm.DB, storeID uint, quota *StoreQuotaInfo, ownerUserID ...uint) {
	if storeID == 0 || quota == nil {
		return
	}
	if quota.Plan.Code != "" {
		GetNotificationHub().UpdateStorePlan(storeID, quota.Plan.Code)
	}
	var uid uint
	if len(ownerUserID) > 0 && ownerUserID[0] > 0 {
		uid = ownerUserID[0]
	} else if db != nil {
		var st models.Store
		if err := db.Select("user_id").First(&st, storeID).Error; err == nil {
			uid = st.UserID
		}
	}
	GetNotificationHub().BroadcastQuotaEvent(storeID, quota, uid)
}

// BroadcastStoreQuotaSync calculates fresh StoreQuotaInfo and broadcasts it to connected clients in real-time.
func BroadcastStoreQuotaSync(db *gorm.DB, storeID uint, strg ...storage.StorageService) {
	if storeID == 0 {
		return
	}
	// Invalidate cache first so we get live accurate data
	database.InvalidateStoreQuotaCache(context.Background(), storeID)
	quota, err := GetStoreQuotaInfo(db, storeID, strg...)
	if err != nil {
		log.Error().Err(err).Uint("store_id", storeID).Msg("Failed to get fresh store quota for SSE broadcast")
		return
	}
	emitStoreQuotaRealtimeSync(db, storeID, quota)
}
