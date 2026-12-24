import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import '../App.css';
import { resolveBrandingAssetSrc, usePlatformBranding } from '../../../shared/branding/platformBranding';
import { getCustomDomainMeta } from '../../../shared/custom-domain/hostContext';
import { SharedBackToTopButton } from '../../../shared/navigation/SharedBackToTopButton';
import { createPreloadableLazy } from '../../../shared/navigation/preloadableLazy';
import { mobileStorefrontAboutLazy, mobileStorefrontCatalogLazy } from '../components/mobile/mobileStorefrontChunks';
import { sanitizePublicRekberHref } from '../../../shared/platform/usePublicLandingData';
import type { PublicStorefrontRouteMatch } from '../../../shared/storefront/publicStorefrontRoute';
import {
  buildPublicRekberMessage,
  formatPublicRupiah,
  getPublicCleanDomain,
  usePublicStorefrontController,
} from '../../../shared/storefront/usePublicStorefrontController';
import { readServerInjectedStoreLogo } from '../../../shared/theme/loadingGateTheme';
import { StorefrontSkeletonGate } from '../../../shared/theme/StorefrontSkeletonGate';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { SwipeableToast } from '../components/SwipeableToast';
import { syncGoogleAdSenseHead } from '../utils/googleAdSense';
import { initGoogleAnalytics } from '../utils/googleAnalytics';
import { hasActiveModalOverlay, useModalBackHandler } from '../utils/navigation';
import { createSmartHeaderScrollState, stepSmartHeaderScroll } from '../utils/mobileSmartHeaderScroll';

const mobileStorefrontAppShellLazy = createPreloadableLazy(() =>
  import('../components/mobile/MobileStorefrontAppShell').then((m) => ({ default: m.MobileStorefrontAppShell })),
);
const MobileStorefrontAppShell = mobileStorefrontAppShellLazy.Component;

const mobileProductDetailLazy = createPreloadableLazy(() =>
  import('../components/mobile/MobileProductDetailView').then((m) => ({ default: m.MobileProductDetailView })),
);
const MobileProductDetailView = mobileProductDetailLazy.Component;
const MobileOverlaySheets = React.lazy(() =>
  import('../components/mobile/MobileOverlaySheets').then((m) => ({ default: m.MobileOverlaySheets })),
);
const UnifiedShareModal = React.lazy(() =>
  import('../../../shared/share/UnifiedShareModal').then((m) => ({ default: m.UnifiedShareModal })),
);
const CookieConsentBanner = React.lazy(() =>
  import('../../../shared/monetization/CookieConsentBanner').then((m) => ({ default: m.CookieConsentBanner })),
);

export interface MobilePublicStorefrontAppProps {
  initialRoute: PublicStorefrontRouteMatch;
  onSwitchToFullWorkspace: (targetPath?: string) => void;
}

type BottomSheetType =
  | 'category'
  | 'sort'
  | 'filter'
  | 'action_menu'
  | 'report'
  | 'rekber_explainer'
  | 'purchase_options';

const NOOP = () => {};
const NOOP_PREVIEW_BAR = () => null;
const PUBLIC_API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

