package services

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"html"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/storage"
	"gorm.io/gorm/clause"

	"github.com/rs/zerolog/log"
	"gorm.io/gorm"
)

// inMemoryActivityCache prevents excessive database writes on high-traffic public catalog views.
var (
	activityCacheMutex sync.RWMutex
	activityCache      = make(map[uint]time.Time)
)

// StartDormancyWorker initializes and runs the background inactivity lifecycle engine.
func StartDormancyWorker(ctx context.Context, db *gorm.DB, strg storage.StorageService, interval time.Duration) {
	if interval <= 0 {
		interval = 1 * time.Hour
	}

	SafeGo("dormancy_worker", func() {
		log.Info().Dur("interval", interval).Msg("Dormancy & Account Inactivity Lifecycle Worker started")
		ticker := time.NewTicker(interval)
		defer ticker.Stop()

		runCycles := func() {
			_ = GuardCycle("dormancy_worker", func() error {
				_, err := RunDormancyCycle(db, strg)
				return err
			})
			_ = GuardCycle("moderation_escalator", func() error {
				return RunModerationEscalationCycleErr(db, strg)
			})
		}

		// Run an initial scan on startup after 10 seconds
		select {
		case <-time.After(10 * time.Second):
		case <-ctx.Done():
			log.Info().Msg("Dormancy Lifecycle Worker stopped gracefully")
			return
		}
		runCycles()

		for {
			select {
			case <-ticker.C:
				runCycles()
			case <-ctx.Done():
				log.Info().Msg("Dormancy Lifecycle Worker stopped gracefully")
				return
			}
		}
	})
}

// TouchStoreActivity safely updates last_activity_at ONLY for stores currently in 'active' status.
// CRITICAL RULE: If a store has entered 'warning_1', 'warning_2', or 'suspended', passive/background actions
// MUST NEVER update or reset dormancy status. The merchant MUST explicitly click the 1-click button in their
// dashboard or 1-click magic link in email to extend their activity.
func TouchStoreActivity(db *gorm.DB, storeID uint) {
	if db == nil || storeID == 0 {
		return
	}

	now := time.Now().UTC()

	activityCacheMutex.RLock()
	lastTouch, exists := activityCache[storeID]
	activityCacheMutex.RUnlock()

	// Throttle: If touched within last 30 minutes, skip database write
	if exists && now.Sub(lastTouch) < 30*time.Minute {
		return
	}

	activityCacheMutex.Lock()
	activityCache[storeID] = now
	activityCacheMutex.Unlock()

	// ONLY update last_activity_at if dormancy_status is 'active' (or uninitialized).
	// If the store has entered warning_1, warning_2, or suspended, this query matches 0 rows,
	// preserving the warning countdown without resetting!
	SafeGo("touch_store_activity", func() {
		if err := db.Model(&models.Store{}).
			Where("id = ? AND (dormancy_status = 'active' OR dormancy_status = '' OR dormancy_status IS NULL)", storeID).
			Update("last_activity_at", now).Error; err != nil {
			log.Warn().Err(err).Uint("store_id", storeID).Msg("Dormancy: failed to touch store activity timestamp")
		}
	})
}

// canSelfReactivateDormancy enforces strict separation between dormancy soft-suspension
// (eligible for self-service renewal) and compliance/moderation sanctions (blocked).
func canSelfReactivateDormancy(store *models.Store) bool {
	if store == nil {
		return false
	}
	if store.DormancyStatus == "banned" || store.DormancyStatus == "purged" || store.IsBlacklisted {
		return false
	}
	if store.SuspensionReason == "moderation_violation" {
		return false
	}
	// If store was manually flagged is_suspended without entering dormancy suspension stage,
	// fail-closed to prevent bypassing compliance locks.
	if store.IsSuspended && store.DormancyStatus != "suspended" && store.SuspensionReason != "dormancy" {
		return false
	}
	return true
}

// ValidateReactivationToken verifies a magic reactivation link without mutating store state,
// protecting 1-time tokens from automated email scanner / SafeLinks GET pre-fetches.
func ValidateReactivationToken(db *gorm.DB, token string) (*models.Store, error) {
	if db == nil || strings.TrimSpace(token) == "" {
		return nil, fmt.Errorf("token tidak valid")
	}

	var store models.Store
	err := db.Preload("User").Where("reactivation_token = ?", strings.TrimSpace(token)).First(&store).Error
	if err != nil {
		return nil, fmt.Errorf("token reaktivasi tidak ditemukan atau sudah kedaluwarsa")
	}

	if !canSelfReactivateDormancy(&store) {
		return nil, fmt.Errorf("toko ini telah ditangguhkan atau dibekukan oleh tim kepatuhan dan tidak dapat diaktifkan kembali secara mandiri")
	}

	return &store, nil
}

