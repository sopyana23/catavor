import {
  CLEAR_API_CACHE_EVENT,
  OAUTH_BROADCAST_STORAGE_KEY,
  OAUTH_STATE_STORAGE_KEY,
  REGISTER_FORM_STORAGE_KEY,
  clearEphemeralRegistrationCredentials,
} from './ephemeralRegistrationCredentials.ts';

/**
 * Clears all client-side authentication, tenant store, notification,
 * cached SWR payloads, OAuth relay tokens, and support ticket keys from
 * localStorage, sessionStorage, and ephemeral memory upon logout,
 * 401 expiration, or account deletion.
 */
const EXACT_LOCAL_AUTH_KEYS = [
  'catavor_session_active',
  'catavor_session_epoch',
  'catavor_token',
  'token',
  'catavor_user',
  'catavor_stores',
  'catavor_password_changed',
  'catavor_settings',
  'catavor_active_slug',
  'catavor_support_tickets',
  OAUTH_BROADCAST_STORAGE_KEY,
] as const;

const LOCAL_AUTH_PREFIXES = [
  'catavor_store_',
  'catavor_active_slug_',
  'catavor_active_desktop_notification_',
  'catavor_active_notification_',
  'catavor_merchant_active_ticket_',
  'catavor_swr_',
  'catavor_logo_b64_',
] as const;

const EXACT_SESSION_AUTH_KEYS = [
  'catavor_active_slug_selected',
  OAUTH_STATE_STORAGE_KEY,
  REGISTER_FORM_STORAGE_KEY,
] as const;

const SESSION_AUTH_PREFIXES = [
  'catavor_store_suspended_',
  'catavor_active_desktop_notification_',
  'catavor_active_notification_',
  'catavor_merchant_active_ticket_',
] as const;

function purgeStorageByKeys(
  storage: Storage,
  exactKeys: readonly string[],
  prefixes: readonly string[],
  extraKeys: string[] = []
): void {
  for (const key of exactKeys) {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore storage quota or sandbox errors
    }
  }
  for (const key of extraKeys) {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore storage quota or sandbox errors
    }
  }
  const keysToRemove: string[] = [];
  try {
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && prefixes.some((prefix) => k.startsWith(prefix))) {
        keysToRemove.push(k);
      }
    }
  } catch {
    // Ignore storage enumeration failure
  }
  for (const k of keysToRemove) {
    try {
      storage.removeItem(k);
    } catch {
      // Ignore removal error
    }
  }
}

export function clearClientAuthStorage(userId?: string | number | null): void {
  clearEphemeralRegistrationCredentials();
  if (typeof window === 'undefined') return;
  const userSlugKey = userId !== undefined && userId !== null ? [`catavor_active_slug_${userId}`] : [];
  try {
    if (typeof localStorage !== 'undefined') {
      purgeStorageByKeys(localStorage, EXACT_LOCAL_AUTH_KEYS, LOCAL_AUTH_PREFIXES, userSlugKey);
    }
  } catch {
    // Ignore unavailable localStorage
  }
  try {
    if (typeof sessionStorage !== 'undefined') {
      purgeStorageByKeys(sessionStorage, EXACT_SESSION_AUTH_KEYS, SESSION_AUTH_PREFIXES);
    }
  } catch {
    // Ignore unavailable sessionStorage
  }
  try {
    window.dispatchEvent(new CustomEvent(CLEAR_API_CACHE_EVENT));
  } catch {
    // Ignore CustomEvent error in restricted runtimes
  }
}
