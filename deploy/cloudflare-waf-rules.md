# Panduan Standarisasi Infrastruktur Edge Reverse Proxy & Cloudflare WAF (`N-56`)

Dokumen ini merupakan pedoman operasional produksi untuk pengamanan lapisan edge (Cloudflare WAF + Nginx/Caddy Reverse Proxy) di depan layanan Go backend Catavor (`127.0.0.1:8000`).

---

## 1. Pemetaan Kemampuan Tier Resmi Cloudflare Edge WAF

Tabel berikut menyajikan pemetaan faktual berdasarkan dokumentasi kapabilitas paket Cloudflare:

| Fitur Cloudflare Edge WAF | Paket Free | Paket Pro | Paket Business | Paket Enterprise |
| :--- | :---: | :---: | :---: | :---: |
| **DDoS Protection L3 / L4 / L7** | Termasuk | Termasuk | Termasuk | Termasuk |
| **Cloudflare Free Managed Ruleset** | Termasuk | Termasuk | Termasuk | Termasuk |
| **Custom WAF Rules** | 5 aturan | 20 aturan | 100 aturan | 1000+ aturan |
| **Cloudflare Managed Ruleset (CVE & App Protections)** | Tidak tersedia | Termasuk | Termasuk | Termasuk |
| **OWASP Core Security Ruleset** | Tidak tersedia | Termasuk | Termasuk | Termasuk |
| **Bot Management / Anomaly Detection** | Bot Fight Mode dasar | Super Bot Fight Mode | Super Bot Fight Mode | Full Bot Management |

> **Catatan Transparansi:** Daftar 15 subnet IPv4 dan 7 subnet IPv6 pada `deploy/cloudflare-ips.conf` serta `deploy/cloudflare-ips.caddy` bersumber dari publikasi resmi Cloudflare (`https://www.cloudflare.com/ips-v4` & `https://www.cloudflare.com/ips-v6`). Untuk VPS Caddy gunakan [unit systemd non-root](GO_LIVE_RUNBOOK.md) dan daftar bersama di `/etc/caddy/catavor-edge/`.

---

## 2. Arsitektur Enkripsi TLS: Wajib Mode `Full (Strict)`

1. Pada konsol Cloudflare **SSL/TLS -> Overview**, setel mode enkripsi ke **Full (Strict)**.
   - **DILARANG** menggunakan mode *Flexible* (trafik Cloudflare ke origin tidak terenkripsi) maupun *Full* non-strict (rentan terhadap sertifikat self-signed palsu / MITM).
2. Terbitkan **Cloudflare Origin CA Certificate** (ECDSA P-256, masa berlaku hingga 15 tahun) untuk `catavor.com` dan `*.catavor.com`, lalu simpan pada host origin dengan izin ketat:
   - Sertifikat publik: `/etc/ssl/catavor/origin-cert.pem` (`0644`)
   - Kunci privat: `/etc/ssl/catavor/origin-key.pem` (`0600`, milik `root`)
3. Aktifkan **Always Use HTTPS**, **Minimum TLS Version: TLS 1.2**, dan **HSTS**:
   - `max-age=63072000` (24 bulan), `includeSubDomains`, `preload` (hanya diaktifkan setelah seluruh subdomain terverifikasi melayani HTTPS murni).

---

## 3. Isolasi Jaringan Origin Server (*Origin Firewall Isolation*)

Pemeriksaan header HTTP di Nginx/Caddy **bukan** pengganti isolasi level jaringan. Agar penyerang tidak dapat mem-bypass Cloudflare WAF dan menyerang IP publik origin secara langsung:

1. **Backend Go hanya mengikat loopback lokal** (`127.0.0.1:8000`), tidak pernah diekspos ke `0.0.0.0:8000` di internet publik.
2. **Firewall Host Origin (Linux UFW / Cloud Security Group)** wajib menolak seluruh koneksi masuk TCP port `80` dan `443` dari luar subnet resmi Cloudflare:

```bash
ufw default deny incoming
ufw default allow outgoing

# Izinkan SSH hanya dari bastion / VPN manajemen
ufw allow from <MANAGEMENT_BASTION_CIDR> to any port 22 proto tcp

# Izinkan HTTP/HTTPS eksklusif dari 15 IPv4 + 7 IPv6 resmi Cloudflare
for cidr in $(grep -E '^set_real_ip_from ' deploy/cloudflare-ips.conf | awk '{print $2}' | tr -d ';'); do
    ufw allow from "$cidr" to any port 443 proto tcp
    ufw allow from "$cidr" to any port 80 proto tcp
done

ufw enable
```

