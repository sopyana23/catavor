/**
 * Centralized Industrial-Grade API Client for Catavor (Desktop & Mobile)
 * Features:
 * 1. Automatic header injection (Authorization Bearer, X-Store-Slug, X-Request-ID, Content-Type)
 * 2. In-flight request deduplication to eliminate redundant network hits
 * 3. SWR (Stale-While-Revalidate) caching layer with configurable TTL
 * 4. Centralized 401/403 session interception
 * 5. Safe AbortController integration
 */

import { broadcastAuthEvent, trySilentCookieRefresh } from './authSync';
import {
  COOKIE_SESSION_MARKER,
  formatUnauthorizedSessionMessage,
  getClientSessionEpoch,
  getClientSessionMarker,
  hasClientSessionMarker,
  markClientSessionActive,
} from '../../../shared/auth/cookieSession';
import { observeServerBuildHeader } from '../../../shared/auth/buildVersionSync';
import { CLEAR_API_CACHE_EVENT } from '../../../shared/auth/ephemeralRegistrationCredentials';

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  code?: string;
  [key: string]: any;
}

export interface ApiRequestOptions extends RequestInit {
  slug?: string | null;
  skipAuth?: boolean;
  timeoutMs?: number;
}

export interface SwrOptions<T = any> {
  ttlMs?: number; // Time-to-live before cache is considered stale (default 5 min)
  maxAgeMs?: number; // Maximum age before cache is discarded completely (default 24 hours)
  forceFresh?: boolean;
  onFresh?: (data: T) => void;
  slug?: string | null;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  data?: any;

  constructor(message: string, status: number, code?: string, data?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

// In-Memory Cache Store for 0ms SWR Data Retrieval
interface CacheEntry<T> {
  data: T;
  timestamp: number;
  etag?: string;
}

const memoryCache = new Map<string, CacheEntry<any>>();
const inFlightRequests = new Map<string, Promise<any>>();

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener(CLEAR_API_CACHE_EVENT, () => {
    memoryCache.clear();
    inFlightRequests.clear();
  });
}

// Preserve unwrapped fetch so internal apiClient & silent recovery do not self-trigger the global interceptor
const nativeFetch: typeof fetch =
  typeof window !== 'undefined' && typeof window.fetch === 'function'
    ? window.fetch.bind(window)
    : fetch;

// Global Unauthorized Event Dispatcher (debounced per session epoch to avoid eviction storms)
type UnauthorizedListener = (message?: string) => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();
let lastUnauthorizedNotifyAt = 0;
let lastUnauthorizedNotifyEpoch = -1;
const UNAUTHORIZED_DEBOUNCE_MS = 1500;

export function onApiUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

export function notifyUnauthorized(message?: string) {
  const currentEpoch = getClientSessionEpoch();
  const now = Date.now();
  if (currentEpoch === lastUnauthorizedNotifyEpoch && now - lastUnauthorizedNotifyAt < UNAUTHORIZED_DEBOUNCE_MS) {
    return;
  }
  lastUnauthorizedNotifyAt = now;
  lastUnauthorizedNotifyEpoch = currentEpoch;
  unauthorizedListeners.forEach(listener => {
    try {
      listener(message || 'Sesi Anda telah berakhir. Silakan login kembali.');
    } catch (e) {
      console.error('Error in unauthorized listener:', e);
    }
  });
}

// Global Store Banned Switch Event Dispatcher
export interface StoreBannedPayload {
  message?: string;
  bannedSlug?: string;
}
type StoreBannedListener = (payload: StoreBannedPayload) => void;
const storeBannedListeners = new Set<StoreBannedListener>();

export function onApiStoreBanned(listener: StoreBannedListener): () => void {
  storeBannedListeners.add(listener);
  return () => {
    storeBannedListeners.delete(listener);
  };
}

export function notifyStoreBanned(payload: StoreBannedPayload) {
  storeBannedListeners.forEach(listener => {
    try {
      listener(payload);
    } catch (e) {
      console.error('Error in store banned listener:', e);
    }
  });
}

// Helper to get active session marker (HttpOnly cookie carries real JWT)
export function getStoredToken(): string | null {
  return getClientSessionMarker();
}

// Helper to get active store slug safely
export function getActiveStoreSlug(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const path = window.location.pathname.toLowerCase();
    const parts = path.split('/').filter(Boolean);
    const reserved = ['api', 'sanctum', 'desktop', 'tablet', 'mobile', 'assets', 'login', 'forgot-password', 'reset-password', 'register', 'checkout', 'admin', 'platform', 'system', 'ops', 'dashboard', 'terms', 'privacy', 'acceptable-use', 'acceptable_use', 'syarat-ketentuan', 'kebijakan-privasi', 'ketentuan-penggunaan', 'policies', 'kebijakan', 'legal', 'prohibited', 'barang-terlarang', 'subscription', 'ketentuan-langganan', 'transactions', 'pedoman-transaksi', 'moderation', 'standar-moderasi', 'catalogs', 'select-catalog', 'stores'];
    if (parts.length > 0 && !reserved.includes(parts[0])) {
      return parts[0];
    }

    const rawUser = localStorage.getItem('catavor_user');
    if (rawUser) {
      try {
        const user = JSON.parse(rawUser);
        if (user?.id) {
          const scoped = localStorage.getItem(`catavor_active_slug_${user.id}`);
          if (scoped) return scoped;
        }
      } catch {}
    }

    const fromStorage = localStorage.getItem('catavor_active_slug');
    if (fromStorage) return fromStorage;
  } catch {}
  return null;
}

