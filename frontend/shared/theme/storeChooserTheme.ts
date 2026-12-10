import {
  readMerchantAdminTheme,
  resolveMerchantAdminDataTheme,
  type MerchantAdminDataTheme,
} from './merchantAdminThemeCore.ts';

export interface StoreChooserAdminTheme {
  themeId: MerchantAdminDataTheme;
  isLight: boolean;
  bgDeep: string;
  bgCard: string;
  bgCardHover: string;
  borderLight: string;
  borderHover: string;
  primary: string;
  primaryHover: string;
  primaryGlow: string;
  accentLight: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  headerBg: string;
  headerGradient: string;
  userCardBg: string;
  fontFamily: string;
  cssVars: Record<string, string>;
}

const DEFAULT_ADMIN_FONT_FAMILY =
  "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
const DEFAULT_ADMIN_HEADING_FONT =
  "'Outfit', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";

/**
 * Resolves the Merchant Admin Data Theme (`admin-light` | `admin-dark`) for
 * Pusat Pengelolaan Katalog (Store Chooser) and Create Store modals.
 *
 * Strictly ignores any public storefront theme tokens (`atelier`, `velvet`,
 * `cream`, `sage`, `cyberpunk`, `ocean`, `nordic`, `emerald`, `pastel`, `navy`)
 * and falls back to the merchant's persisted Light/Dark admin preference.
 */
export function resolveStoreChooserDataTheme(
  adminThemeInput?: string | null,
): MerchantAdminDataTheme {
  const normalized = String(adminThemeInput || '').trim().toLowerCase();
  if (normalized === 'admin-dark' || normalized === 'dark-admin') {
    return 'admin-dark';
  }
  if (normalized === 'admin-light' || normalized === 'light-admin') {
    return 'admin-light';
  }
  // Explicitly reject public storefront theme names (including legacy 'dark'/'navy')
  // and read the merchant admin Light/Dark preference directly.
  return resolveMerchantAdminDataTheme(readMerchantAdminTheme());
}

export function getStoreChooserAdminTheme(
  adminThemeInput?: string | null,
): StoreChooserAdminTheme {
  const themeId = resolveStoreChooserDataTheme(adminThemeInput);

  if (themeId === 'admin-dark') {
    return {
      themeId: 'admin-dark',
      isLight: false,
      bgDeep: '#0b1120',
      bgCard: '#111827',
      bgCardHover: '#1e293b',
      borderLight: 'rgba(148, 163, 184, 0.18)',
      borderHover: 'rgba(96, 165, 250, 0.42)',
      primary: '#60a5fa',
      primaryHover: '#3b82f6',
      primaryGlow: 'rgba(59, 130, 246, 0.24)',
      accentLight: '#93c5fd',
      textPrimary: '#f1f5f9',
      textSecondary: '#cbd5e1',
      textMuted: '#94a3b8',
      headerBg: '#0f172a',
      headerGradient: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
      userCardBg: 'rgba(59, 130, 246, 0.14)',
      fontFamily: DEFAULT_ADMIN_FONT_FAMILY,
      cssVars: {
        '--bg-deep': '#0b1120',
        '--bg-card': '#111827',
        '--bg-surface': '#111827',
        '--bg-card-hover': '#1e293b',
        '--header-bg': '#0f172a',
        '--border-light': 'rgba(148, 163, 184, 0.18)',
        '--border-hover': 'rgba(96, 165, 250, 0.42)',
        '--primary': '#2563eb',
        '--primary-strong': '#93c5fd',
        '--primary-hover': '#1d4ed8',
        '--primary-glow': 'rgba(59, 130, 246, 0.24)',
        '--on-primary': '#ffffff',
        '--status-open-text': '#6ee7b7',
        '--status-success-text': '#6ee7b7',
        '--status-warning-text': '#fcd34d',
        '--status-info-text': '#93c5fd',
        '--status-closed-text': '#fca5a5',
        '--status-danger-text': '#fca5a5',
        '--danger': '#f87171',
        '--danger-bg': 'rgba(239, 68, 68, 0.16)',
        '--text-primary': '#f1f5f9',
        '--text-secondary': '#cbd5e1',
        '--text-muted': '#94a3b8',
        '--btn-secondary-bg': 'rgba(59, 130, 246, 0.16)',
        '--btn-secondary-text': '#f1f5f9',
        '--btn-secondary-border': 'rgba(96, 165, 250, 0.34)',
        '--editorial-radius-card': '1rem',
        '--editorial-radius-control': '0.75rem',
        '--font-body': DEFAULT_ADMIN_FONT_FAMILY,
        '--font-heading': DEFAULT_ADMIN_HEADING_FONT,
      },
    };
  }

  return {
    themeId: 'admin-light',
    isLight: true,
    bgDeep: '#f8fafc',
    bgCard: '#ffffff',
    bgCardHover: '#f1f5f9',
    borderLight: '#e2e8f0',
    borderHover: 'rgba(37, 99, 235, 0.35)',
    primary: '#2563eb',
    primaryHover: '#1d4ed8',
    primaryGlow: 'rgba(37, 99, 235, 0.18)',
    accentLight: '#3b82f6',
    textPrimary: '#0f172a',
    textSecondary: '#334155',
    textMuted: '#475569',
    headerBg: '#ffffff',
    headerGradient: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
    userCardBg: 'rgba(37, 99, 235, 0.08)',
    fontFamily: DEFAULT_ADMIN_FONT_FAMILY,
    cssVars: {
      '--bg-deep': '#f8fafc',
      '--bg-card': '#ffffff',
      '--bg-surface': '#ffffff',
      '--bg-card-hover': '#f1f5f9',
      '--header-bg': '#ffffff',
      '--border-light': '#e2e8f0',
      '--border-hover': 'rgba(37, 99, 235, 0.35)',
      '--primary': '#2563eb',
      '--primary-strong': '#1d4ed8',
      '--primary-hover': '#1d4ed8',
      '--primary-glow': 'rgba(37, 99, 235, 0.18)',
      '--on-primary': '#ffffff',
      '--status-open-text': '#065f46',
      '--status-success-text': '#047857',
      '--status-warning-text': '#92400e',
      '--status-info-text': '#1d4ed8',
      '--status-closed-text': '#991b1b',
      '--status-danger-text': '#b91c1c',
      '--danger': '#dc2626',
      '--danger-bg': '#fee2e2',
      '--text-primary': '#0f172a',
      '--text-secondary': '#334155',
      '--text-muted': '#475569',
      '--btn-secondary-bg': 'rgba(37, 99, 235, 0.08)',
      '--btn-secondary-text': '#0f172a',
      '--btn-secondary-border': 'rgba(37, 99, 235, 0.28)',
      '--editorial-radius-card': '1rem',
      '--editorial-radius-control': '0.75rem',
      '--font-body': DEFAULT_ADMIN_FONT_FAMILY,
      '--font-heading': DEFAULT_ADMIN_HEADING_FONT,
    },
  };
}
