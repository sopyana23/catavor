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
  FONT_PAIRING_MAP,
  normalizeStorefrontThemeConfig,
  readServerInjectedStoreThemeConfig,
  resolveAccessibleAccent,
  sanitizePaletteId,
  writeServerInjectedStoreThemeConfig,
  type CardRadiusId,
  type PublicPaletteId,
  type StorefrontThemeConfig,
  type SurfaceStyleId,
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

export interface LoadingGateLogoFrameStyle {
  borderRadius: string;
  border: string;
  boxShadow: string;
  backgroundColor: string;
  backdropFilter?: string;
  WebkitBackdropFilter?: string;
  padding: string;
  overflow: 'hidden';
  objectFit: 'cover' | 'contain';
  imgBorderRadius: string;
  progressRadius: string;
}

export interface ResolveLoadingGateThemeOptions {
  pathname?: string | null;
  storeSlug?: string | null;
  isMerchantAdmin?: boolean;
  merchantAdminMode?: MerchantAdminThemeMode | null;
  storeTheme?: string | null;
  storeThemeConfig?: StorefrontThemeConfig | Record<string, unknown> | string | null;
  hasLoadedStoreTheme?: boolean;
}

export type LoadingGateContextKind = 'merchant-admin' | 'platform-admin' | 'public-store' | 'portal';

export interface ResolvedLoadingGateContext {
  kind: LoadingGateContextKind;
  themeId: string;
  surfaceStyle: SurfaceStyleId;
  themeConfig: StorefrontThemeConfig | null;
  headingFontFamily: string;
  bodyFontFamily: string;
  styles: LoadingGateThemeStyles;
  subtitle: string;
}

export interface ResolveLoadingGateDisplayLogoOptions {
  kind: LoadingGateContextKind;
  storeSlug?: string | null;
  liveStoreLogoUrl?: string | null;
  hasLoadedStore?: boolean;
  initialFastLogo?: string | null;
  platformLogo?: string | null;
}

export interface ResolvedLoadingGateLogo {
  src: string | null;
  source: 'platform' | 'merchant' | 'none';
}

export interface ResolveLoadingGateDisplayTitleOptions {
  kind: LoadingGateContextKind;
  storeSlug?: string | null;
  liveStoreTitle?: string | null;
  platformTitle?: string | null;
}

const DEFAULT_GATE_HEADING_FONT = "'Outfit', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
const DEFAULT_GATE_BODY_FONT = "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

const VALID_SURFACE_STYLES = new Set<SurfaceStyleId>([
  'default',
  'hairline',
  'elevated',
  'sharp',
  'glass',
  'crayon',
  'sketch',
  'risograph',
  'notebook-tab',
]);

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
  'obsidian',
  'crayon',
  'sketchbook',
  'chalkboard',
  'monochrome',
  'sunny',
  'blueprint',
  'noir-ink',
  'kraft',
  'risograph',
  'sepia',
]);

export function sanitizeGateLogoUrl(raw?: string | null): string | null {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return null;
  if (cleaned === 'null' || cleaned === 'undefined') return null;
  return cleaned;
}

export function sanitizeSurfaceStyle(raw?: string | null): SurfaceStyleId | null {
  const cleaned = String(raw || '').trim().toLowerCase() as SurfaceStyleId;
  return VALID_SURFACE_STYLES.has(cleaned) ? cleaned : null;
}

export function readServerInjectedPlatformLogo(): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="catavor-platform-logo"]');
    if (!meta) return null;
    return sanitizeGateLogoUrl(meta.getAttribute('content'));
  } catch {
    return null;
  }
}

