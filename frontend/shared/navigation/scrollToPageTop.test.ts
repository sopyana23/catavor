import assert from 'node:assert/strict';
import test from 'node:test';
import { scrollPageToTop } from './scrollToPageTopCore.ts';

function withBrowserGlobals(
  globals: { window?: unknown; document?: unknown },
  fn: () => void,
) {
  const prevWin = (globalThis as Record<string, unknown>).window;
  const prevDoc = (globalThis as Record<string, unknown>).document;
  try {
    if (globals.window === undefined) delete (globalThis as Record<string, unknown>).window;
    else (globalThis as Record<string, unknown>).window = globals.window;
    if (globals.document === undefined) delete (globalThis as Record<string, unknown>).document;
    else (globalThis as Record<string, unknown>).document = globals.document;
    fn();
  } finally {
    if (prevWin === undefined) delete (globalThis as Record<string, unknown>).window;
    else (globalThis as Record<string, unknown>).window = prevWin;
    if (prevDoc === undefined) delete (globalThis as Record<string, unknown>).document;
    else (globalThis as Record<string, unknown>).document = prevDoc;
  }
}

test('scrollPageToTop is safe in non-browser environments', () => {
  withBrowserGlobals({ window: undefined, document: undefined }, () => {
    const cancel = scrollPageToTop();
    assert.equal(typeof cancel, 'function');
    assert.doesNotThrow(() => cancel());
  });
});

test('scrollPageToTop resets window, document, and scrollable page panes immediately and across rAF follow-ups without touching dialogs or preserved panes', () => {
  const scrollCalls: unknown[] = [];
  const rafQueue: Array<() => void> = [];
  const cancelledIds: number[] = [];

  const makeMockEl = (initialTop: number, opts?: { preserve?: boolean; dialog?: boolean; dataAttr?: boolean }) => ({
    scrollTop: initialTop,
    scrollLeft: 12,
    scrollHeight: 1200,
    clientHeight: 600,
    scrollTo: () => {},
    hasAttribute: (name: string) =>
      (name === 'data-preserve-scroll' && Boolean(opts?.preserve)) ||
      (name === 'data-page-scroll-container' && Boolean(opts?.dataAttr)),
    closest: (sel: string) => (opts?.dialog && sel.includes('dialog') ? {} : null),
  });

  const pagePane = makeMockEl(840, { dataAttr: true });
  const mainEl = makeMockEl(420);
  const preservedEl = makeMockEl(300, { preserve: true });
  const dialogEl = makeMockEl(250, { dialog: true });
  const docEl = { scrollTop: 950, scrollLeft: 10 };
  const bodyEl = { scrollTop: 950, scrollLeft: 10 };

  withBrowserGlobals(
    {
      window: {
        location: { hash: '' },
        scrollTo: (arg: unknown) => scrollCalls.push(arg),
        requestAnimationFrame: (cb: () => void) => {
          rafQueue.push(cb);
          return rafQueue.length;
        },
        cancelAnimationFrame: (id: number) => cancelledIds.push(id),
        getComputedStyle: () => ({ overflowY: 'auto' }),
      },
      document: {
        documentElement: docEl,
        body: bodyEl,
        querySelectorAll: (selector: string) => {
          if (selector === '[data-page-scroll-container="true"]') return [pagePane];
          if (selector === 'main') return [mainEl];
          if (selector === 'main > div') return [preservedEl, dialogEl];
          return [];
        },
      },
    },
    () => {
      const cancel = scrollPageToTop();

      assert.deepEqual(scrollCalls[0], { top: 0, left: 0, behavior: 'instant' });
      assert.equal(docEl.scrollTop, 0);
      assert.equal(bodyEl.scrollTop, 0);
      assert.equal(pagePane.scrollTop, 0);
      assert.equal(mainEl.scrollTop, 0);
      assert.equal(preservedEl.scrollTop, 300);
      assert.equal(dialogEl.scrollTop, 250);

      // Simulate lazy Suspense mount nudging viewport down before rAF 1 & rAF 2
      docEl.scrollTop = 640;
      pagePane.scrollTop = 510;
      assert.equal(rafQueue.length, 1);
      rafQueue[0]();
      assert.equal(docEl.scrollTop, 0);
      assert.equal(pagePane.scrollTop, 0);

      docEl.scrollTop = 320;
      assert.equal(rafQueue.length, 2);
      rafQueue[1]();
      assert.equal(docEl.scrollTop, 0);

      cancel();
      assert.ok(cancelledIds.length >= 1);
    },
  );
});

test('scrollPageToTop respects hash anchors when respectHash is enabled', () => {
  const scrollCalls: unknown[] = [];
  withBrowserGlobals(
    {
      window: {
        location: { hash: '#harga' },
        scrollTo: (arg: unknown) => scrollCalls.push(arg),
        requestAnimationFrame: () => 1,
        cancelAnimationFrame: () => {},
      },
      document: {
        documentElement: { scrollTop: 500, scrollLeft: 0 },
        body: { scrollTop: 500, scrollLeft: 0 },
        querySelectorAll: () => [],
      },
    },
    () => {
      scrollPageToTop({ respectHash: true });
      assert.equal(scrollCalls.length, 0);
    },
  );
});
