import { MessageCircle, Utensils, ShieldCheck, Download, ShoppingBag, ShoppingCart, Package, Briefcase, FileCode, PawPrint, Leaf, Building2, Wrench, Sprout } from 'lucide-react';
import { COOKIE_SESSION_MARKER } from '../../../shared/auth/cookieSession';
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

export const DEFAULT_PRODUCT_PLACEHOLDER = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="100%" height="100%"><rect width="400" height="400" fill="%23F8FAFC"/><g transform="translate(140, 130)" stroke="%2394A3B8" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="0" y="0" width="120" height="96" rx="12" fill="%23F1F5F9"/><circle cx="38" cy="34" r="13" fill="%23E2E8F0"/><path d="M10 84 L45 46 L75 76 L92 60 L110 78" stroke="%2394A3B8"/></g><text x="200" y="270" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" font-weight="600" fill="%2364748B" text-anchor="middle" letter-spacing="0.5">Gambar Belum Tersedia</text></svg>`;

export const isCatalogChooserRoute = (rawPath?: string | null): boolean => {
  if (!rawPath || typeof rawPath !== 'string') return false;
  const p = rawPath.toLowerCase().trim().replace(/\/+$/, '');
  if (p === '/catalogs/admin' || p.startsWith('/catalogs/admin')) return false;
  return (
    p === '/catalogs' ||
    p === '/select-catalog' ||
    p === '/stores' ||
    p === '/admin/catalogs' ||
    p.startsWith('/admin/catalogs/') ||
    p === '/admin/stores' ||
    p.startsWith('/admin/stores/')
  );
};

export const isReservedStoreSlug = (slug?: string | null): boolean => {
  if (!slug) return false;
  const s = slug.toLowerCase();
  const reserved = [
    'api', 'sanctum', 'desktop', 'tablet', 'mobile', 'assets', 'login', 'forgot-password', 'reset-password', 'register', 'checkout', 'admin',
    'platform', 'system', 'ops', 'dashboard', 'terms', 'privacy',
    'acceptable-use', 'acceptable_use', 'syarat-ketentuan', 'kebijakan-privasi',
    'ketentuan-penggunaan', 'policies', 'kebijakan', 'legal', 'prohibited', 'barang-terlarang',
    'ketentuan-langganan', 'transactions', 'pedoman-transaksi', 'moderation', 'standar-moderasi',
    'explore', 'directory', 'internal', 'staff', 'settings',
    'pengaturan', 'notifications', 'notifikasi', 'articles', 'artikel', 'subscription',
    'langganan', 'help', 'bantuan', 'support', 'tentang-kami', 'tentang', 'about', 'kontak', 'contact', 'catalogs', 'select-catalog', 'stores', 'u'
  ];
  return reserved.includes(s);
};

export const isPlatformAdminPathname = (rawPath?: string | null): boolean => {
  const curPath = (rawPath ?? (typeof window !== 'undefined' ? window.location.pathname : '')).toLowerCase();
  return !isCatalogChooserRoute(curPath) && (curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath.startsWith('/platform/') || curPath === '/ops' || curPath.startsWith('/ops/'));
};

export interface AnalyticsData {
  period: string;
  total_store_views: number;
  total_wa_clicks: number;
  conversion_rate_percent: number;
  trends: Array<{ date: string; store_views: number; wa_clicks: number }>;
  top_products: Array<{
    id: number;
    name: string;
    image_url?: string;
    price: number;
    view_count: number;
    wa_clicks_count: number;
    product_type?: string;
  }>;
}

