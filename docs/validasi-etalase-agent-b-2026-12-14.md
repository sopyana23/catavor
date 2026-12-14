# Validasi etalase publik Agent B, 14 Desember 2026

Branch lokal `agent-B` di C:/MyProject/DFauna memiliki 17 file perubahan di luar commit e7dacd6c. Hasil ini berlaku untuk salinan kerja tersebut. Ketiga build npm lulus dengan direktori keluaran sementara. Chromium menjalankan bundel produksi dengan respons API simulasi untuk toko Pro terverifikasi, nama panjang dan 20 item dalam dua kategori. Pengujian ini tidak melibatkan database.

| Poin | Status | Bukti dan tindak lanjut |
| --- | --- | --- |
| Header saat scroll | Lulus | Di 375 × 800 setelah scroll 900 px terdapat satu morph-brand-anchor dan nol badge di header morph. MobileStorefrontAppShell.tsx tetap memuat badge di header awal. |
| Tentang Kami | Visual lulus, struktur perlu diperbaiki | Di /tokotest/about lebar konten dan ruang judul sama-sama 259 px. Badge berada di dalam baris nama. MobileStorefrontAppShell.tsx sekitar baris 1147 menempatkan PublicVerifiedBadge yang merender button di dalam button lain. Pisahkan kedua kontrol dalam satu baris dan pertahankan ellipsis pada nama. |
| Filter kategori | Sebagian | Dari /tokotest?item=1 klik pill Properti menutup detail, membuka /tokotest?cat=Properti dan meminta halaman 1 dengan class=Properti di ketiga perangkat. Tinggi pill mobile 40 px dan breadcrumb tablet 24 px, di bawah minimum 44 px. Pill tablet 44 px. Periksa MobileProductDetailView.tsx sekitar baris 807 dan TabletProductDetailView.tsx. |
| Form tambah dan edit | Belum terverifikasi secara visual | Grid minmax, batas lebar RichTextarea dan ikon Lucide Sparkles ada dalam kode. Uji kedua mode pada tiga perangkat dengan konten panjang. Pastikan scrollWidth tidak melebihi clientWidth pada body modal dan tepi field sejajar tanpa clipping. git diff --check mendeteksi spasi akhir di DesktopProductCrudModal.tsx baris 660. |

Setelah filter, scrollY tetap 0 di ketiga perangkat. Judul item pertama berada di y=413 pada mobile 375 × 800, y=776 pada tablet 900 × 800 dan y=847 pada desktop 1280 × 800. Di usePublicStorefrontController.ts baris 967 dan TabletStoreCatalog.tsx baris 1607, arahkan scroll ke awal daftar setelah hasil dimuat, dengan ruang untuk header tetap. Periksa juga jalur FullWorkspaceApp. Uji lanjutan perlu mencakup klik breadcrumb, Back/Forward, mode admin dan pratinjau serta formulir merchant dengan data lokal.

## Hasil perbaikan dan pemeriksaan ulang

Tanggal 14 Desember 2026. Pengujian Chromium memakai bundel produksi lokal dan respons API simulasi. Ketiga build, 387 pengujian shared, pemeriksaan whitespace, serta build, vet dan pengujian Go lokal lulus. Uji Go lokal tidak menggantikan job PostgreSQL 17 dengan race detector.

| Pemeriksaan | Hasil |
| --- | --- |
| Header mobile | Tidak ada badge pada mode scroll dan tidak ada tombol bersarang di Tentang Kami. Nama panjang muat dalam ruang 259 px. |
| Navigasi kategori | Pill mobile dan tablet serta breadcrumb tablet setinggi 44 px. Klik menghasilkan filter Properti pada halaman 1. Back membuka kembali item 1. Breadcrumb tablet dan desktop mengaktifkan filter yang sama. |
| Posisi daftar | Judul item pertama tampil pada y=309, 403 dan 525 di viewport mobile, tablet dan desktop setinggi 800 px. |
| Form | Komponen tambah dan edit barang fisik dirender terisolasi dengan data simulasi pada lebar 320, 390, 768, 960, 1024 dan 1440 px. Setelah toolbar membungkus, 12 pemeriksaan tidak menemukan overflow horizontal dan lebar field packing serta garansi sama. Pengujian tidak mengirim formulir ke server. |

## Acuan deployment sebelum perubahan UI

Commit e7dacd6c memuat sumber aplikasi yang cocok dengan staging dan production. Rekonstruksi binary Linux ARM64 menggunakan Go 1.26.11, CGO nonaktif, trimpath dan ldflags -s -w, pada checkout 16aa7479 dengan kedua file Redis dari e7dacd6c untuk mereplikasi metadata VCS dirty. SHA-256 server dan admin CLI cocok dengan kedua instalasi. Build Vite menggunakan konfigurasi Google Client ID publik yang sama. Seluruh 936 file frontend cocok per nama dan SHA-256. Build langsung dari commit bersih dapat berbeda pada metadata VCS. Penanda deploy lama 9e851770 tidak mencerminkan binary aktif.

Git main dan dev dimajukan secara atomik dari e1bcdaf4 ke e7dacd6c sebagai acuan bersama sebelum perubahan UI. Pemeriksaan ini tidak mengubah layanan, konfigurasi, data atau berkas VPS. Konfigurasi TLS aktif di VPS, sedangkan blok sertifikat pada template Caddy di Git masih berupa komentar. Jangan mengganti konfigurasi aktif dengan template mentah.

CI awal pada e7dacd6c gagal di lint ketiga frontend, pengujian Go PostgreSQL dengan race detector dan Govulncheck. Periksa hasil CI sebelum mempromosikan perubahan baru. Jangan menurunkan ambang lint atau melewati pemeriksaan.
