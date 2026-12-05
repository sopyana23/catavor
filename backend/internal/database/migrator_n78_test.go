package database

import (
	"regexp"
	"strings"
	"testing"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
)

func TestMigrationN78_EmbeddedGuardsAndNoExplicitTx(t *testing.T) {
	files, err := loadMigrations()
	if err != nil {
		t.Fatalf("loadMigrations: %v", err)
	}
	var n78 *migrationFile
	for i := range files {
		if files[i].version == "20261205_n78_plan_snapshots_fk_indexes_and_composite_indexes.sql" {
			n78 = &files[i]
			break
		}
	}
	if n78 == nil {
		t.Fatal("migration n78 not embedded in migrationFS")
	}

	topLevelTxRe := regexp.MustCompile(`(?im)^\s*(BEGIN|COMMIT)\s*;`)
	if topLevelTxRe.MatchString(n78.body) {
		t.Fatalf("migration n78 must not contain top-level BEGIN; or COMMIT;")
	}

	for _, required := range []string{
		"to_regclass('public.subscription_orders')",
		"plan_name_snapshot",
		"idx_mfa_bcc_session_id",
		"idx_2fa_recovery_verified_staff",
		"idx_stores_plan_expires_at",
		"idx_search_store_date",
		"idx_activity_user_created",
		"idx_prod_analytics_store_date",
	} {
		if !strings.Contains(n78.body, required) {
			t.Errorf("migration n78 missing required clause %q", required)
		}
	}
}

