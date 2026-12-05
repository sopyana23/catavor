import React from 'react';
import { buildPublicStorePath } from '../../../shared/custom-domain/hostContext';
import { getCatalogReportReasons } from '../../../shared/reporting/reportReasons';
import { AdSenseUnit } from '../components/AdSenseUnit';
import { ProductDescriptionView, ProductImportantInfoSection } from '../components/ProductDetailSections';
import { VideoPlayerEmbed } from '../components/VideoEmbed';
import { buildWALink, isNonEmptyValue, type ItemCategoryType, resolveProductWAContact } from '../constants/catalogDomainConstants';
import { smartBack } from '../utils/navigation';
import { getItemActionConfig } from '../utils/storefrontOrderHelpers';
import { Archive, ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Edit3, ExternalLink, Eye, Flag, FolderTree, Image, MoreVertical, Share2, Sparkles, Tag, Trash2, ZoomIn } from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopProductDetailViewProps {
  activeImageIndex: any;
  detailActionDropdownRef: any;
  fetchDetails: any;
  formatRupiah: any;
  getCatalogItemUnit: any;
  getRecommendations: any;
  getStoreSlug: () => string | null;
  handleCloseDetail: any;
  handleShareItem: any;
  isPublicPreviewMode: any;
  isStoreOwner: any;
  isStoreSuspended: any;
  openArchiveConfirmModal: any;
  openEditModal: (item: any) => any;
  platformSettings: any;
  renderStoreOwnerPreviewBar: any;
  selectedFauna: any;
  setActiveImageIndex: FlexibleSetter;
  setAdminTab: FlexibleSetter;
  setItemToDelete: FlexibleSetter;
  setLightboxIndex: FlexibleSetter;
  setMasterCategoryContextTab: FlexibleSetter;
  setPurchaseQty: FlexibleSetter;
  setReportEmail: FlexibleSetter;
  setReportModalData: FlexibleSetter;
  setReportNotes: FlexibleSetter;
  setReportReason: FlexibleSetter;
  setShowDetailActionDropdown: FlexibleSetter;
  setShowLightbox: FlexibleSetter;
  setShowMarketplacesSubMenu: FlexibleSetter;
  setShowPurchaseOptions: FlexibleSetter;
  setShowSubscriptionModal: FlexibleSetter;
  settings: any;
  showDetailActionDropdown: any;
  showToast: (message: string, type?: 'success' | 'error' | 'info', actionLabel?: string, onAction?: () => void) => void;
  storeSlug: any;
  storeWAContacts: any[];
  trackAnalytics: any;
  view: any;
}

