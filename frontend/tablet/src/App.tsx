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
import { extractSlugFromPath } from './utils/tabletRouteHelpers';

const TabletPublicStorefrontApp = lazyWithRetry(() => import('./shells/TabletPublicStorefrontApp'));
const TabletPublicLandingApp = lazyWithRetry(() => import('./shells/TabletPublicLandingApp'));
const TabletPublicAuthApp = lazyWithRetry(() => import('./shells/TabletPublicAuthApp'));
const TabletFullWorkspaceApp = lazyWithRetry(() => import('./shells/TabletFullWorkspaceApp'));

const POLICY_BOOT_RE = /^\/(terms|privacy|acceptable-use|acceptable_use|prohibited|subscription|transactions|moderation|syarat-ketentuan|kebijakan-privasi|ketentuan-penggunaan|barang-terlarang|ketentuan-langganan|langganan|pedoman-transaksi|standar-moderasi|policies|kebijakan|legal)(?:\/|$)/;

function evaluateTabletRoute(): PublicStorefrontRouteMatch {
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
  return resolvePublicStorefrontRoute({
    pathname: window.location.pathname,
    search: window.location.search,
    hash: window.location.hash,
    customDomainSlug: getCustomDomainMeta().slug,
    hasSessionMarker: hasClientSessionMarker(),
    savedAdminView: false,
  });
}

// Preload exact route shell + deep leaf view chunk in parallel at t=0 to eliminate Suspense waterfalls
const INITIAL_TABLET_ROUTE = evaluateTabletRoute();
if (typeof window !== 'undefined') {
  const bootPath = window.location.pathname.toLowerCase();
  const bootSearch = window.location.search.toLowerCase();
  const isAboutBootPath = bootPath.includes('/about') || bootPath.includes('/tentang');
  const isItemBootPath = bootSearch.includes('item=') || /\/p\/\d+/.test(bootPath);

  if (INITIAL_TABLET_ROUTE.isPublicStorefront) {
    void import('./shells/TabletPublicStorefrontApp');
    void import('./components/TabletStoreCatalog');
    if (INITIAL_TABLET_ROUTE.initialItemId !== null || isItemBootPath) {
      void import('./components/TabletProductDetailView');
    } else if (INITIAL_TABLET_ROUTE.initialTab === 'about' || isAboutBootPath) {
      void import('./components/TabletStoreAboutView');
    }
  } else if (INITIAL_TABLET_ROUTE.isPublicLanding) {
    void import('./shells/TabletPublicLandingApp');
    if (INITIAL_TABLET_ROUTE.initialLandingTab === 'home') {
      void import('./components/TabletPublicLanding');
    } else if (INITIAL_TABLET_ROUTE.initialLandingTab === 'help') {
      void import('../../shared/support/SharedPublicHelpPage');
    } else if (
      INITIAL_TABLET_ROUTE.initialLandingTab === 'about' ||
      INITIAL_TABLET_ROUTE.initialLandingTab === 'contact'
    ) {
      void import('../../shared/platform/SharedPublicAboutContactPage');
    } else {
      void import('./components/TabletPoliciesView');
    }
  } else if (INITIAL_TABLET_ROUTE.isPublicAuth) {
    void import('./shells/TabletPublicAuthApp');
  } else {
    void import('./shells/TabletFullWorkspaceApp');
    const bootSlug = extractSlugFromPath(bootPath);
    if (INITIAL_TABLET_ROUTE.isPlatformAdminPath) {
      void import('./components/TabletPlatformConsole');
    } else if (!bootSlug) {
      if (bootPath.includes('/checkout')) {
        void import('./components/TabletCheckoutView');
      } else if (bootPath.includes('/register')) {
        void import('./components/TabletRegisterView');
      } else if (bootPath === '/login' || bootPath.startsWith('/login/')) {
        void import('./views/TabletAuthGatesView');
      } else if (/^\/(bantuan|help|support)(?:\/|$)/.test(bootPath)) {
        void import('../../shared/support/SharedPublicHelpPage');
      } else if (/^\/(tentang-kami|tentang|about|kontak|contact)(?:\/|$)/.test(bootPath)) {
        void import('../../shared/platform/SharedPublicAboutContactPage');
      } else if (POLICY_BOOT_RE.test(bootPath)) {
        void import('./components/TabletPoliciesView');
      } else {
        void import('./components/TabletPublicLanding');
      }
    } else if (bootPath.includes('/admin')) {
      void import('./components/TabletMerchantAdmin');
    } else if (!bootPath.endsWith('/login')) {
      void import('./components/TabletStoreCatalog');
      if (isItemBootPath) {
        void import('./components/TabletProductDetailView');
      } else if (isAboutBootPath) {
        void import('./components/TabletStoreAboutView');
      }
    }
  }
}

export const App: React.FC = () => {
  const [routeMatch, setRouteMatch] = useState<PublicStorefrontRouteMatch>(INITIAL_TABLET_ROUTE);
  const [forceFullWorkspace, setForceFullWorkspace] = useState<boolean>(
    !INITIAL_TABLET_ROUTE.isPublicStorefront &&
      !INITIAL_TABLET_ROUTE.isPublicLanding &&
      !INITIAL_TABLET_ROUTE.isPublicAuth,
  );

  const handleSwitchToFullWorkspace = useCallback(() => {
    void import('./shells/TabletFullWorkspaceApp');
    startTransition(() => {
      setForceFullWorkspace(true);
    });
  }, []);

  const handleNavigateInApp = useCallback((targetPath: string) => {
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', targetPath);
    }
    const next = evaluateTabletRoute();
    startTransition(() => {
      if (!next.isPublicStorefront && !next.isPublicLanding && !next.isPublicAuth) {
        void import('./shells/TabletFullWorkspaceApp');
        setForceFullWorkspace(true);
      } else {
        setRouteMatch(next);
      }
    });
  }, []);

  // Automatically hand off to TabletFullWorkspaceApp if another tab authenticates or URL leaves public thin shells
  useEffect(() => {
    if (forceFullWorkspace) return;
    const onStorage = (e: StorageEvent) => {
      if (
        e.key === 'catavor_session_active' ||
        e.key === 'catavor_auth_event' ||
        e.key === 'catavor_oauth_broadcast'
      ) {
        const current = evaluateTabletRoute();
        if (!current.isPublicStorefront && hasClientSessionMarker()) {
          startTransition(() => {
            setForceFullWorkspace(true);
          });
        }
      }
    };
    const onPopState = () => {
      const next = evaluateTabletRoute();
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

  const currentBootPath = typeof window !== 'undefined' ? window.location.pathname : '/';
  const activeSlug = routeMatch.slug || extractSlugFromPath(currentBootPath);
  const unifiedBootFallback = <LightweightBootGate slug={activeSlug} formFactor="tablet" />;
  const storefrontBootFallback = (
    <StorefrontSkeletonGate
      slug={activeSlug}
      formFactor="tablet"
      mode={routeMatch.initialItemId !== null ? 'detail' : routeMatch.initialTab === 'about' ? 'about' : 'catalog'}
    />
  );

  if (!forceFullWorkspace && routeMatch.isPublicStorefront && routeMatch.slug) {
    return (
      <ErrorBoundary sectionName="Etalase Katalog">
        <React.Suspense fallback={storefrontBootFallback}>
          <TabletPublicStorefrontApp
            slug={routeMatch.slug}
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
          <TabletPublicLandingApp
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
          <TabletPublicAuthApp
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
        <TabletFullWorkspaceApp />
      </React.Suspense>
    </ErrorBoundary>
  );
};

export default App;
