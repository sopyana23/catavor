package database

import (
	"encoding/json"
	"strings"
	"testing"

	"catavor-backend/internal/models"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func openPolicyTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	name := strings.NewReplacer("/", "_", " ", "_").Replace(t.Name())
	db, err := gorm.Open(sqlite.Open("file:"+name+"?mode=memory&cache=shared"),
		&gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.PolicyVersion{}); err != nil {
		t.Fatalf("automigrate PolicyVersion: %v", err)
	}
	return db
}

func TestSeedPlatformPoliciesAndMarkdownBuilder(t *testing.T) {
	if err := SeedPlatformPolicies(nil, false); err == nil {
		t.Fatal("SeedPlatformPolicies(nil) must error")
	}

	md := BuildMarkdownContent("Judul", "Ringkasan", []PolicyArticle{{
		Number:     "Pasal 1",
		Heading:    "Umum",
		Content:    "Isi pasal.",
		Highlights: []string{"Poin A", "Poin B"},
	}})
	if !strings.Contains(md, "# Judul") || !strings.Contains(md, "Pasal 1: Umum") || !strings.Contains(md, "- Poin A") {
		t.Fatalf("unexpected BuildMarkdownContent output:\n%s", md)
	}

	defs := GetDefaultPlatformPolicies()
	if len(defs) == 0 {
		t.Fatal("expected non-empty default platform policies")
	}

	db := openPolicyTestDB(t)

	// First seed inserts all active baseline policy pillars with structured Sections JSON.
	if err := SeedPlatformPolicies(db, false); err != nil {
		t.Fatalf("initial SeedPlatformPolicies(false): %v", err)
	}
	var seeded []models.PolicyVersion
	if err := db.Where("is_active = ?", true).Find(&seeded).Error; err != nil {
		t.Fatal(err)
	}
	if len(seeded) != len(defs) {
		t.Fatalf("seeded active policies = %d, want %d", len(seeded), len(defs))
	}
	var sec PolicySectionData
	if err := json.Unmarshal(seeded[0].Sections, &sec); err != nil || len(sec.Articles) == 0 {
		t.Fatalf("unmarshal policy Sections failed: %v %+v", err, sec)
	}

	// Custom admin version (e.g. v9.9) must NOT be overwritten when overwriteExisting == false,
	// whereas legacy v1.0 row MUST be upgraded automatically.
	firstType := defs[0].Type
	secondType := defs[1].Type
	if err := db.Model(&models.PolicyVersion{}).Where("type = ? AND is_active = ?", firstType, true).
		Updates(map[string]any{"version": "v9.9", "title": "Custom Admin Title"}).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Model(&models.PolicyVersion{}).Where("type = ? AND is_active = ?", secondType, true).
		Updates(map[string]any{"version": "v1.0", "title": "Old Legacy Title"}).Error; err != nil {
		t.Fatal(err)
	}

	if err := SeedPlatformPolicies(db, false); err != nil {
		t.Fatalf("re-run SeedPlatformPolicies(false): %v", err)
	}

	var customRow, upgradedRow models.PolicyVersion
	_ = db.Where("type = ? AND is_active = ?", firstType, true).First(&customRow).Error
	_ = db.Where("type = ? AND is_active = ?", secondType, true).First(&upgradedRow).Error
	if customRow.Version != "v9.9" || customRow.Title != "Custom Admin Title" {
		t.Errorf("custom policy overwritten unexpectedly: %+v", customRow)
	}
	if upgradedRow.Version != defs[1].Version || upgradedRow.Title != defs[1].Title {
		t.Errorf("legacy v1.0 policy was not upgraded: %+v", upgradedRow)
	}

	// overwriteExisting == true appends new active baseline rows and deactivates prior active rows.
	if err := SeedPlatformPolicies(db, true); err != nil {
		t.Fatalf("SeedPlatformPolicies(true): %v", err)
	}
	var activeAfterOverwrite int64
	_ = db.Model(&models.PolicyVersion{}).Where("is_active = ?", true).Count(&activeAfterOverwrite).Error
	if int(activeAfterOverwrite) != len(defs) {
		t.Errorf("active policies after overwrite = %d, want %d", activeAfterOverwrite, len(defs))
	}
}
