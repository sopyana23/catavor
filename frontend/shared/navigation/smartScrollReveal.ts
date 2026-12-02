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
