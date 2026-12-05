-- ============================================================================
-- Migration N-78: Subscription order plan snapshots (controlled denormalization,
--                 AUDIT-LOW-05), missing FK/lookup indexes, and composite index
--                 repairs on analytics & activity_logs.
--
-- Notes:
--   - Executed inside migrator.go's db.Transaction — do NOT add BEGIN/COMMIT.
--   - Guarded with to_regclass + relkind = 'r' so it is safe on fresh empty
--     PostgreSQL 17 installs and live production databases alike.
-- ============================================================================

-- 1. Add controlled-denormalization plan snapshot columns to subscription_orders
DO $$
DECLARE
    ord_tbl  REGCLASS := to_regclass('public.subscription_orders');
    plan_tbl REGCLASS := to_regclass('public.subscription_plans');
BEGIN
    IF ord_tbl IS NULL OR NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = ord_tbl AND relkind = 'r') THEN
        RETURN;
    END IF;

    ALTER TABLE subscription_orders
        ADD COLUMN IF NOT EXISTS plan_name_snapshot VARCHAR(100) NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS plan_version_snapshot INT NOT NULL DEFAULT 1,
        ADD COLUMN IF NOT EXISTS max_items_snapshot INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS max_images_per_item_snapshot INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS storage_limit_bytes_snapshot BIGINT NOT NULL DEFAULT 0;

    IF plan_tbl IS NOT NULL AND EXISTS (SELECT 1 FROM pg_class WHERE oid = plan_tbl AND relkind = 'r') THEN
        UPDATE subscription_orders so
        SET plan_name_snapshot           = COALESCE(NULLIF(TRIM(sp.name), ''), so.plan_code),
            plan_version_snapshot        = GREATEST(COALESCE(sp.version, 1), 1),
            max_items_snapshot           = COALESCE(sp.max_items, 0),
            max_images_per_item_snapshot = COALESCE(sp.max_images_per_item, 0),
            storage_limit_bytes_snapshot = COALESCE(sp.storage_limit_bytes, 0)
        FROM subscription_plans sp
        WHERE LOWER(sp.code) = LOWER(so.plan_code)
          AND (so.plan_name_snapshot IS NULL OR TRIM(so.plan_name_snapshot) = '');
    END IF;

    UPDATE subscription_orders
    SET plan_name_snapshot = plan_code
    WHERE plan_name_snapshot IS NULL OR TRIM(plan_name_snapshot) = '';
END $$;

-- 2. Add missing FK and expiry lookup indexes (mfa_auth_completions, two_factor_recovery_tickets, stores)
DO $$
BEGIN
    IF to_regclass('public.mfa_auth_completions') IS NOT NULL
       AND EXISTS (SELECT 1 FROM pg_class WHERE oid = to_regclass('public.mfa_auth_completions') AND relkind = 'r') THEN
        CREATE INDEX IF NOT EXISTS idx_mfa_bcc_session_id
            ON mfa_auth_completions(session_id);
    END IF;

    IF to_regclass('public.two_factor_recovery_tickets') IS NOT NULL
       AND EXISTS (SELECT 1 FROM pg_class WHERE oid = to_regclass('public.two_factor_recovery_tickets') AND relkind = 'r') THEN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'two_factor_recovery_tickets' AND column_name = 'verified_by_staff_id') THEN
            CREATE INDEX IF NOT EXISTS idx_2fa_recovery_verified_staff
                ON two_factor_recovery_tickets(verified_by_staff_id)
                WHERE verified_by_staff_id IS NOT NULL;
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'two_factor_recovery_tickets' AND column_name = 'approver_1_staff_id') THEN
            CREATE INDEX IF NOT EXISTS idx_2fa_recovery_approver1_staff
                ON two_factor_recovery_tickets(approver_1_staff_id)
                WHERE approver_1_staff_id IS NOT NULL;
        ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'two_factor_recovery_tickets' AND column_name = 'approver1_staff_id') THEN
            CREATE INDEX IF NOT EXISTS idx_2fa_recovery_approver1_staff
                ON two_factor_recovery_tickets(approver1_staff_id)
                WHERE approver1_staff_id IS NOT NULL;
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'two_factor_recovery_tickets' AND column_name = 'approver_2_staff_id') THEN
            CREATE INDEX IF NOT EXISTS idx_2fa_recovery_approver2_staff
                ON two_factor_recovery_tickets(approver_2_staff_id)
                WHERE approver_2_staff_id IS NOT NULL;
        ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'two_factor_recovery_tickets' AND column_name = 'approver2_staff_id') THEN
            CREATE INDEX IF NOT EXISTS idx_2fa_recovery_approver2_staff
                ON two_factor_recovery_tickets(approver2_staff_id)
                WHERE approver2_staff_id IS NOT NULL;
        END IF;
    END IF;

    IF to_regclass('public.stores') IS NOT NULL
       AND EXISTS (SELECT 1 FROM pg_class WHERE oid = to_regclass('public.stores') AND relkind = 'r') THEN
        CREATE INDEX IF NOT EXISTS idx_stores_plan_expires_at
            ON stores(plan_expires_at)
            WHERE plan_expires_at IS NOT NULL;
    END IF;
