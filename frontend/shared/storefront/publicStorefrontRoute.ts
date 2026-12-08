/**
 * Lightweight, zero-dependency route classifier used by Desktop and Mobile
 * thin router shells to decide synchronously at boot whether the current page
 * can be served by the lightweight PublicStorefrontApp or requires the full
 * authenticated / platform portal workspace bundle.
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
  'billing', 'official', 'catalogs', 'select-catalog', 'stores', 'u',
]);

export function isReservedPublicSlug(slug: string | null | undefined): boolean {
  if (!slug) return true;
  return RESERVED_PUBLIC_SLUGS.has(slug.toLowerCase().trim());
}

export interface PublicStorefrontRouteMatch {
  isPublicStorefront: boolean;
  slug: string | null;
  initialTab: 'catalog' | 'about';
  initialAboutSubView: 'main' | 'qrcode';
  initialItemId: number | null;
  isShareRoute: boolean;
  isPlatformAdminPath: boolean;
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

  const noMatch = (slug: string | null = null): PublicStorefrontRouteMatch => ({
    isPublicStorefront: false,
    slug,
    initialTab: 'catalog',
    initialAboutSubView: 'main',
    initialItemId: null,
    isShareRoute: false,
    isPlatformAdminPath,
  });

  // OAuth callbacks, active authenticated sessions, or saved merchant admin handoffs
  // must always mount the full workspace app (e.g. for Store Owner Preview Bar & SSO).
  if (
    hash.includes('access_token=') ||
    hash.includes('id_token=') ||
    search.includes('code=') ||
    input.hasSessionMarker ||
    input.savedAdminView ||
    isPlatformAdminPath ||
    isCatalogChooser
  ) {
    return noMatch();
  }

  let slug: string | null = null;
  let restPath = '';

  const parts = normalizedPath.split('/').filter(Boolean);

  if (customSlug && !isReservedPublicSlug(customSlug)) {
    // On custom domain, /admin or /login belong to merchant workspace
    if (parts[0] === 'admin' || parts[0] === 'login') {
      return noMatch(customSlug);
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

  // Any store-scoped admin/login path or unknown deep path goes to full workspace
  if (
    restPath === 'admin' ||
    restPath.startsWith('admin/') ||
    restPath === 'login' ||
    restPath.startsWith('login/') ||
    !PUBLIC_STORE_SUBPATHS.has(restPath)
  ) {
    return noMatch(slug);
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
    slug,
    initialTab,
    initialAboutSubView,
    initialItemId,
    isShareRoute,
    isPlatformAdminPath: false,
  };
}
