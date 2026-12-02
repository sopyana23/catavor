-- N-72: Add ad_orders.payment_mode column for parity with subscription_orders
-- and seed granular manual payment settings (QRIS, Bank Transfer, E-Wallet).
-- Safe on both fresh PostgreSQL bootstrap and existing production databases.

DO $$
BEGIN
    IF to_regclass('public.ad_orders') IS NOT NULL
       AND (SELECT relkind FROM pg_class WHERE oid = to_regclass('public.ad_orders')) = 'r' THEN
        ALTER TABLE ad_orders
            ADD COLUMN IF NOT EXISTS payment_mode VARCHAR(50) NOT NULL DEFAULT 'manual_qris';

        UPDATE ad_orders
        SET payment_mode = CASE
            WHEN LOWER(COALESCE(gateway_provider, '')) = 'aulaa' THEN 'gateway_aulaa'
            WHEN LOWER(COALESCE(payment_method, '')) LIKE '%ewallet%' OR LOWER(COALESCE(payment_method, '')) LIKE '%e-wallet%' THEN 'manual_ewallet'
            WHEN LOWER(COALESCE(payment_method, '')) LIKE '%qris%' THEN 'manual_qris'
            ELSE 'manual_bank'
        END
        WHERE payment_mode IS NULL OR TRIM(payment_mode) = '';
    END IF;
END $$;

DO $$
BEGIN
    IF to_regclass('public.settings') IS NOT NULL
       AND (SELECT relkind FROM pg_class WHERE oid = to_regclass('public.settings')) = 'r' THEN
        INSERT INTO settings (key, value, created_at, updated_at)
        VALUES
            ('payment_manual_qris_enabled', '1', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
            ('payment_manual_bank_enabled', '1', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
            ('payment_manual_ewallet_enabled', '0', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
            ('payment_ewallet_provider', 'DANA', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
            ('payment_ewallet_number', '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
            ('payment_ewallet_holder', 'PT Catavor Media Digital', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT (key) DO NOTHING;
    END IF;
END $$;
