import './MobileMerchantHeader.css';
import '../../styles/mobileDetail.css';
import { smartBack, useModalBackHandler } from '../../utils/navigation';
import { buildStorefrontNavigationPath, isPreviewPathname } from '../../../../shared/custom-domain/hostContext';
import { canManageDetailItem } from '../../../../shared/auth/storeOwnership';
import { SharedPublicProductCard } from '../../../../shared/catalog/SharedPublicProductCard';
import { SharedProductSpecPanel } from '../../../../shared/catalog/SharedProductSpecPanel';
import { isProductFeatured, resolveGalleryImageFocus, resolveProductPromoDisplay } from '../../../../shared/catalog/productFocusAndPromo';
import { ChevronLeft, Tag, MoreVertical, ShieldAlert, Archive, ChevronRight, ArrowUpRight, ZoomIn, Edit3, Trash2, AlertTriangle, Briefcase, Store, ExternalLink, ShieldCheck, HelpCircle, MessageCircle, ArrowLeft, CheckCircle2, Shield, Scale, Star } from 'lucide-react';
import { getItemModerationMeta } from '../../../../shared/moderation/itemModerationBadge';
import { applyThumbnailErrorFallback, toProductCardThumbnailUrl } from '../../../../shared/media/productThumbnailUrl';
import { useLcpImagePreload } from '../../../../shared/media/useLcpImagePreload';
import { DEFAULT_PRODUCT_PLACEHOLDER, formatMarketplacePlatformPreview, getCatalogItemUnit, isNonEmptyValue, resolveProductWAContact, buildWALink, getItemActionConfig, getMarketplaceCardLabel } from '../../utils/mobileAppConstants';
import React from 'react';
import { ProductDescriptionView, ProductImportantInfoSection } from './MobileStoreSettingsBuilders';
import { AdSenseUnit } from '../AdSenseUnit';
import { VideoPlayerEmbed } from '../VideoEmbed';
import { checkUrlSecurity } from '../../utils/urlSecurity';

const detailActionStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: 'var(--text-primary)',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: '44px',
  minHeight: '44px',
  borderRadius: '9999px'
};

export interface MobileProductDetailViewProps {
  ctx: Record<string, any>;
}

