import React, { startTransition, useCallback, useEffect, useState } from 'react';
import { hasClientSessionMarker } from '../../shared/auth/cookieSession';
import { getCustomDomainMeta } from '../../shared/custom-domain/hostContext';
import {
  resolvePublicStorefrontRoute,
  type PublicStorefrontRouteMatch,
} from '../../shared/storefront/publicStorefrontRoute';
import { lazyWithRetry } from '../../shared/feedback/lazyWithRetry';
import { LightweightBootGate } from '../../shared/theme/LightweightBootGate';
import { StorefrontSkeletonGate } from '../../shared/theme/StorefrontSkeletonGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import type { RichTextareaProps } from './components/LazyRichTextarea';
import { getStoreSlug } from './utils/mobileLightRouteUtils';

export type { RichTextareaProps };

const MobilePublicStorefrontApp = lazyWithRetry(() => import('./shells/MobilePublicStorefrontApp'));
const MobilePublicLandingApp = lazyWithRetry(() => import('./shells/MobilePublicLandingApp'));
const MobilePublicAuthApp = lazyWithRetry(() => import('./shells/MobilePublicAuthApp'));
const MobileFullWorkspaceApp = lazyWithRetry(() => import('./shells/MobileFullWorkspaceApp'));

const POLICY_BOOT_RE = /^\/(terms|privacy|acceptable-use|acceptable_use|prohibited|subscription|transactions|moderation|syarat-ketentuan|kebijakan-privasi|ketentuan-penggunaan|barang-terlarang|ketentuan-langganan|langganan|pedoman-transaksi|standar-moderasi|policies|kebijakan|legal)(?:\/|$)/;

function evaluateMobileRoute(): PublicStorefrontRouteMatch {
  if (typeof window === 'undefined') {
    return {
      isPublicStorefront: false,
      isPublicLanding: false,
      isPublicAuth: false,
      authMode: 'login',
      initialRecoveryEmail: '',
      initialRecoveryOtp: '',
      initialLandingTab: 'home',
      slug: null,
      initialTab: 'catalog',
      initialAboutSubView: 'main',
      initialItemId: null,
      isShareRoute: false,
      isPlatformAdminPath: false,
      isPreviewRoute: false,
    };
  }
  let savedAdminView = false;
  try {
    savedAdminView =
      sessionStorage.getItem('catavor_mobile_active_tab') === 'admin' ||
      Boolean(sessionStorage.getItem('catavor_merchant_active_ticket_id')) ||
      Boolean(sessionStorage.getItem('catavor_active_notification_id'));
  } catch {}
  return resolvePublicStorefrontRoute({
    pathname: window.location.pathname,
    search: window.location.search,
    hash: window.location.hash,
    customDomainSlug: getCustomDomainMeta().slug,
    hasSessionMarker: hasClientSessionMarker(),
    savedAdminView,
  });
}

// Preload exact route shell + deep leaf view chunk in parallel at t=0 to eliminate Suspense waterfalls
const INITIAL_MOBILE_ROUTE = evaluateMobileRoute();
if (typeof window !== 'undefined') {
  const bootPath = window.location.pathname.toLowerCase();
  const bootSearch = window.location.search.toLowerCase();
  const isAboutBootPath = bootPath.includes('/about') || bootPath.includes('/tentang');
  const isItemBootPath = bootSearch.includes('item=') || /\/p\/\d+/.test(bootPath);

  if (INITIAL_MOBILE_ROUTE.isPublicStorefront) {
    void import('./shells/MobilePublicStorefrontApp');
    if (INITIAL_MOBILE_ROUTE.initialItemId !== null) {
      void import('./components/mobile/MobileProductDetailView');
    } else {
      void import('./components/mobile/MobileStorefrontAppShell');
      void import('./components/mobile/MobileStorefrontCatalogView');
      if (INITIAL_MOBILE_ROUTE.initialTab === 'about' || isAboutBootPath) {
        void import('./components/mobile/MobileStorefrontAboutTab');
      }
    }
  } else if (INITIAL_MOBILE_ROUTE.isPublicLanding) {
    void import('./shells/MobilePublicLandingApp');
    if (INITIAL_MOBILE_ROUTE.initialLandingTab === 'home') {
      void import('./components/mobile/MobileLandingHomeView');
    } else if (INITIAL_MOBILE_ROUTE.initialLandingTab === 'help') {
      void import('../../shared/support/SharedPublicHelpPage');
    } else if (
      INITIAL_MOBILE_ROUTE.initialLandingTab === 'about' ||
      INITIAL_MOBILE_ROUTE.initialLandingTab === 'contact'
    ) {
      void import('../../shared/platform/SharedPublicAboutContactPage');
    } else {
      void import('./components/MobilePoliciesView');
    }
  } else if (INITIAL_MOBILE_ROUTE.isPublicAuth) {
    void import('./shells/MobilePublicAuthApp');
  } else {
    void import('./shells/MobileFullWorkspaceApp');
    const resolvedSlug = INITIAL_MOBILE_ROUTE.slug || getStoreSlug();
    if (INITIAL_MOBILE_ROUTE.isPlatformAdminPath) {
      void import('./components/PlatformRolePortal');
      void import('./components/mobile/MobilePlatformLoginGate');
    } else if (!resolvedSlug) {
      void import('./components/mobile/MobilePublicPortalShell');
      if (bootPath.includes('/checkout')) {
        void import('./components/mobile/MobileCheckoutView');
      } else if (bootPath.includes('/register')) {
        void import('./components/mobile/MobileRegisterWizardView');
      } else if (/^\/(bantuan|help|support)(?:\/|$)/.test(bootPath)) {
        void import('../../shared/support/SharedPublicHelpPage');
      } else if (/^\/(tentang-kami|tentang|about|kontak|contact)(?:\/|$)/.test(bootPath)) {
        void import('../../shared/platform/SharedPublicAboutContactPage');
      } else if (POLICY_BOOT_RE.test(bootPath)) {
        void import('./components/MobilePoliciesView');
      } else {
        void import('./components/mobile/MobileLandingHomeView');
      }
    } else if (bootPath.includes('/admin')) {
      void import('./components/mobile/MobileStorefrontAppShell');
      void import('./components/mobile/MobileMerchantAdminShell');
    } else if (isItemBootPath) {
      void import('./components/mobile/MobileProductDetailView');
    } else {
      void import('./components/mobile/MobileStorefrontAppShell');
      void import('./components/mobile/MobileStorefrontCatalogView');
      if (isAboutBootPath) {
        void import('./components/mobile/MobileStorefrontAboutTab');
      }
    }
  }
}

