package database

import (
	"context"
	"fmt"
	"os"
	"strings"
	"testing"
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func openDisposableN76Postgres(t *testing.T) *gorm.DB {
	t.Helper()
	dsn := strings.TrimSpace(os.Getenv("CATAVOR_MIGTEST_DSN"))
	if dsn == "" {
		dsn = strings.TrimSpace(os.Getenv("CATAVOR_PGTEST_DSN"))
	}
	if dsn == "" {
		t.Skip("CATAVOR_MIGTEST_DSN / CATAVOR_PGTEST_DSN not set; skipping PostgreSQL N-76 dual-direction verification")
	}
	lockGormDB, err := gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger:  logger.Default.LogMode(logger.Silent),
		NowFunc: func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		t.Fatalf("open disposable postgres lock: %v", err)
	}
	var currentDB string
	if err := lockGormDB.Raw("SELECT current_database()").Scan(&currentDB).Error; err != nil {
		t.Fatalf("current_database: %v", err)
	}
	lowerDB := strings.ToLower(strings.TrimSpace(currentDB))
	if lowerDB == "" || lowerDB == "catavor" || lowerDB == "postgres" ||
		(!strings.Contains(lowerDB, "test") && !strings.Contains(lowerDB, "disp") && !strings.Contains(lowerDB, "fresh")) {
		t.Fatalf("SAFETY GUARD: refusing destructive N-76 test on database %q", currentDB)
	}
	lockSqlDB, err := lockGormDB.DB()
	if err != nil {
		t.Fatalf("lockSqlDB: %v", err)
	}
	lockSqlDB.SetMaxOpenConns(1)
	lockSqlDB.SetMaxIdleConns(1)
	lockConn, err := lockSqlDB.Conn(context.Background())
	if err != nil {
		_ = lockSqlDB.Close()
		t.Fatalf("advisory lock conn: %v", err)
	}
	const n76TestLockKey int64 = 918273645
	if _, err := lockConn.ExecContext(context.Background(), "SELECT pg_advisory_lock($1)", n76TestLockKey); err != nil {
		_ = lockConn.Close()
		_ = lockSqlDB.Close()
		t.Fatalf("pg_advisory_lock: %v", err)
	}
	t.Cleanup(func() {
		_, _ = lockConn.ExecContext(context.Background(), "SELECT pg_advisory_unlock($1)", n76TestLockKey)
		_ = lockConn.Close()
		_ = lockSqlDB.Close()
	})

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger:  logger.Default.LogMode(logger.Silent),
		NowFunc: func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		t.Fatalf("open disposable postgres: %v", err)
	}
	if pgSqlDB, err := db.DB(); err == nil {
		t.Cleanup(func() { _ = pgSqlDB.Close() })
	}
	return db
}

