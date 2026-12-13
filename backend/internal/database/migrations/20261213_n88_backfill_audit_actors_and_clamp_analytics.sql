-- N-88: Clamp Legacy Global Analytics Invariant (unique_visitors <= store_views)
-- Idempotent, non-destructive migration compatible with fresh and production PostgreSQL databases.
-- Note: activity_logs is cryptographically hash-chained and guarded by trg_activity_logs_append_only,
-- so legacy superadmin 'System' rows are intentionally NOT mutated in SQL; they are enriched
-- non-destructively at read time in activity_log_handler.go to preserve audit chain integrity.

DO $$
BEGIN
    IF to_regclass('public.store_daily_analytics') IS NOT NULL THEN
        UPDATE store_daily_analytics
        SET store_views = unique_visitors
        WHERE unique_visitors > store_views;
    END IF;
END $$;
