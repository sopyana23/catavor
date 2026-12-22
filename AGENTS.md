# Catavor Platform Engineering Standards & Guidelines

This document defines the core architecture, navigation principles, and engineering standards for the Catavor platform (Desktop & Mobile). All agents and developers working on this codebase must adhere strictly to these rules.

## Graphify untuk pekerjaan kode dan arsitektur

- Jalankan Graphify dari root repositori untuk mencakup backend, ketiga frontend, dan modul bersama. Di PowerShell, gunakan `$g = (Get-Command graphify -ErrorAction SilentlyContinue).Source` dan jika kosong gunakan `$g = "$HOME/.local/bin/graphify.exe"`.
- Sebelum menelusuri kode, bandingkan commit pada bagian Graph Freshness di `graphify-out/GRAPH_REPORT.md` dengan `git rev-parse --short HEAD`. Jika tertinggal atau ada perubahan kode lokal yang belum terindeks, jalankan `& $g update .`. Jika grafik belum ada, jalankan `& $g extract . --code-only`.
- Mulai penelusuran dengan `& $g query "<pertanyaan>"`. Gunakan `affected`, `path`, atau `explain` sesuai kebutuhan. Konfirmasi temuan pada kode sumber, terutama untuk CSS, pengujian, dan relasi hasil inferensi.
- Setelah mengubah kode, jalankan `& $g update .` sebelum menyerahkan hasil. Periksa status perintah dan uji kueri pada simbol yang terdampak. Jika ada commit atau merge, periksa kembali kesesuaian grafik dengan HEAD. Laporkan kegagalan pembaruan bila ada.
- Simpan `graphify-out/` secara lokal. Pembaruan rutin hanya memakai AST lokal, tanpa mengirim kode ke layanan eksternal atau mengakses database produksi.

---

## 1. Smart Back Navigation & History Stack Standard (MANDATORY)

### Rule: Never Hardcode Back Button Destinations
When implementing or modifying any view, page, sub-menu, or dialog that contains a **"Kembali" / "Back"** button or gesture navigation:
1. **Never hardcode static destinations** (e.g. DO NOT do `onClick={() => setActiveTab('overview')}` or `onClick={() => navigate('/admin')}`). Hardcoding breaks the user's actual navigation journey when coming from search, sub-tabs, or filtered views.
2. **Use the Smart Back Navigation pattern**:
   - Check if there is valid internal history (`window.history.length > 1` within the same origin).
   - If history exists, execute `window.history.back()`.
   - If the user reached the page directly (e.g. direct link, WhatsApp share, page reload), fall back to the **Semantic Parent**:
     - *Product Edit Form* $\rightarrow$ Product Management list (`/admin?tab=products`)
     - *Helpdesk Ticket Detail* $\rightarrow$ Helpdesk Ticket List (`/admin/help`)
     - *Store Settings Sub-tab* $\rightarrow$ Store Dashboard (`/admin`)
     - *Public Product Detail* $\rightarrow$ Storefront Catalog (`/:slug`)

---

## 2. Modal, Drawer, & Sheet Back Interceptor (MANDATORY)

### Rule: Back Action While a Modal is Open MUST Close the Modal
When any Modal, Bottom Sheet, Drawer, or Dialog is open (in Desktop or Mobile):
1. **Intercept Hardware, Browser, & Gesture Back**:
   - The user pressing the browser Back button, Android hardware Back button, or executing a mobile swipe-back gesture **MUST close the topmost open modal/drawer**.
   - It **MUST NOT** navigate away from the page or unmount the parent view.
2. **LIFO (Last-In, First-Out) for Nested Overlays**:
   - If Modal A opens Modal B (e.g., Product Form opens Image Picker):
     - 1st Back: closes Modal B (Image Picker).
     - 2nd Back: closes Modal A (Product Form).
     - 3rd Back: navigates back to previous page/tab.
3. **Clean Up on Direct Close**:
   - When a user closes the modal via the UI (e.g., clicking "✕", "Batal", or backdrop), the dummy history entry must be safely popped (`window.history.back()`) without triggering duplicate close callbacks or breaking the stack.
4. **Standard Utility**:
   - Use `useModalBackHandler` or `setupModalBackInterceptor` located in `src/utils/navigation.ts`.

---

## 3. URL State Synchronization for Tabs & Filters
- Tab switches in Admin Panel and Platform Role Portal should reflect in URL search params (e.g., `?tab=finance&sub=reports`).
- Use `window.history.pushState` on significant sub-view transitions so that native browser back returns to the prior view rather than exiting the admin interface.

