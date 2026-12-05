package handlers

import (
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"
	"catavor-backend/internal/storage"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

// ArticleHandler adalah handler artikel legacy (jalur tidak hidup di router server utama;
// fitur Help Center aktif memakai SupportHandler pada /api/help/articles*).
type ArticleHandler struct {
	db      *gorm.DB
	storage storage.StorageService
}

func NewArticleHandler(db *gorm.DB, strg ...storage.StorageService) *ArticleHandler {
	var activeStrg storage.StorageService
	for _, s := range strg {
		if s != nil {
			activeStrg = s
			break
		}
	}
	return &ArticleHandler{db: db, storage: activeStrg}
}

func extractArticleStorageKey(raw string) string {
	k := services.ExtractStorageKey(raw)
	if !strings.HasPrefix(strings.ToLower(k), "articles/") {
		return ""
	}
	return k
}

func (h *ArticleHandler) deleteUnreferencedArticleImage(rawURL string, excludeArticleID uint) {
	if h.db == nil {
		return
	}
	oldKey := extractArticleStorageKey(rawURL)
	if oldKey == "" {
		return
	}
	var refCount int64
	if err := h.db.Model(&models.Article{}).
		Where("id != ? AND image_url LIKE ? ESCAPE '\\'", excludeArticleID, "%"+escapeLikePattern(oldKey)+"%").
		Count(&refCount).Error; err != nil || refCount > 0 {
		return
	}
	_, _ = services.HardDeleteFile(oldKey, h.storage)
}

func (h *ArticleHandler) Index(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var articles []models.Article
	if err := h.db.Preload("Comments", "is_approved = true").Order("id desc").Limit(100).Find(&articles).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memuat artikel.",
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data":    articles,
	})
}

func (h *ArticleHandler) Show(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	param := strings.TrimSpace(c.Params("id"))
	if param == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Parameter artikel tidak valid.",
		})
	}
	var article models.Article
	query := h.db.Preload("Comments", "is_approved = true").Preload("Comments.Replies", "is_approved = true")
	var err error
	if idNum, parseErr := strconv.ParseUint(param, 10, 64); parseErr == nil && idNum > 0 {
		err = query.Where("id = ? OR LOWER(slug) = ?", uint(idNum), strings.ToLower(param)).First(&article).Error
	} else {
		err = query.Where("LOWER(slug) = ?", strings.ToLower(param)).First(&article).Error
	}
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Artikel tidak ditemukan.",
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data":    article,
	})
}

func (h *ArticleHandler) Store(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var payload models.Article
	if err := c.BodyParser(&payload); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	payload.Title = security.SanitizePlainText(payload.Title, 255)
	payload.Content = security.SanitizeRichText(payload.Content, 100000)
	payload.ImageURL = security.SanitizeURL(payload.ImageURL)
	payload.Author = security.SanitizePlainText(payload.Author, 100)
	payload.ReadTime = security.SanitizePlainText(payload.ReadTime, 50)
	payload.MetaDescription = security.SanitizePlainText(payload.MetaDescription, 500)

	if payload.Title == "" || payload.Content == "" {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Judul dan konten artikel wajib diisi.",
		})
	}

	if payload.Slug == "" {
		payload.Slug = security.SanitizeSlug(payload.Title)
	} else {
		payload.Slug = security.SanitizeSlug(payload.Slug)
	}
	if payload.Slug == "" {
		payload.Slug = fmt.Sprintf("artikel-%d", time.Now().UTC().Unix())
	}

	var dupCount int64
	if err := h.db.Model(&models.Article{}).Where("LOWER(slug) = ?", strings.ToLower(payload.Slug)).Count(&dupCount).Error; err == nil && dupCount > 0 {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{
			"success": false,
			"message": "Slug artikel sudah digunakan.",
		})
	}

	if err := h.db.Create(&payload).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal membuat artikel.",
		})
	}

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success": true,
		"message": "Artikel berhasil diterbitkan.",
		"data":    payload,
	})
}

