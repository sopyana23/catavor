package database

import (
	"strings"
	"testing"
)

func TestN81PlanWebPValueFeaturesMigrationEmbeddedAndGuarded(t *testing.T) {
	files, err := loadMigrations()
	if err != nil {
		t.Fatalf("loadMigrations failed: %v", err)
	}
	var found *migrationFile
	for i := range files {
		if files[i].version == "20261208_n81_plan_webp_value_features.sql" {
			found = &files[i]
			break
		}
	}
	if found == nil {
		t.Fatalf("expected 20261208_n81_plan_webp_value_features.sql to be embedded in migrationFS")
	}
	if !strings.Contains(found.body, "to_regclass('public.subscription_plans')") {
		t.Fatalf("n81 migration must guard public.subscription_plans existence")
	}
	if !strings.Contains(found.body, "relkind") {
		t.Fatalf("n81 migration must verify relation is a table (relkind = 'r')")
	}
	if !strings.Contains(found.body, "Hingga 10 foto HD/item (WebP otomatis)") {
		t.Fatalf("n81 migration must upgrade legacy storage feature labels to WebP value copy")
	}
}
