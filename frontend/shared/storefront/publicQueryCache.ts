/**
 * Shared Public Storefront Query Cache (Desktop, Tablet, Mobile)
 *
 * Industry-standard client caching layer for public storefront endpoints:
 * - Bounded LRU memory store (prevents unbounded growth during long sessions)
 * - True freshUntil / staleUntil SWR window (ZERO duplicate network requests on fresh hits)
 * - In-flight request deduplication (concurrent callers share one network request)
 * - Conditional ETag (`If-None-Match` -> `304 Not Modified`) zero-body revalidation
 * - Cooperative AbortSignal support for filter/search race-condition safety
 * - Instant invalidation on store/product mutation events
 */

export interface PublicQueryOptions<T> {
  /** Freshness duration in ms during which ZERO network requests are fired. Default: 30_000 (30s). */
  freshMs?: number;
  /** Maximum stale duration in ms during which cached data is returned immediately while revalidating in background. Default: 180_000 (3m). */
  staleMs?: number;
  /** Store slug owner for targeted cache invalidation. */
  storeSlug?: string;
  /** Optional AbortSignal to cancel waiting for a slow request (e.g. rapid filter switches). */
  signal?: AbortSignal;
  /** Bypass fresh cache and revalidate immediately (still sends If-None-Match if an ETag is cached). */
  forceFresh?: boolean;
  /** Extra HTTP request headers. */
  headers?: Record<string, string>;
  /** Callback fired when background SWR revalidation fetches newer data (status 200). */
  onRevalidated?: (freshData: T) => void;
  /** Optional custom fetch implementation (useful for tests). */
  fetchImpl?: typeof fetch;
}

export interface PublicQueryResult<T> {
  data: T;
  fromCache: boolean;
  revalidated: boolean;
  notModified: boolean;
  etag?: string;
}

interface CacheEntry {
  data: unknown;
  etag?: string;
  freshUntil: number;
  staleUntil: number;
  storeSlug?: string;
}

interface InFlightEntry {
  promise: Promise<{ data: unknown; etag?: string; notModified: boolean }>;
  controller: AbortController;
  subscribers: number;
}

const MAX_CACHE_ENTRIES = 80;
const DEFAULT_FRESH_MS = 30_000;
const DEFAULT_STALE_MS = 180_000;

const queryCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, InFlightEntry>();

function normalizeSlug(slug?: string | null): string {
  return String(slug || '').trim().toLowerCase();
}

function buildCacheKey(url: string, storeSlug?: string): string {
  const s = normalizeSlug(storeSlug);
  return s ? `${s}|${url}` : url;
}

function touchLru(key: string, entry: CacheEntry): void {
  if (queryCache.has(key)) {
    queryCache.delete(key);
  }
  queryCache.set(key, entry);
  while (queryCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = queryCache.keys().next().value;
    if (oldestKey === undefined) break;
    queryCache.delete(oldestKey);
  }
}

function createAbortError(): Error {
  const err = new Error('The operation was aborted.');
  err.name = 'AbortError';
  return err;
}

function isAbortError(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { name?: string }).name === 'AbortError');
}

function raceWithSignal<T>(
  promise: Promise<T>,
  signal: AbortSignal | undefined,
  onAbort: () => void,
): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    onAbort();
    return Promise.reject(createAbortError());
  }
  return new Promise<T>((resolve, reject) => {
    const handleAbort = () => {
      onAbort();
      reject(createAbortError());
    };
    signal.addEventListener('abort', handleAbort, { once: true });
    promise.then(
      (val) => {
        signal.removeEventListener('abort', handleAbort);
        resolve(val);
      },
      (err) => {
        signal.removeEventListener('abort', handleAbort);
        reject(err);
      },
    );
  });
}

function startNetworkFetch<T>(
  cacheKey: string,
  url: string,
  opts: {
    freshMs: number;
    staleMs: number;
    storeSlug?: string;
    headers?: Record<string, string>;
    existingEntry?: CacheEntry;
    fetchImpl: typeof fetch;
  },
): InFlightEntry {
  const existingInFlight = inFlightRequests.get(cacheKey);
  if (existingInFlight) {
    existingInFlight.subscribers += 1;
    return existingInFlight;
  }

  const controller = new AbortController();
  const reqHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...(opts.headers || {}),
  };
  if (opts.storeSlug && !reqHeaders['X-Store-Slug']) {
    reqHeaders['X-Store-Slug'] = opts.storeSlug;
  }
  if (opts.existingEntry?.etag && !reqHeaders['If-None-Match']) {
    reqHeaders['If-None-Match'] = opts.existingEntry.etag;
  }

  const promise = (async () => {
    const invokeFetch = opts.fetchImpl;
    const res = await invokeFetch(url, {
      headers: reqHeaders,
      signal: controller.signal,
    });

    const now = Date.now();
    const nextEtag = res.headers?.get?.('etag') || opts.existingEntry?.etag || undefined;

    if (res.status === 304 && opts.existingEntry) {
      const refreshed: CacheEntry = {
        data: opts.existingEntry.data,
        etag: nextEtag,
        freshUntil: now + opts.freshMs,
        staleUntil: now + Math.max(opts.freshMs, opts.staleMs),
        storeSlug: normalizeSlug(opts.storeSlug) || opts.existingEntry.storeSlug,
      };
      touchLru(cacheKey, refreshed);
      return { data: refreshed.data as T, etag: nextEtag, notModified: true };
    }

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const text = await res.text();
    const parsed = text ? (JSON.parse(text) as T) : ({} as T);

    if (opts.freshMs > 0 || opts.staleMs > 0) {
      const nextEntry: CacheEntry = {
        data: parsed,
        etag: nextEtag,
        freshUntil: now + opts.freshMs,
        staleUntil: now + Math.max(opts.freshMs, opts.staleMs),
        storeSlug: normalizeSlug(opts.storeSlug) || undefined,
      };
      touchLru(cacheKey, nextEntry);
    }

    return { data: parsed, etag: nextEtag, notModified: false };
  })().finally(() => {
    inFlightRequests.delete(cacheKey);
  });

  const entry: InFlightEntry = {
    promise,
    controller,
    subscribers: 1,
  };
  inFlightRequests.set(cacheKey, entry);
  return entry;
}

