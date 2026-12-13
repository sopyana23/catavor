package handlers

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math/big"
	"mime"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"
	"catavor-backend/internal/storage"

	"github.com/gofiber/fiber/v2"
	"github.com/rs/zerolog/log"
	"gorm.io/gorm"
)

type AdminPresenceInfo struct {
	AdminID   uint      `json:"admin_id"`
	AdminName string    `json:"admin_name"`
	LastSeen  time.Time `json:"last_seen"`
	IsTyping  bool      `json:"is_typing"`
}

var (
	presenceMutex  sync.RWMutex
	ticketPresence = make(map[uint]map[uint]AdminPresenceInfo) // ticketID -> adminID -> AdminPresenceInfo
)

type SupportHandler struct {
	cfg     *config.Config
	storage storage.StorageService
	db      *gorm.DB
}

func NewSupportHandler(cfg *config.Config, strg storage.StorageService, db *gorm.DB) *SupportHandler {
	return &SupportHandler{cfg: cfg, storage: strg, db: db}
}

func generateTicketNumber() string {
	dateStr := services.NowWIB().Format("20060102")
	var rnd [3]byte
	if _, err := rand.Read(rnd[:]); err != nil {
		n, _ := rand.Int(rand.Reader, big.NewInt(0xFFFFFF))
		return fmt.Sprintf("TCK-%s-%06X", dateStr, n.Int64())
	}
	return fmt.Sprintf("TCK-%s-%02X%02X%02X", dateStr, rnd[0], rnd[1], rnd[2])
}

func isUniqueConstraintErr(err error) bool {
	if err == nil {
		return false
	}
	low := strings.ToLower(err.Error())
	return strings.Contains(low, "duplicate") || strings.Contains(low, "unique constraint") || strings.Contains(low, "unique failed")
}

type supportIdempotencyEntry struct {
	InFlight   bool            `json:"in_flight"`
	StatusCode int             `json:"status_code"`
	Body       json.RawMessage `json:"body,omitempty"`
	ExpiresAt  time.Time       `json:"expires_at"`
}

const (
	supportIdempotencyTTL    = 10 * time.Minute
	maxSupportIdemEntries    = 5000
	maxTicketPresenceTickets = 2000
	maxTicketPresenceAdmins  = 64
)

var (
	supportIdemMu    sync.Mutex
	supportIdemStore = make(map[string]supportIdempotencyEntry)
)

func enforceSupportIdemCapLocked(incomingKey string, now time.Time) {
	if _, exists := supportIdemStore[incomingKey]; exists {
		return
	}
	if len(supportIdemStore) < maxSupportIdemEntries {
		return
	}
	for k, v := range supportIdemStore {
		if now.After(v.ExpiresAt) {
			delete(supportIdemStore, k)
		}
	}
	for len(supportIdemStore) >= maxSupportIdemEntries {
		var victimKey string
		var victimExp time.Time
		victimInFlight := true
		first := true
		for k, v := range supportIdemStore {
			// Utamakan eviksi entri selesai (non-InFlight) dengan ExpiresAt paling awal.
			if first || (!v.InFlight && victimInFlight) || (v.InFlight == victimInFlight && v.ExpiresAt.Before(victimExp)) {
				victimKey = k
				victimExp = v.ExpiresAt
				victimInFlight = v.InFlight
				first = false
			}
		}
		if victimKey == "" {
			break
		}
		delete(supportIdemStore, victimKey)
	}
}

func buildSupportIdempotencyCacheKey(action string, userID uint, rawKey string) string {
	clean := strings.TrimSpace(rawKey)
	if clean == "" {
		return ""
	}
	if len(clean) > 128 {
		clean = clean[:128]
	}
	sum := sha256.Sum256([]byte(clean))
	return fmt.Sprintf("support:idem:%s:u%d:%x", action, userID, sum[:12])
}

// acquireSupportIdempotency checks or acquires an idempotency slot.
// Returns (cachedEntry, inFlight, cacheKey).
func acquireSupportIdempotency(ctx context.Context, action string, userID uint, rawKey string) (*supportIdempotencyEntry, bool, string) {
	cacheKey := buildSupportIdempotencyCacheKey(action, userID, rawKey)
	if cacheKey == "" {
		return nil, false, ""
	}

	if database.IsRedisAvailable() && database.RedisClient != nil {
		inFlightPayload, _ := json.Marshal(supportIdempotencyEntry{InFlight: true, ExpiresAt: time.Now().UTC().Add(supportIdempotencyTTL)})
		ok, err := database.RedisClient.SetNX(ctx, cacheKey, string(inFlightPayload), 30*time.Second).Result()
		if err == nil {
			if ok {
				return nil, false, cacheKey
			}
			if raw, getErr := database.RedisClient.Get(ctx, cacheKey).Result(); getErr == nil {
				var existing supportIdempotencyEntry
				if json.Unmarshal([]byte(raw), &existing) == nil {
					if existing.InFlight {
						return nil, true, cacheKey
					}
					return &existing, false, cacheKey
				}
			}
			return nil, true, cacheKey
		}
	}

	now := time.Now().UTC()
	supportIdemMu.Lock()
	defer supportIdemMu.Unlock()
	for k, v := range supportIdemStore {
		if now.After(v.ExpiresAt) {
			delete(supportIdemStore, k)
		}
	}
	if existing, ok := supportIdemStore[cacheKey]; ok {
		if existing.InFlight {
			return nil, true, cacheKey
		}
		cp := existing
		return &cp, false, cacheKey
	}
	enforceSupportIdemCapLocked(cacheKey, now)
	supportIdemStore[cacheKey] = supportIdempotencyEntry{
		InFlight:  true,
		ExpiresAt: now.Add(30 * time.Second),
	}
	return nil, false, cacheKey
}

func completeSupportIdempotency(ctx context.Context, cacheKey string, statusCode int, payload interface{}) {
	if cacheKey == "" {
		return
	}
	bodyBytes, err := json.Marshal(payload)
	if err != nil {
		releaseSupportIdempotency(ctx, cacheKey)
		return
	}
	entry := supportIdempotencyEntry{
		InFlight:   false,
		StatusCode: statusCode,
		Body:       json.RawMessage(bodyBytes),
		ExpiresAt:  time.Now().UTC().Add(supportIdempotencyTTL),
	}
	if database.IsRedisAvailable() && database.RedisClient != nil {
		if b, marshalErr := json.Marshal(entry); marshalErr == nil {
			if setErr := database.RedisClient.Set(ctx, cacheKey, string(b), supportIdempotencyTTL).Err(); setErr == nil {
				return
			}
		}
	}
	supportIdemMu.Lock()
	enforceSupportIdemCapLocked(cacheKey, time.Now().UTC())
	supportIdemStore[cacheKey] = entry
	supportIdemMu.Unlock()
}

func releaseSupportIdempotency(ctx context.Context, cacheKey string) {
	if cacheKey == "" {
		return
	}
	if database.IsRedisAvailable() && database.RedisClient != nil {
		_ = database.RedisClient.Del(ctx, cacheKey).Err()
	}
	supportIdemMu.Lock()
	delete(supportIdemStore, cacheKey)
	supportIdemMu.Unlock()
}

type AttachmentPayload struct {
	FileURL    string `json:"file_url"`
	StorageKey string `json:"storage_key"`
	FileName   string `json:"file_name"`
	FileSize   int    `json:"file_size"`
	FileType   string `json:"file_type"`
}

type CreateTicketRequest struct {
	Subject     string              `json:"subject"`
	Category    string              `json:"category"` // billing | technical | catalog_help | account | general
	Priority    string              `json:"priority"` // low | medium | high | urgent
	Message     string              `json:"message"`
	StoreSlug   string              `json:"store_slug"`
	StoreID     *uint               `json:"store_id"`
	Attachments []AttachmentPayload `json:"attachments"`
}

type ReplyTicketRequest struct {
	Message        string              `json:"message"`
	IsInternalNote bool                `json:"is_internal_note"`
	Attachments    []AttachmentPayload `json:"attachments"`
}

// ListMyTickets returns all tickets opened by the authenticated user with server-side filtering, store-scoping, and pagination.
func (h *SupportHandler) ListMyTickets(c *fiber.Ctx) error {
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

	page, _ := strconv.Atoi(c.Query("page", "1"))
	if page < 1 {
		page = 1
	}
	limit, _ := strconv.Atoi(c.Query("limit", "20"))
	if limit < 1 {
		limit = 20
	} else if limit > 100 {
		limit = 100
	}

	isStaff := user.IsPlatformStaff()
	canReadStaffTickets := isStaff && (user.IsSuperadmin() || services.GetRBACServiceForDB(h.db).HasPermission(user, "support:tickets:read"))

	baseQuery := h.db.Model(&models.SupportTicket{})
	if !canReadStaffTickets {
		baseQuery = baseQuery.Where("user_id = ?", user.ID)
	}

	// Store scoping filter (Best Practice: Contextual Store filter with fallback to all stores)
	storeSlug := strings.TrimSpace(c.Query("store_slug"))
	scope := strings.ToLower(strings.TrimSpace(c.Query("scope"))) // "store" | "all"
	var scopedStoreID *uint

	if storeSlug != "" && scope != "all" {
		var targetStore models.Store
		if err := h.db.Where("slug = ?", storeSlug).First(&targetStore).Error; err == nil && targetStore.ID != 0 {
			scopedStoreID = &targetStore.ID
			baseQuery = baseQuery.Where("store_id = ?", targetStore.ID)
		}
	} else if storeIDParam := c.Query("store_id"); storeIDParam != "" && scope != "all" {
		if sID, err := strconv.ParseUint(storeIDParam, 10, 32); err == nil && sID > 0 {
			uID := uint(sID)
			scopedStoreID = &uID
			baseQuery = baseQuery.Where("store_id = ?", uID)
		}
	}

	// Realtime summary metrics across relevant tickets for this user
	var metricTotal, metricActive, metricResolved int64
	type statusGroup struct {
		Status string
		Count  int64
	}
	var sgs []statusGroup
	metricQuery := h.db.Model(&models.SupportTicket{})
	if !canReadStaffTickets {
		metricQuery = metricQuery.Where("user_id = ?", user.ID)
	}
	if scopedStoreID != nil {
		metricQuery = metricQuery.Where("store_id = ?", *scopedStoreID)
	}
	metricQuery.Select("status, COUNT(*) as count").Group("status").Scan(&sgs)
	for _, sg := range sgs {
		metricTotal += sg.Count
		if sg.Status == "resolved" || sg.Status == "closed" {
			metricResolved += sg.Count
		} else {
			metricActive += sg.Count
		}
	}

	// Status filtering
	status := strings.TrimSpace(c.Query("status"))
	if status != "" && status != "all" {
		if status == "active" {
			baseQuery = baseQuery.Where("status IN (?)", []string{"open", "waiting_agent", "in_progress", "waiting_user"})
		} else if status == "resolved" {
			baseQuery = baseQuery.Where("status IN (?)", []string{"resolved", "closed"})
		} else {
			baseQuery = baseQuery.Where("status = ?", status)
		}
	}

	// Keyword search (bounded to max 120 chars & 5 tokens to prevent EXISTS fan-out DoS)
	if q := security.SanitizePlainText(c.Query("q"), 120); q != "" {
		words := strings.Fields(q)
		if len(words) > 5 {
			words = words[:5]
		}
		for _, w := range words {
			cleanW := strings.TrimPrefix(w, "#")
			if cleanW == "" {
				continue
			}
			escapedW := escapeLikePattern(strings.ToLower(cleanW))
			term := "%" + escapedW + "%"
			baseQuery = baseQuery.Where(
				"(LOWER(ticket_number) LIKE ? ESCAPE '\\' OR LOWER(subject) LIKE ? ESCAPE '\\' OR LOWER(category) LIKE ? ESCAPE '\\' OR EXISTS (SELECT 1 FROM support_messages sm WHERE sm.ticket_id = support_tickets.id AND LOWER(sm.message) LIKE ? ESCAPE '\\'))",
				term, term, term, term,
			)
		}
	}

	// Time range filtering
	if timeRange := strings.TrimSpace(c.Query("time_range")); timeRange != "" && timeRange != "all" {
		now := time.Now().UTC()
		if timeRange == "30d" {
			cutoff := now.AddDate(0, 0, -30)
			baseQuery = baseQuery.Where("created_at >= ? OR updated_at >= ?", cutoff, cutoff)
		} else if timeRange == "90d" {
			cutoff := now.AddDate(0, 0, -90)
			baseQuery = baseQuery.Where("created_at >= ? OR updated_at >= ?", cutoff, cutoff)
		}
	}

	var totalCount int64
	baseQuery.Count(&totalCount)

	offset := (page - 1) * limit
	var tickets []models.SupportTicket
	if err := baseQuery.Session(&gorm.Session{}).
		Preload("User").
		Preload("Store").
		Order("COALESCE(NULLIF(last_message_at, '0001-01-01 00:00:00+00'), updated_at, created_at) DESC, id DESC").
		Limit(limit).
		Offset(offset).
		Find(&tickets).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mengambil daftar tiket bantuan.",
		})
	}

	if len(tickets) > 0 {
		ticketIDs := make([]uint, len(tickets))
		for i, t := range tickets {
			ticketIDs[i] = t.ID
		}

		// 1. Batch unread counts in 1 single fast index query
		type unreadRes struct {
			TicketID uint `gorm:"column:ticket_id"`
			Count    int  `gorm:"column:count"`
		}
		var unreadRows []unreadRes
		h.db.Model(&models.SupportMessage{}).
			Select("ticket_id, COUNT(id) as count").
			Where("ticket_id IN (?) AND sender_type = ? AND read_at IS NULL AND is_internal_note = false", ticketIDs, "agent").
			Group("ticket_id").
			Scan(&unreadRows)

		unreadMap := make(map[uint]int, len(unreadRows))
		for _, r := range unreadRows {
			unreadMap[r.TicketID] = r.Count
		}

		// 2. Batch fetch ONLY the single latest public message per ticket (lean DTO compatibility)
		var latestMessages []models.SupportMessage
		h.db.Raw(`
			SELECT sm.* FROM support_messages sm
			INNER JOIN (
				SELECT ticket_id, MAX(id) as max_id 
				FROM support_messages 
				WHERE ticket_id IN (?) AND is_internal_note = false AND deleted_at IS NULL 
				GROUP BY ticket_id
			) latest ON sm.id = latest.max_id
		`, ticketIDs).Scan(&latestMessages)

		latestMsgMap := make(map[uint]models.SupportMessage, len(latestMessages))
		for _, lm := range latestMessages {
			latestMsgMap[lm.TicketID] = lm
		}

		type attRes struct {
			TicketID uint `gorm:"column:ticket_id"`
			Count    int  `gorm:"column:count"`
		}
		var attRows []attRes
		h.db.Table("support_attachments").
			Select("support_messages.ticket_id, COUNT(support_attachments.id) as count").
			Joins("INNER JOIN support_messages ON support_messages.id = support_attachments.message_id").
			Where("support_messages.ticket_id IN (?) AND support_messages.is_internal_note = false AND support_attachments.deleted_at IS NULL AND support_messages.deleted_at IS NULL", ticketIDs).
			Group("support_messages.ticket_id").
			Scan(&attRows)

		attMap := make(map[uint]int, len(attRows))
		for _, r := range attRows {
			attMap[r.TicketID] = r.Count
		}

		// 3. Batch count ALL public messages so ticket cards show exact message_count while keeping payload lean
		var msgCountRows []attRes
		h.db.Model(&models.SupportMessage{}).
			Select("ticket_id, COUNT(id) as count").
			Where("ticket_id IN (?) AND is_internal_note = false AND deleted_at IS NULL", ticketIDs).
			Group("ticket_id").
			Scan(&msgCountRows)

		msgCountMap := make(map[uint]int, len(msgCountRows))
		for _, r := range msgCountRows {
			msgCountMap[r.TicketID] = r.Count
		}

		outcomes := resolveAppealOutcomes(h.db, tickets)

		for i := range tickets {
			tickets[i].UnreadCount = unreadMap[tickets[i].ID]
			tickets[i].AttachmentCount = attMap[tickets[i].ID]
			tickets[i].MessageCount = msgCountMap[tickets[i].ID]
			if out, ok := outcomes[tickets[i].ID]; ok {
				tickets[i].AppealDecision = out.Decision
				tickets[i].DecisionOfficialReason = out.OfficialReason
				tickets[i].DecidedAt = out.DecidedAt
				tickets[i].DecidedBy = out.DecidedBy
			}
			if lm, ok := latestMsgMap[tickets[i].ID]; ok {
				tickets[i].Messages = []models.SupportMessage{lm}
			} else {
				tickets[i].Messages = []models.SupportMessage{}
			}
		}
	}

	totalPages := 0
	if totalCount > 0 {
		totalPages = int((totalCount + int64(limit) - 1) / int64(limit))
	}
	hasMore := page < totalPages

	return c.JSON(fiber.Map{
		"success": true,
		"count":   len(tickets),
		"data":    tickets,
		"metrics": fiber.Map{
			"total":    metricTotal,
			"active":   metricActive,
			"resolved": metricResolved,
		},
		"pagination": fiber.Map{
			"page":        page,
			"limit":       limit,
			"total_items": totalCount,
			"total_pages": totalPages,
			"has_more":    hasMore,
		},
	})
}

