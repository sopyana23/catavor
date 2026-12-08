export type CatalogSortOption = 'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'name_asc';

export const CATALOG_SORT_OPTIONS: readonly { key: CatalogSortOption; label: string }[] = [
  { key: 'newest', label: 'Terbaru' },
  { key: 'price_asc', label: 'Harga: Termurah' },
  { key: 'price_desc', label: 'Harga: Tertinggi' },
  { key: 'name_asc', label: 'Nama (A - Z)' },
  { key: 'oldest', label: 'Terlama' },
];

export function formatSortOptionLabel(sortBy: string): string {
  return CATALOG_SORT_OPTIONS.find((opt) => opt.key === sortBy)?.label || 'Terbaru';
}
