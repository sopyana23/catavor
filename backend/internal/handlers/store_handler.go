package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/mfa"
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

type StoreHandler struct {
	cfg         *config.Config
	db          *gorm.DB
	storage     storage.StorageService
	dnsResolver services.DomainDNSResolver
}

func NewStoreHandler(db *gorm.DB, args ...interface{}) *StoreHandler {
	h := &StoreHandler{db: db}
	for _, arg := range args {
		switch v := arg.(type) {
		case *config.Config:
			h.cfg = v
		case storage.StorageService:
			h.storage = v
		case services.DomainDNSResolver:
			h.dnsResolver = v
		}
	}
	return h
}

func sanitizeStoreCoverPosition(raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "top", "center", "bottom":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		return "center"
	}
}

type PublicStoreDTO struct {
	ID                      uint           `json:"id"`
	Slug                    string         `json:"slug"`
	StoreTitle              string         `json:"store_title"`
	StoreSlogan             string         `json:"store_slogan"`
	PromoBanner             string         `json:"promo_banner"`
	WhatsappNumber          string         `json:"whatsapp_number"`
	OfficialWebsite         string         `json:"official_website"`
	StoreLogoURL            string         `json:"store_logo_url"`
	StoreCoverURL           string         `json:"store_cover_url"`
	StoreCoverPosition      string         `json:"store_cover_position"`
	StoreTheme              string         `json:"store_theme"`
	ThemeConfig             datatypes.JSON `json:"theme_config,omitempty"`
	AboutTitle              string         `json:"about_title"`
	AboutSlogan             string         `json:"about_slogan"`
	AboutDescription        string         `json:"about_description"`
	AboutCards              datatypes.JSON `json:"about_cards"`
	AboutLocation           string         `json:"about_location"`
	AboutHours              string         `json:"about_hours"`
	ShowHours               bool           `json:"show_hours"`
	AboutDisclaimer         string         `json:"about_disclaimer"`
	SocialLinks             datatypes.JSON `json:"social_links"`
	CustomDomain            *string        `json:"custom_domain,omitempty"`
	CustomDomainStatus      string         `json:"custom_domain_status,omitempty"`
	EnableWADirect          bool           `json:"enable_wa_direct"`
	EnableWARekber          bool           `json:"enable_wa_rekber"`
	Timezone                string         `json:"timezone"`
	MasterCategories        datatypes.JSON `json:"master_categories"`
	MasterClasses           datatypes.JSON `json:"master_classes"`
	MasterHabitats          datatypes.JSON `json:"master_habitats"`
	MasterStatuses          datatypes.JSON `json:"master_statuses"`
	MasterShippingCoverages datatypes.JSON `json:"master_shipping_coverages"`
	Plan                    string         `json:"plan"`
	IsVerified              bool           `json:"is_verified"`
	HasVerifiedBadge        bool           `json:"has_verified_badge"`
	DormancyStatus          string         `json:"dormancy_status"`
	DormancySuspendedAt     *time.Time     `json:"dormancy_suspended_at,omitempty"`
	SuspendedUntil          *time.Time     `json:"suspended_until,omitempty"`
	CreatedAt               time.Time      `json:"created_at"`
}

func resolveStoreVerifiedBadge(db *gorm.DB, store *models.Store) bool {
	if store == nil || !store.HasActiveVerifiedBadge() {
		return false
	}
	if db != nil && db.Migrator().HasTable(&models.SubscriptionPlan{}) {
		var planRec models.SubscriptionPlan
		if err := db.Select("has_verified_badge").Where("LOWER(code) = ?", strings.ToLower(strings.TrimSpace(store.Plan))).First(&planRec).Error; err == nil {
			return planRec.HasVerifiedBadge
		}
	}
	return true
}

func isPublicScopeExplicit(c *fiber.Ctx) bool {
	return strings.EqualFold(strings.TrimSpace(c.Query("scope")), "public")
}

func isPreviewScopeExplicit(c *fiber.Ctx) bool {
	return strings.EqualFold(strings.TrimSpace(c.Query("scope")), "preview")
}

func (h *StoreHandler) isStorePreviewOwner(c *fiber.Ctx, store *models.Store, preExtractedClaims ...*middleware.JWTClaims) bool {
	if store == nil {
		return false
	}
	if cdStoreID, ok := c.Locals("custom_domain_store_id").(uint); ok && cdStoreID > 0 {
		return false
	}
	var claims *middleware.JWTClaims
	if len(preExtractedClaims) > 0 && preExtractedClaims[0] != nil {
		claims = preExtractedClaims[0]
	} else {
		claims = middleware.ExtractVerifiedOptionalClaims(c, h.db, h.cfg)
	}
	if claims == nil {
		return false
	}
	if claims.UserID > 0 && store.UserID > 0 && claims.UserID == store.UserID {
		return true
	}
	if claims.StoreID == store.ID {
		return true
	}
	if store.Slug != "" && strings.EqualFold(claims.StoreSlug, store.Slug) && claims.UserID == 0 {
		return true
	}
	if claims.UserID > 0 && h.db != nil {
		var count int64
		h.db.Model(&models.Store{}).Where("id = ? AND user_id = ?", store.ID, claims.UserID).Count(&count)
		if count > 0 {
			return true
		}
	}
	return false
}

func (h *StoreHandler) isMerchantRequester(c *fiber.Ctx, store *models.Store, preExtractedClaims ...*middleware.JWTClaims) bool {
	if store == nil {
		return false
	}
	if cdStoreID, ok := c.Locals("custom_domain_store_id").(uint); ok && cdStoreID > 0 {
		return false
	}
	if isPublicScopeExplicit(c) {
		return false
	}
	if isPreviewScopeExplicit(c) {
		return h.isStorePreviewOwner(c, store, preExtractedClaims...)
	}
	var claims *middleware.JWTClaims
	if len(preExtractedClaims) > 0 && preExtractedClaims[0] != nil {
		claims = preExtractedClaims[0]
	} else {
		claims = middleware.ExtractVerifiedOptionalClaims(c, h.db, h.cfg)
	}
	if claims == nil {
		return false
	}
	if claims.StoreID == store.ID || strings.EqualFold(claims.StoreSlug, store.Slug) {
		return true
	}
	var count int64
	h.db.Model(&models.Store{}).Where("id = ? AND user_id = ?", store.ID, claims.UserID).Count(&count)
	if count > 0 {
		return true
	}
	var user models.User
	if err := h.db.Select("id, platform_role").First(&user, claims.UserID).Error; err == nil {
		// ARSITEKTUR (N-25): satu sumber kebenaran (lihat models.PlatformStaffRoles).
		if user.IsPlatformStaff() {
			return true
		}
	}
	return false
}

var ReservedSystemSlugs = map[string]bool{
	"catavor":              true,
	"catafor":              true,
	"katavor":              true,
	"katafor":              true,
	"catabor":              true,
	"katabor":              true,
	"admin":                true,
	"platform":             true,
	"system":               true,
	"ops":                  true,
	"api":                  true,
	"sanctum":              true,
	"desktop":              true,
	"mobile":               true,
	"assets":               true,
	"login":                true,
	"register":             true,
	"checkout":             true,
	"dashboard":            true,
	"support":              true,
	"help":                 true,
	"bantuan":              true,
	"terms":                true,
	"privacy":              true,
	"acceptable-use":       true,
	"acceptable_use":       true,
	"syarat-ketentuan":     true,
	"kebijakan-privasi":    true,
	"ketentuan-penggunaan": true,
	"explore":              true,
	"directory":            true,
	"internal":             true,
	"staff":                true,
	"settings":             true,
	"pengaturan":           true,
	"notifications":        true,
	"notifikasi":           true,
	"articles":             true,
	"artikel":              true,
	"subscription":         true,
	"langganan":            true,
	"superadmin":           true,
	"compliance":           true,
	"finance":              true,
	"billing":              true,
	"official":             true,
	"catavor-official":     true,
	"catavor-admin":        true,
	"catavor-store":        true,
	"official-catavor":     true,
}

func IsReservedSlug(slug string) bool {
	clean := strings.ToLower(strings.TrimSpace(slug))
	if clean == "" {
		return true
	}
	if ReservedSystemSlugs[clean] {
		return true
	}

	normalized := slugCompactor.Replace(clean)

	// 1. Varian merek yang muncul utuh di dalam slug (mis. "mycatavor").
	for _, b := range brandVariations {
		if strings.Contains(normalized, b) {
			return true
		}
	}

	// 2. Awalan/akhiran merek pada slug mentah.
	for _, b := range brandVariations {
		if strings.HasPrefix(clean, b) || strings.HasSuffix(clean, b) {
			return true
		}
	}

	// 3. SECURITY (N-21b): huruf vokal yang DIHILANGKAN.
	// cleanSlug mengubah "@" menjadi "-", lalu normalisasi membuang "-",
	// sehingga "c@tavor" menjadi "ctavor" dan lolos dari pemeriksaan di atas
	// (bukan substring merek). Penyerang cukup menyisipkan pemisah di tengah
	// merek untuk mendapat slug yang terbaca seperti merek di URL.
	// Aturan: slug dianggap mirip merek bila ia SUBSEQUENCE merek dengan
	// maksimal 2 karakter hilang. Batas 2 mencegah kata sah seperti
	// "cutover"/"cavort" ikut terblokir.
	for _, b := range brandVariations {
		if isBrandSubsequence(normalized, b) {
			return true
		}
	}

	return false
}

// slugCompactor membuang pemisah dan menyeragamkan leetspeak.
var slugCompactor = strings.NewReplacer(
	"-", "", "_", "", ".", "", " ", "", "/", "",
	"0", "o", "1", "i", "3", "e", "4", "a", "5", "s", "8", "b", "@", "a", "$", "s",
)

// brandVariations adalah ejaan merek platform yang dicadangkan.
var brandVariations = []string{
	"catavor", "catafor", "katavor", "katafor",
	"catabor", "katabor", "cataphor", "kataphor",
	"catavr", "katafr", "catafr", "katavr",
}

// isBrandSubsequence melaporkan apakah candidate adalah subsequence brand
// dengan selisih panjang paling banyak 2 karakter.
func isBrandSubsequence(candidate, brand string) bool {
	if candidate == "" || len(candidate) > len(brand) || len(brand)-len(candidate) > 2 {
		return false
	}
	i := 0
	for j := 0; j < len(brand) && i < len(candidate); j++ {
		if brand[j] == candidate[i] {
			i++
		}
	}
	return i == len(candidate)
}

// SECURITY/LOGIC (N-21): reserved-slug adalah aturan PENAMAAN, bukan syarat lookup.
// Karena itu TIDAK diperiksa di sini — toko yang sudah terlanjur/tetap memakai slug
// mengandung merek platform harus tetap dapat dibaca publik. Penolakan reserved
// tetap ditegakkan di jalur tulis: Register, CreateStore, UpdateStore, dan CheckSlug.
func (h *StoreHandler) ShowStore(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	slug := strings.ToLower(strings.TrimSpace(c.Params("slug")))
	if slug == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Slug toko tidak valid.",
		})
	}

	// Cache is strictly for public visitors (never cache merchant/staff view to prevent unmasked warning status leaking
	// to public cache or masked active status poisoning merchant dashboard).
	//
	// Catatan Asimetri Predikat Cache:
	// - Predikat Baca (!isAuthRequester): Setiap request yang membawa token login dilewati dari pembacaan cache,
	//   sehingga merchant/staf tidak pernah membaca varian masked dari cache publik.
	// - Predikat Tulis (!isMerchant): Hanya merchant pemilik atau staf yang dilarang menulis cache (karena data mereka
	//   mengandung status warning asli). Pembeli yang login menerima DTO masked (active) sehingga aman disimpan ke cache publik.
	claims := middleware.ExtractVerifiedOptionalClaims(c, h.db, h.cfg)
	explicitPublic := isPublicScopeExplicit(c)
	explicitPreview := isPreviewScopeExplicit(c)
	isAuthRequester := claims != nil && claims.UserID > 0 && !explicitPublic

	slugVer := database.GetStoreSlugCacheVersion(c.Context(), slug)
	profileETag := buildWeakSlugETag("profile", slug, slugVer)
	profileCacheKey := fmt.Sprintf("catavor:store:%s:v%d:profile", slug, slugVer)

	if !isAuthRequester && !explicitPreview {
		if tryRespondNotModified(c, profileETag, publicCatalogCacheControl) {
			return c.SendStatus(fiber.StatusNotModified)
		}
		if database.IsRedisAvailable() && database.RedisClient != nil {
			if cachedVal, err := database.RedisClient.Get(context.Background(), profileCacheKey).Result(); err == nil && cachedVal != "" {
				var cachedRes fiber.Map
				if err := json.Unmarshal([]byte(cachedVal), &cachedRes); err == nil {
					writePublicCacheHeaders(c, profileETag, publicCatalogCacheControl)
					c.Set("X-Cache", "HIT")
					return c.JSON(cachedRes)
				}
			}
		}
	} else {
		writePrivateNoStoreHeaders(c)
	}

	// 1. Check if slug is in blacklisted_slugs (Permanently banned / terminated store)
	var blacklisted models.BlacklistedSlug
	if err := h.db.Where("LOWER(slug) = ?", slug).First(&blacklisted).Error; err == nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"code":    "STORE_BANNED",
			"message": "Katalog toko telah dinonaktifkan secara permanen.",
		})
	}

	// 2. Fetch Store from DB
	var store models.Store
	if err := h.db.Preload("Categories", func(db *gorm.DB) *gorm.DB {
		return db.Where("is_active = true").Order("sort_order ASC, id ASC")
	}).Where("LOWER(slug) = ?", slug).First(&store).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Toko tidak ditemukan.",
		})
	}

	// 3. If store is permanently banned or blacklisted, return 404 Not Found
	if store.DormancyStatus == "banned" || store.DormancyStatus == "purged" || store.IsBlacklisted {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"code":    "STORE_BANNED",
			"message": "Katalog toko telah dinonaktifkan secara permanen.",
		})
	}

	if explicitPreview && !h.isStorePreviewOwner(c, &store, claims) {
		writePrivateNoStoreHeaders(c)
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "PREVIEW_FORBIDDEN",
			"message": "Anda tidak memiliki izin membuka pratinjau katalog ini.",
		})
	}

	// 4. If store is temporarily suspended (dormancy_status == 'suspended' or is_suspended == true), return firm suspension metadata for dynamic UI
	if store.DormancyStatus == "suspended" || store.IsSuspended {
		reason := store.SuspensionReason
		if reason == "" || reason == "none" {
			var modReportCount int64
			_ = h.db.Model(&models.Report{}).
				Where("store_id = ? AND action_taken = 'catalog_suspended'", store.ID).
				Count(&modReportCount).Error
			if modReportCount == 0 && store.DormancyStatus == "suspended" {
				reason = "dormancy"
			} else {
				reason = "moderation_violation"
			}
		}
		return c.JSON(fiber.Map{
			"success":      true,
			"is_suspended": true,
			"data": fiber.Map{
				"id":                    store.ID,
				"slug":                  store.Slug,
				"store_title":           store.StoreTitle,
				"store_logo_url":        store.StoreLogoURL,
				"dormancy_status":       "suspended",
				"is_suspended":          true,
				"suspension_reason":     reason,
				"dormancy_suspended_at": store.DormancySuspendedAt,
				"moderation_notes":      reason,
			},
		})
	}

	// Touch store activity only for genuine public catalog views (not preview or warning)
	if !explicitPreview {
		services.TouchStoreActivity(h.db, store.ID)
	}

	isMerchant := h.isMerchantRequester(c, &store, claims)
	publicDormancyStatus := store.DormancyStatus
	if !isMerchant && (publicDormancyStatus == "warning_1" || publicDormancyStatus == "warning_2") {
		publicDormancyStatus = "active"
	}

	var publicCustomDomain *string
	publicCustomDomainStatus := ""
	if isMerchant {
		publicCustomDomain = store.CustomDomain
		publicCustomDomainStatus = store.CustomDomainStatus
	} else if store.CustomDomain != nil && strings.TrimSpace(*store.CustomDomain) != "" && strings.EqualFold(strings.TrimSpace(store.CustomDomainStatus), "active") {
		cleanHost := strings.ToLower(strings.TrimSpace(*store.CustomDomain))
		publicCustomDomain = &cleanHost
		publicCustomDomainStatus = "active"
	}

	_, storeTz := services.ResolveStoreLocation(&store)
	isVerifiedBadge := resolveStoreVerifiedBadge(h.db, &store)

	publicStore := PublicStoreDTO{
		ID:                      store.ID,
		Slug:                    store.Slug,
		StoreTitle:              store.StoreTitle,
		StoreSlogan:             store.StoreSlogan,
		PromoBanner:             store.PromoBanner,
		WhatsappNumber:          store.WhatsappNumber,
		OfficialWebsite:         store.OfficialWebsite,
		StoreLogoURL:            store.StoreLogoURL,
		StoreCoverURL:           store.StoreCoverURL,
		StoreCoverPosition:      sanitizeStoreCoverPosition(store.StoreCoverPosition),
		StoreTheme:              store.StoreTheme,
		ThemeConfig:             store.ThemeConfig,
		AboutTitle:              store.AboutTitle,
		AboutSlogan:             store.AboutSlogan,
		AboutDescription:        store.AboutDescription,
		AboutCards:              store.AboutCards,
		AboutLocation:           store.AboutLocation,
		AboutHours:              store.AboutHours,
		ShowHours:               store.ShowHours,
		AboutDisclaimer:         store.AboutDisclaimer,
		SocialLinks:             store.SocialLinks,
		CustomDomain:            publicCustomDomain,
		CustomDomainStatus:      publicCustomDomainStatus,
		EnableWADirect:          store.EnableWADirect,
		EnableWARekber:          store.EnableWARekber,
		Timezone:                storeTz,
		MasterCategories:        store.MasterCategories,
		MasterClasses:           store.MasterClasses,
		MasterHabitats:          store.MasterHabitats,
		MasterStatuses:          store.MasterStatuses,
		MasterShippingCoverages: store.MasterShippingCoverages,
		Plan:                    store.Plan,
		IsVerified:              isVerifiedBadge,
		HasVerifiedBadge:        isVerifiedBadge,
		DormancyStatus:          publicDormancyStatus,
		DormancySuspendedAt:     store.DormancySuspendedAt,
		SuspendedUntil:          store.SuspendedUntil,
		CreatedAt:               store.CreatedAt,
	}

	responsePayload := fiber.Map{
		"success": true,
		"data":    publicStore,
	}

	if !isMerchant && database.IsRedisAvailable() && database.RedisClient != nil {
		if bytes, err := json.Marshal(responsePayload); err == nil {
			_ = database.RedisClient.Set(context.Background(), profileCacheKey, string(bytes), 10*time.Minute).Err()
		}
	}

	if isAuthRequester || isMerchant {
		writePrivateNoStoreHeaders(c)
		c.Set("X-Cache", "BYPASS")
	} else {
		writePublicCacheHeaders(c, profileETag, publicCatalogCacheControl)
		c.Set("X-Cache", "MISS")
	}
	return c.JSON(responsePayload)
}