func applyStoreReactivation(db *gorm.DB, store *models.Store, clearDormancyTickets bool) (*models.Store, error) {
	now := time.Now().UTC()
	store.LastActivityAt = now
	store.DormancyStatus = "active"
	store.IsSuspended = false
	store.SuspensionReason = "none"
	store.DormancyWarning1SentAt = nil
	store.DormancyWarning2SentAt = nil
	store.DormancySuspendedAt = nil
	store.ReactivationToken = ""

	if err := db.Save(store).Error; err != nil {
		return nil, fmt.Errorf("gagal memperpanjang masa aktif toko: %w", err)
	}

	// Clean up dormancy warning notifications for this store (isolated from moderation notices)
	_ = db.Where("target_type = 'single_store' AND target_id = ? AND id LIKE 'dormancy_%'", store.ID).
		Delete(&models.Notification{}).Error

	// Only resolve tickets explicitly tied to dormancy/inactivity recovery; never close moderation appeals.
	if clearDormancyTickets {
		_ = db.Model(&models.SupportTicket{}).
			Where("store_id = ? AND status IN ('open', 'in_progress', 'waiting_user', 'waiting_agent') AND (LOWER(subject) LIKE '%dormancy%' OR LOWER(subject) LIKE '%inaktivitas%' OR LOWER(subject) LIKE '%masa aktif%')", store.ID).
			Updates(map[string]interface{}{
				"status":      "resolved",
				"resolved_at": now,
			}).Error
	}

	activityCacheMutex.Lock()
	delete(activityCache, store.ID)
	activityCacheMutex.Unlock()

	if database.IsRedisAvailable() && database.RedisClient != nil && store.Slug != "" {
		_ = database.RedisClient.Del(context.Background(), fmt.Sprintf("catavor:store:%s:profile", strings.ToLower(store.Slug))).Err()
	}
	if store.CustomDomain != nil && strings.TrimSpace(*store.CustomDomain) != "" {
		database.InvalidateCustomDomainCache(context.Background(), *store.CustomDomain)
	}

	go GetNotificationHub().BroadcastStoreEvent("store_status_updated", map[string]interface{}{
		"store_id":          store.ID,
		"slug":              store.Slug,
		"is_suspended":      false,
		"dormancy_status":   "active",
		"suspension_reason": "none",
		"message":           "Masa aktif katalog toko Anda berhasil diperpanjang.",
	}, store.ID)

	return store, nil
}

// ReactivateStoreByToken restores a store using a 1-click magic link token from email.
func ReactivateStoreByToken(db *gorm.DB, token string) (*models.Store, error) {
	store, err := ValidateReactivationToken(db, token)
	if err != nil {
		return nil, err
	}

	updated, err := applyStoreReactivation(db, store, true)
	if err != nil {
		return nil, err
	}

	log.Info().Uint("store_id", updated.ID).Str("slug", updated.Slug).Msg("Store successfully reactivated via 1-click magic token")
	return updated, nil
}

// ReactivateStoreByID restores a store by store ID directly from merchant dashboard.
func ReactivateStoreByID(db *gorm.DB, storeID uint) (*models.Store, error) {
	if db == nil || storeID == 0 {
		return nil, fmt.Errorf("store_id tidak valid")
	}

	var store models.Store
	err := db.Preload("User").Where("id = ?", storeID).First(&store).Error
	if err != nil {
		return nil, fmt.Errorf("toko tidak ditemukan")
	}

	if !canSelfReactivateDormancy(&store) {
		return nil, fmt.Errorf("toko ini telah ditangguhkan atau dibekukan oleh tim kepatuhan dan tidak dapat diaktifkan kembali secara mandiri")
	}

	return applyStoreReactivation(db, &store, true)
}

