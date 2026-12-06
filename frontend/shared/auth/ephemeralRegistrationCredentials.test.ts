import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OAUTH_BROADCAST_STORAGE_KEY,
  OAUTH_STATE_STORAGE_KEY,
  REGISTER_FORM_STORAGE_KEY,
  clearEphemeralRegistrationCredentials,
  clearStorelessGoogleLocalSession,
  createEmptyRegistrationForm,
  hasGoogleRegistrationState,
  hasNonEmptyRegistrationDraft,
  persistSafeRegistrationDraft,
  purgeOAuthBroadcastStorage,
  readSafeRegistrationDraft,
  resolveMatchingLocalGoogleId,
  stripGoogleRegistrationFields,
  validateStrictOAuthState,
} from './ephemeralRegistrationCredentials.ts';
import { clearClientAuthStorage } from './authSessionCleanup.ts';

class MemoryStorage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  getItem(k: string): string | null {
    return this.map.has(k) ? this.map.get(k)! : null;
  }
  setItem(k: string, v: string): void {
    this.map.set(k, String(v));
  }
  removeItem(k: string): void {
    this.map.delete(k);
  }
  clear(): void {
    this.map.clear();
  }
}

test('validateStrictOAuthState fails CLOSED when no OAuth flow was initiated (AUDIT-HIGH-01)', () => {
  const ss = new MemoryStorage();
  assert.equal(validateStrictOAuthState(null, ss), false);
  assert.equal(validateStrictOAuthState('', ss), false);
  assert.equal(validateStrictOAuthState('attacker_forged_state', ss), false);
});

test('validateStrictOAuthState rejects mismatch and consumes single-use valid nonce', () => {
  const ss = new MemoryStorage();
  ss.setItem(OAUTH_STATE_STORAGE_KEY, 'nonce-abc-123');
  assert.equal(validateStrictOAuthState('wrong-nonce', ss), false);
  assert.equal(ss.getItem(OAUTH_STATE_STORAGE_KEY), null, 'state nonce must be consumed even on mismatch');

  ss.setItem(OAUTH_STATE_STORAGE_KEY, 'nonce-xyz-999');
  assert.equal(validateStrictOAuthState('nonce-xyz-999', ss), true);
  assert.equal(validateStrictOAuthState('nonce-xyz-999', ss), false, 'replay of same state must fail');
});

test('persistSafeRegistrationDraft never stores password or google_registration_token in sessionStorage', () => {
  clearEphemeralRegistrationCredentials();
  const ss = new MemoryStorage();
  const now = 1_700_000_000_000;

  persistSafeRegistrationDraft(
    {
      name: 'Budi',
      email: 'budi@example.com',
      password: 'SuperSecretPassword!2026',
      google_registration_token: 'grt_secret_hmac_token',
      store_name: 'Toko Budi',
      store_slug: 'toko-budi',
    },
    ss,
    now
  );

  const rawStored = ss.getItem(REGISTER_FORM_STORAGE_KEY) || '';
  assert.equal(rawStored.includes('SuperSecretPassword!2026'), false);
  assert.equal(rawStored.includes('grt_secret_hmac_token'), false);
  assert.equal(rawStored.includes('"password"'), false);
  assert.equal(rawStored.includes('"google_registration_token"'), false);

  // Hydrating in-SPA within TTL returns both draft and in-memory credentials
  const hydrated = readSafeRegistrationDraft(ss, now + 60_000);
  assert.equal(hydrated?.email, 'budi@example.com');
  assert.equal(hydrated?.store_slug, 'toko-budi');
  assert.equal(hydrated?.password, 'SuperSecretPassword!2026');
  assert.equal(hydrated?.google_registration_token, 'grt_secret_hmac_token');

  // After TTL expires, in-memory credentials are cleared while non-sensitive draft stays
  const expired = readSafeRegistrationDraft(ss, now + 16 * 60 * 1000);
  assert.equal(expired?.password, '');
  assert.equal(expired?.google_registration_token, '');
  assert.equal(expired?.store_slug, 'toko-budi');
});

