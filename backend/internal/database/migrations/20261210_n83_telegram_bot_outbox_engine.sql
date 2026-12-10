-- N-83: Dynamic Multi-Bot Telegram Management, Group/Topic Event Router, and Anti-Spam Transactional Outbox
-- Self-contained and idempotent so both fresh empty databases (DB_AUTO_MIGRATE=true or false)
-- and existing production databases apply cleanly without relying on prior ORM tables.

CREATE TABLE IF NOT EXISTS telegram_bots (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    bot_username VARCHAR(120) NOT NULL DEFAULT '',
    token_encrypted TEXT NOT NULL,
    token_masked VARCHAR(64) NOT NULL,
    token_fingerprint VARCHAR(64) NOT NULL,
    description VARCHAR(255) NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_verified_at TIMESTAMPTZ,
    last_error TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uidx_telegram_bots_fingerprint ON telegram_bots (token_fingerprint);
CREATE INDEX IF NOT EXISTS idx_telegram_bots_active ON telegram_bots (is_active);

CREATE TABLE IF NOT EXISTS telegram_groups (
    id BIGSERIAL PRIMARY KEY,
    default_bot_id BIGINT NOT NULL REFERENCES telegram_bots(id) ON DELETE RESTRICT,
    name VARCHAR(140) NOT NULL,
    chat_id VARCHAR(64) NOT NULL,
    chat_type VARCHAR(32) NOT NULL DEFAULT 'supergroup',
    is_forum BOOLEAN NOT NULL DEFAULT TRUE,
    min_interval_ms INTEGER NOT NULL DEFAULT 3500,
    rate_limited_until TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uidx_telegram_groups_chat_id ON telegram_groups (chat_id);
CREATE INDEX IF NOT EXISTS idx_tg_group_default_bot ON telegram_groups (default_bot_id);
CREATE INDEX IF NOT EXISTS idx_telegram_groups_active ON telegram_groups (is_active);
CREATE INDEX IF NOT EXISTS idx_telegram_groups_rate_limited ON telegram_groups (rate_limited_until);

CREATE TABLE IF NOT EXISTS telegram_topics (
    id BIGSERIAL PRIMARY KEY,
    group_id BIGINT NOT NULL REFERENCES telegram_groups(id) ON DELETE CASCADE,
    bot_override_id BIGINT REFERENCES telegram_bots(id) ON DELETE SET NULL,
    name VARCHAR(140) NOT NULL,
    thread_id INTEGER NOT NULL DEFAULT 0,
    event_categories JSONB NOT NULL DEFAULT '[]'::jsonb,
    dispatch_mode VARCHAR(32) NOT NULL DEFAULT 'smart_digest',
    burst_window_sec INTEGER NOT NULL DEFAULT 20,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uidx_tg_group_thread ON telegram_topics (group_id, thread_id);
CREATE INDEX IF NOT EXISTS idx_tg_topic_group ON telegram_topics (group_id);
CREATE INDEX IF NOT EXISTS idx_tg_topic_bot_override ON telegram_topics (bot_override_id);
CREATE INDEX IF NOT EXISTS idx_telegram_topics_active ON telegram_topics (is_active);

CREATE TABLE IF NOT EXISTS telegram_outbox_logs (
    id BIGSERIAL PRIMARY KEY,
    bot_id BIGINT REFERENCES telegram_bots(id) ON DELETE SET NULL,
    bot_name_snapshot VARCHAR(120) NOT NULL DEFAULT '',
    bot_username_snapshot VARCHAR(120) NOT NULL DEFAULT '',
    group_id BIGINT REFERENCES telegram_groups(id) ON DELETE SET NULL,
    group_name_snapshot VARCHAR(140) NOT NULL DEFAULT '',
    chat_id_snapshot VARCHAR(64) NOT NULL,
    topic_id BIGINT REFERENCES telegram_topics(id) ON DELETE SET NULL,
    topic_name_snapshot VARCHAR(140) NOT NULL DEFAULT '',
    thread_id_snapshot INTEGER NOT NULL DEFAULT 0,
    event_category VARCHAR(50) NOT NULL,
    event_key VARCHAR(100) NOT NULL,
    severity VARCHAR(24) NOT NULL DEFAULT 'info',
    dedup_key VARCHAR(191) NOT NULL DEFAULT '',
    title VARCHAR(200) NOT NULL DEFAULT '',
    message_text TEXT NOT NULL,
    batch_count INTEGER NOT NULL DEFAULT 1,
    batch_items JSONB,
    status VARCHAR(32) NOT NULL DEFAULT 'queued',
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    http_status INTEGER NOT NULL DEFAULT 0,
    telegram_message_id BIGINT NOT NULL DEFAULT 0,
    retry_after_sec INTEGER NOT NULL DEFAULT 0,
    last_error TEXT NOT NULL DEFAULT '',
    scheduled_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    locked_at TIMESTAMPTZ,
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tg_outbox_status_sched ON telegram_outbox_logs (status, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_tg_outbox_bot_status ON telegram_outbox_logs (bot_id, status);
CREATE INDEX IF NOT EXISTS idx_tg_outbox_group_status ON telegram_outbox_logs (group_id, status);
CREATE INDEX IF NOT EXISTS idx_tg_outbox_topic_status ON telegram_outbox_logs (topic_id, status);
CREATE INDEX IF NOT EXISTS idx_tg_outbox_chat_id ON telegram_outbox_logs (chat_id_snapshot);
CREATE INDEX IF NOT EXISTS idx_tg_outbox_event_cat ON telegram_outbox_logs (event_category);
CREATE INDEX IF NOT EXISTS idx_tg_outbox_dedup ON telegram_outbox_logs (dedup_key);
CREATE INDEX IF NOT EXISTS idx_tg_outbox_created ON telegram_outbox_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tg_outbox_sent_at ON telegram_outbox_logs (sent_at);
