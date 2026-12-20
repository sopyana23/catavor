package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"io"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/handlers"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/observability"
	"catavor-backend/internal/services"
	"catavor-backend/internal/storage"

	"github.com/gofiber/fiber/v2"
	"github.com/rs/zerolog"
	"github.com/rs/zerolog/log"
	"gorm.io/gorm"
)

// configureLogger initializes zerolog using structured NDJSON in production/staging
// (unless LOG_FORMAT=console overrides) and human-readable console output locally.
func configureLogger(appEnv, logLevel, logFormat string, jsonOut, consoleOut io.Writer) zerolog.Logger {
	zerolog.TimeFieldFormat = time.RFC3339Nano
	level := zerolog.InfoLevel
	if parsed, err := zerolog.ParseLevel(strings.ToLower(strings.TrimSpace(logLevel))); err == nil && parsed != zerolog.NoLevel {
		level = parsed
	}
	zerolog.SetGlobalLevel(level)

	envNorm := strings.ToLower(strings.TrimSpace(appEnv))
	fmtNorm := strings.ToLower(strings.TrimSpace(logFormat))
	useJSON := (envNorm == "production" || envNorm == "prod" || envNorm == "staging" || fmtNorm == "json") && fmtNorm != "console"
	if useJSON {
		if jsonOut == nil {
			jsonOut = os.Stdout
		}
		return zerolog.New(jsonOut).With().Timestamp().Str("service", "catavor-backend").Str("env", envNorm).Logger()
	}
	if consoleOut == nil {
		consoleOut = os.Stderr
	}
	return zerolog.New(zerolog.ConsoleWriter{Out: consoleOut, TimeFormat: time.RFC3339}).With().Timestamp().Logger()
}

func main() {
	// 1. Initialize Zerolog output (pre-config bootstrap, then re-applied after .env load)
	log.Logger = configureLogger(os.Getenv("APP_ENV"), os.Getenv("LOG_LEVEL"), os.Getenv("LOG_FORMAT"), os.Stdout, os.Stderr)

	// 2. Load Configuration
	cfg := config.LoadConfig()
	log.Logger = configureLogger(cfg.AppEnv, os.Getenv("LOG_LEVEL"), os.Getenv("LOG_FORMAT"), os.Stdout, os.Stderr)

	log.Info().Str("app_env", cfg.AppEnv).Msg("Starting Catavor Enterprise SaaS Backend (Golang 1.23+ & PostgreSQL)...")

	// 3. Connect to Database (PostgreSQL) & Run Auto-Migration
	_, err := database.InitDB(cfg)
	if err != nil {
		log.Fatal().Err(err).Msg("Fatal: Database initialization failed")
	}

	// 3.0 Initialize Redis Connection (with Graceful Fallback) & Root Worker Context
	workerCtx, workerCancel := context.WithCancel(context.Background())
	defer workerCancel()

	database.InitRedis()
	services.InitDistributedSSETicketStore()
	services.GetNotificationHub().StartRedisPubSubBridge(workerCtx)

	// 3.1 Seed Default Subscription Plans
	if cfg.DBAutoMigrate {
		if err := services.SeedSubscriptionPlans(database.DB); err != nil {
			log.Warn().Err(err).Msg("Failed to seed default subscription plans")
		}
	}

	// 4. Initialize Storage & Fiber Application Routes
	storageService, err := storage.NewStorageService(cfg)
	if err != nil {
		log.Fatal().Err(err).Msg("Fatal: Storage service initialization failed")
	}
	app, supportHandler := buildServerApp(cfg, database.DB, storageService)

	// 5. Initialize Background Workers & Telemetry Flusher
	services.InitAutomationTracker(database.DB, storageService)

	// Initialize Search Telemetry & Demand Gap Buffer Ingestion
	services.InitSearchTelemetryService(database.DB)

	// Initialize Store Telemetry & Audience Dimensions Buffer Ingestion
	services.InitStoreTelemetryService(database.DB)

	// Start Background Transactional Email Queue Worker (Outbox Pattern with Exponential Retry)
	services.InitEmailQueue(database.DB)
	services.InitTelegramNotifier()
	services.InitTelegramOutbox(database.DB, cfg)
	services.StartTelegramOutboxRetentionCleaner(workerCtx, database.DB, 24*time.Hour)
	services.StartDatabaseBackupWatchdog(workerCtx, database.DB, 15*time.Minute)
	middleware.RuntimeErrorNotifyHook = services.NotifyTelegramSystemError

	// Initialize OTP Service for Email Verification & Password Recovery
	services.InitOTPService(database.DB)

	// Start RBAC Redis cache invalidation subscriber when Redis is available
	services.StartRBACCacheSubscriber(workerCtx)

	// Start Background Notification Cleaner Worker & Scheduled Broadcast Publisher
	services.StartNotificationCleaner(workerCtx, database.DB, 1*time.Hour)
	services.StartBroadcastScheduler(workerCtx, database.DB, 30*time.Second)

	// Start Background Storage Sweeper Worker (Audits store disk storage and purges orphaned uploads every hour)
	services.StartStorageSweeper(workerCtx, database.DB, 1*time.Hour)

	// Start Background Activity Log Retention Cleaner Worker (Runs daily)
	services.StartActivityLogCleaner(workerCtx, database.DB, 24*time.Hour)

	// Start Background Dormancy & Free Tier Lifecycle Worker (Runs on boot and every 1 hour)
	services.StartDormancyWorker(workerCtx, database.DB, storageService, 1*time.Hour)

	// Start Background Support Ticket Enterprise Lifecycle Worker (Stale Reminder 3d, Auto-Resolve 5d, Auto-Close 7d, SLA Breach)
	supportHandler.StartSupportLifecycleWorker()

	// Start Background Subscription Lifecycle Worker (Runs on boot and every 1 hour)
	services.SafeGo("subscription_lifecycle_worker", func() {
		_ = runSubscriptionLifecycleCycle(database.DB, "boot")
		ticker := time.NewTicker(1 * time.Hour)
		defer ticker.Stop()
		for range ticker.C {
			_ = runSubscriptionLifecycleCycle(database.DB, "periodic")
		}
	})

	// Start Background Item Moderation Retention Worker (Runs on boot and every 24 hours: H-7 reminder, H-30 soft delete, H-90 hard delete)
	services.SafeGo("item_retention_worker", func() {
		time.Sleep(30 * time.Second) // Stagger startup
		_ = runItemRetentionCycle(database.DB, cfg, "boot")
		ticker := time.NewTicker(24 * time.Hour)
		defer ticker.Stop()
		for range ticker.C {
			_ = runItemRetentionCycle(database.DB, cfg, "periodic")
		}
	})

	// Start Background Market Intelligence Daily Rollup & Retention Worker (Runs daily at midnight / staggered on boot)
	services.SafeGo("market_intel_worker", func() {
		time.Sleep(45 * time.Second) // Stagger startup

		services.GetAutomationTracker().ScheduledMarketRollup(database.DB)
		ticker := time.NewTicker(24 * time.Hour)
		defer ticker.Stop()
		for range ticker.C {
			services.GetAutomationTracker().ScheduledMarketRollup(database.DB)
		}
	})

	// Start Background Ad Telemetry Flusher (Batch upserts in-memory impressions/clicks to PostgreSQL every 60s)
	services.SafeGo("ad_telemetry_flusher", func() {
		ticker := time.NewTicker(60 * time.Second)
		defer ticker.Stop()
		for range ticker.C {
			_ = services.GuardCycle("ad_telemetry_flush", func() error {
				return services.GetAdTelemetryService().FlushToDatabase(database.DB)
			})
		}
	})

	// Start Background Rolling 7-Day Velocity Worker (Recalculates product/store trending scores every 2 hours)
	services.StartTrendingCalculatorWorker(database.DB, 2*time.Hour)
	services.StartProductViewFlusher(workerCtx, database.DB, 15*time.Second)

	// Start Background Custom Domain Periodic DNS Re-Verification Worker (every 6h; rechecks domains > 12h old, revokes after 24h persistent failure)
	services.SafeGo("custom_domain_reverify_worker", func() {
		time.Sleep(5 * time.Minute)
		_ = runCustomDomainReverifyCycle(context.Background(), database.DB, cfg, services.DefaultDomainDNSResolver{}, "boot")
		ticker := time.NewTicker(6 * time.Hour)
		defer ticker.Stop()
		for range ticker.C {
			_ = runCustomDomainReverifyCycle(context.Background(), database.DB, cfg, services.DefaultDomainDNSResolver{}, "periodic")
		}
	})

	// 10. Graceful Shutdown & Server Listen
	listenAddr, scheme, useTLS := resolveListenTarget(cfg)

	go func() {
		var err error
		if useTLS {
			// TLS langsung dari proses: dipakai bila tidak ada reverse proxy.
			err = app.ListenTLS(listenAddr, cfg.TLSCertFile, cfg.TLSKeyFile)
		} else {
			err = app.Listen(listenAddr)
		}
		if err != nil {
			log.Info().Err(err).Msg("Server shutting down")
		}
	}()

	log.Info().
		Str("address", fmt.Sprintf("%s://localhost:%s", scheme, cfg.Port)).
		Bool("tls", useTLS).
		Str("environment", cfg.AppEnv).
		Msg("Catavor Golang Server is LIVE and ready!")

	// Graceful shutdown channel
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, os.Interrupt, syscall.SIGTERM)
	<-quit

	gracefulShutdownServer(app, workerCancel, database.DB)
}

func resolveListenTarget(cfg *config.Config) (listenAddr string, scheme string, useTLS bool) {
	bindHost := "0.0.0.0"
	port := "8000"
	if cfg != nil {
		if b := strings.TrimSpace(cfg.BindAddr); b != "" {
			bindHost = b
		}
		if p := strings.TrimSpace(cfg.Port); p != "" {
			port = p
		}
		useTLS = cfg.TLSCertFile != "" && cfg.TLSKeyFile != ""
	}
	scheme = "http"
	if useTLS {
		scheme = "https"
	}
	return fmt.Sprintf("%s:%s", bindHost, port), scheme, useTLS
}

