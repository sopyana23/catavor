import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  doesQuotaEventMatchActiveSlug,
  mergeQuotaIntoStoreList,
  shouldTriggerQuotaRefreshOnFocus,
  syncQuotaToLocalStorageCaches,
} from './quotaSync.ts';

function makeMemoryStorage(initial: Record<string, string> = {}) {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => (data.has(key) ? data.get(key)! : null),
    setItem: (key: string, value: string) => {
      data.set(key, String(value));
    },
  };
}

describe('quotaSync', () => {
  it('revalidates on quick focus switch once 5s cooldown passes instead of waiting 60s', () => {
    const t0 = 1_700_000_000_000;
    assert.equal(shouldTriggerQuotaRefreshOnFocus(t0, t0 + 2500), false);
    assert.equal(shouldTriggerQuotaRefreshOnFocus(t0, t0 + 5000), true);
    assert.equal(shouldTriggerQuotaRefreshOnFocus(0, t0 + 100), true);
  });

  it('matches SSE quota event to active store slug without clobbering other stores', () => {
    const payload = { store_slug: 'yuok', plan: { code: 'pro_business' } };
    assert.equal(doesQuotaEventMatchActiveSlug(payload, 'yuok'), true);
    assert.equal(doesQuotaEventMatchActiveSlug(payload, 'YUOK'), true);
    assert.equal(doesQuotaEventMatchActiveSlug(payload, 'other-store'), false);
    assert.equal(doesQuotaEventMatchActiveSlug(payload, null), true);
  });

  it('merges updated plan & paid status into user store list cleanly', () => {
    const stores = [
      { id: 10, slug: 'yuok', plan: 'free', payment_status: 'unpaid' },
      { id: 11, slug: 'second-store', plan: 'free', payment_status: 'unpaid' },
    ];
    const { nextStores, changed } = mergeQuotaIntoStoreList(stores, {
      store_id: 10,
      store_slug: 'yuok',
      plan_status: 'active',
      plan: { code: 'pro_business' },
    });

    assert.equal(changed, true);
    assert.equal(nextStores[0].plan, 'pro_business');
    assert.equal(nextStores[0].payment_status, 'paid');
    assert.equal(nextStores[1].plan, 'free');
  });

  it('patches stale catavor_store_<slug>, catavor_settings, catavor_stores, and catavor_user caches', () => {
    const storage = makeMemoryStorage({
      catavor_active_slug: 'yuok',
      catavor_store_yuok: JSON.stringify({ store_title: 'Yuok', plan: 'free' }),
      catavor_settings: JSON.stringify({ store_title: 'Yuok', plan: 'free' }),
      catavor_stores: JSON.stringify([{ id: 7, slug: 'yuok', plan: 'free', payment_status: 'unpaid' }]),
      catavor_user: JSON.stringify({ id: 5, store_slug: 'yuok', store_plan: 'free' }),
    });

    const result = syncQuotaToLocalStorageCaches(storage, {
      store_id: 7,
      store_slug: 'yuok',
      plan_status: 'active',
      plan: { code: 'pro_business' },
    });

    assert.equal(result.updatedPlanCode, 'pro_business');
    assert.equal(result.syncedSlug, 'yuok');
    assert.equal(JSON.parse(storage.getItem('catavor_store_yuok')!).plan, 'pro_business');
    assert.equal(JSON.parse(storage.getItem('catavor_settings')!).plan, 'pro_business');
    assert.equal(JSON.parse(storage.getItem('catavor_stores')!)[0].plan, 'pro_business');
    assert.equal(JSON.parse(storage.getItem('catavor_stores')!)[0].payment_status, 'paid');
    assert.equal(JSON.parse(storage.getItem('catavor_user')!).store_plan, 'pro_business');
  });
});