export function readServerInjectedStoreLogo(
  slug?: string | null,
): { found: boolean; url: string | null } {
  if (typeof document === 'undefined') return { found: false, url: null };
  try {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="catavor-store-logo"]');
    if (!meta) return { found: false, url: null };
    const metaSlug = (meta.getAttribute('data-slug') || '').trim().toLowerCase();
    const targetSlug = String(slug || '').trim().toLowerCase();
    if (metaSlug && targetSlug && metaSlug !== targetSlug) {
      return { found: false, url: null };
    }
    return { found: true, url: sanitizeGateLogoUrl(meta.getAttribute('content')) };
  } catch {
    return { found: false, url: null };
  }
}

export function readServerInjectedStoreTitle(slug?: string | null): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="catavor-store-title"]');
    if (!meta) return null;
    const metaSlug = (meta.getAttribute('data-slug') || '').trim().toLowerCase();
    const targetSlug = String(slug || '').trim().toLowerCase();
    if (metaSlug && targetSlug && metaSlug !== targetSlug) {
      return null;
    }
    const content = String(meta.getAttribute('content') || '').trim();
    return content && content !== 'Catavor' ? content : null;
  } catch {
    return null;
  }
}

export function readCachedPublicStoreLogo(slug?: string | null): string | null {
  const cleanSlug = String(slug || '').trim().toLowerCase();
  if (!cleanSlug || typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(`catavor_store_${cleanSlug}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      const fromStore = sanitizeGateLogoUrl(parsed?.store_logo_url || parsed?.logo_url);
      if (fromStore) return fromStore;
    }
    return sanitizeGateLogoUrl(window.localStorage.getItem(`catavor_logo_b64_${cleanSlug}`));
  } catch {
    return null;
  }
}

export function readCachedPublicStoreTitle(slug?: string | null): string | null {
  const cleanSlug = String(slug || '').trim().toLowerCase();
  if (!cleanSlug || typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(`catavor_store_${cleanSlug}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const title = String(parsed?.store_title || parsed?.name || '').trim();
    return title && title !== 'Catavor' ? title : null;
  } catch {
    return null;
  }
}

export function readCachedPublicStoreThemeConfig(
  slug?: string | null,
  fallbackTheme?: string | null,
): StorefrontThemeConfig | null {
  const cleanSlug = String(slug || '').trim().toLowerCase();
  if (!cleanSlug || typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(`catavor_store_${cleanSlug}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.theme_config) return null;
    return normalizeStorefrontThemeConfig(
      parsed.theme_config,
      fallbackTheme || parsed.store_theme || parsed.theme,
    );
  } catch {
    return null;
  }
}

const VALID_CARD_RADII = new Set<CardRadiusId>(['auto', 'sharp', 'soft', 'rounded', 'organic']);

function sanitizeGateCardRadius(raw?: string | null): CardRadiusId | null {
  const cleaned = String(raw || '').trim().toLowerCase() as CardRadiusId;
  return VALID_CARD_RADII.has(cleaned) ? cleaned : null;
}

function readDomSurfaceStyle(): SurfaceStyleId | null {
  if (typeof document === 'undefined' || !document.documentElement) return null;
  try {
    return sanitizeSurfaceStyle(document.documentElement.getAttribute?.('data-surface'));
  } catch {
    return null;
  }
}

function readDomCardRadius(): CardRadiusId | null {
  if (typeof document === 'undefined' || !document.documentElement) return null;
  try {
    return sanitizeGateCardRadius(document.documentElement.getAttribute?.('data-card-radius'));
  } catch {
    return null;
  }
}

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
  if (VALID_PUBLIC_STORE_THEMES.has(cleaned)) return normalizePublicStoreTheme(cleaned);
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
    if (extra && 'store_logo_url' in extra) {
      const sanitizedLogo = sanitizeGateLogoUrl(extra.store_logo_url);
      if (sanitizedLogo) {
        parsed.store_logo_url = sanitizedLogo;
      } else {
        delete parsed.store_logo_url;
        delete parsed.logo_url;
        try {
          window.localStorage.removeItem(`catavor_logo_b64_${cleanSlug}`);
        } catch {
          // Ignore storage errors
        }
      }
    }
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
      if (extra && 'store_logo_url' in extra) {
        const logoMeta = document.querySelector<HTMLMetaElement>('meta[name="catavor-store-logo"]');
        if (logoMeta) {
          const metaSlug = (logoMeta.getAttribute('data-slug') || '').trim().toLowerCase();
          if (!metaSlug || metaSlug === cleanSlug) {
            logoMeta.setAttribute('content', sanitizeGateLogoUrl(extra.store_logo_url) || '');
            logoMeta.setAttribute('data-slug', cleanSlug);
          }
        }
      }
      if (extra?.store_title) {
        const titleMeta = document.querySelector<HTMLMetaElement>('meta[name="catavor-store-title"]');
        if (titleMeta) {
          const metaSlug = (titleMeta.getAttribute('data-slug') || '').trim().toLowerCase();
          if (!metaSlug || metaSlug === cleanSlug) {
            titleMeta.setAttribute('content', extra.store_title);
            titleMeta.setAttribute('data-slug', cleanSlug);
          }
        }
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

  const canonical =
    normalized === 'admin-light' || normalized === 'admin-dark'
      ? normalized
      : normalizePublicStoreTheme(normalized);

  switch (canonical) {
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
    case 'pastel':
      return {
        themeId: 'pastel',
        isDark: false,
        bg: '#fdf6f7',
        bgGradient: 'radial-gradient(circle at 50% 35%, rgba(166, 29, 76, 0.10) 0%, #fdf6f7 72%)',
        cardBg: '#fffbfc',
        logoBoxBg: '#fffbfc',
        logoBoxBorder: '1px solid rgba(166, 29, 76, 0.24)',
        logoBoxShadow: '0 10px 30px rgba(166, 29, 76, 0.12)',
        titleColor: '#26171d',
        subtitleColor: '#5b434c',
        trackBg: 'rgba(166, 29, 76, 0.14)',
        accent: '#a61d4c',
      };
    case 'obsidian':
      return {
        themeId: 'obsidian',
        isDark: true,
        bg: '#0c0c0e',
        bgGradient: 'radial-gradient(circle at 50% 30%, rgba(212, 176, 140, 0.14) 0%, #0c0c0e 74%)',
        cardBg: '#161619',
        logoBoxBg: '#fafafa',
        logoBoxBorder: '1px solid rgba(212, 176, 140, 0.32)',
        logoBoxShadow: '0 14px 36px rgba(0, 0, 0, 0.60)',
        titleColor: '#fafafa',
        subtitleColor: '#d4d4d8',
        trackBg: 'rgba(212, 176, 140, 0.20)',
        accent: '#d4b08c',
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
    case 'crayon':
      return {
        themeId: 'crayon',
        isDark: false,
        bg: '#fffbf2',
        bgGradient: 'radial-gradient(circle at 22% 24%, rgba(224, 49, 75, 0.11) 0%, transparent 45%), radial-gradient(circle at 78% 72%, rgba(37, 99, 235, 0.10) 0%, #fffbf2 68%)',
        cardBg: '#ffffff',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '2.5px solid #1e1b2e',
        logoBoxShadow: '4px 4px 0px #eab308',
        titleColor: '#1e1b2e',
        subtitleColor: '#48425e',
        trackBg: 'rgba(200, 35, 55, 0.16)',
        accent: '#c82337',
      };
    case 'sketchbook':
      return {
        themeId: 'sketchbook',
        isDark: false,
        bg: '#f7f4ec',
        bgGradient: 'radial-gradient(circle at 50% 35%, rgba(31, 75, 143, 0.08) 0%, #f7f4ec 72%)',
        cardBg: '#fffef9',
        logoBoxBg: '#fffef9',
        logoBoxBorder: '2px solid #1a1916',
        logoBoxShadow: '4px 4px 0px rgba(26, 25, 22, 0.72)',
        titleColor: '#1a1916',
        subtitleColor: '#46443d',
        trackBg: 'rgba(31, 75, 143, 0.16)',
        accent: '#1f4b8f',
      };
    case 'chalkboard':
      return {
        themeId: 'chalkboard',
        isDark: true,
        bg: '#111614',
        bgGradient: 'radial-gradient(circle at 50% 32%, rgba(244, 201, 93, 0.14) 0%, #111614 74%)',
        cardBg: '#181f1c',
        logoBoxBg: '#181f1c',
        logoBoxBorder: '2px solid rgba(244, 241, 230, 0.78)',
        logoBoxShadow: '4px 4px 0px rgba(244, 201, 93, 0.65)',
        titleColor: '#f4f1e6',
        subtitleColor: '#cdd4cc',
        trackBg: 'rgba(244, 201, 93, 0.22)',
        accent: '#f4c95d',
      };
    case 'monochrome':
      return {
        themeId: 'monochrome',
        isDark: false,
        bg: '#f5f5f5',
        bgGradient: 'radial-gradient(circle at 50% 34%, rgba(17, 17, 17, 0.05) 0%, #f5f5f5 72%)',
        cardBg: '#ffffff',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '2px solid #0a0a0a',
        logoBoxShadow: '4px 4px 0px rgba(10, 10, 10, 0.85)',
        titleColor: '#0a0a0a',
        subtitleColor: '#404040',
        trackBg: 'rgba(17, 17, 17, 0.14)',
        accent: '#111111',
      };
    case 'sunny':
      return {
        themeId: 'sunny',
        isDark: false,
        bg: '#fef8e4',
        bgGradient: 'radial-gradient(circle at 24% 26%, rgba(24, 80, 184, 0.09) 0%, transparent 48%), radial-gradient(circle at 76% 74%, rgba(217, 119, 6, 0.11) 0%, #fef8e4 68%)',
        cardBg: '#ffffff',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '2.5px solid #1f1910',
        logoBoxShadow: '4px 4px 0px #1850b8',
        titleColor: '#1f1910',
        subtitleColor: '#4d412f',
        trackBg: 'rgba(24, 80, 184, 0.16)',
        accent: '#1850b8',
      };
    case 'blueprint':
      return {
        themeId: 'blueprint',
        isDark: true,
        bg: '#081424',
        bgGradient: 'radial-gradient(circle at 50% 30%, rgba(125, 211, 252, 0.16) 0%, #081424 74%)',
        cardBg: '#0d1d33',
        logoBoxBg: '#0d1d33',
        logoBoxBorder: '2px solid rgba(125, 211, 252, 0.72)',
        logoBoxShadow: '4px 4px 0px rgba(125, 211, 252, 0.45)',
        titleColor: '#f0f7ff',
        subtitleColor: '#c4daf2',
        trackBg: 'rgba(125, 211, 252, 0.22)',
        accent: '#7dd3fc',
      };
    case 'noir-ink':
      return {
        themeId: 'noir-ink',
        isDark: true,
        bg: '#090909',
        bgGradient: 'radial-gradient(circle at 50% 32%, rgba(255, 255, 255, 0.08) 0%, #090909 74%)',
        cardBg: '#141414',
        logoBoxBg: '#141414',
        logoBoxBorder: '2px solid rgba(250, 250, 250, 0.85)',
        logoBoxShadow: '4px 4px 0px rgba(250, 250, 250, 0.48)',
        titleColor: '#fafafa',
        subtitleColor: '#d4d4d4',
        trackBg: 'rgba(255, 255, 255, 0.18)',
        accent: '#f5f5f5',
      };
    case 'kraft':
      return {
        themeId: 'kraft',
        isDark: false,
        bg: '#f7efdf',
        bgGradient: 'radial-gradient(circle at 50% 34%, rgba(122, 51, 20, 0.09) 0%, #f7efdf 72%)',
        cardBg: '#fdf9f0',
        logoBoxBg: '#fdf9f0',
        logoBoxBorder: '1.5px solid rgba(92, 61, 30, 0.72)',
        logoBoxShadow: '0 4px 0 rgba(122, 51, 20, 0.35)',
        titleColor: '#221911',
        subtitleColor: '#4d3b2b',
        trackBg: 'rgba(122, 51, 20, 0.16)',
        accent: '#7a3314',
      };
    case 'risograph':
      return {
        themeId: 'risograph',
        isDark: false,
        bg: '#f2f5fb',
        bgGradient: 'radial-gradient(circle at 26% 24%, rgba(21, 69, 168, 0.11) 0%, transparent 48%), radial-gradient(circle at 76% 74%, rgba(168, 16, 84, 0.10) 0%, #f2f5fb 68%)',
        cardBg: '#ffffff',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '2px solid #101830',
        logoBoxShadow: '4px 4px 0px #1545a8',
        titleColor: '#101830',
        subtitleColor: '#394666',
        trackBg: 'rgba(21, 69, 168, 0.16)',
        accent: '#1545a8',
      };
    case 'sepia':
      return {
        themeId: 'sepia',
        isDark: true,
        bg: '#140f0b',
        bgGradient: 'radial-gradient(circle at 50% 32%, rgba(230, 185, 122, 0.15) 0%, #140f0b 74%)',
        cardBg: '#1e1711',
        logoBoxBg: '#1e1711',
        logoBoxBorder: '2px solid rgba(230, 185, 122, 0.72)',
        logoBoxShadow: '4px 4px 0px rgba(230, 185, 122, 0.42)',
        titleColor: '#f6ecde',
        subtitleColor: '#d9c8b4',
        trackBg: 'rgba(230, 185, 122, 0.22)',
        accent: '#e6b97a',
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

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return `rgba(37, 99, 235, ${alpha})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function resolveStoreThemeConfigForGate(
  slug: string,
  fallbackPalette: string,
  liveConfig: StorefrontThemeConfig | Record<string, unknown> | string | null | undefined,
  hasLoadedStoreTheme: boolean,
): StorefrontThemeConfig | null {
  const parseCandidate = (
    raw: StorefrontThemeConfig | Record<string, unknown> | string | null | undefined,
  ): StorefrontThemeConfig | null => {
    if (!raw) return null;
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (!trimmed.startsWith('{')) return null;
    }
    return normalizeStorefrontThemeConfig(raw, fallbackPalette);
  };

  if (hasLoadedStoreTheme && liveConfig) {
    return parseCandidate(liveConfig);
  }
  const ssrCfg = readServerInjectedStoreThemeConfig(slug);
  if (ssrCfg) return ssrCfg;
  const cachedCfg = readCachedPublicStoreThemeConfig(slug, fallbackPalette);
  if (cachedCfg) return cachedCfg;
  if (liveConfig) {
    return parseCandidate(liveConfig);
  }
  return null;
}

export function resolveLoadingGateDisplayLogo(
  options: ResolveLoadingGateDisplayLogoOptions,
): ResolvedLoadingGateLogo {
  // Portal, Platform Admin, and Merchant Admin ALWAYS use the default Catavor platform logo.
  if (
    options.kind === 'portal' ||
    options.kind === 'platform-admin' ||
    options.kind === 'merchant-admin'
  ) {
    const src = sanitizeGateLogoUrl(options.platformLogo) || readServerInjectedPlatformLogo();
    return { src, source: src ? 'platform' : 'none' };
  }

  // Public storefront catalogs ONLY show the merchant's uploaded logo (NEVER fall back to Catavor).
  if (options.hasLoadedStore === true) {
    const liveSrc = sanitizeGateLogoUrl(options.liveStoreLogoUrl);
    return { src: liveSrc, source: liveSrc ? 'merchant' : 'none' };
  }

  const slug = String(options.storeSlug || '').trim().toLowerCase();
  if (slug) {
    const ssrLogo = readServerInjectedStoreLogo(slug);
    if (ssrLogo.found) {
      return { src: ssrLogo.url, source: ssrLogo.url ? 'merchant' : 'none' };
    }
  }

  const merchantSrc =
    sanitizeGateLogoUrl(options.liveStoreLogoUrl) ||
    sanitizeGateLogoUrl(options.initialFastLogo) ||
    (slug ? readCachedPublicStoreLogo(slug) : null);

  return { src: merchantSrc, source: merchantSrc ? 'merchant' : 'none' };
}

export function resolveLoadingGateDisplayTitle(
  options: ResolveLoadingGateDisplayTitleOptions,
): string {
  // Merchant Admin loading gate always shows hardcoded 'Catavor', never the active store's title.
  if (options.kind === 'merchant-admin') {
    return 'Catavor';
  }
  const fallbackPlatformTitle = String(options.platformTitle || '').trim() || 'Catavor';
  if (options.kind === 'platform-admin' || options.kind === 'portal') {
    return fallbackPlatformTitle;
  }

  const slug = String(options.storeSlug || '').trim().toLowerCase();
  const liveTitle = String(options.liveStoreTitle || '').trim();
  if (liveTitle && liveTitle !== 'Catavor') {
    return liveTitle;
  }
  if (slug) {
    const ssrTitle = readServerInjectedStoreTitle(slug);
    if (ssrTitle) return ssrTitle;
    const cachedTitle = readCachedPublicStoreTitle(slug);
    if (cachedTitle) return cachedTitle;
    return slug.charAt(0).toUpperCase() + slug.slice(1);
  }
  return fallbackPlatformTitle;
}

export function resolveLoadingGateLogoFrameStyle(
  surfaceStyle: SurfaceStyleId,
  themeStyles: LoadingGateThemeStyles,
  source: 'platform' | 'merchant' | 'none',
  cardRadius?: CardRadiusId | string | null,
): LoadingGateLogoFrameStyle {
  if (source === 'platform') {
    return {
      borderRadius: '1.25rem',
      border: themeStyles.logoBoxBorder,
      boxShadow: themeStyles.logoBoxShadow,
      backgroundColor: themeStyles.logoBoxBg,
      padding: '0.75rem',
      overflow: 'hidden',
      objectFit: 'contain',
      imgBorderRadius: '0.25rem',
      progressRadius: '2px',
    };
  }

  let base: LoadingGateLogoFrameStyle;
  switch (surfaceStyle) {
    case 'elevated':
      base = {
        borderRadius: '999px',
        border: themeStyles.isDark
          ? '2px solid rgba(255, 255, 255, 0.20)'
          : '2px solid rgba(255, 255, 255, 0.94)',
        boxShadow: themeStyles.isDark
          ? `0 0 0 1px ${hexToRgba(themeStyles.accent, 0.28)}, ${themeStyles.logoBoxShadow}`
          : `0 0 0 1px ${hexToRgba(themeStyles.accent, 0.16)}, ${themeStyles.logoBoxShadow}`,
        backgroundColor: themeStyles.cardBg,
        padding: '0px',
        overflow: 'hidden',
        objectFit: 'cover',
        imgBorderRadius: '999px',
        progressRadius: '999px',
      };
      break;
    case 'hairline':
      base = {
        borderRadius: '12px',
        border: themeStyles.logoBoxBorder,
        boxShadow: themeStyles.isDark
          ? '0 8px 24px rgba(0, 0, 0, 0.36)'
          : '0 6px 20px rgba(15, 23, 42, 0.06)',
        backgroundColor: themeStyles.cardBg,
        padding: '0px',
        overflow: 'hidden',
        objectFit: 'cover',
        imgBorderRadius: '11px',
        progressRadius: '4px',
      };
      break;
    case 'sharp':
      base = {
        borderRadius: '4px',
        border: themeStyles.isDark
          ? '1.5px solid rgba(255, 255, 255, 0.28)'
          : '1.5px solid rgba(15, 23, 42, 0.24)',
        boxShadow: 'none',
        backgroundColor: themeStyles.cardBg,
        padding: '0px',
        overflow: 'hidden',
        objectFit: 'cover',
        imgBorderRadius: '2px',
        progressRadius: '0px',
      };
      break;
    case 'glass':
      base = {
        borderRadius: '18px',
        border: themeStyles.isDark
          ? '1px solid rgba(255, 255, 255, 0.24)'
          : '1px solid rgba(255, 255, 255, 0.85)',
        boxShadow: `inset 0 1px 0 rgba(255, 255, 255, 0.22), ${themeStyles.logoBoxShadow}`,
        backgroundColor: themeStyles.isDark
          ? 'rgba(255, 255, 255, 0.08)'
          : 'rgba(255, 255, 255, 0.72)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        padding: '0px',
        overflow: 'hidden',
        objectFit: 'cover',
        imgBorderRadius: '17px',
        progressRadius: '999px',
      };
      break;
    case 'crayon':
      base = {
        borderRadius: '20px 14px 22px 16px / 16px 22px 14px 20px',
        border: themeStyles.isDark ? '2.5px solid #f4f1e6' : '2.5px solid #1e1b2e',
        boxShadow: `4px 4px 0px ${themeStyles.accent}`,
        backgroundColor: themeStyles.cardBg,
        padding: '0px',
        overflow: 'hidden',
        objectFit: 'cover',
        imgBorderRadius: '16px',
        progressRadius: '999px',
      };
      break;
    case 'sketch':
      base = {
        borderRadius: '56% 44% 52% 48% / 48% 54% 46% 52%',
        border: themeStyles.isDark ? '2px solid #f4f1e6' : '2px solid #1a1916',
        boxShadow: themeStyles.isDark
          ? '4px 4px 0px rgba(244, 241, 230, 0.45)'
          : '4px 4px 0px rgba(26, 25, 22, 0.72)',
        backgroundColor: themeStyles.cardBg,
        padding: '0px',
        overflow: 'hidden',
        objectFit: 'cover',
        imgBorderRadius: '50%',
        progressRadius: '6px',
      };
      break;
    case 'risograph':
      base = {
        borderRadius: '6px',
        border: themeStyles.isDark ? '2px solid #fafafa' : '2px solid #0a0a0a',
        boxShadow: `4px 4px 0px ${themeStyles.accent}`,
        backgroundColor: themeStyles.cardBg,
        padding: '0px',
        overflow: 'hidden',
        objectFit: 'cover',
        imgBorderRadius: '4px',
        progressRadius: '2px',
      };
      break;
    case 'notebook-tab':
      base = {
        borderRadius: '10px 10px 4px 4px',
        border: themeStyles.isDark ? '1.5px solid rgba(250, 250, 250, 0.72)' : '1.5px solid rgba(26, 25, 22, 0.72)',
        boxShadow: `0 4px 0 ${themeStyles.accent}`,
        backgroundColor: themeStyles.cardBg,
        padding: '0px',
        overflow: 'hidden',
        objectFit: 'cover',
        imgBorderRadius: '8px',
        progressRadius: '4px',
      };
      break;
    case 'default':
    default:
      base = {
        borderRadius: '16px',
        border: themeStyles.logoBoxBorder,
        boxShadow: themeStyles.logoBoxShadow,
        backgroundColor: themeStyles.cardBg,
        padding: '0px',
        overflow: 'hidden',
        objectFit: 'cover',
        imgBorderRadius: '15px',
        progressRadius: '999px',
      };
      break;
  }

  const effectiveRadius = sanitizeGateCardRadius(cardRadius) || readDomCardRadius() || 'auto';
  if (effectiveRadius === 'rounded') {
    return { ...base, borderRadius: '999px', imgBorderRadius: '999px', progressRadius: '999px' };
  }
  if (effectiveRadius === 'sharp') {
    return { ...base, borderRadius: '4px', imgBorderRadius: '2px', progressRadius: '0px' };
  }
  if (effectiveRadius === 'soft') {
    return { ...base, borderRadius: '12px', imgBorderRadius: '11px' };
  }
  if (effectiveRadius === 'organic') {
    return {
      ...base,
      borderRadius: '20px 13px 22px 14px / 14px 22px 13px 20px',
      imgBorderRadius: '16px',
    };
  }
  return base;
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
      surfaceStyle: 'default',
      themeConfig: null,
      headingFontFamily: DEFAULT_GATE_HEADING_FONT,
      bodyFontFamily: DEFAULT_GATE_BODY_FONT,
      styles: getThemeGateStyles(themeId, false),
      subtitle: 'Mempersiapkan Konsol Platform...',
    };
  }

  // 2. Merchant Admin Panel (/<slug>/admin...) strictly uses default Catavor admin shell (NEVER affected by public dynamic themes)
  const slug = String(options.storeSlug || '').trim().toLowerCase();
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
      surfaceStyle: 'default',
      themeConfig: null,
      headingFontFamily: DEFAULT_GATE_HEADING_FONT,
      bodyFontFamily: DEFAULT_GATE_BODY_FONT,
      styles: getThemeGateStyles(themeId, false),
      subtitle: 'Mempersiapkan Panel Admin...',
    };
  }

  // 3. Portal / Landing / Auth / Policy pages (no active store slug)
  if (!slug) {
    return {
      kind: 'portal',
      themeId: 'portal',
      surfaceStyle: 'default',
      themeConfig: null,
      headingFontFamily: DEFAULT_GATE_HEADING_FONT,
      bodyFontFamily: DEFAULT_GATE_BODY_FONT,
      styles: getThemeGateStyles('portal', true),
      subtitle: 'Platform Katalog Digital & Biolink Usaha',
    };
  }

  // 4. Public Storefront: strictly follows the store's selected public theme + modular layout config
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

  const themeConfig = resolveStoreThemeConfigForGate(
    slug,
    resolvedPublicTheme,
    options.storeThemeConfig,
    Boolean(options.hasLoadedStoreTheme),
  );
  const surfaceStyle: SurfaceStyleId =
    themeConfig?.surface_style || readDomSurfaceStyle() || 'default';
  const fontPairing = themeConfig?.font_pairing
    ? FONT_PAIRING_MAP[themeConfig.font_pairing]
    : null;

  let gateStyles = getThemeGateStyles(resolvedPublicTheme, false);
  if (themeConfig?.accent_color) {
    const paletteKey: PublicPaletteId = sanitizePaletteId(resolvedPublicTheme);
    const accessibleAccent = resolveAccessibleAccent(themeConfig.accent_color, paletteKey);
    if (accessibleAccent) {
      gateStyles = {
        ...gateStyles,
        accent: accessibleAccent.primary,
        trackBg: hexToRgba(accessibleAccent.primary, gateStyles.isDark ? 0.22 : 0.16),
        logoBoxBorder: `1px solid ${hexToRgba(accessibleAccent.primary, gateStyles.isDark ? 0.36 : 0.26)}`,
      };
    }
  }

  return {
    kind: 'public-store',
    themeId: resolvedPublicTheme,
    surfaceStyle,
    themeConfig,
    headingFontFamily: fontPairing?.headingFamily || DEFAULT_GATE_HEADING_FONT,
    bodyFontFamily: fontPairing?.bodyFamily || DEFAULT_GATE_BODY_FONT,
    styles: gateStyles,
    subtitle: 'Mempersiapkan Halaman...',
  };
}

export { isDarkThemeName };
