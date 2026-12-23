import { normalizeQuickWANumber } from '../../../shared/whatsapp/quickStoreWhatsApp';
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

export type ItemCategoryType = 'physical' | 'digital' | 'fauna' | 'service' | 'food' | 'property' | 'plant' | 'automotive';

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

export const MAX_PRODUCT_PHOTOS = 10;

const DEFAULT_CRUD_CATEGORY: Record<ItemCategoryType, string> = {
  physical: 'Pakaian & Fashion',
  digital: 'E-Book & Publikasi',
  fauna: 'Ikan Hias',
  plant: 'Tanaman Hias Daun',
  service: 'Perawatan & Grooming',
  food: 'Makanan Utama (Main Course)',
  property: 'Rumah Tinggal (Landed House)',
  automotive: 'Mobil Bekas',
};

const DEFAULT_CRUD_AVAILABILITY: Record<ItemCategoryType, string> = {
  physical: 'Tersedia',
  food: 'Tersedia',
  service: 'Buka Jadwal',
  digital: 'Tersedia',
  property: 'Tersedia',
  fauna: 'Tersedia',
  plant: 'Ready Stock',
  automotive: 'Tersedia',
};

const DEFAULT_CRUD_DELIVERY: Record<ItemCategoryType, string> = {
  physical: 'Bisa Kirim se-Indonesia',
  digital: 'Akses Instan Otomatis (Link Cloud)',
  fauna: 'Bisa Kirim se-Indonesia (Legal & Berizin)',
  plant: 'Kirim Bersama Pot & Media Tanam',
  service: 'Booking Jadwal via WhatsApp',
  food: 'Khusus Kurir Instan / Sameday (Gojek / Grab / Maxim)',
  property: 'Jadwalkan Survey via WhatsApp',
  automotive: 'Cek Unit & Test Drive di Showroom',
};

export const getInitialCrudForm = (type: ItemCategoryType = 'physical') => {
  return {
    is_active: true,
    name: '',
    scientific_name: '',
    class: DEFAULT_CRUD_CATEGORY[type] || 'Pakaian & Fashion',
    habitat: '',
    diet: '',
    conservation_status: DEFAULT_CRUD_AVAILABILITY[type] || 'Tersedia',
    price: 0,
    compare_at_price: '' as string | number,
    is_featured: false,
    min_order: 1,
    max_order: '' as string | number,
    video_url: '',
    is_shipping_available: true,
    description: '',
    image_url: '',
    native_region: '',
    age: '',
    lifespan: '',
    weight: '',
    length: '',
    width: '',
    height: '',
    shipping_terms: '',
    warranty_info: '',
    shipping_coverage: DEFAULT_CRUD_DELIVERY[type] || 'Bisa Kirim se-Indonesia',
    purchase_links: [] as { platform: string, url: string }[],
    enable_wa_rekber: type !== 'automotive',
    enable_wa_direct: true,
    whatsapp_contact_id: 'default',
    product_type: type,
    attributes: {
      condition: 'Baru' as 'Baru' | 'Bekas' | 'Refurbished',
      weight: 0,
      weight_unit: 'gram' as 'gram' | 'kg',
      material: '',
      length_cm: '',
      width_cm: '',
      height_cm: '',
      brand: '',
      variant: '',
      file_format: '',
      file_size: '',
      license_type: 'Lisensi Personal',
      duration: '',
      service_location: '',
      service_area: '',
      price_unit: '',
      service_hours: '',
      response_time: '',
      service_notes: '',
      rental_scheme: '',
      transaction_type: 'Dijual' as 'Dijual' | 'Disewakan (Tahunan)' | 'Disewakan (Bulanan)',
      certificate: 'SHM (Sertifikat Hak Milik)',
      land_area: '',
      building_area: '',
      bedrooms: '' as string | number,
      bathrooms: '' as string | number,
      floors: '',
      electricity: '',
      water_source: '',
      furnishing: 'Tidak Disebutkan',
      carport: '',
      facing: 'Tidak Disebutkan',
      property_location: '',
      facilities: '',
      vehicle_type: '',
      vehicle_condition: '',
      model_name: '',
      variant_trim: '',
      year: '',
      color: '',
      mileage_km: '',
      transmission: '',
      fuel_type: '',
      engine_cc: '',
      battery_kwh: '',
      stnk_status: '',
      tax_expiry: '',
      bpkb_status: '',
      plate_code: '',
      ownership_history: '',
      vehicle_location: '',
      warranty_info: '',
      credit_info: '',
      halal_status: 'Bersertifikat Halal Resmi (BPJPH / MUI)',
      portion_size: '',
      prep_time: '',
      storage_temp: 'Suhu Ruang',
      expired_info: '',
      sunlight: 'Partial Sun (Teduh Terang)',
      watering: 'Sedang (2-3 Hari Sekali)',
      planting_medium: '',
      plant_size: '',
      plant_height: '',
      pot_size: '',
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
  compare_at_price?: number | null
  is_featured?: boolean
  primary_image_focus?: string
  images?: { image_url: string; focal_point?: string; sort_order?: number }[]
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
  appeal_decision?: 'approved' | 'rejected' | '';
  decision_official_reason?: string;
  decided_at?: string | null;
  decided_by?: string;
  resolved_at?: string | null;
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

  let first = trimmed.split(/\s+/)[0];

  if (first.includes('@')) {
    first = first.split('@')[0];
  }
  if (first.includes('.') || first.includes('_') || first.includes('-')) {
    const subParts = first.split(/[._\-+]/).filter(Boolean);
    if (subParts.length > 0) {
      first = subParts[0];
    }
  }

  const lettersOnly = first.replace(/\d+$/, '');
  if (lettersOnly.length >= 2) {
    first = lettersOnly;
  }

  return first.charAt(0).toUpperCase() + first.slice(1);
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
  store_cover_url?: string
  store_cover_position?: 'top' | 'center' | 'bottom' | string
  store_theme?: string
  theme_config?: Record<string, unknown> | null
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

export interface WAContactItem {
  id: string;
  label: string;
  number: string;
  is_default?: boolean;
  use_for_storefront?: boolean;
}

export function parseWAContacts(raw: string | null | undefined, mode: 'public' | 'draft' = 'public'): WAContactItem[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .map((item: any, idx: number) => ({
            id: String(item.id || `wa_${idx + 1}`),
            label: mode === 'draft' && typeof item.label === 'string' ? item.label : item.label || item.name || (idx === 0 ? 'WhatsApp Utama' : `WhatsApp CS ${idx + 1}`),
            number: String(item?.number ?? item?.phone ?? item?.whatsapp ?? '').trim(),
            is_default: Boolean(item.is_default ?? (idx === 0)),
            use_for_storefront: Boolean(item.use_for_storefront ?? (idx === 0))
          }))
          .filter(item => mode === 'draft' || item.number !== '');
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

  const clean = normalizeQuickWANumber(chosen.number);
  return {
    id: chosen.id,
    label: chosen.label || 'WhatsApp Official',
    number: chosen.number,
    cleanNumber: clean,
    isDefault: true
  };
}

export function buildWALink(phoneNumber: string, messageText: string): string {
  const cleanNumber = normalizeQuickWANumber(phoneNumber);
  if (!cleanNumber) return '#';
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(messageText)}`;
}