// GetTicketDetails returns the full conversation thread for a ticket with verified ownership.
func (h *SupportHandler) GetTicketDetails(c *fiber.Ctx) error {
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

	id := c.Params("id")
	var ticket models.SupportTicket

	// Scoped ownership check: user must own the ticket, or be platform staff with support:tickets:read
	isStaff := user.IsPlatformStaff()
	canReadStaffTickets := isStaff && (user.IsSuperadmin() || services.GetRBACServiceForDB(h.db).HasPermission(user, "support:tickets:read"))

	q := h.db.Preload("User").Preload("Store")
	if !canReadStaffTickets {
		q = q.Where("user_id = ?", user.ID)
	}
	if num, err := strconv.ParseUint(strings.TrimSpace(id), 10, 64); err == nil && num > 0 {
		q = q.Where("id = ? OR ticket_number = ?", num, id)
	} else {
		q = q.Where("ticket_number = ?", id)
	}
	if err := q.First(&ticket).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Tiket tidak ditemukan atau Anda tidak memiliki izin akses.",
		})
	}

	var messages []models.SupportMessage
	h.db.Where("ticket_id = ? AND is_internal_note = false", ticket.ID).
		Preload("Attachments").
		Preload("Sender").
		Order("created_at ASC, id ASC").
		Find(&messages)
	sanitizeSystemMessageSenders(messages)

	outcomes := resolveAppealOutcomes(h.db, []models.SupportTicket{ticket})
	if out, ok := outcomes[ticket.ID]; ok {
		ticket.AppealDecision = out.Decision
		ticket.DecisionOfficialReason = out.OfficialReason
		ticket.DecidedAt = out.DecidedAt
		ticket.DecidedBy = out.DecidedBy
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data": fiber.Map{
			"ticket":                   ticket,
			"messages":                 messages,
			"id":                       ticket.ID,
			"ticket_number":            ticket.TicketNumber,
			"subject":                  ticket.Subject,
			"category":                 ticket.Category,
			"priority":                 ticket.Priority,
			"status":                   ticket.Status,
			"appeal_decision":          ticket.AppealDecision,
			"decision_official_reason": ticket.DecisionOfficialReason,
			"decided_at":               ticket.DecidedAt,
			"decided_by":               ticket.DecidedBy,
			"user":                     ticket.User,
			"store":                    ticket.Store,
			"created_at":               ticket.CreatedAt,
			"updated_at":               ticket.UpdatedAt,
		},
	})
}

// MarkTicketAsRead marks all agent messages in a ticket as read by the merchant.
func (h *SupportHandler) MarkTicketAsRead(c *fiber.Ctx) error {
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

	id := c.Params("id")
	var ticket models.SupportTicket
	q := h.db.Where("user_id = ?", user.ID)
	if num, err := strconv.ParseUint(strings.TrimSpace(id), 10, 64); err == nil && num > 0 {
		q = q.Where("id = ? OR ticket_number = ?", num, id)
	} else {
		q = q.Where("ticket_number = ?", id)
	}
	if err := q.First(&ticket).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Tiket tidak ditemukan.",
		})
	}

	now := time.Now().UTC()
	h.db.Model(&models.SupportMessage{}).
		Where("ticket_id = ? AND sender_type = ? AND is_internal_note = false AND read_at IS NULL", ticket.ID, "agent").
		Update("read_at", now)

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Tiket ditandai sudah dibaca.",
	})
}

func recordSupportMerchantActivity(db *gorm.DB, c *fiber.Ctx, user *models.User, ticket *models.SupportTicket, action, desc string, changes interface{}) {
	if db == nil {
		return
	}
	var userID *uint
	actorRole := "merchant"
	actorName := ""
	actorEmail := ""
	if user != nil {
		if user.ID > 0 {
			uid := user.ID
			userID = &uid
		}
		if user.IsPlatformStaff() {
			actorRole = user.PlatformStaffRoleLabel()
		}
		actorName = strings.TrimSpace(user.Name)
		actorEmail = strings.TrimSpace(user.Email)
	}
	var storeID *uint
	var entityID *uint
	entityTitle := ""
	if ticket != nil {
		storeID = ticket.StoreID
		if ticket.ID > 0 {
			tid := ticket.ID
			entityID = &tid
		}
		entityTitle = ticket.TicketNumber
	}
	if storeID == nil {
		storeID = resolveUserAuditStoreID(db, c, user)
	}
	services.RecordActivity(services.RecordActivityParams{
		DB:          db,
		StoreID:     storeID,
		UserID:      userID,
		ActorRole:   actorRole,
		ActorName:   actorName,
		ActorEmail:  actorEmail,
		Action:      action,
		Category:    "moderation",
		EntityType:  "support_ticket",
		EntityID:    entityID,
		EntityTitle: entityTitle,
		Description: desc,
		Changes:     changes,
		IPAddress:   c.IP(),
		UserAgent:   c.Get("User-Agent"),
	})
}

func persistSupportMerchantNotification(db *gorm.DB, userID, targetStoreID uint, targetStoreTitle string, notif models.Notification) {
	if db == nil {
		return
	}
	if strings.TrimSpace(notif.Category) == "" {
		notif.Category = "BANTUAN CS"
	}
	if strings.TrimSpace(notif.Type) == "" {
		notif.Type = "ticket"
	}
	if strings.TrimSpace(notif.LinkSubTab) == "" {
		notif.LinkSubTab = "help"
	}
	notif.ActionEnabled = true
	if strings.TrimSpace(notif.ActionType) == "" {
		notif.ActionType = "navigate"
	}
	if notif.RetentionHours <= 0 {
		notif.RetentionHours = 720
	}

	if targetStoreID > 0 {
		notif.TargetType = "single_store"
		notif.TargetID = targetStoreID
		notif.TargetName = targetStoreTitle
		if _, err := services.CreateStoreSystemNotification(db, notif, true); err != nil {
			log.Warn().Err(err).Str("notif_id", notif.ID).Uint("store_id", targetStoreID).Msg("support: gagal menyimpan notifikasi tiket toko")
		}
		return
	}

	if userID > 0 {
		notif.TargetType = "single_user"
		notif.TargetID = userID
		if _, err := services.CreateUserSystemNotification(db, notif, true); err != nil {
			log.Warn().Err(err).Str("notif_id", notif.ID).Uint("user_id", userID).Msg("support: gagal menyimpan notifikasi tiket akun")
		}
	}
}

// CreateTicket opens a new support inquiry ticket and adds the initial merchant message.
func (h *SupportHandler) CreateTicket(c *fiber.Ctx) error {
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

	var req CreateTicketRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	trimmedSubject := strings.TrimSpace(req.Subject)
	if len([]rune(trimmedSubject)) > 200 {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Judul subjek tiket maksimal 200 karakter. Tuliskan rincian kendala pada kolom isi pesan.",
		})
	}
	subject := security.SanitizePlainText(trimmedSubject, 200)
	if subject == "" {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Subjek kendala wajib diisi.",
		})
	}

	category := strings.ToLower(strings.TrimSpace(req.Category))
	if category == "" {
		category = "general"
	}
	if !isValidSupportCategory(category) {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Kategori tiket tidak valid.",
		})
	}

	priority := strings.ToLower(strings.TrimSpace(req.Priority))
	if priority == "" || priority == "normal" {
		priority = "medium"
	}
	if !isValidSupportPriority(priority) {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Prioritas tiket tidak valid.",
		})
	}

	initialMessage := security.SanitizeRichText(req.Message, 5000)
	if initialMessage == "" && len(req.Attachments) == 0 {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Deskripsi kendala atau lampiran bukti wajib disertakan.",
		})
	}

	isStaff := user.IsPlatformStaff()

	// Validasi lampiran tiket (SECURITY: N-65 Cegah IDOR lampiran dokumen sensitif antar-tenant & re-binding)
	if err := h.validateSupportAttachmentsBatch(req.Attachments, isStaff); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": fmt.Sprintf("Lampiran tiket tidak valid: %s", err.Error()),
		})
	}

	// Resolve targeted store context (Store-Scoped Best Practice)
	var store models.Store
	var storeID *uint
	targetSlug := strings.TrimSpace(req.StoreSlug)
	if targetSlug == "" {
		targetSlug = strings.TrimSpace(c.Get("X-Store-Slug"))
	}

	canScopeStaffStore := isStaff && (user.IsSuperadmin() ||
		services.GetRBACServiceForDB(h.db).HasPermission(user, "support:tickets:reply") ||
		services.GetRBACServiceForDB(h.db).HasPermission(user, "support:tickets:read"))

	if targetSlug != "" {
		if err := h.db.Where("LOWER(slug) = ?", strings.ToLower(targetSlug)).First(&store).Error; err == nil && store.ID != 0 {
			if store.UserID == user.ID || canScopeStaffStore {
				storeID = &store.ID
			}
		}
	} else if req.StoreID != nil && *req.StoreID != 0 {
		if err := h.db.Where("id = ?", *req.StoreID).First(&store).Error; err == nil && store.ID != 0 {
			if store.UserID == user.ID || canScopeStaffStore {
				storeID = &store.ID
			}
		}
	}

	if storeID == nil {
		if ctxStore, ok := c.Locals("store").(*models.Store); ok && ctxStore != nil && ctxStore.ID != 0 {
			if ctxStore.UserID == user.ID || canScopeStaffStore {
				store = *ctxStore
				storeID = &store.ID
			}
		}
	}

	// Fallback to user's first store only if no specific store was specified but user owns a store
	if storeID == nil {
		if err := h.db.Where("user_id = ?", user.ID).Order("id ASC").First(&store).Error; err == nil && store.ID != 0 {
			storeID = &store.ID
		}
	}

	now := time.Now().UTC()

	// Anti-spam guard for compliance appeals: 1 active appeal at a time, 24h cooldown after rejection, max 2 per episode
	if !isStaff && storeID != nil && store.ID > 0 && isComplianceAppealTicket(category, subject) {
		_, _, policy := evaluateStoreAppealPolicy(h.db, &store, now)
		if !policy.CanReappeal {
			statusCode := fiber.StatusTooManyRequests
			if policy.BlockedCode == "active_appeal_exists" {
				statusCode = fiber.StatusConflict
			}
			return c.Status(statusCode).JSON(fiber.Map{
				"success":               false,
				"code":                  strings.ToUpper(policy.BlockedCode),
				"message":               policy.BlockedReason,
				"appeal_policy":         policy,
				"reappeal_available_at": policy.AvailableAt,
			})
		}
	}

	// Compute Multi-Tier Business-Hours SLA (Mon-Fri 08:00-17:00 WIB)
	storePlan := ""
	if storeID != nil {
		storePlan = strings.ToLower(string(store.Plan))
	}
	slaDuration := services.ResolveSupportSLADuration(storePlan)
	slaDueAt := services.CalculateBusinessHoursSLA(now, slaDuration)

	idemCached, idemInFlight, idemKey := acquireSupportIdempotency(c.Context(), "create_ticket", user.ID, c.Get("Idempotency-Key"))
	if idemInFlight {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{
			"success": false,
			"message": "Permintaan pembuatan tiket yang sama sedang diproses.",
		})
	}
	if idemCached != nil {
		c.Set("X-Idempotent-Replay", "true")
		c.Set("Content-Type", "application/json; charset=utf-8")
		return c.Status(idemCached.StatusCode).Send(idemCached.Body)
	}
	idemCompleted := false
	defer func() {
		if !idemCompleted {
			releaseSupportIdempotency(c.Context(), idemKey)
		}
	}()

	// Automated SLA & Welcome Auto-Responder (Instant Trigger)
	var systemUserID uint = 1
	var firstAdmin models.User
	if err := h.db.Where("platform_role IN ?", []string{"superadmin", "support"}).Order("id ASC").First(&firstAdmin).Error; err == nil && firstAdmin.ID != 0 {
		systemUserID = firstAdmin.ID
	}

	isWorkingHour := services.IsSupportWorkingHour(now)
	slaTargetLabel := services.FormatSLATargetLabel(storePlan)
	merchantName := user.Name
	if merchantName == "" {
		merchantName = "Bapak/Ibu Merchant"
	}

	var ticket models.SupportTicket
	var txErr error
	const maxTicketNumberAttempts = 5
	for attempt := 0; attempt < maxTicketNumberAttempts; attempt++ {
		ticketNumber := generateTicketNumber()
		ticket = models.SupportTicket{
			TicketNumber:  ticketNumber,
			UserID:        user.ID,
			StoreID:       storeID,
			Subject:       subject,
			Category:      category,
			Priority:      priority,
			Status:        "open",
			SLADueAt:      &slaDueAt,
			SLABreached:   false,
			LastMessageAt: now,
			CreatedAt:     now,
			UpdatedAt:     now,
		}

		var autoMsgContent string
		if isWorkingHour {
			autoMsgContent = fmt.Sprintf("Halo %s, terima kasih telah menghubungi Layanan Bantuan Catavor. Tiket Anda #%s telah masuk ke antrean tim Customer Support kami dengan target respon pertama %s.", merchantName, ticket.TicketNumber, slaTargetLabel)
		} else {
			autoMsgContent = fmt.Sprintf("Halo %s, pesan Anda pada tiket #%s telah kami terima. Saat ini layanan bantuan sedang berada di luar jam operasional (Senin - Jumat, 08:00 - 17:00 WIB). Tim CS Catavor akan membalas kendala Anda mulai pukul 08:00 WIB pada hari kerja berikutnya (target %s).", merchantName, ticket.TicketNumber, slaTargetLabel)
		}

		// ACID Atomic Database Transaction (AGENTS.md Rule 5 & Rule 10)
		txErr = h.db.Transaction(func(tx *gorm.DB) error {
			if err := tx.Create(&ticket).Error; err != nil {
				return err
			}

			// Create initial message
			msg := models.SupportMessage{
				TicketID:       ticket.ID,
				SenderID:       user.ID,
				SenderType:     "user",
				Message:        initialMessage,
				IsInternalNote: false,
				CreatedAt:      now,
			}
			if err := tx.Create(&msg).Error; err != nil {
				return err
			}

			// Save attachments
			if len(req.Attachments) > 0 {
				for _, att := range req.Attachments {
					if attachment, ok := h.buildSupportAttachment(msg.ID, att, now); ok {
						if err := tx.Create(&attachment).Error; err != nil {
							return err
						}
					}
				}
			}

			autoMsg := models.SupportMessage{
				TicketID:       ticket.ID,
				SenderID:       systemUserID,
				SenderType:     "system",
				Message:        autoMsgContent,
				IsInternalNote: false,
				CreatedAt:      now.Add(time.Second),
			}
			return tx.Create(&autoMsg).Error
		})

		if txErr == nil {
			break
		}
		if !isUniqueConstraintErr(txErr) {
			break
		}
	}

	if txErr != nil {
		log.Error().Err(txErr).Uint("user_id", user.ID).Msg("support: gagal membuat tiket dalam DB transaction")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal membuat tiket bantuan baru.",
		})
	}

	// Preload ticket relations
	h.db.Preload("User").Preload("Store").Preload("AssignedAgent").Preload("Messages.Attachments").First(&ticket, ticket.ID)

	targetStoreID := uint(0)
	var targetStoreSlug string
	var targetStoreTitle string
	if ticket.Store != nil {
		targetStoreSlug = ticket.Store.Slug
		targetStoreTitle = ticket.Store.StoreTitle
	}
	if ticket.StoreID != nil {
		targetStoreID = *ticket.StoreID
	}

	recordSupportMerchantActivity(h.db, c, user, &ticket, "support.ticket_created",
		fmt.Sprintf("Membuat tiket bantuan #%s: %s", ticket.TicketNumber, ticket.Subject),
		map[string]interface{}{
			"category": ticket.Category,
			"priority": ticket.Priority,
			"status":   ticket.Status,
		})

	merchantNotifActionURL := "/admin/help?ticket=" + ticket.TicketNumber
	if targetStoreSlug != "" {
		merchantNotifActionURL = "/" + targetStoreSlug + merchantNotifActionURL
	}
	persistSupportMerchantNotification(h.db, user.ID, targetStoreID, targetStoreTitle, models.Notification{
		ID:             fmt.Sprintf("notif_ticket_created_%d", ticket.ID),
		Title:          fmt.Sprintf("Tiket Bantuan #%s Terkirim", ticket.TicketNumber),
		Category:       "BANTUAN CS",
		Message:        fmt.Sprintf("Tiket \"%s\" telah diterima tim Customer Support kami (target respon %s).", ticket.Subject, slaTargetLabel),
		Type:           "ticket",
		ActionEnabled:  true,
		ActionType:     "navigate",
		LinkSubTab:     "help",
		ActionLabel:    "Lihat Tiket",
		ActionURL:      merchantNotifActionURL,
		RetentionHours: 720,
		CreatedAt:      now,
		UpdatedAt:      now,
	})
	_, _ = services.CreatePlatformSystemNotification(h.db, models.Notification{
		ID:             fmt.Sprintf("notif_admin_ticket_created_%d", ticket.ID),
		Title:          fmt.Sprintf("Tiket Bantuan Baru #%s", ticket.TicketNumber),
		Category:       "BANTUAN",
		Message:        fmt.Sprintf("%s mengajukan tiket baru: \"%s\" (%s).", merchantName, ticket.Subject, ticket.Priority),
		Type:           "ticket",
		ActionEnabled:  true,
		ActionType:     "navigate",
		LinkSubTab:     "tickets",
		ActionLabel:    "Buka Tiket",
		ActionURL:      "/admin?tab=tickets",
		RetentionHours: 720,
		CreatedAt:      now,
		UpdatedAt:      now,
	}, true)

	// Broadcast real-time ticket event to all Superadmin & Support staff via SSE
	go services.GetNotificationHub().BroadcastTicketEvent("ticket_created", ticket, 0, targetStoreID, "superadmin")
	services.NotifyTelegramSupportTicketCreated(&ticket)

	// Send transactional email confirmation for new appeal or support ticket (#17)
	if strings.TrimSpace(user.Email) != "" {
		storeTitleForEmail := "Katalog Anda"
		storeSlugForEmail := ""
		if ticket.Store != nil {
			if strings.TrimSpace(ticket.Store.StoreTitle) != "" {
				storeTitleForEmail = ticket.Store.StoreTitle
			}
			storeSlugForEmail = ticket.Store.Slug
		}
		isAppealTicket := ticket.Category == "appeal" || ticket.Category == "compliance" || strings.Contains(strings.ToLower(ticket.Subject), "banding")
		if isAppealTicket {
			caseNum := ""
			if targetStoreID > 0 && h.db.Migrator().HasTable(&models.Report{}) {
				var rpt models.Report
				if err := h.db.Select("report_number").Where("store_id = ? AND action_taken IN ('catalog_suspended', 'item_locked', 'item_hidden')", targetStoreID).Order("id DESC").First(&rpt).Error; err == nil {
					caseNum = rpt.ReportNumber
				}
			}
			subj, bodyHTML := services.BuildAppealReceivedEmail(user.Name, storeTitleForEmail, ticket.TicketNumber, caseNum, storeSlugForEmail)
			_, _ = services.EnqueueEmail(user.Email, user.Name, "Catavor Trust & Safety", subj, bodyHTML, "appeal_received", ticket.TicketNumber)
		} else {
			subj, bodyHTML := services.BuildTicketCreatedEmail(user.Name, storeTitleForEmail, ticket.TicketNumber, ticket.Subject, humanSupportCategoryLabel(ticket.Category), storeSlugForEmail)
			_, _ = services.EnqueueEmail(user.Email, user.Name, "Catavor Customer Support", subj, bodyHTML, "ticket_created", ticket.TicketNumber)
		}
	}

	respBody := fiber.Map{
		"success": true,
		"message": "Tiket bantuan berhasil dibuat.",
		"data":    ticket,
	}
	completeSupportIdempotency(c.Context(), idemKey, fiber.StatusCreated, respBody)
	idemCompleted = true

	return c.Status(fiber.StatusCreated).JSON(respBody)
}

