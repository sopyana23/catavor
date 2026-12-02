import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INITIAL_SMART_SCROLL_REVEAL_STATE,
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
