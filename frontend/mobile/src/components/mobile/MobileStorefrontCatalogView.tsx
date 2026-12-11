import { Sparkles, ArrowRight, Loader, ShieldAlert, Clock, Globe, Search, SlidersHorizontal, MoreVertical, X } from 'lucide-react';
import { StorefrontAttributionFooter } from '../../../../shared/branding/StorefrontAttributionFooter';
import { SharedCatalogEmptyState } from '../../../../shared/catalog/SharedCatalogEmptyState';
import { SharedPublicProductCard } from '../../../../shared/catalog/SharedPublicProductCard';
import { buildBrandMediaLightboxItem, type BrandMediaKind, type BrandMediaLightboxItem } from '../../../../shared/media/brandMediaLightbox';
import { useLcpImagePreload } from '../../../../shared/media/useLcpImagePreload';
import { resolveCatalogFilterDockState } from '../../../../shared/navigation/smartScrollReveal';
import { useSmoothCatalogTransition } from '../../../../shared/navigation/useSmoothCatalogTransition';
import { resolveCoverObjectPosition } from '../../../../shared/theme/storefrontThemeStudio';
import { SharedAboutTabSkeleton } from '../../../../shared/theme/SharedAboutTabSkeleton';
import React, { useState } from 'react';
import { AdSenseUnit } from '../AdSenseUnit';
import { useModalBackHandler } from '../../utils/navigation';
import { MobileSplashGate } from './MobileSplashGate';

