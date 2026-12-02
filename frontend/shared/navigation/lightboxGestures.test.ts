import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampLightboxScale,
  classifyUnzoomedSwipe,
  computeBackdropOpacityOnDrag,
  formatZoomPercent,
} from './lightboxGestures.ts';

test('clampLightboxScale & formatZoomPercent enforce 100%-400% bounds cleanly', () => {
  assert.equal(clampLightboxScale(0.4), 1);
  assert.equal(clampLightboxScale(2.345), 2.35);
  assert.equal(clampLightboxScale(6), 4);
  assert.equal(formatZoomPercent(1), 100);
  assert.equal(formatZoomPercent(2.4), 240);
});

test('computeBackdropOpacityOnDrag fades smoothly down to 0.32 clamp', () => {
  assert.equal(computeBackdropOpacityOnDrag(0), 1);
  assert.ok(computeBackdropOpacityOnDrag(180) < 0.7 && computeBackdropOpacityOnDrag(180) > 0.6);
  assert.equal(computeBackdropOpacityOnDrag(500), 0.32);
});

test('classifyUnzoomedSwipe separates gallery horizontal swipe from vertical dismiss', () => {
  assert.equal(classifyUnzoomedSwipe({ dx: 2, dy: 3, canNavigateHorizontal: true }), 'none');
  assert.equal(classifyUnzoomedSwipe({ dx: -52, dy: 12, canNavigateHorizontal: true }), 'horizontal');
  assert.equal(classifyUnzoomedSwipe({ dx: -52, dy: 12, canNavigateHorizontal: false }), 'none');
  assert.equal(classifyUnzoomedSwipe({ dx: 10, dy: 96, canNavigateHorizontal: true }), 'dismiss-vertical');
});
