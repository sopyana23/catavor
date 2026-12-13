package handlers

import (
	"encoding/json"
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

var telegramChatIDRegex = regexp.MustCompile(`^(-[0-9]{5,25}|@[A-Za-z0-9_]{5,64})$`)

// TelegramAdminHandler manages dynamic Telegram bots, groups, forum topics,
// anti-spam routing configuration, and transactional outbox log monitoring.
type TelegramAdminHandler struct {
	cfg *config.Config
	db  *gorm.DB
}

// NewTelegramAdminHandler constructs the Platform Admin Telegram console handler.
func NewTelegramAdminHandler(cfg *config.Config, db *gorm.DB) *TelegramAdminHandler {
	return &TelegramAdminHandler{cfg: cfg, db: db}
}

// RegisterRoutes mounts all /telegram endpoints under the Platform Admin router group.
func (h *TelegramAdminHandler) RegisterRoutes(adminApi fiber.Router, cfg *config.Config) {
	tg := adminApi.Group("/telegram")
	readGuard := middleware.RequireAnyPermission(cfg, "system:settings:manage", "system:automation:manage", "system:automation:view")
	writeGuard := middleware.RequireAnyPermission(cfg, "system:settings:manage", "system:automation:manage")

	tg.Get("/overview", readGuard, h.GetOverview)
	tg.Get("/logs", readGuard, h.ListOutboxLogs)
	tg.Get("/backup-runs", readGuard, h.ListBackupRuns)

	tg.Post("/bots", writeGuard, h.CreateBot)
	tg.Put("/bots/:id", writeGuard, h.UpdateBot)
	tg.Post("/bots/:id/verify", writeGuard, h.VerifyBot)
	tg.Delete("/bots/:id", writeGuard, h.DeleteBot)

	tg.Post("/groups", writeGuard, h.CreateGroup)
	tg.Put("/groups/:id", writeGuard, h.UpdateGroup)
	tg.Delete("/groups/:id", writeGuard, h.DeleteGroup)

	tg.Post("/topics", writeGuard, h.CreateTopic)
	tg.Put("/topics/:id", writeGuard, h.UpdateTopic)
	tg.Delete("/topics/:id", writeGuard, h.DeleteTopic)

	tg.Post("/test-send", writeGuard, h.TestSend)
	tg.Post("/import-env", writeGuard, h.ImportEnv)

	tg.Put("/backup-policy", writeGuard, h.UpdateBackupPolicy)
	tg.Post("/backup-check", writeGuard, h.TriggerBackupCheck)

	tg.Post("/logs/retry-failed", writeGuard, h.RetryFailedLogs)
	tg.Post("/logs/purge", writeGuard, h.PurgeLogs)
	tg.Post("/logs/:id/retry", writeGuard, h.RetryLog)
	tg.Post("/logs/:id/cancel", writeGuard, h.CancelLog)
}

func (h *TelegramAdminHandler) keyMaterial() string {
	if h.cfg == nil {
		return security.ResolveTelegramKeyMaterial("", "")
	}
	return security.ResolveTelegramKeyMaterial(h.cfg.MFAEncryptionKey, h.cfg.JWTSecret)
}

func telegramActorFromCtx(c *fiber.Ctx) (*uint, string, string, string) {
	if u, ok := c.Locals("user").(*models.User); ok && u != nil {
		id := u.ID
		name := strings.TrimSpace(u.Name)
		if name == "" {
			name = u.Email
		}
		role := strings.TrimSpace(u.PlatformRole)
		if role == "" {
			role = "superadmin"
		}
		return &id, role, name, u.Email
	}
	return nil, "superadmin", "Admin Pengelola", ""
}

func (h *TelegramAdminHandler) audit(c *fiber.Ctx, action, entityType string, entityID *uint, entityTitle, description string, changes map[string]interface{}) {
	actorID, role, name, email := telegramActorFromCtx(c)
	services.RecordActivity(services.RecordActivityParams{
		DB:          h.db,
		UserID:      actorID,
		ActorRole:   role,
		ActorName:   name,
		ActorEmail:  email,
		Action:      action,
		Category:    "superadmin",
		EntityType:  entityType,
		EntityID:    entityID,
		EntityTitle: entityTitle,
		Description: description,
		Changes:     changes,
		IPAddress:   c.IP(),
		UserAgent:   security.SanitizePlainText(c.Get("User-Agent"), 400),
	})
}

type telegramBotDTO struct {
	ID             uint       `json:"id"`
	Name           string     `json:"name"`
	BotUsername    string     `json:"bot_username"`
	TokenMasked    string     `json:"token_masked"`
	Description    string     `json:"description"`
	IsActive       bool       `json:"is_active"`
	LastVerifiedAt *time.Time `json:"last_verified_at,omitempty"`
	LastError      string     `json:"last_error"`
	CreatedAt      time.Time  `json:"created_at"`
	UpdatedAt      time.Time  `json:"updated_at"`
	GroupsCount    int64      `json:"groups_count"`
	TopicsCount    int64      `json:"topics_count"`
	Sent24h        int64      `json:"sent_24h"`
	QueuedCount    int64      `json:"queued_count"`
	Failed24h      int64      `json:"failed_24h"`
}

type telegramGroupDTO struct {
	ID               uint       `json:"id"`
	DefaultBotID     uint       `json:"default_bot_id"`
	DefaultBotName   string     `json:"default_bot_name"`
	Name             string     `json:"name"`
	ChatID           string     `json:"chat_id"`
	ChatType         string     `json:"chat_type"`
	IsForum          bool       `json:"is_forum"`
	MinIntervalMs    int        `json:"min_interval_ms"`
	RateLimitedUntil *time.Time `json:"rate_limited_until,omitempty"`
	IsActive         bool       `json:"is_active"`
	CreatedAt        time.Time  `json:"created_at"`
	UpdatedAt        time.Time  `json:"updated_at"`
	TopicsCount      int64      `json:"topics_count"`
	Sent24h          int64      `json:"sent_24h"`
	QueuedCount      int64      `json:"queued_count"`
	Failed24h        int64      `json:"failed_24h"`
}

type telegramTopicDTO struct {
	ID               uint      `json:"id"`
	GroupID          uint      `json:"group_id"`
	GroupName        string    `json:"group_name"`
	ChatID           string    `json:"chat_id"`
	BotOverrideID    *uint     `json:"bot_override_id,omitempty"`
	EffectiveBotID   uint      `json:"effective_bot_id"`
	EffectiveBotName string    `json:"effective_bot_name"`
	Name             string    `json:"name"`
	ThreadID         int       `json:"thread_id"`
	EventCategories  []string  `json:"event_categories"`
	DispatchMode     string    `json:"dispatch_mode"`
	BurstWindowSec   int       `json:"burst_window_sec"`
	MinSeverity      string    `json:"min_severity"`
	IsActive         bool      `json:"is_active"`
	CreatedAt        time.Time `json:"created_at"`
	UpdatedAt        time.Time `json:"updated_at"`
	Sent24h          int64     `json:"sent_24h"`
	QueuedCount      int64     `json:"queued_count"`
	Failed24h        int64     `json:"failed_24h"`
}

type telegramOutboxLogDTO struct {
	ID                  uint64                       `json:"id"`
	BotID               *uint                        `json:"bot_id,omitempty"`
	BotNameSnapshot     string                       `json:"bot_name_snapshot"`
	BotUsernameSnapshot string                       `json:"bot_username_snapshot"`
	GroupID             *uint                        `json:"group_id,omitempty"`
	GroupNameSnapshot   string                       `json:"group_name_snapshot"`
	ChatIDSnapshot      string                       `json:"chat_id_snapshot"`
	TopicID             *uint                        `json:"topic_id,omitempty"`
	TopicNameSnapshot   string                       `json:"topic_name_snapshot"`
	ThreadIDSnapshot    int                          `json:"thread_id_snapshot"`
	EventCategory       string                       `json:"event_category"`
	EventCategoryLabel  string                       `json:"event_category_label"`
	EventKey            string                       `json:"event_key"`
	Severity            string                       `json:"severity"`
	DedupKey            string                       `json:"dedup_key,omitempty"`
	Title               string                       `json:"title"`
	MessageText         string                       `json:"message_text"`
	BatchCount          int                          `json:"batch_count"`
	BatchItems          []services.TelegramBatchItem `json:"batch_items"`
	Status              string                       `json:"status"`
	Attempts            int                          `json:"attempts"`
	MaxAttempts         int                          `json:"max_attempts"`
	HTTPStatus          int                          `json:"http_status"`
	TelegramMessageID   int64                        `json:"telegram_message_id"`
	RetryAfterSec       int                          `json:"retry_after_sec"`
	LastError           string                       `json:"last_error"`
	ScheduledAt         time.Time                    `json:"scheduled_at"`
	SentAt              *time.Time                   `json:"sent_at,omitempty"`
	CreatedAt           time.Time                    `json:"created_at"`
	UpdatedAt           time.Time                    `json:"updated_at"`
}

type entityCounters struct {
	sent24h   int64
	queued    int64
	failed24h int64
}

func (h *TelegramAdminHandler) GetOverview(c *fiber.Ctx) error {
	now := time.Now().UTC()
	since24h := now.Add(-24 * time.Hour)

	var bots []models.TelegramBot
	if err := h.db.Order("id ASC").Find(&bots).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memuat daftar bot Telegram.",
		})
	}
	var groups []models.TelegramGroup
	if err := h.db.Order("id ASC").Find(&groups).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memuat daftar grup Telegram.",
		})
	}
	var topics []models.TelegramTopic
	if err := h.db.Order("group_id ASC, thread_id ASC, id ASC").Find(&topics).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memuat daftar topik Telegram.",
		})
	}

	botNameByID := make(map[uint]string, len(bots))
	activeBots := 0
	for _, b := range bots {
		botNameByID[b.ID] = b.Name
		if b.IsActive {
			activeBots++
		}
	}

	groupByID := make(map[uint]models.TelegramGroup, len(groups))
	groupsPerBot := make(map[uint]int64)
	for _, g := range groups {
		groupByID[g.ID] = g
		groupsPerBot[g.DefaultBotID]++
	}

	topicsPerGroup := make(map[uint]int64)
	topicsPerBot := make(map[uint]int64)
	for _, t := range topics {
		topicsPerGroup[t.GroupID]++
		if g, ok := groupByID[t.GroupID]; ok {
			effBot := g.DefaultBotID
			if t.BotOverrideID != nil && *t.BotOverrideID > 0 {
				effBot = *t.BotOverrideID
			}
			topicsPerBot[effBot]++
		}
	}

	// Aggregate recent outbox counts per bot/group/topic in a lightweight scan of relevant rows
	botStats := make(map[uint]*entityCounters)
	groupStats := make(map[uint]*entityCounters)
	topicStats := make(map[uint]*entityCounters)
	ensureCounter := func(m map[uint]*entityCounters, id uint) *entityCounters {
		if c, ok := m[id]; ok {
			return c
		}
		c := &entityCounters{}
		m[id] = c
		return c
	}

	type aggRow struct {
		BotID      *uint
		GroupID    *uint
		TopicID    *uint
		Status     string
		BatchCount int
		CreatedAt  time.Time
	}
	var recentLogs []aggRow
	_ = h.db.Model(&models.TelegramOutboxLog{}).
		Select("bot_id, group_id, topic_id, status, batch_count, created_at").
		Where("status IN ('queued', 'processing', 'rate_limited') OR created_at >= ?", since24h).
		Find(&recentLogs).Error

	var queuedNow, rateLimitedNow, sent24h, coalesced24h, failed24h int64
	for _, r := range recentLogs {
		isRecent := !r.CreatedAt.Before(since24h)
		switch r.Status {
		case "queued", "processing":
			queuedNow++
			if r.BotID != nil {
				ensureCounter(botStats, *r.BotID).queued++
			}
			if r.GroupID != nil {
				ensureCounter(groupStats, *r.GroupID).queued++
			}
			if r.TopicID != nil {
				ensureCounter(topicStats, *r.TopicID).queued++
			}
		case "rate_limited":
			rateLimitedNow++
			queuedNow++
			if r.BotID != nil {
				ensureCounter(botStats, *r.BotID).queued++
			}
			if r.GroupID != nil {
				ensureCounter(groupStats, *r.GroupID).queued++
			}
			if r.TopicID != nil {
				ensureCounter(topicStats, *r.TopicID).queued++
			}
		case "sent":
			if isRecent {
				sent24h++
				if r.BatchCount > 1 {
					coalesced24h += int64(r.BatchCount - 1)
				}
				if r.BotID != nil {
					ensureCounter(botStats, *r.BotID).sent24h++
				}
				if r.GroupID != nil {
					ensureCounter(groupStats, *r.GroupID).sent24h++
				}
				if r.TopicID != nil {
					ensureCounter(topicStats, *r.TopicID).sent24h++
				}
			}
		case "failed":
			if isRecent {
				failed24h++
				if r.BotID != nil {
					ensureCounter(botStats, *r.BotID).failed24h++
				}
				if r.GroupID != nil {
					ensureCounter(groupStats, *r.GroupID).failed24h++
				}
				if r.TopicID != nil {
					ensureCounter(topicStats, *r.TopicID).failed24h++
				}
			}
		}
	}

	botDTOs := make([]telegramBotDTO, 0, len(bots))
	for _, b := range bots {
		st := botStats[b.ID]
		if st == nil {
			st = &entityCounters{}
		}
		botDTOs = append(botDTOs, telegramBotDTO{
			ID:             b.ID,
			Name:           b.Name,
			BotUsername:    b.BotUsername,
			TokenMasked:    b.TokenMasked,
			Description:    b.Description,
			IsActive:       b.IsActive,
			LastVerifiedAt: b.LastVerifiedAt,
			LastError:      b.LastError,
			CreatedAt:      b.CreatedAt,
			UpdatedAt:      b.UpdatedAt,
			GroupsCount:    groupsPerBot[b.ID],
			TopicsCount:    topicsPerBot[b.ID],
			Sent24h:        st.sent24h,
			QueuedCount:    st.queued,
			Failed24h:      st.failed24h,
		})
	}

	groupDTOs := make([]telegramGroupDTO, 0, len(groups))
	for _, g := range groups {
		st := groupStats[g.ID]
		if st == nil {
			st = &entityCounters{}
		}
		groupDTOs = append(groupDTOs, telegramGroupDTO{
			ID:               g.ID,
			DefaultBotID:     g.DefaultBotID,
			DefaultBotName:   botNameByID[g.DefaultBotID],
			Name:             g.Name,
			ChatID:           g.ChatID,
			ChatType:         g.ChatType,
			IsForum:          g.IsForum,
			MinIntervalMs:    g.MinIntervalMs,
			RateLimitedUntil: g.RateLimitedUntil,
			IsActive:         g.IsActive,
			CreatedAt:        g.CreatedAt,
			UpdatedAt:        g.UpdatedAt,
			TopicsCount:      topicsPerGroup[g.ID],
			Sent24h:          st.sent24h,
			QueuedCount:      st.queued,
			Failed24h:        st.failed24h,
		})
	}

	topicDTOs := make([]telegramTopicDTO, 0, len(topics))
	for _, t := range topics {
		g := groupByID[t.GroupID]
		effBotID := g.DefaultBotID
		if t.BotOverrideID != nil && *t.BotOverrideID > 0 {
			effBotID = *t.BotOverrideID
		}
		var cats []string
		if len(t.EventCategories) > 0 {
			_ = json.Unmarshal(t.EventCategories, &cats)
		}
		cats = services.NormalizeTelegramEventCategories(cats)
		st := topicStats[t.ID]
		if st == nil {
			st = &entityCounters{}
		}
		topicDTOs = append(topicDTOs, telegramTopicDTO{
			ID:               t.ID,
			GroupID:          t.GroupID,
			GroupName:        g.Name,
			ChatID:           g.ChatID,
			BotOverrideID:    t.BotOverrideID,
			EffectiveBotID:   effBotID,
			EffectiveBotName: botNameByID[effBotID],
			Name:             t.Name,
			ThreadID:         t.ThreadID,
			EventCategories:  cats,
			DispatchMode:     t.DispatchMode,
			BurstWindowSec:   t.BurstWindowSec,
			MinSeverity:      services.NormalizeTelegramMinSeverity(t.MinSeverity),
			IsActive:         t.IsActive,
			CreatedAt:        t.CreatedAt,
			UpdatedAt:        t.UpdatedAt,
			Sent24h:          st.sent24h,
			QueuedCount:      st.queued,
			Failed24h:        st.failed24h,
		})
	}

	backupCompliance, _ := services.EvaluateDatabaseBackupCompliance(h.db, now, false)

	return c.JSON(fiber.Map{
		"success": true,
		"data": fiber.Map{
			"bots":   botDTOs,
			"groups": groupDTOs,
			"topics": topicDTOs,
			"metrics": fiber.Map{
				"total_bots":            len(bots),
				"active_bots":           activeBots,
				"total_groups":          len(groups),
				"total_topics":          len(topics),
				"queued_now":            queuedNow,
				"rate_limited_now":      rateLimitedNow,
				"sent_24h":              sent24h,
				"coalesced_events_24h":  coalesced24h,
				"failed_24h":            failed24h,
				"retention_days":        services.DefaultTelegramSentRetention,
				"failed_retention_days": services.DefaultTelegramFailedRetention,
			},
			"event_catalog":        services.TelegramEventCatalog(),
			"env_import_available": services.HasLegacyTelegramEnvConfig(),
			"backup_compliance":    backupCompliance,
		},
	})
}

