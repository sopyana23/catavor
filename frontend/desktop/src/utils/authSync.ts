/**
 * Cross-Tab Authentication & Session Synchronization Utility
 * Implements Industry-Standard session sync across multiple tabs/windows
 * using BroadcastChannel and window StorageEvent with loopback & cascade prevention.
 */

import { isPlatformAdmin } from './rbac';
import {
  COOKIE_SESSION_MARKER,
  CLIENT_SESSION_FLAG_KEY,
  bumpClientSessionEpoch,
  getClientSessionEpoch,
  hasClientSessionMarker,
  markClientSessionActive,
  isEphemeralJwtToken,
} from '../../../shared/auth/cookieSession';
import {
  getCurrentBundleBuild,
  installPreloadErrorGuard,
  isCurrentTabBuildStale,
  observePeerTabBuild,
  observeServerBuildHeader,
} from '../../../shared/auth/buildVersionSync';
import { clearEphemeralRegistrationCredentials } from '../../../shared/auth/ephemeralRegistrationCredentials';
import { hasPendingCatalogChooserNotice } from '../../../shared/store/catalogLifecycleSync';

if (typeof window !== 'undefined') {
  installPreloadErrorGuard();
}

export interface AuthSyncEvent {
  type: 'LOGIN_SUCCESS' | 'LOGOUT' | 'STORE_CHANGED';
  userId?: number | string;
  token?: string;
  slug?: string;
  senderTabId?: string;
  eventId?: string;
  explicit?: boolean;
  bundle?: string;
  buildAsset?: string;
}

type AuthSyncCallback = (event: AuthSyncEvent) => void;

// Unique ID for the current browsing session / tab instance to prevent loopback & self-echo
export const TAB_ID = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
  ? crypto.randomUUID()
  : 'tab_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now();

let channel: BroadcastChannel | null = null;
const listeners = new Set<AuthSyncCallback>();

// Cross-tab deduplication & debounce state
let lastRemoteLogoutTime = 0;
let lastRemoteLoginTime = 0;
let lastRemoteLoginUserKey = '';
let passiveLogoutVerifyInFlight: Promise<void> | null = null;
const seenSyncEventIds = new Set<string>();

function generateSyncEventId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${TAB_ID}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function notifyAuthSyncListeners(event: AuthSyncEvent): void {
  listeners.forEach((cb) => {
    try {
      cb(event);
    } catch (err) {
      console.error('[AuthSync] Callback error:', err);
    }
  });
}

function dispatchIncomingSyncEvent(event: AuthSyncEvent): void {
  if (!event || !event.type) return;
  if (event.senderTabId && event.senderTabId === TAB_ID) {
    return;
  }
  if (event.eventId) {
    if (seenSyncEventIds.has(event.eventId)) return;
    seenSyncEventIds.add(event.eventId);
    if (seenSyncEventIds.size > 64) {
      const oldest = seenSyncEventIds.values().next().value;
      if (oldest !== undefined) seenSyncEventIds.delete(oldest);
    }
  }

  if (event.bundle && event.buildAsset) {
    observePeerTabBuild(event.bundle, event.buildAsset);
  }

  const now = Date.now();
  if (event.type === 'LOGOUT') {
    if (event.explicit === true) {
      if (now - lastRemoteLogoutTime < 1500) return;
      lastRemoteLogoutTime = now;
      bumpClientSessionEpoch();
      notifyAuthSyncListeners(event);
      return;
    }

    // Passive/legacy/StorageEvent LOGOUT: verify against server truth before evicting this tab.
    if (now - lastRemoteLogoutTime < 1500) return;
    if (passiveLogoutVerifyInFlight) return;
    passiveLogoutVerifyInFlight = (async () => {
      try {
        const verified = await trySilentCookieRefresh({ forceFresh: true });
        if (verified === COOKIE_SESSION_MARKER) {
          return;
        }
        if (lastVerifyStatus !== 401 && lastVerifyStatus !== 403) {
          return;
        }
        const finishedAt = Date.now();
        if (finishedAt - lastRemoteLogoutTime < 1500) return;
        lastRemoteLogoutTime = finishedAt;
        bumpClientSessionEpoch();
        notifyAuthSyncListeners(event);
      } finally {
        passiveLogoutVerifyInFlight = null;
      }
    })();
    return;
  } else if (event.type === 'LOGIN_SUCCESS') {
    const userKey = event.userId !== undefined ? String(event.userId) : '';
    if (event.senderTabId === 'storage_event' && now - lastRemoteLoginTime < 500) {
      return;
    }
    if (now - lastRemoteLoginTime < 250 && userKey === lastRemoteLoginUserKey) {
      return;
    }
    lastRemoteLoginTime = now;
    lastRemoteLoginUserKey = userKey;
    bumpClientSessionEpoch();
  } else if (event.type === 'STORE_CHANGED') {
    bumpClientSessionEpoch();
  }

  notifyAuthSyncListeners(event);
}