// TestMigrationN76_DualDirectionAndIndexPlans proves both directions of N-76:
//  1. Fresh empty database bootstrap (run twice for idempotency) + pg_constraint + EXPLAIN Index Scan
//  2. Pre-existing dirty database (negative coupon metrics + orphan redemptions/recipients) before N-76
func TestMigrationN76_DualDirectionAndIndexPlans(t *testing.T) {
	db := openDisposableN76Postgres(t)

	// Direction 1: Fresh empty DB -> BootstrapProductionSchema x2
	t.Run("fresh_empty_db_idempotent_and_index_plans", func(t *testing.T) {
		if err := db.Exec("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;").Error; err != nil {
			t.Fatalf("reset public schema: %v", err)
		}
		if err := BootstrapProductionSchema(db); err != nil {
			t.Fatalf("BootstrapProductionSchema #1: %v", err)
		}
		if err := BootstrapProductionSchema(db); err != nil {
			t.Fatalf("BootstrapProductionSchema #2 (idempotency): %v", err)
		}
		issues, err := VerifyProductionSchema(db)
		if err != nil {
			t.Fatalf("VerifyProductionSchema err: %v", err)
		}
		if len(issues) > 0 {
			t.Fatalf("VerifyProductionSchema reported issues on fresh DB: %v", issues)
		}

		// Verify all N-76 CHECK constraints on coupons
		for _, chk := range []string{
			"chk_coupons_discount_nonneg",
			"chk_coupons_usage_limit_nonneg",
			"chk_coupons_used_count_nonneg",
			"chk_coupons_max_uses_per_store_nonneg",
		} {
			var exists bool
			if err := db.Raw(`SELECT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid = 'public.coupons'::regclass AND conname = ?)`, chk).Scan(&exists).Error; err != nil || !exists {
				t.Fatalf("expected CHECK constraint %s on coupons (exists=%v err=%v)", chk, exists, err)
			}
		}

		// Verify ON DELETE CASCADE FKs exist on coupon_redemptions -> coupons and notification_recipients -> notifications
		var crFK, nrFK bool
		_ = db.Raw(`SELECT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid = 'public.coupon_redemptions'::regclass AND confrelid = 'public.coupons'::regclass AND contype = 'f')`).Scan(&crFK)
		_ = db.Raw(`SELECT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid = 'public.notification_recipients'::regclass AND confrelid = 'public.notifications'::regclass AND contype = 'f')`).Scan(&nrFK)
		if !crFK || !nrFK {
			t.Fatalf("expected FKs on coupon_redemptions->coupons (%v) and notification_recipients->notifications (%v)", crFK, nrFK)
		}

		// Verify negative discount is now physically rejected by PostgreSQL CHECK constraint
		if err := db.Exec(`INSERT INTO coupons (code, label, type, discount, usage_limit, used_count, max_uses_per_store, is_active, created_at, updated_at) VALUES ('BADNEG', 'Bad', 'discount', -5, 0, 0, 1, true, NOW(), NOW())`).Error; err == nil {
			t.Fatal("expected PostgreSQL CHECK constraint to reject negative coupon discount")
		}

		// Verify EXPLAIN uses functional indexes idx_users_lower_email & idx_stores_lower_slug when seqscan disabled
		err = db.Transaction(func(tx *gorm.DB) error {
			if err := tx.Exec("SET LOCAL enable_seqscan = off").Error; err != nil {
				return err
			}
			var userPlan []string
			if err := tx.Raw(`EXPLAIN SELECT id FROM users WHERE LOWER(email) = 'probe@catavor.test'`).Scan(&userPlan).Error; err != nil {
				return err
			}
			userPlanText := strings.Join(userPlan, "\n")
			if !strings.Contains(userPlanText, "idx_users_lower_email") {
				return fmt.Errorf("expected idx_users_lower_email in EXPLAIN plan, got:\n%s", userPlanText)
			}

			var storePlan []string
			if err := tx.Raw(`EXPLAIN SELECT id FROM stores WHERE LOWER(slug) = 'probe-store'`).Scan(&storePlan).Error; err != nil {
				return err
			}
			storePlanText := strings.Join(storePlan, "\n")
			if !strings.Contains(storePlanText, "idx_stores_lower_slug") {
				return fmt.Errorf("expected idx_stores_lower_slug in EXPLAIN plan, got:\n%s", storePlanText)
			}
			return nil
		})
		if err != nil {
			t.Fatalf("EXPLAIN index verification failed: %v", err)
		}
	})

	// Direction 2: Existing dirty DB (pre-N76 tables without CHECK/FK constraints, containing negative & orphan rows)
	t.Run("dirty_existing_db_sanitized_and_reapplied_cleanly", func(t *testing.T) {
		// Drop constraints & unrecord N-76 to simulate pre-N76 production DB state with dirty rows
		for _, stmt := range []string{
			`ALTER TABLE coupons DROP CONSTRAINT IF EXISTS chk_coupons_discount_nonneg`,
			`ALTER TABLE coupons DROP CONSTRAINT IF EXISTS chk_coupons_usage_limit_nonneg`,
			`ALTER TABLE coupons DROP CONSTRAINT IF EXISTS chk_coupons_used_count_nonneg`,
			`ALTER TABLE coupons DROP CONSTRAINT IF EXISTS chk_coupons_max_uses_per_store_nonneg`,
			`ALTER TABLE coupon_redemptions DROP CONSTRAINT IF EXISTS fk_coupon_redemptions_coupon`,
			`ALTER TABLE notification_recipients DROP CONSTRAINT IF EXISTS fk_notification_recipients_notification`,
			`DELETE FROM schema_migrations WHERE version LIKE '%n76%'`,
		} {
			if err := db.Exec(stmt).Error; err != nil {
				t.Fatalf("prepare pre-N76 state (%s): %v", stmt, err)
			}
		}
		// Drop any auto-named FK on coupon_redemptions->coupons & notification_recipients->notifications if created by n66/n64
		var extraFKs []struct {
			Table string
			Name  string
		}
		_ = db.Raw(`
			SELECT c.relname AS table, con.conname AS name
			FROM pg_constraint con
			JOIN pg_class c ON c.oid = con.conrelid
			WHERE con.contype = 'f'
			  AND ((c.relname = 'coupon_redemptions' AND con.confrelid = 'public.coupons'::regclass)
			    OR (c.relname = 'notification_recipients' AND con.confrelid = 'public.notifications'::regclass))
		`).Scan(&extraFKs)
		for _, fk := range extraFKs {
			_ = db.Exec(fmt.Sprintf(`ALTER TABLE %s DROP CONSTRAINT IF EXISTS %s`, fk.Table, fk.Name)).Error
		}

		// Seed dirty negative coupon + orphan redemption + orphan recipient
		if err := db.Exec(`INSERT INTO coupons (code, label, type, discount, usage_limit, used_count, max_uses_per_store, is_active, created_at, updated_at) VALUES ('DIRTYNEG', 'Dirty', 'discount', -25, -3, -1, -2, true, NOW(), NOW()) ON CONFLICT (code) DO UPDATE SET discount=-25, usage_limit=-3, used_count=-1, max_uses_per_store=-2`).Error; err != nil {
			t.Fatalf("seed dirty coupon: %v", err)
		}
		if err := db.Exec(`INSERT INTO coupon_redemptions (coupon_id, status, created_at) VALUES (99999999, 'reserved', NOW())`).Error; err != nil {
			t.Fatalf("seed orphan coupon_redemption: %v", err)
		}
		if err := db.Exec(`INSERT INTO notification_recipients (notification_id, recipient_type, recipient_id, created_at) VALUES ('orphan-notif-missing', 'store', 1, NOW())`).Error; err != nil {
			t.Fatalf("seed orphan notification_recipient: %v", err)
		}

		// Apply RunMigrations twice -> must sanitize dirty rows, add constraints, and succeed idempotently
		if err := RunMigrations(db); err != nil {
			t.Fatalf("RunMigrations on dirty DB #1: %v", err)
		}
		if err := RunMigrations(db); err != nil {
			t.Fatalf("RunMigrations on dirty DB #2: %v", err)
		}

		var d struct {
			Discount        float64
			UsageLimit      int
			UsedCount       int
			MaxUsesPerStore int
		}
		if err := db.Raw(`SELECT discount, usage_limit, used_count, max_uses_per_store FROM coupons WHERE code = 'DIRTYNEG'`).Scan(&d).Error; err != nil {
			t.Fatalf("read sanitized coupon: %v", err)
		}
		if d.Discount != 0 || d.UsageLimit != 0 || d.UsedCount != 0 || d.MaxUsesPerStore != 0 {
			t.Fatalf("expected all negative coupon values clamped to 0, got %+v", d)
		}
		var orphanCR, orphanNR int64
		_ = db.Raw(`SELECT COUNT(*) FROM coupon_redemptions WHERE coupon_id = 99999999`).Scan(&orphanCR)
		_ = db.Raw(`SELECT COUNT(*) FROM notification_recipients WHERE notification_id = 'orphan-notif-missing'`).Scan(&orphanNR)
		if orphanCR != 0 || orphanNR != 0 {
			t.Fatalf("expected orphan rows purged (cr=%d nr=%d)", orphanCR, orphanNR)
		}
	})
}