func (h *TelegramAdminHandler) CreateBot(c *fiber.Ctx) error {
	var req struct {
		Name         string `json:"name"`
		BotToken     string `json:"bot_token"`
		BotUsername  string `json:"bot_username"`
		Description  string `json:"description"`
		IsActive     *bool  `json:"is_active"`
		VerifyOnline bool   `json:"verify_online"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Format payload bot tidak valid."})
	}
	name := security.SanitizePlainText(req.Name, 120)
	if name == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Nama bot wajib diisi."})
	}
	rawToken := strings.TrimSpace(req.BotToken)
	if err := security.ValidateTelegramBotTokenFormat(rawToken); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Format token bot Telegram tidak valid (contoh: 123456789:AAH...)."})
	}

	enc, masked, fp, err := security.SealTelegramBotToken(h.keyMaterial(), rawToken)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Gagal mengenkripsi token bot Telegram."})
	}

	var existing int64
	_ = h.db.Model(&models.TelegramBot{}).Where("token_fingerprint = ?", fp).Count(&existing).Error
	if existing > 0 {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{"success": false, "message": "Token bot Telegram ini sudah terdaftar sebelumnya."})
	}

	username := strings.TrimPrefix(security.SanitizePlainText(req.BotUsername, 120), "@")
	var verifiedAt *time.Time
	lastErr := ""
	if req.VerifyOnline {
		if onlineUser, verifyErr := services.VerifyTelegramBotTokenOnline(rawToken); verifyErr == nil {
			nowV := time.Now().UTC()
			verifiedAt = &nowV
			if onlineUser != "" {
				username = onlineUser
			}
		} else {
			lastErr = verifyErr.Error()
		}
	}

	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}
	now := time.Now().UTC()
	bot := models.TelegramBot{
		Name:             name,
		BotUsername:      username,
		TokenEncrypted:   enc,
		TokenMasked:      masked,
		TokenFingerprint: fp,
		Description:      security.SanitizePlainText(req.Description, 255),
		IsActive:         isActive,
		LastVerifiedAt:   verifiedAt,
		LastError:        lastErr,
		CreatedAt:        now,
		UpdatedAt:        now,
	}
	if err := h.db.Create(&bot).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal menyimpan bot Telegram baru."})
	}

	services.InvalidateTelegramRoutingCache()
	bid := bot.ID
	h.audit(c, "telegram.bot_create", "telegram_bot", &bid, bot.Name, fmt.Sprintf("Menambahkan bot Telegram %s (%s)", bot.Name, bot.TokenMasked), map[string]interface{}{
		"bot_id":       bot.ID,
		"bot_username": bot.BotUsername,
		"token_masked": bot.TokenMasked,
		"is_active":    bot.IsActive,
	})

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success": true,
		"message": "Bot Telegram berhasil didaftarkan.",
		"data": telegramBotDTO{
			ID:             bot.ID,
			Name:           bot.Name,
			BotUsername:    bot.BotUsername,
			TokenMasked:    bot.TokenMasked,
			Description:    bot.Description,
			IsActive:       bot.IsActive,
			LastVerifiedAt: bot.LastVerifiedAt,
			LastError:      bot.LastError,
			CreatedAt:      bot.CreatedAt,
			UpdatedAt:      bot.UpdatedAt,
		},
	})
}

func (h *TelegramAdminHandler) UpdateBot(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 64)
	if err != nil || id == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "ID bot tidak valid."})
	}
	var bot models.TelegramBot
	if err := h.db.First(&bot, uint(id)).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"success": false, "message": "Bot Telegram tidak ditemukan."})
	}

	var req struct {
		Name         *string `json:"name"`
		BotToken     string  `json:"bot_token"`
		BotUsername  *string `json:"bot_username"`
		Description  *string `json:"description"`
		IsActive     *bool   `json:"is_active"`
		VerifyOnline bool    `json:"verify_online"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Format payload ubah bot tidak valid."})
	}

	updates := map[string]interface{}{
		"updated_at": time.Now().UTC(),
	}
	if req.Name != nil {
		cleanName := security.SanitizePlainText(*req.Name, 120)
		if cleanName == "" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Nama bot tidak boleh kosong."})
		}
		updates["name"] = cleanName
		bot.Name = cleanName
	}
	if req.BotUsername != nil {
		cleanUser := strings.TrimPrefix(security.SanitizePlainText(*req.BotUsername, 120), "@")
		updates["bot_username"] = cleanUser
		bot.BotUsername = cleanUser
	}
	if req.Description != nil {
		cleanDesc := security.SanitizePlainText(*req.Description, 255)
		updates["description"] = cleanDesc
		bot.Description = cleanDesc
	}
	if req.IsActive != nil {
		updates["is_active"] = *req.IsActive
		bot.IsActive = *req.IsActive
	}

	tokenRotated := false
	rawToken := strings.TrimSpace(req.BotToken)
	if rawToken != "" {
		if err := security.ValidateTelegramBotTokenFormat(rawToken); err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Format token bot Telegram baru tidak valid."})
		}
		enc, masked, fp, sealErr := security.SealTelegramBotToken(h.keyMaterial(), rawToken)
		if sealErr != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Gagal mengenkripsi token bot baru."})
		}
		var dup int64
		_ = h.db.Model(&models.TelegramBot{}).Where("token_fingerprint = ? AND id <> ?", fp, bot.ID).Count(&dup).Error
		if dup > 0 {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{"success": false, "message": "Token bot tersebut sudah dipakai oleh bot lain."})
		}
		updates["token_encrypted"] = enc
		updates["token_masked"] = masked
		updates["token_fingerprint"] = fp
		updates["last_error"] = ""
		bot.TokenMasked = masked
		bot.LastError = ""
		tokenRotated = true

		if req.VerifyOnline {
			if onlineUser, verifyErr := services.VerifyTelegramBotTokenOnline(rawToken); verifyErr == nil {
				nowV := time.Now().UTC()
				updates["last_verified_at"] = &nowV
				bot.LastVerifiedAt = &nowV
				if onlineUser != "" {
					updates["bot_username"] = onlineUser
					bot.BotUsername = onlineUser
				}
			} else {
				updates["last_error"] = verifyErr.Error()
				bot.LastError = verifyErr.Error()
			}
		}
	}

	if err := h.db.Model(&models.TelegramBot{}).Where("id = ?", bot.ID).Updates(updates).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal memperbarui bot Telegram."})
	}

	services.InvalidateTelegramRoutingCache()
	bid := bot.ID
	h.audit(c, "telegram.bot_update", "telegram_bot", &bid, bot.Name, fmt.Sprintf("Memperbarui konfigurasi bot %s", bot.Name), map[string]interface{}{
		"bot_id":        bot.ID,
		"token_rotated": tokenRotated,
		"token_masked":  bot.TokenMasked,
		"is_active":     bot.IsActive,
	})

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Konfigurasi bot Telegram berhasil diperbarui.",
		"data": telegramBotDTO{
			ID:             bot.ID,
			Name:           bot.Name,
			BotUsername:    bot.BotUsername,
			TokenMasked:    bot.TokenMasked,
			Description:    bot.Description,
			IsActive:       bot.IsActive,
			LastVerifiedAt: bot.LastVerifiedAt,
			LastError:      bot.LastError,
			CreatedAt:      bot.CreatedAt,
			UpdatedAt:      time.Now().UTC(),
		},
	})
}

