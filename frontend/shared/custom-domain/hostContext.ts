export interface CustomDomainMeta {
  host: string | null;
  slug: string | null;
}

/**
 * Reads CSP-safe custom domain metadata injected by the Go SPA handler when a request
 * arrives via a merchant's verified custom domain rather than the canonical platform host.
 */
export function getCustomDomainMeta(): CustomDomainMeta {
  if (typeof document === 'undefined') {
    return { host: null, slug: null };
  }
  const slugEl = document.querySelector('meta[name="catavor-custom-domain-slug"]');
  const hostEl = document.querySelector('meta[name="catavor-custom-domain"]');
  const slug = slugEl?.getAttribute('content')?.trim().toLowerCase() || null;
  const host = hostEl?.getAttribute('content')?.trim().toLowerCase() || null;
  return { host, slug };
}

/**
 * Returns true when the browser is currently rendered under a verified merchant custom domain
 * (optionally matching a specific store slug).
 */
export function isOnActiveCustomDomain(slug?: string | null, customMeta?: CustomDomainMeta): boolean {
  const meta = customMeta ?? getCustomDomainMeta();
  if (!meta.slug) return false;
  const cleanSlug = (slug || '').trim().toLowerCase();
  return !cleanSlug || meta.slug === cleanSlug;
}

/**
 * Returns `""` on an active custom domain (where the store owns `/`), or `"/<slug>"` on the platform host.
 */
export function getPublicStorePathPrefix(slug?: string | null, customMeta?: CustomDomainMeta): string {
  if (isOnActiveCustomDomain(slug, customMeta)) {
    return '';
  }
  const cleanSlug = (slug || '').trim().toLowerCase();
  return cleanSlug ? `/${cleanSlug}` : '';
}

/**
 * Builds a canonical client-side pathname for a storefront view (`/` vs `/<slug>`, `/about` vs `/<slug>/about`).
 */
export function buildPublicStorePath(slug?: string | null, subPath = '', customMeta?: CustomDomainMeta): string {
  const prefix = getPublicStorePathPrefix(slug, customMeta);
  const trimmedSub = (subPath || '').trim();
  const normalizedSub = trimmedSub
    ? (trimmedSub.startsWith('/') ? trimmedSub : `/${trimmedSub}`)
    : '';
  const combined = `${prefix}${normalizedSub}`;
  return combined || '/';
}

/**
 * Extracts public storefront sub-route segments (`sub`, `subSub`) uniformly for both
 * `/<slug>/about` (platform host) and `/about` (verified custom domain root).
 */
export function parsePublicStoreSubroute(
  pathname: string,
  slug?: string | null,
  customMeta?: CustomDomainMeta
): { sub: string | null; subSub: string | null } {
  const parts = String(pathname || '').toLowerCase().split('/').filter(Boolean);
  if (parts.length === 0) return { sub: null, subSub: null };
  const cleanSlug = (slug || '').trim().toLowerCase();
  if (isOnActiveCustomDomain(cleanSlug, customMeta) && parts[0] !== cleanSlug) {
    return { sub: parts[0] || null, subSub: parts[1] || null };
  }
  if (parts[0] === 'u' && parts.length >= 2 && (!cleanSlug || parts[1] === cleanSlug)) {
    return { sub: parts[2] || null, subSub: parts[3] || null };
  }
  if (parts.length >= 2) {
    return { sub: parts[1] || null, subSub: parts[2] || null };
  }
  return { sub: null, subSub: null };
}

/**
 * Returns the canonical public storefront URL for a store, preferring an active custom domain.
 */
export function buildCanonicalStoreURL(
  slug: string,
  customDomain?: string | null,
  customDomainStatus?: string | null
): string {
  const cleanDomain = (customDomain || '').trim().toLowerCase();
  if (cleanDomain && customDomainStatus === 'active') {
    return `https://${cleanDomain}`;
  }
  if (typeof window !== 'undefined' && isOnActiveCustomDomain(slug)) {
    return window.location.origin;
  }
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://catavor.com';
  return `${origin}/${slug}`;
}