func runSubscriptionLifecycleCycle(db *gorm.DB, stage string) error {
	return services.GuardCycle("subscription_lifecycle", func() error {
		err := services.ProcessSubscriptionLifecycle(db)
		if err != nil {
			log.Warn().Err(err).Str("stage", stage).Msg("Subscription lifecycle check failed")
		}
		return err
	})
}

func runItemRetentionCycle(db *gorm.DB, cfg *config.Config, stage string) error {
	return services.GuardCycle("item_retention_worker", func() error {
		stats, err := services.ProcessItemRetentionCycle(db, cfg)
		if err != nil {
			log.Warn().Err(err).Str("stage", stage).Msg("Item retention cycle check failed")
			return err
		}
		if stats != nil && (stats.RemindersSent > 0 || stats.SoftDeleted > 0 || stats.HardDeleted > 0 || stats.RegularPurged > 0 || stats.BannedStoresPurged > 0) {
			log.Info().
				Str("stage", stage).
				Int("reminders", stats.RemindersSent).
				Int("soft_deleted", stats.SoftDeleted).
				Int("hard_deleted", stats.HardDeleted).
				Int("regular_purged", stats.RegularPurged).
				Int("banned_stores_purged", stats.BannedStoresPurged).
				Msg("Item retention cycle completed")
		}
		return nil
	})
}

func runCustomDomainReverifyCycle(ctx context.Context, db *gorm.DB, cfg *config.Config, resolver services.DomainDNSResolver, stage string) error {
	if ctx == nil {
		ctx = context.Background()
	}
	if resolver == nil {
		resolver = services.DefaultDomainDNSResolver{}
	}
	return services.GuardCycle("custom_domain_reverify", func() error {
		stats, err := services.ReverifyActiveCustomDomains(
			ctx,
			db,
			cfg,
			resolver,
			12*time.Hour,
			24*time.Hour,
			25,
		)
		if err != nil {
			log.Warn().Err(err).Str("stage", stage).Msg("Custom domain periodic re-verification failed")
			return err
		}
		if stats.Checked > 0 || stats.Warned > 0 || stats.Revoked > 0 {
			log.Info().
				Str("stage", stage).
				Int("checked", stats.Checked).
				Int("healthy", stats.Healthy).
				Int("warned", stats.Warned).
				Int("revoked", stats.Revoked).
				Msg("Custom domain periodic DNS re-verification cycle completed")
		}
		return nil
	})
}

func gracefulShutdownServer(app *fiber.App, workerCancel context.CancelFunc, db *gorm.DB) {
	log.Info().Msg("Gracefully shutting down server...")
	// 1. Drain in-flight HTTP requests first so handlers can still enqueue telemetry/emails/alerts
	if app != nil {
		_ = app.ShutdownWithTimeout(5 * time.Second)
	}
	// 2. Cancel context-aware background subscribers/workers (stops RBAC/SSE Redis loops before CloseRedis)
	if workerCancel != nil {
		workerCancel()
	}
	// 3. Flush and stop telemetry, transactional email queue, view deltas, and Telegram notifier
	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer shutdownCancel()
	if svc := services.GetStoreTelemetryService(); svc != nil {
		svc.Stop()
	}
	if searchSvc := services.GetSearchTelemetryService(); searchSvc != nil {
		searchSvc.Stop()
	}
	services.ShutdownEmailWorker(shutdownCtx)
	_ = services.GetAdTelemetryService().FlushToDatabase(db)
	_, _ = services.FlushProductViewDeltas(shutdownCtx, db)
	services.ShutdownTelegramNotifier(shutdownCtx)
	// 4. Close both connection pools after flushing queued work.
	database.CloseRedis()
	if db != nil {
		pool, err := db.DB()
		if err != nil {
			log.Warn().Err(err).Msg("Could not access database pool during shutdown")
		} else if err := pool.Close(); err != nil {
			log.Warn().Err(err).Msg("Could not close database pool during shutdown")
		}
	}
	log.Info().Msg("Server stopped.")
}

