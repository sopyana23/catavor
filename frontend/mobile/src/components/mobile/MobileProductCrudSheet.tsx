import './MobileMerchantHeader.css';
import './MobileProductCrudSheet.css';
import { getItemTypeFormConfig, getAvailabilityStatusOptions, formatPhoneNumber } from '../../utils/mobileAppConstants';
import { smartBack } from '../../utils/navigation';
import { ArrowLeft, RefreshCw, ShieldAlert, Layers, ChevronDown, CheckCircle, Crosshair, Package, ShieldCheck, MapPin, Home, Award, Compass, Utensils, Sprout, Sun, Droplets, Loader, Upload, Plus, Star, Image, Trash2, Lightbulb, HelpCircle, AlertTriangle, Smartphone, X, MessageCircle, Archive, Car, Gauge, Fuel, Settings2, FileCheck2 } from 'lucide-react';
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
import { snapshotTypeDraft } from '../../utils/catalogDraftBuffer';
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
import { snapshotSelectedFiles } from '../../../../shared/upload/batchProductPhotos';
import { VideoPreviewInput } from '../VideoEmbed';
import { applyPhoneInputWithCaret, formatPhoneInputText, getActiveWAChannelLabels, normalizeQuickWANumber } from '../../../../shared/whatsapp/quickStoreWhatsApp';
import { LazyRichTextarea as RichTextarea } from '../LazyRichTextarea';
import React from 'react';

export interface MobileProductCrudSheetProps {
  ctx: Record<string, any>;
}

