package database

import (
	"regexp"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/models"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestMigrationN77_EmbeddedGuardsAndNoExplicitTx(t *testing.T) {
	files, err := loadMigrations()
	if err != nil {
		t.Fatalf("loadMigrations: %v", err)
	}
	var n77 *migrationFile
	for i := range files {
		if files[i].version == "20261205_n77_ad_payment_mode_dedupe_fks_and_category_unique.sql" {
			n77 = &files[i]
			break
		}
	}
	if n77 == nil {
		t.Fatal("migration n77 not embedded in migrationFS")
	}

	// migrator.go already runs each SQL file inside db.Transaction — explicit top-level
	// BEGIN; / COMMIT; inside new migrations must never reappear.
	topLevelTxRe := regexp.MustCompile(`(?im)^\s*(BEGIN|COMMIT)\s*;`)
	if topLevelTxRe.MatchString(n77.body) {
		t.Fatalf("migration n77 must not contain top-level BEGIN; or COMMIT;")
	}

	for _, required := range []string{
		"to_regclass('public.ad_orders')",
		"relkind = 'r'",
		"fk_ad_slots_campaigns",
		"fk_ad_campaigns_orders",
		"uq_categories_store_type_lower_slug",
		"payment_mode = 'manual_qris'",
	} {
		if !strings.Contains(n77.body, required) {
			t.Errorf("migration n77 missing required clause %q", required)
		}
	}
}

