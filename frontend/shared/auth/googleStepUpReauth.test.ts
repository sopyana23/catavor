import test from 'node:test';
import assert from 'node:assert/strict';
import { requestGoogleStepUpReauth } from './googleStepUpReauth.ts';

test('requestGoogleStepUpReauth posts Google token to normalized /auth/reauth/google endpoint', async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = [];
  const res = await requestGoogleStepUpReauth({
    apiBase: 'https://catavor.com/api///',
    expectedEmail: 'owner@example.com',
    googleClientId: 'test-client-id',
    requestGoogleAccessToken: async (clientId, hintEmail) => {
      assert.equal(clientId, 'test-client-id');
      assert.equal(hintEmail, 'owner@example.com');
      return 'ya29.mock-access-token';
    },
    fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init });
      return new Response(
        JSON.stringify({
          success: true,
          google_reauth_token: 'reauth-token-123',
          expires_in_seconds: 300,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch,
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://catavor.com/api/auth/reauth/google');
  assert.equal(calls[0].init?.method, 'POST');
  assert.equal(calls[0].init?.credentials, 'include');
  assert.equal(calls[0].init?.body, JSON.stringify({ token: 'ya29.mock-access-token' }));
  assert.deepEqual(res, {
    googleReauthToken: 'reauth-token-123',
    expiresInSeconds: 300,
  });
});

test('requestGoogleStepUpReauth surfaces GOOGLE_EMAIL_MISMATCH backend error message', async () => {
  await assert.rejects(
    () =>
      requestGoogleStepUpReauth({
        apiBase: '/api',
        requestGoogleAccessToken: async () => 'ya29.other-account',
        fetchImpl: (async () =>
          new Response(
            JSON.stringify({
              success: false,
              code: 'GOOGLE_EMAIL_MISMATCH',
              message: 'Akun Google yang dipilih tidak cocok dengan akun yang sedang login.',
            }),
            { status: 401, headers: { 'Content-Type': 'application/json' } },
          )) as typeof fetch,
      }),
    /Akun Google yang dipilih tidak cocok dengan akun yang sedang login\./,
  );
});

test('requestGoogleStepUpReauth initializes GSI token client with select_account prompt and hint', async () => {
  let capturedConfig: any = null;
  let capturedRequestArgs: any = null;
  const fakeWin = {
    google: {
      accounts: {
        oauth2: {
          initTokenClient(cfg: any) {
            capturedConfig = cfg;
            return {
              requestAccessToken(reqArgs: any) {
                capturedRequestArgs = reqArgs;
                cfg.callback({ access_token: 'ya29.from-gsi' });
              },
            };
          },
        },
      },
    },
  };

  const res = await requestGoogleStepUpReauth({
    win: fakeWin,
    expectedEmail: 'sso@catavor.com',
    googleClientId: 'gsi-cid',
    fetchImpl: (async (_url, init) => {
      assert.equal(init?.body, JSON.stringify({ token: 'ya29.from-gsi' }));
      return new Response(
        JSON.stringify({
          success: true,
          google_reauth_token: 'reauth-from-gsi',
          expires_in_seconds: 295,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch,
  });

  assert.equal(capturedConfig?.client_id, 'gsi-cid');
  assert.equal(capturedConfig?.prompt, 'select_account');
  assert.equal(capturedConfig?.hint, 'sso@catavor.com');
  assert.equal(capturedRequestArgs?.prompt, 'select_account');
  assert.equal(capturedRequestArgs?.hint, 'sso@catavor.com');
  assert.equal(res.googleReauthToken, 'reauth-from-gsi');
  assert.equal(res.expiresInSeconds, 295);
});

test('requestGoogleStepUpReauth rejects cleanly when Google Identity SDK is unavailable', async () => {
  await assert.rejects(
    () =>
      requestGoogleStepUpReauth({
        win: null,
        fetchImpl: (async () => {
          throw new Error('fetch should not be called');
        }) as typeof fetch,
      }),
    /Layanan Google Sign-In belum siap atau diblokir/,
  );
});
