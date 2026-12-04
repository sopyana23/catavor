package models

import (
	"slices"
	"testing"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestListActivePlatformStaffRoleSlugs(t *testing.T) {
	// 1. nil DB returns sorted built-in roles + legacy "admin"
	gotNil, err := ListActivePlatformStaffRoleSlugs(nil)
	if err != nil {
		t.Fatalf("nil db error: %v", err)
	}
	for _, want := range []string{"admin", "compliance", "content", "finance", "superadmin", "support"} {
		if !slices.Contains(gotNil, want) {
			t.Errorf("nil db missing built-in role %q in %v", want, gotNil)
		}
	}

	// 2. DB without platform_roles table returns built-in roles cleanly
	dbNoTable, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		t.Fatal(err)
	}
	gotNoTable, err := ListActivePlatformStaffRoleSlugs(dbNoTable)
	if err != nil {
		t.Fatalf("no-table db error: %v", err)
	}
	if !slices.Equal(gotNil, gotNoTable) {
		t.Fatalf("no-table roles %v != nil roles %v", gotNoTable, gotNil)
	}

	// 3. DB with platform_roles merges normalized custom slugs and skips reserved/blank/null-byte slugs
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		t.Fatal(err)
	}
	if err := db.AutoMigrate(&PlatformRole{}); err != nil {
		t.Fatal(err)
	}
	seedRoles := []PlatformRole{
		{Slug: "  Security_Auditor ", Name: "Security Auditor"},
		{Slug: "ops_lead", Name: "Ops Lead"},
		{Slug: "merchant", Name: "Reserved Merchant"},
		{Slug: "guest", Name: "Reserved Guest"},
		{Slug: "   ", Name: "Blank"},
		{Slug: "bad\x00role", Name: "Null Byte"},
	}
	for _, r := range seedRoles {
		if err := db.Create(&r).Error; err != nil {
			t.Fatalf("seed role %q: %v", r.Slug, err)
		}
	}
	gotCustom, err := ListActivePlatformStaffRoleSlugs(db)
	if err != nil {
		t.Fatalf("custom roles error: %v", err)
	}
	if !slices.Contains(gotCustom, "security_auditor") || !slices.Contains(gotCustom, "ops_lead") {
		t.Fatalf("expected custom roles security_auditor and ops_lead in %v", gotCustom)
	}
	for _, forbidden := range []string{"merchant", "guest", "", "bad\x00role"} {
		if slices.Contains(gotCustom, forbidden) {
			t.Errorf("forbidden slug %q must not appear in %v", forbidden, gotCustom)
		}
	}

	// 4. DB with broken platform_roles schema triggers Pluck error (fail-closed)
	dbErr, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		t.Fatal(err)
	}
	if err := dbErr.Exec(`CREATE TABLE platform_roles (id INTEGER PRIMARY KEY)`).Error; err != nil {
		t.Fatal(err)
	}
	if _, err := ListActivePlatformStaffRoleSlugs(dbErr); err == nil {
		t.Fatal("expected error when platform_roles table lacks slug column")
	}
}
