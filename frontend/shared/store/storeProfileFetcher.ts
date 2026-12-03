/**
 * Shared in-flight and short-TTL deduplicated fetcher for GET /api/u/:slug
 * so co-mounted components (App shell, Admin shell, Settings view) coalesce
 * initial hydration requests into a single network round-trip.
 */

const STORE_PROFILE_TTL_MS = 2500;

const inFlightStoreRequests = new Map<string, { promise: Promise<any | null> }>();
const recentStorePayloads = new Map<string, { ts: number; data: any }>();

function resolveEffectiveToken(explicitToken?: string | null): string {
  if (explicitToken && explicitToken.trim()) return explicitToken.trim();
  if (typeof localStorage !== 'undefined') {
    try {
      const stored = localStorage.getItem('catavor_token') || localStorage.getItem('token');
      if (stored && stored.trim()) return stored.trim();
    } catch {
      // Ignore storage read error
    }
  }
  return '';
}

function buildCacheKey(slug: string, hasAuth: boolean): string {
  return `${slug.trim().toLowerCase()}:${hasAuth ? 'auth' : 'anon'}`;
}

export function invalidateStoreProfileCache(slug?: string | null): void {
  if (!slug || !slug.trim()) {
    recentStorePayloads.clear();
    return;
  }
  const prefix = `${slug.trim().toLowerCase()}:`;
  for (const key of Array.from(recentStorePayloads.keys())) {
    if (key.startsWith(prefix)) {
      recentStorePayloads.delete(key);
    }
  }
}

export async function fetchStoreProfileDeduped(
  slug: string,
  explicitToken?: string | null,
  forceRefresh: boolean = false
): Promise<any | null> {
  const cleanSlug = (slug || '').trim();
  if (!cleanSlug) return null;

  const effectiveToken = resolveEffectiveToken(explicitToken);
  const cacheKey = buildCacheKey(cleanSlug, Boolean(effectiveToken));

  if (!forceRefresh) {
    const cached = recentStorePayloads.get(cacheKey);
    if (cached && Date.now() - cached.ts < STORE_PROFILE_TTL_MS) {
      return cached.data;
    }
    const existing = inFlightStoreRequests.get(cacheKey);
    if (existing) {
      return existing.promise;
    }
  } else {
    invalidateStoreProfileCache(cleanSlug);
  }

  const entry: { promise: Promise<any | null> } = { promise: Promise.resolve(null) };
  entry.promise = (async () => {
    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (effectiveToken) {
        headers.Authorization = `Bearer ${effectiveToken}`;
      }
      const res = await fetch(`/api/u/${encodeURIComponent(cleanSlug)}`, {
        headers,
        credentials: 'include',
      });
      if (!res.ok) return null;
      const json = await res.json();
      const storeData = json?.data || json?.store || (json?.slug ? json : null);
      if (storeData) {
        recentStorePayloads.set(cacheKey, { ts: Date.now(), data: storeData });
      }
      return storeData;
    } catch {
      return null;
    } finally {
      if (inFlightStoreRequests.get(cacheKey) === entry) {
        inFlightStoreRequests.delete(cacheKey);
      }
    }
  })();

  inFlightStoreRequests.set(cacheKey, entry);
  return entry.promise;
}