func (h *StoreHandler) IndexFauna(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	slug := strings.ToLower(strings.TrimSpace(c.Params("slug")))
	// N-21: reserved-slug hanya aturan penamaan (ditegakkan di jalur tulis), bukan lookup.

	// Check if slug is blacklisted
	var blacklistedFaunaCount int64
	h.db.Model(&models.BlacklistedSlug{}).Where("LOWER(slug) = ?", slug).Count(&blacklistedFaunaCount)
	if blacklistedFaunaCount > 0 {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"code":    "STORE_BANNED",
			"message": "Katalog toko telah dinonaktifkan secara permanen.",
		})
	}

	var store models.Store
	if err := h.db.Select(storeSummarySelectColumns).Where("LOWER(slug) = ?", slug).First(&store).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Toko tidak ditemukan.",
		})
	}

	if store.DormancyStatus == "banned" || store.DormancyStatus == "purged" || store.IsBlacklisted {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"code":    "STORE_BANNED",
			"message": "Katalog toko telah dinonaktifkan secara permanen.",
		})
	}

	if store.DormancyStatus == "suspended" || store.IsSuspended {
		return c.JSON(fiber.Map{
			"success": true,
			"count":   0,
			"data":    []models.Product{},
		})
	}

	if isPreviewScopeExplicit(c) && !h.isStorePreviewOwner(c, &store) {
		writePrivateNoStoreHeaders(c)
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "PREVIEW_FORBIDDEN",
			"message": "Anda tidak memiliki izin membuka pratinjau katalog ini.",
		})
	}

	isMerchantView := !isPreviewScopeExplicit(c) && h.isMerchantRequester(c, &store)

	query := h.db.Model(&models.Product{}).Where("store_id = ?", store.ID)
	if isMerchantView {
		statusFilter := strings.ToLower(strings.TrimSpace(c.Query("status")))
		if statusFilter == "active" {
			query = query.Where("is_active = true AND (moderation_status IS NULL OR moderation_status = 'none' OR moderation_status != 'hidden')")
		} else if statusFilter == "archived" {
			query = query.Where("is_active = false AND (moderation_status IS NULL OR moderation_status = 'none' OR moderation_status != 'hidden')")
		} else if statusFilter == "hidden" || statusFilter == "moderated" {
			query = query.Where("moderation_status = 'hidden'")
		}
	} else {
		query = query.Where("is_active = true AND (moderation_status IS NULL OR moderation_status = 'none' OR moderation_status != 'hidden')")
	}

	search := strings.TrimSpace(c.Query("search"))
	if search != "" {
		escapedSearch := escapeLikePattern(strings.ToLower(search))
		searchPattern := "%" + escapedSearch + "%"
		query = query.Where("(LOWER(name) LIKE ? ESCAPE '\\' OR LOWER(scientific_name) LIKE ? ESCAPE '\\' OR LOWER(description) LIKE ? ESCAPE '\\')", searchPattern, searchPattern, searchPattern)
	}

	productType := strings.TrimSpace(c.Query("product_type"))
	if productType == "" {
		productType = strings.TrimSpace(c.Query("type"))
	}
	if productType != "" && productType != "all" {
		query = query.Where("product_type = ?", productType)
	}

	classFilter := strings.TrimSpace(c.Query("class"))
	if classFilter != "" && classFilter != "all" {
		query = query.Where("class = ?", classFilter)
	}

	habitatFilter := strings.TrimSpace(c.Query("habitat"))
	if habitatFilter != "" && habitatFilter != "all" {
		query = query.Where("LOWER(habitat) LIKE ? ESCAPE '\\'", "%"+escapeLikePattern(strings.ToLower(habitatFilter))+"%")
	}

	statusFilter := strings.TrimSpace(c.Query("status"))
	if statusFilter != "" && statusFilter != "all" {
		query = query.Where("LOWER(conservation_status) LIKE ? ESCAPE '\\'", "%"+escapeLikePattern(strings.ToLower(statusFilter))+"%")
	}

	// Count total records matching criteria
	var totalItems int64
	if err := query.Count(&totalItems).Error; err != nil {
		totalItems = 0
	}

	// Sorting
	sortBy := strings.TrimSpace(c.Query("sort"))
	switch sortBy {
	case "oldest":
		query = query.Order("id asc")
	case "name_asc":
		query = query.Order("name asc")
	case "name_desc":
		query = query.Order("name desc")
	case "price_asc":
		query = query.Order("price asc")
	case "price_desc":
		query = query.Order("price desc")
	default:
		// Default: newest first
		query = query.Order("id desc")
	}

	// Server-Side Pagination
	pageStr := strings.TrimSpace(c.Query("page"))
	limitStr := strings.TrimSpace(c.Query("limit"))
	if limitStr == "" {
		limitStr = strings.TrimSpace(c.Query("per_page"))
	}

	page := 1
	limit := 0

	if pageStr != "" || limitStr != "" {
		if p, err := strconv.Atoi(pageStr); err == nil && p > 0 {
			page = p
		}
		if l, err := strconv.Atoi(limitStr); err == nil && l > 0 {
			limit = l
			if limit > 100 {
				limit = 100
			}
		} else {
			limit = 10 // Default per page when page is requested
		}

		offset := (page - 1) * limit
		query = query.Offset(offset).Limit(limit)
	}

	var faunas []models.Product
	if err := query.Find(&faunas).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memuat katalog toko.",
		})
	}

	totalPages := 0
	if limit > 0 && totalItems > 0 {
		totalPages = int((totalItems + int64(limit) - 1) / int64(limit))
	} else if totalItems > 0 {
		totalPages = 1
	}

	perPageResponse := limit
	if perPageResponse == 0 {
		perPageResponse = int(totalItems)
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data":    faunas,
		"store": fiber.Map{
			"id":             store.ID,
			"slug":           store.Slug,
			"store_title":    store.StoreTitle,
			"store_theme":    store.StoreTheme,
			"store_logo_url": store.StoreLogoURL,
		},
		"pagination": fiber.Map{
			"current_page": page,
			"per_page":     perPageResponse,
			"total_items":  totalItems,
			"total_pages":  totalPages,
			"has_next":     limit > 0 && page < totalPages,
			"has_prev":     page > 1,
		},
	})
}

// IndexProducts returns normalized catalog products with preloaded Category, Images, and Variants.
func (h *StoreHandler) IndexProducts(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	slug := strings.ToLower(strings.TrimSpace(c.Params("slug")))

	statusFilter := strings.ToLower(strings.TrimSpace(c.Query("status")))
	search := strings.TrimSpace(c.Query("search"))
	productType := strings.TrimSpace(c.Query("product_type"))
	if productType == "" {
		productType = strings.TrimSpace(c.Query("type"))
	}
	if search == "" {
		search = strings.TrimSpace(c.Query("q"))
	}
	classFilter := strings.TrimSpace(c.Query("class"))
	if classFilter == "" {
		classFilter = strings.TrimSpace(c.Query("cat"))
	}
	categoryID := strings.TrimSpace(c.Query("category_id"))
	habitatFilter := strings.TrimSpace(c.Query("habitat"))
	if habitatFilter == "" {
		subParam := strings.TrimSpace(c.Query("sub"))
		if !strings.EqualFold(subParam, "share") && !strings.EqualFold(subParam, "qrcode") {
			habitatFilter = subParam
		}
	}
	sortBy := strings.TrimSpace(c.Query("sort"))
	stockFilter := strings.ToLower(strings.TrimSpace(c.Query("stock")))
	pageStr := strings.TrimSpace(c.Query("page"))
	limitStr := strings.TrimSpace(c.Query("limit"))
	if limitStr == "" {
		limitStr = strings.TrimSpace(c.Query("per_page"))
	}
	filterFingerprint := database.HashCachePart(strings.Join([]string{
		pageStr, limitStr, sortBy, search, productType, classFilter, categoryID, statusFilter, habitatFilter, stockFilter,
	}, "\x00"))

	claims := middleware.ExtractVerifiedOptionalClaims(c, h.db, h.cfg)
	explicitPublic := isPublicScopeExplicit(c)
	explicitPreview := isPreviewScopeExplicit(c)
	isAnonPublicFastPath := !explicitPreview && (claims == nil || claims.UserID == 0 || explicitPublic)

	slugVer := database.GetStoreSlugCacheVersion(c.Context(), slug)
	if isAnonPublicFastPath && database.IsRedisAvailable() && database.RedisClient != nil {
		if cachedStoreID, cachedStatus, ok := database.GetCachedSlugMeta(c.Context(), slug, slugVer); ok && cachedStatus == "active" {
			storeVer := database.GetStoreCacheVersion(c.Context(), cachedStoreID)
			productsETag := buildWeakStoreETag("products", cachedStoreID, storeVer, filterFingerprint)
			if tryRespondNotModified(c, productsETag, publicCatalogCacheControl) {
				services.TouchStoreActivity(h.db, cachedStoreID)
				return c.SendStatus(fiber.StatusNotModified)
			}
			cacheKey := fmt.Sprintf("catavor:store:%d:v%d:products:v3:%s:mvfalse", cachedStoreID, storeVer, filterFingerprint)
			if cachedVal, err := database.RedisClient.Get(context.Background(), cacheKey).Result(); err == nil && cachedVal != "" {
				var cachedRes fiber.Map
				if err := json.Unmarshal([]byte(cachedVal), &cachedRes); err == nil {
					services.TouchStoreActivity(h.db, cachedStoreID)
					writePublicCacheHeaders(c, productsETag, publicCatalogCacheControl)
					c.Set("X-Cache", "HIT")
					return c.JSON(cachedRes)
				}
			}
		}
	}

	// N-21: reserved-slug hanya aturan penamaan (ditegakkan di jalur tulis), bukan lookup.
	// Check if slug is blacklisted
	var blacklistedCount int64
	h.db.Model(&models.BlacklistedSlug{}).Where("LOWER(slug) = ?", slug).Count(&blacklistedCount)
	if blacklistedCount > 0 {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"code":    "STORE_BANNED",
			"message": "Katalog toko telah dinonaktifkan secara permanen.",
		})
	}

	var store models.Store
	if err := h.db.Select(storeSummarySelectColumns).Where("LOWER(slug) = ?", slug).First(&store).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Toko tidak ditemukan.",
		})
	}

	if store.DormancyStatus == "banned" || store.DormancyStatus == "purged" || store.IsBlacklisted {
		database.SetCachedSlugMeta(context.Background(), slug, slugVer, store.ID, "banned")
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"code":    "STORE_BANNED",
			"message": "Katalog toko telah dinonaktifkan secara permanen.",
		})
	}

	if store.IsSuspended || store.DormancyStatus == "suspended" {
		database.SetCachedSlugMeta(context.Background(), slug, slugVer, store.ID, "suspended")
		return c.JSON(fiber.Map{
			"success": true,
			"count":   0,
			"data":    []models.Product{},
			"store": fiber.Map{
				"id":             store.ID,
				"slug":           store.Slug,
				"store_title":    store.StoreTitle,
				"store_theme":    store.StoreTheme,
				"store_logo_url": store.StoreLogoURL,
			},
			"pagination": fiber.Map{
				"current_page": 1,
				"per_page":     0,
				"total_items":  0,
				"total_pages":  0,
				"has_next":     false,
				"has_prev":     false,
			},
		})
	}
	database.SetCachedSlugMeta(context.Background(), slug, slugVer, store.ID, "active")

	// Touch store activity on public product catalog query (throttled & only affects active stores before warning stage)
	services.TouchStoreActivity(h.db, store.ID)

	if explicitPreview && !h.isStorePreviewOwner(c, &store) {
		writePrivateNoStoreHeaders(c)
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "PREVIEW_FORBIDDEN",
			"message": "Anda tidak memiliki izin membuka pratinjau katalog ini.",
		})
	}

	isMerchantView := !explicitPreview && h.isMerchantRequester(c, &store)

	// 1. Store-Epoch Versioned Redis Cache Lookup + Weak ETag 304 (O(1) instant invalidation)
	storeVer := database.GetStoreCacheVersion(c.Context(), store.ID)
	cacheKey := fmt.Sprintf("catavor:store:%d:v%d:products:v3:%s:mv%t", store.ID, storeVer, filterFingerprint, isMerchantView)
	productsETag := buildWeakStoreETag("products", store.ID, storeVer, filterFingerprint)

	if !isMerchantView {
		if tryRespondNotModified(c, productsETag, publicCatalogCacheControl) {
			return c.SendStatus(fiber.StatusNotModified)
		}
	} else {
		writePrivateNoStoreHeaders(c)
	}

	if database.IsRedisAvailable() && database.RedisClient != nil {
		if cachedVal, err := database.RedisClient.Get(context.Background(), cacheKey).Result(); err == nil && cachedVal != "" {
			var cachedRes fiber.Map
			if err := json.Unmarshal([]byte(cachedVal), &cachedRes); err == nil {
				if isMerchantView {
					writePrivateNoStoreHeaders(c)
				} else {
					writePublicCacheHeaders(c, productsETag, publicCatalogCacheControl)
				}
				c.Set("X-Cache", "HIT")
				return c.JSON(cachedRes)
			}
		}
	}

	sfResult, sfErr, _ := publicReadSF.Do(cacheKey, func() (any, error) {
		query := h.db.Model(&models.Product{}).
			Where("store_id = ?", store.ID)

		if isMerchantView {
			if statusFilter == "active" {
				query = query.Where("is_active = true AND (moderation_status IS NULL OR moderation_status = 'none' OR moderation_status NOT IN ('hidden', 'banned'))")
			} else if statusFilter == "archived" {
				query = query.Where("is_active = false AND (moderation_status IS NULL OR moderation_status = 'none' OR moderation_status NOT IN ('hidden', 'banned'))")
			} else if statusFilter == "hidden" || statusFilter == "moderated" {
				query = query.Where("moderation_status = 'hidden'")
			} else {
				query = query.Where("moderation_status IS NULL OR moderation_status != 'banned'")
			}
		} else {
			query = query.Where("is_active = true AND (moderation_status IS NULL OR moderation_status = 'none' OR moderation_status NOT IN ('hidden', 'banned'))")
		}

		if search != "" {
			escapedSearch := escapeLikePattern(strings.ToLower(search))
			searchPattern := "%" + escapedSearch + "%"
			// Grup kurung wajib agar OR tidak memecah tenant isolation (store_id) & moderation filter.
			query = query.Where("(LOWER(name) LIKE ? ESCAPE '\\' OR LOWER(scientific_name) LIKE ? ESCAPE '\\' OR LOWER(description) LIKE ? ESCAPE '\\')", searchPattern, searchPattern, searchPattern)
		}

		if productType != "" && productType != "all" {
			query = query.Where("product_type = ?", productType)
		}

		if classFilter != "" && classFilter != "all" {
			query = query.Where("class = ?", classFilter)
		}

		if categoryID != "" {
			if catID, err := strconv.ParseUint(categoryID, 10, 32); err == nil {
				query = query.Where("category_id = ?", uint(catID))
			}
		}

		if habitatFilter != "" && habitatFilter != "all" {
			query = query.Where("LOWER(habitat) LIKE ? ESCAPE '\\'", "%"+escapeLikePattern(strings.ToLower(habitatFilter))+"%")
		}

		if statusFilter != "" && statusFilter != "all" && !isMerchantView {
			query = query.Where("LOWER(conservation_status) LIKE ? ESCAPE '\\'", "%"+escapeLikePattern(strings.ToLower(statusFilter))+"%")
		}

		if stockFilter == "in_stock" {
			query = query.Where(productInStockCondition(h.db))
		} else if stockFilter == "out_of_stock" {
			query = query.Where(productOutOfStockCondition(h.db))
		}

		var totalItems int64
		if err := query.Count(&totalItems).Error; err != nil {
			totalItems = 0
		}

		switch sortBy {
		case "oldest":
			query = query.Order("id asc")
		case "name_asc":
			query = query.Order("name asc")
		case "name_desc":
			query = query.Order("name desc")
		case "price_asc":
			query = query.Order("price asc")
		case "price_desc":
			query = query.Order("price desc")
		case "featured", "unggulan":
			query = query.Order("is_featured desc, popularity_score desc, id desc")
		default:
			query = query.Order("is_featured desc, id desc")
		}

		page := 1
		limit := 0

		if pageStr != "" || limitStr != "" {
			if p, err := strconv.Atoi(pageStr); err == nil && p > 0 {
				page = p
			}
			if l, err := strconv.Atoi(limitStr); err == nil && l > 0 {
				limit = l
				if limit > 100 {
					limit = 100
				}
			} else {
				limit = 10
			}

			offset := (page - 1) * limit
			query = query.Offset(offset).Limit(limit)
		} else {
			// Batas aman respons default tanpa pagination agar katalog raksasa tidak memicu OOM.
			query = query.Limit(500)
		}

		var products []models.Product
		dataQuery := applyProductListPreloads(query.Select(productListSelectColumns(isMerchantView)))
		if err := dataQuery.Find(&products).Error; err != nil {
			return nil, err
		}

		totalPages := 0
		if limit > 0 && totalItems > 0 {
			totalPages = int((totalItems + int64(limit) - 1) / int64(limit))
		} else if totalItems > 0 {
			totalPages = 1
		}

		perPageResponse := limit
		if perPageResponse == 0 {
			perPageResponse = int(totalItems)
		}

		var dataPayload any = products
		if !isMerchantView {
			dataPayload = toPublicProductCardDTOs(products)
		}

		payload := fiber.Map{
			"success": true,
			"data":    dataPayload,
			"store": fiber.Map{
				"id":             store.ID,
				"slug":           store.Slug,
				"store_title":    store.StoreTitle,
				"store_theme":    store.StoreTheme,
				"store_logo_url": store.StoreLogoURL,
			},
			"pagination": fiber.Map{
				"current_page": page,
				"per_page":     perPageResponse,
				"total_items":  totalItems,
				"total_pages":  totalPages,
				"has_next":     limit > 0 && page < totalPages,
				"has_prev":     page > 1,
			},
		}

		// Save into Redis Cache (TTL: 5m — automatically invalidated in O(1) via store epoch bump)
		if database.IsRedisAvailable() && database.RedisClient != nil {
			if bytes, err := json.Marshal(payload); err == nil {
				_ = database.RedisClient.Set(context.Background(), cacheKey, string(bytes), 5*time.Minute).Err()
			}
		}

		return payload, nil
	})
	if sfErr != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memuat katalog produk toko.",
		})
	}

	if isMerchantView {
		writePrivateNoStoreHeaders(c)
	} else {
		writePublicCacheHeaders(c, productsETag, publicCatalogCacheControl)
	}
	c.Set("X-Cache", "MISS")
	return c.JSON(sfResult)
}

// InvalidateStoreProductsCache purges cached product queries, catalog metrics, and quota cache for a specific store.
func InvalidateStoreProductsCache(storeID uint) {
	if storeID == 0 {
		return
	}
	ctx := context.Background()
	database.InvalidateStoreProductsCache(ctx, storeID)
	database.InvalidateStoreQuotaCache(ctx, storeID)
	database.InvalidateFeaturedStoresCache(ctx)
}

// InvalidateStoreProfileCache purges cached profile and about info for a specific store.
func InvalidateStoreProfileCache(slug string) {
	database.InvalidateStoreProfileCache(context.Background(), slug)
}

