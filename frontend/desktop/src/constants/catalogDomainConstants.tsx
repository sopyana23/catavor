import React from 'react';
import {
  Briefcase,
  Building2,
  Compass,
  FileCode,
  Heart,
  Leaf,
  Lock,
  MessageCircle,
  Package,
  PawPrint,
  ShieldCheck,
  Sparkles,
  Sprout,
  Star,
  Truck,
  Utensils,
  Wrench
} from 'lucide-react';
import { formatCatalogPrice } from '../../../shared/catalog/itemFormValidation';

export interface UserStoreSummary {
  id: number;
  slug: string;
  store_title: string;
  store_slogan?: string;
  store_theme?: string;
  store_logo_url?: string;
  plan?: string;
  payment_status?: string;
  whatsapp_number?: string;
  item_count?: number;
  dormancy_status?: string;
  is_suspended?: boolean;
  suspension_reason?: string;
  is_blacklisted?: boolean;
  last_activity_at?: string;
  created_at?: string;
}

export function isNonEmptyValue(val: any): boolean {
  if (val === undefined || val === null) return false;
  if (typeof val === 'boolean') return true;
  if (typeof val === 'number') return !isNaN(val) && val > 0;
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase();
    if (s === '' || s === '-' || s === '--' || s === 'n/a' || s === 'na' || s === 'null' || s === 'undefined' || s === 'none' || s === '0' || s === '0 gram' || s === '0 porsi' || s === '0 sesi' || s === '0 lisensi' || s === '0 pack' || s === '0 porsi / pack' || s === '0 porsi/pack') {
      return false;
    }
    return true;
  }
  if (Array.isArray(val)) return val.length > 0;
  if (typeof val === 'object') return Object.keys(val).length > 0;
  return false;
}

export type ItemCategoryType = 'physical' | 'digital' | 'fauna' | 'service' | 'food' | 'property' | 'plant';

export interface ItemTypeConfig {
  type: ItemCategoryType;
  typeName: string;
  badgeName: string;
  icon: any;
  color: string;
  gradientBg: string;
  modalTitle: (mode: 'create' | 'edit') => string;
  modalSubtitle: string;
  nameLabel: string;
  namePlaceholder: string;
  categoryLabel: string;
  defaultCategory: string;
  categoryOptions: string[];
  priceLabel: string;
  pricePlaceholder: string;
  photoLabel: string;
  photoHelper: string;
  videoLabel: string;
  videoPlaceholder: string;
  deliveryLabel: string;
  deliveryOptions: string[];
  deliveryTermsLabel: string;
  deliveryTermsPlaceholder: string;
  warrantyLabel?: string;
  warrantyPlaceholder?: string;
  descLabel: string;
  descPlaceholder: string;
  minOrderLabel?: string;
  minOrderPlaceholder?: string;
  maxOrderLabel?: string;
  maxOrderPlaceholder?: string;
}

export const DEFAULT_MASTER_CATEGORIES: Record<ItemCategoryType, string[]> = {
  physical: ['Pakaian & Fashion', 'Aksesoris & Gadget', 'Elektronik & Komputer', 'Perlengkapan Rumah', 'Kerajinan & Kriya', 'Koleksi & Hobi', 'Lainnya'],
  food: ['Makanan Utama (Main Course)', 'Dessert & Manisan', 'Minuman & Olahan Kopi', 'Camilan & Kudapan (Appetizer)', 'Bakery, Roti & Pastry', 'Makanan Beku (Frozen)', 'Paket Hemat & Bundling', 'Lainnya'],
  service: ['Perawatan & Grooming', 'Servis & Reparasi', 'Desain Grafis & Kreatif', 'Fotografi & Videografi', 'Kursus & Pelatihan', 'Konsultasi & Jasa Ahli', 'Kebersihan & Maintenance', 'Lainnya'],
  digital: ['E-Book & PDF', 'Template Dokumen & Notion', 'Desain Grafis & UI Kit', 'Source Code & Script', 'Audio & Musik', 'Preset & Filter', 'Video & Aset 3D', 'Lisensi Software', 'Lainnya'],
  fauna: ['Ikan Hias', 'Reptil & Amfibi', 'Burung & Unggas', 'Mamalia Kecil', 'Kucing & Anjing', 'Invertebrata & Serangga', 'Lainnya'],
  property: ['Rumah Tinggal (Landed House)', 'Apartemen & Kondominium', 'Tanah & Kavling', 'Ruko & Komersial', 'Villa & Resort', 'Gudang & Pabrik', 'Kost & Kontrakan', 'Lainnya'],
  plant: ['Tanaman Hias Daun', 'Tanaman Bunga & Anggrek', 'Bibit Buah & Pohon', 'Kaktus & Sukulen', 'Bonsai & Tanaman Seni', 'Tanaman Herbal & Rempah', 'Aquascape & Tanaman Air', 'Lainnya']
};

export const MAX_PRODUCT_PHOTOS = 10;