func (h *ArticleHandler) Update(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	id := c.Params("id")
	var article models.Article
	if err := h.db.First(&article, id).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Artikel tidak ditemukan.",
		})
	}
	oldImageURL := article.ImageURL

	var payload struct {
		Title                    *string `json:"title"`
		Slug                     *string `json:"slug"`
		Content                  *string `json:"content"`
		ImageURL                 *string `json:"image_url"`
		Author                   *string `json:"author"`
		ReadTime                 *string `json:"read_time"`
		MetaDescription          *string `json:"meta_description"`
		IsCommentsEnabled        *bool   `json:"is_comments_enabled"`
		RequireCommentApproval   *bool   `json:"require_comment_approval"`
		RequireCommentEmail      *bool   `json:"require_comment_email"`
		VerifyCommentEmailDomain *bool   `json:"verify_comment_email_domain"`
	}
	if err := c.BodyParser(&payload); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	if payload.Title != nil {
		clean := security.SanitizePlainText(*payload.Title, 255)
		if clean == "" {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Judul artikel tidak boleh kosong.",
			})
		}
		article.Title = clean
	}
	if payload.Content != nil {
		clean := security.SanitizeRichText(*payload.Content, 100000)
		if clean == "" {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Konten artikel tidak boleh kosong.",
			})
		}
		article.Content = clean
	}
	if payload.Slug != nil {
		cleanSlug := security.SanitizeSlug(*payload.Slug)
		if cleanSlug == "" {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Slug artikel tidak valid.",
			})
		}
		var dupCount int64
		if err := h.db.Model(&models.Article{}).Where("id != ? AND LOWER(slug) = ?", article.ID, strings.ToLower(cleanSlug)).Count(&dupCount).Error; err == nil && dupCount > 0 {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{
				"success": false,
				"message": "Slug artikel sudah digunakan.",
			})
		}
		article.Slug = cleanSlug
	}
	if payload.ImageURL != nil {
		article.ImageURL = security.SanitizeURL(*payload.ImageURL)
	}
	if payload.Author != nil {
		article.Author = security.SanitizePlainText(*payload.Author, 100)
	}
	if payload.ReadTime != nil {
		article.ReadTime = security.SanitizePlainText(*payload.ReadTime, 50)
	}
	if payload.MetaDescription != nil {
		article.MetaDescription = security.SanitizePlainText(*payload.MetaDescription, 500)
	}
	if payload.IsCommentsEnabled != nil {
		article.IsCommentsEnabled = *payload.IsCommentsEnabled
	}
	if payload.RequireCommentApproval != nil {
		article.RequireCommentApproval = *payload.RequireCommentApproval
	}
	if payload.RequireCommentEmail != nil {
		article.RequireCommentEmail = *payload.RequireCommentEmail
	}
	if payload.VerifyCommentEmailDomain != nil {
		article.VerifyCommentEmailDomain = *payload.VerifyCommentEmailDomain
	}

	if err := h.db.Save(&article).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memperbarui artikel.",
		})
	}

	if payload.ImageURL != nil && article.ImageURL != oldImageURL {
		h.deleteUnreferencedArticleImage(oldImageURL, article.ID)
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Artikel berhasil diperbarui.",
		"data":    article,
	})
}

func (h *ArticleHandler) Destroy(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	id := c.Params("id")
	var article models.Article
	if err := h.db.First(&article, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success": false,
				"message": "Artikel tidak ditemukan.",
			})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menghapus artikel.",
		})
	}
	oldImageURL := article.ImageURL

	res := h.db.Delete(&models.Article{}, article.ID)
	if res.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menghapus artikel.",
		})
	}
	if res.RowsAffected == 0 {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Artikel tidak ditemukan.",
		})
	}

	h.deleteUnreferencedArticleImage(oldImageURL, article.ID)

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Artikel berhasil dihapus.",
	})
}

