import assert from 'node:assert/strict';
import test from 'node:test';
import { computeSafeBackToTopBottom, computeSafeBackToTopLayout } from './backToTopPosition.ts';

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

test('computeSafeBackToTopLayout docks above promo banner or footer when boundary enters viewport', () => {
  const docked = computeSafeBackToTopLayout({
    baseBottomPx: 24,
    viewportWidth: 1280,
    viewportHeight: 800,
    buttonWidth: 108,
    rightPx: 24,
    dockBoundaryTop: 640,
    dockGapPx: 16,
  });
  assert.deepEqual(docked, { bottomPx: 176, isDocked: true });
});

test('computeSafeBackToTopLayout stays undocked at baseBottomPx while dock boundary is below fold', () => {
  const floating = computeSafeBackToTopLayout({
    baseBottomPx: 20,
    viewportWidth: 390,
    viewportHeight: 844,
    buttonWidth: 44,
    rightPx: 14,
    dockBoundaryTop: 920,
    dockGapPx: 12,
  });
  assert.deepEqual(floating, { bottomPx: 20, isDocked: false });
});

test('computeSafeBackToTopLayout prefers higher sticky bottom nav over lower dock and clamps extreme tops', () => {
  const aboveNav = computeSafeBackToTopLayout({
    baseBottomPx: 20,
    viewportWidth: 390,
    viewportHeight: 844,
    buttonWidth: 44,
    rightPx: 14,
    stickyFooterTop: 745, // 65px bar + 34px safe-area = 99px tall -> 111px clearance
    dockBoundaryTop: 810, // lower than nav
    dockGapPx: 12,
  });
  assert.deepEqual(aboveNav, { bottomPx: 111, isDocked: false });

  const clamped = computeSafeBackToTopLayout({
    baseBottomPx: 24,
    viewportWidth: 1280,
    viewportHeight: 300,
    buttonWidth: 108,
    rightPx: 24,
    dockBoundaryTop: -120,
    dockGapPx: 16,
  });
  assert.deepEqual(clamped, { bottomPx: 244, isDocked: true });
});

test('computeSafeBackToTopLayout skips narrow centered dock banners on ultra-wide monitors', () => {
  // 1920px wide screen with centered 1440px promo banner (x=240..1680); FAB sits at x=1788..1896
  const ultraWide = computeSafeBackToTopLayout({
    baseBottomPx: 24,
    viewportWidth: 1920,
    viewportHeight: 1000,
    buttonWidth: 108,
    rightPx: 24,
    dockBoundaryRect: { top: 820, left: 240, right: 1680 },
    dockGapPx: 16,
  });
  assert.deepEqual(ultraWide, { bottomPx: 24, isDocked: false });
});