// CatalogMetrics returns aggregated metrics (total counts, by_type, by_category, by_status, total_value) with Redis Cache-Aside.
func (h *StoreHandler) CatalogMetrics(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	slug := strings.ToLower(strings.TrimSpace(c.Params("slug")))
	// N-21: reserved-slug hanya aturan penamaan (ditegakkan di jalur tulis), bukan lookup.

	var store models.Store
	if err := h.db.Select(storeSummarySelectColumns).Where("LOWER(slug) = ?", slug).First(&store).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Toko tidak ditemukan.",
		})
	}
	if store.DormancyStatus == "banned" || store.DormancyStatus == "purged" || store.IsBlacklisted {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"code":    "STORE_BANNED",
			"message": "Katalog toko telah dinonaktifkan secara permanen.",
		})
	}

	if isPreviewScopeExplicit(c) && !h.isStorePreviewOwner(c, &store) {
		writePrivateNoStoreHeaders(c)
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "PREVIEW_FORBIDDEN",
			"message": "Anda tidak memiliki izin membuka pratinjau katalog ini.",
		})
	}

	isMerchantView := !isPreviewScopeExplicit(c) && h.isMerchantRequester(c, &store)
	if !isMerchantView && (store.IsSuspended || store.DormancyStatus == "suspended") {
		return c.JSON(fiber.Map{
			"success":      true,
			"is_suspended": true,
			"data": fiber.Map{
				"total_items":        int64(0),
				"active_items":       int64(0),
				"archived_items":     int64(0),
				"out_of_stock_items": int64(0),
				"low_stock_items":    int64(0),
				"total_categories":   0,
				"total_value":        float64(0),
				"by_type":            map[string]int64{},
				"by_category":        map[string]int64{},
				"by_subtype":         map[string]int64{},
				"categories_by_type": map[string]map[string]int64{},
				"subtypes_by_type":   map[string]map[string]int64{},
			},
		})
	}
	storeVer := database.GetStoreCacheVersion(c.Context(), store.ID)
	cacheKey := fmt.Sprintf("catavor:store:%d:v%d:catalog_metrics:mv%t", store.ID, storeVer, isMerchantView)
	metricsETag := buildWeakStoreETag("metrics", store.ID, storeVer, fmt.Sprintf("mv%t", isMerchantView))

	if !isMerchantView {
		if tryRespondNotModified(c, metricsETag, publicMetricsCacheControl) {
			return c.SendStatus(fiber.StatusNotModified)
		}
	} else {
		writePrivateNoStoreHeaders(c)
	}

	// 1. Try Redis cache
	if database.IsRedisAvailable() && database.RedisClient != nil {
		if cachedVal, err := database.RedisClient.Get(context.Background(), cacheKey).Result(); err == nil && cachedVal != "" {
			var cachedRes fiber.Map
			if err := json.Unmarshal([]byte(cachedVal), &cachedRes); err == nil {
				if isMerchantView {
					writePrivateNoStoreHeaders(c)
				} else {
					writePublicCacheHeaders(c, metricsETag, publicMetricsCacheControl)
				}
				c.Set("X-Cache", "HIT-REDIS")
				return c.JSON(cachedRes)
			}
		}
	}

	// 2. Query DB aggregations
	type CountResult struct {
		Key   string `gorm:"column:key"`
		Count int64  `gorm:"column:count"`
	}

	newBaseQuery := func() *gorm.DB {
		q := h.db.Model(&models.Product{}).Where("store_id = ?", store.ID)
		if !isMerchantView {
			return q.Where("is_active = true AND (moderation_status IS NULL OR moderation_status = 'none' OR moderation_status NOT IN ('hidden', 'banned'))")
		}
		return q.Where("moderation_status IS NULL OR moderation_status = 'none' OR moderation_status NOT IN ('hidden', 'banned')")
	}

	var totalItems int64
	newBaseQuery().Count(&totalItems)

	var activeItems int64
	var archivedItems int64
	if isMerchantView {
		h.db.Model(&models.Product{}).Where("store_id = ? AND is_active = true AND (moderation_status IS NULL OR moderation_status = 'none' OR moderation_status NOT IN ('hidden', 'banned'))", store.ID).Count(&activeItems)
		h.db.Model(&models.Product{}).Where("store_id = ? AND is_active = false AND (moderation_status IS NULL OR moderation_status = 'none' OR moderation_status NOT IN ('hidden', 'banned'))", store.ID).Count(&archivedItems)
	} else {
		activeItems = totalItems
		archivedItems = 0
	}

	var outOfStockItems int64
	newBaseQuery().
		Where(productOutOfStockCondition(h.db)).
		Count(&outOfStockItems)

	var lowStockItems int64
	newBaseQuery().
		Where(productLowStockCondition(h.db)).
		Count(&lowStockItems)

	// Grouped SQL Facets (by_type, by_category, by_subtype, categories_by_type, subtypes_by_type)
	type FacetResult struct {
		ProductType string `gorm:"column:product_type"`
		ClassName   string `gorm:"column:class_name"`
		HabitatName string `gorm:"column:habitat_name"`
		Count       int64  `gorm:"column:count"`
	}
	var facetRows []FacetResult
	newBaseQuery().
		Select("COALESCE(NULLIF(product_type, ''), 'physical') as product_type, COALESCE(NULLIF(class, ''), '') as class_name, COALESCE(NULLIF(habitat, ''), '') as habitat_name, COUNT(*) as count").
		Group("1, 2, 3").
		Scan(&facetRows)

	byType := make(map[string]int64)
	byCategory := make(map[string]int64)
	bySubtype := make(map[string]int64)
	categoriesByType := make(map[string]map[string]int64)
	subtypesByType := make(map[string]map[string]int64)

	for _, r := range facetRows {
		pt := strings.TrimSpace(r.ProductType)
		if pt == "" {
			pt = "physical"
		}
		byType[pt] += r.Count

		clsLabel := strings.TrimSpace(r.ClassName)
		if clsLabel == "" {
			byCategory["Lainnya"] += r.Count
		} else {
			byCategory[clsLabel] += r.Count
			if categoriesByType[pt] == nil {
				categoriesByType[pt] = make(map[string]int64)
			}
			categoriesByType[pt][clsLabel] += r.Count
		}

		habLabel := strings.TrimSpace(r.HabitatName)
		if habLabel != "" {
			bySubtype[habLabel] += r.Count
			if subtypesByType[pt] == nil {
				subtypesByType[pt] = make(map[string]int64)
			}
			subtypesByType[pt][habLabel] += r.Count
		}
	}

	// Total Value (Sum of price)
	var totalValue float64
	newBaseQuery().Select("COALESCE(SUM(price), 0)").Scan(&totalValue)

	responsePayload := fiber.Map{
		"success": true,
		"data": fiber.Map{
			"total_items":        totalItems,
			"active_items":       activeItems,
			"archived_items":     archivedItems,
			"out_of_stock_items": outOfStockItems,
			"low_stock_items":    lowStockItems,
			"total_categories":   len(byCategory),
			"total_value":        totalValue,
			"by_type":            byType,
			"by_category":        byCategory,
			"by_subtype":         bySubtype,
			"categories_by_type": categoriesByType,
			"subtypes_by_type":   subtypesByType,
		},
		"cached_at": time.Now().Format(time.RFC3339),
	}

	// 3. Save into Redis cache (TTL 15m - invalidated in O(1) via store epoch version bump)
	if database.IsRedisAvailable() && database.RedisClient != nil {
		if bytes, err := json.Marshal(responsePayload); err == nil {
			_ = database.RedisClient.Set(context.Background(), cacheKey, string(bytes), 15*time.Minute).Err()
		}
	}

	if isMerchantView {
		writePrivateNoStoreHeaders(c)
	} else {
		writePublicCacheHeaders(c, metricsETag, publicMetricsCacheControl)
	}
	c.Set("X-Cache", "MISS-REDIS")
	return c.JSON(responsePayload)
}

func (h *StoreHandler) CheckSlug(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	slugParam := c.Params("slug")
	if slugParam == "" {
		slugParam = c.Query("slug")
	}
	slug := cleanSlug(slugParam)
	if len(slug) < 3 {
		return c.JSON(fiber.Map{
			"available": false,
			"message":   "Tautan katalog minimal 3 karakter.",
		})
	}

	if IsReservedSlug(slug) {
		return c.JSON(fiber.Map{
			"available": false,
			"message":   "Tautan ini adalah kata kunci sistem yang dicadangkan.",
		})
	}

	var blacklistedCount int64
	h.db.Model(&models.BlacklistedSlug{}).Where("LOWER(slug) = ?", slug).Count(&blacklistedCount)
	if blacklistedCount > 0 {
		return c.JSON(fiber.Map{
			"available": false,
			"message":   "Tautan ini tidak dapat digunakan.",
		})
	}

	var count int64
	h.db.Model(&models.Store{}).Where("LOWER(slug) = ?", slug).Count(&count)

	return c.JSON(fiber.Map{
		"available": count == 0,
		"slug":      slug,
		"message":   map[bool]string{true: "Tautan tersedia!", false: "Tautan sudah terpakai."}[count == 0],
	})
}

func (h *StoreHandler) FeaturedStores(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}

	// Optional product_type / specialization filter (allowlisted against 7 catalog types)
	pType := strings.ToLower(strings.TrimSpace(c.Query("product_type")))
	pTypeKey := "all"
	if pType != "" && pType != "all" {
		switch pType {
		case "physical", "food", "digital", "service", "plant", "fauna", "property", "automotive":
			pTypeKey = pType
		default:
			return c.JSON(fiber.Map{
				"success": true,
				"data":    []interface{}{},
			})
		}
	}

	limit := 12
	if lStr := strings.TrimSpace(c.Query("limit")); lStr != "" {
		if lVal, err := strconv.Atoi(lStr); err == nil && lVal > 0 {
			limit = lVal
			if limit > 50 {
				limit = 50
			}
		}
	}

	orderClause := "stores.is_featured DESC, stores.view_count DESC, stores.total_actions_count DESC, stores.created_at DESC"
	sortKey := "default"
	sortParam := strings.ToLower(strings.TrimSpace(c.Query("sort")))
	if sortParam == "newest" {
		orderClause = "stores.created_at DESC"
		sortKey = "newest"
	} else if sortParam == "actions" || sortParam == "most_active" {
		orderClause = "stores.total_actions_count DESC, stores.view_count DESC, stores.created_at DESC"
		sortKey = "actions"
	}

	cacheSuffix := fmt.Sprintf("t%s:l%d:s%s", pTypeKey, limit, sortKey)
	if cachedVal, hit := database.GetFeaturedStoresCache(c.Context(), cacheSuffix); hit && cachedVal != "" {
		var cachedResp fiber.Map
		if err := json.Unmarshal([]byte(cachedVal), &cachedResp); err == nil {
			c.Set("Cache-Control", publicCatalogCacheControl)
			c.Set("X-Cache", "HIT-REDIS")
			return c.JSON(cachedResp)
		}
	}

	query := h.db.Where("is_suspended = false AND dormancy_status NOT IN (?) AND is_blacklisted = false AND NOT EXISTS (SELECT 1 FROM blacklisted_slugs bs WHERE LOWER(bs.slug) = LOWER(stores.slug))", []string{"suspended", "banned", "purged"})
	if pTypeKey != "all" {
		query = query.Where("primary_product_type = ?", pTypeKey)
	}

	var stores []models.Store
	if err := query.Order(orderClause).Limit(limit).Find(&stores).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mengambil daftar profil toko.",
		})
	}

	type storeCountRow struct {
		StoreID uint  `gorm:"column:store_id"`
		Cnt     int64 `gorm:"column:cnt"`
	}
	countByStore := make(map[uint]int64, len(stores))
	if len(stores) > 0 {
		storeIDs := make([]uint, 0, len(stores))
		for _, s := range stores {
			storeIDs = append(storeIDs, s.ID)
		}
		var rows []storeCountRow
		_ = h.db.Model(&models.Product{}).
			Select("store_id, COUNT(*) as cnt").
			Where("store_id IN ? AND is_active = true AND (moderation_status IS NULL OR moderation_status = 'none' OR moderation_status NOT IN ('hidden', 'banned'))", storeIDs).
			Group("store_id").
			Scan(&rows).Error
		for _, r := range rows {
			countByStore[r.StoreID] = r.Cnt
		}
	}

	type StoreCard struct {
		ID                 uint    `json:"id"`
		Slug               string  `json:"slug"`
		StoreTitle         string  `json:"store_title"`
		StoreSlogan        string  `json:"store_slogan"`
		StoreLogoURL       string  `json:"store_logo_url"`
		StoreTheme         string  `json:"store_theme"`
		Plan               string  `json:"plan"`
		ItemCount          int64   `json:"item_count"`
		WhatsappNumber     string  `json:"whatsapp_number"`
		ViewCount          int64   `json:"view_count"`
		TotalActionsCount  int64   `json:"total_actions_count"`
		PrimaryProductType string  `json:"primary_product_type"`
		CustomDomain       *string `json:"custom_domain,omitempty"`
		CustomDomainStatus string  `json:"custom_domain_status,omitempty"`
		IsFeatured         bool    `json:"is_featured"`
		IsVerified         bool    `json:"is_verified"`
		HasVerifiedBadge   bool    `json:"has_verified_badge"`
	}

	result := make([]StoreCard, 0, len(stores))
	for _, s := range stores {
		var pubDomain *string
		pubStatus := ""
		if s.CustomDomain != nil && strings.TrimSpace(*s.CustomDomain) != "" && strings.EqualFold(strings.TrimSpace(s.CustomDomainStatus), "active") {
			clean := strings.ToLower(strings.TrimSpace(*s.CustomDomain))
			pubDomain = &clean
			pubStatus = "active"
		}
		verified := resolveStoreVerifiedBadge(h.db, &s)
		result = append(result, StoreCard{
			ID:                 s.ID,
			Slug:               s.Slug,
			StoreTitle:         s.StoreTitle,
			StoreSlogan:        s.StoreSlogan,
			StoreLogoURL:       s.StoreLogoURL,
			StoreTheme:         s.StoreTheme,
			Plan:               s.Plan,
			ItemCount:          countByStore[s.ID],
			WhatsappNumber:     s.WhatsappNumber,
			ViewCount:          s.ViewCount,
			TotalActionsCount:  s.TotalActionsCount,
			PrimaryProductType: s.PrimaryProductType,
			CustomDomain:       pubDomain,
			CustomDomainStatus: pubStatus,
			IsFeatured:         s.IsFeatured,
			IsVerified:         verified,
			HasVerifiedBadge:   verified,
		})
	}

	responsePayload := fiber.Map{
		"success": true,
		"data":    result,
	}
	if bytes, err := json.Marshal(responsePayload); err == nil {
		database.SetFeaturedStoresCache(c.Context(), cacheSuffix, string(bytes), 2*time.Minute)
	}
	c.Set("Cache-Control", publicCatalogCacheControl)
	c.Set("X-Cache", "MISS-REDIS")
	return c.JSON(responsePayload)
}

// GetStoreQR menghasilkan gambar QR Code SVG deterministik murni di server (tanpa layanan pihak ketiga)
// untuk URL publik kanonik milik toko yang aktif.
func (h *StoreHandler) GetStoreQR(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	slug := strings.ToLower(strings.TrimSpace(c.Params("slug")))
	if slug == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Slug katalog tidak valid.",
		})
	}

	var blacklisted models.BlacklistedSlug
	if err := h.db.Where("LOWER(slug) = ?", slug).First(&blacklisted).Error; err == nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"code":    "STORE_BANNED",
			"message": "Katalog toko telah dinonaktifkan secara permanen.",
		})
	}

	var store models.Store
	if err := h.db.Select(storeQRSelectColumns).Where("LOWER(slug) = ?", slug).First(&store).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Toko tidak ditemukan.",
		})
	}

	if store.DormancyStatus == "banned" || store.DormancyStatus == "purged" || store.IsBlacklisted {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"code":    "STORE_BANNED",
			"message": "Katalog toko telah dinonaktifkan secara permanen.",
		})
	}
	if store.IsSuspended || store.DormancyStatus == "suspended" {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "STORE_SUSPENDED",
			"message": "Katalog ini sedang ditangguhkan sementara.",
		})
	}

	verifyRaw := strings.ToLower(strings.TrimSpace(c.Query("verify_domain")))
	verifyDomain := verifyRaw == "1" || verifyRaw == "true"

	targetURL, domainMode, domainReason := h.resolveCanonicalStoreQRTarget(c, &store, verifyDomain)
	if itemStr := strings.TrimSpace(c.Query("item")); itemStr != "" {
		if itemID, err := strconv.ParseUint(itemStr, 10, 64); err == nil && itemID > 0 {
			var cnt int64
			if err := h.db.Model(&models.Product{}).
				Where("id = ? AND store_id = ? AND is_active = true AND (moderation_status IS NULL OR moderation_status = 'none' OR moderation_status NOT IN ('hidden', 'banned'))", itemID, store.ID).
				Count(&cnt).Error; err == nil && cnt > 0 {
				targetURL = fmt.Sprintf("%s?item=%d", strings.TrimRight(targetURL, "/"), itemID)
			}
		}
	}

	svg, err := security.GenerateQRCodeSVG(targetURL, 4)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "URL katalog terlalu panjang untuk dibuatkan QR Code.",
		})
	}

	c.Set("Content-Type", "image/svg+xml; charset=utf-8")
	c.Set("X-Content-Type-Options", "nosniff")
	if verifyDomain {
		c.Set("Cache-Control", "no-store")
	} else {
		c.Set("Cache-Control", "public, max-age=300")
	}
	c.Set("X-QR-Target-URL", targetURL)
	c.Set("X-QR-Domain-Mode", domainMode)
	if domainReason != "" {
		c.Set("X-QR-Domain-Reason", domainReason)
	}
	c.Set("Access-Control-Expose-Headers", "X-QR-Target-URL, X-QR-Domain-Mode, X-QR-Domain-Reason")
	return c.SendString(svg)
}

const storeQRSelectColumns = "id, user_id, slug, store_title, store_theme, store_logo_url, plan, plan_status, grace_period_until, custom_domain, custom_domain_status, custom_domain_verification_token, dormancy_status, is_suspended, is_blacklisted"

func (h *StoreHandler) isStorePlanEligibleForCustomDomain(store *models.Store) bool {
	if store == nil {
		return false
	}
	if strings.EqualFold(strings.TrimSpace(store.PlanStatus), "expired") {
		return false
	}
	if store.GracePeriodUntil != nil && !store.GracePeriodUntil.After(time.Now().UTC()) {
		return false
	}
	if h.db != nil {
		if plan, err := services.GetPlanByCode(h.db, store.Plan); err == nil && plan != nil {
			return plan.HasCustomDomain
		}
	}
	normalized := strings.ToLower(strings.TrimSpace(store.Plan))
	return normalized == "pro_business" || normalized == "business" || normalized == "enterprise"
}

func (h *StoreHandler) resolveCanonicalStoreQRTarget(c *fiber.Ctx, store *models.Store, verifyDomain bool) (targetURL string, domainMode string, domainReason string) {
	origin := resolveSPAOrigin(c, h.cfg, nil)
	if store == nil {
		return origin, "platform_default", ""
	}
	platformFallback := origin + "/" + store.Slug

	if store.CustomDomain == nil || strings.TrimSpace(*store.CustomDomain) == "" {
		return platformFallback, "platform_default", ""
	}

	cleanDomain := strings.ToLower(strings.TrimSpace(*store.CustomDomain))
	status := strings.ToLower(strings.TrimSpace(store.CustomDomainStatus))
	if status == "" || status == "none" {
		return platformFallback, "platform_default", ""
	}
	if status != "active" {
		return platformFallback, "platform_fallback", "Custom domain belum aktif atau masih menunggu verifikasi DNS."
	}

	if !h.isStorePlanEligibleForCustomDomain(store) {
		return platformFallback, "platform_fallback", "Paket Pro Bisnis tidak aktif untuk custom domain; menggunakan tautan Catavor."
	}

	if !verifyDomain {
		return "https://" + cleanDomain, "custom_active", ""
	}

	cnameTarget := "cname.catavor.com"
	edgeIP := ""
	if h.cfg != nil {
		if t := strings.TrimSpace(h.cfg.CustomDomainCNAMETarget); t != "" {
			cnameTarget = t
		}
		edgeIP = strings.TrimSpace(h.cfg.CustomDomainEdgeIP)
	}

	resolver := h.dnsResolver
	if resolver == nil {
		resolver = services.DefaultDomainDNSResolver{Timeout: 3 * time.Second}
	}

	probeCtx, cancel := context.WithTimeout(c.Context(), 3500*time.Millisecond)
	defer cancel()

	dnsRes := services.VerifyCustomDomainDNS(probeCtx, cleanDomain, store.CustomDomainVerificationToken, cnameTarget, edgeIP, resolver)
	connected := dnsRes.RoutingVerified
	if strings.TrimSpace(store.CustomDomainVerificationToken) != "" {
		connected = dnsRes.Verified
	}

	if !connected {
		return platformFallback, "platform_fallback", "Custom domain belum terhubung ke server Catavor; menggunakan tautan cadangan."
	}

	return "https://" + cleanDomain, "custom_verified", ""
}

