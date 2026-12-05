# Deployment & Hardening — Catavor / DFauna

Checklist untuk menjalankan sistem ini di production. Diselaraskan dengan kode
aktual pasca Sprint P0–P3 (`2026-12-05`, 30 migrasi SQL tertanam `n49`–`n78`,
cookie-first auth + MFA + loopback Prometheus/Alertmanager).

---

## 1. Yang sudah ditegakkan kode (fail closed)

Server **menolak start** bila salah satu terlanggar — bukan sekadar warning:

| Guard | Perilaku | Lokasi |
|---|---|---|
| `JWT_SECRET` kosong, < 32 karakter, atau masih memakai nilai default lama yang sudah bocor | `log.Fatal` di SEMUA environment (fail closed) | `config/config.go` |
| `MFA_ENCRYPTION_KEY` kosong atau sama dengan `JWT_SECRET` (`REQUIRE_SEPARATE_MFA_KEY=true`) | `log.Fatal` di production/staging | `config/config.go` |
| `AUDIT_HMAC_KEY` kosong atau sama dengan `JWT_SECRET` | `log.Fatal` di production/staging | `config/config.go` |
| `DB_SSLMODE=disable` di production/staging | `log.Fatal` | `config/config.go` |
| Redis tidak tersedia di production | fail closed (token blacklist, SSE ticket, & rate limit butuh Redis) | `database/redis.go` |
| `JWT_EXPIRATION_HOURS > 24` di production/staging | `log.Fatal` (disarankan 12) | `config/config.go` |
| `ALLOWED_ORIGINS` wildcard saat credentials aktif | ditolak | `middleware/security.go` |
| `/metrics` diakses dari non-loopback tanpa `METRICS_BEARER_TOKEN` | HTTP `403` / `401` (`MetricsGuard`) | `middleware/security.go` |

Verifikasi manual:

```bash
# harus GAGAL start
APP_ENV=production JWT_SECRET="$(openssl rand -hex 32)" \
  DB_SSLMODE=require ./catavor-server.exe
```

---

## 2. Variabel environment minimum untuk production

```dotenv
APP_ENV=production
APP_URL=https://app.example.com
PORT=8000

# Wajib: acak, minimal 32 karakter
JWT_SECRET=<openssl rand -hex 32>
JWT_EXPIRATION_HOURS=12

# Database — TLS wajib
DB_HOST=<host>
DB_PORT=5432
DB_NAME=catavor
DB_USER=<user>
DB_PASSWORD=<password>
DB_SSLMODE=require        # atau verify-full bila CA tersedia

# Redis — wajib di production
REDIS_ADDR=<host>:6379
REDIS_PASSWORD=<password>

# CORS — origin eksplisit, BUKAN wildcard
ALLOWED_ORIGINS=https://app.example.com

# Opsional: TLS langsung dari proses (bila tanpa reverse proxy)
# TLS_CERT_FILE=/etc/ssl/certs/fullchain.pem
# TLS_KEY_FILE=/etc/ssl/private/privkey.pem
```

Generate secret:

```bash
openssl rand -hex 32
```

---

## 3. Health probe — sudah tersedia

| Endpoint | Arti | Dipakai untuk |
|---|---|---|
| `GET /healthz` | proses hidup (tidak menyentuh DB) | liveness probe — jangan restart karena DB sekarat |
| `GET /readyz` | DB benar-benar bisa di-ping | readiness probe — hentikan trafik bila 503 |

Keduanya tanpa auth dan tanpa detail internal (tidak membocorkan versi/DSN).

```bash
curl -f http://localhost:8000/healthz   # {"status":"ok","uptime":"11s"}
curl -f http://localhost:8000/readyz    # {"status":"ready"} atau 503
```

Contoh konfigurasi orchestrator:

```yaml
livenessProbe:
  httpGet: { path: /healthz, port: 8000 }
  initialDelaySeconds: 10
  periodSeconds: 30
readinessProbe:
  httpGet: { path: /readyz, port: 8000 }
  initialDelaySeconds: 5
  periodSeconds: 10
```

---

## 4. TLS

Dua pilihan, keduanya didukung:

**A. Reverse proxy (disarankan)** — nginx/Caddy/ALB menerminasi TLS, upstream HTTP
ke `127.0.0.1:8000`. Biarkan `TLS_CERT_FILE` kosong.

**B. TLS langsung dari proses** — isi `TLS_CERT_FILE` dan `TLS_KEY_FILE`, server
otomatis memakai `ListenTLS`. Log start akan menampilkan `tls=true` dan skema
`https://`.

