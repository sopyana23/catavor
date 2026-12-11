import React, { useCallback, useEffect, useMemo } from 'react';
import { ChevronLeft } from 'lucide-react';
import '../styles/publicLanding.css';
import { SharedBackToTopButton } from '../../../shared/navigation/SharedBackToTopButton';
import {
  PUBLIC_LANDING_POLICY_LABELS,
  PUBLIC_LANDING_POLICY_TABS,
  usePublicLandingData,
} from '../../../shared/platform/usePublicLandingData';
import type { PublicStorefrontRouteMatch } from '../../../shared/storefront/publicStorefrontRoute';
import { lazyWithRetry } from '../../../shared/feedback/lazyWithRetry';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { TabletAppInitializingGate } from '../components/TabletAppShellGates';
import type { PolicyKey } from '../components/TabletPoliciesView';
import { initGoogleAnalytics, trackPageView } from '../utils/googleAnalytics';

const TabletPublicLanding = lazyWithRetry(() =>
  import('../components/TabletPublicLanding').then((m) => ({
    default: m.TabletPublicLanding,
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
const TabletPoliciesView = lazyWithRetry(() =>
  import('../components/TabletPoliciesView').then((m) => ({
    default: m.TabletPoliciesView,
  })),
);

export interface TabletPublicLandingAppProps {
  initialRoute: PublicStorefrontRouteMatch;
  onSwitchToFullWorkspace: () => void;
}

export const TabletPublicLandingApp: React.FC<TabletPublicLandingAppProps> = ({
  initialRoute,
  onSwitchToFullWorkspace,
}) => {
  const handleSyncAnalytics = useCallback((measurementId: string, enabled: boolean) => {
    initGoogleAnalytics(measurementId, enabled);
    trackPageView(window.location.pathname + window.location.search);
  }, []);

  const {
    portalTab,
    setPortalTab,
    platformSettings,
    platformBranding,
    dynamicPlatformLightLogo,
    subscriptionPlans,
    dynamicFaqs,
    handleLandingPlanSelect,
    handlePolicyBack,
    escalateToWorkspace,
  } = usePublicLandingData({
    device: 'tablet',
    initialTab: initialRoute.initialLandingTab,
    onSwitchToFullWorkspace,
    onSyncAnalytics: handleSyncAnalytics,
  });

  useEffect(() => {
    const warmSiblings = () => {
      void import('../components/TabletPublicLanding');
      void import('../../../shared/support/SharedPublicHelpPage');
      void import('../../../shared/platform/SharedPublicAboutContactPage');
      void import('../components/TabletPoliciesView');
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
      <TabletAppInitializingGate
        activeSlug={null}
        currentPath={typeof window !== 'undefined' ? window.location.pathname : '/'}
        isMerchantAdmin={false}
        storeInfo={null}
        storeTheme="navy"
        dynamicPlatformLightLogo={dynamicPlatformLightLogo}
        dynamicPlatformDarkLogo=""
        platformBranding={platformBranding}
      />
    ),
    [dynamicPlatformLightLogo, platformBranding],
  );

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
        handleLandingPlanSelect('free', 'monthly');
      } else {
        window.location.href = targetPath;
      }
    },
    [setPortalTab, escalateToWorkspace, handleLandingPlanSelect],
  );

  const rekberEnabled =
    platformSettings.rekber_enabled !== '0' && platformSettings.rekber_enabled !== 'false';
  const rekberLogoUrl = String(platformSettings.rekber_logo_url || '').trim();
  const rekberPartnerName = String(platformSettings.rekber_partner_name || 'Rekber Syariah').trim();
  const rekberWebsiteUrl = String(
    platformSettings.rekber_website_url || 'https://rekbersyariah.com',
  ).trim();
  const rekberWaNumber =
    String(platformSettings.rekber_wa_number || '62811220227')
      .trim()
      .replace(/\D/g, '') || '62811220227';

  const subpageTitle =
    portalTab === 'help'
      ? 'Pusat Bantuan'
      : portalTab === 'about'
        ? 'Tentang Kami'
        : portalTab === 'contact'
          ? 'Kontak Resmi'
          : PUBLIC_LANDING_POLICY_LABELS[portalTab] || 'Kebijakan Platform';

  return (
    <>
      <React.Suspense fallback={null}>
        <CookieConsentBanner
          settings={platformSettings}
          isAdminView={false}
          isPublicCatalog={false}
        />
      </React.Suspense>

      {portalTab === 'home' ? (
        <ErrorBoundary sectionName="Beranda Platform">
          <React.Suspense fallback={landingGateFallback}>
            <TabletPublicLanding
              rekberEnabled={rekberEnabled}
              rekberLogoUrl={rekberLogoUrl}
              rekberPartnerName={rekberPartnerName}
              rekberWebsiteUrl={rekberWebsiteUrl}
              rekberWaNumber={rekberWaNumber}
              subscriptionPlans={subscriptionPlans}
              platformSettings={platformSettings}
              faqs={dynamicFaqs}
              currentUser={null}
              onSelectStore={(slug) => escalateToWorkspace(`/${slug}`)}
              onOpenLogin={() => setPortalTab('login')}
              onRegister={() => handleLandingPlanSelect('free', 'monthly')}
              onSelectPlan={(plan, billing) => handleLandingPlanSelect(plan, billing || 'monthly')}
            />
          </React.Suspense>
        </ErrorBoundary>
      ) : (
        <div
          className="portal-container"
          style={{
            minHeight: '100vh',
            backgroundColor: '#f8fafc',
            color: '#0f172a',
          }}
        >
          <header
            style={{
              borderBottom: '1px solid #e2e8f0',
              padding: '0.85rem 1.5rem',
              position: 'sticky',
              top: 0,
              zIndex: 50,
              backgroundColor: 'rgba(255, 255, 255, 0.96)',
              WebkitBackdropFilter: 'blur(16px)',
              backdropFilter: 'blur(16px)',
            }}
          >
            <div
              style={{
                maxWidth: '1024px',
                margin: '0 auto',
                display: 'flex',
                alignItems: 'center',
                gap: '0.85rem',
              }}
            >
              <button
                type="button"
                onClick={handlePolicyBack}
                className="btn-portal-secondary"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.5rem 0.9rem',
                  minHeight: '44px',
                  borderRadius: '0.6rem',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                }}
                title="Kembali"
              >
                <ChevronLeft size={18} />
                <span>Kembali ke Beranda</span>
              </button>
              <span style={{ color: '#cbd5e1' }}>|</span>
              <span style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
                {subpageTitle}
              </span>
            </div>
          </header>

          {portalTab === 'help' && (
            <main style={{ padding: '0.5rem 0 3rem 0' }}>
              <ErrorBoundary sectionName="Pusat Bantuan">
                <React.Suspense fallback={landingGateFallback}>
                  <SharedPublicHelpPage
                    formFactor="tablet"
                    platformSettings={platformSettings}
                    faqs={dynamicFaqs}
                    onNavigate={handleSubpageNavigate}
                  />
                </React.Suspense>
              </ErrorBoundary>
            </main>
          )}

          {(portalTab === 'about' || portalTab === 'contact') && (
            <main style={{ padding: '0.5rem 0 3rem 0' }}>
              <ErrorBoundary sectionName={portalTab === 'contact' ? 'Kontak Resmi' : 'Tentang Kami'}>
                <React.Suspense fallback={landingGateFallback}>
                  <SharedPublicAboutContactPage
                    mode={portalTab === 'contact' ? 'contact' : 'about'}
                    formFactor="tablet"
                    platformSettings={platformSettings}
                    onNavigate={handleSubpageNavigate}
                  />
                </React.Suspense>
              </ErrorBoundary>
            </main>
          )}

          {PUBLIC_LANDING_POLICY_TABS.has(portalTab) && (
            <main style={{ padding: '1rem 0 3rem 0' }}>
              <ErrorBoundary sectionName="Kebijakan Platform">
                <React.Suspense fallback={landingGateFallback}>
                  <TabletPoliciesView
                    initialKey={portalTab as PolicyKey}
                    onOpenHelpdesk={() => setPortalTab('login')}
                    onSelectKey={(nextKey) => setPortalTab(nextKey)}
                  />
                </React.Suspense>
              </ErrorBoundary>
            </main>
          )}
        </div>
      )}

      <SharedBackToTopButton formFactor="tablet" />
    </>
  );
};

export default TabletPublicLandingApp;