export function getItemTypeFormConfig(type: ItemCategoryType = 'physical'): ItemTypeConfig {
  switch (type) {
    case 'physical':
      return {
        type: 'physical',
        typeName: 'Barang Fisik',
        badgeName: 'Barang Fisik',
        icon: Package,
        color: '#2563eb',
        gradientBg: 'radial-gradient(circle at top left, rgba(37, 99, 235, 0.15) 0%, transparent 70%)',
        modalTitle: (mode) => mode === 'create' ? 'Tambah Barang Fisik' : 'Edit Barang Fisik',
        modalSubtitle: 'Lengkapi spesifikasi barang fisik, merek, varian, dan opsi pengiriman.',
        nameLabel: 'Nama Barang *',
        namePlaceholder: 'Contoh: Kaos Oversize Cotton Combed 24s / Keyboard Mechanical...',
        categoryLabel: 'Kategori / Jenis Barang *',
        defaultCategory: 'Pakaian & Fashion',
        categoryOptions: ['Pakaian & Fashion', 'Aksesoris & Gadget', 'Elektronik & Komputer', 'Perlengkapan Rumah', 'Kerajinan & Kriya', 'Koleksi & Hobi', 'Lainnya'],
        priceLabel: 'Harga Satuan (IDR) *',
        pricePlaceholder: 'Contoh: 150.000',
        photoLabel: 'Foto Barang (1-10 Foto) *',
        photoHelper: 'Unggah 1 hingga 10 foto barang fisik beresolusi jelas.',
        videoLabel: 'Video Review / Unboxing (Opsional)',
        videoPlaceholder: 'Tempel tautan video YouTube, Shorts, TikTok, atau Instagram Reels...',
        deliveryLabel: 'Pengiriman & Ketentuan Packing (Ekspedisi / Kurir)',
        deliveryOptions: ['Bisa Kirim se-Indonesia', 'Khusus Pulau Jawa / Satu Wilayah', 'Ambil Sendiri di Toko (No Shipping)', 'Kurir Instan / Sameday Only'],
        deliveryTermsLabel: 'Pengiriman & Ketentuan Packing (Ekspedisi / Kurir)',
        deliveryTermsPlaceholder: 'Contoh: Bisa kirim ke seluruh Indonesia via JNE / J&T / SiCepat atau Kurir Instan (Jabodetabek). Packing aman bubble wrap tebal + kardus gratis...',
        warrantyLabel: 'Kebijakan Garansi / Retur Barang',
        warrantyPlaceholder: 'Contoh: Garansi tukar baru 7 hari jika barang cacat produksi dengan melampirkan video unboxing...',
        descLabel: 'Deskripsi Lengkap Barang *',
        descPlaceholder: 'Jelaskan detail spesifikasi bahan/material, dimensi ukuran, kelengkapan isi kemasan, dan fitur unggulan barang ini...',
        minOrderLabel: 'Minimal Beli (Pcs) *',
        minOrderPlaceholder: '1',
        maxOrderLabel: 'Maksimal Beli per Transaksi (Opsional)',
        maxOrderPlaceholder: 'Kosongkan jika tanpa batas'
      };
    case 'digital':
      return {
        type: 'digital',
        typeName: 'Item Digital',
        badgeName: 'Item Digital',
        icon: FileCode,
        color: '#8b5cf6',
        gradientBg: 'radial-gradient(circle at top left, rgba(139, 92, 246, 0.15) 0%, transparent 70%)',
        modalTitle: (mode) => mode === 'create' ? 'Tambah Item Digital' : 'Edit Item Digital',
        modalSubtitle: 'Lengkapi tautan unduhan, format file, dan lisensi penggunaan item digital.',
        nameLabel: 'Nama File / Item Digital *',
        namePlaceholder: 'Contoh: E-Book Panduan Bisnis Kuliner / Template Notion 2026 / Source Code...',
        categoryLabel: 'Kategori Item Digital *',
        defaultCategory: 'E-Book & Publikasi',
        categoryOptions: ['E-Book & Publikasi', 'Template & Dokumen', 'Desain Grafis & UI Kit', 'Source Code & Skrip', 'Audio, Musik & SFX', 'Preset, Filter & LUTs', 'Video & Aset 3D', 'Software & Tool', 'Kursus & Modul', 'Lainnya'],
        priceLabel: 'Harga Lisensi (IDR) *',
        pricePlaceholder: 'Contoh: 75.000',
        photoLabel: 'Banner / Mockup File (1-10 Gambar) *',
        photoHelper: 'Unggah cover mockup, screenshot preview, atau banner item digital.',
        videoLabel: 'Video Preview / Demo Item Digital (Opsional)',
        videoPlaceholder: 'Tempel tautan video YouTube, Shorts, TikTok, atau Instagram Reels...',
        deliveryLabel: 'Pengiriman & Panduan Akses File Digital',
        deliveryOptions: ['Akses Instan Otomatis (Link Cloud)', 'Kirim via Email Pembeli', 'Kirim via WhatsApp Admin', 'Akses Member Area'],
        deliveryTermsLabel: 'Pengiriman & Panduan Akses File Digital',
        deliveryTermsPlaceholder: 'Contoh: Link akses Google Drive / Dropbox otomatis dikirim via WhatsApp & Email setelah transaksi berhasil diverifikasi...',
        warrantyLabel: 'Ketentuan Lisensi & Hak Cipta',
        warrantyPlaceholder: 'Contoh: Pembelian mencakup lisensi personal. Dilarang keras membagikan ulang, menjual kembali, atau mendistribusikan tanpa izin...',
        descLabel: 'Deskripsi & Isi Materi Digital *',
        descPlaceholder: 'Jelaskan daftar isi bab/file yang didapat, software yang dibutuhkan untuk membuka file, dan manfaat materi digital ini...',
        minOrderLabel: 'Minimal Beli (Lisensi/Seat) *',
        minOrderPlaceholder: '1',
        maxOrderLabel: 'Maksimal Beli per Akun (Opsional)',
        maxOrderPlaceholder: 'Kosongkan jika tanpa batas'
      };
    case 'fauna':
      return {
        type: 'fauna',
        typeName: 'Hewan',
        badgeName: 'Hewan',
        icon: PawPrint,
        color: '#e11d48',
        gradientBg: 'radial-gradient(circle at top left, rgba(225, 29, 72, 0.15) 0%, transparent 70%)',
        modalTitle: (mode) => mode === 'create' ? 'Tambah Data Hewan' : 'Edit Data Hewan',
        modalSubtitle: 'Lengkapi taksonomi, kondisi fisik hewan, masa hidup, dan garansi pengiriman aman.',
        nameLabel: 'Nama Hewan Peliharaan *',
        namePlaceholder: 'Contoh: Kucing British Shorthair / Arwana Super Red / Gecko Sunglow...',
        categoryLabel: 'Kategori / Jenis Hewan *',
        defaultCategory: 'Ikan Hias',
        categoryOptions: ['Ikan Hias', 'Reptil & Amfibi', 'Burung & Unggas', 'Mamalia Kecil', 'Kucing & Anjing', 'Invertebrata & Serangga', 'Lainnya'],
        priceLabel: 'Harga Satuan (IDR) *',
        pricePlaceholder: 'Contoh: 350.000',
        photoLabel: 'Foto Hewan & Kondisi Nyata (1-10 Foto) *',
        photoHelper: 'Unggah hingga 10 foto asli hewan tampak depan, samping, dan detail motif/anatomi.',
        videoLabel: 'Video Hewan / Feeding Video (Opsional)',
        videoPlaceholder: 'Tempel tautan video YouTube, Shorts, TikTok, atau Instagram Reels...',
        deliveryLabel: 'Pengiriman & Garansi Live Arrival (Hewan)',
        deliveryOptions: ['Bisa Kirim se-Indonesia (Legal & Berizin)', 'Khusus Pulau Jawa / Jalur Kereta', 'Ambil Sendiri di Toko (Pickup Only)', 'Kurir Instan Hewan (Gojek/Grab)'],
        deliveryTermsLabel: 'Pengiriman & Garansi Live Arrival (Hewan)',
        deliveryTermsPlaceholder: 'Contoh: Pengiriman via Kereta Api Express (KIB/Herona) atau Bus se-Pulau Jawa. Packing boks styrofoam beroksigen, garansi D.O.A 100% dengan video unboxing full...',
        warrantyLabel: 'Ketentuan Garansi D.O.A (Dead On Arrival)',
        warrantyPlaceholder: 'Contoh: Garansi hidup sampai tujuan (D.O.A 100%) berlaku dengan menyertakan video unboxing full tanpa jeda/cut maksimal 2 jam setelah paket diterima...',
        descLabel: 'Deskripsi & Kondisi Hewan *',
        descPlaceholder: 'Jelaskan riwayat kesehatan, pola makan, keaktifan, minus (jika ada), umur/size, dan petunjuk perawatan harian...',
        minOrderLabel: 'Minimal Beli (Ekor/Pack) *',
        minOrderPlaceholder: '1',
        maxOrderLabel: 'Maksimal Beli per Kiriman (Opsional)',
        maxOrderPlaceholder: 'Contoh: 10 (Batas aman packing)'
      };
    case 'plant':
      return {
        type: 'plant',
        typeName: 'Tanaman',
        badgeName: 'Tanaman',
        icon: Sprout,
        color: '#059669',
        gradientBg: 'radial-gradient(circle at top left, rgba(5, 150, 105, 0.15) 0%, transparent 70%)',
        modalTitle: (mode) => mode === 'create' ? 'Tambah Data Tanaman' : 'Edit Data Tanaman',
        modalSubtitle: 'Lengkapi taksonomi botani, kebutuhan cahaya, penyiraman, dan media tanam.',
        nameLabel: 'Nama Tanaman *',
        namePlaceholder: 'Contoh: Monstera Deliciosa King / Bonsai Kimeng / Bibit Mangga Kiojay...',
        categoryLabel: 'Kategori / Golongan Tanaman *',
        defaultCategory: 'Tanaman Hias Daun',
        categoryOptions: ['Tanaman Hias Daun', 'Tanaman Bunga & Anggrek', 'Bibit Buah & Pohon', 'Kaktus & Sukulen', 'Bonsai & Tanaman Seni', 'Tanaman Herbal & Rempah', 'Aquascape & Tanaman Air', 'Lainnya'],
        priceLabel: 'Harga Satuan (IDR) *',
        pricePlaceholder: 'Contoh: 125.000',
        photoLabel: 'Foto Tanaman & Kondisi Segar (1-10 Foto) *',
        photoHelper: 'Unggah hingga 10 foto asli tanaman tampak tajuk, daun, akar/batang, dan pot.',
        videoLabel: 'Video Tanaman / Review Kondisi (Opsional)',
        videoPlaceholder: 'Tempel tautan video YouTube, Shorts, TikTok, atau Instagram Reels...',
        deliveryLabel: 'Pengiriman & Ketentuan Packing Tanaman',
        deliveryOptions: [
          'Kirim Bersama Pot & Media Tanam',
          'Kirim Bare Root (Kurangi Media Tanam agar Hemat Ongkir)',
          'Khusus Kurir Instan / Sameday (Siap Pajang)',
          'Bisa Kirim se-Indonesia (Packing Paralon / Kardus Tebal)'
        ],
        deliveryTermsLabel: 'Pengiriman & Ketentuan Packing Tanaman',
        deliveryTermsPlaceholder: 'Contoh: Dikirim dengan pot dan media tanam terbungkus plastik rapat / pipa paralon kuat. Pengiriman se-Indonesia aman dengan kurir reguler atau kilat...',
        warrantyLabel: 'Kebijakan Garansi Segar Sampai Tujuan',
        warrantyPlaceholder: 'Contoh: Garansi tanaman hidup & segar sampai tujuan maksimal 3 hari ekspedisi. Penggantian bibit baru jika rusak parah/mati saat unboxing...',
        descLabel: 'Deskripsi Lengkap Tanaman *',
        descPlaceholder: 'Jelaskan karakteristik tanaman, tips penempatan, rekomendasi pupuk, dan panduan perawatan bagi pemula...',
        minOrderLabel: 'Minimal Beli (Pot/Bibit) *',
        minOrderPlaceholder: '1',
        maxOrderLabel: 'Maksimal Beli per Kiriman (Opsional)',
        maxOrderPlaceholder: 'Kosongkan jika tanpa batas'
      };
    case 'service':
      return {
        type: 'service',
        typeName: 'Jasa & Layanan',
        badgeName: 'Jasa & Layanan',
        icon: Wrench,
        color: '#d97706',
        gradientBg: 'radial-gradient(circle at top left, rgba(217, 119, 6, 0.15) 0%, transparent 70%)',
        modalTitle: (mode) => mode === 'create' ? 'Tambah Jasa & Layanan' : 'Edit Jasa & Layanan',
        modalSubtitle: 'Lengkapi estimasi durasi, metode layanan, wilayah operasional, dan jaminan pengerjaan.',
        nameLabel: 'Nama Jasa / Layanan *',
        namePlaceholder: 'Contoh: Executive Pet Grooming / Servis Laptop & PC / Sesi Foto Studio...',
        categoryLabel: 'Kategori Bidang Jasa *',
        defaultCategory: 'Perawatan & Grooming',
        categoryOptions: ['Perawatan & Grooming', 'Servis & Reparasi', 'Desain Grafis & Kreatif', 'Fotografi & Videografi', 'Kursus & Pelatihan', 'Konsultasi & Jasa Ahli', 'Kebersihan & Maintenance'],
        priceLabel: 'Tarif Layanan (IDR) *',
        pricePlaceholder: 'Contoh: 120.000 / Mulai dari Rp 100.000',
        photoLabel: 'Foto Portofolio / Dokumentasi Layanan (1-10 Foto) *',
        photoHelper: 'Unggah hingga 10 foto dokumentasi hasil kerja, portofolio tim, atau fasilitas peralatan.',
        videoLabel: 'Video Dokumentasi / Hasil Kerja (Opsional)',
        videoPlaceholder: 'Tempel tautan video YouTube, Shorts, TikTok, atau Instagram Reels...',
        deliveryLabel: 'Area Layanan, Reservasi & Ketentuan Pengerjaan',
        deliveryOptions: ['Booking Jadwal via WhatsApp', 'Datang Langsung ke Toko (Walk-in)', 'Reservasi DP 50% di Awal', 'Konsultasi Online Terlebih Dahulu'],
        deliveryTermsLabel: 'Area Layanan, Reservasi & Ketentuan Pengerjaan',
        deliveryTermsPlaceholder: 'Contoh: Melayani area Jabodetabek (visit) atau seluruh Indonesia (online). Harap booking minimal H-1 sebelum jadwal pengerjaan...',
        descLabel: 'Deskripsi Cakupan Layanan *',
        descPlaceholder: 'Jelaskan tahapan pengerjaan, apa saja yang termasuk dalam layanan, dan ketentuan lainnya...'
      };
    case 'food':
      return {
        type: 'food',
        typeName: 'Kuliner & F&B',
        badgeName: 'Kuliner & F&B',
        icon: Utensils,
        color: '#ea580c',
        gradientBg: 'radial-gradient(circle at top left, rgba(234, 88, 12, 0.15) 0%, transparent 70%)',
        modalTitle: (mode) => mode === 'create' ? 'Tambah Item Kuliner' : 'Edit Item Kuliner',
        modalSubtitle: 'Lengkapi takaran porsi/kemasan, masa simpan, suhu penyimpanan, dan metode pengiriman.',
        nameLabel: 'Nama Item Kuliner / Menu *',
        namePlaceholder: 'Contoh: Wagyu Beef Rice Bowl / Cold Brew Coffee / Frozen Dimsum 20pcs / Bumbu Rendang...',
        categoryLabel: 'Kategori Menu / Katalog *',
        defaultCategory: 'Makanan Utama (Main Course)',
        categoryOptions: [
          'Makanan Utama (Main Course)',
          'Dessert & Manisan',
          'Minuman & Olahan Kopi',
          'Camilan & Kudapan (Appetizer)',
          'Bakery, Roti & Pastry',
          'Makanan Beku (Frozen)',
          'Paket Hemat & Bundling',
          'Lainnya'
        ],
        priceLabel: 'Harga Satuan (IDR) *',
        pricePlaceholder: 'Contoh: 35.000',
        photoLabel: 'Foto Item / Penyajian (1-10 Foto) *',
        photoHelper: 'Unggah 1 hingga 10 foto makanan, minuman, kemasan, atau bahan kuliner.',
        videoLabel: 'Video Item / Penyajian (Opsional)',
        videoPlaceholder: 'Tempel tautan video YouTube, Shorts, TikTok, atau Instagram Reels...',
        deliveryLabel: 'Pengiriman & Ketentuan Kemasan (F&B)',
        deliveryOptions: [
          'Khusus Kurir Instan / Sameday (Gojek / Grab / Maxim)',
          'Ekspedisi Cold-Chain / Paxel 1 Hari Sampai (Frozen / Makanan Segar)',
          'Bisa Kirim Seluruh Indonesia (Ekspedisi Reguler / Produk Kering)',
          'Dine-in & Takeaway Only (Makan di Tempat / Bawa Pulang)',
          'Pre-Order Khusus (Katering / Acara)'
        ],
        deliveryTermsLabel: 'Pengiriman & Ketentuan Kemasan (F&B)',
        deliveryTermsPlaceholder: 'Contoh: Khusus kurir Instan / Sameday (Jabodetabek) atau Paxel Next Day. Dibuat fresh saat pesanan masuk, kemasan vacuum sealed food-grade + ice gel aman...',
        descLabel: 'Deskripsi & Detail Menu Kuliner *',
        descPlaceholder: 'Jelaskan porsi/takaran, varian rasa/level pedas, masa simpan, petunjuk penyajian/penyimpanan, dan detail lainnya...',
        minOrderLabel: 'Minimal Pesanan (Porsi/Pack) *',
        minOrderPlaceholder: '1',
        maxOrderLabel: 'Maksimal Pesanan per Order (Opsional)',
        maxOrderPlaceholder: 'Contoh: 50 (Batas kapasitas dapur)'
      };
    case 'property':
      return {
        type: 'property',
        typeName: 'Properti & Real Estate',
        badgeName: 'Properti & Real Estate',
        icon: Building2,
        color: '#0891b2',
        gradientBg: 'radial-gradient(circle at top left, rgba(8, 145, 178, 0.15) 0%, transparent 70%)',
        modalTitle: (mode) => mode === 'create' ? 'Tambah Listing Properti' : 'Edit Listing Properti',
        modalSubtitle: 'Lengkapi spesifikasi luas tanah/bangunan, legalitas SHM, kamar tidur, dan jadwal survey.',
        nameLabel: 'Judul / Nama Listing Properti *',
        namePlaceholder: 'Contoh: Rumah Cluster Minimalis 2 Lantai SHM Siap Huni di BSD City...',
        categoryLabel: 'Tipe / Jenis Properti *',
        defaultCategory: 'Rumah Tinggal (Landed House)',
        categoryOptions: [
          'Rumah Tinggal (Landed House)',
          'Apartemen & Kondominium',
          'Tanah & Kavling',
          'Ruko & Komersial',
          'Villa & Resort',
          'Gudang & Pabrik',
          'Kost & Kontrakan',
          'Lainnya'
        ],
        priceLabel: 'Harga Properti (IDR) *',
        pricePlaceholder: 'Contoh: 850.000.000 (Jual) / 35.000.000 (Sewa/Tahun)',
        photoLabel: 'Foto Properti & Interior (1-10 Foto) *',
        photoHelper: 'Unggah 1 hingga 10 foto fasad depan, ruang keluarga, kamar tidur, dapur, dan lingkungan.',
        videoLabel: 'Video Virtual Tour / Showcase Properti (Opsional)',
        videoPlaceholder: 'Tempel tautan video YouTube, Shorts, TikTok, atau Instagram Reels...',
        deliveryLabel: 'Akses & Ketentuan Booking / Survey Lokasi',
        deliveryOptions: [
          'Jadwalkan Survey via WhatsApp',
          'Siap Huni (Ready Unit)',
          'Pre-Launch / Indent',
          'Disewakan (Bulanan / Tahunan)',
          'Cash Keras / KPR Bank'
        ],
        deliveryTermsLabel: 'Akses & Ketentuan Booking / Survey Lokasi',
        deliveryTermsPlaceholder: 'Contoh: Layanan survey lokasi dibuka setiap hari pukul 09:00 - 17:00 WIB (konfirmasi H-1). Akses jalan lebar 2 mobil, bebas banjir, 5 menit ke gerbang tol...',
        warrantyLabel: 'Legalitas & Kelengkapan Dokumen',
        warrantyPlaceholder: 'Contoh: Sertifikat Hak Milik (SHM) on hand, IMB/PBG lengkap, PBB lunas. Pembayaran bisa Cash Keras, Cash Bertahap, atau KPR Bank (dibantu hingga akad)...',
        descLabel: 'Deskripsi Lengkap & Keunggulan Properti *',
        descPlaceholder: 'Jelaskan fasilitas cluster (one gate, security 24 jam), akses transportasi terdekat (stasiun/tol), spesifikasi pondasi/kusen, dan nilai investasi properti ini...'
      };
  }
}