func validateStrictExternalHTTPURL(raw string) (string, bool) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" || strings.ContainsAny(trimmed, " \t\r\n") {
		return "", false
	}
	clean := security.SanitizeURL(trimmed)
	if clean == "" {
		return "", false
	}
	parsed, err := url.Parse(clean)
	if err != nil {
		return "", false
	}
	scheme := strings.ToLower(strings.TrimSpace(parsed.Scheme))
	if scheme != "http" && scheme != "https" {
		return "", false
	}
	host := strings.ToLower(strings.TrimSpace(parsed.Hostname()))
	if host == "" || !strings.Contains(host, ".") || strings.HasPrefix(host, ".") || strings.HasSuffix(host, ".") || strings.Contains(host, "..") {
		return "", false
	}
	labels := strings.Split(host, ".")
	tld := labels[len(labels)-1]
	if len(tld) < 2 {
		return "", false
	}
	for _, lbl := range labels {
		if lbl == "" {
			return "", false
		}
	}
	return clean, true
}

func (h *StoreHandler) UpdateStore(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	store, ok := c.Locals("store").(*models.Store)
	if !ok || store == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Autentikasi profil katalog diperlukan.",
		})
	}

	var payload map[string]interface{}
	if err := c.BodyParser(&payload); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	var filesToDelete []string

	if val, ok := payload["store_title"].(string); ok {
		store.StoreTitle = security.SanitizePlainText(val, 255)
	}
	if val, ok := payload["store_slogan"].(string); ok {
		store.StoreSlogan = security.SanitizePlainText(val, 500)
	}
	oldBanner := store.PromoBanner
	if val, ok := payload["promo_banner"].(string); ok {
		cleanBanner := security.SanitizeRichText(val, 2000)
		if services.IsInternalStorageReference(cleanBanner) && services.StoreScopedPublicMediaKey(cleanBanner, store.ID, "branding", "products") == "" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "URL media banner toko tidak sah: hanya berkas milik toko Anda sendiri yang diizinkan.",
			})
		}
		if cleanBanner != oldBanner {
			// Zero Orphan Objects: verifikasi ownership SETELAH ExtractStorageKey (anti query-string bypass AUDIT-CRIT-01).
			oldBannerKey := services.StoreScopedPublicMediaKey(oldBanner, store.ID, "branding")
			newBannerKey := services.StoreScopedPublicMediaKey(cleanBanner, store.ID, "branding")
			if oldBannerKey != "" && oldBannerKey != newBannerKey {
				filesToDelete = append(filesToDelete, oldBannerKey)
			}
			store.PromoBanner = cleanBanner
		}
	}
	wa, hasWA := payload["whatsapp_contacts"]
	if !hasWA {
		wa, hasWA = payload["whatsapp_number"]
	}
	if hasWA {
		raw, ok := wa.(string)
		if !ok {
			contacts, valid := wa.([]interface{})
			if !valid {
				return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Format kontak WhatsApp tidak valid."})
			}
			encoded, err := json.Marshal(contacts)
			if err != nil {
				return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Format kontak WhatsApp tidak valid."})
			}
			raw = string(encoded)
		}
		if raw != store.WhatsappNumber {
			normalized, message := security.PrepareWhatsAppContacts(raw)
			if message != "" {
				return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": message})
			}
			store.WhatsappNumber = normalized
		}
	}
	if val, ok := payload["official_website"].(string); ok {
		trimmedSite := strings.TrimSpace(val)
		if trimmedSite == "" {
			store.OfficialWebsite = ""
		} else {
			cleanSite, validSite := validateStrictExternalHTTPURL(trimmedSite)
			if !validSite {
				hasScheme := strings.HasPrefix(strings.ToLower(trimmedSite), "http://") || strings.HasPrefix(strings.ToLower(trimmedSite), "https://")
				errMsg := "URL Website Resmi harus diawali http:// atau https:// (contoh: https://tokokami.com)."
				if hasScheme {
					errMsg = "Format URL Website Resmi tidak valid. Gunakan domain lengkap, contoh: https://tokokami.com."
				}
				return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
					"success": false,
					"field":   "official_website",
					"message": errMsg,
				})
			}
			store.OfficialWebsite = cleanSite
		}
	}
	oldLogo := store.StoreLogoURL
	if val, ok := payload["store_logo_url"].(string); ok {
		cleanLogoURL := security.SanitizeURL(val)
		if cleanLogoURL != "" && services.IsInternalStorageReference(cleanLogoURL) && services.StoreScopedPublicMediaKey(cleanLogoURL, store.ID, "branding", "products") == "" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "URL logo toko tidak sah: hanya berkas milik toko Anda sendiri yang diizinkan.",
			})
		}
		if cleanLogoURL != oldLogo {
			// Zero Orphan Objects: verifikasi ownership SETELAH ExtractStorageKey (anti query-string bypass AUDIT-CRIT-01).
			oldLogoKey := services.StoreScopedPublicMediaKey(oldLogo, store.ID, "branding")
			newLogoKey := services.StoreScopedPublicMediaKey(cleanLogoURL, store.ID, "branding")
			if oldLogoKey != "" && oldLogoKey != newLogoKey {
				filesToDelete = append(filesToDelete, oldLogoKey)
			}
			store.StoreLogoURL = cleanLogoURL
		}
	}
	oldCover := store.StoreCoverURL
	if val, ok := payload["store_cover_url"].(string); ok {
		cleanCoverURL := security.SanitizeURL(val)
		if cleanCoverURL != "" && services.IsInternalStorageReference(cleanCoverURL) && services.StoreScopedPublicMediaKey(cleanCoverURL, store.ID, "branding", "products") == "" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "URL sampul etalase tidak sah: hanya berkas milik toko Anda sendiri yang diizinkan.",
			})
		}
		if cleanCoverURL != oldCover {
			// Zero Orphan Objects: hapus sampul branding lama milik toko sendiri setelah transaksi DB sukses.
			oldCoverKey := services.StoreScopedPublicMediaKey(oldCover, store.ID, "branding")
			newCoverKey := services.StoreScopedPublicMediaKey(cleanCoverURL, store.ID, "branding")
			if oldCoverKey != "" && oldCoverKey != newCoverKey {
				filesToDelete = append(filesToDelete, oldCoverKey)
			}
			store.StoreCoverURL = cleanCoverURL
		}
	}
	if val, ok := payload["store_cover_position"].(string); ok {
		store.StoreCoverPosition = sanitizeStoreCoverPosition(val)
	} else if strings.TrimSpace(store.StoreCoverPosition) == "" {
		store.StoreCoverPosition = "center"
	}
	if val, ok := payload["store_theme"].(string); ok && val != "" {
		cleanTheme := services.SanitizePublicStoreThemeToken(security.SanitizePlainText(val, 50))
		store.StoreTheme = cleanTheme
		if len(store.ThemeConfig) > 0 {
			existingCfg := services.ResolveStoreThemeConfig(cleanTheme, store.ThemeConfig)
			existingCfg.Palette = cleanTheme
			if encoded, err := json.Marshal(existingCfg); err == nil {
				store.ThemeConfig = datatypes.JSON(encoded)
			}
		}
	}
	if rawThemeCfg, ok := payload["theme_config"]; ok {
		if cleanCfg, encodedCfg, valid := services.SanitizeStoreThemeConfigFromAny(rawThemeCfg, store.StoreTheme); valid {
			store.ThemeConfig = encodedCfg
			store.StoreTheme = cleanCfg.Palette
		}
	}
	if val, ok := payload["about_title"].(string); ok {
		store.AboutTitle = security.SanitizePlainText(val, 255)
	}
	if val, ok := payload["about_slogan"].(string); ok {
		store.AboutSlogan = security.SanitizePlainText(val, 500)
	}
	if val, ok := payload["about_description"].(string); ok {
		store.AboutDescription = security.SanitizeRichText(val, 50000)
	}
	if val, ok := payload["about_location"].(string); ok {
		store.AboutLocation = security.SanitizeRichText(val, 10000)
	}
	if val, ok := payload["about_hours"].(string); ok {
		store.AboutHours = security.SanitizePlainText(val, 500)
	}
	if val, ok := payload["show_hours"].(bool); ok {
		store.ShowHours = val
	}
	if val, ok := payload["about_disclaimer"].(string); ok {
		store.AboutDisclaimer = security.SanitizeRichText(val, 10000)
	}
	if val, ok := payload["enable_wa_direct"].(bool); ok {
		store.EnableWADirect = val
	}
	if val, ok := payload["enable_wa_rekber"].(bool); ok {
		store.EnableWARekber = val
	}
	tzChanged := false
	if rawTz, ok := payload["timezone"].(string); ok {
		cleanTz := strings.TrimSpace(rawTz)
		if cleanTz != "" {
			if !services.IsValidIANATimezone(cleanTz) {
				return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
					"success": false,
					"message": "Zona waktu IANA tidak valid. Pilih zona waktu resmi yang didukung (contoh: Asia/Jakarta, Asia/Makassar, Asia/Jayapura, Asia/Tokyo).",
				})
			}
			normTz := services.NormalizeIANATimezone(cleanTz)
			if store.Timezone != normTz {
				store.Timezone = normTz
				tzChanged = true
			}
		}
	}

	// JSON fields
	if cards, ok := payload["about_cards"]; ok {
		b, _ := json.Marshal(cards)
		store.AboutCards = datatypes.JSON([]byte(security.SanitizeSocialLinks(string(b))))
	}
	if links, ok := payload["social_links"]; ok {
		b, _ := json.Marshal(links)
		store.SocialLinks = datatypes.JSON([]byte(security.SanitizeSocialLinks(string(b))))
	}

	oldSlug := store.Slug
	slugChanged := false
	if rawSlug, ok := payload["slug"].(string); ok {
		cleanNewSlug := security.SanitizeSlug(rawSlug)
		if cleanNewSlug != "" && cleanNewSlug != oldSlug {
			if len(cleanNewSlug) < 3 || len(cleanNewSlug) > 50 {
				return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
					"success": false,
					"message": "Link username toko harus memiliki panjang antara 3 hingga 50 karakter.",
				})
			}
			if IsReservedSlug(cleanNewSlug) {
				return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
					"success": false,
					"message": fmt.Sprintf("Link username \"%s\" adalah kata cadangan sistem dan tidak dapat digunakan.", cleanNewSlug),
				})
			}
			var blacklistedCount int64
			h.db.Model(&models.BlacklistedSlug{}).Where("LOWER(slug) = ?", cleanNewSlug).Count(&blacklistedCount)
			if blacklistedCount > 0 {
				return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
					"success": false,
					"message": "Link username toko ini masuk daftar hitam dan tidak dapat digunakan.",
				})
			}
			var existingCount int64
			h.db.Model(&models.Store{}).Where("LOWER(slug) = ? AND id != ?", cleanNewSlug, store.ID).Count(&existingCount)
			if existingCount > 0 {
				return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
					"success": false,
					"message": fmt.Sprintf("Link username toko \"%s\" sudah digunakan oleh toko lain. Silakan pilih username lain.", cleanNewSlug),
				})
			}
			store.Slug = cleanNewSlug
			slugChanged = true
		}
	}

	// Record Activity Log Metadata
	userVal := c.Locals("user")
	var userPtr *models.User
	var userID *uint
	actorName := "Pemilik Toko"
	actorEmail := "owner@catavor.com"
	actorRole := "merchant"
	if u, ok := userVal.(*models.User); ok && u != nil {
		userPtr = u
		userID = &u.ID
		actorName = u.Name
		actorEmail = u.Email
		actorRole = u.PlatformStaffRoleLabel()
	}

	action := "store.profile_update"
	desc := fmt.Sprintf("Pengaturan profil katalog '%s' berhasil diperbarui.", store.StoreTitle)
	if slugChanged {
		action = "store.slug_changed"
		desc = fmt.Sprintf("Pengaturan profil katalog '%s' diperbarui dan link username diubah dari '%s' menjadi '%s'.", store.StoreTitle, oldSlug, store.Slug)
	}

	// ACID Atomic Database Transaction (AGENTS.md Rule 5 & Rule 10)
	txErr := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(store).Error; err != nil {
			return err
		}

		// Refresh store activity timestamp for active stores
		services.TouchStoreActivity(tx, store.ID)

		// Record Activity Log within the same transaction
		services.RecordActivity(services.RecordActivityParams{
			DB:          tx,
			StoreID:     &store.ID,
			UserID:      userID,
			ActorRole:   actorRole,
			ActorName:   actorName,
			ActorEmail:  actorEmail,
			Action:      action,
			Category:    "store",
			EntityType:  "store",
			EntityID:    &store.ID,
			EntityTitle: store.StoreTitle,
			Description: desc,
			IPAddress:   c.IP(),
			UserAgent:   c.Get("User-Agent"),
		})
		return nil
	})

	if txErr != nil {
		log.Error().Err(txErr).Uint("store_id", store.ID).Msg("store: gagal memperbarui profil katalog dalam DB transaction")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memperbarui profil toko.",
		})
	}

	InvalidateStoreProfileCache(store.Slug)
	if slugChanged {
		InvalidateStoreProfileCache(oldSlug)
	}
	InvalidateStoreProductsCache(store.ID)
	database.InvalidateFeaturedStoresCache(context.Background())
	if tzChanged {
		database.InvalidateStoreQuotaCache(context.Background(), store.ID)
		if telemetrySvc := services.GetStoreTelemetryService(); telemetrySvc != nil {
			telemetrySvc.InvalidateStoreTimezone(store.ID)
		}
	}
	if store.CustomDomain != nil && strings.TrimSpace(*store.CustomDomain) != "" {
		database.InvalidateCustomDomainCache(context.Background(), *store.CustomDomain)
	}

	// Multi-Layer Rollback: Berkas fisik lama (lokal maupun R2/S3) DIHAPUS HANYA
	// setelah transaksi basis data berhasil di-commit (AGENTS.md Rule 10).
	if len(filesToDelete) > 0 {
		storeIDCopy := store.ID
		for _, f := range filesToDelete {
			fileToDel := f
			strg := h.storage
			services.SafeGo("store_update_media_delete", func() {
				_, _ = services.HardDeleteStorePublicMedia(fileToDel, storeIDCopy, "branding", strg)
			})
		}
	}

	var refreshedToken string
	if slugChanged && userPtr != nil {
		cfg := h.cfg
		if cfg == nil {
			cfg = config.LoadConfig()
		}
		if tok, rotErr := h.rotateStoreContextSession(c, userPtr, store, cfg); rotErr == nil {
			refreshedToken = tok
		} else {
			log.Warn().Err(rotErr).Uint("store_id", store.ID).Msg("store: gagal merotasi token sesi pasca perubahan slug")
		}
	}

	resp := fiber.Map{
		"success":      true,
		"message":      "Profil toko berhasil diperbarui.",
		"data":         store,
		"new_slug":     store.Slug,
		"old_slug":     oldSlug,
		"slug_changed": slugChanged,
	}
	if refreshedToken != "" {
		resp["authenticated"] = true
	}
	return c.JSON(resp)
}

func extractStoreFromContext(c *fiber.Ctx) (*models.Store, bool) {
	if c == nil {
		return nil, false
	}
	store, ok := c.Locals("store").(*models.Store)
	if !ok || store == nil {
		return nil, false
	}
	return store, true
}

func (h *StoreHandler) AddMasterOption(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	store, ok := extractStoreFromContext(c)
	if !ok {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses ditolak: toko aktif tidak ditemukan.",
		})
	}

	var req struct {
		Field       string `json:"field"`
		Value       string `json:"value"`
		ProductType string `json:"product_type"`
	}
	if err := c.BodyParser(&req); err != nil || req.Value == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Field dan Value wajib diisi.",
		})
	}

	val := security.SanitizePlainText(req.Value, 100)
	if val == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Value tidak boleh kosong.",
		})
	}
	prodType := strings.ToLower(strings.TrimSpace(security.SanitizePlainText(req.ProductType, 50)))
	if prodType != "" && !isValidCatalogProductType(prodType) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Tipe katalog tidak valid.",
		})
	}

	switch req.Field {
	case "class", "master_classes", "category", "master_categories":
		if IsSystemDefaultCategory(h.db, prodType, val) {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": fmt.Sprintf("Kategori '%s' sudah merupakan standar bawaan sistem.", val),
			})
		}
		if prodType != "" {
			store.MasterCategories = appendMasterCategory(h.db, store.MasterCategories, prodType, val)
		}
		store.MasterClasses = appendJSONString(store.MasterClasses, val)
	case "habitat", "master_habitats":
		store.MasterHabitats = appendJSONString(store.MasterHabitats, val)
	case "conservation_status", "master_statuses":
		store.MasterStatuses = appendJSONString(store.MasterStatuses, val)
	case "shipping_coverage", "master_shipping_coverages":
		store.MasterShippingCoverages = appendJSONString(store.MasterShippingCoverages, val)
	default:
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Field master data tidak dikenali.",
		})
	}

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(store).Error; err != nil {
			return err
		}
		recordStoreMerchantActivity(tx, c, store, "master_option.create", "catalog", "master_option", nil, val,
			fmt.Sprintf("Menambahkan opsi master kategori '%s'.", val),
			map[string]interface{}{
				"field":        req.Field,
				"value":        val,
				"product_type": prodType,
			})
		return nil
	}); err != nil {
		log.Error().Err(err).Uint("store_id", store.ID).Msg("store: gagal menyimpan opsi master data")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menyimpan opsi master data.",
		})
	}

	InvalidateStoreProfileCache(store.Slug)
	InvalidateStoreProductsCache(store.ID)

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Opsi master data berhasil ditambahkan.",
		"data":    store,
	})
}

