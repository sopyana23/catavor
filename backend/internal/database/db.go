package database

import (
	"crypto/rand"
	"database/sql"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"

	"github.com/glebarez/sqlite"
	"github.com/rs/zerolog/log"
	"gorm.io/datatypes"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var DB *gorm.DB

// randomSeedPassword menghasilkan password acak kuat untuk akun contoh saat
// instalasi baru (192 bit entropi dari crypto/rand, base64 URL-safe).
func randomSeedPassword() string {
	b := make([]byte, 24)
	if _, err := rand.Read(b); err != nil {
		// Jangan pernah jatuh ke password tetap: gagal keras lebih baik
		// daripada diam-diam membuat admin berkredensial yang bisa ditebak.
		panic("crypto/rand gagal: " + err.Error())
	}
	return base64.RawURLEncoding.EncodeToString(b)
}

// mustAutoMigrate menjalankan AutoMigrate untuk sekelompok tabel pendukung dan
// MENCATAT kegagalannya. Sebelumnya error dibuang (`_ = db.AutoMigrate(...)`),
// sehingga tabel yang gagal dibuat tidak menghasilkan sinyal apa pun: server
// tetap start sehat lalu meledak 500 saat fitur itu dipakai.
//
// Sengaja tidak menghentikan startup: migrasi inti (blok utama) yang bersifat
// fatal, sedangkan tabel pendukung boleh menyusul lewat migrasi manual. Yang
// penting kegagalannya TERLIHAT, bukan senyap.
func mustAutoMigrate(db *gorm.DB, group string, dst ...interface{}) {
	if err := db.AutoMigrate(dst...); err != nil {
		log.Error().
			Err(err).
			Str("group", group).
			Msg("auto-migrate tabel pendukung GAGAL — fitur terkait akan error sampai migrasi manual dijalankan")
	}
}

type gormZerologWriter struct{}

func (gormZerologWriter) Printf(format string, args ...interface{}) {
	msg := strings.TrimSpace(fmt.Sprintf(format, args...))
	if msg == "" {
		return
	}
	log.Warn().Str("component", "gorm").Msg(msg)
}

// When a separate migrator owns DDL, the server must still reject drift before serving traffic.
func verifyRuntimeSchema(db *gorm.DB, appEnv string) error {
	switch appEnv {
	case "production", "prod", "staging":
		issues, err := VerifyProductionSchema(db)
		if err != nil {
			return fmt.Errorf("verifikasi skema runtime: %w", err)
		}
		if len(issues) != 0 {
			return fmt.Errorf("skema runtime belum siap: %s", strings.Join(issues, " | "))
		}
	}
	return nil
}

func configurePostgresPool(pool *sql.DB, appEnv string) {
	maxOpen, maxIdle := 50, 10
	if appEnv == "staging" {
		// Staging shares PostgreSQL with production. Keep four of its 20 role slots free for operations.
		maxOpen, maxIdle = 16, 4
	}
	pool.SetMaxOpenConns(maxOpen)
	pool.SetMaxIdleConns(maxIdle)
	pool.SetConnMaxLifetime(30 * time.Minute)
	pool.SetConnMaxIdleTime(5 * time.Minute)
	log.Info().Int("max_open", maxOpen).Int("max_idle", maxIdle).Msg("PostgreSQL pool configured")
}

func InitDB(cfg *config.Config) (*gorm.DB, error) {
	if cfg == nil {
		return nil, fmt.Errorf("database configuration unavailable")
	}
	dsn := cfg.GetPostgresDSN()

	gormLogLevel := logger.Warn
	if cfg.AppEnv == "local" {
		gormLogLevel = logger.Info
	}
	gormLogger := logger.New(gormZerologWriter{}, logger.Config{
		SlowThreshold:             300 * time.Millisecond,
		LogLevel:                  gormLogLevel,
		IgnoreRecordNotFoundError: true,
		ParameterizedQueries:      cfg.AppEnv != "local",
		Colorful:                  false,
	})

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger: gormLogger,
		NowFunc: func() time.Time {
			return time.Now().UTC()
		},
	})
	if err != nil {
		return nil, fmt.Errorf("failed to connect to PostgreSQL: %w", err)
	}

	sqlDB, err := db.DB()
	if err != nil {
		return nil, fmt.Errorf("failed to get generic database object: %w", err)
	}

	configurePostgresPool(sqlDB, cfg.AppEnv)

	if cfg.SkipDBMigrate || os.Getenv("SKIP_DB_MIGRATE") == "true" {
		if err := verifyRuntimeSchema(db, cfg.AppEnv); err != nil {
			_ = sqlDB.Close()
			return nil, err
		}
		DB = db
		log.Info().Msg("PostgreSQL connected successfully (DB migrations completely SKIPPED via SKIP_DB_MIGRATE)")
		return db, nil
	}

	if !cfg.DBAutoMigrate {
		// AutoMigrate dan seeding dilewati, TETAPI migrasi SQL tetap
		// dijalankan: skema harus tetap terkelola walau AutoMigrate dimatikan.
		// Tanpa ini, deploy dengan DB_AUTO_MIGRATE=false tidak pernah
		// menerima migrasi apa pun dan skema diam-diam tertinggal.
		if err := RunMigrations(db); err != nil {
			return nil, fmt.Errorf("migrasi SQL gagal: %w", err)
		}
		if err := EnsureN60MFASchema(db); err != nil {
			return nil, fmt.Errorf("verifikasi skema N-60 MFA gagal: %w", err)
		}
		seedDefaultPlatformFAQs(db)
		DB = db
		log.Info().Msg("PostgreSQL connected successfully (DB auto-migration and seeders SKIPPED, SQL migrations applied)")
		return db, nil
	}

	if err := BootstrapProductionSchema(db); err != nil {
		return nil, err
	}

	DB = db
	log.Info().Msg("PostgreSQL connected, normalized schemas auto-migrated, and GIN indexes verified successfully")

	// Seed or Import Data from SQLite (hanya pada jalur DB_AUTO_MIGRATE=true)
	seedOrImportFromSQLite(db, cfg.SQLiteSourcePath)
	ensureStoreCategoriesPopulated(db)

	return db, nil
}

// execSchemaDDL mengeksekusi DDL idempoten saat bootstrap dan mencatat peringatan terstruktur
// bila gagal agar error skema tidak pernah tersapu senyap.
func execSchemaDDL(db *gorm.DB, label, stmt string) {
	if err := db.Exec(stmt).Error; err != nil {
		log.Warn().Err(err).Str("ddl_step", label).Msg("Bootstrap DDL statement returned error")
	}
}

