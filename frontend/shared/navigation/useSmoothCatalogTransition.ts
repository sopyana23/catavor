import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { computeFilterGlideTarget } from './smartScrollReveal';

export interface SmoothCatalogTransitionOptions {
  resultsStageRef: React.RefObject<HTMLDivElement | null>;
  inlineFilterRef: React.RefObject<HTMLElement | null>;
  isCatalogLoading: boolean;
  resultCount: number;
  filterSignature: string;
  category: string;
  topOffsetPx?: number;
  enabled?: boolean;
}

/**
 * Coordinates smooth 60fps transitions when a catalog search or filter resolves:
 * 1. Holds a brief height cushion while scrolled below the inline toolbar so shrinking
 *    results never slam scrollY to 0 in a single 0ms browser layout frame.
 * 2. Smoothly glides back to frame the inline filter and first matching result.
 * 3. Triggers a subtle CSS entrance (`isSettling`) when new filtered results appear.
 */
export function useSmoothCatalogTransition(options: SmoothCatalogTransitionOptions): {
  isSettling: boolean;
} {
  const {
    resultsStageRef,
    inlineFilterRef,
    isCatalogLoading,
    resultCount,
    filterSignature,
    category,
    topOffsetPx = 56,
    enabled = true,
  } = options;

  const [isSettling, setIsSettling] = useState(false);
  const stableHeightRef = useRef<number>(0);
  const prevSignatureRef = useRef<string>(filterSignature);
  const prevLoadingRef = useRef<boolean>(isCatalogLoading);
  const pendingFilterGlideRef = useRef<boolean>(false);
  const cushionReleaseTimerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const settleFrameRef = useRef<number | null>(null);

  const releaseCushion = useCallback(() => {
    if (cushionReleaseTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(cushionReleaseTimerRef.current);
      cushionReleaseTimerRef.current = null;
    }
    if (resultsStageRef.current) {
      resultsStageRef.current.style.minHeight = '';
    }
  }, [resultsStageRef]);

  useEffect(() => {
    return () => {
      releaseCushion();
      if (settleFrameRef.current !== null) window.cancelAnimationFrame(settleFrameRef.current);
      if (settleTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(settleTimerRef.current);
      }
    };
  }, [releaseCushion]);

  // A detail link can remount the catalog with an unchanged filter signature.
  useEffect(() => {
    if (!enabled || isCatalogLoading || window.history.state?.revealCategory !== category) return;
    const stage = resultsStageRef.current;
    if (!stage) return;
    const frame = requestAnimationFrame(() => {
      if (!stage.isConnected || window.history.state?.revealCategory !== category) return;
      const state = { ...window.history.state };
      delete state.revealCategory;
      window.history.replaceState(state, '');
      window.scrollTo({
        top: window.scrollY + stage.getBoundingClientRect().top - Math.max(96, topOffsetPx),
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [enabled, category, isCatalogLoading, resultCount, resultsStageRef, topOffsetPx]);

  // Cancel any active cushion immediately if the user manually scrolls
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onUserScrollIntent = () => releaseCushion();
    window.addEventListener('wheel', onUserScrollIntent, { passive: true });
    window.addEventListener('touchstart', onUserScrollIntent, { passive: true });
    return () => {
      window.removeEventListener('wheel', onUserScrollIntent);
      window.removeEventListener('touchstart', onUserScrollIntent);
    };
  }, [releaseCushion]);

  // Keep pre-shrink stage height warm while settled, and lock cushion immediately when a new filter begins
  useLayoutEffect(() => {
    const stageEl = resultsStageRef.current;
    if (!stageEl || !enabled) return;

    if (prevSignatureRef.current !== filterSignature) {
      prevSignatureRef.current = filterSignature;
      pendingFilterGlideRef.current = true;
      if (stableHeightRef.current > 0) {
        stageEl.style.minHeight = `${Math.ceil(stableHeightRef.current)}px`;
      }
    }

    if (!isCatalogLoading) {
      if (pendingFilterGlideRef.current) {
        pendingFilterGlideRef.current = false;
        const nextMeasured = stageEl.getBoundingClientRect().height;
        const inlineRect = inlineFilterRef.current?.getBoundingClientRect();
        const scrollY =
          typeof window !== 'undefined'
            ? Math.max(0, window.scrollY || document.documentElement.scrollTop || 0)
            : 0;

        const decision = computeFilterGlideTarget({
          scrollY,
          prevHeight: stableHeightRef.current,
          nextHeight: nextMeasured,
          inlineFilterTopViewport: inlineRect ? inlineRect.top : null,
          topOffsetPx,
        });

        if (decision.shouldGlide && typeof window !== 'undefined') {
          if (decision.cushionHeightPx > 0) {
            stageEl.style.minHeight = `${decision.cushionHeightPx}px`;
          }
          const reducedMotion =
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          window.scrollTo({
            top: decision.targetScrollY,
            behavior: reducedMotion ? 'auto' : 'smooth',
          });
          if (cushionReleaseTimerRef.current !== null) {
            window.clearTimeout(cushionReleaseTimerRef.current);
          }
          cushionReleaseTimerRef.current = window.setTimeout(
            releaseCushion,
            reducedMotion ? 60 : 420,
          );
          if ('onscrollend' in window) {
            window.addEventListener('scrollend', releaseCushion, { once: true });
          }
        } else {
          releaseCushion();
        }

        // Subtle entrance settle animation on freshly filtered results
        if (typeof window !== 'undefined') {
          if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
        if (settleFrameRef.current !== null) window.cancelAnimationFrame(settleFrameRef.current);
        settleFrameRef.current = window.requestAnimationFrame(() => {
          settleFrameRef.current = null;
          setIsSettling(true);
          settleTimerRef.current = window.setTimeout(() => setIsSettling(false), 260);
        });
        }
      }

      // Update warm stable height after transition
      if (!stageEl.style.minHeight) {
        stableHeightRef.current = stageEl.getBoundingClientRect().height;
      }
    }

    prevLoadingRef.current = isCatalogLoading;
  }, [releaseCushion, resultsStageRef, inlineFilterRef, enabled, filterSignature, isCatalogLoading, resultCount, topOffsetPx]);

  return { isSettling };
}
