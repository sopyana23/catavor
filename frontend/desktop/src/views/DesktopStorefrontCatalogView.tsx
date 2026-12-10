import React, { useState } from 'react';
import { StorefrontAttributionFooter } from '../../../shared/branding/StorefrontAttributionFooter';
import { ActiveCatalogFilterChips } from '../../../shared/catalog/ActiveCatalogFilterChips';
import { countActiveCatalogFilters } from '../../../shared/catalog/productTypePills';
import { SharedCatalogEmptyState } from '../../../shared/catalog/SharedCatalogEmptyState';
import { SharedPublicProductCard } from '../../../shared/catalog/SharedPublicProductCard';
import { buildBrandMediaLightboxItem, type BrandMediaKind, type BrandMediaLightboxItem } from '../../../shared/media/brandMediaLightbox';
import { useLcpImagePreload } from '../../../shared/media/useLcpImagePreload';
import { resolveCoverObjectPosition } from '../../../shared/theme/storefrontThemeStudio';
import { buildPublicAboutPath } from '../../../shared/storefront/catalogFilterUrl';
import { AdSenseUnit } from '../components/AdSenseUnit';
import { DesktopCustomSelect } from '../components/DesktopCustomSelect';
import { DesktopLoadingGate } from '../components/DesktopLoadingGate';
import { buildWALink } from '../constants/catalogCoreDefaults';
import { useModalBackHandler } from '../utils/navigation';
import { ArrowRight, Building2, Clock, FileCode, Flag, Globe, Info, Layers, Loader, MapPin, MessageCircle, MoreVertical, Package, PawPrint, RotateCcw, Search, Share2, ShieldAlert, Sparkles, Sprout, Utensils, Wrench, X } from 'lucide-react';

