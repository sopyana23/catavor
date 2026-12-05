# Deployment & Rollback — Catavor

Dokumen ini adalah prosedur operasional. Semua langkah ditulis agar bisa
dijalankan orang lain tanpa menebak.

---

## 1. Prasyarat produksi

### 1.1 Variabel lingkungan wajib

Saat `APP_ENV=production` (atau `staging`), aplikasi **menolak start** bila
variabel di bawah tidak memenuhi syarat. Ini diverifikasi runtime, bukan
asumsi:

| Variabel | Syarat yang dipaksakan | Pesan bila dilanggar |
|---|---|---|
| `JWT_SECRET` | wajib diisi, >= 32 karakter, bukan nilai default lama yang bocor | `JWT_SECRET wajib di-set...` |
| `JWT_EXPIRATION_HOURS` | ≤ 24 (disarankan 12) | `> 24 jam tidak diizinkan...` |
| `MFA_ENCRYPTION_KEY` | wajib terpisah dari `JWT_SECRET` (`REQUIRE_SEPARATE_MFA_KEY=true`) | `MFA_ENCRYPTION_KEY wajib terpisah...` |
| `AUDIT_HMAC_KEY` | wajib terpisah dari `JWT_SECRET` untuk rantai HMAC audit log | `AUDIT_HMAC_KEY wajib di-set...` |
| `DB_SSLMODE` | bukan `disable` / kosong (`require` / `verify-full`) | `DB_SSLMODE=disable tidak diizinkan...` |
| `ALLOWED_ORIGINS` | tanpa `localhost`/`127.0.0.1`/`0.0.0.0`, wajib `https://` | `ALLOWED_ORIGINS memuat alamat lokal...` |

Daftar lengkap nilai (lihat pula `deploy/env.production.example`):

| Variabel | Nilai produksi | Catatan |
|---|---|---|
| `APP_ENV` | `production` | Mengaktifkan pemeriksaan fail-closed |
| `APP_URL` | `https://catavor.com` | Dipakai untuk URL absolut & `STORAGE_PUBLIC_URL` |
| `ALLOWED_ORIGINS` | `https://catavor.com,https://www.catavor.com` | **Jangan** biarkan default `localhost` — server **menolak start** bila masih lokal atau bukan `https://` |
| `JWT_SECRET` | 256-bit (64 hex) acak | Dibangkitkan via `bash deploy/generate-prod-secrets.sh`; **beda** dari lokal |
| `JWT_EXPIRATION_HOURS` | `12` | Perpendek bila perlu |
| `MFA_ENCRYPTION_KEY` | 256-bit (64 hex) terpisah | Wajib beda dari `JWT_SECRET`; simpan salinan di brankas terenkripsi |
| `AUDIT_HMAC_KEY` | 256-bit (64 hex) terpisah | Kunci penandatanganan rantai HMAC `platform_audit_logs` |
| `DB_HOST` / `DB_PORT` | `127.0.0.1` / `5432` | Port PostgreSQL 17 (terkunci ke loopback/UFW) |
| `DB_USER` / `DB_PASSWORD` | `catavor_app` / 64 hex | Gunakan user aplikasi non-superuser, bukan `postgres` |
| `DB_NAME` | `catavor` | |
| `DB_SSLMODE` | `require` (atau `verify-full`) | **Jangan** `disable` di produksi |
| `DB_AUTO_MIGRATE` | `false` | Migrasi via `catavor-admin-cli -migrate` (bagian 3) |
| `SKIP_DB_MIGRATE` | `false` | `catavor-admin-cli -migrate` menerapkan 30 migrasi SQL tertanam (`n49`–`n78`) |
| `REDIS_ADDR` / `REDIS_PASSWORD` | `127.0.0.1:6379` / 64 hex | Wajib aktif & terautentikasi (fail-closed di produksi) |
| `STORAGE_DRIVER` | `s3` (R2/S3) atau `local` | Pada VPS systemd, `/var/lib/catavor/{storage,private_storage}` persisten di host |
| `S3_*` | kredensial bucket | Wajib bila `STORAGE_DRIVER=s3` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | kredensial OAuth | `GOOGLE_REDIRECT_URI` = `https://catavor.com` |
| `TRUSTED_PROXIES` | `127.0.0.1,::1` | CIDR reverse proxy (Caddy/Nginx) |
| `CUSTOM_DOMAIN_TLS_ASK_SECRET` | 256-bit (64 hex) | Rahasia endpoint `/api/internal/caddy/tls-ask` untuk On-Demand TLS |
| `TLS_CERT_FILE` / `TLS_KEY_FILE` | kosong | Biarkan kosong bila TLS diterminasi di Caddy/Nginx |

