import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ensureGoogleIdentityClient,
  isGoogleIdentityReady,
  resetGoogleIdentityLoaderForTest,
} from './googleIdentityLoader.ts';

function createFakeDom() {
  const scripts: any[] = [];
  const head = {
    appendChild(node: any) {
      scripts.push(node);
      return node;
    },
  };
  const doc = {
    head,
    querySelector() {
      return scripts[0] || null;
    },
    createElement(tag: string) {
      assert.equal(tag, 'script');
      const listeners = new Map<string, Array<() => void>>();
      const attrs = new Map<string, string>();
      return {
        src: '',
        async: false,
        defer: false,
        setAttribute(k: string, v: string) {
          attrs.set(k, v);
        },
        getAttribute(k: string) {
          return attrs.get(k) ?? null;
        },
        addEventListener(ev: string, fn: () => void) {
          const arr = listeners.get(ev) || [];
          arr.push(fn);
          listeners.set(ev, arr);
        },
        emit(ev: string) {
          for (const fn of listeners.get(ev) || []) fn();
        },
      };
    },
  };
  return { doc: doc as unknown as Document, scripts };
}

test('ensureGoogleIdentityClient returns true immediately when window.google is ready', async () => {
  resetGoogleIdentityLoaderForTest();
  const win = { google: { accounts: { oauth2: { initTokenClient: () => ({}) } } } };
  assert.equal(isGoogleIdentityReady(win), true);
  const ok = await ensureGoogleIdentityClient({ win, doc: null });
  assert.equal(ok, true);
});

test('ensureGoogleIdentityClient injects GSI script once and coalesces concurrent calls', async () => {
  resetGoogleIdentityLoaderForTest();
  const { doc, scripts } = createFakeDom();
  const win: any = {};

  const p1 = ensureGoogleIdentityClient({ doc, win, timeoutMs: 2000 });
  const p2 = ensureGoogleIdentityClient({ doc, win, timeoutMs: 2000 });
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].src, 'https://accounts.google.com/gsi/client');
  assert.equal(scripts[0].async, true);

  win.google = { accounts: { oauth2: { initTokenClient: () => ({}) } } };
  scripts[0].emit('load');

  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1, true);
  assert.equal(r2, true);
});

test('ensureGoogleIdentityClient resolves false cleanly on script load error', async () => {
  resetGoogleIdentityLoaderForTest();
  const { doc, scripts } = createFakeDom();
  const win: any = {};

  const p = ensureGoogleIdentityClient({ doc, win, timeoutMs: 2000 });
  scripts[0].emit('error');
  assert.equal(await p, false);
});
