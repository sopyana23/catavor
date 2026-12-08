package database

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestN82SyncSubscriptionPolicyMigrationEmbeddedGuardedAndConsistent(t *testing.T) {
	files, err := loadMigrations()
	if err != nil {
		t.Fatalf("loadMigrations failed: %v", err)
	}
	var found *migrationFile
	for i := range files {
		if files[i].version == "20261208_n82_sync_subscription_policy_webp.sql" {
			found = &files[i]
			break
		}
	}
	if found == nil {
		t.Fatalf("expected 20261208_n82_sync_subscription_policy_webp.sql to be embedded in migrationFS")
	}
	if !strings.Contains(found.body, "to_regclass('public.policy_versions')") {
		t.Fatalf("n82 migration must guard public.policy_versions existence")
	}
	if !strings.Contains(found.body, "relkind") {
		t.Fatalf("n82 migration must verify policy_versions is a table (relkind = 'r')")
	}
	if !strings.Contains(found.body, "50 MB") || !strings.Contains(found.body, "multi-gigabyte") {
		t.Fatalf("n82 migration must restrict UPDATE to unmodified legacy storage rows")
	}

	// Extract $json$...$json$ block and verify it matches PolicySectionData + current default policy
	start := strings.Index(found.body, "$json$")
	end := strings.LastIndex(found.body, "$json$")
	if start < 0 || end <= start {
		t.Fatalf("n82 migration missing $json$...$json$ sections payload")
	}
	rawJSON := strings.TrimSpace(found.body[start+len("$json$") : end])
	var parsed PolicySectionData
	if err := json.Unmarshal([]byte(rawJSON), &parsed); err != nil {
		t.Fatalf("n82 sections JSON invalid: %v", err)
	}
	if len(parsed.Articles) != 4 {
		t.Fatalf("n82 sections expected 4 articles, got %d", len(parsed.Articles))
	}
	for _, forbidden := range []string{"50 MB", "500 MB", "multi-gigabyte", "Enterprise", "Kuota Penyimpanan Media"} {
		if strings.Contains(rawJSON, forbidden) {
			t.Fatalf("n82 sections payload must not contain legacy phrase %q", forbidden)
		}
	}

	// Confirm Go default policy_defaults.go matches the migrated sections structurally
	var subDef *PolicyDefinition
	for _, def := range GetDefaultPlatformPolicies() {
		if def.Type == "subscription" {
			d := def
			subDef = &d
			break
		}
	}
	if subDef == nil {
		t.Fatalf("default subscription policy missing")
	}
	if strings.Contains(subDef.SummaryOfChanges, "Enterprise") {
		t.Fatalf("default subscription policy SummaryOfChanges must not reference legacy Enterprise tier")
	}
	if parsed.Summary != subDef.Sections.Summary {
		t.Fatalf("n82 summary mismatch with policy_defaults.go:\ngot:  %q\nwant: %q", parsed.Summary, subDef.Sections.Summary)
	}
	if parsed.Articles[0].Heading != subDef.Sections.Articles[0].Heading {
		t.Fatalf("n82 Pasal 1 heading mismatch: got %q want %q", parsed.Articles[0].Heading, subDef.Sections.Articles[0].Heading)
	}
}
