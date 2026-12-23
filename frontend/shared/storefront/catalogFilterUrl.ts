/**
 * Shared Catalog Filter URL & Public Sub-Page Path Synchronization
 *
 * Canonical public URL conventions (industry-standard e-commerce pattern):
 * - Storefront root:      /:slug              (or / on custom domain)
 * - Direct About page:    /:slug/about        (or /about on custom domain)
 * - Filtered catalog:     /:slug?type=food&cat=Kopi&sub=Arabika&q=espresso&sort=price_asc&page=2
 * - Product detail:       /:slug?item=34      (preserves active filter params when opened from filtered view)
 *
 * History discipline:
 * - Filter pills / tabs / pagination -> `pushState` (Back button steps through filter history naturally)
 * - Debounced search typing (`q`)    -> `replaceState` (avoids polluting Back stack per keystroke)
 */

import { buildPublicStorePath, buildStorefrontNavigationPath } from '../custom-domain/hostContext.ts';

export type CatalogSortOption = 'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'name_asc';

export interface CatalogFilterUrlState {
  search: string;
  productType: string;
  category: string;
  subtype: string;
  sortBy: CatalogSortOption;
  page: number;
}

const VALID_PRODUCT_TYPES = new Set([
  'all',
  'physical',
  'food',
  'digital',
  'service',
  'plant',
  'fauna',
  'property',
  'automotive',
]);

const VALID_SORT_OPTIONS = new Set<CatalogSortOption>([
  'newest',
  'oldest',
  'price_asc',
  'price_desc',
  'name_asc',
]);

const PRODUCT_TYPE_LABELS: Record<string, string> = {
  physical: 'Produk Fisik',
  food: 'Kuliner & F&B',
  digital: 'Produk Digital',
  service: 'Jasa & Layanan',
  plant: 'Tanaman & Botani',
  fauna: 'Fauna & Satwa',
  property: 'Properti & Ruang',
  automotive: 'Otomotif & Kendaraan',
};

const SORT_LABELS: Record<CatalogSortOption, string> = {
  newest: 'Terbaru',
  oldest: 'Terlama',
  price_asc: 'Harga Termurah',
  price_desc: 'Harga Tertinggi',
  name_asc: 'Nama A-Z',
};

export const DEFAULT_CATALOG_FILTER_STATE: CatalogFilterUrlState = {
  search: '',
  productType: 'all',
  category: 'all',
  subtype: 'all',
  sortBy: 'newest',
  page: 1,
};

/**
 * Parse canonical & legacy filter query params from a URL search string.
 * Supports aliases: `q` / `search`, `cat` / `class`, `sub` / `habitat`.
 */
export function parseCatalogFilterFromSearch(rawSearch: string): CatalogFilterUrlState {
  try {
    const params = new URLSearchParams(rawSearch || '');
    const rawQ = (params.get('q') ?? params.get('search') ?? '').trim().slice(0, 120);
    const rawType = (params.get('type') ?? 'all').trim().toLowerCase();
    const productType = VALID_PRODUCT_TYPES.has(rawType) ? rawType : 'all';

    const rawCat = (params.get('cat') ?? params.get('class') ?? 'all').trim().slice(0, 80);
    const category = rawCat && rawCat.toLowerCase() !== 'all' ? rawCat : 'all';

    const rawSub = (params.get('sub') ?? params.get('habitat') ?? 'all').trim().slice(0, 80);
    const lowerSub = rawSub.toLowerCase();
    const subtype =
      rawSub && lowerSub !== 'all' && lowerSub !== 'share' && lowerSub !== 'qrcode'
        ? rawSub
        : 'all';

    const rawSort = (params.get('sort') ?? 'newest').trim().toLowerCase() as CatalogSortOption;
    const sortBy: CatalogSortOption = VALID_SORT_OPTIONS.has(rawSort) ? rawSort : 'newest';

    const rawPage = Number(params.get('page') ?? '1');
    const page = Number.isInteger(rawPage) && rawPage > 1 && rawPage <= 999 ? rawPage : 1;

    return {
      search: rawQ,
      productType,
      category,
      subtype,
      sortBy,
      page,
    };
  } catch {
    return { ...DEFAULT_CATALOG_FILTER_STATE };
  }
}

export function hasActiveCatalogFilters(state: Partial<CatalogFilterUrlState>): boolean {
  const q = (state.search || '').trim();
  const type = (state.productType || 'all').trim().toLowerCase();
  const cat = (state.category || 'all').trim();
  const sub = (state.subtype || 'all').trim();
  const sort = state.sortBy || 'newest';
  const page = state.page ?? 1;
  return (
    q.length > 0 ||
    (type !== '' && type !== 'all') ||
    (cat !== '' && cat.toLowerCase() !== 'all') ||
    (sub !== '' && sub.toLowerCase() !== 'all') ||
    sort !== 'newest' ||
    page > 1
  );
}

/**
 * Human-readable summary of active catalog filters (used in share previews & filter bar badges).
 */
