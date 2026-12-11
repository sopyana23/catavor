import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  clampLightboxScale,
  classifyUnzoomedSwipe,
  computeBackdropOpacityOnDrag,
  formatZoomPercent,
  isIntentionalDoubleTap,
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

test('isIntentionalDoubleTap rejects cross-source ghost mouseup and far taps cleanly', () => {
  const t1 = { x: 195, y: 400, time: 1000, source: 'touch' as const };
  // Synthetic ghost mouseup 35ms after touch MUST be rejected
  assert.equal(isIntentionalDoubleTap(t1, { x: 195, y: 400, time: 1035, source: 'mouse' }), false);
  // Tapping 2 completely different areas within 250ms MUST be rejected
  assert.equal(isIntentionalDoubleTap(t1, { x: 195, y: 520, time: 1180, source: 'touch' }), false);
  // Same spot touch within 40-260ms IS a real double-tap
  assert.equal(isIntentionalDoubleTap(t1, { x: 202, y: 405, time: 1180, source: 'touch' }), true);
});

test('mobile and compact lightbox HUD keeps sleek micro-pill zoom and close badges', () => {
  const mobileSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'frontend/mobile/src/components/MobileImmersiveLightbox.tsx'),
    'utf8',
  );
  assert.match(mobileSrc, /width:\s*'30px'[\s\S]*height:\s*'30px'[\s\S]*<X size=\{14\}/);
  assert.match(mobileSrc, /height:\s*'30px'[\s\S]*lightbox-zoom-size[\s\S]*minHeight:\s*'24px'/);

  const responsiveSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'frontend/shared/media/ResponsiveImageLightbox.tsx'),
    'utf8',
  );
  assert.match(responsiveSrc, /const isCompactHud = !isDesktop \|\| isCompactViewport;/);
  assert.match(responsiveSrc, /const closeBtnVisualSize = isCompactHud \? '32px' : '36px';/);
  assert.match(responsiveSrc, /height:\s*isCompactHud \? '32px' : '36px'/);
});
