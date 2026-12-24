import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { computeSafeBackToTopLayout } from './backToTopPosition';

export interface SharedBackToTopButtonProps {
  formFactor: 'desktop' | 'tablet' | 'mobile';
  visibleWhen?: boolean;
  showScrollThresholdPx?: number;
  baseBottomPx?: number;
}

const FIXED_TRANSITION =
  'transform 0.24s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s ease, bottom 0.28s cubic-bezier(0.16, 1, 0.3, 1)';
const DOCKED_TRANSITION =
  'transform 0.24s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s ease';

function findDockBoundaryRect(
  viewportWidth: number,
  buttonWidth: number,
  rightPx: number,
  gap: number,
): { top: number; left: number; right: number } | null {
  if (typeof document === 'undefined') return null;
  const candidates: Element[] = [];
  const promoEl = document.querySelector('[data-testid="storefront-free-promo-banner"]');
  if (promoEl) candidates.push(promoEl);
  const storefrontFooterEl = document.querySelector('.catavor-storefront-footer');
  if (storefrontFooterEl) candidates.push(storefrontFooterEl);

  if (candidates.length === 0) {
    const footers = document.querySelectorAll('footer');
    for (let i = footers.length - 1; i >= 0; i -= 1) {
      const el = footers[i];
      if (!el.closest('[role="dialog"], article, .catavor-product-card')) {
        candidates.push(el);
        break;
      }
    }
  }

  const buttonRight = viewportWidth - rightPx;
  const buttonLeft = buttonRight - buttonWidth;

  let topmost: { top: number; left: number; right: number } | null = null;
  for (const el of candidates) {
    const style = window.getComputedStyle(el);
    if (style.position === 'fixed' || style.display === 'none' || style.visibility === 'hidden') {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0 || rect.width <= 0) continue;
    // Only dock on elements that horizontally share the button's column; on ultra-wide
    // monitors with centered containers, skip narrower banners so the FAB stays calm
    // in the bottom-right corner instead of floating awkwardly in empty side space.
    if (rect.right <= buttonLeft - gap || rect.left >= buttonRight + gap) {
      continue;
    }
    if (topmost === null || rect.top < topmost.top) {
      topmost = { top: rect.top, left: rect.left, right: rect.right };
    }
  }
  return topmost;
}

/**
 * Floating bottom-right Back-to-Top button sized natively per form-factor
 * with dynamic clearance above sticky bottom bars, Cookie Consent, and
 * lag-free 1:1 scroll docking above the Free Promo Banner or page Footer.
 */
