import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { getClientSessionMarker } from '../../../shared/auth/cookieSession';
import { verifyStoreOwnershipForSlug } from '../../../shared/auth/storeOwnership';
import { isPreviewPathname } from '../../../shared/custom-domain/hostContext';
import { readSafeLocalJson } from '../../../shared/feedback/lazyWithRetry';
import { deriveCatalogFacets } from '../../../shared/catalog/catalogMetricsFacets';
import { isProductFeatured } from '../../../shared/catalog/productFocusAndPromo';
import type { GatewayActivationSuccessData, GatewayOrderTerminalData } from '../../../shared/finance/GatewayCheckoutExperience';
import { INITIAL_SMART_SCROLL_REVEAL_STATE, handoffSearchInputFocus, stepSmartScrollReveal } from '../../../shared/navigation/smartScrollReveal';
import { type PlatformFaqItem, resolvePlatformIdentity } from '../../../shared/platform/companyProfile';
import {
  hasPendingCatalogChooserNotice,
  readCatalogChooserNotice,
  type CatalogChooserNotice,
} from '../../../shared/store/catalogLifecycleSync';
import type { DetailedAnalyticsData } from '../components/AnalyticsPage';
import type { StoreQuotaData, SubscriptionPlanData } from '../components/SubscriptionModal';
import { getStorefrontDefaultWA, parseWAContacts } from '../constants/catalogCoreDefaults';
import type { Fauna, ItemCategoryType } from '../constants/catalogCoreDefaults';
import { API_BASE } from '../utils/apiClient';
import { isCatalogChooserRoute, isReservedStoreSlug, isTokenExpired } from '../utils/appRouteHelpers';
import { syncGoogleAdSenseHead } from '../utils/googleAdSense';
import { hasActiveModalOverlay, useModalBackHandler } from '../utils/navigation';
import { shouldDeferCatalogPopstateToModal } from '../../../shared/navigation/itemDetailHistory';
import {
  parseCatalogFilterFromSearch,
  syncCatalogFilterToBrowserUrl,
  type CatalogSortOption,
} from '../../../shared/storefront/catalogFilterUrl';
import { isPublicQueryAbortError, publicQueryFetch } from '../../../shared/storefront/publicQueryCache';

function getAnonymousSessionId(): string {
  if (typeof window === 'undefined') return '';
  try {
    let sid = sessionStorage.getItem('catavor_sid');
    if (!sid) {
      sid = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : Math.random().toString(36).substring(2) + Date.now().toString(36);
      sessionStorage.setItem('catavor_sid', sid);
    }
    return sid;
  } catch {
    return '';
  }
}

