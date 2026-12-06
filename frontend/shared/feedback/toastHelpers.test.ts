import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compactToastMessage,
  detectIsLightTheme,
  getDefaultToastMaxChars,
  getToastPalette,
  getToastStatusLabel,
} from './toastHelpers.ts';

test('compactToastMessage condenses verbose merchant admin notifications without mid-phrase chop', () => {
  assert.equal(
    compactToastMessage('Link katalog berhasil disalin ke clipboard!', 48),
    'Tautan katalog disalin',
  );
  assert.equal(
    compactToastMessage('Tagihan INV-SUB-20261204-001 telah dibatalkan atau ditutup. Anda dapat membuat tagihan baru kapan saja di menu Langganan.', 48),
    'Tagihan INV-SUB-20261204-001 dibatalkan',
  );
  assert.equal(
    compactToastMessage('Tagihan INV-SUB-20261204-002 masih menunggu penyelesaian pembayaran. Paket akan otomatis aktif segera setelah pembayaran terkonfirmasi.', 48),
    'Tagihan INV-SUB-20261204-002 menunggu pembayaran',
  );
  assert.equal(
    compactToastMessage('Tema "emerald" berhasil diterapkan & disimpan!', 48),
    'Tema emerald disimpan',
  );
  assert.equal(
    compactToastMessage('Toko Anda sedang dibekukan sementara sehubungan dengan peninjauan kepatuhan platform. Penambahan produk baru dinonaktifkan.', 48),
    'Tambah item nonaktif: toko dibekukan',
  );
  assert.equal(
    compactToastMessage('Semua notifikasi ditandai telah dibaca', 56),
    'Semua notifikasi dibaca',
  );
});

test('compactToastMessage truncates long dynamic backend errors at word boundaries without orphan prepositions', () => {
  const backendError =
    'Pembayaran gagal diproses karena respons server gateway tidak sesuai format yang diharapkan pada sesi ini';
  const compacted = compactToastMessage(backendError, 48);
  assert.ok(compacted.length <= 48, `Expected <= 48 chars, got ${compacted.length}: "${compacted}"`);
  assert.ok(compacted.endsWith('...'));
  assert.equal(/\s(ke|di|pada|untuk|yang|atau|dan)\.\.\.$/.test(compacted), false);
});

test('form-factor budgets scale cleanly across mobile, tablet, and desktop', () => {
  assert.ok(getDefaultToastMaxChars('mobile') < getDefaultToastMaxChars('tablet'));
  assert.ok(getDefaultToastMaxChars('tablet') < getDefaultToastMaxChars('desktop'));
});

test('theme palette adapts contrast tokens for light vs dark themes and status label avoids repetition', () => {
  assert.equal(detectIsLightTheme('admin-light'), true);
  assert.equal(detectIsLightTheme('admin-dark'), false);
  assert.equal(detectIsLightTheme('cream'), true);
  assert.equal(detectIsLightTheme('navy'), true);
  assert.equal(detectIsLightTheme('emerald'), false);
  assert.equal(detectIsLightTheme('dark'), false);

  const lightSuccess = getToastPalette('success', true);
  const darkSuccess = getToastPalette('success', false);
  assert.ok(lightSuccess.bgTint.includes('--bg-card'));
  assert.notEqual(lightSuccess.labelColor, darkSuccess.labelColor);

  assert.equal(getToastStatusLabel('error', 'Gagal unggah berkas'), 'Kendala');
  assert.equal(getToastStatusLabel('error', 'Sesi habis, login ulang'), 'Gagal');
  assert.equal(getToastStatusLabel('success', 'Pengaturan disimpan'), 'Berhasil');
  assert.equal(getToastStatusLabel('info', 'Tagihan INV-1 menunggu pembayaran'), 'Informasi');
});
