/**
 * Single source of truth for global service (Jasa & Layanan) catalog options,
 * backward-compatible legacy location labels, and default categories across
 * Mobile, Tablet, and Desktop.
 */

export interface ServiceOptionItem {
  value: string;
  label: string;
  description?: string;
  cardLabel?: string;
}

export const SERVICE_LOCATION_OPTIONS: readonly ServiceOptionItem[] = [
  {
    value: 'Datang ke Lokasi Usaha',
    label: 'Datang ke Lokasi Usaha',
    description: 'Klien datang langsung ke outlet, bengkel, studio, atau klinik',
    cardLabel: 'Di Lokasi Usaha',
  },
  {
    value: 'Panggilan ke Lokasi Klien (On-Site)',
    label: 'Panggilan ke Lokasi Klien (On-Site)',
    description: 'Tim datang ke rumah, kantor, jalan raya, atau lokasi acara',
    cardLabel: 'Panggilan On-Site',
  },
  {
    value: 'Antar-Jemput / Mobile Service',
    label: 'Antar-Jemput / Mobile Service',
    description: 'Layanan pickup, delivery, towing, atau unit bergerak',
    cardLabel: 'Mobile / Antar-Jemput',
  },
  {
    value: 'Online / Jarak Jauh',
    label: 'Online / Jarak Jauh',
    description: 'Dikerjakan remote melalui chat, telepon, atau file digital',
    cardLabel: 'Online',
  },
  {
    value: 'Fleksibel (Online / On-Site)',
    label: 'Fleksibel (Online / On-Site)',
    description: 'Bisa online maupun tatap muka sesuai kebutuhan klien',
    cardLabel: 'Fleksibel',
  },
] as const;

export const LEGACY_SERVICE_LOCATION_OPTIONS: readonly ServiceOptionItem[] = [
  {
    value: 'Datang ke Toko',
    label: 'Datang ke Toko (Lama)',
    description: 'Nilai lama yang tetap kompatibel dengan item tersimpan',
    cardLabel: 'Datang ke Toko',
  },
  {
    value: 'Home Visit (Ke Rumah)',
    label: 'Home Visit / Ke Rumah (Lama)',
    description: 'Nilai lama yang tetap kompatibel dengan item tersimpan',
    cardLabel: 'Home Visit',
  },
  {
    value: 'Online',
    label: 'Online (Lama)',
    description: 'Nilai lama yang tetap kompatibel dengan item tersimpan',
    cardLabel: 'Online',
  },
] as const;

export function getServiceLocationOptions(currentValue?: string | null): ServiceOptionItem[] {
  const options: ServiceOptionItem[] = [...SERVICE_LOCATION_OPTIONS];
  const clean = String(currentValue || '').trim();
  if (!clean) return options;
  if (options.some((opt) => opt.value === clean)) return options;
  const legacyMatch = LEGACY_SERVICE_LOCATION_OPTIONS.find((opt) => opt.value === clean);
  if (legacyMatch) {
    return [legacyMatch, ...options];
  }
  return [{ value: clean, label: clean, cardLabel: clean }, ...options];
}

export function getServiceLocationDisplayLabel(raw?: string | null): string {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  if (clean === 'Home Visit (Ke Rumah)') return 'Home Visit (Ke Rumah)';
  if (clean === 'Datang ke Toko') return 'Datang ke Toko';
  if (clean === 'Online') return 'Online';
  return clean;
}

export function getServiceLocationCardLabel(raw?: string | null): string {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  const all = [...SERVICE_LOCATION_OPTIONS, ...LEGACY_SERVICE_LOCATION_OPTIONS];
  const match = all.find((opt) => opt.value === clean);
  if (match?.cardLabel) return match.cardLabel;
  return clean.split(' (')[0].trim();
}

export function isOnlineServiceLocation(raw?: string | null): boolean {
  const lower = String(raw || '').trim().toLowerCase();
  return lower === 'online' || lower.startsWith('online /');
}

export const SERVICE_PRICE_UNIT_OPTIONS = [
  'Per Sesi',
  'Per Jam',
  'Per Hari',
  'Per Minggu',
  'Per Bulan',
  'Per Km',
  'Per Proyek',
  'Mulai Dari',
] as const;

export const SERVICE_DEFAULT_CATEGORIES = [
  'Perawatan & Grooming',
  'Servis & Reparasi',
  'Desain Grafis & Kreatif',
  'Fotografi & Videografi',
  'Kursus & Pelatihan',
  'Konsultasi & Jasa Ahli',
  'Kebersihan & Maintenance',
  'Transportasi, Towing & Logistik',
  'Rental & Sewa',
  'Lainnya',
] as const;

export interface ServiceAvailabilityOption {
  value: string;
  label: string;
  desc: string;
}

export const SERVICE_AVAILABILITY_OPTIONS: readonly ServiceAvailabilityOption[] = [
  { value: 'Buka Jadwal', label: 'Buka Jadwal (Tersedia)', desc: 'Menerima order & booking jadwal baru' },
  { value: 'Ready Stock', label: 'Ready Stock (Unit Siap Sewa)', desc: 'Barang/unit tersedia dan siap dipakai atau disewa' },
  { value: 'Sedang Disewa', label: 'Sedang Disewa (Rented)', desc: 'Barang/unit sedang dalam masa sewa aktif' },
  { value: 'Ter-Booking', label: 'Ter-Booking (DP / Hold)', desc: 'Jadwal atau unit sudah dipesan dengan tanda jadi' },
  { value: 'Slot Penuh', label: 'Slot Penuh (Full Booked)', desc: 'Antrean pengerjaan penuh sementara' },
  { value: 'Pre-Order', label: 'Pre-Order (Jadwal Mendatang)', desc: 'Booking untuk minggu / bulan depan' },
  { value: 'Tutup Sementara', label: 'Tutup Sementara (Off Duty)', desc: 'Layanan sedang libur / unit dalam perawatan' },
] as const;