func (h *StoreHandler) RenameMasterOption(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	store, ok := extractStoreFromContext(c)
	if !ok {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses ditolak: toko aktif tidak ditemukan.",
		})
	}

	var req struct {
		Field       string `json:"field"`
		OldValue    string `json:"old_value"`
		NewValue    string `json:"new_value"`
		ProductType string `json:"product_type"`
	}
	if err := c.BodyParser(&req); err != nil || req.OldValue == "" || req.NewValue == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "OldValue dan NewValue wajib diisi.",
		})
	}

	oldVal := security.SanitizePlainText(req.OldValue, 100)
	newVal := security.SanitizePlainText(req.NewValue, 100)
	if oldVal == "" || newVal == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "OldValue dan NewValue tidak boleh kosong.",
		})
	}
	prodType := strings.ToLower(strings.TrimSpace(security.SanitizePlainText(req.ProductType, 50)))
	if prodType != "" && !isValidCatalogProductType(prodType) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Tipe katalog tidak valid.",
		})
	}

	if req.Field == "class" || req.Field == "master_classes" || req.Field == "category" || req.Field == "master_categories" {
		if IsSystemDefaultCategory(h.db, prodType, oldVal) || IsSystemDefaultCategory(h.db, prodType, newVal) {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Kategori standar bawaan sistem tidak dapat diubah atau ditimpa.",
			})
		}
	}

	txErr := h.db.Transaction(func(tx *gorm.DB) error {
		switch req.Field {
		case "class", "master_classes", "category", "master_categories":
			if prodType != "" {
				store.MasterCategories = replaceMasterCategory(tx, store.MasterCategories, prodType, oldVal, newVal)
			}
			store.MasterClasses = replaceJSONString(store.MasterClasses, oldVal, newVal)
			prodUpd := tx.Model(&models.Product{}).Where("store_id = ? AND class = ?", store.ID, oldVal)
			if prodType != "" {
				prodUpd = prodUpd.Where("product_type = ?", prodType)
			}
			if err := prodUpd.Update("class", newVal).Error; err != nil {
				return err
			}
		case "habitat", "master_habitats":
			store.MasterHabitats = replaceJSONString(store.MasterHabitats, oldVal, newVal)
			if err := tx.Model(&models.Product{}).Where("store_id = ? AND habitat = ?", store.ID, oldVal).Update("habitat", newVal).Error; err != nil {
				return err
			}
		case "conservation_status", "master_statuses":
			store.MasterStatuses = replaceJSONString(store.MasterStatuses, oldVal, newVal)
			if err := tx.Model(&models.Product{}).Where("store_id = ? AND conservation_status = ?", store.ID, oldVal).Update("conservation_status", newVal).Error; err != nil {
				return err
			}
		case "shipping_coverage", "master_shipping_coverages":
			store.MasterShippingCoverages = replaceJSONString(store.MasterShippingCoverages, oldVal, newVal)
		default:
			return fiber.NewError(fiber.StatusBadRequest, "Field master data tidak dikenali.")
		}

		if err := tx.Save(store).Error; err != nil {
			return err
		}
		recordStoreMerchantActivity(tx, c, store, "master_option.update", "catalog", "master_option", nil, newVal,
			fmt.Sprintf("Mengubah opsi master '%s' menjadi '%s'.", oldVal, newVal),
			map[string]interface{}{
				"field":        req.Field,
				"before":       oldVal,
				"after":        newVal,
				"product_type": prodType,
			})
		return nil
	})

	if txErr != nil {
		var fiberErr *fiber.Error
		if errors.As(txErr, &fiberErr) {
			return c.Status(fiberErr.Code).JSON(fiber.Map{
				"success": false,
				"message": fiberErr.Message,
			})
		}
		log.Error().Err(txErr).Uint("store_id", store.ID).Msg("store: gagal mengubah nama opsi master data dalam DB transaction")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memperbarui opsi master data.",
		})
	}

	InvalidateStoreProfileCache(store.Slug)
	InvalidateStoreProductsCache(store.ID)

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Opsi master data dan item katalog terkait berhasil diperbarui.",
		"data":    store,
	})
}

func (h *StoreHandler) DeleteMasterOption(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	store, ok := extractStoreFromContext(c)
	if !ok {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses ditolak: toko aktif tidak ditemukan.",
		})
	}

	var req struct {
		Field             string `json:"field"`
		Value             string `json:"value"`
		ReplacementOption string `json:"replacement_option"`
		ProductType       string `json:"product_type"`
	}
	if err := c.BodyParser(&req); err != nil || req.Value == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Value wajib diisi.",
		})
	}

	val := security.SanitizePlainText(req.Value, 100)
	if val == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Value tidak boleh kosong.",
		})
	}
	replacement := security.SanitizePlainText(req.ReplacementOption, 100)
	prodType := strings.ToLower(strings.TrimSpace(security.SanitizePlainText(req.ProductType, 50)))
	if prodType != "" && !isValidCatalogProductType(prodType) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Tipe katalog tidak valid.",
		})
	}

	if (req.Field == "class" || req.Field == "master_classes" || req.Field == "category" || req.Field == "master_categories") && IsSystemDefaultCategory(h.db, prodType, val) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": fmt.Sprintf("Kategori '%s' adalah standar bawaan sistem dan tidak dapat dihapus.", val),
		})
	}

	txErr := h.db.Transaction(func(tx *gorm.DB) error {
		switch req.Field {
		case "class", "master_classes", "category", "master_categories":
			if prodType != "" {
				store.MasterCategories = removeMasterCategory(tx, store.MasterCategories, prodType, val)
			}
			store.MasterClasses = removeJSONString(store.MasterClasses, val)
			if replacement != "" {
				prodUpd := tx.Model(&models.Product{}).Where("store_id = ? AND class = ?", store.ID, val)
				if prodType != "" {
					prodUpd = prodUpd.Where("product_type = ?", prodType)
				}
				if err := prodUpd.Update("class", replacement).Error; err != nil {
					return err
				}
			}
		case "habitat", "master_habitats":
			store.MasterHabitats = removeJSONString(store.MasterHabitats, val)
			if replacement != "" {
				if err := tx.Model(&models.Product{}).Where("store_id = ? AND habitat = ?", store.ID, val).Update("habitat", replacement).Error; err != nil {
					return err
				}
			}
		case "conservation_status", "master_statuses":
			store.MasterStatuses = removeJSONString(store.MasterStatuses, val)
			if replacement != "" {
				if err := tx.Model(&models.Product{}).Where("store_id = ? AND conservation_status = ?", store.ID, val).Update("conservation_status", replacement).Error; err != nil {
					return err
				}
			}
		case "shipping_coverage", "master_shipping_coverages":
			store.MasterShippingCoverages = removeJSONString(store.MasterShippingCoverages, val)
		default:
			return fiber.NewError(fiber.StatusBadRequest, "Field master data tidak dikenali.")
		}

		if err := tx.Save(store).Error; err != nil {
			return err
		}
		recordStoreMerchantActivity(tx, c, store, "master_option.delete", "catalog", "master_option", nil, val,
			fmt.Sprintf("Menghapus opsi master '%s'.", val),
			map[string]interface{}{
				"field":        req.Field,
				"value":        val,
				"replacement":  replacement,
				"product_type": prodType,
			})
		return nil
	})

	if txErr != nil {
		var fiberErr *fiber.Error
		if errors.As(txErr, &fiberErr) {
			return c.Status(fiberErr.Code).JSON(fiber.Map{
				"success": false,
				"message": fiberErr.Message,
			})
		}
		log.Error().Err(txErr).Uint("store_id", store.ID).Msg("store: gagal menghapus opsi master data dalam DB transaction")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menghapus opsi master data.",
		})
	}

	InvalidateStoreProfileCache(store.Slug)
	InvalidateStoreProductsCache(store.ID)

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Opsi master data berhasil dihapus.",
		"data":    store,
	})
}

func (h *StoreHandler) ApplyMasterPreset(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	store, ok := extractStoreFromContext(c)
	if !ok {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses ditolak: toko aktif tidak ditemukan.",
		})
	}

	var req struct {
		Preset string `json:"preset"`
	}
	if err := c.BodyParser(&req); err != nil || req.Preset == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Preset wajib ditentukan.",
		})
	}

	presetType := strings.ToLower(strings.TrimSpace(req.Preset))
	presets := GetMasterPresets(h.db)

	preset, ok := presets[presetType]
	if !ok {
		preset, ok = presets["default"]
		if !ok {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Preset tidak dikenali dan default tidak tersedia.",
			})
		}
	}

	store.MasterClasses = preset.MasterClasses
	store.MasterHabitats = preset.MasterHabitats
	store.MasterStatuses = preset.MasterStatuses
	store.MasterShippingCoverages = preset.MasterShippingCoverages
	if isValidCatalogProductType(presetType) && len(preset.MasterClasses) > 0 {
		var classList []string
		if err := json.Unmarshal(preset.MasterClasses, &classList); err == nil && len(classList) > 0 {
			catMap := make(map[string][]string)
			if len(store.MasterCategories) > 0 {
				_ = json.Unmarshal(store.MasterCategories, &catMap)
			}
			catMap[presetType] = classList
			if b, err := json.Marshal(catMap); err == nil {
				store.MasterCategories = datatypes.JSON(b)
			}
		}
	}

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(store).Error; err != nil {
			return err
		}
		recordStoreMerchantActivity(tx, c, store, "master_option.apply_preset", "catalog", "master_preset", nil, presetType,
			fmt.Sprintf("Menerapkan template master kategori '%s'.", presetType),
			map[string]interface{}{
				"preset": presetType,
			})
		return nil
	}); err != nil {
		log.Error().Err(err).Uint("store_id", store.ID).Msg("store: gagal menerapkan master preset")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menerapkan template master data.",
		})
	}

	InvalidateStoreProfileCache(store.Slug)
	InvalidateStoreProductsCache(store.ID)

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Template Master Data berhasil diterapkan.",
		"data":    store,
	})
}

var DefaultMasterCategories = map[string][]string{
	"physical": {"Pakaian & Fashion", "Aksesoris & Gadget", "Elektronik & Komputer", "Perlengkapan Rumah", "Kerajinan & Kriya", "Koleksi & Hobi", "Lainnya"},
	"food":     {"Makanan Utama (Main Course)", "Dessert & Manisan", "Minuman & Olahan Kopi", "Camilan & Kudapan (Appetizer)", "Bakery, Roti & Pastry", "Makanan Beku (Frozen)", "Paket Hemat & Bundling", "Lainnya"},
	"service":  {"Perawatan & Grooming", "Servis & Reparasi", "Desain Grafis & Kreatif", "Fotografi & Videografi", "Kursus & Pelatihan", "Konsultasi & Jasa Ahli", "Kebersihan & Maintenance", "Transportasi, Towing & Logistik", "Rental & Sewa", "Lainnya"},
	"digital":  {"E-Book & PDF", "Template Dokumen & Notion", "Desain Grafis & UI Kit", "Source Code & Script", "Audio & Musik", "Preset & Filter", "Video & Aset 3D", "Lisensi Software", "Lainnya"},
	"fauna":    {"Ikan Hias", "Reptil & Amfibi", "Burung & Unggas", "Mamalia Kecil", "Kucing & Anjing", "Invertebrata & Serangga", "Lainnya"},
	"property": {"Rumah Tinggal (Landed House)", "Apartemen & Kondominium", "Tanah & Kavling", "Ruko & Komersial", "Villa & Resort", "Gudang & Pabrik", "Kost & Kontrakan", "Lainnya"},
	"plant":      {"Tanaman Hias Daun", "Tanaman Bunga & Anggrek", "Bibit Buah & Pohon", "Kaktus & Sukulen", "Bonsai & Tanaman Seni", "Tanaman Herbal & Rempah", "Aquascape & Tanaman Air", "Lainnya"},
	"automotive": {"Mobil Bekas", "Mobil Baru", "Motor Bekas", "Motor Baru", "Kendaraan Listrik (EV)", "Kendaraan Niaga & Pickup", "Truk, Bus & Alat Berat", "Sepeda & ATV", "Lainnya"},
}

// --- Master Category cache (DB-backed, single source of truth) ---

var (
	masterCategoryMu     sync.RWMutex
	masterCategoryLoaded bool
	masterCategoryCache  map[string][]string // product_type -> []category names
)

// LoadMasterCategoryCache memuat kategori default dari DB ke cache in-memory
// secara idempoten (dilindungi mutex). Bila DB kosong, jatuh ke DefaultMasterCategories.
func LoadMasterCategoryCache(db *gorm.DB) {
	masterCategoryMu.Lock()
	defer masterCategoryMu.Unlock()
	if masterCategoryLoaded {
		return
	}
	masterCategoryCache = make(map[string][]string)
	masterCategoryLoaded = true
	if db == nil {
		return
	}
	var cats []models.MasterCategory
	if err := db.Order("product_type, sort_order").Find(&cats).Error; err != nil {
		log.Warn().Err(err).Msg("gagal memuat master category cache, menggunakan hardcoded fallback")
		return
	}
	if len(cats) == 0 {
		return // DB kosong; fallback ke DefaultMasterCategories
	}
	for _, c := range cats {
		masterCategoryCache[c.ProductType] = append(masterCategoryCache[c.ProductType], c.Name)
	}
	log.Info().Int("total", len(cats)).Msg("master category cache dimuat dari DB")
}

// ReloadMasterCategoryCache memuat ulang cache master kategori dari database.
func ReloadMasterCategoryCache(db *gorm.DB) {
	masterCategoryMu.Lock()
	masterCategoryLoaded = false
	masterCategoryCache = nil
	masterCategoryMu.Unlock()
	LoadMasterCategoryCache(db)
}

// GetMasterCategories mengembalikan salinan aman kategori default per product type.
// Prioritas: cache DB > DefaultMasterCategories (fallback).
func GetMasterCategories(db *gorm.DB) map[string][]string {
	LoadMasterCategoryCache(db)
	masterCategoryMu.RLock()
	defer masterCategoryMu.RUnlock()
	src := DefaultMasterCategories
	if len(masterCategoryCache) > 0 {
		src = masterCategoryCache
	}
	out := make(map[string][]string, len(src))
	for k, v := range src {
		out[k] = append([]string(nil), v...)
	}
	return out
}

// GetMasterCategoriesHandler melayani GET /api/master-categories.
func (h *StoreHandler) GetMasterCategoriesHandler(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	cats := GetMasterCategories(h.db)
	return c.JSON(fiber.Map{
		"categories": cats,
	})
}

// --- Master Preset cache (DB-backed, single source of truth) ---

var (
	masterPresetOnce  sync.Once
	masterPresetCache map[string]models.MasterPreset // product_type -> preset
)

// LoadMasterPresetCache memuat preset data dari DB ke cache in-memory.
// Dipanggil sekali di startup (sync.Once).
func LoadMasterPresetCache(db *gorm.DB) {
	masterPresetOnce.Do(func() {
		masterPresetCache = make(map[string]models.MasterPreset)
		if db == nil {
			return
		}
		var presets []models.MasterPreset
		if err := db.Order("product_type").Find(&presets).Error; err != nil {
			log.Warn().Err(err).Msg("gagal memuat master preset cache")
			return
		}
		for _, p := range presets {
			masterPresetCache[p.ProductType] = p
		}
		log.Info().Int("total", len(presets)).Msg("master preset cache dimuat dari DB")
	})
}

// GetMasterPresets mengembalikan preset data per product type dari cache DB.
func GetMasterPresets(db *gorm.DB) map[string]models.MasterPreset {
	LoadMasterPresetCache(db)
	return masterPresetCache
}

// IsSystemDefaultCategory checks if a category belongs to immutable system default master categories.
func IsSystemDefaultCategory(db *gorm.DB, pType, val string) bool {
	pType = strings.ToLower(strings.TrimSpace(pType))
	val = strings.TrimSpace(val)
	if val == "" {
		return false
	}
	defs := GetMasterCategories(db)
	if pType != "" {
		if names, ok := defs[pType]; ok {
			for _, d := range names {
				if strings.EqualFold(d, val) {
					return true
				}
			}
		}
	} else {
		for _, names := range defs {
			for _, d := range names {
				if strings.EqualFold(d, val) {
					return true
				}
			}
		}
	}
	return false
}

// Helper MasterCategories JSON map functions
func appendMasterCategory(db *gorm.DB, raw datatypes.JSON, pType, val string) datatypes.JSON {
	pType = strings.ToLower(strings.TrimSpace(pType))
	if pType == "" {
		pType = "physical"
	}
	catMap := make(map[string][]string)
	if len(raw) > 0 {
		_ = json.Unmarshal(raw, &catMap)
	}
	if catMap == nil {
		catMap = make(map[string][]string)
	}
	list := catMap[pType]
	if len(list) == 0 {
		if defs := GetMasterCategories(db); len(defs[pType]) > 0 {
			list = append([]string{}, defs[pType]...)
		}
	}
	for _, item := range list {
		if strings.EqualFold(item, val) {
			catMap[pType] = list
			b, _ := json.Marshal(catMap)
			return datatypes.JSON(b)
		}
	}
	list = append(list, val)
	catMap[pType] = list
	b, _ := json.Marshal(catMap)
	return datatypes.JSON(b)
}

func replaceMasterCategory(db *gorm.DB, raw datatypes.JSON, pType, oldVal, newVal string) datatypes.JSON {
	pType = strings.ToLower(strings.TrimSpace(pType))
	if pType == "" {
		pType = "physical"
	}
	catMap := make(map[string][]string)
	if len(raw) > 0 {
		_ = json.Unmarshal(raw, &catMap)
	}
	if catMap == nil {
		catMap = make(map[string][]string)
	}
	list := catMap[pType]
	if len(list) == 0 {
		if defs := GetMasterCategories(db); len(defs[pType]) > 0 {
			list = append([]string{}, defs[pType]...)
		}
	}
	catMap[pType] = replaceUniqueFoldedString(list, oldVal, newVal)
	b, _ := json.Marshal(catMap)
	return datatypes.JSON(b)
}

func replaceUniqueFoldedString(items []string, oldVal, newVal string) []string {
	out := make([]string, 0, len(items))
	seen := make(map[string]bool, len(items))
	for _, item := range items {
		candidate := item
		if strings.EqualFold(item, oldVal) {
			candidate = newVal
		}
		key := strings.ToLower(strings.TrimSpace(candidate))
		if key == "" || seen[key] {
			continue
		}
		seen[key] = true
		out = append(out, candidate)
	}
	return out
}

func removeMasterCategory(db *gorm.DB, raw datatypes.JSON, pType, val string) datatypes.JSON {
	pType = strings.ToLower(strings.TrimSpace(pType))
	if pType == "" {
		pType = "physical"
	}
	catMap := make(map[string][]string)
	if len(raw) > 0 {
		_ = json.Unmarshal(raw, &catMap)
	}
	if catMap == nil {
		catMap = make(map[string][]string)
	}
	list := catMap[pType]
	if len(list) == 0 {
		if defs := GetMasterCategories(db); len(defs[pType]) > 0 {
			list = append([]string{}, defs[pType]...)
		}
	}
	var updated []string
	for _, item := range list {
		if !strings.EqualFold(item, val) {
			updated = append(updated, item)
		}
	}
	catMap[pType] = updated
	b, _ := json.Marshal(catMap)
	return datatypes.JSON(b)
}

// Helper JSON string array functions
func appendJSONString(jsonBytes datatypes.JSON, val string) datatypes.JSON {
	var arr []string
	_ = json.Unmarshal(jsonBytes, &arr)
	for _, item := range arr {
		if strings.EqualFold(item, val) {
			return jsonBytes
		}
	}
	arr = append(arr, val)
	b, _ := json.Marshal(arr)
	return datatypes.JSON(b)
}

func replaceJSONString(jsonBytes datatypes.JSON, oldVal, newVal string) datatypes.JSON {
	var arr []string
	_ = json.Unmarshal(jsonBytes, &arr)
	b, _ := json.Marshal(replaceUniqueFoldedString(arr, oldVal, newVal))
	return datatypes.JSON(b)
}

func removeJSONString(jsonBytes datatypes.JSON, val string) datatypes.JSON {
	var arr []string
	_ = json.Unmarshal(jsonBytes, &arr)
	var newArr []string
	for _, item := range arr {
		if !strings.EqualFold(item, val) {
			newArr = append(newArr, item)
		}
	}
	b, _ := json.Marshal(newArr)
	return datatypes.JSON(b)
}

func buildUserStoreSummaries(db *gorm.DB, userID uint) ([]fiber.Map, []models.Store, error) {
	var stores []models.Store
	if err := db.Where("user_id = ? AND dormancy_status != 'banned' AND is_blacklisted = false", userID).
		Order("id asc").Find(&stores).Error; err != nil {
		return nil, nil, err
	}
	result := make([]fiber.Map, 0, len(stores))
	for _, s := range stores {
		theme := s.StoreTheme
		if theme == "" {
			theme = "navy"
		}
		var itemCount int64
		db.Model(&models.Product{}).
			Where("store_id = ? AND is_active = true AND (moderation_status IS NULL OR moderation_status = 'none' OR moderation_status NOT IN ('hidden', 'banned'))", s.ID).
			Count(&itemCount)
		_, storeTz := services.ResolveStoreLocation(&s)
		result = append(result, fiber.Map{
			"id":                        s.ID,
			"slug":                      s.Slug,
			"store_title":               s.StoreTitle,
			"store_slogan":              s.StoreSlogan,
			"store_theme":               theme,
			"store_logo_url":            s.StoreLogoURL,
			"store_cover_url":           s.StoreCoverURL,
			"store_cover_position":      sanitizeStoreCoverPosition(s.StoreCoverPosition),
			"plan":                      s.Plan,
			"plan_status":               s.PlanStatus,
			"plan_expires_at":           s.PlanExpiresAt,
			"payment_status":            s.PaymentStatus,
			"whatsapp_number":           s.WhatsappNumber,
			"timezone":                  storeTz,
			"item_count":                itemCount,
			"dormancy_status":           s.DormancyStatus,
			"dormancy_suspended_at":     s.DormancySuspendedAt,
			"suspended_until":           s.SuspendedUntil,
			"strike_count":              s.StrikeCount,
			"strike_acknowledged_count": s.StrikeAcknowledgedCount,
			"has_unacknowledged_strike": s.StrikeCount > s.StrikeAcknowledgedCount,
			"last_strike_at":            s.LastStrikeAt,
			"is_suspended":              s.IsSuspended || s.DormancyStatus == "suspended",
			"suspension_reason":         s.SuspensionReason,
			"last_activity_at":          s.LastActivityAt,
			"created_at":                s.CreatedAt,
		})
	}
	return result, stores, nil
}

