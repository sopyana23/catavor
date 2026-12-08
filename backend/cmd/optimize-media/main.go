package main

import (
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/services"
	"catavor-backend/internal/storage"

	"github.com/rs/zerolog"
	"github.com/rs/zerolog/log"
)

func formatKB(b int64) string {
	return fmt.Sprintf("%.1f KB", float64(b)/1024.0)
}

func formatSignedKB(b int64) string {
	if b > 0 {
		return fmt.Sprintf("+%.1f KB", float64(b)/1024.0)
	}
	return fmt.Sprintf("%.1f KB", float64(b)/1024.0)
}

func main() {
	apply := flag.Bool("apply", false, "Apply optimizations and backfill thumbnails (default is safe read-only dry-run)")
	storeID := flag.Uint("store-id", 0, "Target a single store ID (0 = all stores)")
	includeBranding := flag.Bool("include-branding", true, "Also optimize oversized/non-WebP store branding assets")
	brandingOnly := flag.Bool("branding-only", false, "Scan only store branding assets (cover, logo, promo banner)")
	includePlatform := flag.Bool("include-platform", false, "Also optimize platform branding assets (favicon & platform logos in settings)")
	platformOnly := flag.Bool("platform-only", false, "Scan ONLY platform branding assets (skip stores/products)")
	rotateKeys := flag.Bool("rotate-keys", false, "Rotate already-optimal WebP storage keys to content-hashed -opt<hash8>.webp to bust stale immutable CDN caches (idempotent)")
	rebuildThumbs := flag.Bool("rebuild-thumbs", false, "Regenerate existing _thumb.webp companions")
	syncQuota := flag.Bool("sync-quota", true, "Reconcile stores.storage_used_bytes after apply")
	minSavingsPct := flag.Float64("min-savings-pct", 10.0, "Minimum percentage savings to recompress an already-WebP asset")
	jsonOut := flag.Bool("json", false, "Emit full JSON report to stdout")
	flag.Parse()

	log.Logger = log.Output(zerolog.ConsoleWriter{Out: os.Stderr, TimeFormat: time.RFC3339})
	zerolog.SetGlobalLevel(zerolog.InfoLevel)

	cfg := config.LoadConfig()
	// CLI tool must never trigger schema auto-migrations on production databases.
	cfg.DBAutoMigrate = false
	db, err := database.InitDB(cfg)
	if err != nil {
		log.Fatal().Err(err).Msg("Failed to initialize database")
	}

	primaryStorage, err := storage.NewStorageService(cfg)
	if err != nil {
		log.Fatal().Err(err).Msg("Failed to initialize storage service")
	}

	var localFallback storage.StorageService
	if primaryStorage.GetDriverName() == "s3" && cfg.StorageLocalRoot != "" {
		localFallback = storage.NewLocalStorageService(cfg)
	}

	start := time.Now()
	report, err := services.RunMediaBackfillAndOptimization(
		context.Background(),
		db,
		primaryStorage,
		localFallback,
		services.MediaBackfillOptions{
			Apply:           *apply,
			StoreID:         *storeID,
			IncludeBranding: *includeBranding,
			BrandingOnly:    *brandingOnly,
			IncludePlatform: *includePlatform,
			PlatformOnly:    *platformOnly,
			RotateKeys:      *rotateKeys,
			RebuildThumbs:   *rebuildThumbs,
			SyncQuota:       *syncQuota,
			MinSavingsPct:   *minSavingsPct,
		},
	)
	if err != nil {
		log.Fatal().Err(err).Msg("Media backfill run failed")
	}
	elapsed := time.Since(start)

	if *jsonOut {
		enc := json.NewEncoder(os.Stdout)
		enc.SetIndent("", "  ")
		_ = enc.Encode(report)
	} else {
		fmt.Println("=================================================================")
		fmt.Printf("  Catavor Media Optimization & 480px Thumbnail Backfill (%s)\n", report.Mode)
		fmt.Println("=================================================================")
		fmt.Printf("Storage driver             : %s\n", report.StorageDriver)
		fmt.Printf("Stores scanned             : %d\n", report.StoresScanned)
		fmt.Printf("Active product images      : %d\n", report.ActiveProductImages)
		fmt.Printf("Active branding images     : %d\n", report.ActiveBrandingImages)
		if report.PlatformBrandingImages > 0 {
			fmt.Printf("Platform branding images   : %d (optimized %d: %s -> %s)\n",
				report.PlatformBrandingImages, report.PlatformBrandingOptimized,
				formatKB(report.PlatformBytesBefore), formatKB(report.PlatformBytesAfter))
		}
		fmt.Printf("Non-WebP converted         : %d (%s -> %s)\n",
			report.NonWebPConverted, formatKB(report.NonWebPBeforeBytes), formatKB(report.NonWebPAfterBytes))
		fmt.Printf("WebP recompressed          : %d (%s -> %s)\n",
			report.WebPRecompressed, formatKB(report.WebPRecompressedBefore), formatKB(report.WebPRecompressedAfter))
		fmt.Printf("WebP keys rotated (CDN)    : %d\n", report.KeysRotated)
		fmt.Printf("WebP already optimal (skip): %d\n", report.WebPAlreadyOptimalSkipped)
		fmt.Printf("480px thumbs present       : %d\n", report.ThumbsAlreadyPresent)
		fmt.Printf("480px thumbs backfilled    : %d (+%s)\n", report.ThumbsBackfilled, formatKB(report.ThumbsAddedBytes))
		fmt.Printf("Missing DB objects skipped : %d\n", report.MissingObjectsSkipped)
		fmt.Printf("Primary bytes total        : %s -> %s (delta %s)\n",
			formatKB(report.PrimaryBytesBefore), formatKB(report.PrimaryBytesAfter), formatSignedKB(report.PrimaryBytesAfter-report.PrimaryBytesBefore))
		fmt.Printf("Net bytes (incl. thumbs)   : %s -> %s (delta %s)\n",
			formatKB(report.NetBytesBefore), formatKB(report.NetBytesAfter), formatSignedKB(report.NetDeltaBytes))
		fmt.Printf("Errors                     : %d\n", report.ErrorsCount)
		fmt.Printf("Duration                   : %s\n", elapsed.Round(time.Millisecond))

		if len(report.Actions) > 0 {
			fmt.Println("-----------------------------------------------------------------")
			fmt.Println("Actions:")
			for _, act := range report.Actions {
				switch act.Kind {
				case "convert_webp":
					fmt.Printf("  [CONVERT]    store=%d %s -> %s (%s -> %s, %dx%d -> %dx%d)\n",
						act.StoreID, act.Key, act.NewKey, formatKB(act.BeforeBytes), formatKB(act.AfterBytes),
						act.WidthBefore, act.HeightBefore, act.WidthAfter, act.HeightAfter)
				case "recompress_webp":
					fmt.Printf("  [RECOMPRESS] store=%d %s -> %s (%s -> %s, %s)\n",
						act.StoreID, act.Key, act.NewKey, formatKB(act.BeforeBytes), formatKB(act.AfterBytes), act.Reason)
				case "rotate_key":
					fmt.Printf("  [ROTATE_KEY] store=%d %s -> %s (%s, %s)\n",
						act.StoreID, act.Key, act.NewKey, formatKB(act.AfterBytes), act.Reason)
				case "platform_branding":
					fmt.Printf("  [PLATFORM]   %s -> %s (%s -> %s, %dx%d -> %dx%d, %s)\n",
						act.Key, act.NewKey, formatKB(act.BeforeBytes), formatKB(act.AfterBytes),
						act.WidthBefore, act.HeightBefore, act.WidthAfter, act.HeightAfter, act.Reason)
				case "create_thumb":
					fmt.Printf("  [THUMB]      store=%d %s (%s, %dx%d)\n",
						act.StoreID, act.Key, formatKB(act.AfterBytes), act.WidthAfter, act.HeightAfter)
				case "missing":
					fmt.Printf("  [MISSING]    store=%d %s (%s)\n", act.StoreID, act.Key, act.Reason)
				case "error":
					fmt.Printf("  [ERROR]      store=%d %s: %s\n", act.StoreID, act.Key, act.Error)
				}
			}
		}

		if len(report.QuotaDeltas) > 0 {
			fmt.Println("-----------------------------------------------------------------")
			fmt.Println("Reconciled Store Storage Quotas:")
			for _, qd := range report.QuotaDeltas {
				fmt.Printf("  store=%d (%s): %s -> %s (delta %s)\n",
					qd.StoreID, qd.Slug, formatKB(qd.BeforeBytes), formatKB(qd.AfterBytes), formatSignedKB(qd.DeltaBytes))
			}
		}
		fmt.Println("=================================================================")
	}

	if report.ErrorsCount > 0 {
		os.Exit(1)
	}
}
