import {
  DEFAULT_PUBLIC_STORE_THEME,
  isDarkThemeName,
  isMerchantAdminPathname,
  normalizeMerchantAdminThemeMode,
  normalizePublicStoreTheme,
  readMerchantAdminTheme,
  resolveMerchantAdminDataTheme,
  type MerchantAdminThemeMode,
} from './merchantAdminThemeCore.ts';
import {
  normalizeStorefrontThemeConfig,
  writeServerInjectedStoreThemeConfig,
  type StorefrontThemeConfig,
} from './storefrontThemeStudio.ts';

export interface LoadingGateThemeStyles {
  themeId: string;
  isDark: boolean;
  bg: string;
  bgGradient: string;
  cardBg: string;
  logoBoxBg: string;
  logoBoxBorder: string;
  logoBoxShadow: string;
  titleColor: string;
  subtitleColor: string;
  trackBg: string;
  accent: string;
}

export interface ResolveLoadingGateThemeOptions {
  pathname?: string | null;
  storeSlug?: string | null;
  isMerchantAdmin?: boolean;
  merchantAdminMode?: MerchantAdminThemeMode | null;
  storeTheme?: string | null;
  hasLoadedStoreTheme?: boolean;
}

export type LoadingGateContextKind = 'merchant-admin' | 'platform-admin' | 'public-store' | 'portal';

export interface ResolvedLoadingGateContext {
  kind: LoadingGateContextKind;
  themeId: string;
  styles: LoadingGateThemeStyles;
  subtitle: string;
}

const VALID_PUBLIC_STORE_THEMES = new Set([
  'navy',
  'dark',
  'emerald',
  'cyberpunk',
  'ocean',
  'nordic',
  'pastel',
  'cream',
  'sage',
  'atelier',
  'velvet',
]);

export function isPlatformAdminConsolePathname(pathname?: string | null): boolean {
  const raw = String(pathname || '').trim().toLowerCase().replace(/\/+$/, '');
  if (!raw || raw === '/') return false;
  return (
    raw === '/admin' ||
    raw.startsWith('/admin/') ||
    raw === '/platform' ||
    raw.startsWith('/platform/') ||
    raw === '/ops' ||
    raw.startsWith('/ops/')
  );
}

export function sanitizePublicStoreTheme(raw?: string | null): string | null {
  const cleaned = String(raw || '').trim().toLowerCase();
  if (!cleaned || cleaned === 'admin-light' || cleaned === 'admin-dark') return null;
  if (VALID_PUBLIC_STORE_THEMES.has(cleaned)) return cleaned;
  return null;
}

export function readServerInjectedStoreTheme(slug?: string | null): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="catavor-store-theme"]');
    if (!meta) return null;
    const metaSlug = (meta.getAttribute('data-slug') || '').trim().toLowerCase();
    const targetSlug = String(slug || '').trim().toLowerCase();
    if (metaSlug && targetSlug && metaSlug !== targetSlug) {
      return null;
    }
    return sanitizePublicStoreTheme(meta.getAttribute('content'));
  } catch {
    return null;
  }
}