func (h *TelegramAdminHandler) VerifyBot(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 64)
	if err != nil || id == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "ID bot tidak valid."})
	}
	var bot models.TelegramBot
	if err := h.db.First(&bot, uint(id)).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"success": false, "message": "Bot Telegram tidak ditemukan."})
	}
	plainToken, err := security.OpenTelegramBotToken(h.keyMaterial(), bot.TokenEncrypted)
	if err != nil {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{"success": false, "message": "Token terenkripsi tidak dapat dibuka. Silakan perbarui token bot."})
	}
	now := time.Now().UTC()
	username, verifyErr := services.VerifyTelegramBotTokenOnline(plainToken)
	if verifyErr != nil {
		_ = h.db.Model(&models.TelegramBot{}).Where("id = ?", bot.ID).Updates(map[string]interface{}{
			"last_error": verifyErr.Error(),
			"updated_at": now,
		}).Error
		return c.Status(fiber.StatusBadGateway).JSON(fiber.Map{
			"success": false,
			"message": verifyErr.Error(),
		})
	}

	updates := map[string]interface{}{
		"last_verified_at": &now,
		"last_error":       "",
		"updated_at":       now,
	}
	if username != "" {
		updates["bot_username"] = username
		bot.BotUsername = username
	}
	_ = h.db.Model(&models.TelegramBot{}).Where("id = ?", bot.ID).Updates(updates).Error
	services.InvalidateTelegramRoutingCache()

	return c.JSON(fiber.Map{
		"success": true,
		"message": fmt.Sprintf("Koneksi Telegram API aktif (@%s).", bot.BotUsername),
		"data": fiber.Map{
			"id":               bot.ID,
			"bot_username":     bot.BotUsername,
			"last_verified_at": now,
		},
	})
}

func (h *TelegramAdminHandler) DeleteBot(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 64)
	if err != nil || id == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "ID bot tidak valid."})
	}
	var bot models.TelegramBot
	if err := h.db.First(&bot, uint(id)).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"success": false, "message": "Bot Telegram tidak ditemukan."})
	}

	var refGroups int64
	_ = h.db.Model(&models.TelegramGroup{}).Where("default_bot_id = ?", bot.ID).Count(&refGroups).Error
	if refGroups > 0 {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{
			"success": false,
			"message": fmt.Sprintf("Bot ini masih menjadi bot default untuk %d grup. Pindahkan bot default grup tersebut terlebih dahulu sebelum menghapus.", refGroups),
		})
	}

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&models.TelegramTopic{}).Where("bot_override_id = ?", bot.ID).Update("bot_override_id", nil).Error; err != nil {
			return err
		}
		if err := tx.Model(&models.TelegramOutboxLog{}).Where("bot_id = ?", bot.ID).Update("bot_id", nil).Error; err != nil {
			return err
		}
		return tx.Delete(&bot).Error
	}); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal menghapus bot Telegram."})
	}

	services.InvalidateTelegramRoutingCache()
	bid := bot.ID
	h.audit(c, "telegram.bot_delete", "telegram_bot", &bid, bot.Name, fmt.Sprintf("Menghapus bot Telegram %s", bot.Name), map[string]interface{}{
		"bot_id":       bot.ID,
		"token_masked": bot.TokenMasked,
	})
	return c.JSON(fiber.Map{"success": true, "message": "Bot Telegram berhasil dihapus."})
}

