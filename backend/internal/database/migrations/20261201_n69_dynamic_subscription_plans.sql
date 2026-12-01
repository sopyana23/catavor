-- N-69: Extend subscription_plans with promotional strikethrough pricing, dynamic
-- feature list JSONB, highlight flag, and optimistic locking version.
-- Safe on both fresh PostgreSQL bootstrap and existing production databases.

DO $$
BEGIN
    IF to_regclass('public.subscription_plans') IS NOT NULL
       AND (SELECT relkind FROM pg_class WHERE oid = to_regclass('public.subscription_plans')) = 'r' THEN
        ALTER TABLE subscription_plans
            ADD COLUMN IF NOT EXISTS promo_price_monthly NUMERIC(15,2) DEFAULT NULL,
            ADD COLUMN IF NOT EXISTS promo_label VARCHAR(60) NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS promo_starts_at TIMESTAMP WITH TIME ZONE DEFAULT NULL,
            ADD COLUMN IF NOT EXISTS promo_ends_at TIMESTAMP WITH TIME ZONE DEFAULT NULL,
            ADD COLUMN IF NOT EXISTS features JSONB NOT NULL DEFAULT '[]'::jsonb,
            ADD COLUMN IF NOT EXISTS is_highlighted BOOLEAN NOT NULL DEFAULT FALSE,
            ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;
    END IF;
END $$;
