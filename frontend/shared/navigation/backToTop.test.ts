import assert from 'node:assert/strict';
import test from 'node:test';
import { computeSafeBackToTopBottom } from './backToTopPosition.ts';

test('computeSafeBackToTopBottom lifts button cleanly above CookieConsentBanner on narrow screens', () => {
  // Mobile 390px: cookie banner spans nearly full width from top=690 to bottom of screen
  const mobileBottom = computeSafeBackToTopBottom({
    baseBottomPx: 78,
    viewportWidth: 390,
    viewportHeight: 844,
    buttonWidth: 44,
    rightPx: 14,
    cookieBannerRect: { top: 690, left: 12, right: 378 },
  });
  assert.equal(mobileBottom, 166);
});

test('computeSafeBackToTopBottom leaves right-corner position intact when centered cookie banner has ample side clearance', () => {
  // Desktop 1440px: centered 580px cookie banner ends at x=1010, well left of button (x=1308..1416)
  const desktopBottom = computeSafeBackToTopBottom({
    baseBottomPx: 24,
    viewportWidth: 1440,
    viewportHeight: 900,
    buttonWidth: 108,
    rightPx: 24,
    cookieBannerRect: { top: 740, left: 430, right: 1010 },
  });
  assert.equal(desktopBottom, 24);
});

test('computeSafeBackToTopBottom rises above sticky detail footer bars safely', () => {
  const detailBottom = computeSafeBackToTopBottom({
    baseBottomPx: 20,
    viewportWidth: 390,
    viewportHeight: 844,
    buttonWidth: 44,
    rightPx: 14,
    stickyFooterTop: 774,
  });
  assert.equal(detailBottom, 82);
});
