import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveForgotPasswordEntryRoute,
  requestForgotPasswordOtpApi,
  resetForgotPasswordApi,
} from './forgotPassword.ts';

test('resolveForgotPasswordEntryRoute handles /forgot-password and /reset-password cleanly', () => {
  assert.deepEqual(resolveForgotPasswordEntryRoute('/login', ''), {
    isRecoveryRoute: false,
    initialStep: 1,
    prefillEmail: '',
    prefillOtp: '',
  });

  assert.deepEqual(resolveForgotPasswordEntryRoute('/forgot-password/', '?email=owner%40catavor.com'), {
    isRecoveryRoute: true,
    initialStep: 1,
    prefillEmail: 'owner@catavor.com',
    prefillOtp: '',
  });

  // /reset-password without email falls back safely to step 1
  assert.deepEqual(resolveForgotPasswordEntryRoute('/reset-password', ''), {
    isRecoveryRoute: true,
    initialStep: 1,
    prefillEmail: '',
    prefillOtp: '',
  });

  // /reset-password with valid email opens step 2 with OTP prefill sanitized
  assert.deepEqual(resolveForgotPasswordEntryRoute('/reset-password', '?email=a%40b.id&otp=12a345699'), {
    isRecoveryRoute: true,
    initialStep: 2,
    prefillEmail: 'a@b.id',
    prefillOtp: '123456',
  });
});

test('requestForgotPasswordOtpApi posts trimmed email to /auth/forgot-password-request', async () => {
  let calledUrl = '';
  let calledBody = '';
  const mockFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calledUrl = String(url);
    calledBody = String(init?.body || '');
    return new Response(JSON.stringify({ success: true, message: 'Sent' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const res = await requestForgotPasswordOtpApi('/api', '  owner@catavor.com  ', mockFetch);
  assert.equal(calledUrl, '/api/auth/forgot-password-request');
  assert.equal(calledBody, JSON.stringify({ email: 'owner@catavor.com' }));
  assert.deepEqual(res, { ok: true, message: 'Sent' });
});

test('resetForgotPasswordApi handles MFA-gated and normal success responses', async () => {
  const mockFetch = (async () =>
    new Response(
      JSON.stringify({
        success: true,
        authenticated: true,
        mfa_required: false,
        mfa_setup_required: false,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )) as typeof fetch;

  const res = await resetForgotPasswordApi(
    '/api',
    {
      email: ' owner@catavor.com ',
      otp: ' 654321 ',
      newPassword: 'StrongPassword123',
      confirmPassword: 'StrongPassword123',
    },
    mockFetch,
  );
  assert.equal(res.ok, true);
  assert.equal(res.authenticated, true);
  assert.equal(res.mfaRequired, false);
  assert.equal(res.mfaSetupRequired, false);
});
