export const PLATFORM_BRANDING_KEYS = [
  'platform_logo_primary_url',
  'platform_logo_dark_url',
  'platform_favicon_url',
  'platform_logo_email_url',
  'platform_logo_landing_desktop_url',
  'platform_logo_landing_tablet_url',
  'platform_logo_landing_mobile_url',
] as const;

export type PlatformBrandingKey = (typeof PLATFORM_BRANDING_KEYS)[number];

export type PlatformBrandingVariant =
  | 'primary'
  | 'dark'
  | 'favicon'
  | 'email'
  | 'landing_desktop'
  | 'landing_tablet'
  | 'landing_mobile';

export interface PlatformBrandingConfig {
  primaryLogoUrl: string;
  darkLogoUrl: string;
  faviconUrl: string;
  emailLogoUrl: string;
  landingDesktopLogoUrl: string;
  landingTabletLogoUrl: string;
  landingMobileLogoUrl: string;
  siteTitle: string;
}

export const PLATFORM_BRANDING_UPDATED_EVENT = 'catavor_platform_branding_updated';
const PLATFORM_BRANDING_STORAGE_KEY = 'catavor_platform_branding_cache_v1';

export const DEFAULT_BRANDING_CONFIG: PlatformBrandingConfig = {
  primaryLogoUrl: '',
  darkLogoUrl: '',
  faviconUrl: '',
  emailLogoUrl: '',
  landingDesktopLogoUrl: '',
  landingTabletLogoUrl: '',
  landingMobileLogoUrl: '',
  siteTitle: 'Catavor',
};

let cachedBrandingConfig: PlatformBrandingConfig | null = null;
let inflightBrandingFetch: Promise<PlatformBrandingConfig> | null = null;
let cachedRawSettings: Record<string, any> | null = null;
let cachedRawSettingsAt = 0;
let inflightRawSettingsFetch: Promise<Record<string, any> | null> | null = null;
const RAW_SETTINGS_TTL_MS = 5000;

export function getCachedPlatformBranding(): PlatformBrandingConfig | null {
  return cachedBrandingConfig;
}

export function setCachedPlatformBranding(cfg: PlatformBrandingConfig | null): void {
  cachedBrandingConfig = cfg;
}

export function readBrandingFromStorage(): PlatformBrandingConfig | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(PLATFORM_BRANDING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      primaryLogoUrl: sanitizeClientBrandUrl(parsed.primaryLogoUrl),
      darkLogoUrl: sanitizeClientBrandUrl(parsed.darkLogoUrl),
      faviconUrl: sanitizeClientBrandUrl(parsed.faviconUrl),
      emailLogoUrl: sanitizeClientBrandUrl(parsed.emailLogoUrl),
      landingDesktopLogoUrl: sanitizeClientBrandUrl(parsed.landingDesktopLogoUrl),
      landingTabletLogoUrl: sanitizeClientBrandUrl(parsed.landingTabletLogoUrl),
      landingMobileLogoUrl: sanitizeClientBrandUrl(parsed.landingMobileLogoUrl),
      siteTitle: String(parsed.siteTitle || '').trim() || 'Catavor',
    };
  } catch {
    return null;
  }
}

export function writeBrandingToStorage(cfg: PlatformBrandingConfig): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(PLATFORM_BRANDING_STORAGE_KEY, JSON.stringify(cfg));
  } catch {}
}

export function preloadBrandingImages(
  cfg: PlatformBrandingConfig,
  usage?: 'light' | 'dark' | 'favicon' | 'email' | 'landing_desktop' | 'landing_tablet' | 'landing_mobile',
): void {
  if (typeof window === 'undefined' || typeof Image === 'undefined' || !usage) return;
  const src = resolveBrandingAssetSrc(cfg, usage);
  if (!src) return;
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  } catch {}
}

export function sanitizeClientBrandUrl(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (/[\r\n\0]/.test(trimmed)) return '';
  if (trimmed.startsWith('/storage/') || trimmed.startsWith('/assets/') || trimmed === '/favicon.ico' || trimmed === '/logo.png') {
    return trimmed;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return trimmed;
      }
    } catch {
      return '';
    }
  }
  return '';
}

