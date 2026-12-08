import { getCustomDomainMeta } from '../../../shared/custom-domain/hostContext';
import { isReservedPublicSlug } from '../../../shared/storefront/publicStorefrontRoute';

export function isReservedStoreSlug(slug: string): boolean {
  return isReservedPublicSlug(slug);
}

export function getStoreSlug(): string | null {
  if (typeof window === 'undefined') return null;
  const customSlug = getCustomDomainMeta().slug;
  if (customSlug && !isReservedStoreSlug(customSlug)) {
    return customSlug;
  }
  const path = window.location.pathname.toLowerCase();
  const parts = path.split('/').filter(Boolean);
  if (parts.length === 0) return null;
  if ((parts[0] === 'u' || parts[0] === 'login') && parts.length > 1 && !isReservedStoreSlug(parts[1])) {
    return parts[1];
  }
  if (!isReservedStoreSlug(parts[0])) {
    return parts[0];
  }
  try {
    const q = new URLSearchParams(window.location.search).get('slug');
    if (q && !isReservedStoreSlug(q)) return q;
  } catch {}
  return null;
}

export function resolveActiveStoreSlug(): string | null {
  if (typeof window === 'undefined') return null;
  const isInvalid = (s?: string | null) => !s || isReservedStoreSlug(s);
  const fromUrl = getStoreSlug();
  if (fromUrl && !isInvalid(fromUrl)) return fromUrl;
  try {
    const sessionActive = sessionStorage.getItem('catavor_active_slug_selected');
    if (sessionActive && !isInvalid(sessionActive)) return sessionActive;
  } catch {}
  try {
    const savedActive = localStorage.getItem('catavor_active_slug');
    if (savedActive && !isInvalid(savedActive)) return savedActive;
  } catch {}
  try {
    const userRaw = localStorage.getItem('catavor_user');
    if (userRaw) {
      const u = JSON.parse(userRaw);
      if (u.store_slug && !isInvalid(u.store_slug)) return u.store_slug;
      if (u.active_store?.slug && !isInvalid(u.active_store.slug)) return u.active_store.slug;
      if (Array.isArray(u.stores) && u.stores.length > 0 && u.stores[0]?.slug && !isInvalid(u.stores[0].slug)) {
        return u.stores[0].slug;
      }
      if (u.username && !isInvalid(u.username)) return u.username;
    }
  } catch {}
  return null;
}

export function getMobileHeaderScale(titleStr: string) {
  const len = titleStr.trim().length;
  if (len <= 10) {
    return { titleFontSize: '1.5rem', iconSize: 32, badgeFontSize: '0.65rem', gap: '0.5rem' };
  }
  if (len <= 20) {
    return { titleFontSize: '1.25rem', iconSize: 26, badgeFontSize: '0.58rem', gap: '0.4rem' };
  }
  return { titleFontSize: '1.05rem', iconSize: 22, badgeFontSize: '0.5rem', gap: '0.3rem' };
}

export function appendViewParam(url: string): string {
  if (typeof window === 'undefined') return url;
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const view = urlParams.get('view');
    if (view && !url.includes('view=')) {
      return url + (url.includes('?') ? '&' : '?') + 'view=' + encodeURIComponent(view);
    }
  } catch {}
  return url;
}
