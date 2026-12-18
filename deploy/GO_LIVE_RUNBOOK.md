# Panduan Operasional Cutover & Kesiapan Produksi Catavor (Go-Live Runbook)

Dokumen ini memandu eksekusi **5 Gerbang Operasional Go-Live** untuk peluncuran produksi Catavor pada dua arsitektur resmi:
- **Jalur A — VPS Linux Native** (`systemd` + `PostgreSQL 17` + `Redis 7` + `Nginx`/`Caddy` + `UFW` + `Cloudflare Full Strict`)
- **Jalur B — Docker Compose Produksi Terisolasi** (`deploy/docker-compose.prod.yml`)

---

## Ringkasan 5 Gerbang Wajib Pra-Peluncuran

| Gerbang | Komponen | Verifikasi Lulus |
| :--- | :--- | :--- |
| **Gate #1** | Rahasia `.env.production` & Pemisahan Kunci MFA | `JWT_SECRET` != `MFA_ENCRYPTION_KEY` (masing-masing 256-bit CSPRNG), `REQUIRE_SEPARATE_MFA_KEY=true`, izin berkas `0600` |
| **Gate #2** | Persistensi Keamanan Redis (Fail-Closed) | `REDIS_ADDR` + `REDIS_PASSWORD` aktif (`PONG`), mode AOF menyala (`appendonly yes`) |
| **Gate #3** | Backup Database & Migrasi Skema N-60 | Snapshot `pg_dump -Fc` terverifikasi + SHA-256 sebelum migrasi; `catavor-admin-cli -migrate` lulus |
| **Gate #4** | Edge WAF Cloudflare, TLS Strict, & Firewall Origin | SSL/TLS Cloudflare `Full (Strict)` + Origin CA, UFW hanya mengizinkan CIDR Cloudflare pada `80`/`443` & menolak `8000` langsung, timer mingguan aktif |
| **Gate #5** | Kuorum >= 2 Superadmin & SOP Break-Glass MFA | Minimal **2 akun Superadmin terpisah** aktif & menuntaskan aktivasi MFA TOTP (`catavor-admin-cli -check-go-live -require-mfa-enrolled`) |

---

## Jalur A — Deployment VPS Linux Native (Ubuntu 22.04 / 24.04 / Debian 12)

### 1. Siapkan Pengguna Sistem & Direktori Terisolasi

Contoh pemasangan di bawah berlaku untuk mesin baru. Untuk VPS yang sudah melayani trafik, siapkan akses konsol, salinan konfigurasi, hasil latihan restore, jendela dan jalur pemulihan yang disetujui. Verifikasi ACL, tautan simbolis dan pemilik setiap direktori induk. Jangan menjalankan langkah instalasi awal di host yang sedang aktif.

```bash
sudo useradd --system --user-group --home-dir /opt/catavor --shell /usr/sbin/nologin catavor || true
sudo mkdir -p /etc/catavor /opt/catavor/{bin,public,deploy} /var/lib/catavor/{storage,private_storage} /var/backups/catavor
sudo chmod 0750 /etc/catavor /var/lib/catavor/storage
sudo chmod 0700 /var/lib/catavor/private_storage /var/backups/catavor
sudo chown root:root /opt/catavor /opt/catavor/{bin,public,deploy}
sudo chmod 0755 /opt/catavor /opt/catavor/{bin,public,deploy}
sudo chown catavor:catavor /var/lib/catavor/{storage,private_storage}
```