export const formatCompactNumber = (value: number | undefined | null): string => {
  const num = Number(value) || 0;
  if (num < 1000) return num.toLocaleString('id-ID');
  if (num < 10000) {
    const formatted = (num / 1000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${formatted} rb`;
  }
  if (num < 1000000) {
    const formatted = (num / 1000).toFixed(num < 100000 ? 1 : 0).replace(/\.0$/, '').replace('.', ',');
    return `${formatted} rb`;
  }
  if (num < 1000000000) {
    const formatted = (num / 1000000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${formatted} jt`;
  }
  const formatted = (num / 1000000000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
  return `${formatted} M`;
};

export function getStoreSlug(): string | null {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.toLowerCase();
  const parts = path.split('/').filter(Boolean);
  const reservedPortal = ['api', 'sanctum', 'desktop', 'tablet', 'mobile', 'assets', 'login', 'forgot-password', 'reset-password', 'register', 'checkout', 'admin', 'platform', 'system', 'ops', 'dashboard', 'terms', 'privacy', 'acceptable-use', 'acceptable_use', 'syarat-ketentuan', 'kebijakan-privasi', 'ketentuan-penggunaan', 'policies', 'kebijakan', 'legal', 'prohibited', 'barang-terlarang', 'ketentuan-langganan', 'transactions', 'pedoman-transaksi', 'moderation', 'standar-moderasi', 'explore', 'directory', 'internal', 'staff', 'settings', 'pengaturan', 'notifications', 'notifikasi', 'articles', 'artikel', 'subscription', 'langganan', 'help', 'bantuan', 'support', 'tentang-kami', 'tentang', 'about', 'kontak', 'contact', 'catalogs', 'select-catalog', 'stores'];

  if (parts.length === 0) return null;
  if (parts[0] === 'login' && parts.length > 1 && !reservedPortal.includes(parts[1])) {
    return parts[1];
  }
  if (reservedPortal.includes(parts[0])) {
    try {
      const q = new URLSearchParams(window.location.search).get('slug');
      if (q && !reservedPortal.includes(q.toLowerCase())) return q.toLowerCase();
    } catch { }
    return null;
  }

  return parts[0];
}

export function resolveActiveStoreSlug(): string | null {
  if (typeof window === 'undefined') return null;
  const isInvalid = (s?: string | null) => {
    if (!s) return true;
    const clean = s.toLowerCase().trim();
    const reserved = ['api', 'sanctum', 'desktop', 'tablet', 'mobile', 'assets', 'login', 'forgot-password', 'reset-password', 'register', 'checkout', 'admin', 'platform', 'system', 'ops', 'dashboard', 'terms', 'privacy', 'acceptable_use', 'acceptable-use', 'syarat-ketentuan', 'kebijakan-privasi', 'ketentuan-penggunaan', 'policies', 'kebijakan', 'legal', 'prohibited', 'barang-terlarang', 'ketentuan-langganan', 'transactions', 'pedoman-transaksi', 'moderation', 'standar-moderasi', 'explore', 'directory', 'internal', 'staff', 'settings', 'pengaturan', 'notifications', 'notifikasi', 'articles', 'artikel', 'subscription', 'langganan', 'help', 'bantuan', 'support', 'tentang-kami', 'tentang', 'about', 'kontak', 'contact', 'catalogs', 'select-catalog', 'stores'];
    return reserved.includes(clean);
  };
  const fromUrl = getStoreSlug();
  if (fromUrl && !isInvalid(fromUrl)) return fromUrl;
  try {
    const sessionActive = sessionStorage.getItem('catavor_active_slug_selected');
    if (sessionActive && !isInvalid(sessionActive)) return sessionActive;
  } catch { }
  try {
    const savedActive = localStorage.getItem('catavor_active_slug');
    if (savedActive && !isInvalid(savedActive)) return savedActive;
  } catch { }
  try {
    const userRaw = localStorage.getItem('catavor_user');
    if (userRaw) {
      const u = JSON.parse(userRaw);
      if (u.store_slug && !isInvalid(u.store_slug)) return u.store_slug;
      if (u.active_store?.slug && !isInvalid(u.active_store.slug)) return u.active_store.slug;
      if (Array.isArray(u.stores) && u.stores.length > 0 && u.stores[0]?.slug && !isInvalid(u.stores[0].slug)) return u.stores[0].slug;
      if (u.username && !isInvalid(u.username)) return u.username;
    }
  } catch { }
  try {
    const rawStores = localStorage.getItem('catavor_stores');
    if (rawStores) {
      const stores = JSON.parse(rawStores);
      if (Array.isArray(stores) && stores.length > 0 && stores[0]?.slug && !isInvalid(stores[0].slug)) {
        return stores[0].slug;
      }
    }
  } catch { }
  return null;
}

export function checkIsStoreSuspended(targetSlug?: string | null): boolean {
  if (typeof window === 'undefined') return false;
  try {
    let slug = (targetSlug || getStoreSlug() || '').toLowerCase();
    if (!slug) {
      const userRaw = localStorage.getItem('catavor_user');
      if (userRaw) {
        const u = JSON.parse(userRaw);
        if (u?.store_slug) slug = u.store_slug.toLowerCase();
      }
      if (!slug) {
        const active = localStorage.getItem('catavor_active_slug') || sessionStorage.getItem('catavor_active_slug_selected');
        if (active) slug = active.toLowerCase();
      }
    }
    if (slug) {
      const cachedStore = localStorage.getItem(`catavor_store_${slug}`);
      if (cachedStore) {
        try {
          const parsed = JSON.parse(cachedStore);
          if (parsed && (Boolean(parsed.is_suspended) || parsed.dormancy_status === 'suspended')) {
            return true;
          } else if (parsed && parsed.dormancy_status === 'active' && !parsed.is_suspended) {
            sessionStorage.removeItem(`catavor_store_suspended_${slug}`);
            return false;
          }
        } catch { }
      }
      if (sessionStorage.getItem(`catavor_store_suspended_${slug}`) === '1') return true;
    }
    const settingsRaw = localStorage.getItem('catavor_settings');
    if (settingsRaw) {
      try {
        const parsed = JSON.parse(settingsRaw);
        if (parsed && (Boolean(parsed.is_suspended) || parsed.dormancy_status === 'suspended')) return true;
      } catch { }
    }
    const storesRaw = localStorage.getItem('catavor_stores');
    if (storesRaw) {
      try {
        const parsed = JSON.parse(storesRaw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const match = slug ? parsed.find((s: any) => s.slug?.toLowerCase() === slug) : parsed[0];
          if (match) {
            if (Boolean(match.is_suspended) || match.dormancy_status === 'suspended') {
              return true;
            } else if (match.dormancy_status === 'active' && !match.is_suspended) {
              if (slug) sessionStorage.removeItem(`catavor_store_suspended_${slug}`);
              return false;
            }
          }
        }
      } catch { }
    }
  } catch { }
  return false;
}

export function getSuspensionCaseId(settingsObj?: any, storeObj?: any): string {
  const storeId = settingsObj?.id || storeObj?.id || '0';
  const suspendedAt = settingsObj?.dormancy_suspended_at || storeObj?.dormancy_suspended_at;
  if (!suspendedAt) {
    const fallbackDate = settingsObj?.updated_at || storeObj?.updated_at || new Date().toISOString().slice(0, 10);
    const dateStr = String(fallbackDate).replace(/[^0-9]/g, '').slice(0, 8);
    return `SUSP-${storeId}-${dateStr || 'CURRENT'}`;
  }
  const dateObj = new Date(suspendedAt);
  if (isNaN(dateObj.getTime())) {
    const rawClean = String(suspendedAt).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12);
    return `SUSP-${storeId}-${rawClean}`;
  }
  const yyyy = dateObj.getUTCFullYear();
  const mm = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dateObj.getUTCDate()).padStart(2, '0');
  const hh = String(dateObj.getUTCHours()).padStart(2, '0');
  const min = String(dateObj.getUTCMinutes()).padStart(2, '0');
  return `SUSP-${storeId}-${yyyy}${mm}${dd}-${hh}${min}`;
}

