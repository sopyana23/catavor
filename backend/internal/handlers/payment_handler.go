package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"catavor-backend/internal/logutil"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"github.com/rs/zerolog/log"
	"gorm.io/datatypes"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type PaymentHandler struct {
	db *gorm.DB
}

func NewPaymentHandler(db *gorm.DB) *PaymentHandler {
	return &PaymentHandler{db: db}
}

func webhookAck(c *fiber.Ctx, message string) error {
	return c.Status(fiber.StatusOK).JSON(fiber.Map{
		"received": true,
		"success":  true,
		"message":  message,
	})
}

func normalizeAulaaStatus(raw string) string {
	clean := strings.ToLower(strings.TrimSpace(raw))
	if clean == "canceled" {
		return "cancelled"
	}
	return clean
}

func isAulaaFailureStatus(status string) bool {
	switch normalizeAulaaStatus(status) {
	case "expired", "cancelled", "failed":
		return true
	default:
		return false
	}
}

func dispatchSubscriptionTerminalNotification(db *gorm.DB, order *models.SubscriptionOrder, status string, byGateway bool) {
	switch normalizeAulaaStatus(status) {
	case "expired":
		services.DispatchSubscriptionOrderExpired(db, order)
	case "failed":
		services.DispatchSubscriptionOrderFailed(db, order)
	case "cancelled":
		services.DispatchSubscriptionOrderCancelled(db, order, byGateway)
	}
}

func isGatewayAmountUnderpaid(gatewayAmount float64, expected security.Money) bool {
	if !expected.IsPositive() {
		return false
	}
	paidMoney := security.MoneyFromFloat(gatewayAmount)
	return !paidMoney.IsPositive() || paidMoney.Lt(expected)
}

// HandleAulaaWebhook processes incoming server-to-server webhook notifications from Aulaa.co.
// Mendukung payload envelope resmi { "event": "payment.paid", "data": { ... } } maupun payload flat JSON:
//   - Header X-Webhook-Signature: HMAC-SHA256 hex (tanpa prefix) atas raw body menggunakan Webhook Secret.
//   - Mengembalikan HTTP 2xx ({received: true, success: true}) agar tidak memicu retry berulang.
func (h *PaymentHandler) HandleAulaaWebhook(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}

	rawBody := c.Body()
	sigHeader := c.Get("X-Webhook-Signature")

	aulaaCfg := services.GetAulaaConfig(h.db)
	if strings.TrimSpace(aulaaCfg.WebhookSecret) == "" {
		log.Error().Msg("payment_webhook: aulaa_webhook_secret belum dikonfigurasi di pengaturan platform")
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Webhook secret gateway belum dikonfigurasi pada sistem.",
		})
	}
	if strings.TrimSpace(sigHeader) == "" || !services.VerifyAulaaSignature(rawBody, sigHeader, aulaaCfg.WebhookSecret) {
		log.Warn().
			Str("received_sig", sigHeader).
			Str("ip", c.IP()).
			Msg("payment_webhook: invalid or missing Aulaa HMAC signature rejected")
		services.NotifyTelegramSystemError("webhook_invalid_sig", fmt.Sprintf("Signature Aulaa tidak valid ditolak dari IP %s", c.IP()))
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Signature webhook tidak valid atau tidak disertakan.",
		})
	}

	payloadPtr, err := services.ParseAulaaWebhookPayload(rawBody)
	if err != nil || payloadPtr == nil {
		log.Error().Err(err).Str("body_snippet", logutil.SanitizeLogSnippet(string(rawBody), 256)).Msg("payment_webhook: gagal membedah json payload")
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format payload webhook tidak valid.",
		})
	}
	payload := *payloadPtr

	orderNumber := strings.TrimSpace(payload.OrderID)
	if orderNumber == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "order_id kosong pada webhook payload.",
		})
	}

	tx := h.db.Begin()
	if tx.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memulai transaksi database.",
		})
	}
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
		}
	}()

	cleanStatus := normalizeAulaaStatus(payload.Status)

	// 1. Cari di SubscriptionOrder dengan row-level lock
	var order models.SubscriptionOrder
	if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
		Where("order_number = ?", orderNumber).
		First(&order).Error; err == nil {
		return h.processSubscriptionWebhook(c, tx, &order, payload, rawBody, cleanStatus)
	}

	// 2. Jika tidak ditemukan di SubscriptionOrder, cari di AdOrder
	var adOrder models.AdOrder
	if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
		Where("order_number = ?", orderNumber).
		First(&adOrder).Error; err != nil {
		tx.Rollback()
		log.Warn().Str("order_number", orderNumber).Msg("payment_webhook: pesanan langganan/iklan tidak ditemukan di database")
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": fmt.Sprintf("Pesanan '%s' tidak ditemukan.", orderNumber),
		})
	}
	return h.processAdOrderWebhook(c, tx, &adOrder, payload, rawBody, cleanStatus)
}

var errOrderTerminalNonPayable = errors.New("order is in terminal non-payable state")

func isTerminalNonPayableStatus(st string) bool {
	switch strings.ToLower(strings.TrimSpace(st)) {
	case "refunded", "cancelled", "rejected", "expired", "failed":
		return true
	default:
		return false
	}
}

