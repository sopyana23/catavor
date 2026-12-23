package handlers

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"net/url"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"
	"catavor-backend/internal/storage"

	"github.com/gofiber/fiber/v2"
	"github.com/rs/zerolog/log"
	"gorm.io/datatypes"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type ProductHandler struct {
	cfg     *config.Config
	db      *gorm.DB
	storage storage.StorageService
}

func NewProductHandler(cfg *config.Config, db *gorm.DB, strg ...storage.StorageService) *ProductHandler {
	h := &ProductHandler{cfg: cfg, db: db}
	if len(strg) > 0 {
		h.storage = strg[0]
	}
	return h
}

type ProductVariantInput struct {
	VariantName   string          `json:"variant_name"`
	SKU           string          `json:"sku"`
	PriceOverride *security.Money `json:"price_override"`
	StockQty      int             `json:"stock_qty"`
}

type ProductRequest struct {
	Name                string                 `json:"name"`
	ScientificName      string                 `json:"scientific_name"`
	Class               string                 `json:"class"`
	CategoryID          *uint                  `json:"category_id"`
	Habitat             string                 `json:"habitat"`
	Diet                string                 `json:"diet"`
	ConservationStatus  string                 `json:"conservation_status"`
	Price               security.Money         `json:"price"`
	CompareAtPrice      *security.Money        `json:"compare_at_price"`
	IsFeatured          *bool                  `json:"is_featured"`
	Stock               *int                   `json:"stock"`
	Unit                string                 `json:"unit"`
	MinOrder            int                    `json:"min_order"`
	MaxOrder            *int                   `json:"max_order"`
	VideoURL            string                 `json:"video_url"`
	IsShippingAvailable *bool                  `json:"is_shipping_available"`
	Description         string                 `json:"description"`
	ImageURL            string                 `json:"image_url"`
	ImageFocus          []string               `json:"image_focus"`
	DetailedInfo        map[string]interface{} `json:"detailed_info"`
	ProductType         string                 `json:"product_type"`
	Attributes          map[string]interface{} `json:"attributes"`
	GalleryImages       []string               `json:"gallery_images"`
	IsActive            *bool                  `json:"is_active"`
	IsResubmit          *bool                  `json:"is_resubmit"`
	Variants            []ProductVariantInput  `json:"variants"`
}

func normalizeImageFocalPoint(raw string) string {
	clean := strings.ToLower(strings.TrimSpace(raw))
	switch clean {
	case "", "center", "center center":
		return "50% 50%"
	case "top", "center top":
		return "50% 15%"
	case "bottom", "center bottom":
		return "50% 85%"
	case "left", "left center":
		return "15% 50%"
	case "right", "right center":
		return "85% 50%"
	}
	parts := strings.Fields(clean)
	if len(parts) != 2 {
		return "50% 50%"
	}
	parsePct := func(tok string) (int, bool) {
		if !strings.HasSuffix(tok, "%") {
			return 50, false
		}
		numStr := strings.TrimSuffix(tok, "%")
		val, err := strconv.ParseFloat(numStr, 64)
		if err != nil || math.IsNaN(val) || math.IsInf(val, 0) {
			return 50, false
		}
		rounded := int(math.Round(val))
		if rounded < 0 {
			rounded = 0
		} else if rounded > 100 {
			rounded = 100
		}
		return rounded, true
	}
	x, okX := parsePct(parts[0])
	y, okY := parsePct(parts[1])
	if !okX || !okY {
		return "50% 50%"
	}
	return fmt.Sprintf("%d%% %d%%", x, y)
}

func sanitizeImageFocusSlice(raw interface{}, maxLen int) []string {
	var out []string
	switch sl := raw.(type) {
	case []string:
		for _, item := range sl {
			out = append(out, normalizeImageFocalPoint(item))
			if maxLen > 0 && len(out) >= maxLen {
				break
			}
		}
	case []interface{}:
		for _, item := range sl {
			str, _ := item.(string)
			out = append(out, normalizeImageFocalPoint(str))
			if maxLen > 0 && len(out) >= maxLen {
				break
			}
		}
	}
	return out
}

func resolveGalleryFocalPoints(explicit []string, detailed map[string]interface{}, count int) []string {
	var source []string
	if len(explicit) > 0 {
		source = sanitizeImageFocusSlice(explicit, count)
	} else if detailed != nil {
		if rawFocus, ok := detailed["image_focus"]; ok {
			source = sanitizeImageFocusSlice(rawFocus, count)
		}
	}
	if count <= 0 {
		return source
	}
	out := make([]string, count)
	for i := 0; i < count; i++ {
		if i < len(source) {
			out[i] = normalizeImageFocalPoint(source[i])
		} else {
			out[i] = "50% 50%"
		}
	}
	return out
}

func validateCompareAtPrice(price security.Money, compareAt *security.Money) (*security.Money, error) {
	if compareAt == nil {
		return nil, nil
	}
	if compareAt.IsNegative() {
		return nil, fmt.Errorf("Harga coret tidak boleh bernilai negatif.")
	}
	if compareAt.IsZero() {
		return nil, nil
	}
	if price.IsZero() || price.IsNegative() {
		return nil, fmt.Errorf("Harga coret tidak dapat dipasang pada item Gratis (Rp 0).")
	}
	if compareAt.Lte(price) {
		return nil, fmt.Errorf("Harga coret harus lebih besar dari harga jual aktif.")
	}
	val := *compareAt
	return &val, nil
}

func parsePositiveUintParam(raw string) (uint, bool) {
	parsed, err := strconv.ParseUint(strings.TrimSpace(raw), 10, 64)
	if err != nil || parsed == 0 {
		return 0, false
	}
	return uint(parsed), true
}

func resolveOrderLimitsFromRequest(minReq int, maxReq *int) (int, *int, error) {
	if maxReq != nil && *maxReq < 0 {
		return 1, nil, fmt.Errorf("Maksimal pembelian tidak boleh bernilai negatif.")
	}
	var maxArg interface{}
	if maxReq != nil && *maxReq > 0 {
		maxArg = *maxReq
	}
	minOrder, maxOrder := security.ValidateOrderLimits(minReq, maxArg)
	return minOrder, maxOrder, nil
}

func countPhoneDigits(s string) int {
	count := 0
	for _, r := range s {
		if r >= '0' && r <= '9' {
			count++
		}
	}
	return count
}

func hasStoreWhatsAppContact(raw string) bool {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return false
	}
	if strings.HasPrefix(trimmed, "[") {
		var list []map[string]interface{}
		if err := json.Unmarshal([]byte(trimmed), &list); err == nil {
			for _, item := range list {
				for _, key := range []string{"number", "phone", "whatsapp"} {
					if val, ok := item[key].(string); ok && countPhoneDigits(security.SanitizePhone(val)) >= 6 {
						return true
					}
				}
			}
			return false
		}
	}
	return countPhoneDigits(security.SanitizePhone(trimmed)) >= 6
}

func hasExplicitWAEnabled(pType string, attrs, detailed map[string]interface{}) bool {
	checkBool := func(m map[string]interface{}, key string) bool {
		if m == nil {
			return false
		}
		v, ok := m[key].(bool)
		return ok && v
	}
	if checkBool(attrs, "enable_wa_direct") || checkBool(detailed, "enable_wa_direct") {
		return true
	}
	// Note: 'automotive' intentionally allows optional enable_wa_rekber (default unchecked in UI).
	if pType != "property" && (checkBool(attrs, "enable_wa_rekber") || checkBool(detailed, "enable_wa_rekber")) {
		return true
	}
	return false
}

func sanitizeExternalMarketplaceURL(rawURL string) string {
	trimmed := strings.TrimSpace(rawURL)
	if trimmed == "" || strings.HasPrefix(trimmed, "/") || strings.HasPrefix(trimmed, "\\") {
		return ""
	}
	clean := security.SanitizeURL(trimmed)
	if clean == "" {
		return ""
	}
	parsed, err := url.Parse(clean)
	if err != nil {
		return ""
	}
	scheme := strings.ToLower(parsed.Scheme)
	if (scheme != "http" && scheme != "https") || parsed.Host == "" {
		return ""
	}
	return clean
}

func stripAutomotiveMarketplaceFields(detailed map[string]interface{}) {
	if detailed == nil {
		return
	}
	for _, k := range []string{
		"purchase_links",
		"shopee_url",
		"tokopedia_url",
		"lazada_url",
		"bukalapak_url",
		"custom_shop_url",
		"custom_shop_name",
	} {
		delete(detailed, k)
	}
}

func sanitizeProductAttributeValues(attrs map[string]interface{}) map[string]interface{} {
	if attrs == nil {
		return map[string]interface{}{}
	}
	out := make(map[string]interface{}, len(attrs))
	for k, v := range attrs {
		switch val := v.(type) {
		case string:
			out[k] = security.SanitizePlainText(val, 1000)
		case float64:
			if !math.IsNaN(val) && !math.IsInf(val, 0) {
				out[k] = val
			}
		case bool, int, int64, nil:
			out[k] = val
		}
	}
	return out
}

func sanitizeDetailedInfoMap(raw map[string]interface{}) map[string]interface{} {
	if raw == nil {
		return nil
	}
	out := make(map[string]interface{}, len(raw))
	urlKeys := map[string]bool{
		"shopee_url": true, "tokopedia_url": true, "lazada_url": true,
		"bukalapak_url": true, "custom_shop_url": true,
	}
	boolKeys := map[string]bool{
		"enable_wa_rekber": true, "enable_wa_direct": true,
	}
	plainTextKeys := map[string]bool{
		"native_region": true, "age": true, "lifespan": true, "weight": true,
		"length": true, "width": true, "height": true,
		"shipping_terms": true, "warranty_info": true, "shipping_coverage": true,
		"conservation_status": true, "whatsapp_contact_id": true, "custom_shop_name": true,
		"vehicle_type": true, "transaction_type": true, "vehicle_condition": true,
		"brand": true, "model_name": true, "variant_trim": true, "year": true, "color": true,
		"mileage_km": true, "transmission": true, "fuel_type": true, "engine_cc": true, "battery_kwh": true,
		"stnk_status": true, "tax_expiry": true, "bpkb_status": true, "plate_code": true,
		"ownership_history": true, "vehicle_location": true, "credit_info": true, "facilities": true,
		"price_unit": true, "rental_scheme": true,
		"service_hours": true, "response_time": true, "service_notes": true,
	}

	for k, v := range raw {
		switch {
		case k == "images":
			if slice, ok := v.([]interface{}); ok {
				cleaned := make([]string, 0, len(slice))
				for _, item := range slice {
					if str, ok := item.(string); ok {
						if u := security.SanitizeURL(str); u != "" {
							cleaned = append(cleaned, u)
						}
					}
				}
				out["images"] = cleaned
			} else if sliceStr, ok := v.([]string); ok {
				cleaned := make([]string, 0, len(sliceStr))
				for _, str := range sliceStr {
					if u := security.SanitizeURL(str); u != "" {
						cleaned = append(cleaned, u)
					}
				}
				out["images"] = cleaned
			}
		case k == "image_focus":
			out["image_focus"] = sanitizeImageFocusSlice(v, 10)
		case k == "purchase_links":
			if slice, ok := v.([]interface{}); ok {
				cleanedLinks := make([]map[string]string, 0, len(slice))
				for _, item := range slice {
					if m, ok := item.(map[string]interface{}); ok {
						rawPlat, _ := m["platform"].(string)
						rawLinkURL, _ := m["url"].(string)
						plat := security.SanitizePlainText(rawPlat, 80)
						cleanURL := sanitizeExternalMarketplaceURL(rawLinkURL)
						if plat != "" && cleanURL != "" {
							cleanedLinks = append(cleanedLinks, map[string]string{
								"platform": plat,
								"url":      cleanURL,
							})
						}
					}
				}
				out["purchase_links"] = cleanedLinks
			}
		case urlKeys[k]:
			if str, ok := v.(string); ok {
				if cleanURL := sanitizeExternalMarketplaceURL(str); cleanURL != "" {
					out[k] = cleanURL
				}
			}
		case boolKeys[k]:
			if b, ok := v.(bool); ok {
				out[k] = b
			}
		case k == "stock":
			switch n := v.(type) {
			case float64:
				if !math.IsNaN(n) && !math.IsInf(n, 0) && n >= 0 {
					out[k] = int(n)
				}
			case int:
				if n >= 0 {
					out[k] = n
				}
			case string:
				out[k] = security.SanitizePlainText(n, 60)
			}
		case plainTextKeys[k]:
			switch sv := v.(type) {
			case string:
				out[k] = security.SanitizePlainText(sv, 1000)
			case float64:
				if !math.IsNaN(sv) && !math.IsInf(sv, 0) {
					out[k] = sv
				}
			case int:
				out[k] = sv
			}
		default:
			switch sv := v.(type) {
			case string:
				out[k] = security.SanitizePlainText(sv, 1000)
			case bool, float64, int:
				out[k] = sv
			}
		}
	}
	return out
}

