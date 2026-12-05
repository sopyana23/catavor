import { COOKIE_SESSION_MARKER } from '../../../shared/auth/cookieSession';
import type { SupportTicket } from '../constants/catalogCoreDefaults';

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
    'langganan', 'help', 'bantuan', 'support', 'tentang-kami', 'tentang', 'about', 'kontak', 'contact', 'superadmin', 'compliance', 'finance', 'billing', 'official',
    'catalogs', 'select-catalog', 'stores', 'u'
  ];
  return reserved.includes(s);
};

export const isPlatformAdminPathname = (rawPath?: string | null): boolean => {
  const curPath = (rawPath ?? (typeof window !== 'undefined' ? window.location.pathname : '')).toLowerCase();
  return !isCatalogChooserRoute(curPath) && (curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath.startsWith('/platform/') || curPath === '/ops' || curPath.startsWith('/ops/'));
};

// Top-level Store Slug Resolver (Accessible before component mount)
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
    } catch {}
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
  } catch {}
  try {
    const savedActive = localStorage.getItem('catavor_active_slug');
    if (savedActive && !isInvalid(savedActive)) return savedActive;
  } catch {}
  try {
    const userRaw = localStorage.getItem('catavor_user');
    if (userRaw) {
      const u = JSON.parse(userRaw);
      if (u.store_slug && !isInvalid(u.store_slug)) return u.store_slug;
      if (u.active_store?.slug && !isInvalid(u.active_store.slug)) return u.active_store.slug;
      if (Array.isArray(u.stores) && u.stores.length > 0 && u.stores[0]?.slug && !isInvalid(u.stores[0].slug)) return u.stores[0].slug;
      if (u.username && !isInvalid(u.username)) return u.username;
    }
  } catch {}
  try {
    const rawStores = localStorage.getItem('catavor_stores');
    if (rawStores) {
      const stores = JSON.parse(rawStores);
      if (Array.isArray(stores) && stores.length > 0 && stores[0]?.slug && !isInvalid(stores[0].slug)) {
        return stores[0].slug;
      }
    }
  } catch {}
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
      if (sessionStorage.getItem(`catavor_store_suspended_${slug}`) === '1') return true;
      const cachedStore = localStorage.getItem(`catavor_store_${slug}`);
      if (cachedStore) {
        const parsed = JSON.parse(cachedStore);
        if (parsed && (Boolean(parsed.is_suspended) || parsed.dormancy_status === 'suspended')) return true;
      }
    }
    const settingsRaw = localStorage.getItem('catavor_settings');
    if (settingsRaw) {
      const parsed = JSON.parse(settingsRaw);
      if (parsed && (Boolean(parsed.is_suspended) || parsed.dormancy_status === 'suspended')) return true;
    }
    const storesRaw = localStorage.getItem('catavor_stores');
    if (storesRaw) {
      const parsed = JSON.parse(storesRaw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (slug) {
          const match = parsed.find((s: any) => s.slug?.toLowerCase() === slug);
          if (match && (Boolean(match.is_suspended) || match.dormancy_status === 'suspended')) return true;
        } else {
          const first = parsed[0];
          if (first && (Boolean(first.is_suspended) || first.dormancy_status === 'suspended')) return true;
        }
      }
    }
  } catch {}
  return false;
}

// Dedicated helper to generate a unique suspension Case ID for a catalog profile suspension event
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

// Fast Base64 Logo Cacher & Resolver for 0ms Instant Rendering
export function getFastStoreLogo(slug: string | null, defaultUrl: string | undefined): string {
  if (!slug) return defaultUrl || '';
  if (defaultUrl === '') {
    try {
      localStorage.removeItem(`catavor_logo_b64_${slug.toLowerCase()}`);
    } catch {}
    return '';
  }
  try {
    const cachedB64 = localStorage.getItem(`catavor_logo_b64_${slug.toLowerCase()}`);
    if (cachedB64 && cachedB64.startsWith('data:image')) {
      return cachedB64;
    }
  } catch {}
  return defaultUrl || '';
}

export function cacheLogoAsBase64(slug: string, url: string) {
  if (!slug) return;
  if (!url) {
    try {
      localStorage.removeItem(`catavor_logo_b64_${slug.toLowerCase()}`);
    } catch {}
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
      } catch {}
    };
    img.src = url;
  } catch {}
}

export function getCatalogItemUnit(item: any): string {
  if (!item) return 'Pcs';
  if (item.product_type === 'property') return 'Unit';
  if (item.product_type === 'food') return 'Porsi / Pack';
  if (item.product_type === 'service') return 'Sesi';
  if (item.product_type === 'digital') return 'Lisensi';
  if (item.product_type === 'physical') return 'Pcs';
  if (item.product_type === 'plant') return 'Pot / Bibit';
  if (item.product_type === 'fauna') return 'Ekor';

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

// Industry-standard JWT expiration validator with clock-skew buffer (5 seconds)
export function isTokenExpired(token: string | null): boolean {
  if (!token) return true;
  if (token === COOKIE_SESSION_MARKER) return false;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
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
    return true;
  }
}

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