/**
 * Checks if a JWT token is expired using pure base64 decoding (5-second safety buffer).
 */
export function isTokenExpired(token: string | null): boolean {
  if (!token) return true;
  if (token === COOKIE_SESSION_MARKER) return false;
  if (!isEphemeralJwtToken(token)) return true;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(payloadBase64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const parsed = JSON.parse(jsonPayload);
    if (!parsed || typeof parsed.exp !== 'number') return false;
    const currentTime = Math.floor(Date.now() / 1000);
    return parsed.exp < (currentTime + 5);
  } catch {
    return true;
  }
}

/**
 * Checks if current browser environment has an active client session marker (HttpOnly cookie carries JWT).
 */
export function hasValidSessionToken(): boolean {
  return hasClientSessionMarker();
}

/**
 * Clears all temporary registration and checkout session drafts from sessionStorage.
 * Prevents stale draft pollution, mismatched email leakage, and ghost wizard state across sessions.
 */
export function clearRegistrationDrafts(): void {
  clearEphemeralRegistrationCredentials();
  if (typeof sessionStorage === 'undefined') return;
  const registrationKeys = [
    'catavor_register_form',
    'catavor_register_plan',
    'catavor_register_billing',
    'catavor_register_step',
    'catavor_applied_coupon',
    'catavor_payment_method',
    'catavor_aulaa_channel',
    'catavor_portal_tab',
    'catavor_policy_return_tab',
    'catavor_register_step_completed',
    'catavor_reg_verification_token',
    'catavor_reg_verified_email',
    'catavor_reg_verified_at',
  ];
  registrationKeys.forEach((key) => {
    try {
      sessionStorage.removeItem(key);
    } catch {}
  });
}

export const isReservedStoreSlug = (slug?: string | null): boolean => {
  if (!slug) return true;
  const clean = slug.toLowerCase().trim();
  const reserved = [
    'api', 'sanctum', 'desktop', 'mobile', 'tablet', 'assets', 'login', 'forgot-password', 'reset-password', 'register', 'checkout',
    'admin', 'platform', 'system', 'ops', 'dashboard', 'terms', 'privacy',
    'acceptable-use', 'acceptable_use', 'syarat-ketentuan', 'kebijakan-privasi',
    'ketentuan-penggunaan', 'policies', 'kebijakan', 'legal', 'prohibited', 'barang-terlarang',
    'ketentuan-langganan', 'transactions', 'pedoman-transaksi', 'moderation', 'standar-moderasi',
    'explore', 'directory', 'internal', 'staff', 'settings',
    'pengaturan', 'notifications', 'notifikasi', 'articles', 'artikel', 'subscription',
    'langganan', 'help', 'bantuan', 'support', 'catalogs', 'select-catalog', 'stores'
  ];
  return reserved.includes(clean);
};

/**
 * Generates user-scoped storage key for active catalog/store
 */