// buildBannedStoreSummaries returns merchant-safe read-only metadata for permanently banned stores (#3)
// without exposing internal moderation flags (like is_blacklisted) or admin_notes.
func buildBannedStoreSummaries(db *gorm.DB, userID uint) []fiber.Map {
	if db == nil || userID == 0 {
		return []fiber.Map{}
	}
	var banned []models.Store
	if err := db.Where("user_id = ? AND (dormancy_status = 'banned' OR is_blacklisted = true)", userID).
		Order("COALESCE(dormancy_banned_at, updated_at, created_at) DESC").Find(&banned).Error; err != nil || len(banned) == 0 {
		return []fiber.Map{}
	}

	out := make([]fiber.Map, 0, len(banned))
	for _, s := range banned {
		caseNum := ""
		reasonCat := ""
		reasonLabel := "Pelanggaran berat pedoman komunitas platform Catavor"
		officialReason := ""
		if db.Migrator().HasTable(&models.Report{}) {
			var rpt models.Report
			if err := db.Where("store_id = ? AND (status = 'banned' OR action_taken IN ('catalog_banned', 'account_banned'))", s.ID).
				Order("COALESCE(reviewed_at, updated_at, created_at) DESC").First(&rpt).Error; err == nil {
				caseNum = rpt.ReportNumber
				reasonCat = rpt.ReasonCategory
				if strings.TrimSpace(rpt.ReasonLabel) != "" {
					reasonLabel = rpt.ReasonLabel
				}
				officialReason = strings.TrimSpace(rpt.OfficialReason)
			}
		}
		if caseNum == "" && db.Migrator().HasTable(&models.BlacklistedSlug{}) {
			var bl models.BlacklistedSlug
			if err := db.Where("LOWER(slug) = ?", strings.ToLower(strings.TrimSpace(s.Slug))).First(&bl).Error; err == nil {
				caseNum = bl.ReportNumber
				if strings.TrimSpace(bl.Reason) != "" {
					reasonLabel = bl.Reason
				}
			}
		}
		out = append(out, fiber.Map{
			"id":              s.ID,
			"slug":            s.Slug,
			"store_title":     s.StoreTitle,
			"store_logo_url":  s.StoreLogoURL,
			"plan":            s.Plan,
			"plan_status":     s.PlanStatus,
			"plan_expires_at": s.PlanExpiresAt,
			"dormancy_status": "banned",
			"is_banned":       true,
			"banned_at":       s.DormancyBannedAt,
			"case_number":     caseNum,
			"reason_category": reasonCat,
			"reason_label":    reasonLabel,
			"official_reason": officialReason,
			"data_impact":     "Etalase publik dinonaktifkan permanen (404), slug katalog dikunci permanen, dan paket berbayar (bila ada) dihentikan otomatis sesuai Kebijakan Kepatuhan. Data bukti disimpan dalam retensi audit 90 hari.",
			"appeal_email":    "hello@catavor.com",
			"appeal_guidance": "Kirim keberatan resmi dengan menyertakan nomor berkas dan bukti klarifikasi ke hello@catavor.com.",
			"created_at":      s.CreatedAt,
		})
	}
	return out
}

func userHasBannedStore(db *gorm.DB, userID uint) bool {
	if db == nil || userID == 0 {
		return false
	}
	var cnt int64
	_ = db.Model(&models.Store{}).
		Where("user_id = ? AND (dormancy_status = 'banned' OR is_blacklisted = true)", userID).
		Count(&cnt).Error
	return cnt > 0
}

// GetMyStores returns all store catalog profiles owned by the logged-in user
func (h *StoreHandler) GetMyStores(c *fiber.Ctx) error {
	c.Set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
	c.Set("Pragma", "no-cache")
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Autentikasi diperlukan.",
		})
	}
	result, stores, err := buildUserStoreSummaries(h.db, user.ID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mengambil daftar katalog toko.",
		})
	}

	bannedStores := buildBannedStoreSummaries(h.db, user.ID)
	canCreateStore := !user.IsBlacklisted && len(bannedStores) == 0
	blockedReason := ""
	if !canCreateStore {
		blockedReason = "Pembuatan katalog baru diblokir karena akun ini memiliki katalog yang dinonaktifkan secara permanen akibat pelanggaran kepatuhan."
	}

	activeSlug := ""
	if activeStore, ok := c.Locals("store").(*models.Store); ok && activeStore != nil {
		activeSlug = activeStore.Slug
	} else if len(stores) > 0 {
		activeSlug = stores[0].Slug
	}

	return c.JSON(fiber.Map{
		"success":                     true,
		"stores":                      result,
		"data":                        result,
		"banned_stores":               bannedStores,
		"can_create_store":            canCreateStore,
		"create_store_blocked_reason": blockedReason,
		"active_slug":                 activeSlug,
	})
}

type CreateStoreRequest struct {
	StoreTitle           string `json:"store_title"`
	StoreName            string `json:"store_name"`
	StoreSlug            string `json:"store_slug"`
	Slug                 string `json:"slug"`
	StoreSlogan          string `json:"store_slogan"`
	WhatsappNumber       string `json:"whatsapp_number"`
	StoreTheme           string `json:"store_theme"`
	Timezone             string `json:"timezone"`
	RegistrationTimezone string `json:"registration_timezone"`
}

// CreateStore creates a new store profile under the logged-in user
func (h *StoreHandler) CreateStore(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Autentikasi diperlukan.",
		})
	}

	// Enforcement (#2): Owners with any permanently banned catalog (or blacklisted account) are blocked from creating new catalogs.
	if user.IsBlacklisted || userHasBannedStore(h.db, user.ID) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "ACCOUNT_CREATE_STORE_BLOCKED",
			"message": "Pembuatan katalog baru diblokir karena akun ini memiliki riwayat katalog yang dinonaktifkan secara permanen akibat pelanggaran kepatuhan. Hubungi hello@catavor.com untuk keberatan resmi.",
		})
	}

	var req CreateStoreRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	if req.StoreTitle == "" && req.StoreName != "" {
		req.StoreTitle = req.StoreName
	}
	if req.StoreSlug == "" && req.Slug != "" {
		req.StoreSlug = req.Slug
	}

	req.StoreTitle = security.SanitizePlainText(req.StoreTitle, 100)
	req.StoreSlug = security.SanitizeSlug(req.StoreSlug)
	req.StoreSlogan = security.SanitizePlainText(req.StoreSlogan, 255)
	req.WhatsappNumber = strings.TrimSpace(req.WhatsappNumber)
	if req.StoreTheme == "" {
		req.StoreTheme = "navy"
	}

	fieldErrors := fiber.Map{}
	trimmedTitle := strings.TrimSpace(req.StoreTitle)
	if trimmedTitle == "" {
		fieldErrors["store_name"] = "Nama katalog / usaha wajib diisi."
	} else if utf8.RuneCountInString(trimmedTitle) < 3 {
		fieldErrors["store_name"] = "Nama katalog / usaha minimal 3 karakter."
	}

	if req.StoreSlug == "" {
		fieldErrors["store_slug"] = "Link username katalog wajib diisi."
	} else if len(req.StoreSlug) < 3 {
		fieldErrors["store_slug"] = "Link username minimal 3 karakter huruf atau angka."
	}

	normalizedWA, waErr := security.ValidateWhatsAppNumber(req.WhatsappNumber)
	if waErr != "" {
		fieldErrors["whatsapp_number"] = waErr
	} else {
		req.WhatsappNumber = normalizedWA
	}

	if len(fieldErrors) > 0 {
		msg := "Nama profil katalog, link username (slug), dan nomor WhatsApp bisnis wajib diisi."
		if trimmedTitle != "" || req.StoreSlug != "" || normalizedWA != "" {
			if nameErr, ok := fieldErrors["store_name"].(string); ok && nameErr != "" {
				msg = nameErr
			} else if slugErr, ok := fieldErrors["store_slug"].(string); ok && slugErr != "" {
				msg = slugErr
			} else if wErr, ok := fieldErrors["whatsapp_number"].(string); ok && wErr != "" {
				msg = wErr
			}
		}
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success":      false,
			"message":      msg,
			"field_errors": fieldErrors,
		})
	}

	if IsReservedSlug(req.StoreSlug) {
		msg := fmt.Sprintf("Link username / slug '%s' adalah nama merek sistem Catavor yang dilindungi atau kata kunci yang dicadangkan.", req.StoreSlug)
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success":      false,
			"message":      msg,
			"field_errors": fiber.Map{"store_slug": msg},
		})
	}

	// Check if slug is blacklisted
	var blacklistedCreateCount int64
	h.db.Model(&models.BlacklistedSlug{}).Where("LOWER(slug) = ?", req.StoreSlug).Count(&blacklistedCreateCount)
	if blacklistedCreateCount > 0 {
		msg := "Pendaftaran ditolak: Nama pengguna / slug toko ini telah dinonaktifkan secara permanen oleh platform dan tidak dapat digunakan kembali."
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success":      false,
			"message":      msg,
			"field_errors": fiber.Map{"store_slug": msg},
		})
	}

	// Check slug uniqueness
	var count int64
	h.db.Model(&models.Store{}).Where("LOWER(slug) = ?", req.StoreSlug).Count(&count)
	if count > 0 {
		msg := "Link username toko sudah terpakai. Silakan pilih nama lain."
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success":      false,
			"message":      msg,
			"field_errors": fiber.Map{"store_slug": msg},
		})
	}

	// Master data defaults from canonical system taxonomy (DB-backed)
	bDefCats, _ := json.Marshal(GetMasterCategories(h.db))
	defaultMasterCategories := datatypes.JSON(bDefCats)

	rawTz := strings.TrimSpace(req.Timezone)
	if rawTz == "" {
		rawTz = req.RegistrationTimezone
	}
	storeTz := services.NormalizeIANATimezone(rawTz)

	newStore := models.Store{
		UserID:               user.ID,
		Slug:                 req.StoreSlug,
		StoreTitle:           req.StoreTitle,
		StoreSlogan:          req.StoreSlogan,
		WhatsappNumber:       req.WhatsappNumber,
		StoreTheme:           req.StoreTheme,
		Plan:                 "free",
		PlanStatus:           "active",
		PaymentStatus:        "free_active",
		EnableWADirect:       true,
		EnableWARekber:       true,
		Timezone:             storeTz,
		RegistrationTimezone: storeTz,
		MasterCategories:     defaultMasterCategories,
	}

	txErr := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&newStore).Error; err != nil {
			return err
		}
		services.RecordActivity(services.RecordActivityParams{
			DB:          tx,
			StoreID:     &newStore.ID,
			UserID:      &user.ID,
			ActorRole:   "merchant",
			ActorName:   user.Name,
			ActorEmail:  user.Email,
			Action:      "store.create",
			Category:    "store",
			EntityType:  "store",
			EntityID:    &newStore.ID,
			EntityTitle: newStore.StoreTitle,
			Description: fmt.Sprintf("Membuat profil katalog baru '%s' (%s).", newStore.StoreTitle, newStore.Slug),
			Changes: map[string]interface{}{
				"slug":        newStore.Slug,
				"store_title": newStore.StoreTitle,
				"plan":        newStore.Plan,
			},
			IPAddress: c.IP(),
			UserAgent: c.Get("User-Agent"),
		})
		return nil
	})
	if txErr != nil {
		lowerErr := strings.ToLower(txErr.Error())
		if strings.Contains(lowerErr, "unique") || strings.Contains(lowerErr, "duplicate") {
			msg := "Link username toko sudah terpakai. Silakan pilih nama lain."
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success":      false,
				"message":      msg,
				"field_errors": fiber.Map{"store_slug": msg},
			})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal membuat profil katalog baru.",
		})
	}

	cfg := h.cfg
	if cfg == nil {
		cfg = config.LoadConfig()
	}
	_, rotErr := h.rotateStoreContextSession(c, user, &newStore, cfg)
	if rotErr != nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Profil katalog baru berhasil dibuat, namun gagal memperbarui sesi aktif.",
		})
	}

	storeSummaries, allActiveStores, _ := buildUserStoreSummaries(h.db, user.ID)

	// Transactional welcome email for additional catalog creation (#17)
	if strings.TrimSpace(user.Email) != "" && len(allActiveStores) > 1 {
		maxItems := 15
		planName := "Gratis Terbatas"
		if planRec, err := services.GetPlanByCode(h.db, newStore.Plan); err == nil && planRec != nil {
			maxItems = planRec.MaxItems
			if strings.TrimSpace(planRec.Name) != "" {
				planName = planRec.Name
			}
		}
		subj, bodyHTML := services.BuildAdditionalStoreWelcomeEmail(user.Name, newStore.StoreTitle, newStore.Slug, planName, maxItems)
		_, _ = services.EnqueueEmail(user.Email, user.Name, "Catavor Selamat Datang", subj, bodyHTML, "additional_store_welcome", fmt.Sprintf("store_%d", newStore.ID))
	}

	activeStoreSummary := fiber.Map{
		"id":                   newStore.ID,
		"slug":                 newStore.Slug,
		"store_title":          newStore.StoreTitle,
		"store_slogan":         newStore.StoreSlogan,
		"store_theme":          newStore.StoreTheme,
		"store_logo_url":       newStore.StoreLogoURL,
		"store_cover_url":      newStore.StoreCoverURL,
		"store_cover_position": sanitizeStoreCoverPosition(newStore.StoreCoverPosition),
		"plan":                 newStore.Plan,
		"payment_status":       newStore.PaymentStatus,
		"whatsapp_number":      newStore.WhatsappNumber,
	}

	return c.JSON(fiber.Map{
		"success":       true,
		"authenticated": true,
		"message":       "Profil katalog baru berhasil dibuat!",
		"user":          buildSwitchUserPayload(h.db, user, &newStore),
		"stores":        storeSummaries,
		"data":          storeSummaries,
		"store":         activeStoreSummary,
		"active_store":  activeStoreSummary,
	})
}

type SwitchStoreRequest struct {
	Slug       string `json:"slug"`
	StoreSlug  string `json:"store_slug"`
	TargetSlug string `json:"target_slug"`
}

// SwitchStore issues a fresh token with claims pinned to target store
func (h *StoreHandler) SwitchStore(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Autentikasi diperlukan.",
		})
	}

	var req SwitchStoreRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	targetSlug := strings.ToLower(strings.TrimSpace(req.TargetSlug))
	if targetSlug == "" {
		targetSlug = strings.ToLower(strings.TrimSpace(req.Slug))
	}
	if targetSlug == "" {
		targetSlug = strings.ToLower(strings.TrimSpace(req.StoreSlug))
	}
	if targetSlug == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Slug toko tujuan wajib diisi.",
		})
	}

	var targetStore models.Store
	if err := h.db.Where("LOWER(slug) = ? AND user_id = ?", targetSlug, user.ID).First(&targetStore).Error; err != nil {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Anda tidak memiliki akses ke profil katalog ini.",
		})
	}

	if targetStore.DormancyStatus == "banned" || targetStore.IsBlacklisted {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Profil katalog ini telah dinonaktifkan secara permanen oleh platform.",
		})
	}

	claims, _ := c.Locals("claims").(*middleware.JWTClaims)
	if claims != nil && claims.IsAbsoluteExpired() {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"code":    "SESSION_ABSOLUTE_EXPIRED",
			"message": "Sesi telah mencapai batas maksimum (7 hari). Silakan login kembali.",
		})
	}

	cfg := h.cfg
	if cfg == nil {
		cfg = config.LoadConfig()
	}
	_, err := h.rotateStoreContextSession(c, user, &targetStore, cfg)
	if err != nil {
		if errors.Is(err, services.ErrSessionNotFound) {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"success": false,
				"code":    "SESSION_REVOKED",
				"message": "Sesi login telah dicabut. Silakan masuk kembali.",
			})
		}
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menyimpan peralihan sesi katalog.",
		})
	}

	services.TouchStoreActivity(h.db, targetStore.ID)
	theme := targetStore.StoreTheme
	if theme == "" {
		theme = "navy"
	}

	storeSummaries, _, _ := buildUserStoreSummaries(h.db, user.ID)
	bannedStores := buildBannedStoreSummaries(h.db, user.ID)

	return c.JSON(fiber.Map{
		"success":          true,
		"authenticated":    true,
		"message":          "Berhasil beralih profil katalog.",
		"user":             buildSwitchUserPayload(h.db, user, &targetStore),
		"stores":           storeSummaries,
		"data":             storeSummaries,
		"banned_stores":    bannedStores,
		"can_create_store": !user.IsBlacklisted && len(bannedStores) == 0,
		"active_store": fiber.Map{
			"id":                   targetStore.ID,
			"slug":                 targetStore.Slug,
			"store_title":          targetStore.StoreTitle,
			"store_slogan":         targetStore.StoreSlogan,
			"store_theme":          theme,
			"store_logo_url":       targetStore.StoreLogoURL,
			"store_cover_url":      targetStore.StoreCoverURL,
			"store_cover_position": sanitizeStoreCoverPosition(targetStore.StoreCoverPosition),
			"plan":                 targetStore.Plan,
			"payment_status":       targetStore.PaymentStatus,
			"whatsapp_number":      targetStore.WhatsappNumber,
		},
	})
}

type DeleteStoreRequest struct {
	ConfirmSlug       string `json:"confirm_slug"`
	Slug              string `json:"slug,omitempty"`
	Password          string `json:"password"`
	MFACode           string `json:"mfa_code,omitempty"`
	Code              string `json:"code,omitempty"`
	FactorType        string `json:"factor_type,omitempty"`
	GoogleReauthToken string `json:"google_reauth_token,omitempty"`
}

