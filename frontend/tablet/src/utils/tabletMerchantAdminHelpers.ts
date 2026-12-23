import type React from 'react';
import { Package, Utensils, FileCode, Wrench, Sprout, PawPrint, Building2, Car } from 'lucide-react';

export const resolveProofImageUrl = (order: any, _token?: string | null): string => {
  if (!order) return '';
  const raw = (order.payment_proof_url || order.proof_url || '').trim();
  const identifier = order.id || order.order_number;
  if (identifier && (raw || order._isHydrating)) {
    return `/api/subscription/orders/${encodeURIComponent(String(identifier))}/proof`;
  }
  if (raw && (raw.startsWith('blob:') || raw.startsWith('data:image/'))) {
    return raw;
  }
  return '';
};

export type ItemCategoryType = 'physical' | 'food' | 'service' | 'digital' | 'fauna' | 'property' | 'plant' | 'automotive';

export const DEFAULT_MASTER_CATEGORIES: Record<ItemCategoryType, string[]> = {
  physical: ['Pakaian & Fashion', 'Aksesoris & Gadget', 'Elektronik & Komputer', 'Perlengkapan Rumah', 'Kerajinan & Kriya', 'Koleksi & Hobi', 'Lainnya'],
  food: ['Makanan Utama (Main Course)', 'Dessert & Manisan', 'Minuman & Olahan Kopi', 'Camilan & Kudapan (Appetizer)', 'Bakery, Roti & Pastry', 'Makanan Beku (Frozen)', 'Paket Hemat & Bundling', 'Lainnya'],
  service: ['Perawatan & Grooming', 'Servis & Reparasi', 'Desain Grafis & Kreatif', 'Fotografi & Videografi', 'Kursus & Pelatihan', 'Konsultasi & Jasa Ahli', 'Kebersihan & Maintenance', 'Transportasi, Towing & Logistik', 'Rental & Sewa', 'Lainnya'],
  digital: ['E-Book & PDF', 'Template Dokumen & Notion', 'Desain Grafis & UI Kit', 'Source Code & Script', 'Audio & Musik', 'Preset & Filter', 'Video & Aset 3D', 'Lisensi Software', 'Lainnya'],
  fauna: ['Ikan Hias', 'Reptil & Amfibi', 'Burung & Unggas', 'Mamalia Kecil', 'Kucing & Anjing', 'Invertebrata & Serangga', 'Lainnya'],
  property: ['Rumah Tinggal (Landed House)', 'Apartemen & Kondominium', 'Tanah & Kavling', 'Ruko & Komersial', 'Villa & Resort', 'Gudang & Pabrik', 'Kost & Kontrakan', 'Lainnya'],
  plant: ['Tanaman Hias Daun', 'Tanaman Bunga & Anggrek', 'Bibit Buah & Pohon', 'Kaktus & Sukulen', 'Bonsai & Tanaman Seni', 'Tanaman Herbal & Rempah', 'Aquascape & Tanaman Air', 'Lainnya'],
  automotive: ['Mobil Bekas', 'Mobil Baru', 'Motor Bekas', 'Motor Baru', 'Kendaraan Listrik (EV)', 'Kendaraan Niaga & Pickup', 'Truk, Bus & Alat Berat', 'Sepeda & ATV', 'Lainnya']
};

export const MASTER_CATEGORY_DEFINITIONS: Array<{ id: ItemCategoryType; label: string; desc: string; icon: React.ComponentType<{ size?: number | string; color?: string; style?: React.CSSProperties }>; color: string }> = [
  { id: 'physical', label: 'Barang Fisik', desc: 'Produk ritel fisik, pakaian, fashion, elektronik, kerajinan, dan perlengkapan umum', icon: Package, color: 'var(--primary, #1d4ed8)' },
  { id: 'food', label: 'Menu Kuliner (F&B)', desc: 'Makanan siap santap, minuman segar, camilan, bakery, frozen food, dan katering', icon: Utensils, color: 'var(--status-orange-text, #9a3412)' },
  { id: 'digital', label: 'Item Digital', desc: 'E-book, template dokumen, source code, video materi, dan lisensi software', icon: FileCode, color: 'var(--status-purple-text, #6d28d9)' },
  { id: 'service', label: 'Jasa & Layanan', desc: 'Jasa konsultasi, perbaikan/servis, desain kreatif, kursus, dan pengerjaan ahli', icon: Wrench, color: 'var(--status-warning-text, #92400e)' },
  { id: 'plant', label: 'Tanaman & Bibit', desc: 'Tanaman hias, bunga anggrek, bibit buah, kaktus, sukulen, bonsai, dan media tanam', icon: Sprout, color: 'var(--status-success-text, #065f46)' },
  { id: 'fauna', label: 'Hewan', desc: 'Hewan peliharaan, ikan hias, reptil, amfibi, burung, mamalia, dan serangga hidup', icon: PawPrint, color: 'var(--status-danger-text, #b91c1c)' },
  { id: 'property', label: 'Properti & Aset', desc: 'Rumah tinggal, apartemen, tanah kavling, ruko, ruang usaha, dan villa', icon: Building2, color: 'var(--status-info-text, #0369a1)' },
  { id: 'automotive', label: 'Otomotif', desc: 'Mobil, motor, EV, kendaraan niaga, alat berat, dan unit otomotif lainnya', icon: Car, color: 'var(--status-info-text, #1d4ed8)' }
];

export interface CatalogTypeOption {
  id: string;
  name: string;
  categoryBadge: string;
  tagline: string;
  formHighlights: string;
  icon: React.ComponentType<{ size?: number | string; color?: string; style?: React.CSSProperties }>;
  color: string;
  bgColor: string;
  borderColor: string;
  defaultUnit: string;
}

