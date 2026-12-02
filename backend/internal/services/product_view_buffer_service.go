package services

import (
	"context"
	"sort"
	"time"

	"catavor-backend/internal/database"
	"catavor-backend/internal/models"

	"github.com/rs/zerolog/log"
	"gorm.io/gorm"
)

// FlushProductViewDeltas atomically drains buffered product view increments from Redis
// and persists them into PostgreSQL in a single transaction. Failed IDs are restored to Redis.
func FlushProductViewDeltas(ctx context.Context, db *gorm.DB) (int, error) {
	if db == nil || !database.IsRedisAvailable() {
		return 0, nil
	}
	if ctx == nil {
		ctx = context.Background()
	}

	deltas, err := database.DrainProductViewDeltas(ctx)
	if err != nil {
		return 0, err
	}
	if len(deltas) == 0 {
		return 0, nil
	}

	ids := make([]uint, 0, len(deltas))
	for pid, cnt := range deltas {
		if pid > 0 && cnt > 0 {
			ids = append(ids, pid)
		}
	}
	sort.Slice(ids, func(i, j int) bool { return ids[i] < ids[j] })

	updated := 0
	txErr := db.Transaction(func(tx *gorm.DB) error {
		for _, pid := range ids {
			cnt := deltas[pid]
			if err := tx.Model(&models.Product{}).
				Where("id = ?", pid).
				UpdateColumns(map[string]interface{}{
					"view_count":       gorm.Expr("view_count + ?", cnt),
					"popularity_score": gorm.Expr("popularity_score + ?", cnt),
				}).Error; err != nil {
				return err
			}
			updated++
		}
		return nil
	})
	if txErr != nil {
		database.RestoreProductViewDeltas(context.Background(), deltas)
		return 0, txErr
	}
	return updated, nil
}

// StartProductViewFlusher periodically flushes buffered Redis product view counts into PostgreSQL.
func StartProductViewFlusher(ctx context.Context, db *gorm.DB, interval time.Duration) {
	if db == nil {
		return
	}
	if interval <= 0 {
		interval = 15 * time.Second
	}
	if ctx == nil {
		ctx = context.Background()
	}

	go func() {
		defer func() {
			if r := recover(); r != nil {
				log.Error().Interface("panic", r).Msg("product_view_flusher: recovered from panic")
			}
		}()

		ticker := time.NewTicker(interval)
		defer ticker.Stop()

		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				flushCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
				_, err := FlushProductViewDeltas(flushCtx, db)
				cancel()
				if err != nil {
					log.Warn().Err(err).Msg("product_view_flusher: gagal flush delta ke database")
				}
			}
		}
	}()
}
