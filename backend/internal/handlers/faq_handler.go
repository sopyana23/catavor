package handlers

import (
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
	"time"

	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

// FAQHandler manages public & administrative CRUD for Master FAQ items.
type FAQHandler struct {
	db *gorm.DB
}

func NewFAQHandler(db *gorm.DB) *FAQHandler {
	return &FAQHandler{db: db}
}

func (h *FAQHandler) resolveActor(c *fiber.Ctx) *models.User {
	if u, ok := c.Locals("user").(*models.User); ok && u != nil {
		return u
	}
	if uid, ok := c.Locals("user_id").(uint); ok && uid > 0 && h.db != nil {
		var u models.User
		if err := h.db.First(&u, uid).Error; err == nil {
			return &u
		}
	}
	return nil
}

func sanitizeFAQCategory(raw string) string {
	cleaned := strings.TrimSpace(strings.ToLower(security.SanitizePlainText(raw, 64)))
	if cleaned == "" {
		return "umum"
	}
	return cleaned
}

func (h *FAQHandler) recordFAQActivity(c *fiber.Ctx, action, entityTitle, description string, changes map[string]interface{}) {
	if h.db == nil {
		return
	}
	var actorID *uint
	var actorName, actorEmail, actorRole string
	if u := h.resolveActor(c); u != nil {
		uid := u.ID
		actorID = &uid
		actorName = u.Name
		actorEmail = u.Email
		actorRole = u.PlatformStaffRoleLabel()
	}
	if actorRole == "" {
		actorRole = "superadmin"
	}
	services.RecordActivity(services.RecordActivityParams{
		DB:          h.db,
		UserID:      actorID,
		ActorRole:   actorRole,
		ActorName:   actorName,
		ActorEmail:  actorEmail,
		Action:      action,
		Category:    "superadmin",
		EntityType:  "platform_faq",
		EntityTitle: entityTitle,
		Description: description,
		Changes:     changes,
		IPAddress:   c.IP(),
		UserAgent:   security.SanitizePlainText(c.Get("User-Agent"), 500),
	})
}

// GetPublicFAQs returns active FAQ entries ordered by sort_order, id (Redis Cache-Aside).
func (h *FAQHandler) GetPublicFAQs(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	if cached, ok := database.GetPublicFAQsCache(c.Context()); ok && cached != "" {
		var cachedResp fiber.Map
		if err := json.Unmarshal([]byte(cached), &cachedResp); err == nil {
			c.Set("Cache-Control", "public, max-age=60, stale-while-revalidate=120")
			c.Set("X-Cache", "HIT-REDIS")
			return c.JSON(cachedResp)
		}
	}

	var faqs []models.PlatformFAQ
	if err := h.db.Where("is_active = ?", true).
		Order("sort_order ASC, id ASC").
		Find(&faqs).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memuat daftar FAQ.",
		})
	}
	payload := fiber.Map{
		"success": true,
		"data":    faqs,
	}
	if bytes, err := json.Marshal(payload); err == nil {
		database.SetPublicFAQsCache(c.Context(), string(bytes), 10*time.Minute)
	}
	c.Set("Cache-Control", "public, max-age=60, stale-while-revalidate=120")
	c.Set("X-Cache", "MISS-REDIS")
	return c.JSON(payload)
}

// GetAdminFAQs returns all FAQ entries (active and inactive) for management.
func (h *FAQHandler) GetAdminFAQs(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var faqs []models.PlatformFAQ
	if err := h.db.Order("sort_order ASC, id ASC").Find(&faqs).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memuat master FAQ.",
		})
	}
	c.Set("Cache-Control", "no-store, max-age=0")
	return c.JSON(fiber.Map{
		"success": true,
		"data":    faqs,
	})
}

type faqPayload struct {
	Question  string `json:"question"`
	Answer    string `json:"answer"`
	Category  string `json:"category"`
	SortOrder *int   `json:"sort_order"`
	IsActive  *bool  `json:"is_active"`
}

// CreateFAQ creates a new FAQ item at the end (or requested sort_order).
func (h *FAQHandler) CreateFAQ(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var req faqPayload
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format payload FAQ tidak valid.",
		})
	}

	question := security.SanitizePlainText(req.Question, 500)
	answer := security.SanitizePlainText(strings.ReplaceAll(req.Answer, "\r\n", "\n"), 5000)
	if question == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Pertanyaan FAQ wajib diisi.",
		})
	}
	if answer == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Jawaban FAQ wajib diisi.",
		})
	}

	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	sortOrder := 0
	if req.SortOrder != nil {
		sortOrder = *req.SortOrder
	} else {
		var maxOrder int
		_ = h.db.Model(&models.PlatformFAQ{}).Select("COALESCE(MAX(sort_order), 0)").Scan(&maxOrder).Error
		sortOrder = maxOrder + 1
	}

	item := models.PlatformFAQ{
		Question:  question,
		Answer:    answer,
		Category:  sanitizeFAQCategory(req.Category),
		SortOrder: sortOrder,
		IsActive:  isActive,
	}

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&item).Error; err != nil {
			return err
		}
		if !isActive {
			if err := tx.Model(&item).UpdateColumn("is_active", false).Error; err != nil {
				return err
			}
			item.IsActive = false
		}
		return nil
	}); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menyimpan item FAQ baru.",
		})
	}

	database.InvalidatePublicFAQsCache(c.Context())

	h.recordFAQActivity(c, "admin.faq_created", item.Question, "Menambahkan item baru pada Master FAQ platform.", map[string]interface{}{
		"faq_id":   item.ID,
		"category": item.Category,
	})

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success": true,
		"data":    item,
		"message": "Item FAQ berhasil ditambahkan.",
	})
}

