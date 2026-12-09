import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseCatalogFilterFromSearch,
  buildCatalogFilterSearch,
  hasActiveCatalogFilters,
  describeActiveCatalogFilters,
  buildShareablePublicStoreUrl,
} from './catalogFilterUrl.ts';

test('catalogFilterUrl parses canonical params and legacy aliases safely', () => {
  const canonical = parseCatalogFilterFromSearch('?type=food&cat=Kopi+Artisan&sub=Arabika&q=espresso&sort=price_asc&page=3');
  assert.deepEqual(canonical, {
    productType: 'food',
    category: 'Kopi Artisan',
    subtype: 'Arabika',
    search: 'espresso',
    sortBy: 'price_asc',
    page: 3,
  });

  const legacy = parseCatalogFilterFromSearch('?type=INVALID&class=Tanaman+Hias&habitat=Indoor&search=monstera&sort=weird&page=-5');
  assert.deepEqual(legacy, {
    productType: 'all',
    category: 'Tanaman Hias',
    subtype: 'Indoor',
    search: 'monstera',
    sortBy: 'newest',
    page: 1,
  });
});

test('catalogFilterUrl omits default values while preserving non-filter params like view and optional item', () => {
  const qsDefault = buildCatalogFilterSearch(
    { productType: 'all', category: 'all', subtype: 'all', search: '', sortBy: 'newest', page: 1 },
    '?view=desktop&type=food&tab=about',
  );
  assert.equal(qsDefault, '?view=desktop');

  const qsFiltered = buildCatalogFilterSearch(
    { productType: 'property', category: 'Ruko & Komersial', sortBy: 'price_desc', page: 2 },
    '?view=tablet&item=34',
    { preserveItem: true },
  );
  assert.equal(qsFiltered, '?view=tablet&item=34&type=property&cat=Ruko+%26+Komersial&sort=price_desc&page=2');
});

test('catalogFilterUrl detects active filters and builds human-readable share summary + URLs', () => {
  assert.equal(hasActiveCatalogFilters({ productType: 'all', sortBy: 'newest', page: 1 }), false);
  assert.equal(hasActiveCatalogFilters({ productType: 'food', category: 'Kopi' }), true);

  assert.equal(
    describeActiveCatalogFilters({
      productType: 'food',
      category: 'Kopi',
      search: 'arabika',
      sortBy: 'price_asc',
    }),
    'Kuliner & F&B · Kopi · "arabika" · Harga Termurah',
  );

  assert.equal(
    buildShareablePublicStoreUrl('https://catavor.com/dfunny/', { mode: 'about' }),
    'https://catavor.com/dfunny/about',
  );

  assert.equal(
    buildShareablePublicStoreUrl('https://catavor.com/dfunny', {
      mode: 'filtered',
      filters: { productType: 'food', category: 'Kopi', sortBy: 'price_asc' },
    }),
    'https://catavor.com/dfunny?type=food&cat=Kopi&sort=price_asc',
  );
});