export function resolvePlatformBranding(settings?: Record<string, any> | null): PlatformBrandingConfig {
  if (!settings || typeof settings !== 'object') {
    return cachedBrandingConfig ? { ...cachedBrandingConfig } : { ...DEFAULT_BRANDING_CONFIG };
  }
  const primaryLogoUrl = sanitizeClientBrandUrl(settings.platform_logo_primary_url);
  const darkLogoUrl = sanitizeClientBrandUrl(settings.platform_logo_dark_url);
  const faviconUrl = sanitizeClientBrandUrl(settings.platform_favicon_url);
  const emailLogoUrl = sanitizeClientBrandUrl(settings.platform_logo_email_url);
  const landingDesktopLogoUrl = sanitizeClientBrandUrl(settings.platform_logo_landing_desktop_url);
  const landingTabletLogoUrl = sanitizeClientBrandUrl(settings.platform_logo_landing_tablet_url);
  const landingMobileLogoUrl = sanitizeClientBrandUrl(settings.platform_logo_landing_mobile_url);
  const rawTitle = String(settings.store_title || '').trim();
  const siteTitle = rawTitle || cachedBrandingConfig?.siteTitle || 'Catavor';
  return {
    primaryLogoUrl,
    darkLogoUrl,
    faviconUrl,
    emailLogoUrl,
    landingDesktopLogoUrl,
    landingTabletLogoUrl,
    landingMobileLogoUrl,
    siteTitle,
  };
}

export function resolveBrandingAssetSrc(
  branding: PlatformBrandingConfig | null | undefined,
  usage: 'light' | 'dark' | 'favicon' | 'email' | 'landing_desktop' | 'landing_tablet' | 'landing_mobile',
): string {
  const cfg = branding || DEFAULT_BRANDING_CONFIG;
  switch (usage) {
    case 'dark':
      return cfg.darkLogoUrl || cfg.primaryLogoUrl || '';
    case 'favicon':
      return cfg.faviconUrl || cfg.primaryLogoUrl || '';
    case 'email':
      return cfg.emailLogoUrl || cfg.darkLogoUrl || cfg.primaryLogoUrl || '';
    case 'landing_desktop':
      return cfg.landingDesktopLogoUrl || cfg.primaryLogoUrl || cfg.darkLogoUrl || '';
    case 'landing_tablet':
      return cfg.landingTabletLogoUrl || cfg.primaryLogoUrl || cfg.darkLogoUrl || '';
    case 'landing_mobile':
      return cfg.landingMobileLogoUrl || cfg.primaryLogoUrl || cfg.darkLogoUrl || '';
    case 'light':
    default:
      return cfg.primaryLogoUrl || cfg.darkLogoUrl || '';
  }
}

export function seedPlatformBrandingCache(settings?: Record<string, any> | null): PlatformBrandingConfig {
  const resolved = resolvePlatformBranding(settings);
  cachedBrandingConfig = resolved;
  writeBrandingToStorage(resolved);
  return resolved;
}