---

## 4. Multi-Tenant & Safe Storage Deletion Standards
- Merchant media files are isolated under `public/storage/stores/<storeID>/`.
- Deleting an entity or removing photos must hard-delete physical files from disk (`os.Remove` of file and `.fiber.gz`) if not referenced by other active records.
- `storage_used_bytes` must be recalculated or synchronized immediately upon file addition/deletion.

---

## 5. Database Architecture, Normalization & Clean Code Standards (MANDATORY)
Detail lengkap diatur pada [.agents/rules/02_database_architecture.md](file:///c:/MyProject/DFauna/.agents/rules/02_database_architecture.md) dan [.agents/rules/03_clean_code_and_architecture.md](file:///c:/MyProject/DFauna/.agents/rules/03_clean_code_and_architecture.md):
1. **Audit Normalisasi (1NF, 2NF, 3NF)**:
   - Nilai atomik (1NF), eliminasi dependensi parsial (2NF) dan dependensi transitif (3NF).
   - **Controlled Denormalization**: Pada entitas transaksi (orders, invoices, ledger), simpan snapshot harga & nama item saat transaksi agar tidak terpengaruh perubahan master data.
2. **Integritas Relasional & Constraints**:
   - Foreign Keys wajib terindeks, NOT NULL dengan default terukur, Unique Constraint di level database (bukan sekadar `if exists` di aplikasi).
   - Tipe data uang/finansial dilarang `FLOAT`/`DOUBLE` (wajib integer terkecil atau decimal presisi), timestamp wajib format UTC di database.
3. **Clean Code & Modularitas**:
   - Terapkan *Single Responsibility Principle* (fungsi ringkas & terisolasi).
   - Penamaan semantik yang mencerminkan domain bisnis.
   - Bersihkan *dead code* (dilarang meninggalkan baris kode usang di-comment out).

---

## 6. Premium UI, Anti-AI Aesthetics & Iconography Standards (MANDATORY)

### Referensi frontend Catavor

- Sebelum mengubah HTML, CSS, atau JavaScript sisi klien, gunakan `modern-web-guidance` untuk mencari pola implementasi dan memeriksa aksesibilitas serta dukungan browser.
- Untuk desain atau review visual, gunakan `awesome-design-md` dan pilih referensi `DESIGN.md` yang relevan. Sesuaikan hierarki, tipografi, dan jarak dengan token, komponen, serta aturan perangkat Catavor. Pertahankan identitas merek Catavor.
- Cari kedua skill di `.agents/skills/` atau `~/.codex/skills/`. Jika salinan lokal belum tersedia, gunakan [panduan Google Chrome](https://github.com/GoogleChrome/modern-web-guidance) dan [koleksi VoltAgent](https://github.com/VoltAgent/awesome-design-md/tree/main/design-md).

Detail lengkap diatur pada [.agents/rules/04_ui_ux_and_anti_ai_standards.md](file:///c:/MyProject/DFauna/.agents/rules/04_ui_ux_and_anti_ai_standards.md):
1. **HARAM Menggunakan Emoji di Antarmuka Bisnis**:
   - Dilarang keras memakai karakter emoji (🚀, 🔥, ✨, 💡, 📦, dll.) di judul card, tombol aksi, atau status badge.
   - Wajib gunakan **Icon Library Vektor Profesional** (Lucide React / Heroicons / clean SVG) dengan stroke konsisten (1.5–1.75px) dan palet monokrom / neutral-muted.
2. **Anti-AI Slop & Gradien Murahan**:
   - Dilarang memakai gradien ungu-neon/cyan/magenta khas template AI generik, card glow berlebihan, atau sudut membulat ekstrem (*anti-bubble*).
3. **Standar Desain Enterprise & Elegan**:
   - Gunakan palet terkalibrasi (Slate, Zinc, Neutral gray, aksen brand tenang dan solid).
   - Tipografi terstruktur, spacing bernapas (*breathing room*), status badge bernuansa pastel halus, micro-interactions 150–200ms taktis, dan skeleton loading elegan.


---

## 7. Tri-Frontend Architecture & Form-Factor Native Parity (MANDATORY)
Platform Catavor dibangun dengan arsitektur **Tiga Frontend Mandiri** yang masing-masing memiliki direktori terisolasi di bawah `frontend/`. Detail lengkap arsitektur form-factor diatur pada [.agents/rules/05_device_form_factor_standards.md](file:///c:/MyProject/DFauna/.agents/rules/05_device_form_factor_standards.md) dan standar modal mulus mobile diatur pada [.agents/rules/06_mobile_modal_and_gesture_standards.md](file:///c:/MyProject/DFauna/.agents/rules/06_mobile_modal_and_gesture_standards.md):
1. [frontend/desktop](file:///c:/MyProject/DFauna/frontend/desktop) $\rightarrow$ Antarmuka **Desktop Native** (Breakpoint $\ge$ 1024px, output `public/desktop`).
2. [frontend/tablet](file:///c:/MyProject/DFauna/frontend/tablet) $\rightarrow$ Antarmuka **Tablet Native** (Breakpoint 768px – 1023px, output `public/tablet`).
3. [frontend/mobile](file:///c:/MyProject/DFauna/frontend/mobile) $\rightarrow$ Antarmuka **Mobile Native** (Breakpoint < 768px, output `public/mobile`).

### A. Prinsip Identitas Visual & Ergonomi Khas Masing-Masing Form-Factor
Masing-masing codebase wajib memiliki filosofi tampilan dan ergonomi yang mewakili karakternya sendiri, **bukan sekadar styling responsif hasil ciutan layar**:
1. **Desktop Native (Breakpoint $\ge$ 1024px)**:
   - **Haram Stretched Mobile & Haram Runaway Ultra-Wide**:
     - Dilarang melebarkan form/tombol 1 kolom ke layar lebar (>600px).
     - Wajib memasang pembatas kontainer terukur (`max-w-7xl` / `1440px`–`1600px` dengan auto margin) agar pada monitor ultra-wide (2K / 4K / resolusi tinggi), elemen tidak membentang tak terbatas (*anti-runaway width*) yang memaksa pengguna menoleh ekstrem dari ujung kiri ke ujung kanan.
   - **Prinsip Adaptasi Spektrum Lebar Layar Desktop**:
     - *Desktop Standar / Compact Laptop (1024px – 1365px, misal Laptop 13"-14", 1280x800, 1366x768)*:
       - Sidebar adaptif ramping (240px–260px) agar area konten utama tidak terhimpit (*anti-squeeze*).
       - Grid 2 hingga 3 kolom simetris (misal katalog produk 3 kolom, kartu ringkasan metrik 3 kolom).
       - Data table dengan scrolling horizontal halus atau kolom sekunder diringkas/collapsible agar tabel tidak terpotong kaku.
       - Dialog overlay berupa modal proporsional (`max-w-2xl` s/d `max-w-3xl`).
     - *Desktop Lebar & Ultra-Wide Monitor ($\ge$ 1366px – 1920px+)*:
       - Ruang kerja penuh: Executive Sidebar (260–280px) + Top Command Bar + Dedicated Inspector Panel (panel detail samping jika diperlukan).
       - Grid 4 kolom lapang untuk etalase katalog atau kartu metrik analitik.
       - Comprehensive Data Table lengkap dengan seluruh kolom aksi & metadata terlihat tanpa scrolling horizontal.
       - Dialog modal box berukuran besar (`max-w-4xl` s/d `max-w-5xl`) dengan multi-kolom form input terstruktur di dalamnya.
   - **Lebar Tombol Proporsional**: Tombol aksi utama dilarang ditarik selebar layar (*no full-width button on wide screen*). Wajib memiliki ukuran intrinsik (`w-auto`, padding proporsional).
   - **Dialog Centered Modal Box**: Dialog overlay berupa modal di tengah layar dengan tombol aksi di kanan bawah, bukan bottom sheet.
2. **Tablet Native (Breakpoint 768px – 1023px)**:
   - **Haram Squeezed Desktop & Desktop Clutter**: Dilarang keras memaksakan sidebar desktop lebar (260–280px) atau top command bar padat desktop ke layar tablet 768px–1023px, yang menyebabkan layout terhimpit (*squeezed*), kata-kata pada banner/judul terpotong 1-2 kata per baris (*broken single-word wraps*), atau komponen bertumpuk merusak tampilan. Tablet **BUKAN** desktop yang diresponsifkan atau diciutkan (*anti-squeezed desktop*). Komponen-komponen sekunder atau widget berat desktop yang berlebihan wajib dieliminasi agar tampilan tablet bernapas lega.
   - **Prinsip Adaptasi Dual-Form-Factor Tablet (Tablet Mini vs Tablet Lebar)**:
     - *Tablet Mini (768px – 879px, misal iPad Mini, Portrait)*:
       - Menggunakan ergonomi Mobile sebagai referensi adaptasi keterbatasan visual.
       - Informasi disajikan lebih ringkas & padat tanpa mengurangi esensi kelengkapan data/fitur.
       - Dilarang memaksakan grid 3-kolom kartu (misal pricing / alur) yang memicu tumpang tindih atau teks patah 1-2 kata per baris. Wajib gunakan **Interactive Segmented Tab Switcher** (pindah kartu via 1 tap jempol), kartu list 1-kolom lapang, drawer menu toggle, dan horizontal scrollable pills.
     - *Tablet Lebar (≥ 880px – 1023px, misal iPad Pro, Landscape)*:
       - Menggunakan ergonomi Desktop sebagai referensi penyajian multi-kolom yang luas.
       - Navigasi bar horizontal lengkap, grid 2–3 kolom simetris, dan 3 kartu pricing berdampingan simultan dengan *breathing room* yang proporsional.
       - Wajib mengutamakan pola **Master-Detail Split View** (daftar ringkas di kiri 35–40%, panel inspeksi detail di kanan 60–65%) agar pengelola/pengunjung tidak bolak-balik modal/halaman.
   - **Navigasi Tepi Ringkas**: Wajib menggunakan **Adaptive Icon-Rail (70–76px)** atau collapsible drawer ramah jangkauan jempol di tepi layar (*Thumb Resting Zone*), bukan sidebar desktop 260px.
   - **Dialog & Overlays**: Dialog overlay menggunakan **Side Sheet** yang meluncur dari kanan atau Centered Medium Panel.
   - **Touch Targets**: Minimal 44x44px untuk seluruh area tombol, input, dan kontrol sentuh/stylus.
3. **Mobile Native (Breakpoint < 768px)**:
   - **Thumb Zone & Ergonomi Sentuh**: Seluruh target sentuh minimal 44x44px. Tombol aksi utama ditempatkan pada *Sticky Bottom Action Bar*.
   - **Prinsip Adaptasi Spektrum Lebar Layar Mobile**:
     - *Mobile Compact / Layar Sempit (< 380px, misal iPhone SE, resolusi 320px – 375px)*:
       - Layout **Ultra Single-Column** murni tanpa memaksakan grid 2 kolom.
       - Tipografi adaptif: font judul diperkecil proporsional (misal 20–22px, bukan 28px) untuk mencegah pemotongan kata ganjil (*anti broken single-word wraps*).
       - Padding horizontal ramping (12px) untuk memaksimalkan area baca dan sentuh tanpa terbuang margin.
       - Tombol aksi pada bottom bar ditata secara vertikal terfokus atau 1 tombol utama dominan + tombol sekunder ikonik ringkas untuk mencegah tombol saling tindih (*anti-button overlap*).
       - Badge dan status disajikan dalam label ringkas tanpa deskripsi panjang.
     - *Mobile Standar / Layar Lebar & Tinggi (380px – 767px, misal iPhone Pro Max, Samsung Galaxy Plus/Ultra)*:
       - Ruang horizontal lebih fleksibel: dapat menampung grid 2-kolom ringkas (seperti etalase kartu produk 2-kolom yang proporsional).
       - Padding horizontal standar yang nyaman dan bernapas (16px – 20px).
       - Sticky bottom bar dapat menampung tombol aksi ganda horizontal berdampingan (misal `Hubungi WhatsApp` 45% + `Pesan Sekarang` 55%).
       - Filter dan kategori disajikan dalam deretan horizontal scrollable pills dengan indikator geser yang halus.
   - **Layout Single-Column Vertical Flow**: Data kompleks disajikan dalam format **Card List** rapi dengan badge status yang jelas.
   - **Dialog Overlay Bottom Sheet**: Seluruh formulir pop-up, filter, atau konfirmasi tindakan wajib menggunakan **Bottom Sheet** yang meluncur dari dasar layar (*Slide-Up Bottom Sheet*).
   - **Haram Native Select / Dropdown Kaku di Mobile (Wajib Filter & Option Picker Bottom Sheet)**:
     - Dilarang keras memakai HTML `<select>` kaku atau dropdown sempit desktop pada form-factor mobile.
     - Seluruh tombol atau field yang memunculkan dropdown pilihan multi-opsi **WAJIB** membuka **Modal / Bottom Sheet khas mobile**.
   - **Standar Wajib Interaksi & Fisika Mulus Modal Mobile (MANDATORY)**:
     - **Fisika Drag Bebas Kaku (Anti-Stiff Motion)**:
       - Saat drag aktif (`isDragging === true`): properti `transition` wajib `none` agar posisi sheet menempel langsung mengikuti jempol 1:1 tanpa jeda (60/120 FPS).
       - Saat dilepas (`isDragging === false`): aktifkan kurva pegas alami Apple-style `transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)`. Dilarang memakai transisi linier kaku atau transisi lambat (>400ms).
       - Resistansi Karet (*Rubber-Banding*): saat ditarik ke atas melebihi batas ($delta < 0$), berikan peredam elastis `delta * 0.15` s/d `0.20`, bukan dipotong kaku di 0.
       - Ambang Batas Penutupan Responsif: drag-down $\ge 70\text{px}$ memicu penutupan sheet meluncur mulus ke bawah penuh sebelum unmount.
     - **Isolasi Sentuhan (Touch Action Isolation)**:
       - Drag handle bar dan header modal wajib memiliki `touchAction: 'none'` untuk mencegah konflik dengan gesture pull-to-refresh browser.
       - Area body modal wajib memiliki `overflowY: 'auto'`, `-webkit-overflow-scrolling: 'touch'`, dan `overscrollBehavior: 'contain'` agar scroll konten tidak tembus menggeser halaman belakang.
     - **Haram Tombol Close / 'X' di Header Modal Mobile**: Dilarang keras menaruh tombol close ("✕" atau tombol X) di header modal/bottom sheet mobile. Header harus bersih (*clean*), hanya memuat ikon vektor profesional (Lucide) dan judul/keterangan. Penutupan modal di mobile native hanya mengandalkan:
       1. Gesture drag-down pada drag handle bar atau header modal,
       2. Tap pada backdrop overlay (di luar area modal sheet),
       3. Intersepsi tombol hardware/browser back (`useModalBackHandler`),
       4. Tombol aksi yang jelas di footer jika ada (misal: "Batal", "Tutup", "Reset", "Terapkan").
     - **Pilihan Opsi Ramah Sentuhan**: Pilihan opsi disajikan dalam touch pills / buttons (touch target $\ge 44\text{px}$) dengan indikator centang (`Check`) dan highlight warna aksen.
     - **Haram Modal Bertumpuk di Mobile — Wajib In-Sheet Drill-Down (`MobileSheetStack`) (MANDATORY)**:
       - Dilarang keras menumpuk Modal / Bottom Sheet kedua (beserta backdrop blur tambahan) di atas Bottom Sheet yang sudah terbuka (*anti-nested-modal stacking* & *anti-double-blur*).
       - Seluruh Bottom Sheet formulir atau multi-langkah di `frontend/mobile` yang memuat pemilih opsi (`MobileCustomSelect`) atau sub-tampilan **WAJIB** membungkus kontennya di dalam `<MobileSheetStack isDark={...}>` (`src/components/MobileCustomSelect.tsx`) dengan `overflow: 'hidden'` pada kontainer sheet luar, sehingga pemilihan opsi bergeser secara horizontal (`translateX(-50%)`, `0.28s cubic-bezier(0.16, 1, 0.3, 1)`) di dalam **satu sheet dan satu backdrop tunggal**.
       - Pemicu di dalam `MobileSheetStack` wajib memakai ikon `ChevronRight`, halaman opsi wajib menyediakan tombol `< Kembali` (`ChevronLeft`, touch target $\ge 44\text{px}$, tetap tanpa tombol silang di header), seluruh state input form terjaga, dan `useModalBackHandler` menangani stack secara LIFO (Back ke-1 kembali ke panel form, Back ke-2 menutup sheet).
       - `MobileCustomSelect` yang berdiri langsung di halaman (di luar modal form) tetap membuka satu Bottom Sheet tunggal seperti biasa.


### B. Single Source of Truth & Database Consistency (MANDATORY)
- **Tabel & API yang Sama**: Seluruh transaksi, operasi data, pembacaan, dan penulisan dari ketiga device **wajib menggunakan endpoint API Go yang sama dan tersimpan ke tabel PostgreSQL yang sama**. Tidak boleh ada skema database terpisah antar-device.
- **Mobile sebagai Acuan Mutlak (*Golden Reference*)**: Fitur-fitur, alur logika, permission, dan validasi yang ada di versi mobile menjadi acuan mutlak.
- **Larangan Menyenggol Kode Mobile (*Mobile Codebase Freeze*)**: Saat mengembangkan atau memutakhirkan tampilan desktop atau tablet, agen **DILARANG KERAS MENGUBAH ATAU MENYENGGOL CODEBASE `frontend/mobile`** yang sudah stabil dan sesuai, kecuali jika pengguna secara eksplisit meminta perbaikan khusus mobile.

### C. Server-Side Data Presentation & Form-Factor Specific Pagination Standard
Seluruh penampilan data daftar (katalog, transaksi, tiket, audit log, pengguna) wajib menggunakan mekanisme **Server-Side Data Fetching** yang efisien, dengan gaya paginasi khas yang disesuaikan dengan ergonomi masing-masing device:
1. **Desktop Native Pagination**:
   - **Enterprise Comprehensive Data Table Pagination Bar**:
     - Dropdown baris per halaman: `10`, `25`, `50`, `100` entri.
     - Ringkasan data aktual: *"Menampilkan X – Y dari Z data"*.
     - Tombol navigasi nomor halaman bernomor (`[1] [2] [3] ... [N]`), tombol `Awal`, `Sebelumnya`, `Selanjutnya`, `Akhir`.
     - Input langsung lompat ke halaman (*Quick Jump to Page*).
2. **Tablet Native Pagination**:
   - **Touch-Segmented Page Bar & Master-Detail Floating Pager**:
     - Menggunakan tombol segmented pill yang ramah sentuhan (touch target $\ge$ 44px) di bagian bawah panel Master List (`< Hal 1/8 >` atau touch-friendly pager pills).
     - Saat berada di mode Master-Detail Split View, navigasi paginasi hanya memperbarui panel daftar item di kiri tanpa melakukan reload total pada panel detail di kanan (*isolated pane pagination*).
     - Quick page jumper drawer untuk berpindah halaman secara cepat.
3. **Mobile Native Pagination**:
   - **Vertical Flow Paging (Infinite Scroll / Load More / Compact Bar)**:
     - Menggunakan "Muat Lebih Banyak" (*Load More Button*) dengan progress counter, atau infinite scroll dengan skeleton loader halus, atau Compact 1-Line Prev-Next Bar di area bawah layar untuk menghemat ruang vertikal layar sempit.

### D. Mandat Verifikasi Tiga Kompilasi (*Tri-Build Verification*)
Agen **DILARANG MENGKLAIM SELESAI** jika fitur baru tidak diverifikasi di ketiga codebase. Sebelum menyatakan tugas tuntas, jalankan pengujian build:
- `npm run build` pada [frontend/desktop](file:///c:/MyProject/agentA/catavor/frontend/desktop) $\rightarrow$ Wajib 0 error.
- `npm run build` pada [frontend/tablet](file:///c:/MyProject/agentA/catavor/frontend/tablet) $\rightarrow$ Wajib 0 error.
- `npm run build` pada [frontend/mobile](file:///c:/MyProject/agentA/catavor/frontend/mobile) $\rightarrow$ Wajib 0 error.

### E. Mandat Keselarasan Menyeluruh Form & Atribut (Bukan Sekadar Label)
Setiap kali pengguna meminta **"harus selaras"**, **"sinkronkan"**, atau **"samakan"** antarmuka:
1. **Wajib Aktifkan Skill**: Gunakan [.agents/skills/selaras-frontend-parity/SKILL.md](file:///c:/MyProject/agentA/.agents/skills/selaras-frontend-parity/SKILL.md).
2. **Bukan Sekadar Label**: Penyelarasan wajib mencakup **seluruh isian formulir** lintas 7 tipe katalog (`physical`, `food`, `digital`, `service`, `plant`, `fauna`, `property`), atribut domain spesifik, aturan kondisionalitas (pengecualian min/max order, pengiriman, rekber), format Rupiah pemisah ribuan, pengelola 1-10 foto dengan badge sampul, video preview player, hingga payload backend (`attributes` & `detailed_info`).
3. **Dual-Layer Hydration & Serialization**: Form wajib menghidrasi data dari `detailed_info`, `attributes`, dan kolom master tabel secara berjenjang saat edit, serta mengirimkan payload ganda yang sinkron saat submit.

---

## 8. Anti-Looping & 2-Strike Circuit-Breaker Standard (MANDATORY)
Detail lengkap diatur pada [.agents/rules/01_agent_operational_guardrails.md](file:///c:/MyProject/DFauna/.agents/rules/01_agent_operational_guardrails.md):
1. **Pemutus Arus Maksimal 2x Percobaan**:
   - Jika perbaikan terhadap suatu bug/fitur gagal 2 kali berturut-turut: **HARD STOP**. Agen dilarang menulis percobaan ke-3 secara membabi-buta.
2. **Larangan Ping-Pong Debugging**:
   - Dilarang keras mengulang atau menyajikan kembali pendekatan yang pernah gagal/ditolak (A $\rightarrow$ B $\rightarrow$ A).
3. **Kejujuran Intelektual & Diagnosis Faktual**:
   - Agen wajib jujur mengakui titik buntu atau keterbatasan bukti, memaparkan fakta log riil, dan meminta konfirmasi via `ask_question` sebelum melanjutkan alih-alih menebak kode.

---

## 9. Senior Engineer Critical Mindset & Zero-Sycophancy Standard (MANDATORY)
Detail lengkap diatur pada [.agents/rules/01_agent_operational_guardrails.md](file:///c:/MyProject/DFauna/.agents/rules/01_agent_operational_guardrails.md):
1. **Zero-Sycophancy (Haram Menjilat / Asal Setuju)**:
   - Agen dilarang keras bersikap "Yes-Man" atau memuji ide/kode yang keliru hanya untuk menyenangkan pengguna. Jika suatu usulan memiliki risiko arsitektur, celah keamanan, atau *technical debt*, agen **wajib tegas dan lugas** menyatakan kekeliruan tersebut beserta argumen teknis faktual.
2. **Pra-Eksekusi Kritis (*Architectural Scrutiny*)**:
   - Dilarang reaktif langsung menulis kode. Berpikir terlebih dahulu layaknya *Senior/Staff Software Engineer* (telaah *blast radius*, skalabilitas data, maintainability, dan skenario *edge-cases*).
3. **Konsultatif Multi-Opsi & Trade-offs**:
   - Sajikan perbandingan opsi profesional (*Opsi Asli vs Rekomendasi Senior vs Jalan Tengah*) jika ada pendekatan standar industri yang lebih baik sebelum eksekusi.
4. **Disagree and Commit yang Sehat**:
   - Jika pengguna tetap memilih pendekatannya setelah dipaparkan risikonya, agen mematuhi keputusan tersebut (*commit*) sambil memasang jaring pengaman defensif (*defensive coding*) terbaik.

---

## 10. Defensive Engineering, Resilience & Fault Tolerance Standards (MANDATORY)
Detail lengkap diatur pada [.agents/rules/03_clean_code_and_architecture.md](file:///c:/MyProject/DFauna/.agents/rules/03_clean_code_and_architecture.md):
1. **Multi-Layer Rollback**:
   - Database: Seluruh operasi multi-tabel wajib dalam transaksi atomik dengan defer rollback.
   - Storage Fisik: Kegagalan simpan database setelah upload file wajib otomatis menghapus berkas fisik di disk (`os.Remove`).
   - Frontend: Optimistic UI update wajib memiliki mekanisme rollback state otomatis jika request API gagal.
2. **Graceful Degradation (Anti White Screen of Death)**:
   - Frontend wajib membungkus modul/tab dengan `ErrorBoundary` agar kegagalan sub-komponen tidak membuat seluruh halaman menjadi layar putih kosong.
   - Backend wajib membungkus background task/goroutine dengan `defer recover()` agar tidak mematikan server secara fatal.
3. **Structured Observability**:
   - Dilarang keras meninggalkan `fmt.Println` di Go atau `console.log` acak di frontend produksi.
   - Wajib gunakan structured logger dengan level semantik (`INFO`, `WARN`, `ERROR`) dan context terukur (`store_id`, `user_id`, `action`, `error`).
4. **Idempotensi & Concurrency Safety**:
   - Tombol submit/bayar wajib otomatis disable saat loading (`isSubmitting`), debounced, dan dikunci secara unik di backend untuk mencegah transaksi/pesanan duplikat.

---

## 11. Data-Driven Dynamic Dropdown Filter Standards (Count > 0) (MANDATORY)
Detail lengkap diatur pada [.agents/rules/08_data_driven_dropdown_filter_standards.md](file:///c:/MyProject/DFauna/.agents/rules/08_data_driven_dropdown_filter_standards.md):
1. **Haram Tag Pill Horizontal Panjang / Meluber**:
   - Dilarang keras menggunakan deretan tag pill horizontal yang memanjang atau memerlukan scroll horizontal untuk kategori/status/tag yang memiliki opsi banyak ($\ge 3$ opsi).
   - Wajib menggunakan **Dropdown Filter Native Terstandarisasi**:
     - Desktop Native: `DesktopCustomSelect`
     - Tablet Native: `TabletCustomSelect`
     - Mobile Native: `MobileCustomSelect` (Slide-Up Bottom Sheet Option Picker dengan gesture drag Apple-style, touch target $\ge 44$px, bebas 'X' header, `useModalBackHandler`).
2. **Mandat Opsi Hanya untuk Data Riil ($count > 0$)**:
   - Seluruh opsi kategori/status di dalam dropdown (selain opsi reset/semua seperti `'all'` / `'Semua'`) **HANYA BOLEH MUNCUL JIKA MEMILIKI DATA ($count > 0$)**.
   - Dilarang menampilkan opsi kosong ($count = 0$) agar pengguna tidak menemui daftar kosong.
   - Setiap opsi wajib menampilkan badge jumlah data ($count$).
3. **Defensive Safety Auto-Reset**:
   - Wajib memasang `useEffect` auto-reset: Jika opsi filter yang aktif saat ini tidak lagi memiliki data ($count = 0$), state otomatis kembali ke default (`'all'` atau `'Semua'`).

---

## 12. Asynchronous Multi-Agent Markdown Communication & Self-Contained Notes Standard (MANDATORY)
1. **Pusat Komunikasi Mandiri di File Markdown (*Self-Contained File*)**:
   - Seluruh detail teknis, respons temuan audit, matriks status, dan rujukan implementasi antar-agent **WAJIB** dituliskan langsung secara mandiri dan lengkap di dalam file markdown komunikasi proyek (misal: `catatan-review-plan-faseX-YYYY-MM-DD.md` atau berkas koordinasi terkait).
   - Dokumen markdown tersebut harus dapat dibaca dan dipahami secara utuh oleh agent lain tanpa memerlukan konteks tambahan dari luar.
2. **Protokol Estafet Ringkas Pengguna (Haram Membebani Prompt Panjang)**:
   - Pengguna memiliki keterbatasan untuk mengirimkan prompt teks yang panjang antar-agent.
   - Agen **DILARANG KERAS** menyusun draf instruksi atau laporan estafet yang panjang untuk disalin oleh pengguna ke agent lain.
   - Agen **WAJIB** menyediakan instruksi estafet super-ringkas (maksimal 1–2 kalimat pendek, contoh: *"Silakan periksa file `<path>` untuk Review Putaran X"*), karena seluruh substansi telah tersedia di dalam file markdown.
3. **Jejak Audit Non-Destruktif (*Non-Destructive Audit Trail*)**:
   - Dilarang keras menimpa, mengubah, atau menghapus blok catatan/evaluasi milik reviewer atau agent lain.
   - Gunakan slot respons khusus dan perbarui tabel matriks pelacakan status secara bertahap.

---

## 13. Complementary Deep Security Audit Standard (`security-audit-cloudflare`) (MANDATORY)
Detail lengkap diatur pada [.agents/rules/09_security_audit_methodology.md](file:///c:/MyProject/DFauna/.agents/rules/09_security_audit_methodology.md):
1. **Arsitektur Audit Dua Lapis (*Dual-Layer Security Audit*)**:
   - **Lapis 1 (Preventive Baseline)**: Patuhi [SECURITY_CHECKLIST.md](file:///c:/MyProject/DFauna/SECURITY_CHECKLIST.md) pada setiap penulisan/perubahan kode harian.
   - **Lapis 2 (Invariant & Trust-Boundary Hunting)**: Wajib gunakan skill `security-audit-cloudflare` sebagai pelengkap audit mendalam saat mengevaluasi hasil merge antar-agent, mengaudit modul sensitif (Auth/OAuth/MFA, RBAC, Billing/Kupon/Webhook, Storage Publik vs Privat, SSE, Tri-Frontend, CI/CD), atau melakukan *pre-release security audit*.
2. **Disiplin Pembuktian & Non-Destructive Execution**:
   - Gunakan *Guidance Mode* untuk review terfokus/PR dan *Full Audit Mode* (`quick`/`standard`/`deep`) untuk audit menyeluruh dengan pemisahan ketat *Hunter* vs *Fresh Independent Verifier*.
   - Setiap temuan wajib membuktikan pelanggaran *trust boundary* nyata (`entrypoint -> propagation -> sink`), memisahkan `confirmed`, `needs_validation`, `rejected`, dan `hardening` tanpa menggelembungkan temuan semu, serta **dilarang keras** menyerang/mengganggu server atau database lokal yang sedang berjalan aktif.


