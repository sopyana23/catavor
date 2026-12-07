-- N-80: Add storefront Hero Cover Banner columns (`store_cover_url`, `store_cover_position`) on stores table.
-- Supports Overlap Cover presentation across Desktop, Tablet, and Mobile storefronts with focal point control
-- (`top` | `center` | `bottom`). Safe on both fresh PostgreSQL bootstrap and existing production databases (idempotent).

DO $$
BEGIN
    IF to_regclass('public.stores') IS NOT NULL
       AND (SELECT relkind FROM pg_class WHERE oid = to_regclass('public.stores')) = 'r' THEN
        ALTER TABLE stores
            ADD COLUMN IF NOT EXISTS store_cover_url TEXT DEFAULT '',
            ADD COLUMN IF NOT EXISTS store_cover_position VARCHAR(16) DEFAULT 'center';
    END IF;
END $$;
