import React, { useState } from 'react';

export interface LightweightBootGateProps {
  slug?: string | null;
  formFactor: 'mobile' | 'tablet' | 'desktop';
}

type BootGateKind = 'platform-admin' | 'merchant-admin' | 'public-store' | 'portal';

interface BootPaletteStyle {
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

interface BootLogoFrameStyle {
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

const DEFAULT_HEADING_FONT =
  "'Outfit', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
const DEFAULT_BODY_FONT =
  "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

const LEGACY_PUBLIC_THEME_MAP: Record<string, string> = {
  cream: 'atelier',
  ocean: 'nordic',
  emerald: 'nordic',
  cyberpunk: 'velvet',
  dark: 'obsidian',
};

const FONT_PAIRING_FAMILIES: Record<string, [string, string]> = {
  modern: [
    "'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  ],
  editorial: [
    "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
    "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  ],
  swiss: [
    "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  ],
  artisanal: [
    "'Fraunces', Georgia, serif",
    "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  ],
  studio: [
    "'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif",
    "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  ],
  classic: [
    "'Playfair Display', Georgia, serif",
    "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  ],
  playful: [
    "'Fredoka', 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif",
    "'Nunito', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
  ],
  sketch: [
    "'Patrick Hand', 'Architects Daughter', Georgia, cursive, sans-serif",
    "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  ],
};

function sanitizeLogo(raw?: string | null): string | null {
  const cleaned = String(raw || '').trim();
  if (!cleaned || cleaned === 'null' || cleaned === 'undefined') return null;
  return cleaned;
}

function readMetaContent(name: string, slug?: string | null): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const meta = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
    if (!meta) return null;
    const metaSlug = (meta.getAttribute('data-slug') || '').trim().toLowerCase();
    const targetSlug = String(slug || '').trim().toLowerCase();
    if (metaSlug && targetSlug && metaSlug !== targetSlug) return null;
    return String(meta.getAttribute('content') || '').trim() || null;
  } catch {
    return null;
  }
}

function readStoreLogoMeta(slug: string): { found: boolean; url: string | null } {
  if (typeof document === 'undefined') return { found: false, url: null };
  try {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="catavor-store-logo"]');
    if (!meta) return { found: false, url: null };
    const metaSlug = (meta.getAttribute('data-slug') || '').trim().toLowerCase();
    const targetSlug = slug.trim().toLowerCase();
    if (metaSlug && targetSlug && metaSlug !== targetSlug) {
      return { found: false, url: null };
    }
    return { found: true, url: sanitizeLogo(meta.getAttribute('content')) };
  } catch {
    return { found: false, url: null };
  }
}

function readCachedStoreField(slug: string, keys: string[]): string | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(`catavor_store_${slug.toLowerCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    for (const k of keys) {
      const val = String(parsed?.[k] || '').trim();
      if (val && val !== 'null' && val !== 'undefined') return val;
    }
    return null;
  } catch {
    return null;
  }
}

function readCachedStoreLogo(slug: string): string | null {
  const fromStore = sanitizeLogo(readCachedStoreField(slug, ['store_logo_url', 'logo_url']));
  if (fromStore) return fromStore;
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    return sanitizeLogo(window.localStorage.getItem(`catavor_logo_b64_${slug.toLowerCase()}`));
  } catch {
    return null;
  }
}

function readCachedPlatformLogo(): string | null {
  const fromMeta = sanitizeLogo(readMetaContent('catavor-platform-logo'));
  if (fromMeta) return fromMeta;
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem('catavor_platform_branding_v1');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return sanitizeLogo(
      parsed?.lightLogoUrl ||
        parsed?.primaryLogoUrl ||
        parsed?.platform_logo_primary_url ||
        parsed?.darkLogoUrl,
    );
  } catch {
    return null;
  }
}

function readCachedPlatformTitle(): string | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem('catavor_platform_branding_v1');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const candidate = String(parsed?.siteTitle || parsed?.brand_name || '').trim();
    return candidate || null;
  } catch {
    return null;
  }
}

function classifyBootKind(pathname: string, slug?: string | null): BootGateKind {
  const low = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (/^\/(admin|platform|ops)(?:\/|$)/.test(low)) return 'platform-admin';
  if (slug && /^\/[^/]+\/admin(?:\/|$)/.test(low)) return 'merchant-admin';
  if (slug) return 'public-store';
  return 'portal';
}

function normalizeThemeKey(raw?: string | null): string {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean) return 'navy';
  return LEGACY_PUBLIC_THEME_MAP[clean] || clean;
}

function readBootThemeConfig(slug?: string | null): {
  themeId: string;
  surface: string;
  cardRadius: string | null;
  fontPairing: string | null;
  accentColor: string | null;
} {
  let themeId: string | null = null;
  let surface: string | null = null;
  let cardRadius: string | null = null;
  let fontPairing: string | null = null;
  let accentColor: string | null = null;

  if (typeof document !== 'undefined' && document.documentElement) {
    const docTheme = (document.documentElement.getAttribute('data-theme') || '').trim().toLowerCase();
    if (docTheme && docTheme !== 'admin-light' && docTheme !== 'admin-dark') {
      themeId = normalizeThemeKey(docTheme);
    }
    surface = (document.documentElement.getAttribute('data-surface') || '').trim().toLowerCase() || null;
    cardRadius = (document.documentElement.getAttribute('data-card-radius') || '').trim().toLowerCase() || null;
    fontPairing = (document.documentElement.getAttribute('data-font') || '').trim().toLowerCase() || null;
  }

  if (slug) {
    const ssrTheme = readMetaContent('catavor-store-theme', slug);
    if (ssrTheme && ssrTheme !== 'admin-light' && ssrTheme !== 'admin-dark') {
      themeId = normalizeThemeKey(ssrTheme);
    }
    const metaRaw = readMetaContent('catavor-store-theme-config', slug);
    if (metaRaw && metaRaw.startsWith('{')) {
      try {
        const parsed = JSON.parse(metaRaw);
        if (typeof parsed?.palette === 'string' && parsed.palette.trim()) {
          themeId = normalizeThemeKey(parsed.palette);
        }
        if (!surface && typeof parsed?.surface_style === 'string') {
          surface = parsed.surface_style.trim().toLowerCase() || null;
        }
        if (!cardRadius && typeof parsed?.card_radius === 'string') {
          cardRadius = parsed.card_radius.trim().toLowerCase() || null;
        }
        if (!fontPairing && typeof parsed?.font_pairing === 'string') {
          fontPairing = parsed.font_pairing.trim().toLowerCase() || null;
        }
        if (!accentColor && typeof parsed?.accent_color === 'string') {
          accentColor = parsed.accent_color.trim() || null;
        }
      } catch {}
    }

    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(`catavor_store_${slug.toLowerCase()}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (!themeId) {
            const cachedTheme = String(parsed?.store_theme || parsed?.theme || '').trim().toLowerCase();
            if (cachedTheme && cachedTheme !== 'admin-light' && cachedTheme !== 'admin-dark') {
              themeId = normalizeThemeKey(cachedTheme);
            }
          }
          let cfg = parsed?.theme_config;
          if (typeof cfg === 'string' && cfg.trim().startsWith('{')) {
            cfg = JSON.parse(cfg);
          }
          if (cfg && typeof cfg === 'object') {
            if (!themeId && typeof cfg.palette === 'string' && cfg.palette.trim()) {
              themeId = normalizeThemeKey(cfg.palette);
            }
            if (!surface && typeof cfg.surface_style === 'string') {
              surface = cfg.surface_style.trim().toLowerCase() || null;
            }
            if (!cardRadius && typeof cfg.card_radius === 'string') {
              cardRadius = cfg.card_radius.trim().toLowerCase() || null;
            }
            if (!fontPairing && typeof cfg.font_pairing === 'string') {
              fontPairing = cfg.font_pairing.trim().toLowerCase() || null;
            }
            if (!accentColor && typeof cfg.accent_color === 'string') {
              accentColor = cfg.accent_color.trim() || null;
            }
          }
        }
      } catch {}
    }
  }

  return {
    themeId: themeId || 'navy',
    surface: surface || 'default',
    cardRadius,
    fontPairing,
    accentColor,
  };
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return `rgba(37, 99, 235, ${alpha})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getBootPaletteStyle(themeId: string): BootPaletteStyle {
  switch (themeId) {
    case 'portal':
    case 'admin-light':
      return {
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
        isDark: false,
        bg: '#fffbf2',
        bgGradient:
          'radial-gradient(circle at 22% 24%, rgba(224, 49, 75, 0.11) 0%, transparent 45%), radial-gradient(circle at 78% 72%, rgba(37, 99, 235, 0.10) 0%, #fffbf2 68%)',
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
        isDark: false,
        bg: '#fef8e4',
        bgGradient:
          'radial-gradient(circle at 24% 26%, rgba(24, 80, 184, 0.09) 0%, transparent 48%), radial-gradient(circle at 76% 74%, rgba(217, 119, 6, 0.11) 0%, #fef8e4 68%)',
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
        isDark: false,
        bg: '#f2f5fb',
        bgGradient:
          'radial-gradient(circle at 26% 24%, rgba(21, 69, 168, 0.11) 0%, transparent 48%), radial-gradient(circle at 76% 74%, rgba(168, 16, 84, 0.10) 0%, #f2f5fb 68%)',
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

function resolveBootLogoFrameStyle(
  surface: string,
  palette: BootPaletteStyle,
  isPlatformBox: boolean,
  cardRadius: string | null | undefined,
): BootLogoFrameStyle {
  if (isPlatformBox) {
    return {
      borderRadius: '1.25rem',
      border: palette.logoBoxBorder,
      boxShadow: palette.logoBoxShadow,
      backgroundColor: palette.logoBoxBg,
      padding: '0.75rem',
      overflow: 'hidden',
      objectFit: 'contain',
      imgBorderRadius: '0.25rem',
      progressRadius: '2px',
    };
  }

  let base: BootLogoFrameStyle;
  switch (surface) {
    case 'elevated':
      base = {
        borderRadius: '999px',
        border: palette.isDark
          ? '2px solid rgba(255, 255, 255, 0.20)'
          : '2px solid rgba(255, 255, 255, 0.94)',
        boxShadow: palette.isDark
          ? `0 0 0 1px ${hexToRgba(palette.accent, 0.28)}, ${palette.logoBoxShadow}`
          : `0 0 0 1px ${hexToRgba(palette.accent, 0.16)}, ${palette.logoBoxShadow}`,
        backgroundColor: palette.cardBg,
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
        border: palette.logoBoxBorder,
        boxShadow: palette.isDark
          ? '0 8px 24px rgba(0, 0, 0, 0.36)'
          : '0 6px 20px rgba(15, 23, 42, 0.06)',
        backgroundColor: palette.cardBg,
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
        border: palette.isDark
          ? '1.5px solid rgba(255, 255, 255, 0.28)'
          : '1.5px solid rgba(15, 23, 42, 0.24)',
        boxShadow: 'none',
        backgroundColor: palette.cardBg,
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
        border: palette.isDark
          ? '1px solid rgba(255, 255, 255, 0.24)'
          : '1px solid rgba(255, 255, 255, 0.85)',
        boxShadow: `inset 0 1px 0 rgba(255, 255, 255, 0.22), ${palette.logoBoxShadow}`,
        backgroundColor: palette.isDark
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
        border: palette.isDark ? '2.5px solid #f4f1e6' : '2.5px solid #1e1b2e',
        boxShadow: `4px 4px 0px ${palette.accent}`,
        backgroundColor: palette.cardBg,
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
        border: palette.isDark ? '2px solid #f4f1e6' : '2px solid #1a1916',
        boxShadow: palette.isDark
          ? '4px 4px 0px rgba(244, 241, 230, 0.45)'
          : '4px 4px 0px rgba(26, 25, 22, 0.72)',
        backgroundColor: palette.cardBg,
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
        border: palette.isDark ? '2px solid #fafafa' : '2px solid #0a0a0a',
        boxShadow: `4px 4px 0px ${palette.accent}`,
        backgroundColor: palette.cardBg,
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
        border: palette.isDark
          ? '1.5px solid rgba(250, 250, 250, 0.72)'
          : '1.5px solid rgba(26, 25, 22, 0.72)',
        boxShadow: `0 4px 0 ${palette.accent}`,
        backgroundColor: palette.cardBg,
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
        border: palette.logoBoxBorder,
        boxShadow: palette.logoBoxShadow,
        backgroundColor: palette.cardBg,
        padding: '0px',
        overflow: 'hidden',
        objectFit: 'cover',
        imgBorderRadius: '15px',
        progressRadius: '999px',
      };
      break;
  }

  const cleanRadius = String(cardRadius || '').trim().toLowerCase();
  if (cleanRadius === 'rounded') {
    return { ...base, borderRadius: '999px', imgBorderRadius: '999px', progressRadius: '999px' };
  }
  if (cleanRadius === 'sharp') {
    return { ...base, borderRadius: '4px', imgBorderRadius: '2px', progressRadius: '0px' };
  }
  if (cleanRadius === 'soft') {
    return { ...base, borderRadius: '12px', imgBorderRadius: '11px' };
  }
  if (cleanRadius === 'organic') {
    return {
      ...base,
      borderRadius: '20px 13px 22px 14px / 14px 22px 13px 20px',
      imgBorderRadius: '16px',
    };
  }
  return base;
}

/**
 * Dependency-free boot loading gate used strictly as the root App.tsx Suspense fallback.
 * Matches Phase 2 loading gates (MobileSplashGate / TabletAppInitializingGate / DesktopLoadingGate)
 * pixel-for-pixel and word-for-word so handoff between bundle boot and data hydration is invisible.
 */
export const LightweightBootGate: React.FC<LightweightBootGateProps> = ({
  slug,
  formFactor,
}) => {
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const cleanSlug = String(slug || '').trim().toLowerCase() || null;
  const kind = classifyBootKind(pathname, cleanSlug);
  const isPublicStore = kind === 'public-store';
  const isPortalLanding = kind === 'portal';

  const isDarkAdmin = (() => {
    if (typeof window === 'undefined' || !window.localStorage) return kind === 'platform-admin';
    try {
      if (kind === 'platform-admin') {
        return window.localStorage.getItem('catavor_admin_theme_mode') !== 'light';
      }
      if (kind === 'merchant-admin') {
        return window.localStorage.getItem('catavor_merchant_admin_theme') === 'dark';
      }
    } catch {}
    return false;
  })();

  const bootThemeCfg = isPublicStore
    ? readBootThemeConfig(cleanSlug)
    : {
        themeId: isPortalLanding ? 'portal' : isDarkAdmin ? 'admin-dark' : 'admin-light',
        surface: 'default',
        cardRadius: null,
        fontPairing: null,
        accentColor: null,
      };

  const basePalette = getBootPaletteStyle(bootThemeCfg.themeId);
  const palette: BootPaletteStyle =
    isPublicStore && bootThemeCfg.accentColor && /^#[0-9a-fA-F]{6}$/.test(bootThemeCfg.accentColor)
      ? {
          ...basePalette,
          accent: bootThemeCfg.accentColor,
          trackBg: hexToRgba(bootThemeCfg.accentColor, basePalette.isDark ? 0.22 : 0.16),
          logoBoxBorder: `1px solid ${hexToRgba(bootThemeCfg.accentColor, basePalette.isDark ? 0.36 : 0.26)}`,
        }
      : basePalette;

  const logoSrc = (() => {
    if (isPublicStore && cleanSlug) {
      const ssrMeta = readStoreLogoMeta(cleanSlug);
      if (ssrMeta.found) return ssrMeta.url;
      return readCachedStoreLogo(cleanSlug);
    }
    return readCachedPlatformLogo();
  })();

  const [logoFailed, setLogoFailed] = useState(false);
  const [syncAnimDelay] = useState(() => `-${Date.now() % 1100}ms`);
  const visibleLogo = !logoFailed ? logoSrc : null;
  const hasVisibleLogo = Boolean(visibleLogo);
  const useLogoLessPublicLayout = isPublicStore && !hasVisibleLogo;

  const frameStyle = resolveBootLogoFrameStyle(
    bootThemeCfg.surface,
    palette,
    !isPublicStore,
    bootThemeCfg.cardRadius,
  );

  const title = (() => {
    if (kind === 'merchant-admin') return 'Catavor';
    if (kind === 'platform-admin' || kind === 'portal') {
      return readCachedPlatformTitle() || 'Catavor';
    }
    if (cleanSlug) {
      const fromMeta = readMetaContent('catavor-store-title', cleanSlug);
      if (fromMeta && fromMeta !== 'Catavor') return fromMeta;
      const fromCache = readCachedStoreField(cleanSlug, ['store_title', 'name']);
      if (fromCache && fromCache !== 'Catavor') return fromCache;
      return cleanSlug.charAt(0).toUpperCase() + cleanSlug.slice(1);
    }
    return 'Catavor';
  })();

  const subtitle =
    kind === 'platform-admin'
      ? 'Mempersiapkan Konsol Platform...'
      : kind === 'merchant-admin'
        ? 'Mempersiapkan Panel Admin...'
        : kind === 'portal'
          ? 'Platform Katalog Digital & Biolink Usaha'
          : 'Mempersiapkan Halaman...';

  const [headingFontFamily, bodyFontFamily] =
    isPublicStore && bootThemeCfg.fontPairing && FONT_PAIRING_FAMILIES[bootThemeCfg.fontPairing]
      ? FONT_PAIRING_FAMILIES[bootThemeCfg.fontPairing]
      : [DEFAULT_HEADING_FONT, DEFAULT_BODY_FONT];

  const logoSize =
    formFactor === 'mobile'
      ? isPublicStore
        ? '84px'
        : '80px'
      : formFactor === 'tablet'
        ? isPublicStore
          ? '88px'
          : '84px'
        : isPublicStore
          ? '92px'
          : '88px';

  const platformLogoPadding =
    formFactor === 'mobile' ? '0.65rem' : formFactor === 'tablet' ? '0.7rem' : '0.75rem';

  const logoMarginBottom =
    formFactor === 'mobile'
      ? isPortalLanding
        ? '1.15rem'
        : '1.25rem'
      : formFactor === 'tablet'
        ? isPublicStore
          ? '1.3rem'
          : '1.35rem'
        : isPortalLanding
          ? '1.25rem'
          : '1.35rem';

  const accentRuleWidth =
    formFactor === 'mobile' ? '28px' : formFactor === 'tablet' ? '30px' : '32px';
  const accentRuleMarginBottom =
    formFactor === 'mobile' ? '0.9rem' : formFactor === 'tablet' ? '0.95rem' : '1rem';

  const titleMargin =
    formFactor === 'mobile'
      ? useLogoLessPublicLayout
        ? '0 0 0.4rem 0'
        : '0 0 0.3rem 0'
      : formFactor === 'tablet'
        ? useLogoLessPublicLayout
          ? '0 0 0.42rem 0'
          : '0 0 0.35rem 0'
        : useLogoLessPublicLayout
          ? '0 0 0.45rem 0'
          : '0 0 0.35rem 0';

  const titleFontSize =
    formFactor === 'mobile'
      ? useLogoLessPublicLayout
        ? '1.42rem'
        : '1.2rem'
      : formFactor === 'tablet'
        ? useLogoLessPublicLayout
          ? '1.56rem'
          : '1.35rem'
        : useLogoLessPublicLayout
          ? '1.65rem'
          : '1.35rem';

  const titleMaxWidth =
    formFactor === 'mobile' ? '300px' : formFactor === 'tablet' ? '420px' : '480px';

  const subtitleFontSize =
    formFactor === 'mobile'
      ? useLogoLessPublicLayout
        ? '0.82rem'
        : '0.78rem'
      : formFactor === 'tablet'
        ? useLogoLessPublicLayout
          ? '0.86rem'
          : '0.84rem'
        : useLogoLessPublicLayout
          ? '0.88rem'
          : '0.84rem';

  const subtitleMaxWidth =
    formFactor === 'mobile' ? '280px' : formFactor === 'tablet' ? '320px' : '340px';

  const progressWidth =
    formFactor === 'mobile'
      ? useLogoLessPublicLayout
        ? '140px'
        : '120px'
      : formFactor === 'tablet'
        ? useLogoLessPublicLayout
          ? '156px'
          : '140px'
        : useLogoLessPublicLayout
          ? '164px'
          : '140px';

  const progressHeight = formFactor === 'mobile' ? '2.5px' : '3px';
  const progressMarginTop =
    formFactor === 'mobile'
      ? useLogoLessPublicLayout
        ? '1.4rem'
        : '1.25rem'
      : formFactor === 'tablet'
        ? useLogoLessPublicLayout
          ? '1.45rem'
          : '1.35rem'
        : useLogoLessPublicLayout
          ? '1.5rem'
          : '1.35rem';

  return (
    <div
      role="status"
      aria-live="polite"
      data-loading-context={kind}
      data-loading-theme={bootThemeCfg.themeId}
      data-loading-surface={bootThemeCfg.surface}
      data-loading-has-logo={hasVisibleLogo ? 'true' : 'false'}
      data-loading-boot-gate="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        backgroundColor: palette.bg,
        backgroundImage: palette.bgGradient,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: formFactor === 'mobile' ? '1.5rem' : '2rem',
        color: palette.titleColor,
        fontFamily: bodyFontFamily,
      }}
    >
      <style>{`
        @keyframes loaderSlide {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }
      `}</style>

      {hasVisibleLogo && visibleLogo ? (
        <div
          data-loading-logo-frame="true"
          style={{
            width: logoSize,
            height: logoSize,
            borderRadius: frameStyle.borderRadius,
            backgroundColor: frameStyle.backgroundColor,
            border: frameStyle.border,
            backdropFilter: frameStyle.backdropFilter,
            WebkitBackdropFilter: frameStyle.WebkitBackdropFilter,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: isPublicStore ? frameStyle.padding : platformLogoPadding,
            overflow: frameStyle.overflow,
            boxShadow: frameStyle.boxShadow,
            marginBottom: logoMarginBottom,
          }}
        >
          <img
            src={visibleLogo}
            alt={title}
            onError={() => setLogoFailed(true)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: frameStyle.objectFit,
              display: 'block',
              borderRadius: frameStyle.imgBorderRadius,
            }}
          />
        </div>
      ) : useLogoLessPublicLayout ? (
        <div
          aria-hidden="true"
          data-loading-accent-rule="true"
          style={{
            width: accentRuleWidth,
            height: '2.5px',
            borderRadius: frameStyle.progressRadius,
            backgroundColor: palette.accent,
            opacity: 0.72,
            marginBottom: accentRuleMarginBottom,
          }}
        />
      ) : null}

      <div
        data-loading-title="true"
        style={{
          margin: titleMargin,
          fontSize: titleFontSize,
          lineHeight: 1.25,
          fontWeight: 800,
          letterSpacing: '-0.02em',
          color: palette.titleColor,
          fontFamily: headingFontFamily,
          fontSizeAdjust: 'from-font',
          textAlign: 'center',
          maxWidth: titleMaxWidth,
        }}
      >
        {title}
      </div>

      <p
        data-loading-subtitle="true"
        style={{
          margin: 0,
          fontSize: subtitleFontSize,
          fontWeight: 500,
          letterSpacing: '0.01em',
          color: palette.subtitleColor,
          textAlign: 'center',
          maxWidth: subtitleMaxWidth,
        }}
      >
        {subtitle}
      </p>

      <div
        aria-hidden="true"
        style={{
          width: progressWidth,
          height: progressHeight,
          borderRadius: frameStyle.progressRadius,
          backgroundColor: palette.trackBg,
          overflow: 'hidden',
          position: 'relative',
          marginTop: progressMarginTop,
        }}
      >
        <div
          style={{
            width: '40%',
            height: '100%',
            borderRadius: frameStyle.progressRadius,
            backgroundColor: palette.accent,
            animation: 'loaderSlide 1.1s infinite ease-in-out',
            animationDelay: syncAnimDelay,
          }}
        />
      </div>
    </div>
  );
};

export default LightweightBootGate;
