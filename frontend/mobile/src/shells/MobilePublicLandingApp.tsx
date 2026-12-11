import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, Menu, X } from 'lucide-react';
import '../styles/publicLanding.css';
import { SharedBackToTopButton } from '../../../shared/navigation/SharedBackToTopButton';
import { MobileLandingNavOverlay } from '../components/mobile/MobileLandingNavOverlay';
import {
  PUBLIC_LANDING_POLICY_LABELS,
  PUBLIC_LANDING_POLICY_TABS,
  sanitizePublicRekberHref,
  usePublicLandingData,
} from '../../../shared/platform/usePublicLandingData';
import type { PublicStorefrontRouteMatch } from '../../../shared/storefront/publicStorefrontRoute';
import { lazyWithRetry } from '../../../shared/feedback/lazyWithRetry';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { MobileSplashGate } from '../components/mobile/MobileSplashGate';
import type { PolicyKey } from '../components/MobilePoliciesView';
import { initGoogleAnalytics, trackPageView } from '../utils/googleAnalytics';
import { useModalBackHandler } from '../utils/navigation';

const MobileLandingHomeView = lazyWithRetry(() =>
  import('../components/mobile/MobileLandingHomeView').then((m) => ({
    default: m.MobileLandingHomeView,
  })),
);
const CookieConsentBanner = lazyWithRetry(() =>
  import('../../../shared/monetization/CookieConsentBanner').then((m) => ({
    default: m.CookieConsentBanner,
  })),
);
const SharedPublicHelpPage = lazyWithRetry(() =>
  import('../../../shared/support/SharedPublicHelpPage').then((m) => ({
    default: m.SharedPublicHelpPage,
  })),
);
const SharedPublicAboutContactPage = lazyWithRetry(() =>
  import('../../../shared/platform/SharedPublicAboutContactPage').then((m) => ({
    default: m.SharedPublicAboutContactPage,
  })),
);
const MobilePoliciesView = lazyWithRetry(() => import('../components/MobilePoliciesView'));

export interface MobilePublicLandingAppProps {
  initialRoute: PublicStorefrontRouteMatch;
  onSwitchToFullWorkspace: () => void;
}

