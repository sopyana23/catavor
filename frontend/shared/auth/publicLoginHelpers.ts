import { isPlatformAdmin } from '../rbac/model.ts';
import { isReservedPublicSlug } from '../storefront/publicStorefrontRoute.ts';
import { isPreviewPathname } from '../custom-domain/hostContext.ts';
import { sanitizeInternalNextPath } from './storeOwnership.ts';

export interface PublicLoginUserStore {
  id?: number;
  slug: string;
  store_title?: string;
  store_theme?: string;
  dormancy_status?: string;
  is_blacklisted?: boolean;
  [key: string]: unknown;
}

export interface ResolvePostLoginDestinationInput {
  user?: Record<string, any> | null;
  stores?: unknown;
  requestedSlug?: string | null;
  rememberedSlug?: string | null;
  activeSessionSlug?: string | null;
  search?: string;
  hasPendingChooserNotice?: boolean;
}

/**
 * Filters merchant stores to active, non-reserved, non-banned/blacklisted entries.
 */
export function filterAccessibleUserStores(rawStores: unknown): PublicLoginUserStore[] {
  if (!Array.isArray(rawStores)) return [];
  return rawStores.filter(
    (s: any): s is PublicLoginUserStore =>
      Boolean(s) &&
      typeof s.slug === 'string' &&
      s.slug.trim().length > 0 &&
      !isReservedPublicSlug(s.slug) &&
      s.dormancy_status !== 'banned' &&
      !s.is_blacklisted,
  );
}

/**
 * Resolves the post-login destination route consistently across Desktop, Tablet, and Mobile.
 */
export function resolvePostLoginDestination(input: ResolvePostLoginDestinationInput): {
  destination: string;
  selectedSlug: string | null;
} {
  const user = input.user || null;
  const stores = filterAccessibleUserStores(input.stores);

  if (isPlatformAdmin(user)) {
    return { destination: '/admin', selectedSlug: null };
  }

  let rawNext: string | null = null;
  if (input.search) {
    try {
      rawNext = new URLSearchParams(input.search.startsWith('?') ? input.search : `?${input.search}`).get('next');
    } catch {}
  }
  const nextSafe = sanitizeInternalNextPath(rawNext);
  const nextSlug = nextSafe ? nextSafe.split('/').filter(Boolean)[0] || '' : '';
  const ownsNextSlug = Boolean(
    nextSafe &&
      isPreviewPathname(nextSafe) &&
      nextSlug &&
      (stores.some((s) => s.slug.toLowerCase() === nextSlug.toLowerCase()) ||
        String(user?.store_slug || '').toLowerCase() === nextSlug.toLowerCase()),
  );
  if (ownsNextSlug && nextSafe) {
    return { destination: nextSafe, selectedSlug: nextSlug.toLowerCase() };
  }

  if (input.hasPendingChooserNotice) {
    return { destination: '/catalogs', selectedSlug: null };
  }

  const reqSlug = String(input.requestedSlug || '').trim().toLowerCase();
  if (reqSlug && !isReservedPublicSlug(reqSlug)) {
    const ownsRequested =
      stores.some((s) => s.slug.toLowerCase() === reqSlug) ||
      String(user?.store_slug || '').trim().toLowerCase() === reqSlug;
    if (ownsRequested || stores.length === 0) {
      return { destination: `/${reqSlug}/admin`, selectedSlug: reqSlug };
    }
  }

  if (stores.length === 1) {
    const singleSlug = stores[0].slug.toLowerCase();
    return { destination: `/${singleSlug}/admin`, selectedSlug: singleSlug };
  }

  if (stores.length > 1) {
    const activeSlug = String(input.activeSessionSlug || '').trim().toLowerCase();
    if (activeSlug && stores.some((s) => s.slug.toLowerCase() === activeSlug)) {
      return { destination: `/${activeSlug}/admin`, selectedSlug: activeSlug };
    }
    const rememberedSlug = String(input.rememberedSlug || '').trim().toLowerCase();
    if (rememberedSlug && stores.some((s) => s.slug.toLowerCase() === rememberedSlug)) {
      return { destination: `/${rememberedSlug}/admin`, selectedSlug: rememberedSlug };
    }
    return { destination: '/catalogs', selectedSlug: null };
  }

  return { destination: '/catalogs', selectedSlug: null };
}

/**
 * Preserves active ?view= parameter across internal handoff destinations.
 */
export function appendViewQueryParam(destination: string, currentSearch = ''): string {
  if (!currentSearch) return destination;
  try {
    const view = new URLSearchParams(currentSearch.startsWith('?') ? currentSearch : `?${currentSearch}`).get('view');
    if (view && !destination.includes('view=')) {
      return `${destination}${destination.includes('?') ? '&' : '?'}view=${encodeURIComponent(view)}`;
    }
  } catch {}
  return destination;
}

/**
 * Computes whether a user logging in changed from the default admin@catavor.local password.
 */
export function resolveIsPasswordChangedFlag(data: any): boolean {
  return !(
    data?.user?.email === 'admin@catavor.local' &&
    (data?.is_password_changed === false || data?.user?.is_password_changed === false)
  );
}
