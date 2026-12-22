# Kapasitas PostgreSQL staging

Catavor menjalankan satu proses server per lingkungan pada cluster bersama. HTTP dan worker dalam satu proses memakai pool yang sama. Lihat [configurePostgresPool](../backend/internal/database/db.go). Nilai berikut berlaku untuk satu replika per lingkungan.

| Pemakai | Maksimum terbuka | Maksimum menganggur |
|---|---:|---:|
| Aplikasi production | 50 | 10 |
| Aplikasi staging | 16 | 4 |
| Semua koneksi catavor_staging_runtime, termasuk aplikasi | 20 | mengikuti setiap klien |

Pada PostgreSQL dengan 100 koneksi dan tiga slot khusus superuser, tersedia 97 slot biasa. Jika aplikasi production memakai 50 dan role staging memakai total 20, masih ada 27 slot biasa untuk konsumen lain sebelum memperhitungkan pemakaian mereka. Empat koneksi selisih dalam batas staging adalah ruang untuk alat operasional. Angka ini bukan reservasi eksklusif. Login pemilik production dan proses CLI terpisah tidak dibatasi oleh pool aplikasi. Hitung ulang sebelum menambah replika, membuka proses server paralel atau mengubah batas koneksi.

## Penerapan

1. Pastikan APP_ENV=staging, pemilik staging NOLOGIN, akun runtime khusus staging tanpa kepemilikan atau hak lintas lingkungan dan SKIP_DB_MIGRATE=true. Periksa jumlah sesi, pekerjaan aktif, antrean, kapasitas bebas dan identitas unit. Catat hash biner dan batas role sebelumnya.
2. Siapkan salinan biner lama. Hentikan hanya aplikasi staging dalam jendela uji singkat. Pastikan sesi lama selesai secara alami dan tidak ada pengguna lain yang memakai role tersebut. DBA tersambung ke catavor_staging dapat menyesuaikan batas catavor_staging_runtime melalui ALTER ROLE dengan CONNECTION LIMIT 20 di dalam transaksi berpagar. Peran PostgreSQL berlaku di seluruh cluster sehingga pemeriksaan pemakai wajib dilakukan. Jangan mengubah max_connections cluster.
3. Jalankan tepat satu proses dengan biner baru. Periksa log konfigurasi max_open=16 dan max_idle=4, readiness, liveness, koneksi TLS, worker dan antrean. Saat pool penuh pemanggil menunggu slot. Amati jumlah dan durasi tunggu, kesalahan batas koneksi dan batas waktu permintaan. Jangan menguji saturasi di cluster bersama.
4. Jika terjadi masalah, hentikan hanya aplikasi staging, kembalikan batas role ke angka yang dicatat (50 pada keadaan awal), kembalikan biner lama yang sudah diverifikasi lalu nyalakan ulang staging. Verifikasi ulang layanan dan koneksi. Tidak perlu pemulihan dump untuk perubahan pool. Bila ada perubahan dari operator lain, hentikan penggantian dan cocokkan status terlebih dahulu.

Uji regresi lokal berada di [pool_test.go](../backend/internal/database/pool_test.go). Pemantauan pada satu titik waktu tidak menunjukkan puncak beban. Evaluasi kapasitas pada jendela sibuk sebelum memutuskan perubahan production.
