-- N-90: Add 'automotive' (Otomotif) catalog type to master_categories and master_presets.
--
-- Fully idempotent: safe to run on a fresh empty database and on an existing
-- production database without modifying historical product rows or prior migrations.

INSERT INTO master_categories (product_type, name, sort_order) VALUES
    ('automotive', 'Mobil Bekas', 1),
    ('automotive', 'Mobil Baru', 2),
    ('automotive', 'Motor Bekas', 3),
    ('automotive', 'Motor Baru', 4),
    ('automotive', 'Kendaraan Listrik (EV)', 5),
    ('automotive', 'Kendaraan Niaga & Pickup', 6),
    ('automotive', 'Truk, Bus & Alat Berat', 7),
    ('automotive', 'Sepeda & ATV', 8),
    ('automotive', 'Lainnya', 9)
ON CONFLICT (product_type, name) DO UPDATE SET
    sort_order = EXCLUDED.sort_order,
    updated_at = NOW();

INSERT INTO master_presets (product_type, master_classes, master_habitats, master_statuses, master_shipping_coverages) VALUES
('automotive',
 '["Mobil Bekas","Mobil Baru","Motor Bekas","Motor Baru","Kendaraan Listrik (EV)","Kendaraan Niaga & Pickup","Truk, Bus & Alat Berat","Sepeda & ATV","Lainnya"]',
 '["Siap Pakai (Ready Unit)","Baru (On The Road / Off The Road)","Pre-Order / Indent","Restorasi / Koleksi"]',
 '["Tersedia (Available)","Terpesan (Booked / DP)","Terjual (Sold Out)"]',
 '["Cek Unit & Test Drive di Showroom","Antar Unit (Towing / Driver)","Bantuan Balik Nama & Surat","Pengiriman Antar Pulau (Kargo)"]')
ON CONFLICT (product_type) DO NOTHING;