// UpdateFAQ updates an existing FAQ item by ID.
func (h *FAQHandler) UpdateFAQ(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	id, err := strconv.ParseUint(c.Params("id"), 10, 64)
	if err != nil || id == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "ID FAQ tidak valid.",
		})
	}

	var existing models.PlatformFAQ
	if err := h.db.First(&existing, uint(id)).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Item FAQ tidak ditemukan.",
		})
	}

	var req faqPayload
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format payload pembaruan FAQ tidak valid.",
		})
	}

	if req.Question != "" {
		existing.Question = security.SanitizePlainText(req.Question, 500)
	}
	if req.Answer != "" {
		existing.Answer = security.SanitizePlainText(strings.ReplaceAll(req.Answer, "\r\n", "\n"), 5000)
	}
	if strings.TrimSpace(existing.Question) == "" || strings.TrimSpace(existing.Answer) == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Pertanyaan dan jawaban FAQ tidak boleh kosong.",
		})
	}
	if req.Category != "" {
		existing.Category = sanitizeFAQCategory(req.Category)
	}
	if req.SortOrder != nil {
		existing.SortOrder = *req.SortOrder
	}
	if req.IsActive != nil {
		existing.IsActive = *req.IsActive
	}

	if err := h.db.Save(&existing).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memperbarui item FAQ.",
		})
	}

	database.InvalidatePublicFAQsCache(c.Context())

	h.recordFAQActivity(c, "admin.faq_updated", existing.Question, fmt.Sprintf("Memperbarui item Master FAQ #%d.", existing.ID), map[string]interface{}{
		"faq_id":    existing.ID,
		"is_active": existing.IsActive,
	})

	return c.JSON(fiber.Map{
		"success": true,
		"data":    existing,
		"message": "Item FAQ berhasil diperbarui.",
	})
}

// DeleteFAQ deletes an FAQ item by ID.
func (h *FAQHandler) DeleteFAQ(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	id, err := strconv.ParseUint(c.Params("id"), 10, 64)
	if err != nil || id == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "ID FAQ tidak valid.",
		})
	}

	var existing models.PlatformFAQ
	if err := h.db.First(&existing, uint(id)).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Item FAQ tidak ditemukan.",
		})
	}

	if err := h.db.Delete(&existing).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menghapus item FAQ.",
		})
	}

	database.InvalidatePublicFAQsCache(c.Context())

	h.recordFAQActivity(c, "admin.faq_deleted", existing.Question, fmt.Sprintf("Menghapus item Master FAQ #%d.", existing.ID), map[string]interface{}{
		"faq_id": existing.ID,
	})

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Item FAQ berhasil dihapus.",
	})
}

// ReorderFAQs updates sort_order atomically from ordered list of FAQ IDs.
func (h *FAQHandler) ReorderFAQs(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var req struct {
		IDs []uint `json:"ids"`
	}
	if err := c.BodyParser(&req); err != nil || len(req.IDs) == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Daftar urutan ID FAQ tidak valid.",
		})
	}

	txErr := h.db.Transaction(func(tx *gorm.DB) error {
		for idx, id := range req.IDs {
			if err := tx.Model(&models.PlatformFAQ{}).
				Where("id = ?", id).
				Update("sort_order", idx+1).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if txErr != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menyimpan urutan FAQ.",
		})
	}

	database.InvalidatePublicFAQsCache(c.Context())

	h.recordFAQActivity(c, "admin.faq_reordered", "Urutan Master FAQ", "Mengatur ulang urutan tampilan Master FAQ.", map[string]interface{}{
		"count": len(req.IDs),
	})

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Urutan FAQ berhasil diperbarui.",
	})
}

// ResetDefaultFAQs restores initial dynamic FAQ templates if needed.
func (h *FAQHandler) ResetDefaultFAQs(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}

	defaults := database.DefaultPlatformFAQs()
	txErr := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("1 = 1").Delete(&models.PlatformFAQ{}).Error; err != nil {
			return err
		}
		for _, item := range defaults {
			if err := tx.Create(&item).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if txErr != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mereset Master FAQ ke standar awal.",
		})
	}

	database.InvalidatePublicFAQsCache(c.Context())

	h.recordFAQActivity(c, "admin.faq_reset_defaults", "Reset Master FAQ", "Mengembalikan Master FAQ ke standar awal platform.", map[string]interface{}{
		"count": len(defaults),
	})

	return c.JSON(fiber.Map{
		"success": true,
		"data":    defaults,
		"message": "Master FAQ berhasil direset ke standar awal.",
	})
}
