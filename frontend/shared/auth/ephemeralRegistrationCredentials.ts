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

export interface CleanRegistrationForm {
  name: string;
  email: string;
  password: string;
  store_name: string;
  store_slug: string;
  whatsapp_number: string;
  google_id: string;
  google_registration_token: string;
  avatar: string;
}

export function createEmptyRegistrationForm(): CleanRegistrationForm {
  return {
    name: '',
    email: '',
    password: '',
    store_name: '',
    store_slug: '',
    whatsapp_number: '',
    google_id: '',
    google_registration_token: '',
    avatar: '',
  };
}

export function hasNonEmptyRegistrationDraft(form?: RegistrationFormDraft | null): boolean {
  if (!form || typeof form !== 'object') return false;
  return Boolean(
    String(form.name || '').trim() ||
    String(form.email || '').trim() ||
    String(form.password || '').trim() ||
    String(form.store_name || '').trim() ||
    String(form.store_slug || '').trim() ||
    String(form.whatsapp_number || '').trim() ||
    String(form.google_id || '').trim() ||
    String(form.google_registration_token || '').trim()
  );
}

export function hasGoogleRegistrationState(
  form?: RegistrationFormDraft | null,
  storage: Pick<Storage, 'getItem'> | null = defaultSessionStorage()
): boolean {
  if (
    form &&
    (Boolean(String(form.google_id || '').trim()) ||
      Boolean(String(form.google_registration_token || '').trim()))
  ) {
    return true;
  }
  if (inMemorySecrets && Boolean(inMemorySecrets.googleRegistrationToken)) {
    return true;
  }
  if (!storage) return false;
  try {
    const raw = storage.getItem(REGISTER_FORM_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as RegistrationFormDraft;
    return Boolean(
      parsed &&
      typeof parsed === 'object' &&
      (String(parsed.google_id || '').trim() || String(parsed.google_registration_token || '').trim())
    );
  } catch {
    return false;
  }
}

export function stripGoogleRegistrationFields<T extends RegistrationFormDraft>(form: T): T {
  return {
    ...form,
    google_id: '',
    google_registration_token: '',
    avatar: '',
  };
}

/**
 * Safely resolves fallback `google_id` from `localStorage['catavor_user']` ONLY when
 * the registration form has no manual password, matches the stored user's email
 * (case-insensitive), and that stored user owns no store.
 */
export function resolveMatchingLocalGoogleId(
  form: RegistrationFormDraft | null | undefined,
  storage: Pick<Storage, 'getItem'> | null = defaultLocalStorage()
): string {
  const direct = typeof form?.google_id === 'string' ? form.google_id.trim() : '';
  if (direct) return direct;
  if (!storage) return '';
  if (typeof form?.password === 'string' && form.password.trim() !== '') return '';
  const targetEmail = normalizeEmailKey(form?.email);
  if (!targetEmail) return '';
  try {
    const raw = storage.getItem('catavor_user');
    if (!raw) return '';
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return '';
    const storedEmail = normalizeEmailKey(parsed.email);
    const storedGid = typeof parsed.google_id === 'string' ? parsed.google_id.trim() : '';
    const storedSlug = typeof parsed.store_slug === 'string' ? parsed.store_slug.trim() : '';
    if (!storedGid || storedSlug || storedEmail !== targetEmail) return '';
    return storedGid;
  } catch {
    return '';
  }
}

/**
 * Clears an incomplete storeless Google onboarding user record from localStorage
 * without ever touching an active merchant (with store) or platform staff session.
 */
export function clearStorelessGoogleLocalSession(
  local: Pick<Storage, 'getItem' | 'removeItem'> | null = defaultLocalStorage(),
  session: Pick<Storage, 'getItem' | 'removeItem'> | null = defaultSessionStorage()
): boolean {
  if (!local) return false;
  try {
    const rawUser = local.getItem('catavor_user');
    if (!rawUser) return false;
    const parsed = JSON.parse(rawUser) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return false;
    const gid = typeof parsed.google_id === 'string' ? parsed.google_id.trim() : '';
    if (!gid) return false;
    const role = String(parsed.platform_role || parsed.role || '').trim().toLowerCase();
    const isStaff =
      role === 'super_admin' ||
      role === 'admin' ||
      role === 'platform_admin' ||
      role === 'moderator' ||
      role === 'support' ||
      role === 'finance';
    if (isStaff) return false;
    const storeSlug = typeof parsed.store_slug === 'string' ? parsed.store_slug.trim() : '';
    if (storeSlug) return false;
    if (Array.isArray(parsed.stores) && parsed.stores.length > 0) return false;
    const rawStores = local.getItem('catavor_stores');
    if (rawStores) {
      try {
        const stores = JSON.parse(rawStores);
        if (Array.isArray(stores) && stores.length > 0) return false;
      } catch {
        // Ignore invalid JSON
      }
    }

    local.removeItem('catavor_user');
    local.removeItem('catavor_session_active');
    local.removeItem('catavor_session_epoch');
    local.removeItem('catavor_token');
    local.removeItem('token');
    if (session) {
      try {
        session.removeItem('catavor_session_active');
        session.removeItem('catavor_token');
      } catch {
        // Ignore storage errors
      }
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Fire-and-forget request to purge the HttpOnly `catavor_google_reg` cookie (and any
 * incomplete storeless Google onboarding cookie) on the backend.
 */
export function clearGoogleRegistrationOnServer(apiBase: string = '/api'): void {
  if (typeof fetch !== 'function') return;
  try {
    const base = apiBase.replace(/\/+$/, '');
    void fetch(`${base}/auth/clear-google-registration`, {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json' },
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Ignore network or sandbox errors
  }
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
