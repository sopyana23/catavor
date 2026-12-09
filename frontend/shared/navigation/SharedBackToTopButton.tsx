import React, { useCallback, useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { computeSafeBackToTopBottom } from './backToTopPosition';

export interface SharedBackToTopButtonProps {
  formFactor: 'desktop' | 'tablet' | 'mobile';
  visibleWhen?: boolean;
  showScrollThresholdPx?: number;
  baseBottomPx?: number;
}

/**
 * Floating bottom-right Back-to-Top button sized natively per form-factor
 * with dynamic clearance above sticky bottom bars and the cookie consent banner.
 */
export const SharedBackToTopButton: React.FC<SharedBackToTopButtonProps> = ({
  formFactor,
  visibleWhen = true,
  showScrollThresholdPx,
  baseBottomPx,
}) => {
  const threshold = showScrollThresholdPx ?? (formFactor === 'mobile' ? 280 : 320);
  const resolvedBaseBottom = baseBottomPx ?? (formFactor === 'mobile' ? 20 : 24);
  const rightPx = formFactor === 'desktop' ? 24 : formFactor === 'tablet' ? 20 : 14;
  const buttonWidth = formFactor === 'mobile' ? 44 : 108;

  const [isScrolledPast, setIsScrolledPast] = useState(false);
  const [safeBottomPx, setSafeBottomPx] = useState(resolvedBaseBottom);

  const measureLayout = useCallback(() => {
    if (typeof window === 'undefined') return;
    const scrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
    setIsScrolledPast(scrollY > threshold);

    const footerEl = document.querySelector('[data-bottom-sticky="true"]') as HTMLElement | null;
    const cookieEl = document.querySelector('[role="dialog"][aria-label="Preferensi Cookie dan Analitik"]') as HTMLElement | null;
    const stickyFooterTop = footerEl ? footerEl.getBoundingClientRect().top : null;
    const cookieRectRaw = cookieEl ? cookieEl.getBoundingClientRect() : null;
    const cookieBannerRect = cookieRectRaw
      ? { top: cookieRectRaw.top, left: cookieRectRaw.left, right: cookieRectRaw.right }
      : null;

    setSafeBottomPx(
      computeSafeBackToTopBottom({
        baseBottomPx: resolvedBaseBottom,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        buttonWidth,
        rightPx,
        stickyFooterTop,
        cookieBannerRect,
      })
    );
  }, [threshold, resolvedBaseBottom, buttonWidth, rightPx]);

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

    const observer = typeof MutationObserver !== 'undefined' ? new MutationObserver(measureLayout) : null;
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
  }, [measureLayout]);

  const isVisible = Boolean(visibleWhen && isScrolledPast);
  const isCompactMobile = formFactor === 'mobile';
  const heightPx = formFactor === 'tablet' ? 46 : 44;

  return (
    <button
      type="button"
      data-back-to-top={formFactor}
      aria-label="Kembali ke atas halaman"
      title="Kembali ke atas"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      style={{
        position: 'fixed',
        right: `${rightPx}px`,
        bottom: `${safeBottomPx}px`,
        zIndex: 82,
        height: `${heightPx}px`,
        minWidth: `${heightPx}px`,
        width: isCompactMobile ? '44px' : 'auto',
        padding: isCompactMobile ? 0 : '0 0.9rem',
        borderRadius: isCompactMobile ? '0.85rem' : '999px',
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
        transition: 'transform 0.24s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s ease, bottom 0.22s ease',
      }}
    >
      <ArrowUp size={isCompactMobile ? 18 : 16} style={{ color: 'var(--primary, #2563eb)', flexShrink: 0 }} />
      {!isCompactMobile && <span>Ke Atas</span>}
    </button>
  );
};