// BootstrapProductionSchema membangun seluruh tabel produksi, indeks performa,
// matriks dasar RBAC, kebijakan hukum standar, serta menerapkan seluruh migrasi SQL
// tertanam dan skema N-60 MFA TANPA menyuntikkan akun/toko demo (seedDefaultData).
// Ideal untuk inisialisasi awal database produksi kosong sebelum DB_AUTO_MIGRATE=false.
func BootstrapProductionSchema(db *gorm.DB) error {
	if db == nil {
		return fmt.Errorf("database connection unavailable")
	}
	// Ensure critical security and verification tables exist idempotently
	execSchemaDDL(db, "create_email_verification_otps", `CREATE TABLE IF NOT EXISTS email_verification_otps (
		id BIGSERIAL PRIMARY KEY,
		email VARCHAR(255) NOT NULL,
		otp_hash VARCHAR(255) NOT NULL,
		purpose VARCHAR(50) NOT NULL,
		token VARCHAR(255),
		attempts INT DEFAULT 0,
		expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
		created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
	);`)
	execSchemaDDL(db, "idx_otp_email_purpose", "CREATE INDEX IF NOT EXISTS idx_otp_email_purpose ON email_verification_otps(email, purpose);")
	execSchemaDDL(db, "idx_otp_expires_at", "CREATE INDEX IF NOT EXISTS idx_otp_expires_at ON email_verification_otps(expires_at);")
	if db.Migrator().HasTable("users") {
		execSchemaDDL(db, "users_token_version", "ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INT DEFAULT 1;")
		execSchemaDDL(db, "users_has_custom_password", "ALTER TABLE users ADD COLUMN IF NOT EXISTS has_custom_password BOOLEAN DEFAULT FALSE;")
		execSchemaDDL(db, "users_backfill_custom_password", "UPDATE users SET has_custom_password = TRUE WHERE (google_id IS NULL OR google_id = '') AND has_custom_password = FALSE;")
	}
	if db.Migrator().HasTable("notifications") {
		execSchemaDDL(db, "notifications_resubmit_scope", "UPDATE notifications SET target_type = 'superadmin' WHERE id LIKE 'notif_resubmit_%' AND target_type = 'all';")
	}

	// Idempotent creation for user_sessions table
	execSchemaDDL(db, "create_user_sessions", `CREATE TABLE IF NOT EXISTS user_sessions (
		id BIGSERIAL PRIMARY KEY,
		user_id BIGINT NOT NULL,
		token_id VARCHAR(255) NOT NULL,
		ip_address VARCHAR(100) NOT NULL,
		user_agent TEXT,
		device_name VARCHAR(255) NOT NULL,
		device_type VARCHAR(50) NOT NULL,
		browser VARCHAR(100),
		os VARCHAR(100),
		location VARCHAR(255),
		last_active_at TIMESTAMP WITH TIME ZONE NOT NULL,
		expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
		is_revoked BOOLEAN DEFAULT FALSE,
		revoked_at TIMESTAMP WITH TIME ZONE,
		created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
	);`)
	execSchemaDDL(db, "idx_user_sessions_user_id", "CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);")
	execSchemaDDL(db, "idx_user_sessions_token_id", "CREATE INDEX IF NOT EXISTS idx_user_sessions_token_id ON user_sessions(token_id);")
	execSchemaDDL(db, "idx_user_sessions_last_active", "CREATE INDEX IF NOT EXISTS idx_user_sessions_last_active ON user_sessions(last_active_at);")

	// 1. Run Pre-Migration Checks (Safe table renaming faunas -> products)
	runPreMigrationRenames(db)

	// 2. Auto-Migrate Schemas to PostgreSQL in deterministic topological waves
	// (prevents GORM cyclic relation sort User <-> Store <-> Category <-> Product from referencing uncreated parent tables on fresh PostgreSQL 17)
	migrationWaves := [][]interface{}{
		{
			&models.User{},
			&models.SubscriptionPlan{},
			&models.Setting{},
		},
		{
			&models.Store{},
		},
		{
			&models.Category{},
		},
		{
			&models.UserSession{},
			&models.MFAAuthCompletion{},
			&models.MFAAccountLockout{},
			&models.MFAChallengeFailure{},
			&models.TwoFactorRecoveryTicket{},
			&models.Coupon{},
			&models.CouponRedemption{},
			&models.SubscriptionOrder{},
			&models.Product{},
			&models.ProductImage{},
			&models.ProductVariant{},
			&models.Article{},
			&models.Comment{},
			&models.PolicyVersion{},
			&models.PolicyAuditLog{},
			&models.UserPolicyAgreement{},
			&models.Report{},
			&models.SupportTicket{},
			&models.SupportMessage{},
			&models.SupportAttachment{},
			&models.SupportCannedResponse{},
			&models.HelpArticle{},
			&models.StoreDailyAnalytics{},
			&models.ProductDailyAnalytics{},
			&models.StoreDailyTrafficSource{},
			&models.StoreDailyAudienceMetric{},
			&models.RecentVisitorEvent{},
			&models.SearchAnalytics{},
			&models.SearchDailyRollup{},
			&models.MarketDailyRollup{},
			&models.CategoryPriceBenchmark{},
			&models.B2BAPIKey{},
			&models.Notification{},
			&models.NotificationRead{},
			&models.NotificationRecipient{},
			&models.MasterCategory{},
			&models.MasterPreset{},
			&models.PlatformFAQ{},
			&models.ActivityLog{},
			&models.SafeDomain{},
			&models.BlacklistedSlug{},
			&models.AdSlot{},
			&models.AdCampaign{},
			&models.AdOrder{},
			&models.AdDailyMetric{},
			&models.TelegramBot{},
		},
		{
			&models.TelegramGroup{},
		},
		{
			&models.TelegramTopic{},
		},
		{
			&models.TelegramOutboxLog{},
			&models.DatabaseBackupPolicy{},
			&models.DatabaseBackupRun{},
		},
	}
	for waveIdx, wave := range migrationWaves {
		if err := db.AutoMigrate(wave...); err != nil {
			return fmt.Errorf("failed to auto-migrate PostgreSQL tables (wave %d): %w", waveIdx+1, err)
		}
	}

	// 3. Post-Migration Optimizations & Compatibility VIEWs
	runPostMigrationOptimizations(db)

	// 4. Terapkan migrasi SQL yang ditanam ke binary. Dijalankan SETELAH
	// optimasi pasca-migrasi tetapi SEBELUM seeding akun, karena seed bergantung
	// pada skema final dan deteksi instalasi baru bergantung pada tabel users kosong.
	if err := RunMigrations(db); err != nil {
		return fmt.Errorf("migrasi SQL gagal: %w", err)
	}
	if err := EnsureN60MFASchema(db); err != nil {
		return fmt.Errorf("verifikasi skema N-60 MFA gagal: %w", err)
	}

	seedDefaultSafeDomains(db)
	seedDefaultPolicies(db)
	seedDefaultPlatformFAQs(db)
	ensureStoreCategoriesPopulated(db)

	return nil
}

