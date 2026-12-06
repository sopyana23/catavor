package services

import (
	"context"
	"fmt"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/storage"

	"github.com/rs/zerolog/log"
	"gorm.io/gorm"
)

// StartStorageSweeper runs a periodic background worker to audit storage and sweep abandoned orphaned uploads.
func StartStorageSweeper(ctx context.Context, db *gorm.DB, interval time.Duration) {
	startStorageSweeperWithDelay(ctx, db, 45*time.Second, interval, nil)
}

func startStorageSweeperWithDelay(ctx context.Context, db *gorm.DB, initialDelay, interval time.Duration, done chan<- struct{}) {
	if ctx == nil {
		ctx = context.Background()
	}
	if interval <= 0 {
		interval = 1 * time.Hour
	}
	if initialDelay < 0 {
		initialDelay = 0
	}

	SafeGo("worker:storage_sweeper", func() {
		if done != nil {
			defer close(done)
		}

		// Stagger startup to let server boot cleanly
		if initialDelay > 0 {
			timer := time.NewTimer(initialDelay)
			select {
			case <-timer.C:
			case <-ctx.Done():
				timer.Stop()
				return
			}
		}
		if ctx.Err() != nil {
			return
		}

		log.Info().Dur("interval", interval).Msg("Storage Sweeper background worker started")
		ticker := time.NewTicker(interval)
		defer ticker.Stop()

		runCycle := func() {
			_ = GuardCycle("storage_sweeper", func() error {
				_, err := RunStorageSweepErr(db)
				return err
			})
		}

		// Run sweep on initial staggered start
		runCycle()

		for {
			select {
			case <-ticker.C:
				runCycle()
			case <-ctx.Done():
				log.Info().Msg("Storage Sweeper background worker stopped gracefully")
				return
			}
		}
	})
}

// RunStorageSweep walks all active stores and recalculates live storage while pruning stale abandoned files (>2 hours).
func RunStorageSweep(db *gorm.DB) int {
	n, _ := RunStorageSweepErr(db)
	return n
}

// RunStorageSweepErr audits store storage quotas and orphan uploads, returning DB errors if listing fails.
func RunStorageSweepErr(db *gorm.DB) (int, error) {
	if db == nil {
		return 0, nil
	}

	retryDeletedStoreMedia(db)
	var stores []models.Store
	if err := db.Select("id, slug").Find(&stores).Error; err != nil {
		log.Warn().Err(err).Msg("Storage Sweeper: Failed to list stores for audit")
		return 0, err
	}

	var sweepStrg storage.StorageService
	if config.AppConfig != nil {
		if s, sErr := storage.NewStorageService(config.AppConfig); sErr == nil {
			sweepStrg = s
		}
	}

	totalAudited := 0
	for _, store := range stores {
		// SyncStoreStorageUsed prunes files older than 2-hour grace period if not linked to active products
		SyncStoreStorageUsed(db, store.ID, sweepStrg)
		database.InvalidateStoreQuotaCache(context.Background(), store.ID)
		totalAudited++
	}

	now := time.Now().UTC()
	summary := fmt.Sprintf("Audit kuota & pembersihan unggahan yatim piatu selesai: %d toko dipindai.", totalAudited)
	tracker := GetAutomationTracker()
	if tracker != nil {
		tracker.RecordWorkerHeartbeat(
			"storage_sweeper",
			"running",
			summary,
			"",
			int64(totalAudited),
			now.Add(1*time.Hour),
		)
	}

	if totalAudited > 0 {
		log.Info().Int("stores_audited", totalAudited).Msg("Storage Sweeper: Completed periodic storage audit & orphan cleanup")
	}
	return totalAudited, nil
}