export interface CatalogMetricsData {
  total_items: number;
  active_items: number;
  archived_items: number;
  out_of_stock_items?: number;
  low_stock_items?: number;
  total_categories: number;
  total_value: number;
  by_type: Record<string, number>;
  by_category: Record<string, number>;
  by_subtype?: Record<string, number>;
  categories_by_type?: Record<string, Record<string, number>>;
  subtypes_by_type?: Record<string, Record<string, number>>;
}

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export function useStorefrontCatalog(ctx: {
  activePublicTab: any;
  adminTab: any;
  desktopSuspendedView: any;
  error: any;
  faunas: any[];
  getStoreSlug: (...args: any[]) => any;
  isStoreSuspended: any;
  isSuspendedAccount: any;
  platformSettings: any;
  selectedFauna: any;
  setAdminTab: FlexibleSetter;
  setDesktopSuspendedView: FlexibleSetter;
  setPortalTab: FlexibleSetter;
  setSelectedFauna: FlexibleSetter;
  setSettings: FlexibleSetter;
  setSseAuthEpoch: FlexibleSetter;
  setStoreSlug: FlexibleSetter;
  setToken: FlexibleSetter;
  setUserStores: FlexibleSetter;
  setBannedStores?: FlexibleSetter;
  setCanCreateStore?: FlexibleSetter;
  setView: FlexibleSetter;
  settings: any;
  showToast: (...args: any[]) => any;
  sseAuthInitRef: React.MutableRefObject<any>;
  storeSlug: any;
  token: any;
  userStores: any[];
  view: any;
}, fwdRef: React.MutableRefObject<any>) {
  const { activePublicTab, adminTab, desktopSuspendedView, error, faunas, getStoreSlug, isStoreSuspended, isSuspendedAccount, platformSettings, selectedFauna, setAdminTab, setBannedStores, setCanCreateStore, setPortalTab, setSelectedFauna, setSettings, setStoreSlug, setToken, setUserStores, setView, settings, showToast, storeSlug, token, userStores, view } = ctx;
  const handleUnauthorized = (...args: any[]) => fwdRef.current.handleUnauthorized(...args);
  const loadData = (...args: any[]) => fwdRef.current.loadData(...args);
  const setCreateStoreFieldErrors = (...args: any[]) => fwdRef.current.setCreateStoreFieldErrors(...args);
  const setSettingsForm = (...args: any[]) => fwdRef.current.setSettingsForm(...args);
  const catalogLatestRef = useRef({
    ctx,
    fwdRef,
    fetchMyStores: async () => {},
    fetchAnalytics: async (_period?: '7d' | '30d' | '90d', _forceRefresh?: boolean) => {},
    trackAnalytics: (..._args: any[]) => {},
  });

  const initialFilterState = useMemo(() => {
    if (typeof window === 'undefined') {
      return { search: '', productType: 'all', category: 'all', subtype: 'all', sortBy: 'newest' as CatalogSortOption, page: 1 };
    }
    return parseCatalogFilterFromSearch(window.location.search);
  }, []);

  const [search, setSearch] = useState<string>(initialFilterState.search);
  const [classFilter, setClassFilter] = useState<string>(initialFilterState.category);
  const [habitatFilter, setHabitatFilter] = useState<string>(initialFilterState.subtype);
  const [productTypeFilter, setProductTypeFilter] = useState<string>(initialFilterState.productType);
  const [sortBy, setSortBy] = useState<CatalogSortOption>(initialFilterState.sortBy);
  const [requestedPage, setRequestedPage] = useState<number>(initialFilterState.page);
  const catalogAbortRef = useRef<AbortController | null>(null);
  const catalogReqSeqRef = useRef<number>(0);
  const adminAbortRef = useRef<AbortController | null>(null);
  const adminReqSeqRef = useRef<number>(0);
  const hasMountedFilterSyncRef = useRef<boolean>(false);
  const isPopstateFilterSyncRef = useRef<boolean>(false);
  const lastCommittedSearchRef = useRef<string>(initialFilterState.search);
  const initialPageConsumedRef = useRef<boolean>(false);
  const [showStickyQuickSearch, setShowStickyQuickSearch] = useState<boolean>(false);
  const desktopToolbarRef = useRef<HTMLElement | null>(null);
  const desktopStickySearchInputRef = useRef<HTMLInputElement | null>(null);
  const desktopInlineSearchInputRef = useRef<HTMLInputElement | null>(null);
  const wasDesktopStickyFocusedRef = useRef<boolean>(false);
  const desktopQuickScrollStateRef = useRef(INITIAL_SMART_SCROLL_REVEAL_STATE);
  const canShowStickyQuickSearch = !error && view === 'catalog' && activePublicTab === 'catalog' && !selectedFauna;
  const [prevCanShowStickyQuickSearch, setPrevCanShowStickyQuickSearch] = useState(canShowStickyQuickSearch);
  if (prevCanShowStickyQuickSearch !== canShowStickyQuickSearch) {
    setPrevCanShowStickyQuickSearch(canShowStickyQuickSearch);
    if (!canShowStickyQuickSearch) {
      setShowStickyQuickSearch(false);
    }
  }
  const syncDesktopStickyVisibility = useCallback(() => {
    if (!canShowStickyQuickSearch) {
      desktopQuickScrollStateRef.current = { ...INITIAL_SMART_SCROLL_REVEAL_STATE };
      setShowStickyQuickSearch(false);
      return;
    }
    const currentScrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const previewOffset = (document.querySelector('.desktop-preview-bar') as HTMLElement | null)?.getBoundingClientRect().height || 0;
    const hasScrolledPastToolbar = desktopToolbarRef.current
      ? desktopToolbarRef.current.getBoundingClientRect().bottom <= (previewOffset + 4)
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
      if (!handoffSearchInputFocus(desktopStickySearchInputRef.current, desktopInlineSearchInputRef.current)) {
        desktopStickySearchInputRef.current?.blur();
      }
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
    if (!showStickyQuickSearch && wasDesktopStickyFocusedRef.current) {
      wasDesktopStickyFocusedRef.current = false;
      handoffSearchInputFocus(desktopStickySearchInputRef.current, desktopInlineSearchInputRef.current);
    }
  }, [showStickyQuickSearch]);
  const getSubtypeLabel = (prodType: string) => {
      switch (prodType) {
        case 'food': return 'Semua Menu / Saji';
        case 'fauna': return 'Semua Asal / Habitat';
        case 'service': return 'Semua Model Layanan';
        case 'digital': return 'Semua Format / Lisensi';
        case 'property': return 'Semua Tipe Properti';
        default: return 'Semua Tipe / Variasi';
      }
    };
  const [catalogMetrics, setCatalogMetrics] = useState<CatalogMetricsData | null>(null);
  const [, setCatalogMetricsLoading] = useState<boolean>(false);
  const [detailRecommendations, setDetailRecommendations] = useState<Fauna[] | null>(null);
  const [adminItemsRefreshKey, setAdminItemsRefreshKey] = useState<number>(0);
  const activeDetailRequestIdRef = useRef<number | null>(null);
  const activeEditHydrateIdRef = useRef<number | null>(null);
  const [serverCatalogItems, setServerCatalogItems] = useState<Fauna[]>([]);
  const [serverPagination, setServerPagination] = useState<{
      currentPage: number;
      totalPages: number;
      totalItems: number;
      hasNext: boolean;
    }>({
      currentPage: 1,
      totalPages: 1,
      totalItems: 0,
      hasNext: false
    });
  const [isCatalogLoading, setIsCatalogLoading] = useState<boolean>(false);
  const [isFetchingMore, setIsFetchingMore] = useState<boolean>(false);
  const [debouncedSearch, setDebouncedSearch] = useState<string>(search);
  const [serverAdminItems, setServerAdminItems] = useState<Fauna[] | null>(null);
  const [serverAdminTotal, setServerAdminTotal] = useState<number | null>(null);
  const [serverAdminTotalPages, setServerAdminTotalPages] = useState<number | null>(null);
  useLayoutEffect(() => {
    const frame = window.requestAnimationFrame(syncDesktopStickyVisibility);
    return () => window.cancelAnimationFrame(frame);
  }, [syncDesktopStickyVisibility, serverCatalogItems.length, isCatalogLoading]);
  const availableProductTypes = useMemo(() => {
      if (catalogMetrics?.by_type && Object.keys(catalogMetrics.by_type).length > 0) {
        return Object.entries(catalogMetrics.by_type)
          .filter(([, count]) => Number(count) > 0)
          .map(([k]) => k as ItemCategoryType);
      }
      const types = serverCatalogItems.map(f => (f.product_type || 'physical') as ItemCategoryType).filter(Boolean);
      return Array.from(new Set(types));
    }, [catalogMetrics, serverCatalogItems]);
  const isHybridStore = availableProductTypes.length > 1;
  const availableCategories = useMemo(() => {
      if (productTypeFilter === 'all') {
        if (catalogMetrics?.by_category && Object.keys(catalogMetrics.by_category).length > 0) {
          return Object.keys(catalogMetrics.by_category).filter(k => k && k !== 'Lainnya');
        }
      } else if (catalogMetrics?.categories_by_type) {
        return Object.keys(catalogMetrics.categories_by_type[productTypeFilter] || {}).filter(Boolean);
      }
      const scoped = productTypeFilter === 'all'
        ? serverCatalogItems
        : serverCatalogItems.filter(f => (f.product_type || 'physical') === productTypeFilter);
      return Array.from(new Set(scoped.map(f => f.class).filter(Boolean)));
    }, [catalogMetrics, serverCatalogItems, productTypeFilter]);
  const availableSubTypes = useMemo(() => {
      if (productTypeFilter === 'all') {
        if (catalogMetrics?.by_subtype && Object.keys(catalogMetrics.by_subtype).length > 0) {
          return Object.keys(catalogMetrics.by_subtype).filter(Boolean);
        }
      } else if (catalogMetrics?.subtypes_by_type) {
        return Object.keys(catalogMetrics.subtypes_by_type[productTypeFilter] || {}).filter(Boolean);
      }
      const scoped = productTypeFilter === 'all'
        ? serverCatalogItems
        : serverCatalogItems.filter(f => (f.product_type || 'physical') === productTypeFilter);
      return Array.from(new Set(scoped.map(f => f.habitat).filter(Boolean)));
    }, [catalogMetrics, serverCatalogItems, productTypeFilter]);
  useEffect(() => {
      if (search === debouncedSearch) return;
      const handler = setTimeout(() => {
        if (view === 'catalog') setIsCatalogLoading(true);
        setDebouncedSearch(search);
      }, 180);
      return () => clearTimeout(handler);
    }, [search, debouncedSearch, view]);
  const fetchServerCatalog = useCallback(async (page: number, append: boolean = false) => {
      const slug = storeSlug || catalogLatestRef.current.ctx.getStoreSlug();
      if (!slug || isReservedStoreSlug(slug) || view !== 'catalog') return;

      const reqSeq = ++catalogReqSeqRef.current;
      if (!append) {
        catalogAbortRef.current?.abort();
        catalogAbortRef.current = new AbortController();
      }
      const activeSignal = !append ? catalogAbortRef.current?.signal : undefined;

      if (append) {
        setIsFetchingMore(true);
      } else {
        setIsCatalogLoading(true);
      }

      try {
        const params = new URLSearchParams();
        const inPreviewRoute = typeof window !== 'undefined' && isPreviewPathname(window.location.pathname);
        params.set('scope', inPreviewRoute ? 'preview' : 'public');
        params.set('page', String(page));
        params.set('limit', '16');
        if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
        if (productTypeFilter !== 'all') params.set('type', productTypeFilter);
        if (classFilter !== 'all') params.set('class', classFilter);
        if (habitatFilter !== 'all') params.set('habitat', habitatFilter);
        if (sortBy) params.set('sort', sortBy);

        const applyCatalogJson = (json: any) => {
          if (reqSeq !== catalogReqSeqRef.current) return;
          if (json && json.success && Array.isArray(json.data)) {
            if (append) {
              setServerCatalogItems(prev => {
                const existingIds = new Set(prev.map(item => item.id));
                const newItems = json.data.filter((item: Fauna) => !existingIds.has(item.id));
                return [...prev, ...newItems];
              });
            } else {
              setServerCatalogItems(json.data);
            }

            if (json.pagination) {
              setServerPagination({
                currentPage: json.pagination.current_page || page,
                totalPages: json.pagination.total_pages || 1,
                totalItems: json.pagination.total_items ?? json.data.length,
                hasNext: Boolean(json.pagination.has_next)
              });
            }
          }
        };

        const { data: json } = await publicQueryFetch<any>(
          `${API_BASE}/u/${encodeURIComponent(slug)}/products?${params.toString()}`,
          {
            storeSlug: slug,
            freshMs: 30_000,
            staleMs: 180_000,
            signal: activeSignal,
            onRevalidated: !append ? applyCatalogJson : undefined,
          },
        );
        applyCatalogJson(json);

        if (!append && page !== requestedPage) {
          setRequestedPage(page);
        }

        if (json && json.success && Array.isArray(json.data)) {
          // Anonymous Search Telemetry & Demand Gap Ingestion (Zero PII & Honeypot Trap)
          const totalFound = json.pagination?.total_items ?? json.data.length;
          if (debouncedSearch.trim().length >= 2 && !append) {
            try {
              const sid = getAnonymousSessionId();
              fetch('/api/telemetry/search', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  keyword: debouncedSearch.trim(),
                  store_slug: slug,
                  product_type: productTypeFilter,
                  category_slug: classFilter !== 'all' ? classFilter : '',
                  result_count: totalFound,
                  is_zero_result: totalFound === 0,
                  session_id: sid,
                  _hp_check: ''
                }),
                keepalive: true
              }).catch(() => {});
            } catch {}
          }
        }
      } catch (err) {
        if (isPublicQueryAbortError(err)) return;
        console.warn('Failed to fetch server catalog:', err);
      } finally {
        if (reqSeq === catalogReqSeqRef.current) {
          setIsCatalogLoading(false);
          setIsFetchingMore(false);
        }
      }
    }, [storeSlug, view, debouncedSearch, productTypeFilter, classFilter, habitatFilter, sortBy, requestedPage]);
  useEffect(() => {
      if (view !== 'catalog' || activePublicTab !== 'catalog') return;
      const targetPage = !initialPageConsumedRef.current ? initialFilterState.page : 1;
      initialPageConsumedRef.current = true;
      let cancelled = false;
      void Promise.resolve().then(() => {
        if (!cancelled) void fetchServerCatalog(targetPage, false);
      });
      return () => {
        cancelled = true;
      };
    }, [fetchServerCatalog, view, activePublicTab, initialFilterState.page]);

  useEffect(() => {
      const slug = storeSlug || catalogLatestRef.current.ctx.getStoreSlug();
      if (!slug || isReservedStoreSlug(slug) || view !== 'catalog' || activePublicTab !== 'catalog' || selectedFauna) return;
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
      const inPreviewRoute = typeof window !== 'undefined' && isPreviewPathname(window.location.pathname);
      syncCatalogFilterToBrowserUrl(
        slug,
        {
          search: debouncedSearch,
          productType: productTypeFilter,
          category: classFilter,
          subtype: habitatFilter,
          sortBy,
          page: requestedPage,
        },
        searchOnlyChanged ? 'replace' : 'push',
        { isPreview: inPreviewRoute },
      );
    }, [storeSlug, view, activePublicTab, selectedFauna, debouncedSearch, productTypeFilter, classFilter, habitatFilter, sortBy, requestedPage]);

  useEffect(() => {
      if (typeof window === 'undefined') return;
      const onPopState = () => {
        if (view !== 'catalog') return;
        const parsed = parseCatalogFilterFromSearch(window.location.search);
        isPopstateFilterSyncRef.current = true;
        setSearch(parsed.search);
        setDebouncedSearch(parsed.search);
        setProductTypeFilter(parsed.productType);
        setClassFilter(parsed.category);
        setHabitatFilter(parsed.subtype);
        setSortBy(parsed.sortBy);
        setRequestedPage(parsed.page);
      };
      window.addEventListener('popstate', onPopState);
      return () => window.removeEventListener('popstate', onPopState);
    }, [view]);
  const filteredFaunas = useMemo(() => {
      if (view === 'catalog') {
        return serverCatalogItems;
      }
  
      let result = faunas.filter(item => {
        const itemType = item.product_type || 'physical';
        const matchesProductType = productTypeFilter === 'all' || itemType === productTypeFilter;
        const matchesSearch = !search.trim() || 
          item.name.toLowerCase().includes(search.toLowerCase()) ||
          (item.scientific_name && item.scientific_name.toLowerCase().includes(search.toLowerCase())) ||
          (item.description && item.description.toLowerCase().includes(search.toLowerCase()));
        
        const matchesClass = classFilter === 'all' || item.class === classFilter;
        const matchesHabitat = habitatFilter === 'all' || item.habitat === habitatFilter;
  
        return matchesProductType && matchesSearch && matchesClass && matchesHabitat;
      });
  
      if (sortBy === 'price_asc') {
        result.sort((a, b) => a.price - b.price);
      } else if (sortBy === 'price_desc') {
        result.sort((a, b) => b.price - a.price);
      } else if (sortBy === 'name_asc') {
        result.sort((a, b) => a.name.localeCompare(b.name));
      } else if (sortBy === 'oldest') {
        result.sort((a, b) => a.id - b.id);
      } else {
        // 'newest' default pins Featured items first, then latest created ID
        result.sort((a, b) => {
          const fa = isProductFeatured(a) ? 1 : 0;
          const fb = isProductFeatured(b) ? 1 : 0;
          if (fa !== fb) return fb - fa;
          return b.id - a.id;
        });
      }
  
      return result;
    }, [view, serverCatalogItems, faunas, search, classFilter, habitatFilter, productTypeFilter, sortBy]);
  const [showCrudModal, setShowCrudModal] = useState<boolean>(() => {
      if (typeof window === 'undefined') return false;
      const p = window.location.pathname.toLowerCase();
      const q = new URLSearchParams(window.location.search);
      const hasCreate = p.includes('/admin/items/create') || p.includes('/admin/items/new') || q.get('action') === 'create' || q.get('action') === 'new';
      const hasEdit = p.includes('/admin/items/edit') || Boolean(q.get('edit')) || (q.get('action') === 'edit' && Boolean(q.get('id')));
      return hasCreate || hasEdit;
    })
  const [isDetailActive, setIsDetailActive] = useState<boolean>(() => {
      if (typeof window === 'undefined') return false;
      const initialItem = new URLSearchParams(window.location.search).get('item');
      return Boolean(initialItem);
    })
  const activeDetailItemIdRef = useRef<string | null>(
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('item') : null
    )
  const desktopAdItemCount = useMemo(() => {
      if (view !== 'catalog' || !storeSlug) return 0;
      if (isDetailActive && selectedFauna) return Math.max(filteredFaunas.length, 1);
      if (activePublicTab !== 'catalog') return 0;
      return filteredFaunas.length;
    }, [view, storeSlug, isDetailActive, selectedFauna, activePublicTab, filteredFaunas.length]);
  useEffect(() => {
      const isAdminOrSystemView = view === 'admin';
      syncGoogleAdSenseHead(platformSettings, {
        storePlan: settings?.plan,
        isAdminView: isAdminOrSystemView,
        isPublicCatalog: view === 'catalog' && Boolean(storeSlug) && (activePublicTab === 'catalog' || isDetailActive),
        pathname: typeof window !== 'undefined' ? window.location.pathname : '',
        itemCount: desktopAdItemCount,
        isSuspended: isStoreSuspended,
        dormancyStatus: settings?.dormancy_status,
        isBlacklisted: Boolean(settings?.is_blacklisted),
      });
    }, [platformSettings, settings?.plan, settings?.dormancy_status, settings?.is_blacklisted, view, storeSlug, activePublicTab, isDetailActive, desktopAdItemCount, isStoreSuspended]);
  const isDetailActiveRef = useRef<boolean>(false)
  useEffect(() => {
      isDetailActiveRef.current = isDetailActive;
      if (isDetailActive) {
        if ('scrollRestoration' in window.history) {
          window.history.scrollRestoration = 'manual';
        }
      }
    }, [isDetailActive]);
  const handleCloseDetail = useCallback(() => {
      setShowCrudModal(false);
      catalogLatestRef.current.fwdRef.current.setShowDiscardConfirmModal(false);
      const wasDetail = isDetailActiveRef.current || !!activeDetailItemIdRef.current || isDetailActive;
      setIsDetailActive(false);
      catalogLatestRef.current.ctx.setSelectedFauna(null);
      activeDetailItemIdRef.current = null;
      isDetailActiveRef.current = false;
  
      const slug = storeSlug || catalogLatestRef.current.ctx.getStoreSlug() || '';
      if (slug) {
        const cleanUrl = view === 'admin' ? `/${slug}/admin/items` : `/${slug}`;
        window.history.replaceState({}, '', cleanUrl);
      }
  
      if (wasDetail) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        if (document.documentElement) document.documentElement.scrollTop = 0;
        if (document.body) document.body.scrollTop = 0;
        requestAnimationFrame(() => {
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
          if (document.documentElement) document.documentElement.scrollTop = 0;
          if (document.body) document.body.scrollTop = 0;
        });
        setTimeout(() => {
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
          if (document.documentElement) document.documentElement.scrollTop = 0;
          if (document.body) document.body.scrollTop = 0;
        }, 50);
        setTimeout(() => {
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
          if (document.documentElement) document.documentElement.scrollTop = 0;
          if (document.body) document.body.scrollTop = 0;
        }, 150);
      }
    }, [isDetailActive, view, storeSlug])
  const [showPurchaseOptions, setShowPurchaseOptions] = useState<boolean>(false)
  const [showRekberExplainerModal, setShowRekberExplainerModal] = useState<boolean>(false)
  const [, setPurchaseQty] = useState<number>(1)
  const [showMarketplacesSubMenu, setShowMarketplacesSubMenu] = useState<boolean>(false)
  const [, setDisplayLimit] = useState<number>(8)
  const [actionMenuData, setActionMenuData] = useState<{ type: 'store' | 'item' | 'admin_menu'; item?: any } | null>(null)
  const [reportModalData, setReportModalData] = useState<{ type: 'store' | 'item' | 'admin_menu'; item?: any } | null>(null)
  const [reportReason, setReportReason] = useState<string>('fraud_scam')
  const [reportNotes, setReportNotes] = useState<string>('')
  const [reportEmail, setReportEmail] = useState<string>('')
  const [reportFormError, setReportFormError] = useState<string | null>(null)
  const [isSubmittingReport, setIsSubmittingReport] = useState<boolean>(false)
  useModalBackHandler({
      isOpen: Boolean(actionMenuData),
      onClose: () => setActionMenuData(null),
      modalId: 'desktop-action-menu-modal'
    })
  useModalBackHandler({
      isOpen: Boolean(reportModalData),
      onClose: () => {
        setReportModalData(null);
        setReportFormError(null);
      },
      modalId: 'desktop-report-modal'
    })
  const [adminSearch, setAdminSearch] = useState<string>('')
  const [adminProductTypeFilter, setAdminProductTypeFilter] = useState<'all' | 'physical' | 'food' | 'service' | 'digital' | 'fauna' | 'property' | 'plant'>('all')
  const [adminClassFilter, setAdminClassFilter] = useState<string>('all')
  const [adminActiveFilter, setAdminActiveFilter] = useState<'all' | 'active' | 'archived'>('all')
  const [adminSortBy, setAdminSortBy] = useState<'newest' | 'oldest' | 'name_asc' | 'price_asc' | 'price_desc'>('newest')
  const [adminPage, setAdminPage] = useState<number>(1)
  const [adminPerPage, setAdminPerPage] = useState<number>(10)
  const [storeQuota, setStoreQuota] = useState<StoreQuotaData | null>(null)
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlanData[]>([])
  const [dynamicFaqs, setDynamicFaqs] = useState<PlatformFaqItem[]>([])
  const desktopIdentity = resolvePlatformIdentity(platformSettings);
  const [showSubscriptionModal, setShowSubscriptionModal] = useState<boolean | 'pro_business'>(false)
  const [gatewayActivationSuccess, setGatewayActivationSuccess] = useState<GatewayActivationSuccessData | null>(null)
  const [gatewayOrderTerminal, setGatewayOrderTerminal] = useState<GatewayOrderTerminalData | null>(null)
  useModalBackHandler({
      isOpen: Boolean(gatewayActivationSuccess),
      onClose: () => setGatewayActivationSuccess(null),
      modalId: 'desktop-gateway-activation-success-modal'
    })
  useModalBackHandler({
      isOpen: Boolean(gatewayOrderTerminal),
      onClose: () => setGatewayOrderTerminal(null),
      modalId: 'desktop-gateway-order-terminal-modal'
    })
  const [initialSubscriptionOrders, setInitialSubscriptionOrders] = useState<any[] | null>(null);
  const [initialProofOrder, setInitialProofOrder] = useState<any | null>(null);
  const [initialProofUrl, setInitialProofUrl] = useState<string | null>(null);
  const [showDetailActionDropdown, setShowDetailActionDropdown] = useState<boolean>(false)
  const detailActionDropdownRef = useRef<HTMLDivElement>(null)
  const [openCardActionMenuId, setOpenCardActionMenuId] = useState<number | null>(null)
  const storeWAContacts = useMemo(() => parseWAContacts(settings.whatsapp_number), [settings.whatsapp_number])
  const storefrontWA = useMemo(() => getStorefrontDefaultWA(storeWAContacts, settings.whatsapp_number), [storeWAContacts, settings.whatsapp_number])
  const desktopCatalogMetricsInFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const desktopCatalogMetricsLastFetchRef = useRef<{ key: string; ts: number } | null>(null);
  const fetchCatalogMetrics = useCallback(async (slugOverride?: string, forceRefresh: boolean = false) => {
      if (isSuspendedAccount || settings.dormancy_status === 'suspended' || settings.is_suspended) {
        setCatalogMetricsLoading(false);
        return;
      }
      const slug = slugOverride || storeSlug || catalogLatestRef.current.ctx.getStoreSlug();
      if (!slug || isReservedStoreSlug(slug)) return;
      const curToken = getClientSessionMarker();
      const lowerPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
      const isMerchantAdmin = Boolean(curToken && (view === 'admin' || lowerPath.includes('/admin')));
      const isPreviewRoute = isPreviewPathname(lowerPath);
      const metricsScopeQuery = isMerchantAdmin ? '?view=merchant' : isPreviewRoute ? '?scope=preview' : '?scope=public';
      const reqKey = `${slug.toLowerCase()}:${isMerchantAdmin ? 'm' : isPreviewRoute ? 'pv' : 'p'}`;
      if (!forceRefresh) {
        if (desktopCatalogMetricsInFlightRef.current?.key === reqKey) {
          return desktopCatalogMetricsInFlightRef.current.promise;
        }
        const last = desktopCatalogMetricsLastFetchRef.current;
        if (last && last.key === reqKey && Date.now() - last.ts < 2500) {
          return;
        }
      }
      setCatalogMetricsLoading(true);
      const runFetch = (async () => {
        try {
          const res = await fetch(`${API_BASE}/u/${slug}/catalog-metrics${metricsScopeQuery}`, {
            headers: {
              'Accept': 'application/json',
              'X-Store-Slug': slug
            }
          });
          if (res.ok) {
            const json = await res.json();
            if (json.success && json.data) {
              setCatalogMetrics(json.data);
              desktopCatalogMetricsLastFetchRef.current = { key: reqKey, ts: Date.now() };
            }
          }
        } catch (err) {
          console.warn('Failed to fetch catalog metrics from Redis:', err);
        } finally {
          if (desktopCatalogMetricsInFlightRef.current?.key === reqKey) {
            desktopCatalogMetricsInFlightRef.current = null;
          }
          setCatalogMetricsLoading(false);
        }
      })();
      desktopCatalogMetricsInFlightRef.current = { key: reqKey, promise: runFetch };
      return runFetch;
    }, [storeSlug, view, isSuspendedAccount, settings.dormancy_status, settings.is_suspended]);
  const adminFacets = useMemo(
      () => deriveCatalogFacets(catalogMetrics as any, serverAdminItems ?? [], adminProductTypeFilter),
      [catalogMetrics, serverAdminItems, adminProductTypeFilter]
    );
  const availableAdminCategories = adminFacets.availableCategories;
  const adminCategoryCounts = adminFacets.categoryCounts;
  const publicFacets = useMemo(
      () => deriveCatalogFacets(catalogMetrics as any, serverCatalogItems, productTypeFilter),
      [catalogMetrics, serverCatalogItems, productTypeFilter]
    );
  const totalCatalogItemsCount = publicFacets.totalItemsCount;
  const categoryCounts = publicFacets.categoryCounts;
  const productTypeCounts = publicFacets.productTypeCounts;
  const subTypeCounts = publicFacets.subTypeCounts;
  const displayedAdminItems = useMemo(() => {
      return serverAdminItems ?? [];
    }, [serverAdminItems]);
  const displayedTotalItems = serverAdminTotal !== null ? serverAdminTotal : (catalogMetrics?.total_items ?? displayedAdminItems.length);
  const displayedTotalPages = serverAdminTotalPages !== null ? serverAdminTotalPages : 1;
  const isPopStateRef = useRef<boolean>(false)
  const isInitialLoadRef = useRef<boolean>(true)
  const isUserNavRef = useRef<boolean>(false)
  const markUserNavigation = useCallback(() => {
      isPopStateRef.current = false;
      isInitialLoadRef.current = false;
      isUserNavRef.current = true;
    }, [])
  useEffect(() => {
      const handleUserPointer = (e: MouseEvent | TouchEvent) => {
        const target = e.target as HTMLElement | null;
        if (!target) return;
        if (target.closest('button, a, .nav-item, .fauna-card, [role="button"], [data-nav]')) {
          if (!target.closest('[data-back], .back-btn, .btn-back, .btn-back-circle, [aria-label*="kembali" i], [aria-label*="back" i], [aria-label*="batal" i], [title*="kembali" i], [title*="batal" i]')) {
            markUserNavigation();
          }
        }
      };
      window.addEventListener('pointerdown', handleUserPointer, { capture: true, passive: true });
      return () => {
        window.removeEventListener('pointerdown', handleUserPointer, { capture: true });
      };
    }, [markUserNavigation]);
  useEffect(() => {
      try {
        if (typeof window !== 'undefined') {
          const urlParams = new URLSearchParams(window.location.search);
          if (urlParams.get('view') === 'desktop' || (!urlParams.get('view') && window.innerWidth >= 1024)) {
            document.cookie = 'catavor_device=desktop; path=/; max-age=2592000; SameSite=Lax';
          }
        }
      } catch {}
    }, []);
  const adminQuerySlug = storeSlug || getStoreSlug();
  const canLoadAdminItems = view === 'admin' && adminTab === 'items'
    && Boolean(adminQuerySlug) && !isReservedStoreSlug(adminQuerySlug);
  const adminRequest = useMemo(() => ({
    view, adminTab, storeSlug, adminPage, adminPerPage, adminSortBy, adminSearch, adminProductTypeFilter, adminClassFilter, adminActiveFilter, token, adminItemsRefreshKey,
    slug: adminQuerySlug, enabled: canLoadAdminItems,
  }), [view, adminTab, storeSlug, adminPage, adminPerPage, adminSortBy, adminSearch, adminProductTypeFilter, adminClassFilter, adminActiveFilter, token, adminItemsRefreshKey, adminQuerySlug, canLoadAdminItems]);
  const [settledAdminRequest, setSettledAdminRequest] = useState<typeof adminRequest | null>(null);
  const isServerFiltering = canLoadAdminItems && settledAdminRequest !== adminRequest;

  useEffect(() => {
    if (!adminRequest.enabled) return;
    const slug = adminRequest.slug;
    let cancelled = false;
    const reqSeq = ++adminReqSeqRef.current;

    const timer = setTimeout(async () => {
      adminAbortRef.current?.abort();
      const controller = new AbortController();
      adminAbortRef.current = controller;
      try {
        const queryParams = new URLSearchParams({
          view: 'merchant',
          page: String(adminPage),
          limit: String(adminPerPage),
          sort: adminSortBy,
        });
        if (adminSearch.trim()) queryParams.set('search', adminSearch.trim());
        if (adminProductTypeFilter !== 'all') queryParams.set('product_type', adminProductTypeFilter);
        if (adminClassFilter !== 'all') queryParams.set('class', adminClassFilter);
        if (adminActiveFilter !== 'all') queryParams.set('status', adminActiveFilter);

        const res = await fetch(`${API_BASE}/u/${slug}/products?${queryParams.toString()}`, {
          credentials: 'include',
          headers: { 'Accept': 'application/json' },
          signal: controller.signal,
        });
        const data = await res.json();
        if (cancelled || reqSeq !== adminReqSeqRef.current) return;
        if (data && data.success && Array.isArray(data.data)) {
          setServerAdminItems(data.data);
          if (data.pagination) {
            setServerAdminTotal(data.pagination.total_items ?? data.data.length);
            setServerAdminTotalPages(data.pagination.total_pages ?? Math.max(1, Math.ceil((data.pagination.total_items ?? data.data.length) / adminPerPage)));
          }
        }
      } catch (err: any) {
        if (err?.name === 'AbortError' || cancelled) return;
        console.warn('Failed to fetch server-side admin items:', err);
      } finally {
        if (!cancelled && reqSeq === adminReqSeqRef.current) {
          setSettledAdminRequest(adminRequest);
        }
      }
    }, 180);

    void Promise.resolve().then(() => {
      if (!cancelled) void fetchCatalogMetrics(slug);
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      adminAbortRef.current?.abort();
    };
  }, [adminRequest, view, adminTab, storeSlug, adminPage, adminPerPage, adminSortBy, adminSearch, adminProductTypeFilter, adminClassFilter, adminActiveFilter, token, adminItemsRefreshKey, fetchCatalogMetrics]);

  const [adminUser, setAdminUser] = useState<{id?: number, name: string, email: string, payment_status?: string, store_slug?: string, store_title?: string, store_theme?: string, store_plan?: string, platform_role?: string, is_superadmin?: boolean, is_admin?: boolean, permissions?: string[], has_custom_password?: boolean, is_password_changed?: boolean} | null>(
      () => readSafeLocalJson('catavor_user', null)
    )
  const adminUserRef = useRef(adminUser);
  useLayoutEffect(() => {
    adminUserRef.current = adminUser;
  });
  const adminUserId = adminUser?.id;
  useEffect(() => {
      void token;
      void adminUserId;
      const { sseAuthInitRef: latestSseAuthInitRef, setSseAuthEpoch: latestSetSseAuthEpoch } = catalogLatestRef.current.ctx;
      if (!latestSseAuthInitRef.current) {
        latestSseAuthInitRef.current = true;
        return;
      }
      latestSetSseAuthEpoch(v => v + 1);
    }, [token, adminUserId]);
  const [isPasswordChanged, setIsPasswordChanged] = useState<boolean>(() => {
      if (typeof window === 'undefined') return true;
      try {
        const savedUser = localStorage.getItem('catavor_user');
        if (savedUser) {
          const u = JSON.parse(savedUser);
          if (u.email === 'admin@catavor.local' && u.is_password_changed === false) {
            return false;
          }
        }
      } catch {}
      const saved = localStorage.getItem('catavor_password_changed');
      if (saved !== null) return saved === 'true';
      return true;
    });
  const [showStoreDropdown, setShowStoreDropdown] = useState<boolean>(false);
  const [isFirstTimeLogin, setIsFirstTimeLogin] = useState<boolean>(() => {
      if (typeof window === 'undefined') return false;
      const hasActiveSlug = Boolean(localStorage.getItem('catavor_active_slug') || sessionStorage.getItem('catavor_active_slug_selected'));
      if (hasActiveSlug) return false;
      return isCatalogChooserRoute(window.location.pathname);
    });
  const [showStoreSwitcherModal, setShowStoreSwitcherModal] = useState<boolean>(() => {
      if (typeof window === 'undefined') return false;
      const curToken = getClientSessionMarker();
      if (!curToken || isTokenExpired(curToken)) return false;
      if (!isCatalogChooserRoute(window.location.pathname)) return false;
      try {
        const rawStores = localStorage.getItem('catavor_stores');
        let parsed = rawStores ? JSON.parse(rawStores) : [];
        if (!Array.isArray(parsed) || parsed.length === 0) {
          const rawUser = localStorage.getItem('catavor_user');
          if (rawUser) {
            const u = JSON.parse(rawUser);
            if (Array.isArray(u?.stores)) parsed = u.stores;
          }
        }
        if (!hasPendingCatalogChooserNotice() && Array.isArray(parsed) && parsed.length === 1 && parsed[0]?.slug) {
          return false;
        }
      } catch {}
      return true;
    });
  const [storeChooserComplianceAlert, setStoreChooserComplianceAlert] = useState<CatalogChooserNotice | null>(() => readCatalogChooserNotice());
  const [switchingStoreSlug, setSwitchingStoreSlug] = useState<string | null>(null);
  const [showCreateStoreModal, setShowCreateStoreModal] = useState<boolean>(false);
  const [createStoreForm, setCreateStoreForm] = useState({
      store_name: '',
      store_slug: '',
      store_slogan: '',
      whatsapp_number: '',
      store_theme: 'navy'
    });
  const [createStoreLoading, setCreateStoreLoading] = useState<boolean>(false);
  const [createStoreError, setCreateStoreError] = useState<string | null>(null);
  const [createStoreSlugChecking, setCreateStoreSlugChecking] = useState<boolean>(false);
  const [createStoreSlugStatus, setCreateStoreSlugStatus] = useState<{ available: boolean; message: string } | null>(null);
  const createStoreSlugTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const createStoreSlugReqIdRef = useRef<number>(0);
  useEffect(() => {
    return () => {
      if (createStoreSlugTimerRef.current) {
        clearTimeout(createStoreSlugTimerRef.current);
        createStoreSlugTimerRef.current = null;
      }
    };
  }, []);
  const [prevShowCreateStoreModal, setPrevShowCreateStoreModal] = useState(showCreateStoreModal);
  if (prevShowCreateStoreModal !== showCreateStoreModal) {
    setPrevShowCreateStoreModal(showCreateStoreModal);
    if (showCreateStoreModal) {
      setCreateStoreError(null);
    }
  }
  useEffect(() => {
    if (showCreateStoreModal) {
      catalogLatestRef.current.fwdRef.current?.setCreateStoreFieldErrors?.({});
    }
  }, [showCreateStoreModal]);
  const isStoreOwner = verifyStoreOwnershipForSlug({
    slug: storeSlug,
    token,
    adminUser,
    userStores,
    settingsStoreId: settings?.id,
  });
  const fetchMyStores = async () => {
      const { runFetchMyStores } = await import('../actions/desktopDeferredActions');
      return runFetchMyStores({ getStoreSlug, loadData, setAdminTab, setBannedStores, setCanCreateStore, setIsFirstTimeLogin, setSettings, setShowStoreSwitcherModal, setStoreSlug, setUserStores, setView, storeSlug, token });
    };
  useEffect(() => {
      const handleRouteSync = () => {
        const path = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
        if (isCatalogChooserRoute(path)) {
          const curToken = token || getClientSessionMarker();
          if (!curToken || isTokenExpired(curToken)) {
            setShowStoreSwitcherModal(false);
            setStoreChooserComplianceAlert(null);
            return;
          }
          const pendingNotice = readCatalogChooserNotice();
          if (pendingNotice) {
            setStoreChooserComplianceAlert(pendingNotice);
          }

          setShowStoreSwitcherModal(true);
          const hasActiveSlug = Boolean(localStorage.getItem('catavor_active_slug') || sessionStorage.getItem('catavor_active_slug_selected'));
          setIsFirstTimeLogin(!hasActiveSlug || Boolean(pendingNotice));
          catalogLatestRef.current.fetchMyStores();
        } else {
          setShowStoreSwitcherModal(false);
          setStoreChooserComplianceAlert(null);
        }
      };
      const onPopStateRouteSync = (event: PopStateEvent) => {
        if (shouldDeferCatalogPopstateToModal(event.state, hasActiveModalOverlay())) {
          return;
        }
        handleRouteSync();
      };
      handleRouteSync();
      window.addEventListener('popstate', onPopStateRouteSync);
      return () => window.removeEventListener('popstate', onPopStateRouteSync);
    }, [token, adminUser]);
  useEffect(() => {
      if (!isSuspendedAccount || view !== 'admin') return;
  
      const enforceSuspendedRoute = () => {
        if (typeof window === 'undefined') return;
        const path = window.location.pathname.toLowerCase();
        if (isCatalogChooserRoute(path)) return;
  
        const slug = (storeSlug || catalogLatestRef.current.ctx.getStoreSlug() || '').toLowerCase();
        const allowedBase = slug ? `/${slug}/admin` : '/admin';
        const allowedAppeal = `${allowedBase}/appeal`;
  
        if (path === allowedAppeal || path.startsWith(`${allowedAppeal}/`)) {
          if (desktopSuspendedView !== 'chat') {
            catalogLatestRef.current.ctx.setDesktopSuspendedView('chat');
          }
        } else {
          if (desktopSuspendedView !== 'hub') {
            catalogLatestRef.current.ctx.setDesktopSuspendedView('hub');
          }
          if (path !== allowedBase && !path.endsWith('/admin')) {
            window.history.replaceState({}, '', allowedBase);
          }
        }
      };
  
      enforceSuspendedRoute();
      window.addEventListener('popstate', enforceSuspendedRoute);
      return () => window.removeEventListener('popstate', enforceSuspendedRoute);
    }, [isSuspendedAccount, view, storeSlug, desktopSuspendedView]);
  const openStoreChooserModal = () => {
      setIsFirstTimeLogin(false);
      if (!userStores || userStores.length === 0) {
        try {
          const raw = localStorage.getItem('catavor_stores');
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
              setUserStores(parsed);
            }
          }
        } catch {}
      }
      fetchMyStores();
      setShowStoreSwitcherModal(true);
    };
  const handleCloseStoreChooserModal = async () => {
      const { runHandleCloseStoreChooserModal } = await import('../actions/desktopDeferredActions');
      return runHandleCloseStoreChooserModal({ adminUser, loadData, setIsFirstTimeLogin, setPortalTab, setShowStoreSwitcherModal, setStoreChooserComplianceAlert, setStoreSlug, setView, storeChooserComplianceAlert, storeSlug, userStores });
    };
  useModalBackHandler({
      isOpen: showStoreSwitcherModal,
      onClose: handleCloseStoreChooserModal,
      modalId: 'desktop-store-switcher'
    });
  useEffect(() => {
      if (token) {
        void showStoreSwitcherModal;
        catalogLatestRef.current.fetchMyStores();
      }
    }, [token, showStoreSwitcherModal]);
  const [analyticsPeriod, setAnalyticsPeriod] = useState<'7d' | '30d' | '90d'>('7d');
  const [analyticsData, setAnalyticsData] = useState<DetailedAnalyticsData | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState<boolean>(false);
  const analyticsCacheRef = useRef<Map<string, { data: DetailedAnalyticsData; timestamp: number }>>(new Map());
  const fetchAnalytics = async (period: '7d' | '30d' | '90d' = analyticsPeriod, forceRefresh: boolean = false) => {
      const { runFetchAnalytics } = await import('../actions/desktopDeferredActions');
      return runFetchAnalytics(period, forceRefresh, { adminUser, analyticsCacheRef, analyticsPeriod, getStoreSlug, isSuspendedAccount, setAnalyticsData, setAnalyticsLoading, settings, storeSlug, token });
    };
  const getTrafficAttribution = (): { source: string; medium: string; campaign: string } => {
      if (typeof window === 'undefined') return { source: 'direct', medium: 'direct', campaign: '' };
      try {
        const cached = sessionStorage.getItem('catavor_attribution');
        if (cached) {
          return JSON.parse(cached);
        }
  
        const urlParams = new URLSearchParams(window.location.search);
        const utmSource = urlParams.get('utm_source');
        const utmMedium = urlParams.get('utm_medium') || 'referral';
        const utmCampaign = urlParams.get('utm_campaign') || '';
  
        let source = utmSource || '';
        if (!source && document.referrer) {
          try {
            const refHost = new URL(document.referrer).hostname.toLowerCase();
            if (refHost.includes('instagram.com')) source = 'instagram';
            else if (refHost.includes('tiktok.com')) source = 'tiktok';
            else if (refHost.includes('whatsapp.com') || refHost.includes('wa.me')) source = 'whatsapp';
            else if (refHost.includes('facebook.com') || refHost.includes('fb.com')) source = 'facebook';
            else if (refHost.includes('google.com')) source = 'google';
            else if (refHost.includes('shopee') || refHost.includes('tokopedia') || refHost.includes('lazada')) source = 'marketplace';
            else if (!refHost.includes(window.location.hostname)) source = refHost;
          } catch {}
        }
  
        if (!source) source = 'direct';
  
        const attribution = { source, medium: utmMedium, campaign: utmCampaign };
        sessionStorage.setItem('catavor_attribution', JSON.stringify(attribution));
        return attribution;
      } catch {
        return { source: 'direct', medium: 'direct', campaign: '' };
      }
    };
  const trackAnalytics = (
      eventType: 'store_view' | 'product_view' | 'direct_wa_click' | 'marketplace_click' | 'rekber_click' | 'video_view' | 'wa_click' | 'product_wa_click',
      productId?: number,
      productType?: string,
      metadata?: Record<string, any>
    ) => {
      const currentSlug = storeSlug || getStoreSlug();
      if (!currentSlug) return;
      const inPreview = typeof window !== 'undefined' && isPreviewPathname(window.location.pathname);
      if (view === 'admin' || (isStoreOwner && inPreview)) return;
      const sid = getAnonymousSessionId();
      const attr = getTrafficAttribution();
      try {
        const resolvedProductName = metadata?.product_name || (productId && selectedFauna?.id === productId ? selectedFauna?.name : '') || '';
        const payload = {
          store_slug: currentSlug,
          event: eventType,
          product_id: productId || 0,
          product_name: resolvedProductName,
          product_type: productType,
          session_id: sid,
          source: attr.source,
          medium: attr.medium,
          campaign: attr.campaign,
          metadata: {
            ...metadata,
            product_name: resolvedProductName,
            referrer: typeof document !== 'undefined' ? document.referrer || '' : '',
            timezone: typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : '',
            screen_width: typeof window !== 'undefined' ? window.screen?.width : 0,
            utm_source: attr.source,
            utm_medium: attr.medium,
            utm_campaign: attr.campaign
          }
        };
  
        const jsonStr = JSON.stringify(payload);
        if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
          const blob = new Blob([jsonStr], { type: 'application/json' });
          navigator.sendBeacon(`${API_BASE}/analytics/track`, blob);
        } else {
          fetch(`${API_BASE}/analytics/track`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: jsonStr,
            keepalive: true
          }).catch(() => { });
        }
      } catch {
        // Telemetry should be non-blocking
      }
    };
  useLayoutEffect(() => {
    catalogLatestRef.current = {
      ctx,
      fwdRef,
      fetchMyStores,
      fetchAnalytics,
      trackAnalytics,
    };
  });
  useEffect(() => {
      if (isSuspendedAccount) return;
      const currentToken = token || getClientSessionMarker();
      if (view !== 'admin' || !currentToken) return;
      void storeSlug;
      let cancelled = false;
      void Promise.resolve().then(() => {
        if (cancelled) return;
        void catalogLatestRef.current.fetchAnalytics(analyticsPeriod);
        if (adminTab === 'items') {
          void fetchCatalogMetrics();
        }
      });
      return () => {
        cancelled = true;
      };
    }, [view, adminTab, storeSlug, token, analyticsPeriod, fetchCatalogMetrics, isSuspendedAccount]);
  const isPreviewAnalyticsSuppressed = Boolean(
    isStoreOwner && typeof window !== 'undefined' && isPreviewPathname(window.location.pathname)
  );
  useEffect(() => {
      if (view === 'catalog' && storeSlug && !isPreviewAnalyticsSuppressed) {
        catalogLatestRef.current.trackAnalytics('store_view');
      }
    }, [view, storeSlug, isPreviewAnalyticsSuppressed]);
  const selectedFaunaId = selectedFauna?.id;
  useEffect(() => {
      if (selectedFaunaId && !isPreviewAnalyticsSuppressed) {
        catalogLatestRef.current.trackAnalytics('product_view', selectedFaunaId, catalogLatestRef.current.ctx.selectedFauna?.product_type);
      }
    }, [selectedFaunaId, isPreviewAnalyticsSuppressed]);
  const handleSwitchStore = async (targetSlug: string) => {
      const { runHandleSwitchStore } = await import('../actions/desktopDeferredActions');
      return runHandleSwitchStore(targetSlug, {
        adminUser,
        desktopFetchMyQuotaRef: fwdRef.current.desktopFetchMyQuotaRef,
        desktopLastLoadedSlugRef: fwdRef.current.desktopLastLoadedSlugRef,
        handleUnauthorized,
        isFirstTimeLogin,
        loadData,
        setAdminTab,
        setAdminUser,
        setError: fwdRef.current.setError,
        setFaunas: fwdRef.current.setFaunas,
        setIsDetailActive: fwdRef.current.setIsDetailActive,
        setIsFirstTimeLogin,
        setPortalTab,
        setSelectedFauna,
        setServerAdminItems: fwdRef.current.setServerAdminItems,
        setServerCatalogItems: fwdRef.current.setServerCatalogItems,
        setSettings,
        setSettingsForm,
        setPendingStoreLogo: fwdRef.current.setPendingStoreLogo,
        setPendingStoreCover: fwdRef.current.setPendingStoreCover,
        setSettingsFieldErrors: fwdRef.current.setSettingsFieldErrors,
        setSettingsSuccess: fwdRef.current.setSettingsSuccess,
        setShowSlugConfirmModal: fwdRef.current.setShowSlugConfirmModal,
        setStoreQuota: fwdRef.current.setStoreQuota,
        setAnalyticsData,
        setCatalogMetrics: fwdRef.current.setCatalogMetrics,
        setSelectedTicket: fwdRef.current.setSelectedTicket,
        setSelectedNotificationDetail: fwdRef.current.setSelectedNotificationDetail,
        setShowCrudModal: fwdRef.current.setShowCrudModal,
        setEditId: fwdRef.current.setEditId,
        setShowStoreDropdown,
        setShowStoreSwitcherModal,
        setStoreChooserComplianceAlert,
        setStoreSlug,
        setSwitchingStoreSlug,
        setToken,
        setUserStores,
        setView,
        showToast,
        storeSlug,
        token,
      });
    };
  const checkCreateStoreSlug = (slug: string) => {
      const clean = slug.toLowerCase().replace(/[^a-z0-9-]/g, '');
      setCreateStoreForm(prev => ({ ...prev, store_slug: clean }));
      if (createStoreSlugTimerRef.current) {
        clearTimeout(createStoreSlugTimerRef.current);
        createStoreSlugTimerRef.current = null;
      }
      const reqId = ++createStoreSlugReqIdRef.current;
      if (clean.length < 3) {
        setCreateStoreSlugStatus(null);
        setCreateStoreSlugChecking(false);
        return;
      }
      setCreateStoreSlugChecking(true);
      createStoreSlugTimerRef.current = setTimeout(async () => {
        try {
          const res = await fetch(`${API_BASE}/check-slug/${encodeURIComponent(clean)}`);
          const data = await res.json();
          if (reqId !== createStoreSlugReqIdRef.current) return;
          setCreateStoreSlugStatus({
            available: Boolean(data.available),
            message: data.message || (data.available ? 'Username tersedia' : 'Username sudah digunakan')
          });
        } catch {
          if (reqId !== createStoreSlugReqIdRef.current) return;
          setCreateStoreSlugStatus(null);
        } finally {
          if (reqId === createStoreSlugReqIdRef.current) {
            setCreateStoreSlugChecking(false);
          }
        }
      }, 350);
    };
  const handleCreateStoreSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      const { runHandleCreateStoreSubmit } = await import('../actions/desktopDeferredActions');
      return runHandleCreateStoreSubmit(e, {
        createStoreForm,
        createStoreSlugStatus,
        adminUser,
        desktopFetchMyQuotaRef: fwdRef.current.desktopFetchMyQuotaRef,
        desktopLastLoadedSlugRef: fwdRef.current.desktopLastLoadedSlugRef,
        setCreateStoreFieldErrors,
        setCreateStoreError,
        setCreateStoreLoading,
        setToken,
        setAdminUser,
        setUserStores,
        setSettings,
        setSettingsForm,
        setFaunas: fwdRef.current.setFaunas,
        setServerAdminItems: fwdRef.current.setServerAdminItems,
        setServerCatalogItems: fwdRef.current.setServerCatalogItems,
        setSelectedFauna,
        setIsDetailActive: fwdRef.current.setIsDetailActive,
        setError: fwdRef.current.setError,
        setStoreChooserComplianceAlert,
        setIsFirstTimeLogin,
        setStoreSlug,
        setShowCreateStoreModal,
        setShowStoreDropdown,
        setShowStoreSwitcherModal,
        setCreateStoreForm,
        setCreateStoreSlugStatus,
        setPortalTab,
        setView,
        setAdminTab,
        loadData,
        showToast,
      });
    };

  return {
    actionMenuData,
    activeDetailItemIdRef,
    activeDetailRequestIdRef,
    activeEditHydrateIdRef,
    adminActiveFilter,
    adminCategoryCounts,
    adminClassFilter,
    adminPage,
    adminPerPage,
    adminProductTypeFilter,
    adminSearch,
    adminSortBy,
    adminUser,
    adminUserRef,
    analyticsData,
    analyticsLoading,
    analyticsPeriod,
    availableAdminCategories,
    availableCategories,
    availableProductTypes,
    availableSubTypes,
    catalogMetrics,
    categoryCounts,
    checkCreateStoreSlug,
    classFilter,
    createStoreError,
    createStoreForm,
    createStoreLoading,
    createStoreSlugChecking,
    createStoreSlugStatus,
    debouncedSearch,
    desktopAdItemCount,
    desktopCatalogMetricsLastFetchRef,
    desktopIdentity,
    desktopInlineSearchInputRef,
    desktopStickySearchInputRef,
    desktopToolbarRef,
    detailActionDropdownRef,
    detailRecommendations,
    displayedAdminItems,
    displayedTotalItems,
    displayedTotalPages,
    dynamicFaqs,
    fetchAnalytics,
    fetchCatalogMetrics,
    fetchMyStores,
    fetchServerCatalog,
    filteredFaunas,
    gatewayActivationSuccess,
    gatewayOrderTerminal,
    getSubtypeLabel,
    habitatFilter,
    handleCloseDetail,
    handleCloseStoreChooserModal,
    handleCreateStoreSubmit,
    handleSwitchStore,
    initialProofOrder,
    initialProofUrl,
    initialSubscriptionOrders,
    isCatalogLoading,
    isDetailActive,
    isDetailActiveRef,
    isFetchingMore,
    isFirstTimeLogin,
    isHybridStore,
    isInitialLoadRef,
    isPasswordChanged,
    isPopStateRef,
    isServerFiltering,
    isStoreOwner,
    isSubmittingReport,
    isUserNavRef,
    openCardActionMenuId,
    openStoreChooserModal,
    productTypeCounts,
    productTypeFilter,
    reportEmail,
    reportFormError,
    reportModalData,
    reportNotes,
    reportReason,
    search,
    serverAdminItems,
    serverCatalogItems,
    serverPagination,
    setActionMenuData,
    setAdminActiveFilter,
    setAdminClassFilter,
    setAdminItemsRefreshKey,
    setAdminPage,
    setAdminPerPage,
    setAdminProductTypeFilter,
    setAdminSearch,
    setAdminSortBy,
    setAdminUser,
    setAnalyticsPeriod,
    setCatalogMetrics,
    setClassFilter,
    setCreateStoreForm,
    setDetailRecommendations,
    setDisplayLimit,
    setDynamicFaqs,
    setGatewayActivationSuccess,
    setGatewayOrderTerminal,
    setHabitatFilter,
    setInitialProofOrder,
    setInitialProofUrl,
    setInitialSubscriptionOrders,
    setIsDetailActive,
    setIsFirstTimeLogin,
    setIsPasswordChanged,
    setIsSubmittingReport,
    setOpenCardActionMenuId,
    setProductTypeFilter,
    setPurchaseQty,
    setReportEmail,
    setReportFormError,
    setReportModalData,
    setReportNotes,
    setReportReason,
    setSearch,
    setServerAdminItems,
    setServerCatalogItems,
    setShowCreateStoreModal,
    setShowCrudModal,
    setShowDetailActionDropdown,
    setShowMarketplacesSubMenu,
    setShowPurchaseOptions,
    setShowRekberExplainerModal,
    setShowStoreDropdown,
    setShowStoreSwitcherModal,
    setShowSubscriptionModal,
    setSortBy,
    setStoreChooserComplianceAlert,
    setStoreQuota,
    setSubscriptionPlans,
    showCreateStoreModal,
    showCrudModal,
    showDetailActionDropdown,
    showMarketplacesSubMenu,
    showPurchaseOptions,
    showRekberExplainerModal,
    showStickyQuickSearch,
    showStoreDropdown,
    showStoreSwitcherModal,
    showSubscriptionModal,
    sortBy,
    storeChooserComplianceAlert,
    storeQuota,
    storeWAContacts,
    storefrontWA,
    subTypeCounts,
    subscriptionPlans,
    switchingStoreSlug,
    totalCatalogItemsCount,
    trackAnalytics,
  };
}