func TestMigrationN78_PostgresDualDirection(t *testing.T) {
	db := openDisposableN76Postgres(t)

	t.Run("fresh_empty_db_creates_snapshots_fk_and_2col_composite_indexes", func(t *testing.T) {
		if err := db.Exec("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;").Error; err != nil {
			t.Fatalf("reset schema: %v", err)
		}
		if err := BootstrapProductionSchema(db); err != nil {
			t.Fatalf("BootstrapProductionSchema #1: %v", err)
		}
		if err := BootstrapProductionSchema(db); err != nil {
			t.Fatalf("BootstrapProductionSchema #2: %v", err)
		}

		for _, col := range []string{
			"plan_name_snapshot",
			"plan_version_snapshot",
			"max_items_snapshot",
			"max_images_per_item_snapshot",
			"storage_limit_bytes_snapshot",
		} {
			var exists bool
			if err := db.Raw(`SELECT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='subscription_orders' AND column_name=?)`, col).Scan(&exists).Error; err != nil || !exists {
				t.Fatalf("expected subscription_orders.%s (exists=%v err=%v)", col, exists, err)
			}
		}

		for _, idx := range []string{
			"idx_mfa_bcc_session_id",
			"idx_2fa_recovery_verified_staff",
			"idx_2fa_recovery_approver1_staff",
			"idx_2fa_recovery_approver2_staff",
			"idx_stores_plan_expires_at",
		} {
			var exists bool
			if err := db.Raw(`SELECT EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname=?)`, idx).Scan(&exists).Error; err != nil || !exists {
				t.Fatalf("expected index %s (exists=%v err=%v)", idx, exists, err)
			}
		}

		for _, compIdx := range []string{
			"idx_search_store_date",
			"idx_search_keyword_date",
			"idx_activity_user_created",
			"idx_prod_analytics_store_date",
		} {
			var natts int
			if err := db.Raw(`
				SELECT i.indnatts
				FROM pg_index i
				JOIN pg_class ic ON ic.oid = i.indexrelid
				JOIN pg_namespace ns ON ns.oid = ic.relnamespace
				WHERE ns.nspname = 'public' AND ic.relname = ?
			`, compIdx).Scan(&natts).Error; err != nil || natts < 2 {
				t.Fatalf("expected composite index %s to have >=2 columns, got indnatts=%d err=%v", compIdx, natts, err)
			}
		}
	})

	t.Run("existing_db_backfills_order_snapshots_and_upgrades_degraded_indexes", func(t *testing.T) {
		u := models.User{Name: "N78 Owner", Email: "n78-pg@catavor.test", Password: "x", PlatformRole: "merchant"}
		if err := db.Create(&u).Error; err != nil {
			t.Fatalf("seed user: %v", err)
		}
		st := models.Store{UserID: u.ID, Slug: "n78-pg-store", StoreTitle: "N78 Store"}
		if err := db.Create(&st).Error; err != nil {
			t.Fatalf("seed store: %v", err)
		}
		plan := models.SubscriptionPlan{
			Code:              "pro_n78",
			Name:              "Pro N78 Plan",
			Version:           3,
			MaxItems:          250,
			MaxImagesPerItem:  12,
			StorageLimitBytes: 2147483648,
			PriceMonthly:      security.MoneyFromRupiah(99000),
			IsActive:          true,
		}
		if err := db.Create(&plan).Error; err != nil {
			t.Fatalf("seed plan: %v", err)
		}

		// Simulate pre-N78 state: blank snapshot on order + degraded 1-column index
		if err := db.Exec(`
			INSERT INTO subscription_orders (store_id, user_id, order_number, type, plan_code, billing_cycle, duration_months, original_amount, final_amount, payment_status, created_at, updated_at)
			VALUES (?, ?, 'INV-N78-BACKFILL', 'upgrade', 'pro_n78', 'monthly', 1, 99000, 99000, 'paid', NOW(), NOW())
		`, st.ID, u.ID).Error; err != nil {
			t.Fatalf("seed pre-n78 order: %v", err)
		}
		for _, stmt := range []string{
			`UPDATE subscription_orders SET plan_name_snapshot = '', plan_version_snapshot = 1, max_items_snapshot = 0, max_images_per_item_snapshot = 0, storage_limit_bytes_snapshot = 0 WHERE order_number = 'INV-N78-BACKFILL'`,
			`DROP INDEX IF EXISTS public.idx_activity_user_created`,
			`CREATE INDEX idx_activity_user_created ON activity_logs(user_id)`,
			`DELETE FROM schema_migrations WHERE version LIKE '%n78%'`,
		} {
			if err := db.Exec(stmt).Error; err != nil {
				t.Fatalf("simulate pre-n78 (%s): %v", stmt, err)
			}
		}

		if err := RunMigrations(db); err != nil {
			t.Fatalf("RunMigrations N78 #1: %v", err)
		}
		if err := RunMigrations(db); err != nil {
			t.Fatalf("RunMigrations N78 #2: %v", err)
		}

		var snap struct {
			PlanNameSnapshot          string
			PlanVersionSnapshot       int
			MaxItemsSnapshot          int
			MaxImagesPerItemSnapshot  int
			StorageLimitBytesSnapshot int64
		}
		if err := db.Raw(`SELECT plan_name_snapshot, plan_version_snapshot, max_items_snapshot, max_images_per_item_snapshot, storage_limit_bytes_snapshot FROM subscription_orders WHERE order_number = 'INV-N78-BACKFILL'`).Scan(&snap).Error; err != nil {
			t.Fatalf("read backfilled snapshot: %v", err)
		}
		if snap.PlanNameSnapshot != "Pro N78 Plan" || snap.PlanVersionSnapshot != 3 || snap.MaxItemsSnapshot != 250 || snap.MaxImagesPerItemSnapshot != 12 || snap.StorageLimitBytesSnapshot != 2147483648 {
			t.Fatalf("unexpected backfilled snapshot: %+v", snap)
		}

		var natts int
		_ = db.Raw(`SELECT i.indnatts FROM pg_index i JOIN pg_class ic ON ic.oid = i.indexrelid JOIN pg_namespace ns ON ns.oid = ic.relnamespace WHERE ns.nspname = 'public' AND ic.relname = 'idx_activity_user_created'`).Scan(&natts)
		if natts < 2 {
			t.Fatalf("expected idx_activity_user_created to be upgraded to 2 columns, got %d", natts)
		}
	})
}