func resolveOrCreateCategoryTx(tx *gorm.DB, storeID uint, pType string, requestedCatID *uint, className string) (*uint, bool) {
	if requestedCatID != nil {
		var cat models.Category
		if err := tx.Where("id = ? AND store_id = ?", *requestedCatID, storeID).First(&cat).Error; err == nil {
			return &cat.ID, false
		}
	}
	if className == "" {
		return nil, false
	}
	var cat models.Category
	if err := tx.Where("store_id = ? AND LOWER(name) = ?", storeID, strings.ToLower(className)).First(&cat).Error; err == nil {
		return &cat.ID, false
	}
	slug := security.SanitizeSlug(className)
	if slug == "" {
		slug = fmt.Sprintf("kategori-%d", time.Now().UTC().UnixNano())
	}
	newCat := models.Category{
		StoreID:     storeID,
		Name:        className,
		Slug:        slug,
		ProductType: pType,
		SortOrder:   0,
		IsActive:    true,
	}
	if err := tx.Create(&newCat).Error; err == nil {
		return &newCat.ID, true
	}
	// Fallback jika slug berbenturan dengan kategori existing toko
	newCat.Slug = fmt.Sprintf("%s-%d", slug, time.Now().UTC().UnixNano()%100000)
	if err := tx.Create(&newCat).Error; err == nil {
		return &newCat.ID, true
	}
	return nil, false
}

func syncProductVariantsTx(tx *gorm.DB, productID uint, inputs []ProductVariantInput, replaceExisting bool) error {
	if replaceExisting {
		if err := tx.Where("product_id = ?", productID).Delete(&models.ProductVariant{}).Error; err != nil {
			return err
		}
	}
	for _, v := range inputs {
		vName := security.SanitizePlainText(v.VariantName, 100)
		if vName == "" {
			continue
		}
		stockQty := v.StockQty
		if stockQty < 0 {
			stockQty = 0
		}
		var priceOverride *security.Money
		if v.PriceOverride != nil {
			p := v.PriceOverride.ClampZero()
			priceOverride = &p
		}
		variant := models.ProductVariant{
			ProductID:     productID,
			VariantName:   vName,
			SKU:           security.SanitizePlainText(v.SKU, 100),
			PriceOverride: priceOverride,
			StockQty:      stockQty,
			IsActive:      true,
		}
		if err := tx.Create(&variant).Error; err != nil {
			return err
		}
	}
	return nil
}

func isMediaURLReferencedElsewhere(db *gorm.DB, excludeProductID uint, mediaURL string) bool {
	var otherProdCount int64
	db.Model(&models.Product{}).
		Where("deleted_at IS NULL AND id != ? AND image_url = ?", excludeProductID, mediaURL).
		Count(&otherProdCount)
	if otherProdCount > 0 {
		return true
	}
	var otherGalleryCount int64
	db.Model(&models.ProductImage{}).
		Joins("JOIN products ON products.id = product_images.product_id").
		Where("products.deleted_at IS NULL AND product_images.product_id != ? AND product_images.image_url = ?", excludeProductID, mediaURL).
		Count(&otherGalleryCount)
	if otherGalleryCount > 0 {
		return true
	}
	var otherDetailedCount int64
	db.Model(&models.Product{}).
		Where("deleted_at IS NULL AND id != ? AND CAST(detailed_info AS TEXT) LIKE ? ESCAPE '\\'", excludeProductID, "%"+escapeLikePattern(mediaURL)+"%").
		Count(&otherDetailedCount)
	return otherDetailedCount > 0
}

func isStorePubliclyBanned(s *models.Store) bool {
	if s == nil {
		return false
	}
	return s.DormancyStatus == "banned" || s.DormancyStatus == "purged" || s.IsBlacklisted
}

func isStorePubliclySuspended(s *models.Store) bool {
	if s == nil {
		return false
	}
	return s.DormancyStatus == "suspended" || s.IsSuspended
}

func isCallerAuthorizedForStore(c *fiber.Ctx, db *gorm.DB, cfg *config.Config, storeID uint, storeSlug string) bool {
	if storeVal, ok := c.Locals("store").(*models.Store); ok && storeVal != nil && storeVal.ID == storeID {
		return true
	}
	claims := middleware.ExtractVerifiedOptionalClaims(c, db, cfg)
	if claims == nil {
		return false
	}
	if claims.StoreID == storeID || (storeSlug != "" && strings.EqualFold(claims.StoreSlug, storeSlug)) {
		return true
	}
	if claims.UserID > 0 {
		var count int64
		db.Model(&models.Store{}).Where("id = ? AND user_id = ?", storeID, claims.UserID).Count(&count)
		if count > 0 {
			return true
		}
		var u models.User
		if err := db.Select("id, platform_role").First(&u, claims.UserID).Error; err == nil && u.IsPlatformStaff() {
			return true
		}
	}
	return false
}

func isCallerAuthorizedForStorePreview(c *fiber.Ctx, db *gorm.DB, cfg *config.Config, storeID uint, storeSlug string) bool {
	if cdStoreID, ok := c.Locals("custom_domain_store_id").(uint); ok && cdStoreID > 0 {
		return false
	}
	claims := middleware.ExtractVerifiedOptionalClaims(c, db, cfg)
	if claims == nil {
		return false
	}
	if claims.StoreID == storeID {
		return true
	}
	if storeSlug != "" && strings.EqualFold(claims.StoreSlug, storeSlug) && claims.UserID == 0 {
		return true
	}
	if claims.UserID > 0 {
		var count int64
		db.Model(&models.Store{}).Where("id = ? AND user_id = ?", storeID, claims.UserID).Count(&count)
		if count > 0 {
			return true
		}
	}
	return false
}

