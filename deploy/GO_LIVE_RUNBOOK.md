# Panduan Operasional Cutover & Kesiapan Produksi Catavor (Go-Live Runbook)

> **VPS dengan akun PostgreSQL terpisah.** Ikuti [prosedur pemulihan dan migrasi](POSTGRES_RECOVERY.md) sebelum memakai skrip rilis. Gunakan konfigurasi efektif runtime lengkap. Cadangan pra-DDL dan migrasi dengan akun sementara berlangsung pada tahap DBA terpisah.

Dokumen ini memandu eksekusi **5 Gerbang Operasional Go-Live** untuk peluncuran produksi Catavor pada dua arsitektur resmi:
- **Jalur A — VPS Linux Native** (`systemd` + `PostgreSQL 17` + `Redis 7` + `Nginx`/`Caddy` + `UFW` + `Cloudflare Full Strict`)
- **Jalur B — Docker Compose Produksi Terisolasi** (`deploy/docker-compose.prod.yml`)

---

## Ringkasan 5 Gerbang Wajib Pra-Peluncuran

| Gerbang | Komponen | Verifikasi Lulus |
| :--- | :--- | :--- |
| **Gate #1** | Rahasia `.env.production` & Pemisahan Kunci MFA | `JWT_SECRET` != `MFA_ENCRYPTION_KEY` (masing-masing 256-bit CSPRNG), `REQUIRE_SEPARATE_MFA_KEY=true`, izin berkas `0600` |
| **Gate #2** | Persistensi keamanan Redis | Autentikasi dan `PONG`, AOF aktif, penulisan dan rewrite sehat, kebijakan `noeviction` |
| **Gate #3** | Backup database dan migrasi skema | Sesi PostgreSQL terenkripsi, snapshot `pg_dump -Fc` beserta SHA-256 terverifikasi sebelum migrasi, `catavor-admin-cli -migrate` lulus |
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
sudo chown root:root /etc/catavor/.env.production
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
3. Untuk Caddy di VPS systemd, gunakan pembaru non-root [cloudflare_ips.py](cloudflare_ips.py). Tunggu sampai tugas tidak aktif dan hindari waktu pemicu timer. Cadangkan unit, Caddyfile, cuplikan, metadata berkas dan checksum di direktori privat root. Pastikan tidak ada drop-in tak terduga atau perubahan systemd tertunda. Paket ini diuji pada systemd 255 dengan systemd-resolved di 127.0.0.53, Caddy 2.11.9 dan Python 3.12. Pastikan pembatasan alamat IP systemd didukung kernel.

   Dua instans `catavor-cf-fetch@.service` memakai identitas sementara berbeda. Masing-masing mengunduh [daftar IPv4](https://www.cloudflare.com/ips-v4) dan [IPv6](https://www.cloudflare.com/ips-v6), atau [API IP publik](https://api.cloudflare.com/client/v4/ips). `RuntimeDirectoryPreserve=yes` mempertahankan hasil di bawah `/run/private` sampai dibaca. Kedua direktori terlihat secara baca-saja di namespace penerap. Daftar harus valid, sama, tidak bertumpang tindih, dan berumur kurang dari 120 detik. Jumlah yang diizinkan 12–20 IPv4 serta 5–10 IPv6. Jika pemeriksaan gagal, periksa jurnal ketiga unit dan sumber resmi. Jangan memperlebar batas secara otomatis.

   Siapkan akun terkunci `catavor-cf-apply` dengan grup privat bernama sama, tanpa hak tambahan, shell nologin dan tanpa home. Pastikan akun yang sudah ada memiliki identitas dan izin yang benar. Contoh persiapan pada instalasi baru dari pohon rilis yang ditinjau dan tidak dapat ditulis akun aplikasi.

   ```bash
   printf '%s\n' 'u catavor-cf-apply - "Catavor Cloudflare CIDR publisher" /nonexistent /usr/sbin/nologin' | sudo systemd-sysusers -
   sudo install -d -o root -g root -m 0755 /usr/local/libexec/catavor
   sudo install -o root -g root -m 0644 deploy/cloudflare_ips.py /usr/local/libexec/catavor/
   sudo install -d -o catavor-cf-apply -g catavor-cf-apply -m 0755 /etc/caddy/catavor-edge
   sudo install -o root -g root -m 0644 deploy/catavor-cf-fetch@.service /etc/systemd/system/
   ```

   **Pasang daftar bersama sebelum mengganti unit.** Pertahankan Caddyfile milik root berikut konfigurasi lokal, sertifikat, endpoint internal, log dan domain khusus. Gunakan berkas `/etc/caddy/catavor-edge/cloudflare-ips.caddy` milik akun penerap dengan mode 0644. Isinya persis satu baris berakhiran LF, tanpa komentar, diawali `{args[:]} ` dan diikuti daftar tepercaya yang sama dalam urutan leksikografis IPv4 lalu IPv6. Pada contoh [Caddyfile](Caddyfile) untuk VPS, ubah ketiga jalur import dari `cloudflare-ips.caddy` ke `catavor-edge/cloudflare-ips.caddy`. Docker dan skrip mandiri tetap memakai jalur aslinya. Untuk format lama, pertahankan `client_ip_headers CF-Connecting-IP` tepat setelah import pertama dan ganti kedua daftar inline dengan import bernama. Ketiga import berikut berada di blok masing-masing sesuai [aturan Caddy](https://caddyserver.com/docs/caddyfile/directives/import).

   ```caddyfile
   import catavor-edge/cloudflare-ips.caddy trusted_proxies static
   import catavor-edge/cloudflare-ips.caddy @direct_origin_bypass not remote_ip 127.0.0.1 ::1
   import catavor-edge/cloudflare-ips.caddy @staging_direct_origin_bypass not remote_ip 127.0.0.1 ::1
   ```

   Uji perubahan daftar, penolakan ETag kedaluwarsa dan rollback dengan Caddy terisolasi. Di VPS cocokkan JSON hasil adaptasi sebelum dan sesudah dengan runtime menggunakan environment proxy yang sama. Jangan mencetak rahasia. Hentikan pemasangan bila ada perbedaan atau kondisi tidak sehat. Untuk upgrade siapkan berkas sementara tepercaya di filesystem tujuan lalu ganti secara atomik per berkas. Jangan menimpa timer aktif. Contoh berikut khusus host baru setelah kandidat sesuai.

   ```bash
   sudo install -o root -g root -m 0644 deploy/catavor-cloudflare-ips.{service,timer} /etc/systemd/system/
   sudo systemd-analyze verify /etc/systemd/system/catavor-cloudflare-ips.{service,timer} /etc/systemd/system/catavor-cf-fetch@.service
   sudo systemctl daemon-reload
   sudo systemctl list-timers catavor-cloudflare-ips.timer
   ```

   Periksa User, Requires, After, IPAddressAllow, IPAddressDeny dan batas tulis unit efektif. Penerap hanya dapat menulis subdirektori daftar di /etc/caddy. Akses jaringan penerap dibatasi ke 127.0.0.1. Akses admin Caddy di 2019 tetap sensitif. Jangan membukanya ke Internet. Jalankan uji dengan salinan unit sementara beraksi `check` dalam namespace yang sama dan periksa kedua backend di 8000 dan 8001. Akun root ditolak oleh program. Hasil identik tidak memicu penulisan atau reload. Saat ada perubahan, program mencadangkan cuplikan, memverifikasi hasil adaptasi, menerapkan satu [PATCH bersyarat ETag](https://caddyserver.com/docs/api#concurrent-config-changes) pada server HTTP, lalu memeriksa kedua backend. Bila gagal, program mencoba mengembalikan daftar dan runtime tanpa menimpa perubahan lain. Periksa jurnal dan cocokkan disk dengan runtime setelah interupsi.

   Aktifkan timer baru hanya setelah pemeriksaan berhasil. `Persistent=true` dapat memicu pekerjaan yang terlewat. Untuk pemulihan instalasi, tunggu unit idle, tahan timer, cocokkan hash, pulihkan pasangan Caddyfile dan unit tepercaya sebelumnya, validasi kesetaraan runtime dan muat ulang definisi systemd. Jangan memulihkan jalur yang dapat ditulis aplikasi. Jika kondisi aktif ikut berubah, lakukan pemulihan proxy tersendiri. Pertahankan catatan pemicu terakhir dan periksa jadwal setelah operasi. Jangan memicu reload Caddy bila konfigurasi aktif sudah identik.

### 4. Gate #2 dan #3 untuk upgrade dan instalasi baru

Gunakan skrip ini hanya dari sumber bersih yang sudah dilatih di lab dengan proxy yang benar. Skrip membangun ulang paket secara lokal. Jangan gunakan untuk promosi artefak yang wajib identik, rilis statis, atau host aktif dengan jalur biner yang dapat ditulis akun layanan. Upgrade memeriksa skema dan kuorum MFA ketat menggunakan CLI terpasang sebelum backup, CLI kandidat sesudah migrasi sebelum instalasi, lalu CLI terpasang setelah readiness. Jika migrasi selesai tetapi pemeriksaan berikutnya gagal, pertahankan artefak lama dan evaluasi kompatibilitas skema. Jangan mencoba ulang secara otomatis.

- **Untuk upgrade database dengan login lama** (backup `pg_dump -Fc` dan verifikasi SHA-256 sebelum migrasi). Gunakan [alur runtime](POSTGRES_RECOVERY.md) setelah pemisahan hak.
  ```bash
  sudo ENV_FILE=/etc/catavor/.env.production PROXY_TYPE=caddy bash deploy/backup-and-cutover.sh
  ```
- **Untuk instalasi perdana pada database PostgreSQL kosong** (menginisialisasi skema penuh + matriks RBAC + paket dasar tanpa akun/toko demo):
  ```bash
  sudo BOOTSTRAP_EMPTY_DB=1 ENV_FILE=/etc/catavor/.env.production PROXY_TYPE=caddy bash deploy/backup-and-cutover.sh
  ```

Mode bootstrap memerlukan database tanpa relasi pengguna, seluruh target biner dan SPA kosong, serta status layanan `inactive`. Setelah inisialisasi, skrip berhenti dengan status 2 sebelum restart. Onboarding dilakukan secara privat. Verifikasi Gate 5 sebelum mengizinkan trafik publik.

Pisahkan direktori build dari instalasi dan pastikan direktori induk dikuasai operator. Isolasi trafik dan kendalikan penulis data sebelum upgrade. Siapkan ruang untuk dump, biner, ketiga SPA dan satu salinan pemulihan. Lokasi privat `pre_cutover_*` berisi `database.dump`, `release.tar` dan checksum. Simpan secara terenkripsi dengan retensi terpisah. Snapshot rilis tidak mencakup penyimpanan merchant. Preflight memeriksa Redis AOF, noeviction dan TLS sesi PostgreSQL aktual.

Pemulihan otomatis artefak hanya aktif dengan `ROLLBACK_COMPATIBLE=1` setelah versi lama lulus uji dengan skema pascamigrasi di lab. Jika instalasi, restart, kedua probe HTTP 200 atau pemeriksaan akhir gagal, jalur ini memverifikasi arsip dan CLI lama sebelum pemulihan, lalu memeriksa ulang kesehatan dan kuorum. Status keluar tetap gagal termasuk saat versi lama berhasil pulih. Jika pemulihan belum diaktifkan, checksum berubah atau CLI lama gagal, kandidat dapat masih terpasang. Tetap isolasi trafik dan buka prosedur insiden. Tidak ada rollback database otomatis. Dengan `catavor_runtime`, jalankan [tahap DBA terpisah](POSTGRES_RECOVERY.md#5-migrasi-terpisah-pada-rilis-mendatang) sebelum pergantian artefak apabila ada SQL baru. Pemeriksaan kandidat tetap wajib.

### 5. Gate #5 — Onboarding Minimal 2 Akun Superadmin & Verifikasi Akhir
Gunakan dua pengelola berbeda dengan akun dan perangkat MFA masing-masing. Unit sementara `systemd-run` tidak mewarisi drop-in `catavor.service`. Tentukan `CATAVOR_CLI_ENV` dalam sesi operator sebelum setiap prosedur CLI, termasuk pemulihan MFA.

- Setelah beralih ke runtime, gunakan satu berkas privat berisi konfigurasi efektif lengkap sesuai [prosedur PostgreSQL](POSTGRES_RECOVERY.md#2-menyiapkan-artefak-dan-konfigurasi). Pastikan DB_USER adalah `catavor_runtime` dan kedua flag migrasi sesuai. Periksa identitas, sesi TLS dan target database dengan koneksi baru. Konfigurasi dasar pemilik atau overlay database saja tidak cukup.
- Sebelum pengalihan, gunakan konfigurasi aplikasi lengkap yang sudah diverifikasi untuk tahap itu. Jangan gunakan kredensial migrator. Pastikan berkas milik operator, mode 0600 atau 0400, tanpa symlink dan terjaga selama prosedur.
- Pastikan alamat baru belum ada. Kosongkan `ADMIN_CLI_PASSWORD` di lingkungan proses jika memakai `-password-stdin`. CLI dapat mengubah peran, sandi dan sesi pemilik alamat yang sudah terdaftar. Untuk akun baru, hentikan proses bila alamat ditemukan dan jangan ulangi perintah pembuatan bila status transaksi belum pasti. Gunakan `-list` sendiri untuk inventaris. Jangan gabungkan dengan `-email` karena kombinasi tersebut dapat meneruskan operasi pembuatan atau pembaruan akun.

Contoh berikut memakai lokasi sementara milik operator. Siapkan berkas dari pengelola rahasia dan sesuaikan jalur sebelum menjalankan perintah.

```bash
CATAVOR_CLI_ENV=/run/catavor-operator/effective.env
```

```bash
# Ulangi secara terpisah per pengelola sah. Ganti alamat dan nama.
set -o pipefail
sudo -v
systemd-ask-password "Kata sandi Superadmin" | sudo -n systemd-run --uid=catavor --pipe --wait --collect \
  -p "EnvironmentFile=${CATAVOR_CLI_ENV:?Tentukan konfigurasi efektif CLI}" -p Environment=SKIP_DOTENV=true \
  /opt/catavor/bin/catavor-admin-cli -email "ops-primary@domainanda.com" -name "Primary Superadmin" -password-stdin
```
Untuk instalasi perdana, skrip bootstrap berhenti sebelum memulai layanan. Setelah kedua akun dibuat, tetap tutup akses publik. Periksa unit, konfigurasi dan isolasi jaringan operator, lalu jalankan `systemctl daemon-reload` dan `systemctl start catavor.service` melalui DBA atau operator berwenang. Pastikan `/healthz` dan `/readyz` pada loopback mengembalikan 200 serta konsol pengelola hanya bisa diakses melalui jalur privat. Jika salah satu syarat gagal, hentikan onboarding dan pertahankan isolasi. Untuk layanan yang sudah aktif, lewati langkah start. Buka trafik publik hanya setelah seluruh gerbang lulus.

1. Kedua Superadmin login melalui browser produksi -> sistem otomatis menahan penerbitan sesi dan mengarahkan ke pendaftaran wajib MFA TOTP -> pindai QR pada dua perangkat fisik terpisah dan simpan **10 Backup Codes** di brankas terpisah.
2. Jalankan audit final Go-Live (wajib keluar dengan kode `0` / `[SIAP GO-LIVE]`):
   ```bash
   sudo systemd-run --uid=catavor --pipe --wait --collect -p "EnvironmentFile=${CATAVOR_CLI_ENV:?Tentukan konfigurasi efektif CLI}" -p Environment=SKIP_DOTENV=true \
     /opt/catavor/bin/catavor-admin-cli -check-go-live -require-mfa-enrolled
   ```

---

## Jalur B — Deployment Docker Compose Produksi

Gunakan image yang sudah dipublikasikan dan diverifikasi. Ekspor `CATAVOR_IMAGE_REPOSITORY` berisi repositori tepercaya tanpa tag dan `CATAVOR_IMAGE_SHA256` berisi 64 digit heksadesimal dari bukti rilis. Cocokkan digest dengan CI, arsitektur CPU host, tanda tangan dan identitas pembuat. Simpan digest dan konfigurasi lama beserta snapshot data teruji.

1. Isolasi trafik di luar stack. Untuk upgrade, periksa kuorum MFA melalui CLI versi lama terlebih dahulu. Kendalikan penulis data dan hentikan proxy lama secara terencana. Profil privat tidak menghentikan kontainer yang sudah aktif.
2. Hanya untuk instalasi baru, jalankan `bash deploy/generate-prod-secrets.sh` dan sesuaikan domain, origin, SMTP, OAuth serta penyimpanan. PostgreSQL menerima rahasia admin terpisah dari berkas privat `/etc/catavor/pg-init-password` atau lokasi `CATAVOR_PG_INIT_PASSWORD_FILE` pada host. Jangan masukkan rahasia admin database ke env aplikasi. Inisialisasi PostgreSQL tidak mengubah akun pada volume lama. Tahan upgrade jika akun aplikasi masih memiliki hak superuser.
3. Gunakan satu sesi Bash. Validasi konfigurasi tanpa menampilkan rahasia dan siapkan layanan data.

   ```bash
   set -euo pipefail
   compose=(docker compose --env-file deploy/.env.production -f deploy/docker-compose.prod.yml)
   SKIP_LIVE_PROBES=1 ENV_FILE=deploy/.env.production bash deploy/preflight-check.sh
   "${compose[@]}" --profile public config --quiet
   "${compose[@]}" pull catavor
   "${compose[@]}" up -d --wait postgres redis
   ```

4. Pada instalasi baru, DBA membuat peran migrasi dan runtime terbatas sesuai skema serta mengatur hak atas objek baru. Peran runtime harus sama dengan `DB_USER`. Uji hak DML aplikasi dan penolakan DDL. Pastikan TLS sesi aplikasi, Redis AOF sehat dan `noeviction` secara terpisah dari validasi statis.
5. Gunakan kredensial sementara migrator dari penyimpanan rahasia hanya untuk CLI. Pilih `SCHEMA_ACTION=-bootstrap-schema` untuk DB kosong atau `SCHEMA_ACTION=-migrate` untuk upgrade dengan backup dan pemeriksaan awal terverifikasi.

   ```bash
   (
     export DB_USER="${MIGRATOR_USER:?}" DB_PASSWORD="${MIGRATOR_PASSWORD:?}"
     "${compose[@]}" run --rm --no-deps -T -e DB_USER -e DB_PASSWORD \
       --entrypoint /app/catavor-admin-cli catavor "${SCHEMA_ACTION:?}"
   )
   ```

6. Untuk upgrade, jalankan `"${compose[@]}" --profile public run --rm --no-deps -T release-check` sebelum mengganti aplikasi. Kemudian mulai secara privat dengan `"${compose[@]}" up -d catavor`. Pada instalasi baru gunakan prosedur Gate 5 melalui `"${compose[@]}" exec -T catavor /app/catavor-admin-cli` dengan sandi melalui stdin. Dua pengelola berbeda harus mengaktifkan MFA.
7. Periksa MFA, identitas image dan HTTP dari host. Hanya setelah lulus, mulai profil publik sambil tetap menahan trafik luar.

   ```bash
   "${compose[@]}" --profile public run --rm --no-deps -T release-check
   expected="${CATAVOR_IMAGE_REPOSITORY:?}@sha256:${CATAVOR_IMAGE_SHA256:?}"
   test "$(docker inspect --format '{{.Image}}' "$("${compose[@]}" ps -q catavor)")" = \
        "$(docker image inspect --format '{{.Id}}' "$expected")"
   for path in healthz readyz; do
     status="$(curl -q --noproxy '*' -sS -m 5 -o /dev/null -w '%{http_code}' "http://127.0.0.1:8000/$path")"
     test "$status" = 200
   done
   "${compose[@]}" --profile public up -d caddy
   ```

8. Ulangi pemeriksaan identitas, HTTP, kuorum, proxy, domain dan isolasi tenant sebelum mengembalikan trafik. [Profil Compose](https://docs.docker.com/compose/how-tos/profiles/) memisahkan startup privat. [Ketergantungan Compose](https://docs.docker.com/compose/how-tos/startup-order/) menunggu keberhasilan CLI pada startup yang dikelola Compose. Status `service_started` sendiri belum membuktikan readiness. Restart daemon, kebijakan restart dan penggunaan `--no-deps` pada proxy dapat melewati urutan ini. Jika gagal, tahan trafik dan periksa kompatibilitas skema sebelum memulihkan digest lama.

---

## SOP Pemulihan Darurat Break-Glass MFA (Dual-Control)

Gunakan prosedur ini **hanya** apabila seorang staf/Superadmin kehilangan perangkat autentikator **sekaligus** seluruh kode cadangan. Untuk VPS, siapkan kembali `CATAVOR_CLI_ENV` sesuai Gate 5. Pastikan pengelola kedua tetap dapat menyetujui pemulihan.
1. Verifikasi identitas pemohon secara out-of-band (panggilan video + tiket insiden resmi, misal `INC-2026-042`).
2. Minta persetujuan dari **Superadmin aktif kedua** yang sudah memiliki MFA aktif (`-approved-by`). Sistem menolak *self-approval*.
3. Pastikan CLI sudah mendukung `-approver-totp-stdin`. Pengelola kedua yang sah memasukkan kode sendiri melalui prompt tersembunyi. Gunakan satu jalur pada terminal tepercaya. Jangan kirim kode lewat chat, variabel lingkungan, argumen atau log.

   ```bash
   set -o pipefail
   sudo -v
   systemd-ask-password "TOTP pengelola penyetuju" | sudo -n systemd-run --uid=catavor --pipe --wait --collect \
     -p "EnvironmentFile=${CATAVOR_CLI_ENV:?Tentukan konfigurasi efektif CLI}" -p Environment=SKIP_DOTENV=true \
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
   - Transaksi mencabut sesi aktif di `user_sessions` dan menaikkan `token_version`. Pembersihan tambahan di Redis bergantung pada sesi yang masih ditemukan setelah commit. Verifikasi pencabutan sesi dan jangan menganggap semua JTI tercatat di Redis.
   - Rekaman jejak audit permanen ditulis ke `two_factor_recovery_tickets` dan `activity_logs` (`SECURITY_BREAK_GLASS_MFA_RESET`);
   - `two_factor_enforced` tetap `true`, sehingga pada login berikutnya akun tersebut wajib mendaftarkan ulang TOTP baru sebelum memperoleh sesi.

---

## Pengamanan cadangan PITR sebelum pemasangan

Sebelum mengganti pengirim WAL, jalankan `python3 -I -B deploy/pitr/catavor-pitr-r2.py check-config` dari sumber tepercaya dengan akses operator terbatas pada host yang disiapkan. Perintah hanya membaca konfigurasi lokal. `DRY_RUN=1` pada skrip pemasangan hanya memeriksa ketersediaan aset. Pemasangan nyata dapat mengubah PostgreSQL dan timer sehingga perlu jendela kerja terpisah.

- Isi `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, `BACKUP_S3_ACCESS_KEY_ID` dan `BACKUP_S3_SECRET_ACCESS_KEY` di `/etc/catavor/backup-r2.env`. Pastikan bucket serta kredensial berbeda dari aplikasi. Cocokkan terhadap staging dan kebijakan IAM. Tidak ada pengambilan otomatis dari env aplikasi bila isian kosong.
- Tinjau inventaris lengkap dan uji pemulihan salinan terpisah sebelum mengaktifkan retensi. Nama dan keberadaan checksum hanya bukti inventaris. Verifikasi isi, kesinambungan WAL, kunci dekripsi dan kemampuan pemulihan terpisah. Satu pasangan dasar menahan pemangkasan lokal dan jarak jauh. Kegagalan setelah sebagian penghapusan memerlukan inventaris ulang.
- Pemulihan otomatis mengharapkan paket bawaan dengan `base.tar.zst`, `backup_manifest` dan opsional `pg_wal.tar.zst`. Gunakan direktori kerja privat baru. Tablespace tambahan memerlukan penanganan tersendiri. Pilih cadangan sesuai titik pemulihan. Mode otomatis memilih pasangan lengkap terbaru menurut waktu pembuatan.
- Verifikasi [manifest dan WAL dengan pg_verifybackup PostgreSQL 17](https://www.postgresql.org/docs/17/app-pgverifybackup.html) setelah ekstraksi dan sebelum menyalakan instans pemulihan. Hentikan jika PID terbawa arsip, ada symlink, atau pemeriksaan gagal. Gunakan juga uji pemulihan nyata untuk memastikan titik waktu yang diminta tercapai.
- Latihan terjadwal menulis penanda pada skema acak per latihan dan meminta pergantian WAL pada sumber. Jangan menjalankannya untuk audit baca-saja. Jika pembersihan ditolak, tinjau objek dan nama skema pada log operator. Hindari penghapusan rekursif. Bandingkan pemulihan dengan bukti yang dibekukan pada titik yang sama. Status latihan sukses saja belum membuktikan kesetaraan seluruh data.

## Prosedur Rollback Darurat Database

1. Hentikan promosi. Identifikasi transaksi baru dan lindungi kondisi terkini. Pulihkan versi aplikasi terakhir yang kompatibel jika skema dan data tetap utuh.
2. Jika data perlu dipulihkan, buka tiket insiden terpisah. Sepakati titik pemulihan dan toleransi kehilangan bersama pemilik. Verifikasi SHA-256, WAL, kunci, globals dan arsip media di luar host.
3. Pulihkan ke target baru yang terisolasi dengan pengiriman keluar dan worker dinonaktifkan. Jangan membersihkan atau menimpa database aktif. Bandingkan jumlah, checksum, referensi tenant, hak akses dan transaksi pembayaran.
4. Untuk setiap ruang media publik dan privat, siapkan dua inventaris JSONL independen dari snapshot sumber dan hasil restore pada titik yang sama. Gunakan satu baris per objek dengan field `key` (identitas logis termasuk tenant dan ruang akses), `bytes` (integer) dan `sha256` (64 karakter heksadesimal kecil dari isi objek). Urutkan menaik berdasarkan key unik. Jalankan `python3 deploy/verify_media_restore.py sumber.jsonl hasil.jsonl` di lab. Status 0 berarti isi inventaris sama, 1 ada perbedaan, 2 input tidak valid. Verifikasi izin akses dan kelengkapan inventaris terhadap database secara terpisah.

   Dekripsi arsip ke media sementara terisolasi dengan izin pemilik saja. Tunggu GPG selesai dan periksa status autentikasi sebelum menjalankan `pg_restore`. Pembacaan sebagian melalui pipe dapat menghentikan GPG sebelum verifikasi selesai. Bersihkan salinan terbuka setelah latihan.

   Uji tambahan pembacaan lima tabel di staging dengan ukuran data yang representatif. Setelah durasi dan beban disetujui, jalankan tugas terjadwal dengan `CATAVOR_BACKUP_INVENTORY=1` untuk mencatat hitungan pada snapshot yang diekspor PostgreSQL ke `pg_dump --snapshot`. Kueri hitungan dibatasi 30 detik. Kegagalan kueri atau dump menggagalkan siklus itu dan menyisakan set pemulihan sebelumnya. Tanpa opsi ini jadwal tetap menggunakan jalur standar.

   Berkas `<dump>.gpg.inventory` di direktori privat cadangan memuat hitungan pengguna, toko, produk, paket dan log aktivitas beserta SHA-256 arsip terenkripsi. Salin inventaris secara aman ke penyimpanan bukti terpisah sebelum retensi lokal 14 hari berakhir. Sinkronisasi otomatis hanya mengunggah tiga arsip terenkripsi. Cocokkan checksum dengan catatan independen operator.

   Gunakan kontainer Linux sekali pakai tanpa jaringan, proses non-root, PostgreSQL 17, GnuPG dan ruang sementara privat. Pasang salinan arsip tepercaya, berkas kunci dan inventaris milik pengguna lab dengan mode 0400 atau 0600.

   ```bash
   bash deploy/verify-scheduled-pg-restore.sh "$ENCRYPTED_DUMP" "$RECORDED_SHA256" "$KEY_FILE" "$INVENTORY"
   ```

   Syarat lulus berupa kode keluar nol, `SNAPSHOT_COUNTS=PASSED` dan `SCHEDULED_DUMP_RESTORE=PASSED`. Untuk arsip lama tanpa inventaris, hilangkan argumen keempat. Hasil `SNAPSHOT_COUNTS=NOT_CHECKED` hanya membuktikan pemulihan teknis. Buang seluruh kontainer dan ruang sementaranya setelah uji. Periksa globals, kepemilikan, hak akses dan media secara terpisah. Skrip lama `verify-pg-backup-restore.sh` menguji dump baru dan hanya mengamati usia cadangan.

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

Status `archived_only` menunjukkan objek tidak ada dalam inventaris bucket aktif. Server masih dapat membaca berkas dari direktori publik lokal jika pembacaan cloud gagal. Periksa direktori yang dilayani, rujukan tenant, cache dan akses anonim secara terpisah. Jangan menghapus sumber atau memublikasikan ulang hanya untuk menyamakan angka.

### Menyalin media yang memang perlu aktif

Nama kolom inventaris wajib tepat, unik dan huruf kecil. Jalur publik menolak segmen `billing`, `support`, `private` dan `ad_proofs` dengan semua kombinasi huruf besar dan kecil. Hanya 404 dengan satu kode XML eksplisit `NoSuchKey` yang dapat melanjutkan ke penulisan bersyarat.

`migrate-storage` sekarang hanya menerima daftar yang telah ditinjau. Alat ini tidak menyapu seluruh direktori. Berkas `review.jsonl` dari pembanding hanya berisi ID dan alasan. Buat berkas persetujuan terpisah dari baris inventaris sumber yang relevan, satu objek JSON per baris berisi `key`, `bytes` dan `sha256`. Gunakan izin 0600 di luar web root. Pisahkan daftar publik dan privat. Alat menolak ukuran kosong atau lebih dari 12 MiB, sesuai batas unggahan server.

Gunakan lingkungan proses khusus dengan `S3_ENDPOINT`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_SSL=true` dan `S3_USE_PATH_STYLE` sesuai penyedia. Direktori sumber absolut memakai `STORAGE_LOCAL_ROOT` untuk publik atau `STORAGE_PRIVATE_ROOT` untuk privat. CLI tidak membaca berkas dotenv. Gunakan akses minimum untuk membaca dan membuat objek tanpa hak menghapus. Pastikan penyedia mendukung penulisan bersyarat `If-None-Match: *` dan tolak akses anonim untuk data privat. Untuk privat, sertakan `-private` pada kedua langkah hanya setelah kebijakan itu diverifikasi.

```bash
migrate-storage -approved "$PRIVATE_DIR/approved.jsonl"
# Setelah mereview hasil simulasi dan memastikan tujuan serta izin sesuai
migrate-storage -approved "$PRIVATE_DIR/approved.jsonl" -apply
```

Konflik sebelum penulisan menghentikan seluruh batch. Setiap pembuatan memakai syarat objek belum ada dan diikuti pembacaan ulang serta pemeriksaan SHA-256. Jika eksekusi terputus, jalankan simulasi kembali. Objek yang sudah terverifikasi tetap ada. Jangan menghapus sumber atau menganggap satu batch sebagai transaksi atomik.