func (h *PaymentHandler) processSubscriptionWebhook(
	c *fiber.Ctx,
	tx *gorm.DB,
	order *models.SubscriptionOrder,
	payload services.AulaaWebhookPayload,
	rawBody []byte,
	cleanStatus string,
) error {
	if order.PaymentStatus == "refunded" {
		tx.Rollback()
		return webhookAck(c, "Pesanan sudah berstatus refunded sebelumnya.")
	}
	if order.PaymentStatus == "paid" && cleanStatus != "refunded" {
		tx.Rollback()
		return webhookAck(c, "Pesanan sudah berstatus lunas sebelumnya.")
	}
	if cleanStatus == "paid" && isTerminalNonPayableStatus(order.PaymentStatus) {
		tx.Rollback()
		return webhookAck(c, "Pesanan sudah berstatus terminal dan tidak dapat diaktifkan kembali.")
	}

	switch {
	case cleanStatus == "paid":
		if isGatewayAmountUnderpaid(payload.Amount, order.FinalAmount) {
			tx.Rollback()
			log.Warn().
				Float64("payload_amount", payload.Amount).
				Str("order_amount", order.FinalAmount.FormatDecimal()).
				Str("order_number", order.OrderNumber).
				Msg("payment_webhook: nominal pembayaran lebih kecil dari tagihan atau nol (underpayment)")
			services.NotifyTelegramSystemError("webhook_underpayment", fmt.Sprintf("Order %s ditolak: nominal %.0f < tagihan %s", order.OrderNumber, payload.Amount, order.FinalAmount.FormatDecimal()))
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Nominal pembayaran tidak mencukupi nilai tagihan.",
			})
		}

		paidAt := services.ParseAulaaPaidAt(payload.PaidAt, time.Now().UTC())
		order.PaymentStatus = "paid"
		order.PaidAt = &paidAt
		if payload.PaymentMethod != "" {
			order.PaymentMethod = strings.ToLower(strings.TrimSpace(payload.PaymentMethod))
		}
		order.GatewayRawResponse = datatypes.JSON(rawBody)

		if err := tx.Save(order).Error; err != nil {
			tx.Rollback()
			log.Error().Err(err).Msg("payment_webhook: gagal memperbarui status order ke paid")
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal menyimpan status transaksi.",
			})
		}
		_ = services.CommitCouponRedemptionInTx(tx, order.ID)

		quota, err := services.UpgradeStorePlan(tx, order.StoreID, order.PlanCode, order.DurationMonths)
		if err != nil {
			tx.Rollback()
			log.Error().Err(err).Msg("payment_webhook: gagal aktivasi kuota toko")
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal mengaktifkan paket toko.",
			})
		}

		if err := tx.Commit().Error; err != nil {
			log.Error().Err(err).Msg("payment_webhook: commit transaksi gagal")
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal commit status pesanan.",
			})
		}

		services.InvalidateStoreBillingCaches(context.Background(), h.db, order.StoreID)
		services.BroadcastStoreQuotaSync(h.db, order.StoreID)
		var activatedPlan *models.SubscriptionPlan
		var planExpiresAt *time.Time
		if quota != nil {
			activatedPlan = &quota.Plan
			planExpiresAt = quota.PlanExpiresAt
		}
		services.DispatchSubscriptionOrderActivated(h.db, order, activatedPlan, planExpiresAt, "aulaa_webhook")
		sID := order.StoreID
		oID := order.ID
		services.RecordActivity(services.RecordActivityParams{
			DB:          h.db,
			StoreID:     &sID,
			ActorRole:   "system",
			ActorName:   "Aulaa Webhook",
			Action:      "billing.subscription_webhook_paid",
			Category:    "billing",
			EntityType:  "subscription_order",
			EntityID:    &oID,
			EntityTitle: order.OrderNumber,
			Description: fmt.Sprintf("Webhook Aulaa mengonfirmasi pelunasan invoice %s dan mengaktifkan Paket %s.", order.OrderNumber, services.ResolveFriendlyPlanName(h.db, order.PlanCode)),
			IPAddress:   c.IP(),
			UserAgent:   c.Get("User-Agent"),
		})
		log.Info().
			Uint("order_id", order.ID).
			Str("order_number", order.OrderNumber).
			Uint("store_id", order.StoreID).
			Str("plan", order.PlanCode).
			Msg("payment_webhook: transaksi Aulaa sukses diverifikasi & paket toko aktif")

		return webhookAck(c, "Webhook pembayaran berhasil diproses dan paket telah aktif.")

	case cleanStatus == "refunded":
		wasPaid := order.PaymentStatus == "paid"
		order.PaymentStatus = "refunded"
		order.PaidAt = nil
		order.GatewayRawResponse = datatypes.JSON(rawBody)
		if err := tx.Save(order).Error; err != nil {
			tx.Rollback()
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal menyimpan status refund transaksi.",
			})
		}
		if err := services.ReleaseCouponRedemptionInTx(tx, order.ID, order.CouponCode); err != nil {
			tx.Rollback()
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal melepas reservasi kupon transaksi.",
			})
		}
		if wasPaid {
			if err := services.ReconcileStorePlanAfterOrderRevertInTx(tx, order.StoreID, order.ID); err != nil {
				tx.Rollback()
				return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
					"success": false,
					"message": "Gagal merekonsiliasi paket toko setelah refund.",
				})
			}
		}
		if err := tx.Commit().Error; err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal commit status refund pesanan.",
			})
		}
		services.InvalidateStoreBillingCaches(context.Background(), h.db, order.StoreID)
		services.BroadcastStoreQuotaSync(h.db, order.StoreID)
		services.DispatchPaymentRefunded(h.db, order.StoreID, order.OrderNumber, "Paket "+services.ResolveFriendlyPlanName(h.db, order.PlanCode), order.FinalAmount, "subscription")
		services.NotifyTelegramSystemError("webhook_refunded", fmt.Sprintf("Order langganan %s (Store #%d) ditandai refunded oleh Aulaa", order.OrderNumber, order.StoreID))
		log.Warn().
			Uint("order_id", order.ID).
			Str("order_number", order.OrderNumber).
			Uint("store_id", order.StoreID).
			Msg("payment_webhook: pesanan langganan ditandai refunded dari webhook Aulaa")
		return webhookAck(c, "Status pesanan diperbarui menjadi refunded.")

	case isAulaaFailureStatus(cleanStatus):
		if order.PaymentStatus == cleanStatus {
			tx.Rollback()
			return webhookAck(c, fmt.Sprintf("Status pesanan %s sudah tercatat sebelumnya.", cleanStatus))
		}
		if order.PaymentStatus != "pending" && order.PaymentStatus != "pending_verification" {
			tx.Rollback()
			return webhookAck(c, "Status pesanan sudah bersifat final dan tidak berubah.")
		}
		order.PaymentStatus = cleanStatus
		if payload.PaymentMethod != "" {
			order.PaymentMethod = strings.ToLower(strings.TrimSpace(payload.PaymentMethod))
		}
		order.GatewayRawResponse = datatypes.JSON(rawBody)
		if err := tx.Save(order).Error; err != nil {
			tx.Rollback()
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal menyimpan status pesanan.",
			})
		}
		_ = services.ReleaseCouponRedemptionInTx(tx, order.ID, order.CouponCode)
		if err := tx.Commit().Error; err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal commit status pesanan.",
			})
		}
		services.InvalidateStoreBillingCaches(context.Background(), h.db, order.StoreID)
		services.BroadcastStoreQuotaSync(h.db, order.StoreID)
		dispatchSubscriptionTerminalNotification(h.db, order, cleanStatus, true)
		sID := order.StoreID
		oID := order.ID
		services.RecordActivity(services.RecordActivityParams{
			DB:          h.db,
			StoreID:     &sID,
			ActorRole:   "system",
			ActorName:   "Aulaa Webhook",
			Action:      "billing.subscription_webhook_" + cleanStatus,
			Category:    "billing",
			EntityType:  "subscription_order",
			EntityID:    &oID,
			EntityTitle: order.OrderNumber,
			Description: fmt.Sprintf("Webhook Aulaa memperbarui status invoice %s (%s) menjadi %s.", order.OrderNumber, services.ResolveFriendlyPlanName(h.db, order.PlanCode), strings.ToUpper(cleanStatus)),
			IPAddress:   c.IP(),
			UserAgent:   c.Get("User-Agent"),
		})
		return webhookAck(c, fmt.Sprintf("Status pesanan diperbarui menjadi %s.", cleanStatus))

	default:
		tx.Rollback()
		return webhookAck(c, "Status diterima tanpa perubahan.")
	}
}

