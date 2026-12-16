import { catalogSearchCount } from '../../../shared/catalog/catalogMetricsFacets';
import React, { useState } from 'react';
import { StorefrontAttributionFooter } from '../../../shared/branding/StorefrontAttributionFooter';
import { StorefrontFreePromoBanner } from '../../../shared/branding/StorefrontFreePromoBanner';
import { ActiveCatalogFilterChips } from '../../../shared/catalog/ActiveCatalogFilterChips';
import { countActiveCatalogFilters } from '../../../shared/catalog/productTypePills';
import { SharedCatalogEmptyState } from '../../../shared/catalog/SharedCatalogEmptyState';
import { SharedPublicProductCard } from '../../../shared/catalog/SharedPublicProductCard';
import { buildBrandMediaLightboxItem, type BrandMediaKind, type BrandMediaLightboxItem } from '../../../shared/media/brandMediaLightbox';
import { useLcpImagePreload } from '../../../shared/media/useLcpImagePreload';
import { createPreloadableLazy } from '../../../shared/navigation/preloadableLazy';
import { useSmoothCatalogTransition } from '../../../shared/navigation/useSmoothCatalogTransition';
import { resolveCoverObjectPosition } from '../../../shared/theme/storefrontThemeStudio';
import { SharedAboutTabSkeleton } from '../../../shared/theme/SharedAboutTabSkeleton';
import { isPreviewPathname } from '../../../shared/custom-domain/hostContext';
import { buildPublicAboutPath } from '../../../shared/storefront/catalogFilterUrl';
import { resolveLoggedInReporterEmail } from '../../../shared/reporting/submitReport';
import { decodeHtmlEntities } from '../../../shared/text/htmlEntities';
import { PublicVerifiedBadge } from '../../../shared/compliance/PublicVerifiedBadge';
import { AdSenseUnit } from '../components/AdSenseUnit';
import { DesktopCustomSelect } from '../components/DesktopCustomSelect';
import { buildWALink } from '../constants/catalogCoreDefaults';
import { useModalBackHandler } from '../utils/navigation';
import { Building2, Clock, FileCode, Flag, Globe, Info, Layers, Loader, LogIn, MapPin, MessageCircle, MoreVertical, Package, PawPrint, RotateCcw, Search, Share2, ShieldAlert, Sprout, Utensils, Wrench, X } from 'lucide-react';

const desktopStorefrontAboutLazy = createPreloadableLazy(() => import('../views/DesktopStorefrontAboutTab').then(m => ({ default: m.DesktopStorefrontAboutTab })));
export const preloadDesktopStorefrontAboutTab = desktopStorefrontAboutLazy.preload;
const DesktopStorefrontAboutTab = desktopStorefrontAboutLazy.Component;
const ResponsiveImageLightbox = React.lazy(() => import('../../../shared/media/ResponsiveImageLightbox').then(m => ({ default: m.ResponsiveImageLightbox })))

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopStorefrontCatalogViewProps {
  activeDetailItemIdRef: any;
  activePublicTab: any;
  availableCategories: string[];
  availableProductTypes: any[];
  availableSubTypes: string[];
  catalogMetrics: any;
  categoryCounts: any;
  classFilter: any;
  debouncedSearch: any;
  desktopToolbarRef: any;
  error: any;
  fetchDetails: any;
  fetchServerCatalog: any;
  filteredFaunas: any[];
  formatRupiah: any;
  getStoreSlug: () => string | null;
  getSubtypeLabel: any;
  habitatFilter: any;
  handleSafeExternalRedirect: any;
  handleShareItem: any;
  handleShareStore: any;
  inlineSearchInputRef?: React.RefObject<HTMLInputElement | null>;
  isCatalogLoading: any;
  isFetchingMore: any;
  isStoreOwner: any;
  isStoreSuspended: any;
  loading: any;
  openCardActionMenuId: any;
  openCreateModal: any;
  platformSettings: any;
  productTypeCounts: any;
  productTypeFilter: any;
  search: any;
  serverCatalogItems: any[];
  serverPagination: any;
  setActivePublicTab: FlexibleSetter;
  setClassFilter: FlexibleSetter;
  setHabitatFilter: FlexibleSetter;
  setOpenCardActionMenuId: FlexibleSetter;
  setPortalTab: FlexibleSetter;
  setProductTypeFilter: FlexibleSetter;
  setRegisterStep: FlexibleSetter;
  setReportEmail: FlexibleSetter;
  setReportModalData: FlexibleSetter;
  setReportNotes: FlexibleSetter;
  setReportReason: FlexibleSetter;
  setSearch: FlexibleSetter;
  setSelectedFauna: FlexibleSetter;
  setShowSubscriptionModal: FlexibleSetter;
  setSortBy: FlexibleSetter;
  setStoreSlug: FlexibleSetter;
  settings: any;
  sortBy: any;
  storeSlug: any;
  storefrontWA: any;
  subTypeCounts: any;
  totalCatalogItemsCount: any;
}