func seedOrImportFromSQLite(db *gorm.DB, sqlitePath string) {
	var userCount int64
	db.Model(&models.User{}).Count(&userCount)

	if userCount > 0 {
		log.Info().Int64("users", userCount).Msg("PostgreSQL database already initialized with data")
		return
	}

	// Try to import from SQLite if exists
	if _, err := os.Stat(sqlitePath); err == nil {
		log.Info().Str("sqlite_path", sqlitePath).Msg("Importing existing data from SQLite to PostgreSQL...")
		if err := importFromSQLite(db, sqlitePath); err == nil {
			log.Info().Msg("Data imported from SQLite to PostgreSQL successfully!")
			return
		} else {
			log.Warn().Err(err).Msg("SQLite import encountered an issue, falling back to default seeders")
		}
	}

	// Default fallback seeder
	seedDefaultData(db)
}

func importFromSQLite(pgDB *gorm.DB, sqlitePath string) error {
	sqliteDB, err := gorm.Open(sqlite.Open(sqlitePath), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		return err
	}
	if sqlDB, dbErr := sqliteDB.DB(); dbErr == nil {
		defer sqlDB.Close()
	}

	// 1. Import Users
	var sqliteUsers []struct {
		ID                uint
		Name              string
		Email             string
		Password          string
		GoogleID          *string
		IsPasswordChanged bool
		CreatedAt         time.Time
		UpdatedAt         time.Time
	}
	if err := sqliteDB.Table("users").Find(&sqliteUsers).Error; err == nil {
		for _, u := range sqliteUsers {
			user := models.User{
				ID:                u.ID,
				Name:              u.Name,
				Email:             u.Email,
				Password:          u.Password,
				GoogleID:          u.GoogleID,
				IsPasswordChanged: u.IsPasswordChanged,
				CreatedAt:         u.CreatedAt,
				UpdatedAt:         u.UpdatedAt,
			}
			pgDB.Save(&user)
		}
	}

	// 2. Import Stores
	var sqliteStores []struct {
		ID                      uint
		UserID                  uint
		Slug                    string
		StoreTitle              string
		StoreSlogan             string
		PromoBanner             string
		WhatsappNumber          string
		OfficialWebsite         string
		StoreLogoURL            string
		StoreTheme              string
		AboutTitle              string
		AboutSlogan             string
		AboutDescription        string
		AboutCards              string
		AboutLocation           string
		AboutHours              string
		ShowHours               bool
		AboutDisclaimer         string
		SocialLinks             string
		Plan                    string
		PaymentStatus           string
		EnableWADirect          bool
		EnableWARekber          bool
		RegistrationTimezone    string
		MasterClasses           string
		MasterHabitats          string
		MasterStatuses          string
		MasterShippingCoverages string
		CreatedAt               time.Time
		UpdatedAt               time.Time
	}
	if err := sqliteDB.Table("stores").Find(&sqliteStores).Error; err == nil {
		for _, s := range sqliteStores {
			store := models.Store{
				ID:                      s.ID,
				UserID:                  s.UserID,
				Slug:                    s.Slug,
				StoreTitle:              s.StoreTitle,
				StoreSlogan:             s.StoreSlogan,
				PromoBanner:             s.PromoBanner,
				WhatsappNumber:          s.WhatsappNumber,
				OfficialWebsite:         s.OfficialWebsite,
				StoreLogoURL:            s.StoreLogoURL,
				StoreTheme:              s.StoreTheme,
				AboutTitle:              s.AboutTitle,
				AboutSlogan:             s.AboutSlogan,
				AboutDescription:        s.AboutDescription,
				AboutCards:              datatypes.JSON([]byte(s.AboutCards)),
				AboutLocation:           s.AboutLocation,
				AboutHours:              s.AboutHours,
				ShowHours:               s.ShowHours,
				AboutDisclaimer:         s.AboutDisclaimer,
				SocialLinks:             datatypes.JSON([]byte(s.SocialLinks)),
				Plan:                    s.Plan,
				PaymentStatus:           s.PaymentStatus,
				EnableWADirect:          s.EnableWADirect,
				EnableWARekber:          s.EnableWARekber,
				RegistrationTimezone:    s.RegistrationTimezone,
				MasterClasses:           datatypes.JSON([]byte(s.MasterClasses)),
				MasterHabitats:          datatypes.JSON([]byte(s.MasterHabitats)),
				MasterStatuses:          datatypes.JSON([]byte(s.MasterStatuses)),
				MasterShippingCoverages: datatypes.JSON([]byte(s.MasterShippingCoverages)),
				CreatedAt:               s.CreatedAt,
				UpdatedAt:               s.UpdatedAt,
			}
			pgDB.Save(&store)
		}
	}

	// 3. Import Articles, Comments, Settings
	var sqliteSettings []models.Setting
	if err := sqliteDB.Table("settings").Find(&sqliteSettings).Error; err == nil {
		for _, st := range sqliteSettings {
			pgDB.Save(&st)
		}
	}

	var sqliteArticles []models.Article
	if err := sqliteDB.Table("articles").Find(&sqliteArticles).Error; err == nil {
		for _, art := range sqliteArticles {
			pgDB.Save(&art)
		}
	}

	// Reset PostgreSQL auto-increment sequences
	resetSequences(pgDB)

	return nil
}

