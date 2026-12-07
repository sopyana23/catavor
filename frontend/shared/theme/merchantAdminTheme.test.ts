import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_MERCHANT_ADMIN_THEME_MODE,
  DEFAULT_PUBLIC_STORE_THEME,
  applyPublicStoreTheme,
  isDarkThemeName,
  isLightThemeName,
  isMerchantAdminPathname,
  normalizeMerchantAdminThemeMode,
  normalizePublicStoreTheme,
  resolveMerchantAdminDataTheme,
} from './merchantAdminThemeCore.ts';

test('defaults align with Platform Blue-White light mode', () => {
  assert.equal(DEFAULT_MERCHANT_ADMIN_THEME_MODE, 'light');
  assert.equal(DEFAULT_PUBLIC_STORE_THEME, 'navy');
  assert.equal(normalizeMerchantAdminThemeMode(undefined), 'light');
  assert.equal(normalizeMerchantAdminThemeMode(''), 'light');
  assert.equal(normalizeMerchantAdminThemeMode('emerald'), 'light');
  assert.equal(normalizeMerchantAdminThemeMode('dark'), 'dark');
  assert.equal(resolveMerchantAdminDataTheme('light'), 'admin-light');
  assert.equal(resolveMerchantAdminDataTheme('dark'), 'admin-dark');
});

test('public storefront theme normalization falls back to Platform Blue-White navy and rejects admin-only tokens', () => {
  assert.equal(normalizePublicStoreTheme(undefined), 'navy');
  assert.equal(normalizePublicStoreTheme(''), 'navy');
  assert.equal(normalizePublicStoreTheme('admin-light'), 'navy');
  assert.equal(normalizePublicStoreTheme('admin-dark'), 'navy');
  assert.equal(normalizePublicStoreTheme('cyberpunk'), 'velvet');
  assert.equal(normalizePublicStoreTheme('obsidian'), 'obsidian');
  assert.equal(normalizePublicStoreTheme('PASTEL'), 'pastel');
});

test('theme polarity helpers classify admin-light/admin-dark and storefront themes accurately', () => {
  assert.equal(isLightThemeName('admin-light'), true);
  assert.equal(isDarkThemeName('admin-light'), false);
  assert.equal(isLightThemeName('admin-dark'), false);
  assert.equal(isDarkThemeName('admin-dark'), true);
  assert.equal(isLightThemeName('navy'), true);
  assert.equal(isLightThemeName('pastel'), true);
  assert.equal(isDarkThemeName('cyberpunk'), true);
  assert.equal(isDarkThemeName('emerald'), true);
  assert.equal(isDarkThemeName('ocean'), true);
  assert.equal(isDarkThemeName('nordic'), true);
  assert.equal(isDarkThemeName('obsidian'), true);
});

test('isMerchantAdminPathname matches only /<slug>/admin routes and ignores platform staff & public routes', () => {
  assert.equal(isMerchantAdminPathname('/toko-demo/admin'), true);
  assert.equal(isMerchantAdminPathname('/toko-demo/admin/settings'), true);
  assert.equal(isMerchantAdminPathname('/toko-demo/admin/items/'), true);
  assert.equal(isMerchantAdminPathname('/toko-demo'), false);
  assert.equal(isMerchantAdminPathname('/toko-demo/item/123'), false);
  assert.equal(isMerchantAdminPathname('/'), false);
  assert.equal(isMerchantAdminPathname('/admin'), false);
  assert.equal(isMerchantAdminPathname('/admin/dashboard'), false);
  assert.equal(isMerchantAdminPathname('/platform/admin'), false);
  assert.equal(isMerchantAdminPathname('/ops/admin'), false);
});

test('applyPublicStoreTheme refuses to leak storefront color themes into Merchant Admin', () => {
  assert.equal(applyPublicStoreTheme('cyberpunk', { isAdminActive: true }), 'admin-light');
  assert.equal(applyPublicStoreTheme('cyberpunk', { isAdminActive: false, forcePublic: true }), 'velvet');
  assert.equal(applyPublicStoreTheme('obsidian', { isAdminActive: false, forcePublic: true }), 'obsidian');
  assert.equal(applyPublicStoreTheme('', { isAdminActive: false, forcePublic: true }), 'navy');
});
