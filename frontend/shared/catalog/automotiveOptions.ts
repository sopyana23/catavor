/**
 * Single source of truth for global automotive catalog options & label helpers
 * across Mobile, Tablet, and Desktop.
 */

export const AUTOMOTIVE_VEHICLE_TYPE_OPTIONS = [
  'Mobil',
  'Motor',
  'Kendaraan Listrik (EV)',
  'Kendaraan Niaga & Pickup',
  'Truk & Bus',
  'Alat Berat',
  'Sepeda & ATV',
  'Lainnya',
] as const;

export const AUTOMOTIVE_TRANSACTION_OPTIONS = [
  'Jual (Cash)',
  'Jual & Kredit',
  'Over Kredit',
  'Sewa / Rental',
  'Pre-Order / Indent',
] as const;

export const AUTOMOTIVE_CONDITION_OPTIONS = [
  'Baru (Brand New)',
  'Bekas (Used)',
  'Reconditioned / Restorasi',
] as const;

export const AUTOMOTIVE_TRANSMISSION_OPTIONS = [
  'Manual (MT)',
  'Otomatis (AT)',
  'CVT',
  'Dual Clutch (DCT)',
  'Single Speed (EV)',
] as const;

export const AUTOMOTIVE_FUEL_OPTIONS = [
  'Bensin',
  'Diesel',
  'Hybrid',
  'Listrik (EV)',
  'Plug-in Hybrid (PHEV)',
] as const;

export const AUTOMOTIVE_STNK_OPTIONS = [
  'Hidup / Aktif',
  'Mati / Telat',
  'Proses Balik Nama',
  'Tanpa Surat (Off-road / Koleksi)',
] as const;

export const AUTOMOTIVE_BPKB_OPTIONS = [
  'Tangan Pertama (Asli)',
  'Tangan Kedua+',
  'Di Leasing (Over Kredit)',
  'Faktur / CBU',
  'Tidak Ada',
] as const;

export const AUTOMOTIVE_PRICE_UNIT_OPTIONS = [
  'Per Jam',
  'Per 12 Jam',
  'Per Hari',
  'Per Minggu',
  'Per Bulan',
  'Mulai Dari',
] as const;

export const AUTOMOTIVE_RENTAL_SCHEME_OPTIONS = [
  'Lepas Kunci',
  'Dengan Supir',
  'All-In (Supir + BBM)',
  'Fleksibel (Lepas Kunci / Dengan Supir)',
] as const;

export const AUTOMOTIVE_DEFAULT_CATEGORIES = [
  'Mobil Bekas',
  'Mobil Baru',
  'Motor Bekas',
  'Motor Baru',
  'Kendaraan Listrik (EV)',
  'Kendaraan Niaga & Pickup',
  'Truk, Bus & Alat Berat',
  'Sepeda & ATV',
  'Lainnya',
] as const;