// ReplyTicket sends a reply message with screenshot attachments to an existing ticket.
func (h *SupportHandler) ReplyTicket(c *fiber.Ctx) error {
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

	id := c.Params("id")
	var ticket models.SupportTicket

	q := h.db.Where("user_id = ?", user.ID)
	if num, err := strconv.ParseUint(strings.TrimSpace(id), 10, 64); err == nil && num > 0 {
		q = q.Where("id = ? OR ticket_number = ?", num, id)
	} else {
		q = q.Where("ticket_number = ?", id)
	}
	if err := q.First(&ticket).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Tiket tidak ditemukan atau Anda tidak memiliki izin.",
		})
	}

	if ticket.Status == "closed" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Tiket bantuan ini telah ditutup permanen (Read-Only) dan diarsipkan. Silakan buat tiket bantuan baru jika ada kendala lanjutan.",
		})
	}
	if ticket.Status == "resolved" && isComplianceAppealTicket(ticket.Category, ticket.Subject) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Tiket banding ini sudah memiliki keputusan resmi Tim Kepatuhan (Read-Only) dan tidak dapat dibalas lagi.",
		})
	}

	var req ReplyTicketRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	messageText := security.SanitizeRichText(req.Message, 5000)
	if messageText == "" && len(req.Attachments) == 0 {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Pesan atau lampiran gambar wajib disertakan.",
		})
	}

	// Validasi lampiran tiket (SECURITY: N-65 Cegah IDOR lampiran dokumen sensitif antar-tenant & re-binding)
	if err := h.validateSupportAttachmentsBatch(req.Attachments, user.IsPlatformStaff()); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": fmt.Sprintf("Lampiran balasan tiket tidak valid: %s", err.Error()),
		})
	}

	idemCached, idemInFlight, idemKey := acquireSupportIdempotency(c.Context(), fmt.Sprintf("reply_ticket_%d", ticket.ID), user.ID, c.Get("Idempotency-Key"))
	if idemInFlight {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{
			"success": false,
			"message": "Balasan tiket yang sama sedang diproses.",
		})
	}
	if idemCached != nil {
		c.Set("X-Idempotent-Replay", "true")
		c.Set("Content-Type", "application/json; charset=utf-8")
		return c.Status(idemCached.StatusCode).Send(idemCached.Body)
	}
	idemCompleted := false
	defer func() {
		if !idemCompleted {
			releaseSupportIdempotency(c.Context(), idemKey)
		}
	}()

	now := time.Now().UTC()
	msg := models.SupportMessage{
		TicketID:       ticket.ID,
		SenderID:       user.ID,
		SenderType:     "user",
		Message:        messageText,
		IsInternalNote: false,
		CreatedAt:      now,
	}

	// Auto-Reopen if ticket was resolved, or set to waiting_agent
	if ticket.Status == "resolved" {
		ticket.Status = "waiting_agent"
		ticket.ResolvedAt = nil
		ticket.ClosedAt = nil
	} else {
		ticket.Status = "waiting_agent"
	}
	ticket.ReminderCount = 0
	ticket.ReminderSentAt = nil
	ticket.LastMessageAt = now
	ticket.UpdatedAt = now

	// ACID Atomic Database Transaction (AGENTS.md Rule 5 & Rule 10)
	txErr := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&msg).Error; err != nil {
			return err
		}

		// Save attachments
		if len(req.Attachments) > 0 {
			for _, att := range req.Attachments {
				if attachment, ok := h.buildSupportAttachment(msg.ID, att, now); ok {
					if err := tx.Create(&attachment).Error; err != nil {
						return err
					}
				}
			}
		}

		return tx.Save(&ticket).Error
	})

	if txErr != nil {
		log.Error().Err(txErr).Uint("ticket_id", ticket.ID).Msg("support: gagal membalas tiket dalam DB transaction")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mengirim balasan tiket.",
		})
	}

	database.InvalidateTicketCache(c.Context(), ticket.ID)

	// Preload created message
	h.db.Preload("Attachments").Preload("Sender").First(&msg, msg.ID)

	targetStoreID := uint(0)
	if ticket.StoreID != nil {
		targetStoreID = *ticket.StoreID
	}
	var ticketStoreSlug string
	var ticketStoreTitle string
	if ticket.Store != nil && ticket.Store.Slug != "" {
		ticketStoreSlug = ticket.Store.Slug
		ticketStoreTitle = ticket.Store.StoreTitle
	} else if targetStoreID > 0 {
		var st models.Store
		if err := h.db.Select("slug, store_title").Where("id = ?", targetStoreID).First(&st).Error; err == nil {
			ticketStoreSlug = st.Slug
			ticketStoreTitle = st.StoreTitle
		}
	}

	recordSupportMerchantActivity(h.db, c, user, &ticket, "support.ticket_reply",
		fmt.Sprintf("Mengirim balasan pada tiket bantuan #%s.", ticket.TicketNumber),
		map[string]interface{}{
			"message_id": msg.ID,
			"status":     ticket.Status,
		})

	merchantReplyNotifURL := "/admin/help?ticket=" + ticket.TicketNumber
	if ticketStoreSlug != "" {
		merchantReplyNotifURL = "/" + ticketStoreSlug + merchantReplyNotifURL
	}
	persistSupportMerchantNotification(h.db, user.ID, targetStoreID, ticketStoreTitle, models.Notification{
		ID:             fmt.Sprintf("notif_ticket_reply_user_%d_%d", ticket.ID, msg.ID),
		Title:          fmt.Sprintf("Balasan Tiket #%s Terkirim", ticket.TicketNumber),
		Category:       "BANTUAN CS",
		Message:        fmt.Sprintf("Balasan Anda pada tiket \"%s\" telah diteruskan ke tim Customer Support.", ticket.Subject),
		Type:           "ticket",
		ActionEnabled:  true,
		ActionType:     "navigate",
		LinkSubTab:     "help",
		ActionLabel:    "Lihat Tiket",
		ActionURL:      merchantReplyNotifURL,
		RetentionHours: 720,
		CreatedAt:      now,
		UpdatedAt:      now,
	})

	_, _ = services.CreatePlatformSystemNotification(h.db, models.Notification{
		ID:             fmt.Sprintf("notif_admin_ticket_reply_%d_%d", ticket.ID, msg.ID),
		Title:          fmt.Sprintf("Balasan Merchant #%s", ticket.TicketNumber),
		Category:       "BANTUAN",
		Message:        fmt.Sprintf("%s membalas tiket \"%s\".", user.Name, ticket.Subject),
		Type:           "ticket",
		ActionEnabled:  true,
		ActionType:     "navigate",
		LinkSubTab:     "tickets",
		ActionLabel:    "Lihat Balasan",
		ActionURL:      "/admin?tab=tickets",
		RetentionHours: 720,
		CreatedAt:      now,
		UpdatedAt:      now,
	}, true)

	// Broadcast real-time ticket reply event to all Superadmin & Support staff via SSE
	go services.GetNotificationHub().BroadcastTicketEvent("ticket_reply_from_user", map[string]interface{}{
		"ticket_id":     ticket.ID,
		"ticket_number": ticket.TicketNumber,
		"store_id":      ticket.StoreID,
		"store_slug":    ticketStoreSlug,
		"subject":       ticket.Subject,
		"status":        ticket.Status,
		"priority":      ticket.Priority,
		"sender_name":   user.Name,
		"message":       msg,
	}, 0, targetStoreID, "superadmin")
	services.NotifyTelegramSupportTicketReply(&ticket, user.Name, ticketStoreSlug, messageText)

	respBody := fiber.Map{
		"success": true,
		"message": "Pesan balasan berhasil dikirim.",
		"data":    msg,
	}
	completeSupportIdempotency(c.Context(), idemKey, fiber.StatusCreated, respBody)
	idemCompleted = true

	return c.Status(fiber.StatusCreated).JSON(respBody)
}

// CloseMyTicket allows the ticket owner (merchant) to mark their own ticket as closed/resolved.
func (h *SupportHandler) CloseMyTicket(c *fiber.Ctx) error {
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

	id := c.Params("id")
	var ticket models.SupportTicket
	q := h.db.Where("user_id = ?", user.ID)
	if num, err := strconv.ParseUint(strings.TrimSpace(id), 10, 64); err == nil && num > 0 {
		q = q.Where("id = ? OR ticket_number = ?", num, id)
	} else {
		q = q.Where("ticket_number = ?", id)
	}
	if err := q.First(&ticket).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Tiket tidak ditemukan atau Anda tidak memiliki izin.",
		})
	}

	if ticket.Status == "closed" {
		return c.JSON(fiber.Map{
			"success": true,
			"message": "Tiket bantuan sudah ditutup sebelumnya.",
			"data":    ticket,
		})
	}

	oldStatus := ticket.Status
	now := time.Now().UTC()
	actorName := strings.TrimSpace(user.Name)
	if actorName == "" {
		actorName = "Pengelola Katalog"
	}

	if txErr := h.db.Transaction(func(tx *gorm.DB) error {
		ticket.Status = "closed"
		ticket.ClosedAt = &now
		if ticket.ResolvedAt == nil {
			ticket.ResolvedAt = &now
		}
		ticket.LastMessageAt = now
		ticket.UpdatedAt = now
		if err := tx.Save(&ticket).Error; err != nil {
			return err
		}
		closeMsg := models.SupportMessage{
			TicketID:       ticket.ID,
			SenderID:       resolveSupportSystemSenderID(tx, user.ID),
			SenderType:     "system",
			Message:        fmt.Sprintf("Tiket #%s ditandai selesai dan ditutup oleh %s.", ticket.TicketNumber, actorName),
			IsInternalNote: false,
			CreatedAt:      now,
		}
		return tx.Create(&closeMsg).Error
	}); txErr != nil {
		log.Error().Err(txErr).Uint("ticket_id", ticket.ID).Msg("support: gagal menutup tiket oleh merchant")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menutup tiket bantuan.",
		})
	}

	database.InvalidateTicketCache(c.Context(), ticket.ID)

	targetStoreID := uint(0)
	ticketStoreSlug := ""
	ticketStoreTitle := ""
	if ticket.StoreID != nil && *ticket.StoreID > 0 {
		targetStoreID = *ticket.StoreID
		var st models.Store
		if err := h.db.Select("slug, store_title").Where("id = ?", targetStoreID).First(&st).Error; err == nil {
			ticketStoreSlug = st.Slug
			ticketStoreTitle = st.StoreTitle
		}
	}

	recordSupportMerchantActivity(h.db, c, user, &ticket, "support.ticket_closed",
		fmt.Sprintf("Menandai selesai dan menutup tiket #%s secara mandiri.", ticket.TicketNumber),
		map[string]interface{}{
			"old_status": oldStatus,
			"new_status": "closed",
		})

	merchantCloseNotifURL := "/admin/help?ticket=" + ticket.TicketNumber
	if ticketStoreSlug != "" {
		merchantCloseNotifURL = "/" + ticketStoreSlug + merchantCloseNotifURL
	}
	persistSupportMerchantNotification(h.db, user.ID, targetStoreID, ticketStoreTitle, models.Notification{
		ID:             fmt.Sprintf("notif_ticket_closed_user_%d_%d", ticket.ID, now.UnixNano()),
		Title:          fmt.Sprintf("Tiket #%s Ditutup", ticket.TicketNumber),
		Category:       "BANTUAN CS",
		Message:        fmt.Sprintf("Tiket bantuan \"%s\" telah ditandai selesai dan ditutup.", ticket.Subject),
		Type:           "ticket",
		ActionEnabled:  true,
		ActionType:     "navigate",
		LinkSubTab:     "help",
		ActionLabel:    "Lihat Riwayat Tiket",
		ActionURL:      merchantCloseNotifURL,
		RetentionHours: 720,
		CreatedAt:      now,
		UpdatedAt:      now,
	})

	_, _ = services.CreatePlatformSystemNotification(h.db, models.Notification{
		ID:             fmt.Sprintf("notif_admin_ticket_closed_%d_%d", ticket.ID, now.UnixNano()),
		Title:          fmt.Sprintf("Tiket #%s Ditutup Merchant", ticket.TicketNumber),
		Category:       "BANTUAN",
		Message:        fmt.Sprintf("%s menutup tiket \"%s\" karena kendala telah selesai.", actorName, ticket.Subject),
		Type:           "ticket",
		ActionEnabled:  true,
		ActionType:     "navigate",
		LinkSubTab:     "tickets",
		ActionLabel:    "Lihat Tiket",
		ActionURL:      "/admin?tab=tickets",
		RetentionHours: 720,
		CreatedAt:      now,
		UpdatedAt:      now,
	}, true)

	go services.GetNotificationHub().BroadcastTicketEvent("ticket_status_updated", map[string]interface{}{
		"ticket_id":     ticket.ID,
		"ticket_number": ticket.TicketNumber,
		"store_id":      ticket.StoreID,
		"store_slug":    ticketStoreSlug,
		"status":        ticket.Status,
		"priority":      ticket.Priority,
		"old_status":    oldStatus,
		"closed_by":     "merchant",
	}, ticket.UserID, targetStoreID, "superadmin")

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Tiket bantuan berhasil ditandai selesai dan ditutup.",
		"data":    ticket,
	})
}

// -----------------------------------------------------------------------------
// ADMIN / AGENT SUPPORT MODERATION ENDPOINTS
// -----------------------------------------------------------------------------

