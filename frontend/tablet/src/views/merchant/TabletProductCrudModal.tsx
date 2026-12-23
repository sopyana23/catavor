import React from 'react';
import { CATALOG_TYPE_OPTIONS, DEFAULT_MASTER_CATEGORIES, tabletInputStyle } from '../../utils/tabletMerchantAdminHelpers';
import type { ItemCategoryType } from '../../utils/tabletMerchantAdminHelpers';
import { CatalogFieldError, CatalogFreePriceSwitch } from '../../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../../shared/catalog/catalogFieldValidationStyles';
import { DimensionToggleSection, MeasuredValueInput, SuffixNumberInput } from '../../../../shared/catalog/CatalogMeasurementInputs';
import {
  AGE_UNITS,
  FILE_SIZE_UNITS,
  LENGTH_UNITS,
  PLANT_HEIGHT_UNITS,
  WEIGHT_UNITS,
  formatMeasuredValue,
  formatPhysicalDimensionsDisplay,
  getPhysicalWeightInputParts,
  normalizePhysicalWeightToGrams,
  normalizeStorageTempValue,
  parseMeasuredValue,
} from '../../../../shared/catalog/measurementHelpers';
import { formatCatalogPriceInput } from '../../../../shared/catalog/itemFormValidation';
import { ImageFocalPointEditor } from '../../../../shared/catalog/ImageFocalPointEditor';
import { DEFAULT_IMAGE_FOCUS, normalizeImageFocus } from '../../../../shared/catalog/productFocusAndPromo';
import { SharedPromoAndFeaturedFields } from '../../../../shared/catalog/SharedPromoAndFeaturedFields';
import { isPendingBlobUrl, visibleImageUrlValue } from '../../../../shared/upload/deferredImageUpload';
import { snapshotSelectedFiles } from '../../../../shared/upload/batchProductPhotos';
import { applyPhoneInputWithCaret, formatPhoneInputText, getActiveWAChannelLabels, normalizeQuickWANumber } from '../../../../shared/whatsapp/quickStoreWhatsApp';
import { LazyRichTextarea as RichTextarea } from '../../components/LazyRichTextarea';
import { TabletCustomSelect } from '../../components/TabletCustomSelect';
import { VideoPreviewInput } from '../../components/VideoEmbed';
import { formatPhoneNumber, getAvailabilityStatusOptions, getItemTypeFormConfig, parseRupiahInput } from '../../utils/catalogConfig';
import {
  AUTOMOTIVE_BPKB_OPTIONS,
  AUTOMOTIVE_CONDITION_OPTIONS,
  AUTOMOTIVE_FUEL_OPTIONS,
  AUTOMOTIVE_PRICE_UNIT_OPTIONS,
  AUTOMOTIVE_RENTAL_SCHEME_OPTIONS,
  AUTOMOTIVE_STNK_OPTIONS,
  AUTOMOTIVE_TRANSACTION_OPTIONS,
  AUTOMOTIVE_TRANSMISSION_OPTIONS,
  AUTOMOTIVE_VEHICLE_TYPE_OPTIONS,
} from '../../../../shared/catalog/automotiveOptions';
import {
  SERVICE_PRICE_UNIT_OPTIONS,
  getServiceLocationOptions,
  isOnlineServiceLocation,
} from '../../../../shared/catalog/serviceOptions';
import { AlertTriangle, Archive, Check, ChevronRight, Crosshair, Droplets, Image as ImageIcon, MessageCircle, Package, Plus, RefreshCw, RotateCcw, Save, ShieldAlert, ShieldCheck, Smartphone, Sparkles, Star, Sun, Tag, Trash2, Upload, X, XCircle } from 'lucide-react';

export interface TabletProductCrudModalProps {
  clearProductFieldError: any;
  customClass: any;
  editingModerationMeta: any;
  getCategoryOptionsForType: any;
  getDefaultCategoryForType: any;
  handleAddMasterOption: any;
  handleAddPhotoRow: any;
  handleAddPurchaseLink: any;
  handleBackToTypeSelection: any;
  handleBatchPhotoUpload: any;
  handleDeleteProduct: any;
  handleRemovePhotoRow: any;
  handleRemovePurchaseLink: any;
  handleSaveProduct: any;
  handleSelectProductType: any;
  handleUpdateProductPhoto: any;
  handleUpdatePurchaseLink: any;
  handleUploadPhotoAtIndex: any;
  inlineStoreWaError: any;
  inlineStoreWaInputRef: any;
  inlineStoreWaNumber: any;
  isBatchUploading: any;
  isFreePrice: any;
  isSelectingProductType: any;
  lastPaidPriceRef: any;
  productFieldErrors: any;
  productForm: any;
  productImageFocus?: string[];
  productPhotos: any;
  saving: any;
  selectedProductId: any;
  setCustomClass: any;
  setInlineStoreWaError: any;
  setInlineStoreWaNumber: any;
  setIsFreePrice: any;
  setIsSelectingProductType: any;
  setProductForm: any;
  setProductImageFocus?: any;
  setSelectedProductId: any;
  setShowCustomClassInput: any;
  showCustomClassInput: any;
  storeSettings: any;
  storeWAContacts: any;
  storefrontWA: any;
  updateProductAttribute: any;
  uploadingPhotoIndex: any;
}