export function getFastStoreLogo(slug: string | null, defaultUrl: string | undefined): string {
  if (!slug) return defaultUrl || '';
  if (defaultUrl === '') {
    try {
      localStorage.removeItem(`catavor_logo_b64_${slug.toLowerCase()}`);
    } catch { }
    return '';
  }
  try {
    const cachedB64 = localStorage.getItem(`catavor_logo_b64_${slug.toLowerCase()}`);
    if (cachedB64 && cachedB64.startsWith('data:image')) {
      return cachedB64;
    }
  } catch { }
  return defaultUrl || '';
}

export function cacheLogoAsBase64(slug: string, url: string) {
  if (!slug) return;
  if (!url) {
    try {
      localStorage.removeItem(`catavor_logo_b64_${slug.toLowerCase()}`);
    } catch { }
    return;
  }
  if (url.startsWith('data:')) return;
  try {
    const img = new window.Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width || 120;
        canvas.height = img.height || 120;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          const dataURL = canvas.toDataURL('image/png');
          localStorage.setItem(`catavor_logo_b64_${slug.toLowerCase()}`, dataURL);
        }
      } catch { }
    };
    img.src = url;
  } catch { }
}

export function getCatalogItemUnit(item: any): string {
  if (!item) return 'Pcs';
  if (item.product_type === 'property') return 'Unit';
  if (item.product_type === 'food') return 'Porsi / Pack';
  if (item.product_type === 'service') return 'Sesi';
  if (item.product_type === 'digital') return 'Lisensi';
  if (item.product_type === 'physical') return 'Pcs';
  if (item.product_type === 'plant') return 'Pot / Bibit';

  // For fauna or general showcase:
  const text = `${item.class || ''} ${item.name || ''} ${item.habitat || ''}`.toLowerCase();
  if (text.includes('tanaman') || text.includes('flora') || text.includes('plant') || text.includes('moss') || text.includes('anubias') || text.includes('buce')) {
    return 'Pot / Batang';
  }
  if (text.includes('aquascape') || text.includes('aquarium') || text.includes('tank') || text.includes('paket') || text.includes('set')) {
    return 'Set / Unit';
  }
  if (text.includes('aksesoris') || text.includes('pakan') || text.includes('filter') || text.includes('lampu') || text.includes('alat') || text.includes('pupuk') || text.includes('obat') || text.includes('batu') || text.includes('kayu') || text.includes('hardscape')) {
    return 'Pcs';
  }
  if (text.includes('reptil') || text.includes('ikan') || text.includes('fish') || text.includes('burung') || text.includes('bird') || text.includes('kucing') || text.includes('cat') || text.includes('anjing') || text.includes('dog') || text.includes('fauna') || text.includes('satwa') || text.includes('hewan') || text.includes('aves') || text.includes('mamalia') || text.includes('amfibi') || text.includes('tortoise') || text.includes('gecko') || text.includes('chinchilla') || text.includes('sugar glider')) {
    return 'Ekor';
  }
  return 'Unit';
}

