import {
  applyStorefrontModularThemeToDocument,
  clearStorefrontModularThemeFromDocument,
  sanitizePaletteId,
  type StorefrontThemeConfig,
} from './storefrontThemeStudio.ts';

export type MerchantAdminThemeMode = 'light' | 'dark';
export type MerchantAdminDataTheme = 'admin-light' | 'admin-dark';

export const MERCHANT_ADMIN_THEME_STORAGE_KEY = 'catavor_merchant_admin_theme';
export const MERCHANT_ADMIN_THEME_EVENT = 'catavor_merchant_admin_theme_changed';
export const DEFAULT_MERCHANT_ADMIN_THEME_MODE: MerchantAdminThemeMode = 'light';
export const DEFAULT_PUBLIC_STORE_THEME = 'navy';

const LIGHT_THEME_NAMES = new Set([
  'admin-light',
  'navy',
  'pastel',
  'cream',
  'sage',
  'atelier',
  'crayon',
  'sketchbook',
  'monochrome',
  'sunny',
  'kraft',
  'risograph',
  'light',
  'minimalist',
]);

const DARK_THEME_NAMES = new Set([
  'admin-dark',
  'dark',
  'emerald',
  'cyberpunk',
  'ocean',
  'nordic',
  'velvet',
  'obsidian',
  'chalkboard',
  'blueprint',
  'noir-ink',
  'sepia',
]);

export function normalizeMerchantAdminThemeMode(raw?: string | null): MerchantAdminThemeMode {
  return String(raw || '').trim().toLowerCase() === 'dark' ? 'dark' : 'light';
}

export function resolveMerchantAdminDataTheme(mode: MerchantAdminThemeMode): MerchantAdminDataTheme {
  return mode === 'dark' ? 'admin-dark' : 'admin-light';
}

export function normalizePublicStoreTheme(raw?: string | null): string {
  const cleaned = String(raw || '').trim().toLowerCase();
  if (!cleaned || cleaned === 'admin-light' || cleaned === 'admin-dark') {
    return DEFAULT_PUBLIC_STORE_THEME;
  }
  return sanitizePaletteId(cleaned);
}

export function isLightThemeName(themeName?: string | null): boolean {
  const normalized = String(themeName || '').trim().toLowerCase();
  if (!normalized) return true;
  if (LIGHT_THEME_NAMES.has(normalized)) return true;
  if (DARK_THEME_NAMES.has(normalized)) return false;
  return true;
}

export function isDarkThemeName(themeName?: string | null): boolean {
  return !isLightThemeName(themeName);
}

/**
 * Determines whether a given pathname belongs to the Merchant Admin workspace
 * (`/<slug>/admin` or `/<slug>/admin/...`), excluding Platform Staff routes
 * (`/admin`, `/platform`, `/ops`, `/support`, etc.).
 */
export function isMerchantAdminPathname(pathname?: string | null): boolean {
  const raw = String(pathname || '').trim().toLowerCase();
  if (!raw || raw === '/') return false;
  const clean = raw.replace(/\/+$/, '');
  const segments = clean.split('/').filter(Boolean);
  if (segments.length < 2) return false;
  const first = segments[0];
  const second = segments[1];
  if (second !== 'admin') return false;
  const reservedRoots = new Set([
    'admin',
    'platform',
    'ops',
    'support',
    'staff',
    'login',
    'register',
    'auth',
    'api',
    'help',
    'kebijakan',
    'privacy',
    'terms',
    'docs',
  ]);
  return !reservedRoots.has(first);
}

export function readMerchantAdminTheme(): MerchantAdminThemeMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_MERCHANT_ADMIN_THEME_MODE;
    }
    const stored = window.localStorage.getItem(MERCHANT_ADMIN_THEME_STORAGE_KEY);
    return normalizeMerchantAdminThemeMode(stored);
  } catch {
    return DEFAULT_MERCHANT_ADMIN_THEME_MODE;
  }
}