export function getScopedStoreSlugKey(userId: number | string): string {
  return `catavor_active_slug_${userId}`;
}

/**
 * Retrieves the last active catalog slug remembered specifically for this user
 */
export function getSavedUserSlug(userId: number | string): string | null {
  try {
    return localStorage.getItem(getScopedStoreSlugKey(userId));
  } catch {
    return null;
  }
}

/**
 * Saves active catalog slug scoped by user ID as well as global fallbacks
 */
export function saveUserActiveSlug(userId: number | string, slug: string): void {
  try {
    if (userId) {
      localStorage.setItem(getScopedStoreSlugKey(userId), slug);
    }
    localStorage.setItem('catavor_active_slug', slug);
    sessionStorage.setItem('catavor_active_slug_selected', slug);
  } catch {}
}

function initChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!channel) {
    try {
      channel = new BroadcastChannel('catavor_auth_sync');
      channel.onmessage = (e: MessageEvent<AuthSyncEvent>) => {
        dispatchIncomingSyncEvent(e.data);
      };
    } catch (err) {
      console.warn('[AuthSync] Failed to initialize BroadcastChannel:', err);
    }
  }
  return channel;
}

/**
 * Clears active catalog slug selections (both user-scoped and global) upon logout or reset
 */
export function clearUserActiveSlug(userId?: number | string): void {
  try {
    if (userId) {
      localStorage.removeItem(getScopedStoreSlugKey(userId));
    }
    localStorage.removeItem('catavor_active_slug');
    sessionStorage.removeItem('catavor_active_slug_selected');
    if (typeof localStorage !== 'undefined') {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('catavor_active_slug') || key.startsWith('catavor_store_selected'))) {
          localStorage.removeItem(key);
        }
      }
    }
  } catch {}
}

/**
 * Preserves active ?view= parameter (e.g. view=mobile or view=tablet) during cross-route redirects
 */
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

/**
 * Resolves the destination URL for an authenticated user avoiding the login form.
 */