> **Catatan observabilitas:** Prometheus (`127.0.0.1:9090`) + Alertmanager (`127.0.0.1:9093`) + alert Telegram aktif pada VPS produksi dengan `/metrics` terkunci via `MetricsGuard` (loopback-only / bearer token). `SENTRY_DSN` belum terintegrasi di `config.go`.

### 1.2 Database

- PostgreSQL ≥ 14.
- Backup terverifikasi **sebelum** setiap rilis (`pg_dump -Fc`).
- User aplikasi tidak boleh superuser; cukup `SELECT/INSERT/UPDATE/DELETE` +
  hak tabel yang dimigrasikan.

---

## 2. Rilis

### 2.1 Membuat tag

```bash
git checkout dev
git pull
git tag -a v1.0.0 -m "Rilis 1.0.0"
git push origin v1.0.0
```

Tag memicu `.github/workflows/release.yml`:

1. `verify` — build, vet, `go test -race`, typecheck frontend, build frontend.
   **Bila gagal, image tidak dibangun.**
2. `image` — build multi-stage, push ke GHCR, pindai Trivy (CRITICAL/HIGH
   menggagalkan job), lampirkan SBOM & provenance.

Image: `ghcr.io/sopyana23/catavor:<versi>` dan `:sha-<sha7>`.

### 2.2 Menjalankan container

```bash
docker run -d --name catavor \
  --env-file /etc/catavor/production.env \
  -p 127.0.0.1:8000:8000 \
  -v /srv/catavor/storage:/data/storage \
  --restart unless-stopped \
  --read-only --tmpfs /tmp \
  ghcr.io/sopyana23/catavor:1.0.0
```

- `-p 127.0.0.1:8000` — jangan ekspos langsung; taruh di belakang reverse proxy
  yang menangani TLS.
- `--read-only` — image tidak perlu menulis selain `/data/storage` dan `/tmp`.
- Image berjalan sebagai `nonroot` (uid 65532), tanpa shell.

### 2.3 Verifikasi setelah rilis

```bash
curl -fsS https://catavor.com/healthz
curl -fsS http://127.0.0.1:8000/readyz
curl -fsSI https://catavor.com/ | head -1
sudo journalctl -u catavor.service -n 50 --no-pager
```

Wajib hijau: `/healthz` 200, `/readyz` 200 (DB + Redis OK), halaman SPA 200, log tanpa panic.

---

## 3. Migrasi database (tertanam & ber-checksum)

`DB_AUTO_MIGRATE=false` berarti GORM `AutoMigrate` dan seeder demo **tidak** berjalan saat boot layanan. Seluruh perubahan skema dikelola melalui **30 file migrasi SQL tertanam** (`backend/internal/database/migrations/`, terakhir `20261205_n78_plan_snapshots_fk_indexes_and_composite_indexes.sql`) yang dilacak dan diverifikasi checksum SHA-256 pada tabel `schema_migrations` oleh `catavor-admin-cli -migrate`. Urutan aman:

