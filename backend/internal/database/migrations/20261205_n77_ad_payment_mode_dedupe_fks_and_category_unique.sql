-- ============================================================================
-- Migration N-77: Corrective ad_orders.payment_mode backfill (AUDIT-MED-09),
--                 duplicate NO ACTION FK deduplication, & categories DB unique
--                 index (eliminating TOCTOU races in CategoryHandler).
--
-- Notes:
--   - Never edits already-applied n45b or n72 (schema_migrations enforces
--     SHA-256 checksums on boot).
--   - Executed inside migrator.go's db.Transaction — do NOT add BEGIN/COMMIT.
--   - Fully idempotent and guarded with to_regclass + relkind = 'r' so it is
--     safe on both fresh empty PostgreSQL 17 installs and live production DBs.
-- ============================================================================

-- 1. Corrective ad_orders.payment_mode backfill (remediates N-72 no-op WHERE)
DO $$
DECLARE
    tbl REGCLASS := to_regclass('public.ad_orders');
BEGIN
    IF tbl IS NULL OR NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = tbl AND relkind = 'r') THEN
        RETURN;
    END IF;

    ALTER TABLE ad_orders
        ADD COLUMN IF NOT EXISTS payment_mode VARCHAR(50) NOT NULL DEFAULT 'manual_qris';

    UPDATE ad_orders
    SET payment_mode = CASE
        WHEN LOWER(COALESCE(gateway_provider, '')) = 'aulaa' THEN 'gateway_aulaa'
        WHEN LOWER(COALESCE(payment_method, '')) LIKE '%ewallet%'
          OR LOWER(COALESCE(payment_method, '')) LIKE '%e-wallet%' THEN 'manual_ewallet'
        WHEN LOWER(COALESCE(payment_method, '')) LIKE '%qris%' THEN 'manual_qris'
        ELSE 'manual_bank'
    END
    WHERE payment_mode IS NULL
       OR TRIM(payment_mode) = ''
       OR (
           payment_mode = 'manual_qris'
           AND (
               LOWER(COALESCE(gateway_provider, '')) = 'aulaa'
               OR (
                   TRIM(COALESCE(payment_method, '')) <> ''
                   AND LOWER(payment_method) NOT LIKE '%qris%'
               )
           )
       );
END $$;

-- 2. Drop duplicate NO ACTION (confdeltype = 'a') foreign keys that shadow
--    canonical ON DELETE CASCADE / RESTRICT / SET NULL constraints from N-58/N-45b/N-51.
DO $$
DECLARE
    dup RECORD;
BEGIN
    IF to_regclass('public.ad_campaigns') IS NOT NULL
       AND EXISTS (SELECT 1 FROM pg_class WHERE oid = to_regclass('public.ad_campaigns') AND relkind = 'r') THEN
        ALTER TABLE ad_campaigns DROP CONSTRAINT IF EXISTS fk_ad_slots_campaigns;
    END IF;

    IF to_regclass('public.ad_daily_metrics') IS NOT NULL
       AND EXISTS (SELECT 1 FROM pg_class WHERE oid = to_regclass('public.ad_daily_metrics') AND relkind = 'r') THEN
        ALTER TABLE ad_daily_metrics DROP CONSTRAINT IF EXISTS fk_ad_daily_metrics_ad_slot;
        ALTER TABLE ad_daily_metrics DROP CONSTRAINT IF EXISTS fk_ad_daily_metrics_store;
        ALTER TABLE ad_daily_metrics DROP CONSTRAINT IF EXISTS fk_ad_campaigns_daily_metrics;
    END IF;

    IF to_regclass('public.ad_orders') IS NOT NULL
       AND EXISTS (SELECT 1 FROM pg_class WHERE oid = to_regclass('public.ad_orders') AND relkind = 'r') THEN
        ALTER TABLE ad_orders DROP CONSTRAINT IF EXISTS fk_ad_campaigns_orders;
    END IF;

    -- Generic safety sweep: whenever a public table has both a canonical FK
    -- (CASCADE/RESTRICT/SET NULL) and a duplicate NO ACTION ('a') FK on the exact
    -- same (table, columns, referenced_table), drop the redundant NO ACTION FK.
    FOR dup IN
        SELECT rel.relname AS tbl_name, a.conname AS con_name
        FROM pg_constraint a
        JOIN pg_class rel ON rel.oid = a.conrelid
        JOIN pg_namespace ns ON ns.oid = rel.relnamespace
        WHERE ns.nspname = 'public'
          AND rel.relkind = 'r'
          AND a.contype = 'f'
          AND a.confdeltype = 'a'
          AND EXISTS (
              SELECT 1
              FROM pg_constraint c
              WHERE c.conrelid = a.conrelid
                AND c.confrelid = a.confrelid
                AND c.conkey = a.conkey
                AND c.contype = 'f'
                AND c.confdeltype IN ('c', 'r', 'n')
                AND c.oid <> a.oid
          )
    LOOP
        EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT IF EXISTS %I', dup.tbl_name, dup.con_name);
    END LOOP;
END $$;

-- 3. Enforce database-level uniqueness on categories (store_id, product_type, LOWER(slug))
DO $$
DECLARE
    cat_tbl  REGCLASS := to_regclass('public.categories');
    prod_tbl REGCLASS := to_regclass('public.products');
BEGIN
    IF cat_tbl IS NULL OR NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = cat_tbl AND relkind = 'r') THEN
        RETURN;
    END IF;

    UPDATE categories
    SET product_type = 'physical'
    WHERE product_type IS NULL OR TRIM(product_type) = '';

    UPDATE categories
    SET product_type = LOWER(TRIM(product_type)),
        slug         = LOWER(TRIM(slug))
    WHERE product_type <> LOWER(TRIM(product_type))
       OR slug <> LOWER(TRIM(slug));

    -- Losslessly consolidate any pre-existing duplicate category slugs before creating unique index.
    IF prod_tbl IS NOT NULL AND EXISTS (SELECT 1 FROM pg_class WHERE oid = prod_tbl AND relkind = 'r') THEN
        WITH ranked AS (
            SELECT id,
                   MIN(id) OVER (PARTITION BY store_id, LOWER(TRIM(product_type)), LOWER(TRIM(slug))) AS keep_id
            FROM categories
        )
        UPDATE products p
        SET category_id = r.keep_id
        FROM ranked r
        WHERE p.category_id = r.id
          AND r.id <> r.keep_id;
    END IF;

    WITH ranked AS (
        SELECT id,
               MIN(id) OVER (PARTITION BY store_id, LOWER(TRIM(product_type)), LOWER(TRIM(slug))) AS keep_id
        FROM categories
    )
    DELETE FROM categories c
    USING ranked r
    WHERE c.id = r.id
      AND r.id <> r.keep_id;

    CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_store_type_lower_slug
        ON categories (store_id, LOWER(TRIM(product_type)), LOWER(TRIM(slug)));
END $$;
