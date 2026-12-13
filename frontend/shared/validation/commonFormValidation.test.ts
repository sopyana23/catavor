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
  validateOfficialWebsiteField,
  validateSocialUrlField,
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
  const storeFail = validateCreateStoreFields({ storeName: '  ', storeSlug: '', whatsappNumber: '' });
  assert.equal(storeFail.valid, false);
  assert.equal(storeFail.firstErrorKey, 'store_name');
  assert.ok(storeFail.errors.store_slug);
  assert.ok(storeFail.errors.whatsapp_number);

  const shortBoth = validateCreateStoreFields({ storeName: 'AB', storeSlug: 'ab', whatsappNumber: '081234567890' });
  assert.equal(shortBoth.valid, false);
  assert.equal(shortBoth.firstErrorKey, 'store_name');
  assert.match(shortBoth.errors.store_name || '', /minimal 3 karakter/i);
  assert.match(shortBoth.errors.store_slug || '', /minimal 3 karakter/i);
  assert.equal(shortBoth.errors.whatsapp_number, undefined);

  const shortNameValidSlug = validateCreateStoreFields({ storeName: 'XY', storeSlug: 'toko-xyz', whatsappNumber: '081234567890' });
  assert.equal(shortNameValidSlug.valid, false);
  assert.equal(shortNameValidSlug.firstErrorKey, 'store_name');
  assert.equal(shortNameValidSlug.errors.store_slug, undefined);

  const invalidSlugFormat = validateCreateStoreFields({ storeName: 'Studio Foto', storeSlug: '-studio-', whatsappNumber: '081234567890' });
  assert.equal(invalidSlugFormat.valid, false);
  assert.equal(invalidSlugFormat.firstErrorKey, 'store_slug');

  const reservedSlug = validateCreateStoreFields({ storeName: 'Toko Admin', storeSlug: 'admin', whatsappNumber: '081234567890' });
  assert.equal(reservedSlug.valid, false);
  assert.equal(reservedSlug.firstErrorKey, 'store_slug');
  assert.match(reservedSlug.errors.store_slug || '', /dicadangkan/i);
  assert.equal(isReservedCatalogSlug('catavor'), true);
  assert.equal(isReservedCatalogSlug('catalogs'), true);
  assert.equal(isReservedCatalogSlug('studio-foto'), false);

  const missingWA = validateCreateStoreFields({ storeName: 'Studio Foto', storeSlug: 'studio-foto', whatsappNumber: '' });
  assert.equal(missingWA.valid, false);
  assert.equal(missingWA.firstErrorKey, 'whatsapp_number');
  assert.match(missingWA.errors.whatsapp_number || '', /wajib diisi/i);

  const shortWA = validateCreateStoreFields({ storeName: 'Studio Foto', storeSlug: 'studio-foto', whatsappNumber: '08123' });
  assert.equal(shortWA.valid, false);
  assert.equal(shortWA.firstErrorKey, 'whatsapp_number');
  assert.match(shortWA.errors.whatsapp_number || '', /belum valid/i);

  assert.equal(deriveAutoStoreSlug('  Studio Foto & Kopi!  '), 'studio-foto-kopi');
  assert.equal(deriveAutoStoreSlug('AB'), 'ab');

  const validStore = validateCreateStoreFields({ storeName: 'Studio Foto', storeSlug: 'studio-foto', whatsappNumber: '0812-3456-7890' });
  assert.equal(validStore.valid, true);
  assert.equal(validStore.firstErrorKey, null);

  const slugTaken = validateCreateStoreFields({
    storeName: 'Kopi Jaya',
    storeSlug: 'kopi',
    whatsappNumber: '081234567890',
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
  assert.match(contactErr.errors.settings_official_website || '', /http:\/\//i);
  assert.ok(contactErr.errors.settings_social_url_0);

  const malformedSchemeUrl = validateStoreSettingsFields({
    storeTitle: 'Toko Jaya',
    slug: 'toko-jaya',
    currentSlug: 'toko-jaya',
    storeSlogan: 'Serba ada',
    officialWebsite: 'https://bukan-domain',
    socialLinks: [{ platform: 'Instagram', url: 'https://tanpa-tld' }],
    aboutCards: [],
  });
  assert.equal(malformedSchemeUrl.valid, false);
  assert.equal(malformedSchemeUrl.targetTab, 'contact');
  assert.match(malformedSchemeUrl.errors.settings_official_website || '', /domain lengkap/i);
  assert.match(malformedSchemeUrl.errors.settings_social_url_0 || '', /domain lengkap/i);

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

test('validateOfficialWebsiteField and validateSocialUrlField give specific inline URL feedback on blur', () => {
  assert.equal(validateOfficialWebsiteField(''), null);
  assert.equal(validateOfficialWebsiteField('https://catavor.com'), null);
  assert.match(validateOfficialWebsiteField('bukan-url') || '', /http:\/\/ atau https:\/\//i);
  assert.match(validateOfficialWebsiteField('https://bukan-url') || '', /domain lengkap/i);
  assert.match(validateOfficialWebsiteField('ftp://catavor.com') || '', /http:\/\/ atau https:\/\//i);

  assert.equal(validateSocialUrlField('https://instagram.com/catavor'), null);
  assert.match(validateSocialUrlField('') || '', /wajib diisi/i);
  assert.match(validateSocialUrlField('instagram.com/catavor') || '', /http:\/\/ atau https:\/\//i);
});