// ListAllTickets returns all tickets in system with server-side filtering, search, pagination, and triage metrics.
func (h *SupportHandler) ListAllTickets(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	page, _ := strconv.Atoi(c.Query("page", "1"))
	if page < 1 {
		page = 1
	}
	limit, _ := strconv.Atoi(c.Query("limit", "20"))
	if limit < 1 {
		limit = 20
	} else if limit > 100 {
		limit = 100
	}

	// 1. Calculate Realtime Triage Metrics across all tickets
	var totalCount, actionReqCount, inProgCount, waitUserCount, urgentCount, resolvedCount, slaBreachedCount, myAssignedCount, unassignedCount int64
	nowTime := time.Now().UTC()
	currentStaff, _ := c.Locals("user").(*models.User)
	h.db.Model(&models.SupportTicket{}).Count(&totalCount)
	h.db.Model(&models.SupportTicket{}).Where("status IN (?)", []string{"open", "waiting_agent"}).Count(&actionReqCount)
	h.db.Model(&models.SupportTicket{}).Where("status = ?", "in_progress").Count(&inProgCount)
	h.db.Model(&models.SupportTicket{}).Where("status = ?", "waiting_user").Count(&waitUserCount)
	h.db.Model(&models.SupportTicket{}).Where("priority IN (?) AND status NOT IN (?)", []string{"urgent", "high"}, []string{"resolved", "closed"}).Count(&urgentCount)
	h.db.Model(&models.SupportTicket{}).Where("status IN (?)", []string{"resolved", "closed"}).Count(&resolvedCount)
	h.db.Model(&models.SupportTicket{}).Where("(sla_breached = true OR (status IN ? AND first_response_at IS NULL AND sla_due_at IS NOT NULL AND sla_due_at < ?)) AND status NOT IN (?)", []string{"open", "in_progress", "waiting_agent"}, nowTime, []string{"resolved", "closed"}).Count(&slaBreachedCount)
	h.db.Model(&models.SupportTicket{}).Where("assigned_agent_id IS NULL AND status NOT IN (?)", []string{"resolved", "closed"}).Count(&unassignedCount)
	if currentStaff != nil && currentStaff.ID > 0 {
		h.db.Model(&models.SupportTicket{}).Where("assigned_agent_id = ? AND status NOT IN (?)", currentStaff.ID, []string{"resolved", "closed"}).Count(&myAssignedCount)
	}

	// CSAT Metrics
	var csatRatedCount, csatPositiveCount int64
	var csatAvg float64
	h.db.Model(&models.SupportTicket{}).Where("rating IS NOT NULL AND rating > 0").Count(&csatRatedCount)
	h.db.Model(&models.SupportTicket{}).Where("rating >= 4").Count(&csatPositiveCount)
	h.db.Model(&models.SupportTicket{}).Where("rating IS NOT NULL AND rating > 0").Select("COALESCE(AVG(rating), 0)").Scan(&csatAvg)
	var csatScorePct float64
	if csatRatedCount > 0 {
		csatScorePct = (float64(csatPositiveCount) / float64(csatRatedCount)) * 100.0
	}

	// 2. Build Filtered Query
	query := h.db.Model(&models.SupportTicket{})

	if status := strings.TrimSpace(c.Query("status")); status != "" && status != "all" {
		if status == "action_required" {
			query = query.Where("status IN (?)", []string{"open", "waiting_agent"})
		} else if status == "urgent" {
			query = query.Where("priority IN (?) AND status NOT IN (?)", []string{"urgent", "high"}, []string{"resolved", "closed"})
		} else if status == "resolved" {
			query = query.Where("status IN (?)", []string{"resolved", "closed"})
		} else {
			query = query.Where("status = ?", status)
		}
	}

	if category := strings.TrimSpace(c.Query("category")); category != "" && category != "all" {
		query = query.Where("category = ?", category)
	}

	if priority := strings.TrimSpace(c.Query("priority")); priority != "" && priority != "all" {
		query = query.Where("priority = ?", priority)
	}

	if c.Query("sla_breached") == "true" || c.Query("sla") == "breached" {
		query = query.Where("(sla_breached = true OR (status IN ? AND first_response_at IS NULL AND sla_due_at IS NOT NULL AND sla_due_at < ?)) AND status NOT IN (?)", []string{"open", "in_progress", "waiting_agent"}, nowTime, []string{"resolved", "closed"})
	}

	if assigned := strings.ToLower(strings.TrimSpace(c.Query("assigned"))); assigned != "" && assigned != "all" {
		if assigned == "me" {
			if currentStaff != nil && currentStaff.ID > 0 {
				query = query.Where("assigned_agent_id = ?", currentStaff.ID)
			} else {
				query = query.Where("1 = 0")
			}
		} else if assigned == "unassigned" {
			query = query.Where("assigned_agent_id IS NULL")
		} else if aid, err := strconv.ParseUint(assigned, 10, 64); err == nil && aid > 0 {
			query = query.Where("assigned_agent_id = ?", uint(aid))
		}
	}

	if timeRange := strings.TrimSpace(c.Query("time_range")); timeRange != "" && timeRange != "all" {
		now := time.Now().UTC()
		if timeRange == "30d" {
			cutoff := now.AddDate(0, 0, -30)
			query = query.Where("created_at >= ? OR updated_at >= ?", cutoff, cutoff)
		} else if timeRange == "90d" {
			cutoff := now.AddDate(0, 0, -90)
			query = query.Where("created_at >= ? OR updated_at >= ?", cutoff, cutoff)
		}
	}

	if q := security.SanitizePlainText(c.Query("q"), 120); q != "" {
		words := strings.Fields(q)
		if len(words) > 5 {
			words = words[:5]
		}
		for _, w := range words {
			cleanW := strings.TrimPrefix(w, "#")
			if cleanW == "" {
				continue
			}
			escapedW := escapeLikePattern(strings.ToLower(cleanW))
			term := "%" + escapedW + "%"
			query = query.Where(
				"(LOWER(ticket_number) LIKE ? ESCAPE '\\' OR LOWER(subject) LIKE ? ESCAPE '\\' OR LOWER(category) LIKE ? ESCAPE '\\' OR LOWER(priority) LIKE ? ESCAPE '\\' OR LOWER(status) LIKE ? ESCAPE '\\' OR user_id IN (SELECT id FROM users WHERE LOWER(name) LIKE ? ESCAPE '\\' OR LOWER(email) LIKE ? ESCAPE '\\') OR store_id IN (SELECT id FROM stores WHERE LOWER(store_title) LIKE ? ESCAPE '\\' OR LOWER(slug) LIKE ? ESCAPE '\\') OR EXISTS (SELECT 1 FROM support_messages sm WHERE sm.ticket_id = support_tickets.id AND LOWER(sm.message) LIKE ? ESCAPE '\\'))",
				term, term, term, term, term, term, term, term, term, term,
			)
		}
	}

	var filteredCount int64
	query.Count(&filteredCount)

	offset := (page - 1) * limit
	var tickets []models.SupportTicket
	if err := query.Session(&gorm.Session{}).
		Preload("User").
		Preload("Store").
		Preload("AssignedAgent").
		Order("COALESCE(NULLIF(last_message_at, '0001-01-01 00:00:00+00'), updated_at, created_at) DESC, id DESC").
		Limit(limit).
		Offset(offset).
		Find(&tickets).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mengambil data antrean tiket.",
		})
	}

	if len(tickets) > 0 {
		ticketIDs := make([]uint, len(tickets))
		for i, t := range tickets {
			ticketIDs[i] = t.ID
		}

		type unreadRes struct {
			TicketID uint `gorm:"column:ticket_id"`
			Count    int  `gorm:"column:count"`
		}
		var unreadRows []unreadRes
		h.db.Model(&models.SupportMessage{}).
			Select("ticket_id, COUNT(id) as count").
			Where("ticket_id IN (?) AND sender_type = ? AND read_at IS NULL", ticketIDs, "user").
			Group("ticket_id").
			Scan(&unreadRows)

		unreadMap := make(map[uint]int, len(unreadRows))
		for _, r := range unreadRows {
			unreadMap[r.TicketID] = r.Count
		}

		var latestMessages []models.SupportMessage
		h.db.Raw(`
			SELECT sm.* FROM support_messages sm
			INNER JOIN (
				SELECT ticket_id, MAX(id) as max_id 
				FROM support_messages 
				WHERE ticket_id IN (?) AND is_internal_note = false AND deleted_at IS NULL 
				GROUP BY ticket_id
			) latest ON sm.id = latest.max_id
		`, ticketIDs).Scan(&latestMessages)

		latestMsgMap := make(map[uint]models.SupportMessage, len(latestMessages))
		for _, lm := range latestMessages {
			latestMsgMap[lm.TicketID] = lm
		}

		type attRes struct {
			TicketID uint `gorm:"column:ticket_id"`
			Count    int  `gorm:"column:count"`
		}
		var attRows []attRes
		h.db.Table("support_attachments").
			Select("support_messages.ticket_id, COUNT(support_attachments.id) as count").
			Joins("INNER JOIN support_messages ON support_messages.id = support_attachments.message_id").
			Where("support_messages.ticket_id IN (?) AND support_attachments.deleted_at IS NULL AND support_messages.deleted_at IS NULL", ticketIDs).
			Group("support_messages.ticket_id").
			Scan(&attRows)

		attMap := make(map[uint]int, len(attRows))
		for _, r := range attRows {
			attMap[r.TicketID] = r.Count
		}

		// 3. Batch count all active messages (including internal notes for staff overview)
		var msgCountRows []attRes
		h.db.Model(&models.SupportMessage{}).
			Select("ticket_id, COUNT(id) as count").
			Where("ticket_id IN (?) AND deleted_at IS NULL", ticketIDs).
			Group("ticket_id").
			Scan(&msgCountRows)

		msgCountMap := make(map[uint]int, len(msgCountRows))
		for _, r := range msgCountRows {
			msgCountMap[r.TicketID] = r.Count
		}

		outcomes := resolveAppealOutcomes(h.db, tickets)

		for i := range tickets {
			tickets[i].UnreadCount = unreadMap[tickets[i].ID]
			tickets[i].AttachmentCount = attMap[tickets[i].ID]
			tickets[i].MessageCount = msgCountMap[tickets[i].ID]
			if out, ok := outcomes[tickets[i].ID]; ok {
				tickets[i].AppealDecision = out.Decision
				tickets[i].DecisionOfficialReason = out.OfficialReason
				tickets[i].DecidedAt = out.DecidedAt
				tickets[i].DecidedBy = out.DecidedBy
			}
			if lm, ok := latestMsgMap[tickets[i].ID]; ok {
				tickets[i].Messages = []models.SupportMessage{lm}
			} else {
				tickets[i].Messages = []models.SupportMessage{}
			}
		}
	}

	totalPages := 0
	if filteredCount > 0 {
		totalPages = int((filteredCount + int64(limit) - 1) / int64(limit))
	}
	hasMore := page < totalPages

	return c.JSON(fiber.Map{
		"success": true,
		"count":   len(tickets),
		"data":    tickets,
		"metrics": fiber.Map{
			"total":              totalCount,
			"action_required":    actionReqCount,
			"in_progress":        inProgCount,
			"waiting_user":       waitUserCount,
			"urgent":             urgentCount,
			"resolved":           resolvedCount,
			"sla_breached":       slaBreachedCount,
			"my_assigned":        myAssignedCount,
			"unassigned":         unassignedCount,
			"csat_rated_count":   csatRatedCount,
			"csat_avg":           fmt.Sprintf("%.1f", csatAvg),
			"csat_score_percent": int(csatScorePct),
		},
		"pagination": fiber.Map{
			"page":        page,
			"limit":       limit,
			"total_items": filteredCount,
			"total_pages": totalPages,
			"has_more":    hasMore,
		},
	})
}

// GetAdminTicketDetails returns full ticket with chronological messages (including internal notes), sender info, attachments, and store data.
func (h *SupportHandler) GetAdminTicketDetails(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	id := c.Params("id")
	var ticket models.SupportTicket

	q := h.db.Preload("User").Preload("Store").Preload("AssignedAgent")
	if num, err := strconv.ParseUint(strings.TrimSpace(id), 10, 64); err == nil && num > 0 {
		q = q.Where("id = ? OR ticket_number = ?", num, id)
	} else {
		q = q.Where("ticket_number = ?", id)
	}
	if err := q.First(&ticket).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Tiket tidak ditemukan.",
		})
	}

	// Tandai pesan user di tiket ini sebagai sudah dibaca oleh tim CS/Admin
	now := time.Now().UTC()
	h.db.Model(&models.SupportMessage{}).
		Where("ticket_id = ? AND sender_type = ? AND read_at IS NULL", ticket.ID, "user").
		Update("read_at", now)

	var messages []models.SupportMessage
	h.db.Where("ticket_id = ?", ticket.ID).
		Preload("Attachments").
		Preload("Sender").
		Order("created_at ASC, id ASC").
		Find(&messages)
	sanitizeSystemMessageSenders(messages)

	return c.JSON(fiber.Map{
		"success": true,
		"data": fiber.Map{
			"ticket":            ticket,
			"messages":          messages,
			"id":                ticket.ID,
			"ticket_number":     ticket.TicketNumber,
			"subject":           ticket.Subject,
			"category":          ticket.Category,
			"priority":          ticket.Priority,
			"status":            ticket.Status,
			"assigned_agent_id": ticket.AssignedAgentID,
			"assigned_agent":    ticket.AssignedAgent,
			"user":              ticket.User,
			"store":             ticket.Store,
			"created_at":        ticket.CreatedAt,
			"updated_at":        ticket.UpdatedAt,
		},
	})
}