// Index returns a list of products with optional search, category, and type filters.
func (h *ProductHandler) Index(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var storeID uint
	isMerchantView := false

	targetSlug := strings.TrimSpace(c.Params("slug"))
	if targetSlug == "" {
		targetSlug = strings.TrimSpace(c.Get("X-Store-Slug"))
	}
	if targetSlug == "" {
		targetSlug = strings.TrimSpace(c.Query("store_slug"))
	}
	if targetSlug == "" {
		targetSlug = strings.TrimSpace(c.Query("slug"))
	}

	scope := strings.ToLower(strings.TrimSpace(c.Query("scope")))
	if cdStoreID, ok := c.Locals("custom_domain_store_id").(uint); ok && cdStoreID > 0 {
		storeID = cdStoreID
		isMerchantView = false
	} else if storeVal, ok := c.Locals("store").(*models.Store); ok && storeVal != nil && scope != "public" {
		storeID = storeVal.ID
		isMerchantView = true
	} else if targetSlug != "" {
		var store models.Store
		if err := h.db.Select(storeSummarySelectColumns).Where("LOWER(slug) = ?", strings.ToLower(targetSlug)).First(&store).Error; err != nil {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success": false,
				"message": "Toko tidak ditemukan.",
			})
		}
		storeID = store.ID
		if scope == "preview" {
			if !isCallerAuthorizedForStorePreview(c, h.db, h.cfg, store.ID, store.Slug) {
				writePrivateNoStoreHeaders(c)
				return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
					"success": false,
					"code":    "PREVIEW_FORBIDDEN",
					"message": "Anda tidak memiliki izin membuka pratinjau katalog ini.",
				})
			}
			isMerchantView = true
		} else if scope != "public" {
			isMerchantView = isCallerAuthorizedForStore(c, h.db, h.cfg, store.ID, store.Slug)
		}
		if !isMerchantView {
			if isStorePubliclyBanned(&store) {
				return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
					"success": false,
					"code":    "STORE_BANNED",
					"message": "Katalog ini telah dinonaktifkan secara permanen.",
				})
			}
			if isStorePubliclySuspended(&store) {
				return c.JSON(fiber.Map{
					"success":      true,
					"is_suspended": true,
					"message":      "Katalog ini sedang ditangguhkan sementara oleh platform.",
					"data":         []models.Product{},
					"products":     []models.Product{},
					"meta": fiber.Map{
						"page":        1,
						"limit":       15,
						"total":       0,
						"total_pages": 1,
					},
				})
			}
		}
	} else if scope != "public" {
		claims := middleware.ExtractVerifiedOptionalClaims(c, h.db, h.cfg)
		if claims != nil && claims.StoreID > 0 {
			storeID = claims.StoreID
			isMerchantView = true
		}
	}

	var publicCacheSuffix string
	if !isMerchantView {
		fp := database.HashCachePart(strings.Join([]string{
			scope,
			strings.TrimSpace(c.Query("search")),
			strings.TrimSpace(c.Query("class")),
			strings.TrimSpace(c.Query("category_id")),
			strings.TrimSpace(c.Query("product_type")),
			strings.TrimSpace(c.Query("habitat")),
			strings.ToLower(strings.TrimSpace(c.Query("stock"))),
			strings.TrimSpace(c.Query("page")),
			strings.TrimSpace(c.Query("limit")),
			strings.ToLower(strings.TrimSpace(c.Query("sort"))),
		}, "\x00"))
		publicCacheSuffix = fmt.Sprintf("s%d:%s", storeID, fp)
		if cached, hit := database.GetPublicProductsListCache(c.Context(), publicCacheSuffix); hit && cached != "" {
			var cachedResp fiber.Map
			if err := json.Unmarshal([]byte(cached), &cachedResp); err == nil {
				c.Set("Cache-Control", publicCatalogCacheControl)
				c.Set("X-Cache", "HIT-REDIS")
				return c.JSON(cachedResp)
			}
		}
	}

	query := h.db.Model(&models.Product{})
	if storeID > 0 {
		query = query.Where("products.store_id = ?", storeID)
	} else if !isMerchantView {
		// Prevent global public product listing from leaking items belonging to suspended/banned stores (CRIT-02)
		query = query.Joins("INNER JOIN stores st_vis ON st_vis.id = products.store_id").
			Where("st_vis.is_suspended = ? AND st_vis.is_blacklisted = ? AND (st_vis.dormancy_status IS NULL OR st_vis.dormancy_status = '' OR st_vis.dormancy_status NOT IN ('suspended', 'banned', 'purged'))", false, false)
	}

	// Defense-in-depth: Never return banned items, and hide moderation_status='hidden' from public storefront visitors
	if isMerchantView {
		query = query.Where("products.moderation_status != 'banned' OR products.moderation_status IS NULL")
	} else {
		query = query.Where("products.moderation_status IS NULL OR products.moderation_status = '' OR products.moderation_status NOT IN ('banned', 'hidden')")
	}

	// Status filter: for merchant dashboard allow 'all', 'active', 'archived'. For public always active only.
	statusFilter := strings.ToLower(strings.TrimSpace(c.Query("status")))
	if isMerchantView && (statusFilter == "all" || statusFilter == "archived") {
		if statusFilter == "archived" {
			query = query.Where("products.is_active = ?", false)
		}
	} else {
		// Public storefront default: only active products
		query = query.Where("products.is_active = ?", true)
	}

	if search := strings.TrimSpace(c.Query("search")); search != "" {
		// Batasi panjang kueri pencarian (maks 120 rune) agar wildcard LIKE pada JSONB/TEXT tidak membebani DB.
		if runes := []rune(search); len(runes) > 120 {
			search = strings.TrimSpace(string(runes[:120]))
		}
		escaped := escapeLikePattern(search)
		searchTerm := "%" + strings.ToLower(escaped) + "%"
		if h.db.Dialector.Name() == "postgres" {
			// Matches idx_products_active_search_trgm (N-76) and avoids LEFT JOIN fanout on COUNT/list.
			query = query.Where(
				"((LOWER(COALESCE(products.name, '')) || ' ' || LOWER(COALESCE(products.class, '')) || ' ' || LOWER(COALESCE(products.attributes::text, ''))) LIKE ? ESCAPE '\\' OR LOWER(products.description) LIKE ? ESCAPE '\\' OR EXISTS (SELECT 1 FROM categories c_srch WHERE c_srch.id = products.category_id AND LOWER(c_srch.name) LIKE ? ESCAPE '\\'))",
				searchTerm, searchTerm, searchTerm,
			)
		} else {
			query = query.Where(
				"(LOWER(products.name) LIKE ? ESCAPE '\\' OR LOWER(products.description) LIKE ? ESCAPE '\\' OR LOWER(products.class) LIKE ? ESCAPE '\\' OR LOWER(CAST(products.attributes AS TEXT)) LIKE ? ESCAPE '\\' OR EXISTS (SELECT 1 FROM categories c_srch WHERE c_srch.id = products.category_id AND LOWER(c_srch.name) LIKE ? ESCAPE '\\'))",
				searchTerm, searchTerm, searchTerm, searchTerm, searchTerm,
			)
		}
	}

	if class := c.Query("class"); class != "" && class != "Semua" && class != "all" {
		query = query.Where("products.class = ?", class)
	}

	if categoryID := c.Query("category_id"); categoryID != "" {
		if catID, err := strconv.ParseUint(categoryID, 10, 32); err == nil {
			query = query.Where("products.category_id = ?", uint(catID))
		}
	}

	if pType := c.Query("product_type"); pType != "" && pType != "all" {
		query = query.Where("products.product_type = ?", pType)
	}

	if habitat := c.Query("habitat"); habitat != "" && habitat != "Semua" {
		query = query.Where("products.habitat = ?", habitat)
	}

	if stockStatus := strings.ToLower(strings.TrimSpace(c.Query("stock"))); stockStatus != "" && stockStatus != "all" {
		if stockStatus == "in_stock" {
			query = query.Where(productInStockCondition(h.db))
		} else if stockStatus == "out_of_stock" {
			query = query.Where(productOutOfStockCondition(h.db))
		}
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		total = 0
	}

	page := 1
	limit := 15
	if pStr := strings.TrimSpace(c.Query("page")); pStr != "" {
		if pVal, err := strconv.Atoi(pStr); err == nil && pVal > 0 {
			page = pVal
			if page > 1000 {
				page = 1000
			}
		}
	}
	if lStr := strings.TrimSpace(c.Query("limit")); lStr != "" {
		if lVal, err := strconv.Atoi(lStr); err == nil && lVal > 0 {
			limit = lVal
			if limit > 100 {
				limit = 100
			}
		}
	}

	orderClause := "products.is_featured DESC, products.id DESC"
	switch strings.ToLower(strings.TrimSpace(c.Query("sort"))) {
	case "featured", "unggulan":
		orderClause = "products.is_featured DESC, products.popularity_score DESC, products.id DESC"
	case "popular", "popularity", "trending":
		orderClause = "products.popularity_score DESC, products.view_count DESC, products.id DESC"
	case "most_viewed", "views":
		orderClause = "products.view_count DESC, products.id DESC"
	case "best_seller", "most_ordered":
		orderClause = "products.wa_clicks_count DESC, products.rekber_clicks_count DESC, products.id DESC"
	case "oldest":
		orderClause = "products.id ASC"
	case "price_asc":
		orderClause = "products.price ASC"
	case "price_desc":
		orderClause = "products.price DESC"
	case "name_asc":
		orderClause = "LOWER(products.name) ASC"
	case "name_desc":
		orderClause = "LOWER(products.name) DESC"
	case "newest":
		fallthrough
	default:
		orderClause = "products.is_featured DESC, products.id DESC"
	}

	offset := (page - 1) * limit
	var products []models.Product
	dataQuery := applyProductListPreloads(query.Select(productListSelectColumns(isMerchantView)))
	if err := dataQuery.Order(orderClause).Offset(offset).Limit(limit).Find(&products).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mengambil data produk.",
		})
	}

	totalPages := int(math.Ceil(float64(total) / float64(limit)))
	if totalPages < 1 {
		totalPages = 1
	}

	responsePayload := fiber.Map{
		"success":    true,
		"count":      len(products),
		"total":      total,
		"totalPages": totalPages,
		"pagination": fiber.Map{
			"current_page": page,
			"per_page":     limit,
			"total_items":  total,
			"total_pages":  totalPages,
			"has_next":     page < totalPages,
			"has_prev":     page > 1,
		},
		"data": products,
	}
	if publicCacheSuffix != "" {
		if bytes, err := json.Marshal(responsePayload); err == nil {
			database.SetPublicProductsListCache(c.Context(), publicCacheSuffix, string(bytes), 30*time.Second)
		}
		c.Set("Cache-Control", publicCatalogCacheControl)
		c.Set("X-Cache", "MISS-REDIS")
	}
	return c.JSON(responsePayload)
}

// Show returns details of a single product.
func (h *ProductHandler) Show(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	id := c.Params("id")
	if id == "export" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Parameter ID produk tidak valid.",
		})
	}
	idUint, ok := parsePositiveUintParam(id)
	if !ok {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Produk tidak ditemukan.",
		})
	}

	// Lightweight tenant + store status lookup so suspended/banned stores NEVER receive 304/cached items,
	// while active public views avoid 4 heavy GORM Preloads on cache/ETag hits.
	var meta struct {
		ID               uint
		StoreID          uint
		StoreSlug        string
		IsActive         bool
		ModerationStatus string
		DormancyStatus   string
		IsSuspended      bool
		IsBlacklisted    bool
	}
	if err := h.db.Table("products").
		Select("products.id, products.store_id, stores.slug AS store_slug, products.is_active, products.moderation_status, stores.dormancy_status, stores.is_suspended, stores.is_blacklisted").
		Joins("INNER JOIN stores ON stores.id = products.store_id").
		Where("products.id = ? AND products.deleted_at IS NULL", idUint).
		Scan(&meta).Error; err != nil || meta.ID == 0 {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Produk tidak ditemukan.",
		})
	}
	requestedSlug := strings.TrimSpace(c.Query("slug"))
	if requestedSlug == "" {
		requestedSlug = strings.TrimSpace(c.Query("store_slug"))
	}
	if requestedSlug == "" {
		requestedSlug = strings.TrimSpace(c.Get("X-Store-Slug"))
	}
	if requestedSlug != "" && !strings.EqualFold(meta.StoreSlug, requestedSlug) {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Produk tidak ditemukan.",
		})
	}
	if cdStoreID, ok := c.Locals("custom_domain_store_id").(uint); ok && cdStoreID > 0 && meta.StoreID != cdStoreID {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Produk tidak ditemukan.",
		})
	}

	scope := strings.ToLower(strings.TrimSpace(c.Query("scope")))
	isExplicitPublic := scope == "public"
	isExplicitPreview := scope == "preview"
	if isExplicitPreview && !isCallerAuthorizedForStorePreview(c, h.db, h.cfg, meta.StoreID, meta.StoreSlug) {
		writePrivateNoStoreHeaders(c)
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "PREVIEW_FORBIDDEN",
			"message": "Anda tidak memiliki izin membuka pratinjau katalog ini.",
		})
	}

	claims := middleware.ExtractVerifiedOptionalClaims(c, h.db, h.cfg)
	isAuthRequester := claims != nil && claims.UserID > 0 && !isExplicitPublic
	isMetaStoreActive := !meta.IsBlacklisted && !meta.IsSuspended && meta.DormancyStatus != "banned" && meta.DormancyStatus != "purged" && meta.DormancyStatus != "suspended"
	storeVer := database.GetStoreCacheVersion(c.Context(), meta.StoreID)
	detailETag := buildWeakStoreETag("item", meta.StoreID, storeVer, strconv.FormatUint(uint64(idUint), 10))
	detailCacheKey := fmt.Sprintf("catavor:store:%d:v%d:item:%d", meta.StoreID, storeVer, idUint)

	if !isAuthRequester && !isExplicitPreview && isMetaStoreActive && meta.IsActive && meta.ModerationStatus != "banned" && meta.ModerationStatus != "hidden" {
		if tryRespondNotModified(c, detailETag, publicDetailCacheControl) {
			_ = database.BufferProductViewIncrement(c.Context(), idUint)
			return c.SendStatus(fiber.StatusNotModified)
		}
		if database.IsRedisAvailable() && database.RedisClient != nil {
			if cachedVal, err := database.RedisClient.Get(context.Background(), detailCacheKey).Result(); err == nil && cachedVal != "" {
				var cachedRes fiber.Map
				if err := json.Unmarshal([]byte(cachedVal), &cachedRes); err == nil {
					_ = database.BufferProductViewIncrement(c.Context(), idUint)
					writePublicCacheHeaders(c, detailETag, publicDetailCacheControl)
					c.Set("X-Cache", "HIT-REDIS")
					return c.JSON(cachedRes)
				}
			}
		}
	}

	var product models.Product

	if err := h.db.Preload("Category").Preload("Images").Preload("Variants").Preload("Store").First(&product, idUint).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Produk tidak ditemukan.",
		})
	}
	if cdStoreID, ok := c.Locals("custom_domain_store_id").(uint); ok && cdStoreID > 0 && product.StoreID != cdStoreID {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Produk tidak ditemukan.",
		})
	}

	isStoreBanned := isStorePubliclyBanned(product.Store)
	isStoreSuspended := isStorePubliclySuspended(product.Store)

	// Store suspension/ban & inactive item guard for public storefront visitors (CRIT-02)
	if !product.IsActive || product.ModerationStatus == "banned" || isStoreBanned || isStoreSuspended {
		storeSlug := ""
		if product.Store != nil {
			storeSlug = product.Store.Slug
		}
		canBypassVisibility := false
		if !isExplicitPublic {
			if isExplicitPreview {
				canBypassVisibility = isCallerAuthorizedForStorePreview(c, h.db, h.cfg, product.StoreID, storeSlug)
			} else {
				canBypassVisibility = isCallerAuthorizedForStore(c, h.db, h.cfg, product.StoreID, storeSlug)
			}
		}
		if !canBypassVisibility {
			if isStoreBanned {
				return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
					"success": false,
					"code":    "STORE_BANNED",
					"message": "Katalog ini telah dinonaktifkan secara permanen.",
				})
			}
			if isStoreSuspended {
				return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
					"success":      false,
					"code":         "STORE_SUSPENDED",
					"is_suspended": true,
					"message":      "Katalog ini sedang ditangguhkan sementara oleh platform.",
				})
			}
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success":     false,
				"message":     "Item katalog ini sedang dinonaktifkan atau diturunkan sementara oleh pengelola.",
				"is_inactive": true,
			})
		}
	}

	// Increment view count and popularity score only for active items on active stores (skip in preview scope)
	isPubliclyCacheable := product.IsActive && product.ModerationStatus != "banned" && product.ModerationStatus != "hidden" && !isStoreBanned && !isStoreSuspended
	if !isExplicitPreview && product.IsActive && product.ModerationStatus != "banned" && !isStoreBanned && !isStoreSuspended {
		if !database.BufferProductViewIncrement(c.Context(), product.ID) {
			h.db.Model(&product).UpdateColumns(map[string]interface{}{
				"view_count":       gormExpr("view_count + 1"),
				"popularity_score": gormExpr("popularity_score + 1"),
			})
		}
	}

	// SECURITY (N-08): jangan kirim models.Store mentah ke endpoint publik.
	// Relasi Store memuat data operasional internal (is_blacklisted,
	// suspension_reason, plan, storage_used_bytes, dormancy_status, user_id)
	// yang tidak boleh dibaca pengunjung anonim.
	publicStore := product.Store.ToPublicView()
	product.Store = nil

	responsePayload := fiber.Map{
		"success": true,
		"data":    product,
		"store":   publicStore,
	}

	if !isAuthRequester && !isExplicitPreview && isPubliclyCacheable {
		if database.IsRedisAvailable() && database.RedisClient != nil {
			if bytes, err := json.Marshal(responsePayload); err == nil {
				_ = database.RedisClient.Set(context.Background(), detailCacheKey, string(bytes), 5*time.Minute).Err()
			}
		}
		writePublicCacheHeaders(c, detailETag, publicDetailCacheControl)
		c.Set("X-Cache", "MISS-REDIS")
	} else {
		writePrivateNoStoreHeaders(c)
		c.Set("X-Cache", "BYPASS")
	}

	return c.JSON(responsePayload)
}