export const TabletProductCrudModal: React.FC<TabletProductCrudModalProps> = ({
  clearProductFieldError,
  customClass,
  editingModerationMeta,
  getCategoryOptionsForType,
  getDefaultCategoryForType,
  handleAddMasterOption,
  handleAddPhotoRow,
  handleAddPurchaseLink,
  handleBackToTypeSelection,
  handleBatchPhotoUpload,
  handleDeleteProduct,
  handleRemovePhotoRow,
  handleRemovePurchaseLink,
  handleSaveProduct,
  handleSelectProductType,
  handleUpdateProductPhoto,
  handleUpdatePurchaseLink,
  handleUploadPhotoAtIndex,
  inlineStoreWaError,
  inlineStoreWaInputRef,
  inlineStoreWaNumber,
  isBatchUploading,
  isFreePrice,
  isSelectingProductType,
  lastPaidPriceRef,
  productFieldErrors,
  productForm,
  productImageFocus,
  productPhotos,
  saving,
  selectedProductId,
  setCustomClass,
  setInlineStoreWaError,
  setInlineStoreWaNumber,
  setIsFreePrice,
  setIsSelectingProductType,
  setProductForm,
  setProductImageFocus,
  setSelectedProductId,
  setShowCustomClassInput,
  showCustomClassInput,
  storeSettings,
  storeWAContacts,
  storefrontWA,
  updateProductAttribute,
  uploadingPhotoIndex,
}) => {
  const [expandedFocusIndex, setExpandedFocusIndex] = React.useState<number | null>(null);
  return (
    (
              <div
                className="modal-overlay"
                onClick={() => {
                  setSelectedProductId(null);
                  setIsSelectingProductType(false);
                  try {
                    const url = new URL(window.location.href);
                    url.searchParams.delete('action');
                    url.searchParams.delete('id');
                    url.searchParams.delete('type');
                    url.searchParams.delete('catalog_type');
                    window.history.replaceState({ tab: 'items' }, '', url.toString());
                  } catch {}
                }}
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
                  aria-label="Formulir Item Katalog"
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    maxWidth: '860px',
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
                  {(() => {
                    const activeTypeDef = CATALOG_TYPE_OPTIONS.find(t => t.id === productForm.product_type) || CATALOG_TYPE_OPTIONS[0];
                    const ActiveTypeIcon = activeTypeDef.icon;
                    const typeConfig = getItemTypeFormConfig((productForm.product_type || 'physical') as ItemCategoryType);
                    const validPhotoCount = productPhotos.filter((p: any) => p && p.trim() !== '').length;

                    const shouldShowStep1 = isSelectingProductType || (selectedProductId === 'new' && !productForm.product_type);

                if (shouldShowStep1) {
                  return (
                    /* =========================================================================
                       STEP 1: PILIH TIPE KATALOG PRODUK (CARD SELECTION GRID)
                       ========================================================================= */
                    <div
                      key="tablet-product-step1"
                      style={{
                      display: 'flex',
                      flexDirection: 'column',
                      flex: '1 1 auto',
                      minHeight: 0,
                      overflow: 'hidden',
                      backgroundColor: 'var(--bg-deep)'
                    }}>
                      {/* Pinned Header Bar */}
                      <div style={{
                        flexShrink: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                        borderBottom: '1px solid var(--border-light)',
                        padding: '1rem 1.5rem',
                        backgroundColor: 'var(--bg-deep)'
                      }}>
                        <div style={{ minWidth: 0 }}>
                          <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                            Pilih Tipe Item Katalog
                          </h3>
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                            Step 1 dari 2: Tentukan format spesialisasi katalog sebelum mengisi formulir
                          </span>
                        </div>

                        <button
                          type="button"
                          id="btn-batal-pilih-tipe"
                          onClick={() => {
                            setSelectedProductId(null);
                            setIsSelectingProductType(false);
                            try {
                              const url = new URL(window.location.href);
                              url.searchParams.delete('action');
                              url.searchParams.delete('id');
                              url.searchParams.delete('type');
                              url.searchParams.delete('catalog_type');
                              window.history.replaceState({ tab: 'items' }, '', url.toString());
                            } catch {}
                          }}
                          style={{
                            minHeight: '44px',
                            padding: '0.45rem 1rem',
                            borderRadius: '999px',
                            backgroundColor: 'var(--bg-card)',
                            border: '1px solid var(--border-light)',
                            color: 'var(--text-secondary)',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}
                        >
                          Batal
                        </button>
                      </div>

                      {/* Dedicated Scrollable Step 1 Body */}
                      <div style={{
                        flex: '1 1 auto',
                        minHeight: 0,
                        overflowY: 'auto',
                        WebkitOverflowScrolling: 'touch',
                        overscrollBehaviorY: 'contain',
                        padding: '1.25rem 1.5rem 1.75rem 1.5rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '1rem'
                      }}>

                      {/* Hero Card */}
                      <div style={{
                        padding: '1.15rem',
                        borderRadius: '0.85rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
                      }}>
                        <div style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.2rem 0.6rem',
                          borderRadius: '999px',
                          backgroundColor: 'rgba(37, 99, 235, 0.1)',
                          border: '1px solid rgba(37, 99, 235, 0.25)',
                          color: 'var(--primary)',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          marginBottom: '0.45rem'
                        }}>
                          <Sparkles size={12} />
                          <span>Spesialisasi Format Katalog</span>
                        </div>
                        <h2 style={{ fontSize: '1.12rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.25rem 0' }}>
                          Mau Menambahkan Item Apa Hari Ini?
                        </h2>
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.45 }}>
                          Pilih tipe katalog di bawah agar struktur formulir, bidang input, satuan unit, dan atribut spesifik disesuaikan secara otomatis.
                        </p>
                      </div>

                      {/* 7 Cards List */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        {CATALOG_TYPE_OPTIONS.map((opt) => {
                          const OptIcon = opt.icon;
                          return (
                            <div
                              key={opt.id}
                              id={`catalog-type-${opt.id}`}
                              data-testid={`catalog-type-${opt.id}`}
                              role="button"
                              tabIndex={0}
                              onClick={() => handleSelectProductType(opt.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  handleSelectProductType(opt.id);
                                }
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.borderColor = opt.color;
                                e.currentTarget.style.backgroundColor = 'var(--bg-subtle)';
                                e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.04)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.borderColor = 'var(--border-light)';
                                e.currentTarget.style.backgroundColor = 'var(--bg-card)';
                                e.currentTarget.style.boxShadow = 'none';
                              }}
                              style={{
                                padding: '0.95rem 1.15rem',
                                borderRadius: '0.85rem',
                                backgroundColor: 'var(--bg-card)',
                                border: '1px solid var(--border-light)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '1rem',
                                cursor: 'pointer',
                                transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease'
                              }}
                            >
                              <div style={{
                                width: '46px',
                                height: '46px',
                                borderRadius: '0.75rem',
                                backgroundColor: opt.bgColor,
                                border: `1px solid ${opt.borderColor}`,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: opt.color,
                                flexShrink: 0
                              }}>
                                <OptIcon size={24} />
                              </div>

                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                                  <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                                    {opt.name}
                                  </h4>
                                  <span style={{
                                    fontSize: '0.65rem',
                                    fontWeight: 700,
                                    padding: '0.12rem 0.5rem',
                                    borderRadius: '0.4rem',
                                    backgroundColor: opt.bgColor,
                                    color: opt.color,
                                    border: `1px solid ${opt.borderColor}`
                                  }}>
                                    {opt.categoryBadge}
                                  </span>
                                </div>
                                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0 0 0.35rem 0', lineHeight: 1.35 }}>
                                  {opt.tagline}
                                </p>
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                                  Form: {opt.formHighlights}
                                </div>
                              </div>

                              <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                backgroundColor: opt.bgColor,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: opt.color,
                                flexShrink: 0
                              }}>
                                <ChevronRight size={17} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      </div>
                    </div>
                  );
                }

                return (
                  /* =========================================================================
                     STEP 2: FORMULIR INPUT DATA PRODUK LENGKAP
                     ========================================================================= */
                  <form
                    key="tablet-product-step2"
                    noValidate
                    onSubmit={handleSaveProduct}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      flex: '1 1 auto',
                      minHeight: 0,
                      maxHeight: '92vh',
                      overflow: 'hidden'
                    }}
                  >
                    {/* 1. FLOATING / STICKY HEADER (TIDAK IKUT TERSCROLL) */}
                    <div style={{
                      padding: '1.1rem 1.5rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottom: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)',
                      flexShrink: 0,
                      gap: '0.75rem'
                    }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <h3 style={{
                          fontSize: '1.18rem',
                          fontWeight: 800,
                          margin: 0,
                          color: 'var(--text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}>
                          {selectedProductId === 'new'
                            ? typeConfig.modalTitle('create')
                            : (productForm.name ? `Form Edit Data: ${productForm.name}` : 'Form Edit Data')}
                        </h3>
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0.2rem 0 0 0', lineHeight: 1.3 }}>
                          {selectedProductId === 'new'
                            ? typeConfig.modalSubtitle
                            : `Perbarui spesifikasi, harga, stok, dan informasi katalog ${activeTypeDef.name}`}
                        </p>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexShrink: 0 }}>
                        <button
                          type="button"
                          id="btn-close-form-produk"
                          data-testid="btn-close-form-produk"
                          onClick={() => {
                            setSelectedProductId(null);
                            setIsSelectingProductType(false);
                            try {
                              const url = new URL(window.location.href);
                              url.searchParams.delete('action');
                              url.searchParams.delete('id');
                              url.searchParams.delete('type');
                              url.searchParams.delete('catalog_type');
                              window.history.replaceState({ tab: 'items' }, '', url.toString());
                            } catch {}
                          }}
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
                          title="Tutup Formulir"
                        >
                          <X size={18} />
                        </button>
                      </div>
                    </div>

                    {/* 2. SCROLLABLE FORM BODY */}
                    <div style={{
                      flex: 1,
                      minHeight: 0,
                      overflowY: 'auto',
                      WebkitOverflowScrolling: 'touch',
                      overscrollBehaviorY: 'contain',
                      padding: '1.5rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1.25rem'
                    }}>
                      {/* Needs-Fix Compliance Banner when editing a moderated item */}
                      {selectedProductId !== 'new' && editingModerationMeta?.status === 'needs_fix' && (
                        <div
                          data-testid="needs-fix-form-banner"
                          style={{
                            padding: '0.85rem 1rem',
                            borderRadius: '0.85rem',
                            backgroundColor: 'rgba(245, 158, 11, 0.12)',
                            border: '1.5px solid rgba(245, 158, 11, 0.35)',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.75rem'
                          }}
                        >
                          <ShieldAlert size={18} style={{ color: 'var(--status-warning-text, #92400e)', flexShrink: 0, marginTop: '0.1rem' }} />
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--status-warning-text, #92400e)', marginBottom: '0.2rem' }}>
                              Item Memerlukan Perbaikan Data Kepatuhan
                            </div>
                            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-primary)', lineHeight: 1.45 }}>
                              {editingModerationMeta.reason || 'Silakan perbaiki informasi item sesuai catatan kepatuhan lalu simpan untuk mengajukan peninjauan ulang.'}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Active Type Banner with Ganti Tipe Button (Now in Form Body) */}
                      <div style={{
                        padding: '0.85rem 1rem',
                        borderRadius: '0.85rem',
                        backgroundColor: activeTypeDef.bgColor,
                        border: `1.5px solid ${activeTypeDef.borderColor}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <div style={{
                            width: '40px',
                            height: '40px',
                            borderRadius: '0.65rem',
                            backgroundColor: 'var(--bg-card)',
                            border: `1px solid ${activeTypeDef.borderColor}`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: activeTypeDef.color,
                            flexShrink: 0
                          }}>
                            <ActiveTypeIcon size={20} />
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              <span style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: activeTypeDef.color }}>
                                Tipe Katalog Aktif
                              </span>
                              <span style={{ fontSize: '0.65rem', fontWeight: 700, padding: '0.1rem 0.45rem', borderRadius: '999px', backgroundColor: 'var(--bg-card)', border: `1px solid ${activeTypeDef.borderColor}`, color: 'var(--text-secondary)' }}>
                                {activeTypeDef.categoryBadge}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '0.1rem' }}>
                              {activeTypeDef.name}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          id="btn-ganti-tipe"
                          data-testid="btn-ganti-tipe"
                          onClick={handleBackToTypeSelection}
                          style={{
                            minHeight: '44px',
                            padding: '0.4rem 0.9rem',
                            borderRadius: '999px',
                            backgroundColor: 'var(--bg-card)',
                            border: `1px solid ${activeTypeDef.borderColor}`,
                            color: activeTypeDef.color,
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            cursor: 'pointer',
                            boxShadow: '0 1px 4px rgba(0,0,0,0.06)'
                          }}
                          title="Ganti format tipe katalog"
                        >
                          <RefreshCw size={13} />
                          <span>Ganti Tipe</span>
                        </button>
                      </div>

                    {/* Basic Information Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', alignItems: 'start' }}>
                      <div data-field-key="name">
                        <label style={{ display: 'flex', alignItems: 'center', minHeight: '30px', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                          {typeConfig.nameLabel}
                        </label>
                        <input
                          type="text"
                          value={productForm.name}
                          onChange={(e) => {
                            setProductForm({ ...productForm, name: e.target.value });
                            if (e.target.value.trim()) clearProductFieldError('name');
                          }}
                          placeholder={typeConfig.namePlaceholder}
                          style={{
                            width: '100%',
                            minHeight: '44px',
                            padding: '0.55rem 0.85rem',
                            borderRadius: '0.5rem',
                            backgroundColor: 'var(--bg-deep)',
                            border: '1px solid var(--border-light)',
                            color: 'var(--text-primary)',
                            fontSize: '0.88rem',
                            outline: 'none',
                            ...catalogInvalidInputStyle(productFieldErrors.name)
                          }}
                        />
                        <CatalogFieldError message={productFieldErrors.name} />
                      </div>

                      <div data-field-key="price">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', minHeight: '30px', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
                          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, margin: 0 }}>
                            {typeConfig.priceLabel}
                          </label>
                          <CatalogFreePriceSwitch
                            isFree={isFreePrice}
                            compact={true}
                            onToggle={(nextIsFree) => {
                              if (nextIsFree) {
                                if (Number(productForm.price) > 0) lastPaidPriceRef.current = Number(productForm.price);
                                setIsFreePrice(true);
                                setProductForm((p: any) => ({ ...p, price: 0, compare_at_price: '' }));
                                clearProductFieldError('price');
                                clearProductFieldError('compare_at_price');
                              } else {
                                setIsFreePrice(false);
                                setProductForm((p: any) => ({ ...p, price: lastPaidPriceRef.current > 0 ? lastPaidPriceRef.current : 0 }));
                                clearProductFieldError('price');
                              }
                            }}
                          />
                        </div>
                        <div style={{ position: 'relative' }}>
                          {!isFreePrice && (
                            <span style={{
                              position: 'absolute',
                              left: '0.85rem',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              fontSize: '0.84rem',
                              fontWeight: 700,
                              color: 'var(--text-secondary)'
                            }}>
                              Rp
                            </span>
                          )}
                          <input
                            type="text"
                            inputMode="numeric"
                            readOnly={isFreePrice}
                            value={isFreePrice ? 'Gratis (Rp 0)' : formatCatalogPriceInput(productForm.price, false)}
                            onChange={(e) => {
                              if (isFreePrice) return;
                              const parsed = parseRupiahInput(e.target.value);
                              if (parsed > 0) lastPaidPriceRef.current = parsed;
                              setProductForm({ ...productForm, price: parsed });
                              clearProductFieldError('price');
                            }}
                            placeholder={isFreePrice ? 'Gratis (Rp 0)' : typeConfig.pricePlaceholder}
                            style={{
                              width: '100%',
                              minHeight: '44px',
                              padding: isFreePrice ? '0.55rem 0.85rem' : '0.55rem 0.85rem 0.55rem 2.4rem',
                              borderRadius: '0.5rem',
                              backgroundColor: isFreePrice ? 'rgba(16, 185, 129, 0.08)' : 'var(--bg-deep)',
                              border: isFreePrice ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                              color: isFreePrice ? 'var(--primary)' : 'var(--text-primary)',
                              fontSize: '0.88rem',
                              fontWeight: isFreePrice ? 700 : 600,
                              outline: 'none',
                              boxSizing: 'border-box',
                              ...(!isFreePrice ? catalogInvalidInputStyle(productFieldErrors.price) : undefined)
                            }}
                          />
                        </div>
                        <CatalogFieldError message={!isFreePrice ? productFieldErrors.price : undefined} />
                      </div>

                      <div style={{ gridColumn: '1 / -1' }}>
                        <SharedPromoAndFeaturedFields
                          price={productForm.price}
                          compareAtPrice={productForm.compare_at_price}
                          isFreePrice={isFreePrice}
                          isFeatured={Boolean(productForm.is_featured)}
                          compareAtError={productFieldErrors.compare_at_price}
                          parseRupiahInput={parseRupiahInput}
                          onChangeCompareAtPrice={(nextVal) => {
                            setProductForm((prev: any) => ({ ...prev, compare_at_price: nextVal }));
                            clearProductFieldError('compare_at_price');
                          }}
                          onToggleFeatured={(nextFeatured) => {
                            setProductForm((prev: any) => ({ ...prev, is_featured: nextFeatured }));
                          }}
                        />
                      </div>

                      <div data-field-key="category" style={{ gridColumn: showCustomClassInput ? '1 / -1' : 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, margin: 0, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                            {typeConfig.categoryLabel}
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              const next = !showCustomClassInput;
                              setShowCustomClassInput(next);
                              if (!next) setCustomClass('');
                            }}
                            style={{
                              minHeight: '44px',
                              background: 'none',
                              border: 'none',
                              padding: '0.2rem 0.45rem',
                              color: 'var(--primary)',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {showCustomClassInput ? (
                              <>
                                <RotateCcw size={13} />
                                <span>Pilih dari Daftar</span>
                              </>
                            ) : (
                              <>
                                <Plus size={13} strokeWidth={2.5} />
                                <span>Buat Kategori Baru</span>
                              </>
                            )}
                          </button>
                        </div>

                        {showCustomClassInput ? (
                          <div style={{
                            padding: '1rem 1.15rem',
                            borderRadius: '0.75rem',
                            backgroundColor: 'var(--bg-deep)',
                            border: '1.5px solid var(--primary)',
                            boxShadow: '0 4px 14px var(--primary-glow)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.75rem',
                            width: '100%',
                            boxSizing: 'border-box'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                <Tag size={15} color="var(--primary)" />
                                <span>Buat Kategori Kustom Baru ({activeTypeDef.name})</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowCustomClassInput(false);
                                  setCustomClass('');
                                }}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: 'var(--text-muted)',
                                  cursor: 'pointer',
                                  padding: '0.25rem 0.5rem',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  fontSize: '0.76rem',
                                  fontWeight: 600
                                }}
                              >
                                <X size={14} />
                                <span>Batal</span>
                              </button>
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                              <input
                                type="text"
                                placeholder={`Ketik nama kategori baru untuk ${activeTypeDef.name}...`}
                                value={customClass}
                                onChange={(e) => {
                                  setCustomClass(e.target.value);
                                  setProductForm((p: any) => ({ ...p, class: e.target.value }));
                                  if (e.target.value.trim()) clearProductFieldError('category');
                                }}
                                autoFocus
                                style={{
                                  flex: '1 1 240px',
                                  minWidth: '200px',
                                  minHeight: '44px',
                                  padding: '0.55rem 0.85rem',
                                  borderRadius: '0.5rem',
                                  backgroundColor: 'var(--bg-card)',
                                  border: '1px solid var(--border-light)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.88rem',
                                  outline: 'none',
                                  boxSizing: 'border-box',
                                  ...catalogInvalidInputStyle(productFieldErrors.category)
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    if (customClass.trim()) {
                                      handleAddMasterOption(customClass.trim(), (productForm.product_type || 'physical') as ItemCategoryType, (val: any) => {
                                        setProductForm((p: any) => ({ ...p, class: customClass.trim() }));
                                        setCustomClass(val);
                                        setShowCustomClassInput(false);
                                      });
                                    }
                                  }
                                }}
                              />
                              <button
                                type="button"
                                disabled={!customClass.trim() || saving}
                                onClick={async () => {
                                  if (!customClass.trim()) return;
                                  await handleAddMasterOption(customClass.trim(), (productForm.product_type || 'physical') as ItemCategoryType, (val: any) => {
                                    setProductForm((p: any) => ({ ...p, class: customClass.trim() }));
                                    setCustomClass(val);
                                    setShowCustomClassInput(false);
                                  });
                                }}
                                style={{
                                  flex: '0 0 auto',
                                  minHeight: '44px',
                                  padding: '0 1.25rem',
                                  borderRadius: '0.5rem',
                                  backgroundColor: 'var(--primary)',
                                  color: 'var(--on-primary, #ffffff)',
                                  border: 'none',
                                  fontWeight: 700,
                                  fontSize: '0.82rem',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.45rem',
                                  cursor: !customClass.trim() ? 'not-allowed' : 'pointer',
                                  opacity: !customClass.trim() ? 0.6 : 1,
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                <Check size={14} strokeWidth={2.5} />
                                <span>Simpan & Gunakan</span>
                              </button>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                              <Sparkles size={12} color="var(--primary)" />
                              <span>Kategori ini akan otomatis tersimpan ke daftar master toko dan dapat Anda gunakan kembali nanti.</span>
                            </div>
                          </div>
                        ) : (
                          <TabletCustomSelect
                            value={
                              (productForm.class && getCategoryOptionsForType(productForm.product_type).includes(productForm.class))
                                ? productForm.class
                                : getDefaultCategoryForType(productForm.product_type)
                            }
                            onChange={(val) => {
                              if (val === '__ADD_NEW__') {
                                setShowCustomClassInput(true);
                                setCustomClass('');
                              } else {
                                setProductForm((p: any) => ({ ...p, class: val }));
                                clearProductFieldError('category');
                              }
                            }}
                            options={[
                              ...getCategoryOptionsForType(productForm.product_type).map((catName: any) => {
                                const isDefault = (DEFAULT_MASTER_CATEGORIES[productForm.product_type as ItemCategoryType] || []).includes(catName);
                                return {
                                  value: catName,
                                  label: catName,
                                  badge: isDefault ? 'Standar' : 'Kustom',
                                  badgeBg: isDefault ? 'var(--bg-deep)' : 'rgba(30, 58, 138, 0.12)',
                                  badgeColor: isDefault ? 'var(--text-muted)' : 'var(--primary)'
                                };
                              }),
                              {
                                value: '__ADD_NEW__',
                                label: '+ Buat Kategori Baru (Ketik Sendiri)...',
                                badge: 'Aksi',
                                badgeBg: 'var(--primary-glow)',
                                badgeColor: 'var(--primary)'
                              }
                            ]}
                            placeholder={`Pilih ${typeConfig.categoryLabel.replace('*', '').trim()}...`}
                            searchable={true}
                            searchPlaceholder="Cari kategori..."
                            triggerStyle={{ minHeight: '44px', fontSize: '0.88rem', ...catalogInvalidInputStyle(productFieldErrors.category) }}
                          />
                        )}
                        <CatalogFieldError message={productFieldErrors.category} />
                      </div>




                      {typeConfig.minOrderLabel && (
                        <div data-field-key="min_order">
                          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                            {typeConfig.minOrderLabel}
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={productForm.min_order === 0 ? '' : productForm.min_order}
                            onChange={(e) => {
                              const parsed = e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value, 10) || 0);
                              setProductForm({ ...productForm, min_order: parsed });
                              if (parsed >= 1) clearProductFieldError('min_order');
                            }}
                            placeholder={typeConfig.minOrderPlaceholder || '1'}
                            style={{
                              width: '100%',
                              minHeight: '44px',
                              padding: '0.55rem 0.85rem',
                              borderRadius: '0.5rem',
                              backgroundColor: 'var(--bg-deep)',
                              border: '1px solid var(--border-light)',
                              color: 'var(--text-primary)',
                              fontSize: '0.88rem',
                              outline: 'none',
                              ...catalogInvalidInputStyle(productFieldErrors.min_order)
                            }}
                          />
                          <CatalogFieldError message={productFieldErrors.min_order} />
                        </div>
                      )}

                      {typeConfig.minOrderLabel && (
                        <div>
                          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                            {typeConfig.maxOrderLabel || 'Maksimal Pemesanan (Opsional)'}
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={productForm.max_order}
                            onChange={(e) => setProductForm({ ...productForm, max_order: e.target.value === '' ? '' : Number(e.target.value) })}
                            placeholder={typeConfig.maxOrderPlaceholder || 'Tidak dibatasi'}
                            style={{
                              width: '100%',
                              minHeight: '44px',
                              padding: '0.55rem 0.85rem',
                              borderRadius: '0.5rem',
                              backgroundColor: 'var(--bg-deep)',
                              border: '1px solid var(--border-light)',
                              color: 'var(--text-primary)',
                              fontSize: '0.88rem',
                              outline: 'none'
                            }}
                          />
                        </div>
                      )}
                    </div>

                    {/* Status Ketersediaan Kontekstual (Universal untuk Seluruh 8 Tipe Katalog) */}
                    <div data-field-key="conservation_status">
                      <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem', color: 'var(--text-primary)' }}>
                        <span>Status Ketersediaan &amp; Pemesanan *</span>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          {productForm.product_type === 'service' ? 'Ketersediaan Jadwal' : ((productForm.product_type === 'property' || productForm.product_type === 'automotive') ? 'Status Listing Unit' : (productForm.product_type === 'food' ? 'Ketersediaan Menu' : 'Status Stok'))}
                        </span>
                      </label>
                      <TabletCustomSelect
                        value={productForm.conservation_status || productForm.attributes?.conservation_status || getAvailabilityStatusOptions((productForm.product_type || 'physical') as ItemCategoryType)[0].value}
                        onChange={(val) => {
                          setProductForm((p: any) => ({ ...p, conservation_status: val }));
                          updateProductAttribute('conservation_status', val);
                          clearProductFieldError('conservation_status');
                        }}
                        options={getAvailabilityStatusOptions((productForm.product_type || 'physical') as ItemCategoryType).map(opt => ({
                          value: opt.value,
                          label: opt.label,
                          description: opt.desc
                        }))}
                        triggerStyle={catalogInvalidInputStyle(productFieldErrors.conservation_status)}
                      />
                      <CatalogFieldError message={productFieldErrors.conservation_status} />
                    </div>

                    {/* Dynamic Type-Specific Attributes */}
                    <div style={{
                      padding: '1.25rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1rem'
                    }}>

                      {/* 1. BARANG FISIK */}
                      {productForm.product_type === 'physical' && (() => {
                        const weightParts = getPhysicalWeightInputParts(productForm.attributes.weight, productForm.attributes.weight_unit);
                        const weightInputValue = productForm.attributes.weight_input !== undefined
                          ? productForm.attributes.weight_input
                          : formatMeasuredValue(weightParts.amount, weightParts.unit);
                        const physDimSummary = formatPhysicalDimensionsDisplay(
                          productForm.attributes.length_cm,
                          productForm.attributes.width_cm,
                          productForm.attributes.height_cm
                        );
                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                              <div data-field-key="attr_condition">
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                                  Kondisi Barang *
                                </label>
                                <TabletCustomSelect
                                  value={productForm.attributes.condition || 'Baru'}
                                  onChange={(val) => {
                                    updateProductAttribute('condition', val);
                                    clearProductFieldError('attr_condition');
                                  }}
                                  options={[
                                    { value: 'Baru', label: 'Baru', description: 'Produk dalam kondisi gres 100% baru & tersegel' },
                                    { value: 'Bekas', label: 'Bekas / Second', description: 'Produk pernah digunakan / pre-owned' },
                                    { value: 'Refurbished', label: 'Refurbished', description: 'Produk rekondisi resmi & siap pakai' }
                                  ]}
                                  triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_condition)}
                                />
                                <CatalogFieldError message={productFieldErrors.attr_condition} />
                              </div>

                              <div data-field-key="attr_weight">
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                                  Berat Barang *
                                </label>
                                <MeasuredValueInput
                                  value={weightInputValue}
                                  units={WEIGHT_UNITS}
                                  defaultUnit={weightParts.unit}
                                  allowRange={false}
                                  allowDecimal={true}
                                  placeholder="Contoh: 500 atau 1.5"
                                  ariaLabel="Berat Barang"
                                  invalidStyle={catalogInvalidInputStyle(productFieldErrors.attr_weight)}
                                  onChange={(nextVal) => {
                                    const parsed = parseMeasuredValue(nextVal, WEIGHT_UNITS, weightParts.unit);
                                    const grams = normalizePhysicalWeightToGrams(parsed.amount, parsed.unit);
                                    setProductForm((p: any) => ({
                                      ...p,
                                      attributes: {
                                        ...p.attributes,
                                        weight_input: nextVal,
                                        weight: grams,
                                        weight_unit: parsed.unit,
                                      },
                                    }));
                                    if (grams > 0) clearProductFieldError('attr_weight');
                                  }}
                                />
                                <CatalogFieldError message={productFieldErrors.attr_weight} />
                              </div>

                              <div>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                                  Merek / Brand (Opsional)
                                </label>
                                <input
                                  type="text"
                                  value={productForm.attributes.brand || ''}
                                  onChange={(e) => updateProductAttribute('brand', e.target.value)}
                                  placeholder="Contoh: Nike / Asus / Custom"
                                  style={tabletInputStyle}
                                />
                              </div>

                              <div>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                                  Bahan / Material (Opsional)
                                </label>
                                <input
                                  type="text"
                                  value={productForm.attributes.material || ''}
                                  onChange={(e) => updateProductAttribute('material', e.target.value)}
                                  placeholder="Contoh: Katun Combed / Kayu Jati / Kulit"
                                  style={tabletInputStyle}
                                />
                              </div>

                              <div style={{ gridColumn: '1 / -1' }}>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                                  Pilihan Varian (Warna / Ukuran / Tipe) (Opsional)
                                </label>
                                <input
                                  type="text"
                                  value={productForm.attributes.variant || ''}
                                  onChange={(e) => updateProductAttribute('variant', e.target.value)}
                                  placeholder="Contoh: Hitam, Putih / Ukuran S, M, L / 128GB"
                                  style={tabletInputStyle}
                                />
                              </div>
                            </div>

                            <DimensionToggleSection
                              hasValue={Boolean(physDimSummary)}
                              summaryText={physDimSummary || undefined}
                              label="Tambah Dimensi (Opsional)"
                              helperText="Isi panjang, lebar, atau tinggi fisik barang (dalam cm) bila diperlukan."
                            >
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.75rem' }}>
                                <div>
                                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.3rem' }}>Panjang</label>
                                  <SuffixNumberInput
                                    value={productForm.attributes.length_cm || ''}
                                    onChange={(v) => updateProductAttribute('length_cm', v)}
                                    suffix="cm"
                                    allowDecimal={true}
                                    placeholder="40"
                                    ariaLabel="Panjang Barang"
                                  />
                                </div>
                                <div>
                                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.3rem' }}>Lebar</label>
                                  <SuffixNumberInput
                                    value={productForm.attributes.width_cm || ''}
                                    onChange={(v) => updateProductAttribute('width_cm', v)}
                                    suffix="cm"
                                    allowDecimal={true}
                                    placeholder="25"
                                    ariaLabel="Lebar Barang"
                                  />
                                </div>
                                <div>
                                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.3rem' }}>Tinggi</label>
                                  <SuffixNumberInput
                                    value={productForm.attributes.height_cm || ''}
                                    onChange={(v) => updateProductAttribute('height_cm', v)}
                                    suffix="cm"
                                    allowDecimal={true}
                                    placeholder="15"
                                    ariaLabel="Tinggi Barang"
                                  />
                                </div>
                              </div>
                            </DimensionToggleSection>
                          </div>
                        );
                      })()}

                      {/* 2. KULINER & F&B */}
                      {productForm.product_type === 'food' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                          <div data-field-key="attr_halal_status" style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Sertifikasi / Status Halal *
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.halal_status || 'Bersertifikat Halal Resmi (BPJPH / MUI)'}
                              onChange={(val) => {
                                updateProductAttribute('halal_status', val);
                                clearProductFieldError('attr_halal_status');
                              }}
                              options={[
                                { value: 'Bersertifikat Halal Resmi (BPJPH / MUI)', label: 'Bersertifikat Halal Resmi (BPJPH / MUI)', description: 'Telah terverifikasi & terdaftar resmi di BPJPH/MUI' },
                                { value: 'Halal (Bahan Baku Halal & Thayyib)', label: 'Halal (Bahan Baku Halal & Thayyib)', description: '100% menggunakan bahan baku halal, bebas babi/alkohol, bersih & higienis' },
                                { value: 'Dalam Proses Sertifikasi Halal', label: 'Dalam Proses Sertifikasi Halal', description: 'Sedang dalam proses audit sertifikasi halal' },
                                { value: 'Non-Halal', label: 'Non-Halal', description: 'Mengandung bahan non-halal / khusus non-muslim' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_halal_status)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_halal_status} />
                          </div>

                          <div style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Pilihan Varian / Level Rasa (Opsional)
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.variant || ''}
                              onChange={(e) => updateProductAttribute('variant', e.target.value)}
                              placeholder="Contoh: Original, Pedas Sedang, Ekstra Pedas"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Porsi / Isi Kemasan (Opsional)
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.portion_size || ''}
                              onChange={(e) => updateProductAttribute('portion_size', e.target.value)}
                              placeholder="Contoh: 1 Porsi / 500 gram / Box isi 10 pcs"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Estimasi Penyajian / Pre-Order (Opsional)
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.prep_time || ''}
                              onChange={(e) => updateProductAttribute('prep_time', e.target.value)}
                              placeholder="Contoh: 15 Menit (Siap Saji) / PO 1 Hari"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Suhu Penyimpanan
                            </label>
                            <TabletCustomSelect
                              value={normalizeStorageTempValue(productForm.attributes.storage_temp) || 'Suhu Ruang'}
                              onChange={(val) => updateProductAttribute('storage_temp', val)}
                              options={[
                                { value: 'Suhu Ruang', label: 'Suhu Ruang (Kering & Sejuk)' },
                                { value: 'Chiller (2°C - 8°C)', label: 'Dingin (Kulkas / Chiller 2-8°C)' },
                                { value: 'Freezer (-18°C)', label: 'Beku (Freezer -18°C)' },
                                { value: 'Hangat', label: 'Hangat (Warmer / Siap Santap)' }
                              ]}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Masa Simpan / Kadaluwarsa (Opsional)
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.expired_info || ''}
                              onChange={(e) => updateProductAttribute('expired_info', e.target.value)}
                              placeholder="Contoh: 24 Jam Suhu Ruang / 1 Bulan Freezer"
                              style={tabletInputStyle}
                            />
                          </div>
                        </div>
                      )}

                      {/* 3. ITEM DIGITAL */}
                      {productForm.product_type === 'digital' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                          <div data-field-key="attr_file_format">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Format File *
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.file_format || ''}
                              onChange={(e) => {
                                updateProductAttribute('file_format', e.target.value);
                                if (e.target.value.trim()) clearProductFieldError('attr_file_format');
                              }}
                              placeholder="Contoh: PDF, EPUB, ZIP, Figma"
                              style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors.attr_file_format) }}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_file_format} />
                          </div>

                          <div data-field-key="attr_file_size">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Ukuran File *
                            </label>
                            <MeasuredValueInput
                              value={productForm.attributes.file_size || ''}
                              units={FILE_SIZE_UNITS}
                              defaultUnit="MB"
                              allowRange={false}
                              allowDecimal={true}
                              placeholder="Contoh: 15 atau 1.2"
                              ariaLabel="Ukuran File"
                              invalidStyle={catalogInvalidInputStyle(productFieldErrors.attr_file_size)}
                              onChange={(nextVal) => {
                                updateProductAttribute('file_size', nextVal);
                                if (nextVal.trim()) clearProductFieldError('attr_file_size');
                              }}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_file_size} />
                          </div>

                          <div data-field-key="attr_license_type" style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Tipe Lisensi *
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.license_type || 'Lisensi Personal'}
                              onChange={(val) => {
                                updateProductAttribute('license_type', val);
                                clearProductFieldError('attr_license_type');
                              }}
                              options={[
                                { value: 'Lisensi Personal', label: 'Lisensi Personal', description: 'Hanya untuk pemakaian individu non-komersial' },
                                { value: 'Lisensi Komersial', label: 'Lisensi Komersial', description: 'Boleh digunakan untuk bisnis & proyek berbayar' },
                                { value: 'Resale Rights', label: 'Extended License / Resale Rights', description: 'Hak cipta diperluas / dapat dijual kembali' },
                                { value: 'Open Source', label: 'Open Source / Bebas', description: 'Bebas digunakan tanpa batasan royalti' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_license_type)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_license_type} />
                          </div>
                        </div>
                      )}

                      {/* 4. JASA & LAYANAN */}
                      {productForm.product_type === 'service' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                          <div style={{ gridColumn: '1 / -1', padding: '0.65rem 0.85rem', borderRadius: '0.55rem', backgroundColor: 'rgba(217, 119, 6, 0.08)', border: '1px solid rgba(217, 119, 6, 0.2)', fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                            Semua field di bawah bersifat <strong>opsional</strong> — field kosong otomatis disembunyikan dari pembeli. Rincian lengkap (rute, paket, syarat, biaya tambahan) tulis di <strong>Deskripsi Lengkap</strong>.
                          </div>

                          <div data-field-key="attr_service_location">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Metode Layanan (Opsional)
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.service_location || ''}
                              onChange={(val) => {
                                updateProductAttribute('service_location', val);
                                clearProductFieldError('attr_service_location');
                                if (isOnlineServiceLocation(val) && !(productForm.attributes.service_area || '').trim()) {
                                  updateProductAttribute('service_area', 'Seluruh Indonesia (Online)');
                                }
                              }}
                              options={[
                                { value: '', label: 'Kosongkan / Tidak Ditampilkan' },
                                ...getServiceLocationOptions(productForm.attributes.service_location).map((opt) => ({
                                  value: opt.value,
                                  label: opt.label,
                                  description: opt.description,
                                }))
                              ]}
                              placeholder="Pilih metode (opsional)"
                            />
                          </div>

                          <div data-field-key="attr_price_unit">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Satuan Tarif (Opsional)
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.price_unit || ''}
                              onChange={(val) => updateProductAttribute('price_unit', val)}
                              options={[
                                { value: '', label: 'Kosongkan / Tarif Standar' },
                                ...SERVICE_PRICE_UNIT_OPTIONS.map((o) => ({ value: o, label: o }))
                              ]}
                              placeholder="Pilih satuan (opsional)"
                            />
                          </div>

                          <div data-field-key="attr_service_area" style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Area Jangkauan (Opsional)
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.service_area || ''}
                              onChange={(e) => updateProductAttribute('service_area', e.target.value)}
                              placeholder={isOnlineServiceLocation(productForm.attributes.service_location) ? 'Contoh: Seluruh Indonesia (Online)' : 'Contoh: Jabodetabek & Tol / Radius 50 km'}
                              style={tabletInputStyle}
                            />
                          </div>

                          <div data-field-key="attr_duration">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Estimasi Durasi / Waktu Layanan (Opsional)
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.duration || ''}
                              onChange={(e) => updateProductAttribute('duration', e.target.value)}
                              placeholder="Contoh: 1-2 Jam / Per Rute / 3 Hari Kerja"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div data-field-key="attr_response_time">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Estimasi Respon / Tiba (Opsional)
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.response_time || ''}
                              onChange={(e) => updateProductAttribute('response_time', e.target.value)}
                              placeholder="Contoh: ±30-45 Menit / H-1 Booking"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div data-field-key="attr_service_hours">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Jam Layanan / Ketersediaan (Opsional)
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.service_hours || ''}
                              onChange={(e) => updateProductAttribute('service_hours', e.target.value)}
                              placeholder="Contoh: Siaga 24 Jam / Senin-Sabtu 08:00-17:00"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div data-field-key="attr_service_notes">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Ketentuan Singkat / Termasuk (Opsional)
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.service_notes || ''}
                              onChange={(e) => updateProductAttribute('service_notes', e.target.value)}
                              placeholder="Contoh: Termasuk supir & BBM / Survei gratis"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div data-field-key="attr_warranty_info" style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Garansi / Jaminan Layanan (Opsional)
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.warranty_info || ''}
                              onChange={(e) => updateProductAttribute('warranty_info', e.target.value)}
                              placeholder="Contoh: Garansi hasil 7 hari / Asuransi unit saat angkut"
                              style={tabletInputStyle}
                            />
                          </div>
                        </div>
                      )}

                      {/* 5. TANAMAN & BIBIT */}
                      {productForm.product_type === 'plant' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                          <div style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Nama Ilmiah / Botani (Latin) <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(Opsional)</span>
                            </label>
                            <input
                              type="text"
                              value={productForm.scientific_name || productForm.attributes.scientific_name || ''}
                              onChange={(e) => {
                                const v = e.target.value;
                                setProductForm((p: any) => ({ ...p, scientific_name: v, attributes: { ...p.attributes, scientific_name: v } }));
                              }}
                              placeholder="Contoh: Monstera deliciosa / Ficus microcarpa"
                              style={{ ...tabletInputStyle, fontStyle: 'italic' }}
                            />
                          </div>

                          <div data-field-key="attr_sunlight">
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              <Sun size={14} style={{ color: '#f59e0b' }} />
                              <span>Kebutuhan Sinar Matahari *</span>
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.sunlight || 'Partial Sun (Teduh Terang)'}
                              onChange={(val) => {
                                updateProductAttribute('sunlight', val);
                                clearProductFieldError('attr_sunlight');
                              }}
                              options={[
                                { value: 'Full Sun (Matahari Langsung)', label: 'Full Sun (Matahari Langsung)', description: 'Butuh 6+ jam sinar matahari langsung per hari' },
                                { value: 'Partial Sun (Teduh Terang)', label: 'Partial Sun (Teduh Terang)', description: 'Cahaya terang tidak langsung / naungan paranet' },
                                { value: 'Low Light / Indoor (Cahaya Rendah)', label: 'Low Light / Indoor', description: 'Cocok dalam ruangan dengan pencahayaan minim' },
                                { value: 'Fleksibel (Indoor / Outdoor)', label: 'Fleksibel (Indoor/Outdoor)', description: 'Bisa beradaptasi di dalam maupun luar ruangan' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_sunlight)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_sunlight} />
                          </div>

                          <div data-field-key="attr_watering">
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              <Droplets size={14} style={{ color: '#0ea5e9' }} />
                              <span>Kebutuhan Penyiraman *</span>
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.watering || 'Sedang (2-3 Hari Sekali)'}
                              onChange={(val) => {
                                updateProductAttribute('watering', val);
                                clearProductFieldError('attr_watering');
                              }}
                              options={[
                                { value: 'Banyak (Setiap Hari)', label: 'Banyak (Setiap Hari)', description: 'Media harus selalu lembab & rutin disiram' },
                                { value: 'Sedang (2-3 Hari Sekali)', label: 'Sedang (2-3 Hari Sekali)', description: 'Siram saat media tanam mulai agak kering' },
                                { value: 'Sedikit (1-2 Minggu Sekali / Sukulen & Kaktus)', label: 'Sedikit (1-2 Minggu Sekali)', description: 'Tahan kering, sukulen, kaktus, sansiviera' },
                                { value: 'Khusus / Tanaman Air', label: 'Khusus / Hidroponik & Air', description: 'Aquascape atau media terendam air' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_watering)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_watering} />
                          </div>

                          <div data-field-key="attr_planting_medium" style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Media Tanam *
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.planting_medium || ''}
                              onChange={(e) => {
                                updateProductAttribute('planting_medium', e.target.value);
                                if (e.target.value.trim()) clearProductFieldError('attr_planting_medium');
                              }}
                              placeholder="Contoh: Sekam Bakar, Pasir Malang, Humus"
                              style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors.attr_planting_medium) }}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_planting_medium} />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Tinggi Tanaman (Opsional)
                            </label>
                            <MeasuredValueInput
                              value={productForm.attributes.plant_height || ''}
                              units={PLANT_HEIGHT_UNITS}
                              defaultUnit="cm"
                              allowRange={true}
                              placeholder="Contoh: 25-35 atau 1.2"
                              ariaLabel="Tinggi Tanaman"
                              onChange={(nextVal) => updateProductAttribute('plant_height', nextVal)}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Ukuran Pot / Polybag (Opsional)
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.pot_size || ''}
                              onChange={(e) => updateProductAttribute('pot_size', e.target.value)}
                              placeholder="Contoh: Pot D17 / Polybag 20 cm"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div data-field-key="attr_protection_status">
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              <ShieldCheck size={14} style={{ color: '#10b981' }} />
                              <span>Status Legalitas Tanaman *</span>
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.protection_status || 'Non-Dilindungi (Aman Diperjualbelikan)'}
                              onChange={(val) => {
                                updateProductAttribute('protection_status', val);
                                clearProductFieldError('attr_protection_status');
                              }}
                              options={[
                                { value: 'Non-Dilindungi (Aman Diperjualbelikan)', label: 'Non-Dilindungi (Aman & Bebas)', description: 'Tanaman umum bebas izin diperjualbelikan' },
                                { value: 'Hasil Budidaya Nursery', label: 'Hasil Budidaya Nursery Resmi', description: 'Perbanyakan legal dari kebun/nursery bersertifikat' },
                                { value: 'Dilindungi (Sertifikasi/Izin Khusus)', label: 'Dilindungi (Izin Khusus/CITES)', description: 'Wajib sertifikasi BKSDA / CITES resmi' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_protection_status)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_protection_status} />
                          </div>

                          <div data-field-key="attr_delivery_condition">
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              <Package size={14} style={{ color: '#8b5cf6' }} />
                              <span>Kondisi Pengiriman Tanaman *</span>
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.delivery_condition || 'Kirim Bersama Pot & Media Tanam'}
                              onChange={(val) => {
                                updateProductAttribute('delivery_condition', val);
                                clearProductFieldError('attr_delivery_condition');
                              }}
                              options={[
                                { value: 'Kirim Bersama Pot & Media Tanam', label: 'Dengan Pot & Media Tanam', description: 'Tanaman aman dan siap langsung dipajang' },
                                { value: 'Kirim Bare Root (Tanpa Pot/Media Dikurangi)', label: 'Bare Root (Hemat Ongkir)', description: 'Akar dibungkus cocopeat lembab rapi' },
                                { value: 'Kirim Polybag', label: 'Polybag (Bibit)', description: 'Kemasan polybag bibit kebun hemat tempat' },
                                { value: 'Khusus Kurir Instan / Sameday', label: 'Khusus Kurir Instan / Sameday', description: 'Siap pajang, tanpa risiko rusak di perjalanan' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_delivery_condition)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_delivery_condition} />
                          </div>
                        </div>
                      )}

                      {/* 6. HEWAN */}
                      {productForm.product_type === 'fauna' && (() => {
                        const faunaExtraSummary = [
                          productForm.attributes.width ? `L ${productForm.attributes.width}` : '',
                          productForm.attributes.height ? `T ${productForm.attributes.height}` : '',
                        ].filter(Boolean).join(' \u00D7 ');
                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                              <div style={{ gridColumn: '1 / -1' }}>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                                  Nama Ilmiah / Taksonomi (Latin)
                                </label>
                                <input
                                  type="text"
                                  value={productForm.scientific_name || productForm.attributes.scientific_name || ''}
                                  onChange={(e) => {
                                    const v = e.target.value;
                                    setProductForm((p: any) => ({ ...p, scientific_name: v, attributes: { ...p.attributes, scientific_name: v } }));
                                  }}
                                  placeholder="Contoh: Scleropages formosus"
                                  style={{ ...tabletInputStyle, fontStyle: 'italic' }}
                                />
                              </div>

                              <div data-field-key="habitat">
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                                  Habitat Asli *
                                </label>
                                <input
                                  type="text"
                                  value={productForm.attributes.habitat || ''}
                                  onChange={(e) => {
                                    updateProductAttribute('habitat', e.target.value);
                                    if (e.target.value.trim()) clearProductFieldError('habitat');
                                  }}
                                  placeholder="Contoh: Air Tawar / Air Laut / Darat"
                                  style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors.habitat) }}
                                />
                                <CatalogFieldError message={productFieldErrors.habitat} />
                              </div>

                              <div data-field-key="diet">
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                                  Makanan / Diet *
                                </label>
                                <input
                                  type="text"
                                  value={productForm.attributes.diet || ''}
                                  onChange={(e) => {
                                    updateProductAttribute('diet', e.target.value);
                                    if (e.target.value.trim()) clearProductFieldError('diet');
                                  }}
                                  placeholder="Contoh: Pelet / Jangkrik / Udang"
                                  style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors.diet) }}
                                />
                                <CatalogFieldError message={productFieldErrors.diet} />
                              </div>

                              <div>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                                  Panjang / Ukuran Hewan (Opsional)
                                </label>
                                <MeasuredValueInput
                                  value={productForm.attributes.length || ''}
                                  units={LENGTH_UNITS}
                                  defaultUnit="cm"
                                  allowRange={true}
                                  placeholder="Contoh: 15 atau 15-20"
                                  ariaLabel="Panjang atau Ukuran Hewan"
                                  onChange={(nextVal) => updateProductAttribute('length', nextVal)}
                                />
                              </div>

                              <div>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                                  Berat Hewan (Opsional)
                                </label>
                                <MeasuredValueInput
                                  value={productForm.attributes.weight || ''}
                                  units={WEIGHT_UNITS}
                                  defaultUnit="gram"
                                  allowRange={true}
                                  placeholder="Contoh: 500 atau 1.5"
                                  ariaLabel="Berat Hewan"
                                  onChange={(nextVal) => updateProductAttribute('weight', nextVal)}
                                />
                              </div>

                              <div>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                                  Usia Hewan Saat Ini (Opsional)
                                </label>
                                <MeasuredValueInput
                                  value={productForm.attributes.age || ''}
                                  units={AGE_UNITS}
                                  defaultUnit="Bulan"
                                  allowRange={true}
                                  compact={true}
                                  placeholder="Contoh: 3 atau 4-6"
                                  ariaLabel="Usia Hewan Saat Ini"
                                  onChange={(nextVal) => updateProductAttribute('age', nextVal)}
                                />
                              </div>

                              <div>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                                  Estimasi Masa Hidup Spesies (Opsional)
                                </label>
                                <input
                                  type="text"
                                  value={productForm.attributes.lifespan || ''}
                                  onChange={(e) => updateProductAttribute('lifespan', e.target.value)}
                                  placeholder="Contoh: 10-15 Tahun"
                                  style={tabletInputStyle}
                                />
                              </div>

                              <div style={{ gridColumn: '1 / -1' }}>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                                  Asal Wilayah (Opsional)
                                </label>
                                <input
                                  type="text"
                                  value={productForm.attributes.native_region || ''}
                                  onChange={(e) => updateProductAttribute('native_region', e.target.value)}
                                  placeholder="Contoh: Kalimantan Barat / Lokal Farm"
                                  style={tabletInputStyle}
                                />
                              </div>
                            </div>

                            <DimensionToggleSection
                              hasValue={Boolean(faunaExtraSummary)}
                              summaryText={faunaExtraSummary || undefined}
                              label="Tambah Dimensi (Opsional)"
                              helperText="Tambahkan ukuran lebar atau tinggi hewan jika diperlukan (misal untuk kura-kura, reptil, atau mamalia)."
                            >
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                                <div>
                                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.3rem' }}>Lebar Hewan</label>
                                  <MeasuredValueInput
                                    value={productForm.attributes.width || ''}
                                    units={LENGTH_UNITS}
                                    defaultUnit="cm"
                                    allowRange={true}
                                    placeholder="Contoh: 8 atau 8-10"
                                    ariaLabel="Lebar Hewan"
                                    onChange={(nextVal) => updateProductAttribute('width', nextVal)}
                                  />
                                </div>
                                <div>
                                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.3rem' }}>Tinggi Hewan</label>
                                  <MeasuredValueInput
                                    value={productForm.attributes.height || ''}
                                    units={LENGTH_UNITS}
                                    defaultUnit="cm"
                                    allowRange={true}
                                    placeholder="Contoh: 12 atau 12-15"
                                    ariaLabel="Tinggi Hewan"
                                    onChange={(nextVal) => updateProductAttribute('height', nextVal)}
                                  />
                                </div>
                              </div>
                            </DimensionToggleSection>
                          </div>
                        );
                      })()}

                      {/* 7. PROPERTI & REAL ESTATE */}
                      {productForm.product_type === 'property' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                          <div data-field-key="attr_transaction_type">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Tipe Transaksi *
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.transaction_type || 'Dijual'}
                              onChange={(val) => {
                                updateProductAttribute('transaction_type', val);
                                clearProductFieldError('attr_transaction_type');
                              }}
                              options={[
                                { value: 'Dijual', label: 'Dijual (Jual Putus)', description: 'Pengalihan hak milik properti secara penuh' },
                                { value: 'Disewakan (Tahunan)', label: 'Disewakan (Tahunan)', description: 'Sewa kontrak dengan termin per tahun' },
                                { value: 'Disewakan (Bulanan)', label: 'Disewakan (Bulanan)', description: 'Sewa fleksibel dengan pembayaran per bulan' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_transaction_type)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_transaction_type} />
                          </div>

                          <div data-field-key="attr_certificate">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Legalitas / Sertifikat *
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.certificate || 'SHM (Sertifikat Hak Milik)'}
                              onChange={(val) => {
                                updateProductAttribute('certificate', val);
                                clearProductFieldError('attr_certificate');
                              }}
                              options={[
                                { value: 'SHM (Sertifikat Hak Milik)', label: 'SHM (Sertifikat Hak Milik)', description: 'Tingkat kepemilikan terkuat & tertinggi' },
                                { value: 'HGB (Hak Guna Bangunan)', label: 'HGB (Hak Guna Bangunan)', description: 'Hak mendirikan bangunan di atas tanah' },
                                { value: 'Strata Title / SHMRS', label: 'Strata Title / SHMRS', description: 'Kepemilikan unit apartemen / kondominium' },
                                { value: 'AJB (Akta Jual Beli)', label: 'AJB (Akta Jual Beli)', description: 'Bukti sah transaksi di hadapan PPAT' },
                                { value: 'Girik / Letter C', label: 'Girik / Letter C', description: 'Surat keterangan tanah adat / warisan' },
                                { value: 'Lainnya', label: 'Lainnya', description: 'Status legalitas atau dokumen khusus' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_certificate)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_certificate} />
                          </div>

                          <div data-field-key="attr_land_area">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Luas Tanah *
                            </label>
                            <SuffixNumberInput
                              value={productForm.attributes.land_area || ''}
                              onChange={(val) => {
                                updateProductAttribute('land_area', val);
                                if (val.trim()) clearProductFieldError('attr_land_area');
                              }}
                              suffix="m²"
                              allowDecimal={true}
                              placeholder="Contoh: 120"
                              ariaLabel="Luas Tanah"
                              invalidStyle={catalogInvalidInputStyle(productFieldErrors.attr_land_area)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_land_area} />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Luas Bangunan
                            </label>
                            <SuffixNumberInput
                              value={productForm.attributes.building_area || ''}
                              onChange={(val) => updateProductAttribute('building_area', val)}
                              suffix="m²"
                              allowDecimal={true}
                              placeholder="Kosong jika tanah"
                              ariaLabel="Luas Bangunan"
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Kamar Tidur (KT)
                            </label>
                            <SuffixNumberInput
                              value={productForm.attributes.bedrooms === '' || productForm.attributes.bedrooms === 0 ? '' : String(productForm.attributes.bedrooms ?? '')}
                              onChange={(val) => updateProductAttribute('bedrooms', val)}
                              suffix="Kamar"
                              placeholder="Contoh: 3"
                              ariaLabel="Jumlah Kamar Tidur"
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Kamar Mandi (KM)
                            </label>
                            <SuffixNumberInput
                              value={productForm.attributes.bathrooms === '' || productForm.attributes.bathrooms === 0 ? '' : String(productForm.attributes.bathrooms ?? '')}
                              onChange={(val) => updateProductAttribute('bathrooms', val)}
                              suffix="Kamar"
                              placeholder="Contoh: 2"
                              ariaLabel="Jumlah Kamar Mandi"
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Jumlah Lantai
                            </label>
                            <SuffixNumberInput
                              value={productForm.attributes.floors || ''}
                              onChange={(val) => updateProductAttribute('floors', val)}
                              suffix="Lantai"
                              placeholder="Contoh: 2"
                              ariaLabel="Jumlah Lantai"
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Kapasitas Carport
                            </label>
                            <SuffixNumberInput
                              value={productForm.attributes.carport || ''}
                              onChange={(val) => updateProductAttribute('carport', val)}
                              suffix="Mobil"
                              placeholder="Contoh: 2"
                              ariaLabel="Kapasitas Carport"
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Daya Listrik
                            </label>
                            <SuffixNumberInput
                              value={productForm.attributes.electricity || ''}
                              onChange={(val) => updateProductAttribute('electricity', val)}
                              suffix="VA"
                              placeholder="Contoh: 2200"
                              ariaLabel="Daya Listrik"
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Sumber Air
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.water_source || ''}
                              onChange={(e) => updateProductAttribute('water_source', e.target.value)}
                              placeholder="Contoh: PDAM / Sumur Bor"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Kondisi Perabotan
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.furnishing || 'Tidak Disebutkan'}
                              onChange={(val) => updateProductAttribute('furnishing', val)}
                              options={[
                                { value: 'Tidak Disebutkan', label: 'Tidak Disebutkan / Tidak Berlaku', description: 'Cocok untuk tanah kavling atau tidak mencantumkan perabot' },
                                { value: 'Unfurnished (Kosong)', label: 'Unfurnished (Kosong)', description: 'Unit kosong siap diisi perabot sendiri' },
                                { value: 'Semi-Furnished', label: 'Semi-Furnished', description: 'Sudah ada beberapa perabot utama (AC, Kitchen Set)' },
                                { value: 'Fully Furnished (Lengkap)', label: 'Fully Furnished (Lengkap)', description: 'Unit lengkap siap huni / tinggal bawa koper' }
                              ]}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Arah Hadap
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.facing || 'Tidak Disebutkan'}
                              onChange={(val) => updateProductAttribute('facing', val)}
                              options={[
                                { value: 'Tidak Disebutkan', label: 'Tidak Disebutkan' },
                                { value: 'Utara', label: 'Utara' },
                                { value: 'Selatan', label: 'Selatan' },
                                { value: 'Timur', label: 'Timur (Matahari Pagi)' },
                                { value: 'Barat', label: 'Barat' },
                                { value: 'Timur Laut', label: 'Timur Laut' },
                                { value: 'Tenggara', label: 'Tenggara' },
                                { value: 'Barat Daya', label: 'Barat Daya' },
                                { value: 'Barat Laut', label: 'Barat Laut' },
                                { value: 'Bebas / Fleksibel', label: 'Bebas / Fleksibel' }
                              ]}
                            />
                          </div>

                          <div data-field-key="attr_property_location" style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Lokasi / Wilayah Properti *
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.property_location || ''}
                              onChange={(e) => {
                                updateProductAttribute('property_location', e.target.value);
                                if (e.target.value.trim()) clearProductFieldError('attr_property_location');
                              }}
                              placeholder="Contoh: BSD City, Serpong, Tangerang Selatan"
                              style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors.attr_property_location) }}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_property_location} />
                          </div>
                        </div>
                      )}

                      {productForm.product_type === 'automotive' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                          <div style={{ gridColumn: '1 / -1', padding: '0.65rem 0.85rem', borderRadius: '0.55rem', backgroundColor: 'rgba(37, 99, 235, 0.08)', border: '1px solid rgba(37, 99, 235, 0.2)', fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                            Semua field spesifikasi bersifat <strong>opsional</strong> — field kosong tidak ditampilkan ke pembeli. Detail tambahan dapat dilengkapi di kolom Deskripsi.
                          </div>
                          {[
                            { key: 'vehicle_type', label: 'Jenis Kendaraan / Unit', options: AUTOMOTIVE_VEHICLE_TYPE_OPTIONS },
                            { key: 'transaction_type', label: 'Tipe Transaksi', options: AUTOMOTIVE_TRANSACTION_OPTIONS },
                            { key: 'price_unit', label: 'Satuan Harga', options: AUTOMOTIVE_PRICE_UNIT_OPTIONS },
                            { key: 'rental_scheme', label: 'Skema Sewa', options: AUTOMOTIVE_RENTAL_SCHEME_OPTIONS },
                            { key: 'vehicle_condition', label: 'Kondisi Unit', options: AUTOMOTIVE_CONDITION_OPTIONS },
                            { key: 'transmission', label: 'Transmisi', options: AUTOMOTIVE_TRANSMISSION_OPTIONS },
                            { key: 'fuel_type', label: 'Bahan Bakar / Penggerak', options: AUTOMOTIVE_FUEL_OPTIONS },
                            { key: 'stnk_status', label: 'Status STNK', options: AUTOMOTIVE_STNK_OPTIONS },
                            { key: 'bpkb_status', label: 'Status BPKB', options: AUTOMOTIVE_BPKB_OPTIONS },
                          ].map((sel) => (
                            <div key={sel.key} data-field-key={`attr_${sel.key}`}>
                              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>{sel.label} (Opsional)</label>
                              <TabletCustomSelect
                                value={productForm.attributes[sel.key] || ''}
                                onChange={(val) => updateProductAttribute(sel.key, val)}
                                options={[{ value: '', label: 'Kosongkan / Tidak Ditampilkan' }, ...sel.options.map((o) => ({ value: o, label: o }))]}
                                placeholder="Pilih (opsional)"
                              />
                            </div>
                          ))}
                          <div>
                            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>Merek (Opsional)</label>
                            <input type="text" value={productForm.attributes.brand || ''} onChange={(e) => updateProductAttribute('brand', e.target.value)} placeholder="Toyota, Honda, BYD..." style={tabletInputStyle} />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>Model / Seri (Opsional)</label>
                            <input type="text" value={productForm.attributes.model_name || ''} onChange={(e) => updateProductAttribute('model_name', e.target.value)} placeholder="Avanza, NMAX..." style={tabletInputStyle} />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>Varian / Trim (Opsional)</label>
                            <input type="text" value={productForm.attributes.variant_trim || ''} onChange={(e) => updateProductAttribute('variant_trim', e.target.value)} placeholder="1.5 G CVT, ABS..." style={tabletInputStyle} />
                          </div>
                          <div data-field-key="attr_year">
                            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>Tahun Produksi (Opsional)</label>
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={4}
                              value={productForm.attributes.year || ''}
                              onChange={(e) => { updateProductAttribute('year', e.target.value.replace(/\D/g, '').slice(0, 4)); clearProductFieldError('attr_year'); }}
                              placeholder="2022"
                              style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors.attr_year) }}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_year} />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>Warna (Opsional)</label>
                            <input type="text" value={productForm.attributes.color || ''} onChange={(e) => updateProductAttribute('color', e.target.value)} placeholder="Putih Mutiara, Hitam..." style={tabletInputStyle} />
                          </div>
                          <div data-field-key="attr_mileage_km">
                            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>Kilometer (Opsional)</label>
                            <SuffixNumberInput value={productForm.attributes.mileage_km || ''} onChange={(val) => { updateProductAttribute('mileage_km', val); clearProductFieldError('attr_mileage_km'); }} placeholder="28500" suffix="km" />
                            <CatalogFieldError message={productFieldErrors.attr_mileage_km} />
                          </div>
                          <div data-field-key="attr_engine_cc">
                            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>Kapasitas Mesin (Opsional)</label>
                            <SuffixNumberInput value={productForm.attributes.engine_cc || ''} onChange={(val) => { updateProductAttribute('engine_cc', val); clearProductFieldError('attr_engine_cc'); }} placeholder="1496" suffix="cc" />
                            <CatalogFieldError message={productFieldErrors.attr_engine_cc} />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>Baterai EV (Opsional)</label>
                            <input type="text" value={productForm.attributes.battery_kwh || ''} onChange={(e) => updateProductAttribute('battery_kwh', e.target.value)} placeholder="60,48 kWh" style={tabletInputStyle} />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>Masa Pajak (Opsional)</label>
                            <input type="text" value={productForm.attributes.tax_expiry || ''} onChange={(e) => updateProductAttribute('tax_expiry', e.target.value)} placeholder="08/2027" style={tabletInputStyle} />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>Wilayah Plat (Opsional)</label>
                            <input type="text" value={productForm.attributes.plate_code || ''} onChange={(e) => updateProductAttribute('plate_code', e.target.value)} placeholder="B (Jakarta)" style={tabletInputStyle} />
                          </div>
                          <div style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>Lokasi Unit / Showroom (Opsional)</label>
                            <input type="text" value={productForm.attributes.vehicle_location || ''} onChange={(e) => updateProductAttribute('vehicle_location', e.target.value)} placeholder="Bekasi Barat, Jawa Barat" style={tabletInputStyle} />
                          </div>
                          <div style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>Riwayat Pemakaian (Opsional)</label>
                            <input type="text" value={productForm.attributes.ownership_history || ''} onChange={(e) => updateProductAttribute('ownership_history', e.target.value)} placeholder="Servis record resmi, bebas tabrak & banjir" style={tabletInputStyle} />
                          </div>
                          <div style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>Info Kredit / DP (Opsional)</label>
                            <input type="text" value={productForm.attributes.credit_info || ''} onChange={(e) => updateProductAttribute('credit_info', e.target.value)} placeholder="Bisa DP mulai 20%, tenor 1-5 tahun" style={tabletInputStyle} />
                          </div>
                          <div style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>Kelengkapan / Fitur Utama (Opsional)</label>
                            <input type="text" value={productForm.attributes.facilities || ''} onChange={(e) => updateProductAttribute('facilities', e.target.value)} placeholder="Kunci serep, buku servis, kamera 360" style={tabletInputStyle} />
                          </div>
                        </div>
                      )}
                    </div>

                  {/* 1-10 Photos Manager */}
                  <div
                    data-field-key="photos"
                    style={{
                      padding: '1.25rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: productFieldErrors.photos ? '1px solid #ef4444' : '1px solid var(--border-light)',
                      boxShadow: productFieldErrors.photos ? '0 0 0 3px rgba(239, 68, 68, 0.12)' : undefined,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1rem'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                          <h4 style={{ fontSize: '0.92rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                            {typeConfig.photoLabel}
                          </h4>
                          <span style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '0.12rem 0.55rem',
                            borderRadius: '999px',
                            backgroundColor: validPhotoCount > 0 ? 'var(--primary-glow)' : 'var(--bg-card)',
                            color: validPhotoCount > 0 ? 'var(--primary)' : 'var(--text-secondary)',
                            border: '1px solid var(--border-light)'
                          }}>
                            {validPhotoCount} / 10 Foto
                          </span>
                        </div>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '0.2rem 0 0 0' }}>
                          {typeConfig.photoHelper}
                        </p>
                      </div>

                      {productPhotos.length < 10 && (
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                          <label
                            style={{
                              minHeight: '44px',
                              padding: '0.4rem 0.85rem',
                              fontSize: '0.8rem',
                              fontWeight: 700,
                              borderRadius: '0.5rem',
                              backgroundColor: 'var(--bg-card)',
                              border: '1px solid var(--border-light)',
                              color: 'var(--text-primary)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              cursor: isBatchUploading ? 'not-allowed' : 'pointer',
                              opacity: isBatchUploading ? 0.7 : 1
                            }}
                            title="Unggah banyak foto sekaligus dari perangkat tablet"
                          >
                            {isBatchUploading ? <RefreshCw size={14} className="animate-spin" /> : <Upload size={14} />}
                            <span>{isBatchUploading ? 'Memproses...' : 'Upload Sekaligus'}</span>
                            <input
                              type="file"
                              multiple
                              accept="image/*"
                              disabled={isBatchUploading}
                              style={{ display: 'none' }}
                              onChange={(e) => {
                                const selectedFiles = snapshotSelectedFiles(e.target.files);
                                e.target.value = '';
                                if (selectedFiles.length > 0) {
                                  void handleBatchPhotoUpload(selectedFiles);
                                }
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={handleAddPhotoRow}
                            style={{
                              minHeight: '44px',
                              padding: '0.4rem 0.85rem',
                              fontSize: '0.8rem',
                              fontWeight: 700,
                              borderRadius: '0.5rem',
                              backgroundColor: 'var(--primary)',
                              color: 'var(--on-primary, #ffffff)',
                              border: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              cursor: 'pointer'
                            }}
                          >
                            <Plus size={14} />
                            <span>Tambah Baris</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                      {productPhotos.map((imgUrl: any, index: any) => {
                        const normalizedFocus = normalizeImageFocus(productImageFocus?.[index]);
                        const hasPreviewUrl = Boolean(String(imgUrl || '').trim());
                        const isFocusExpanded = expandedFocusIndex === index && hasPreviewUrl;
                        return (
                        <div
                          key={index}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.65rem',
                            backgroundColor: 'var(--bg-card)',
                            padding: '0.65rem 0.85rem',
                            borderRadius: '0.65rem',
                            border: '1px solid var(--border-light)'
                          }}
                        >
                        <div
                          style={{
                            display: 'flex',
                            gap: '0.75rem',
                            alignItems: 'center',
                          }}
                        >
                          {/* Role Badge: Sampul vs Foto #{index + 1} */}
                          <div style={{ minWidth: '76px', textAlign: 'center', flexShrink: 0 }}>
                            {index === 0 ? (
                              <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem',
                                fontSize: '0.68rem',
                                fontWeight: 800,
                                color: 'var(--primary)',
                                backgroundColor: 'var(--primary-glow)',
                                border: '1px solid rgba(16, 185, 129, 0.3)',
                                padding: '0.2rem 0.5rem',
                                borderRadius: '0.35rem',
                                whiteSpace: 'nowrap'
                              }}>
                                <Star size={11} />
                                <span>Sampul</span>
                              </span>
                            ) : (
                              <span style={{
                                display: 'inline-block',
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                color: 'var(--text-secondary)',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px solid var(--border-light)',
                                padding: '0.2rem 0.5rem',
                                borderRadius: '0.35rem',
                                whiteSpace: 'nowrap'
                              }}>
                                Foto #{index + 1}
                              </span>
                            )}
                          </div>

                          {/* Thumbnail Preview */}
                          <div style={{
                            width: '46px',
                            height: '46px',
                            borderRadius: '0.45rem',
                            overflow: 'hidden',
                            border: '1px solid var(--border-light)',
                            backgroundColor: 'var(--bg-deep)',
                            flexShrink: 0,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            position: 'relative'
                          }}>
                            {imgUrl ? (
                              <img
                                src={imgUrl}
                                alt={`Preview Foto ${index + 1}`}
                                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: normalizedFocus }}
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                }}
                              />
                            ) : (
                              <ImageIcon size={18} style={{ color: 'var(--text-muted)' }} />
                            )}
                            {uploadingPhotoIndex === index && (
                              <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <RefreshCw size={14} className="animate-spin" color="#ffffff" />
                              </div>
                            )}
                          </div>

                          {/* URL Input & Single Device Upload Button */}
                          <div style={{ flex: 1, display: 'flex', gap: '0.5rem', alignItems: 'center', minWidth: 0 }}>
                            <input
                              type="text"
                              placeholder={isPendingBlobUrl(imgUrl) ? 'Foto siap diunggah saat Simpan (atau ganti URL)...' : `Tautan Foto ${index === 0 ? 'Sampul Utama (Wajib) *' : `${index + 1} (Opsional)`}`}
                              value={visibleImageUrlValue(imgUrl)}
                              onChange={(e) => handleUpdateProductPhoto(index, e.target.value)}
                              style={{
                                flex: 1,
                                minWidth: 0,
                                minHeight: '44px',
                                padding: '0.45rem 0.75rem',
                                borderRadius: '0.45rem',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px solid var(--border-light)',
                                color: 'var(--text-primary)',
                                fontSize: '0.84rem',
                                outline: 'none',
                                ...(index === 0 ? catalogInvalidInputStyle(productFieldErrors.photos) : undefined)
                              }}
                            />
                            <label
                              style={{
                                minHeight: '44px',
                                padding: '0 0.85rem',
                                borderRadius: '0.45rem',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px solid var(--border-light)',
                                color: 'var(--text-primary)',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                cursor: 'pointer',
                                whiteSpace: 'nowrap'
                              }}
                              title="Pilih foto dari perangkat tablet"
                            >
                              <Upload size={13} />
                              <span>Upload</span>
                              <input
                                type="file"
                                accept="image/*"
                                style={{ display: 'none' }}
                                onChange={(e) => {
                                  if (e.target.files && e.target.files[0]) {
                                    handleUploadPhotoAtIndex(index, e.target.files[0]);
                                    e.target.value = '';
                                  }
                                }}
                              />
                            </label>
                            {hasPreviewUrl && (
                              <button
                                type="button"
                                aria-label={`Atur titik fokus foto ${index + 1}`}
                                onClick={() => setExpandedFocusIndex(isFocusExpanded ? null : index)}
                                style={{
                                  minHeight: '44px',
                                  padding: '0 0.75rem',
                                  borderRadius: '0.45rem',
                                  backgroundColor: isFocusExpanded ? 'var(--primary-glow)' : 'var(--bg-deep)',
                                  border: isFocusExpanded ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                  color: isFocusExpanded ? 'var(--primary)' : 'var(--text-primary)',
                                  fontSize: '0.76rem',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap'
                                }}
                                title="Atur titik fokus area terpenting foto"
                              >
                                <Crosshair size={14} />
                                <span>Fokus ({normalizedFocus})</span>
                              </button>
                            )}
                          </div>

                          {/* Delete Row Button */}
                          {productPhotos.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                handleRemovePhotoRow(index);
                                setExpandedFocusIndex(prev => prev === index ? null : (prev !== null && prev > index ? prev - 1 : prev));
                              }}
                              style={{
                                width: '44px',
                                height: '44px',
                                minWidth: '44px',
                                minHeight: '44px',
                                borderRadius: '0.45rem',
                                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                border: '1px solid rgba(239, 68, 68, 0.25)',
                                color: 'var(--status-danger-text, #b91c1c)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                flexShrink: 0
                              }}
                              title="Hapus baris foto ini"
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                        {isFocusExpanded && (
                          <ImageFocalPointEditor
                            imageUrl={imgUrl}
                            focus={normalizedFocus}
                            onChange={(nextFocus) => {
                              setProductImageFocus?.((prev: string[]) => {
                                const base = Array.isArray(prev) ? [...prev] : productPhotos.map(() => DEFAULT_IMAGE_FOCUS);
                                while (base.length < productPhotos.length) base.push(DEFAULT_IMAGE_FOCUS);
                                base[index] = nextFocus;
                                return base;
                              });
                            }}
                            onClose={() => setExpandedFocusIndex(null)}
                          />
                        )}
                        </div>
                        );
                      })}
                    </div>
                    <CatalogFieldError message={productFieldErrors.photos} />
                  </div>


                  {/* Video Showcase Input */}
                  <div style={{
                    padding: '1.25rem',
                    borderRadius: '0.75rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)'
                  }}>
                    <VideoPreviewInput
                      value={productForm.video_url}
                      onChange={(val: any) => setProductForm((p: any) => ({ ...p, video_url: val }))}
                      label={typeConfig.videoLabel}
                      placeholder={typeConfig.videoPlaceholder}
                    />
                  </div>

                  {/* Marketplace Links (Non-property, non-automotive) */}
                  {productForm.product_type !== 'property' && productForm.product_type !== 'automotive' && (
                    <div style={{
                      padding: '1.25rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div>
                          <h4 style={{ fontSize: '0.88rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                            {productForm.product_type === 'service'
                              ? 'Link Platform Freelance / Pihak Ketiga (Opsional)'
                              : (productForm.product_type === 'food'
                                  ? 'Link Pesan-Antar / Toko Online (Opsional)'
                                  : 'Link Marketplace / Toko Online (Opsional)')}
                          </h4>
                          <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.15rem' }}>
                            {productForm.product_type === 'service'
                              ? 'Tautkan lapak jasa di Fastwork, Projects.co.id, Fiverr, dll.'
                              : (productForm.product_type === 'food'
                                  ? 'Tautkan link pesanan dari GoFood, GrabFood, ShopeeFood, Tokopedia, dll.'
                                  : 'Tautkan link produk spesifik dari Shopee, Tokopedia, TikTok Shop, dll.')}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleAddPurchaseLink}
                          style={{
                            minHeight: '44px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.45rem 0.9rem',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            backgroundColor: 'var(--primary-glow)',
                            color: 'var(--primary)',
                            border: '1px solid var(--primary)',
                            borderRadius: '0.45rem',
                            cursor: 'pointer'
                          }}
                        >
                          <Plus size={13} />
                          <span>Tambah Link</span>
                        </button>
                      </div>

                      {productForm.purchase_links.length === 0 ? (
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                          Belum ada link eksternal. Klik "Tambah Link" jika Anda menjual produk ini di marketplace lain.
                        </div>
                      ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.85rem' }}>
                          {productForm.purchase_links.map((link: any, index: any) => (
                            <div
                              key={index}
                              style={{
                                padding: '0.85rem',
                                border: '1px solid var(--border-light)',
                                borderRadius: '0.65rem',
                                backgroundColor: 'var(--bg-card)',
                                position: 'relative'
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => handleRemovePurchaseLink(index)}
                                style={{
                                  position: 'absolute',
                                  top: '0.5rem',
                                  right: '0.5rem',
                                  background: 'none',
                                  border: 'none',
                                  color: '#ef4444',
                                  cursor: 'pointer',
                                  padding: '0.25rem'
                                }}
                                title="Hapus Link"
                              >
                                <Trash2 size={14} />
                              </button>

                              <div data-field-key={`purchase_link_platform_${index}`} style={{ marginBottom: '0.5rem', width: '85%' }}>
                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, marginBottom: '0.2rem' }}>
                                  Platform / Toko *
                                </label>
                                <input
                                  type="text"
                                  placeholder={
                                    productForm.product_type === 'service'
                                      ? "Fastwork / Projects.co.id / Fiverr"
                                      : (productForm.product_type === 'food'
                                          ? "GoFood / GrabFood / ShopeeFood / Tokopedia"
                                          : "Shopee / Tokopedia / TikTok Shop")
                                  }
                                  value={link.platform}
                                  onChange={(e) => {
                                    handleUpdatePurchaseLink(index, 'platform', e.target.value);
                                    if (e.target.value.trim()) clearProductFieldError(`purchase_link_platform_${index}`);
                                  }}
                                  style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors[`purchase_link_platform_${index}`]) }}
                                />
                                <CatalogFieldError message={productFieldErrors[`purchase_link_platform_${index}`]} />
                              </div>

                              <div data-field-key={`purchase_link_url_${index}`}>
                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, marginBottom: '0.2rem' }}>
                                  URL Link Pembelian *
                                </label>
                                <input
                                  type="url"
                                  placeholder="https://..."
                                  value={link.url}
                                  onChange={(e) => {
                                    handleUpdatePurchaseLink(index, 'url', e.target.value);
                                    if (e.target.value.trim()) clearProductFieldError(`purchase_link_url_${index}`);
                                  }}
                                  style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors[`purchase_link_url_${index}`]) }}
                                />
                                <CatalogFieldError message={productFieldErrors[`purchase_link_url_${index}`]} />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* WhatsApp & Rekber Syariah Section */}
                  <div style={{
                    padding: '1.25rem',
                    borderRadius: '0.75rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.85rem'
                  }}>
                    <div>
                      <h4 style={{ fontSize: '0.88rem', fontWeight: 800, margin: '0 0 0.2rem 0', color: 'var(--text-primary)' }}>
                        {productForm.product_type === 'property'
                          ? 'Kontak & Janji Survey Properti'
                          : (productForm.product_type === 'automotive'
                              ? 'Opsi Kontak & Transaksi Otomotif'
                              : (productForm.product_type === 'service'
                                  ? 'Opsi Transaksi & Escrow Layanan'
                                  : (productForm.product_type === 'food'
                                      ? 'Opsi Transaksi Pesanan Kuliner'
                                      : 'Opsi Transaksi WhatsApp (Per Produk)')))}
                      </h4>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                        Atur jalur komunikasi langsung pelanggan dan sistem rekening bersama syariah:
                      </span>
                    </div>

                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: productForm.product_type === 'property' ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                      gap: '0.85rem'
                    }}>
                      {productForm.product_type !== 'property' && (
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.75rem',
                            padding: '0.85rem 1rem',
                            borderRadius: '0.65rem',
                            border: `1px solid ${(productForm.product_type === 'automotive' ? productForm.enable_wa_rekber === true : productForm.enable_wa_rekber !== false) ? 'var(--primary)' : 'var(--border-light)'}`,
                            backgroundColor: (productForm.product_type === 'automotive' ? productForm.enable_wa_rekber === true : productForm.enable_wa_rekber !== false) ? 'var(--primary-glow)' : 'var(--bg-card)',
                            cursor: 'pointer'
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={productForm.product_type === 'automotive' ? productForm.enable_wa_rekber === true : productForm.enable_wa_rekber !== false}
                            onChange={(e) => {
                              setProductForm((p: any) => ({ ...p, enable_wa_rekber: e.target.checked }));
                              if (inlineStoreWaError) setInlineStoreWaError(null);
                            }}
                            style={{ marginTop: '0.2rem', width: '16px', height: '16px', accentColor: 'var(--primary)', cursor: 'pointer', flexShrink: 0 }}
                          />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ fontSize: '0.84rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                              {productForm.product_type === 'service'
                                ? 'Rekber Syariah (Escrow Jasa)'
                                : (productForm.product_type === 'food'
                                    ? 'Rekber Syariah (Kuliner & Katering)'
                                    : (productForm.product_type === 'digital'
                                        ? 'Rekber Syariah (Item Digital & Lisensi)'
                                        : (productForm.product_type === 'plant'
                                            ? 'Rekber Syariah (Tanaman & Bibit)'
                                            : (productForm.product_type === 'fauna'
                                                ? 'Rekber Syariah (Hewan & Garansi Hidup)'
                                                : (productForm.product_type === 'automotive'
                                                    ? 'Rekber Syariah (Opsional)'
                                                    : 'Chat WA & Rekber Syariah (Barang Fisik)')))))}
                            </span>
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.15rem', lineHeight: 1.35 }}>
                              {productForm.product_type === 'service'
                                ? 'Dana ditahan aman di escrow Rekber Syariah hingga pengerjaan tuntas & diverifikasi klien (konfirmasi via WA toko).'
                                : productForm.product_type === 'food'
                                  ? 'Cocok untuk makanan beku, hampers, atau pesanan katering partai besar (konfirmasi via WA toko).'
                                  : productForm.product_type === 'digital'
                                    ? 'Proteksi pembayaran aman hingga tautan unduh atau lisensi resmi diterima pembeli (konfirmasi via WA toko).'
                                    : productForm.product_type === 'plant'
                                      ? 'Proteksi dana pembeli hingga tanaman hias / bibit tiba dalam kondisi segar & sehat (konfirmasi via WA toko).'
                                      : productForm.product_type === 'fauna'
                                        ? 'Proteksi dana pembeli dengan jaminan garansi hidup & kesehatan saat hewan tiba (konfirmasi via WA toko).'
                                        : 'Dana ditahan aman di rekening bersama hingga barang diterima & dicek pembeli (konfirmasi via WA toko).'}
                            </span>
                          </div>
                        </label>
                      )}

                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '0.75rem',
                          padding: '0.85rem 1rem',
                          borderRadius: '0.65rem',
                          border: `1px solid ${productForm.enable_wa_direct !== false ? 'var(--primary)' : 'var(--border-light)'}`,
                          backgroundColor: productForm.enable_wa_direct !== false ? 'var(--primary-glow)' : 'var(--bg-card)',
                          cursor: 'pointer'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={productForm.enable_wa_direct !== false}
                          onChange={(e) => {
                            setProductForm((p: any) => ({ ...p, enable_wa_direct: e.target.checked }));
                            if (inlineStoreWaError) setInlineStoreWaError(null);
                          }}
                          style={{ marginTop: '0.2rem', width: '16px', height: '16px', accentColor: 'var(--primary)', cursor: 'pointer', flexShrink: 0 }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <span style={{ fontSize: '0.84rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                            {productForm.product_type === 'property'
                              ? 'Chat WA (Janji Survey & Konsultasi)'
                              : (productForm.product_type === 'automotive'
                                  ? 'WA Langsung Penjual / Dealer'
                                  : (productForm.product_type === 'service'
                                      ? 'Chat WA (Konsultasi Langsung)'
                                      : (productForm.product_type === 'food'
                                          ? 'Chat WA (Pesan Antar / Sameday)'
                                          : 'Chat WA (Transaksi Langsung)')))}
                          </span>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.15rem', lineHeight: 1.35 }}>
                            {productForm.product_type === 'food'
                              ? 'Pembeli langsung memesan menu via chat WhatsApp untuk pengiriman instan/sameday.'
                              : 'Izinkan pembeli langsung berkonsultasi via WhatsApp.'}
                          </span>
                        </div>
                      </label>
                    </div>

                    {/* WhatsApp CS Channel Selector / Inline Quick Setup */}
                    {(() => {
                      const hasConfiguredStoreWA = Boolean(storefrontWA?.number?.replace(/\D/g, ''));
                      const activeWALabels = getActiveWAChannelLabels({
                        productType: productForm.product_type,
                        enableWaDirect: productForm.enable_wa_direct,
                        enableWaRekber: productForm.enable_wa_rekber
                      });
                      const waActive = activeWALabels.length > 0;

                      if (!hasConfiguredStoreWA && waActive) {
                        const previewNormalized = normalizeQuickWANumber(inlineStoreWaNumber);
                        return (
                          <div style={{
                            padding: '0.9rem 1.05rem',
                            borderRadius: '0.65rem',
                            backgroundColor: 'rgba(245, 158, 11, 0.09)',
                            border: inlineStoreWaError ? '1.5px solid #ef4444' : '1px solid rgba(245, 158, 11, 0.35)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.6rem'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem' }}>
                              <AlertTriangle size={17} style={{ color: inlineStoreWaError ? '#ef4444' : '#f59e0b', flexShrink: 0, marginTop: '0.1rem' }} />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                  Nomor WhatsApp Toko Belum Diatur
                                </div>
                                <p style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0 0', lineHeight: 1.45 }}>
                                  Opsi berikut mengarahkan pembeli ke WhatsApp toko: <strong>{activeWALabels.join(' & ')}</strong>. Isi nomor WhatsApp toko di bawah (otomatis tersimpan ke Profil Toko), atau nonaktifkan seluruh opsi WA jika item hanya memakai tautan marketplace.
                                </p>
                              </div>
                            </div>

                            <div>
                              <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                                Nomor WhatsApp Utama Toko *
                              </label>
                              <input
                                ref={inlineStoreWaInputRef}
                                type="tel"
                                inputMode="tel"
                                placeholder="Contoh: 0812 3456 7890 atau 62 812 3456 7890"
                                value={formatPhoneInputText(inlineStoreWaNumber)}
                                onChange={(e) => {
                                  applyPhoneInputWithCaret(e.currentTarget, e.target.value, (formatted) =>
                                    setInlineStoreWaNumber(formatted)
                                  );
                                  if (inlineStoreWaError) setInlineStoreWaError(null);
                                }}
                                style={{
                                  width: '100%',
                                  minHeight: '44px',
                                  padding: '0.6rem 0.85rem',
                                  borderRadius: '0.55rem',
                                  border: inlineStoreWaError ? '1.5px solid #ef4444' : '1px solid var(--border-light)',
                                  backgroundColor: 'var(--bg-card)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.86rem',
                                  fontVariantNumeric: 'tabular-nums',
                                  letterSpacing: '0.02em',
                                  boxSizing: 'border-box',
                                  outline: 'none'
                                }}
                              />
                              {previewNormalized && (
                                <div style={{ marginTop: '0.35rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.73rem', fontWeight: 700, color: 'var(--primary)' }}>
                                  <Smartphone size={14} style={{ flexShrink: 0 }} />
                                  <span>Format Publik: {formatPhoneNumber(previewNormalized)}</span>
                                </div>
                              )}
                              {inlineStoreWaError && (
                                <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.74rem', fontWeight: 700, color: '#ef4444', lineHeight: 1.35 }}>
                                  {inlineStoreWaError}
                                </p>
                              )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', paddingTop: '0.15rem' }}>
                              <button
                                type="button"
                                onClick={() => {
                                  setProductForm((p: any) => ({ ...p, enable_wa_rekber: false, enable_wa_direct: false }));
                                  setInlineStoreWaError(null);
                                }}
                                style={{
                                  minHeight: '44px',
                                  padding: '0.45rem 0.85rem',
                                  borderRadius: '0.5rem',
                                  border: '1px solid var(--border-light)',
                                  backgroundColor: 'var(--bg-card)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.74rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.4rem'
                                }}
                              >
                                <XCircle size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                                <span>Nonaktifkan Semua Opsi WA (Pakai Marketplace Saja)</span>
                              </button>
                            </div>
                          </div>
                        );
                      }

                      if (!hasConfiguredStoreWA && !waActive) {
                        return (
                          <div style={{ padding: '0.75rem 0.95rem', borderRadius: '0.65rem', border: '1px dashed var(--border-light)', backgroundColor: 'var(--bg-card)', fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                            Opsi WhatsApp dimatikan untuk item ini. Pembeli akan diarahkan ke tautan marketplace/platform eksternal yang Anda cantumkan di bawah.
                          </div>
                        );
                      }

                      return (
                        <div style={{
                          padding: '0.85rem 1rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.45rem'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <label style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
                              <MessageCircle size={15} style={{ color: 'var(--primary)' }} />
                              <span>Tujuan Kontak WhatsApp Item Ini</span>
                            </label>
                            <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                              Bawaan: Kontak Utama Toko
                            </span>
                          </div>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.3 }}>
                            Pilih nomor WhatsApp yang akan menerima pesanan / konsultasi khusus item ini.
                          </span>
                          <div style={{ marginTop: '0.25rem' }}>
                            <TabletCustomSelect
                              value={productForm.whatsapp_contact_id || 'default'}
                              onChange={(val: any) => setProductForm((p: any) => ({ ...p, whatsapp_contact_id: val }))}
                              options={[
                                {
                                  value: 'default',
                                  label: `[Default] Gunakan Kontak Utama Toko (${storefrontWA?.label || 'Utama'} - ${formatPhoneNumber(storefrontWA?.number || storeSettings.whatsapp_number || '-')})`
                                },
                                ...storeWAContacts
                                  .filter((c: any) => c.id !== storefrontWA?.id)
                                  .map((c: any) => ({
                                    value: c.id,
                                    label: `${c.label || 'CS Khusus'} (${formatPhoneNumber(c.number)})`
                                  }))
                              ]}
                              placeholder="Pilih saluran WhatsApp..."
                            />
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Delivery Terms, Warranty / Legal, and Description Textareas */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 0, width: '100%' }}>
                    {typeConfig.warrantyLabel ? (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem', minWidth: 0, width: '100%' }}>
                        <div style={{ minWidth: 0 }}>
                          <RichTextarea
                            label={typeConfig.deliveryTermsLabel}
                            rows={3}
                            placeholder={typeConfig.deliveryTermsPlaceholder}
                            value={productForm.shipping_terms}
                            onChange={(val: any) => setProductForm((p: any) => ({ ...p, shipping_terms: val }))}
                          />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <RichTextarea
                            label={typeConfig.warrantyLabel}
                            rows={3}
                            placeholder={typeConfig.warrantyPlaceholder}
                            value={productForm.warranty_info}
                            onChange={(val: any) => setProductForm((p: any) => ({ ...p, warranty_info: val }))}
                          />
                        </div>
                      </div>
                    ) : (
                      <div style={{ minWidth: 0 }}>
                        <RichTextarea
                          label={typeConfig.deliveryTermsLabel}
                          rows={3}
                          placeholder={typeConfig.deliveryTermsPlaceholder}
                          value={productForm.shipping_terms}
                          onChange={(val: any) => setProductForm((p: any) => ({ ...p, shipping_terms: val }))}
                        />
                      </div>
                    )}

                    <div style={{ minWidth: 0 }}>
                      <RichTextarea
                        fieldKey="description"
                        label={typeConfig.descLabel}
                        rows={5}
                        placeholder={typeConfig.descPlaceholder}
                        required={true}
                        error={productFieldErrors.description}
                        value={productForm.description}
                        onChange={(val) => {
                          setProductForm((p: any) => ({ ...p, description: val }));
                          clearProductFieldError('description');
                        }}
                        showZenFullscreen={true}
                      />
                    </div>

                    {/* Status Publikasi / Arsip Produk */}
                    <div style={{ padding: '1rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.84rem', fontWeight: 700, marginBottom: '0.65rem', color: 'var(--text-primary)' }}>
                        <Archive size={14} style={{ color: 'var(--primary)' }} />
                        <span>Status Publikasi Katalog</span>
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.65rem',
                            padding: '0.75rem 0.85rem',
                            borderRadius: '0.5rem',
                            border: productForm.is_active !== false ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                            backgroundColor: productForm.is_active !== false ? 'var(--primary-glow)' : 'transparent',
                            cursor: 'pointer'
                          }}
                        >
                          <input
                            type="radio"
                            name="tablet_is_active_status"
                            checked={productForm.is_active !== false}
                            onChange={() => setProductForm((p: any) => ({ ...p, is_active: true }))}
                            style={{ marginTop: '2px' }}
                          />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-primary)' }}>Publikasi Aktif</div>
                            <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: '2px' }}>Tampil di etalase & dapat dilihat pembeli</div>
                          </div>
                        </label>

                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.65rem',
                            padding: '0.75rem 0.85rem',
                            borderRadius: '0.5rem',
                            border: productForm.is_active === false ? '1px solid #f59e0b' : '1px solid var(--border-light)',
                            backgroundColor: productForm.is_active === false ? 'rgba(245, 158, 11, 0.08)' : 'transparent',
                            cursor: 'pointer'
                          }}
                        >
                          <input
                            type="radio"
                            name="tablet_is_active_status"
                            checked={productForm.is_active === false}
                            onChange={() => setProductForm((p: any) => ({ ...p, is_active: false }))}
                            style={{ marginTop: '2px' }}
                          />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--status-warning-text, #92400e)' }}>Arsipkan Sementara</div>
                            <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: '2px' }}>Sembunyikan dari pembeli (data tetap tersimpan)</div>
                          </div>
                        </label>
                      </div>
                    </div>
                  </div>

                    </div>

                    {/* 3. STICKY FOOTER ACTION BAR (TIDAK IKUT TERSCROLL) */}
                    <div style={{
                      padding: '1rem 1.5rem',
                      borderTop: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: selectedProductId !== 'new' ? 'space-between' : 'flex-end',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                      flexShrink: 0
                    }}>
                      {selectedProductId !== 'new' && (
                        <button
                          id="btn-hapus-produk"
                          data-testid="btn-hapus-produk"
                          type="button"
                          onClick={() => handleDeleteProduct(Number(selectedProductId))}
                          style={{
                            minHeight: '44px',
                            padding: '0.65rem 1.1rem',
                            borderRadius: '0.65rem',
                            border: '1px solid rgba(239, 68, 68, 0.3)',
                            backgroundColor: 'rgba(239, 68, 68, 0.08)',
                            color: 'var(--status-danger-text, #b91c1c)',
                            fontWeight: 600,
                            fontSize: '0.86rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            cursor: 'pointer'
                          }}
                        >
                          <Trash2 size={16} />
                          <span>Hapus Item</span>
                        </button>
                      )}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginLeft: 'auto' }}>
                        <button
                          type="button"
                          id="btn-batal-form-produk"
                          data-testid="btn-batal-form-produk"
                          onClick={() => {
                            setSelectedProductId(null);
                            setIsSelectingProductType(false);
                            try {
                              const url = new URL(window.location.href);
                              url.searchParams.delete('action');
                              url.searchParams.delete('id');
                              url.searchParams.delete('type');
                              url.searchParams.delete('catalog_type');
                              window.history.replaceState({ tab: 'items' }, '', url.toString());
                            } catch {}
                          }}
                          style={{
                            minHeight: '44px',
                            padding: '0.65rem 1.25rem',
                            borderRadius: '0.65rem',
                            backgroundColor: 'var(--bg-deep)',
                            color: 'var(--text-secondary)',
                            border: '1px solid var(--border-light)',
                            fontWeight: 600,
                            fontSize: '0.88rem',
                            cursor: 'pointer'
                          }}
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          id="btn-simpan-produk"
                          data-testid="btn-simpan-produk"
                          disabled={saving}
                          style={{
                            minHeight: '44px',
                            padding: '0.65rem 1.75rem',
                            borderRadius: '0.65rem',
                            backgroundColor: 'var(--primary)',
                            color: 'var(--on-primary, #ffffff)',
                            border: 'none',
                            fontWeight: 700,
                            fontSize: '0.9rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            cursor: saving ? 'not-allowed' : 'pointer'
                          }}
                        >
                          <Save size={16} />
                          {saving
                            ? 'Menyimpan...'
                            : selectedProductId === 'new'
                              ? 'Terbitkan Item'
                              : editingModerationMeta?.status === 'needs_fix'
                                ? 'Simpan & Ajukan Tinjauan Ulang'
                                : 'Simpan Perubahan'}
                        </button>
                      </div>
                    </div>
                  </form>
              );
            })()}
          </div>
        </div>
      )
  );
};

export default TabletProductCrudModal;
