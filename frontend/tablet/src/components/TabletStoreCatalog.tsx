import { catalogSearchCount } from '../../../shared/catalog/catalogMetricsFacets';
import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from 'react';
import '../styles/tabletPublicStorefront.css';
import { applyPublicStoreTheme } from '../../../shared/theme/merchantAdminTheme';
import {
  readCachedPublicStoreLogo,
  readCachedPublicStoreTheme,
  readCachedPublicStoreThemeConfig,
  readCachedPublicStoreTitle,
  readServerInjectedStoreLogo,
  readServerInjectedStoreTheme,
  readServerInjectedStoreTitle,
  writeCachedPublicStoreTheme,
} from '../../../shared/theme/loadingGateTheme';
import { StorefrontSkeletonGate } from '../../../shared/theme/StorefrontSkeletonGate';
import { resolveCoverObjectPosition } from '../../../shared/theme/storefrontThemeStudio';
import { formatCatalogPrice } from '../../../shared/catalog/itemFormValidation';
import { formatPriceWithUnit } from '../../../shared/catalog/measurementHelpers';
import { buildAutomotiveDirectWAMessage } from '../../../shared/catalog/purchaseActionConfig';
import { SharedCatalogEmptyState } from '../../../shared/catalog/SharedCatalogEmptyState';
import { SharedPublicProductCard } from '../../../shared/catalog/SharedPublicProductCard';
import { getNotFoundCopy } from '../../../shared/navigation/notFoundCopy';
import { scrollPageToTop, useScrollToTopOnNavigation } from '../../../shared/navigation/scrollToPageTop';
import { buildPublicStorePath, buildStorefrontNavigationPath, isOnActiveCustomDomain } from '../../../shared/custom-domain/hostContext';
import {
  buildCatalogFilterSearch,
  pushCategoryResults,
  buildPublicAboutPath,
  parseCatalogFilterFromSearch,
  syncCatalogFilterToBrowserUrl,
  type CatalogSortOption,
} from '../../../shared/storefront/catalogFilterUrl';
import { isPublicQueryAbortError, publicQueryFetch } from '../../../shared/storefront/publicQueryCache';
import { resolveStorefrontBrandingPolicy } from '../../../shared/branding/storefrontBrandingTier';
import { StorefrontAttributionFooter } from '../../../shared/branding/StorefrontAttributionFooter';
import { StorefrontFreePromoBanner } from '../../../shared/branding/StorefrontFreePromoBanner';
import { fetchPublicPlatformSettings } from '../../../shared/branding/platformBranding';
import { buildBrandMediaLightboxItem, type BrandMediaKind, type BrandMediaLightboxItem } from '../../../shared/media/brandMediaLightbox';
import { useLcpImagePreload } from '../../../shared/media/useLcpImagePreload';
import { TabletPreviewBar } from './TabletPreviewBar';
import { fetchStoreProfileDeduped, getLastStoreProfileError } from '../../../shared/store/storeProfileFetcher';
import { PublicVerifiedBadge } from '../../../shared/compliance/PublicVerifiedBadge';
import { decodeHtmlEntities } from '../../../shared/text/htmlEntities';
import {
  Store as StoreIcon,
  Search,
  MessageCircle,
  Share2,
  MapPin,
  Clock,
  ShieldAlert,
  Package,
  ChevronRight,
  ChevronLeft,
  Info,
  LayoutGrid,
  Layers,
  Flag,
  CheckCircle2,
  MoreVertical,
  Utensils,
  Wrench,
  FileCode,
  PawPrint,
  Sprout,
  Building2,
  Car,
  X,
  Compass,
  SlidersHorizontal,
  RotateCcw,
  Loader,
} from 'lucide-react';
import { INITIAL_SMART_SCROLL_REVEAL_STATE, handoffSearchInputFocus, stepSmartScrollReveal } from '../../../shared/navigation/smartScrollReveal';
import { useSmoothCatalogTransition } from '../../../shared/navigation/useSmoothCatalogTransition';
import { SharedBackToTopButton } from '../../../shared/navigation/SharedBackToTopButton';
import { SharedAboutTabSkeleton } from '../../../shared/theme/SharedAboutTabSkeleton';
import { countActiveCatalogFilters } from '../../../shared/catalog/productTypePills';
import {
  deriveCatalogFacets,
  resolveRecommendationsList,
  type CatalogMetricsFacetsPayload,
} from '../../../shared/catalog/catalogMetricsFacets';
import { ActiveCatalogFilterChips } from '../../../shared/catalog/ActiveCatalogFilterChips';
import { TabletCustomSelect } from './TabletCustomSelect';
import { useModalBackHandler, hasActiveModalOverlay } from '../utils/navigation';
import {
  parseDetailItemIdFromSearch,
  buildItemDetailUrl,
  resolveItemDetailHistoryAction,
  shouldDeferCatalogPopstateToModal,
  type ItemDetailHistoryMode,
} from '../../../shared/navigation/itemDetailHistory';
import { AdSenseUnit } from './AdSenseUnit';
import { ErrorBoundary } from './ErrorBoundary';
import { createPreloadableLazy } from '../../../shared/navigation/preloadableLazy';
import {
  buildWALink,
  getCatalogItemUnit,
  getStorefrontDefaultWA,
  parseWAContacts,
  resolveProductWAContact,
} from '../utils/tabletStorefrontContactHelpers';

const UnifiedShareModal = React.lazy(() => import('../../../shared/share/UnifiedShareModal').then((m) => ({ default: m.UnifiedShareModal })));
const TabletReportModal = React.lazy(() => import('./TabletReportModal').then((m) => ({ default: m.TabletReportModal })));
const TabletImageLightbox = React.lazy(() => import('./TabletImageLightbox').then((m) => ({ default: m.TabletImageLightbox })));
const ExternalLinkWarningModal = React.lazy(() => import('./ExternalLinkWarningModal').then((m) => ({ default: m.ExternalLinkWarningModal })));
const CatalogAdvancedFilterPanel = React.lazy(() => import('../../../shared/catalog/CatalogAdvancedFilterPanel').then((m) => ({ default: m.CatalogAdvancedFilterPanel })));
const tabletProductDetailLazy = createPreloadableLazy(() =>
  import('./TabletProductDetailView').then((m) => ({ default: m.TabletProductDetailView })),
);
const TabletProductDetailView = tabletProductDetailLazy.Component;

const tabletStoreAboutLazy = createPreloadableLazy(() =>
  import('./TabletStoreAboutView').then((m) => ({ default: m.TabletStoreAboutView })),
);
const TabletStoreAboutView = tabletStoreAboutLazy.Component;

const PUBLIC_API_BASE = ((import.meta as any).env?.VITE_API_URL || '/api').replace(/\/+$/, '');

async function publicGetJson<T = any>(path: string, slug?: string, signal?: AbortSignal): Promise<T> {
  const { data } = await publicQueryFetch<T>(`${PUBLIC_API_BASE}${path}`, {
    storeSlug: slug,
    freshMs: 30_000,
    staleMs: 180_000,
    signal,
  });
  return data;
}

async function publicSwrGet<T = any>(
  path: string,
  opts: { ttlMs: number; slug?: string; forceFresh?: boolean; signal?: AbortSignal; onFresh?: (fresh: T) => void },
): Promise<{ data: T }> {
  const freshMs = opts.ttlMs > 0 ? Math.max(opts.ttlMs, 30_000) : 0;
  const staleMs = opts.ttlMs > 0 ? Math.max(opts.ttlMs * 6, 180_000) : 0;
  const { data } = await publicQueryFetch<T>(`${PUBLIC_API_BASE}${path}`, {
    storeSlug: opts.slug,
    freshMs,
    staleMs,
    forceFresh: opts.forceFresh,
    signal: opts.signal,
    onRevalidated: opts.onFresh,
  });
  return { data };
}

export interface TabletCatalogAdContext {
  itemCount: number;
  isSuspended: boolean;
  dormancyStatus?: string;
  isBlacklisted?: boolean;
  isPublicCatalogTab: boolean;
}

export interface TabletStoreCatalogProps {
  slug: string;
  isPreviewMode?: boolean;
  onBackToAdmin?: () => void;
  onBackToExplore?: () => void;
  onAdContextChange?: (ctx: TabletCatalogAdContext) => void;
  onStoreInfoLoaded?: (info: {
    title?: string;
    logo_url?: string;
    theme?: string;
    theme_config?: any;
    plan?: string;
    is_suspended?: boolean;
    dormancy_status?: string;
    is_blacklisted?: boolean;
  }) => void;
}