// DeleteStore handles single store deletion with safe multi-tenant storage cleanup
func (h *StoreHandler) DeleteStore(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	// ROBUSTNESS: rute ini selalu berada di belakang middleware auth, tetapi
	// type-assert tanpa guard membuat handler panic (bukan 401) bila Locals
	// kosong — mis. salah pasang rute atau urutan middleware berubah.
	actorVal := c.Locals("user")
	user, ok := actorVal.(*models.User)
	if !ok || user == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Sesi tidak valid. Silakan masuk kembali.",
		})
	}
	if sseAuth, _ := c.Locals("sse_ticket_auth").(bool); sseAuth {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"code":    "SSE_TICKET_SCOPE_VIOLATION",
			"message": "Tiket stream notifikasi tidak dapat digunakan untuk penghapusan katalog.",
		})
	}
	storeIDStr := c.Params("id")
	storeID, err := strconv.ParseUint(storeIDStr, 10, 32)
	if err != nil || storeID == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "ID katalog tidak valid.",
		})
	}

	var store models.Store
	if err := h.db.First(&store, uint(storeID)).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Profil katalog tidak ditemukan.",
		})
	}

	// Authorization Check: Must be the owner or platform superadmin
	isSuperadmin := user.IsSuperadmin()
	if store.UserID != user.ID && !isSuperadmin {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Anda tidak memiliki wewenang untuk menghapus profil katalog ini.",
		})
	}

	var req DeleteStoreRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data konfirmasi tidak valid.",
		})
	}

	// 1. Validate slug confirmation (support confirm_slug with fallback to slug)
	cleanSlug := strings.ToLower(strings.TrimSpace(req.ConfirmSlug))
	if cleanSlug == "" {
		cleanSlug = strings.ToLower(strings.TrimSpace(req.Slug))
	}
	if cleanSlug != strings.ToLower(strings.TrimSpace(store.Slug)) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": fmt.Sprintf("Konfirmasi tautan tidak cocok. Silakan ketik '%s' untuk mengonfirmasi.", store.Slug),
		})
	}

	// 2. Validate password for users with custom password (guarded by account brute-force lockout)
	if user.HasCustomPassword && user.Password != "" {
		lockIdent := strings.ToLower(strings.TrimSpace(user.Email))
		if locked, retryRem := database.IsAccountLoginLocked(lockIdent); locked {
			return c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
				"success": false,
				"code":    "ACCOUNT_LOCKED",
				"message": fmt.Sprintf("Terlalu banyak percobaan kata sandi salah. Silakan tunggu %d detik sebelum mencoba kembali.", int(retryRem.Seconds())+1),
			})
		}
		if req.Password == "" || !user.CheckPassword(req.Password) {
			if req.Password != "" {
				database.RecordLoginFailure(lockIdent)
			}
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Kata sandi akun yang Anda masukkan salah.",
			})
		}
		database.ResetLoginFailures(lockIdent)
	}

	// 3. Multi-Tenant Storage & Database Purge Transaction (AGENTS.md Rule 4)
	cfg := h.cfg
	if cfg == nil {
		cfg = config.LoadConfig()
	}

	// 2a. Enforce explicit Google step-up re-authentication for OAuth accounts without password & non-MFA
	now := time.Now().UTC()
	isPureSSO := !user.HasCustomPassword || user.Password == ""
	requiresMFA := mfa.RequiresMFAWithDB(h.db, user, cfg != nil && cfg.MFAEnabled)
	if isPureSSO && !requiresMFA {
		claims, _ := c.Locals("claims").(*middleware.JWTClaims)
		sessionFresh := claims != nil && !claims.GetAuthTime().IsZero() && now.Sub(claims.GetAuthTime()) <= mfa.FreshReauthMaxAge
		if !PeekGoogleReauthToken(cfg, user, req.GoogleReauthToken) {
			msg := "Akun Google SSO memerlukan verifikasi ulang dengan Google sebelum menghapus profil katalog secara permanen."
			if !sessionFresh {
				msg = "Sesi autentikasi Google telah melewati batas 10 menit. Silakan verifikasi ulang dengan Google terlebih dahulu."
			}
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"success":                false,
				"code":                   "REAUTH_REQUIRED",
				"requires_google_reauth": true,
				"message":                msg,
			})
		}
	}

	// 2b. Enforce MFA step-up when MFA is active or mandatory on the account
	if mfa.RequiresMFAWithDB(h.db, user, cfg != nil && cfg.MFAEnabled) {
		if !user.TwoFactorEnabled {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"code":    "MFA_SETUP_REQUIRED",
				"message": "Wajib mengaktifkan MFA sebelum menghapus profil katalog.",
			})
		}
		mfaCode := strings.TrimSpace(req.MFACode)
		if mfaCode == "" {
			mfaCode = strings.TrimSpace(req.Code)
		}
		if mfaCode == "" {
			return c.Status(fiber.StatusPreconditionRequired).JSON(fiber.Map{
				"success": false,
				"code":    "MFA_STEP_UP_REQUIRED",
				"message": "Masukkan kode 6 digit authenticator atau kode cadangan untuk mengonfirmasi penghapusan profil katalog.",
			})
		}
		_, stepErr := mfa.VerifyStepUpAndMutate(
			h.db,
			cfg.MFAEncryptionKey,
			user.ID,
			mfaCode,
			req.FactorType,
			fmt.Sprintf("delstore-%d-%d", user.ID, store.ID),
			now,
			func(tx *gorm.DB, lockedUser *models.User, usedFactor string) error {
				return nil
			},
		)
		if stepErr != nil {
			switch {
			case errors.Is(stepErr, mfa.ErrFactorLocked):
				return c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
					"success": false,
					"code":    "MFA_LOCKED",
					"message": "Terlalu banyak kode salah. Faktor kedua sementara dikunci.",
				})
			case errors.Is(stepErr, mfa.ErrReplay):
				return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
					"success": false,
					"code":    "MFA_CODE_REUSED",
					"message": "Kode faktor kedua sudah pernah digunakan. Tunggu kode berikutnya.",
				})
			default:
				return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
					"success": false,
					"code":    "MFA_CODE_INVALID",
					"message": "Kode verifikasi faktor kedua salah.",
				})
			}
		}
	}

	if isPureSSO && !requiresMFA {
		if !ConsumeGoogleReauthToken(cfg, user, req.GoogleReauthToken) {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"success":                false,
				"code":                   "REAUTH_REQUIRED",
				"requires_google_reauth": true,
				"message":                "Token verifikasi ulang Google tidak valid atau sudah digunakan. Silakan verifikasi ulang dengan Google.",
			})
		}
	}

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		var locked models.Store
		q := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("id = ? AND slug = ?", store.ID, store.Slug)
		if !isSuperadmin {
			q = q.Where("user_id = ?", user.ID)
		}
		if err := q.First(&locked).Error; err != nil {
			return err
		}
		if err := services.RecordActivityErr(services.RecordActivityParams{
			DB:          tx,
			StoreID:     &locked.ID,
			UserID:      &user.ID,
			ActorRole:   user.PlatformStaffRoleLabel(),
			ActorName:   user.Name,
			ActorEmail:  user.Email,
			Action:      "store.delete",
			Category:    "store",
			EntityType:  "store",
			EntityID:    &locked.ID,
			EntityTitle: locked.StoreTitle,
			Description: fmt.Sprintf("Menghapus permanen profil katalog '%s' (%s).", locked.StoreTitle, locked.Slug),
			Changes: map[string]interface{}{
				"store_id":    locked.ID,
				"slug":        locked.Slug,
				"store_title": locked.StoreTitle,
				"plan":        locked.Plan,
			},
			IPAddress: c.IP(),
			UserAgent: c.Get("User-Agent"),
		}); err != nil {
			return err
		}
		return services.DeleteStoreRecords(tx, locked.ID)
	}); err != nil {
		log.Error().Err(err).Uint("store_id", store.ID).Msg("Catalog deletion rolled back")
		return c.Status(500).JSON(fiber.Map{"success": false, "message": "Gagal menghapus data katalog."})
	}
	if err := services.RemoveStoreMedia(c.Context(), h.db, h.storage, cfg, store.ID); err != nil {
		log.Error().Err(err).Uint("store_id", store.ID).Msg("Catalog media cleanup incomplete")
	}
	InvalidateStoreProfileCache(store.Slug)
	InvalidateStoreProductsCache(store.ID)
	if store.CustomDomain != nil && strings.TrimSpace(*store.CustomDomain) != "" {
		database.InvalidateCustomDomainCache(context.Background(), *store.CustomDomain)
	}
	// Fetch remaining active stores of user as sanitized summary DTOs
	remainingSummaries, remainingStores, _ := buildUserStoreSummaries(h.db, user.ID)

	claims, _ := c.Locals("claims").(*middleware.JWTClaims)
	deletedWasActive := claims == nil || claims.StoreID == 0 || claims.StoreID == store.ID || strings.EqualFold(claims.StoreSlug, store.Slug)

	var nextToken string
	var nextStore *models.Store
	var nextStoreSummary interface{}
	if len(remainingSummaries) > 0 {
		nextStoreSummary = remainingSummaries[0]
	}
	if !deletedWasActive && claims != nil {
		for i := range remainingStores {
			if (claims.StoreID != 0 && remainingStores[i].ID == claims.StoreID) ||
				(claims.StoreSlug != "" && strings.EqualFold(remainingStores[i].Slug, claims.StoreSlug)) {
				nextStore = &remainingStores[i]
				break
			}
		}
	}
	var rotErr error
	nextToken, rotErr = h.rotateStoreContextSession(c, user, nextStore, cfg)
	if rotErr != nil {
		log.Warn().Err(rotErr).Uint("store_id", store.ID).Msg("store: gagal merotasi sesi pasca-penghapusan katalog")
	}

	return c.JSON(fiber.Map{
		"success":          true,
		"message":          fmt.Sprintf("Profil katalog '%s' berhasil dihapus permanen.", store.StoreTitle),
		"remaining_stores": remainingSummaries,
		"remaining_count":  len(remainingSummaries),
		"session_rotated":  nextToken != "",
		"authenticated":    nextToken != "",
		"chooser_required": deletedWasActive,
		"next_store":       nextStoreSummary,
	})
}

// buildSwitchUserPayload membentuk ringkasan profil user dengan konteks store aktif terbaru
// agar cache catavor_user di frontend tetap sinkron tanpa login ulang.
func buildSwitchUserPayload(db *gorm.DB, user *models.User, activeStore *models.Store) fiber.Map {
	if user == nil {
		return nil
	}
	var storeSlug, storeTitle, storeTheme, storePlan, paymentStatus string
	if activeStore != nil {
		storeSlug = activeStore.Slug
		storeTitle = activeStore.StoreTitle
		storeTheme = activeStore.StoreTheme
		if storeTheme == "" {
			storeTheme = "navy"
		}
		storePlan = activeStore.Plan
		paymentStatus = activeStore.PaymentStatus
	}
	return fiber.Map{
		"id":                  user.ID,
		"name":                user.Name,
		"email":               user.Email,
		"platform_role":       user.PlatformRole,
		"is_superadmin":       user.IsSuperadmin(),
		"is_admin":            user.IsPlatformStaff(),
		"permissions":         services.GetRBACServiceForDB(db).GetUserPermissions(user),
		"is_password_changed": user.IsPasswordChanged,
		"has_custom_password": user.HasCustomPassword,
		"store_slug":          storeSlug,
		"store_title":         storeTitle,
		"store_theme":         storeTheme,
		"store_plan":          storePlan,
		"payment_status":      paymentStatus,
	}
}

// rotateStoreContextSession memperbarui klaim store pada JWT sambil mempertahankan
// status mfa_verified & waktu autentikasi asli, serta merotasi baris UserSession secara sinkron
// dengan grace period 30 detik agar request in-flight pra-rotasi tidak memicu 401 palsu.
func (h *StoreHandler) rotateStoreContextSession(c *fiber.Ctx, user *models.User, targetStore *models.Store, cfg *config.Config) (string, error) {
	claims, _ := c.Locals("claims").(*middleware.JWTClaims)
	var mfaVerified bool
	var authAt, absExp time.Time
	if claims != nil {
		mfaVerified = claims.MfaVerified
		authAt = claims.GetAuthTime()
		absExp = claims.GetAbsoluteExpiresAt()
	}
	if absExp.IsZero() {
		absExp = time.Now().UTC().Add(7 * 24 * time.Hour)
	}

	newToken, newTokenID, newExpiresAt, err := middleware.GenerateTokenWithOptions(user, targetStore, cfg, middleware.TokenOptions{
		MFAVerified:       mfaVerified,
		AuthAt:            authAt,
		AbsoluteExpiresAt: absExp,
	})
	if err != nil {
		return "", err
	}

	if claims != nil && strings.TrimSpace(claims.ID) != "" {
		const switchGrace = 30 * time.Second
		if rotErr := services.RotateUserSessionTokenStrictWithGrace(h.db, user.ID, claims.ID, newTokenID, newExpiresAt, c.IP(), switchGrace); rotErr != nil {
			return "", rotErr
		}
		ttl := 72 * time.Hour
		if claims.ExpiresAt != nil {
			if remaining := time.Until(claims.ExpiresAt.Time); remaining > 0 {
				ttl = remaining
			}
		}
		database.BlacklistTokenWithGracePeriod(claims.ID, switchGrace, ttl)
	} else if h.db != nil {
		if _, sErr := services.CreateDurableUserSession(h.db, user.ID, newTokenID, newExpiresAt, c.IP(), c.Get("User-Agent")); sErr != nil {
			return "", sErr
		}
	}

	middleware.RegisterSessionFingerprint(newTokenID, c.IP(), c.Get("User-Agent"))
	middleware.SetSessionCookie(c, cfg, newToken)
	c.Set("X-Refreshed-Token", "1")
	return newToken, nil
}

const (
	adminStorageFupWarningPct  = 70.0
	adminStorageFupCriticalPct = 90.0
	adminHeavyStorageBytes     = 50 * 1024 * 1024 // 50 MB
)

func defaultStorageFupLimitBytes(plan string) int64 {
	switch strings.ToLower(strings.TrimSpace(plan)) {
	case "pro_business":
		return 10 * 1024 * 1024 * 1024 // 10 GB
	case "pro_starter":
		return 2 * 1024 * 1024 * 1024 // 2 GB
	default:
		return 100 * 1024 * 1024 // 100 MB
	}
}

func computeStorageFupMetrics(usedBytes, limitBytes int64) (float64, string) {
	if limitBytes <= 0 {
		limitBytes = 100 * 1024 * 1024
	}
	if usedBytes < 0 {
		usedBytes = 0
	}
	pct := math.Round((float64(usedBytes)*100.0/float64(limitBytes))*10.0) / 10.0
	status := "normal"
	if pct >= adminStorageFupCriticalPct {
		status = "critical"
	} else if pct >= adminStorageFupWarningPct {
		status = "warning"
	}
	return pct, status
}

// AdminStoreListItem represents a registered store catalog for platform management
type AdminStoreListItem struct {
	ID                  uint       `json:"id"`
	UserID              uint       `json:"user_id"`
	Slug                string     `json:"slug"`
	StoreTitle          string     `json:"store_title"`
	StoreSlogan         string     `json:"store_slogan"`
	StoreLogoURL        string     `json:"store_logo_url"`
	StoreTheme          string     `json:"store_theme"`
	WhatsappNumber      string     `json:"whatsapp_number"`
	OfficialWebsite     string     `json:"official_website"`
	CustomDomain        *string    `json:"custom_domain,omitempty"`
	CustomDomainStatus  string     `json:"custom_domain_status"`
	Plan                string     `json:"plan"`
	PlanStatus          string     `json:"plan_status"`
	PlanExpiresAt       *time.Time `json:"plan_expires_at,omitempty"`
	StorageUsedBytes    int64      `json:"storage_used_bytes"`
	StorageLimitBytes   int64      `json:"storage_limit_bytes"`
	StorageUsagePercent float64    `json:"storage_usage_percent"`
	StorageFUPStatus    string     `json:"storage_fup_status"`
	DormancyStatus      string     `json:"dormancy_status"`
	DormancySuspendedAt *time.Time `json:"dormancy_suspended_at,omitempty"`
	SuspendedUntil      *time.Time `json:"suspended_until,omitempty"`
	DormancyBannedAt    *time.Time `json:"dormancy_banned_at,omitempty"`
	StrikeCount         int        `json:"strike_count"`
	LastStrikeAt        *time.Time `json:"last_strike_at,omitempty"`
	IsSuspended         bool       `json:"is_suspended"`
	IsBlacklisted       bool       `json:"is_blacklisted"`
	SuspensionReason    string     `json:"suspension_reason"`
	LastActivityAt      time.Time  `json:"last_activity_at"`
	CreatedAt           time.Time  `json:"created_at"`
	UpdatedAt           time.Time  `json:"updated_at"`
	UserName            string     `json:"user_name"`
	UserEmail           string     `json:"user_email"`
	ProductsCount       int64      `json:"products_count"`
}

