import { type APIRequestContext } from '@playwright/test';

export interface PublicStoreTarget {
  slug: string;
  storeTitle: string;
  itemCount: number;
}

interface FeaturedStoreRecord {
  slug?: string;
  store_title?: string;
  item_count?: number;
}

/**
 * Resolves a live public storefront slug dynamically instead of hardcoding `/adidas`.
 * Honors `CATAVOR_TEST_STORE_SLUG` when provided, otherwise picks an active non-`pgtest-*`
 * storefront from `/api/stores/featured` matching `minItems`.
 */
export async function resolvePublicStoreTarget(
  request: APIRequestContext,
  opts?: { minItems?: number }
): Promise<PublicStoreTarget | null> {
  const minItems = opts?.minItems ?? 0;
  const envSlug = (process.env.CATAVOR_TEST_STORE_SLUG || '').trim();

  if (envSlug) {
    const res = await request.get(`/api/stores/${encodeURIComponent(envSlug)}`).catch(() => null);
    if (res && res.ok()) {
      const json = await res.json().catch(() => ({} as Record<string, any>));
      const data = json?.data && typeof json.data === 'object' ? json.data : json;
      const itemCount = Number(data?.item_count ?? data?.products_count ?? 0);
      if (itemCount >= minItems) {
        return {
          slug: envSlug,
          storeTitle: String(data?.store_title || envSlug),
          itemCount,
        };
      }
      return null;
    }
  }

  const featuredRes = await request.get('/api/stores/featured').catch(() => null);
  if (!featuredRes || !featuredRes.ok()) return null;

  const featuredJson = await featuredRes.json().catch(() => ({} as Record<string, any>));
  const rawList: FeaturedStoreRecord[] = Array.isArray(featuredJson?.data) ? featuredJson.data : [];
  const candidates = rawList.filter((s) => Boolean(s?.slug) && !String(s.slug).startsWith('pgtest-'));

  const picked =
    candidates.find((s) => Number(s.item_count ?? 0) >= minItems) ||
    (minItems === 0 ? rawList.find((s) => Boolean(s?.slug)) : undefined);

  if (!picked || !picked.slug) return null;

  return {
    slug: picked.slug,
    storeTitle: String(picked.store_title || picked.slug),
    itemCount: Number(picked.item_count ?? 0),
  };
}
