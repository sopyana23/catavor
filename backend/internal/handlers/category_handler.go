package handlers

import (
	"context"
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

type CategoryHandler struct {
	cfg *config.Config
	db  *gorm.DB
}

func NewCategoryHandler(db *gorm.DB, args ...interface{}) *CategoryHandler {
	h := &CategoryHandler{db: db}
	for _, arg := range args {
		if cfg, ok := arg.(*config.Config); ok {
			h.cfg = cfg
		}
	}
	return h
}

func isValidCatalogProductType(pType string) bool {
	switch strings.ToLower(strings.TrimSpace(pType)) {
	case "physical", "food", "service", "digital", "property", "fauna", "plant", "automotive":
		return true
	default:
		return false
	}
}

func slugifyCategory(s string) string {
	s = strings.ToLower(strings.TrimSpace(s))
	reg := regexp.MustCompile(`[^a-z0-9\-]+`)
	s = reg.ReplaceAllString(s, "-")
	return strings.Trim(s, "-")
}

// InvalidateStoreCategoriesCache purges cached category queries and store profile for a specific store.
func InvalidateStoreCategoriesCache(db *gorm.DB, storeID uint) {
	if storeID == 0 {
		return
	}
	ctx := context.Background()
	database.InvalidateStoreCategoriesCache(ctx, storeID)
	if database.IsRedisAvailable() && database.RedisClient != nil && db != nil {
		var store models.Store
		if err := db.Select("slug").Where("id = ?", storeID).First(&store).Error; err == nil && store.Slug != "" {
			database.InvalidateStoreProfileCache(ctx, store.Slug)
		}
	}
}

// Index returns all categories for the authenticated store or requested store slug.
func (h *CategoryHandler) Index(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var storeID uint
	isMerchantView := false

	if storeVal, ok := c.Locals("store").(*models.Store); ok && storeVal != nil {
		storeID = storeVal.ID
		isMerchantView = true
	} else if slug := c.Params("slug"); slug != "" {
		cleanSlug := strings.ToLower(strings.TrimSpace(slug))
		var blacklistedCount int64
		h.db.Model(&models.BlacklistedSlug{}).Where("LOWER(slug) = ?", cleanSlug).Count(&blacklistedCount)
		if blacklistedCount > 0 {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success": false,
				"code":    "STORE_BANNED",
				"message": "Katalog toko telah dinonaktifkan secara permanen.",
			})
		}
		var store models.Store
		if err := h.db.Where("LOWER(slug) = ?", cleanSlug).First(&store).Error; err != nil || store.DormancyStatus == "banned" || store.DormancyStatus == "purged" || store.IsBlacklisted {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success": false,
				"code":    "STORE_BANNED",
				"message": "Toko tidak ditemukan.",
			})
		}
		storeID = store.ID
		isMerchantView = isCallerAuthorizedForStore(c, h.db, h.cfg, store.ID, store.Slug)
		if !isMerchantView && (store.IsSuspended || store.DormancyStatus == "suspended") {
			return c.JSON(fiber.Map{
				"success":      true,
				"is_suspended": true,
				"data":         []models.Category{},
			})
		}
	}

	if storeID == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Store ID atau slug toko wajib disertakan.",
		})
	}

	pType := strings.ToLower(strings.TrimSpace(c.Query("product_type")))
	if pType == "all" {
		pType = ""
	}
	pTypeKey := "all"
	if pType != "" {
		pTypeKey = database.HashCachePart(pType)
	}
	cacheKey := fmt.Sprintf("catavor:store:%d:categories:%s:mv%t", storeID, pTypeKey, isMerchantView)

	// 1. Try Redis cache
	if database.IsRedisAvailable() && database.RedisClient != nil {
		if cachedVal, err := database.RedisClient.Get(context.Background(), cacheKey).Result(); err == nil && cachedVal != "" {
			var cachedRes fiber.Map
			if err := json.Unmarshal([]byte(cachedVal), &cachedRes); err == nil {
				c.Set("X-Cache", "HIT")
				return c.JSON(cachedRes)
			}
		}
	}

	var categories []models.Category
	query := h.db.Where("store_id = ?", storeID)
	if !isMerchantView {
		query = query.Where("is_active = ?", true)
	}

	if pType != "" {
		query = query.Where("product_type = ?", pType)
	}

	if err := query.Order("sort_order ASC, id ASC").Find(&categories).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mengambil data kategori.",
		})
	}

	responsePayload := fiber.Map{
		"success": true,
		"data":    categories,
	}

	// 2. Cache in Redis (TTL: 300s)
	if database.IsRedisAvailable() && database.RedisClient != nil {
		if bytes, err := json.Marshal(responsePayload); err == nil {
			_ = database.RedisClient.Set(context.Background(), cacheKey, string(bytes), 300*time.Second).Err()
		}
	}

	c.Set("X-Cache", "MISS")
	return c.JSON(responsePayload)
}