const MobileImmersiveLightbox = React.lazy(() =>
  import('../MobileImmersiveLightbox').then((m) => ({ default: m.MobileImmersiveLightbox })),
);
const MobileStorefrontAboutTab = React.lazy(() =>
  import('./MobileStorefrontAboutTab').then((m) => ({ default: m.MobileStorefrontAboutTab })),
);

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
    inlineSearchInputRef,
    isCenteredBoutiqueCatalog,
    isDeferredAboutHero,
    isDeferredMobileTopHeader,
    isFetchingMore,
    isHybridStore,
    isPublicPreviewMode,
    isStoreOwner,
    isStoreSuspended,
    loading,
    loadingMore,
    onCatalogFilterPassedChange,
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

  const [centeredHeroEl, setCenteredHeroEl] = useState<HTMLElement | null>(null);
  const [aboutShowcaseHeroEl, setAboutShowcaseHeroEl] = useState<HTMLDivElement | null>(null);
  const [aboutProfileHeroEl, setAboutProfileHeroEl] = useState<HTMLDivElement | null>(null);
  const [catalogSentinelEl, setCatalogSentinelEl] = useState<HTMLDivElement | null>(null);
  const inlineFilterSectionRef = React.useRef<HTMLElement | null>(null);
  const mobileResultsStageRef = React.useRef<HTMLDivElement | null>(null);
  const hasLoadedCatalogOnceRef = React.useRef<boolean>(false);
  if (!isCatalogLoading && (serverCatalogItems.length > 0 || catalogMetrics !== null)) {
    hasLoadedCatalogOnceRef.current = true;
  }
  const isMobileCatalogBusy = Boolean(isCatalogLoading) || String(search || '').trim() !== String(debouncedSearch || '').trim();
  const filterSignature = `${debouncedSearch}|${productTypeFilter}|${classFilter}|${habitatFilter}|${sortBy}`;
  React.useEffect(() => {
    if (loading || error) return;
    const warmAboutChunk = () => {
      void import('./MobileStorefrontAboutTab');
    };
    const w = window as any;
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(warmAboutChunk, { timeout: 1200 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(warmAboutChunk, 180);
    return () => window.clearTimeout(timer);
  }, [loading, error]);
  const { isSettling } = useSmoothCatalogTransition({
    resultsStageRef: mobileResultsStageRef,
    inlineFilterRef: inlineFilterSectionRef,
    isCatalogLoading,
    resultCount: filteredFaunas.length,
    filterSignature,
    topOffsetPx: isPublicPreviewMode ? 48 : 14,
    enabled: activeTab === 'catalog' && !error && !loading,
  });
  const bindCatalogSentinelRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      if (catalogStickySentinelRef) {
        catalogStickySentinelRef.current = node;
      }
      setCatalogSentinelEl(node);
    },
    [catalogStickySentinelRef],
  );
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
      ? centeredHeroEl
      : resolvedAboutLayout === 'showcase'
        ? (aboutShowcaseHeroEl || aboutProfileHeroEl)
        : (aboutProfileHeroEl || aboutShowcaseHeroEl);

    const getPreviewOffset = () => {
      if (!isPublicPreviewMode) return 0;
      return (document.querySelector('.mobile-preview-bar') as HTMLElement | null)?.offsetHeight || 34;
    };

    let lastPassed = false;
    const emitPassed = (next: boolean) => {
      if (next !== lastPassed) {
        lastPassed = next;
        onDynamicHeroPassedChange(next);
      }
    };

    const syncPassedState = () => {
      const scrollY = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
      const topThreshold = getPreviewOffset() + 4;

      if (hasMobileCatalogHero) {
        if (!heroEl || scrollY <= 12) {
          emitPassed(false);
          return;
        }
        const rect = heroEl.getBoundingClientRect();
        emitPassed(rect.bottom <= topThreshold);
        return;
      }

      // Tentang Kami deferred hero: track when the top brand identity band exits the header zone
      // with clean hysteresis so slight upward scrolls never fall into a hero-bottom dead-zone.
      if (!heroEl) {
        emitPassed(scrollY > 56);
        return;
      }

      if (scrollY <= 32) {
        emitPassed(false);
        return;
      }

      const rect = heroEl.getBoundingClientRect();
      if (!lastPassed) {
        if (scrollY > 44 && (rect.top <= topThreshold - 52 || rect.bottom <= topThreshold + 16)) {
          emitPassed(true);
        }
      } else if (rect.top >= topThreshold - 20) {
        emitPassed(false);
      }
    };

    onDynamicHeroPassedChange(false);
    syncPassedState();

    let observer: IntersectionObserver | null = null;
    if (heroEl && typeof IntersectionObserver !== 'undefined') {
      const previewOffset = getPreviewOffset();
      observer = new IntersectionObserver(
        () => {
          syncPassedState();
        },
        {
          rootMargin: `-${previewOffset}px 0px 0px 0px`,
          threshold: [0, 0.25, 0.5, 0.75, 1],
        },
      );
      observer.observe(heroEl);
    }

    window.addEventListener('scroll', syncPassedState, { passive: true });
    window.addEventListener('resize', syncPassedState, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', syncPassedState);
      window.removeEventListener('resize', syncPassedState);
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
    centeredHeroEl,
    aboutShowcaseHeroEl,
    aboutProfileHeroEl,
    onDynamicHeroPassedChange,
  ]);

  React.useEffect(() => {
    if (typeof onCatalogFilterPassedChange !== 'function') return;
    if (activeTab !== 'catalog' || error || loading) {
      onCatalogFilterPassedChange(false);
      return;
    }

    const sentinelEl = catalogSentinelEl || catalogStickySentinelRef?.current;
    const filterEl = inlineFilterSectionRef.current;
    if (!sentinelEl && !filterEl) {
      onCatalogFilterPassedChange(false);
      return;
    }

    const getPreviewOffset = () => {
      if (!isPublicPreviewMode) return 0;
      return (document.querySelector('.mobile-preview-bar') as HTMLElement | null)?.offsetHeight || 34;
    };

    let lastPassed = false;
    const emitPassed = (next: boolean) => {
      if (next !== lastPassed) {
        lastPassed = next;
        onCatalogFilterPassedChange(next);
      }
    };

    const syncCatalogFilterPassed = () => {
      const previewOffset = getPreviewOffset();
      const scrollY = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
      const enterThreshold = previewOffset + 12;

      if (scrollY <= 24) {
        emitPassed(false);
        return;
      }

      const activeFilterEl = inlineFilterSectionRef.current;
      if (activeFilterEl) {
        const rect = activeFilterEl.getBoundingClientRect();
        const stickyHeaderEl = document.querySelector('.mobile-sticky-top-stack') as HTMLElement | null;
        const reentryTopThreshold = isDeferredMobileTopHeader
          ? previewOffset + 12
          : previewOffset + Math.min(stickyHeaderEl?.offsetHeight || 56, 60);
        const nextPassed = resolveCatalogFilterDockState(lastPassed, {
          scrollY,
          filterTop: rect.top,
          filterBottom: rect.bottom,
          enterTopThreshold: enterThreshold,
          reentryTopThreshold,
        });
        emitPassed(nextPassed);
        return;
      }

      if (sentinelEl) {
        const sRect = sentinelEl.getBoundingClientRect();
        emitPassed(sRect.top <= enterThreshold);
      }
    };

    onCatalogFilterPassedChange(false);
    syncCatalogFilterPassed();

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      const topOffset = getPreviewOffset() + 12;
      observer = new IntersectionObserver(
        () => {
          syncCatalogFilterPassed();
        },
        {
          rootMargin: `-${topOffset}px 0px 0px 0px`,
          threshold: [0, 1],
        },
      );
      if (filterEl) observer.observe(filterEl);
      if (sentinelEl) observer.observe(sentinelEl);
    }

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && typeof document !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        syncCatalogFilterPassed();
      });
      resizeObserver.observe(document.documentElement);
    }

    window.addEventListener('scroll', syncCatalogFilterPassed, { passive: true });
    window.addEventListener('resize', syncCatalogFilterPassed, { passive: true });
    return () => {
      observer?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener('scroll', syncCatalogFilterPassed);
      window.removeEventListener('resize', syncCatalogFilterPassed);
      onCatalogFilterPassedChange(false);
    };
  }, [
    activeTab,
    error,
    loading,
    isPublicPreviewMode,
    isDeferredMobileTopHeader,
    catalogSentinelEl,
    catalogStickySentinelRef,
    onCatalogFilterPassedChange,
    totalCatalogItemsCount,
    serverCatalogItems?.length,
    filteredFaunas?.length,
    isCatalogLoading,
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
          ref={setCenteredHeroEl}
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
              <MoreVertical size={18} style={{ color: hasMobileCatalogCover ? 'var(--text-primary)' : 'var(--primary-strong, var(--primary))' }} />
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
                width={1600}
                height={533}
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
                color: 'var(--primary-strong, var(--primary))',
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
                  width={54}
                  height={54}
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
                            color: 'var(--primary-strong, var(--primary))',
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
                            backgroundColor: 'var(--primary)',
                            backgroundImage: 'linear-gradient(135deg, var(--primary) 0%, var(--primary-hover) 100%)',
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
                                backgroundColor: 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))',
                                border: '1px solid var(--status-closed-border, rgba(220, 38, 38, 0.28))',
                                color: 'var(--status-closed-text, #991b1b)',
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
                                  backgroundColor: 'var(--status-closed-text, #991b1b)'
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
                                    color: 'var(--on-primary, #ffffff)',
                                    minHeight: '44px',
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
                                  minHeight: '44px',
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
                                canCreate={Boolean(isPublicPreviewMode && isStoreOwner)}
                                onCreate={openCreateSheet}
                                createLabel="Tambah Item Pertama"
                              />
                            ) : (
                              <>
                                {/* Mobile Search & Filters - Unified Editorial Command Capsule (merges into Morphing Header Capsule on scroll-up) */}
                                {(() => {
                                  const totalCatalogDisplay =
                                    totalCatalogItemsCount > 0
                                      ? totalCatalogItemsCount
                                      : (serverPagination.totalItems || filteredFaunas.length);
                                  const searchPlaceholder =
                                    totalCatalogDisplay > 0
                                      ? `Cari di ${totalCatalogDisplay} koleksi...`
                                      : 'Cari item katalog...';
                                  const activeDrawerCount =
                                    (classFilter !== 'all' ? 1 : 0) +
                                    (habitatFilter !== 'all' ? 1 : 0) +
                                    (sortBy !== 'newest' ? 1 : 0);
                                  const hasAnyActiveFilter = Boolean(
                                    search.trim() ||
                                      classFilter !== 'all' ||
                                      habitatFilter !== 'all' ||
                                      productTypeFilter !== 'all' ||
                                      sortBy !== 'newest',
                                  );
                                  const mobileTypeChips: { id: string; label: string; count: number }[] = [
                                    { id: 'all', label: 'Semua', count: totalCatalogItemsCount },
                                    ...(availableProductTypes.includes('physical') ? [{ id: 'physical', label: 'Barang', count: productTypeCounts['physical'] ?? 0 }] : []),
                                    ...(availableProductTypes.includes('food') ? [{ id: 'food', label: 'Kuliner', count: productTypeCounts['food'] ?? 0 }] : []),
                                    ...(availableProductTypes.includes('service') ? [{ id: 'service', label: 'Jasa', count: productTypeCounts['service'] ?? 0 }] : []),
                                    ...(availableProductTypes.includes('digital') ? [{ id: 'digital', label: 'Digital', count: productTypeCounts['digital'] ?? 0 }] : []),
                                    ...(availableProductTypes.includes('fauna') ? [{ id: 'fauna', label: 'Hewan', count: productTypeCounts['fauna'] ?? 0 }] : []),
                                    ...(availableProductTypes.includes('property') ? [{ id: 'property', label: 'Properti', count: productTypeCounts['property'] ?? 0 }] : []),
                                    ...(availableProductTypes.includes('plant') ? [{ id: 'plant', label: 'Tanaman', count: productTypeCounts['plant'] ?? 0 }] : []),
                                  ];

                                  return (
                                    <section ref={inlineFilterSectionRef} className="mobile-search-section">
                                      {/* Row 1: Unified Editorial Command Capsule */}
                                      <div className="catavor-command-capsule">
                                        {isMobileCatalogBusy ? (
                                          <Loader size={16} className="catavor-command-capsule__icon animate-spin" style={{ color: 'var(--primary-strong, var(--primary))' }} aria-hidden="true" />
                                        ) : (
                                          <Search size={16} className="catavor-command-capsule__icon" aria-hidden="true" />
                                        )}
                                        <input
                                          ref={inlineSearchInputRef}
                                          type="text"
                                          className="catavor-command-capsule__input"
                                          aria-label="Cari item katalog"
                                          placeholder={searchPlaceholder}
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
                                          className={`catavor-command-capsule__action${activeDrawerCount > 0 ? ' active' : ''}`}
                                          onClick={() => setShowFilterSheet(true)}
                                          aria-label="Filter kategori dan urutan katalog"
                                          title="Filter Kategori & Urutan Katalog"
                                        >
                                          <SlidersHorizontal size={14} />
                                          <span>Filter</span>
                                          {activeDrawerCount > 0 && (
                                            <span className="catavor-command-capsule__badge">{activeDrawerCount}</span>
                                          )}
                                        </button>
                                      </div>

                                      {/* Row 2: Product Type Filter Chips (Only shown if store has multiple types) */}
                                      {isHybridStore && (
                                        <div className="catavor-filter-chips-strip" style={{ display: 'flex', gap: '0.4rem', overflowX: 'auto', paddingBottom: '0.1rem', WebkitOverflowScrolling: 'touch' }}>
                                          {mobileTypeChips.map((chip) => (
                                            <button
                                              key={chip.id}
                                              type="button"
                                              className="catavor-type-chip"
                                              aria-pressed={productTypeFilter === chip.id}
                                              onClick={() => {
                                                setProductTypeFilter(chip.id);
                                                setClassFilter('all');
                                              }}
                                            >
                                              <span>{chip.label}</span>
                                              <span className="catavor-type-chip__count">{chip.count}</span>
                                            </button>
                                          ))}
                                        </div>
                                      )}

                                      {/* Row 3: Progressive Disclosure Active Filters & Results Counter (Hidden when unfiltered) */}
                                      {hasAnyActiveFilter && (
                                        <div className="catavor-active-filters-bar">
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                                            <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                                              <strong style={{ color: 'var(--text-primary)' }}>{serverPagination.totalItems > 0 ? serverPagination.totalItems : filteredFaunas.length}</strong> hasil
                                            </span>
                                            {classFilter !== 'all' && (
                                              <button
                                                type="button"
                                                className="catavor-active-filter-pill"
                                                onClick={() => setClassFilter('all')}
                                                title="Hapus filter kategori"
                                              >
                                                <span>{classFilter}</span>
                                                <X size={13} />
                                              </button>
                                            )}
                                            {habitatFilter !== 'all' && (
                                              <button
                                                type="button"
                                                className="catavor-active-filter-pill"
                                                onClick={() => setHabitatFilter('all')}
                                                title="Hapus filter subtipe"
                                              >
                                                <span>{habitatFilter}</span>
                                                <X size={13} />
                                              </button>
                                            )}
                                            {sortBy !== 'newest' && (
                                              <button
                                                type="button"
                                                className="catavor-active-filter-pill"
                                                onClick={() => setSortBy('newest')}
                                                title="Kembalikan urutan default"
                                              >
                                                <span>{sortBy === 'price_asc' ? 'Termurah' : sortBy === 'price_desc' ? 'Tertinggi' : sortBy === 'name_asc' ? 'A - Z' : 'Terlama'}</span>
                                                <X size={13} />
                                              </button>
                                            )}
                                          </div>

                                          <button
                                            type="button"
                                            className="catavor-active-filters-reset"
                                            onClick={() => {
                                              setSearch('');
                                              setClassFilter('all');
                                              setHabitatFilter('all');
                                              setProductTypeFilter('all');
                                              setSortBy('newest');
                                            }}
                                          >
                                            Reset Semua
                                          </button>
                                        </div>
                                      )}
                                    </section>
                                  );
                                })()}
                                <div ref={bindCatalogSentinelRef} aria-hidden="true" style={{ height: 0, width: '100%', pointerEvents: 'none' }} />

                                <div
                                  ref={mobileResultsStageRef}
                                  className={`catavor-catalog-results-stage${isMobileCatalogBusy && hasLoadedCatalogOnceRef.current ? ' is-refining' : ''}${isSettling ? ' is-settling' : ''}`}
                                >
                                  {isMobileCatalogBusy && hasLoadedCatalogOnceRef.current && (
                                    <div className="catavor-catalog-loading-track" aria-hidden="true" />
                                  )}

                                {isCatalogLoading && !hasLoadedCatalogOnceRef.current ? (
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
                                    <h3 style={{ color: 'var(--text-primary)', fontSize: '1rem', fontWeight: 800, marginBottom: '0.25rem' }}>Item Tidak Ditemukan</h3>
                                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Tidak ada item yang sesuai dengan kriteria pencarian atau filter katalog Anda.</p>
                                    <button
                                      type="button"
                                      className="btn-secondary"
                                      onClick={() => { setSearch(''); setClassFilter('all'); setHabitatFilter('all'); setProductTypeFilter('all'); }}
                                      style={{ marginTop: '1rem', minHeight: '44px', padding: '0.5rem 1.1rem', fontSize: '0.78rem', fontWeight: 700, borderRadius: '0.5rem' }}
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
                                            imagePriority={!hasMobileCatalogCover && itemIdx < 2 ? 'high' : itemIdx < 4 ? 'eager' : 'lazy'}
                                            formatPrice={formatPrice}
                                            onSelect={(it) => openDetailsSheet(it.id)}
                                            actionSlot={
                                              <button
                                                type="button"
                                                aria-label="Opsi item"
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

                                          {!isPublicPreviewMode && ((filteredFaunas.length === 1 && itemIdx === 0) || itemIdx === 1) && (
                                            <AdSenseUnit
                                              storePlan={settings?.plan}
                                              isAdminView={false}
                                              isPublicCatalog={Boolean(storeSlug)}
                                              itemCount={filteredFaunas.length}
                                              isSuspended={isStoreSuspended}
                                              dormancyStatus={settings?.dormancy_status}
                                              isBlacklisted={Boolean(settings?.is_blacklisted)}
                                              slotType="header"
                                              style={{ gridColumn: '1 / -1' }}
                                              settings={{ ...platformSettings, ...settings }}
                                            />
                                          )}

                                          {!isPublicPreviewMode && itemIdx === 5 && filteredFaunas.length >= 6 && (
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
                                            />
                                          )}
                                        </React.Fragment>
                                      ))}
                                    </div>

                                    {/* Google AdSense Bottom Banner (Public Catalog Free Tier only) */}
                                    {!isPublicPreviewMode && (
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
                                    />
                                    )}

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
                                </div>
                              </>
                            )}
                          </>
                        )}
                      </>
                    )}

                    {/* ==========================================================
           TAB 2: TENTANG KAMI (Lazy-loaded so initial catalog route skips About/QR/Share chunks)
           ========================================================== */}
                    {activeTab === 'about' && (
                      loading ? (
                        <SharedAboutTabSkeleton variant="mobile" />
                      ) : (
                        <React.Suspense fallback={<SharedAboutTabSkeleton variant="mobile" />}>
                          <MobileStorefrontAboutTab
                            aboutSubView={aboutSubView}
                            setAboutSubView={setAboutSubView}
                            storeSlug={storeSlug}
                            getStoreSlug={getStoreSlug}
                            settings={settings}
                            storeQuota={storeQuota}
                            showToast={showToast}
                            storefrontWA={storefrontWA}
                            resolvedAboutLayout={resolvedAboutLayout}
                            isDeferredAboutHero={isDeferredAboutHero}
                            storeCoverUrl={storeCoverUrl}
                            coverObjectPosition={coverObjectPosition}
                            storeDisplayTitle={storeDisplayTitle}
                            canShowStoreActionMenu={canShowStoreActionMenu}
                            setActionMenuData={setActionMenuData}
                            openBrandMediaPreview={openBrandMediaPreview}
                            aboutShowcaseHeroRef={setAboutShowcaseHeroEl}
                            aboutProfileHeroRef={setAboutProfileHeroEl}
                            handleSafeExternalRedirect={handleSafeExternalRedirect}
                          />
                        </React.Suspense>
                      )
                    )}
      {!loading && !error && settings && !isStoreSuspended && settings.dormancy_status !== 'suspended' && settings.dormancy_status !== 'banned' && !(activeTab === 'about' && aboutSubView === 'qrcode') && (
        <StorefrontAttributionFooter
          plan={settings.plan}
          storeTitle={settings.store_title}
          storeSlug={storeSlug || settings.slug}
          compact
        />
      )}
      {Boolean(brandMediaPreview) && (
        <React.Suspense fallback={null}>
          <MobileImmersiveLightbox
            isOpen={Boolean(brandMediaPreview)}
            images={brandMediaPreview ? [{ src: brandMediaPreview.src, alt: brandMediaPreview.alt, title: brandMediaPreview.title }] : []}
            currentIndex={0}
            onClose={() => setBrandMediaPreview(null)}
          />
        </React.Suspense>
      )}
    </>
  );
};

export default MobileStorefrontCatalogView;
