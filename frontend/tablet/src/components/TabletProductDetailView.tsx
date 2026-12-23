import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Store as StoreIcon,
  MessageCircle,
  Share2,
  ShieldCheck,
  ArrowLeft,
  ChevronRight,
  ChevronLeft,
  ExternalLink,
  Flag,
  CheckCircle2,
  MoreVertical,
  Sparkles,
  Star,
  X,
  ZoomIn,
  Minus,
  Plus,
  Briefcase,
  HelpCircle,
  Scale,
  Shield,
} from 'lucide-react';
import { SharedProductSpecPanel } from '../../../shared/catalog/SharedProductSpecPanel';
import { StorefrontAttributionFooter } from '../../../shared/branding/StorefrontAttributionFooter';
import { SharedPublicProductCard } from '../../../shared/catalog/SharedPublicProductCard';
import { isProductFeatured, resolveGalleryImageFocus, resolveProductPromoDisplay } from '../../../shared/catalog/productFocusAndPromo';
import { applyThumbnailErrorFallback, toProductCardThumbnailUrl } from '../../../shared/media/productThumbnailUrl';
import { ProductImportantInfoSection } from './TabletAboutComponents';
import { AdSenseUnit } from './AdSenseUnit';
import { TabletPreviewBar } from './TabletPreviewBar';
import { useModalBackHandler, smartBack } from '../utils/navigation';
import { checkUrlSecurity } from '../utils/urlSecurity';
import {
  buildWALink,
  getCatalogItemUnit,
  isNonEmptyValue,
  resolveProductWAContact,
  type WAContactItem,
} from '../utils/tabletStorefrontContactHelpers';
import {
  formatMarketplacePlatformPreview,
  generateRekberMessage,
  getCleanDomain,
  getItemActionConfig,
  getMarketplaceCardLabel,
  getNormalizedPurchaseLinks,
  type NormalizedPurchaseLink,
} from '../utils/tabletProductDetailHelpers';
import type { ItemDetailHistoryMode } from '../../../shared/navigation/itemDetailHistory';

const TabletImageLightbox = React.lazy(() =>
  import('./TabletImageLightbox').then((m) => ({ default: m.TabletImageLightbox })),
);
const VideoPlayerEmbed = React.lazy(() =>
  import('./VideoEmbed').then((m) => ({ default: m.VideoPlayerEmbed })),
);
const FormattedText = React.lazy(() =>
  import('./FormattedText').then((m) => ({ default: m.FormattedText })),
);

export interface TabletProductDetailViewProps {
  selectedFauna: any;
  settings: any;
  platformSettings: Record<string, any>;
  adSettings: Record<string, any>;
  isPreviewMode?: boolean;
  isCompactTablet?: boolean;
  onBackToAdmin?: () => void;
  isTabletStoreSuspended: boolean;
  activeImageIndex: number;
  setActiveImageIndex: React.Dispatch<React.SetStateAction<number>>;
  storeWAContacts: WAContactItem[];
  formatRupiah: (num: number) => string;
  handleCloseDetail: () => void;
  onSelectPublicCategory?: (category: string) => void;
  handleSafeExternalRedirect: (rawUrl?: string, e?: React.MouseEvent) => void;
  handleDirectWhatsAppOrder: (item: any, qty: number) => void;
  handleShareItem: (item: any) => void;
  handleReportItem: (item: any) => void;
  getRecommendations: (fauna: any) => any[];
  fetchDetails: (id: number, options?: { historyMode?: ItemDetailHistoryMode; initialItem?: any }) => Promise<void>;
  isCurrentStoreOwner: () => boolean;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  trackAnalytics: (
    event: 'store_view' | 'product_view' | 'direct_wa_click' | 'marketplace_click' | 'rekber_click' | 'video_view',
    productId?: number,
    productType?: string,
    metaOrProductName?: string | { product_name?: string; platform?: string; [key: string]: any },
  ) => void;
  toastBannerNode: React.ReactNode;
  externalWarningModalNode: React.ReactNode;
  reportModalNode: React.ReactNode;
  unifiedShareModalNode: React.ReactNode;
}

