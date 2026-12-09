import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_BRANDING_CONFIG,
  PLATFORM_BRANDING_UPDATED_EVENT,
  fetchPublicPlatformBranding,
  getCachedPlatformBranding,
  readBrandingFromStorage,
  resolvePlatformBranding,
  setCachedPlatformBranding,
  syncDocumentBranding,
  writeBrandingToStorage,
  type PlatformBrandingConfig,
} from './platformBrandingCore';

export {
  DEFAULT_BRANDING_CONFIG,
  PLATFORM_BRANDING_KEYS,
  PLATFORM_BRANDING_UPDATED_EVENT,
  dispatchPlatformBrandingUpdated,
  fetchPublicPlatformBranding,
  fetchPublicPlatformSettings,
  resolveBrandingAssetSrc,
  resolvePlatformBranding,
  sanitizeClientBrandUrl,
  seedPlatformBrandingCache,
  syncDocumentBranding,
  type PlatformBrandingConfig,
  type PlatformBrandingKey,
  type PlatformBrandingVariant,
} from './platformBrandingCore';

export function usePlatformBranding(options?: {
  syncHead?: boolean;
  isStorefront?: boolean;
  preloadUsage?: 'light' | 'dark' | 'landing_desktop' | 'landing_tablet' | 'landing_mobile' | 'none';
  initialSettings?: Record<string, any> | null;
}): PlatformBrandingConfig {
  const initPrimary = options?.initialSettings?.platform_logo_primary_url;
  const initDark = options?.initialSettings?.platform_logo_dark_url;
  const initFavicon = options?.initialSettings?.platform_favicon_url;
  const initEmail = options?.initialSettings?.platform_logo_email_url;
  const initLandingDesktop = options?.initialSettings?.platform_logo_landing_desktop_url;
  const initLandingTablet = options?.initialSettings?.platform_logo_landing_tablet_url;
  const initLandingMobile = options?.initialSettings?.platform_logo_landing_mobile_url;
  const initStoreTitle = options?.initialSettings?.store_title;
  const syncHead = options?.syncHead;
  const isStorefront = options?.isStorefront;
  const preloadUsage = options?.preloadUsage;

  const hasInitialBrandingKey =
    typeof initPrimary === 'string' ||
    typeof initDark === 'string' ||
    typeof initFavicon === 'string' ||
    typeof initEmail === 'string' ||
    typeof initLandingDesktop === 'string' ||
    typeof initLandingTablet === 'string' ||
    typeof initLandingMobile === 'string';

  const initialBrandingSnapshot = useMemo<PlatformBrandingConfig | null>(() => {
    if (!hasInitialBrandingKey) return null;
    return resolvePlatformBranding({
      platform_logo_primary_url: initPrimary,
      platform_logo_dark_url: initDark,
      platform_favicon_url: initFavicon,
      platform_logo_email_url: initEmail,
      platform_logo_landing_desktop_url: initLandingDesktop,
      platform_logo_landing_tablet_url: initLandingTablet,
      platform_logo_landing_mobile_url: initLandingMobile,
      store_title: initStoreTitle,
    });
  }, [
    hasInitialBrandingKey,
    initPrimary,
    initDark,
    initFavicon,
    initEmail,
    initLandingDesktop,
    initLandingTablet,
    initLandingMobile,
    initStoreTitle,
  ]);

  const [branding, setBranding] = useState<PlatformBrandingConfig>(() => {
    if (initialBrandingSnapshot) {
      return initialBrandingSnapshot;
    }
    const stored = getCachedPlatformBranding() || readBrandingFromStorage();
    if (stored) {
      setCachedPlatformBranding(stored);
      return stored;
    }
    return { ...DEFAULT_BRANDING_CONFIG };
  });

  const [prevInitialBranding, setPrevInitialBranding] = useState<PlatformBrandingConfig | null>(
    initialBrandingSnapshot,
  );
  if (initialBrandingSnapshot && prevInitialBranding !== initialBrandingSnapshot) {
    setPrevInitialBranding(initialBrandingSnapshot);
    setBranding(initialBrandingSnapshot);
  }

  useEffect(() => {
    if (!initialBrandingSnapshot) return;
    setCachedPlatformBranding(initialBrandingSnapshot);
    writeBrandingToStorage(initialBrandingSnapshot);
    if (syncHead) {
      syncDocumentBranding(initialBrandingSnapshot, {
        isStorefront,
        preloadUsage,
      });
    }
  }, [initialBrandingSnapshot, syncHead, isStorefront, preloadUsage]);

  useEffect(() => {
    let active = true;
    fetchPublicPlatformBranding().then((cfg) => {
      if (!active) return;
      setBranding(cfg);
      if (options?.syncHead) {
        syncDocumentBranding(cfg, {
          isStorefront: options.isStorefront,
          preloadUsage: options.preloadUsage,
        });
      }
    });

    const handleUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<PlatformBrandingConfig | Record<string, any>>;
      if (customEvent.detail) {
        const next =
          'primaryLogoUrl' in customEvent.detail
            ? (customEvent.detail as PlatformBrandingConfig)
            : resolvePlatformBranding(customEvent.detail as Record<string, any>);
        setCachedPlatformBranding(next);
        writeBrandingToStorage(next);
        setBranding(next);
        if (options?.syncHead) {
          syncDocumentBranding(next, {
            isStorefront: options.isStorefront,
            preloadUsage: options.preloadUsage,
          });
        }
        return;
      }
      fetchPublicPlatformBranding(true).then((cfg) => {
        if (!active) return;
        setBranding(cfg);
        if (options?.syncHead) {
          syncDocumentBranding(cfg, {
            isStorefront: options.isStorefront,
            preloadUsage: options.preloadUsage,
          });
        }
      });
    };

    window.addEventListener(PLATFORM_BRANDING_UPDATED_EVENT, handleUpdated);
    window.addEventListener('catavor_platform_settings_updated', handleUpdated);
    return () => {
      active = false;
      window.removeEventListener(PLATFORM_BRANDING_UPDATED_EVENT, handleUpdated);
      window.removeEventListener('catavor_platform_settings_updated', handleUpdated);
    };
  }, [options?.syncHead, options?.isStorefront, options?.preloadUsage]);

  return branding;
}