### 2. Gate #1 — Bangkitkan Rahasia Produksi (CSPRNG 256-bit)
```bash
sudo OUT_FILE=/etc/catavor/.env.production bash deploy/generate-prod-secrets.sh
sudo chown root:catavor /etc/catavor/.env.production
sudo chmod 0640 /etc/catavor/.env.production
# Catatan: untuk preflight ketat single-owner root sebelum systemd membaca EnvironmentFile, gunakan 0600 bila unit dibaca oleh systemd master process (PID 1 berjalan sebagai root):
sudo chmod 0600 /etc/catavor/.env.production
```
Edit `/etc/catavor/.env.production` untuk menyesuaikan:
- `CATAVOR_DOMAIN`, `APP_URL`, dan `ALLOWED_ORIGINS` (wajib `https://`, tanpa `localhost`)
- `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSLMODE=require`
- `REDIS_ADDR=127.0.0.1:6379` dan `REDIS_PASSWORD` (selaraskan dengan `/etc/redis/redis.conf` -> `requirepass` & `appendonly yes`)
- `GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, dan `SMTP_*`

> **PERINGATAN KRITIS**: Simpan salinan terenkripsi `MFA_ENCRYPTION_KEY` di brankas rahasia perusahaan (Vault / 1Password Ops). Mengubah `MFA_ENCRYPTION_KEY` tanpa prosedur migrasi akan membuat seluruh secret TOTP pengguna tidak dapat didekripsi.

### 3. Gate #4 — Kunci Firewall Origin UFW & Reverse Proxy + Cloudflare Timer
1. Pasang sertifikat Cloudflare Origin CA di `/etc/ssl/catavor/origin-cert.pem` (`0644`) dan `/etc/ssl/catavor/origin-key.pem` (`0600`). Set mode SSL/TLS di dashboard Cloudflare ke **Full (Strict)** dan terapkan aturan WAF dari `deploy/cloudflare-waf-rules.md`.
2. Verifikasi arsitektur domain dengan [opsi WAF](cloudflare-waf-rules.md). Jika domain merchant masih menuju origin secara langsung, tahan pembatasan 80/443 ke Cloudflare sampai semua domain dan pembaruan sertifikat diuji atau pengecualian disahkan. Catat status Gate 4 secara terpisah. Jangan mengubah firewall atau SSH saat mengganti timer.
3. Jalankan pembaru dari paket yang telah direview dan diverifikasi di lokasi milik root. Unit bawaan sekarang untuk Caddy dengan `/etc/caddy/Caddyfile` yang mengimpor satu daftar CIDR relatif untuk trusted proxies dan kedua hostname utama. Nginx memerlukan penyesuaian `PROXY_TYPE`, `DEPLOY_DIR`, `ReadWritePaths` dan uji ulang tersendiri. Uji di replika host sebelum menjadwalkan penggantian unit.

   **Jika host masih memakai satu baris `import cloudflare-ips.caddy` tanpa argumen**, pisahkan pengamanan unit dari migrasi format. Ambil pembaru yang kompatibel dari revisi Git tepercaya yang telah diuji dan cocokkan SHA-256. Jangan menyalin skrip dari direktori milik aplikasi. Pasang pembaru itu pada jalur root di bawah dan ganti hanya unit layanan saat tugas idle. Pertahankan timer aktif serta konfigurasi Caddy. Gunakan `DEPLOY_DIR=CADDY_DIR=/etc/caddy` agar tidak ada salinan balik. Simpan cadangan privat, periksa pemilik seluruh direktori induk, ACL dan hak efektif kedua akun aplikasi.

   Sebelum [memuat ulang definisi systemd](https://man7.org/linux/man-pages/man1/systemctl.1.html), verifikasi unit dan pastikan tidak ada perubahan lain yang tertunda. Setelahnya periksa `ExecStart`, drop-in, waktu pemicu terakhir, jadwal berikutnya, PID layanan dan kesiapan aplikasi. Jadwal dapat bergeser karena `RandomizedDelaySec`. Jangan memicu tugas atau memuat ulang Caddy untuk menguji pergantian unit. Saat pemulihan, pertahankan jalur milik root. Perintah berikut khusus paket dengan format Caddy yang sudah cocok.

   ```bash
   sudo install -d -o root -g root -m 0755 /usr/local/libexec/catavor
   sudo install -o root -g root -m 0755 deploy/update-cloudflare-ips.sh /usr/local/libexec/catavor/
   sudo install -o root -g root -m 0644 deploy/catavor-cloudflare-ips.{service,timer} /etc/systemd/system/
   sudo systemd-analyze verify /etc/systemd/system/catavor-cloudflare-ips.{service,timer}
   ```

   **Format baru Caddy harus dipasang berpasangan.** Pada host lama, pertahankan pengaturan lokal, sertifikat, log, endpoint internal dan domain khusus. Uji terlebih dahulu di salinan terisolasi dengan versi Caddy yang sama. Di bagian servers, gunakan `import cloudflare-ips.caddy trusted_proxies static` diikuti `client_ip_headers CF-Connecting-IP`. Di masing-masing blok domain, ganti baris daftar IP lama dengan `import cloudflare-ips.caddy @direct_origin_bypass not remote_ip 127.0.0.1 ::1` dan `import cloudflare-ips.caddy @staging_direct_origin_bypass not remote_ip 127.0.0.1 ::1` sesuai hostname. Berkas bersama harus dimulai dengan `{args[:]}` pada baris data. Pertahankan blok penolakan asli. Lihat [aturan import Caddy](https://caddyserver.com/docs/caddyfile/directives/import).

   Jangan mengganti cuplikan secara terpisah atau menyalin Caddyfile contoh di atas konfigurasi aktif. Dalam jendela yang disetujui, pastikan timer dan job idle, cadangkan kedua berkas beserta hak aksesnya, validasi pasangan baru dengan `caddy validate --adapter caddyfile` dan cocokkan hasil adaptasi kedua matcher. Sebelum reload, siapkan pengembalian pasangan sebelumnya. Verifikasi health dan readiness kedua layanan, custom domain, serta jalur validasi sertifikat setelah reload. Jika gagal, pulihkan dan validasi kedua berkas sebelum reload ulang. Timer baru memerlukan ketiga import. Jadwalkan aktivasi unit secara terpisah dari perubahan jaringan dan pastikan lokasi log validasi sementara sesuai host.

   Konfirmasi checksum, kepemilikan, sumber CIDR dan unit efektif termasuk drop-in. Jika verifikasi gagal, pulihkan salinan aman sebelum memuat ulang systemd. Saat unit idle dan perubahan disetujui, muat ulang definisi systemd. Periksa waktu eksekusi berikutnya sebelum mengaktifkan timer baru karena `Persistent=true` dapat langsung memicu sinkronisasi. Unit yang sudah terjadwal cukup diverifikasi. Setelah eksekusi normal, cocokkan hasil, healthcheck dan konfigurasi Caddy. Hindari salinan balik ke direktori aplikasi.

### 4. Gate #2 dan #3 untuk upgrade dan instalasi baru

Gunakan skrip ini hanya dari sumber bersih yang sudah dilatih di lab dengan proxy yang benar. Skrip membangun ulang paket secara lokal. Jangan gunakan untuk promosi artefak yang wajib identik, rilis statis, atau host aktif dengan jalur biner yang dapat ditulis akun layanan. Upgrade memeriksa skema dan kuorum MFA ketat menggunakan CLI terpasang sebelum backup, CLI kandidat sesudah migrasi sebelum instalasi, lalu CLI terpasang setelah readiness. Jika migrasi selesai tetapi pemeriksaan berikutnya gagal, pertahankan artefak lama dan evaluasi kompatibilitas skema. Jangan mencoba ulang secara otomatis.

- **Untuk upgrade / cutover database eksisting** (otomatis membuat backup `pg_dump -Fc` + verifikasi SHA-256 sebelum migrasi):
  ```bash
  sudo ENV_FILE=/etc/catavor/.env.production PROXY_TYPE=caddy bash deploy/backup-and-cutover.sh
  ```
- **Untuk instalasi perdana pada database PostgreSQL kosong** (menginisialisasi skema penuh + matriks RBAC + paket dasar tanpa akun/toko demo):
  ```bash
  sudo BOOTSTRAP_EMPTY_DB=1 ENV_FILE=/etc/catavor/.env.production PROXY_TYPE=caddy bash deploy/backup-and-cutover.sh
  ```

Mode bootstrap menolak database berisi relasi pengguna, biner lama dan layanan aktif. Setelah inisialisasi, skrip berhenti dengan status 2 sebelum restart. Onboarding dilakukan melalui akses privat pada instalasi baru. Verifikasi Gate 5 secara terpisah sebelum mengizinkan trafik publik.

### 5. Gate #5 — Onboarding Minimal 2 Akun Superadmin & Verifikasi Akhir
Jangan pernah mengoperasikan produksi hanya dengan 1 akun Superadmin (mencegah lockout tunggal):
```bash
# Ulangi secara terpisah per pengelola sah. Ganti alamat dan nama.
set -o pipefail
sudo -v
systemd-ask-password "Kata sandi Superadmin" | sudo -n systemd-run --uid=catavor --pipe --wait --collect \
  -p EnvironmentFile=/etc/catavor/.env.production -p Environment=SKIP_DOTENV=true \
  /opt/catavor/bin/catavor-admin-cli -email "ops-primary@domainanda.com" -name "Primary Superadmin" -password-stdin
