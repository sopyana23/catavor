import { Sparkles, ArrowRight, Loader, ShieldAlert, Clock, Globe, Search, SlidersHorizontal, Compass, Archive, MoreVertical, Tag, Info, MapPin, MessageCircle, CheckCircle2 } from 'lucide-react';
import { StorefrontAttributionFooter } from '../../../../shared/branding/StorefrontAttributionFooter';
import { SharedCatalogEmptyState } from '../../../../shared/catalog/SharedCatalogEmptyState';
import { SharedPublicProductCard } from '../../../../shared/catalog/SharedPublicProductCard';
import { buildBrandMediaLightboxItem, type BrandMediaKind, type BrandMediaLightboxItem } from '../../../../shared/media/brandMediaLightbox';
import { useLcpImagePreload } from '../../../../shared/media/useLcpImagePreload';
import { resolveCoverObjectPosition } from '../../../../shared/theme/storefrontThemeStudio';
import React, { useState } from 'react';
import { AdSenseUnit } from '../AdSenseUnit';
import { MobileImmersiveLightbox } from '../MobileImmersiveLightbox';
import { QRCodeMobileSubPage, renderAboutIcon, OperationalHoursCard, WhatsAppContactsCard, OfficialWebsiteCard, SocialMediaSection } from './MobileStoreSettingsBuilders';
import { FormattedText } from '../FormattedText';
import { useModalBackHandler } from '../../utils/navigation';

export interface MobileStorefrontCatalogViewProps {
  ctx: Record<string, any>;
}