export const PRODUCT_TYPE_META: Record<ItemCategoryType, {
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string; style?: React.CSSProperties }>;
  color: string;
  textColor: string;
  bgAlpha: string;
  borderAlpha: string;
  badgeBg: string;
  badgeText: string;
}> = {
  physical: {
    label: 'Barang',
    icon: Package,
    color: '#2563eb',
    textColor: '#2563eb',
    bgAlpha: 'rgba(37, 99, 235, 0.10)',
    borderAlpha: 'rgba(37, 99, 235, 0.30)',
    badgeBg: 'rgba(37, 99, 235, 0.14)',
    badgeText: '#2563eb'
  },
  food: {
    label: 'Kuliner',
    icon: Utensils,
    color: '#ea580c',
    textColor: '#ea580c',
    bgAlpha: 'rgba(234, 88, 12, 0.10)',
    borderAlpha: 'rgba(234, 88, 12, 0.30)',
    badgeBg: 'rgba(234, 88, 12, 0.14)',
    badgeText: '#ea580c'
  },
  service: {
    label: 'Jasa',
    icon: Wrench,
    color: '#d97706',
    textColor: '#d97706',
    bgAlpha: 'rgba(217, 119, 6, 0.10)',
    borderAlpha: 'rgba(217, 119, 6, 0.30)',
    badgeBg: 'rgba(217, 119, 6, 0.14)',
    badgeText: '#d97706'
  },
  digital: {
    label: 'Digital',
    icon: FileCode,
    color: '#7c3aed',
    textColor: '#7c3aed',
    bgAlpha: 'rgba(124, 58, 237, 0.10)',
    borderAlpha: 'rgba(124, 58, 237, 0.30)',
    badgeBg: 'rgba(124, 58, 237, 0.14)',
    badgeText: '#7c3aed'
  },
  fauna: {
    label: 'Hewan',
    icon: PawPrint,
    color: '#e11d48',
    textColor: '#e11d48',
    bgAlpha: 'rgba(225, 29, 72, 0.10)',
    borderAlpha: 'rgba(225, 29, 72, 0.30)',
    badgeBg: 'rgba(225, 29, 72, 0.14)',
    badgeText: '#e11d48'
  },
  plant: {
    label: 'Tanaman',
    icon: Sprout,
    color: '#059669',
    textColor: '#059669',
    bgAlpha: 'rgba(5, 150, 105, 0.10)',
    borderAlpha: 'rgba(5, 150, 105, 0.30)',
    badgeBg: 'rgba(5, 150, 105, 0.14)',
    badgeText: '#059669'
  },
  property: {
    label: 'Properti',
    icon: Building2,
    color: '#0891b2',
    textColor: '#0891b2',
    bgAlpha: 'rgba(8, 145, 178, 0.10)',
    borderAlpha: 'rgba(8, 145, 178, 0.30)',
    badgeBg: 'rgba(8, 145, 178, 0.14)',
    badgeText: '#0891b2'
  }
};

