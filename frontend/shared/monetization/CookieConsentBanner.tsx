import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import {
  type CookieConsentChoice,
  getStoredConsent,
  isPublicCatalogAdAllowed,
  isRestrictedAdRoute,
  setStoredConsent,
} from './adsenseRuntime';
import { computeCookieBannerLayout } from './cookieBannerLayout';

export interface CookieConsentBannerProps {
  settings?: Record<string, any> | null;
  storePlan?: string | null;
  isAdminView?: boolean;
  isPublicCatalog?: boolean;
  itemCount?: number | null;
  isSuspended?: boolean;
  dormancyStatus?: string | null;
  isBlacklisted?: boolean;
  isDark?: boolean;
  onChoiceSaved?: (choice: CookieConsentChoice) => void;
}

export const CookieConsentBanner: React.FC<CookieConsentBannerProps> = ({
  settings,
  storePlan,
  isAdminView = false,
  isPublicCatalog = false,
  itemCount,
  isSuspended = false,
  dormancyStatus,
  isBlacklisted = false,
  isDark = false,
  onChoiceSaved,
}) => {
  const [choice, setChoice] = useState<CookieConsentChoice | null>(() => getStoredConsent());
  const [bannerHeight, setBannerHeight] = useState<number>(152);
  const [stickyFooterTop, setStickyFooterTop] = useState<number | null>(null);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const bannerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sync = () => setChoice(getStoredConsent());
    window.addEventListener('catavor:consent-updated', sync);
    return () => window.removeEventListener('catavor:consent-updated', sync);
  }, []);

  const effectiveSettings =
    settings && Object.keys(settings).length > 0
      ? settings
      : typeof window !== 'undefined'
        ? (window as unknown as Record<string, any>).__catavorPlatformSettings
        : null;
  const adsOn = effectiveSettings?.ads_enabled === '1' || effectiveSettings?.ads_enabled === 'true';
  const gaOn = effectiveSettings?.ga_enabled === '1' || effectiveSettings?.ga_enabled === 'true';
  const adsAllowedHere =
    adsOn &&
    isPublicCatalogAdAllowed({
      storePlan,
      isAdminView,
      isPublicCatalog,
      itemCount,
      isSuspended,
      dormancyStatus,
      isBlacklisted,
    });

  const restrictedRoute = typeof window !== 'undefined' && isRestrictedAdRoute(window.location.pathname);
  const shouldRender = Boolean((adsAllowedHere || gaOn) && choice === null && !isAdminView && !restrictedRoute);

  const measureBannerAndViewport = useCallback(() => {
    if (typeof window === 'undefined') return;
    setViewportSize({ width: window.innerWidth, height: window.innerHeight });

    const el = bannerRef.current;
    if (el) {
      const measured = Math.ceil(el.getBoundingClientRect().height);
      if (measured > 0) {
        setBannerHeight((prev) => (prev !== measured ? measured : prev));
      }
    }

    const footerSticky = document.querySelector('[data-bottom-sticky="true"]') as HTMLElement | null;
    const nextStickyTop = footerSticky ? Math.round(footerSticky.getBoundingClientRect().top) : null;
    setStickyFooterTop((prev) => (prev !== nextStickyTop ? nextStickyTop : prev));
  }, []);

  useEffect(() => {
    if (!shouldRender || typeof window === 'undefined') return;
    measureBannerAndViewport();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && bannerRef.current
        ? new ResizeObserver(() => measureBannerAndViewport())
        : null;
    if (resizeObserver && bannerRef.current) {
      resizeObserver.observe(bannerRef.current);
    }

    const domObserver =
      typeof MutationObserver !== 'undefined' ? new MutationObserver(() => measureBannerAndViewport()) : null;
    if (domObserver && document.body) {
      domObserver.observe(document.body, { childList: true, subtree: false });
    }

    window.addEventListener('resize', measureBannerAndViewport);
    return () => {
      window.removeEventListener('resize', measureBannerAndViewport);
      resizeObserver?.disconnect();
      domObserver?.disconnect();
    };
  }, [shouldRender, measureBannerAndViewport]);

  const layout = useMemo(
    () =>
      computeCookieBannerLayout({
        viewportWidth: viewportSize.width,
        viewportHeight: viewportSize.height,
        bannerHeight,
        stickyFooterTop,
      }),
    [viewportSize.width, viewportSize.height, bannerHeight, stickyFooterTop]
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!shouldRender || layout.bodyPaddingBottomPx <= 0) {
      window.dispatchEvent(new Event('catavor:cookie-layout'));
      return;
    }

    const prevInlinePaddingBottom = document.body.style.paddingBottom;
    const existingComputedPx = parseFloat(window.getComputedStyle(document.body).paddingBottom || '0') || 0;
    const targetPaddingPx = Math.max(existingComputedPx, layout.bodyPaddingBottomPx);
    document.body.style.paddingBottom = `${targetPaddingPx}px`;
    window.dispatchEvent(new Event('catavor:cookie-layout'));

    return () => {
      document.body.style.paddingBottom = prevInlinePaddingBottom;
      window.dispatchEvent(new Event('catavor:cookie-layout'));
    };
  }, [shouldRender, layout.bodyPaddingBottomPx, layout.bottomPx]);

  if (!shouldRender) {
    return null;
  }

  const handleChoose = (next: CookieConsentChoice) => {
    setStoredConsent(next);
    setChoice(next);
    if (onChoiceSaved) onChoiceSaved(next);
  };

  const bg = isDark ? '#0f172a' : '#ffffff';
  const border = isDark ? '1px solid rgba(148, 163, 184, 0.28)' : '1px solid #cbd5e1';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#cbd5e1' : '#475569';

  return (
    <div
      ref={bannerRef}
      role="dialog"
      aria-label="Preferensi Cookie dan Analitik"
      data-cookie-anchor={layout.anchor}
      style={{
        position: 'fixed',
        bottom: `${layout.bottomPx}px`,
        left: layout.leftStyle,
        transform: layout.transformStyle,
        width: layout.widthStyle,
        maxWidth: `${layout.maxWidthPx}px`,
        backgroundColor: bg,
        border,
        borderRadius: '0.85rem',
        boxShadow: isDark
          ? '0 18px 40px rgba(0, 0, 0, 0.55)'
          : '0 14px 36px rgba(15, 23, 42, 0.14)',
        padding: layout.isCompactMobile ? '0.8rem 0.9rem' : '0.9rem 1.05rem',
        zIndex: 9990,
        display: 'flex',
        flexDirection: 'column',
        gap: layout.isCompactMobile ? '0.6rem' : '0.7rem',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
        <div
          style={{
            width: '34px',
            height: '34px',
            borderRadius: '0.6rem',
            backgroundColor: isDark ? 'rgba(56, 189, 248, 0.14)' : '#eff6ff',
            color: isDark ? '#38bdf8' : '#1d4ed8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <ShieldCheck size={18} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 700, color: textPrimary, marginBottom: '0.2rem' }}>
            Privasi &amp; Preferensi Cookie
          </div>
          <p style={{ margin: 0, fontSize: '0.74rem', lineHeight: 1.45, color: textSecondary }}>
            Catavor menggunakan cookie esensial agar layanan berjalan aman serta cookie analitik dan penayangan iklan yang relevan di etalase paket gratis.
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'flex-end' }}>
        <button
          type="button"
          onClick={() => handleChoose('essential_only')}
          style={{
            minHeight: '44px',
            padding: '0.5rem 0.85rem',
            borderRadius: '0.6rem',
            border: isDark ? '1px solid rgba(148, 163, 184, 0.32)' : '1px solid #cbd5e1',
            backgroundColor: isDark ? 'rgba(30, 41, 59, 0.8)' : '#f8fafc',
            color: textPrimary,
            fontSize: '0.75rem',
            fontWeight: 600,
            cursor: 'pointer',
            flex: layout.isCompactMobile ? '1 1 140px' : undefined,
          }}
        >
          Hanya Cookie Esensial
        </button>
        <button
          type="button"
          onClick={() => handleChoose('accepted')}
          style={{
            minHeight: '44px',
            padding: '0.5rem 0.95rem',
            borderRadius: '0.6rem',
            border: 'none',
            backgroundColor: '#1d4ed8',
            color: '#ffffff',
            fontSize: '0.75rem',
            fontWeight: 700,
            cursor: 'pointer',
            flex: layout.isCompactMobile ? '1 1 120px' : undefined,
          }}
        >
          Terima Semua
        </button>
      </div>
    </div>
  );
};