function App() {
  const [routeMatch, setRouteMatch] = useState<PublicStorefrontRouteMatch>(INITIAL_MOBILE_ROUTE);
  const [forceFullWorkspace, setForceFullWorkspace] = useState<boolean>(
    !INITIAL_MOBILE_ROUTE.isPublicStorefront &&
      !INITIAL_MOBILE_ROUTE.isPublicLanding &&
      !INITIAL_MOBILE_ROUTE.isPublicAuth,
  );

  const handleSwitchToFullWorkspace = useCallback(() => {
    void import('./shells/MobileFullWorkspaceApp');
    startTransition(() => {
      setForceFullWorkspace(true);
    });
  }, []);

  const handleNavigateInApp = useCallback((targetPath: string) => {
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', targetPath);
    }
    const next = evaluateMobileRoute();
    startTransition(() => {
      if (!next.isPublicStorefront && !next.isPublicLanding && !next.isPublicAuth) {
        void import('./shells/MobileFullWorkspaceApp');
        setForceFullWorkspace(true);
      } else {
        setRouteMatch(next);
      }
    });
  }, []);

  // Automatically hand off to FullWorkspaceApp if another tab authenticates or URL leaves public thin shells
  useEffect(() => {
    if (forceFullWorkspace) return;
    const onStorage = (e: StorageEvent) => {
      if (
        e.key === 'catavor_session_active' ||
        e.key === 'catavor_auth_event' ||
        e.key === 'catavor_oauth_broadcast'
      ) {
        const current = evaluateMobileRoute();
        if (!current.isPublicStorefront && hasClientSessionMarker()) {
          startTransition(() => {
            setForceFullWorkspace(true);
          });
        }
      }
    };
    const onPopState = () => {
      const next = evaluateMobileRoute();
      startTransition(() => {
        if (!next.isPublicStorefront && !next.isPublicLanding && !next.isPublicAuth) {
          setForceFullWorkspace(true);
        } else {
          setRouteMatch(next);
        }
      });
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('popstate', onPopState);
    };
  }, [forceFullWorkspace]);

  const activeSlug = routeMatch.slug || getStoreSlug();
  const unifiedBootFallback = <LightweightBootGate slug={activeSlug} formFactor="mobile" />;
  const storefrontBootFallback = (
    <StorefrontSkeletonGate
      slug={activeSlug}
      formFactor="mobile"
      mode={routeMatch.initialItemId !== null ? 'detail' : routeMatch.initialTab === 'about' ? 'about' : 'catalog'}
    />
  );

  if (!forceFullWorkspace && routeMatch.isPublicStorefront) {
    return (
      <ErrorBoundary sectionName="Etalase Katalog">
        <React.Suspense fallback={storefrontBootFallback}>
          <MobilePublicStorefrontApp
            initialRoute={routeMatch}
            onSwitchToFullWorkspace={handleSwitchToFullWorkspace}
          />
        </React.Suspense>
      </ErrorBoundary>
    );
  }

  if (!forceFullWorkspace && routeMatch.isPublicLanding) {
    return (
      <ErrorBoundary sectionName="Beranda Platform">
        <React.Suspense fallback={unifiedBootFallback}>
          <MobilePublicLandingApp
            initialRoute={routeMatch}
            onSwitchToFullWorkspace={handleSwitchToFullWorkspace}
          />
        </React.Suspense>
      </ErrorBoundary>
    );
  }

  if (!forceFullWorkspace && routeMatch.isPublicAuth) {
    return (
      <ErrorBoundary sectionName="Halaman Masuk">
        <React.Suspense fallback={unifiedBootFallback}>
          <MobilePublicAuthApp
            initialRoute={routeMatch}
            onSwitchToFullWorkspace={handleSwitchToFullWorkspace}
            onNavigateInApp={handleNavigateInApp}
          />
        </React.Suspense>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary sectionName="Aplikasi Catavor">
      <React.Suspense fallback={unifiedBootFallback}>
        <MobileFullWorkspaceApp />
      </React.Suspense>
    </ErrorBoundary>
  );
}

export default App;
