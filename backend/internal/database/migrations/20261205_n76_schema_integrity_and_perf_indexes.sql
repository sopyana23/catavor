-- ============================================================================
-- Migration N-76: Schema Integrity Constraints (AUDIT-HIGH-10) &
--                 Functional/Search Performance Indexes (AUDIT-HIGH-11)
--
-- 1. Closes schema drift between fresh GORM AutoMigrate DBs and legacy SQL
--    migrations on coupons, coupon_redemptions, and notification_recipients:
--    - Pre-sanitizes any out-of-range / orphan rows before adding constraints.
--    - Sets coupons.max_uses_per_store DEFAULT 1 and adds CHECK (>= 0) guards.
--    - Adds missing ON DELETE CASCADE FKs on coupon_redemptions.coupon_id and
--      notification_recipients.notification_id when not already present.
-- 2. Adds case-insensitive functional indexes for hot auth/storefront/coupon
--    lookups and best-effort pg_trgm GIN index for active product search.
-- ============================================================================

-- 1. coupons CHECK constraints & max_uses_per_store DEFAULT 1
DO $$
DECLARE
    tbl REGCLASS := to_regclass('public.coupons');
BEGIN
    IF tbl IS NULL OR NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = tbl AND relkind = 'r') THEN
        RETURN;
    END IF;

    UPDATE coupons SET discount = 0 WHERE discount < 0;
    UPDATE coupons SET usage_limit = 0 WHERE usage_limit < 0;
    UPDATE coupons SET used_count = 0 WHERE used_count < 0;
    UPDATE coupons SET max_uses_per_store = 0 WHERE max_uses_per_store < 0;

    ALTER TABLE coupons ALTER COLUMN max_uses_per_store SET DEFAULT 1;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = tbl AND conname = 'chk_coupons_discount_nonneg'
    ) THEN
        ALTER TABLE coupons
            ADD CONSTRAINT chk_coupons_discount_nonneg CHECK (discount >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = tbl AND conname = 'chk_coupons_usage_limit_nonneg'
    ) THEN
        ALTER TABLE coupons
            ADD CONSTRAINT chk_coupons_usage_limit_nonneg CHECK (usage_limit >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = tbl AND conname = 'chk_coupons_used_count_nonneg'
    ) THEN
        ALTER TABLE coupons
            ADD CONSTRAINT chk_coupons_used_count_nonneg CHECK (used_count >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = tbl AND conname = 'chk_coupons_max_uses_per_store_nonneg'
    ) THEN
        ALTER TABLE coupons
            ADD CONSTRAINT chk_coupons_max_uses_per_store_nonneg CHECK (max_uses_per_store >= 0);
    END IF;
END $$;

-- 2. coupon_redemptions.coupon_id -> coupons(id) ON DELETE CASCADE
DO $$
DECLARE
    child_tbl  REGCLASS := to_regclass('public.coupon_redemptions');
    parent_tbl REGCLASS := to_regclass('public.coupons');
BEGIN
    IF child_tbl IS NULL OR parent_tbl IS NULL THEN
        RETURN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = child_tbl AND relkind = 'r')
       OR NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = parent_tbl AND relkind = 'r') THEN
        RETURN;
    END IF;

    DELETE FROM coupon_redemptions cr
    WHERE NOT EXISTS (SELECT 1 FROM coupons c WHERE c.id = cr.coupon_id);

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = child_tbl
          AND confrelid = parent_tbl
          AND contype = 'f'
    ) THEN
        ALTER TABLE coupon_redemptions
            ADD CONSTRAINT fk_coupon_redemptions_coupon
            FOREIGN KEY (coupon_id) REFERENCES coupons(id) ON DELETE CASCADE;
    END IF;
END $$;

-- 3. notification_recipients.notification_id -> notifications(id) ON DELETE CASCADE
DO $$
DECLARE
    child_tbl  REGCLASS := to_regclass('public.notification_recipients');
    parent_tbl REGCLASS := to_regclass('public.notifications');
BEGIN
    IF child_tbl IS NULL OR parent_tbl IS NULL THEN
        RETURN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = child_tbl AND relkind = 'r')
       OR NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = parent_tbl AND relkind = 'r') THEN
        RETURN;
    END IF;

    DELETE FROM notification_recipients nr
    WHERE NOT EXISTS (SELECT 1 FROM notifications n WHERE n.id = nr.notification_id);

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = child_tbl
          AND confrelid = parent_tbl
          AND contype = 'f'
    ) THEN
        ALTER TABLE notification_recipients
            ADD CONSTRAINT fk_notification_recipients_notification
            FOREIGN KEY (notification_id) REFERENCES notifications(id) ON DELETE CASCADE;
    END IF;
END $$;

-- 4. Functional / expression indexes for case-insensitive hot-path lookups
DO $$
BEGIN
    IF to_regclass('public.users') IS NOT NULL
       AND EXISTS (SELECT 1 FROM pg_class WHERE oid = to_regclass('public.users') AND relkind = 'r') THEN
        CREATE INDEX IF NOT EXISTS idx_users_lower_email ON users (LOWER(email));
    END IF;

    IF to_regclass('public.stores') IS NOT NULL
       AND EXISTS (SELECT 1 FROM pg_class WHERE oid = to_regclass('public.stores') AND relkind = 'r') THEN
        CREATE INDEX IF NOT EXISTS idx_stores_lower_slug ON stores (LOWER(slug));
    END IF;

    IF to_regclass('public.blacklisted_slugs') IS NOT NULL
       AND EXISTS (SELECT 1 FROM pg_class WHERE oid = to_regclass('public.blacklisted_slugs') AND relkind = 'r') THEN
        CREATE INDEX IF NOT EXISTS idx_blacklisted_slugs_lower_slug ON blacklisted_slugs (LOWER(slug));
    END IF;

    IF to_regclass('public.coupons') IS NOT NULL
       AND EXISTS (SELECT 1 FROM pg_class WHERE oid = to_regclass('public.coupons') AND relkind = 'r') THEN
        CREATE INDEX IF NOT EXISTS idx_coupons_upper_code ON coupons (UPPER(code));
    END IF;
END $$;

-- 5. Best-effort pg_trgm GIN index for active product text/attributes search
DO $$
BEGIN
    BEGIN
        CREATE EXTENSION IF NOT EXISTS pg_trgm;
    EXCEPTION WHEN OTHERS THEN
        NULL;
    END;

    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm')
       AND to_regclass('public.products') IS NOT NULL
       AND EXISTS (SELECT 1 FROM pg_class WHERE oid = to_regclass('public.products') AND relkind = 'r') THEN
        CREATE INDEX IF NOT EXISTS idx_products_active_search_trgm
            ON products
            USING GIN ((LOWER(COALESCE(name, '')) || ' ' || LOWER(COALESCE(class, '')) || ' ' || LOWER(COALESCE(attributes::text, ''))) gin_trgm_ops)
            WHERE is_active = true;
    END IF;
END $$;