func gormExpr(expr string) interface{} {
	return gorm.Expr(expr)
}

// Store creates a new product with dynamic JSONB attributes, multi-images, and quota checks.
func (h *ProductHandler) Store(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	store, ok := c.Locals("store").(*models.Store)
	if !ok || store == nil {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses ditolak: Anda harus memiliki toko aktif.",
		})
	}

	// Dynamic Plan Quota Check
	if allowed, msg := services.CanAddProduct(h.db, store.ID); !allowed {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": msg,
		})
	}

	var req ProductRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data produk tidak valid.",
		})
	}

	name := security.SanitizePlainText(req.Name, 255)
	if name == "" {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Nama produk wajib diisi.",
		})
	}

	pType := strings.ToLower(strings.TrimSpace(req.ProductType))
	if pType == "" {
		pType = "physical"
	}
	// Daftar tipe resmi = kunci ProductAttributeSchema. Tanpa gerbang ini,
	// tipe sembarang diterima dan kontrak atribut jadi fail-closed secara
	// diam-diam (semua atribut dibuang tanpa penjelasan ke pengguna).
	if !models.ValidProductType(pType) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Tipe item tidak dikenal.",
		})
	}

	if req.Price.IsNegative() {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Harga produk tidak valid atau bernilai negatif.",
		})
	}
	compareAtPrice, compareErr := validateCompareAtPrice(req.Price.ClampZero(), req.CompareAtPrice)
	if compareErr != nil {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": compareErr.Error(),
		})
	}
	if req.Stock != nil && *req.Stock < 0 {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Stok produk tidak boleh bernilai negatif.",
		})
	}
	minOrder, maxOrder, orderErr := resolveOrderLimitsFromRequest(req.MinOrder, req.MaxOrder)
	if orderErr != nil {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": orderErr.Error(),
		})
	}

	isShipping := true
	if req.IsShippingAvailable != nil {
		isShipping = *req.IsShippingAvailable
	}

	// Sanitize and normalize scientific name, habitat, and diet
	scientificName := ""
	if pType == "fauna" || pType == "plant" {
		scientificName = security.SanitizePlainText(req.ScientificName, 255)
	}

	habitat := ""
	diet := ""
	if pType == "fauna" {
		if req.Attributes != nil {
			if h, ok := req.Attributes["habitat"].(string); ok && h != "" {
				habitat = security.SanitizePlainText(h, 100)
			}
			if d, ok := req.Attributes["diet"].(string); ok && d != "" {
				diet = security.SanitizePlainText(d, 100)
			}
		}
		if habitat == "" && req.Habitat != "" && req.Habitat != "General" {
			habitat = security.SanitizePlainText(req.Habitat, 100)
		}
		if diet == "" && req.Diet != "" && req.Diet != "N/A" {
			diet = security.SanitizePlainText(req.Diet, 100)
		}
		if req.Attributes != nil {
			if habitat != "" {
				req.Attributes["habitat"] = habitat
			}
			if diet != "" {
				req.Attributes["diet"] = diet
			}
		}
	} else if req.Attributes != nil {
		delete(req.Attributes, "habitat")
		delete(req.Attributes, "diet")
	}

	if req.Stock != nil {
		if req.Attributes == nil {
			req.Attributes = map[string]interface{}{}
		}
		if _, exists := req.Attributes["stock"]; !exists {
			req.Attributes["stock"] = *req.Stock
		}
	}

	if hasExplicitWAEnabled(pType, req.Attributes, req.DetailedInfo) && !hasStoreWhatsAppContact(store.WhatsappNumber) {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Nomor WhatsApp toko belum diisi. Lengkapi nomor WhatsApp toko terlebih dahulu atau matikan opsi Chat/Rekber WhatsApp pada item ini.",
		})
	}

	className := security.SanitizePlainText(req.Class, 100)
	req.DetailedInfo = sanitizeDetailedInfoMap(req.DetailedInfo)
	if pType == "automotive" {
		stripAutomotiveMarketplaceFields(req.DetailedInfo)
	}
	createGalleryCount := len(req.GalleryImages)
	if diImgs := extractDetailedInfoMediaURLs(req.DetailedInfo); len(diImgs) > createGalleryCount {
		createGalleryCount = len(diImgs)
	}
	if createGalleryCount == 0 && strings.TrimSpace(req.ImageURL) != "" {
		createGalleryCount = 1
	}
	resolvedCreateFocus := resolveGalleryFocalPoints(req.ImageFocus, req.DetailedInfo, createGalleryCount)
	if len(resolvedCreateFocus) > 0 {
		if req.DetailedInfo == nil {
			req.DetailedInfo = map[string]interface{}{}
		}
		req.DetailedInfo["image_focus"] = resolvedCreateFocus
	}
	primaryFocus := "50% 50%"
	if len(resolvedCreateFocus) > 0 {
		primaryFocus = resolvedCreateFocus[0]
	}
	detailedInfoBytes, _ := json.Marshal(req.DetailedInfo)
	// Kontrak atribut per tipe (models.ProductAttributeSchema): key di luar
	// allow-list dibuang, sehingga mobile & desktop tidak bisa lagi menyimpan
	// medan yang hanya dikenal salah satu sisi.
	req.Attributes = sanitizeProductAttributeValues(models.FilterProductAttributes(pType, req.Attributes))
	attributesBytes, _ := json.Marshal(req.Attributes)

	isFeaturedVal := false
	if req.IsFeatured != nil {
		isFeaturedVal = *req.IsFeatured
	}

	product := models.Product{
		StoreID:             store.ID,
		Name:                name,
		ScientificName:      scientificName,
		Class:               className,
		Habitat:             habitat,
		Diet:                diet,
		ConservationStatus:  security.SanitizePlainText(req.ConservationStatus, 100),
		Price:               req.Price.ClampZero(),
		CompareAtPrice:      compareAtPrice,
		IsFeatured:          isFeaturedVal,
		MinOrder:            minOrder,
		MaxOrder:            maxOrder,
		VideoURL:            security.SanitizeVideoURL(req.VideoURL),
		IsShippingAvailable: isShipping,
		Description:         security.SanitizeRichText(req.Description, 5000),
		ImageURL:            security.SanitizeURL(req.ImageURL),
		PrimaryImageFocus:   primaryFocus,
		DetailedInfo:        datatypes.JSON(detailedInfoBytes),
		ProductType:         pType,
		Attributes:          datatypes.JSON(attributesBytes),
		IsActive:            true,
	}

	// Pre-validate multi-images gallery AND detailed_info media unconditionally (AUDIT-CRIT-02).
	detailedInfoImages := extractDetailedInfoMediaURLs(req.DetailedInfo)
	galleryImages := req.GalleryImages
	if len(galleryImages) == 0 && len(detailedInfoImages) > 0 {
		galleryImages = append(galleryImages, detailedInfoImages...)
	}

	const maxImages = 10
	if len(galleryImages) > maxImages || len(detailedInfoImages) > maxImages {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": fmt.Sprintf("Jumlah foto melebihi batas maksimal (%d foto per produk).", maxImages),
		})
	}
	allMediaToValidate := make([]string, 0, len(galleryImages)+len(detailedInfoImages))
	allMediaToValidate = append(allMediaToValidate, galleryImages...)
	allMediaToValidate = append(allMediaToValidate, detailedInfoImages...)
	if err := validateStoreScopedProductMedia(store.ID, product.ImageURL, allMediaToValidate); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": err.Error(),
		})
	}

	// Actor context for audit log
	var userID *uint
	actorName := "Pemilik Toko"
	actorEmail := "owner@catavor.com"
	if u, ok := c.Locals("user").(*models.User); ok && u != nil {
		userID = &u.ID
		actorName = u.Name
		actorEmail = u.Email
	}

	// ACID Database Transaction: All-or-Nothing (No half-baked / orphaned product or category records)
	categoryCreated := false
	txErr := h.db.Transaction(func(tx *gorm.DB) error {
		// 0. Resolve or auto-create Category inside atomic transaction
		product.CategoryID, categoryCreated = resolveOrCreateCategoryTx(tx, store.ID, pType, req.CategoryID, className)

		// 1. Insert product record
		if err := tx.Create(&product).Error; err != nil {
			return err
		}

		// 2. Insert gallery images
		if len(galleryImages) > 0 {
			for idx, imgURL := range galleryImages {
				cleanURL := security.SanitizeURL(imgURL)
				if cleanURL != "" {
					fp := "50% 50%"
					if idx < len(resolvedCreateFocus) {
						fp = resolvedCreateFocus[idx]
					}
					prodImg := models.ProductImage{
						ProductID:  product.ID,
						ImageURL:   cleanURL,
						FocalPoint: fp,
						SortOrder:  idx,
						IsPrimary:  idx == 0,
					}
					if err := tx.Create(&prodImg).Error; err != nil {
						return err
					}
				}
			}
		}

		// 3. Insert variants if provided
		if len(req.Variants) > 0 {
			if err := syncProductVariantsTx(tx, product.ID, req.Variants, false); err != nil {
				return err
			}
		}

		// 4. Record Activity Log atomically
		services.RecordActivity(services.RecordActivityParams{
			DB:          tx,
			StoreID:     &store.ID,
			UserID:      userID,
			ActorRole:   "merchant",
			ActorName:   actorName,
			ActorEmail:  actorEmail,
			Action:      "product.create",
			Category:    "catalog",
			EntityType:  "product",
			EntityID:    &product.ID,
			EntityTitle: product.Name,
			Description: fmt.Sprintf("Menambahkan produk baru '%s' dengan harga Rp %s.", product.Name, formatRupiahInt(int(product.Price.RupiahInt64()))),
			Changes: map[string]interface{}{
				"price": product.Price,
				"type":  product.ProductType,
			},
			IPAddress: c.IP(),
			UserAgent: c.Get("User-Agent"),
		})

		// 5. Update store's primary_product_type if it is currently 'general' or empty
		if store.PrimaryProductType == "" || store.PrimaryProductType == "general" {
			tx.Model(&models.Store{}).Where("id = ?", store.ID).Update("primary_product_type", product.ProductType)
			store.PrimaryProductType = product.ProductType
		}

		return nil
	})

	if txErr != nil {
		log.Error().Err(txErr).Uint("store_id", store.ID).Msg("ProductHandler.Store transaction failed")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menyimpan produk baru. Silakan coba lagi.",
		})
	}

	// Record anonymized supply listing signal for macro B2B intelligence
	if telemetrySvc := services.GetStoreTelemetryService(); telemetrySvc != nil {
		telemetrySvc.EnqueueSupplySignal(product.ProductType, "supply_stock_turn", fmt.Sprintf("%s|new_listing", product.ProductType))
	}

	// Reload complete product with relations
	h.db.Preload("Category").Preload("Images").Preload("Variants").First(&product, product.ID)

	InvalidateStoreProductsCache(store.ID)
	InvalidateStoreProfileCache(store.Slug)
	if categoryCreated {
		InvalidateStoreCategoriesCache(h.db, store.ID)
	}
	services.SyncStoreStorageUsed(h.db, store.ID, h.storage)
	database.InvalidateStoreQuotaCache(context.Background(), store.ID)
	go services.BroadcastStoreQuotaSync(h.db, store.ID, h.storage)

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success": true,
		"message": "Produk berhasil ditambahkan.",
		"data":    product,
	})
}