// buildServerApp constructs the hardened Fiber instance, attaches security middlewares,
// and registers static assets, API groups, RBAC routes, and SPA fallback without starting background workers.
func buildServerApp(cfg *config.Config, db *gorm.DB, storageService storage.StorageService) (*fiber.App, *handlers.SupportHandler) {
	if cfg == nil {
		cfg = &config.Config{AppEnv: "production", Port: "8000"}
	}
	// 4. Initialize Fiber App with Industrial SaaS timeouts (WriteTimeout 0 for SSE streaming)
	app := fiber.New(fiber.Config{
		AppName:                 "Catavor Multi-Channel Commerce Server",
		BodyLimit:               12 * 1024 * 1024,  // 12 MB max payload
		ReadTimeout:             35 * time.Second,  // Melindungi origin dari slow-body/Slowloris (selaras read_body Caddy 30s)
		WriteTimeout:            0,                 // Unlimited write deadline for persistent SSE streams (prevents net::ERR_INCOMPLETE_CHUNKED_ENCODING)
		IdleTimeout:             300 * time.Second, // 5 menit (mencegah socket hangup saat tab idle)
		ErrorHandler:            middleware.SanitizedErrorHandler(cfg),
		DisableStartupMessage:   false,
		ProxyHeader:             fiber.HeaderXForwardedFor,
		EnableTrustedProxyCheck: true,
		EnableIPValidation:      true,
		TrustedProxies:          cfg.TrustedProxies,
	})

	// 5. Setup Security Middlewares (CORS, Headers, Recovery, Tracing, Logger)
	middleware.SetCSPDistDirs(cfg.DesktopDistDir, cfg.TabletDistDir, cfg.MobileDistDir)
	middleware.SetupSecurityMiddlewares(app, cfg)
	services.ConfigureAuditHMACKey(os.Getenv("AUDIT_HMAC_KEY"), cfg.JWTSecret)

	// 6. Setup Handlers
	authHandler := handlers.NewAuthHandler(cfg, db, storageService)
	mfaHandler := handlers.NewMFAHandler(cfg, db, cfg.MFAEncryptionKey, cfg.JWTSecret, cfg.MFAEnabled)
	sessionHandler := handlers.NewSessionHandler(cfg, db)
	storeHandler := handlers.NewStoreHandler(db, cfg, storageService)
	handlers.LoadMasterCategoryCache(db)
	handlers.LoadMasterPresetCache(db)
	subscriptionHandler := handlers.NewSubscriptionHandler(db, cfg, storageService)
	paymentHandler := handlers.NewPaymentHandler(db)
	productHandler := handlers.NewProductHandler(cfg, db, storageService)
	categoryHandler := handlers.NewCategoryHandler(db, cfg)
	settingHandler := handlers.NewSettingHandler(db, storageService).WithConfig(cfg)
	reportHandler := handlers.NewReportHandler(db, cfg)
	supportHandler := handlers.NewSupportHandler(cfg, storageService, db)
	analyticsHandler := handlers.NewAnalyticsHandler(cfg, db)
	storageHandler := handlers.NewStorageHandler(cfg, storageService, db)
	notificationHandler := handlers.NewNotificationHandler(db, cfg)
	activityLogHandler := handlers.NewActivityLogHandler(db)
	healthHandler := handlers.NewHealthHandler(db)
	metricsHandler := handlers.NewMetricsHandler(db, cfg, observability.DefaultRegistry())
	rbacHandler := handlers.NewRBACHandler(db)
	dormancyHandler := handlers.NewDormancyHandler(db)
	safeDomainHandler := handlers.NewSafeDomainHandler(db)
	faqHandler := handlers.NewFAQHandler(db)
	catalogExportHandler := handlers.NewCatalogExportHandler(cfg, db)
	spaHandler := handlers.NewSPAHandler(cfg, db)
	adHandler := handlers.NewAdHandler(cfg, db, storageService)
	telegramAdminHandler := handlers.NewTelegramAdminHandler(cfg, db)

	// 7. Static Asset Directories with Hardened Security Headers
	// SECURITY (ST-01, N-58): route statis /storage hanya boleh menyajikan aset
	// publik. Bukti pembayaran dan lampiran tiket bantuan adalah berkas privat
	// yang hidup di StoragePrivateRoot dan hanya dapat diakses lewat endpoint
	// ber-otorisasi (GET /api/support/attachments/:id). Tolak path traversal
	// serta segmen private/, support/, dan billing/ di SEMUA kedalaman path.
	app.Use("/storage", func(c *fiber.Ctx) error {
		// SECURITY (ST-01, N-58): tolak karakter pemisah terenkode (%5c, %2f, %2e, backslash)
		// pada raw URI sebelum app.Static di Windows menafsirkannya sebagai pemisah direktori.
		rawURI := strings.ToLower(string(c.Request().URI().PathOriginal()))
		if strings.Contains(rawURI, "%5c") || strings.Contains(rawURI, "%2f") || strings.Contains(rawURI, "%2e") || strings.Contains(rawURI, "\\") {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"message": "Berkas tidak ditemukan."})
		}
		raw := strings.ReplaceAll(strings.TrimPrefix(c.Path(), "/storage"), "\\", "/")
		rel := strings.ToLower(strings.TrimLeft(raw, "/"))
		if strings.Contains(rel, "..") || filepath.IsAbs(rel) || strings.Contains(rel, ":") {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"message": "Berkas tidak ditemukan."})
		}
		if storage.HasPrivateSegment(rel) {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"message": "Berkas tidak ditemukan."})
		}
		return c.Next()
	})

	isCloudStorageDriver := strings.EqualFold(cfg.StorageDriver, "s3") ||
		strings.EqualFold(cfg.StorageDriver, "r2") ||
		strings.EqualFold(cfg.StorageDriver, "minio")

	if isCloudStorageDriver {
		// PENGAMBILAN DATA HYBRID CLOUD & RESILIENT STORAGE:
		// Prioritaskan Cloud Storage (Cloudflare R2 / S3), dengan fallback otomatis ke disk lokal
		// (StorageLocalRoot) bila berkas belum tersinkron atau dibuat secara lokal (misal QRIS admin, seeding, aset bawaan).
		app.Get("/storage/*", func(c *fiber.Ctx) error {
			rawPath := strings.ReplaceAll(strings.TrimPrefix(c.Path(), "/storage"), "\\", "/")
			cleanKey := strings.TrimLeft(rawPath, "/")
			if cleanKey == "" {
				return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"message": "Path berkas tidak valid."})
			}

			// Keamanan ketat (N-58): jangan pernah menyajikan berkas privat di route publik di kedalaman apa pun
			lowerKey := strings.ToLower(cleanKey)
			if strings.Contains(lowerKey, "..") || filepath.IsAbs(lowerKey) || strings.Contains(lowerKey, ":") {
				return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"message": "Berkas tidak ditemukan."})
			}
			if storage.HasPrivateSegment(lowerKey) {
				return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"message": "Berkas tidak ditemukan."})
			}

			// 1. Coba ambil dari Cloud Storage (R2 / S3)
			if storageService != nil {
				rc, contentType, _, err := storageService.Get(c.Context(), cleanKey)
				if err == nil {
					data, readErr := io.ReadAll(io.LimitReader(rc, 25*1024*1024))
					_ = rc.Close()
					if readErr == nil {
						if isActiveDoc, forcedCT := middleware.IsActiveStorageDocument(cleanKey, contentType); isActiveDoc {
							middleware.ApplyActiveStorageHeaders(c, cleanKey, forcedCT)
						} else {
							c.Set("Content-Type", contentType)
							c.Set("X-Content-Type-Options", "nosniff")
						}
						c.Set("Cache-Control", resolveStorageCacheControl(lowerKey, c.Query("v")))
						return c.Send(data)
					}
				}
			}

			// 2. Fallback ke Disk Lokal (StorageLocalRoot) bila berkas ada di filesystem (strictly confined inside StorageLocalRoot)
			if absLocalRoot, ok := services.GetStorageRootAbs(); ok {
				if localPath, safe := services.ResolveInsideRoot(absLocalRoot, cleanKey); safe {
					if fi, statErr := os.Stat(localPath); statErr == nil && !fi.IsDir() {
						ext := strings.ToLower(filepath.Ext(localPath))
						if isActiveDoc, forcedCT := middleware.IsActiveStorageDocument(localPath, ""); isActiveDoc {
							middleware.ApplyActiveStorageHeaders(c, localPath, forcedCT)
						} else {
							switch ext {
							case ".jpg", ".jpeg":
								c.Set("Content-Type", "image/jpeg")
							case ".png":
								c.Set("Content-Type", "image/png")
							case ".webp":
								c.Set("Content-Type", "image/webp")
							}
							c.Set("X-Content-Type-Options", "nosniff")
						}
						cacheControl := resolveStorageCacheControl(lowerKey, c.Query("v"))
						if cacheControl == "public, max-age=2592000, immutable" && strings.TrimSpace(c.Query("v")) == "" {
							cacheControl = "public, max-age=86400"
						}
						c.Set("Cache-Control", cacheControl)
						return c.SendFile(localPath)
					}
				}
			}

			// 3. Zero-404 on-demand 480px WebP thumbnail fallback + lazy backfill for legacy pre-existing products
			if services.IsProductThumbnailKey(cleanKey) {
				absLocalRoot := ""
				if strings.TrimSpace(cfg.StorageLocalRoot) != "" {
					if abs, err := filepath.Abs(cfg.StorageLocalRoot); err == nil {
						absLocalRoot = abs
					}
				}
				if absLocalRoot == "" {
					absLocalRoot, _ = services.GetStorageRootAbs()
				}
				if thumbData, thumbCT, thumbErr := services.ResolveOrGenerateProductThumbnail(c.Context(), storageService, absLocalRoot, cleanKey); thumbErr == nil && len(thumbData) > 0 {
					c.Set("Content-Type", thumbCT)
					c.Set("X-Content-Type-Options", "nosniff")
					c.Set("Cache-Control", resolveStorageCacheControl(lowerKey, c.Query("v")))
					return c.Send(thumbData)
				}
			}

			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"message": "Berkas tidak ditemukan di penyimpanan."})
		})
	} else {
		// PENGAMBILAN DATA LOKAL (HANYA UNTUK MODE PENGEMBANGAN OFFLINE):
		// Tetap pasang header sandbox + attachment untuk SVG/PDF/HTML/XML agar paritas keamanan terjaga.
		app.Use("/storage", middleware.StorageSecurityHeaders())
		// Zero-404 on-demand 480px WebP thumbnail fallback + lazy backfill on local disk too
		app.Use("/storage", func(c *fiber.Ctx) error {
			if c.Method() != fiber.MethodGet && c.Method() != fiber.MethodHead {
				return c.Next()
			}
			rawPath := strings.ReplaceAll(strings.TrimPrefix(c.Path(), "/storage"), "\\", "/")
			cleanKey := strings.TrimLeft(rawPath, "/")
			if !services.IsProductThumbnailKey(cleanKey) {
				return c.Next()
			}
			absLocalRoot := ""
			if strings.TrimSpace(cfg.StorageLocalRoot) != "" {
				if abs, err := filepath.Abs(cfg.StorageLocalRoot); err == nil {
					absLocalRoot = abs
				}
			}
			if absLocalRoot == "" {
				absLocalRoot, _ = services.GetStorageRootAbs()
			}
			if absLocalRoot != "" {
				if existingPath, safe := services.ResolveInsideRoot(absLocalRoot, cleanKey); safe {
					if fi, err := os.Stat(existingPath); err == nil && !fi.IsDir() {
						return c.Next()
					}
				}
			}
			if thumbData, thumbCT, thumbErr := services.ResolveOrGenerateProductThumbnail(c.Context(), nil, absLocalRoot, cleanKey); thumbErr == nil && len(thumbData) > 0 {
				c.Set("Content-Type", thumbCT)
				c.Set("X-Content-Type-Options", "nosniff")
				c.Set("Cache-Control", resolveStorageCacheControl(strings.ToLower(cleanKey), c.Query("v")))
				return c.Send(thumbData)
			}
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"message": "Berkas tidak ditemukan di penyimpanan."})
		})
		app.Static("/storage", cfg.StorageLocalRoot, fiber.Static{
			Compress:  false,
			ByteRange: true,
			MaxAge:    86400 * 30, // 30 days caching
			Browse:    false,      // Disable directory browsing
		})
	}
	// Compression ditangani oleh Caddy (`encode zstd gzip`) & Cloudflare; `Compress: false` wajib
	// agar Fiber tidak menulis file `.fiber.gz` ke direktori public yang read-only (systemd ProtectSystem=strict).
	// Vite menghasilkan berkas content-hashed di bawah /assets/ (index-<hash>.js/css), sehingga aman
	// di-cache 1 tahun immutable sementara index.html di root tetap tidak di-cache (MaxAge: 0).
	frontendAssetsStaticCfg := fiber.Static{
		Compress:  false,
		ByteRange: true,
		MaxAge:    31536000,
		ModifyResponse: func(c *fiber.Ctx) error {
			status := c.Response().StatusCode()
			if status >= 200 && status < 300 {
				c.Set("Cache-Control", "public, max-age=31536000, immutable")
			}
			return nil
		},
	}
	frontendStaticCfg := fiber.Static{
		Compress:  false,
		ByteRange: true,
		MaxAge:    0,
	}
	for _, mount := range []struct {
		prefix string
		dir    string
	}{
		{"/desktop", cfg.DesktopDistDir},
		{"/tablet", cfg.TabletDistDir},
		{"/mobile", cfg.MobileDistDir},
	} {
		app.Static(mount.prefix+"/assets", filepath.Join(mount.dir, "assets"), frontendAssetsStaticCfg)
		app.Static(mount.prefix, mount.dir, frontendStaticCfg)
	}

	// Static System Brand & Fallback Assets (/img, /assets, favicon)
	publicRoot := filepath.Dir(cfg.StorageLocalRoot)
	publicImgCandidates := []string{
		filepath.Join(publicRoot, "img"),
		filepath.Join(".", "public", "img"),
		filepath.Join("..", "public", "img"),
	}
	for _, p := range publicImgCandidates {
		if fi, err := os.Stat(p); err == nil && fi.IsDir() {
			app.Static("/img", p, fiber.Static{
				Compress:  false,
				ByteRange: true,
				MaxAge:    86400 * 30, // 30 days caching for system fallback images
				Browse:    false,
			})
			break
		}
	}

	publicAssetsCandidates := []string{
		filepath.Join(publicRoot, "assets"),
		filepath.Join(".", "public", "assets"),
		filepath.Join("..", "public", "assets"),
	}
	for _, p := range publicAssetsCandidates {
		if fi, err := os.Stat(p); err == nil && fi.IsDir() {
			app.Static("/assets", p, fiber.Static{
				Compress:  false,
				ByteRange: true,
				MaxAge:    86400 * 30,
				Browse:    false,
			})
			break
		}
	}

	app.Get("/favicon.ico", func(c *fiber.Ctx) error {
		return servePlatformBrandAsset(c, db, cfg, storageService, publicRoot, true)
	})
	app.Get("/logo.png", func(c *fiber.Ctx) error {
		return servePlatformBrandAsset(c, db, cfg, storageService, publicRoot, false)
	})

	// 8. Register API Endpoints
	seoHandler := handlers.NewSEOHandler(cfg, db)
	app.Get("/ads.txt", settingHandler.GetAdsTxt)
	app.Get("/robots.txt", seoHandler.GetRobotsTxt)
	app.Get("/sitemap.xml", seoHandler.GetSitemapXML)

	// Health probe untuk load balancer / orchestrator (tanpa auth, tanpa detail internal)
	app.Get("/healthz", handlers.LivenessHandler)
	app.Get("/readyz", healthHandler.Readiness)
	// Prometheus scrape endpoint strictly scoped to direct local loopback (zero proxy headers)
	app.Get("/internal/metrics", metricsHandler.InternalMetrics)
	// Caddy On-Demand TLS certificate authorization endpoint (hanya menerima trusted internal loopback tanpa header proxy)
	app.Get("/internal/tls-ask", subscriptionHandler.CheckTLSAsk)
	// Internal VPS database backup event reporter (strictly direct local loopback, zero proxy headers)
	app.Post("/internal/ops/backup-event", telegramAdminHandler.InternalIngestBackupEvent)
	// Internal VPS monitoring alert bridge (Prometheus Alertmanager & healthcheck dual-path, strict loopback)
	app.Post("/internal/ops/monitoring-alert", telegramAdminHandler.InternalIngestMonitoringAlert)
	api := app.Group("/api", middleware.CustomDomainTenantIsolation(db, cfg), middleware.GlobalAPIRateLimiter())

	// Catalog Data Portability & Export (Must precede :id wildcard to prevent route shadowing)
	api.Get("/products/export", middleware.AuthRequired(cfg), middleware.StoreOwnerRequired(), middleware.ExportRateLimiter(), catalogExportHandler.ExportProducts)
	api.Get("/catalog/items/export", middleware.AuthRequired(cfg), middleware.StoreOwnerRequired(), middleware.ExportRateLimiter(), catalogExportHandler.ExportProducts)

	// Public Modern Product & Category Endpoints
	api.Get("/products", productHandler.Index)
	api.Get("/products/:id", productHandler.Show)
	api.Get("/products/:id/recommendations", productHandler.GetRecommendations)
	api.Get("/categories", categoryHandler.Index)
	api.Get("/master-categories", storeHandler.GetMasterCategoriesHandler)

	// Public Help Center / Knowledge Base Endpoints
	api.Get("/help/articles", supportHandler.GetHelpArticles)
	api.Get("/help/articles/:slug", supportHandler.GetHelpArticleBySlug)
	// N-16: VoteHelpful sebelumnya terbuka tanpa rate limiter sama sekali;
	// 40 POST berturut-turut dari satu IP menaikkan helpful_count 0 -> 40.
	api.Post("/help/articles/:id/helpful", middleware.PublicSubmissionRateLimiter(), supportHandler.VoteHelpful)

	api.Get("/settings", settingHandler.PublicIndex)
	api.Get("/policies", settingHandler.GetPolicies)
	api.Post("/policies/agree", middleware.PublicSubmissionRateLimiter(), settingHandler.RecordAgreement)
	api.Post("/reports", middleware.PublicSubmissionRateLimiter(), reportHandler.CreateReport)

	// Multi-Tenant Public Store Endpoints
	api.Get("/stores/featured", storeHandler.FeaturedStores)
	api.Get("/u/:slug", storeHandler.ShowStore)
	api.Get("/u/:slug/qr", storeHandler.GetStoreQR)
	api.Get("/u/:slug/products", storeHandler.IndexProducts)
	api.Get("/u/:slug/catalog-metrics", storeHandler.CatalogMetrics)
	api.Get("/u/:slug/categories", categoryHandler.Index)
	api.Get("/public/stores/reactivate", dormancyHandler.HandlePublicReactivateStore)
	api.Post("/public/stores/reactivate", middleware.AuthRateLimiter(), dormancyHandler.HandlePublicReactivateStoreConfirm)
	api.Get("/stores/reactivate", dormancyHandler.HandlePublicReactivateStore)
	api.Post("/stores/reactivate", middleware.AuthRateLimiter(), dormancyHandler.HandlePublicReactivateStoreConfirm)
	api.Get("/auth/reactivate-store", dormancyHandler.HandlePublicReactivateStore)
	api.Post("/auth/reactivate-store", middleware.AuthRateLimiter(), dormancyHandler.HandlePublicReactivateStoreConfirm)

	// Public Subscription Plans & Payment Webhooks
	api.Get("/domain/resolve", subscriptionHandler.ResolveCustomDomain)
	api.Get("/subscription/plans", subscriptionHandler.GetPlans)
	api.Get("/payments/aulaa/methods", paymentHandler.GetPublicAulaaMethods)
	api.Post("/subscription/verify-coupon", middleware.AuthRateLimiter(), subscriptionHandler.VerifyCoupon)
	api.Post("/auth/verify-coupon", middleware.AuthRateLimiter(), subscriptionHandler.VerifyCoupon)
	api.Post("/webhook/aulaa", paymentHandler.HandleAulaaWebhook)
	api.Post("/webhooks/payment/aulaa", paymentHandler.HandleAulaaWebhook)
	api.Post("/payments/webhook/aulaa", paymentHandler.HandleAulaaWebhook)
	api.Post("/webhook/payment/aulaa", paymentHandler.HandleAulaaWebhook)

	// Public Telemetry & Analytics Tracking (Isolated High-Capacity Rate Limiter, Zero PII)
	api.Post("/analytics/track", middleware.TelemetryRateLimiter(), analyticsHandler.TrackEvent)
	api.Post("/telemetry/search", middleware.TelemetryRateLimiter(), analyticsHandler.TrackSearchEvent)
	api.Post("/client-logs", middleware.PublicSubmissionRateLimiter(), handlers.LogClientError)

	// Public Master Safe Domains (Ecosystem Whitelist) & Master FAQs
	api.Get("/safe-domains", safeDomainHandler.GetPublicSafeDomains)
	api.Get("/public/safe-domains", safeDomainHandler.GetPublicSafeDomains)
	api.Get("/faqs", faqHandler.GetPublicFAQs)
	api.Get("/public/faqs", faqHandler.GetPublicFAQs)

	// Public Showcase & Sponsored Ads Endpoints (Weighted Time-Sliced & 7-Day Trending Velocity)
	api.Get("/showcase/featured", adHandler.GetFeaturedShowcase)
	api.Get("/public/showcase/featured", adHandler.GetFeaturedShowcase)
	api.Get("/showcase/by-sector/:product_type", adHandler.GetSectorShowcase)
	api.Get("/public/showcase/by-sector/:product_type", adHandler.GetSectorShowcase)
	api.Get("/ads/click", adHandler.HandleAdClick)
	api.Get("/public/ads/click", adHandler.HandleAdClick)
	api.Post("/ads/impressions/batch", middleware.TelemetryRateLimiter(), adHandler.RecordImpressionBatch)
	api.Post("/public/ads/impressions/batch", middleware.TelemetryRateLimiter(), adHandler.RecordImpressionBatch)

	// Authentication Endpoints with Rate Limiter
	api.Post("/login", middleware.AuthRateLimiter(), authHandler.Login)
	api.Post("/auth/login", middleware.AuthRateLimiter(), authHandler.Login)
	// Faktor kedua: challenge ditukar menjadi sesi penuh. Endpoint ini TIDAK
	// memakai AuthRequired karena pemanggil belum punya sesi.
	api.Post("/auth/mfa/verify", middleware.AuthRateLimiter(), mfaHandler.VerifyChallenge)
	// Endpoint pendaftaran MFA didaftarkan SEBELUM api.Group("", AuthRequired) agar
	// dapat menerima setup_token berumur pendek milik staf wajib-MFA maupun sesi penuh merchant.
	api.Get("/auth/mfa/status", middleware.AuthOrMFASetupRequired(cfg), mfaHandler.Status)
	api.Post("/auth/mfa/enroll", middleware.AuthRateLimiter(), middleware.AuthOrMFASetupRequired(cfg), mfaHandler.StartEnrollment)
	api.Post("/auth/mfa/confirm", middleware.AuthRateLimiter(), middleware.AuthOrMFASetupRequired(cfg), mfaHandler.ConfirmEnrollment)
	api.Post("/register", middleware.AuthRateLimiter(), authHandler.Register)
	api.Post("/auth/register", middleware.AuthRateLimiter(), authHandler.Register)
	api.Post("/auth/google", middleware.AuthRateLimiter(), authHandler.GoogleAuth)
	api.Post("/auth/clear-google-registration", middleware.AuthRateLimiter(), authHandler.ClearGoogleRegistration)
	api.Post("/auth/send-registration-otp", middleware.AuthRateLimiter(), authHandler.SendRegistrationOTP)
	api.Post("/send-register-otp", middleware.AuthRateLimiter(), authHandler.SendRegistrationOTP)
	api.Post("/auth/verify-registration-otp", middleware.AuthRateLimiter(), authHandler.VerifyRegistrationOTP)
	api.Post("/verify-register-otp", middleware.AuthRateLimiter(), authHandler.VerifyRegistrationOTP)
	api.Post("/auth/forgot-password-request", middleware.AuthRateLimiter(), authHandler.ForgotPasswordRequest)
	api.Post("/forgot-password", middleware.AuthRateLimiter(), authHandler.ForgotPasswordRequest)
	api.Post("/auth/forgot-password-reset", middleware.AuthRateLimiter(), authHandler.ForgotPasswordReset)
	api.Post("/reset-password", middleware.AuthRateLimiter(), authHandler.ForgotPasswordReset)
	// Logout dipasang di luar AuthRequired agar cookie sesi yang sudah kedaluwarsa,
	// dicabut, atau tertahan MFA tetap selalu dibersihkan dari browser.
	api.Post("/logout", middleware.AuthRateLimiter(), authHandler.Logout)
	api.Post("/auth/logout", middleware.AuthRateLimiter(), authHandler.Logout)

	// Public Slug Availability Checking (rate-limited against enumeration)
	api.Get("/check-slug/:slug", middleware.SlugCheckRateLimiter(), storeHandler.CheckSlug)
	api.Get("/check-slug", middleware.SlugCheckRateLimiter(), storeHandler.CheckSlug)

	// Early Email Availability Checking (POST-only anti-enumeration, never GET query PII)
	api.Post("/auth/check-email", middleware.AuthRateLimiter(), authHandler.CheckEmail)
	api.Post("/check-email", middleware.AuthRateLimiter(), authHandler.CheckEmail)
	api.Get("/auth/check-slug/:slug", middleware.SlugCheckRateLimiter(), storeHandler.CheckSlug)
	api.Get("/auth/check-slug", middleware.SlugCheckRateLimiter(), storeHandler.CheckSlug)

	// User Auth-Guarded Endpoints (Requires valid JWT Token — scoped per route)
	authOnly := newScopedGroup(api, middleware.AuthRequired(cfg))
	{
		authOnly.Get("/auth/verify", authHandler.VerifyToken)
		authOnly.Get("/auth/me", authHandler.VerifyToken)
		authOnly.Post("/auth/reauth/google", middleware.AuthRateLimiter(), authHandler.GoogleReauth)
		// Manajemen faktor kedua: penonaktifan wajib sesi penuh aktif (bukan setup_token).
		authOnly.Post("/auth/mfa/disable", middleware.AuthRateLimiter(), mfaHandler.Disable)
		authOnly.Post("/auth/refresh", authHandler.RefreshToken)
		authOnly.Post("/profile", middleware.AuthRateLimiter(), authHandler.UpdateProfile)
		authOnly.Put("/profile", middleware.AuthRateLimiter(), authHandler.UpdateProfile)
		authOnly.Post("/profile/request-password-otp", middleware.AuthRateLimiter(), authHandler.RequestProfilePasswordOTP)
		authOnly.Post("/profile/request-email-otp", middleware.AuthRateLimiter(), authHandler.RequestEmailChangeOTP)

		// Multi-Store User Management
		authOnly.Get("/user/stores", storeHandler.GetMyStores)
		authOnly.Get("/user/stores/check-slug", middleware.SlugCheckRateLimiter(), storeHandler.CheckSlug)
		authOnly.Post("/user/stores", middleware.AuthRateLimiter(), storeHandler.CreateStore)
		authOnly.Post("/user/stores/create", middleware.AuthRateLimiter(), storeHandler.CreateStore)
		authOnly.Post("/user/stores/switch", storeHandler.SwitchStore)

		// Connected Devices & Active Session Management
		authOnly.Get("/user/sessions", sessionHandler.GetSessions)
		authOnly.Post("/user/sessions/:id/revoke", sessionHandler.RevokeSession)
		authOnly.Post("/user/sessions/revoke-others", sessionHandler.RevokeOtherSessions)

		// Danger Zone: Single Store & Entire User Account Deletion
		authOnly.Delete("/stores/:id", middleware.AuthRateLimiter(), storeHandler.DeleteStore)
		authOnly.Post("/stores/:id/delete", middleware.AuthRateLimiter(), storeHandler.DeleteStore)
		authOnly.Delete("/user/account", middleware.AuthRateLimiter(), authHandler.DeleteAccount)
		authOnly.Post("/user/account/delete", middleware.AuthRateLimiter(), authHandler.DeleteAccount)

		// Dynamic Notifications & Real-Time SSE (User-Level Rights: Available during suspension/appeal)
		authOnly.Get("/notifications", notificationHandler.GetNotifications)
		authOnly.Post("/notifications/read-all", notificationHandler.MarkAllAsRead)
		authOnly.Post("/notifications/clear-read", notificationHandler.ClearReadNotifications)
		authOnly.Post("/notifications/ticket", notificationHandler.IssueStreamTicket)
		authOnly.Post("/v1/notifications/ticket", notificationHandler.IssueStreamTicket)
		authOnly.Get("/notifications/stream", notificationHandler.Stream)
		authOnly.Get("/v1/notifications/stream", notificationHandler.Stream)
		authOnly.Get("/v1/notifications", notificationHandler.GetNotifications)
		authOnly.Post("/notifications/:id/read", notificationHandler.MarkAsRead)
		authOnly.Post("/notifications/:id/click", notificationHandler.TrackClick)
		authOnly.Post("/notifications/:id/dismiss", notificationHandler.Dismiss)
		authOnly.Get("/notifications/:id", notificationHandler.GetNotificationByID)
	}

	// Guarded Admin & Merchant Endpoints (Requires JWT Token & Store Ownership — scoped per route)
	guarded := newScopedGroup(api, middleware.AuthRequired(cfg), middleware.StoreOwnerRequired())
	// Guarded Mutation Endpoints (Requires Active/Operational Store - Blocks Banned/Suspended Stores)
	guardedMutations := newScopedGroup(api, middleware.AuthRequired(cfg), middleware.StoreOwnerRequired(), middleware.OperationalStoreRequired())
	{
		// Storage & Cloud Object Endpoints (S3 / MinIO / Local)
		guardedMutations.Post("/storage/upload", storageHandler.Upload)
		guardedMutations.Delete("/storage/file", storageHandler.DeleteFile)

		// CRUD Modern Product & Category
		guardedMutations.Post("/products", productHandler.Store)
		guardedMutations.Put("/products/:id", productHandler.Update)
		guardedMutations.Post("/products/:id/resubmit-review", productHandler.ResubmitForReview)
		guardedMutations.Post("/products/restore-archived", productHandler.RestoreArchived)
		guardedMutations.Delete("/products/:id", productHandler.Destroy)

		guarded.Get("/admin/categories", categoryHandler.Index)
		guardedMutations.Post("/categories", categoryHandler.Store)
		guardedMutations.Put("/categories/:id", categoryHandler.Update)
		guardedMutations.Delete("/categories/:id", categoryHandler.Destroy)

		// Catalog Data Portability & Export
		// Catatan: /api/products/export sudah didaftarkan di atas :id wildcard;
		// route /api/admin/{products,catalog}/export khusus adminApi agar RequireAdmin + MFA + RBAC aktif (AUDIT-HIGH-06).
		guarded.Get("/catalog/export", middleware.ExportRateLimiter(), catalogExportHandler.ExportCatalog)

		// Support Tickets & Live Chat Conversations (with normalized attachments)
		guarded.Get("/support/tickets", supportHandler.ListMyTickets)
		guarded.Get("/support/tickets/:id", supportHandler.GetTicketDetails)
		guarded.Post("/support/tickets", middleware.SupportMutationRateLimiter(), supportHandler.CreateTicket)
		guarded.Post("/support/tickets/:id/reply", middleware.SupportMutationRateLimiter(), supportHandler.ReplyTicket)
		guarded.Post("/support/tickets/:id/mark-read", supportHandler.MarkTicketAsRead)
		guarded.Post("/support/tickets/:id/close", middleware.SupportMutationRateLimiter(), supportHandler.CloseMyTicket)
		guarded.Post("/support/tickets/:id/rating", supportHandler.RateTicket)
		guarded.Get("/support/tickets-ping", supportHandler.GetSupportTicketsPing)
		guarded.Get("/support/attachments/:id", supportHandler.ServeAttachment)

		// Admin Support Moderation, Quick Reply Canned Responses & Collision Detection
		// SECURITY (N-06): rute moderasi support adalah area PLATFORM, bukan area
		// merchant. Sebelumnya 11 rute di bawah ini hanya memakai AuthRequired
		// (grup "guarded"), sehingga merchant yang login bisa membaca seluruh
		// tiket tenant lain, membaca template canned response, dan — dengan
		// header Origin yang sah — MEMBUAT/MENGUBAH/MENGHAPUS template platform.
		// Sudah dibuktikan runtime: POST /api/admin/support/templates -> 201.
		// Kini wajib izin support:tickets:* seperti pada grup adminApi.
		// Support & Helpdesk (platform): seluruh /admin/support/* sudah punya
		// padanan ber-otorisasi di grup adminApi. Pendaftaran di grup "guarded"
		// dihapus — grup itu mensyaratkan StoreOwnerRequired sehingga staf
		// platform tanpa toko tertolak 403 "Toko Anda belum terdaftar."

		// Multi-Tenant Store Settings & Two-Tier Master Data
		guardedMutations.Post("/stores/update", storeHandler.UpdateStore)
		guardedMutations.Post("/stores/upgrade-plan", subscriptionHandler.UpgradePlan)
		guarded.Get("/stores/master-categories", storeHandler.ListMasterCategories)
		guardedMutations.Post("/stores/add-master-option", storeHandler.AddMasterOption)
		guardedMutations.Post("/stores/rename-master-option", storeHandler.RenameMasterOption)
		guardedMutations.Post("/stores/delete-master-option", storeHandler.DeleteMasterOption)
		guardedMutations.Post("/stores/apply-master-preset", storeHandler.ApplyMasterPreset)

		// Multi-Tier Subscription, Quota & Custom Domain Management
		guarded.Get("/subscription/my-quota", subscriptionHandler.GetStoreQuota)
		guardedMutations.Post("/subscription/upgrade", subscriptionHandler.UpgradePlan)
		guardedMutations.Post("/subscription/schedule-downgrade", middleware.AuthRateLimiter(), subscriptionHandler.ScheduleDowngrade)
		guardedMutations.Post("/subscription/cancel-downgrade", middleware.AuthRateLimiter(), subscriptionHandler.CancelDowngrade)
		guardedMutations.Post("/subscription/custom-domain", subscriptionHandler.UpdateCustomDomain)
		guardedMutations.Post("/subscription/custom-domain/verify", middleware.AuthRateLimiter(), subscriptionHandler.VerifyCustomDomain)
		guardedMutations.Delete("/subscription/custom-domain", subscriptionHandler.RemoveCustomDomain)
		guardedMutations.Post("/subscription/order", subscriptionHandler.CreateOrder)
		guardedMutations.Post("/subscription/orders/:id/sync", paymentHandler.SyncOrderStatus)
		guardedMutations.Post("/subscription/orders/:id/cancel", middleware.AuthRateLimiter(), subscriptionHandler.CancelOrder)
		guarded.Get("/subscription/orders", subscriptionHandler.GetOrders)
		guarded.Get("/subscription/orders/:id/proof", subscriptionHandler.GetOrderProof)

		// Merchant Sponsored Ad Campaign Management (Zero-Trust Anti-IDOR)
		guarded.Get("/ads/slots", adHandler.GetAvailableSlots)
		guarded.Get("/ads/campaigns", adHandler.GetMyCampaigns)
		guardedMutations.Post("/ads/campaigns", adHandler.CreateCampaign)
		guardedMutations.Post("/ads/orders/:order_id/proof", adHandler.UploadPaymentProof)
		guardedMutations.Post("/ads/orders/:order_id/sync", paymentHandler.SyncAdOrderStatus)
		guarded.Get("/ads/orders/:order_id/proof", adHandler.AdminGetOrderProof)
		guarded.Get("/ads/campaigns/:id/analytics", adHandler.GetCampaignAnalytics)

		// Merchant Analytics & Store Telemetry
		guarded.Get("/admin/analytics/products", analyticsHandler.GetStoreAnalyticsProducts)
		guarded.Get("/analytics/products", analyticsHandler.GetStoreAnalyticsProducts)
		guarded.Get("/admin/analytics", analyticsHandler.GetStoreAnalytics)
		guarded.Get("/analytics", analyticsHandler.GetStoreAnalytics)
		guarded.Get("/admin/analytics/export", middleware.ExportRateLimiter(), analyticsHandler.ExportStoreAnalytics)
		guarded.Get("/analytics/export", middleware.ExportRateLimiter(), analyticsHandler.ExportStoreAnalytics)

		// Merchant Market Intelligence & Macro Trends (Aggregated, k-anonymity >= 3)
		guarded.Get("/market-intelligence", analyticsHandler.GetMarketIntelligenceSummary)
		guarded.Get("/market-intelligence/summary", analyticsHandler.GetMarketIntelligenceSummary)
		guarded.Get("/market-intelligence/export", middleware.ExportRateLimiter(), analyticsHandler.ExportMarketIntelligenceData)
		guarded.Get("/market-intelligence/trending-keywords", analyticsHandler.GetTrendingKeywords)
		guarded.Get("/market-intelligence/demand-gaps", analyticsHandler.GetDemandGaps)
		guarded.Get("/market-intelligence/price-benchmarks", analyticsHandler.GetCategoryPriceBenchmarks)
		// Settings & Policies
		// SECURITY (N-18): menulis pengaturan platform adalah wewenang "system",
		// bukan merchant. Sebelumnya hanya dijaga StoreOwnerRequired sehingga
		// merchant dapat menulis master settings.
		guardedMutations.Post("/settings",
			middleware.RequirePermission(cfg, "system:settings:manage"), settingHandler.Store)
		guardedMutations.Post("/settings/policies",
			middleware.RequirePermission(cfg, "system:settings:manage"), settingHandler.UpdatePolicy)
		// SECURITY (N-43): policy-audit-logs memuat AdminEmail dan AdminIP internal
		// sehingga hanya boleh diakses oleh staf dengan izin system:settings:manage.
		guarded.Get("/settings/policy-audit-logs",
			middleware.RequirePermission(cfg, "system:settings:manage"), settingHandler.GetPolicyAuditLogs)

		// SECURITY (N-07): rute /reports di grup "guarded" tidak memfilter tenant
		// sama sekali. Terbukti runtime: merchant membaca 26 laporan dari SEMUA
		// toko (termasuk reporter_email/ip/user-agent dan admin_notes internal)
		// serta mengubah status laporan toko lain menjadi "dismissed".
		// Versi ber-otorisasi sudah ada di adminApi dengan compliance:reports:manage;
		// rute duplikat ini dihapus, bukan diberi gate ganda.

		// ===================================================================
		// ARSITEKTUR (Opsi A — pemisahan bidang otorisasi)
		// Rute /admin/* di bawah ini SUDAH ada di grup adminApi (baris ~489)
		// dengan AuthRequired + RequireAdmin + RequirePermission per-rute.
		// Pendaftaran ganda di grup "guarded" (yang mensyaratkan
		// StoreOwnerRequired) membuat Fiber memakai handler PERTAMA — sehingga
		// jalur admin platform justru diwajibkan punya toko katalog.
		// Terbukti runtime: superadmin tanpa toko -> 403 "Toko Anda belum
		// terdaftar." walau Role sudah punya izin. Duplikat dihapus; satu
		// sumber kebenaran ada di adminApi.
		// Dihapus: notifications (5), stores/users search (4), automation (3),
		// audit-logs (1), market-intelligence (2), safe-domains (5),
		// support tickets+templates (11) — seluruhnya duplikat.
		// Dipertahankan di grup ini: /admin/analytics* dan /admin/categories
		// karena memang memakai store_id konteks merchant (lihat komentar
		// "Merchant Analytics" di atas).
		// ===================================================================

		// Store Compliance Status & Strike Acknowledgement (merchant own-store)
		guarded.Get("/stores/compliance", storeHandler.GetStoreComplianceStatus)
		guarded.Post("/stores/compliance/acknowledge-strike", storeHandler.AcknowledgeStoreStrikes)

		// Store Activity Extension (guarded by Auth + StoreOwnerRequired so dormant-suspended stores can self-reactivate;
		// handler rejects moderation_violation / banned / blacklisted stores).
		guarded.Post("/stores/extend-activity", dormancyHandler.HandleExtendStoreActivity)
		guarded.Post("/store/extend-activity", dormancyHandler.HandleExtendStoreActivity)

		// Enterprise Activity Logs (scoped ke toko sendiri — tetap di grup merchant)
		guarded.Get("/activity-logs", activityLogHandler.GetStoreActivityLogs)
		guarded.Get("/activity-logs/summary", activityLogHandler.GetActivitySummary)
		guarded.Get("/activity-logs/export", middleware.ExportRateLimiter(), activityLogHandler.ExportStoreActivityLogs)
	}

	// 8.1 Dedicated Platform Admin API Group (Granular RBAC + Mandatory MFA Protected)
	adminApi := api.Group("/admin", middleware.AuthRequired(cfg), middleware.RequireAdmin(cfg), middleware.RequireMFACompleted(cfg))
	{
		// System Bot & Automation Engine Monitoring & Sandbox
		notificationHandler.RegisterAutomationRoutes(adminApi, cfg)

		// Dynamic Telegram Bot, Group/Topic Routing, & Anti-Spam Transactional Outbox Console
		telegramAdminHandler.RegisterRoutes(adminApi, cfg)

		// Dynamic RBAC Matrix & Staff Management (Superadmin / Staff Governance)
		adminApi.Get("/rbac/me", rbacHandler.GetMyPermissions)
		adminApi.Get("/rbac/matrix", middleware.RequirePermission(cfg, "system:admins:manage"), rbacHandler.GetMatrix)
		adminApi.Post("/rbac/matrix", middleware.RequirePermission(cfg, "system:admins:manage"), rbacHandler.UpdateMatrix)
		adminApi.Get("/rbac/roles", middleware.RequirePermission(cfg, "system:admins:manage"), rbacHandler.GetMatrix)
		adminApi.Post("/rbac/roles", middleware.RequirePermission(cfg, "system:admins:manage"), rbacHandler.CreateRole)
		adminApi.Put("/rbac/roles/:slug", middleware.RequirePermission(cfg, "system:admins:manage"), rbacHandler.UpdateRole)
		adminApi.Delete("/rbac/roles/:slug", middleware.RequirePermission(cfg, "system:admins:manage"), rbacHandler.DeleteRole)
		adminApi.Get("/rbac/staff", middleware.RequirePermission(cfg, "system:admins:manage"), rbacHandler.GetStaff)
		adminApi.Post("/rbac/staff", middleware.RequirePermission(cfg, "system:admins:manage"), rbacHandler.AssignStaff)
		adminApi.Post("/rbac/staff/assign", middleware.RequirePermission(cfg, "system:admins:manage"), rbacHandler.AssignStaff)
		adminApi.Post("/rbac/staff/create", middleware.RequirePermission(cfg, "system:admins:manage"), rbacHandler.CreateStaff)
		adminApi.Post("/rbac/staff/revoke", middleware.RequirePermission(cfg, "system:admins:manage"), rbacHandler.RevokeStaff)
		adminApi.Post("/rbac/staff/:id/revoke", middleware.RequirePermission(cfg, "system:admins:manage"), rbacHandler.RevokeStaff)
		adminApi.Delete("/rbac/staff/:id", middleware.RequirePermission(cfg, "system:admins:manage"), rbacHandler.RevokeStaff)

		// Global Platform Staff MFA Policy Toggle (Superadmin Only)
		adminApi.Post("/security/staff-mfa-policy", middleware.RequirePermission(cfg, "system:admins:manage"), mfaHandler.SetPlatformStaffPolicy)

		// Compliance & Trust / Safety (Satwa & Laporan)
		adminApi.Get("/reports", middleware.RequirePermission(cfg, "compliance:reports:manage"), reportHandler.Index)
		adminApi.Get("/reports/:id", middleware.RequirePermission(cfg, "compliance:reports:manage"), reportHandler.Show)
		adminApi.Put("/reports/:id", middleware.RequirePermission(cfg, "compliance:reports:manage"), reportHandler.UpdateStatus)
		adminApi.Get("/dormancy/metrics", middleware.RequirePermission(cfg, "compliance:dormancy:manage"), dormancyHandler.HandleGetDormancyMetrics)
		adminApi.Get("/superadmin/dormancy/metrics", middleware.RequirePermission(cfg, "compliance:dormancy:manage"), dormancyHandler.HandleGetDormancyMetrics)

		// Support & Helpdesk
		adminApi.Get("/support/tickets", middleware.RequirePermission(cfg, "support:tickets:read"), supportHandler.ListAllTickets)
		adminApi.Get("/support/tickets/:id", middleware.RequirePermission(cfg, "support:tickets:read"), supportHandler.GetAdminTicketDetails)
		adminApi.Post("/support/tickets/:id/reply", middleware.RequirePermission(cfg, "support:tickets:reply"), supportHandler.ReplyAsAdmin)
		adminApi.Put("/support/tickets/:id/assign", middleware.RequirePermission(cfg, "support:tickets:reply"), supportHandler.AssignTicket)
		adminApi.Put("/support/tickets/:id/status", middleware.RequirePermission(cfg, "support:tickets:reply"), supportHandler.UpdateTicketStatus)
		adminApi.Post("/support/tickets/:id/presence", middleware.RequirePermission(cfg, "support:tickets:read"), supportHandler.UpdatePresence)
		adminApi.Get("/support/tickets/:id/presence", middleware.RequirePermission(cfg, "support:tickets:read"), supportHandler.GetPresence)
		adminApi.Get("/support/templates", middleware.RequirePermission(cfg, "support:tickets:read"), supportHandler.ListCannedResponses)
		adminApi.Post("/support/templates", middleware.RequirePermission(cfg, "support:tickets:reply"), supportHandler.CreateCannedResponse)
		adminApi.Put("/support/templates/:id", middleware.RequirePermission(cfg, "support:tickets:reply"), supportHandler.UpdateCannedResponse)
		adminApi.Delete("/support/templates/:id", middleware.RequirePermission(cfg, "support:tickets:reply"), supportHandler.DeleteCannedResponse)
		adminApi.Post("/support/templates/reset-defaults", middleware.RequirePermission(cfg, "support:tickets:reply"), supportHandler.ResetDefaultCannedResponses)
		adminApi.Post("/support/upload", middleware.RequirePermission(cfg, "support:tickets:reply"), storageHandler.Upload)
		adminApi.Post("/storage/upload", middleware.RequireAnyPermission(cfg, "system:settings:manage", "finance:settings:manage", "support:tickets:reply"), storageHandler.Upload)
		adminApi.Delete("/storage/file", middleware.RequireAnyPermission(cfg, "system:settings:manage", "finance:settings:manage", "support:tickets:reply"), storageHandler.DeleteFile)

		// Content & Broadcast
		adminApi.Get("/notifications", middleware.RequirePermission(cfg, "content:broadcast:send"), notificationHandler.SuperadminIndex)
		adminApi.Get("/notifications/:id", middleware.RequirePermission(cfg, "content:broadcast:send"), notificationHandler.SuperadminGetOne)
		adminApi.Post("/notifications/broadcast", middleware.RequirePermission(cfg, "content:broadcast:send"), middleware.BroadcastRateLimiter(), notificationHandler.SuperadminBroadcast)
		adminApi.Put("/notifications/:id", middleware.RequirePermission(cfg, "content:broadcast:send"), notificationHandler.SuperadminUpdate)
		adminApi.Post("/notifications/:id/publish", middleware.RequirePermission(cfg, "content:broadcast:send"), middleware.BroadcastRateLimiter(), notificationHandler.SuperadminPublish)
		adminApi.Post("/notifications/:id/revoke", middleware.RequirePermission(cfg, "content:broadcast:send"), notificationHandler.SuperadminRevoke)
		adminApi.Delete("/notifications/:id", middleware.RequirePermission(cfg, "content:broadcast:send"), notificationHandler.SuperadminDelete)
		adminApi.Get("/stores/search", middleware.RequireAnyPermission(cfg, "content:broadcast:send", "support:tickets:read", "finance:orders:read", "compliance:reports:manage", "system:admins:manage"), notificationHandler.SearchStores)
		adminApi.Get("/users/search", middleware.RequireAnyPermission(cfg, "content:broadcast:send", "support:tickets:read", "finance:orders:read", "compliance:reports:manage", "system:admins:manage"), notificationHandler.SearchUsers)

		// Dedicated Appeals Queue & Atomic Decision Endpoints (#12)
		adminApi.Get("/appeals", middleware.RequireAnyPermission(cfg, "compliance:reports:manage", "compliance:stores:suspend", "support:tickets:read"), supportHandler.AdminListAppeals)
		adminApi.Post("/appeals/:id/decide", middleware.RequirePermission(cfg, "compliance:stores:suspend"), supportHandler.AdminDecideAppeal)

		// Store Management / Directory Catalog Profiles (Server-Side Paginated & Filtered)
		adminApi.Get("/stores", middleware.RequireAnyPermission(cfg, "compliance:reports:manage", "compliance:dormancy:manage", "support:tickets:read", "finance:orders:read", "system:settings:manage"), storeHandler.AdminListStores)
		adminApi.Get("/stores/:id", middleware.RequireAnyPermission(cfg, "compliance:reports:manage", "compliance:dormancy:manage", "support:tickets:read", "finance:orders:read", "system:settings:manage"), storeHandler.AdminGetStoreDetail)
		adminApi.Get("/products/export", middleware.RequireAnyPermission(cfg, "compliance:reports:manage", "audit:logs:read", "system:settings:manage"), middleware.ExportRateLimiter(), catalogExportHandler.ExportProducts)
		adminApi.Get("/catalog/export", middleware.RequireAnyPermission(cfg, "compliance:reports:manage", "audit:logs:read", "system:settings:manage"), middleware.ExportRateLimiter(), catalogExportHandler.ExportCatalog)

		// Monetization, Rekber Syariah & Platform Settings
		// SECURITY (N-12): settings mengubah konfigurasi platform (monetisasi, iklan,
		// kredensial partner) -> wajib izin khusus, bukan sekadar staf platform.
		adminApi.Get("/settings", middleware.RequireAnyPermission(cfg, "system:settings:manage", "finance:settings:manage", "monetization:google:manage"), settingHandler.Index)
		adminApi.Post("/settings", middleware.RequireAnyPermission(cfg, "system:settings:manage", "finance:settings:manage", "monetization:google:manage"), settingHandler.Store)
		adminApi.Get("/monetization/settings", middleware.RequireAnyPermission(cfg, "monetization:google:manage", "system:settings:manage"), settingHandler.GetMonetizationSettings)
		adminApi.Post("/monetization/settings", middleware.RequireAnyPermission(cfg, "monetization:google:manage", "system:settings:manage"), settingHandler.StoreMonetization)
		adminApi.Get("/ads/overview", middleware.RequireAnyPermission(cfg, "monetization:google:manage", "finance:orders:read", "system:settings:manage"), adHandler.AdminGetOverview)
		adminApi.Get("/ads/campaigns/pending", middleware.RequireAnyPermission(cfg, "monetization:google:manage", "finance:orders:read", "finance:orders:manage", "system:settings:manage"), adHandler.GetPendingCampaigns)
		adminApi.Put("/ads/slots/:id", middleware.RequireAnyPermission(cfg, "monetization:google:manage", "system:settings:manage"), adHandler.AdminUpdateSlot)
		adminApi.Post("/ads/orders/:order_id/verify", middleware.RequireAnyPermission(cfg, "finance:orders:manage", "monetization:google:manage", "system:settings:manage"), adHandler.VerifyAdPayment)
		adminApi.Post("/ads/orders/:order_id/sync", middleware.RequireAnyPermission(cfg, "finance:orders:read", "finance:orders:manage", "monetization:google:manage", "system:settings:manage"), paymentHandler.SyncAdOrderStatus)
		adminApi.Get("/ads/orders/:order_id/proof", middleware.RequireAnyPermission(cfg, "finance:orders:read", "finance:orders:manage", "monetization:google:manage", "system:settings:manage"), adHandler.AdminGetOrderProof)
		adminApi.Post("/ads/campaigns/:id/moderate", middleware.RequireAnyPermission(cfg, "monetization:google:manage", "compliance:reports:manage", "system:settings:manage"), adHandler.ModerateCampaign)
		adminApi.Get("/settings/policies", middleware.RequirePermission(cfg, "system:settings:manage"), settingHandler.GetPolicies)
		adminApi.Post("/settings/policies", middleware.RequirePermission(cfg, "system:settings:manage"), settingHandler.UpdatePolicy)
		adminApi.Post("/settings/policies/reset-defaults", middleware.RequirePermission(cfg, "system:settings:manage"), settingHandler.ResetDefaultPolicies)
		adminApi.Get("/settings/policy-audit-logs", middleware.RequirePermission(cfg, "system:settings:manage"), settingHandler.GetPolicyAuditLogs)
		adminApi.Post("/settings/rekber/reset-defaults", middleware.RequirePermission(cfg, "system:settings:manage"), settingHandler.ResetRekberDefaults)
		adminApi.Post("/payments/aulaa/test-connection", middleware.RequireAnyPermission(cfg, "finance:settings:manage", "system:settings:manage"), paymentHandler.TestAulaaConnection)

		// Master Safe Domains (Ecosystem URL Whitelist)
		// SECURITY (N-29): daftar ini adalah whitelist domain tepercaya yang dipakai
		// frontend (safeHref) untuk MEMBUKA tautan tanpa peringatan konfirmasi anti-
		// phishing. Siapa pun yang bisa menulis ke sini bisa menambahkan domain
		// penyerang dan mematikan guard redirect untuk seluruh pengguna platform.
		// Karena itu seluruh mutasi WAJIB memakai izin master settings — bukan
		// sekadar "staf platform". Sebelumnya 5 rute ini terdaftar dua kali tanpa
		// RequirePermission sehingga semua staf (support/content/finance) bisa
		// mengubahnya. Duplikat dihapus, satu sumber kebenaran di sini.
		adminApi.Get("/safe-domains", middleware.RequirePermission(cfg, "system:settings:manage"), safeDomainHandler.GetAdminSafeDomains)
		adminApi.Post("/safe-domains", middleware.RequirePermission(cfg, "system:settings:manage"), safeDomainHandler.CreateSafeDomain)
		adminApi.Put("/safe-domains/:id", middleware.RequirePermission(cfg, "system:settings:manage"), safeDomainHandler.UpdateSafeDomain)
		adminApi.Delete("/safe-domains/:id", middleware.RequirePermission(cfg, "system:settings:manage"), safeDomainHandler.DeleteSafeDomain)
		adminApi.Post("/safe-domains/reset-defaults", middleware.RequirePermission(cfg, "system:settings:manage"), safeDomainHandler.ResetDefaultSafeDomains)

		// Master FAQ Management
		adminApi.Get("/faqs", middleware.RequirePermission(cfg, "system:settings:manage"), faqHandler.GetAdminFAQs)
		adminApi.Post("/faqs", middleware.RequirePermission(cfg, "system:settings:manage"), faqHandler.CreateFAQ)
		adminApi.Put("/faqs/reorder", middleware.RequirePermission(cfg, "system:settings:manage"), faqHandler.ReorderFAQs)
		adminApi.Put("/faqs/:id", middleware.RequirePermission(cfg, "system:settings:manage"), faqHandler.UpdateFAQ)
		adminApi.Delete("/faqs/:id", middleware.RequirePermission(cfg, "system:settings:manage"), faqHandler.DeleteFAQ)
		adminApi.Post("/faqs/reset-defaults", middleware.RequirePermission(cfg, "system:settings:manage"), faqHandler.ResetDefaultFAQs)

		// Finance & Billing
		adminApi.Get("/subscription/plans", middleware.RequireAnyPermission(cfg, "finance:orders:read", "finance:orders:manage", "finance:settings:manage", "system:settings:manage"), subscriptionHandler.AdminListPlans)
		adminApi.Put("/subscription/plans/:code", middleware.RequireAnyPermission(cfg, "finance:settings:manage", "system:settings:manage"), subscriptionHandler.AdminUpdatePlan)
		adminApi.Get("/subscription/orders", middleware.RequireAnyPermission(cfg, "finance:orders:read", "finance:orders:manage", "finance:revenue:read"), subscriptionHandler.AdminListOrders)
		adminApi.Get("/subscription/orders/:id/proof", middleware.RequirePermission(cfg, "finance:orders:read"), subscriptionHandler.GetOrderProof)
		adminApi.Post("/subscription/orders/:id/approve", middleware.RequirePermission(cfg, "finance:orders:manage"), subscriptionHandler.ApproveOrder)
		adminApi.Post("/subscription/orders/:id/reject", middleware.RequirePermission(cfg, "finance:orders:manage"), subscriptionHandler.RejectOrder)
		adminApi.Post("/subscription/orders/:id/sync", middleware.RequireAnyPermission(cfg, "finance:orders:read", "finance:orders:manage"), paymentHandler.SyncOrderStatus)
		adminApi.Put("/subscription/orders/:id", middleware.RequirePermission(cfg, "finance:orders:manage"), subscriptionHandler.AdminUpdateOrder)

		// Coupons & Discounts Management
		adminApi.Get("/coupons", middleware.RequireAnyPermission(cfg, "finance:orders:read", "finance:orders:manage", "finance:settings:manage", "system:settings:manage"), subscriptionHandler.AdminListCoupons)
		adminApi.Post("/coupons", middleware.RequireAnyPermission(cfg, "finance:orders:manage", "finance:settings:manage", "system:settings:manage"), subscriptionHandler.AdminCreateCoupon)
		adminApi.Put("/coupons/:code", middleware.RequireAnyPermission(cfg, "finance:orders:manage", "finance:settings:manage", "system:settings:manage"), subscriptionHandler.AdminUpdateCoupon)
		adminApi.Delete("/coupons/:code", middleware.RequireAnyPermission(cfg, "finance:orders:manage", "finance:settings:manage", "system:settings:manage"), subscriptionHandler.AdminDeleteCoupon)
		adminApi.Post("/coupons/:code/toggle", middleware.RequireAnyPermission(cfg, "finance:orders:manage", "finance:settings:manage", "system:settings:manage"), subscriptionHandler.AdminToggleCoupon)

		// Audit, Observability Metrics & Market Intelligence
		adminApi.Get("/metrics", middleware.RequireAnyPermission(cfg, "system:settings:manage", "audit:logs:read"), metricsHandler.AdminMetrics)
		adminApi.Get("/audit-logs", middleware.RequirePermission(cfg, "audit:logs:read"), activityLogHandler.GetSuperadminAuditLogs)
		adminApi.Get("/audit-logs/verify", middleware.RequirePermission(cfg, "audit:logs:read"), activityLogHandler.VerifySuperadminAuditChain)
		adminApi.Get("/audit-logs/export", middleware.RequirePermission(cfg, "audit:logs:read"), middleware.ExportRateLimiter(), activityLogHandler.ExportSuperadminAuditLogs)
		adminApi.Get("/analytics/overview", middleware.RequireAnyPermission(cfg, "market_intel:manage", "audit:logs:read", "finance:revenue:read", "system:settings:manage"), analyticsHandler.GetGlobalAnalyticsOverview)
		adminApi.Get("/market-intelligence", middleware.RequirePermission(cfg, "market_intel:manage"), analyticsHandler.GetMarketIntelligenceSummary)
		adminApi.Get("/market-intelligence/export", middleware.RequirePermission(cfg, "market_intel:manage"), middleware.ExportRateLimiter(), analyticsHandler.ExportMarketIntelligenceData)
		adminApi.Get("/market-intelligence/trending-keywords", middleware.RequirePermission(cfg, "market_intel:manage"), analyticsHandler.GetTrendingKeywords)
		adminApi.Get("/market-intelligence/demand-gaps", middleware.RequirePermission(cfg, "market_intel:manage"), analyticsHandler.GetDemandGaps)
		adminApi.Get("/market-intelligence/price-benchmarks", middleware.RequirePermission(cfg, "market_intel:manage"), analyticsHandler.GetCategoryPriceBenchmarks)
	}

	// 9. SPA Wildcard Fallback Router for Desktop & Mobile clients
	app.Get("/*", middleware.CustomDomainSPARateLimiter(cfg), spaHandler.ServeSPA)

	return app, supportHandler
}

