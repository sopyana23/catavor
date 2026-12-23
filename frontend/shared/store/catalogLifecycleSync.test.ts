import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG_CHOOSER_NOTICE_KEY,
  buildCatalogDeletedNotice,
  buildCatalogNotFoundNotice,
  buildFreshStoreSettingsSeed,
  clearCatalogChooserNotice,
  hasPendingCatalogChooserNotice,
  purgeDeletedCatalogClientState,
  readCatalogChooserNotice,
  recordRenamedSlugAlias,
  resolveRenamedSlugAlias,
  rewriteRenamedSlugInCurrentUrl,
  saveCatalogChooserNotice,
} from './catalogLifecycleSync.ts';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
}

test('catalog chooser notice save, read, pending check, and clear lifecycle', () => {
  const session = new MemoryStorage();
  assert.equal(hasPendingCatalogChooserNotice(session), false);
  assert.equal(readCatalogChooserNotice(session), null);

  const notice = buildCatalogDeletedNotice('toko-alpha', 'Toko Alpha', 1);
  assert.equal(notice.type, 'deleted');
  assert.equal(notice.deletedSlug, 'toko-alpha');
  assert.match(notice.message, /Toko Alpha/);
  assert.match(notice.message, /pilih profil katalog lain/i);

  saveCatalogChooserNotice(notice, session);
  assert.equal(hasPendingCatalogChooserNotice(session), true);
  assert.deepEqual(readCatalogChooserNotice(session), notice);

  clearCatalogChooserNotice(session);
  assert.equal(hasPendingCatalogChooserNotice(session), false);
  assert.equal(session.getItem(CATALOG_CHOOSER_NOTICE_KEY), null);
});

test('purgeDeletedCatalogClientState cleans stale slug keys, updates user/stores, and stores chooser notice', () => {
  const local = new MemoryStorage();
  const session = new MemoryStorage();

  local.setItem('catavor_active_slug', 'toko-a');
  local.setItem('catavor_active_slug_42', 'toko-a');
  local.setItem('catavor_store_toko-a', JSON.stringify({ store_title: 'Toko A' }));
  local.setItem('catavor_settings', JSON.stringify({ store_title: 'Toko A' }));
  local.setItem('catavor_swr_SWR:/u/toko-a:toko-a', JSON.stringify({ data: {}, timestamp: 1 }));
  local.setItem('catavor_swr_SWR:/u/toko-b:toko-b', JSON.stringify({ data: {}, timestamp: 1 }));
  local.setItem('catavor_user', JSON.stringify({ id: 42, name: 'Dzik', store_slug: 'toko-a', stores: [{ slug: 'toko-a' }, { slug: 'toko-b' }] }));
  session.setItem('catavor_active_slug_selected', 'toko-a');
  session.setItem('catavor_store_suspended_toko-a', '1');

  const remaining = [{ id: 2, slug: 'toko-b', store_title: 'Toko B' }];
  const notice = purgeDeletedCatalogClientState({
    deletedSlug: 'toko-a',
    deletedTitle: 'Toko A',
    remainingStores: remaining,
    userId: 42,
    reason: 'deleted',
    localStore: local,
    sessionStore: session,
  });

  assert.equal(notice.type, 'deleted');
  assert.equal(local.getItem('catavor_active_slug'), null);
  assert.equal(local.getItem('catavor_active_slug_42'), null);
  assert.equal(local.getItem('catavor_store_toko-a'), null);
  assert.equal(local.getItem('catavor_settings'), null);
  assert.equal(local.getItem('catavor_swr_SWR:/u/toko-a:toko-a'), null);
  assert.notEqual(local.getItem('catavor_swr_SWR:/u/toko-b:toko-b'), null);
  assert.equal(session.getItem('catavor_active_slug_selected'), null);
  assert.equal(session.getItem('catavor_store_suspended_toko-a'), null);

  const updatedStores = JSON.parse(local.getItem('catavor_stores') || '[]');
  assert.deepEqual(updatedStores, remaining);
  const updatedUser = JSON.parse(local.getItem('catavor_user') || '{}');
  assert.equal(updatedUser.store_slug, '');
  assert.deepEqual(updatedUser.stores, remaining);
  assert.equal(hasPendingCatalogChooserNotice(session), true);
});