export function getItemActionConfig(item: any) {
  const pType = (item?.product_type || 'physical') as ItemCategoryType;

  if (pType === 'property') {
    return {
      type: 'property',
      shortLabel: 'Hubungi Agen',
      fullLabel: 'Hubungi Agen / Janji Survey',
      Icon: MessageCircle,
      modalTitle: 'Pilih Jalur Komunikasi & Survey',
      modalSubtitle: 'Pilih jalur komunikasi langsung dengan agen / pemilik properti:',
      badgeText: 'Listing Properti',
      directActionTitle: 'Chat WA (Janji Survey & Konsultasi)',
      directActionSubtitle: 'Hubungi langsung untuk jadwal survey lokasi & info legalitas',
      marketplaceTitle: 'Buka di Portal / Marketplace Properti',
      marketplaceSubtitle: (count: number, names: string) => `Tersedia di ${count} platform (${names})`,
      rekberTitle: 'Escrow / Rekber Syariah Properti',
      rekberSubtitle: 'Gunakan Rekber Syariah untuk jaminan transaksi properti yang aman'
    };
  }

  if (pType === 'food') {
    return {
      type: 'food',
      shortLabel: 'Pesan Menu',
      fullLabel: 'Pesan Sekarang / Order Menu',
      Icon: Utensils,
      modalTitle: 'Pilih Jalur Pemesanan Kuliner',
      modalSubtitle: 'Pilih jalur pemesanan menu kuliner & katering resmi kami:',
      badgeText: 'Menu Kuliner',
      directActionTitle: 'Pesan Antar / Order via WhatsApp',
      directActionSubtitle: 'Kirim daftar pesanan, varian rasa, dan alamat pengantaran',
      marketplaceTitle: 'Pesan via Online Food / Marketplace',
      marketplaceSubtitle: (count: number, names: string) => `Tersedia di ${count} outlet online (${names})`,
      rekberTitle: 'Order via Rekber Syariah (Katering / Frozen)',
      rekberSubtitle: 'Gunakan Rekening Bersama Syariah (Aman untuk pesanan katering/frozen)'
    };
  }

  if (pType === 'service') {
    return {
      type: 'service',
      shortLabel: 'Pesan Jasa',
      fullLabel: 'Pesan Layanan / Booking Jasa',
      Icon: ShieldCheck,
      modalTitle: 'Pilih Jalur Pemesanan Jasa',
      modalSubtitle: 'Pilih jalur transaksi yang paling aman dan nyaman untuk layanan ini:',
      badgeText: 'Layanan Jasa',
      directActionTitle: 'Chat WA (Konsultasi & Booking Langsung)',
      directActionSubtitle: 'Konsultasikan kebutuhan, estimasi pengerjaan, & jadwal',
      marketplaceTitle: 'Order via Platform Freelance Pihak Ketiga',
      marketplaceSubtitle: (count: number, names: string) => `Tersedia di ${count} platform (${names})`,
      rekberTitle: 'Pesan via Rekber Syariah (Escrow Aman)',
      rekberSubtitle: 'Dana ditahan di rekening penampung syariah sampai pengerjaan tuntas & terverifikasi'
    };
  }

  if (pType === 'digital') {
    return {
      type: 'digital',
      shortLabel: 'Beli & Unduh',
      fullLabel: 'Beli & Dapatkan File Digital',
      Icon: Download,
      modalTitle: 'Pilih Metode Pembelian File Digital',
      modalSubtitle: 'Pilih metode pembayaran resmi untuk pengiriman instan file digital:',
      badgeText: 'Item Digital',
      directActionTitle: 'Chat WA (Pembelian & Kirim File)',
      directActionSubtitle: 'Dapatkan invoice pembayaran dan tautan download file berlisensi resmi',
      marketplaceTitle: 'Beli via Toko Online / Marketplace Digital',
      marketplaceSubtitle: (count: number, names: string) => `Tersedia di ${count} platform digital (${names})`,
      rekberTitle: 'Transaksi via Rekber Syariah',
      rekberSubtitle: 'Dana aman di rekening bersama sampai file diterima & terverifikasi'
    };
  }

  if (pType === 'fauna') {
    return {
      type: 'fauna',
      shortLabel: 'Beli / Adopsi',
      fullLabel: 'Beli / Adopsi Hewan Sekarang',
      Icon: ShoppingBag,
      modalTitle: 'Pilih Jalur Transaksi Hewan',
      modalSubtitle: 'Pilih metode transaksi resmi dan aman untuk hewan ini:',
      badgeText: 'Hewan',
      directActionTitle: 'Chat WA (Tanya Hewan & Pembelian)',
      directActionSubtitle: 'Tanyakan kondisi kesehatan, legalitas, serta garansi pengiriman',
      marketplaceTitle: 'Beli via Toko Online / Marketplace',
      marketplaceSubtitle: (count: number, names: string) => `Tersedia di ${count} toko (${names})`,
      rekberTitle: 'Chat WA & Rekber Syariah (Sangat Aman)',
      rekberSubtitle: 'Gunakan Rekening Bersama Syariah (Proteksi dana hingga hewan/tanaman tiba hidup & sehat)'
    };
  }

  if (pType === 'plant') {
    return {
      type: 'plant',
      shortLabel: 'Beli Sekarang',
      fullLabel: 'Beli Tanaman Sekarang',
      Icon: ShoppingCart,
      modalTitle: 'Pilih Jalur Pembelian Tanaman',
      modalSubtitle: 'Pilih metode transaksi resmi dan aman untuk tanaman ini:',
      badgeText: 'Tanaman',
      directActionTitle: 'Chat WA (Tanya Tanaman & Pembelian)',
      directActionSubtitle: 'Tanyakan ketersediaan bibit, kondisi segar, dan opsi packing aman',
      marketplaceTitle: 'Beli via Toko Online / Marketplace',
      marketplaceSubtitle: (count: number, names: string) => `Tersedia di ${count} toko (${names})`,
      rekberTitle: 'Chat WA & Rekber Syariah (Sangat Aman)',
      rekberSubtitle: 'Gunakan Rekening Bersama Syariah (Proteksi dana hingga tanaman tiba segar & aman)'
    };
  }

  // Default: physical
  return {
    type: 'physical',
    shortLabel: 'Beli Sekarang',
    fullLabel: 'Beli Sekarang / Pilih Pembelian',
    Icon: ShoppingCart,
    modalTitle: 'Pilih Metode Pembelian Produk',
    modalSubtitle: 'Pilih metode transaksi resmi kami:',
    badgeText: 'Produk Fisik',
    directActionTitle: 'Chat WA (Transaksi Langsung)',
    directActionSubtitle: 'Konsultasi ketersediaan barang dan kirim format order',
    marketplaceTitle: 'Beli via Online Shop / Marketplace',
    marketplaceSubtitle: (count: number, names: string) => `Tersedia di ${count} toko (${names})`,
    rekberTitle: 'Chat WA & Rekber Syariah',
    rekberSubtitle: 'Gunakan Rekening Bersama Syariah (Sangat Aman)'
  };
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

export function isTokenExpired(token: string | null): boolean {
  if (!token) return true;
  if (token === COOKIE_SESSION_MARKER) return false;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    let payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    while (payloadBase64.length % 4 !== 0) {
      payloadBase64 += '=';
    }
    const jsonPayload = decodeURIComponent(
      atob(payloadBase64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const parsed = JSON.parse(jsonPayload);
    if (!parsed || typeof parsed.exp !== 'number') return false;
    const currentTime = Math.floor(Date.now() / 1000);
    // Expired if exp timestamp is less than current time + 5s buffer
    return parsed.exp < (currentTime + 5);
  } catch {
    // Defensive engineering: Do not falsely mark token expired on decoding error; let /api/auth/verify decide
    return false;
  }
}

export interface ShopSettings {
  plan?: string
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
  payment_manual_qris_enabled?: string
  payment_manual_bank_enabled?: string
  payment_manual_ewallet_enabled?: string
  payment_ewallet_provider?: string
  payment_ewallet_number?: string
  payment_ewallet_holder?: string
  aulaa_api_key?: string
  aulaa_base_url?: string
  aulaa_webhook_secret?: string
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
  store_slug?: string | null;
  store?: {
    id: number;
    name?: string;
    store_title?: string;
    slug: string;
    plan?: string;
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
  message_count?: number;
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

export const INITIAL_TICKETS: SupportTicket[] = [
  {
    id: 'TK-9402',
    subject: 'Verifikasi Aktivasi Paket Pro Akun Catavor',
    category: 'payment',
    priority: 'high',
    status: 'in_progress',
    created_at: '28 Jul 2026, 14:20',
    updated_at: '28 Jul 2026, 14:35',
    messages: [
      {
        id: 'msg-1',
        sender: 'user',
        sender_name: 'Pengelola',
        message: 'Halo Tim Catavor, saya sudah melakukan pembayaran transaksi aktivasi ke Paket Pro via QRIS. Mohon bantuannya untuk verifikasi agar fitur Pro aktif.',
        timestamp: '28 Jul 2026, 14:20'
      },
      {
        id: 'msg-2',
        sender: 'support',
        sender_name: 'Catavor Official Support',
        message: 'Halo! Terima kasih telah melakukan aktivasi Paket Pro. Tim Billing kami sedang memverifikasi mutasi transaksi Anda. Paket Pro akan diaktifkan secara otomatis dalam 5-10 menit.',
        timestamp: '28 Jul 2026, 14:35'
      }
    ]
  },
  {
    id: 'TK-8291',
    subject: 'Kustomisasi URL Slug Katalog',
    category: 'technical',
    priority: 'normal',
    status: 'resolved',
    created_at: '25 Jul 2026, 09:15',
    updated_at: '25 Jul 2026, 09:40',
    messages: [
      {
        id: 'msg-10',
        sender: 'user',
        sender_name: 'Pengelola',
        message: 'Bagaimana cara mengubah URL slug katalog saya agar lebih ringkas?',
        timestamp: '25 Jul 2026, 09:15'
      },
      {
        id: 'msg-11',
        sender: 'support',
        sender_name: 'Catavor Official Support',
        message: 'Halo! Anda dapat menyesuaikan slug katalog pada menu Pengaturan > Informasi Identitas. Pastikan slug yang digunakan huruf kecil tanpa spasi dan belum dipakai oleh katalog lain.',
        timestamp: '25 Jul 2026, 09:40'
      }
    ]
  }
];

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
    description: 'Katalog spesifikasi satwa hidup dengan taksonomi latin ilmiah, daerah asal persebaran, karakter jinak, dan garansi hidup.',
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

export interface CulinarySmartPreset {
  defaultStorageTemp: string;
  defaultExpiredInfo: string;
  defaultShipping: string;
  portionPlaceholder: string;
  badgeLabel: string;
}

export const CULINARY_SMART_PRESETS: Record<string, CulinarySmartPreset> = {
  'Makanan Siap Santap': {
    defaultStorageTemp: 'Hangat / Langsung Santap',
    defaultExpiredInfo: 'Fresh Daily (Hari Ini)',
    defaultShipping: 'Khusus Kurir Instan / Sameday (Gojek / Grab / Maxim)',
    portionPlaceholder: 'Contoh: 1 Porsi / Paket Nasi Komplit',
    badgeLabel: 'Siap Santap'
  },
  'Makanan Beku & Olahan (Frozen)': {
    defaultStorageTemp: 'Beku (Freezer -18°C)',
    defaultExpiredInfo: '3 Bulan di Freezer',
    defaultShipping: 'Ekspedisi Cold-Chain / Paxel 1 Hari Sampai (Frozen / Makanan Segar)',
    portionPlaceholder: 'Contoh: Pack 500 gr / Box isi 10 pcs',
    badgeLabel: 'Frozen Food'
  },
  'Minuman & Olahan Kopi': {
    defaultStorageTemp: 'Dingin (Chiller)',
    defaultExpiredInfo: '3-7 Hari di Kulkas',
    defaultShipping: 'Khusus Kurir Instan / Sameday (Gojek / Grab / Maxim)',
    portionPlaceholder: 'Contoh: Botol 250 ml / Literan 1000 ml / Cup 16oz',
    badgeLabel: 'Minuman'
  },
  'Camilan, Snack & Kue Kering': {
    defaultStorageTemp: 'Suhu Ruang',
    defaultExpiredInfo: '3-6 Bulan (Kemasan Rapat)',
    defaultShipping: 'Bisa Kirim Seluruh Indonesia (Ekspedisi Reguler / Produk Kering)',
    portionPlaceholder: 'Contoh: Pouch 200 gr / Toples 250 gr / Pack 100 gr',
    badgeLabel: 'Snack & Kering'
  },
  'Bakery, Roti & Pastry': {
    defaultStorageTemp: 'Suhu Ruang',
    defaultExpiredInfo: '3-4 Hari (Suhu Ruang)',
    defaultShipping: 'Khusus Kurir Instan / Sameday (Gojek / Grab / Maxim)',
    portionPlaceholder: 'Contoh: 1 Loyang / Box isi 6 pcs / Loaf 400 gr',
    badgeLabel: 'Bakery & Pastry'
  },
  'Bumbu & Bahan Masak': {
    defaultStorageTemp: 'Suhu Ruang',
    defaultExpiredInfo: '6-12 Bulan',
    defaultShipping: 'Bisa Kirim Seluruh Indonesia (Ekspedisi Reguler / Produk Kering)',
    portionPlaceholder: 'Contoh: Botol 250 gr / Pouch 500 gr / Pack 1 kg',
    badgeLabel: 'Bumbu & Bahan'
  },
  'Katering & Paket Pesanan': {
    defaultStorageTemp: 'Hangat / Langsung Santap',
    defaultExpiredInfo: 'Fresh Daily (Hari Acara)',
    defaultShipping: 'Pre-Order Khusus (Katering / Acara)',
    portionPlaceholder: 'Contoh: Paket 20 Box / Tampah 15 Porsi',
    badgeLabel: 'Katering & PO'
  },
  'Lainnya': {
    defaultStorageTemp: 'Fleksibel',
    defaultExpiredInfo: 'Sesuai Kemasan',
    defaultShipping: 'Bisa Kirim Seluruh Indonesia (Ekspedisi Reguler / Produk Kering)',
    portionPlaceholder: '1 Unit / Pack / Box',
    badgeLabel: 'Kuliner'
  }
};

export const DEFAULT_MASTER_CATEGORIES: Record<ItemCategoryType, string[]> = {
  physical: ['Pakaian & Fashion', 'Aksesoris & Gadget', 'Elektronik & Komputer', 'Perlengkapan Rumah', 'Kerajinan & Kriya', 'Koleksi & Hobi', 'Lainnya'],
  food: ['Makanan Utama (Main Course)', 'Dessert & Manisan', 'Minuman & Olahan Kopi', 'Camilan & Kudapan (Appetizer)', 'Bakery, Roti & Pastry', 'Makanan Beku (Frozen)', 'Paket Hemat & Bundling', 'Lainnya'],
  service: ['Perawatan & Grooming', 'Servis & Reparasi', 'Desain Grafis & Kreatif', 'Fotografi & Videografi', 'Kursus & Pelatihan', 'Konsultasi & Jasa Ahli', 'Kebersihan & Maintenance', 'Lainnya'],
  digital: ['E-Book & PDF', 'Template Dokumen & Notion', 'Desain Grafis & UI Kit', 'Source Code & Script', 'Audio & Musik', 'Preset & Filter', 'Video & Aset 3D', 'Lisensi Software', 'Lainnya'],
  fauna: ['Ikan Hias', 'Reptil & Amfibi', 'Burung & Unggas', 'Mamalia Kecil', 'Kucing & Anjing', 'Invertebrata & Serangga', 'Lainnya'],
  property: ['Rumah Tinggal (Landed House)', 'Apartemen & Kondominium', 'Tanah & Kavling', 'Ruko & Komersial', 'Villa & Resort', 'Gudang & Pabrik', 'Kost & Kontrakan', 'Lainnya'],
  plant: ['Tanaman Hias Daun', 'Tanaman Bunga & Anggrek', 'Bibit Buah & Pohon', 'Kaktus & Sukulen', 'Bonsai & Tanaman Seni', 'Tanaman Herbal & Rempah', 'Aquascape & Tanaman Air', 'Lainnya']
};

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
        modalSubtitle: 'Lengkapi taksonomi, ukuran, berat, usia, dan garansi pengiriman aman.',
        nameLabel: 'Nama Hewan *',
        namePlaceholder: 'Contoh: Arwana Super Red / Gecko Sunglow / Kucing British Shorthair...',
        categoryLabel: 'Kategori / Jenis Hewan *',
        defaultCategory: 'Ikan Hias',
        categoryOptions: ['Ikan Hias', 'Reptil & Amfibi', 'Burung & Unggas', 'Mamalia Kecil', 'Kucing & Anjing', 'Invertebrata & Serangga', 'Lainnya'],
        priceLabel: 'Harga Satuan (IDR) *',
        pricePlaceholder: 'Contoh: 350.000',
        photoLabel: 'Foto Hewan & Kondisi Nyata (1-10 Foto) *',
        photoHelper: 'Unggah foto asli hewan tampak depan, samping, dan detail motif/anatomi.',
        videoLabel: 'Video Hewan / Feeding Video (Opsional)',
        videoPlaceholder: 'Tempel tautan video YouTube, Shorts, TikTok, atau Instagram Reels...',
        deliveryLabel: 'Pengiriman & Garansi Live Arrival (Hewan)',
        deliveryOptions: ['Bisa Kirim se-Indonesia (Legal & Berizin)', 'Khusus Pulau Jawa / Jalur Kereta', 'Ambil Sendiri di Toko (Pickup Only)', 'Kurir Instan Hewan (Gojek/Grab)'],
        deliveryTermsLabel: 'Pengiriman & Garansi Live Arrival (Hewan)',
        deliveryTermsPlaceholder: 'Contoh: Pengiriman via Kereta Api Express (KIB/Herona) atau Bus se-Pulau Jawa. Packing boks styrofoam beroksigen, garansi D.O.A 100% dengan video unboxing full...',
        warrantyLabel: 'Ketentuan Garansi D.O.A (Dead On Arrival)',
        warrantyPlaceholder: 'Contoh: Garansi hidup sampai tujuan (D.O.A 100%) berlaku dengan menyertakan video unboxing full tanpa jeda/cut maksimal 2 jam setelah paket diterima...',
        descLabel: 'Deskripsi & Kondisi Hewan *',
        descPlaceholder: 'Jelaskan riwayat kesehatan, pola makan, keaktifan, minus (jika ada), dan petunjuk perawatan harian...',
        minOrderLabel: 'Minimal Beli (Ekor/Pack) *',
        minOrderPlaceholder: '1',
        maxOrderLabel: 'Maksimal Beli per Kiriman (Opsional)',
        maxOrderPlaceholder: 'Contoh: 10 (Batas aman packing)'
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
        pricePlaceholder: 'Contoh: 150.000',
        photoLabel: 'Foto Portofolio / Dokumentasi Layanan (1-10 Foto) *',
        photoHelper: 'Unggah foto dokumentasi hasil kerja, portofolio tim, atau fasilitas peralatan.',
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
        color: '#dc2626',
        gradientBg: 'radial-gradient(circle at top left, rgba(220, 38, 38, 0.15) 0%, transparent 70%)',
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
        photoHelper: 'Unggah 1 hingga 10 foto makanan, minuman, kemasan item, atau bahan kuliner.',
        videoLabel: 'Video Item / Penyajian (Opsional)',
        videoPlaceholder: 'Tempel tautan video YouTube, Shorts, TikTok, atau Instagram Reels...',
        deliveryLabel: 'Pengiriman & Ketentuan Kemasan (F&B)',
        deliveryOptions: [
          'Khusus Kurir Instan / Sameday (Gojek / Grab / Maxim)',
          'Ekspedisi Cold-Chain / Paxel 1 Hari Sampai (Frozen / Makanan Segar)',
          'Bisa Kirim Seluruh Indonesia (Ekspedisi Reguler / Makanan Kering)',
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
        color: '#0284c7',
        gradientBg: 'radial-gradient(circle at top left, rgba(2, 132, 199, 0.15) 0%, transparent 70%)',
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
        pricePlaceholder: 'Contoh: 850.000.000',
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
    case 'plant':
      return {
        type: 'plant',
        typeName: 'Tanaman',
        badgeName: 'Tanaman',
        icon: Sprout,
        color: 'var(--primary)',
        gradientBg: 'radial-gradient(circle at top left, var(--primary-glow) 0%, transparent 70%)',
        modalTitle: (mode) => mode === 'create' ? 'Tambah Data Tanaman' : 'Edit Data Tanaman',
        modalSubtitle: 'Lengkapi nama botani, kebutuhan cahaya, penyiraman, dan media tanam.',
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
    default:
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
  }
}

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
        { value: 'Tersedia', label: 'Tersedia (Ready Stock)', desc: 'Hewan sehat siap dikirim / diadopsi' },
        { value: 'Pre-Order', label: 'Pre-Order (PO)', desc: 'Pemesanan indukan / inden varian khusus' },
        { value: 'Koleksi / Display', label: 'Koleksi / Display Only', desc: 'Maskot pameran / koleksi showcase' },
        { value: 'Habis Terjual', label: 'Habis Terjual (Telah Diadopsi)', desc: 'Hewan telah diadopsi / terjual' }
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
    habitat: '',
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
    age: '',
    lifespan: '',
    weight: '',
    length: '',
    width: '',
    height: '',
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
      service_location: 'Datang ke Toko',
      service_area: '',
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
  min_order?: number
  max_order?: number | null
  video_url: string | null
  is_shipping_available: boolean
  is_active?: boolean
  moderation_status?: string
  moderation_reason?: string
  moderated_at?: string
  store_id?: number
  description: string
  image_url: string
  product_type?: ItemCategoryType
  attributes?: {
    condition?: string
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

export const getMobileHeaderScale = (titleStr: string) => {
  const len = titleStr.trim().length
  if (len <= 10) {
    return { titleFontSize: '1.5rem', iconSize: 32, badgeFontSize: '0.65rem', gap: '0.5rem' }
  } else if (len <= 20) {
    return { titleFontSize: '1.25rem', iconSize: 26, badgeFontSize: '0.58rem', gap: '0.4rem' }
  } else {
    return { titleFontSize: '1.05rem', iconSize: 22, badgeFontSize: '0.5rem', gap: '0.3rem' }
  }
}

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

export const extractSocialHandle = (url: string, platform: string, customLabel?: string): string => {
  if (customLabel && customLabel.trim() !== '') {
    return customLabel.trim();
  }
  if (!url || typeof url !== 'string' || url.trim() === '') return platform;

  try {
    let clean = url.trim();
    clean = clean.replace(/^https?:\/\//i, '').replace(/^www\./i, '');

    if (clean.includes('wa.me/') || clean.includes('whatsapp.com/')) {
      const num = clean.split('/').filter(Boolean).pop()?.split('?')[0];
      if (num) return `+${num.replace(/\D/g, '')}`;
    }

    const parts = clean.split('/').filter(Boolean);
    if (parts.length >= 2) {
      let handle = parts[parts.length - 1];
      handle = handle.split('?')[0].split('#')[0];

      if (handle) {
        if (handle.startsWith('@')) return handle;
        if (handle.length < 35 && !handle.includes('.')) {
          return `@${handle}`;
        }
      }
    } else if (parts.length === 1) {
      let handle = parts[0].split('?')[0].split('#')[0];
      if (handle.startsWith('@')) return handle;
    }
  } catch (e) {
    // fallback
  }
  return platform;
};

export interface ShopSettings {
  plan?: string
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
}

export interface CommentItem {
  id: number
  article_id: number
  name: string
  email?: string
  content: string
  parent_id?: number
  reply_to_name?: string
  status?: string
  created_at: string
  updated_at: string
  article?: {
    id: number
    title: string
    slug: string
  }
  parent?: {
    id: number
    name: string
  }
  replies?: CommentItem[]
}

export interface Article {
  id: number
  title: string
  content: string
  image_url?: string
  author?: string
  read_time?: string
  slug?: string
  meta_description?: string
  is_comments_enabled?: boolean
  require_comment_approval?: boolean
  require_comment_email?: boolean
  verify_comment_email_domain?: boolean
  comments?: CommentItem[]
  comments_count?: number
  created_at: string
  updated_at: string
}

export const stripHtml = (html: string) => {
  return html.replace(/<[^>]*>/g, '')
}

export interface PaginationProps {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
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
            id: String(item?.id || `wa_${idx + 1}`),
            label: String(item?.label || item?.name || `WhatsApp CS ${idx + 1}`).trim(),
            number: String(item?.number ?? item?.phone ?? item?.whatsapp ?? '').trim(),
            is_default: Boolean(item?.is_default ?? (idx === 0)),
            use_for_storefront: Boolean(item?.use_for_storefront ?? (idx === 0))
          }))
          .filter(item => item.number !== '');
      }
    } catch { }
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
  const cleanNumber = (phoneNumber || '').replace(/\D/g, '');
  if (!cleanNumber) return '#';
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(messageText)}`;
}

export function getOperationalStatus(data: OperationalHoursData) {
  const now = new Date();
  const dayMap = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const todayName = dayMap[now.getDay()];
  const currentMin = now.getHours() * 60 + now.getMinutes();

  let todaySched: DaySchedule = { open: '08:00', close: '21:00', status: 'open' };

  if (data.days && data.days[todayName]) {
    todaySched = data.days[todayName];
  } else if (data.mode === 'everyday') {
    todaySched = data.everyday || { open: '08:00', close: '21:00', status: 'open' };
  } else if (data.mode === 'weekdays_weekends') {
    const isWeekend = todayName === 'Sabtu' || todayName === 'Minggu';
    todaySched = isWeekend ? (data.weekends || { open: '09:00', close: '22:00', status: 'open' }) : (data.weekdays || { open: '08:00', close: '21:00', status: 'open' });
  } else {
    todaySched = data.everyday || { open: '08:00', close: '21:00', status: 'open' };
  }

  const isClosed = todaySched.status === 'closed';
  const summaryText = isClosed
    ? `Hari ini (${todayName}): Tutup`
    : `Hari ini (${todayName}): ${todaySched.open} - ${todaySched.close} ${data.timezone || 'WIB'}`;

  if (isClosed) {
    return {
      status: 'closed',
      badgeText: 'Tutup',
      badgeColor: '#ef4444',
      badgeBg: 'rgba(239, 68, 68, 0.15)',
      badgeBorder: 'rgba(239, 68, 68, 0.3)',
      summaryText,
      todayScheduleText: `Hari ini (${todayName}): Tutup`,
      todayName
    };
  }

  const [openH, openM] = (todaySched.open || '08:00').split(':').map(Number);
  const [closeH, closeM] = (todaySched.close || '21:00').split(':').map(Number);

  const openMin = (openH || 0) * 60 + (openM || 0);
  const closeMin = (closeH || 0) * 60 + (closeM || 0);

  if (currentMin >= openMin && currentMin < closeMin) {
    return {
      status: 'open',
      badgeText: 'Buka Sekarang',
      badgeColor: '#10b981',
      badgeBg: 'rgba(16, 185, 129, 0.15)',
      badgeBorder: 'rgba(16, 185, 129, 0.3)',
      summaryText,
      todayScheduleText: `Hari ini (${todayName}): ${todaySched.open} - ${todaySched.close} ${data.timezone || 'WIB'}`,
      todayName
    };
  } else {
    return {
      status: 'closed',
      badgeText: 'Tutup',
      badgeColor: '#ef4444',
      badgeBg: 'rgba(239, 68, 68, 0.15)',
      badgeBorder: 'rgba(239, 68, 68, 0.3)',
      summaryText,
      todayScheduleText: `Hari ini (${todayName}): ${todaySched.open} - ${todaySched.close} ${data.timezone || 'WIB'}`,
      todayName
    };
  }
}
