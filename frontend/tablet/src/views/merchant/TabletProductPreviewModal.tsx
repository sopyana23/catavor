import React from 'react';
import { CATALOG_TYPE_OPTIONS } from '../../utils/tabletMerchantAdminHelpers';
import type { ItemCategoryType } from '../../utils/tabletMerchantAdminHelpers';
import { formatCatalogPrice } from '../../../../shared/catalog/itemFormValidation';
import { SharedProductSpecPanel } from '../../../../shared/catalog/SharedProductSpecPanel';
import { FormattedText } from '../../components/FormattedText';
import { TabletImageLightbox } from '../../components/TabletImageLightbox';
import { DEFAULT_PRODUCT_PLACEHOLDER } from '../../constants';
import { formatPhoneNumber } from '../../utils/catalogConfig';
import { AlertTriangle, Archive, CheckCircle2, ChevronLeft, ChevronRight, Edit3, ExternalLink, Eye, LayoutDashboard, MessageCircle, Package, Sparkles, Trash2, X, ZoomIn } from 'lucide-react';

export interface TabletProductPreviewModalProps {
  adminDetailDragOffset: any;
  adminDetailSwipedRef: any;
  adminDetailTouchStartRef: any;
  archiveConfirmModal: any;
  handleCloseProductDetail: any;
  handleConfirmArchiveToggle: any;
  handleDeleteProduct: any;
  handleSelectProduct: any;
  isAdminDetailDragging: any;
  openArchiveConfirmModal: any;
  previewImageIndex: any;
  previewProduct: any;
  products: any;
  quota: any;
  setAdminDetailDragOffset: any;
  setArchiveConfirmModal: any;
  setIsAdminDetailDragging: any;
  setIsSubModalOpen: any;
  setPreviewImageIndex: any;
  setShowPreviewLightbox: any;
  showPreviewLightbox: any;
  storeSettings: any;
  storeSlug?: string;
  storeWAContacts: any;
  storefrontWA: any;
}

