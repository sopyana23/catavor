package handlers

import (
	"context"
	"fmt"
	"strings"
	"time"

	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"github.com/rs/zerolog/log"
	"gorm.io/gorm"
)

func resolveSupportSystemSenderID(tx *gorm.DB, fallbackID uint) uint {
	if tx != nil {
		var firstAdmin models.User
		if err := tx.Select("id").Where("platform_role IN ?", []string{"superadmin", "support"}).Order("id ASC").First(&firstAdmin).Error; err == nil && firstAdmin.ID > 0 {
			return firstAdmin.ID
		}
	}
	return fallbackID
}

func sanitizeSystemMessageSenders(messages []models.SupportMessage) {
	for i := range messages {
		if strings.EqualFold(strings.TrimSpace(messages[i].SenderType), "system") {
			messages[i].Sender = nil
		}
	}
}

func humanSupportCategoryLabel(cat string) string {
	switch strings.ToLower(strings.TrimSpace(cat)) {
	case "billing":
		return "Tagihan & Langganan"
	case "technical":
		return "Kendala Teknis"
	case "catalog_help":
		return "Bantuan Katalog"
	case "account":
		return "Akun & Akses"
	case "compliance", "appeal":
		return "Banding & Kepatuhan"
	case "report":
		return "Laporan Pelanggaran"
	default:
		return "Pertanyaan Umum"
	}
}

type adminAppealQueueItem struct {
	ID                 uint       `json:"id"`
	TicketNumber       string     `json:"ticket_number"`
	Subject            string     `json:"subject"`
	Category           string     `json:"category"`
	Priority           string     `json:"priority"`
	Status             string     `json:"status"`
	StoreID            *uint      `json:"store_id,omitempty"`
	StoreSlug          string     `json:"store_slug"`
	StoreTitle         string     `json:"store_title"`
	StoreStatus        string     `json:"store_status"`
	StoreIsSuspended   bool       `json:"store_is_suspended"`
	StoreIsBanned      bool       `json:"store_is_banned"`
	SuspendedUntil     *time.Time `json:"suspended_until,omitempty"`
	StrikeCount        int        `json:"strike_count"`
	MerchantName       string     `json:"merchant_name"`
	MerchantEmail      string     `json:"merchant_email"`
	MerchantStatement  string     `json:"merchant_statement"`
	CaseNumber         string     `json:"case_number"`
	CaseReasonCategory string     `json:"case_reason_category"`
	CaseReasonLabel    string     `json:"case_reason_label"`
	CaseActionTaken    string     `json:"case_action_taken"`
	CaseOfficialReason string     `json:"case_official_reason"`
	CreatedAt          time.Time  `json:"created_at"`
	UpdatedAt          time.Time  `json:"updated_at"`
	ResolvedAt         *time.Time `json:"resolved_at,omitempty"`
}

