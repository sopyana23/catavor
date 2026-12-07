-- N-79: Add modular storefront theme configuration column (`theme_config JSONB`) on stores table.
-- Preserves `store_theme` for backward compatibility and fast loading-gate lookups while allowing merchants
-- to customize palette, custom accent color, typography pairing, surface/card style, hero layout, and card ratio/density.
-- Safe on both fresh PostgreSQL bootstrap and existing production databases (idempotent).

DO $$
BEGIN
    IF to_regclass('public.stores') IS NOT NULL
       AND (SELECT relkind FROM pg_class WHERE oid = to_regclass('public.stores')) = 'r' THEN
        ALTER TABLE stores
            ADD COLUMN IF NOT EXISTS theme_config JSONB;
    END IF;
END $$;