// ReplyAsAdmin allows CS agents to reply or create internal notes.
func (h *SupportHandler) ReplyAsAdmin(c *fiber.Ctx) error {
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

	id := c.Params("id")
	var ticket models.SupportTicket
	q := h.db
	if num, err := strconv.ParseUint(strings.TrimSpace(id), 10, 64); err == nil && num > 0 {
		q = q.Where("id = ? OR ticket_number = ?", num, id)
	} else {
		q = q.Where("ticket_number = ?", id)
	}
	if err := q.First(&ticket).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Tiket tidak ditemukan.",
		})
	}

	if ticket.Status == "closed" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Tiket ini telah berstatus ditutup permanen (Closed / Read-Only). Buka kembali status tiket terlebih dahulu jika ingin melanjutkan percakapan.",
		})
	}

	var req ReplyTicketRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	messageText := security.SanitizeRichText(req.Message, 5000)
	if messageText == "" && len(req.Attachments) == 0 {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Pesan balasan wajib diisi.",
		})
	}

	// Validasi lampiran tiket (SECURITY: N-65 Cegah IDOR lampiran dokumen sensitif antar-tenant & re-binding)
	if err := h.validateSupportAttachmentsBatch(req.Attachments, true); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": fmt.Sprintf("Lampiran balasan staf tidak valid: %s", err.Error()),
		})
	}

	now := time.Now().UTC()
	msg := models.SupportMessage{
		TicketID:       ticket.ID,
		SenderID:       user.ID,
		SenderType:     "agent",
		Message:        messageText,
		IsInternalNote: req.IsInternalNote,
		CreatedAt:      now,
	}

	var notif *models.Notification
	var actionURL string

	// If not internal note, update ticket status to waiting_user, track First Response SLA & prepare merchant notification
	if !req.IsInternalNote {
		ticket.Status = "waiting_user"

		// Multi-Tier SLA First Response Tracking
		if ticket.FirstResponseAt == nil {
			ticket.FirstResponseAt = &now
			if ticket.SLADueAt != nil && now.After(*ticket.SLADueAt) {
				ticket.SLABreached = true
			}
		}

		// Multi-Channel Outbound Alert: Create In-App Notification for merchant (Store-Scoped)
		notifTargetType := "single_user"
		notifTargetID := ticket.UserID
		actionURL = fmt.Sprintf("/admin/help?ticket=%s", ticket.TicketNumber)

		if ticket.StoreID != nil && *ticket.StoreID > 0 {
			notifTargetType = "single_store"
			notifTargetID = *ticket.StoreID

			var st models.Store
			if err := h.db.Select("slug").Where("id = ?", *ticket.StoreID).First(&st).Error; err == nil && st.Slug != "" {
				actionURL = fmt.Sprintf("/%s/admin/help?ticket=%s", st.Slug, ticket.TicketNumber)
			}
		}

		notif = &models.Notification{
			ID:          fmt.Sprintf("notif-supp-%d-%d", ticket.ID, now.UnixNano()),
			TargetType:  notifTargetType,
			TargetID:    notifTargetID,
			Title:       "Balasan Baru dari CS Catavor",
			Message:     fmt.Sprintf("Tim Customer Support Catavor telah menjawab tiket kendala Anda #%s: \"%s\".", ticket.TicketNumber, ticket.Subject),
			Category:    "BANTUAN",
			Type:        "ticket",
			ActionType:  "navigate",
			LinkSubTab:  "help",
			ActionLabel: "Buka Tiket Bantuan →",
			ActionURL:   actionURL,
			CreatedAt:   now,
			UpdatedAt:   now,
		}
	}
	if !req.IsInternalNote {
		ticket.LastMessageAt = now
	}
	ticket.UpdatedAt = now

	// ACID Atomic Database Transaction (AGENTS.md Rule 5 & Rule 10)
	txErr := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&msg).Error; err != nil {
			return err
		}

		// Save attachments
		if len(req.Attachments) > 0 {
			for _, att := range req.Attachments {
				if attachment, ok := h.buildSupportAttachment(msg.ID, att, now); ok {
					if err := tx.Create(&attachment).Error; err != nil {
						return err
					}
				}
			}
		}

		if notif != nil {
			if err := tx.Create(notif).Error; err != nil {
				return err
			}
		}

		return tx.Save(&ticket).Error
	})

	if txErr != nil {
		log.Error().Err(txErr).Uint("ticket_id", ticket.ID).Msg("support: gagal membalas tiket sebagai admin dalam DB transaction")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mengirim balasan tiket.",
		})
	}

	database.InvalidateTicketCache(c.Context(), ticket.ID)

	if notif != nil {
		services.GetNotificationHub().Broadcast(notif)

		// Transactional Outbox Email Dispatch: Enqueue professional notification email for merchant
		var ticketUser models.User
		if err := h.db.Select("id, name, email").Where("id = ?", ticket.UserID).First(&ticketUser).Error; err == nil && ticketUser.Email != "" {
			recipientName := ticketUser.Name
			if recipientName == "" {
				recipientName = "Pengelola Katalog"
			}
			agentName := user.Name
			if agentName == "" {
				agentName = "Tim Layanan Pelanggan"
			}
			ticketStoreSlug := ""
			ticketStoreTitle := ""
			if ticket.StoreID != nil && *ticket.StoreID > 0 {
				var st models.Store
				if err := h.db.Select("slug, store_title").Where("id = ?", *ticket.StoreID).First(&st).Error; err == nil {
					ticketStoreSlug = st.Slug
					ticketStoreTitle = st.StoreTitle
				}
			}
			mailSub, mailBody := services.BuildSupportReplyEmail(
				recipientName,
				ticketStoreTitle,
				ticket.TicketNumber,
				ticket.Subject,
				agentName,
				messageText,
				ticketStoreSlug,
			)
			_, _ = services.EnqueueEmail(
				ticketUser.Email,
				recipientName,
				"Catavor Customer Support",
				mailSub,
				mailBody,
				"support_reply",
				ticket.TicketNumber,
			)
		}
	}

	h.db.Preload("Attachments").Preload("Sender").First(&msg, msg.ID)

	targetStoreID := uint(0)
	var ticketStoreSlug string
	if ticket.StoreID != nil && *ticket.StoreID > 0 {
		targetStoreID = *ticket.StoreID
		var st models.Store
		if err := h.db.Select("slug").Where("id = ?", *ticket.StoreID).First(&st).Error; err == nil {
			ticketStoreSlug = st.Slug
		}
	}

	if req.IsInternalNote {
		recordSupportAdminActivity(h.db, c, &ticket, "support.ticket_internal_note", ticket.TicketNumber,
			fmt.Sprintf("Menambahkan catatan internal staf pada tiket #%s.", ticket.TicketNumber),
			map[string]interface{}{"message_id": msg.ID})

		// Catatan internal staf hanya boleh disiarkan ke staf pengelola platform,
		// DILARANG keras disiarkan ke koneksi SSE milik merchant.
		services.SafeGo("ticket_internal_note_sse", func() {
			services.GetNotificationHub().BroadcastTicketEvent("ticket_internal_note_added", map[string]interface{}{
				"ticket_id":        ticket.ID,
				"ticket_number":    ticket.TicketNumber,
				"store_id":         ticket.StoreID,
				"store_slug":       ticketStoreSlug,
				"status":           ticket.Status,
				"is_internal_note": true,
			}, 0, 0, "superadmin")
		})
	} else {
		recordSupportAdminActivity(h.db, c, &ticket, "support.ticket_reply_admin", ticket.TicketNumber,
			fmt.Sprintf("Mengirim balasan staf pada tiket #%s.", ticket.TicketNumber),
			map[string]interface{}{"message_id": msg.ID, "status": ticket.Status})

		// Broadcast real-time ticket reply event to merchant via SSE (Store-Scoped Isolation)
		services.SafeGo("ticket_reply_sse", func() {
			services.GetNotificationHub().BroadcastTicketEvent("ticket_reply_from_staff", map[string]interface{}{
				"ticket_id":     ticket.ID,
				"ticket_number": ticket.TicketNumber,
				"store_id":      ticket.StoreID,
				"store_slug":    ticketStoreSlug,
				"subject":       ticket.Subject,
				"status":        ticket.Status,
				"message":       msg,
			}, ticket.UserID, targetStoreID, "")
		})
	}

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success": true,
		"message": "Balasan agen CS berhasil dikirim.",
		"data":    msg,
	})
}

func isAllowedTicketStatusTransition(from, to string) bool {
	if from == to {
		return true
	}
	if from == "closed" {
		// Tiket yang sudah ditutup permanen hanya boleh dibuka kembali ke status open atau in_progress.
		return to == "open" || to == "in_progress"
	}
	return isValidSupportStatus(to)
}

func recordSupportAdminActivity(db *gorm.DB, c *fiber.Ctx, ticket *models.SupportTicket, action, title, desc string, changes interface{}) {
	if db == nil {
		return
	}
	actor, _ := c.Locals("user").(*models.User)
	var userID *uint
	actorRole := "superadmin"
	actorName := "Platform Staff"
	actorEmail := ""
	if actor != nil {
		if actor.ID > 0 {
			uid := actor.ID
			userID = &uid
		}
		if r := strings.TrimSpace(actor.PlatformRole); r != "" {
			actorRole = r
		}
		if n := strings.TrimSpace(actor.Name); n != "" {
			actorName = n
		}
		actorEmail = actor.Email
	}
	var storeID *uint
	var entityID *uint
	if ticket != nil {
		storeID = ticket.StoreID
		if ticket.ID > 0 {
			tid := ticket.ID
			entityID = &tid
		}
	}
	services.RecordActivity(services.RecordActivityParams{
		DB:          db,
		StoreID:     storeID,
		UserID:      userID,
		ActorRole:   actorRole,
		ActorName:   actorName,
		ActorEmail:  actorEmail,
		Action:      action,
		Category:    "moderation",
		EntityType:  "support_ticket",
		EntityID:    entityID,
		EntityTitle: title,
		Description: desc,
		Changes:     changes,
		IPAddress:   c.IP(),
		UserAgent:   c.Get("User-Agent"),
	})
}

// AssignTicket assigns or releases ticket ownership for a platform support staff member.
func (h *SupportHandler) AssignTicket(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	actor, ok := c.Locals("user").(*models.User)
	if !ok || actor == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Autentikasi diperlukan.",
		})
	}

	id := c.Params("id")
	var ticket models.SupportTicket
	q := h.db
	if num, err := strconv.ParseUint(strings.TrimSpace(id), 10, 64); err == nil && num > 0 {
		q = q.Where("id = ? OR ticket_number = ?", num, id)
	} else {
		q = q.Where("ticket_number = ?", id)
	}
	if err := q.First(&ticket).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Tiket tidak ditemukan.",
		})
	}

	var req struct {
		AssignedAgentID *uint `json:"assigned_agent_id"`
		Self            bool  `json:"self"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data penugasan tidak valid.",
		})
	}

	var prevAgentID *uint
	if ticket.AssignedAgentID != nil {
		prev := *ticket.AssignedAgentID
		prevAgentID = &prev
	}

	var targetID *uint
	var targetUser models.User
	if req.Self {
		uid := actor.ID
		targetID = &uid
		targetUser = *actor
	} else if req.AssignedAgentID != nil && *req.AssignedAgentID > 0 {
		if err := h.db.First(&targetUser, *req.AssignedAgentID).Error; err != nil {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success": false,
				"message": "Akun agen target tidak ditemukan.",
			})
		}
		rbac := services.GetRBACServiceForDB(h.db)
		if !targetUser.IsSuperadmin() && !rbac.HasPermission(&targetUser, "support:tickets:reply") && !rbac.HasPermission(&targetUser, "support:tickets:read") {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Target pengguna bukan staf dukungan platform yang sah.",
			})
		}
		uid := targetUser.ID
		targetID = &uid
	}

	now := time.Now().UTC()
	ticket.AssignedAgentID = targetID
	ticket.UpdatedAt = now
	if err := h.db.Model(&ticket).Updates(map[string]interface{}{
		"assigned_agent_id": targetID,
		"updated_at":        now,
	}).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memperbarui penugasan tiket.",
		})
	}

	database.InvalidateTicketCache(c.Context(), ticket.ID)
	h.db.Preload("User").Preload("Store").Preload("AssignedAgent").First(&ticket, ticket.ID)

	desc := fmt.Sprintf("Penugasan tiket #%s dilepas.", ticket.TicketNumber)
	if targetID != nil {
		name := strings.TrimSpace(targetUser.Name)
		if name == "" {
			name = fmt.Sprintf("Agen #%d", *targetID)
		}
		desc = fmt.Sprintf("Tiket #%s ditugaskan kepada %s.", ticket.TicketNumber, name)
	}
	recordSupportAdminActivity(h.db, c, &ticket, "support.ticket_assign", ticket.TicketNumber, desc, map[string]interface{}{
		"from_agent_id": prevAgentID,
		"to_agent_id":   targetID,
	})

	targetStoreID := uint(0)
	if ticket.StoreID != nil {
		targetStoreID = *ticket.StoreID
	}
	go services.GetNotificationHub().BroadcastTicketEvent("ticket_updated", map[string]interface{}{
		"ticket_id":         ticket.ID,
		"ticket_number":     ticket.TicketNumber,
		"store_id":          ticket.StoreID,
		"assigned_agent_id": ticket.AssignedAgentID,
		"assigned_agent":    ticket.AssignedAgent,
	}, 0, targetStoreID, "superadmin")

	return c.JSON(fiber.Map{
		"success": true,
		"message": desc,
		"data":    ticket,
	})
}

// UpdateTicketStatus modifies ticket status (resolved, closed, in_progress).
func (h *SupportHandler) UpdateTicketStatus(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	id := c.Params("id")
	var ticket models.SupportTicket
	q := h.db
	if num, err := strconv.ParseUint(strings.TrimSpace(id), 10, 64); err == nil && num > 0 {
		q = q.Where("id = ? OR ticket_number = ?", num, id)
	} else {
		q = q.Where("ticket_number = ?", id)
	}
	if err := q.First(&ticket).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Tiket tidak ditemukan.",
		})
	}

	var req struct {
		Status   string `json:"status"`
		Priority string `json:"priority"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	now := time.Now().UTC()
	oldStatus := ticket.Status
	oldPriority := ticket.Priority
	if strings.TrimSpace(req.Status) != "" {
		newStatus := strings.ToLower(strings.TrimSpace(req.Status))
		if !isValidSupportStatus(newStatus) {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Status tiket tidak valid.",
			})
		}
		if !isAllowedTicketStatusTransition(oldStatus, newStatus) {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": fmt.Sprintf("Transisi status dari '%s' ke '%s' tidak diizinkan. Tiket tertutup harus dibuka kembali ke 'in_progress' atau 'open'.", oldStatus, newStatus),
			})
		}
		ticket.Status = newStatus

		if newStatus == "resolved" {
			ticket.ResolvedAt = &now
			ticket.ClosedAt = nil
		} else if newStatus == "closed" {
			ticket.ClosedAt = &now
			if ticket.ResolvedAt == nil {
				ticket.ResolvedAt = &now
			}
		} else {
			// Reopened or in progress
			ticket.ResolvedAt = nil
			ticket.ClosedAt = nil
		}
	}
	if strings.TrimSpace(req.Priority) != "" {
		newPriority := strings.ToLower(strings.TrimSpace(req.Priority))
		if newPriority == "normal" {
			newPriority = "medium"
		}
		if !isValidSupportPriority(newPriority) {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Prioritas tiket tidak valid.",
			})
		}
		ticket.Priority = newPriority
	}
	ticket.UpdatedAt = now

	targetStoreID := uint(0)
	var ticketStoreSlug string
	if ticket.StoreID != nil && *ticket.StoreID > 0 {
		targetStoreID = *ticket.StoreID
		var st models.Store
		if err := h.db.Select("slug").Where("id = ?", *ticket.StoreID).First(&st).Error; err == nil {
			ticketStoreSlug = st.Slug
		}
	}

	var resolvedNotif *models.Notification
	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(&ticket).Error; err != nil {
			return err
		}

		// Automated Resolution Notice & In-App Notification (When status transitioned to resolved)
		if ticket.Status == "resolved" && oldStatus != "resolved" {
			var merchant models.User
			tx.First(&merchant, ticket.UserID)
			merchantName := merchant.Name
			if merchantName == "" {
				merchantName = "Bapak/Ibu Merchant"
			}

			resolutionMsg := models.SupportMessage{
				TicketID:       ticket.ID,
				SenderID:       resolveSupportSystemSenderID(tx, ticket.UserID),
				SenderType:     "system",
				Message:        fmt.Sprintf("Halo %s, kendala pada tiket #%s telah dinyatakan selesai oleh tim Customer Support kami. Jika kendala masih berlanjut atau ada pertanyaan tambahan, Anda dapat membalas pesan ini kapan saja untuk membuka kembali tiket. Terima kasih telah menggunakan Catavor!", merchantName, ticket.TicketNumber),
				IsInternalNote: false,
				CreatedAt:      now.Add(time.Second),
			}
			if err := tx.Create(&resolutionMsg).Error; err != nil {
				return err
			}

			actionURL := "/admin/help?ticket=" + ticket.TicketNumber
			notifTargetType := "single_user"
			notifTargetID := ticket.UserID
			if ticket.StoreID != nil && *ticket.StoreID > 0 {
				notifTargetType = "single_store"
				notifTargetID = *ticket.StoreID
			}
			if ticketStoreSlug != "" {
				actionURL = "/" + ticketStoreSlug + actionURL
			}
			resolvedNotif = &models.Notification{
				ID:          fmt.Sprintf("notif-supp-res-%d-%d", ticket.ID, time.Now().UnixNano()),
				Title:       fmt.Sprintf("Tiket #%s Dinyatakan Selesai", ticket.TicketNumber),
				Category:    "BANTUAN",
				Message:     fmt.Sprintf("Kendala '%s' telah selesai ditangani. Anda dapat memberi rating atau membalas dalam 7 hari bila masih butuh bantuan.", ticket.Subject),
				Type:        "ticket",
				TargetType:  notifTargetType,
				TargetID:    notifTargetID,
				ActionType:  "navigate",
				LinkSubTab:  "help",
				ActionLabel: "Lihat Tiket",
				ActionURL:   actionURL,
				CreatedAt:   now,
				UpdatedAt:   now,
			}
			if err := tx.Create(resolvedNotif).Error; err != nil {
				return err
			}
		} else if ticket.Status == "closed" && oldStatus != "closed" && oldStatus != "resolved" {
			actionURL := "/admin/help?ticket=" + ticket.TicketNumber
			notifTargetType := "single_user"
			notifTargetID := ticket.UserID
			if ticket.StoreID != nil && *ticket.StoreID > 0 {
				notifTargetType = "single_store"
				notifTargetID = *ticket.StoreID
			}
			if ticketStoreSlug != "" {
				actionURL = "/" + ticketStoreSlug + actionURL
			}
			resolvedNotif = &models.Notification{
				ID:          fmt.Sprintf("notif-supp-cls-%d-%d", ticket.ID, time.Now().UnixNano()),
				Title:       fmt.Sprintf("Tiket #%s Ditutup", ticket.TicketNumber),
				Category:    "BANTUAN",
				Message:     fmt.Sprintf("Tiket kendala '%s' telah ditutup. Anda dapat memberikan penilaian layanan atau membuka tiket baru bila diperlukan.", ticket.Subject),
				Type:        "ticket",
				TargetType:  notifTargetType,
				TargetID:    notifTargetID,
				ActionType:  "navigate",
				LinkSubTab:  "help",
				ActionLabel: "Lihat Tiket",
				ActionURL:   actionURL,
				CreatedAt:   now,
				UpdatedAt:   now,
			}
			if err := tx.Create(resolvedNotif).Error; err != nil {
				return err
			}
		}

		return nil
	}); err != nil {
		log.Error().Err(err).Uint("ticket_id", ticket.ID).Msg("support: gagal memperbarui status tiket dalam transaksi")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memperbarui status tiket.",
		})
	}
	database.InvalidateTicketCache(c.Context(), ticket.ID)

	if ticket.Status != oldStatus || ticket.Priority != oldPriority {
		recordSupportAdminActivity(h.db, c, &ticket, "support.ticket_update", ticket.TicketNumber,
			fmt.Sprintf("Pembaruan tiket #%s (status: %s -> %s, prioritas: %s -> %s).", ticket.TicketNumber, oldStatus, ticket.Status, oldPriority, ticket.Priority),
			map[string]interface{}{
				"old_status":   oldStatus,
				"new_status":   ticket.Status,
				"old_priority": oldPriority,
				"new_priority": ticket.Priority,
			})
	}

	if resolvedNotif != nil {
		services.GetNotificationHub().Broadcast(resolvedNotif)
	}

	// Broadcast status update event to both merchant (store-scoped) and support-authorized staff
	go services.GetNotificationHub().BroadcastTicketEvent("ticket_status_updated", map[string]interface{}{
		"ticket_id":     ticket.ID,
		"ticket_number": ticket.TicketNumber,
		"store_id":      ticket.StoreID,
		"store_slug":    ticketStoreSlug,
		"status":        ticket.Status,
		"priority":      ticket.Priority,
		"old_status":    oldStatus,
	}, ticket.UserID, targetStoreID, "superadmin")

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Status tiket berhasil diperbarui.",
		"data":    ticket,
	})
}