test('readSafeRegistrationDraft scrubs legacy plaintext secrets stored by older builds', () => {
  clearEphemeralRegistrationCredentials();
  const ss = new MemoryStorage();
  ss.setItem(
    REGISTER_FORM_STORAGE_KEY,
    JSON.stringify({
      name: 'Legacy',
      email: 'legacy@example.com',
      password: 'OldLeakedPassword',
      google_registration_token: 'old_grt',
      store_slug: 'toko-legacy',
    })
  );

  const draft = readSafeRegistrationDraft(ss);
  assert.equal(draft?.password, '');
  assert.equal(draft?.google_registration_token, '');
  const scrubbed = ss.getItem(REGISTER_FORM_STORAGE_KEY) || '';
  assert.equal(scrubbed.includes('OldLeakedPassword'), false);
  assert.equal(scrubbed.includes('old_grt'), false);
});

test('purgeOAuthBroadcastStorage and clearClientAuthStorage purge OAuth, SWR cache, and support drafts', () => {
  const ls = new MemoryStorage();
  const ss = new MemoryStorage();
  ls.setItem(OAUTH_BROADCAST_STORAGE_KEY, '{"hash":"#access_token=ya29.secret"}');
  ls.setItem('catavor_swr_/api/products', '{"items":[1,2]}');
  ls.setItem('catavor_logo_b64_toko', 'data:image/png;base64,AAA');
  ls.setItem('catavor_support_tickets', '[{"id":1}]');
  ls.setItem('catavor_user', '{"id":5}');
  ls.setItem('unrelated_theme_pref', 'navy');
  ss.setItem(OAUTH_STATE_STORAGE_KEY, 'state-123');
  ss.setItem(REGISTER_FORM_STORAGE_KEY, '{"email":"a@b.com"}');

  let clearCacheEventFired = false;
  const prevWin = (globalThis as any).window;
  const prevLS = (globalThis as any).localStorage;
  const prevSS = (globalThis as any).sessionStorage;
  try {
    (globalThis as any).localStorage = ls;
    (globalThis as any).sessionStorage = ss;
    (globalThis as any).window = {
      localStorage: ls,
      sessionStorage: ss,
      dispatchEvent: (ev: Event) => {
        if (ev.type === 'catavor:clear-api-cache') clearCacheEventFired = true;
        return true;
      },
    };

    clearClientAuthStorage(5);
  } finally {
    (globalThis as any).window = prevWin;
    (globalThis as any).localStorage = prevLS;
    (globalThis as any).sessionStorage = prevSS;
  }

  assert.equal(ls.getItem(OAUTH_BROADCAST_STORAGE_KEY), null);
  assert.equal(ls.getItem('catavor_swr_/api/products'), null);
  assert.equal(ls.getItem('catavor_logo_b64_toko'), null);
  assert.equal(ls.getItem('catavor_support_tickets'), null);
  assert.equal(ls.getItem('catavor_user'), null);
  assert.equal(ls.getItem('unrelated_theme_pref'), 'navy');
  assert.equal(ss.getItem(OAUTH_STATE_STORAGE_KEY), null);
  assert.equal(ss.getItem(REGISTER_FORM_STORAGE_KEY), null);
  assert.equal(clearCacheEventFired, true);

  ls.setItem(OAUTH_BROADCAST_STORAGE_KEY, 'temp');
  purgeOAuthBroadcastStorage(ls as unknown as Storage);
  assert.equal(ls.getItem(OAUTH_BROADCAST_STORAGE_KEY), null);
});

