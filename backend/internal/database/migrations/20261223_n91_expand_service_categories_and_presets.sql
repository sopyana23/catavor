-- N-91: Add global service categories ('Transportasi, Towing & Logistik' and 'Rental & Sewa').
--
-- Idempotent and strictly additive: safe on both a fresh empty database and an
-- existing production database without modifying or deleting existing records.

INSERT INTO master_categories (product_type, name, sort_order) VALUES
    ('service', 'Transportasi, Towing & Logistik', 8),
    ('service', 'Rental & Sewa', 9),
    ('service', 'Lainnya', 10)
ON CONFLICT (product_type, name) DO UPDATE SET
    sort_order = EXCLUDED.sort_order,
    updated_at = NOW();