func (h *PaymentHandler) processAdOrderWebhook(
	c *fiber.Ctx,
	tx *gorm.DB,
	adOrder *models.AdOrder,
	payload services.AulaaWebhookPayload,
	rawBody []byte,
	cleanStatus string,
) error {
	if adOrder.PaymentStatus == "refunded" {
		tx.Rollback()
		return webhookAck(c, "Pesanan sewa iklan sudah berstatus refunded sebelumnya.")
	}
	if adOrder.PaymentStatus == "paid" && cleanStatus != "refunded" {
		tx.Rollback()
		return webhookAck(c, "Pesanan sewa iklan sudah berstatus lunas sebelumnya.")
	}
	if cleanStatus == "paid" && isTerminalNonPayableStatus(adOrder.PaymentStatus) {
		tx.Rollback()
		return webhookAck(c, "Pesanan sewa iklan sudah berstatus terminal dan tidak dapat diaktifkan kembali.")
	}

	switch {
	case cleanStatus == "paid":
		if isGatewayAmountUnderpaid(payload.Amount, adOrder.FinalAmount) {
			tx.Rollback()
			log.Warn().
				Float64("payload_amount", payload.Amount).
				Str("order_amount", adOrder.FinalAmount.FormatDecimal()).
				Str("order_number", adOrder.OrderNumber).
				Msg("payment_webhook: nominal pembayaran sewa iklan lebih kecil dari tagihan atau nol")
			services.NotifyTelegramSystemError("webhook_ad_underpayment", fmt.Sprintf("AdOrder %s ditolak: nominal %.0f < tagihan %s", adOrder.OrderNumber, payload.Amount, adOrder.FinalAmount.FormatDecimal()))
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Nominal pembayaran sewa iklan tidak mencukupi nilai tagihan.",
			})
		}

		paidAt := services.ParseAulaaPaidAt(payload.PaidAt, time.Now().UTC())
		now := time.Now().UTC()
		adOrder.PaymentStatus = "paid"
		adOrder.PaidAt = &paidAt
		if payload.PaymentMethod != "" {
			adOrder.PaymentMethod = strings.ToLower(strings.TrimSpace(payload.PaymentMethod))
		}
		adOrder.GatewayRawResponse = datatypes.JSON(rawBody)

		if err := tx.Save(adOrder).Error; err != nil {
			tx.Rollback()
			log.Error().Err(err).Msg("payment_webhook: gagal memperbarui status ad_order ke paid")
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal menyimpan status transaksi iklan.",
			})
		}

		durationDays := adOrder.DurationDays
		if durationDays < 1 {
			durationDays = 1
		}
		if err := tx.Model(&models.AdCampaign{}).
			Where("id = ?", adOrder.CampaignID).
			Updates(map[string]interface{}{
				"status":      "active",
				"approved_at": now,
				"start_at":    now,
				"end_at":      now.AddDate(0, 0, durationDays),
				"updated_at":  now,
			}).Error; err != nil {
			tx.Rollback()
			log.Error().Err(err).Msg("payment_webhook: gagal aktivasi kampanye iklan")
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal mengaktifkan status kampanye iklan.",
			})
		}

		if err := tx.Commit().Error; err != nil {
			log.Error().Err(err).Msg("payment_webhook: commit transaksi sewa iklan gagal")
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal commit status pesanan iklan.",
			})
		}

		campaignName := fmt.Sprintf("Campaign #%d", adOrder.CampaignID)
		var adCamp models.AdCampaign
		if err := h.db.Select("campaign_name").First(&adCamp, adOrder.CampaignID).Error; err == nil && strings.TrimSpace(adCamp.CampaignName) != "" {
			campaignName = adCamp.CampaignName
		}
		log.Info().
			Uint64("ad_order_id", adOrder.ID).
			Str("order_number", adOrder.OrderNumber).
			Uint64("campaign_id", adOrder.CampaignID).
			Msg("payment_webhook: transaksi sewa iklan Aulaa sukses diverifikasi & kampanye aktif")
		services.DispatchAdOrderActivated(h.db, adOrder, campaignName)
		adStoreID := adOrder.StoreID
		adOID := uint(adOrder.ID)
		services.RecordActivity(services.RecordActivityParams{
			DB:          h.db,
			StoreID:     &adStoreID,
			ActorRole:   "system",
			ActorName:   "Aulaa Webhook",
			Action:      "billing.ad_webhook_paid",
			Category:    "billing",
			EntityType:  "ad_order",
			EntityID:    &adOID,
			EntityTitle: adOrder.OrderNumber,
			Description: fmt.Sprintf("Webhook Aulaa mengonfirmasi pembayaran iklan %s (%s).", adOrder.OrderNumber, campaignName),
			IPAddress:   c.IP(),
			UserAgent:   c.Get("User-Agent"),
		})

		return webhookAck(c, "Webhook pembayaran sewa iklan berhasil diproses dan kampanye telah aktif.")

	case cleanStatus == "refunded" || isAulaaFailureStatus(cleanStatus):
		if adOrder.PaymentStatus == cleanStatus {
			tx.Rollback()
			return webhookAck(c, fmt.Sprintf("Status pesanan iklan %s sudah tercatat sebelumnya.", cleanStatus))
		}
		if cleanStatus != "refunded" && adOrder.PaymentStatus != "pending" && adOrder.PaymentStatus != "pending_verification" {
			tx.Rollback()
			return webhookAck(c, "Status pesanan iklan sudah bersifat final dan tidak berubah.")
		}
		now := time.Now().UTC()
		adOrder.PaymentStatus = cleanStatus
		if payload.PaymentMethod != "" {
			adOrder.PaymentMethod = strings.ToLower(strings.TrimSpace(payload.PaymentMethod))
		}
		adOrder.GatewayRawResponse = datatypes.JSON(rawBody)
		if err := tx.Save(adOrder).Error; err != nil {
			tx.Rollback()
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal menyimpan status pesanan iklan.",
			})
		}
		if err := tx.Model(&models.AdCampaign{}).
			Where("id = ?", adOrder.CampaignID).
			Updates(map[string]interface{}{
				"status":     "cancelled",
				"updated_at": now,
			}).Error; err != nil {
			tx.Rollback()
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal membatalkan kampanye iklan.",
			})
		}
		if err := tx.Commit().Error; err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal commit status pesanan iklan.",
			})
		}
		campaignName := fmt.Sprintf("Kampanye Iklan #%d", adOrder.CampaignID)
		var adCamp models.AdCampaign
		if err := h.db.Select("campaign_name").First(&adCamp, adOrder.CampaignID).Error; err == nil && strings.TrimSpace(adCamp.CampaignName) != "" {
			campaignName = adCamp.CampaignName
		}
		if cleanStatus == "expired" || cleanStatus == "failed" {
			services.DispatchAdOrderExpiredOrFailed(h.db, adOrder, campaignName, cleanStatus)
		} else if cleanStatus == "refunded" {
			services.DispatchPaymentRefunded(h.db, adOrder.StoreID, adOrder.OrderNumber, "Kampanye Iklan: "+campaignName, adOrder.FinalAmount, "ads")
		}
		adStoreID := adOrder.StoreID
		adOID := uint(adOrder.ID)
		services.RecordActivity(services.RecordActivityParams{
			DB:          h.db,
			StoreID:     &adStoreID,
			ActorRole:   "system",
			ActorName:   "Aulaa Webhook",
			Action:      "billing.ad_webhook_" + cleanStatus,
			Category:    "billing",
			EntityType:  "ad_order",
			EntityID:    &adOID,
			EntityTitle: adOrder.OrderNumber,
			Description: fmt.Sprintf("Webhook Aulaa memperbarui status tagihan iklan %s (%s) menjadi %s.", adOrder.OrderNumber, campaignName, strings.ToUpper(cleanStatus)),
			IPAddress:   c.IP(),
			UserAgent:   c.Get("User-Agent"),
		})
		return webhookAck(c, fmt.Sprintf("Status pesanan iklan diperbarui menjadi %s.", cleanStatus))

	default:
		tx.Rollback()
		return webhookAck(c, "Status iklan diterima tanpa perubahan.")
	}
}