// Update modifies an existing product.
func (h *ProductHandler) Update(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	store, ok := c.Locals("store").(*models.Store)
	if !ok || store == nil {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses ditolak.",
		})
	}

	idUint, ok := parsePositiveUintParam(c.Params("id"))
	if !ok {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Produk tidak ditemukan atau bukan milik toko Anda.",
		})
	}
	var product models.Product
	if err := h.db.Where("id = ? AND store_id = ?", idUint, store.ID).First(&product).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Produk tidak ditemukan atau bukan milik toko Anda.",
		})
	}

	oldPrice := product.Price
	oldName := product.Name
	oldImageURL := product.ImageURL

	// Capture existing images before update to detect removed files for hard deletion
	oldImagesMap := make(map[string]bool)
	if product.ImageURL != "" {
		oldImagesMap[product.ImageURL] = true
	}
	var existingGalleryImgs []models.ProductImage
	h.db.Where("product_id = ?", product.ID).Find(&existingGalleryImgs)
	for _, eg := range existingGalleryImgs {
		if eg.ImageURL != "" {
			oldImagesMap[eg.ImageURL] = true
		}
	}
	if len(product.DetailedInfo) > 0 {
		var dInfo map[string]interface{}
		if err := json.Unmarshal(product.DetailedInfo, &dInfo); err == nil {
			if rawImages, ok := dInfo["images"].([]interface{}); ok {
				for _, itm := range rawImages {
					if str, ok := itm.(string); ok && str != "" {
						oldImagesMap[str] = true
					}
				}
			}
		}
	}

	var req ProductRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data produk tidak valid.",
		})
	}
	var rawFields map[string]json.RawMessage
	_ = json.Unmarshal(c.Body(), &rawFields)

	// Anti-Cheat & Activation Guard
	targetActive := product.IsActive
	if req.IsActive != nil {
		targetActive = *req.IsActive
	}

	if allowed, msg := services.CanEditOrReactivateProduct(h.db, store.ID, product.ID, targetActive); !allowed {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": msg,
		})
	}
	product.IsActive = targetActive
	if !targetActive {
		now := time.Now().UTC()
		product.ArchivedAt = &now
	} else {
		product.ArchivedAt = nil
	}

	if req.Name != "" {
		product.Name = security.SanitizePlainText(req.Name, 255)
	}
	effectiveType := product.ProductType
	if req.ProductType != "" {
		effectiveType = strings.ToLower(strings.TrimSpace(req.ProductType))
		// Same gate as Store: a product must never drift to an unknown type,
		// which would silently void its whole attribute contract.
		if !models.ValidProductType(effectiveType) {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Tipe item tidak dikenal.",
			})
		}
		product.ProductType = effectiveType
	}

	if effectiveType == "fauna" || effectiveType == "plant" {
		if req.ScientificName != "" {
			product.ScientificName = security.SanitizePlainText(req.ScientificName, 255)
		}
	} else {
		product.ScientificName = ""
	}

	categoryResolveClass := ""
	if req.Class != "" {
		categoryResolveClass = security.SanitizePlainText(req.Class, 100)
		product.Class = categoryResolveClass
	}

	if req.Stock != nil && *req.Stock < 0 {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Stok produk tidak boleh bernilai negatif.",
		})
	}

	if effectiveType == "fauna" {
		if req.Attributes != nil {
			if h, ok := req.Attributes["habitat"].(string); ok && h != "" {
				product.Habitat = security.SanitizePlainText(h, 100)
			}
			if d, ok := req.Attributes["diet"].(string); ok && d != "" {
				product.Diet = security.SanitizePlainText(d, 100)
			}
		}
		if req.Habitat != "" && req.Habitat != "General" {
			product.Habitat = security.SanitizePlainText(req.Habitat, 100)
		}
		if req.Diet != "" && req.Diet != "N/A" {
			product.Diet = security.SanitizePlainText(req.Diet, 100)
		}
		if req.Attributes != nil {
			if product.Habitat != "" {
				req.Attributes["habitat"] = product.Habitat
			}
			if product.Diet != "" {
				req.Attributes["diet"] = product.Diet
			}
		}
	} else {
		product.Habitat = ""
		product.Diet = ""
		if req.Attributes != nil {
			delete(req.Attributes, "habitat")
			delete(req.Attributes, "diet")
		}
	}

	if req.ConservationStatus != "" {
		product.ConservationStatus = security.SanitizePlainText(req.ConservationStatus, 100)
	}
	_, hasPrice := rawFields["price"]
	if hasPrice {
		if req.Price.IsNegative() {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Harga produk tidak valid atau bernilai negatif.",
			})
		}
		product.Price = req.Price.ClampZero()
	}
	if _, hasCompareAt := rawFields["compare_at_price"]; hasCompareAt {
		validatedCompareAt, compareErr := validateCompareAtPrice(product.Price, req.CompareAtPrice)
		if compareErr != nil {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": compareErr.Error(),
			})
		}
		product.CompareAtPrice = validatedCompareAt
	} else if hasPrice && product.CompareAtPrice != nil {
		if product.Price.IsZero() || product.CompareAtPrice.Lte(product.Price) {
			product.CompareAtPrice = nil
		}
	}
	if _, hasFeatured := rawFields["is_featured"]; hasFeatured && req.IsFeatured != nil {
		product.IsFeatured = *req.IsFeatured
	}
	_, hasMinOrder := rawFields["min_order"]
	_, hasMaxOrder := rawFields["max_order"]
	if hasMinOrder || hasMaxOrder {
		minIn := product.MinOrder
		if hasMinOrder {
			minIn = req.MinOrder
		}
		maxIn := product.MaxOrder
		if hasMaxOrder {
			maxIn = req.MaxOrder
		}
		minOut, maxOut, orderErr := resolveOrderLimitsFromRequest(minIn, maxIn)
		if orderErr != nil {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": orderErr.Error(),
			})
		}
		product.MinOrder = minOut
		product.MaxOrder = maxOut
	}
	if _, hasVideo := rawFields["video_url"]; hasVideo {
		product.VideoURL = security.SanitizeVideoURL(req.VideoURL)
	}
	if _, hasShipping := rawFields["is_shipping_available"]; hasShipping {
		if req.IsShippingAvailable != nil {
			product.IsShippingAvailable = *req.IsShippingAvailable
		}
	}
	if _, hasDesc := rawFields["description"]; hasDesc {
		product.Description = security.SanitizeRichText(req.Description, 5000)
	}
	if _, hasImgURL := rawFields["image_url"]; hasImgURL {
		product.ImageURL = security.SanitizeURL(req.ImageURL)
	}
	if hasExplicitWAEnabled(effectiveType, req.Attributes, req.DetailedInfo) && !hasStoreWhatsAppContact(store.WhatsappNumber) {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Nomor WhatsApp toko belum diisi. Lengkapi nomor WhatsApp toko terlebih dahulu atau matikan opsi Chat/Rekber WhatsApp pada item ini.",
		})
	}

	if req.DetailedInfo != nil {
		req.DetailedInfo = sanitizeDetailedInfoMap(req.DetailedInfo)
		if effectiveType == "automotive" {
			stripAutomotiveMarketplaceFields(req.DetailedInfo)
		}
	} else if effectiveType == "automotive" && len(product.DetailedInfo) > 0 {
		var existingDetailed map[string]interface{}
		if err := json.Unmarshal(product.DetailedInfo, &existingDetailed); err == nil && existingDetailed != nil {
			before := len(existingDetailed)
			stripAutomotiveMarketplaceFields(existingDetailed)
			if len(existingDetailed) != before {
				b, _ := json.Marshal(existingDetailed)
				product.DetailedInfo = datatypes.JSON(b)
			}
		}
	}
	_, hasExplicitImageFocus := rawFields["image_focus"]
	hasDetailedFocus := req.DetailedInfo != nil && req.DetailedInfo["image_focus"] != nil
	var resolvedUpdateFocus []string
	if hasExplicitImageFocus || hasDetailedFocus {
		focusCount := len(req.GalleryImages)
		if diImgs := extractDetailedInfoMediaURLs(req.DetailedInfo); len(diImgs) > focusCount {
			focusCount = len(diImgs)
		}
		if focusCount == 0 {
			focusCount = len(existingGalleryImgs)
		}
		resolvedUpdateFocus = resolveGalleryFocalPoints(req.ImageFocus, req.DetailedInfo, focusCount)
		if len(resolvedUpdateFocus) > 0 {
			product.PrimaryImageFocus = resolvedUpdateFocus[0]
			if req.DetailedInfo != nil {
				req.DetailedInfo["image_focus"] = resolvedUpdateFocus
			}
		} else {
			product.PrimaryImageFocus = "50% 50%"
		}
	}
	if req.DetailedInfo != nil {
		b, _ := json.Marshal(req.DetailedInfo)
		product.DetailedInfo = datatypes.JSON(b)
	}
	_, hasStockField := rawFields["stock"]
	if req.Attributes != nil || (hasStockField && req.Stock != nil) {
		// Defensive merge: preserve existing product attributes not explicitly modified in partial payload
		mergedAttrs := make(map[string]interface{})
		if len(product.Attributes) > 0 {
			_ = json.Unmarshal(product.Attributes, &mergedAttrs)
		}
		for k, v := range req.Attributes {
			mergedAttrs[k] = v
		}
		if hasStockField && req.Stock != nil {
			if _, exists := req.Attributes["stock"]; !exists {
				mergedAttrs["stock"] = *req.Stock
			}
		}
		// Same contract as Store: unknown keys for this type are dropped and values sanitized.
		b, _ := json.Marshal(sanitizeProductAttributeValues(models.FilterProductAttributes(product.ProductType, mergedAttrs)))
		product.Attributes = datatypes.JSON(b)
	}

	wasInNeedsFix := product.ModerationStatus == "needs_fix" || product.ModerationStatus == "hidden"
	if wasInNeedsFix {
		now := time.Now().UTC()
		product.ModerationStatus = "in_review"
		product.IsActive = false
		product.ResubmittedAt = &now
		product.ResubmitCount = product.ResubmitCount + 1
	}

	// Pre-validate update gallery images before starting transaction
	_, hasGalleryField := rawFields["gallery_images"]
	hasDetailedImages := false
	if req.DetailedInfo != nil {
		_, hasDetailedImages = req.DetailedInfo["images"]
	}
	hasExplicitGalleryUpdate := hasGalleryField || hasDetailedImages

	detailedUpdateImages := extractDetailedInfoMediaURLs(req.DetailedInfo)
	updateGallery := req.GalleryImages
	if len(updateGallery) == 0 && len(detailedUpdateImages) > 0 {
		updateGallery = append(updateGallery, detailedUpdateImages...)
	}

	const maxImages = 10
	if len(updateGallery) > maxImages || len(detailedUpdateImages) > maxImages {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": fmt.Sprintf("Jumlah foto melebihi batas maksimal (%d foto per produk).", maxImages),
		})
	}
	allUpdateMedia := make([]string, 0, len(updateGallery)+len(detailedUpdateImages))
	allUpdateMedia = append(allUpdateMedia, updateGallery...)
	allUpdateMedia = append(allUpdateMedia, detailedUpdateImages...)
	if err := validateStoreScopedProductMedia(store.ID, req.ImageURL, allUpdateMedia); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": err.Error(),
		})
	}

	// Actor context for audit log
	var uID *uint
	actName := "Pemilik Toko"
	actEmail := "owner@catavor.com"
	if u, ok := c.Locals("user").(*models.User); ok && u != nil {
		uID = &u.ID
		actName = u.Name
		actEmail = u.Email
	}

	actionType := "product.update"
	desc := fmt.Sprintf("Memperbarui data produk '%s'.", product.Name)
	if wasInNeedsFix {
		actionType = "product.resubmit"
		desc = fmt.Sprintf("Mengajukan ulang perbaikan untuk produk '%s' yang sebelumnya disembunyikan.", product.Name)
	} else if oldPrice != product.Price {
		actionType = "product.price_change"
		desc = fmt.Sprintf("Mengubah harga produk '%s' dari Rp %s menjadi Rp %s.", product.Name, formatRupiahInt(int(oldPrice.RupiahInt64())), formatRupiahInt(int(product.Price.RupiahInt64())))
	}

	var itemReports []models.Report
	now := time.Now().UTC()
	_, hasVariants := rawFields["variants"]

	// ACID Database Transaction: All-or-Nothing (No half-baked / inconsistent state)
	categoryCreated := false
	txErr := h.db.Transaction(func(tx *gorm.DB) error {
		// 0. Resolve or auto-create Category inside atomic transaction
		if req.CategoryID != nil || categoryResolveClass != "" {
			if resolvedCatID, created := resolveOrCreateCategoryTx(tx, store.ID, effectiveType, req.CategoryID, categoryResolveClass); resolvedCatID != nil {
				product.CategoryID = resolvedCatID
				if created {
					categoryCreated = true
				}
			}
		}

		// 1. Save product record
		if err := tx.Save(&product).Error; err != nil {
			return err
		}

		// 2. Update gallery images (termasuk penghapusan seluruh galeri saat gallery_images: [])
		if len(updateGallery) > 0 || hasExplicitGalleryUpdate {
			if err := tx.Where("product_id = ?", product.ID).Delete(&models.ProductImage{}).Error; err != nil {
				return err
			}
			for idx, imgURL := range updateGallery {
				cleanURL := security.SanitizeURL(imgURL)
				if cleanURL != "" {
					fp := "50% 50%"
					if idx < len(resolvedUpdateFocus) {
						fp = resolvedUpdateFocus[idx]
					}
					prodImg := models.ProductImage{
						ProductID:  product.ID,
						ImageURL:   cleanURL,
						FocalPoint: fp,
						SortOrder:  idx,
						IsPrimary:  idx == 0,
					}
					if err := tx.Create(&prodImg).Error; err != nil {
						return err
					}
				}
			}
		}

		// 2b. Sinkronisasi varian saat field variants dikirim eksplisit dalam payload
		if hasVariants {
			if err := syncProductVariantsTx(tx, product.ID, req.Variants, true); err != nil {
				return err
			}
		}

		// 3. Update moderation report statuses if resubmitted
		if wasInNeedsFix {
			if err := tx.Where("target_type = 'item' AND (product_id = ? OR fauna_id = ?) AND status IN ('action_taken', 'investigating', 'pending')", product.ID, product.ID).Find(&itemReports).Error; err == nil {
				for _, r := range itemReports {
					noteUpdate := strings.TrimSpace(r.AdminNotes + fmt.Sprintf("\n[%s WIB] Merchant telah memperbarui data produk dan mengajukan peninjauan ulang.", services.FormatWIB(now, "02 Jan 2006 15:04")))
					if err := tx.Model(&r).Updates(map[string]interface{}{
						"status":      "re_review",
						"admin_notes": noteUpdate,
						"updated_at":  now,
					}).Error; err != nil {
						return err
					}
				}
			}
		}

		// 3b. Anti Bait-and-Switch Guard (Sistem Periklanan):
		// Bandingkan terhadap oldImageURL (sebelum mutasi product.ImageURL di atas).
		if oldName != product.Name || oldPrice != product.Price || oldImageURL != product.ImageURL {
			_ = tx.Model(&models.AdCampaign{}).
				Where("target_type = 'product' AND target_product_id = ? AND status = 'active'", product.ID).
				Updates(map[string]interface{}{
					"status":           "in_review",
					"rejection_reason": "Iklan dibekukan otomatis oleh sistem karena terdapat modifikasi data produk pasca-approval (Anti Bait-and-Switch).",
					"updated_at":       now,
				}).Error
		}

		// 4. Record Activity Log atomically
		services.RecordActivity(services.RecordActivityParams{
			DB:          tx,
			StoreID:     &store.ID,
			UserID:      uID,
			ActorRole:   "merchant",
			ActorName:   actName,
			ActorEmail:  actEmail,
			Action:      actionType,
			Category:    "catalog",
			EntityType:  "product",
			EntityID:    &product.ID,
			EntityTitle: product.Name,
			Description: desc,
			Changes: map[string]interface{}{
				"before": map[string]interface{}{"price": oldPrice, "name": oldName},
				"after":  map[string]interface{}{"price": product.Price, "name": product.Name},
			},
			IPAddress: c.IP(),
			UserAgent: c.Get("User-Agent"),
		})

		return nil
	})

	if txErr != nil {
		log.Error().Err(txErr).Uint("store_id", store.ID).Uint("product_id", product.ID).Msg("ProductHandler.Update transaction failed")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memperbarui produk. Silakan coba lagi.",
		})
	}

	// Record anonymized merchant supply-side signals for macro market intelligence
	if telemetrySvc := services.GetStoreTelemetryService(); telemetrySvc != nil {
		if oldPrice != product.Price && oldPrice.IsPositive() {
			deltaPct := ((product.Price.Float64() - oldPrice.Float64()) / oldPrice.Float64()) * 100
			bucket := "stable_<5pct"
			switch {
			case deltaPct >= 20:
				bucket = "up_>20pct"
			case deltaPct >= 5:
				bucket = "up_5_20pct"
			case deltaPct <= -20:
				bucket = "down_>20pct"
			case deltaPct <= -5:
				bucket = "down_5_20pct"
			}
			telemetrySvc.EnqueueSupplySignal(product.ProductType, "supply_price_delta", fmt.Sprintf("%s|%s", product.ProductType, bucket))
		}
		if product.ConservationStatus == "sold_out" {
			telemetrySvc.EnqueueSupplySignal(product.ProductType, "supply_stock_turn", fmt.Sprintf("%s|sold_out", product.ProductType))
		} else if product.ConservationStatus == "available" {
			telemetrySvc.EnqueueSupplySignal(product.ProductType, "supply_stock_turn", fmt.Sprintf("%s|available", product.ProductType))
		}
	}

	// Hard delete old images that are no longer referenced in new product images
	newImagesMap := make(map[string]bool)
	if product.ImageURL != "" {
		newImagesMap[product.ImageURL] = true
	}
	for _, ug := range updateGallery {
		if ug != "" {
			newImagesMap[ug] = true
		}
	}
	if !hasExplicitGalleryUpdate {
		for _, eg := range existingGalleryImgs {
			if eg.ImageURL != "" {
				newImagesMap[eg.ImageURL] = true
			}
		}
	}

	if len(product.DetailedInfo) > 0 {
		var dInfo map[string]interface{}
		if err := json.Unmarshal(product.DetailedInfo, &dInfo); err == nil {
			if rawImages, ok := dInfo["images"].([]interface{}); ok {
				for _, itm := range rawImages {
					if str, ok := itm.(string); ok && str != "" {
						newImagesMap[str] = true
					}
				}
			}
		}
	}

	for oldImg := range oldImagesMap {
		if !newImagesMap[oldImg] && isOwnedStoreMediaKey(store.ID, oldImg) {
			if !isMediaURLReferencedElsewhere(h.db, product.ID, oldImg) {
				_, _ = services.HardDeleteStorePublicMedia(oldImg, store.ID, "products", h.storage)
			}
		}
	}

	// Always sync store storage bytes and clear quota cache
	services.SyncStoreStorageUsed(h.db, store.ID, h.storage)
	database.InvalidateStoreQuotaCache(context.Background(), store.ID)
	go services.BroadcastStoreQuotaSync(h.db, store.ID, h.storage)

	// Trigger broadcast alert & report synchronization if product was resubmitted
	if wasInNeedsFix {
		InvalidateReportMetricsCache()

		// 1. Broadcast and record notification for platform admins (Superadmin only)
		pID, pName, sTitle := product.ID, product.Name, store.StoreTitle
		services.SafeGo("product_resubmit_admin_notif", func() {
			adminMsg := fmt.Sprintf("Merchant \"%s\" telah memperbarui data produk \"%s\" dan mengajukan peninjauan ulang.", sTitle, pName)
			adminNotif := models.Notification{
				ID:            fmt.Sprintf("notif_resubmit_%d_%d", pID, now.UnixNano()),
				TargetType:    "superadmin",
				Title:         "Pengajuan Ulang Perbaikan Produk",
				Message:       adminMsg,
				Type:          "info",
				Category:      "MODERASI",
				ActionEnabled: true,
				ActionType:    "detail",
				ActionLabel:   "Tinjau Produk →",
				ActionURL:     fmt.Sprintf("/superadmin?tab=reports&item_id=%d", pID),
				CreatedAt:     now,
				UpdatedAt:     now,
			}
			if cErr := h.db.Create(&adminNotif).Error; cErr != nil {
				log.Warn().Err(cErr).Uint("product_id", pID).Msg("Failed to create superadmin resubmit notification")
			}
			services.GetNotificationHub().Broadcast(&adminNotif)
		})

		// 2. Create pure informational acknowledgement notification for merchant (no action buttons)
		merchantNotif := models.Notification{
			ID:            fmt.Sprintf("notif_resubmit_ack_%d_%d", product.ID, now.UnixNano()),
			TargetType:    "single_store",
			TargetID:      store.ID,
			TargetName:    store.StoreTitle,
			Title:         "Pengajuan Perbaikan Produk Terkirim",
			Message:       fmt.Sprintf("Perbaikan data produk \"%s\" telah kami terima dan masuk dalam antrean peninjauan oleh tim kepatuhan.", product.Name),
			Type:          "info",
			Category:      "MODERASI",
			ActionEnabled: false,
			ActionType:    "none",
			ActionLabel:   "",
			ActionURL:     "",
			CreatedAt:     now,
			UpdatedAt:     now,
		}
		_ = h.db.Create(&merchantNotif).Error
		services.GetNotificationHub().Broadcast(&merchantNotif)
	}

	h.db.Preload("Category").Preload("Images").Preload("Variants").First(&product, product.ID)

	respMsg := "Produk berhasil diperbarui."
	if wasInNeedsFix {
		respMsg = "Perbaikan produk berhasil dikirim dan kini dalam status peninjauan ulang oleh Tim Kepatuhan."
	}

	InvalidateStoreProductsCache(store.ID)
	InvalidateStoreProfileCache(store.Slug)
	if categoryCreated {
		InvalidateStoreCategoriesCache(h.db, store.ID)
	}
	database.InvalidateStoreQuotaCache(context.Background(), store.ID)
	go services.BroadcastStoreQuotaSync(h.db, store.ID)

	return c.JSON(fiber.Map{
		"success": true,
		"message": respMsg,
		"data":    product,
	})
}

