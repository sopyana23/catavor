-- N-81: Replace legacy storage-centric default feature labels ("100 MB Storage & 10 foto/item",
-- "2 GB Storage & 10 foto/item", "10 GB Storage & 10 foto/item") in subscription_plans.features
-- with value-based WebP optimization wording ("Hingga 10 foto HD/item (WebP otomatis)"),
-- while preserving any admin-customized labels and keeping internal storage_limit_bytes (FUP) intact.
-- Idempotent and guarded for both fresh empty PostgreSQL installs and existing production DBs.

DO $$
BEGIN
    IF to_regclass('public.subscription_plans') IS NOT NULL
       AND (SELECT relkind FROM pg_class WHERE oid = to_regclass('public.subscription_plans')) = 'r' THEN
        UPDATE subscription_plans
        SET features = REPLACE(
                REPLACE(
                    REPLACE(
                        features::text,
                        '100 MB Storage & 10 foto/item',
                        'Hingga 10 foto HD/item (WebP otomatis)'
                    ),
                    '2 GB Storage & 10 foto/item',
                    'Hingga 10 foto HD/item (WebP otomatis)'
                ),
                '10 GB Storage & 10 foto/item',
                'Hingga 10 foto HD/item (WebP otomatis)'
            )::jsonb
        WHERE features IS NOT NULL
          AND (
              features::text LIKE '%100 MB Storage & 10 foto/item%'
              OR features::text LIKE '%2 GB Storage & 10 foto/item%'
              OR features::text LIKE '%10 GB Storage & 10 foto/item%'
          );
    END IF;
END $$;