func (h *TelegramAdminHandler) CreateGroup(c *fiber.Ctx) error {
	var req struct {
		DefaultBotID           uint     `json:"default_bot_id"`
		Name                   string   `json:"name"`
		ChatID                 string   `json:"chat_id"`
		ChatType               string   `json:"chat_type"`
		IsForum                *bool    `json:"is_forum"`
		MinIntervalMs          int      `json:"min_interval_ms"`
		IsActive               *bool    `json:"is_active"`
		AutoCreateGeneralTopic bool     `json:"auto_create_general_topic"`
		InitialEventCategories []string `json:"initial_event_categories"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Format payload grup tidak valid."})
	}
	name := security.SanitizePlainText(req.Name, 140)
	chatID := strings.TrimSpace(req.ChatID)
	if name == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Nama grup Telegram wajib diisi."})
	}
	if !telegramChatIDRegex.MatchString(chatID) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Format Chat ID tidak valid. Gunakan angka negatif (contoh: -1001234567890) atau @username_channel."})
	}
	var bot models.TelegramBot
	if err := h.db.First(&bot, req.DefaultBotID).Error; err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Bot default yang dipilih tidak ditemukan."})
	}
	var dup int64
	_ = h.db.Model(&models.TelegramGroup{}).Where("chat_id = ?", chatID).Count(&dup).Error
	if dup > 0 {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{"success": false, "message": "Chat ID grup Telegram ini sudah terdaftar."})
	}

	chatType := strings.ToLower(strings.TrimSpace(req.ChatType))
	if chatType != "group" && chatType != "channel" {
		chatType = "supergroup"
	}
	minInterval := req.MinIntervalMs
	if minInterval <= 0 {
		minInterval = services.DefaultTelegramGroupIntervalMs
	}
	if minInterval < services.MinTelegramGroupIntervalMs {
		minInterval = services.MinTelegramGroupIntervalMs
	}
	if minInterval > services.MaxTelegramGroupIntervalMs {
		minInterval = services.MaxTelegramGroupIntervalMs
	}
	isForum := true
	if req.IsForum != nil {
		isForum = *req.IsForum
	}
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	now := time.Now().UTC()
	grp := models.TelegramGroup{
		DefaultBotID:  bot.ID,
		Name:          name,
		ChatID:        chatID,
		ChatType:      chatType,
		IsForum:       isForum,
		MinIntervalMs: minInterval,
		IsActive:      isActive,
		CreatedAt:     now,
		UpdatedAt:     now,
	}

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&grp).Error; err != nil {
			return err
		}
		if req.AutoCreateGeneralTopic {
			cats := services.NormalizeTelegramEventCategories(req.InitialEventCategories)
			if len(cats) == 0 {
				cats = []string{services.TelegramCatTransaction, services.TelegramCatSystemError}
			}
			rawCats, _ := json.Marshal(cats)
			generalTopic := models.TelegramTopic{
				GroupID:         grp.ID,
				Name:            "General (Utama)",
				ThreadID:        0,
				EventCategories: datatypes.JSON(rawCats),
				DispatchMode:    services.TelegramDispatchSmartDigest,
				BurstWindowSec:  services.DefaultTelegramBurstWindowSec,
				MinSeverity:     services.TelegramSeverityInfo,
				IsActive:        true,
				CreatedAt:       now,
				UpdatedAt:       now,
			}
			if err := tx.Create(&generalTopic).Error; err != nil {
				return err
			}
		}
		return nil
	}); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal menyimpan grup Telegram baru."})
	}

	services.InvalidateTelegramRoutingCache()
	gid := grp.ID
	h.audit(c, "telegram.group_create", "telegram_group", &gid, grp.Name, fmt.Sprintf("Menambahkan grup Telegram %s (%s)", grp.Name, grp.ChatID), map[string]interface{}{
		"group_id":        grp.ID,
		"chat_id":         grp.ChatID,
		"default_bot_id":  grp.DefaultBotID,
		"min_interval_ms": grp.MinIntervalMs,
	})

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success": true,
		"message": "Grup Telegram berhasil ditambahkan.",
		"data": telegramGroupDTO{
			ID:             grp.ID,
			DefaultBotID:   grp.DefaultBotID,
			DefaultBotName: bot.Name,
			Name:           grp.Name,
			ChatID:         grp.ChatID,
			ChatType:       grp.ChatType,
			IsForum:        grp.IsForum,
			MinIntervalMs:  grp.MinIntervalMs,
			IsActive:       grp.IsActive,
			CreatedAt:      grp.CreatedAt,
			UpdatedAt:      grp.UpdatedAt,
		},
	})
}

func (h *TelegramAdminHandler) UpdateGroup(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 64)
	if err != nil || id == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "ID grup tidak valid."})
	}
	var grp models.TelegramGroup
	if err := h.db.First(&grp, uint(id)).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"success": false, "message": "Grup Telegram tidak ditemukan."})
	}

	var req struct {
		DefaultBotID  *uint   `json:"default_bot_id"`
		Name          *string `json:"name"`
		ChatID        *string `json:"chat_id"`
		ChatType      *string `json:"chat_type"`
		IsForum       *bool   `json:"is_forum"`
		MinIntervalMs *int    `json:"min_interval_ms"`
		IsActive      *bool   `json:"is_active"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Format payload ubah grup tidak valid."})
	}

	updates := map[string]interface{}{"updated_at": time.Now().UTC()}
	if req.DefaultBotID != nil {
		var bot models.TelegramBot
		if err := h.db.First(&bot, *req.DefaultBotID).Error; err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Bot default tidak ditemukan."})
		}
		updates["default_bot_id"] = bot.ID
		grp.DefaultBotID = bot.ID
	}
	if req.Name != nil {
		cleanName := security.SanitizePlainText(*req.Name, 140)
		if cleanName == "" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Nama grup tidak boleh kosong."})
		}
		updates["name"] = cleanName
		grp.Name = cleanName
	}
	if req.ChatID != nil {
		cleanChat := strings.TrimSpace(*req.ChatID)
		if !telegramChatIDRegex.MatchString(cleanChat) {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Format Chat ID Telegram tidak valid."})
		}
		var dup int64
		_ = h.db.Model(&models.TelegramGroup{}).Where("chat_id = ? AND id <> ?", cleanChat, grp.ID).Count(&dup).Error
		if dup > 0 {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{"success": false, "message": "Chat ID tersebut sudah terdaftar pada grup lain."})
		}
		updates["chat_id"] = cleanChat
		grp.ChatID = cleanChat
	}
	if req.ChatType != nil {
		ct := strings.ToLower(strings.TrimSpace(*req.ChatType))
		if ct != "group" && ct != "channel" {
			ct = "supergroup"
		}
		updates["chat_type"] = ct
		grp.ChatType = ct
	}
	if req.IsForum != nil {
		updates["is_forum"] = *req.IsForum
		grp.IsForum = *req.IsForum
	}
	if req.MinIntervalMs != nil {
		v := *req.MinIntervalMs
		if v < services.MinTelegramGroupIntervalMs {
			v = services.MinTelegramGroupIntervalMs
		}
		if v > services.MaxTelegramGroupIntervalMs {
			v = services.MaxTelegramGroupIntervalMs
		}
		updates["min_interval_ms"] = v
		grp.MinIntervalMs = v
	}
	if req.IsActive != nil {
		updates["is_active"] = *req.IsActive
		grp.IsActive = *req.IsActive
	}

	if err := h.db.Model(&models.TelegramGroup{}).Where("id = ?", grp.ID).Updates(updates).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal memperbarui grup Telegram."})
	}

	services.InvalidateTelegramRoutingCache()
	gid := grp.ID
	h.audit(c, "telegram.group_update", "telegram_group", &gid, grp.Name, fmt.Sprintf("Memperbarui grup Telegram %s (%s)", grp.Name, grp.ChatID), map[string]interface{}{
		"group_id":        grp.ID,
		"chat_id":         grp.ChatID,
		"default_bot_id":  grp.DefaultBotID,
		"min_interval_ms": grp.MinIntervalMs,
		"is_active":       grp.IsActive,
	})
	return c.JSON(fiber.Map{"success": true, "message": "Grup Telegram berhasil diperbarui.", "data": grp})
}