export const DesktopProductDetailView: React.FC<DesktopProductDetailViewProps> = ({
  activeImageIndex,
  detailActionDropdownRef,
  fetchDetails,
  formatRupiah,
  getCatalogItemUnit,
  getRecommendations,
  getStoreSlug,
  handleCloseDetail,
  handleShareItem,
  isPublicPreviewMode,
  isStoreOwner,
  isStoreSuspended,
  openArchiveConfirmModal,
  openEditModal,
  platformSettings,
  renderStoreOwnerPreviewBar,
  selectedFauna,
  setActiveImageIndex,
  setAdminTab,
  setItemToDelete,
  setLightboxIndex,
  setMasterCategoryContextTab,
  setPurchaseQty,
  setReportEmail,
  setReportModalData,
  setReportNotes,
  setReportReason,
  setShowDetailActionDropdown,
  setShowLightbox,
  setShowMarketplacesSubMenu,
  setShowPurchaseOptions,
  setShowSubscriptionModal,
  settings,
  showDetailActionDropdown,
  showToast,
  storeSlug,
  storeWAContacts,
  trackAnalytics,
  view
}) => {
  return (
    (
          /* ==========================================================
             FULL-PAGE DESKTOP DETAIL VIEW (CUSTOM ONLINE SHOP AESTHETICS)
             ========================================================== */
          <div className="animate-fade-in" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-card)' }}>
            {/* Persistent Preview Banner for Public Storefront Detail View */}
            {renderStoreOwnerPreviewBar({ isDetail: true })}
            {/* Header */}
            <div style={{
              position: 'sticky',
              top: isPublicPreviewMode ? '41px' : 0,
              backgroundColor: 'var(--bg-card)',
              borderBottom: '1px solid var(--border-light)',
              padding: '1rem 2rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              zIndex: 100
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                <button 
                  onClick={() => {
                    const slug = storeSlug || getStoreSlug() || '';
                    smartBack(() => {
                      handleCloseDetail();
                      if (view === 'admin') {
                        if (slug) window.history.replaceState({}, '', `/${slug}/admin/items`);
                        else window.history.replaceState({}, '', '/admin');
                      } else {
                        if (slug) window.history.replaceState({}, '', buildPublicStorePath(slug));
                        else window.history.replaceState({}, '', '/');
                      }
                    });
                  }}
                  style={{
                    width: '36px',
                    height: '36px',
                    background: 'var(--bg-card-hover)',
                    border: '1px solid var(--border-light)',
                    borderRadius: '10px',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.2s ease',
                    flexShrink: 0
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--primary)'; e.currentTarget.style.borderColor = 'var(--border-focus)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.borderColor = 'var(--border-light)'; }}
                  title="Kembali ke Katalog"
                >
                  <ArrowLeft size={18} />
                </button>
                <nav style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.88rem' }}>
                  <span 
                    onClick={() => {
                      const slug = storeSlug || getStoreSlug() || '';
                      smartBack(() => {
                        handleCloseDetail();
                        if (view === 'admin') {
                          if (slug) window.history.replaceState({}, '', `/${slug}/admin/items`);
                          else window.history.replaceState({}, '', '/admin');
                        } else {
                          if (slug) window.history.replaceState({}, '', buildPublicStorePath(slug));
                          else window.history.replaceState({}, '', '/');
                        }
                      });
                    }}
                    style={{ color: 'var(--text-secondary)', cursor: 'pointer', fontWeight: 600 }}
                    title="Ke Katalog Utama"
                  >
                  Katalog
                </span>
                <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
                <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                  {selectedFauna.class ? selectedFauna.class.toUpperCase() : 'PRODUK'}
                </span>
                <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
                <span style={{ color: 'var(--primary)', fontWeight: 800, maxWidth: '340px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {selectedFauna.name}
                </span>
              </nav>
            </div>

            {/* Desktop Action Popover Menu */}
            <div style={{ position: 'relative' }} ref={detailActionDropdownRef}>
                <button
                  type="button"
                  onClick={() => setShowDetailActionDropdown(prev => !prev)}
                style={{
                  width: '36px',
                  height: '36px',
                  background: showDetailActionDropdown ? 'var(--primary-glow)' : 'var(--bg-card-hover)',
                  border: showDetailActionDropdown ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                  borderRadius: '10px',
                  color: showDetailActionDropdown ? 'var(--primary)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.2s ease',
                  boxShadow: showDetailActionDropdown ? '0 0 10px var(--primary-glow)' : 'none'
                }}
                onMouseEnter={e => {
                  if (!showDetailActionDropdown) {
                    e.currentTarget.style.borderColor = 'var(--border-focus)';
                    e.currentTarget.style.color = 'var(--primary)';
                  }
                }}
                onMouseLeave={e => {
                  if (!showDetailActionDropdown) {
                    e.currentTarget.style.borderColor = 'var(--border-light)';
                    e.currentTarget.style.color = 'var(--text-secondary)';
                  }
                }}
                title="Opsi & Aksi Produk"
              >
                <MoreVertical size={18} />
              </button>

              {showDetailActionDropdown && (() => {
                const isInAdminContext = view === 'admin' || window.location.pathname.toLowerCase().includes('/admin');
                const canManageItem = Boolean(view === 'admin' || isStoreOwner);

                return (
                  <div
                    className="animate-scale-up"
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 8px)',
                      right: 0,
                      width: '230px',
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border-light)',
                      borderRadius: '12px',
                      boxShadow: '0 12px 30px -4px rgba(0, 0, 0, 0.12), 0 4px 10px -2px rgba(0, 0, 0, 0.04)',
                      zIndex: 150,
                      padding: '0.45rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '2px',
                      backdropFilter: 'blur(20px)'
                    }}
                  >
                    {/* Status header mini (HANYA DITAMPILKAN DI KONTEKS PENGELOLA/ADMIN MERCHANT) */}
                    {(canManageItem || isInAdminContext) && (
                      <div style={{
                        padding: '0.5rem 0.75rem 0.4rem',
                        borderBottom: '1px solid var(--border-light)',
                        marginBottom: '0.25rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between'
                      }}>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600, letterSpacing: '0.02em' }}>STATUS KATALOG</span>
                        <span style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '0.15rem 0.45rem',
                          borderRadius: '4px',
                          backgroundColor: (selectedFauna as any).is_active !== false ? 'rgba(34, 197, 94, 0.12)' : 'rgba(148, 163, 184, 0.15)',
                          color: (selectedFauna as any).is_active !== false ? '#16a34a' : 'var(--text-secondary)',
                          border: `1px solid ${(selectedFauna as any).is_active !== false ? 'rgba(34, 197, 94, 0.3)' : 'rgba(148, 163, 184, 0.3)'}`
                        }}>
                          {(selectedFauna as any).is_active !== false ? 'Aktif' : 'Diarsipkan'}
                        </span>
                      </div>
                    )}

                    {/* Option 1: Salin Tautan Produk (Universal) */}
                    <button
                      type="button"
                      onClick={() => {
                        setShowDetailActionDropdown(false);
                        handleShareItem(selectedFauna);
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
                      onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)'; e.currentTarget.style.color = 'var(--primary)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                    >
                      <Share2 size={15} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                      <span>Salin Tautan Produk</span>
                    </button>

                    {/* Option 2: Buka Tampilan Publik (HANYA MUNCUL DI CONTEXT ADMIN MERCHANT) */}
                    {isInAdminContext && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowDetailActionDropdown(false);
                          const targetUrl = `${window.location.origin}/${storeSlug || ''}?item=${selectedFauna.id}`;
                          window.open(targetUrl, '_blank', 'noopener,noreferrer');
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
                        onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)'; e.currentTarget.style.color = 'var(--primary)'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                      >
                        <ExternalLink size={15} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                        <span>Buka Tampilan Publik</span>
                      </button>
                    )}

                    {/* Option (Admin / Owner): Kelola Kategori */}
                    {canManageItem && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowDetailActionDropdown(false);
                          handleCloseDetail();
                          setAdminTab("categories");
                          setMasterCategoryContextTab((selectedFauna.product_type || "physical") as ItemCategoryType);
                          const slug = storeSlug || getStoreSlug() || "";
                          if (slug) window.history.pushState({}, "", `/${slug}/admin/categories`);
                        }}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.65rem",
                          width: "100%",
                          padding: "0.55rem 0.75rem",
                          fontSize: "0.84rem",
                          fontWeight: 500,
                          color: "var(--text-primary)",
                          background: "none",
                          border: "none",
                          borderRadius: "0.45rem",
                          cursor: "pointer",
                          textAlign: "left",
                          transition: "all 0.15s ease"
                        }}
                        onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = "var(--bg-card-hover)"; e.currentTarget.style.color = "var(--primary)"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "transparent"; e.currentTarget.style.color = "var(--text-primary)"; }}
                      >
                        <FolderTree size={15} style={{ color: "var(--primary)", flexShrink: 0 }} />
                        <span>Kelola Kategori Etalase</span>
                      </button>
                    )}

                    {/* Option 5 (Admin / Owner): Hapus Produk */}
                    {canManageItem && (
                      <>
                        <div style={{ height: '1px', backgroundColor: 'var(--border-light)', margin: '0.2rem 0' }} />
                        <button
                          type="button"
                          disabled={settings.dormancy_status === 'suspended' || settings.is_suspended}
                          onClick={() => {
                            setShowDetailActionDropdown(false);
                            if (settings.dormancy_status === 'suspended' || settings.is_suspended) return;
                            setItemToDelete(selectedFauna);
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.65rem',
                            width: '100%',
                            padding: '0.55rem 0.75rem',
                            fontSize: '0.84rem',
                            fontWeight: 500,
                            color: '#ef4444',
                            background: 'none',
                            border: 'none',
                            borderRadius: '0.45rem',
                            cursor: (settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'not-allowed' : 'pointer',
                            textAlign: 'left',
                            opacity: (settings.dormancy_status === 'suspended' || settings.is_suspended) ? 0.5 : 1,
                            transition: 'all 0.15s ease'
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                        >
                          <Trash2 size={15} style={{ color: '#ef4444', flexShrink: 0 }} />
                          <span>Hapus Item</span>
                        </button>
                      </>
                    )}

                    {/* Option Public: Laporkan Produk */}
                    {!canManageItem && !isInAdminContext && (
                      <>
                        <div style={{ height: '1px', backgroundColor: 'var(--border-light)', margin: '0.2rem 0' }} />
                        <button
                          type="button"
                          onClick={() => {
                            setShowDetailActionDropdown(false);
                            const initialReasons = getCatalogReportReasons('item', selectedFauna);
                            setReportReason(initialReasons[0]?.id || 'other');
                            setReportNotes('');
                            setReportEmail('');
                            setReportModalData({ type: 'item', item: selectedFauna });
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.65rem',
                            width: '100%',
                            padding: '0.55rem 0.75rem',
                            fontSize: '0.84rem',
                            fontWeight: 500,
                            color: '#ef4444',
                            background: 'none',
                            border: 'none',
                            borderRadius: '0.45rem',
                            cursor: 'pointer',
                            textAlign: 'left',
                            transition: 'all 0.15s ease'
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                        >
                          <Flag size={15} style={{ color: '#ef4444', flexShrink: 0 }} />
                          <span>Laporkan Item Ini</span>
                        </button>
                      </>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Scrollable Content */}
          <div style={{ flex: 1, padding: '2rem', paddingBottom: '120px', maxWidth: '1200px', width: '100%', margin: '0 auto' }}>
            {/* Visual Archive Banner if item is archived */}
            {(selectedFauna as any).is_active === false && (
              <div 
                className="animate-fade-in"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  padding: '0.85rem 1.25rem',
                  borderRadius: '0.85rem',
                  backgroundColor: 'rgba(217, 119, 6, 0.12)',
                  border: '1px solid rgba(217, 119, 6, 0.35)',
                  marginBottom: '1.5rem',
                  color: '#f59e0b',
                  boxShadow: '0 4px 14px rgba(217, 119, 6, 0.08)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.88rem' }}>
                  <div style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(217, 119, 6, 0.2)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    <Archive size={17} style={{ color: '#f59e0b' }} />
                  </div>
                  <div>
                    <strong style={{ color: '#fbbf24', fontSize: '0.92rem' }}>Item Ini Berstatus Diarsipkan:</strong>
                    <span style={{ color: 'var(--text-secondary)', marginLeft: '0.35rem' }}>
                      Item ini disembunyikan dari etalase toko publik dan tidak dapat diakses pembeli umum.
                    </span>
                  </div>
                </div>
                {(view === 'admin' || isStoreOwner) && (
                  <button
                    type="button"
                    onClick={() => openArchiveConfirmModal(selectedFauna, true)}
                    style={{
                      padding: '0.45rem 1rem',
                      borderRadius: '0.5rem',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      backgroundColor: '#f59e0b',
                      color: '#0f172a',
                      border: 'none',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      flexShrink: 0,
                      boxShadow: '0 2px 8px rgba(245, 158, 11, 0.3)',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Eye size={13} strokeWidth={2.5} />
                    <span>Aktifkan Kembali</span>
                  </button>
                )}
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '3rem', alignItems: 'start' }}>
              
              {/* Left Column: Media & Gallery (Floating Sticky - Amazon Style) */}
              <div style={{ position: 'sticky', top: '84px', alignSelf: 'start', zIndex: 20 }}>
                {(() => {
                  const galleryImages: string[] = (selectedFauna.detailed_info?.images && Array.isArray(selectedFauna.detailed_info.images) && selectedFauna.detailed_info.images.length > 0)
                    ? selectedFauna.detailed_info.images
                    : (selectedFauna.image_url ? [selectedFauna.image_url] : []);
                  const totalGalleryImages = galleryImages.length;
                  const currentImgIdx = Math.min(activeImageIndex, Math.max(0, totalGalleryImages - 1));
                  const currentImageSrc = galleryImages[currentImgIdx] || selectedFauna.image_url || 'https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?auto=format&fit=crop&w=600&q=80';

                  return (
                    <div>
                      {/* Main Hero Container */}
                      <div 
                        style={{ 
                          position: 'relative', 
                          borderRadius: '1.25rem', 
                          overflow: 'hidden', 
                          border: '1px solid var(--border-light)',
                          background: 'var(--bg-deep, #0f172a)',
                          boxShadow: '0 12px 32px -4px rgba(0, 0, 0, 0.16), 0 4px 12px rgba(0, 0, 0, 0.08)'
                        }}
                      >
                        <img 
                          src={currentImageSrc} 
                          alt={selectedFauna.name} 
                          style={{ 
                            width: '100%', 
                            height: 'min(460px, calc(100vh - 250px))', 
                            minHeight: '320px',
                            objectFit: 'cover', 
                            display: 'block',
                            cursor: 'zoom-in',
                            transition: 'transform 0.35s ease'
                          }} 
                          onClick={() => {
                            setLightboxIndex(currentImgIdx);
                            setShowLightbox(true);
                          }}
                          onError={(e) => {
                            e.currentTarget.src = 'https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?auto=format&fit=crop&w=600&q=80';
                          }}
                        />

                        {/* Floating Prev Arrow Button */}
                        {totalGalleryImages > 1 && (
                          <button
                            type="button"
                            aria-label="Foto Sebelumnya"
                            onClick={(e) => {
                              e.stopPropagation();
                              const nextIdx = (currentImgIdx - 1 + totalGalleryImages) % totalGalleryImages;
                              setActiveImageIndex(nextIdx);
                              const track = document.getElementById('desktop-gallery-thumbnails-track');
                              if (track && track.children[nextIdx]) {
                                const thumb = track.children[nextIdx] as HTMLElement;
                                const scrollTarget = thumb.offsetLeft - (track.clientWidth - thumb.clientWidth) / 2;
                                track.scrollTo({ left: scrollTarget, behavior: 'smooth' });
                              }
                            }}
                            style={{
                              position: 'absolute',
                              left: '0.85rem',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              width: '38px',
                              height: '38px',
                              borderRadius: '50%',
                              background: 'rgba(15, 23, 42, 0.72)',
                              backdropFilter: 'blur(8px)',
                              border: '1px solid rgba(255, 255, 255, 0.2)',
                              color: '#ffffff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              boxShadow: '0 4px 14px rgba(0, 0, 0, 0.35)',
                              transition: 'transform 0.2s ease, background 0.2s ease',
                              zIndex: 5
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.transform = 'translateY(-50%) scale(1.1)';
                              e.currentTarget.style.background = 'rgba(15, 23, 42, 0.9)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.transform = 'translateY(-50%) scale(1)';
                              e.currentTarget.style.background = 'rgba(15, 23, 42, 0.72)';
                            }}
                          >
                            <ChevronLeft size={20} />
                          </button>
                        )}

                        {/* Floating Next Arrow Button */}
                        {totalGalleryImages > 1 && (
                          <button
                            type="button"
                            aria-label="Foto Selanjutnya"
                            onClick={(e) => {
                              e.stopPropagation();
                              const nextIdx = (currentImgIdx + 1) % totalGalleryImages;
                              setActiveImageIndex(nextIdx);
                              const track = document.getElementById('desktop-gallery-thumbnails-track');
                              if (track && track.children[nextIdx]) {
                                const thumb = track.children[nextIdx] as HTMLElement;
                                const scrollTarget = thumb.offsetLeft - (track.clientWidth - thumb.clientWidth) / 2;
                                track.scrollTo({ left: scrollTarget, behavior: 'smooth' });
                              }
                            }}
                            style={{
                              position: 'absolute',
                              right: '0.85rem',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              width: '38px',
                              height: '38px',
                              borderRadius: '50%',
                              background: 'rgba(15, 23, 42, 0.72)',
                              backdropFilter: 'blur(8px)',
                              border: '1px solid rgba(255, 255, 255, 0.2)',
                              color: '#ffffff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              boxShadow: '0 4px 14px rgba(0, 0, 0, 0.35)',
                              transition: 'transform 0.2s ease, background 0.2s ease',
                              zIndex: 5
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.transform = 'translateY(-50%) scale(1.1)';
                              e.currentTarget.style.background = 'rgba(15, 23, 42, 0.9)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.transform = 'translateY(-50%) scale(1)';
                              e.currentTarget.style.background = 'rgba(15, 23, 42, 0.72)';
                            }}
                          >
                            <ChevronRight size={20} />
                          </button>
                        )}

                        {/* Floating Pill Counter */}
                        {totalGalleryImages > 1 && (
                          <div
                            style={{
                              position: 'absolute',
                              top: '0.85rem',
                              right: '0.85rem',
                              background: 'rgba(15, 23, 42, 0.75)',
                              backdropFilter: 'blur(8px)',
                              color: '#ffffff',
                              padding: '0.3rem 0.75rem',
                              borderRadius: '9999px',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              letterSpacing: '0.03em',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                              border: '1px solid rgba(255, 255, 255, 0.18)',
                              boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                              pointerEvents: 'none',
                              zIndex: 5
                            }}
                          >
                            <Image size={13} style={{ opacity: 0.9 }} />
                            <span>{currentImgIdx + 1} / {totalGalleryImages}</span>
                          </div>
                        )}

                        {/* Floating Zoom Hint (Bottom-Left) */}
                        <div
                          style={{
                            position: 'absolute',
                            bottom: '0.85rem',
                            left: '0.85rem',
                            background: 'rgba(15, 23, 42, 0.65)',
                            backdropFilter: 'blur(8px)',
                            color: 'rgba(255, 255, 255, 0.9)',
                            padding: '0.3rem 0.65rem',
                            borderRadius: '8px',
                            fontSize: '0.74rem',
                            fontWeight: 500,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            border: '1px solid rgba(255, 255, 255, 0.15)',
                            pointerEvents: 'none',
                            zIndex: 5
                          }}
                        >
                          <ZoomIn size={13} />
                          <span>Perbesar Foto</span>
                        </div>
                      </div>

                      {/* Smooth Horizontal Thumbnails Slider Track */}
                      {totalGalleryImages > 1 && (
                        <div style={{ marginTop: '0.85rem' }}>
                          <div 
                            id="desktop-gallery-thumbnails-track"
                            className="gallery-thumbnails-track"
                            onWheel={(e) => {
                              if (e.deltaY !== 0) {
                                e.currentTarget.scrollLeft += e.deltaY;
                              }
                            }}
                            style={{ 
                              display: 'flex', 
                              gap: '0.65rem', 
                              overflowX: 'auto', 
                              padding: '4px 2px 10px 2px',
                              alignItems: 'center'
                            }}
                          >
                            {galleryImages.map((imgUrl: string, idx: number) => {
                              const isActive = currentImgIdx === idx;
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => {
                                    setActiveImageIndex(idx);
                                    const track = document.getElementById('desktop-gallery-thumbnails-track');
                                    if (track && track.children[idx]) {
                                      const thumb = track.children[idx] as HTMLElement;
                                      const scrollTarget = thumb.offsetLeft - (track.clientWidth - thumb.clientWidth) / 2;
                                      track.scrollTo({ left: scrollTarget, behavior: 'smooth' });
                                    }
                                  }}
                                  style={{
                                    position: 'relative',
                                    padding: 0,
                                    margin: 0,
                                    background: 'transparent',
                                    border: 'none',
                                    cursor: 'pointer',
                                    flexShrink: 0,
                                    borderRadius: '0.65rem',
                                    outline: 'none',
                                    transition: 'transform 0.2s ease, opacity 0.2s ease'
                                  }}
                                >
                                  <img 
                                    src={imgUrl} 
                                    alt={`Foto ${idx + 1}`} 
                                    style={{
                                      width: '62px',
                                      height: '62px',
                                      objectFit: 'cover',
                                      borderRadius: '0.65rem',
                                      display: 'block',
                                      border: isActive ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                                      boxShadow: isActive ? '0 0 0 2px var(--primary-glow, rgba(99, 102, 241, 0.3)), 0 4px 10px rgba(0,0,0,0.18)' : 'none',
                                      opacity: isActive ? 1 : 0.72,
                                      transform: isActive ? 'scale(1.04)' : 'scale(1)',
                                      transition: 'all 0.2s ease'
                                    }} 
                                    onError={(e) => { e.currentTarget.src = 'https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?auto=format&fit=crop&w=600&q=80'; }}
                                  />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Right Column: Info details */}
              <div>
                <div style={{ fontSize: '2.25rem', fontWeight: 800, color: 'var(--primary)', marginBottom: '0.5rem' }}>
                  {formatRupiah(selectedFauna.price)}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.85rem' }}>
                  {/* Status Ketersediaan Badge */}
                  {selectedFauna.conservation_status && (
                    <span style={{
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      padding: '0.25rem 0.65rem',
                      borderRadius: '6px',
                      backgroundColor: selectedFauna.conservation_status === 'Habis Terjual'
                        ? 'rgba(239, 68, 68, 0.15)'
                        : selectedFauna.conservation_status === 'Pre-Order'
                        ? 'rgba(245, 158, 11, 0.15)'
                        : selectedFauna.conservation_status === 'Koleksi / Display'
                        ? 'rgba(168, 85, 247, 0.15)'
                        : 'rgba(34, 197, 94, 0.15)',
                      color: selectedFauna.conservation_status === 'Habis Terjual'
                        ? '#ef4444'
                        : selectedFauna.conservation_status === 'Pre-Order'
                        ? '#f59e0b'
                        : selectedFauna.conservation_status === 'Koleksi / Display'
                        ? '#c084fc'
                        : '#22c55e',
                      border: `1px solid ${selectedFauna.conservation_status === 'Habis Terjual'
                        ? 'rgba(239, 68, 68, 0.35)'
                        : selectedFauna.conservation_status === 'Pre-Order'
                        ? 'rgba(245, 158, 11, 0.35)'
                        : selectedFauna.conservation_status === 'Koleksi / Display'
                        ? 'rgba(168, 85, 247, 0.35)'
                        : 'rgba(34, 197, 94, 0.35)'}`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}>
                      <span style={{
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        backgroundColor: selectedFauna.conservation_status === 'Habis Terjual'
                          ? '#ef4444'
                          : selectedFauna.conservation_status === 'Pre-Order'
                          ? '#f59e0b'
                          : selectedFauna.conservation_status === 'Koleksi / Display'
                          ? '#c084fc'
                          : '#22c55e'
                      }} />
                      {selectedFauna.conservation_status}
                    </span>
                  )}

                  {/* Status Arsip Badge */}
                  {(selectedFauna as any).is_active === false && (
                    <span style={{
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      padding: '0.25rem 0.65rem',
                      borderRadius: '6px',
                      backgroundColor: 'rgba(245, 158, 11, 0.15)',
                      color: '#f59e0b',
                      border: '1px solid rgba(245, 158, 11, 0.35)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem'
                    }}>
                      <Archive size={12} strokeWidth={2.4} />
                      Diarsipkan
                    </span>
                  )}

                  {selectedFauna.product_type === 'property' && selectedFauna.attributes?.transaction_type && (
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, padding: '0.25rem 0.65rem', borderRadius: '6px', background: 'rgba(2, 132, 199, 0.15)', color: '#38bdf8', border: '1px solid rgba(2, 132, 199, 0.3)' }}>
                      {selectedFauna.attributes.transaction_type}
                    </span>
                  )}
                  {selectedFauna.product_type === 'food' && selectedFauna.attributes?.halal_status && (
                    <span style={{
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      padding: '0.25rem 0.65rem',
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
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, padding: '0.25rem 0.65rem', borderRadius: '6px', background: 'rgba(37, 99, 235, 0.15)', color: '#60a5fa', border: '1px solid rgba(37, 99, 235, 0.3)' }}>
                      {selectedFauna.product_type === 'food' ? 'Min. Pesanan' : 'Min. Beli'}: {selectedFauna.min_order || selectedFauna.attributes?.min_order} {getCatalogItemUnit(selectedFauna)}
                    </span>
                  )}
                  {selectedFauna.product_type !== 'property' && ((selectedFauna.max_order && selectedFauna.max_order > 0) || (selectedFauna.attributes?.max_order && selectedFauna.attributes.max_order > 0)) && (
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, padding: '0.25rem 0.65rem', borderRadius: '6px', background: 'var(--primary-glow)', color: 'var(--primary)', border: '1px solid var(--border-light)' }}>
                      {selectedFauna.product_type === 'food' ? 'Maks. Pesanan' : (selectedFauna.product_type === 'service' ? 'Maks. Pemesanan' : 'Maks. Beli')}: {selectedFauna.max_order || selectedFauna.attributes?.max_order} {getCatalogItemUnit(selectedFauna)}
                    </span>
                  )}
                </div>
                
                <h2 style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2, marginBottom: '0.5rem' }}>
                  {selectedFauna.name}
                </h2>
                
                {(selectedFauna.product_type === 'fauna' || selectedFauna.product_type === 'plant') && isNonEmptyValue(selectedFauna.scientific_name) && (
                  <div style={{ fontStyle: 'italic', fontSize: '1rem', color: 'var(--primary)', marginBottom: '1.25rem' }}>
                    {selectedFauna.scientific_name}
                  </div>
                )}

                <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", flexWrap: "wrap", marginBottom: "1.25rem" }}>
                  <span style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>Kategori:</span>
                  <span style={{
                    color: "var(--text-primary)",
                    fontWeight: 700,
                    fontSize: "0.92rem",
                    backgroundColor: "rgba(255, 255, 255, 0.05)",
                    padding: "0.15rem 0.55rem",
                    borderRadius: "6px",
                    border: "1px solid var(--border-light)"
                  }}>
                    {selectedFauna.class ? selectedFauna.class.toUpperCase() : "UMUM"}
                  </span>
                  {(view === "admin" || isStoreOwner) && (
                    <button
                      type="button"
                      onClick={() => {
                        handleCloseDetail();
                        setAdminTab("categories");
                        setMasterCategoryContextTab((selectedFauna.product_type || "physical") as ItemCategoryType);
                        const slug = storeSlug || getStoreSlug() || "";
                        if (slug) window.history.pushState({}, "", `/${slug}/admin/categories`);
                      }}
                      className="btn-secondary"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.35rem",
                        padding: "0.22rem 0.6rem",
                        fontSize: "0.74rem",
                        fontWeight: 700,
                        borderRadius: "6px",
                        cursor: "pointer",
                        backgroundColor: "rgba(16, 185, 129, 0.08)",
                        border: "1px solid rgba(16, 185, 129, 0.3)",
                        color: "var(--primary)",
                        transition: "all 0.15s ease"
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = "var(--primary)";
                        e.currentTarget.style.color = "#ffffff";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = "rgba(16, 185, 129, 0.08)";
                        e.currentTarget.style.color = "var(--primary)";
                      }}
                      title="Kelola & Atur Kategori Etalase untuk tipe produk ini"
                    >
                      <FolderTree size={12} />
                      <span>Kelola Kategori</span>
                    </button>
                  )}
                </div>

                {/* Specs List */}
                <div style={{ borderTop: '1px solid var(--border-light)', borderBottom: '1px solid var(--border-light)', padding: '1.25rem 0', marginBottom: '1.5rem' }}>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.85rem' }}>
                    {selectedFauna.product_type === 'property' ? 'Spesifikasi Properti' : (selectedFauna.product_type === 'food' ? 'Spesifikasi Kuliner' : (selectedFauna.product_type === 'service' ? 'Spesifikasi Layanan' : (selectedFauna.product_type === 'digital' ? 'Spesifikasi Berkas Digital' : (selectedFauna.product_type === 'physical' ? 'Spesifikasi Produk Fisik' : (selectedFauna.product_type === 'plant' ? 'Spesifikasi Tanaman' : 'Spesifikasi Hewan')))))}
                  </h3>
                  
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                    gap: '0.5rem 2rem',
                    backgroundColor: 'var(--card-bg-gradient)',
                    border: '1px solid var(--border-light)',
                    borderRadius: '0.75rem',
                    padding: '0.75rem 1.25rem'
                  }}>
                    {(() => {
                      const renderRow = (label: string, value: React.ReactNode, isHighlight = false) => {
                        if (!isNonEmptyValue(value)) return null;
                        return (
                          <div 
                            key={label}
                            style={{ 
                              display: 'grid', 
                              gridTemplateColumns: 'minmax(120px, 150px) 1fr', 
                              gap: '0.85rem',
                              alignItems: 'baseline', 
                              padding: '0.55rem 0', 
                              borderBottom: '1px solid var(--border-light)', 
                              fontSize: '0.88rem',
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

                      if (selectedFauna.product_type === 'property') {
                        const minOrderVal = selectedFauna.min_order || selectedFauna.attributes?.min_order || 1;
                        const maxOrderVal = selectedFauna.max_order || selectedFauna.attributes?.max_order;
                        return (
                          <>
                            {renderRow('Tipe Transaksi', selectedFauna.attributes?.transaction_type || 'Dijual', true)}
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
                            {renderRow('Lokasi / Wilayah Properti', selectedFauna.attributes?.property_location || selectedFauna.habitat)}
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
                            {renderRow('Maksimal Beli', (maxOrderVal && Number(maxOrderVal) > 0) ? `${maxOrderVal} ${unit}` : null)}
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
                            {renderRow('Maksimal Pesanan', (maxOrderVal && Number(maxOrderVal) > 0) ? `${maxOrderVal} Porsi / Pack` : null)}
                          </>
                        );
                      } else if (selectedFauna.product_type === 'fauna') {
                        const minOrderVal = selectedFauna.min_order || selectedFauna.attributes?.min_order || 1;
                        const maxOrderVal = selectedFauna.max_order || selectedFauna.attributes?.max_order;
                        return (
                          <>
                            {renderRow('Kategori Hewan', selectedFauna.class)}
                            {renderRow('Nama Ilmiah (Latin)', selectedFauna.scientific_name)}
                            {renderRow('Status Ketersediaan', selectedFauna.conservation_status || 'Tersedia')}
                            {renderRow('Makanan / Diet', selectedFauna.diet || selectedFauna.attributes?.diet || selectedFauna.detailed_info?.diet)}
                            {renderRow('Asal Wilayah', selectedFauna.detailed_info?.native_region || selectedFauna.attributes?.native_region)}
                            {renderRow('Masa Hidup', selectedFauna.detailed_info?.lifespan || selectedFauna.attributes?.lifespan)}
                            {renderRow('Bobot', selectedFauna.detailed_info?.weight || selectedFauna.attributes?.weight)}
                            {renderRow('Minimal Beli', `${minOrderVal} ${unit}`)}
                            {renderRow('Maksimal per Kiriman', (maxOrderVal && Number(maxOrderVal) > 0) ? `${maxOrderVal} ${unit}` : null)}
                          </>
                        );
                      } else if (selectedFauna.product_type === 'plant') {
                        const minOrderVal = selectedFauna.min_order || selectedFauna.attributes?.min_order || 1;
                        const maxOrderVal = selectedFauna.max_order || selectedFauna.attributes?.max_order;
                        return (
                          <>
                            {renderRow('Kategori Tanaman', selectedFauna.class)}
                            {renderRow('Nama Ilmiah / Botani', selectedFauna.scientific_name)}
                            {renderRow('Status Ketersediaan', selectedFauna.conservation_status || 'Tersedia')}
                            {renderRow('Kebutuhan Cahaya', selectedFauna.attributes?.sunlight, true)}
                            {renderRow('Penyiraman', selectedFauna.attributes?.watering, true)}
                            {renderRow('Media Tanam', selectedFauna.attributes?.planting_medium)}
                            {renderRow('Ukuran / Dimensi', selectedFauna.attributes?.plant_size)}
                            {renderRow('Status Perlindungan', selectedFauna.attributes?.protection_status || 'Non-Dilindungi (Aman Diperjualbelikan)', true)}
                            {renderRow('Kondisi Pengiriman', selectedFauna.attributes?.delivery_condition)}
                            {minOrderVal > 1 && renderRow('Minimal Beli', `${minOrderVal} ${unit}`)}
                            {maxOrderVal && Number(maxOrderVal) > 0 && renderRow('Maksimal Beli', `${maxOrderVal} ${unit}`)}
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
                            {renderRow('Maksimal Pemesanan', (maxOrderVal && Number(maxOrderVal) > 0) ? `${maxOrderVal} Sesi` : null)}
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
                            {renderRow('Maksimal Beli', (maxOrderVal && Number(maxOrderVal) > 0) ? `${maxOrderVal} Lisensi / Seat` : null)}
                          </>
                        );
                      }
                    })()}
                  </div>
                </div>

                {/* Description with Expand/Collapse */}
                <ProductDescriptionView 
                  description={selectedFauna.description} 
                  isMobile={false} 
                  title={selectedFauna.product_type === 'property' ? 'Deskripsi & Keunggulan Properti' : (selectedFauna.product_type === 'fauna' ? 'Deskripsi & Kondisi Hewan' : (selectedFauna.product_type === 'plant' ? 'Deskripsi & Perawatan Tanaman' : (selectedFauna.product_type === 'service' ? 'Deskripsi Cakupan Layanan' : (selectedFauna.product_type === 'digital' ? 'Deskripsi & Isi Materi Digital' : (selectedFauna.product_type === 'food' ? 'Deskripsi Menu & Komposisi' : 'Deskripsi Produk & Spesifikasi')))))}
                />

                {/* Important Information with Dynamic Contextual Action Buttons */}
                <ProductImportantInfoSection item={selectedFauna} isMobile={false} />

                {view === 'catalog' && Boolean(storeSlug) && (
                  <AdSenseUnit
                    storePlan={settings?.plan}
                    isAdminView={false}
                    isPublicCatalog={true}
                    itemCount={selectedFauna ? 1 : 0}
                    isSuspended={isStoreSuspended}
                    dormancyStatus={settings?.dormancy_status}
                    isBlacklisted={Boolean(settings?.is_blacklisted)}
                    slotType="product_detail"
                    format="horizontal"
                    settings={{ ...platformSettings, ...settings }}
                    onUpgradeClick={() => setShowSubscriptionModal(true)}
                  />
                )}

                {/* Universal Multi-Platform Video Embed (YouTube, Shorts, TikTok, IG Reels) */}
                {selectedFauna.video_url && (
                  <div style={{ marginTop: '1.5rem' }}>
                    <VideoPlayerEmbed 
                      url={selectedFauna.video_url} 
                      title={selectedFauna.product_type === 'property' ? 'Video Virtual Tour Properti' : (selectedFauna.product_type === 'fauna' ? 'Video Hewan' : (selectedFauna.product_type === 'plant' ? 'Video Tanaman' : (selectedFauna.product_type === 'digital' ? 'Video Preview & Demo' : (selectedFauna.product_type === 'service' ? 'Video Dokumentasi / Portofolio' : (selectedFauna.product_type === 'food' ? 'Video Review & Penyajian' : 'Video Review & Unboxing')))))} 
                      onVideoInteract={() => trackAnalytics('video_view', selectedFauna.id, selectedFauna.product_type, { product_name: selectedFauna.name })}
                    />
                  </div>
                )}
              </div>

            </div>

            {/* Recommendations Section (Public / Storefront Only: Multi-Sector Recommendation & Graceful Hiding; Hidden in Admin Items View) */}
            {view !== 'admin' && !window.location.pathname.toLowerCase().includes('/admin') && (() => {
              const recs = getRecommendations(selectedFauna);
              if (!recs || recs.length === 0) return null;
              return (
                <div style={{ marginTop: '3.5rem', borderTop: '1px solid var(--border-light)', paddingTop: '2.5rem' }}>
                  <div style={{ marginBottom: '1.75rem' }}>
                    <div style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      padding: '0.25rem 0.75rem',
                      borderRadius: '999px',
                      backgroundColor: 'var(--primary-glow)',
                      color: 'var(--primary)',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      letterSpacing: '0.04em',
                      textTransform: 'uppercase',
                      marginBottom: '0.5rem'
                    }}>
                      <Sparkles size={12} />
                      <span>Koleksi Serupa & Pilihan</span>
                    </div>
                    <h3 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.02em' }}>
                      Rekomendasi Katalog Lainnya
                    </h3>
                    <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: '0.35rem', marginBottom: 0 }}>
                      Eksplorasi pilihan produk dan layanan menarik lainnya dari toko ini
                    </p>
                  </div>

                  <div style={{ 
                    display: 'grid', 
                    gridTemplateColumns: recs.length >= 4 
                      ? 'repeat(4, 1fr)' 
                      : 'repeat(auto-fill, minmax(240px, 280px))', 
                    gap: '1.25rem' 
                  }}>
                    {recs.map((rec: any) => (
                    <div 
                      key={rec.id} 
                      onClick={() => {
                        fetchDetails(rec.id);
                        try {
                          const url = new URL(window.location.href);
                          url.searchParams.set('item', String(rec.id));
                          window.history.pushState({}, '', url.toString());
                        } catch (e) {
                          // ignore URL push errors in sandboxes
                        }
                      }}
                      style={{
                        cursor: 'pointer',
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        borderRadius: '0.85rem',
                        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
                        transition: 'transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1), border-color 0.25s ease, box-shadow 0.25s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = 'translateY(-3px)';
                        e.currentTarget.style.borderColor = 'var(--primary)';
                        e.currentTarget.style.boxShadow = '0 8px 24px rgba(0, 0, 0, 0.08)';
                        const img = e.currentTarget.querySelector('img');
                        if (img) img.style.transform = 'scale(1.04)';
                        const cta = e.currentTarget.querySelector('.rec-card-cta') as HTMLElement;
                        if (cta) {
                          cta.style.backgroundColor = 'var(--primary)';
                          cta.style.color = '#ffffff';
                        }
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = 'translateY(0)';
                        e.currentTarget.style.borderColor = 'var(--border-light)';
                        e.currentTarget.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.04)';
                        const img = e.currentTarget.querySelector('img');
                        if (img) img.style.transform = 'scale(1)';
                        const cta = e.currentTarget.querySelector('.rec-card-cta') as HTMLElement;
                        if (cta) {
                          cta.style.backgroundColor = 'var(--primary-glow)';
                          cta.style.color = 'var(--primary)';
                        }
                      }}
                    >
                      {/* Image Thumbnail Container */}
                      <div style={{ position: 'relative', width: '100%', aspectRatio: '1 / 1', overflow: 'hidden', backgroundColor: 'var(--bg-deep)' }}>
                        <img 
                          src={rec.image_url} 
                          alt={rec.name} 
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            display: 'block',
                            transition: 'transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)'
                          }}
                          onError={(e) => { e.currentTarget.src = 'https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?auto=format&fit=crop&w=600&q=80'; }}
                        />
                        {/* Operational Status Pill if not Tersedia */}
                        {rec.conservation_status && rec.conservation_status !== 'Tersedia' && (
                          <div 
                            title={rec.conservation_status}
                            style={{
                              position: 'absolute',
                              top: '0.55rem',
                              left: '0.55rem',
                              padding: '0.18rem 0.5rem',
                              borderRadius: '5px',
                              backgroundColor: rec.conservation_status === 'Habis Terjual'
                                ? 'rgba(239, 68, 68, 0.92)'
                                : rec.conservation_status === 'Pre-Order'
                                ? 'rgba(217, 119, 6, 0.92)'
                                : rec.conservation_status === 'Buka Jadwal'
                                ? 'rgba(124, 58, 237, 0.92)'
                                : 'rgba(59, 130, 246, 0.92)',
                              backdropFilter: 'blur(8px)',
                              color: '#ffffff',
                              fontSize: '0.62rem',
                              fontWeight: 700,
                              letterSpacing: '0.02em',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem',
                              boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
                              maxWidth: 'calc(100% - 1.2rem)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis'
                            }}
                          >
                            <span style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: '#ffffff', flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{rec.conservation_status}</span>
                          </div>
                        )}
                      </div>

                      {/* Card Content Info */}
                      <div style={{
                        padding: '0.95rem 1rem 1rem',
                        display: 'flex',
                        flexDirection: 'column',
                        flex: 1,
                        justifyContent: 'space-between'
                      }}>
                        <div>
                          <div style={{ marginBottom: '0.35rem' }}>
                            <span 
                              title={rec.class || 'Umum'}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                fontSize: '0.66rem',
                                fontWeight: 600,
                                color: 'var(--primary)',
                                backgroundColor: 'var(--primary-glow)',
                                border: '1px solid var(--border-light)',
                                padding: '0.14rem 0.55rem',
                                borderRadius: '999px',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                maxWidth: '100%',
                                lineHeight: '1.25'
                              }}
                            >
                              <Tag size={10} strokeWidth={2.4} style={{ flexShrink: 0, opacity: 0.85 }} />
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {rec.class || 'Umum'}
                              </span>
                            </span>
                          </div>
                          <h4 style={{
                            fontSize: '0.92rem',
                            fontWeight: 700,
                            color: 'var(--text-primary)',
                            lineHeight: 1.38,
                            margin: 0,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            minHeight: '2.55em'
                          }}>
                            {rec.name}
                          </h4>
                        </div>

                        {/* Price & Action Row */}
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          borderTop: '1px solid var(--border-light)',
                          paddingTop: '0.65rem',
                          marginTop: '0.85rem'
                        }}>
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.02em' }}>
                              Harga
                            </span>
                            <span style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--primary)', letterSpacing: '-0.01em' }}>
                              {formatRupiah(rec.price)}
                            </span>
                          </div>

                          <div 
                            className="rec-card-cta"
                            style={{
                              width: '28px',
                              height: '28px',
                              borderRadius: '50%',
                              backgroundColor: 'var(--primary-glow)',
                              color: 'var(--primary)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              transition: 'all 0.2s ease',
                              flexShrink: 0
                            }}
                          >
                            <ArrowRight size={13} />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          </div>

          {/* Sticky Bottom Footer - Dynamic Theme & High Contrast */}
          <div style={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: 'var(--bg-card)',
            backdropFilter: 'blur(16px)',
            boxShadow: '0 -4px 20px rgba(0, 0, 0, 0.08)',
            borderTop: '1px solid var(--border-light)',
            padding: '0.85rem 3rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            zIndex: 100
          }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', letterSpacing: '0.03em', textTransform: 'uppercase' }}>Harga Produk</span>
              <span style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--primary)', letterSpacing: '-0.02em' }}>{formatRupiah(selectedFauna.price)}</span>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              {view === 'admin' ? (
                <>
                  <button 
                    type="button" 
                    onClick={() => {
                      const slug = storeSlug || getStoreSlug() || '';
                      smartBack(() => {
                        handleCloseDetail();
                        if (view === 'admin') {
                          if (slug) window.history.replaceState({}, '', `/${slug}/admin/items`);
                          else window.history.replaceState({}, '', '/admin');
                        } else {
                          if (slug) window.history.replaceState({}, '', buildPublicStorePath(slug));
                          else window.history.replaceState({}, '', '/');
                        }
                      });
                    }}
                    style={{
                      height: '42px',
                      padding: '0 1.5rem',
                      fontSize: '0.88rem',
                      fontWeight: 600,
                      borderRadius: '0.5rem',
                      backgroundColor: 'var(--bg-card-hover)',
                      color: 'var(--text-primary)',
                      border: '1px solid var(--border-light)',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      transition: 'all 0.15s ease'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--primary)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-light)'; }}
                  >
                    <ArrowLeft size={16} />
                    <span>Kembali</span>
                  </button>
                  <button 
                    type="button" 
                    disabled={settings.dormancy_status === 'suspended' || settings.is_suspended}
                    onClick={() => {
                      if (settings.dormancy_status === 'suspended' || settings.is_suspended) return;
                      openEditModal(selectedFauna);
                    }}
                    style={{
                      height: '42px',
                      padding: '0 2rem',
                      fontSize: '0.88rem',
                      fontWeight: 700,
                      borderRadius: '0.5rem',
                      backgroundColor: 'var(--primary)',
                      color: '#ffffff',
                      border: 'none',
                      boxShadow: '0 2px 10px var(--primary-glow)',
                      cursor: (settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      transition: 'all 0.15s ease',
                      opacity: (settings.dormancy_status === 'suspended' || settings.is_suspended) ? 0.5 : 1
                    }}
                    title={(settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'Toko sedang dibekukan sementara' : 'Edit data katalog ini'}
                  >
                    <Edit3 size={16} />
                    <span>Edit Data</span>
                  </button>
                  <button 
                    type="button" 
                    disabled={settings.dormancy_status === 'suspended' || settings.is_suspended}
                    onClick={() => {
                      if (settings.dormancy_status === 'suspended' || settings.is_suspended) return;
                      const curActive = (selectedFauna as any).is_active !== false;
                      openArchiveConfirmModal(selectedFauna, !curActive);
                    }}
                    style={{
                      height: '42px',
                      padding: '0 1.5rem',
                      fontSize: '0.88rem',
                      fontWeight: 600,
                      borderRadius: '0.5rem',
                      backgroundColor: (selectedFauna as any).is_active !== false ? 'rgba(245, 158, 11, 0.1)' : 'rgba(34, 197, 94, 0.1)',
                      color: (selectedFauna as any).is_active !== false ? '#d97706' : '#16a34a',
                      border: `1px solid ${(selectedFauna as any).is_active !== false ? 'rgba(245, 158, 11, 0.3)' : 'rgba(34, 197, 94, 0.3)'}`,
                      cursor: (settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      transition: 'all 0.15s ease',
                      opacity: (settings.dormancy_status === 'suspended' || settings.is_suspended) ? 0.5 : 1
                    }}
                    title={(settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'Toko sedang dibekukan sementara' : ((selectedFauna as any).is_active !== false ? 'Arsipkan item ini dari katalog' : 'Aktifkan kembali item ini ke katalog')}
                  >
                    {(selectedFauna as any).is_active !== false ? (
                      <>
                        <Archive size={16} />
                        <span>Arsipkan Item</span>
                      </>
                    ) : (
                      <>
                        <Eye size={16} />
                        <span>Aktifkan Item</span>
                      </>
                    )}
                  </button>
                  <button 
                    type="button" 
                    disabled={settings.dormancy_status === 'suspended' || settings.is_suspended}
                    onClick={() => {
                      if (settings.dormancy_status === 'suspended' || settings.is_suspended) return;
                      setItemToDelete(selectedFauna);
                    }}
                    style={{
                      height: '42px',
                      padding: '0 1.5rem',
                      fontSize: '0.88rem',
                      fontWeight: 600,
                      borderRadius: '0.5rem',
                      backgroundColor: 'rgba(239, 68, 68, 0.1)',
                      color: '#ef4444',
                      border: '1px solid rgba(239, 68, 68, 0.25)',
                      cursor: (settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      transition: 'all 0.15s ease',
                      opacity: (settings.dormancy_status === 'suspended' || settings.is_suspended) ? 0.5 : 1
                    }}
                    title={(settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'Toko sedang dibekukan sementara' : 'Hapus item ini secara permanen'}
                  >
                    <Trash2 size={16} />
                    <span>Hapus</span>
                  </button>
                </>
              ) : (
                <>
                  {isStoreOwner && (
                    <button
                      type="button"
                      disabled={settings.dormancy_status === 'suspended' || settings.is_suspended}
                      onClick={() => {
                        if (settings.dormancy_status === 'suspended' || settings.is_suspended) return;
                        const temp = selectedFauna;
                        handleCloseDetail();
                        openEditModal(temp);
                      }}
                      style={{
                        height: '45px',
                        padding: '0 1.25rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.45rem',
                        borderRadius: '0.5rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card-hover)',
                        color: 'var(--primary)',
                        fontSize: '0.88rem',
                        fontWeight: 700,
                        cursor: (settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'not-allowed' : 'pointer',
                        opacity: (settings.dormancy_status === 'suspended' || settings.is_suspended) ? 0.5 : 1,
                        whiteSpace: 'nowrap',
                        transition: 'all 0.15s ease'
                      }}
                      title={(settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'Toko sedang dibekukan sementara' : 'Edit Item Ini di Panel Admin'}
                    >
                      <Edit3 size={16} />
                      <span>Edit Item</span>
                    </button>
                  )}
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
                          const message = `Halo *${settings.store_title || 'Catavor'}*, saya tertarik dengan listing properti berikut:\n*${selectedFauna.name}* (${selectedFauna.attributes?.transaction_type || 'Dijual'} - Harga: ${formatRupiah(selectedFauna.price)})\n\nMohon informasi detail mengenai legalitas/dokumen serta ketersediaan jadwal untuk survey lokasi langsung. Terima kasih.`;
                          window.open(buildWALink(itemWA.cleanNumber, message), '_blank', 'noopener,noreferrer');
                        } else {
                          alert('Nomor WhatsApp admin/agen belum dikonfigurasi di pengaturan katalog.');
                        }
                        return;
                      }
                      const minVal = selectedFauna.min_order || selectedFauna.attributes?.min_order || 1;
                      setPurchaseQty(minVal);
                      if (!settings.enable_wa_direct && !settings.enable_wa_rekber) {
                        setShowMarketplacesSubMenu(true);
                      } else {
                        setShowMarketplacesSubMenu(false);
                      }
                      setShowPurchaseOptions(true);
                    }}
                    className="btn-primary"
                    style={{
                      height: '45px',
                      padding: '0 2.5rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: 'var(--primary)',
                      borderColor: 'var(--primary)',
                      color: '#ffffff',
                      fontSize: '0.9rem',
                      fontWeight: 700,
                      borderRadius: '0.5rem',
                      gap: '0.5rem',
                      cursor: 'pointer',
                      boxShadow: '0 4px 14px var(--primary-glow)'
                    }}
                  >
                    {(() => {
                      const actionConfig = getItemActionConfig(selectedFauna);
                      const ActionIcon = actionConfig.Icon;
                      return (
                        <>
                          <ActionIcon size={16} style={{ flexShrink: 0 }} />
                          <span>{actionConfig.fullLabel}</span>
                        </>
                      );
                    })()}
                  </button>
                  <button 
                    type="button"
                    onClick={() => handleShareItem(selectedFauna)}
                    className="btn-secondary"
                    style={{
                      height: '45px',
                      padding: '0 1.5rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.9rem',
                      fontWeight: 700,
                      borderRadius: '0.35rem',
                      gap: '0.5rem',
                      cursor: 'pointer'
                    }}
                  >
                    <Share2 size={16} /> Bagikan
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )
  );
};