func TestAdPlacementRelations_PreloadWorksWithMigrationTagSuppression(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Category{},
		&models.Product{},
		&models.AdSlot{},
		&models.AdCampaign{},
		&models.AdOrder{},
		&models.AdDailyMetric{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	u := models.User{Name: "Owner", Email: "owner-n77@catavor.test", Password: "x", PlatformRole: "merchant"}
	if err := db.Create(&u).Error; err != nil {
		t.Fatal(err)
	}
	st := models.Store{UserID: u.ID, Slug: "store-n77", StoreTitle: "Store N77"}
	if err := db.Create(&st).Error; err != nil {
		t.Fatal(err)
	}
	slot := models.AdSlot{SlotCode: "slot_n77", Name: "Slot N77", TargetEntity: "store", AllowedProductTypes: "all"}
	if err := db.Create(&slot).Error; err != nil {
		t.Fatal(err)
	}
	now := time.Now().UTC()
	camp := models.AdCampaign{
		CampaignCode:  "CMP-N77-1",
		StoreID:       st.ID,
		AdSlotID:      slot.ID,
		TargetType:    "store",
		TargetStoreID: &st.ID,
		TargetID:      uint64(st.ID),
		CampaignName:  "Promo N77",
		StartAt:       now,
		EndAt:         now.Add(24 * time.Hour),
	}
	if err := db.Create(&camp).Error; err != nil {
		t.Fatal(err)
	}
	ord := models.AdOrder{
		OrderNumber:          "INV-AD-N77-1",
		CampaignID:           camp.ID,
		StoreID:              st.ID,
		UserID:               u.ID,
		SlotNameSnapshot:     slot.Name,
		PricingModelSnapshot: "flat_daily",
	}
	if err := db.Create(&ord).Error; err != nil {
		t.Fatal(err)
	}

	var loaded models.AdCampaign
	if err := db.Preload("Store").Preload("AdSlot").Preload("Orders").First(&loaded, camp.ID).Error; err != nil {
		t.Fatalf("preload AdCampaign relations failed: %v", err)
	}
	if loaded.Store == nil || loaded.Store.ID != st.ID {
		t.Fatalf("expected preloaded Store ID=%d, got %+v", st.ID, loaded.Store)
	}
	if loaded.AdSlot == nil || loaded.AdSlot.ID != slot.ID {
		t.Fatalf("expected preloaded AdSlot ID=%d, got %+v", slot.ID, loaded.AdSlot)
	}
	if len(loaded.Orders) != 1 || loaded.Orders[0].OrderNumber != "INV-AD-N77-1" {
		t.Fatalf("expected 1 preloaded AdOrder, got %+v", loaded.Orders)
	}
}

func TestExecSchemaDDL_LogsWarnOnErrorAndSucceedsOnValidSQL(t *testing.T) {
	db := migSQLiteDB(t)

	okLogs := captureLog(t, func() {
		execSchemaDDL(db, "create_probe_table", `CREATE TABLE IF NOT EXISTS ddl_probe_ok (id INTEGER PRIMARY KEY)`)
	})
	if strings.Contains(okLogs, "Bootstrap DDL statement returned error") {
		t.Fatalf("unexpected warn log on valid DDL: %q", okLogs)
	}
	if !db.Migrator().HasTable("ddl_probe_ok") {
		t.Fatal("expected ddl_probe_ok table to be created")
	}

	errLogs := captureLog(t, func() {
		execSchemaDDL(db, "invalid_probe_ddl", `THIS IS NOT VALID SQL SYNTAX`)
	})
	if !strings.Contains(errLogs, "Bootstrap DDL statement returned error") || !strings.Contains(errLogs, "invalid_probe_ddl") {
		t.Fatalf("expected structured warn log with ddl_step on invalid SQL, got: %q", errLogs)
	}
}

func TestMigrationN77_PostgresDualDirection(t *testing.T) {
	db := openDisposableN76Postgres(t)

	// Direction 1: Fresh PostgreSQL 17 bootstrap (run twice for idempotency)
	t.Run("fresh_empty_db_enforces_category_unique_and_zero_duplicate_fks", func(t *testing.T) {
		if err := db.Exec("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;").Error; err != nil {
			t.Fatalf("reset schema: %v", err)
		}
		if err := BootstrapProductionSchema(db); err != nil {
			t.Fatalf("BootstrapProductionSchema #1: %v", err)
		}
		if err := BootstrapProductionSchema(db); err != nil {
			t.Fatalf("BootstrapProductionSchema #2: %v", err)
		}

		var idxExists bool
		if err := db.Raw(`SELECT EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND tablename='categories' AND indexname='uq_categories_store_type_lower_slug')`).Scan(&idxExists).Error; err != nil || !idxExists {
			t.Fatalf("expected uq_categories_store_type_lower_slug in pg_indexes (exists=%v err=%v)", idxExists, err)
		}

		var dupFKs []struct {
			TblName string
			ACon    string
			CCon    string
		}
		if err := db.Raw(`
			SELECT rel.relname AS tbl_name, a.conname AS a_con, c.conname AS c_con
			FROM pg_constraint a
			JOIN pg_class rel ON rel.oid = a.conrelid
			JOIN pg_namespace ns ON ns.oid = rel.relnamespace
			JOIN pg_constraint c ON c.conrelid = a.conrelid
			  AND c.confrelid = a.confrelid
			  AND c.conkey = a.conkey
			  AND c.contype = 'f'
			  AND c.confdeltype IN ('c', 'r', 'n')
			  AND c.oid <> a.oid
			WHERE ns.nspname = 'public'
			  AND rel.relkind = 'r'
			  AND a.contype = 'f'
			  AND a.confdeltype = 'a'
		`).Scan(&dupFKs).Error; err != nil {
			t.Fatalf("query duplicate FKs: %v", err)
		}
		if len(dupFKs) != 0 {
			t.Fatalf("expected 0 duplicate NO ACTION FKs after fresh bootstrap, got %d: %+v", len(dupFKs), dupFKs)
		}

		u := models.User{Name: "N77 Owner", Email: "n77-pg@catavor.test", Password: "x", PlatformRole: "merchant"}
		if err := db.Create(&u).Error; err != nil {
			t.Fatalf("seed user: %v", err)
		}
		st := models.Store{UserID: u.ID, Slug: "n77-pg-store", StoreTitle: "N77 Store"}
		if err := db.Create(&st).Error; err != nil {
			t.Fatalf("seed store: %v", err)
		}

		if err := db.Exec(`INSERT INTO categories (store_id, name, slug, product_type, created_at, updated_at) VALUES (?, 'Pakan', 'pakan', 'physical', NOW(), NOW())`, st.ID).Error; err != nil {
			t.Fatalf("insert first category: %v", err)
		}
		if err := db.Exec(`INSERT INTO categories (store_id, name, slug, product_type, created_at, updated_at) VALUES (?, 'Pakan 2', ' PAKAN ', ' PHYSICAL ', NOW(), NOW())`, st.ID).Error; err == nil {
			t.Fatal("expected uq_categories_store_type_lower_slug to reject case/whitespace duplicate category")
		}
	})

	// Direction 2: Pre-existing dirty DB (mislabeled ad_orders.payment_mode + duplicate NO ACTION FK)
	t.Run("existing_db_backfills_ad_orders_and_drops_duplicate_fk", func(t *testing.T) {
		var u models.User
		var st models.Store
		if err := db.Where("email = ?", "n77-pg@catavor.test").First(&u).Error; err != nil {
			t.Fatalf("find user: %v", err)
		}
		if err := db.Where("slug = ?", "n77-pg-store").First(&st).Error; err != nil {
			t.Fatalf("find store: %v", err)
		}

		slot := models.AdSlot{SlotCode: "slot_n77_pg", Name: "Slot N77 PG", TargetEntity: "store", AllowedProductTypes: "all"}
		if err := db.Create(&slot).Error; err != nil {
			t.Fatalf("seed ad slot: %v", err)
		}
		now := time.Now().UTC()
		camp := models.AdCampaign{
			CampaignCode:  "CMP-N77-PG",
			StoreID:       st.ID,
			AdSlotID:      slot.ID,
			TargetType:    "store",
			TargetStoreID: &st.ID,
			TargetID:      uint64(st.ID),
			CampaignName:  "Promo PG",
			StartAt:       now,
			EndAt:         now.Add(24 * time.Hour),
		}
		if err := db.Create(&camp).Error; err != nil {
			t.Fatalf("seed ad campaign: %v", err)
		}

		// Simulate pre-N77 state: n72 defaulted payment_mode='manual_qris' on a bank_transfer + aulaa order,
		// and a legacy NO ACTION FK shadows fk_ad_orders_campaign.
		if err := db.Exec(`
			INSERT INTO ad_orders (order_number, campaign_id, store_id, user_id, slot_name_snapshot, pricing_model_snapshot, payment_method, payment_mode, gateway_provider, created_at, updated_at)
			VALUES
				('INV-N77-BANK', ?, ?, ?, 'Slot N77 PG', 'flat_daily', 'bank_transfer', 'manual_qris', '', NOW(), NOW()),
				('INV-N77-AULAA', ?, ?, ?, 'Slot N77 PG', 'flat_daily', 'qris', 'manual_qris', 'aulaa', NOW(), NOW())
		`, camp.ID, st.ID, u.ID, camp.ID, st.ID, u.ID).Error; err != nil {
			t.Fatalf("seed pre-N77 ad_orders: %v", err)
		}

		for _, stmt := range []string{
			`ALTER TABLE ad_orders ADD CONSTRAINT fk_ad_campaigns_orders FOREIGN KEY (campaign_id) REFERENCES ad_campaigns(id) ON DELETE NO ACTION`,
			`DROP INDEX IF EXISTS uq_categories_store_type_lower_slug`,
			`DELETE FROM schema_migrations WHERE version LIKE '%n77%'`,
		} {
			if err := db.Exec(stmt).Error; err != nil {
				t.Fatalf("simulate pre-N77 state (%s): %v", stmt, err)
			}
		}

		if err := RunMigrations(db); err != nil {
			t.Fatalf("RunMigrations N77 #1: %v", err)
		}
		if err := RunMigrations(db); err != nil {
			t.Fatalf("RunMigrations N77 #2 (idempotent): %v", err)
		}

		var bankMode, aulaaMode string
		_ = db.Raw(`SELECT payment_mode FROM ad_orders WHERE order_number = 'INV-N77-BANK'`).Scan(&bankMode)
		_ = db.Raw(`SELECT payment_mode FROM ad_orders WHERE order_number = 'INV-N77-AULAA'`).Scan(&aulaaMode)
		if bankMode != "manual_bank" {
			t.Fatalf("expected INV-N77-BANK payment_mode='manual_bank', got %q", bankMode)
		}
		if aulaaMode != "gateway_aulaa" {
			t.Fatalf("expected INV-N77-AULAA payment_mode='gateway_aulaa', got %q", aulaaMode)
		}

		var shadowedFK bool
		_ = db.Raw(`SELECT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid = 'public.ad_orders'::regclass AND conname = 'fk_ad_campaigns_orders')`).Scan(&shadowedFK)
		if shadowedFK {
			t.Fatal("expected legacy NO ACTION FK fk_ad_campaigns_orders to be dropped by N77")
		}
	})
}
