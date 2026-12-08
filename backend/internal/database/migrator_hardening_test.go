package database

import (
	"testing"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestEnsureN60MFASchema_ProductionEnforcementAndOptOutAndLocalDev(t *testing.T) {
	// 1. Nil DB guard
	if err := EnsureN60MFASchema(nil); err == nil {
		t.Fatalf("expected error on nil DB")
	}
	if _, err := VerifyProductionSchema(nil); err == nil {
		t.Fatalf("expected VerifyProductionSchema error on nil DB")
	}

	openFreshDB := func(t *testing.T) *gorm.DB {
		t.Helper()
		db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
			Logger: logger.Default.LogMode(logger.Silent),
		})
		if err != nil {
			t.Fatalf("open sqlite: %v", err)
		}
		if err := db.AutoMigrate(
			&models.User{},
			&models.Setting{},
			&models.TwoFactorRecoveryTicket{},
			&models.MFAAuthCompletion{},
			&models.MFAAccountLockout{},
			&models.MFAChallengeFailure{},
		); err != nil {
			t.Fatalf("automigrate: %v", err)
		}
		return db
	}

	origCfg := config.AppConfig
	t.Cleanup(func() { config.AppConfig = origCfg })

	// 2. Production env enforces two_factor_enforced=true on platform staff ONLY (never merchants)
	dbProd := openFreshDB(t)
	staff := models.User{Name: "Ops Staff", Email: "staff@catavor.test", PlatformRole: "finance", TwoFactorEnforced: false}
	merchant := models.User{Name: "Merchant", Email: "owner@catavor.test", PlatformRole: "", TwoFactorEnforced: false}
	if err := dbProd.Create(&staff).Error; err != nil {
		t.Fatal(err)
	}
	if err := dbProd.Create(&merchant).Error; err != nil {
		t.Fatal(err)
	}

	config.AppConfig = &config.Config{AppEnv: "production"}
	if err := EnsureN60MFASchema(dbProd); err != nil {
		t.Fatalf("EnsureN60MFASchema(prod): %v", err)
	}
	var gotStaff, gotMerchant models.User
	dbProd.First(&gotStaff, staff.ID)
	dbProd.First(&gotMerchant, merchant.ID)
	if !gotStaff.TwoFactorEnforced {
		t.Fatalf("expected platform staff two_factor_enforced=true in production")
	}
	if gotMerchant.TwoFactorEnforced {
		t.Fatalf("merchant without platform_role must NOT be forced into staff MFA")
	}

	// 3. Explicit Superadmin opt-out setting platform_staff_mfa_required="false" skips enforcement
	dbOptOut := openFreshDB(t)
	staff2 := models.User{Name: "Support Staff", Email: "support@catavor.test", PlatformRole: "support", TwoFactorEnforced: false}
	if err := dbOptOut.Create(&staff2).Error; err != nil {
		t.Fatal(err)
	}
	if err := dbOptOut.Create(&models.Setting{Key: "platform_staff_mfa_required", Value: "false"}).Error; err != nil {
		t.Fatal(err)
	}
	config.AppConfig = &config.Config{AppEnv: "production"}
	if err := EnsureN60MFASchema(dbOptOut); err != nil {
		t.Fatalf("EnsureN60MFASchema(opt-out): %v", err)
	}
	var gotStaff2 models.User
	dbOptOut.First(&gotStaff2, staff2.ID)
	if gotStaff2.TwoFactorEnforced {
		t.Fatalf("explicit platform_staff_mfa_required=false must leave two_factor_enforced=false")
	}

	// 4. Local dev env leaves staff two_factor_enforced=false
	dbLocal := openFreshDB(t)
	staff3 := models.User{Name: "Dev Admin", Email: "dev@catavor.test", PlatformRole: "superadmin", TwoFactorEnforced: false}
	if err := dbLocal.Create(&staff3).Error; err != nil {
		t.Fatal(err)
	}
	config.AppConfig = &config.Config{AppEnv: "local"}
	if err := EnsureN60MFASchema(dbLocal); err != nil {
		t.Fatalf("EnsureN60MFASchema(local): %v", err)
	}
	var gotStaff3 models.User
	dbLocal.First(&gotStaff3, staff3.ID)
	if gotStaff3.TwoFactorEnforced {
		t.Fatalf("local env must preserve two_factor_enforced=false")
	}

	// 5. VerifyProductionSchema reports missing schema_migrations table cleanly
	issues, err := VerifyProductionSchema(dbLocal)
	if err != nil {
		t.Fatalf("VerifyProductionSchema returned error: %v", err)
	}
	if len(issues) == 0 {
		t.Fatalf("expected VerifyProductionSchema to report missing schema_migrations table")
	}
}