func canCallerAccessOrderStore(db *gorm.DB, c *fiber.Ctx, targetStoreID uint, targetUserID uint, extraStaffPerms ...string) (isPlatformStaff bool, allowed bool, denyStatus int, denyMsg string) {
	var callerStoreID uint
	if sid, ok := c.Locals("store_id").(uint); ok {
		callerStoreID = sid
	}
	if u, ok := c.Locals("user").(*models.User); ok && u != nil && u.IsPlatformStaff() {
		rbac := services.GetRBACServiceForDB(db)
		canManage := u.IsSuperadmin() ||
			rbac.HasPermission(u, "finance:orders:read") ||
			rbac.HasPermission(u, "finance:orders:manage")
		for _, perm := range extraStaffPerms {
			if !canManage && rbac.HasPermission(u, perm) {
				canManage = true
			}
		}
		if !canManage && (callerStoreID == 0 || targetStoreID != callerStoreID) {
			return true, false, fiber.StatusForbidden, "Akses Ditolak: Anda memerlukan izin keuangan atau monetisasi untuk menyinkronkan status pesanan toko lain."
		}
		return true, true, 0, ""
	}
	if callerStoreID == 0 || targetStoreID != callerStoreID {
		return false, false, fiber.StatusNotFound, "Pesanan tidak ditemukan."
	}
	return false, true, 0, ""
}

