import React, { useCallback, useEffect, useState } from 'react';
import './App.css';
import { hasClientSessionMarker } from '../../shared/auth/cookieSession';
import { getCustomDomainMeta } from '../../shared/custom-domain/hostContext';
import {
  resolvePublicStorefrontRoute,
  type PublicStorefrontRouteMatch,
} from '../../shared/storefront/publicStorefrontRoute';
import {
  checkIsStoreSuspended,
  getStoreSlug,
  getSuspensionCaseId,
  isCatalogChooserRoute,
  isPlatformAdminPathname,
  isReservedStoreSlug,
  isTokenExpired,
  resolveActiveStoreSlug,
} from './utils/appRouteHelpers';

export {
  isCatalogChooserRoute,
  isReservedStoreSlug,
  isPlatformAdminPathname,
  getStoreSlug,
  resolveActiveStoreSlug,
  checkIsStoreSuspended,
  getSuspensionCaseId,
  isTokenExpired,
};

const DesktopPublicStorefrontApp = React.lazy(() => import('./shells/DesktopPublicStorefrontApp'));
const DesktopFullWorkspaceApp = React.lazy(() => import('./shells/DesktopFullWorkspaceApp'));

function evaluateDesktopRoute(): PublicStorefrontRouteMatch {
  if (typeof window === 'undefined') {
    return {
      isPublicStorefront: false,
      slug: null,
      initialTab: 'catalog',
      initialAboutSubView: 'main',
      initialItemId: null,
      isShareRoute: false,
      isPlatformAdminPath: false,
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

// Preload exact route shell + view chunk in parallel at t=0 to eliminate Suspense waterfalls
const INITIAL_DESKTOP_ROUTE = evaluateDesktopRoute();
if (typeof window !== 'undefined') {
  if (INITIAL_DESKTOP_ROUTE.isPublicStorefront) {
    void import('./shells/DesktopPublicStorefrontApp');
    if (INITIAL_DESKTOP_ROUTE.initialItemId !== null) {
      void import('./views/DesktopProductDetailView');
    } else {
      void import('./views/DesktopStorefrontCatalogView');
    }
  } else {
    void import('./shells/DesktopFullWorkspaceApp');
    const bootPath = window.location.pathname.toLowerCase();
    if (INITIAL_DESKTOP_ROUTE.isPlatformAdminPath) {
      void import('./components/PlatformRolePortal');
      void import('./views/DesktopPlatformLoginGate');
    } else if (!INITIAL_DESKTOP_ROUTE.slug && !getStoreSlug()) {
      void import('./views/DesktopPublicPortalShell');
    } else if (bootPath.includes('/admin')) {
      void import('./views/DesktopMerchantAdminView');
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

function App() {
  const [routeMatch, setRouteMatch] = useState<PublicStorefrontRouteMatch>(INITIAL_DESKTOP_ROUTE);
  const [forceFullWorkspace, setForceFullWorkspace] = useState<boolean>(
    !INITIAL_DESKTOP_ROUTE.isPublicStorefront,
  );

  const handleSwitchToFullWorkspace = useCallback(() => {
    setForceFullWorkspace(true);
  }, []);

  // Automatically hand off to FullWorkspaceApp if another tab authenticates or URL leaves public storefront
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
      const next = evaluateDesktopRoute();
      if (!next.isPublicStorefront) {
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

  if (!forceFullWorkspace && routeMatch.isPublicStorefront) {
    return (
      <React.Suspense fallback={<ThinShellFallback />}>
        <DesktopPublicStorefrontApp
          initialRoute={routeMatch}
          onSwitchToFullWorkspace={handleSwitchToFullWorkspace}
        />
      </React.Suspense>
    );
  }

  return (
    <React.Suspense fallback={<ThinShellFallback />}>
      <DesktopFullWorkspaceApp />
    </React.Suspense>
  );
}

export default App;
