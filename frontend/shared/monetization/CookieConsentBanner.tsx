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
import {
  resolveCookieBannerCopy,
  resolveCookieBannerSurfaceTokens,
} from './cookieBannerTheme';
import { isOnActiveCustomDomain } from '../custom-domain/hostContext';

export interface CookieConsentBannerProps {
  settings?: Record<string, any> | null;
  storeTitle?: string | null;
  storePlan?: string | null;
  surfaceStyle?: string | null;
  isCustomDomain?: boolean;
  isAdminView?: boolean;
  isPublicCatalog?: boolean;
  isPublicStorefront?: boolean;
  itemCount?: number | null;
  isSuspended?: boolean;
  dormancyStatus?: string | null;
  isBlacklisted?: boolean;
  isDark?: boolean;
  onChoiceSaved?: (choice: CookieConsentChoice) => void;
}

export const CookieConsentBanner: React.FC<CookieConsentBannerProps> = ({
  settings,
  storeTitle,
  storePlan,
  surfaceStyle,
  isCustomDomain,
  isAdminView = false,
  isPublicCatalog = false,
  isPublicStorefront,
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
  const [domSurface, setDomSurface] = useState<string | null>(() =>
    typeof document !== 'undefined'
      ? document.documentElement?.getAttribute('data-surface') || null
      : null,
  );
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

  const isStorefrontSurface = isPublicStorefront ?? isPublicCatalog;

  useEffect(() => {
    if (!isStorefrontSurface || typeof document === 'undefined' || !document.documentElement) return;
    const syncSurface = () => {
      setDomSurface(document.documentElement.getAttribute('data-surface') || null);
    };
    syncSurface();
    if (typeof MutationObserver === 'undefined') return;
    const obs = new MutationObserver(syncSurface);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-surface', 'data-theme'],
    });
    return () => obs.disconnect();
  }, [isStorefrontSurface]);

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

    let cancelled = false;
    let pendingFrame: number | null = null;
    const scheduleMeasure = () => {
      if (cancelled || pendingFrame !== null) return;
      if (typeof window.requestAnimationFrame === 'function') {
        pendingFrame = window.requestAnimationFrame(() => {
          pendingFrame = null;
          if (!cancelled) measureBannerAndViewport();
        });
      } else {
        void Promise.resolve().then(() => {
          if (!cancelled) measureBannerAndViewport();
        });
      }
    };
    scheduleMeasure();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && bannerRef.current
        ? new ResizeObserver(scheduleMeasure)
        : null;
    if (resizeObserver && bannerRef.current) {
      resizeObserver.observe(bannerRef.current);
    }

    const domObserver =
      typeof MutationObserver !== 'undefined' ? new MutationObserver(scheduleMeasure) : null;
    if (domObserver && document.body) {
      domObserver.observe(document.body, { childList: true, subtree: true });
    }

    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('popstate', scheduleMeasure);
    return () => {
      cancelled = true;
      if (pendingFrame !== null && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(pendingFrame);
      }
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('popstate', scheduleMeasure);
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
    [viewportSize.width, viewportSize.height, bannerHeight, stickyFooterTop],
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

  const resolvedCustomDomain =
    isCustomDomain !== undefined ? isCustomDomain : isOnActiveCustomDomain();
  const effectiveStoreTitle =
    storeTitle ||
    (isStorefrontSurface && effectiveSettings?.store_title ? String(effectiveSettings.store_title) : null);
  const effectiveSurfaceStyle =
    surfaceStyle ||
    (isStorefrontSurface && effectiveSettings?.theme_config?.surface_style
      ? String(effectiveSettings.theme_config.surface_style)
      : null) ||
    domSurface;

  const copy = resolveCookieBannerCopy({
    isPublicCatalog: isStorefrontSurface,
    storeTitle: effectiveStoreTitle,
    storePlan,
    isCustomDomain: resolvedCustomDomain,
    adsAllowedHere,
  });

  const surfaceTokens = resolveCookieBannerSurfaceTokens({
    isPublicCatalog: isStorefrontSurface,
    isDark,
    surfaceStyle: effectiveSurfaceStyle,
  });

  return (
    <div
      ref={bannerRef}
      role="dialog"
      aria-label="Preferensi Cookie dan Analitik"
      data-cookie-anchor={layout.anchor}
      data-cookie-branding={copy.brandingMode}
      data-cookie-surface={surfaceTokens.surfaceStyle}
      data-cookie-themed={surfaceTokens.useStorefrontTheme ? 'true' : 'false'}
      style={{
        position: 'fixed',
        bottom: `${layout.bottomPx}px`,
        left: layout.leftStyle,
        transform: layout.transformStyle,
        width: layout.widthStyle,
        maxWidth: `${layout.maxWidthPx}px`,
        backgroundColor: surfaceTokens.backgroundColor,
        backdropFilter: surfaceTokens.backdropFilter,
        WebkitBackdropFilter: surfaceTokens.WebkitBackdropFilter,
        border: surfaceTokens.border,
        borderRadius: surfaceTokens.borderRadius,
        boxShadow: surfaceTokens.boxShadow,
        padding: layout.isCompactMobile ? '0.8rem 0.9rem' : '0.9rem 1.05rem',
        zIndex: 9990,
        display: 'flex',
        flexDirection: 'column',
        gap: layout.isCompactMobile ? '0.6rem' : '0.7rem',
        boxSizing: 'border-box',
        fontFamily: surfaceTokens.fontFamily,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
        <div
          style={{
            width: '34px',
            height: '34px',
            borderRadius: surfaceTokens.iconRadius,
            backgroundColor: surfaceTokens.iconBg,
            color: surfaceTokens.iconColor,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <ShieldCheck size={18} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 700, color: surfaceTokens.textPrimary, marginBottom: '0.2rem' }}>
            {copy.title}
          </div>
          <p style={{ margin: 0, fontSize: '0.74rem', lineHeight: 1.45, color: surfaceTokens.textSecondary }}>
            {copy.body}
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'flex-end' }}>
        <button
          type="button"
          onClick={() => handleChoose('essential_only')}
          style={{
            minHeight: '44px',
            padding: layout.isCompactMobile ? '0.45rem 0.65rem' : '0.5rem 0.85rem',
            borderRadius: surfaceTokens.buttonRadius,
            border: surfaceTokens.secondaryBtnBorder,
            backgroundColor: surfaceTokens.secondaryBtnBg,
            color: surfaceTokens.secondaryBtnColor,
            fontSize: layout.isCompactMobile ? '0.72rem' : '0.75rem',
            fontWeight: 600,
            whiteSpace: 'nowrap',
            cursor: 'pointer',
            flex: layout.isCompactMobile ? '1 1 auto' : undefined,
          }}
        >
          {copy.essentialButtonLabel}
        </button>
        <button
          type="button"
          onClick={() => handleChoose('accepted')}
          style={{
            minHeight: '44px',
            padding: layout.isCompactMobile ? '0.45rem 0.75rem' : '0.5rem 0.95rem',
            borderRadius: surfaceTokens.buttonRadius,
            border: 'none',
            backgroundColor: surfaceTokens.primaryBtnBg,
            color: surfaceTokens.primaryBtnColor,
            fontSize: layout.isCompactMobile ? '0.72rem' : '0.75rem',
            fontWeight: 700,
            whiteSpace: 'nowrap',
            cursor: 'pointer',
            flex: layout.isCompactMobile ? '1 1 auto' : undefined,
          }}
        >
          {copy.acceptAllButtonLabel}
        </button>
      </div>
    </div>
  );
};