export const SharedBackToTopButton: React.FC<SharedBackToTopButtonProps> = ({
  formFactor,
  visibleWhen = true,
  showScrollThresholdPx,
  baseBottomPx,
}) => {
  const threshold = showScrollThresholdPx ?? (formFactor === 'mobile' ? 280 : 320);
  const resolvedBaseBottom = baseBottomPx ?? (formFactor === 'mobile' ? 20 : 24);
  const rightPx = formFactor === 'desktop' ? 24 : formFactor === 'tablet' ? 16 : 14;
  const dockGapPx = formFactor === 'desktop' ? 16 : 12;
  const isCompactIcon = formFactor === 'mobile' || formFactor === 'tablet';
  const buttonWidth = isCompactIcon ? 44 : 108;

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [isScrolledPast, setIsScrolledPast] = useState(false);

  const measureLayout = useCallback(() => {
    if (typeof window === 'undefined') return;
    const scrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
    setIsScrolledPast(scrollY > threshold);

    // Match TabletStoreCatalog horizontal container padding (16px mini, 24px wide tablet >= 880px)
    const activeRightPx =
      formFactor === 'tablet' ? (window.innerWidth >= 880 ? 24 : 16) : rightPx;

    const footerEl = document.querySelector('[data-bottom-sticky="true"]') as HTMLElement | null;
    const isFooterScrollHidden = footerEl?.getAttribute('data-scroll-hidden') === 'true';
    let stickyFooterTop: number | null = null;
    if (footerEl && !isFooterScrollHidden) {
      const footerPos = window.getComputedStyle(footerEl).position;
      // Use full offsetHeight for bottom-anchored fixed bars so safe-area-inset-bottom
      // is cleared immediately even on frame 0 of a slide-up animation.
      stickyFooterTop =
        footerPos === 'fixed' && footerEl.offsetHeight > 0
          ? window.innerHeight - footerEl.offsetHeight
          : footerEl.getBoundingClientRect().top;
    }

    const cookieEl = document.querySelector('[role="dialog"][aria-label="Preferensi Cookie dan Analitik"]') as HTMLElement | null;
    const cookieRectRaw = cookieEl ? cookieEl.getBoundingClientRect() : null;
    const cookieBannerRect = cookieRectRaw
      ? { top: cookieRectRaw.top, left: cookieRectRaw.left, right: cookieRectRaw.right }
      : null;

    const layout = computeSafeBackToTopLayout({
      baseBottomPx: resolvedBaseBottom,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      buttonWidth,
      rightPx: activeRightPx,
      stickyFooterTop,
      cookieBannerRect,
      // Best practice per form-factor:
      // - Mobile: keep FAB anchored in bottom-right corner above fixed bars (avoid covering last product card).
      // - Tablet/Desktop: smoothly dock 1:1 above Free Promo Banner or page Footer.
      dockBoundaryRect:
        formFactor === 'mobile'
          ? null
          : findDockBoundaryRect(window.innerWidth, buttonWidth, activeRightPx, dockGapPx),
      dockGapPx,
    });

    const btn = buttonRef.current;
    if (btn) {
      btn.style.right = `${activeRightPx}px`;
      btn.style.transition = layout.isDocked ? DOCKED_TRANSITION : FIXED_TRANSITION;
      btn.style.bottom =
        formFactor === 'mobile' && !layout.isDocked && stickyFooterTop === null && !cookieBannerRect
          ? `calc(${layout.bottomPx}px + env(safe-area-inset-bottom, 0px))`
          : `${layout.bottomPx}px`;
      if (layout.isDocked) {
        btn.setAttribute('data-back-to-top-docked', 'true');
      } else {
        btn.removeAttribute('data-back-to-top-docked');
      }
    }
  }, [formFactor, threshold, resolvedBaseBottom, buttonWidth, rightPx, dockGapPx]);

  useEffect(() => {
    let rafId: number | null = null;
    const onScrollOrResize = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        measureLayout();
      });
    };
    onScrollOrResize();
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('catavor:consent-updated', onScrollOrResize);
    window.addEventListener('catavor:cookie-layout', onScrollOrResize);

    const observer = typeof MutationObserver !== 'undefined' ? new MutationObserver(onScrollOrResize) : null;
    if (observer && document.body) {
      observer.observe(document.body, { childList: true, subtree: false });
    }

    return () => {
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('catavor:consent-updated', onScrollOrResize);
      window.removeEventListener('catavor:cookie-layout', onScrollOrResize);
      observer?.disconnect();
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [measureLayout, visibleWhen]);

  const isVisible = Boolean(visibleWhen && isScrolledPast);
  const heightPx = 44;

  return (
    <button
      ref={buttonRef}
      type="button"
      data-back-to-top={formFactor}
      aria-label="Kembali ke atas halaman"
      title="Kembali ke atas"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      style={{
        position: 'fixed',
        right: `${rightPx}px`,
        bottom: `${resolvedBaseBottom}px`,
        zIndex: 82,
        height: `${heightPx}px`,
        minWidth: `${heightPx}px`,
        width: isCompactIcon ? '44px' : 'auto',
        padding: isCompactIcon ? 0 : '0 0.9rem',
        borderRadius: isCompactIcon ? '0.85rem' : '999px',
        backgroundColor: 'var(--bg-card, #ffffff)',
        border: '1px solid var(--border-light, #cbd5e1)',
        color: 'var(--text-primary, #0f172a)',
        boxShadow: '0 8px 24px rgba(15, 23, 42, 0.16), 0 2px 6px rgba(15, 23, 42, 0.08)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.4rem',
        fontSize: formFactor === 'desktop' ? '0.8rem' : '0.82rem',
        fontWeight: 700,
        cursor: 'pointer',
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateY(0) scale(1)' : 'translateY(14px) scale(0.92)',
        pointerEvents: isVisible ? 'auto' : 'none',
        transition: FIXED_TRANSITION,
      }}
    >
      <ArrowUp size={isCompactIcon ? 18 : 16} style={{ color: 'var(--primary, #2563eb)', flexShrink: 0 }} />
      {!isCompactIcon && <span>Ke Atas</span>}
    </button>
  );
};