test('buildCatalogNotFoundNotice handles 0 remaining stores cleanly and buildFreshStoreSettingsSeed populates id & theme', () => {
  const nf = buildCatalogNotFoundNotice('gone-store', 0);
  assert.equal(nf.type, 'not_found');
  assert.match(nf.message, /@gone-store/);
  assert.match(nf.message, /daftarkan profil katalog baru/i);

  const seed = buildFreshStoreSettingsSeed({ id: 99, slug: 'toko-baru', store_title: 'Toko Baru', store_theme: 'emerald' }, 'toko-baru', 'navy');
  assert.equal(seed.id, 99);
  assert.equal(seed.slug, 'toko-baru');
  assert.equal(seed.store_title, 'Toko Baru');
  assert.equal(seed.store_theme, 'emerald');
  assert.equal(seed.store_cover_url, '');
  assert.equal(seed.store_cover_position, 'center');
  assert.equal(seed.theme_config, null);
  assert.equal(seed.custom_domain, '');
  assert.equal(seed.custom_domain_status, '');
  assert.equal(seed.about_cards, '');
  assert.equal(seed.social_links, '');
  assert.equal(seed.is_suspended, false);
  assert.equal(seed.is_blacklisted, false);
});

test('renamed slug aliases support chains, case-insensitivity, and rename-back without cycles', () => {
  const session = new MemoryStorage();

  assert.equal(resolveRenamedSlugAlias('toko-a', session), null);

  recordRenamedSlugAlias('Toko-A', 'toko-b', session);
  assert.equal(resolveRenamedSlugAlias('toko-a', session), 'toko-b');
  assert.equal(resolveRenamedSlugAlias('TOKO-A', session), 'toko-b');
  assert.equal(resolveRenamedSlugAlias('toko-b', session), null);
  assert.equal(rewriteRenamedSlugInCurrentUrl('toko-a', session), 'toko-b');
  assert.equal(rewriteRenamedSlugInCurrentUrl('toko-lain', session), 'toko-lain');

  // Chained rename A -> B -> C collapses A -> C and B -> C
  recordRenamedSlugAlias('toko-b', 'toko-c', session);
  assert.equal(resolveRenamedSlugAlias('toko-a', session), 'toko-c');
  assert.equal(resolveRenamedSlugAlias('toko-b', session), 'toko-c');
  assert.equal(resolveRenamedSlugAlias('toko-c', session), null);

  // Rename back C -> A clears A's outgoing alias so no self-cycle exists
  recordRenamedSlugAlias('toko-c', 'toko-a', session);
  assert.equal(resolveRenamedSlugAlias('toko-c', session), 'toko-a');
  assert.equal(resolveRenamedSlugAlias('toko-b', session), 'toko-a');
  assert.equal(resolveRenamedSlugAlias('toko-a', session), null);

  // Self-rename is ignored
  recordRenamedSlugAlias('toko-x', 'toko-x', session);
  assert.equal(resolveRenamedSlugAlias('toko-x', session), null);

  // Regex metacharacters in slug are escaped literally and do not match arbitrary paths
  const origWindow = (globalThis as any).window;
  let replacedPath: string | null = null;
  try {
    recordRenamedSlugAlias('toko.a+1', 'toko-baru', session);
    (globalThis as any).window = {
      location: { pathname: '/tokoxa1/admin', search: '', hash: '' },
      history: {
        state: {},
        replaceState: (_s: any, _t: string, url: string) => { replacedPath = url; },
      },
    };
    assert.equal(rewriteRenamedSlugInCurrentUrl('toko.a+1', session), 'toko-baru');
    assert.equal(replacedPath, null);

    (globalThis as any).window.location.pathname = '/toko.a+1/admin';
    assert.equal(rewriteRenamedSlugInCurrentUrl('toko.a+1', session), 'toko-baru');
    assert.equal(replacedPath, '/toko-baru/admin');
  } finally {
    if (origWindow === undefined) delete (globalThis as any).window;
    else (globalThis as any).window = origWindow;
  }
});