3. **Defense-in-Depth Authenticated Origin Pulls (mTLS) / Origin Header:**
   Aktifkan **Authenticated Origin Pulls** di Cloudflare atau sisipkan header rahasia lewat Cloudflare Transform Rule dan cocokkan pada `deploy/nginx.conf`.

---

## 4. Rekomendasi Custom WAF Rules (Kompatibel sejak Paket Free — 5 Slot)

1. **Rule 1 — Proteksi Endpoint Autentikasi, OTP & MFA dari Otomasi Mencurigakan**
   - Ekspresi: `(lower(http.request.uri.path) in {"/api/login" "/api/register" "/api/forgot-password" "/api/reset-password" "/api/send-register-otp" "/api/verify-register-otp" "/api/check-email"} or starts_with(lower(http.request.uri.path), "/api/auth/")) and (cf.threat_score gt 14)`
   - Aksi: `Managed Challenge`
2. **Rule 2 — Proteksi Konsol Admin Platform (`/admin` & `/api/admin/*`)**
   - Ekspresi: `(http.request.uri.path eq "/admin" or starts_with(http.request.uri.path, "/api/admin/")) and not ip.geoip.country in {"ID"}` *(sesuaikan dengan negara domisili tim operasional)*
   - Aksi: `Managed Challenge`
3. **Rule 3 — Blokir Pemindai Kerentanan Umum & Path Sensitif Non-Aplikasi**
   - Ekspresi: `(http.request.uri.path contains "/.env" or http.request.uri.path contains "/.git" or http.request.uri.path contains "/wp-admin" or http.request.uri.path contains "phpmyadmin")`
   - Aksi: `Block`
4. **Rule 4 — Pembatasan Metode HTTP Non-Standar**
   - Ekspresi: `not http.request.method in {"GET" "POST" "PUT" "PATCH" "DELETE" "HEAD" "OPTIONS"}`
   - Aksi: `Block`
5. **Rule 5 — Proteksi Penyalahgunaan Payload Besar di Luar Rute Upload Sah**
   - Ekspresi: `(http.request.body.size gt 2097152) and not (starts_with(lower(http.request.uri.path), "/api/storage/upload") or starts_with(lower(http.request.uri.path), "/api/ads/orders/") or lower(http.request.uri.path) in {"/api/register" "/api/auth/register"} or starts_with(lower(http.request.uri.path), "/api/products") or starts_with(lower(http.request.uri.path), "/api/stores") or starts_with(lower(http.request.uri.path), "/api/support") or starts_with(lower(http.request.uri.path), "/api/subscription"))`
   - Aksi: `Block`

---

## 5. Prosedur Validasi Sintaks & Pembaruan Otomatis Subnet Cloudflare

### Validasi Manual Konfigurasi Proxy
- **Nginx:**
  ```bash
  nginx -t -c /opt/catavor/deploy/nginx.conf
  ```
- **Caddy:**
  ```bash
  caddy validate --config /opt/catavor/deploy/Caddyfile
  ```

### Pembaruan mingguan di VPS Caddy

Timer `catavor-cloudflare-ips.timer` menjadwalkan dua pengunduh sementara tanpa root dan satu penerap lokal tanpa root. Lihat [panduan instalasi dan pemulihan](GO_LIVE_RUNBOOK.md). Pantau hasil ketiga unit, waktu pemicu terakhir dan kecocokan tiga daftar IP pada konfigurasi aktif. Jika salah satu unduhan gagal atau tidak cocok, daftar aktif dipertahankan. Jangan menjalankan pembaru lama pada instalasi ini.

### Skrip mandiri untuk lingkungan lain
Skrip `deploy/update-cloudflare-ips.sh` dan `deploy/update-cloudflare-ips.ps1` menerapkan pengaman berlapis:
- Validasi semantik CIDR dual-stack + pemeriksaan ketat bit host bernilai nol (`strict=True` / bitmask check).
- Pemeriksaan batas jumlah subnet ($12 \le \text{IPv4} \le 20$ dan $5 \le \text{IPv6} \le 10$) serta deduplikasi.
- Penulisan berkas `.tmp` di direktori yang sama, validasi sintaks target proxy sebelum swap, backup `.bak`, reload ber-timeout `10s`, smoke test `/healthz` ber-timeout `5s`, auto-rollback (`exit 2`), dan karantina aman `PROXY_CONFIG_ERROR.alert` (`exit 3`).
- Mode uji terisolasi tanpa menyentuh sistem aktif:
  ```bash
  PROXY_TYPE=none ./deploy/update-cloudflare-ips.sh
  ```
  atau di PowerShell:
  ```powershell
  powershell -NoProfile -ExecutionPolicy Bypass -File .\deploy\update-cloudflare-ips.ps1 -ProxyType none
  ```