// SyncOrderStatus syncs payment state directly with Aulaa.co when requested by the store owner or admin.
// SECURITY (N-41): enforces tenant ownership (order.StoreID == callerStoreID) for non-staff callers,
// validates paid amount against order.FinalAmount, and uses row-level locking (SELECT ... FOR UPDATE)
// inside a DB transaction to prevent double-plan-extension race conditions with concurrent webhooks.
func (h *PaymentHandler) SyncOrderStatus(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}

	idOrNumber := strings.TrimSpace(c.Params("id"))
	if idOrNumber == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "ID atau nomor pesanan tidak valid.",
		})
	}

	var order models.SubscriptionOrder
	if numID, err := strconv.Atoi(idOrNumber); err == nil && numID > 0 {
		if err := h.db.First(&order, uint(numID)).Error; err != nil {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success": false,
				"message": "Pesanan tidak ditemukan.",
			})
		}
	} else {
		if err := h.db.Where("order_number = ?", idOrNumber).First(&order).Error; err != nil {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success": false,
				"message": "Pesanan tidak ditemukan.",
			})
		}
	}

	// SECURITY (N-41): Prevent cross-tenant IDOR / BOLA when invoked by a merchant or unauthorized staff.
	isPlatformStaff, allowed, denyStatus, denyMsg := canCallerAccessOrderStore(h.db, c, order.StoreID, order.UserID)
	if !allowed {
		if denyStatus == fiber.StatusNotFound {
			log.Warn().
				Str("order_number", order.OrderNumber).
				Uint("target_store_id", order.StoreID).
				Msg("payment_sync: cross-tenant order sync attempt blocked")
		}
		return c.Status(denyStatus).JSON(fiber.Map{
			"success": false,
			"message": denyMsg,
		})
	}

	if order.PaymentStatus == "paid" {
		quota, _ := services.GetStoreQuotaInfo(h.db, order.StoreID)
		var activatedPlan *models.SubscriptionPlan
		var planExpiresAt *time.Time
		if quota != nil {
			activatedPlan = &quota.Plan
			planExpiresAt = quota.PlanExpiresAt
		}
		services.DispatchSubscriptionOrderActivated(h.db, &order, activatedPlan, planExpiresAt, "aulaa_verify")
		planName := services.ResolveFriendlyPlanName(h.db, order.PlanCode)
		return c.JSON(fiber.Map{
			"success":       true,
			"sync_action":   "already_paid",
			"remote_status": "paid",
			"plan_name":     planName,
			"message":       fmt.Sprintf("Pembayaran telah selesai diverifikasi. Paket %s untuk toko Anda sudah aktif.", planName),
			"data":          order,
			"order":         order,
			"quota":         quota,
		})
	}

	if terminalSt := normalizeAulaaStatus(order.PaymentStatus); terminalSt == "expired" || terminalSt == "failed" || terminalSt == "cancelled" || terminalSt == "rejected" {
		if terminalSt == "expired" || terminalSt == "failed" {
			dispatchSubscriptionTerminalNotification(h.db, &order, terminalSt, true)
		}
		quota, _ := services.GetStoreQuotaInfo(h.db, order.StoreID)
		planName := services.ResolveFriendlyPlanName(h.db, order.PlanCode)
		termMsg := fmt.Sprintf("Tagihan %s telah berstatus %s.", order.OrderNumber, strings.ToUpper(terminalSt))
		switch terminalSt {
		case "expired":
			termMsg = fmt.Sprintf("Tagihan %s untuk Paket %s telah melewati batas waktu pembayaran (kedaluwarsa).", order.OrderNumber, planName)
		case "failed":
			termMsg = fmt.Sprintf("Pembayaran tagihan %s untuk Paket %s dinyatakan gagal oleh penyedia saluran.", order.OrderNumber, planName)
		case "cancelled":
			termMsg = fmt.Sprintf("Tagihan %s untuk Paket %s telah dibatalkan.", order.OrderNumber, planName)
		case "rejected":
			termMsg = fmt.Sprintf("Tagihan %s untuk Paket %s berstatus ditolak.", order.OrderNumber, planName)
		}
		return c.JSON(fiber.Map{
			"success":       true,
			"sync_action":   "already_" + terminalSt,
			"remote_status": terminalSt,
			"plan_name":     planName,
			"message":       termMsg,
			"data":          order,
			"order":         order,
			"quota":         quota,
		})
	}

	isAulaaOrder := strings.EqualFold(strings.TrimSpace(order.PaymentMode), "gateway_aulaa") ||
		strings.EqualFold(strings.TrimSpace(order.GatewayProvider), "aulaa")
	if !isAulaaOrder {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"code":    "MANUAL_ORDER_NO_GATEWAY_SYNC",
			"message": "Tagihan ini menggunakan metode pembayaran manual dan diverifikasi oleh Tim Finance, bukan sinkronisasi otomatis gateway.",
			"data":    order,
			"order":   order,
		})
	}

	aulaaCfg := services.GetAulaaConfig(h.db)
	if strings.TrimSpace(order.GatewayReference) == "" {
		// Smart recovery: if Aulaa credentials are now configured and the order is still pending,
		// attempt lazy session creation so the customer immediately receives a valid payment link.
		if order.PaymentStatus == "pending" && order.FinalAmount.IsPositive() && services.IsAulaaConfigured(aulaaCfg) {
			var st models.Store
			_ = h.db.Select("id, slug").First(&st, order.StoreID).Error
			baseOrigin := strings.TrimRight(c.BaseURL(), "/")
			redirectURL := fmt.Sprintf("%s/admin/subscription?payment=success&order_number=%s", baseOrigin, order.OrderNumber)
			if st.Slug != "" {
				redirectURL = fmt.Sprintf("%s/%s/admin/subscription?payment=success&order_number=%s", baseOrigin, st.Slug, order.OrderNumber)
			}
			if aulaaResp, aErr := services.CreateAulaaPayment(aulaaCfg, services.AulaaCreatePaymentRequest{
				OrderID:       order.OrderNumber,
				Amount:        order.FinalAmount.Float64(),
				RedirectURL:   redirectURL,
				PaymentMethod: order.PaymentMethod,
			}); aErr == nil && aulaaResp != nil && strings.TrimSpace(aulaaResp.PaymentLink) != "" {
				rawB, _ := json.Marshal(aulaaResp)
				order.GatewayProvider = "aulaa"
				order.GatewayReference = aulaaResp.ID
				order.GatewayPaymentLink = aulaaResp.PaymentLink
				order.GatewayRawResponse = datatypes.JSON(rawB)
				updates := map[string]interface{}{
					"gateway_provider":     "aulaa",
					"gateway_reference":    order.GatewayReference,
					"gateway_payment_link": order.GatewayPaymentLink,
					"gateway_raw_response": order.GatewayRawResponse,
				}
				if parsedExp := services.ParseAulaaPaidAt(aulaaResp.ExpiredAt, time.Time{}); !parsedExp.IsZero() {
					order.ExpiresAt = &parsedExp
					updates["expires_at"] = order.ExpiresAt
				}
				_ = h.db.Model(&models.SubscriptionOrder{}).Where("id = ?", order.ID).Updates(updates).Error
				services.InvalidateStoreBillingCaches(context.Background(), h.db, order.StoreID)
				quota, _ := services.GetStoreQuotaInfo(h.db, order.StoreID)
				return c.JSON(fiber.Map{
					"success":       true,
					"sync_action":   "session_created",
					"remote_status": "pending",
					"payment_url":   order.GatewayPaymentLink,
					"message":       "Sesi pembayaran Aulaa berhasil diterbitkan. Silakan lanjutkan ke halaman instruksi pembayaran.",
					"data":          order,
					"order":         order,
					"quota":         quota,
				})
			} else if aErr != nil {
				log.Warn().Err(aErr).Str("order_number", order.OrderNumber).Msg("payment_sync: lazy CreateAulaaPayment recovery gagal")
			}
		}

		policy := services.LoadPlatformPaymentPolicy(h.db)
		uninitMsg, manualAvail := services.FormatGatewayIssueGuidance(policy, "uninitialized", false)
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{
			"success":                   false,
			"code":                      "GATEWAY_SESSION_UNINITIALIZED",
			"can_cancel":                order.PaymentStatus == "pending",
			"manual_fallback_available": manualAvail,
			"message":                   uninitMsg,
			"data":                      order,
			"order":                     order,
		})
	}

	if !services.IsAulaaConfigured(aulaaCfg) {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"code":    "GATEWAY_NOT_CONFIGURED",
			"message": "Kredensial koneksi Gateway Aulaa belum aktif pada sistem. Hubungi administrator platform.",
			"data":    order,
			"order":   order,
		})
	}

	statusResp, err := services.CheckAulaaPaymentStatus(aulaaCfg, order.GatewayReference)
	if err != nil {
		log.Warn().Err(err).Str("order_number", order.OrderNumber).Msg("payment_sync: gagal memeriksa status ke Aulaa")
		return c.Status(fiber.StatusBadGateway).JSON(fiber.Map{
			"success": false,
			"code":    "GATEWAY_UNAVAILABLE",
			"message": "Gagal memeriksa status pembayaran ke gateway Aulaa. Silakan coba beberapa saat lagi.",
		})
	}

	if strings.ToLower(strings.TrimSpace(statusResp.Status)) == "paid" {
		if isGatewayAmountUnderpaid(statusResp.Amount, order.FinalAmount) {
			log.Error().
				Str("order_number", order.OrderNumber).
				Str("expected_amount", order.FinalAmount.FormatDecimal()).
				Float64("gateway_amount", statusResp.Amount).
				Msg("payment_sync: underpayment or zero amount detected from Aulaa status check")
			services.NotifyTelegramSystemError("sync_underpayment", fmt.Sprintf("Sync Order %s ditolak: nominal %.0f < tagihan %s", order.OrderNumber, statusResp.Amount, order.FinalAmount.FormatDecimal()))
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Nominal pembayaran yang tercatat pada gateway kurang dari tagihan pesanan.",
			})
		}

		tx := h.db.Begin()
		if tx.Error != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal memulai transaksi database.",
			})
		}
		defer func() {
			if r := recover(); r != nil {
				tx.Rollback()
			}
		}()

		var lockedOrder models.SubscriptionOrder
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&lockedOrder, order.ID).Error; err != nil {
			tx.Rollback()
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success": false,
				"message": "Pesanan tidak ditemukan.",
			})
		}

		if lockedOrder.PaymentStatus == "paid" {
			tx.Rollback()
			quota, _ := services.GetStoreQuotaInfo(h.db, lockedOrder.StoreID)
			var activatedPlan *models.SubscriptionPlan
			var planExpiresAt *time.Time
			if quota != nil {
				activatedPlan = &quota.Plan
				planExpiresAt = quota.PlanExpiresAt
			}
			services.DispatchSubscriptionOrderActivated(h.db, &lockedOrder, activatedPlan, planExpiresAt, "aulaa_verify")
			planName := services.ResolveFriendlyPlanName(h.db, lockedOrder.PlanCode)
			return c.JSON(fiber.Map{
				"success":       true,
				"sync_action":   "already_paid",
				"remote_status": "paid",
				"plan_name":     planName,
				"message":       fmt.Sprintf("Pembayaran telah selesai diverifikasi. Paket %s untuk toko Anda sudah aktif.", planName),
				"data":          lockedOrder,
				"order":         lockedOrder,
				"quota":         quota,
			})
		}
		if isTerminalNonPayableStatus(lockedOrder.PaymentStatus) {
			tx.Rollback()
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{
				"success": false,
				"message": "Pesanan sudah berstatus terminal dan tidak dapat diaktifkan kembali.",
			})
		}

		now := services.ParseAulaaPaidAt(statusResp.PaidAt, time.Now().UTC())
		lockedOrder.PaymentStatus = "paid"
		lockedOrder.PaidAt = &now
		if statusResp.PaymentMethod != "" {
			lockedOrder.PaymentMethod = strings.ToLower(statusResp.PaymentMethod)
		}
		rawB, _ := json.Marshal(statusResp)
		lockedOrder.GatewayRawResponse = datatypes.JSON(rawB)
		if err := tx.Save(&lockedOrder).Error; err != nil {
			tx.Rollback()
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal menyimpan status pembayaran pesanan.",
			})
		}
		_ = services.CommitCouponRedemptionInTx(tx, lockedOrder.ID)

		quota, err := services.UpgradeStorePlan(tx, lockedOrder.StoreID, lockedOrder.PlanCode, lockedOrder.DurationMonths)
		if err != nil {
			tx.Rollback()
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Pembayaran lunas namun gagal mengaktifkan paket toko.",
			})
		}

		if err := tx.Commit().Error; err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal menyelesaikan transaksi aktivasi paket.",
			})
		}

		services.InvalidateStoreBillingCaches(context.Background(), h.db, lockedOrder.StoreID)
		services.BroadcastStoreQuotaSync(h.db, lockedOrder.StoreID)
		var activatedPlan *models.SubscriptionPlan
		var planExpiresAt *time.Time
		if quota != nil {
			activatedPlan = &quota.Plan
			planExpiresAt = quota.PlanExpiresAt
		}
		services.DispatchSubscriptionOrderActivated(h.db, &lockedOrder, activatedPlan, planExpiresAt, "aulaa_verify")
		planName := services.ResolveFriendlyPlanName(h.db, lockedOrder.PlanCode)

		if isPlatformStaff {
			if staffUser, ok := c.Locals("user").(*models.User); ok && staffUser != nil {
				sID := lockedOrder.StoreID
				uID := staffUser.ID
				oID := lockedOrder.ID
				services.RecordActivity(services.RecordActivityParams{
					DB:          h.db,
					StoreID:     &sID,
					UserID:      &uID,
					ActorRole:   string(staffUser.PlatformRole),
					ActorName:   staffUser.Name,
					ActorEmail:  staffUser.Email,
					Action:      "billing.subscription_sync_paid",
					Category:    "billing",
					EntityType:  "subscription_order",
					EntityID:    &oID,
					EntityTitle: lockedOrder.OrderNumber,
					Description: fmt.Sprintf("Sinkronisasi status Aulaa mengaktifkan paket %s untuk order %s.", lockedOrder.PlanCode, lockedOrder.OrderNumber),
					IPAddress:   c.IP(),
					UserAgent:   c.Get("User-Agent"),
				})
			}
		}

		return c.JSON(fiber.Map{
			"success":       true,
			"sync_action":   "paid",
			"remote_status": "paid",
			"plan_name":     planName,
			"message":       fmt.Sprintf("Pembayaran selesai diverifikasi melalui Aulaa. Paket %s untuk toko Anda kini telah aktif.", planName),
			"data":          lockedOrder,
			"order":         lockedOrder,
			"quota":         quota,
		})
	}

	remoteStatus := normalizeAulaaStatus(statusResp.Status)
	if isAulaaFailureStatus(remoteStatus) && order.PaymentStatus == "pending" {
		transitioned := false
		_ = h.db.Transaction(func(tx *gorm.DB) error {
			var lockedOrder models.SubscriptionOrder
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&lockedOrder, order.ID).Error; err != nil {
				return err
			}
			if lockedOrder.PaymentStatus != "pending" {
				order = lockedOrder
				return nil
			}
			rawB, _ := json.Marshal(statusResp)
			lockedOrder.PaymentStatus = remoteStatus
			if statusResp.PaymentMethod != "" {
				lockedOrder.PaymentMethod = strings.ToLower(strings.TrimSpace(statusResp.PaymentMethod))
			}
			lockedOrder.GatewayRawResponse = datatypes.JSON(rawB)
			if err := tx.Save(&lockedOrder).Error; err != nil {
				return err
			}
			_ = services.ReleaseCouponRedemptionInTx(tx, lockedOrder.ID, lockedOrder.CouponCode)
			order = lockedOrder
			transitioned = true
			return nil
		})
		if transitioned {
			services.InvalidateStoreBillingCaches(context.Background(), h.db, order.StoreID)
			services.BroadcastStoreQuotaSync(h.db, order.StoreID)
			dispatchSubscriptionTerminalNotification(h.db, &order, remoteStatus, true)
		}
	}

	quota, _ := services.GetStoreQuotaInfo(h.db, order.StoreID)
	planName := services.ResolveFriendlyPlanName(h.db, order.PlanCode)
	syncMsg := fmt.Sprintf("Sinkronisasi Aulaa berhasil: Tagihan %s (Ref: %s) berstatus %s.", order.OrderNumber, order.GatewayReference, strings.ToUpper(remoteStatus))
	switch remoteStatus {
	case "pending", "unpaid", "open":
		syncMsg = fmt.Sprintf("Sinkronisasi Aulaa berhasil: Tagihan %s (Ref: %s) masih berstatus MENUNGGU PEMBAYARAN dari pelanggan.", order.OrderNumber, order.GatewayReference)
	case "expired":
		syncMsg = fmt.Sprintf("Sinkronisasi Aulaa selesai: Tagihan %s untuk Paket %s telah KEDALUWARSA di gateway Aulaa.", order.OrderNumber, planName)
	case "failed":
		syncMsg = fmt.Sprintf("Sinkronisasi Aulaa selesai: Pembayaran tagihan %s untuk Paket %s GAGAL diproses di gateway Aulaa.", order.OrderNumber, planName)
	case "cancelled":
		syncMsg = fmt.Sprintf("Sinkronisasi Aulaa selesai: Tagihan %s untuk Paket %s telah DIBATALKAN di gateway Aulaa.", order.OrderNumber, planName)
	}

	return c.JSON(fiber.Map{
		"success":       true,
		"sync_action":   "checked_" + remoteStatus,
		"remote_status": remoteStatus,
		"plan_name":     planName,
		"message":       syncMsg,
		"data":          order,
		"order":         order,
		"quota":         quota,
	})
}