```
Selanjutnya:
1. Kedua Superadmin login melalui browser produksi -> sistem otomatis menahan penerbitan sesi dan mengarahkan ke pendaftaran wajib MFA TOTP -> pindai QR pada dua perangkat fisik terpisah dan simpan **10 Backup Codes** di brankas terpisah.
2. Jalankan audit final Go-Live (wajib keluar dengan kode `0` / `[SIAP GO-LIVE]`):
   ```bash
   sudo systemd-run --uid=catavor --pipe --wait --collect -p EnvironmentFile=/etc/catavor/.env.production -p Environment=SKIP_DOTENV=true \
     /opt/catavor/bin/catavor-admin-cli -check-go-live -require-mfa-enrolled
   ```

---

## Jalur B — Deployment Docker Compose Produksi

1. Bangkitkan rahasia produksi `deploy/.env.production` (`0600`):
   ```bash
   bash deploy/generate-prod-secrets.sh
   ```
   Sesuaikan `CATAVOR_DOMAIN`, `APP_URL`, `ALLOWED_ORIGINS`, `GOOGLE_CLIENT_*`, dan `SMTP_*` di `deploy/.env.production`.
2. Validasi konfigurasi statis sebelum build:
   ```bash
   SKIP_LIVE_PROBES=1 ENV_FILE=deploy/.env.production bash deploy/preflight-check.sh
   ```
3. Bangun image produksi Tri-Frontend + Distroless dan nyalakan stack:
   ```bash
   docker compose --env-file deploy/.env.production -f deploy/docker-compose.prod.yml up -d --build
   ```
4. Inisialisasi skema (instalasi baru) atau jalankan migrasi SQL:
   ```bash
   # Instalasi perdana DB kosong (tanpa data demo):
   docker compose --env-file deploy/.env.production -f deploy/docker-compose.prod.yml \
     exec catavor /app/catavor-admin-cli -bootstrap-schema

   # Upgrade database eksisting:
   docker compose --env-file deploy/.env.production -f deploy/docker-compose.prod.yml \
     exec catavor /app/catavor-admin-cli -migrate
   ```
5. Buat minimal 2 akun Superadmin dan verifikasi kesiapan akhir:
   ```bash
   systemd-ask-password "Kata sandi pengelola pertama" | docker compose --env-file deploy/.env.production -f deploy/docker-compose.prod.yml \
     exec -T catavor /app/catavor-admin-cli -email "ops-primary@domainanda.com" -name "Primary Superadmin" -password-stdin

   systemd-ask-password "Kata sandi pengelola kedua" | docker compose --env-file deploy/.env.production -f deploy/docker-compose.prod.yml \
     exec -T catavor /app/catavor-admin-cli -email "ops-secondary@domainanda.com" -name "Secondary Superadmin" -password-stdin

   # Setelah kedua Superadmin login & mengaktifkan TOTP MFA:
   docker compose --env-file deploy/.env.production -f deploy/docker-compose.prod.yml \
     exec catavor /app/catavor-admin-cli -check-go-live -require-mfa-enrolled
   ```

---

## SOP Pemulihan Darurat Break-Glass MFA (Dual-Control)

Gunakan prosedur ini **hanya** apabila seorang staf/Superadmin kehilangan perangkat autentikator **sekaligus** seluruh kode cadangan (Backup Codes):
1. Verifikasi identitas pemohon secara out-of-band (panggilan video + tiket insiden resmi, misal `INC-2026-042`).
2. Minta persetujuan dari **Superadmin aktif kedua** yang sudah memiliki MFA aktif (`-approved-by`). Sistem menolak *self-approval*.
3. Pastikan CLI sudah mendukung `-approver-totp-stdin`. Pengelola kedua yang sah memasukkan kode sendiri melalui prompt tersembunyi. Gunakan satu jalur pada terminal tepercaya. Jangan kirim kode lewat chat, variabel lingkungan, argumen atau log.

   ```bash
   set -o pipefail
   sudo -v
   systemd-ask-password "TOTP pengelola penyetuju" | sudo -n systemd-run --uid=catavor --pipe --wait --collect \
     -p EnvironmentFile=/etc/catavor/.env.production -p Environment=SKIP_DOTENV=true \
     /opt/catavor/bin/catavor-admin-cli -reset-mfa -approver-totp-stdin \
     -email "staf-terkunci@domainanda.com" -ticket "INC-2026-042" -approved-by "ops-secondary@domainanda.com"
   ```

   Untuk Docker Compose di host Linux gunakan jalur ini.

   ```bash
   set -o pipefail
   systemd-ask-password "TOTP pengelola penyetuju" | \
     docker compose --env-file deploy/.env.production -f deploy/docker-compose.prod.yml \
     exec -T catavor /app/catavor-admin-cli -reset-mfa -approver-totp-stdin \
     -email "staf-terkunci@domainanda.com" -ticket "INC-2026-042" -approved-by "ops-secondary@domainanda.com"
   ```
4. Dampak otomatis:
   - Seluruh secret TOTP lama, backup codes lama, dan status lockout dibersihkan;
   - Seluruh sesi aktif (`user_sessions`) dicabut + `token_version` dinaikkan + JTI di-blacklist di Redis;
   - Rekaman jejak audit permanen ditulis ke `two_factor_recovery_tickets` dan `activity_logs` (`SECURITY_BREAK_GLASS_MFA_RESET`);
   - `two_factor_enforced` tetap `true`, sehingga pada login berikutnya akun tersebut wajib mendaftarkan ulang TOTP baru sebelum memperoleh sesi.

---

## Prosedur Rollback Darurat Database

1. Hentikan promosi. Identifikasi transaksi baru dan lindungi kondisi terkini. Pulihkan versi aplikasi terakhir yang kompatibel jika skema dan data tetap utuh.
2. Jika data perlu dipulihkan, buka tiket insiden terpisah. Sepakati titik pemulihan dan toleransi kehilangan bersama pemilik. Verifikasi SHA-256, WAL, kunci, globals dan arsip media di luar host.
3. Pulihkan ke target baru yang terisolasi dengan pengiriman keluar dan worker dinonaktifkan. Jangan membersihkan atau menimpa database aktif. Bandingkan jumlah, checksum, referensi tenant, hak akses dan transaksi pembayaran.
4. Untuk setiap ruang media publik dan privat, siapkan dua inventaris JSONL independen dari snapshot sumber dan hasil restore pada titik yang sama. Gunakan satu baris per objek dengan field `key` (identitas logis termasuk tenant dan ruang akses), `bytes` (integer) dan `sha256` (64 karakter heksadesimal kecil dari isi objek). Urutkan menaik berdasarkan key unik. Jalankan `python3 deploy/verify_media_restore.py sumber.jsonl hasil.jsonl` di lab. Status 0 berarti isi inventaris sama, 1 ada perbedaan, 2 input tidak valid. Verifikasi izin akses dan kelengkapan inventaris terhadap database secara terpisah.

   Dekripsi arsip ke media sementara terisolasi dengan izin pemilik saja. Tunggu GPG selesai dan periksa status autentikasi sebelum menjalankan `pg_restore`. Pembacaan sebagian melalui pipe dapat menghentikan GPG sebelum verifikasi selesai. Bersihkan salinan terbuka setelah latihan.

   Jika tersedia dua salinan beku dan independen dengan direktori `storage/` dan `private_storage/`, bandingkan langsung di lab tanpa memasang direktori aktif. Siapkan direktori keluaran privat di luar kedua salinan.

   ```bash
   python3 deploy/verify_media_restore.py --trees "$SOURCE" "$RESTORED" \
     --retry-plan "$PRIVATE_DIR/rekonsiliasi.jsonl"
   ```

   Pemeriksa mengabaikan cache `.fiber.gz` dan berkas sementara `.catavor-upload-*`. Symlink, hardlink, sumber kosong atau keluaran yang sudah ada menghentikan pemeriksaan. Setiap entri rencana berisi alasan `missing` atau `changed` dan `object_id` berupa SHA-256 kunci logis UTF-8, memakai awalan `private/` untuk ruang privat. Cocokkan ID ini dengan log `storage_mirror_failed` atau `storage_cloud_fallback`. Hash isi berkas berbeda fungsinya dari ID tersebut. Simpan rencana dengan akses terbatas.

   Gunakan keluaran hanya jika proses selesai dengan status 0 atau 1. Selisih `extra` perlu peninjauan riwayat dan referensi tenant. Periksa sumber yang berwenang pada waktu pemulihan sebelum menyalin ulang. Alat ini tidak mengunggah, menimpa, atau menghapus objek. Setelah pemulihan ulang, buat dua snapshot baru dan ulangi perbandingan dengan nama keluaran baru.

5. Setelah validasi dan persetujuan, isolasi penulis lama sebelum pengalihan. Rekonsiliasi callback dan transaksi sesudah titik restore, periksa readiness serta alarm dan pertahankan salinan pra-pemulihan sampai penutupan resmi.

### Rekonsiliasi media aktif dan arsip

Gunakan perbandingan dua arah biasa untuk verifikasi restore penuh. Saat membandingkan disk dengan bucket aplikasi, sebagian berkas lama bisa berada hanya di arsip. Jangan menyalin ulang media toko yang telah dihapus, data privat, atau berkas yang sudah digantikan berdasarkan selisih daftar saja. Periksa referensi database, status pemilik, penggunaan aset statis, hak akses dan kebijakan retensi.

Untuk objek yang telah ditinjau dan diklasifikasikan khusus arsip, siapkan indeks yang sudah didekripsi serta satu salinan pemulihan independen. Ambil SHA-256 indeks terbuka dari catatan verifikasi tepercaya. Gunakan tiga inventaris JSONL terurut seperti pada langkah 4, atau tiga direktori beku dengan tambahan opsi `--trees`. Pastikan ruang media, titik waktu dan pengecualian cache konsisten.

```bash
python3 deploy/verify_media_restore.py "$DISK" "$ACTIVE" \
  --archive-index "$PRIVATE_DIR/index.json" --index-sha256 "$EXPECTED_INDEX_SHA256" \
  --archive-copy "$RECOVERED" --retry-plan "$PRIVATE_DIR/review.jsonl"