export function writeMerchantAdminTheme(mode: MerchantAdminThemeMode): MerchantAdminThemeMode {
  const normalized = normalizeMerchantAdminThemeMode(mode);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(MERCHANT_ADMIN_THEME_STORAGE_KEY, normalized);
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(
      new CustomEvent(MERCHANT_ADMIN_THEME_EVENT, { detail: { mode: normalized } }),
    );
  }
  return normalized;
}

function syncColorSchemeMeta(themeName: string): void {
  if (typeof document === 'undefined') return;
  const scheme = isDarkThemeName(themeName) ? 'dark' : 'light';
  try {
    document.documentElement.style.colorScheme = scheme;
  } catch {
    // Ignore read-only style errors in synthetic environments
  }
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', scheme === 'dark' ? 'dark light' : 'light dark');
  }
}

export function applyDocumentTheme(themeName: string): string {
  const normalized = String(themeName || '').trim().toLowerCase() || DEFAULT_PUBLIC_STORE_THEME;
  if (typeof document !== 'undefined') {
    document.documentElement?.setAttribute('data-theme', normalized);
    document.body?.setAttribute('data-theme', normalized);
    syncColorSchemeMeta(normalized);
  }
  return normalized;
}

export function applyMerchantAdminTheme(mode?: MerchantAdminThemeMode): MerchantAdminDataTheme {
  const resolvedMode = mode ? normalizeMerchantAdminThemeMode(mode) : readMerchantAdminTheme();
  const dataTheme = resolveMerchantAdminDataTheme(resolvedMode);
  clearStorefrontModularThemeFromDocument();
  applyDocumentTheme(dataTheme);
  return dataTheme;
}

export interface ApplyPublicStoreThemeOptions {
  /** Explicitly signal whether Merchant Admin UI is currently active. */
  isAdminActive?: boolean;
  /** Bypass pathname check when caller explicitly switches back to storefront or public portal. */
  forcePublic?: boolean;
  /** Optional 4-axis Canva-style modular theme config for the public storefront. */
  themeConfig?: StorefrontThemeConfig | Record<string, unknown> | string | null;
  /** Explicitly clear modular storefront axes (e.g. returning to platform portal/login). */
  clearModular?: boolean;
}

/**
 * Applies a Public Storefront theme (`store_theme`, default `'navy'`) and optional
 * 4-axis modular `theme_config`.
 * When Merchant Admin is active (either explicitly or by current URL pathname),
 * this strictly refuses to leak storefront color themes or modular styles into
 * the Merchant Admin panel and keeps Merchant Admin's own Light/Dark theme active.
 */
export function applyPublicStoreTheme(
  storeTheme?: string | null,
  options?: ApplyPublicStoreThemeOptions,
): string {
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
  const inMerchantAdmin =
    options?.forcePublic === true
      ? false
      : options?.isAdminActive === true || isMerchantAdminPathname(pathname);

  if (inMerchantAdmin) {
    return applyMerchantAdminTheme();
  }

  if (options?.clearModular) {
    clearStorefrontModularThemeFromDocument();
    return applyDocumentTheme(normalizePublicStoreTheme(storeTheme));
  }

  if (options?.themeConfig !== undefined && options?.themeConfig !== null) {
    const applied = applyStorefrontModularThemeToDocument(options.themeConfig, storeTheme);
    return applyDocumentTheme(applied.palette);
  }

  const normalized = normalizePublicStoreTheme(storeTheme);
  // If explicitly resetting to platform portal default ('navy') without themeConfig, strip stale modular axes
  if (normalized === DEFAULT_PUBLIC_STORE_THEME && options?.forcePublic) {
    clearStorefrontModularThemeFromDocument();
    return applyDocumentTheme(normalized);
  }

  // Backward-compatible default modular axes for stores without custom theme_config
  applyStorefrontModularThemeToDocument(null, normalized);
  return applyDocumentTheme(normalized);
}
