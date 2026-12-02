import assert from 'node:assert/strict';
import test from 'node:test';
import { computeStickyAnchorScrollTop } from './scrollAnchor.ts';

test('computeStickyAnchorScrollTop offsets sticky header and breathing gap accurately', () => {
  const topDesktop = computeStickyAnchorScrollTop({
    elementTopInDocument: 1200,
    stickyHeaderHeight: 71,
    breathingGapPx: 24,
  });
  assert.equal(topDesktop, 1105);

  const topTabletWrapped = computeStickyAnchorScrollTop({
    elementTopInDocument: 2436,
    stickyHeaderHeight: 206,
    breathingGapPx: 20,
  });
  assert.equal(topTabletWrapped, 2210);

  const topMobile = computeStickyAnchorScrollTop({
    elementTopInDocument: 989,
    stickyHeaderHeight: 60,
    breathingGapPx: 20,
  });
  assert.equal(topMobile, 909);
});

test('computeStickyAnchorScrollTop clamps negative positions safely at 0', () => {
  assert.equal(
    computeStickyAnchorScrollTop({
      elementTopInDocument: 40,
      stickyHeaderHeight: 72,
      breathingGapPx: 24,
    }),
    0
  );
});