func (h *TelegramAdminHandler) DeleteGroup(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 64)
	if err != nil || id == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "ID grup tidak valid."})
	}
	var grp models.TelegramGroup
	if err := h.db.First(&grp, uint(id)).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"success": false, "message": "Grup Telegram tidak ditemukan."})
	}

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		var topicIDs []uint
		_ = tx.Model(&models.TelegramTopic{}).Where("group_id = ?", grp.ID).Pluck("id", &topicIDs).Error
		if len(topicIDs) > 0 {
			if err := tx.Model(&models.TelegramOutboxLog{}).Where("topic_id IN ?", topicIDs).Update("topic_id", nil).Error; err != nil {
				return err
			}
			if err := tx.Where("group_id = ?", grp.ID).Delete(&models.TelegramTopic{}).Error; err != nil {
				return err
			}
		}
		if err := tx.Model(&models.TelegramOutboxLog{}).Where("group_id = ?", grp.ID).Update("group_id", nil).Error; err != nil {
			return err
		}
		return tx.Delete(&grp).Error
	}); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal menghapus grup Telegram."})
	}

	services.InvalidateTelegramRoutingCache()
	gid := grp.ID
	h.audit(c, "telegram.group_delete", "telegram_group", &gid, grp.Name, fmt.Sprintf("Menghapus grup Telegram %s (%s)", grp.Name, grp.ChatID), map[string]interface{}{
		"group_id": grp.ID,
		"chat_id":  grp.ChatID,
	})
	return c.JSON(fiber.Map{"success": true, "message": "Grup Telegram dan topiknya berhasil dihapus (riwayat log tetap terjaga)."})
}

func (h *TelegramAdminHandler) CreateTopic(c *fiber.Ctx) error {
	var req struct {
		GroupID         uint     `json:"group_id"`
		BotOverrideID   *uint    `json:"bot_override_id"`
		Name            string   `json:"name"`
		ThreadID        int      `json:"thread_id"`
		EventCategories []string `json:"event_categories"`
		DispatchMode    string   `json:"dispatch_mode"`
		BurstWindowSec  int      `json:"burst_window_sec"`
		MinSeverity     string   `json:"min_severity"`
		IsActive        *bool    `json:"is_active"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Format payload topik tidak valid."})
	}
	name := security.SanitizePlainText(req.Name, 140)
	if name == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Nama topik Telegram wajib diisi."})
	}
	if req.ThreadID < 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Thread ID tidak boleh bernilai negatif (gunakan 0 untuk General)."})
	}
	var grp models.TelegramGroup
	if err := h.db.First(&grp, req.GroupID).Error; err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Grup Telegram yang dipilih tidak ditemukan."})
	}
	var botOverride *uint
	if req.BotOverrideID != nil && *req.BotOverrideID > 0 {
		var bot models.TelegramBot
		if err := h.db.First(&bot, *req.BotOverrideID).Error; err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Bot override yang dipilih tidak ditemukan."})
		}
		bid := bot.ID
		botOverride = &bid
	}

	var dup int64
	_ = h.db.Model(&models.TelegramTopic{}).Where("group_id = ? AND thread_id = ?", grp.ID, req.ThreadID).Count(&dup).Error
	if dup > 0 {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{"success": false, "message": fmt.Sprintf("Topik dengan Thread ID %d sudah terdaftar di grup %s.", req.ThreadID, grp.Name)})
	}

	cats := services.NormalizeTelegramEventCategories(req.EventCategories)
	rawCats, _ := json.Marshal(cats)
	mode := strings.ToLower(strings.TrimSpace(req.DispatchMode))
	if mode != services.TelegramDispatchInstantPaced {
		mode = services.TelegramDispatchSmartDigest
	}
	burstSec := req.BurstWindowSec
	if burstSec <= 0 {
		burstSec = services.DefaultTelegramBurstWindowSec
	}
	if burstSec < services.MinTelegramBurstWindowSec {
		burstSec = services.MinTelegramBurstWindowSec
	}
	if burstSec > services.MaxTelegramBurstWindowSec {
		burstSec = services.MaxTelegramBurstWindowSec
	}
	minSev := services.NormalizeTelegramMinSeverity(req.MinSeverity)
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	now := time.Now().UTC()
	topic := models.TelegramTopic{
		GroupID:         grp.ID,
		BotOverrideID:   botOverride,
		Name:            name,
		ThreadID:        req.ThreadID,
		EventCategories: datatypes.JSON(rawCats),
		DispatchMode:    mode,
		BurstWindowSec:  burstSec,
		MinSeverity:     minSev,
		IsActive:        isActive,
		CreatedAt:       now,
		UpdatedAt:       now,
	}
	if err := h.db.Create(&topic).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal menyimpan topik Telegram baru."})
	}

	services.InvalidateTelegramRoutingCache()
	tid := topic.ID
	h.audit(c, "telegram.topic_create", "telegram_topic", &tid, topic.Name, fmt.Sprintf("Menambahkan topik %s (Thread #%d) di grup %s", topic.Name, topic.ThreadID, grp.Name), map[string]interface{}{
		"topic_id":         topic.ID,
		"group_id":         grp.ID,
		"thread_id":        topic.ThreadID,
		"event_categories": cats,
		"dispatch_mode":    topic.DispatchMode,
		"min_severity":     topic.MinSeverity,
	})

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success": true,
		"message": "Topik routing Telegram berhasil ditambahkan.",
		"data": telegramTopicDTO{
			ID:              topic.ID,
			GroupID:         topic.GroupID,
			GroupName:       grp.Name,
			ChatID:          grp.ChatID,
			BotOverrideID:   topic.BotOverrideID,
			Name:            topic.Name,
			ThreadID:        topic.ThreadID,
			EventCategories: cats,
			DispatchMode:    topic.DispatchMode,
			BurstWindowSec:  topic.BurstWindowSec,
			MinSeverity:     topic.MinSeverity,
			IsActive:        topic.IsActive,
			CreatedAt:       topic.CreatedAt,
			UpdatedAt:       topic.UpdatedAt,
		},
	})
}

func (h *TelegramAdminHandler) UpdateTopic(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 64)
	if err != nil || id == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "ID topik tidak valid."})
	}
	var topic models.TelegramTopic
	if err := h.db.First(&topic, uint(id)).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"success": false, "message": "Topik Telegram tidak ditemukan."})
	}

	var req struct {
		GroupID          *uint     `json:"group_id"`
		BotOverrideID    *uint     `json:"bot_override_id"`
		ClearBotOverride bool      `json:"clear_bot_override"`
		Name             *string   `json:"name"`
		ThreadID         *int      `json:"thread_id"`
		EventCategories  *[]string `json:"event_categories"`
		DispatchMode     *string   `json:"dispatch_mode"`
		BurstWindowSec   *int      `json:"burst_window_sec"`
		MinSeverity      *string   `json:"min_severity"`
		IsActive         *bool     `json:"is_active"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Format payload ubah topik tidak valid."})
	}

	nextGroupID := topic.GroupID
	nextThreadID := topic.ThreadID
	updates := map[string]interface{}{"updated_at": time.Now().UTC()}

	if req.GroupID != nil && *req.GroupID > 0 {
		var grp models.TelegramGroup
		if err := h.db.First(&grp, *req.GroupID).Error; err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Grup tujuan tidak ditemukan."})
		}
		nextGroupID = grp.ID
		updates["group_id"] = grp.ID
	}
	if req.ThreadID != nil {
		if *req.ThreadID < 0 {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Thread ID tidak boleh bernilai negatif."})
		}
		nextThreadID = *req.ThreadID
		updates["thread_id"] = nextThreadID
	}
	var dup int64
	_ = h.db.Model(&models.TelegramTopic{}).Where("group_id = ? AND thread_id = ? AND id <> ?", nextGroupID, nextThreadID, topic.ID).Count(&dup).Error
	if dup > 0 {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{"success": false, "message": fmt.Sprintf("Topik dengan Thread ID %d sudah digunakan di grup tersebut.", nextThreadID)})
	}

	if req.ClearBotOverride {
		updates["bot_override_id"] = nil
		topic.BotOverrideID = nil
	} else if req.BotOverrideID != nil {
		if *req.BotOverrideID == 0 {
			updates["bot_override_id"] = nil
			topic.BotOverrideID = nil
		} else {
			var bot models.TelegramBot
			if err := h.db.First(&bot, *req.BotOverrideID).Error; err != nil {
				return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Bot override tidak ditemukan."})
			}
			bid := bot.ID
			updates["bot_override_id"] = &bid
			topic.BotOverrideID = &bid
		}
	}
	if req.Name != nil {
		cleanName := security.SanitizePlainText(*req.Name, 140)
		if cleanName == "" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Nama topik tidak boleh kosong."})
		}
		updates["name"] = cleanName
		topic.Name = cleanName
	}
	var cats []string
	if req.EventCategories != nil {
		cats = services.NormalizeTelegramEventCategories(*req.EventCategories)
		rawCats, _ := json.Marshal(cats)
		updates["event_categories"] = datatypes.JSON(rawCats)
		topic.EventCategories = datatypes.JSON(rawCats)
	}
	if req.DispatchMode != nil {
		mode := strings.ToLower(strings.TrimSpace(*req.DispatchMode))
		if mode != services.TelegramDispatchInstantPaced {
			mode = services.TelegramDispatchSmartDigest
		}
		updates["dispatch_mode"] = mode
		topic.DispatchMode = mode
	}
	if req.BurstWindowSec != nil {
		v := *req.BurstWindowSec
		if v < services.MinTelegramBurstWindowSec {
			v = services.MinTelegramBurstWindowSec
		}
		if v > services.MaxTelegramBurstWindowSec {
			v = services.MaxTelegramBurstWindowSec
		}
		updates["burst_window_sec"] = v
		topic.BurstWindowSec = v
	}
	if req.MinSeverity != nil {
		ms := services.NormalizeTelegramMinSeverity(*req.MinSeverity)
		updates["min_severity"] = ms
		topic.MinSeverity = ms
	}
	if req.IsActive != nil {
		updates["is_active"] = *req.IsActive
		topic.IsActive = *req.IsActive
	}

	if err := h.db.Model(&models.TelegramTopic{}).Where("id = ?", topic.ID).Updates(updates).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal memperbarui topik Telegram."})
	}

	services.InvalidateTelegramRoutingCache()
	tid := topic.ID
	h.audit(c, "telegram.topic_update", "telegram_topic", &tid, topic.Name, fmt.Sprintf("Memperbarui topik %s (Thread #%d)", topic.Name, nextThreadID), map[string]interface{}{
		"topic_id":         topic.ID,
		"group_id":         nextGroupID,
		"thread_id":        nextThreadID,
		"dispatch_mode":    topic.DispatchMode,
		"burst_window_sec": topic.BurstWindowSec,
		"min_severity":     services.NormalizeTelegramMinSeverity(topic.MinSeverity),
		"is_active":        topic.IsActive,
	})
	return c.JSON(fiber.Map{"success": true, "message": "Topik Telegram berhasil diperbarui."})
}

