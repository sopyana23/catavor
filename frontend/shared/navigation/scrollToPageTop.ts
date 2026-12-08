import { useEffect, useRef } from 'react';
import { scrollPageToTop, type ScrollPageToTopOptions } from './scrollToPageTopCore';

export { scrollPageToTop, type ScrollPageToTopOptions };

export interface UseScrollToTopOptions {
  enabled?: boolean;
  skipInitial?: boolean;
  respectHashOnInitial?: boolean;
}

/**
 * Automatically scrolls the page and primary scroll panes to top whenever navigation
 * dependencies change (route, active tab, detail item, sub-view, or wizard step).
 */
export function useScrollToTopOnNavigation(
  deps: ReadonlyArray<unknown>,
  options: UseScrollToTopOptions = {},
): void {
  const { enabled = true, skipInitial = false, respectHashOnInitial = true } = options;
  const isInitialMountRef = useRef(true);

  useEffect(() => {
    const isInitial = isInitialMountRef.current;
    isInitialMountRef.current = false;

    if (!enabled) return;
    if (isInitial && skipInitial) return;

    return scrollPageToTop({
      respectHash: isInitial && respectHashOnInitial,
      followUpRaf: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);
}