Header `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
sudah dikirim (`middleware/security.go:60`). **Jangan aktifkan preload** sebelum
yakin seluruh subdomain selalu HTTPS — preload sulit dibatalkan.

---

## 5. Backup database

`scripts/backup-db.sh` — format custom `pg_dump`, terkompresi, dengan verifikasi
dan rotasi retensi.

```bash
BACKUP_DIR=/var/backups/catavor BACKUP_RETAIN=14 ./scripts/backup-db.sh
```

Perilaku yang sudah diuji:

| Skenario | Hasil |
|---|---|
| Backup normal | 345K, `pg_restore --list` membaca 431 TOC entries |
| Database tidak ada | exit 1, **nol file** ditinggalkan (tidak ada backup palsu) |
| Rotasi, 5 file, retain 2 | 3 file terlama dihapus, 2 tersisa |
| Dump < 1 KB | dianggap rusak, exit 1 |

Jadwalkan harian (cron):

```cron
0 2 * * * cd /srv/catavor && BACKUP_DIR=/var/backups/catavor ./scripts/backup-db.sh >> /var/log/catavor-backup.log 2>&1
```

**Yang belum ada (perlu keputusan operasional):**
- Backup off-site (S3/rsync ke host lain). Backup di mesin yang sama tidak
  menolong bila disknya mati.
- Uji restore berkala. Backup yang tidak pernah di-restore belum terbukti.
- Enkripsi backup at-rest (usia `age` atau `gpg`).

---

## 6. WAF / rate limiting

**Sudah ada di aplikasi:**

| Limiter | Batas | Cakupan |
|---|---|---|
| `GlobalAPIRateLimiter` | 300 req/menit per IP | seluruh grup `/api` |
| `AuthRateLimiter` | 20 req/menit per IP+path | login/register |
| `PublicSubmissionRateLimiter` | 15 req/menit per IP | komentar, laporan, telemetri |

**Belum ada:** WAF layer 7 (deteksi payload/SQLi/XSS signature, geo-blocking,
bot management). Itu di luar aplikasi — pilih salah satu:

- Cloudflare / AWS WAF / GCP Cloud Armor di depan origin, atau
- ModSecurity + OWASP CRS pada nginx

Tanpa itu, aplikasi tetap terlindungi dari abuse volume, tapi tidak dari
serangan bertarget dengan volume rendah.

---

## 7. Status operasional produksi (`catavor.com`) & backlog tersisa

1. **Autentikasi cookie-first aktif penuh (tanpa kebocoran JWT di body):** login, rotasi sesi pasca hapus toko (`DeleteStore`), dan ketiga SPA memakai cookie `HttpOnly` + CSRF double-submit (`X-CSRF-Token`); `DeleteStore` hanya mengembalikan `{ "authenticated": true, "session_rotated": true }` tanpa field `new_token`.
2. **Rotasi `JWT_SECRET`, `MFA_ENCRYPTION_KEY`, & `AUDIT_HMAC_KEY`:** ketiganya terpisah secara kriptografis (`deploy/generate-prod-secrets.sh` & `deploy/preflight-check.sh`). Rotasi `JWT_SECRET` memaksa logout semua sesi aktif; rencanakan pada jendela pemeliharaan.
3. **PostgreSQL 17 PITR & Offsite R2 Restore Drill aktif (`RPO < 5m`, `RTO ~4s`):** `archive_mode=on`, `archive_timeout=240s`, `summarize_wal=on` (`deploy/setup-vps-pitr.sh`), WAL spool terisolasi (`/var/lib/postgresql/17/wal_spool`) dienkripsi GPG AES-256 dan dikirim setiap `60s` ke bucket Cloudflare R2 terisolasi (`catavor-backups`) oleh `catavor-wal-shipper.timer`, dipadukan dengan daily physical `pg_basebackup` (`catavor-pitr-basebackup.timer`, retensi 14 hari) dan *restore drill* otomatis mingguan langsung dari R2 (`catavor-pitr-drill.timer` / `deploy/run-pitr-restore-drill.sh`).
4. **Monitoring & alerting aktif di VPS:** Prometheus (`127.0.0.1:9090`), Alertmanager (`127.0.0.1:9093`), `node_exporter` (+ textfile collector `catavor_pitr.prom`), `11` alert rules (termasuk `CatavorPITRWalShipFailure` & `CatavorPITRBasebackupStale`), serta jalur notifikasi Telegram telah berjalan di loopback tanpa eksposur publik.
5. **WAF & firewall edge:** Cloudflare Proxy + SSL `Full (Strict)` + UFW host lockdown aktif di depan origin `catavor.com`.
6. **Cross-browser & endurance soak:** Playwright **Chromium + Firefox** (`18/18` lintas 6 viewport / 3 SPA) kini menjadi gate permanen di CI (`tests/playwright.firefox.config.ts`), dan soak test campuran `300` detik (`79.841` request, `0` 5xx, `0` kebocoran goroutine/DB) telah diverifikasi via `tests/soak/run-soak-test.mjs` (`npm run test:soak:4h` siap untuk sesi tanpa pengawasan 4 jam).
7. **Backlog operasional yang tersisa:** uji soak jangka panjang `4–12` jam penuh di staging, integrasi APM eksternal (opsional), dan third-party penetration test independen.
