import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidEmailAddress,
  isValidHttpUrl,
  validateLoginFields,
  validateForgotPasswordEmail,
  validateForgotPasswordReset,
  validateFirstPasswordFields,
  validateProfileNameField,
  validateCreateStoreFields,
  isReservedCatalogSlug,
  deriveAutoStoreSlug,
  validateSupportTicketFields,
  validateStoreSettingsFields,
  safeParseArrayJson,
} from './commonFormValidation.ts';

test('email & http url validators accept valid values and reject invalid ones', () => {
  assert.equal(isValidEmailAddress('owner@catavor.com'), true);
  assert.equal(isValidEmailAddress('owner@'), false);
  assert.equal(isValidEmailAddress('owner@domain'), false);
  assert.equal(isValidEmailAddress('a b@catavor.com'), false);

  assert.equal(isValidHttpUrl('https://catavor.com/toko'), true);
  assert.equal(isValidHttpUrl('http://example.org'), true);
  assert.equal(isValidHttpUrl('ftp://catavor.com'), false);
  assert.equal(isValidHttpUrl('catavor.com'), false);
});

test('validateLoginFields returns Indonesian errors for blank or malformed input', () => {
  const empty = validateLoginFields({ email: '', password: '' });
  assert.equal(empty.valid, false);
  assert.equal(empty.firstErrorKey, 'email');
  assert.match(empty.errors.email || '', /wajib diisi/i);
  assert.match(empty.errors.password || '', /wajib diisi/i);

  const badEmail = validateLoginFields({ email: 'bukan-email', password: 'secret' });
  assert.equal(badEmail.valid, false);
  assert.equal(badEmail.firstErrorKey, 'email');
  assert.match(badEmail.errors.email || '', /tidak valid/i);

  const ok = validateLoginFields({ email: 'admin@catavor.com', password: 'password123' });
  assert.equal(ok.valid, true);
  assert.equal(ok.firstErrorKey, null);
});

test('validateForgotPasswordEmail & Reset enforce OTP 6 digits and min 10 char password match', () => {
  const emailFail = validateForgotPasswordEmail('wrong');
  assert.equal(emailFail.valid, false);
  assert.match(emailFail.errors.email || '', /tidak valid/i);

  const resetFail = validateForgotPasswordReset({
    otp: '123',
    newPassword: 'short',
    confirmPassword: 'other',
  });
  assert.equal(resetFail.valid, false);
  assert.equal(resetFail.firstErrorKey, 'otp');
  assert.match(resetFail.errors.otp || '', /6 digit/i);
  assert.match(resetFail.errors.new_password || '', /minimal 10/i);
  assert.match(resetFail.errors.confirm_password || '', /tidak cocok/i);

  const resetOk = validateForgotPasswordReset({
    otp: '123456',
    newPassword: 'passwordAman10',
    confirmPassword: 'passwordAman10',
  });
  assert.equal(resetOk.valid, true);
});

test('validateFirstPasswordFields & validateProfileNameField enforce Indonesian rules', () => {
  const fpFail = validateFirstPasswordFields({
    name: '',
    email: 'invalid',
    password: '123',
    confirmPassword: '456',
  });
  assert.equal(fpFail.valid, false);
  assert.equal(fpFail.firstErrorKey, 'name');
  assert.ok(fpFail.errors.email);
  assert.ok(fpFail.errors.password);
  assert.ok(fpFail.errors.confirm_password);

  assert.equal(validateProfileNameField('').valid, false);
  assert.equal(validateProfileNameField('A').valid, false);
  assert.equal(validateProfileNameField('Dzikri').valid, true);
});

