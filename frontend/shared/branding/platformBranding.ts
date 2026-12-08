import { useEffect, useState } from 'react';
import {
  DEFAULT_BRANDING_CONFIG,
  PLATFORM_BRANDING_KEYS,
  PLATFORM_BRANDING_UPDATED_EVENT,
  fetchPublicPlatformBranding,
  getCachedPlatformBranding,
  readBrandingFromStorage,
  resolvePlatformBranding,
  seedPlatformBrandingCache,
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
  const [branding, setBranding] = useState<PlatformBrandingConfig>(() => {
    const stored = getCachedPlatformBranding() || readBrandingFromStorage();
    if (stored) {
      setCachedPlatformBranding(stored);
      return stored;
    }
    if (options?.initialSettings) {
      const hasAnyKey = PLATFORM_BRANDING_KEYS.some(
        (key) => typeof options.initialSettings?.[key] === 'string',
      );
      if (hasAnyKey) {
        return seedPlatformBrandingCache(options.initialSettings);
      }
    }
    return { ...DEFAULT_BRANDING_CONFIG };
  });

  useEffect(() => {
    if (options?.initialSettings) {
      const hasAnyBrandingKey = PLATFORM_BRANDING_KEYS.some(
        (key) => typeof options.initialSettings?.[key] === 'string',
      );
      if (hasAnyBrandingKey) {
        const next = seedPlatformBrandingCache(options.initialSettings);
        setBranding(next);
        if (options?.syncHead) {
          syncDocumentBranding(next, {
            isStorefront: options.isStorefront,
            preloadUsage: options.preloadUsage,
          });
        }
      }
    }
  }, [
    options?.initialSettings?.platform_logo_primary_url,
    options?.initialSettings?.platform_logo_dark_url,
    options?.initialSettings?.platform_favicon_url,
    options?.initialSettings?.platform_logo_email_url,
    options?.initialSettings?.platform_logo_landing_desktop_url,
    options?.initialSettings?.platform_logo_landing_tablet_url,
    options?.initialSettings?.platform_logo_landing_mobile_url,
    options?.initialSettings?.store_title,
    options?.syncHead,
    options?.isStorefront,
    options?.preloadUsage,
  ]);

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
