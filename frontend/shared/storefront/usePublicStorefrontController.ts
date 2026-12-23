import { normalizeQuickWANumber } from '../whatsapp/quickStoreWhatsApp';
import { startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { fetchPublicPlatformSettings, seedPlatformBrandingCache } from '../branding/platformBranding';
import { deriveCatalogFacets } from '../catalog/catalogMetricsFacets';
import { formatPriceWithUnit } from '../catalog/measurementHelpers';
import { buildPublicStorePath } from '../custom-domain/hostContext';
import {
  buildItemDetailUrl,
  parseDetailItemIdFromSearch,
  resolveItemDetailHistoryAction,
  shouldDeferCatalogPopstateToModal,
  type ItemDetailHistoryMode,
} from '../navigation/itemDetailHistory';
import { scrollPageToTop, useScrollToTopOnNavigation } from '../navigation/scrollToPageTop';
import { fetchStoreProfileDeduped } from '../store/storeProfileFetcher';
import { applyPublicStoreTheme } from '../theme/merchantAdminTheme';
import {
  readCachedPublicStoreLogo,
  readCachedPublicStoreTheme,
  readCachedPublicStoreThemeConfig,
  readCachedPublicStoreTitle,
  readServerInjectedStoreLogo,
  readServerInjectedStoreTheme,
  readServerInjectedStoreTitle,
  writeCachedPublicStoreTheme,
} from '../theme/loadingGateTheme';
import { resolvePublicStorefrontRoute, type PublicStorefrontRouteMatch } from './publicStorefrontRoute';
import {
  buildCatalogFilterSearch,
  pushCategoryResults,
  buildPublicAboutPath,
  hasActiveCatalogFilters,
  parseCatalogFilterFromSearch,
  syncCatalogFilterToBrowserUrl,
  type CatalogFilterUrlState,
  type CatalogSortOption,
} from './catalogFilterUrl';
import { isPublicQueryAbortError, publicQueryFetch } from './publicQueryCache';

export interface PublicWAContactItem {
  id: string;
  label: string;
  number: string;
  is_default?: boolean;
  use_for_storefront?: boolean;
  product_types?: string[];
}

export function parsePublicWAContacts(raw?: string | null): PublicWAContactItem[] {
  if (!raw) return [];
  const trimmed = String(raw).trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item) => item && typeof item.number === 'string' && item.number.trim() !== '')
          .map((item, idx) => ({
            id: item.id || `wa_${idx + 1}`,
            label: item.label || `Admin ${idx + 1}`,
            number: item.number.trim(),
            is_default: Boolean(item.is_default),
            use_for_storefront: Boolean(item.use_for_storefront),
            product_types: Array.isArray(item.product_types) ? item.product_types : [],
          }));
      }
    } catch {}
  }
  return [
    {
      id: 'wa_legacy_1',
      label: 'WhatsApp Utama',
      number: trimmed,
      is_default: true,
      use_for_storefront: true,
    },
  ];
}

export function resolvePublicStorefrontDefaultWA(contacts: PublicWAContactItem[], fallbackRaw?: string | null) {
  const list = contacts && contacts.length > 0 ? contacts : parsePublicWAContacts(fallbackRaw);
  if (!list || list.length === 0) {
    return { id: 'default', label: 'WhatsApp', number: '', cleanNumber: '', isDefault: false };
  }
  const chosen = list.find((c) => c.use_for_storefront) || list.find((c) => c.is_default) || list[0];
  return {
    id: chosen.id,
    label: chosen.label || 'WhatsApp Official',
    number: chosen.number,
    cleanNumber: normalizeQuickWANumber(chosen.number),
    isDefault: true,
  };
}

export function formatPublicRupiah(amount: number): string {
  const n = Number(amount) || 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);
}

export function getPublicSubtypeLabel(prodType: string): string {
  switch (prodType) {
    case 'food':
      return 'Semua Menu / Saji';
    case 'fauna':
      return 'Semua Asal / Habitat';
    case 'service':
      return 'Semua Model Layanan';
    case 'digital':
      return 'Semua Format / Lisensi';
    case 'property':
      return 'Semua Tipe Properti';
    case 'automotive':
      return 'Semua Status / Kondisi';
    default:
      return 'Semua Tipe / Variasi';
  }
}

