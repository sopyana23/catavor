import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatUnauthorizedSessionMessage,
  isPublicAuthOrEntryPathname,
} from './cookieSession.ts';
import { evaluateDangerZoneConfirmation } from './dangerZoneConfirmation.ts';

test('isPublicAuthOrEntryPathname recognizes login/register/root/store-login paths and excludes admin', () => {
  assert.equal(isPublicAuthOrEntryPathname('/login'), true);
  assert.equal(isPublicAuthOrEntryPathname('/login/'), true);
  assert.equal(isPublicAuthOrEntryPathname('/senjasupply/login'), true);
  assert.equal(isPublicAuthOrEntryPathname('/register/step-2'), true);
  assert.equal(isPublicAuthOrEntryPathname('/checkout'), true);
  assert.equal(isPublicAuthOrEntryPathname('/'), true);
  assert.equal(isPublicAuthOrEntryPathname('/senjasupply/admin'), false);
  assert.equal(isPublicAuthOrEntryPathname('/catalogs'), false);
  assert.equal(isPublicAuthOrEntryPathname('/admin'), false);
});

test('formatUnauthorizedSessionMessage never leaks raw English Unauthenticated message', () => {
  assert.equal(
    formatUnauthorizedSessionMessage('Unauthenticated.', 'UNAUTHENTICATED'),
    'Sesi Anda telah berakhir demi keamanan. Silakan login kembali.',
  );
  assert.equal(
    formatUnauthorizedSessionMessage('Unauthenticated'),
    'Sesi Anda telah berakhir demi keamanan. Silakan login kembali.',
  );
  assert.equal(
    formatUnauthorizedSessionMessage('Sesi akun telah keluar dari tab lain.'),
    'Sesi akun telah keluar dari tab lain.',
  );
});

test('evaluateDangerZoneConfirmation provides case hint for phrase and mismatch hint for slug', () => {
  const empty = evaluateDangerZoneConfirmation('', 'HAPUS AKUN SAYA', 'phrase');
  assert.equal(empty.matched, false);
  assert.equal(empty.showMismatch, false);
  assert.equal(empty.hintText, null);

  const wrongCase = evaluateDangerZoneConfirmation('hapus akun saya', 'HAPUS AKUN SAYA', 'phrase');
  assert.equal(wrongCase.matched, false);
  assert.equal(wrongCase.showMismatch, true);
  assert.equal(wrongCase.borderColor, '#ef4444');
  assert.match(String(wrongCase.hintText), /huruf kapital semua/i);

  const matched = evaluateDangerZoneConfirmation('HAPUS AKUN SAYA', 'HAPUS AKUN SAYA', 'phrase');
  assert.equal(matched.matched, true);
  assert.equal(matched.borderColor, '#10b981');
  assert.equal(matched.hintTone, 'success');

  const wrongSlug = evaluateDangerZoneConfirmation('senjasuply', 'senjasupply', 'slug');
  assert.equal(wrongSlug.matched, false);
  assert.equal(wrongSlug.showMismatch, true);
  assert.match(String(wrongSlug.hintText), /senjasupply/);
});