export const MobilePublicStorefrontApp: React.FC<MobilePublicStorefrontAppProps> = ({
  initialRoute,
  onSwitchToFullWorkspace,
}) => {
  const customDomainSlug = getCustomDomainMeta().slug;
  const mobileTopStackRef = useRef<HTMLDivElement | null>(null);
  const catalogStickySentinelRef = useRef<HTMLDivElement | null>(null);
  const detailHeaderRef = useRef<HTMLElement | null>(null);
  const heroTouchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const heroSwipedRef = useRef<boolean>(false);
  const touchStartYRef = useRef<number>(0);
  const adminSheetStartYRef = useRef<number>(0);
  const [initialGateLogo] = useState<string | null>(() =>
    initialRoute.slug ? (readServerInjectedStoreLogo(initialRoute.slug)?.url || null) : null,
  );

  const [isBottomNavScrollHidden, setIsBottomNavScrollHidden] = useState(false);
  const [isFilterHidden, setIsFilterHidden] = useState(false);
  const [isDetailHeaderHidden, setIsDetailHeaderHidden] = useState(false);
  const [heroDragOffset, setHeroDragOffset] = useState(0);
  const [isHeroDragging, setIsHeroDragging] = useState(false);
  const [sheetDragY, setSheetDragY] = useState(0);
  const [isSheetDragging, setIsSheetDragging] = useState(false);
  const [closingSheet, setClosingSheet] = useState<BottomSheetType | null>(null);
  const [adminSheetDragY, setAdminSheetDragY] = useState(0);
  const [isAdminSheetDragging, setIsAdminSheetDragging] = useState(false);
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [showCategorySheet, setShowCategorySheet] = useState(false);
  const [showSortSheet, setShowSortSheet] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');
  const [activeLightboxImage, setActiveLightboxImage] = useState<string | null>(null);
  const [shareSheetTarget, setShareSheetTarget] = useState<{ kind: 'store' } | { kind: 'item'; item: any } | null>(
    initialRoute.isShareRoute && initialRoute.initialAboutSubView !== 'qrcode' ? { kind: 'store' } : null,
  );
  const [initialShellChunkReady, setInitialShellChunkReady] = useState<boolean>(() =>
    mobileStorefrontAppShellLazy.isLoaded(),
  );
  const [initialCatalogChunkReady, setInitialCatalogChunkReady] = useState<boolean>(
    initialRoute.initialItemId !== null,
  );
  const [initialAboutChunkReady, setInitialAboutChunkReady] = useState<boolean>(
    initialRoute.initialTab !== 'about',
  );
  const [initialDetailChunkReady, setInitialDetailChunkReady] = useState<boolean>(() =>
    initialRoute.initialItemId === null || mobileProductDetailLazy.isLoaded(),
  );

  useEffect(() => {
    let active = true;
    void mobileStorefrontAppShellLazy
      .preload()
      .then(() => {
        if (active) setInitialShellChunkReady(true);
      })
      .catch(() => {
        if (active) setInitialShellChunkReady(true);
      });
    if (initialRoute.initialItemId !== null) {
      void mobileProductDetailLazy.preload().finally(() => {
        if (active) setInitialDetailChunkReady(true);
      });
    } else {
      const catImports: Array<Promise<any>> = [
        mobileStorefrontCatalogLazy.preload(),
      ];
      if (initialRoute.initialTab === 'about') {
        catImports.push(
          mobileStorefrontAboutLazy.preload(),
        );
      }
      void Promise.all(catImports).finally(() => {
        if (active) {
          setInitialCatalogChunkReady(true);
          if (initialRoute.initialTab === 'about') setInitialAboutChunkReady(true);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [initialRoute.initialTab, initialRoute.initialItemId]);

  const handleSyncAnalytics = useCallback((measurementId: string, enabled: boolean) => {
    initGoogleAnalytics(measurementId, enabled);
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
    pageSize: 12,
    apiBase: PUBLIC_API_BASE,
    customDomainSlug,
    hasActiveModalOverlay,
    onSyncAnalytics: handleSyncAnalytics,
    onSyncAdSense: handleSyncAdSense,
    onSwitchToFullWorkspace,
  });

  const platformBranding = usePlatformBranding({
    syncHead: false,
    isStorefront: true,
    initialSettings: ctrl.platformSettings,
  });
  const dynamicPlatformLightLogo = resolveBrandingAssetSrc(platformBranding, 'light');

  // Reset sticky visibility when switching between Catalog and Tentang Kami tabs
  const [prevScrollResetKey, setPrevScrollResetKey] = useState(`${ctrl.activeTab}:${ctrl.aboutSubView}`);
  const currentScrollResetKey = `${ctrl.activeTab}:${ctrl.aboutSubView}`;
  if (prevScrollResetKey !== currentScrollResetKey) {
    setPrevScrollResetKey(currentScrollResetKey);
    setIsFilterHidden(false);
    setIsBottomNavScrollHidden(false);
  }

  // Auto-hide mobile filter/bottom nav on downward scroll & trigger infinite scroll near bottom
  const ctrlRef = useRef(ctrl);
  const paginationRef = useRef(ctrl.serverPagination);
  const isLoadingMoreRef = useRef(ctrl.isCatalogLoading || ctrl.isFetchingMore);
  useLayoutEffect(() => {
    ctrlRef.current = ctrl;
    paginationRef.current = ctrl.serverPagination;
    isLoadingMoreRef.current = ctrl.isCatalogLoading || ctrl.isFetchingMore;
  });

  useEffect(() => {
    const initialY = window.scrollY || document.documentElement.scrollTop || 0;
    const scrollState = createSmartHeaderScrollState(initialY);
    const bottomNavScrollState = createSmartHeaderScrollState(initialY);
    let rafId: number | null = null;

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const latestCtrl = ctrlRef.current;
        const curY = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

        const isSearchExpanded =
          mobileTopStackRef.current?.getAttribute('data-header-search-expanded') === 'true';
        const sentinelTop = catalogStickySentinelRef.current?.getBoundingClientRect().top;
        const isStillAboveCatalogFilter =
          !latestCtrl.isDetailActive &&
          latestCtrl.activeTab === 'catalog' &&
          typeof sentinelTop === 'number' &&
          sentinelTop > 12;

        const action = stepSmartHeaderScroll(scrollState, {
          curY,
          maxScroll,
          activeTab: latestCtrl.activeTab,
          forceShow: isSearchExpanded || curY <= 36 || isStillAboveCatalogFilter,
        });

        if (action === 'show') {
          setIsFilterHidden(false);
          setIsDetailHeaderHidden(false);
        } else if (action === 'hide') {
          setIsFilterHidden(true);
          setIsDetailHeaderHidden(true);
        }

        // Bottom nav tracks scroll direction independently of top hero/filter sentinel
        // so short storefronts with tall centered heroes still hide the bottom bar on scroll down.
        const bottomNavAction = stepSmartHeaderScroll(bottomNavScrollState, {
          curY,
          maxScroll,
          activeTab: latestCtrl.activeTab,
          forceShow: isSearchExpanded || curY <= 36,
        });
        if (bottomNavAction === 'show') {
          setIsBottomNavScrollHidden(false);
        } else if (bottomNavAction === 'hide') {
          setIsBottomNavScrollHidden(true);
        }

        // Infinite scroll for public catalog tab
        if (
          !latestCtrl.isDetailActive &&
          latestCtrl.activeTab === 'catalog' &&
          !isLoadingMoreRef.current &&
          paginationRef.current.hasNext
        ) {
          const remaining = document.documentElement.scrollHeight - (curY + window.innerHeight);
          if (remaining < 420) {
            isLoadingMoreRef.current = true;
            void latestCtrl.fetchServerCatalog(paginationRef.current.currentPage + 1, true);
          }
        }
      });
    };
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && typeof document !== 'undefined') {
      let lastObservedHeight = document.documentElement.scrollHeight;
      resizeObserver = new ResizeObserver(() => {
        const nextHeight = document.documentElement.scrollHeight;
        if (Math.abs(nextHeight - lastObservedHeight) < 2) return;
        lastObservedHeight = nextHeight;
        onScroll();
      });
      resizeObserver.observe(document.documentElement);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [ctrl.activeTab, ctrl.aboutSubView, ctrl.isDetailActive]);

  const handleSheetDragStart = useCallback((clientY: number) => {
    touchStartYRef.current = clientY;
    setIsSheetDragging(true);
  }, []);

  const handleSheetDragMove = useCallback((clientY: number) => {
    setIsSheetDragging((dragging) => {
      if (!dragging) return dragging;
      const delta = clientY - touchStartYRef.current;
      setSheetDragY(delta >= 0 ? delta : -24 * (1 - Math.exp(delta / 80)));
      return dragging;
    });
  }, []);

  const closeSheetWithAnimation = useCallback(
    (type: BottomSheetType) => {
      setClosingSheet(type);
      setIsSheetDragging(false);
      setTimeout(() => {
        if (type === 'category') setShowCategorySheet(false);
        if (type === 'sort') setShowSortSheet(false);
        if (type === 'filter') setShowFilterSheet(false);
        if (type === 'action_menu') ctrl.setActionMenuData(null);
        if (type === 'report') ctrl.setReportModalData(null);
        if (type === 'rekber_explainer') ctrl.setShowRekberExplainerModal(false);
        if (type === 'purchase_options') {
          ctrl.setShowPurchaseOptions(false);
          ctrl.setShowMarketplacesSubMenu(false);
        }
        setClosingSheet(null);
        setSheetDragY(0);
      }, 240);
    },
    [ctrl],
  );

  const handleSheetDragEnd = useCallback(
    (type: BottomSheetType) => {
      setIsSheetDragging(false);
      if (sheetDragY >= 70) {
        closeSheetWithAnimation(type);
      } else {
        setSheetDragY(0);
      }
    },
    [closeSheetWithAnimation, sheetDragY],
  );

  const createAdminSheetDragHandlers = useCallback(
    (onDismiss: () => void) => ({
      onTouchStart: (e: React.TouchEvent) => {
        adminSheetStartYRef.current = e.touches[0].clientY;
        setIsAdminSheetDragging(true);
      },
      onTouchMove: (e: React.TouchEvent) => {
        if (!isAdminSheetDragging) return;
        const delta = e.touches[0].clientY - adminSheetStartYRef.current;
        setAdminSheetDragY(delta > 0 ? delta : Math.max(-24, delta * 0.18));
      },
      onTouchEnd: () => {
        if (!isAdminSheetDragging) return;
        setIsAdminSheetDragging(false);
        if (adminSheetDragY >= 70) {
          onDismiss();
        }
        setAdminSheetDragY(0);
      },
    }),
    [adminSheetDragY, isAdminSheetDragging],
  );

  const closeAllTransientOverlays = useCallback(() => {
    setShowFilterSheet(false);
    setShowCategorySheet(false);
    setShowSortSheet(false);
    ctrl.setActionMenuData(null);
    ctrl.setReportModalData(null);
    ctrl.setShowPurchaseOptions(false);
    ctrl.setShowMarketplacesSubMenu(false);
    ctrl.setShowRekberExplainerModal(false);
    ctrl.setShowLightbox(false);
    setActiveLightboxImage(null);
    setShareSheetTarget(null);
  }, [ctrl]);

  // LIFO Modal Back Handlers
  useModalBackHandler({ isOpen: showFilterSheet, onClose: () => closeSheetWithAnimation('filter'), modalId: 'mobile_pub_filter' });
  useModalBackHandler({ isOpen: showCategorySheet, onClose: () => closeSheetWithAnimation('category'), modalId: 'mobile_pub_category' });
  useModalBackHandler({ isOpen: showSortSheet, onClose: () => closeSheetWithAnimation('sort'), modalId: 'mobile_pub_sort' });
  useModalBackHandler({ isOpen: Boolean(ctrl.actionMenuData), onClose: () => closeSheetWithAnimation('action_menu'), modalId: 'mobile_pub_action' });
  useModalBackHandler({ isOpen: Boolean(ctrl.reportModalData), onClose: () => closeSheetWithAnimation('report'), modalId: 'mobile_pub_report' });
  useModalBackHandler({ isOpen: ctrl.showPurchaseOptions, onClose: () => closeSheetWithAnimation('purchase_options'), modalId: 'mobile_pub_purchase' });
  useModalBackHandler({
    isOpen: ctrl.showPurchaseOptions && ctrl.showMarketplacesSubMenu,
    onClose: () => ctrl.setShowMarketplacesSubMenu(false),
    modalId: 'mobile_pub_purchase_marketplaces',
  });
  useModalBackHandler({ isOpen: ctrl.showRekberExplainerModal, onClose: () => closeSheetWithAnimation('rekber_explainer'), modalId: 'mobile_pub_rekber' });
  useModalBackHandler({ isOpen: ctrl.showLightbox, onClose: () => ctrl.setShowLightbox(false), modalId: 'mobile_pub_lightbox' });
  useModalBackHandler({ isOpen: Boolean(activeLightboxImage), onClose: () => setActiveLightboxImage(null), modalId: 'mobile_pub_img_lb' });
  // Mobile share view renders its own full-viewport scroll container; keep body scroll unlocked
  useModalBackHandler({ isOpen: Boolean(shareSheetTarget), onClose: () => setShareSheetTarget(null), modalId: 'mobile_pub_share', lockScroll: false });
  // Note: ExternalLinkWarningModal manages its own internal useModalBackHandler (no duplicate push here)

  const handleSafeExternalRedirect = useCallback(
    async (rawUrl?: string, e?: React.MouseEvent) => {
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
    },
    [ctrl],
  );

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

  const openDetailsSheet = useCallback(
    (id: number) => {
      const preview = ctrl.serverCatalogItems.find((x) => x.id === id);
      void ctrl.fetchDetails(id, { historyMode: 'push', previewItem: preview });
    },
    [ctrl],
  );

  const handleShareStore = useCallback(() => {
    setShareSheetTarget({ kind: 'store' });
  }, []);

  const handleShareItem = useCallback((item: any) => {
    setShareSheetTarget({ kind: 'item', item });
  }, []);

  const hasAnyMobileOverlayOpen = Boolean(
    (ctrl.showLightbox && ctrl.selectedFauna) ||
      activeLightboxImage ||
      showFilterSheet ||
      ctrl.actionMenuData ||
      ctrl.reportModalData ||
      showCategorySheet ||
      showSortSheet ||
      ctrl.showRekberExplainerModal ||
      ctrl.externalUrlWarning,
  );

  const isHybridStore = ctrl.facets.availableProductTypes.length > 1;

  useEffect(() => {
    if (ctrl.loading || ctrl.error) return;
    const timer = window.setTimeout(() => {
      void import('../components/mobile/MobileStorefrontAboutTab');
      void import('../components/mobile/MobileProductDetailView');
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [ctrl.loading, ctrl.error]);

  const splashCtx: Record<string, any> = {
    activeTab: ctrl.activeTab,
    dynamicPlatformLightLogo,
    getStoreSlug: ctrl.getStoreSlug,
    initialGateLogo,
    platformBranding,
    settings: ctrl.settings,
    settingsForm: ctrl.settings,
    storeSlug: ctrl.storeSlug,
    themeMode: 'light',
  };

  const mobileCatalogSkeletonNode = (
    <StorefrontSkeletonGate slug={ctrl.storeSlug || initialRoute.slug} formFactor="mobile" mode="catalog" />
  );
  const mobileAboutSkeletonNode = (
    <StorefrontSkeletonGate slug={ctrl.storeSlug || initialRoute.slug} formFactor="mobile" mode="about" />
  );
  const mobileDetailSkeletonNode = (
    <StorefrontSkeletonGate slug={ctrl.storeSlug || initialRoute.slug} formFactor="mobile" mode="detail" />
  );

  const hasPendingDetailParam =
    typeof window !== 'undefined' && /[?&]item=\d+/i.test(window.location.search);

  if (
    !ctrl.error &&
    (ctrl.isDetailActive || (ctrl.loading && hasPendingDetailParam)) &&
    (!ctrl.selectedFauna || !initialDetailChunkReady)
  ) {
    return mobileDetailSkeletonNode;
  }

  const awaitingInitialCatalog =
    !ctrl.isDetailActive &&
    !hasPendingDetailParam &&
    !ctrl.isStoreSuspended &&
    (!initialShellChunkReady ||
      !initialCatalogChunkReady ||
      (ctrl.activeTab === 'catalog' && !ctrl.hasInitialCatalogSettled) ||
      (ctrl.activeTab === 'about' && !initialAboutChunkReady));

  if (!ctrl.error && (ctrl.loading || awaitingInitialCatalog) && !hasPendingDetailParam) {
    return ctrl.activeTab === 'about' ? mobileAboutSkeletonNode : mobileCatalogSkeletonNode;
  }

  const isBottomNavRouteAllowed = Boolean(
    !ctrl.isStoreSuspended &&
      !ctrl.isDetailActive &&
      !(ctrl.activeTab === 'about' && ctrl.aboutSubView === 'qrcode'),
  );
  const isBottomNavVisible = isBottomNavRouteAllowed;

  const appViewCtx: Record<string, any> = {
    ...splashCtx,
    aboutSubView: ctrl.aboutSubView,
    actionMenuData: ctrl.actionMenuData,
    activeImageIndex: ctrl.activeImageIndex,
    activeLightboxImage,
    adminSheetDragY,
    adminSubTab: 'items',
    adminUser: null,
    availableCategories: ctrl.facets.availableCategories,
    availableProductTypes: ctrl.facets.availableProductTypes,
    availableSubTypes: ctrl.facets.availableSubTypes,
    catalogMetrics: ctrl.catalogMetrics,
    catalogStickySentinelRef,
    categoryCounts: ctrl.facets.categoryCounts,
    categorySearch,
    classFilter: ctrl.classFilter,
    closeAllTransientOverlays,
    closeSheetWithAnimation,
    closingSheet,
    createAdminSheetDragHandlers,
    debouncedSearch: ctrl.debouncedSearch,
    detailHeaderRef,
    error: ctrl.error,
    externalUrlWarning: ctrl.externalUrlWarning,
    faunaToDelete: null,
    faunas: ctrl.serverCatalogItems,
    fetchServerCatalog: ctrl.fetchServerCatalog,
    filteredFaunas: ctrl.serverCatalogItems,
    formatPrice: formatPublicRupiah,
    formatRupiah: formatPublicRupiah,
    generateRekberMessage: buildPublicRekberMessage,
    getCleanDomain: getPublicCleanDomain,
    getRecommendations: ctrl.getRecommendations,
    goToAbout: ctrl.goToAbout,
    goToCatalog: ctrl.goToCatalog,
    habitatFilter: ctrl.habitatFilter,
    handleCloseDetailSheet: ctrl.handleCloseDetail,
    onSelectPublicCategory: ctrl.filterByCategoryFromDetail,
    handleLogout: NOOP,
    handleSafeExternalRedirect,
    handleShareItem,
    handleShareStore,
    handleSheetDragEnd,
    handleSheetDragMove,
    handleSheetDragStart,
    heroDragOffset,
    heroSwipedRef,
    heroTouchStartRef,
    isAdminSheetDragging,
    isBottomNavVisible,
    isBottomNavScrollHidden,
    isCatalogLoading: ctrl.isCatalogLoading,
    isDetailActive: ctrl.isDetailActive,
    isDetailHeaderHidden,
    isFetchingMore: ctrl.isFetchingMore,
    isFilterHidden,
    isHeroDragging,
    isHybridStore,
    isPublicPreviewMode: false,
    isSheetDragging,
    isStoreOwner: false,
    isStoreSuspended: ctrl.isStoreSuspended,
    isSubmittingReport: ctrl.isSubmittingReport,
    isSuspendedAccountState: false,
    lightboxIndex: ctrl.lightboxIndex,
    loading: ctrl.loading,
    loadingMore: ctrl.isFetchingMore,
    mobileTopStackRef,
    openArchiveConfirmModal: NOOP,
    openCreateSheet: NOOP,
    openDetailsSheet,
    openEditSheet: NOOP,
    openStoreChooserModal: NOOP,
    platformSettings: ctrl.platformSettings,
    productTypeCounts: ctrl.facets.productTypeCounts,
    productTypeFilter: ctrl.productTypeFilter,
    publicCategoryCounts: ctrl.facets.categoryCounts,
    purchaseQty: ctrl.purchaseQty,
    renderMobilePreviewBar: NOOP_PREVIEW_BAR,
    reportEmail: ctrl.reportEmail,
    reportFormError: ctrl.reportFormError,
    reportModalData: ctrl.reportModalData,
    reportNotes: ctrl.reportNotes,
    reportReason: ctrl.reportReason,
    resolveSafeRekberHref: sanitizePublicRekberHref,
    search: ctrl.search,
    selectedFauna: ctrl.selectedFauna,
    serverCatalogItems: ctrl.serverCatalogItems,
    serverPagination: ctrl.serverPagination,
    setAboutSubView: ctrl.setAboutSubView,
    setActionMenuData: ctrl.setActionMenuData,
    setActiveImageIndex: ctrl.setActiveImageIndex,
    setActiveLightboxImage,
    setActiveTab: (next: any) => {
      if (next === 'admin') {
        handlePortalHandoff('login');
        return;
      }
      ctrl.setActiveTab(next);
    },
    setAdminSubTab: NOOP,
    setCategorySearch,
    setClassFilter: ctrl.setClassFilter,
    setExternalUrlWarning: ctrl.setExternalUrlWarning,
    setFaunaToDelete: NOOP,
    setHabitatFilter: ctrl.setHabitatFilter,
    setHeroDragOffset,
    setIsCreatingTicket: NOOP,
    setIsDetailActive: ctrl.setIsDetailActive,
    setIsHeroDragging,
    setIsSubmittingReport: ctrl.setIsSubmittingReport,
    setLightboxIndex: ctrl.setLightboxIndex,
    setNewTicketForm: NOOP,
    setPortalTab: handlePortalHandoff,
    setProductTypeFilter: ctrl.setProductTypeFilter,
    setPurchaseQty: ctrl.setPurchaseQty,
    setRegisterStep: NOOP,
    setReportEmail: ctrl.setReportEmail,
    setReportFormError: ctrl.setReportFormError,
    setReportModalData: ctrl.setReportModalData,
    setReportNotes: ctrl.setReportNotes,
    setReportReason: ctrl.setReportReason,
    setSearch: ctrl.setSearch,
    setSelectedFauna: ctrl.setSelectedFauna,
    setShowCategorySheet,
    setShowFilterSheet,
    setShowLightbox: ctrl.setShowLightbox,
    setShowMarketplacesSubMenu: ctrl.setShowMarketplacesSubMenu,
    setShowPurchaseOptions: ctrl.setShowPurchaseOptions,
    setShowRekberExplainerModal: ctrl.setShowRekberExplainerModal,
    setShowSortSheet,
    setSortBy: ctrl.setSortBy,
    setStoreSlug: handleSetStoreSlugHandoff,
    sheetDragY,
    showCategorySheet,
    showFilterSheet,
    showLightbox: ctrl.showLightbox,
    showMarketplacesSubMenu: ctrl.showMarketplacesSubMenu,
    showPurchaseOptions: ctrl.showPurchaseOptions,
    showRekberExplainerModal: ctrl.showRekberExplainerModal,
    showSortSheet,
    showToast: ctrl.showToast,
    sortBy: ctrl.sortBy,
    storeQuota: null,
    storeWAContacts: ctrl.storeWAContacts,
    storefrontWA: ctrl.storefrontWA,
    subTypeCounts: ctrl.facets.subTypeCounts,
    token: null,
    totalCatalogItemsCount: ctrl.totalCatalogItemsCount,
    trackAnalytics: ctrl.trackAnalytics,
  };

  return (
    <>
      {shareSheetTarget ? (
        <ErrorBoundary sectionName="Bagikan Katalog" onReset={() => setShareSheetTarget(null)}>
          <React.Suspense fallback={null}>
            <UnifiedShareModal
              isOpen={true}
              formFactor="mobile"
              onClose={() => setShareSheetTarget(null)}
              store={{
                storeSlug: ctrl.storeSlug || '',
                storeTitle: ctrl.settings?.store_title,
                storeLogoUrl: ctrl.settings?.store_logo_url,
                storeCoverUrl: ctrl.settings?.store_cover_url,
                storeCoverPosition: ctrl.settings?.store_cover_position,
                storeSlogan: ctrl.settings?.about_slogan || ctrl.settings?.store_slogan,
                aboutDescription: ctrl.settings?.about_description,
                storeTheme: ctrl.settings?.store_theme,
                themeConfig: ctrl.settings?.theme_config,
                plan: ctrl.settings?.plan,
                customDomain: (ctrl.settings as any)?.custom_domain,
                customDomainStatus: (ctrl.settings as any)?.custom_domain_status,
              }}
              target={shareSheetTarget}
              onToast={ctrl.showToast}
            />
          </React.Suspense>
        </ErrorBoundary>
      ) : ctrl.isDetailActive ? (
        <React.Suspense fallback={mobileDetailSkeletonNode}>
          <MobileProductDetailView ctx={appViewCtx} />
        </React.Suspense>
      ) : (
        <React.Suspense
          fallback={
            ctrl.activeTab === 'about'
              ? mobileAboutSkeletonNode
              : mobileCatalogSkeletonNode
          }
        >
          <MobileStorefrontAppShell ctx={appViewCtx} />
        </React.Suspense>
      )}

      {hasAnyMobileOverlayOpen && (
        <ErrorBoundary sectionName="Panel Aksi" onReset={closeAllTransientOverlays}>
          <React.Suspense fallback={null}>
            <MobileOverlaySheets ctx={appViewCtx} />
          </React.Suspense>
        </ErrorBoundary>
      )}

      <SwipeableToast toast={ctrl.toast} onClose={() => ctrl.setToast(null)} position="top" />

      <SharedBackToTopButton
        formFactor="mobile"
        baseBottomPx={isBottomNavRouteAllowed && !isBottomNavScrollHidden ? 77 : 20}
        visibleWhen={Boolean(
          !ctrl.error &&
            ctrl.storeSlug &&
            !ctrl.isStoreSuspended &&
            !ctrl.showLightbox &&
            !activeLightboxImage &&
            !showFilterSheet &&
            !ctrl.showPurchaseOptions &&
            !ctrl.actionMenuData &&
            !shareSheetTarget,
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
          isPublicStorefront={Boolean(ctrl.storeSlug)}
          itemCount={ctrl.totalCatalogItemsCount}
          isSuspended={ctrl.isStoreSuspended}
          dormancyStatus={ctrl.settings?.dormancy_status}
          isBlacklisted={Boolean(ctrl.settings?.is_blacklisted)}
        />
      </React.Suspense>
    </>
  );
};

export default MobilePublicStorefrontApp;
