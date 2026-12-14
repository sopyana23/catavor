import React, { startTransition, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import '../styles/publicStorefront.css';
import { buildPublicStorePath, getCustomDomainMeta } from '../../../shared/custom-domain/hostContext';
import { buildCatalogFilterSearch, buildPublicAboutPath } from '../../../shared/storefront/catalogFilterUrl';
import { StorefrontSkeletonGate } from '../../../shared/theme/StorefrontSkeletonGate';
import { resolveBrandingAssetSrc, usePlatformBranding } from '../../../shared/branding/platformBranding';
import { SharedBackToTopButton } from '../../../shared/navigation/SharedBackToTopButton';
import { createPreloadableLazy } from '../../../shared/navigation/preloadableLazy';
import { INITIAL_SMART_SCROLL_REVEAL_STATE, handoffSearchInputFocus, stepSmartScrollReveal } from '../../../shared/navigation/smartScrollReveal';
import type { PublicStorefrontRouteMatch } from '../../../shared/storefront/publicStorefrontRoute';
import {
  formatPublicRupiah,
  getPublicCleanDomain,
  getPublicSubtypeLabel,
  usePublicStorefrontController,
} from '../../../shared/storefront/usePublicStorefrontController';
import { DesktopNotFoundCard } from '../components/DesktopNotFoundCard';
import { DesktopStorefrontHeader } from '../components/DesktopStorefrontHeader';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { SwipeableToast } from '../components/SwipeableToast';
import { getCatalogItemUnit, getFastStoreLogo } from '../utils/appRouteHelpers';
import { syncGoogleAdSenseHead } from '../utils/googleAdSense';
import { initGoogleAnalytics, trackPageView } from '../utils/googleAnalytics';
import { useModalBackHandler } from '../utils/navigation';

const desktopCatalogViewLazy = createPreloadableLazy(() =>
  import('../views/DesktopStorefrontCatalogView').then((m) => ({ default: m.DesktopStorefrontCatalogView })),
);
const DesktopStorefrontCatalogView = desktopCatalogViewLazy.Component;

const desktopProductDetailLazy = createPreloadableLazy(() =>
  import('../views/DesktopProductDetailView').then((m) => ({ default: m.DesktopProductDetailView })),
);
const DesktopProductDetailView = desktopProductDetailLazy.Component;
const DesktopStorefrontQuickFilterBar = React.lazy(() =>
  import('../views/DesktopStorefrontQuickFilterBar').then((m) => ({ default: m.DesktopStorefrontQuickFilterBar })),
);
const DesktopPublicOverlayModals = React.lazy(() =>
  import('../views/DesktopPublicOverlayModals').then((m) => ({ default: m.DesktopPublicOverlayModals })),
);
const UnifiedShareModal = React.lazy(() =>
  import('../../../shared/share/UnifiedShareModal').then((m) => ({ default: m.UnifiedShareModal })),
);
const ResponsiveImageLightbox = React.lazy(() =>
  import('../../../shared/media/ResponsiveImageLightbox').then((m) => ({ default: m.ResponsiveImageLightbox })),
);
const ExternalLinkWarningModal = React.lazy(() =>
  import('../components/FormattedText').then((m) => ({ default: m.ExternalLinkWarningModal })),
);
const CookieConsentBanner = React.lazy(() =>
  import('../../../shared/monetization/CookieConsentBanner').then((m) => ({ default: m.CookieConsentBanner })),
);

export interface DesktopPublicStorefrontAppProps {
  initialRoute: PublicStorefrontRouteMatch;
  onSwitchToFullWorkspace: (targetPath?: string) => void;
}

const NOOP = () => {};
const NOOP_RENDER_PREVIEW = () => null;
const PUBLIC_API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

export const DesktopPublicStorefrontApp: React.FC<DesktopPublicStorefrontAppProps> = ({
  initialRoute,
  onSwitchToFullWorkspace,
}) => {
  const desktopToolbarRef = useRef<HTMLElement | null>(null);
  const desktopStickySearchInputRef = useRef<HTMLInputElement | null>(null);
  const desktopInlineSearchInputRef = useRef<HTMLInputElement | null>(null);
  const wasDesktopStickyFocusedRef = useRef<boolean>(false);
  const desktopQuickScrollStateRef = useRef(INITIAL_SMART_SCROLL_REVEAL_STATE);
  const detailActionDropdownRef = useRef<HTMLDivElement | null>(null);
  const [initialGateLogo] = useState<string | null>(() =>
    initialRoute.slug ? (getFastStoreLogo(initialRoute.slug, undefined) || null) : null,
  );
  const hasOverlayOpenRef = useRef<boolean>(false);
  const checkHasActiveModalOverlay = useCallback(() => hasOverlayOpenRef.current, []);

  const [showStickyQuickSearch, setShowStickyQuickSearch] = useState(false);
  const [openCardActionMenuId, setOpenCardActionMenuId] = useState<number | null>(null);
  const [showDetailActionDropdown, setShowDetailActionDropdown] = useState(false);
  const [initialCatalogChunkReady, setInitialCatalogChunkReady] = useState<boolean>(() =>
    desktopCatalogViewLazy.isLoaded(),
  );
  const [initialAboutChunkReady, setInitialAboutChunkReady] = useState<boolean>(
    initialRoute.initialTab !== 'about',
  );
  const [initialDetailChunkReady, setInitialDetailChunkReady] = useState<boolean>(() =>
    initialRoute.initialItemId === null || desktopProductDetailLazy.isLoaded(),
  );

  useEffect(() => {
    let active = true;
    const catalogPromise = desktopCatalogViewLazy.preload();
    if (initialRoute.initialTab === 'about') {
      void Promise.all([
        catalogPromise,
        import('../views/DesktopStorefrontCatalogView').then((m) => m.preloadDesktopStorefrontAboutTab()),
      ]).finally(() => {
        if (active) {
          setInitialCatalogChunkReady(true);
          setInitialAboutChunkReady(true);
        }
      });
    } else {
      void catalogPromise.finally(() => {
        if (active) setInitialCatalogChunkReady(true);
      });
    }
    if (initialRoute.initialItemId !== null) {
      void desktopProductDetailLazy.preload().finally(() => {
        if (active) setInitialDetailChunkReady(true);
      });
    }
    return () => {
      active = false;
    };
  }, [initialRoute.initialTab, initialRoute.initialItemId]);

  const customDomainSlug = getCustomDomainMeta().slug;

  const handleSyncAnalytics = useCallback((measurementId: string, enabled: boolean) => {
    initGoogleAnalytics(measurementId, enabled);
    trackPageView(window.location.pathname + window.location.search);
  }, []);

  const handleSyncAdSense = useCallback(
    (pSettings: Record<string, any>, storeSettings: any, itemCount: number, isCatalogTab: boolean) => {
      syncGoogleAdSenseHead(pSettings, {
        storePlan: storeSettings?.plan,
        isAdminView: false,
        isPublicCatalog: isCatalogTab,
        pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
        itemCount,
        isSuspended: Boolean(storeSettings?.is_suspended),
        dormancyStatus: storeSettings?.dormancy_status,
        isBlacklisted: Boolean(storeSettings?.is_blacklisted),
      });
    },
    [],
  );

  const ctrl = usePublicStorefrontController({
    initialRoute,
    pageSize: 16,
    apiBase: PUBLIC_API_BASE,
    customDomainSlug,
    hasActiveModalOverlay: checkHasActiveModalOverlay,
    onSyncAnalytics: handleSyncAnalytics,
    onSyncAdSense: handleSyncAdSense,
    onSwitchToFullWorkspace,
  });

  useLayoutEffect(() => {
    hasOverlayOpenRef.current = Boolean(
      ctrl.actionMenuData ||
        ctrl.reportModalData ||
        ctrl.showPurchaseOptions ||
        ctrl.showRekberExplainerModal ||
        ctrl.showLightbox ||
        ctrl.showShareStoreModal ||
        ctrl.shareItemTarget ||
        ctrl.externalUrlWarning,
    );
  });

  const platformBranding = usePlatformBranding({
    syncHead: false,
    isStorefront: true,
    initialSettings: ctrl.platformSettings,
  });
  const dynamicPlatformLightLogo = resolveBrandingAssetSrc(platformBranding, 'light');

  const canShowStickyQuickSearch = !ctrl.error && ctrl.activeTab === 'catalog' && !ctrl.selectedFauna && !ctrl.isDetailActive;
  const [prevCanShowStickyQuickSearch, setPrevCanShowStickyQuickSearch] = useState(canShowStickyQuickSearch);
  if (prevCanShowStickyQuickSearch !== canShowStickyQuickSearch) {
    setPrevCanShowStickyQuickSearch(canShowStickyQuickSearch);
    if (!canShowStickyQuickSearch) {
      setShowStickyQuickSearch(false);
    }
  }

  // Smart scroll reveal for compact sticky quick-search bar
  const syncDesktopStickyVisibility = useCallback(() => {
    if (!canShowStickyQuickSearch) {
      desktopQuickScrollStateRef.current = { ...INITIAL_SMART_SCROLL_REVEAL_STATE };
      setShowStickyQuickSearch(false);
      return;
    }
    const currentScrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const hasScrolledPastToolbar = desktopToolbarRef.current
      ? desktopToolbarRef.current.getBoundingClientRect().bottom <= 4
      : currentScrollY > 360;

    const nextState = stepSmartScrollReveal(desktopQuickScrollStateRef.current, {
      currentScrollY,
      maxScroll,
      canShowFloatingBar: canShowStickyQuickSearch,
      hasScrolledPastTrigger: hasScrolledPastToolbar,
      hideDeltaPx: 10,
      revealDeltaPx: 6,
    });
    desktopQuickScrollStateRef.current = nextState;
    if (
      !nextState.visible &&
      typeof document !== 'undefined' &&
      document.activeElement === desktopStickySearchInputRef.current
    ) {
      wasDesktopStickyFocusedRef.current = true;
      handoffSearchInputFocus(desktopStickySearchInputRef.current, desktopInlineSearchInputRef.current);
    }
    setShowStickyQuickSearch(nextState.visible);
  }, [canShowStickyQuickSearch]);

  useEffect(() => {
    if (!canShowStickyQuickSearch) {
      desktopQuickScrollStateRef.current = { ...INITIAL_SMART_SCROLL_REVEAL_STATE };
      return;
    }
    let rafId: number | null = null;
    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        syncDesktopStickyVisibility();
      });
    };
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && typeof document !== 'undefined') {
      ro = new ResizeObserver(scheduleSync);
      ro.observe(document.documentElement);
    }
    window.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', scheduleSync, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [canShowStickyQuickSearch, syncDesktopStickyVisibility]);

  useLayoutEffect(() => {
    syncDesktopStickyVisibility();
  }, [syncDesktopStickyVisibility, ctrl.serverCatalogItems.length, ctrl.isCatalogLoading, ctrl.totalCatalogItemsCount]);

  useLayoutEffect(() => {
    if (!showStickyQuickSearch && wasDesktopStickyFocusedRef.current) {
      wasDesktopStickyFocusedRef.current = false;
      handoffSearchInputFocus(desktopStickySearchInputRef.current, desktopInlineSearchInputRef.current);
    }
  }, [showStickyQuickSearch]);

  // Close open card action menu on outside click or Escape
  useEffect(() => {
    if (openCardActionMenuId === null) return;
    const onDocClick = () => setOpenCardActionMenuId(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenCardActionMenuId(null);
    };
    document.addEventListener('click', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('click', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openCardActionMenuId]);

  // Close product detail action dropdown on outside click or Escape
  useEffect(() => {
    if (!showDetailActionDropdown) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (detailActionDropdownRef.current && !detailActionDropdownRef.current.contains(e.target as Node)) {
        setShowDetailActionDropdown(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowDetailActionDropdown(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showDetailActionDropdown]);

  // LIFO Modal Back Handlers
  useModalBackHandler({
    isOpen: ctrl.showShareStoreModal || Boolean(ctrl.shareItemTarget),
    onClose: () => {
      if (ctrl.shareItemTarget) ctrl.setShareItemTarget(null);
      else ctrl.setShowShareStoreModal(false);
    },
    modalId: 'desktop_public_share_modal',
  });
  useModalBackHandler({
    isOpen: Boolean(ctrl.reportModalData),
    onClose: () => {
      if (ctrl.isSubmittingReport) return;
      ctrl.setReportModalData(null);
      ctrl.setReportFormError(null);
    },
    modalId: 'desktop_public_report_modal',
  });
  useModalBackHandler({
    isOpen: ctrl.showPurchaseOptions,
    onClose: () => {
      ctrl.setShowPurchaseOptions(false);
      ctrl.setShowMarketplacesSubMenu(false);
    },
    modalId: 'desktop_public_purchase_modal',
  });
  useModalBackHandler({
    isOpen: ctrl.showPurchaseOptions && ctrl.showMarketplacesSubMenu,
    onClose: () => ctrl.setShowMarketplacesSubMenu(false),
    modalId: 'desktop_public_purchase_marketplace_submenu',
  });
  useModalBackHandler({
    isOpen: ctrl.showRekberExplainerModal,
    onClose: () => ctrl.setShowRekberExplainerModal(false),
    modalId: 'desktop_public_rekber_modal',
  });
  useModalBackHandler({
    isOpen: ctrl.showLightbox,
    onClose: () => ctrl.setShowLightbox(false),
    modalId: 'desktop_public_lightbox',
  });
  useModalBackHandler({
    isOpen: Boolean(ctrl.actionMenuData),
    onClose: () => ctrl.setActionMenuData(null),
    modalId: 'desktop_public_action_menu',
  });

  const handleSafeExternalRedirect = useCallback(async (rawUrl?: string, e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (!rawUrl || !rawUrl.trim()) return;
    const trimmed = rawUrl.trim();
    const targetUrl = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const { checkUrlSecurity } = await import('../utils/urlSecurity');
      const sec = checkUrlSecurity(targetUrl);
      if (sec.isSafe && !sec.requiresWarning) {
        window.open(sec.sanitizedUrl || targetUrl, '_blank', 'noopener,noreferrer');
      } else {
        ctrl.setExternalUrlWarning(targetUrl);
      }
    } catch {
      ctrl.setExternalUrlWarning(targetUrl);
    }
  }, [ctrl]);

  const handlePortalHandoff = useCallback(
    (nextTab?: any) => {
      const target = nextTab === 'register' ? '/register' : nextTab === 'login' ? '/login' : '/';
      window.history.pushState({}, '', target);
      onSwitchToFullWorkspace(target);
    },
    [onSwitchToFullWorkspace],
  );

  const handleSetStoreSlugHandoff = useCallback(
    (nextSlug: any) => {
      if (!nextSlug) {
        window.history.pushState({}, '', '/');
        onSwitchToFullWorkspace('/');
      } else if (typeof nextSlug === 'string') {
        ctrl.setStoreSlug(nextSlug);
      }
    },
    [ctrl, onSwitchToFullWorkspace],
  );

  useEffect(() => {
    if (ctrl.loading || ctrl.error) return;
    const timer = window.setTimeout(() => {
      void import('../views/DesktopStorefrontAboutTab');
      void import('../views/DesktopProductDetailView');
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [ctrl.loading, ctrl.error]);

  const handleFetchDetailsWithPreview = useCallback(
    (id: number, options?: { historyMode?: 'push' | 'replace' | 'none'; previewItem?: any }) => {
      const previewItem = options?.previewItem ?? ctrl.serverCatalogItems.find((x) => x.id === id);
      return ctrl.fetchDetails(id, {
        historyMode: options?.historyMode ?? 'push',
        previewItem,
      });
    },
    [ctrl],
  );

  const desktopCatalogSkeletonNode = (
    <StorefrontSkeletonGate slug={ctrl.storeSlug || initialRoute.slug} formFactor="desktop" mode="catalog" />
  );
  const desktopAboutSkeletonNode = (
    <StorefrontSkeletonGate slug={ctrl.storeSlug || initialRoute.slug} formFactor="desktop" mode="about" />
  );
  const desktopDetailSkeletonNode = (
    <StorefrontSkeletonGate slug={ctrl.storeSlug || initialRoute.slug} formFactor="desktop" mode="detail" />
  );
  const desktopInnerCatalogSkeletonNode = (
    <StorefrontSkeletonGate
      slug={ctrl.storeSlug || initialRoute.slug}
      formFactor="desktop"
      mode="catalog"
      hideHeader={true}
    />
  );
  const desktopInnerAboutSkeletonNode = (
    <StorefrontSkeletonGate
      slug={ctrl.storeSlug || initialRoute.slug}
      formFactor="desktop"
      mode="about"
      hideHeader={true}
    />
  );

  const hasPendingDetailParam =
    typeof window !== 'undefined' && /[?&]item=\d+/i.test(window.location.search);

  if (
    !ctrl.error &&
    (ctrl.isDetailActive || (ctrl.loading && hasPendingDetailParam)) &&
    (!ctrl.selectedFauna || !initialDetailChunkReady)
  ) {
    return desktopDetailSkeletonNode;
  }

  const awaitingInitialCatalog =
    !ctrl.isDetailActive &&
    !hasPendingDetailParam &&
    !ctrl.isStoreSuspended &&
    (!initialCatalogChunkReady ||
      (ctrl.activeTab === 'catalog' && !ctrl.hasInitialCatalogSettled) ||
      (ctrl.activeTab === 'about' && !initialAboutChunkReady));

  if (!ctrl.error && (ctrl.loading || awaitingInitialCatalog) && !hasPendingDetailParam) {
    return ctrl.activeTab === 'about' ? desktopAboutSkeletonNode : desktopCatalogSkeletonNode;
  }

  const hasAnyPublicOverlayOpen = Boolean(
    ctrl.actionMenuData ||
      ctrl.reportModalData ||
      ctrl.showPurchaseOptions ||
      ctrl.showRekberExplainerModal,
  );

  const detailImages: string[] =
    ctrl.selectedFauna &&
    Array.isArray(ctrl.selectedFauna.detailed_info?.images) &&
    ctrl.selectedFauna.detailed_info.images.length > 0
      ? ctrl.selectedFauna.detailed_info.images
      : ctrl.selectedFauna?.image_url
        ? [ctrl.selectedFauna.image_url]
        : [];

  return (
    <>
      {ctrl.isDetailActive ? (
        ctrl.selectedFauna ? (
          <React.Suspense fallback={desktopDetailSkeletonNode}>
            <DesktopProductDetailView
              activeImageIndex={ctrl.activeImageIndex}
              detailActionDropdownRef={detailActionDropdownRef}
              fetchDetails={handleFetchDetailsWithPreview}
              formatRupiah={formatPublicRupiah}
              getCatalogItemUnit={getCatalogItemUnit}
              getRecommendations={ctrl.getRecommendations}
              getStoreSlug={ctrl.getStoreSlug}
              handleCloseDetail={ctrl.handleCloseDetail}
              handleShareItem={ctrl.handleShareItem}
              isPublicPreviewMode={false}
              isStoreOwner={false}
              isStoreSuspended={ctrl.isStoreSuspended}
              openArchiveConfirmModal={NOOP}
              openEditModal={NOOP}
              onSelectPublicCategory={ctrl.filterByCategoryFromDetail}
              platformSettings={ctrl.platformSettings}
              renderStoreOwnerPreviewBar={NOOP_RENDER_PREVIEW}
              selectedFauna={ctrl.selectedFauna}
              setActiveImageIndex={ctrl.setActiveImageIndex}
              setAdminTab={NOOP}
              setItemToDelete={NOOP}
              setLightboxIndex={ctrl.setLightboxIndex}
              setMasterCategoryContextTab={NOOP}
              setPurchaseQty={ctrl.setPurchaseQty}
              setReportEmail={ctrl.setReportEmail}
              setReportModalData={ctrl.setReportModalData}
              setReportNotes={ctrl.setReportNotes}
              setReportReason={ctrl.setReportReason}
              setShowDetailActionDropdown={setShowDetailActionDropdown}
              setShowLightbox={ctrl.setShowLightbox}
              setShowMarketplacesSubMenu={ctrl.setShowMarketplacesSubMenu}
              setShowPurchaseOptions={ctrl.setShowPurchaseOptions}
              setShowSubscriptionModal={NOOP}
              settings={ctrl.settings}
              showDetailActionDropdown={showDetailActionDropdown}
              showToast={ctrl.showToast}
              storeSlug={ctrl.storeSlug}
              storeWAContacts={ctrl.storeWAContacts}
              trackAnalytics={ctrl.trackAnalytics}
              view="catalog"
            />
          </React.Suspense>
        ) : (
          desktopDetailSkeletonNode
        )
      ) : (
        <div className="animate-fade-in" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
          <DesktopStorefrontHeader
            view="catalog"
            error={ctrl.error}
            settings={ctrl.settings}
            activePublicTab={ctrl.activeTab}
            totalCatalogItemsCount={ctrl.totalCatalogItemsCount}
            onSelectPublicTab={(nextTab) => {
              ctrl.setSelectedFauna(null);
              ctrl.clearActiveDetailItemId();
              startTransition(() => {
                ctrl.setActiveTab(nextTab);
              });
              const slug = ctrl.storeSlug || '';
              if (slug) {
                if (nextTab === 'about') {
                  window.history.pushState({}, '', buildPublicAboutPath(slug, window.location.search));
                } else {
                  const basePath = buildPublicStorePath(slug);
                  const qs = buildCatalogFilterSearch(ctrl.activeCatalogFilters, window.location.search, { preserveItem: false });
                  window.history.pushState({}, '', `${basePath}${qs}`);
                }
              }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            goToCatalog={ctrl.goToCatalog}
            handleShareStore={ctrl.handleShareStore}
            handleReportStore={ctrl.handleReportStore}
            setActionMenuData={ctrl.setActionMenuData}
          />

          {!ctrl.error && ctrl.activeTab === 'catalog' && !ctrl.selectedFauna && showStickyQuickSearch && (
            <React.Suspense fallback={null}>
              <DesktopStorefrontQuickFilterBar
                availableCategories={ctrl.facets.availableCategories}
                availableProductTypes={ctrl.facets.availableProductTypes}
                availableSubTypes={ctrl.facets.availableSubTypes}
                catalogMetrics={ctrl.catalogMetrics}
                categoryCounts={ctrl.facets.categoryCounts}
                classFilter={ctrl.classFilter}
                faunas={ctrl.serverCatalogItems}
                filteredFaunas={ctrl.serverCatalogItems}
                getSubtypeLabel={getPublicSubtypeLabel}
                habitatFilter={ctrl.habitatFilter}
                isPublicPreviewMode={false}
                productTypeCounts={ctrl.facets.productTypeCounts}
                productTypeFilter={ctrl.productTypeFilter}
                search={ctrl.search}
                serverPagination={ctrl.serverPagination}
                setClassFilter={ctrl.setClassFilter}
                setHabitatFilter={ctrl.setHabitatFilter}
                setProductTypeFilter={ctrl.setProductTypeFilter}
                setSearch={ctrl.setSearch}
                setSortBy={ctrl.setSortBy}
                settings={ctrl.settings}
                showStickyQuickSearch={showStickyQuickSearch}
                sortBy={ctrl.sortBy}
                stickySearchInputRef={desktopStickySearchInputRef}
                storefrontWA={ctrl.storefrontWA}
                subTypeCounts={ctrl.facets.subTypeCounts}
                totalCatalogItemsCount={ctrl.totalCatalogItemsCount}
              />
            </React.Suspense>
          )}

          <ErrorBoundary sectionName="Konten Utama (Desktop)">
            <main className="container" style={{ paddingBottom: '4rem' }}>
              {ctrl.error ? (
                <DesktopNotFoundCard storeSlug={ctrl.storeSlug || initialRoute.slug} />
              ) : (
                <React.Suspense
                  fallback={
                    ctrl.activeTab === 'about'
                      ? desktopInnerAboutSkeletonNode
                      : desktopInnerCatalogSkeletonNode
                  }
                >
                  <DesktopStorefrontCatalogView
                    activeDetailItemIdRef={ctrl.activeDetailItemIdRef}
                    activePublicTab={ctrl.activeTab}
                    availableCategories={ctrl.facets.availableCategories}
                    availableProductTypes={ctrl.facets.availableProductTypes}
                    availableSubTypes={ctrl.facets.availableSubTypes}
                    catalogMetrics={ctrl.catalogMetrics}
                    categoryCounts={ctrl.facets.categoryCounts}
                    classFilter={ctrl.classFilter}
                    debouncedSearch={ctrl.debouncedSearch}
                    desktopToolbarRef={desktopToolbarRef}
                    error={ctrl.error}
                    fetchDetails={handleFetchDetailsWithPreview}
                    fetchServerCatalog={ctrl.fetchServerCatalog}
                    filteredFaunas={ctrl.serverCatalogItems}
                    formatRupiah={formatPublicRupiah}
                    getStoreSlug={ctrl.getStoreSlug}
                    getSubtypeLabel={getPublicSubtypeLabel}
                    habitatFilter={ctrl.habitatFilter}
                    handleSafeExternalRedirect={handleSafeExternalRedirect}
                    handleShareItem={ctrl.handleShareItem}
                    handleShareStore={ctrl.handleShareStore}
                    inlineSearchInputRef={desktopInlineSearchInputRef}
                    isCatalogLoading={ctrl.isCatalogLoading}
                    isFetchingMore={ctrl.isFetchingMore}
                    isStoreOwner={false}
                    isStoreSuspended={ctrl.isStoreSuspended}
                    loading={ctrl.loading}
                    openCardActionMenuId={openCardActionMenuId}
                    openCreateModal={NOOP}
                    platformSettings={ctrl.platformSettings}
                    productTypeCounts={ctrl.facets.productTypeCounts}
                    productTypeFilter={ctrl.productTypeFilter}
                    search={ctrl.search}
                    serverCatalogItems={ctrl.serverCatalogItems}
                    serverPagination={ctrl.serverPagination}
                    setActivePublicTab={ctrl.setActiveTab}
                    setClassFilter={ctrl.setClassFilter}
                    setHabitatFilter={ctrl.setHabitatFilter}
                    setOpenCardActionMenuId={setOpenCardActionMenuId}
                    setPortalTab={handlePortalHandoff}
                    setProductTypeFilter={ctrl.setProductTypeFilter}
                    setRegisterStep={NOOP}
                    setReportEmail={ctrl.setReportEmail}
                    setReportModalData={ctrl.setReportModalData}
                    setReportNotes={ctrl.setReportNotes}
                    setReportReason={ctrl.setReportReason}
                    setSearch={ctrl.setSearch}
                    setSelectedFauna={ctrl.setSelectedFauna}
                    setShowSubscriptionModal={NOOP}
                    setSortBy={ctrl.setSortBy}
                    setStoreSlug={handleSetStoreSlugHandoff}
                    settings={ctrl.settings}
                    sortBy={ctrl.sortBy}
                    storeSlug={ctrl.storeSlug}
                    storefrontWA={ctrl.storefrontWA}
                    subTypeCounts={ctrl.facets.subTypeCounts}
                    totalCatalogItemsCount={ctrl.totalCatalogItemsCount}
                  />
                </React.Suspense>
              )}
            </main>
          </ErrorBoundary>
        </div>
      )}

      {hasAnyPublicOverlayOpen && (
        <ErrorBoundary
          sectionName="Panel Aksi"
          onReset={() => {
            ctrl.setActionMenuData(null);
            ctrl.setReportModalData(null);
            ctrl.setShowPurchaseOptions(false);
            ctrl.setShowMarketplacesSubMenu(false);
            ctrl.setShowRekberExplainerModal(false);
          }}
        >
          <React.Suspense fallback={null}>
            <DesktopPublicOverlayModals
              actionMenuData={ctrl.actionMenuData}
              activePolicyModal={null}
              adminUser={null}
              formatPolicyEffectiveDate={() => '1 Januari 2025'}
              formatRupiah={formatPublicRupiah}
              getCatalogItemUnit={getCatalogItemUnit}
              getCleanDomain={getPublicCleanDomain}
              getStoreSlug={ctrl.getStoreSlug}
              handleLogout={NOOP}
              handleSafeExternalRedirect={handleSafeExternalRedirect}
              handleShareItem={ctrl.handleShareItem}
              handleShareStore={ctrl.handleShareStore}
              isStoreOwner={false}
              isSubmittingReport={ctrl.isSubmittingReport}
              platformSettings={ctrl.platformSettings}
              policies={{}}
              reportEmail={ctrl.reportEmail}
              reportFormError={ctrl.reportFormError}
              reportModalData={ctrl.reportModalData}
              reportNotes={ctrl.reportNotes}
              reportReason={ctrl.reportReason}
              selectedFauna={ctrl.selectedFauna}
              setActionMenuData={ctrl.setActionMenuData}
              setActivePolicyModal={NOOP}
              setIsSubmittingReport={ctrl.setIsSubmittingReport}
              setReportEmail={ctrl.setReportEmail}
              setReportFormError={ctrl.setReportFormError}
              setReportModalData={ctrl.setReportModalData}
              setReportNotes={ctrl.setReportNotes}
              setReportReason={ctrl.setReportReason}
              setShowMarketplacesSubMenu={ctrl.setShowMarketplacesSubMenu}
              setShowPurchaseOptions={ctrl.setShowPurchaseOptions}
              setShowQuickPolicyModal={NOOP}
              setShowRekberExplainerModal={ctrl.setShowRekberExplainerModal}
              setView={() => handlePortalHandoff('login')}
              settings={ctrl.settings}
              showMarketplacesSubMenu={ctrl.showMarketplacesSubMenu}
              showPurchaseOptions={ctrl.showPurchaseOptions}
              showQuickPolicyModal={false}
              showRekberExplainerModal={ctrl.showRekberExplainerModal}
              showToast={ctrl.showToast}
              storeSlug={ctrl.storeSlug}
              storeWAContacts={ctrl.storeWAContacts}
              trackAnalytics={ctrl.trackAnalytics}
            />
          </React.Suspense>
        </ErrorBoundary>
      )}

      {(ctrl.showShareStoreModal || Boolean(ctrl.shareItemTarget)) && (
        <ErrorBoundary
          sectionName="Bagikan Katalog"
          onReset={() => {
            ctrl.setShareItemTarget(null);
            ctrl.setShowShareStoreModal(false);
          }}
        >
          <React.Suspense fallback={null}>
            <UnifiedShareModal
              isOpen={ctrl.showShareStoreModal || Boolean(ctrl.shareItemTarget)}
              formFactor="desktop"
              onClose={() => {
                if (ctrl.shareItemTarget) {
                  ctrl.setShareItemTarget(null);
                  return;
                }
                ctrl.setShowShareStoreModal(false);
              }}
              store={{
                storeSlug: ctrl.storeSlug || '',
                storeTitle: ctrl.settings.store_title,
                storeLogoUrl: ctrl.settings.store_logo_url,
                storeCoverUrl: ctrl.settings.store_cover_url,
                storeCoverPosition: ctrl.settings.store_cover_position,
                storeSlogan: ctrl.settings.about_slogan || ctrl.settings.store_slogan,
                aboutDescription: ctrl.settings.about_description,
                storeTheme: ctrl.settings.store_theme,
                themeConfig: ctrl.settings.theme_config,
                plan: ctrl.settings.plan,
                customDomain: (ctrl.settings as any).custom_domain,
                customDomainStatus: (ctrl.settings as any).custom_domain_status,
              }}
              target={ctrl.shareItemTarget ? { kind: 'item', item: ctrl.shareItemTarget } : { kind: 'store' }}
              onToast={ctrl.showToast}
            />
          </React.Suspense>
        </ErrorBoundary>
      )}

      {ctrl.showLightbox && detailImages.length > 0 && (
        <React.Suspense fallback={null}>
          <ResponsiveImageLightbox
            isOpen={ctrl.showLightbox}
            images={detailImages.map((src, idx) => ({
              src,
              alt: `${ctrl.selectedFauna?.name || 'Produk'} ${idx + 1}`,
              title: ctrl.selectedFauna?.name,
            }))}
            currentIndex={ctrl.lightboxIndex}
            onIndexChange={ctrl.setLightboxIndex}
            onClose={() => ctrl.setShowLightbox(false)}
            formFactor="desktop"
          />
        </React.Suspense>
      )}

      {ctrl.externalUrlWarning && (
        <React.Suspense fallback={null}>
          <ExternalLinkWarningModal
            url={ctrl.externalUrlWarning}
            onClose={() => ctrl.setExternalUrlWarning(null)}
          />
        </React.Suspense>
      )}

      <SwipeableToast toast={ctrl.toast} onClose={() => ctrl.setToast(null)} position="top" />

      <SharedBackToTopButton
        formFactor="desktop"
        baseBottomPx={24}
        visibleWhen={Boolean(
          !ctrl.error &&
            ctrl.storeSlug &&
            !ctrl.isStoreSuspended &&
            !ctrl.showLightbox &&
            !ctrl.showShareStoreModal &&
            !ctrl.shareItemTarget &&
            !ctrl.showPurchaseOptions &&
            !ctrl.reportModalData,
        )}
      />

      <React.Suspense fallback={null}>
        <CookieConsentBanner
          settings={{ ...ctrl.platformSettings, ...ctrl.settings }}
          storeTitle={ctrl.settings?.store_title}
          storePlan={ctrl.settings?.plan}
          surfaceStyle={(ctrl.settings as any)?.theme_config?.surface_style}
          isAdminView={false}
          isPublicCatalog={Boolean(ctrl.storeSlug)}
          itemCount={ctrl.totalCatalogItemsCount}
          isSuspended={ctrl.isStoreSuspended}
          dormancyStatus={ctrl.settings?.dormancy_status}
          isBlacklisted={Boolean(ctrl.settings?.is_blacklisted)}
        />
      </React.Suspense>
    </>
  );
};

export default DesktopPublicStorefrontApp;