// RateTicket allows a merchant to submit CSAT rating & optional feedback for a resolved or closed ticket.
func (h *SupportHandler) RateTicket(c *fiber.Ctx) error {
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

	id := c.Params("id")
	var ticket models.SupportTicket
	q := h.db.Where("user_id = ?", user.ID)
	if num, err := strconv.ParseUint(strings.TrimSpace(id), 10, 64); err == nil && num > 0 {
		q = q.Where("id = ? OR ticket_number = ?", num, id)
	} else {
		q = q.Where("ticket_number = ?", id)
	}
	if err := q.First(&ticket).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Tiket tidak ditemukan.",
		})
	}

	if ticket.Status != "resolved" && ticket.Status != "closed" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Penilaian hanya dapat diberikan pada tiket yang telah dinyatakan selesai atau ditutup.",
		})
	}

	if ticket.RatedAt != nil {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{
			"success": false,
			"message": "Penilaian untuk tiket ini sudah pernah dikirim.",
		})
	}

	var req struct {
		Rating  int    `json:"rating"`
		Comment string `json:"comment"`
		AgentID *uint  `json:"agent_id,omitempty"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data penilaian tidak valid.",
		})
	}

	if req.Rating < 1 || req.Rating > 5 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Rating harus berskala 1 hingga 5.",
		})
	}

	now := time.Now().UTC()
	ticket.Rating = &req.Rating
	ticket.RatingComment = security.SanitizePlainText(req.Comment, 1000)
	ticket.RatedAt = &now
	ticket.UpdatedAt = now

	// Associate rating only with an agent who actually replied publicly to this ticket
	ticket.RatedAgentID = nil
	if req.AgentID != nil && *req.AgentID > 0 {
		var agentParticipantCount int64
		h.db.Model(&models.SupportMessage{}).
			Where("ticket_id = ? AND sender_type = ? AND is_internal_note = false AND sender_id = ?", ticket.ID, "agent", *req.AgentID).
			Count(&agentParticipantCount)
		if agentParticipantCount > 0 {
			ticket.RatedAgentID = req.AgentID
		}
	}
	if ticket.RatedAgentID == nil {
		var lastAgentMsg models.SupportMessage
		if err := h.db.Where("ticket_id = ? AND sender_type = ? AND is_internal_note = false", ticket.ID, "agent").
			Order("id DESC").First(&lastAgentMsg).Error; err == nil && lastAgentMsg.SenderID > 0 {
			ticket.RatedAgentID = &lastAgentMsg.SenderID
		}
	}

	if err := h.db.Save(&ticket).Error; err != nil {
		log.Error().Err(err).Uint("ticket_id", ticket.ID).Msg("support: gagal menyimpan penilaian CSAT")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menyimpan penilaian layanan.",
		})
	}
	database.InvalidateTicketCache(c.Context(), ticket.ID)

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Terima kasih atas penilaian dan ulasan Anda!",
		"data":    ticket,
	})
}

// UpdatePresence records an active admin presence and typing state on a support ticket.
func (h *SupportHandler) UpdatePresence(c *fiber.Ctx) error {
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

	id := c.Params("id")
	var ticketID uint
	if num, err := strconv.ParseUint(strings.TrimSpace(id), 10, 64); err == nil && num > 0 {
		ticketID = uint(num)
	} else {
		var t models.SupportTicket
		if err := h.db.Where("ticket_number = ?", id).Select("id").First(&t).Error; err == nil {
			ticketID = t.ID
		}
	}
	if ticketID == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Tiket tidak valid.",
		})
	}

	var req struct {
		IsTyping bool `json:"is_typing"`
	}
	_ = c.BodyParser(&req)

	now := time.Now()
	info := AdminPresenceInfo{
		AdminID:   user.ID,
		AdminName: user.Name,
		LastSeen:  now,
		IsTyping:  req.IsTyping,
	}

	if database.IsRedisAvailable() {
		if b, err := json.Marshal(info); err == nil {
			database.SetTicketPresence(c.Context(), ticketID, user.ID, string(b), 35*time.Second)
		}
	}

	presenceMutex.Lock()
	// Sapu tiket kedaluwarsa & tegakkan batas keras outer map agar memori tidak membengkak.
	if ticketPresence[ticketID] == nil && len(ticketPresence) >= maxTicketPresenceTickets {
		for tid, admins := range ticketPresence {
			for aid, p := range admins {
				if now.Sub(p.LastSeen) > 35*time.Second {
					delete(admins, aid)
				}
			}
			if len(admins) == 0 {
				delete(ticketPresence, tid)
			}
		}
		for len(ticketPresence) >= maxTicketPresenceTickets {
			var oldestTID uint
			var oldestSeen time.Time
			first := true
			for tid, admins := range ticketPresence {
				var latestInTicket time.Time
				for _, p := range admins {
					if p.LastSeen.After(latestInTicket) {
						latestInTicket = p.LastSeen
					}
				}
				if first || latestInTicket.Before(oldestSeen) {
					oldestTID = tid
					oldestSeen = latestInTicket
					first = false
				}
			}
			if first {
				break
			}
			delete(ticketPresence, oldestTID)
		}
	}
	if ticketPresence[ticketID] == nil {
		ticketPresence[ticketID] = make(map[uint]AdminPresenceInfo)
	}
	// Purge stale presence entries (> 35 seconds) before enforcing per-ticket admin cap.
	for aid, p := range ticketPresence[ticketID] {
		if now.Sub(p.LastSeen) > 35*time.Second {
			delete(ticketPresence[ticketID], aid)
		}
	}
	if _, exists := ticketPresence[ticketID][user.ID]; !exists && len(ticketPresence[ticketID]) >= maxTicketPresenceAdmins {
		var oldestAID uint
		var oldestSeen time.Time
		first := true
		for aid, p := range ticketPresence[ticketID] {
			if first || p.LastSeen.Before(oldestSeen) {
				oldestAID = aid
				oldestSeen = p.LastSeen
				first = false
			}
		}
		if !first {
			delete(ticketPresence[ticketID], oldestAID)
		}
	}
	ticketPresence[ticketID][user.ID] = info
	presenceMutex.Unlock()

	return c.JSON(fiber.Map{
		"success": true,
	})
}

// GetPresence returns list of other CS agents currently viewing or typing on this ticket.
func (h *SupportHandler) GetPresence(c *fiber.Ctx) error {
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

	id := c.Params("id")
	var ticketID uint
	if num, err := strconv.ParseUint(strings.TrimSpace(id), 10, 64); err == nil && num > 0 {
		ticketID = uint(num)
	} else {
		var t models.SupportTicket
		if err := h.db.Where("ticket_number = ?", id).Select("id").First(&t).Error; err == nil {
			ticketID = t.ID
		}
	}

	otherAdmins := make([]AdminPresenceInfo, 0)
	if database.IsRedisAvailable() {
		presences := database.GetTicketPresences(c.Context(), ticketID)
		for aid, raw := range presences {
			if aid != user.ID {
				var pInfo AdminPresenceInfo
				if err := json.Unmarshal([]byte(raw), &pInfo); err == nil {
					otherAdmins = append(otherAdmins, pInfo)
				}
			}
		}
	} else {
		now := time.Now()
		presenceMutex.RLock()
		if presMap, ok := ticketPresence[ticketID]; ok {
			for aid, p := range presMap {
				if aid != user.ID && now.Sub(p.LastSeen) <= 35*time.Second {
					otherAdmins = append(otherAdmins, p)
				}
			}
		}
		presenceMutex.RUnlock()
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data":    otherAdmins,
	})
}

// StartSupportLifecycleWorker executes the full enterprise lifecycle pipeline:
// 1. Stale Auto-Reminder (72h inactivity in waiting_user)
// 2. Stale Auto-Resolve (48h after reminder)
// 3. Stale Auto-Close (7-day grace period expiry)
// 4. Multi-Tier SLA Breach Detection
func (h *SupportHandler) StartSupportLifecycleWorker() {
	services.SafeGo("support_lifecycle_worker", func() {
		// Proactive background cycle every 15 minutes
		ticker := time.NewTicker(15 * time.Minute)
		defer ticker.Stop()

		// Initial cycle run after 10 seconds of server boot
		time.Sleep(10 * time.Second)
		h.runLifecycleTasks()

		for range ticker.C {
			h.runLifecycleTasks()
		}
	})
}

// StartAutoCloseTicketsWorker maintains backward-compatibility with server boot
func (h *SupportHandler) StartAutoCloseTicketsWorker() {
	h.StartSupportLifecycleWorker()
}

func (h *SupportHandler) runLifecycleTasks() {
	tracker := services.GetAutomationTracker()
	if !tracker.TryLockBot("support_lifecycle") {
		return
	}
	defer tracker.UnlockBot("support_lifecycle")
	_ = services.GuardCycle("support_lifecycle", func() error {
		_, err := services.RunSupportLifecycle(h.db, h.storage, "cron", "Support Daemon")
		if err != nil {
			log.Error().Err(err).Msg("Support lifecycle failed")
		}
		return err
	})
}

// ListCannedResponses returns canned response templates with Redis caching, server-side filtering, and pagination.
func (h *SupportHandler) ListCannedResponses(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	category := strings.TrimSpace(c.Query("category"))
	search := strings.TrimSpace(c.Query("search"))
	if search == "" {
		search = strings.TrimSpace(c.Query("q"))
	}
	includeInactive := c.Query("include_inactive") == "true"
	isAll := c.Query("all") == "true" || c.Query("paginate") == "false"

	page, _ := strconv.Atoi(c.Query("page", "1"))
	if page < 1 {
		page = 1
	}
	limit, _ := strconv.Atoi(c.Query("limit", "10"))
	if limit < 1 {
		limit = 10
	} else if limit > 100 {
		limit = 100
	}

	rawCacheKey := fmt.Sprintf("cat=%s:q=%s:inact=%t:all=%t:p=%d:l=%d", category, search, includeInactive, isAll, page, limit)
	cacheKey := fmt.Sprintf("v2:%x", sha256.Sum256([]byte(rawCacheKey)))
	if cachedData, ok := database.GetSupportTemplatesCache(c.Context(), cacheKey); ok {
		c.Set("X-Cache", "HIT-REDIS")
		c.Set("Content-Type", "application/json")
		return c.SendString(cachedData)
	}

	q := h.db.Model(&models.SupportCannedResponse{})

	if !includeInactive {
		q = q.Where("is_active = true")
	}

	if category != "" && category != "all" {
		q = q.Where("category = ?", category)
	}

	if search != "" {
		term := "%" + escapeLikePattern(strings.ToLower(search)) + "%"
		q = q.Where(`(LOWER(title) LIKE ? ESCAPE '\' OR LOWER(shortcut) LIKE ? ESCAPE '\' OR LOWER(content) LIKE ? ESCAPE '\')`, term, term, term)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menghitung template balasan.",
		})
	}

	// Auto-seed default canned responses if table is empty
	if total == 0 && category == "" && search == "" {
		SeedDefaultCannedResponses(h.db)
		_ = q.Count(&total).Error
	}

	var templates []models.SupportCannedResponse
	orderQuery := q.Order("sort_order asc, id asc")

	if isAll {
		if err := orderQuery.Find(&templates).Error; err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal memuat template balasan.",
			})
		}
	} else {
		offset := (page - 1) * limit
		if err := orderQuery.Offset(offset).Limit(limit).Find(&templates).Error; err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal memuat template balasan.",
			})
		}
	}

	totalPages := 1
	if !isAll && limit > 0 && total > 0 {
		totalPages = int((total + int64(limit) - 1) / int64(limit))
	}

	// Aggregate categories with active data (count > 0)
	var categoryCounts []struct {
		Category string `json:"category"`
		Count    int64  `json:"count"`
	}
	catQuery := h.db.Model(&models.SupportCannedResponse{})
	if !includeInactive {
		catQuery = catQuery.Where("is_active = true")
	}
	catQuery.Select("category, count(*) as count").
		Group("category").
		Having("count(*) > 0").
		Order("count desc, category asc").
		Scan(&categoryCounts)

	respMap := fiber.Map{
		"success":    true,
		"count":      len(templates),
		"data":       templates,
		"categories": categoryCounts,
		"pagination": fiber.Map{
			"page":        page,
			"limit":       limit,
			"total":       total,
			"total_pages": totalPages,
		},
	}

	if jsonBytes, err := json.Marshal(respMap); err == nil {
		database.SetSupportTemplatesCache(c.Context(), cacheKey, string(jsonBytes), 15*time.Minute)
	}

	c.Set("X-Cache", "MISS")
	return c.JSON(respMap)
}

// CreateCannedResponse adds a new quick reply template.
func (h *SupportHandler) CreateCannedResponse(c *fiber.Ctx) error {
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

	var req struct {
		Title     string `json:"title"`
		Shortcut  string `json:"shortcut"`
		Category  string `json:"category"`
		Content   string `json:"content"`
		IsActive  *bool  `json:"is_active"`
		SortOrder int    `json:"sort_order"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	if len([]rune(strings.TrimSpace(req.Title))) > 60 {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Judul template maksimal 60 karakter.",
		})
	}

	title := security.SanitizePlainText(req.Title, 60)
	content := security.SanitizePlainText(req.Content, 5000)
	if title == "" || content == "" {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Judul dan isi template wajib diisi.",
		})
	}

	category := strings.ToLower(strings.TrimSpace(req.Category))
	if category == "" {
		category = "general"
	}

	shortcut := strings.ToLower(strings.TrimSpace(req.Shortcut))
	shortcut = strings.TrimPrefix(shortcut, "/")

	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	tmpl := models.SupportCannedResponse{
		Title:       title,
		Shortcut:    shortcut,
		Category:    category,
		Content:     content,
		CreatedByID: user.ID,
		IsActive:    isActive,
		SortOrder:   req.SortOrder,
		CreatedAt:   time.Now().UTC(),
		UpdatedAt:   time.Now().UTC(),
	}

	if err := h.db.Create(&tmpl).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menyimpan template balasan.",
		})
	}

	// Purge Redis cache
	database.InvalidateSupportTemplatesCache(c.Context())

	recordSupportAdminActivity(h.db, c, nil, "support.canned_response_create", tmpl.Title,
		fmt.Sprintf("Menambahkan template balasan cepat '%s' (/%s).", tmpl.Title, tmpl.Shortcut),
		map[string]interface{}{"template_id": tmpl.ID, "category": tmpl.Category})

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success": true,
		"message": "Template balasan berhasil ditambahkan.",
		"data":    tmpl,
	})
}

// UpdateCannedResponse updates an existing canned response template.
func (h *SupportHandler) UpdateCannedResponse(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	id := c.Params("id")
	tmplID, err := strconv.ParseUint(id, 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "ID template tidak valid.",
		})
	}

	var tmpl models.SupportCannedResponse
	if err := h.db.First(&tmpl, uint(tmplID)).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Template balasan tidak ditemukan.",
		})
	}

	var req struct {
		Title     *string `json:"title"`
		Shortcut  *string `json:"shortcut"`
		Category  *string `json:"category"`
		Content   *string `json:"content"`
		IsActive  *bool   `json:"is_active"`
		SortOrder *int    `json:"sort_order"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	if req.Title != nil {
		if len([]rune(strings.TrimSpace(*req.Title))) > 60 {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Judul template maksimal 60 karakter.",
			})
		}
		t := security.SanitizePlainText(*req.Title, 60)
		if t != "" {
			tmpl.Title = t
		}
	}
	if req.Content != nil {
		cnt := security.SanitizePlainText(*req.Content, 5000)
		if cnt != "" {
			tmpl.Content = cnt
		}
	}
	if req.Category != nil {
		cat := strings.ToLower(strings.TrimSpace(*req.Category))
		if cat != "" {
			tmpl.Category = cat
		}
	}
	if req.Shortcut != nil {
		sc := strings.ToLower(strings.TrimSpace(*req.Shortcut))
		tmpl.Shortcut = strings.TrimPrefix(sc, "/")
	}
	if req.IsActive != nil {
		tmpl.IsActive = *req.IsActive
	}
	if req.SortOrder != nil {
		tmpl.SortOrder = *req.SortOrder
	}
	tmpl.UpdatedAt = time.Now().UTC()

	if err := h.db.Save(&tmpl).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memperbarui template balasan.",
		})
	}

	// Purge Redis cache
	database.InvalidateSupportTemplatesCache(c.Context())

	recordSupportAdminActivity(h.db, c, nil, "support.canned_response_update", tmpl.Title,
		fmt.Sprintf("Memperbarui template balasan cepat '%s' (#%d).", tmpl.Title, tmpl.ID),
		map[string]interface{}{"template_id": tmpl.ID, "category": tmpl.Category, "is_active": tmpl.IsActive})

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Template balasan berhasil diperbarui.",
		"data":    tmpl,
	})
}

