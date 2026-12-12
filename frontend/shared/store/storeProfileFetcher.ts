/**
 * Shared in-flight and short-TTL deduplicated fetcher for GET /api/u/:slug
 * so co-mounted components (App shell, Admin shell, Settings view) coalesce
 * initial hydration requests into a single network round-trip.
 */

import { hasClientSessionMarker } from '../auth/cookieSession';

const STORE_PROFILE_TTL_MS = 2500;

const inFlightStoreRequests = new Map<string, { promise: Promise<any | null> }>();
const recentStorePayloads = new Map<string, { ts: number; data: any }>();
const lastStoreErrorMeta = new Map<string, { ts: number; status: number; code?: string; message?: string }>();

export function getLastStoreProfileError(slug?: string | null): { status: number; code?: string; message?: string } | null {
  const key = (slug || '').trim().toLowerCase();
  if (!key) return null;
  const entry = lastStoreErrorMeta.get(key);
  if (!entry || Date.now() - entry.ts > 60_000) return null;
  return { status: entry.status, code: entry.code, message: entry.message };
}

function buildCacheKey(slug: string, scopeMode: 'public' | 'preview' | 'auth' | 'anon'): string {
  return `${slug.trim().toLowerCase()}:${scopeMode}`;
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
  forceRefresh: boolean = false,
  options?: { scope?: 'public' | 'preview' }
): Promise<any | null> {
  const cleanSlug = (slug || '').trim();
  if (!cleanSlug) return null;

  const explicitScope = options?.scope;
  const isAuth = explicitScope === 'public' ? false : Boolean(explicitToken || hasClientSessionMarker());
  const cacheMode: 'public' | 'preview' | 'auth' | 'anon' =
    explicitScope === 'public'
      ? 'public'
      : explicitScope === 'preview'
        ? 'preview'
        : isAuth
          ? 'auth'
          : 'anon';
  const cacheKey = buildCacheKey(cleanSlug, cacheMode);

  if (!forceRefresh && explicitScope !== 'preview') {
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
      const scopeQuery = explicitScope ? `?scope=${explicitScope}` : '';
      const res = await fetch(`/api/u/${encodeURIComponent(cleanSlug)}${scopeQuery}`, {
        headers,
        credentials: explicitScope === 'public' ? 'omit' : 'include',
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        lastStoreErrorMeta.set(cleanSlug.toLowerCase(), {
          ts: Date.now(),
          status: res.status,
          code: errJson?.code,
          message: errJson?.message,
        });
        return null;
      }
      lastStoreErrorMeta.delete(cleanSlug.toLowerCase());
      const json = await res.json();
      const storeData = json?.data || json?.store || (json?.slug ? json : null);
      if (storeData && explicitScope !== 'preview') {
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

export async function fetchStorePreviewProfile(
  slug: string,
): Promise<{ ok: boolean; status: number; code?: string; message?: string; data: any | null }> {
  const cleanSlug = (slug || '').trim();
  if (!cleanSlug) return { ok: false, status: 400, message: 'Slug tidak valid.', data: null };
  try {
    const res = await fetch(`/api/u/${encodeURIComponent(cleanSlug)}?scope=preview`, {
      headers: { Accept: 'application/json' },
      credentials: 'include',
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        code: json?.code,
        message: json?.message,
        data: null,
      };
    }
    return {
      ok: true,
      status: res.status,
      data: json?.data || json?.store || (json?.slug ? json : null),
    };
  } catch {
    return { ok: false, status: 0, message: 'Gagal memeriksa otorisasi pratinjau.', data: null };
  }
}