func runPreMigrationRenames(db *gorm.DB) {
	// Check if 'faunas' is a base table and 'products' does not exist yet
	var faunasTableCount int64
	_ = db.Raw("SELECT count(*) FROM information_schema.tables WHERE table_name = 'faunas' AND table_type = 'BASE TABLE'").Scan(&faunasTableCount).Error

	var productsTableCount int64
	_ = db.Raw("SELECT count(*) FROM information_schema.tables WHERE table_name = 'products'").Scan(&productsTableCount).Error

	if faunasTableCount > 0 && productsTableCount == 0 {
		log.Info().Msg("Executing zero-downtime database migration: Renaming 'faunas' table to 'products'...")
		if err := db.Exec("ALTER TABLE faunas RENAME TO products;").Error; err != nil {
			log.Warn().Err(err).Msg("Failed to rename 'faunas' to 'products'")
		} else {
			log.Info().Msg("Database table 'faunas' successfully renamed to 'products'")
		}
	}

	// Normalisasi penamaan unique constraint master_presets agar AutoMigrate GORM tidak gagal
	_ = db.Exec(`DO $$
	BEGIN
		IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'master_presets_product_type_key') THEN
			ALTER TABLE master_presets RENAME CONSTRAINT master_presets_product_type_key TO uni_master_presets_product_type;
		END IF;
	END $$;`).Error
}

