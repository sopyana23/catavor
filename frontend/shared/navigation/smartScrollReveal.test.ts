import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INITIAL_SMART_SCROLL_REVEAL_STATE,
  computeFilterGlideTarget,
  resolveCatalogFilterDockState,
  stepSmartScrollReveal,
} from './smartScrollReveal.ts';

test('stepSmartScrollReveal keeps floating bar hidden above inline trigger and on scroll down', () => {
  let state = { ...INITIAL_SMART_SCROLL_REVEAL_STATE, lastScrollY: 120 };

  state = stepSmartScrollReveal(state, {
    currentScrollY: 200,
    maxScroll: 1800,
    canShowFloatingBar: true,
    hasScrolledPastTrigger: false,
  });
  assert.equal(state.visible, false);

  state = stepSmartScrollReveal(state, {
    currentScrollY: 500,
    maxScroll: 1800,
    canShowFloatingBar: true,
    hasScrolledPastTrigger: true,
  });
  assert.equal(state.visible, false);
});

test('stepSmartScrollReveal reveals cleanly on slight upward scroll past trigger and hides again on downward scroll', () => {
  let state = { ...INITIAL_SMART_SCROLL_REVEAL_STATE, lastScrollY: 700, visible: false };

  // Slight upward scroll (12px > 6px reveal threshold) -> reveals
  state = stepSmartScrollReveal(state, {
    currentScrollY: 688,
    maxScroll: 1800,
    canShowFloatingBar: true,
    hasScrolledPastTrigger: true,
  });
  assert.equal(state.visible, true);

  // Micro jitter downward (5px <= 12px hide threshold) -> stays visible
  state = stepSmartScrollReveal(state, {
    currentScrollY: 693,
    maxScroll: 1800,
    canShowFloatingBar: true,
    hasScrolledPastTrigger: true,
  });
  assert.equal(state.visible, true);

  // Deliberate downward scroll (20px > 12px) -> hides
  state = stepSmartScrollReveal(state, {
    currentScrollY: 713,
    maxScroll: 1800,
    canShowFloatingBar: true,
    hasScrolledPastTrigger: true,
  });
  assert.equal(state.visible, false);
});

test('stepSmartScrollReveal guards bottom bounce micro-scroll and resets when detail modal opens', () => {
  let state = { ...INITIAL_SMART_SCROLL_REVEAL_STATE, lastScrollY: 1800, visible: false };

  // Bottom overscroll bounce (-10px < 24px bounce threshold) -> stays hidden
  state = stepSmartScrollReveal(state, {
    currentScrollY: 1790,
    maxScroll: 1800,
    canShowFloatingBar: true,
    hasScrolledPastTrigger: true,
  });
  assert.equal(state.visible, false);

  // Disabled (e.g. product detail active) -> forced hidden
  state = stepSmartScrollReveal(
    { ...state, visible: true },
    {
      currentScrollY: 600,
      maxScroll: 1800,
      canShowFloatingBar: false,
      hasScrolledPastTrigger: true,
    }
  );
  assert.equal(state.visible, false);
});

test('resolveCatalogFilterDockState enforces mutual exclusion with hysteresis when returning to top', () => {
  // At top of page, never docked
  assert.equal(
    resolveCatalogFilterDockState(true, {
      scrollY: 0,
      filterTop: 220,
      filterBottom: 340,
      enterTopThreshold: 12,
      reentryTopThreshold: 48,
    }),
    false,
  );

  // Scrolling down while inline filter bottom still visible -> stays inline
  assert.equal(
    resolveCatalogFilterDockState(false, {
      scrollY: 200,
      filterTop: -40,
      filterBottom: 60,
      enterTopThreshold: 12,
      reentryTopThreshold: 48,
    }),
    false,
  );

  // Inline filter bottom passes threshold -> switches to floating mode
  assert.equal(
    resolveCatalogFilterDockState(false, {
      scrollY: 360,
      filterTop: -110,
      filterBottom: 8,
      enterTopThreshold: 12,
      reentryTopThreshold: 48,
    }),
    true,
  );

  // Scrolling up partially while top of inline filter is still clipped under header -> stays floating
  assert.equal(
    resolveCatalogFilterDockState(true, {
      scrollY: 240,
      filterTop: -12,
      filterBottom: 98,
      enterTopThreshold: 12,
      reentryTopThreshold: 48,
    }),
    true,
  );

  // Page snaps/scrolls up so inline filter top enters clear view -> immediately hands back to inline
  assert.equal(
    resolveCatalogFilterDockState(true, {
      scrollY: 160,
      filterTop: 64,
      filterBottom: 174,
      enterTopThreshold: 12,
      reentryTopThreshold: 48,
    }),
    false,
  );
});

test('computeFilterGlideTarget holds cushion and computes smooth scroll target only when scrolled past inline filter', () => {
  const noGlide = computeFilterGlideTarget({
    scrollY: 12,
    prevHeight: 1600,
    nextHeight: 320,
    inlineFilterTopViewport: 240,
    topOffsetPx: 56,
  });
  assert.equal(noGlide.shouldGlide, false);

  const glideTop = computeFilterGlideTarget({
    scrollY: 720,
    prevHeight: 1900,
    nextHeight: 280,
    inlineFilterTopViewport: -420,
    topOffsetPx: 56,
  });
  assert.equal(glideTop.shouldGlide, true);
  assert.equal(glideTop.targetScrollY, 244);
  assert.equal(glideTop.cushionHeightPx, 1900);

  const glideNearHero = computeFilterGlideTarget({
    scrollY: 320,
    prevHeight: 1400,
    nextHeight: 260,
    inlineFilterTopViewport: -210,
    topOffsetPx: 56,
  });
  assert.equal(glideNearHero.shouldGlide, true);
  assert.equal(glideNearHero.targetScrollY, 0);
});