export function getAvailabilityStatusOptions(productType: ItemCategoryType = 'physical'): Array<{ value: string; label: string; desc: string }> {
  switch (productType) {
    case 'physical':
      return [
        { value: 'Tersedia', label: 'Tersedia (Ready Stock)', desc: 'Stok tersedia siap dikirim segera' },
        { value: 'Pre-Order', label: 'Pre-Order (PO)', desc: 'Produk dibuat / dipesan berdasarkan pesanan' },
        { value: 'Koleksi / Display', label: 'Koleksi / Display Only', desc: 'Hanya pajangan showcase, hubungi penjual' },
        { value: 'Habis Terjual', label: 'Habis Terjual (Sold Out)', desc: 'Stok barang saat ini sedang habis' }
      ];
    case 'food':
      return [
        { value: 'Tersedia', label: 'Tersedia (Ready / Siap Saji)', desc: 'Menu siap diolah & disajikan segera' },
        { value: 'Pre-Order', label: 'Pre-Order (PO / Pesan H-1)', desc: 'Pemesanan terjadwal (katering / hampers)' },
        { value: 'Habis Hari Ini', label: 'Habis Hari Ini (Sold Out)', desc: 'Porsi untuk hari ini telah habis' },
        { value: 'Musiman', label: 'Musiman (Seasonal Menu)', desc: 'Menu khusus periode / musim tertentu' }
      ];
    case 'service':
      return [
        { value: 'Buka Jadwal', label: 'Buka Jadwal (Tersedia)', desc: 'Menerima order & booking jadwal baru' },
        { value: 'Slot Penuh', label: 'Slot Penuh (Full Booked)', desc: 'Antrean pengerjaan penuh sementara' },
        { value: 'Pre-Order', label: 'Pre-Order (Jadwal Mendatang)', desc: 'Booking untuk minggu / bulan depan' },
        { value: 'Tutup Sementara', label: 'Tutup Sementara (Off Duty)', desc: 'Layanan sedang libur / cuti sementara' }
      ];
    case 'digital':
      return [
        { value: 'Tersedia', label: 'Tersedia (Instan Download)', desc: 'Link unduh / lisensi langsung dikirim' },
        { value: 'Pre-Order', label: 'Pre-Order (Coming Soon)', desc: 'Akses awal / pre-order produk digital' },
        { value: 'Batch Terbatas', label: 'Batch Terbatas (Limited Seat)', desc: 'Slot mentoring / kuota lisensi terbatas' },
        { value: 'Sedang Diperbarui', label: 'Sedang Diperbarui (Maintenance)', desc: 'File sedang revisi ke versi terbaru' }
      ];
    case 'property':
      return [
        { value: 'Tersedia', label: 'Tersedia (Available)', desc: 'Unit / tanah siap disurvey & ditransaksikan' },
        { value: 'Ter-Booking', label: 'Ter-Booking (Under Offer)', desc: 'Sudah ada tanda jadi / proses verifikasi' },
        { value: 'Terjual', label: 'Terjual (Sold Out)', desc: 'Properti telah resmi terjual / AJB' },
        { value: 'Tersewa', label: 'Tersewa (Leased)', desc: 'Unit sedang dalam masa sewa aktif' }
      ];
    case 'fauna':
      return [
        { value: 'Tersedia', label: 'Tersedia (Ready Stock)', desc: 'Satwa sehat siap dikirim / diadopsi' },
        { value: 'Pre-Order', label: 'Pre-Order (PO)', desc: 'Pemesanan indukan / inden varian khusus' },
        { value: 'Koleksi / Display', label: 'Koleksi / Display Only', desc: 'Maskot pameran / koleksi showcase' },
        { value: 'Habis Terjual', label: 'Habis Terjual (Telah Diadopsi)', desc: 'Satwa telah diadopsi / terjual' }
      ];
    case 'plant':
      return [
        { value: 'Ready Stock', label: 'Ready Stock (Tersedia)', desc: 'Tanaman segar siap kirim dari nursery' },
        { value: 'Pre-Order', label: 'Pre-Order (PO / Inden)', desc: 'Bibit dalam proses rawatan / semai' },
        { value: 'Koleksi / Display', label: 'Koleksi / Display Only', desc: 'Indukan kebun / display kontes' },
        { value: 'Habis Terjual', label: 'Habis Terjual (Sold Out)', desc: 'Stok tanaman saat ini kosong' }
      ];
    default:
      return [
        { value: 'Tersedia', label: 'Tersedia (Ready Stock)', desc: 'Stok item tersedia' },
        { value: 'Pre-Order', label: 'Pre-Order (PO)', desc: 'Pemesanan terlebih dahulu' },
        { value: 'Koleksi / Display', label: 'Koleksi / Display Only', desc: 'Hanya pajangan showcase' },
        { value: 'Habis Terjual', label: 'Habis Terjual (Sold Out)', desc: 'Stok tidak tersedia' }
      ];
  }
}

