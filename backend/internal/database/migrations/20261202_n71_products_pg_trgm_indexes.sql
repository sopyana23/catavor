-- N-71: GIN pg_trgm indexes on products text columns to accelerate public & catalog ILIKE/LOWER LIKE searches.
-- Safe on both fresh empty PostgreSQL bootstrap and existing production databases (idempotent & privilege-guarded).

DO $$
BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_trgm;
EXCEPTION
    WHEN insufficient_privilege THEN
        NULL;
END $$;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
        CREATE INDEX IF NOT EXISTS idx_products_name_trgm
            ON products USING GIN (LOWER(name) gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_products_scientific_name_trgm
            ON products USING GIN (LOWER(scientific_name) gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_products_description_trgm
            ON products USING GIN (LOWER(description) gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_products_class_trgm
            ON products USING GIN (LOWER(class) gin_trgm_ops);
    END IF;
END $$;
