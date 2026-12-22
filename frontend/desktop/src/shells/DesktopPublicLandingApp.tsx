import React, { useCallback, useEffect, useMemo } from 'react';
import { ArrowRight, ChevronLeft } from 'lucide-react';
import '../styles/publicLanding.css';
import { SharedBackToTopButton } from '../../../shared/navigation/SharedBackToTopButton';
import { scrollToStickyAnchor } from '../../../shared/navigation/scrollAnchor';
import {
  PUBLIC_LANDING_POLICY_LABELS,
  PUBLIC_LANDING_POLICY_TABS,
  usePublicLandingData,
} from '../../../shared/platform/usePublicLandingData';
import type { PublicStorefrontRouteMatch } from '../../../shared/storefront/publicStorefrontRoute';
import { lazyWithRetry } from '../../../shared/feedback/lazyWithRetry';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { DesktopLoadingGate } from '../components/DesktopLoadingGate';
import type { PolicyKey } from '../components/PlatformPoliciesView';
import { initGoogleAnalytics } from '../utils/googleAnalytics';

const DesktopLandingHomeView = lazyWithRetry(() =>
  import('../views/DesktopLandingHomeView').then((m) => ({ default: m.DesktopLandingHomeView })),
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
const PlatformPoliciesView = lazyWithRetry(() => import('../components/PlatformPoliciesView'));

export interface DesktopPublicLandingAppProps {
  initialRoute: PublicStorefrontRouteMatch;
  onSwitchToFullWorkspace: () => void;
}

export const DesktopPublicLandingApp: React.FC<DesktopPublicLandingAppProps> = ({
  initialRoute,
  onSwitchToFullWorkspace,
}) => {
  const handleSyncAnalytics = useCallback((measurementId: string, enabled: boolean) => {
    initGoogleAnalytics(measurementId, enabled);
  }, []);

  const {
    portalTab,
    setPortalTab,
    platformSettings,
    platformBranding,
    identity,
    dynamicPlatformLightLogo,
    dynamicPlatformLandingLogo,
    safeRekberHref,
    subscriptionPlans,
    dynamicFaqs,
    expandedFaq,
    setExpandedFaq,
    handleLandingPlanSelect,
    handlePolicyBack,
    escalateToWorkspace,
    getCleanDomain,
  } = usePublicLandingData({
    device: 'desktop',
    initialTab: initialRoute.initialLandingTab,
    onSwitchToFullWorkspace,
    onSyncAnalytics: handleSyncAnalytics,
  });

  useEffect(() => {
    const warmSiblings = () => {
      void import('../views/DesktopLandingHomeView');
      void import('../../../shared/support/SharedPublicHelpPage');
      void import('../../../shared/platform/SharedPublicAboutContactPage');
      void import('../components/PlatformPoliciesView');
    };
    const w = window as any;
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(warmSiblings, { timeout: 1400 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(warmSiblings, 200);
    return () => window.clearTimeout(timer);
  }, []);

  const landingGateFallback = useMemo(
    () => (
      <DesktopLoadingGate
        storeSlug={null}
        settings={{}}
        settingsForm={{}}
        platformBranding={platformBranding}
        dynamicPlatformLightLogo={dynamicPlatformLightLogo}
        getStoreSlug={() => null}
        isMerchantAdmin={false}
      />
    ),
    [platformBranding, dynamicPlatformLightLogo],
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
          overflowX: 'clip',
          color: '#0f172a',
          fontFamily: "'Plus Jakarta Sans', 'Plus Jakarta Sans Fallback', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          position: 'relative',
        }}
      >
        <header
          className="portal-desktop-header"
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 100,
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
          }}
        >
          <div
            className="container header-content"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.85rem 2rem',
              maxWidth: '1280px',
              width: '100%',
              margin: '0 auto',
              boxSizing: 'border-box',
            }}
          >
            {isInfoOrPolicyTab ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                <button
                  type="button"
                  onClick={handlePolicyBack}
                  className="btn-portal-secondary"
                  style={{ padding: '0.55rem 0.85rem', borderRadius: '0.5rem', minHeight: '44px' }}
                  title="Kembali"
                >
                  <ChevronLeft size={18} />
                  <span>Kembali ke Beranda</span>
                </button>
                <span style={{ color: '#cbd5e1' }}>|</span>
                <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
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
              <>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    cursor: 'pointer',
                    width: '180px',
                    minWidth: '180px',
                    height: '42px',
                    flexShrink: 0,
                  }}
                  onClick={() => setPortalTab('home')}
                >
                  {dynamicPlatformLandingLogo ? (
                    <img
                      src={dynamicPlatformLandingLogo}
                      alt={identity.brandName}
                      width={180}
                      height={42}
                      decoding="async"
                      style={{
                        height: '42px',
                        width: 'auto',
                        maxWidth: '180px',
                        objectFit: 'contain',
                        display: 'block',
                      }}
                    />
                  ) : (
                    <span
                      style={{
                        fontSize: '1.45rem',
                        lineHeight: '42px',
                        fontWeight: 900,
                        color: '#0f172a',
                        letterSpacing: '-0.02em',
                      }}
                    >
                      {identity.brandName}
                    </span>
                  )}
                </div>

                <nav
                  className="portal-desktop-nav"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                >
                  {[
                    { id: 'catalog-types', label: 'Tipe Katalog' },
                    { id: 'features-section', label: 'Keunggulan' },
                    { id: 'steps-section', label: 'Cara Kerja' },
                    ...(platformSettings.rekber_enabled !== '0' &&
                    platformSettings.rekber_enabled !== 'false'
                      ? [{ id: 'escrow-partner', label: 'Transaksi Aman' }]
                      : []),
                    { id: 'pricing-desktop', label: 'Paket & Harga' },
                    { id: 'faq-section', label: 'FAQ' },
                  ].map((navItem) => (
                    <a
                      key={navItem.id}
                      href={`#${navItem.id}`}
                      className="portal-nav-link"
                      onClick={(e) => {
                        e.preventDefault();
                        scrollToStickyAnchor({
                          sectionId: navItem.id,
                          headerSelectorOrEl: '.portal-desktop-header',
                          breathingGapPx: 24,
                        });
                      }}
                    >
                      {navItem.label}
                    </a>
                  ))}
                </nav>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => setPortalTab('login')}
                    className="portal-nav-link"
                    style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    className="btn-portal-primary"
                    onClick={() => handleLandingPlanSelect('free')}
                  >
                    <span>Buat Katalog — Gratis</span>
                    <ArrowRight size={16} />
                  </button>
                </div>
              </>
            )}
          </div>
        </header>

        {portalTab === 'home' && (
          <ErrorBoundary sectionName="Beranda Platform">
            <React.Suspense fallback={landingGateFallback}>
              <DesktopLandingHomeView
                desktopIdentity={identity}
                dynamicFaqs={dynamicFaqs}
                dynamicPlatformLightLogo={dynamicPlatformLightLogo}
                expandedFaq={expandedFaq}
                getCleanDomain={getCleanDomain}
                handleLandingPlanSelect={handleLandingPlanSelect}
                platformSettings={platformSettings}
                safeRekberHref={safeRekberHref}
                setExpandedFaq={setExpandedFaq}
                setPortalTab={setPortalTab}
                subscriptionPlans={subscriptionPlans}
              />
            </React.Suspense>
          </ErrorBoundary>
        )}

        {portalTab === 'help' && (
          <ErrorBoundary sectionName="Pusat Bantuan">
            <React.Suspense fallback={landingGateFallback}>
              <SharedPublicHelpPage
                formFactor="desktop"
                platformSettings={platformSettings}
                faqs={dynamicFaqs}
                onNavigate={handleSubpageNavigate}
              />
            </React.Suspense>
          </ErrorBoundary>
        )}

        {(portalTab === 'about' || portalTab === 'contact') && (
          <ErrorBoundary sectionName={portalTab === 'contact' ? 'Kontak Resmi' : 'Tentang Kami'}>
            <React.Suspense fallback={landingGateFallback}>
              <SharedPublicAboutContactPage
                mode={portalTab === 'contact' ? 'contact' : 'about'}
                formFactor="desktop"
                platformSettings={platformSettings}
                onNavigate={handleSubpageNavigate}
              />
            </React.Suspense>
          </ErrorBoundary>
        )}

        {PUBLIC_LANDING_POLICY_TABS.has(portalTab) && (
          <div style={{ maxWidth: '1280px', width: '100%', margin: '0 auto', padding: '1.5rem 2rem 4rem 2rem', boxSizing: 'border-box' }}>
            <ErrorBoundary sectionName="Kebijakan Platform">
              <React.Suspense fallback={landingGateFallback}>
                <PlatformPoliciesView
                  initialKey={portalTab as PolicyKey}
                  onBack={handlePolicyBack}
                  onOpenHelpdesk={() => setPortalTab('login')}
                />
              </React.Suspense>
            </ErrorBoundary>
          </div>
        )}
      </div>

      <SharedBackToTopButton formFactor="desktop" />
    </>
  );
};

export default DesktopPublicLandingApp;
