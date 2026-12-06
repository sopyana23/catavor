package database

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"

	"github.com/alicebob/miniredis/v2"
	"github.com/glebarez/sqlite"
	"github.com/redis/go-redis/v9"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestW8_Database_NilGuardsAndFAQDefaults(t *testing.T) {
	if _, err := InitDB(nil); err == nil {
		t.Fatal("InitDB(nil) must return error")
	}
	if err := BootstrapProductionSchema(nil); err == nil {
		t.Fatal("BootstrapProductionSchema(nil) must return error")
	}
	if err := RunMigrations(nil); err == nil {
		t.Fatal("RunMigrations(nil) must return error")
	}
	if err := runMigrations(nil, nil); err == nil {
		t.Fatal("runMigrations(nil, nil) must return error")
	}
	if err := EnsureN60MFASchema(nil); err == nil {
		t.Fatal("EnsureN60MFASchema(nil) must return error")
	}
	if _, err := VerifyProductionSchema(nil); err == nil {
		t.Fatal("VerifyProductionSchema(nil) must return error")
	}

	// Nil DB safe no-op
	seedDefaultPlatformFAQs(nil)

	// gormZerologWriter empty & formatted messages
	var w gormZerologWriter
	w.Printf("")
	w.Printf("   ")
	w.Printf("gorm diagnostic %d", 42)

	// In-memory SQLite FAQ default seeding + idempotency
	db, err := gorm.Open(sqlite.Open("file:w8_faq_defaults?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if sqlDB, err := db.DB(); err == nil {
		t.Cleanup(func() { _ = sqlDB.Close() })
	}

	// Before table exists -> Count fails gracefully without panic
	seedDefaultPlatformFAQs(db)

	if err := db.AutoMigrate(&models.PlatformFAQ{}); err != nil {
		t.Fatalf("automigrate PlatformFAQ: %v", err)
	}
	seedDefaultPlatformFAQs(db)
	var count1 int64
	db.Model(&models.PlatformFAQ{}).Count(&count1)
	if int(count1) != len(DefaultPlatformFAQs()) {
		t.Fatalf("expected %d seeded FAQs, got %d", len(DefaultPlatformFAQs()), count1)
	}
	// Second call is idempotent no-op
	seedDefaultPlatformFAQs(db)
	var count2 int64
	db.Model(&models.PlatformFAQ{}).Count(&count2)
	if count2 != count1 {
		t.Fatalf("expected idempotent FAQ count %d, got %d", count1, count2)
	}
}

func TestW8_Redis_MemorySweepsEvictionViewsSaltLocksAndPubSub(t *testing.T) {
	clearMemoryMaps := func() {
		memoryLoginFailures.Range(func(k, _ interface{}) bool {
			memoryLoginFailures.Delete(k)
			return true
		})
		memoryTokenBlacklist.Range(func(k, _ interface{}) bool {
			memoryTokenBlacklist.Delete(k)
			return true
		})
	}
	clearMemoryMaps()
	t.Cleanup(clearMemoryMaps)

	now := time.Now()

	// 1. storeMemoryLoginFailure periodic sweep + oldest-expiry eviction above maxMemoryLoginFailures
	memoryLoginFailures.Store("expired-a@test", loginFailureRecord{Count: 1, ExpiresAt: now.Add(-time.Minute)})
	memoryLoginFailures.Store("wrong-type", "invalid")
	for i := 0; i < maxMemoryLoginFailures+3; i++ {
		memoryLoginFailures.Store(
			fmt.Sprintf("u%05d@test", i),
			loginFailureRecord{Count: 1, ExpiresAt: now.Add(time.Duration(i+1) * time.Second)},
		)
	}
	memoryLoginFailureSeq.Store(127)
	storeMemoryLoginFailure("trigger@test", loginFailureRecord{Count: 1, ExpiresAt: now.Add(24 * time.Hour)}, now)

	if _, ok := memoryLoginFailures.Load("expired-a@test"); ok {
		t.Fatal("expected expired login failure swept")
	}
	if _, ok := memoryLoginFailures.Load("wrong-type"); ok {
		t.Fatal("expected wrong-type login failure removed")
	}
	if _, ok := memoryLoginFailures.Load("u00000@test"); ok {
		t.Fatal("expected oldest login failure u00000@test evicted")
	}
	activeCount := 0
	memoryLoginFailures.Range(func(_, _ interface{}) bool {
		activeCount++
		return true
	})
	if activeCount != maxMemoryLoginFailures {
		t.Fatalf("expected activeCount=%d after eviction, got %d", maxMemoryLoginFailures, activeCount)
	}
	clearMemoryMaps()

	// 2. storeMemoryBlacklistEntry periodic sweep + time.Time legacy handling in IsTokenBlacklisted
	useNoRedis(t)
	memoryTokenBlacklist.Store("jti-exp-struct", tokenBlacklistEntry{effectiveAt: now.Add(-2 * time.Minute), expiresAt: now.Add(-time.Minute)})
	memoryTokenBlacklist.Store("jti-exp-time", now.Add(-time.Minute))
	memoryTokenBlacklist.Store("jti-active-time", now.Add(5*time.Minute))
	blacklistStoreSequence.Store(127)
	storeMemoryBlacklistEntry("jti-trigger", tokenBlacklistEntry{effectiveAt: now, expiresAt: now.Add(5 * time.Minute)}, now)

	if _, ok := memoryTokenBlacklist.Load("jti-exp-struct"); ok {
		t.Fatal("expected expired struct entry swept")
	}
	if _, ok := memoryTokenBlacklist.Load("jti-exp-time"); ok {
		t.Fatal("expected expired time.Time entry swept")
	}
	if !IsTokenBlacklisted("jti-active-time") {
		t.Fatal("expected active legacy time.Time entry treated as blacklisted")
	}
	// Expired legacy time.Time directly read by IsTokenBlacklisted deletes itself
	memoryTokenBlacklist.Store("jti-exp-time-direct", now.Add(-time.Second))
	if IsTokenBlacklisted("jti-exp-time-direct") {
		t.Fatal("expected expired legacy time.Time to return false")
	}

	// 3. No-Redis guards across caches, views, salt, locks, cooldown
	if v, ok := GetPublicFAQsCache(nil); ok || v != "" {
		t.Fatalf("GetPublicFAQsCache no-redis = (%q,%v)", v, ok)
	}
	SetPublicFAQsCache(nil, "[]", 0)
	InvalidatePublicFAQsCache(nil)
	if v, ok := GetPublicSettingsCache(nil); ok || v != "" {
		t.Fatalf("GetPublicSettingsCache no-redis = (%q,%v)", v, ok)
	}
	SetPublicSettingsCache(nil, "{}", 0)
	InvalidatePublicSettingsCache(nil)
	if v, ok := GetFeaturedStoresCache(nil, "p1"); ok || v != "" {
		t.Fatalf("GetFeaturedStoresCache no-redis = (%q,%v)", v, ok)
	}
	SetFeaturedStoresCache(nil, "", "[]", 0)
	SetFeaturedStoresCache(nil, "p1", "[]", 0)
	InvalidateFeaturedStoresCache(nil)
	if v, ok := GetPublicProductsListCache(nil, ""); ok || v != "" {
		t.Fatalf("GetPublicProductsListCache empty = (%q,%v)", v, ok)
	}
	SetPublicProductsListCache(nil, "", "[]", 0)
	if a, hit := GetCustomDomainTLSAskCache(nil, "shop.test"); a || hit {
		t.Fatalf("GetCustomDomainTLSAskCache no-redis = (%v,%v)", a, hit)
	}
	SetCustomDomainTLSAskCache(nil, "", true, 0)
	InvalidateReportMetricsCache(nil)
	InvalidateStoreProductsCache(nil, 0)
	InvalidateStoreCategoriesCache(nil, 0)
	if BufferProductViewIncrement(nil, 10) {
		t.Fatal("expected BufferProductViewIncrement false without redis")
	}
	if deltas, err := DrainProductViewDeltas(nil); err != nil || deltas != nil {
		t.Fatalf("DrainProductViewDeltas no-redis = (%v,%v)", deltas, err)
	}
	RestoreProductViewDeltas(nil, map[uint]int64{1: 2})
	if salt, ok := GetOrInitDailyTelemetrySalt(nil, "2026-12-06", 0); ok || salt != nil {
		t.Fatalf("GetOrInitDailyTelemetrySalt no-redis = (%v,%v)", salt, ok)
	}
	if acq, err := TryAcquireDistributedLock(nil, "lock:w8", "tok1", 0); err == nil || acq {
		t.Fatalf("TryAcquireDistributedLock no-redis = (%v,%v)", acq, err)
	}
	ReleaseDistributedLock(nil, "lock:w8", "tok1")
	if acq, used := AcquireCooldownKey(nil, "cool:w8", time.Minute); acq || used {
		t.Fatalf("AcquireCooldownKey no-redis = (%v,%v)", acq, used)
	}

	// 4. MiniRedis live coverage
	mr := useMiniRedis(t)

	// Redis blacklist formats: "after:<future>", "after:<past>", "after:bad", "after_ms:bad", unknown
	_ = mr.Set("jwt:blacklist:after-future", fmt.Sprintf("after:%d", time.Now().Add(time.Hour).Unix()))
	if IsTokenBlacklisted("after-future") {
		t.Fatal("after:<future> must still be in grace period")
	}
	_ = mr.Set("jwt:blacklist:after-past", fmt.Sprintf("after:%d", time.Now().Add(-time.Minute).Unix()))
	if !IsTokenBlacklisted("after-past") {
		t.Fatal("after:<past> must be blacklisted")
	}
	_ = mr.Set("jwt:blacklist:after-bad", "after:notanint")
	if !IsTokenBlacklisted("after-bad") {
		t.Fatal("malformed after: must fail closed (blacklisted)")
	}
	_ = mr.Set("jwt:blacklist:afterms-bad", "after_ms:notanint")
	if !IsTokenBlacklisted("afterms-bad") {
		t.Fatal("malformed after_ms: must fail closed (blacklisted)")
	}
	_ = mr.Set("jwt:blacklist:unknown-val", "revoked-by-admin")
	if !IsTokenBlacklisted("unknown-val") {
		t.Fatal("unknown non-empty blacklist value must fail closed")
	}

	// Public FAQs, Settings, Featured Stores, Public Products, TLS Ask, Report Metrics
	SetPublicFAQsCache(nil, `[{"q":"hi"}]`, 0)
	if v, ok := GetPublicFAQsCache(nil); !ok || v != `[{"q":"hi"}]` {
		t.Fatalf("GetPublicFAQsCache = (%q,%v)", v, ok)
	}
	InvalidatePublicFAQsCache(nil)
	if _, ok := GetPublicFAQsCache(nil); ok {
		t.Fatal("expected PublicFAQsCache invalidated")
	}

	SetPublicSettingsCache(nil, `{"brand":"Catavor"}`, 0)
	if v, ok := GetPublicSettingsCache(nil); !ok || v != `{"brand":"Catavor"}` {
		t.Fatalf("GetPublicSettingsCache = (%q,%v)", v, ok)
	}
	InvalidatePublicSettingsCache(nil)

	SetFeaturedStoresCache(nil, "home", `[{"id":1}]`, 0)
	if v, ok := GetFeaturedStoresCache(nil, "home"); !ok || v != `[{"id":1}]` {
		t.Fatalf("GetFeaturedStoresCache = (%q,%v)", v, ok)
	}
	InvalidateFeaturedStoresCache(nil)
	if _, ok := GetFeaturedStoresCache(nil, "home"); ok {
		t.Fatal("expected FeaturedStoresCache invalidated")
	}

	SetPublicProductsListCache(nil, "hash1", `{"items":[]}`, 0)
	if v, ok := GetPublicProductsListCache(nil, "hash1"); !ok || v != `{"items":[]}` {
		t.Fatalf("GetPublicProductsListCache = (%q,%v)", v, ok)
	}
	InvalidateStoreProductsCache(nil, 99)
	InvalidateStoreCategoriesCache(nil, 99)

	_ = mr.Set("catavor:reports:metrics", `{"open":1}`)
	InvalidateReportMetricsCache(nil)
	if mr.Exists("catavor:reports:metrics") {
		t.Fatal("expected report metrics cache deleted")
	}

	SetCustomDomainTLSAskCache(nil, "Allowed.Shop.ID", true, 0)
	if allowed, hit := GetCustomDomainTLSAskCache(nil, "allowed.shop.id"); !hit || !allowed {
		t.Fatalf("TLSAsk allowed = (%v,%v)", allowed, hit)
	}
	SetCustomDomainTLSAskCache(nil, "denied.shop.id", false, 0)
	if allowed, hit := GetCustomDomainTLSAskCache(nil, "denied.shop.id"); !hit || allowed {
		t.Fatalf("TLSAsk denied = (%v,%v)", allowed, hit)
	}
	_ = mr.Set("catavor:tls_ask:corrupt.shop.id", "invalid")
	if allowed, hit := GetCustomDomainTLSAskCache(nil, "corrupt.shop.id"); hit || allowed {
		t.Fatalf("TLSAsk corrupt = (%v,%v)", allowed, hit)
	}
	if allowed, hit := GetCustomDomainTLSAskCache(nil, ""); hit || allowed {
		t.Fatalf("TLSAsk empty = (%v,%v)", allowed, hit)
	}

	// Product view buffer / drain / restore
	if BufferProductViewIncrement(nil, 0) {
		t.Fatal("productID=0 must return false")
	}
	if !BufferProductViewIncrement(nil, 101) || !BufferProductViewIncrement(nil, 101) || !BufferProductViewIncrement(nil, 202) {
		t.Fatal("expected BufferProductViewIncrement to succeed")
	}
	mr.HSet(productViewDeltaHashKey, "bad-id", "5")
	deltas, err := DrainProductViewDeltas(nil)
	if err != nil || deltas[101] != 2 || deltas[202] != 1 || len(deltas) != 2 {
		t.Fatalf("DrainProductViewDeltas = (%v, %v)", deltas, err)
	}
	// Drain again when empty
	emptyDeltas, err := DrainProductViewDeltas(nil)
	if err != nil || emptyDeltas != nil {
		t.Fatalf("second DrainProductViewDeltas = (%v, %v)", emptyDeltas, err)
	}
	// Restore unpersisted deltas
	RestoreProductViewDeltas(nil, map[uint]int64{101: 3, 0: 5})
	restored, err := DrainProductViewDeltas(nil)
	if err != nil || restored[101] != 3 || len(restored) != 1 {
		t.Fatalf("after RestoreProductViewDeltas = (%v, %v)", restored, err)
	}

	// Daily telemetry salt
	salt1, ok := GetOrInitDailyTelemetrySalt(nil, "2026-12-06", 0)
	if !ok || len(salt1) != 32 {
		t.Fatalf("first salt = (len=%d, ok=%v)", len(salt1), ok)
	}
	salt2, ok := GetOrInitDailyTelemetrySalt(nil, "2026-12-06", 0)
	if !ok || string(salt1) != string(salt2) {
		t.Fatalf("second salt must match first salt")
	}
	_ = mr.Set("catavor:telemetry:salt:2026-12-07", "not-valid-hex")
	if sBad, ok := GetOrInitDailyTelemetrySalt(nil, "2026-12-07", time.Hour); ok || sBad != nil {
		t.Fatalf("corrupt salt must return nil,false")
	}

	// Distributed locks
	if acq, err := TryAcquireDistributedLock(nil, "lock:w8:job", "owner-a", 0); err != nil || !acq {
		t.Fatalf("first lock acquire = (%v, %v)", acq, err)
	}
	if acq, err := TryAcquireDistributedLock(nil, "lock:w8:job", "owner-b", time.Minute); err != nil || acq {
		t.Fatalf("second lock acquire must fail: (%v, %v)", acq, err)
	}
	// Wrong owner cannot release
	ReleaseDistributedLock(nil, "lock:w8:job", "owner-b")
	if acq, _ := TryAcquireDistributedLock(nil, "lock:w8:job", "owner-c", time.Minute); acq {
		t.Fatal("wrong owner should not have released lock")
	}
	// Correct owner releases
	ReleaseDistributedLock(nil, "lock:w8:job", "owner-a")
	if acq, err := TryAcquireDistributedLock(nil, "lock:w8:job", "owner-c", time.Minute); err != nil || !acq {
		t.Fatalf("re-acquire after release = (%v, %v)", acq, err)
	}

	// Cooldown key
	if acq, used := AcquireCooldownKey(nil, "cool:w8:k1", 0); acq || used {
		t.Fatalf("ttl=0 cooldown = (%v,%v)", acq, used)
	}
	if acq, used := AcquireCooldownKey(nil, "cool:w8:k1", time.Minute); !acq || !used {
		t.Fatalf("first cooldown = (%v,%v)", acq, used)
	}
	if acq, used := AcquireCooldownKey(nil, "cool:w8:k1", time.Minute); acq || !used {
		t.Fatalf("duplicate cooldown = (%v,%v)", acq, used)
	}

	// SubscribeEvents + PublishEvent with deterministic channel drain happens-before cleanup
	subCtx, subCancel := context.WithCancel(context.Background())
	outCh, closeSub, err := SubscribeEvents(subCtx, "catavor:w8:events")
	if err != nil {
		subCancel()
		t.Fatalf("SubscribeEvents: %v", err)
	}
	if err := PublishEvent(nil, "catavor:w8:events", `{"evt":"ping"}`); err != nil {
		closeSub()
		subCancel()
		for range outCh {
		}
		t.Fatalf("PublishEvent: %v", err)
	}
	select {
	case msg := <-outCh:
		if msg != `{"evt":"ping"}` {
			t.Fatalf("unexpected pubsub payload %q", msg)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("timed out waiting for pubsub message")
	}
	closeSub()
	subCancel()
	for range outCh {
	}

	// CloseRedis concurrency-safe close on isolated standalone client
	mrClose := miniredis.RunT(t)
	standalone := redis.NewClient(&redis.Options{Addr: mrClose.Addr()})
	restore := SetRedisClientForTesting(standalone, true)
	CloseRedis()
	if IsRedisAvailable() {
		restore()
		t.Fatal("expected IsRedisAvailable() == false after CloseRedis()")
	}
	// Second CloseRedis() is a safe no-op
	CloseRedis()
	restore()
}

func parseKVPostgresDSN(dsn string) *config.Config {
	cfg := &config.Config{
		DBHost:    "127.0.0.1",
		DBPort:    "5432",
		DBUser:    "postgres",
		DBSSLMode: "disable",
	}
	for _, tok := range strings.Fields(dsn) {
		k, v, ok := strings.Cut(tok, "=")
		if !ok {
			continue
		}
		switch strings.ToLower(strings.TrimSpace(k)) {
		case "host":
			cfg.DBHost = v
		case "port":
			cfg.DBPort = v
		case "user":
			cfg.DBUser = v
		case "password":
			cfg.DBPassword = v
		case "dbname":
			cfg.DBName = v
		case "sslmode":
			cfg.DBSSLMode = v
		}
	}
	return cfg
}

func TestW8_Postgres_InitDBSQLiteImportPreRenamesAndN60Backfill(t *testing.T) {
	dsn := strings.TrimSpace(os.Getenv("CATAVOR_MIGTEST_DSN"))
	if dsn == "" {
		t.Skip("CATAVOR_MIGTEST_DSN not set; skipping Wave 8 PostgreSQL InitDB tests")
	}

	baseCfg := parseKVPostgresDSN(dsn)
	lowerDB := strings.ToLower(strings.TrimSpace(baseCfg.DBName))
	if lowerDB == "" || lowerDB == "catavor" || lowerDB == "postgres" ||
		(!strings.Contains(lowerDB, "test") && !strings.Contains(lowerDB, "disp") && !strings.Contains(lowerDB, "fresh")) {
		t.Fatalf("SAFETY GUARD: refusing destructive Wave 8 test on database %q", baseCfg.DBName)
	}

	prevGlobalDB := DB
	prevAppCfg := config.AppConfig
	t.Cleanup(func() {
		DB = prevGlobalDB
		config.AppConfig = prevAppCfg
	})

	// 1. InitDB error path on unreachable port
	badCfg := *baseCfg
	badCfg.DBPort = "1"
	if _, err := InitDB(&badCfg); err == nil {
		t.Fatal("expected InitDB error on unreachable port")
	}

	// 2. Test runPreMigrationRenames (legacy table 'faunas' -> 'products')
	adminDB := migTestDB(t)
	if err := adminDB.Exec("DROP SCHEMA public CASCADE; CREATE SCHEMA public;").Error; err != nil {
		t.Fatalf("reset schema for pre-rename: %v", err)
	}
	if err := adminDB.Exec("CREATE TABLE faunas (id BIGSERIAL PRIMARY KEY)").Error; err != nil {
		t.Fatalf("create legacy faunas table: %v", err)
	}
	runPreMigrationRenames(adminDB)
	if !adminDB.Migrator().HasTable("products") {
		t.Fatal("expected runPreMigrationRenames to rename faunas -> products")
	}

	// Reset schema clean before InitDB full bootstrap + SQLite import
	if err := adminDB.Exec("DROP SCHEMA public CASCADE; CREATE SCHEMA public;").Error; err != nil {
		t.Fatalf("reset schema before InitDB: %v", err)
	}

	// 3. Prepare temporary legacy SQLite source file
	sqlitePath := filepath.Join(t.TempDir(), "legacy_seed.db")
	srcSQLite, err := gorm.Open(sqlite.Open(sqlitePath), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("create temp sqlite: %v", err)
	}
	seedDDL := []string{
		`CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, email TEXT, password TEXT, google_id TEXT, is_password_changed BOOLEAN, created_at DATETIME, updated_at DATETIME)`,
		`CREATE TABLE stores (id INTEGER PRIMARY KEY, user_id INTEGER, slug TEXT, store_title TEXT, store_slogan TEXT, promo_banner TEXT, whatsapp_number TEXT, official_website TEXT, store_logo_url TEXT, store_theme TEXT, about_title TEXT, about_slogan TEXT, about_description TEXT, about_cards TEXT, about_location TEXT, about_hours TEXT, show_hours BOOLEAN, about_disclaimer TEXT, social_links TEXT, plan TEXT, payment_status TEXT, enable_wa_direct BOOLEAN, enable_wa_rekber BOOLEAN, registration_timezone TEXT, master_classes TEXT, master_habitats TEXT, master_statuses TEXT, master_shipping_coverages TEXT, created_at DATETIME, updated_at DATETIME)`,
		`CREATE TABLE settings (id INTEGER PRIMARY KEY, key TEXT, value TEXT, updated_at DATETIME)`,
		`CREATE TABLE articles (id INTEGER PRIMARY KEY, store_id INTEGER, title TEXT, slug TEXT, content TEXT, category TEXT, image_url TEXT, created_at DATETIME, updated_at DATETIME)`,
	}
	for _, stmt := range seedDDL {
		if err := srcSQLite.Exec(stmt).Error; err != nil {
			t.Fatalf("seed sqlite DDL: %v", err)
		}
	}
	nowUTC := time.Now().UTC()
	if err := srcSQLite.Exec(
		`INSERT INTO users (id, name, email, password, is_password_changed, created_at, updated_at) VALUES (1, 'Legacy Owner', 'legacy@catavor.test', 'hash', 1, ?, ?)`,
		nowUTC, nowUTC,
	).Error; err != nil {
		t.Fatalf("insert sqlite user: %v", err)
	}
	if err := srcSQLite.Exec(
		`INSERT INTO stores (id, user_id, slug, store_title, store_slogan, promo_banner, whatsapp_number, official_website, store_logo_url, store_theme, about_title, about_slogan, about_description, about_cards, about_location, about_hours, show_hours, about_disclaimer, social_links, plan, payment_status, enable_wa_direct, enable_wa_rekber, registration_timezone, master_classes, master_habitats, master_statuses, master_shipping_coverages, created_at, updated_at) VALUES (1, 1, 'legacy-shop', 'Legacy Shop', '', '', '62811111111', '', '', 'emerald', '', '', '', '[]', '', '', 0, '', '{}', 'free', 'active', 1, 0, 'Asia/Jakarta', '[]', '[]', '[]', '[]', ?, ?)`,
		nowUTC, nowUTC,
	).Error; err != nil {
		t.Fatalf("insert sqlite store: %v", err)
	}
	if err := srcSQLite.Exec(`INSERT INTO settings (id, key, value, updated_at) VALUES (1, 'legacy_flag', '1', ?)`, nowUTC).Error; err != nil {
		t.Fatalf("insert sqlite setting: %v", err)
	}
	if err := srcSQLite.Exec(`INSERT INTO articles (id, store_id, title, slug, content, category, image_url, created_at, updated_at) VALUES (1, 1, 'Halo', 'halo', 'Isi', 'info', '', ?, ?)`, nowUTC, nowUTC).Error; err != nil {
		t.Fatalf("insert sqlite article: %v", err)
	}
	if sqlDB, err := srcSQLite.DB(); err == nil {
		_ = sqlDB.Close()
	}

	// 4. InitDB with DBAutoMigrate=true + SQLiteSourcePath (full bootstrap + SQLite import + resetSequences)
	autoCfg := *baseCfg
	autoCfg.AppEnv = "local"
	autoCfg.DBAutoMigrate = true
	autoCfg.SkipDBMigrate = false
	autoCfg.SQLiteSourcePath = sqlitePath
	dbAuto, err := InitDB(&autoCfg)
	if err != nil {
		t.Fatalf("InitDB(DBAutoMigrate=true): %v", err)
	}
	if sqlDB, err := dbAuto.DB(); err == nil {
		t.Cleanup(func() { _ = sqlDB.Close() })
	}
	var importedUsers int64
	dbAuto.Model(&models.User{}).Where("email = ?", "legacy@catavor.test").Count(&importedUsers)
	if importedUsers != 1 {
		t.Fatalf("expected legacy user imported from SQLite, count=%d", importedUsers)
	}

	// Calling seedOrImportFromSQLite again hits "already initialized" fast path
	seedOrImportFromSQLite(dbAuto, sqlitePath)

	// 5. InitDB with SkipDBMigrate=true
	skipCfg := *baseCfg
	skipCfg.AppEnv = "production"
	skipCfg.SkipDBMigrate = true
	dbSkip, err := InitDB(&skipCfg)
	if err != nil {
		t.Fatalf("InitDB(SkipDBMigrate=true): %v", err)
	}
	if sqlDB, err := dbSkip.DB(); err == nil {
		t.Cleanup(func() { _ = sqlDB.Close() })
	}

	// 6. InitDB with DBAutoMigrate=false (runs SQL migrations + EnsureN60MFASchema + FAQ seed)
	noAutoCfg := *baseCfg
	noAutoCfg.AppEnv = "local"
	noAutoCfg.DBAutoMigrate = false
	noAutoCfg.SkipDBMigrate = false
	dbNoAuto, err := InitDB(&noAutoCfg)
	if err != nil {
		t.Fatalf("InitDB(DBAutoMigrate=false): %v", err)
	}
	if sqlDB, err := dbNoAuto.DB(); err == nil {
		t.Cleanup(func() { _ = sqlDB.Close() })
	}

	// 7. EnsureN60MFASchema non-local backfill + explicit policy off
	staffUser := &models.User{
		Name:              "Staff Backfill",
		Email:             "staff-n60@catavor.test",
		Password:          "hash",
		PlatformRole:      "support",
		TwoFactorEnforced: false,
	}
	if err := dbNoAuto.Create(staffUser).Error; err != nil {
		t.Fatalf("create staff user: %v", err)
	}

	// Explicit policy off -> must NOT backfill two_factor_enforced
	t.Setenv("APP_ENV", "production")
	config.AppConfig = &config.Config{AppEnv: "production"}
	if err := dbNoAuto.Create(&models.Setting{Key: "platform_staff_mfa_required", Value: "false"}).Error; err != nil {
		t.Fatalf("create policy off setting: %v", err)
	}
	if err := EnsureN60MFASchema(dbNoAuto); err != nil {
		t.Fatalf("EnsureN60MFASchema(policy off): %v", err)
	}
	var refreshed models.User
	dbNoAuto.First(&refreshed, staffUser.ID)
	if refreshed.TwoFactorEnforced {
		t.Fatal("expected two_factor_enforced unchanged when platform_staff_mfa_required=false")
	}

	// Remove policy off setting -> must backfill two_factor_enforced=true in production
	dbNoAuto.Where("key = ?", "platform_staff_mfa_required").Delete(&models.Setting{})
	if err := EnsureN60MFASchema(dbNoAuto); err != nil {
		t.Fatalf("EnsureN60MFASchema(production backfill): %v", err)
	}
	dbNoAuto.First(&refreshed, staffUser.ID)
	if !refreshed.TwoFactorEnforced {
		t.Fatal("expected two_factor_enforced=true backfilled in production")
	}

	// 8. EnsureN60MFASchema needApply=true branch when N-60 table is dropped on legacy schema
	if err := dbNoAuto.Exec("DROP TABLE IF EXISTS mfa_challenge_failures CASCADE").Error; err != nil {
		t.Fatalf("drop mfa_challenge_failures: %v", err)
	}
	if err := EnsureN60MFASchema(dbNoAuto); err != nil {
		t.Fatalf("EnsureN60MFASchema(needApply=true): %v", err)
	}
	if !dbNoAuto.Migrator().HasTable("mfa_challenge_failures") {
		t.Fatal("expected EnsureN60MFASchema to recreate missing mfa_challenge_failures table")
	}
}