export const getInitialCrudForm = (type: ItemCategoryType = 'physical') => {
  const typeConfig = getItemTypeFormConfig(type);
  const statusOptions = getAvailabilityStatusOptions(type);

  return {
    is_active: true,
    name: '',
    scientific_name: '',
    class: typeConfig.defaultCategory,
    habitat: 'General',
    diet: '',
    conservation_status: statusOptions[0].value,
    price: 0,
    min_order: 1,
    max_order: '' as string | number,
    video_url: '',
    is_shipping_available: true,
    description: '',
    image_url: '',
    native_region: '',
    lifespan: '',
    weight: '',
    shipping_terms: '',
    warranty_info: '',
    shipping_coverage: typeConfig.deliveryOptions[0] || 'Bisa Kirim se-Indonesia',
    purchase_links: [] as { platform: string, url: string }[],
    enable_wa_rekber: true,
    enable_wa_direct: true,
    whatsapp_contact_id: 'default',
    product_type: type,
    attributes: {
      condition: 'Baru' as 'Baru' | 'Bekas' | 'Refurbished',
      weight: 100,
      brand: '',
      variant: '',
      file_format: 'PDF',
      file_size: '10 MB',
      license_type: 'Lisensi Personal',
      duration: '1 Sesi / 1 Jam',
      service_location: 'Datang ke Toko',
      service_area: '',
      transaction_type: 'Dijual' as 'Dijual' | 'Disewakan (Tahunan)' | 'Disewakan (Bulanan)',
      certificate: 'SHM (Sertifikat Hak Milik)',
      land_area: '120',
      building_area: '90',
      bedrooms: 3,
      bathrooms: 2,
      floors: '2 Lantai',
      electricity: '2200 VA',
      water_source: 'PDAM & Sumur Bor',
      furnishing: 'Semi-Furnished',
      carport: '1 Mobil',
      facing: 'Timur',
      property_location: 'BSD City, Tangerang Selatan',
      facilities: 'One Gate System, Keamanan 24 Jam, Taman Bermain, Akses Jalan 2 Mobil',
      halal_status: 'Bersertifikat Halal Resmi (BPJPH / MUI)',
      portion_size: '',
      prep_time: '',
      storage_temp: 'Suhu Ruang',
      expired_info: '',
      sunlight: 'Partial Sun (Teduh Terang)',
      watering: 'Sedang (2-3 Hari Sekali)',
      planting_medium: 'Tanah Subur & Kompos',
      plant_size: 'Tinggi 25-35 cm',
      protection_status: 'Non-Dilindungi (Aman Diperjualbelikan)',
      delivery_condition: 'Kirim Bersama Pot & Media Tanam'
    }
  };
};