export function getPublicCleanDomain(rawUrl?: string): string {
  if (!rawUrl) return 'rekbersyariah.com';
  try {
    const u = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    return u.hostname || 'rekbersyariah.com';
  } catch {
    return rawUrl.replace(/^https?:\/\//i, '').split('/')[0] || 'rekbersyariah.com';
  }
}

export function buildPublicRekberMessage(
  product: any,
  shopSettings: any,
  pSettings: Record<string, string>,
): string {
  const pType = (product?.product_type || 'physical') as string;
  const storeTitle = shopSettings?.store_title || 'Catavor';
  const prodName = product?.name || 'Item';
  const prodPrice = formatPriceWithUnit(product?.price || 0, product?.attributes?.price_unit, formatPublicRupiah);
  const rekberUrl = pSettings?.rekber_website_url || 'https://rekbersyariah.com';
  const rekberDomain = getPublicCleanDomain(rekberUrl);
  const rekberWA = (pSettings?.rekber_wa_number || '62811220227').trim();
  const cleanWA = normalizeQuickWANumber(rekberWA) || '62811220227';
  const waLink = `https://wa.me/${cleanWA}`;
  const waSection = ` atau hubungi WhatsApp Admin Rekber Syariah di *+${cleanWA}* agar dapat dibuatkan grup transaksi bersama`;

  const typeLabels: Record<string, string> = {
    physical: 'Barang Fisik',
    food: 'Menu Kuliner',
    digital: 'Item Digital',
    service: 'Layanan Jasa',
    plant: 'Tanaman',
    fauna: 'Hewan',
    property: 'Properti',
    automotive: 'Otomotif',
  };
  const itemTypeLabel = typeLabels[pType] || 'Produk';

  const typeKeyMap: Record<string, string> = {
    physical: 'rekber_template_physical',
    food: 'rekber_template_food',
    digital: 'rekber_template_digital',
    service: 'rekber_template_service',
    plant: 'rekber_template_plant',
    fauna: 'rekber_template_fauna',
    property: 'rekber_template_property',
    automotive: 'rekber_template_automotive',
  };
  const customTpl = (pSettings?.[typeKeyMap[pType]] || pSettings?.rekber_template_general || '').trim();
  const defaultTemplate =
    `Halo {store_title}, saya tertarik memesan {item_type_label} *{item_name}* seharga *{item_price}*.\n\n` +
    `Untuk kenyamanan bersama, saya ingin bertransaksi secara aman menggunakan layanan Rekber ({rekber_website_domain}).\n` +
    `Apakah item ini masih tersedia? Jika ya, kita bisa lanjutkan prosesnya melalui {rekber_website_url}{rekber_wa_section}. Terima kasih.`;

  return (customTpl || defaultTemplate)
    .replace(/{store_title}/g, storeTitle)
    .replace(/{item_name}/g, prodName)
    .replace(/{product_name}/g, prodName)
    .replace(/{item_price}/g, prodPrice)
    .replace(/{product_price}/g, prodPrice)
    .replace(/{item_type_label}/g, itemTypeLabel)
    .replace(/{rekber_website_url}/g, rekberUrl)
    .replace(/{rekber_website_domain}/g, rekberDomain)
    .replace(/{rekber_wa_number}/g, cleanWA)
    .replace(/{rekber_wa_link}/g, waLink)
    .replace(/{rekber_wa_section}/g, waSection);
}

export interface UsePublicStorefrontControllerOptions {
  initialRoute: PublicStorefrontRouteMatch;
  pageSize: number;
  apiBase?: string;
  customDomainSlug?: string | null;
  hasActiveModalOverlay: () => boolean;
  onSyncAnalytics?: (measurementId: string, enabled: boolean) => void;
  onSyncAdSense?: (platformSettings: Record<string, any>, storeSettings: any, itemCount: number, isCatalogTab: boolean) => void;
  onSwitchToFullWorkspace: (targetPath?: string) => void;
}

export function usePublicStorefrontController(opts: UsePublicStorefrontControllerOptions) {
  const {
    initialRoute,
    pageSize,
    apiBase = '/api',
    customDomainSlug = null,
    hasActiveModalOverlay,
    onSyncAnalytics,
    onSyncAdSense,
    onSwitchToFullWorkspace,
  } = opts;

  const [storeSlug, setStoreSlug] = useState<string | null>(initialRoute.slug);
  const [activeTab, setActiveTab] = useState<'catalog' | 'about'>(initialRoute.initialTab);
  const [aboutSubView, setAboutSubView] = useState<'main' | 'qrcode'>(initialRoute.initialAboutSubView);

  const initialSsrTitle = initialRoute.slug
    ? (readServerInjectedStoreTitle(initialRoute.slug) || readCachedPublicStoreTitle(initialRoute.slug))
    : null;
  const initialSsrLogo = initialRoute.slug
    ? (readServerInjectedStoreLogo(initialRoute.slug)?.url || readCachedPublicStoreLogo(initialRoute.slug) || null)
    : null;
  const initialSsrTheme = initialRoute.slug
    ? (readServerInjectedStoreTheme(initialRoute.slug) || readCachedPublicStoreTheme(initialRoute.slug) || 'navy')
    : 'navy';
  const initialSsrThemeConfig = initialRoute.slug
    ? readCachedPublicStoreThemeConfig(initialRoute.slug)
    : null;

  const [settings, setSettings] = useState<any>(() => ({
    store_title: initialSsrTitle || (initialRoute.slug || 'Catavor'),
    store_slogan: '',
    store_logo_url: initialSsrLogo || '',
    store_cover_url: '',
    store_cover_position: 'center',
    store_theme: initialSsrTheme,
    theme_config: initialSsrThemeConfig || undefined,
    slug: initialRoute.slug || '',
    plan: '',
    whatsapp_number: '',
    about_title: '',
    about_slogan: '',
    about_description: '',
    about_cards: '',
    about_location: '',
    about_hours: '',
    show_hours: false,
    official_website: '',
    social_links: '',
    dormancy_status: 'active',
    is_suspended: false,
    suspension_reason: 'none',
    is_blacklisted: false,
  }));

  const [platformSettings, setPlatformSettings] = useState<Record<string, any>>({
    rekber_enabled: '1',
    rekber_partner_name: 'Rekber Syariah',
    rekber_website_url: 'https://rekbersyariah.com',
    rekber_wa_number: '62811220227',
    rekber_logo_url: '',
  });

  const initialFilterState = useMemo<CatalogFilterUrlState>(() => {
    if (typeof window === 'undefined') {
      return { search: '', productType: 'all', category: 'all', subtype: 'all', sortBy: 'newest', page: 1 };
    }
    return parseCatalogFilterFromSearch(window.location.search);
  }, []);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [catalogMetrics, setCatalogMetrics] = useState<any>(null);
  const [serverCatalogItems, setServerCatalogItems] = useState<any[]>([]);
  const [serverPagination, setServerPagination] = useState({
    currentPage: initialFilterState.page,
    totalPages: 1,
    totalItems: 0,
    hasNext: false,
  });
  const [isCatalogLoading, setIsCatalogLoading] = useState<boolean>(initialRoute.initialTab === 'catalog');
  const [hasInitialCatalogSettled, setHasInitialCatalogSettled] = useState<boolean>(
    initialRoute.initialTab !== 'catalog',
  );
  const [isFetchingMore, setIsFetchingMore] = useState<boolean>(false);

  const [search, setSearch] = useState<string>(initialFilterState.search);
  const [debouncedSearch, setDebouncedSearch] = useState<string>(initialFilterState.search);
  const [productTypeFilter, setProductTypeFilter] = useState<string>(initialFilterState.productType);
  const [classFilter, setClassFilter] = useState<string>(initialFilterState.category);
  const [habitatFilter, setHabitatFilter] = useState<string>(initialFilterState.subtype);
  const [sortBy, setSortBy] = useState<CatalogSortOption>(initialFilterState.sortBy);
  const [requestedPage, setRequestedPage] = useState<number>(initialFilterState.page);

  const [selectedFauna, setSelectedFauna] = useState<any | null>(null);
  const [isDetailActive, setIsDetailActive] = useState<boolean>(initialRoute.initialItemId !== null);
  const [detailRecommendations, setDetailRecommendations] = useState<any[] | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info'; actionLabel?: string; onAction?: () => void } | null>(null);
  const [externalUrlWarning, setExternalUrlWarning] = useState<string | null>(null);
  const [actionMenuData, setActionMenuData] = useState<any>(null);
  const [reportModalData, setReportModalData] = useState<any>(null);
  const [reportReason, setReportReason] = useState<string>('other');
  const [reportNotes, setReportNotes] = useState<string>('');
  const [reportEmail, setReportEmail] = useState<string>('');
  const [reportFormError, setReportFormError] = useState<string | null>(null);
  const [isSubmittingReport, setIsSubmittingReport] = useState<boolean>(false);
  const [showPurchaseOptions, setShowPurchaseOptions] = useState<boolean>(false);
  const [showMarketplacesSubMenu, setShowMarketplacesSubMenu] = useState<boolean>(false);
  const [showRekberExplainerModal, setShowRekberExplainerModal] = useState<boolean>(false);
  const [purchaseQty, setPurchaseQty] = useState<number>(1);
  const [showLightbox, setShowLightbox] = useState<boolean>(false);
  const [lightboxIndex, setLightboxIndex] = useState<number>(0);
  const [shareItemTarget, setShareItemTarget] = useState<any | null>(null);
  const [showShareStoreModal, setShowShareStoreModal] = useState<boolean>(
    initialRoute.isShareRoute && initialRoute.initialAboutSubView !== 'qrcode',
  );

  const activeDetailItemIdRef = useRef<number | null>(initialRoute.initialItemId);
  const activeDetailRequestIdRef = useRef<number | null>(null);
  const detailAbortRef = useRef<AbortController | null>(null);
  const catalogAbortRef = useRef<AbortController | null>(null);
  const catalogReqSeqRef = useRef<number>(0);
  const isPopstateSyncRef = useRef<boolean>(false);
  const hasMountedFilterSyncRef = useRef<boolean>(false);
  const lastCommittedSearchRef = useRef<string>(initialFilterState.search);
  const initialPageConsumedRef = useRef<boolean>(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trackedStoreViewRef = useRef<string | null>(null);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'info', actionLabel?: string, onAction?: () => void) => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast({ message, type, actionLabel, onAction });
      toastTimerRef.current = setTimeout(() => setToast(null), 4000);
    },
    [],
  );

  const getStoreSlug = useCallback(() => storeSlug, [storeSlug]);

  const trackAnalytics = useCallback(
    (eventType: string, productId?: number | null, productType?: string, productName?: string, metadata?: Record<string, any>) => {
      const slug = storeSlug;
      if (!slug) return;
      try {
        let sid = 'anon';
        try {
          sid = sessionStorage.getItem('catavor_anon_sid') || '';
          if (!sid) {
            sid = `sid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
            sessionStorage.setItem('catavor_anon_sid', sid);
          }
        } catch {}
        const resolvedProductName = metadata?.product_name || productName || '';
        const jsonStr = JSON.stringify({
          store_slug: slug,
          event: eventType,
          product_id: productId || 0,
          product_name: resolvedProductName,
          product_type: productType || '',
          session_id: sid,
          metadata: {
            ...metadata,
            product_name: resolvedProductName,
            referrer: typeof document !== 'undefined' ? document.referrer || '' : '',
            screen_width: typeof window !== 'undefined' ? window.screen?.width || 0 : 0,
          },
        });
        if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
          navigator.sendBeacon(`${apiBase}/analytics/track`, new Blob([jsonStr], { type: 'application/json' }));
        } else {
          void fetch(`${apiBase}/analytics/track`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            keepalive: true,
            body: jsonStr,
          }).catch(() => {});
        }
      } catch {}
    },
    [apiBase, storeSlug],
  );

  // Debounce search query
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Deduped platform settings (GA4 + Rekber + AdSense config)
  useEffect(() => {
    let active = true;
    void fetchPublicPlatformSettings(false)
      .then((data) => {
        if (!active || !data) return;
        setPlatformSettings((prev) => ({ ...prev, ...data }));
        seedPlatformBrandingCache(data);
        if (onSyncAnalytics) {
          const isGaEnabled = data.ga_enabled === '1' || data.ga_enabled === 'true';
          onSyncAnalytics(data.ga_measurement_id || '', isGaEnabled);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [onSyncAnalytics]);

  const [prevProfileSync, setPrevProfileSync] = useState({ apiBase, storeSlug });
  if (prevProfileSync.apiBase !== apiBase || prevProfileSync.storeSlug !== storeSlug) {
    setPrevProfileSync({ apiBase, storeSlug });
    if (storeSlug) {
      setLoading(true);
      setError(null);
      setHasInitialCatalogSettled(activeTab !== 'catalog');
    }
  }

  // Hydrate store profile + non-blocking catalog metrics
  useEffect(() => {
    if (!storeSlug) return;
    let active = true;

    const loadProfile = async () => {
      try {
        const store = await fetchStoreProfileDeduped(storeSlug, null, false, { scope: 'public' });
        if (!active) return;
        if (!store) {
          setError('Katalog toko tidak ditemukan atau sedang dinonaktifkan.');
          setHasInitialCatalogSettled(true);
          setLoading(false);
          return;
        }
        const isSuspended = Boolean(store.is_suspended || store.dormancy_status === 'suspended');
        if (isSuspended) {
          setHasInitialCatalogSettled(true);
        }
        const hydrated = {
          ...store,
          slug: store.slug || storeSlug,
          plan: store.plan || 'free',
          store_title: store.store_title || store.name || 'Katalog Resmi',
          store_logo_url: store.store_logo_url || store.logo_url || '',
          store_cover_url: store.store_cover_url || '',
          store_cover_position: store.store_cover_position || 'center',
          store_slogan: store.store_slogan || store.slogan || '',
          store_theme: store.store_theme || 'navy',
          whatsapp_number: store.whatsapp_number || store.phone || '',
          dormancy_status: store.dormancy_status || (isSuspended ? 'suspended' : 'active'),
          is_suspended: isSuspended,
          suspension_reason: store.suspension_reason || 'none',
          is_blacklisted: Boolean(store.is_blacklisted),
        };
        setSettings(hydrated);
        const theme = hydrated.store_theme || 'navy';
        applyPublicStoreTheme(theme, { isAdminActive: false, forcePublic: true, themeConfig: hydrated.theme_config });
        writeCachedPublicStoreTheme(storeSlug, theme, {
          store_title: hydrated.store_title,
          store_logo_url: hydrated.store_logo_url,
          theme_config: hydrated.theme_config,
        });
        if (typeof document !== 'undefined') {
          document.title = hydrated.store_title ? `${hydrated.store_title} — Katalog Resmi` : 'Catavor';
        }
        setLoading(false);

        if (trackedStoreViewRef.current !== storeSlug) {
          trackedStoreViewRef.current = storeSlug;
          trackAnalytics('store_view');
        }

        if (isSuspended) {
          setCatalogMetrics({ total_items: 0, by_type: {}, by_category: {}, by_subtype: {} });
        } else {
          void publicQueryFetch<any>(`${apiBase}/u/${encodeURIComponent(storeSlug)}/catalog-metrics?scope=public`, {
            storeSlug,
            freshMs: 60_000,
            staleMs: 300_000,
            onRevalidated: (freshJson) => {
              if (active && freshJson?.success && freshJson?.data) {
                setCatalogMetrics(freshJson.data);
              }
            },
          })
            .then(({ data: json }) => {
              if (active && json?.success && json?.data) {
                setCatalogMetrics(json.data);
              }
            })
            .catch(() => {});
        }
      } catch (err: any) {
        if (active) {
          setError(err?.message || 'Gagal memuat katalog toko.');
          setHasInitialCatalogSettled(true);
          setLoading(false);
        }
      }
    };

    void loadProfile();
    return () => {
      active = false;
    };
  }, [apiBase, storeSlug, trackAnalytics]);

  // Server-side catalog items fetch with AbortController, sequence guard, accurate pagination parsing, & LRU SWR cache
  const fetchServerCatalog = useCallback(
    async (page: number = 1, append: boolean = false) => {
      if (!storeSlug) return;
      const reqSeq = ++catalogReqSeqRef.current;
      if (!append) {
        catalogAbortRef.current?.abort();
        catalogAbortRef.current = new AbortController();
      }
      const activeSignal = !append ? catalogAbortRef.current?.signal : undefined;

      if (append) setIsFetchingMore(true);
      else setIsCatalogLoading(true);
      try {
        const params = new URLSearchParams();
        params.set('scope', 'public');
        params.set('page', String(page));
        params.set('limit', String(pageSize));
        if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
        if (productTypeFilter !== 'all') params.set('type', productTypeFilter);
        if (classFilter !== 'all') params.set('class', classFilter);
        if (habitatFilter !== 'all') params.set('habitat', habitatFilter);
        if (sortBy) params.set('sort', sortBy);

        const applyCatalogJson = (json: any) => {
          if (reqSeq !== catalogReqSeqRef.current) return;
          const rawItems = Array.isArray(json?.data)
            ? json.data
            : Array.isArray(json?.items)
              ? json.items
              : [];
          const paginationObj = json?.pagination;
          const total =
            Number(
              paginationObj?.total_items ??
                json?.total ??
                json?.meta?.total ??
                rawItems.length,
            ) || 0;
          const totalPages = Math.max(
            1,
            Number(
              paginationObj?.total_pages ??
                json?.total_pages ??
                json?.meta?.total_pages ??
                Math.ceil(total / pageSize),
            ) || 1,
          );
          const currentPage =
            Number(
              paginationObj?.current_page ??
                json?.page ??
                json?.meta?.page ??
                page,
            ) || page;
          const hasNext =
            typeof paginationObj?.has_next === 'boolean'
              ? paginationObj.has_next
              : currentPage < totalPages;

          setServerCatalogItems((prev) => {
            if (!append) return rawItems;
            const seen = new Set(prev.map((item) => item?.id));
            const uniqueNew = rawItems.filter((item: any) => !seen.has(item?.id));
            return [...prev, ...uniqueNew];
          });
          setServerPagination({
            currentPage,
            totalPages,
            totalItems: total,
            hasNext,
          });
        };

        const url = `${apiBase}/u/${encodeURIComponent(storeSlug)}/products?${params.toString()}`;
        const { data: json } = await publicQueryFetch<any>(url, {
          storeSlug,
          freshMs: 30_000,
          staleMs: 180_000,
          signal: activeSignal,
          onRevalidated: !append ? applyCatalogJson : undefined,
        });
        applyCatalogJson(json);

        if (!append && page !== requestedPage) {
          setRequestedPage(page);
        }
      } catch (err) {
        if (isPublicQueryAbortError(err)) return;
      } finally {
        if (reqSeq === catalogReqSeqRef.current) {
          setIsCatalogLoading(false);
          setIsFetchingMore(false);
          setHasInitialCatalogSettled(true);
        }
      }
    },
    [apiBase, storeSlug, pageSize, debouncedSearch, productTypeFilter, classFilter, habitatFilter, sortBy, requestedPage],
  );

  // Skip wasteful /products fetch when landing directly on /:slug/about or while store is suspended
  useEffect(() => {
    if (activeTab !== 'catalog') return;
    if (settings?.is_suspended || settings?.dormancy_status === 'suspended') {
      return;
    }
    const targetPage = !initialPageConsumedRef.current ? initialFilterState.page : 1;
    initialPageConsumedRef.current = true;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        void fetchServerCatalog(targetPage, false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fetchServerCatalog, activeTab, settings?.is_suspended, settings?.dormancy_status, initialFilterState.page]);

  // 2-way URL sync for catalog filters (pushState for pills/sort/page, replaceState for debounced search)
  useEffect(() => {
    if (!storeSlug || activeTab !== 'catalog' || isDetailActive) return;
    if (!hasMountedFilterSyncRef.current) {
      hasMountedFilterSyncRef.current = true;
      lastCommittedSearchRef.current = debouncedSearch;
      return;
    }
    if (isPopstateSyncRef.current) {
      isPopstateSyncRef.current = false;
      lastCommittedSearchRef.current = debouncedSearch;
      return;
    }
    const searchOnlyChanged = lastCommittedSearchRef.current !== debouncedSearch;
    lastCommittedSearchRef.current = debouncedSearch;
    const mode: 'push' | 'replace' = searchOnlyChanged ? 'replace' : 'push';
    syncCatalogFilterToBrowserUrl(
      storeSlug,
      {
        search: debouncedSearch,
        productType: productTypeFilter,
        category: classFilter,
        subtype: habitatFilter,
        sortBy,
        page: requestedPage,
      },
      mode,
    );
  }, [
    storeSlug,
    activeTab,
    isDetailActive,
    debouncedSearch,
    productTypeFilter,
    classFilter,
    habitatFilter,
    sortBy,
    requestedPage,
  ]);

  const serverCatalogItemsRef = useRef<any[]>(serverCatalogItems);
  useLayoutEffect(() => {
    serverCatalogItemsRef.current = serverCatalogItems;
  });

  // Fetch product detail + recommendations (exact backend routes: GET /api/products/:id & /recommendations)
  const fetchDetails = useCallback(
    async (id: number, options?: { historyMode?: ItemDetailHistoryMode; previewItem?: any }) => {
      if (!storeSlug || !id) return;
      const historyMode: ItemDetailHistoryMode = options?.historyMode ?? 'push';
      activeDetailItemIdRef.current = id;
      activeDetailRequestIdRef.current = id;
      setActiveImageIndex(0);
      setIsDetailActive(true);
      const localPreview =
        options?.previewItem || serverCatalogItemsRef.current.find((x) => x && Number(x.id) === Number(id)) || null;
      if (localPreview) {
        setSelectedFauna(localPreview);
      }
      scrollPageToTop();

      if (typeof window !== 'undefined' && historyMode !== 'none') {
        const nextUrl = buildItemDetailUrl(window.location.href, id);
        const action = resolveItemDetailHistoryAction(window.location.search, id, historyMode);
        if (action === 'push') window.history.pushState({ itemId: id }, '', nextUrl);
        else if (action === 'replace') window.history.replaceState({ itemId: id }, '', nextUrl);
      }

      detailAbortRef.current?.abort();
      detailAbortRef.current = new AbortController();
      const detailSignal = detailAbortRef.current.signal;

      try {
        const [detailRes, recRes] = await Promise.all([
          publicQueryFetch<any>(`${apiBase}/products/${id}?slug=${encodeURIComponent(storeSlug)}&scope=public`, {
            storeSlug,
            freshMs: 30_000,
            staleMs: 180_000,
            signal: detailSignal,
            onRevalidated: (freshJson) => {
              const freshItem = freshJson?.data || (freshJson?.id ? freshJson : null);
              if (freshItem && activeDetailRequestIdRef.current === id) {
                setSelectedFauna(freshItem);
              }
            },
          }),
          publicQueryFetch<any>(`${apiBase}/products/${id}/recommendations?slug=${encodeURIComponent(storeSlug)}&scope=public`, {
            storeSlug,
            freshMs: 60_000,
            staleMs: 300_000,
            signal: detailSignal,
          }).catch(() => null),
        ]);
        if (activeDetailRequestIdRef.current !== id) return;
        const json = detailRes?.data;
        const item = json?.data || (json?.id ? json : null);
        if (item && activeDetailRequestIdRef.current === id) {
          setSelectedFauna(item);
          trackAnalytics('product_view', item.id, item.product_type, item.name);
        } else if (activeDetailRequestIdRef.current === id) {
          activeDetailItemIdRef.current = null;
          activeDetailRequestIdRef.current = null;
          setIsDetailActive(false);
          setSelectedFauna(null);
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            if (url.searchParams.has('item')) {
              url.searchParams.delete('item');
              window.history.replaceState({}, '', `${url.pathname}${url.search}`);
            }
          }
          showToast('Item tidak ditemukan atau telah diarsipkan.', 'info');
        }
        const recJson = recRes?.data;
        if (activeDetailRequestIdRef.current === id && Array.isArray(recJson?.data)) {
          setDetailRecommendations(recJson.data);
        }
      } catch (err) {
        if (isPublicQueryAbortError(err)) return;
        if (activeDetailRequestIdRef.current === id) {
          activeDetailItemIdRef.current = null;
          activeDetailRequestIdRef.current = null;
          setIsDetailActive(false);
          setSelectedFauna(null);
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            if (url.searchParams.has('item')) {
              url.searchParams.delete('item');
              window.history.replaceState({}, '', `${url.pathname}${url.search}`);
            }
          }
          showToast('Item tidak ditemukan atau gagal dimuat.', 'info');
        }
      }
    },
    [apiBase, storeSlug, trackAnalytics, showToast],
  );

  // Hydrate initial ?item=<id> deep-link on boot
  const bootItemFetchedRef = useRef(false);
  useEffect(() => {
    if (bootItemFetchedRef.current) return;
    const itemId = initialRoute.initialItemId;
    if (!itemId || !storeSlug) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled || bootItemFetchedRef.current) return;
      bootItemFetchedRef.current = true;
      void fetchDetails(itemId, { historyMode: 'none' });
    });
    return () => {
      cancelled = true;
    };
  }, [initialRoute.initialItemId, storeSlug, fetchDetails]);

  const clearActiveDetailItemId = useCallback(() => {
    activeDetailItemIdRef.current = null;
  }, []);

  const clearDetail = useCallback(() => {
    activeDetailItemIdRef.current = null;
    activeDetailRequestIdRef.current = null;
    setIsDetailActive(false);
    setSelectedFauna(null);
    setDetailRecommendations(null);
    setShowPurchaseOptions(false);
    setShowMarketplacesSubMenu(false);
  }, []);

  const handleCloseDetail = useCallback(() => {
    clearDetail();
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('item')) {
        url.searchParams.delete('item');
        const nextUrl = `${url.pathname}${url.search}`;
        window.history.replaceState({}, '', nextUrl);
      }
    }
  }, [clearDetail]);

  // Browser back/forward inside public storefront; hand off to full workspace if leaving storefront
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = (ev: PopStateEvent) => {
      if ((window as any).__catavor_is_modal_popping) return;
      if (shouldDeferCatalogPopstateToModal(ev.state, hasActiveModalOverlay())) return;

      const match = resolvePublicStorefrontRoute({
        pathname: window.location.pathname,
        search: window.location.search,
        hash: window.location.hash,
        customDomainSlug,
      });

      if (!match.isPublicStorefront || !match.slug) {
        onSwitchToFullWorkspace(window.location.pathname + window.location.search);
        return;
      }

      startTransition(() => {
        if (match.slug !== storeSlug) {
          setStoreSlug(match.slug);
        }
        setActiveTab(match.initialTab);
        setAboutSubView(match.initialAboutSubView);
      });

      if (match.initialTab === 'catalog') {
        const parsedFilters = parseCatalogFilterFromSearch(window.location.search);
        isPopstateSyncRef.current = true;
        setSearch(parsedFilters.search);
        setDebouncedSearch(parsedFilters.search);
        setProductTypeFilter(parsedFilters.productType);
        setClassFilter(parsedFilters.category);
        setHabitatFilter(parsedFilters.subtype);
        setSortBy(parsedFilters.sortBy);
        setRequestedPage(parsedFilters.page);
      }

      const itemId = parseDetailItemIdFromSearch(window.location.search);
      if (itemId !== null) {
        void fetchDetails(itemId, { historyMode: 'none' });
      } else if (activeDetailItemIdRef.current !== null || isDetailActive) {
        activeDetailItemIdRef.current = null;
        activeDetailRequestIdRef.current = null;
        setIsDetailActive(false);
        setSelectedFauna(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [customDomainSlug, fetchDetails, hasActiveModalOverlay, isDetailActive, onSwitchToFullWorkspace, storeSlug]);

  // AdSense head sync
  const isStoreSuspended = Boolean(settings?.is_suspended || settings?.dormancy_status === 'suspended');
  const totalCatalogItemsCount = Number(
    catalogMetrics?.total_items ?? catalogMetrics?.active_items ?? serverPagination.totalItems ?? serverCatalogItems.length,
  ) || 0;

  useEffect(() => {
    if (!onSyncAdSense) return;
    onSyncAdSense(platformSettings, settings, totalCatalogItemsCount, activeTab === 'catalog' && !isDetailActive);
  }, [onSyncAdSense, platformSettings, settings, totalCatalogItemsCount, activeTab, isDetailActive]);

  // Derived facets & contacts
  const facets = useMemo(
    () => deriveCatalogFacets(catalogMetrics, serverCatalogItems, productTypeFilter),
    [catalogMetrics, serverCatalogItems, productTypeFilter],
  );

  const storeWAContacts = useMemo(
    () => parsePublicWAContacts(settings?.whatsapp_number),
    [settings?.whatsapp_number],
  );
  const storefrontWA = useMemo(
    () => resolvePublicStorefrontDefaultWA(storeWAContacts, settings?.whatsapp_number),
    [storeWAContacts, settings?.whatsapp_number],
  );

  const getRecommendations = useCallback(
    (targetItem: any) => {
      if (Array.isArray(detailRecommendations) && detailRecommendations.length > 0) {
        return detailRecommendations;
      }
      if (!targetItem) return [];
      return serverCatalogItems.filter((it) => it && it.id !== targetItem.id).slice(0, 4);
    },
    [detailRecommendations, serverCatalogItems],
  );

  // Guarantee every page/tab/detail entry starts cleanly at the top (0, 0)
  useScrollToTopOnNavigation([storeSlug, activeTab, aboutSubView], {
    skipInitial: false,
    respectHashOnInitial: true,
  });
  useScrollToTopOnNavigation([isDetailActive, selectedFauna?.id], {
    enabled: isDetailActive,
    skipInitial: false,
    respectHashOnInitial: false,
  });

  const goToCatalog = useCallback(() => {
    handleCloseDetail();
    startTransition(() => {
      setActiveTab('catalog');
      setAboutSubView('main');
    });
    if (storeSlug && typeof window !== 'undefined') {
      const qs = buildCatalogFilterSearch(
        {
          search: debouncedSearch,
          productType: productTypeFilter,
          category: classFilter,
          subtype: habitatFilter,
          sortBy,
          page: requestedPage,
        },
        window.location.search,
        { preserveItem: false },
      );
      window.history.pushState({}, '', `${buildPublicStorePath(storeSlug)}${qs}`);
    }
    scrollPageToTop();
  }, [handleCloseDetail, storeSlug, debouncedSearch, productTypeFilter, classFilter, habitatFilter, sortBy, requestedPage]);

  const goToAbout = useCallback(() => {
    handleCloseDetail();
    startTransition(() => {
      setActiveTab('about');
      setAboutSubView('main');
    });
    if (storeSlug && typeof window !== 'undefined') {
      window.history.pushState({}, '', buildPublicAboutPath(storeSlug, window.location.search));
    }
    scrollPageToTop();
  }, [handleCloseDetail, storeSlug]);

  const filterByCategoryFromDetail = useCallback((categoryName: string) => {
    const cleanCat = String(categoryName || '').trim();
    if (!cleanCat) return;
    pushCategoryResults(cleanCat, sortBy, buildPublicStorePath(storeSlug));
    startTransition(() => {
      clearDetail();
      setSearch('');
      setDebouncedSearch('');
      setProductTypeFilter('all');
      setHabitatFilter('all');
      setClassFilter(cleanCat);
      setRequestedPage(1);
      setActiveTab('catalog');
      setAboutSubView('main');
    });
  }, [clearDetail, storeSlug, sortBy]);

  const activeCatalogFilters = useMemo<CatalogFilterUrlState>(
    () => ({
      search: debouncedSearch,
      productType: productTypeFilter,
      category: classFilter,
      subtype: habitatFilter,
      sortBy,
      page: serverPagination.currentPage,
    }),
    [debouncedSearch, productTypeFilter, classFilter, habitatFilter, sortBy, serverPagination.currentPage],
  );
  const hasActiveFilters = useMemo(() => hasActiveCatalogFilters(activeCatalogFilters), [activeCatalogFilters]);

  const handleShareStore = useCallback(() => {
    setShareItemTarget(null);
    setShowShareStoreModal(true);
  }, []);

  const handleShareItem = useCallback((item: any) => {
    setShareItemTarget(item);
    setShowShareStoreModal(false);
  }, []);

  const handleReportStore = useCallback(async () => {
    let defaultReason = 'other';
    try {
      const { getCatalogReportReasons } = await import('../reporting/reportReasons');
      const reasons = getCatalogReportReasons('store');
      defaultReason = reasons[0]?.id || 'other';
    } catch {}
    setReportReason(defaultReason);
    setReportNotes('');
    try {
      const { resolveLoggedInReporterEmail } = await import('../reporting/submitReport');
      setReportEmail(resolveLoggedInReporterEmail());
    } catch {
      setReportEmail('');
    }
    setReportFormError(null);
    setReportModalData({ type: 'store' });
  }, []);

  return {
    storeSlug,
    setStoreSlug,
    getStoreSlug,
    activeTab,
    setActiveTab,
    aboutSubView,
    setAboutSubView,
    settings,
    setSettings,
    platformSettings,
    loading,
    error,
    isStoreSuspended,
    catalogMetrics,
    serverCatalogItems,
    serverPagination,
    isCatalogLoading: isCatalogLoading && !isStoreSuspended,
    hasInitialCatalogSettled,
    isFetchingMore,
    fetchServerCatalog,
    search,
    setSearch,
    debouncedSearch,
    productTypeFilter,
    setProductTypeFilter,
    classFilter,
    setClassFilter,
    habitatFilter,
    setHabitatFilter,
    sortBy,
    setSortBy,
    activeCatalogFilters,
    hasActiveFilters,
    facets,
    totalCatalogItemsCount,
    storeWAContacts,
    storefrontWA,
    selectedFauna,
    setSelectedFauna,
    isDetailActive,
    setIsDetailActive,
    activeDetailItemIdRef,
    clearActiveDetailItemId,
    activeImageIndex,
    setActiveImageIndex,
    fetchDetails,
    handleCloseDetail,
    getRecommendations,
    goToCatalog,
    goToAbout,
    filterByCategoryFromDetail,
    toast,
    setToast,
    showToast,
    trackAnalytics,
    externalUrlWarning,
    setExternalUrlWarning,
    actionMenuData,
    setActionMenuData,
    reportModalData,
    setReportModalData,
    reportReason,
    setReportReason,
    reportNotes,
    setReportNotes,
    reportEmail,
    setReportEmail,
    reportFormError,
    setReportFormError,
    isSubmittingReport,
    setIsSubmittingReport,
    showPurchaseOptions,
    setShowPurchaseOptions,
    showMarketplacesSubMenu,
    setShowMarketplacesSubMenu,
    showRekberExplainerModal,
    setShowRekberExplainerModal,
    purchaseQty,
    setPurchaseQty,
    showLightbox,
    setShowLightbox,
    lightboxIndex,
    setLightboxIndex,
    shareItemTarget,
    setShareItemTarget,
    showShareStoreModal,
    setShowShareStoreModal,
    handleShareStore,
    handleShareItem,
    handleReportStore,
  };
}