// Store creates a new category for the authenticated store.
func (h *CategoryHandler) Store(c *fiber.Ctx) error {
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

	var req struct {
		Name        string `json:"name"`
		ProductType string `json:"product_type"`
		SortOrder   int    `json:"sort_order"`
		IsActive    *bool  `json:"is_active"`
	}

	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	name := security.SanitizePlainText(req.Name, 100)
	if name == "" {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Nama kategori wajib diisi.",
		})
	}

	pType := strings.ToLower(strings.TrimSpace(req.ProductType))
	if pType == "" {
		pType = "physical"
	} else if !isValidCatalogProductType(pType) {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Tipe katalog tidak valid.",
		})
	}

	slug := slugifyCategory(name)
	if slug == "" {
		slug = fmt.Sprintf("kategori-%d", time.Now().UTC().UnixNano()%100000)
	}

	var dupCount int64
	if err := h.db.Model(&models.Category{}).
		Where("store_id = ? AND product_type = ? AND (LOWER(name) = ? OR LOWER(slug) = ?)",
			store.ID, pType, strings.ToLower(name), slug).
		Count(&dupCount).Error; err == nil && dupCount > 0 {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{
			"success": false,
			"message": "Kategori dengan nama serupa sudah tersedia pada tipe katalog ini.",
		})
	}

	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	category := models.Category{
		StoreID:     store.ID,
		Name:        name,
		Slug:        slug,
		ProductType: pType,
		SortOrder:   req.SortOrder,
		IsActive:    isActive,
	}

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&category).Error; err != nil {
			return err
		}
		// GORM men-skip bool false pada field bertag gorm:"default:true" saat INSERT;
		// paksa secara eksplisit dalam transaksi atomik yang sama agar konsisten di Postgres & SQLite.
		if !isActive {
			if err := tx.Model(&category).Update("is_active", false).Error; err != nil {
				return err
			}
			category.IsActive = false
		}
		recordStoreMerchantActivity(tx, c, store, "category.create", "catalog", "category", &category.ID, category.Name,
			fmt.Sprintf("Menambahkan kategori '%s' pada tipe katalog %s.", category.Name, category.ProductType),
			map[string]interface{}{
				"product_type": category.ProductType,
				"slug":         category.Slug,
				"is_active":    category.IsActive,
			})
		return nil
	}); err != nil {
		if isUniqueConstraintErr(err) {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{
				"success": false,
				"message": "Kategori dengan nama serupa sudah tersedia pada tipe katalog ini.",
			})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menambahkan kategori baru.",
		})
	}

	InvalidateStoreCategoriesCache(h.db, store.ID)
	InvalidateStoreProductsCache(store.ID)

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success": true,
		"message": "Kategori berhasil ditambahkan.",
		"data":    category,
	})
}

// Update modifies an existing category.
func (h *CategoryHandler) Update(c *fiber.Ctx) error {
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

	id := c.Params("id")
	var category models.Category
	if err := h.db.Where("id = ? AND store_id = ?", id, store.ID).First(&category).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Kategori tidak ditemukan.",
		})
	}

	var req struct {
		Name      *string `json:"name"`
		SortOrder *int    `json:"sort_order"`
		IsActive  *bool   `json:"is_active"`
	}

	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	oldName := category.Name
	oldSort := category.SortOrder
	oldActive := category.IsActive

	if req.Name != nil {
		cleanName := security.SanitizePlainText(*req.Name, 100)
		if cleanName == "" {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Nama kategori tidak boleh kosong.",
			})
		}
		cleanSlug := slugifyCategory(cleanName)
		if cleanSlug == "" {
			cleanSlug = fmt.Sprintf("kategori-%d", category.ID)
		}
		var dupCount int64
		if err := h.db.Model(&models.Category{}).
			Where("id != ? AND store_id = ? AND product_type = ? AND (LOWER(name) = ? OR LOWER(slug) = ?)",
				category.ID, store.ID, category.ProductType, strings.ToLower(cleanName), cleanSlug).
			Count(&dupCount).Error; err == nil && dupCount > 0 {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{
				"success": false,
				"message": "Kategori dengan nama serupa sudah ada pada tipe katalog ini.",
			})
		}
		category.Name = cleanName
		category.Slug = cleanSlug
	}
	if req.SortOrder != nil {
		category.SortOrder = *req.SortOrder
	}
	if req.IsActive != nil {
		category.IsActive = *req.IsActive
	}

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(&category).Error; err != nil {
			return err
		}
		recordStoreMerchantActivity(tx, c, store, "category.update", "catalog", "category", &category.ID, category.Name,
			fmt.Sprintf("Memperbarui kategori '%s' (%s).", category.Name, category.ProductType),
			map[string]interface{}{
				"before": map[string]interface{}{"name": oldName, "sort_order": oldSort, "is_active": oldActive},
				"after":  map[string]interface{}{"name": category.Name, "sort_order": category.SortOrder, "is_active": category.IsActive},
			})
		return nil
	}); err != nil {
		if isUniqueConstraintErr(err) {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{
				"success": false,
				"message": "Kategori dengan nama serupa sudah ada pada tipe katalog ini.",
			})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memperbarui kategori.",
		})
	}

	InvalidateStoreCategoriesCache(h.db, store.ID)
	InvalidateStoreProductsCache(store.ID)

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Kategori berhasil diperbarui.",
		"data":    category,
	})
}

// Destroy deletes a category safely.
func (h *CategoryHandler) Destroy(c *fiber.Ctx) error {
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

	id := c.Params("id")
	var category models.Category
	if err := h.db.Where("id = ? AND store_id = ?", id, store.ID).First(&category).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Kategori tidak ditemukan.",
		})
	}

	// ACID Atomic Database Transaction: Detach products and delete category (AGENTS.md Rule 5 & Rule 10)
	txErr := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&models.Product{}).Where("category_id = ?", category.ID).Update("category_id", nil).Error; err != nil {
			return err
		}
		if err := tx.Delete(&category).Error; err != nil {
			return err
		}
		catID := category.ID
		recordStoreMerchantActivity(tx, c, store, "category.delete", "catalog", "category", &catID, category.Name,
			fmt.Sprintf("Menghapus kategori '%s' (%s).", category.Name, category.ProductType),
			map[string]interface{}{
				"product_type": category.ProductType,
				"slug":         category.Slug,
			})
		return nil
	})

	if txErr != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menghapus kategori.",
		})
	}

	InvalidateStoreCategoriesCache(h.db, store.ID)
	InvalidateStoreProductsCache(store.ID)

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Kategori berhasil dihapus.",
	})
}