// Helper for adaptive desktop header scale based on title length
export const getDesktopHeaderScale = (titleStr: string) => {
  const len = titleStr.trim().length
  if (len <= 12) {
    return { titleFontSize: '1.85rem', iconSize: 36, maxWidth: '480px', badgeFontSize: '0.68rem' }
  } else if (len <= 24) {
    return { titleFontSize: '1.45rem', iconSize: 30, maxWidth: '400px', badgeFontSize: '0.62rem' }
  } else {
    return { titleFontSize: '1.2rem', iconSize: 26, maxWidth: '320px', badgeFontSize: '0.58rem' }
  }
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

interface Article {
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

/* ==========================================================================
   OPERATIONAL HOURS HELPER & DYNAMIC COMPONENTS
   ========================================================================== */

export const getThemeGateStyles = (themeName?: string, isPortalMode: boolean = false) => {
    if (isPortalMode || themeName === 'portal') {
      return {
        bg: '#f8fafc',
        bgGradient: 'radial-gradient(circle at 50% 35%, #eff6ff 0%, #f8fafc 70%)',
        cardBg: '#ffffff',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '1px solid #e2e8f0',
        logoBoxShadow: '0 10px 30px rgba(37, 99, 235, 0.08)',
        titleColor: '#0f172a',
        subtitleColor: '#475569',
        trackBg: 'rgba(37, 99, 235, 0.15)',
        accent: '#2563eb'
      };
    }
    const theme = (themeName || 'navy').toLowerCase();
    switch (theme) {
      case 'nordic':
        return {
          bg: '#0f141a',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(91, 124, 153, 0.22) 0%, rgba(15, 20, 26, 0.98) 70%)',
          cardBg: '#17202a',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(142, 176, 204, 0.35)',
          logoBoxShadow: '0 10px 30px rgba(91, 124, 153, 0.25)',
          titleColor: '#f8fafc',
          subtitleColor: '#cbd5e1',
          trackBg: 'rgba(91, 124, 153, 0.18)',
          accent: '#5b7c99'
        };
      case 'cyberpunk':
        return {
          bg: '#0b0716',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(168, 85, 247, 0.22) 0%, rgba(11, 7, 22, 0.98) 70%)',
          cardBg: '#150d2a',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(168, 85, 247, 0.35)',
          logoBoxShadow: '0 10px 30px rgba(168, 85, 247, 0.25)',
          titleColor: '#ffffff',
          subtitleColor: '#e9d5ff',
          trackBg: 'rgba(168, 85, 247, 0.18)',
          accent: '#a855f7'
        };
      case 'ocean':
        return {
          bg: '#081021',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(59, 130, 246, 0.22) 0%, rgba(8, 16, 33, 0.98) 70%)',
          cardBg: '#0f1c38',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(59, 130, 246, 0.35)',
          logoBoxShadow: '0 10px 30px rgba(59, 130, 246, 0.25)',
          titleColor: '#ffffff',
          subtitleColor: '#bfdbfe',
          trackBg: 'rgba(59, 130, 246, 0.18)',
          accent: '#3b82f6'
        };
      case 'pastel':
        return {
          bg: '#f8fafc',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(225, 29, 72, 0.12) 0%, #f8fafc 70%)',
          cardBg: '#ffffff',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(225, 29, 72, 0.28)',
          logoBoxShadow: '0 10px 30px rgba(225, 29, 72, 0.15)',
          titleColor: '#0f172a',
          subtitleColor: '#475569',
          trackBg: 'rgba(225, 29, 72, 0.15)',
          accent: '#e11d48'
        };
      case 'sage':
        return {
          bg: '#f4f0e8',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(82, 120, 99, 0.14) 0%, #f4f0e8 70%)',
          cardBg: '#ffffff',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(82, 120, 99, 0.28)',
          logoBoxShadow: '0 10px 30px rgba(82, 120, 99, 0.15)',
          titleColor: '#1e2922',
          subtitleColor: '#4a5b50',
          trackBg: 'rgba(82, 120, 99, 0.15)',
          accent: '#527863'
        };
      case 'navy':
      default:
        return {
          bg: '#f8fafc',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(30, 58, 138, 0.12) 0%, #f8fafc 70%)',
          cardBg: '#ffffff',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(30, 58, 138, 0.28)',
          logoBoxShadow: '0 10px 30px rgba(30, 58, 138, 0.15)',
          titleColor: '#0f172a',
          subtitleColor: '#334155',
          trackBg: 'rgba(30, 58, 138, 0.14)',
          accent: '#1e3a8a'
        };
      case 'emerald':
        return {
          bg: '#080c14',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(16, 185, 129, 0.22) 0%, rgba(8, 12, 20, 0.98) 70%)',
          cardBg: '#0f172a',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(16, 185, 129, 0.35)',
          logoBoxShadow: '0 10px 30px rgba(16, 185, 129, 0.25)',
          titleColor: '#ffffff',
          subtitleColor: '#cbd5e1',
          trackBg: 'rgba(16, 185, 129, 0.18)',
          accent: '#10b981'
        };
    }
  };