export function resolveAuthenticatedRedirect(user?: any, preferredSlug?: string | null, preserveViewParam: boolean = true): string {
  let resolvedUser = user;
  if (!resolvedUser && typeof localStorage !== 'undefined') {
    try {
      const savedUser = localStorage.getItem('catavor_user');
      if (savedUser) resolvedUser = JSON.parse(savedUser);
    } catch {}
  }

  let dest = '/catalogs';
  if (isPlatformAdmin(resolvedUser)) {
    dest = '/admin';
  } else if (hasPendingCatalogChooserNotice()) {
    dest = '/catalogs';
  } else {
    // Collect available stores
    let availableStores: any[] = [];
    let storesKnown = false;
    if (Array.isArray(resolvedUser?.stores)) {
      availableStores = resolvedUser.stores;
      storesKnown = true;
    } else if (typeof localStorage !== 'undefined') {
      try {
        const rawStores = localStorage.getItem('catavor_stores');
        if (rawStores !== null) {
          const parsed = JSON.parse(rawStores);
          if (Array.isArray(parsed)) {
            availableStores = parsed;
            storesKnown = true;
          }
        }
      } catch {}
    }

    availableStores = availableStores.filter(s => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);

    let bannedStoresList: any[] = [];
    if (Array.isArray(resolvedUser?.banned_stores)) {
      bannedStoresList = resolvedUser.banned_stores;
    } else if (typeof localStorage !== 'undefined') {
      try {
        const rawBanned = localStorage.getItem('catavor_banned_stores');
        if (rawBanned) {
          const parsedBanned = JSON.parse(rawBanned);
          if (Array.isArray(parsedBanned)) bannedStoresList = parsedBanned;
        }
      } catch {}
    }

    if (
      preferredSlug &&
      !isReservedStoreSlug(preferredSlug) &&
      (!storesKnown || availableStores.some(s => s.slug?.toLowerCase() === preferredSlug.toLowerCase()))
    ) {
      dest = `/${preferredSlug.toLowerCase()}/admin`;
    } else if (availableStores.length === 1 && bannedStoresList.length === 0) {
      // Rule: Account with EXACTLY 1 active catalog profile and 0 banned catalogs automatically enters that single store dashboard
      const singleSlug = availableStores[0].slug;
      if (resolvedUser?.id && singleSlug) {
        saveUserActiveSlug(resolvedUser.id, singleSlug);
      }
      try {
        localStorage.setItem('catavor_active_slug', singleSlug);
        sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
      } catch {}
      dest = `/${singleSlug.toLowerCase()}/admin`;
    } else if (availableStores.length > 1 || (availableStores.length === 1 && bannedStoresList.length > 0)) {
      // Rule: Account with MULTIPLE stores (>1) or active + banned stores shows /catalogs chooser unless a specific store was already chosen
      let activeSlug: string | null = null;
      try {
        activeSlug = sessionStorage.getItem('catavor_active_slug_selected');
      } catch {}

      if (activeSlug && availableStores.some(s => s.slug?.toLowerCase() === activeSlug?.toLowerCase())) {
        dest = `/${activeSlug.toLowerCase()}/admin`;
      } else {
        dest = '/catalogs';
      }
    } else if (storesKnown || bannedStoresList.length > 0) {
      // Known 0 active stores (or banned-only stores) -> send authenticated merchant to /catalogs hub
      dest = '/catalogs';
    } else {
      // Unknown store list fallback
      let fallbackActiveSlug: string | null = null;
      try {
        fallbackActiveSlug = sessionStorage.getItem('catavor_active_slug_selected') || localStorage.getItem('catavor_active_slug');
      } catch {}
      if (fallbackActiveSlug && !isReservedStoreSlug(fallbackActiveSlug)) {
        dest = `/${fallbackActiveSlug.toLowerCase()}/admin`;
      } else if (resolvedUser?.store_slug && !isReservedStoreSlug(resolvedUser.store_slug)) {
        dest = `/${resolvedUser.store_slug.toLowerCase()}/admin`;
      } else if (resolvedUser?.active_store?.slug && !isReservedStoreSlug(resolvedUser.active_store.slug)) {
        dest = `/${resolvedUser.active_store.slug.toLowerCase()}/admin`;
      } else {
        dest = '/catalogs';
      }
    }
  }

  return preserveViewParam ? appendViewParam(dest) : dest;
}

/**
 * Broadcasts auth/store events to all open tabs/windows
 */
export function broadcastAuthEvent(event: AuthSyncEvent): void {
  try {
    // Quarantine stale tabs from broadcasting passive LOGOUT to newer healthy tabs.
    if (event.type === 'LOGOUT' && event.explicit !== true && isCurrentTabBuildStale()) {
      return;
    }
    if (event.type === 'LOGIN_SUCCESS' || event.type === 'LOGOUT') {
      clearRegistrationDrafts();
    }
    const ch = initChannel();
    const buildInfo = getCurrentBundleBuild();
    const payload: AuthSyncEvent = {
      ...event,
      senderTabId: TAB_ID,
      eventId: event.eventId || generateSyncEventId(),
      ...(buildInfo ? { bundle: buildInfo.bundle, buildAsset: buildInfo.asset } : {}),
    };
    ch?.postMessage(payload);

    // Secondary sync: Write to a designated localStorage key to trigger native window 'storage' event across all tabs/windows
    try {
      localStorage.setItem('catavor_auth_sync_ping', JSON.stringify({ ...payload, _ts: Date.now() }));
    } catch {}
  } catch (err) {
    console.warn('[AuthSync] BroadcastChannel postMessage error:', err);
  }
}

/**
 * Subscribes current tab to cross-tab auth state changes
 */