const DesktopStorefrontAboutTab = React.lazy(() => import('../views/DesktopStorefrontAboutTab').then(m => ({ default: m.DesktopStorefrontAboutTab })))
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
                  {settings.about_location}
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
              window.history.pushState({}, '', buildPublicAboutPath(activeSlug, window.location.search));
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
            {activePublicTab === 'about' ? <React.Suspense
              fallback={
                <DesktopLoadingGate
                  storeSlug={storeSlug}
                  settings={settings}
                  settingsForm={settings}
                  platformBranding={{ siteTitle: 'Catavor' }}
                  dynamicPlatformLightLogo=""
                  getStoreSlug={getStoreSlug}
                  isMerchantAdmin={false}
                />
              }
            >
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
</React.Suspense> : (
          <>
            {/* Free Plan Branding Banner (Desktop) */}
            {settings.plan === 'free' && settings.dormancy_status !== 'suspended' && (
              <div
                className="glass-panel animate-fade-in"
                style={{
                  padding: '0.75rem 1.25rem',
                  borderRadius: '0.85rem',
                  background: 'linear-gradient(135deg, var(--primary-glow) 0%, var(--bg-card) 100%)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  marginBottom: '1.5rem',
                  boxShadow: '0 4px 20px var(--primary-glow)',
                  backdropFilter: 'blur(12px)',
                  transition: 'all 0.3s ease'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1 }}>
                  <div style={{ 
                    width: '34px', 
                    height: '34px', 
                    borderRadius: '50%', 
                    backgroundColor: 'var(--btn-secondary-bg)', 
                    border: '1px solid var(--border-light)',
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    color: 'var(--primary-strong, var(--primary))', 
                    flexShrink: 0 
                  }}>
                    <Sparkles size={16} />
                  </div>
                  <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    <span>Ingin membuat katalog digital seperti <strong style={{ color: 'var(--text-primary)', fontWeight: 800 }}>{settings.store_title || 'toko ini'}</strong>?</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStoreSlug(null);
                    setPortalTab('register');
                    setRegisterStep(1);
                  }}
                  style={{
                    padding: '0.5rem 1.15rem',
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    borderRadius: '0.6rem',
                    backgroundColor: 'var(--primary)',
                    backgroundImage: 'linear-gradient(135deg, var(--primary) 0%, var(--primary-hover) 100%)',
                    color: 'var(--on-primary, #ffffff)',
                    border: 'none',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    boxShadow: '0 2px 10px var(--primary-glow)',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}
                >
                  <span>Buat Katalog Gratis</span>
                  <ArrowRight size={14} style={{ flexShrink: 0 }} />
                </button>
              </div>
            )}

            {/* Unified Store Hero & Tabs are mounted at the top of customer view */}



            {/* Loading & Error States */}
            {loading && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '300px', gap: '1rem' }}>
                <Loader className="animate-spin" size={40} style={{ color: 'var(--primary)' }} />
                <p style={{ color: 'var(--text-secondary)' }}>Memuat katalog produk...</p>
              </div>
            )}

            {/* Catalog Main Content */}
            {!loading && !error && (settings.dormancy_status === 'suspended' || settings.is_suspended) ? (
              /* DORMANT / SUSPENDED CATALOG STATE (Desktop) */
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
                    backgroundColor: 'rgba(225, 29, 72, 0.08)',
                    border: '1px solid rgba(225, 29, 72, 0.2)',
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    color: '#e11d48',
                    boxShadow: '0 4px 16px rgba(225, 29, 72, 0.1)'
                  }}
                >
                  <ShieldAlert size={34} />
                </div>
                <div>
                  <div style={{ 
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    gap: '0.4rem', 
                    padding: '0.28rem 0.85rem', 
                    borderRadius: '20px', 
                    backgroundColor: 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))',
                    border: '1px solid var(--status-closed-border, rgba(220, 38, 38, 0.28))',
                    color: 'var(--status-closed-text, #991b1b)', 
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
                      backgroundColor: 'var(--status-closed-text, #991b1b)' 
                    }} />
                    Status: Ditangguhkan Sementara
                  </div>
                  <h3 style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.5rem', letterSpacing: '-0.02em' }}>
                    Profil Katalog Sedang Ditangguhkan Sementara
                  </h3>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', maxWidth: '480px', margin: '0 auto', lineHeight: 1.6 }}>
                    Akses publik ke katalog ini dinonaktifkan sementara oleh Tim Kepatuhan platform sehubungan dengan proses peninjauan kebijakan komunitas.
                  </p>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', width: '100%', maxWidth: '320px', marginTop: '0.5rem' }}>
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
                </div>
              </div>
            ) : !loading && !error && (
              <>
                {(totalCatalogItemsCount === 0 && serverCatalogItems.length === 0 && !isCatalogLoading && catalogMetrics !== null && !debouncedSearch.trim() && productTypeFilter === 'all' && classFilter === 'all' && habitatFilter === 'all') ? (
                  <SharedCatalogEmptyState
                    device="desktop"
                    storeTitle={settings.store_title}
                    canCreate={Boolean(isStoreOwner)}
                    onCreate={() => openCreateModal('physical')}
                    createLabel="Tambah Produk Pertama"
                  />
                ) : (
                  <>
                    {/* Unified Desktop Action Toolbar (Structured 2-Tier) */}
                    <section ref={desktopToolbarRef} className="desktop-action-toolbar">
                      {/* Tier 1: Search & Filter Dropdowns */}
                      <div className="desktop-toolbar-main-row">
                        <div className="search-wrapper" style={{ position: 'relative', flex: 1, minWidth: '260px' }}>
                          <Search className="search-icon" size={15} />
                          <input 
                            type="text" 
                            className="search-input catavor-filter-input" 
                            aria-label="Cari produk atau item katalog"
                            placeholder="Cari produk / item katalog..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                          />
                          {search && (
                            <button
                              type="button"
                              onClick={() => setSearch('')}
                              aria-label="Hapus pencarian"
                              style={{
                                position: 'absolute',
                                right: '0.85rem',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                background: 'var(--bg-card-hover)',
                                border: 'none',
                                color: 'var(--text-secondary)',
                                width: '22px',
                                height: '22px',
                                borderRadius: '50%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                              }}
                              title="Hapus pencarian"
                            >
                              <X size={13} />
                            </button>
                          )}
                        </div>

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

                          {countActiveCatalogFilters({
                            search,
                            productTypeFilter,
                            classFilter,
                            habitatFilter,
                            sortBy,
                          }) > 0 && (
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
                                border: '1px solid var(--primary-border, rgba(37, 99, 235, 0.28))',
                                backgroundColor: 'var(--primary-glow)',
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
                            <button
                              type="button"
                              className="desktop-chip-btn"
                              aria-pressed={productTypeFilter === 'all'}
                              onClick={() => { setProductTypeFilter('all'); setClassFilter('all'); setHabitatFilter('all'); }}
                              style={{
                                border: productTypeFilter === 'all' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                backgroundColor: productTypeFilter === 'all' ? 'var(--primary)' : 'var(--bg-card-hover)',
                                color: productTypeFilter === 'all' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)'
                              }}
                            >
                              <Layers size={13} />
                              <span>Semua ({totalCatalogItemsCount})</span>
                            </button>
                            {availableProductTypes.includes('physical') && (
                              <button
                                type="button"
                                className="desktop-chip-btn"
                                aria-pressed={productTypeFilter === 'physical'}
                                onClick={() => { setProductTypeFilter('physical'); setClassFilter('all'); setHabitatFilter('all'); }}
                                style={{
                                  border: productTypeFilter === 'physical' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                  backgroundColor: productTypeFilter === 'physical' ? 'var(--primary)' : 'var(--bg-card-hover)',
                                  color: productTypeFilter === 'physical' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)'
                                }}
                              >
                                <Package size={13} />
                                <span>Barang ({productTypeCounts.physical ?? 0})</span>
                              </button>
                            )}
                            {availableProductTypes.includes('food') && (
                              <button
                                type="button"
                                className="desktop-chip-btn"
                                aria-pressed={productTypeFilter === 'food'}
                                onClick={() => { setProductTypeFilter('food'); setClassFilter('all'); setHabitatFilter('all'); }}
                                style={{
                                  border: productTypeFilter === 'food' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                  backgroundColor: productTypeFilter === 'food' ? 'var(--primary)' : 'var(--bg-card-hover)',
                                  color: productTypeFilter === 'food' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)'
                                }}
                              >
                                <Utensils size={13} />
                                <span>Kuliner ({productTypeCounts.food ?? 0})</span>
                              </button>
                            )}
                            {availableProductTypes.includes('service') && (
                              <button
                                type="button"
                                className="desktop-chip-btn"
                                aria-pressed={productTypeFilter === 'service'}
                                onClick={() => { setProductTypeFilter('service'); setClassFilter('all'); setHabitatFilter('all'); }}
                                style={{
                                  border: productTypeFilter === 'service' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                  backgroundColor: productTypeFilter === 'service' ? 'var(--primary)' : 'var(--bg-card-hover)',
                                  color: productTypeFilter === 'service' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)'
                                }}
                              >
                                <Wrench size={13} />
                                <span>Jasa ({productTypeCounts.service ?? 0})</span>
                              </button>
                            )}
                            {availableProductTypes.includes('digital') && (
                              <button
                                type="button"
                                className="desktop-chip-btn"
                                aria-pressed={productTypeFilter === 'digital'}
                                onClick={() => { setProductTypeFilter('digital'); setClassFilter('all'); setHabitatFilter('all'); }}
                                style={{
                                  border: productTypeFilter === 'digital' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                  backgroundColor: productTypeFilter === 'digital' ? 'var(--primary)' : 'var(--bg-card-hover)',
                                  color: productTypeFilter === 'digital' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)'
                                }}
                              >
                                <FileCode size={13} />
                                <span>Digital ({productTypeCounts.digital ?? 0})</span>
                              </button>
                            )}
                            {availableProductTypes.includes('fauna') && (
                              <button
                                type="button"
                                className="desktop-chip-btn"
                                aria-pressed={productTypeFilter === 'fauna'}
                                onClick={() => { setProductTypeFilter('fauna'); setClassFilter('all'); setHabitatFilter('all'); }}
                                style={{
                                  border: productTypeFilter === 'fauna' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                  backgroundColor: productTypeFilter === 'fauna' ? 'var(--primary)' : 'var(--bg-card-hover)',
                                  color: productTypeFilter === 'fauna' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)'
                                }}
                              >
                                <PawPrint size={13} />
                                <span>Hewan ({productTypeCounts.fauna ?? 0})</span>
                              </button>
                            )}
                            {availableProductTypes.includes('plant') && (
                              <button
                                type="button"
                                className="desktop-chip-btn"
                                aria-pressed={productTypeFilter === 'plant'}
                                onClick={() => { setProductTypeFilter('plant'); setClassFilter('all'); setHabitatFilter('all'); }}
                                style={{
                                  border: productTypeFilter === 'plant' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                  backgroundColor: productTypeFilter === 'plant' ? 'var(--primary)' : 'var(--bg-card-hover)',
                                  color: productTypeFilter === 'plant' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)'
                                }}
                              >
                                <Sprout size={13} />
                                <span>Tanaman ({productTypeCounts.plant ?? 0})</span>
                              </button>
                            )}
                            {availableProductTypes.includes('property') && (
                              <button
                                type="button"
                                className="desktop-chip-btn"
                                aria-pressed={productTypeFilter === 'property'}
                                onClick={() => { setProductTypeFilter('property'); setClassFilter('all'); setHabitatFilter('all'); }}
                                style={{
                                  border: productTypeFilter === 'property' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                  backgroundColor: productTypeFilter === 'property' ? 'var(--primary)' : 'var(--bg-card-hover)',
                                  color: productTypeFilter === 'property' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)'
                                }}
                              >
                                <Building2 size={13} />
                                <span>Properti ({productTypeCounts.property ?? 0})</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </section>

                    {/* Results Counter & Active Filter Chips Bar */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.65rem', marginBottom: '1.25rem', padding: '0 0.5rem' }}>
                      <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                        Menampilkan <strong style={{ color: 'var(--text-primary)' }}>{serverCatalogItems.length}</strong> {serverPagination.totalItems > 0 ? `dari ${serverPagination.totalItems} item` : 'item'}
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
                        onResetAll={() => { setSearch(''); setClassFilter('all'); setHabitatFilter('all'); setProductTypeFilter('all'); setSortBy('newest'); }}
                      />
                    </div>

                    {isCatalogLoading ? (
                      /* Initial Server Fetch Skeleton Loader */
                      <div className="fauna-grid">
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                          <div 
                            key={i} 
                            className="glass-panel"
                            style={{ display: 'flex', flexDirection: 'column', opacity: 0.7 }}
                          >
                            <div style={{ width: '100%', aspectRatio: '1 / 1', backgroundColor: 'rgba(255,255,255,0.03)', position: 'relative', overflow: 'hidden' }}>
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
                    ) : filteredFaunas.length === 0 ? (
                      /* SEARCH NO RESULTS EMPTY STATE */
                      <div className="glass-panel animate-fade-in" style={{ padding: '3.5rem 2rem', textAlign: 'center', color: 'var(--text-secondary)', borderRadius: '1rem' }}>
                        <Search size={44} style={{ marginBottom: '0.85rem', color: 'var(--text-muted)' }} />
                        <h3 style={{ color: 'var(--text-primary)', fontSize: '1.2rem', fontWeight: 800, marginBottom: '0.35rem' }}>Item Tidak Ditemukan</h3>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Tidak ada item yang sesuai dengan kriteria pencarian atau filter katalog Anda.</p>
                        <button 
                          type="button"
                          className="btn-secondary" 
                          onClick={() => { setSearch(''); setClassFilter('all'); setHabitatFilter('all'); setProductTypeFilter('all'); }}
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
                                            setReportEmail('');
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
                  </>
                )}
              </>
            )}
          </>
        )}
        {!error && settings && !isStoreSuspended && settings.dormancy_status !== 'suspended' && settings.dormancy_status !== 'banned' && (
          <StorefrontAttributionFooter
            plan={settings.plan}
            storeTitle={settings.store_title}
            storeSlug={storeSlug || settings.slug}
          />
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
