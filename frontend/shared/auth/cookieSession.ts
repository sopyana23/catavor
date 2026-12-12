/**
 * Shared HttpOnly Cookie-Only Session Helper.
 * Never persists raw JWT strings in localStorage/sessionStorage and never emits
 * Authorization: Bearer headers for normal user sessions (cookie carries auth).
 */

export const COOKIE_SESSION_MARKER = 'session_cookie';
export const CLIENT_SESSION_FLAG_KEY = 'catavor_session_active';
export const CLIENT_SESSION_EPOCH_KEY = 'catavor_session_epoch';

let memorySessionEpoch = 0;

export function getClientSessionEpoch(): number {
  return memorySessionEpoch;
}

export function bumpClientSessionEpoch(): number {
  memorySessionEpoch += 1;
  return memorySessionEpoch;
}

export function scrubLegacyStoredTokens(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem('catavor_token');
    localStorage.removeItem('token');
  } catch {
    // Ignore unavailable storage
  }
}

export function markClientSessionActive(): void {
  scrubLegacyStoredTokens();
  bumpClientSessionEpoch();
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(CLIENT_SESSION_FLAG_KEY, '1');
  } catch {
    // Ignore storage quota/access errors
  }
}

export function clearClientSessionMarker(): void {
  scrubLegacyStoredTokens();
  bumpClientSessionEpoch();
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(CLIENT_SESSION_FLAG_KEY);
    localStorage.removeItem(CLIENT_SESSION_EPOCH_KEY);
  } catch {
    // Ignore unavailable storage
  }
}

export function hasClientSessionMarker(): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    if (localStorage.getItem(CLIENT_SESSION_FLAG_KEY) === '1') {
      scrubLegacyStoredTokens();
      return true;
    }
    // Seamless migration for returning browsers that already hold HttpOnly cookie + catavor_user
    if (localStorage.getItem('catavor_user') !== null) {
      scrubLegacyStoredTokens();
      localStorage.setItem(CLIENT_SESSION_FLAG_KEY, '1');
      return true;
    }
    scrubLegacyStoredTokens();
  } catch {
    // Ignore unavailable storage
  }
  return false;
}

export function getClientSessionMarker(): string | null {
  return hasClientSessionMarker() ? COOKIE_SESSION_MARKER : null;
}

/**
 * Returns true ONLY for explicit in-memory ephemeral JWTs (e.g. MFA setup_token / enrollment),
 * never for the non-secret 'session_cookie' marker.
 */
export function isEphemeralJwtToken(value?: string | null): boolean {
  const trimmed = (value || '').trim();
  return Boolean(trimmed && trimmed !== COOKIE_SESSION_MARKER && trimmed.split('.').length === 3);
}

/**
 * Constructs request headers relying on the HttpOnly session cookie.
 * Only attaches Authorization: Bearer when given a genuine ephemeral override JWT.
 */
export function buildCookieSessionHeaders(
  extra?: Record<string, string>,
  explicitOverrideToken?: string | null
): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  if (isEphemeralJwtToken(explicitOverrideToken)) {
    headers.Authorization = `Bearer ${(explicitOverrideToken || '').trim()}`;
  }
  return headers;
}

const PUBLIC_AUTH_OR_ENTRY_PATHS = new Set([
  '/',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/checkout',
]);

export function isPublicAuthOrEntryPathname(pathname?: string | null): boolean {
  const path = String(pathname || '').trim().toLowerCase().replace(/\/+$/, '') || '/';
  if (PUBLIC_AUTH_OR_ENTRY_PATHS.has(path)) {
    return true;
  }
  if (path.startsWith('/register/') || path.startsWith('/checkout/')) {
    return true;
  }
  const parts = path.split('/').filter(Boolean);
  return parts.length === 2 && parts[1] === 'login';
}

export function formatUnauthorizedSessionMessage(
  rawMessage?: string | null,
  code?: string | null,
): string {
  const normCode = String(code || '').trim().toUpperCase();
  const raw = String(rawMessage || '').trim();
  const lower = raw.toLowerCase();
  if (
    !raw ||
    lower === 'unauthenticated' ||
    lower === 'unauthenticated.' ||
    normCode === 'UNAUTHENTICATED' ||
    normCode === 'TOKEN_EXPIRED' ||
    normCode === 'SESSION_REVOKED'
  ) {
    return 'Sesi Anda telah berakhir demi keamanan. Silakan login kembali.';
  }
  return raw;
}