// RunDormancyCycle evaluates all stores against the multi-stage dormancy lifecycle matrix.
func RunDormancyCycle(db *gorm.DB, strg storage.StorageService) (int64, error) {
	if db == nil {
		return 0, fmt.Errorf("database unavailable")
	}

	now := time.Now().UTC()
	baseURL := getAppBaseURL()

	var cycleErr error

	// -------------------------------------------------------------
	// STAGE 1: Warning 1 (30 Days Inactive -> Sisa 15 Hari Sebelum Freeze)
	// -------------------------------------------------------------
	day30Threshold := now.AddDate(0, 0, -30)
	var stage1Stores []models.Store
	err := db.Preload("User").
		Where("plan = 'free' AND is_exempt_from_dormancy = false AND dormancy_status = 'active' AND last_activity_at <= ?", day30Threshold).
		Find(&stage1Stores).Error
	if err != nil {
		cycleErr = errors.Join(cycleErr, err)
	}

	w1Processed := 0
	if err == nil && len(stage1Stores) > 0 {
		for _, store := range stage1Stores {
			token := generateSecureToken()
			if token == "" {
				cycleErr = errors.Join(cycleErr, fmt.Errorf("dormancy W1: failed to generate secure token for store %d", store.ID))
				continue
			}
			sentAt := now

			if updErr := db.Model(&store).Updates(map[string]interface{}{
				"dormancy_status":           "warning_1",
				"dormancy_warning1_sent_at": sentAt,
				"reactivation_token":        token,
			}).Error; updErr != nil {
				log.Error().Err(updErr).Uint("store_id", store.ID).Msg("Dormancy W1 state update failed")
				cycleErr = errors.Join(cycleErr, updErr)
				continue
			}
			w1Processed++

			reactivateURL := fmt.Sprintf("%s/api/public/stores/reactivate?token=%s", baseURL, token)

			// 1. In-App Notification
			createInAppDormancyNotification(db, store.ID,
				"Pemberitahuan Inaktivitas Katalog",
				fmt.Sprintf("Katalog '%s' terdeteksi tidak aktif selama 30 hari. Perpanjang masa aktif gratis dalam 15 hari ke depan agar katalog tetap online.", store.StoreTitle),
				"warning",
			)

			// 2. Automated Email
			if store.User != nil && store.User.Email != "" {
				sendDormancyEmail(
					store.ID, store.User.Email,
					store.StoreTitle,
					"[Catavor Pengingat] Katalog Anda Terdeteksi Tidak Aktif",
					1,
					15,
					reactivateURL,
				)
			}
			log.Info().Uint("store_id", store.ID).Str("slug", store.Slug).Msg("Dispatched Inactivity Warning 1 (Day 30)")
		}
	}

	// -------------------------------------------------------------
	// STAGE 2: Warning 2 Urgent Countdown (38 Days Inactive -> Sisa 7 Hari)
	// -------------------------------------------------------------
	day38Threshold := now.AddDate(0, 0, -38)
	var stage2Stores []models.Store
	err = db.Preload("User").
		Where("plan = 'free' AND is_exempt_from_dormancy = false AND dormancy_status = 'warning_1' AND last_activity_at <= ? AND dormancy_warning2_sent_at IS NULL", day38Threshold).
		Find(&stage2Stores).Error
	if err != nil {
		cycleErr = errors.Join(cycleErr, err)
	}

	w2Processed := 0
	if err == nil && len(stage2Stores) > 0 {
		for _, store := range stage2Stores {
			token := store.ReactivationToken
			if token == "" {
				token = generateSecureToken()
			}
			if token == "" {
				cycleErr = errors.Join(cycleErr, fmt.Errorf("dormancy W2: failed to generate secure token for store %d", store.ID))
				continue
			}
			sentAt := now

			if updErr := db.Model(&store).Updates(map[string]interface{}{
				"dormancy_status":           "warning_2",
				"dormancy_warning2_sent_at": sentAt,
				"reactivation_token":        token,
			}).Error; updErr != nil {
				log.Error().Err(updErr).Uint("store_id", store.ID).Msg("Dormancy W2 state update failed")
				cycleErr = errors.Join(cycleErr, updErr)
				continue
			}
			w2Processed++

			reactivateURL := fmt.Sprintf("%s/api/public/stores/reactivate?token=%s", baseURL, token)

			createInAppDormancyNotification(db, store.ID,
				"7 Hari Tersisa: Katalog Akan Dinonaktifkan Sementara",
				fmt.Sprintf("Katalog '%s' akan dinonaktifkan dalam 7 hari karena tidak ada aktivitas. Klik tombol untuk memperpanjang masa aktif gratis.", store.StoreTitle),
				"warning",
			)

			if store.User != nil && store.User.Email != "" {
				sendDormancyEmail(
					store.ID, store.User.Email,
					store.StoreTitle,
					"[Catavor Pengingat] 7 Hari Tersisa: Pertahankan Katalog & Data Anda",
					2,
					7,
					reactivateURL,
				)
			}
			log.Info().Uint("store_id", store.ID).Str("slug", store.Slug).Msg("Dispatched Urgent Inactivity Warning 2 (Day 38)")
		}
	}

	// -------------------------------------------------------------
	// STAGE 3: Soft Suspension (45 Days Inactive -> Freeze Catalog)
	// -------------------------------------------------------------
	day45Threshold := now.AddDate(0, 0, -45)
	var stage3Stores []models.Store
	err = db.Preload("User").
		Where("plan = 'free' AND is_exempt_from_dormancy = false AND dormancy_status IN ('active', 'warning_1', 'warning_2') AND last_activity_at <= ?", day45Threshold).
		Find(&stage3Stores).Error
	if err != nil {
		cycleErr = errors.Join(cycleErr, err)
	}

	suspendProcessed := 0
	if err == nil && len(stage3Stores) > 0 {
		for _, store := range stage3Stores {
			token := store.ReactivationToken
			if token == "" {
				token = generateSecureToken()
			}
			if token == "" {
				cycleErr = errors.Join(cycleErr, fmt.Errorf("dormancy Suspend: failed to generate secure token for store %d", store.ID))
				continue
			}
			suspendedAt := now

			if updErr := db.Model(&store).Updates(map[string]interface{}{
				"dormancy_status":       "suspended",
				"is_suspended":          true,
				"suspension_reason":     "dormancy",
				"dormancy_suspended_at": suspendedAt,
				"reactivation_token":    token,
			}).Error; updErr != nil {
				log.Error().Err(updErr).Uint("store_id", store.ID).Msg("Dormancy Stage 3 suspend update failed")
				cycleErr = errors.Join(cycleErr, updErr)
				continue
			}
			suspendProcessed++

			ctx := context.Background()
			database.InvalidateStoreProfileCache(ctx, store.Slug)
			database.InvalidateStoreProductsCache(ctx, store.ID)
			database.InvalidateFeaturedStoresCache(ctx)
			if store.CustomDomain != nil && strings.TrimSpace(*store.CustomDomain) != "" {
				database.InvalidateCustomDomainCache(ctx, *store.CustomDomain)
			}

			reactivateURL := fmt.Sprintf("%s/api/public/stores/reactivate?token=%s", baseURL, token)

			createInAppDormancyNotification(db, store.ID,
				"Katalog Dinonaktifkan Sementara",
				fmt.Sprintf("Katalog '%s' telah dinonaktifkan sementara. Data dan foto produk Anda masih tersimpan aman selama 15 hari. Klik untuk mengaktifkan kembali.", store.StoreTitle),
				"warning",
			)

			if store.User != nil && store.User.Email != "" {
				sendDormancyEmail(
					store.ID, store.User.Email,
					store.StoreTitle,
					"[Catavor Kepatuhan] Katalog Anda Dinonaktifkan Sementara (Masa Tenggang 15 Hari)",
					3,
					15,
					reactivateURL,
				)
			}
			log.Warn().Uint("store_id", store.ID).Str("slug", store.Slug).Msg("Store soft suspended due to 45-day inactivity")
			NotifyTelegramModerationDecision(fmt.Sprintf("DORM-%d", store.ID), store.StoreTitle, store.Slug, "catalog", "", "catalog_suspended", "Inaktivitas 45 hari (Dormansi)", "Dormancy Bot")

			// Broadcast real-time store lifecycle event to connected clients
			go GetNotificationHub().BroadcastStoreEvent("store_status_updated", map[string]interface{}{
				"store_id":          store.ID,
				"slug":              store.Slug,
				"is_suspended":      true,
				"dormancy_status":   "suspended",
				"suspension_reason": "dormancy",
				"message":           fmt.Sprintf("Katalog '%s' telah dinonaktifkan sementara karena inaktivitas.", store.StoreTitle),
			}, store.ID)
		}
	}

	// -------------------------------------------------------------
	// STAGE 4: Hard Purge & Resource Reclamation (60 Days Inactive)
	// -------------------------------------------------------------
	day60Threshold := now.AddDate(0, 0, -60)
	var stage4Stores []models.Store
	const purgeEligible = "plan = 'free' AND is_exempt_from_dormancy = false AND dormancy_status = 'suspended' AND COALESCE(suspension_reason,'') IN ('dormancy','none','') AND last_activity_at <= ?"
	err = db.Where(purgeEligible, day60Threshold).Find(&stage4Stores).Error
	purged := 0
	if err != nil {
		cycleErr = errors.Join(cycleErr, err)
	}
	for _, candidate := range stage4Stores {
		var store models.Store
		err := db.Transaction(func(tx *gorm.DB) error {
			// Reactivation, simultaneous workers and ownership edits must resolve against
			// the current row before any catalog or storage cleanup is authorized.
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Preload("User").Where("id = ?", candidate.ID).Where(purgeEligible, day60Threshold).First(&store).Error; err != nil {
				return err
			}
			return DeleteStoreRecords(tx, store.ID)
		})
		if errors.Is(err, gorm.ErrRecordNotFound) {
			continue
		}
		if err != nil {
			log.Error().Err(err).Uint("store_id", candidate.ID).Msg("Dormant catalog deletion rolled back")
			cycleErr = errors.Join(cycleErr, err)
			continue
		}
		purged++
		err = RemoveStoreMedia(context.Background(), db, strg, config.AppConfig, store.ID)
		status, fault := "success", ""
		if err != nil {
			status = "error"
			fault = err.Error()
			cycleErr = errors.Join(cycleErr, err)
			log.Error().Err(err).Uint("store_id", store.ID).Msg("Dormant catalog media cleanup incomplete")
		}
		activityCacheMutex.Lock()
		delete(activityCache, store.ID)
		activityCacheMutex.Unlock()
		ctx := context.Background()
		database.InvalidateStoreQuotaCache(ctx, store.ID)
		database.InvalidateStoreProfileCache(ctx, store.Slug)
		database.InvalidateStoreProductsCache(ctx, store.ID)
		database.InvalidateFeaturedStoresCache(ctx)
		if store.CustomDomain != nil && strings.TrimSpace(*store.CustomDomain) != "" {
			database.InvalidateCustomDomainCache(ctx, *store.CustomDomain)
		}
		if store.User != nil && store.User.Email != "" {
			sendDormancyEmail(store.ID, store.User.Email, store.StoreTitle, "[Catavor Kepatuhan] Pemberitahuan Penghapusan Katalog "+store.StoreTitle, 4, 0, baseURL)
		}
		GetAutomationTracker().RecordLog(AutomationLogEntry{BotName: "dormancy_worker", BotTitle: "Dormansi toko Free", Target: store.StoreTitle, TargetID: store.ID, Action: "purged_records", Status: status, ErrorMessage: fault, Details: fmt.Sprintf("Katalog %s dihapus setelah 60 hari inaktif.", store.StoreTitle), Timestamp: now})
	}

	totalEvents := w1Processed + w2Processed + suspendProcessed + purged
	summary := fmt.Sprintf("Siklus selesai. Diproses: %d toko (W1: %d, W2: %d, Suspend: %d, Purge: %d).",
		totalEvents, w1Processed, w2Processed, suspendProcessed, purged)

	status, fault := "running", ""
	if cycleErr != nil {
		status, fault = "error", cycleErr.Error()
	}
	GetAutomationTracker().RecordWorkerHeartbeat(
		"dormancy_worker",
		status,
		summary,
		fault,
		int64(totalEvents),
		time.Now().UTC().Add(1*time.Hour),
	)
	return int64(totalEvents), cycleErr
}