// SyncAdOrderStatus reconciles a gateway-backed AdOrder against Aulaa GET /v1/payments/{id}
// with strict tenant ownership / staff RBAC and atomic row-level locking.
func (h *PaymentHandler) SyncAdOrderStatus(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}

	idOrNumber := strings.TrimSpace(c.Params("order_id"))
	if idOrNumber == "" {
		idOrNumber = strings.TrimSpace(c.Params("id"))
	}
	if idOrNumber == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "ID atau nomor pesanan iklan tidak valid.",
		})
	}

	var adOrder models.AdOrder
	if numID, err := strconv.Atoi(idOrNumber); err == nil && numID > 0 {
		if err := h.db.First(&adOrder, uint64(numID)).Error; err != nil {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success": false,
				"message": "Pesanan iklan tidak ditemukan.",
			})
		}
	} else {
		if err := h.db.Where("order_number = ?", idOrNumber).First(&adOrder).Error; err != nil {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success": false,
				"message": "Pesanan iklan tidak ditemukan.",
			})
		}
	}

	isPlatformStaff, allowed, denyStatus, denyMsg := canCallerAccessOrderStore(h.db, c, adOrder.StoreID, adOrder.UserID, "monetization:google:manage", "system:settings:manage")
	if !allowed {
		msg := denyMsg
		if denyStatus == fiber.StatusNotFound {
			msg = "Pesanan iklan tidak ditemukan."
		}
		return c.Status(denyStatus).JSON(fiber.Map{
			"success": false,
			"message": msg,
		})
	}

	if adOrder.PaymentStatus == "paid" {
		return c.JSON(fiber.Map{
			"success":       true,
			"sync_action":   "already_paid",
			"remote_status": "paid",
			"message":       "Pesanan sewa iklan sudah berstatus lunas.",
			"data":          adOrder,
			"order":         adOrder,
		})
	}
	if terminalAdSt := normalizeAulaaStatus(adOrder.PaymentStatus); terminalAdSt == "expired" || terminalAdSt == "failed" || terminalAdSt == "cancelled" || terminalAdSt == "rejected" {
		return c.JSON(fiber.Map{
			"success":       true,
			"sync_action":   "already_" + terminalAdSt,
			"remote_status": terminalAdSt,
			"message":       fmt.Sprintf("Tagihan iklan %s telah berstatus %s.", adOrder.OrderNumber, strings.ToUpper(terminalAdSt)),
			"data":          adOrder,
			"order":         adOrder,
		})
	}
	isAulaaAdOrder := strings.EqualFold(strings.TrimSpace(adOrder.PaymentMode), "gateway_aulaa") ||
		strings.EqualFold(strings.TrimSpace(adOrder.GatewayProvider), "aulaa")
	if !isAulaaAdOrder {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"code":    "MANUAL_ORDER_NO_GATEWAY_SYNC",
			"message": "Pesanan iklan ini menggunakan verifikasi manual Tim Finance, bukan sinkronisasi otomatis gateway.",
			"data":    adOrder,
			"order":   adOrder,
		})
	}

	aulaaCfg := services.GetAulaaConfig(h.db)
	if strings.TrimSpace(adOrder.GatewayReference) == "" {
		policy := services.LoadPlatformPaymentPolicy(h.db)
		uninitMsg, manualAvail := services.FormatGatewayIssueGuidance(policy, "uninitialized", false)
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{
			"success":                   false,
			"code":                      "GATEWAY_SESSION_UNINITIALIZED",
			"manual_fallback_available": manualAvail,
			"message":                   uninitMsg,
			"data":                      adOrder,
			"order":                     adOrder,
		})
	}
	if !services.IsAulaaConfigured(aulaaCfg) {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"code":    "GATEWAY_NOT_CONFIGURED",
			"message": "Kredensial koneksi Gateway Aulaa belum aktif pada sistem.",
			"data":    adOrder,
			"order":   adOrder,
		})
	}

	statusResp, err := services.CheckAulaaPaymentStatus(aulaaCfg, adOrder.GatewayReference)
	if err != nil {
		log.Warn().Err(err).Str("order_number", adOrder.OrderNumber).Msg("ad_payment_sync: gagal memeriksa status ke Aulaa")
		return c.Status(fiber.StatusBadGateway).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memeriksa status pembayaran sewa iklan ke gateway Aulaa.",
		})
	}

	remoteStatus := normalizeAulaaStatus(statusResp.Status)
	if remoteStatus == "paid" {
		if isGatewayAmountUnderpaid(statusResp.Amount, adOrder.FinalAmount) {
			services.NotifyTelegramSystemError("ad_sync_underpayment", fmt.Sprintf("AdOrder %s ditolak: nominal %.0f < tagihan %s", adOrder.OrderNumber, statusResp.Amount, adOrder.FinalAmount.FormatDecimal()))
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Nominal pembayaran yang tercatat pada gateway kurang dari tagihan iklan.",
			})
		}

		var campaignName string
		err := h.db.Transaction(func(tx *gorm.DB) error {
			var locked models.AdOrder
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&locked, adOrder.ID).Error; err != nil {
				return err
			}
			if locked.PaymentStatus == "paid" {
				adOrder = locked
				return nil
			}
			if isTerminalNonPayableStatus(locked.PaymentStatus) {
				return errOrderTerminalNonPayable
			}
			now := services.ParseAulaaPaidAt(statusResp.PaidAt, time.Now().UTC())
			locked.PaymentStatus = "paid"
			locked.PaidAt = &now
			if statusResp.PaymentMethod != "" {
				locked.PaymentMethod = strings.ToLower(strings.TrimSpace(statusResp.PaymentMethod))
			}
			rawB, _ := json.Marshal(statusResp)
			locked.GatewayRawResponse = datatypes.JSON(rawB)
			if err := tx.Save(&locked).Error; err != nil {
				return err
			}
			days := locked.DurationDays
			if days < 1 {
				days = 1
			}
			var camp models.AdCampaign
			if err := tx.First(&camp, locked.CampaignID).Error; err == nil {
				campaignName = camp.CampaignName
			}
			if err := tx.Model(&models.AdCampaign{}).Where("id = ?", locked.CampaignID).Updates(map[string]interface{}{
				"status":      "active",
				"approved_at": now,
				"start_at":    now,
				"end_at":      now.AddDate(0, 0, days),
				"updated_at":  now,
			}).Error; err != nil {
				return err
			}
			adOrder = locked
			return nil
		})
		if err != nil {
			if errors.Is(err, errOrderTerminalNonPayable) {
				return c.Status(fiber.StatusConflict).JSON(fiber.Map{
					"success": false,
					"message": "Pesanan sewa iklan sudah berstatus terminal dan tidak dapat diaktifkan kembali.",
				})
			}
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal menyimpan status pelunasan sewa iklan.",
			})
		}
		if campaignName == "" {
			campaignName = fmt.Sprintf("Campaign #%d", adOrder.CampaignID)
		}
		services.DispatchAdOrderActivated(h.db, &adOrder, campaignName)
		if isPlatformStaff {
			if staffUser, ok := c.Locals("user").(*models.User); ok && staffUser != nil {
				sID := adOrder.StoreID
				uID := staffUser.ID
				oID := uint(adOrder.ID)
				services.RecordActivity(services.RecordActivityParams{
					DB:          h.db,
					StoreID:     &sID,
					UserID:      &uID,
					ActorRole:   string(staffUser.PlatformRole),
					ActorName:   staffUser.Name,
					ActorEmail:  staffUser.Email,
					Action:      "ad.order_sync_paid",
					Category:    "billing",
					EntityType:  "ad_order",
					EntityID:    &oID,
					EntityTitle: adOrder.OrderNumber,
					Description: fmt.Sprintf("Sinkronisasi Aulaa mengaktifkan kampanye iklan %s.", adOrder.OrderNumber),
					IPAddress:   c.IP(),
					UserAgent:   c.Get("User-Agent"),
				})
			}
		}
		return c.JSON(fiber.Map{
			"success": true,
			"message": "Pembayaran sewa iklan berhasil diverifikasi dari Aulaa.co dan kampanye telah aktif.",
			"order":   adOrder,
		})
	}

	if (remoteStatus == "refunded" || isAulaaFailureStatus(remoteStatus)) && adOrder.PaymentStatus == "pending" {
		transitioned := false
		var campName string
		_ = h.db.Transaction(func(tx *gorm.DB) error {
			var locked models.AdOrder
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&locked, adOrder.ID).Error; err != nil {
				return err
			}
			if locked.PaymentStatus != "pending" {
				adOrder = locked
				return nil
			}
			now := time.Now().UTC()
			rawB, _ := json.Marshal(statusResp)
			locked.PaymentStatus = remoteStatus
			locked.GatewayRawResponse = datatypes.JSON(rawB)
			if err := tx.Save(&locked).Error; err != nil {
				return err
			}
			var camp models.AdCampaign
			if err := tx.Select("campaign_name").First(&camp, locked.CampaignID).Error; err == nil {
				campName = camp.CampaignName
			}
			_ = tx.Model(&models.AdCampaign{}).Where("id = ?", locked.CampaignID).Updates(map[string]interface{}{
				"status":     "cancelled",
				"updated_at": now,
			}).Error
			adOrder = locked
			transitioned = true
			return nil
		})
		if transitioned && (remoteStatus == "expired" || remoteStatus == "failed") {
			services.DispatchAdOrderExpiredOrFailed(h.db, &adOrder, campName, remoteStatus)
		}
	}

	return c.JSON(fiber.Map{
		"success":       true,
		"sync_action":   "checked_" + remoteStatus,
		"remote_status": remoteStatus,
		"message":       fmt.Sprintf("Status tagihan iklan saat ini: %s", strings.ToUpper(remoteStatus)),
		"data":          adOrder,
		"order":         adOrder,
	})
}

