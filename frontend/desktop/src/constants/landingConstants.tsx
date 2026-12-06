import {
  Briefcase,
  Building2,
  FileCode,
  Leaf,
  Package,
  PawPrint,
  Sprout,
  Utensils,
  Wrench
} from 'lucide-react';

export const CATALOG_TYPES_INFO = [
  {
    id: 'physical',
    name: 'Barang Fisik',
    tagline: 'Fesyen, Kerajinan, Aksesori, & Kebutuhan Harian',
    description: 'Formulir terstruktur khusus produk nyata dengan rincian merek, bahan/material, bobot pengiriman (gram), serta opsi varian ukuran/warna.',
    icon: Package,
    color: '#2563eb',
    bgColor: '#eff6ff',
    borderColor: '#bfdbfe',
    examples: 'Pakaian, Sepatu, Tas, Perhiasan, Kerajinan Tangan'
  },
  {
    id: 'food',
    name: 'Kuliner & F&B',
    tagline: 'Restoran, Kafe, Bakery, Katering & Minuman',
    description: 'Buku menu digital interaktif dengan rincian masa simpan (expired date), temperatur penyimpanan, level varian/rasa, dan catatan pesan antar.',
    icon: Utensils,
    color: '#ea580c',
    bgColor: '#fff7ed',
    borderColor: '#fed7aa',
    examples: 'Kopi Artisan, Pastry, Makanan Siap Saji, Katering'
  },
  {
    id: 'service',
    name: 'Jasa & Layanan',
    tagline: 'Barbershop, Studio Foto, Salon, Konsultan & Reparasi',
    description: 'Etalase paket jasa profesional dengan kejelasan estimasi durasi pengerjaan, lokasi layanan (studio/onsite), dan booking langsung ke WhatsApp.',
    icon: Briefcase,
    color: '#7c3aed',
    bgColor: '#f5f3ff',
    borderColor: '#ddd6fe',
    examples: 'Grooming Pria, Sesi Foto Studio, Arsitektur, Kursus'
  },
  {
    id: 'digital',
    name: 'Produk Digital',
    tagline: 'Template Desain, Spreadsheet, E-Book & Software',
    description: 'Etalase aset digital dengan spesifikasi format berkas (.pdf, .fig, .xlsx), ukuran file, dan kejelasan lisensi komersial siap kirim.',
    icon: FileCode,
    color: '#0284c7',
    bgColor: '#f0f9ff',
    borderColor: '#bae6fd',
    examples: 'UI Kit Figma, Spreadsheet Akuntansi, E-Book Panduan'
  },
  {
    id: 'fauna',
    name: 'Hewan & Peliharaan',
    tagline: 'Aquascape, Ikan Hias, Reptil, Burung & Pet Shop',
    description: 'Katalog spesifikasi hewan hidup dengan taksonomi latin ilmiah, daerah asal persebaran, karakter jinak, dan garansi hidup.',
    icon: PawPrint,
    color: '#059669',
    bgColor: '#ecfdf5',
    borderColor: '#a7f3d0',
    examples: 'Reptil Eksotis, Nano Aquascape, Ikan Hias, Mamalia Kecil'
  },
  {
    id: 'plant',
    name: 'Tanaman & Florist',
    tagline: 'Tanaman Hias, Aroid, Sukulen, Florist & Perkebunan',
    description: 'Etalase botani dengan panduan kebutuhan cahaya matahari, frekuensi penyiraman berkala, dan nama latin ilmiah tanaman.',
    icon: Leaf,
    color: '#16a34a',
    bgColor: '#f0fdf4',
    borderColor: '#bbf7d0',
    examples: 'Monstera Variegata, Sansevieria, Philodendron, Sukulen'
  },
  {
    id: 'property',
    name: 'Listing Properti',
    tagline: 'Rumah Tinggal, Ruko, Tanah Kavling, Villa & Sewa',
    description: 'Katalog properti dengan status transaksi (Jual / Sewa), legalitas sertifikat resmi (SHM/HGB), serta luas tanah & bangunan terverifikasi.',
    icon: Building2,
    color: '#0d9488',
    bgColor: '#f0fdfa',
    borderColor: '#99f6e4',
    examples: 'Rumah Cluster, Ruko Komersial, Tanah Kavling, Paviliun'
  }
];

export const LANDING_INDUSTRIES = CATALOG_TYPES_INFO;

export const LANDING_FAQS = [
  {
    q: 'Apakah saya perlu menyewa hosting atau membeli domain terpisah?',
    a: 'Tidak perlu sama sekali! Catavor adalah platform SaaS lengkap. Begitu Anda mendaftar, link katalog Anda langsung aktif seketika (contoh: catavor.com/nama-usaha) di atas infrastruktur cloud kami yang cepat dan aman tanpa biaya server tambahan.'
  },
  {
    q: 'Bagaimana alur pelanggan memesan produk di katalog saya?',
    a: 'Pelanggan cukup membuka link katalog Anda di ponsel atau komputer, memilih produk yang disukai, lalu menekan tombol "Pesan via WhatsApp". Sistem kami secara otomatis membuat draf pesan WhatsApp yang terstruktur rapi per kategori produk (berisi nama produk, harga, varian, dan catatan) sehingga penjual bisa langsung memproses pesanan dengan cepat.'
  },
  {
    q: 'Apa itu fitur Rekber Syariah di platform Catavor?',
    a: 'Rekber Syariah adalah fasilitas Rekening Bersama berprinsip Syariah untuk menjembatani transaksi yang aman, adil, dan transparan antara pembeli dan penjual. Dana pembeli diamankan terlebih dahulu hingga produk atau layanan diterima dengan baik tanpa ada unsur riba maupun manipulasi.'
  },
  {
    q: 'Apakah ada potongan komisi atau biaya transaksi per penjualan?',
    a: '0% Komisi! Catavor tidak memotong sepeser pun dari nominal penjualan Anda. Seluruh pembayaran dari pembeli dan data pelanggan 100% menjadi milik Anda seutuhnya.'
  },
  {
    q: 'Apa keunggulan 7 format katalog di Catavor dibanding biolink biasa?',
    a: 'Biolink biasa hanya berupa daftar link teks statis. Catavor menyediakan formulir atribut khusus sesuai industrinya: bobot & bahan untuk barang fisik, masa simpan & suhu untuk kuliner, durasi pengerjaan untuk jasa, spesifikasi file & lisensi untuk produk digital, taksonomi latin untuk hewan & tanaman hias, serta legalitas sertifikat & luas tanah/bangunan untuk properti.'
  },
  {
    q: 'Apakah saya bisa mengubah foto, harga, atau menambah produk kapan saja?',
    a: 'Tentu! Anda memiliki akses penuh ke Dashboard Admin. Anda dapat menambah item baru, mengedit harga promo, mengganti foto produk (dengan kompresi WebP otomatis), hingga mengatur jam operasional toko langsung dari ponsel maupun laptop dalam hitungan detik.'
  }
];
