export interface ScrollableContainerMetrics {
  scrollTop: number;
  clientHeight: number;
  scrollHeight: number;
}

export type VerticalScrollDirection = 'up' | 'down' | 'none';

export interface OverlayScrollBlockInput {
  isInsideContainer: boolean;
  direction: VerticalScrollDirection;
  container?: ScrollableContainerMetrics | null;
}

/**
 * Determines whether a touchmove or wheel scroll event must be prevented
 * when a fixed navigation overlay/backdrop is active.
 */
export function shouldBlockOverlayScroll({
  isInsideContainer,
  direction,
  container,
}: OverlayScrollBlockInput): boolean {
  if (!isInsideContainer || !container) {
    return true;
  }

  const canScrollInternally = container.scrollHeight > container.clientHeight + 1;
  if (!canScrollInternally) {
    return true;
  }

  if (direction === 'up' && container.scrollTop <= 0) {
    return true;
  }

  if (
    direction === 'down' &&
    container.scrollTop + container.clientHeight >= container.scrollHeight - 1
  ) {
    return true;
  }

  return false;
}

/**
 * Converts touch finger Y delta (currentY - previousY) into content scroll direction.
 * Swiping down (positive delta) moves scrollTop toward 0 ('up').
 */
export function touchDeltaToScrollDirection(deltaClientY: number): VerticalScrollDirection {
  if (deltaClientY > 0.5) return 'up';
  if (deltaClientY < -0.5) return 'down';
  return 'none';
}

/**
 * Converts WheelEvent deltaY into content scroll direction.
 */
export function wheelDeltaToScrollDirection(deltaY: number): VerticalScrollDirection {
  if (deltaY < -0.5) return 'up';
  if (deltaY > 0.5) return 'down';
  return 'none';
}