export const MobilePublicLandingApp: React.FC<MobilePublicLandingAppProps> = ({
  initialRoute,
  onSwitchToFullWorkspace,
}) => {
  const [showMobilePortalMenu, setShowMobilePortalMenu] = useState(false);
  const mobileHeaderRef = useRef<HTMLElement | null>(null);
  const [headerBottomPx, setHeaderBottomPx] = useState(64);

  const handleSyncAnalytics = useCallback((measurementId: string, enabled: boolean) => {
    initGoogleAnalytics(measurementId, enabled);
    trackPageView(window.location.pathname + window.location.search);
  }, []);

  const {
    portalTab,
    setPortalTab,
    platformSettings,
    platformBranding,
    identity,
    dynamicPlatformLightLogo,
    dynamicPlatformLandingLogo,
    subscriptionPlans,
    dynamicFaqs,
    expandedFaq,
    setExpandedFaq,
    landingCategory,
    handleLandingPlanSelect,
    handlePolicyBack,
    escalateToWorkspace,
    getCleanDomain,
  } = usePublicLandingData({
    device: 'mobile',
    initialTab: initialRoute.initialLandingTab,
    onSwitchToFullWorkspace,
    onSyncAnalytics: handleSyncAnalytics,
  });

  useModalBackHandler({
    isOpen: portalTab === 'home' && showMobilePortalMenu,
    onClose: () => setShowMobilePortalMenu(false),
    modalId: 'mobile_public_landing_drawer',
  });

  useEffect(() => {
    const warmSiblings = () => {
      void import('../components/mobile/MobileLandingHomeView');
      void import('../../../shared/support/SharedPublicHelpPage');
      void import('../../../shared/platform/SharedPublicAboutContactPage');
      void import('../components/MobilePoliciesView');
    };
    const w = window as any;
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(warmSiblings, { timeout: 1400 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(warmSiblings, 200);
    return () => window.clearTimeout(timer);
  }, []);

  const landingSplashFallback = useMemo(
    () => (
      <MobileSplashGate
        ctx={{
          activeTab: 'catalog',
          dynamicPlatformLightLogo,
          getStoreSlug: () => null,
          initialGateLogo: null,
          platformBranding,
          settings: {},
          settingsForm: {},
          storeSlug: null,
          themeMode: 'light',
        }}
      />
    ),
    [dynamicPlatformLightLogo, platformBranding],
  );

  const handleSafeExternalRedirect = useCallback((rawUrl?: string) => {
    const safeUrl = sanitizePublicRekberHref(rawUrl);
    window.open(safeUrl, '_blank', 'noopener,noreferrer');
  }, []);

  const landingCtx = useMemo(
    () => ({
      dynamicFaqs,
      expandedFaq,
      getCleanDomain,
      handleLandingPlanSelect,
      handleSafeExternalRedirect,
      landingCategory,
      mobileIdentity: identity,
      platformSettings,
      portalTab,
      resolveSafeRekberHref: sanitizePublicRekberHref,
      setExpandedFaq,
      setPortalTab,
      setShowMobilePortalMenu,
      subscriptionPlans,
    }),
    [
      dynamicFaqs,
      expandedFaq,
      getCleanDomain,
      handleLandingPlanSelect,
      handleSafeExternalRedirect,
      landingCategory,
      identity,
      platformSettings,
      portalTab,
      setExpandedFaq,
      setPortalTab,
      subscriptionPlans,
    ],
  );

  const isInfoOrPolicyTab = portalTab !== 'home';

  useLayoutEffect(() => {
    const syncHeaderBottom = () => {
      const bottom = mobileHeaderRef.current?.getBoundingClientRect().bottom;
      if (typeof bottom === 'number' && bottom > 0) {
        setHeaderBottomPx(Math.round(bottom));
      }
    };
    syncHeaderBottom();
    window.addEventListener('resize', syncHeaderBottom, { passive: true });
    return () => window.removeEventListener('resize', syncHeaderBottom);
  }, [showMobilePortalMenu, isInfoOrPolicyTab, portalTab]);

  const handleSubpageNavigate = useCallback(
    (targetPath: string) => {
      if (targetPath === '/tentang-kami' || targetPath === '/about') setPortalTab('about');
      else if (targetPath === '/kontak' || targetPath === '/contact') setPortalTab('contact');
      else if (targetPath === '/bantuan' || targetPath === '/help') setPortalTab('help');
      else if (targetPath === '/terms') setPortalTab('terms');
      else if (targetPath === '/privacy') setPortalTab('privacy');
      else if (targetPath === '/acceptable-use') setPortalTab('acceptable_use');
      else if (targetPath === '/login' || targetPath === '/forgot-password') {
        escalateToWorkspace(targetPath);
      } else if (targetPath === '/register') {
        handleLandingPlanSelect('free');
      } else {
        window.location.href = targetPath;
      }
    },
    [setPortalTab, escalateToWorkspace, handleLandingPlanSelect],
  );

  return (
    <>
      <React.Suspense fallback={null}>
        <CookieConsentBanner
          settings={platformSettings}
          isAdminView={false}
          isPublicCatalog={false}
        />
      </React.Suspense>

      <div
        className="portal-container"
        style={{
          minHeight: '100vh',
          color: '#0f172a',
          fontFamily: "'Plus Jakarta Sans', sans-serif",
          position: 'relative',
        }}
      >
        <header
          ref={mobileHeaderRef}
          className={`portal-mobile-header${isInfoOrPolicyTab ? ' portal-mobile-header--policy' : ''}`}
        >
          <div className="container">
            {isInfoOrPolicyTab ? (
              <div className="mobile-header-bar" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <button
                  type="button"
                  onClick={handlePolicyBack}
                  className="btn-back-circle btn-back-circle--policy"
                  title="Kembali"
                  style={{ border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a' }}
                >
                  <ChevronLeft size={20} />
                </button>
                <span style={{ color: '#cbd5e1' }}>|</span>
                <span
                  style={{
                    fontSize: '0.92rem',
                    fontWeight: 800,
                    color: '#0f172a',
                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                  }}
                >
                  {portalTab === 'help'
                    ? 'Pusat Bantuan'
                    : portalTab === 'about'
                      ? 'Tentang Kami'
                      : portalTab === 'contact'
                        ? 'Kontak Resmi'
                        : PUBLIC_LANDING_POLICY_LABELS[portalTab] || 'Kebijakan Platform'}
                </span>
              </div>
            ) : (
              <div
                className="mobile-header-bar"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                }}
              >
                <div
                  style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', minWidth: 0, flexShrink: 1 }}
                  onClick={() => {
                    setShowMobilePortalMenu(false);
                    setPortalTab('home');
                  }}
                >
                  {dynamicPlatformLandingLogo ? (
                    <img
                      src={dynamicPlatformLandingLogo}
                      alt={identity.brandName}
                      width={148}
                      height={30}
                      decoding="async"
                      style={{
                        height: '30px',
                        width: 'auto',
                        maxWidth: '148px',
                        objectFit: 'contain',
                        display: 'block',
                      }}
                    />
                  ) : (
                    <span
                      style={{
                        fontSize: '1.22rem',
                        fontWeight: 800,
                        color: '#0f172a',
                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                        letterSpacing: '-0.02em',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {identity.brandName}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMobilePortalMenu(false);
                      setPortalTab('login');
                    }}
                    style={{
                      minHeight: '44px',
                      height: '44px',
                      padding: '0 0.85rem',
                      borderRadius: '0.55rem',
                      border: '1px solid #e2e8f0',
                      backgroundColor: '#f8fafc',
                      color: '#0f172a',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    Masuk
                  </button>
                  <button
                    id="mobile-toggle-portal-nav"
                    type="button"
                    aria-label={showMobilePortalMenu ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
                    aria-expanded={showMobilePortalMenu}
                    onClick={() => setShowMobilePortalMenu((v) => !v)}
                    style={{
                      width: '44px',
                      height: '44px',
                      minWidth: '44px',
                      borderRadius: '0.55rem',
                      border: showMobilePortalMenu ? '1px solid #bfdbfe' : '1px solid transparent',
                      backgroundColor: showMobilePortalMenu ? '#eff6ff' : 'transparent',
                      color: showMobilePortalMenu ? '#2563eb' : '#334155',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                      transition: 'background-color 0.15s ease, color 0.15s ease',
                    }}
                  >
                    {showMobilePortalMenu ? <X size={20} /> : <Menu size={20} />}
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>
        <div className="portal-mobile-header-spacer" aria-hidden="true" />

        <MobileLandingNavOverlay
          isOpen={portalTab === 'home' && showMobilePortalMenu}
          onClose={() => setShowMobilePortalMenu(false)}
          headerBottomPx={headerBottomPx}
          rekberEnabled={platformSettings.rekber_enabled !== '0' && platformSettings.rekber_enabled !== 'false'}
          showGuestAuthActions={true}
          onOpenHelp={() => setPortalTab('help')}
          onOpenLogin={() => setPortalTab('login')}
          onStartFree={() => handleLandingPlanSelect('free')}
        />

        {portalTab === 'home' && (
          <ErrorBoundary sectionName="Beranda Platform">
            <React.Suspense fallback={landingSplashFallback}>
              <MobileLandingHomeView ctx={landingCtx} />
            </React.Suspense>
          </ErrorBoundary>
        )}

        {portalTab === 'help' && (
          <ErrorBoundary sectionName="Pusat Bantuan">
            <React.Suspense fallback={landingSplashFallback}>
              <SharedPublicHelpPage
                formFactor="mobile"
                platformSettings={platformSettings}
                faqs={dynamicFaqs}
                onNavigate={handleSubpageNavigate}
              />
            </React.Suspense>
          </ErrorBoundary>
        )}

        {(portalTab === 'about' || portalTab === 'contact') && (
          <ErrorBoundary sectionName={portalTab === 'contact' ? 'Kontak Resmi' : 'Tentang Kami'}>
            <React.Suspense fallback={landingSplashFallback}>
              <SharedPublicAboutContactPage
                mode={portalTab === 'contact' ? 'contact' : 'about'}
                formFactor="mobile"
                platformSettings={platformSettings}
                onNavigate={handleSubpageNavigate}
              />
            </React.Suspense>
          </ErrorBoundary>
        )}

        {PUBLIC_LANDING_POLICY_TABS.has(portalTab) && (
          <div style={{ maxWidth: '850px', margin: '0 auto', padding: '1rem 0.75rem 4rem 0.75rem' }}>
            <ErrorBoundary sectionName="Kebijakan Platform">
              <React.Suspense fallback={landingSplashFallback}>
                <MobilePoliciesView
                  initialKey={portalTab as PolicyKey}
                  onBack={handlePolicyBack}
                  onOpenHelpdesk={() => setPortalTab('login')}
                />
              </React.Suspense>
            </ErrorBoundary>
          </div>
        )}
      </div>

      <SharedBackToTopButton formFactor="mobile" />
    </>
  );
};

export default MobilePublicLandingApp;
