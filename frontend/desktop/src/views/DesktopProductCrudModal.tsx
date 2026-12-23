import React from 'react';
import { CatalogFieldError, CatalogFreePriceSwitch } from '../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../shared/catalog/catalogFieldValidationStyles';
import { DimensionToggleSection, MeasuredValueInput, SuffixNumberInput } from '../../../shared/catalog/CatalogMeasurementInputs';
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
} from '../../../shared/catalog/measurementHelpers';
import { formatCatalogPriceInput } from '../../../shared/catalog/itemFormValidation';
import { ImageFocalPointEditor } from '../../../shared/catalog/ImageFocalPointEditor';
import { DEFAULT_IMAGE_FOCUS, normalizeImageFocus } from '../../../shared/catalog/productFocusAndPromo';
import { SharedPromoAndFeaturedFields } from '../../../shared/catalog/SharedPromoAndFeaturedFields';
import { snapshotSelectedFiles } from '../../../shared/upload/batchProductPhotos';
import { applyPhoneInputWithCaret, formatPhoneInputText, getActiveWAChannelLabels, normalizeQuickWANumber } from '../../../shared/whatsapp/quickStoreWhatsApp';
import { DesktopCustomSelect } from '../components/DesktopCustomSelect';
import { LazyRichTextarea as RichTextarea } from '../components/LazyRichTextarea';
import { VideoPreviewInput } from '../components/VideoEmbed';
import { formatPhoneNumber, getAvailabilityStatusOptions, getItemTypeFormConfig, type ItemCategoryType } from '../constants/catalogDomainConstants';
import { restoreTypeDraft, snapshotTypeDraft } from '../utils/catalogDraftBuffer';
import { AlertTriangle, Archive, ArrowLeft, Building2, Car, Check, Crosshair, FileCode, HelpCircle, Image, Loader, MessageCircle, Package, PawPrint, Plus, ShieldAlert, Smartphone, Sparkles, Sprout, Star, Tag, Trash2, Upload, Utensils, Wrench, X } from 'lucide-react';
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
} from '../../../shared/catalog/automotiveOptions';
import {
  SERVICE_PRICE_UNIT_OPTIONS,
  getServiceLocationOptions,
  isOnlineServiceLocation,
} from '../../../shared/catalog/serviceOptions';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopProductCrudModalProps {
  BROKEN_IMG_FALLBACK: any;
  clearCrudFieldError: (key: string) => void;
  crudError: any;
  crudFieldErrors: any;
  crudForm: { purchase_links: any[]; [key: string]: any };
  crudImageFocus?: string[];
  crudImages: any[];
  crudLoading: any;
  crudMode: any;
  customClass: any;
  customConservationStatus: any;
  customShippingCoverage: any;
  editingModerationMeta: any;
  getCategoryOptionsForType: (type?: any) => string[];
  getCleanDomain: (url?: string) => string;
  handleAddMasterOption: any;
  handleBatchImageUpload: any;
  handleCloseModal: any;
  handleFaunaSubmit: any;
  handleImageUpload: any;
  handleOverlayClick: any;
  inlineStoreWaError: any;
  inlineStoreWaInputRef: any;
  inlineStoreWaNumber: any;
  isBatchUploading: any;
  isFreePrice: any;
  isModalShaking: any;
  lastPaidPriceRef: any;
  normalizeUploadedUrl: any;
  parseRupiahInput: any;
  platformSettings: any;
  setCrudError: FlexibleSetter;
  setCrudFieldErrors: FlexibleSetter;
  setCrudForm: FlexibleSetter;
  setCrudImageFiles: FlexibleSetter;
  setCrudImageFocus?: FlexibleSetter;
  setCrudImages: FlexibleSetter;
  setCustomClass: FlexibleSetter;
  setInlineStoreWaError: FlexibleSetter;
  setInlineStoreWaNumber: FlexibleSetter;
  setIsFreePrice: FlexibleSetter;
  setShowCustomClassInput: FlexibleSetter;
  setShowRekberExplainerModal: FlexibleSetter;
  settings: any;
  showCustomClassInput: any;
  showCustomConservationStatusInput: any;
  showCustomShippingCoverageInput: any;
  showToast: (message: string, type?: 'success' | 'error' | 'info', actionLabel?: string, onAction?: () => void) => void;
  storeWAContacts: any[];
  storefrontWA: any;
  typeDraftsRef: any;
  uploadProgressText: any;
  uploadingIndex: any;
}

