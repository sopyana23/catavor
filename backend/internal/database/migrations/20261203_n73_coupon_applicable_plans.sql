-- N-73: Add optional dynamic plan restriction array (`applicable_plans`) to coupons.
-- Empty array `[]` preserves default behavior: coupon applies to all paid subscription plans.
-- Safe on both fresh PostgreSQL bootstrap and existing production databases.

DO $$
BEGIN
    IF to_regclass('public.coupons') IS NOT NULL
       AND (SELECT relkind FROM pg_class WHERE oid = to_regclass('public.coupons')) = 'r' THEN
        ALTER TABLE coupons
            ADD COLUMN IF NOT EXISTS applicable_plans JSONB NOT NULL DEFAULT '[]'::jsonb;
    END IF;
END $$;