export function syncDocumentBranding(
  settingsOrConfig?: Record<string, any> | PlatformBrandingConfig | null,
  options?: {
    isStorefront?: boolean;
    preloadUsage?: 'light' | 'dark' | 'landing_desktop' | 'landing_tablet' | 'landing_mobile' | 'none';
  },
): void {
  if (typeof document === 'undefined' || options?.isStorefront) return;
  const cfg =
    settingsOrConfig && 'primaryLogoUrl' in settingsOrConfig
      ? (settingsOrConfig as PlatformBrandingConfig)
      : resolvePlatformBranding(settingsOrConfig as Record<string, any> | null);

  const iconHref = resolveBrandingAssetSrc(cfg, 'favicon') || '/favicon.ico';
  const rels = ['icon', 'shortcut icon', 'apple-touch-icon'];

  rels.forEach((rel) => {
    let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
    const isNew = !link;
    if (!link) {
      link = document.createElement('link');
      link.rel = rel;
    }
    if (rel === 'icon' || rel === 'shortcut icon') {
      link.type = 'image/png';
    }
    if (link.getAttribute('href') !== iconHref) {
      link.href = iconHref;
    }
    if (isNew) {
      document.head.appendChild(link);
    }
  });

  const existingPreload = document.querySelector<HTMLLinkElement>('link[data-catavor-brand-preload="primary"]');
  const preloadUsage = options?.preloadUsage;
  const rawPreloadHref =
    preloadUsage === 'none'
      ? ''
      : preloadUsage
        ? resolveBrandingAssetSrc(cfg, preloadUsage)
        : cfg.primaryLogoUrl;
  const safePreloadHref = sanitizeClientBrandUrl(rawPreloadHref);
  if (safePreloadHref) {
    if (existingPreload) {
      if (existingPreload.getAttribute('href') !== safePreloadHref) {
        existingPreload.href = safePreloadHref;
      }
    } else {
      // Set href BEFORE inserting <link rel="preload"> into <head>, otherwise Chromium immediately
      // evaluates an empty href on insertion and logs "<link rel=preload> has an invalid href value".
      const preloadLink = document.createElement('link');
      preloadLink.rel = 'preload';
      preloadLink.as = 'image';
      preloadLink.href = safePreloadHref;
      preloadLink.setAttribute('data-catavor-brand-preload', 'primary');
      document.head.appendChild(preloadLink);
    }
  } else if (existingPreload) {
    existingPreload.remove();
  }
}

export function dispatchPlatformBrandingUpdated(settings: Record<string, any>): void {
  const resolved = seedPlatformBrandingCache(settings);
  syncDocumentBranding(resolved);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('catavor_platform_settings_updated', String(Date.now()));
    } catch {}
    window.dispatchEvent(new CustomEvent(PLATFORM_BRANDING_UPDATED_EVENT, { detail: resolved }));
    window.dispatchEvent(new CustomEvent('catavor_platform_settings_updated', { detail: settings }));
  }
}

function getApiBaseUrl(): string {
  if (typeof window === 'undefined') return '/api';
  const viteEnv = (import.meta as any)?.env;
  return viteEnv?.VITE_API_URL || '/api';
}

export async function fetchPublicPlatformSettings(force = false): Promise<Record<string, any> | null> {
  if (!force && cachedRawSettings && Date.now() - cachedRawSettingsAt < RAW_SETTINGS_TTL_MS) {
    return cachedRawSettings;
  }
  if (!force && inflightRawSettingsFetch) {
    return inflightRawSettingsFetch;
  }
  const run = (async () => {
    try {
      const res = await fetch(`${getApiBaseUrl()}/settings`, force ? { cache: 'no-store' } : undefined);
      if (!res.ok) {
        return cachedRawSettings;
      }
      const json = await res.json();
      const data = json?.data || json || null;
      if (data && typeof data === 'object') {
        cachedRawSettings = data;
        cachedRawSettingsAt = Date.now();
        seedPlatformBrandingCache(data);
        return data;
      }
      return cachedRawSettings;
    } catch {
      return cachedRawSettings;
    } finally {
      inflightRawSettingsFetch = null;
    }
  })();
  inflightRawSettingsFetch = run;
  return run;
}

export async function fetchPublicPlatformBranding(force = false): Promise<PlatformBrandingConfig> {
  if (!force && cachedBrandingConfig) {
    return cachedBrandingConfig;
  }
  if (!force && inflightBrandingFetch) {
    return inflightBrandingFetch;
  }
  const run = (async () => {
    try {
      const data = await fetchPublicPlatformSettings(force);
      if (data) {
        return seedPlatformBrandingCache(data);
      }
      return cachedBrandingConfig || { ...DEFAULT_BRANDING_CONFIG };
    } catch {
      return cachedBrandingConfig || { ...DEFAULT_BRANDING_CONFIG };
    } finally {
      inflightBrandingFetch = null;
    }
  })();
  inflightBrandingFetch = run;
  return run;
}