func (h *TelegramAdminHandler) DeleteTopic(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 64)
	if err != nil || id == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "ID topik tidak valid."})
	}
	var topic models.TelegramTopic
	if err := h.db.First(&topic, uint(id)).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"success": false, "message": "Topik Telegram tidak ditemukan."})
	}

	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&models.TelegramOutboxLog{}).Where("topic_id = ?", topic.ID).Update("topic_id", nil).Error; err != nil {
			return err
		}
		return tx.Delete(&topic).Error
	}); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal menghapus topik Telegram."})
	}

	services.InvalidateTelegramRoutingCache()
	tid := topic.ID
	h.audit(c, "telegram.topic_delete", "telegram_topic", &tid, topic.Name, fmt.Sprintf("Menghapus topik Telegram %s", topic.Name), map[string]interface{}{
		"topic_id": topic.ID,
		"group_id": topic.GroupID,
	})
	return c.JSON(fiber.Map{"success": true, "message": "Topik Telegram berhasil dihapus."})
}

func (h *TelegramAdminHandler) TestSend(c *fiber.Ctx) error {
	var req struct {
		TopicID uint   `json:"topic_id"`
		Message string `json:"message"`
	}
	if err := c.BodyParser(&req); err != nil || req.TopicID == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Pilih topik tujuan untuk mengirim pesan tes."})
	}
	_, _, actorName, _ := telegramActorFromCtx(c)
	entry, err := services.EnqueueTelegramTestMessage(h.db, req.TopicID, security.SanitizePlainText(req.Message, 1500), actorName)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": err.Error()})
	}
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success": true,
		"message": "Pesan tes tercatat di antrean database dan segera dikirim oleh worker anti-spam.",
		"data":    entry,
	})
}

func (h *TelegramAdminHandler) ImportEnv(c *fiber.Ctx) error {
	bots, groups, topics, err := services.ImportTelegramEnvToDB(h.db, h.keyMaterial())
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal mengimpor konfigurasi Telegram dari environment server."})
	}
	h.audit(c, "telegram.import_env", "telegram_bot", nil, "Import .env Telegram", fmt.Sprintf("Mengimpor %d bot, %d grup, %d topik dari konfigurasi .env", bots, groups, topics), map[string]interface{}{
		"bots_created":   bots,
		"groups_created": groups,
		"topics_created": topics,
	})
	return c.JSON(fiber.Map{
		"success": true,
		"message": fmt.Sprintf("Impor selesai: %d bot, %d grup, dan %d topik ditambahkan.", bots, groups, topics),
		"data": fiber.Map{
			"bots_created":   bots,
			"groups_created": groups,
			"topics_created": topics,
		},
	})
}

func (h *TelegramAdminHandler) ListOutboxLogs(c *fiber.Ctx) error {
	page, _ := strconv.Atoi(c.Query("page", "1"))
	if page < 1 {
		page = 1
	}
	limit, _ := strconv.Atoi(c.Query("limit", "25"))
	if limit < 10 {
		limit = 10
	}
	if limit > 100 {
		limit = 100
	}

	botID, _ := strconv.ParseUint(strings.TrimSpace(c.Query("bot_id")), 10, 64)
	groupID, _ := strconv.ParseUint(strings.TrimSpace(c.Query("group_id")), 10, 64)
	topicID, _ := strconv.ParseUint(strings.TrimSpace(c.Query("topic_id")), 10, 64)
	status := strings.ToLower(strings.TrimSpace(c.Query("status")))
	category := strings.ToLower(strings.TrimSpace(c.Query("event_category")))
	if category == "" {
		category = strings.ToLower(strings.TrimSpace(c.Query("category")))
	}
	q := strings.TrimSpace(c.Query("q"))
	if q == "" {
		q = strings.TrimSpace(c.Query("search"))
	}

	applyEntityScope := func(tx *gorm.DB) *gorm.DB {
		if botID > 0 {
			tx = tx.Where("bot_id = ?", uint(botID))
		}
		if groupID > 0 {
			tx = tx.Where("group_id = ?", uint(groupID))
		}
		if topicID > 0 {
			tx = tx.Where("topic_id = ?", uint(topicID))
		}
		return tx
	}

	applyCategoryAndSearch := func(tx *gorm.DB) *gorm.DB {
		if category != "" && category != "all" {
			tx = tx.Where("LOWER(event_category) = ?", category)
		}
		if q != "" {
			qLow := strings.ToLower(q)
			escaped := "%" + escapeLikePattern(qLow) + "%"
			synonymCat := ""
			switch {
			case strings.Contains(qLow, "moderasi") || strings.Contains(qLow, "keputusan") || strings.Contains(qLow, "banding") || strings.Contains(qLow, "sanksi") || strings.Contains(qLow, "blokir") || strings.Contains(qLow, "peringatan"):
				synonymCat = "moderation"
			case strings.Contains(qLow, "iklan") || strings.Contains(qLow, "tagihan") || strings.Contains(qLow, "pembayaran") || strings.Contains(qLow, "langganan"):
				synonymCat = "billing"
			case strings.Contains(qLow, "keamanan") || strings.Contains(qLow, "gagal login"):
				synonymCat = "security"
			case strings.Contains(qLow, "tiket") || strings.Contains(qLow, "bantuan"):
				synonymCat = "support"
			}
			cleanNum := strings.TrimPrefix(q, "#")
			if parsedID, err := strconv.ParseUint(cleanNum, 10, 64); err == nil && parsedID > 0 {
				tx = tx.Where(
					"(id = ? OR LOWER(title) LIKE ? ESCAPE '\\' OR LOWER(message_text) LIKE ? ESCAPE '\\' OR LOWER(event_key) LIKE ? ESCAPE '\\' OR LOWER(event_category) LIKE ? ESCAPE '\\' OR LOWER(group_name_snapshot) LIKE ? ESCAPE '\\' OR LOWER(topic_name_snapshot) LIKE ? ESCAPE '\\' OR LOWER(bot_name_snapshot) LIKE ? ESCAPE '\\' OR LOWER(bot_username_snapshot) LIKE ? ESCAPE '\\' OR LOWER(chat_id_snapshot) LIKE ? ESCAPE '\\' OR LOWER(dedup_key) LIKE ? ESCAPE '\\' OR LOWER(severity) LIKE ? ESCAPE '\\' OR LOWER(last_error) LIKE ? ESCAPE '\\')",
					parsedID, escaped, escaped, escaped, escaped, escaped, escaped, escaped, escaped, escaped, escaped, escaped, escaped,
				)
			} else if synonymCat != "" {
				tx = tx.Where(
					"(LOWER(event_category) = ? OR LOWER(title) LIKE ? ESCAPE '\\' OR LOWER(message_text) LIKE ? ESCAPE '\\' OR LOWER(event_key) LIKE ? ESCAPE '\\' OR LOWER(event_category) LIKE ? ESCAPE '\\' OR LOWER(group_name_snapshot) LIKE ? ESCAPE '\\' OR LOWER(topic_name_snapshot) LIKE ? ESCAPE '\\' OR LOWER(bot_name_snapshot) LIKE ? ESCAPE '\\' OR LOWER(bot_username_snapshot) LIKE ? ESCAPE '\\' OR LOWER(chat_id_snapshot) LIKE ? ESCAPE '\\' OR LOWER(dedup_key) LIKE ? ESCAPE '\\' OR LOWER(severity) LIKE ? ESCAPE '\\' OR LOWER(last_error) LIKE ? ESCAPE '\\')",
					synonymCat, escaped, escaped, escaped, escaped, escaped, escaped, escaped, escaped, escaped, escaped, escaped, escaped,
				)
			} else {
				tx = tx.Where(
					"(LOWER(title) LIKE ? ESCAPE '\\' OR LOWER(message_text) LIKE ? ESCAPE '\\' OR LOWER(event_key) LIKE ? ESCAPE '\\' OR LOWER(event_category) LIKE ? ESCAPE '\\' OR LOWER(group_name_snapshot) LIKE ? ESCAPE '\\' OR LOWER(topic_name_snapshot) LIKE ? ESCAPE '\\' OR LOWER(bot_name_snapshot) LIKE ? ESCAPE '\\' OR LOWER(bot_username_snapshot) LIKE ? ESCAPE '\\' OR LOWER(chat_id_snapshot) LIKE ? ESCAPE '\\' OR LOWER(dedup_key) LIKE ? ESCAPE '\\' OR LOWER(severity) LIKE ? ESCAPE '\\' OR LOWER(last_error) LIKE ? ESCAPE '\\')",
					escaped, escaped, escaped, escaped, escaped, escaped, escaped, escaped, escaped, escaped, escaped, escaped,
				)
			}
		}
		return tx
	}

	// Summary by status scoped to active Bot/Group/Topic + active Category & Search filters (#13)
	type statusCountRow struct {
		Status string
		Cnt    int64
	}
	var statusRows []statusCountRow
	_ = applyCategoryAndSearch(applyEntityScope(h.db.Model(&models.TelegramOutboxLog{}))).
		Select("status, COUNT(*) AS cnt").
		Group("status").
		Scan(&statusRows).Error

	summary := map[string]int64{
		"total":        0,
		"queued":       0,
		"processing":   0,
		"sent":         0,
		"rate_limited": 0,
		"failed":       0,
		"cancelled":    0,
	}
	for _, sr := range statusRows {
		summary[sr.Status] = sr.Cnt
		summary["total"] += sr.Cnt
	}

	query := applyCategoryAndSearch(applyEntityScope(h.db.Model(&models.TelegramOutboxLog{})))
	if status != "" && status != "all" {
		if status == "queued" {
			query = query.Where("status IN ('queued', 'processing')")
		} else {
			query = query.Where("status = ?", status)
		}
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal menghitung log antrean Telegram."})
	}

	var rows []models.TelegramOutboxLog
	if err := query.Order("created_at DESC, id DESC").
		Offset((page - 1) * limit).
		Limit(limit).
		Find(&rows).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal memuat log antrean Telegram."})
	}

	items := make([]telegramOutboxLogDTO, 0, len(rows))
	for _, r := range rows {
		var batchItems []services.TelegramBatchItem
		if len(r.BatchItems) > 0 {
			_ = json.Unmarshal(r.BatchItems, &batchItems)
		}
		if batchItems == nil {
			batchItems = []services.TelegramBatchItem{}
		}
		items = append(items, telegramOutboxLogDTO{
			ID:                  r.ID,
			BotID:               r.BotID,
			BotNameSnapshot:     r.BotNameSnapshot,
			BotUsernameSnapshot: r.BotUsernameSnapshot,
			GroupID:             r.GroupID,
			GroupNameSnapshot:   r.GroupNameSnapshot,
			ChatIDSnapshot:      r.ChatIDSnapshot,
			TopicID:             r.TopicID,
			TopicNameSnapshot:   r.TopicNameSnapshot,
			ThreadIDSnapshot:    r.ThreadIDSnapshot,
			EventCategory:       r.EventCategory,
			EventCategoryLabel:  services.TelegramEventCategoryLabel(r.EventCategory),
			EventKey:            r.EventKey,
			Severity:            r.Severity,
			DedupKey:            r.DedupKey,
			Title:               r.Title,
			MessageText:         r.MessageText,
			BatchCount:          r.BatchCount,
			BatchItems:          batchItems,
			Status:              r.Status,
			Attempts:            r.Attempts,
			MaxAttempts:         r.MaxAttempts,
			HTTPStatus:          r.HTTPStatus,
			TelegramMessageID:   r.TelegramMessageID,
			RetryAfterSec:       r.RetryAfterSec,
			LastError:           r.LastError,
			ScheduledAt:         r.ScheduledAt,
			SentAt:              r.SentAt,
			CreatedAt:           r.CreatedAt,
			UpdatedAt:           r.UpdatedAt,
		})
	}

	totalPages := int((total + int64(limit) - 1) / int64(limit))
	if totalPages < 1 {
		totalPages = 1
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data":    items,
		"pagination": fiber.Map{
			"page":        page,
			"limit":       limit,
			"total":       total,
			"total_pages": totalPages,
		},
		"summary_by_status": summary,
	})
}

