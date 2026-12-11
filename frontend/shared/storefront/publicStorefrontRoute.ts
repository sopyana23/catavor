import { resolveForgotPasswordEntryRoute } from '../auth/forgotPassword.ts';

/**
 * Lightweight, zero-dependency route classifier used by Desktop, Tablet, and Mobile
 * thin router shells to decide synchronously at boot whether the current page
 * can be served by PublicStorefrontApp, PublicLandingApp, or PublicAuthApp
 * without downloading the full authenticated workspace bundle.
 */

export const RESERVED_PUBLIC_SLUGS = new Set<string>([
  'api', 'sanctum', 'desktop', 'tablet', 'mobile', 'assets', 'login',
  'forgot-password', 'reset-password', 'register', 'checkout', 'admin',
  'platform', 'system', 'ops', 'dashboard', 'terms', 'privacy',
  'acceptable_use', 'acceptable-use', 'syarat-ketentuan', 'kebijakan-privasi',
  'ketentuan-penggunaan', 'policies', 'kebijakan', 'legal', 'prohibited',
  'barang-terlarang', 'ketentuan-langganan', 'transactions', 'pedoman-transaksi',
  'moderation', 'standar-moderasi', 'explore', 'directory', 'internal', 'staff',
  'settings', 'pengaturan', 'notifications', 'notifikasi', 'articles', 'artikel',
  'subscription', 'langganan', 'help', 'bantuan', 'support', 'tentang-kami',
  'tentang', 'about', 'kontak', 'contact', 'superadmin', 'compliance', 'finance',
  'billing', 'official', 'catalogs', 'select-catalog', 'stores', 'u', 'preview',
]);

export function isReservedPublicSlug(slug: string | null | undefined): boolean {
  if (!slug) return true;
  return RESERVED_PUBLIC_SLUGS.has(slug.toLowerCase().trim());
}

export type PublicLandingTab =
  | 'home'
  | 'about'
  | 'contact'
  | 'help'
  | 'terms'
  | 'privacy'
  | 'acceptable_use'
  | 'prohibited'
  | 'subscription'
  | 'transactions'
  | 'moderation';

export type PublicAuthMode = 'login' | 'forgot' | 'reset';

export interface PublicStorefrontRouteMatch {
  isPublicStorefront: boolean;
  isPublicLanding: boolean;
  isPublicAuth: boolean;
  authMode: PublicAuthMode;
  initialRecoveryEmail: string;
  initialRecoveryOtp: string;
  initialLandingTab: PublicLandingTab;
  slug: string | null;
  initialTab: 'catalog' | 'about';
  initialAboutSubView: 'main' | 'qrcode';
  initialItemId: number | null;
  isShareRoute: boolean;
  isPlatformAdminPath: boolean;
  isPreviewRoute: boolean;
}

export interface ResolvePublicStorefrontRouteInput {
  pathname: string;
  search?: string;
  hash?: string;
  customDomainSlug?: string | null;
  hasSessionMarker?: boolean;
  savedAdminView?: boolean;
}

const ADMIN_TAB_PARAMS = new Set([
  'admin', 'help', 'support', 'bantuan', 'notifications', 'notifikasi',
  'settings', 'analytics', 'items', 'categories', 'profile', 'policies',
  'subscription', 'audit_logs', 'rbac', 'portal', 'ads',
]);

const PUBLIC_STORE_SUBPATHS = new Set([
  '', 'about', 'about/share', 'share', 'qr', 'qrcode', 'sightings',
]);

const PUBLIC_LANDING_PATH_TO_TAB: Record<string, PublicLandingTab> = {
  '/': 'home',
  '/tentang-kami': 'about',
  '/tentang': 'about',
  '/about': 'about',
  '/kontak': 'contact',
  '/contact': 'contact',
  '/bantuan': 'help',
  '/help': 'help',
  '/support': 'help',
  '/terms': 'terms',
  '/syarat-ketentuan': 'terms',
  '/policies': 'terms',
  '/kebijakan': 'terms',
  '/legal': 'terms',
  '/privacy': 'privacy',
  '/kebijakan-privasi': 'privacy',
  '/acceptable-use': 'acceptable_use',
  '/acceptable_use': 'acceptable_use',
  '/ketentuan-penggunaan': 'acceptable_use',
  '/prohibited': 'prohibited',
  '/barang-terlarang': 'prohibited',
  '/subscription': 'subscription',
  '/ketentuan-langganan': 'subscription',
  '/langganan': 'subscription',
  '/transactions': 'transactions',
  '/pedoman-transaksi': 'transactions',
  '/moderation': 'moderation',
  '/standar-moderasi': 'moderation',
};

