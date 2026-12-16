/**
 * Shared helpers for deriving catalog filter options/counts from SQL-backed
 * GET /api/u/:slug/catalog-metrics responses (replacing 500-item unpaginated fetches),
 * plus edit-hydration detection and recommendation waterfall fallback.
 */

export interface CatalogMetricsFacetsPayload {
  total_items?: number;
  active_items?: number;
  archived_items?: number;
  out_of_stock_items?: number;
  low_stock_items?: number;
  by_type?: Record<string, number>;
  by_category?: Record<string, number>;
  by_subtype?: Record<string, number>;
  categories_by_type?: Record<string, Record<string, number>>;
  subtypes_by_type?: Record<string, Record<string, number>>;
}

export interface DerivedCatalogFacets {
  totalItemsCount: number;
  availableProductTypes: string[];
  productTypeCounts: Record<string, number>;
  availableCategories: string[];
  categoryCounts: Record<string, number>;
  availableSubTypes: string[];
  subTypeCounts: Record<string, number>;
}

/**
 * Derives filter chips, dropdown options, and badge counts directly from SQL CatalogMetrics
 * facets, falling back to any already-loaded item array only when metrics are absent.
 */
export function deriveCatalogFacets(
  metrics: CatalogMetricsFacetsPayload | null | undefined,
  fallbackItems: Array<{
    product_type?: string;
    class?: string;
    habitat?: string;
  }> = [],
  productTypeFilter: string = 'all'
): DerivedCatalogFacets {
  const hasServerTypes = Boolean(metrics?.by_type && Object.keys(metrics.by_type).length > 0);
  const productTypeCounts: Record<string, number> = {};

  if (hasServerTypes && metrics?.by_type) {
    for (const [k, v] of Object.entries(metrics.by_type)) {
      const n = Number(v) || 0;
      if (n > 0) productTypeCounts[k] = n;
    }
  } else {
    for (const item of fallbackItems) {
      const pt = item?.product_type || 'physical';
      productTypeCounts[pt] = (productTypeCounts[pt] || 0) + 1;
    }
  }

  const categoryCounts: Record<string, number> = {};
  const hasScopedServerCats =
    productTypeFilter === 'all'
      ? Boolean(metrics?.by_category && Object.keys(metrics.by_category).length > 0)
      : Boolean(metrics?.categories_by_type && productTypeFilter in metrics.categories_by_type);

  if (productTypeFilter === 'all' && hasScopedServerCats && metrics?.by_category) {
    for (const [k, v] of Object.entries(metrics.by_category)) {
      if (k === 'Lainnya' && !metrics?.categories_by_type) {
        // Keep genuine count when categories_by_type wasn't present on legacy cached responses
        categoryCounts[k] = Number(v) || 0;
      } else if (k !== 'Lainnya') {
        const n = Number(v) || 0;
        if (n > 0) categoryCounts[k] = n;
      }
    }
  } else if (productTypeFilter !== 'all' && metrics?.categories_by_type) {
    const scoped = metrics.categories_by_type[productTypeFilter] || {};
    for (const [k, v] of Object.entries(scoped)) {
      const n = Number(v) || 0;
      if (n > 0) categoryCounts[k] = n;
    }
  } else if (!metrics?.categories_by_type) {
    for (const item of fallbackItems) {
      if (productTypeFilter === 'all' || (item?.product_type || 'physical') === productTypeFilter) {
        const cls = item?.class;
        if (cls) categoryCounts[cls] = (categoryCounts[cls] || 0) + 1;
      }
    }
  }

  const subTypeCounts: Record<string, number> = {};
  const hasServerSubtypes =
    productTypeFilter === 'all'
      ? Boolean(metrics?.by_subtype && Object.keys(metrics.by_subtype).length > 0)
      : Boolean(metrics?.subtypes_by_type);

  if (productTypeFilter === 'all' && hasServerSubtypes && metrics?.by_subtype) {
    for (const [k, v] of Object.entries(metrics.by_subtype)) {
      const n = Number(v) || 0;
      if (n > 0 && k) subTypeCounts[k] = n;
    }
  } else if (productTypeFilter !== 'all' && metrics?.subtypes_by_type) {
    const scoped = metrics.subtypes_by_type[productTypeFilter] || {};
    for (const [k, v] of Object.entries(scoped)) {
      const n = Number(v) || 0;
      if (n > 0 && k) subTypeCounts[k] = n;
    }
  } else if (!metrics?.subtypes_by_type) {
    for (const item of fallbackItems) {
      if (item?.habitat && (productTypeFilter === 'all' || (item?.product_type || 'physical') === productTypeFilter)) {
        subTypeCounts[item.habitat] = (subTypeCounts[item.habitat] || 0) + 1;
      }
    }
  }

  const totalItemsCount =
    typeof metrics?.total_items === 'number' ? metrics.total_items : fallbackItems.length;

  return {
    totalItemsCount,
    availableProductTypes: Object.keys(productTypeCounts),
    productTypeCounts,
    availableCategories: Object.keys(categoryCounts),
    categoryCounts,
    availableSubTypes: Object.keys(subTypeCounts),
    subTypeCounts,
  };
}