export const MobileProductDetailView: React.FC<MobileProductDetailViewProps> = ({ ctx }) => {
  const {
    activeImageIndex,
    activeTab,
    adminSheetDragY,
    closeSheetWithAnimation,
    closingSheet,
    createAdminSheetDragHandlers,
    detailHeaderRef,
    faunaToDelete,
    formatRupiah,
    generateRekberMessage,
    getRecommendations,
    getStoreSlug,
    handleCloseDetailSheet,
    handleFaunaDelete,
    handleSafeExternalRedirect,
    handleSheetDragEnd,
    handleSheetDragMove,
    handleSheetDragStart,
    heroDragOffset,
    heroSwipedRef,
    heroTouchStartRef,
    isAdminSheetDragging,
    isDetailHeaderHidden,
    isHeroDragging,
    isPublicPreviewMode = false,
    isSheetDragging,
    isStoreOwner,
    isStoreSuspended,
    onSelectPublicCategory,
    openArchiveConfirmModal,
    openDetailsSheet,
    openEditSheet,
    platformSettings,
    renderMobilePreviewBar,
    selectedFauna,
    setActionMenuData,
    setActiveImageIndex,
    setFaunaToDelete,
    setHeroDragOffset,
    setIsDetailActive,
    setIsHeroDragging,
    setLightboxIndex,
    setSelectedFauna,
    setShowLightbox,
    setShowMarketplacesSubMenu,
    setShowPurchaseOptions,
    settings,
    sheetDragY,
    showMarketplacesSubMenu,
    showPurchaseOptions,
    showToast,
    storeSlug,
    storeWAContacts,
    trackAnalytics,
  } = ctx;
  const [showRekberInSheet, setShowRekberInSheet] = React.useState(false);
  const [lastPurchaseSubView, setLastPurchaseSubView] = React.useState<'marketplaces' | 'rekber'>('marketplaces');
  const [purchaseViewportHeight, setPurchaseViewportHeight] = React.useState<number | null>(null);
  const [prevShowPurchaseOptions, setPrevShowPurchaseOptions] = React.useState<boolean>(Boolean(showPurchaseOptions));
  if (prevShowPurchaseOptions !== Boolean(showPurchaseOptions)) {
    setPrevShowPurchaseOptions(Boolean(showPurchaseOptions));
    if (!showPurchaseOptions) {
      setShowRekberInSheet(false);
      setPurchaseViewportHeight(null);
    }
  }
  const activePurchaseSubView: 'root' | 'marketplaces' | 'rekber' = showRekberInSheet
    ? 'rekber'
    : showMarketplacesSubMenu
      ? 'marketplaces'
      : 'root';
  const rootPurchasePanelRef = React.useRef<HTMLDivElement | null>(null);
  const subPurchasePanelRef = React.useRef<HTMLDivElement | null>(null);
  React.useLayoutEffect(() => {
    if (!showPurchaseOptions) return;
    const targetEl = activePurchaseSubView === 'root'
      ? rootPurchasePanelRef.current
      : subPurchasePanelRef.current;
    if (!targetEl) return;

    const measure = () => {
      const maxViewportH = Math.floor(window.innerHeight * 0.84);
      const nextH = Math.min(Math.ceil(targetEl.getBoundingClientRect().height), maxViewportH);
      if (nextH > 0) {
        setPurchaseViewportHeight((prev) => (prev === nextH ? prev : nextH));
      }
    };

    const rafId = window.requestAnimationFrame(measure);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(targetEl);
    window.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [showPurchaseOptions, activePurchaseSubView, lastPurchaseSubView, selectedFauna?.id]);
  useModalBackHandler({
    isOpen: Boolean(showPurchaseOptions) && showRekberInSheet,
    onClose: () => setShowRekberInSheet(false),
    modalId: 'mobile_purchase_rekber_subview',
  });
  const safeGetCleanDomain =
    typeof ctx.getCleanDomain === 'function'
      ? ctx.getCleanDomain
      : (rawUrl?: string) => String(rawUrl || 'rekbersyariah.com').replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  const safeResolveRekberHref =
    typeof ctx.resolveSafeRekberHref === 'function'
      ? ctx.resolveSafeRekberHref
      : (rawUrl?: string) => {
          const sec = checkUrlSecurity(rawUrl || 'https://rekbersyariah.com');
          return sec.isSafe && sec.sanitizedUrl !== '#' ? sec.sanitizedUrl : 'https://rekbersyariah.com';
        };
  const isAdminDetail = activeTab === 'admin';
  const category = String(selectedFauna?.class || '').trim();
  const canFilterCategory = !isPublicPreviewMode && !isAdminDetail && !!category && typeof onSelectPublicCategory === 'function';
  const categoryPill = (
    <span className="catavor-detail-category-pill">
      <Tag size={12} strokeWidth={1.75} aria-hidden="true" />
      <span>{category || 'Umum'}</span>
      {canFilterCategory && <ChevronRight size={13} aria-hidden="true" />}
    </span>
  );
  const promo = resolveProductPromoDisplay(selectedFauna?.price, selectedFauna?.compare_at_price);
  const detailHeroPreloadSrc =
    (Array.isArray(selectedFauna?.detailed_info?.images) && selectedFauna.detailed_info.images.length > 0
      ? selectedFauna.detailed_info.images[Math.min(activeImageIndex, selectedFauna.detailed_info.images.length - 1)]
      : selectedFauna?.image_url) || '';
  useLcpImagePreload(detailHeroPreloadSrc, !isAdminDetail && Boolean(selectedFauna && detailHeroPreloadSrc));

  return (
    (
        selectedFauna ? (
          /* ==========================================================
             FULL-PAGE MOBILE DETAIL VIEW (ADMIN VS PUBLIC SEPARATED)
             ========================================================== */
          <div
            className="animate-fade-in catavor-detail-page"
            data-detail-context={isAdminDetail ? 'admin' : 'public'}
            style={{
              minHeight: '100vh',
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: isAdminDetail ? 'var(--bg-deep)' : 'transparent',
            }}
          >
          {/* Persistent Mode Pratinjau Banner ONLY for Preview Detail View */}
          {!isAdminDetail && isPublicPreviewMode && renderMobilePreviewBar({ isDetail: true })}
          {/* Auto-Hide Header on Scroll Down & Reveal on Scroll Up */}
          <header
            ref={detailHeaderRef}
            className={`mobile-sticky-top-stack catavor-detail-topbar ${isAdminDetail ? 'merchant-title-bar merchant-page-header' : ''} ${(isPublicPreviewMode && !isAdminDetail) ? 'has-preview-bar' : ''} ${isDetailHeaderHidden ? 'scroll-hidden' : 'scroll-visible'}`}
            style={isAdminDetail ? undefined : {
              backgroundColor: 'var(--header-bg)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              borderBottom: '1px solid var(--border-light)',
              minHeight: '52px',
              padding: '0 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              boxSizing: 'border-box'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: isAdminDetail ? '0.65rem' : '4px', minWidth: 0, flex: 1 }}>
              <button
                type="button"
                onClick={() => smartBack(() => {
                  handleCloseDetailSheet();
                  const slug = storeSlug || getStoreSlug() || '';
                  if (slug) {
                    window.history.replaceState(
                      {},
                      '',
                      isAdminDetail ? `/${slug}/admin/items` : buildStorefrontNavigationPath(slug, '', { isPreview: isPreviewPathname(window.location.pathname) })
                    );
                  }
                })}
                aria-label="Kembali"
                title={isAdminDetail ? 'Kembali ke Daftar Item Admin' : 'Kembali ke Katalog'}
                style={isAdminDetail ? { minWidth: '44px', minHeight: '44px', flexShrink: 0 } : detailActionStyle}
              >
                {isAdminDetail ? <ArrowLeft /> : <ChevronLeft size={18} />}
              </button>
              {!isAdminDetail && <span style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-primary)' }}>Detail Item</span>}
            </div>

            {isAdminDetail && <h2>Detail Item</h2>}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => setActionMenuData({ type: 'item', item: selectedFauna })}
                aria-label="Opsi Item"
                style={isAdminDetail ? { ...detailActionStyle, color: 'var(--primary-strong, var(--primary))' } : detailActionStyle}
                title="Opsi Item"
              >
                <MoreVertical size={isAdminDetail ? 20 : 18} />
              </button>
            </div>
          </header>

          {/* Scrollable Content (Window scroll drives auto-hide header cleanly) */}
          <div style={{ flex: 1, paddingBottom: '90px' }}>
            {/* Moderation Status Banner */}
            {(() => {
              const modMeta = getItemModerationMeta((selectedFauna as any).moderation_status);
              if (!modMeta) return null;
              return (
                <div style={{
                  margin: '1.15rem 1rem 0.75rem 1rem',
                  padding: '1rem 1.1rem',
                  borderRadius: '0.75rem',
                  backgroundColor: modMeta.bg,
                  border: `1px solid ${modMeta.border}`,
                  display: 'flex',
                  gap: '0.75rem',
                  alignItems: 'flex-start'
                }}>
                  <ShieldAlert size={22} color={modMeta.color} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 800, color: modMeta.color, marginBottom: '0.25rem' }}>
                      {modMeta.bannerTitle}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      {modMeta.bannerDescription}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Archived Status Banner (only if archived manually and not moderated) */}
            {(selectedFauna as any).is_active === false && !getItemModerationMeta((selectedFauna as any).moderation_status) && (
              <div style={{
                margin: '1.15rem 1rem 1.25rem 1rem',
                padding: '1rem 1.1rem',
                borderRadius: '0.75rem',
                backgroundColor: 'rgba(245, 158, 11, 0.08)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: 1 }}>
                  <Archive size={22} color="#f59e0b" style={{ flexShrink: 0 }} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#f59e0b', marginBottom: '0.2rem', lineHeight: 1.3 }}>
                      Item Ini Berstatus Diarsipkan
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      Item disembunyikan dari katalog publik toko.
                    </div>
                  </div>
                </div>
                {canManageDetailItem({
                  isPublicStorefront: !isAdminDetail && !isPublicPreviewMode,
                  isAdminView: isAdminDetail,
                  isPreviewAuthorized: Boolean(isPublicPreviewMode),
                  isVerifiedStoreOwner: Boolean(isStoreOwner),
                  item: selectedFauna,
                  activeStoreId: settings?.id,
                  activeStoreSlug: storeSlug || getStoreSlug() || '',
                }) && (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => openArchiveConfirmModal(selectedFauna, true)}
                    style={{
                      padding: '0.45rem 0.95rem',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      borderRadius: '0.5rem',
                      flexShrink: 0
                    }}
                  >
                    Aktifkan
                  </button>
                )}
              </div>
            )}

            {/* Product Media & Hero Gallery */}
            {(() => {
              const galleryImages: string[] = (selectedFauna.detailed_info?.images && Array.isArray(selectedFauna.detailed_info.images) && selectedFauna.detailed_info.images.length > 0)
                ? selectedFauna.detailed_info.images
                : (selectedFauna.image_url ? [selectedFauna.image_url] : []);
              const totalGalleryImages = galleryImages.length;
              const currentImgIdx = Math.min(activeImageIndex, Math.max(0, totalGalleryImages - 1));
              const currentImageSrc = galleryImages[currentImgIdx] || selectedFauna.image_url || DEFAULT_PRODUCT_PLACEHOLDER;

              return (
                <div>
                  {/* Hero Container */}
                  <div 
                    style={{ 
                      position: 'relative', 
                      width: '100%', 
                      height: '330px', 
                      background: 'var(--bg-deep, #0f172a)',
                      overflow: 'hidden',
                      touchAction: totalGalleryImages > 1 ? 'pan-y' : 'auto',
                      userSelect: 'none',
                      WebkitUserSelect: 'none'
                    }}
                    onTouchStart={(e) => {
                      if (totalGalleryImages > 1 && e.touches.length === 1) {
                        const touch = e.touches[0];
                        heroTouchStartRef.current = { x: touch.clientX, y: touch.clientY, time: Date.now() };
                        heroSwipedRef.current = false;
                        setIsHeroDragging(true);
                        setHeroDragOffset(0);
                      }
                    }}
                    onTouchMove={(e) => {
                      if (!heroTouchStartRef.current || e.touches.length !== 1) return;
                      const touch = e.touches[0];
                      const dx = touch.clientX - heroTouchStartRef.current.x;
                      const dy = touch.clientY - heroTouchStartRef.current.y;
                      if (Math.abs(dx) > Math.abs(dy)) {
                        setHeroDragOffset(dx * 0.42);
                        if (Math.abs(dx) > 10) {
                          heroSwipedRef.current = true;
                        }
                      }
                    }}
                    onTouchEnd={(e) => {
                      setIsHeroDragging(false);
                      setHeroDragOffset(0);
                      if (heroTouchStartRef.current && totalGalleryImages > 1) {
                        const touch = e.changedTouches[0];
                        const dx = touch.clientX - heroTouchStartRef.current.x;
                        const dy = touch.clientY - heroTouchStartRef.current.y;
                        const dt = Date.now() - heroTouchStartRef.current.time;
                        if (Math.abs(dx) >= 35 && Math.abs(dx) > Math.abs(dy) * 1.1 && dt < 600) {
                          heroSwipedRef.current = true;
                          if (dx < 0) {
                            setActiveImageIndex((currentImgIdx + 1) % totalGalleryImages);
                          } else {
                            setActiveImageIndex((currentImgIdx - 1 + totalGalleryImages) % totalGalleryImages);
                          }
                        }
                      }
                      setTimeout(() => {
                        heroSwipedRef.current = false;
                      }, 180);
                      heroTouchStartRef.current = null;
                    }}
                    onTouchCancel={() => {
                      setIsHeroDragging(false);
                      setHeroDragOffset(0);
                      heroTouchStartRef.current = null;
                      heroSwipedRef.current = false;
                    }}
                    onMouseDown={(e) => {
                      if (totalGalleryImages > 1) {
                        heroTouchStartRef.current = { x: e.clientX, y: e.clientY, time: Date.now() };
                        heroSwipedRef.current = false;
                        setIsHeroDragging(true);
                        setHeroDragOffset(0);
                      }
                    }}
                    onMouseMove={(e) => {
                      if (!heroTouchStartRef.current || !isHeroDragging) return;
                      const dx = e.clientX - heroTouchStartRef.current.x;
                      const dy = e.clientY - heroTouchStartRef.current.y;
                      if (Math.abs(dx) > Math.abs(dy)) {
                        setHeroDragOffset(dx * 0.42);
                        if (Math.abs(dx) > 10) {
                          heroSwipedRef.current = true;
                        }
                      }
                    }}
                    onMouseUp={(e) => {
                      if (!isHeroDragging) return;
                      setIsHeroDragging(false);
                      setHeroDragOffset(0);
                      if (heroTouchStartRef.current && totalGalleryImages > 1) {
                        const dx = e.clientX - heroTouchStartRef.current.x;
                        const dy = e.clientY - heroTouchStartRef.current.y;
                        const dt = Date.now() - heroTouchStartRef.current.time;
                        if (Math.abs(dx) >= 35 && Math.abs(dx) > Math.abs(dy) * 1.1 && dt < 600) {
                          heroSwipedRef.current = true;
                          if (dx < 0) {
                            setActiveImageIndex((currentImgIdx + 1) % totalGalleryImages);
                          } else {
                            setActiveImageIndex((currentImgIdx - 1 + totalGalleryImages) % totalGalleryImages);
                          }
                        }
                      }
                      setTimeout(() => {
                        heroSwipedRef.current = false;
                      }, 180);
                      heroTouchStartRef.current = null;
                    }}
                    onMouseLeave={() => {
                      if (isHeroDragging) {
                        setIsHeroDragging(false);
                        setHeroDragOffset(0);
                        heroTouchStartRef.current = null;
                      }
                    }}
                  >
                    <img
                      src={currentImageSrc}
                      alt={selectedFauna.name}
                      loading="eager"
                      decoding="async"
                      fetchPriority="high"
                      style={{ 
                        width: '100%', 
                        height: '100%', 
                        objectFit: 'contain',
                        objectPosition: 'center',
                        backgroundColor: 'var(--bg-deep)',
                        display: 'block',
                        cursor: 'zoom-in',
                        transform: heroDragOffset !== 0 ? `translateX(${heroDragOffset}px)` : 'none',
                        transition: isHeroDragging ? 'none' : 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
                        userSelect: 'none',
                        WebkitUserSelect: 'none',
                        WebkitTouchCallout: 'none'
                      }} 
                      onClick={() => {
                        if (heroSwipedRef.current) {
                          heroSwipedRef.current = false;
                          return;
                        }
                        setLightboxIndex(currentImgIdx);
                        setShowLightbox(true);
                      }}
                      onError={(e) => {
                        e.currentTarget.src = DEFAULT_PRODUCT_PLACEHOLDER;
                      }}
                    />

                    {/* Floating Prev Touch Button */}
                    {totalGalleryImages > 1 && (
                      <button
                        type="button"
                        aria-label="Foto Sebelumnya"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveImageIndex((currentImgIdx - 1 + totalGalleryImages) % totalGalleryImages);
                        }}
                        className="mobile-gallery-arrow"
                        style={{ left: '0.65rem' }}
                      >
                        <ChevronLeft size={16} aria-hidden="true" />
                      </button>
                    )}

                    {/* Floating Next Touch Button */}
                    {totalGalleryImages > 1 && (
                      <button
                        type="button"
                        aria-label="Foto Selanjutnya"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveImageIndex((currentImgIdx + 1) % totalGalleryImages);
                        }}
                        className="mobile-gallery-arrow"
                        style={{ right: '0.65rem' }}
                      >
                        <ChevronRight size={16} aria-hidden="true" />
                      </button>
                    )}

                    {/* Floating Pill Counter */}
                    {totalGalleryImages > 1 && (
                      <div
                        data-gallery-counter="true"
                        aria-live="polite"
                        style={{
                          position: 'absolute',
                          top: '0.75rem',
                          right: '0.75rem',
                          background: 'rgba(0, 0, 0, 0.58)',
                          backdropFilter: 'blur(8px)',
                          color: '#ffffff',
                          padding: '2px 8px',
                          borderRadius: '9999px',
                          fontSize: '0.6875rem',
                          fontWeight: 700,
                          letterSpacing: '0.02em',
                          fontVariantNumeric: 'tabular-nums',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: '1px solid rgba(255, 255, 255, 0.18)',
                          pointerEvents: 'none',
                          zIndex: 5
                        }}
                      >
                        <span>{currentImgIdx + 1} / {totalGalleryImages}</span>
                      </div>
                    )}

                    {/* Floating Zoom Hint (Bottom-Left) */}
                    <div
                      key={selectedFauna.id}
                      className="mobile-gallery-hint"
                      style={{
                        position: 'absolute',
                        bottom: '0.65rem',
                        left: '0.65rem',
                        background: 'rgba(15, 23, 42, 0.65)',
                        backdropFilter: 'blur(8px)',
                        color: 'rgba(255, 255, 255, 0.9)',
                        padding: '0.25rem 0.55rem',
                        borderRadius: '6px',
                        fontSize: '0.7rem',
                        fontWeight: 500,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        pointerEvents: 'none',
                        zIndex: 5
                      }}
                    >
                      <ZoomIn size={12} />
                      <span>{totalGalleryImages > 1 ? 'Geser foto atau ketuk perbesar' : 'Ketuk untuk perbesar'}</span>
                    </div>
                  </div>

                  {/* Thumbnails Track */}
                  {totalGalleryImages > 1 && (
                    <div 
                      style={{ 
                        display: 'flex', 
                        gap: '0.5rem', 
                        padding: '0.65rem 1rem', 
                        overflowX: 'auto', 
                        maxWidth: '100%',
                        borderBottom: '1px solid var(--border-light)',
                        background: 'var(--bg-card)',
                        scrollbarWidth: 'none',
                        WebkitOverflowScrolling: 'touch'
                      }}
                    >
                      {galleryImages.map((imgUrl: string, idx: number) => {
                        const isActive = currentImgIdx === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            aria-label={`Lihat foto ${idx + 1}`}
                            onClick={() => setActiveImageIndex(idx)}
                            style={{
                              position: 'relative',
                              padding: 0,
                              margin: 0,
                              background: 'transparent',
                              border: 'none',
                              cursor: 'pointer',
                              flexShrink: 0,
                              borderRadius: '0.5rem',
                              outline: 'none'
                            }}
                          >
                            <img
                              src={toProductCardThumbnailUrl(imgUrl)}
                              alt={`Foto ${idx + 1}`}
                              loading="lazy"
                              decoding="async"
                              style={{
                                width: '48px',
                                height: '48px',
                                objectFit: 'cover',
                                objectPosition: resolveGalleryImageFocus(selectedFauna, idx),
                                borderRadius: '0.5rem',
                                display: 'block',
                                border: isActive ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                                boxShadow: isActive ? '0 0 0 2px var(--primary-glow, rgba(99, 102, 241, 0.3))' : 'none',
                                opacity: isActive ? 1 : 0.65,
                                transform: isActive ? 'scale(1.04)' : 'scale(1)',
                                transition: 'all 0.2s ease'
                              }}
                              onError={(e) => {
                                applyThumbnailErrorFallback(e.currentTarget, imgUrl, DEFAULT_PRODUCT_PLACEHOLDER);
                              }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="catavor-detail-hero-info mobile-detail-summary">
              <div className="mobile-detail-price">
                <strong>{formatRupiah(selectedFauna.price)}</strong>
                {promo.hasDiscount && promo.compareAtPrice !== null && (
                  <span className="mobile-detail-promo">
                    <del>{formatRupiah(promo.compareAtPrice)}</del>
                    <span>-{promo.discountPercent}%</span>
                  </span>
                )}
              </div>
              <h2 className="catavor-detail-title">{selectedFauna.name}</h2>
              {(selectedFauna.product_type === 'fauna' || selectedFauna.product_type === 'plant') && isNonEmptyValue(selectedFauna.scientific_name) && (
                <div className="mobile-detail-scientific">{selectedFauna.scientific_name}</div>
              )}
              <div className="mobile-detail-meta">
                {canFilterCategory ? (
                  <button
                    type="button"
                    className="mobile-detail-category-link"
                    onClick={() => onSelectPublicCategory(category)}
                    aria-label={`Lihat semua item kategori ${category}`}
                    title={`Filter etalase berdasarkan kategori ${category}`}
                  >
                    {categoryPill}
                  </button>
                ) : categoryPill}
                {isProductFeatured(selectedFauna) && (
                  <span
                    className="catavor-detail-tag"
                    style={{
                      backgroundColor: 'rgba(245, 158, 11, 0.14)',
                      color: 'var(--status-warning-text, #d97706)',
                      borderColor: 'rgba(245, 158, 11, 0.36)',
                      fontWeight: 800
                    }}
                  >
                    <Star size={11} fill="currentColor" strokeWidth={2.2} />
                    UNGGULAN
                  </span>
                )}
                {selectedFauna.conservation_status && (
                  <span
                    className="catavor-detail-tag catavor-detail-status-badge"
                    data-tag-tone={/habis|sold|tidak tersedia/i.test(selectedFauna.conservation_status) ? 'muted' : 'accent'}
                  >
                    <span className="catavor-detail-tag__dot" aria-hidden="true" />
                    {selectedFauna.conservation_status}
                  </span>
                )}
                {selectedFauna.product_type === 'property' && selectedFauna.attributes?.transaction_type && (
                  <span className="catavor-detail-tag">
                    {selectedFauna.attributes.transaction_type}
                  </span>
                )}
                {selectedFauna.product_type === 'automotive' && selectedFauna.attributes?.transaction_type && (
                  <span className="catavor-detail-tag">
                    {selectedFauna.attributes.transaction_type}
                  </span>
                )}
                {selectedFauna.product_type === 'food' && selectedFauna.attributes?.halal_status && (
                  <span className="catavor-detail-tag">
                    {selectedFauna.attributes.halal_status}
                  </span>
                )}
                {selectedFauna.product_type !== 'service' && selectedFauna.product_type !== 'property' && selectedFauna.product_type !== 'automotive' && ((selectedFauna.min_order && selectedFauna.min_order > 1) || (selectedFauna.attributes?.min_order && selectedFauna.attributes.min_order > 1)) && (
                  <span className="catavor-detail-tag">
                    {selectedFauna.product_type === 'food' ? 'Min. Pesanan' : 'Min. Beli'}: {selectedFauna.min_order || selectedFauna.attributes?.min_order} {getCatalogItemUnit(selectedFauna)}
                  </span>
                )}
                {selectedFauna.product_type !== 'property' && selectedFauna.product_type !== 'automotive' && ((selectedFauna.max_order && selectedFauna.max_order > 0) || (selectedFauna.attributes?.max_order && selectedFauna.attributes.max_order > 0)) && (
                  <span className="catavor-detail-tag">
                    {selectedFauna.product_type === 'food' ? 'Maks. Pesanan' : (selectedFauna.product_type === 'service' ? 'Maks. Pemesanan' : 'Maks. Beli')}: {selectedFauna.max_order || selectedFauna.attributes?.max_order} {getCatalogItemUnit(selectedFauna)}
                  </span>
                )}
              </div>
            </div>

            {/* Unified Product Specifications (Highlight Strip + Structured Rows) */}
            <SharedProductSpecPanel item={selectedFauna} variant="mobile" />

            {/* Description with Expand/Collapse */}
            <ProductDescriptionView 
              description={selectedFauna.description} 
              isMobile={true} 
              title={selectedFauna.product_type === 'plant' ? 'Deskripsi & Karakteristik Tanaman' : (selectedFauna.product_type === 'property' ? 'Deskripsi & Keunggulan Properti' : (selectedFauna.product_type === 'automotive' ? 'Deskripsi & Detail Unit' : (selectedFauna.product_type === 'fauna' ? 'Deskripsi & Kondisi Hewan' : (selectedFauna.product_type === 'service' ? 'Deskripsi Cakupan Layanan' : (selectedFauna.product_type === 'digital' ? 'Deskripsi & Isi Materi Digital' : (selectedFauna.product_type === 'food' ? 'Deskripsi Menu & Komposisi' : 'Deskripsi Produk & Spesifikasi'))))))}
            />

            {/* Important Information with Dynamic Contextual Action Buttons */}
            <ProductImportantInfoSection item={selectedFauna} isMobile={true} />

            {activeTab !== 'admin' && Boolean(storeSlug) && (
              <AdSenseUnit
                storePlan={settings?.plan}
                isAdminView={false}
                isPublicCatalog={true}
                itemCount={selectedFauna ? 1 : 0}
                isSuspended={isStoreSuspended}
                dormancyStatus={settings?.dormancy_status}
                isBlacklisted={Boolean(settings?.is_blacklisted)}
                slotType="product_detail"
                style={{ margin: '0.5rem 1rem', width: 'calc(100% - 2rem)' }}
                settings={{ ...platformSettings, ...settings }}
              />
            )}

            {/* Universal Multi-Platform Video Embed (YouTube, Shorts, TikTok, IG Reels) */}
            {selectedFauna.video_url && (
              <div className="catavor-detail-video-section" style={{ padding: '0.85rem 1rem', borderBottom: '1px solid var(--border-light)' }}>
                <VideoPlayerEmbed 
                  url={selectedFauna.video_url} 
                  title={selectedFauna.product_type === 'plant' ? 'Video Kondisi & Review Tanaman' : (selectedFauna.product_type === 'property' ? 'Video Virtual Tour Properti' : (selectedFauna.product_type === 'automotive' ? 'Video Walkaround & Review Unit' : (selectedFauna.product_type === 'fauna' ? 'Video Hewan / Feeding Video' : (selectedFauna.product_type === 'digital' ? 'Video Preview & Demo' : (selectedFauna.product_type === 'service' ? 'Video Dokumentasi / Hasil Kerja' : (selectedFauna.product_type === 'food' ? 'Video Review & Penyajian' : 'Video Review & Unboxing'))))))}
                  onVideoInteract={() => trackAnalytics('video_view', selectedFauna.id, selectedFauna.product_type, { product_name: selectedFauna.name })}
                />
              </div>
            )}

            {/* Recommendations Section (Multi-Sector Recommendation & Graceful Hiding) */}
            {activeTab !== 'admin' && getRecommendations(selectedFauna).length > 0 && (
              <div className="catavor-detail-recs-section" style={{ padding: '1rem', borderTop: '1px solid var(--border-light)', marginTop: '1rem' }}>
                <div style={{ marginBottom: '0.75rem' }}>
                  <h3 className="catavor-detail-section-heading" style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-heading)', margin: 0 }}>
                    Rekomendasi Katalog Lainnya
                  </h3>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem', marginBottom: 0 }}>
                    Pilihan produk dan layanan lainnya dari toko ini
                  </p>
                </div>
                <div className="mobile-recs-grid">
                  {getRecommendations(selectedFauna).map((rec: any) => (
                    <SharedPublicProductCard
                      key={rec.id}
                      item={rec}
                      variant="recommendation"
                      className="mobile-grid-card"
                      headingLevel="h4"
                      dataNav={true}
                      formatPrice={formatRupiah}
                      fallbackImageUrl={DEFAULT_PRODUCT_PLACEHOLDER}
                      onSelect={(it) => openDetailsSheet(it.id, { initialItem: it })}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer (Sticky/Floating) */}
          <div data-bottom-sticky="true" className="catavor-detail-bottom-bar" style={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            background: 'var(--header-bg)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            borderTop: '1px solid var(--border-light)',
            padding: '0.75rem 1rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            zIndex: 90
          }}>
            {activeTab === 'admin' ? (
                // Admin footer actions
                <>
                  <button
                    type="button"
                    data-back="true"
                    aria-label="Kembali"
                    className="btn-secondary"
                    onClick={() => smartBack(() => {
                      handleCloseDetailSheet();
                      const slug = storeSlug || getStoreSlug() || '';
                      if (slug) {
                        window.history.replaceState({}, '', `/${slug}/admin/items`);
                      }
                    })}
                    style={{ flex: 1, height: '44px', fontSize: '0.85rem', borderRadius: '0.35rem' }}
                  >
                    Kembali
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={settings.dormancy_status === 'suspended' || settings.is_suspended}
                    onClick={() => {
                      if (settings.dormancy_status === 'suspended' || settings.is_suspended) return;
                      const temp = selectedFauna;
                      setIsDetailActive(false);
                      setSelectedFauna(null);
                      openEditSheet(temp);
                    }}
                    style={{
                      flex: 1,
                      height: '44px',
                      fontSize: '0.85rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.25rem',
                      borderRadius: '0.35rem',
                      ...((settings.dormancy_status === 'suspended' || settings.is_suspended) ? { opacity: 0.5, cursor: 'not-allowed' } : {})
                    }}
                    title={(settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'Toko sedang dibekukan sementara' : 'Edit data item ini'}
                  >
                    <Edit3 size={14} />
                    <span>Edit Data</span>
                  </button>
                  <button
                    type="button"
                    className="btn-danger"
                    disabled={settings.dormancy_status === 'suspended' || settings.is_suspended}
                    onClick={() => {
                      if (settings.dormancy_status === 'suspended' || settings.is_suspended) return;
                      setFaunaToDelete(selectedFauna);
                    }}
                    style={{
                      flex: 1,
                      height: '44px',
                      fontSize: '0.85rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.25rem',
                      borderRadius: '0.35rem',
                      ...((settings.dormancy_status === 'suspended' || settings.is_suspended) ? { opacity: 0.5, cursor: 'not-allowed' } : {})
                    }}
                    title={(settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'Toko sedang dibekukan sementara' : ''}
                  >
                    <Trash2 size={14} />
                    Hapus
                  </button>
                </>
              ) : (
                // Customer footer actions (Dynamic Purchase Options) + Quick Edit for Preview/Owner
                <>
                  {canManageDetailItem({
                    isPublicStorefront: !isAdminDetail && !isPublicPreviewMode,
                    isAdminView: isAdminDetail,
                    isPreviewAuthorized: Boolean(isPublicPreviewMode),
                    isVerifiedStoreOwner: Boolean(isStoreOwner),
                    item: selectedFauna,
                    activeStoreId: settings?.id,
                    activeStoreSlug: storeSlug || getStoreSlug() || '',
                  }) && (
                    <button
                      type="button"
                      disabled={settings.dormancy_status === 'suspended' || settings.is_suspended}
                      onClick={() => {
                        if (settings.dormancy_status === 'suspended' || settings.is_suspended) return;
                        const temp = selectedFauna;
                        setIsDetailActive(false);
                        setSelectedFauna(null);
                        openEditSheet(temp);
                      }}
                      style={{
                        height: '44px',
                        padding: '0 0.85rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.35rem',
                        borderRadius: '0.6rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card-hover)',
                        color: 'var(--primary-strong, var(--primary))',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        cursor: (settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'not-allowed' : 'pointer',
                        opacity: (settings.dormancy_status === 'suspended' || settings.is_suspended) ? 0.5 : 1,
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                        transition: 'all 0.15s ease'
                      }}
                      title={(settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'Toko sedang dibekukan sementara' : 'Edit Item'}
                    >
                      <Edit3 size={14} />
                      <span>Edit</span>
                    </button>
                  )}
                  {getItemModerationMeta((selectedFauna as any).moderation_status) ? (
                    <button
                      type="button"
                      disabled
                      style={{
                        flex: 1,
                        height: '44px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: getItemModerationMeta((selectedFauna as any).moderation_status)!.bg,
                        border: `1px solid ${getItemModerationMeta((selectedFauna as any).moderation_status)!.border}`,
                        color: getItemModerationMeta((selectedFauna as any).moderation_status)!.color,
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        borderRadius: '0.6rem',
                        gap: '0.45rem',
                        cursor: 'not-allowed'
                      }}
                    >
                      <ShieldAlert size={16} />
                      <span>{getItemModerationMeta((selectedFauna as any).moderation_status)!.label}</span>
                    </button>
                  ) : selectedFauna.product_type === 'automotive' ? (() => {
                    const autoRekberRaw = selectedFauna.detailed_info?.enable_wa_rekber !== undefined
                      ? Boolean(selectedFauna.detailed_info.enable_wa_rekber)
                      : (selectedFauna.attributes?.enable_wa_rekber !== undefined ? Boolean(selectedFauna.attributes.enable_wa_rekber) : false);
                    const autoDirectRaw = selectedFauna.detailed_info?.enable_wa_direct !== undefined
                      ? Boolean(selectedFauna.detailed_info.enable_wa_direct)
                      : (selectedFauna.attributes?.enable_wa_direct !== undefined ? Boolean(selectedFauna.attributes.enable_wa_direct) : true);
                    const itemWA = resolveProductWAContact(selectedFauna, storeWAContacts, settings.whatsapp_number);
                    const hasPhone = Boolean(itemWA.cleanNumber);
                    const showDirect = hasPhone && settings.enable_wa_direct !== false && autoDirectRaw;
                    const showRekber = hasPhone && settings.enable_wa_rekber !== false && autoRekberRaw && platformSettings.rekber_enabled !== '0';
                    const openDirectAutoWA = () => {
                      if (!itemWA.cleanNumber) {
                        showToast('Nomor WhatsApp penjual belum dikonfigurasi.', 'error');
                        return;
                      }
                      if (isPublicPreviewMode) {
                        showToast('Mode Pratinjau: Membuka uji tautan WhatsApp (klik tidak dihitung ke analitik)', 'info');
                      } else {
                        trackAnalytics('direct_wa_click', selectedFauna.id, selectedFauna.product_type, { product_name: selectedFauna.name });
                      }
                      const a = selectedFauna.attributes || {};
                      const infoParts = [
                        a.year ? `Tahun ${a.year}` : '',
                        a.transmission ? String(a.transmission) : '',
                        a.mileage_km !== undefined && a.mileage_km !== null && String(a.mileage_km).trim() !== ''
                          ? `${Number(String(a.mileage_km).replace(/\D/g, '')).toLocaleString('id-ID')} km`
                          : '',
                        a.vehicle_location ? String(a.vehicle_location) : '',
                      ].filter(Boolean);
                      const specLine = infoParts.length > 0 ? `\nInfo unit: ${infoParts.join(' \u2022 ')}` : '';
                      const msg = `Halo *${settings.store_title || 'Catavor'}*, saya tertarik dengan unit otomotif berikut:\n*${selectedFauna.name}* (Harga: ${formatRupiah(selectedFauna.price)})${specLine}\n\nMohon info ketersediaan, detail kondisi, dan jadwal cek unit langsung. Terima kasih.`;
                      window.open(buildWALink(itemWA.cleanNumber, msg), '_blank', 'noopener,noreferrer');
                    };
                    const openRekberAuto = () => {
                      setShowMarketplacesSubMenu(false);
                      setShowPurchaseOptions(true);
                    };

                    if (showDirect && showRekber) {
                      return (
                        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.45rem' }}>
                          <button
                            type="button"
                            onClick={openRekberAuto}
                            className="btn-secondary"
                            style={{
                              height: '44px',
                              padding: '0 0.6rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.35rem',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              borderRadius: '0.6rem',
                              border: '1px solid var(--border-light)',
                              backgroundColor: 'var(--bg-card)',
                              color: 'var(--text-primary)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              cursor: 'pointer'
                            }}
                          >
                            <ShieldCheck size={15} style={{ flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>Via Rekber</span>
                          </button>
                          <button
                            type="button"
                            onClick={openDirectAutoWA}
                            className="btn-primary catavor-detail-cta-primary"
                            style={{
                              height: '44px',
                              padding: '0 0.6rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.35rem',
                              backgroundColor: 'var(--primary)',
                              borderColor: 'var(--primary)',
                              color: 'var(--on-primary, #ffffff)',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              borderRadius: '0.6rem',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              cursor: 'pointer',
                              boxShadow: '0 4px 14px var(--primary-glow)'
                            }}
                          >
                            <MessageCircle size={15} style={{ flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>WA Penjual</span>
                          </button>
                        </div>
                      );
                    }
                    if (showRekber) {
                      return (
                        <button
                          type="button"
                          onClick={openRekberAuto}
                          className="btn-primary catavor-detail-cta-primary"
                          style={{
                            flex: 1,
                            height: '44px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: 'var(--primary)',
                            borderColor: 'var(--primary)',
                            color: 'var(--on-primary, #ffffff)',
                            fontSize: '0.88rem',
                            fontWeight: 700,
                            borderRadius: '0.6rem',
                            gap: '0.45rem',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            boxShadow: '0 4px 14px var(--primary-glow)'
                          }}
                        >
                          <ShieldCheck size={16} style={{ flexShrink: 0 }} />
                          <span>Order via Rekber</span>
                        </button>
                      );
                    }
                    return (
                      <button
                        type="button"
                        onClick={openDirectAutoWA}
                        className="btn-primary catavor-detail-cta-primary"
                        style={{
                          flex: 1,
                          height: '44px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: 'var(--primary)',
                          borderColor: 'var(--primary)',
                          color: 'var(--on-primary, #ffffff)',
                          fontSize: '0.88rem',
                          fontWeight: 700,
                          borderRadius: '0.6rem',
                          gap: '0.45rem',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          boxShadow: '0 4px 14px var(--primary-glow)'
                        }}
                      >
                        <MessageCircle size={16} style={{ flexShrink: 0 }} />
                        <span>WA Langsung Penjual</span>
                      </button>
                    );
                  })() : (
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedFauna.product_type === 'property') {
                          const itemWA = resolveProductWAContact(selectedFauna, storeWAContacts, settings.whatsapp_number);
                          if (itemWA.cleanNumber) {
                            if (isPublicPreviewMode) {
                              showToast('Mode Pratinjau: Membuka uji tautan WhatsApp (klik tidak dihitung ke analitik)', 'info');
                            } else {
                              trackAnalytics('direct_wa_click', selectedFauna.id, selectedFauna.product_type, { product_name: selectedFauna.name });
                            }
                            const message = `Halo *${settings.store_title || 'Catavor'}*, saya tertarik dengan listing properti berikut:\n*${selectedFauna.name}* (${selectedFauna.attributes?.transaction_type || 'Dijual'} - Harga: ${formatRupiah(selectedFauna.price)})\n\nMohon info detail mengenai kelengkapan dokumen/legalitas serta ketersediaan jadwal untuk survey lokasi langsung. Terima kasih.`;
                            window.open(buildWALink(itemWA.cleanNumber, message), '_blank', 'noopener,noreferrer');
                          } else {
                            showToast('Nomor WhatsApp admin/agen belum dikonfigurasi di pengaturan katalog.', 'error');
                          }
                          return;
                        }
                        setShowMarketplacesSubMenu(false);
                        setShowPurchaseOptions(true);
                      }}
                      className="btn-primary catavor-detail-cta-primary"
                      style={{
                        flex: 1,
                        height: '44px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: 'var(--primary)',
                        borderColor: 'var(--primary)',
                        color: 'var(--on-primary, #ffffff)',
                        fontSize: isPublicPreviewMode ? '0.84rem' : '0.88rem',
                        fontWeight: 700,
                        borderRadius: '0.6rem',
                        gap: '0.45rem',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        boxShadow: '0 4px 14px var(--primary-glow)'
                      }}
                    >
                      {(() => {
                        const actionConfig = getItemActionConfig(selectedFauna);
                        const ActionIcon = actionConfig.Icon;
                        return (
                          <>
                            <ActionIcon size={16} style={{ flexShrink: 0 }} />
                            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {isPublicPreviewMode ? actionConfig.shortLabel : actionConfig.fullLabel}
                            </span>
                          </>
                        );
                      })()}
                    </button>
                  )}
                </>
              )}
            </div>

            {/* RENDER IN-DETAIL FAUNA DELETE MODAL CONFIRMATION */}
            {faunaToDelete && (
              <div className="bottom-sheet-confirm-overlay" onClick={() => setFaunaToDelete(null)}>
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Konfirmasi Hapus Item"
                  data-bottom-sheet="true"
                  className={`bottom-sheet-confirm ${isAdminSheetDragging ? 'is-dragging' : ''}`}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    transform: `translateY(${adminSheetDragY}px)`,
                    transition: isAdminSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
                  }}
                >
                  <div
                    data-sheet-apron="true"
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: '-64px',
                      height: '65px',
                      backgroundColor: 'var(--bg-deep, #0f172a)',
                      pointerEvents: 'none'
                    }}
                  />
                  <div
                    data-sheet-drag-handle="true"
                    {...createAdminSheetDragHandlers(() => setFaunaToDelete(null))}
                    style={{ touchAction: 'none', paddingTop: '0.2rem', paddingBottom: '0.75rem', cursor: isAdminSheetDragging ? 'grabbing' : 'grab', userSelect: 'none' }}
                  >
                    <div className="sheet-handle" style={{ marginTop: 0, marginBottom: '0.9rem' }}></div>
                    <div style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '50%',
                      backgroundColor: 'rgba(239, 68, 68, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: '0 auto 0.85rem auto',
                      border: '1px solid rgba(239, 68, 68, 0.2)'
                    }}>
                      <AlertTriangle size={24} style={{ color: 'var(--status-danger-text, #b91c1c)' }} />
                    </div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.5rem', color: 'var(--text-primary)', textAlign: 'center' }}>
                      Hapus Item Katalog?
                    </h3>
                  </div>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '1.5rem', lineHeight: '1.45', textAlign: 'center' }}>
                    Apakah Anda yakin ingin menghapus item <strong>"{faunaToDelete.name}"</strong>? Tindakan ini tidak dapat dibatalkan.
                  </p>

                  <div data-sheet-footer="true" style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      data-back="true"
                      aria-label="Kembali"
                      className="btn-secondary"
                      onClick={() => setFaunaToDelete(null)}
                      style={{ flex: 1, minHeight: '44px', fontSize: '0.85rem', padding: '0.65rem', borderRadius: '0.55rem', cursor: 'pointer' }}
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ flex: 1, minHeight: '44px', backgroundColor: '#b91c1c', borderColor: '#b91c1c', color: '#ffffff', fontSize: '0.85rem', padding: '0.65rem', borderRadius: '0.55rem', fontWeight: 'bold', cursor: 'pointer' }}
                      onClick={async () => {
                        const deleted = await handleFaunaDelete(faunaToDelete.id)
                        if (deleted) {
                          handleCloseDetailSheet();
                          if (typeof window !== 'undefined' && window.location.search.includes('item=')) {
                            const url = new URL(window.location.href);
                            url.searchParams.delete('item');
                            window.history.replaceState({}, '', url.pathname + url.search);
                          }
                        }
                        setFaunaToDelete(null)
                      }}
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            )}

            {showPurchaseOptions && selectedFauna && (() => {
              const normalizedLinks = (selectedFauna.detailed_info?.purchase_links || [
                ...(selectedFauna.detailed_info?.shopee_url ? [{ platform: 'Shopee', url: selectedFauna.detailed_info.shopee_url }] : []),
                ...(selectedFauna.detailed_info?.tokopedia_url ? [{ platform: 'Tokopedia', url: selectedFauna.detailed_info.tokopedia_url }] : []),
                ...(selectedFauna.detailed_info?.lazada_url ? [{ platform: 'Lazada', url: selectedFauna.detailed_info.lazada_url }] : []),
                ...(selectedFauna.detailed_info?.bukalapak_url ? [{ platform: 'Bukalapak', url: selectedFauna.detailed_info.bukalapak_url }] : []),
                ...(selectedFauna.detailed_info?.custom_shop_url ? [{ platform: selectedFauna.detailed_info.custom_shop_name || 'Marketplace', url: selectedFauna.detailed_info.custom_shop_url }] : [])
              ]).filter((link: any) => link.platform && link.url);

              const isItemWARekberEnabled = selectedFauna.detailed_info?.enable_wa_rekber !== undefined
                ? Boolean(selectedFauna.detailed_info.enable_wa_rekber)
                : (selectedFauna.attributes?.enable_wa_rekber !== undefined ? Boolean(selectedFauna.attributes.enable_wa_rekber) : true);

              const isItemWADirectEnabled = selectedFauna.detailed_info?.enable_wa_direct !== undefined
                ? Boolean(selectedFauna.detailed_info.enable_wa_direct)
                : (selectedFauna.attributes?.enable_wa_direct !== undefined ? Boolean(selectedFauna.attributes.enable_wa_direct) : true);

              const isProperty = selectedFauna.product_type === 'property';
              const isAutomotive = selectedFauna.product_type === 'automotive';
              const effectiveItemRekber = selectedFauna.detailed_info?.enable_wa_rekber !== undefined
                ? Boolean(selectedFauna.detailed_info.enable_wa_rekber)
                : (selectedFauna.attributes?.enable_wa_rekber !== undefined ? Boolean(selectedFauna.attributes.enable_wa_rekber) : !isAutomotive);
              const itemWA = resolveProductWAContact(selectedFauna, storeWAContacts, settings.whatsapp_number);
              const hasPhone = Boolean(itemWA.cleanNumber);
              const showRekberOption = !isProperty && hasPhone && settings.enable_wa_rekber !== false && effectiveItemRekber && platformSettings.rekber_enabled !== '0';
              const showDirectOption = hasPhone && settings.enable_wa_direct !== false && isItemWADirectEnabled;
              const visibleLinks = isAutomotive ? [] : normalizedLinks;
              const hasAnyOptions = visibleLinks.length > 0 || showRekberOption || showDirectOption;
              const displayedSubView = activePurchaseSubView === 'root' ? lastPurchaseSubView : activePurchaseSubView;
              const isDrilledDown = activePurchaseSubView !== 'root';
              const actionConfig = getItemActionConfig(selectedFauna, platformSettings?.rekber_partner_name);
              const HeaderIcon = actionConfig.Icon;

              return (
                <div
                  className={`bottom-sheet-backdrop ${closingSheet === 'purchase_options' ? 'is-closing' : ''}`}
                  style={{ zIndex: 10000 }}
                  onClick={() => closeSheetWithAnimation('purchase_options')}
                >
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={actionConfig.modalTitle}
                    data-bottom-sheet="true"
                    data-purchase-modal="true"
                    data-rekber-modal={showRekberInSheet ? 'true' : undefined}
                    className={`bottom-sheet-content ${closingSheet === 'purchase_options' ? 'is-closing' : ''} ${isSheetDragging ? 'is-dragging' : ''}`}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      transform: `translateY(${sheetDragY}px)`,
                      transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
                      maxHeight: '90dvh',
                      display: 'flex',
                      flexDirection: 'column',
                      overflow: 'visible',
                      padding: '0.65rem 0 0 0',
                      borderTopLeftRadius: '1.5rem',
                      borderTopRightRadius: '1.5rem',
                      backgroundColor: 'var(--bg-card)',
                      borderTop: '1px solid var(--border-light)',
                      boxShadow: '0 -10px 36px rgba(0, 0, 0, 0.35)'
                    }}
                  >
                    {/* Smooth Drag Handle Area */}
                    <div
                      data-sheet-drag-handle="true"
                      className="bottom-sheet-handle-bar"
                      onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
                      onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
                      onTouchEnd={() => handleSheetDragEnd('purchase_options')}
                      onMouseDown={(e) => handleSheetDragStart(e.clientY)}
                      onMouseMove={(e) => handleSheetDragMove(e.clientY)}
                      onMouseUp={() => handleSheetDragEnd('purchase_options')}
                      style={{ cursor: isSheetDragging ? 'grabbing' : 'grab', padding: '0.45rem 0 0.65rem', touchAction: 'none', userSelect: 'none', flexShrink: 0 }}
                    >
                      <div className="bottom-sheet-handle" style={{ backgroundColor: 'var(--primary)', opacity: 0.75, transform: isSheetDragging ? 'scaleX(1.12)' : 'scaleX(1)', transition: 'transform 0.15s ease' }} />
                    </div>

                    {/* Horizontal In-Sheet Drill-Down Track (Single Sheet & Single Backdrop) */}
                    {(() => {
                      return (
                        <div
                          className="catavor-purchase-sheet-viewport"
                          style={{
                            overflow: 'hidden',
                            height: purchaseViewportHeight !== null ? `${purchaseViewportHeight}px` : 'auto',
                            transition: isSheetDragging ? 'none' : 'height 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
                            flexShrink: 0,
                          }}
                        >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            width: '200%',
                            transform: isDrilledDown ? 'translateX(-50%)' : 'translateX(0%)',
                            transition: 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
                            willChange: 'transform',
                          }}
                        >
                          {/* PANEL 1: Root Purchase Options */}
                          <div
                            ref={rootPurchasePanelRef}
                            data-purchase-panel="root"
                            inert={isDrilledDown}
                            aria-hidden={isDrilledDown}
                            style={{ width: '50%', flexShrink: 0, display: 'flex', flexDirection: 'column', maxHeight: '84dvh' }}
                          >
                            <div
                              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
                              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
                              onTouchEnd={() => handleSheetDragEnd('purchase_options')}
                              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
                              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
                              onMouseUp={() => handleSheetDragEnd('purchase_options')}
                              style={{ display: 'flex', alignItems: 'center', marginBottom: '0.7rem', padding: '0 1.25rem 0.65rem', borderBottom: '1px solid var(--border-light)', touchAction: 'none', userSelect: 'none', cursor: isSheetDragging ? 'grabbing' : 'grab', flexShrink: 0 }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                                <div className="catavor-public-modal-icon" style={{ width: '36px', height: '36px', borderRadius: '0.55rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary-strong, var(--primary))', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                  <HeaderIcon size={20} />
                                </div>
                                <div style={{ minWidth: 0 }}>
                                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.02em' }}>
                                    {actionConfig.modalTitle}
                                  </h3>
                                  <span style={{ fontSize: '0.7rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700 }}>
                                    {actionConfig.badgeText} â€¢ Transaksi Resmi
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div style={{ overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', padding: '0 1.25rem 0.5rem', display: 'flex', flexDirection: 'column', gap: '0.65rem', flex: '0 1 auto', minHeight: 0, maxHeight: '60dvh' }}>
                              <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', margin: '0 0 0.15rem 0', lineHeight: 1.4 }}>
                                {actionConfig.modalSubtitle}
                              </p>

                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                {!isAutomotive && normalizedLinks.length === 1 && (() => {
                                  const singleLink = normalizedLinks[0];
                                  const sec = checkUrlSecurity(singleLink.url);
                                  return (
                                    <a
                                      className="catavor-public-modal-card catavor-purchase-marketplace-item"
                                      href={sec.isSafe ? sec.sanitizedUrl : '#'}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => {
                                        if (!isPublicPreviewMode) {
                                          trackAnalytics('marketplace_click', selectedFauna.id, selectedFauna.product_type, { platform: singleLink.platform, product_name: selectedFauna.name });
                                        } else {
                                          showToast('Mode Pratinjau: Membuka uji tautan toko online (tidak dihitung ke analitik)', 'info');
                                        }
                                        handleSafeExternalRedirect(singleLink.url, e);
                                      }}
                                      style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', minHeight: '52px', padding: '0.72rem 0.95rem', borderRadius: '0.75rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card-hover)', color: 'var(--text-primary)', textDecoration: 'none', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}
                                    >
                                      <div className="catavor-public-modal-icon" style={{ width: '34px', height: '34px', borderRadius: '0.5rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary-strong, var(--primary))', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                        {selectedFauna.product_type === 'service' ? <Briefcase size={17} /> : <Store size={17} />}
                                      </div>
                                      <span style={{ flex: 1, minWidth: 0, textAlign: 'left', fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3, whiteSpace: 'normal', overflowWrap: 'break-word' }}>
                                        {getMarketplaceCardLabel(singleLink.platform, selectedFauna.product_type)}
                                      </span>
                                      <ExternalLink size={16} style={{ color: 'var(--primary-strong, var(--primary))', opacity: 0.9, flexShrink: 0 }} />
                                    </a>
                                  );
                                })()}

                                {!isAutomotive && normalizedLinks.length >= 2 && (
                                  <button
                                    type="button"
                                    className="catavor-public-modal-card"
                                    onClick={() => {
                                      setShowRekberInSheet(false);
                                      setLastPurchaseSubView('marketplaces');
                                      setShowMarketplacesSubMenu(true);
                                    }}
                                    style={{ width: '100%', minHeight: '52px', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: '0.85rem', padding: '0.8rem 1rem', borderRadius: '0.75rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card-hover)', color: 'var(--text-primary)', cursor: 'pointer', transition: 'var(--transition-smooth)', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}
                                  >
                                    <div className="catavor-public-modal-icon" style={{ width: '36px', height: '36px', borderRadius: '0.5rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary-strong, var(--primary))', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                      {selectedFauna.product_type === 'service' ? <Briefcase size={18} /> : <Store size={18} />}
                                    </div>
                                    <div style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                                      <span style={{ fontSize: '0.88rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                                        {actionConfig.marketplaceTitle}
                                      </span>
                                      <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.1rem' }}>
                                        {actionConfig.marketplaceSubtitle(normalizedLinks.length, formatMarketplacePlatformPreview(normalizedLinks))}
                                      </span>
                                    </div>
                                    <ChevronRight size={16} style={{ color: 'var(--primary-strong, var(--primary))', opacity: 0.9, flexShrink: 0 }} />
                                  </button>
                                )}

                                {showRekberOption && (
                                  <div
                                    className="catavor-public-modal-card"
                                    style={{
                                      display: 'flex',
                                      alignItems: 'stretch',
                                      padding: 0,
                                      borderRadius: '0.75rem',
                                      border: '1px solid var(--border-light)',
                                      backgroundColor: 'var(--bg-card-hover)',
                                      boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                                      overflow: 'hidden',
                                    }}
                                  >
                                    <a
                                      href={buildWALink(itemWA.cleanNumber, generateRekberMessage(selectedFauna, settings, platformSettings))}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={() => {
                                        if (isPublicPreviewMode) {
                                          showToast('Mode Pratinjau: Membuka uji tautan WhatsApp (klik tidak dihitung ke analitik)', 'info');
                                        } else {
                                          trackAnalytics('rekber_click', selectedFauna.id, selectedFauna.product_type, { product_name: selectedFauna.name });
                                        }
                                      }}
                                      style={{
                                        flex: 1,
                                        minWidth: 0,
                                        minHeight: '56px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.8rem',
                                        padding: '0.82rem 0.65rem 0.82rem 0.95rem',
                                        color: 'var(--text-primary)',
                                        textDecoration: 'none',
                                      }}
                                    >
                                      <div className="catavor-public-modal-icon" style={{ width: '36px', height: '36px', borderRadius: '0.5rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary-strong, var(--primary))', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                        <ShieldCheck size={18} />
                                      </div>
                                      <div style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                                        <span style={{ fontSize: '0.88rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                                          {actionConfig.rekberTitle}
                                        </span>
                                        <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.1rem' }}>
                                          {actionConfig.rekberSubtitle}
                                        </span>
                                      </div>
                                      <ArrowUpRight size={16} style={{ color: 'var(--primary-strong, var(--primary))', opacity: 0.9, flexShrink: 0 }} />
                                    </a>
                                    <button
                                      type="button"
                                      data-rekber-info-trigger="true"
                                      onClick={() => {
                                        setShowMarketplacesSubMenu(false);
                                        setLastPurchaseSubView('rekber');
                                        setShowRekberInSheet(true);
                                      }}
                                      style={{
                                        minWidth: '54px',
                                        minHeight: '56px',
                                        padding: '0.45rem 0.65rem',
                                        backgroundColor: 'color-mix(in oklab, var(--primary) 7%, var(--bg-card))',
                                        border: 'none',
                                        borderLeft: '1px solid var(--border-light)',
                                        color: 'var(--primary-strong, var(--primary))',
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '0.18rem',
                                        flexShrink: 0,
                                        transition: 'background-color 0.16s ease',
                                      }}
                                      title="Pelajari apa itu Rekber Syariah"
                                      aria-label="Pelajari apa itu Rekber Syariah"
                                    >
                                      <HelpCircle size={17} strokeWidth={1.85} />
                                      <span style={{ fontSize: '0.64rem', fontWeight: 700, lineHeight: 1, letterSpacing: '0.01em' }}>
                                        Info
                                      </span>
                                    </button>
                                  </div>
                                )}

                                {showDirectOption && (
                                  <a
                                    className="catavor-public-modal-card"
                                    href={buildWALink(itemWA.cleanNumber,
                                      selectedFauna.product_type === 'property'
                                        ? `Halo *${settings.store_title || 'Catavor'}*, saya tertarik dengan listing properti berikut:\n*${selectedFauna.name}* (${selectedFauna.attributes?.transaction_type || 'Dijual'} - Harga: ${formatRupiah(selectedFauna.price)})\n\nMohon info detail mengenai legalitas/dokumen serta ketersediaan jadwal untuk survey lokasi langsung. Terima kasih.`
                                        : selectedFauna.product_type === 'service'
                                          ? `Halo *${settings.store_title || 'Catavor'}*, saya tertarik untuk berkonsultasi & memesan layanan jasa berikut:\n*${selectedFauna.name}* (Tarif: ${formatRupiah(selectedFauna.price)})\n\nBerikut ringkasan kebutuhan / kendala saya: [...]\nMohon info mengenai estimasi waktu dan ketersediaan jadwal pengerjaan. Terima kasih.`
                                          : selectedFauna.product_type === 'food'
                                            ? `Halo *${settings.store_title || 'Catavor'}*, saya ingin memesan menu kuliner berikut:\n*${selectedFauna.name}* (Harga: ${formatRupiah(selectedFauna.price)} / ${getCatalogItemUnit(selectedFauna)})\n\nJumlah Pesanan: [1] ${getCatalogItemUnit(selectedFauna)}\nCatatan / Level Pedas / Varian: [...]\nAlamat Pengiriman (jika pesan antar): [...]\nMohon info ketersediaan menu dan total estimasi pengiriman. Terima kasih.`
                                            : selectedFauna.product_type === 'digital'
                                              ? `Halo *${settings.store_title || 'Catavor'}*, saya ingin membeli produk digital berlisensi resmi berikut:\n*${selectedFauna.name}* (Harga: ${formatRupiah(selectedFauna.price)})\n\nMohon instruksi pembayaran dan link pengiriman file digital resminya. Terima kasih.`
                                              : selectedFauna.product_type === 'fauna'
                                                ? `Halo *${settings.store_title || 'Catavor'}*, saya tertarik membeli / mengadopsi hewan berikut:\n*${selectedFauna.name}* (Harga: ${formatRupiah(selectedFauna.price)})\n\nMohon info ketersediaan, kondisi kesehatan, dan opsi pengiriman bergaransi hidup. Terima kasih.`
                                                : `Halo ${settings.store_title || 'Catavor'}, saya tertarik untuk membeli *${selectedFauna.name}* (Harga: ${formatRupiah(selectedFauna.price)}) secara langsung.`
                                    )}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => {
                                      if (isPublicPreviewMode) {
                                        showToast('Mode Pratinjau: Membuka uji tautan WhatsApp (klik tidak dihitung ke analitik)', 'info');
                                      } else {
                                        trackAnalytics('direct_wa_click', selectedFauna.id, selectedFauna.product_type, { product_name: selectedFauna.name });
                                      }
                                    }}
                                    style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minHeight: '56px', padding: '0.85rem 1rem', borderRadius: '0.75rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card-hover)', color: 'var(--text-primary)', textDecoration: 'none', transition: 'var(--transition-smooth)', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}
                                  >
                                    <div className="catavor-public-modal-icon" style={{ width: '36px', height: '36px', borderRadius: '0.5rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary-strong, var(--primary))', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                      <MessageCircle size={18} />
                                    </div>
                                    <div style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                                      <span style={{ fontSize: '0.88rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                                        {actionConfig.directActionTitle}
                                      </span>
                                      <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.1rem' }}>
                                        {actionConfig.directActionSubtitle}
                                      </span>
                                    </div>
                                    <ChevronRight size={16} style={{ color: 'var(--primary-strong, var(--primary))', opacity: 0.85, flexShrink: 0 }} />
                                  </a>
                                )}

                                {!hasAnyOptions && (
                                  <div className="catavor-public-modal-card" style={{ padding: '1.25rem 1rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-card-hover)', border: '1px solid var(--border-light)', textAlign: 'center' }}>
                                    <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0 }}>
                                      Metode pembelian online belum diaktifkan untuk item katalog ini.
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div data-sheet-footer="true" style={{ marginTop: '0.5rem', padding: '0.75rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))', borderTop: '1px solid var(--border-light)', flexShrink: 0 }}>
                              <button
                                type="button"
                                className="btn-secondary catavor-public-modal-control"
                                onClick={() => closeSheetWithAnimation('purchase_options')}
                                style={{ width: '100%', minHeight: '44px', padding: '0.75rem', borderRadius: '0.65rem', fontSize: '0.88rem', fontWeight: 700, cursor: 'pointer', transition: 'var(--transition-smooth)' }}
                              >
                                Tutup
                              </button>
                            </div>
                          </div>

                          {/* PANEL 2: In-Sheet Drill-Down (Marketplaces OR Rekber Explainer) */}
                          <div
                            ref={subPurchasePanelRef}
                            data-purchase-panel={displayedSubView}
                            inert={!isDrilledDown}
                            aria-hidden={!isDrilledDown}
                            style={{ width: '50%', flexShrink: 0, display: 'flex', flexDirection: 'column', maxHeight: '84dvh' }}
                          >
                            <div
                              data-purchase-subview-header="true"
                              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
                              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
                              onTouchEnd={() => handleSheetDragEnd('purchase_options')}
                              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
                              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
                              onMouseUp={() => handleSheetDragEnd('purchase_options')}
                              style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.7rem', padding: '0 1.25rem 0.65rem', borderBottom: '1px solid var(--border-light)', touchAction: 'none', userSelect: 'none', cursor: isSheetDragging ? 'grabbing' : 'grab', flexShrink: 0 }}
                            >
                              <div className="catavor-public-modal-icon" style={{ width: '36px', height: '36px', borderRadius: '0.55rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary-strong, var(--primary))', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                {displayedSubView === 'rekber'
                                  ? <ShieldCheck size={20} />
                                  : (selectedFauna.product_type === 'service' ? <Briefcase size={19} /> : <Store size={19} />)}
                              </div>
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <h3 style={{ fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.02em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {displayedSubView === 'rekber'
                                    ? (platformSettings?.rekber_partner_name || 'Rekber Syariah')
                                    : actionConfig.marketplaceSubmenuTitle}
                                </h3>
                                <span style={{ fontSize: '0.68rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {displayedSubView === 'rekber'
                                    ? `Amanah â€¢ Transparan â€¢ ${safeGetCleanDomain(platformSettings?.rekber_website_url)}`
                                    : actionConfig.marketplaceSubmenuSubtitle(normalizedLinks.length)}
                                </span>
                              </div>
                            </div>

                            {displayedSubView === 'rekber' ? (
                              <>
                                <div style={{ overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', padding: '0 1.25rem 0.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', color: 'var(--text-secondary)', fontSize: '0.79rem', lineHeight: 1.5, flex: '0 1 auto', minHeight: 0, maxHeight: '56dvh' }}>
                                  <div className="catavor-public-modal-card" style={{ padding: '0.75rem 0.85rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-card-hover)', border: '1px solid var(--border-light)' }}>
                                    <p style={{ margin: 0, color: 'var(--text-primary)' }}>
                                      <strong>Rekening Bersama (Rekber) Syariah</strong> adalah penengah amanah (<em>Escrow</em>) yang menjaga uang pembayaran pembeli secara aman sampai barang/jasa diterima dan diverifikasi sesuai pesanan.
                                    </p>
                                  </div>

                                  <div>
                                    <h4 style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.03em', margin: '0 0 0.45rem 0' }}>
                                      Mengapa Menggunakan Rekber Syariah?
                                    </h4>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                                      <div className="catavor-public-modal-card" style={{ padding: '0.65rem', borderRadius: '0.55rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, fontSize: '0.74rem', marginBottom: '0.2rem' }}>
                                          <CheckCircle2 size={13} /> 100% Anti-Penipuan
                                        </div>
                                        <p style={{ margin: 0, fontSize: '0.68rem', lineHeight: 1.35, color: 'var(--text-secondary)' }}>
                                          Uang tidak diteruskan jika barang belum diterima &amp; diverifikasi pembeli.
                                        </p>
                                      </div>

                                      <div className="catavor-public-modal-card" style={{ padding: '0.65rem', borderRadius: '0.55rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, fontSize: '0.74rem', marginBottom: '0.2rem' }}>
                                          <Shield size={13} /> Aman untuk Penjual
                                        </div>
                                        <p style={{ margin: 0, fontSize: '0.68rem', lineHeight: 1.35, color: 'var(--text-secondary)' }}>
                                          Penjual memiliki kepastian dana sebelum mengirimkan pesanan.
                                        </p>
                                      </div>

                                      <div className="catavor-public-modal-card" style={{ padding: '0.65rem', borderRadius: '0.55rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, fontSize: '0.74rem', marginBottom: '0.2rem' }}>
                                          <Scale size={13} /> Prinsip Syariah
                                        </div>
                                        <p style={{ margin: 0, fontSize: '0.68rem', lineHeight: 1.35, color: 'var(--text-secondary)' }}>
                                          Bebas riba &amp; gharar, berlandaskan akad muamalah yang adil.
                                        </p>
                                      </div>

                                      <div className="catavor-public-modal-card" style={{ padding: '0.65rem', borderRadius: '0.55rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, fontSize: '0.74rem', marginBottom: '0.2rem' }}>
                                          <MessageCircle size={13} /> Grup WA Resmi
                                        </div>
                                        <p style={{ margin: 0, fontSize: '0.68rem', lineHeight: 1.35, color: 'var(--text-secondary)' }}>
                                          Transaksi dikawal langsung oleh admin via grup WhatsApp khusus.
                                        </p>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="catavor-public-modal-card" style={{ padding: '0.75rem 0.85rem', borderRadius: '0.65rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                                    <h4 style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.4rem 0' }}>
                                      Alur Transaksi:
                                    </h4>
                                    <ol style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.72rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', color: 'var(--text-secondary)' }}>
                                      <li><strong style={{ color: 'var(--text-primary)' }}>Hubungi Penjual:</strong> Pembeli mengontak WhatsApp penjual dengan pesan resmi permohonan transaksi via Rekber Syariah ({safeGetCleanDomain(platformSettings?.rekber_website_url)}).</li>
                                      <li><strong style={{ color: 'var(--text-primary)' }}>Pendaftaran Transaksi:</strong> Penjual / Pembeli mendaftarkan detail transaksi ke website {safeGetCleanDomain(platformSettings?.rekber_website_url)} atau langsung menghubungi admin resmi Rekber Syariah.</li>
                                      <li><strong style={{ color: 'var(--text-primary)' }}>Pembuatan Grup WA Resmi:</strong> Admin Rekber Syariah membuat grup WhatsApp khusus yang beranggotakan Admin Rekber, Pembeli, dan Penjual untuk memandu transaksi.</li>
                                      <li><strong style={{ color: 'var(--text-primary)' }}>Penyetoran Dana &amp; Pengiriman:</strong> Pembeli menyetorkan dana aman ke Rekening Bersama Syariah, lalu penjual mengirimkan barang / memulai jasa.</li>
                                      <li><strong style={{ color: 'var(--text-primary)' }}>Verifikasi &amp; Pencairan Dana:</strong> Barang diterima dan diperiksa pembeli. Setelah sesuai kesepakatan, dana di Rekber Syariah langsung dicairkan ke rekening penjual.</li>
                                    </ol>
                                  </div>
                                </div>

                                <div data-sheet-footer="true" style={{ marginTop: '0.5rem', padding: '0.75rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))', borderTop: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.5rem', flexShrink: 0 }}>
                                  <a
                                    className="catavor-public-modal-control"
                                    href={safeResolveRekberHref(platformSettings?.rekber_website_url)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => handleSafeExternalRedirect(safeResolveRekberHref(platformSettings?.rekber_website_url), e)}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      gap: '0.35rem',
                                      fontSize: '0.78rem',
                                      color: 'var(--primary-strong, var(--primary))',
                                      fontWeight: 700,
                                      textDecoration: 'none',
                                      minHeight: '44px',
                                      padding: '0.45rem 0.75rem',
                                      borderRadius: '0.55rem',
                                      backgroundColor: 'var(--primary-glow)',
                                    }}
                                  >
                                    <span>Kunjungi {safeGetCleanDomain(platformSettings?.rekber_website_url)}</span>
                                    <ExternalLink size={14} />
                                  </a>
                                  <button
                                    type="button"
                                    className="btn-primary catavor-public-modal-control"
                                    onClick={() => setShowRekberInSheet(false)}
                                    style={{ width: '100%', minHeight: '46px', padding: '0.75rem', borderRadius: '0.65rem', fontSize: '0.88rem', fontWeight: 700, cursor: 'pointer' }}
                                  >
                                    Mengerti, Kembali ke Opsi Beli
                                  </button>
                                </div>
                              </>
                            ) : selectedFauna.product_type === 'automotive' ? (() => {
                    const autoRekberRaw = selectedFauna.detailed_info?.enable_wa_rekber !== undefined
                      ? Boolean(selectedFauna.detailed_info.enable_wa_rekber)
                      : (selectedFauna.attributes?.enable_wa_rekber !== undefined ? Boolean(selectedFauna.attributes.enable_wa_rekber) : false);
                    const autoDirectRaw = selectedFauna.detailed_info?.enable_wa_direct !== undefined
                      ? Boolean(selectedFauna.detailed_info.enable_wa_direct)
                      : (selectedFauna.attributes?.enable_wa_direct !== undefined ? Boolean(selectedFauna.attributes.enable_wa_direct) : true);
                    const itemWA = resolveProductWAContact(selectedFauna, storeWAContacts, settings.whatsapp_number);
                    const hasPhone = Boolean(itemWA.cleanNumber);
                    const showDirect = hasPhone && settings.enable_wa_direct !== false && autoDirectRaw;
                    const showRekber = hasPhone && settings.enable_wa_rekber !== false && autoRekberRaw && platformSettings.rekber_enabled !== '0';
                    const openDirectAutoWA = () => {
                      if (!itemWA.cleanNumber) {
                        showToast('Nomor WhatsApp penjual belum dikonfigurasi.', 'error');
                        return;
                      }
                      if (isPublicPreviewMode) {
                        showToast('Mode Pratinjau: Membuka uji tautan WhatsApp (klik tidak dihitung ke analitik)', 'info');
                      } else {
                        trackAnalytics('direct_wa_click', selectedFauna.id, selectedFauna.product_type, { product_name: selectedFauna.name });
                      }
                      const a = selectedFauna.attributes || {};
                      const infoParts = [
                        a.year ? `Tahun ${a.year}` : '',
                        a.transmission ? String(a.transmission) : '',
                        a.mileage_km !== undefined && a.mileage_km !== null && String(a.mileage_km).trim() !== ''
                          ? `${Number(String(a.mileage_km).replace(/\D/g, '')).toLocaleString('id-ID')} km`
                          : '',
                        a.vehicle_location ? String(a.vehicle_location) : '',
                      ].filter(Boolean);
                      const specLine = infoParts.length > 0 ? `\nInfo unit: ${infoParts.join(' \u2022 ')}` : '';
                      const msg = `Halo *${settings.store_title || 'Catavor'}*, saya tertarik dengan unit otomotif berikut:\n*${selectedFauna.name}* (Harga: ${formatRupiah(selectedFauna.price)})${specLine}\n\nMohon info ketersediaan, detail kondisi, dan jadwal cek unit langsung. Terima kasih.`;
                      window.open(buildWALink(itemWA.cleanNumber, msg), '_blank', 'noopener,noreferrer');
                    };
                    const openRekberAuto = () => {
                      setShowMarketplacesSubMenu(false);
                      setShowPurchaseOptions(true);
                    };

                    if (showDirect && showRekber) {
                      return (
                        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.45rem' }}>
                          <button
                            type="button"
                            onClick={openRekberAuto}
                            className="btn-secondary"
                            style={{
                              height: '44px',
                              padding: '0 0.6rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.35rem',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              borderRadius: '0.6rem',
                              border: '1px solid var(--border-light)',
                              backgroundColor: 'var(--bg-card)',
                              color: 'var(--text-primary)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              cursor: 'pointer'
                            }}
                          >
                            <ShieldCheck size={15} style={{ flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>Via Rekber</span>
                          </button>
                          <button
                            type="button"
                            onClick={openDirectAutoWA}
                            className="btn-primary catavor-detail-cta-primary"
                            style={{
                              height: '44px',
                              padding: '0 0.6rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.35rem',
                              backgroundColor: 'var(--primary)',
                              borderColor: 'var(--primary)',
                              color: 'var(--on-primary, #ffffff)',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              borderRadius: '0.6rem',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              cursor: 'pointer',
                              boxShadow: '0 4px 14px var(--primary-glow)'
                            }}
                          >
                            <MessageCircle size={15} style={{ flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>WA Penjual</span>
                          </button>
                        </div>
                      );
                    }
                    if (showRekber) {
                      return (
                        <button
                          type="button"
                          onClick={openRekberAuto}
                          className="btn-primary catavor-detail-cta-primary"
                          style={{
                            flex: 1,
                            height: '44px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: 'var(--primary)',
                            borderColor: 'var(--primary)',
                            color: 'var(--on-primary, #ffffff)',
                            fontSize: '0.88rem',
                            fontWeight: 700,
                            borderRadius: '0.6rem',
                            gap: '0.45rem',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            boxShadow: '0 4px 14px var(--primary-glow)'
                          }}
                        >
                          <ShieldCheck size={16} style={{ flexShrink: 0 }} />
                          <span>Order via Rekber</span>
                        </button>
                      );
                    }
                    return (
                      <button
                        type="button"
                        onClick={openDirectAutoWA}
                        className="btn-primary catavor-detail-cta-primary"
                        style={{
                          flex: 1,
                          height: '44px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: 'var(--primary)',
                          borderColor: 'var(--primary)',
                          color: 'var(--on-primary, #ffffff)',
                          fontSize: '0.88rem',
                          fontWeight: 700,
                          borderRadius: '0.6rem',
                          gap: '0.45rem',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          boxShadow: '0 4px 14px var(--primary-glow)'
                        }}
                      >
                        <MessageCircle size={16} style={{ flexShrink: 0 }} />
                        <span>WA Langsung Penjual</span>
                      </button>
                    );
                  })() : (
                              <>
                                <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', margin: '0 0 0.55rem 0', padding: '0 1.25rem', lineHeight: 1.4, flexShrink: 0 }}>
                                  {actionConfig.marketplaceSubmenuIntro}
                                </p>

                                <div
                                  className="catavor-purchase-marketplace-list"
                                  style={{
                                    maxHeight: 'min(48dvh, 360px)',
                                    padding: '0.15rem 1.25rem 0.5rem',
                                    flex: '0 1 auto',
                                  }}
                                >
                                  {normalizedLinks.map((link: any, index: any) => {
                                    const sec = checkUrlSecurity(link.url);
                                    return (
                                      <a
                                        key={index}
                                        className="catavor-public-modal-card catavor-purchase-marketplace-item"
                                        href={sec.isSafe ? sec.sanitizedUrl : '#'}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => {
                                          if (!isPublicPreviewMode) {
                                            trackAnalytics('marketplace_click', selectedFauna.id, selectedFauna.product_type, { platform: link.platform, product_name: selectedFauna.name });
                                          } else {
                                            showToast('Mode Pratinjau: Membuka uji tautan toko online (tidak dihitung ke analitik)', 'info');
                                          }
                                          handleSafeExternalRedirect(link.url, e);
                                        }}
                                        style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: '0.8rem',
                                          minHeight: '50px',
                                          padding: '0.72rem 0.95rem',
                                          borderRadius: '0.75rem',
                                          border: '1px solid var(--border-light)',
                                          backgroundColor: 'var(--bg-card-hover)',
                                          color: 'var(--text-primary)',
                                          textDecoration: 'none',
                                          boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
                                          flexShrink: 0
                                        }}
                                      >
                                        <div className="catavor-public-modal-icon" style={{ width: '34px', height: '34px', borderRadius: '0.5rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary-strong, var(--primary))', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                          {selectedFauna.product_type === 'service' ? <Briefcase size={17} /> : <Store size={17} />}
                                        </div>
                                        <span style={{ flex: 1, minWidth: 0, textAlign: 'left', fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3, whiteSpace: 'normal', overflowWrap: 'break-word' }}>
                                          {getMarketplaceCardLabel(link.platform, selectedFauna.product_type)}
                                        </span>
                                        <ExternalLink size={16} style={{ color: 'var(--primary-strong, var(--primary))', opacity: 0.9, flexShrink: 0 }} />
                                      </a>
                                    );
                                  })}
                                </div>

                                <div data-sheet-footer="true" style={{ marginTop: '0.5rem', padding: '0.75rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))', borderTop: '1px solid var(--border-light)', flexShrink: 0 }}>
                                  <button
                                    type="button"
                                    className="btn-secondary catavor-public-modal-control"
                                    onClick={() => setShowMarketplacesSubMenu(false)}
                                    style={{ width: '100%', minHeight: '44px', padding: '0.75rem', borderRadius: '0.65rem', fontSize: '0.88rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', transition: 'var(--transition-smooth)' }}
                                  >
                                    <ArrowLeft size={16} /> Pilihan Lain
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          <div style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: 'var(--bg-card)',
          }}>
            {renderMobilePreviewBar({ isDetail: true })}
            <div style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '1rem'
            }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                border: '3px solid var(--border-light)',
                borderTopColor: 'var(--primary)',
                animation: 'spin 0.8s linear infinite'
              }} />
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Memuat detail produk...
              </span>
            </div>
          </div>
        )
      )
  );
};

export default MobileProductDetailView;
