package database

import (
	"strings"
	"testing"
)

func TestN79StoreThemeConfigMigrationEmbeddedAndGuarded(t *testing.T) {
	files, err := loadMigrations()
	if err != nil {
		t.Fatalf("loadMigrations failed: %v", err)
	}
	var found *migrationFile
	for i := range files {
		if files[i].version == "20261207_n79_store_theme_config.sql" {
			found = &files[i]
			break
		}
	}
	if found == nil {
		t.Fatalf("expected 20261207_n79_store_theme_config.sql to be embedded in migrationFS")
	}
	if !strings.Contains(found.body, "to_regclass('public.stores')") {
		t.Fatalf("n79 migration must guard public.stores existence")
	}
	if !strings.Contains(found.body, "ADD COLUMN IF NOT EXISTS theme_config JSONB") {
		t.Fatalf("n79 migration must add theme_config JSONB idempotently")
	}
}
