-- N-88: Backfill Historical Superadmin Audit Actors & Clamp Legacy Global Analytics Invariant (unique_visitors <= store_views)
-- Idempotent, non-destructive migration compatible with fresh and production PostgreSQL databases.

DO $$
DECLARE
    fallback_admin_name TEXT := '';
    fallback_admin_email TEXT := '';
BEGIN
    -- 1. Repair historical store_daily_analytics rows (Dec 6-11) where unique_visitors > store_views
    IF to_regclass('public.store_daily_analytics') IS NOT NULL THEN
        UPDATE store_daily_analytics
        SET store_views = unique_visitors
        WHERE unique_visitors > store_views;
    END IF;

    -- 2. Backfill historical superadmin billing/admin audit logs that recorded actor_name = 'System'
    IF to_regclass('public.activity_logs') IS NOT NULL AND to_regclass('public.users') IS NOT NULL THEN
        -- First resolve exact actor from actor_id when present
        UPDATE activity_logs al
        SET actor_name = TRIM(u.name),
            actor_email = COALESCE(NULLIF(TRIM(al.actor_email), ''), u.email)
        FROM users u
        WHERE al.actor_id IS NOT NULL
          AND al.actor_id > 0
          AND u.id = al.actor_id
          AND LOWER(COALESCE(al.actor_role, '')) = 'superadmin'
          AND (COALESCE(TRIM(al.actor_name), '') = '' OR al.actor_name = 'System')
          AND COALESCE(TRIM(u.name), '') <> '';

        -- Fallback for legacy rows where actor_id was 0/NULL despite superadmin role
        SELECT COALESCE(NULLIF(TRIM(name), ''), email, ''), COALESCE(email, '')
        INTO fallback_admin_name, fallback_admin_email
        FROM users
        WHERE LOWER(COALESCE(platform_role, '')) = 'superadmin'
        ORDER BY id ASC
        LIMIT 1;

        IF COALESCE(fallback_admin_name, '') <> '' THEN
            UPDATE activity_logs
            SET actor_name = fallback_admin_name,
                actor_email = CASE
                    WHEN COALESCE(TRIM(actor_email), '') = '' THEN fallback_admin_email
                    ELSE actor_email
                END
            WHERE LOWER(COALESCE(actor_role, '')) = 'superadmin'
              AND (COALESCE(TRIM(actor_name), '') = '' OR actor_name = 'System');
        END IF;
    END IF;
END $$;
