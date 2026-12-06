/**
 * Ephemeral in-memory registration credential store & strict OAuth CSRF validator.
 *
 * SECURITY (AUDIT-HIGH-01):
 * - Plaintext `password` and `google_registration_token` MUST NEVER be written to
 *   `sessionStorage` or `localStorage`. Only non-sensitive draft metadata is stored in
 *   `sessionStorage['catavor_register_form']`, while sensitive credentials stay strictly
 *   in module memory for in-SPA transitions (/register -> /checkout) with a 15-minute TTL.
 * - OAuth state validation MUST fail closed when `catavor_oauth_state` is absent or empty.
 */

export const REGISTER_FORM_STORAGE_KEY = 'catavor_register_form';
export const OAUTH_STATE_STORAGE_KEY = 'catavor_oauth_state';
export const OAUTH_BROADCAST_STORAGE_KEY = 'catavor_oauth_broadcast';
export const CLEAR_API_CACHE_EVENT = 'catavor:clear-api-cache';

const EPHEMERAL_CREDENTIAL_TTL_MS = 15 * 60 * 1000;

export interface RegistrationFormDraft {
  name?: string;
  email?: string;
  password?: string;
  store_name?: string;
  store_slug?: string;
  whatsapp_number?: string;
  google_id?: string;
  google_registration_token?: string;
  avatar?: string;
  [key: string]: unknown;
}

interface EphemeralRegistrationSecrets {
  emailKey: string;
  password: string;
  googleRegistrationToken: string;
  expiresAt: number;
}

let inMemorySecrets: EphemeralRegistrationSecrets | null = null;

function normalizeEmailKey(email: unknown): string {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function defaultSessionStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null {
  try {
    if (typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined') {
      return window.sessionStorage;
    }
    if (typeof sessionStorage !== 'undefined') {
      return sessionStorage;
    }
  } catch {
    // Ignore storage unavailable errors
  }
  return null;
}

function defaultLocalStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    // Ignore storage unavailable errors
  }
  return null;
}

export function clearEphemeralRegistrationCredentials(): void {
  inMemorySecrets = null;
}

export function setEphemeralRegistrationCredentials(
  email: string | undefined,
  password: string | undefined,
  googleRegistrationToken: string | undefined,
  nowMs: number = Date.now()
): void {
  const emailKey = normalizeEmailKey(email);
  const nextPassword = typeof password === 'string' ? password : '';
  const nextToken = typeof googleRegistrationToken === 'string' ? googleRegistrationToken : '';

  if (!nextPassword && !nextToken) {
    if (!emailKey || (inMemorySecrets && inMemorySecrets.emailKey === emailKey)) {
      inMemorySecrets = null;
    }
    return;
  }

  inMemorySecrets = {
    emailKey,
    password: nextPassword,
    googleRegistrationToken: nextToken,
    expiresAt: nowMs + EPHEMERAL_CREDENTIAL_TTL_MS,
  };
}

export function getEphemeralRegistrationCredentials(
  email?: string,
  nowMs: number = Date.now()
): { password: string; google_registration_token: string } {
  if (!inMemorySecrets) {
    return { password: '', google_registration_token: '' };
  }
  if (nowMs > inMemorySecrets.expiresAt) {
    inMemorySecrets = null;
    return { password: '', google_registration_token: '' };
  }
  const expectedEmail = normalizeEmailKey(email);
  if (expectedEmail && inMemorySecrets.emailKey && expectedEmail !== inMemorySecrets.emailKey) {
    return { password: '', google_registration_token: '' };
  }
  return {
    password: inMemorySecrets.password,
    google_registration_token: inMemorySecrets.googleRegistrationToken,
  };
}

/**
 * Strips sensitive fields (`password`, `google_registration_token`) before writing to sessionStorage
 * while keeping them strictly in module memory for the active SPA lifecycle.
 */
export function persistSafeRegistrationDraft(
  form: RegistrationFormDraft,
  storage: Pick<Storage, 'setItem'> | null = defaultSessionStorage(),
  nowMs: number = Date.now()
): void {
  if (!form || typeof form !== 'object') return;

  setEphemeralRegistrationCredentials(
    typeof form.email === 'string' ? form.email : '',
    typeof form.password === 'string' ? form.password : '',
    typeof form.google_registration_token === 'string' ? form.google_registration_token : '',
    nowMs
  );

  const safeDraft: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(form)) {
    if (k === 'password' || k === 'google_registration_token') {
      continue;
    }
    safeDraft[k] = v;
  }

  if (!storage) return;
  try {
    storage.setItem(REGISTER_FORM_STORAGE_KEY, JSON.stringify(safeDraft));
  } catch {
    // Ignore storage quota or sandbox errors
  }
}

/**
 * Reads safe registration draft from sessionStorage, immediately scrubbing any legacy persisted
 * `password` or `google_registration_token` keys, and merges unexpired in-memory credentials.
 */
export function readSafeRegistrationDraft(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = defaultSessionStorage(),
  nowMs: number = Date.now()
): RegistrationFormDraft | null {
  if (!storage) return null;
  let raw: string | null = null;
  try {
    raw = storage.getItem(REGISTER_FORM_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as RegistrationFormDraft;
    if (!parsed || typeof parsed !== 'object') return null;

    // Scrub legacy secret fields if found in sessionStorage from older builds
    if ('password' in parsed || 'google_registration_token' in parsed) {
      const cleaned: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (k === 'password' || k === 'google_registration_token') continue;
        cleaned[k] = v;
      }
      try {
        storage.setItem(REGISTER_FORM_STORAGE_KEY, JSON.stringify(cleaned));
      } catch {
        // Ignore storage write errors
      }
    }

    const emailStr = typeof parsed.email === 'string' ? parsed.email : '';
    const mem = getEphemeralRegistrationCredentials(emailStr, nowMs);
    return {
      ...parsed,
      password: mem.password,
      google_registration_token: mem.google_registration_token,
    };
  } catch {
    return null;
  }
}

/**
 * Strictly validates the OAuth CSRF state nonce against `sessionStorage['catavor_oauth_state']`.
 * ALWAYS fails closed when no OAuth flow was initiated (`expectedState` empty) or when states mismatch.
 */
export function validateStrictOAuthState(
  returnedState: string | null | undefined,
  storage: Pick<Storage, 'getItem' | 'removeItem'> | null = defaultSessionStorage()
): boolean {
  if (!storage) return false;
  let expectedState = '';
  try {
    expectedState = storage.getItem(OAUTH_STATE_STORAGE_KEY) || '';
    if (expectedState) {
      storage.removeItem(OAUTH_STATE_STORAGE_KEY);
    }
  } catch {
    return false;
  }
  const normalizedExpected = expectedState.trim();
  const normalizedReturned = typeof returnedState === 'string' ? returnedState.trim() : '';
  if (!normalizedExpected || !normalizedReturned) {
    return false;
  }
  return normalizedReturned === normalizedExpected;
}

/**
 * Removes the transient cross-window OAuth broadcast payload from localStorage immediately.
 */
export function purgeOAuthBroadcastStorage(
  storage: Pick<Storage, 'removeItem'> | null = defaultLocalStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(OAUTH_BROADCAST_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
