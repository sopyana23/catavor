import { Globe, ChevronLeft, Layers, Settings, Plus, ChevronDown, Store, Bell, MoreVertical, Compass, LayoutDashboard, ExternalLink, Eye, BookOpen, Info, Loader, Search, SlidersHorizontal, X } from 'lucide-react';
import { smartBack } from '../../utils/navigation';
import { resolveActiveStoreSlug, appendViewParam } from '../../utils/mobileLightRouteUtils';
import { ErrorBoundary } from '../ErrorBoundary';
import { getNotFoundCopy } from '../../../../shared/navigation/notFoundCopy';
import { PublicVerifiedBadge } from '../../../../shared/compliance/PublicVerifiedBadge';
import { getLastStoreProfileError } from '../../../../shared/store/storeProfileFetcher';
import React from 'react';
import { buildPreviewStorePath, buildPublicStorePath } from '../../../../shared/custom-domain/hostContext';
import { handoffSearchInputFocus } from '../../../../shared/navigation/smartScrollReveal';
import { createPreloadableLazy } from '../../../../shared/navigation/preloadableLazy';
import { normalizeStorefrontThemeConfig } from '../../../../shared/theme/storefrontThemeStudio';
import { StorefrontSkeletonGate } from '../../../../shared/theme/StorefrontSkeletonGate';
import { SharedAboutTabSkeleton } from '../../../../shared/theme/SharedAboutTabSkeleton';
import { MobileSplashGate } from './MobileSplashGate';

const mobileStorefrontCatalogLazy = createPreloadableLazy(() =>
  import('./MobileStorefrontCatalogView').then((m) => ({ default: m.MobileStorefrontCatalogView })),
);
export const preloadMobileStorefrontCatalogView = mobileStorefrontCatalogLazy.preload;
const MobileStorefrontCatalogView = mobileStorefrontCatalogLazy.Component;
const MobileMerchantAdminShell = React.lazy(() => import('./MobileMerchantAdminShell').then((m) => ({ default: m.MobileMerchantAdminShell })));

export interface MobileStorefrontAppShellProps {
  ctx: Record<string, any>;
}

