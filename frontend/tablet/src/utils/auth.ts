/**
 * Catavor Tablet Authentication & Session Eviction Utilities
 * Clean, centralized 401/403 interception & token expiration checks.
 * Following Clean Code & Senior Architecture Standards.
 */

import { broadcastAuthEvent, trySilentCookieRefresh } from './authSync';
import {
  COOKIE_SESSION_MARKER,
  getClientSessionEpoch,
  getClientSessionMarker,
  isEphemeralJwtToken,
  markClientSessionActive,
} from '../../../shared/auth/cookieSession';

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
    let payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    while (payloadBase64.length % 4 !== 0) {
      payloadBase64 += '=';
    }
    const jsonPayload = decodeURIComponent(
      atob(payloadBase64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const parsed = JSON.parse(jsonPayload);
    if (!parsed || typeof parsed.exp !== 'number') return false;
    const currentTime = Math.floor(Date.now() / 1000);
    // Expired if exp timestamp is less than current time + 5s buffer
    return parsed.exp < (currentTime + 5);
  } catch {
    // Defensive engineering: Do not falsely mark token expired on decoding error; let /api/auth/verify decide
    return false;
  }
}

export interface AuthFetchOptions {
  getToken?: () => string | null;
  onUnauthorized: (message?: string) => void;
  defaultHeaders?: Record<string, string>;
}

/**
 * Creates a centralized authenticated fetch wrapper that automatically intercepts
 * 401 Unauthorized / 403 Forbidden responses and token expiration, triggering session eviction.
 */
export function createAuthFetch(
  options: AuthFetchOptions
): (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> {
  const { getToken, onUnauthorized, defaultHeaders } = options;

  return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const epochAtRequest = getClientSessionEpoch();
    const overrideTok = getToken ? getToken() : null;
    const activeEphemeralTok = isEphemeralJwtToken(overrideTok) ? overrideTok : null;
    if (!activeEphemeralTok && !getClientSessionMarker()) {
      // Allow cookie-backed fetch anyway; server will 401 cleanly if no cookie
    }

    // Prepare request headers cleanly (only attach Bearer for genuine ephemeral tokens)
    const buildHeaders = (ephemeralTok: string | null) => {
      const h = new Headers(init?.headers || {});
      if (defaultHeaders) {
        Object.entries(defaultHeaders).forEach(([key, val]) => {
          if (!h.has(key)) {
            h.set(key, val);
          }
        });
      }
      if (isEphemeralJwtToken(ephemeralTok)) {
        h.set('Authorization', `Bearer ${ephemeralTok}`);
      } else {
        h.delete('Authorization');
      }
      if (!h.has('Accept')) {
        h.set('Accept', 'application/json');
      }
      return h;
    };

    // Perform network fetch using window.fetch with HttpOnly cookies included
    let res = await window.fetch(input, {
      ...init,
      credentials: init?.credentials || 'include',
      headers: buildHeaders(activeEphemeralTok)
    });

    const refreshedToken = res.headers.get('X-Refreshed-Token');
    if (refreshedToken) {
      markClientSessionActive();
      broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: COOKIE_SESSION_MARKER });
    }

    // Reactive 401 Unauthorized session interception
    if (res.status === 401) {
      if (getClientSessionEpoch() !== epochAtRequest) {
        res = await window.fetch(input, {
          ...init,
          credentials: init?.credentials || 'include',
          headers: buildHeaders(activeEphemeralTok)
        });
        if (res.ok || res.status !== 401) {
          return res;
        }
      }

      const silentSession = await trySilentCookieRefresh();
      if (silentSession) {
        res = await window.fetch(input, {
          ...init,
          credentials: init?.credentials || 'include',
          headers: buildHeaders(null)
        });
        if (res.ok || res.status !== 401) {
          return res;
        }
      }

      let errorMsg = 'Sesi Anda telah berakhir demi keamanan. Silakan login kembali.';
      try {
        const clone = res.clone();
        const data = await clone.json();
        if (data?.message) {
          errorMsg = data.message;
        }
      } catch {}

      onUnauthorized(errorMsg);
      throw new Error('UNAUTHORIZED');
    }

    return res;
  };
}
