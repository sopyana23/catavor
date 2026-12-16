import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  catalogSearchCount,
  deriveCatalogFacets,
  hasFullProductDetail,
  resolveRecommendationsList,
} from './catalogMetricsFacets.ts';

describe('catalogMetricsFacets', () => {
  it('derives scoped categories, subtypes, and counts directly from SQL CatalogMetrics without 500-item lists', () => {
    const metrics = {
      total_items: 12,
      by_type: { physical: 7, food: 5 },
      by_category: { Elektronik: 4, Aksesoris: 3, Minuman: 5 },
      by_subtype: { Garansi: 4, Dingin: 5 },
      categories_by_type: {
        physical: { Elektronik: 4, Aksesoris: 3 },
        food: { Minuman: 5 },
      },
      subtypes_by_type: {
        physical: { Garansi: 4 },
        food: { Dingin: 5 },
      },
    };

    const allFacets = deriveCatalogFacets(metrics, [], 'all');
    assert.equal(allFacets.totalItemsCount, 12);
    assert.deepEqual(allFacets.availableProductTypes, ['physical', 'food']);
    assert.deepEqual(allFacets.availableCategories, ['Elektronik', 'Aksesoris', 'Minuman']);
    assert.deepEqual(allFacets.availableSubTypes, ['Garansi', 'Dingin']);

    const foodFacets = deriveCatalogFacets(metrics, [], 'food');
    assert.deepEqual(foodFacets.availableCategories, ['Minuman']);
    assert.deepEqual(foodFacets.categoryCounts, { Minuman: 5 });
    assert.deepEqual(foodFacets.availableSubTypes, ['Dingin']);

    const emptyTypeFacets = deriveCatalogFacets(metrics, [], 'digital');
    assert.deepEqual(emptyTypeFacets.availableCategories, []);
    assert.deepEqual(emptyTypeFacets.availableSubTypes, []);
  });

  it('detects when slim list products require /api/products/:id hydration before editing', () => {
    assert.equal(hasFullProductDetail({ description: '', detailed_info: null }), false);
    assert.equal(hasFullProductDetail({ description: 'Ready', detailed_info: null }), false);
    assert.equal(hasFullProductDetail({ description: 'Lengkap', detailed_info: { images: [] } }), true);
  });

  it('prefers server recommendations and ranks fallback pool via availability-first 6-tier relevance waterfall', () => {
    const current = {
      id: 1,
      product_type: 'fauna',
      class: 'Reptil',
      habitat: 'Terestrial',
      price: 500000,
    };
    const serverRecs = [{ id: 10, class: 'Reptil', product_type: 'fauna' }];
    assert.deepEqual(resolveRecommendationsList(serverRecs, current, []).map((x) => x.id), [10]);

    const pool = [
      { id: 1, product_type: 'fauna', class: 'Reptil', habitat: 'Terestrial', price: 500000, conservation_status: 'available' },
      // Tier 5 (unrelated digital, available)
      { id: 2, product_type: 'digital', class: 'Ebook', habitat: 'PDF', price: 500000, conservation_status: 'available' },
      // Tier 0 BUT sold out -> must demote below available items
      { id: 3, product_type: 'fauna', class: 'Reptil', habitat: 'Terestrial', price: 500000, conservation_status: 'sold_out' },
      // Tier 4 (related family: plant, available)
      { id: 4, product_type: 'plant', class: 'Aroid', habitat: 'Indoor', price: 450000, conservation_status: 'available' },
      // Tier 2 (same type + same subtype, different class)
      { id: 5, product_type: 'fauna', class: 'Mamalia', habitat: 'Terestrial', price: 600000, conservation_status: 'available' },
      // Tier 1 (same type + same class, different subtype)
      { id: 6, product_type: 'fauna', class: 'Reptil', habitat: 'Akuatik', price: 520000, conservation_status: 'available' },
      // Tier 0 (same type + same class + same subtype, farther price)
      { id: 7, product_type: 'fauna', class: 'Reptil', habitat: 'Terestrial', price: 900000, conservation_status: 'available' },
      // Tier 0 (same type + same class + same subtype, closer price -> must beat #7)
      { id: 8, product_type: 'fauna', class: 'Reptil', habitat: 'Terestrial', price: 530000, conservation_status: 'available' },
    ];
    // Top 4 should be: #8 (Tier 0 close price), #7 (Tier 0 far price), #6 (Tier 1), #5 (Tier 2)
    assert.deepEqual(resolveRecommendationsList(null, current, pool).map((x) => x.id), [8, 7, 6, 5]);

    // When only lower tiers + sold-out Tier 0 remain, available related/fallback beat sold-out
    const lowerPool = [pool[1], pool[2], pool[3]]; // #2 (digital avail), #3 (fauna sold_out), #4 (plant avail)
    assert.deepEqual(resolveRecommendationsList(null, current, lowerPool).map((x) => x.id), [4, 2, 3]);
  });
});

it('uses the full active catalog for search even when filters narrow the result', () => {
  const filters = { search: '', productTypeFilter: 'all', classFilter: 'all', habitatFilter: 'all' };
  assert.equal(catalogSearchCount({ active_items: 8 }, 9, filters, false), 9);
  assert.equal(catalogSearchCount({ active_items: 9 }, 2, { ...filters, search: 'kopi' }, false), 9);
  assert.equal(catalogSearchCount({ active_items: 9 }, 2, { ...filters, classFilter: 'A' }, false), 9);
  assert.equal(catalogSearchCount({ active_items: 0, total_items: 5 }, 5, filters, true), 0);
});
