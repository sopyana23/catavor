# Migrasi SQL manual

Folder ini menampung migrasi **idempoten** yang di-`go:embed` ke binary dan
dijalankan otomatis oleh `RunMigrations` (`internal/database/migrator.go`).

## Kapan migrasi benar-benar jalan

Dua flag mengatur ini dan **tidak setara** (`internal/database/db.go:83-103`):

| `SKIP_DB_MIGRATE` | `DB_AUTO_MIGRATE` | Yang terjadi |
|---|---|---|
| `true` | apa pun | Tanpa migrasi dan seed. Di staging, prod dan production, startup memeriksa riwayat migrasi, checksum dan skema MFA secara baca-saja. Ketidaksesuaian menghentikan startup. |
| `false` / tidak di-set | `false` | Menjalankan migrasi SQL, pemeriksaan MFA dan seed FAQ bila kosong. AutoMigrate dilewati. |
| `false` / tidak di-set | `true` | AutoMigrate + seed + migrasi SQL, semuanya jalan. |

Untuk pemisahan hak, jalankan `admin-cli -migrate` dengan identitas migrator sebelum mengaktifkan `SKIP_DB_MIGRATE=true` pada runtime. Verifikasi data awal FAQ terpisah saat upgrade. Jangan mengaktifkan mode ini di live sebelum uji PostgreSQL kosong, upgrade dan rollback lulus.

Jadi `SKIP_DB_MIGRATE=true` meniadakan `DB_AUTO_MIGRATE=false`. Setelan lokal
yang memakai keduanya **tidak akan pernah** menerima migrasi baru — skema
diam-diam tertinggal meski server boot normal dan `/healthz` balas 200.
Untuk menjalankan migrasi di lokal, set `SKIP_DB_MIGRATE=false` (biarkan
`DB_AUTO_MIGRATE=false` supaya seeder tidak ikut menimpa data).

Produksi (`.github/workflows/release.yml`, `Dockerfile`, `deploy/docker-compose.prod.yml`)
menyetel `DB_AUTO_MIGRATE=false` **tanpa** `SKIP_DB_MIGRATE`, sehingga
migrasi tetap diterapkan saat boot.

## Cara kerja

- Versi migrasi = nama file. Sudah diterapkannya dicatat di tabel
  `schema_migrations` (`version`, `checksum`, `applied_at`).
- **Checksum dijaga.** Isi file yang sudah tercatat TIDAK boleh diubah; kalau
  berubah, server menolak boot dengan error *checksum drift*.
- Instalasi baru menjalankan **semua** file berurutan. Database lama (skema
  sudah ada sebelum pelacakan versi) di-*baseline*: file yang sudah tercatat
  dilewati.

## Aturan wajib

1. **Idempoten.** `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`,
   `DROP ... IF EXISTS`. Migrasi bisa dijalankan ulang kapan saja.
2. **Jangan mengandalkan tabel yang tidak dibuat AutoMigrate.** Instalasi baru
   hanya punya tabel dari `internal/database/db.go`. Kalau migrasi menyentuh
   tabel warisan, bungkus dengan pemeriksaan keberadaan objek.
3. **Jangan `DROP TABLE IF EXISTS` untuk objek yang mungkin berupa VIEW.**
   `IF EXISTS` hanya menahan objek yang tidak ada — bukan objek dengan tipe
   berbeda. `db.go` sengaja membuat VIEW kompatibilitas `faunas`, sehingga
   `DROP TABLE IF EXISTS faunas` gagal dengan `SQLSTATE 42809`. Periksa
   `pg_class.relkind` lebih dulu (lihat N-52b).
4. **File yang sudah diterapkan tidak boleh diubah isinya.** Kalau sebuah
   migrasi ternyata bug, terbitkan file baru dengan sufiks huruf
   (`n45` → `n45b`) berisi versi yang diperbaiki. Versi lama akan tercatat
   sebagai *yatim*; migrator mencatatnya sebagai `WRN` dan itu normal.
   File baru aman dijalankan di DB lama karena semua pernyataannya idempoten.

## Verifikasi instalasi baru (wajib sebelum rilis)

Bug kelas paling berbahaya di sini adalah "migrasi hanya jalan di DB yang sudah
ada". Uji dengan database kosong:

```bash
createdb -h 127.0.0.1 -U postgres catavor_fresh
APP_ENV=local DB_NAME=catavor_fresh DB_AUTO_MIGRATE=true SKIP_DB_MIGRATE=false \
  go run ./cmd/server   # harus boot, /healthz = 200
```

CI melakukan ini setiap push lewat job `e2e` (Postgres kosong → boot → seed →
Playwright), jadi kegagalan jenis ini tertangkap otomatis.

## Daftar

