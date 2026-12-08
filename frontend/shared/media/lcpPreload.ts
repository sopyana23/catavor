/**
 * Pure DOM & URL helpers for conditional LCP image preloading across Desktop,
 * Tablet, and Mobile SPAs without duplicating server-injected preload tags.
 */

const MANAGED_PRELOAD_SELECTOR = 'link[rel="preload"][as="image"][data-catavor-lcp-preload="client"]';
const ANY_IMAGE_PRELOAD_SELECTOR = 'link[rel="preload"][as="image"]';

export function sanitizeClientPreloadImageHref(rawUrl?: string | null): string {
  const clean = (rawUrl ?? '').trim();
  if (!clean || /[\r\n<>"'\\]/.test(clean)) return '';
  const lower = clean.toLowerCase();
  if (
    lower.startsWith('data:') ||
    lower.startsWith('blob:') ||
    lower.startsWith('javascript:')
  ) {
    return '';
  }
  if (lower.includes('..') || lower.includes('/private/') || lower.startsWith('private/')) {
    return '';
  }
  if (clean.startsWith('/') && !clean.startsWith('//')) {
    return clean;
  }
  if (/^https?:\/\/[^/\s]+/i.test(clean)) {
    return clean;
  }
  return '';
}

export interface MinimalHeadDoc {
  head?: {
    querySelector: (selector: string) => MinimalLinkEl | null;
    querySelectorAll: (selector: string) => Iterable<MinimalLinkEl>;
    appendChild: (el: MinimalLinkEl) => unknown;
  } | null;
  createElement: (tag: string) => MinimalLinkEl;
}

export interface MinimalLinkEl {
  rel: string;
  as: string;
  href: string;
  getAttribute: (name: string) => string | null;
  setAttribute: (name: string, value: string) => void;
  remove: () => void;
}

/**
 * Synchronizes a single managed `<link rel="preload" as="image" fetchpriority="high">`
 * in `document.head` for client-side SPA navigations while respecting any existing
 * server-injected preload link with the same href to avoid double downloads.
 */
export function syncLcpPreloadLink(doc: MinimalHeadDoc | null | undefined, rawUrl?: string | null): () => void {
  if (!doc?.head) return () => {};
  const safeHref = sanitizeClientPreloadImageHref(rawUrl);
  const existingClient = doc.head.querySelector(MANAGED_PRELOAD_SELECTOR);

  if (!safeHref) {
    existingClient?.remove();
    return () => {};
  }

  // Deduplicate against server-injected (or already matching) preload links
  for (const link of doc.head.querySelectorAll(ANY_IMAGE_PRELOAD_SELECTOR)) {
    const existingHref = (link.getAttribute('href') || '').trim();
    if (existingHref === safeHref) {
      if (existingClient && existingClient !== link) {
        existingClient.remove();
      }
      return () => {};
    }
  }

  if (existingClient) {
    existingClient.setAttribute('href', safeHref);
    existingClient.setAttribute('fetchpriority', 'high');
    return () => {
      if (existingClient.getAttribute('href') === safeHref) {
        existingClient.remove();
      }
    };
  }

  const link = doc.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.setAttribute('href', safeHref);
  link.setAttribute('fetchpriority', 'high');
  link.setAttribute('data-catavor-lcp-preload', 'client');
  doc.head.appendChild(link);

  return () => {
    if (link.getAttribute('href') === safeHref) {
      link.remove();
    }
  };
}
