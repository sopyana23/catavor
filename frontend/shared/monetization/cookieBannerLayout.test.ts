import assert from 'node:assert/strict';
import test from 'node:test';
import { computeCookieBannerLayout } from './cookieBannerLayout.ts';

test('desktop docks CookieConsentBanner bottom-left as pure floating overlay without body padding', () => {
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
  assert.equal(layout.bodyPaddingBottomPx, 0);
});

test('mobile lifts CookieConsentBanner above sticky storefront action bars without pushing page footer', () => {
  const layout = computeCookieBannerLayout({
    viewportWidth: 390,
    viewportHeight: 844,
    bannerHeight: 148,
    stickyFooterTop: 774,
  });

  assert.equal(layout.anchor, 'bottom-center');
  assert.equal(layout.isCompactMobile, true);
  assert.equal(layout.bottomPx, 82);
  assert.equal(layout.bodyPaddingBottomPx, 0);
});

test('tablet centers CookieConsentBanner cleanly as pure floating overlay without body padding', () => {
  const layout = computeCookieBannerLayout({
    viewportWidth: 820,
    viewportHeight: 1024,
    bannerHeight: 150,
  });

  assert.equal(layout.anchor, 'bottom-center');
  assert.equal(layout.isCompactMobile, false);
  assert.equal(layout.maxWidthPx, 520);
  assert.equal(layout.bottomPx, 16);
  assert.equal(layout.bodyPaddingBottomPx, 0);
});