export const TabletStoreCatalog: React.FC<TabletStoreCatalogProps> = ({
  slug,
  isPreviewMode = false,
  onBackToAdmin,
  onBackToExplore,
  onAdContextChange,
  onStoreInfoLoaded,
}) => {
  const [settings, setSettings] = useState<any>(() => {
    const initTitle = slug
      ? (readServerInjectedStoreTitle(slug) || readCachedPublicStoreTitle(slug))
      : null;
    const initLogo = slug
      ? (readServerInjectedStoreLogo(slug)?.url || readCachedPublicStoreLogo(slug) || null)
      : null;
    const initTheme = slug
      ? (readServerInjectedStoreTheme(slug) || readCachedPublicStoreTheme(slug) || 'navy')
      : 'navy';
    const initThemeCfg = slug ? readCachedPublicStoreThemeConfig(slug) : null;
    return {
      store_title: initTitle || slug || 'Katalog Resmi',
      store_slogan: '',
      store_logo_url: initLogo || '',
      store_cover_url: '',
      store_cover_position: 'center',
      store_theme: initTheme,
      theme_config: initThemeCfg || undefined,
      slug: slug || '',
      plan: '',
      whatsapp_number: '',
      dormancy_status: 'active',
      is_suspended: false,
      suspension_reason: 'none',
      is_blacklisted: false,
    };
  });
  const [platformSettings, setPlatformSettings] = useState<any>({});
  const [catalogMetrics, setCatalogMetrics] = useState<CatalogMetricsFacetsPayload | null>(null);
  const [detailRecommendations, setDetailRecommendations] = useState<any[] | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Tab State: 'catalog' or 'about' (Synchronized with URL params & /about path parity)
  const [activePublicTab, setActivePublicTab] = useState<'catalog' | 'about'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const cleanPath = window.location.pathname.replace(/\/+$/, '').toLowerCase();
      if (params.get('tab') === 'about' || cleanPath.endsWith('/about')) {
        return 'about';
      }
    }
    return 'catalog';
  });

  // External URL Safety Warning Modal State
  const [externalUrlWarning, setExternalUrlWarning] = useState<string | null>(null);

  // Screen Width state for Tablet Mini (< 880px) vs Tablet Lebar (>= 880px)
  const [screenWidth, setScreenWidth] = useState<number>(() => {
    return typeof window !== 'undefined' ? window.innerWidth : 1024;
  });

  useEffect(() => {
    const handleResize = () => setScreenWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    fetchPublicPlatformSettings(false)
      .then((d) => {
        if (d) setPlatformSettings(d);
      })
      .catch(() => {});
  }, []);

  const adSettings = useMemo(() => ({ ...platformSettings, ...settings }), [platformSettings, settings]);

  const isTabletMini = screenWidth < 880;

  // Detail View State (Full-Page Parity with Desktop)
  const [isDetailActive, setIsDetailActive] = useState<boolean>(false);
  const [selectedFauna, setSelectedFauna] = useState<any | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);
  const [brandMediaPreview, setBrandMediaPreview] = useState<BrandMediaLightboxItem | null>(null);
  const openBrandMediaPreview = useCallback((kind: BrandMediaKind, rawUrl?: string | null) => {
    const item = buildBrandMediaLightboxItem(kind, rawUrl, settings?.store_title);
    if (item) setBrandMediaPreview(item);
  }, [settings?.store_title]);

  // Filters & Search (2-way URL hydrated)
  const initialFilterState = useMemo(() => {
    if (typeof window === 'undefined') {
      return { search: '', productType: 'all', category: 'all', subtype: 'all', sortBy: 'newest' as CatalogSortOption, page: 1 };
    }
    return parseCatalogFilterFromSearch(window.location.search);
  }, []);
  const [search, setSearch] = useState<string>(initialFilterState.search);
  const [debouncedSearch, setDebouncedSearch] = useState<string>(initialFilterState.search);
  const [classFilter, setClassFilter] = useState<string>(initialFilterState.category);
  const [habitatFilter, setHabitatFilter] = useState<string>(initialFilterState.subtype);
  const [productTypeFilter, setProductTypeFilter] = useState<string>(initialFilterState.productType);
  const [sortBy, setSortBy] = useState<CatalogSortOption>(initialFilterState.sortBy);
  const [requestedPage, setRequestedPage] = useState<number>(initialFilterState.page);
  const catalogAbortRef = useRef<AbortController | null>(null);
  const catalogReqSeqRef = useRef<number>(0);
  const hasMountedFilterSyncRef = useRef<boolean>(false);
  const isPopstateFilterSyncRef = useRef<boolean>(false);
  const lastCommittedSearchRef = useRef<string>(initialFilterState.search);
  const initialPageConsumedRef = useRef<boolean>(false);
  const [showTabletFilterSheet, setShowTabletFilterSheet] = useState<boolean>(false);

  useModalBackHandler({
    isOpen: showTabletFilterSheet,
    onClose: () => setShowTabletFilterSheet(false),
    modalId: 'tablet-catalog-filter',
  });

  // Smart Scroll-Up Reveal Floating Filter Bar (Tablet Native Ergonomics)
  const tabletHeaderRef = useRef<HTMLElement | null>(null);
  const tabletInlineToolbarRef = useRef<HTMLDivElement | null>(null);
  const tabletStickySearchInputRef = useRef<HTMLInputElement | null>(null);
  const tabletInlineSearchInputRef = useRef<HTMLInputElement | null>(null);
  const tabletResultsStageRef = useRef<HTMLDivElement | null>(null);
  const wasTabletStickySearchFocusedRef = useRef<boolean>(false);
  const tabletQuickScrollStateRef = useRef(INITIAL_SMART_SCROLL_REVEAL_STATE);
  const [showStickyFilterBar, setShowStickyFilterBar] = useState<boolean>(false);
  const [tabletHeaderHeight, setTabletHeaderHeight] = useState<number>(61);

  const hasSettings = Boolean(settings);
  useEffect(() => {
    const hdr = tabletHeaderRef.current;
    if (!hdr) return;
    const measure = () => {
      const h = Math.round(hdr.getBoundingClientRect().height || hdr.offsetHeight || 61);
      if (h > 0) setTabletHeaderHeight(h);
    };
    measure();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(hdr);
    }
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [loading, hasSettings, screenWidth, activePublicTab, error, isDetailActive]);

  // Server-side Catalog & Pagination State (Parity with Desktop & Mobile)
  const [serverCatalogItems, setServerCatalogItems] = useState<any[]>([]);
  const [isCatalogLoading, setIsCatalogLoading] = useState<boolean>(false);
  const [hasInitialCatalogSettled, setHasInitialCatalogSettled] = useState<boolean>(
    activePublicTab !== 'catalog',
  );
  const [initialAboutChunkReady, setInitialAboutChunkReady] = useState<boolean>(() =>
    activePublicTab !== 'about' || tabletStoreAboutLazy.isLoaded(),
  );
  const [initialDetailChunkReady, setInitialDetailChunkReady] = useState<boolean>(() =>
    typeof window === 'undefined' ||
    parseDetailItemIdFromSearch(window.location.search) === null ||
    tabletProductDetailLazy.isLoaded(),
  );

  useEffect(() => {
    let active = true;
    const isInitialItem = typeof window !== 'undefined' && parseDetailItemIdFromSearch(window.location.search) !== null;
    if (isInitialItem) {
      void tabletProductDetailLazy.preload().finally(() => {
        if (active) setInitialDetailChunkReady(true);
      });
    } else if (activePublicTab === 'about') {
      void tabletStoreAboutLazy.preload().finally(() => {
        if (active) setInitialAboutChunkReady(true);
      });
    }
    return () => {
      active = false;
    };
  }, [activePublicTab]);
  const [serverPagination, setServerPagination] = useState<{
    currentPage: number;
    totalPages: number;
    totalItems: number;
    hasNext: boolean;
    hasPrev: boolean;
  }>({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    hasNext: false,
    hasPrev: false
  });

  // Debounce search input by 180ms and bridge loading state synchronously into fetch
  useEffect(() => {
    if (search === debouncedSearch) return;
    const timer = setTimeout(() => {
      if (activePublicTab === 'catalog') setIsCatalogLoading(true);
      setDebouncedSearch(search);
    }, 180);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch, activePublicTab]);
  const isTabletCatalogBusy = Boolean(isCatalogLoading) || String(search || '').trim() !== String(debouncedSearch || '').trim();

  // Overlays
  const [showShareModal, setShowShareModal] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('sub') === 'share' || params.get('sub') === 'qrcode' || window.location.pathname.endsWith('/share');
    }
    return false;
  });
  const [shareItemTarget, setShareItemTarget] = useState<any | null>(null);
  const [openCardActionMenuId, setOpenCardActionMenuId] = useState<number | null>(null);
  const [reportModalData, setReportModalData] = useState<{ type: 'store' | 'item'; item?: any } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string, _type?: 'success' | 'error' | 'info') => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const formatRupiah = (num: number) => {
    return formatCatalogPrice(num);
  };

  const handleSafeExternalRedirect = useCallback((rawUrl?: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!rawUrl) return;
    void import('../utils/urlSecurity').then(async ({ checkUrlSecurity, loadDynamicSafeDomains }) => {
      await loadDynamicSafeDomains().catch(() => {});
      const sec = checkUrlSecurity(rawUrl);
      if (!sec.isSafe || sec.sanitizedUrl === '#') {
        showToast('Tautan tidak valid atau diblokir demi keamanan.');
        return;
      }

      if (!sec.isExternal) {
        if (sec.sanitizedUrl.startsWith('mailto:') || sec.sanitizedUrl.startsWith('tel:')) {
          window.location.href = sec.sanitizedUrl;
        } else if (sec.sanitizedUrl.startsWith('/')) {
          window.history.pushState({}, '', sec.sanitizedUrl);
          window.dispatchEvent(new PopStateEvent('popstate'));
        } else {
          window.location.href = sec.sanitizedUrl;
        }
        return;
      }

      if (sec.requiresWarning) {
        setExternalUrlWarning(sec.sanitizedUrl);
      } else {
        const newWin = window.open(sec.sanitizedUrl, '_blank', 'noopener,noreferrer');
        if (newWin) newWin.opener = null;
      }
    });
  }, []);

  // Preview ownership flag: strict mode derived ONLY from server-verified preview route context
  const isCurrentStoreOwner = useCallback((): boolean => {
    return Boolean(isPreviewMode);
  }, [isPreviewMode]);

  // Telemetry & Visitor Tracking
  const trackAnalytics = useCallback((
    event: 'store_view' | 'product_view' | 'direct_wa_click' | 'marketplace_click' | 'rekber_click' | 'video_view',
    productId?: number,
    productType?: string,
    metaOrProductName?: string | { product_name?: string; platform?: string; [key: string]: any }
  ) => {
    if (!slug) return;
    try {
      // Do not track store owner's own preview activity
      if (isCurrentStoreOwner()) return;

      let sid = sessionStorage.getItem('ctv_sid');
      if (!sid) {
        sid = 'tab_' + Math.random().toString(36).substring(2, 12);
        sessionStorage.setItem('ctv_sid', sid);
      }
      const params = new URLSearchParams(window.location.search);
      const src = params.get('utm_source') || (document.referrer.includes('instagram') ? 'instagram' : document.referrer.includes('tiktok') ? 'tiktok' : document.referrer.includes('wa.me') ? 'whatsapp' : 'direct');
      const med = params.get('utm_medium') || 'referral';
      const cmp = params.get('utm_campaign') || '';

      const extraMeta = typeof metaOrProductName === 'object' && metaOrProductName !== null
        ? metaOrProductName
        : { product_name: metaOrProductName || '' };
      const resolvedProductName = typeof metaOrProductName === 'string'
        ? metaOrProductName
        : (metaOrProductName?.product_name || '');

      const payload = {
        store_slug: slug,
        event,
        product_id: productId || 0,
        product_name: resolvedProductName,
        product_type: productType || 'physical',
        session_id: sid,
        source: src,
        medium: med,
        campaign: cmp,
        metadata: {
          ...extraMeta,
          product_name: resolvedProductName,
          referrer: document.referrer || '',
          screen_width: window.innerWidth,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
        }
      };

      const jsonStr = JSON.stringify(payload);
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([jsonStr], { type: 'application/json' });
        navigator.sendBeacon('/api/analytics/track', blob);
      } else {
        fetch('/api/analytics/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: jsonStr,
          keepalive: true
        }).catch(() => {});
      }
    } catch {}
  }, [slug, isCurrentStoreOwner]);

  useEffect(() => {
    if (slug) {
      trackAnalytics('store_view');
    }
  }, [slug, trackAnalytics]);

  const latestSelectedItemRef = useRef<any>(null);
  useLayoutEffect(() => {
    latestSelectedItemRef.current = selectedFauna;
  });

  const isDetailActiveRef = useRef<boolean>(false);
  const catalogScrollYRef = useRef<number>(0);
  const activeDetailRequestIdRef = useRef<number | null>(null);
  const fetchDetailsRef = useRef<((id: number, options?: { historyMode?: ItemDetailHistoryMode; initialItem?: any }) => Promise<void>) | null>(null);
  const closeDetailStateRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const item = latestSelectedItemRef.current;
    if (selectedFauna?.id && item) {
      trackAnalytics('product_view', item.id, item.product_type, item.name);
    }
  }, [selectedFauna?.id, trackAnalytics]);

  // Global external link warning prompt listener
  useEffect(() => {
    const handleGlobalExternalPrompt = (e: any) => {
      if (e.detail?.url) {
        setExternalUrlWarning(e.detail.url);
      }
    };
    window.addEventListener('catavor_prompt_external_url', handleGlobalExternalPrompt);
    return () => window.removeEventListener('catavor_prompt_external_url', handleGlobalExternalPrompt);
  }, []);

  // Sync tab state, modal state, and multi-item detail stack on browser back/forward navigation
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      if (shouldDeferCatalogPopstateToModal(event.state, hasActiveModalOverlay())) {
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const cleanPath = window.location.pathname.replace(/\/+$/, '').toLowerCase();
      if (params.get('tab') === 'about' || cleanPath.endsWith('/about')) {
        React.startTransition(() => {
          setActivePublicTab('about');
        });
      } else {
        React.startTransition(() => {
          setActivePublicTab('catalog');
        });
        const parsed = parseCatalogFilterFromSearch(window.location.search);
        isPopstateFilterSyncRef.current = true;
        setSearch(parsed.search);
        setDebouncedSearch(parsed.search);
        setProductTypeFilter(parsed.productType);
        setClassFilter(parsed.category);
        setHabitatFilter(parsed.subtype);
        setSortBy(parsed.sortBy);
        setRequestedPage(parsed.page);
      }
      if (params.get('sub') === 'share' || params.get('sub') === 'qrcode') {
        setShowShareModal(true);
      } else {
        setShowShareModal(false);
      }

      const popItemId = parseDetailItemIdFromSearch(window.location.search);
      if (popItemId !== null) {
        fetchDetailsRef.current?.(popItemId, { historyMode: 'none' });
      } else if (isDetailActiveRef.current) {
        closeDetailStateRef.current?.();
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // 1. Fetch Store Profile & Catalog via SWR (Parity with Desktop apiClient)
  // Tab changes can reuse the current store profile.
  const loadStoreData = React.useEffectEvent(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    setHasInitialCatalogSettled(activePublicTab !== 'catalog');

    try {
      // 1A. Reuse in-flight / short-TTL deduped store profile fetch shared with App lifecycle
      // to avoid a duplicate serial GET /api/u/:slug round-trip on first paint.
      const dataScope = isPreviewMode ? 'preview' : 'public';
      let store: any = await fetchStoreProfileDeduped(slug, null, isPreviewMode, { scope: dataScope });
      if (!store) {
        const { data: storeRes } = await publicSwrGet<any>(`/u/${slug}?scope=${dataScope}`, {
          ttlMs: 0,
          forceFresh: true,
          slug,
        });
        if (storeRes && storeRes.success && storeRes.data) {
          store = storeRes.data;
        } else {
          setError(storeRes?.message || 'Katalog toko tidak ditemukan atau sedang dinonaktifkan.');
          return;
        }
      }

      if (store) {
        const isSuspended = Boolean(store.is_suspended || store.dormancy_status === 'suspended');
        const fetched = {
          ...store,
          plan: store.plan || 'free',
          store_title: store.store_title || store.name || 'Katalog Resmi',
          store_logo_url: store.store_logo_url || store.logo_url || '',
          store_cover_url: store.store_cover_url || '',
          store_cover_position: store.store_cover_position || 'center',
          store_slogan: store.store_slogan || store.slogan || 'Memudahkan pelanggan menjelajahi produk dan informasi bisnis.',
          store_theme: store.store_theme || 'navy',
          whatsapp_number: store.whatsapp_number || store.phone || '',
          dormancy_status: store.dormancy_status || (isSuspended ? 'suspended' : 'active'),
          is_suspended: isSuspended,
          suspension_reason: store.suspension_reason || 'none'
        };
        setSettings(fetched);
        onStoreInfoLoaded?.({
          title: fetched.store_title,
          logo_url: fetched.store_logo_url,
          theme: fetched.store_theme,
          theme_config: fetched.theme_config,
          plan: fetched.plan,
          is_suspended: fetched.is_suspended,
          dormancy_status: fetched.dormancy_status,
          is_blacklisted: Boolean(fetched.is_blacklisted),
        });
        const theme = fetched.store_theme || 'navy';
        applyPublicStoreTheme(theme, { isAdminActive: false, forcePublic: true, themeConfig: fetched.theme_config });
        writeCachedPublicStoreTheme(slug, theme, {
          store_title: fetched.store_title,
          store_logo_url: fetched.store_logo_url,
          theme_config: fetched.theme_config,
        });

        // Release loading gate immediately so LCP cover hero & cards paint without waiting for facet metrics
        setLoading(false);

        // 1B. Fetch lightweight SQL catalog metrics/facets asynchronously (non-blocking)
        if (isSuspended) {
          setCatalogMetrics({ total_items: 0, by_type: {}, by_category: {}, by_subtype: {} });
          setHasInitialCatalogSettled(true);
        } else {
          void publicSwrGet<any>(`/u/${slug}/catalog-metrics?scope=${isPreviewMode ? 'preview' : 'public'}`, {
            ttlMs: 30 * 1000,
            slug,
            onFresh: (freshMetrics) => {
              if (freshMetrics?.success && freshMetrics.data) {
                setCatalogMetrics(freshMetrics.data);
              }
            }
          }).then(({ data: metricsRes }) => {
            if (metricsRes && metricsRes.success && metricsRes.data) {
              setCatalogMetrics(metricsRes.data);
            }
          }).catch(() => {});
        }
      } else {
        setError('Katalog toko tidak ditemukan atau sedang dinonaktifkan.');
      }
    } catch (err: any) {
      setError(err?.message || 'Gagal memuat katalog toko.');
      setHasInitialCatalogSettled(true);
    } finally {
      setLoading(false);
    }
  });

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadStoreData();
    });
    return () => {
      cancelled = true;
    };
  }, [slug, isPreviewMode]);

  // Fetch Server-Side Catalog (Parity with Desktop & Mobile + AbortController + sequence guard)
  const fetchServerCatalog = useCallback(async (page: number = 1) => {
    if (!slug) return;
    const reqSeq = ++catalogReqSeqRef.current;
    catalogAbortRef.current?.abort();
    catalogAbortRef.current = new AbortController();
    const activeSignal = catalogAbortRef.current.signal;
    setIsCatalogLoading(true);

    try {
      const params = new URLSearchParams();
      params.set('scope', isPreviewMode ? 'preview' : 'public');
      params.set('page', String(page));
      params.set('limit', '15');
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
      if (productTypeFilter !== 'all') params.set('type', productTypeFilter);
      if (classFilter !== 'all') params.set('class', classFilter);
      if (habitatFilter !== 'all') params.set('habitat', habitatFilter);
      if (sortBy) params.set('sort', sortBy);

      const { data: json } = await publicSwrGet<any>(`/u/${slug}/products?${params.toString()}`, {
        ttlMs: 30 * 1000,
        slug,
        signal: activeSignal,
        onFresh: (freshData) => {
          if (reqSeq !== catalogReqSeqRef.current) return;
          if (freshData?.success && Array.isArray(freshData.data)) {
            setServerCatalogItems(freshData.data);
            if (freshData.pagination) {
              setServerPagination({
                currentPage: freshData.pagination.current_page || page,
                totalPages: freshData.pagination.total_pages || 1,
                totalItems: freshData.pagination.total_items ?? freshData.data.length,
                hasNext: Boolean(freshData.pagination.has_next),
                hasPrev: Boolean(freshData.pagination.has_prev)
              });
            }
          }
        }
      });
      if (reqSeq !== catalogReqSeqRef.current) return;

      if (json && json.success && Array.isArray(json.data)) {
        setServerCatalogItems(json.data);
        if (json.pagination) {
          setServerPagination({
            currentPage: json.pagination.current_page || page,
            totalPages: json.pagination.total_pages || 1,
            totalItems: json.pagination.total_items ?? json.data.length,
            hasNext: Boolean(json.pagination.has_next),
            hasPrev: Boolean(json.pagination.has_prev)
          });
        }
        if (page !== requestedPage) {
          setRequestedPage(page);
        }

        // Anonymous Search Telemetry Beacon (Clean Public Route, Zero PII)
        const totalFound = json.pagination?.total_items ?? json.data.length;
        if (debouncedSearch.trim().length >= 2) {
          try {
            let sid = sessionStorage.getItem('ctv_sid') || '';
            if (!sid) {
              sid = 'tab_' + Math.random().toString(36).substring(2, 12);
              sessionStorage.setItem('ctv_sid', sid);
            }
            fetch('/api/telemetry/search', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                keyword: debouncedSearch.trim(),
                store_slug: slug,
                product_type: productTypeFilter !== 'all' ? productTypeFilter : '',
                category_slug: classFilter !== 'all' ? classFilter : '',
                result_count: totalFound,
                is_zero_result: totalFound === 0,
                session_id: sid,
                _hp_check: ''
              }),
              keepalive: true
            }).catch(() => { });
          } catch { }
        }
      }
    } catch (err) {
      if (isPublicQueryAbortError(err)) return;
      console.warn('Gagal memuat katalog server tablet:', err);
    } finally {
      if (reqSeq === catalogReqSeqRef.current) {
        setIsCatalogLoading(false);
        setHasInitialCatalogSettled(true);
      }
    }
  }, [slug, isPreviewMode, debouncedSearch, productTypeFilter, classFilter, habitatFilter, sortBy, requestedPage]);

  // Trigger server-side fetch on filter or search change
  useEffect(() => {
    if (activePublicTab !== 'catalog') return;
    const targetPage = !initialPageConsumedRef.current ? initialFilterState.page : 1;
    initialPageConsumedRef.current = true;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void fetchServerCatalog(targetPage);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchServerCatalog, activePublicTab, initialFilterState.page]);

  // 2-way URL sync for Tablet catalog filters
  useEffect(() => {
    const activeSlug = slug || settings?.slug || '';
    if (!activeSlug || activePublicTab !== 'catalog' || isDetailActive) return;
    if (!hasMountedFilterSyncRef.current) {
      hasMountedFilterSyncRef.current = true;
      lastCommittedSearchRef.current = debouncedSearch;
      return;
    }
    if (isPopstateFilterSyncRef.current) {
      isPopstateFilterSyncRef.current = false;
      lastCommittedSearchRef.current = debouncedSearch;
      return;
    }
    const searchOnlyChanged = lastCommittedSearchRef.current !== debouncedSearch;
    lastCommittedSearchRef.current = debouncedSearch;
    syncCatalogFilterToBrowserUrl(
      activeSlug,
      {
        search: debouncedSearch,
        productType: productTypeFilter,
        category: classFilter,
        subtype: habitatFilter,
        sortBy,
        page: requestedPage,
      },
      searchOnlyChanged ? 'replace' : 'push',
      { isPreview: isPreviewMode },
    );
  }, [slug, settings?.slug, isPreviewMode, activePublicTab, isDetailActive, debouncedSearch, productTypeFilter, classFilter, habitatFilter, sortBy, requestedPage]);

  // WhatsApp Contacts Calculation
  const storeWAContacts = useMemo(() => {
    return parseWAContacts(settings?.whatsapp_number);
  }, [settings?.whatsapp_number]);

  const storefrontWA = useMemo(() => {
    return getStorefrontDefaultWA(storeWAContacts, settings?.whatsapp_number);
  }, [storeWAContacts, settings?.whatsapp_number]);

  // Dynamic Product Types, Categories & Subtypes derived from SQL catalog metrics
  const {
    totalItemsCount,
    availableProductTypes,
    productTypeCounts,
    availableCategories,
    categoryCounts,
    availableSubTypes,
    subTypeCounts,
  } = useMemo(
    () => deriveCatalogFacets(catalogMetrics, serverCatalogItems, productTypeFilter),
    [catalogMetrics, serverCatalogItems, productTypeFilter]
  );

  const canShowStickyFilterBar =
    !error &&
    !loading &&
    Boolean(settings) &&
    !settings?.is_suspended &&
    settings?.dormancy_status !== 'suspended' &&
    activePublicTab === 'catalog' &&
    !selectedFauna &&
    !isDetailActive &&
    (totalItemsCount > 0 || serverCatalogItems.length > 0);

  if (!canShowStickyFilterBar && showStickyFilterBar) {
    setShowStickyFilterBar(false);
  }

  const syncTabletStickyVisibility = useCallback(() => {
    if (!canShowStickyFilterBar) {
      tabletQuickScrollStateRef.current = { ...INITIAL_SMART_SCROLL_REVEAL_STATE };
      setShowStickyFilterBar(false);
      return;
    }
    const currentScrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const hdrH = tabletHeaderRef.current?.getBoundingClientRect().height || tabletHeaderHeight;
    const hasScrolledPastToolbar = tabletInlineToolbarRef.current
      ? tabletInlineToolbarRef.current.getBoundingClientRect().bottom <= hdrH + 4
      : currentScrollY > 360;

    const next = stepSmartScrollReveal(tabletQuickScrollStateRef.current, {
      currentScrollY,
      maxScroll,
      canShowFloatingBar: canShowStickyFilterBar,
      hasScrolledPastTrigger: hasScrolledPastToolbar,
      hideDeltaPx: 12,
      revealDeltaPx: 6,
    });
    tabletQuickScrollStateRef.current = next;
    if (
      !next.visible &&
      typeof document !== 'undefined' &&
      document.activeElement === tabletStickySearchInputRef.current
    ) {
      wasTabletStickySearchFocusedRef.current = true;
      if (!handoffSearchInputFocus(tabletStickySearchInputRef.current, tabletInlineSearchInputRef.current)) {
        tabletStickySearchInputRef.current?.blur();
      }
    }
    setShowStickyFilterBar(next.visible);
  }, [canShowStickyFilterBar, tabletHeaderHeight]);

  useEffect(() => {
    if (!canShowStickyFilterBar) {
      tabletQuickScrollStateRef.current = { ...INITIAL_SMART_SCROLL_REVEAL_STATE };
      return;
    }

    let rafId: number | null = null;
    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        syncTabletStickyVisibility();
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
  }, [canShowStickyFilterBar, syncTabletStickyVisibility]);

  useLayoutEffect(() => {
    const frame = window.requestAnimationFrame(syncTabletStickyVisibility);
    return () => window.cancelAnimationFrame(frame);
  }, [syncTabletStickyVisibility, serverCatalogItems.length, isCatalogLoading, totalItemsCount]);

  useLayoutEffect(() => {
    if (!showStickyFilterBar && wasTabletStickySearchFocusedRef.current) {
      wasTabletStickySearchFocusedRef.current = false;
      handoffSearchInputFocus(tabletStickySearchInputRef.current, tabletInlineSearchInputRef.current);
    }
  }, [showStickyFilterBar]);

  const getTabletSubtypeLabel = (prodType: string) => {
    switch (prodType) {
      case 'fauna': return 'Semua Habitat';
      case 'food': return 'Semua Jenis Sajian';
      case 'service': return 'Semua Tipe Layanan';
      case 'digital': return 'Semua Lisensi';
      case 'plant': return 'Semua Jenis Tanaman';
      case 'property': return 'Semua Tipe Properti';
      case 'automotive': return 'Semua Status / Kondisi';
      default: return 'Semua Subtipe';
    }
  };

  // Filtered & Sorted Products (Authoritative Server Catalog)
  const filteredFaunas = serverCatalogItems;
  const [hasLoadedCatalog, setHasLoadedCatalog] = React.useState(false);
  if (!hasLoadedCatalog && !isCatalogLoading && (serverCatalogItems.length > 0 || catalogMetrics !== null)) {
    setHasLoadedCatalog(true);
  }
  const isTabletStoreSuspended = Boolean(settings?.is_suspended || settings?.dormancy_status === 'suspended');
  const tabletFilterSignature = `${debouncedSearch}|${productTypeFilter}|${classFilter}|${habitatFilter}|${sortBy}`;
  const { isSettling: isTabletResultsSettling } = useSmoothCatalogTransition({
    category: classFilter,
    resultsStageRef: tabletResultsStageRef,
    inlineFilterRef: tabletInlineToolbarRef,
    isCatalogLoading,
    resultCount: filteredFaunas.length,
    filterSignature: tabletFilterSignature,
    topOffsetPx: tabletHeaderHeight + 16,
    enabled: !isTabletStoreSuspended && activePublicTab === 'catalog' && !isDetailActive,
  });

  useEffect(() => {
    if (!onAdContextChange) return;
    const isContentTab = activePublicTab === 'catalog' || Boolean(isDetailActive && selectedFauna);
    const effectiveCount = !isContentTab
      ? 0
      : (isDetailActive && selectedFauna ? Math.max(filteredFaunas.length, 1) : filteredFaunas.length);
    onAdContextChange({
      itemCount: effectiveCount,
      isSuspended: isTabletStoreSuspended,
      dormancyStatus: settings?.dormancy_status,
      isBlacklisted: Boolean(settings?.is_blacklisted),
      isPublicCatalogTab: isContentTab,
    });
  }, [
    onAdContextChange,
    activePublicTab,
    isDetailActive,
    selectedFauna,
    filteredFaunas.length,
    isTabletStoreSuspended,
    settings?.dormancy_status,
    settings?.is_blacklisted,
  ]);

  // -------------------------------------------------------------
  // DETAIL PRODUCT FETCHING & FLOW (Identical to Desktop)
  // -------------------------------------------------------------
  useEffect(() => {
    isDetailActiveRef.current = isDetailActive;
  }, [isDetailActive]);

  const closeDetailState = useCallback(() => {
    const wasDetail = isDetailActiveRef.current;
    isDetailActiveRef.current = false;
    activeDetailRequestIdRef.current = null;
    setIsDetailActive(false);
    setSelectedFauna(null);

    if (wasDetail) {
      const targetY = catalogScrollYRef.current || 0;
      requestAnimationFrame(() => window.scrollTo({ top: targetY, behavior: 'instant' }));
    }
  }, []);

  const handleCloseDetail = useCallback(() => {
    closeDetailState();
    try {
      if (parseDetailItemIdFromSearch(window.location.search) !== null) {
        const nextUrl = buildItemDetailUrl(window.location.href, null);
        window.history.replaceState({}, '', nextUrl);
      }
    } catch { }
  }, [closeDetailState]);

  const fetchDetails = useCallback(async (id: number, options?: { historyMode?: ItemDetailHistoryMode; initialItem?: any }) => {
    try {
      const requestedMode: ItemDetailHistoryMode = options?.historyMode ?? 'push';
      activeDetailRequestIdRef.current = id;

      // Sync URL using history stack (Catalog -> Item A -> Recommendation Item B)
      try {
        const historyAction = resolveItemDetailHistoryAction(window.location.search, id, requestedMode);
        const nextUrl = buildItemDetailUrl(window.location.href, id);
        if (historyAction === 'push') {
          window.history.pushState({ tabletItemId: id }, '', nextUrl);
        } else if (historyAction === 'replace') {
          window.history.replaceState({ tabletItemId: id }, '', nextUrl);
        }
      } catch { }



      const enteringFromList = !isDetailActiveRef.current;
      if (enteringFromList && typeof window !== 'undefined') {
        catalogScrollYRef.current = window.scrollY;
      }

      const localItem = options?.initialItem || serverCatalogItems.find(f => f.id === id);
      if (localItem) {
        setSelectedFauna(localItem);
        setActiveImageIndex(0);
        isDetailActiveRef.current = true;
        setIsDetailActive(true);
        scrollPageToTop();
      }
      setDetailRecommendations(null);

      // Fetch deep product details + SQL recommendations in parallel with strict slug & scope validation
      const detailScope = isPreviewMode ? 'preview' : 'public';
      const detailQuery = `?slug=${encodeURIComponent(slug)}&scope=${detailScope}`;
      const [res, recRes] = await Promise.all([
        publicGetJson<any>(`/products/${id}${detailQuery}`, slug),
        publicGetJson<any>(`/products/${id}/recommendations${detailQuery}`, slug).catch(() => null),
      ]);
      if (activeDetailRequestIdRef.current !== id) return;
      if (recRes && recRes.success && Array.isArray(recRes.data)) {
        setDetailRecommendations(recRes.data);
      }
      if (res && res.success && res.data) {
        if (!localItem) {
          setActiveImageIndex(0);
          isDetailActiveRef.current = true;
          setIsDetailActive(true);
          scrollPageToTop();
        }
        setSelectedFauna(res.data);
      } else if (!localItem) {
        showToast(res?.message || 'Item tidak ditemukan atau sedang dinonaktifkan.');
        handleCloseDetail();
      }
    } catch (err: any) {
      if (activeDetailRequestIdRef.current !== id) return;
      if (!serverCatalogItems.some(f => f.id === id)) {
        showToast(err?.message || 'Gagal mengambil data detail produk.');
        handleCloseDetail();
      }
    }
  }, [isPreviewMode, serverCatalogItems, slug, handleCloseDetail]);

  useLayoutEffect(() => {
    fetchDetailsRef.current = fetchDetails;
    closeDetailStateRef.current = closeDetailState;
  });

  // Guarantee tablet storefront tabs & detail entries always start cleanly at top (0, 0)
  useScrollToTopOnNavigation([slug, activePublicTab], {
    skipInitial: false,
    respectHashOnInitial: true,
  });
  useScrollToTopOnNavigation([isDetailActive, selectedFauna?.id], {
    enabled: isDetailActive,
    skipInitial: false,
    respectHashOnInitial: false,
  });

  // Auto-open product detail from query params on initial load only (replace, do not push duplicate)
  const hasAutoOpenedQueryItemRef = useRef<boolean>(false);
  useEffect(() => {
    if (hasAutoOpenedQueryItemRef.current) return;
    if (typeof window !== 'undefined' && settings && !isTabletStoreSuspended) {
      const itemParam = parseDetailItemIdFromSearch(window.location.search);
      if (itemParam !== null) {
        let cancelled = false;
        void Promise.resolve().then(() => {
          if (cancelled || hasAutoOpenedQueryItemRef.current) return;
          hasAutoOpenedQueryItemRef.current = true;
          void fetchDetails(itemParam, { historyMode: 'replace' });
        });
        return () => {
          cancelled = true;
        };
      }
    }
  }, [settings, isTabletStoreSuspended, fetchDetails]);

  // 3-Tier Waterfall Recommendations (Server API first, local fallback)
  const getRecommendations = (fauna: any) => {
    return resolveRecommendationsList(detailRecommendations, fauna, serverCatalogItems);
  };

  // Actions
  const handleShareStore = () => {
    setShowShareModal(true);
  };

  const handleCloseShareModal = () => {
    setShowShareModal(false);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const subParam = params.get('sub');
      if (subParam === 'share' || subParam === 'qrcode') {
        params.delete('sub');
        const nextSearch = params.toString();
        const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`;
        window.history.replaceState(null, '', nextUrl);
      }
    }
  };

  const handleShareItem = (item: any) => {
    if (!item) return;
    setShareItemTarget(item);
  };

  const handleReportStore = () => {
    setReportModalData({ type: 'store' });
  };

  const handleReportItem = (item: any) => {
    setReportModalData({ type: 'item', item });
  };

  // Build Direct WhatsApp message aligned by product type + Tablet quantity stepper
  const buildDirectWhatsAppMessage = (item: any, qty: number): string => {
    const storeTitle = settings?.store_title || 'Catavor';
    const unit = getCatalogItemUnit(item);
    const totalPrice = Number(item?.price || 0) * qty;
    const itemUrl = `${window.location.origin}/${slug}?item=${item.id}`;
    const pType = item?.product_type || 'physical';

    if (pType === 'automotive') {
      const priceText = formatPriceWithUnit(item.price, item.attributes?.price_unit, formatRupiah);
      return buildAutomotiveDirectWAMessage(item, storeTitle, priceText, itemUrl);
    }
    if (pType === 'property') {
      return `Halo *${storeTitle}*, saya tertarik dengan listing properti berikut:\n*${item.name}* (${item.attributes?.transaction_type || 'Dijual'} - Harga: ${formatRupiah(item.price)})\nTautan: ${itemUrl}\n\nMohon info detail mengenai legalitas/dokumen serta ketersediaan jadwal untuk survey lokasi langsung. Terima kasih.`;
    }
    if (pType === 'service') {
      const sa = item.attributes || {};
      const sPrice = formatPriceWithUnit(item.price, sa.price_unit, formatRupiah);
      const sParts = [
        sa.service_hours ? String(sa.service_hours) : '',
        sa.service_area ? String(sa.service_area) : '',
        sa.service_location ? String(sa.service_location) : '',
      ].filter(Boolean);
      const sInfo = sParts.length > 0 ? `\nInfo layanan: ${sParts.join(' \u2022 ')}` : '';
      return `Halo *${storeTitle}*, saya tertarik untuk berkonsultasi & memesan layanan jasa berikut:\n*${item.name}* (Tarif: ${sPrice})${sInfo}\nTautan: ${itemUrl}\n\nBerikut ringkasan kebutuhan / kendala saya: [...]\nMohon info mengenai estimasi biaya dan ketersediaan jadwal. Terima kasih.`;
    }
    if (pType === 'food') {
      return `Halo *${storeTitle}*, saya ingin memesan menu kuliner berikut:\n*${item.name}* (Harga: ${formatRupiah(item.price)} / ${unit})\n\nJumlah Pesanan: ${qty} ${unit}\nTotal Estimasi: ${formatRupiah(totalPrice)}\nCatatan / Level Pedas / Varian: [...]\nAlamat Pengiriman (jika pesan antar): [...]\nTautan: ${itemUrl}\nMohon info ketersediaan menu dan total estimasi pengiriman. Terima kasih.`;
    }
    if (pType === 'digital') {
      return `Halo *${storeTitle}*, saya ingin membeli produk digital berlisensi resmi berikut:\n*${item.name}* (Harga Satuan: ${formatRupiah(item.price)})\n\nJumlah: ${qty} ${unit}\nTotal Estimasi: ${formatRupiah(totalPrice)}\nTautan: ${itemUrl}\n\nMohon instruksi pembayaran dan tautan pengiriman file digital resminya. Terima kasih.`;
    }
    if (pType === 'fauna' || pType === 'plant') {
      const label = pType === 'plant' ? 'tanaman' : 'hewan';
      const conditionNote = pType === 'plant' ? 'kesegaran tanaman' : 'kondisi kesehatan';
      const shippingNote = pType === 'plant' ? 'opsi packing aman' : 'opsi pengiriman bergaransi hidup';
      return `Halo *${storeTitle}*, saya tertarik membeli ${label} berikut:\n*${item.name}* (Harga Satuan: ${formatRupiah(item.price)})\n\nJumlah: ${qty} ${unit}\nTotal Estimasi: ${formatRupiah(totalPrice)}\nTautan: ${itemUrl}\n\nMohon info ketersediaan, ${conditionNote}, dan ${shippingNote}. Terima kasih.`;
    }
    return `Halo *${storeTitle}*, saya tertarik untuk membeli produk berikut:\n\n*${item.name}*\nJumlah: ${qty} ${unit}\nHarga Satuan: ${formatRupiah(item.price)}\nTotal Estimasi: ${formatRupiah(totalPrice)}\nStatus: ${item.conservation_status || 'Tersedia'}\nTautan: ${itemUrl}\n\nApakah pesanan ini dapat diproses? Terima kasih.`;
  };

  // Direct WhatsApp Order
  const handleDirectWhatsAppOrder = (item: any, qty: number) => {
    const itemWA = resolveProductWAContact(item, storeWAContacts, settings?.whatsapp_number);
    if (!itemWA.cleanNumber) {
      showToast('Nomor WhatsApp admin/agen belum dikonfigurasi di pengaturan katalog.');
      return;
    }
    const message = buildDirectWhatsAppMessage(item, qty);
    if (isCurrentStoreOwner()) {
      showToast('Mode Pratinjau: Membuka uji tautan WhatsApp (klik tidak dihitung ke analitik)', 'info');
    } else {
      trackAnalytics('direct_wa_click', item.id, item.product_type, item.name);
    }
    const newWin = window.open(buildWALink(itemWA.cleanNumber, message), '_blank', 'noopener,noreferrer');
    if (newWin) newWin.opener = null;
  };

  // Close menus on outside click
  useEffect(() => {
    if (openCardActionMenuId === null) return;
    const handleOutsideClick = () => {
      setOpenCardActionMenuId(null);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenCardActionMenuId(null);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openCardActionMenuId]);

  // Back handler for modals (LIFO layered for submenu & explainer)
  useModalBackHandler({
    isOpen: showShareModal,
    onClose: handleCloseShareModal,
    modalId: 'tablet-share-catalog-modal'
  });

  const tabletLcpHref = isDetailActive && selectedFauna
    ? ((Array.isArray(selectedFauna?.detailed_info?.images) && selectedFauna.detailed_info.images.length > 0
        ? selectedFauna.detailed_info.images[Math.min(activeImageIndex, selectedFauna.detailed_info.images.length - 1)]
        : selectedFauna?.image_url) || '')
    : (activePublicTab === 'catalog' && !isTabletStoreSuspended ? (settings?.store_cover_url || '').trim() : '');
  useLcpImagePreload(tabletLcpHref, Boolean(tabletLcpHref));

  useModalBackHandler({
    isOpen: Boolean(shareItemTarget),
    onClose: () => setShareItemTarget(null),
    modalId: 'tablet-share-item-modal'
  });

  useModalBackHandler({
    isOpen: Boolean(reportModalData),
    onClose: () => setReportModalData(null),
    modalId: 'tablet-report-modal'
  });



  useEffect(() => {
    if (loading || error) return;
    const timer = window.setTimeout(() => {
      void import('./TabletStoreAboutView');
      void import('./TabletProductDetailView');
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [loading, error]);

  const tabletDetailSkeletonNode = (
    <StorefrontSkeletonGate slug={slug} formFactor="tablet" mode="detail" />
  );

  // -------------------------------------------------------------
  // RENDER: Loading State (in-flow detail skeleton)
  // -------------------------------------------------------------
  if (!error && isDetailActive && (!selectedFauna || !initialDetailChunkReady)) {
    return tabletDetailSkeletonNode;
  }

  const hasPendingDetailParam =
    typeof window !== 'undefined' && parseDetailItemIdFromSearch(window.location.search) !== null;

  const awaitingInitialTabletGate =
    !isDetailActive &&
    !hasPendingDetailParam &&
    !isTabletStoreSuspended &&
    ((activePublicTab === 'catalog' && !hasInitialCatalogSettled) ||
      (activePublicTab === 'about' && !initialAboutChunkReady));

  if (!error && (loading || awaitingInitialTabletGate) && !isDetailActive && !hasPendingDetailParam) {
    return (
      <StorefrontSkeletonGate
        slug={slug}
        formFactor="tablet"
        mode={activePublicTab === 'about' ? 'about' : 'catalog'}
      />
    );
  }

  if (!error && (isDetailActive || hasPendingDetailParam) && (!selectedFauna || !initialDetailChunkReady)) {
    return tabletDetailSkeletonNode;
  }

  // -------------------------------------------------------------
  // RENDER: Error / Not Found / Banned State
  // -------------------------------------------------------------
  if (error || !settings) {
    const cleanHost = typeof window !== 'undefined' ? window.location.host : 'catavor.com';
    const cleanPath = typeof window !== 'undefined' ? window.location.pathname : `/${slug}`;
    const notFoundCopy = getNotFoundCopy({ storeSlug: slug, host: cleanHost, pathname: cleanPath });
    const isStoreBannedPublic = getLastStoreProfileError(slug)?.code === 'STORE_BANNED';
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: '#f8fafc',
        color: '#0f172a',
        fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
      }}>
        <header style={{
          borderBottom: '1px solid #e2e8f0',
          padding: '0.85rem 1.5rem',
          backgroundColor: 'rgba(255, 255, 255, 0.96)',
          WebkitBackdropFilter: 'blur(16px)',
          backdropFilter: 'blur(16px)'
        }}>
          <div style={{ maxWidth: '1024px', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <button
              type="button"
              onClick={() => {
                if (onBackToExplore) onBackToExplore();
                else window.location.href = window.location.origin;
              }}
              style={{
                background: 'none',
                border: 'none',
                minWidth: '44px',
                minHeight: '44px',
                display: 'inline-flex',
                alignItems: 'center',
                fontSize: '1.15rem',
                fontWeight: 900,
                color: '#0f172a',
                letterSpacing: '-0.02em',
                cursor: 'pointer',
                padding: 0
              }}
            >
              Catavor
            </button>
            <button
              type="button"
              onClick={() => { window.location.href = window.location.origin; }}
              style={{
                minHeight: '44px',
                padding: '0 1rem',
                borderRadius: '0.6rem',
                backgroundColor: '#f1f5f9',
                border: '1px solid #cbd5e1',
                color: '#0f172a',
                fontSize: '0.84rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Portal Utama
            </button>
          </div>
        </header>

        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem 1.5rem' }}>
          <div style={{
            width: '100%',
            maxWidth: '540px',
            backgroundColor: '#ffffff',
            borderRadius: '1.25rem',
            border: '1px solid #e2e8f0',
            boxShadow: '0 12px 32px rgba(15, 23, 42, 0.06)',
            padding: '2.25rem 2rem',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: '1.1rem'
          }}>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.35rem 1rem',
              borderRadius: '9999px',
              backgroundColor: 'rgba(30, 58, 138, 0.06)',
              border: '1px solid rgba(30, 58, 138, 0.14)',
              color: '#1e3a8a',
              fontSize: '0.75rem',
              fontWeight: 700,
              letterSpacing: '0.04em',
              textTransform: 'uppercase'
            }}>
              <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: isStoreBannedPublic ? '#64748b' : '#1e3a8a' }} />
              {isStoreBannedPublic ? 'Katalog Tidak Tersedia' : notFoundCopy.badge}
            </div>

            <div style={{
              width: '84px',
              height: '84px',
              borderRadius: '1.35rem',
              backgroundColor: isStoreBannedPublic ? 'rgba(100, 116, 139, 0.08)' : 'rgba(30, 58, 138, 0.05)',
              border: isStoreBannedPublic ? '1px solid rgba(100, 116, 139, 0.18)' : '1px solid rgba(30, 58, 138, 0.12)',
              color: isStoreBannedPublic ? '#475569' : '#1e3a8a',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              {isStoreBannedPublic
                ? <ShieldAlert size={40} strokeWidth={1.75} />
                : notFoundCopy.isCatalogContext
                  ? <StoreIcon size={40} strokeWidth={1.75} />
                  : <Compass size={40} strokeWidth={1.75} />}
            </div>

            <div>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: '0 0 0.5rem 0', color: '#0f172a', letterSpacing: '-0.02em' }}>
                {isStoreBannedPublic ? 'Katalog Tidak Lagi Tersedia' : notFoundCopy.title}
              </h2>
              <p style={{ fontSize: '0.9rem', color: '#64748b', maxWidth: '440px', lineHeight: 1.6, margin: 0 }}>
                {isStoreBannedPublic ? (
                  'Katalog ini tidak lagi tersedia di Catavor.'
                ) : (
                  <>
                    {notFoundCopy.prefix}
                    <strong style={{ color: '#0f172a' }}>{notFoundCopy.highlightTarget}</strong>
                    {notFoundCopy.suffix}
                  </>
                )}
              </p>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center', marginTop: '0.35rem' }}>
              <button
                type="button"
                onClick={() => {
                  if (onBackToExplore) onBackToExplore();
                  else window.location.href = window.location.origin;
                }}
                style={{
                  minHeight: '44px',
                  padding: '0.65rem 1.45rem',
                  borderRadius: '0.7rem',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  border: 'none',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)'
                }}
              >
                <Compass size={17} />
                <span>Ke Halaman Utama Portal</span>
              </button>
              <button
                type="button"
                onClick={() => { window.location.href = `${window.location.origin}/bantuan?view=tablet`; }}
                style={{
                  minHeight: '44px',
                  padding: '0.65rem 1.35rem',
                  borderRadius: '0.7rem',
                  backgroundColor: '#f8fafc',
                  color: '#0f172a',
                  border: '1px solid #cbd5e1',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: 'pointer'
                }}
              >
                Pusat Bantuan
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isStoreSuspended = settings.dormancy_status === 'suspended' || settings.is_suspended;

  const toastBannerNode = toastMessage ? (
    <div style={{
      position: 'fixed',
      top: '1.25rem',
      left: '50%',
      transform: 'translateX(-50%)',
      backgroundColor: 'var(--bg-card)',
      color: 'var(--text-primary)',
      padding: '0.65rem 1.25rem',
      borderRadius: '999px',
      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
      border: '1px solid var(--border-light)',
      fontSize: '0.86rem',
      fontWeight: 700,
      zIndex: 130000,
      display: 'flex',
      alignItems: 'center',
      gap: '0.5rem'
    }}>
      <CheckCircle2 size={16} color="var(--primary)" />
      <span>{toastMessage}</span>
    </div>
  ) : null;


  const externalWarningModalNode = externalUrlWarning ? (
    <React.Suspense fallback={null}>
      <ExternalLinkWarningModal
        url={externalUrlWarning}
        onClose={() => setExternalUrlWarning(null)}
      />
    </React.Suspense>
  ) : null;

  const unifiedShareModalNode = (showShareModal || Boolean(shareItemTarget)) ? (
    <React.Suspense fallback={null}>
      <UnifiedShareModal
        isOpen={showShareModal || Boolean(shareItemTarget)}
        formFactor="tablet"
        onClose={() => {
          if (shareItemTarget) {
            setShareItemTarget(null);
            return;
          }
          handleCloseShareModal();
        }}
        store={{
          storeSlug: slug || settings?.store_slug || '',
          storeTitle: settings?.store_title,
          storeLogoUrl: settings?.store_logo_url,
          storeCoverUrl: settings?.store_cover_url,
          storeCoverPosition: settings?.store_cover_position,
          storeSlogan: settings?.about_slogan || settings?.store_slogan,
          aboutDescription: settings?.about_description,
          storeTheme: settings?.store_theme,
          themeConfig: settings?.theme_config,
          plan: settings?.plan,
          customDomain: settings?.custom_domain,
          customDomainStatus: settings?.custom_domain_status,
        }}
        target={shareItemTarget ? { kind: 'item', item: shareItemTarget } : { kind: 'store' }}
        onToast={showToast}
      />
    </React.Suspense>
  ) : null;

  const reportModalNode = reportModalData ? (
    <React.Suspense fallback={null}>
      <TabletReportModal
        isOpen={Boolean(reportModalData)}
        onClose={() => setReportModalData(null)}
        reportData={reportModalData}
        storeSettings={settings}
        storeSlug={slug || settings?.store_slug || ''}
        onToast={showToast}
      />
    </React.Suspense>
  ) : null;

  // =============================================================
  // =============================================================
  // RENDER: FULL-PAGE DETAIL VIEW (LAZY CHUNK)
  // =============================================================
  if (isDetailActive && selectedFauna) {
    return (
      <React.Suspense fallback={tabletDetailSkeletonNode}>
        <TabletProductDetailView
          selectedFauna={selectedFauna}
          settings={settings}
          platformSettings={platformSettings}
          adSettings={adSettings}
          isPreviewMode={isPreviewMode}
          isCompactTablet={isTabletMini}
          onBackToAdmin={onBackToAdmin}
          isTabletStoreSuspended={isTabletStoreSuspended}
          activeImageIndex={activeImageIndex}
          setActiveImageIndex={setActiveImageIndex}
          storeWAContacts={storeWAContacts}
          formatRupiah={formatRupiah}
          handleCloseDetail={handleCloseDetail}
          onSelectPublicCategory={!isPreviewMode ? (cat: string) => {
            const cleanCat = String(cat || '').trim();
            if (!cleanCat) return;
            pushCategoryResults(cleanCat, sortBy, buildPublicStorePath(slug || ''));
            React.startTransition(() => {
              closeDetailState();
              setSearch('');
              setDebouncedSearch('');
              setProductTypeFilter('all');
              setHabitatFilter('all');
              setClassFilter(cleanCat);
              setRequestedPage(1);
              setActivePublicTab('catalog');
            });
          } : undefined}
          handleSafeExternalRedirect={handleSafeExternalRedirect}
          handleDirectWhatsAppOrder={handleDirectWhatsAppOrder}
          handleShareItem={handleShareItem}
          handleReportItem={handleReportItem}
          getRecommendations={getRecommendations}
          fetchDetails={fetchDetails}
          isCurrentStoreOwner={isCurrentStoreOwner}
          showToast={showToast}
          trackAnalytics={trackAnalytics}
          toastBannerNode={toastBannerNode}
          externalWarningModalNode={externalWarningModalNode}
          reportModalNode={reportModalNode}
          unifiedShareModalNode={unifiedShareModalNode}
        />
      </React.Suspense>
    );
  }
  // =============================================================
  // RENDER: MAIN PUBLIC STOREFRONT VIEW
  // =============================================================
  return (
    <div className="catavor-tablet-canvas-host" style={{
      minHeight: '100vh',
      backgroundColor: 'var(--bg-deep)',
      color: 'var(--text-primary)',
      paddingBottom: '3.5rem'
    }}>
      {toastBannerNode}

      {/* 1. Unified Sticky Stack: Preview Bar (if active) + Header Halaman */}
      <div
        ref={tabletHeaderRef as any}
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 90,
        }}
      >
        {isPreviewMode && (
          <TabletPreviewBar
            slug={slug}
            settings={settings}
            isCompact={isTabletMini}
            onBackToAdmin={onBackToAdmin}
            onToast={showToast}
          />
        )}
      <header className="catavor-public-header" style={{
        position: 'relative',
        backgroundColor: 'var(--bg-card)',
        backdropFilter: 'blur(16px)',
        borderBottom: '1px solid var(--border-light)',
      }}>
        <div style={{
          maxWidth: '1024px',
          margin: '0 auto',
          padding: isTabletMini ? '0.75rem 1rem' : '0.85rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem'
        }}>
          {/* Left: Tiered White-Label Navigation (Pro Starter/Business = Store Nav; Free = Catavor Platform Brand) */}
          {(() => {
            const tabletBranding = resolveStorefrontBrandingPolicy({
              plan: settings?.plan,
              isCustomDomain: isOnActiveCustomDomain(slug || settings?.slug),
            });
            if (!isStoreSuspended && !tabletBranding.showPlatformHeaderBrand) {
              return (
                <nav aria-label="Navigasi Etalase Toko" className="catavor-pro-header-nav">
                  <button
                    type="button"
                    className={`catavor-pro-header-tab${activePublicTab === 'catalog' ? ' is-active' : ''}`}
                    aria-current={activePublicTab === 'catalog' ? 'page' : undefined}
                    style={{ minHeight: '44px' }}
                    onClick={() => {
                      setSelectedFauna(null);
                      setIsDetailActive(false);
                      React.startTransition(() => {
                        setActivePublicTab('catalog');
                      });
                      const activeSlug = slug || settings?.slug || '';
                      if (activeSlug) {
                        window.history.pushState({}, '', buildStorefrontNavigationPath(activeSlug, '', { isPreview: isPreviewMode }));
                      }
                      scrollPageToTop();
                    }}
                  >
                    <LayoutGrid size={15} />
                    <span>Katalog</span>
                    {totalItemsCount > 0 && (
                      <span className="catavor-pro-header-count">{totalItemsCount}</span>
                    )}
                  </button>
                  <button
                    type="button"
                    className={`catavor-pro-header-tab${activePublicTab === 'about' ? ' is-active' : ''}`}
                    aria-current={activePublicTab === 'about' ? 'page' : undefined}
                    style={{ minHeight: '44px' }}
                    onClick={() => {
                      setSelectedFauna(null);
                      setIsDetailActive(false);
                      React.startTransition(() => {
                        setActivePublicTab('about');
                      });
                      const activeSlug = slug || settings?.slug || '';
                      if (activeSlug) {
                        window.history.pushState({}, '', buildPublicAboutPath(activeSlug, window.location.search, { isPreview: isPreviewMode }));
                      }
                      scrollPageToTop();
                    }}
                  >
                    <Info size={15} />
                    <span>Tentang Kami</span>
                  </button>
                </nav>
              );
            }
            return (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <a
                  href="/"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    minWidth: '44px',
                    minHeight: '44px',
                    textDecoration: 'none',
                    cursor: 'pointer',
                    transition: 'opacity 0.2s ease'
                  }}
                  title="Catavor - Platform Katalog Digital"
                >
                  <span style={{
                    fontSize: '1.25rem',
                    fontWeight: 850,
                    color: 'var(--primary-strong, var(--primary))',
                    letterSpacing: '-0.025em',
                    fontFamily: "'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif",
                    textShadow: '0 0 16px var(--primary-glow)',
                    lineHeight: 1
                  }}>
                    Catavor
                  </span>
                </a>

                <span className="catavor-header-brand-badge" style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  padding: '0.18rem 0.6rem',
                  borderRadius: '999px',
                  backgroundColor: 'var(--primary-glow)',
                  color: 'var(--primary-strong, var(--primary))',
                  border: '1px solid var(--border-light)',
                  whiteSpace: 'nowrap',
                  letterSpacing: '0.02em',
                  display: 'inline-flex',
                  alignItems: 'center'
                }}>
                  Platform Katalog
                </span>
                <PublicVerifiedBadge
                  isVerified={Boolean((settings as any)?.is_verified || (settings as any)?.has_verified_badge)}
                  size="md"
                />
              </div>
            );
          })()}

          {/* Right: Share & Report Actions (Parity with Desktop) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <button
              type="button"
              className="catavor-header-action-btn"
              onClick={handleShareStore}
              style={{
                minHeight: '44px',
                padding: '0 1rem',
                borderRadius: '0.55rem',
                backgroundColor: 'var(--bg-card-hover)',
                border: '1px solid var(--border-light)',
                color: 'var(--text-primary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
              title="Bagikan Profil Katalog Ini"
            >
              <Share2 size={15} color="var(--primary)" />
              <span>Bagikan</span>
            </button>

            {!isPreviewMode && (
              <button
                type="button"
                className="catavor-header-action-btn"
                onClick={handleReportStore}
                style={{
                  minHeight: '44px',
                  padding: '0 0.85rem',
                  borderRadius: '0.55rem',
                  backgroundColor: 'var(--bg-card-hover)',
                  border: '1px solid var(--border-light)',
                  color: 'var(--text-secondary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
                title="Laporkan Profil / Katalog Toko Ini"
              >
                <Flag size={14} />
                <span>Laporkan</span>
              </button>
            )}
          </div>
        </div>
      </header>
      </div>

      {/* 1B. Tablet Smart Scroll-Up Reveal Compact Search & Filter Drawer Trigger */}
      {!isStoreSuspended && activePublicTab === 'catalog' && !selectedFauna && !isDetailActive && (totalItemsCount > 0 || serverCatalogItems.length > 0) && (() => {
        const activeFilterCount = countActiveCatalogFilters({
          search,
          productTypeFilter,
          classFilter,
          habitatFilter,
          sortBy,
        });
        const visibleStickyItemCount = serverPagination.totalItems > 0 ? serverPagination.totalItems : filteredFaunas.length;
        return (
          <aside
            aria-label="Pencarian dan Filter Cepat Tablet"
            aria-hidden={!showStickyFilterBar}
            style={{
              position: 'fixed',
              top: `${tabletHeaderHeight}px`,
              left: 0,
              right: 0,
              zIndex: 85,
              backgroundColor: 'var(--bg-card)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              borderBottom: '1px solid var(--border-light)',
              boxShadow: showStickyFilterBar ? '0 10px 26px -6px rgba(15, 23, 42, 0.16)' : 'none',
              transform: showStickyFilterBar ? 'translateY(0)' : 'translateY(-115%)',
              opacity: showStickyFilterBar ? 1 : 0,
              visibility: showStickyFilterBar ? 'visible' : 'hidden',
              pointerEvents: showStickyFilterBar ? 'auto' : 'none',
              transition: 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s ease, visibility 0.2s ease'
            }}
          >
            <div style={{
              maxWidth: '1024px',
              margin: '0 auto',
              padding: isTabletMini ? '0.55rem 1rem' : '0.6rem 1.5rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              boxSizing: 'border-box'
            }}>
              {!isTabletMini && (
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  title="Kembali ke paling atas"
                  style={{
                    background: 'none',
                    border: 'none',
                    minHeight: '44px',
                    padding: '0 0.25rem 0 0',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0,
                    textAlign: 'left'
                  }}
                >
                  <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.15, maxWidth: '130px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {settings?.store_title || 'Katalog'}
                  </span>
                  <span style={{ fontSize: '0.69rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    {visibleStickyItemCount} item
                  </span>
                </button>
              )}

              <div style={{
                position: 'relative',
                flex: 1,
                minWidth: 0,
                display: 'flex',
                alignItems: 'center'
              }}>
                {isTabletCatalogBusy && hasLoadedCatalog ? (
                  <Loader size={15} className="animate-spin" color="var(--primary-strong, var(--primary))" style={{ position: 'absolute', left: '0.85rem', pointerEvents: 'none' }} aria-hidden="true" />
                ) : (
                  <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '0.85rem', pointerEvents: 'none' }} />
                )}
                <input
                  ref={tabletStickySearchInputRef}
                  type="text"
                  className="catavor-filter-input"
                  aria-label="Cari item dalam katalog"
                  placeholder="Cari item dalam katalog..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0 2.2rem 0 2.4rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)',
                    fontSize: '0.86rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Hapus pencarian"
                    style={{
                      position: 'absolute',
                      right: '0.15rem',
                      minWidth: '44px',
                      minHeight: '44px',
                      borderRadius: '50%',
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <button
                type="button"
                className="catavor-filter-control"
                onClick={() => setShowTabletFilterSheet(true)}
                aria-label="Buka panel filter dan urutan"
                title="Buka Filter & Urutkan Katalog"
                style={{
                  minHeight: '44px',
                  padding: isTabletMini ? '0 0.85rem' : '0 1rem',
                  borderRadius: '0.65rem',
                  border: activeFilterCount > 0 ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                  backgroundColor: activeFilterCount > 0 ? 'var(--primary-glow)' : 'var(--bg-card-hover)',
                  color: activeFilterCount > 0 ? 'var(--primary-strong, var(--primary))' : 'var(--text-primary)',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
              >
                <SlidersHorizontal size={15} />
                <span>{isTabletMini ? 'Filter' : 'Filter & Urutkan'}</span>
                {activeFilterCount > 0 && (
                  <span style={{
                    minWidth: '20px',
                    height: '20px',
                    padding: '0 5px',
                    borderRadius: '999px',
                    backgroundColor: 'var(--primary)',
                    color: 'var(--on-primary, #ffffff)',
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  className="catavor-filter-control"
                  onClick={() => {
                    setSearch('');
                    setClassFilter('all');
                    setHabitatFilter('all');
                    setProductTypeFilter('all');
                    setSortBy('newest');
                  }}
                  aria-label="Reset semua filter"
                  title="Reset semua filter"
                  style={{
                    minWidth: '44px',
                    minHeight: '44px',
                    padding: isTabletMini ? '0 0.65rem' : '0 0.85rem',
                    borderRadius: '0.65rem',
                    border: '1px solid var(--primary-border, rgba(37, 99, 235, 0.28))',
                    backgroundColor: 'var(--primary-glow)',
                    color: 'var(--primary-strong, var(--primary))',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  <RotateCcw size={14} />
                  {!isTabletMini && <span>Reset</span>}
                </button>
              )}
            </div>
          </aside>
        );
      })()}

      <main>
      {/* 2. Tablet Brand Showcase Hero (Parity with Desktop: Shown on Catalog view, actions on the right) */}
      {!isStoreSuspended && activePublicTab === 'catalog' && (() => {
        const tabletCoverUrl = (settings?.store_cover_url || '').trim();
        const hasTabletCover = Boolean(tabletCoverUrl);
        const tabletLogoUrl = (settings?.store_logo_url || '').trim();
        const hasTabletLogo = Boolean(tabletLogoUrl);
        const tabletCoverPos = resolveCoverObjectPosition(settings?.store_cover_position);
        const heroInner = (
          <>
            {/* Brand Left: Avatar + Title + Slogan + Badges */}
            <div className="tablet-storefront-hero-brand" style={{ display: 'flex', gap: '1.25rem', alignItems: 'center', flex: 1, minWidth: isTabletMini ? '240px' : '280px' }}>
              <div
                className={`tablet-storefront-hero-avatar${hasTabletLogo ? ' catavor-brand-media-clickable' : ''}`}
                role={hasTabletLogo ? 'button' : undefined}
                tabIndex={hasTabletLogo ? 0 : undefined}
                aria-label={hasTabletLogo ? `Lihat foto profil ${settings.store_title || 'Katalog Resmi'} ukuran penuh` : undefined}
                onClick={hasTabletLogo ? (e) => { e.stopPropagation(); openBrandMediaPreview('logo', tabletLogoUrl); } : undefined}
                onKeyDown={hasTabletLogo ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openBrandMediaPreview('logo', tabletLogoUrl);
                  }
                } : undefined}
                style={{
                  width: isTabletMini ? '64px' : '76px',
                  height: isTabletMini ? '64px' : '76px',
                  borderRadius: '1.15rem',
                  backgroundColor: hasTabletCover ? 'var(--bg-card)' : 'var(--primary-glow)',
                  border: hasTabletCover ? '4px solid var(--bg-card)' : '2px solid var(--primary)',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  color: 'var(--primary-strong, var(--primary))',
                  fontWeight: 900,
                  fontSize: isTabletMini ? '1.5rem' : '1.85rem'
                }}
              >
                {hasTabletLogo ? (
                  <img src={tabletLogoUrl} alt={settings.store_title} width={76} height={76} loading="eager" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  (settings.store_title || slug || 'C').charAt(0).toUpperCase()
                )}
              </div>

              <div className="tablet-storefront-hero-meta" style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <h1 className="tablet-storefront-hero-title" style={{
                    fontSize: isTabletMini ? '1.25rem' : '1.45rem',
                    fontWeight: 800,
                    margin: 0,
                    color: 'var(--text-primary)',
                    letterSpacing: '-0.02em',
                    lineHeight: 1.25
                  }}>
                    {settings.store_title || 'Katalog Resmi'}
                  </h1>
                  <PublicVerifiedBadge
                    isVerified={Boolean((settings as any)?.is_verified || (settings as any)?.has_verified_badge)}
                    size="md"
                  />
                </div>

                <p style={{
                  fontSize: '0.88rem',
                  color: 'var(--text-secondary)',
                  margin: 0,
                  lineHeight: 1.45,
                  maxWidth: '560px'
                }}>
                  {settings.store_slogan || settings.about_slogan || 'Koleksi produk dan layanan unggulan dengan kualitas terbaik dan pemesanan mudah via WhatsApp.'}
                </p>

                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Package size={14} style={{ color: 'var(--primary)' }} />
                    <strong style={{ color: 'var(--text-primary)' }}>{totalItemsCount}</strong> Total Item
                  </span>

                  {settings.about_location && (
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', maxWidth: '100%' }}>
                      <MapPin size={14} style={{ color: 'var(--accent-blue, #38bdf8)', flexShrink: 0 }} />
                      <span style={{ overflowWrap: 'break-word', lineHeight: 1.35 }}>
                        {decodeHtmlEntities(settings.about_location)}
                      </span>
                    </span>
                  )}

                  {settings.show_hours && (
                    <span style={{ fontSize: '0.8rem', color: 'var(--status-open-text, #065f46)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                      <Clock size={14} /> Buka Layanan
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* CTAs on the Right (Parity with Desktop: Hubungi Penjual & Tentang Kami on the right) */}
            <div className="tablet-storefront-hero-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              {storefrontWA.cleanNumber && (
                <a
                  href={buildWALink(storefrontWA.cleanNumber, `Halo ${settings.store_title || 'Admin'}, saya ingin bertanya mengenai produk di katalog Anda.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    minHeight: '44px',
                    padding: '0.65rem 1.25rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--primary)',
                    color: 'var(--on-primary, #ffffff)',
                    textDecoration: 'none',
                    fontWeight: 700,
                    fontSize: '0.86rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    boxShadow: '0 4px 14px var(--primary-glow)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <MessageCircle size={17} />
                  <span>Hubungi Penjual</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  setSelectedFauna(null);
                  setIsDetailActive(false);
                  React.startTransition(() => {
                    setActivePublicTab('about');
                  });
                  const activeSlug = slug || settings?.slug || '';
                  if (activeSlug) {
                    window.history.pushState({}, '', buildPublicAboutPath(activeSlug, window.location.search));
                  }
                  scrollPageToTop();
                }}
                className="btn-secondary"
                style={{
                  minHeight: '44px',
                  padding: '0.65rem 1.25rem',
                  borderRadius: '0.65rem',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1px solid var(--border-light)',
                  color: 'var(--text-primary)',
                  fontWeight: 700,
                  fontSize: '0.86rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
                title="Lihat Profil & Informasi Lengkap"
              >
                <Info size={16} style={{ color: 'var(--primary)' }} />
                <span>Tentang Kami</span>
              </button>
            </div>
          </>
        );

        return (
        <section style={{
          maxWidth: '1024px',
          margin: '1.5rem auto 1.25rem auto',
          padding: isTabletMini ? '0 1rem' : '0 1.5rem'
        }}>
          <div
            className={`tablet-storefront-hero${hasTabletCover ? ' has-store-cover' : ''}`}
            data-has-cover={hasTabletCover ? 'true' : undefined}
            style={
              hasTabletCover
                ? {
                    backgroundColor: 'var(--bg-card)',
                    borderRadius: '1.15rem',
                    border: '1px solid var(--border-light)',
                    padding: 0,
                    boxShadow: 'var(--shadow-premium, 0 4px 20px rgba(0, 0, 0, 0.05))',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                  }
                : {
                    backgroundColor: 'var(--bg-card)',
                    borderRadius: '1.15rem',
                    border: '1px solid var(--border-light)',
                    padding: isTabletMini ? '1.25rem' : '1.65rem',
                    boxShadow: 'var(--shadow-premium, 0 4px 20px rgba(0, 0, 0, 0.05))',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1.25rem',
                    flexWrap: 'wrap'
                  }
            }
          >
            {hasTabletCover ? (
              <>
                <div
                  className="catavor-hero-cover-strip tablet-store-cover-strip catavor-brand-media-clickable"
                  role="button"
                  tabIndex={0}
                  aria-label={`Lihat sampul ${settings.store_title || 'Katalog Resmi'} ukuran penuh`}
                  onClick={() => openBrandMediaPreview('cover', tabletCoverUrl)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openBrandMediaPreview('cover', tabletCoverUrl);
                    }
                  }}
                >
                  <img
                    src={tabletCoverUrl}
                    alt={`Sampul ${settings.store_title || 'Katalog Resmi'}`}
                    width={1600}
                    height={533}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    style={{ objectPosition: tabletCoverPos }}
                  />
                </div>
                <div
                  className="tablet-storefront-hero-body"
                  style={{
                    padding: isTabletMini ? '0.95rem 1.25rem 1.25rem' : '1.1rem 1.65rem 1.55rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1.25rem',
                    flexWrap: 'wrap',
                  }}
                >
                  {heroInner}
                </div>
              </>
            ) : (
              heroInner
            )}
          </div>
        </section>
        );
      })()}

      {/* 3. Suspended Catalog State */}
      {isStoreSuspended && (() => {
        const isDormancySuspend = String((settings as any)?.suspension_reason || '').toLowerCase() === 'dormancy';
        const appealSlug = settings?.slug || slug || '';
        const appealLoginHref = `/login?redirect=${encodeURIComponent(`/${appealSlug}/admin/help`)}`;
        return (
        <section style={{ maxWidth: '1024px', margin: '2rem auto', padding: isTabletMini ? '0 1rem' : '0 1.5rem' }}>
          <div style={{
            padding: '3rem 2rem',
            textAlign: 'center',
            borderRadius: '1.15rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)',
            boxShadow: '0 12px 36px rgba(0, 0, 0, 0.06)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '1.25rem',
            maxWidth: '600px',
            margin: '0 auto'
          }}>
            <div style={{
              width: '68px',
              height: '68px',
              borderRadius: '50%',
              backgroundColor: isDormancySuspend ? 'rgba(245, 158, 11, 0.1)' : 'rgba(225, 29, 72, 0.08)',
              border: isDormancySuspend ? '1px solid rgba(245, 158, 11, 0.25)' : '1px solid rgba(225, 29, 72, 0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: isDormancySuspend ? '#d97706' : '#e11d48'
            }}>
              {isDormancySuspend ? <Clock size={34} /> : <ShieldAlert size={34} />}
            </div>
            <div>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.25rem 0.8rem',
                borderRadius: '20px',
                backgroundColor: isDormancySuspend ? 'rgba(245, 158, 11, 0.12)' : 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))',
                border: isDormancySuspend ? '1px solid rgba(245, 158, 11, 0.3)' : '1px solid var(--status-closed-border, rgba(220, 38, 38, 0.28))',
                color: isDormancySuspend ? '#b45309' : 'var(--status-closed-text, #991b1b)',
                fontSize: '0.74rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                marginBottom: '0.75rem'
              }}>
                {isDormancySuspend ? 'Status: Nonaktif Sementara' : 'Status: Ditangguhkan Sementara'}
              </div>
              <h3 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                {isDormancySuspend
                  ? 'Katalog Sedang Nonaktif Sementara'
                  : 'Profil Katalog Sedang Ditangguhkan Sementara'}
              </h3>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
                {isDormancySuspend
                  ? 'Katalog ini sedang dinonaktifkan sementara karena tidak ada aktivitas selama beberapa waktu. Pemilik katalog dapat mengaktifkannya kembali kapan saja melalui dashboard.'
                  : 'Akses publik ke katalog ini tidak tersedia untuk sementara waktu karena proses peninjauan kebijakan platform.'}
              </p>
            </div>
            {appealSlug && (
              <a
                href={appealLoginHref}
                style={{
                  minHeight: '44px',
                  padding: '0.55rem 1.2rem',
                  borderRadius: '0.65rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)',
                  color: 'var(--primary-strong, var(--primary))',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem'
                }}
              >
                <span>Ini toko saya? Masuk untuk banding</span>
              </a>
            )}
          </div>
        </section>
        );
      })()}

      {/* 4. TAB CONTENT: TENTANG KAMI (PARITY WITH DESKTOP + TABLET RESPONSIVE ADAPTATION) */}
      {/* 4. TAB CONTENT: TENTANG KAMI (LAZY CHUNK) */}
      {!isStoreSuspended && activePublicTab === 'about' && (
        loading ? (
          <SharedAboutTabSkeleton variant="tablet" />
        ) : (
          <React.Suspense fallback={<SharedAboutTabSkeleton variant="tablet" />}>
            <TabletStoreAboutView
              slug={slug}
              settings={settings}
              isTabletMini={isTabletMini}
              storefrontWA={storefrontWA}
              onBackToCatalog={() => {
                React.startTransition(() => {
                  setActivePublicTab('catalog');
                });
                const activeSlug = slug || settings?.slug || '';
                if (activeSlug) {
                  const qs = buildCatalogFilterSearch(
                    { search: debouncedSearch, productType: productTypeFilter, category: classFilter, subtype: habitatFilter, sortBy, page: requestedPage },
                    window.location.search,
                    { preserveItem: false },
                  );
                  window.history.pushState({}, '', `${buildStorefrontNavigationPath(activeSlug, '', { isPreview: isPreviewMode })}${qs}`);
                }
              }}
              onOpenBrandMediaPreview={openBrandMediaPreview}
              onSafeExternalRedirect={handleSafeExternalRedirect}
            />
          </React.Suspense>
        )
      )}
      {/* 5. TAB CONTENT: KATALOG PRODUK */}
      {!isStoreSuspended && activePublicTab === 'catalog' && (
        <section style={{ maxWidth: '1024px', margin: '0 auto', padding: isTabletMini ? '0 1rem' : '0 1.5rem' }}>
          {(totalItemsCount === 0 && serverCatalogItems.length === 0 && !isCatalogLoading && catalogMetrics !== null && !debouncedSearch.trim() && productTypeFilter === 'all' && classFilter === 'all' && habitatFilter === 'all') ? (
            <SharedCatalogEmptyState
              device="tablet"
              aboutHref={isPreviewMode ? undefined : buildPublicAboutPath(slug || settings.slug || '', window.location.search)}
              storeTitle={settings.store_title}
            />
          ) : (
            <>
              {/* Unified Editorial Command Capsule (Tablet Mini) / Editorial Command Toolbar (Tablet Wide) */}
              {(() => {
                const activeCount = catalogSearchCount(
                  catalogMetrics, serverPagination.totalItems,
                  { search: debouncedSearch, productTypeFilter, classFilter, habitatFilter },
                  isPreviewMode,
                );
                const tabletSearchPlaceholder =
                  activeCount > 0 ? `Cari di ${activeCount} koleksi...` : 'Cari item dalam katalog...';
                const tabletActiveDrawerCount =
                  (classFilter !== 'all' ? 1 : 0) +
                  (habitatFilter !== 'all' ? 1 : 0) +
                  (sortBy !== 'newest' ? 1 : 0);
                const tabletActiveFilterCount = countActiveCatalogFilters({
                  search,
                  productTypeFilter,
                  classFilter,
                  habitatFilter,
                  sortBy,
                });
                const tabletTypeChips = [
                  { id: 'all', label: 'Semua', count: totalItemsCount, Icon: Layers },
                  ...(availableProductTypes.includes('physical') ? [{ id: 'physical', label: 'Barang', count: productTypeCounts['physical'] ?? 0, Icon: Package }] : []),
                  ...(availableProductTypes.includes('food') ? [{ id: 'food', label: 'Kuliner', count: productTypeCounts['food'] ?? 0, Icon: Utensils }] : []),
                  ...(availableProductTypes.includes('service') ? [{ id: 'service', label: 'Jasa', count: productTypeCounts['service'] ?? 0, Icon: Wrench }] : []),
                  ...(availableProductTypes.includes('digital') ? [{ id: 'digital', label: 'Digital', count: productTypeCounts['digital'] ?? 0, Icon: FileCode }] : []),
                  ...(availableProductTypes.includes('fauna') ? [{ id: 'fauna', label: 'Hewan', count: productTypeCounts['fauna'] ?? 0, Icon: PawPrint }] : []),
                  ...(availableProductTypes.includes('plant') ? [{ id: 'plant', label: 'Tanaman', count: productTypeCounts['plant'] ?? 0, Icon: Sprout }] : []),
                  ...(availableProductTypes.includes('property') ? [{ id: 'property', label: 'Properti', count: productTypeCounts['property'] ?? 0, Icon: Building2 }] : []),
                  ...(availableProductTypes.includes('automotive') ? [{ id: 'automotive', label: 'Otomotif', count: productTypeCounts['automotive'] ?? 0, Icon: Car }] : []),
                ];

                return (
                  <>
                    <div
                      ref={tabletInlineToolbarRef}
                      className={isTabletMini ? 'tablet-storefront-capsule-wrap' : 'tablet-storefront-toolbar'}
                      style={
                        isTabletMini
                          ? undefined
                          : {
                              backgroundColor: 'var(--bg-card)',
                              borderRadius: '1.1rem',
                              border: '1px solid color-mix(in oklab, var(--text-primary) 12%, var(--border-light))',
                              padding: '0.6rem 0.85rem 0.6rem 1.05rem',
                              marginBottom: '1.25rem',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.7rem',
                              boxShadow: '0 6px 20px -8px color-mix(in oklab, var(--text-primary) 10%, transparent)',
                            }
                      }
                    >
                      {isTabletMini ? (
                        <div className="catavor-command-capsule">
                          {isTabletCatalogBusy && hasLoadedCatalog ? (
                            <Loader size={16} className="catavor-command-capsule__icon animate-spin" style={{ color: 'var(--primary-strong, var(--primary))' }} aria-hidden="true" />
                          ) : (
                            <Search size={16} className="catavor-command-capsule__icon" aria-hidden="true" />
                          )}
                          <input
                            ref={tabletInlineSearchInputRef}
                            type="text"
                            className="catavor-command-capsule__input"
                            aria-label="Cari item dalam katalog"
                            placeholder={tabletSearchPlaceholder}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                          />
                          {search && (
                            <button
                              type="button"
                              aria-label="Hapus pencarian"
                              onClick={() => setSearch('')}
                              className="catavor-command-capsule__clear"
                            >
                              <span className="catavor-command-capsule__clear-pill">
                                <X size={13} />
                              </span>
                            </button>
                          )}
                          <span className="catavor-command-capsule__divider" aria-hidden="true" />
                          <button
                            type="button"
                            className={`catavor-command-capsule__action${tabletActiveDrawerCount > 0 ? ' active' : ''}`}
                            onClick={() => setShowTabletFilterSheet(true)}
                            aria-label="Buka filter dan urutan katalog"
                            title="Buka Filter & Urutkan Katalog"
                          >
                            <SlidersHorizontal size={15} />
                            <span>Filter</span>
                            {tabletActiveDrawerCount > 0 && (
                              <span className="catavor-command-capsule__badge">{tabletActiveDrawerCount}</span>
                            )}
                          </button>
                        </div>
                      ) : (
                        /* Tablet Wide Tier 1: Seamless Search + Divider + Category/Subtype/Sort */
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                          <div style={{ flex: 1, minWidth: '220px', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            {isTabletCatalogBusy && hasLoadedCatalog ? (
                              <Loader size={16} className="catavor-command-capsule__icon animate-spin" style={{ color: 'var(--primary-strong, var(--primary))' }} aria-hidden="true" />
                            ) : (
                              <Search size={16} className="catavor-command-capsule__icon" aria-hidden="true" />
                            )}
                            <input
                              ref={tabletInlineSearchInputRef}
                              type="text"
                              className="catavor-command-capsule__input"
                              aria-label="Cari item dalam katalog"
                              placeholder={tabletSearchPlaceholder}
                              value={search}
                              onChange={(e) => setSearch(e.target.value)}
                            />
                            {search && (
                              <button
                                type="button"
                                aria-label="Hapus pencarian"
                                onClick={() => setSearch('')}
                                className="catavor-command-capsule__clear"
                              >
                                <span className="catavor-command-capsule__clear-pill">
                                  <X size={13} />
                                </span>
                              </button>
                            )}
                          </div>

                          <span className="catavor-command-capsule__divider" aria-hidden="true" />

                          <TabletCustomSelect
                            value={classFilter}
                            onChange={(val) => setClassFilter(val)}
                            variant="filter"
                            searchable={availableCategories.length >= 5}
                            searchPlaceholder="Cari kategori..."
                            options={[
                              {
                                value: 'all',
                                label: 'Semua Kategori',
                                count: productTypeFilter === 'all' ? totalItemsCount : (productTypeCounts[productTypeFilter] ?? 0)
                              },
                              ...availableCategories.map(cat => ({
                                value: cat,
                                label: cat,
                                count: categoryCounts[cat] ?? 0
                              }))
                            ]}
                            placeholder="Semua Kategori"
                            ariaLabel="Filter Kategori Produk"
                            style={{ minWidth: '165px' }}
                          />

                          {availableSubTypes.length > 0 && (
                            <TabletCustomSelect
                              value={habitatFilter}
                              onChange={(val) => setHabitatFilter(val)}
                              variant="filter"
                              searchable={availableSubTypes.length >= 5}
                              searchPlaceholder="Cari subtipe..."
                              options={[
                                { value: 'all', label: getTabletSubtypeLabel(productTypeFilter) },
                                ...availableSubTypes.map(sub => ({
                                  value: sub,
                                  label: sub,
                                  count: subTypeCounts[sub] ?? 0
                                }))
                              ]}
                              placeholder={getTabletSubtypeLabel(productTypeFilter)}
                              ariaLabel="Filter Subtipe Produk"
                              style={{ minWidth: '148px' }}
                            />
                          )}

                          <TabletCustomSelect
                            value={sortBy}
                            onChange={(val) => setSortBy(val as any)}
                            variant="filter"
                            options={[
                              { value: 'newest', label: 'Terbaru' },
                              { value: 'price_asc', label: 'Harga: Termurah' },
                              { value: 'price_desc', label: 'Harga: Tertinggi' },
                              { value: 'name_asc', label: 'Nama (A-Z)' },
                              { value: 'oldest', label: 'Terlama' }
                            ]}
                            placeholder="Urutan Produk"
                            ariaLabel="Urutan Produk"
                            style={{ minWidth: '145px' }}
                          />
                        </div>
                      )}

                      {/* Tier 2: Product Type Chips */}
                      {availableProductTypes.length > 1 && (
                        <div
                          className="catavor-filter-chips-strip"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            overflowX: 'auto',
                            paddingBottom: '2px',
                            borderTop: isTabletMini ? undefined : '1px solid var(--border-light)',
                            paddingTop: isTabletMini ? undefined : '0.6rem',
                          }}
                        >
                          {tabletTypeChips.map(({ id, label, count, Icon }) => (
                            <button
                              key={id}
                              type="button"
                              className="catavor-type-chip"
                              aria-pressed={productTypeFilter === id}
                              onClick={() => {
                                setProductTypeFilter(id as any);
                                setClassFilter('all');
                              }}
                            >
                              <Icon size={13} />
                              <span>{label}</span>
                              <span className="catavor-type-chip__count">{count}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Progressive Disclosure Counter & Active Filter Chips (only mounted when filtering) */}
                    {tabletActiveFilterCount > 0 && (
                      <div className="catavor-active-filters-bar" style={{ marginBottom: '1.1rem', padding: '0 0.25rem' }}>
                        <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                          Menampilkan <strong style={{ color: 'var(--text-primary)' }}>{serverPagination.totalItems > 0 ? `${((serverPagination.currentPage - 1) * 15) + 1} - ${Math.min(serverPagination.currentPage * 15, serverPagination.totalItems)} dari ${serverPagination.totalItems}` : `${filteredFaunas.length} dari ${totalItemsCount}`}</strong> hasil
                        </span>
                        <ActiveCatalogFilterChips
                          touchFriendly={true}
                          search={search}
                          productTypeFilter={productTypeFilter}
                          classFilter={classFilter}
                          habitatFilter={habitatFilter}
                          sortBy={sortBy}
                          onClearSearch={() => setSearch('')}
                          onClearProductType={() => { setProductTypeFilter('all'); setClassFilter('all'); setHabitatFilter('all'); }}
                          onClearCategory={() => setClassFilter('all')}
                          onClearSubType={() => setHabitatFilter('all')}
                          onResetSort={() => setSortBy('newest')}
                          onResetAll={filteredFaunas.length === 0 ? undefined : () => { setSearch(''); setClassFilter('all'); setHabitatFilter('all'); setProductTypeFilter('all'); setSortBy('newest'); }}
                        />
                      </div>
                    )}
                  </>
                );
              })()}

              {/* Product Grid (Tablet 3-Column Native) */}
              <div
                ref={tabletResultsStageRef}
                className={`catavor-catalog-results-stage${isTabletCatalogBusy && hasLoadedCatalog ? ' is-refining' : ''}${isTabletResultsSettling ? ' is-settling' : ''}`}
              >
                {isTabletCatalogBusy && hasLoadedCatalog && (
                  <div className="catavor-catalog-loading-track" aria-hidden="true" />
                )}
              {(loading || isCatalogLoading) && !hasLoadedCatalog && serverCatalogItems.length === 0 ? (
                <div className="tablet-catalog-grid">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="tablet-catalog-card" style={{ opacity: 0.6, pointerEvents: 'none' }}>
                      <div style={{ width: '100%', aspectRatio: '1 / 1', backgroundColor: 'var(--bg-deep)' }} />
                      <div style={{ padding: '0.85rem' }}>
                        <div style={{ height: '16px', width: '80%', backgroundColor: 'var(--bg-deep)', borderRadius: '4px', marginBottom: '8px' }} />
                        <div style={{ height: '14px', width: '50%', backgroundColor: 'var(--bg-deep)', borderRadius: '4px' }} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredFaunas.length === 0 ? (
                <div style={{
                  padding: '3.5rem 2rem',
                  textAlign: 'center',
                  backgroundColor: 'var(--bg-card)',
                  borderRadius: '1rem',
                  border: '1px dashed var(--border-light)',
                  color: 'var(--text-muted)'
                }}>
                  <Search size={40} strokeWidth={1.5} style={{ marginBottom: '0.85rem', color: 'var(--text-muted)' }} />
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: '0 0 0.4rem 0', color: 'var(--text-primary)' }}>
                    Item Tidak Ditemukan
                  </h3>
                  <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', margin: '0 0 1.25rem 0' }}>
                    Tidak ada produk yang cocok dengan pencarian atau filter yang dipilih.
                  </p>
                  <button
                    type="button"
                    onClick={() => { setSearch(''); setClassFilter('all'); setHabitatFilter('all'); setProductTypeFilter('all'); setSortBy('newest'); }}
                    style={{
                      minHeight: '44px',
                      padding: '0.55rem 1.25rem',
                      borderRadius: '0.55rem',
                      backgroundColor: 'var(--bg-card-hover)',
                      border: '1px solid var(--border-light)',
                      color: 'var(--text-primary)',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Reset Filter Pencarian
                  </button>
                </div>
              ) : (
                <>
                  {!isPreviewMode && (
                  <AdSenseUnit
                    storePlan={settings?.plan}
                    isAdminView={false}
                    isPublicCatalog={true}
                    itemCount={filteredFaunas.length}
                    isSuspended={isTabletStoreSuspended}
                    dormancyStatus={settings?.dormancy_status}
                    isBlacklisted={Boolean(settings?.is_blacklisted)}
                    slotType="header"
                    style={{ margin: '0 0 0.85rem 0' }}
                    settings={adSettings}
                  />
                  )}
                <div className="tablet-catalog-grid">
                  {filteredFaunas.map((fauna, faunaIdx) => (
                    <React.Fragment key={fauna.id}>
                      <SharedPublicProductCard
                        item={fauna}
                        variant="catalog"
                        className="tablet-catalog-card"
                        imagePriority={!(settings?.store_cover_url || '').trim() && faunaIdx < 2 ? 'high' : faunaIdx < 4 ? 'eager' : 'lazy'}
                        formatPrice={(p) => formatRupiah(Number(p || 0))}
                        fallbackImageUrl="https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?auto=format&fit=crop&w=600&q=80"
                        onSelect={(it) => fetchDetails(it.id)}
                        actionSlot={
                          <div style={{ position: 'relative' }}>
                            <button
                              type="button"
                              aria-expanded={openCardActionMenuId === fauna.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenCardActionMenuId(prev => prev === fauna.id ? null : fauna.id);
                              }}
                              style={{
                                width: '44px',
                                height: '44px',
                                margin: '-6px -6px 0 0',
                                padding: 0,
                                borderRadius: '10px',
                                backgroundColor: 'transparent',
                                border: 'none',
                                color: openCardActionMenuId === fauna.id ? 'var(--on-primary, #ffffff)' : '#ffffff',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer'
                              }}
                              aria-label="Opsi Produk"
                              title="Opsi Produk"
                            >
                              <span
                                aria-hidden="true"
                                style={{
                                  width: '32px',
                                  height: '32px',
                                  borderRadius: '8px',
                                  backgroundColor: openCardActionMenuId === fauna.id ? 'var(--primary)' : 'rgba(0, 0, 0, 0.64)',
                                  border: '1px solid rgba(255, 255, 255, 0.24)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  backdropFilter: 'blur(8px)'
                                }}
                              >
                                <MoreVertical size={15} />
                              </span>
                            </button>

                            {openCardActionMenuId === fauna.id && (
                              <div
                                className="catavor-action-popover"
                                style={{
                                  position: 'absolute',
                                  top: 'calc(100% + 4px)',
                                  right: 0,
                                  width: '180px',
                                  backgroundColor: 'var(--bg-card)',
                                  border: '1px solid var(--border-light)',
                                  borderRadius: '10px',
                                  boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
                                  padding: '0.35rem',
                                  zIndex: 50,
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '2px'
                                }}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenCardActionMenuId(null);
                                    handleShareItem(fauna);
                                  }}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.55rem',
                                    width: '100%',
                                    minHeight: '44px',
                                    padding: '0.5rem 0.65rem',
                                    fontSize: '0.82rem',
                                    fontWeight: 600,
                                    color: 'var(--text-primary)',
                                    background: 'none',
                                    border: 'none',
                                    borderRadius: '0.4rem',
                                    cursor: 'pointer',
                                    textAlign: 'left'
                                  }}
                                >
                                  <Share2 size={14} color="var(--primary-strong, var(--primary))" />
                                  <span>Bagikan Item</span>
                                </button>

                                {!isPreviewMode && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenCardActionMenuId(null);
                                      handleReportItem(fauna);
                                    }}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '0.55rem',
                                      width: '100%',
                                      minHeight: '44px',
                                      padding: '0.5rem 0.65rem',
                                      fontSize: '0.82rem',
                                      fontWeight: 600,
                                      color: 'var(--status-closed-text, #991b1b)',
                                      background: 'none',
                                      border: 'none',
                                      borderRadius: '0.4rem',
                                      cursor: 'pointer',
                                      textAlign: 'left'
                                    }}
                                  >
                                    <Flag size={14} />
                                    <span>Laporkan Item</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        }
                      />

                    {/* Google AdSense In-Feed Banner (Tablet Free Tier only) */}
                    {!isPreviewMode && faunaIdx === 5 && filteredFaunas.length >= 6 && (
                      <AdSenseUnit
                        storePlan={settings?.plan}
                        isAdminView={false}
                        isPublicCatalog={true}
                        itemCount={filteredFaunas.length}
                        isSuspended={isTabletStoreSuspended}
                        dormancyStatus={settings?.dormancy_status}
                        isBlacklisted={Boolean(settings?.is_blacklisted)}
                        slotType="infeed"
                        style={{ gridColumn: '1 / -1', margin: '0.5rem 0' }}
                        settings={adSettings}
                      />
                    )}
                  </React.Fragment>
                ))}
              </div>

              {/* Google AdSense Bottom Banner (Tablet Free Tier only, strictly inside non-empty catalog branch) */}
              {!isPreviewMode && (
              <AdSenseUnit
                storePlan={settings?.plan}
                isAdminView={false}
                isPublicCatalog={true}
                itemCount={filteredFaunas.length}
                isSuspended={isTabletStoreSuspended}
                dormancyStatus={settings?.dormancy_status}
                isBlacklisted={Boolean(settings?.is_blacklisted)}
                slotType="bottom"
                style={{ margin: '1.25rem 0' }}
                settings={adSettings}
              />
              )}
              </>
            )}
              </div>

              {/* Tablet Native Server-Side Pagination Bar (Rule 7.C: Touch-Segmented Page Bar) */}
              {serverPagination.totalPages > 1 && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '1.25rem 0.5rem',
                  marginTop: '1.5rem',
                  borderTop: '1px solid var(--border-light)',
                  flexWrap: 'wrap',
                  gap: '1rem'
                }}>
                  {/* Summary */}
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    Menampilkan <strong style={{ color: 'var(--text-primary)' }}>{((serverPagination.currentPage - 1) * 15) + 1} - {Math.min(serverPagination.currentPage * 15, serverPagination.totalItems)}</strong> dari <strong style={{ color: 'var(--text-primary)' }}>{serverPagination.totalItems}</strong> item
                  </div>

                  {/* Touch Segmented Pager Controls (Touch Targets >= 44px) */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      disabled={!serverPagination.hasPrev || isCatalogLoading}
                      onClick={() => {
                        fetchServerCatalog(serverPagination.currentPage - 1);
                        const targetY = tabletInlineToolbarRef.current
                          ? Math.max(0, window.scrollY + tabletInlineToolbarRef.current.getBoundingClientRect().top - (tabletHeaderHeight + 16))
                          : 380;
                        window.scrollTo({ top: targetY, behavior: 'smooth' });
                      }}
                      style={{
                        minHeight: '44px',
                        padding: '0 0.95rem',
                        borderRadius: '0.55rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        color: !serverPagination.hasPrev ? 'var(--text-muted)' : 'var(--text-primary)',
                        opacity: !serverPagination.hasPrev ? 0.5 : 1,
                        cursor: !serverPagination.hasPrev ? 'not-allowed' : 'pointer',
                        fontWeight: 700,
                        fontSize: '0.84rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <ChevronLeft size={16} />
                      <span>Sebelumnya</span>
                    </button>

                    {/* Numeric Page Buttons */}
                    {Array.from({ length: Math.min(serverPagination.totalPages, 5) }, (_, i) => {
                      let pageNum = i + 1;
                      if (serverPagination.totalPages > 5) {
                        if (serverPagination.currentPage > 3) {
                          pageNum = Math.min(serverPagination.currentPage - 2 + i, serverPagination.totalPages - 4 + i);
                        }
                      }
                      const isActive = pageNum === serverPagination.currentPage;
                      return (
                        <button
                          key={pageNum}
                          type="button"
                          aria-current={isActive ? 'page' : undefined}
                          disabled={isCatalogLoading}
                          onClick={() => {
                            fetchServerCatalog(pageNum);
                            const targetY = tabletInlineToolbarRef.current
                              ? Math.max(0, window.scrollY + tabletInlineToolbarRef.current.getBoundingClientRect().top - (tabletHeaderHeight + 16))
                              : 380;
                            window.scrollTo({ top: targetY, behavior: 'smooth' });
                          }}
                          style={{
                            minHeight: '44px',
                            minWidth: '44px',
                            padding: '0 0.65rem',
                            borderRadius: '0.55rem',
                            backgroundColor: isActive ? 'var(--primary)' : 'var(--bg-card)',
                            border: isActive ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                            color: isActive ? 'var(--on-primary, #ffffff)' : 'var(--text-primary)',
                            fontWeight: 700,
                            fontSize: '0.84rem',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          {pageNum}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      disabled={!serverPagination.hasNext || isCatalogLoading}
                      onClick={() => {
                        fetchServerCatalog(serverPagination.currentPage + 1);
                        const targetY = tabletInlineToolbarRef.current
                          ? Math.max(0, window.scrollY + tabletInlineToolbarRef.current.getBoundingClientRect().top - (tabletHeaderHeight + 16))
                          : 380;
                        window.scrollTo({ top: targetY, behavior: 'smooth' });
                      }}
                      style={{
                        minHeight: '44px',
                        padding: '0 0.95rem',
                        borderRadius: '0.55rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        color: !serverPagination.hasNext ? 'var(--text-muted)' : 'var(--text-primary)',
                        opacity: !serverPagination.hasNext ? 0.5 : 1,
                        cursor: !serverPagination.hasNext ? 'not-allowed' : 'pointer',
                        fontWeight: 700,
                        fontSize: '0.84rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <span>Selanjutnya</span>
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {!loading && !isStoreSuspended && settings && settings.dormancy_status !== 'suspended' && settings.dormancy_status !== 'banned' && (
        <div style={{ maxWidth: '1024px', margin: '0 auto', padding: isTabletMini ? '0 1rem 1.5rem' : '0 1.5rem 2rem' }}>
          {activePublicTab === 'catalog' && (
            <StorefrontFreePromoBanner
              variant="tablet"
              plan={settings.plan}
              storeTitle={settings.store_title}
              storeSlug={slug || settings.slug}
              dormancyStatus={settings.dormancy_status}
              isSuspended={isTabletStoreSuspended}
              isBlacklisted={Boolean(settings.is_blacklisted)}
              isPreviewMode={isPreviewMode}
            />
          )}
          <StorefrontAttributionFooter
            plan={settings.plan}
            storeTitle={settings.store_title}
            storeSlug={slug || settings.slug}
          />
        </div>
      )}

      </main>

      {/* 6. Unified Share Modal (Profil Katalog & Detail Item) */}
      <ErrorBoundary
        sectionName="Bagikan Katalog"
        onReset={() => {
          setShowShareModal(false);
          setShareItemTarget(null);
        }}
      >
        {unifiedShareModalNode}
      </ErrorBoundary>

      {/* Tablet Detailed Filter Side Sheet */}
      {showTabletFilterSheet && (
        <ErrorBoundary sectionName="Filter Katalog" onReset={() => setShowTabletFilterSheet(false)}>
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter dan Urutkan Item Katalog"
          onClick={() => setShowTabletFilterSheet(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 110000,
            backgroundColor: 'rgba(15, 23, 42, 0.56)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            display: 'flex',
            justifyContent: 'flex-end'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '430px',
              height: '100%',
              backgroundColor: 'var(--bg-card)',
              borderLeft: '1px solid var(--border-light)',
              boxShadow: '-16px 0 40px rgba(15, 23, 42, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            <React.Suspense fallback={null}>
            <CatalogAdvancedFilterPanel
              variant="tablet-sheet"
              totalItemsCount={totalItemsCount}
              filteredItemsCount={serverPagination.totalItems > 0 ? serverPagination.totalItems : filteredFaunas.length}
              availableProductTypes={availableProductTypes}
              productTypeCounts={productTypeCounts}
              availableCategories={availableCategories}
              categoryCounts={categoryCounts}
              availableSubTypes={availableSubTypes}
              subTypeCounts={subTypeCounts}
              subtypeAllLabel={getTabletSubtypeLabel(productTypeFilter)}
              productTypeFilter={productTypeFilter}
              classFilter={classFilter}
              habitatFilter={habitatFilter}
              sortBy={sortBy}
              onChangeProductType={(nextType) => { setProductTypeFilter(nextType); setClassFilter('all'); setHabitatFilter('all'); }}
              onChangeCategory={(nextCat) => setClassFilter(nextCat)}
              onChangeSubType={(nextSub) => setHabitatFilter(nextSub)}
              onChangeSortBy={(nextSort) => setSortBy(nextSort)}
              onResetAll={() => { setSearch(''); setClassFilter('all'); setHabitatFilter('all'); setProductTypeFilter('all'); setSortBy('newest'); }}
              onClose={() => setShowTabletFilterSheet(false)}
            />
            </React.Suspense>
          </div>
        </div>
        </ErrorBoundary>
      )}

      {/* Tablet Bottom-Right Back-to-Top Button */}
      <SharedBackToTopButton
        formFactor="tablet"
        visibleWhen={Boolean(
          !isStoreSuspended &&
          !brandMediaPreview &&
          !showTabletFilterSheet &&
          !showShareModal &&
          !shareItemTarget &&
          !reportModalData
        )}
      />

      {/* Brand Cover & Profile Logo Detail Lightbox */}
      {Boolean(brandMediaPreview) && (
        <React.Suspense fallback={null}>
          <TabletImageLightbox
            isOpen={Boolean(brandMediaPreview)}
            images={brandMediaPreview ? [brandMediaPreview.src] : []}
            initialIndex={0}
            productName={brandMediaPreview?.title}
            showCounter={false}
            onClose={() => setBrandMediaPreview(null)}
          />
        </React.Suspense>
      )}

      {/* 7. Report Modal (Desktop Parity with Tablet Ergonomics) */}
      {reportModalNode}
      {/* External Link Safety & Rekber Explainer Modals (Tablet) */}
      {externalWarningModalNode}
    </div>
  );
};