// Destroy deletes a product securely with Anti-IDOR check.
func (h *ProductHandler) Destroy(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	store, ok := c.Locals("store").(*models.Store)
	if !ok || store == nil {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses ditolak.",
		})
	}

	idUint, ok := parsePositiveUintParam(c.Params("id"))
	if !ok {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Produk tidak ditemukan atau bukan milik toko Anda.",
		})
	}
	var product models.Product
	if err := h.db.Where("id = ? AND store_id = ?", idUint, store.ID).First(&product).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Produk tidak ditemukan atau bukan milik toko Anda.",
		})
	}

	// Rate Limit Anti-Abuse: Maksimal 15 item dihapus per 24 jam per toko
	const maxDeletionsPer24h = 15
	var recentDeletionsCount int64
	h.db.Unscoped().Model(&models.Product{}).
		Where("store_id = ? AND deleted_at IS NOT NULL AND deleted_at >= ?", store.ID, time.Now().UTC().Add(-24*time.Hour)).
		Count(&recentDeletionsCount)

	if recentDeletionsCount >= maxDeletionsPer24h {
		return c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
			"success": false,
			"code":    "DELETION_LIMIT_EXCEEDED",
			"message": fmt.Sprintf("Batas penghapusan katalog harian tercapai (maksimal %d item per 24 jam). Hal ini diterapkan untuk menjaga keamanan data transaksi. Silakan tunggu hingga antrean berkas dibersihkan atau hubungi Tim Dukungan.", maxDeletionsPer24h),
		})
	}

	deletedTitle := product.Name
	deletedID := product.ID

	// Actor context for audit log
	var uID *uint
	actName := "Pemilik Toko"
	actEmail := "owner@catavor.com"
	if u, ok := c.Locals("user").(*models.User); ok && u != nil {
		uID = &u.ID
		actName = u.Name
		actEmail = u.Email
	}

	// 1. ACID Database Transaction: Soft Delete Product (Child images & variants retained for 72h retention)
	txErr := h.db.Transaction(func(tx *gorm.DB) error {
		// Soft delete the product row (sets deleted_at = NOW())
		if err := tx.Delete(&product).Error; err != nil {
			return err
		}

		// Also soft delete corresponding fauna record if table exists
		if tx.Migrator().HasTable("faunas") {
			_ = tx.Table("faunas").Where("id = ? AND store_id = ?", product.ID, store.ID).Update("deleted_at", time.Now().UTC()).Error
		}

		// Record Activity Log atomically within transaction
		services.RecordActivity(services.RecordActivityParams{
			DB:          tx,
			StoreID:     &store.ID,
			UserID:      uID,
			ActorRole:   "merchant",
			ActorName:   actName,
			ActorEmail:  actEmail,
			Action:      "product.delete",
			Category:    "catalog",
			EntityType:  "product",
			EntityID:    &deletedID,
			EntityTitle: deletedTitle,
			Description: fmt.Sprintf("Menghapus produk '%s' dari katalog (memasuki masa retensi 72 jam).", deletedTitle),
			IPAddress:   c.IP(),
			UserAgent:   c.Get("User-Agent"),
		})

		return nil
	})

	if txErr != nil {
		log.Error().Err(txErr).Uint("store_id", store.ID).Uint("product_id", product.ID).Msg("ProductHandler.Destroy transaction failed")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menghapus produk. Silakan coba lagi.",
		})
	}

	// 2. Real-time Quota Release:
	// Soft-deleted product media is preserved on disk/R2 for 72-hour cooling-off investigation,
	// but instantly excluded from merchant active quota calculation!
	services.SyncStoreStorageUsed(h.db, store.ID, h.storage)
	database.InvalidateStoreQuotaCache(context.Background(), store.ID)
	go services.BroadcastStoreQuotaSync(h.db, store.ID, h.storage)

	InvalidateStoreProductsCache(store.ID)
	InvalidateStoreProfileCache(store.Slug)

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Produk berhasil dihapus dari katalog.",
	})
}

