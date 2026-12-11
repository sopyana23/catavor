import { getCustomDomainMeta } from '../../../shared/custom-domain/hostContext';

export const RESERVED_SLUGS = [
  'api', 'sanctum', 'desktop', 'tablet', 'mobile', 'assets', 'login', 'forgot-password', 'reset-password', 'register', 'checkout', 'admin', 'platform', 'ops',
  'system', 'dashboard', 'settings', 'pengaturan', 'help', 'bantuan', 'support',
  'catalogs', 'select-catalog', 'stores', 'u', 'preview',
  'tentang-kami', 'tentang', 'about', 'kontak', 'contact',
  'terms', 'privacy', 'syarat-ketentuan', 'kebijakan-privasi', 'acceptable-use', 'acceptable_use', 'ketentuan-penggunaan',
  'policies', 'kebijakan', 'legal', 'prohibited', 'barang-terlarang',
  'subscription', 'ketentuan-langganan', 'langganan', 'transactions', 'pedoman-transaksi', 'moderation', 'standar-moderasi'
];

export const isCatalogChooserRoute = (path: string): boolean => {
  const p = path.toLowerCase().replace(/\/$/, '');
  return p === '/catalogs' || p === '/select-catalog' || p === '/stores';
};

export const extractSlugFromPath = (pathname: string): string | null => {
  const customSlug = getCustomDomainMeta().slug;
  if (customSlug) return customSlug;
  if (!pathname) return null;
  const parts = pathname.split('?')[0].split('/').filter(Boolean);
  if (parts.length === 0) return null;
  // Format /u/:slug atau /login/:slug atau /login/:slug/admin
  if ((parts[0].toLowerCase() === 'u' || parts[0].toLowerCase() === 'login') && parts.length > 1 && !RESERVED_SLUGS.includes(parts[1].toLowerCase())) {
    return parts[1].toLowerCase();
  }
  // Format /:slug or /:slug/admin or /:slug/login
  if (!RESERVED_SLUGS.includes(parts[0].toLowerCase())) {
    return parts[0].toLowerCase();
  }
  if (typeof window !== 'undefined') {
    try {
      const q = new URLSearchParams(window.location.search).get('slug');
      if (q && !RESERVED_SLUGS.includes(q.toLowerCase())) return q.toLowerCase();
    } catch { }
  }
  return null;
};

export { getThemeGateStyles } from '../../../shared/theme/loadingGateTheme';
