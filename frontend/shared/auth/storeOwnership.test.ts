import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canManageDetailItem,
  sanitizeInternalNextPath,
  verifyStoreOwnershipForSlug,
} from './storeOwnership.ts';

test('verifyStoreOwnershipForSlug rejects other-merchant and platform-admin blanket access', () => {
  assert.equal(
    verifyStoreOwnershipForSlug({
      slug: 'toko-lain',
      token: 'cookie-session',
      adminUser: { id: 1, store_slug: 'toko-saya', stores: [{ id: 10, slug: 'toko-saya' }] },
      userStores: [{ id: 10, slug: 'toko-saya' }],
      settingsStoreId: 20,
    }),
    false,
  );

  // Platform staff without store assignment MUST NOT receive merchant edit ownership on storefront
  assert.equal(
    verifyStoreOwnershipForSlug({
      slug: 'toko-lain',
      token: 'cookie-session',
      adminUser: { id: 99, platform_role: 'superadmin', is_superadmin: true },
      userStores: [],
      settingsStoreId: 20,
    }),
    false,
  );

  // Mismatched settings store ID must fail-closed even if slug text looks similar
  assert.equal(
    verifyStoreOwnershipForSlug({
      slug: 'toko-saya',
      token: 'cookie-session',
      adminUser: { id: 1, store_slug: 'toko-saya', store_id: 10 },
      userStores: [{ id: 10, slug: 'toko-saya' }],
      settingsStoreId: 99,
    }),
    false,
  );

  assert.equal(
    verifyStoreOwnershipForSlug({
      slug: 'toko-saya',
      token: 'cookie-session',
      adminUser: { id: 1, store_slug: 'toko-saya', store_id: 10 },
      userStores: [{ id: 10, slug: 'toko-saya' }],
      settingsStoreId: 10,
    }),
    true,
  );
});

test('canManageDetailItem blocks public views and cross-store item IDs', () => {
  const itemOtherStore = { id: 777, store_id: 20, store: { id: 20, slug: 'toko-lain' } };
  const itemOwnStore = { id: 888, store_id: 10, store: { id: 10, slug: 'toko-saya' } };

  // Public storefront route must never expose edit/manage controls even to owner
  assert.equal(
    canManageDetailItem({
      isPublicStorefront: true,
      isAdminView: false,
      isPreviewAuthorized: true,
      isVerifiedStoreOwner: true,
      item: itemOwnStore,
      activeStoreId: 10,
      activeStoreSlug: 'toko-saya',
    }),
    false,
  );

  // Cross-store item ID injected while viewing own store must fail-closed
  assert.equal(
    canManageDetailItem({
      isPublicStorefront: false,
      isAdminView: false,
      isPreviewAuthorized: true,
      isVerifiedStoreOwner: true,
      item: itemOtherStore,
      activeStoreId: 10,
      activeStoreSlug: 'toko-saya',
    }),
    false,
  );

  assert.equal(
    canManageDetailItem({
      isPublicStorefront: false,
      isAdminView: false,
      isPreviewAuthorized: true,
      isVerifiedStoreOwner: true,
      item: itemOwnStore,
      activeStoreId: 10,
      activeStoreSlug: 'toko-saya',
    }),
    true,
  );
});

test('sanitizeInternalNextPath prevents open redirect payloads', () => {
  assert.equal(sanitizeInternalNextPath('/tokoku/preview?item=5'), '/tokoku/preview?item=5');
  assert.equal(sanitizeInternalNextPath('https://evil.com/phish'), null);
  assert.equal(sanitizeInternalNextPath('//evil.com'), null);
  assert.equal(sanitizeInternalNextPath('/\\evil.com'), null);
  assert.equal(sanitizeInternalNextPath('javascript:alert(1)'), null);
});