// RunModerationEscalationCycle evaluates all stores suspended due to moderation violations.
// Standard Industry Pattern (Grace Period -> Auto Ban -> Safe Media Purge):
//  1. Grace Period Escalation (30 Days): If a store is suspended for 'moderation_violation' for > 30 days
//     and no active support ticket (appeal) exists, the bot automatically escalates the status to 'banned',
//     sets dormancy_banned_at = now, marks is_blacklisted = true, logs an enterprise ActivityLog,
//     records an AutomationTracker entry, and dispatches a permanent ban notification.
//  2. Safe Media Purge (90 Days Banned): For stores permanently banned > 90 days, physical media files
//     are purged from storage to conserve server resources, but the store and user database rows are
//     PERMANENTLY preserved as tombstone blacklist records to prevent re-registration (Sybil resistance).
func RunModerationEscalationCycle(db *gorm.DB, strg storage.StorageService) {
	_ = RunModerationEscalationCycleErr(db, strg)
}

// RunModerationEscalationCycleErr executes moderation auto-ban & 90-day media purge and returns any database errors encountered.
func RunModerationEscalationCycleErr(db *gorm.DB, strg storage.StorageService) error {
	if db == nil {
		return nil
	}
	now := time.Now().UTC()
	var cycleErrs []error

	// 1. Auto-Ban stores whose 30-day grace period expired without an active appeal
	graceCutoff := now.AddDate(0, 0, -30)
	var suspendedModerationStores []models.Store
	err := db.Preload("User").
		Where("dormancy_status = 'suspended' AND suspension_reason = 'moderation_violation' AND (dormancy_suspended_at IS NOT NULL AND dormancy_suspended_at <= ?)", graceCutoff).
		Find(&suspendedModerationStores).Error
	if err != nil {
		cycleErrs = append(cycleErrs, err)
	}

	if err == nil && len(suspendedModerationStores) > 0 {
		for _, store := range suspendedModerationStores {
			// Check if there is any active support ticket (appeal) for this user/store
			var activeAppealCount int64
			if err := db.Model(&models.SupportTicket{}).
				Where("store_id = ? AND status IN ('open', 'in_progress', 'waiting_agent', 'waiting_user')", store.ID).
				Count(&activeAppealCount).Error; err != nil {
				observeCycle("moderation_escalator", time.Hour, 0, err)
				cycleErrs = append(cycleErrs, err)
				continue
			}

			// If merchant has an open/in_progress appeal ticket under review, DO NOT auto-ban.
			if activeAppealCount > 0 {
				log.Info().
					Uint("store_id", store.ID).
					Str("store_title", store.StoreTitle).
					Int64("active_appeals", activeAppealCount).
					Msg("Moderation Escalator: Active appeal ticket detected, preserving suspended grace state.")
				continue
			}

			// Merchant took no action (ghosted/bodo amat) -> Escalate to PERMANENT BAN
			log.Warn().
				Uint("store_id", store.ID).
				Str("store_title", store.StoreTitle).
				Msg("Moderation Escalator: 30-day grace period expired without appeal. Auto-escalating to BANNED.")

			bannedAt := now
			db.Model(&models.Store{}).Where("id = ?", store.ID).Updates(map[string]interface{}{
				"dormancy_status":    "banned",
				"is_suspended":       true,
				"dormancy_banned_at": bannedAt,
				"is_blacklisted":     true,
			})

			// Load original moderation report BEFORE dispatching email/blacklist so case number & category stay 100% consistent (#15)
			var existingReport models.Report
			hasReport := false
			if err := db.Where("store_id = ? AND action_taken = 'catalog_suspended'", store.ID).Order("id desc").First(&existingReport).Error; err == nil {
				hasReport = true
			}

			reportNum := fmt.Sprintf("RPT-AUTO-%d", store.ID)
			reasonLabel := "Pelanggaran Pedoman Komunitas (Masa Tenggang Berakhir)"
			officialReason := "Masa tenggang banding (30 hari) telah kedaluwarsa tanpa adanya permohonan sanggahan dari pemilik toko."
			if hasReport {
				if existingReport.ReportNumber != "" {
					reportNum = existingReport.ReportNumber
				}
				if existingReport.ReasonLabel != "" {
					reasonLabel = existingReport.ReasonLabel
				}
				if strings.TrimSpace(existingReport.OfficialReason) != "" {
					officialReason = strings.TrimSpace(existingReport.OfficialReason)
				}
			}

			// Mark User as blacklisted ONLY if no other active stores remain (#2)
			var ownerEmail string
			if store.UserID > 0 {
				var u models.User
				if err := db.Select("id, email").Where("id = ?", store.UserID).First(&u).Error; err == nil {
					ownerEmail = u.Email
				}
				var remainingActiveCount int64
				_ = db.Model(&models.Store{}).
					Where("user_id = ? AND id != ? AND dormancy_status != 'banned' AND is_blacklisted = false", store.UserID, store.ID).
					Count(&remainingActiveCount).Error
				if remainingActiveCount == 0 {
					_ = db.Model(&models.User{}).Where("id = ?", store.UserID).Update("is_blacklisted", true).Error
					_ = RevokeAllSessionsForUser(db, store.UserID)
				}
			}

			// Register store slug into blacklisted_slugs table
			cleanSlug := strings.ToLower(strings.TrimSpace(store.Slug))
			if cleanSlug != "" {
				var count int64
				_ = db.Model(&models.BlacklistedSlug{}).Where("LOWER(slug) = ?", cleanSlug).Count(&count).Error
				if count == 0 {
					bannedRecord := models.BlacklistedSlug{
						Slug:         cleanSlug,
						StoreTitle:   store.StoreTitle,
						OwnerEmail:   ownerEmail,
						Reason:       reasonLabel,
						BannedBy:     "moderation_escalator_bot",
						ReportNumber: reportNum,
						BannedAt:     bannedAt,
						CreatedAt:    bannedAt,
					}
					_ = db.Create(&bannedRecord).Error
				}
			}

			if ownerEmail != "" {
				go SendSingleCatalogBannedEmail(ownerEmail, store.StoreTitle, cleanSlug, reportNum, reasonLabel, officialReason)
			}

			// Invalidate cache
			activityCacheMutex.Lock()
			delete(activityCache, store.ID)
			activityCacheMutex.Unlock()
			NotifyTelegramModerationDecision(reportNum, store.StoreTitle, store.Slug, "catalog", "", "catalog_banned", reasonLabel, "Bot Eskalasi Kepatuhan")
			ctx := context.Background()
			database.InvalidateStoreProfileCache(ctx, store.Slug)
			database.InvalidateStoreProductsCache(ctx, store.ID)
			database.InvalidateFeaturedStoresCache(ctx)
			if store.CustomDomain != nil && strings.TrimSpace(*store.CustomDomain) != "" {
				database.InvalidateCustomDomainCache(ctx, *store.CustomDomain)
			}

			// Sync existing moderation report for this store
			if hasReport {
				escalationNote := "[Eskalasi Sistem: Masa tenggang banding 30 hari telah berakhir tanpa sanggahan. Status dinaikkan menjadi Banned Permanen oleh Bot]."
				notes := existingReport.AdminNotes
				if notes != "" {
					notes = notes + " " + escalationNote
				} else {
					notes = escalationNote
				}
				db.Model(&models.Report{}).Where("id = ?", existingReport.ID).Updates(map[string]interface{}{
					"status":          "banned",
					"action_taken":    "catalog_banned",
					"admin_notes":     notes,
					"official_reason": officialReason,
					"reviewed_at":     &now,
				})
				database.InvalidateReportMetricsCache(ctx)
				existingReport.Status = "banned"
				existingReport.ActionTaken = "catalog_banned"
				existingReport.AdminNotes = notes
			}

			adminNotes := officialReason

			actionURL := fmt.Sprintf("/%s/admin/help?action=appeal&report=%s&target_type=%s&target_name=%s&item_type=%s&reason=%s&notes=%s",
				store.Slug,
				reportNum,
				url.QueryEscape("catalog"),
				url.QueryEscape(store.StoreTitle),
				url.QueryEscape("Profil Katalog"),
				url.QueryEscape(reasonLabel),
				url.QueryEscape(adminNotes),
			)

			wibLoc, _ := ResolveLocationByIANA("Asia/Jakarta")
			detailArticle := fmt.Sprintf(`### Penonaktifan Permanen Profil Katalog (Banned)
Dokumen Resmi Penegakan Standar Komunitas & Kepatuhan Platform Catavor.

---
### Rincian Kasus Kepatuhan:
• Nomor Berkas: **#%s**
• Tanggal Penegakan: **%s**
• Nama Profil Terdaftar: **%s**
• Entitas Terdampak: **Profil Katalog Lengkap**
• Kategori Pelanggaran: **%s**

### Catatan Tim Kepatuhan & Eskalasi Bot:
> "%s"

---
### Penjelasan Keputusan & Status Eskalasi:
Akses publik ke profil katalog **%s** telah ditangguhkan secara permanen oleh Sistem Otomatisasi Kepatuhan Catavor (*Bot: moderation_escalator*) karena masa tenggang banding (30 hari kerja) telah kedaluwarsa tanpa adanya permohonan sanggahan resmi.

---
### Hak Banding & Peninjauan Terakhir (Right to Appeal):
Meskipun status telah dinaikkan menjadi permanen, Anda tetap berhak mengajukan peninjauan terakhir kepada Dewan Pengawas Kepatuhan Platform jika memiliki bukti otentik baru yang sah.

Klik tombol **Ajukan Banding Kepatuhan** di bawah untuk langsung membuka formulir pengaduan resmi dengan draf tiket yang telah disiapkan secara otomatis.`,
				reportNum,
				now.In(wibLoc).Format("02 Jan 2006, 15:04 WIB"),
				store.StoreTitle,
				reasonLabel,
				adminNotes,
				store.StoreTitle,
			)

			// Create in-app Trust & Safety notice (Fully compatible with Incident Case Sheet)
			notifID := fmt.Sprintf("banned_mod_%d_%d", store.ID, now.Unix())
			notif := models.Notification{
				ID:            notifID,
				TargetType:    "single_store",
				TargetID:      store.ID,
				TargetName:    store.StoreTitle,
				Title:         "Eskalasi Sanksi: Katalog Ditangguhkan Secara Permanen",
				Message:       fmt.Sprintf("Masa tenggang banding (30 hari) untuk katalog '%s' telah berakhir (#%s). Status katalog kini telah dinaikkan menjadi Ditangguhkan Permanen.", store.StoreTitle, reportNum),
				Type:          "danger",
				Category:      "KEAMANAN",
				ActionEnabled: true,
				ActionType:    "detail",
				LinkSubTab:    "",
				ActionLabel:   "Ajukan Banding Kepatuhan →",
				ActionURL:     actionURL,
				DetailContent: detailArticle,
				CreatedAt:     now,
			}
			_ = db.Create(&notif).Error

			// Record in ActivityLog (Enterprise Audit Trail)
			desc := fmt.Sprintf("Sistem otomatis (bot: moderation_escalator) menaikkan status toko '%s' (#%d) menjadi Ditangguhkan Permanen (Banned) karena masa tenggang banding 30 hari telah berakhir tanpa respon.", store.StoreTitle, store.ID)
			activityLog := models.ActivityLog{
				StoreID:     &store.ID,
				UserID:      &store.UserID,
				ActorRole:   "system",
				ActorName:   "Bot Eskalasi Moderasi Catavor",
				ActorEmail:  "system-bot@catavor.com",
				Action:      "moderation.auto_banned",
				Category:    "moderation",
				EntityType:  "store",
				EntityID:    &store.ID,
				EntityTitle: store.StoreTitle,
				Description: desc,
				CreatedAt:   now,
			}
			_ = db.Create(&activityLog).Error

			go GetNotificationHub().BroadcastStoreEvent("store_status_updated", map[string]interface{}{
				"store_id":          store.ID,
				"slug":              store.Slug,
				"is_banned":         true,
				"dormancy_status":   "banned",
				"suspension_reason": "moderation_violation",
				"message":           fmt.Sprintf("Profil katalog '%s' telah dinonaktifkan secara permanen.", store.StoreTitle),
			}, store.ID)

			// Record in AutomationTracker
			observeCycle("moderation_escalator", 0, 1, nil)
			GetAutomationTracker().RecordLog(AutomationLogEntry{
				BotName:   "moderation_escalator",
				BotTitle:  "Engine Eskalasi Moderasi (Auto-Ban)",
				Target:    store.StoreTitle,
				TargetID:  store.ID,
				Action:    "auto_banned",
				Status:    "error",
				Details:   fmt.Sprintf("Toko '%s' dinaikkan statusnya menjadi Banned Permanen setelah 30 hari grace period tanpa permohonan banding.", store.StoreTitle),
				Timestamp: now,
			})
		}
	}

	// 2. Safe Media Purge for stores permanently banned for > 90 days
	// (Clean up media files to reclaim storage, but PERMANENTLY KEEP stores & users records)
	banned90Cutoff := now.AddDate(0, 0, -90)
	var longBannedStores []models.Store
	err = db.Where("dormancy_status = 'banned' AND dormancy_banned_at IS NOT NULL AND dormancy_banned_at <= ?", banned90Cutoff).
		Find(&longBannedStores).Error
	if err != nil {
		cycleErrs = append(cycleErrs, err)
	}

	if err == nil && len(longBannedStores) > 0 {
		ctx := context.Background()
		for _, store := range longBannedStores {
			// Guard active unresolved compliance reports before deleting potential evidence media
			var activeDisputes int64
			if dErr := db.Model(&models.Report{}).
				Where("store_id = ? AND status IN ('pending', 'investigating', 're_review')", store.ID).
				Count(&activeDisputes).Error; dErr == nil && activeDisputes > 0 {
				continue
			}

			var products []models.Product
			_ = db.Preload("Images").Where("store_id = ?", store.ID).Find(&products).Error

			var filesToDelete []string
			for _, prod := range products {
				if prod.ImageURL != "" {
					key := storeMediaKey(prod.ImageURL, store.ID)
					if key != "" {
						filesToDelete = append(filesToDelete, key)
					}
				}
				for _, pImg := range prod.Images {
					if pImg.ImageURL != "" {
						key := storeMediaKey(pImg.ImageURL, store.ID)
						if key != "" {
							filesToDelete = append(filesToDelete, key)
						}
					}
				}
			}

			if store.StoreLogoURL != "" {
				key := storeMediaKey(store.StoreLogoURL, store.ID)
				if key != "" {
					filesToDelete = append(filesToDelete, key)
				}
			}
			if store.StoreCoverURL != "" {
				key := storeMediaKey(store.StoreCoverURL, store.ID)
				if key != "" {
					filesToDelete = append(filesToDelete, key)
				}
			}
			if store.PromoBanner != "" {
				key := storeMediaKey(store.PromoBanner, store.ID)
				if key != "" {
					filesToDelete = append(filesToDelete, key)
				}
			}

			deletedFilesCount := len(filesToDelete)

			// ACID Atomic Database Transaction (AGENTS.md Rule 5 & Rule 10)
			// Clear image references in product records without deleting the tombstone/store records
			if deletedFilesCount > 0 {
				txErr := db.Transaction(func(tx *gorm.DB) error {
					if err := tx.Exec("DELETE FROM product_images WHERE product_id IN (SELECT id FROM products WHERE store_id = ?)", store.ID).Error; err != nil {
						return err
					}
					if err := tx.Exec("UPDATE products SET image_url = '' WHERE store_id = ?", store.ID).Error; err != nil {
						return err
					}
					return tx.Exec("UPDATE stores SET store_logo_url = '', store_cover_url = '', promo_banner = '' WHERE id = ?", store.ID).Error
				})

				if txErr != nil {
					log.Error().Err(txErr).Uint("store_id", store.ID).Msg("Failed to clear media references for banned store")
					cycleErrs = append(cycleErrs, txErr)
					continue
				}

				// Multi-Layer Rollback (AGENTS.md Rule 10): Delete physical files ONLY AFTER DB commit
				if strg != nil {
					for _, key := range filesToDelete {
						_ = strg.Delete(ctx, key)
					}
				}

				observeCycle("moderation_media_cleanup", 0, 1, nil)
				GetAutomationTracker().RecordLog(AutomationLogEntry{
					BotName:   "moderation_media_cleanup",
					BotTitle:  "Pembersihan Media Toko Banned",
					Target:    store.StoreTitle,
					TargetID:  store.ID,
					Action:    "purged_media_only",
					Status:    "warning",
					Details:   fmt.Sprintf("Dibersihkan %d berkas media dari toko banned '%s'. Status pemblokiran katalog tetap tercatat.", deletedFilesCount, store.StoreTitle),
					Timestamp: now,
				})
			}
		}
	}
	return errors.Join(cycleErrs...)
}

