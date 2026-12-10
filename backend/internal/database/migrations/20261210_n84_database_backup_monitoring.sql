-- N-84: Normalized Database Backup Monitoring & SLA Watchdog Tables
-- Idempotent across fresh databases and existing production installs (DB_AUTO_MIGRATE=false safe).

CREATE TABLE IF NOT EXISTS database_backup_policies (
    id BIGINT PRIMARY KEY,
    expected_interval_hours INT NOT NULL DEFAULT 6,
    grace_minutes INT NOT NULL DEFAULT 60,
    pitr_basebackup_interval_hours INT NOT NULL DEFAULT 24,
    notify_on_success BOOLEAN NOT NULL DEFAULT TRUE,
    notify_on_failure BOOLEAN NOT NULL DEFAULT TRUE,
    watchdog_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    last_reconciled_state_ts VARCHAR(64) NOT NULL DEFAULT '',
    last_overdue_alert_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO database_backup_policies (
    id,
    expected_interval_hours,
    grace_minutes,
    pitr_basebackup_interval_hours,
    notify_on_success,
    notify_on_failure,
    watchdog_enabled,
    last_reconciled_state_ts,
    created_at,
    updated_at
) VALUES (
    1,
    6,
    60,
    24,
    TRUE,
    TRUE,
    TRUE,
    '',
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS database_backup_runs (
    id BIGSERIAL PRIMARY KEY,
    job_kind VARCHAR(50) NOT NULL,
    status VARCHAR(24) NOT NULL,
    trigger_source VARCHAR(32) NOT NULL DEFAULT 'cron',
    artifact_name VARCHAR(255) NOT NULL DEFAULT '',
    size_bytes BIGINT NOT NULL DEFAULT 0,
    checksum_sha256 VARCHAR(64) NOT NULL DEFAULT '',
    duration_ms BIGINT NOT NULL DEFAULT 0,
    encrypted_gpg BOOLEAN NOT NULL DEFAULT FALSE,
    r2_synced BOOLEAN NOT NULL DEFAULT FALSE,
    error_message TEXT NOT NULL DEFAULT '',
    finished_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_db_backup_kind_created
    ON database_backup_runs (job_kind, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_db_backup_status_created
    ON database_backup_runs (status, created_at DESC);