test('validateCreateStoreFields & validateSupportTicketFields check required fields cleanly', () => {
  const storeFail = validateCreateStoreFields({ storeName: '  ', storeSlug: '' });
  assert.equal(storeFail.valid, false);
  assert.equal(storeFail.firstErrorKey, 'store_name');
  assert.ok(storeFail.errors.store_slug);

  const shortBoth = validateCreateStoreFields({ storeName: 'AB', storeSlug: 'ab' });
  assert.equal(shortBoth.valid, false);
  assert.equal(shortBoth.firstErrorKey, 'store_name');
  assert.match(shortBoth.errors.store_name || '', /minimal 3 karakter/i);
  assert.match(shortBoth.errors.store_slug || '', /minimal 3 karakter/i);

  const shortNameValidSlug = validateCreateStoreFields({ storeName: 'XY', storeSlug: 'toko-xyz' });
  assert.equal(shortNameValidSlug.valid, false);
  assert.equal(shortNameValidSlug.firstErrorKey, 'store_name');
  assert.equal(shortNameValidSlug.errors.store_slug, undefined);

  const invalidSlugFormat = validateCreateStoreFields({ storeName: 'Studio Foto', storeSlug: '-studio-' });
  assert.equal(invalidSlugFormat.valid, false);
  assert.equal(invalidSlugFormat.firstErrorKey, 'store_slug');

  const reservedSlug = validateCreateStoreFields({ storeName: 'Toko Admin', storeSlug: 'admin' });
  assert.equal(reservedSlug.valid, false);
  assert.equal(reservedSlug.firstErrorKey, 'store_slug');
  assert.match(reservedSlug.errors.store_slug || '', /dicadangkan/i);
  assert.equal(isReservedCatalogSlug('catavor'), true);
  assert.equal(isReservedCatalogSlug('catalogs'), true);
  assert.equal(isReservedCatalogSlug('studio-foto'), false);

  assert.equal(deriveAutoStoreSlug('  Studio Foto & Kopi!  '), 'studio-foto-kopi');
  assert.equal(deriveAutoStoreSlug('AB'), 'ab');

  const validStore = validateCreateStoreFields({ storeName: 'Studio Foto', storeSlug: 'studio-foto' });
  assert.equal(validStore.valid, true);
  assert.equal(validStore.firstErrorKey, null);

  const slugTaken = validateCreateStoreFields({
    storeName: 'Kopi Jaya',
    storeSlug: 'kopi',
    slugUnavailable: true,
    slugMessage: 'Sudah terpakai',
  });
  assert.equal(slugTaken.valid, false);
  assert.equal(slugTaken.firstErrorKey, 'store_slug');
  assert.equal(slugTaken.errors.store_slug, 'Sudah terpakai');

  const ticketFail = validateSupportTicketFields({ subject: '', message: '  ' });
  assert.equal(ticketFail.valid, false);
  assert.equal(ticketFail.firstErrorKey, 'subject');
  assert.ok(ticketFail.errors.message);
});

test('validateStoreSettingsFields routes targetTab cleanly across general, contact, and about', () => {
  const contactErr = validateStoreSettingsFields({
    storeTitle: 'Toko Jaya',
    slug: 'toko-jaya',
    currentSlug: 'toko-jaya',
    storeSlogan: 'Serba ada',
    officialWebsite: 'catavor.com',
    socialLinks: [{ platform: 'Instagram', url: '' }],
    aboutCards: [{ icon: 'shield', title: 'Garansi', content: 'Aman' }],
  });
  assert.equal(contactErr.valid, false);
  assert.equal(contactErr.targetTab, 'contact');
  assert.equal(contactErr.firstErrorKey, 'settings_official_website');
  assert.ok(contactErr.errors.settings_social_url_0);

  const aboutErr = validateStoreSettingsFields({
    storeTitle: 'Toko Jaya',
    slug: 'toko-jaya',
    currentSlug: 'toko-jaya',
    storeSlogan: 'Serba ada',
    socialLinks: [{ platform: 'Instagram', url: 'https://instagram.com/toko' }],
    aboutCards: [{ icon: 'shield', title: '', content: '' }],
  });
  assert.equal(aboutErr.valid, false);
  assert.equal(aboutErr.targetTab, 'about');
  assert.equal(aboutErr.firstErrorKey, 'settings_about_card_title_0');
  assert.ok(aboutErr.errors.settings_about_card_content_0);

  assert.deepEqual(safeParseArrayJson('[{"a":1}]'), [{ a: 1 }]);
  assert.deepEqual(safeParseArrayJson('bad-json'), []);
});
