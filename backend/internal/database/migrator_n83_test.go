package database

import (
	"strings"
	"testing"
)

func TestN83TelegramBotOutboxMigrationEmbeddedAndIdempotent(t *testing.T) {
	files, err := loadMigrations()
	if err != nil {
		t.Fatalf("loadMigrations failed: %v", err)
	}
	var found *migrationFile
	for i := range files {
		if files[i].version == "20261210_n83_telegram_bot_outbox_engine.sql" {
			found = &files[i]
			break
		}
	}
	if found == nil {
		t.Fatalf("expected 20261210_n83_telegram_bot_outbox_engine.sql to be embedded in migrationFS")
	}

	for _, table := range []string{
		"CREATE TABLE IF NOT EXISTS telegram_bots",
		"CREATE TABLE IF NOT EXISTS telegram_groups",
		"CREATE TABLE IF NOT EXISTS telegram_topics",
		"CREATE TABLE IF NOT EXISTS telegram_outbox_logs",
	} {
		if !strings.Contains(found.body, table) {
			t.Errorf("n83 migration missing idempotent DDL: %q", table)
		}
	}
	for _, idx := range []string{
		"uidx_telegram_bots_fingerprint",
		"uidx_telegram_groups_chat_id",
		"uidx_tg_group_thread",
		"idx_tg_outbox_status_sched",
		"idx_tg_outbox_bot_status",
		"idx_tg_outbox_group_status",
		"idx_tg_outbox_topic_status",
	} {
		if !strings.Contains(found.body, idx) {
			t.Errorf("n83 migration missing expected index %q", idx)
		}
	}
	if strings.Contains(strings.ToUpper(found.body), "DROP TABLE") {
		t.Error("n83 migration must not contain destructive DROP TABLE statements")
	}
}

func TestN84DatabaseBackupMonitoringMigrationEmbeddedAndIdempotent(t *testing.T) {
	files, err := loadMigrations()
	if err != nil {
		t.Fatalf("loadMigrations failed: %v", err)
	}
	var found *migrationFile
	for i := range files {
		if files[i].version == "20261210_n84_database_backup_monitoring.sql" {
			found = &files[i]
			break
		}
	}
	if found == nil {
		t.Fatalf("expected 20261210_n84_database_backup_monitoring.sql to be embedded in migrationFS")
	}
	for _, snippet := range []string{
		"CREATE TABLE IF NOT EXISTS database_backup_policies",
		"CREATE TABLE IF NOT EXISTS database_backup_runs",
		"ON CONFLICT (id) DO NOTHING",
		"idx_db_backup_kind_created",
		"idx_db_backup_status_created",
	} {
		if !strings.Contains(found.body, snippet) {
			t.Errorf("n84 migration missing expected DDL/seed snippet %q", snippet)
		}
	}
	if strings.Contains(strings.ToUpper(found.body), "DROP TABLE") {
		t.Error("n84 migration must not contain destructive DROP TABLE statements")
	}
}

func TestN85TelegramTopicMinSeverityMigrationEmbeddedAndIdempotent(t *testing.T) {
	files, err := loadMigrations()
	if err != nil {
		t.Fatalf("loadMigrations failed: %v", err)
	}
	var found *migrationFile
	for i := range files {
		if files[i].version == "20261211_n85_telegram_topic_min_severity.sql" {
			found = &files[i]
			break
		}
	}
	if found == nil {
		t.Fatalf("expected 20261211_n85_telegram_topic_min_severity.sql to be embedded in migrationFS")
	}
	for _, snippet := range []string{
		"ALTER TABLE IF EXISTS telegram_topics",
		"ADD COLUMN IF NOT EXISTS min_severity",
		"DEFAULT 'info'",
	} {
		if !strings.Contains(found.body, snippet) {
			t.Errorf("n85 migration missing expected idempotent snippet %q", snippet)
		}
	}
	if strings.Contains(strings.ToUpper(found.body), "DROP") {
		t.Error("n85 migration must not contain destructive DROP statements")
	}
}
