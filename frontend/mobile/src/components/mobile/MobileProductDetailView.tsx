import { smartBack } from '../../utils/navigation';
import { buildPublicStorePath } from '../../../../shared/custom-domain/hostContext';
import { ChevronLeft, MoreVertical, ShieldAlert, Archive, ChevronRight, Image, ZoomIn, Tag, Edit3, Trash2, AlertTriangle, Briefcase, Store, ExternalLink, ShieldCheck, HelpCircle, MessageCircle, ArrowLeft } from 'lucide-react';
import { getItemModerationMeta } from '../../../../shared/moderation/itemModerationBadge';
import { DEFAULT_PRODUCT_PLACEHOLDER, getCatalogItemUnit, isNonEmptyValue, resolveProductWAContact, buildWALink, getItemActionConfig } from '../../utils/mobileAppConstants';
import React from 'react';
import { ProductDescriptionView, ProductImportantInfoSection } from './MobileStoreSettingsBuilders';
import { AdSenseUnit } from '../AdSenseUnit';
import { VideoPlayerEmbed } from '../VideoEmbed';
import { checkUrlSecurity } from '../../utils/urlSecurity';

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
    isSheetDragging,
    isStoreOwner,
    isStoreSuspended,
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
    setShowRekberExplainerModal,
    settings,
    sheetDragY,
    showMarketplacesSubMenu,
    showPurchaseOptions,
    showToast,
    storeSlug,
    storeWAContacts,
    trackAnalytics,
  } = ctx;
  return (
    (
        selectedFauna ? (
          /* ==========================================================
             FULL-PAGE MOBILE DETAIL VIEW (CUSTOM ONLINE SHOP AESTHETICS)
             ========================================================== */
          <div className="animate-fade-in" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-card)' }}>
          {/* Persistent Mode Pratinjau Banner for Mobile Detail View */}
          {renderMobilePreviewBar({ isDetail: true })}
          {/* Auto-Hide Header on Scroll Down & Reveal on Scroll Up */}
          <header
            ref={detailHeaderRef}
            className={`mobile-sticky-top-stack ${(isStoreOwner && activeTab !== 'admin' && !window.location.pathname.toLowerCase().includes('/admin')) ? 'has-preview-bar' : ''} ${isDetailHeaderHidden ? 'scroll-hidden' : 'scroll-visible'}`}
            style={{
              backgroundColor: 'var(--header-bg)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              borderBottom: '1px solid var(--border-light)',
              padding: '0.7rem 1rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.25)',
              boxSizing: 'border-box'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flex: 1 }}>
              <button
                type="button"
                onClick={() => smartBack(() => {
                  handleCloseDetailSheet();
                  const slug = storeSlug || getStoreSlug() || '';
                  if (slug) {
                    window.history.replaceState({}, '', buildPublicStorePath(slug));
                  }
                })}
                className="btn-back-circle"
                aria-label="Kembali"
                title="Kembali"
                style={{ minWidth: '44px', minHeight: '44px', flexShrink: 0 }}
              >
                <ChevronLeft size={20} />
              </button>
              <span style={{ fontWeight: 800, fontSize: '0.98rem', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                Detail Item
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => setActionMenuData({ type: 'item', item: selectedFauna })}
                aria-label="Opsi Item"
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--primary)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: '44px',
                  minHeight: '44px',
                  borderRadius: '9999px'
                }}
                title="Opsi Item"
              >
                <MoreVertical size={20} />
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
                {isStoreOwner && (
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
                      style={{ 
                        width: '100%', 
                        height: '100%', 
                        objectFit: 'cover', 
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
                        style={{
                          position: 'absolute',
                          left: '0.65rem',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          width: '34px',
                          height: '34px',
                          borderRadius: '50%',
                          background: 'rgba(15, 23, 42, 0.72)',
                          backdropFilter: 'blur(8px)',
                          border: '1px solid rgba(255, 255, 255, 0.2)',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.35)',
                          zIndex: 5
                        }}
                      >
                        <ChevronLeft size={18} />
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
                        style={{
                          position: 'absolute',
                          right: '0.65rem',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          width: '34px',
                          height: '34px',
                          borderRadius: '50%',
                          background: 'rgba(15, 23, 42, 0.72)',
                          backdropFilter: 'blur(8px)',
                          border: '1px solid rgba(255, 255, 255, 0.2)',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.35)',
                          zIndex: 5
                        }}
                      >
                        <ChevronRight size={18} />
                      </button>
                    )}

                    {/* Floating Pill Counter */}
                    {totalGalleryImages >= 1 && (
                      <div
                        style={{
                          position: 'absolute',
                          top: '0.75rem',
                          right: '0.75rem',
                          background: 'rgba(15, 23, 42, 0.75)',
                          backdropFilter: 'blur(8px)',
                          color: '#ffffff',
                          padding: '0.25rem 0.65rem',
                          borderRadius: '9999px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          letterSpacing: '0.02em',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          border: '1px solid rgba(255, 255, 255, 0.18)',
                          boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                          pointerEvents: 'none',
                          zIndex: 5
                        }}
                      >
                        <Image size={12} style={{ opacity: 0.9 }} />
                        <span>{currentImgIdx + 1} / {totalGalleryImages}</span>
                      </div>
                    )}

                    {/* Floating Zoom Hint (Bottom-Left) */}
                    <div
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
                              src={imgUrl} 
                              alt={`Foto ${idx + 1}`} 
                              style={{
                                width: '48px',
                                height: '48px',
                                objectFit: 'cover',
                                borderRadius: '0.5rem',
                                display: 'block',
                                border: isActive ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                                boxShadow: isActive ? '0 0 0 2px var(--primary-glow, rgba(99, 102, 241, 0.3))' : 'none',
                                opacity: isActive ? 1 : 0.65,
                                transform: isActive ? 'scale(1.04)' : 'scale(1)',
                                transition: 'all 0.2s ease'
                              }} 
                              onError={(e) => { e.currentTarget.src = DEFAULT_PRODUCT_PLACEHOLDER; }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Text Info (Price, Title, Category) */}
            <div style={{ padding: '1rem', borderBottom: '1px solid var(--border-light)' }}>
              <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#ef4444', marginBottom: '0.35rem' }}>
                {formatRupiah(selectedFauna.price)}
              </div>
              {((((selectedFauna.min_order && selectedFauna.min_order > 1) || (selectedFauna.attributes?.min_order && selectedFauna.attributes.min_order > 1)) || ((selectedFauna.max_order && selectedFauna.max_order > 0) || (selectedFauna.attributes?.max_order && selectedFauna.attributes.max_order > 0))) || (selectedFauna.product_type === 'food' && selectedFauna.attributes?.halal_status) || (selectedFauna.product_type === 'property' && selectedFauna.attributes?.transaction_type)) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                  {selectedFauna.product_type === 'property' && selectedFauna.attributes?.transaction_type && (
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '0.2rem 0.5rem', borderRadius: '4px', background: 'rgba(2, 132, 199, 0.15)', color: '#38bdf8', border: '1px solid rgba(2, 132, 199, 0.3)' }}>
                      {selectedFauna.attributes.transaction_type}
                    </span>
                  )}
                  {selectedFauna.product_type === 'food' && selectedFauna.attributes?.halal_status && (
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '0.22rem 0.6rem',
                      borderRadius: '6px',
                      background: 'var(--primary-glow)',
                      color: 'var(--text-primary)',
                      border: '1px solid var(--primary)',
                      letterSpacing: '0.01em',
                      display: 'inline-flex',
                      alignItems: 'center'
                    }}>
                      {selectedFauna.attributes.halal_status}
                    </span>
                  )}
                  {selectedFauna.product_type !== 'service' && selectedFauna.product_type !== 'property' && ((selectedFauna.min_order && selectedFauna.min_order > 1) || (selectedFauna.attributes?.min_order && selectedFauna.attributes.min_order > 1)) && (
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '0.2rem 0.5rem', borderRadius: '4px', background: 'rgba(37, 99, 235, 0.15)', color: '#60a5fa', border: '1px solid rgba(37, 99, 235, 0.3)' }}>
                      {selectedFauna.product_type === 'food' ? 'Min. Pesanan' : 'Min. Beli'}: {selectedFauna.min_order || selectedFauna.attributes?.min_order} {getCatalogItemUnit(selectedFauna)}
                    </span>
                  )}
                  {selectedFauna.product_type !== 'property' && ((selectedFauna.max_order && selectedFauna.max_order > 0) || (selectedFauna.attributes?.max_order && selectedFauna.attributes.max_order > 0)) && (
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '0.2rem 0.5rem', borderRadius: '4px', background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                      {selectedFauna.product_type === 'food' ? 'Maks. Pesanan' : (selectedFauna.product_type === 'service' ? 'Maks. Pemesanan' : 'Maks. Beli')}: {selectedFauna.max_order || selectedFauna.attributes?.max_order} {getCatalogItemUnit(selectedFauna)}
                    </span>
                  )}
                </div>
              )}
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.3, marginBottom: '0.5rem' }}>
                {selectedFauna.name}
              </h2>
              {(selectedFauna.product_type === 'fauna' || selectedFauna.product_type === 'plant') && isNonEmptyValue(selectedFauna.scientific_name) && (
                <div style={{ fontStyle: 'italic', fontSize: '0.85rem', color: 'var(--primary)', marginBottom: '0.5rem' }}>
                  {selectedFauna.scientific_name}
                </div>
              )}
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Kategori: <span style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{selectedFauna.class.toUpperCase()}</span>
              </div>
            </div>

            {/* Product Specifications */}
            <div style={{ padding: '1rem', borderBottom: '1px solid var(--border-light)' }}>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.75rem' }}>
                {selectedFauna.product_type === 'plant' ? 'Spesifikasi Tanaman' : (selectedFauna.product_type === 'property' ? 'Spesifikasi Properti' : (selectedFauna.product_type === 'food' ? 'Spesifikasi Kuliner' : (selectedFauna.product_type === 'service' ? 'Spesifikasi Layanan' : (selectedFauna.product_type === 'digital' ? 'Spesifikasi Berkas Digital' : (selectedFauna.product_type === 'physical' ? 'Spesifikasi Produk Fisik' : 'Spesifikasi Satwa')))))}
              </h3>
              
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: 'var(--card-bg-gradient)',
                border: '1px solid var(--border-light)',
                borderRadius: '0.75rem',
                padding: '0.4rem 0.9rem'
              }}>
                {(() => {
                  const renderRow = (label: string, value: React.ReactNode, isLast = false, isHighlight = false) => {
                    if (!isNonEmptyValue(value)) return null;
                    return (
                      <div 
                        key={label}
                        style={{ 
                          display: 'grid', 
                          gridTemplateColumns: 'minmax(110px, 140px) 1fr', 
                          gap: '0.85rem',
                          alignItems: 'baseline', 
                          padding: '0.55rem 0', 
                          borderBottom: isLast ? 'none' : '1px solid var(--border-light)', 
                          fontSize: '0.83rem', 
                          lineHeight: 1.45 
                        }}
                      >
                        <span style={{ color: 'var(--text-secondary)', fontWeight: 600, flexShrink: 0 }}>
                          {label}
                        </span>
                        <span style={{ 
                          fontWeight: 700, 
                          color: isHighlight ? 'var(--primary)' : 'var(--text-primary)', 
                          textAlign: 'right', 
                          wordBreak: 'break-word',
                          letterSpacing: '0.01em'
                        }}>
                          {value}
                        </span>
                      </div>
                    );
                  };

                  const unit = getCatalogItemUnit(selectedFauna);

                  if (selectedFauna.product_type === 'plant') {
                    const minOrderVal = selectedFauna.min_order || selectedFauna.attributes?.min_order || 1;
                    const maxOrderVal = selectedFauna.max_order || selectedFauna.attributes?.max_order;
                    return (
                      <>
                        {renderRow('Kategori Tanaman', selectedFauna.class)}
                        {renderRow('Nama Ilmiah / Botani', selectedFauna.scientific_name)}
                        {renderRow('Status Ketersediaan', selectedFauna.conservation_status || 'Tersedia')}
                        {renderRow('Kebutuhan Cahaya', selectedFauna.attributes?.sunlight || selectedFauna.attributes?.light_requirement, false, true)}
                        {renderRow('Penyiraman', selectedFauna.attributes?.watering || selectedFauna.attributes?.watering_frequency)}
                        {renderRow('Media Tanam', selectedFauna.attributes?.planting_medium || selectedFauna.attributes?.growing_media)}
                        {renderRow('Ukuran / Tinggi', selectedFauna.attributes?.plant_size)}
                        {renderRow('Status Legalitas', selectedFauna.attributes?.protection_status || selectedFauna.attributes?.plant_legality)}
                        {renderRow('Kondisi Pengiriman', selectedFauna.attributes?.delivery_condition || selectedFauna.attributes?.ship_condition)}
                        {renderRow('Minimal Pemesanan', `${minOrderVal} ${unit}`)}
                        {renderRow('Maksimal Pemesanan', (maxOrderVal && Number(maxOrderVal) > 0) ? `${maxOrderVal} ${unit}` : null, true)}
                      </>
                    );
                  } else if (selectedFauna.product_type === 'property') {
                    const minOrderVal = selectedFauna.min_order || selectedFauna.attributes?.min_order || 1;
                    const maxOrderVal = selectedFauna.max_order || selectedFauna.attributes?.max_order;
                    return (
                      <>
                        {renderRow('Tipe Transaksi', selectedFauna.attributes?.transaction_type || 'Dijual', false, true)}
                        {renderRow('Tipe / Jenis Properti', selectedFauna.class || selectedFauna.attributes?.property_type)}
                        {renderRow('Status Ketersediaan', selectedFauna.conservation_status || 'Tersedia')}
                        {renderRow('Legalitas / Sertifikat', selectedFauna.attributes?.certificate)}
                        {renderRow('Luas Tanah (LT)', isNonEmptyValue(selectedFauna.attributes?.land_area) ? `${selectedFauna.attributes?.land_area} m²` : null)}
                        {renderRow('Luas Bangunan (LB)', isNonEmptyValue(selectedFauna.attributes?.building_area) ? `${selectedFauna.attributes?.building_area} m²` : null)}
                        {renderRow('Kamar Tidur (KT)', isNonEmptyValue(selectedFauna.attributes?.bedrooms) ? `${selectedFauna.attributes?.bedrooms}` : null)}
                        {renderRow('Kamar Mandi (KM)', isNonEmptyValue(selectedFauna.attributes?.bathrooms) ? `${selectedFauna.attributes?.bathrooms}` : null)}
                        {renderRow('Jumlah Lantai', selectedFauna.attributes?.floors)}
                        {renderRow('Kapasitas Carport', selectedFauna.attributes?.carport)}
                        {renderRow('Daya Listrik', selectedFauna.attributes?.electricity)}
                        {renderRow('Sumber Air', selectedFauna.attributes?.water_source)}
                        {renderRow('Kondisi Perabotan', selectedFauna.attributes?.furnishing)}
                        {renderRow('Arah Hadap', selectedFauna.attributes?.facing)}
                        {renderRow('Lokasi / Wilayah Properti', selectedFauna.attributes?.property_location || selectedFauna.habitat, true)}
                      </>
                    );
                  } else if (selectedFauna.product_type === 'physical') {
                    const minOrderVal = selectedFauna.min_order || selectedFauna.attributes?.min_order || 1;
                    const maxOrderVal = selectedFauna.max_order || selectedFauna.attributes?.max_order;
                    return (
                      <>
                        {renderRow('Status Ketersediaan', selectedFauna.conservation_status || 'Tersedia')}
                        {renderRow('Kondisi', selectedFauna.attributes?.condition)}
                        {renderRow('Berat Produk', isNonEmptyValue(selectedFauna.attributes?.weight) ? `${selectedFauna.attributes?.weight} Gram` : null)}
                        {renderRow('Merek / Brand', selectedFauna.attributes?.brand)}
                        {renderRow('Varian / Pilihan', selectedFauna.attributes?.variant)}
                        {renderRow('Minimal Beli', `${minOrderVal} ${unit}`)}
                        {renderRow('Maksimal Beli', (maxOrderVal && Number(maxOrderVal) > 0) ? `${maxOrderVal} ${unit}` : null, true)}
                      </>
                    );
                  } else if (selectedFauna.product_type === 'food') {
                    const minOrderVal = selectedFauna.min_order || selectedFauna.attributes?.min_order || 1;
                    const maxOrderVal = selectedFauna.max_order || selectedFauna.attributes?.max_order;
                    return (
                      <>
                        {renderRow('Status Ketersediaan', selectedFauna.conservation_status || 'Tersedia')}
                        {renderRow('Status / Sertifikasi Halal', selectedFauna.attributes?.halal_status, true)}
                        {renderRow('Kategori Menu', selectedFauna.class)}
                        {renderRow('Pilihan Varian / Rasa', selectedFauna.attributes?.variant)}
                        {renderRow('Minimal Pesanan', `${minOrderVal} Porsi / Pack`)}
                        {renderRow('Maksimal Pesanan', (maxOrderVal && Number(maxOrderVal) > 0) ? `${maxOrderVal} Porsi / Pack` : null, true)}
                      </>
                    );
                  } else if (selectedFauna.product_type === 'fauna') {
                    const minOrderVal = selectedFauna.min_order || selectedFauna.attributes?.min_order || 1;
                    const maxOrderVal = selectedFauna.max_order || selectedFauna.attributes?.max_order;
                    return (
                      <>
                        {renderRow('Kelas / Kategori', selectedFauna.class)}
                        {renderRow('Nama Ilmiah / Taksonomi', selectedFauna.scientific_name)}
                        {renderRow('Status Ketersediaan', selectedFauna.conservation_status || 'Tersedia')}
                        {renderRow('Habitat Asli', selectedFauna.habitat || selectedFauna.detailed_info?.habitat)}
                        {renderRow('Makanan / Diet', selectedFauna.diet || selectedFauna.detailed_info?.diet)}
                        {renderRow('Asal Wilayah', selectedFauna.detailed_info?.native_region)}
                        {renderRow('Masa Hidup', selectedFauna.detailed_info?.lifespan)}
                        {renderRow('Bobot', selectedFauna.detailed_info?.weight)}
                        {renderRow('Minimal Beli', `${minOrderVal} ${unit}`)}
                        {renderRow('Maksimal per Kiriman', (maxOrderVal && Number(maxOrderVal) > 0) ? `${maxOrderVal} ${unit}` : null, true)}
                      </>
                    );
                  } else if (selectedFauna.product_type === 'service') {
                    const maxOrderVal = selectedFauna.max_order || selectedFauna.attributes?.max_order;
                    return (
                      <>
                        {renderRow('Kategori Bidang Jasa', selectedFauna.class)}
                        {renderRow('Status Ketersediaan', selectedFauna.conservation_status || 'Tersedia')}
                        {renderRow('Durasi Layanan', selectedFauna.attributes?.duration)}
                        {renderRow('Metode Layanan', selectedFauna.attributes?.service_location)}
                        {renderRow('Area Jangkauan', selectedFauna.attributes?.service_area)}
                        {renderRow('Maksimal Pemesanan', (maxOrderVal && Number(maxOrderVal) > 0) ? `${maxOrderVal} Sesi` : null, true)}
                      </>
                    );
                  } else {
                    const minOrderVal = selectedFauna.min_order || selectedFauna.attributes?.min_order || 1;
                    const maxOrderVal = selectedFauna.max_order || selectedFauna.attributes?.max_order;
                    return (
                      <>
                        {renderRow('Kategori Item', selectedFauna.class)}
                        {renderRow('Status Ketersediaan', selectedFauna.conservation_status || 'Tersedia')}
                        {renderRow('Format File', selectedFauna.attributes?.file_format)}
                        {renderRow('Ukuran File', selectedFauna.attributes?.file_size)}
                        {renderRow('Tipe Lisensi', selectedFauna.attributes?.license_type)}
                        {renderRow('Minimal Beli', `${minOrderVal} Lisensi / Seat`)}
                        {renderRow('Maksimal Beli', (maxOrderVal && Number(maxOrderVal) > 0) ? `${maxOrderVal} Lisensi / Seat` : null, true)}
                      </>
                    );
                  }
                })()}
              </div>
            </div>

            {/* Description with Expand/Collapse */}
            <ProductDescriptionView 
              description={selectedFauna.description} 
              isMobile={true} 
              title={selectedFauna.product_type === 'plant' ? 'Deskripsi & Karakteristik Tanaman' : (selectedFauna.product_type === 'property' ? 'Deskripsi & Keunggulan Properti' : (selectedFauna.product_type === 'fauna' ? 'Deskripsi & Kondisi Satwa' : (selectedFauna.product_type === 'service' ? 'Deskripsi Cakupan Layanan' : (selectedFauna.product_type === 'digital' ? 'Deskripsi & Isi Materi Digital' : (selectedFauna.product_type === 'food' ? 'Deskripsi Menu & Komposisi' : 'Deskripsi Produk & Spesifikasi')))))}
            />

            {/* Important Information with Dynamic Contextual Action Buttons */}
            <ProductImportantInfoSection item={selectedFauna} isMobile={true} />

            {activeTab !== 'admin' && Boolean(storeSlug) && (
              <div style={{ padding: '0.5rem 1rem' }}>
                <AdSenseUnit
                  storePlan={settings?.plan}
                  isAdminView={false}
                  isPublicCatalog={true}
                  itemCount={selectedFauna ? 1 : 0}
                  isSuspended={isStoreSuspended}
                  dormancyStatus={settings?.dormancy_status}
                  isBlacklisted={Boolean(settings?.is_blacklisted)}
                  slotType="product_detail"
                  settings={{ ...platformSettings, ...settings }}
                />
              </div>
            )}

            {/* Universal Multi-Platform Video Embed (YouTube, Shorts, TikTok, IG Reels) */}
            {selectedFauna.video_url && (
              <div style={{ padding: '0.85rem 1rem', borderBottom: '1px solid var(--border-light)' }}>
                <VideoPlayerEmbed 
                  url={selectedFauna.video_url} 
                  title={selectedFauna.product_type === 'plant' ? 'Video Kondisi & Review Tanaman' : (selectedFauna.product_type === 'property' ? 'Video Virtual Tour Properti' : (selectedFauna.product_type === 'fauna' ? 'Video Satwa / Feeding Video' : (selectedFauna.product_type === 'digital' ? 'Video Preview & Demo' : (selectedFauna.product_type === 'service' ? 'Video Dokumentasi / Hasil Kerja' : (selectedFauna.product_type === 'food' ? 'Video Review & Penyajian' : 'Video Review & Unboxing')))))} 
                  onVideoInteract={() => trackAnalytics('video_view', selectedFauna.id, selectedFauna.product_type, { product_name: selectedFauna.name })}
                />
              </div>
            )}

            {/* Recommendations Section (Multi-Sector Recommendation & Graceful Hiding) */}
            {activeTab !== 'admin' && getRecommendations(selectedFauna).length > 0 && (
              <div style={{ padding: '1rem', borderTop: '1px solid var(--border-light)', marginTop: '1rem' }}>
                <div style={{ marginBottom: '0.75rem' }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                    Rekomendasi Katalog Lainnya
                  </h3>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem', marginBottom: 0 }}>
                    Pilihan produk dan layanan lainnya dari toko ini
                  </p>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  {getRecommendations(selectedFauna).map((rec: any) => (
                    <div 
                      key={rec.id} 
                      className="glass-panel" 
                      role="button"
                      tabIndex={0}
                      data-nav="true"
                      onClick={() => openDetailsSheet(rec.id, { initialItem: rec })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openDetailsSheet(rec.id, { initialItem: rec });
                        }
                      }}
                      style={{ cursor: 'pointer', overflow: 'hidden', display: 'flex', flexDirection: 'column', border: '1px solid var(--border-light)', borderRadius: '0.5rem' }}
                    >
                      <img 
                        src={rec.image_url} 
                        alt={rec.name} 
                        style={{ width: '100%', height: '110px', objectFit: 'cover' }}
                        onError={(e) => { e.currentTarget.src = DEFAULT_PRODUCT_PLACEHOLDER; }}
                      />
                      <div style={{ padding: '0.5rem', display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}>
                        <div>
                          <span 
                            title={rec.class || 'Umum'}
                            style={{ 
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem',
                              fontSize: '0.58rem', 
                              color: 'var(--primary)', 
                              backgroundColor: 'var(--primary-glow)',
                              border: '1px solid var(--border-light)',
                              padding: '0.1rem 0.45rem',
                              borderRadius: '999px',
                              fontWeight: 600, 
                              marginBottom: '0.2rem',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              maxWidth: '100%',
                              lineHeight: '1.25'
                            }}
                          >
                            <Tag size={9} strokeWidth={2.4} style={{ flexShrink: 0, opacity: 0.85 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {rec.class || 'Umum'}
                            </span>
                          </span>
                          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', minHeight: '2.4em', lineHeight: 1.2, marginBottom: '0.25rem' }}>
                            {rec.name}
                          </div>
                        </div>
                        <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#ef4444' }}>
                          {formatRupiah(rec.price)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer (Sticky/Floating) */}
          <div data-bottom-sticky="true" style={{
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
                        window.history.replaceState({}, '', buildPublicStorePath(slug));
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
                // Customer footer actions (Dynamic Purchase Options) + Quick Edit for Store Owner
                <>
                  {isStoreOwner && (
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
                        color: 'var(--primary)',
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
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedFauna.product_type === 'property') {
                          const itemWA = resolveProductWAContact(selectedFauna, storeWAContacts, settings.whatsapp_number);
                          if (itemWA.cleanNumber) {
                            if (isStoreOwner) {
                              showToast('Mode Pratinjau: Menguji tautan WhatsApp katalog Anda...', 'info');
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
                      className="btn-primary"
                      style={{
                        flex: 1,
                        height: '44px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: 'var(--primary)',
                        borderColor: 'var(--primary)',
                        color: '#ffffff',
                        fontSize: isStoreOwner ? '0.84rem' : '0.88rem',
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
                              {isStoreOwner ? actionConfig.shortLabel : actionConfig.fullLabel}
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
                  className="bottom-sheet-confirm"
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    transform: `translateY(${adminSheetDragY < 0 ? adminSheetDragY * 0.16 : adminSheetDragY}px)`,
                    transition: isAdminSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
                  }}
                >
                  <div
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
                      <AlertTriangle size={24} style={{ color: '#f87171' }} />
                    </div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.5rem', color: 'var(--text-primary)', textAlign: 'center' }}>
                      Hapus Postingan?
                    </h3>
                  </div>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '1.5rem', lineHeight: '1.45', textAlign: 'center' }}>
                    Apakah Anda yakin ingin menghapus postingan fauna <strong>"{faunaToDelete.name}"</strong>? Tindakan ini tidak dapat dibatalkan.
                  </p>

                  <div style={{ display: 'flex', gap: '0.5rem' }}>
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
                      style={{ flex: 1, minHeight: '44px', backgroundColor: '#ef4444', borderColor: '#ef4444', color: '#fff', fontSize: '0.85rem', padding: '0.65rem', borderRadius: '0.55rem', fontWeight: 'bold', cursor: 'pointer' }}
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
              const itemWA = resolveProductWAContact(selectedFauna, storeWAContacts, settings.whatsapp_number);
              const hasPhone = Boolean(itemWA.cleanNumber);
              const showRekberOption = !isProperty && hasPhone && settings.enable_wa_rekber !== false && isItemWARekberEnabled && platformSettings.rekber_enabled !== '0';
              const showDirectOption = hasPhone && settings.enable_wa_direct !== false && isItemWADirectEnabled;
              const hasAnyOptions = normalizedLinks.length > 0 || showRekberOption || showDirectOption;

              return (
                <div
                  className={`bottom-sheet-backdrop ${closingSheet === 'purchase_options' ? 'is-closing' : ''}`}
                  style={{ zIndex: 10000 }}
                  onClick={() => closeSheetWithAnimation('purchase_options')}
                >
                  <div
                    className={`bottom-sheet-content ${closingSheet === 'purchase_options' ? 'is-closing' : ''} ${isSheetDragging ? 'is-dragging' : ''}`}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      transform: `translateY(${Math.max(0, sheetDragY)}px)`,
                      transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
                      maxHeight: '86vh',
                      display: 'flex',
                      flexDirection: 'column',
                      padding: '0.65rem 0 0 0',
                      borderTopLeftRadius: '1.5rem',
                      borderTopRightRadius: '1.5rem',
                      background: 'var(--card-bg-gradient, linear-gradient(180deg, var(--bg-card) 0%, var(--bg-deep) 100%))',
                      borderTop: '2px solid var(--primary)',
                      boxShadow: '0 -10px 40px rgba(0, 0, 0, 0.8), 0 0 25px var(--primary-glow)'
                    }}
                  >
                    {/* Smooth Drag Handle Area */}
                    <div
                      className="bottom-sheet-handle-bar"
                      onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
                      onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
                      onTouchEnd={() => handleSheetDragEnd('purchase_options')}
                      onMouseDown={(e) => handleSheetDragStart(e.clientY)}
                      onMouseMove={(e) => handleSheetDragMove(e.clientY)}
                      onMouseUp={() => handleSheetDragEnd('purchase_options')}
                      style={{ cursor: isSheetDragging ? 'grabbing' : 'grab', padding: '0.45rem 0 0.65rem', touchAction: 'none', userSelect: 'none' }}
                    >
                      <div className="bottom-sheet-handle" style={{ backgroundColor: 'var(--primary)', opacity: 0.75, boxShadow: '0 0 10px var(--primary-glow)', transform: isSheetDragging ? 'scaleX(1.12)' : 'scaleX(1)', transition: 'transform 0.15s ease' }} />
                    </div>
                    {/* Standard Bottom Sheet Header (Also draggable for fluid iOS/Android swipe feel) */}
                    {(() => {
                      const actionConfig = getItemActionConfig(selectedFauna);
                      const HeaderIcon = actionConfig.Icon;
                      return (
                        <>
                          <div
                            onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
                            onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
                            onTouchEnd={() => handleSheetDragEnd('purchase_options')}
                            onMouseDown={(e) => handleSheetDragStart(e.clientY)}
                            onMouseMove={(e) => handleSheetDragMove(e.clientY)}
                            onMouseUp={() => handleSheetDragEnd('purchase_options')}
                            style={{ display: 'flex', alignItems: 'center', marginBottom: '0.75rem', padding: '0 1.25rem 0.65rem', borderBottom: '1px solid var(--border-light)', touchAction: 'none', userSelect: 'none', cursor: isSheetDragging ? 'grabbing' : 'grab', flexShrink: 0 }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                              <div style={{ width: '36px', height: '36px', borderRadius: '0.55rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                {showMarketplacesSubMenu
                                  ? (selectedFauna.product_type === 'service' ? <Briefcase size={20} /> : <Store size={20} />)
                                  : <HeaderIcon size={20} />}
                              </div>
                              <div>
                                <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.02em' }}>
                                  {showMarketplacesSubMenu
                                    ? (selectedFauna.product_type === 'service' ? 'Pilih Platform Freelance' : 'Pilih Toko Online / Marketplace')
                                    : actionConfig.modalTitle}
                                </h3>
                                <span style={{ fontSize: '0.7rem', color: 'var(--primary)', fontWeight: 700 }}>
                                  {showMarketplacesSubMenu
                                    ? `${normalizedLinks.length} Platform / Toko Online Resmi Tersedia`
                                    : `${actionConfig.badgeText} • Transaksi Resmi & Aman`}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Scrollable Content Body */}
                          <div style={{ overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', padding: '0 1.25rem 0.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', flex: 1, minHeight: 0, maxHeight: '60dvh' }}>
                            {showMarketplacesSubMenu ? (
                              <>
                                <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', margin: '0 0 0.25rem 0', lineHeight: 1.4 }}>
                                  {selectedFauna.product_type === 'service'
                                    ? 'Pilih platform freelance pihak ketiga resmi pilihan Anda di bawah ini untuk diarahkan langsung ke halaman pemesanan jasa:'
                                    : 'Pilih toko online atau marketplace resmi pilihan Anda di bawah ini untuk diarahkan langsung ke halaman produk:'}
                                </p>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                  {normalizedLinks.map((link: any, index: any) => {
                                    const sec = checkUrlSecurity(link.url);
                                    return (
                                      <a
                                        key={index}
                                        href={sec.isSafe ? sec.sanitizedUrl : '#'}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => {
                                          if (!isStoreOwner) {
                                            trackAnalytics('marketplace_click', selectedFauna.id, selectedFauna.product_type, { platform: link.platform, product_name: selectedFauna.name });
                                          }
                                          handleSafeExternalRedirect(link.url, e);
                                        }}
                                        style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: '0.85rem',
                                          padding: '0.85rem 1rem',
                                          borderRadius: '0.75rem',
                                          border: '1px solid var(--border-light)',
                                          backgroundColor: 'var(--bg-card-hover)',
                                          color: 'var(--text-primary)',
                                          textDecoration: 'none',
                                          transition: 'var(--transition-smooth)',
                                          boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
                                        }}
                                      >
                                        <div style={{ width: '36px', height: '36px', borderRadius: '0.5rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                          {selectedFauna.product_type === 'service' ? <Briefcase size={18} /> : <Store size={18} />}
                                        </div>
                                        <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                                          <span style={{ fontSize: '0.88rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)', lineHeight: 1.25, whiteSpace: 'normal', overflowWrap: 'break-word' }}>
                                            {selectedFauna.product_type === 'service' ? `Order di ${link.platform}` : `Beli di ${link.platform}`}
                                          </span>
                                          <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.15rem', lineHeight: 1.3, whiteSpace: 'normal', overflowWrap: 'break-word' }}>
                                            {selectedFauna.product_type === 'service' ? `Buka profil / lapak jasa resmi kami di ${link.platform}` : `Buka halaman produk resmi di ${link.platform}`}
                                          </span>
                                        </div>
                                        <ExternalLink size={16} style={{ color: 'var(--primary)', opacity: 0.85, flexShrink: 0 }} />
                                      </a>
                                    );
                                  })}
                                </div>
                              </>
                            ) : (
                              <>
                                <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', margin: '0 0 0.25rem 0', lineHeight: 1.4 }}>
                                  {actionConfig.modalSubtitle}
                                </p>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                  {normalizedLinks.length === 1 && (() => {
                                    const singleLink = normalizedLinks[0];
                                    const sec = checkUrlSecurity(singleLink.url);
                                    return (
                                      <a
                                        href={sec.isSafe ? sec.sanitizedUrl : '#'}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => {
                                          if (!isStoreOwner) {
                                            trackAnalytics('marketplace_click', selectedFauna.id, selectedFauna.product_type, { platform: singleLink.platform, product_name: selectedFauna.name });
                                          }
                                          handleSafeExternalRedirect(singleLink.url, e);
                                        }}
                                        style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', padding: '0.85rem 1rem', borderRadius: '0.75rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card-hover)', color: 'var(--text-primary)', textDecoration: 'none', transition: 'var(--transition-smooth)', boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}
                                      >
                                        <div style={{ width: '36px', height: '36px', borderRadius: '0.5rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                          {selectedFauna.product_type === 'service' ? <Briefcase size={18} /> : <Store size={18} />}
                                        </div>
                                        <div style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                                          <span style={{ fontSize: '0.88rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                                            {selectedFauna.product_type === 'service' ? `Order di ${singleLink.platform}` : `Beli di ${singleLink.platform}`}
                                          </span>
                                          <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.1rem' }}>
                                            {selectedFauna.product_type === 'service' ? `Buka profil / lapak jasa resmi kami di ${singleLink.platform}` : `Buka transaksi resmi kami di ${singleLink.platform}`}
                                          </span>
                                        </div>
                                        <ExternalLink size={16} style={{ color: 'var(--primary)', opacity: 0.85, flexShrink: 0 }} />
                                      </a>
                                    );
                                  })()}

                                  {normalizedLinks.length >= 2 && (
                                    <div
                                      onClick={() => setShowMarketplacesSubMenu(true)}
                                      style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', padding: '0.85rem 1rem', borderRadius: '0.75rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card-hover)', color: 'var(--text-primary)', cursor: 'pointer', transition: 'var(--transition-smooth)', boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}
                                    >
                                      <div style={{ width: '36px', height: '36px', borderRadius: '0.5rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                        {selectedFauna.product_type === 'service' ? <Briefcase size={18} /> : <Store size={18} />}
                                      </div>
                                      <div style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                                        <span style={{ fontSize: '0.88rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                                          {actionConfig.marketplaceTitle}
                                        </span>
                                        <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.1rem' }}>
                                          {actionConfig.marketplaceSubtitle(normalizedLinks.length, normalizedLinks.map((l: any) => l.platform).join(', '))}
                                        </span>
                                      </div>
                                      <ChevronRight size={16} style={{ color: 'var(--primary)', opacity: 0.85, flexShrink: 0 }} />
                                    </div>
                                  )}

                                  {showRekberOption && (
                                    <a
                                      href={buildWALink(itemWA.cleanNumber, generateRekberMessage(selectedFauna, settings, platformSettings))}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={() => {
                                        if (isStoreOwner) {
                                          showToast('Mode Pratinjau: Menguji tautan WhatsApp katalog Anda...', 'info');
                                        } else {
                                          trackAnalytics('rekber_click', selectedFauna.id, selectedFauna.product_type, { product_name: selectedFauna.name });
                                        }
                                      }}
                                      style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', padding: '0.85rem 1rem', borderRadius: '0.75rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card-hover)', color: 'var(--text-primary)', textDecoration: 'none', transition: 'var(--transition-smooth)', boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}
                                    >
                                      <div style={{ width: '36px', height: '36px', borderRadius: '0.5rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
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
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          setShowRekberExplainerModal(true);
                                        }}
                                        style={{
                                          background: 'none',
                                          border: 'none',
                                          color: 'var(--primary)',
                                          cursor: 'pointer',
                                          padding: '0.35rem',
                                          borderRadius: '0.35rem',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          opacity: 0.85
                                        }}
                                        title="Pelajari apa itu Rekber Syariah"
                                      >
                                        <HelpCircle size={18} />
                                      </button>
                                      <ChevronRight size={16} style={{ color: 'var(--primary)', opacity: 0.8, flexShrink: 0 }} />
                                    </a>
                                  )}

                                  {showDirectOption && (
                                    <a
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
                                                  ? `Halo *${settings.store_title || 'Catavor'}*, saya tertarik membeli / mengadopsi satwa atau tanaman hias berikut:\n*${selectedFauna.name}* (Harga: ${formatRupiah(selectedFauna.price)})\n\nMohon info ketersediaan, kondisi kesehatan, dan opsi pengiriman bergaransi hidup. Terima kasih.`
                                                  : `Halo ${settings.store_title || 'Catavor'}, saya tertarik untuk membeli *${selectedFauna.name}* (Harga: ${formatRupiah(selectedFauna.price)}) secara langsung.`
                                      )}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={() => {
                                        if (isStoreOwner) {
                                          showToast('Mode Pratinjau: Menguji tautan WhatsApp katalog Anda...', 'info');
                                        } else {
                                          trackAnalytics('direct_wa_click', selectedFauna.id, selectedFauna.product_type, { product_name: selectedFauna.name });
                                        }
                                      }}
                                      style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', padding: '0.85rem 1rem', borderRadius: '0.75rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card-hover)', color: 'var(--text-primary)', textDecoration: 'none', transition: 'var(--transition-smooth)', boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}
                                    >
                                      <div style={{ width: '36px', height: '36px', borderRadius: '0.5rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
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
                                      <ChevronRight size={16} style={{ color: 'var(--primary)', opacity: 0.8, flexShrink: 0 }} />
                                    </a>
                                  )}

                                  {!hasAnyOptions && (
                                    <div style={{ padding: '1.25rem 1rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-card-hover)', border: '1px solid var(--border-light)', textAlign: 'center' }}>
                                      <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0 }}>
                                        Metode pembelian online belum diaktifkan untuk item katalog ini.
                                      </p>
                                    </div>
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        </>
                      );
                    })()}

                    {/* Standard Footer */}
                    <div style={{ marginTop: '0.5rem', padding: '0.75rem 1.25rem max(1.15rem, env(safe-area-inset-bottom, 0px))', borderTop: '1px solid var(--border-light)', flexShrink: 0 }}>
                      {showMarketplacesSubMenu ? (
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => setShowMarketplacesSubMenu(false)}
                          style={{ width: '100%', padding: '0.75rem', borderRadius: '0.65rem', fontSize: '0.88rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', transition: 'var(--transition-smooth)' }}
                        >
                          <ArrowLeft size={16} /> Pilihan Lain
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => setShowPurchaseOptions(false)}
                          style={{ width: '100%', padding: '0.75rem', borderRadius: '0.65rem', fontSize: '0.88rem', fontWeight: 700, cursor: 'pointer', transition: 'var(--transition-smooth)' }}
                        >
                          Tutup
                        </button>
                      )}
                    </div>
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
