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

/**
 * Resolves 3-tier waterfall recommendations preferring authoritative server /recommendations
 * results and falling back safely to already-loaded catalog items when offline/loading.
 */
export function resolveRecommendationsList<
  T extends { id: number; class?: string; product_type?: string; is_active?: boolean }
>(serverRecs: T[] | null | undefined, current: T | null | undefined, fallbackPool: T[] = []): T[] {
  if (!current) return [];
  if (Array.isArray(serverRecs) && serverRecs.length > 0) {
    return serverRecs.filter((r) => r && r.id !== current.id).slice(0, 4);
  }
  const activePool = fallbackPool.filter((f) => f && f.id !== current.id && f.is_active !== false);
  const tier1 = activePool.filter((f) => f.class === current.class && f.product_type === current.product_type);
  const tier2 = activePool.filter((f) => f.product_type === current.product_type && f.class !== current.class);
  const tier3 = activePool.filter((f) => f.product_type !== current.product_type);
  return [...tier1, ...tier2, ...tier3].slice(0, 4);
}
