import { resolveStorefrontBrandingPolicy } from '../branding/storefrontBrandingTier.ts';
import type { SurfaceStyleId } from '../theme/storefrontThemeStudio.ts';

export interface ResolveCookieBannerCopyInput {
  isPublicCatalog: boolean;
  storeTitle?: string | null;
  storePlan?: string | null;
  isCustomDomain?: boolean;
  adsAllowedHere: boolean;
}

export interface CookieBannerCopy {
  title: string;
  body: string;
  essentialButtonLabel: string;
  acceptAllButtonLabel: string;
  brandingMode: 'platform' | 'free-store' | 'pro-starter-store' | 'white-label-store';
}

export interface CookieBannerSurfaceTokens {
  useStorefrontTheme: boolean;
  surfaceStyle: SurfaceStyleId;
  backgroundColor: string;
  backdropFilter?: string;
  WebkitBackdropFilter?: string;
  border: string;
  borderRadius: string;
  boxShadow: string;
  textPrimary: string;
  textSecondary: string;
  fontFamily: string;
  iconBg: string;
  iconColor: string;
  iconRadius: string;
  secondaryBtnBg: string;
  secondaryBtnBorder: string;
  secondaryBtnColor: string;
  primaryBtnBg: string;
  primaryBtnColor: string;
  buttonRadius: string;
}