/**
 * Returns true only when a product object carries full detail fields (`detailed_info` + `description`),
 * signalling edit forms whether a single-item GET /api/products/:id hydration call is required.
 */
export function hasFullProductDetail(item: {
  description?: string | null;
  detailed_info?: Record<string, unknown> | null;
} | null | undefined): boolean {
  if (!item) return false;
  return item.detailed_info !== undefined && item.detailed_info !== null && typeof item.description === 'string' && item.description.length > 0;
}

const RELATED_CATALOG_TYPES: Record<string, readonly string[]> = {
  fauna: ['plant', 'physical'],
  plant: ['fauna', 'physical'],
  physical: ['food', 'plant', 'fauna'],
  food: ['physical'],
  digital: ['service'],
  service: ['digital', 'property'],
  property: ['service'],
};

const SOLD_OUT_STATUSES = new Set([
  'sold_out',
  'sold',
  'habis',
  'terjual',
  'unavailable',
  'out_of_stock',
]);

function normalizeTextToken(raw: unknown): string {
  return String(raw || '').trim().toLowerCase();
}

function normalizeProductTypeToken(raw: unknown): string {
  return normalizeTextToken(raw) || 'physical';
}

function toNumericPrice(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(String(raw ?? '').replace(/[^0-9.-]/g, ''));
  return Number.isFinite(num) ? num : 0;
}

/**
 * Resolves availability-first 6-tier hierarchical recommendations preferring authoritative
 * server /recommendations results and falling back to an identical relevance waterfall over
 * already-loaded catalog items when offline/loading.
 */
export function resolveRecommendationsList<
  T extends {
    id: number;
    category_id?: number | null;
    class?: string | null;
    habitat?: string | null;
    product_type?: string | null;
    conservation_status?: string | null;
    price?: number | string | null;
    popularity_score?: number | null;
    is_active?: boolean;
  }
>(serverRecs: T[] | null | undefined, current: T | null | undefined, fallbackPool: T[] = []): T[] {
  if (!current) return [];
  if (Array.isArray(serverRecs) && serverRecs.length > 0) {
    return serverRecs.filter((r) => r && r.id !== current.id).slice(0, 4);
  }
  const activePool = fallbackPool.filter((f) => f && f.id !== current.id && f.is_active !== false);
  const currentType = normalizeProductTypeToken(current.product_type);
  const currentClass = normalizeTextToken(current.class);
  const currentHabitat = normalizeTextToken(current.habitat);
  const currentCategoryId = typeof current.category_id === 'number' && current.category_id > 0 ? current.category_id : null;
  const currentPrice = toNumericPrice(current.price);
  const relatedTypes = new Set(RELATED_CATALOG_TYPES[currentType] || []);

  const scoreItem = (item: T) => {
    const availRank = SOLD_OUT_STATUSES.has(normalizeTextToken(item.conservation_status)) ? 1 : 0;
    const itemType = normalizeProductTypeToken(item.product_type);
    const sameType = itemType === currentType;
    const itemClass = normalizeTextToken(item.class);
    const sameCategory =
      (currentCategoryId !== null && item.category_id === currentCategoryId) ||
      (currentClass !== '' && itemClass === currentClass);
    const itemHabitat = normalizeTextToken(item.habitat);
    const sameSubtype = currentHabitat !== '' && itemHabitat === currentHabitat;

    let tier = 5;
    if (sameType && sameCategory && sameSubtype) tier = 0;
    else if (sameType && sameCategory) tier = 1;
    else if (sameType && sameSubtype) tier = 2;
    else if (sameType) tier = 3;
    else if (relatedTypes.has(itemType)) tier = 4;

    return {
      item,
      availRank,
      tier,
      priceDiff: Math.abs(toNumericPrice(item.price) - currentPrice),
      popularity: Number(item.popularity_score) || 0,
    };
  };

  return activePool
    .map(scoreItem)
    .sort((a, b) => {
      if (a.availRank !== b.availRank) return a.availRank - b.availRank;
      if (a.tier !== b.tier) return a.tier - b.tier;
      if (a.priceDiff !== b.priceDiff) return a.priceDiff - b.priceDiff;
      if (a.popularity !== b.popularity) return b.popularity - a.popularity;
      return b.item.id - a.item.id;
    })
    .slice(0, 4)
    .map((entry) => entry.item);
}

// Public pagination counts visible items. Filtered pages and previews can have a different total.
export function catalogSearchCount(
  metrics: CatalogMetricsFacetsPayload | null,
  pageTotal: number,
  filters: { search: string; productTypeFilter: string; classFilter: string; habitatFilter: string },
  preview: boolean,
) {
  const unfiltered = !filters.search.trim() && filters.productTypeFilter === 'all'
    && filters.classFilter === 'all' && filters.habitatFilter === 'all';
  if (!preview && unfiltered && pageTotal > 0) return pageTotal;
  return metrics?.active_items ?? (preview ? 0 : metrics?.total_items ?? 0);
}