export function readCachedPublicStoreTheme(slug?: string | null): string | null {
  const cleanSlug = String(slug || '').trim().toLowerCase();
  if (!cleanSlug || typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(`catavor_store_${cleanSlug}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return sanitizePublicStoreTheme(parsed?.store_theme || parsed?.theme);
  } catch {
    return null;
  }
}

export function writeCachedPublicStoreTheme(
  slug?: string | null,
  themeName?: string | null,
  extra?: {
    store_title?: string;
    store_logo_url?: string;
    theme_config?: StorefrontThemeConfig | Record<string, unknown> | null;
  },
): void {
  const cleanSlug = String(slug || '').trim().toLowerCase();
  if (!cleanSlug || typeof window === 'undefined' || !window.localStorage) return;
  const normalized = normalizePublicStoreTheme(themeName);
  const normalizedCfg = extra?.theme_config
    ? normalizeStorefrontThemeConfig(extra.theme_config, normalized)
    : null;
  try {
    const key = `catavor_store_${cleanSlug}`;
    const existingRaw = window.localStorage.getItem(key);
    let parsed: Record<string, unknown> = {};
    if (existingRaw) {
      const candidate = JSON.parse(existingRaw);
      if (candidate && typeof candidate === 'object') {
        parsed = candidate as Record<string, unknown>;
      }
    }
    parsed.slug = cleanSlug;
    parsed.store_theme = normalized;
    if (normalizedCfg) parsed.theme_config = normalizedCfg;
    if (extra?.store_title) parsed.store_title = extra.store_title;
    if (extra?.store_logo_url) parsed.store_logo_url = extra.store_logo_url;
    window.localStorage.setItem(key, JSON.stringify(parsed));
    if (typeof document !== 'undefined') {
      const meta = document.querySelector<HTMLMetaElement>('meta[name="catavor-store-theme"]');
      if (meta) {
        const metaSlug = (meta.getAttribute('data-slug') || '').trim().toLowerCase();
        if (!metaSlug || metaSlug === cleanSlug) {
          meta.setAttribute('content', normalized);
          meta.setAttribute('data-slug', cleanSlug);
        }
      }
      if (normalizedCfg) {
        writeServerInjectedStoreThemeConfig(cleanSlug, normalizedCfg);
      }
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function readPlatformAdminThemeMode(): MerchantAdminThemeMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'dark';
    const raw = window.localStorage.getItem('catavor_admin_theme_mode');
    return String(raw || '').trim().toLowerCase() === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function getThemeGateStyles(
  themeName?: string,
  isPortalMode: boolean = false,
): LoadingGateThemeStyles {
  const normalized = String(themeName || '').trim().toLowerCase();

  if (isPortalMode || normalized === 'portal') {
    return {
      themeId: 'portal',
      isDark: false,
      bg: '#f8fafc',
      bgGradient: 'radial-gradient(circle at 50% 35%, #eff6ff 0%, #f8fafc 70%)',
      cardBg: '#ffffff',
      logoBoxBg: '#ffffff',
      logoBoxBorder: '1px solid #e2e8f0',
      logoBoxShadow: '0 10px 30px rgba(37, 99, 235, 0.08)',
      titleColor: '#0f172a',
      subtitleColor: '#475569',
      trackBg: 'rgba(37, 99, 235, 0.15)',
      accent: '#2563eb',
    };
  }

  switch (normalized) {
    case 'admin-light':
      return {
        themeId: 'admin-light',
        isDark: false,
        bg: '#f8fafc',
        bgGradient: 'radial-gradient(circle at 50% 35%, #eff6ff 0%, #f8fafc 70%)',
        cardBg: '#ffffff',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '1px solid #e2e8f0',
        logoBoxShadow: '0 10px 30px rgba(37, 99, 235, 0.08)',
        titleColor: '#0f172a',
        subtitleColor: '#475569',
        trackBg: 'rgba(37, 99, 235, 0.15)',
        accent: '#2563eb',
      };
    case 'admin-dark':
      return {
        themeId: 'admin-dark',
        isDark: true,
        bg: '#0b1120',
        bgGradient: 'radial-gradient(circle at 50% 35%, rgba(96, 165, 250, 0.16) 0%, #0b1120 72%)',
        cardBg: '#111827',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '1px solid rgba(96, 165, 250, 0.30)',
        logoBoxShadow: '0 12px 32px rgba(2, 6, 23, 0.55)',
        titleColor: '#f1f5f9',
        subtitleColor: '#cbd5e1',
        trackBg: 'rgba(96, 165, 250, 0.20)',
        accent: '#60a5fa',
      };
    case 'dark':
      return {
        themeId: 'dark',
        isDark: true,
        bg: '#080c14',
        bgGradient: 'radial-gradient(circle at 50% 35%, rgba(16, 185, 129, 0.18) 0%, #080c14 72%)',
        cardBg: '#0f172a',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '1px solid rgba(16, 185, 129, 0.35)',
        logoBoxShadow: '0 10px 30px rgba(16, 185, 129, 0.22)',
        titleColor: '#ffffff',
        subtitleColor: '#cbd5e1',
        trackBg: 'rgba(16, 185, 129, 0.18)',
        accent: '#10b981',
      };
    case 'emerald':
      return {
        themeId: 'emerald',
        isDark: true,
        bg: '#080c14',
        bgGradient: 'radial-gradient(circle at 50% 35%, rgba(16, 185, 129, 0.22) 0%, #080c14 72%)',
        cardBg: '#0f172a',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '1px solid rgba(16, 185, 129, 0.35)',
        logoBoxShadow: '0 10px 30px rgba(16, 185, 129, 0.25)',
        titleColor: '#ffffff',
        subtitleColor: '#cbd5e1',
        trackBg: 'rgba(16, 185, 129, 0.18)',
        accent: '#10b981',
      };
    case 'nordic':
      return {
        themeId: 'nordic',
        isDark: true,
        bg: '#0f141a',
        bgGradient: 'radial-gradient(circle at 50% 35%, rgba(124, 160, 190, 0.22) 0%, #0f141a 72%)',
        cardBg: '#17202a',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '1px solid rgba(142, 176, 204, 0.35)',
        logoBoxShadow: '0 10px 30px rgba(91, 124, 153, 0.25)',
        titleColor: '#f8fafc',
        subtitleColor: '#cbd5e1',
        trackBg: 'rgba(124, 160, 190, 0.20)',
        accent: '#7ca0be',
      };
    case 'cyberpunk':
      return {
        themeId: 'cyberpunk',
        isDark: true,
        bg: '#0b0716',
        bgGradient: 'radial-gradient(circle at 50% 35%, rgba(180, 110, 248, 0.22) 0%, #0b0716 72%)',
        cardBg: '#150d2a',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '1px solid rgba(180, 110, 248, 0.35)',
        logoBoxShadow: '0 10px 30px rgba(168, 85, 247, 0.25)',
        titleColor: '#ffffff',
        subtitleColor: '#e9d5ff',
        trackBg: 'rgba(180, 110, 248, 0.20)',
        accent: '#b46ef8',
      };
    case 'ocean':
      return {
        themeId: 'ocean',
        isDark: true,
        bg: '#081021',
        bgGradient: 'radial-gradient(circle at 50% 35%, rgba(79, 148, 250, 0.22) 0%, #081021 72%)',
        cardBg: '#0f1c38',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '1px solid rgba(79, 148, 250, 0.35)',
        logoBoxShadow: '0 10px 30px rgba(59, 130, 246, 0.25)',
        titleColor: '#ffffff',
        subtitleColor: '#bfdbfe',
        trackBg: 'rgba(79, 148, 250, 0.20)',
        accent: '#4f94fa',
      };
    case 'pastel':
      return {
        themeId: 'pastel',
        isDark: false,
        bg: '#f8fafc',
        bgGradient: 'radial-gradient(circle at 50% 35%, rgba(212, 22, 66, 0.12) 0%, #f8fafc 70%)',
        cardBg: '#ffffff',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '1px solid rgba(212, 22, 66, 0.26)',
        logoBoxShadow: '0 10px 30px rgba(212, 22, 66, 0.14)',
        titleColor: '#0f172a',
        subtitleColor: '#334155',
        trackBg: 'rgba(212, 22, 66, 0.15)',
        accent: '#d41642',
      };
    case 'cream':
      return {
        themeId: 'cream',
        isDark: false,
        bg: '#faf7f2',
        bgGradient: 'radial-gradient(circle at 50% 35%, rgba(15, 81, 50, 0.10) 0%, #faf7f2 70%)',
        cardBg: '#ffffff',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '1px solid rgba(15, 81, 50, 0.22)',
        logoBoxShadow: '0 10px 30px rgba(15, 81, 50, 0.12)',
        titleColor: '#1c2a24',
        subtitleColor: '#4a5d54',
        trackBg: 'rgba(15, 81, 50, 0.14)',
        accent: '#0f5132',
      };
    case 'sage':
      return {
        themeId: 'sage',
        isDark: false,
        bg: '#f4f0e8',
        bgGradient: 'radial-gradient(circle at 50% 35%, rgba(65, 97, 79, 0.14) 0%, #f4f0e8 70%)',
        cardBg: '#ffffff',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '1px solid rgba(65, 97, 79, 0.26)',
        logoBoxShadow: '0 10px 30px rgba(65, 97, 79, 0.14)',
        titleColor: '#1e2922',
        subtitleColor: '#4a5b50',
        trackBg: 'rgba(65, 97, 79, 0.15)',
        accent: '#41614f',
      };
    case 'atelier':
      return {
        themeId: 'atelier',
        isDark: false,
        bg: '#faf6f0',
        bgGradient: 'radial-gradient(circle at 50% 30%, rgba(164, 117, 81, 0.11) 0%, #faf6f0 72%)',
        cardBg: '#fffdf9',
        logoBoxBg: '#fffdf9',
        logoBoxBorder: '1px solid rgba(107, 66, 38, 0.24)',
        logoBoxShadow: '0 12px 32px rgba(45, 29, 20, 0.08)',
        titleColor: '#1f1815',
        subtitleColor: '#4e423b',
        trackBg: 'rgba(107, 66, 38, 0.14)',
        accent: '#6b4226',
      };
    case 'velvet':
      return {
        themeId: 'velvet',
        isDark: true,
        bg: '#130b0f',
        bgGradient: 'radial-gradient(circle at 50% 30%, rgba(224, 134, 154, 0.16) 0%, #130b0f 74%)',
        cardBg: '#1d1217',
        logoBoxBg: '#fffdf9',
        logoBoxBorder: '1px solid rgba(224, 134, 154, 0.34)',
        logoBoxShadow: '0 14px 36px rgba(0, 0, 0, 0.55)',
        titleColor: '#f7efea',
        subtitleColor: '#d8c6cc',
        trackBg: 'rgba(224, 134, 154, 0.20)',
        accent: '#e0869a',
      };
    case 'navy':
    default:
      return {
        themeId: DEFAULT_PUBLIC_STORE_THEME,
        isDark: false,
        bg: '#f8fafc',
        bgGradient: 'radial-gradient(circle at 50% 35%, rgba(37, 99, 235, 0.10) 0%, #f8fafc 70%)',
        cardBg: '#ffffff',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '1px solid rgba(37, 99, 235, 0.22)',
        logoBoxShadow: '0 10px 30px rgba(37, 99, 235, 0.10)',
        titleColor: '#0f172a',
        subtitleColor: '#475569',
        trackBg: 'rgba(37, 99, 235, 0.15)',
        accent: '#2563eb',
      };
  }
}

export function resolveLoadingGateTheme(
  options: ResolveLoadingGateThemeOptions,
): ResolvedLoadingGateContext {
  const pathname =
    options.pathname !== undefined
      ? options.pathname || '/'
      : typeof window !== 'undefined'
        ? window.location.pathname
        : '/';

  // 1. Platform Staff Console (/admin, /platform, /ops)
  if (isPlatformAdminConsolePathname(pathname)) {
    const platformMode = readPlatformAdminThemeMode();
    const themeId = resolveMerchantAdminDataTheme(platformMode);
    return {
      kind: 'platform-admin',
      themeId,
      styles: getThemeGateStyles(themeId, false),
      subtitle: 'Mempersiapkan Konsol Platform...',
    };
  }

  // 2. Merchant Admin Panel (/<slug>/admin...) strictly uses Merchant Admin Light/Dark preference
  const inMerchantAdmin =
    options.isMerchantAdmin === true || isMerchantAdminPathname(pathname);
  if (inMerchantAdmin) {
    const resolvedMode = options.merchantAdminMode
      ? normalizeMerchantAdminThemeMode(options.merchantAdminMode)
      : readMerchantAdminTheme();
    const themeId = resolveMerchantAdminDataTheme(resolvedMode);
    return {
      kind: 'merchant-admin',
      themeId,
      styles: getThemeGateStyles(themeId, false),
      subtitle: 'Mempersiapkan Panel Admin...',
    };
  }

  // 3. Portal / Landing / Auth / Policy pages (no active store slug)
  const slug = String(options.storeSlug || '').trim().toLowerCase();
  if (!slug) {
    return {
      kind: 'portal',
      themeId: 'portal',
      styles: getThemeGateStyles('portal', true),
      subtitle: 'Platform Katalog Digital & Biolink Usaha',
    };
  }

  // 4. Public Storefront: strictly follows the store's selected public theme
  const liveTheme = options.hasLoadedStoreTheme ? sanitizePublicStoreTheme(options.storeTheme) : null;
  const ssrTheme = readServerInjectedStoreTheme(slug);
  const cachedTheme = readCachedPublicStoreTheme(slug);
  const fallbackProvidedTheme = sanitizePublicStoreTheme(options.storeTheme);

  const resolvedPublicTheme =
    liveTheme ||
    ssrTheme ||
    cachedTheme ||
    fallbackProvidedTheme ||
    DEFAULT_PUBLIC_STORE_THEME;

  return {
    kind: 'public-store',
    themeId: resolvedPublicTheme,
    styles: getThemeGateStyles(resolvedPublicTheme, false),
    subtitle: 'Mempersiapkan Halaman...',
  };
}

export { isDarkThemeName };
