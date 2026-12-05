import { getCustomDomainMeta } from '../../../shared/custom-domain/hostContext';

export const RESERVED_SLUGS = [
  'api', 'sanctum', 'desktop', 'tablet', 'mobile', 'assets', 'login', 'forgot-password', 'reset-password', 'register', 'checkout', 'admin', 'platform', 'ops',
  'system', 'dashboard', 'settings', 'pengaturan', 'help', 'bantuan', 'support',
  'catalogs', 'select-catalog', 'stores', 'u',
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
  }
};