// AdminListAppeals provides a dedicated, enriched queue of compliance appeals for platform staff (#12).
func (h *SupportHandler) AdminListAppeals(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	page := c.QueryInt("page", 1)
	if page < 1 {
		page = 1
	}
	limit := c.QueryInt("limit", 15)
	if limit <= 0 || limit > 100 {
		limit = 15
	}
	offset := (page - 1) * limit
	statusFilter := strings.ToLower(strings.TrimSpace(c.Query("status", "pending")))
	search := strings.TrimSpace(c.Query("q", c.Query("search", "")))

	appealCond := "(category IN ('appeal', 'compliance') OR LOWER(subject) LIKE '%banding%')"
	baseQ := h.db.Model(&models.SupportTicket{}).Where(appealCond)

	var pendingCount, resolvedCount, totalAllCount int64
	h.db.Model(&models.SupportTicket{}).Where(appealCond + " AND status IN ('open', 'in_progress', 'waiting_agent', 'waiting_user')").Count(&pendingCount)
	h.db.Model(&models.SupportTicket{}).Where(appealCond + " AND status IN ('resolved', 'closed')").Count(&resolvedCount)
	h.db.Model(&models.SupportTicket{}).Where(appealCond).Count(&totalAllCount)

	if statusFilter == "pending" || statusFilter == "open" {
		baseQ = baseQ.Where("status IN ('open', 'in_progress', 'waiting_agent', 'waiting_user')")
	} else if statusFilter == "resolved" || statusFilter == "closed" {
		baseQ = baseQ.Where("status IN ('resolved', 'closed')")
	}
	if search != "" {
		like := "%" + escapeLikePattern(strings.ToLower(search)) + "%"
		baseQ = baseQ.Where(`(
			LOWER(ticket_number) LIKE ? ESCAPE '\'
			OR LOWER(subject) LIKE ? ESCAPE '\'
			OR EXISTS (SELECT 1 FROM stores s WHERE s.id = support_tickets.store_id AND (LOWER(s.slug) LIKE ? ESCAPE '\' OR LOWER(s.store_title) LIKE ? ESCAPE '\'))
			OR EXISTS (SELECT 1 FROM users u WHERE u.id = support_tickets.user_id AND (LOWER(u.name) LIKE ? ESCAPE '\' OR LOWER(u.email) LIKE ? ESCAPE '\'))
		)`, like, like, like, like, like, like)
	}

	var totalFiltered int64
	if err := baseQ.Count(&totalFiltered).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menghitung antrean banding.",
		})
	}

	var tickets []models.SupportTicket
	if err := baseQ.Preload("User").Preload("Store").
		Order("COALESCE(NULLIF(last_message_at, '0001-01-01 00:00:00+00'), updated_at, created_at) DESC, id DESC").
		Offset(offset).Limit(limit).Find(&tickets).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memuat antrean banding.",
		})
	}

	ticketIDs := make([]uint, 0, len(tickets))
	storeIDSet := make(map[uint]bool)
	storeIDs := make([]uint, 0)
	for _, t := range tickets {
		ticketIDs = append(ticketIDs, t.ID)
		if t.StoreID != nil && *t.StoreID > 0 && !storeIDSet[*t.StoreID] {
			storeIDSet[*t.StoreID] = true
			storeIDs = append(storeIDs, *t.StoreID)
		}
	}

	firstMerchantMsg := make(map[uint]string)
	if len(ticketIDs) > 0 {
		var msgs []models.SupportMessage
		_ = h.db.Where("ticket_id IN ? AND sender_type = 'user' AND is_internal_note = false", ticketIDs).
			Order("created_at ASC, id ASC").Find(&msgs).Error
		for _, m := range msgs {
			if _, exists := firstMerchantMsg[m.TicketID]; !exists {
				firstMerchantMsg[m.TicketID] = m.Message
			}
		}
	}

	latestReportByStore := make(map[uint]models.Report)
	if len(storeIDs) > 0 && h.db.Migrator().HasTable(&models.Report{}) {
		var reports []models.Report
		_ = h.db.Where("store_id IN ? AND action_taken IN ('catalog_suspended', 'item_locked', 'item_hidden', 'catalog_banned', 'account_banned', 'warning_issued', 'catalog_reactivated')", storeIDs).
			Order("COALESCE(reviewed_at, updated_at, created_at) DESC, id DESC").Find(&reports).Error
		for _, r := range reports {
			if _, exists := latestReportByStore[r.StoreID]; !exists {
				latestReportByStore[r.StoreID] = r
			}
		}
	}

	items := make([]adminAppealQueueItem, 0, len(tickets))
	for _, t := range tickets {
		item := adminAppealQueueItem{
			ID:                t.ID,
			TicketNumber:      t.TicketNumber,
			Subject:           t.Subject,
			Category:          t.Category,
			Priority:          t.Priority,
			Status:            t.Status,
			StoreID:           t.StoreID,
			MerchantStatement: firstMerchantMsg[t.ID],
			CreatedAt:         t.CreatedAt,
			UpdatedAt:         t.UpdatedAt,
			ResolvedAt:        t.ResolvedAt,
		}
		if t.User != nil {
			item.MerchantName = t.User.Name
			item.MerchantEmail = t.User.Email
		}
		if t.Store != nil {
			item.StoreSlug = t.Store.Slug
			item.StoreTitle = t.Store.StoreTitle
			item.StoreStatus = t.Store.DormancyStatus
			item.StoreIsSuspended = t.Store.IsSuspended || t.Store.DormancyStatus == "suspended"
			item.StoreIsBanned = t.Store.IsBlacklisted || t.Store.DormancyStatus == "banned"
			item.SuspendedUntil = t.Store.SuspendedUntil
			item.StrikeCount = t.Store.StrikeCount
			if rpt, ok := latestReportByStore[t.Store.ID]; ok {
				item.CaseNumber = rpt.ReportNumber
				item.CaseReasonCategory = rpt.ReasonCategory
				item.CaseReasonLabel = rpt.ReasonLabel
				item.CaseActionTaken = rpt.ActionTaken
				item.CaseOfficialReason = rpt.OfficialReason
			}
		}
		items = append(items, item)
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data":    items,
		"metrics": fiber.Map{
			"pending":  pendingCount,
			"resolved": resolvedCount,
			"total":    totalAllCount,
		},
		"pagination": fiber.Map{
			"page":        page,
			"limit":       limit,
			"total":       totalFiltered,
			"total_pages": int((totalFiltered + int64(limit) - 1) / int64(limit)),
		},
	})
}

