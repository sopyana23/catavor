import React, { useCallback, useEffect, useState } from 'react';
import { fetchPublicPlatformSettings, seedPlatformBrandingCache } from '../../../shared/branding/platformBranding';
import { applyPublicStoreTheme } from '../../../shared/theme/merchantAdminTheme';
import {
  readCachedPublicStoreTheme,
  readServerInjectedStoreTheme,
} from '../../../shared/theme/loadingGateTheme';
import { smartBack } from '../utils/navigation';
import { lazyWithRetry } from '../../../shared/feedback/lazyWithRetry';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { TabletGlobalSecurityModal } from '../components/TabletAppShellGates';
import { StorefrontSkeletonGate } from '../../../shared/theme/StorefrontSkeletonGate';
import type { TabletCatalogAdContext } from '../components/TabletStoreCatalog';

const TabletStoreCatalog = lazyWithRetry(() =>
  import('../components/TabletStoreCatalog').then((m) => ({ default: m.TabletStoreCatalog })),
);
const CookieConsentBanner = lazyWithRetry(() =>
  import('../../../shared/monetization/CookieConsentBanner').then((m) => ({ default: m.CookieConsentBanner })),
);

export interface TabletPublicStorefrontAppProps {
  slug: string;
  onSwitchToFullWorkspace: () => void;
}

interface LightweightStoreInfo {
  title?: string;
  logo_url?: string;
  theme?: string;
  theme_config?: any;
  plan?: string;
  is_suspended?: boolean;
  dormancy_status?: string;
  is_blacklisted?: boolean;
}

