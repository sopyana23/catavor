-- N-86: Product Promo Pricing (compare_at_price), Featured Priority (is_featured), and Photo Focal Points
-- Idempotent migration adding nullable compare-at price, indexed featured flag, primary image focus, and per-image focal point.

ALTER TABLE IF EXISTS products
    ADD COLUMN IF NOT EXISTS compare_at_price DECIMAL(15,2) NULL;

ALTER TABLE IF EXISTS products
    ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE IF EXISTS products
    ADD COLUMN IF NOT EXISTS primary_image_focus VARCHAR(32) NOT NULL DEFAULT '50% 50%';

ALTER TABLE IF EXISTS product_images
    ADD COLUMN IF NOT EXISTS focal_point VARCHAR(32) NOT NULL DEFAULT '50% 50%';

CREATE INDEX IF NOT EXISTS idx_products_store_active_featured
    ON products (store_id, is_active, is_featured DESC, id DESC);