// GetPublicAulaaMethods returns active Aulaa payment channels filtered by Catavor's admin toggles
// without ever exposing Aulaa API credentials.
func (h *PaymentHandler) GetPublicAulaaMethods(c *fiber.Ctx) error {
	enabledCats := map[string]bool{
		"qris":    true,
		"va":      true,
		"ewallet": true,
		"cc":      false,
	}
	if h.db != nil {
		var settings []models.Setting
		_ = h.db.Where("key IN ?", []string{
			"payment_aulaa_channel_qris",
			"payment_aulaa_channel_va",
			"payment_aulaa_channel_ewallet",
			"payment_aulaa_channel_cc",
		}).Find(&settings).Error
		for _, s := range settings {
			val := strings.TrimSpace(s.Value)
			switch s.Key {
			case "payment_aulaa_channel_qris":
				enabledCats["qris"] = val != "0"
			case "payment_aulaa_channel_va":
				enabledCats["va"] = val != "0"
			case "payment_aulaa_channel_ewallet":
				enabledCats["ewallet"] = val != "0"
			case "payment_aulaa_channel_cc":
				enabledCats["cc"] = val == "1"
			}
		}
	}

	cfg := services.GetAulaaConfig(h.db)
	gatewayConfigured := services.IsAulaaConfigured(cfg)
	gatewayReachable := false
	gatewayStatus := "unconfigured"
	var liveMethods []services.AulaaPaymentMethodItem
	source := "settings_fallback"
	if gatewayConfigured {
		if fetched, err := services.GetCachedAulaaPaymentMethods(cfg); err == nil {
			source = "aulaa_live"
			gatewayReachable = true
			gatewayStatus = "ready"
			for _, m := range fetched {
				cat := m.Category
				if cat == "" {
					cat = services.ResolveAulaaChannelCategory(m.Code, m.Type)
				}
				if cat == "" || enabledCats[cat] {
					m.Category = cat
					liveMethods = append(liveMethods, m)
				}
			}
		} else {
			gatewayStatus = "unreachable"
		}
	}

	return c.JSON(fiber.Map{
		"success":            true,
		"source":             source,
		"gateway_configured": gatewayConfigured,
		"gateway_reachable":  gatewayReachable,
		"gateway_ready":      gatewayConfigured && gatewayReachable,
		"gateway_status":     gatewayStatus,
		"enabled_categories": enabledCats,
		"methods":            liveMethods,
	})
}

