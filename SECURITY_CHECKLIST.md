# Panduan & Checklist Standar Keamanan Sistem (Security Blueprint & Checklist)
### Proyek: Catavor (DFauna Multi-Channel SaaS Platform)

> **Terakhir direkonsiliasi:** `2026-12-05` (diselaraskan dengan Sprint P0–P3, MFA, Cookie/CSRF Auth tanpa kebocoran `new_token`, pemisahan `AUDIT_HMAC_KEY`, `30` migrasi SQL `n49`–`n78`, Tri-Frontend, CI/CD, loopback Prometheus/Alertmanager, dan status VPS produksi `catavor.com`).
> **Ledger Terkait:** [`security-audit/STATUS-AKHIR.md`](file:///c:/MyProject/DFauna/security-audit/STATUS-AKHIR.md) (historis Putaran 1), [`docs/audit/PLATFORM_AUDIT_REGISTRY.md`](file:///c:/MyProject/DFauna/docs/audit/PLATFORM_AUDIT_REGISTRY.md), dan [`deploy/GO_LIVE_RUNBOOK.md`](file:///c:/MyProject/DFauna/deploy/GO_LIVE_RUNBOOK.md).

---

## DAFTAR ISI
1. [Ringkasan Eksekutif](#1-ringkasan-eksekutif)
2. [Fase 1: Checklist Keamanan Tingkat Aplikasi & Kode (Sudah Diterapkan)](#2-fase-1-checklist-keamanan-tingkat-aplikasi--kode-sudah-diterapkan)
3. [Fase 2: Checklist Infrastruktur Produksi & DevSecOps (Artefak vs Eksekusi Live)](#3-fase-2-checklist-infrastruktur-produksi--devsecops-artefak-vs-eksekusi-live)
4. [Tabel Matriks Kesiapan Keamanan](#4-tabel-matriks-kesiapan-keamanan)
5. [Metodologi Pelengkap Audit Mendalam](#5-metodologi-pelengkap-audit-mendalam)

---

## 1. Ringkasan Eksekutif

Keamanan sistem Catavor menerapkan prinsip **Defense-in-Depth**: pengerasan di level kode aplikasi (`Fase 1`) digabungkan dengan isolasi infrastruktur target saat deploy (`Fase 2`).

---

## 2. Fase 1: Checklist Keamanan Tingkat Aplikasi & Kode (Sudah Diterapkan)

*Seluruh kontrol aplikasi di bawah ini telah diimplementasikan dan terverifikasi pada audit internal (`PLATFORM_AUDIT_REGISTRY.md`: 25/25 modul `AUDITED & VERIFIED`; `findings.json`: 73/73 tertutup).*

### 2.1 Validasi & Sanitasi Seluruh Isian Form (Input Defense)
Terpusat di [`backend/internal/security/sanitizer.go`](file:///c:/MyProject/DFauna/backend/internal/security/sanitizer.go):
- [x] **Sanitasi Teks Polos (`SanitizePlainText`)**: membersihkan tag HTML, null-bytes/karakter kontrol, dan membatasi panjang string.
- [x] **Sanitasi Rich Text / Markdown (`SanitizeRichText`)**: memakai allowlist parser `bluemonday` / `x/net/html` alih-alih regex blacklist; memblokir `<script>`, `<iframe>`, event handler inline, dll.
- [x] **Validasi Protokol URL (`SanitizeURL`, `SanitizeVideoURL`)**: hanya mengizinkan `https://`, `http://`, `mailto:`, `tel:`, dan memblokir `javascript:`, `data:`, `vbscript:`, `file:`.
- [x] **Validasi Nomor Telepon & Numerik (`SanitizePhone`, `security.Money`)**: penyimpanan moneter memakai tipe presisi non-float (`security.Money`), batas harga/koordinat, dan integer terkecil/desimal presisi.

### 2.2 Keamanan Render & Tri-Frontend React (`Desktop`, `Tablet`, `Mobile`, `Shared`) (Anti-XSS)
- [x] **Eliminasi `dangerouslySetInnerHTML`**: markdown/rich text dirender lewat komponen React JSX aman lintas ketiga SPA (`frontend/desktop`, `frontend/tablet`, `frontend/mobile`) serta `frontend/shared`.
- [x] **Sanitasi Tautan Eksternal (`safeHref` / `checkUrlSecurity`)**: tautan berbahaya dinetralisir, dilengkapi `rel="noopener noreferrer"` dan modal peringatan tautan eksternal (`SafeDomains`).

### 2.3 Keamanan Database & Parameterized Query (Anti-SQLi)
- [x] **Parameterized Query via GORM**: tidak ada konkatenasi input pengguna ke klausa SQL; sorting menggunakan whitelist eksplisit, dan seluruh kueri `LIKE`/`ILIKE` memakai `security.EscapeLikePattern` dengan klausa eksplisit `ESCAPE '\'`.
- [x] **Checksum-Verified Embedded Migrations**: `30` migrasi SQL tertanam (`n49`–`n78`, terakhir `20261205_n78_plan_snapshots_fk_indexes_and_composite_indexes.sql`) di [`backend/internal/database/migrations/`](file:///c:/MyProject/DFauna/backend/internal/database/migrations) dan diverifikasi checksum SHA-256 via `schema_migrations`.
- [x] **Integritas Transaksi & UTC**: snapshot paket langganan di `subscription_orders`, koneksi PostgreSQL `TimeZone=UTC`, indeks FK + komposit 2-kolom aktif, dan pembatasan kardinalitas telemetri publik (`campaign` <= 50/toko/hari).

### 2.4 Keamanan Unggah Berkas & Isolasi Storage
- [x] **Magic-Byte Inspection (`http.DetectContentType`) & Re-encoding Gambar**: mencegah MIME spoofing serta menghapus metadata EXIF/GPS saat re-encode gambar.
- [x] **Isolasi Namespace Privat (`storage.PrivateKeyPrefix`)**: berkas sensitif (bukti transfer, lampiran tiket bantuan, bukti bayar iklan) disimpan di prefix `private/` terpisah dari route publik `/storage` dan hanya disajikan setelah cek otorisasi handler.
- [x] **Batas Ukuran & Penamaan Acak UUID**: mencegah path traversal serta pembengkakan payload (upload limit + Fiber `BodyLimit` 12 MB).

### 2.5 Keamanan Autentikasi, MFA, Sesi & Otorisasi
- [x] **Bcrypt Cost 12 & Constant-Time Compare**: hashing password (8–72 byte) serta `subtle.ConstantTimeCompare`.
- [x] **HttpOnly Cookie JWT + CSRF + SSE Single-Use Ticket**: token autentikasi browser tidak disimpan di `localStorage` ataupun URL query SSE (M1), memakai HS256 algorithm pinning + claim validation (`iss`/`aud`) + expiry default **12 jam** (`JWT_EXPIRATION_HOURS=12`).
- [x] **Revokasi & Sesi Terkontrol**: dukungan `TokenVersion`, blacklist JWT di Redis (`BlacklistToken`, *fail-closed* di production), manajemen Connected Devices, dan penghapusan sesi otomatis saat demote/revoke RBAC.
- [x] **MFA TOTP & Durable Lockout**: enkripsi secret TOTP terpisah (`MFA_ENCRYPTION_KEY`), 10 backup codes, mandatory MFA untuk akun staf di staging/production, dan pencatatan kegagalan/lockout persisten di PostgreSQL (`internal/mfa`).
- [x] **Tenant Isolation & RBAC Fail-Closed**: validasi kepemilikan `StoreOwnerRequired`, whitelist role (`models.PlatformStaffRoles` + DB `PlatformRole`), dan isolasi guard superadmin berlapis (`requireRBACSuperadmin`).

### 2.6 Middleware Edge HTTP, Rate Limiting, & Integrasi
- [x] **HTTP Security Headers & CSP Terkalibrasi**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, HSTS saat TLS/HTTPS (`c.Secure()`), dan CSP hash SHA-256 yang dihitung dari bundle SPA aktual ([`backend/internal/middleware/csp.go`](file:///c:/MyProject/DFauna/backend/internal/middleware/csp.go) & [`security.go`](file:///c:/MyProject/DFauna/backend/internal/middleware/security.go)). Catatan: `style-src 'unsafe-inline'` masih dipertahankan untuk inline style React.
- [x] **CORS & CSRF Ketat**: wildcard origin dengan credentials ditolak di lingkungan non-local.
- [x] **Webhook, SSRF, & Concurrency**: verifikasi HMAC-SHA256 fail-closed untuk webhook Aulaa & link klik iklan, proteksi SSRF URL eksternal (`ValidateAulaaBaseURL`), serta row locking `SELECT FOR UPDATE` pada verifikasi pembayaran.
- [x] **Rate Limiting & Fail-Closed Production Config**: limiter terdistribusi berbasis Redis (`GetRateLimiterStorage`), dan `config.LoadConfig()` menolak start bila `APP_ENV=production|staging` memiliki `DB_SSLMODE=disable`, `JWT_SECRET` lemah, atau Redis mati.

---

## 3. Fase 2: Checklist Infrastruktur Produksi & DevSecOps (Artefak vs Eksekusi Live)

*Membedakan **skrip/manifest yang sudah tersedia di repositori** dari **eksekusi nyata pada VPS produksi `catavor.com`**.*

### 3.1 Jaringan, WAF, & Reverse Proxy
- [x] **Artefak Repo Tersedia**: template proxy & firewall di [`deploy/Caddyfile`](file:///c:/MyProject/DFauna/deploy/Caddyfile), [`deploy/Caddyfile.docker`](file:///c:/MyProject/DFauna/deploy/Caddyfile.docker), [`deploy/nginx.conf`](file:///c:/MyProject/DFauna/deploy/nginx.conf), [`deploy/setup-ufw-cloudflare.sh`](file:///c:/MyProject/DFauna/deploy/setup-ufw-cloudflare.sh), [`deploy/cloudflare-waf-rules.md`](file:///c:/MyProject/DFauna/deploy/cloudflare-waf-rules.md), serta unit timer pembaru IP Cloudflare.
- [x] **Eksekusi VPS Produksi (`catavor.com`)**: Cloudflare Proxy + SSL/TLS `Full (Strict)` + Caddy reverse proxy + penguncian UFW (port `8000`, `5432`, `6379`, `9090`, `9093` tertutup dari publik, hanya loopback) telah aktif dan diverifikasi.

### 3.2 SSL/TLS & HSTS Nyata
- [x] **Artefak Repo Tersedia**: dukungan `TLS_CERT_FILE`/`TLS_KEY_FILE` langsung atau terminasi TLS via Nginx/Caddy (`On-Demand TLS` dengan `CUSTOM_DOMAIN_TLS_ASK_SECRET` untuk custom domain).
- [x] **Eksekusi VPS Produksi (`catavor.com`)**: HTTPS end-to-end aktif pada `https://catavor.com` beserta header `Strict-Transport-Security`.

### 3.3 Pengerasan Host / Container Produksi
- [x] **Artefak Repo Tersedia**: [`Dockerfile`](file:///c:/MyProject/DFauna/Dockerfile) multi-stage berjalan di Distroless nonroot (`uid 65532`), serta unit systemd di [`deploy/catavor.service`](file:///c:/MyProject/DFauna/deploy/catavor.service).
- [x] **Eksekusi VPS Produksi (`catavor.com`)**: layanan berjalan sebagai user non-root `catavor` via systemd dengan `/etc/catavor/.env.production` berizin ketat (`root`-owned `0600`) dan SSH key-only.

### 3.4 Database Hardening & Backup / Restore
- [x] **Artefak Repo Tersedia**: [`deploy/backup-and-cutover.sh`](file:///c:/MyProject/DFauna/deploy/backup-and-cutover.sh), [`deploy/setup-vps-pitr.sh`](file:///c:/MyProject/DFauna/deploy/setup-vps-pitr.sh), [`deploy/run-pitr-restore-drill.sh`](file:///c:/MyProject/DFauna/deploy/run-pitr-restore-drill.sh), [`deploy/pitr/`](file:///c:/MyProject/DFauna/deploy/pitr), [`scripts/backup-db.sh`](file:///c:/MyProject/DFauna/scripts/backup-db.sh), dan [`deploy/GO_LIVE_RUNBOOK.md`](file:///c:/MyProject/DFauna/deploy/GO_LIVE_RUNBOOK.md).
- [x] **Eksekusi VPS Produksi (`catavor.com`) — PG17 PITR & Offsite R2 Drill Aktif**: PostgreSQL 17 `archive_mode=on`, `archive_timeout=240s`, `summarize_wal=on` dengan WAL spool terisolasi (`/var/lib/postgresql/17/wal_spool`, tanpa eksposur kredensial R2/GPG ke user `postgres`), shipper terenkripsi GPG AES-256 setiap `60s` (`catavor-wal-shipper.timer`, **RPO < 5 menit**), daily physical `pg_basebackup` terenkripsi ke bucket Cloudflare R2 terisolasi (`catavor-backups`, retensi 14 hari), `pg_dump -Fc` terenkripsi tiap 6 jam, serta uji *restore drill* PITR langsung dari Cloudflare R2 mingguan (`catavor-pitr-drill.timer` — terverifikasi live `OFFSITE_R2_PITR_DRILL=PASSED`, `BEFORE_TARGET_ROWS=1`, `AFTER_TARGET_ROWS=0`, `TOTAL_PITR_RTO_MS=4060`, `61/61` tabel & `30/30` migrasi).

### 3.5 Manajemen Rahasia & Konfigurasi
- [x] **Artefak Repo Tersedia**: [`deploy/generate-prod-secrets.sh`](file:///c:/MyProject/DFauna/deploy/generate-prod-secrets.sh), [`.ps1`](file:///c:/MyProject/DFauna/deploy/generate-prod-secrets.ps1), [`deploy/preflight-check.sh`](file:///c:/MyProject/DFauna/deploy/preflight-check.sh), serta guard `REQUIRE_SEPARATE_MFA_KEY` dan `AUDIT_HMAC_KEY`.
- [x] **Eksekusi VPS Produksi (`catavor.com`)**: kunci 256-bit terpisah (`JWT_SECRET`, `MFA_ENCRYPTION_KEY`, `AUDIT_HMAC_KEY`, `CUSTOM_DOMAIN_TLS_ASK_SECRET`, `DB_PASSWORD`, `REDIS_PASSWORD`) aktif di `/etc/catavor/.env.production`.

### 3.6 Monitoring, Error Tracking & Alerting
- [x] **Kontrol Aplikasi & Stack VPS Aktif**: structured logging `zerolog`, endpoint [`/readyz`](file:///c:/MyProject/DFauna/backend/internal/handlers/health_handler.go) (DB + Redis) & `/healthz`, audit log berantai HMAC, serta loopback Prometheus (`127.0.0.1:9090`) + Alertmanager (`127.0.0.1:9093`) + `node_exporter` (termasuk textfile collector metrik PITR `catavor_pitr.prom`, 3/3 targets UP, `11` alert rules termasuk `CatavorPITRWalShipFailure` & `CatavorPITRBasebackupStale`, notifikasi Telegram aktif) dengan `/metrics` terkunci `MetricsGuard`.
- [ ] **Backlog APM / Error Tracking**: integrasi APM/error tracking eksternal (mis. Sentry) belum ditambahkan.

### 3.7 Pipeline CI/CD, Dependensi & Pengujian Beban
- [x] **Pipeline CI/CD Aktif di Repo**: [`ci.yml`](file:///c:/MyProject/DFauna/.github/workflows/ci.yml), [`release.yml`](file:///c:/MyProject/DFauna/.github/workflows/release.yml), [`security-audit.yml`](file:///c:/MyProject/DFauna/.github/workflows/security-audit.yml) (`gitleaks`, `govulncheck`, `npm audit --omit=dev --audit-level=high`, `go build`, `go vet`, `go test -race` + PG17, tri-build frontend, validasi skrip `deploy/*.sh`, unit test soak harness, serta Playwright E2E lintas **Chromium + Firefox**).
- [x] **Cross-Browser Firefox & 5-Menit Sustained Soak Test Terverifikasi**: Playwright Firefox 157.0 (`18/18` lulus di 6 viewport / 3 SPA, `0px` overflow, `<html lang="id">`, Smart Back OK, terpasang di CI) serta soak test campuran `300s` (`79.841` request pada `concurrency=24`, `266,1` RPS, `0` 5xx, `0` DB wait, `0` kebocoran goroutine `37 -> 61 -> 37`, heap stabil `13,5–19,9 MB`; harness `npm run test:soak:4h` tersedia di `tests/soak/`).
- [ ] **Pengujian Eksternal & Multi-Jam**: belum ada *third-party penetration test* independen serta uji soak tanpa henti `4–12` jam penuh di staging.

---

## 4. Tabel Matriks Kesiapan Keamanan

| Lapisan Keamanan | Kontrol Utama | Status Repo / Kode | Status Produksi Live (`catavor.com`) |
|---|---|---|---|
| **Input & XSS** | Sanitasi AST `bluemonday` + React JSX render (3 SPA) + `noopener noreferrer` | **Selesai** | **Aktif** |
| **Database & SQLi** | Parameterized GORM + `EscapeLikePattern` `ESCAPE '\'` + `30` migrasi SQL ber-checksum (`n49`–`n78`) | **Selesai** | **Aktif (`n78` terpasang)** |
| **Upload & Privat Storage** | Magic-byte, EXIF strip, isolasi `private/`, symlink guard, S3 prefix guard | **Selesai** | **Aktif** |
| **Auth, Session & MFA** | Cookie HttpOnly + CSRF + TOTP MFA + durable lockout + tanpa `new_token` di body | **Selesai** | **Aktif** |
| **Edge Headers & Rate Limit** | CSP SHA-256 hash, CORS ketat, Redis rate limiter, `MetricsGuard`, HSTS | **Selesai** | **Aktif (Cloudflare + Caddy + UFW)** |
| **Tenant & RBAC** | Fail-closed RBAC matrix + `StoreOwnerRequired` + anti-IDOR + scoped destroy | **Selesai** | **Aktif** |
| **Payment & SSRF** | HMAC webhook Aulaa, SSRF guard, `SELECT FOR UPDATE`, `security.Money`, plan snapshot | **Selesai** | **Aktif** |
| **CI Security Gates** | `gitleaks`, `govulncheck`, `npm audit`, `go test -race` + PG17, Playwright Chromium + Firefox | **Selesai** | **Aktif di GitHub Actions** |
| **Infra VPS / WAF / Backup** | Systemd non-root, Caddy, Cloudflare WAF, UFW, PG17 PITR (`archive_mode=on` -> R2, RPO <5m) + weekly restore drill | **Selesai** | **Aktif (RTO drill 4.06s dari R2)** |
| **Observability & Pentest** | `zerolog`, `/readyz`, HMAC audit trail, Prometheus (11 rules) + Alertmanager + Telegram, 5m soak verified | **Selesai** | **Monitoring aktif (soak 4–12h staging & pentest eksternal masih backlog)** |

---

## 5. Metodologi Pelengkap Audit Mendalam

1. **Lapis 1 (Preventive Baseline)**: checklist pada dokumen ini serta aturan `.agents/rules/`.
2. **Lapis 2 (Invariant & Trust-Boundary Audit)**: metodologi [`security-audit-cloudflare`](file:///c:/MyProject/DFauna/.agents/skills/security-audit-cloudflare/SKILL.md), catatan riwayat pada [`security-audit/audit-putaran-7-2026-11-08.md`](file:///c:/MyProject/DFauna/security-audit/audit-putaran-7-2026-11-08.md), serta registry modul terkini pada [`docs/audit/PLATFORM_AUDIT_REGISTRY.md`](file:///c:/MyProject/DFauna/docs/audit/PLATFORM_AUDIT_REGISTRY.md).