---

## 6. Hardening Edge VPS Direct `:443` untuk Custom Domain (Opsi 2 — Aktif Saat Ini)

Selama merchant mengarahkan `A`/`CNAME` domain langsung ke IP edge VPS tanpa proxy Cloudflare, traffic `:443` tidak melewati Cloudflare WAF. Lapisan pertahanan host berikut aktif di VPS untuk menahan flood per-IP, scanner kerentanan, dan penyalahgunaan API:

1. **Caddy `:443` Edge Guards ([Caddyfile](file:///c:/MyProject/DFauna/deploy/Caddyfile))**:
   - `handle @custom_scanner_probe { abort }`: memutus langsung koneksi TCP untuk pemindai path umum (`/.env*`, `/.git*`, `/wp-*`, `/xmlrpc.php`, `/phpmyadmin*`, `/cgi-bin/*`, `/.aws/*`, `/.ssh/*`) sebelum menyentuh backend Go.
   - `handle @custom_restricted_api { respond 403 }`: menolak akses API login, auth, admin, platform ops, subscription, webhook, dan storage di host custom domain langsung di lapisan Caddy.
   - Log terpisah `/var/log/caddy/custom-domain-access.log` berformat JSON ISO8601 (`roll_size 20mb`, `roll_keep 5`; pastikan pemilik file selalu `caddy:caddy` jika `caddy validate` sempat dijalankan sebagai `root`).
2. **Fail2ban `caddy-custom-domain` (`/etc/fail2ban/filter.d/caddy-custom-domain.conf` & `/etc/fail2ban/jail.d/catavor-custom-domain.conf`)**:
   - Memantau status `0` (`abort`), `403`, dan `429` dengan ambang `maxretry = 20` dalam `findtime = 60` -> ban kernel `nftables` `3600s`.
   - Seluruh subnet Cloudflare IPv4/IPv6 terdaftar di `ignoreip` agar IP proxy Cloudflare tidak pernah terblokir.
3. **Kernel Sysctl & UFW `CATAVOR-EDGE-GUARD` (`/etc/sysctl.d/99-catavor-edge.conf`, `/etc/ufw/before.rules`, `/etc/ufw/before6.rules`)**:
   - `tcp_syncookies = 1`, `tcp_max_syn_backlog = 4096`, `somaxconn = 4096`, `tcp_fin_timeout = 15`, `rp_filter = 1`.
   - Rantai `CATAVOR-EDGE-GUARD` melewati subnet resmi Cloudflare (`-j RETURN`), lalu membatasi IP non-Cloudflare pada TCP port `443` maksimal `48` koneksi paralel (`connlimit`) dan burst `40/sec` (`hashlimit`).

---

## 7. Catatan Roadmap Lanjutan: Migrasi ke Cloudflare for SaaS (Opsi 1)

Saat skala pengguna Pro Bisnis Custom Domain semakin besar atau muncul kebutuhan menyembunyikan IP origin VPS (`<ORIGIN_VPS_IP>`) sepenuhnya dari DNS publik:

1. **Arsitektur Target**:
   - Merchant mengarahkan `CNAME` domain kustom ke host fallback ber-proxy Cloudflare (awan oranye), bukan ke IP origin langsung.
   - Backend Go memanggil **Cloudflare Custom Hostnames API** secara otomatis saat merchant menyimpan/memverifikasi domain, termasuk pembersihan hostname saat domain dihapus/kedaluwarsa.
2. **Keuntungan Penuh**:
   - Seluruh traffic custom domain otomatis melewati **Cloudflare WAF, Managed Ruleset, Bot Management, dan mitigasi DDoS L3/L4/L7 edge**.
   - Aturan publik `80/tcp`, `443/tcp`, `443/udp Anywhere` pada UFW VPS dapat **ditutup total**, menyisakan hanya allowlist resmi Cloudflare sehingga IP VPS tidak dapat diserang langsung.
3. **Prasyarat & Estimasi Biaya**:
   - Cloudflare for SaaS gratis hingga **100 Custom Hostnames** pertama (di atas itu ~\$0.10/hostname/bulan sesuai tarif Cloudflare).
   - Untuk domain apex (`brand.com`), merchant perlu registrar yang mendukung CNAME flattening/ALIAS atau redirect dari apex ke subdomain `www`/`katalog`.

