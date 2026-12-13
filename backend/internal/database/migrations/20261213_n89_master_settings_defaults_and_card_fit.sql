-- N-89: Master Data Non-Placeholder Defaults, Legacy Fixture Card Fit Alignment, & Audience Breakdown Invariant
-- Idempotent, non-destructive PostgreSQL migration safe for both fresh and production databases.

DO $$
DECLARE
    kv RECORD;
BEGIN
    -- 1. Populate missing or blank platform Master Data defaults without overwriting admin-edited values
    IF to_regclass('public.settings') IS NOT NULL THEN
        FOR kv IN
            SELECT * FROM (VALUES
                ('rekber_website_url', 'https://rekbersyariah.com'),
                ('rekber_partner_name', 'Rekber Syariah'),
                ('company_website_url', 'https://catavor.com'),
                ('company_phone', '+62 898-6160-715'),
                ('company_address', 'Batam, Kepulauan Riau, Indonesia (Operasional Digital Sopyana Group)'),
                ('company_copyright_text', 'Hak Cipta 2026 Sopyana Group. Seluruh Hak Dilindungi.')
            ) AS t(k, v)
        LOOP
            UPDATE settings
            SET value = kv.v,
                updated_at = NOW()
            WHERE key = kv.k
              AND COALESCE(TRIM(value), '') = '';

            INSERT INTO settings (key, value, created_at, updated_at)
            SELECT kv.k, kv.v, NOW(), NOW()
            WHERE NOT EXISTS (SELECT 1 FROM settings WHERE key = kv.k);
        END LOOP;
    END IF;

    -- 2. Align legacy fixture senjasupply theme_config from 4:5 portrait/cover to 1:1 square/contain
    --    so its 1200x1200 product posters render cleanly without left/right edge cropping on public cards.
    IF to_regclass('public.stores') IS NOT NULL THEN
        UPDATE stores
        SET theme_config = jsonb_set(
                jsonb_set(theme_config::jsonb, '{card_ratio}', '"square"'::jsonb, true),
                '{card_image_fit}', '"contain"'::jsonb, true
            )
        WHERE slug = 'senjasupply'
          AND theme_config IS NOT NULL;
    END IF;

    -- 3. Repair legacy Dec 6-11 rows in audience & traffic breakdown tables where unique_visitors > views
    IF to_regclass('public.store_daily_audience_metrics') IS NOT NULL THEN
        UPDATE store_daily_audience_metrics
        SET views = unique_visitors
        WHERE views = 0 AND unique_visitors > 0;

        UPDATE store_daily_audience_metrics
        SET unique_visitors = views
        WHERE unique_visitors > views AND views > 0;
    END IF;

    IF to_regclass('public.store_daily_traffic_sources') IS NOT NULL THEN
        UPDATE store_daily_traffic_sources
        SET views = unique_visitors
        WHERE views = 0 AND unique_visitors > 0;

        UPDATE store_daily_traffic_sources
        SET unique_visitors = views
        WHERE unique_visitors > views AND views > 0;
    END IF;
END $$;
