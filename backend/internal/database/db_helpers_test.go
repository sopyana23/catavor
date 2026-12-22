package database

import (
	"crypto/sha256"
	"encoding/hex"
	"testing"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"

	"gorm.io/datatypes"
)

func TestDatabaseSeedersAndHelpers_SQLite(t *testing.T) {
	p1 := randomSeedPassword()
	p2 := randomSeedPassword()
	if len(p1) < 32 || p1 == p2 {
		t.Fatalf("randomSeedPassword weak or non-unique: %q vs %q", p1, p2)
	}

	db := migSQLiteDB(t)
	mustAutoMigrate(db, "test_safe_domains", &models.SafeDomain{})
	// Passing nil pointer triggers error path without panicking
	_ = captureLog(t, func() {
		mustAutoMigrate(db, "broken_group", struct{ Invalid chan int }{})
	})

	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Category{},
		&models.SupportCannedResponse{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
		&models.PolicyVersion{},
	); err != nil {
		t.Fatalf("AutoMigrate err=%v", err)
	}

	// 1. Canned responses
	seedDefaultCannedResponses(db)
	var cannedCount int64
	db.Model(&models.SupportCannedResponse{}).Count(&cannedCount)
	if cannedCount != 7 {
		t.Fatalf("canned responses count = %d, want 7", cannedCount)
	}

	// 2. RBAC seeding + orphan deprecation cleanup + idempotent 2nd run
	deprecatedPerm := models.PlatformPermission{Key: "content:articles:manage", Group: "content", Name: "Deprecated"}
	_ = db.Create(&deprecatedPerm).Error
	seedDefaultRBAC(db)
	var depLeft int64
	db.Model(&models.PlatformPermission{}).Where("key = ?", "content:articles:manage").Count(&depLeft)
	if depLeft != 0 {
		t.Fatalf("deprecated permission not purged: count=%d", depLeft)
	}
	var roleCount int64
	db.Model(&models.PlatformRole{}).Count(&roleCount)
	if roleCount < 4 {
		t.Fatalf("expected >=4 RBAC system roles, got %d", roleCount)
	}
	seedDefaultRBAC(db)

	// 3. Safe domains + idempotency
	seedDefaultSafeDomains(db)
	var domCount int64
	db.Model(&models.SafeDomain{}).Count(&domCount)
	if domCount != 3 {
		t.Fatalf("safe domains count = %d, want 3", domCount)
	}
	seedDefaultSafeDomains(db)

	// 4. Policies
	seedDefaultPolicies(db)
	var polCount int64
	db.Model(&models.PolicyVersion{}).Where("is_active = ?", true).Count(&polCount)
	if polCount < 6 {
		t.Fatalf("active policies count = %d, want >=6", polCount)
	}

	// 5. seedDefaultData (production mode redacts password from logs)
	prevCfg := config.AppConfig
	t.Cleanup(func() { config.AppConfig = prevCfg })
	config.AppConfig = &config.Config{AppEnv: "production"}
	out := captureLog(t, func() {
		seedDefaultData(db)
	})
	if len(out) == 0 {
		t.Fatal("expected structured warning log on seedDefaultData")
	}
	var adidas models.Store
	if err := db.Where("slug = ?", "adidas").First(&adidas).Error; err != nil {
		t.Fatalf("expected adidas store seeded: %v", err)
	}
	var catCount int64
	db.Model(&models.Category{}).Where("store_id = ?", adidas.ID).Count(&catCount)
	if catCount != 5 {
		t.Fatalf("adidas categories count = %d, want 5", catCount)
	}

	// 6. ensureStoreCategoriesPopulated: early return when categories exist, then populate when empty
	ensureStoreCategoriesPopulated(db)
	_ = db.Where("1 = 1").Delete(&models.Category{}).Error
	extraStore := models.Store{
		UserID:        adidas.UserID,
		Slug:          "toko-master-kelas",
		StoreTitle:    "Master Kelas",
		MasterClasses: datatypes.JSON(`[" Burung Kicau ","Ikan & Koi","   ","Reptil/Amfibi"]`),
	}
	if err := db.Create(&extraStore).Error; err != nil {
		t.Fatalf("create extraStore err=%v", err)
	}
	ensureStoreCategoriesPopulated(db)
	var repopulated int64
	db.Model(&models.Category{}).Where("store_id = ?", extraStore.ID).Count(&repopulated)
	if repopulated != 3 {
		t.Fatalf("repopulated categories for extraStore = %d, want 3 (blank entry skipped)", repopulated)
	}
	var koi models.Category
	if err := db.Where("store_id = ? AND slug = ?", extraStore.ID, "ikan-koi").First(&koi).Error; err != nil {
		t.Fatalf("expected normalized slug 'ikan-koi': %v", err)
	}
}

