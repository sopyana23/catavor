export interface SmartHeaderScrollState {
  lastScrollY: number;
  accumulatedUp: number;
  accumulatedDown: number;
}

export type SmartHeaderScrollAction = 'none' | 'show' | 'hide';

export interface SmartHeaderScrollInput {
  curY: number;
  maxScroll: number;
  activeTab: string;
  forceShow: boolean;
}

export function createSmartHeaderScrollState(initialScrollY = 0): SmartHeaderScrollState {
  return {
    lastScrollY: Math.max(0, initialScrollY),
    accumulatedUp: 0,
    accumulatedDown: 0,
  };
}

/**
 * Pure scroll-direction state machine for mobile storefront headers.
 * - Ignores sub-1.5px micro-jitter without resetting opposite accumulation.
 * - Uses opposing-direction deadband (>= 5px down / >= 4px up) so thumb tremors never cancel reveal.
 * - Uses a fast 8px upward threshold on Tentang Kami ('about') so even slight upward scrolls reliably reveal the header.
 */
export function stepSmartHeaderScroll(
  state: SmartHeaderScrollState,
  input: SmartHeaderScrollInput,
): SmartHeaderScrollAction {
  const maxScroll = Math.max(0, input.maxScroll);
  // Clamp curY into [0, maxScroll] so iOS/Android rubber-band overscroll never creates fake upward deltas.
  const curY = maxScroll > 0 ? Math.min(Math.max(0, input.curY), maxScroll) : 0;

  if (input.forceShow || maxScroll <= 48) {
    state.accumulatedUp = 0;
    state.accumulatedDown = 0;
    state.lastScrollY = curY;
    return 'show';
  }

  const delta = curY - state.lastScrollY;
  if (Math.abs(delta) < 1.5) {
    return 'none';
  }

  state.lastScrollY = curY;

  if (delta > 0) {
    state.accumulatedDown += delta;
    if (state.accumulatedDown >= 5) {
      state.accumulatedUp = 0;
    }
    if (state.accumulatedDown >= 16) {
      return 'hide';
    }
    return 'none';
  }

  state.accumulatedUp += Math.abs(delta);
  if (state.accumulatedUp >= 4) {
    state.accumulatedDown = 0;
  }

  const quickReveal = input.activeTab === 'about' || input.activeTab === 'admin';
  const isNearBottomBounce = quickReveal
    ? maxScroll > 48 && curY >= maxScroll - 10
    : maxScroll > 48 && curY >= maxScroll - 18;
  const revealThreshold = quickReveal
    ? (isNearBottomBounce ? 14 : 8)
    : (isNearBottomBounce ? 26 : 18);

  if (state.accumulatedUp >= revealThreshold) {
    return 'show';
  }

  return 'none';
}
