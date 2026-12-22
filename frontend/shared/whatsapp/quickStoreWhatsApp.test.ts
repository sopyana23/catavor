import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPhoneInputWithCaret,
  extractReusableStoreWhatsApp,
  formatPhoneInputText,
  formatWhatsAppPreview,
  groupIndonesianNationalDigits,
  normalizeQuickWANumber,
  prepareWhatsAppContacts,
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
  assert.equal(formatPhoneInputText('0897968766577', { strip62Prefix: true }), '897 9687 6657 7');
  assert.equal(formatPhoneInputText('62897968766577', { strip62Prefix: true }), '897 9687 6657 7');
  assert.equal(formatPhoneInputText('+6281234567890', { strip62Prefix: true }), '812 3456 7890');
  assert.equal(formatPhoneInputText('081234567890'), '0812 3456 7890');
  assert.equal(formatPhoneInputText('62811220227'), '62 811 2202 27');
  assert.equal(formatPhoneInputText('+6281234567890'), '+62 812 3456 7890');
});

test('fixed +62 fields and stored WhatsApp numbers remove only redundant prefixes', () => {
  for (const raw of ['+62 0812 0062 7800', '62081200627800', '626281200627800', '0062 081200627800', '081200627800']) {
    assert.equal(normalizeQuickWANumber(raw), '6281200627800');
    assert.equal(formatPhoneInputText(raw, { strip62Prefix: true }), '812 0062 7800');
  }
  assert.equal(formatPhoneInputText('0', { strip62Prefix: true }), '');
  assert.equal(normalizeQuickWANumber('62215551234'), '62215551234');
});

test('reject duplicate contacts in one store without merging or changing product routing', () => {
  const first = { id: 'sales', number: '081234567890', use_for_storefront: true };
  const other = { id: 'support', number: '+62 0812 3456 7890' };
  const duplicate = prepareWhatsAppContacts([first, other]);
  assert.equal(duplicate.index, 1);
  assert.match(duplicate.error, /sama dengan kontak 1/);
  assert.deepEqual(JSON.parse(prepareWhatsAppContacts([first]).value), [{ ...first, number: '6281234567890' }]);
  assert.equal(prepareWhatsAppContacts([other]).error, '');
  assert.equal(prepareWhatsAppContacts([]).value, '');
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

test('phone edits format the value and position the caret before committing', () => {
  for (const [raw, start, strip62Prefix, display, caret] of [
    ['081234567890', 12, false, '0812 3456 7890', 14],
    ['+6281234567890', 14, false, '+62 812 3456 7890', 17],
    ['08129 3456 7890', 5, false, '0812 9345 6789 0', 6],
    ['+6281234567890', 6, true, '812 3456 7890', 3],
    ['+62081234567890', 15, true, '812 3456 7890', 13],
    ['', 0, false, '', 0],
  ] as const) {
    const input = {
      value: raw,
      selectionStart: start,
      setSelectionRange(from: number, to: number) {
        assert.equal(from, to);
        this.selectionStart = from;
      },
    } as HTMLInputElement;
    const commits: string[] = [];
    applyPhoneInputWithCaret(input, raw, value => {
      assert.equal(input.value, display);
      assert.equal(input.selectionStart, caret);
      commits.push(value);
    }, { strip62Prefix });
    assert.deepEqual(commits, [display]);
  }
});