const PUBLIC_LANDING_QUERY_TABS = new Set<PublicLandingTab>([
  'home', 'about', 'contact', 'help', 'terms', 'privacy', 'acceptable_use',
  'prohibited', 'subscription', 'transactions', 'moderation',
]);

export function resolvePublicStorefrontRoute(
  input: ResolvePublicStorefrontRouteInput,
): PublicStorefrontRouteMatch {
  const rawPath = (input.pathname || '/').trim();
  const normalizedPath = rawPath.toLowerCase().replace(/\/+$/, '') || '/';
  const search = input.search || '';
  const hash = input.hash || '';
  const customSlug = (input.customDomainSlug || '').trim().toLowerCase();

  const isCatalogChooser =
    normalizedPath === '/catalogs' ||
    normalizedPath === '/select-catalog' ||
    normalizedPath === '/stores' ||
    normalizedPath === '/admin/catalogs';

  const isPlatformAdminPath =
    !isCatalogChooser &&
    (normalizedPath === '/admin' ||
      normalizedPath.startsWith('/admin/') ||
      normalizedPath === '/platform' ||
      normalizedPath.startsWith('/platform/') ||
      normalizedPath === '/ops' ||
      normalizedPath.startsWith('/ops/'));

  const noMatch = (
    slug: string | null = null,
    isPublicLanding = false,
    initialLandingTab: PublicLandingTab = 'home',
    isPreviewRoute = false,
    authOverrides?: {
      isPublicAuth: boolean;
      authMode?: PublicAuthMode;
      initialRecoveryEmail?: string;
      initialRecoveryOtp?: string;
    },
  ): PublicStorefrontRouteMatch => ({
    isPublicStorefront: false,
    isPublicLanding,
    isPublicAuth: Boolean(authOverrides?.isPublicAuth),
    authMode: authOverrides?.authMode || 'login',
    initialRecoveryEmail: authOverrides?.initialRecoveryEmail || '',
    initialRecoveryOtp: authOverrides?.initialRecoveryOtp || '',
    initialLandingTab,
    slug,
    initialTab: 'catalog',
    initialAboutSubView: 'main',
    initialItemId: null,
    isShareRoute: false,
    isPlatformAdminPath,
    isPreviewRoute,
  });

  // OAuth callbacks and explicit platform/chooser admin routes must always mount the full workspace app.
  // NOTE: `hasSessionMarker` and `savedAdminView` MUST NOT hijack pure public storefront routes (`/:slug`)!
  if (
    hash.includes('access_token=') ||
    hash.includes('id_token=') ||
    search.includes('code=') ||
    isPlatformAdminPath ||
    isCatalogChooser
  ) {
    return noMatch();
  }

  // Root platform landing, public informational pages, and anonymous auth routes.
  // Authenticated users visiting platform landing or login still hand off to full workspace.
  if (!customSlug) {
    const recoveryEntry = resolveForgotPasswordEntryRoute(normalizedPath, search);
    if (recoveryEntry.isRecoveryRoute && !input.hasSessionMarker) {
      return noMatch(null, false, 'home', false, {
        isPublicAuth: true,
        authMode: recoveryEntry.initialStep === 2 ? 'reset' : 'forgot',
        initialRecoveryEmail: recoveryEntry.prefillEmail,
        initialRecoveryOtp: recoveryEntry.prefillOtp,
      });
    }

    if (normalizedPath === '/login' && !input.hasSessionMarker) {
      let queryTab = '';
      try {
        queryTab = (new URLSearchParams(search).get('tab') || '').trim().toLowerCase();
      } catch {}
      if (!queryTab || queryTab === 'login') {
        return noMatch(null, false, 'home', false, {
          isPublicAuth: true,
          authMode: 'login',
        });
      }
      return noMatch();
    }

    const matchedLandingTab = PUBLIC_LANDING_PATH_TO_TAB[normalizedPath];
    if (matchedLandingTab) {
      if (input.hasSessionMarker || input.savedAdminView) {
        return noMatch();
      }
      let resolvedLandingTab: PublicLandingTab = matchedLandingTab;
      let requiresFullWorkspace = false;
      let isQueryLogin = false;
      try {
        const params = new URLSearchParams(search);
        const rawTab = (params.get('tab') || '').trim().toLowerCase();
        if (rawTab === 'login') {
          isQueryLogin = true;
        } else if (rawTab === 'register' || rawTab === 'checkout' || ADMIN_TAB_PARAMS.has(rawTab)) {
          requiresFullWorkspace = true;
        } else if (normalizedPath === '/' && rawTab && PUBLIC_LANDING_QUERY_TABS.has(rawTab as PublicLandingTab)) {
          resolvedLandingTab = rawTab as PublicLandingTab;
        }
      } catch {}
      if (isQueryLogin) {
        return noMatch(null, false, 'home', false, {
          isPublicAuth: true,
          authMode: 'login',
        });
      }
      if (!requiresFullWorkspace) {
        return noMatch(null, true, resolvedLandingTab);
      }
      return noMatch();
    }
  }

  let slug: string | null = null;
  let restPath = '';

  const parts = normalizedPath.split('/').filter(Boolean);

  if (customSlug && !isReservedPublicSlug(customSlug)) {
    // On custom domain, anonymous /login routes to thin public auth shell; /admin & /preview stay in full workspace
    if (parts[0] === 'login' && !input.hasSessionMarker) {
      return noMatch(customSlug, false, 'home', false, {
        isPublicAuth: true,
        authMode: 'login',
      });
    }
    if (parts[0] === 'admin' || parts[0] === 'login' || parts[0] === 'preview') {
      return noMatch(customSlug, false, 'home', parts[0] === 'preview');
    }
    slug = customSlug;
    restPath = parts.join('/');
  } else {
    if (parts.length === 0) {
      return noMatch();
    }
    if (parts[0] === 'u') {
      if (parts.length < 2 || isReservedPublicSlug(parts[1])) {
        return noMatch();
      }
      slug = parts[1];
      restPath = parts.slice(2).join('/');
    } else if (!isReservedPublicSlug(parts[0])) {
      slug = parts[0];
      restPath = parts.slice(1).join('/');
    } else {
      return noMatch();
    }
  }

  const isPreviewRoute = restPath === 'preview' || restPath.startsWith('preview/');

  // Anonymous store-scoped login renders inside thin public auth shell
  if ((restPath === 'login' || restPath.startsWith('login/')) && !input.hasSessionMarker) {
    return noMatch(slug, false, 'home', false, {
      isPublicAuth: true,
      authMode: 'login',
    });
  }

  // Any store-scoped preview, admin, authenticated login, or unknown deep path goes to full workspace
  if (
    isPreviewRoute ||
    restPath === 'admin' ||
    restPath.startsWith('admin/') ||
    restPath === 'login' ||
    restPath.startsWith('login/') ||
    !PUBLIC_STORE_SUBPATHS.has(restPath)
  ) {
    return noMatch(slug, false, 'home', isPreviewRoute);
  }

  let initialItemId: number | null = null;
  let rawTab = '';
  try {
    const params = new URLSearchParams(search);
    rawTab = (params.get('tab') || '').trim().toLowerCase();
    if (ADMIN_TAB_PARAMS.has(rawTab) || params.get('ticket')) {
      return noMatch(slug);
    }
    const rawItem = params.get('item');
    if (rawItem && /^\d+$/.test(rawItem)) {
      const parsed = Number(rawItem);
      if (Number.isSafeInteger(parsed) && parsed > 0) {
        initialItemId = parsed;
      }
    }
  } catch {}

  const isShareRoute =
    restPath === 'about/share' ||
    restPath === 'share' ||
    restPath === 'qr' ||
    restPath === 'qrcode';

  const initialTab: 'catalog' | 'about' =
    restPath === 'about' || restPath === 'about/share' || rawTab === 'about'
      ? 'about'
      : 'catalog';

  const initialAboutSubView: 'main' | 'qrcode' =
    restPath === 'about/share' || restPath === 'qr' || restPath === 'qrcode'
      ? 'qrcode'
      : 'main';

  return {
    isPublicStorefront: true,
    isPublicLanding: false,
    isPublicAuth: false,
    authMode: 'login',
    initialRecoveryEmail: '',
    initialRecoveryOtp: '',
    initialLandingTab: 'home',
    slug,
    initialTab,
    initialAboutSubView,
    initialItemId,
    isShareRoute,
    isPlatformAdminPath: false,
    isPreviewRoute: false,
  };
}