// TestAulaaConnection allows platform administrators to test their Aulaa API credentials and fetch active payment channels.
// SECURITY (N-42): validates BaseURL against SSRF and prevents stored API key exfiltration to untrusted custom hosts.
func (h *PaymentHandler) TestAulaaConnection(c *fiber.Ctx) error {
	var req struct {
		APIKey  string `json:"api_key"`
		BaseURL string `json:"base_url"`
	}
	_ = c.BodyParser(&req)

	cfg := services.GetAulaaConfig(h.db)
	savedBaseURL := cfg.BaseURL

	reqAPIKey := strings.TrimSpace(req.APIKey)
	if reqAPIKey != "" && !strings.Contains(reqAPIKey, "****") {
		cfg.APIKey = reqAPIKey
	}

	if strings.TrimSpace(req.BaseURL) != "" {
		validURL, err := services.ValidateAulaaBaseURL(req.BaseURL)
		if err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": err.Error(),
			})
		}
		// SECURITY (N-42): Do not transmit the saved database APIKey to a different custom BaseURL
		// unless the administrator explicitly supplies the APIKey in the test request.
		if !strings.EqualFold(validURL, savedBaseURL) && (reqAPIKey == "" || strings.Contains(reqAPIKey, "****")) {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Untuk menguji Base URL baru, masukkan kembali API Key Aulaa secara eksplisit demi keamanan kredensial.",
			})
		}
		cfg.BaseURL = validURL
	}

	if cfg.APIKey == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "API Key Aulaa belum diisi. Masukkan API Key sebelum melakukan uji koneksi.",
		})
	}

	methods, err := services.GetAulaaPaymentMethods(cfg)
	if err != nil {
		log.Warn().Err(err).Str("base_url", cfg.BaseURL).Msg("Uji koneksi Aulaa gagal")
		return c.Status(fiber.StatusBadGateway).JSON(fiber.Map{
			"success": false,
			"message": "Gagal terhubung ke Aulaa API. Periksa kembali Base URL dan validitas API Key Anda.",
		})
	}
	services.InvalidateAulaaMethodsCache()

	if staffUser, ok := c.Locals("user").(*models.User); ok && staffUser != nil {
		uID := staffUser.ID
		services.RecordActivity(services.RecordActivityParams{
			DB:          h.db,
			UserID:      &uID,
			ActorRole:   string(staffUser.PlatformRole),
			ActorName:   staffUser.Name,
			ActorEmail:  staffUser.Email,
			Action:      "system.aulaa_test_connection",
			Category:    "settings",
			EntityType:  "payment_gateway",
			EntityTitle: "Aulaa.co",
			Description: fmt.Sprintf("Uji koneksi gateway Aulaa.co berhasil (%d metode pembayaran aktif).", len(methods)),
			IPAddress:   c.IP(),
			UserAgent:   c.Get("User-Agent"),
		})
	}

	return c.JSON(fiber.Map{
		"success":  true,
		"message":  "Koneksi ke Gateway Aulaa.co berhasil diverifikasi!",
		"base_url": cfg.BaseURL,
		"methods":  methods,
	})
}