```

Indeks versi 1 memakai `classification` bernilai `archive-only-no-automatic-publication`. Setiap entri `objects` berisi `object_id`, `bytes`, `sha256` dan `scope` bernilai `public` atau `private`. Hanya berkas yang terbukti sama pada disk dan hasil pemulihan yang dapat dihitung sebagai `archived_only`. Jika bukti tidak cocok atau objek arsip muncul di bucket aktif, perintah keluar dengan status 2. Tinjau ulang klasifikasinya. Indeks tidak menyimpan isi media dan tidak memperpanjang retensi cadangan. Periksa cadangan baru sebelum arsip lama kedaluwarsa.

### Menyalin media yang memang perlu aktif

`migrate-storage` sekarang hanya menerima daftar yang telah ditinjau. Alat ini tidak menyapu seluruh direktori. Berkas `review.jsonl` dari pembanding hanya berisi ID dan alasan. Buat berkas persetujuan terpisah dari baris inventaris sumber yang relevan, satu objek JSON per baris berisi `key`, `bytes` dan `sha256`. Gunakan izin 0600 di luar web root. Pisahkan daftar publik dan privat. Alat menolak ukuran kosong atau lebih dari 12 MiB, sesuai batas unggahan server.

Gunakan lingkungan proses khusus dengan `S3_ENDPOINT`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_SSL=true` dan `S3_USE_PATH_STYLE` sesuai penyedia. Direktori sumber absolut memakai `STORAGE_LOCAL_ROOT` untuk publik atau `STORAGE_PRIVATE_ROOT` untuk privat. CLI tidak membaca berkas dotenv. Gunakan akses minimum untuk membaca dan membuat objek tanpa hak menghapus. Pastikan penyedia mendukung penulisan bersyarat `If-None-Match: *` dan tolak akses anonim untuk data privat. Untuk privat, sertakan `-private` pada kedua langkah hanya setelah kebijakan itu diverifikasi.

```bash
migrate-storage -approved "$PRIVATE_DIR/approved.jsonl"
# Setelah mereview hasil simulasi dan memastikan tujuan serta izin sesuai
migrate-storage -approved "$PRIVATE_DIR/approved.jsonl" -apply
```

Konflik sebelum penulisan menghentikan seluruh batch. Setiap pembuatan memakai syarat objek belum ada dan diikuti pembacaan ulang serta pemeriksaan SHA-256. Jika eksekusi terputus, jalankan simulasi kembali. Objek yang sudah terverifikasi tetap ada. Jangan menghapus sumber atau menganggap satu batch sebagai transaksi atomik.