export interface Fauna {
  id: number
  name: string
  scientific_name: string
  class: string
  habitat: string
  diet: string
  conservation_status: string
  price: number
  min_order?: number
  max_order?: number | null
  video_url: string | null
  is_shipping_available: boolean
  description: string
  image_url: string
  product_type?: ItemCategoryType
  attributes?: {
    condition?: 'Baru' | 'Bekas' | 'Refurbished'
    weight?: number
    brand?: string
    variant?: string
    file_format?: string
    file_size?: string
    license_type?: string
    duration?: string
    service_location?: string
    service_area?: string
    transaction_type?: string
    certificate?: string
    land_area?: string | number
    building_area?: string | number
    bedrooms?: number
    bathrooms?: number
    floors?: string | number
    electricity?: string
    water_source?: string
    furnishing?: string
    carport?: string
    facing?: string
    property_location?: string
    facilities?: string
    halal_status?: string
    sunlight?: string
    watering?: string
    planting_medium?: string
    plant_size?: string
    protection_status?: string
    delivery_condition?: string
    enable_wa_rekber?: boolean
    enable_wa_direct?: boolean
    [key: string]: any
  }
  detailed_info?: {
    native_region?: string
    lifespan?: string
    weight?: string
    shipping_terms?: string
    warranty_info?: string
    shipping_coverage?: string
    images?: string[]
    purchase_links?: Array<{ platform: string, url: string }>
    enable_wa_rekber?: boolean
    enable_wa_direct?: boolean
    [key: string]: any
  }
}

export interface TicketAttachment {
  id?: number | string;
  file_url: string;
  storage_key?: string;
  file_name: string;
  file_size?: number;
  file_type?: string;
  blob_url?: string;
  blobUrl?: string;
}

export interface TicketMessage {
  id: string | number;
  sender: 'user' | 'support' | 'agent' | 'system';
  sender_name?: string;
  message: string;
  timestamp?: string;
  created_at?: string;
  read_at?: string | null;
  attachments?: TicketAttachment[];
}

export interface SupportTicket {
  id: string | number;
  ticket_number?: string;
  store_id?: number | null;
  store_slug?: string;
  store?: {
    id: number;
    name: string;
    slug: string;
    plan?: string;
    logo?: string;
  } | null;
  subject: string;
  category: string;
  priority: string;
  status: string;
  created_at: string;
  updated_at: string;
  last_message_at?: string;
  raw_updated_at?: string;
  raw_last_message_at?: string;
  unread_count?: number;
  has_unread?: boolean;
  messages: TicketMessage[];
  rating?: number;
  rating_comment?: string;
  rated_at?: string;
  sla_due_at?: string;
  sla_breached?: boolean;
}

export const getChatFirstName = (name?: string, fallback = 'Pengelola'): string => {
  if (!name) return fallback;
  const trimmed = name.trim();
  if (!trimmed) return fallback;

  // 1. Ambil kata pertama sebelum spasi
  let first = trimmed.split(/\s+/)[0];

  // 2. Jika mengandung separator email (@, ., _, -), ambil segmen pertama
  if (first.includes('@')) {
    first = first.split('@')[0];
  }
  if (first.includes('.') || first.includes('_') || first.includes('-')) {
    const subParts = first.split(/[._\-+]/).filter(Boolean);
    if (subParts.length > 0) {
      first = subParts[0];
    }
  }

  // 3. Hapus angka di belakang jika menyisakan nama valid (misal: "Josericardo 66" / "Josericardo66" -> "Josericardo")
  const lettersOnly = first.replace(/\d+$/, '');
  if (lettersOnly.length >= 2) {
    first = lettersOnly;
  }

  return first.charAt(0).toUpperCase() + first.slice(1);
};

export const formatDisplayPrice = (val: number | string): string => {
  return formatCatalogPrice(val);
};

export const renderLandingItemSubtitle = (item: any): string => {
  if (!item) return '';
  const pType = item.product_type;
  if (pType === 'digital') {
    return `${item.attributes?.file_format ? item.attributes.file_format + ' • ' : ''}${item.attributes?.file_size || 'Digital File'}${item.attributes?.license_type ? ' • ' + item.attributes.license_type : ''}`;
  }
  if (pType === 'physical') {
    return `${item.attributes?.brand ? item.attributes.brand + ' • ' : ''}${item.attributes?.weight ? item.attributes.weight + 'g' : (item.attributes?.material || 'Produk Fisik')}`;
  }
  if (pType === 'service') {
    return `Durasi: ${item.attributes?.duration || '1 Sesi'}${item.attributes?.service_location ? ' • ' + item.attributes.service_location : ''}`;
  }
  if (pType === 'food') {
    return `Exp: ${item.attributes?.expired_info || '7 Hari'}${item.attributes?.storage_temp ? ' • ' + item.attributes.storage_temp : ''}`;
  }
  if (pType === 'property') {
    return `${item.attributes?.transaction_type || 'Dijual'} • ${item.attributes?.certificate || 'SHM'}${item.attributes?.land_area ? ' • LT ' + item.attributes.land_area + 'm²' : ''}${item.attributes?.building_area ? ' • LB ' + item.attributes.building_area + 'm²' : ''}`;
  }
  if (pType === 'plant') {
    return `${item.attributes?.sunlight ? item.attributes.sunlight + ' • ' : ''}${item.attributes?.watering ? item.attributes.watering + ' • ' : ''}${item.scientific_name && item.scientific_name !== 'N/A' ? item.scientific_name : item.class}`;
  }
  // fauna
  return `${item.habitat ? item.habitat + ' • ' : ''}${item.detailed_info?.native_region ? item.detailed_info.native_region + ' • ' : ''}${item.scientific_name && item.scientific_name !== 'N/A' ? item.scientific_name : (item.class || 'Satwa')}`;
};

export const generateLandingWAMessage = (item: any): string => {
  if (!item) return '';
  const pType = item.product_type || 'physical';
  const name = item.name || item.title || 'Produk';
  const price = formatDisplayPrice(item.price);
  const merchant = item.merchant || 'Admin';

  if (pType === 'property') {
    const trx = item.attributes?.transaction_type || 'Dijual';
    return `Halo *${merchant}*, saya tertarik dengan listing properti berikut:\n*${name}* (${trx} - Harga: ${price})\n\nMohon informasi detail mengenai legalitas/dokumen serta ketersediaan jadwal untuk survey lokasi langsung. Terima kasih.`;
  }
  if (pType === 'service') {
    return `Halo *${merchant}*, saya tertarik untuk berkonsultasi & memesan layanan jasa berikut:\n*${name}* (Tarif: ${price})\n\nBerikut ringkasan kebutuhan / kendala saya: [...]\nMohon info mengenai estimasi waktu dan ketersediaan jadwal pengerjaan. Terima kasih.`;
  }
  if (pType === 'food') {
    return `Halo *${merchant}*, saya ingin memesan menu kuliner berikut:\n*${name}* (Harga: ${price})\n\nJumlah Pesanan: [1 Porsi]\nCatatan / Level Pedas / Varian: [...]\nAlamat Pengiriman (jika pesan antar): [...]\nMohon info ketersediaan menu dan total estimasi pengiriman. Terima kasih.`;
  }
  if (pType === 'digital') {
    return `Halo *${merchant}*, saya ingin membeli produk digital berlisensi resmi berikut:\n*${name}* (Harga: ${price})\n\nMohon instruksi pembayaran dan link pengiriman file digital resminya. Terima kasih.`;
  }
  if (pType === 'fauna') {
    return `Halo *${merchant}*, saya tertarik membeli / mengadopsi satwa berikut:\n*${name}* (Harga: ${price})\n\nMohon info ketersediaan, kondisi kesehatan, dan opsi pengiriman bergaransi hidup. Terima kasih.`;
  }
  if (pType === 'plant') {
    return `Halo *${merchant}*, saya tertarik membeli tanaman hias berikut:\n*${name}* (Harga: ${price})\n\nMohon info ketersediaan stok, kondisi tanaman, dan panduan pengiriman amannya. Terima kasih.`;
  }
  return `Halo *${merchant}*, saya tertarik untuk membeli *${name}* (Harga: ${price})\n\nJumlah Pesanan: [1 Pcs]\nVarian / Ukuran / Warna: [...]\nAlamat Pengiriman: [...]\nMohon info ketersediaan stok & ongkos kirim. Terima kasih.`;
};