export const MobileProductCrudSheet: React.FC<MobileProductCrudSheetProps> = ({ ctx }) => {
  const [expandedFocusIndex, setExpandedFocusIndex] = React.useState<number | null>(null);
  const {
    BROKEN_IMG_FALLBACK,
    MAX_PRODUCT_PHOTOS,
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
    faunas,
    getCategoryOptionsForType,
    getCleanDomain,
    getStoreSlug,
    handleBatchImageUpload,
    handleFaunaSubmit,
    handleImageUpload,
    inlineStoreWaError,
    inlineStoreWaInputRef,
    inlineStoreWaNumber,
    isBatchUploading,
    isFormDirty,
    isFreePrice,
    lastPaidPriceRef,
    normalizeUploadedUrl,
    parseRupiahInput,
    platformSettings,
    resetCrudState,
    setActiveTab,
    setAdminSubTab,
    setCrudDropdownPicker,
    setCrudError,
    setCrudForm,
    setCrudImageFiles,
    setCrudImageFocus,
    setCrudImages,
    setCustomClass,
    setInlineStoreWaError,
    setInlineStoreWaNumber,
    setIsChangingTypeInEditor,
    setIsFreePrice,
    setShowCustomClassInput,
    setShowDiscardConfirmSheet,
    setShowProductTypeSelector,
    setShowRekberExplainerModal,
    setView,
    settings,
    showCustomClassInput,
    showCustomConservationStatusInput,
    showCustomShippingCoverageInput,
    storeSlug,
    storeWAContacts,
    storefrontWA,
    typeDraftsRef,
    uploadProgressText,
    uploadingIndex,
  } = ctx;
  return (
    (() => {
        const typeConfig = getItemTypeFormConfig(crudForm.product_type);
        const TypeIcon = typeConfig.icon;

        return (
          /* ==========================================================
             MOBILE FULL-PAGE UNIVERSAL ITEM EDITOR (PREMIUM FORM VIEW)
             ========================================================== */
          <div key="mobile-fauna-editor" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-card)', padding: '1rem', paddingTop: 'calc(70px + env(safe-area-inset-top))', paddingBottom: '5rem', overflowY: 'auto', overflowX: 'hidden', width: '100%', maxWidth: '100vw', boxSizing: 'border-box' }}>
            <header className="merchant-title-bar merchant-page-header" style={{ position: 'fixed', inset: '0 0 auto', zIndex: 100 }}>
              <button
                type="button"
                onClick={() => {
                  if (isFormDirty()) {
                    setShowDiscardConfirmSheet(true);
                    return;
                  }
                  smartBack(() => {
                    resetCrudState('physical');
                    setView('tabs');
                    setActiveTab('admin');
                    setAdminSubTab('items');
                    setShowProductTypeSelector(false);
                    const slug = storeSlug || getStoreSlug() || '';
                    if (slug) {
                      window.history.replaceState({}, '', `/${slug}/admin/items`);
                    }
                  });
                }}
                data-back="true"
                aria-label="Kembali"
              >
                <ArrowLeft />
              </button>
              <h2>{typeConfig.modalTitle(crudMode)}</h2>
            </header>

            {/* Form Content */}
            <div style={{ maxWidth: '600px', margin: '0 auto', width: '100%', boxSizing: 'border-box', overflowX: 'hidden' }}>
              {/* Banner Switcher Tipe Item (Premium Design) */}
              <div style={{
                padding: '0.85rem 1rem',
                borderRadius: '1rem',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                marginBottom: '1.25rem',
                boxShadow: '0 4px 16px rgba(0, 0, 0, 0.12)',
                position: 'relative',
                overflow: 'hidden'
              }}>
                {/* Subtle ambient radial glow behind banner */}
                <div style={{
                  position: 'absolute',
                  top: '-50%',
                  left: '-20%',
                  width: '140%',
                  height: '200%',
                  background: typeConfig.gradientBg,
                  pointerEvents: 'none'
                }} />

                {/* Left Side: Category Icon + Title */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', position: 'relative', zIndex: 1, minWidth: 0 }}>
                  <div style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '0.65rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    backgroundColor: `${typeConfig.color}20`,
                    border: `1px solid ${typeConfig.color}40`,
                    color: typeConfig.color,
                    boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
                  }}>
                    <TypeIcon size={20} />
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <span style={{ fontSize: '0.62rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)', fontWeight: 700, display: 'block', marginBottom: '0.1rem' }}>
                      Tipe Item Katalog
                    </span>
                    <span style={{
                      fontSize: '0.88rem',
                      fontWeight: 800,
                      color: 'var(--text-primary)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      display: 'block'
                    }}>
                      {typeConfig.typeName}
                    </span>
                  </div>
                </div>

                {/* Right Side: Action Button "Ganti Tipe" */}
                <button
                  type="button"
                  onClick={() => {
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
                    setIsChangingTypeInEditor(true);
                    setShowProductTypeSelector(true);
                    setView('product-type-selector');
                  }}
                  style={{
                    minHeight: '44px',
                    background: 'var(--primary-glow)',
                    border: '1px solid var(--primary)',
                    color: 'var(--primary)',
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    padding: '0.45rem 0.9rem',
                    borderRadius: '9999px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
                    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                    position: 'relative',
                    zIndex: 1,
                    flexShrink: 0
                  }}
                  className="btn-glow-hover"
                  title="Ganti Tipe Item"
                >
                  <RefreshCw size={13} />
                  <span>Ganti Tipe</span>
                </button>
              </div>

              {crudError && (
                <div className="alert-box alert-success" style={{ background: 'rgba(239, 68, 68, 0.1)', color: 'var(--status-danger-text, #b91c1c)', border: '1px solid rgba(239, 68, 68, 0.3)', marginBottom: '1.25rem' }}>
                  {crudError}
                </div>
              )}

              {crudMode === 'edit' && editingModerationMeta?.status === 'needs_fix' && (
                <div
                  data-testid="needs-fix-form-banner"
                  style={{
                    padding: '0.85rem 0.95rem',
                    borderRadius: '0.85rem',
                    backgroundColor: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.65rem',
                    marginBottom: '1rem'
                  }}
                >
                  <ShieldAlert size={18} style={{ color: 'var(--status-warning-text, #92400e)', flexShrink: 0, marginTop: '0.1rem' }} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--status-warning-text, #92400e)', marginBottom: '0.2rem' }}>
                      Item Memerlukan Perbaikan Data
                    </div>
                    <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-primary)', lineHeight: 1.45 }}>
                      {editingModerationMeta.reason || 'Perbarui data item sesuai arahan tim kepatuhan lalu simpan untuk tinjauan ulang.'}
                    </p>
                  </div>
                </div>
              )}

              <form className="mobile-item-form" noValidate onSubmit={handleFaunaSubmit}>
                {/* Standar Fields: Nama & Harga */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', width: '100%', boxSizing: 'border-box' }}>
                  <div className="form-group" data-field-key="name" style={{ marginBottom: 0, minWidth: 0 }}>
                    <label className="form-label" style={{ display: 'block', marginBottom: '0.35rem' }}>{typeConfig.nameLabel}</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder={typeConfig.namePlaceholder}
                      value={crudForm.name}
                      onChange={(e) => {
                        setCrudForm({ ...crudForm, name: e.target.value });
                        clearCrudFieldError('name');
                      }}
                      style={{ boxSizing: 'border-box', ...catalogInvalidInputStyle(crudFieldErrors.name) }}
                    />
                    <CatalogFieldError message={crudFieldErrors.name} />
                  </div>
                  <div className="form-group" data-field-key="price" style={{ marginBottom: 0, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
                      <label className="form-label" style={{ margin: 0 }}>{typeConfig.priceLabel}</label>
                      <CatalogFreePriceSwitch
                        isFree={isFreePrice}
                        compact={true}
                        onToggle={(nextIsFree) => {
                          if (nextIsFree) {
                            if (Number(crudForm.price) > 0) lastPaidPriceRef.current = Number(crudForm.price);
                            setIsFreePrice(true);
                            setCrudForm((prev: any) => ({ ...prev, price: 0, compare_at_price: '' }));
                            clearCrudFieldError('price');
                            clearCrudFieldError('compare_at_price');
                          } else {
                            setIsFreePrice(false);
                            setCrudForm((prev: any) => ({ ...prev, price: lastPaidPriceRef.current > 0 ? lastPaidPriceRef.current : 0 }));
                            clearCrudFieldError('price');
                          }
                        }}
                      />
                    </div>
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                      {!isFreePrice && (
                        <span style={{ position: 'absolute', left: '0.85rem', fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-secondary)', pointerEvents: 'none' }}>
                          Rp
                        </span>
                      )}
                      <input
                        type="text"
                        inputMode="numeric"
                        className="form-input"
                        readOnly={isFreePrice}
                        placeholder={isFreePrice ? 'Gratis (Rp 0)' : typeConfig.pricePlaceholder}
                        value={isFreePrice ? 'Gratis (Rp 0)' : formatCatalogPriceInput(crudForm.price, false)}
                        onChange={(e) => {
                          if (isFreePrice) return;
                          const parsed = parseRupiahInput(e.target.value);
                          if (parsed > 0) lastPaidPriceRef.current = parsed;
                          setCrudForm({ ...crudForm, price: parsed });
                          clearCrudFieldError('price');
                        }}
                        style={{
                          boxSizing: 'border-box',
                          paddingLeft: isFreePrice ? '0.85rem' : '2.35rem',
                          fontWeight: 700,
                          color: isFreePrice ? 'var(--primary)' : 'var(--text-primary)',
                          backgroundColor: isFreePrice ? 'rgba(16, 185, 129, 0.08)' : undefined,
                          borderColor: isFreePrice ? 'var(--primary)' : undefined,
                          ...(!isFreePrice ? catalogInvalidInputStyle(crudFieldErrors.price) : undefined)
                        }}
                      />
                    </div>
                    <CatalogFieldError message={!isFreePrice ? crudFieldErrors.price : undefined} />
                  </div>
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
                  compact={true}
                />

                {/* Batas Pembelian: Minimal & Maksimal Beli (Dikecualikan dari Jasa) */}
                {typeConfig.minOrderLabel && (
                  <div className="form-grid-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.6rem', alignItems: 'start', marginTop: '0.5rem', width: '100%', boxSizing: 'border-box' }}>
                    <div className="form-group" data-field-key="min_order" style={{ marginBottom: 0, minWidth: 0 }}>
                      <label className="form-label" style={{ minHeight: '2.1rem', display: 'flex', alignItems: 'flex-end', marginBottom: '0.35rem', fontSize: '0.78rem' }}>
                        {typeConfig.minOrderLabel}
                      </label>
                      <input
                        type="number"
                        min="1"
                        className="form-input"
                        placeholder={typeConfig.minOrderPlaceholder || '1'}
                        value={crudForm.min_order === 0 ? '' : (crudForm.min_order ?? '')}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const parsed = raw === '' ? 0 : Math.max(0, parseInt(raw, 10) || 0);
                          setCrudForm({ ...crudForm, min_order: parsed });
                          if (parsed >= 1) clearCrudFieldError('min_order');
                        }}
                        style={{ boxSizing: 'border-box', ...catalogInvalidInputStyle(crudFieldErrors.min_order) }}
                      />
                      <CatalogFieldError message={crudFieldErrors.min_order} />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                      <label className="form-label" style={{ minHeight: '2.1rem', display: 'flex', alignItems: 'flex-end', marginBottom: '0.35rem', fontSize: '0.78rem' }}>
                        {typeConfig.maxOrderLabel || 'Maksimal Beli'}
                      </label>
                      <input
                        type="number"
                        min={crudForm.min_order || 1}
                        className="form-input"
                        placeholder={typeConfig.maxOrderPlaceholder || 'Tanpa batas'}
                        value={crudForm.max_order ?? ''}
                        onChange={(e) => {
                          const val = e.target.value === '' ? '' : Math.max(1, parseInt(e.target.value) || 1);
                          setCrudForm({ ...crudForm, max_order: val });
                        }}
                        style={{ boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>
                )}

                {/* Kategori Field */}
                <div className="form-group" data-field-key="category" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
                  <label className="form-label">{typeConfig.categoryLabel}</label>
                  <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={() => {
                        const cats = getCategoryOptionsForType(crudForm.product_type);
                        const isCurrentValid = crudForm.class && cats.includes(crudForm.class);
                        const activeVal = isCurrentValid ? crudForm.class : typeConfig.defaultCategory;
                        const opts = cats.map((cat: any) => ({
                          value: cat,
                          label: cat,
                          badge: `${faunas.filter((f: any) => f.class === cat).length} item`
                        }));
                        opts.push({
                          value: '__NEW__',
                          label: '+ Tambah Kategori Baru...',
                          desc: 'Ketik nama kategori kustom sendiri',
                          isAction: true
                        } as any);
                        setCrudDropdownPicker({
                          title: typeConfig.categoryLabel,
                          icon: Layers,
                          options: opts,
                          selectedValue: showCustomClassInput ? '__NEW__' : activeVal,
                          onSelect: (val: any) => {
                            if (val === '__NEW__') {
                              setShowCustomClassInput(true);
                              setCustomClass('');
                            } else {
                              setShowCustomClassInput(false);
                              setCrudForm((prev: any) => ({ ...prev, class: val }));
                              clearCrudFieldError('category');
                            }
                          }
                        });
                      }}
                      className="form-input"
                      style={{
                        flex: 1,
                        minHeight: '44px',
                        padding: '0.52rem 0.85rem',
                        fontSize: '0.85rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.45rem',
                        cursor: 'pointer',
                        textAlign: 'left',
                        color: 'var(--text-primary)',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)',
                        ...(!showCustomClassInput ? catalogInvalidInputStyle(crudFieldErrors.category) : undefined)
                      }}
                    >
                      <span style={{ whiteSpace: 'normal', lineHeight: 1.3, textAlign: 'left', overflowWrap: 'break-word', fontWeight: 600, minWidth: 0, flex: 1 }}>
                        {showCustomClassInput
                          ? '+ Tambah Kategori Baru...'
                          : ((crudForm.class && getCategoryOptionsForType(crudForm.product_type).includes(crudForm.class))
                            ? crudForm.class
                            : typeConfig.defaultCategory)}
                      </span>
                      <ChevronDown size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                    </button>
                  </div>
                  {showCustomClassInput && (
                    <input
                      type="text"
                      className="form-input"
                      style={{ marginTop: '0.35rem', ...catalogInvalidInputStyle(crudFieldErrors.category) }}
                      placeholder="Ketik nama kategori baru..."
                      value={customClass}
                      onChange={(e) => {
                        setCustomClass(e.target.value);
                        if (e.target.value.trim()) clearCrudFieldError('category');
                      }}
                    />
                  )}
                  <CatalogFieldError message={crudFieldErrors.category} />
                </div>

                {/* Status Ketersediaan Kontekstual (Universal untuk Seluruh 8 Tipe Katalog) */}
                <div className="form-group" data-field-key="conservation_status" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-primary)', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span>Status Ketersediaan &amp; Pemesanan *</span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                      {crudForm.product_type === 'service' ? 'Ketersediaan Jadwal' : ((crudForm.product_type === 'property' || crudForm.product_type === 'automotive') ? 'Status Listing Unit' : (crudForm.product_type === 'food' ? 'Ketersediaan Menu' : 'Status Stok'))}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setCrudDropdownPicker({
                        title: 'Status Ketersediaan & Pemesanan',
                        icon: CheckCircle,
                        options: getAvailabilityStatusOptions(crudForm.product_type),
                        selectedValue: crudForm.conservation_status || getAvailabilityStatusOptions(crudForm.product_type)[0].value,
                        onSelect: (val: any) => {
                          setCrudForm((prev: any) => ({ ...prev, conservation_status: val }));
                          clearCrudFieldError('conservation_status');
                        }
                      });
                    }}
                    className="form-input"
                    style={{
                      minHeight: '44px',
                      padding: '0.52rem 0.85rem',
                      fontSize: '0.85rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.45rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                      color: 'var(--text-primary)',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)',
                      ...catalogInvalidInputStyle(crudFieldErrors.conservation_status)
                    }}
                  >
                    <span style={{ whiteSpace: 'normal', lineHeight: 1.3, textAlign: 'left', overflowWrap: 'break-word', fontWeight: 600, minWidth: 0, flex: 1 }}>
                      {getAvailabilityStatusOptions(crudForm.product_type).find(o => o.value === (crudForm.conservation_status || getAvailabilityStatusOptions(crudForm.product_type)[0].value))?.label || crudForm.conservation_status}
                    </span>
                    <ChevronDown size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                  </button>
                  <CatalogFieldError message={crudFieldErrors.conservation_status} />
                </div>

                {/* DYNAMIC FIELDS SPECIFIC TO PRODUCT TYPE */}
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
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.65rem' }}>
                      <div className="form-group" data-field-key="attr_condition" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Kondisi Barang *</label>
                        <button
                          type="button"
                          onClick={() => {
                            setCrudDropdownPicker({
                              title: 'Pilih Kondisi Barang',
                              icon: Package,
                              options: [
                                { value: 'Baru', label: 'Baru', desc: 'Produk dalam kondisi gres 100% baru & tersegel' },
                                { value: 'Bekas', label: 'Bekas / Second', desc: 'Produk pernah digunakan / pre-owned' },
                                { value: 'Refurbished', label: 'Refurbished', desc: 'Produk rekondisi resmi & siap pakai' }
                              ],
                              selectedValue: crudForm.attributes.condition || 'Baru',
                              onSelect: (val: any) => {
                                setCrudForm((prev: any) => ({ ...prev, attributes: { ...prev.attributes, condition: val as any } }));
                                clearCrudFieldError('attr_condition');
                              }
                            });
                          }}
                          className="form-input"
                          style={{
                            minHeight: '44px',
                            padding: '0.52rem 0.85rem',
                            fontSize: '0.85rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.45rem',
                            cursor: 'pointer',
                            textAlign: 'left',
                            color: 'var(--text-primary)',
                            backgroundColor: 'var(--bg-deep)',
                            border: '1px solid var(--border-light)',
                            ...catalogInvalidInputStyle(crudFieldErrors.attr_condition)
                          }}
                        >
                          <span style={{ whiteSpace: 'normal', lineHeight: 1.3, textAlign: 'left', overflowWrap: 'break-word', fontWeight: 600, minWidth: 0, flex: 1 }}>
                            {crudForm.attributes.condition || 'Pilih Kondisi'}
                          </span>
                          <ChevronDown size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                        </button>
                        <CatalogFieldError message={crudFieldErrors.attr_condition} />
                      </div>

                      <div className="form-group" data-field-key="attr_weight" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Berat Barang *</label>
                        <MeasuredValueInput
                          value={weightInputValue}
                          units={WEIGHT_UNITS}
                          defaultUnit={weightParts.unit}
                          allowRange={false}
                          allowDecimal={true}
                          compact={true}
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

                      <div className="form-grid-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.55rem', alignItems: 'end' }}>
                        <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                          <label className="form-label" style={{ minHeight: '2.1rem', display: 'flex', alignItems: 'flex-end', marginBottom: '0.35rem' }}>Merek / Brand (Opsional)</label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="Nike / Asus / Custom"
                            value={crudForm.attributes.brand || ''}
                            onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, brand: e.target.value } })}
                          />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                          <label className="form-label" style={{ minHeight: '2.1rem', display: 'flex', alignItems: 'flex-end', marginBottom: '0.35rem' }}>Bahan / Material (Opsional)</label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="Katun / Kayu / Kulit"
                            value={crudForm.attributes.material || ''}
                            onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, material: e.target.value } })}
                          />
                        </div>
                      </div>

                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Pilihan Varian (Warna / Ukuran / Tipe) (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: Hitam, Putih / Ukuran S, M, L / 128GB"
                          value={crudForm.attributes.variant || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, variant: e.target.value } })}
                        />
                      </div>

                      <DimensionToggleSection
                        hasValue={Boolean(physDimSummary)}
                        summaryText={physDimSummary || undefined}
                        label="Tambah Dimensi (Opsional)"
                        helperText="Isi panjang, lebar, atau tinggi fisik barang (dalam cm) bila diperlukan."
                        compact={true}
                      >
                        <div className="form-grid-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.45rem' }}>
                          <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>Panjang</label>
                            <SuffixNumberInput
                              value={crudForm.attributes.length_cm || ''}
                              onChange={(v) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, length_cm: v } })}
                              suffix="cm"
                              allowDecimal={true}
                              compact={true}
                              placeholder="40"
                              ariaLabel="Panjang Barang"
                            />
                          </div>
                          <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>Lebar</label>
                            <SuffixNumberInput
                              value={crudForm.attributes.width_cm || ''}
                              onChange={(v) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, width_cm: v } })}
                              suffix="cm"
                              allowDecimal={true}
                              compact={true}
                              placeholder="25"
                              ariaLabel="Lebar Barang"
                            />
                          </div>
                          <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>Tinggi</label>
                            <SuffixNumberInput
                              value={crudForm.attributes.height_cm || ''}
                              onChange={(v) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, height_cm: v } })}
                              suffix="cm"
                              allowDecimal={true}
                              compact={true}
                              placeholder="15"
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
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.65rem' }}>
                    <div className="form-group" data-field-key="attr_file_format" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Format File *</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: PDF, EPUB, ZIP, Figma"
                        value={crudForm.attributes.file_format || ''}
                        onChange={(e) => {
                          setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, file_format: e.target.value } });
                          if (e.target.value.trim()) clearCrudFieldError('attr_file_format');
                        }}
                        style={catalogInvalidInputStyle(crudFieldErrors.attr_file_format)}
                      />
                      <CatalogFieldError message={crudFieldErrors.attr_file_format} />
                    </div>
                    <div className="form-group" data-field-key="attr_file_size" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Ukuran File *</label>
                      <MeasuredValueInput
                        value={crudForm.attributes.file_size || ''}
                        units={FILE_SIZE_UNITS}
                        defaultUnit="MB"
                        allowRange={false}
                        allowDecimal={true}
                        compact={true}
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
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Tipe Lisensi *</label>
                      <button
                        type="button"
                        onClick={() => {
                          setCrudDropdownPicker({
                            title: 'Pilih Tipe Lisensi Digital',
                            icon: ShieldCheck,
                            options: [
                              { value: 'Lisensi Personal', label: 'Lisensi Personal', desc: 'Hanya untuk pemakaian individu non-komersial' },
                              { value: 'Lisensi Komersial', label: 'Lisensi Komersial', desc: 'Boleh digunakan untuk bisnis & proyek berbayar' },
                              { value: 'Resale Rights', label: 'Extended License / Resale Rights', desc: 'Hak cipta diperluas / dapat dijual kembali' },
                              { value: 'Open Source', label: 'Open Source / Bebas', desc: 'Bebas digunakan tanpa batasan royalti' }
                            ],
                            selectedValue: crudForm.attributes.license_type || 'Lisensi Personal',
                            onSelect: (val: any) => {
                              setCrudForm((prev: any) => ({ ...prev, attributes: { ...prev.attributes, license_type: val } }));
                              clearCrudFieldError('attr_license_type');
                            }
                          });
                        }}
                        className="form-input"
                        style={{
                          minHeight: '44px',
                          padding: '0.52rem 0.85rem',
                          fontSize: '0.85rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.45rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                          color: 'var(--text-primary)',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          ...catalogInvalidInputStyle(crudFieldErrors.attr_license_type)
                        }}
                      >
                        <span style={{ whiteSpace: 'normal', lineHeight: 1.3, textAlign: 'left', overflowWrap: 'break-word', fontWeight: 600, minWidth: 0, flex: 1 }}>
                          {crudForm.attributes.license_type || 'Lisensi Personal'}
                        </span>
                        <ChevronDown size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                      </button>
                      <CatalogFieldError message={crudFieldErrors.attr_license_type} />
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
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.65rem' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Nama Ilmiah / Taksonomi (Latin)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: Scleropages formosus"
                          value={crudForm.scientific_name}
                          onChange={(e) => setCrudForm({ ...crudForm, scientific_name: e.target.value })}
                          style={{ fontStyle: 'italic' }}
                        />
                      </div>

                      <div className="form-grid-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.55rem', alignItems: 'start' }}>
                        <div className="form-group" data-field-key="habitat" style={{ marginBottom: 0, minWidth: 0 }}>
                          <label className="form-label" style={{ minHeight: '2.1rem', display: 'flex', alignItems: 'flex-end', marginBottom: '0.35rem' }}>Habitat Asli *</label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="Air Tawar / Darat"
                            value={crudForm.habitat}
                            onChange={(e) => {
                              setCrudForm({ ...crudForm, habitat: e.target.value });
                              if (e.target.value.trim()) clearCrudFieldError('habitat');
                            }}
                            style={catalogInvalidInputStyle(crudFieldErrors.habitat)}
                          />
                          <CatalogFieldError message={crudFieldErrors.habitat} />
                        </div>
                        <div className="form-group" data-field-key="diet" style={{ marginBottom: 0, minWidth: 0 }}>
                          <label className="form-label" style={{ minHeight: '2.1rem', display: 'flex', alignItems: 'flex-end', marginBottom: '0.35rem' }}>Makanan / Diet *</label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="Pelet / Jangkrik"
                            value={crudForm.diet}
                            onChange={(e) => {
                              setCrudForm({ ...crudForm, diet: e.target.value });
                              if (e.target.value.trim()) clearCrudFieldError('diet');
                            }}
                            style={catalogInvalidInputStyle(crudFieldErrors.diet)}
                          />
                          <CatalogFieldError message={crudFieldErrors.diet} />
                        </div>
                      </div>

                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Panjang / Ukuran Hewan (Opsional)</label>
                        <MeasuredValueInput
                          value={crudForm.length || ''}
                          units={LENGTH_UNITS}
                          defaultUnit="cm"
                          allowRange={true}
                          compact={true}
                          placeholder="Contoh: 15 atau 15-20"
                          ariaLabel="Panjang atau Ukuran Hewan"
                          onChange={(nextVal) => setCrudForm({ ...crudForm, length: nextVal })}
                        />
                      </div>

                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Berat Hewan (Opsional)</label>
                        <MeasuredValueInput
                          value={crudForm.weight || ''}
                          units={WEIGHT_UNITS}
                          defaultUnit="gram"
                          allowRange={true}
                          compact={true}
                          placeholder="Contoh: 500 atau 1.5"
                          ariaLabel="Berat Hewan"
                          onChange={(nextVal) => setCrudForm({ ...crudForm, weight: nextVal })}
                        />
                      </div>

                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Usia Hewan Saat Ini (Opsional)</label>
                        <MeasuredValueInput
                          value={crudForm.age || ''}
                          units={AGE_UNITS}
                          defaultUnit="Bulan"
                          allowRange={true}
                          compact={true}
                          placeholder="Contoh: 3 atau 4-6"
                          ariaLabel="Usia Hewan Saat Ini"
                          onChange={(nextVal) => setCrudForm({ ...crudForm, age: nextVal })}
                        />
                      </div>

                      <div className="form-grid-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.55rem', alignItems: 'end' }}>
                        <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                          <label className="form-label" style={{ minHeight: '2.1rem', display: 'flex', alignItems: 'flex-end', marginBottom: '0.35rem' }}>Estimasi Masa Hidup</label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="10-15 Tahun"
                            value={crudForm.lifespan}
                            onChange={(e) => setCrudForm({ ...crudForm, lifespan: e.target.value })}
                          />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                          <label className="form-label" style={{ minHeight: '2.1rem', display: 'flex', alignItems: 'flex-end', marginBottom: '0.35rem' }}>Asal Wilayah</label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="Kalimantan Barat"
                            value={crudForm.native_region}
                            onChange={(e) => setCrudForm({ ...crudForm, native_region: e.target.value })}
                          />
                        </div>
                      </div>

                      <DimensionToggleSection
                        hasValue={Boolean(faunaExtraSummary)}
                        summaryText={faunaExtraSummary || undefined}
                        label="Tambah Dimensi (Opsional)"
                        helperText="Tambahkan ukuran lebar atau tinggi hewan jika diperlukan."
                        compact={true}
                      >
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ marginBottom: '0.3rem', fontSize: '0.78rem' }}>Lebar Hewan</label>
                          <MeasuredValueInput
                            value={crudForm.width || ''}
                            units={LENGTH_UNITS}
                            defaultUnit="cm"
                            allowRange={true}
                            compact={true}
                            placeholder="Contoh: 8 atau 8-10"
                            ariaLabel="Lebar Hewan"
                            onChange={(nextVal) => setCrudForm({ ...crudForm, width: nextVal })}
                          />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ marginBottom: '0.3rem', fontSize: '0.78rem' }}>Tinggi Hewan</label>
                          <MeasuredValueInput
                            value={crudForm.height || ''}
                            units={LENGTH_UNITS}
                            defaultUnit="cm"
                            allowRange={true}
                            compact={true}
                            placeholder="Contoh: 12 atau 12-15"
                            ariaLabel="Tinggi Hewan"
                            onChange={(nextVal) => setCrudForm({ ...crudForm, height: nextVal })}
                          />
                        </div>
                      </DimensionToggleSection>
                    </div>
                  );
                })()}

                {/* 4. JASA & LAYANAN */}
                {crudForm.product_type === 'service' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.65rem' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.45rem', padding: '0.55rem 0.75rem', borderRadius: '0.45rem', backgroundColor: 'rgba(217, 119, 6, 0.08)', border: '1px solid rgba(217, 119, 6, 0.2)', fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                      <Lightbulb size={14} style={{ color: '#d97706', flexShrink: 0, marginTop: '0.1rem' }} />
                      <span>Semua field di bawah bersifat <strong>opsional</strong> — field kosong otomatis disembunyikan dari pembeli. Rincian lengkap (rute, paket, syarat, biaya tambahan) tulis di <strong>Deskripsi Lengkap</strong>.</span>
                    </div>

                    <div className="form-group" data-field-key="attr_service_location" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Metode Layanan (Opsional)</label>
                      <button
                        type="button"
                        onClick={() => {
                          const locOpts = getServiceLocationOptions(crudForm.attributes.service_location);
                          setCrudDropdownPicker({
                            title: 'Pilih Metode Layanan',
                            icon: MapPin,
                            options: [
                              { value: '', label: 'Kosongkan / Tidak Ditampilkan' },
                              ...locOpts.map((opt) => ({ value: opt.value, label: opt.label, desc: opt.description }))
                            ],
                            selectedValue: crudForm.attributes.service_location || '',
                            onSelect: (val: any) => {
                              setCrudForm((prev: any) => {
                                const nextArea = isOnlineServiceLocation(val) && !(prev.attributes?.service_area || '').trim()
                                  ? 'Seluruh Indonesia (Online)'
                                  : prev.attributes?.service_area;
                                return { ...prev, attributes: { ...prev.attributes, service_location: val, service_area: nextArea } };
                              });
                              clearCrudFieldError('attr_service_location');
                            }
                          });
                        }}
                        className="form-input"
                        style={{
                          minHeight: '44px',
                          padding: '0.52rem 0.85rem',
                          fontSize: '0.85rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.45rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                          color: crudForm.attributes.service_location ? 'var(--text-primary)' : 'var(--text-muted)',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)'
                        }}
                      >
                        <span style={{ whiteSpace: 'normal', lineHeight: 1.3, textAlign: 'left', overflowWrap: 'break-word', fontWeight: crudForm.attributes.service_location ? 600 : 400, minWidth: 0, flex: 1 }}>
                          {crudForm.attributes.service_location || 'Pilih metode (opsional)'}
                        </span>
                        <ChevronDown size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                      </button>
                    </div>

                    <div className="form-group" data-field-key="attr_service_area" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Area Jangkauan (Opsional)</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder={isOnlineServiceLocation(crudForm.attributes.service_location) ? 'Contoh: Seluruh Indonesia (Online)' : 'Contoh: Jabodetabek & Tol / Radius 50 km'}
                        value={crudForm.attributes.service_area || ''}
                        onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, service_area: e.target.value } })}
                      />
                    </div>

                    <div className="form-group" data-field-key="attr_price_unit" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Satuan Tarif (Opsional)</label>
                      <button
                        type="button"
                        onClick={() => {
                          setCrudDropdownPicker({
                            title: 'Pilih Satuan Tarif',
                            icon: Layers,
                            options: [
                              { value: '', label: 'Kosongkan / Tarif Standar' },
                              ...SERVICE_PRICE_UNIT_OPTIONS.map((opt) => ({ value: opt, label: opt }))
                            ],
                            selectedValue: crudForm.attributes.price_unit || '',
                            onSelect: (val: any) => setCrudForm((prev: any) => ({ ...prev, attributes: { ...prev.attributes, price_unit: val } }))
                          });
                        }}
                        className="form-input"
                        style={{
                          minHeight: '44px',
                          padding: '0.52rem 0.85rem',
                          fontSize: '0.85rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.45rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                          color: crudForm.attributes.price_unit ? 'var(--text-primary)' : 'var(--text-muted)',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)'
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: crudForm.attributes.price_unit ? 600 : 400 }}>
                          {crudForm.attributes.price_unit || 'Pilih satuan tarif (opsional)'}
                        </span>
                        <ChevronDown size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                      </button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                      <div className="form-group" data-field-key="attr_duration" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Estimasi Durasi (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="1-2 Jam / Per Rute"
                          value={crudForm.attributes.duration || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, duration: e.target.value } })}
                        />
                      </div>
                      <div className="form-group" data-field-key="attr_response_time" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Estimasi Respon (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="±30-45 Menit"
                          value={crudForm.attributes.response_time || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, response_time: e.target.value } })}
                        />
                      </div>
                    </div>

                    <div className="form-group" data-field-key="attr_service_hours" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Jam Layanan / Ketersediaan (Opsional)</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: Siaga 24 Jam / Senin-Sabtu 08:00-17:00 WIB"
                        value={crudForm.attributes.service_hours || ''}
                        onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, service_hours: e.target.value } })}
                      />
                    </div>

                    <div className="form-group" data-field-key="attr_service_notes" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Ketentuan Singkat / Termasuk (Opsional)</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: Termasuk supir & BBM / Survei gratis / DP 20%"
                        value={crudForm.attributes.service_notes || ''}
                        onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, service_notes: e.target.value } })}
                      />
                    </div>

                    <div className="form-group" data-field-key="attr_warranty_info" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Garansi / Jaminan Layanan (Opsional)</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: Garansi hasil 7 hari / Asuransi unit saat angkut"
                        value={crudForm.attributes.warranty_info || ''}
                        onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, warranty_info: e.target.value } })}
                      />
                    </div>
                  </div>
                )}

                {/* 5. PROPERTI & REAL ESTATE */}
                {crudForm.product_type === 'property' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.65rem' }}>
                    <div className="form-group" data-field-key="attr_transaction_type" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Tipe Transaksi *</label>
                      <button
                        type="button"
                        onClick={() => {
                          setCrudDropdownPicker({
                            title: 'Pilih Tipe Transaksi',
                            icon: Home,
                            options: [
                              { value: 'Dijual', label: 'Dijual (Jual Putus)', desc: 'Pengalihan hak milik properti secara penuh' },
                              { value: 'Disewakan (Tahunan)', label: 'Disewakan (Tahunan)', desc: 'Sewa kontrak dengan termin per tahun' },
                              { value: 'Disewakan (Bulanan)', label: 'Disewakan (Bulanan)', desc: 'Sewa fleksibel dengan pembayaran per bulan' }
                            ],
                            selectedValue: crudForm.attributes.transaction_type || 'Dijual',
                            onSelect: (val: any) => {
                              setCrudForm((prev: any) => ({ ...prev, attributes: { ...prev.attributes, transaction_type: val as any } }));
                              clearCrudFieldError('attr_transaction_type');
                            }
                          });
                        }}
                        className="form-input"
                        style={{
                          minHeight: '44px',
                          padding: '0.52rem 0.85rem',
                          fontSize: '0.85rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.45rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                          color: 'var(--text-primary)',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          ...catalogInvalidInputStyle(crudFieldErrors.attr_transaction_type)
                        }}
                      >
                        <span style={{ whiteSpace: 'normal', lineHeight: 1.3, textAlign: 'left', overflowWrap: 'break-word', fontWeight: 600, minWidth: 0, flex: 1 }}>
                          {crudForm.attributes.transaction_type || 'Dijual'}
                        </span>
                        <ChevronDown size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                      </button>
                      <CatalogFieldError message={crudFieldErrors.attr_transaction_type} />
                    </div>

                    <div className="form-group" data-field-key="attr_certificate" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Legalitas / Sertifikat *</label>
                      <button
                        type="button"
                        onClick={() => {
                          setCrudDropdownPicker({
                            title: 'Pilih Legalitas / Sertifikat',
                            icon: Award,
                            options: [
                              { value: 'SHM (Sertifikat Hak Milik)', label: 'SHM (Sertifikat Hak Milik)', desc: 'Tingkat kepemilikan terkuat & tertinggi' },
                              { value: 'HGB (Hak Guna Bangunan)', label: 'HGB (Hak Guna Bangunan)', desc: 'Hak mendirikan bangunan di atas tanah' },
                              { value: 'Strata Title / SHMRS', label: 'Strata Title / SHMRS', desc: 'Kepemilikan unit apartemen / kondominium' },
                              { value: 'AJB (Akta Jual Beli)', label: 'AJB (Akta Jual Beli)', desc: 'Bukti sah transaksi di hadapan PPAT' },
                              { value: 'Girik / Letter C', label: 'Girik / Letter C', desc: 'Surat keterangan tanah adat / warisan' },
                              { value: 'Lainnya', label: 'Lainnya', desc: 'Status legalitas atau dokumen khusus' }
                            ],
                            selectedValue: crudForm.attributes.certificate || 'SHM (Sertifikat Hak Milik)',
                            onSelect: (val: any) => {
                              setCrudForm((prev: any) => ({ ...prev, attributes: { ...prev.attributes, certificate: val } }));
                              clearCrudFieldError('attr_certificate');
                            }
                          });
                        }}
                        className="form-input"
                        style={{
                          minHeight: '44px',
                          padding: '0.52rem 0.85rem',
                          fontSize: '0.85rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.45rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                          color: 'var(--text-primary)',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          ...catalogInvalidInputStyle(crudFieldErrors.attr_certificate)
                        }}
                      >
                        <span style={{ whiteSpace: 'normal', lineHeight: 1.3, textAlign: 'left', overflowWrap: 'break-word', fontWeight: 600, minWidth: 0, flex: 1 }}>
                          {crudForm.attributes.certificate || 'SHM (Sertifikat Hak Milik)'}
                        </span>
                        <ChevronDown size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                      </button>
                      <CatalogFieldError message={crudFieldErrors.attr_certificate} />
                    </div>

                    <div className="form-grid-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.55rem', alignItems: 'start' }}>
                      <div className="form-group" data-field-key="attr_land_area" style={{ marginBottom: 0, minWidth: 0 }}>
                        <label className="form-label" style={{ minHeight: '2.1rem', display: 'flex', alignItems: 'flex-end', marginBottom: '0.35rem' }}>Luas Tanah *</label>
                        <SuffixNumberInput
                          value={crudForm.attributes.land_area || ''}
                          onChange={(val) => {
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, land_area: val } });
                            if (val.trim()) clearCrudFieldError('attr_land_area');
                          }}
                          suffix="m²"
                          allowDecimal={true}
                          compact={true}
                          placeholder="120"
                          ariaLabel="Luas Tanah"
                          invalidStyle={catalogInvalidInputStyle(crudFieldErrors.attr_land_area)}
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_land_area} />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                        <label className="form-label" style={{ minHeight: '2.1rem', display: 'flex', alignItems: 'flex-end', marginBottom: '0.35rem' }}>Luas Bangunan</label>
                        <SuffixNumberInput
                          value={crudForm.attributes.building_area || ''}
                          onChange={(val) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, building_area: val } })}
                          suffix="m²"
                          allowDecimal={true}
                          compact={true}
                          placeholder="Kosong jika tanah"
                          ariaLabel="Luas Bangunan"
                        />
                      </div>
                    </div>

                    <div className="form-grid-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.55rem', alignItems: 'end' }}>
                      <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                        <label className="form-label" style={{ minHeight: '2.1rem', display: 'flex', alignItems: 'flex-end', marginBottom: '0.35rem' }}>Kamar Tidur (KT)</label>
                        <SuffixNumberInput
                          value={crudForm.attributes.bedrooms === '' || crudForm.attributes.bedrooms === 0 ? '' : String(crudForm.attributes.bedrooms ?? '')}
                          onChange={(val) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, bedrooms: val } })}
                          suffix="Kamar"
                          compact={true}
                          placeholder="3"
                          ariaLabel="Jumlah Kamar Tidur"
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                        <label className="form-label" style={{ minHeight: '2.1rem', display: 'flex', alignItems: 'flex-end', marginBottom: '0.35rem' }}>Kamar Mandi (KM)</label>
                        <SuffixNumberInput
                          value={crudForm.attributes.bathrooms === '' || crudForm.attributes.bathrooms === 0 ? '' : String(crudForm.attributes.bathrooms ?? '')}
                          onChange={(val) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, bathrooms: val } })}
                          suffix="Kamar"
                          compact={true}
                          placeholder="2"
                          ariaLabel="Jumlah Kamar Mandi"
                        />
                      </div>
                    </div>

                    <div className="form-grid-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.55rem', alignItems: 'end' }}>
                      <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                        <label className="form-label" style={{ minHeight: '2.1rem', display: 'flex', alignItems: 'flex-end', marginBottom: '0.35rem' }}>Jumlah Lantai</label>
                        <SuffixNumberInput
                          value={crudForm.attributes.floors || ''}
                          onChange={(val) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, floors: val } })}
                          suffix="Lantai"
                          compact={true}
                          placeholder="2"
                          ariaLabel="Jumlah Lantai"
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                        <label className="form-label" style={{ minHeight: '2.1rem', display: 'flex', alignItems: 'flex-end', marginBottom: '0.35rem' }}>Kapasitas Carport</label>
                        <SuffixNumberInput
                          value={crudForm.attributes.carport || ''}
                          onChange={(val) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, carport: val } })}
                          suffix="Mobil"
                          compact={true}
                          placeholder="2"
                          ariaLabel="Kapasitas Carport"
                        />
                      </div>
                    </div>

                    <div className="form-grid-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.55rem', alignItems: 'end' }}>
                      <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                        <label className="form-label" style={{ minHeight: '2.1rem', display: 'flex', alignItems: 'flex-end', marginBottom: '0.35rem' }}>Daya Listrik</label>
                        <SuffixNumberInput
                          value={crudForm.attributes.electricity || ''}
                          onChange={(val) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, electricity: val } })}
                          suffix="VA"
                          compact={true}
                          placeholder="2200"
                          ariaLabel="Daya Listrik"
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                        <label className="form-label" style={{ minHeight: '2.1rem', display: 'flex', alignItems: 'flex-end', marginBottom: '0.35rem' }}>Sumber Air</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="PDAM / Sumur Bor"
                          value={crudForm.attributes.water_source || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, water_source: e.target.value } })}
                        />
                      </div>
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Kondisi Perabotan</label>
                      <button
                        type="button"
                        onClick={() => {
                          setCrudDropdownPicker({
                            title: 'Pilih Kondisi Perabotan',
                            icon: Layers,
                            options: [
                              { value: 'Tidak Disebutkan', label: 'Tidak Disebutkan / Tidak Berlaku', desc: 'Cocok untuk tanah kavling atau tidak mencantumkan perabot' },
                              { value: 'Unfurnished (Kosong)', label: 'Unfurnished (Kosong)', desc: 'Unit kosong siap diisi perabot sendiri' },
                              { value: 'Semi-Furnished', label: 'Semi-Furnished', desc: 'Sudah ada beberapa perabot utama (AC, Kitchen Set)' },
                              { value: 'Fully Furnished (Lengkap)', label: 'Fully Furnished (Lengkap)', desc: 'Unit lengkap siap huni / tinggal bawa koper' }
                            ],
                            selectedValue: crudForm.attributes.furnishing || 'Tidak Disebutkan',
                            onSelect: (val: any) => setCrudForm((prev: any) => ({ ...prev, attributes: { ...prev.attributes, furnishing: val } }))
                          });
                        }}
                        className="form-input"
                        style={{
                          minHeight: '44px',
                          padding: '0.52rem 0.85rem',
                          fontSize: '0.85rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.45rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                          color: 'var(--text-primary)',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)'
                        }}
                      >
                        <span style={{ whiteSpace: 'normal', lineHeight: 1.3, textAlign: 'left', overflowWrap: 'break-word', fontWeight: 600, minWidth: 0, flex: 1 }}>
                          {crudForm.attributes.furnishing || 'Tidak Disebutkan'}
                        </span>
                        <ChevronDown size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                      </button>
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Arah Hadap</label>
                      <button
                        type="button"
                        onClick={() => {
                          setCrudDropdownPicker({
                            title: 'Pilih Arah Hadap Bangunan',
                            icon: Compass,
                            options: [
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
                            ],
                            selectedValue: crudForm.attributes.facing || 'Tidak Disebutkan',
                            onSelect: (val: any) => setCrudForm((prev: any) => ({ ...prev, attributes: { ...prev.attributes, facing: val } }))
                          });
                        }}
                        className="form-input"
                        style={{
                          minHeight: '44px',
                          padding: '0.52rem 0.85rem',
                          fontSize: '0.85rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.45rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                          color: 'var(--text-primary)',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)'
                        }}
                      >
                        <span style={{ whiteSpace: 'normal', lineHeight: 1.3, textAlign: 'left', overflowWrap: 'break-word', fontWeight: 600, minWidth: 0, flex: 1 }}>
                          {crudForm.attributes.facing || 'Tidak Disebutkan'}
                        </span>
                        <ChevronDown size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                      </button>
                    </div>

                    <div className="form-group" data-field-key="attr_property_location" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Lokasi / Wilayah Properti *</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: BSD City, Serpong, Tangerang Selatan"
                        value={crudForm.attributes.property_location || ''}
                        onChange={(e) => {
                          setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, property_location: e.target.value } });
                          if (e.target.value.trim()) clearCrudFieldError('attr_property_location');
                        }}
                        style={catalogInvalidInputStyle(crudFieldErrors.attr_property_location)}
                      />
                      <CatalogFieldError message={crudFieldErrors.attr_property_location} />
                    </div>
                  </div>
                )}

                {/* 5b. OTOMOTIF (Global, semua spesifikasi opsional) */}
                {crudForm.product_type === 'automotive' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.65rem' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.45rem', padding: '0.55rem 0.75rem', borderRadius: '0.45rem', backgroundColor: 'rgba(37, 99, 235, 0.08)', border: '1px solid rgba(37, 99, 235, 0.2)', fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                      <Lightbulb size={14} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: '0.1rem' }} />
                      <span>Semua field spesifikasi di bawah bersifat <strong>opsional</strong> — field yang dikosongkan tidak ditampilkan ke pembeli. Detail tambahan dapat ditulis di kolom Deskripsi.</span>
                    </div>

                    {[
                      { key: 'vehicle_type', label: 'Jenis Kendaraan / Unit', placeholder: 'Pilih jenis (opsional)', title: 'Pilih Jenis Kendaraan', icon: Car, options: AUTOMOTIVE_VEHICLE_TYPE_OPTIONS },
                      { key: 'transaction_type', label: 'Tipe Transaksi', placeholder: 'Pilih transaksi (opsional)', title: 'Pilih Tipe Transaksi', icon: ShieldCheck, options: AUTOMOTIVE_TRANSACTION_OPTIONS },
                      { key: 'price_unit', label: 'Satuan Harga', placeholder: 'Harga unit / per hari (opsional)', title: 'Pilih Satuan Harga', icon: Layers, options: AUTOMOTIVE_PRICE_UNIT_OPTIONS },
                      { key: 'rental_scheme', label: 'Skema Sewa', placeholder: 'Lepas kunci / dengan supir (opsional)', title: 'Pilih Skema Sewa', icon: ShieldCheck, options: AUTOMOTIVE_RENTAL_SCHEME_OPTIONS },
                      { key: 'vehicle_condition', label: 'Kondisi Unit', placeholder: 'Pilih kondisi (opsional)', title: 'Pilih Kondisi Unit', icon: CheckCircle, options: AUTOMOTIVE_CONDITION_OPTIONS },
                      { key: 'transmission', label: 'Transmisi', placeholder: 'Pilih transmisi (opsional)', title: 'Pilih Transmisi', icon: Settings2, options: AUTOMOTIVE_TRANSMISSION_OPTIONS },
                      { key: 'fuel_type', label: 'Bahan Bakar / Penggerak', placeholder: 'Pilih bahan bakar (opsional)', title: 'Pilih Bahan Bakar', icon: Fuel, options: AUTOMOTIVE_FUEL_OPTIONS },
                      { key: 'stnk_status', label: 'Status STNK', placeholder: 'Pilih status STNK (opsional)', title: 'Pilih Status STNK', icon: FileCheck2, options: AUTOMOTIVE_STNK_OPTIONS },
                      { key: 'bpkb_status', label: 'Status BPKB', placeholder: 'Pilih status BPKB (opsional)', title: 'Pilih Status BPKB', icon: FileCheck2, options: AUTOMOTIVE_BPKB_OPTIONS },
                    ].map((sel) => (
                      <div key={sel.key} className="form-group" data-field-key={`attr_${sel.key}`} style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>{sel.label} (Opsional)</label>
                        <button
                          type="button"
                          onClick={() => {
                            setCrudDropdownPicker({
                              title: sel.title,
                              icon: sel.icon,
                              options: [
                                { value: '', label: 'Kosongkan / Tidak Ditampilkan' },
                                ...sel.options.map((opt) => ({ value: opt, label: opt })),
                              ],
                              selectedValue: crudForm.attributes[sel.key] || '',
                              onSelect: (val: any) => {
                                setCrudForm((prev: any) => ({ ...prev, attributes: { ...prev.attributes, [sel.key]: val } }));
                                clearCrudFieldError(`attr_${sel.key}`);
                              }
                            });
                          }}
                          className="form-input"
                          style={{
                            minHeight: '44px',
                            padding: '0.52rem 0.85rem',
                            fontSize: '0.85rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            textAlign: 'left',
                            color: crudForm.attributes[sel.key] ? 'var(--text-primary)' : 'var(--text-muted)',
                            cursor: 'pointer'
                          }}
                        >
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {crudForm.attributes[sel.key] || sel.placeholder}
                          </span>
                          <ChevronDown size={16} style={{ opacity: 0.6, flexShrink: 0 }} />
                        </button>
                      </div>
                    ))}

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Merek (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Toyota, Honda, BYD..."
                          value={crudForm.attributes.brand || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, brand: e.target.value } })}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Model / Seri (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Avanza, NMAX..."
                          value={crudForm.attributes.model_name || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, model_name: e.target.value } })}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Varian / Trim (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="1.5 G CVT, ABS..."
                          value={crudForm.attributes.variant_trim || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, variant_trim: e.target.value } })}
                        />
                      </div>
                      <div className="form-group" data-field-key="attr_year" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Tahun (Opsional)</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          className="form-input"
                          placeholder="2022"
                          value={crudForm.attributes.year || ''}
                          onChange={(e) => {
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, year: e.target.value.replace(/\D/g, '').slice(0, 4) } });
                            clearCrudFieldError('attr_year');
                          }}
                          style={catalogInvalidInputStyle(crudFieldErrors.attr_year)}
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_year} />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Warna (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Putih, Hitam..."
                          value={crudForm.attributes.color || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, color: e.target.value } })}
                        />
                      </div>
                      <div className="form-group" data-field-key="attr_mileage_km" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Kilometer (Opsional)</label>
                        <SuffixNumberInput
                          value={crudForm.attributes.mileage_km || ''}
                          onChange={(val) => {
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, mileage_km: val } });
                            clearCrudFieldError('attr_mileage_km');
                          }}
                          placeholder="28500"
                          suffix="km"
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_mileage_km} />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                      <div className="form-group" data-field-key="attr_engine_cc" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Mesin (Opsional)</label>
                        <SuffixNumberInput
                          value={crudForm.attributes.engine_cc || ''}
                          onChange={(val) => {
                            setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, engine_cc: val } });
                            clearCrudFieldError('attr_engine_cc');
                          }}
                          placeholder="1496"
                          suffix="cc"
                        />
                        <CatalogFieldError message={crudFieldErrors.attr_engine_cc} />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Baterai EV (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: 60,48 kWh"
                          value={crudForm.attributes.battery_kwh || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, battery_kwh: e.target.value } })}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Masa Pajak (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: 08/2027"
                          value={crudForm.attributes.tax_expiry || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, tax_expiry: e.target.value } })}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ marginBottom: '0.35rem' }}>Wilayah Plat (Opsional)</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Contoh: B (Jakarta)"
                          value={crudForm.attributes.plate_code || ''}
                          onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, plate_code: e.target.value } })}
                        />
                      </div>
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Lokasi Unit / Showroom (Opsional)</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: Bekasi Barat, Jawa Barat"
                        value={crudForm.attributes.vehicle_location || ''}
                        onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, vehicle_location: e.target.value } })}
                      />
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Riwayat Pemakaian (Opsional)</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: Servis record resmi, bebas tabrak & banjir"
                        value={crudForm.attributes.ownership_history || ''}
                        onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, ownership_history: e.target.value } })}
                      />
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Info Kredit / DP (Opsional)</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: Bisa DP mulai 20%, tenor 1-5 tahun"
                        value={crudForm.attributes.credit_info || ''}
                        onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, credit_info: e.target.value } })}
                      />
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Kelengkapan / Fitur Utama (Opsional)</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: Kunci serep, buku servis, kamera 360"
                        value={crudForm.attributes.facilities || ''}
                        onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, facilities: e.target.value } })}
                      />
                    </div>
                  </div>
                )}

                {/* 6. KULINER & MAKANAN */}
                {crudForm.product_type === 'food' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.65rem' }}>
                    <div className="form-group" data-field-key="attr_halal_status" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Sertifikasi / Status Halal *</label>
                      <button
                        type="button"
                        onClick={() => {
                          setCrudDropdownPicker({
                            title: 'Pilih Sertifikasi / Status Halal',
                            icon: CheckCircle,
                            options: [
                              { value: 'Bersertifikat Halal Resmi (BPJPH / MUI)', label: 'Bersertifikat Halal Resmi (BPJPH / MUI)', desc: 'Telah terverifikasi & terdaftar resmi di BPJPH/MUI' },
                              { value: 'Halal (Bahan Baku Halal & Thayyib)', label: 'Halal (Bahan Baku Halal & Thayyib)', desc: '100% menggunakan bahan baku halal, bebas babi/alkohol, bersih & higienis' },
                              { value: 'Dalam Proses Sertifikasi Halal', label: 'Dalam Proses Sertifikasi Halal', desc: 'Sedang dalam proses audit sertifikasi halal' },
                              { value: 'Non-Halal', label: 'Non-Halal', desc: 'Mengandung bahan non-halal / khusus non-muslim' }
                            ],
                            selectedValue: crudForm.attributes.halal_status || 'Bersertifikat Halal Resmi (BPJPH / MUI)',
                            onSelect: (val: any) => {
                              setCrudForm((prev: any) => ({ ...prev, attributes: { ...prev.attributes, halal_status: val } }));
                              clearCrudFieldError('attr_halal_status');
                            }
                          });
                        }}
                        className="form-input"
                        style={{
                          minHeight: '44px',
                          padding: '0.52rem 0.85rem',
                          fontSize: '0.85rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.45rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                          color: 'var(--text-primary)',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          ...catalogInvalidInputStyle(crudFieldErrors.attr_halal_status)
                        }}
                      >
                        <span style={{ whiteSpace: 'normal', lineHeight: 1.3, textAlign: 'left', overflowWrap: 'break-word', fontWeight: 600, minWidth: 0, flex: 1 }}>
                          {crudForm.attributes.halal_status || 'Bersertifikat Halal Resmi (BPJPH / MUI)'}
                        </span>
                        <ChevronDown size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                      </button>
                      <CatalogFieldError message={crudFieldErrors.attr_halal_status} />
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Pilihan Varian / Level Rasa (Opsional)</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: Original, Pedas Sedang, Ekstra Pedas"
                        value={crudForm.attributes.variant || ''}
                        onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, variant: e.target.value } })}
                      />
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Porsi / Isi Kemasan (Opsional)</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: 1 Porsi / 500 gram / Box isi 10 pcs"
                        value={crudForm.attributes.portion_size || ''}
                        onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, portion_size: e.target.value } })}
                      />
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Estimasi Penyajian / Pre-Order (Opsional)</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: 15 Menit (Siap Saji) / PO 1 Hari"
                        value={crudForm.attributes.prep_time || ''}
                        onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, prep_time: e.target.value } })}
                      />
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Suhu Penyimpanan</label>
                      <button
                        type="button"
                        onClick={() => {
                          setCrudDropdownPicker({
                            title: 'Pilih Suhu Penyimpanan',
                            icon: Utensils,
                            options: [
                              { value: 'Suhu Ruang', label: 'Suhu Ruang (Kering & Sejuk)', desc: 'Simpan pada suhu ruangan sejuk & kering (20-25°C)' },
                              { value: 'Chiller (2°C - 8°C)', label: 'Dingin (Kulkas / Chiller 2-8°C)', desc: 'Wajib simpan di kulkas pendingin agar tetap segar' },
                              { value: 'Freezer (-18°C)', label: 'Beku (Freezer -18°C)', desc: 'Simpan dalam freezer beku untuk masa simpan tahan lama' },
                              { value: 'Hangat', label: 'Hangat (Warmer / Siap Santap)', desc: 'Jaga suhu hangat atau segera santap saat tiba' }
                            ],
                            selectedValue: normalizeStorageTempValue(crudForm.attributes.storage_temp) || 'Suhu Ruang',
                            onSelect: (val: any) => setCrudForm((prev: any) => ({ ...prev, attributes: { ...prev.attributes, storage_temp: val } }))
                          });
                        }}
                        className="form-input"
                        style={{
                          minHeight: '44px',
                          padding: '0.52rem 0.85rem',
                          fontSize: '0.85rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.45rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                          color: 'var(--text-primary)',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)'
                        }}
                      >
                        <span style={{ whiteSpace: 'normal', lineHeight: 1.3, textAlign: 'left', overflowWrap: 'break-word', fontWeight: 600, minWidth: 0, flex: 1 }}>
                          {(() => {
                            const norm = normalizeStorageTempValue(crudForm.attributes.storage_temp) || 'Suhu Ruang';
                            if (norm === 'Suhu Ruang') return 'Suhu Ruang (Kering & Sejuk)';
                            if (norm === 'Chiller (2°C - 8°C)') return 'Dingin (Kulkas / Chiller 2-8°C)';
                            if (norm === 'Freezer (-18°C)') return 'Beku (Freezer -18°C)';
                            if (norm === 'Hangat') return 'Hangat (Warmer / Siap Santap)';
                            return norm;
                          })()}
                        </span>
                        <ChevronDown size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                      </button>
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.35rem' }}>Masa Simpan / Kadaluwarsa (Opsional)</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: 24 Jam Suhu Ruang / 1 Bulan Freezer"
                        value={crudForm.attributes.expired_info || ''}
                        onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, expired_info: e.target.value } })}
                      />
                    </div>
                  </div>
                )}

                {/* 7. TANAMAN (PREMIUM TIDY MOBILE SECTION - SINGLE COLUMN FOR LONG PICKERS) */}
                {crudForm.product_type === 'plant' && (
                  <div style={{
                    marginTop: '0.85rem',
                    marginBottom: '0.5rem',
                    padding: '0.85rem',
                    borderRadius: '0.85rem',
                    backgroundColor: 'rgba(16, 185, 129, 0.04)',
                    border: '1px solid rgba(16, 185, 129, 0.22)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.75rem',
                    boxSizing: 'border-box',
                    width: '100%',
                    maxWidth: '100%'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', paddingBottom: '0.4rem', borderBottom: '1px solid rgba(16, 185, 129, 0.15)' }}>
                      <div style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '0.5rem',
                        backgroundColor: 'rgba(16, 185, 129, 0.15)',
                        color: 'var(--primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <Sprout size={16} />
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                          Spesifikasi &amp; Perawatan Tanaman
                        </h4>
                        <span className="item-hint" style={{ color: 'var(--text-secondary)', display: 'block' }}>
                          Kebutuhan cahaya, penyiraman, media tanam, ukuran, dan legalitas
                        </span>
                      </div>
                    </div>

                    <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.3rem', fontSize: '0.78rem', fontWeight: 700 }}>
                        Nama Ilmiah / Botani (Latin) <span style={{ fontWeight: 400, color: 'var(--text-secondary)', fontSize: '0.72rem' }}>(Opsional)</span>
                      </label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: Monstera deliciosa / Ficus microcarpa"
                        value={crudForm.scientific_name}
                        onChange={(e) => setCrudForm({ ...crudForm, scientific_name: e.target.value })}
                        style={{ height: '44px', fontStyle: 'italic', boxSizing: 'border-box' }}
                      />
                    </div>

                    <div className="form-group" data-field-key="attr_sunlight" style={{ marginBottom: 0, minWidth: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.3rem', fontSize: '0.78rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <Sun size={13} style={{ color: '#f59e0b', flexShrink: 0 }} />
                        <span>Kebutuhan Sinar Matahari *</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setCrudDropdownPicker({
                            title: 'Pilih Kebutuhan Sinar Matahari',
                            icon: Sun,
                            options: [
                              { value: 'Full Sun (Matahari Langsung)', label: 'Full Sun (Matahari Langsung)', desc: 'Butuh 6+ jam sinar matahari langsung per hari' },
                              { value: 'Partial Sun (Teduh Terang)', label: 'Partial Sun (Teduh Terang)', desc: 'Cahaya terang tidak langsung / naungan paranet' },
                              { value: 'Low Light / Indoor (Cahaya Rendah)', label: 'Low Light / Indoor', desc: 'Cocok dalam ruangan dengan pencahayaan minim' },
                              { value: 'Fleksibel (Indoor / Outdoor)', label: 'Fleksibel (Indoor/Outdoor)', desc: 'Bisa beradaptasi di dalam maupun luar ruangan' }
                            ],
                            selectedValue: crudForm.attributes.sunlight || 'Partial Sun (Teduh Terang)',
                            onSelect: (val: any) => {
                              setCrudForm((prev: any) => ({ ...prev, attributes: { ...prev.attributes, sunlight: val } }));
                              clearCrudFieldError('attr_sunlight');
                            }
                          });
                        }}
                        className="form-input"
                        style={{
                          minHeight: '44px',
                          padding: '0.52rem 0.75rem',
                          fontSize: '0.84rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.35rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                          color: 'var(--text-primary)',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          boxSizing: 'border-box',
                          ...catalogInvalidInputStyle(crudFieldErrors.attr_sunlight)
                        }}
                      >
                        <span style={{ whiteSpace: 'normal', lineHeight: 1.3, textAlign: 'left', overflowWrap: 'break-word', fontWeight: 600, minWidth: 0, flex: 1 }}>
                          {crudForm.attributes.sunlight || 'Partial Sun (Teduh Terang)'}
                        </span>
                        <ChevronDown size={15} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                      </button>
                      <CatalogFieldError message={crudFieldErrors.attr_sunlight} />
                    </div>

                    <div className="form-group" data-field-key="attr_watering" style={{ marginBottom: 0, minWidth: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.3rem', fontSize: '0.78rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <Droplets size={13} style={{ color: '#0ea5e9', flexShrink: 0 }} />
                        <span>Kebutuhan Penyiraman *</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setCrudDropdownPicker({
                            title: 'Pilih Kebutuhan Penyiraman',
                            icon: Droplets,
                            options: [
                              { value: 'Banyak (Setiap Hari)', label: 'Banyak (Setiap Hari)', desc: 'Media harus selalu lembab & rutin disiram' },
                              { value: 'Sedang (2-3 Hari Sekali)', label: 'Sedang (2-3 Hari Sekali)', desc: 'Siram saat media tanam mulai agak kering' },
                              { value: 'Sedikit (1-2 Minggu Sekali / Sukulen & Kaktus)', label: 'Sedikit (1-2 Minggu Sekali)', desc: 'Tahan kering, sukulen, kaktus, sansiviera' },
                              { value: 'Khusus / Tanaman Air', label: 'Khusus / Hidroponik & Air', desc: 'Aquascape atau media terendam air' }
                            ],
                            selectedValue: crudForm.attributes.watering || 'Sedang (2-3 Hari Sekali)',
                            onSelect: (val: any) => {
                              setCrudForm((prev: any) => ({ ...prev, attributes: { ...prev.attributes, watering: val } }));
                              clearCrudFieldError('attr_watering');
                            }
                          });
                        }}
                        className="form-input"
                        style={{
                          minHeight: '44px',
                          padding: '0.52rem 0.75rem',
                          fontSize: '0.84rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.35rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                          color: 'var(--text-primary)',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          boxSizing: 'border-box',
                          ...catalogInvalidInputStyle(crudFieldErrors.attr_watering)
                        }}
                      >
                        <span style={{ whiteSpace: 'normal', lineHeight: 1.3, textAlign: 'left', overflowWrap: 'break-word', fontWeight: 600, minWidth: 0, flex: 1 }}>
                          {crudForm.attributes.watering || 'Sedang (2-3 Hari Sekali)'}
                        </span>
                        <ChevronDown size={15} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                      </button>
                      <CatalogFieldError message={crudFieldErrors.attr_watering} />
                    </div>

                    <div className="form-group" data-field-key="attr_planting_medium" style={{ marginBottom: 0, minWidth: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.3rem', fontSize: '0.78rem', fontWeight: 700 }}>
                        Media Tanam *
                      </label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: Sekam Bakar, Pasir Malang, Humus"
                        value={crudForm.attributes.planting_medium || ''}
                        onChange={(e) => {
                          setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, planting_medium: e.target.value } });
                          if (e.target.value.trim()) clearCrudFieldError('attr_planting_medium');
                        }}
                        style={{ height: '44px', fontSize: '0.84rem', padding: '0 0.75rem', boxSizing: 'border-box', ...catalogInvalidInputStyle(crudFieldErrors.attr_planting_medium) }}
                      />
                      <CatalogFieldError message={crudFieldErrors.attr_planting_medium} />
                    </div>

                    <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.3rem', fontSize: '0.78rem', fontWeight: 700 }}>
                        Tinggi Tanaman (Opsional)
                      </label>
                      <MeasuredValueInput
                        value={crudForm.attributes.plant_height || ''}
                        units={PLANT_HEIGHT_UNITS}
                        defaultUnit="cm"
                        allowRange={true}
                        compact={true}
                        placeholder="Contoh: 25-35 atau 1.2"
                        ariaLabel="Tinggi Tanaman"
                        onChange={(nextVal) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, plant_height: nextVal } })}
                      />
                    </div>

                    <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.3rem', fontSize: '0.78rem', fontWeight: 700 }}>
                        Ukuran Pot / Polybag (Opsional)
                      </label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Contoh: Pot D17 / Polybag 20 cm"
                        value={crudForm.attributes.pot_size || ''}
                        onChange={(e) => setCrudForm({ ...crudForm, attributes: { ...crudForm.attributes, pot_size: e.target.value } })}
                        style={{ height: '44px', fontSize: '0.84rem', padding: '0 0.75rem', boxSizing: 'border-box' }}
                      />
                    </div>

                    <div className="form-group" data-field-key="attr_protection_status" style={{ marginBottom: 0, minWidth: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.3rem', fontSize: '0.78rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <ShieldCheck size={13} style={{ color: '#10b981', flexShrink: 0 }} />
                        <span>Status Legalitas Tanaman *</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setCrudDropdownPicker({
                            title: 'Pilih Status Legalitas Tanaman',
                            icon: ShieldCheck,
                            options: [
                              { value: 'Non-Dilindungi (Aman Diperjualbelikan)', label: 'Non-Dilindungi (Aman & Bebas)', desc: 'Tanaman umum bebas izin diperjualbelikan' },
                              { value: 'Hasil Budidaya Nursery', label: 'Hasil Budidaya Nursery Resmi', desc: 'Perbanyakan legal dari kebun/nursery bersertifikat' },
                              { value: 'Dilindungi (Sertifikasi/Izin Khusus)', label: 'Dilindungi (Izin Khusus/CITES)', desc: 'Wajib sertifikasi BKSDA / CITES resmi' }
                            ],
                            selectedValue: crudForm.attributes.protection_status || 'Non-Dilindungi (Aman Diperjualbelikan)',
                            onSelect: (val: any) => {
                              setCrudForm((prev: any) => ({ ...prev, attributes: { ...prev.attributes, protection_status: val } }));
                              clearCrudFieldError('attr_protection_status');
                            }
                          });
                        }}
                        className="form-input"
                        style={{
                          minHeight: '44px',
                          padding: '0.52rem 0.75rem',
                          fontSize: '0.84rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.35rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                          color: 'var(--text-primary)',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          boxSizing: 'border-box',
                          ...catalogInvalidInputStyle(crudFieldErrors.attr_protection_status)
                        }}
                      >
                        <span style={{ whiteSpace: 'normal', lineHeight: 1.3, textAlign: 'left', overflowWrap: 'break-word', fontWeight: 600, minWidth: 0, flex: 1 }}>
                          {crudForm.attributes.protection_status || 'Non-Dilindungi (Aman Diperjualbelikan)'}
                        </span>
                        <ChevronDown size={15} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                      </button>
                      <CatalogFieldError message={crudFieldErrors.attr_protection_status} />
                    </div>

                    <div className="form-group" data-field-key="attr_delivery_condition" style={{ marginBottom: 0, minWidth: 0 }}>
                      <label className="form-label" style={{ marginBottom: '0.3rem', fontSize: '0.78rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <Package size={13} style={{ color: '#8b5cf6', flexShrink: 0 }} />
                        <span>Kondisi Pengiriman Tanaman *</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setCrudDropdownPicker({
                            title: 'Pilih Kondisi Pengiriman Tanaman',
                            icon: Package,
                            options: [
                              { value: 'Kirim Bersama Pot & Media Tanam', label: 'Dengan Pot & Media Tanam', desc: 'Tanaman aman dan siap langsung dipajang' },
                              { value: 'Kirim Bare Root (Tanpa Pot/Media Dikurangi)', label: 'Bare Root (Hemat Ongkir)', desc: 'Akar dibungkus cocopeat lembab rapi' },
                              { value: 'Kirim Polybag', label: 'Polybag (Bibit)', desc: 'Kemasan polybag bibit kebun hemat tempat' },
                              { value: 'Khusus Kurir Instan / Sameday', label: 'Khusus Kurir Instan / Sameday', desc: 'Siap pajang, tanpa risiko rusak di perjalanan' }
                            ],
                            selectedValue: crudForm.attributes.delivery_condition || 'Kirim Bersama Pot & Media Tanam',
                            onSelect: (val: any) => {
                              setCrudForm((prev: any) => ({ ...prev, attributes: { ...prev.attributes, delivery_condition: val } }));
                              clearCrudFieldError('attr_delivery_condition');
                            }
                          });
                        }}
                        className="form-input"
                        style={{
                          minHeight: '44px',
                          padding: '0.52rem 0.75rem',
                          fontSize: '0.84rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.35rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                          color: 'var(--text-primary)',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          boxSizing: 'border-box',
                          ...catalogInvalidInputStyle(crudFieldErrors.attr_delivery_condition)
                        }}
                      >
                        <span style={{ whiteSpace: 'normal', lineHeight: 1.3, textAlign: 'left', overflowWrap: 'break-word', fontWeight: 600, minWidth: 0, flex: 1 }}>
                          {crudForm.attributes.delivery_condition || 'Kirim Bersama Pot & Media Tanam'}
                        </span>
                        <ChevronDown size={15} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                      </button>
                      <CatalogFieldError message={crudFieldErrors.attr_delivery_condition} />
                    </div>
                  </div>
                )}

                {/* Multi-image upload section (Standard 10 Photos) */}
                {(() => {
                  const validCount = crudImages.filter(Boolean).length;
                  return (
                    <div data-field-key="photos" style={{ marginTop: '1.25rem', borderTop: '1px solid var(--border-light)', paddingTop: '1.25rem', marginBottom: '1.25rem' }}>
                      <div style={{ marginBottom: '0.85rem' }}>
                        {/* Header Row: Label & Counter Badge */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.25rem' }}>
                          <label className="form-label" style={{ margin: 0, fontSize: '0.82rem', fontWeight: 800, color: crudFieldErrors.photos ? '#ef4444' : 'var(--text-primary)' }}>
                            {typeConfig.photoLabel}
                          </label>
                          <span style={{
                            flexShrink: 0,
                            whiteSpace: 'nowrap',
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            padding: '0.18rem 0.55rem',
                            borderRadius: '999px',
                            backgroundColor: validCount > 0 ? 'var(--primary-glow)' : 'var(--bg-deep, rgba(0,0,0,0.06))',
                            color: validCount > 0 ? 'var(--primary)' : 'var(--text-secondary)',
                            border: '1px solid var(--border-light)',
                            letterSpacing: '0.02em'
                          }}>
                            {validCount} / {MAX_PRODUCT_PHOTOS} Foto
                          </span>
                        </div>

                        {/* Helper Description */}
                        <small style={{ color: 'var(--text-secondary)', fontSize: '0.69rem', display: 'block', marginBottom: '0.65rem', lineHeight: 1.4 }}>
                          Unggah hingga {MAX_PRODUCT_PHOTOS} foto item. Foto pertama otomatis menjadi foto sampul utama.
                        </small>

                        {/* Mobile Action Buttons: 2 Balanced Touch-Friendly Buttons */}
                        {crudImages.length < MAX_PRODUCT_PHOTOS && (
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.45rem' }}>
                            <label
                              className="btn-secondary"
                              style={{
                                padding: '0.42rem 0.65rem',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                borderRadius: '0.45rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.35rem',
                                cursor: isBatchUploading ? 'not-allowed' : 'pointer',
                                opacity: isBatchUploading ? 0.7 : 1,
                                border: '1px solid var(--border-light)',
                                margin: 0
                              }}
                              title="Pilih dan unggah banyak foto sekaligus"
                            >
                              {isBatchUploading ? (
                                <Loader size={13} className="animate-spin" />
                              ) : (
                                <Upload size={13} />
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
                              style={{
                                minHeight: '44px',
                                padding: '0.5rem 0.75rem',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                borderRadius: '0.45rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.3rem',
                                border: 'none',
                                cursor: 'pointer'
                              }}
                              onClick={() => {
                                setCrudImages([...crudImages, ''])
                                setCrudImageFiles((prev: any) => [...prev, null])
                                setCrudImageFocus?.((prev: string[]) => [...(Array.isArray(prev) ? prev : []), DEFAULT_IMAGE_FOCUS])
                              }}
                            >
                              <Plus size={13} />
                              <span>Tambah Baris</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        {crudImages.map((imgUrl: any, index: any) => {
                          const normalizedFocus = normalizeImageFocus(crudImageFocus?.[index]);
                          const hasPreviewUrl = Boolean(String(imgUrl || '').trim());
                          const isFocusExpanded = expandedFocusIndex === index && hasPreviewUrl;
                          return (
                          <div key={index} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', background: 'var(--card-bg-gradient)', padding: '0.5rem', borderRadius: '0.55rem', border: '1px solid var(--border-light)', width: '100%', maxWidth: '100%', boxSizing: 'border-box', minWidth: 0 }}>
                          <div className="item-photo-row" style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', width: '100%', maxWidth: '100%', boxSizing: 'border-box', minWidth: 0 }}>
                            {/* Role Badge: Sampul vs Nomor Foto */}
                            <div style={{ minWidth: '50px', textAlign: 'center', flexShrink: 0 }}>
                              {index === 0 ? (
                                <span style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.2rem',
                                  fontSize: '0.58rem',
                                  fontWeight: 800,
                                  color: 'var(--primary)',
                                  backgroundColor: 'var(--primary-glow)',
                                  border: '1px solid rgba(16, 185, 129, 0.3)',
                                  padding: '0.12rem 0.3rem',
                                  borderRadius: '0.3rem',
                                  whiteSpace: 'nowrap'
                                }}>
                                  <Star size={9} fill="currentColor" />
                                  <span>Sampul</span>
                                </span>
                              ) : (
                                <span style={{
                                  display: 'inline-block',
                                  fontSize: '0.58rem',
                                  fontWeight: 700,
                                  color: 'var(--text-secondary)',
                                  backgroundColor: 'var(--bg-deep)',
                                  border: '1px solid var(--border-light)',
                                  padding: '0.12rem 0.3rem',
                                  borderRadius: '0.3rem',
                                  whiteSpace: 'nowrap'
                                }}>
                                  #{index + 1}
                                </span>
                              )}
                            </div>

                            {/* Preview Thumbnail */}
                            <div style={{ width: '38px', height: '38px', borderRadius: '0.4rem', overflow: 'hidden', border: '1px solid var(--btn-secondary-border)', background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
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
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1px' }}>
                                  <Image size={13} style={{ color: 'var(--primary)' }} />
                                  <span style={{ fontSize: '0.5rem', color: 'var(--btn-secondary-text)', fontWeight: 700 }}>Foto</span>
                                </div>
                              )}
                              {uploadingIndex === index && (
                                <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                  <Loader className="animate-spin" size={10} style={{ color: 'var(--primary)' }} />
                                </div>
                              )}
                            </div>

                            {/* Input & Upload Controls */}
                            <div style={{ flex: 1, minWidth: 0, display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                              <input
                                type="text"
                                className="form-input"
                                placeholder={`Tautan Foto ${index === 0 ? 'Sampul (Wajib) *' : `${index + 1}`}`}
                                value={imgUrl}
                                onChange={(e) => {
                                  const newImages = [...crudImages]
                                  newImages[index] = e.target.value
                                  setCrudImages(newImages)
                                  if (newImages.some(img => img.trim() !== '')) {
                                    clearCrudFieldError('photos')
                                  }
                                  setCrudImageFiles((prev: any) => {
                                    const next = [...prev]
                                    if (next[index] && crudImages[index]?.startsWith('blob:')) {
                                      try { URL.revokeObjectURL(crudImages[index]); } catch { }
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
                                style={{
                                  height: '36px',
                                  fontSize: '0.78rem',
                                  padding: '0.25rem 0.5rem',
                                  flex: 1,
                                  minWidth: 0,
                                  boxSizing: 'border-box',
                                  ...(index === 0 ? catalogInvalidInputStyle(crudFieldErrors.photos) : undefined)
                                }}
                              />

                              {/* Device File Upload Button */}
                              <label
                                className="btn-secondary"
                                style={{
                                  padding: '0.35rem 0.5rem',
                                  height: '36px',
                                  borderRadius: '0.4rem',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.2rem',
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap',
                                  flexShrink: 0,
                                  background: 'var(--btn-secondary-bg)',
                                  color: 'var(--btn-secondary-text)',
                                  border: '1px solid var(--btn-secondary-border)'
                                }}
                                title="Pilih foto dari perangkat"
                              >
                                <Upload size={12} style={{ color: 'var(--primary)' }} />
                                <span>Pilih</span>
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
                            </div>

                            {/* Delete Row Button */}
                            {crudImages.length > 1 && (
                              <button
                                type="button"
                                className="btn-secondary"
                                style={{
                                  padding: '0.35rem',
                                  color: '#f87171',
                                  backgroundColor: 'rgba(239, 68, 68, 0.12)',
                                  border: '1px solid rgba(239, 68, 68, 0.3)',
                                  height: '36px',
                                  width: '36px',
                                  borderRadius: '0.4rem',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                  cursor: 'pointer'
                                }}
                                title="Hapus Baris Foto"
                                onClick={() => {
                                  if (crudImages[index]?.startsWith('blob:')) {
                                    try { URL.revokeObjectURL(crudImages[index]); } catch { }
                                  }
                                  const newImages = crudImages.filter((_: any, i: any) => i !== index)
                                  setCrudImages(newImages)
                                  setCrudImageFiles((prev: any) => prev.filter((_: any, i: any) => i !== index))
                                  setCrudImageFocus?.((prev: string[]) => Array.isArray(prev) ? prev.filter((_, i) => i !== index) : [DEFAULT_IMAGE_FOCUS])
                                  setExpandedFocusIndex(prev => prev === index ? null : (prev !== null && prev > index ? prev - 1 : prev))
                                }}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                          {hasPreviewUrl && (
                            <button
                              type="button"
                              aria-label={`Atur titik fokus foto ${index + 1}`}
                              onClick={() => setExpandedFocusIndex(isFocusExpanded ? null : index)}
                              style={{
                                width: '100%',
                                minHeight: '44px',
                                padding: '0 0.75rem',
                                borderRadius: '0.45rem',
                                border: isFocusExpanded ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                backgroundColor: isFocusExpanded ? 'var(--primary-glow)' : 'var(--bg-deep)',
                                color: isFocusExpanded ? 'var(--primary)' : 'var(--text-secondary)',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                cursor: 'pointer',
                                boxSizing: 'border-box'
                              }}
                            >
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                                <Crosshair size={14} />
                                <span>{isFocusExpanded ? 'Tutup Pengaturan Fokus' : 'Atur Titik Fokus Foto'}</span>
                              </span>
                              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                {normalizedFocus}
                              </span>
                            </button>
                          )}
                          {isFocusExpanded && (
                            <ImageFocalPointEditor
                              imageUrl={normalizeUploadedUrl(imgUrl)}
                              focus={normalizedFocus}
                              compact={true}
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

                {/* Video Embed Section with Instant Multi-Platform Preview */}
                <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                  <VideoPreviewInput
                    value={crudForm.video_url || ''}
                    onChange={(val: string) => setCrudForm((prev: any) => ({ ...prev, video_url: val }))}
                    label={typeConfig.videoLabel || "Video Showcase / Review (Opsional)"}
                    placeholder={typeConfig.videoPlaceholder || "Tempel link video YouTube, Shorts, TikTok, atau Instagram Reels..."}
                  />
                </div>

                {/* Link Pembelian Marketplace / Platform Freelance (Opsional) - Sembunyikan untuk Properti & Otomotif */}
                {crudForm.product_type !== 'property' && crudForm.product_type !== 'automotive' && (
                  <div style={{ marginTop: '1.25rem', marginBottom: '1rem', borderTop: '1px dashed var(--border-light)', paddingTop: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                      <div>
                        <label className="form-label" style={{ margin: 0, fontSize: '0.82rem', fontWeight: 800 }}>
                          {crudForm.product_type === 'service'
                            ? 'Link Platform Freelance (Opsional)'
                            : (crudForm.product_type === 'food'
                              ? 'Link Pesan-Antar / Online Shop (Opsional)'
                              : 'Link Marketplace (Opsional)')}
                        </label>
                        <small style={{ color: 'var(--text-secondary)', fontSize: '0.7rem', display: 'block' }}>
                          {crudForm.product_type === 'service'
                            ? 'Fastwork, Projects.co.id, Fiverr, Upwork, dll.'
                            : (crudForm.product_type === 'food'
                              ? 'GoFood, GrabFood, ShopeeFood, Tokopedia, dll.'
                              : 'Shopee, Tokopedia, TikTok Shop, dll.')}
                        </small>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const newLinks = [...crudForm.purchase_links, { platform: '', url: '' }]
                          setCrudForm({ ...crudForm, purchase_links: newLinks })
                        }}
                        style={{
                          minHeight: '44px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          padding: '0.45rem 0.75rem',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          backgroundColor: 'rgba(16, 185, 129, 0.1)',
                          color: 'var(--primary)',
                          border: '1px solid rgba(16, 185, 129, 0.25)',
                          borderRadius: '0.45rem',
                          cursor: 'pointer'
                        }}
                      >
                        <Plus size={12} /> Tambah Link
                      </button>
                    </div>

                    {crudForm.purchase_links.length === 0 ? (
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0.5rem 0', fontStyle: 'italic' }}>
                        {crudForm.product_type === 'service'
                          ? 'Belum ada link platform freelance. Klik "+ Tambah Link" jika menyediakan pemesanan via Fastwork, Projects.co.id, dll.'
                          : (crudForm.product_type === 'food'
                            ? 'Belum ada link pesan-antar. Klik "+ Tambah Link" untuk GoFood, GrabFood, ShopeeFood, atau Tokopedia.'
                            : 'Belum ada link marketplace. Klik "+ Tambah Link" jika item ini dijual di marketplace.')}
                      </p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBottom: '0.5rem' }}>
                        {crudForm.purchase_links.map((link: any, index: any) => (
                          <div
                            key={index}
                            style={{
                              padding: '0.75rem',
                              border: '1px solid var(--border-light)',
                              borderRadius: '0.5rem',
                              backgroundColor: 'var(--card-bg-gradient)',
                              position: 'relative'
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                const newLinks = crudForm.purchase_links.filter((_: any, idx: any) => idx !== index)
                                setCrudForm({ ...crudForm, purchase_links: newLinks })
                              }}
                              style={{
                                position: 'absolute',
                                top: '0.4rem',
                                right: '0.4rem',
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
                              <label className="form-label" style={{ fontSize: '0.7rem', marginBottom: '0.2rem' }}>Platform / Toko *</label>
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
                                style={{ fontSize: '0.78rem', height: '36px', ...catalogInvalidInputStyle(crudFieldErrors[`purchase_link_platform_${index}`]) }}
                              />
                              <CatalogFieldError message={crudFieldErrors[`purchase_link_platform_${index}`]} />
                            </div>

                            <div className="form-group" data-field-key={`purchase_link_url_${index}`} style={{ marginBottom: 0 }}>
                              <label className="form-label" style={{ fontSize: '0.7rem', marginBottom: '0.2rem' }}>URL Link Item *</label>
                              <input
                                type="url"
                                className="form-input"
                                placeholder={
                                  crudForm.product_type === 'service'
                                    ? "https://fastwork.id/user/..."
                                    : (crudForm.product_type === 'food'
                                      ? "https://gofood.link/... atau https://tokopedia.com/..."
                                      : "https://shopee.co.id/...")
                                }
                                value={link.url}
                                onChange={(e) => {
                                  const newLinks = [...crudForm.purchase_links]
                                  newLinks[index].url = e.target.value
                                  setCrudForm({ ...crudForm, purchase_links: newLinks })
                                  if (e.target.value.trim()) clearCrudFieldError(`purchase_link_url_${index}`)
                                }}
                                style={{ fontSize: '0.78rem', height: '36px', ...catalogInvalidInputStyle(crudFieldErrors[`purchase_link_url_${index}`]) }}
                              />
                              <CatalogFieldError message={crudFieldErrors[`purchase_link_url_${index}`]} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Opsi Transaksi WhatsApp (Per Produk) */}
                <div style={{ marginTop: '1rem', marginBottom: '1.25rem', borderTop: '1px dashed var(--border-light)', paddingTop: '1.25rem' }}>
                  <div style={{ marginBottom: '0.75rem' }}>
                    <label className="form-label" style={{ margin: 0, fontSize: '0.82rem', fontWeight: 800 }}>
                      {crudForm.product_type === 'property'
                        ? 'Kontak & Janji Survey Properti'
                        : (crudForm.product_type === 'automotive'
                          ? 'Opsi Kontak & Transaksi Otomotif'
                          : (crudForm.product_type === 'service'
                          ? 'Opsi Transaksi & Escrow Layanan'
                          : (crudForm.product_type === 'food'
                            ? 'Opsi Transaksi Pesanan Kuliner'
                            : 'Opsi Transaksi WhatsApp')))}
                    </label>
                    <small style={{ color: 'var(--text-secondary)', fontSize: '0.7rem', display: 'block' }}>
                      {crudForm.product_type === 'property'
                        ? 'Pengunjung akan langsung menghubungi WhatsApp Anda untuk informasi unit & jadwal survey fisik:'
                        : (crudForm.product_type === 'automotive'
                          ? 'Default aktif WA Langsung Penjual. Rekber bersifat opsional dan tidak dicentang secara default:'
                          : (crudForm.product_type === 'service'
                          ? 'Atur ketersediaan Rekber Syariah sebagai penengah escrow aman saat pengerjaan jasa:'
                          : (crudForm.product_type === 'food'
                            ? 'Atur ketersediaan Pesan Antar WA langsung atau Rekber Syariah untuk menu ini:'
                            : 'Atur ketersediaan metode transaksi WA untuk item ini:')))}
                    </small>
                  </div>

                  {/* Smart Tip for Food */}
                  {crudForm.product_type === 'food' && (
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.45rem', padding: '0.55rem 0.75rem', borderRadius: '0.45rem', backgroundColor: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.2)', marginBottom: '0.65rem', fontSize: '0.7rem', color: 'var(--text-secondary)', lineHeight: 1.35 }}>
                      <Lightbulb size={14} style={{ color: '#10b981', flexShrink: 0, marginTop: '0.1rem' }} />
                      <div>
                        <strong>Tips Kuliner:</strong> Untuk makanan siap saji / instan, gunakan <strong>Chat WA Langsung</strong> atau tautan <strong>GoFood/ShopeeFood</strong>. Opsi <strong>Rekber Syariah</strong> disarankan untuk frozen food, snack tahan lama, hampers, atau katering besar.
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    {crudForm.product_type !== 'property' && (
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '0.65rem',
                          padding: '0.75rem 0.85rem',
                          borderRadius: '0.55rem',
                          border: `1px solid ${(crudForm.product_type === 'automotive' ? crudForm.enable_wa_rekber === true : crudForm.enable_wa_rekber !== false) ? 'var(--primary)' : 'var(--border-light)'}`,
                          backgroundColor: (crudForm.product_type === 'automotive' ? crudForm.enable_wa_rekber === true : crudForm.enable_wa_rekber !== false) ? 'var(--primary-glow)' : 'rgba(255,255,255,0.02)',
                          cursor: 'pointer'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={crudForm.product_type === 'automotive' ? crudForm.enable_wa_rekber === true : crudForm.enable_wa_rekber !== false}
                          onChange={(e) => {
                            setCrudForm({ ...crudForm, enable_wa_rekber: e.target.checked });
                            if (inlineStoreWaError) setInlineStoreWaError(null);
                          }}
                          style={{ marginTop: '0.15rem', width: '16px', height: '16px', accentColor: 'var(--primary)', cursor: 'pointer' }}
                        />
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem' }}>
                            <span style={{ fontSize: '0.82rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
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
                                minHeight: '44px',
                                background: 'var(--bg-card)',
                                border: '1px solid var(--border-light)',
                                color: 'var(--primary)',
                                cursor: 'pointer',
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem',
                                padding: '0.25rem 0.6rem',
                                borderRadius: '0.45rem',
                                whiteSpace: 'nowrap'
                              }}
                              title="Pelajari apa itu Rekber Syariah"
                            >
                              <HelpCircle size={11} /> Apa ini?
                            </button>
                          </div>
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.1rem', lineHeight: 1.3 }}>
                            {platformSettings.rekber_enabled === '0' ? (
                              <span style={{ color: '#eab308', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                                <AlertTriangle size={12} style={{ flexShrink: 0 }} />
                                <span>Fitur Rekber Syariah sedang dinonaktifkan secara global oleh Pengelola Platform.</span>
                              </span>
                            ) : crudForm.product_type === 'service'
                              ? `Dana ditahan aman di escrow ${platformSettings.rekber_partner_name || 'Rekber Syariah'} (${getCleanDomain(platformSettings.rekber_website_url)}) sampai pengerjaan tuntas & terverifikasi oleh klien.`
                              : crudForm.product_type === 'food'
                                ? `Gunakan ${platformSettings.rekber_partner_name || 'Rekber Syariah'} untuk pesanan frozen food luar kota, hampers, atau katering besar.`
                                : crudForm.product_type === 'digital'
                                  ? `Proteksi pembayaran aman hingga file atau lisensi digital diterima pembeli secara valid.`
                                  : crudForm.product_type === 'plant'
                                    ? `Proteksi dana pembeli hingga tanaman hias / bibit tiba dalam kondisi segar & sehat.`
                                    : crudForm.product_type === 'fauna'
                                      ? `Proteksi dana pembeli dengan jaminan garansi hidup & kesehatan saat hewan tiba.`
                                      : `Pembeli dapat bertransaksi aman via escrow ${platformSettings.rekber_partner_name || 'Rekber Syariah'} (${getCleanDomain(platformSettings.rekber_website_url)}).`}
                          </span>
                        </div>
                      </label>
                    )}

                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.65rem',
                        padding: '0.75rem 0.85rem',
                        borderRadius: '0.55rem',
                        border: `1px solid ${crudForm.enable_wa_direct !== false ? 'var(--primary)' : 'var(--border-light)'}`,
                        backgroundColor: crudForm.enable_wa_direct !== false ? 'var(--primary-glow)' : 'rgba(255,255,255,0.02)',
                        cursor: 'pointer'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={crudForm.enable_wa_direct !== false}
                        onChange={(e) => {
                          setCrudForm({ ...crudForm, enable_wa_direct: e.target.checked });
                          if (inlineStoreWaError) setInlineStoreWaError(null);
                        }}
                        style={{ marginTop: '0.15rem', width: '16px', height: '16px', accentColor: 'var(--primary)', cursor: 'pointer' }}
                      />
                      <div>
                        <span style={{ fontSize: '0.82rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                          {crudForm.product_type === 'property'
                            ? 'Chat WA (Janji Survey & Konsultasi)'
                            : (crudForm.product_type === 'automotive'
                              ? 'WA Langsung Penjual / Dealer'
                              : (crudForm.product_type === 'service'
                              ? 'Chat WA (Konsultasi & Booking Langsung)'
                              : (crudForm.product_type === 'food'
                                ? 'Chat WA (Pesan Antar / Order Langsung)'
                                : 'Chat WA (Transaksi Langsung)')))}
                        </span>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.1rem', lineHeight: 1.3 }}>
                          {crudForm.product_type === 'property'
                            ? 'Izinkan calon pembeli menghubungi untuk konsultasi properti dan jadwal survey lokasi.'
                            : (crudForm.product_type === 'automotive'
                              ? 'Izinkan calon pembeli chat langsung untuk tanya kondisi unit, nego, atau jadwal cek fisik.'
                              : (crudForm.product_type === 'service'
                              ? 'Izinkan klien langsung berkonsultasi mengenai scope pekerjaan, deadline, & estimasi waktu.'
                              : (crudForm.product_type === 'food'
                                ? 'Izinkan pembeli langsung memesan menu, request porsi/rasa, dan konfirmasi alamat pengiriman.'
                                : 'Izinkan pembeli langsung menghubungi penjual via chat WhatsApp.')))}
                        </span>
                      </div>
                    </label>

                    {/* Destination WhatsApp Contact Selector / Inline Quick Setup */}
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
                            marginTop: '0.65rem',
                            padding: '0.85rem 0.9rem',
                            borderRadius: '0.65rem',
                            backgroundColor: 'rgba(245, 158, 11, 0.09)',
                            border: inlineStoreWaError ? '1.5px solid #ef4444' : '1px solid rgba(245, 158, 11, 0.35)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.55rem'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                              <AlertTriangle size={16} style={{ color: inlineStoreWaError ? '#ef4444' : '#f59e0b', flexShrink: 0, marginTop: '0.1rem' }} />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                  Nomor WhatsApp Toko Belum Diatur
                                </div>
                                <p style={{ fontSize: '0.69rem', color: 'var(--text-secondary)', margin: '0.18rem 0 0 0', lineHeight: 1.4 }}>
                                  Opsi berikut mengarahkan pembeli ke WhatsApp toko: <strong>{activeWALabels.join(' & ')}</strong>. Isi nomor WhatsApp toko di bawah (otomatis tersimpan ke Profil Toko), atau nonaktifkan seluruh opsi WA jika item hanya memakai tautan marketplace.
                                </p>
                              </div>
                            </div>

                            <div>
                              <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.3rem' }}>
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
                                  minHeight: '44px',
                                  padding: '0.55rem 0.8rem',
                                  borderRadius: '0.55rem',
                                  border: inlineStoreWaError ? '1.5px solid #ef4444' : '1px solid var(--border-light)',
                                  backgroundColor: 'var(--bg-deep)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.84rem',
                                  fontVariantNumeric: 'tabular-nums',
                                  letterSpacing: '0.02em',
                                  boxSizing: 'border-box'
                                }}
                              />
                              {previewNormalized && (
                                <div style={{ marginTop: '0.35rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.7rem', fontWeight: 700, color: 'var(--primary)' }}>
                                  <Smartphone size={13} style={{ flexShrink: 0 }} />
                                  <span>Format Publik: {formatPhoneNumber(previewNormalized)}</span>
                                </div>
                              )}
                              {inlineStoreWaError && (
                                <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.7rem', fontWeight: 700, color: '#ef4444', lineHeight: 1.35 }}>
                                  {inlineStoreWaError}
                                </p>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setCrudForm((prev: any) => ({ ...prev, enable_wa_rekber: false, enable_wa_direct: false }));
                                setInlineStoreWaError(null);
                                setCrudError(null);
                              }}
                              style={{
                                width: '100%',
                                minHeight: '40px',
                                padding: '0.45rem 0.75rem',
                                borderRadius: '0.5rem',
                                border: '1px solid var(--border-light)',
                                backgroundColor: 'var(--bg-deep)',
                                color: 'var(--text-primary)',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              <X size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                              <span>Nonaktifkan Semua Opsi WA (Pakai Marketplace Saja)</span>
                            </button>
                          </div>
                        );
                      }

                      if (!hasConfiguredStoreWA && !waActive) {
                        return (
                          <div style={{ marginTop: '0.65rem', padding: '0.65rem 0.8rem', borderRadius: '0.55rem', border: '1px dashed var(--border-light)', fontSize: '0.7rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                            Opsi WhatsApp dimatikan untuk item ini. Pembeli akan diarahkan ke tautan marketplace/platform eksternal yang Anda cantumkan di bawah.
                          </div>
                        );
                      }

                      const currentId = crudForm.whatsapp_contact_id || 'default';
                      const matchedCustom = currentId !== 'default' ? storeWAContacts.find((c: any) => c.id === currentId) : null;
                      const displayTitle = matchedCustom
                        ? `${matchedCustom.label} (${formatPhoneNumber(matchedCustom.number)})`
                        : `[Default] Gunakan Kontak Utama Toko (${storefrontWA.label || 'Utama'} - ${formatPhoneNumber(storefrontWA.number || settings.whatsapp_number || '-')})`;

                      const otherContacts = storeWAContacts.filter((c: any) => c.id !== storefrontWA.id);

                      return (
                        <div style={{ marginTop: '0.65rem', paddingTop: '0.75rem', borderTop: '1px dashed var(--border-light)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                            <label style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.35rem', margin: 0 }}>
                              <MessageCircle size={13} style={{ color: 'var(--primary)' }} />
                              <span>Kontak Tujuan WhatsApp</span>
                            </label>
                            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                              {storeWAContacts.length > 1 ? `${storeWAContacts.length} Kontak Terdaftar` : 'Kontak Toko'}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setCrudDropdownPicker({
                                title: 'Pilih Kontak WhatsApp',
                                icon: MessageCircle,
                                options: [
                                  {
                                    value: 'default',
                                    label: 'Gunakan Kontak Utama Toko',
                                    desc: `${storefrontWA.label || 'WhatsApp Utama'} • ${formatPhoneNumber(storefrontWA.number || settings.whatsapp_number || '-')}`,
                                    badge: 'Default'
                                  },
                                  ...otherContacts.map((c: any) => ({
                                    value: c.id,
                                    label: c.label || 'CS Khusus',
                                    desc: formatPhoneNumber(c.number),
                                    badge: undefined
                                  }))
                                ],
                                selectedValue: currentId,
                                onSelect: (val: any) => setCrudForm((prev: any) => ({ ...prev, whatsapp_contact_id: val }))
                              });
                            }}
                            className="form-input"
                            style={{
                              minHeight: '44px',
                              padding: '0.52rem 0.85rem',
                              fontSize: '0.82rem',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '0.45rem',
                              cursor: 'pointer',
                              textAlign: 'left',
                              color: 'var(--text-primary)',
                              backgroundColor: 'var(--bg-deep)',
                              border: '1px solid var(--border-light)',
                              borderRadius: '0.55rem'
                            }}
                          >
                            <span style={{
                              whiteSpace: 'normal',
                              lineHeight: 1.3,
                              textAlign: 'left',
                              overflowWrap: 'break-word',
                              fontWeight: 600,
                              flex: 1,
                              minWidth: 0
                            }}>
                              {displayTitle}
                            </span>
                            <ChevronDown size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                          </button>
                          <span className="item-hint" style={{ color: 'var(--text-secondary)', display: 'block', marginTop: '0.3rem' }}>
                            Arahkan pertanyaan, pemesanan, dan transaksi item ini ke CS tertentu secara spesifik.
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Unified Single Pengiriman & Ketentuan Packing Field / Garansi / Legalitas (Textarea Section) */}
                <div style={{ marginTop: '1.25rem', borderTop: '1px dashed var(--border-light)', paddingTop: '1.25rem', minWidth: 0, width: '100%', boxSizing: 'border-box' }}>
                  <div className="form-group" style={{ marginBottom: '1.25rem', minWidth: 0, width: '100%' }}>
                    <RichTextarea
                      label={typeConfig.deliveryTermsLabel}
                      rows={3}
                      placeholder={typeConfig.deliveryTermsPlaceholder}
                      value={crudForm.shipping_terms}
                      onChange={(val) => setCrudForm({ ...crudForm, shipping_terms: val })}
                    />
                  </div>

                  {typeConfig.warrantyLabel && (
                    <div className="form-group" style={{ marginBottom: '1.25rem', minWidth: 0, width: '100%' }}>
                      <RichTextarea
                        label={typeConfig.warrantyLabel}
                        rows={3}
                        placeholder={typeConfig.warrantyPlaceholder}
                        value={crudForm.warranty_info}
                        onChange={(val) => setCrudForm({ ...crudForm, warranty_info: val })}
                      />
                    </div>
                  )}

                  <div className="form-group" style={{ marginBottom: '1.25rem', minWidth: 0, width: '100%' }}>
                    <RichTextarea
                      fieldKey="description"
                      label={typeConfig.descLabel}
                      rows={6}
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

                  {/* Status Publikasi / Arsip */}
                  <div style={{ marginTop: '0.75rem', marginBottom: '1.25rem', padding: '0.85rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                    <label className="form-label" style={{ marginBottom: '0.55rem', display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.82rem' }}>
                      <Archive size={14} style={{ color: 'var(--primary)' }} /> Status Publikasi Katalog
                    </label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.65rem',
                          padding: '0.65rem 0.75rem',
                          borderRadius: '0.5rem',
                          border: crudForm.is_active !== false ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: crudForm.is_active !== false ? 'var(--primary-glow)' : 'transparent',
                          cursor: 'pointer'
                        }}
                      >
                        <input
                          type="radio"
                          name="mobile_is_active_status"
                          checked={crudForm.is_active !== false}
                          onChange={() => setCrudForm({ ...crudForm, is_active: true })}
                        />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--text-primary)' }}>Publikasi Aktif</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Tampil di katalog toko & dapat dilihat pembeli</div>
                        </div>
                      </label>
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.65rem',
                          padding: '0.65rem 0.75rem',
                          borderRadius: '0.5rem',
                          border: crudForm.is_active === false ? '1px solid #f59e0b' : '1px solid var(--border-light)',
                          backgroundColor: crudForm.is_active === false ? 'rgba(245, 158, 11, 0.08)' : 'transparent',
                          cursor: 'pointer'
                        }}
                      >
                        <input
                          type="radio"
                          name="mobile_is_active_status"
                          checked={crudForm.is_active === false}
                          onChange={() => setCrudForm({ ...crudForm, is_active: false })}
                        />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--status-warning-text, #92400e)' }}>Arsipkan Sementara</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Sembunyikan dari pembeli (data tersimpan aman)</div>
                        </div>
                      </label>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn-full btn-primary"
                  disabled={crudLoading}
                  style={{ marginTop: '1rem', height: '44px', fontSize: '0.9rem', fontWeight: 'bold' }}
                >
                  {crudLoading ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', justifyContent: 'center' }}>
                      <Loader className="animate-spin" size={16} />
                      <span>{uploadProgressText || 'Menyimpan...'}</span>
                    </span>
                  ) : (crudMode === 'edit' && editingModerationMeta?.status === 'needs_fix' ? 'Simpan & Ajukan Tinjauan Ulang' : 'Simpan Item')}
                </button>
              </form>
            </div>
          </div>
        );
      })()
  );
};

export default MobileProductCrudSheet;
