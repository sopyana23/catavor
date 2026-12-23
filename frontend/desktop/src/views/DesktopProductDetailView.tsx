import React from 'react';
import '../styles/storefrontDetail.css';
import { buildPublicStorePath, buildStorefrontNavigationPath, isPreviewPathname } from '../../../shared/custom-domain/hostContext';
import { canManageDetailItem } from '../../../shared/auth/storeOwnership';
import { StorefrontAttributionFooter } from '../../../shared/branding/StorefrontAttributionFooter';
import { SharedPublicProductCard } from '../../../shared/catalog/SharedPublicProductCard';
import { SharedProductSpecPanel } from '../../../shared/catalog/SharedProductSpecPanel';
import { isProductFeatured, resolveGalleryImageFocus, resolveProductPromoDisplay } from '../../../shared/catalog/productFocusAndPromo';
import { applyThumbnailErrorFallback, toProductCardThumbnailUrl } from '../../../shared/media/productThumbnailUrl';
import { useLcpImagePreload } from '../../../shared/media/useLcpImagePreload';
import { getCatalogReportReasons } from '../../../shared/reporting/reportReasons';
import { resolveLoggedInReporterEmail } from '../../../shared/reporting/submitReport';
import { AdSenseUnit } from '../components/AdSenseUnit';
import { ProductDescriptionView, ProductImportantInfoSection } from '../components/ProductDetailSections';
import { VideoPlayerEmbed } from '../components/VideoEmbed';
import { buildWALink, isNonEmptyValue, type ItemCategoryType, resolveProductWAContact } from '../constants/catalogDomainConstants';
import { smartBack } from '../utils/navigation';
import { getItemActionConfig } from '../utils/storefrontOrderHelpers';
import { Archive, ArrowLeft, ChevronLeft, ChevronRight, Edit3, ExternalLink, Eye, Flag, FolderTree, LayoutDashboard, MessageCircle, Moon, MoreVertical, Share2, ShieldCheck, Sparkles, Star, Sun, Trash2, ZoomIn } from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopProductDetailViewProps {
  activeImageIndex: any;
  adminThemeMode?: 'light' | 'dark';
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
  onToggleAdminTheme?: () => void;
  openArchiveConfirmModal: any;
  openEditModal: (item: any) => any;
  onSelectPublicCategory?: (category: string) => void;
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
  adminThemeMode = 'light',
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
  onToggleAdminTheme,
  openArchiveConfirmModal,
  openEditModal,
  onSelectPublicCategory,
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
  const isAdminDetail = view === 'admin';
  const publicCategoryName = String(selectedFauna?.class || '').trim();
  const canFilterPublicCategory = !isAdminDetail && !isPublicPreviewMode && typeof onSelectPublicCategory === 'function' && publicCategoryName.length > 0;
  const isDarkAdmin = adminThemeMode === 'dark';
  const publicItemUrl = `${window.location.origin}${buildPublicStorePath(storeSlug || getStoreSlug() || '')}?item=${selectedFauna.id}`;
  const detailHeroPreloadSrc =
    (Array.isArray(selectedFauna?.detailed_info?.images) && selectedFauna.detailed_info.images.length > 0
      ? selectedFauna.detailed_info.images[Math.min(activeImageIndex, selectedFauna.detailed_info.images.length - 1)]
      : selectedFauna?.image_url) || '';
  useLcpImagePreload(detailHeroPreloadSrc, !isAdminDetail && Boolean(detailHeroPreloadSrc));

  return (
    (
          /* ==========================================================
             FULL-PAGE DESKTOP DETAIL VIEW (DISTINCT ADMIN VS PUBLIC THEME)
             ========================================================== */
          <div
            className="animate-fade-in catavor-detail-page"
            data-detail-context={isAdminDetail ? 'admin' : 'public'}
            style={{
              minHeight: '100vh',
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: isAdminDetail ? 'var(--bg-deep)' : 'transparent'
            }}
          >
            {/* Persistent Preview Banner ONLY for Public Storefront Detail View */}
            {!isAdminDetail && renderStoreOwnerPreviewBar({ isDetail: true })}
            {/* Header */}
            <div className="catavor-detail-topbar" style={{
              position: 'sticky',
              top: (!isAdminDetail && isPublicPreviewMode) ? '41px' : 0,
              backgroundColor: 'var(--bg-card)',
              borderBottom: '1px solid var(--border-light)',
              padding: '1rem 2rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              zIndex: 100
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                <button 
                  type="button"
                  aria-label={isAdminDetail ? 'Kembali ke daftar item admin' : 'Kembali ke katalog'}
                  onClick={() => {
                    const slug = storeSlug || getStoreSlug() || '';
                    smartBack(() => {
                      handleCloseDetail();
                      if (view === 'admin') {
                        if (slug) window.history.replaceState({}, '', `/${slug}/admin/items`);
                        else window.history.replaceState({}, '', '/admin');
                      } else {
                        if (slug) window.history.replaceState({}, '', buildStorefrontNavigationPath(slug, '', { isPreview: isPreviewPathname(window.location.pathname) }));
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
                  title={isAdminDetail ? 'Kembali ke Daftar Item Admin' : 'Kembali ke Katalog'}
                >
                  <ArrowLeft size={18} />
                </button>
                <nav style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.88rem', flexWrap: 'wrap' }}>
                  <span 
                    onClick={() => {
                      const slug = storeSlug || getStoreSlug() || '';
                      smartBack(() => {
                        handleCloseDetail();
                        if (view === 'admin') {
                          if (slug) window.history.replaceState({}, '', `/${slug}/admin/items`);
                          else window.history.replaceState({}, '', '/admin');
                        } else {
                          if (slug) window.history.replaceState({}, '', buildStorefrontNavigationPath(slug, '', { isPreview: isPreviewPathname(window.location.pathname) }));
                          else window.history.replaceState({}, '', '/');
                        }
                      });
                    }}
                    style={{ color: 'var(--text-secondary)', cursor: 'pointer', fontWeight: 600 }}
                    title={isAdminDetail ? 'Ke Daftar Item Panel Admin' : 'Ke Katalog Utama'}
                  >
                  {isAdminDetail ? 'Panel Admin' : 'Katalog'}
                </span>
                <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
                {canFilterPublicCategory ? (
                  <button
                    type="button"
                    onClick={() => onSelectPublicCategory(publicCategoryName)}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: '0.1rem 0.25rem',
                      margin: '-0.1rem -0.25rem',
                      fontFamily: 'inherit',
                      fontSize: 'inherit',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                      fontWeight: 600,
                      borderRadius: '4px',
                      transition: 'color 0.15s ease, background-color 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = 'var(--primary-strong, var(--primary))';
                      e.currentTarget.style.backgroundColor = 'var(--primary-soft, rgba(37, 99, 235, 0.08))';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = 'var(--text-secondary)';
                      e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                    title={`Lihat semua item kategori ${publicCategoryName}`}
                  >
                    {publicCategoryName.toUpperCase()}
                  </button>
                ) : (
                  <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                    {isAdminDetail ? 'Daftar Item' : (selectedFauna.class ? selectedFauna.class.toUpperCase() : 'PRODUK')}
                  </span>
                )}
                <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
                <span style={{ color: 'var(--primary-strong, var(--primary))', fontWeight: 800, maxWidth: '340px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {selectedFauna.name}
                </span>
                {isAdminDetail && (
                  <span
                    data-testid="desktop-detail-admin-badge"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      padding: '0.18rem 0.58rem',
                      borderRadius: '999px',
                      backgroundColor: 'var(--primary-soft)',
                      border: '1px solid var(--border-light)',
                      color: 'var(--primary-strong, var(--primary))',
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      letterSpacing: '0.02em',
                      marginLeft: '0.2rem'
                    }}
                  >
                    <LayoutDashboard size={12} />
                    <span>Mode Admin</span>
                  </span>
                )}
              </nav>
            </div>

            {/* Desktop Header Right Utility Actions + Popover Menu */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexShrink: 0 }}>
              {isAdminDetail && (
                <a
                  href={publicItemUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="desktop-detail-open-public-link"
                  style={{
                    height: '36px',
                    padding: '0 0.85rem',
                    borderRadius: '10px',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'var(--bg-card-hover)',
                    color: 'var(--text-primary)',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    transition: 'all 0.15s ease'
                  }}
                  title="Buka halaman detail item versi publik (menggunakan tema warna etalase toko)"
                >
                  <ExternalLink size={14} style={{ color: 'var(--primary)' }} />
                  <span>Lihat Publik</span>
                </a>
              )}
              {isAdminDetail && onToggleAdminTheme && (
                <button
                  type="button"
                  data-testid="merchant-admin-theme-toggle"
                  onClick={onToggleAdminTheme}
                  aria-pressed={isDarkAdmin}
                  aria-label={isDarkAdmin ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
                  title={isDarkAdmin ? 'Beralih ke Mode Terang (Biru Putih)' : 'Beralih ke Mode Gelap'}
                  style={{
                    height: '36px',
                    padding: '0 0.78rem',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-card-hover)',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {isDarkAdmin ? (
                    <Sun size={15} style={{ color: '#fbbf24' }} />
                  ) : (
                    <Moon size={15} style={{ color: 'var(--primary)' }} />
                  )}
                  <span>{isDarkAdmin ? 'Terang' : 'Gelap'}</span>
                </button>
              )}
              <div style={{ position: 'relative' }} ref={detailActionDropdownRef}>
                <button
                  type="button"
                  aria-label="Opsi dan aksi produk"
                  aria-expanded={showDetailActionDropdown}
                  onClick={() => setShowDetailActionDropdown(prev => !prev)}
                style={{
                  width: '36px',
                  height: '36px',
                  background: showDetailActionDropdown ? 'var(--primary-glow)' : 'var(--bg-card-hover)',
                  border: showDetailActionDropdown ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                  borderRadius: '10px',
                  color: showDetailActionDropdown ? 'var(--primary-strong, var(--primary))' : 'var(--text-secondary)',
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
                    e.currentTarget.style.color = 'var(--primary-strong, var(--primary))';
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
                const canManageItem = canManageDetailItem({
                  isPublicStorefront: !isInAdminContext && !isPublicPreviewMode,
                  isAdminView: isInAdminContext,
                  isPreviewAuthorized: Boolean(isPublicPreviewMode),
                  isVerifiedStoreOwner: Boolean(isStoreOwner),
                  item: selectedFauna,
                  activeStoreId: settings?.id,
                  activeStoreSlug: storeSlug || getStoreSlug() || '',
                });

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
                          backgroundColor: (selectedFauna as any).is_active !== false ? 'var(--status-open-bg, rgba(16, 185, 129, 0.12))' : 'rgba(148, 163, 184, 0.15)',
                          color: (selectedFauna as any).is_active !== false ? 'var(--status-open-text, #065f46)' : 'var(--text-secondary)',
                          border: `1px solid ${(selectedFauna as any).is_active !== false ? 'var(--status-open-border, rgba(5, 150, 105, 0.28))' : 'rgba(148, 163, 184, 0.3)'}`
                        }}>
                          {(selectedFauna as any).is_active !== false ? 'Aktif' : 'Diarsipkan'}
                        </span>
                      </div>
                    )}

                    {/* Option 1: Salin Tautan Produk (Hanya tampil di konteks Admin yang tidak memiliki tombol Bagikan di footer) */}
                    {isInAdminContext && (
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
                    )}

                    {/* Option 2: Buka Tampilan Publik (HANYA MUNCUL DI CONTEXT ADMIN MERCHANT) */}
                    {isInAdminContext && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowDetailActionDropdown(false);
                          window.open(publicItemUrl, '_blank', 'noopener,noreferrer');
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
                            color: 'var(--status-closed-text, #991b1b)',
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
                          <Trash2 size={15} style={{ color: 'var(--status-closed-text, #991b1b)', flexShrink: 0 }} />
                          <span>Hapus Item</span>
                        </button>
                      </>
                    )}

                    {/* Option Public: Laporkan Produk */}
                    {!canManageItem && !isInAdminContext && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowDetailActionDropdown(false);
                          const initialReasons = getCatalogReportReasons('item', selectedFauna);
                          setReportReason(initialReasons[0]?.id || 'other');
                          setReportNotes('');
                          setReportEmail(resolveLoggedInReporterEmail());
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
                          color: 'var(--status-closed-text, #991b1b)',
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
                        <Flag size={15} style={{ color: 'var(--status-closed-text, #991b1b)', flexShrink: 0 }} />
                        <span>Laporkan Item Ini</span>
                      </button>
                    )}
                  </div>
                );
              })()}
              </div>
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
                        className="catavor-detail-gallery-frame"
                        style={{ 
                          position: 'relative', 
                          width: '100%',
                          maxWidth: 'min(100%, 480px)',
                          aspectRatio: '1 / 1',
                          margin: '0 auto',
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
                          loading="eager"
                          decoding="async"
                          fetchPriority="high"
                          style={{ 
                            width: '100%', 
                            height: '100%',
                            objectFit: 'contain',
                            objectPosition: 'center',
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
                            className={isAdminDetail ? undefined : "catavor-gallery-arrow"}
                            style={isAdminDetail ? {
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
                            } : { left: '0.5rem' }}
                            onMouseEnter={isAdminDetail ? (e) => {
                              e.currentTarget.style.transform = 'translateY(-50%) scale(1.1)';
                              e.currentTarget.style.background = 'rgba(15, 23, 42, 0.9)';
                            } : undefined}
                            onMouseLeave={isAdminDetail ? (e) => {
                              e.currentTarget.style.transform = 'translateY(-50%) scale(1)';
                              e.currentTarget.style.background = 'rgba(15, 23, 42, 0.72)';
                            } : undefined}
                          >
                            <ChevronLeft size={isAdminDetail ? 20 : 16} />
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
                            className={isAdminDetail ? undefined : "catavor-gallery-arrow"}
                            style={isAdminDetail ? {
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
                            } : { right: '0.5rem' }}
                            onMouseEnter={isAdminDetail ? (e) => {
                              e.currentTarget.style.transform = 'translateY(-50%) scale(1.1)';
                              e.currentTarget.style.background = 'rgba(15, 23, 42, 0.9)';
                            } : undefined}
                            onMouseLeave={isAdminDetail ? (e) => {
                              e.currentTarget.style.transform = 'translateY(-50%) scale(1)';
                              e.currentTarget.style.background = 'rgba(15, 23, 42, 0.72)';
                            } : undefined}
                          >
                            <ChevronRight size={isAdminDetail ? 20 : 16} />
                          </button>
                        )}

                        {/* Floating Pill Counter */}
                        {totalGalleryImages > 1 && (
                          <div
                            data-gallery-counter="true"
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
                              fontVariantNumeric: 'tabular-nums',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              border: '1px solid rgba(255, 255, 255, 0.18)',
                              boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                              pointerEvents: 'none',
                              zIndex: 5
                            }}
                          >
                            <span>{currentImgIdx + 1} / {totalGalleryImages}</span>
                          </div>
                        )}

                        {/* Floating Zoom Hint (Bottom-Left) */}
                        <div className="catavor-gallery-hint"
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
                                  aria-label={`Lihat foto ${idx + 1}`}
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
                                    src={toProductCardThumbnailUrl(imgUrl)}
                                    alt={`Foto ${idx + 1}`}
                                    loading="lazy"
                                    decoding="async"
                                    style={{
                                      width: '62px',
                                      height: '62px',
                                      objectFit: 'cover',
                                      objectPosition: resolveGalleryImageFocus(selectedFauna, idx),
                                      borderRadius: '0.65rem',
                                      display: 'block',
                                      border: isActive ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                                      boxShadow: isActive ? '0 0 0 2px var(--primary-glow, rgba(99, 102, 241, 0.3)), 0 4px 10px rgba(0,0,0,0.18)' : 'none',
                                      opacity: isActive ? 1 : 0.72,
                                      transform: isActive ? 'scale(1.04)' : 'scale(1)',
                                      transition: 'all 0.2s ease'
                                    }}
                                    onError={(e) => {
                                      applyThumbnailErrorFallback(
                                        e.currentTarget,
                                        imgUrl,
                                        'https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?auto=format&fit=crop&w=600&q=80',
                                      );
                                    }}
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
                <div className="catavor-detail-hero-info">
                  {(() => {
                    const promo = resolveProductPromoDisplay(selectedFauna.price, selectedFauna.compare_at_price);
                    return (
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                        <span style={{ fontSize: '2.25rem', fontWeight: 800, color: 'var(--primary-strong, var(--primary))', lineHeight: 1.15 }}>
                          {formatRupiah(selectedFauna.price)}
                        </span>
                        {promo.hasDiscount && promo.compareAtPrice !== null && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                            <del style={{ fontSize: '1.02rem', fontWeight: 600, color: 'var(--text-muted, #94a3b8)' }}>
                              {formatRupiah(promo.compareAtPrice)}
                            </del>
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              padding: '0.16rem 0.5rem',
                              borderRadius: '999px',
                              fontSize: '0.76rem',
                              fontWeight: 800,
                              backgroundColor: 'rgba(220, 38, 38, 0.12)',
                              color: 'var(--status-danger-text, #dc2626)',
                              border: '1px solid rgba(220, 38, 38, 0.28)'
                            }}>
                              -{promo.discountPercent}%
                            </span>
                          </span>
                        )}
                      </div>
                    );
                  })()}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.85rem' }}>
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
                        <Star size={12} fill="currentColor" strokeWidth={2.2} />
                        UNGGULAN
                      </span>
                    )}
                    {/* Status Ketersediaan Badge */}
                    {selectedFauna.conservation_status && (
                      <span
                        className="catavor-detail-tag catavor-detail-status-badge"
                        data-tag-tone={/habis|sold|tidak tersedia/i.test(selectedFauna.conservation_status) ? 'muted' : 'accent'}
                      >
                        <span className="catavor-detail-tag__dot" aria-hidden="true" />
                        {selectedFauna.conservation_status}
                      </span>
                    )}

                    {/* Status Arsip Badge */}
                    {(selectedFauna as any).is_active === false && (
                      <span className="catavor-detail-tag" data-tag-tone="muted">
                        <Archive size={12} strokeWidth={2.4} />
                        Diarsipkan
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
                  
                  <h2 className="catavor-detail-title" style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-heading)', lineHeight: 1.2, marginBottom: '0.5rem' }}>
                    {selectedFauna.name}
                  </h2>
                  
                  {(selectedFauna.product_type === 'fauna' || selectedFauna.product_type === 'plant') && isNonEmptyValue(selectedFauna.scientific_name) && (
                    <div style={{ fontStyle: 'italic', fontSize: '1rem', color: 'var(--primary-strong, var(--primary))', marginBottom: '1.25rem' }}>
                      {selectedFauna.scientific_name}
                    </div>
                  )}

                  <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", flexWrap: "wrap", marginBottom: "1.25rem" }}>
                    <span style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>Kategori:</span>
                    {canFilterPublicCategory ? (
                      <button
                        type="button"
                        className="catavor-detail-category-pill catavor-detail-category-pill--clickable"
                        onClick={() => onSelectPublicCategory(publicCategoryName)}
                        aria-label={`Lihat semua item kategori ${publicCategoryName}`}
                        title={`Filter etalase berdasarkan kategori ${publicCategoryName}`}
                      >
                        <span>{publicCategoryName.toUpperCase()}</span>
                        <ChevronRight size={14} aria-hidden="true" style={{ opacity: 0.8, flexShrink: 0 }} />
                      </button>
                    ) : (
                      <span className="catavor-detail-category-pill">
                        {selectedFauna.class ? selectedFauna.class.toUpperCase() : "UMUM"}
                      </span>
                    )}
                    {isAdminDetail && (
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
                          backgroundColor: "var(--primary-soft)",
                          border: "1px solid var(--border-light)",
                          color: "var(--primary-strong, var(--primary))",
                          transition: "all 0.15s ease"
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = "var(--primary)";
                          e.currentTarget.style.color = "var(--on-primary, #ffffff)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = "var(--primary-soft)";
                          e.currentTarget.style.color = "var(--primary-strong, var(--primary))";
                        }}
                        title="Kelola & Atur Kategori Etalase untuk tipe produk ini"
                      >
                        <FolderTree size={12} />
                        <span>Kelola Kategori</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Unified Product Specifications (Highlight Strip + Structured Rows) */}
                <SharedProductSpecPanel item={selectedFauna} variant="desktop" />

                {/* Description with Expand/Collapse */}
                <ProductDescriptionView 
                  description={selectedFauna.description} 
                  isMobile={false} 
                  title={selectedFauna.product_type === 'property' ? 'Deskripsi & Keunggulan Properti' : (selectedFauna.product_type === 'automotive' ? 'Deskripsi & Detail Unit' : (selectedFauna.product_type === 'fauna' ? 'Deskripsi & Kondisi Hewan' : (selectedFauna.product_type === 'plant' ? 'Deskripsi & Perawatan Tanaman' : (selectedFauna.product_type === 'service' ? 'Deskripsi Cakupan Layanan' : (selectedFauna.product_type === 'digital' ? 'Deskripsi & Isi Materi Digital' : (selectedFauna.product_type === 'food' ? 'Deskripsi Menu & Komposisi' : 'Deskripsi Produk & Spesifikasi'))))))}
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
                  <div className="catavor-detail-video-section" style={{ marginTop: '1.5rem' }}>
                    <VideoPlayerEmbed 
                      url={selectedFauna.video_url} 
                      title={selectedFauna.product_type === 'property' ? 'Video Virtual Tour Properti' : (selectedFauna.product_type === 'automotive' ? 'Video Walkaround & Review Unit' : (selectedFauna.product_type === 'fauna' ? 'Video Hewan' : (selectedFauna.product_type === 'plant' ? 'Video Tanaman' : (selectedFauna.product_type === 'digital' ? 'Video Preview & Demo' : (selectedFauna.product_type === 'service' ? 'Video Dokumentasi / Portofolio' : (selectedFauna.product_type === 'food' ? 'Video Review & Penyajian' : 'Video Review & Unboxing'))))))}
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
                <div className="catavor-detail-recs-section" style={{ marginTop: '3.5rem', borderTop: '1px solid var(--border-light)', paddingTop: '2.5rem' }}>
                  <div style={{ marginBottom: '1.75rem' }}>
                    <div className="catavor-detail-tag" style={{
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      marginBottom: '0.5rem'
                    }}>
                      <Sparkles size={12} />
                      <span>Koleksi Serupa & Pilihan</span>
                    </div>
                    <h3 className="catavor-detail-section-heading" style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-heading)', margin: 0, letterSpacing: '-0.02em' }}>
                      Rekomendasi Katalog Lainnya
                    </h3>
                    <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: '0.35rem', marginBottom: 0 }}>
                      Eksplorasi pilihan produk dan layanan menarik lainnya dari toko ini
                    </p>
                  </div>

                  <div className="desktop-recs-grid">
                    {recs.map((rec: any) => (
                      <SharedPublicProductCard
                        key={rec.id}
                        item={rec}
                        variant="recommendation"
                        className="fauna-card"
                        headingLevel="h4"
                        formatPrice={formatRupiah}
                        fallbackImageUrl="https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?auto=format&fit=crop&w=600&q=80"
                        onSelect={(it) => {
                          fetchDetails(it.id);
                          try {
                            const url = new URL(window.location.href);
                            url.searchParams.set('item', String(it.id));
                            window.history.pushState({}, '', url.toString());
                          } catch {
                            // ignore URL push errors in sandboxes
                          }
                        }}
                      />
                    ))}
                  </div>
              </div>
            );
          })()}

          {!isAdminDetail && settings && (
            <StorefrontAttributionFooter
              plan={settings.plan}
              storeTitle={settings.store_title}
              storeSlug={storeSlug || settings.slug}
            />
          )}
          </div>

          {/* Sticky Bottom Footer - Dynamic Theme & High Contrast */}
          <div
            data-bottom-sticky="true"
            className="catavor-detail-bottom-bar"
            style={{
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
              {(() => {
                const stickyPromo = resolveProductPromoDisplay(selectedFauna.price, selectedFauna.compare_at_price);
                return (
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--primary-strong, var(--primary))', letterSpacing: '-0.02em' }}>{formatRupiah(selectedFauna.price)}</span>
                    {stickyPromo.hasDiscount && stickyPromo.compareAtPrice !== null && (
                      <>
                        <del style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-muted, #94a3b8)' }}>
                          {formatRupiah(stickyPromo.compareAtPrice)}
                        </del>
                        <span style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--status-danger-text, #dc2626)' }}>
                          -{stickyPromo.discountPercent}%
                        </span>
                      </>
                    )}
                  </div>
                );
              })()}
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
                          if (slug) window.history.replaceState({}, '', buildStorefrontNavigationPath(slug, '', { isPreview: isPreviewPathname(window.location.pathname) }));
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
                      color: 'var(--on-primary, #ffffff)',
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
                        color: 'var(--primary-strong, var(--primary))',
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
                  {selectedFauna.product_type === 'automotive' ? (() => {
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
                    const openDirectAuto = () => {
                      if (!itemWA.cleanNumber) {
                        alert('Nomor WhatsApp penjual belum dikonfigurasi di pengaturan katalog.');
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
                      setPurchaseQty(1);
                      setShowMarketplacesSubMenu(false);
                      setShowPurchaseOptions(true);
                    };
                    if (showDirect && showRekber) {
                      return (
                        <>
                          <button
                            type="button"
                            onClick={openRekberAuto}
                            className="btn-secondary catavor-detail-cta-secondary"
                            style={{
                              height: '45px',
                              padding: '0 1.4rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '0.9rem',
                              fontWeight: 700,
                              borderRadius: '0.5rem',
                              gap: '0.5rem',
                              cursor: 'pointer'
                            }}
                          >
                            <ShieldCheck size={16} style={{ flexShrink: 0 }} />
                            <span>Order via Rekber</span>
                          </button>
                          <button
                            type="button"
                            onClick={openDirectAuto}
                            className="btn-primary catavor-detail-cta-primary"
                            style={{
                              height: '45px',
                              padding: '0 2rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: 'var(--primary)',
                              borderColor: 'var(--primary)',
                              color: 'var(--on-primary, #ffffff)',
                              fontSize: '0.9rem',
                              fontWeight: 700,
                              borderRadius: '0.5rem',
                              gap: '0.5rem',
                              cursor: 'pointer',
                              boxShadow: '0 4px 14px var(--primary-glow)'
                            }}
                          >
                            <MessageCircle size={16} style={{ flexShrink: 0 }} />
                            <span>WA Langsung Penjual</span>
                          </button>
                        </>
                      );
                    }
                    return (
                      <button
                        type="button"
                        onClick={showRekber ? openRekberAuto : openDirectAuto}
                        className="btn-primary catavor-detail-cta-primary"
                        style={{
                          height: '45px',
                          padding: '0 2.5rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: 'var(--primary)',
                          borderColor: 'var(--primary)',
                          color: 'var(--on-primary, #ffffff)',
                          fontSize: '0.9rem',
                          fontWeight: 700,
                          borderRadius: '0.5rem',
                          gap: '0.5rem',
                          cursor: 'pointer',
                          boxShadow: '0 4px 14px var(--primary-glow)'
                        }}
                      >
                        {showRekber ? <ShieldCheck size={16} style={{ flexShrink: 0 }} /> : <MessageCircle size={16} style={{ flexShrink: 0 }} />}
                        <span>{showRekber ? 'Order via Rekber' : 'WA Langsung Penjual'}</span>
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
                    className="btn-primary catavor-detail-cta-primary"
                    style={{
                      height: '45px',
                      padding: '0 2.5rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: 'var(--primary)',
                      borderColor: 'var(--primary)',
                      color: 'var(--on-primary, #ffffff)',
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
                  )}
                  <button 
                    type="button"
                    onClick={() => handleShareItem(selectedFauna)}
                    className="btn-secondary catavor-detail-cta-secondary"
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
