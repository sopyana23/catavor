export type CatalogProductTypeKey =
  | 'physical'
  | 'food'
  | 'service'
  | 'digital'
  | 'fauna'
  | 'plant'
  | 'property'
  | 'automotive';

export interface CatalogProductTypeDef {
  key: CatalogProductTypeKey;
  label: string;
}

export const CATALOG_PRODUCT_TYPE_DEFS: readonly CatalogProductTypeDef[] = [
  { key: 'physical', label: 'Barang' },
  { key: 'food', label: 'Kuliner' },
  { key: 'service', label: 'Jasa' },
  { key: 'digital', label: 'Digital' },
  { key: 'fauna', label: 'Hewan' },
  { key: 'plant', label: 'Tanaman' },
  { key: 'property', label: 'Properti' },
  { key: 'automotive', label: 'Otomotif' },
];

export interface ActiveFilterInput {
  search?: string;
  productTypeFilter?: string;
  classFilter?: string;
  habitatFilter?: string;
  sortBy?: string;
}

/**
 * Counts how many distinct catalog filters/search queries are currently non-default.
 */
export function countActiveCatalogFilters(input: ActiveFilterInput): number {
  let count = 0;
  if ((input.search || '').trim()) count += 1;
  if (input.productTypeFilter && input.productTypeFilter !== 'all') count += 1;
  if (input.classFilter && input.classFilter !== 'all') count += 1;
  if (input.habitatFilter && input.habitatFilter !== 'all') count += 1;
  if (input.sortBy && input.sortBy !== 'newest') count += 1;
  return count;
}