type cachedPlatformBrandAsset struct {
	sourceKey   string
	contentType string
	body        []byte
	etag        string
	loadedAt    time.Time
}

var (
	platformBrandAssetMu    sync.RWMutex
	platformBrandAssetCache [2]cachedPlatformBrandAsset
)

func serveCachedBrandAsset(c *fiber.Ctx, asset cachedPlatformBrandAsset, cacheControl, cacheStatus string) error {
	c.Set("Content-Type", asset.contentType)
	c.Set("Cache-Control", cacheControl)
	c.Set("ETag", asset.etag)
	c.Set("Vary", "Accept-Encoding")
	c.Set("X-Content-Type-Options", "nosniff")
	c.Set("X-Cache", cacheStatus)
	if match := c.Get("If-None-Match"); match != "" && (match == "*" || strings.Contains(match, asset.etag)) {
		return c.SendStatus(fiber.StatusNotModified)
	}
	return c.Send(asset.body)
}

func loadPlatformBrandAsset(ctx context.Context, cfg *config.Config, storageService storage.StorageService, publicRoot string, chosen string, preferFavicon bool) (cachedPlatformBrandAsset, bool) {
	chosen = strings.TrimSpace(chosen)
	if idx := strings.Index(chosen, "platform/"); idx != -1 && storageService != nil {
		objectKey := strings.TrimLeft(chosen[idx:], "/")
		if !strings.Contains(objectKey, "..") {
			if rc, ct, _, err := storageService.Get(ctx, objectKey); err == nil {
				data, readErr := io.ReadAll(io.LimitReader(rc, 5*1024*1024))
				_ = rc.Close()
				if readErr == nil && len(data) > 0 {
					if ct == "" {
						ct = "image/png"
					}
					sum := sha256.Sum256(data)
					return cachedPlatformBrandAsset{
						sourceKey:   chosen,
						contentType: ct,
						body:        data,
						etag:        `"` + hex.EncodeToString(sum[:8]) + `"`,
						loadedAt:    time.Now(),
					}, true
				}
			}
		}
	}

	desktopDist := ""
	if cfg != nil {
		desktopDist = cfg.DesktopDistDir
	}
	candidates := []string{
		filepath.Join(publicRoot, "logo.png"),
		filepath.Join(desktopDist, "logo.png"),
		filepath.Join(publicRoot, "img", "logo.png"),
		filepath.Join(".", "public", "desktop", "logo.png"),
		filepath.Join(".", "public", "logo.png"),
		filepath.Join("..", "public", "desktop", "logo.png"),
	}
	if preferFavicon {
		candidates = append([]string{
			filepath.Join(publicRoot, "favicon.ico"),
			filepath.Join(".", "public", "favicon.ico"),
		}, candidates...)
	}

	for _, p := range candidates {
		if fi, err := os.Stat(p); err == nil && !fi.IsDir() && fi.Size() > 0 && fi.Size() <= 5*1024*1024 {
			data, readErr := os.ReadFile(p)
			if readErr != nil || len(data) == 0 {
				continue
			}
			ct := "image/png"
			if strings.HasSuffix(strings.ToLower(p), ".ico") {
				ct = "image/x-icon"
			}
			sum := sha256.Sum256(data)
			return cachedPlatformBrandAsset{
				sourceKey:   chosen,
				contentType: ct,
				body:        data,
				etag:        `"` + hex.EncodeToString(sum[:8]) + `"`,
				loadedAt:    time.Now(),
			}, true
		}
	}
	return cachedPlatformBrandAsset{}, false
}

