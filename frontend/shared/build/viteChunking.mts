const SHARED_CORE_MODULES = [
  '/frontend/shared/a11y/modalFocusGuard',
  '/frontend/shared/auth/authSessionCleanup',
  '/frontend/shared/auth/buildVersionSync',
  '/frontend/shared/auth/cookieSession',
  '/frontend/shared/auth/googleIdentityLoader',
  '/frontend/shared/auth/publicLoginHelpers',
  '/frontend/shared/auth/storeOwnership',
  '/frontend/shared/branding/StorefrontAttributionFooter',
  '/frontend/shared/branding/platformBranding',
  '/frontend/shared/branding/platformBrandingCore',
  '/frontend/shared/branding/storefrontBrandingTier',
  '/frontend/shared/catalog/ActiveCatalogFilterChips',
  '/frontend/shared/catalog/CatalogFieldValidationUI',
  '/frontend/shared/catalog/SharedCatalogEmptyState',
  '/frontend/shared/catalog/SharedPublicProductCard',
  '/frontend/shared/catalog/catalogCardHelpers',
  '/frontend/shared/catalog/catalogFieldValidationStyles',
  '/frontend/shared/catalog/catalogMetricsFacets',
  '/frontend/shared/catalog/catalogSortOptions',
  '/frontend/shared/catalog/productFocusAndPromo',
  '/frontend/shared/catalog/productSpecBuilder',
  '/frontend/shared/catalog/productTypePills',
  '/frontend/shared/custom-domain/hostContext',
  '/frontend/shared/feedback/SharedErrorBoundary',
  '/frontend/shared/feedback/SharedSwipeableToast',
  '/frontend/shared/feedback/errorBoundaryRecovery',
  '/frontend/shared/feedback/lazyWithRetry',
  '/frontend/shared/feedback/resilientHelpers',
  '/frontend/shared/feedback/toastHelpers',
  '/frontend/shared/media/lcpPreload',
  '/frontend/shared/media/productThumbnailUrl',
  '/frontend/shared/media/useLcpImagePreload',
  '/frontend/shared/moderation/itemModerationBadge',
  '/frontend/shared/monetization/SharedAdSenseUnit',
  '/frontend/shared/monetization/adsenseRuntime',
  '/frontend/shared/monetization/featureFlags',
  '/frontend/shared/navigation/SharedBackToTopButton',
  '/frontend/shared/navigation/backToTopPosition',
  '/frontend/shared/navigation/itemDetailHistory',
  '/frontend/shared/navigation/notFoundCopy',
  '/frontend/shared/navigation/overlayScrollGuard',
  '/frontend/shared/navigation/scrollAnchor',
  '/frontend/shared/navigation/scrollToPageTop',
  '/frontend/shared/navigation/scrollToPageTopCore',
  '/frontend/shared/navigation/smartScrollReveal',
  '/frontend/shared/platform/companyProfile',
  '/frontend/shared/platform/usePublicLandingData',
  '/frontend/shared/store/storeProfileFetcher',
  '/frontend/shared/storefront/catalogFilterUrl',
  '/frontend/shared/storefront/publicQueryCache',
  '/frontend/shared/storefront/publicStorefrontRoute',
  '/frontend/shared/text/htmlEntities',
  '/frontend/shared/theme/LightweightBootGate',
  '/frontend/shared/theme/SharedAboutTabSkeleton',
  '/frontend/shared/theme/StorefrontSkeletonGate',
  '/frontend/shared/theme/merchantAdminTheme',
  '/frontend/shared/theme/merchantAdminThemeCore',
  '/frontend/shared/theme/storeChooserTheme',
  '/frontend/shared/validation/commonFormValidation',
  '/frontend/shared/whatsapp/quickStoreWhatsApp',
];

const APP_CORE_MODULES = [
  '/src/constants/catalogCoreDefaults',
  '/src/utils/apiClient',
  '/src/utils/appRouteHelpers',
  '/src/utils/authSync',
  '/src/utils/crashReporter',
  '/src/utils/googleAdSense',
  '/src/utils/googleAnalytics',
  '/src/utils/mobileLightRouteUtils',
  '/src/utils/mobileSmartHeaderScroll',
  '/src/utils/mobileStoreIcons',
  '/src/utils/navigation',
  '/src/utils/notificationHelpers',
  '/src/utils/proofImageUrl',
  '/src/utils/rbac',
  '/src/utils/tabletRouteHelpers',
  '/src/utils/tabletStorefrontContactHelpers',
  '/src/utils/telemetryHelpers',
  '/src/utils/urlSecurity',
  '/src/components/AdSenseUnit',
  '/src/components/ErrorBoundary',
  '/src/components/SwipeableToast',
  '/src/components/DesktopLoadingGate',
  '/src/components/DesktopNotFoundCard',
  '/src/components/DesktopStorefrontHeader',
  '/src/components/DesktopCustomSelect',
  '/src/components/mobile/MobileSplashGate',
  '/src/components/MobileCustomSelect',
  '/src/components/TabletAppShellGates',
  '/src/components/TabletCustomSelect',
  '/src/components/TabletLoadingGate',
  '/src/components/TabletNotFoundCard',
];

function matchesModuleMarker(id: string, markers: readonly string[]): boolean {
  return markers.some((marker) => id.includes(`${marker}.`) || id.endsWith(marker));
}

/**
 * Shared Rolldown/Vite manualChunks strategy across Desktop, Tablet, and Mobile.
 * Uses a strict allowlist of genuinely lightweight shared runtime utilities so
 * `/login` and `/:slug` avoid dozens of micro-HTTP hops without pulling Admin,
 * Theme Studio, Policy, QR Poster, or Analytics consoles into `shared-core`.
 */
export function resolveCatavorManualChunk(rawId: string): string | undefined {
  const id = rawId.replace(/\\/g, '/');

  // Keep CSS split per lazy component/feature
  if (/\.(css|scss|less|sass|styl)(\?|$)/.test(id)) {
    return undefined;
  }

  if (id.includes('/node_modules/')) {
    if (id.includes('/lucide-react/')) return 'vendor-icons';
    if (
      id.includes('/react/') ||
      id.includes('/react-dom/') ||
      id.includes('/scheduler/')
    ) {
      return 'vendor-react';
    }
    return undefined;
  }

  if (id.includes('/frontend/shared/') && matchesModuleMarker(id, SHARED_CORE_MODULES)) {
    return 'shared-core';
  }

  if (matchesModuleMarker(id, APP_CORE_MODULES)) {
    return 'shared-core';
  }

  return undefined;
}