export const TabletPublicStorefrontApp: React.FC<TabletPublicStorefrontAppProps> = ({
  slug,
  onSwitchToFullWorkspace,
}) => {
  const [platformSettings, setPlatformSettings] = useState<Record<string, any>>({});
  const [storeInfo, setStoreInfo] = useState<LightweightStoreInfo | null>(null);
  const [tabletCatalogAdCtx, setTabletCatalogAdCtx] = useState<TabletCatalogAdContext>({
    itemCount: 0,
    isSuspended: false,
    dormancyStatus: undefined,
    isBlacklisted: false,
    isPublicCatalogTab: true,
  });

  const initialTheme = (() => {
    if (typeof window === 'undefined' || !slug) return 'navy';
    return readServerInjectedStoreTheme(slug) || readCachedPublicStoreTheme(slug) || 'navy';
  })();

  // Record tablet device cookie consistently with full workspace shell
  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        if (
          urlParams.get('view') === 'tablet' ||
          (!urlParams.get('view') && window.innerWidth >= 768 && window.innerWidth < 1024)
        ) {
          document.cookie = 'catavor_device=tablet; path=/; max-age=2592000; SameSite=Lax';
        }
      }
    } catch {}
  }, []);

  // Apply fast cached/SSR theme immediately to avoid theme flash on first paint
  useEffect(() => {
    applyPublicStoreTheme(storeInfo?.theme || initialTheme, {
      isAdminActive: false,
      forcePublic: true,
      themeConfig: storeInfo?.theme_config,
    });
  }, [initialTheme, storeInfo?.theme, storeInfo?.theme_config]);

  // Fetch deduped platform settings for CookieConsentBanner + optional GA4 / AdSense head
  useEffect(() => {
    let active = true;
    const syncSettings = async (force = false) => {
      try {
        const s = await fetchPublicPlatformSettings(force);
        if (!active || !s) return;
        setPlatformSettings(s);
        seedPlatformBrandingCache(s);
        if (s.ga_measurement_id && (s.ga_enabled === '1' || s.ga_enabled === 'true')) {
          void import('../utils/googleAnalytics').then(({ initGoogleAnalytics, trackPageView }) => {
            initGoogleAnalytics(s.ga_measurement_id, true);
            trackPageView(window.location.pathname + window.location.search);
          });
        }
      } catch {}
    };
    void syncSettings(false);
    const onSettingsUpdated = () => {
      void syncSettings(true);
    };
    window.addEventListener('catavor_platform_settings_updated', onSettingsUpdated);
    window.addEventListener('catavor_settings_updated', onSettingsUpdated);
    return () => {
      active = false;
      window.removeEventListener('catavor_platform_settings_updated', onSettingsUpdated);
      window.removeEventListener('catavor_settings_updated', onSettingsUpdated);
    };
  }, []);

  // Lazy-sync Google AdSense head only when enabled & eligible for Free-tier public catalog
  useEffect(() => {
    if (!platformSettings || Object.keys(platformSettings).length === 0) return;
    const hasAdSenseConfig = Boolean(
      platformSettings.adsense_enabled === '1' ||
        platformSettings.adsense_enabled === 'true' ||
        platformSettings.adsense_client_id,
    );
    if (!hasAdSenseConfig) return;
    void import('../utils/googleAdSense').then(({ syncGoogleAdSenseHead }) => {
      syncGoogleAdSenseHead({
        settings: platformSettings,
        storePlan: storeInfo?.plan,
        isAdminView: false,
        isPublicCatalog: tabletCatalogAdCtx.isPublicCatalogTab,
        itemCount: tabletCatalogAdCtx.itemCount,
        isSuspended: Boolean(storeInfo?.is_suspended || tabletCatalogAdCtx.isSuspended),
        dormancyStatus: tabletCatalogAdCtx.dormancyStatus ?? storeInfo?.dormancy_status,
        isBlacklisted: Boolean(storeInfo?.is_blacklisted || tabletCatalogAdCtx.isBlacklisted),
      });
    });
  }, [platformSettings, storeInfo, tabletCatalogAdCtx]);

  const handleBackToExplore = useCallback(() => {
    smartBack(() => {
      if (typeof window !== 'undefined') {
        window.history.pushState({}, '', '/');
      }
      onSwitchToFullWorkspace();
    });
  }, [onSwitchToFullWorkspace]);

  const handleStoreInfoLoaded = useCallback((info: LightweightStoreInfo) => {
    setStoreInfo(info);
  }, []);

  const isInitialItemRoute =
    typeof window !== 'undefined' &&
    (/(?:^|\/)p\/\d+(?:\/|$)/i.test(window.location.pathname) ||
      new URLSearchParams(window.location.search).has('item'));
  const isInitialAboutRoute =
    typeof window !== 'undefined' &&
    (/\/about(?:\/|$)/i.test(window.location.pathname) ||
      new URLSearchParams(window.location.search).get('tab') === 'about');

  return (
    <>
      <ErrorBoundary sectionName="Katalog Toko">
        <React.Suspense
          fallback={
            <StorefrontSkeletonGate
              slug={slug}
              formFactor="tablet"
              mode={isInitialItemRoute ? 'detail' : isInitialAboutRoute ? 'about' : 'catalog'}
            />
          }
        >
          <TabletStoreCatalog
            slug={slug}
            onBackToExplore={handleBackToExplore}
            onAdContextChange={setTabletCatalogAdCtx}
            onStoreInfoLoaded={handleStoreInfoLoaded}
          />
        </React.Suspense>
      </ErrorBoundary>

      <React.Suspense fallback={null}>
        <CookieConsentBanner
          settings={platformSettings}
          storeTitle={storeInfo?.title}
          storePlan={storeInfo?.plan}
          surfaceStyle={storeInfo?.theme_config?.surface_style}
          isAdminView={false}
          isPublicCatalog={tabletCatalogAdCtx.isPublicCatalogTab}
          isPublicStorefront={true}
          itemCount={tabletCatalogAdCtx.itemCount}
          isSuspended={Boolean(storeInfo?.is_suspended || tabletCatalogAdCtx.isSuspended)}
          dormancyStatus={tabletCatalogAdCtx.dormancyStatus ?? storeInfo?.dormancy_status}
          isBlacklisted={Boolean(storeInfo?.is_blacklisted || tabletCatalogAdCtx.isBlacklisted)}
        />
      </React.Suspense>

      <TabletGlobalSecurityModal />
    </>
  );
};

export default TabletPublicStorefrontApp;