// extractDetailedInfoMediaURLs mengekstrak seluruh URL gambar pada detailed_info ("images", "image_url", "cover_image")
// secara tanpa syarat agar validasi isolasi media lintas-tenant tidak pernah terlewati saat gallery_images terisi.
func extractDetailedInfoMediaURLs(detailedInfo map[string]interface{}) []string {
	if detailedInfo == nil {
		return nil
	}
	var out []string
	if rawImgs, ok := detailedInfo["images"].([]string); ok {
		for _, str := range rawImgs {
			if trimmed := strings.TrimSpace(str); trimmed != "" {
				out = append(out, trimmed)
			}
		}
	} else if rawImgs, ok := detailedInfo["images"].([]interface{}); ok {
		for _, item := range rawImgs {
			if str, ok := item.(string); ok {
				if trimmed := strings.TrimSpace(str); trimmed != "" {
					out = append(out, trimmed)
				}
			}
		}
	}
	for _, field := range []string{"image_url", "cover_image"} {
		if str, ok := detailedInfo[field].(string); ok {
			if trimmed := strings.TrimSpace(str); trimmed != "" {
				out = append(out, trimmed)
			}
		}
	}
	return out
}

// isOwnedStoreMediaKey memverifikasi bahwa URL/key penyimpanan internal benar-benar
// milik direktori katalog produk toko aktif (stores/<storeID>/products/) dan bukan branding/billing/privat/platform/toko lain.
func isOwnedStoreMediaKey(storeID uint, rawURL string) bool {
	if storeID == 0 {
		return false
	}
	key := strings.ToLower(strings.TrimLeft(filepath.ToSlash(services.ExtractStorageKey(rawURL)), "/"))
	if key == "" || strings.Contains(key, "..") || strings.Contains(key, "\\") {
		return false
	}
	expectedPrefix := fmt.Sprintf("stores/%d/", storeID)
	if !strings.HasPrefix(key, expectedPrefix) {
		return false
	}
	// Tolak berkas billing serta branding profil (logo/banner) agar kuota penyimpanan tidak dibypass
	if strings.HasPrefix(key, expectedPrefix+"billing/") || strings.HasPrefix(key, expectedPrefix+"branding/") {
		return false
	}
	return true
}

// validateStoreScopedProductMedia memastikan bahwa bila URL foto merujuk ke namespace
// penyimpanan internal Catavor (/storage/..., stores/..., platform/..., private/..., billing/..., support/...),
// berkas tersebut wajib berada di bawah stores/<storeID>/ milik toko pengelola sendiri.
func validateStoreScopedProductMedia(storeID uint, primaryURL string, gallery []string) error {
	checkOne := func(raw string) error {
		trimmed := strings.TrimSpace(raw)
		if trimmed == "" {
			return nil
		}
		lower := strings.ToLower(filepath.ToSlash(trimmed))
		key := strings.ToLower(strings.TrimLeft(filepath.ToSlash(services.ExtractStorageKey(trimmed)), "/"))
		isInternal := strings.HasPrefix(lower, "/storage/") ||
			strings.HasPrefix(lower, "storage/") ||
			strings.Contains(lower, "/storage/") ||
			strings.HasPrefix(key, "stores/") ||
			strings.HasPrefix(key, "platform/") ||
			strings.HasPrefix(key, "private/") ||
			strings.HasPrefix(key, "billing/") ||
			strings.HasPrefix(key, "support/") ||
			strings.HasPrefix(key, "articles/") ||
			strings.HasPrefix(key, "ad_proofs/")
		if isInternal && !isOwnedStoreMediaKey(storeID, trimmed) {
			return fmt.Errorf("URL foto produk tidak sah: hanya berkas katalog milik toko Anda sendiri yang diizinkan")
		}
		return nil
	}
	if err := checkOne(primaryURL); err != nil {
		return err
	}
	for _, g := range gallery {
		if err := checkOne(g); err != nil {
			return err
		}
	}
	return nil
}

func formatRupiahInt(n int) string {
	in := strconv.Itoa(n)
	out := make([]byte, len(in)+(len(in)-1)/3)
	for i, j, k := len(in)-1, len(out)-1, 0; i >= 0; i, j = i-1, j-1 {
		out[j] = in[i]
		k++
		if k == 3 && i > 0 {
			j--
			out[j] = '.'
			k = 0
		}
	}
	return string(out)
}

func relatedCatalogTypes(productType string) []string {
	switch strings.ToLower(strings.TrimSpace(productType)) {
	case "fauna":
		return []string{"plant", "physical"}
	case "plant":
		return []string{"fauna", "physical"}
	case "physical":
		return []string{"food", "plant", "fauna"}
	case "food":
		return []string{"physical"}
	case "digital":
		return []string{"service"}
	case "service":
		return []string{"digital", "property"}
	case "property":
		return []string{"service"}
	case "automotive":
		return []string{"service", "physical"}
	default:
		return nil
	}
}

func buildRecommendationOrderExpr(current models.Product) (string, []interface{}) {
	currentType := strings.ToLower(strings.TrimSpace(current.ProductType))
	if currentType == "" {
		currentType = "physical"
	}
	currentClass := strings.ToLower(strings.TrimSpace(current.Class))
	currentHabitat := strings.ToLower(strings.TrimSpace(current.Habitat))
	hasCatID := current.CategoryID != nil && *current.CategoryID > 0
	hasClass := currentClass != ""
	hasHabitat := currentHabitat != ""
	related := relatedCatalogTypes(currentType)

	args := make([]interface{}, 0, 16)
	sameTypeExpr := "LOWER(TRIM(COALESCE(product_type, 'physical'))) = ?"
	appendSameCat := func() string {
		switch {
		case hasCatID && hasClass:
			args = append(args, *current.CategoryID, currentClass)
			return "(category_id = ? OR LOWER(TRIM(COALESCE(class, ''))) = ?)"
		case hasCatID:
			args = append(args, *current.CategoryID)
			return "(category_id = ?)"
		case hasClass:
			args = append(args, currentClass)
			return "(LOWER(TRIM(COALESCE(class, ''))) = ?)"
		default:
			return "(1 = 0)"
		}
	}

	var caseClauses []string
	// Tier 0: Same catalog type + same category + same subtype (habitat)
	if (hasCatID || hasClass) && hasHabitat {
		args = append(args, currentType)
		catCond := appendSameCat()
		args = append(args, currentHabitat)
		caseClauses = append(caseClauses, fmt.Sprintf("WHEN (%s AND %s AND LOWER(TRIM(COALESCE(habitat, ''))) = ?) THEN 0", sameTypeExpr, catCond))
	}
	// Tier 1: Same catalog type + same category
	if hasCatID || hasClass {
		args = append(args, currentType)
		catCond := appendSameCat()
		caseClauses = append(caseClauses, fmt.Sprintf("WHEN (%s AND %s) THEN 1", sameTypeExpr, catCond))
	}
	// Tier 2: Same catalog type + same subtype (habitat)
	if hasHabitat {
		args = append(args, currentType, currentHabitat)
		caseClauses = append(caseClauses, fmt.Sprintf("WHEN (%s AND LOWER(TRIM(COALESCE(habitat, ''))) = ?) THEN 2", sameTypeExpr))
	}
	// Tier 3: Same catalog type
	args = append(args, currentType)
	caseClauses = append(caseClauses, fmt.Sprintf("WHEN (%s) THEN 3", sameTypeExpr))

	// Tier 4: Related catalog type family
	if len(related) > 0 {
		placeholders := make([]string, len(related))
		for i, rt := range related {
			placeholders[i] = "?"
			args = append(args, rt)
		}
		caseClauses = append(caseClauses, fmt.Sprintf("WHEN (LOWER(TRIM(COALESCE(product_type, 'physical'))) IN (%s)) THEN 4", strings.Join(placeholders, ",")))
	}

	// Price proximity tie-breaker using decimal/numeric arithmetic (PostgreSQL + SQLite compatible)
	args = append(args, current.Price.FormatDecimal())

	orderSQL := fmt.Sprintf(
		"CASE WHEN LOWER(TRIM(COALESCE(conservation_status, ''))) IN ('sold_out', 'sold', 'habis', 'terjual', 'unavailable', 'out_of_stock') THEN 1 ELSE 0 END ASC, "+
			"CASE %s ELSE 5 END ASC, "+
			"ABS(CAST(COALESCE(price, 0) AS NUMERIC) - CAST(? AS NUMERIC)) ASC, "+
			"popularity_score DESC, id DESC",
		strings.Join(caseClauses, " "),
	)
	return orderSQL, args
}

