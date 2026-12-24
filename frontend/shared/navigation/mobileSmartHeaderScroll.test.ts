import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createSmartHeaderScrollState,
  stepSmartHeaderScroll,
} from '../../mobile/src/utils/mobileSmartHeaderScroll.ts';

test('Tentang Kami tab reveals header reliably on slight upward scroll (>= 8px) even with 1px micro-jitter', () => {
  const state = createSmartHeaderScrollState(0);

  // Scroll down past hero
  assert.equal(
    stepSmartHeaderScroll(state, { curY: 180, maxScroll: 320, activeTab: 'about', forceShow: false }),
    'hide',
  );

  // Slight upward scroll (5px), then 1px downward touch jitter, then 4px more upward -> total 9px up -> must reveal
  assert.equal(
    stepSmartHeaderScroll(state, { curY: 175, maxScroll: 320, activeTab: 'about', forceShow: false }),
    'none',
  );
  assert.equal(
    stepSmartHeaderScroll(state, { curY: 176, maxScroll: 320, activeTab: 'about', forceShow: false }),
    'none',
  );
  assert.equal(
    stepSmartHeaderScroll(state, { curY: 171, maxScroll: 320, activeTab: 'about', forceShow: false }),
    'show',
  );
});

test('Tentang Kami tab reveals header near bottom without getting stuck on moderate-length pages', () => {
  const state = createSmartHeaderScrollState(0);
  assert.equal(
    stepSmartHeaderScroll(state, { curY: 220, maxScroll: 220, activeTab: 'about', forceShow: false }),
    'hide',
  );
  // Upward scroll of 14px from bottom triggers show
  assert.equal(
    stepSmartHeaderScroll(state, { curY: 206, maxScroll: 220, activeTab: 'about', forceShow: false }),
    'show',
  );
});

test('Catalog tab ignores small accidental upward jiggle (< 18px) and reveals on deliberate upward scroll', () => {
  const state = createSmartHeaderScrollState(0);
  assert.equal(
    stepSmartHeaderScroll(state, { curY: 400, maxScroll: 1200, activeTab: 'catalog', forceShow: false }),
    'hide',
  );
  assert.equal(
    stepSmartHeaderScroll(state, { curY: 390, maxScroll: 1200, activeTab: 'catalog', forceShow: false }),
    'none',
  );
  assert.equal(
    stepSmartHeaderScroll(state, { curY: 380, maxScroll: 1200, activeTab: 'catalog', forceShow: false }),
    'show',
  );
});

test('Merchant header hides on scroll, ignores jitter and returns after an 8px upward gesture', () => {
  const state = createSmartHeaderScrollState(0);
  const scroll = (curY: number) => stepSmartHeaderScroll(state, {
    curY, maxScroll: 800, activeTab: 'admin', forceShow: false,
  });
  assert.equal(scroll(240), 'hide');
  assert.equal(scroll(239), 'none');
  assert.equal(scroll(232), 'show');
  assert.equal(scroll(800), 'hide');
  assert.equal(scroll(792), 'none');
  assert.equal(scroll(786), 'show');
});

test('forceShow resets accumulators and returns show immediately', () => {
  const state = createSmartHeaderScrollState(200);
  stepSmartHeaderScroll(state, { curY: 260, maxScroll: 800, activeTab: 'about', forceShow: false });
  assert.equal(
    stepSmartHeaderScroll(state, { curY: 20, maxScroll: 800, activeTab: 'about', forceShow: true }),
    'show',
  );
  assert.equal(state.accumulatedUp, 0);
  assert.equal(state.accumulatedDown, 0);
});

test('Overscroll rubber-band bounce past maxScroll never triggers fake upward reveal', () => {
  const state = createSmartHeaderScrollState(0);
  assert.equal(
    stepSmartHeaderScroll(state, { curY: 800, maxScroll: 800, activeTab: 'catalog', forceShow: false }),
    'hide',
  );
  // Simulate iOS/Android overscroll past maxScroll (800 -> 860) and rebound back (860 -> 800)
  assert.equal(
    stepSmartHeaderScroll(state, { curY: 860, maxScroll: 800, activeTab: 'catalog', forceShow: false }),
    'none',
  );
  assert.equal(
    stepSmartHeaderScroll(state, { curY: 800, maxScroll: 800, activeTab: 'catalog', forceShow: false }),
    'none',
  );
});

test('Short pages with maxScroll <= 48 always keep chrome visible', () => {
  const state = createSmartHeaderScrollState(0);
  assert.equal(
    stepSmartHeaderScroll(state, { curY: 40, maxScroll: 48, activeTab: 'catalog', forceShow: false }),
    'show',
  );
});
