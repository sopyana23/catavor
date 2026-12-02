import assert from 'node:assert/strict';
import test from 'node:test';
import { computeCookieBannerLayout } from './cookieBannerLayout.ts';

test('desktop docks CookieConsentBanner bottom-left with full footer scroll clearance', () => {
  const layout = computeCookieBannerLayout({
    viewportWidth: 1280,
    viewportHeight: 800,
    bannerHeight: 156,
  });

  assert.equal(layout.anchor, 'bottom-left');
  assert.equal(layout.leftStyle, '20px');
  assert.equal(layout.transformStyle, 'none');
  assert.equal(layout.maxWidthPx, 420);
  assert.equal(layout.bottomPx, 20);
  assert.equal(layout.bodyPaddingBottomPx, 192);
});

test('mobile lifts CookieConsentBanner above sticky storefront action bars and reserves footer space', () => {
  const layout = computeCookieBannerLayout({
    viewportWidth: 390,
    viewportHeight: 844,
    bannerHeight: 148,
    stickyFooterTop: 774,
  });

  assert.equal(layout.anchor, 'bottom-center');
  assert.equal(layout.isCompactMobile, true);
  assert.equal(layout.bottomPx, 82);
  assert.equal(layout.bodyPaddingBottomPx, 246);
});

test('tablet centers CookieConsentBanner cleanly without side overflow', () => {
  const layout = computeCookieBannerLayout({
    viewportWidth: 820,
    viewportHeight: 1024,
    bannerHeight: 150,
  });

  assert.equal(layout.anchor, 'bottom-center');
  assert.equal(layout.isCompactMobile, false);
  assert.equal(layout.maxWidthPx, 520);
  assert.equal(layout.bottomPx, 16);
  assert.equal(layout.bodyPaddingBottomPx, 182);
});