export function subscribeAuthSync(callback: AuthSyncCallback): () => void {
  listeners.add(callback);
  initChannel();

  // Storage event listener as fallback / secondary sync for cross-tab mutations
  const handleStorage = (e: StorageEvent) => {
    if (!e.key) return;

    if (e.key === 'catavor_auth_sync_ping' && e.newValue) {
      try {
        const payload: AuthSyncEvent = JSON.parse(e.newValue);
        dispatchIncomingSyncEvent(payload);
      } catch {}
      return;
    }

    if (e.key === CLIENT_SESSION_FLAG_KEY) {
      if (!e.newValue && e.oldValue) {
        dispatchIncomingSyncEvent({ type: 'LOGOUT', senderTabId: 'storage_event' });
      } else if (e.newValue && e.newValue !== e.oldValue) {
        const rawUser = localStorage.getItem('catavor_user');
        let userId: number | string = '';
        if (rawUser) {
          try {
            const parsed = JSON.parse(rawUser);
            userId = parsed.id || '';
          } catch {}
        }
        dispatchIncomingSyncEvent({ type: 'LOGIN_SUCCESS', userId, token: COOKIE_SESSION_MARKER, senderTabId: 'storage_event' });
      }
    }
  };

  window.addEventListener('storage', handleStorage);

  return () => {
    listeners.delete(callback);
    window.removeEventListener('storage', handleStorage);
  };
}

let silentRefreshInFlight: Promise<string | null> | null = null;
let lastFailedVerifyAt = 0;
let lastFailedVerifyEpoch = -1;
let lastVerifyStatus = 0;
const FAILED_VERIFY_COOLDOWN_MS = 1500;

/**
 * Attempts a single-flight non-destructive session verification from the server-side HttpOnly cookie.
 * Uses GET /api/auth/verify so concurrent tabs never rotate/revoke active JTIs behind in-flight requests.
 */
export async function trySilentCookieRefresh(options?: { forceFresh?: boolean }): Promise<string | null> {
  if (silentRefreshInFlight) {
    return silentRefreshInFlight;
  }
  const currentEpoch = getClientSessionEpoch();
  if (!options?.forceFresh && currentEpoch === lastFailedVerifyEpoch && Date.now() - lastFailedVerifyAt < FAILED_VERIFY_COOLDOWN_MS) {
    return null;
  }
  silentRefreshInFlight = (async () => {
    try {
      const hadSessionBefore = hasClientSessionMarker();
      const res = await fetch('/api/auth/verify', {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Accept': 'application/json'
        }
      });
      observeServerBuildHeader(res.headers.get('X-App-Build'));
      lastVerifyStatus = res.status;
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data?.success !== false && data?.valid !== false) {
          lastFailedVerifyAt = 0;
          lastFailedVerifyEpoch = -1;
          markClientSessionActive();
          try {
            if (data?.user && (!hadSessionBefore || localStorage.getItem('catavor_user') === null)) {
              localStorage.setItem('catavor_user', JSON.stringify(data.user));
            }
            if (Array.isArray(data?.stores) && (!hadSessionBefore || localStorage.getItem('catavor_stores') === null)) {
              localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
            }
            if (Array.isArray(data?.banned_stores)) {
              localStorage.setItem('catavor_banned_stores', JSON.stringify(data.banned_stores));
            }
            if (typeof data?.can_create_store === 'boolean') {
              localStorage.setItem('catavor_can_create_store', data.can_create_store ? 'true' : 'false');
            }
          } catch {}
          if (!hadSessionBefore || Boolean(res.headers.get('X-Refreshed-Token'))) {
            broadcastAuthEvent({
              type: 'LOGIN_SUCCESS',
              token: COOKIE_SESSION_MARKER,
              userId: data.user?.id
            });
          }
          return COOKIE_SESSION_MARKER;
        }
        lastVerifyStatus = 401;
      }
      lastFailedVerifyAt = Date.now();
      lastFailedVerifyEpoch = getClientSessionEpoch();
      return null;
    } catch {
      lastVerifyStatus = 0;
      return null;
    } finally {
      silentRefreshInFlight = null;
    }
  })();
  return silentRefreshInFlight;
}