export const TabletProductDetailView: React.FC<TabletProductDetailViewProps> = ({
  selectedFauna,
  settings,
  platformSettings,
  adSettings,
  isPreviewMode = false,
  isCompactTablet = false,
  onBackToAdmin,
  isTabletStoreSuspended,
  activeImageIndex,
  setActiveImageIndex,
  storeWAContacts,
  formatRupiah,
  handleCloseDetail,
  onSelectPublicCategory,
  handleSafeExternalRedirect,
  handleDirectWhatsAppOrder,
  handleShareItem,
  handleReportItem,
  getRecommendations,
  fetchDetails,
  isCurrentStoreOwner,
  showToast,
  trackAnalytics,
  toastBannerNode,
  externalWarningModalNode,
  reportModalNode,
  unifiedShareModalNode,
}) => {
  const [showLightbox, setShowLightbox] = useState<boolean>(false);
  const [lightboxIndex, setLightboxIndex] = useState<number>(0);
  const [showPurchaseModal, setShowPurchaseModal] = useState<boolean>(false);
  const [showMarketplacesSubMenu, setShowMarketplacesSubMenu] = useState<boolean>(false);
  const [showRekberExplainerModal, setShowRekberExplainerModal] = useState<boolean>(false);
  const [purchaseQty, setPurchaseQty] = useState<number>(1);
  const [showDetailActionDropdown, setShowDetailActionDropdown] = useState<boolean>(false);
  const detailActionDropdownRef = useRef<HTMLDivElement>(null);

  const detailTouchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const detailSwipedRef = useRef<boolean>(false);
  const [detailDragOffset, setDetailDragOffset] = useState<number>(0);
  const [isDetailDragging, setIsDetailDragging] = useState<boolean>(false);

  const [prevSelectedId, setPrevSelectedId] = useState(selectedFauna?.id);
  if (prevSelectedId !== selectedFauna?.id) {
    setPrevSelectedId(selectedFauna?.id);
    setShowPurchaseModal(false);
    setShowMarketplacesSubMenu(false);
    setShowRekberExplainerModal(false);
    setShowDetailActionDropdown(false);
    setShowLightbox(false);
  }

  useEffect(() => {
    if (!showDetailActionDropdown) return;
    const handleOutsideClick = () => {
      setShowDetailActionDropdown(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowDetailActionDropdown(false);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showDetailActionDropdown]);

  const closePurchaseModal = useCallback(() => {
    setShowPurchaseModal(false);
    setShowMarketplacesSubMenu(false);
  }, []);

  useModalBackHandler({
    isOpen: showPurchaseModal,
    onClose: closePurchaseModal,
    modalId: 'tablet-purchase-options-modal',
  });

  useModalBackHandler({
    isOpen: showPurchaseModal && showMarketplacesSubMenu,
    onClose: () => setShowMarketplacesSubMenu(false),
    modalId: 'tablet-purchase-marketplace-submenu',
  });

  useModalBackHandler({
    isOpen: showRekberExplainerModal,
    onClose: () => setShowRekberExplainerModal(false),
    modalId: 'tablet-rekber-explainer-modal',
  });
  const rekberExplainerModalNode = showRekberExplainerModal ? (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.72)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        zIndex: 120000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.25rem'
      }}
      onClick={() => setShowRekberExplainerModal(false)}
    >
      <div
        data-rekber-modal="true"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tablet-rekber-modal-title"
        className="catavor-public-modal"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '560px',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: '1rem',
          border: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.45)',
          overflow: 'hidden'
        }}
      >
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '1rem 1.35rem',
          borderBottom: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)',
          flexShrink: 0
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
            <div className="catavor-public-modal-icon" style={{
              width: '40px',
              height: '40px',
              borderRadius: '10px',
              backgroundColor: 'var(--primary-glow)',
              border: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--primary-strong, var(--primary))',
              flexShrink: 0
            }}>
              <ShieldCheck size={20} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h3 id="tablet-rekber-modal-title" style={{ fontSize: '1.02rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.01em' }}>
                Mengenal Layanan Rekber Syariah
              </h3>
              <p style={{ fontSize: '0.74rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 600, margin: '0.15rem 0 0 0' }}>
                Transparan - Amanah - Bebas Riba ({getCleanDomain(platformSettings.rekber_website_url)})
              </p>
            </div>
          </div>

          <button
            type="button"
            className="catavor-public-modal-control"
            onClick={() => setShowRekberExplainerModal(false)}
            aria-label="Tutup Modal Rekber Syariah"
            style={{
              minWidth: '44px',
              minHeight: '44px',
              borderRadius: '10px',
              border: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-card-hover)',
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: '1.25rem 1.35rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          color: 'var(--text-secondary)',
          fontSize: '0.84rem',
          lineHeight: 1.55
        }}>
          <div className="catavor-public-modal-card" style={{
            padding: '0.9rem 1rem',
            borderRadius: '0.65rem',
            backgroundColor: 'var(--bg-card-hover)',
            border: '1px solid var(--border-light)'
          }}>
            <p style={{ margin: 0, color: 'var(--text-primary)', fontSize: '0.82rem', lineHeight: 1.55 }}>
              <strong>Rekening Bersama (Rekber) Syariah</strong> adalah pihak penengah amanah (<em>Escrow Syariah</em>) yang bertugas memegang dana transaksi pembeli secara aman sampai barang/jasa diterima dan diverifikasi sesuai pesanan sebelum diteruskan ke penjual.
            </p>
          </div>

          <div>
            <h4 style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.03em', margin: '0 0 0.55rem 0' }}>
              Mengapa Menggunakan Rekber Syariah?
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.65rem' }}>
              <div className="catavor-public-modal-card" style={{ padding: '0.75rem', borderRadius: '0.6rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, fontSize: '0.8rem', marginBottom: '0.25rem' }}>
                  <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
                  <span>100% Anti-Penipuan</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.74rem', lineHeight: 1.4, color: 'var(--text-secondary)' }}>
                  Uang tidak akan diteruskan ke penjual sebelum pembeli memastikan barang diterima sesuai deskripsi.
                </p>
              </div>

              <div className="catavor-public-modal-card" style={{ padding: '0.75rem', borderRadius: '0.6rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, fontSize: '0.8rem', marginBottom: '0.25rem' }}>
                  <Shield size={15} style={{ flexShrink: 0 }} />
                  <span>Aman untuk Penjual</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.74rem', lineHeight: 1.4, color: 'var(--text-secondary)' }}>
                  Penjual mendapatkan kepastian dana telah disetor pembeli sebelum mengirimkan barang / memulai jasa.
                </p>
              </div>

              <div className="catavor-public-modal-card" style={{ padding: '0.75rem', borderRadius: '0.6rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, fontSize: '0.8rem', marginBottom: '0.25rem' }}>
                  <Scale size={15} style={{ flexShrink: 0 }} />
                  <span>Prinsip Muamalah</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.74rem', lineHeight: 1.4, color: 'var(--text-secondary)' }}>
                  Bebas riba dan spekulasi (<em>gharar</em>), berlandaskan akad amanah yang adil (<em>an taradhin</em>).
                </p>
              </div>

              <div className="catavor-public-modal-card" style={{ padding: '0.75rem', borderRadius: '0.6rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, fontSize: '0.8rem', marginBottom: '0.25rem' }}>
                  <MessageCircle size={15} style={{ flexShrink: 0 }} />
                  <span>Grup WA Resmi</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.74rem', lineHeight: 1.4, color: 'var(--text-secondary)' }}>
                  Koordinasi transaksi dipandu langsung oleh admin Rekber resmi via grup WhatsApp khusus.
                </p>
              </div>
            </div>
          </div>

          <div className="catavor-public-modal-card" style={{ padding: '0.85rem 1rem', borderRadius: '0.65rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
            <h4 style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.5rem 0' }}>
              Alur Transaksi 5 Langkah:
            </h4>
            <ol style={{ margin: 0, paddingLeft: '1.15rem', fontSize: '0.76rem', display: 'flex', flexDirection: 'column', gap: '0.45rem', color: 'var(--text-secondary)' }}>
              <li><strong style={{ color: 'var(--text-primary)' }}>Hubungi Penjual:</strong> Pembeli mengontak WhatsApp penjual dengan format pesan resmi permohonan transaksi via Rekber Syariah.</li>
              <li><strong style={{ color: 'var(--text-primary)' }}>Pendaftaran Transaksi:</strong> Penjual / Pembeli mendaftarkan detail transaksi ke website {getCleanDomain(platformSettings.rekber_website_url)} atau langsung menghubungi admin resmi Rekber Syariah.</li>
              <li><strong style={{ color: 'var(--text-primary)' }}>Pembuatan Grup WA Resmi:</strong> Admin Rekber Syariah membuat grup WhatsApp khusus yang beranggotakan Admin Rekber, Pembeli, dan Penjual untuk memandu transaksi.</li>
              <li><strong style={{ color: 'var(--text-primary)' }}>Penyetoran Dana &amp; Pengiriman:</strong> Pembeli menyetorkan dana aman ke Rekening Bersama Syariah, lalu penjual mengirimkan barang / memulai jasa.</li>
              <li><strong style={{ color: 'var(--text-primary)' }}>Verifikasi &amp; Pencairan Dana:</strong> Barang diterima dan diperiksa pembeli. Setelah sesuai kesepakatan, dana di Rekber Syariah langsung dicairkan ke rekening penjual.</li>
            </ol>
          </div>
        </div>

        <div style={{
          padding: '0.85rem 1.35rem',
          borderTop: '1px solid var(--border-light)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          backgroundColor: 'var(--bg-card)',
          flexShrink: 0
        }}>
          <a
            href={platformSettings.rekber_website_url || 'https://rekbersyariah.com'}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => handleSafeExternalRedirect(platformSettings.rekber_website_url || 'https://rekbersyariah.com', e)}
            style={{
              minHeight: '44px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.8rem',
              color: 'var(--primary-strong, var(--primary))',
              fontWeight: 700,
              textDecoration: 'none'
            }}
          >
            <span>Kunjungi {getCleanDomain(platformSettings.rekber_website_url)}</span>
            <ExternalLink size={14} />
          </a>

          <button
            type="button"
            className="catavor-public-modal-control"
            onClick={() => setShowRekberExplainerModal(false)}
            style={{
              minHeight: '44px',
              padding: '0 1.4rem',
              borderRadius: '0.55rem',
              backgroundColor: 'var(--primary)',
              color: 'var(--on-primary, #ffffff)',
              border: 'none',
              fontSize: '0.84rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            Saya Paham
          </button>
        </div>
      </div>
    </div>
  ) : null;

    const galleryImages: string[] = (selectedFauna.detailed_info?.images && Array.isArray(selectedFauna.detailed_info.images) && selectedFauna.detailed_info.images.length > 0)
      ? selectedFauna.detailed_info.images
      : (selectedFauna.image_url ? [selectedFauna.image_url] : []);
    const totalGalleryImages = galleryImages.length;
    const currentImgIdx = Math.min(activeImageIndex, Math.max(0, totalGalleryImages - 1));
    const currentImageSrc = galleryImages[currentImgIdx] || selectedFauna.image_url || 'https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?auto=format&fit=crop&w=600&q=80';
    const actionConfig = getItemActionConfig(selectedFauna, platformSettings?.rekber_partner_name);
    const ActionIcon = actionConfig.Icon;
    const minOrderVal = selectedFauna.min_order || selectedFauna.attributes?.min_order || 1;
    const maxOrderVal = selectedFauna.max_order || selectedFauna.attributes?.max_order;
    const itemUnit = getCatalogItemUnit(selectedFauna);

    return (
      <div
        className="animate-fade-in catavor-detail-page"
        data-detail-context="public"
        style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'transparent' }}
      >
        {/* Sticky Preview Bar (ONLY in Preview Mode) + Detail Top Bar */}
        {isPreviewMode && (
          <div style={{ position: 'sticky', top: 0, zIndex: 110 }}>
            <TabletPreviewBar
              slug={settings?.slug || ''}
              settings={settings}
              selectedItemId={selectedFauna?.id || null}
              isCompact={isCompactTablet}
              onBackToAdmin={onBackToAdmin}
              onToast={showToast}
            />
          </div>
        )}
        <div className="catavor-detail-topbar" style={{
          position: 'sticky',
          top: isPreviewMode ? '49px' : 0,
          backgroundColor: 'var(--bg-card)',
          borderBottom: '1px solid var(--border-light)',
          padding: '0.85rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          zIndex: 100,
          backdropFilter: 'blur(16px)'
        }}>
          {/* Left: Back Button & Breadcrumbs */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <button
              type="button"
              onClick={() => smartBack(handleCloseDetail)}
              aria-label="Kembali"
              style={{
                width: '44px',
                height: '44px',
                minWidth: '44px',
                minHeight: '44px',
                backgroundColor: 'var(--bg-card-hover)',
                border: '1px solid var(--border-light)',
                borderRadius: '10px',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                transition: 'all 0.15s ease'
              }}
              title="Kembali ke Katalog"
            >
              <ArrowLeft size={18} />
            </button>

            <nav style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.86rem' }}>
              <span
                onClick={handleCloseDetail}
                style={{ color: 'var(--text-secondary)', cursor: 'pointer', fontWeight: 600 }}
                title="Ke Katalog Utama"
              >
                Katalog
              </span>
              <ChevronRight size={13} style={{ color: 'var(--text-muted)' }} />
              {!isPreviewMode && typeof onSelectPublicCategory === 'function' && String(selectedFauna.class || '').trim() ? (
                <button
                  type="button"
                  onClick={() => onSelectPublicCategory(String(selectedFauna.class || '').trim())}
                  style={{
                    background: 'none',
                    border: 'none',
                    minHeight: '44px',
                    minWidth: '44px',
                    padding: '0.2rem 0.35rem',
                    margin: '-0.2rem -0.35rem',
                    fontFamily: 'inherit',
                    fontSize: 'inherit',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontWeight: 600,
                    borderRadius: '4px',
                  }}
                  title={`Lihat semua item kategori ${String(selectedFauna.class || '').trim()}`}
                >
                  {String(selectedFauna.class || '').trim().toUpperCase()}
                </button>
              ) : (
                <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                  {selectedFauna.class ? selectedFauna.class.toUpperCase() : 'PRODUK'}
                </span>
              )}
              <ChevronRight size={13} style={{ color: 'var(--text-muted)' }} />
              <span style={{ color: 'var(--primary-strong, var(--primary))', fontWeight: 800, maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {selectedFauna.name}
              </span>
            </nav>
          </div>

          {/* Right: Actions Menu */}
          <div style={{ position: 'relative' }} ref={detailActionDropdownRef}>
            <button
              type="button"
              aria-label="Opsi produk"
              aria-expanded={showDetailActionDropdown}
              onClick={(e) => {
                e.stopPropagation();
                setShowDetailActionDropdown(prev => !prev);
              }}
              style={{
                width: '44px',
                height: '44px',
                minWidth: '44px',
                minHeight: '44px',
                backgroundColor: showDetailActionDropdown ? 'var(--primary-glow)' : 'var(--bg-card-hover)',
                border: showDetailActionDropdown ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                borderRadius: '10px',
                color: showDetailActionDropdown ? 'var(--primary-strong, var(--primary))' : 'var(--text-secondary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
              title="Opsi Produk"
            >
              <MoreVertical size={18} />
            </button>

            {showDetailActionDropdown && (
              <div
                className="catavor-action-popover"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  right: 0,
                  width: '180px',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  borderRadius: '10px',
                  boxShadow: '0 10px 25px rgba(0,0,0,0.25)',
                  padding: '0.35rem',
                  zIndex: 50,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px'
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {!isPreviewMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowDetailActionDropdown(false);
                      handleReportItem(selectedFauna);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.55rem',
                      width: '100%',
                      minHeight: '44px',
                      padding: '0.55rem 0.65rem',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      color: 'var(--status-closed-text, #991b1b)',
                      background: 'none',
                      border: 'none',
                      borderRadius: '0.4rem',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <Flag size={14} />
                    <span>Laporkan Item</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Detail Content (Tablet 2-Column Responsive Flow) */}
        <div style={{ flex: 1, padding: '1.75rem 1.5rem 120px', maxWidth: '1024px', width: '100%', margin: '0 auto', boxSizing: 'border-box' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.15fr)', gap: '2rem', alignItems: 'start' }}>
            {/* Left Column: Media Gallery */}
            <div style={{ position: 'sticky', top: '80px' }}>
              <div 
                className="catavor-detail-gallery-frame"
                style={{
                  position: 'relative',
                  borderRadius: '1.15rem',
                  overflow: 'hidden',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)',
                  touchAction: totalGalleryImages > 1 ? 'pan-y' : 'auto',
                  userSelect: 'none',
                  WebkitUserSelect: 'none'
                }}
                onTouchStart={(e) => {
                  if (totalGalleryImages > 1 && e.touches.length === 1) {
                    const touch = e.touches[0];
                    detailTouchStartRef.current = { x: touch.clientX, y: touch.clientY, time: Date.now() };
                    detailSwipedRef.current = false;
                    setIsDetailDragging(true);
                    setDetailDragOffset(0);
                  }
                }}
                onTouchMove={(e) => {
                  if (!detailTouchStartRef.current || e.touches.length !== 1) return;
                  const touch = e.touches[0];
                  const dx = touch.clientX - detailTouchStartRef.current.x;
                  const dy = touch.clientY - detailTouchStartRef.current.y;
                  if (Math.abs(dx) > Math.abs(dy)) {
                    setDetailDragOffset(dx * 0.42);
                    if (Math.abs(dx) > 10) {
                      detailSwipedRef.current = true;
                    }
                  }
                }}
                onTouchEnd={(e) => {
                  setIsDetailDragging(false);
                  setDetailDragOffset(0);
                  if (detailTouchStartRef.current && totalGalleryImages > 1) {
                    const touch = e.changedTouches[0];
                    const dx = touch.clientX - detailTouchStartRef.current.x;
                    const dy = touch.clientY - detailTouchStartRef.current.y;
                    const dt = Date.now() - detailTouchStartRef.current.time;
                    if (Math.abs(dx) >= 35 && Math.abs(dx) > Math.abs(dy) * 1.1 && dt < 600) {
                      detailSwipedRef.current = true;
                      if (dx < 0) {
                        setActiveImageIndex((currentImgIdx + 1) % totalGalleryImages);
                      } else {
                        setActiveImageIndex((currentImgIdx - 1 + totalGalleryImages) % totalGalleryImages);
                      }
                    }
                  }
                  setTimeout(() => {
                    detailSwipedRef.current = false;
                  }, 180);
                  detailTouchStartRef.current = null;
                }}
                onTouchCancel={() => {
                  setIsDetailDragging(false);
                  setDetailDragOffset(0);
                  detailTouchStartRef.current = null;
                  detailSwipedRef.current = false;
                }}
                onMouseDown={(e) => {
                  if (totalGalleryImages > 1) {
                    detailTouchStartRef.current = { x: e.clientX, y: e.clientY, time: Date.now() };
                    detailSwipedRef.current = false;
                    setIsDetailDragging(true);
                    setDetailDragOffset(0);
                  }
                }}
                onMouseMove={(e) => {
                  if (!detailTouchStartRef.current || !isDetailDragging) return;
                  const dx = e.clientX - detailTouchStartRef.current.x;
                  const dy = e.clientY - detailTouchStartRef.current.y;
                  if (Math.abs(dx) > Math.abs(dy)) {
                    setDetailDragOffset(dx * 0.42);
                    if (Math.abs(dx) > 10) {
                      detailSwipedRef.current = true;
                    }
                  }
                }}
                onMouseUp={(e) => {
                  if (!isDetailDragging) return;
                  setIsDetailDragging(false);
                  setDetailDragOffset(0);
                  if (detailTouchStartRef.current && totalGalleryImages > 1) {
                    const dx = e.clientX - detailTouchStartRef.current.x;
                    const dy = e.clientY - detailTouchStartRef.current.y;
                    const dt = Date.now() - detailTouchStartRef.current.time;
                    if (Math.abs(dx) >= 35 && Math.abs(dx) > Math.abs(dy) * 1.1 && dt < 600) {
                      detailSwipedRef.current = true;
                      if (dx < 0) {
                        setActiveImageIndex((currentImgIdx + 1) % totalGalleryImages);
                      } else {
                        setActiveImageIndex((currentImgIdx - 1 + totalGalleryImages) % totalGalleryImages);
                      }
                    }
                  }
                  setTimeout(() => {
                    detailSwipedRef.current = false;
                  }, 180);
                  detailTouchStartRef.current = null;
                }}
                onMouseLeave={() => {
                  if (isDetailDragging) {
                    setIsDetailDragging(false);
                    setDetailDragOffset(0);
                    detailTouchStartRef.current = null;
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
                    aspectRatio: '1 / 1',
                    objectFit: 'contain',
                    objectPosition: 'center',
                    backgroundColor: 'var(--bg-deep)',
                    display: 'block',
                    cursor: 'zoom-in',
                    transform: detailDragOffset !== 0 ? `translateX(${detailDragOffset}px)` : 'none',
                    transition: isDetailDragging ? 'none' : 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
                    userSelect: 'none',
                    WebkitUserSelect: 'none'
                  }}
                  onClick={() => {
                    if (detailSwipedRef.current) {
                      detailSwipedRef.current = false;
                      return;
                    }
                    setLightboxIndex(currentImgIdx);
                    setShowLightbox(true);
                  }}
                  onError={(e) => {
                    e.currentTarget.src = 'https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?auto=format&fit=crop&w=600&q=80';
                  }}
                />

                {/* Floating Prev Button */}
                {totalGalleryImages > 1 && (
                  <button
                    type="button"
                    aria-label="Foto Sebelumnya"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveImageIndex((currentImgIdx - 1 + totalGalleryImages) % totalGalleryImages);
                    }}
                    className="catavor-gallery-arrow"
                    style={{ left: '0.5rem' }}
                  >
                    <ChevronLeft size={16} />
                  </button>
                )}

                {/* Floating Next Button */}
                {totalGalleryImages > 1 && (
                  <button
                    type="button"
                    aria-label="Foto Selanjutnya"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveImageIndex((currentImgIdx + 1) % totalGalleryImages);
                    }}
                    className="catavor-gallery-arrow"
                    style={{ right: '0.5rem' }}
                  >
                    <ChevronRight size={16} />
                  </button>
                )}

                {/* Counter Pill */}
                {totalGalleryImages > 1 && (
                  <div style={{
                    position: 'absolute',
                    top: '0.75rem',
                    right: '0.75rem',
                    backgroundColor: 'rgba(15, 23, 42, 0.75)',
                    color: '#ffffff',
                    padding: '0.25rem 0.65rem',
                    borderRadius: '999px',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    backdropFilter: 'blur(8px)',
                    zIndex: 5
                  }}>
                    {currentImgIdx + 1} / {totalGalleryImages}
                  </div>
                )}

                {/* Zoom Hint */}
                <div className="catavor-gallery-hint" style={{
                  position: 'absolute',
                  bottom: '0.75rem',
                  left: '0.75rem',
                  backgroundColor: 'rgba(15, 23, 42, 0.65)',
                  color: '#ffffff',
                  padding: '0.25rem 0.6rem',
                  borderRadius: '6px',
                  fontSize: '0.72rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  backdropFilter: 'blur(8px)',
                  zIndex: 5
                }}>
                  <ZoomIn size={12} />
                  <span>{totalGalleryImages > 1 ? 'Geser foto atau perbesar' : 'Perbesar Foto'}</span>
                </div>
              </div>

              {/* Thumbnail Track */}
              {totalGalleryImages > 1 && (
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem', overflowX: 'auto', paddingBottom: '4px' }}>
                  {galleryImages.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      aria-label={`Lihat foto ${idx + 1}`}
                      onClick={() => setActiveImageIndex(idx)}
                      style={{
                        padding: 0,
                        border: idx === currentImgIdx ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                        borderRadius: '0.5rem',
                        overflow: 'hidden',
                        width: '56px',
                        height: '56px',
                        cursor: 'pointer',
                        flexShrink: 0,
                        backgroundColor: 'var(--bg-deep)'
                      }}
                    >
                      <img
                        src={toProductCardThumbnailUrl(img)}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: resolveGalleryImageFocus(selectedFauna, idx) }}
                        onError={(e) => {
                          applyThumbnailErrorFallback(e.currentTarget, img);
                        }}
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right Column: Product Info & Specs */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div className="catavor-detail-hero-info">
                {(() => {
                  const promo = resolveProductPromoDisplay(selectedFauna.price, selectedFauna.compare_at_price);
                  return (
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.45rem' }}>
                      <span style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--primary-strong, var(--primary))', letterSpacing: '-0.02em' }}>
                        {formatRupiah(selectedFauna.price)}
                      </span>
                      {promo.hasDiscount && promo.compareAtPrice !== null && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <del style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--text-muted, #94a3b8)' }}>
                            {formatRupiah(promo.compareAtPrice)}
                          </del>
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            padding: '0.14rem 0.45rem',
                            borderRadius: '999px',
                            fontSize: '0.74rem',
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

                {/* Badges Row */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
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

                  {selectedFauna.product_type !== 'service' && selectedFauna.product_type !== 'property' && selectedFauna.product_type !== 'automotive' && minOrderVal > 1 && (
                    <span className="catavor-detail-tag">
                      {selectedFauna.product_type === 'food' ? 'Min. Pesanan' : 'Min. Beli'}: {minOrderVal} {itemUnit}
                    </span>
                  )}

                  {selectedFauna.product_type !== 'property' && selectedFauna.product_type !== 'automotive' && maxOrderVal && maxOrderVal > 0 && (
                    <span className="catavor-detail-tag">
                      {selectedFauna.product_type === 'food' ? 'Maks. Pesanan' : (selectedFauna.product_type === 'service' ? 'Maks. Pemesanan' : 'Maks. Beli')}: {maxOrderVal} {itemUnit}
                    </span>
                  )}
                </div>

                <h1 className="catavor-detail-title" style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-heading)', margin: '0 0 0.5rem 0', lineHeight: 1.3 }}>
                  {selectedFauna.name}
                </h1>

                {(selectedFauna.product_type === 'fauna' || selectedFauna.product_type === 'plant') && isNonEmptyValue(selectedFauna.scientific_name) && (
                  <div style={{ fontStyle: 'italic', fontSize: '0.92rem', color: 'var(--primary-strong, var(--primary))', marginBottom: '0.85rem' }}>
                    {selectedFauna.scientific_name}
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>Kategori:</span>
                  {!isPreviewMode && typeof onSelectPublicCategory === 'function' && String(selectedFauna.class || '').trim() ? (
                    <button
                      type="button"
                      className="catavor-detail-category-pill catavor-detail-category-pill--clickable"
                      onClick={() => onSelectPublicCategory(String(selectedFauna.class || '').trim())}
                      style={{ minHeight: '44px', paddingInline: '0.78rem' }}
                      aria-label={`Lihat semua item kategori ${String(selectedFauna.class || '').trim()}`}
                      title={`Filter etalase berdasarkan kategori ${String(selectedFauna.class || '').trim()}`}
                    >
                      <span>{String(selectedFauna.class || '').trim().toUpperCase()}</span>
                      <ChevronRight size={14} aria-hidden="true" style={{ opacity: 0.8, flexShrink: 0 }} />
                    </button>
                  ) : (
                    <span className="catavor-detail-category-pill">
                      {selectedFauna.class ? selectedFauna.class.toUpperCase() : 'UMUM'}
                    </span>
                  )}
                </div>
              </div>

              {/* Unified Product Specifications (Highlight Strip + Structured Rows) */}
              <SharedProductSpecPanel item={selectedFauna} variant="tablet-full" />

              {/* Product Description */}
              <div className="catavor-detail-desc-section">
                <h3 className="catavor-detail-section-heading" style={{ fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-heading)', margin: '0 0 0.5rem 0' }}>
                  Deskripsi Lengkap
                </h3>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                  <React.Suspense fallback={<span>{selectedFauna.description || 'Tidak ada deskripsi rinci untuk produk ini.'}</span>}>
                    <FormattedText text={selectedFauna.description || 'Tidak ada deskripsi rinci untuk produk ini.'} />
                  </React.Suspense>
                </div>
              </div>

              {/* Important Information with Dynamic Contextual Action Buttons & Policy Guidance */}
              <ProductImportantInfoSection item={selectedFauna} isMobile={false} />

              {!isPreviewMode && (
              <AdSenseUnit
                storePlan={settings?.plan}
                isAdminView={false}
                isPublicCatalog={true}
                itemCount={selectedFauna ? 1 : 0}
                isSuspended={isTabletStoreSuspended}
                dormancyStatus={settings?.dormancy_status}
                isBlacklisted={Boolean(settings?.is_blacklisted)}
                slotType="product_detail"
                settings={adSettings}
              />
              )}

              {/* Video Embed Player if available */}
              {selectedFauna.video_url && (
                <div className="catavor-detail-video-section" style={{ marginTop: '0.5rem' }}>
                  <h3 style={{ fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.5rem 0' }}>
                    Video Preview Produk
                  </h3>
                  <React.Suspense fallback={null}>
                    <VideoPlayerEmbed
                      url={selectedFauna.video_url}
                      title={`Video ${selectedFauna.name}`}
                      onVideoInteract={() => trackAnalytics('video_view', selectedFauna.id, selectedFauna.product_type, selectedFauna.name)}
                    />
                  </React.Suspense>
                </div>
              )}
            </div>
          </div>

          {/* Recommendations Section (Koleksi Serupa) */}
          {(() => {
            const recs = getRecommendations(selectedFauna);
            if (!recs || recs.length === 0) return null;
            return (
              <div className="catavor-detail-recs-section" style={{ marginTop: '3rem', borderTop: '1px solid var(--border-light)', paddingTop: '2rem' }}>
                <div style={{ marginBottom: '1.25rem' }}>
                  <div className="catavor-detail-tag" style={{
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    marginBottom: '0.4rem'
                  }}>
                    <Sparkles size={12} />
                    <span>Koleksi Serupa &amp; Pilihan</span>
                  </div>
                  <h3 className="catavor-detail-section-heading" style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-heading)', margin: 0 }}>
                    Rekomendasi Katalog Lainnya
                  </h3>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.25rem', marginBottom: 0 }}>
                    Eksplorasi pilihan produk dan layanan menarik lainnya dari toko ini
                  </p>
                </div>

                <div className="tablet-recs-grid">
                  {recs.map(rec => (
                    <SharedPublicProductCard
                      key={rec.id}
                      item={rec}
                      variant="recommendation"
                      className="tablet-catalog-card"
                      headingLevel="h4"
                      formatPrice={(p) => formatRupiah(Number(p || 0))}
                      fallbackImageUrl="https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?auto=format&fit=crop&w=600&q=80"
                      onSelect={(it) => fetchDetails(it.id, { initialItem: it })}
                    />
                  ))}
                </div>
              </div>
            );
          })()}
          {settings && (
            <StorefrontAttributionFooter
              plan={settings.plan}
              storeTitle={settings.store_title}
              storeSlug={settings.slug}
            />
          )}
        </div>

        {/* Sticky Bottom Action Bar (Identical to Desktop) */}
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
          borderTop: '1px solid var(--border-light)',
          padding: '0.85rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          zIndex: 100,
          boxShadow: '0 -4px 20px rgba(0, 0, 0, 0.08)'
        }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
              Harga Produk
            </span>
            {(() => {
              const stickyPromo = resolveProductPromoDisplay(selectedFauna.price, selectedFauna.compare_at_price);
              return (
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--primary-strong, var(--primary))' }}>
                    {formatRupiah(selectedFauna.price)}
                  </span>
                  {stickyPromo.hasDiscount && stickyPromo.compareAtPrice !== null && (
                    <>
                      <del style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted, #94a3b8)' }}>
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

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              type="button"
              className="catavor-detail-cta-secondary"
              onClick={() => smartBack(handleCloseDetail)}
              aria-label="Kembali"
              style={{
                minHeight: '44px',
                padding: '0 1.25rem',
                borderRadius: '0.55rem',
                backgroundColor: 'var(--bg-card-hover)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-light)',
                fontWeight: 600,
                fontSize: '0.86rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem'
              }}
            >
              <ArrowLeft size={16} />
              <span>Kembali</span>
            </button>

            {selectedFauna.product_type === 'automotive' ? (() => {
              const autoRekberRaw = selectedFauna.detailed_info?.enable_wa_rekber !== undefined
                ? Boolean(selectedFauna.detailed_info.enable_wa_rekber)
                : (selectedFauna.attributes?.enable_wa_rekber !== undefined ? Boolean(selectedFauna.attributes.enable_wa_rekber) : false);
              const autoDirectRaw = selectedFauna.detailed_info?.enable_wa_direct !== undefined
                ? Boolean(selectedFauna.detailed_info.enable_wa_direct)
                : (selectedFauna.attributes?.enable_wa_direct !== undefined ? Boolean(selectedFauna.attributes.enable_wa_direct) : true);
              const itemWA = resolveProductWAContact(selectedFauna, storeWAContacts, settings?.whatsapp_number);
              const hasPhone = Boolean(itemWA.cleanNumber);
              const showDirect = hasPhone && settings?.enable_wa_direct !== false && autoDirectRaw;
              const showRekber = hasPhone && settings?.enable_wa_rekber !== false && autoRekberRaw && platformSettings?.rekber_enabled !== '0';
              const openDirectAuto = () => {
                if (!itemWA.cleanNumber) {
                  showToast('Nomor WhatsApp penjual belum dikonfigurasi.', 'error');
                  return;
                }
                if (isCurrentStoreOwner()) {
                  showToast('Mode Pratinjau: Membuka uji tautan WhatsApp (tidak dihitung ke analitik)', 'info');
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
                const msg = `Halo *${settings?.store_title || 'Catavor'}*, saya tertarik dengan unit otomotif berikut:\n*${selectedFauna.name}* (Harga: ${formatRupiah(selectedFauna.price)})${specLine}\n\nMohon info ketersediaan, detail kondisi, dan jadwal cek unit langsung. Terima kasih.`;
                window.open(buildWALink(itemWA.cleanNumber, msg), '_blank', 'noopener,noreferrer');
              };
              const openRekberAuto = () => {
                setPurchaseQty(1);
                setShowMarketplacesSubMenu(false);
                setShowPurchaseModal(true);
              };
              if (showDirect && showRekber) {
                return (
                  <>
                    <button
                      type="button"
                      className="catavor-detail-cta-secondary"
                      onClick={openRekberAuto}
                      style={{
                        minHeight: '44px',
                        padding: '0 1.15rem',
                        borderRadius: '0.55rem',
                        backgroundColor: 'var(--bg-card-hover)',
                        color: 'var(--text-primary)',
                        border: '1px solid var(--border-light)',
                        fontWeight: 700,
                        fontSize: '0.86rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem'
                      }}
                    >
                      <ShieldCheck size={16} />
                      <span>Order via Rekber</span>
                    </button>
                    <button
                      type="button"
                      className="catavor-detail-cta-primary"
                      onClick={openDirectAuto}
                      style={{
                        minHeight: '44px',
                        padding: '0 1.4rem',
                        borderRadius: '0.55rem',
                        backgroundColor: 'var(--primary)',
                        color: 'var(--on-primary, #ffffff)',
                        border: 'none',
                        fontWeight: 700,
                        fontSize: '0.9rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        boxShadow: '0 4px 14px var(--primary-glow)'
                      }}
                    >
                      <MessageCircle size={17} />
                      <span>WA Langsung Penjual</span>
                    </button>
                  </>
                );
              }
              return (
                <button
                  type="button"
                  className="catavor-detail-cta-primary"
                  onClick={showRekber ? openRekberAuto : openDirectAuto}
                  style={{
                    minHeight: '44px',
                    padding: '0 1.65rem',
                    borderRadius: '0.55rem',
                    backgroundColor: 'var(--primary)',
                    color: 'var(--on-primary, #ffffff)',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    boxShadow: '0 4px 14px var(--primary-glow)'
                  }}
                >
                  {showRekber ? <ShieldCheck size={17} /> : <MessageCircle size={17} />}
                  <span>{showRekber ? 'Order via Rekber' : 'WA Langsung Penjual'}</span>
                </button>
              );
            })() : (
              <button
                type="button"
                className="catavor-detail-cta-primary"
                onClick={() => {
                  setPurchaseQty(minOrderVal);
                  setShowMarketplacesSubMenu(false);
                  setShowPurchaseModal(true);
                }}
                style={{
                  minHeight: '44px',
                  padding: '0 1.65rem',
                  borderRadius: '0.55rem',
                  backgroundColor: 'var(--primary)',
                  color: 'var(--on-primary, #ffffff)',
                  border: 'none',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  boxShadow: '0 4px 14px var(--primary-glow)'
                }}
              >
                <ActionIcon size={17} />
                <span>{actionConfig.fullLabel}</span>
              </button>
            )}

            <button
              type="button"
              className="catavor-detail-cta-secondary"
              onClick={() => handleShareItem(selectedFauna)}
              style={{
                minHeight: '44px',
                padding: '0 1.15rem',
                borderRadius: '0.55rem',
                backgroundColor: 'var(--bg-card-hover)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-light)',
                fontWeight: 600,
                fontSize: '0.86rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem'
              }}
            >
              <Share2 size={16} />
              <span>Bagikan</span>
            </button>
          </div>
        </div>

        {/* Purchase Options Dialog (Full Channel Parity + Tablet Ergonomics) */}
        {showPurchaseModal && (() => {
          const normalizedLinks = getNormalizedPurchaseLinks(selectedFauna);
          const isItemWARekberEnabled = selectedFauna.detailed_info?.enable_wa_rekber !== undefined
            ? Boolean(selectedFauna.detailed_info.enable_wa_rekber)
            : (selectedFauna.attributes?.enable_wa_rekber !== undefined ? Boolean(selectedFauna.attributes.enable_wa_rekber) : true);
          const isItemWADirectEnabled = selectedFauna.detailed_info?.enable_wa_direct !== undefined
            ? Boolean(selectedFauna.detailed_info.enable_wa_direct)
            : (selectedFauna.attributes?.enable_wa_direct !== undefined ? Boolean(selectedFauna.attributes.enable_wa_direct) : true);
          const isProperty = selectedFauna.product_type === 'property';
          const isAutomotive = selectedFauna.product_type === 'automotive';
          const effectiveItemWARekber = selectedFauna.detailed_info?.enable_wa_rekber !== undefined
            ? Boolean(selectedFauna.detailed_info.enable_wa_rekber)
            : (selectedFauna.attributes?.enable_wa_rekber !== undefined ? Boolean(selectedFauna.attributes.enable_wa_rekber) : !isAutomotive);
          const isService = selectedFauna.product_type === 'service';
          const itemWA = resolveProductWAContact(selectedFauna, storeWAContacts, settings?.whatsapp_number);
          const hasPhone = Boolean(itemWA.cleanNumber);
          const showRekberOption = !isProperty && hasPhone && settings?.enable_wa_rekber !== false && effectiveItemWARekber && platformSettings?.rekber_enabled !== '0';
          const showDirectOption = hasPhone && settings?.enable_wa_direct !== false && isItemWADirectEnabled;
          const hasAnyOptions = (isAutomotive ? false : normalizedLinks.length > 0) || showRekberOption || showDirectOption;
          const HeaderIcon = actionConfig.Icon;

          const renderMarketplaceLinkCard = (link: NormalizedPurchaseLink, keyIndex: number) => {
            const fullUrl = link.url.startsWith('http://') || link.url.startsWith('https://') ? link.url : `https://${link.url}`;
            const sec = checkUrlSecurity(fullUrl);
            return (
              <a
                key={keyIndex}
                href={sec.isSafe ? sec.sanitizedUrl : '#'}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (isCurrentStoreOwner()) {
                    showToast('Mode Pratinjau: Membuka uji tautan toko online (tidak dihitung ke analitik)', 'info');
                  } else {
                    trackAnalytics('marketplace_click', selectedFauna.id, selectedFauna.product_type, {
                      product_name: selectedFauna.name,
                      platform: link.platform
                    });
                  }
                  handleSafeExternalRedirect(link.url, e);
                }}
                className="catavor-public-modal-card catavor-purchase-marketplace-item"
                style={{
                  minHeight: '52px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.85rem',
                  padding: '0.72rem 1rem',
                  borderRadius: '0.75rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card-hover)',
                  color: 'var(--text-primary)',
                  textDecoration: 'none',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)',
                  flexShrink: 0
                }}
              >
                <div className="catavor-public-modal-icon" style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '0.55rem',
                  backgroundColor: 'var(--primary-glow)',
                  color: 'var(--primary-strong, var(--primary))',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  {isService ? <Briefcase size={18} /> : <StoreIcon size={18} />}
                </div>
                <span style={{
                  flex: 1,
                  minWidth: 0,
                  fontSize: '0.9rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  lineHeight: 1.3,
                  whiteSpace: 'normal',
                  overflowWrap: 'break-word'
                }}>
                  {getMarketplaceCardLabel(link.platform, selectedFauna.product_type)}
                </span>
                <ExternalLink size={16} style={{ color: 'var(--primary-strong, var(--primary))', opacity: 0.9, flexShrink: 0 }} />
              </a>
            );
          };

          return (
            <div
              onClick={closePurchaseModal}
              style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.7)',
                backdropFilter: 'blur(8px)',
                WebkitBackdropFilter: 'blur(8px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 9999,
                padding: '1.25rem'
              }}
            >
              <div
                data-purchase-modal="true"
                role="dialog"
                aria-modal="true"
                aria-labelledby="tablet-purchase-modal-title"
                className="catavor-public-modal"
                onClick={(e) => e.stopPropagation()}
                style={{
                  width: '100%',
                  maxWidth: '520px',
                  maxHeight: '85vh',
                  backgroundColor: 'var(--bg-card)',
                  borderRadius: '1.15rem',
                  border: '1px solid var(--border-light)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  boxShadow: '0 20px 50px rgba(0, 0, 0, 0.35)'
                }}
              >
                {/* Sticky Header */}
                <div style={{
                  padding: '1.05rem 1.35rem',
                  borderBottom: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  flexShrink: 0
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0 }}>
                    <div className="catavor-public-modal-icon" style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '0.6rem',
                      backgroundColor: 'var(--primary-glow)',
                      color: 'var(--primary-strong, var(--primary))',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      {showMarketplacesSubMenu
                        ? (isService ? <Briefcase size={19} /> : <StoreIcon size={19} />)
                        : <HeaderIcon size={19} />}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <h3 id="tablet-purchase-modal-title" style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
                        {showMarketplacesSubMenu
                          ? actionConfig.marketplaceSubmenuTitle
                          : actionConfig.modalTitle}
                      </h3>
                      <span style={{ fontSize: '0.73rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, display: 'block', marginTop: '0.1rem' }}>
                        {showMarketplacesSubMenu
                          ? actionConfig.marketplaceSubmenuSubtitle(normalizedLinks.length)
                          : `${actionConfig.badgeText} - Transaksi Resmi`}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="catavor-public-modal-control"
                    onClick={closePurchaseModal}
                    aria-label="Tutup Dialog Pembelian"
                    style={{
                      minWidth: '44px',
                      minHeight: '44px',
                      borderRadius: '0.55rem',
                      backgroundColor: 'var(--bg-card-hover)',
                      border: '1px solid var(--border-light)',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Scrollable Body */}
                <div style={{
                  padding: '1.1rem 1.35rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.8rem',
                  flex: 1,
                  minHeight: 0,
                  overflowY: showMarketplacesSubMenu ? 'hidden' : 'auto',
                  overscrollBehavior: 'contain',
                  WebkitOverflowScrolling: 'touch'
                }}>
                  {/* Item Preview & Tablet Quantity Calculator */}
                  {!showMarketplacesSubMenu && (
                    <div className="catavor-public-modal-card" style={{
                      padding: '0.85rem 1rem',
                      borderRadius: '0.85rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.8rem'
                    }}>
                      <div style={{ display: 'flex', gap: '0.9rem', alignItems: 'center' }}>
                        <img
                          src={toProductCardThumbnailUrl(currentImageSrc)}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="catavor-public-modal-icon"
                          onError={(e) => {
                            const orig = (currentImageSrc || '').trim();
                            const el = e.currentTarget;
                            const isSameNode = el.dataset.thumbOrig === orig;
                            if ((!isSameNode || el.dataset.thumbStage !== 'original') && orig && toProductCardThumbnailUrl(orig) !== orig) {
                              applyThumbnailErrorFallback(el, orig);
                            } else {
                              el.style.visibility = 'hidden';
                            }
                          }}
                          style={{ width: '56px', height: '56px', borderRadius: '0.6rem', objectFit: 'cover', flexShrink: 0, backgroundColor: 'var(--bg-card-hover)' }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <h4 style={{ margin: '0 0 0.2rem 0', fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                            {selectedFauna.name}
                          </h4>
                          <div style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--primary-strong, var(--primary))' }}>
                            {formatRupiah(selectedFauna.price)}
                          </div>
                        </div>
                      </div>

                      {showDirectOption && !isProperty && !isService && (
                        <>
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            borderTop: '1px solid var(--border-light)',
                            paddingTop: '0.75rem'
                          }}>
                            <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                              Jumlah ({itemUnit}):
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                              <button
                                type="button"
                                className="catavor-public-modal-control"
                                disabled={purchaseQty <= minOrderVal}
                                onClick={() => setPurchaseQty(prev => Math.max(minOrderVal, prev - 1))}
                                aria-label="Kurangi jumlah"
                                style={{
                                  width: '44px',
                                  height: '44px',
                                  borderRadius: '0.55rem',
                                  backgroundColor: 'var(--bg-card)',
                                  border: '1px solid var(--border-light)',
                                  color: 'var(--text-primary)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: purchaseQty <= minOrderVal ? 'not-allowed' : 'pointer',
                                  opacity: purchaseQty <= minOrderVal ? 0.5 : 1
                                }}
                              >
                                <Minus size={16} />
                              </button>
                              <span style={{ minWidth: '34px', textAlign: 'center', fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                                {purchaseQty}
                              </span>
                              <button
                                type="button"
                                className="catavor-public-modal-control"
                                disabled={Boolean(maxOrderVal && purchaseQty >= maxOrderVal)}
                                onClick={() => setPurchaseQty(prev => (maxOrderVal ? Math.min(maxOrderVal, prev + 1) : prev + 1))}
                                aria-label="Tambah jumlah"
                                style={{
                                  width: '44px',
                                  height: '44px',
                                  borderRadius: '0.55rem',
                                  backgroundColor: 'var(--bg-card)',
                                  border: '1px solid var(--border-light)',
                                  color: 'var(--text-primary)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: maxOrderVal && purchaseQty >= maxOrderVal ? 'not-allowed' : 'pointer',
                                  opacity: maxOrderVal && purchaseQty >= maxOrderVal ? 0.5 : 1
                                }}
                              >
                                <Plus size={16} />
                              </button>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Total Estimasi:</span>
                            <span style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary-strong, var(--primary))' }}>
                              {formatRupiah(Number(selectedFauna.price || 0) * purchaseQty)}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {showMarketplacesSubMenu ? (
                    <>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', margin: 0, lineHeight: 1.4, flexShrink: 0 }}>
                        {actionConfig.marketplaceSubmenuIntro}
                      </p>
                      <div className="catavor-purchase-marketplace-list" style={{ maxHeight: 'min(52vh, 420px)' }}>
                        {normalizedLinks.map((link, index) => renderMarketplaceLinkCard(link, index))}
                      </div>
                    </>
                  ) : (
                    <>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', margin: 0, lineHeight: 1.45 }}>
                        {actionConfig.modalSubtitle}
                      </p>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        {!isAutomotive && normalizedLinks.length === 1 && renderMarketplaceLinkCard(normalizedLinks[0], 0)}

                        {!isAutomotive && normalizedLinks.length >= 2 && (
                          <button
                            type="button"
                            className="catavor-public-modal-card"
                            onClick={() => setShowMarketplacesSubMenu(true)}
                            style={{
                              minHeight: '56px',
                              width: '100%',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.85rem',
                              padding: '0.85rem 1.05rem',
                              borderRadius: '0.75rem',
                              border: '1px solid var(--border-light)',
                              backgroundColor: 'var(--bg-card-hover)',
                              color: 'var(--text-primary)',
                              cursor: 'pointer',
                              textAlign: 'left',
                              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)'
                            }}
                          >
                            <div className="catavor-public-modal-icon" style={{
                              width: '40px',
                              height: '40px',
                              borderRadius: '0.55rem',
                              backgroundColor: 'var(--primary-glow)',
                              color: 'var(--primary-strong, var(--primary))',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0
                            }}>
                              {isService ? <Briefcase size={20} /> : <StoreIcon size={20} />}
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <span style={{ fontSize: '0.9rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                                {actionConfig.marketplaceTitle}
                              </span>
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.1rem' }}>
                                {actionConfig.marketplaceSubtitle(normalizedLinks.length, formatMarketplacePlatformPreview(normalizedLinks))}
                              </span>
                            </div>
                            <ChevronRight size={18} style={{ color: 'var(--primary-strong, var(--primary))', opacity: 0.9, flexShrink: 0 }} />
                          </button>
                        )}

                        {showRekberOption && (
                          <div className="catavor-public-modal-card" style={{
                            display: 'flex',
                            alignItems: 'center',
                            borderRadius: '0.75rem',
                            border: '1px solid var(--border-light)',
                            backgroundColor: 'var(--bg-card-hover)',
                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
                            overflow: 'hidden'
                          }}>
                            <a
                              href={buildWALink(itemWA.cleanNumber, generateRekberMessage(selectedFauna, settings, platformSettings, formatRupiah))}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => {
                                if (isCurrentStoreOwner()) {
                                  showToast('Mode Pratinjau: Membuka uji tautan WhatsApp (klik tidak dihitung ke analitik)', 'info');
                                } else {
                                  trackAnalytics('rekber_click', selectedFauna.id, selectedFauna.product_type, selectedFauna.name);
                                }
                              }}
                              style={{
                                flex: 1,
                                minWidth: 0,
                                minHeight: '56px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.85rem',
                                padding: '0.85rem 0.65rem 0.85rem 1.05rem',
                                color: 'var(--text-primary)',
                                textDecoration: 'none'
                              }}
                            >
                              <div className="catavor-public-modal-icon" style={{
                                width: '40px',
                                height: '40px',
                                borderRadius: '0.55rem',
                                backgroundColor: 'var(--primary-glow)',
                                color: 'var(--primary-strong, var(--primary))',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                              }}>
                                <ShieldCheck size={20} />
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <span style={{ fontSize: '0.9rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                                  {actionConfig.rekberTitle}
                                </span>
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.1rem' }}>
                                  {actionConfig.rekberSubtitle}
                                </span>
                              </div>
                              <ChevronRight size={18} style={{ color: 'var(--primary-strong, var(--primary))', opacity: 0.85, flexShrink: 0 }} />
                            </a>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setShowRekberExplainerModal(true);
                              }}
                              title="Pelajari apa itu Rekber Syariah"
                              aria-label="Pelajari apa itu Rekber Syariah"
                              style={{
                                minWidth: '46px',
                                minHeight: '56px',
                                background: 'none',
                                border: 'none',
                                borderLeft: '1px solid var(--border-light)',
                                color: 'var(--primary-strong, var(--primary))',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                              }}
                            >
                              <HelpCircle size={19} />
                            </button>
                          </div>
                        )}

                        {showDirectOption && (
                          <button
                            type="button"
                            className="catavor-public-modal-card"
                            onClick={() => handleDirectWhatsAppOrder(selectedFauna, purchaseQty)}
                            style={{
                              minHeight: '56px',
                              width: '100%',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.85rem',
                              padding: '0.85rem 1.05rem',
                              borderRadius: '0.75rem',
                              border: '1px solid var(--border-light)',
                              backgroundColor: 'var(--bg-card-hover)',
                              color: 'var(--text-primary)',
                              cursor: 'pointer',
                              textAlign: 'left',
                              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)'
                            }}
                          >
                            <div className="catavor-public-modal-icon" style={{
                              width: '40px',
                              height: '40px',
                              borderRadius: '0.55rem',
                              backgroundColor: 'var(--primary-glow)',
                              color: 'var(--primary-strong, var(--primary))',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0
                            }}>
                              <MessageCircle size={20} />
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <span style={{ fontSize: '0.9rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                                {actionConfig.directActionTitle}
                              </span>
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.1rem' }}>
                                {actionConfig.directActionSubtitle}
                              </span>
                            </div>
                            <ChevronRight size={18} style={{ color: 'var(--primary-strong, var(--primary))', opacity: 0.85, flexShrink: 0 }} />
                          </button>
                        )}

                        {!hasAnyOptions && (
                          <div className="catavor-public-modal-card" style={{
                            padding: '1.25rem 1rem',
                            borderRadius: '0.75rem',
                            backgroundColor: 'var(--bg-card-hover)',
                            border: '1px solid var(--border-light)',
                            textAlign: 'center'
                          }}>
                            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: 0 }}>
                              Metode pembelian online belum diaktifkan untuk item katalog ini.
                            </p>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* Footer Actions */}
                <div style={{
                  padding: '0.85rem 1.35rem',
                  borderTop: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: showMarketplacesSubMenu ? 'space-between' : 'flex-end',
                  gap: '0.75rem',
                  flexShrink: 0
                }}>
                  {showMarketplacesSubMenu && (
                    <button
                      type="button"
                      className="catavor-public-modal-control"
                      onClick={() => setShowMarketplacesSubMenu(false)}
                      style={{
                        minHeight: '44px',
                        padding: '0 1rem',
                        borderRadius: '0.55rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card-hover)',
                        color: 'var(--text-primary)',
                        fontWeight: 600,
                        fontSize: '0.84rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem'
                      }}
                    >
                      <ArrowLeft size={16} />
                      <span>Kembali</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className="catavor-public-modal-control"
                    onClick={closePurchaseModal}
                    style={{
                      minHeight: '44px',
                      padding: '0 1.25rem',
                      borderRadius: '0.55rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card-hover)',
                      color: 'var(--text-primary)',
                      fontWeight: 600,
                      fontSize: '0.84rem',
                      cursor: 'pointer'
                    }}
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Lightbox for zooming photos */}
        {showLightbox && (
          <React.Suspense fallback={null}>
            <TabletImageLightbox
              isOpen={showLightbox}
              images={galleryImages}
              initialIndex={lightboxIndex}
              productName={selectedFauna.name}
              onClose={() => setShowLightbox(false)}
            />
          </React.Suspense>
        )}
        {toastBannerNode}
        {rekberExplainerModalNode}
        {externalWarningModalNode}
        {reportModalNode}
        {unifiedShareModalNode}
      </div>
    );
};

export default TabletProductDetailView;