export function describeActiveCatalogFilters(state: Partial<CatalogFilterUrlState>): string {
  const parts: string[] = [];
  const type = (state.productType || 'all').trim().toLowerCase();
  if (type !== 'all' && PRODUCT_TYPE_LABELS[type]) {
    parts.push(PRODUCT_TYPE_LABELS[type]);
  }
  const cat = (state.category || 'all').trim();
  if (cat && cat.toLowerCase() !== 'all') {
    parts.push(cat);
  }
  const sub = (state.subtype || 'all').trim();
  if (sub && sub.toLowerCase() !== 'all') {
    parts.push(sub);
  }
  const q = (state.search || '').trim();
  if (q) {
    parts.push(`"${q}"`);
  }
  const sort = state.sortBy || 'newest';
  if (sort !== 'newest' && SORT_LABELS[sort]) {
    parts.push(SORT_LABELS[sort]);
  }
  return parts.join(' · ');
}

/**
 * Build a clean URL query string containing only non-default catalog filter params,
 * while preserving system params (`view`, `utm_*`, and optionally `item`).
 */
export function buildCatalogFilterSearch(
  state: Partial<CatalogFilterUrlState>,
  existingSearch: string = '',
  options?: { preserveItem?: boolean; stripSystemParams?: boolean },
): string {
  const params = new URLSearchParams(options?.stripSystemParams ? '' : existingSearch);

  // Strip managed filter params (both canonical & legacy aliases) + deprecated ?tab=about
  for (const key of ['type', 'cat', 'class', 'sub', 'habitat', 'q', 'search', 'sort', 'page', 'tab']) {
    params.delete(key);
  }
  if (!options?.preserveItem) {
    params.delete('item');
  }

  const type = (state.productType || 'all').trim().toLowerCase();
  if (type && type !== 'all' && VALID_PRODUCT_TYPES.has(type)) {
    params.set('type', type);
  }

  const cat = (state.category || 'all').trim();
  if (cat && cat.toLowerCase() !== 'all') {
    params.set('cat', cat);
  }

  const sub = (state.subtype || 'all').trim();
  if (sub && sub.toLowerCase() !== 'all') {
    params.set('sub', sub);
  }

  const q = (state.search || '').trim();
  if (q) {
    params.set('q', q);
  }

  const sort = (state.sortBy || 'newest') as CatalogSortOption;
  if (sort !== 'newest' && VALID_SORT_OPTIONS.has(sort)) {
    params.set('sort', sort);
  }

  const page = Number(state.page ?? 1);
  if (Number.isInteger(page) && page > 1) {
    params.set('page', String(page));
  }

  const serialized = params.toString();
  return serialized ? `?${serialized}` : '';
}

/**
 * Build canonical public path for About page (`/:slug/about` or `/about` on custom domain).
 */
export function buildPublicAboutPath(
  slug: string,
  existingSearch: string = '',
  options?: { isPreview?: boolean },
): string {
  const basePath = buildStorefrontNavigationPath(slug, '/about', { isPreview: options?.isPreview });
  // Preserve explicit ?view= switch when QA/previewing form factors; drop filter params on /about
  try {
    const cur = new URLSearchParams(existingSearch || '');
    const viewParam = cur.get('view');
    if (viewParam) {
      return `${basePath}?view=${encodeURIComponent(viewParam)}`;
    }
  } catch {}
  return basePath;
}

export function pushCategoryResults(category: string, sortBy: CatalogSortOption, path = window.location.pathname) {
  const search = buildCatalogFilterSearch({ category, sortBy }, window.location.search);
  window.history.pushState({ catalogFilter: true, revealCategory: category }, '', path + search);
}

/**
 * Synchronize active catalog filters into `window.history` without emitting duplicate entries.
 */
export function syncCatalogFilterToBrowserUrl(
  slug: string,
  state: Partial<CatalogFilterUrlState>,
  mode: 'push' | 'replace',
  options?: { isPreview?: boolean },
): string | null {
  if (typeof window === 'undefined' || !slug) return null;
  const basePath = options?.isPreview
    ? buildStorefrontNavigationPath(slug, '', { isPreview: true })
    : buildPublicStorePath(slug);
  const nextSearch = buildCatalogFilterSearch(state, window.location.search, { preserveItem: true });
  const nextUrl = `${basePath}${nextSearch}`;
  const currentUrl = `${window.location.pathname}${window.location.search}`;
  if (nextUrl === currentUrl) return null;
  if (mode === 'push') {
    window.history.pushState({ catalogFilter: true }, '', nextUrl);
  } else {
    window.history.replaceState({ catalogFilter: true }, '', nextUrl);
  }
  return nextUrl;
}

/**
 * Build a shareable absolute URL for either the store root, filtered catalog, or direct About page.
 */
export function buildShareablePublicStoreUrl(
  baseStoreUrl: string,
  options: {
    mode: 'catalog' | 'filtered' | 'about';
    filters?: Partial<CatalogFilterUrlState>;
  },
): string {
  const cleanBase = baseStoreUrl.replace(/\/+$/, '');
  if (options.mode === 'about') {
    return `${cleanBase}/about`;
  }
  if (options.mode === 'filtered' && options.filters && hasActiveCatalogFilters(options.filters)) {
    const qs = buildCatalogFilterSearch(options.filters, '', { stripSystemParams: true });
    return `${cleanBase}${qs}`;
  }
  return cleanBase;
}