END $$;

-- 3. Repair degraded single-column composite indexes (indnatts = 1 -> 2 columns)
DO $$
DECLARE
    natts SMALLINT;
BEGIN
    IF to_regclass('public.search_analytics') IS NOT NULL
       AND EXISTS (SELECT 1 FROM pg_class WHERE oid = to_regclass('public.search_analytics') AND relkind = 'r') THEN
        SELECT i.indnatts INTO natts
        FROM pg_index i
        JOIN pg_class ic ON ic.oid = i.indexrelid
        JOIN pg_namespace ns ON ns.oid = ic.relnamespace
        WHERE ns.nspname = 'public' AND ic.relname = 'idx_search_store_date';
        IF natts IS NOT NULL AND natts < 2 THEN
            DROP INDEX IF EXISTS public.idx_search_store_date;
        END IF;
        CREATE INDEX IF NOT EXISTS idx_search_store_date
            ON search_analytics(store_id, date);

        natts := NULL;
        SELECT i.indnatts INTO natts
        FROM pg_index i
        JOIN pg_class ic ON ic.oid = i.indexrelid
        JOIN pg_namespace ns ON ns.oid = ic.relnamespace
        WHERE ns.nspname = 'public' AND ic.relname = 'idx_search_keyword_date';
        IF natts IS NOT NULL AND natts < 2 THEN
            DROP INDEX IF EXISTS public.idx_search_keyword_date;
        END IF;
        CREATE INDEX IF NOT EXISTS idx_search_keyword_date
            ON search_analytics(keyword, date);
    END IF;

    IF to_regclass('public.activity_logs') IS NOT NULL
       AND EXISTS (SELECT 1 FROM pg_class WHERE oid = to_regclass('public.activity_logs') AND relkind = 'r') THEN
        natts := NULL;
        SELECT i.indnatts INTO natts
        FROM pg_index i
        JOIN pg_class ic ON ic.oid = i.indexrelid
        JOIN pg_namespace ns ON ns.oid = ic.relnamespace
        WHERE ns.nspname = 'public' AND ic.relname = 'idx_activity_user_created';
        IF natts IS NOT NULL AND natts < 2 THEN
            DROP INDEX IF EXISTS public.idx_activity_user_created;
        END IF;
        CREATE INDEX IF NOT EXISTS idx_activity_user_created
            ON activity_logs(user_id, created_at DESC);
    END IF;

    IF to_regclass('public.product_daily_analytics') IS NOT NULL
       AND EXISTS (SELECT 1 FROM pg_class WHERE oid = to_regclass('public.product_daily_analytics') AND relkind = 'r') THEN
        natts := NULL;
        SELECT i.indnatts INTO natts
        FROM pg_index i
        JOIN pg_class ic ON ic.oid = i.indexrelid
        JOIN pg_namespace ns ON ns.oid = ic.relnamespace
        WHERE ns.nspname = 'public' AND ic.relname = 'idx_prod_analytics_store_date';
        IF natts IS NOT NULL AND natts < 2 THEN
            DROP INDEX IF EXISTS public.idx_prod_analytics_store_date;
        END IF;
        CREATE INDEX IF NOT EXISTS idx_prod_analytics_store_date
            ON product_daily_analytics(store_id, date);
    END IF;
END $$;
