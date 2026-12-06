import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearOtpResendCooldown,
  getOtpResendCooldownSeconds,
  isVerificationTokenErrorResponse,
  normalizeRegEmail,
  setOtpResendCooldown,
} from './registrationOtp.ts';

test('per-email OTP resend cooldown persists accurately for same email and isolates different emails', () => {
  clearOtpResendCooldown();
  const t0 = 1_700_000_000_000;

  setOtpResendCooldown('  Owner@Catavor.Test ', 60, t0);
  assert.equal(getOtpResendCooldownSeconds('owner@catavor.test', t0), 60);
  assert.equal(getOtpResendCooldownSeconds('OWNER@catavor.test', t0 + 15_200), 45);
  assert.equal(getOtpResendCooldownSeconds('other@catavor.test', t0 + 15_200), 0);

  // Expiry cleans up automatically
  assert.equal(getOtpResendCooldownSeconds('owner@catavor.test', t0 + 60_000), 0);

  // Targeted clear removes only specified email
  setOtpResendCooldown('a@test.com', 60, t0);
  setOtpResendCooldown('b@test.com', 60, t0);
  clearOtpResendCooldown('a@test.com');
  assert.equal(getOtpResendCooldownSeconds('a@test.com', t0), 0);
  assert.equal(getOtpResendCooldownSeconds('b@test.com', t0), 60);
  clearOtpResendCooldown();
});

test('normalizeRegEmail and isVerificationTokenErrorResponse classify OTP expiry cleanly', () => {
  assert.equal(normalizeRegEmail('  Admin@Example.COM '), 'admin@example.com');
  assert.equal(isVerificationTokenErrorResponse(422, 'Token verifikasi email sudah kedaluwarsa.'), true);
  assert.equal(isVerificationTokenErrorResponse(400, 'Verifikasi email wajib diselesaikan.'), true);
  assert.equal(isVerificationTokenErrorResponse(422, 'Slug sudah digunakan.'), false);
  assert.equal(isVerificationTokenErrorResponse(500, 'Token verifikasi gagal.'), false);
});
