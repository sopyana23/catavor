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
import { getStoreSlug } from './utils/appRouteHelpers';

const DesktopPublicStorefrontApp = lazyWithRetry(() => import('./shells/DesktopPublicStorefrontApp'));
const DesktopPublicLandingApp = lazyWithRetry(() => import('./shells/DesktopPublicLandingApp'));
const DesktopPublicAuthApp = lazyWithRetry(() => import('./shells/DesktopPublicAuthApp'));
const DesktopFullWorkspaceApp = lazyWithRetry(() => import('./shells/DesktopFullWorkspaceApp'));

const POLICY_BOOT_RE = /^\/(terms|privacy|acceptable-use|acceptable_use|prohibited|subscription|transactions|moderation|syarat-ketentuan|kebijakan-privasi|ketentuan-penggunaan|barang-terlarang|ketentuan-langganan|langganan|pedoman-transaksi|standar-moderasi|policies|kebijakan|legal)(?:\/|$)/;

function evaluateDesktopRoute(): PublicStorefrontRouteMatch {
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
    savedAdminView = sessionStorage.getItem('catavor_desktop_view') === 'admin';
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
const INITIAL_DESKTOP_ROUTE = evaluateDesktopRoute();
if (typeof window !== 'undefined') {
  const bootPath = window.location.pathname.toLowerCase();
  const bootSearch = window.location.search.toLowerCase();
  const isAboutBootPath = bootPath.includes('/about') || bootPath.includes('/tentang');
  const isItemBootPath = bootSearch.includes('item=') || /\/p\/\d+/.test(bootPath);

  if (INITIAL_DESKTOP_ROUTE.isPublicStorefront) {
    void import('./shells/DesktopPublicStorefrontApp');
    if (INITIAL_DESKTOP_ROUTE.initialItemId !== null) {
      void import('./views/DesktopProductDetailView');
    } else {
      void import('./views/DesktopStorefrontCatalogView');
      if (INITIAL_DESKTOP_ROUTE.initialTab === 'about' || isAboutBootPath) {
        void import('./views/DesktopStorefrontAboutTab');
      }
    }
  } else if (INITIAL_DESKTOP_ROUTE.isPublicLanding) {
    void import('./shells/DesktopPublicLandingApp');
    if (INITIAL_DESKTOP_ROUTE.initialLandingTab === 'home') {
      void import('./views/DesktopLandingHomeView');
    } else if (INITIAL_DESKTOP_ROUTE.initialLandingTab === 'help') {
      void import('../../shared/support/SharedPublicHelpPage');
    } else if (
      INITIAL_DESKTOP_ROUTE.initialLandingTab === 'about' ||
      INITIAL_DESKTOP_ROUTE.initialLandingTab === 'contact'
    ) {
      void import('../../shared/platform/SharedPublicAboutContactPage');
    } else {
      void import('./components/PlatformPoliciesView');
    }
  } else if (INITIAL_DESKTOP_ROUTE.isPublicAuth) {
    void import('./shells/DesktopPublicAuthApp');
  } else {
    void import('./shells/DesktopFullWorkspaceApp');
    const resolvedSlug = INITIAL_DESKTOP_ROUTE.slug || getStoreSlug();
    if (INITIAL_DESKTOP_ROUTE.isPlatformAdminPath) {
      void import('./components/PlatformRolePortal');
      void import('./views/DesktopPlatformLoginGate');
    } else if (!resolvedSlug) {
      void import('./views/DesktopPublicPortalShell');
      if (bootPath.includes('/checkout')) {
        void import('./components/DesktopCheckoutView');
      } else if (bootPath.includes('/register')) {
        void import('./views/DesktopRegisterWizardView');
      } else if (/^\/(bantuan|help|support)(?:\/|$)/.test(bootPath)) {
        void import('../../shared/support/SharedPublicHelpPage');
      } else if (/^\/(tentang-kami|tentang|about|kontak|contact)(?:\/|$)/.test(bootPath)) {
        void import('../../shared/platform/SharedPublicAboutContactPage');
      } else if (POLICY_BOOT_RE.test(bootPath)) {
        void import('./components/PlatformPoliciesView');
      } else {
        void import('./views/DesktopLandingHomeView');
      }
    } else if (bootPath.includes('/admin')) {
      void import('./views/DesktopMerchantAdminView');
    } else if (isItemBootPath) {
      void import('./views/DesktopProductDetailView');
    } else {
      void import('./views/DesktopStorefrontCatalogView');
      if (isAboutBootPath) {
        void import('./views/DesktopStorefrontAboutTab');
      }
    }
  }
}

function App() {
  const [routeMatch, setRouteMatch] = useState<PublicStorefrontRouteMatch>(INITIAL_DESKTOP_ROUTE);
  const [forceFullWorkspace, setForceFullWorkspace] = useState<boolean>(
    !INITIAL_DESKTOP_ROUTE.isPublicStorefront &&
      !INITIAL_DESKTOP_ROUTE.isPublicLanding &&
      !INITIAL_DESKTOP_ROUTE.isPublicAuth,
  );

  const handleSwitchToFullWorkspace = useCallback(() => {
    void import('./shells/DesktopFullWorkspaceApp');
    startTransition(() => {
      setForceFullWorkspace(true);
    });
  }, []);

  const handleNavigateInApp = useCallback((targetPath: string) => {
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', targetPath);
    }
    const next = evaluateDesktopRoute();
    startTransition(() => {
      if (!next.isPublicStorefront && !next.isPublicLanding && !next.isPublicAuth) {
        void import('./shells/DesktopFullWorkspaceApp');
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
        const current = evaluateDesktopRoute();
        if (!current.isPublicStorefront && hasClientSessionMarker()) {
          startTransition(() => {
            setForceFullWorkspace(true);
          });
        }
      }
    };
    const onPopState = () => {
      const next = evaluateDesktopRoute();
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
  const unifiedBootFallback = <LightweightBootGate slug={activeSlug} formFactor="desktop" />;
  const storefrontBootFallback = (
    <StorefrontSkeletonGate
      slug={activeSlug}
      formFactor="desktop"
      mode={routeMatch.initialItemId !== null ? 'detail' : routeMatch.initialTab === 'about' ? 'about' : 'catalog'}
    />
  );

  if (!forceFullWorkspace && routeMatch.isPublicStorefront) {
    return (
      <ErrorBoundary sectionName="Etalase Katalog">
        <React.Suspense fallback={storefrontBootFallback}>
          <DesktopPublicStorefrontApp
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
          <DesktopPublicLandingApp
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
          <DesktopPublicAuthApp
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
        <DesktopFullWorkspaceApp />
      </React.Suspense>
    </ErrorBoundary>
  );
}

export default App;