// GetDormancyMetrics aggregates high-level dormancy status counts for superadmin insights.
func GetDormancyMetrics(db *gorm.DB) map[string]interface{} {
	if db == nil {
		return map[string]interface{}{
			"active_free":    int64(0),
			"warning_1_free": int64(0),
			"warning_2_free": int64(0),
			"suspended_free": int64(0),
			"total_free":     int64(0),
			"active_stores":  int64(0),
			"dormant_stores": int64(0),
			"total_stores":   int64(0),
		}
	}

	var activeCount, warning1Count, warning2Count, suspendedCount int64
	var activeStoresCount, totalStoresCount int64
	db.Model(&models.Store{}).Where("plan = 'free' AND dormancy_status = 'active'").Count(&activeCount)
	db.Model(&models.Store{}).Where("plan = 'free' AND dormancy_status = 'warning_1'").Count(&warning1Count)
	db.Model(&models.Store{}).Where("plan = 'free' AND dormancy_status = 'warning_2'").Count(&warning2Count)
	db.Model(&models.Store{}).Where("plan = 'free' AND dormancy_status = 'suspended'").Count(&suspendedCount)
	db.Model(&models.Store{}).Where("dormancy_status NOT IN ('banned', 'suspended', 'purged') AND is_suspended = false AND is_blacklisted = false").Count(&activeStoresCount)
	db.Model(&models.Store{}).Where("dormancy_status != 'purged'").Count(&totalStoresCount)

	return map[string]interface{}{
		"active_free":    activeCount,
		"warning_1_free": warning1Count,
		"warning_2_free": warning2Count,
		"suspended_free": suspendedCount,
		"total_free":     activeCount + warning1Count + warning2Count + suspendedCount,
		"active_stores":  activeStoresCount,
		"dormant_stores": warning1Count + warning2Count + suspendedCount,
		"total_stores":   totalStoresCount,
	}
}