func TestVerifyProductionSchema_DetectsMissingDriftAndPassesClean(t *testing.T) {
	emptyDB := migSQLiteDB(t)
	issuesEmpty, err := VerifyProductionSchema(emptyDB)
	if err != nil {
		t.Fatalf("VerifyProductionSchema empty err=%v", err)
	}
	if len(issuesEmpty) < 5 {
		t.Fatalf("expected multiple schema issues on empty DB, got %v", issuesEmpty)
	}

	cleanDB := migSQLiteDB(t)
	if err := cleanDB.AutoMigrate(
		&schemaMigration{},
		&models.User{},
		&models.UserSession{},
		&models.ActivityLog{},
		&models.TwoFactorRecoveryTicket{},
		&models.MFAAuthCompletion{},
		&models.MFAAccountLockout{},
		&models.MFAChallengeFailure{},
	); err != nil {
		t.Fatalf("AutoMigrate cleanDB err=%v", err)
	}

	files, err := loadMigrations()
	if err != nil || len(files) == 0 {
		t.Fatalf("loadMigrations err=%v len=%d", err, len(files))
	}

	// Seed drifted checksum for first file and leave last file unapplied
	badSum := sha256.Sum256([]byte("tampered"))
	_ = cleanDB.Create(&schemaMigration{Version: files[0].version, Checksum: hex.EncodeToString(badSum[:])}).Error
	for i := 1; i < len(files)-1; i++ {
		_ = cleanDB.Create(&schemaMigration{Version: files[i].version, Checksum: files[i].checksum}).Error
	}

	issuesDrift, err := VerifyProductionSchema(cleanDB)
	if err != nil {
		t.Fatalf("VerifyProductionSchema drift err=%v", err)
	}
	if len(issuesDrift) != 2 {
		t.Fatalf("expected 2 issues (1 drift + 1 unapplied), got %v", issuesDrift)
	}

	for _, env := range []string{"staging", "production", "prod"} {
		if err := verifyRuntimeSchema(cleanDB, env); err == nil {
			t.Fatalf("%s accepted drift with migrations disabled", env)
		}
	}
	if err := verifyRuntimeSchema(emptyDB, "local"); err != nil {
		t.Fatalf("local opt-out failed: %v", err)
	}
	// Repair checksum and apply final migration -> expect 0 issues
	_ = cleanDB.Model(&schemaMigration{}).Where("version = ?", files[0].version).Update("checksum", files[0].checksum).Error
	_ = cleanDB.Create(&schemaMigration{Version: files[len(files)-1].version, Checksum: files[len(files)-1].checksum}).Error

	if err := verifyRuntimeSchema(cleanDB, "production"); err != nil {
		t.Fatalf("verified production schema rejected: %v", err)
	}
	issuesClean, err := VerifyProductionSchema(cleanDB)
	if err != nil {
		t.Fatalf("VerifyProductionSchema clean err=%v", err)
	}
	if len(issuesClean) != 0 {
		t.Fatalf("expected 0 issues on verified DB, got %v", issuesClean)
	}
}