export async function publicQueryFetch<T = any>(
  url: string,
  options: PublicQueryOptions<T> = {},
): Promise<PublicQueryResult<T>> {
  const freshMs = options.freshMs ?? DEFAULT_FRESH_MS;
  const staleMs = options.staleMs ?? DEFAULT_STALE_MS;
  const fetchImpl: typeof fetch =
    options.fetchImpl ?? ((input: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(input, init));
  const cacheKey = buildCacheKey(url, options.storeSlug);
  const now = Date.now();
  const cached = queryCache.get(cacheKey);

  // 1. Fresh hit: zero network traffic, bump LRU recency
  if (!options.forceFresh && cached && now < cached.freshUntil) {
    touchLru(cacheKey, cached);
    return {
      data: cached.data as T,
      fromCache: true,
      revalidated: false,
      notModified: false,
      etag: cached.etag,
    };
  }

  // 2. Stale-while-revalidate hit: return cached instantly + fire 1 deduped conditional background fetch
  if (!options.forceFresh && cached && now < cached.staleUntil) {
    touchLru(cacheKey, cached);
    const bgFlight = startNetworkFetch<T>(cacheKey, url, {
      freshMs,
      staleMs,
      storeSlug: options.storeSlug,
      headers: options.headers,
      existingEntry: cached,
      fetchImpl,
    });
    void bgFlight.promise
      .then((res) => {
        if (!res.notModified && options.onRevalidated) {
          options.onRevalidated(res.data as T);
        }
      })
      .catch(() => {});

    return {
      data: cached.data as T,
      fromCache: true,
      revalidated: true,
      notModified: false,
      etag: cached.etag,
    };
  }

  // 3. Miss, expired, or forceFresh: deduped network fetch with conditional ETag & AbortSignal
  const flight = startNetworkFetch<T>(cacheKey, url, {
    freshMs,
    staleMs,
    storeSlug: options.storeSlug,
    headers: options.headers,
    existingEntry: cached,
    fetchImpl,
  });

  const onCallerAbort = () => {
    flight.subscribers = Math.max(0, flight.subscribers - 1);
    if (flight.subscribers === 0) {
      flight.controller.abort();
      inFlightRequests.delete(cacheKey);
    }
  };

  const res = await raceWithSignal(flight.promise, options.signal, onCallerAbort);
  return {
    data: res.data as T,
    fromCache: res.notModified,
    revalidated: !res.notModified,
    notModified: res.notModified,
    etag: res.etag,
  };
}

/**
 * Invalidate all cached public storefront queries for a given store slug,
 * or clear the entire public query cache if slug is omitted.
 */
export function invalidatePublicStoreCache(storeSlug?: string | null): void {
  const normalized = normalizeSlug(storeSlug);
  if (!normalized) {
    queryCache.clear();
    return;
  }
  const prefix = `${normalized}|`;
  for (const [key, entry] of queryCache.entries()) {
    if (key.startsWith(prefix) || entry.storeSlug === normalized || key.includes(`/u/${normalized}`)) {
      queryCache.delete(key);
    }
  }
}

/**
 * Helper to distinguish intentional abort cancellation from real network failures.
 */
export function isPublicQueryAbortError(err: unknown): boolean {
  return isAbortError(err);
}

/** Diagnostic snapshot for unit tests and telemetry. */
export function getPublicQueryCacheSize(): number {
  return queryCache.size;
}

// Automatically purge store cache when merchant edits theme, profile, or inventory in the same browser session.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  const handleStoreMutationEvent = (ev: Event) => {
    const detail = (ev as CustomEvent<{ slug?: string; storeSlug?: string }>)?.detail;
    invalidatePublicStoreCache(detail?.slug || detail?.storeSlug || null);
  };
  window.addEventListener('catavor_store_profile_updated', handleStoreMutationEvent);
  window.addEventListener('catavor_store_data_mutated', handleStoreMutationEvent);
}