| File | Tujuan |
|------|--------|
| `20261018_n26_store_daily_traffic_sources.sql` | Membuat `store_daily_traffic_sources` (N-26). Tanpanya `DELETE /api/stores/:id/delete` selalu 500. |
| `20261018_n45b_dedupe_foreign_keys_guarded.sql` | Dedupe FK warisan; blok `sightings` dijaga `to_regclass` (dulu `n45`, gagal di instalasi baru). |
| `20261018_n51_add_missing_foreign_keys.sql` | Menambah FK yang hilang pada skema lama. |
| `20261018_n52b_drop_faunas_table_guarded.sql` | Menghapus tabel warisan `faunas` **hanya jika** objeknya benar-benar tabel (dulu `n52`, gagal karena `faunas` berupa VIEW). |
| `20261018_n53_master_categories.sql` | Seed `master_categories`. |
| `20261018_n55_master_presets.sql` | Seed preset master. |
| `20261031_n56_catalog_popularity_and_store_metrics.sql` | Penambahan kolom metrik toko (`view_count`, `total_actions_count`, `primary_product_type`, `is_featured`), popularitas produk (`popularity_score`), dan composite index perankingan e-commerce / online shop discovery. |
| `20261031_n57_payment_system_enhancements.sql` | Peningkatan subsistem pembayaran: perbaikan default status 'pending', penambahan 11 kolom pendukung gateway Aulaa & kode unik manual QRIS, serta seed awal untuk akun Virtual Account. |
| `20261116_n60_user_two_factor_auth.sql` | Menambahkan kolom faktor 2FA, penyimpanan penyelesaian/lockout/challenge idempoten, serta tiket pemulihan akun. |
| `20261119_n61_ad_daily_metric_identity.sql` | Menyelaraskan identitas unik harian `ad_daily_metrics`. |
| `20261119_n62_retained_store_orders.sql` | Retensi histori order langganan/iklan saat toko dihapus. |
| `20261120_n63_finance_order_paging.sql` | Indeks paginasi konsol keuangan (`subscription_orders`, `ad_orders`). |
| `20261123_n64_broadcast_enterprise_hardening.sql` | Hardening skema siaran & tabel `notification_recipients`. |
| `20261125_n65_custom_domain_enterprise.sql` | Skema custom domain enterprise, verifikasi DNS, & SSL. |
| `20261125_n65_support_ticket_ownership_and_indexes.sql` | Indeks kepemilikan & retensi tiket helpdesk (catatan: prefiks historis `n65` sama, jangan diubah karena checksum tercatat). |
| `20261125_n66_coupons_relational_schema.sql` | Skema relasional `coupons` & `coupon_redemptions`. |
| `20261125_n67_subscription_orders_hardening.sql` | Hardening kolom & status `subscription_orders`. |
| `20261128_n68_audit_trail_immutability_and_hash_chain.sql` | Rantai hash & trigger immutability `activity_logs` (`N-68`). |
| `20261201_n69_dynamic_subscription_plans.sql` | Paket langganan dinamis (`subscription_plans`). |
| `20261201_n70_platform_faqs.sql` | Master FAQ platform (`platform_faqs`). |
| `20261202_n71_products_pg_trgm_indexes.sql` | Indeks `pg_trgm` awal pada tabel `products`. |
| `20261203_n72_payment_channels_and_ad_mode.sql` | Menambah `ad_orders.payment_mode` & seed kanal pembayaran manual (jangan diedit in-place; backfill korektif ada di `n77`). |
| `20261203_n73_coupon_applicable_plans.sql` | Cakupan paket yang berlaku pada kupon (`applicable_plans`). |
| `20261203_n74_store_timezone.sql` | Kolom zona waktu per-toko (`stores.timezone`). |
| `20261203_n75_custom_domain_verified_uniqueness.sql` | Partial unique index domain kustom terverifikasi. |
| `20261205_n76_schema_integrity_and_perf_indexes.sql` | Memulihkan `CHECK`/`FK` `coupons`/`coupon_redemptions`/`notification_recipients` + functional indexes (`LOWER(email)`, `LOWER(slug)`, `UPPER(code)`, `pg_trgm`). |
| `20261205_n77_ad_payment_mode_dedupe_fks_and_category_unique.sql` | Backfill korektif `ad_orders.payment_mode` (`n72`), deduplikasi FK `NO ACTION` ganda yang memblokir `ON DELETE CASCADE`/`RESTRICT`, & unique index `uq_categories_store_type_lower_slug`. |
| `20261205_n78_plan_snapshots_fk_indexes_and_composite_indexes.sql` | Menambah kolom snapshot paket (`plan_name_snapshot`, `plan_version_snapshot`, `max_items_snapshot`, `max_images_per_item_snapshot`, `storage_limit_bytes_snapshot`) pada `subscription_orders`, indeks FK/kadaluarsa yang hilang (`mfa_auth_completions`, `two_factor_recovery_tickets`, `stores`), dan memperbaiki indeks komposit 2-kolom (`search_analytics`, `activity_logs`, `product_daily_analytics`). |

## Catatan Checksum Historis (`n45b`, `n65`, `n72`)

- Jangan pernah mengubah isi berkas migrasi yang sudah diterapkan (`n45b` meski memuat `BEGIN/COMMIT`, pasangan prefiks `n65`, atau `n72`), karena `migrator.go` memverifikasi SHA-256 checksum saat boot dan akan menolak startup bila berubah.
- Semua koreksi wajib diterbitkan sebagai migrasi forward baru yang idempoten tanpa `BEGIN/COMMIT` (seperti `n76` dan `n77`).

## Catatan N-26

`product_variants` dan `product_images` **tidak** memiliki kolom `store_id` —
relasinya lewat `product_id`. Setiap kode yang ingin membersihkan data per toko
harus memakai sub-query `product_id IN (SELECT id FROM products WHERE store_id = ?)`,
bukan `WHERE store_id = ?`.
