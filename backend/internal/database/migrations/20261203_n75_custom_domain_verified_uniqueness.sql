-- ============================================================================
-- Migration N-75: Custom Domain Anti-Squatting Verified Uniqueness
--
-- Membatasi indeks unik LOWER(custom_domain) hanya pada toko dengan status
-- custom_domain_status = 'active' sehingga klaim belum terverifikasi (pending /
-- failed / inactive_expired) tidak dapat menduduki domain milik merchant lain
-- secara permanen sebelum pemilik asli lolos verifikasi TXT + CNAME/A.
-- ============================================================================

DO $$
BEGIN
    IF to_regclass('public.stores') IS NULL THEN
        RETURN;
    END IF;

    -- Bersihkan sisa data duplikat active yang tidak seharusnya ada (pengaman defensif)
    -- dengan mempertahankan store paling baru terverifikasi apabila terjadi anomali historis.
    UPDATE stores s
    SET
        custom_domain_status = 'failed',
        custom_domain_verified_at = NULL,
        custom_domain_error = 'Klaim domain dinonaktifkan oleh migrasi konsistensi keunikan domain aktif.'
    WHERE s.custom_domain IS NOT NULL
      AND s.custom_domain <> ''
      AND s.custom_domain_status = 'active'
      AND EXISTS (
          SELECT 1
          FROM stores other
          WHERE other.id <> s.id
            AND other.custom_domain IS NOT NULL
            AND other.custom_domain <> ''
            AND LOWER(other.custom_domain) = LOWER(s.custom_domain)
            AND other.custom_domain_status = 'active'
            AND (
                COALESCE(other.custom_domain_verified_at, TIMESTAMP '1970-01-01 00:00:00') >
                COALESCE(s.custom_domain_verified_at, TIMESTAMP '1970-01-01 00:00:00')
                OR (
                    COALESCE(other.custom_domain_verified_at, TIMESTAMP '1970-01-01 00:00:00') =
                    COALESCE(s.custom_domain_verified_at, TIMESTAMP '1970-01-01 00:00:00')
                    AND other.id > s.id
                )
            )
      );

    DROP INDEX IF EXISTS uq_stores_custom_domain_lower;

    CREATE UNIQUE INDEX IF NOT EXISTS uq_stores_custom_domain_lower
        ON stores (LOWER(custom_domain))
        WHERE custom_domain IS NOT NULL
          AND custom_domain <> ''
          AND custom_domain_status = 'active';
END $$;
