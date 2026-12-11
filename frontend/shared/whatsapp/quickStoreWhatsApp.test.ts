import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractReusableStoreWhatsApp,
  formatPhoneInputText,
  formatWhatsAppPreview,
  groupIndonesianNationalDigits,
  normalizeQuickWANumber,
  validateStoreWhatsAppNumber,
} from './quickStoreWhatsApp.ts';

test('validateStoreWhatsAppNumber normalizes Indonesian formats and rejects empty or invalid lengths', () => {
  assert.equal(normalizeQuickWANumber('0812-3456-7890'), '6281234567890');
  assert.equal(normalizeQuickWANumber('81234567890'), '6281234567890');
  assert.equal(normalizeQuickWANumber('+62 812 3456 7890'), '6281234567890');
  assert.equal(normalizeQuickWANumber('60123456789'), '60123456789');

  const empty = validateStoreWhatsAppNumber('   ');
  assert.equal(empty.valid, false);
  assert.match(empty.message || '', /wajib diisi/i);

  const tooShort = validateStoreWhatsAppNumber('08123');
  assert.equal(tooShort.valid, false);
  assert.match(tooShort.message || '', /belum valid/i);

  const valid = validateStoreWhatsAppNumber('0812-3456-7890');
  assert.equal(valid.valid, true);
  assert.equal(valid.normalized, '6281234567890');
  assert.equal(formatWhatsAppPreview(valid.normalized), '+62 812 3456 7890');
});

test('formatPhoneInputText adds clean spaces for typing and prefixed reuse', () => {
  assert.equal(groupIndonesianNationalDigits('897968766577'), '897 9687 6657 7');
  assert.equal(formatPhoneInputText('897968766577', { strip62Prefix: true }), '897 9687 6657 7');
  assert.equal(formatPhoneInputText('0897968766577', { strip62Prefix: true }), '0897 9687 6657 7');
  assert.equal(formatPhoneInputText('62897968766577', { strip62Prefix: true }), '897 9687 6657 7');
  assert.equal(formatPhoneInputText('+6281234567890', { strip62Prefix: true }), '812 3456 7890');
  assert.equal(formatPhoneInputText('081234567890'), '0812 3456 7890');
  assert.equal(formatPhoneInputText('62811220227'), '62 811 2202 27');
  assert.equal(formatPhoneInputText('+6281234567890'), '+62 812 3456 7890');
});

test('extractReusableStoreWhatsApp prefers active store and supports JSON array or plain string', () => {
  const fromJson = extractReusableStoreWhatsApp(
    [
      { slug: 'toko-a', store_title: 'Toko A', whatsapp_number: '628111111111' },
      {
        slug: 'toko-b',
        store_title: 'Toko B',
        whatsapp_number: JSON.stringify([{ id: 'wa_main', label: 'Utama', number: '081234567890', is_default: true, use_for_storefront: true }]),
      },
    ],
    'toko-b',
  );
  assert.ok(fromJson);
  assert.equal(fromJson?.cleanDigits, '6281234567890');
  assert.equal(fromJson?.displayText, '+62 812 3456 7890');
  assert.equal(fromJson?.sourceTitle, 'Toko B');

  const fromFallback = extractReusableStoreWhatsApp([], null, '08199887766');
  assert.ok(fromFallback);
  assert.equal(fromFallback?.cleanDigits, '628199887766');
});