export const API_BASE = '/api';

/**
 * Core unified request runner
 */
export async function request<T = any>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const {
    slug = getActiveStoreSlug(),
    skipAuth = false,
    timeoutMs = 15000,
    headers: customHeaders = {},
    ...customOptions
  } = options;

  const url = endpoint.startsWith('http') || endpoint.startsWith('/api') 
    ? endpoint 
    : `${API_BASE}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const epochAtStart = getClientSessionEpoch();

  const headers: Record<string, string> = {
    'Accept': 'application/json',
    ...(slug ? { 'X-Store-Slug': slug } : {}),
    ...(customHeaders as Record<string, string>)
  };

  // Only attach Content-Type if there is a body and it's not FormData
  if (customOptions.body && !(customOptions.body instanceof FormData)) {
    if (!headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
  }

  // Setup Timeout Controller
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const methodUpper = String(customOptions.method || 'GET').toUpperCase();
  const isPublicStorefrontGet = methodUpper === 'GET' && (url.includes('/api/u/') || url.includes('/api/products'));

  try {
    const res = await nativeFetch(url, {
      ...customOptions,
      cache: customOptions.cache || (isPublicStorefrontGet ? 'no-cache' : undefined),
      credentials: customOptions.credentials || 'include',
      headers,
      signal: customOptions.signal || controller.signal
    });

    clearTimeout(timeoutId);

    observeServerBuildHeader(res.headers.get('X-App-Build'));

    const refreshedToken = res.headers.get('X-Refreshed-Token');
    if (refreshedToken) {
      markClientSessionActive();
      broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: COOKIE_SESSION_MARKER });
    }

    let activeRes = res;

    // Global 401 Unauthorized Interception
    if (activeRes.status === 401) {
      let errData: any = {};
      try { errData = await activeRes.clone().json(); } catch {}
      const errCode = String(errData?.code || '');

      if (isAuthOrStepUpEndpoint(url) || NON_SESSION_EVICTING_401_CODES.has(errCode)) {
        throw new ApiError(errData?.message || 'Autentikasi gagal.', 401, errCode || 'UNAUTHORIZED', errData);
      }

      if (!skipAuth && !hasExplicitBearerHeader(url, { headers })) {
        const verified = getClientSessionEpoch() !== epochAtStart
          ? COOKIE_SESSION_MARKER
          : await trySilentCookieRefresh();
        if (verified) {
          const retryController = new AbortController();
          const retryTimeoutId = setTimeout(() => retryController.abort(), timeoutMs);
          try {
            activeRes = await nativeFetch(url, {
              ...customOptions,
              credentials: customOptions.credentials || 'include',
              headers,
              signal: customOptions.signal || retryController.signal
            });
          } finally {
            clearTimeout(retryTimeoutId);
          }
          observeServerBuildHeader(activeRes.headers.get('X-App-Build'));
          if (activeRes.headers.get('X-Refreshed-Token')) {
            markClientSessionActive();
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: COOKIE_SESSION_MARKER });
          }
        }
      }

      if (activeRes.status === 401) {
        let finalData: any = errData;
        if (activeRes !== res) {
          try { finalData = await activeRes.json(); } catch {}
        }
        const finalCode = String(finalData?.code || '');
        if (getClientSessionEpoch() !== epochAtStart) {
          throw new ApiError('Sesi akun telah diperbarui.', 401, 'STALE_SESSION', finalData);
        }
        if (!NON_SESSION_EVICTING_401_CODES.has(finalCode)) {
          notifyUnauthorized(finalData?.message);
        }
        throw new ApiError(finalData?.message || 'Sesi login tidak valid.', 401, finalCode || 'UNAUTHORIZED', finalData);
      }
    }

    // Global 403 Forbidden Interception
    if (activeRes.status === 403) {
      let data: any = {};
      try { data = await activeRes.json(); } catch {}
      if (data?.code === 'STORE_BANNED_SWITCH_REQUIRED' || data?.code === 'STORE_BANNED') {
        notifyStoreBanned({
          message: data?.message,
          bannedSlug: data?.banned_slug || slug || getActiveStoreSlug() || undefined
        });
      }
      if (data?.code === 'STORE_SUSPENDED') {
        try {
          const currentSlug = slug || getActiveStoreSlug();
          if (currentSlug) {
            sessionStorage.setItem(`catavor_store_suspended_${currentSlug.toLowerCase()}`, '1');
            const cached = localStorage.getItem(`catavor_store_${currentSlug.toLowerCase()}`);
            if (cached) {
              const parsed = JSON.parse(cached);
              parsed.is_suspended = true;
              parsed.dormancy_status = 'suspended';
              localStorage.setItem(`catavor_store_${currentSlug.toLowerCase()}`, JSON.stringify(parsed));
            }
          }
        } catch {}
      }
      throw new ApiError(data?.message || 'Akses ditolak.', 403, data?.code || 'FORBIDDEN', data);
    }

    const contentType = activeRes.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await activeRes.json();
      if (!activeRes.ok && data.success === false) {
        throw new ApiError(data.message || `Request gagal dengan status ${activeRes.status}`, activeRes.status, data.code, data);
      }
      return data;
    }

    if (!activeRes.ok) {
      throw new ApiError(`Request gagal dengan status ${activeRes.status}`, activeRes.status);
    }

    return (await activeRes.text()) as unknown as T;
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw new ApiError('Permintaan timeout. Silakan periksa koneksi internet Anda.', 408, 'TIMEOUT');
    }
    if (err instanceof ApiError) {
      throw err;
    }
    throw new ApiError(err.message || 'Koneksi terputus. Pastikan server backend aktif.', 0, 'NETWORK_ERROR');
  }
}

/**
 * Deduplicated Request Wrapper:
 * If an identical GET request is currently in-flight, return the existing Promise.
 */
export function deduplicatedGet<T = any>(endpoint: string, options?: ApiRequestOptions): Promise<T> {
  const cacheKey = `GET:${endpoint}:${options?.slug || ''}:${options?.skipAuth ? 'noauth' : 'auth'}`;
  
  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey)!;
  }

  const promise = request<T>(endpoint, { method: 'GET', ...options })
    .finally(() => {
      inFlightRequests.delete(cacheKey);
    });

  inFlightRequests.set(cacheKey, promise);
  return promise;
}

const MEMORY_CACHE_MAX_SIZE = 50;
const LOCAL_STORAGE_SWR_MAX_COUNT = 25;

function pruneLocalStorageSwrCache(targetCount: number = 15): void {
  if (typeof window === 'undefined') return;
  try {
    const swrKeys: { key: string; timestamp: number }[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('catavor_swr_')) {
        try {
          const item = JSON.parse(localStorage.getItem(k) || '{}');
          swrKeys.push({ key: k, timestamp: item?.timestamp || 0 });
        } catch {
          swrKeys.push({ key: k, timestamp: 0 });
        }
      }
    }
    swrKeys.sort((a, b) => a.timestamp - b.timestamp);
    const toRemove = swrKeys.length - targetCount;
    for (let i = 0; i < Math.max(0, toRemove); i++) {
      localStorage.removeItem(swrKeys[i].key);
    }
  } catch {}
}

export function safeSetLocalStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (key.startsWith('catavor_swr_')) {
      let count = 0;
      for (let i = 0; i < localStorage.length; i++) {
        if (localStorage.key(i)?.startsWith('catavor_swr_')) count++;
      }
      if (count >= LOCAL_STORAGE_SWR_MAX_COUNT) {
        pruneLocalStorageSwrCache(LOCAL_STORAGE_SWR_MAX_COUNT - 10);
      }
    }
    localStorage.setItem(key, value);
  } catch (err: any) {
    if (err?.name === 'QuotaExceededError' || err?.code === 22 || err?.number === -2147024882) {
      console.warn('[apiClient] LocalStorage quota reached. Purging all catavor_swr_* caches to liberate space.');
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('catavor_swr_')) keysToRemove.push(k);
        }
        keysToRemove.forEach(k => localStorage.removeItem(k));
        localStorage.setItem(key, value);
      } catch {}
    }
  }
}

/**
 * SWR (Stale-While-Revalidate) Cache Engine:
 * Returns cached data immediately if available, then triggers background fetch to update cache.
 */
export async function swrGet<T = any>(
  endpoint: string,
  options: SwrOptions<T> = {}
): Promise<{ data: T; isStale: boolean }> {
  const {
    ttlMs = 3 * 60 * 1000, // 3 minutes default freshness
    maxAgeMs = 24 * 60 * 60 * 1000, // 24 hours max cache retention
    forceFresh = false,
    onFresh,
    slug = getActiveStoreSlug()
  } = options;

  const cacheKey = `SWR:${endpoint}:${slug || ''}`;
  const now = Date.now();

  // 1. Check in-memory cache first (0ms)
  let cached = memoryCache.get(cacheKey);

  // 2. Check localStorage fallback if not in RAM
  if (!cached && typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(`catavor_swr_${cacheKey}`);
      if (stored) {
        cached = JSON.parse(stored);
        if (cached) {
          if (memoryCache.size >= MEMORY_CACHE_MAX_SIZE) {
            const oldestKey = memoryCache.keys().next().value;
            if (oldestKey) memoryCache.delete(oldestKey);
          }
          memoryCache.set(cacheKey, cached);
        }
      }
    } catch {}
  }

  const hasCachedData = cached && (now - cached.timestamp < maxAgeMs);
  const isStale = !cached || (now - cached.timestamp > ttlMs);

  // Background fetch worker
  const fetchFresh = async () => {
    try {
      const freshData = await deduplicatedGet<T>(endpoint, { slug });
      
      const newEntry: CacheEntry<T> = {
        data: freshData,
        timestamp: Date.now()
      };

      if (memoryCache.size >= MEMORY_CACHE_MAX_SIZE) {
        const oldestKey = memoryCache.keys().next().value;
        if (oldestKey) memoryCache.delete(oldestKey);
      }
      memoryCache.set(cacheKey, newEntry);
      safeSetLocalStorage(`catavor_swr_${cacheKey}`, JSON.stringify(newEntry));

      if (onFresh) {
        onFresh(freshData);
      }
      return freshData;
    } catch (err: any) {
      // If resource is explicitly 404 Not Found (e.g., store was banned or purged),
      // NEVER return stale cached data! Invalidate cache immediately so banned stores do not linger.
      if (err?.status === 404 || err?.statusCode === 404) {
        memoryCache.delete(cacheKey);
        try {
          localStorage.removeItem(`catavor_swr_${cacheKey}`);
          if (slug) {
            localStorage.removeItem(`catavor_store_${slug.toLowerCase()}`);
          }
        } catch {}
        throw err;
      }

      // If fresh fetch fails but we had stale data, don't throw to caller
      if (hasCachedData) {
        console.warn(`[SWR] Background refresh failed for ${endpoint}, using cached data.`);
        return cached!.data;
      }
      throw err;
    }
  };

  // If forceFresh or no cache exists, await fresh data directly
  if (forceFresh || !hasCachedData) {
    const data = await fetchFresh();
    return { data, isStale: false };
  }

  // If we have cached data but it's stale, trigger background refresh
  if (isStale) {
    // Non-blocking background revalidation
    fetchFresh().catch(() => {});
  }

  return { data: cached!.data, isStale };
}

/**
 * Cache Invalidation Helper:
 * Invalidate specific endpoint or pattern when mutations (Create, Update, Delete) occur.
 */
export function invalidateCache(pattern?: string) {
  if (!pattern) {
    memoryCache.clear();
    try {
      Object.keys(localStorage).forEach(key => {
        if (key.startsWith('catavor_swr_')) {
          localStorage.removeItem(key);
        }
      });
    } catch {}
    return;
  }

  memoryCache.forEach((_, key) => {
    if (key.includes(pattern)) {
      memoryCache.delete(key);
    }
  });

  try {
    Object.keys(localStorage).forEach(key => {
      if (key.startsWith('catavor_swr_') && key.includes(pattern)) {
        localStorage.removeItem(key);
      }
    });
  } catch {}
}

export const apiClient = {
  get: <T = any>(endpoint: string, options?: ApiRequestOptions) => 
    request<T>(endpoint, { method: 'GET', ...options }),
  
  post: async <T = any>(endpoint: string, body?: any, options?: ApiRequestOptions) => {
    const res = await request<T>(endpoint, { 
      method: 'POST', 
      body: body instanceof FormData ? body : (body !== undefined ? JSON.stringify(body) : undefined), 
      ...options 
    });
    if (endpoint.includes('/products') || endpoint.includes('/stores') || endpoint.includes('/categories') || endpoint.includes('/u/')) {
      invalidateCache('/products');
      invalidateCache('/u/');
    }
    return res;
  },

  put: async <T = any>(endpoint: string, body?: any, options?: ApiRequestOptions) => {
    const res = await request<T>(endpoint, { 
      method: 'PUT', 
      body: body instanceof FormData ? body : (body !== undefined ? JSON.stringify(body) : undefined), 
      ...options 
    });
    if (endpoint.includes('/products') || endpoint.includes('/stores') || endpoint.includes('/categories') || endpoint.includes('/u/')) {
      invalidateCache('/products');
      invalidateCache('/u/');
    }
    return res;
  },

  delete: async <T = any>(endpoint: string, options?: ApiRequestOptions) => {
    const res = await request<T>(endpoint, { method: 'DELETE', ...options });
    if (endpoint.includes('/products') || endpoint.includes('/stores') || endpoint.includes('/categories') || endpoint.includes('/u/')) {
      invalidateCache('/products');
      invalidateCache('/u/');
    }
    return res;
  },

  dedupe: deduplicatedGet,
  swr: swrGet,
  invalidate: invalidateCache,
  onUnauthorized: onApiUnauthorized,
  onStoreBanned: onApiStoreBanned
};

/**
 * Global Network Interceptor on window.fetch
 * Ensures all raw fetch calls across Desktop that receive 401 Unauthorized
 * automatically trigger session eviction to the login screen.
 */
const NON_SESSION_EVICTING_401_CODES = new Set([
  'REAUTH_REQUIRED',
  'MFA_CODE_INVALID',
  'MFA_CODE_REUSED',
  'MFA_SETUP_EXPIRED',
  'MFA_SETUP_TOKEN_INVALID',
  'MFA_SETUP_TOKEN_USED',
  'MFA_CHALLENGE_EXPIRED',
  'MFA_CHALLENGE_INVALID',
  'MFA_CHALLENGE_REDEEMED',
  'GOOGLE_VERIFICATION_REQUIRED',
  'GOOGLE_IDENTITY_MISMATCH',
  'GOOGLE_EMAIL_MISMATCH',
]);

function isAuthOrStepUpEndpoint(urlStr: string): boolean {
  return (
    urlStr.includes('/api/login') ||
    urlStr.includes('/api/auth/login') ||
    urlStr.includes('/api/register') ||
    urlStr.includes('/api/auth/register') ||
    urlStr.includes('/api/auth/google') ||
    urlStr.includes('/api/auth/reauth/google') ||
    urlStr.includes('/api/auth/refresh') ||
    urlStr.includes('/api/auth/verify') ||
    urlStr.includes('/api/auth/me') ||
    urlStr.includes('/api/auth/mfa/') ||
    urlStr.includes('/api/auth/verify-registration-otp') ||
    urlStr.includes('/api/verify-register-otp') ||
    urlStr.includes('/api/auth/forgot-password') ||
    urlStr.includes('/api/forgot-password') ||
    urlStr.includes('/api/reset-password') ||
    urlStr.includes('/api/logout') ||
    urlStr.includes('/api/auth/logout')
  );
}

function isSameOriginUrl(urlStr: string): boolean {
  if (!urlStr) return false;
  if (urlStr.startsWith('/')) return true;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return urlStr.startsWith(window.location.origin);
  }
  return false;
}

function isSameOriginApiUrl(urlStr: string): boolean {
  if (!urlStr) return false;
  if (urlStr.startsWith('/api/')) return true;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return urlStr.startsWith(`${window.location.origin}/api/`);
  }
  return false;
}

function hasExplicitBearerHeader(input: RequestInfo | URL, init?: RequestInit): boolean {
  try {
    const initAuth = init?.headers ? new Headers(init.headers).get('Authorization') : null;
    if (initAuth && /^bearer\s+/i.test(initAuth.trim())) {
      return true;
    }
    if (typeof Request !== 'undefined' && input instanceof Request) {
      const reqAuth = input.headers.get('Authorization');
      if (reqAuth && /^bearer\s+/i.test(reqAuth.trim())) {
        return true;
      }
    }
  } catch {}
  return false;
}

function isReplayableRequest(input: RequestInfo | URL, init?: RequestInit): boolean {
  try {
    if (typeof ReadableStream !== 'undefined' && init?.body instanceof ReadableStream) {
      return false;
    }
    if (typeof Request !== 'undefined' && input instanceof Request && input.bodyUsed) {
      return false;
    }
  } catch {}
  return true;
}

let isFetchInterceptorInstalled = false;
export function setupGlobalAuthInterceptor() {
  if (isFetchInterceptorInstalled || typeof window === 'undefined') return;
  isFetchInterceptorInstalled = true;

  window.fetch = async function (input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const epochAtRequest = getClientSessionEpoch();
    const urlStr = typeof input === 'string'
      ? input
      : input instanceof URL
      ? input.toString()
      : (input as Request)?.url || '';
    const res = await nativeFetch(input as any, init);

    if (isSameOriginUrl(urlStr)) {
      observeServerBuildHeader(res.headers.get('X-App-Build'));
    }

    if (res.headers.get('X-Refreshed-Token')) {
      markClientSessionActive();
      broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: COOKIE_SESSION_MARKER });
    }

    if (res.status === 401) {
      if (
        isSameOriginApiUrl(urlStr) &&
        !isAuthOrStepUpEndpoint(urlStr) &&
        !hasExplicitBearerHeader(input, init) &&
        hasClientSessionMarker()
      ) {
        let data: any = {};
        try {
          data = await res.clone().json();
        } catch {}

        if (NON_SESSION_EVICTING_401_CODES.has(String(data?.code || ''))) {
          return res;
        }

        const verified = getClientSessionEpoch() !== epochAtRequest
          ? COOKIE_SESSION_MARKER
          : await trySilentCookieRefresh();
        if (verified) {
          if (isReplayableRequest(input, init)) {
            const retryRes = await nativeFetch(input as any, init);
            observeServerBuildHeader(retryRes.headers.get('X-App-Build'));
            if (retryRes.headers.get('X-Refreshed-Token')) {
              markClientSessionActive();
              broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: COOKIE_SESSION_MARKER });
            }
            if (retryRes.status !== 401) {
              return retryRes;
            }
            let retryData: any = {};
            try {
              retryData = await retryRes.clone().json();
            } catch {}
            if (getClientSessionEpoch() !== epochAtRequest || (await trySilentCookieRefresh())) {
              return retryRes;
            }
            if (!NON_SESSION_EVICTING_401_CODES.has(String(retryData?.code || ''))) {
              const msg = formatUnauthorizedSessionMessage(retryData?.message, retryData?.code);
              notifyUnauthorized(msg);
            }
            return retryRes;
          }
          return res;
        }

        if (getClientSessionEpoch() !== epochAtRequest) {
          return res;
        }

        const msg = formatUnauthorizedSessionMessage(data?.message, data?.code);
        notifyUnauthorized(msg);
      }
    }

    if (res.status === 403 && isSameOriginApiUrl(urlStr)) {
      try {
        const data = await res.clone().json();
        if (data?.code === 'STORE_BANNED' || data?.code === 'STORE_BANNED_SWITCH_REQUIRED') {
          notifyStoreBanned({
            message: data?.message,
            bannedSlug: data?.banned_slug || getActiveStoreSlug() || undefined
          });
        }
      } catch {}
    }

    return res;
  };
}

if (typeof window !== 'undefined') {
  setupGlobalAuthInterceptor();
}

export default apiClient;