```bash
# 1. Backup — WAJIB sebelum migrasi
sudo -u postgres pg_dump -Fc catavor | sudo tee /var/backups/catavor/backup-$(date +%Y%m%d-%H%M%S).dump >/dev/null

# 2. Terapkan migrasi tertanam (idempoten, checksum-verified di schema_migrations)
sudo bash -c 'set -a; source /etc/catavor/.env.production; set +a; exec sudo -E -u catavor /opt/catavor/bin/catavor-admin-cli -migrate'

# 3. Verifikasi tabel schema_migrations
sudo -u postgres psql -d catavor -c "SELECT version, applied_at FROM schema_migrations ORDER BY version DESC LIMIT 5;"
```

**Penting:** di PostgreSQL, satu pernyataan gagal membatalkan **seluruh
transaksi** (`25P02`). Jangan menjalankan file migrasi sebagai satu transaksi
raksasa tanpa `ON_ERROR_STOP=1`; perbaiki dulu, lalu ulangi dari awal.

Urutan rilis yang benar: **migrasi dulu (kompatibel mundur) → deploy kode →
hapus kolom lama di rilis berikutnya.** Jangan pernah deploy kode yang membaca
kolom yang belum ada.

---

## 4. Rollback

### 4.1 Rollback aplikasi (tanpa perubahan skema)

```bash
docker stop catavor && docker rm catavor
docker run -d --name catavor \
  --env-file /etc/catavor/production.env \
  -p 127.0.0.1:8000:8000 \
  -v /srv/catavor/storage:/data/storage \
  --restart unless-stopped \
  --read-only --tmpfs /tmp \
  ghcr.io/sopyana23/catavor:<versi-sebelumnya>
curl -fsS https://catavor.id/healthz
```

Gunakan tag versi atau `sha-<sha7>`, **bukan** `latest` — `latest` bergerak
mengikuti rilis sehingga rollback tidak deterministik.

### 4.2 Rollback database

Hanya bila migrasi merusak data:

```bash
docker stop catavor
pg_restore -h $DB_HOST -U $DB_USER -d catavor --clean --if-exists backup-*.dump
docker start catavor
```

`--clean --if-exists` menghapus objek yang ada lebih dulu. **Ini kehilangan
data yang masuk setelah backup** — karena itu backup wajib dilakukan sebelum
migrasi, bukan sesudah.

### 4.3 Kriteria keputusan

| Gejala | Tindakan |
|---|---|
| `/healthz` gagal, log panic | Rollback aplikasi segera |
| Error 5xx masif setelah deploy | Rollback aplikasi |
| Data korup / kolom hilang | Rollback aplikasi **+** restore DB |
| Sekadar lambat | Jangan rollback; ukur dulu |

---

## 5. Kesenjangan yang diketahui

Dinyatakan apa adanya, bukan sebagai "sudah beres":

1. **`SENTRY_DSN` tidak ada di `config.go`.** Observabilitas aktif saat ini memakai structured log `zerolog` + Prometheus (`127.0.0.1:9090`) + Alertmanager (`127.0.0.1:9093`) -> Telegram, belum ada integrasi Sentry/APM.
2. **Tidak ada healthcheck di dalam image Docker.** Image distroless tidak punya shell/curl, jadi `HEALTHCHECK` bergantung pada orchestrator atau systemd probe ke `/healthz` & `/readyz`.
3. **`STORAGE_DRIVER=local` pada container stateless.** Untuk deployment container gunakan `s3`/R2 atau mount volume permanen (pada VPS systemd produksi saat ini, host path `/var/lib/catavor/` persisten).
4. **Uji beban jangka panjang & pentest eksternal.** Soak test campuran `300` detik (`79.841` request, `0` 5xx, `0` kebocoran goroutine/koneksi DB) dan Playwright cross-browser Chromium + Firefox (`18/18`) sudah terverifikasi (`tests/soak/run-soak-test.mjs` menyediakan `npm run test:soak:4h`), sedangkan soak `4–12` jam penuh di staging dan third-party pentest masih di backlog operasional.
5. **Pelacakan versi migrasi sudah aktif.** Seluruh 30 migrasi SQL tertanam (`n49`–`n78`) kini dilacak dengan checksum SHA-256 pada tabel `schema_migrations` melalui `catavor-admin-cli -migrate`.
