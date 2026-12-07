import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveStaleBannerContext,
  resolveStaleBannerCopy,
  resolveStaleBannerSurfaceTokens,
} from './buildVersionSync.ts';

test('resolveStaleBannerContext cleanly separates public storefronts from Catavor portal and admin routes', () => {
  // Platform & Admin routes
  assert.equal(resolveStaleBannerContext('/', { isCustomDomain: false }), 'platform-or-admin');
  assert.equal(resolveStaleBannerContext('/tentang-kami', { isCustomDomain: false }), 'platform-or-admin');
  assert.equal(resolveStaleBannerContext('/privacy', { isCustomDomain: false }), 'platform-or-admin');
  assert.equal(resolveStaleBannerContext('/login', { isCustomDomain: false }), 'platform-or-admin');
  assert.equal(resolveStaleBannerContext('/admin', { isCustomDomain: false }), 'platform-or-admin');
  assert.equal(resolveStaleBannerContext('/platform/stores', { isCustomDomain: false }), 'platform-or-admin');
  assert.equal(resolveStaleBannerContext('/dfauna/admin', { isCustomDomain: false }), 'platform-or-admin');
  assert.equal(resolveStaleBannerContext('/dfauna/admin/settings', { isCustomDomain: false }), 'platform-or-admin');
  assert.equal(resolveStaleBannerContext('/admin', { isCustomDomain: true }), 'platform-or-admin');

  // Public storefront routes (canonical host & custom domain)
  assert.equal(resolveStaleBannerContext('/dfauna', { isCustomDomain: false, hasStoreThemeMeta: true }), 'public-store');
  assert.equal(resolveStaleBannerContext('/dfauna/about', { isCustomDomain: false, hasStoreThemeMeta: true }), 'public-store');
  assert.equal(resolveStaleBannerContext('/', { isCustomDomain: true }), 'public-store');
  assert.equal(resolveStaleBannerContext('/about', { isCustomDomain: true }), 'public-store');
});

test('resolveStaleBannerCopy uses neutral visitor-friendly wording on public storefronts and keeps Catavor on portal/admin', () => {
  const pubCopy = resolveStaleBannerCopy('public-store');
  assert.equal(pubCopy.title, 'Pembaruan halaman tersedia');
  assert.doesNotMatch(pubCopy.description, /catavor|server|sesi/i);

  const adminCopy = resolveStaleBannerCopy('platform-or-admin');
  assert.equal(adminCopy.title, 'Pembaruan aplikasi tersedia');
  assert.match(adminCopy.description, /Catavor/);
});

test('resolveStaleBannerSurfaceTokens adapts to storefront surface_style and guarantees --on-primary text contrast', () => {
  const elevated = resolveStaleBannerSurfaceTokens('public-store', 'elevated');
  assert.equal(elevated.borderRadius, '18px');
  assert.equal(elevated.buttonRadius, '999px');
  assert.equal(elevated.primaryBtnColor, 'var(--on-primary, #ffffff)');

  const sharp = resolveStaleBannerSurfaceTokens('public-store', 'sharp');
  assert.equal(sharp.borderRadius, '4px');
  assert.equal(sharp.buttonRadius, '4px');
  assert.equal(sharp.boxShadow, 'none');

  const glass = resolveStaleBannerSurfaceTokens('public-store', 'glass');
  assert.equal(glass.borderRadius, '16px');
  assert.equal(glass.backdropFilter, 'blur(18px)');

  // Platform/admin ignores storefront surface_style completely
  const adminLocked = resolveStaleBannerSurfaceTokens('platform-or-admin', 'elevated');
  assert.equal(adminLocked.surfaceStyle, 'default');
  assert.equal(adminLocked.borderRadius, '12px');
  assert.equal(adminLocked.buttonRadius, '8px');
});