// DeleteCannedResponse soft-deletes a canned response template.
func (h *SupportHandler) DeleteCannedResponse(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	id := c.Params("id")
	if tmplID, err := strconv.ParseUint(id, 10, 32); err == nil {
		if delErr := h.db.Where("id = ?", uint(tmplID)).Delete(&models.SupportCannedResponse{}).Error; delErr != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal menghapus template balasan.",
			})
		}
		// Purge Redis cache
		database.InvalidateSupportTemplatesCache(c.Context())
		recordSupportAdminActivity(h.db, c, nil, "support.canned_response_delete", fmt.Sprintf("Template #%d", tmplID),
			fmt.Sprintf("Menghapus template balasan cepat #%d.", tmplID),
			map[string]interface{}{"template_id": tmplID})
		return c.JSON(fiber.Map{
			"success": true,
			"message": "Template balasan berhasil dihapus.",
		})
	}

	return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
		"success": false,
		"message": "ID template tidak valid.",
	})
}

// ResetDefaultCannedResponses restores standard default templates into the database atomically.
func (h *SupportHandler) ResetDefaultCannedResponses(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Unscoped().Where("1 = 1").Delete(&models.SupportCannedResponse{}).Error; err != nil {
			return err
		}
		SeedDefaultCannedResponses(tx)
		return nil
	}); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memulihkan template bawaan secara atomik.",
		})
	}

	// Purge Redis cache
	database.InvalidateSupportTemplatesCache(c.Context())

	var templates []models.SupportCannedResponse
	if err := h.db.Order("sort_order asc, id asc").Find(&templates).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Template dipulihkan tetapi gagal memuat daftar terbaru.",
		})
	}

	recordSupportAdminActivity(h.db, c, nil, "support.canned_responses_reset", "Template Balasan CS",
		fmt.Sprintf("Memulihkan %d template balasan cepat bawaan.", len(templates)),
		map[string]interface{}{"restored_count": len(templates)})

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Template bawaan berhasil dipulihkan.",
		"count":   len(templates),
		"data":    templates,
	})
}

// SeedDefaultCannedResponses populates standard industry quick replies into database.
func SeedDefaultCannedResponses(db *gorm.DB) {
	if db == nil {
		return
	}
	var count int64
	db.Model(&models.SupportCannedResponse{}).Count(&count)
	if count > 0 {
		return
	}

	defaults := []models.SupportCannedResponse{
		{
			Title:     "Salam & Permintaan Detail Bukti",
			Shortcut:  "salam",
			Category:  "general",
			Content:   "Halo {{merchant_name}}, terima kasih telah menghubungi Bantuan Catavor. Saya {{agent_name}} siap membantu Anda. Untuk mempercepat investigasi tiket {{ticket_number}}, mohon dapat melampirkan screenshot layar kendala serta perkiraan waktu kejadian. Terima kasih!",
			SortOrder: 1,
			IsActive:  true,
		},
		{
			Title:     "Verifikasi Pembayaran & Langganan Pro",
			Shortcut:  "billing",
			Category:  "billing",
			Content:   "Halo {{merchant_name}}, terkait kendala pembayaran pada toko {{store_name}}, pembayaran Anda saat ini sedang dalam proses verifikasi oleh Tim Keuangan kami. Mohon pastikan bukti transfer menampilkan kode referensi/NMID yang jelas. Estimasi verifikasi adalah 10-30 menit.",
			SortOrder: 2,
			IsActive:  true,
		},
		{
			Title:     "Panduan Refresh Cache & Tampilan",
			Shortcut:  "teknis",
			Category:  "technical",
			Content:   "Halo {{merchant_name}}, kendala tampilan produk biasanya disebabkan oleh cache browser lama. Silakan coba langkah berikut: (1) Buka menu Pengaturan Browser -> Bersihkan Cache & Cookies, (2) Lakukan Hard Refresh (Ctrl + F5 di PC atau swipe refresh di HP), (3) Login kembali ke akun Anda.",
			SortOrder: 3,
			IsActive:  true,
		},
		{
			Title:     "Eskalasi ke Tim Developer / Teknis",
			Shortcut:  "eskalasi",
			Category:  "technical",
			Content:   "Halo {{merchant_name}}, laporan kendala Anda pada tiket {{ticket_number}} telah kami teruskan ke Tim Teknis Catavor untuk investigasi mendalam. Kami akan mengabari Anda segera setelah perbaikan selesai diterapkan.",
			SortOrder: 4,
			IsActive:  true,
		},
		{
			Title:     "Konfirmasi Penyelesaian Kendala",
			Shortcut:  "selesai",
			Category:  "closing",
			Content:   "Halo {{merchant_name}}, kendala Anda telah berhasil kami selesaikan. Silakan periksa kembali akun/katalog Anda. Jika ada hal lain yang perlu dibantu, jangan ragu untuk membalas pesan ini. Semoga bisnis {{store_name}} semakin sukses!",
			SortOrder: 5,
			IsActive:  true,
		},
		{
			Title:     "Verifikasi Identitas & Keamanan Akun",
			Shortcut:  "akun",
			Category:  "account",
			Content:   "Halo {{merchant_name}}, demi keamanan data toko {{store_name}}, mohon konfirmasi alamat email terdaftar dan nomor WhatsApp penanggung jawab akun untuk verifikasi perubahan data.",
			SortOrder: 6,
			IsActive:  true,
		},
		{
			Title:     "Pemberitahuan Penutupan Tiket Otomatis",
			Shortcut:  "tutup",
			Category:  "closing",
			Content:   "Halo {{merchant_name}}, karena belum ada tanggapan lanjutan selama beberapa hari pada tiket {{ticket_number}}, kami akan menandai tiket ini selesai. Anda dapat membalas tiket ini kapan saja jika masih membutuhkan bantuan.",
			SortOrder: 7,
			IsActive:  true,
		},
	}

	for _, d := range defaults {
		d.CreatedAt = time.Now().UTC()
		d.UpdatedAt = time.Now().UTC()
		db.Create(&d)
	}
}

// -----------------------------------------------------------------------------
// PUBLIC HELP CENTER / KNOWLEDGE BASE ENDPOINTS
// -----------------------------------------------------------------------------

// GetHelpArticles returns published self-service guide articles.
func (h *SupportHandler) GetHelpArticles(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var articles []models.HelpArticle
	query := h.db.Where("is_published = true")

	if category := strings.TrimSpace(c.Query("category")); category != "" && category != "all" {
		query = query.Where("category = ?", category)
	}

	search := strings.TrimSpace(c.Query("search"))
	if search == "" {
		search = strings.TrimSpace(c.Query("q"))
	}
	if search != "" {
		pattern := "%" + escapeLikePattern(strings.ToLower(search)) + "%"
		query = query.Where(`(LOWER(title) LIKE ? ESCAPE '\' OR LOWER(content) LIKE ? ESCAPE '\')`, pattern, pattern)
	}

	if err := query.Order("sort_order ASC, id ASC").Find(&articles).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memuat artikel bantuan.",
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"count":   len(articles),
		"data":    articles,
	})
}

// GetHelpArticleBySlug retrieves a single guide article by slug.
func (h *SupportHandler) GetHelpArticleBySlug(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	slug := strings.ToLower(strings.TrimSpace(c.Params("slug")))
	var article models.HelpArticle

	if err := h.db.Where("slug = ? AND is_published = true", slug).First(&article).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Artikel panduan tidak ditemukan.",
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data":    article,
	})
}

// helpfulVoteDedup mencegah satu klien menggelembungkan helpful_count.
// Sebelumnya rute ini terbuka tanpa rate limiter dan tanpa dedup: 40 permintaan
// POST berturut-turut dari satu IP menaikkan helpful_count 0 -> 40.
var helpfulVoteDedup = struct {
	mu   sync.Mutex
	seen map[string]time.Time
}{seen: make(map[string]time.Time)}

const helpfulVoteWindow = 24 * time.Hour

// sudahVoteHelpful mencatat dan melaporkan apakah (ip, articleID) sudah vote
// dalam jendela waktu. Entri kedaluwarsa dibersihkan saat pemanggilan.
func sudahVoteHelpful(ip string, articleID uint) bool {
	key := fmt.Sprintf("%s:%d", ip, articleID)
	now := time.Now()

	helpfulVoteDedup.mu.Lock()
	defer helpfulVoteDedup.mu.Unlock()

	for k, t := range helpfulVoteDedup.seen {
		if now.Sub(t) > helpfulVoteWindow {
			delete(helpfulVoteDedup.seen, k)
		}
	}
	if t, ok := helpfulVoteDedup.seen[key]; ok && now.Sub(t) <= helpfulVoteWindow {
		return true
	}
	helpfulVoteDedup.seen[key] = now
	return false
}

// VoteHelpful increments the helpful count of a guide article.
func (h *SupportHandler) VoteHelpful(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	id := c.Params("id")
	if artID, err := strconv.ParseUint(id, 10, 32); err == nil {
		// N-16: tolak vote berulang dari klien yang sama.
		if sudahVoteHelpful(c.IP(), uint(artID)) {
			return c.JSON(fiber.Map{
				"success": true,
				"message": "Terima kasih atas feedback Anda!",
			})
		}
		h.db.Model(&models.HelpArticle{}).Where("id = ?", uint(artID)).UpdateColumn("helpful_count", gorm.Expr("helpful_count + 1"))
		return c.JSON(fiber.Map{
			"success": true,
			"message": "Terima kasih atas feedback Anda!",
		})
	}

	return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
		"success": false,
		"message": "ID artikel tidak valid.",
	})
}

// GetSupportTicketsPing provides a super-fast, lightweight polling heartbeat for merchants and staff.
func (h *SupportHandler) GetSupportTicketsPing(c *fiber.Ctx) error {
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

	isStaff := user.IsPlatformStaff()
	canReadSupportStaff := isStaff && (user.IsSuperadmin() || services.GetRBACServiceForDB(h.db).HasPermission(user, "support:tickets:read"))

	var unreadTicketsCount int64
	if canReadSupportStaff {
		h.db.Model(&models.SupportTicket{}).
			Where("status IN (?)", []string{"open", "waiting_agent"}).
			Count(&unreadTicketsCount)
	} else if isStaff {
		// Staf platform non-support (tanpa izin support:tickets:read) tidak menerima metrik antrean support global
		unreadTicketsCount = 0
	} else {
		// Scoped by store context if provided
		storeSlug := strings.TrimSpace(c.Query("store_slug"))
		if storeSlug == "" {
			storeSlug = strings.TrimSpace(c.Query("slug"))
		}
		if storeSlug == "" {
			storeSlug = strings.TrimSpace(c.Get("X-Store-Slug"))
		}
		scope := strings.ToLower(strings.TrimSpace(c.Query("scope")))

		var scopedStoreID uint
		if storeSlug != "" && scope != "all" {
			var st models.Store
			if err := h.db.Where("slug = ? AND user_id = ?", storeSlug, user.ID).First(&st).Error; err == nil {
				scopedStoreID = st.ID
			}
		}

		q := h.db.Model(&models.SupportMessage{}).
			Where("sender_type = ? AND read_at IS NULL AND is_internal_note = false", "agent")

		if scopedStoreID > 0 {
			q = q.Where("ticket_id IN (SELECT id FROM support_tickets WHERE user_id = ? AND store_id = ?)", user.ID, scopedStoreID)
		} else {
			q = q.Where("ticket_id IN (SELECT id FROM support_tickets WHERE user_id = ?)", user.ID)
		}

		q.Select("COUNT(DISTINCT ticket_id)").Scan(&unreadTicketsCount)
	}

	var latestTime time.Time
	var latestNull sql.NullTime
	if canReadSupportStaff {
		_ = h.db.Model(&models.SupportTicket{}).Select("MAX(last_message_at)").Row().Scan(&latestNull)
	} else if !isStaff {
		_ = h.db.Model(&models.SupportTicket{}).Where("user_id = ?", user.ID).Select("MAX(last_message_at)").Row().Scan(&latestNull)
	}
	if latestNull.Valid {
		latestTime = latestNull.Time.UTC()
	}

	return c.JSON(fiber.Map{
		"success":           true,
		"unread_count":      unreadTicketsCount,
		"latest_message_at": latestTime,
		"timestamp":         time.Now().UTC().Unix(),
	})
}