func (h *ArticleHandler) GetArticleComments(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	id := c.Params("id")
	var comments []models.Comment
	if err := h.db.Where("article_id = ? AND parent_id IS NULL AND is_approved = true", id).
		Preload("Replies", "is_approved = true").
		Order("created_at desc").
		Find(&comments).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memuat komentar artikel.",
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data":    comments,
	})
}

func (h *ArticleHandler) StoreComment(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	articleID := c.Params("id")
	var article models.Article
	if err := h.db.First(&article, articleID).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Artikel tidak ditemukan.",
		})
	}

	if !article.IsCommentsEnabled {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Komentar dinonaktifkan untuk artikel ini.",
		})
	}

	var req struct {
		AuthorName  string `json:"author_name"`
		AuthorEmail string `json:"author_email"`
		Content     string `json:"content"`
		ParentID    *uint  `json:"parent_id"`
		ReplyToName string `json:"reply_to_name"`
		WebsiteHP   string `json:"website_hp,omitempty"` // Anti-bot honeypot
	}

	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data komentar tidak valid.",
		})
	}

	// Security Defense: Anti-bot honeypot check
	if security.IsBotHoneypotTriggered(req.WebsiteHP) {
		return c.JSON(fiber.Map{
			"success": true,
			"message": "Komentar berhasil dikirim dan menunggu persetujuan moderator.",
		})
	}

	authorName := security.SanitizePlainText(req.AuthorName, 100)
	authorEmail := security.SanitizePlainText(req.AuthorEmail, 254)
	content := security.SanitizePlainText(req.Content, 2000)
	replyToName := security.SanitizePlainText(req.ReplyToName, 100)

	if authorName == "" || content == "" {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Nama dan isi komentar wajib diisi.",
		})
	}

	if article.RequireCommentEmail && !security.ValidateEmail(authorEmail) {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Email yang valid wajib diisi untuk berkomentar pada artikel ini.",
		})
	}

	if req.ParentID != nil {
		var parentCount int64
		if err := h.db.Model(&models.Comment{}).
			Where("id = ? AND article_id = ?", *req.ParentID, article.ID).
			Count(&parentCount).Error; err != nil || parentCount == 0 {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Komentar induk tidak valid untuk artikel ini.",
			})
		}
	}

	isApproved := true
	if article.RequireCommentApproval {
		isApproved = false
	}

	comment := models.Comment{
		ArticleID:   article.ID,
		ParentID:    req.ParentID,
		AuthorName:  authorName,
		AuthorEmail: authorEmail,
		Content:     content,
		IsApproved:  isApproved,
		ReplyToName: replyToName,
		CreatedAt:   time.Now().UTC(),
	}

	if err := h.db.Create(&comment).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menyimpan komentar.",
		})
	}

	msg := "Komentar berhasil dikirim."
	if !isApproved {
		msg = "Komentar berhasil dikirim dan menunggu persetujuan moderator."
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": msg,
		"data":    comment,
	})
}

func (h *ArticleHandler) GetAdminComments(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	limit := 100
	if lStr := strings.TrimSpace(c.Query("limit")); lStr != "" {
		if lVal, err := strconv.Atoi(lStr); err == nil && lVal > 0 && lVal <= 200 {
			limit = lVal
		}
	}
	var comments []models.Comment
	if err := h.db.Order("created_at desc").Limit(limit).Find(&comments).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memuat daftar komentar.",
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data":    comments,
	})
}

func (h *ArticleHandler) ApproveComment(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	id := c.Params("id")
	res := h.db.Model(&models.Comment{}).Where("id = ?", id).Update("is_approved", true)
	if res.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menyetujui komentar.",
		})
	}
	if res.RowsAffected == 0 {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Komentar tidak ditemukan.",
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Komentar berhasil disetujui.",
	})
}

func (h *ArticleHandler) DeleteComment(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	id := c.Params("id")
	res := h.db.Delete(&models.Comment{}, id)
	if res.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menghapus komentar.",
		})
	}
	if res.RowsAffected == 0 {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Komentar tidak ditemukan.",
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Komentar berhasil dihapus.",
	})
}