export const MobileStorefrontAppShell: React.FC<MobileStorefrontAppShellProps> = ({ ctx }) => {
  const {
    aboutSubView,
    activeTab,
    activityLoading,
    activityLogs,
    activityTotal,
    adminSubTab,
    adminUser,
    availableProductTypes,
    catalogMetrics,
    classFilter,
    closeAllTransientOverlays,
    debouncedSearch,
    error,
    getStoreSlug,
    goToAbout,
    goToCatalog,
    habitatFilter,
    isBottomNavVisible,
    isCatalogLoading,
    isCreatingTicket,
    isDetailActive,
    isFilterHidden,
    isHybridStore,
    isPublicPreviewMode,
    isStoreOwner,
    isSuspendedAccountState,
    loading,
    mobileAccountSubTab,
    mobileSettingsTab,
    mobileSubPageView,
    mobileTopStackRef,
    openCreateSheet,
    openStoreChooserModal,
    paginatedAdminItems,
    productTypeCounts,
    productTypeFilter,
    renderMobilePreviewBar,
    search,
    selectedNotification,
    selectedTicket,
    serverCatalogItems,
    setAboutSubView,
    setActionMenuData,
    setActiveTab,
    setAdminSubTab,
    setClassFilter,
    setEditId,
    setIsCreatingTicket,
    setMobileAccountSubTab,
    setMobileSettingsTab,
    setMobileSubPageView,
    setProductTypeFilter,
    setSearch,
    setSelectedNotification,
    setSelectedTicket,
    setShowFilterSheet,
    setTicketNewAttachments,
    settings,
    sortBy,
    storeQuota,
    storeSlug,
    tickets,
    token,
    totalCatalogItemsCount,
    unreadCount,
    unreadTicketsCount,
  } = ctx;

  const [hasScrolledPastDynamicHero, setHasScrolledPastDynamicHero] = React.useState(false);
  const [hasScrolledPastCatalogFilter, setHasScrolledPastCatalogFilter] = React.useState(false);
  const [isHeaderSearchExpanded, setIsHeaderSearchExpanded] = React.useState(false);
  const headerSearchInputRef = React.useRef<HTMLInputElement | null>(null);
  const inlineSearchInputRef = React.useRef<HTMLInputElement | null>(null);

  const resolvedThemeConfig = React.useMemo(
    () => normalizeStorefrontThemeConfig(settings?.theme_config, settings?.store_theme || 'navy'),
    [settings?.theme_config, settings?.store_theme],
  );
  const resolvedHeroLayout = resolvedThemeConfig.hero_layout;
  const resolvedAboutLayout = resolvedThemeConfig.about_layout;

  const isStoreSuspendedOrBanned =
    settings?.dormancy_status === 'suspended' ||
    Boolean(settings?.is_suspended) ||
    settings?.dormancy_status === 'banned';

  const isCenteredBoutiqueCatalog =
    !error &&
    !loading &&
    activeTab === 'catalog' &&
    !isStoreSuspendedOrBanned &&
    resolvedHeroLayout === 'centered';

  const hasMobileCatalogCover =
    !error &&
    !loading &&
    activeTab === 'catalog' &&
    !isStoreSuspendedOrBanned &&
    Boolean((settings?.store_cover_url || '').trim());

  const hasMobileCatalogHero = isCenteredBoutiqueCatalog || hasMobileCatalogCover;

  const isDeferredAboutHero =
    !error &&
    !loading &&
    activeTab === 'about' &&
    aboutSubView !== 'qrcode' &&
    !isStoreSuspendedOrBanned &&
    resolvedAboutLayout !== 'compact';

  const isDeferredMobileTopHeader = hasMobileCatalogHero || isDeferredAboutHero;

  const [prevDynamicHeroKey, setPrevDynamicHeroKey] = React.useState({
    activeTab,
    aboutSubView,
    isDeferredMobileTopHeader,
    resolvedHeroLayout,
    resolvedAboutLayout,
    hasMobileCatalogCover,
  });
  if (
    prevDynamicHeroKey.activeTab !== activeTab ||
    prevDynamicHeroKey.aboutSubView !== aboutSubView ||
    prevDynamicHeroKey.isDeferredMobileTopHeader !== isDeferredMobileTopHeader ||
    prevDynamicHeroKey.resolvedHeroLayout !== resolvedHeroLayout ||
    prevDynamicHeroKey.resolvedAboutLayout !== resolvedAboutLayout ||
    prevDynamicHeroKey.hasMobileCatalogCover !== hasMobileCatalogCover
  ) {
    setPrevDynamicHeroKey({
      activeTab,
      aboutSubView,
      isDeferredMobileTopHeader,
      resolvedHeroLayout,
      resolvedAboutLayout,
      hasMobileCatalogCover,
    });
    setHasScrolledPastDynamicHero(false);
    setHasScrolledPastCatalogFilter(false);
    setIsHeaderSearchExpanded(false);
  }

  const hasCatalogFilterBarInDom =
    activeTab === 'catalog' &&
    !error &&
    !loading &&
    !isStoreSuspendedOrBanned &&
    !(
      totalCatalogItemsCount === 0 &&
      (serverCatalogItems?.length ?? 0) === 0 &&
      !isCatalogLoading &&
      catalogMetrics !== null &&
      !(debouncedSearch || '').trim() &&
      (productTypeFilter || 'all') === 'all' &&
      (classFilter || 'all') === 'all' &&
      (habitatFilter || 'all') === 'all'
    );

  const isMorphingCatalogHeaderActive =
    hasCatalogFilterBarInDom && hasScrolledPastCatalogFilter && !isDetailActive;
  const isHeaderSearchOpen = isHeaderSearchExpanded && isMorphingCatalogHeaderActive;

  // Latch morph header visual for 260ms when deferred top stack glides upward off-screen,
  // preventing a 1-frame flash of Brand Header during upward exit animation.
  const [isExitingDeferredMorph, setIsExitingDeferredMorph] = React.useState(false);
  const prevMorphActiveRef = React.useRef(isMorphingCatalogHeaderActive);
  React.useEffect(() => {
    const wasMorph = prevMorphActiveRef.current;
    prevMorphActiveRef.current = isMorphingCatalogHeaderActive;
    if (isMorphingCatalogHeaderActive) {
      setIsExitingDeferredMorph(false);
      return;
    }
    if (wasMorph && isDeferredMobileTopHeader && !isDetailActive) {
      setIsExitingDeferredMorph(true);
      const timer = window.setTimeout(() => setIsExitingDeferredMorph(false), 260);
      return () => window.clearTimeout(timer);
    }
    setIsExitingDeferredMorph(false);
  }, [isMorphingCatalogHeaderActive, isDeferredMobileTopHeader, isDetailActive]);

  const handleCatalogFilterPassedChange = React.useCallback((passed: boolean) => {
    setHasScrolledPastCatalogFilter(passed);
  }, []);

  React.useLayoutEffect(() => {
    if (!isHeaderSearchExpanded) return;
    if (hasScrolledPastCatalogFilter && hasCatalogFilterBarInDom && !isDetailActive) return;

    const wasTypingInHeader =
      typeof document !== 'undefined' && document.activeElement === headerSearchInputRef.current;

    if (wasTypingInHeader && !isDetailActive && hasCatalogFilterBarInDom && !hasScrolledPastCatalogFilter) {
      handoffSearchInputFocus(headerSearchInputRef.current, inlineSearchInputRef.current);
    } else if (wasTypingInHeader) {
      headerSearchInputRef.current?.blur();
    }
    setIsHeaderSearchExpanded(false);
  }, [isHeaderSearchExpanded, hasScrolledPastCatalogFilter, hasCatalogFilterBarInDom, isDetailActive]);

  React.useEffect(() => {
    if (isHeaderSearchOpen) {
      const timer = window.setTimeout(() => {
        headerSearchInputRef.current?.focus({ preventScroll: true });
      }, 30);
      return () => window.clearTimeout(timer);
    }
  }, [isHeaderSearchOpen]);

  const activeCatalogFilterCount =
    ((productTypeFilter && productTypeFilter !== 'all') ? 1 : 0) +
    ((classFilter && classFilter !== 'all') ? 1 : 0) +
    ((habitatFilter && habitatFilter !== 'all') ? 1 : 0) +
    ((sortBy && sortBy !== 'newest') ? 1 : 0);

  const productTypeLabelMap: Record<string, string> = {
    physical: 'Barang',
    food: 'Kuliner',
    service: 'Jasa',
    digital: 'Digital',
    plant: 'Tanaman',
    fauna: 'Hewan',
    property: 'Properti',
  };

  const sortLabelMap: Record<string, string> = {
    price_asc: 'Termurah',
    price_desc: 'Tertinggi',
    name_asc: 'A - Z',
    oldest: 'Terlama',
  };

  const activeScopeLabel =
    classFilter && classFilter !== 'all'
      ? classFilter
      : productTypeFilter && productTypeFilter !== 'all'
        ? (productTypeLabelMap[productTypeFilter] || productTypeFilter)
        : sortBy && sortBy !== 'newest'
          ? (sortLabelMap[sortBy] || 'Diurutkan')
          : '';

  // Keep the compact top bar hidden while the single dynamic hero/profile header is visible on screen
  // (Catalog Boutique Centered, Catalog Overlap Cover, OR Tentang Kami bento/editorial/showcase), and reveal
  // it smoothly only after scrolling past that hero/filter + scrolling upward so search, filter, and menu stay reachable.
  const isDeferredCompactHeaderVisible =
    isDeferredMobileTopHeader &&
    (hasScrolledPastDynamicHero || (activeTab === 'catalog' && hasScrolledPastCatalogFilter)) &&
    (!isFilterHidden || isHeaderSearchOpen);
  const topStackVisibilityClass = isHeaderSearchOpen
    ? 'scroll-visible'
    : isDeferredMobileTopHeader
      ? (isDeferredCompactHeaderVisible ? 'scroll-visible' : 'scroll-hidden')
      : (isFilterHidden ? 'scroll-hidden' : 'scroll-visible');

  const catalogViewCtx = React.useMemo(
    () => ({
      ...ctx,
      resolvedHeroLayout,
      resolvedAboutLayout,
      isCenteredBoutiqueCatalog,
      hasMobileCatalogCover,
      hasMobileCatalogHero,
      isDeferredAboutHero,
      isDeferredMobileTopHeader,
      isDeferredCompactHeaderVisible,
      inlineSearchInputRef,
      onDynamicHeroPassedChange: setHasScrolledPastDynamicHero,
      onCatalogFilterPassedChange: handleCatalogFilterPassedChange,
    }),
    [
      ctx,
      resolvedHeroLayout,
      resolvedAboutLayout,
      isCenteredBoutiqueCatalog,
      hasMobileCatalogCover,
      hasMobileCatalogHero,
      isDeferredAboutHero,
      isDeferredMobileTopHeader,
      isDeferredCompactHeaderVisible,
      handleCatalogFilterPassedChange,
    ],
  );

  return (
    (
        <>
          {/* Persistent Mobile Preview Banner for Public Storefront Views */}
          {renderMobilePreviewBar()}

          {/* Unified Mobile Sticky Top Stack with Smart Auto-Hide (Hidden on Merchant Login) */}
          {!(activeTab === 'admin' && !token) && (
            <div
              ref={mobileTopStackRef}
              data-header-search-expanded={isHeaderSearchOpen ? 'true' : undefined}
              aria-hidden={isDeferredMobileTopHeader && !isDeferredCompactHeaderVisible ? true : undefined}
              className={`mobile-sticky-top-stack ${isDeferredMobileTopHeader ? 'mobile-sticky-top-stack--deferred-hero' : ''} ${isPublicPreviewMode ? 'has-preview-bar' : ''} ${topStackVisibilityClass}`}
            >

              {/* Mobile Top Header (Shows Catavor brand header on 404 error pages, and store header on valid pages) */}
              {error ? (
                <header className="mobile-header sticky-header">
                  <div className="container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                    <a href="/" style={{ display: 'inline-flex', alignItems: 'center', minWidth: '44px', minHeight: '44px', textDecoration: 'none' }}>
                      <span style={{
                        fontSize: '1.25rem',
                        fontWeight: 800,
                        color: 'var(--text-primary)',
                        letterSpacing: '-0.01em',
                        fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif"
                      }}>
                        Catavor
                      </span>
                    </a>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => { window.location.href = window.location.origin; }}
                      style={{
                        minHeight: '44px',
                        padding: '0 0.9rem',
                        fontSize: '0.74rem',
                        fontWeight: 800,
                        borderRadius: '0.5rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        cursor: 'pointer'
                      }}
                    >
                      <Globe size={13} />
                      <span>Portal Utama</span>
                    </button>
                  </div>
                </header>
              ) : (
                <header className={`mobile-header${activeTab !== 'admin' ? ' catavor-public-header' : ''}${isMorphingCatalogHeaderActive || (activeTab === 'about' && aboutSubView !== 'qrcode') ? ' is-floating-dock' : ''}`}>
                  <div className="container">
                    {(() => {
                      // About Page Sub-View: QR Code Sub-Page Header
                      if (activeTab === 'about' && aboutSubView === 'qrcode') {
                        return (
                          <div className="mobile-header-bar" style={{ display: 'flex', alignItems: 'center', width: '100%', gap: '0.6rem' }}>
                            <button
                              type="button"
                              onClick={() => smartBack(() => {
                                setAboutSubView('main');
                                const slug = storeSlug || getStoreSlug();
                                if (slug) {
                                  window.history.replaceState({}, '', `/${slug}/about`);
                                }
                              })}
                              className="btn-back-circle"
                              data-back="true"
                              aria-label="Kembali"
                              title="Kembali"
                            >
                              <ChevronLeft size={20} />
                            </button>

                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, minWidth: 0 }}>
                              <span style={{
                                fontSize: '0.94rem',
                                fontWeight: 800,
                                color: 'var(--text-primary)',
                                letterSpacing: '-0.01em',
                                fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif",
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                textAlign: 'center'
                              }}>
                                Bagikan Katalog
                              </span>
                            </div>

                            {/* Right spacer to balance left back button */}
                            <div style={{ width: '44px', height: '44px', flexShrink: 0 }} />
                          </div>
                        );
                      }

                      // Admin Panel Sub-Pages Header
                      if (activeTab === 'admin' && adminSubTab !== 'menu') {
                        const isRootMerchantTab = adminSubTab === 'items' || (adminSubTab === 'settings' && (!mobileSettingsTab || mobileSettingsTab === 'menu'));

                        const getSubPageMeta = () => {
                          switch (adminSubTab) {
                            case 'analytics':
                              return {
                                title: 'Statistik & Analitika',
                                subtitle: 'Ringkasan Trafik'
                              };
                            case 'ads':
                              return {
                                title: 'Promosi & Iklan',
                                subtitle: 'Slot Etalase & Kampanye'
                              };
                            case 'items':
                              return {
                                title: 'Kelola Inventaris',
                                subtitle: `${catalogMetrics?.total_items ?? totalCatalogItemsCount} Item Katalog`
                              };
                            case 'subscription':
                              return {
                                title: mobileSubPageView === 'checkout' ? 'Checkout Langganan' :
                                  mobileSubPageView === 'downgrade_confirm' ? 'Konfirmasi Downgrade' :
                                    mobileSubPageView === 'orders' ? 'Riwayat Tagihan' : 'Paket & Langganan',
                                subtitle: storeQuota?.plan?.name || 'Paket Merchant'
                              };
                            case 'settings':
                              if (mobileSettingsTab === 'general') return { title: 'Profil & Identitas', subtitle: '' };
                              if (mobileSettingsTab === 'contact') return { title: 'Kontak & Saluran', subtitle: '' };
                              if (mobileSettingsTab === 'about') return { title: 'Tentang Kami', subtitle: '' };
                              if (mobileSettingsTab === 'theme') return { title: 'Tema & Tampilan', subtitle: '' };
                              if (mobileSettingsTab === 'domain') return { title: 'Custom Domain', subtitle: '' };
                              if (mobileSettingsTab === 'master') return { title: 'Master Data', subtitle: 'Kategori & Wilayah' };
                              if (mobileSettingsTab === 'account') {
                                if (mobileAccountSubTab === 'profile') return { title: 'Profil Pengguna', subtitle: '' };
                                if (mobileAccountSubTab === 'devices') return { title: 'Sesi & Perangkat', subtitle: '' };
                                if (mobileAccountSubTab === 'audit_logs') return { title: 'Riwayat Log', subtitle: activityLoading && activityLogs.length === 0 ? 'Memuat...' : `${activityTotal.toLocaleString('id-ID')} Rekaman` };
                                if (mobileAccountSubTab === 'danger') return { title: 'Penutupan Akun', subtitle: '' };
                                return { title: 'Akun & Keamanan', subtitle: '' };
                              }
                              if (mobileSettingsTab === 'security') return { title: 'Perangkat & Sesi', subtitle: '' };
                              if (mobileSettingsTab === 'danger') return { title: 'Penutupan Akun', subtitle: '' };
                              return { title: 'Pengaturan Katalog', subtitle: '' };
                            case 'help':
                              if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
                                if (isCreatingTicket) return { title: 'Banding Kepatuhan', subtitle: '' };
                                if (selectedTicket) return { title: `Banding #${selectedTicket.ticket_number || selectedTicket.id}`, subtitle: '' };
                                return { title: 'Banding Kepatuhan', subtitle: '' };
                              }
                              if (isCreatingTicket) return { title: 'Buat Tiket Baru', subtitle: '' };
                              if (selectedTicket) return { title: `#${selectedTicket.ticket_number || selectedTicket.id}`, subtitle: '' };
                              return { title: 'Pusat Bantuan', subtitle: '' };
                            case 'policies':
                              return { title: 'Ketentuan & Kebijakan', subtitle: 'Pedoman Regulasi Platform' };
                            case 'notifications':
                              if (selectedNotification) {
                                return {
                                  title: 'Detail Notifikasi',
                                  subtitle: ''
                                };
                              }
                              return { title: 'Notifikasi', subtitle: unreadCount > 0 ? `${unreadCount} Belum Dibaca` : '' };
                            case 'profile':
                              return { title: 'Profil Akun', subtitle: '' };
                            case 'audit_logs':
                              return { title: 'Riwayat Log', subtitle: activityLoading && activityLogs.length === 0 ? 'Memuat...' : `${activityTotal.toLocaleString('id-ID')} Rekaman` };
                            case 'share':
                              return { title: 'Bagikan Katalog', subtitle: '' };
                            default:
                              return { title: 'Dashboard Admin', subtitle: '' };
                          }
                        };

                        const subPageMeta = getSubPageMeta();

                        return (
                          <div className="mobile-header-bar" style={{ display: 'flex', alignItems: 'center', width: '100%', gap: '0.65rem' }}>
                            {!isRootMerchantTab ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const slug = storeSlug || getStoreSlug() || resolveActiveStoreSlug();

                                  // Dedicated Smart Back navigation for mobile Subscription feature
                                  if (adminSubTab === 'subscription') {
                                    if (mobileSubPageView !== 'plans') {
                                      if (typeof window !== 'undefined' && window.history.state?.subView) {
                                        window.history.back();
                                      } else {
                                        setMobileSubPageView('plans');
                                        if (slug) {
                                          window.history.replaceState({}, '', `/${slug}/admin/subscription`);
                                        }
                                      }
                                      return;
                                    }
                                    smartBack(() => {
                                      setAdminSubTab('menu');
                                      if (slug) {
                                        window.history.replaceState({}, '', `/${slug}/admin`);
                                      }
                                    });
                                    return;
                                  }

                                  smartBack(() => {
                                    if (adminSubTab === 'help') {
                                      const isStoreSuspended = settings.dormancy_status === 'suspended' || settings.is_suspended;
                                      if (isStoreSuspended) {
                                        setIsCreatingTicket(false);
                                        setSelectedTicket(null);
                                        setTicketNewAttachments([]);
                                        setAdminSubTab('menu');
                                        try {
                                          sessionStorage.removeItem('catavor_merchant_active_ticket_id');
                                          sessionStorage.removeItem('catavor_merchant_active_ticket_data');
                                        } catch { }
                                        if (slug) {
                                          window.history.replaceState({}, '', `/${slug}/admin`);
                                        }
                                      } else if (isCreatingTicket) {
                                        setIsCreatingTicket(false);
                                        setTicketNewAttachments([]);
                                      } else if (selectedTicket) {
                                        setSelectedTicket(null);
                                        try {
                                          sessionStorage.removeItem('catavor_merchant_active_ticket_id');
                                          sessionStorage.removeItem('catavor_merchant_active_ticket_data');
                                        } catch { }
                                        if (slug) {
                                          window.history.replaceState({}, '', `/${slug}/admin/help`);
                                        }
                                      } else {
                                        setAdminSubTab('menu');
                                        setSelectedTicket(null);
                                        try {
                                          sessionStorage.removeItem('catavor_merchant_active_ticket_id');
                                          sessionStorage.removeItem('catavor_merchant_active_ticket_data');
                                        } catch { }
                                        setIsCreatingTicket(false);
                                        if (slug) {
                                          window.history.replaceState({}, '', `/${slug}/admin`);
                                        }
                                      }
                                    } else if (adminSubTab === 'settings' && mobileSettingsTab && mobileSettingsTab !== 'menu') {
                                      if (mobileSettingsTab === 'account' && mobileAccountSubTab !== 'menu') {
                                        setMobileAccountSubTab('menu');
                                        if (slug) {
                                          window.history.replaceState({}, '', `/${slug}/admin/settings/account`);
                                        }
                                      } else {
                                        setMobileSettingsTab('menu');
                                        setMobileAccountSubTab('menu');
                                        if (slug) {
                                          window.history.replaceState({}, '', `/${slug}/admin/settings`);
                                        }
                                      }
                                    } else if (adminSubTab === 'share') {
                                      setAdminSubTab('menu');
                                      if (slug) {
                                        window.history.replaceState({}, '', `/${slug}/admin`);
                                      }
                                    } else if (adminSubTab === 'notifications') {
                                      if (selectedNotification) {
                                        setSelectedNotification(null);
                                        if (slug) {
                                          window.history.replaceState({}, '', `/${slug}/admin/notifications`);
                                        }
                                      } else {
                                        setAdminSubTab('menu');
                                        if (slug) {
                                          window.history.replaceState({}, '', `/${slug}/admin`);
                                        }
                                      }
                                    } else {
                                      setAdminSubTab('menu');
                                      setSelectedTicket(null);
                                      setIsCreatingTicket(false);
                                      if (slug) {
                                        window.history.replaceState({}, '', `/${slug}/admin`);
                                      }
                                    }
                                    try {
                                      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
                                    } catch {
                                      window.scrollTo(0, 0);
                                    }
                                  });
                                }}
                                className="btn-back-circle"
                                data-back="true"
                                aria-label="Kembali"
                                title="Kembali"
                              >
                                <ChevronLeft size={20} />
                              </button>
                            ) : (
                              <div style={{
                                width: '34px',
                                height: '34px',
                                borderRadius: '0.6rem',
                                background: 'var(--primary-glow)',
                                border: '1px solid var(--border-light)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'var(--primary)',
                                flexShrink: 0
                              }}>
                                {adminSubTab === 'items' ? <Layers size={18} /> : <Settings size={18} />}
                              </div>
                            )}

                            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, justifyContent: 'center' }}>
                              <span style={{
                                fontSize: '0.96rem',
                                fontWeight: 800,
                                color: 'var(--text-primary)',
                                letterSpacing: '-0.01em',
                                fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif",
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                textAlign: 'left'
                              }}>
                                {subPageMeta.title}
                              </span>
                              {subPageMeta.subtitle ? (
                                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'left', marginTop: '-1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {subPageMeta.subtitle}
                                </span>
                              ) : null}
                            </div>

                            {adminSubTab === 'items' && (totalCatalogItemsCount > 0 || paginatedAdminItems.length > 0) && (
                              <button
                                type="button"
                                className="btn-primary"
                                disabled={settings.dormancy_status === 'suspended' || settings.is_suspended}
                                style={{
                                  minHeight: '44px',
                                  padding: '0.4rem 0.75rem',
                                  borderRadius: '0.5rem',
                                  fontSize: '0.75rem',
                                  fontWeight: 800,
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  cursor: (settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'not-allowed' : 'pointer',
                                  opacity: (settings.dormancy_status === 'suspended' || settings.is_suspended) ? 0.5 : 1,
                                  whiteSpace: 'nowrap',
                                  flexShrink: 0
                                }}
                                onClick={() => {
                                  if (settings.dormancy_status === 'suspended' || settings.is_suspended) return;
                                  openCreateSheet();
                                }}
                                title={(settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'Toko sedang dibekukan sementara' : ''}
                              >
                                <Plus size={14} />
                                <span>{(settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'Terkunci' : 'Tambah'}</span>
                              </button>
                            )}

                            {adminSubTab === 'help' && !isCreatingTicket && !selectedTicket && tickets.length > 0 && (
                              <button
                                type="button"
                                className="btn-primary"
                                style={{
                                  minHeight: '44px',
                                  padding: '0.35rem 0.85rem',
                                  borderRadius: '0.55rem',
                                  fontSize: '0.72rem',
                                  fontWeight: 800,
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.2rem',
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap',
                                  flexShrink: 0
                                }}
                                onClick={() => {
                                  setTicketNewAttachments([]);
                                  setIsCreatingTicket(true);
                                }}
                              >
                                <Plus size={13} />
                                <span>Tiket Baru</span>
                              </button>
                            )}
                          </div>
                        );
                      }

                      // Merchant Dashboard Header Bar (When in Admin Main Menu)
                      if (activeTab === 'admin' && adminSubTab === 'menu') {
                        const planCode = storeQuota?.plan?.code || settings.plan || 'free';
                        const planName = storeQuota?.plan?.name || (
                          planCode === 'pro_business' ? 'Pro Bisnis' :
                            planCode === 'pro_starter' ? 'Pro Starter' :
                              planCode === 'pro' ? 'Pro' : 'Gratis'
                        );
                        const isPro = planCode === 'pro_business' || planCode === 'pro_starter' || planCode === 'pro';

                        return (
                          <div className="mobile-header-bar" style={{ gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
                            {/* Left: Tappable Store Selector */}
                            <button
                              type="button"
                              onClick={openStoreChooserModal}
                              style={{
                                minHeight: '44px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.55rem',
                                background: 'none',
                                border: 'none',
                                padding: '0.2rem 0.3rem',
                                borderRadius: '0.6rem',
                                cursor: 'pointer',
                                textAlign: 'left',
                                minWidth: 0,
                                flex: 1
                              }}
                              title="Ganti Profil Katalog"
                            >
                              <div style={{
                                width: '34px',
                                height: '34px',
                                borderRadius: '0.5rem',
                                backgroundColor: 'var(--primary-glow)',
                                color: 'var(--primary)',
                                border: '1px solid var(--border-light)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 800,
                                fontSize: '0.9rem',
                                flexShrink: 0,
                                overflow: 'hidden'
                              }}>
                                {settings.store_logo_url ? (
                                  <img src={settings.store_logo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : (
                                  <span>{(settings.store_title || storeSlug || 'K').charAt(0).toUpperCase()}</span>
                                )}
                              </div>
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                  <span style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {settings.store_title || storeSlug || 'Katalog'}
                                  </span>
                                  <ChevronDown size={14} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                                </div>
                                <span style={{
                                  fontSize: '0.62rem',
                                  fontWeight: 800,
                                  color: isSuspendedAccountState ? 'var(--status-danger-text, #b91c1c)' : (isPro ? 'var(--primary-strong, var(--primary))' : 'var(--text-muted)'),
                                  letterSpacing: '0.03em',
                                  textTransform: 'uppercase'
                                }}>
                                  {isSuspendedAccountState ? 'Dibekukan Sementara' : planName}
                                </span>
                              </div>
                            </button>

                            {/* Right Action Buttons */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                              {isSuspendedAccountState ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={openStoreChooserModal}
                                    title="Ganti Profil Katalog Toko"
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      gap: '0.35rem',
                                      minHeight: '44px',
                                      padding: '0 0.75rem',
                                      background: 'var(--primary-glow, rgba(16, 185, 129, 0.12))',
                                      border: '1px solid var(--primary, #10b981)',
                                      borderRadius: '0.55rem',
                                      color: 'var(--primary, #10b981)',
                                      fontSize: '0.74rem',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      flexShrink: 0
                                    }}
                                  >
                                    <Store size={13} style={{ strokeWidth: 2, flexShrink: 0 }} />
                                    <span>Ganti Profil</span>
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    className="header-more-btn"
                                    onClick={() => {
                                      setAdminSubTab('notifications');
                                      if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/notifications`);
                                    }}
                                    style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                    title="Notifikasi"
                                    aria-label="Notifikasi"
                                  >
                                    <Bell size={17} style={{ color: 'var(--text-secondary)' }} />
                                    {(unreadCount > 0 || unreadTicketsCount > 0) && (
                                      <span style={{
                                        position: 'absolute',
                                        top: '4px',
                                        right: '4px',
                                        width: '8px',
                                        height: '8px',
                                        borderRadius: '50%',
                                        backgroundColor: 'var(--danger, #ef4444)',
                                        boxShadow: '0 0 8px #ef4444',
                                        animation: 'pulse 1.8s infinite'
                                      }} />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    className="header-more-btn"
                                    onClick={() => setActionMenuData({ type: 'admin_menu' })}
                                    title="Menu Opsi Katalog"
                                    aria-label="Menu Opsi Katalog"
                                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                  >
                                    <MoreVertical size={18} style={{ color: 'var(--text-primary)' }} />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      }

                      // Standard Store Header (Shown on Store Catalog, About, Articles, etc.)
                      const titleText = settings.store_title || 'Catavor';
                      const isStoreVerified = Boolean(settings?.is_verified || settings?.has_verified_badge);
                      const isCompactDeferredBar = isDeferredMobileTopHeader;
                      const isDeferredBarHidden = isCompactDeferredBar && !isDeferredCompactHeaderVisible;

                      // Unified Morphing Header Capsule (Opsi 1): Active when user has scrolled past in-flow catalog filter
                      if (isMorphingCatalogHeaderActive || (isExitingDeferredMorph && !isDeferredCompactHeaderVisible)) {
                        const trimmedQuery = (search || '').trim();
                        const hasAnyActiveFilter = Boolean(trimmedQuery) || activeCatalogFilterCount > 0;
                        const capsuleText = trimmedQuery
                          ? trimmedQuery
                          : activeScopeLabel
                            ? `Cari · ${activeScopeLabel}`
                            : 'Cari di katalog...';

                        if (isHeaderSearchOpen) {
                          const isHeaderSearchBusy = Boolean(isCatalogLoading) || String(search || '').trim() !== String(debouncedSearch || '').trim();
                          return (
                            <div className="morph-expanded-search-shell">
                              <div className="morph-expanded-row">
                                <div className="morph-expanded-input-wrap">
                                  {isHeaderSearchBusy ? (
                                    <Loader
                                      size={15}
                                      className="animate-spin"
                                      style={{
                                        position: 'absolute',
                                        left: '0.8rem',
                                        color: 'var(--primary-strong, var(--primary))',
                                        pointerEvents: 'none',
                                      }}
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <Search
                                      size={15}
                                      style={{
                                        position: 'absolute',
                                        left: '0.8rem',
                                        color: 'var(--primary-strong, var(--primary))',
                                        pointerEvents: 'none',
                                      }}
                                    />
                                  )}
                                  <input
                                    ref={headerSearchInputRef}
                                    type="text"
                                    className="morph-expanded-input"
                                    aria-label="Cari item katalog"
                                    placeholder="Cari item katalog..."
                                    value={search || ''}
                                    onChange={(e) => setSearch?.(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Escape' || e.key === 'Enter') {
                                        e.currentTarget.blur();
                                        setIsHeaderSearchExpanded(false);
                                      }
                                    }}
                                  />
                                  {Boolean(search) && (
                                    <button
                                      type="button"
                                      aria-label="Hapus pencarian"
                                      onClick={() => {
                                        setSearch?.('');
                                        headerSearchInputRef.current?.focus({ preventScroll: true });
                                      }}
                                      className="search-clear-btn"
                                    >
                                      <span
                                        style={{
                                          width: '22px',
                                          height: '22px',
                                          borderRadius: '50%',
                                          backgroundColor: 'rgba(148, 163, 184, 0.2)',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                        }}
                                      >
                                        <X size={13} />
                                      </span>
                                    </button>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  className={`morph-expanded-filter-btn ${activeCatalogFilterCount > 0 ? 'is-active' : ''}`}
                                  aria-label="Filter dan urutkan katalog"
                                  title="Filter Kategori & Urutan Katalog"
                                  onClick={() => {
                                    setIsHeaderSearchExpanded(false);
                                    setShowFilterSheet?.(true);
                                  }}
                                >
                                  <SlidersHorizontal size={15} />
                                  {activeCatalogFilterCount > 0 && (
                                    <span className="morph-capsule-badge">{activeCatalogFilterCount}</span>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  className="morph-expanded-close-btn"
                                  aria-label="Tutup kolom pencarian"
                                  onClick={() => setIsHeaderSearchExpanded(false)}
                                >
                                  Tutup
                                </button>
                              </div>

                              {isHybridStore && Array.isArray(availableProductTypes) && availableProductTypes.length > 1 && (
                                <div className="morph-expanded-pills" role="group" aria-label="Filter cepat tipe produk">
                                  <button
                                    type="button"
                                    aria-pressed={(productTypeFilter || 'all') === 'all'}
                                    onClick={() => {
                                      setProductTypeFilter?.('all');
                                      setClassFilter?.('all');
                                    }}
                                    style={{
                                      minHeight: '44px',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      padding: '0.32rem 0.78rem',
                                      borderRadius: '999px',
                                      fontSize: '0.72rem',
                                      fontWeight: 700,
                                      border: (productTypeFilter || 'all') === 'all' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                      backgroundColor: (productTypeFilter || 'all') === 'all' ? 'var(--primary)' : 'var(--bg-deep)',
                                      color: (productTypeFilter || 'all') === 'all' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                      whiteSpace: 'nowrap',
                                      cursor: 'pointer',
                                      flexShrink: 0,
                                    }}
                                  >
                                    Semua ({totalCatalogItemsCount})
                                  </button>
                                  {availableProductTypes.map((typeKey: string) => {
                                    const isSelected = productTypeFilter === typeKey;
                                    const label = productTypeLabelMap[typeKey] || typeKey;
                                    const count = productTypeCounts?.[typeKey] ?? 0;
                                    return (
                                      <button
                                        key={typeKey}
                                        type="button"
                                        aria-pressed={isSelected}
                                        onClick={() => {
                                          setProductTypeFilter?.(typeKey);
                                          setClassFilter?.('all');
                                        }}
                                        style={{
                                          minHeight: '44px',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          padding: '0.32rem 0.78rem',
                                          borderRadius: '999px',
                                          fontSize: '0.72rem',
                                          fontWeight: 700,
                                          border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                          backgroundColor: isSelected ? 'var(--primary)' : 'var(--bg-deep)',
                                          color: isSelected ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                          whiteSpace: 'nowrap',
                                          cursor: 'pointer',
                                          flexShrink: 0,
                                        }}
                                      >
                                        {label} ({count})
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        }

                        return (
                          <div className="mobile-header-bar mobile-header-bar--public mobile-header-bar--morph">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', minWidth: 0, maxWidth: '46%' }}>
                              <button
                                type="button"
                                className="morph-brand-anchor"
                                tabIndex={isDeferredBarHidden ? -1 : 0}
                                aria-label={`Kembali ke puncak katalog ${titleText}`}
                                title={titleText}
                                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                              >
                                <span className="morph-brand-emblem" aria-hidden="true">
                                  {settings.store_logo_url ? (
                                    <img
                                      src={settings.store_logo_url}
                                      alt=""
                                      width={32}
                                      height={32}
                                      decoding="async"
                                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                    />
                                  ) : (
                                    titleText.charAt(0).toUpperCase()
                                  )}
                                </span>
                                <span className="morph-brand-title">{titleText}</span>
                              </button>
                              <PublicVerifiedBadge isVerified={isStoreVerified} size="sm" />
                            </div>

                            <div
                              className={`morph-header-capsule ${hasAnyActiveFilter ? 'is-filtered' : ''}`}
                              role="group"
                              aria-label="Pencarian dan filter katalog"
                            >
                              <button
                                type="button"
                                className="morph-capsule-search-trigger"
                                tabIndex={isDeferredBarHidden ? -1 : 0}
                                aria-label={trimmedQuery ? `Ubah pencarian ${trimmedQuery}` : 'Buka pencarian katalog'}
                                onClick={() => setIsHeaderSearchExpanded(true)}
                              >
                                <Search
                                  size={14}
                                  style={{ color: 'var(--primary-strong, var(--primary))', flexShrink: 0 }}
                                />
                                <span className={`morph-capsule-search-label ${trimmedQuery ? 'is-query' : ''}`}>
                                  {capsuleText}
                                </span>
                              </button>
                              <span className="morph-capsule-divider" aria-hidden="true" />
                              <button
                                type="button"
                                className={`morph-capsule-filter-trigger ${activeCatalogFilterCount > 0 ? 'is-active' : ''}`}
                                tabIndex={isDeferredBarHidden ? -1 : 0}
                                aria-label="Filter dan urutkan katalog"
                                title="Filter Kategori & Urutan Katalog"
                                onClick={() => setShowFilterSheet?.(true)}
                              >
                                <SlidersHorizontal size={15} />
                                {activeCatalogFilterCount > 0 && (
                                  <span className="morph-capsule-badge">{activeCatalogFilterCount}</span>
                                )}
                              </button>
                            </div>

                            <button
                              type="button"
                              className="header-more-btn"
                              tabIndex={isDeferredBarHidden ? -1 : 0}
                              onClick={() => setActionMenuData({ type: 'store' })}
                              aria-label="Menu & Opsi Katalog"
                              title="Menu & Opsi Katalog"
                            >
                              <MoreVertical size={18} style={{ color: 'var(--primary-strong, var(--primary))' }} />
                            </button>
                          </div>
                        );
                      }

                      const isStoreActiveForHeader =
                        settings.dormancy_status !== 'suspended' &&
                        !settings.is_suspended &&
                        settings.dormancy_status !== 'banned';
                      const isAboutMainHeader = activeTab === 'about' && aboutSubView !== 'qrcode';
                      const useScrollToTopBrandButton = isCompactDeferredBar || isAboutMainHeader;

                      const brandEmblemNode = (
                        <span className="catavor-header-logo-emblem" aria-hidden="true">
                          {settings.store_logo_url ? (
                            <img
                              src={settings.store_logo_url}
                              alt=""
                              width={32}
                              height={32}
                              decoding="async"
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                          ) : (
                            titleText.charAt(0).toUpperCase()
                          )}
                        </span>
                      );

                      return (
                        <div className="mobile-header-bar mobile-header-bar--public mobile-header-bar--public-brand">
                          {useScrollToTopBrandButton ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', minWidth: 0, flex: 1 }}>
                              <button
                                type="button"
                                className="public-header-brand-anchor"
                                tabIndex={isDeferredBarHidden ? -1 : 0}
                                aria-label={`Kembali ke puncak halaman ${titleText}`}
                                title={titleText}
                                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                              >
                                {brandEmblemNode}
                                <span className="public-header-title-stack">
                                  <span className="public-header-store-name">{titleText}</span>
                                  {isAboutMainHeader && (
                                    <span className="public-header-eyebrow">Tentang Kami</span>
                                  )}
                                </span>
                              </button>
                              <PublicVerifiedBadge isVerified={isStoreVerified} size="sm" />
                            </div>
                          ) : (
                            <div className="public-header-brand-anchor">
                              {brandEmblemNode}
                              <div className="public-header-title-stack">
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem', minWidth: 0 }}>
                                  <h1 className="public-header-store-name" title={titleText}>
                                    {titleText}
                                  </h1>
                                  <PublicVerifiedBadge isVerified={isStoreVerified} size="sm" />
                                </div>
                              </div>
                            </div>
                          )}

                          {isStoreActiveForHeader ? (
                            <div className="public-header-actions">
                              <button
                                type="button"
                                className="header-more-btn"
                                tabIndex={isDeferredBarHidden ? -1 : 0}
                                onClick={() => setActionMenuData({ type: activeTab === 'admin' ? 'admin_menu' : 'store' })}
                                aria-label={activeTab === 'admin' ? 'Menu Opsi Pengelola' : 'Menu & Opsi Katalog'}
                                title={activeTab === 'admin' ? 'Menu Opsi Pengelola' : 'Menu & Opsi Katalog'}
                              >
                                <MoreVertical size={18} style={{ color: 'var(--primary-strong, var(--primary))' }} />
                              </button>
                            </div>
                          ) : (
                            <div style={{ width: '44px', height: '44px', flexShrink: 0 }} />
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </header>
              )}
            </div>
          )}

          <div className="animate-fade-in" style={{ paddingBottom: (isBottomNavVisible && !isSuspendedAccountState) ? '80px' : (activeTab === 'admin' && adminSubTab === 'help' && selectedTicket ? '0px' : '24px') }}>
            {/* Tabs Content */}
            <ErrorBoundary sectionName="Konten Utama (Mobile)">
              <main className="container" style={{ paddingTop: '0.65rem' }}>
                {error ? (
                  <div
                    className="animate-fade-in"
                    style={{
                      padding: '2.75rem 1.5rem 2rem 1.5rem',
                      textAlign: 'center',
                      borderRadius: '1.25rem',
                      backgroundColor: 'var(--bg-card, #ffffff)',
                      border: '1px solid var(--border-light, #e2e8f0)',
                      boxShadow: '0 10px 30px -5px rgba(15, 23, 42, 0.05), 0 4px 6px -2px rgba(15, 23, 42, 0.03)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '1.15rem',
                      margin: '1.25rem 0 2rem 0',
                      position: 'relative'
                    }}
                  >
                    {/* Status Badge */}
                    {(() => {
                      const activeErrorSlug = storeSlug || getStoreSlug?.() || '';
                      const lastStoreErr = getLastStoreProfileError(activeErrorSlug);
                      const isStoreBannedPublic = lastStoreErr?.code === 'STORE_BANNED';
                      const notFoundCopy = getNotFoundCopy({
                        storeSlug,
                        host: typeof window !== 'undefined' ? window.location.host : 'catavor.com',
                        pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
                      });
                      return (
                        <>
                          <div style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            padding: '0.28rem 0.85rem',
                            borderRadius: '9999px',
                            backgroundColor: 'rgba(30, 58, 138, 0.06)',
                            border: '1px solid rgba(30, 58, 138, 0.14)',
                            color: 'var(--primary, #1e3a8a)',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            letterSpacing: '0.04em',
                            textTransform: 'uppercase'
                          }}>
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--primary, #1e3a8a)' }} />
                            {isStoreBannedPublic ? 'Katalog Tidak Tersedia' : notFoundCopy.badge}
                          </div>

                          {/* Premium Icon Badge */}
                          <div
                            style={{
                              width: '76px',
                              height: '76px',
                              borderRadius: '1.25rem',
                              backgroundColor: 'rgba(30, 58, 138, 0.05)',
                              border: '1px solid rgba(30, 58, 138, 0.12)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: 'var(--primary, #1e3a8a)',
                              boxShadow: 'inset 0 1px 1px rgba(255, 255, 255, 0.9), 0 4px 12px rgba(30, 58, 138, 0.05)'
                            }}
                          >
                            {(isStoreBannedPublic || notFoundCopy.isCatalogContext) ? <Store size={36} strokeWidth={1.75} /> : <Compass size={36} strokeWidth={1.75} />}
                          </div>

                          {/* Text Content */}
                          <div style={{ maxWidth: '320px', margin: '0 auto' }}>
                            <h3 style={{
                              fontSize: '1.35rem',
                              fontWeight: 800,
                              color: 'var(--text-primary, #0f172a)',
                              marginBottom: '0.45rem',
                              letterSpacing: '-0.02em',
                              fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif"
                            }}>
                              {isStoreBannedPublic ? 'Katalog Tidak Lagi Tersedia' : notFoundCopy.title}
                            </h3>
                            <p style={{
                              fontSize: '0.85rem',
                              color: 'var(--text-muted, #64748b)',
                              lineHeight: 1.6,
                              margin: 0
                            }}>
                              {isStoreBannedPublic ? (
                                'Katalog ini tidak lagi tersedia di Catavor.'
                              ) : (
                                <>
                                  {notFoundCopy.prefix}
                                  <strong style={{ color: 'var(--text-primary, #0f172a)', fontWeight: 700 }}>{notFoundCopy.highlightTarget}</strong>
                                  {notFoundCopy.suffix}
                                </>
                              )}
                            </p>
                          </div>
                        </>
                      );
                    })()}

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', width: '100%', maxWidth: '290px', marginTop: '0.25rem' }}>
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => { window.location.href = window.location.origin; }}
                        style={{
                          minHeight: '44px',
                          padding: '0.78rem 1.25rem',
                          fontSize: '0.86rem',
                          fontWeight: 700,
                          borderRadius: '0.75rem',
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.5rem',
                          cursor: 'pointer',
                          boxShadow: '0 4px 14px rgba(30, 58, 138, 0.2)'
                        }}
                      >
                        <Compass size={17} />
                        Ke Halaman Utama Portal
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => { window.location.href = `${window.location.origin}/register`; }}
                        style={{
                          minHeight: '44px',
                          padding: '0.72rem 1.25rem',
                          fontSize: '0.84rem',
                          fontWeight: 700,
                          borderRadius: '0.75rem',
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.45rem',
                          backgroundColor: 'var(--bg-card, #ffffff)',
                          border: '1px solid var(--border-light, #cbd5e1)',
                          color: 'var(--text-primary, #0f172a)',
                          cursor: 'pointer'
                        }}
                      >
                        <Plus size={16} />
                        Buat Katalog Anda
                      </button>
                    </div>

                    {/* Brand Platform Footer */}
                    <div style={{ borderTop: '1px solid var(--border-light, #f1f5f9)', paddingTop: '0.85rem', width: '100%', marginTop: '0.25rem' }}>
                      <p style={{ fontSize: '0.72rem', color: 'var(--text-muted, #64748b)', margin: 0, fontWeight: 500 }}>
                        Powered by <strong style={{ color: 'var(--text-secondary, #64748b)', fontWeight: 700 }}>Catavor</strong> • Multi-Tenant Digital Catalog Platform
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Free Plan Branding Banner (Mobile) */}
                    {(activeTab === 'catalog' || activeTab === 'about') && (
                    <React.Suspense
                      fallback={
                        activeTab === 'about' ? (
                          <SharedAboutTabSkeleton variant="mobile" />
                        ) : (
                          <StorefrontSkeletonGate
                            slug={ctx.storeSlug || getStoreSlug?.() || null}
                            formFactor="mobile"
                            mode="catalog"
                            hideHeader={true}
                          />
                        )
                      }
                    >
                      <MobileStorefrontCatalogView ctx={catalogViewCtx} />
                    </React.Suspense>
                  )}

                    {/* ==========================================================
           TAB 3: ADMIN PANEL (MOBILE) WITH STRICT MULTI-TENANT GUARD
           ========================================================== */}
                    {activeTab === 'admin' && (
                    <React.Suspense fallback={<MobileSplashGate ctx={ctx} />}>
                      <MobileMerchantAdminShell ctx={ctx} />
                    </React.Suspense>
                  )}
                  </>
                )}
              </main>
            </ErrorBoundary>
          </div>

          {/* PREMIUM CONFIRMATION DIALOG FOR FAUNA DELETION */}
          

          {/* Fixed Bottom Navigation Bar (Hidden on Sub-pages & Deep Views, and hidden when store is suspended or unauthenticated login) */}
          {isBottomNavVisible && !isSuspendedAccountState && !(activeTab === 'admin' && !token) && (
            <ErrorBoundary sectionName="Bilah Navigasi Bawah (Mobile)">
              <nav
                data-bottom-sticky="true"
                className={`bottom-nav${!(activeTab === 'admin' && token && (isStoreOwner || Boolean(adminUser))) ? ' catavor-public-bottom-nav' : ''}`}
              >
                {activeTab === 'admin' && token && (isStoreOwner || Boolean(adminUser)) ? (
                  /* MERCHANT ADMIN BOTTOM BAR (NATIVE APP STYLE) */
                  <>
                    <button
                      type="button"
                      className={`nav-item ${adminSubTab === 'menu' ? 'active' : ''}`}
                      onClick={() => {
                        closeAllTransientOverlays();
                        setAdminSubTab('menu');
                        const slug = storeSlug || getStoreSlug() || resolveActiveStoreSlug();
                        if (slug) window.history.pushState({}, '', appendViewParam(`/${slug}/admin`));
                      }}
                    >
                      <div style={{ position: 'relative', display: 'inline-flex' }}>
                        <LayoutDashboard size={20} />
                        {unreadTicketsCount > 0 && (
                          <span style={{
                            position: 'absolute',
                            top: '-2px',
                            right: '-3px',
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            backgroundColor: '#ef4444',
                            border: '1.5px solid var(--bg-surface, #1e293b)',
                            boxShadow: '0 0 6px rgba(239, 68, 68, 0.8)'
                          }} />
                        )}
                      </div>
                      <span>Menu</span>
                    </button>
                    <button
                      type="button"
                      className={`nav-item ${adminSubTab === 'items' ? 'active' : ''}`}
                      onClick={() => {
                        closeAllTransientOverlays();
                        setAdminSubTab('items');
                        setEditId(null);
                        const slug = storeSlug || getStoreSlug() || resolveActiveStoreSlug();
                        if (slug) window.history.pushState({}, '', appendViewParam(`/${slug}/admin/items`));
                      }}
                    >
                      <Layers size={20} />
                      <span>Inventaris</span>
                    </button>
                    <button
                      type="button"
                      className={`nav-item ${adminSubTab === 'settings' ? 'active' : ''}`}
                      onClick={() => {
                        closeAllTransientOverlays();
                        setAdminSubTab('settings');
                        setMobileSettingsTab('menu');
                        const slug = storeSlug || getStoreSlug() || resolveActiveStoreSlug();
                        if (slug) window.history.pushState({}, '', appendViewParam(`/${slug}/admin/settings`));
                      }}
                    >
                      <Settings size={20} />
                      <span>Pengaturan</span>
                    </button>
                    <button
                      type="button"
                      className="nav-item"
                      onClick={() => {
                        closeAllTransientOverlays();
                        setActiveTab('catalog');
                        const slug = storeSlug || getStoreSlug() || resolveActiveStoreSlug();
                        if (slug) window.history.pushState({}, '', appendViewParam(buildPreviewStorePath(slug)));
                      }}
                    >
                      <Eye size={20} />
                      <span>Pratinjau</span>
                    </button>
                  </>
                ) : (
                  /* PUBLIC STOREFRONT BOTTOM BAR */
                  <>
                    <button
                      type="button"
                      className={`nav-item ${activeTab === 'catalog' ? 'active' : ''}`}
                      aria-current={activeTab === 'catalog' ? 'page' : undefined}
                      onClick={goToCatalog}
                    >
                      <BookOpen size={20} />
                      <span>Katalog</span>
                    </button>
                    <button
                      type="button"
                      className={`nav-item ${activeTab === 'about' ? 'active' : ''}`}
                      aria-current={activeTab === 'about' ? 'page' : undefined}
                      onClick={goToAbout}
                    >
                      <Info size={20} />
                      <span>Tentang Kami</span>
                    </button>
                    {isPublicPreviewMode && (
                      <button
                        type="button"
                        className={`nav-item ${activeTab === 'admin' ? 'active' : ''}`}
                        onClick={() => {
                          closeAllTransientOverlays();
                          setActiveTab('admin');
                          setAdminSubTab('menu');
                          const slug = storeSlug || getStoreSlug() || resolveActiveStoreSlug();
                          if (slug) window.history.pushState({}, '', appendViewParam(`/${slug}/admin`));
                        }}
                      >
                        <div style={{ position: 'relative', display: 'inline-flex' }}>
                          <LayoutDashboard size={20} />
                          {unreadTicketsCount > 0 && (
                            <span style={{
                              position: 'absolute',
                              top: '-2px',
                              right: '-3px',
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              backgroundColor: '#ef4444',
                              border: '1.5px solid var(--bg-surface, #1e293b)',
                              boxShadow: '0 0 6px rgba(239, 68, 68, 0.8)'
                            }} />
                          )}
                        </div>
                        <span>Admin</span>
                      </button>
                    )}
                  </>
                )}
              </nav>
            </ErrorBoundary>
          )}
        </>
      )
  );
};

export default MobileStorefrontAppShell;