// ServeAttachment securely serves a support ticket attachment with strict RBAC authorization.
func (h *SupportHandler) ServeAttachment(c *fiber.Ctx) error {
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
			"message": "Autentikasi diperlukan untuk mengakses lampiran dokumen.",
		})
	}

	idStr := strings.TrimSpace(c.Params("id"))
	if idStr == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "ID lampiran tidak valid.",
		})
	}

	var attachment models.SupportAttachment
	var found bool
	var numericLookup bool
	isStaff := user.IsPlatformStaff()

	// 1. Try lookup by primary key ID
	if attID, err := strconv.ParseUint(idStr, 10, 64); err == nil && attID > 0 {
		numericLookup = true
		if err := h.db.Preload("Message.Ticket").First(&attachment, attID).Error; err == nil {
			found = true
		}
	}

	// 2. Fallback lookup by exact storage_key / file_url (SECURITY N-65: anti blind substring LIKE oracle).
	// Sebelumnya LIKE '%...%' mengizinkan probing karakter demi karakter via perbedaan status 403 vs 404.
	if !found && idStr != "" && !strings.ContainsAny(idStr, "%_*\\") && len(idStr) <= 255 {
		cleanLookup := strings.TrimLeft(filepath.ToSlash(strings.TrimSpace(idStr)), "/")
		privCandidate := cleanLookup
		if !strings.HasPrefix(privCandidate, storage.PrivateKeyPrefix) {
			privCandidate = storage.PrivateKeyPrefix + privCandidate
		}
		if err := h.db.Preload("Message.Ticket").
			Where("storage_key = ? OR storage_key = ? OR file_url = ? OR file_url = ?",
				cleanLookup, privCandidate, idStr, "/storage/"+cleanLookup).
			First(&attachment).Error; err == nil {
			found = true
		}
	}

	if !found {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Lampiran dokumen tidak ditemukan.",
		})
	}

	// 3. Strict RBAC & Internal-Note Confidentiality Check
	// SECURITY: Lampiran catatan internal staf (is_internal_note = true) tidak boleh diakses
	// ataupun di-oracle keberadaannya oleh merchant pemilik tiket sekalipun atau staf tanpa izin support:tickets:read.
	canReadSupportStaff := isStaff && (user.IsSuperadmin() || services.GetRBACServiceForDB(h.db).HasPermission(user, "support:tickets:read"))
	if !canReadSupportStaff && (attachment.Message == nil || attachment.Message.IsInternalNote) {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Lampiran dokumen tidak ditemukan.",
		})
	}

	isOwner := false
	if attachment.Message != nil && attachment.Message.Ticket != nil {
		ticket := attachment.Message.Ticket
		if ticket.UserID == user.ID {
			isOwner = true
		}
		if ticket.StoreID != nil && *ticket.StoreID > 0 {
			if activeStore, ok := c.Locals("store").(*models.Store); ok && activeStore != nil && activeStore.ID == *ticket.StoreID && activeStore.UserID == user.ID {
				isOwner = true
			} else {
				var count int64
				h.db.Model(&models.Store{}).Where("id = ? AND user_id = ?", *ticket.StoreID, user.ID).Count(&count)
				if count > 0 {
					isOwner = true
				}
			}
		}
	}

	if !canReadSupportStaff && !isOwner {
		if !numericLookup {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success": false,
				"message": "Lampiran dokumen tidak ditemukan.",
			})
		}
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses ditolak: Anda tidak memiliki izin untuk melihat atau mengunduh dokumen lampiran ini.",
		})
	}

	// 4. Resolve File Content from Cloud Storage (Cloudflare R2 / S3) or Local Disk
	// SECURITY (L1 + ST-01 & UU PDP No. 27/2022):
	// Berkas privat pada Cloudflare R2 / S3 diambil secara aman lewat storage driver
	// dan dialirkan (secure streaming proxy) tanpa membocorkan kredensial atau endpoint R2 ke publik.
	// Seluruh path divalidasi ketat terhadap path traversal ("..").
	cleanKey := strings.TrimLeft(filepath.ToSlash(strings.TrimSpace(attachment.StorageKey)), "/")

	candidateKeys := make([]string, 0, 4)
	if cleanKey != "" {
		candidateKeys = append(candidateKeys, cleanKey)
		if strings.HasPrefix(cleanKey, storage.PrivateKeyPrefix) {
			candidateKeys = append(candidateKeys, strings.TrimPrefix(cleanKey, storage.PrivateKeyPrefix))
		} else {
			candidateKeys = append(candidateKeys, storage.PrivateKeyPrefix+cleanKey)
		}
	}

	if attachment.FileURL != "" {
		if u, err := url.Parse(attachment.FileURL); err == nil {
			urlPath := strings.TrimLeft(filepath.ToSlash(strings.TrimSpace(u.Path)), "/")
			urlPath = strings.TrimPrefix(urlPath, "storage/")
			urlPath = strings.TrimLeft(urlPath, "/")
			if urlPath != "" && urlPath != cleanKey {
				candidateKeys = append(candidateKeys, urlPath)
				if !strings.HasPrefix(urlPath, storage.PrivateKeyPrefix) {
					candidateKeys = append(candidateKeys, storage.PrivateKeyPrefix+urlPath)
				}
			}
		}
	}

	var (
		streamReader        io.ReadCloser
		streamSize          int64
		resolvedContentType string
		localFilePath       string
		contentFound        bool
	)

	// A. Try retrieving from configured StorageService (Cloudflare R2 / S3 / MinIO) via true streaming
	if h.storage != nil {
		for _, key := range candidateKeys {
			if strings.Contains(key, "..") || filepath.IsAbs(key) || strings.Contains(key, ":") {
				continue
			}
			rc, cType, cSize, err := h.storage.Get(c.Context(), key)
			if err == nil && rc != nil {
				streamReader = rc
				streamSize = cSize
				resolvedContentType = cType
				contentFound = true
				break
			}
		}
	}

	// B. Fallback to Local Disk ONLY when using local storage driver or test harness without storage instance
	if !contentFound && (h.storage == nil || h.storage.GetDriverName() == "local") {
		for _, key := range candidateKeys {
			if strings.Contains(key, "..") || filepath.IsAbs(key) || strings.Contains(key, ":") {
				continue
			}
			if candidate, ok := h.resolveAttachmentPath(key); ok && isRegularFile(candidate) {
				localFilePath = candidate
				contentFound = true
				break
			}
		}
	}

	if !contentFound {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "File fisik lampiran tidak ditemukan di penyimpanan cloud maupun server.",
		})
	}

	// 5. Response Headers & Content Negotiation
	fileName := attachment.FileName
	if fileName == "" {
		if localFilePath != "" {
			fileName = filepath.Base(localFilePath)
		} else if cleanKey != "" {
			fileName = filepath.Base(cleanKey)
		}
	}
	if fileName == "" || fileName == "." || fileName == "/" {
		fileName = "lampiran_tiket"
	}

	contentType := attachment.FileType
	if contentType == "" || contentType == "application/octet-stream" {
		if resolvedContentType != "" && resolvedContentType != "application/octet-stream" {
			contentType = resolvedContentType
		} else {
			ext := filepath.Ext(fileName)
			if ext == "" && localFilePath != "" {
				ext = filepath.Ext(localFilePath)
			}
			if ext == "" && cleanKey != "" {
				ext = filepath.Ext(cleanKey)
			}
			contentType = mime.TypeByExtension(ext)
			if contentType == "" {
				contentType = "application/octet-stream"
			}
		}
	}

	isDownload := c.Query("download") == "1" || strings.EqualFold(c.Query("download"), "true")

	// SECURITY (ST-08, UU PDP & N-47): Hanya berkas gambar raster aman (PNG/JPEG/WebP/GIF)
	// yang diizinkan inline untuk preview in-app. Semua selain itu (PDF, SVG, HTML, dll.)
	// dipaksa attachment dan diberi CSP sandbox demi mencegah Stored XSS.
	dispositionType := "attachment"
	isSafeInline := isSafeInlineRasterImageType(contentType, fileName)
	if !isDownload && isSafeInline {
		dispositionType = "inline"
	}

	// Sanitize fileName for Content-Disposition header
	safeFileName := strings.ReplaceAll(fileName, `"`, `_`)
	c.Set("Content-Type", contentType)
	c.Set("Content-Disposition", fmt.Sprintf(`%s; filename="%s"`, dispositionType, safeFileName))
	c.Set("X-Content-Type-Options", "nosniff")
	if !isSafeInline {
		c.Set("Content-Security-Policy", "sandbox; default-src 'none'")
	}
	// SECURITY (ST-01): Lampiran tiket bersifat privat per-pengguna (UU PDP). Cache
	// bersama (proxy publik, cache disk browser bersama) tidak boleh menyimpannya.
	c.Set("Cache-Control", "private, no-store")
	c.Set("Pragma", "no-cache")

	if streamReader != nil {
		if streamSize > 0 {
			return c.SendStream(streamReader, int(streamSize))
		}
		return c.SendStream(streamReader)
	}
	if localFilePath != "" {
		return c.SendFile(localFilePath)
	}

	return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
		"success": false,
		"message": "File fisik lampiran tidak tersedia.",
	})
}

// resolveAttachmentPath memetakan storage key lampiran ke path fisik di disk.
//
// Key privat ("private/...") hanya dicari di StoragePrivateRoot — direktori
// yang tidak dilayani route statis mana pun. Key lama (publik, tanpa prefix)
// tetap dicari di StorageLocalRoot supaya lampiran historis tetap terbaca.
func (h *SupportHandler) resolveAttachmentPath(key string) (string, bool) {
	cleanKey := strings.TrimLeft(filepath.ToSlash(strings.TrimSpace(key)), "/")
	if cleanKey == "" || h.cfg == nil {
		return "", false
	}

	if storage.IsPrivateKey(cleanKey) {
		relKey := strings.TrimPrefix(cleanKey, storage.PrivateKeyPrefix)
		if h.cfg.StoragePrivateRoot != "" {
			if candidate, ok := resolveInsideRoot(h.cfg.StoragePrivateRoot, relKey); ok && isRegularFile(candidate) {
				return candidate, true
			}
			// Fallback migrasi berkas legacy yang dipindahkan ke storage/private/support/legacy/
			if candidate, ok := resolveInsideRoot(h.cfg.StoragePrivateRoot, filepath.Join("support", "legacy", relKey)); ok && isRegularFile(candidate) {
				return candidate, true
			}
		}
		if h.cfg.StorageLocalRoot != "" {
			if candidate, ok := resolveInsideRoot(h.cfg.StorageLocalRoot, relKey); ok && isRegularFile(candidate) {
				return candidate, true
			}
		}
		return "", false
	}

	if h.cfg.StorageLocalRoot != "" {
		if candidate, ok := resolveInsideRoot(h.cfg.StorageLocalRoot, cleanKey); ok && isRegularFile(candidate) {
			return candidate, true
		}
	}
	if h.cfg.StoragePrivateRoot != "" {
		// Fallback migrasi berkas legacy publik ke storage/private/support/legacy/
		if candidate, ok := resolveInsideRoot(h.cfg.StoragePrivateRoot, filepath.Join("support", "legacy", cleanKey)); ok && isRegularFile(candidate) {
			return candidate, true
		}
	}
	return "", false
}

// validateSupportAttachmentKey memvalidasi storage key lampiran tiket bantuan secara ketat (SECURITY: N-65).
// Whitelist presisi: HANYA izinkan prefix private/support/tickets/ dan private/support/staff/.
// Tolak keras (error): bila mengandung billing, private/billing, stores/, private/stores/, traversal (".."),
// karakter absolut, titik dua, backslash, atau tidak berada di direktori private/support/.
func validateSupportAttachmentKey(rawKey, cleanURL string) (string, error) {
	storageKey := storageKeyFromInput(rawKey, cleanURL)
	if storageKey == "" {
		return "", errors.New("kunci penyimpanan berkas (storage_key) wajib diisi")
	}

	// 1. Tolak traversal, pemisah Windows, drive letter, atau path absolut
	if strings.Contains(storageKey, "..") || filepath.IsAbs(storageKey) || strings.Contains(storageKey, ":") || strings.Contains(storageKey, "\\") {
		return "", errors.New("memuat karakter terlarang atau path traversal")
	}

	lowerKey := strings.ToLower(storageKey)

	// 2. Tolak keras jika mencoba menyematkan namespace di luar domain bantuan (IDOR N-65)
	if strings.Contains(lowerKey, "billing") || strings.Contains(lowerKey, "stores/") || strings.Contains(lowerKey, "store/") {
		return "", errors.New("namespace dilarang untuk lampiran tiket")
	}

	// 3. Whitelist presisi: HANYA izinkan prefix private/support/tickets/ dan private/support/staff/
	if !strings.HasPrefix(lowerKey, "private/support/tickets/") && !strings.HasPrefix(lowerKey, "private/support/staff/") {
		return "", errors.New("harus berada di bawah private/support/tickets/ atau private/support/staff/")
	}

	return storageKey, nil
}

func isValidSupportCategory(cat string) bool {
	switch cat {
	case "general", "technical", "billing", "catalog_help", "account", "compliance", "appeal", "report":
		return true
	default:
		return false
	}
}

func isValidSupportPriority(priority string) bool {
	switch priority {
	case "low", "medium", "high", "urgent":
		return true
	default:
		return false
	}
}

func isValidSupportStatus(status string) bool {
	switch status {
	case "open", "in_progress", "waiting_agent", "waiting_user", "resolved", "closed":
		return true
	default:
		return false
	}
}

func isSafeInlineRasterImageType(contentType, fileName string) bool {
	ct := strings.ToLower(strings.TrimSpace(strings.Split(contentType, ";")[0]))
	ext := strings.ToLower(filepath.Ext(strings.TrimSpace(fileName)))
	if ct == "image/svg+xml" || ext == ".svg" || ext == ".svgz" {
		return false
	}
	switch ct {
	case "image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif":
		return true
	default:
		return false
	}
}

// validateSupportAttachmentsBatch memvalidasi sekumpulan lampiran tiket terhadap:
// 1. Batas maksimal 5 lampiran per pesan,
// 2. Whitelist namespace (validateSupportAttachmentKey),
// 3. Isolasi peran (non-staff DILARANG mengikat prefix private/support/staff/),
// 4. Anti-rebinding / anti-duplikasi (storage_key yang sudah terikat ke tiket lain ditolak).
func (h *SupportHandler) validateSupportAttachmentsBatch(attachments []AttachmentPayload, isStaff bool) error {
	if len(attachments) > 5 {
		return errors.New("maksimal 5 lampiran diperbolehkan per pengiriman")
	}
	seenInRequest := make(map[string]struct{}, len(attachments))
	for _, att := range attachments {
		storageKey, err := validateSupportAttachmentKey(att.StorageKey, att.FileURL)
		if err != nil {
			return err
		}
		lowerKey := strings.ToLower(storageKey)
		if !isStaff && strings.HasPrefix(lowerKey, "private/support/staff/") {
			return errors.New("namespace lampiran staf hanya diizinkan untuk petugas platform")
		}
		if _, dup := seenInRequest[lowerKey]; dup {
			return errors.New("lampiran duplikat tidak diizinkan dalam satu pengiriman")
		}
		seenInRequest[lowerKey] = struct{}{}
		if h.db != nil {
			var existingCount int64
			if err := h.db.Model(&models.SupportAttachment{}).
				Where("LOWER(storage_key) = ?", lowerKey).
				Count(&existingCount).Error; err == nil && existingCount > 0 {
				return errors.New("kunci lampiran sudah terikat pada pesan lain")
			}
		}
	}
	return nil
}

// buildSupportAttachment menyusun record lampiran dengan memverifikasi ukuran dan tipe MIME riil
// dari penyimpanan server bila berkas fisik tersedia, alih-alih mempercayai penuh metadata klien.
func (h *SupportHandler) buildSupportAttachment(msgID uint, att AttachmentPayload, now time.Time) (models.SupportAttachment, bool) {
	cleanURL := security.SanitizeURL(att.FileURL)
	storageKey, err := validateSupportAttachmentKey(att.StorageKey, cleanURL)
	if err != nil || (cleanURL == "" && storageKey == "") {
		return models.SupportAttachment{}, false
	}

	resolvedSize := att.FileSize
	resolvedType := security.SanitizePlainText(att.FileType, 100)
	if resolvedSize < 0 {
		resolvedSize = 0
	}

	verifiedFromStorage := false
	if h.storage != nil {
		if rc, cType, cSize, getErr := h.storage.Get(context.Background(), storageKey); getErr == nil && rc != nil {
			head := make([]byte, 512)
			n, _ := io.ReadFull(rc, head)
			_ = rc.Close()
			if cSize > 0 {
				resolvedSize = int(cSize)
			}
			if cType != "" && cType != "application/octet-stream" {
				resolvedType = cType
			} else if n > 0 {
				resolvedType = http.DetectContentType(head[:n])
			}
			verifiedFromStorage = true
		}
	}
	if !verifiedFromStorage {
		if localPath, ok := h.resolveAttachmentPath(storageKey); ok && isRegularFile(localPath) {
			if info, statErr := os.Stat(localPath); statErr == nil {
				resolvedSize = int(info.Size())
			}
			if f, openErr := os.Open(localPath); openErr == nil {
				head := make([]byte, 512)
				n, _ := io.ReadFull(f, head)
				_ = f.Close()
				if n > 0 {
					detected := http.DetectContentType(head[:n])
					if strings.HasPrefix(detected, "image/") || detected == "application/pdf" {
						resolvedType = detected
					} else if resolvedType == "" {
						resolvedType = detected
					}
				}
			}
		}
	}

	return models.SupportAttachment{
		MessageID:  msgID,
		FileURL:    cleanURL,
		StorageKey: storageKey,
		FileName:   security.SanitizePlainText(att.FileName, 255),
		FileSize:   resolvedSize,
		FileType:   resolvedType,
		CreatedAt:  now,
	}, true
}

// storageKeyFromInput menentukan storage key lampiran. Klien boleh mengirim
// storage_key eksplisit; bila tidak, key diturunkan dari path FileURL
// (".../storage/<key>") supaya lampiran lama tetap dapat dipetakan ke berkas
// fisiknya oleh ServeAttachment.
func storageKeyFromInput(rawKey, cleanURL string) string {
	if k := security.SanitizePlainText(rawKey, 500); k != "" {
		return strings.TrimLeft(filepath.ToSlash(strings.TrimSpace(k)), "/")
	}
	if cleanURL == "" {
		return ""
	}
	u, err := url.Parse(cleanURL)
	if err != nil {
		return ""
	}
	p := strings.TrimLeft(u.Path, "/")
	p = strings.TrimPrefix(p, "storage/")
	return security.SanitizePlainText(p, 500)
}

func isRegularFile(path string) bool {
	info, err := os.Stat(path)
	if err != nil || os.IsNotExist(err) {
		return false
	}
	return !info.IsDir()
}

// resolveInsideRoot menggabungkan root dengan key relatif dan MEMASTIKAN hasilnya
// tetap berada di dalam root. Mencegah path traversal ("../") pada nilai yang
// berasal dari database (storage_key / file_url).
//
// Return ok=false bila key kosong, absolut, atau hasil resolve keluar dari root.
func resolveInsideRoot(root, key string) (string, bool) {
	if root == "" || key == "" {
		return "", false
	}
	// Tolak path absolut & skema drive (C:\...) sebelum digabung.
	if filepath.IsAbs(key) || strings.Contains(key, ":") {
		return "", false
	}

	absRoot, err := filepath.Abs(root)
	if err != nil {
		return "", false
	}
	candidate := filepath.Join(absRoot, filepath.FromSlash(key))

	// EvalSymlinks bila memungkinkan, agar symlink keluar root ikut tertangkap.
	resolved := candidate
	if rp, err := filepath.EvalSymlinks(candidate); err == nil {
		resolved = rp
	}

	rel, err := filepath.Rel(absRoot, resolved)
	if err != nil {
		return "", false
	}
	// Rel mengembalikan ".." di awal bila keluar dari root.
	if rel == ".." || strings.HasPrefix(rel, ".."+string(os.PathSeparator)) {
		return "", false
	}
	return resolved, true
}