// AdminDecideAppeal atomically approves (restores store + resolves report + closes ticket + emails/notifies)
// or rejects (retains sanction + closes ticket + emails/notifies) a compliance appeal (#12).
func (h *SupportHandler) AdminDecideAppeal(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}

	idParam := strings.TrimSpace(c.Params("id"))
	var ticket models.SupportTicket
	q := h.db.Preload("User").Preload("Store")
	if strings.HasPrefix(strings.ToUpper(idParam), "TCK-") {
		q = q.Where("ticket_number = ?", idParam)
	} else {
		q = q.Where("id = ?", idParam)
	}
	if err := q.First(&ticket).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Tiket banding tidak ditemukan.",
		})
	}

	var req struct {
		Decision       string `json:"decision"`        // approve | reject
		OfficialReason string `json:"official_reason"` // Alasan resmi ke merchant
		InternalNotes  string `json:"internal_notes"`  // Catatan audit internal
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format permintaan keputusan banding tidak valid.",
		})
	}

	decision := strings.ToLower(strings.TrimSpace(req.Decision))
	if decision != "approve" && decision != "reject" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Keputusan banding harus 'approve' atau 'reject'.",
		})
	}

	officialReason := security.SanitizeRichText(strings.TrimSpace(req.OfficialReason), 2000)
	internalNotes := security.SanitizeRichText(strings.TrimSpace(req.InternalNotes), 3000)
	if decision == "reject" && officialReason == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Alasan resmi penolakan banding wajib diisi agar merchant mengetahui dasar keputusan.",
		})
	}

	if decision == "approve" && ticket.Store != nil && (ticket.Store.DormancyStatus == "banned" || ticket.Store.IsBlacklisted) {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{
			"success": false,
			"code":    "STORE_PERMANENTLY_BANNED",
			"message": "Katalog ini berstatus diblokir permanen (banned) dan tidak dapat dipulihkan melalui persetujuan banding.",
		})
	}

	now := time.Now().UTC()
	var actorID *uint
	actorName := "Tim Kepatuhan"
	actorEmail := "compliance@catavor.com"
	actorRole := "superadmin"
	if u, ok := c.Locals("user").(*models.User); ok && u != nil {
		actorID = &u.ID
		if strings.TrimSpace(u.Name) != "" {
			actorName = strings.TrimSpace(u.Name)
		}
		if strings.TrimSpace(u.Email) != "" {
			actorEmail = strings.TrimSpace(u.Email)
		}
		actorRole = u.PlatformStaffRoleLabel()
	}

	caseNumber := ticket.TicketNumber
	var relatedReport models.Report
	hasRelatedReport := false
	if ticket.StoreID != nil && *ticket.StoreID > 0 && h.db.Migrator().HasTable(&models.Report{}) {
		if err := h.db.Where("store_id = ? AND action_taken IN ('catalog_suspended', 'item_locked', 'item_hidden')", *ticket.StoreID).
			Order("COALESCE(reviewed_at, updated_at, created_at) DESC").First(&relatedReport).Error; err == nil {
			hasRelatedReport = true
			if relatedReport.ReportNumber != "" {
				caseNumber = relatedReport.ReportNumber
			}
		}
	}

	var createdNotif *models.Notification
	txErr := h.db.Transaction(func(tx *gorm.DB) error {
		// 1. Resolve & close appeal ticket cleanly
		ticket.Status = "resolved"
		ticket.ResolvedAt = &now
		ticket.LastMessageAt = now
		ticket.UpdatedAt = now
		if err := tx.Save(&ticket).Error; err != nil {
			return err
		}

		sysSenderID := resolveSupportSystemSenderID(tx, ticket.UserID)
		storeTitle := "Katalog Anda"
		storeSlug := ""
		if ticket.Store != nil {
			storeTitle = ticket.Store.StoreTitle
			storeSlug = ticket.Store.Slug
		}

		if decision == "approve" {
			if ticket.StoreID != nil && *ticket.StoreID > 0 {
				if err := tx.Model(&models.Store{}).Where("id = ?", *ticket.StoreID).Updates(map[string]interface{}{
					"dormancy_status":       "active",
					"is_suspended":          false,
					"suspension_reason":     "none",
					"dormancy_suspended_at": nil,
					"suspended_until":       nil,
					"reactivation_token":    "",
					"updated_at":            now,
				}).Error; err != nil {
					return err
				}
				if hasRelatedReport {
					_ = tx.Model(&models.Report{}).
						Where("store_id = ? AND action_taken = 'catalog_suspended' AND status IN ('action_taken', 'investigating', 're_review', 'pending')", *ticket.StoreID).
						Updates(map[string]interface{}{
							"status":          "resolved",
							"action_taken":    "catalog_reactivated",
							"official_reason": officialReason,
							"reviewed_by":     actorID,
							"reviewed_at":     &now,
							"updated_at":      now,
						}).Error
				}
			}
			msgBody := fmt.Sprintf("Keputusan Banding #%s: DITERIMA. Penangguhan profil katalog \"%s\" telah resmi dicabut dan etalase Anda kini aktif kembali.", ticket.TicketNumber, storeTitle)
			if officialReason != "" {
				msgBody += "\n\nCatatan Resmi Tim Kepatuhan:\n" + officialReason
			}
			if err := tx.Create(&models.SupportMessage{
				TicketID:       ticket.ID,
				SenderID:       sysSenderID,
				SenderType:     "system",
				Message:        msgBody,
				IsInternalNote: false,
				CreatedAt:      now,
			}).Error; err != nil {
				return err
			}

			targetType := "single_user"
			targetID := ticket.UserID
			actionURL := "/catalogs"
			if ticket.StoreID != nil && *ticket.StoreID > 0 {
				targetType = "single_store"
				targetID = *ticket.StoreID
			}
			if storeSlug != "" {
				actionURL = fmt.Sprintf("/%s/admin", storeSlug)
			}
			notif := models.Notification{
				ID:            fmt.Sprintf("notif_appeal_approved_%d_%d", ticket.ID, now.UnixNano()),
				TargetType:    targetType,
				TargetID:      targetID,
				Title:         "Banding Diterima — Katalog Dipulihkan",
				Category:      "KEAMANAN",
				Message:       fmt.Sprintf("Banding #%s untuk katalog \"%s\" disetujui. Penangguhan dicabut dan katalog aktif kembali.", ticket.TicketNumber, storeTitle),
				DetailContent: msgBody,
				Type:          "success",
				ActionEnabled: true,
				ActionType:    "navigate",
				LinkSubTab:    "items",
				ActionLabel:   "Buka Dashboard Katalog ->",
				ActionURL:     actionURL,
				CreatedAt:     now,
				UpdatedAt:     now,
			}
			if err := tx.Create(&notif).Error; err != nil {
				return err
			}
			createdNotif = &notif
		} else {
			msgBody := fmt.Sprintf("Keputusan Banding #%s: DITOLAK. Status penangguhan katalog \"%s\" tetap berlaku.\n\nAlasan Resmi Tim Kepatuhan:\n%s", ticket.TicketNumber, storeTitle, officialReason)
			if err := tx.Create(&models.SupportMessage{
				TicketID:       ticket.ID,
				SenderID:       sysSenderID,
				SenderType:     "system",
				Message:        msgBody,
				IsInternalNote: false,
				CreatedAt:      now,
			}).Error; err != nil {
				return err
			}

			targetType := "single_user"
			targetID := ticket.UserID
			actionURL := fmt.Sprintf("/admin/help?ticket=%s", ticket.TicketNumber)
			if ticket.StoreID != nil && *ticket.StoreID > 0 {
				targetType = "single_store"
				targetID = *ticket.StoreID
			}
			if storeSlug != "" {
				actionURL = fmt.Sprintf("/%s/admin/help?ticket=%s", storeSlug, ticket.TicketNumber)
			}
			notif := models.Notification{
				ID:            fmt.Sprintf("notif_appeal_rejected_%d_%d", ticket.ID, now.UnixNano()),
				TargetType:    targetType,
				TargetID:      targetID,
				Title:         "Keputusan Banding: Permohonan Ditolak",
				Category:      "KEAMANAN",
				Message:       fmt.Sprintf("Permohonan banding #%s untuk katalog \"%s\" ditolak: %s", ticket.TicketNumber, storeTitle, officialReason),
				DetailContent: msgBody,
				Type:          "danger",
				ActionEnabled: true,
				ActionType:    "navigate",
				LinkSubTab:    "help",
				ActionLabel:   "Lihat Keputusan Banding ->",
				ActionURL:     actionURL,
				CreatedAt:     now,
				UpdatedAt:     now,
			}
			if err := tx.Create(&notif).Error; err != nil {
				return err
			}
			createdNotif = &notif
		}

		if internalNotes != "" {
			_ = tx.Create(&models.SupportMessage{
				TicketID:       ticket.ID,
				SenderID:       sysSenderID,
				SenderType:     "agent",
				Message:        "[Catatan Internal Keputusan Banding] " + internalNotes,
				IsInternalNote: true,
				CreatedAt:      now,
			}).Error
		}

		auditAction := "appeal.approve"
		auditDesc := fmt.Sprintf("Banding #%s (Kasus #%s) disetujui dan katalog dipulihkan.", ticket.TicketNumber, caseNumber)
		if decision == "reject" {
			auditAction = "appeal.reject"
			auditDesc = fmt.Sprintf("Banding #%s (Kasus #%s) ditolak. Alasan resmi: %s", ticket.TicketNumber, caseNumber, officialReason)
		}
		if internalNotes != "" {
			auditDesc += " Catatan internal: " + internalNotes
		}
		return services.RecordActivityErr(services.RecordActivityParams{
			DB:          tx,
			StoreID:     ticket.StoreID,
			UserID:      actorID,
			ActorRole:   actorRole,
			ActorName:   actorName,
			ActorEmail:  actorEmail,
			Action:      auditAction,
			Category:    "moderation",
			EntityType:  "appeal",
			EntityID:    &ticket.ID,
			EntityTitle: ticket.TicketNumber,
			Description: auditDesc,
			IPAddress:   c.IP(),
			UserAgent:   c.Get("User-Agent"),
		})
	})

	if txErr != nil {
		log.Error().Err(txErr).Uint("ticket_id", ticket.ID).Msg("appeal: gagal memproses keputusan banding")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memproses keputusan banding.",
		})
	}

	database.InvalidateTicketCache(c.Context(), ticket.ID)
	InvalidateReportMetricsCache()

	storeTitle := "Katalog"
	storeSlug := ""
	if ticket.Store != nil {
		storeTitle = ticket.Store.StoreTitle
		storeSlug = ticket.Store.Slug
		database.InvalidateStoreQuotaCache(context.Background(), ticket.Store.ID)
		InvalidateStoreProductsCache(ticket.Store.ID)
		if storeSlug != "" {
			InvalidateStoreProfileCache(storeSlug)
		}
		if decision == "approve" {
			services.SafeGo("appeal_approved_sse", func() {
				services.GetNotificationHub().BroadcastStoreEvent("store_status_updated", map[string]interface{}{
					"store_id":        ticket.Store.ID,
					"slug":            storeSlug,
					"is_suspended":    false,
					"dormancy_status": "active",
					"official_reason": officialReason,
					"message":         "Banding Anda disetujui dan katalog telah dipulihkan.",
				}, ticket.Store.ID, ticket.UserID)
			})
		}
	}

	if createdNotif != nil {
		n := createdNotif
		services.SafeGo("appeal_notif_sse", func() {
			services.GetNotificationHub().Broadcast(n)
		})
	}

	if ticket.User != nil && strings.TrimSpace(ticket.User.Email) != "" {
		if decision == "approve" {
			subj, bodyHTML := services.BuildRestoredEmail(storeTitle, caseNumber, storeSlug)
			_, _ = services.EnqueueEmail(ticket.User.Email, ticket.User.Name, "Catavor Trust & Safety", subj, bodyHTML, "appeal_approved_restored", ticket.TicketNumber)
		} else {
			subj, bodyHTML := services.BuildAppealRejectedEmail(ticket.User.Name, storeTitle, ticket.TicketNumber, caseNumber, officialReason, storeSlug)
			_, _ = services.EnqueueEmail(ticket.User.Email, ticket.User.Name, "Catavor Trust & Safety", subj, bodyHTML, "appeal_rejected", ticket.TicketNumber)
		}
	}

	services.NotifyTelegramAppealDecision(ticket.TicketNumber, caseNumber, storeTitle, storeSlug, decision, actorName, officialReason)

	msgSuccess := "Banding disetujui, katalog telah dipulihkan, tiket ditutup, dan notifikasi/email telah dikirim."
	if decision == "reject" {
		msgSuccess = "Banding ditolak, tiket ditutup, dan pemberitahuan resmi telah dikirim ke merchant."
	}

	return c.JSON(fiber.Map{
		"success":  true,
		"message":  msgSuccess,
		"decision": decision,
		"data":     ticket,
	})
}
