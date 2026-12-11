export interface SmartScrollRevealState {
  visible: boolean;
  lastScrollY: number;
  accumulatedUp: number;
  accumulatedDown: number;
}

export interface SmartScrollRevealInput {
  currentScrollY: number;
  maxScroll: number;
  canShowFloatingBar: boolean;
  hasScrolledPastTrigger: boolean;
  hideDeltaPx?: number;
  revealDeltaPx?: number;
  bounceRevealDeltaPx?: number;
}

export const INITIAL_SMART_SCROLL_REVEAL_STATE: SmartScrollRevealState = {
  visible: false,
  lastScrollY: 0,
  accumulatedUp: 0,
  accumulatedDown: 0,
};

/**
 * Hysteresis state machine for scroll-up floating filter/search bars.
 * Hides while near the top / inline toolbar or scrolling down, and reveals
 * cleanly on a slight upward scroll (ignoring bottom overscroll bounce).
 */
export function stepSmartScrollReveal(
  prev: SmartScrollRevealState,
  input: SmartScrollRevealInput
): SmartScrollRevealState {
  const scrollY = Math.max(0, input.currentScrollY);
  const maxScroll = Math.max(0, input.maxScroll);
  const hideDeltaPx = input.hideDeltaPx ?? 12;
  const revealDeltaPx = input.revealDeltaPx ?? 6;
  const bounceRevealDeltaPx = input.bounceRevealDeltaPx ?? 24;

  if (!input.canShowFloatingBar || !input.hasScrolledPastTrigger || scrollY <= 30) {
    return {
      visible: false,
      lastScrollY: scrollY,
      accumulatedUp: 0,
      accumulatedDown: 0,
    };
  }

  const delta = scrollY - prev.lastScrollY;
  let visible = prev.visible;
  let accumulatedUp = prev.accumulatedUp;
  let accumulatedDown = prev.accumulatedDown;

  if (delta > 0) {
    accumulatedUp = 0;
    accumulatedDown += delta;
    if (accumulatedDown > hideDeltaPx) {
      visible = false;
    }
  } else if (delta < 0) {
    accumulatedDown = 0;
    accumulatedUp += Math.abs(delta);
    const isNearBottomBounce = maxScroll > 48 && scrollY >= maxScroll - 24;
    const threshold = isNearBottomBounce ? bounceRevealDeltaPx : revealDeltaPx;
    if (accumulatedUp > threshold) {
      visible = true;
    }
  }

  return {
    visible,
    lastScrollY: scrollY,
    accumulatedUp,
    accumulatedDown,
  };
}

export interface CatalogFilterDockMetrics {
  scrollY: number;
  filterTop: number;
  filterBottom: number;
  enterTopThreshold: number;
  reentryTopThreshold: number;
}

/**
 * Hysteresis check for switching between the in-flow inline catalog filter and
 * a floating header filter bar without overlapping or displaying both at once.
 */
export function resolveCatalogFilterDockState(
  prevDocked: boolean,
  metrics: CatalogFilterDockMetrics,
): boolean {
  if (metrics.scrollY <= 24) {
    return false;
  }
  if (!prevDocked) {
    return metrics.filterBottom <= metrics.enterTopThreshold;
  }
  return !(metrics.filterTop >= metrics.reentryTopThreshold);
}

/**
 * Smoothly moves keyboard focus and caret position from a collapsing floating
 * search input to the visible inline hero search input without jumping scroll.
 */
export function handoffSearchInputFocus(
  fromInput: HTMLInputElement | null | undefined,
  toInput: HTMLInputElement | null | undefined,
): boolean {
  if (typeof document === 'undefined' || !fromInput || !toInput) {
    return false;
  }
  if (document.activeElement !== fromInput || fromInput === toInput) {
    return false;
  }
  try {
    const caret = fromInput.selectionEnd ?? fromInput.value.length;
    toInput.focus({ preventScroll: true });
    toInput.setSelectionRange(caret, caret);
    return document.activeElement === toInput;
  } catch {
    return false;
  }
}

export interface FilterGlideTargetInput {
  scrollY: number;
  prevHeight: number;
  nextHeight: number;
  inlineFilterTopViewport: number | null;
  topOffsetPx: number;
}

export interface FilterGlideDecision {
  shouldGlide: boolean;
  targetScrollY: number;
  cushionHeightPx: number;
}

/**
 * Computes whether a filter update initiated while scrolled down should
 * smoothly glide back to frame the inline filter & result #1, holding a brief
 * height cushion so the browser does not instantaneously clamp scrollY to 0.
 */
export function computeFilterGlideTarget(input: FilterGlideTargetInput): FilterGlideDecision {
  const scrollY = Math.max(0, input.scrollY);
  if (scrollY <= 36 || input.inlineFilterTopViewport === null) {
    return { shouldGlide: false, targetScrollY: scrollY, cushionHeightPx: 0 };
  }

  const isInlineFilterAboveView = input.inlineFilterTopViewport < input.topOffsetPx - 4;
  if (!isInlineFilterAboveView) {
    return { shouldGlide: false, targetScrollY: scrollY, cushionHeightPx: 0 };
  }

  const rawInlineTop = Math.max(0, Math.round(scrollY + input.inlineFilterTopViewport - input.topOffsetPx));
  const targetScrollY = rawInlineTop <= 96 ? 0 : rawInlineTop;
  const didShrink = input.prevHeight > 0 && input.nextHeight < input.prevHeight - 24;
  const cushionHeightPx = didShrink ? Math.ceil(input.prevHeight) : 0;

  return {
    shouldGlide: true,
    targetScrollY,
    cushionHeightPx,
  };
}
