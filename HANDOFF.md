# Catavor (DFauna) — Developer & AI Engineering Handoff

> **Terakhir direkonsiliasi:** `2026-11-30` (menggantikan catatan usang `2026-09-13`)
> **Single Source of Truth Audit Modul:** [`docs/audit/PLATFORM_AUDIT_REGISTRY.md`](file:///c:/MyProject/DFauna/docs/audit/PLATFORM_AUDIT_REGISTRY.md)
> **Panduan Go-Live Produksi:** [`deploy/GO_LIVE_RUNBOOK.md`](file:///c:/MyProject/DFauna/deploy/GO_LIVE_RUNBOOK.md)

---

## 1. Ringkasan Platform

**Catavor** (`DFauna`) adalah platform katalog digital dan commerce multi-tenant terpadu (7 tipe katalog: `physical`, `food`, `digital`, `service`, `plant`, `fauna`, `property`). Sistem memiliki tiga permukaan pengguna utama:
1. **Pengunjung Publik**: beranda discovery, etalase terotasi, pencarian global, profil toko (`/u/:slug` atau custom domain), detail produk, pelaporan toko/produk, persetujuan kebijakan hukum, dan tautan WhatsApp (Direct / Rekber).
2. **Merchant / Owner Toko**: manajemen multi-toko, CRUD produk 7 tipe katalog, galeri media & dokumen, analitik toko, paket langganan & kupon, iklan bersponsor (opsional via feature flag), connected devices/sesi aktif, keamanan akun & MFA, serta tiket bantuan (Helpdesk).
3. **Staf Platform & Superadmin**: konsol admin berbasis **RBAC dinamis** + **wajib MFA TOTP** untuk manajemen pengguna/staf, moderasi kepatuhan & dormancy, verifikasi order keuangan & kupon, broadcast notifikasi SSE, bantuan tiket SLA, monetisasi AdSense/GA4, safe domains, audit log berantai HMAC, dan B2B market intelligence.

---

## 2. Tech Stack Aktual

| Layer | Teknologi Aktual | Lokasi & Keterangan |
|---|---|---|
| **Backend** | **Go `1.26.11`** (`backend/go.mod`), Fiber `v2.52.15`, GORM `v1.25.12`, `zerolog` | REST API, auth/MFA, RBAC, SSE hub, background workers, static SPA serving. |
| **Database** | **PostgreSQL 17** (`pgx`/`gorm.io/driver/postgres`) | Skema dikelola melalui **20 migrasi SQL tertanam** (`backend/internal/database/migrations/*.sql`) + checksum table `schema_migrations`. SQLite `:memory:` hanya dipakai pada test harness unit. |
| **Cache & Security State** | **Redis 7** (`github.com/redis/go-redis/v9`) | Blacklist JWT, lockout login/MFA, single-use SSE ticket, pub/sub invalidasi cache RBAC/notifikasi. Wajib aktif dan persisten di staging/production (*fail-closed*). |
| **Object Storage** | **Cloudflare R2 / S3** (`minio-go/v7`) + Local Storage (`public/storage`, privat di `storage/private`) | Aset privat (bukti bayar, lampiran tiket) diisolasi di prefix `private/` dan tidak dilayani lewat route statis publik. |
| **Frontend Desktop** | React `19.2.7`, TypeScript `~6.0.2`, Vite `^8.1.1`, Node `>=22.13.0` (`.nvmrc`: `22.23.5`) | [`frontend/desktop`](file:///c:/MyProject/DFauna/frontend/desktop) -> build ke `public/desktop` ($\ge 1024\text{px}$). |
| **Frontend Tablet** | React `19.2.7`, TypeScript `~6.0.2`, Vite `^8.1.1` | [`frontend/tablet`](file:///c:/MyProject/DFauna/frontend/tablet) -> build ke `public/tablet` ($768\text{px} - 1023\text{px}$). |
| **Frontend Mobile** | React `19.2.7`, TypeScript `~6.0.2`, Vite `^8.1.1` | [`frontend/mobile`](file:///c:/MyProject/DFauna/frontend/mobile) -> build ke `public/mobile` ($< 768\text{px}$). **Catatan:** patuhi aturan *Mobile Codebase Freeze* di `AGENTS.md` kecuali diminta eksplisit. |
| **Shared UI/Utils** | TypeScript shared modules | [`frontend/shared`](file:///c:/MyProject/DFauna/frontend/shared) — modul lintas form-factor (mis. showcase & utilitas bersama). |

---

## 3. Keamanan Kredensial & Provisioning Admin

- **Jangan gunakan atau menyimpan kredensial demo statis.** Sejak perbaikan keamanan **N-25**, instalasi awal database kosong menghasilkan password acak CSPRNG (hanya dicetak ke log pada mode `local`/`development`; diredaksi di staging/production).
- Untuk bootstrap skema, audit pra-cutover, dan pembuatan akun Superadmin di lingkungan staging/produksi, gunakan binary [`backend/cmd/admin-cli`](file:///c:/MyProject/DFauna/backend/cmd/admin-cli) melalui flag `-password-stdin` sesuai [`deploy/GO_LIVE_RUNBOOK.md`](file:///c:/MyProject/DFauna/deploy/GO_LIVE_RUNBOOK.md).
- Autentikasi browser memakai **HttpOnly Cookie JWT** (default expiry **12 jam** via `JWT_EXPIRATION_HOURS`), proteksi **CSRF**, serta **single-use SSE ticket**.

---

## 4. Peta Direktori Kunci

```text
DFauna/
├── AGENTS.md                        # Aturan engineering wajib (Tri-Frontend parity, Mobile freeze, dll.)
├── SECURITY_CHECKLIST.md            # Baseline keamanan aplikasi & status kontrol produksi
├── Dockerfile                       # Build multi-stage Tri-Frontend + Distroless nonroot server & admin-cli
├── build-all.ps1                    # Script build Desktop, Tablet, & Mobile secara berurutan
├── backend/
│   ├── cmd/
│   │   ├── server/main.go           # Entry point server Go & registrasi seluruh route API/SPA
│   │   └── admin-cli/               # CLI operasional (-bootstrap-schema, -migrate, -check-go-live, buat superadmin)
│   └── internal/
│       ├── config/                  # Validasi env & guard fail-closed production
│       ├── database/                # InitDB, Redis state/pubsub, migrator + 20 SQL migrations tertanam
│       ├── handlers/                # HTTP handlers (auth, mfa, store, product, subscription, ad, rbac, support, dll.)
│       ├── mfa/                     # Enkripsi TOTP, backup codes, & stateful PG challenge/lockout
│       ├── middleware/              # Auth/JWT/Cookie/CSRF, CSP SHA-256 hash, CORS, Rate Limiter, RBAC
│       ├── models/                  # Model GORM, Money/schema helpers, DTO aman (PublicStoreView, dll.)
│       ├── security/                # Sanitasi AST/URL/phone, Money, SSRF/Aulaa guards, cipher helpers
│       ├── services/                # Layanan domain (dormancy, item_retention, email_queue, telemetry, rbac, dll.)
│       └── storage/                 # StorageService (Local & S3/R2) beserta isolasi prefix private/
├── frontend/
│   ├── desktop/                     # SPA Desktop Native (>=1024px)
│   ├── tablet/                      # SPA Tablet Native (768px-1023px)
│   ├── mobile/                      # SPA Mobile Native (<768px) — tunduk pada Mobile Codebase Freeze
│   └── shared/                      # Utilitas/komponen bersama
├── deploy/                          # Runbook Go-Live, docker-compose.prod.yml, Caddyfile, nginx.conf, skrip cutover/UFW
├── docs/audit/                      # PLATFORM_AUDIT_REGISTRY.md (25/25 modul AUDITED & VERIFIED)
├── security-audit/                  # Catatan & ledger audit keamanan (findings.json, production-readiness.md)
└── tests/                           # Suite E2E Playwright (tests/e2e/)
```

---

## 5. Cara Menjalankan & Memverifikasi Lokal

### Menjalankan Backend (Port 8000)
```powershell
cd c:\MyProject\DFauna\backend
go run ./cmd/server
# Endpoint kesehatan: http://localhost:8000/readyz dan http://localhost:8000/healthz
```

### Build Tri-Frontend (`public/{desktop,tablet,mobile}`)
```powershell
cd c:\MyProject\DFauna
.\build-all.ps1
# Atau jalankan manual di masing-masing folder frontend/{desktop,tablet,mobile}:
# npm run build  (menjalankan `tsc -b && vite build`)
```

### Verifikasi Test & Hygiene Backend
```powershell
cd c:\MyProject\DFauna\backend
go vet ./...
go vet -tags automationqa ./...
go test -p 1 -count=1 ./...
```

---

## 6. Status Ringkas Audit & Test Saat Ini (`2026-11-30`)

- **Audit Fungsional & Keamanan Kode**: `25/25` modul utama platform berstatus **`AUDITED & VERIFIED`** pada [`PLATFORM_AUDIT_REGISTRY.md`](file:///c:/MyProject/DFauna/docs/audit/PLATFORM_AUDIT_REGISTRY.md), dan `73/73` temuan pada [`security-audit/findings.json`](file:///c:/MyProject/DFauna/security-audit/findings.json) berstatus tertutup (`72` `fixed`, `1` `verified-ok`).
- **Cakupan Unit Test Go (Wave 13, `2026-11-30`)**: **`71.1%` total statements** (`17848/25114` lewat `go test -p 1 -count=1 ./...`), dengan `internal/models` `100.0%`, `internal/security` `88.3%`, `internal/storage` `85.9%`, `internal/middleware` `78.9%`, `internal/services` `76.9%`, `internal/handlers` `72.8%`, `internal/mfa` `72.3%`, `internal/database` `62.1%`, dan `cmd/admin-cli` `54.7%`.
- **Detail Gap Operasional Pra-Produksi**: lihat [`security-audit/production-readiness.md`](file:///c:/MyProject/DFauna/security-audit/production-readiness.md).
