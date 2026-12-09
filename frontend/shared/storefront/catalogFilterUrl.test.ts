import { describe, it, expect } from 'vitest';
import {
  parseCatalogFilterFromSearch,
  buildCatalogFilterSearch,
  hasActiveCatalogFilters,
  describeActiveCatalogFilters,
  buildShareablePublicStoreUrl,
} from './catalogFilterUrl';

describe('catalogFilterUrl', () => {
  it('parses canonical params and legacy aliases safely', () => {
    const canonical = parseCatalogFilterFromSearch('?type=food&cat=Kopi+Artisan&sub=Arabika&q=espresso&sort=price_asc&page=3');
    expect(canonical).toEqual({
      productType: 'food',
      category: 'Kopi Artisan',
      subtype: 'Arabika',
      search: 'espresso',
      sortBy: 'price_asc',
      page: 3,
    });

    const legacy = parseCatalogFilterFromSearch('?type=INVALID&class=Tanaman+Hias&habitat=Indoor&search=monstera&sort=weird&page=-5');
    expect(legacy).toEqual({
      productType: 'all',
      category: 'Tanaman Hias',
      subtype: 'Indoor',
      search: 'monstera',
      sortBy: 'newest',
      page: 1,
    });
  });

  it('omits default values while preserving non-filter params like view and optional item', () => {
    const qsDefault = buildCatalogFilterSearch(
      { productType: 'all', category: 'all', subtype: 'all', search: '', sortBy: 'newest', page: 1 },
      '?view=desktop&type=food&tab=about',
    );
    expect(qsDefault).toBe('?view=desktop');

    const qsFiltered = buildCatalogFilterSearch(
      { productType: 'property', category: 'Ruko & Komersial', sortBy: 'price_desc', page: 2 },
      '?view=tablet&item=34',
      { preserveItem: true },
    );
    expect(qsFiltered).toBe('?view=tablet&item=34&type=property&cat=Ruko+%26+Komersial&sort=price_desc&page=2');
  });

  it('detects active filters and builds human-readable share summary + URLs', () => {
    expect(hasActiveCatalogFilters({ productType: 'all', sortBy: 'newest', page: 1 })).toBe(false);
    expect(hasActiveCatalogFilters({ productType: 'food', category: 'Kopi' })).toBe(true);

    expect(
      describeActiveCatalogFilters({
        productType: 'food',
        category: 'Kopi',
        search: 'arabika',
        sortBy: 'price_asc',
      }),
    ).toBe('Kuliner & F&B · Kopi · "arabika" · Harga Termurah');

    expect(
      buildShareablePublicStoreUrl('https://catavor.com/dfunny/', { mode: 'about' }),
    ).toBe('https://catavor.com/dfunny/about');

    expect(
      buildShareablePublicStoreUrl('https://catavor.com/dfunny', {
        mode: 'filtered',
        filters: { productType: 'food', category: 'Kopi', sortBy: 'price_asc' },
      }),
    ).toBe('https://catavor.com/dfunny?type=food&cat=Kopi&sort=price_asc');
  });
});
