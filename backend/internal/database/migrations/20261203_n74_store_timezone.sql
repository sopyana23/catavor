-- N-74: Add store reporting timezone column (`timezone`) on stores table.
-- Preserves `registration_timezone` as an immutable registration audit record while allowing merchants
-- outside WIB (WITA, WIT, and international IANA zones) to view and export analytics/reports in their own timezone.
-- Safe on both fresh PostgreSQL bootstrap and existing production databases.

DO $$
BEGIN
    IF to_regclass('public.stores') IS NOT NULL
       AND (SELECT relkind FROM pg_class WHERE oid = to_regclass('public.stores')) = 'r' THEN
        ALTER TABLE stores
            ADD COLUMN IF NOT EXISTS timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta';

        -- Backfill existing stores from their recorded registration_timezone when set and non-default.
        UPDATE stores
        SET timezone = registration_timezone
        WHERE COALESCE(TRIM(timezone), '') IN ('', 'Asia/Jakarta')
          AND COALESCE(TRIM(registration_timezone), '') NOT IN ('', 'Asia/Jakarta');
    END IF;
END $$;
