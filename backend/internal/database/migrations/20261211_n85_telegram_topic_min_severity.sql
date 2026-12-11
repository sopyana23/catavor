-- N-85: Per-Topic Minimum Severity Filter for Telegram Routing
-- Adds an idempotent minimum severity threshold ('info' | 'warning' | 'critical')
-- so noisy informational events can be filtered per topic while critical/backup alerts remain protected.

ALTER TABLE IF EXISTS telegram_topics
    ADD COLUMN IF NOT EXISTS min_severity VARCHAR(24) NOT NULL DEFAULT 'info';
