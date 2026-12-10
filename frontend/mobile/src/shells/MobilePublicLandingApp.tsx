import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, HelpCircle, Menu, X } from 'lucide-react';
import '../styles/publicLanding.css';
import { SharedBackToTopButton } from '../../../shared/navigation/SharedBackToTopButton';
import { scrollToStickyAnchor } from '../../../shared/navigation/scrollAnchor';
import {
  PUBLIC_LANDING_POLICY_LABELS,
  PUBLIC_LANDING_POLICY_TABS,
  sanitizePublicRekberHref,
  usePublicLandingData,
} from '../../../shared/platform/usePublicLandingData';
import type { PublicStorefrontRouteMatch } from '../../../shared/storefront/publicStorefrontRoute';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { MobileSplashGate } from '../components/mobile/MobileSplashGate';
import type { PolicyKey } from '../components/MobilePoliciesView';
import { initGoogleAnalytics, trackPageView } from '../utils/googleAnalytics';
import { useModalBackHandler } from '../utils/navigation';

const MobileLandingHomeView = React.lazy(() =>
  import('../components/mobile/MobileLandingHomeView').then((m) => ({
    default: m.MobileLandingHomeView,
  })),
);
const CookieConsentBanner = React.lazy(() =>
  import('../../../shared/monetization/CookieConsentBanner').then((m) => ({
    default: m.CookieConsentBanner,
  })),
);
const SharedPublicHelpPage = React.lazy(() =>
  import('../../../shared/support/SharedPublicHelpPage').then((m) => ({
    default: m.SharedPublicHelpPage,
  })),
);
const SharedPublicAboutContactPage = React.lazy(() =>
  import('../../../shared/platform/SharedPublicAboutContactPage').then((m) => ({
    default: m.SharedPublicAboutContactPage,
  })),
);
const MobilePoliciesView = React.lazy(() => import('../components/MobilePoliciesView'));

export interface MobilePublicLandingAppProps {
  initialRoute: PublicStorefrontRouteMatch;
  onSwitchToFullWorkspace: () => void;
}

export const MobilePublicLandingApp: React.FC<MobilePublicLandingAppProps> = ({
  initialRoute,
  onSwitchToFullWorkspace,
}) => {
  const [showMobilePortalMenu, setShowMobilePortalMenu] = useState(false);

  useModalBackHandler({
    isOpen: showMobilePortalMenu,
    onClose: () => setShowMobilePortalMenu(false),
    modalId: 'mobile_public_landing_drawer',
  });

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

          {portalTab === 'home' && showMobilePortalMenu && (
            <nav
              aria-label="Navigasi Halaman Mobile"
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                zIndex: 95,
                borderTop: '1px solid #e2e8f0',
                backgroundColor: 'rgba(255, 255, 255, 0.98)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                padding: '0.5rem 1.125rem 1rem',
                maxHeight: 'calc(100dvh - 60px)',
                overflowY: 'auto',
                overscrollBehavior: 'contain',
                boxShadow: '0 14px 28px -8px rgba(15, 23, 42, 0.14)',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {[
                  { id: 'catalog-types-mobile', label: 'Tipe Katalog' },
                  { id: 'features-mobile', label: 'Keunggulan' },
                  { id: 'steps-mobile', label: 'Cara Kerja' },
                  ...(platformSettings.rekber_enabled !== '0' &&
                  platformSettings.rekber_enabled !== 'false'
                    ? [{ id: 'escrow-partner-mobile', label: 'Transaksi Aman' }]
                    : []),
                  { id: 'pricing-mobile', label: 'Paket & Harga' },
                  { id: 'faq-mobile', label: 'FAQ' },
                ].map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      setShowMobilePortalMenu(false);
                      requestAnimationFrame(() => {
                        scrollToStickyAnchor({
                          sectionId: item.id,
                          headerSelectorOrEl: '.portal-mobile-header',
                          breathingGapPx: 20,
                        });
                      });
                    }}
                    style={{
                      minHeight: '44px',
                      padding: '0.5rem 0.25rem',
                      borderBottom: '1px solid #f1f5f9',
                      color: '#0f172a',
                      fontSize: '0.86rem',
                      fontWeight: 600,
                      textDecoration: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      boxSizing: 'border-box',
                    }}
                  >
                    <span>{item.label}</span>
                    <ChevronRight size={15} style={{ color: '#94a3b8', flexShrink: 0 }} />
                  </a>
                ))}
                <a
                  href="/bantuan"
                  onClick={(e) => {
                    e.preventDefault();
                    setShowMobilePortalMenu(false);
                    setPortalTab('help');
                  }}
                  style={{
                    minHeight: '44px',
                    padding: '0.5rem 0.25rem',
                    color: '#2563eb',
                    fontSize: '0.86rem',
                    fontWeight: 700,
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    boxSizing: 'border-box',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                    <HelpCircle size={15} />
                    <span>Pusat Bantuan</span>
                  </span>
                  <ChevronRight size={15} style={{ color: '#60a5fa', flexShrink: 0 }} />
                </a>
              </div>
              <div
                style={{
                  marginTop: '0.75rem',
                  paddingTop: '0.75rem',
                  borderTop: '1px solid #e2e8f0',
                  display: 'grid',
                  gridTemplateColumns: 'auto minmax(0, 1fr)',
                  gap: '0.6rem',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setShowMobilePortalMenu(false);
                    setPortalTab('login');
                  }}
                  style={{
                    minHeight: '44px',
                    padding: '0 1.15rem',
                    borderRadius: '0.55rem',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    color: '#0f172a',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                  }}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  className="btn-portal-primary"
                  onClick={() => {
                    setShowMobilePortalMenu(false);
                    handleLandingPlanSelect('free');
                  }}
                  style={{
                    minHeight: '44px',
                    padding: '0 0.9rem',
                    borderRadius: '0.55rem',
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    whiteSpace: 'nowrap',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                    cursor: 'pointer',
                  }}
                >
                  <span>Buat Katalog Gratis</span>
                  <ArrowRight size={14} style={{ flexShrink: 0 }} />
                </button>
              </div>
            </nav>
          )}
        </header>

        {portalTab === 'home' && (
          <React.Suspense fallback={landingSplashFallback}>
            <MobileLandingHomeView ctx={landingCtx} />
          </React.Suspense>
        )}

        {portalTab === 'help' && (
          <React.Suspense fallback={landingSplashFallback}>
            <SharedPublicHelpPage
              formFactor="mobile"
              platformSettings={platformSettings}
              faqs={dynamicFaqs}
              onNavigate={handleSubpageNavigate}
            />
          </React.Suspense>
        )}

        {(portalTab === 'about' || portalTab === 'contact') && (
          <React.Suspense fallback={landingSplashFallback}>
            <SharedPublicAboutContactPage
              mode={portalTab === 'contact' ? 'contact' : 'about'}
              formFactor="mobile"
              platformSettings={platformSettings}
              onNavigate={handleSubpageNavigate}
            />
          </React.Suspense>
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
