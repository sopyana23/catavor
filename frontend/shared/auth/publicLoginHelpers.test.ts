import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendViewQueryParam,
  filterAccessibleUserStores,
  resolveIsPasswordChangedFlag,
  resolvePostLoginDestination,
} from './publicLoginHelpers.ts';

test('filters invalid, reserved, banned, and blacklisted stores cleanly', () => {
  const stores = filterAccessibleUserStores([
    null,
    { slug: '' },
    { slug: 'admin', store_title: 'Fake Reserved' },
    { slug: 'login', store_title: 'Reserved' },
    { slug: 'banned-shop', dormancy_status: 'banned' },
    { slug: 'black-shop', is_blacklisted: true },
    { slug: 'senjasupply', store_title: 'Senja Supply' },
  ]);
  assert.equal(stores.length, 1);
  assert.equal(stores[0].slug, 'senjasupply');
});

test('resolves post-login destinations across admin, single store, store-scoped login, multi-store, and preview next', () => {
  assert.deepEqual(
    resolvePostLoginDestination({
      user: { id: 1, platform_role: 'superadmin' },
      stores: [{ slug: 'senjasupply' }],
    }),
    { destination: '/admin', selectedSlug: null },
  );

  assert.deepEqual(
    resolvePostLoginDestination({
      user: { id: 2 },
      stores: [{ slug: 'SenjaSupply' }],
    }),
    { destination: '/senjasupply/admin', selectedSlug: 'senjasupply' },
  );

  assert.deepEqual(
    resolvePostLoginDestination({
      user: { id: 3 },
      stores: [{ slug: 'alpha' }, { slug: 'beta' }],
      requestedSlug: 'beta',
    }),
    { destination: '/beta/admin', selectedSlug: 'beta' },
  );

  assert.deepEqual(
    resolvePostLoginDestination({
      user: { id: 4 },
      stores: [{ slug: 'alpha' }, { slug: 'beta' }],
    }),
    { destination: '/catalogs', selectedSlug: null },
  );

  assert.deepEqual(
    resolvePostLoginDestination({
      user: { id: 4 },
      stores: [{ slug: 'alpha' }, { slug: 'beta' }],
      rememberedSlug: 'beta',
    }),
    { destination: '/beta/admin', selectedSlug: 'beta' },
  );

  // Owned ?next=/alpha/preview wins when valid
  assert.deepEqual(
    resolvePostLoginDestination({
      user: { id: 5 },
      stores: [{ slug: 'alpha' }, { slug: 'beta' }],
      search: '?next=%2Falpha%2Fpreview',
    }),
    { destination: '/alpha/preview', selectedSlug: 'alpha' },
  );

  // Unowned or external ?next is ignored safely
  assert.deepEqual(
    resolvePostLoginDestination({
      user: { id: 5 },
      stores: [{ slug: 'alpha' }, { slug: 'beta' }],
      search: '?next=%2Fother%2Fpreview',
    }),
    { destination: '/catalogs', selectedSlug: null },
  );
});

test('preserves view query param and password changed flag accurately', () => {
  assert.equal(appendViewQueryParam('/senjasupply/admin', '?view=mobile'), '/senjasupply/admin?view=mobile');
  assert.equal(appendViewQueryParam('/senjasupply/admin?tab=items', '?view=tablet'), '/senjasupply/admin?tab=items&view=tablet');
  assert.equal(appendViewQueryParam('/catalogs', ''), '/catalogs');

  assert.equal(resolveIsPasswordChangedFlag({ user: { email: 'admin@catavor.local' }, is_password_changed: false }), false);
  assert.equal(resolveIsPasswordChangedFlag({ user: { email: 'merchant@catavor.com' }, is_password_changed: false }), true);
});
