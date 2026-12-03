export interface QuotaSyncStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const FOCUS_QUOTA_SYNC_COOLDOWN_MS = 5000;
export const FOCUS_DEEP_AUTH_SYNC_COOLDOWN_MS = 60000;

export function resolveQuotaSyncStoreSlug(quotaData: any, fallbackSlug?: string | null): string {
  const raw =
    quotaData?.store_slug ??
    quotaData?.storeSlug ??
    quotaData?.slug ??
    fallbackSlug ??
    '';
  return String(raw).trim().toLowerCase();
}

export function resolveQuotaPlanCode(quotaData: any): string {
  return String(quotaData?.plan?.code || quotaData?.plan_code || '').trim().toLowerCase();
}

export function shouldTriggerQuotaRefreshOnFocus(
  lastSyncMs: number,
  nowMs: number = Date.now(),
  cooldownMs: number = FOCUS_QUOTA_SYNC_COOLDOWN_MS
): boolean {
  if (!Number.isFinite(lastSyncMs) || lastSyncMs <= 0) return true;
  return nowMs - lastSyncMs >= Math.max(0, cooldownMs);
}

/**
 * Checks whether an incoming quota_updated event belongs to the currently active store context.
 * When activeSlug is empty (e.g. user is on portal/chooser routes), the event applies to sync user store lists.
 */
export function doesQuotaEventMatchActiveSlug(quotaData: any, activeSlug?: string | null): boolean {
  const normalizedActive = String(activeSlug || '').trim().toLowerCase();
  if (!normalizedActive) return true;
  const eventSlug = resolveQuotaSyncStoreSlug(quotaData, '');
  if (!eventSlug) return true;
  return eventSlug === normalizedActive;
}

/**
 * Synchronizes plan metadata from a live quota payload into a user store summary list.
 */
export function mergeQuotaIntoStoreList<T extends { id?: number | string; slug?: string; plan?: string; payment_status?: string }>(
  stores: T[],
  quotaData: any,
  fallbackSlug?: string | null
): { nextStores: T[]; changed: boolean } {
  if (!Array.isArray(stores) || stores.length === 0 || !quotaData) {
    return { nextStores: Array.isArray(stores) ? stores : [], changed: false };
  }
  const targetSlug = resolveQuotaSyncStoreSlug(quotaData, fallbackSlug);
  const targetStoreID = Number(quotaData?.store_id || 0);
  const nextPlan = resolveQuotaPlanCode(quotaData);
  const nextStatus = String(quotaData?.plan_status || '').trim().toLowerCase();

  let changed = false;
  const nextStores = stores.map((store) => {
    const storeSlug = String(store?.slug || '').trim().toLowerCase();
    const storeID = Number(store?.id || 0);
    const matchesSlug = Boolean(targetSlug && storeSlug && storeSlug === targetSlug);
    const matchesID = Boolean(targetStoreID > 0 && storeID > 0 && storeID === targetStoreID);
    if (!matchesSlug && !matchesID) {
      return store;
    }
    const updatedPlan = nextPlan || store.plan;
    const updatedPaymentStatus =
      nextPlan && nextPlan !== 'free' && nextStatus === 'active'
        ? 'paid'
        : store.payment_status;
    if (updatedPlan !== store.plan || updatedPaymentStatus !== store.payment_status) {
      changed = true;
      return {
        ...store,
        ...(updatedPlan ? { plan: updatedPlan } : {}),
        ...(updatedPaymentStatus ? { payment_status: updatedPaymentStatus } : {}),
      };
    }
    return store;
  });

  return { nextStores, changed };
}

/**
 * Synchronizes localStorage cached store settings (`catavor_store_<slug>`, `catavor_settings`,
 * `catavor_stores`, `catavor_user`) with a fresh StoreQuotaInfo payload so stale `'free'` plans
 * never linger across SPA route transitions or browser restarts.
 */
export function syncQuotaToLocalStorageCaches(
  storage: QuotaSyncStorageLike | null | undefined,
  quotaData: any,
  fallbackSlug?: string | null
): { updatedPlanCode: string; syncedSlug: string } {
  const updatedPlanCode = resolveQuotaPlanCode(quotaData);
  const syncedSlug = resolveQuotaSyncStoreSlug(quotaData, fallbackSlug);
  if (!storage || !updatedPlanCode) {
    return { updatedPlanCode, syncedSlug };
  }

  try {
    if (syncedSlug) {
      const storeKey = `catavor_store_${syncedSlug}`;
      const rawCachedStore = storage.getItem(storeKey);
      if (rawCachedStore) {
        const parsed = JSON.parse(rawCachedStore);
        if (parsed && typeof parsed === 'object' && parsed.plan !== updatedPlanCode) {
          parsed.plan = updatedPlanCode;
          storage.setItem(storeKey, JSON.stringify(parsed));
        }
      }
    }

    const activeSlugRaw = storage.getItem('catavor_active_slug');
    const activeSlug = String(activeSlugRaw || syncedSlug || '').trim().toLowerCase();
    if (!syncedSlug || !activeSlug || activeSlug === syncedSlug) {
      const rawSettings = storage.getItem('catavor_settings');
      if (rawSettings) {
        const parsedSettings = JSON.parse(rawSettings);
        if (parsedSettings && typeof parsedSettings === 'object' && parsedSettings.plan !== updatedPlanCode) {
          parsedSettings.plan = updatedPlanCode;
          storage.setItem('catavor_settings', JSON.stringify(parsedSettings));
        }
      }
    }

    const rawStores = storage.getItem('catavor_stores');
    if (rawStores) {
      const parsedStores = JSON.parse(rawStores);
      if (Array.isArray(parsedStores)) {
        const { nextStores, changed } = mergeQuotaIntoStoreList(parsedStores, quotaData, syncedSlug);
        if (changed) {
          storage.setItem('catavor_stores', JSON.stringify(nextStores));
        }
      }
    }

    const rawUser = storage.getItem('catavor_user');
    if (rawUser) {
      const parsedUser = JSON.parse(rawUser);
      if (parsedUser && typeof parsedUser === 'object') {
        const userSlug = String(parsedUser.store_slug || '').trim().toLowerCase();
        if ((!syncedSlug || !userSlug || userSlug === syncedSlug) && parsedUser.store_plan !== updatedPlanCode) {
          parsedUser.store_plan = updatedPlanCode;
          storage.setItem('catavor_user', JSON.stringify(parsedUser));
        }
      }
    }
  } catch {
    // Ignore storage quota or JSON parse failures cleanly
  }

  return { updatedPlanCode, syncedSlug };
}