export const CATALOG_TYPE_OPTIONS: CatalogTypeOption[] = [
  {
    id: 'physical',
    name: 'Barang Fisik',
    categoryBadge: 'Produk Fisik',
    tagline: 'Pakaian, Aksesoris, Gadget, Kerajinan, & Produk Fisik.',
    formHighlights: 'Kondisi, Berat, Bahan, Dimensi, Merek, Varian',
    icon: Package,
    color: 'var(--primary, #1d4ed8)',
    bgColor: 'rgba(37, 99, 235, 0.12)',
    borderColor: 'rgba(37, 99, 235, 0.28)',
    defaultUnit: 'Pcs'
  },
  {
    id: 'food',
    name: 'Menu Kuliner (F&B)',
    categoryBadge: 'Kuliner & F&B',
    tagline: 'Restoran, Kafe, Bakery, Katering, Camilan & Minuman Olahan.',
    formHighlights: 'Porsi, Sertifikasi Halal, Level Rasa, Suhu Simpan',
    icon: Utensils,
    color: 'var(--status-orange-text, #9a3412)',
    bgColor: 'rgba(234, 88, 12, 0.12)',
    borderColor: 'rgba(234, 88, 12, 0.28)',
    defaultUnit: 'Porsi / Pack'
  },
  {
    id: 'digital',
    name: 'Item Digital',
    categoryBadge: 'File & Lisensi',
    tagline: 'E-book, Template Desain, File PDF, Source Code, Lisensi & Unduhan.',
    formHighlights: 'Format File, Ukuran File, & Tipe Lisensi',
    icon: FileCode,
    color: 'var(--status-purple-text, #6d28d9)',
    bgColor: 'rgba(124, 58, 237, 0.12)',
    borderColor: 'rgba(124, 58, 237, 0.28)',
    defaultUnit: 'Lisensi'
  },
  {
    id: 'service',
    name: 'Jasa & Layanan',
    categoryBadge: 'Jasa & Sesi',
    tagline: 'Grooming, Desain, Servis, Kursus, Salon, Konsultan & Reparasi.',
    formHighlights: 'Estimasi Durasi, Metode Layanan, & Area Jangkauan',
    icon: Wrench,
    color: 'var(--status-warning-text, #92400e)',
    bgColor: 'rgba(217, 119, 6, 0.12)',
    borderColor: 'rgba(217, 119, 6, 0.28)',
    defaultUnit: 'Sesi'
  },
  {
    id: 'plant',
    name: 'Tanaman & Bibit',
    categoryBadge: 'Tanaman & Florist',
    tagline: 'Tanaman Hias, Bibit Buah, Aroid, Sukulen, Florist & Nursery.',
    formHighlights: 'Kebutuhan Cahaya, Frekuensi Siram, Media Tanam, Ukuran',
    icon: Sprout,
    color: 'var(--status-success-text, #065f46)',
    bgColor: 'rgba(5, 150, 105, 0.12)',
    borderColor: 'rgba(5, 150, 105, 0.28)',
    defaultUnit: 'Pot / Bibit'
  },
  {
    id: 'fauna',
    name: 'Hewan',
    categoryBadge: 'Hewan',
    tagline: 'Pet Shop, Reptil, Burung, Ikan Hias, Aquascape, & Mamalia.',
    formHighlights: 'Nama Latin, Habitat, Pakan, Ukuran, Berat, Usia',
    icon: PawPrint,
    color: 'var(--status-danger-text, #b91c1c)',
    bgColor: 'rgba(225, 29, 72, 0.12)',
    borderColor: 'rgba(225, 29, 72, 0.28)',
    defaultUnit: 'Ekor'
  },
  {
    id: 'property',
    name: 'Properti & Real Estate',
    categoryBadge: 'Properti & Lahan',
    tagline: 'Rumah Tinggal, Ruko, Tanah Kavling, Villa, Apartemen & Sewa.',
    formHighlights: 'Tipe Transaksi, Sertifikat SHM, Luas Tanah/Bangunan, KT/KM',
    icon: Building2,
    color: 'var(--status-info-text, #0369a1)',
    bgColor: 'rgba(8, 145, 178, 0.12)',
    borderColor: 'rgba(8, 145, 178, 0.28)',
    defaultUnit: 'Unit'
  },
  {
    id: 'automotive',
    name: 'Otomotif',
    categoryBadge: 'Otomotif & Kendaraan',
    tagline: 'Mobil, Motor, EV, Niaga, Truk, Alat Berat & Unit Lainnya.',
    formHighlights: 'Field Opsional: Tahun, KM, Transmisi, Bahan Bakar, Surat & Lokasi',
    icon: Car,
    color: '#2563eb',
    bgColor: 'rgba(37, 99, 235, 0.12)',
    borderColor: 'rgba(37, 99, 235, 0.28)',
    defaultUnit: 'Unit'
  }
];

export const tabletInputStyle: React.CSSProperties = {
  width: '100%',
  minHeight: '44px',
  padding: '0.55rem 0.85rem',
  borderRadius: '0.5rem',
  backgroundColor: 'var(--bg-card)',
  border: '1px solid var(--border-light)',
  color: 'var(--text-primary)',
  fontSize: '0.85rem',
  outline: 'none',
  boxSizing: 'border-box'
};

export type TabletMerchantTab =
  | 'items'
  | 'categories'
  | 'analytics'
  | 'ads'
  | 'subscription'
  | 'settings'
  | 'profile'
  | 'audit_logs'
  | 'notifications'
  | 'help'
  | 'policies'
  | 'share';