export const DesktopProductCrudModal: React.FC<DesktopProductCrudModalProps> = ({
  BROKEN_IMG_FALLBACK,
  clearCrudFieldError,
  crudError,
  crudFieldErrors,
  crudForm,
  crudImageFocus,
  crudImages,
  crudLoading,
  crudMode,
  customClass,
  customConservationStatus,
  customShippingCoverage,
  editingModerationMeta,
  getCategoryOptionsForType,
  getCleanDomain,
  handleAddMasterOption,
  handleBatchImageUpload,
  handleCloseModal,
  handleFaunaSubmit,
  handleImageUpload,
  handleOverlayClick,
  inlineStoreWaError,
  inlineStoreWaInputRef,
  inlineStoreWaNumber,
  isBatchUploading,
  isFreePrice,
  isModalShaking,
  lastPaidPriceRef,
  normalizeUploadedUrl,
  parseRupiahInput,
  platformSettings,
  setCrudError,
  setCrudFieldErrors,
  setCrudForm,
  setCrudImageFiles,
  setCrudImageFocus,
  setCrudImages,
  setCustomClass,
  setInlineStoreWaError,
  setInlineStoreWaNumber,
  setIsFreePrice,
  setShowCustomClassInput,
  setShowRekberExplainerModal,
  settings,
  showCustomClassInput,
  showCustomConservationStatusInput,
  showCustomShippingCoverageInput,
  showToast,
  storeWAContacts,
  storefrontWA,
  typeDraftsRef,
  uploadProgressText,
  uploadingIndex
}) => {
  const [expandedFocusIndex, setExpandedFocusIndex] = React.useState<number | null>(null);
  return (
    ((() => {
        const typeConfig = getItemTypeFormConfig(crudForm.product_type);
        const IconComponent = typeConfig.icon;
        
        return (
          <div 
            className="modal-overlay" 
            onClick={handleOverlayClick}
            style={{ 
              zIndex: 9998, 
              padding: '1.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <div 
              role="dialog"
              aria-modal="true"
              aria-labelledby="desktop-product-crud-modal-title"
              className={`glass-panel ${isModalShaking ? 'modal-shake' : ''}`}
              onClick={(e) => e.stopPropagation()} 
              style={{ 
                maxWidth: '940px', 
                width: '100%', 
                height: 'min(800px, calc(100vh - 3.5rem))',
                maxHeight: 'calc(100vh - 3.5rem)',
                display: 'flex',
                flexDirection: 'column',
                borderRadius: '1.25rem',
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card)',
                boxShadow: '0 25px 70px rgba(0, 0, 0, 0.55)',
                overflow: 'hidden',
                position: 'relative'
              }}
            >
              {/* FIXED MODAL HEADER */}
              <div style={{
                padding: '1.25rem 2rem 1rem',
                borderBottom: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card)',
                flexShrink: 0
              }}>
                {/* Row 1: Title, Subtitle & Non-overlapping Close Button */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0 }}>
                    <div style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '10px',
                      backgroundColor: `${typeConfig.color}20`,
                      border: `1px solid ${typeConfig.color}40`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: typeConfig.color,
                      flexShrink: 0
                    }}>
                      <IconComponent size={22} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <h2 id="desktop-product-crud-modal-title" style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {typeConfig.modalTitle(crudMode)}
                      </h2>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', margin: '0.15rem 0 0 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {typeConfig.modalSubtitle}
                      </p>
                    </div>
                  </div>

                  {/* Clean Close Button (Never overlaps category tabs) */}
                  <button 
                    type="button"
                    aria-label="Tutup formulir item katalog"
                    onClick={handleCloseModal}
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      backgroundColor: 'var(--bg-card-hover)',
                      border: '1px solid var(--border-light)',
                      color: 'var(--text-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      flexShrink: 0
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.15)'; e.currentTarget.style.color = '#ef4444'; e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.3)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)'; e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.borderColor = 'var(--border-light)'; }}
                    title="Tutup Form"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Row 2: Category Selector Pill Bar */}
                <div>
                  <span style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)', fontWeight: 800, display: 'block', marginBottom: '0.45rem' }}>
                    Pilih Tipe Item Katalog:
                  </span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.5rem' }}>
                    {[
                      { id: 'physical', name: 'Barang Fisik', icon: Package, color: '#1d4ed8', textColor: 'var(--primary)' },
                      { id: 'food', name: 'Kuliner', icon: Utensils, color: '#c2410c', textColor: 'var(--status-orange-text, #9a3412)' },
                      { id: 'digital', name: 'Item Digital', icon: FileCode, color: '#6d28d9', textColor: 'var(--status-purple-text, #6d28d9)' },
                      { id: 'service', name: 'Jasa & Layanan', icon: Wrench, color: '#b45309', textColor: 'var(--status-warning-text, #92400e)' },
                      { id: 'plant', name: 'Tanaman', icon: Sprout, color: '#047857', textColor: 'var(--status-success-text, #065f46)' },
                      { id: 'fauna', name: 'Hewan', icon: PawPrint, color: '#be123c', textColor: 'var(--status-danger-text, #b91c1c)' },
                      { id: 'property', name: 'Properti', icon: Building2, color: '#0369a1', textColor: 'var(--status-info-text, #0369a1)' },
                      { id: 'automotive', name: 'Otomotif', icon: Car, color: 'var(--status-info-text, #1d4ed8)', textColor: 'var(--status-info-text, #1d4ed8)' }
                    ].map((cat) => {
                      const CatIcon = cat.icon;
                      const isSelected = crudForm.product_type === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            if (crudForm.product_type === cat.id) return;
                            const targetType = cat.id as ItemCategoryType;
                            
                            // 1. Snapshot current type-specific inputs into buffer
                            const currentAttrsSnapshot = crudForm.product_type === 'fauna'
                              ? {
                                  ...crudForm.attributes,
                                  habitat: crudForm.habitat || '',
                                  diet: crudForm.diet || '',
                                  native_region: crudForm.native_region || '',
                                  age: crudForm.age || '',
                                  lifespan: crudForm.lifespan || '',
                                  length: crudForm.length || '',
                                  weight: crudForm.weight || '',
                                  width: crudForm.width || '',
                                  height: crudForm.height || '',
                                }
                              : crudForm.attributes;
                            typeDraftsRef.current = snapshotTypeDraft(
                              crudForm.product_type,
                              showCustomClassInput ? customClass.trim() : crudForm.class,
                              showCustomShippingCoverageInput ? customShippingCoverage.trim() : crudForm.shipping_coverage,
                              showCustomConservationStatusInput ? customConservationStatus.trim() : crudForm.conservation_status,
                              currentAttrsSnapshot,
                              showCustomClassInput ? customClass.trim() : '',
                              typeDraftsRef.current
                            );

                            // 2. Restore target type-specific inputs from buffer
                            const targetDraft = restoreTypeDraft(targetType, typeDraftsRef.current);
                            const targetConfig = getItemTypeFormConfig(targetType);

                            // 3. Update form state: canonical common data (name, price, images, desc) is preserved 100%
                            setCrudForm(prev => ({
                              ...prev,
                              product_type: targetType,
                              enable_wa_rekber: (targetType === 'property' || targetType === 'automotive') ? false : prev.enable_wa_rekber,
                              class: targetDraft.class || targetConfig.defaultCategory,
                              shipping_coverage: targetDraft.shipping_coverage || targetConfig.deliveryOptions[0] || 'Bisa Kirim se-Indonesia',
                              conservation_status: targetDraft.conservation_status || getAvailabilityStatusOptions(targetType)[0].value,
                              ...(targetType === 'fauna' ? {
                                habitat: targetDraft.attributes?.habitat ?? prev.habitat ?? '',
                                diet: targetDraft.attributes?.diet ?? prev.diet ?? '',
                                native_region: targetDraft.attributes?.native_region ?? prev.native_region ?? '',
                                age: targetDraft.attributes?.age ?? prev.age ?? '',
                                lifespan: targetDraft.attributes?.lifespan ?? prev.lifespan ?? '',
                                length: targetDraft.attributes?.length ?? prev.length ?? '',
                                weight: targetDraft.attributes?.weight ?? prev.weight ?? '',
                                width: targetDraft.attributes?.width ?? prev.width ?? '',
                                height: targetDraft.attributes?.height ?? prev.height ?? '',
                              } : {}),
                              attributes: {
                                ...prev.attributes,
                                ...targetDraft.attributes
                              }
                            }));

                            // 4. Restore custom category input state if previously used for this type
                            if (targetDraft.customClass) {
                              setCustomClass(targetDraft.customClass);
                              setShowCustomClassInput(true);
                            } else {
                              setCustomClass('');
                              setShowCustomClassInput(false);
                            }
                            setCrudFieldErrors({});

                            // 5. Tactile micro-feedback toast
                            showToast(`Format beralih ke ${cat.name}. Data umum & foto dipertahankan.`, 'info');
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.45rem',
                            padding: '0.55rem 0.45rem',
                            borderRadius: '0.6rem',
                            border: isSelected ? `2px solid ${cat.color}` : '1px solid var(--border-light)',
                            backgroundColor: isSelected ? `${cat.color}15` : 'var(--bg-deep)',
                            color: isSelected ? cat.textColor : 'var(--text-secondary)',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                            boxShadow: isSelected ? `0 2px 10px ${cat.color}25` : 'none'
                          }}
                        >
                          <CatIcon size={16} style={{ color: isSelected ? cat.textColor : 'var(--text-muted)' }} />
                          <span style={{ fontSize: '0.78rem', fontWeight: isSelected ? 800 : 600, whiteSpace: 'nowrap' }}>
                            {cat.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* SCROLLABLE FORM BODY */}
              <form 
                id="crud-form" 
                noValidate
                onSubmit={handleFaunaSubmit} 
                style={{ 
                  flex: 1, 
                  overflowY: 'auto', 
                  overflowX: 'hidden',
                  minWidth: 0,
                  padding: '1.5rem 2rem', 
                  display: 'flex', 
                  flexDirection: 'column', 
                  gap: '1.25rem' 
                }}
              >
                {crudError && (
                  <div className="alert alert-error" style={{ padding: '0.75rem 1rem', borderRadius: '0.5rem', backgroundColor: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.25)', color: '#f87171', fontSize: '0.84rem' }}>
                    {crudError}
                  </div>
                )}

                {crudMode === 'edit' && editingModerationMeta?.status === 'needs_fix' && (
                  <div
                    data-testid="needs-fix-form-banner"
                    style={{
                      padding: '0.9rem 1.05rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'rgba(245, 158, 11, 0.1)',
                      border: '1px solid rgba(245, 158, 11, 0.35)',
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
                      <p style={{ margin: 0, fontSize: '0.79rem', color: 'var(--text-primary)', lineHeight: 1.45 }}>
                        {editingModerationMeta.reason || 'Silakan perbaiki informasi item sesuai pedoman platform lalu simpan untuk mengajukan peninjauan ulang.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Name Input */}
                <div className="form-group" data-field-key="name" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-primary)' }}>{typeConfig.nameLabel}</label>
                  <input 
                    type="text" 
                    aria-label={typeConfig.nameLabel || 'Nama Item Katalog'}
                    className="form-input" 
                    placeholder={typeConfig.namePlaceholder}
                    value={crudForm.name}
                    onChange={(e) => {
                      setCrudForm({ ...crudForm, name: e.target.value });
                      if (e.target.value.trim()) clearCrudFieldError('name');
                    }}
                    style={{ height: '42px', fontSize: '0.92rem', ...catalogInvalidInputStyle(crudFieldErrors.name) }}
                  />
                  <CatalogFieldError message={crudFieldErrors.name} />
                </div>

                {/* Category Dropdown with Single Prominent Custom Add Button */}
                <div className="form-group" data-field-key="category" style={{ marginBottom: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                    <label className="form-label" style={{ margin: 0, fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                      {typeConfig.categoryLabel}
                    </label>

                    {/* Single Prominent Action Button with Tactile Button Design */}
                    <button 
                      type="button" 
                      onClick={() => {
                        const nextState = !showCustomClassInput;
                        setShowCustomClassInput(nextState);
                        if (!nextState) {
                          setCustomClass('');
                        }
                      }}
                      style={{ 
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.28rem 0.65rem',
                        borderRadius: '0.5rem',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        border: showCustomClassInput ? '1px solid var(--border-light)' : '1px solid var(--primary)',
                        backgroundColor: showCustomClassInput ? 'var(--bg-card-hover)' : 'rgba(16, 185, 129, 0.08)',
                        color: showCustomClassInput ? 'var(--text-secondary)' : 'var(--primary)',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                        boxShadow: showCustomClassInput ? 'none' : '0 1px 4px var(--primary-glow)'
                      }}
                      onMouseEnter={(e) => {
                        if (!showCustomClassInput) {
                          e.currentTarget.style.backgroundColor = 'var(--primary)';
                          e.currentTarget.style.color = '#ffffff';
                        } else {
                          e.currentTarget.style.borderColor = 'var(--text-muted)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!showCustomClassInput) {
                          e.currentTarget.style.backgroundColor = 'rgba(16, 185, 129, 0.08)';
                          e.currentTarget.style.color = 'var(--primary)';
                        } else {
                          e.currentTarget.style.borderColor = 'var(--border-light)';
                        }
                      }}
                    >
                      {showCustomClassInput ? (
                        <>
                          <ArrowLeft size={13} />
                          <span>Pilih dari Daftar Kategori</span>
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
                      padding: '0.85rem 1rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-card)',
                      border: '1.5px solid var(--primary)',
                      boxShadow: '0 4px 14px var(--primary-glow)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.65rem'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Tag size={15} color="var(--primary)" />
                          <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                            Buat Kategori Kustom Baru
                          </span>
                          <span style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '0.15rem 0.45rem',
                            borderRadius: '0.35rem',
                            backgroundColor: 'rgba(16, 185, 129, 0.12)',
                            color: 'var(--primary)',
                            textTransform: 'uppercase',
                            letterSpacing: '0.04em'
                          }}>
                            Kategori Baru
                          </span>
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
                            color: 'var(--text-secondary)',
                            fontSize: '0.76rem',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.2rem 0.4rem',
                            borderRadius: '0.35rem'
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--text-primary)'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-secondary)'; }}
                        >
                          <X size={13} />
                          <span>Batal</span>
                        </button>
                      </div>

                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <div style={{ position: 'relative', flex: 1 }}>
                          <input 
                            type="text" 
                            className="form-input" 
                            placeholder={`Ketik nama kategori baru yang Anda inginkan...`}
                            value={customClass}
                            onChange={(e) => {
                              setCustomClass(e.target.value);
                              setCrudForm({ ...crudForm, class: e.target.value });
                              if (e.target.value.trim()) clearCrudFieldError('category');
                            }}
                            autoFocus
                            style={{ 
                              height: '42px', 
                              fontSize: '0.88rem', 
                              paddingRight: customClass ? '2rem' : '0.85rem',
                              borderColor: crudFieldErrors.category ? '#ef4444' : 'var(--primary)',
                              ...(crudFieldErrors.category ? { boxShadow: '0 0 0 3px rgba(239, 68, 68, 0.12)' } : undefined)
                            }}
                          />
                          {customClass && (
                            <button
                              type="button"
                              onClick={() => {
                                setCustomClass('');
                                setCrudForm({ ...crudForm, class: '' });
                              }}
                              style={{
                                position: 'absolute',
                                right: '0.65rem',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                background: 'none',
                                border: 'none',
                                color: 'var(--text-muted)',
                                cursor: 'pointer',
                                padding: 0
                              }}
                            >
                              <X size={14} />
                            </button>
                          )}
                        </div>
                        <button 
                          type="button" 
                          className="btn-primary" 
                          disabled={!customClass.trim()}
                          style={{ 
                            padding: '0 1.25rem', 
                            height: '42px', 
                            fontSize: '0.84rem', 
                            borderRadius: '0.5rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            opacity: !customClass.trim() ? 0.6 : 1,
                            cursor: !customClass.trim() ? 'not-allowed' : 'pointer',
                            whiteSpace: 'nowrap'
                          }}
                          onClick={async () => {
                            if (!customClass.trim()) return;
                            await handleAddMasterOption('class', customClass.trim(), (val: any) => {
                              setCrudForm({ ...crudForm, class: customClass.trim() });
                              setCustomClass(val);
                              setShowCustomClassInput(false);
                            }, crudForm.product_type);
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
                    <DesktopCustomSelect
                      value={(crudForm.class && getCategoryOptionsForType(crudForm.product_type).includes(crudForm.class)) ? crudForm.class : typeConfig.defaultCategory}
                      onChange={(val) => {
                        if (val === '__ADD_NEW_CATEGORY__') {
                          setShowCustomClassInput(true);
                          setCustomClass('');
                        } else {
                          setCrudForm({ ...crudForm, class: val });
                          clearCrudFieldError('category');
                        }
                      }}
                      options={[
                        ...getCategoryOptionsForType(crudForm.product_type).map(cat => ({
                          value: cat,
                          label: cat
                        })),
                        {
                          value: '__ADD_NEW_CATEGORY__',
                          label: '+ Buat Kategori Baru (Ketik Sendiri)...'
                        }
                      ]}
                      placeholder="Pilih Kategori..."
                      style={{ height: '42px' }}
                      triggerStyle={catalogInvalidInputStyle(crudFieldErrors.category)}
                    />
                  )}
                  <CatalogFieldError message={crudFieldErrors.category} />
                </div>

                {/* Price and Min/Max Orders - Desktop 3 Columns */}
                <div style={{ 
                  display: 'grid', 
                  gridTemplateColumns: typeConfig.minOrderLabel ? 'minmax(0, 1.5fr) minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)',
                  gap: '1rem', 
                  alignItems: 'start' 
                }}>
                  {/* Harga Satuan Rupiah Input + Explicit Free Switch */}
                  <div className="form-group" data-field-key="price" style={{ marginBottom: 0, display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', minHeight: '32px', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
                      <label className="form-label" style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-primary)', margin: 0, lineHeight: '1.25' }}>
                        {typeConfig.priceLabel}
                      </label>
                      <CatalogFreePriceSwitch
                        isFree={isFreePrice}
                        compact={true}
                        onToggle={(nextIsFree) => {
                          if (nextIsFree) {
                            if (Number(crudForm.price) > 0) lastPaidPriceRef.current = Number(crudForm.price);
                            setIsFreePrice(true);
                            setCrudForm(prev => ({ ...prev, price: 0, compare_at_price: '' }));
                            clearCrudFieldError('price');
                            clearCrudFieldError('compare_at_price');
                          } else {
                            setIsFreePrice(false);
                            setCrudForm(prev => ({ ...prev, price: lastPaidPriceRef.current > 0 ? lastPaidPriceRef.current : 0 }));
                            clearCrudFieldError('price');
                          }
                        }}
                      />
                    </div>
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                      {!isFreePrice && (
                        <span style={{ position: 'absolute', left: '0.85rem', fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-secondary)', pointerEvents: 'none' }}>Rp</span>
                      )}
                      <input 
                        type="text" 
                        inputMode="numeric"
                        aria-label={typeConfig.priceLabel || 'Harga Item'}
                        className="form-input" 
                        readOnly={isFreePrice}
                        placeholder={isFreePrice ? 'Gratis (Rp 0)' : (typeConfig.pricePlaceholder || 'Contoh: 75.000')}
                        value={isFreePrice ? 'Gratis (Rp 0)' : formatCatalogPriceInput(crudForm.price, false)}
                        onChange={(e) => {
                          if (isFreePrice) return;
                          const parsed = parseRupiahInput(e.target.value);
                          if (parsed > 0) lastPaidPriceRef.current = parsed;
                          setCrudForm({ ...crudForm, price: parsed });
                          clearCrudFieldError('price');
                        }}
                        style={{
                          height: '42px',
                          paddingLeft: isFreePrice ? '0.85rem' : '2.5rem',
                          fontWeight: 800,
                          fontSize: '0.95rem',
                          color: 'var(--primary)',
                          backgroundColor: isFreePrice ? 'rgba(16, 185, 129, 0.08)' : undefined,
                          borderColor: isFreePrice ? 'var(--primary)' : undefined,
                          width: '100%',
                          boxSizing: 'border-box',
                          ...(!isFreePrice ? catalogInvalidInputStyle(crudFieldErrors.price) : undefined)
                        }}
                      />
                    </div>
                    <CatalogFieldError message={!isFreePrice ? crudFieldErrors.price : undefined} />
                  </div>

                  {/* Min & Max Order Inputs */}
                  {Boolean(typeConfig.minOrderLabel) && (
                    <>
                      <div className="form-group" data-field-key="min_order" style={{ marginBottom: 0, display: 'flex', flexDirection: 'column' }}>
                        <label className="form-label" style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-primary)', minHeight: '32px', display: 'flex', alignItems: 'center', marginBottom: '0.4rem', lineHeight: '1.25' }}>
                          {typeConfig.minOrderLabel || 'Minimal Pesanan *'}
                        </label>
                        <div>
                          <input 
                            type="number" 
                            aria-label={typeConfig.minOrderLabel || 'Minimal Pesanan'}
                            className="form-input" 
                            placeholder={typeConfig.minOrderPlaceholder || '1'}
                            min={1}
                            value={crudForm.min_order === 0 ? '' : (crudForm.min_order ?? '')}
                            onChange={(e) => {
                              const parsed = e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value, 10) || 0);
                              setCrudForm({ ...crudForm, min_order: parsed });
                              if (parsed >= 1) clearCrudFieldError('min_order');
                            }}
                            style={{ height: '42px', fontSize: '0.88rem', width: '100%', boxSizing: 'border-box', ...catalogInvalidInputStyle(crudFieldErrors.min_order) }}
                          />
                        </div>
                        <CatalogFieldError message={crudFieldErrors.min_order} />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0, display: 'flex', flexDirection: 'column' }}>
                        <label className="form-label" style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-primary)', minHeight: '32px', display: 'flex', alignItems: 'center', marginBottom: '0.4rem', lineHeight: '1.25' }}>
                          {typeConfig.maxOrderLabel || 'Maksimal Pesanan'}
                        </label>
                        <div>
                          <input 
                            type="number" 
                            aria-label={typeConfig.maxOrderLabel || 'Maksimal Pesanan'}
                            className="form-input" 
                            placeholder={typeConfig.maxOrderPlaceholder || 'Tanpa batas'}
                            min={crudForm.min_order || 1}
                            value={crudForm.max_order || ''}
                            onChange={(e) => setCrudForm({ ...crudForm, max_order: e.target.value === '' ? '' : Math.max(1, parseInt(e.target.value) || 1) })}
                            style={{ height: '42px', fontSize: '0.88rem', width: '100%', boxSizing: 'border-box' }}
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <SharedPromoAndFeaturedFields
                  price={crudForm.price}
                  compareAtPrice={crudForm.compare_at_price}
                  isFreePrice={isFreePrice}
                  isFeatured={Boolean(crudForm.is_featured)}
                  compareAtError={crudFieldErrors.compare_at_price}
                  parseRupiahInput={parseRupiahInput}
                  onChangeCompareAtPrice={(nextVal) => {
                    setCrudForm((prev: any) => ({ ...prev, compare_at_price: nextVal }));
                    clearCrudFieldError('compare_at_price');
                  }}
                  onToggleFeatured={(nextFeatured) => {
                    setCrudForm((prev: any) => ({ ...prev, is_featured: nextFeatured }));
                  }}
                />

                {/* Status Ketersediaan Kontekstual (Universal untuk Seluruh 8 Tipe Katalog) */}
                <div className="form-group" data-field-key="conservation_status" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-primary)', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span>Status Ketersediaan &amp; Pemesanan *</span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                      {crudForm.product_type === 'service' ? 'Ketersediaan Jadwal' : ((crudForm.product_type === 'property' || crudForm.product_type === 'automotive') ? 'Status Listing Unit' : (crudForm.product_type === 'food' ? 'Ketersediaan Menu' : 'Status Stok'))}
                    </span>
                  </label>
                  <DesktopCustomSelect
                    value={crudForm.conservation_status || getAvailabilityStatusOptions(crudForm.product_type)[0].value}
                    onChange={(val) => {
                      setCrudForm({ ...crudForm, conservation_status: val });
                      clearCrudFieldError('conservation_status');
                    }}
                    options={getAvailabilityStatusOptions(crudForm.product_type).map(opt => ({
                      value: opt.value,
                      label: opt.label
                    }))}
                    style={{ height: '42px' }}
                    triggerStyle={catalogInvalidInputStyle(crudFieldErrors.conservation_status)}
                  />
                  <CatalogFieldError message={crudFieldErrors.conservation_status} />
                </div>

                {/* ============================================================
                    DYNAMIC ATTRIBUTES SPECIFIC TO CATEGORY TYPE (DESKTOP)
                    ============================================================ */}

                {/* 1. BARANG FISIK */}
                {crudForm.product_type === 'physical' && (() => {
                  const weightParts = getPhysicalWeightInputParts(crudForm.attributes.weight, crudForm.attributes.weight_unit);
                  const weightInputValue = crudForm.attributes.weight_input !== undefined
                    ? crudForm.attributes.weight_input
                    : formatMeasuredValue(weightParts.amount, weightParts.unit);
                  const physDimSummary = formatPhysicalDimensionsDisplay(
                    crudForm.attributes.length_cm,
                    crudForm.attributes.width_cm,
                    crudForm.attributes.height_cm
                  );
                  return (
                    <div style={{ background: 'rgba(37, 99, 235, 0.05)', border: '1px solid rgba(37, 99, 235, 0.2)', padding: '1.25rem', borderRadius: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--primary-strong, #1d4ed8)', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block' }}>
                        Spesifikasi Barang Fisik
                      </span>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem' }}>
                        <div className="form-group" data-field-key="attr_condition" style={{ marginBottom: 0 }}>
                          <label className="form-label">Kondisi Barang *</label>
                          <DesktopCustomSelect
                            value={crudForm.attributes.condition || 'Baru'}
                            onChange={(val) => {
                              setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, condition: val as any } });
                              clearCrudFieldError('attr_condition');
                            }}
                            options={[
                              { value: 'Baru', label: 'Baru (Brand New)' },
                              { value: 'Bekas', label: 'Bekas (Second Mulus)' },
                              { value: 'Refurbished', label: 'Refurbished / Rekondisi' }
                            ]}
                            style={{ height: '42px' }}
                            triggerStyle={catalogInvalidInputStyle(crudFieldErrors.attr_condition)}
                          />
                          <CatalogFieldError message={crudFieldErrors.attr_condition} />
                        </div>
                        <div className="form-group" data-field-key="attr_weight" style={{ marginBottom: 0 }}>
                          <label className="form-label">Berat Barang *</label>
                          <MeasuredValueInput
                            value={weightInputValue}
                            units={WEIGHT_UNITS}
                            defaultUnit={weightParts.unit}
                            allowRange={false}
                            allowDecimal={true}
                            placeholder="Contoh: 500 atau 1.5"
                            ariaLabel="Berat Barang"
                            invalidStyle={catalogInvalidInputStyle(crudFieldErrors.attr_weight)}
                            onChange={(nextVal) => {
                              const parsed = parseMeasuredValue(nextVal, WEIGHT_UNITS, weightParts.unit);
                              const grams = normalizePhysicalWeightToGrams(parsed.amount, parsed.unit);
                              setCrudForm({
                                ...crudForm,
                                attributes: {
                                  ...crudForm.attributes,
                                  weight_input: nextVal,
                                  weight: grams,
                                  weight_unit: parsed.unit,
                                },
                              });
                              if (grams > 0) clearCrudFieldError('attr_weight');
                            }}
                          />
                          <CatalogFieldError message={crudFieldErrors.attr_weight} />
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label">Merek / Brand (Opsional)</label>
                          <input
                            type="text"
                            aria-label="Merek atau Brand"
                            className="form-input"
                            placeholder="Contoh: Nike / Asus / Custom Handmade"
                            value={crudForm.attributes.brand || ''}
                            onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, brand: e.target.value } })}
                            style={{ height: '42px' }}
                          />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label">Bahan / Material (Opsional)</label>
                          <input
                            type="text"
                            aria-label="Bahan atau Material"
                            className="form-input"
                            placeholder="Contoh: Katun Combed 24s / Kayu Jati / Kulit Sapi"
                            value={crudForm.attributes.material || ''}
                            onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, material: e.target.value } })}
                            style={{ height: '42px' }}
                          />
                        </div>
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Pilihan Varian (Warna / Ukuran / Tipe) (Opsional)</label>
                        <input
                          type="text"
                          aria-label="Pilihan Varian Warna Ukuran atau Tipe"
                          className="form-input"
                          placeholder="Contoh: Hitam, Putih / Ukuran S, M, L, XL / 128GB"
                          value={crudForm.attributes.variant || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, variant: e.target.value } })}
                          style={{ height: '42px' }}
                        />
                      </div>
                      <DimensionToggleSection
                        hasValue={Boolean(physDimSummary)}
                        summaryText={physDimSummary || undefined}
                        label="Tambah Dimensi (Opsional)"
                        helperText="Isi panjang, lebar, atau tinggi fisik barang (dalam cm) agar pembeli mengetahui ukuran aslinya."
                      >
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.85rem' }}>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label">Panjang</label>
                            <SuffixNumberInput
                              value={crudForm.attributes.length_cm || ''}
                              onChange={(v) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, length_cm: v } })}
                              suffix="cm"
                              allowDecimal={true}
                              placeholder="Contoh: 40"
                              ariaLabel="Panjang Barang"
                            />
                          </div>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label">Lebar</label>
                            <SuffixNumberInput
                              value={crudForm.attributes.width_cm || ''}
                              onChange={(v) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, width_cm: v } })}
                              suffix="cm"
                              allowDecimal={true}
                              placeholder="Contoh: 25"
                              ariaLabel="Lebar Barang"
                            />
                          </div>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label">Tinggi</label>
                            <SuffixNumberInput
                              value={crudForm.attributes.height_cm || ''}
                              onChange={(v) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, height_cm: v } })}
                              suffix="cm"
                              allowDecimal={true}
                              placeholder="Contoh: 15"
                              ariaLabel="Tinggi Barang"
                            />
                          </div>
                        </div>
                      </DimensionToggleSection>
                    </div>
                  );
                })()}

                {/* 2. ITEM DIGITAL */}
                {crudForm.product_type === 'digital' && (
                  <div style={{ background: 'rgba(139, 92, 246, 0.05)', border: '1px solid rgba(139, 92, 246, 0.2)', padding: '1.25rem', borderRadius: '0.85rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--status-purple-text, #6d28d9)', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block', marginBottom: '0.85rem' }}>
                      Atribut Spesifik Item Digital
                    </span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '1rem' }}>
                      <div className="form-group" data-field-key="attr_file_format" style={{ marginBottom: 0 }}>
                        <label className="form-label">Format File *</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: PDF, EPUB, ZIP, Figma"
                          value={crudForm.attributes.file_format || ''}
                          onChange={(e) => {
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, file_format: e.target.value } });
                            if (e.target.value.trim()) clearCrudFieldError('attr_file_format');
                          }}
                          style={{ height: '42px', ...catalogInvalidInputStyle(crudFieldErrors.attr_file_format) }}
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_file_format} />
                      </div>
                      <div className="form-group" data-field-key="attr_file_size" style={{ marginBottom: 0 }}>
                        <label className="form-label">Ukuran File *</label>
                        <MeasuredValueInput
                          value={crudForm.attributes.file_size || ''}
                          units={FILE_SIZE_UNITS}
                          defaultUnit="MB"
                          allowRange={false}
                          allowDecimal={true}
                          placeholder="Contoh: 15 atau 1.2"
                          ariaLabel="Ukuran File"
                          invalidStyle={catalogInvalidInputStyle(crudFieldErrors.attr_file_size)}
                          onChange={(nextVal) => {
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, file_size: nextVal } });
                            if (nextVal.trim()) clearCrudFieldError('attr_file_size');
                          }}
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_file_size} />
                      </div>
                      <div className="form-group" data-field-key="attr_license_type" style={{ marginBottom: 0 }}>
                        <label className="form-label">Tipe Lisensi *</label>
                        <DesktopCustomSelect
                          value={crudForm.attributes.license_type || 'Lisensi Personal'}
                          onChange={(val) => {
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, license_type: val } });
                            clearCrudFieldError('attr_license_type');
                          }}
                          options={[
                            { value: 'Lisensi Personal', label: 'Lisensi Personal (Penggunaan Pribadi)' },
                            { value: 'Lisensi Komersial', label: 'Lisensi Komersial (Bisnis/Proyek)' },
                            { value: 'Resale Rights', label: 'Extended License / Resell Rights' },
                            { value: 'Open Source', label: 'Open Source / Bebas' }
                          ]}
                          style={{ height: '42px' }}
                          triggerStyle={catalogInvalidInputStyle(crudFieldErrors.attr_license_type)}
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_license_type} />
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. HEWAN */}
                {crudForm.product_type === 'fauna' && (() => {
                  const faunaExtraSummary = [
                    crudForm.width ? `L ${crudForm.width}` : '',
                    crudForm.height ? `T ${crudForm.height}` : '',
                  ].filter(Boolean).join(' \u00D7 ');
                  return (
                    <div style={{ background: 'rgba(225, 29, 72, 0.05)', border: '1px solid rgba(225, 29, 72, 0.2)', padding: '1.25rem', borderRadius: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--status-danger-text, #b91c1c)', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block' }}>
                        Atribut Spesifik Hewan
                      </span>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem' }}>
                        <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                          <label className="form-label">Nama Ilmiah / Taksonomi (Latin)</label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="Contoh: Scleropages formosus"
                            value={crudForm.scientific_name}
                            onChange={(e) => setCrudForm({ ...crudForm, scientific_name: e.target.value })}
                            style={{ height: '42px', fontStyle: 'italic' }}
                          />
                        </div>
                        <div className="form-group" data-field-key="habitat" style={{ marginBottom: 0, minWidth: 0 }}>
                          <label className="form-label">Habitat Asli *</label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="Contoh: Air Tawar / Air Laut / Darat"
                            value={crudForm.habitat}
                            onChange={(e) => {
                              setCrudForm({ ...crudForm, habitat: e.target.value });
                              if (e.target.value.trim()) clearCrudFieldError('habitat');
                            }}
                            style={{ height: '42px', ...catalogInvalidInputStyle(crudFieldErrors.habitat) }}
                          />
                          <CatalogFieldError message={crudFieldErrors.habitat} />
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem' }}>
                        <div className="form-group" data-field-key="diet" style={{ marginBottom: 0, minWidth: 0 }}>
                          <label className="form-label">Makanan / Diet *</label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="Contoh: Pelet / Jangkrik / Udang / Karnivora"
                            value={crudForm.diet}
                            onChange={(e) => {
                              setCrudForm({ ...crudForm, diet: e.target.value });
                              if (e.target.value.trim()) clearCrudFieldError('diet');
                            }}
                            style={{ height: '42px', ...catalogInvalidInputStyle(crudFieldErrors.diet) }}
                          />
                          <CatalogFieldError message={crudFieldErrors.diet} />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                          <label className="form-label">Asal Wilayah (Opsional)</label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="Contoh: Kalimantan Barat / Lokal Farm"
                            value={crudForm.native_region}
                            onChange={(e) => setCrudForm({ ...crudForm, native_region: e.target.value })}
                            style={{ height: '42px' }}
                          />
                        </div>
                      </div>
                      {/* Panjang/Ukuran & Berat terpisah dengan satuan jelas */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem' }}>
                        <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                          <label className="form-label">Panjang / Ukuran Hewan (Opsional)</label>
                          <MeasuredValueInput
                            value={crudForm.length || ''}
                            units={LENGTH_UNITS}
                            defaultUnit="cm"
                            allowRange={true}
                            placeholder="Contoh: 15 atau 15-20"
                            ariaLabel="Panjang atau Ukuran Hewan"
                            onChange={(nextVal) => setCrudForm({ ...crudForm, length: nextVal })}
                          />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                          <label className="form-label">Berat Hewan (Opsional)</label>
                          <MeasuredValueInput
                            value={crudForm.weight || ''}
                            units={WEIGHT_UNITS}
                            defaultUnit="gram"
                            allowRange={true}
                            placeholder="Contoh: 500 atau 1.5"
                            ariaLabel="Berat Hewan"
                            onChange={(nextVal) => setCrudForm({ ...crudForm, weight: nextVal })}
                          />
                        </div>
                      </div>
                      {/* Usia Saat Ini vs Estimasi Masa Hidup terpisah tegas */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem' }}>
                        <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                          <label className="form-label">Usia Hewan Saat Ini (Opsional)</label>
                          <MeasuredValueInput
                            value={crudForm.age || ''}
                            units={AGE_UNITS}
                            defaultUnit="Bulan"
                            allowRange={true}
                            placeholder="Contoh: 3 atau 4-6"
                            ariaLabel="Usia Hewan Saat Ini"
                            onChange={(nextVal) => setCrudForm({ ...crudForm, age: nextVal })}
                          />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                          <label className="form-label">Estimasi Masa Hidup Spesies (Opsional)</label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="Contoh: 10-15 Tahun"
                            value={crudForm.lifespan}
                            onChange={(e) => setCrudForm({ ...crudForm, lifespan: e.target.value })}
                            style={{ height: '42px' }}
                          />
                        </div>
                      </div>
                      {/* Toggle Dimensi Tambahan (Lebar & Tinggi) */}
                      <DimensionToggleSection
                        hasValue={Boolean(faunaExtraSummary)}
                        summaryText={faunaExtraSummary || undefined}
                        label="Tambah Dimensi (Opsional)"
                        helperText="Tambahkan ukuran lebar atau tinggi hewan jika diperlukan (misal untuk kura-kura, reptil, atau mamalia)."
                      >
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem' }}>
                          <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                            <label className="form-label">Lebar Hewan</label>
                            <MeasuredValueInput
                              value={crudForm.width || ''}
                              units={LENGTH_UNITS}
                              defaultUnit="cm"
                              allowRange={true}
                              placeholder="Contoh: 8 atau 8-10"
                              ariaLabel="Lebar Hewan"
                              onChange={(nextVal) => setCrudForm({ ...crudForm, width: nextVal })}
                            />
                          </div>
                          <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                            <label className="form-label">Tinggi Hewan</label>
                            <MeasuredValueInput
                              value={crudForm.height || ''}
                              units={LENGTH_UNITS}
                              defaultUnit="cm"
                              allowRange={true}
                              placeholder="Contoh: 12 atau 12-15"
                              ariaLabel="Tinggi Hewan"
                              onChange={(nextVal) => setCrudForm({ ...crudForm, height: nextVal })}
                            />
                          </div>
                        </div>
                      </DimensionToggleSection>
                    </div>
                  );
                })()}

                {/* TANAMAN */}
                {crudForm.product_type === 'plant' && (
                  <div style={{ background: 'rgba(5, 150, 105, 0.05)', border: '1px solid rgba(5, 150, 105, 0.2)', padding: '1.25rem', borderRadius: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--status-success-text, #065f46)', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block' }}>
                      Atribut Spesifik Tanaman
                    </span>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem' }}>
                      <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                        <label className="form-label">Nama Ilmiah / Botani (Latin)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: Monstera deliciosa / Ficus microcarpa"
                          value={crudForm.scientific_name}
                          onChange={(e) => setCrudForm({ ...crudForm, scientific_name: e.target.value })}
                          style={{ height: '42px', fontStyle: 'italic' }}
                        />
                      </div>
                      <div className="form-group" data-field-key="attr_protection_status" style={{ marginBottom: 0, minWidth: 0 }}>
                        <label className="form-label">Status Legalitas Tanaman *</label>
                        <DesktopCustomSelect
                          value={crudForm.attributes?.protection_status || 'Non-Dilindungi (Aman Diperjualbelikan)'}
                          onChange={(val) => {
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, protection_status: val } });
                            clearCrudFieldError('attr_protection_status');
                          }}
                          options={[
                            { value: 'Non-Dilindungi (Aman Diperjualbelikan)', label: 'Non-Dilindungi (Aman & Bebas Diperjualbelikan)' },
                            { value: 'Hasil Budidaya Nursery', label: 'Hasil Budidaya Nursery (Penangkar Bersertifikat)' },
                            { value: 'Dilindungi (Sertifikasi/Izin Khusus)', label: 'Dilindungi (Sertifikasi/Izin Khusus / CITES)' }
                          ]}
                          style={{ height: '42px' }}
                          triggerStyle={catalogInvalidInputStyle(crudFieldErrors.attr_protection_status)}
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_protection_status} />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem' }}>
                      <div className="form-group" data-field-key="attr_sunlight" style={{ marginBottom: 0, minWidth: 0 }}>
                        <label className="form-label">Kebutuhan Sinar Matahari *</label>
                        <DesktopCustomSelect
                          value={crudForm.attributes?.sunlight || 'Partial Sun (Teduh Terang)'}
                          onChange={(val) => {
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, sunlight: val } });
                            clearCrudFieldError('attr_sunlight');
                          }}
                          options={[
                            { value: 'Full Sun (Matahari Langsung)', label: 'Full Sun (Matahari Penuh > 6 Jam)' },
                            { value: 'Partial Sun (Teduh Terang)', label: 'Partial Sun (Teduh Terang / Cahaya Tersaring)' },
                            { value: 'Low Light / Indoor (Cahaya Rendah)', label: 'Low Light / Indoor (Dalam Ruangan)' },
                            { value: 'Fleksibel (Indoor / Outdoor)', label: 'Fleksibel (Bisa Indoor / Outdoor)' }
                          ]}
                          style={{ height: '42px' }}
                          triggerStyle={catalogInvalidInputStyle(crudFieldErrors.attr_sunlight)}
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_sunlight} />
                      </div>
                      <div className="form-group" data-field-key="attr_watering" style={{ marginBottom: 0, minWidth: 0 }}>
                        <label className="form-label">Kebutuhan Penyiraman *</label>
                        <DesktopCustomSelect
                          value={crudForm.attributes?.watering || 'Sedang (2-3 Hari Sekali)'}
                          onChange={(val) => {
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, watering: val } });
                            clearCrudFieldError('attr_watering');
                          }}
                          options={[
                            { value: 'Banyak (Setiap Hari)', label: 'Banyak (Setiap Hari / 1-2x Sehari)' },
                            { value: 'Sedang (2-3 Hari Sekali)', label: 'Sedang (2-3 Hari Sekali / Saat Media Kering)' },
                            { value: 'Sedikit (1-2 Minggu Sekali / Sukulen & Kaktus)', label: 'Sedikit (1-2 Minggu Sekali - Sukulen/Kaktus)' },
                            { value: 'Khusus / Tanaman Air', label: 'Khusus / Hidroponik / Terendam Air' }
                          ]}
                          style={{ height: '42px' }}
                          triggerStyle={catalogInvalidInputStyle(crudFieldErrors.attr_watering)}
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_watering} />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem' }}>
                      <div className="form-group" data-field-key="attr_planting_medium" style={{ marginBottom: 0, minWidth: 0 }}>
                        <label className="form-label">Media Tanam *</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: Sekam Bakar, Pasir Malang, Humus"
                          value={crudForm.attributes?.planting_medium || ''}
                          onChange={(e) => {
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, planting_medium: e.target.value } });
                            if (e.target.value.trim()) clearCrudFieldError('attr_planting_medium');
                          }}
                          style={{ height: '42px', ...catalogInvalidInputStyle(crudFieldErrors.attr_planting_medium) }}
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_planting_medium} />
                      </div>
                      <div className="form-group" data-field-key="attr_delivery_condition" style={{ marginBottom: 0, minWidth: 0 }}>
                        <label className="form-label">Kondisi Pengiriman Tanaman *</label>
                        <DesktopCustomSelect
                          value={crudForm.attributes?.delivery_condition || 'Kirim Bersama Pot & Media Tanam'}
                          onChange={(val) => {
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, delivery_condition: val } });
                            clearCrudFieldError('attr_delivery_condition');
                          }}
                          options={[
                            { value: 'Kirim Bersama Pot & Media Tanam', label: 'Kirim Bersama Pot & Media Tanam' },
                            { value: 'Kirim Bare Root (Tanpa Pot/Media Dikurangi)', label: 'Kirim Bare Root (Kurangi Media - Hemat Ongkir)' },
                            { value: 'Kirim Polybag', label: 'Kirim Polybag (Bibit Tanaman)' },
                            { value: 'Khusus Kurir Instan / Sameday', label: 'Khusus Kurir Instan / Sameday (Siap Pajang)' }
                          ]}
                          style={{ height: '42px' }}
                          triggerStyle={catalogInvalidInputStyle(crudFieldErrors.attr_delivery_condition)}
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_delivery_condition} />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem' }}>
                      <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                        <label className="form-label">Tinggi Tanaman (Opsional)</label>
                        <MeasuredValueInput
                          value={crudForm.attributes?.plant_height || ''}
                          units={PLANT_HEIGHT_UNITS}
                          defaultUnit="cm"
                          allowRange={true}
                          placeholder="Contoh: 25-35 atau 1.2"
                          ariaLabel="Tinggi Tanaman"
                          onChange={(nextVal) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, plant_height: nextVal } })}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                        <label className="form-label">Ukuran Pot / Polybag (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: Pot D17 / Polybag 20 cm"
                          value={crudForm.attributes?.pot_size || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, pot_size: e.target.value } })}
                          style={{ height: '42px' }}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. JASA & LAYANAN */}
                {crudForm.product_type === 'service' && (
                  <div style={{ background: 'rgba(217, 119, 6, 0.05)', border: '1px solid rgba(217, 119, 6, 0.2)', padding: '1.25rem', borderRadius: '0.85rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--status-warning-text, #92400e)', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block', marginBottom: '0.45rem' }}>
                      Atribut Spesifik Jasa &amp; Layanan (Semua Opsional)
                    </span>
                    <p style={{ margin: '0 0 0.85rem 0', fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                      Field kosong otomatis disembunyikan dari pembeli. Rincian lengkap (rute, paket, syarat, biaya tambahan) tulis di <strong>Deskripsi Lengkap</strong>.
                    </p>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem', marginBottom: '0.85rem' }}>
                      <div className="form-group" data-field-key="attr_service_location" style={{ marginBottom: 0 }}>
                        <label className="form-label">Metode Layanan (Opsional)</label>
                        <DesktopCustomSelect
                          value={crudForm.attributes.service_location || ''}
                          onChange={(val) => {
                            const nextArea = isOnlineServiceLocation(val) && !(crudForm.attributes.service_area || '').trim()
                              ? 'Seluruh Indonesia (Online)'
                              : crudForm.attributes.service_area;
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, service_location: val, service_area: nextArea } });
                            clearCrudFieldError('attr_service_location');
                          }}
                          options={[
                            { value: '', label: 'Kosongkan / Tidak Ditampilkan' },
                            ...getServiceLocationOptions(crudForm.attributes.service_location).map((opt) => ({
                              value: opt.value,
                              label: opt.label,
                            }))
                          ]}
                          placeholder="Pilih metode (opsional)"
                          style={{ height: '42px' }}
                        />
                      </div>
                      <div className="form-group" data-field-key="attr_price_unit" style={{ marginBottom: 0 }}>
                        <label className="form-label">Satuan Tarif (Opsional)</label>
                        <DesktopCustomSelect
                          value={crudForm.attributes.price_unit || ''}
                          onChange={(val) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, price_unit: val } })}
                          options={[
                            { value: '', label: 'Kosongkan / Tarif Standar' },
                            ...SERVICE_PRICE_UNIT_OPTIONS.map((o) => ({ value: o, label: o }))
                          ]}
                          placeholder="Pilih satuan (opsional)"
                          style={{ height: '42px' }}
                        />
                      </div>
                    </div>
                    <div className="form-group" data-field-key="attr_service_area" style={{ marginBottom: '0.85rem' }}>
                      <label className="form-label">Area Jangkauan (Opsional)</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder={isOnlineServiceLocation(crudForm.attributes.service_location) ? 'Contoh: Seluruh Indonesia (Online)' : 'Contoh: Jabodetabek & Tol / Radius 50 km'}
                        value={crudForm.attributes.service_area || ''}
                        onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, service_area: e.target.value } })}
                        style={{ height: '42px' }}
                      />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem', marginBottom: '0.85rem' }}>
                      <div className="form-group" data-field-key="attr_duration" style={{ marginBottom: 0 }}>
                        <label className="form-label">Estimasi Durasi / Waktu Layanan (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: 1-2 Jam / Per Rute / 3 Hari Kerja"
                          value={crudForm.attributes.duration || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, duration: e.target.value } })}
                          style={{ height: '42px' }}
                        />
                      </div>
                      <div className="form-group" data-field-key="attr_response_time" style={{ marginBottom: 0 }}>
                        <label className="form-label">Estimasi Respon / Tiba (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: ±30-45 Menit / H-1 Booking"
                          value={crudForm.attributes.response_time || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, response_time: e.target.value } })}
                          style={{ height: '42px' }}
                        />
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem', marginBottom: '0.85rem' }}>
                      <div className="form-group" data-field-key="attr_service_hours" style={{ marginBottom: 0 }}>
                        <label className="form-label">Jam Layanan / Ketersediaan (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: Siaga 24 Jam / Senin-Sabtu 08:00-17:00"
                          value={crudForm.attributes.service_hours || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, service_hours: e.target.value } })}
                          style={{ height: '42px' }}
                        />
                      </div>
                      <div className="form-group" data-field-key="attr_service_notes" style={{ marginBottom: 0 }}>
                        <label className="form-label">Ketentuan Singkat / Termasuk (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: Termasuk supir & BBM / Survei gratis"
                          value={crudForm.attributes.service_notes || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, service_notes: e.target.value } })}
                          style={{ height: '42px' }}
                        />
                      </div>
                    </div>
                    <div className="form-group" data-field-key="attr_warranty_info" style={{ marginBottom: 0 }}>
                      <label className="form-label">Garansi / Jaminan Layanan (Opsional)</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: Garansi hasil 7 hari / Asuransi unit saat angkut"
                        value={crudForm.attributes.warranty_info || ''}
                        onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, warranty_info: e.target.value } })}
                        style={{ height: '42px' }}
                      />
                    </div>
                  </div>
                )}

                {/* 5. PROPERTI & REAL ESTATE */}
                {crudForm.product_type === 'property' && (
                  <div style={{ background: 'rgba(2, 132, 199, 0.05)', border: '1px solid rgba(2, 132, 199, 0.2)', padding: '1.25rem', borderRadius: '0.85rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#38bdf8', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block', marginBottom: '0.85rem' }}>
                      Spesifikasi Properti &amp; Real Estate
                    </span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem', marginBottom: '0.85rem' }}>
                      <div className="form-group" data-field-key="attr_transaction_type" style={{ marginBottom: 0 }}>
                        <label className="form-label">Tipe Transaksi *</label>
                        <DesktopCustomSelect
                          value={crudForm.attributes.transaction_type || 'Dijual'}
                          onChange={(val) => {
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, transaction_type: val as any } });
                            clearCrudFieldError('attr_transaction_type');
                          }}
                          options={[
                            { value: 'Dijual', label: 'Dijual (Jual Beli)' },
                            { value: 'Disewakan (Tahunan)', label: 'Disewakan (Sewa per Tahun)' },
                            { value: 'Disewakan (Bulanan)', label: 'Disewakan (Sewa per Bulan)' }
                          ]}
                          style={{ height: '42px' }}
                          triggerStyle={catalogInvalidInputStyle(crudFieldErrors.attr_transaction_type)}
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_transaction_type} />
                      </div>
                      <div className="form-group" data-field-key="attr_certificate" style={{ marginBottom: 0 }}>
                        <label className="form-label">Legalitas / Sertifikat *</label>
                        <DesktopCustomSelect
                          value={crudForm.attributes.certificate || 'SHM (Sertifikat Hak Milik)'}
                          onChange={(val) => {
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, certificate: val } });
                            clearCrudFieldError('attr_certificate');
                          }}
                          options={[
                            { value: 'SHM (Sertifikat Hak Milik)', label: 'SHM (Sertifikat Hak Milik)' },
                            { value: 'HGB (Hak Guna Bangunan)', label: 'HGB (Hak Guna Bangunan)' },
                            { value: 'Strata Title / SHMRS', label: 'Strata Title / SHMRS (Apartemen)' },
                            { value: 'AJB (Akta Jual Beli)', label: 'AJB (Akta Jual Beli)' },
                            { value: 'Girik / Letter C', label: 'Girik / Letter C' },
                            { value: 'Lainnya', label: 'Lainnya / PPJB' }
                          ]}
                          style={{ height: '42px' }}
                          triggerStyle={catalogInvalidInputStyle(crudFieldErrors.attr_certificate)}
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_certificate} />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '1rem', marginBottom: '0.85rem' }}>
                      <div className="form-group" data-field-key="attr_land_area" style={{ marginBottom: 0 }}>
                        <label className="form-label">Luas Tanah *</label>
                        <SuffixNumberInput
                          value={crudForm.attributes.land_area || ''}
                          onChange={(val) => {
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, land_area: val } });
                            if (val.trim()) clearCrudFieldError('attr_land_area');
                          }}
                          suffix="m²"
                          allowDecimal={true}
                          placeholder="Contoh: 120"
                          ariaLabel="Luas Tanah"
                          invalidStyle={catalogInvalidInputStyle(crudFieldErrors.attr_land_area)}
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_land_area} />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Luas Bangunan</label>
                        <SuffixNumberInput
                          value={crudForm.attributes.building_area || ''}
                          onChange={(val) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, building_area: val } })}
                          suffix="m²"
                          allowDecimal={true}
                          placeholder="Kosong jika tanah"
                          ariaLabel="Luas Bangunan"
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Kamar Tidur (KT)</label>
                        <SuffixNumberInput
                          value={crudForm.attributes.bedrooms === '' || crudForm.attributes.bedrooms === 0 ? '' : String(crudForm.attributes.bedrooms ?? '')}
                          onChange={(val) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, bedrooms: val } })}
                          suffix="Kamar"
                          placeholder="Contoh: 3"
                          ariaLabel="Jumlah Kamar Tidur"
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Kamar Mandi (KM)</label>
                        <SuffixNumberInput
                          value={crudForm.attributes.bathrooms === '' || crudForm.attributes.bathrooms === 0 ? '' : String(crudForm.attributes.bathrooms ?? '')}
                          onChange={(val) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, bathrooms: val } })}
                          suffix="Kamar"
                          placeholder="Contoh: 2"
                          ariaLabel="Jumlah Kamar Mandi"
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '1rem', marginBottom: '0.85rem' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Jumlah Lantai</label>
                        <SuffixNumberInput
                          value={crudForm.attributes.floors || ''}
                          onChange={(val) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, floors: val } })}
                          suffix="Lantai"
                          placeholder="Contoh: 2"
                          ariaLabel="Jumlah Lantai"
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Kapasitas Carport</label>
                        <SuffixNumberInput
                          value={crudForm.attributes.carport || ''}
                          onChange={(val) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, carport: val } })}
                          suffix="Mobil"
                          placeholder="Contoh: 2"
                          ariaLabel="Kapasitas Carport"
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Daya Listrik</label>
                        <SuffixNumberInput
                          value={crudForm.attributes.electricity || ''}
                          onChange={(val) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, electricity: val } })}
                          suffix="VA"
                          placeholder="Contoh: 2200"
                          ariaLabel="Daya Listrik"
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Sumber Air</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: PDAM / Sumur Bor"
                          value={crudForm.attributes.water_source || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, water_source: e.target.value } })}
                          style={{ height: '42px' }}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '1rem' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Kondisi Perabotan</label>
                        <DesktopCustomSelect
                          value={crudForm.attributes.furnishing || 'Tidak Disebutkan'}
                          onChange={(val) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, furnishing: val } })}
                          options={[
                            { value: 'Tidak Disebutkan', label: 'Tidak Disebutkan / Tidak Berlaku' },
                            { value: 'Unfurnished (Kosong)', label: 'Unfurnished (Kosong)' },
                            { value: 'Semi-Furnished', label: 'Semi-Furnished' },
                            { value: 'Fully Furnished (Lengkap)', label: 'Fully Furnished (Lengkap)' }
                          ]}
                          style={{ height: '42px' }}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Arah Hadap</label>
                        <DesktopCustomSelect
                          value={crudForm.attributes.facing || 'Tidak Disebutkan'}
                          onChange={(val) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, facing: val } })}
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
                          style={{ height: '42px' }}
                        />
                      </div>
                      <div className="form-group" data-field-key="attr_property_location" style={{ marginBottom: 0 }}>
                        <label className="form-label">Lokasi / Wilayah Properti *</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: BSD City, Serpong, Tangerang Selatan"
                          value={crudForm.attributes.property_location || ''}
                          onChange={(e) => {
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, property_location: e.target.value } });
                            if (e.target.value.trim()) clearCrudFieldError('attr_property_location');
                          }}
                          style={{ height: '42px', ...catalogInvalidInputStyle(crudFieldErrors.attr_property_location) }}
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_property_location} />
                      </div>
                    </div>
                  </div>
                )}

                {/* 5b. OTOMOTIF (Global, semua spesifikasi opsional) */}
                {crudForm.product_type === 'automotive' && (
                  <div style={{ background: 'rgba(37, 99, 235, 0.05)', border: '1px solid rgba(37, 99, 235, 0.2)', padding: '1.25rem', borderRadius: '0.85rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#1d4ed8', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block', marginBottom: '0.5rem' }}>
                      Spesifikasi Otomotif (Semua Opsional)
                    </span>
                    <p style={{ margin: '0 0 0.85rem 0', fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                      Field yang dikosongkan tidak ditampilkan ke pembeli. Detail tambahan dapat dilengkapi di kolom Deskripsi.
                    </p>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.85rem' }}>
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
                        <div key={sel.key} className="form-group" data-field-key={`attr_${sel.key}`} style={{ marginBottom: 0 }}>
                          <label className="form-label">{sel.label} (Opsional)</label>
                          <DesktopCustomSelect
                            value={crudForm.attributes[sel.key] || ''}
                            onChange={(val) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, [sel.key]: val } })}
                            options={[{ value: '', label: 'Kosongkan / Tidak Ditampilkan' }, ...sel.options.map((o) => ({ value: o, label: o }))]}
                            placeholder="Pilih (opsional)"
                          />
                        </div>
                      ))}
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Merek (Opsional)</label>
                        <input type="text" className="form-input" placeholder="Toyota, Honda, BYD..." value={crudForm.attributes.brand || ''} onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, brand: e.target.value } })} style={{ height: '42px' }} />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Model / Seri (Opsional)</label>
                        <input type="text" className="form-input" placeholder="Avanza, NMAX..." value={crudForm.attributes.model_name || ''} onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, model_name: e.target.value } })} style={{ height: '42px' }} />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Varian / Trim (Opsional)</label>
                        <input type="text" className="form-input" placeholder="1.5 G CVT, ABS..." value={crudForm.attributes.variant_trim || ''} onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, variant_trim: e.target.value } })} style={{ height: '42px' }} />
                      </div>
                      <div className="form-group" data-field-key="attr_year" style={{ marginBottom: 0 }}>
                        <label className="form-label">Tahun Produksi (Opsional)</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          className="form-input"
                          placeholder="2022"
                          value={crudForm.attributes.year || ''}
                          onChange={(e) => { setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, year: e.target.value.replace(/\D/g, '').slice(0, 4) } }); clearCrudFieldError('attr_year'); }}
                          style={{ height: '42px', ...catalogInvalidInputStyle(crudFieldErrors.attr_year) }}
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_year} />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Warna (Opsional)</label>
                        <input type="text" className="form-input" placeholder="Putih Mutiara, Hitam..." value={crudForm.attributes.color || ''} onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, color: e.target.value } })} style={{ height: '42px' }} />
                      </div>
                      <div className="form-group" data-field-key="attr_mileage_km" style={{ marginBottom: 0 }}>
                        <label className="form-label">Kilometer (Opsional)</label>
                        <SuffixNumberInput value={crudForm.attributes.mileage_km || ''} onChange={(val) => { setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, mileage_km: val } }); clearCrudFieldError('attr_mileage_km'); }} placeholder="28500" suffix="km" />
                        <CatalogFieldError message={crudFieldErrors.attr_mileage_km} />
                      </div>
                      <div className="form-group" data-field-key="attr_engine_cc" style={{ marginBottom: 0 }}>
                        <label className="form-label">Kapasitas Mesin (Opsional)</label>
                        <SuffixNumberInput value={crudForm.attributes.engine_cc || ''} onChange={(val) => { setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, engine_cc: val } }); clearCrudFieldError('attr_engine_cc'); }} placeholder="1496" suffix="cc" />
                        <CatalogFieldError message={crudFieldErrors.attr_engine_cc} />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Baterai EV (Opsional)</label>
                        <input type="text" className="form-input" placeholder="60,48 kWh" value={crudForm.attributes.battery_kwh || ''} onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, battery_kwh: e.target.value } })} style={{ height: '42px' }} />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Masa Pajak (Opsional)</label>
                        <input type="text" className="form-input" placeholder="08/2027" value={crudForm.attributes.tax_expiry || ''} onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, tax_expiry: e.target.value } })} style={{ height: '42px' }} />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Wilayah Plat (Opsional)</label>
                        <input type="text" className="form-input" placeholder="B (Jakarta)" value={crudForm.attributes.plate_code || ''} onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, plate_code: e.target.value } })} style={{ height: '42px' }} />
                      </div>
                      <div className="form-group" style={{ gridColumn: 'span 2', marginBottom: 0 }}>
                        <label className="form-label">Lokasi Unit / Showroom (Opsional)</label>
                        <input type="text" className="form-input" placeholder="Bekasi Barat, Jawa Barat" value={crudForm.attributes.vehicle_location || ''} onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, vehicle_location: e.target.value } })} style={{ height: '42px' }} />
                      </div>
                      <div className="form-group" style={{ gridColumn: '1 / -1', marginBottom: 0 }}>
                        <label className="form-label">Riwayat Pemakaian (Opsional)</label>
                        <input type="text" className="form-input" placeholder="Servis record resmi, bebas tabrak & banjir" value={crudForm.attributes.ownership_history || ''} onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, ownership_history: e.target.value } })} style={{ height: '42px' }} />
                      </div>
                      <div className="form-group" style={{ gridColumn: 'span 2', marginBottom: 0 }}>
                        <label className="form-label">Info Kredit / DP (Opsional)</label>
                        <input type="text" className="form-input" placeholder="Bisa DP mulai 20%, tenor 1-5 tahun" value={crudForm.attributes.credit_info || ''} onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, credit_info: e.target.value } })} style={{ height: '42px' }} />
                      </div>
                      <div className="form-group" style={{ gridColumn: '1 / -1', marginBottom: 0 }}>
                        <label className="form-label">Kelengkapan / Fitur Utama (Opsional)</label>
                        <input type="text" className="form-input" placeholder="Kunci serep, buku servis, kamera 360" value={crudForm.attributes.facilities || ''} onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, facilities: e.target.value } })} style={{ height: '42px' }} />
                      </div>
                    </div>
                  </div>
                )}

                {/* 6. KULINER & MAKANAN */}
                {crudForm.product_type === 'food' && (
                  <div style={{ background: 'rgba(220, 38, 38, 0.05)', border: '1px solid rgba(220, 38, 38, 0.2)', padding: '1.25rem', borderRadius: '0.85rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--status-orange-text, #9a3412)', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block', marginBottom: '0.85rem' }}>
                      Atribut Spesifik Kuliner &amp; Makanan
                    </span>
                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                      <div className="form-group" data-field-key="attr_halal_status" style={{ marginBottom: 0 }}>
                        <label className="form-label">Sertifikasi / Status Halal *</label>
                        <DesktopCustomSelect
                          value={crudForm.attributes.halal_status || 'Bersertifikat Halal Resmi (BPJPH / MUI)'}
                          onChange={(val) => {
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, halal_status: val } });
                            clearCrudFieldError('attr_halal_status');
                          }}
                          options={[
                            { value: 'Bersertifikat Halal Resmi (BPJPH / MUI)', label: 'Bersertifikat Halal Resmi (BPJPH / MUI)' },
                            { value: 'Halal (Bahan Baku Halal & Thayyib)', label: 'Halal (Bahan Baku Halal & Thayyib)' },
                            { value: 'Dalam Proses Sertifikasi Halal', label: 'Dalam Proses Sertifikasi Halal' },
                            { value: 'Non-Halal', label: 'Non-Halal' }
                          ]}
                          style={{ height: '42px' }}
                          triggerStyle={catalogInvalidInputStyle(crudFieldErrors.attr_halal_status)}
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_halal_status} />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Pilihan Varian / Level Rasa (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: Original, Pedas Sedang, Ekstra Pedas"
                          value={crudForm.attributes.variant || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, variant: e.target.value } })}
                          style={{ height: '42px' }}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Porsi / Isi Kemasan (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: 1 Porsi / 500 gram / Box isi 10 pcs"
                          value={crudForm.attributes.portion_size || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, portion_size: e.target.value } })}
                          style={{ height: '42px' }}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Estimasi Penyajian / Pre-Order (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: 15 Menit (Siap Saji) / PO 1 Hari"
                          value={crudForm.attributes.prep_time || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, prep_time: e.target.value } })}
                          style={{ height: '42px' }}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Suhu Penyimpanan</label>
                        <DesktopCustomSelect
                          value={normalizeStorageTempValue(crudForm.attributes.storage_temp) || 'Suhu Ruang'}
                          onChange={(val) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, storage_temp: val } })}
                          options={[
                            { value: 'Suhu Ruang', label: 'Suhu Ruang (Kering & Sejuk)' },
                            { value: 'Chiller (2°C - 8°C)', label: 'Dingin (Kulkas / Chiller 2-8°C)' },
                            { value: 'Freezer (-18°C)', label: 'Beku (Freezer -18°C)' },
                            { value: 'Hangat', label: 'Hangat (Warmer / Siap Santap)' }
                          ]}
                          style={{ height: '42px' }}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Masa Simpan / Kadaluwarsa (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: 24 Jam Suhu Ruang / 1 Bulan Freezer"
                          value={crudForm.attributes.expired_info || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, expired_info: e.target.value } })}
                          style={{ height: '42px' }}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Multi-image Section (Standard 10 Photos) */}
                {(() => {
                  const MAX_PRODUCT_PHOTOS = 10;
                  const validCount = crudImages.filter(Boolean).length;
                  return (
                    <div data-field-key="photos" style={{ marginTop: '0.5rem', borderTop: '1px solid var(--border-light)', paddingTop: '1.25rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                            <h3 style={{ fontSize: '0.98rem', fontWeight: 800, margin: 0, color: crudFieldErrors.photos ? '#ef4444' : 'var(--text-primary)' }}>
                              {typeConfig.photoLabel}
                            </h3>
                            <span style={{
                              flexShrink: 0,
                              whiteSpace: 'nowrap',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              padding: '0.12rem 0.55rem',
                              borderRadius: '1rem',
                              backgroundColor: validCount > 0 ? 'var(--primary-glow)' : 'var(--bg-card)',
                              color: validCount > 0 ? 'var(--primary)' : 'var(--text-secondary)',
                              border: '1px solid var(--border-light)'
                            }}>
                              {validCount} / {MAX_PRODUCT_PHOTOS} Foto
                            </span>
                          </div>
                          <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', margin: '0.2rem 0 0 0' }}>
                            {typeConfig.photoHelper}
                          </p>
                        </div>
                        {crudImages.length < MAX_PRODUCT_PHOTOS && (
                          <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                            <label
                              className="btn-secondary"
                              style={{
                                padding: '0.4rem 0.85rem',
                                fontSize: '0.8rem',
                                borderRadius: '0.45rem',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                cursor: isBatchUploading ? 'not-allowed' : 'pointer',
                                opacity: isBatchUploading ? 0.7 : 1
                              }}
                              title="Pilih dan unggah banyak foto sekaligus langsung dari perangkat Anda"
                            >
                              {isBatchUploading ? (
                                <Loader size={14} className="animate-spin" />
                              ) : (
                                <Upload size={14} />
                              )}
                              <span>{isBatchUploading ? 'Mengunggah...' : 'Upload Sekaligus'}</span>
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
                                    void handleBatchImageUpload(selectedFiles);
                                    clearCrudFieldError('photos');
                                  }
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              className="btn-primary"
                              style={{ padding: '0.4rem 0.9rem', fontSize: '0.8rem', borderRadius: '0.45rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                              onClick={() => {
                                setCrudImages([...crudImages, ''])
                                setCrudImageFiles(prev => [...prev, null])
                                setCrudImageFocus?.((prev: string[]) => [...(Array.isArray(prev) ? prev : []), DEFAULT_IMAGE_FOCUS])
                              }}
                            >
                              <span>+ Tambah Baris</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        {crudImages.map((imgUrl, index) => {
                          const normalizedFocus = normalizeImageFocus(crudImageFocus?.[index]);
                          const hasPreviewUrl = Boolean(String(imgUrl || '').trim());
                          const isFocusExpanded = expandedFocusIndex === index && hasPreviewUrl;
                          return (
                          <div key={index} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', background: 'var(--bg-deep)', padding: '0.7rem 0.85rem', borderRadius: '0.65rem', border: '1px solid var(--border-light)' }}>
                          <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'center' }}>
                            {/* Role Badge: Sampul Utama vs Foto Tambahan */}
                            <div style={{ minWidth: '78px', textAlign: 'center', flexShrink: 0 }}>
                              {index === 0 ? (
                                <span style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  fontSize: '0.65rem',
                                  fontWeight: 800,
                                  color: 'var(--primary)',
                                  backgroundColor: 'var(--primary-glow)',
                                  border: '1px solid rgba(16, 185, 129, 0.3)',
                                  padding: '0.18rem 0.5rem',
                                  borderRadius: '0.35rem',
                                  whiteSpace: 'nowrap'
                                }}>
                                  <Star size={10} fill="currentColor" />
                                  <span>Sampul</span>
                                </span>
                              ) : (
                                <span style={{
                                  display: 'inline-block',
                                  fontSize: '0.65rem',
                                  fontWeight: 700,
                                  color: 'var(--text-secondary)',
                                  backgroundColor: 'var(--bg-card)',
                                  border: '1px solid var(--border-light)',
                                  padding: '0.18rem 0.5rem',
                                  borderRadius: '0.35rem',
                                  whiteSpace: 'nowrap'
                                }}>
                                  Foto #{index + 1}
                                </span>
                              )}
                            </div>

                            {/* Preview Thumbnail */}
                            <div style={{ width: '46px', height: '46px', borderRadius: '0.45rem', overflow: 'hidden', border: '1px solid var(--border-light)', background: 'var(--bg-card)', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                              {imgUrl ? (
                                <img 
                                  src={normalizeUploadedUrl(imgUrl)} 
                                  alt={`Preview ${index + 1}`} 
                                  style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: normalizedFocus }} 
                                  onError={(e) => { 
                                    e.currentTarget.onerror = null; 
                                    e.currentTarget.src = BROKEN_IMG_FALLBACK; 
                                  }} 
                                />
                              ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                                  <Image size={15} style={{ color: 'var(--primary)' }} />
                                  <span style={{ fontSize: '0.55rem', color: 'var(--text-secondary)', fontWeight: 700 }}>Foto</span>
                                </div>
                              )}
                              {uploadingIndex === index && (
                                <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                  <Loader className="animate-spin" size={14} style={{ color: 'var(--primary)' }} />
                                </div>
                              )}
                            </div>

                            {/* Input & Upload Controls */}
                            <div style={{ flexGrow: 1, display: 'flex', gap: '0.5rem' }}>
                              <input
                                type="text"
                                aria-label={`Tautan Foto ${index === 0 ? 'Sampul Utama' : index + 1}`}
                                className="form-input"
                                placeholder={`Tautan Foto ${index === 0 ? 'Sampul Utama (Wajib) *' : `${index + 1} (Opsional)`}`}
                                value={imgUrl}
                                onChange={(e) => {
                                  const newImages = [...crudImages]
                                  newImages[index] = e.target.value
                                  setCrudImages(newImages)
                                  if (newImages.some(img => img.trim() !== '')) {
                                    clearCrudFieldError('photos')
                                  }
                                  setCrudImageFiles(prev => {
                                    const next = [...prev]
                                    if (next[index] && crudImages[index]?.startsWith('blob:')) {
                                      try { URL.revokeObjectURL(crudImages[index]); } catch {}
                                    }
                                    next[index] = null
                                    return next
                                  })
                                  setCrudImageFocus?.((prev: string[]) => {
                                    const next = Array.isArray(prev) ? [...prev] : [];
                                    next[index] = DEFAULT_IMAGE_FOCUS;
                                    return next;
                                  });
                                }}
                                style={{ height: '38px', fontSize: '0.84rem', ...(index === 0 ? catalogInvalidInputStyle(crudFieldErrors.photos) : undefined) }}
                              />
                              
                              {/* Device File Upload Button */}
                              <label className="btn-secondary" style={{ padding: '0 0.85rem', height: '38px', borderRadius: '0.45rem', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                                <Upload size={14} />
                                <span>Upload</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  style={{ display: 'none' }}
                                  onChange={(e) => {
                                    if (e.target.files && e.target.files[0]) {
                                      handleImageUpload(index, e.target.files[0]);
                                      clearCrudFieldError('photos');
                                    }
                                  }}
                                />
                              </label>

                              {hasPreviewUrl && (
                                <button
                                  type="button"
                                  className="btn-secondary"
                                  aria-label={`Atur titik fokus foto ${index + 1}`}
                                  onClick={() => setExpandedFocusIndex(isFocusExpanded ? null : index)}
                                  style={{
                                    padding: '0 0.75rem',
                                    height: '38px',
                                    borderRadius: '0.45rem',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem',
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap',
                                    borderColor: isFocusExpanded ? 'var(--primary)' : undefined,
                                    color: isFocusExpanded ? 'var(--primary)' : undefined,
                                    backgroundColor: isFocusExpanded ? 'var(--primary-glow)' : undefined
                                  }}
                                  title="Atur titik fokus area terpenting foto"
                                >
                                  <Crosshair size={14} />
                                  <span>Fokus ({normalizedFocus})</span>
                                </button>
                              )}
                            </div>

                            {/* Delete Row Button */}
                            {crudImages.length > 1 && (
                              <button
                                type="button"
                                aria-label={`Hapus baris foto ${index + 1}`}
                                style={{ padding: '0.5rem', color: 'var(--status-danger-text, #b91c1c)', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.25)', height: '38px', width: '38px', borderRadius: '0.45rem', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                                onClick={() => {
                                  if (crudImages[index]?.startsWith('blob:')) {
                                    try { URL.revokeObjectURL(crudImages[index]); } catch {}
                                  }
                                  const newImages = crudImages.filter((_, i) => i !== index)
                                  setCrudImages(newImages)
                                  setCrudImageFiles(prev => prev.filter((_: any, i: number) => i !== index))
                                  setCrudImageFocus?.((prev: string[]) => Array.isArray(prev) ? prev.filter((_, i) => i !== index) : [DEFAULT_IMAGE_FOCUS])
                                  setExpandedFocusIndex(prev => prev === index ? null : (prev !== null && prev > index ? prev - 1 : prev))
                                }}
                                title="Hapus baris foto ini"
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                          {isFocusExpanded && (
                            <ImageFocalPointEditor
                              imageUrl={normalizeUploadedUrl(imgUrl)}
                              focus={normalizedFocus}
                              onChange={(nextFocus) => {
                                setCrudImageFocus?.((prev: string[]) => {
                                  const base = Array.isArray(prev) ? [...prev] : crudImages.map(() => DEFAULT_IMAGE_FOCUS);
                                  while (base.length < crudImages.length) base.push(DEFAULT_IMAGE_FOCUS);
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
                      <CatalogFieldError message={crudFieldErrors.photos} />
                    </div>
                  );
                })()}

                {/* Video Showcase Input */}
                <div className="form-group" style={{ marginBottom: 0, marginTop: '0.5rem' }}>
                  <VideoPreviewInput
                    value={crudForm.video_url || ''}
                    onChange={(val) => setCrudForm(prev => ({ ...prev, video_url: val }))}
                    label={typeConfig.videoLabel || "Video Showcase / Review (Opsional)"}
                    placeholder={typeConfig.videoPlaceholder || "Tempel link video YouTube, Shorts, TikTok, atau Instagram Reels..."}
                  />
                </div>

                {/* Marketplace Links (Non-property, non-automotive) */}
                {crudForm.product_type !== 'property' && crudForm.product_type !== 'automotive' && (
                  <div style={{ marginTop: '0.5rem', borderTop: '1px dashed var(--border-light)', paddingTop: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
                      <div>
                        <h4 style={{ fontSize: '0.86rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                          {crudForm.product_type === 'service' ? 'Link Platform Freelance / Pihak Ketiga (Opsional)' : 'Link Marketplace / Toko Online (Opsional)'}
                        </h4>
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.15rem' }}>
                          {crudForm.product_type === 'service'
                            ? 'Tautkan lapak jasa di Fastwork, Projects.co.id, Fiverr, dll.'
                            : 'Tautkan link produk spesifik dari Shopee, Tokopedia, TikTok Shop, GoFood, dll.'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const newLinks = [...crudForm.purchase_links, { platform: '', url: '' }]
                          setCrudForm({ ...crudForm, purchase_links: newLinks })
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.4rem 0.85rem',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          backgroundColor: 'var(--primary-glow)',
                          color: 'var(--primary)',
                          border: '1px solid var(--primary)',
                          borderRadius: '0.45rem',
                          cursor: 'pointer'
                        }}
                      >
                        <Plus size={13} /> Tambah Link
                      </button>
                    </div>

                    {crudForm.purchase_links.length > 0 && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                        {crudForm.purchase_links.map((link, index) => (
                          <div 
                            key={index} 
                            style={{ 
                              padding: '0.85rem', 
                              border: '1px solid var(--border-light)', 
                              borderRadius: '0.65rem', 
                              backgroundColor: 'var(--bg-deep)',
                              position: 'relative'
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                const newLinks = crudForm.purchase_links.filter((_, idx) => idx !== index)
                                setCrudForm({ ...crudForm, purchase_links: newLinks })
                                setCrudFieldErrors(prev => {
                                  const next = { ...prev };
                                  Object.keys(next).forEach(k => {
                                    if (k.startsWith('purchase_link_')) delete next[k];
                                  });
                                  return next;
                                });
                              }}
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
                            
                            <div className="form-group" data-field-key={`purchase_link_platform_${index}`} style={{ marginBottom: '0.5rem', width: '85%' }}>
                              <label className="form-label" style={{ fontSize: '0.72rem', marginBottom: '0.2rem' }}>Platform / Toko *</label>
                              <input
                                type="text"
                                className="form-input"
                                placeholder={
                                  crudForm.product_type === 'service' 
                                    ? "Fastwork / Projects.co.id / Fiverr" 
                                    : (crudForm.product_type === 'food' 
                                        ? "GoFood / GrabFood / ShopeeFood / Tokopedia" 
                                        : "Shopee / Tokopedia / TikTok Shop")
                                }
                                value={link.platform}
                                onChange={(e) => {
                                  const newLinks = [...crudForm.purchase_links]
                                  newLinks[index].platform = e.target.value
                                  setCrudForm({ ...crudForm, purchase_links: newLinks })
                                  if (e.target.value.trim()) clearCrudFieldError(`purchase_link_platform_${index}`)
                                }}
                                style={{ fontSize: '0.82rem', height: '36px', ...catalogInvalidInputStyle(crudFieldErrors[`purchase_link_platform_${index}`]) }}
                              />
                              <CatalogFieldError message={crudFieldErrors[`purchase_link_platform_${index}`]} />
                            </div>

                            <div className="form-group" data-field-key={`purchase_link_url_${index}`} style={{ marginBottom: 0 }}>
                              <label className="form-label" style={{ fontSize: '0.72rem', marginBottom: '0.2rem' }}>URL Link Pembelian *</label>
                              <input
                                type="url"
                                className="form-input"
                                placeholder="https://..."
                                value={link.url}
                                onChange={(e) => {
                                  const newLinks = [...crudForm.purchase_links]
                                  newLinks[index].url = e.target.value
                                  setCrudForm({ ...crudForm, purchase_links: newLinks })
                                  if (e.target.value.trim()) clearCrudFieldError(`purchase_link_url_${index}`)
                                }}
                                style={{ fontSize: '0.82rem', height: '36px', ...catalogInvalidInputStyle(crudFieldErrors[`purchase_link_url_${index}`]) }}
                              />
                              <CatalogFieldError message={crudFieldErrors[`purchase_link_url_${index}`]} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* WhatsApp & Rekber Syariah Section */}
                <div style={{ marginTop: '0.5rem', borderTop: '1px dashed var(--border-light)', paddingTop: '1.25rem' }}>
                  <div style={{ marginBottom: '0.85rem' }}>
                    <h4 style={{ fontSize: '0.86rem', fontWeight: 800, margin: '0 0 0.2rem 0', color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                      {crudForm.product_type === 'property' 
                        ? 'Kontak & Janji Survey Properti' 
                        : (crudForm.product_type === 'automotive'
                            ? 'Opsi Kontak & Transaksi Otomotif'
                            : (crudForm.product_type === 'service'
                                ? 'Opsi Transaksi & Escrow Layanan'
                                : (crudForm.product_type === 'food'
                                    ? 'Opsi Transaksi Pesanan Kuliner'
                                    : 'Opsi Transaksi WhatsApp (Per Produk)')))}
                    </h4>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                      Atur jalur komunikasi langsung pelanggan dan sistem rekening bersama syariah:
                    </span>
                  </div>

                  {/* Grid 2 Kolom Seimbang untuk Opsi Transaksi */}
                  <div style={{ display: 'grid', gridTemplateColumns: crudForm.product_type === 'property' ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                    {crudForm.product_type !== 'property' && (
                      <label 
                        style={{ 
                          display: 'flex', 
                          alignItems: 'flex-start', 
                          gap: '0.75rem', 
                          padding: '0.85rem 1rem', 
                          borderRadius: '0.65rem', 
                          border: `1px solid ${(crudForm.product_type === 'automotive' ? crudForm.enable_wa_rekber === true : crudForm.enable_wa_rekber !== false) ? 'var(--primary)' : 'var(--border-light)'}`,
                          backgroundColor: (crudForm.product_type === 'automotive' ? crudForm.enable_wa_rekber === true : crudForm.enable_wa_rekber !== false) ? 'var(--primary-glow)' : 'var(--bg-deep)',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={crudForm.product_type === 'automotive' ? crudForm.enable_wa_rekber === true : crudForm.enable_wa_rekber !== false}
                          onChange={(e) => {
                            setCrudForm({ ...crudForm, enable_wa_rekber: e.target.checked });
                            if (inlineStoreWaError) setInlineStoreWaError(null);
                          }} 
                          style={{ marginTop: '0.2rem', width: '16px', height: '16px', accentColor: 'var(--primary)', cursor: 'pointer', flexShrink: 0 }} 
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
                            <span style={{ fontSize: '0.84rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                              {crudForm.product_type === 'service' 
                                ? 'Rekber Syariah (Escrow Jasa)' 
                                : (crudForm.product_type === 'food'
                                    ? 'Rekber Syariah (Kuliner & Katering)'
                                    : (crudForm.product_type === 'digital'
                                        ? 'Rekber Syariah (Item Digital & Lisensi)'
                                        : (crudForm.product_type === 'plant'
                                            ? 'Rekber Syariah (Tanaman & Bibit)'
                                            : (crudForm.product_type === 'fauna'
                                                ? 'Rekber Syariah (Hewan & Garansi Hidup)'
                                                : (crudForm.product_type === 'automotive'
                                                    ? 'Rekber Syariah (Opsional)'
                                                    : 'Chat WA & Rekber Syariah (Barang Fisik)')))))}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setShowRekberExplainerModal(true);
                              }}
                              style={{
                                background: 'var(--bg-card)',
                                border: '1px solid var(--border-light)',
                                color: 'var(--primary)',
                                cursor: 'pointer',
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem',
                                padding: '0.16rem 0.5rem',
                                borderRadius: '0.35rem',
                                whiteSpace: 'nowrap',
                                transition: 'all 0.15s ease'
                              }}
                              title="Pelajari apa itu Rekber Syariah"
                            >
                              <HelpCircle size={11} />
                              <span>Apa ini?</span>
                            </button>
                          </div>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.15rem', lineHeight: 1.35 }}>
                            {platformSettings.rekber_enabled === '0' ? (
                              <span style={{ color: '#eab308', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                                <AlertTriangle size={13} style={{ flexShrink: 0 }} />
                                <span>Fitur Rekber Syariah sedang dinonaktifkan secara global oleh Pengelola Platform.</span>
                              </span>
                            ) : crudForm.product_type === 'service'
                              ? `Dana ditahan aman di escrow ${platformSettings.rekber_partner_name || 'Rekber Syariah'} hingga pengerjaan tuntas & diverifikasi klien.`
                              : crudForm.product_type === 'food'
                                ? `Cocok untuk makanan beku, hampers, atau katering partai besar via ${platformSettings.rekber_partner_name || 'Rekber Syariah'}.`
                                : crudForm.product_type === 'digital'
                                  ? `Proteksi pembayaran aman hingga link unduh file atau lisensi resmi diterima pembeli.`
                                  : crudForm.product_type === 'plant'
                                    ? `Proteksi dana pembeli hingga tanaman hias / bibit tiba dalam kondisi segar & sehat.`
                                    : crudForm.product_type === 'fauna'
                                      ? `Proteksi dana pembeli dengan jaminan garansi hidup & kesehatan saat hewan tiba.`
                                      : `Dana ditahan aman di escrow ${platformSettings.rekber_partner_name || 'Rekber Syariah'} (${getCleanDomain(platformSettings.rekber_website_url)}) hingga barang diterima & dicek pembeli.`}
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
                        border: `1px solid ${crudForm.enable_wa_direct !== false ? 'var(--primary)' : 'var(--border-light)'}`, 
                        backgroundColor: crudForm.enable_wa_direct !== false ? 'var(--primary-glow)' : 'var(--bg-deep)', 
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <input 
                        type="checkbox" 
                        checked={crudForm.enable_wa_direct !== false} 
                        onChange={(e) => {
                          setCrudForm({ ...crudForm, enable_wa_direct: e.target.checked });
                          if (inlineStoreWaError) setInlineStoreWaError(null);
                        }} 
                        style={{ marginTop: '0.2rem', width: '16px', height: '16px', accentColor: 'var(--primary)', cursor: 'pointer', flexShrink: 0 }} 
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ fontSize: '0.84rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                          {crudForm.product_type === 'property' 
                            ? 'Chat WA (Janji Survey & Konsultasi)' 
                            : (crudForm.product_type === 'automotive'
                                ? 'WA Langsung Penjual / Dealer'
                                : (crudForm.product_type === 'service'
                                    ? 'Chat WA (Konsultasi Langsung)'
                                    : (crudForm.product_type === 'food'
                                        ? 'Chat WA (Pesan Antar / Sameday)'
                                        : 'Chat WA (Transaksi Langsung)')))}
                        </span>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.15rem', lineHeight: 1.35 }}>
                          {crudForm.product_type === 'food'
                            ? 'Pembeli langsung memesan menu via chat WhatsApp untuk pengiriman instan/sameday.'
                            : 'Izinkan pembeli langsung berkonsultasi via WhatsApp.'}
                        </span>
                      </div>
                    </label>
                  </div>

                  {/* Pemilihan Saluran WhatsApp Khusus Item / Inline Quick Setup */}
                  {(() => {
                    const hasConfiguredStoreWA = Boolean(storefrontWA?.cleanNumber);
                    const activeWALabels = getActiveWAChannelLabels({
                      productType: crudForm.product_type,
                      enableWaDirect: crudForm.enable_wa_direct,
                      enableWaRekber: crudForm.enable_wa_rekber,
                      storeEnableWaDirect: settings.enable_wa_direct !== false,
                      storeEnableWaRekber: settings.enable_wa_rekber !== false,
                      platformRekberEnabled: platformSettings.rekber_enabled !== '0'
                    });
                    const waActive = activeWALabels.length > 0;

                    if (!hasConfiguredStoreWA && waActive) {
                      const previewNormalized = normalizeQuickWANumber(inlineStoreWaNumber);
                      return (
                        <div style={{
                          marginTop: '0.85rem',
                          padding: '0.95rem 1.1rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'rgba(245, 158, 11, 0.09)',
                          border: inlineStoreWaError ? '1.5px solid #ef4444' : '1px solid rgba(245, 158, 11, 0.35)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.6rem'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem' }}>
                            <AlertTriangle size={17} style={{ color: inlineStoreWaError ? '#ef4444' : '#f59e0b', flexShrink: 0, marginTop: '0.1rem' }} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                Nomor WhatsApp Toko Belum Diatur
                              </div>
                              <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0 0', lineHeight: 1.45 }}>
                                Opsi berikut mengarahkan pembeli ke WhatsApp toko: <strong>{activeWALabels.join(' & ')}</strong>. Isi nomor WhatsApp toko di bawah (otomatis tersimpan ke Profil Toko), atau nonaktifkan seluruh opsi WA jika item hanya memakai tautan marketplace.
                              </p>
                            </div>
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.3fr) auto', gap: '0.75rem', alignItems: 'center' }}>
                            <div>
                              <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.3rem' }}>
                                Nomor WhatsApp Utama Toko *
                              </label>
                              <input
                                ref={inlineStoreWaInputRef}
                                type="tel"
                                inputMode="tel"
                                className="form-input"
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
                                  padding: '0.55rem 0.85rem',
                                  borderRadius: '0.55rem',
                                  border: inlineStoreWaError ? '1.5px solid #ef4444' : '1px solid var(--border-light)',
                                  backgroundColor: 'var(--bg-deep)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.85rem',
                                  fontVariantNumeric: 'tabular-nums',
                                  letterSpacing: '0.02em',
                                  boxSizing: 'border-box'
                                }}
                              />
                            </div>
                            {previewNormalized ? (
                              <div style={{
                                alignSelf: 'end',
                                padding: '0.55rem 0.85rem',
                                borderRadius: '0.55rem',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px solid var(--border-light)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.4rem',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                color: 'var(--primary)',
                                whiteSpace: 'nowrap'
                              }}>
                                <Smartphone size={14} style={{ flexShrink: 0 }} />
                                <span>{formatPhoneNumber(previewNormalized)}</span>
                              </div>
                            ) : <div />}
                          </div>

                          {inlineStoreWaError && (
                            <p style={{ margin: 0, fontSize: '0.74rem', fontWeight: 700, color: '#ef4444', lineHeight: 1.35 }}>
                              {inlineStoreWaError}
                            </p>
                          )}

                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', paddingTop: '0.1rem' }}>
                            <button
                              type="button"
                              onClick={() => {
                                setCrudForm(prev => ({ ...prev, enable_wa_rekber: false, enable_wa_direct: false }));
                                setInlineStoreWaError(null);
                                setCrudError(null);
                              }}
                              style={{
                                padding: '0.42rem 0.85rem',
                                borderRadius: '0.5rem',
                                border: '1px solid var(--border-light)',
                                backgroundColor: 'var(--bg-deep)',
                                color: 'var(--text-primary)',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.4rem'
                              }}
                            >
                              <X size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                              <span>Nonaktifkan Semua Opsi WA (Pakai Marketplace Saja)</span>
                            </button>
                          </div>
                        </div>
                      );
                    }

                    if (!hasConfiguredStoreWA && !waActive) {
                      return (
                        <div style={{
                          marginTop: '0.85rem',
                          padding: '0.75rem 1rem',
                          borderRadius: '0.65rem',
                          border: '1px dashed var(--border-light)',
                          backgroundColor: 'var(--bg-deep)',
                          fontSize: '0.74rem',
                          color: 'var(--text-secondary)',
                          lineHeight: 1.45
                        }}>
                          Opsi WhatsApp dimatikan untuk item ini. Pembeli akan diarahkan ke tautan marketplace/platform eksternal yang Anda cantumkan di bawah.
                        </div>
                      );
                    }

                    return (
                      <div style={{
                        marginTop: '0.85rem',
                        padding: '0.85rem 1rem',
                        borderRadius: '0.65rem',
                        backgroundColor: 'var(--bg-deep)',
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
                          Pilih nomor WhatsApp yang akan menerima pesanan / konsultasi khusus produk ini.
                        </span>
                        <div style={{ marginTop: '0.25rem' }}>
                          <DesktopCustomSelect
                            value={crudForm.whatsapp_contact_id || 'default'}
                            onChange={(val) => setCrudForm({ ...crudForm, whatsapp_contact_id: val })}
                            options={[
                              {
                                value: 'default',
                                label: `[Default] Gunakan Kontak Utama Toko (${storefrontWA?.label || 'Utama'} - ${formatPhoneNumber(storefrontWA?.number || settings.whatsapp_number || '-')})`
                              },
                              ...storeWAContacts
                                .filter(c => c.id !== storefrontWA?.id)
                                .map(c => ({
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
                <div style={{ marginTop: '0.5rem', borderTop: '1px dashed var(--border-light)', paddingTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 0, width: '100%' }}>
                  {typeConfig.warrantyLabel ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem', minWidth: 0, width: '100%' }}>
                      <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                        <RichTextarea 
                          label={typeConfig.deliveryTermsLabel}
                          rows={3} 
                          placeholder={typeConfig.deliveryTermsPlaceholder}
                          value={crudForm.shipping_terms}
                          onChange={(val) => setCrudForm({ ...crudForm, shipping_terms: val })}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                        <RichTextarea 
                          label={typeConfig.warrantyLabel}
                          rows={3} 
                          placeholder={typeConfig.warrantyPlaceholder}
                          value={crudForm.warranty_info}
                          onChange={(val) => setCrudForm({ ...crudForm, warranty_info: val })}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                      <RichTextarea 
                        label={typeConfig.deliveryTermsLabel}
                        rows={3} 
                        placeholder={typeConfig.deliveryTermsPlaceholder}
                        value={crudForm.shipping_terms}
                        onChange={(val) => setCrudForm({ ...crudForm, shipping_terms: val })}
                      />
                    </div>
                  )}

                  {/* Deskripsi Lengkap */}
                  <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                    <RichTextarea 
                      fieldKey="description"
                      label={typeConfig.descLabel}
                      rows={5} 
                      placeholder={typeConfig.descPlaceholder}
                      required={true}
                      error={crudFieldErrors.description}
                      value={crudForm.description}
                      onChange={(val) => {
                        setCrudForm({ ...crudForm, description: val });
                        clearCrudFieldError('description');
                      }}
                    />
                  </div>

                  {/* Status Publikasi / Arsip Produk */}
                  <div style={{ marginTop: '1.25rem', padding: '1rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                    <label className="form-label" style={{ marginBottom: '0.65rem', display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.84rem' }}>
                      <Archive size={14} style={{ color: 'var(--primary)' }} /> Status Publikasi Katalog
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                      <label 
                        style={{ 
                          display: 'flex', 
                          alignItems: 'flex-start', 
                          gap: '0.65rem', 
                          padding: '0.75rem 0.85rem', 
                          borderRadius: '0.5rem', 
                          border: crudForm.is_active !== false ? '1px solid var(--primary)' : '1px solid var(--border-light)', 
                          backgroundColor: crudForm.is_active !== false ? 'var(--primary-glow)' : 'transparent', 
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <input 
                          type="radio" 
                          name="desktop_is_active_status" 
                          checked={crudForm.is_active !== false}
                          onChange={() => setCrudForm({ ...crudForm, is_active: true })}
                          style={{ marginTop: '2px' }}
                        />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-primary)' }}>Publikasi Aktif</div>
                          <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: '2px' }}>Tampil di katalog & dapat dilihat pembeli</div>
                        </div>
                      </label>
                      <label 
                        style={{ 
                          display: 'flex', 
                          alignItems: 'flex-start', 
                          gap: '0.65rem', 
                          padding: '0.75rem 0.85rem', 
                          borderRadius: '0.5rem', 
                          border: crudForm.is_active === false ? '1px solid #f59e0b' : '1px solid var(--border-light)', 
                          backgroundColor: crudForm.is_active === false ? 'rgba(245, 158, 11, 0.08)' : 'transparent', 
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <input 
                          type="radio" 
                          name="desktop_is_active_status" 
                          checked={crudForm.is_active === false}
                          onChange={() => setCrudForm({ ...crudForm, is_active: false })}
                          style={{ marginTop: '2px' }}
                        />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--status-warning-text, #92400e)' }}>Arsipkan Sementara</div>
                          <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: '2px' }}>Sembunyikan dari pembeli (data tersimpan)</div>
                        </div>
                      </label>
                    </div>
                  </div>
                </div>
              </form>

              {/* FIXED MODAL FOOTER CTA */}
              <div style={{
                padding: '1rem 2rem',
                borderTop: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card)',
                boxShadow: '0 -4px 20px rgba(0, 0, 0, 0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: '0.75rem',
                flexShrink: 0,
                zIndex: 10
              }}>
                <button 
                  type="button" 
                  onClick={handleCloseModal}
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
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--primary)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-light)'; }}
                >
                  Batal
                </button>
                <button 
                  type="submit" 
                  form="crud-form"
                  disabled={crudLoading}
                  style={{
                    height: '42px',
                    padding: '0 2.25rem',
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    borderRadius: '0.5rem',
                    backgroundColor: 'var(--primary)',
                    color: 'var(--on-primary, #ffffff)',
                    border: 'none',
                    boxShadow: '0 2px 10px var(--primary-glow)',
                    cursor: crudLoading ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    transition: 'all 0.15s ease',
                    opacity: crudLoading ? 0.7 : 1
                  }}
                >
                  {crudLoading ? (
                    <>
                      <Loader className="animate-spin" size={16} />
                      <span>{uploadProgressText || 'Menyimpan...'}</span>
                    </>
                  ) : (
                    <span>
                      {crudMode === 'edit' && editingModerationMeta?.status === 'needs_fix'
                        ? 'Simpan & Ajukan Tinjauan Ulang'
                        : 'Simpan Item'}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })())
  );
};
