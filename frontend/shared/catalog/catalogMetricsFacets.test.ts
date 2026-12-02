import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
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

  it('prefers server recommendations and falls back to 3-tier waterfall cleanly', () => {
    const current = { id: 1, class: 'A', product_type: 'physical' };
    const serverRecs = [{ id: 10, class: 'A', product_type: 'physical' }];
    assert.deepEqual(resolveRecommendationsList(serverRecs, current, []).map((x) => x.id), [10]);

    const pool = [
      { id: 1, class: 'A', product_type: 'physical' },
      { id: 2, class: 'B', product_type: 'food' },
      { id: 3, class: 'C', product_type: 'physical' },
      { id: 4, class: 'A', product_type: 'physical' },
    ];
    assert.deepEqual(resolveRecommendationsList(null, current, pool).map((x) => x.id), [4, 3, 2]);
  });
});