export const TabletProductPreviewModal: React.FC<TabletProductPreviewModalProps> = ({
  adminDetailDragOffset,
  adminDetailSwipedRef,
  adminDetailTouchStartRef,
  archiveConfirmModal,
  handleCloseProductDetail,
  handleConfirmArchiveToggle,
  handleDeleteProduct,
  handleSelectProduct,
  isAdminDetailDragging,
  openArchiveConfirmModal,
  previewImageIndex,
  previewProduct,
  products,
  quota,
  setAdminDetailDragOffset,
  setArchiveConfirmModal,
  setIsAdminDetailDragging,
  setIsSubModalOpen,
  setPreviewImageIndex,
  setShowPreviewLightbox,
  showPreviewLightbox,
  storeSettings,
  storeSlug,
  storeWAContacts,
  storefrontWA,
}) => {
  return (
    <>
      {previewProduct && (() => {
        const prod = previewProduct;
        const pType = (prod.product_type || 'physical') as ItemCategoryType;
        const activeTypeDef = CATALOG_TYPE_OPTIONS.find(t => t.id === pType) || CATALOG_TYPE_OPTIONS[0];
        const ActiveTypeIcon = activeTypeDef.icon;

        // Collect all images (main image + gallery + detailed_info)
        const images: string[] = [];
        if (prod.image_url) images.push(prod.image_url);
        if (Array.isArray(prod.gallery_images)) {
          prod.gallery_images.forEach((img: string) => {
            if (img && !images.includes(img)) images.push(img);
          });
        }
        if (Array.isArray(prod.detailed_info?.images)) {
          prod.detailed_info.images.forEach((img: string) => {
            if (img && !images.includes(img)) images.push(img);
          });
        }
        const displayImages = images.length > 0 ? images : [DEFAULT_PRODUCT_PLACEHOLDER];
        const currentActiveImg = displayImages[previewImageIndex] || displayImages[0];

        // Unit calculation
        let unit = 'Pcs';
        switch (pType) {
          case 'food': unit = 'Porsi'; break;
          case 'service': unit = 'Sesi'; break;
          case 'digital': unit = 'Lisensi'; break;
          case 'property': unit = 'Unit'; break;
          case 'automotive': unit = 'Unit'; break;
          case 'fauna': unit = 'Ekor'; break;
          case 'plant': unit = 'Pot'; break;
          default: unit = 'Pcs';
        }

        // WhatsApp Channel resolution
        const targetWAContact = storeWAContacts.find((c: any) => c.id === prod.whatsapp_contact_id) || storefrontWA;

        const shippingCoverage = prod.detailed_info?.shipping_coverage || prod.shipping_coverage;
        const shippingTerms = prod.detailed_info?.shipping_terms || prod.shipping_terms;
        const warrantyInfo = prod.detailed_info?.warranty_info || prod.warranty_info;

        return (
          <div
            className="modal-overlay"
            onClick={handleCloseProductDetail}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9998,
              backgroundColor: 'rgba(0, 0, 0, 0.75)',
              backdropFilter: 'blur(4px)',
              WebkitBackdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1.25rem'
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Pratinjau Detail Item Katalog"
              data-detail-context="admin"
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: '780px',
                width: '100%',
                maxHeight: '92vh',
                backgroundColor: 'var(--bg-card)',
                borderRadius: '1.25rem',
                border: '1px solid var(--border-light)',
                boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
              }}
            >
              {/* Header */}
              <div style={{
                padding: '1rem 1.5rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderBottom: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-deep)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                  <span
                    data-testid="tablet-detail-admin-badge"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.32rem',
                      padding: '0.25rem 0.65rem',
                      borderRadius: '999px',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      backgroundColor: 'var(--primary-soft)',
                      border: '1px solid var(--border-light)',
                      color: 'var(--primary)'
                    }}
                  >
                    <LayoutDashboard size={12} />
                    <span>Panel Admin</span>
                  </span>
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.25rem 0.65rem',
                    borderRadius: '999px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)'
                  }}>
                    <ActiveTypeIcon size={13} style={{ color: 'var(--primary)' }} />
                    <span>{activeTypeDef.name}</span>
                  </span>

                  {prod.is_active === false ? (
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      padding: '0.25rem 0.65rem',
                      borderRadius: '999px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      backgroundColor: 'rgba(245, 158, 11, 0.12)',
                      color: '#f59e0b',
                      border: '1px solid rgba(245, 158, 11, 0.3)'
                    }}>
                      <Archive size={12} />
                      <span>Diarsipkan</span>
                    </span>
                  ) : (
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      padding: '0.25rem 0.65rem',
                      borderRadius: '999px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      backgroundColor: 'rgba(16, 185, 129, 0.12)',
                      color: '#10b981',
                      border: '1px solid rgba(16, 185, 129, 0.3)'
                    }}>
                      <CheckCircle2 size={12} />
                      <span>Aktif di Toko</span>
                    </span>
                  )}
                </div>

                {/* Right Actions: Lihat Publik + Close Button */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                  {storeSlug && (
                    <a
                      href={`/${storeSlug}?item=${prod.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="tablet-detail-open-public-link"
                      style={{
                        height: '38px',
                        padding: '0 0.78rem',
                        borderRadius: '0.5rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-primary)',
                        textDecoration: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.38rem',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        transition: 'all 0.15s ease'
                      }}
                      title="Buka detail item versi publik (tema warna etalase toko)"
                    >
                      <ExternalLink size={14} style={{ color: 'var(--primary)' }} />
                      <span>Lihat Publik</span>
                    </a>
                  )}
                  <button
                    type="button"
                    id="btn-close-detail-preview"
                    data-testid="btn-close-detail-preview"
                    aria-label="Tutup Pratinjau Detail"
                    onClick={handleCloseProductDetail}
                    style={{
                      width: '44px',
                      height: '44px',
                      minWidth: '44px',
                      minHeight: '44px',
                      borderRadius: '0.5rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card)',
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                    title="Tutup Pratinjau Detail"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Scrollable Body */}
              <div style={{
                flex: 1,
                overflowY: 'auto',
                padding: '1.5rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.25rem'
              }}>
                {/* Visual + Core Info */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(240px, 280px) 1fr',
                  gap: '1.25rem',
                  alignItems: 'start'
                }}>
                  {/* Photo Gallery Column */}
                  <div>
                    <div
                      onClick={() => {
                        if (adminDetailSwipedRef.current) {
                          adminDetailSwipedRef.current = false;
                          return;
                        }
                        setShowPreviewLightbox(true);
                      }}
                      onTouchStart={(e) => {
                        if (displayImages.length <= 1) return;
                        const touch = e.touches[0];
                        adminDetailTouchStartRef.current = {
                          x: touch.clientX,
                          y: touch.clientY,
                          time: Date.now()
                        };
                        adminDetailSwipedRef.current = false;
                        setIsAdminDetailDragging(true);
                      }}
                      onTouchMove={(e) => {
                        if (!adminDetailTouchStartRef.current || displayImages.length <= 1) return;
                        const touch = e.touches[0];
                        const deltaX = touch.clientX - adminDetailTouchStartRef.current.x;
                        const deltaY = touch.clientY - adminDetailTouchStartRef.current.y;
                        if (Math.abs(deltaX) > 10 && Math.abs(deltaX) > Math.abs(deltaY)) {
                          adminDetailSwipedRef.current = true;
                          setAdminDetailDragOffset(deltaX * 0.45);
                        }
                      }}
                      onTouchEnd={(e) => {
                        if (!adminDetailTouchStartRef.current || displayImages.length <= 1) {
                          setAdminDetailDragOffset(0);
                          setIsAdminDetailDragging(false);
                          adminDetailTouchStartRef.current = null;
                          return;
                        }
                        const touch = e.changedTouches[0];
                        const deltaX = touch.clientX - adminDetailTouchStartRef.current.x;
                        const deltaY = touch.clientY - adminDetailTouchStartRef.current.y;
                        const deltaTime = Date.now() - adminDetailTouchStartRef.current.time;
                        const isSwipe = (Math.abs(deltaX) > 35 && deltaTime < 600) || Math.abs(deltaX) > 80;

                        if (isSwipe && Math.abs(deltaX) > Math.abs(deltaY)) {
                          if (deltaX < 0 && previewImageIndex < displayImages.length - 1) {
                            setPreviewImageIndex((prev: any) => prev + 1);
                          } else if (deltaX > 0 && previewImageIndex > 0) {
                            setPreviewImageIndex((prev: any) => prev - 1);
                          }
                        }
                        setAdminDetailDragOffset(0);
                        setIsAdminDetailDragging(false);
                        adminDetailTouchStartRef.current = null;
                        setTimeout(() => {
                          adminDetailSwipedRef.current = false;
                        }, 50);
                      }}
                      onTouchCancel={() => {
                        setAdminDetailDragOffset(0);
                        setIsAdminDetailDragging(false);
                        adminDetailTouchStartRef.current = null;
                      }}
                      onMouseDown={(e) => {
                        if (displayImages.length <= 1) return;
                        adminDetailTouchStartRef.current = {
                          x: e.clientX,
                          y: e.clientY,
                          time: Date.now()
                        };
                        adminDetailSwipedRef.current = false;
                        setIsAdminDetailDragging(true);
                      }}
                      onMouseMove={(e) => {
                        if (!adminDetailTouchStartRef.current || !isAdminDetailDragging || displayImages.length <= 1) return;
                        const deltaX = e.clientX - adminDetailTouchStartRef.current.x;
                        const deltaY = e.clientY - adminDetailTouchStartRef.current.y;
                        if (Math.abs(deltaX) > 8 && Math.abs(deltaX) > Math.abs(deltaY)) {
                          adminDetailSwipedRef.current = true;
                          setAdminDetailDragOffset(deltaX * 0.45);
                        }
                      }}
                      onMouseUp={(e) => {
                        if (!adminDetailTouchStartRef.current || displayImages.length <= 1) {
                          setAdminDetailDragOffset(0);
                          setIsAdminDetailDragging(false);
                          adminDetailTouchStartRef.current = null;
                          return;
                        }
                        const deltaX = e.clientX - adminDetailTouchStartRef.current.x;
                        const deltaY = e.clientY - adminDetailTouchStartRef.current.y;
                        const deltaTime = Date.now() - adminDetailTouchStartRef.current.time;
                        const isSwipe = (Math.abs(deltaX) > 35 && deltaTime < 600) || Math.abs(deltaX) > 80;

                        if (isSwipe && Math.abs(deltaX) > Math.abs(deltaY)) {
                          if (deltaX < 0 && previewImageIndex < displayImages.length - 1) {
                            setPreviewImageIndex((prev: any) => prev + 1);
                          } else if (deltaX > 0 && previewImageIndex > 0) {
                            setPreviewImageIndex((prev: any) => prev - 1);
                          }
                        }
                        setAdminDetailDragOffset(0);
                        setIsAdminDetailDragging(false);
                        adminDetailTouchStartRef.current = null;
                        setTimeout(() => {
                          adminDetailSwipedRef.current = false;
                        }, 50);
                      }}
                      onMouseLeave={() => {
                        setAdminDetailDragOffset(0);
                        setIsAdminDetailDragging(false);
                        adminDetailTouchStartRef.current = null;
                      }}
                      style={{
                        width: '100%',
                        aspectRatio: '1/1',
                        borderRadius: '0.85rem',
                        overflow: 'hidden',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-deep)',
                        position: 'relative',
                        cursor: 'zoom-in',
                        touchAction: 'pan-y',
                        userSelect: 'none'
                      }}
                      title="Geser ke samping untuk ganti foto atau klik untuk perbesar"
                    >
                      <img
                        src={currentActiveImg}
                        alt={prod.name}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          transform: adminDetailDragOffset !== 0 ? `translateX(${adminDetailDragOffset}px)` : 'none',
                          transition: isAdminDetailDragging ? 'none' : 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
                          pointerEvents: 'none'
                        }}
                      />

                      {/* Chevrons for Fast Navigation */}
                      {displayImages.length > 1 && previewImageIndex > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewImageIndex((prev: any) => Math.max(0, prev - 1));
                          }}
                          style={{
                            position: 'absolute',
                            left: '0.5rem',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            width: '32px',
                            height: '32px',
                            borderRadius: '50%',
                            backgroundColor: 'rgba(0,0,0,0.55)',
                            backdropFilter: 'blur(4px)',
                            color: '#ffffff',
                            border: '1px solid rgba(255,255,255,0.2)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            zIndex: 3
                          }}
                          title="Foto Sebelumnya"
                        >
                          <ChevronLeft size={18} />
                        </button>
                      )}

                      {displayImages.length > 1 && previewImageIndex < displayImages.length - 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewImageIndex((prev: any) => Math.min(displayImages.length - 1, prev + 1));
                          }}
                          style={{
                            position: 'absolute',
                            right: '0.5rem',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            width: '32px',
                            height: '32px',
                            borderRadius: '50%',
                            backgroundColor: 'rgba(0,0,0,0.55)',
                            backdropFilter: 'blur(4px)',
                            color: '#ffffff',
                            border: '1px solid rgba(255,255,255,0.2)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            zIndex: 3
                          }}
                          title="Foto Berikutnya"
                        >
                          <ChevronRight size={18} />
                        </button>
                      )}

                      {/* Image Counter Badge if > 1 images */}
                      {displayImages.length > 1 && (
                        <div style={{
                          position: 'absolute',
                          top: '0.65rem',
                          left: '0.65rem',
                          padding: '0.2rem 0.55rem',
                          borderRadius: '0.4rem',
                          backgroundColor: 'rgba(0, 0, 0, 0.65)',
                          backdropFilter: 'blur(4px)',
                          color: '#ffffff',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          zIndex: 2
                        }}>
                          {previewImageIndex + 1} / {displayImages.length}
                        </div>
                      )}

                      {/* Bottom-Right Zoom & Swipe Hint Badge */}
                      <div style={{
                        position: 'absolute',
                        bottom: '0.65rem',
                        right: '0.65rem',
                        padding: '0.28rem 0.6rem',
                        borderRadius: '0.45rem',
                        backgroundColor: 'rgba(0, 0, 0, 0.75)',
                        backdropFilter: 'blur(4px)',
                        color: '#ffffff',
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
                        zIndex: 2
                      }}>
                        <ZoomIn size={12} />
                        <span>{displayImages.length > 1 ? 'Geser foto atau perbesar' : 'Perbesar'}</span>
                      </div>

                      {prod.is_active === false && (
                        <div style={{
                          position: 'absolute',
                          top: '0.6rem',
                          right: '0.6rem',
                          padding: '0.25rem 0.6rem',
                          borderRadius: '0.4rem',
                          backgroundColor: 'rgba(245, 158, 11, 0.95)',
                          color: '#ffffff',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          zIndex: 2
                        }}>
                          Diarsipkan
                        </div>
                      )}
                    </div>

                    {/* Thumbnail Strip if >1 images */}
                    {displayImages.length > 1 && (
                      <div style={{
                        display: 'flex',
                        gap: '0.4rem',
                        marginTop: '0.65rem',
                        overflowX: 'auto',
                        paddingBottom: '0.25rem'
                      }}>
                        {displayImages.map((imgUrl, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setPreviewImageIndex(idx)}
                            style={{
                              width: '48px',
                              height: '48px',
                              padding: 0,
                              borderRadius: '0.45rem',
                              overflow: 'hidden',
                              border: previewImageIndex === idx ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                              opacity: previewImageIndex === idx ? 1 : 0.65,
                              flexShrink: 0,
                              cursor: 'pointer',
                              backgroundColor: 'transparent'
                            }}
                          >
                            <img src={imgUrl} alt={`Thumbnail ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Core Info Column */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <div>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        {prod.class || 'Kategori Umum'}
                      </span>
                      <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0.25rem 0 0 0', lineHeight: 1.3 }}>
                        {prod.name}
                      </h2>
                      {(pType === 'fauna' || pType === 'plant') && prod.scientific_name && (
                        <span style={{ fontStyle: 'italic', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                          {prod.scientific_name}
                        </span>
                      )}
                    </div>

                    {/* Price */}
                    <div style={{
                      fontSize: '1.65rem',
                      fontWeight: 900,
                      color: 'var(--primary)',
                      letterSpacing: '-0.02em'
                    }}>
                      {formatCatalogPrice(prod.price)}
                    </div>

                    {/* Stock & Availability pill */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.3rem 0.7rem',
                        borderRadius: '0.5rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: 'var(--text-primary)'
                      }}>
                        <Package size={13} style={{ color: 'var(--text-secondary)' }} />
                        <span>
                          {prod.stock !== undefined && prod.stock !== null
                            ? `Stok: ${prod.stock} ${unit}`
                            : (prod.conservation_status || 'Tersedia')}
                        </span>
                      </span>

                      {prod.min_order && Number(prod.min_order) > 1 && (
                        <span style={{
                          padding: '0.3rem 0.7rem',
                          borderRadius: '0.5rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          color: 'var(--text-secondary)'
                        }}>
                          Min. Order: {prod.min_order} {unit}
                        </span>
                      )}
                    </div>

                    {/* CS WhatsApp Channel Indicator */}
                    <div style={{
                      marginTop: '0.25rem',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '0.6rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      fontSize: '0.78rem'
                    }}>
                      <MessageCircle size={15} style={{ color: '#16a34a', flexShrink: 0 }} />
                      <span style={{ color: 'var(--text-secondary)' }}>
                        Kontak WhatsApp: <strong style={{ color: 'var(--text-primary)' }}>{targetWAContact?.label || 'CS Utama'} ({formatPhoneNumber(targetWAContact?.number || storeSettings.whatsapp_number || '-')})</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Unified Specifications Box (Highlight Strip + Structured Rows) */}
                <SharedProductSpecPanel item={prod} variant="tablet-sheet" />

                {/* Description */}
                <div>
                  <h4 style={{ fontSize: '0.92rem', fontWeight: 700, margin: '0 0 0.5rem 0', color: 'var(--text-primary)' }}>
                    Deskripsi Item
                  </h4>
                  <div style={{
                    fontSize: '0.85rem',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.6,
                    padding: '0.85rem 1rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)'
                  }}>
                    {prod.description ? (
                      <FormattedText text={prod.description} />
                    ) : (
                      <span style={{ fontStyle: 'italic', color: 'var(--text-muted)' }}>Belum ada deskripsi rincian untuk item ini.</span>
                    )}
                  </div>
                </div>

                {/* Shipping & Warranty if available */}
                {(shippingCoverage || shippingTerms || warrantyInfo) && (
                  <div>
                    <h4 style={{ fontSize: '0.92rem', fontWeight: 700, margin: '0 0 0.5rem 0', color: 'var(--text-primary)' }}>
                      Ketentuan Pengiriman &amp; Garansi
                    </h4>
                    <div style={{
                      padding: '0.85rem 1rem',
                      borderRadius: '0.65rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.45rem',
                      fontSize: '0.8rem'
                    }}>
                      {shippingCoverage && (
                        <div><strong style={{ color: 'var(--text-primary)' }}>Cakupan Pengiriman:</strong> {shippingCoverage}</div>
                      )}
                      {shippingTerms && (
                        <div><strong style={{ color: 'var(--text-primary)' }}>Ketentuan Pengiriman:</strong> {shippingTerms}</div>
                      )}
                      {warrantyInfo && (
                        <div><strong style={{ color: 'var(--text-primary)' }}>Garansi:</strong> {warrantyInfo}</div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div style={{
                padding: '1rem 1.5rem',
                borderTop: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                {/* Tombol Hapus */}
                <button
                  type="button"
                  id="btn-hapus-dari-preview"
                  data-testid="btn-hapus-dari-preview"
                  onClick={() => {
                    const targetId = prod.id;
                    handleCloseProductDetail();
                    handleDeleteProduct(targetId);
                  }}
                  style={{
                    minHeight: '44px',
                    padding: '0.55rem 1.15rem',
                    borderRadius: '0.65rem',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    backgroundColor: 'rgba(239, 68, 68, 0.08)',
                    color: '#ef4444',
                    fontWeight: 700,
                    fontSize: '0.86rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                  title="Hapus item ini dari katalog"
                >
                  <Trash2 size={16} />
                  <span>Hapus</span>
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  {/* Tombol Tutup */}
                  <button
                    type="button"
                    id="btn-tutup-detail-preview"
                    data-testid="btn-tutup-detail-preview"
                    onClick={handleCloseProductDetail}
                    style={{
                      minHeight: '44px',
                      padding: '0.55rem 1.25rem',
                      borderRadius: '0.65rem',
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--text-secondary)',
                      border: '1px solid var(--border-light)',
                      fontWeight: 600,
                      fontSize: '0.86rem',
                      cursor: 'pointer'
                    }}
                  >
                    Tutup
                  </button>

                  {/* Tombol Arsipkan / Aktifkan */}
                  <button
                    type="button"
                    id="btn-arsip-dari-preview"
                    data-testid="btn-arsip-dari-preview"
                    disabled={storeSettings?.is_paused}
                    onClick={() => {
                      const curActive = prod.is_active !== false;
                      openArchiveConfirmModal(prod, !curActive);
                    }}
                    style={{
                      minHeight: '44px',
                      padding: '0.55rem 1.25rem',
                      borderRadius: '0.65rem',
                      backgroundColor: prod.is_active !== false ? 'rgba(245, 158, 11, 0.1)' : 'rgba(16, 185, 129, 0.1)',
                      color: prod.is_active !== false ? '#d97706' : '#10b981',
                      border: `1px solid ${prod.is_active !== false ? 'rgba(245, 158, 11, 0.35)' : 'rgba(16, 185, 129, 0.35)'}`,
                      fontWeight: 700,
                      fontSize: '0.86rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      cursor: storeSettings?.is_paused ? 'not-allowed' : 'pointer',
                      opacity: storeSettings?.is_paused ? 0.5 : 1,
                      transition: 'all 0.15s ease'
                    }}
                    title={storeSettings?.is_paused ? 'Toko sedang dibekukan sementara' : (prod.is_active !== false ? 'Arsipkan produk ini dari katalog' : 'Aktifkan kembali produk ini ke katalog')}
                  >
                    {prod.is_active !== false ? (
                      <>
                        <Archive size={16} />
                        <span>Arsipkan</span>
                      </>
                    ) : (
                      <>
                        <Eye size={16} />
                        <span>Aktifkan</span>
                      </>
                    )}
                  </button>

                  {/* Tombol Edit Data */}
                  <button
                    type="button"
                    id="btn-edit-dari-preview"
                    data-testid="btn-edit-dari-preview"
                    onClick={() => {
                      handleCloseProductDetail();
                      handleSelectProduct(prod);
                    }}
                    style={{
                      minHeight: '44px',
                      padding: '0.55rem 1.5rem',
                      borderRadius: '0.65rem',
                      backgroundColor: 'var(--primary)',
                      color: 'var(--on-primary, #ffffff)',
                      border: 'none',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      cursor: 'pointer',
                      boxShadow: '0 4px 14px rgba(0, 0, 0, 0.15)',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Edit3 size={16} />
                    <span>Edit Data</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
      {previewProduct && (
        <TabletImageLightbox
          isOpen={showPreviewLightbox}
          images={(() => {
            const prod = previewProduct;
            const list: string[] = [];
            if (prod.image_url) list.push(prod.image_url);
            if (Array.isArray(prod.gallery_images)) {
              prod.gallery_images.forEach((img: string) => {
                if (img && !list.includes(img)) list.push(img);
              });
            }
            if (Array.isArray(prod.detailed_info?.images)) {
              prod.detailed_info.images.forEach((img: string) => {
                if (img && !list.includes(img)) list.push(img);
              });
            }
            return list.length > 0 ? list : [DEFAULT_PRODUCT_PLACEHOLDER];
          })()}
          initialIndex={previewImageIndex}
          productName={previewProduct.name}
          onClose={() => setShowPreviewLightbox(false)}
        />
      )}
      {archiveConfirmModal && (() => {
        const item = archiveConfirmModal.item;
        const targetActive = archiveConfirmModal.targetActive;
        const maxActive = quota?.max_items ?? 15;
        const currentActive = quota?.active_items_count ?? products.filter((p: any) => p.is_active !== false).length;
        const isQuotaExceeded = targetActive && maxActive !== -1 && currentActive >= maxActive;

        return (
          <div
            className="modal-overlay"
            onClick={() => setArchiveConfirmModal(null)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              backgroundColor: 'rgba(0, 0, 0, 0.75)',
              backdropFilter: 'blur(4px)',
              WebkitBackdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1rem'
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Konfirmasi Arsip Item Katalog"
              data-detail-context="admin"
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: '460px',
                width: '92%',
                padding: '1.75rem',
                borderRadius: '1.25rem',
                border: targetActive ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(245, 158, 11, 0.3)',
                backgroundColor: 'var(--bg-card)',
                position: 'relative',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.85)'
              }}
            >
              <button
                type="button"
                aria-label="Tutup dialog arsip item"
                onClick={() => setArchiveConfirmModal(null)}
                style={{
                  position: 'absolute',
                  top: '1rem',
                  right: '1rem',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%'
                }}
              >
                <X size={18} />
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '1.1rem' }}>
                <div style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  backgroundColor: isQuotaExceeded ? 'rgba(239, 68, 68, 0.12)' : (targetActive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)'),
                  color: isQuotaExceeded ? '#ef4444' : (targetActive ? '#10b981' : '#f59e0b')
                }}>
                  {isQuotaExceeded ? <AlertTriangle size={24} /> : (targetActive ? <CheckCircle2 size={24} /> : <Archive size={24} />)}
                </div>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                    {isQuotaExceeded 
                      ? 'Kuota Item Aktif Penuh'
                      : (targetActive ? 'Aktifkan Item ke Katalog?' : 'Arsipkan Item Ini?')}
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    {item.name}
                  </span>
                </div>
              </div>

              {isQuotaExceeded ? (
                <div style={{
                  padding: '0.85rem 1rem',
                  borderRadius: '0.65rem',
                  backgroundColor: 'rgba(239, 68, 68, 0.08)',
                  border: '1px solid rgba(239, 68, 68, 0.25)',
                  fontSize: '0.8rem',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.5,
                  marginBottom: '1.35rem'
                }}>
                  Batas item katalog aktif untuk paket <strong>{quota?.plan?.name || 'Anda'}</strong> ({maxActive} item) telah tercapai ({currentActive}/{maxActive} item aktif). Silakan upgrade ke paket Pro atau arsipkan item lain untuk mengaktifkan item ini.
                </div>
              ) : (
                <div style={{
                  padding: '0.85rem 1rem',
                  borderRadius: '0.65rem',
                  backgroundColor: targetActive ? 'rgba(16, 185, 129, 0.05)' : 'rgba(245, 158, 11, 0.05)',
                  border: targetActive ? '1px solid rgba(16, 185, 129, 0.2)' : '1px solid rgba(245, 158, 11, 0.2)',
                  fontSize: '0.8rem',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.5,
                  marginBottom: '1.35rem'
                }}>
                  {targetActive
                    ? 'Item ini akan kembali ditampilkan di etalase publik dan dapat dilihat maupun dipesan oleh calon pembeli.'
                    : 'Item ini akan disembunyikan dari etalase toko tanpa menghapus data produk atau foto yang tersimpan.'}
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.65rem' }}>
                <button
                  type="button"
                  onClick={() => setArchiveConfirmModal(null)}
                  style={{
                    minHeight: '44px',
                    padding: '0.5rem 1.15rem',
                    borderRadius: '0.55rem',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'var(--bg-deep)',
                    color: 'var(--text-secondary)',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer'
                  }}
                >
                  Batal
                </button>

                {isQuotaExceeded ? (
                  <button
                    type="button"
                    onClick={() => {
                      setArchiveConfirmModal(null);
                      setIsSubModalOpen(true);
                    }}
                    style={{
                      minHeight: '44px',
                      padding: '0.5rem 1.25rem',
                      borderRadius: '0.55rem',
                      border: 'none',
                      backgroundColor: 'var(--primary)',
                      color: 'var(--on-primary, #ffffff)',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <Sparkles size={14} style={{ flexShrink: 0 }} />
                    <span>Upgrade Paket</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleConfirmArchiveToggle}
                    style={{
                      minHeight: '44px',
                      padding: '0.5rem 1.25rem',
                      borderRadius: '0.55rem',
                      border: 'none',
                      backgroundColor: targetActive ? '#047857' : '#b45309',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer'
                    }}
                  >
                    {targetActive ? 'Ya, Aktifkan' : 'Ya, Arsipkan'}
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
};

export default TabletProductPreviewModal;