func runPostMigrationOptimizations(db *gorm.DB) {
	// 1. Create Compatibility VIEW 'faunas' pointing to 'products'
	_ = db.Exec("CREATE OR REPLACE VIEW faunas AS SELECT * FROM products;").Error

	// 2. Ensure Schema Columns and High-Performance Indexes on products table
	_ = db.Exec("ALTER TABLE products ADD COLUMN IF NOT EXISTS moderation_status VARCHAR(50) DEFAULT 'none';").Error
	_ = db.Exec("ALTER TABLE products ADD COLUMN IF NOT EXISTS moderation_reason TEXT;").Error
	_ = db.Exec("ALTER TABLE products ADD COLUMN IF NOT EXISTS resubmitted_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE products ADD COLUMN IF NOT EXISTS resubmit_count INT DEFAULT 0;").Error
	_ = db.Exec("ALTER TABLE products ADD COLUMN IF NOT EXISTS archived_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_products_store_active ON products(store_id, is_active);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_products_moderation_status ON products(moderation_status);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_products_type ON products(product_type);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_products_price ON products(store_id, price);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_products_attributes_gin ON products USING GIN (attributes);").Error
	_ = db.Exec("ALTER TABLE products ADD COLUMN IF NOT EXISTS popularity_score BIGINT DEFAULT 0;").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_products_active_views ON products(is_active, view_count DESC);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_products_active_popularity ON products(is_active, popularity_score DESC);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_products_active_type_views ON products(is_active, product_type, view_count DESC);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_products_active_type_popularity ON products(is_active, product_type, popularity_score DESC);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_products_active_wa_clicks ON products(is_active, wa_clicks_count DESC);").Error
	if db.Dialector.Name() == "postgres" {
		_ = db.Exec(`DO $$ BEGIN CREATE EXTENSION IF NOT EXISTS pg_trgm; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;`).Error
		_ = db.Exec(`DO $$ BEGIN
			IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
				CREATE INDEX IF NOT EXISTS idx_products_name_trgm ON products USING GIN (LOWER(name) gin_trgm_ops);
				CREATE INDEX IF NOT EXISTS idx_products_scientific_name_trgm ON products USING GIN (LOWER(scientific_name) gin_trgm_ops);
				CREATE INDEX IF NOT EXISTS idx_products_description_trgm ON products USING GIN (LOWER(description) gin_trgm_ops);
				CREATE INDEX IF NOT EXISTS idx_products_class_trgm ON products USING GIN (LOWER(class) gin_trgm_ops);
			END IF;
		END $$;`).Error
	}

	// 2.1 Ensure Schema Columns and High-Performance Indexes on reports table
	mustAutoMigrate(db, "reports/blacklisted_slugs", &models.Report{}, &models.BlacklistedSlug{})
	_ = db.Exec("ALTER TABLE reports ADD COLUMN IF NOT EXISTS item_type VARCHAR(50);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_reports_item_type ON reports(item_type);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_blacklisted_slugs_slug ON blacklisted_slugs(slug);").Error
	_ = db.Exec("UPDATE reports r SET item_type = p.product_type FROM products p WHERE r.target_type = 'item' AND r.fauna_id = p.id AND (r.item_type IS NULL OR r.item_type = '');").Error

	// 3. Create Support & Help Center Tables, Columns & Indexes
	mustAutoMigrate(db, "support", &models.SupportTicket{}, &models.SupportMessage{}, &models.SupportAttachment{}, &models.HelpArticle{}, &models.SupportCannedResponse{})
	_ = db.Exec("ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS closed_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS reminder_count INT DEFAULT 0;").Error
	_ = db.Exec("ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS sla_due_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS sla_breached BOOLEAN DEFAULT FALSE;").Error
	_ = db.Exec("ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS assigned_agent_id BIGINT;").Error
	_ = db.Exec("ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS rating INT;").Error
	_ = db.Exec("ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS rating_comment TEXT;").Error
	_ = db.Exec("ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS rated_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE support_messages ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE support_attachments ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE support_canned_responses ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_tickets_user_status ON support_tickets(user_id, status);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_tickets_status_prio ON support_tickets(status, priority, last_message_at DESC);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_tickets_sla ON support_tickets(status, sla_due_at, sla_breached);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_tickets_assigned_agent ON support_tickets(assigned_agent_id, status);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_tickets_rating ON support_tickets(rating);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_messages_ticket_date ON support_messages(ticket_id, created_at ASC);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_attachments_message_id ON support_attachments(message_id);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_canned_active_cat ON support_canned_responses(is_active, category, sort_order);").Error
	if db.Dialector.Name() == "postgres" {
		if err := db.Exec("CREATE EXTENSION IF NOT EXISTS pg_trgm;").Error; err == nil {
			_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_tickets_subject_trgm ON support_tickets USING gin (LOWER(subject) gin_trgm_ops);").Error
			_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_tickets_number_trgm ON support_tickets USING gin (LOWER(ticket_number) gin_trgm_ops);").Error
			_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_support_messages_trgm ON support_messages USING gin (LOWER(message) gin_trgm_ops);").Error
		}
	}

	// 4. Ensure Dormancy Tracking Columns & Indexes on Stores Table
	_ = db.Exec("ALTER TABLE stores ADD COLUMN IF NOT EXISTS last_activity_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;").Error
	_ = db.Exec("ALTER TABLE stores ADD COLUMN IF NOT EXISTS dormancy_status VARCHAR(50) DEFAULT 'active';").Error
	_ = db.Exec("ALTER TABLE stores ADD COLUMN IF NOT EXISTS dormancy_warning1_sent_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE stores ADD COLUMN IF NOT EXISTS dormancy_warning2_sent_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE stores ADD COLUMN IF NOT EXISTS dormancy_suspended_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE stores ADD COLUMN IF NOT EXISTS dormancy_banned_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE stores ADD COLUMN IF NOT EXISTS suspension_reason VARCHAR(100) DEFAULT 'none';").Error
	_ = db.Exec("ALTER TABLE stores ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN DEFAULT FALSE;").Error
	_ = db.Exec("ALTER TABLE stores ADD COLUMN IF NOT EXISTS is_blacklisted BOOLEAN DEFAULT FALSE;").Error
	_ = db.Exec("ALTER TABLE stores ADD COLUMN IF NOT EXISTS reactivation_token VARCHAR(128);").Error
	_ = db.Exec("ALTER TABLE stores ADD COLUMN IF NOT EXISTS is_exempt_from_dormancy BOOLEAN DEFAULT FALSE;").Error
	_ = db.Exec("ALTER TABLE stores ADD COLUMN IF NOT EXISTS view_count BIGINT DEFAULT 0;").Error
	_ = db.Exec("ALTER TABLE stores ADD COLUMN IF NOT EXISTS total_actions_count BIGINT DEFAULT 0;").Error
	_ = db.Exec("ALTER TABLE stores ADD COLUMN IF NOT EXISTS primary_product_type VARCHAR(50) DEFAULT 'general';").Error
	_ = db.Exec("ALTER TABLE stores ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT FALSE;").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_stores_dormancy ON stores(plan, dormancy_status, is_exempt_from_dormancy, last_activity_at);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_stores_popularity ON stores(dormancy_status, is_blacklisted, is_suspended, view_count DESC);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_stores_primary_type ON stores(primary_product_type);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_stores_is_featured ON stores(is_featured);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_stores_is_suspended ON stores(is_suspended);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_stores_is_blacklisted ON stores(is_blacklisted);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_stores_reactivation_token ON stores(reactivation_token);").Error
	// 5. Ensure ActivityLog Table, Archive Table & Indexes
	mustAutoMigrate(db, "activity_logs", &models.ActivityLog{})
	mustAutoMigrate(db, "archived_activity_logs", &models.ArchivedActivityLog{})
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_activity_store_created ON activity_logs(store_id, created_at DESC);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at DESC);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_activity_action ON activity_logs(action);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_activity_category ON activity_logs(category);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_activity_role ON activity_logs(actor_role);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_activity_chain_seq ON activity_logs(chain_seq);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_activity_entry_hash ON activity_logs(entry_hash);").Error

	// 6. Ensure RBAC Schema, Permissions & Roles
	_ = db.Exec("ALTER TABLE users ADD COLUMN IF NOT EXISTS platform_role VARCHAR(50) DEFAULT 'merchant';").Error
	_ = db.Exec("ALTER TABLE users ADD COLUMN IF NOT EXISTS is_blacklisted BOOLEAN DEFAULT FALSE;").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_users_platform_role ON users(platform_role);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_users_is_blacklisted ON users(is_blacklisted);").Error
	// SECURITY (N-25): dulu baris ini menaikkan akun ber-email hardcode
	// "admin@catavor.com" menjadi superadmin pada SETIAP boot — eskalasi hak
	// otomatis berbasis alamat email. Siapa pun yang bisa mendaftarkan email
	// tersebut (mis. lewat jalur OAuth yang tidak memverifikasi kepemilikan)
	// akan menjadi superadmin tanpa penugasan. Penugasan role sekarang hanya
	// lewat RBAC (POST /api/admin/rbac/staff) yang tercatat dan dapat dicabut.
	mustAutoMigrate(db, "platform_rbac", &models.PlatformRole{}, &models.PlatformPermission{}, &models.PlatformRolePermission{})
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_platform_roles_slug ON platform_roles(slug);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_platform_permissions_key ON platform_permissions(key);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_platform_permissions_group ON platform_permissions(\"group\");").Error

	// Seed Default RBAC Matrix & Roles
	seedDefaultRBAC(db)

	// 7. Auto-Migrate & Seed Master Safe Domains
	mustAutoMigrate(db, "safe_domains", &models.SafeDomain{})
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_safe_domains_active ON safe_domains(is_active);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_safe_domains_cat ON safe_domains(category);").Error
	seedDefaultSafeDomains(db)

	// 7.1 Auto-Migrate & Index Support Canned Responses
	mustAutoMigrate(db, "support_canned_responses", &models.SupportCannedResponse{})
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_canned_responses_cat ON support_canned_responses(category);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_canned_responses_active ON support_canned_responses(is_active);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_canned_responses_sort ON support_canned_responses(sort_order);").Error

	// 8. Auto-Migrate Automation Logs (Persistent Job History)
	mustAutoMigrate(db, "automation_logs", &models.AutomationLog{})
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_automation_logs_bot_name ON automation_logs(bot_name);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_automation_logs_status ON automation_logs(status);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_automation_logs_created_at ON automation_logs(created_at DESC);").Error

	// 8.1 Auto-Migrate Transactional Outbox Email Queue Jobs
	mustAutoMigrate(db, "email_jobs", &models.EmailJob{})
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_email_jobs_status_retry ON email_jobs (status, next_retry_at);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_email_jobs_recipient ON email_jobs (recipient_email);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_email_jobs_reference ON email_jobs (reference_id);").Error

	// 8.2 Auto-Migrate Email Verification OTP Table & Indexes
	mustAutoMigrate(db, "email_verification_otps", &models.EmailVerificationOTP{})
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_otp_email_purpose ON email_verification_otps(email, purpose);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_otp_expires_at ON email_verification_otps(expires_at);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_otp_token ON email_verification_otps(token);").Error

	// 9. Auto-populate categories from store master_classes if categories table is empty
	ensureStoreCategoriesPopulated(db)

	// 8. Seed Default Help Center Articles if table is empty
	var helpCount int64
	db.Model(&models.HelpArticle{}).Count(&helpCount)
	if helpCount == 0 {
		defaultHelpArticles := []models.HelpArticle{
			{
				Category:    "Memulai Toko",
				Title:       "Panduan Lengkap Membuat & Mengaktifkan Katalog Digital",
				Slug:        "panduan-lengkap-membuat-katalog-digital",
				Content:     "Langkah mudah memulai bisnis di Catavor: 1. Daftar akun merchant gratis. 2. Atur nama toko dan slug unik Anda. 3. Masukkan nomor WhatsApp bisnis untuk menerima pesanan. 4. Unggah produk pertama Anda lengkap dengan foto dan harga promo.",
				SortOrder:   1,
				IsPublished: true,
			},
			{
				Category:    "Pesanan & WhatsApp",
				Title:       "Cara Kerja Fitur Pesan Direct WhatsApp & Rekber",
				Slug:        "cara-kerja-pesan-direct-whatsapp-rekber",
				Content:     "Catavor menyediakan integrasi WhatsApp checkout otomatis. Ketika pembeli menekan tombol 'Pesan via WhatsApp', sistem secara otomatis menyusun format pesan lengkap dengan nama produk, jumlah, varian, dan total harga ke nomor WhatsApp Anda.",
				SortOrder:   2,
				IsPublished: true,
			},
			{
				Category:    "Paket & Pembayaran",
				Title:       "Keuntungan Upgrade ke Akun Pro & Metode Pembayaran",
				Slug:        "keuntungan-upgrade-akun-pro",
				Content:     "Upgrade ke akun Pro untuk membuka fitur eksklusif: Unlimited produk, custom domain, integrasi Google Analytics & Pixel, badge verifikasi toko resmi, serta prioritas dukungan CS 24/7.",
				SortOrder:   3,
				IsPublished: true,
			},
		}
		for _, art := range defaultHelpArticles {
			db.Create(&art)
		}
		log.Info().Msg("Default Help Center articles seeded successfully")
	}

	// 9. Ensure Notification, Recipient & NotificationRead Tables, Columns & Indexes
	mustAutoMigrate(db, "notifications", &models.Notification{}, &models.NotificationRead{}, &models.NotificationRecipient{})
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS target_recipients TEXT;").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS target_plan_code VARCHAR(64);").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS target_name VARCHAR(255);").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS is_broadcast BOOLEAN DEFAULT FALSE;").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS status VARCHAR(24) DEFAULT 'published';").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS published_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS revoked_by BIGINT DEFAULT 0;").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS target_audience_count BIGINT DEFAULT 0;").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(128);").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS detail_content TEXT;").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS action_enabled BOOLEAN DEFAULT FALSE;").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS action_type VARCHAR(32) DEFAULT 'none';").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS link_sub_tab VARCHAR(64);").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS link_mobile_settings_tab VARCHAR(64);").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS action_label VARCHAR(128);").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS action_url VARCHAR(512);").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS retention_hours INT DEFAULT 720;").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS created_by INT DEFAULT 0;").Error
	_ = db.Exec("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE notification_reads ADD COLUMN IF NOT EXISTS clicked_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("DROP INDEX IF EXISTS idx_notifications_expires;").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_notifications_target ON notifications(target_type, target_plan_code, target_id);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_notifications_broadcast ON notifications(is_broadcast, created_at DESC);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_notifications_status_sched ON notifications(status, scheduled_at);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_notif_read_store ON notification_reads(store_id, notification_id);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_notif_read_user ON notification_reads(user_id, notification_id);").Error
	_ = db.Exec("UPDATE notifications SET action_type = 'detail', link_sub_tab = '' WHERE category = 'KEAMANAN' AND (link_sub_tab = 'help' OR action_type = 'navigate');").Error

	// 10. Ensure Product Moderation & Retention Columns
	_ = db.Exec("ALTER TABLE products ADD COLUMN IF NOT EXISTS moderated_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE products ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;").Error
	_ = db.Exec("ALTER TABLE products ADD COLUMN IF NOT EXISTS moderation_reason TEXT;").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_products_moderation ON products(moderation_status, moderated_at);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_products_deleted_at ON products(deleted_at);").Error

	// 10.1 Ensure Reports Universal Product ID & Indexes
	_ = db.Exec("ALTER TABLE reports ADD COLUMN IF NOT EXISTS product_id BIGINT;").Error
	_ = db.Exec("UPDATE reports SET product_id = fauna_id WHERE product_id IS NULL AND fauna_id IS NOT NULL;").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_reports_product_id ON reports(product_id);").Error

	// 10.2 Ensure Search Analytics & Market Intelligence Indexes
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_search_clean_kw ON search_analytics(clean_keyword);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_search_zero_date ON search_analytics(is_zero_result, date);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_search_rollup_vol ON search_daily_rollups(date, search_volume DESC);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_search_zero_vol ON search_daily_rollups(date, zero_result_count DESC);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_market_rollup_type_date ON market_daily_rollups(product_type, date DESC);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_price_bench_cat ON category_price_benchmarks(category_name, date DESC);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_prod_analytics_date_type_views ON product_daily_analytics(date, product_type, views DESC);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_prod_analytics_date_views ON product_daily_analytics(date, views DESC);").Error
	_ = db.Exec("CREATE INDEX IF NOT EXISTS idx_prod_analytics_date_actions ON product_daily_analytics(date, total_actions DESC);").Error

	// 11. Seed Default Support Canned Responses if table is empty
	var cannedCount int64
	db.Model(&models.SupportCannedResponse{}).Count(&cannedCount)
	if cannedCount == 0 {
		seedDefaultCannedResponses(db)
		log.Info().Msg("Default Support Canned Responses seeded successfully")
	}
}

