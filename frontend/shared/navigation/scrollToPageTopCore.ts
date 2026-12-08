export interface ScrollPageToTopOptions {
  /** Extra scrollable elements to reset alongside window/document/main panes. */
  containers?: Array<HTMLElement | null | undefined>;
  /** Schedule rAF follow-ups so lazy Suspense mounts cannot push scroll down. Defaults to true. */
  followUpRaf?: boolean;
  /** Skip scrolling if window.location.hash points to an in-page anchor. Defaults to false. */
  respectHash?: boolean;
}

function isScrollableElement(el: HTMLElement): boolean {
  if (el.hasAttribute('data-preserve-scroll')) return false;
  if (el.closest('[role="dialog"], [aria-modal="true"], aside')) return false;
  if (el.scrollTop > 0 || el.scrollLeft > 0) return true;
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const style = window.getComputedStyle(el);
    const overflowY = style.overflowY;
    if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') {
      return el.scrollHeight > el.clientHeight;
    }
  }
  return false;
}

function resetElementScroll(el: HTMLElement | null | undefined): void {
  if (!el) return;
  try {
    if (typeof el.scrollTo === 'function') {
      el.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    }
  } catch {
    // Fallback for environments where ScrollBehavior 'instant' is unsupported
  }
  el.scrollTop = 0;
  el.scrollLeft = 0;
}

/**
 * Resets viewport and primary page scroll containers immediately to the top (0, 0).
 * Returns a cleanup callback that cancels any scheduled follow-up animation frame.
 */
export function scrollPageToTop(options: ScrollPageToTopOptions = {}): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }
  if (options.respectHash && window.location.hash && window.location.hash.length > 1) {
    return () => {};
  }

  const applyReset = () => {
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    } catch {
      window.scrollTo(0, 0);
    }
    if (document.documentElement) {
      document.documentElement.scrollTop = 0;
      document.documentElement.scrollLeft = 0;
    }
    if (document.body) {
      document.body.scrollTop = 0;
      document.body.scrollLeft = 0;
    }

    const explicitContainers = options.containers || [];
    for (const container of explicitContainers) {
      resetElementScroll(container);
    }

    const selectors = [
      '[data-page-scroll-container="true"]',
      '#root',
      'main',
      'main > div',
    ];
    const seen = new Set<HTMLElement>();
    for (const selector of selectors) {
      const nodes = document.querySelectorAll<HTMLElement>(selector);
      nodes.forEach((node) => {
        if (seen.has(node)) return;
        seen.add(node);
        if (node.hasAttribute('data-page-scroll-container') || isScrollableElement(node)) {
          resetElementScroll(node);
        }
      });
    }
  };

  applyReset();

  if (options.followUpRaf === false || typeof window.requestAnimationFrame !== 'function') {
    return () => {};
  }

  let secondRafId: number | null = null;
  const firstRafId = window.requestAnimationFrame(() => {
    applyReset();
    secondRafId = window.requestAnimationFrame(() => {
      applyReset();
    });
  });

  return () => {
    if (typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(firstRafId);
      if (secondRafId !== null) {
        window.cancelAnimationFrame(secondRafId);
      }
    }
  };
}