const VALID_SURFACES = new Set<SurfaceStyleId>([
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

export function sanitizeCookieSurfaceStyle(raw?: string | null): SurfaceStyleId {
  const clean = String(raw || '').trim().toLowerCase() as SurfaceStyleId;
  return VALID_SURFACES.has(clean) ? clean : 'default';
}

function sanitizeStoreTitleForCookie(raw?: string | null): string | null {
  const cleaned = String(raw || '').trim();
  if (!cleaned || cleaned.toLowerCase() === 'catavor') return null;
  return cleaned;
}

export function resolveCookieBannerCopy(input: ResolveCookieBannerCopyInput): CookieBannerCopy {
  const title = 'Privasi & Preferensi Cookie';
  const essentialButtonLabel = 'Hanya Cookie Esensial';
  const acceptAllButtonLabel = 'Terima Semua';

  // Official Catavor website / portal routes keep default Catavor copy unchanged.
  if (!input.isPublicCatalog) {
    return {
      title,
      body: input.adsAllowedHere
        ? 'Catavor menggunakan cookie esensial agar layanan berjalan aman serta cookie analitik dan penayangan iklan yang relevan di etalase paket gratis.'
        : 'Catavor menggunakan cookie esensial agar layanan berjalan aman serta cookie analitik untuk meningkatkan kualitas layanan.',
      essentialButtonLabel,
      acceptAllButtonLabel,
      brandingMode: 'platform',
    };
  }

  const policy = resolveStorefrontBrandingPolicy({
    plan: input.storePlan,
    isCustomDomain: Boolean(input.isCustomDomain),
  });
  const storeName = sanitizeStoreTitleForCookie(input.storeTitle);

  // Pro Business & Custom Domain: 100% white-label, zero Catavor mention, zero free-tier ad copy.
  if (policy.tier === 'pro_business' || Boolean(input.isCustomDomain)) {
    const subject = storeName || 'Halaman katalog ini';
    return {
      title,
      body: `${subject} menggunakan cookie esensial agar halaman berjalan aman serta cookie analitik untuk meningkatkan kenyamanan pengunjung.`,
      essentialButtonLabel,
      acceptAllButtonLabel,
      brandingMode: 'white-label-store',
    };
  }

  // Pro Starter: ad-free, store name with subtle "didukung Catavor" attribution.
  if (policy.tier === 'pro_starter') {
    const subject = storeName
      ? `${storeName} (didukung Catavor)`
      : 'Halaman katalog ini (didukung Catavor)';
    return {
      title,
      body: `${subject} menggunakan cookie esensial agar halaman berjalan aman serta cookie analitik untuk meningkatkan kenyamanan pengunjung.`,
      essentialButtonLabel,
      acceptAllButtonLabel,
      brandingMode: 'pro-starter-store',
    };
  }

  // Free public catalog: keeps Catavor attribution and mentions free-tier ads only when ads are actually active.
  return {
    title,
    body: input.adsAllowedHere
      ? 'Catavor menggunakan cookie esensial agar layanan berjalan aman serta cookie analitik dan penayangan iklan yang relevan di etalase paket gratis.'
      : 'Catavor menggunakan cookie esensial agar layanan berjalan aman serta cookie analitik untuk meningkatkan kenyamanan pengunjung.',
    essentialButtonLabel,
    acceptAllButtonLabel,
    brandingMode: 'free-store',
  };
}

export function resolveCookieBannerSurfaceTokens(options: {
  isPublicCatalog: boolean;
  isDark?: boolean;
  surfaceStyle?: string | null;
}): CookieBannerSurfaceTokens {
  // Official Catavor portal routes keep the standard Catavor surface untouched.
  if (!options.isPublicCatalog) {
    const isDark = Boolean(options.isDark);
    return {
      useStorefrontTheme: false,
      surfaceStyle: 'default',
      backgroundColor: isDark ? '#0f172a' : '#ffffff',
      border: isDark ? '1px solid rgba(148, 163, 184, 0.28)' : '1px solid #cbd5e1',
      borderRadius: '0.85rem',
      boxShadow: isDark
        ? '0 18px 40px rgba(0, 0, 0, 0.55)'
        : '0 14px 36px rgba(15, 23, 42, 0.14)',
      textPrimary: isDark ? '#f8fafc' : '#0f172a',
      textSecondary: isDark ? '#cbd5e1' : '#475569',
      fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      iconBg: isDark ? 'rgba(56, 189, 248, 0.14)' : '#eff6ff',
      iconColor: isDark ? '#38bdf8' : '#1d4ed8',
      iconRadius: '0.6rem',
      secondaryBtnBg: isDark ? 'rgba(30, 41, 59, 0.8)' : '#f8fafc',
      secondaryBtnBorder: isDark ? '1px solid rgba(148, 163, 184, 0.32)' : '1px solid #cbd5e1',
      secondaryBtnColor: isDark ? '#f8fafc' : '#0f172a',
      primaryBtnBg: '#1d4ed8',
      primaryBtnColor: '#ffffff',
      buttonRadius: '0.6rem',
    };
  }

  // Public storefront catalog (ALL tiers): dynamically adapts to active theme CSS tokens & surface_style.
  const surfaceStyle = sanitizeCookieSurfaceStyle(options.surfaceStyle);

  const base = {
    useStorefrontTheme: true,
    surfaceStyle,
    backgroundColor: 'var(--bg-card, #ffffff)',
    textPrimary: 'var(--text-primary, #0f172a)',
    textSecondary: 'var(--text-secondary, #475569)',
    fontFamily: "var(--font-body, 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif)",
    iconBg: 'color-mix(in srgb, var(--primary, #1d4ed8) 12%, var(--bg-card, #ffffff))',
    iconColor: 'var(--primary-strong, var(--primary, #1d4ed8))',
    secondaryBtnBg: 'var(--bg-deep, #f8fafc)',
    secondaryBtnBorder: '1px solid var(--border-light, #cbd5e1)',
    secondaryBtnColor: 'var(--text-primary, #0f172a)',
    primaryBtnBg: 'var(--primary, #1d4ed8)',
    primaryBtnColor: 'var(--on-primary, #ffffff)',
  };

  switch (surfaceStyle) {
    case 'elevated':
      return {
        ...base,
        border: '1px solid var(--border-light, #cbd5e1)',
        borderRadius: '1.15rem',
        boxShadow: 'var(--shadow-lg, 0 18px 40px rgba(15, 23, 42, 0.16))',
        iconRadius: '999px',
        buttonRadius: '999px',
      };
    case 'hairline':
      return {
        ...base,
        border: '1px solid var(--border-hover, #cbd5e1)',
        borderRadius: '0.75rem',
        boxShadow: 'var(--shadow-md, 0 10px 26px rgba(15, 23, 42, 0.08))',
        iconRadius: '0.5rem',
        buttonRadius: '0.5rem',
      };
    case 'sharp':
      return {
        ...base,
        border: '1.5px solid var(--border-hover, #94a3b8)',
        borderRadius: '4px',
        boxShadow: 'none',
        iconRadius: '4px',
        secondaryBtnBorder: '1.5px solid var(--border-light, #cbd5e1)',
        buttonRadius: '4px',
      };
    case 'glass':
      return {
        ...base,
        backgroundColor: 'color-mix(in srgb, var(--bg-card, #ffffff) 82%, transparent)',
        backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)',
        border: '1px solid var(--border-hover, rgba(255, 255, 255, 0.28))',
        borderRadius: '1rem',
        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.16), var(--shadow-lg, 0 16px 36px rgba(15, 23, 42, 0.16))',
        iconRadius: '0.65rem',
        secondaryBtnBg: 'color-mix(in srgb, var(--bg-deep, #f8fafc) 76%, transparent)',
        buttonRadius: '0.65rem',
      };
    case 'crayon':
      return {
        ...base,
        border: '2.5px solid color-mix(in srgb, var(--text-primary, #1e1b2e) 86%, transparent)',
        borderRadius: '20px 15px 22px 14px / 15px 22px 14px 20px',
        boxShadow: '5px 5px 0px color-mix(in srgb, var(--primary, #c82337) 78%, transparent)',
        iconRadius: '14px 10px 15px 11px',
        secondaryBtnBorder: '2px solid color-mix(in srgb, var(--text-primary, #1e1b2e) 76%, transparent)',
        buttonRadius: '14px 10px 15px 11px',
      };
    case 'sketch':
      return {
        ...base,
        border: '2px solid color-mix(in srgb, var(--text-primary, #1a1916) 88%, transparent)',
        borderRadius: '185px 12px 165px 13px / 12px 165px 13px 185px',
        boxShadow: '5px 5px 0px color-mix(in srgb, var(--text-primary, #1a1916) 72%, transparent)',
        iconRadius: '16px 5px 16px 5px',
        secondaryBtnBorder: '1.5px dashed color-mix(in srgb, var(--text-primary, #1a1916) 72%, transparent)',
        buttonRadius: '16px 4px 18px 5px / 5px 18px 4px 16px',
      };
    case 'risograph':
      return {
        ...base,
        border: '2px solid color-mix(in srgb, var(--text-primary, #0a0a0a) 90%, transparent)',
        borderRadius: '6px',
        boxShadow: '4px 4px 0px color-mix(in srgb, var(--primary, #9f152a) 80%, transparent)',
        iconRadius: '4px',
        secondaryBtnBorder: '1.5px dashed color-mix(in srgb, var(--text-primary, #0a0a0a) 78%, transparent)',
        buttonRadius: '4px',
      };
    case 'notebook-tab':
      return {
        ...base,
        border: '1.5px solid color-mix(in srgb, var(--text-primary, #1a1916) 72%, transparent)',
        borderRadius: '10px 10px 6px 6px',
        boxShadow: '0 4px 0 color-mix(in srgb, var(--text-primary, #1a1916) 28%, transparent)',
        iconRadius: '8px 8px 3px 3px',
        secondaryBtnBorder: '1.5px solid color-mix(in srgb, var(--text-primary, #1a1916) 56%, transparent)',
        buttonRadius: '8px 8px 4px 4px',
      };
    case 'default':
    default:
      return {
        ...base,
        border: '1px solid var(--border-light, #cbd5e1)',
        borderRadius: '0.85rem',
        boxShadow: 'var(--shadow-lg, 0 14px 36px rgba(15, 23, 42, 0.14))',
        iconRadius: '0.6rem',
        buttonRadius: '0.6rem',
      };
  }
}
