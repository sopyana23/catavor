-- N-92: Enrich 'service' master_presets to cover both pure services and
-- item/equipment rentals (Ready Stock, Sedang Disewa, Ter-Booking, Rental & Sewa,
-- Transportasi/Towing, Antar-Jemput Unit).
--
-- Idempotent and strictly additive/in-place update on the 'service' preset row;
-- safe on both fresh empty PostgreSQL 17 databases and existing production DBs.

UPDATE master_presets
SET
    master_classes = '["Perawatan & Grooming","Servis & Reparasi","Desain Grafis & Kreatif","Fotografi & Videografi","Kursus & Pelatihan","Konsultasi & Jasa Ahli","Kebersihan & Maintenance","Transportasi, Towing & Logistik","Rental & Sewa","Lainnya"]',
    master_habitats = '["Layanan Online / Remote","Datang ke Lokasi Klien","Datang ke Workshop / Kantor","Antar-Jemput / Unit Siap Sewa"]',
    master_statuses = '["Buka Jadwal (Tersedia)","Ready Stock (Unit Siap Sewa)","Sedang Disewa (Rented)","Ter-Booking (DP / Hold)","Slot Penuh (Full Booked)","Pre-Order (Jadwal Mendatang)","Tutup Sementara (Off Duty)"]',
    master_shipping_coverages = '["Layanan Digital / Online","Area Dalam Kota / Jabodetabek","Antar-Jemput Unit / On-Site","Ambil Langsung di Lokasi Usaha","Area Seluruh Indonesia"]',
    updated_at = NOW()
WHERE product_type = 'service';
