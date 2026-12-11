import test from 'node:test';
import assert from 'node:assert/strict';
import {
  shouldBlockOverlayScroll,
  touchDeltaToScrollDirection,
  wheelDeltaToScrollDirection,
} from './overlayScrollGuard.ts';

test('blocks scroll on blurred backdrop or outside drawer container', () => {
  assert.equal(
    shouldBlockOverlayScroll({
      isInsideContainer: false,
      direction: 'down',
      container: { scrollTop: 20, clientHeight: 300, scrollHeight: 500 },
    }),
    true,
  );
});

test('blocks scroll inside drawer when menu fits viewport without overflow', () => {
  assert.equal(
    shouldBlockOverlayScroll({
      isInsideContainer: true,
      direction: 'down',
      container: { scrollTop: 0, clientHeight: 320, scrollHeight: 320 },
    }),
    true,
  );
  assert.equal(
    shouldBlockOverlayScroll({
      isInsideContainer: true,
      direction: 'up',
      container: { scrollTop: 0, clientHeight: 320, scrollHeight: 320 },
    }),
    true,
  );
});

test('allows internal scrolling inside overflowing drawer until top/bottom boundaries', () => {
  const scrollableDrawer = { scrollTop: 40, clientHeight: 240, scrollHeight: 420 };
  assert.equal(
    shouldBlockOverlayScroll({
      isInsideContainer: true,
      direction: 'up',
      container: scrollableDrawer,
    }),
    false,
  );
  assert.equal(
    shouldBlockOverlayScroll({
      isInsideContainer: true,
      direction: 'down',
      container: scrollableDrawer,
    }),
    false,
  );
});

test('blocks overscroll chaining at top and bottom bounds of overflowing drawer', () => {
  assert.equal(
    shouldBlockOverlayScroll({
      isInsideContainer: true,
      direction: 'up',
      container: { scrollTop: 0, clientHeight: 240, scrollHeight: 420 },
    }),
    true,
  );
  assert.equal(
    shouldBlockOverlayScroll({
      isInsideContainer: true,
      direction: 'down',
      container: { scrollTop: 180, clientHeight: 240, scrollHeight: 420 },
    }),
    true,
  );
});

test('maps touch swipe and wheel deltas to vertical scroll directions', () => {
  assert.equal(touchDeltaToScrollDirection(12), 'up');
  assert.equal(touchDeltaToScrollDirection(-12), 'down');
  assert.equal(touchDeltaToScrollDirection(0), 'none');

  assert.equal(wheelDeltaToScrollDirection(-40), 'up');
  assert.equal(wheelDeltaToScrollDirection(40), 'down');
  assert.equal(wheelDeltaToScrollDirection(0), 'none');
});