export const generateLandingRekberMessage = (item: any): string => {
  if (!item) return '';
  const name = item.name || item.title || 'Produk';
  const price = formatDisplayPrice(item.price);
  const merchant = item.merchant || 'Admin';
  return `Halo *${merchant}*, saya ingin memesan produk berikut melalui Rekening Bersama Syariah Catavor:\n\n*Produk:* ${name}\n*Nominal:* ${price}\n\nSaya ingin bertransaksi secara aman menggunakan proteksi Rekber Syariah agar pesanan terverifikasi dan dana aman hingga produk/layanan diterima. Mohon bantuannya untuk dibuatkan transaksi bersama. Terima kasih.`;
};

export const ABOUT_ICONS_OPTIONS = [
  { key: 'shield', label: 'Garansi / Keamanan' },
  { key: 'lock', label: 'Transaksi / Terpercaya' },
  { key: 'message', label: 'Konsultasi / Chat' },
  { key: 'heart', label: 'Kesehatan / Kasih Sayang' },
  { key: 'truck', label: 'Pengiriman / Delivery' },
  { key: 'sparkles', label: 'Kualitas / Premium' },
  { key: 'star', label: 'Rekomendasi / Terbaik' },
  { key: 'compass', label: 'Eksplorasi / Visi' }
];

export const renderAboutIcon = (key: string, size = 20, color = 'var(--primary)') => {
  switch (key) {
    case 'shield': return <ShieldCheck size={size} style={{ color }} />;
    case 'lock': return <Lock size={size} style={{ color }} />;
    case 'message': return <MessageCircle size={size} style={{ color }} />;
    case 'heart': return <Heart size={size} style={{ color }} />;
    case 'truck': return <Truck size={size} style={{ color }} />;
    case 'sparkles': return <Sparkles size={size} style={{ color }} />;
    case 'star': return <Star size={size} style={{ color }} />;
    case 'compass': return <Compass size={size} style={{ color }} />;
    default: return <Compass size={size} style={{ color }} />;
  }
};

export const SOCIAL_MEDIA_OPTIONS = [
  { key: 'Instagram', label: 'Instagram' },
  { key: 'Facebook', label: 'Facebook' },
  { key: 'TikTok', label: 'TikTok' },
  { key: 'Youtube', label: 'YouTube' },
  { key: 'Twitter', label: 'Twitter / X' },
  { key: 'LinkedIn', label: 'LinkedIn' },
  { key: 'Telegram', label: 'Telegram' }
];

export const getPlatformBrandColor = (platform: string) => {
  switch (platform) {
    case 'Instagram': return '#e1306c';
    case 'Facebook': return '#1877f2';
    case 'TikTok': return '#00f2fe';
    case 'Youtube':
    case 'YouTube': return '#ff0000';
    case 'Twitter':
    case 'X': return '#38bdf8';
    case 'LinkedIn': return '#0a66c2';
    case 'Telegram': return '#24a1de';
    default: return 'var(--primary)';
  }
};

export const renderSocialIcon = (platform: string, size = 18, color = 'currentColor') => {
  switch (platform) {
    case 'Instagram':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      );
    case 'Facebook':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
        </svg>
      );
    case 'TikTok':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
        </svg>
      );
    case 'Youtube':
    case 'YouTube':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46a2.78 2.78 0 0 0-1.95 1.96A29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.95 1.96C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.96A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z" />
          <polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" />
        </svg>
      );
    case 'Twitter':
    case 'X':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
        </svg>
      );
    case 'LinkedIn':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
          <rect x="2" y="9" width="4" height="12" />
          <circle cx="4" cy="4" r="2" />
        </svg>
      );
    case 'Telegram':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="22" y1="2" x2="11" y2="13" />
          <polygon points="22 2 15 22 11 13 2 9 22 2" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      );
  }
};

export const safeHref = (url?: string): string => {
  if (!url || typeof url !== 'string') return '#';
  const trimmed = url.trim();
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return '#';
  }
  if (!trimmed.includes('://') && !lower.startsWith('mailto:') && !lower.startsWith('tel:') && !trimmed.startsWith('/') && !trimmed.startsWith('#')) {
    return `https://${trimmed}`;
  }
  return trimmed;
};

export const renderStoreLogo = (logoUrl: string | undefined, className = '', size = 24, style = {}) => {
  const mergedStyle = { ...style, flexShrink: 0 };
  if (logoUrl) {
    return (
      <img 
        src={logoUrl} 
        className={className} 
        alt="Logo" 
        style={{ 
          height: `${size}px`, 
          width: 'auto', 
          maxWidth: '150px', 
          objectFit: 'contain', 
          borderRadius: '4px',
          ...mergedStyle 
        }} 
      />
    );
  }
  return null;
};

export interface ShopSettings {
  plan?: string
  has_verified_badge?: boolean
  slug?: string
  enable_wa_direct?: boolean
  enable_wa_rekber?: boolean
  whatsapp_number: string
  store_slogan: string
  promo_banner?: string
  about_title?: string
  about_slogan?: string
  about_description?: string
  about_cards?: string
  about_location?: string
  about_hours?: string
  show_hours?: boolean
  about_disclaimer?: string
  social_links?: string
  official_website?: string
  store_title?: string
  store_logo_url?: string
  store_theme?: string
  timezone?: string
  last_activity_at?: string
  dormancy_status?: string
  suspension_reason?: string
  dormancy_suspended_at?: string
  is_suspended?: boolean
  is_blacklisted?: boolean
  default_is_comments_enabled?: string
  default_require_comment_approval?: string
  default_require_comment_email?: string
  default_verify_comment_email_domain?: string
  payment_bank_name?: string
  payment_bank_account?: string
  payment_bank_holder?: string
  payment_qris_image?: string
  master_coupons?: string
  payment_system_mode?: string
  payment_maintenance_title?: string
  payment_maintenance_message?: string
  payment_aulaa_channel_qris?: string
  payment_aulaa_channel_va?: string
  payment_aulaa_channel_ewallet?: string
  payment_aulaa_channel_cc?: string
  payment_qris_manual_merchant?: string
  payment_qris_manual_image?: string
  aulaa_api_key?: string
  aulaa_base_url?: string
  aulaa_webhook_secret?: string
}

export interface DaySchedule {
  open: string;
  close: string;
  status: 'open' | 'closed';
}

export interface OperationalHoursData {
  mode: 'everyday' | 'weekdays_weekends' | 'custom' | 'manual';
  timezone: string; // 'WIB' | 'WITA' | 'WIT'
  display_text?: string;
  manual_text?: string;
  everyday?: DaySchedule;
  weekdays?: DaySchedule;
  weekends?: DaySchedule;
  days?: Record<string, DaySchedule>;
}