func servePlatformBrandAsset(c *fiber.Ctx, db *gorm.DB, cfg *config.Config, storageService storage.StorageService, publicRoot string, preferFavicon bool) error {
	_, primaryLogoURL, faviconURL := handlers.GetPlatformBrandAssets(db)
	chosen := primaryLogoURL
	if preferFavicon {
		if strings.TrimSpace(faviconURL) != "" {
			chosen = faviconURL
		}
	} else if strings.TrimSpace(chosen) == "" {
		chosen = faviconURL
	}
	chosen = strings.TrimSpace(chosen)

	slot := 0
	if preferFavicon {
		slot = 1
	}
	desktopDist := ""
	if cfg != nil {
		desktopDist = cfg.DesktopDistDir
	}
	cacheKey := fmt.Sprintf("%s|%s|%s", chosen, publicRoot, desktopDist)

	platformBrandAssetMu.RLock()
	cached := platformBrandAssetCache[slot]
	platformBrandAssetMu.RUnlock()
	if len(cached.body) > 0 && cached.sourceKey == cacheKey && time.Since(cached.loadedAt) < 60*time.Second {
		return serveCachedBrandAsset(c, cached, "public, max-age=3600, stale-while-revalidate=86400", "HIT-MEM")
	}

	loaded, ok := loadPlatformBrandAsset(c.Context(), cfg, storageService, publicRoot, chosen, preferFavicon)
	if !ok {
		return c.Status(fiber.StatusNotFound).Send(nil)
	}
	loaded.sourceKey = cacheKey

	platformBrandAssetMu.Lock()
	platformBrandAssetCache[slot] = loaded
	platformBrandAssetMu.Unlock()

	return serveCachedBrandAsset(c, loaded, "public, max-age=3600, stale-while-revalidate=86400", "MISS")
}

func resolveStorageCacheControl(lowerKey string, versionParam string) string {
	if strings.HasPrefix(lowerKey, "platform/payments/qris/") && strings.TrimSpace(versionParam) == "" {
		return "public, max-age=300, must-revalidate"
	}
	return "public, max-age=2592000, immutable"
}