func (h *TelegramAdminHandler) RetryLog(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 64)
	if err != nil || id == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "ID log tidak valid."})
	}
	var row models.TelegramOutboxLog
	if err := h.db.First(&row, id).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"success": false, "message": "Log antrean tidak ditemukan."})
	}
	if row.Status == "sent" || row.Status == "processing" {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{"success": false, "message": "Log dengan status ini tidak perlu diulang."})
	}
	now := time.Now().UTC()
	if err := h.db.Model(&models.TelegramOutboxLog{}).Where("id = ?", row.ID).Updates(map[string]interface{}{
		"status":          "queued",
		"attempts":        0,
		"retry_after_sec": 0,
		"last_error":      "",
		"locked_at":       nil,
		"scheduled_at":    now,
		"updated_at":      now,
	}).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal menjadwalkan ulang log."})
	}
	services.TriggerTelegramOutboxWorker()
	return c.JSON(fiber.Map{"success": true, "message": "Log dikembalikan ke antrean kirim."})
}

func (h *TelegramAdminHandler) RetryFailedLogs(c *fiber.Ctx) error {
	var req struct {
		BotID   uint `json:"bot_id"`
		GroupID uint `json:"group_id"`
		TopicID uint `json:"topic_id"`
	}
	_ = c.BodyParser(&req)
	if req.BotID == 0 {
		if v, err := strconv.ParseUint(c.Query("bot_id"), 10, 64); err == nil {
			req.BotID = uint(v)
		}
	}
	if req.GroupID == 0 {
		if v, err := strconv.ParseUint(c.Query("group_id"), 10, 64); err == nil {
			req.GroupID = uint(v)
		}
	}
	if req.TopicID == 0 {
		if v, err := strconv.ParseUint(c.Query("topic_id"), 10, 64); err == nil {
			req.TopicID = uint(v)
		}
	}

	now := time.Now().UTC()
	q := h.db.Model(&models.TelegramOutboxLog{}).Where("status IN ('failed', 'rate_limited')")
	if req.BotID > 0 {
		q = q.Where("bot_id = ?", req.BotID)
	}
	if req.GroupID > 0 {
		q = q.Where("group_id = ?", req.GroupID)
	}
	if req.TopicID > 0 {
		q = q.Where("topic_id = ?", req.TopicID)
	}
	res := q.Updates(map[string]interface{}{
		"status":          "queued",
		"attempts":        0,
		"retry_after_sec": 0,
		"last_error":      "",
		"locked_at":       nil,
		"scheduled_at":    now,
		"updated_at":      now,
	})
	if res.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal menjadwalkan ulang log gagal."})
	}
	if res.RowsAffected > 0 {
		services.TriggerTelegramOutboxWorker()
	}
	return c.JSON(fiber.Map{
		"success": true,
		"message": fmt.Sprintf("%d log gagal dijadwalkan ulang ke antrean.", res.RowsAffected),
		"data":    fiber.Map{"retried_count": res.RowsAffected},
	})
}

func (h *TelegramAdminHandler) CancelLog(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 64)
	if err != nil || id == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "ID log tidak valid."})
	}
	now := time.Now().UTC()
	res := h.db.Model(&models.TelegramOutboxLog{}).
		Where("id = ? AND status IN ('queued', 'rate_limited')", id).
		Updates(map[string]interface{}{
			"status":     "cancelled",
			"locked_at":  nil,
			"updated_at": now,
		})
	if res.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal membatalkan log antrean."})
	}
	if res.RowsAffected == 0 {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{"success": false, "message": "Log tidak ditemukan atau sudah selesai diproses."})
	}
	return c.JSON(fiber.Map{"success": true, "message": "Pengiriman log berhasil dibatalkan (rekaman tetap tersimpan di database)."})
}

func (h *TelegramAdminHandler) PurgeLogs(c *fiber.Ctx) error {
	var req struct {
		OlderThanDays int `json:"older_than_days"`
	}
	_ = c.BodyParser(&req)
	days := req.OlderThanDays
	if days <= 0 {
		days = services.DefaultTelegramSentRetention
	}
	failedDays := services.DefaultTelegramFailedRetention
	if days > failedDays {
		failedDays = days
	}
	deleted, err := services.PurgeOldTelegramOutboxLogs(h.db, days, failedDays)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal membersihkan log lama."})
	}
	h.audit(c, "telegram.logs_purge", "telegram_outbox_log", nil, "Pembersihan Log Telegram", fmt.Sprintf("Menghapus %d log Telegram lama (>%d hari)", deleted, days), map[string]interface{}{
		"older_than_days": days,
		"deleted_count":   deleted,
	})
	return c.JSON(fiber.Map{
		"success": true,
		"message": fmt.Sprintf("%d log Telegram lama berhasil dibersihkan.", deleted),
		"data":    fiber.Map{"deleted_count": deleted},
	})
}

