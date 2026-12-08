import React, { useCallback, useEffect, useState } from 'react';
import { hasClientSessionMarker } from '../../shared/auth/cookieSession';
import { getCustomDomainMeta } from '../../shared/custom-domain/hostContext';
import {
  resolvePublicStorefrontRoute,
  type PublicStorefrontRouteMatch,
} from '../../shared/storefront/publicStorefrontRoute';
import { isCatalogChooserRoute, extractSlugFromPath } from './utils/tabletRouteHelpers';

export { isCatalogChooserRoute, extractSlugFromPath };

const TabletPublicStorefrontApp = React.lazy(() => import('./shells/TabletPublicStorefrontApp'));
const TabletPublicLandingApp = React.lazy(() => import('./shells/TabletPublicLandingApp'));
const TabletFullWorkspaceApp = React.lazy(() => import('./shells/TabletFullWorkspaceApp'));

function evaluateTabletRoute(): PublicStorefrontRouteMatch {
  if (typeof window === 'undefined') {
    return {
      isPublicStorefront: false,
      isPublicLanding: false,
      initialLandingTab: 'home',
      slug: null,
      initialTab: 'catalog',
      initialAboutSubView: 'main',
      initialItemId: null,
      isShareRoute: false,
      isPlatformAdminPath: false,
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

// Preload exact route shell + view chunk in parallel at t=0 to eliminate Suspense waterfalls
const INITIAL_TABLET_ROUTE = evaluateTabletRoute();
if (typeof window !== 'undefined') {
  if (INITIAL_TABLET_ROUTE.isPublicStorefront) {
    void import('./shells/TabletPublicStorefrontApp');
    void import('./components/TabletStoreCatalog');
    if (INITIAL_TABLET_ROUTE.initialItemId !== null) {
      void import('./components/TabletProductDetailView');
    } else if (INITIAL_TABLET_ROUTE.initialTab === 'about') {
      void import('./components/TabletStoreAboutView');
    }
  } else if (INITIAL_TABLET_ROUTE.isPublicLanding) {
    void import('./shells/TabletPublicLandingApp');
    if (INITIAL_TABLET_ROUTE.initialLandingTab === 'home') {
      void import('./components/TabletPublicLanding');
    }
  } else {
    void import('./shells/TabletFullWorkspaceApp');
    const bootPath = window.location.pathname.toLowerCase();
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
      } else {
        void import('./components/TabletPublicLanding');
      }
    } else if (bootPath.includes('/admin')) {
      void import('./components/TabletMerchantAdmin');
    } else if (!bootPath.endsWith('/login')) {
      void import('./components/TabletStoreCatalog');
    }
  }
}

const ThinShellFallback: React.FC = () => (
  <div
    role="status"
    aria-live="polite"
    style={{
      minHeight: '100vh',
      width: '100%',
      backgroundColor: 'var(--bg-deep, #f8fafc)',
    }}
  />
);

export const App: React.FC = () => {
  const [routeMatch, setRouteMatch] = useState<PublicStorefrontRouteMatch>(INITIAL_TABLET_ROUTE);
  const [forceFullWorkspace, setForceFullWorkspace] = useState<boolean>(
    !INITIAL_TABLET_ROUTE.isPublicStorefront && !INITIAL_TABLET_ROUTE.isPublicLanding,
  );

  const handleSwitchToFullWorkspace = useCallback(() => {
    setForceFullWorkspace(true);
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
        if (hasClientSessionMarker()) {
          setForceFullWorkspace(true);
        }
      }
    };
    const onPopState = () => {
      const next = evaluateTabletRoute();
      if (!next.isPublicStorefront && !next.isPublicLanding) {
        setForceFullWorkspace(true);
      } else {
        setRouteMatch(next);
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('popstate', onPopState);
    };
  }, [forceFullWorkspace]);

  if (!forceFullWorkspace && routeMatch.isPublicStorefront && routeMatch.slug) {
    return (
      <React.Suspense fallback={<ThinShellFallback />}>
        <TabletPublicStorefrontApp
          slug={routeMatch.slug}
          onSwitchToFullWorkspace={handleSwitchToFullWorkspace}
        />
      </React.Suspense>
    );
  }

  if (!forceFullWorkspace && routeMatch.isPublicLanding) {
    return (
      <React.Suspense fallback={<ThinShellFallback />}>
        <TabletPublicLandingApp
          initialRoute={routeMatch}
          onSwitchToFullWorkspace={handleSwitchToFullWorkspace}
        />
      </React.Suspense>
    );
  }

  return (
    <React.Suspense fallback={<ThinShellFallback />}>
      <TabletFullWorkspaceApp />
    </React.Suspense>
  );
};

export default App;