export const MobileStorefrontCatalogView: React.FC<MobileStorefrontCatalogViewProps> = ({ ctx }) => {
  const {
    aboutSubView,
    activeTab,
    availableProductTypes,
    catalogMetrics,
    catalogStickySentinelRef,
    classFilter,
    debouncedSearch,
    error,
    filteredFaunas,
    formatPrice,
    getStoreSlug,
    habitatFilter,
    handleSafeExternalRedirect,
    hasMobileCatalogCover,
    hasMobileCatalogHero,
    isCatalogLoading,
    isCenteredBoutiqueCatalog,
    isDeferredAboutHero,
    isDeferredCompactHeaderVisible,
    isDeferredMobileTopHeader,
    isFetchingMore,
    isFilterHidden,
    isHybridStore,
    isPublicPreviewMode,
    isStoreOwner,
    isStoreSuspended,
    loading,
    loadingMore,
    onDynamicHeroPassedChange,
    openCreateSheet,
    openDetailsSheet,
    platformSettings,
    productTypeCounts,
    productTypeFilter,
    resolvedAboutLayout,
    resolvedHeroLayout,
    search,
    serverCatalogItems,
    serverPagination,
    setAboutSubView,
    setActionMenuData,
    setActiveTab,
    setAdminSubTab,
    setClassFilter,
    setHabitatFilter,
    setIsCreatingTicket,
    setNewTicketForm,
    setPortalTab,
    setProductTypeFilter,
    setRegisterStep,
    setSearch,
    setShowFilterSheet,
    setSortBy,
    setStoreSlug,
    settings,
    showToast,
    sortBy,
    storeQuota,
    storeSlug,
    storefrontWA,
    token,
    totalCatalogItemsCount,
  } = ctx;

  const centeredHeroRef = React.useRef<HTMLElement | null>(null);
  const aboutShowcaseHeroRef = React.useRef<HTMLDivElement | null>(null);
  const aboutProfileHeroRef = React.useRef<HTMLDivElement | null>(null);
  const [brandMediaPreview, setBrandMediaPreview] = useState<BrandMediaLightboxItem | null>(null);
  const openBrandMediaPreview = (kind: BrandMediaKind, rawUrl?: string | null) => {
    const item = buildBrandMediaLightboxItem(kind, rawUrl, settings?.store_title);
    if (item) setBrandMediaPreview(item);
  };

  useModalBackHandler({
    isOpen: Boolean(brandMediaPreview),
    onClose: () => setBrandMediaPreview(null),
    modalId: 'mobile_brand_media_lightbox',
  });

  React.useEffect(() => {
    if (typeof onDynamicHeroPassedChange !== 'function') return;
    if (!isDeferredMobileTopHeader) {
      onDynamicHeroPassedChange(false);
      return;
    }

    const heroEl = hasMobileCatalogHero
      ? centeredHeroRef.current
      : resolvedAboutLayout === 'showcase'
        ? aboutShowcaseHeroRef.current
        : aboutProfileHeroRef.current;

    if (!heroEl) {
      onDynamicHeroPassedChange(false);
      return;
    }

    const getPreviewOffset = () => {
      if (!isPublicPreviewMode) return 0;
      return (document.querySelector('.mobile-preview-bar') as HTMLElement | null)?.offsetHeight || 34;
    };

    const syncPassedState = () => {
      const topThreshold = getPreviewOffset() + 4;
      if ((window.scrollY || 0) <= 12) {
        onDynamicHeroPassedChange(false);
        return;
      }
      const rect = heroEl.getBoundingClientRect();
      onDynamicHeroPassedChange(rect.bottom <= topThreshold);
    };

    syncPassedState();

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      const previewOffset = getPreviewOffset();
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          const topThreshold = getPreviewOffset() + 4;
          const passed = !entry.isIntersecting && entry.boundingClientRect.bottom <= topThreshold;
          onDynamicHeroPassedChange(passed);
        },
        {
          rootMargin: `-${previewOffset}px 0px 0px 0px`,
          threshold: 0,
        },
      );
      observer.observe(heroEl);
    }

    window.addEventListener('scroll', syncPassedState, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', syncPassedState);
    };
  }, [
    isDeferredMobileTopHeader,
    hasMobileCatalogHero,
    hasMobileCatalogCover,
    isCenteredBoutiqueCatalog,
    isDeferredAboutHero,
    resolvedHeroLayout,
    resolvedAboutLayout,
    activeTab,
    aboutSubView,
    isPublicPreviewMode,
    onDynamicHeroPassedChange,
  ]);

  const storeDisplayTitle = settings?.store_title || 'Catavor';
  const storeDisplaySlogan = settings?.store_slogan || settings?.about_slogan || '';
  const storeCoverUrl = (settings?.store_cover_url || '').trim();
  const coverObjectPosition = resolveCoverObjectPosition(settings?.store_cover_position);
  const canShowStoreActionMenu =
    settings?.dormancy_status !== 'suspended' &&
    !settings?.is_suspended &&
    settings?.dormancy_status !== 'banned';
  const isMobileCoverCentered = resolvedHeroLayout === 'centered';

  useLcpImagePreload(
    storeCoverUrl,
    !error && activeTab === 'catalog' && Boolean(hasMobileCatalogCover && storeCoverUrl),
  );

  return (
    <>
      {/* Single Dynamic Storefront Header on Mobile (replaces default top bar when hero_layout === 'centered' OR when store has a Cover Banner) */}
      {hasMobileCatalogHero && (
        <header
          ref={centeredHeroRef}
          data-mobile-boutique-hero="true"
          data-has-cover={hasMobileCatalogCover ? 'true' : undefined}
          className={`mobile-storefront-hero-banner animate-fade-in${hasMobileCatalogCover ? ' has-store-cover' : ''}`}
          style={
            hasMobileCatalogCover
              ? {
                  position: 'relative',
                  padding: 0,
                  marginBottom: '0.85rem',
                  borderRadius: '1rem',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                }
              : {
                  position: 'relative',
                  padding: '1.15rem 1rem 1.05rem',
                  marginBottom: '0.85rem',
                  borderRadius: '1rem',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  gap: '0.45rem',
                }
          }
        >
          {canShowStoreActionMenu && (
            <button
              type="button"
              className={`header-more-btn mobile-hero-more-btn${hasMobileCatalogCover ? ' mobile-hero-more-btn--on-cover' : ''}`}
              onClick={(e) => { e.stopPropagation(); setActionMenuData({ type: 'store' }); }}
              aria-label="Menu & Opsi Katalog"
              title="Menu & Opsi Katalog"
            >
              <MoreVertical size={18} style={{ color: hasMobileCatalogCover ? 'var(--text-primary)' : 'var(--primary)' }} />
            </button>
          )}

          {hasMobileCatalogCover && (
            <div
              className="catavor-hero-cover-strip mobile-store-cover-strip catavor-brand-media-clickable"
              role="button"
              tabIndex={0}
              aria-label={`Lihat sampul ${storeDisplayTitle} ukuran penuh`}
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
                alt={`Sampul ${storeDisplayTitle}`}
                loading="eager"
                decoding="async"
                fetchPriority="high"
                style={{ objectPosition: coverObjectPosition }}
              />
            </div>
          )}

          <div
            className={hasMobileCatalogCover ? `mobile-storefront-hero-body${isMobileCoverCentered ? ' is-centered' : ' is-aligned-start'}` : undefined}
            style={
              hasMobileCatalogCover
                ? undefined
                : {
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    gap: '0.45rem',
                    width: '100%',
                  }
            }
          >
            <div
              className={`catavor-about-logo mobile-storefront-hero-avatar${settings.store_logo_url ? ' catavor-brand-media-clickable' : ''}`}
              role={settings.store_logo_url ? 'button' : undefined}
              tabIndex={settings.store_logo_url ? 0 : undefined}
              aria-label={settings.store_logo_url ? `Lihat foto profil ${storeDisplayTitle} ukuran penuh` : undefined}
              onClick={settings.store_logo_url ? (e) => { e.stopPropagation(); openBrandMediaPreview('logo', settings.store_logo_url); } : undefined}
              onKeyDown={settings.store_logo_url ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openBrandMediaPreview('logo', settings.store_logo_url);
                }
              } : undefined}
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '14px',
                backgroundColor: hasMobileCatalogCover ? 'var(--bg-card)' : 'var(--primary-glow)',
                border: hasMobileCatalogCover ? '3.5px solid var(--bg-card)' : '1px solid var(--border-light)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: '1.25rem',
                fontFamily: 'var(--font-heading)',
                overflow: 'hidden',
                flexShrink: 0,
              }}
            >
              {settings.store_logo_url ? (
                <img
                  src={settings.store_logo_url}
                  alt={storeDisplayTitle}
                  loading="eager"
                  decoding="async"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <span>{storeDisplayTitle.charAt(0).toUpperCase()}</span>
              )}
            </div>

            <h1
              className="mobile-storefront-hero-title"
              style={{
                margin: 0,
                fontSize: 'clamp(1.2rem, 5.2vw, 1.46rem)',
                fontWeight: 700,
                color: 'var(--text-primary)',
                lineHeight: 1.18,
                maxWidth: '100%',
                wordBreak: 'break-word',
              }}
            >
              {storeDisplayTitle}
            </h1>

            {storeDisplaySlogan && (
              <p
                className="mobile-storefront-hero-slogan"
                style={{
                  margin: 0,
                  fontSize: '0.76rem',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.48,
                  maxWidth: isMobileCoverCentered || !hasMobileCatalogCover ? '32ch' : '100%',
                }}
              >
                {storeDisplaySlogan}
              </p>
            )}
          </div>
        </header>
      )}

      {activeTab === 'catalog' && settings?.plan === 'free' && settings?.dormancy_status !== 'suspended' && (
                      <div
                        className="glass-panel mobile-promo-banner animate-fade-in"
                        style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.75rem',
                          background: 'linear-gradient(135deg, var(--primary-glow) 0%, var(--bg-card) 100%)',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.65rem',
                          marginBottom: '1rem',
                          boxShadow: '0 4px 16px var(--primary-glow)',
                          backdropFilter: 'blur(12px)',
                          transition: 'all 0.3s ease'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, minWidth: 0 }}>
                          <div style={{
                            width: '30px',
                            height: '30px',
                            borderRadius: '50%',
                            backgroundColor: 'var(--btn-secondary-bg)',
                            border: '1px solid var(--border-light)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--primary)',
                            flexShrink: 0
                          }}>
                            <Sparkles size={14} />
                          </div>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.35, flex: 1, minWidth: 0 }}>
                            <span>Ingin membuat katalog digital seperti <strong style={{ color: 'var(--text-primary)', fontWeight: 800 }}>{settings.store_title || 'toko ini'}</strong>?</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="mobile-promo-cta"
                          onClick={() => {
                            setStoreSlug(null);
                            setPortalTab('register');
                            setRegisterStep(1);
                          }}
                          style={{
                            minHeight: '44px',
                            padding: '0.5rem 0.85rem',
                            fontSize: '0.7rem',
                            fontWeight: 800,
                            borderRadius: '0.5rem',
                            background: 'linear-gradient(135deg, var(--primary) 0%, var(--primary-hover) 100%)',
                            color: 'var(--on-primary, #ffffff)',
                            border: 'none',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            boxShadow: '0 2px 8px var(--primary-glow)',
                            flexShrink: 0,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.25rem'
                          }}
                        >
                          <span>Buat Katalog Gratis</span>
                          <ArrowRight size={13} style={{ flexShrink: 0 }} />
                        </button>
                      </div>
                    )}



                    {/* ==========================================================
           TAB 1: CATALOG
           ========================================================== */}
                    {activeTab === 'catalog' && (
                      <>
                        {/* List Render */}
                        {loading && (
                          <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
                            <Loader className="animate-spin" size={28} style={{ color: 'var(--primary)' }} />
                          </div>
                        )}

                        {!loading && !error && (settings?.dormancy_status === 'suspended' || settings?.is_suspended) ? (
                          /* DORMANT / SUSPENDED CATALOG STATE (Mobile) */
                          <div
                            className="glass-panel animate-fade-in"
                            style={{
                              padding: '3rem 1.5rem',
                              textAlign: 'center',
                              borderRadius: '1.25rem',
                              border: '1px solid var(--border-light)',
                              background: 'var(--bg-card)',
                              boxShadow: '0 8px 30px rgba(0, 0, 0, 0.08)',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '1.25rem',
                              margin: '1.5rem 0 1.25rem 0'
                            }}
                          >
                            <div
                              style={{
                                width: '64px',
                                height: '64px',
                                borderRadius: '50%',
                                backgroundColor: 'rgba(225, 29, 72, 0.08)',
                                border: '1px solid rgba(225, 29, 72, 0.22)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#e11d48'
                              }}
                            >
                              {settings.suspension_reason === 'moderation_violation' ? (
                                <ShieldAlert size={32} />
                              ) : (
                                <Clock size={30} />
                              )}
                            </div>
                            <div>
                              <div style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.4rem',
                                padding: '0.28rem 0.85rem',
                                borderRadius: '999px',
                                backgroundColor: 'rgba(225, 29, 72, 0.08)',
                                border: '1px solid rgba(225, 29, 72, 0.22)',
                                color: '#e11d48',
                                fontSize: '0.72rem',
                                fontWeight: 800,
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px',
                                marginBottom: '0.65rem'
                              }}>
                                <span style={{
                                  width: '6px',
                                  height: '6px',
                                  borderRadius: '50%',
                                  backgroundColor: '#e11d48'
                                }} />
                                {settings.suspension_reason === 'moderation_violation' ? 'Status: Dibekukan Sementara' : 'Status: Diliburkan'}
                              </div>
                              <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.45rem' }}>
                                {settings.suspension_reason === 'moderation_violation'
                                  ? 'Profil Katalog Sedang Dibekukan Sementara'
                                  : 'Katalog Sedang Diliburkan'}
                              </h3>
                              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', maxWidth: '340px', margin: '0 auto', lineHeight: 1.55 }}>
                                {settings.suspension_reason === 'moderation_violation'
                                  ? 'Akses publik ke katalog ini dinonaktifkan sementara oleh Tim Kepatuhan platform sehubungan dengan peninjauan kebijakan komunitas.'
                                  : 'Katalog toko ini sedang dinonaktifkan sementara karena masa aktif belum diperpanjang oleh pemilik toko.'}
                              </p>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', width: '100%', maxWidth: '320px', marginTop: '0.5rem' }}>
                              {token && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveTab('admin');
                                    setAdminSubTab('help');
                                    setNewTicketForm({
                                      subject: `Banding Kepatuhan: Peninjauan Status Katalog (${settings.store_title || 'Toko'})`,
                                      category: 'compliance',
                                      priority: 'high',
                                      message: `Halo Tim Kepatuhan & Bantuan Platform Catavor,\n\nSaya selaku pengelola toko mengajukan permohonan peninjauan kembali atas penangguhan/pembekuan pada katalog kami:\n- Nama Toko: ${settings.store_title || '-'}\n- Status Terdeteksi: ${settings.dormancy_status || 'suspended'}\n\nKami siap memberikan bukti kepatuhan atau melakukan perbaikan katalog yang diperlukan sesuai panduan komunitas platform.\n\nTerima kasih atas perhatian dan dukungannya.`
                                    });
                                    setIsCreatingTicket(true);
                                    const slug = storeSlug || getStoreSlug();
                                    if (slug) window.history.pushState({}, '', `/${slug}/admin/appeal`);
                                  }}
                                  className="btn-primary"
                                  style={{
                                    padding: '0.8rem 1.25rem',
                                    borderRadius: '0.75rem',
                                    fontSize: '0.86rem',
                                    fontWeight: 700,
                                    width: '100%',
                                    backgroundColor: 'var(--primary)',
                                    color: '#ffffff',
                                    border: 'none',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.45rem',
                                    cursor: 'pointer',
                                    boxShadow: '0 4px 16px var(--primary-glow)'
                                  }}
                                >
                                  <ShieldAlert size={16} />
                                  Ajukan Permohonan Banding
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => { window.location.href = window.location.origin; }}
                                style={{
                                  padding: '0.75rem 1.25rem',
                                  borderRadius: '0.75rem',
                                  fontSize: '0.84rem',
                                  fontWeight: 700,
                                  width: '100%',
                                  backgroundColor: 'var(--bg-card-hover, rgba(125, 125, 125, 0.08))',
                                  border: '1px solid var(--border-light)',
                                  color: 'var(--text-secondary)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '0.45rem',
                                  cursor: 'pointer',
                                  transition: 'all 0.2s ease'
                                }}
                              >
                                <Globe size={15} />
                                Ke Halaman Utama Portal
                              </button>
                            </div>
                          </div>
                        ) : !loading && !error && (
                          <>
                            {(totalCatalogItemsCount === 0 && serverCatalogItems.length === 0 && !isCatalogLoading && catalogMetrics !== null && !debouncedSearch.trim() && productTypeFilter === 'all' && classFilter === 'all' && habitatFilter === 'all') ? (
                              <SharedCatalogEmptyState
                                device="mobile"
                                storeTitle={settings.store_title}
                                canCreate={Boolean(isStoreOwner)}
                                onCreate={openCreateSheet}
                                createLabel="Tambah Item Pertama"
                              />
                            ) : (
                              <>
                                {/* Mobile Search & Filters (Clean Sticky Bar with Smart Auto-Hide - Zero Layout Shift) */}
                                <section className={`mobile-search-section mobile-search-panel ${isPublicPreviewMode ? 'has-preview-bar' : ''} ${isCenteredBoutiqueCatalog ? 'is-deferred-hero' : ''} ${isDeferredCompactHeaderVisible ? 'has-deferred-header-visible' : ''} ${isFilterHidden ? 'scroll-hidden' : 'scroll-visible'}`}>
                                  {/* Row 1: Search Input + Unified Advanced Filter Trigger Button */}
                                  <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', width: '100%' }}>
                                    <div className="search-wrapper" style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                                      <Search className="search-icon" />
                                      <input
                                        type="text"
                                        className="search-input catavor-filter-input"
                                        placeholder="Cari item katalog..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                      />
                                      {search && (
                                        <button
                                          type="button"
                                          onClick={() => setSearch('')}
                                          className="search-clear-btn"
                                        >
                                          ✕
                                        </button>
                                      )}
                                    </div>

                                    {/* Unified Industry-Standard Filter Lanjutan & Urutkan Trigger Button */}
                                    <button
                                      type="button"
                                      className={`advanced-filter-trigger-btn catavor-filter-control ${(classFilter !== 'all' || sortBy !== 'newest') ? 'active' : ''}`}
                                      onClick={() => setShowFilterSheet(true)}
                                      title="Filter Kategori & Urutan Katalog"
                                    >
                                      <SlidersHorizontal size={14} />
                                      <span>Filter</span>
                                      {(classFilter !== 'all' || sortBy !== 'newest') && (
                                        <span className="filter-badge-dot" />
                                      )}
                                    </button>
                                  </div>

                                  {/* Row 2: Product Type Filter Tabs (Only shown if store has multiple types) */}
                                  {isHybridStore && (
                                    <div className="catavor-filter-chips-strip" style={{ display: 'flex', gap: '0.35rem', overflowX: 'auto', paddingBottom: '0.15rem', marginTop: '0.35rem', marginBottom: '0.15rem', WebkitOverflowScrolling: 'touch' }}>
                                      <button
                                        type="button"
                                        onClick={() => { setProductTypeFilter('all'); setClassFilter('all'); }}
                                        style={{
                                          padding: '0.32rem 0.75rem',
                                          borderRadius: '20px',
                                          fontSize: '0.72rem',
                                          fontWeight: 700,
                                          border: productTypeFilter === 'all' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                          cursor: 'pointer',
                                          whiteSpace: 'nowrap',
                                          backgroundColor: productTypeFilter === 'all' ? 'var(--primary)' : 'var(--bg-deep)',
                                          color: productTypeFilter === 'all' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                          boxShadow: productTypeFilter === 'all' ? '0 2px 8px var(--primary-glow)' : 'none',
                                          transition: 'all 0.2s ease'
                                        }}
                                      >
                                        Semua ({totalCatalogItemsCount})
                                      </button>
                                      {availableProductTypes.includes('physical') && (
                                        <button
                                          type="button"
                                          onClick={() => { setProductTypeFilter('physical'); setClassFilter('all'); }}
                                          style={{
                                            padding: '0.32rem 0.75rem',
                                            borderRadius: '20px',
                                            fontSize: '0.72rem',
                                            fontWeight: 700,
                                            border: productTypeFilter === 'physical' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                            cursor: 'pointer',
                                            whiteSpace: 'nowrap',
                                            backgroundColor: productTypeFilter === 'physical' ? 'var(--primary)' : 'var(--bg-deep)',
                                            color: productTypeFilter === 'physical' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                            boxShadow: productTypeFilter === 'physical' ? '0 2px 8px var(--primary-glow)' : 'none',
                                            transition: 'all 0.2s ease'
                                          }}
                                        >
                                          Barang ({productTypeCounts['physical'] ?? 0})
                                        </button>
                                      )}
                                      {availableProductTypes.includes('food') && (
                                        <button
                                          type="button"
                                          onClick={() => { setProductTypeFilter('food'); setClassFilter('all'); }}
                                          style={{
                                            padding: '0.32rem 0.75rem',
                                            borderRadius: '20px',
                                            fontSize: '0.72rem',
                                            fontWeight: 700,
                                            border: productTypeFilter === 'food' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                            cursor: 'pointer',
                                            whiteSpace: 'nowrap',
                                            backgroundColor: productTypeFilter === 'food' ? 'var(--primary)' : 'var(--bg-deep)',
                                            color: productTypeFilter === 'food' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                            boxShadow: productTypeFilter === 'food' ? '0 2px 8px var(--primary-glow)' : 'none',
                                            transition: 'all 0.2s ease'
                                          }}
                                        >
                                          Kuliner ({productTypeCounts['food'] ?? 0})
                                        </button>
                                      )}
                                      {availableProductTypes.includes('service') && (
                                        <button
                                          type="button"
                                          onClick={() => { setProductTypeFilter('service'); setClassFilter('all'); }}
                                          style={{
                                            padding: '0.32rem 0.75rem',
                                            borderRadius: '20px',
                                            fontSize: '0.72rem',
                                            fontWeight: 700,
                                            border: productTypeFilter === 'service' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                            cursor: 'pointer',
                                            whiteSpace: 'nowrap',
                                            backgroundColor: productTypeFilter === 'service' ? 'var(--primary)' : 'var(--bg-deep)',
                                            color: productTypeFilter === 'service' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                            boxShadow: productTypeFilter === 'service' ? '0 2px 8px var(--primary-glow)' : 'none',
                                            transition: 'all 0.2s ease'
                                          }}
                                        >
                                          Jasa ({productTypeCounts['service'] ?? 0})
                                        </button>
                                      )}
                                      {availableProductTypes.includes('digital') && (
                                        <button
                                          type="button"
                                          onClick={() => { setProductTypeFilter('digital'); setClassFilter('all'); }}
                                          style={{
                                            padding: '0.32rem 0.75rem',
                                            borderRadius: '20px',
                                            fontSize: '0.72rem',
                                            fontWeight: 700,
                                            border: productTypeFilter === 'digital' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                            cursor: 'pointer',
                                            whiteSpace: 'nowrap',
                                            backgroundColor: productTypeFilter === 'digital' ? 'var(--primary)' : 'var(--bg-deep)',
                                            color: productTypeFilter === 'digital' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                            boxShadow: productTypeFilter === 'digital' ? '0 2px 8px var(--primary-glow)' : 'none',
                                            transition: 'all 0.2s ease'
                                          }}
                                        >
                                          Digital ({productTypeCounts['digital'] ?? 0})
                                        </button>
                                      )}
                                      {availableProductTypes.includes('fauna') && (
                                        <button
                                          type="button"
                                          onClick={() => { setProductTypeFilter('fauna'); setClassFilter('all'); }}
                                          style={{
                                            padding: '0.32rem 0.75rem',
                                            borderRadius: '20px',
                                            fontSize: '0.72rem',
                                            fontWeight: 700,
                                            border: productTypeFilter === 'fauna' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                            cursor: 'pointer',
                                            whiteSpace: 'nowrap',
                                            backgroundColor: productTypeFilter === 'fauna' ? 'var(--primary)' : 'var(--bg-deep)',
                                            color: productTypeFilter === 'fauna' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                            boxShadow: productTypeFilter === 'fauna' ? '0 2px 8px var(--primary-glow)' : 'none',
                                            transition: 'all 0.2s ease'
                                          }}
                                        >
                                          Hewan ({productTypeCounts['fauna'] ?? 0})
                                        </button>
                                      )}
                                      {availableProductTypes.includes('property') && (
                                        <button
                                          type="button"
                                          onClick={() => { setProductTypeFilter('property'); setClassFilter('all'); }}
                                          style={{
                                            padding: '0.32rem 0.75rem',
                                            borderRadius: '20px',
                                            fontSize: '0.72rem',
                                            fontWeight: 700,
                                            border: productTypeFilter === 'property' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                            cursor: 'pointer',
                                            whiteSpace: 'nowrap',
                                            backgroundColor: productTypeFilter === 'property' ? 'var(--primary)' : 'var(--bg-deep)',
                                            color: productTypeFilter === 'property' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                            boxShadow: productTypeFilter === 'property' ? '0 2px 8px var(--primary-glow)' : 'none',
                                            transition: 'all 0.2s ease'
                                          }}
                                        >
                                          Properti ({productTypeCounts['property'] ?? 0})
                                        </button>
                                      )}
                                      {availableProductTypes.includes('plant') && (
                                        <button
                                          type="button"
                                          onClick={() => { setProductTypeFilter('plant'); setClassFilter('all'); }}
                                          style={{
                                            padding: '0.32rem 0.75rem',
                                            borderRadius: '20px',
                                            fontSize: '0.72rem',
                                            fontWeight: 700,
                                            border: productTypeFilter === 'plant' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                            cursor: 'pointer',
                                            whiteSpace: 'nowrap',
                                            backgroundColor: productTypeFilter === 'plant' ? 'var(--primary)' : 'var(--bg-deep)',
                                            color: productTypeFilter === 'plant' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                            boxShadow: productTypeFilter === 'plant' ? '0 2px 8px var(--primary-glow)' : 'none',
                                            transition: 'all 0.2s ease'
                                          }}
                                        >
                                          Tanaman ({productTypeCounts['plant'] ?? 0})
                                        </button>
                                      )}
                                    </div>
                                  )}

                                  {/* Row 3: Active Filter Tags & Results Counter */}
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.2rem 0.15rem 0', marginTop: '0.2rem', flexWrap: 'wrap', gap: '0.35rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                                      <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                                        <strong style={{ color: 'var(--text-primary)' }}>{serverPagination.totalItems > 0 ? serverPagination.totalItems : filteredFaunas.length}</strong> item
                                      </span>
                                      {classFilter !== 'all' && (
                                        <button
                                          type="button"
                                          onClick={() => setClassFilter('all')}
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.25rem',
                                            padding: '0.2rem 0.5rem',
                                            borderRadius: '12px',
                                            fontSize: '0.68rem',
                                            fontWeight: 700,
                                            backgroundColor: 'var(--primary-glow)',
                                            color: 'var(--primary)',
                                            border: '1px solid var(--primary)',
                                            cursor: 'pointer'
                                          }}
                                          title="Hapus filter kategori"
                                        >
                                          {classFilter} ✕
                                        </button>
                                      )}
                                      {sortBy !== 'newest' && (
                                        <button
                                          type="button"
                                          onClick={() => setSortBy('newest')}
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.25rem',
                                            padding: '0.2rem 0.5rem',
                                            borderRadius: '12px',
                                            fontSize: '0.68rem',
                                            fontWeight: 700,
                                            backgroundColor: 'var(--primary-glow)',
                                            color: 'var(--primary)',
                                            border: '1px solid var(--primary)',
                                            cursor: 'pointer'
                                          }}
                                          title="Kembalikan urutan default"
                                        >
                                          {sortBy === 'price_asc' ? 'Termurah' : sortBy === 'price_desc' ? 'Tertinggi' : sortBy === 'name_asc' ? 'A - Z' : 'Terlama'} ✕
                                        </button>
                                      )}
                                    </div>

                                    {(search || classFilter !== 'all' || habitatFilter !== 'all' || productTypeFilter !== 'all' || sortBy !== 'newest') && (
                                      <button
                                        type="button"
                                        onClick={() => { setSearch(''); setClassFilter('all'); setHabitatFilter('all'); setProductTypeFilter('all'); setSortBy('newest'); }}
                                        style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                                      >
                                        Reset Semua
                                      </button>
                                    )}
                                  </div>
                                </section>
                                <div ref={catalogStickySentinelRef} aria-hidden="true" style={{ height: 0, width: '100%', pointerEvents: 'none' }} />

                                {isCatalogLoading ? (
                                  <div className="mobile-list-grid" style={{ marginTop: '0.75rem' }}>
                                    {[1, 2, 3, 4].map((i) => (
                                      <div
                                        key={i}
                                        className="glass-panel mobile-grid-card"
                                        style={{ display: 'flex', flexDirection: 'column', opacity: 0.7, overflow: 'hidden' }}
                                      >
                                        <div style={{ width: '100%', aspectRatio: '1 / 1', backgroundColor: 'rgba(255,255,255,0.03)', position: 'relative', overflow: 'hidden' }}>
                                          <div style={{ width: '100%', height: '100%', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.05), transparent)', animation: 'shimmer 1.5s infinite' }}></div>
                                        </div>
                                        <div style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1, justifyContent: 'space-between' }}>
                                          <div>
                                            <div style={{ height: '8px', width: '30%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '2px' }}></div>
                                            <div style={{ height: '12px', width: '80%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '2px', marginTop: '0.5rem' }}></div>
                                            <div style={{ height: '8px', width: '50%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '2px', marginTop: '0.35rem' }}></div>
                                          </div>
                                          <div style={{ height: '12px', width: '60%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '2px' }}></div>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                ) : filteredFaunas.length === 0 ? (
                                  /* SEARCH NO RESULTS EMPTY STATE */
                                  <div className="glass-panel animate-fade-in" style={{ padding: '2.5rem 1rem', textAlign: 'center', color: 'var(--text-secondary)', borderRadius: '0.85rem' }}>
                                    <Search size={36} style={{ marginBottom: '0.65rem', color: 'var(--text-muted)' }} />
                                    <h3 style={{ color: '#fff', fontSize: '1rem', fontWeight: 800, marginBottom: '0.25rem' }}>Item Tidak Ditemukan</h3>
                                    <p style={{ fontSize: '0.75rem', color: '#9ca3af' }}>Tidak ada item yang sesuai dengan kriteria pencarian atau filter katalog Anda.</p>
                                    <button
                                      className="btn-secondary"
                                      onClick={() => { setSearch(''); setClassFilter('all'); setHabitatFilter('all'); setProductTypeFilter('all'); }}
                                      style={{ marginTop: '1rem', padding: '0.5rem 1rem', fontSize: '0.75rem', fontWeight: 700, borderRadius: '0.45rem' }}
                                    >
                                      Reset Filter Pencarian
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    <div className="mobile-list-grid">
                                      {filteredFaunas.map((item: any, itemIdx: any) => (
                                        <React.Fragment key={item.id}>
                                          <SharedPublicProductCard
                                            item={item}
                                            variant="catalog"
                                            className="mobile-grid-card"
                                            imagePriority={!hasMobileCatalogCover && itemIdx < 2 ? 'high' : itemIdx < 2 ? 'eager' : 'lazy'}
                                            formatPrice={formatPrice}
                                            onSelect={(it) => openDetailsSheet(it.id)}
                                            actionSlot={
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  setActionMenuData({ type: 'item', item });
                                                }}
                                                className="card-more-action-btn"
                                                title="Opsi Item"
                                              >
                                                <MoreVertical size={13} />
                                              </button>
                                            }
                                          />

                                          {((filteredFaunas.length === 1 && itemIdx === 0) || itemIdx === 1) && (
                                            <div style={{ gridColumn: '1 / -1' }}>
                                              <AdSenseUnit
                                                storePlan={settings?.plan}
                                                isAdminView={false}
                                                isPublicCatalog={Boolean(storeSlug)}
                                                itemCount={filteredFaunas.length}
                                                isSuspended={isStoreSuspended}
                                                dormancyStatus={settings?.dormancy_status}
                                                isBlacklisted={Boolean(settings?.is_blacklisted)}
                                                slotType="header"
                                                settings={{ ...platformSettings, ...settings }}
                                                onUpgradeClick={() => {
                                                  if (isStoreOwner) {
                                                    setActiveTab('admin');
                                                    setAdminSubTab('subscription');
                                                  }
                                                }}
                                              />
                                            </div>
                                          )}

                                          {itemIdx === 5 && filteredFaunas.length >= 6 && (
                                            <div style={{ gridColumn: '1 / -1' }}>
                                              <AdSenseUnit
                                                storePlan={settings?.plan}
                                                isAdminView={false}
                                                isPublicCatalog={Boolean(storeSlug)}
                                                itemCount={filteredFaunas.length}
                                                isSuspended={isStoreSuspended}
                                                dormancyStatus={settings?.dormancy_status}
                                                isBlacklisted={Boolean(settings?.is_blacklisted)}
                                                slotType="infeed"
                                                settings={{ ...platformSettings, ...settings }}
                                                onUpgradeClick={() => {
                                                  if (isStoreOwner) {
                                                    setActiveTab('admin');
                                                    setAdminSubTab('subscription');
                                                  }
                                                }}
                                              />
                                            </div>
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
                                      settings={{ ...platformSettings, ...settings }}
                                      onUpgradeClick={() => {
                                        if (isStoreOwner) {
                                          setActiveTab('admin');
                                          setAdminSubTab('subscription');
                                        }
                                      }}
                                    />

                                    {/* Infinite Scroll loading indicator */}
                                    {(loadingMore || isFetchingMore) && (
                                      <div className="mobile-list-grid" style={{ marginTop: '0.75rem' }}>
                                        {[1, 2].map((i) => (
                                          <div
                                            key={i}
                                            className="glass-panel mobile-grid-card"
                                            style={{ display: 'flex', flexDirection: 'column', height: '220px', opacity: 0.7 }}
                                          >
                                            <div style={{ height: '130px', backgroundColor: 'rgba(255,255,255,0.03)', position: 'relative', overflow: 'hidden' }}>
                                              <div style={{ width: '100%', height: '100%', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.05), transparent)', animation: 'shimmer 1.5s infinite' }}></div>
                                            </div>
                                            <div style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1, justifyContent: 'space-between' }}>
                                              <div>
                                                <div style={{ height: '8px', width: '30%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '2px' }}></div>
                                                <div style={{ height: '12px', width: '80%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '2px', marginTop: '0.5rem' }}></div>
                                                <div style={{ height: '8px', width: '50%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '2px', marginTop: '0.35rem' }}></div>
                                              </div>
                                              <div style={{ height: '12px', width: '60%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '2px' }}></div>
                                            </div>
                                          </div>
                                        ))}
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

                    {/* ==========================================================
           TAB 2: TENTANG KAMI
           ========================================================== */}
                    {activeTab === 'about' && (() => {
                      if (aboutSubView === 'qrcode') {
                        return (
                          <QRCodeMobileSubPage
                            onBack={() => {
                              setAboutSubView('main');
                              const slug = storeSlug || getStoreSlug();
                              if (slug) {
                                window.history.pushState({}, '', `/${slug}/about`);
                              }
                            }}
                            storeSlug={storeSlug || ''}
                            storeTitle={settings.store_title}
                            storeLogoUrl={settings.store_logo_url}
                            storeCoverUrl={settings.store_cover_url}
                            storeCoverPosition={settings.store_cover_position}
                            storeSlogan={settings.about_slogan || settings.store_slogan}
                            aboutDescription={settings.about_description}
                            storeTheme={settings.store_theme}
                            themeConfig={settings.theme_config}
                            plan={settings.plan || storeQuota?.plan?.code}
                            customDomain={(settings as any).custom_domain || storeQuota?.custom_domain}
                            customDomainStatus={(settings as any).custom_domain_status || storeQuota?.custom_domain_status}
                            onToast={showToast}
                          />
                        );
                      }

                      const parsedCards = (() => {
                        try {
                          return settings.about_cards ? JSON.parse(settings.about_cards) : [];
                        } catch (e) {
                          return [];
                        }
                      })();

                      const getPremiumIcon = (card: any) => {
                        if (card.icon) {
                          return renderAboutIcon(card.icon, 20);
                        }
                        const t = card.title.toLowerCase();
                        if (t.includes('sehat') || t.includes('garansi') || t.includes('kesehatan')) {
                          return renderAboutIcon('shield', 20);
                        }
                        if (t.includes('aman') || t.includes('transaksi') || t.includes('bayar') || t.includes('percaya')) {
                          return renderAboutIcon('lock', 20);
                        }
                        if (t.includes('tanya') || t.includes('konsultasi') || t.includes('care') || t.includes('layanan') || t.includes('jual')) {
                          return renderAboutIcon('message', 20);
                        }
                        return renderAboutIcon('compass', 20);
                      };

                      const cleanEmoji = (text: string) => {
                        return text.replace(/[\u{1F300}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F900}-\u{1F9FF}\u{1F1E0}-\u{1F1FF}\u{1F191}-\u{1F251}\u{1F004}\u{1F0CF}\u{1F170}-\u{1F171}\u{1F17E}-\u{1F17F}\u{1F18E}\u{3030}\u{2B50}\u{2B55}\u{2934}-\u{2935}\u{2B05}-\u{2B07}\u{2B1B}-\u{2B1C}\u{3297}\u{3299}\u{303D}\u{00A9}\u{00AE}\u{2122}]/gu, '').trim();
                      };

                      const hasTitle = Boolean(settings.about_title && settings.about_title.trim());
                      const hasSlogan = Boolean(settings.about_slogan && settings.about_slogan.trim());
                      const hasDescription = Boolean(settings.about_description && settings.about_description.trim());
                      const hasDisclaimer = Boolean(settings.about_disclaimer && settings.about_disclaimer.trim());
                      const hasCards = Array.isArray(parsedCards) && parsedCards.length > 0;

                      const parsedSocial = (() => {
                        try {
                          return settings.social_links ? (typeof settings.social_links === 'string' ? JSON.parse(settings.social_links) : settings.social_links) : [];
                        } catch (e) {
                          return [];
                        }
                      })();

                      const hasLocation = Boolean(settings.about_location && settings.about_location.trim());
                      const hasHours = Boolean(settings.show_hours === true);
                      const hasWhatsapp = Boolean(storefrontWA.cleanNumber);
                      const hasWebsite = Boolean(settings.official_website && settings.official_website.trim());
                      const hasSocial = Array.isArray(parsedSocial) && parsedSocial.length > 0;
                      const hasAnyContactChannel = hasLocation || hasHours || hasWhatsapp || hasWebsite || hasSocial;

                      const aboutDisplayTitle = hasTitle ? settings.about_title : (settings.store_title || 'Catavor');
                      const showAboutShowcaseHero = resolvedAboutLayout === 'showcase';
                      const showAboutProfileMoreBtn = Boolean(isDeferredAboutHero && !showAboutShowcaseHero);
                      const showAboutShowcaseMoreBtn = Boolean(isDeferredAboutHero && showAboutShowcaseHero);
                      const showAboutNarrativeCard = !showAboutShowcaseHero || hasDescription || hasCards;

                      return (
                        <div
                          className="animate-fade-in catavor-about-page"
                          style={{
                            marginTop: isDeferredAboutHero ? '0.1rem' : '0.85rem',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '1rem',
                          }}
                        >
                          {/* Showcase Hero Banner (visible when about_layout === 'showcase') */}
                          {(() => {
                            const hasAboutCover = Boolean(storeCoverUrl);
                            const mobileShowcaseContent = (
                              <>
                                <div
                                  className="catavor-about-showcase-brand"
                                  style={
                                    hasAboutCover
                                      ? {
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'flex-start',
                                          gap: '0.45rem',
                                          width: '100%',
                                          boxSizing: 'border-box',
                                        }
                                      : {
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: '0.75rem',
                                          width: '100%',
                                          paddingRight: showAboutShowcaseMoreBtn && canShowStoreActionMenu ? '3.15rem' : undefined,
                                          boxSizing: 'border-box',
                                        }
                                  }
                                >
                                  <div
                                    className={`catavor-about-logo${settings.store_logo_url ? ' catavor-brand-media-clickable' : ''}`}
                                    role={settings.store_logo_url ? 'button' : undefined}
                                    tabIndex={settings.store_logo_url ? 0 : undefined}
                                    aria-label={settings.store_logo_url ? `Lihat foto profil ${storeDisplayTitle} ukuran penuh` : undefined}
                                    onClick={settings.store_logo_url ? (e) => { e.stopPropagation(); openBrandMediaPreview('logo', settings.store_logo_url); } : undefined}
                                    onKeyDown={settings.store_logo_url ? (e) => {
                                      if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        openBrandMediaPreview('logo', settings.store_logo_url);
                                      }
                                    } : undefined}
                                    style={{ width: '48px', height: '48px', borderRadius: '12px', backgroundColor: 'var(--bg-card)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid var(--border-light)', overflow: 'hidden', fontWeight: 800, fontSize: '1.1rem', fontFamily: 'var(--font-heading)' }}
                                  >
                                    {settings.store_logo_url ? (
                                      <img src={settings.store_logo_url} alt={settings.store_title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    ) : (
                                      <span>{storeDisplayTitle.charAt(0).toUpperCase()}</span>
                                    )}
                                  </div>
                                  <div style={{ minWidth: 0, width: hasAboutCover ? '100%' : undefined, flex: hasAboutCover ? undefined : 1 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                      {showAboutShowcaseMoreBtn ? (
                                        <h1 className="catavor-about-title" style={{ fontSize: '1.22rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, fontFamily: 'var(--font-heading)' }}>
                                          {aboutDisplayTitle}
                                        </h1>
                                      ) : (
                                        <h2 className="catavor-about-title" style={{ fontSize: '1.22rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, fontFamily: 'var(--font-heading)' }}>
                                          {aboutDisplayTitle}
                                        </h2>
                                      )}
                                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.64rem', fontWeight: 700, padding: '0.12rem 0.45rem', borderRadius: '999px', backgroundColor: 'var(--bg-card)', color: 'var(--primary)', border: '1px solid var(--border-light)' }}>
                                        <CheckCircle2 size={10} /> Resmi
                                      </span>
                                    </div>
                                    {hasSlogan && (
                                      <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0 0', lineHeight: 1.45 }}>
                                        {settings.about_slogan}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                {hasWhatsapp && (
                                  <div className="catavor-about-showcase-actions" style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                                    <a
                                      href={`https://wa.me/${storefrontWA.cleanNumber}?text=${encodeURIComponent(`Halo ${settings.store_title || 'Admin'}, saya ingin bertanya mengenai profil dan layanan di katalog Anda.`)}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="catavor-about-cta"
                                      style={{
                                        flex: 1,
                                        minHeight: '44px',
                                        textDecoration: 'none',
                                        padding: '0.6rem 1rem',
                                        borderRadius: '10px',
                                        backgroundColor: 'var(--primary)',
                                        color: 'var(--on-primary, #ffffff)',
                                        fontSize: '0.82rem',
                                        fontWeight: 700,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '0.45rem',
                                      }}
                                    >
                                      <MessageCircle size={16} />
                                      <span>Hubungi Penjual</span>
                                    </a>
                                  </div>
                                )}
                              </>
                            );

                            return (
                              <div
                                ref={aboutShowcaseHeroRef}
                                data-mobile-about-hero={showAboutShowcaseMoreBtn ? 'true' : undefined}
                                data-has-cover={hasAboutCover ? 'true' : undefined}
                                className={`catavor-about-showcase-banner${hasAboutCover ? ' has-store-cover' : ''}`}
                                style={{ position: 'relative' }}
                              >
                                {showAboutShowcaseMoreBtn && canShowStoreActionMenu && (
                                  <button
                                    type="button"
                                    className={`header-more-btn mobile-hero-more-btn${hasAboutCover ? ' mobile-hero-more-btn--on-cover' : ''}`}
                                    onClick={(e) => { e.stopPropagation(); setActionMenuData({ type: 'store' }); }}
                                    aria-label="Menu & Opsi Katalog"
                                    title="Menu & Opsi Katalog"
                                  >
                                    <MoreVertical size={18} style={{ color: hasAboutCover ? 'var(--text-primary)' : 'var(--primary)' }} />
                                  </button>
                                )}
                                {hasAboutCover ? (
                                  <>
                                    <div
                                      className="catavor-hero-cover-strip catavor-about-cover-strip catavor-brand-media-clickable"
                                      role="button"
                                      tabIndex={0}
                                      aria-label={`Lihat sampul ${aboutDisplayTitle} ukuran penuh`}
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
                                        alt={`Sampul ${aboutDisplayTitle}`}
                                        style={{ objectPosition: coverObjectPosition }}
                                      />
                                    </div>
                                    <div className="catavor-about-showcase-body">
                                      {mobileShowcaseContent}
                                    </div>
                                  </>
                                ) : (
                                  mobileShowcaseContent
                                )}
                              </div>
                            );
                          })()}

                          {/* Dynamic About Layout Grid (bento | editorial | showcase | compact) */}
                          <div className="catavor-about-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '1rem', width: '100%', minWidth: 0 }}>
                            {/* Narrative & Value Cards Column */}
                            {showAboutNarrativeCard && (
                            <div
                              className="glass-panel mobile-about-shell catavor-about-narrative-col"
                              style={{ position: 'relative', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '1.15rem', minWidth: 0, boxSizing: 'border-box', overflowWrap: 'break-word' }}
                            >
                              {showAboutProfileMoreBtn && canShowStoreActionMenu && (
                                <button
                                  type="button"
                                  className="header-more-btn mobile-hero-more-btn"
                                  onClick={() => setActionMenuData({ type: 'store' })}
                                  aria-label="Menu & Opsi Katalog"
                                  title="Menu & Opsi Katalog"
                                >
                                  <MoreVertical size={18} style={{ color: 'var(--primary)' }} />
                                </button>
                              )}

                              {/* Profile Hero Header */}
                              <div
                                ref={aboutProfileHeroRef}
                                data-mobile-about-hero={showAboutProfileMoreBtn ? 'true' : undefined}
                                className={`catavor-about-profile-header catavor-about-profile-header--duplicate ${showAboutProfileMoreBtn && resolvedAboutLayout === 'bento' ? 'catavor-about-profile-header--has-more-btn' : ''}`}
                                style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}
                              >
                                <div
                                  className={`catavor-about-logo${settings.store_logo_url ? ' catavor-brand-media-clickable' : ''}`}
                                  role={settings.store_logo_url ? 'button' : undefined}
                                  tabIndex={settings.store_logo_url ? 0 : undefined}
                                  aria-label={settings.store_logo_url ? `Lihat foto profil ${storeDisplayTitle} ukuran penuh` : undefined}
                                  onClick={settings.store_logo_url ? () => openBrandMediaPreview('logo', settings.store_logo_url) : undefined}
                                  onKeyDown={settings.store_logo_url ? (e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      openBrandMediaPreview('logo', settings.store_logo_url);
                                    }
                                  } : undefined}
                                  style={{ backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', borderRadius: '50%', width: '44px', height: '44px', display: 'flex', alignItems: 'center', flexShrink: 0, justifyContent: 'center', border: '1px solid var(--border-light)', overflow: 'hidden', fontWeight: 800, fontSize: '1.08rem', fontFamily: 'var(--font-heading)' }}
                                >
                                  {settings.store_logo_url ? (
                                    <img src={settings.store_logo_url} alt={settings.store_title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                  ) : (
                                    <span>{storeDisplayTitle.charAt(0).toUpperCase()}</span>
                                  )}
                                </div>
                                <div style={{ minWidth: 0, flex: 1 }}>
                                  <div className="catavor-about-title-row" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                    {showAboutProfileMoreBtn ? (
                                      <h1 className="catavor-about-title" style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, fontFamily: 'var(--font-heading)', wordBreak: 'break-word' }}>
                                        {aboutDisplayTitle}
                                      </h1>
                                    ) : (
                                      <h2 className="catavor-about-title" style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, fontFamily: 'var(--font-heading)', wordBreak: 'break-word' }}>
                                        {aboutDisplayTitle}
                                      </h2>
                                    )}
                                  </div>
                                  {hasSlogan && (
                                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0, marginTop: '0.15rem' }}>
                                      {settings.about_slogan}
                                    </p>
                                  )}
                                </div>
                              </div>

                              {/* Profile Description (100% Hidden if empty) */}
                              {hasDescription && (
                                <div className="catavor-about-description" style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', lineHeight: '1.6', margin: 0 }}>
                                  <FormattedText text={settings.about_description || ''} />
                                </div>
                              )}

                              {/* Value Cards (100% Hidden if empty) */}
                              {hasCards && (
                                <div className="catavor-about-values-grid" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.2rem' }}>
                                  {parsedCards.map((card: any, idx: number) => (
                                    <div key={idx} className="glass-panel mobile-about-value-card catavor-about-value-card" style={{ padding: '1rem', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
                                      <div style={{ backgroundColor: 'var(--primary-glow)', borderRadius: '0.5rem', width: '38px', height: '38px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid var(--border-light)', color: 'var(--primary)' }}>
                                        {getPremiumIcon(card)}
                                      </div>
                                      <div style={{ flex: 1 }}>
                                        <h4 style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.2rem', marginTop: '0.1rem' }}>{cleanEmoji(card.title)}</h4>
                                        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.45 }}>{card.content}</p>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                            )}

                            {/* Hubungi Kami Section (reorders to TOP automatically in 'compact' Contact-First layout!) */}
                            {hasAnyContactChannel && (
                              <div className="glass-panel mobile-about-shell catavor-about-contact-col" style={{ padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.9rem', minWidth: 0, boxSizing: 'border-box' }}>
                                <h3 className="catavor-about-section-heading" style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, textAlign: 'center', letterSpacing: '0.02em', textTransform: 'uppercase', opacity: 0.9 }}>
                                  Hubungi Kami
                                </h3>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                  {/* Lokasi (100% Hidden if empty - no fallback) */}
                                  {hasLocation && (
                                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem', padding: '0.75rem 1rem', borderRadius: '0.5rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card)' }}>
                                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', flexShrink: 0, marginTop: '0.1rem' }}>
                                        <MapPin size={16} />
                                      </div>
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', flex: 1, minWidth: 0 }}>
                                        <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.02em' }}>Lokasi / Alamat Resmi</span>
                                        <div style={{ fontSize: '0.8rem', color: 'var(--text-primary)', fontWeight: 600, lineHeight: '1.45' }}>
                                          <FormattedText text={settings.about_location || ''} />
                                        </div>
                                      </div>
                                    </div>
                                  )}

                                  {/* Jam Operasional */}
                                  {hasHours && <OperationalHoursCard rawHours={settings.about_hours} />}

                                  {/* WhatsApp Contacts */}
                                  {hasWhatsapp && <WhatsAppContactsCard rawWhatsappNumber={settings.whatsapp_number} />}

                                  {/* Official Website */}
                                  {hasWebsite && <OfficialWebsiteCard url={settings.official_website} />}

                                  {/* Social Media Section */}
                                  {hasSocial && <SocialMediaSection rawSocialLinks={settings.social_links} onSafeRedirect={handleSafeExternalRedirect} />}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}
      {!error && settings && !isStoreSuspended && settings.dormancy_status !== 'suspended' && settings.dormancy_status !== 'banned' && !(activeTab === 'about' && aboutSubView === 'qrcode') && (
        <StorefrontAttributionFooter
          plan={settings.plan}
          storeTitle={settings.store_title}
          storeSlug={storeSlug || settings.slug}
          compact
        />
      )}
      <MobileImmersiveLightbox
        isOpen={Boolean(brandMediaPreview)}
        images={brandMediaPreview ? [{ src: brandMediaPreview.src, alt: brandMediaPreview.alt, title: brandMediaPreview.title }] : []}
        currentIndex={0}
        onClose={() => setBrandMediaPreview(null)}
      />
    </>
  );
};

export default MobileStorefrontCatalogView;