// GetRecommendations returns hierarchically ranked related products within the same store.
func (h *ProductHandler) GetRecommendations(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	idUint, ok := parsePositiveUintParam(c.Params("id"))
	if !ok {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Produk tidak ditemukan.",
		})
	}
	var current models.Product
	if err := h.db.
		Select("id, store_id, category_id, class, habitat, product_type, price, is_active, moderation_status").
		Preload("Store", func(db *gorm.DB) *gorm.DB {
			return db.Select(storeSummarySelectColumns)
		}).
		First(&current, idUint).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Produk tidak ditemukan.",
		})
	}
	if cdStoreID, ok := c.Locals("custom_domain_store_id").(uint); ok && cdStoreID > 0 && current.StoreID != cdStoreID {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Produk tidak ditemukan.",
		})
	}

	storeSlug := ""
	if current.Store != nil {
		storeSlug = current.Store.Slug
	}
	requestedSlug := strings.TrimSpace(c.Query("slug"))
	if requestedSlug == "" {
		requestedSlug = strings.TrimSpace(c.Query("store_slug"))
	}
	if requestedSlug == "" {
		requestedSlug = strings.TrimSpace(c.Get("X-Store-Slug"))
	}
	if requestedSlug != "" && storeSlug != "" && !strings.EqualFold(storeSlug, requestedSlug) {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Produk tidak ditemukan.",
		})
	}
	scope := strings.ToLower(strings.TrimSpace(c.Query("scope")))
	if scope == "preview" && !isCallerAuthorizedForStorePreview(c, h.db, h.cfg, current.StoreID, storeSlug) {
		writePrivateNoStoreHeaders(c)
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "PREVIEW_FORBIDDEN",
			"message": "Anda tidak memiliki izin membuka pratinjau katalog ini.",
		})
	}
	isAuthorized := false
	if scope == "preview" {
		isAuthorized = true
	} else if scope != "public" {
		isAuthorized = isCallerAuthorizedForStore(c, h.db, h.cfg, current.StoreID, storeSlug)
	}
	if !isAuthorized {
		if isStorePubliclyBanned(current.Store) {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success": false,
				"code":    "STORE_BANNED",
				"message": "Katalog ini telah dinonaktifkan secara permanen.",
			})
		}
		if isStorePubliclySuspended(current.Store) {
			return c.JSON(fiber.Map{
				"success":      true,
				"is_suspended": true,
				"data":         []PublicProductCardDTO{},
			})
		}
		if !current.IsActive || current.ModerationStatus == "banned" || current.ModerationStatus == "hidden" {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success":     false,
				"is_inactive": true,
				"message":     "Produk tidak tersedia.",
			})
		}
	}

	storeVer := database.GetStoreCacheVersion(c.Context(), current.StoreID)
	recsETag := buildWeakStoreETag("recs2", current.StoreID, storeVer, strconv.FormatUint(uint64(current.ID), 10))
	recsCacheKey := fmt.Sprintf("catavor:store:%d:v%d:recs2:%d", current.StoreID, storeVer, current.ID)

	if !isAuthorized {
		if tryRespondNotModified(c, recsETag, publicMetricsCacheControl) {
			return c.SendStatus(fiber.StatusNotModified)
		}
		if database.IsRedisAvailable() && database.RedisClient != nil {
			if cachedVal, err := database.RedisClient.Get(context.Background(), recsCacheKey).Result(); err == nil && cachedVal != "" {
				var cachedRes fiber.Map
				if err := json.Unmarshal([]byte(cachedVal), &cachedRes); err == nil {
					writePublicCacheHeaders(c, recsETag, publicMetricsCacheControl)
					c.Set("X-Cache", "HIT-REDIS")
					return c.JSON(cachedRes)
				}
			}
		}
	}

	var recs []models.Product
	recQ := applyProductListPreloads(
		h.db.Model(&models.Product{}).Select(productListSelectColumns(false)),
	).Where("store_id = ? AND id != ? AND is_active = ? AND (moderation_status IS NULL OR moderation_status = '' OR moderation_status NOT IN ('banned', 'hidden'))", current.StoreID, current.ID, true)
	orderSQL, orderArgs := buildRecommendationOrderExpr(current)
	recQ.Clauses(clause.OrderBy{
		Expression: gorm.Expr(orderSQL, orderArgs...),
	}).Limit(4).Find(&recs)

	responsePayload := fiber.Map{
		"success": true,
		"data":    toPublicProductCardDTOs(recs),
	}

	if !isAuthorized {
		if database.IsRedisAvailable() && database.RedisClient != nil {
			if bytes, err := json.Marshal(responsePayload); err == nil {
				_ = database.RedisClient.Set(context.Background(), recsCacheKey, string(bytes), 5*time.Minute).Err()
			}
		}
		writePublicCacheHeaders(c, recsETag, publicMetricsCacheControl)
		c.Set("X-Cache", "MISS-REDIS")
	} else {
		writePrivateNoStoreHeaders(c)
	}

	return c.JSON(responsePayload)
}

// ResubmitForReview allows a merchant to submit a product for compliance review after fixing it
func (h *ProductHandler) ResubmitForReview(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	store, ok := c.Locals("store").(*models.Store)
	if !ok || store == nil {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses ditolak.",
		})
	}

	idUint, ok := parsePositiveUintParam(c.Params("id"))
	if !ok {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Produk tidak ditemukan atau bukan milik toko Anda.",
		})
	}
	var product models.Product
	if err := h.db.Where("id = ? AND store_id = ?", idUint, store.ID).First(&product).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Produk tidak ditemukan.",
		})
	}

	if product.ModerationStatus != "needs_fix" && product.ModerationStatus != "hidden" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Item ini tidak dalam status perlu perbaikan kepatuhan.",
		})
	}

	now := time.Now().UTC()
	product.ModerationStatus = "in_review"
	product.IsActive = false
	product.ResubmittedAt = &now
	product.ResubmitCount = product.ResubmitCount + 1

	merchantNotif := models.Notification{
		ID:            fmt.Sprintf("notif_resubmit_ack_%d_%d", product.ID, now.UnixNano()),
		TargetType:    "single_store",
		TargetID:      store.ID,
		TargetName:    store.StoreTitle,
		Title:         "Pengajuan Perbaikan Produk Terkirim",
		Message:       fmt.Sprintf("Perbaikan data produk \"%s\" telah kami terima dan masuk dalam antrean peninjauan oleh tim kepatuhan.", product.Name),
		Type:          "info",
		Category:      "MODERASI",
		ActionEnabled: false,
		ActionType:    "none",
		ActionLabel:   "",
		ActionURL:     "",
		CreatedAt:     now,
		UpdatedAt:     now,
	}

	// ACID Atomic Database Transaction (AGENTS.md Rule 5 & Rule 10)
	txErr := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(&product).Error; err != nil {
			return err
		}

		// Update associated reports to 're_review'
		var itemReports []models.Report
		if err := tx.Where("target_type = 'item' AND (product_id = ? OR fauna_id = ?) AND status IN ('action_taken', 'investigating', 'pending')", product.ID, product.ID).Find(&itemReports).Error; err != nil {
			return err
		}
		for _, r := range itemReports {
			noteUpdate := strings.TrimSpace(r.AdminNotes + fmt.Sprintf("\n[%s WIB] Merchant telah mengajukan peninjauan ulang produk.", services.FormatWIB(now, "02 Jan 2006 15:04")))
			if err := tx.Model(&r).Updates(map[string]interface{}{
				"status":      "re_review",
				"admin_notes": noteUpdate,
				"updated_at":  now,
			}).Error; err != nil {
				return err
			}
		}

		if err := tx.Create(&merchantNotif).Error; err != nil {
			return err
		}
		pid := product.ID
		recordStoreMerchantActivity(tx, c, store, "product.resubmit_review", "catalog", "product", &pid, product.Name,
			fmt.Sprintf("Mengajukan peninjauan ulang kepatuhan untuk produk '%s'.", product.Name),
			map[string]interface{}{
				"resubmit_count": product.ResubmitCount,
			})
		return nil
	})

	if txErr != nil {
		log.Error().Err(txErr).Uint("product_id", product.ID).Msg("product: gagal mengajukan peninjauan ulang dalam DB transaction")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mengajukan peninjauan ulang.",
		})
	}

	InvalidateStoreProductsCache(store.ID)
	InvalidateStoreProfileCache(store.Slug)
	InvalidateReportMetricsCache()

	// 1. Broadcast alert to platform admins (Superadmin only)
	pID, pName, sTitle := product.ID, product.Name, store.StoreTitle
	services.SafeGo("product_resubmit_admin_notif", func() {
		adminMsg := fmt.Sprintf("Merchant \"%s\" telah mengajukan peninjauan ulang untuk produk \"%s\".", sTitle, pName)
		adminNotif := models.Notification{
			ID:            fmt.Sprintf("notif_resubmit_%d_%d", pID, now.UnixNano()),
			TargetType:    "superadmin",
			Title:         "Pengajuan Ulang Perbaikan Produk",
			Message:       adminMsg,
			Type:          "info",
			Category:      "MODERASI",
			ActionEnabled: true,
			ActionType:    "detail",
			ActionLabel:   "Tinjau Produk →",
			ActionURL:     fmt.Sprintf("/superadmin?tab=reports&item_id=%d", pID),
			CreatedAt:     now,
			UpdatedAt:     now,
		}
		if cErr := h.db.Create(&adminNotif).Error; cErr != nil {
			log.Warn().Err(cErr).Uint("product_id", pID).Msg("Failed to create superadmin resubmit notification")
		}
		services.GetNotificationHub().Broadcast(&adminNotif)
	})

	// 2. Broadcast acknowledgement notification to merchant
	services.GetNotificationHub().Broadcast(&merchantNotif)

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Produk berhasil diajukan untuk peninjauan ulang oleh tim kepatuhan.",
		"data":    product,
	})
}

// RestoreArchived memulihkan produk berstatus terarsip (archived_at IS NOT NULL) hingga sisa kuota paket aktif toko.
func (h *ProductHandler) RestoreArchived(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	store, ok := c.Locals("store").(*models.Store)
	if !ok || store == nil {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses ditolak.",
		})
	}

	restoredCount, quota, err := services.RestoreArchivedProducts(h.db, store.ID)
	if err != nil {
		log.Error().Err(err).Uint("store_id", store.ID).Msg("product: gagal memulihkan produk terarsip")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memulihkan produk terarsip.",
		})
	}

	if restoredCount > 0 {
		recordStoreMerchantActivity(h.db, c, store, "product.restore_archived", "catalog", "product", nil,
			fmt.Sprintf("%d item dipulihkan", restoredCount),
			fmt.Sprintf("Memulihkan %d produk terarsip ke etalase aktif.", restoredCount),
			map[string]interface{}{
				"restored_count": restoredCount,
			})
	}

	InvalidateStoreProductsCache(store.ID)
	InvalidateStoreProfileCache(store.Slug)

	msg := fmt.Sprintf("%d produk terarsip berhasil dipulihkan ke etalase.", restoredCount)
	if restoredCount == 0 {
		msg = "Tidak ada produk terarsip yang dapat dipulihkan atau kuota aktif telah penuh."
	}

	return c.JSON(fiber.Map{
		"success":        true,
		"message":        msg,
		"restored_count": restoredCount,
		"quota":          quota,
	})
}