// AdminListStores provides server-side paginated, cached, filtered and searchable store catalogs.
// By default, it strictly filters ACTIVE stores only. Banned/suspended stores are isolated into a separate view.
func (h *StoreHandler) AdminListStores(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum terhubung.",
		})
	}

	// 1. Parse Pagination Parameters
	page, _ := strconv.Atoi(c.Query("page", "1"))
	if page < 1 {
		page = 1
	}
	limit, _ := strconv.Atoi(c.Query("limit", "10"))
	if limit < 1 || limit > 100 {
		limit = 10
	}
	offset := (page - 1) * limit

	// 2. Filter Status & Detail Parameters
	statusFilter := strings.ToLower(strings.TrimSpace(c.Query("status", "active")))
	planFilter := strings.ToLower(strings.TrimSpace(c.Query("plan", "all")))
	planStatusFilter := strings.ToLower(strings.TrimSpace(c.Query("plan_status", "all")))
	dormancyLevelFilter := strings.ToLower(strings.TrimSpace(c.Query("dormancy_level", "all")))
	productFilter := strings.ToLower(strings.TrimSpace(c.Query("product_filter", "all")))
	customDomainFilter := strings.ToLower(strings.TrimSpace(c.Query("custom_domain", "all")))
	violationTypeFilter := strings.ToLower(strings.TrimSpace(c.Query("violation_type", "all")))
	complianceFilter := strings.ToLower(strings.TrimSpace(c.Query("compliance_filter", "all")))
	storageFilter := strings.ToLower(strings.TrimSpace(c.Query("storage_filter", "all")))
	sortFilter := strings.ToLower(strings.TrimSpace(c.Query("sort", "created_at_desc")))
	searchQuery := strings.TrimSpace(c.Query("q", ""))

	hasPlansTable := h.db.Migrator().HasTable(&models.SubscriptionPlan{})
	fallbackLimitCase := "CASE LOWER(COALESCE(stores.plan, 'free')) WHEN 'pro_business' THEN 10737418240 WHEN 'pro_starter' THEN 2147483648 ELSE 104857600 END"
	effectiveLimitExpr := fallbackLimitCase
	if hasPlansTable {
		effectiveLimitExpr = fmt.Sprintf("COALESCE(NULLIF(subscription_plans.storage_limit_bytes, 0), %s)", fallbackLimitCase)
	}
	usagePctExpr := fmt.Sprintf("(COALESCE(stores.storage_used_bytes, 0) * 100.0 / (%s))", effectiveLimitExpr)

	// 3. Base Query with JOIN on users (+ subscription_plans when present)
	query := h.db.Table("stores").
		Select(fmt.Sprintf(`
			stores.id,
			stores.user_id,
			stores.slug,
			stores.store_title,
			stores.store_slogan,
			stores.store_logo_url,
			stores.store_theme,
			stores.whatsapp_number,
			stores.official_website,
			stores.custom_domain,
			stores.custom_domain_status,
			stores.plan,
			stores.plan_status,
			stores.plan_expires_at,
			stores.storage_used_bytes,
			(%s) as storage_limit_bytes,
			stores.dormancy_status,
			stores.dormancy_suspended_at,
			stores.suspended_until,
			stores.dormancy_banned_at,
			COALESCE(stores.strike_count, 0) as strike_count,
			stores.last_strike_at,
			stores.is_suspended,
			stores.is_blacklisted,
			stores.suspension_reason,
			stores.last_activity_at,
			stores.created_at,
			stores.updated_at,
			COALESCE(users.name, '') as user_name,
			COALESCE(users.email, '') as user_email,
			COALESCE((SELECT COUNT(*) FROM products WHERE products.store_id = stores.id AND products.deleted_at IS NULL), 0) as products_count
		`, effectiveLimitExpr)).
		Joins("LEFT JOIN users ON users.id = stores.user_id")
	if hasPlansTable {
		query = query.Joins("LEFT JOIN subscription_plans ON LOWER(subscription_plans.code) = LOWER(stores.plan)")
	}

	// Helper to apply filter conditions consistently to both query and countQuery
	applyStoreFilters := func(tx *gorm.DB) *gorm.DB {
		// Apply Status Isolation:
		if statusFilter == "active" {
			tx = tx.Where("COALESCE(NULLIF(stores.dormancy_status, ''), 'active') NOT IN ('banned', 'suspended', 'purged') AND stores.is_suspended = false AND stores.is_blacklisted = false")
			if planStatusFilter != "" && planStatusFilter != "all" {
				tx = tx.Where("stores.plan_status = ?", planStatusFilter)
			}
			if dormancyLevelFilter != "" && dormancyLevelFilter != "all" {
				tx = tx.Where("stores.dormancy_status = ?", dormancyLevelFilter)
			}
			if complianceFilter == "has_strike" || complianceFilter == "strike" {
				tx = tx.Where("COALESCE(stores.strike_count, 0) > 0")
			} else if complianceFilter == "clean" {
				tx = tx.Where("COALESCE(stores.strike_count, 0) = 0")
			}
		} else if statusFilter == "banned" {
			tx = tx.Where("(stores.dormancy_status IN ('banned', 'suspended', 'purged') OR stores.is_suspended = true OR stores.is_blacklisted = true)")
			if violationTypeFilter == "moderation" {
				tx = tx.Where("stores.suspension_reason = 'moderation_violation'")
			} else if violationTypeFilter == "dormancy" {
				tx = tx.Where("(stores.suspension_reason = 'dormancy' OR (stores.dormancy_status = 'purged' AND COALESCE(stores.suspension_reason, '') != 'moderation_violation'))")
			} else if violationTypeFilter == "blacklisted" || violationTypeFilter == "banned" {
				tx = tx.Where("(stores.is_blacklisted = true OR stores.dormancy_status = 'banned')")
			} else if violationTypeFilter == "suspended" {
				tx = tx.Where("(stores.is_suspended = true OR stores.dormancy_status = 'suspended') AND stores.is_blacklisted = false AND COALESCE(stores.dormancy_status, '') != 'banned'")
			} else if violationTypeFilter == "purged" {
				tx = tx.Where("stores.dormancy_status = 'purged'")
			}
			if planStatusFilter != "" && planStatusFilter != "all" {
				tx = tx.Where("stores.plan_status = ?", planStatusFilter)
			}
		}

		// Apply Product/Item Filter:
		if productFilter == "has_products" {
			tx = tx.Where("(SELECT COUNT(*) FROM products WHERE products.store_id = stores.id AND products.deleted_at IS NULL) > 0")
		} else if productFilter == "no_products" {
			tx = tx.Where("(SELECT COUNT(*) FROM products WHERE products.store_id = stores.id AND products.deleted_at IS NULL) = 0")
		}

		// Apply Custom Domain Filter:
		if customDomainFilter == "with_domain" || customDomainFilter == "has_domain" {
			tx = tx.Where("stores.custom_domain IS NOT NULL AND stores.custom_domain != ''")
		} else if customDomainFilter == "no_domain" {
			tx = tx.Where("(stores.custom_domain IS NULL OR stores.custom_domain = '')")
		}

		// Apply Plan Filter:
		if planFilter != "" && planFilter != "all" {
			tx = tx.Where("stores.plan = ?", planFilter)
		}

		// Apply Internal Storage & FUP Threshold Filter:
		switch storageFilter {
		case "alert":
			tx = tx.Where(fmt.Sprintf("%s >= ?", usagePctExpr), adminStorageFupWarningPct)
		case "warning":
			tx = tx.Where(fmt.Sprintf("%s >= ? AND %s < ?", usagePctExpr, usagePctExpr), adminStorageFupWarningPct, adminStorageFupCriticalPct)
		case "critical":
			tx = tx.Where(fmt.Sprintf("%s >= ?", usagePctExpr), adminStorageFupCriticalPct)
		case "heavy":
			tx = tx.Where("COALESCE(stores.storage_used_bytes, 0) >= ?", adminHeavyStorageBytes)
		case "normal":
			tx = tx.Where(fmt.Sprintf("%s < ?", usagePctExpr), adminStorageFupWarningPct)
		}

		// Apply Search Query:
		if searchQuery != "" {
			likeOp := "ILIKE"
			if h.db.Dialector != nil && h.db.Dialector.Name() == "sqlite" {
				likeOp = "LIKE"
			}
			escaped := "%" + escapeLikePattern(searchQuery) + "%"
			searchClause := fmt.Sprintf(`(stores.store_title %s ? ESCAPE '\' OR stores.slug %s ? ESCAPE '\' OR stores.whatsapp_number %s ? ESCAPE '\' OR users.name %s ? ESCAPE '\' OR users.email %s ? ESCAPE '\')`, likeOp, likeOp, likeOp, likeOp, likeOp)
			tx = tx.Where(searchClause, escaped, escaped, escaped, escaped, escaped)
		}

		return tx
	}

	query = applyStoreFilters(query)

	// 4. Calculate Total Count for this filtered query
	var total int64
	countQuery := h.db.Table("stores").Joins("LEFT JOIN users ON users.id = stores.user_id")
	if hasPlansTable {
		countQuery = countQuery.Joins("LEFT JOIN subscription_plans ON LOWER(subscription_plans.code) = LOWER(stores.plan)")
	}
	countQuery = applyStoreFilters(countQuery)
	countQuery.Count(&total)

	// 5. Apply Sorting
	switch sortFilter {
	case "created_at_asc":
		query = query.Order("stores.created_at ASC")
	case "products_desc":
		query = query.Order("products_count DESC, stores.created_at DESC")
	case "storage_desc":
		query = query.Order("COALESCE(stores.storage_used_bytes, 0) DESC, stores.created_at DESC")
	case "storage_pct_desc":
		query = query.Order(fmt.Sprintf("%s DESC, COALESCE(stores.storage_used_bytes, 0) DESC", usagePctExpr))
	case "title_asc":
		query = query.Order("stores.store_title ASC")
	case "title_desc":
		query = query.Order("stores.store_title DESC")
	case "activity_desc":
		query = query.Order("stores.last_activity_at DESC")
	default: // created_at_desc
		query = query.Order("stores.created_at DESC")
	}

	// 6. Execute Paginated Query
	var items []AdminStoreListItem
	if err := query.Limit(limit).Offset(offset).Scan(&items).Error; err != nil {
		log.Error().Err(err).Msg("AdminListStores failed to execute query")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mengambil daftar katalog toko.",
		})
	}
	if items == nil {
		items = []AdminStoreListItem{}
	}
	for i := range items {
		if items[i].StorageLimitBytes <= 0 {
			items[i].StorageLimitBytes = defaultStorageFupLimitBytes(items[i].Plan)
		}
		items[i].StorageUsagePercent, items[i].StorageFUPStatus = computeStorageFupMetrics(items[i].StorageUsedBytes, items[i].StorageLimitBytes)
	}

	// 7. Calculate Global Statistics for Status Badges & Internal FUP Storage Monitoring
	var stats struct {
		TotalActive            int64 `json:"total_active"`
		TotalBanned            int64 `json:"total_banned"`
		TotalPermanentlyBanned int64 `json:"total_permanently_banned"`
		TotalSuspended         int64 `json:"total_suspended"`
		TotalWithStrikes       int64 `json:"total_with_strikes"`
		TotalFree              int64 `json:"total_free"`
		TotalProStarter        int64 `json:"total_pro_starter"`
		TotalProBusiness       int64 `json:"total_pro_business"`
		TotalStorageUsedBytes  int64 `json:"total_storage_used_bytes"`
		TotalFUPWarning        int64 `json:"total_fup_warning"`
		TotalFUPCritical       int64 `json:"total_fup_critical"`
		TotalFUPAlert          int64 `json:"total_fup_alert"`
		TotalHeavyStorage      int64 `json:"total_heavy_storage"`
	}
	activeCond := "COALESCE(NULLIF(stores.dormancy_status, ''), 'active') NOT IN ('banned', 'suspended', 'purged') AND stores.is_suspended = false AND stores.is_blacklisted = false"
	h.db.Table("stores").Where(activeCond).Count(&stats.TotalActive)
	h.db.Table("stores").Where("COALESCE(stores.dormancy_status, '') IN ('banned', 'suspended', 'purged') OR stores.is_suspended = true OR stores.is_blacklisted = true").Count(&stats.TotalBanned)
	h.db.Table("stores").Where("COALESCE(stores.dormancy_status, '') = 'banned' OR stores.is_blacklisted = true").Count(&stats.TotalPermanentlyBanned)
	h.db.Table("stores").Where("COALESCE(stores.dormancy_status, '') = 'suspended' OR (stores.is_suspended = true AND stores.is_blacklisted = false AND COALESCE(stores.dormancy_status, '') != 'banned')").Count(&stats.TotalSuspended)
	h.db.Table("stores").Where("COALESCE(stores.strike_count, 0) > 0 AND " + activeCond).Count(&stats.TotalWithStrikes)
	h.db.Table("stores").Where("stores.plan = 'free' AND " + activeCond).Count(&stats.TotalFree)
	h.db.Table("stores").Where("stores.plan = 'pro_starter' AND " + activeCond).Count(&stats.TotalProStarter)
	h.db.Table("stores").Where("stores.plan = 'pro_business' AND " + activeCond).Count(&stats.TotalProBusiness)

	fupSummaryQuery := h.db.Table("stores").Where(activeCond)
	if hasPlansTable {
		fupSummaryQuery = fupSummaryQuery.Joins("LEFT JOIN subscription_plans ON LOWER(subscription_plans.code) = LOWER(stores.plan)")
	}
	var fupAgg struct {
		TotalBytes    int64 `gorm:"column:total_bytes"`
		WarningCount  int64 `gorm:"column:warning_count"`
		CriticalCount int64 `gorm:"column:critical_count"`
		HeavyCount    int64 `gorm:"column:heavy_count"`
	}
	fupSelect := fmt.Sprintf(`
		COALESCE(SUM(COALESCE(stores.storage_used_bytes, 0)), 0) as total_bytes,
		COALESCE(SUM(CASE WHEN %s >= %.1f AND %s < %.1f THEN 1 ELSE 0 END), 0) as warning_count,
		COALESCE(SUM(CASE WHEN %s >= %.1f THEN 1 ELSE 0 END), 0) as critical_count,
		COALESCE(SUM(CASE WHEN COALESCE(stores.storage_used_bytes, 0) >= %d THEN 1 ELSE 0 END), 0) as heavy_count
	`, usagePctExpr, adminStorageFupWarningPct, usagePctExpr, adminStorageFupCriticalPct, usagePctExpr, adminStorageFupCriticalPct, adminHeavyStorageBytes)
	if err := fupSummaryQuery.Select(fupSelect).Scan(&fupAgg).Error; err == nil {
		stats.TotalStorageUsedBytes = fupAgg.TotalBytes
		stats.TotalFUPWarning = fupAgg.WarningCount
		stats.TotalFUPCritical = fupAgg.CriticalCount
		stats.TotalFUPAlert = fupAgg.WarningCount + fupAgg.CriticalCount
		stats.TotalHeavyStorage = fupAgg.HeavyCount
	}

	totalPages := int((total + int64(limit) - 1) / int64(limit))
	if totalPages < 1 {
		totalPages = 1
	}

	// 8. Cache-Control Header (always fresh with validation)
	c.Set("Cache-Control", "private, no-cache, must-revalidate")

	return c.JSON(fiber.Map{
		"success": true,
		"data":    items,
		"pagination": fiber.Map{
			"page":        page,
			"limit":       limit,
			"total":       total,
			"total_pages": totalPages,
		},
		"stats": stats,
	})
}

// AdminGetStoreDetail returns comprehensive store inspection data for modal/sheet inspection.
func (h *StoreHandler) AdminGetStoreDetail(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	idParam := c.Params("id")
	storeID, err := strconv.Atoi(idParam)
	if err != nil || storeID <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "ID katalog toko tidak valid.",
		})
	}

	var store models.Store
	if err := h.db.Preload("User").First(&store, storeID).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Profil katalog tidak ditemukan.",
		})
	}
	store.CustomDomainVerificationToken = ""
	store.ReactivationToken = ""

	var productsCount int64
	h.db.Model(&models.Product{}).Where("store_id = ? AND deleted_at IS NULL", store.ID).Count(&productsCount)

	var categoriesCount int64
	h.db.Model(&models.Category{}).Where("store_id = ?", store.ID).Count(&categoriesCount)

	storageLimitBytes := defaultStorageFupLimitBytes(store.Plan)
	if h.db.Migrator().HasTable(&models.SubscriptionPlan{}) {
		var planRec models.SubscriptionPlan
		if err := h.db.Select("storage_limit_bytes").Where("LOWER(code) = ?", strings.ToLower(strings.TrimSpace(store.Plan))).First(&planRec).Error; err == nil && planRec.StorageLimitBytes > 0 {
			storageLimitBytes = planRec.StorageLimitBytes
		}
	}
	storageUsagePercent, storageFupStatus := computeStorageFupMetrics(store.StorageUsedBytes, storageLimitBytes)

	// Top products in this store
	var topProducts []models.Product
	h.db.Where("store_id = ? AND deleted_at IS NULL", store.ID).
		Order("created_at desc").Limit(5).Find(&topProducts)

	// Cache-Control Header (always fresh with validation)
	c.Set("Cache-Control", "private, no-cache, must-revalidate")

	ownerName := ""
	ownerEmail := ""
	if store.User != nil {
		ownerName = store.User.Name
		ownerEmail = store.User.Email
	}

	return c.JSON(fiber.Map{
		"success":               true,
		"data":                  store,
		"user_name":             ownerName,
		"user_email":            ownerEmail,
		"strike_count":          store.StrikeCount,
		"suspended_until":       store.SuspendedUntil,
		"products_count":        productsCount,
		"categories_count":      categoriesCount,
		"storage_limit_bytes":   storageLimitBytes,
		"storage_usage_percent": storageUsagePercent,
		"storage_fup_status":    storageFupStatus,
		"top_products":          topProducts,
	})
}

// GetStoreComplianceStatus returns sanitized compliance status, strike counter, suspension countdown,
// compliance history, and active appeal timeline for the logged-in merchant's active store (#8).
func (h *StoreHandler) GetStoreComplianceStatus(c *fiber.Ctx) error {
	c.Set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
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
			"message": "Konteks katalog toko tidak ditemukan.",
		})
	}

	var freshStore models.Store
	if err := h.db.First(&freshStore, store.ID).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Katalog tidak ditemukan.",
		})
	}

	type complianceHistoryEntry struct {
		ID                  uint       `json:"id"`
		CaseNumber          string     `json:"case_number"`
		TargetType          string     `json:"target_type"`
		EntityName          string     `json:"entity_name"`
		ReasonCategory      string     `json:"reason_category"`
		ReasonLabel         string     `json:"reason_label"`
		OfficialReason      string     `json:"official_reason"`
		ActionTaken         string     `json:"action_taken"`
		ActionLabel         string     `json:"action_label"`
		Status              string     `json:"status"`
		SuspendDurationDays int        `json:"suspend_duration_days,omitempty"`
		IssuedAt            time.Time  `json:"issued_at"`
		ReviewedAt          *time.Time `json:"reviewed_at,omitempty"`
	}

	history := make([]complianceHistoryEntry, 0)
	if h.db.Migrator().HasTable(&models.Report{}) {
		var reports []models.Report
		_ = h.db.Where("store_id = ? AND (action_taken != 'none' OR status IN ('investigating', 'action_taken', 'resolved', 'banned'))", freshStore.ID).
			Order("COALESCE(reviewed_at, updated_at, created_at) DESC").
			Limit(50).
			Find(&reports).Error
		for _, r := range reports {
			ent := r.StoreTitle
			if r.TargetType == "item" && strings.TrimSpace(r.ItemName) != "" {
				ent = r.ItemName
			}
			issued := r.CreatedAt
			if r.ReviewedAt != nil {
				issued = *r.ReviewedAt
			}
			history = append(history, complianceHistoryEntry{
				ID:                  r.ID,
				CaseNumber:          r.ReportNumber,
				TargetType:          r.TargetType,
				EntityName:          ent,
				ReasonCategory:      r.ReasonCategory,
				ReasonLabel:         r.ReasonLabel,
				OfficialReason:      strings.TrimSpace(r.OfficialReason),
				ActionTaken:         r.ActionTaken,
				ActionLabel:         humanModerationActionLabel(r.ActionTaken),
				Status:              r.Status,
				SuspendDurationDays: r.SuspendDurationDays,
				IssuedAt:            issued,
				ReviewedAt:          r.ReviewedAt,
			})
		}
	}

	now := time.Now().UTC()
	appealTicket, appealOutcome, appealPolicy := evaluateStoreAppealPolicy(h.db, &freshStore, now)
	var activeAppeal fiber.Map
	if appealTicket != nil {
		stage := "submitted"
		if appealTicket.Status == "resolved" || appealTicket.Status == "closed" {
			stage = "decided"
		} else if appealTicket.FirstResponseAt != nil || appealTicket.Status == "in_progress" || appealTicket.Status == "waiting_user" {
			stage = "reviewing"
		}
		activeAppeal = fiber.Map{
			"id":              appealTicket.ID,
			"ticket_number":   appealTicket.TicketNumber,
			"subject":         appealTicket.Subject,
			"status":          appealTicket.Status,
			"stage":           stage,
			"decision":        appealOutcome.Decision,
			"official_reason": appealOutcome.OfficialReason,
			"decided_at":      appealOutcome.DecidedAt,
			"decided_by":      appealOutcome.DecidedBy,
			"sla_estimate":    "Maksimal 2x24 jam kerja",
			"created_at":      appealTicket.CreatedAt,
			"updated_at":      appealTicket.UpdatedAt,
			"resolved_at":     appealTicket.ResolvedAt,
		}
	}

	daysRemaining, _ := computeStoreSuspendDaysRemaining(&freshStore, now)

	return c.JSON(fiber.Map{
		"success": true,
		"data": fiber.Map{
			"store_id":                  freshStore.ID,
			"slug":                      freshStore.Slug,
			"store_title":               freshStore.StoreTitle,
			"dormancy_status":           freshStore.DormancyStatus,
			"is_suspended":              freshStore.IsSuspended || freshStore.DormancyStatus == "suspended",
			"suspension_reason":         freshStore.SuspensionReason,
			"dormancy_suspended_at":     freshStore.DormancySuspendedAt,
			"suspended_until":           freshStore.SuspendedUntil,
			"suspend_days_remaining":    daysRemaining,
			"strike_count":              freshStore.StrikeCount,
			"strike_max":                3,
			"strike_acknowledged_count": freshStore.StrikeAcknowledgedCount,
			"has_unacknowledged_strike": freshStore.StrikeCount > freshStore.StrikeAcknowledgedCount,
			"last_strike_at":            freshStore.LastStrikeAt,
			"history":                   history,
			"active_appeal":             activeAppeal,
			"appeal_policy":             appealPolicy,
			"sla_estimate":              "Maksimal 2x24 jam kerja",
		},
	})
}

// AcknowledgeStoreStrikes marks current strike warnings as acknowledged by the merchant so the persistent banner can be dismissed (#8).
func (h *StoreHandler) AcknowledgeStoreStrikes(c *fiber.Ctx) error {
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
			"message": "Konteks katalog toko tidak ditemukan.",
		})
	}
	var freshStore models.Store
	if err := h.db.First(&freshStore, store.ID).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Katalog tidak ditemukan.",
		})
	}
	if err := h.db.Model(&models.Store{}).Where("id = ?", freshStore.ID).
		Update("strike_acknowledged_count", freshStore.StrikeCount).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menyimpan konfirmasi peringatan.",
		})
	}
	return c.JSON(fiber.Map{
		"success":                   true,
		"message":                   "Peringatan kepatuhan telah dikonfirmasi.",
		"strike_count":              freshStore.StrikeCount,
		"strike_acknowledged_count": freshStore.StrikeCount,
		"has_unacknowledged_strike": false,
	})
}