func (h *TelegramAdminHandler) ListBackupRuns(c *fiber.Ctx) error {
	page, _ := strconv.Atoi(c.Query("page", "1"))
	if page < 1 {
		page = 1
	}
	limit, _ := strconv.Atoi(c.Query("limit", "20"))
	if limit < 10 {
		limit = 10
	}
	if limit > 100 {
		limit = 100
	}
	status := strings.ToLower(strings.TrimSpace(c.Query("status")))
	jobKind := strings.ToLower(strings.TrimSpace(c.Query("job_kind")))

	query := h.db.Model(&models.DatabaseBackupRun{})
	if status != "" && status != "all" {
		query = query.Where("status = ?", status)
	}
	if jobKind != "" && jobKind != "all" {
		query = query.Where("job_kind = ?", jobKind)
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal menghitung riwayat backup database."})
	}
	var runs []models.DatabaseBackupRun
	if err := query.Order("finished_at DESC, id DESC").Offset((page - 1) * limit).Limit(limit).Find(&runs).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal memuat riwayat backup database."})
	}
	totalPages := int((total + int64(limit) - 1) / int64(limit))
	if totalPages < 1 {
		totalPages = 1
	}

	compliance, _ := services.EvaluateDatabaseBackupCompliance(h.db, time.Now().UTC(), false)
	return c.JSON(fiber.Map{
		"success": true,
		"data":    runs,
		"pagination": fiber.Map{
			"page":        page,
			"limit":       limit,
			"total":       total,
			"total_pages": totalPages,
		},
		"compliance": compliance,
	})
}

func (h *TelegramAdminHandler) UpdateBackupPolicy(c *fiber.Ctx) error {
	var req services.DatabaseBackupPolicyInput
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Format pengaturan aturan backup tidak valid."})
	}
	policy, err := services.UpdateDatabaseBackupPolicy(h.db, req)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal menyimpan aturan pemantauan backup database."})
	}
	compliance, _ := services.EvaluateDatabaseBackupCompliance(h.db, time.Now().UTC(), false)
	h.audit(c, "telegram.backup_policy_update", "database_backup_policy", &policy.ID, "Aturan Pemantauan Backup Database", fmt.Sprintf("Memperbarui aturan backup: interval=%dj, toleransi=%dm, PITR=%dj, sukses=%v, gagal=%v, watchdog=%v", policy.ExpectedIntervalHours, policy.GraceMinutes, policy.PITRBasebackupIntervalHours, policy.NotifyOnSuccess, policy.NotifyOnFailure, policy.WatchdogEnabled), map[string]interface{}{
		"expected_interval_hours":        policy.ExpectedIntervalHours,
		"grace_minutes":                  policy.GraceMinutes,
		"pitr_basebackup_interval_hours": policy.PITRBasebackupIntervalHours,
		"notify_on_success":              policy.NotifyOnSuccess,
		"notify_on_failure":              policy.NotifyOnFailure,
		"watchdog_enabled":               policy.WatchdogEnabled,
	})
	return c.JSON(fiber.Map{
		"success":    true,
		"message":    "Aturan pemantauan backup database berhasil diperbarui.",
		"data":       policy,
		"compliance": compliance,
	})
}

func (h *TelegramAdminHandler) TriggerBackupCheck(c *fiber.Ctx) error {
	var req struct {
		SendReport bool `json:"send_report"`
	}
	_ = c.BodyParser(&req)

	_, _, actorName, _ := telegramActorFromCtx(c)
	if req.SendReport {
		status, dispatched, err := services.SendDatabaseBackupComplianceReport(h.db, actorName)
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal membuat laporan kepatuhan backup database."})
		}
		msg := "Pemeriksaan kepatuhan selesai dan laporan dikirim ke antrean topik Backup Database."
		if !dispatched {
			msg = "Pemeriksaan kepatuhan selesai. Belum ada bot Telegram aktif di database untuk pengiriman laporan."
		}
		return c.JSON(fiber.Map{
			"success":    true,
			"message":    msg,
			"dispatched": dispatched,
			"compliance": status,
		})
	}

	reconciled, _ := services.ReconcileLocalR2BackupStateFile(h.db, "")
	status, err := services.EvaluateDatabaseBackupCompliance(h.db, time.Now().UTC(), true)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal memeriksa kepatuhan backup database."})
	}
	msg := "Pemeriksaan kepatuhan backup database selesai."
	if reconciled != nil {
		msg = fmt.Sprintf("Sinkronisasi state server berhasil (%s · %s) dan kepatuhan telah diperbarui.", reconciled.ArtifactName, reconciled.Status)
	}
	return c.JSON(fiber.Map{
		"success":    true,
		"message":    msg,
		"reconciled": reconciled != nil,
		"compliance": status,
	})
}

// InternalIngestBackupEvent accepts backup execution reports strictly from local loopback
// VPS scripts (127.0.0.1 / ::1 with zero reverse-proxy forwarding headers).
func (h *TelegramAdminHandler) InternalIngestBackupEvent(c *fiber.Ctx) error {
	if c == nil || c.Context() == nil || hasForwardedClientHeaders(c) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"success": false, "message": "forbidden"})
	}
	peerIP := c.Context().RemoteIP()
	if peerIP == nil || !peerIP.IsLoopback() {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"success": false, "message": "forbidden"})
	}

	var req struct {
		JobKind        string `json:"job_kind"`
		Status         string `json:"status"`
		TriggerSource  string `json:"trigger_source"`
		ArtifactName   string `json:"artifact_name"`
		SizeBytes      int64  `json:"size_bytes"`
		ChecksumSHA256 string `json:"checksum_sha256"`
		DurationMs     int64  `json:"duration_ms"`
		EncryptedGPG   bool   `json:"encrypted_gpg"`
		R2Synced       bool   `json:"r2_synced"`
		ErrorMessage   string `json:"error_message"`
		FinishedAt     string `json:"finished_at"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "invalid backup event payload"})
	}
	var finishedAt time.Time
	if strings.TrimSpace(req.FinishedAt) != "" {
		if parsed, err := time.Parse(time.RFC3339, strings.TrimSpace(req.FinishedAt)); err == nil {
			finishedAt = parsed
		}
	}

	run, dispatched, err := services.RecordDatabaseBackupEvent(h.db, services.DatabaseBackupEventInput{
		JobKind:        req.JobKind,
		Status:         req.Status,
		TriggerSource:  req.TriggerSource,
		ArtifactName:   req.ArtifactName,
		SizeBytes:      req.SizeBytes,
		ChecksumSHA256: req.ChecksumSHA256,
		DurationMs:     req.DurationMs,
		EncryptedGPG:   req.EncryptedGPG,
		R2Synced:       req.R2Synced,
		ErrorMessage:   req.ErrorMessage,
		FinishedAt:     finishedAt,
	})
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "failed to record backup event"})
	}
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success":    true,
		"dispatched": dispatched,
		"data":       run,
	})
}

// InternalIngestMonitoringAlert accepts Prometheus Alertmanager and VPS healthcheck alerts
// strictly from direct local loopback (127.0.0.1 / ::1 with zero reverse-proxy headers).
// Returns HTTP 503 with accepted=false when the dynamic outbox cannot guarantee delivery,
// signaling callers to immediately fall back to direct out-of-band Telegram delivery.
func (h *TelegramAdminHandler) InternalIngestMonitoringAlert(c *fiber.Ctx) error {
	if c == nil || c.Context() == nil || hasForwardedClientHeaders(c) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"success": false, "accepted": false, "message": "forbidden"})
	}
	peerIP := c.Context().RemoteIP()
	if peerIP == nil || !peerIP.IsLoopback() {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"success": false, "accepted": false, "message": "forbidden"})
	}

	var req struct {
		Source         string `json:"source"`
		Category       string `json:"category"`
		EventKey       string `json:"event_key"`
		Severity       string `json:"severity"`
		DedupKey       string `json:"dedup_key"`
		DedupWindowSec int    `json:"dedup_window_sec"`
		Title          string `json:"title"`
		ShortSummary   string `json:"short_summary"`
		MessageText    string `json:"message_text"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "accepted": false, "message": "invalid monitoring alert payload"})
	}
	if strings.TrimSpace(req.MessageText) == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "accepted": false, "message": "message_text is required"})
	}

	res := services.IngestExternalMonitoringAlert(services.ExternalMonitoringAlertInput{
		Source:         req.Source,
		Category:       req.Category,
		EventKey:       req.EventKey,
		Severity:       req.Severity,
		DedupKey:       req.DedupKey,
		DedupWindowSec: req.DedupWindowSec,
		Title:          req.Title,
		ShortSummary:   req.ShortSummary,
		MessageText:    req.MessageText,
	})
	if !res.Accepted {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success":  false,
			"accepted": false,
			"reason":   res.Reason,
			"data":     res,
		})
	}
	if res.Deduplicated {
		return c.Status(fiber.StatusOK).JSON(fiber.Map{
			"success":      true,
			"accepted":     true,
			"deduplicated": true,
			"data":         res,
		})
	}
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success":      true,
		"accepted":     true,
		"deduplicated": false,
		"data":         res,
	})
}