test('hasGoogleRegistrationState, stripGoogleRegistrationFields, and createEmptyRegistrationForm reset Google SSO cleanly', () => {
  clearEphemeralRegistrationCredentials();
  const ss = new MemoryStorage();

  const empty = createEmptyRegistrationForm();
  assert.equal(hasNonEmptyRegistrationDraft(empty), false);
  assert.equal(hasGoogleRegistrationState(empty, ss), false);

  const ssoForm = {
    ...empty,
    name: 'Google User',
    email: 'sso.user@gmail.com',
    google_id: 'gid-999',
    google_registration_token: 'grt_secret_123',
    avatar: 'https://lh3.googleusercontent.com/a/avatar',
  };
  persistSafeRegistrationDraft(ssoForm, ss);
  assert.equal(hasNonEmptyRegistrationDraft(ssoForm), true);
  assert.equal(hasGoogleRegistrationState(ssoForm, ss), true);
  // Even if React state is empty, persisted draft or in-memory GRT is detected
  assert.equal(hasGoogleRegistrationState(empty, ss), true);

  const stripped = stripGoogleRegistrationFields({ ...ssoForm, email: 'manual.other@mail.com' });
  assert.equal(stripped.google_id, '');
  assert.equal(stripped.google_registration_token, '');
  assert.equal(stripped.avatar, '');
  assert.equal(stripped.email, 'manual.other@mail.com');

  clearEphemeralRegistrationCredentials();
  ss.removeItem(REGISTER_FORM_STORAGE_KEY);
  assert.equal(hasGoogleRegistrationState(stripped, ss), false);
});

test('resolveMatchingLocalGoogleId never leaks previous Google SSO user into different manual email', () => {
  const ls = new MemoryStorage();
  ls.setItem(
    'catavor_user',
    JSON.stringify({ id: 9, email: 'sso.user@gmail.com', google_id: 'gid-sso-1', store_slug: '' })
  );

  // Different manual email -> MUST return empty string
  assert.equal(
    resolveMatchingLocalGoogleId({ email: 'other.manual@mail.com', password: '' }, ls),
    ''
  );
  // Same email with manual password -> MUST return empty string
  assert.equal(
    resolveMatchingLocalGoogleId({ email: 'sso.user@gmail.com', password: 'ManualPassword!99' }, ls),
    ''
  );
  // Same email, no password, storeless user -> allowed fallback
  assert.equal(
    resolveMatchingLocalGoogleId({ email: 'SSO.USER@gmail.com', password: '' }, ls),
    'gid-sso-1'
  );
});

test('clearStorelessGoogleLocalSession clears only incomplete storeless Google user and protects active merchants & staff', () => {
  const ls = new MemoryStorage();
  const ss = new MemoryStorage();

  // Case 1: Storeless Google user -> cleared
  ls.setItem('catavor_user', JSON.stringify({ id: 10, email: 'sso@gmail.com', google_id: 'gid-1', store_slug: '' }));
  ls.setItem('catavor_session_active', '1');
  assert.equal(clearStorelessGoogleLocalSession(ls, ss), true);
  assert.equal(ls.getItem('catavor_user'), null);
  assert.equal(ls.getItem('catavor_session_active'), null);

  // Case 2: Merchant who already owns a store -> NEVER cleared
  ls.setItem('catavor_user', JSON.stringify({ id: 11, email: 'owner@gmail.com', google_id: 'gid-2', store_slug: 'toko-jaya' }));
  ls.setItem('catavor_session_active', '1');
  assert.equal(clearStorelessGoogleLocalSession(ls, ss), false);
  assert.notEqual(ls.getItem('catavor_user'), null);
  assert.equal(ls.getItem('catavor_session_active'), '1');

  // Case 3: Platform staff -> NEVER cleared
  ls.setItem('catavor_user', JSON.stringify({ id: 12, email: 'admin@catavor.com', google_id: 'gid-3', platform_role: 'super_admin', store_slug: '' }));
  ls.setItem('catavor_session_active', '1');
  assert.equal(clearStorelessGoogleLocalSession(ls, ss), false);
  assert.notEqual(ls.getItem('catavor_user'), null);
});
