import React, { useCallback, useEffect, useState } from 'react';
import { hasClientSessionMarker } from '../../shared/auth/cookieSession';
import { getCustomDomainMeta } from '../../shared/custom-domain/hostContext';
import {
  resolvePublicStorefrontRoute,
  type PublicStorefrontRouteMatch,
} from '../../shared/storefront/publicStorefrontRoute';
import type { RichTextareaProps } from './components/LazyRichTextarea';
import { getStoreSlug } from './utils/mobileLightRouteUtils';

export type { RichTextareaProps };

const MobilePublicStorefrontApp = React.lazy(() => import('./shells/MobilePublicStorefrontApp'));
const MobilePublicLandingApp = React.lazy(() => import('./shells/MobilePublicLandingApp'));
const MobileFullWorkspaceApp = React.lazy(() => import('./shells/MobileFullWorkspaceApp'));

function evaluateMobileRoute(): PublicStorefrontRouteMatch {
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

// Preload exact route shell + view chunk in parallel at t=0 to eliminate Suspense waterfalls
const INITIAL_MOBILE_ROUTE = evaluateMobileRoute();
if (typeof window !== 'undefined') {
  if (INITIAL_MOBILE_ROUTE.isPublicStorefront) {
    void import('./shells/MobilePublicStorefrontApp');
    if (INITIAL_MOBILE_ROUTE.initialItemId !== null) {
      void import('./components/mobile/MobileProductDetailView');
    } else {
      void import('./components/mobile/MobileStorefrontAppShell');
      void import('./components/mobile/MobileStorefrontCatalogView');
    }
  } else if (INITIAL_MOBILE_ROUTE.isPublicLanding) {
    void import('./shells/MobilePublicLandingApp');
    if (INITIAL_MOBILE_ROUTE.initialLandingTab === 'home') {
      void import('./components/mobile/MobileLandingHomeView');
    }
  } else {
    void import('./shells/MobileFullWorkspaceApp');
    const bootPath = window.location.pathname.toLowerCase();
    if (INITIAL_MOBILE_ROUTE.isPlatformAdminPath) {
      void import('./components/PlatformRolePortal');
      void import('./components/mobile/MobilePlatformLoginGate');
    } else if (!INITIAL_MOBILE_ROUTE.slug && !getStoreSlug()) {
      void import('./components/mobile/MobilePublicPortalShell');
      if (bootPath.includes('/checkout')) {
        void import('./components/mobile/MobileCheckoutView');
      } else if (bootPath.includes('/register')) {
        void import('./components/mobile/MobileRegisterWizardView');
      } else {
        void import('./components/mobile/MobileLandingHomeView');
      }
    } else if (bootPath.includes('/admin')) {
      void import('./components/mobile/MobileStorefrontAppShell');
      void import('./components/mobile/MobileMerchantAdminShell');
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
  const [routeMatch, setRouteMatch] = useState<PublicStorefrontRouteMatch>(INITIAL_MOBILE_ROUTE);
  const [forceFullWorkspace, setForceFullWorkspace] = useState<boolean>(
    !INITIAL_MOBILE_ROUTE.isPublicStorefront && !INITIAL_MOBILE_ROUTE.isPublicLanding,
  );

  const handleSwitchToFullWorkspace = useCallback(() => {
    setForceFullWorkspace(true);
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
        if (hasClientSessionMarker()) {
          setForceFullWorkspace(true);
        }
      }
    };
    const onPopState = () => {
      const next = evaluateMobileRoute();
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

  if (!forceFullWorkspace && routeMatch.isPublicStorefront) {
    return (
      <React.Suspense fallback={<ThinShellFallback />}>
        <MobilePublicStorefrontApp
          initialRoute={routeMatch}
          onSwitchToFullWorkspace={handleSwitchToFullWorkspace}
        />
      </React.Suspense>
    );
  }

  if (!forceFullWorkspace && routeMatch.isPublicLanding) {
    return (
      <React.Suspense fallback={<ThinShellFallback />}>
        <MobilePublicLandingApp
          initialRoute={routeMatch}
          onSwitchToFullWorkspace={handleSwitchToFullWorkspace}
        />
      </React.Suspense>
    );
  }

  return (
    <React.Suspense fallback={<ThinShellFallback />}>
      <MobileFullWorkspaceApp />
    </React.Suspense>
  );
}

export default App;
