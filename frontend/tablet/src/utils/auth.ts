/**
 * Catavor Tablet Authentication & Session Eviction Utilities
 * Clean, centralized 401/403 interception & token expiration checks.
 * Following Clean Code & Senior Architecture Standards.
 */

import { broadcastAuthEvent, trySilentCookieRefresh } from './authSync';

/**
 * Checks if a JWT token is expired using pure base64 decoding (5-second safety buffer).
 */
export function isTokenExpired(token: string | null): boolean {
  if (!token) return true;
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
    const storedToken =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem('catavor_token') || localStorage.getItem('token')
        : null;
    let currentToken = storedToken || (getToken ? getToken() : null);

    // 1. Proactive pre-flight token expiration check with silent refresh fallback
    if (currentToken && isTokenExpired(currentToken)) {
      const refreshed = await trySilentCookieRefresh();
      if (refreshed) {
        currentToken = refreshed;
      } else {
        onUnauthorized('Sesi Anda telah berakhir demi keamanan. Silakan login kembali.');
        throw new Error('TOKEN_EXPIRED');
      }
    }

    // 2. Prepare request headers cleanly
    const buildHeaders = (tok: string | null) => {
      const h = new Headers(init?.headers || {});
      if (defaultHeaders) {
        Object.entries(defaultHeaders).forEach(([key, val]) => {
          if (!h.has(key)) {
            h.set(key, val);
          }
        });
      }
      if (tok) {
        h.set('Authorization', `Bearer ${tok}`);
      }
      if (!h.has('Accept')) {
        h.set('Accept', 'application/json');
      }
      return h;
    };

    // 3. Perform network fetch using window.fetch
    let res = await window.fetch(input, {
      ...init,
      credentials: init?.credentials || 'include',
      headers: buildHeaders(currentToken)
    });

    const refreshedToken = res.headers.get('X-Refreshed-Token');
    if (refreshedToken) {
      try {
        localStorage.setItem('catavor_token', refreshedToken);
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: refreshedToken });
      } catch {}
    }

    // 4. Reactive 401 Unauthorized session interception (403 Forbidden is a permission error, NOT session expiration)
    if (res.status === 401) {
      const latestToken =
        typeof localStorage !== 'undefined'
          ? localStorage.getItem('catavor_token') || localStorage.getItem('token')
          : null;
      if (currentToken && latestToken && latestToken !== currentToken && !isTokenExpired(latestToken)) {
        currentToken = latestToken;
        res = await window.fetch(input, {
          ...init,
          credentials: init?.credentials || 'include',
          headers: buildHeaders(latestToken)
        });
        if (res.ok || res.status !== 401) {
          return res;
        }
      }

      const silentToken = await trySilentCookieRefresh();
      if (silentToken && silentToken !== currentToken) {
        res = await window.fetch(input, {
          ...init,
          credentials: init?.credentials || 'include',
          headers: buildHeaders(silentToken)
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