func createInAppDormancyNotification(db *gorm.DB, storeID uint, title, message, notifType string) {
	if db == nil {
		return
	}
	now := time.Now().UTC()
	exp := now.AddDate(0, 0, 30)

	notif := models.Notification{
		ID:          fmt.Sprintf("dormancy_%d_%d", storeID, now.Unix()),
		TargetType:  "single_store",
		TargetID:    storeID,
		Title:       title,
		Category:    "SISTEM",
		Message:     message,
		Type:        notifType,
		ActionType:  "detail",
		ActionLabel: "Perpanjang Masa Aktif",
		ExpiresAt:   &exp,
		CreatedAt:   now,
		UpdatedAt:   now,
	}
	_ = db.Create(&notif).Error
}

// generateSecureToken menghasilkan token acak 32 byte (64 karakter hex).
//
// SECURITY (N-42): error dari crypto/rand TIDAK boleh diabaikan. Jika rand.Read
// gagal, buffer tetap berisi nol sehingga fungsi akan mengembalikan token
// "000...0" yang dapat diprediksi dan identik untuk semua pemanggilan — token
// itu dipakai untuk link reaktivasi toko. Sekarang kegagalan mengembalikan ""
// (fail-closed) agar pemanggil membatalkan penerbitan link, bukan menerbitkan
// token lemah secara diam-diam.
func generateSecureToken() string {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		log.Error().Err(err).Msg("generateSecureToken: crypto/rand gagal")
		return ""
	}
	return hex.EncodeToString(b)
}