func seedDefaultCannedResponses(db *gorm.DB) {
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

func seedDefaultRBAC(db *gorm.DB) {
	// 0. Clean up deprecated & orphan permissions
	db.Exec("DELETE FROM platform_role_permissions WHERE permission_id IN (SELECT id FROM platform_permissions WHERE key IN ('content:articles:manage', 'content:comments:moderate', 'support:help_articles:manage'))")
	db.Exec("DELETE FROM platform_permissions WHERE key IN ('content:articles:manage', 'content:comments:moderate', 'support:help_articles:manage')")

	// 1. Seed Granular Permissions if not exists
	defaultPermissions := []models.PlatformPermission{
		// Compliance & Trust
		{Key: "compliance:reports:manage", Group: "compliance", Name: "Kelola Laporan Toko", Description: "Meninjau laporan penipuan, pelanggaran toko, dan komoditas katalog terlarang"},
		{Key: "compliance:stores:suspend", Group: "compliance", Name: "Bekukan / Pulihkan Toko", Description: "Membekukan toko yang melanggar atau memulihkan toko yang ditangguhkan"},
		{Key: "compliance:dormancy:manage", Group: "compliance", Name: "Kelola Dormansi Toko", Description: "Meninjau metrik dormansi dan memicu sanksi atau perpanjangan akun"},

		// Support & Helpdesk
		{Key: "support:tickets:read", Group: "support", Name: "Lihat Tiket Bantuan", Description: "Melihat daftar antrean tiket dan riwayat percakapan pelanggan"},
		{Key: "support:tickets:reply", Group: "support", Name: "Balas Tiket Bantuan", Description: "Mengirimkan jawaban tiket atau menambahkan catatan internal CS"},

		// Finance & Billing
		{Key: "finance:orders:read", Group: "finance", Name: "Lihat Order Langganan", Description: "Melihat daftar pesanan langganan dan status invoice"},
		{Key: "finance:orders:manage", Group: "finance", Name: "Validasi Pembayaran Langganan", Description: "Mengonfirmasi aktivasi langganan manual dan memproses refund"},
		{Key: "finance:settings:manage", Group: "finance", Name: "Kelola Konfigurasi Pembayaran", Description: "Mengatur gateway Aulaa, QRIS manual, dan mode pemeliharaan pembayaran"},
		{Key: "finance:revenue:read", Group: "finance", Name: "Lihat Laporan Finansial", Description: "Melihat analitik omzet platform, MRR, dan konversi paket Pro"},

		// Content & Marketing
		{Key: "content:broadcast:send", Group: "content", Name: "Kirim Siaran Notifikasi", Description: "Mengirim notifikasi broadcast sistem ke seluruh merchant"},

		// Monetization & Analytics Integration
		{Key: "monetization:google:manage", Group: "monetization", Name: "Kelola Monetisasi & Integrasi Google", Description: "Mengatur Google AdSense (Slot & ads.txt) dan Google Analytics (GA4) platform"},

		// Audit & Market Intelligence
		{Key: "audit:logs:read", Group: "audit", Name: "Lihat System Audit Logs", Description: "Melihat jejak audit trail seluruh aktivitas platform"},
		{Key: "market_intel:manage", Group: "audit", Name: "Kelola Riset Pasar & DaaS", Description: "Mengonfigurasi dan mengekspor dataset makro riset pasar"},

		// System Administration & Automation
		{Key: "system:admins:manage", Group: "system", Name: "Kelola Staf & Role RBAC", Description: "Mengatur akun staf admin, penugasan role, dan matriks izin dinamis"},
		{Key: "system:settings:manage", Group: "system", Name: "Kelola Master Pengaturan", Description: "Mengubah konfigurasi platform, integrasi pihak ketiga, dan Google AdSense"},
		{Key: "system:automation:manage", Group: "system", Name: "Kelola Bot & Mesin Otomatisasi", Description: "Memantau status worker, memicu eksekusi manual, konfigurasi bot, dan uji coba sandbox"},
		{Key: "system:automation:view", Group: "system", Name: "Lihat Status Bot & Otomatisasi", Description: "Melihat status kesehatan worker, cron daemon, dan histori eksekusi bot"},
	}

	permMap := make(map[string]uint)
	for _, p := range defaultPermissions {
		var existing models.PlatformPermission
		if err := db.Where("key = ?", p.Key).First(&existing).Error; err != nil {
			db.Create(&p)
			permMap[p.Key] = p.ID
		} else {
			existing.Name = p.Name
			existing.Group = p.Group
			existing.Description = p.Description
			db.Save(&existing)
			permMap[p.Key] = existing.ID
		}
	}

	// 8. Seed Standard Platform Roles with Default Permissions
	defaultRoles := []struct {
		Slug        string
		Name        string
		Description string
		IsSystem    bool
		PermKeys    []string
	}{
		{
			Slug:        "superadmin",
			Name:        "Super Administrator",
			Description: "Akses penuh tanpa batas ke seluruh modul, konfigurasi keamanan, dan data platform",
			IsSystem:    true,
			PermKeys:    []string{}, // Superadmin bypasses check automatically
		},
		{
			Slug:        "compliance",
			Name:        "Trust & Compliance",
			Description: "Investigasi laporan pelanggaran masyarakat, kepatuhan katalog multi-tipe, dan dormansi toko",
			IsSystem:    true,
			PermKeys: []string{
				"compliance:reports:manage",
				"compliance:dormancy:manage",
			},
		},
		{
			Slug:        "support",
			Name:        "Customer Support Specialist",
			Description: "Penanganan tiket merchant, mediasi pembeli, dan respons cepat CS",
			IsSystem:    true,
			PermKeys: []string{
				"support:tickets:read",
				"support:tickets:reply",
			},
		},
		{
			Slug:        "finance",
			Name:        "Finance & Billing Administrator",
			Description: "Verifikasi pembayaran langganan, aktivasi paket, dan laporan omzet",
			IsSystem:    true,
			PermKeys: []string{
				"finance:orders:read",
				"finance:orders:manage",
				"finance:settings:manage",
				"finance:revenue:read",
			},
		},
		{
			Slug:        "content",
			Name:        "Content & Marketing Specialist",
			Description: "Siaran notifikasi massal, pengelolaan Google AdSense dan integrasi analitik platform",
			IsSystem:    true,
			PermKeys: []string{
				"content:broadcast:send",
				"monetization:google:manage",
			},
		},
	}

	for _, rc := range defaultRoles {
		var role models.PlatformRole
		if err := db.Where("slug = ?", rc.Slug).First(&role).Error; err != nil {
			role = models.PlatformRole{
				Slug:        rc.Slug,
				Name:        rc.Name,
				Description: rc.Description,
				IsSystem:    rc.IsSystem,
			}
			db.Create(&role)

			// Seed Initial Role-Permission mappings
			for _, pk := range rc.PermKeys {
				if permID, ok := permMap[pk]; ok {
					rp := models.PlatformRolePermission{
						RoleID:       role.ID,
						PermissionID: permID,
					}
					db.Create(&rp)
				}
			}
		}
	}

	log.Info().Msg("Default RBAC Roles, Permissions, and Mappings verified successfully")
}

func resetSequences(db *gorm.DB) {
	tables := []string{
		"users", "stores", "subscription_plans", "subscription_orders", "products", "categories", "product_images", "product_variants",
		"articles", "comments", "settings", "policy_versions", "policy_audit_logs", "reports",
		"support_tickets", "support_messages", "support_attachments", "help_articles",
	}
	for _, tbl := range tables {
		_ = db.Exec(fmt.Sprintf("SELECT setval(pg_get_serial_sequence('%s', 'id'), coalesce(max(id),0) + 1, false) FROM %s;", tbl, tbl)).Error
	}
}

// seedDefaultData membuat data contoh saat database KOSONG (instalasi baru).
//
// SECURITY (N-25): akun admin contoh dulu memakai email hardcode
// "admin@catavor.com" dengan password literal "password", sementara boot
// menaikkannya menjadi superadmin otomatis. Kombinasi itu berarti setiap
// instalasi baru punya superadmin dengan kredensial yang dapat ditebak.
// Sekarang password dibuat acak dan dicetak sekali ke log; pengguna wajib
// menggantinya lewat alur ganti-password saat login pertama.
func seedDefaultData(db *gorm.DB) {
	adminUser := models.User{
		Name:              "Administrator",
		Email:             "admin@catavor.local",
		IsPasswordChanged: false,
	}
	initialPassword := randomSeedPassword()
	_ = adminUser.SetPassword(initialPassword)
	if err := db.Create(&adminUser).Error; err == nil {
		isLocal := config.AppConfig == nil || config.AppConfig.AppEnv == "" || config.AppConfig.AppEnv == "local" || config.AppConfig.AppEnv == "development"
		if isLocal {
			log.Warn().
				Str("email", adminUser.Email).
				Str("password_sementara", initialPassword).
				Msg("Akun administrator awal dibuat dengan password acak (mode lokal) — ganti segera setelah login pertama")
		} else {
			log.Warn().
				Str("email", adminUser.Email).
				Msg("Akun administrator awal dibuat dengan password acak terenkripsi — password tidak dicetak ke log produksi; gunakan reset kredensial terotorisasi")
		}
	}

	defaultClasses, _ := json.Marshal([]string{"Pakaian & Busana", "Aksesoris & Fashion", "Gadget & Elektronik", "Kebutuhan Rumah Tangga", "Kerajinan Tangan"})
	defaultHabitats, _ := json.Marshal([]string{"Item Baru (Ready Stock)", "Pre-Order (PO)", "Varian Koleksi Khusus"})
	defaultStatuses, _ := json.Marshal([]string{"Tersedia (Ready Stock)", "Habis (Sold Out)", "Stok Terbatas (Limited)"})
	defaultShipping, _ := json.Marshal([]string{"Bisa Kirim Seluruh Indonesia", "Jabodetabek Saja", "Ambil Sendiri di Toko"})

	store := models.Store{
		UserID:                  adminUser.ID,
		Slug:                    "adidas",
		StoreTitle:              "Adidas Store",
		StoreSlogan:             "Official Digital Catalog & Multi-Channel Commerce",
		WhatsappNumber:          "081234567890",
		Plan:                    "pro",
		PaymentStatus:           "paid",
		StoreTheme:              "navy",
		MasterClasses:           datatypes.JSON(defaultClasses),
		MasterHabitats:          datatypes.JSON(defaultHabitats),
		MasterStatuses:          datatypes.JSON(defaultStatuses),
		MasterShippingCoverages: datatypes.JSON(defaultShipping),
	}
	db.Create(&store)

	var classList []string
	if err := json.Unmarshal(defaultClasses, &classList); err == nil {
		for idx, cName := range classList {
			cName = strings.TrimSpace(cName)
			if cName != "" {
				slug := strings.ToLower(cName)
				slug = strings.ReplaceAll(slug, " & ", "-")
				slug = strings.ReplaceAll(slug, " ", "-")
				cat := models.Category{
					StoreID:     store.ID,
					Name:        cName,
					Slug:        slug,
					ProductType: "physical",
					SortOrder:   idx,
					IsActive:    true,
				}
				db.Create(&cat)
			}
		}
	}

	log.Info().Msg("Default Catavor admin, adidas store, and initial categories created")
}

func seedDefaultSafeDomains(db *gorm.DB) {
	var count int64
	db.Model(&models.SafeDomain{}).Count(&count)
	if count > 0 {
		return
	}

	defaults := []models.SafeDomain{
		{Domain: "catavor.com", Category: "Platform", Description: "Platform Utama Catavor", IsActive: true, IsSystem: true, CreatedBy: "System"},
		{Domain: "catavor.id", Category: "Platform", Description: "Domain Ekosistem Catavor Indonesia", IsActive: true, IsSystem: true, CreatedBy: "System"},
		{Domain: "localhost", Category: "Platform", Description: "Localhost Development Server", IsActive: true, IsSystem: true, CreatedBy: "System"},
	}

	for _, d := range defaults {
		db.Create(&d)
	}
	log.Info().Int("count", len(defaults)).Msg("Master Safe Domains seeded successfully")
}

func seedDefaultPolicies(db *gorm.DB) {
	if err := SeedPlatformPolicies(db, false); err != nil {
		log.Error().Err(err).Msg("Failed to seed default platform policies")
		return
	}
	log.Info().Msg("Default legal platform policies (6 Pillars) seeded/verified successfully")
}

func ensureStoreCategoriesPopulated(db *gorm.DB) {
	var catCount int64
	db.Model(&models.Category{}).Count(&catCount)
	if catCount > 0 {
		return
	}

	var stores []models.Store
	if err := db.Find(&stores).Error; err == nil {
		for _, st := range stores {
			if len(st.MasterClasses) > 0 {
				var classNames []string
				if err := json.Unmarshal(st.MasterClasses, &classNames); err == nil {
					for idx, cName := range classNames {
						cName = strings.TrimSpace(cName)
						if cName != "" {
							slug := strings.ToLower(cName)
							slug = strings.ReplaceAll(slug, " & ", "-")
							slug = strings.ReplaceAll(slug, " ", "-")
							slug = strings.ReplaceAll(slug, "/", "-")
							cat := models.Category{
								StoreID:     st.ID,
								Name:        cName,
								Slug:        slug,
								ProductType: "physical",
								SortOrder:   idx,
								IsActive:    true,
							}
							db.Create(&cat)
						}
					}
				}
			}
		}
		log.Info().Msg("Auto-populated categories table from store master_classes")
	}
}
