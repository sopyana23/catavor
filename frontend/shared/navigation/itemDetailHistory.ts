/**
 * Pure URL & history transition helpers for Storefront Item Detail views.
 * Guarantees multi-item navigation (Catalog -> Item A -> Recommendation Item B -> Back)
 * preserves LIFO item history without pushing duplicate entries or interfering with modal stacks.
 */

export type ItemDetailHistoryMode = 'push' | 'replace' | 'none';

/**
 * Extracts a positive integer item ID from a URL query string (?item=123), or null if absent/invalid.
 */
export function parseDetailItemIdFromSearch(search: string): number | null {
  try {
    const params = new URLSearchParams(search);
    const raw = params.get('item');
    if (!raw || !/^\d+$/.test(raw.trim())) {
      return null;
    }
    const parsed = Number(raw.trim());
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Returns an updated href string with ?item=<itemId> set (or deleted when itemId is null),
 * preserving existing origin, pathname, hash, and unrelated search params.
 */
export function buildItemDetailUrl(currentHref: string, itemId: number | null): string {
  const url = new URL(currentHref, 'https://catavor.local');
  if (itemId !== null && Number.isSafeInteger(itemId) && itemId > 0) {
    url.searchParams.set('item', String(itemId));
  } else {
    url.searchParams.delete('item');
  }
  // Return relative path + search + hash when built from browser href or dummy base
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * Determines whether opening/closing an item detail view should pushState, replaceState, or do nothing,
 * preventing duplicate history entries when targeting the currently displayed item.
 */
export function resolveItemDetailHistoryAction(
  currentSearch: string,
  targetItemId: number | null,
  requestedMode: ItemDetailHistoryMode = 'push'
): ItemDetailHistoryMode {
  if (requestedMode === 'none') {
    return 'none';
  }

  const currentItemId = parseDetailItemIdFromSearch(currentSearch);
  if (targetItemId === null) {
    return currentItemId === null ? 'none' : requestedMode;
  }

  if (currentItemId === targetItemId) {
    return 'none';
  }

  return requestedMode;
}

/**
 * Returns true if a popstate event belongs to a tracked overlay/modal closing LIFO,
 * so the underlying catalog/detail listener does not hijack or reset the active item.
 */
export function shouldDeferCatalogPopstateToModal(
  stateObj: unknown,
  hasActiveModal: boolean
): boolean {
  if (hasActiveModal) {
    return true;
  }
  return Boolean(
    stateObj &&
      typeof stateObj === 'object' &&
      (stateObj as { __catavor_modal?: unknown }).__catavor_modal === true
  );
}