func extractStorageKeyFromURL(rawURL string) string {
	return ExtractStorageKey(rawURL)
}

func getAppBaseURL() string {
	envURL := os.Getenv("APP_BASE_URL")
	if envURL != "" {
		return strings.TrimRight(envURL, "/")
	}
	return "http://localhost:8000"
}

func sendDormancyEmail(storeID uint, toEmail, storeTitle, subject string, stage int, daysRemaining int, actionURL string) {
	toEmail = strings.TrimSpace(toEmail)
	if toEmail == "" {
		return
	}

	badgeText := "PERINGATAN INAKTIVITAS"
	badgeColor := "#d97706"
	title := "Perpanjangan Masa Aktif Katalog Toko"
	subtitle := "Pemberitahuan Siklus Hidup Katalog Catavor"
	ctaLabel := ""
	ctaURL := ""
	var bodyContent string

	switch stage {
	case 1:
		badgeText = "PERINGATAN INAKTIVITAS"
		badgeColor = "#d97706"
		title = "Perpanjangan Masa Aktif Katalog Toko"
		subtitle = fmt.Sprintf("Masa Tenggang Otomatis Tersisa %d Hari", daysRemaining)
		ctaLabel = "Perpanjang Masa Aktif Gratis (1-Klik) →"
		ctaURL = actionURL
		bodyContent = fmt.Sprintf(`
		<p style="margin: 0 0 14px 0;">Halo Pemilik Toko <strong>%s</strong>,</p>
		<p style="margin: 0 0 14px 0;">Sistem kami mendeteksi bahwa profil katalog toko Anda belum memiliki aktivitas atau kunjungan dalam <strong>30 hari terakhir</strong>.</p>
		<p style="margin: 0 0 14px 0;">Untuk menjaga performa server dan memastikan tautan katalog publik Anda tetap dapat diakses pelanggan, silakan klik tombol konfirmasi di bawah ini untuk memperpanjang masa aktif:</p>
		<p style="margin: 0 0 10px 0; font-size: 12.5px; color: #64748b;">Jika tidak ada aktivitas dalam <strong>%d hari ke depan</strong>, status katalog akan dialihkan ke mode penangguhan inaktivitas sementara.</p>
		`, html.EscapeString(storeTitle), daysRemaining)

	case 2:
		badgeText = "PERINGATAN TERAKHIR"
		badgeColor = "#ea580c"
		title = "Peringatan Terakhir Masa Aktif Katalog"
		subtitle = fmt.Sprintf("Katalog Akan Dinonaktifkan Dalam %d Hari", daysRemaining)
		ctaLabel = "Pertahankan Toko Saya Sekarang (1-Klik) →"
		ctaURL = actionURL
		bodyContent = fmt.Sprintf(`
		<p style="margin: 0 0 14px 0;">Halo Pemilik Toko <strong>%s</strong>,</p>
		<p style="margin: 0 0 14px 0;">Masa aktif katalog toko Anda akan segera berakhir dalam <strong>%d hari</strong> karena belum ada aktivitas pembaruan atau transaksi.</p>
		<p style="margin: 0 0 14px 0;">Setelah batas waktu terlewati, etalase publik dan tautan checkout WhatsApp akan dinonaktifkan sementara. Segera klik tombol di bawah untuk mempertahankan katalog dan data produk Anda:</p>
		`, html.EscapeString(storeTitle), daysRemaining)

	case 3:
		badgeText = "PENANGGUHAN INAKTIVITAS"
		badgeColor = "#dc2626"
		title = "Katalog Toko Dinonaktifkan Sementara"
		subtitle = fmt.Sprintf("Masa Tenggang Penyimpanan Data: Tersisa %d Hari", daysRemaining)
		ctaLabel = "Aktifkan Kembali Katalog Toko →"
		ctaURL = actionURL
		bodyContent = fmt.Sprintf(`
		<p style="margin: 0 0 14px 0;">Halo Pemilik Toko <strong>%s</strong>,</p>
		<p style="margin: 0 0 14px 0;">Katalog toko Anda saat ini telah <strong>dinonaktifkan sementara</strong> (mode istirahat) karena tidak ada aktivitas selama 45 hari.</p>
		
		%s
		`,
			html.EscapeString(storeTitle),
			buildEmailCalloutBox("success", "Data & Media Aman", fmt.Sprintf(
				"Seluruh data produk dan galeri foto Anda masih tersimpan aman selama masa tenggang <strong>%d hari ke depan</strong>. Anda dapat memulihkannya kapan saja melalui tautan di bawah.",
				daysRemaining,
			)),
		)

	case 4:
		badgeText = "PENGHAPUSAN DATA"
		badgeColor = "#475569"
		title = "Penghapusan Permanen Katalog Inaktif"
		subtitle = "Masa Tenggang 60 Hari Telah Berakhir"
		ctaLabel = "Buka Beranda Catavor"
		ctaURL = actionURL
		if strings.TrimSpace(ctaURL) == "" {
			ctaURL = getAppBaseURL()
		}
		bodyContent = fmt.Sprintf(`
		<p style="margin: 0 0 14px 0;">Halo Rekan <strong>%s</strong>,</p>
		<p style="margin: 0 0 14px 0;">Pemberitahuan resmi bahwa katalog toko ini telah <strong>dihapus</strong> karena telah melampaui batas inaktivitas maksimal 60 hari.</p>
		<p style="margin: 0 0 10px 0; font-size: 12.5px; color: #64748b;">Terima kasih telah menggunakan Catavor. Jika di masa mendatang Anda ingin kembali membuka katalog digital, Anda dapat membuat profil katalog baru kapan saja.</p>
		`, html.EscapeString(storeTitle))
	}

	htmlMessage := wrapEmailLayout(badgeText, badgeColor, title, subtitle, bodyContent, ctaLabel, ctaURL)

	senderName := "Catavor Pengingat"
	if stage >= 3 {
		senderName = "Catavor Trust & Safety"
	}
	_, _ = EnqueueEmail(toEmail, storeTitle, senderName, subject, htmlMessage, "dormancy_alert", fmt.Sprintf("store:%d", storeID))
}
