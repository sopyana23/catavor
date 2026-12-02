import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CATALOG_PRODUCT_TYPE_DEFS,
  countActiveCatalogFilters,
} from './productTypePills.ts';

test('CATALOG_PRODUCT_TYPE_DEFS lists all 7 platform catalog sectors cleanly', () => {
  assert.deepEqual(
    CATALOG_PRODUCT_TYPE_DEFS.map((d) => d.key),
    ['physical', 'food', 'service', 'digital', 'fauna', 'plant', 'property']
  );
});

test('countActiveCatalogFilters counts active search, type, class, habitat, and sort cleanly', () => {
  assert.equal(
    countActiveCatalogFilters({
      search: '',
      productTypeFilter: 'all',
      classFilter: 'all',
      habitatFilter: 'all',
      sortBy: 'newest',
    }),
    0
  );
  assert.equal(
    countActiveCatalogFilters({
      search: 'kucing',
      productTypeFilter: 'fauna',
      classFilter: 'Mamalia',
      habitatFilter: 'all',
      sortBy: 'price_asc',
    }),
    4
  );
});