export const INDO_DAYS_LIST = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'] as const;

export const DEFAULT_OPERATIONAL_HOURS: OperationalHoursData = {
  mode: 'everyday',
  timezone: 'WIB',
  everyday: { open: '08:00', close: '21:00', status: 'open' },
  weekdays: { open: '08:00', close: '21:00', status: 'open' },
  weekends: { open: '09:00', close: '22:00', status: 'open' },
  days: {
    'Senin': { open: '08:00', close: '21:00', status: 'open' },
    'Selasa': { open: '08:00', close: '21:00', status: 'open' },
    'Rabu': { open: '08:00', close: '21:00', status: 'open' },
    'Kamis': { open: '08:00', close: '21:00', status: 'open' },
    'Jumat': { open: '08:00', close: '21:00', status: 'open' },
    'Sabtu': { open: '09:00', close: '22:00', status: 'open' },
    'Minggu': { open: '09:00', close: '22:00', status: 'open' },
  }
};

export function parseOperationalHours(raw?: string): OperationalHoursData {
  if (!raw || !raw.trim()) {
    return DEFAULT_OPERATIONAL_HOURS;
  }

  const str = raw.trim();

  // Try JSON parse first
  if (str.startsWith('{')) {
    try {
      const parsed = JSON.parse(str);
      if (parsed && typeof parsed === 'object' && parsed.mode) {
        return {
          ...DEFAULT_OPERATIONAL_HOURS,
          ...parsed,
          days: { ...DEFAULT_OPERATIONAL_HOURS.days, ...(parsed.days || {}) }
        };
      }
    } catch (e) {
      // ignore & fallback
    }
  }

  // Regex string fallback
  const timeMatch = str.match(/(\d{1,2}[:.]\d{2})\s*[-–s\/d]+\s*(\d{1,2}[:.]\d{2})/);
  const tzMatch = str.match(/(WIB|WITA|WIT)/i);
  const timezone = tzMatch ? tzMatch[1].toUpperCase() : 'WIB';

  if (timeMatch) {
    const open = timeMatch[1].replace('.', ':').padStart(5, '0');
    const close = timeMatch[2].replace('.', ':').padStart(5, '0');
    return {
      mode: 'manual',
      timezone,
      manual_text: str,
      display_text: str,
      everyday: { open, close, status: 'open' },
      weekdays: { open, close, status: 'open' },
      weekends: { open, close, status: 'open' },
      days: {
        'Senin': { open, close, status: 'open' },
        'Selasa': { open, close, status: 'open' },
        'Rabu': { open, close, status: 'open' },
        'Kamis': { open, close, status: 'open' },
        'Jumat': { open, close, status: 'open' },
        'Sabtu': { open, close, status: 'open' },
        'Minggu': { open, close, status: 'open' },
      }
    };
  }

  return {
    mode: 'manual',
    timezone: 'WIB',
    manual_text: str,
    display_text: str,
    everyday: { open: '08:00', close: '21:00', status: 'open' },
    weekdays: { open: '08:00', close: '21:00', status: 'open' },
    weekends: { open: '08:00', close: '21:00', status: 'open' },
    days: DEFAULT_OPERATIONAL_HOURS.days
  };
}

export function formatPhoneNumber(phone: string | null | undefined): string {
  if (!phone) return '';
  const str = phone.trim();
  if (!str) return '';

  const digits = str.replace(/\D/g, '');
  if (!digits) return str;

  if (digits.startsWith('62')) {
    const main = digits.slice(2);
    const chunks = main.match(/.{1,4}/g) || [];
    return `+62 ${chunks.join(' ')}`;
  }

  if (digits.startsWith('0')) {
    const chunks = digits.match(/.{1,4}/g) || [];
    return chunks.join(' ');
  }

  const chunks = digits.match(/.{1,4}/g) || [];
  return (str.startsWith('+') ? '+' : '') + chunks.join(' ');
}

export interface WAContactItem {
  id: string;
  label: string;
  number: string;
  is_default?: boolean;
  use_for_storefront?: boolean;
}

export function parseWAContacts(raw: string | null | undefined): WAContactItem[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed
          .map((item: any, idx: number) => ({
            id: String(item.id || `wa_${idx + 1}`),
            label: item.label || item.name || (idx === 0 ? 'WhatsApp Utama' : `WhatsApp CS ${idx + 1}`),
            number: String(item?.number ?? item?.phone ?? item?.whatsapp ?? '').trim(),
            is_default: Boolean(item.is_default ?? (idx === 0)),
            use_for_storefront: Boolean(item.use_for_storefront ?? (idx === 0))
          }))
          .filter(item => item.number !== '');
      }
    } catch {}
  }

  if (trimmed.includes(',')) {
    const parts = trimmed.split(',').map(p => p.trim()).filter(Boolean);
    return parts.map((num, idx) => ({
      id: `wa_${idx + 1}`,
      label: idx === 0 ? 'WhatsApp Utama' : `WhatsApp CS ${idx + 1}`,
      number: num,
      is_default: idx === 0,
      use_for_storefront: idx === 0
    }));
  }

  return [{
    id: 'wa_main',
    label: 'WhatsApp Utama',
    number: trimmed,
    is_default: true,
    use_for_storefront: true
  }];
}

export interface ResolvedWAContact {
  id: string;
  label: string;
  number: string;
  cleanNumber: string;
  isDefault: boolean;
}

export function getStorefrontDefaultWA(contacts: WAContactItem[], fallbackRaw?: string | null): ResolvedWAContact {
  const list = contacts && contacts.length > 0 ? contacts : parseWAContacts(fallbackRaw);
  if (!list || list.length === 0) {
    return { id: 'default', label: 'WhatsApp', number: '', cleanNumber: '', isDefault: false };
  }

  let chosen = list.find(c => c.use_for_storefront);
  if (!chosen) chosen = list.find(c => c.is_default);
  if (!chosen) chosen = list[0];

  const clean = (chosen.number || '').replace(/\D/g, '');
  return {
    id: chosen.id,
    label: chosen.label || 'WhatsApp Official',
    number: chosen.number,
    cleanNumber: clean,
    isDefault: true
  };
}

export function resolveProductWAContact(
  item: any,
  contacts: WAContactItem[],
  fallbackRaw?: string | null
): ResolvedWAContact {
  const list = contacts && contacts.length > 0 ? contacts : parseWAContacts(fallbackRaw);
  if (!list || list.length === 0) {
    return { id: 'default', label: 'WhatsApp', number: '', cleanNumber: '', isDefault: false };
  }

  const targetId = item?.detailed_info?.whatsapp_contact_id || item?.attributes?.whatsapp_contact_id;
  if (targetId && targetId !== 'default') {
    const matched = list.find(c => c.id === targetId);
    if (matched) {
      const clean = (matched.number || '').replace(/\D/g, '');
      if (clean) {
        return {
          id: matched.id,
          label: matched.label || 'WhatsApp CS',
          number: matched.number,
          cleanNumber: clean,
          isDefault: Boolean(matched.is_default || matched.use_for_storefront)
        };
      }
    }
  }

  return getStorefrontDefaultWA(list, fallbackRaw);
}

export function buildWALink(phoneNumber: string, messageText: string): string {
  const cleanNumber = phoneNumber.replace(/\D/g, '');
  if (!cleanNumber) return '#';
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(messageText)}`;
}
