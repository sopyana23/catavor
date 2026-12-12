-- N-87: Compliance Strikes, Suspension Expiry, Separate Report Official Reason, and Subscription Expiry Reminders (H-7 / H-1)
-- Safe, idempotent, non-destructive migration compatible with fresh and production databases.

ALTER TABLE IF EXISTS stores
    ADD COLUMN IF NOT EXISTS strike_count INT NOT NULL DEFAULT 0;

ALTER TABLE IF EXISTS stores
    ADD COLUMN IF NOT EXISTS strike_acknowledged_count INT NOT NULL DEFAULT 0;

ALTER TABLE IF EXISTS stores
    ADD COLUMN IF NOT EXISTS suspended_until TIMESTAMPTZ NULL;

ALTER TABLE IF EXISTS stores
    ADD COLUMN IF NOT EXISTS last_strike_at TIMESTAMPTZ NULL;

ALTER TABLE IF EXISTS stores
    ADD COLUMN IF NOT EXISTS plan_h7_reminded_at TIMESTAMPTZ NULL;

ALTER TABLE IF EXISTS stores
    ADD COLUMN IF NOT EXISTS plan_h1_reminded_at TIMESTAMPTZ NULL;

ALTER TABLE IF EXISTS reports
    ADD COLUMN IF NOT EXISTS official_reason TEXT NOT NULL DEFAULT '';

ALTER TABLE IF EXISTS reports
    ADD COLUMN IF NOT EXISTS suspend_duration_days INT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_stores_strike_count
    ON stores (strike_count);

CREATE INDEX IF NOT EXISTS idx_stores_suspended_until
    ON stores (suspended_until);

-- Guarded idempotent backfill: populate strike_count from historical warning_issued reports only when strike_count is still 0.
DO $$
BEGIN
    IF to_regclass('public.stores') IS NOT NULL AND to_regclass('public.reports') IS NOT NULL THEN
        UPDATE stores s
        SET strike_count = agg.cnt,
            last_strike_at = agg.last_at
        FROM (
            SELECT store_id,
                   COUNT(*)::INT AS cnt,
                   MAX(COALESCE(reviewed_at, updated_at, created_at)) AS last_at
            FROM reports
            WHERE action_taken = 'warning_issued'
            GROUP BY store_id
        ) agg
        WHERE s.id = agg.store_id
          AND s.strike_count = 0
          AND agg.cnt > 0;
    END IF;
END $$;