export const DesktopStorefrontCatalogView: React.FC<DesktopStorefrontCatalogViewProps> = ({
  activeDetailItemIdRef,
  activePublicTab,
  availableCategories,
  availableProductTypes,
  availableSubTypes,
  catalogMetrics,
  categoryCounts,
  classFilter,
  debouncedSearch,
  desktopToolbarRef,
  error,
  fetchDetails,
  fetchServerCatalog,
  filteredFaunas,
  formatRupiah,
  getStoreSlug,
  getSubtypeLabel,
  habitatFilter,
  handleSafeExternalRedirect,
  handleShareItem,
  handleShareStore,
  inlineSearchInputRef,
  isCatalogLoading,
  isFetchingMore,
  isStoreOwner,
  isStoreSuspended,
  loading,
  openCardActionMenuId,
  openCreateModal,
  platformSettings,
  productTypeCounts,
  productTypeFilter,
  search,
  serverCatalogItems,
  serverPagination,
  setActivePublicTab,
  setClassFilter,
  setHabitatFilter,
  setOpenCardActionMenuId,
  setPortalTab,
  setProductTypeFilter,
  setRegisterStep,
  setReportEmail,
  setReportModalData,
  setReportNotes,
  setReportReason,
  setSearch,
  setSelectedFauna,
  setShowSubscriptionModal,
  setSortBy,
  setStoreSlug,
  settings,
  sortBy,
  storeSlug,
  storefrontWA,
  subTypeCounts,
  totalCatalogItemsCount
}) => {
  const storeCoverUrl = (settings?.store_cover_url || '').trim();
  const hasStoreCover = Boolean(storeCoverUrl);
  const desktopResultsStageRef = React.useRef<HTMLDivElement | null>(null);
  const [hasLoadedCatalog, setHasLoadedCatalog] = React.useState(false);
  if (!hasLoadedCatalog && !isCatalogLoading && (serverCatalogItems.length > 0 || catalogMetrics !== null)) {
    setHasLoadedCatalog(true);
  }
  const isDesktopSearchPending = String(search || '').trim() !== String(debouncedSearch || '').trim();
  const isDesktopCatalogBusy = Boolean(isCatalogLoading) || isDesktopSearchPending;
  const desktopFilterSignature = `${debouncedSearch}|${productTypeFilter}|${classFilter}|${habitatFilter}|${sortBy}`;
  React.useEffect(() => {
    if (loading || error) return;
    const timer = window.setTimeout(() => {
      void import('../views/DesktopStorefrontAboutTab');
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [loading, error]);
  const { isSettling: isDesktopResultsSettling } = useSmoothCatalogTransition({
    category: classFilter,
    resultsStageRef: desktopResultsStageRef,
    inlineFilterRef: desktopToolbarRef,
    isCatalogLoading,
    resultCount: filteredFaunas.length,
    filterSignature: desktopFilterSignature,
    topOffsetPx: 56,
    enabled: activePublicTab === 'catalog' && !loading && !error && !isStoreSuspended,
  });
  const storeLogoUrl = (settings?.store_logo_url || '').trim();
  const hasStoreLogo = Boolean(storeLogoUrl);
  const coverObjectPosition = resolveCoverObjectPosition(settings?.store_cover_position);
  const [brandMediaPreview, setBrandMediaPreview] = useState<BrandMediaLightboxItem | null>(null);

  const openBrandMediaPreview = (kind: BrandMediaKind, rawUrl?: string | null) => {
    const item = buildBrandMediaLightboxItem(kind, rawUrl, settings?.store_title);
    if (item) setBrandMediaPreview(item);
  };

  useModalBackHandler({
    isOpen: Boolean(brandMediaPreview),
    onClose: () => setBrandMediaPreview(null),
    modalId: 'desktop_brand_media_lightbox',
  });

  useLcpImagePreload(
    storeCoverUrl,
    !error &&
      activePublicTab === 'catalog' &&
      hasStoreCover &&
      Boolean(settings) &&
      settings.dormancy_status !== 'suspended' &&
      !settings.is_suspended &&
      settings.dormancy_status !== 'banned',
  );

  const renderDesktopShowcaseContent = () => (
    <>
      <div className="desktop-store-brand-left">
        <div
          className={`desktop-store-avatar${hasStoreLogo ? ' catavor-brand-media-clickable' : ''}`}
          role={hasStoreLogo ? 'button' : undefined}
          tabIndex={hasStoreLogo ? 0 : undefined}
          aria-label={hasStoreLogo ? `Lihat foto profil ${settings.store_title || 'Katalog Resmi'} ukuran penuh` : undefined}
          onClick={hasStoreLogo ? (e) => { e.stopPropagation(); openBrandMediaPreview('logo', storeLogoUrl); } : undefined}
          onKeyDown={hasStoreLogo ? (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openBrandMediaPreview('logo', storeLogoUrl);
            }
          } : undefined}
        >
          {hasStoreLogo ? (
            <img
              src={storeLogoUrl}
              alt={settings.store_title}
              width={116}
              height={116}
              loading="eager"
              decoding="async"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            (settings.store_title || storeSlug || 'C').charAt(0).toUpperCase()
          )}
        </div>
        <div className="desktop-store-meta">
          <div className="desktop-store-title-row">
            <h1 className="desktop-store-title" style={{ margin: 0 }}>
              {settings.store_title || 'Katalog Resmi'}
            </h1>
            <PublicVerifiedBadge
              isVerified={Boolean(settings?.is_verified || settings?.has_verified_badge)}
              size="md"
            />
          </div>
          <p className="desktop-store-slogan">
            {settings.store_slogan || settings.about_slogan || 'Koleksi produk dan layanan unggulan dengan kualitas terbaik dan pemesanan mudah via WhatsApp.'}
          </p>
          <div className="desktop-store-badges-row">
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <Package size={14} style={{ color: 'var(--primary-strong, var(--primary))' }} />
              <strong>{totalCatalogItemsCount}</strong> Total Item
            </span>
            {settings.about_location && (
              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', maxWidth: '100%' }}>
                <MapPin size={14} style={{ color: 'var(--accent-blue, #38bdf8)', flexShrink: 0 }} />
                <span style={{ overflowWrap: 'break-word', lineHeight: 1.35 }}>
                  {decodeHtmlEntities(settings.about_location)}
                </span>
              </span>
            )}
            {settings.show_hours && (
              <span style={{ fontSize: '0.78rem', color: 'var(--status-open-text, #065f46)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                <Clock size={14} /> Buka Layanan
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="desktop-store-actions">
        {storefrontWA.cleanNumber && (
          <a
            href={buildWALink(storefrontWA.cleanNumber, `Halo ${settings.store_title || 'Admin'}, saya ingin bertanya mengenai produk di katalog Anda.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary"
            style={{
              textDecoration: 'none',
              padding: '0.72rem 1.45rem',
              fontSize: '0.86rem',
              borderRadius: '10px',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              boxShadow: '0 4px 14px var(--primary-glow)',
              backgroundColor: 'var(--primary)',
              borderColor: 'var(--primary)',
              color: 'var(--on-primary, #ffffff)'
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
            activeDetailItemIdRef.current = null;
            setActivePublicTab('about');
            const activeSlug = storeSlug || settings?.slug || getStoreSlug?.() || '';
            if (activeSlug && typeof window !== 'undefined') {
              const isPreviewMode = typeof window !== 'undefined' && isPreviewPathname(window.location.pathname);
              window.history.pushState({}, '', buildPublicAboutPath(activeSlug, window.location.search, { isPreview: isPreviewMode }));
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="btn-secondary"
          style={{
            padding: '0.72rem 1.4rem',
            fontSize: '0.86rem',
            borderRadius: '10px',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
          title="Lihat Profil & Informasi Lengkap"
        >
          <Info size={16} style={{ color: 'var(--primary-strong, var(--primary))' }} />
          <span>Tentang Kami</span>
        </button>
      </div>
    </>
  );

  const desktopCatalogGridSkeleton = (
    <div className="fauna-grid">
      {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <div
          key={i}
          className="glass-panel"
          style={{ display: 'flex', flexDirection: 'column', opacity: 0.7 }}
        >
          <div style={{ width: '100%', aspectRatio: '1 / 1', backgroundColor: 'var(--border-light, rgba(148, 163, 184, 0.16))', position: 'relative', overflow: 'hidden' }}>
            <div style={{ width: '100%', height: '100%', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.08), transparent)', animation: 'shimmer 1.5s infinite' }} />
          </div>
          <div style={{ padding: '1.25rem 1rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', flexGrow: 1, justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <div style={{ height: '10px', width: '30%', backgroundColor: 'var(--border-light, rgba(148, 163, 184, 0.16))', borderRadius: '4px' }} />
                <div style={{ height: '10px', width: '20%', backgroundColor: 'var(--border-light, rgba(148, 163, 184, 0.16))', borderRadius: '4px' }} />
              </div>
              <div style={{ height: '16px', width: '80%', backgroundColor: 'var(--border-light, rgba(148, 163, 184, 0.22))', borderRadius: '4px', marginTop: '0.75rem' }} />
              <div style={{ height: '10px', width: '60%', backgroundColor: 'var(--border-light, rgba(148, 163, 184, 0.16))', borderRadius: '4px', marginTop: '0.5rem' }} />
            </div>
            <div style={{ height: '16px', width: '50%', backgroundColor: 'var(--border-light, rgba(148, 163, 184, 0.2))', borderRadius: '4px' }} />
          </div>
        </div>
      ))}
    </div>
  );

  return (
    (
          <>
            {/* Desktop Brand Showcase Hero (Single Brand Hub - Integrated Header) */}
            {!error && activePublicTab === 'catalog' && settings && settings.dormancy_status !== 'suspended' && !settings.is_suspended && settings.dormancy_status !== 'banned' && (
              <>
                <section
                  className={`desktop-store-showcase animate-fade-in${hasStoreCover ? ' has-store-cover' : ''}`}
                  data-has-cover={hasStoreCover ? 'true' : undefined}
                >
                  {hasStoreCover ? (
                    <>
                      <div
                        className="catavor-hero-cover-strip desktop-store-cover-strip catavor-brand-media-clickable"
                        role="button"
                        tabIndex={0}
                        aria-label={`Lihat sampul ${settings.store_title || 'Katalog Resmi'} ukuran penuh`}
                        onClick={() => openBrandMediaPreview('cover', storeCoverUrl)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openBrandMediaPreview('cover', storeCoverUrl);
                          }
                        }}
                      >
                        <img
                          src={storeCoverUrl}
                          alt={`Sampul ${settings.store_title || 'Katalog Resmi'}`}
                          width={1600}
                          height={533}
                          loading="eager"
                          decoding="async"
                          fetchPriority="high"
                          style={{ objectPosition: coverObjectPosition }}
                        />
                      </div>
                      <div className="desktop-store-showcase-body">
                        {renderDesktopShowcaseContent()}
                      </div>
                    </>
                  ) : (
                    renderDesktopShowcaseContent()
                  )}
                </section>
              </>
            )}

            {/* Public Tab Active View */}
            {activePublicTab === 'about' ? (
              loading ? (
                <SharedAboutTabSkeleton variant="desktop" />
              ) : (
                <React.Suspense fallback={<SharedAboutTabSkeleton variant="desktop" />}>
                  <DesktopStorefrontAboutTab
                    getStoreSlug={getStoreSlug}
                    handleSafeExternalRedirect={handleSafeExternalRedirect}
                    handleShareStore={handleShareStore}
                    onPreviewBrandMedia={openBrandMediaPreview}
                    setActivePublicTab={setActivePublicTab}
                    settings={settings}
                    storeSlug={storeSlug}
                    storefrontWA={storefrontWA}
                  />
                </React.Suspense>
              )
            ) : (
          <>
            {/* Unified Store Hero & Tabs are mounted at the top of customer view */}



            {/* Loading State (keeps in-flow card skeleton without spinner flash) */}
            {loading && desktopCatalogGridSkeleton}

            {/* Catalog Main Content */}
            {!loading && !error && (settings.dormancy_status === 'suspended' || settings.is_suspended) ? (
              /* DORMANT / SUSPENDED CATALOG STATE (Desktop) */
              (() => {
                const isDormancySuspend = String(settings?.suspension_reason || '').toLowerCase() === 'dormancy';
                const effectiveSlug = settings?.slug || storeSlug || getStoreSlug?.() || '';
                const ownerAppealHref = effectiveSlug
                  ? `/login?redirect=${encodeURIComponent('/' + effectiveSlug + '/admin/help')}`
                  : '/login';
                return (
              <div 
                className="glass-panel animate-fade-in" 
                style={{ 
                  padding: '3.5rem 2.5rem', 
                  textAlign: 'center', 
                  borderRadius: '1.25rem',
                  border: '1px solid var(--border-light)',
                  background: 'var(--bg-card)',
                  boxShadow: '0 12px 36px rgba(0, 0, 0, 0.06)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '1.25rem',
                  maxWidth: '640px',
                  margin: '3rem auto'
                }}
              >
                <div 
                  style={{ 
                    width: '68px', 
                    height: '68px', 
                    borderRadius: '50%', 
                    backgroundColor: isDormancySuspend ? 'rgba(245, 158, 11, 0.1)' : 'rgba(225, 29, 72, 0.08)',
                    border: isDormancySuspend ? '1px solid rgba(245, 158, 11, 0.28)' : '1px solid rgba(225, 29, 72, 0.2)',
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    color: isDormancySuspend ? '#d97706' : '#e11d48',
                    boxShadow: isDormancySuspend ? '0 4px 16px rgba(245, 158, 11, 0.12)' : '0 4px 16px rgba(225, 29, 72, 0.1)'
                  }}
                >
                  {isDormancySuspend ? <Clock size={34} /> : <ShieldAlert size={34} />}
                </div>
                <div>
                  <div style={{ 
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    gap: '0.4rem', 
                    padding: '0.28rem 0.85rem', 
                    borderRadius: '20px', 
                    backgroundColor: isDormancySuspend
                      ? 'rgba(245, 158, 11, 0.12)'
                      : 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))',
                    border: isDormancySuspend
                      ? '1px solid rgba(245, 158, 11, 0.32)'
                      : '1px solid var(--status-closed-border, rgba(220, 38, 38, 0.28))',
                    color: isDormancySuspend
                      ? '#b45309'
                      : 'var(--status-closed-text, #991b1b)', 
                    fontSize: '0.74rem', 
                    fontWeight: 800, 
                    textTransform: 'uppercase', 
                    letterSpacing: '0.5px', 
                    marginBottom: '0.75rem' 
                  }}>
                    <span style={{ 
                      width: '6px', 
                      height: '6px', 
                      borderRadius: '50%', 
                      backgroundColor: isDormancySuspend ? '#d97706' : 'var(--status-closed-text, #991b1b)' 
                    }} />
                    {isDormancySuspend ? 'Status: Nonaktif Sementara' : 'Status: Ditangguhkan Sementara'}
                  </div>
                  <h3 style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.5rem', letterSpacing: '-0.02em' }}>
                    {isDormancySuspend
                      ? 'Katalog Sedang Nonaktif Sementara'
                      : 'Profil Katalog Sedang Ditangguhkan Sementara'}
                  </h3>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', maxWidth: '480px', margin: '0 auto', lineHeight: 1.6 }}>
                    {isDormancySuspend
                      ? 'Katalog ini sedang berstatus nonaktif sementara karena tidak ada aktivitas pembaruan dari pengelola dalam beberapa waktu terakhir. Silakan kunjungi kembali nanti.'
                      : 'Akses publik ke katalog ini sedang ditangguhkan sementara selama proses peninjauan kebijakan platform. Silakan kunjungi kembali beberapa saat lagi.'}
                  </p>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', width: '100%', maxWidth: '340px', marginTop: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => { window.location.href = window.location.origin; }}
                    className="btn-secondary"
                    style={{ 
                      padding: '0.75rem 1.5rem', 
                      borderRadius: '0.75rem', 
                      fontSize: '0.88rem', 
                      fontWeight: 700, 
                      width: '100%',
                      backgroundColor: 'var(--bg-card-hover)',
                      border: '1px solid var(--border-light)',
                      color: 'var(--text-primary)',
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center', 
                      gap: '0.5rem', 
                      cursor: 'pointer', 
                      transition: 'all 0.2s ease' 
                    }}
                  >
                    <Globe size={16} />
                    <span>Ke Halaman Utama Portal</span>
                  </button>
                  <a
                    href={ownerAppealHref}
                    style={{
                      padding: '0.68rem 1.25rem',
                      borderRadius: '0.75rem',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      width: '100%',
                      textDecoration: 'none',
                      color: 'var(--primary-strong, var(--primary))',
                      backgroundColor: 'var(--primary-glow)',
                      border: '1px solid var(--border-light)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.45rem',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <LogIn size={15} />
                    <span>Ini toko saya? Masuk untuk banding</span>
                  </a>
                </div>
              </div>
                );
              })()
            ) : !loading && !error && (
              <>
                {(totalCatalogItemsCount === 0 && serverCatalogItems.length === 0 && !isCatalogLoading && catalogMetrics !== null && !debouncedSearch.trim() && productTypeFilter === 'all' && classFilter === 'all' && habitatFilter === 'all') ? (
                  <SharedCatalogEmptyState
                    device="desktop"
                    aboutHref={isPreviewPathname(window.location.pathname) ? undefined : buildPublicAboutPath(storeSlug || settings.slug || getStoreSlug?.() || '', window.location.search)}
                    storeTitle={settings.store_title}
                    canCreate={Boolean(isStoreOwner)}
                    onCreate={() => openCreateModal('physical')}
                    createLabel="Tambah Produk Pertama"
                  />
                ) : (
                  <>
                    {/* Unified Desktop Editorial Command Toolbar */}
                    {(() => {
                      const activeCount = catalogSearchCount(
                        catalogMetrics, serverPagination.totalItems,
                        { search: debouncedSearch, productTypeFilter, classFilter, habitatFilter },
                        typeof window !== 'undefined' && isPreviewPathname(window.location.pathname),
                      );
                      const desktopSearchPlaceholder =
                        activeCount > 0
                          ? `Cari di ${activeCount} koleksi...`
                          : 'Cari produk / item katalog...';
                      const desktopActiveFilterCount = countActiveCatalogFilters({
                        search,
                        productTypeFilter,
                        classFilter,
                        habitatFilter,
                        sortBy,
                      });
                      const desktopTypeChips = [
                        { id: 'all', label: 'Semua', count: totalCatalogItemsCount, Icon: Layers },
                        ...(availableProductTypes.includes('physical') ? [{ id: 'physical', label: 'Barang', count: productTypeCounts.physical ?? 0, Icon: Package }] : []),
                        ...(availableProductTypes.includes('food') ? [{ id: 'food', label: 'Kuliner', count: productTypeCounts.food ?? 0, Icon: Utensils }] : []),
                        ...(availableProductTypes.includes('service') ? [{ id: 'service', label: 'Jasa', count: productTypeCounts.service ?? 0, Icon: Wrench }] : []),
                        ...(availableProductTypes.includes('digital') ? [{ id: 'digital', label: 'Digital', count: productTypeCounts.digital ?? 0, Icon: FileCode }] : []),
                        ...(availableProductTypes.includes('fauna') ? [{ id: 'fauna', label: 'Hewan', count: productTypeCounts.fauna ?? 0, Icon: PawPrint }] : []),
                        ...(availableProductTypes.includes('plant') ? [{ id: 'plant', label: 'Tanaman', count: productTypeCounts.plant ?? 0, Icon: Sprout }] : []),
                        ...(availableProductTypes.includes('property') ? [{ id: 'property', label: 'Properti', count: productTypeCounts.property ?? 0, Icon: Building2 }] : []),
                      ];

                      return (
                        <>
                          <section ref={desktopToolbarRef} className="desktop-action-toolbar">
                            {/* Tier 1: Seamless Search + Divider + Filter Dropdowns */}
                            <div className="desktop-toolbar-main-row">
                              <div className="desktop-command-search">
                                {isDesktopCatalogBusy && hasLoadedCatalog ? (
                                  <Loader className="catavor-command-capsule__icon animate-spin" size={16} style={{ color: 'var(--primary-strong, var(--primary))' }} aria-hidden="true" />
                                ) : (
                                  <Search className="catavor-command-capsule__icon" size={16} aria-hidden="true" />
                                )}
                                <input
                                  ref={inlineSearchInputRef}
                                  type="text"
                                  className="catavor-command-capsule__input"
                                  aria-label="Cari produk atau item katalog"
                                  placeholder={desktopSearchPlaceholder}
                                  value={search}
                                  onChange={(e) => setSearch(e.target.value)}
                                />
                                {search && (
                                  <button
                                    type="button"
                                    onClick={() => setSearch('')}
                                    aria-label="Hapus pencarian"
                                    className="catavor-command-capsule__clear"
                                    title="Hapus pencarian"
                                  >
                                    <span className="catavor-command-capsule__clear-pill">
                                      <X size={13} />
                                    </span>
                                  </button>
                                )}
                              </div>

                              <span className="catavor-command-capsule__divider" aria-hidden="true" />

                              <div className="desktop-toolbar-dropdowns">
                                {/* Category Dropdown */}
                                <DesktopCustomSelect
                                  value={classFilter}
                                  onChange={(val) => setClassFilter(val)}
                                  searchable={availableCategories.length >= 5}
                                  searchPlaceholder="Cari kategori..."
                                  options={[
                                    {
                                      value: 'all',
                                      label: 'Semua Kategori',
                                      count: productTypeFilter === 'all'
                                        ? totalCatalogItemsCount
                                        : (productTypeCounts[productTypeFilter] ?? 0)
                                    },
                                    ...availableCategories.map(cat => ({
                                      value: cat,
                                      label: cat,
                                      count: categoryCounts[cat] ?? 0
                                    }))
                                  ]}
                                  placeholder="Semua Kategori"
                                  ariaLabel="Filter Kategori Produk"
                                  style={{ minWidth: '175px', width: 'auto' }}
                                  dropdownStyle={{ minWidth: '220px' }}
                                />

                                {/* Subtype Dropdown (Dynamically displayed when subcategories exist) */}
                                {availableSubTypes.length > 0 && (
                                  <DesktopCustomSelect
                                    value={habitatFilter}
                                    onChange={(val) => setHabitatFilter(val)}
                                    searchable={availableSubTypes.length >= 5}
                                    searchPlaceholder="Cari subtipe..."
                                    options={[
                                      {
                                        value: 'all',
                                        label: getSubtypeLabel(productTypeFilter) || 'Semua Subtipe',
                                      },
                                      ...availableSubTypes.map(type => ({
                                        value: type,
                                        label: type,
                                        count: subTypeCounts[type] ?? 0
                                      }))
                                    ]}
                                    placeholder={getSubtypeLabel(productTypeFilter) || 'Subtipe'}
                                    ariaLabel={getSubtypeLabel(productTypeFilter)}
                                    style={{ minWidth: '165px', width: 'auto' }}
                                    dropdownStyle={{ minWidth: '195px' }}
                                  />
                                )}

                                {/* Sort Dropdown */}
                                <DesktopCustomSelect
                                  value={sortBy}
                                  onChange={(val) => setSortBy(val as any)}
                                  options={[
                                    { value: 'newest', label: 'Terbaru' },
                                    { value: 'price_asc', label: 'Harga: Termurah' },
                                    { value: 'price_desc', label: 'Harga: Tertinggi' },
                                    { value: 'name_asc', label: 'Nama (A-Z)' },
                                    { value: 'oldest', label: 'Terlama' },
                                  ]}
                                  placeholder="Urutan Produk"
                                  ariaLabel="Urutan Produk"
                                  style={{ minWidth: '160px', width: 'auto' }}
                                  dropdownStyle={{ minWidth: '175px' }}
                                />

                                {desktopActiveFilterCount > 0 && (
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
                                    title="Reset semua filter"
                                    style={{
                                      minHeight: '42px',
                                      padding: '0 0.85rem',
                                      borderRadius: '0.6rem',
                                      border: '1px solid color-mix(in oklab, var(--primary) 30%, var(--border-light))',
                                      backgroundColor: 'color-mix(in oklab, var(--primary) 13%, var(--bg-card))',
                                      color: 'var(--primary-strong, var(--primary))',
                                      fontSize: '0.8rem',
                                      fontWeight: 700,
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.4rem',
                                      cursor: 'pointer',
                                      whiteSpace: 'nowrap'
                                    }}
                                  >
                                    <RotateCcw size={14} />
                                    <span>Reset</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Tier 2: Product Type Chips Carousel (Only shown when merchant has >1 catalog type) */}
                            {availableProductTypes.length > 1 && (
                              <div className="desktop-toolbar-chips-row">
                                <div className="desktop-toolbar-chips catavor-filter-chips-strip">
                                  {desktopTypeChips.map(({ id, label, count, Icon }) => (
                                    <button
                                      key={id}
                                      type="button"
                                      className="catavor-type-chip"
                                      aria-pressed={productTypeFilter === id}
                                      onClick={() => {
                                        setProductTypeFilter(id as any);
                                        setClassFilter('all');
                                        setHabitatFilter('all');
                                      }}
                                    >
                                      <Icon size={13} />
                                      <span>{label}</span>
                                      <span className="catavor-type-chip__count">{count}</span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </section>

                          {/* Progressive Disclosure Results Counter & Active Filter Chips Bar */}
                          {desktopActiveFilterCount > 0 && (
                            <div className="catavor-active-filters-bar" style={{ marginBottom: '1.15rem', padding: '0 0.35rem' }}>
                              <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                                Menampilkan <strong style={{ color: 'var(--text-primary)' }}>{serverCatalogItems.length}</strong> {serverPagination.totalItems > 0 ? `dari ${serverPagination.totalItems} hasil` : 'hasil'}
                              </span>
                              <ActiveCatalogFilterChips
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

                    <div
                      ref={desktopResultsStageRef}
                      className={`catavor-catalog-results-stage${isDesktopCatalogBusy && hasLoadedCatalog ? ' is-refining' : ''}${isDesktopResultsSettling ? ' is-settling' : ''}`}
                    >
                      {isDesktopCatalogBusy && hasLoadedCatalog && (
                        <div className="catavor-catalog-loading-track" aria-hidden="true" />
                      )}

                    {isCatalogLoading && !hasLoadedCatalog ? (
                      desktopCatalogGridSkeleton
                    ) : filteredFaunas.length === 0 ? (
                      /* SEARCH NO RESULTS EMPTY STATE */
                      <div className="glass-panel animate-fade-in" style={{ padding: '3.5rem 2rem', textAlign: 'center', color: 'var(--text-secondary)', borderRadius: '1rem' }}>
                        <Search size={44} style={{ marginBottom: '0.85rem', color: 'var(--text-muted)' }} />
                        <h3 style={{ color: 'var(--text-primary)', fontSize: '1.2rem', fontWeight: 800, marginBottom: '0.35rem' }}>Item Tidak Ditemukan</h3>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Tidak ada item yang sesuai dengan kriteria pencarian atau filter katalog Anda.</p>
                        <button 
                          type="button"
                          className="btn-secondary" 
                          onClick={() => { setSearch(''); setClassFilter('all'); setHabitatFilter('all'); setProductTypeFilter('all'); setSortBy('newest'); }}
                          style={{ marginTop: '1.25rem', padding: '0.55rem 1.25rem', fontSize: '0.8rem', fontWeight: 700, borderRadius: '0.5rem', cursor: 'pointer' }}
                        >
                          Reset Filter Pencarian
                        </button>
                      </div>
                    ) : (
                      <>
                        {/* Google AdSense Slim Header Leaderboard (Public Catalog Free Tier only) */}
                        <AdSenseUnit
                          storePlan={settings?.plan}
                          isAdminView={false}
                          isPublicCatalog={Boolean(storeSlug)}
                          itemCount={filteredFaunas.length}
                          isSuspended={isStoreSuspended}
                          dormancyStatus={settings?.dormancy_status}
                          isBlacklisted={Boolean(settings?.is_blacklisted)}
                          slotType="header"
                          style={{ maxWidth: '970px', margin: '0 auto 0.75rem auto', width: '100%' }}
                          settings={{ ...platformSettings, ...settings }}
                          onUpgradeClick={() => setShowSubscriptionModal(true)}
                        />

                        <div className="fauna-grid">
                          {filteredFaunas.map((fauna, faunaIdx) => (
                            <React.Fragment key={fauna.id}>
                              <SharedPublicProductCard
                                item={fauna}
                                variant="catalog"
                                className="fauna-card"
                                imagePriority={!hasStoreCover && faunaIdx < 2 ? 'high' : faunaIdx < 4 ? 'eager' : 'lazy'}
                                formatPrice={formatRupiah}
                                fallbackImageUrl="https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?auto=format&fit=crop&w=600&q=80"
                                onSelect={(it) => fetchDetails(it.id)}
                                actionSlot={
                                  <div className="card-action-popover-container" style={{ position: 'relative' }}>
                                    <button
                                      type="button"
                                      aria-label="Opsi produk"
                                      aria-expanded={openCardActionMenuId === fauna.id}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenCardActionMenuId(prev => prev === fauna.id ? null : fauna.id);
                                      }}
                                      style={{
                                        width: '30px',
                                        height: '30px',
                                        borderRadius: '8px',
                                        backgroundColor: openCardActionMenuId === fauna.id ? 'var(--primary)' : 'rgba(0, 0, 0, 0.55)',
                                        border: openCardActionMenuId === fauna.id ? '1px solid var(--primary)' : '1px solid rgba(255, 255, 255, 0.2)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        color: openCardActionMenuId === fauna.id ? 'var(--on-primary, #ffffff)' : '#ffffff',
                                        cursor: 'pointer',
                                        transition: 'all 0.15s ease',
                                        backdropFilter: 'blur(8px)',
                                        boxShadow: openCardActionMenuId === fauna.id ? '0 0 10px var(--primary-glow)' : 'none'
                                      }}
                                      onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--primary)'; e.currentTarget.style.color = 'var(--on-primary, #ffffff)'; }}
                                      onMouseLeave={(e) => { 
                                        if (openCardActionMenuId !== fauna.id) {
                                          e.currentTarget.style.backgroundColor = 'rgba(0, 0, 0, 0.55)'; 
                                          e.currentTarget.style.color = '#ffffff'; 
                                        }
                                      }}
                                      title="Opsi Produk"
                                    >
                                      <MoreVertical size={15} />
                                    </button>

                                    {openCardActionMenuId === fauna.id && (
                                      <div
                                        className="animate-scale-up catavor-action-popover"
                                        style={{
                                          position: 'absolute',
                                          top: 'calc(100% + 6px)',
                                          right: 0,
                                          width: '190px',
                                          backgroundColor: 'var(--bg-card)',
                                          border: '1px solid var(--border-light)',
                                          borderRadius: '12px',
                                          boxShadow: '0 12px 30px -4px rgba(0, 0, 0, 0.25), 0 4px 10px -2px rgba(0, 0, 0, 0.1)',
                                          zIndex: 50,
                                          padding: '0.4rem',
                                          display: 'flex',
                                          flexDirection: 'column',
                                          gap: '2px',
                                          backdropFilter: 'blur(20px)'
                                        }}
                                      >
                                        {/* Opsi 1: Bagikan Item */}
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
                                            gap: '0.65rem',
                                            width: '100%',
                                            padding: '0.55rem 0.75rem',
                                            fontSize: '0.84rem',
                                            fontWeight: 500,
                                            color: 'var(--text-primary)',
                                            background: 'none',
                                            border: 'none',
                                            borderRadius: '0.45rem',
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                            transition: 'all 0.15s ease'
                                          }}
                                          onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)'; e.currentTarget.style.color = 'var(--primary-strong, var(--primary))'; }}
                                          onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                                        >
                                          <Share2 size={15} style={{ color: 'var(--primary-strong, var(--primary))', flexShrink: 0 }} />
                                          <span>Bagikan Item</span>
                                        </button>

                                        {!isStoreOwner && (
                                          <>
                                            <div style={{ height: '1px', backgroundColor: 'var(--border-light)', margin: '0.2rem 0' }} />

                                            {/* Opsi 2: Laporkan Item */}
                                            <button
                                              type="button"
                                              onClick={async (e) => {
                                                e.stopPropagation();
                                                setOpenCardActionMenuId(null);
                                                let defaultReason = 'other';
                                                try {
                                                  const { getCatalogReportReasons } = await import('../../../shared/reporting/reportReasons');
                                                  const initialReasons = getCatalogReportReasons('item', fauna);
                                                  defaultReason = initialReasons[0]?.id || 'other';
                                                } catch {}
                                                setReportReason(defaultReason);
                                                setReportNotes('');
                                                setReportEmail(resolveLoggedInReporterEmail());
                                                setReportModalData({ type: 'item', item: fauna });
                                              }}
                                              style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '0.65rem',
                                                width: '100%',
                                                padding: '0.55rem 0.75rem',
                                                fontSize: '0.84rem',
                                                fontWeight: 500,
                                                color: 'var(--status-closed-text, #991b1b)',
                                                background: 'none',
                                                border: 'none',
                                                borderRadius: '0.45rem',
                                                cursor: 'pointer',
                                                textAlign: 'left',
                                                transition: 'all 0.15s ease'
                                              }}
                                              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))'; }}
                                              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                                            >
                                              <Flag size={15} style={{ color: 'var(--status-closed-text, #991b1b)', flexShrink: 0 }} />
                                              <span>Laporkan Item</span>
                                            </button>
                                          </>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                }
                              />

                        {faunaIdx === 5 && filteredFaunas.length >= 6 && (
                          <AdSenseUnit
                            storePlan={settings?.plan}
                            isAdminView={false}
                            isPublicCatalog={Boolean(storeSlug)}
                            itemCount={filteredFaunas.length}
                            isSuspended={isStoreSuspended}
                            dormancyStatus={settings?.dormancy_status}
                            isBlacklisted={Boolean(settings?.is_blacklisted)}
                            slotType="infeed"
                            style={{ gridColumn: '1 / -1' }}
                            settings={{ ...platformSettings, ...settings }}
                            onUpgradeClick={() => setShowSubscriptionModal(true)}
                          />
                        )}
                      </React.Fragment>
                    ))}
                  </div>

                  {/* Google AdSense Bottom Banner (Public Catalog Free Tier only) */}
                  <AdSenseUnit
                    storePlan={settings?.plan}
                    isAdminView={false}
                    isPublicCatalog={Boolean(storeSlug)}
                    itemCount={filteredFaunas.length}
                    isSuspended={isStoreSuspended}
                    dormancyStatus={settings?.dormancy_status}
                    isBlacklisted={Boolean(settings?.is_blacklisted)}
                    slotType="bottom"
                    style={{ maxWidth: '970px', margin: '0 auto 1.25rem auto', width: '100%' }}
                    settings={{ ...platformSettings, ...settings }}
                    onUpgradeClick={() => setShowSubscriptionModal(true)}
                  />

                    {/* Infinite Scroll loading indicator */}
                    {isFetchingMore && (
                      <div className="fauna-grid" style={{ marginTop: '2rem' }}>
                        {[1, 2, 3, 4].map((i) => (
                          <div 
                            key={i} 
                            className="glass-panel"
                            style={{ display: 'flex', flexDirection: 'column', height: '360px', opacity: 0.7 }}
                          >
                            <div style={{ height: '240px', backgroundColor: 'rgba(255,255,255,0.03)', position: 'relative', overflow: 'hidden' }}>
                              <div style={{ width: '100%', height: '100%', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.05), transparent)', animation: 'shimmer 1.5s infinite' }}></div>
                            </div>
                            <div style={{ padding: '1.25rem 1rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', flexGrow: 1, justifyContent: 'space-between' }}>
                              <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                  <div style={{ height: '10px', width: '30%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '2px' }}></div>
                                  <div style={{ height: '10px', width: '20%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '2px' }}></div>
                                </div>
                                <div style={{ height: '16px', width: '80%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '2px', marginTop: '0.75rem' }}></div>
                                <div style={{ height: '10px', width: '60%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '2px', marginTop: '0.5rem' }}></div>
                              </div>
                              <div style={{ height: '16px', width: '50%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '2px' }}></div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Manual Load More Button for Page >= 4 (allows accessing footer easily on massive catalogs) */}
                    {serverPagination.hasNext && serverPagination.currentPage >= 4 && !isFetchingMore && (
                      <div style={{ textAlign: 'center', marginTop: '2.5rem', marginBottom: '1.5rem' }}>
                        <button
                          type="button"
                          onClick={() => fetchServerCatalog(serverPagination.currentPage + 1, true)}
                          className="btn-primary"
                          style={{
                            padding: '0.75rem 2.2rem',
                            fontSize: '0.88rem',
                            fontWeight: 800,
                            borderRadius: '999px',
                            boxShadow: '0 4px 15px var(--primary-glow)',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.5rem'
                          }}
                        >
                          <span>Muat Lebih Banyak Item ({serverPagination.totalItems - serverCatalogItems.length} Tersisa)</span>
                        </button>
                      </div>
                    )}
                      </>
                    )}
                    </div>
                  </>
                )}
              </>
            )}
          </>
        )}
        {!loading && !error && settings && !isStoreSuspended && settings.dormancy_status !== 'suspended' && settings.dormancy_status !== 'banned' && (
          <>
            {activePublicTab === 'catalog' && (
              <StorefrontFreePromoBanner
                variant="desktop"
                plan={settings.plan}
                storeTitle={settings.store_title}
                storeSlug={storeSlug || settings.slug}
                dormancyStatus={settings.dormancy_status}
                isSuspended={isStoreSuspended}
                isBlacklisted={Boolean(settings.is_blacklisted)}
                isPreviewMode={typeof window !== 'undefined' && isPreviewPathname(window.location.pathname)}
                onCreateCatalog={() => {
                  setStoreSlug(null);
                  setPortalTab('register');
                  setRegisterStep(1);
                }}
              />
            )}
            <StorefrontAttributionFooter
              plan={settings.plan}
              storeTitle={settings.store_title}
              storeSlug={storeSlug || settings.slug}
            />
          </>
        )}
        {brandMediaPreview && (
          <React.Suspense fallback={null}>
            <ResponsiveImageLightbox
              isOpen={Boolean(brandMediaPreview)}
              images={[{ src: brandMediaPreview.src, alt: brandMediaPreview.alt, title: brandMediaPreview.title }]}
              currentIndex={0}
              onClose={() => setBrandMediaPreview(null)}
              formFactor="desktop"
              showCounter={false}
            />
          </React.Suspense>
        )}
      </>
    )
  );
};
