import { processBatchProductPhotoSelections } from '../../../shared/upload/batchProductPhotos';
import { CATALOG_TYPE_OPTIONS } from '../utils/tabletMerchantAdminHelpers';
import { validateProfileNameField } from '../../../shared/validation/commonFormValidation';
import type React from 'react';
import { DEFAULT_MASTER_CATEGORIES } from '../utils/tabletMerchantAdminHelpers';
import type { ItemCategoryType } from '../utils/tabletMerchantAdminHelpers';
import { COOKIE_SESSION_MARKER, hasClientSessionMarker, markClientSessionActive } from '../../../shared/auth/cookieSession';
import { hasFullProductDetail } from '../../../shared/catalog/catalogMetricsFacets';
import { focusCatalogFieldError, validateCatalogItemForm } from '../../../shared/catalog/itemFormValidation';
import {
  DEFAULT_IMAGE_FOCUS,
  extractProductImageFocusList,
  normalizeImageFocus,
} from '../../../shared/catalog/productFocusAndPromo';
import {
  buildFaunaLegacyWeightSummary,
  composePlantSizeSummary,
  finalizeMeasuredValue,
  hydrateLegacyFaunaMeasurements,
  hydrateLegacyPlantSize,
  normalizeElectricityInput,
  normalizeOptionalCountInput,
  normalizePropertyAreaInput,
  normalizeStorageTempValue,
} from '../../../shared/catalog/measurementHelpers';
import { getItemModerationMeta } from '../../../shared/moderation/itemModerationBadge';
import { isPendingBlobUrl, rollbackUploadedStorageObject, uploadDeferredImageFile } from '../../../shared/upload/deferredImageUpload';
import { focusFieldByKey, validateCreateStoreFields } from '../../../shared/validation/commonFormValidation';
import type { FieldErrors } from '../../../shared/validation/commonFormValidation';
import { isAnyWAChannelActive, normalizeQuickWANumber, saveQuickStoreWhatsApp, validateQuickWANumber } from '../../../shared/whatsapp/quickStoreWhatsApp';
import { writeCachedPublicStoreTheme } from '../../../shared/theme/loadingGateTheme';
import type { CatalogStoreItem } from '../components/StoreChooserModal';
import { isTokenExpired } from '../utils/auth';
import { appendViewParam, broadcastAuthEvent, saveUserActiveSlug, trySilentCookieRefresh } from '../utils/authSync';
import { clearCatalogChooserNotice, hasPendingCatalogChooserNotice } from '../../../shared/store/catalogLifecycleSync';
import { invalidateStoreProfileCache } from '../../../shared/store/storeProfileFetcher';
import { isCatalogChooserRoute } from '../utils/tabletRouteHelpers';
import { getAvailabilityStatusOptions, getItemTypeFormConfig } from '../utils/catalogConfig';
import { createInitialTypeDrafts } from '../utils/catalogDraftBuffer';
import { parseModerationCase } from '../utils/notificationHelpers';

export async function runHandleSaveProduct(e: React.FormEvent, ctx: any) {
  const { categories, clearAllPendingProductPhotos, customClass, fetch, fetchCatalogMetrics, fetchProducts, fetchQuota, getCategoryOptionsForType, getDefaultCategoryForType, inlineStoreWaInputRef, inlineStoreWaNumber, isFreePrice, pendingProductPhotoFilesRef, productCategoryFilter, productForm, productImageFocus, productPage, productPhotos, productSearch, productSortFilter, productStatusFilter, productStockFilter, productTypeFilter, selectedProductId, setInlineStoreWaError, setInlineStoreWaNumber, setIsSelectingProductType, setMasterCategories, setProductFieldErrors, setSaving, setSelectedProductId, setStoreSettings, showCustomClassInput, showToast, storeSlug, storefrontWA, token } = ctx;

    e.preventDefault();
    if (!productForm.product_type) {
      showToast('Silakan pilih tipe item katalog terlebih dahulu', 'error');
      setIsSelectingProductType(true);
      return;
    }

    const validPhotos = productPhotos.map((p: any) => p.trim()).filter(Boolean);
    const effectiveCategoryInput = showCustomClassInput ? customClass.trim() : productForm.class.trim();
    const effectiveConservationStatus = productForm.conservation_status || productForm.attributes?.conservation_status || getAvailabilityStatusOptions((productForm.product_type || 'physical') as ItemCategoryType)[0].value;

    const validation = validateCatalogItemForm({
      productType: productForm.product_type,
      name: productForm.name,
      category: effectiveCategoryInput,
      price: isFreePrice ? 0 : productForm.price,
      compareAtPrice: isFreePrice ? 0 : productForm.compare_at_price,
      isFreePrice,
      minOrder: productForm.min_order,
      conservationStatus: effectiveConservationStatus,
      photoCount: validPhotos.length,
      maxPhotos: 10,
      description: productForm.description,
      habitat: productForm.attributes?.habitat,
      diet: productForm.attributes?.diet,
      purchaseLinks: productForm.purchase_links,
      attributes: productForm.attributes
    });

    if (!validation.valid) {
      setProductFieldErrors(validation.errors);
      showToast(validation.firstMessage || 'Mohon lengkapi kolom wajib yang ditandai merah.', 'error');
      focusCatalogFieldError(validation.firstField, document);
      return;
    }

    setProductFieldErrors({});

    const hasConfiguredStoreWA = Boolean(storefrontWA?.number?.replace(/\D/g, ''));
    const itemNeedsWA = isAnyWAChannelActive(productForm.product_type, productForm.enable_wa_direct, productForm.enable_wa_rekber);
    if (!hasConfiguredStoreWA && itemNeedsWA) {
      const waCheck = validateQuickWANumber(inlineStoreWaNumber);
      if (!waCheck.valid) {
        const msg = waCheck.message || 'Nomor WhatsApp toko wajib diisi terlebih dahulu.';
        setInlineStoreWaError(msg);
        showToast(msg, 'error');
        try {
          inlineStoreWaInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          inlineStoreWaInputRef.current?.focus();
        } catch {}
        return;
      }
    }

    setSaving(true);
    const uploadedKeysToRollback: string[] = [];
    const uploadHeaders: Record<string, string> = storeSlug ? { 'X-Store-Slug': storeSlug } : {};
    const slugQuery = storeSlug ? `&slug=${encodeURIComponent(storeSlug)}` : '';
    try {
      if (!hasConfiguredStoreWA && itemNeedsWA) {
        const waSaveRes = await saveQuickStoreWhatsApp({
          apiBase: '/api',
          token,
          storeSlug,
          rawNumber: inlineStoreWaNumber
        });
        if (!waSaveRes.ok || !waSaveRes.whatsappNumber) {
          const msg = waSaveRes.message || 'Gagal menyimpan nomor WhatsApp toko.';
          setInlineStoreWaError(msg);
          showToast(msg, 'error');
          setSaving(false);
          return;
        }
        setStoreSettings((prev: any) => {
          const next = { ...prev, whatsapp_number: waSaveRes.whatsappNumber! };
          try {
            if (storeSlug) localStorage.setItem(`catavor_store_${storeSlug.toLowerCase()}`, JSON.stringify(next));
            localStorage.setItem('catavor_settings', JSON.stringify(next));
          } catch {}
          return next;
        });
        setInlineStoreWaNumber('');
        setInlineStoreWaError(null);
      }
      const isNew = selectedProductId === 'new';
      const url = isNew ? '/api/products' : `/api/products/${productForm.id}`;
      const method = isNew ? 'POST' : 'PUT';

      const effectiveClass = (showCustomClassInput ? customClass.trim() : productForm.class.trim()) || getDefaultCategoryForType(productForm.product_type);
      
      // Auto register custom category to backend master options if typed directly
      if (showCustomClassInput && customClass.trim()) {
        const pType = (productForm.product_type || 'physical') as ItemCategoryType;
        const existingOpts = getCategoryOptionsForType(pType);
        if (!existingOpts.includes(customClass.trim())) {
          try {
            fetch('/api/stores/add-master-option', {
              method: 'POST',
              headers: {
                'X-Store-Slug': storeSlug,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                field: 'class',
                value: customClass.trim(),
                product_type: pType
              })
            }).then((r: any) => {
              if (!r.ok) return;
              setMasterCategories((prev: any) => {
                const cur = prev[pType] || [];
                return {
                  ...prev,
                  [pType]: Array.from(new Set([...cur, customClass.trim()]))
                };
              });
            }).catch(() => {});
          } catch {}
        }
      }

      const matchedCat = categories.find((c: any) => c.name.toLowerCase() === effectiveClass.toLowerCase());
      const cleanLinks = productForm.purchase_links.filter((link: any) => link.platform.trim() !== '' && link.url.trim() !== '');

      const isFauna = productForm.product_type === 'fauna';
      const isPlant = productForm.product_type === 'plant';
      const shippingTermsLower = (productForm.shipping_terms || productForm.shipping_coverage || '').toLowerCase();
      const isNoShipping = productForm.product_type === 'service'
        || productForm.product_type === 'digital'
        || productForm.product_type === 'property'
        || productForm.product_type === 'automotive'
        || shippingTermsLower.includes('ambil sendiri')
        || shippingTermsLower.includes('pickup only')
        || shippingTermsLower.includes('dine-in')
        || shippingTermsLower.includes('no shipping');
      const isNoMinMax = productForm.product_type === 'service' || productForm.product_type === 'property' || productForm.product_type === 'automotive';
      const minOrderNum = isNoMinMax ? 1 : Math.max(1, parseInt(String(productForm.min_order), 10) || 1);
      const maxOrderParsed = isNoMinMax ? null : (productForm.max_order !== '' && productForm.max_order !== null && productForm.max_order !== undefined ? parseInt(String(productForm.max_order), 10) : null);
      const maxOrderNum = isNoMinMax ? null : ((maxOrderParsed && maxOrderParsed > 0) ? Math.max(minOrderNum, maxOrderParsed) : null);
      const normalizedStock = Number.isFinite(Number(productForm.stock)) ? Math.max(0, Number(productForm.stock)) : 1;
      const effectiveAvailabilityStatus = productForm.conservation_status || productForm.attributes?.conservation_status || getAvailabilityStatusOptions((productForm.product_type || 'physical') as ItemCategoryType)[0].value;

      const resolvedPhotos: string[] = [];
      const resolvedImageFocus: string[] = [];
      for (let i = 0; i < productPhotos.length; i++) {
        const rawPhoto = String(productPhotos[i] || '').trim();
        if (!rawPhoto) continue;
        const resolvedFocus = normalizeImageFocus(productImageFocus?.[i]);
        if (isPendingBlobUrl(rawPhoto)) {
          const pendingFile = pendingProductPhotoFilesRef.current[rawPhoto];
          if (!pendingFile) {
            throw new Error('Berkas pratinjau foto tidak ditemukan, silakan pilih ulang foto tersebut.');
          }
          const uploaded = await uploadDeferredImageFile({
            endpoint: `/api/storage/upload?category=products${slugQuery}`,
            file: pendingFile,
            headers: uploadHeaders,
            extraFields: { category: 'products' },
          });
          if (uploaded.key) uploadedKeysToRollback.push(uploaded.key);
          resolvedPhotos.push(uploaded.url);
          resolvedImageFocus.push(resolvedFocus);
        } else {
          resolvedPhotos.push(rawPhoto);
          resolvedImageFocus.push(resolvedFocus);
        }
      }

      const isProperty = productForm.product_type === 'property';
      const isAutomotive = productForm.product_type === 'automotive';
      const isFood = productForm.product_type === 'food';
      const isDigital = productForm.product_type === 'digital';
      const faunaLength = finalizeMeasuredValue(productForm.attributes?.length || '');
      const faunaWeight = finalizeMeasuredValue(productForm.attributes?.weight || '');
      const faunaWidth = finalizeMeasuredValue(productForm.attributes?.width || '');
      const faunaHeight = finalizeMeasuredValue(productForm.attributes?.height || '');
      const faunaAge = finalizeMeasuredValue(productForm.attributes?.age || '');
      const faunaLifespan = (productForm.attributes?.lifespan || '').trim();
      const faunaNativeRegion = (productForm.attributes?.native_region || '').trim();
      const cleanPlantHeight = finalizeMeasuredValue(productForm.attributes?.plant_height || '');
      const cleanPotSize = (productForm.attributes?.pot_size || '').trim();
      const composedPlantSize = isPlant
        ? (composePlantSizeSummary(cleanPlantHeight, cleanPotSize) || productForm.attributes?.plant_size || '')
        : '';

      const finalPriceNum = isFreePrice ? 0 : Number(productForm.price);
      const parsedCompareAtRaw = !isFreePrice && productForm.compare_at_price !== '' && productForm.compare_at_price !== null && productForm.compare_at_price !== undefined
        ? Number(productForm.compare_at_price)
        : null;
      const effectiveCompareAt = parsedCompareAtRaw && parsedCompareAtRaw > finalPriceNum ? parsedCompareAtRaw : null;

      const payload = {
        name: productForm.name.trim(),
        price: finalPriceNum,
        compare_at_price: effectiveCompareAt,
        is_featured: Boolean(productForm.is_featured),
        stock: normalizedStock,
        class: effectiveClass,
        category_id: productForm.category_id ? Number(productForm.category_id) : (matchedCat ? matchedCat.id : undefined),
        product_type: productForm.product_type,
        scientific_name: (isFauna || isPlant) ? (productForm.scientific_name || productForm.attributes?.scientific_name || undefined) : undefined,
        habitat: isFauna ? (productForm.attributes?.habitat || undefined) : undefined,
        diet: isFauna ? (productForm.attributes?.diet || undefined) : undefined,
        conservation_status: effectiveAvailabilityStatus,
        description: productForm.description,
        image_url: resolvedPhotos[0] || '',
        video_url: productForm.video_url || null,
        is_active: productForm.is_active !== false,
        is_shipping_available: !isNoShipping,
        min_order: minOrderNum,
        max_order: maxOrderNum,
        gallery_images: resolvedPhotos,
        image_focus: resolvedImageFocus,
        attributes: {
          ...productForm.attributes,
          stock: normalizedStock,
          conservation_status: effectiveAvailabilityStatus,
          ...(isFauna ? {
            habitat: productForm.attributes?.habitat || '',
            diet: productForm.attributes?.diet || '',
            native_region: faunaNativeRegion,
            age: faunaAge,
            lifespan: faunaLifespan,
            length: faunaLength,
            weight: faunaWeight,
            width: faunaWidth,
            height: faunaHeight,
          } : {}),
          ...(isPlant ? {
            plant_height: cleanPlantHeight,
            pot_size: cleanPotSize,
            plant_size: composedPlantSize,
          } : {}),
          ...(isProperty ? {
            furnishing: productForm.attributes?.furnishing === 'Tidak Disebutkan' ? '' : (productForm.attributes?.furnishing || ''),
            facing: productForm.attributes?.facing === 'Tidak Disebutkan' ? '' : (productForm.attributes?.facing || ''),
            bedrooms: productForm.attributes?.bedrooms === '' || Number(productForm.attributes?.bedrooms) <= 0 ? '' : Number(productForm.attributes?.bedrooms),
            bathrooms: productForm.attributes?.bathrooms === '' || Number(productForm.attributes?.bathrooms) <= 0 ? '' : Number(productForm.attributes?.bathrooms),
          } : {}),
          ...(isAutomotive ? {
            year: productForm.attributes?.year ? String(productForm.attributes.year).trim() : '',
            mileage_km: productForm.attributes?.mileage_km !== undefined && productForm.attributes?.mileage_km !== null && String(productForm.attributes.mileage_km).trim() !== ''
              ? String(productForm.attributes.mileage_km).replace(/\D/g, '')
              : '',
            engine_cc: productForm.attributes?.engine_cc !== undefined && productForm.attributes?.engine_cc !== null && String(productForm.attributes.engine_cc).trim() !== ''
              ? String(productForm.attributes.engine_cc).replace(/\D/g, '')
              : '',
          } : {}),
          ...(isFood ? {
            storage_temp: normalizeStorageTempValue(productForm.attributes?.storage_temp) || 'Suhu Ruang',
          } : {}),
          ...(isDigital ? {
            file_size: finalizeMeasuredValue(productForm.attributes?.file_size || ''),
          } : {}),
          min_order: minOrderNum,
          max_order: maxOrderNum,
          enable_wa_rekber: productForm.product_type === 'property' ? false : (isAutomotive ? productForm.enable_wa_rekber === true : productForm.enable_wa_rekber !== false),
          enable_wa_direct: productForm.enable_wa_direct !== false,
          whatsapp_contact_id: productForm.whatsapp_contact_id || 'default'
        },
        detailed_info: {
          conservation_status: effectiveAvailabilityStatus,
          native_region: isFauna ? faunaNativeRegion : '',
          age: isFauna ? faunaAge : '',
          lifespan: isFauna ? faunaLifespan : '',
          length: isFauna ? faunaLength : '',
          width: isFauna ? faunaWidth : '',
          height: isFauna ? faunaHeight : '',
          weight: isFauna ? (faunaWeight || buildFaunaLegacyWeightSummary(faunaLength, faunaWeight)) : '',
          shipping_terms: productForm.shipping_terms || '',
          warranty_info: productForm.product_type === 'service'
            ? String(productForm.attributes?.warranty_info || '').trim()
            : (productForm.warranty_info || ''),
          shipping_coverage: productForm.shipping_coverage || productForm.shipping_terms || 'Bisa Kirim se-Indonesia',
          images: resolvedPhotos,
          image_focus: resolvedImageFocus,
          purchase_links: isAutomotive ? [] : cleanLinks,
          enable_wa_rekber: productForm.product_type === 'property' ? false : (isAutomotive ? productForm.enable_wa_rekber === true : productForm.enable_wa_rekber !== false),
          enable_wa_direct: productForm.enable_wa_direct !== false,
          whatsapp_contact_id: productForm.whatsapp_contact_id || 'default'
        }
      };

      const res = await fetch(url, {
        method,
        headers: {
          'X-Store-Slug': storeSlug,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        await res.json().catch(() => null);
        clearAllPendingProductPhotos();
        fetchQuota(true);
        showToast(isNew ? 'Item berhasil ditambahkan!' : 'Perubahan item berhasil disimpan!');
        await fetchProducts(
          productPage,
          productSearch,
          productStatusFilter,
          productCategoryFilter,
          productTypeFilter,
          productSortFilter,
          productStockFilter
        );
        fetchCatalogMetrics();
        setSelectedProductId(null);
        setIsSelectingProductType(false);
        try {
          const url = new URL(window.location.href);
          url.searchParams.delete('action');
          url.searchParams.delete('type');
          url.searchParams.delete('catalog_type');
          window.history.pushState({}, '', url.toString());
        } catch {}
      } else {
        for (const k of uploadedKeysToRollback) {
          await rollbackUploadedStorageObject({ key: k, headers: uploadHeaders, apiBase: '/api' });
        }
        const err = await res.json().catch(() => null);
        showToast(err?.message || 'Gagal menyimpan item', 'error');
      }
    } catch (err: any) {
      for (const k of uploadedKeysToRollback) {
        await rollbackUploadedStorageObject({ key: k, headers: uploadHeaders, apiBase: '/api' });
      }
      showToast(err?.message || 'Terjadi kesalahan sistem saat menyimpan item', 'error');
    } finally {
      setSaving(false);
    }
  
}

export async function runHandleSelectProduct(prod: any, ctx: any) {
  const { activeHydratingProductIdRef, categories, clearAllPendingProductPhotos, fetch, getDefaultCategoryForType, lastPaidPriceRef, setCustomClass, setEditingModerationMeta, setIsFreePrice, setIsSelectingProductType, setProductFieldErrors, setProductForm, setProductImageFocus, setProductPhotos, setSelectedProductId, setShowCustomClassInput, showToast, storeSlug, typeDraftsRef } = ctx;

    const modMeta = getItemModerationMeta(prod?.moderation_status);
    if (modMeta && modMeta.isLocked) {
      showToast(modMeta.bannerDescription, 'error');
      return;
    }
    if (prod?.id && !hasFullProductDetail(prod)) {
      const targetId = Number(prod.id);
      activeHydratingProductIdRef.current = targetId;
      fetch(`/api/products/${targetId}${storeSlug ? `?slug=${encodeURIComponent(storeSlug)}` : ''}`, {
        headers: {
          'X-Store-Slug': storeSlug,
          'Accept': 'application/json'
        }
      })
        .then((res: any) => (res.ok ? res.json() : null))
        .then((json: any) => {
          const fullProd = json?.data || json?.product;
          if (fullProd && activeHydratingProductIdRef.current === targetId) {
            runHandleSelectProduct(fullProd, ctx);
          }
        })
        .catch(() => {});
    } else if (prod?.id) {
      activeHydratingProductIdRef.current = Number(prod.id);
    }
    setEditingModerationMeta(
      prod?.moderation_status && prod.moderation_status !== 'none'
        ? { status: String(prod.moderation_status), reason: String(prod.moderation_reason || '') }
        : null
    );
    setSelectedProductId(prod.id);
    setIsSelectingProductType(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'items');
      url.searchParams.set('action', 'edit');
      url.searchParams.set('id', String(prod.id));
      url.searchParams.set('type', prod.product_type || 'physical');
      url.searchParams.delete('item');
      window.history.replaceState(window.history.state || {}, '', url.toString());
    } catch {}

    let loadedPhotos: string[] = [];
    if (prod.detailed_info?.images && Array.isArray(prod.detailed_info.images) && prod.detailed_info.images.length > 0) {
      loadedPhotos = prod.detailed_info.images.filter(Boolean);
    } else {
      const gImages = (prod.images || []).map((img: any) => img.image_url || img).filter(Boolean);
      loadedPhotos = Array.from(new Set([prod.image_url, ...gImages].filter(Boolean)));
    }
    clearAllPendingProductPhotos();
    if (loadedPhotos.length === 0) loadedPhotos = [''];
    const loadedFocus = extractProductImageFocusList(prod, loadedPhotos.length);
    setProductPhotos(loadedPhotos);
    setProductImageFocus?.(loadedFocus);

    let loadedPurchaseLinks: Array<{ platform: string; url: string }> = [];
    if (prod.detailed_info?.purchase_links && Array.isArray(prod.detailed_info.purchase_links)) {
      loadedPurchaseLinks = prod.detailed_info.purchase_links;
    } else {
      if (prod.detailed_info?.shopee_url) loadedPurchaseLinks.push({ platform: 'Shopee', url: prod.detailed_info.shopee_url });
      if (prod.detailed_info?.tokopedia_url) loadedPurchaseLinks.push({ platform: 'Tokopedia', url: prod.detailed_info.tokopedia_url });
      if (prod.detailed_info?.lazada_url) loadedPurchaseLinks.push({ platform: 'Lazada', url: prod.detailed_info.lazada_url });
      if (prod.detailed_info?.bukalapak_url) loadedPurchaseLinks.push({ platform: 'Bukalapak', url: prod.detailed_info.bukalapak_url });
      if (prod.detailed_info?.custom_shop_url) loadedPurchaseLinks.push({ platform: prod.detailed_info.custom_shop_name || 'Marketplace', url: prod.detailed_info.custom_shop_url });
    }

    let rawAttrs: Record<string, any> = {};
    if (prod.attributes) {
      if (typeof prod.attributes === 'string') {
        try { rawAttrs = JSON.parse(prod.attributes); } catch {}
      } else if (typeof prod.attributes === 'object') {
        rawAttrs = { ...prod.attributes };
      }
    }

    const editProdType = prod.product_type || 'physical';
    const typeConfig = getItemTypeFormConfig(editProdType as ItemCategoryType);
    const resolvedClass = prod.class || prod.category_name || (categories.find((c: any) => String(c.id) === String(prod.category_id))?.name) || getDefaultCategoryForType(editProdType);
    setShowCustomClassInput(false);
    setCustomClass('');
    const prodPrice = Number(prod.price || 0);
    setIsFreePrice(prodPrice === 0);
    lastPaidPriceRef.current = prodPrice > 0 ? prodPrice : 0;
    setProductFieldErrors({});

    const faunaM = hydrateLegacyFaunaMeasurements({ ...prod, attributes: rawAttrs });
    const plantM = hydrateLegacyPlantSize(rawAttrs);
    const rawHabitat = String(prod.habitat || prod.attributes?.habitat || rawAttrs.habitat || '').trim();
    const cleanHabitat = rawHabitat.toLowerCase() === 'general' ? '' : rawHabitat;
    const rawPhysWeight = Number(rawAttrs.weight ?? prod.attributes?.weight ?? 0);
    const resolvedPhysWeightUnit: 'gram' | 'kg' =
      rawAttrs.weight_unit === 'kg' || rawAttrs.weight_unit === 'gram'
        ? rawAttrs.weight_unit
        : (rawPhysWeight >= 1000 && rawPhysWeight % 100 === 0 ? 'kg' : 'gram');

    setProductForm({
      id: prod.id,
      name: prod.name || '',
      price: prod.price || 0,
      compare_at_price: prod.compare_at_price && Number(prod.compare_at_price) > 0 ? Number(prod.compare_at_price) : '',
      is_featured: Boolean(prod.is_featured),
      stock: prod.stock !== undefined ? prod.stock : 1,
      category_id: prod.category_id || '',
      class: resolvedClass,
      product_type: editProdType,
      scientific_name: prod.scientific_name || rawAttrs.scientific_name || '',
      unit: prod.unit || 'Pcs',
      description: prod.description || '',
      image_url: loadedPhotos[0] || prod.image_url || '',
      video_url: prod.video_url || '',
      is_active: prod.is_active !== undefined ? prod.is_active : true,
      is_shipping_available: prod.is_shipping_available !== undefined ? prod.is_shipping_available : true,
      min_order: prod.min_order || 1,
      max_order: prod.max_order || '',
      shipping_terms: prod.detailed_info?.shipping_terms || '',
      warranty_info: prod.detailed_info?.warranty_info || '',
      shipping_coverage: prod.detailed_info?.shipping_coverage || (prod.is_shipping_available ? (typeConfig.deliveryOptions[0] || 'Bisa Kirim se-Indonesia') : 'Ambil Sendiri di Toko (No Shipping)'),
      purchase_links: loadedPurchaseLinks,
      enable_wa_rekber: editProdType === 'property' ? false : ((prod.detailed_info?.enable_wa_rekber !== undefined && prod.detailed_info?.enable_wa_rekber !== null) ? Boolean(prod.detailed_info.enable_wa_rekber) : ((prod.attributes?.enable_wa_rekber !== undefined && prod.attributes?.enable_wa_rekber !== null) ? Boolean(prod.attributes.enable_wa_rekber) : editProdType !== 'automotive')),
      enable_wa_direct: prod.detailed_info?.enable_wa_direct !== undefined ? Boolean(prod.detailed_info.enable_wa_direct) : true,
      whatsapp_contact_id: prod.detailed_info?.whatsapp_contact_id || 'default',
      gallery_images: loadedPhotos.slice(1),
      conservation_status: prod.conservation_status || prod.attributes?.conservation_status || rawAttrs.conservation_status || getAvailabilityStatusOptions(editProdType as ItemCategoryType)[0].value,
      attributes: {
        ...rawAttrs,
        habitat: cleanHabitat,
        diet: prod.diet || prod.attributes?.diet || rawAttrs.diet || '',
        conservation_status: prod.conservation_status || prod.attributes?.conservation_status || rawAttrs.conservation_status || getAvailabilityStatusOptions(editProdType as ItemCategoryType)[0].value,
        native_region: faunaM.native_region,
        age: faunaM.age,
        lifespan: faunaM.lifespan,
        length: faunaM.length,
        width: faunaM.width,
        height: faunaM.height,
        weight: editProdType === 'fauna' ? (faunaM.weight || faunaM.legacyCombinedNote) : (editProdType === 'physical' ? rawPhysWeight : ''),
        weight_unit: resolvedPhysWeightUnit,
        material: rawAttrs.material ?? '',
        length_cm: rawAttrs.length_cm ? String(rawAttrs.length_cm) : '',
        width_cm: rawAttrs.width_cm ? String(rawAttrs.width_cm) : '',
        height_cm: rawAttrs.height_cm ? String(rawAttrs.height_cm) : '',
        plant_height: plantM.plant_height,
        pot_size: plantM.pot_size,
        land_area: normalizePropertyAreaInput(rawAttrs.land_area),
        building_area: normalizePropertyAreaInput(rawAttrs.building_area),
        bedrooms: normalizeOptionalCountInput(rawAttrs.bedrooms),
        bathrooms: normalizeOptionalCountInput(rawAttrs.bathrooms),
        floors: normalizeOptionalCountInput(rawAttrs.floors),
        carport: normalizeOptionalCountInput(rawAttrs.carport),
        electricity: normalizeElectricityInput(rawAttrs.electricity),
        water_source: rawAttrs.water_source ?? '',
        furnishing: rawAttrs.furnishing || 'Tidak Disebutkan',
        facing: rawAttrs.facing || 'Tidak Disebutkan',
        storage_temp: normalizeStorageTempValue(rawAttrs.storage_temp) || 'Suhu Ruang',
        service_location: rawAttrs.service_location ?? '',
        service_area: rawAttrs.service_area ?? rawAttrs.service_coverage ?? '',
        price_unit: rawAttrs.price_unit ?? '',
        service_hours: rawAttrs.service_hours ?? '',
        response_time: rawAttrs.response_time ?? '',
        service_notes: rawAttrs.service_notes ?? '',
        rental_scheme: rawAttrs.rental_scheme ?? '',
        warranty_info: rawAttrs.warranty_info ?? prod.detailed_info?.warranty_info ?? ''
      }
    });

    typeDraftsRef.current = createInitialTypeDrafts(
      editProdType as ItemCategoryType,
      resolvedClass,
      rawAttrs,
      prod.detailed_info?.shipping_coverage || (prod.is_shipping_available ? (typeConfig.deliveryOptions[0] || 'Bisa Kirim se-Indonesia') : 'Ambil Sendiri di Toko (No Shipping)'),
      prod.conservation_status || prod.attributes?.conservation_status || rawAttrs.conservation_status || getAvailabilityStatusOptions(editProdType as ItemCategoryType)[0].value
    );
  
}

export async function runHandleChangePassword(e: React.FormEvent | undefined, ctx: any) {
  const { adminUser, currentUser, fetch, getHeaders, hasCustomPassword, onTokenUpdate, passwordForm, profileName, profileOtpCode, profilePasswordMode, setAdminUser, setBackupPasswordError, setBackupPasswordSuccess, setHasCustomPassword, setMfaStepUpAction, setPasswordFieldErrors, setPasswordForm, setProfileOtpCode, setProfileOtpError, setProfileOtpSent, setProfileOtpSuccess, setProfilePasswordMode, setSaving, setShowConfirmPassword, setShowNewPassword, setShowOldPassword, showToast } = ctx;

    if (e) e.preventDefault();
    const newPass = passwordForm.new_password.trim();
    const confirmPass = passwordForm.confirm_password.trim();
    const oldPass = passwordForm.old_password.trim();
    const nextPassErrs: FieldErrors<'old_password' | 'otp' | 'new_password' | 'confirm_password'> = {};

    if (hasCustomPassword) {
      if (profilePasswordMode === 'standard' && !oldPass) {
        nextPassErrs.old_password = 'Kata sandi saat ini wajib diisi.';
      }
      if (profilePasswordMode === 'otp' && (!profileOtpCode || profileOtpCode.trim().length !== 6)) {
        nextPassErrs.otp = 'Kode verifikasi OTP harus berjumlah 6 digit angka.';
        setProfileOtpError(nextPassErrs.otp);
      }
    }

    if ([...newPass].length < 10) {
      nextPassErrs.new_password = 'Kata sandi baru minimal 10 karakter.';
    } else if (new TextEncoder().encode(newPass).length > 72) {
      nextPassErrs.new_password = 'Kata sandi baru maksimal 72 karakter/byte.';
    } else if ([...newPass].length < 15) {
      const hasLetter = /[a-zA-Z]/.test(newPass);
      const hasNumberOrSymbol = /[0-9]/.test(newPass) || /[^a-zA-Z0-9\s]/.test(newPass);
      if (!hasLetter || !hasNumberOrSymbol) {
        nextPassErrs.new_password = 'Kata sandi 10-14 karakter harus mengombinasikan huruf dengan angka atau simbol.';
      }
    } else if (hasCustomPassword && profilePasswordMode === 'standard' && oldPass && newPass === oldPass) {
      nextPassErrs.new_password = 'Kata sandi baru tidak boleh sama dengan kata sandi saat ini.';
    }

    if (!confirmPass) {
      nextPassErrs.confirm_password = 'Konfirmasi kata sandi wajib diisi.';
    } else if (newPass && newPass !== confirmPass) {
      nextPassErrs.confirm_password = 'Konfirmasi kata sandi tidak cocok.';
    }

    const order: Array<'old_password' | 'otp' | 'new_password' | 'confirm_password'> = ['old_password', 'otp', 'new_password', 'confirm_password'];
    const firstErrKey = order.find((k) => Boolean(nextPassErrs[k]));
    if (firstErrKey) {
      const firstMsg = nextPassErrs[firstErrKey]!;
      setPasswordFieldErrors(nextPassErrs);
      setBackupPasswordError(firstMsg);
      focusFieldByKey(`pwd_${firstErrKey}`, document);
      showToast(firstMsg, 'error');
      return;
    }
    const googleReauthToken = String(ctx.googleReauthToken || '').trim();
    if (!hasCustomPassword && !googleReauthToken) {
      const msg = 'Verifikasi ulang akun Google wajib diselesaikan sebelum menyetel kata sandi cadangan pertama.';
      setBackupPasswordError(msg);
      showToast(msg, 'error');
      return { ok: false, reauthRequired: true };
    }
    setPasswordFieldErrors({});

    setSaving(true);
    setBackupPasswordError(null);
    setBackupPasswordSuccess(null);
    setProfileOtpError(null);
    setProfileOtpSuccess(null);
    try {
      const payload: any = {
        name: profileName || adminUser?.name || currentUser?.name || 'Admin Toko',
        password: newPass,
        confirm_password: confirmPass
      };
      if (hasCustomPassword) {
        if (profilePasswordMode === 'otp') {
          payload.otp = profileOtpCode.trim();
        } else {
          payload.current_password = oldPass;
        }
      } else if (googleReauthToken) {
        payload.google_reauth_token = googleReauthToken;
      }
      const applyTabletPasswordSuccess = (data: any) => {
        if (!data.mfa_required && !data.mfa_setup_required) {
          markClientSessionActive();
          onTokenUpdate?.(COOKIE_SESSION_MARKER);
        }
        try {
          const saved = localStorage.getItem('catavor_user');
          const userObj = saved ? JSON.parse(saved) : {};
          const merged = { ...userObj, ...data.user, has_custom_password: true, is_password_changed: true };
          localStorage.setItem('catavor_user', JSON.stringify(merged));
          setAdminUser(merged);
        } catch {
          // ignore
        }
        setHasCustomPassword(true);
        setPasswordForm({ old_password: '', new_password: '', confirm_password: '' });
        setShowOldPassword(false);
        setShowNewPassword(false);
        setShowConfirmPassword(false);
        setProfileOtpCode('');
        setProfileOtpSent(false);
        setProfilePasswordMode('standard');
        const successMsg = profilePasswordMode === 'otp'
          ? 'Kata sandi akun berhasil diperbarui via verifikasi OTP email!'
          : (hasCustomPassword ? 'Kata sandi akun berhasil diperbarui!' : 'Kata sandi akun cadangan berhasil disimpan!');
        setBackupPasswordSuccess(successMsg);
        showToast(successMsg, 'success');
      };

      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        applyTabletPasswordSuccess(data);
        return { ok: true };
      } else if (res.status === 428 && data.code === 'MFA_STEP_UP_REQUIRED') {
        setMfaStepUpAction({
          email: adminUser?.email || currentUser?.email || 'akun Anda',
          execute: async (mfaCode: any, factorType: any) => {
            const stepRes = await fetch('/api/profile', {
              method: 'POST',
              headers: getHeaders(),
              body: JSON.stringify({ ...payload, mfa_code: mfaCode, factor_type: factorType })
            });
            const stepData = await stepRes.json();
            if (!stepRes.ok || !stepData.success) {
              throw new Error(stepData.message || 'Verifikasi faktor kedua gagal.');
            }
            setMfaStepUpAction(null);
            applyTabletPasswordSuccess(stepData);
          }
        });
        return { ok: false };
      } else if (res.status === 401 && data.code === 'REAUTH_REQUIRED') {
        const errMsg = data.message || 'Sesi Google kedaluwarsa. Silakan verifikasi ulang dengan Google.';
        setBackupPasswordError(errMsg);
        showToast(errMsg, 'error');
        return { ok: false, reauthRequired: true };
      } else {
        const errMsg = data.message || 'Gagal menyimpan kata sandi';
        setBackupPasswordError(errMsg);
        if (profilePasswordMode === 'otp') {
          setProfileOtpError(errMsg);
        }
        showToast(errMsg, 'error');
        return { ok: false };
      }
    } catch {
      const netErr = 'Terjadi kesalahan sistem saat menghubungi server';
      setBackupPasswordError(netErr);
      if (profilePasswordMode === 'otp') {
        setProfileOtpError(netErr);
      }
      showToast(netErr, 'error');
    } finally {
      setSaving(false);
    }
  
}

export async function runHandleSwitchStore(targetStore: CatalogStoreItem, ctx: any) {
  const { currentUser, handleCloseStoreChooserModal, onThemeChange, onTokenUpdate, onUnauthorized, setSwitchingSlug, setUserStores, showToast, storeChooserComplianceAlert, storeSlug, token } = ctx;

    const onChooserPath = typeof window !== 'undefined' && isCatalogChooserRoute(window.location.pathname);
    if (
      !targetStore.slug ||
      (storeSlug &&
        targetStore.slug.toLowerCase() === storeSlug.toLowerCase() &&
        !onChooserPath &&
        !hasPendingCatalogChooserNotice() &&
        !storeChooserComplianceAlert)
    ) {
      handleCloseStoreChooserModal();
      return;
    }
    let activeAuthToken = (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : null) || token;
    if (!activeAuthToken || isTokenExpired(activeAuthToken)) {
      const refreshed = await trySilentCookieRefresh();
      if (refreshed) {
        activeAuthToken = refreshed;
        onTokenUpdate?.(refreshed);
      }
    }
    if (!activeAuthToken) {
      onUnauthorized?.('Sesi Anda telah berakhir demi keamanan. Silakan login kembali.');
      return;
    }

    let navigating = false;
    setSwitchingSlug(targetStore.slug);
    try {
      const performSwitch = () => window.fetch('/api/user/stores/switch', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ slug: targetStore.slug, store_slug: targetStore.slug })
      });

      let res = await performSwitch();
      if (res.status === 401) {
        const refreshed = await trySilentCookieRefresh();
        if (refreshed) {
          activeAuthToken = refreshed;
          onTokenUpdate?.(refreshed);
          res = await performSwitch();
        }
      }

      const swData = await res.json().catch(() => ({}));
      if (res.ok && swData?.success) {
        clearCatalogChooserNotice();
        invalidateStoreProfileCache();
        if (swData?.token) {
          markClientSessionActive();
          onTokenUpdate?.(COOKIE_SESSION_MARKER);
        }
        if (swData?.user) {
          try { localStorage.setItem('catavor_user', JSON.stringify(swData.user)); } catch {}
        } else if (currentUser) {
          try {
            localStorage.setItem('catavor_user', JSON.stringify({
              ...currentUser,
              store_slug: swData?.active_store?.slug || targetStore.slug,
              store_title: swData?.active_store?.store_title || targetStore.store_title || currentUser.store_title,
              store_theme: swData?.active_store?.store_theme || targetStore.store_theme || currentUser.store_theme,
              store_plan: swData?.active_store?.plan || targetStore.plan || currentUser.store_plan,
              payment_status: swData?.active_store?.payment_status || currentUser.payment_status,
            }));
          } catch {}
        }
        if (Array.isArray(swData?.stores)) {
          try { localStorage.setItem('catavor_stores', JSON.stringify(swData.stores)); } catch {}
          setUserStores(swData.stores);
        }
        const resolvedUserId = swData?.user?.id || currentUser?.id;
        if (resolvedUserId) {
          saveUserActiveSlug(resolvedUserId, targetStore.slug);
        } else {
          try { sessionStorage.setItem('catavor_active_slug_selected', targetStore.slug); } catch {}
          try { localStorage.setItem('catavor_active_slug', targetStore.slug); } catch {}
        }
        if (targetStore.store_theme && onThemeChange) {
          onThemeChange(targetStore.store_theme);
        }
        broadcastAuthEvent({
          type: 'STORE_CHANGED',
          userId: resolvedUserId || '0',
          slug: targetStore.slug,
          token: COOKIE_SESSION_MARKER
        });
        // Replace the chooser history entry. Closing it first triggers history.back() and cancels the pending navigation.
        window.location.replace(appendViewParam(`/${targetStore.slug}/admin`));
        navigating = true;
      } else if (res.status === 401) {
        onUnauthorized?.(swData?.message || 'Sesi Anda telah berakhir demi keamanan. Silakan login kembali.');
      } else {
        showToast(swData?.message || 'Gagal beralih profil katalog.', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan koneksi saat beralih profil katalog.', 'error');
    } finally {
      if (!navigating) setSwitchingSlug(null);
    }
  
}

export async function runHandleSyncOrder(orderId: number | string, ctx: any) {
  const { applyTabletQuotaSnapshot, fetch, fetchNotifications, fetchQuota, fetchSubscriptionOrders, fetchUserStores, selectedTabletOrder, setSelectedTabletOrder, setSyncingOrderId, setTabletSyncFeedback, showToast, storeSlug } = ctx;

    setSyncingOrderId(orderId);
    setTabletSyncFeedback(null);
    try {
      const res = await fetch(`/api/subscription/orders/${encodeURIComponent(String(orderId))}/sync`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          ...(storeSlug ? { 'X-Store-Slug': storeSlug } : {})
        }
      });
      const data = await res.json().catch(() => ({}));
      const updatedOrd = data.order || data.data;
      if (updatedOrd && selectedTabletOrder && String(selectedTabletOrder.id) === String(orderId)) {
        setSelectedTabletOrder((prev: any) => (prev ? { ...prev, ...updatedOrd } : prev));
      }
      if (res.ok && data.success) {
        const msg = data.message || 'Status pesanan berhasil disinkronkan';
        const syncedSt = String(updatedOrd?.payment_status || data.remote_status || '').toLowerCase();
        const isPaid = syncedSt === 'paid';
        const isSessionRecovered = data.sync_action === 'session_created';
        const isFailed = syncedSt === 'failed';
        const isExpired = syncedSt === 'expired';
        const isCancelled = syncedSt === 'cancelled' || syncedSt === 'canceled';
        setTabletSyncFeedback({
          orderId,
          tone: isPaid || isSessionRecovered ? 'success' : isFailed ? 'error' : (isExpired || isCancelled) ? 'warning' : 'info',
          title: isPaid
            ? (data.plan_name ? `Pembayaran Selesai — Paket ${data.plan_name} Aktif` : 'Pembayaran Terverifikasi Lunas')
            : isSessionRecovered
              ? 'Sesi Pembayaran Aulaa Diterbitkan'
              : isExpired
                ? 'Tagihan Telah Kedaluwarsa'
                : isFailed
                  ? 'Pembayaran Gagal di Gateway'
                  : isCancelled
                    ? 'Tagihan Dibatalkan'
                    : 'Hasil Sinkronisasi Gateway Aulaa',
          message: msg,
          paymentUrl: (!isPaid && !isFailed && !isExpired && !isCancelled) ? (data.payment_url || updatedOrd?.gateway_payment_link || undefined) : undefined
        });
        showToast(msg, isPaid || isSessionRecovered ? 'success' : isFailed ? 'error' : 'info');
        if (data.quota) {
          applyTabletQuotaSnapshot(data.quota);
        }
        fetchQuota(true);
        fetchUserStores(true);
        fetchSubscriptionOrders();
        if (isPaid || isExpired || isFailed || isCancelled) fetchNotifications();
      } else {
        const errMsg = data.message || 'Gagal menyinkronkan status pesanan';
        setTabletSyncFeedback({
          orderId,
          tone: data.code === 'GATEWAY_SESSION_UNINITIALIZED' ? 'warning' : 'error',
          title: data.code === 'GATEWAY_SESSION_UNINITIALIZED'
            ? 'Sesi Pembayaran Gateway Belum Terbentuk'
            : 'Sinkronisasi Gateway Gagal',
          message: errMsg
        });
        showToast(errMsg, 'error');
      }
    } catch {
      const errMsg = 'Gagal menghubungi server sinkronisasi';
      setTabletSyncFeedback({
        orderId,
        tone: 'error',
        title: 'Koneksi Sinkronisasi Terputus',
        message: errMsg
      });
      showToast(errMsg, 'error');
    } finally {
      setSyncingOrderId(null);
    }
  
}

export async function runHandleOpenFixItemFromNotif(item: any, ctx: any) {
  const { fetch, getHeaders, handleMarkNotifRead, products, setActiveTab, setProductSearch, showToast, storeSlug } = ctx;

    try {
      handleMarkNotifRead(item.id);
      const modCase = parseModerationCase(item);
      let targetName = modCase.targetName;
      let targetItemId: number | null = null;
      if (item.action_url) {
        try {
          const u = new URL(item.action_url.startsWith('http') ? item.action_url : `http://localhost/${item.action_url.replace(/^\//, '')}`);
          if (!targetName) targetName = u.searchParams.get('target_name') || '';
          const rawId = u.searchParams.get('edit') || u.searchParams.get('item') || u.searchParams.get('id') || u.searchParams.get('item_id');
          if (rawId) {
            const parsedId = parseInt(rawId, 10);
            if (!isNaN(parsedId) && parsedId > 0) targetItemId = parsedId;
          }
        } catch {}
      }
      if (!targetItemId && (item.item_id || item.itemId || item.product_id || item.fauna_id)) {
        const fallbackId = Number(item.item_id || item.itemId || item.product_id || item.fauna_id);
        if (!isNaN(fallbackId) && fallbackId > 0) targetItemId = fallbackId;
      }

      let matchedProd = products.find((p: any) =>
        (targetItemId !== null && Number(p.id) === targetItemId) ||
        (targetName && (p.name || '').toLowerCase().trim() === targetName.toLowerCase().trim())
      );

      if (!matchedProd && targetItemId !== null) {
        const resById = await fetch(`/api/products/${targetItemId}?slug=${encodeURIComponent(storeSlug)}`, {
          headers: getHeaders()
        });
        if (resById.ok) {
          const jsonById = await resById.json();
          if (jsonById?.success && jsonById?.data?.id) {
            matchedProd = jsonById.data;
          }
        }
      }

      if (!matchedProd && targetName) {
        const res = await fetch(`/api/products?search=${encodeURIComponent(targetName)}&status=all&limit=10&slug=${encodeURIComponent(storeSlug)}`, {
          headers: getHeaders()
        });
        if (res.ok) {
          const json = await res.json();
          const items = Array.isArray(json.data) ? json.data : [];
          matchedProd = items.find((p: any) =>
            (targetItemId !== null && Number(p.id) === targetItemId) ||
            (p.name || '').toLowerCase().trim() === targetName.toLowerCase().trim()
          );
        }
      }

      setActiveTab('items');
      if (matchedProd) {
        runHandleSelectProduct(matchedProd, ctx);
        showToast(`Membuka formulir perbaikan item "${matchedProd.name}"`);
      } else {
        if (targetName) setProductSearch(targetName);
        showToast('Beralih ke inventaris produk. Silakan pilih item untuk diperbaiki.');
      }
    } catch {
      setActiveTab('items');
    }
  
}

export async function runHandleCreateStoreSubmit(e: React.FormEvent, ctx: any) {
  const { createStoreForm, createStoreSlugStatus, currentUser, fetch, onTokenUpdate, setCreateStoreError, setCreateStoreFieldErrors, setCreateStoreLoading, setShowCreateStoreModal, setShowStoreChooserModal, setUserStores, showToast } = ctx;

    e.preventDefault();
    const validation = validateCreateStoreFields({
      storeName: createStoreForm.store_name,
      storeSlug: createStoreForm.store_slug,
      whatsappNumber: createStoreForm.whatsapp_number || '',
      slugUnavailable: Boolean(createStoreSlugStatus && !createStoreSlugStatus.available),
      slugMessage: createStoreSlugStatus?.message,
    });
    if (!validation.valid) {
      setCreateStoreFieldErrors(validation.errors);
      setCreateStoreError(null);
      if (validation.firstErrorKey) {
        focusFieldByKey(`create_store_${validation.firstErrorKey}`, document);
      }
      return;
    }
    setCreateStoreFieldErrors({});
    setCreateStoreLoading(true);
    setCreateStoreError(null);
    try {
      const normalizedWA = normalizeQuickWANumber(createStoreForm.whatsapp_number || '');
      const res = await fetch('/api/user/stores/create', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          ...createStoreForm,
          whatsapp_number: normalizedWA,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta',
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        clearCatalogChooserNotice();
        invalidateStoreProfileCache();
        if (!data.mfa_required && !data.mfa_setup_required) {
          markClientSessionActive();
          onTokenUpdate?.(COOKIE_SESSION_MARKER);
        }
        if (data.user) {
          try { localStorage.setItem('catavor_user', JSON.stringify(data.user)); } catch {}
        }
        if (data.stores) {
          try { localStorage.setItem('catavor_stores', JSON.stringify(data.stores)); } catch {}
          setUserStores(data.stores);
        }
        const newSlug = data.store?.slug || createStoreForm.store_slug;
        const resolvedUserId = data.user?.id || currentUser?.id;
        if (newSlug) {
          if (resolvedUserId) {
            saveUserActiveSlug(resolvedUserId, newSlug);
          } else {
            try { sessionStorage.setItem('catavor_active_slug_selected', newSlug); } catch {}
            try { localStorage.setItem('catavor_active_slug', newSlug); } catch {}
          }
          broadcastAuthEvent({ type: 'STORE_CHANGED', userId: resolvedUserId || '0', slug: newSlug, token: COOKIE_SESSION_MARKER });
        }
        setShowCreateStoreModal(false);
        setShowStoreChooserModal(false);
        showToast('Profil katalog baru berhasil dibuat!', 'success');
        window.location.href = appendViewParam(`/${newSlug}/admin`);
      } else {
        if (data?.field_errors && typeof data.field_errors === 'object') {
          setCreateStoreFieldErrors(data.field_errors);
          const firstServerKey = Object.keys(data.field_errors)[0];
          if (firstServerKey) {
            focusFieldByKey(`create_store_${firstServerKey}`, document);
          }
        }
        setCreateStoreError(data?.message || 'Gagal membuat profil katalog baru.');
      }
    } catch {
      setCreateStoreError('Koneksi terputus saat membuat katalog baru.');
    } finally {
      setCreateStoreLoading(false);
    }
  
}

export async function runHandleRenameMasterOption(oldValue: string, newValue: string, productType: ItemCategoryType, ctx: any) {
  const { fetch, fetchProducts, fetchStoreProfile, productCategoryFilter, productPage, productSearch, productSortFilter, productStatusFilter, productStockFilter, productTypeFilter, setMasterCategories, setRenameMasterModalData, setSaving, showToast, storeSlug } = ctx;

    if ((DEFAULT_MASTER_CATEGORIES[productType] || []).includes(oldValue)) {
      showToast(`Kategori "${oldValue}" adalah standar bawaan sistem dan tidak dapat diubah namanya.`, 'error');
      setRenameMasterModalData(null);
      return;
    }

    const trimmed = newValue.trim();
    if (!trimmed) {
      showToast('Nama kategori tidak boleh kosong.', 'error');
      return;
    }
    if (trimmed === oldValue) {
      setRenameMasterModalData(null);
      return;
    }

    const isAlreadyDefault = (DEFAULT_MASTER_CATEGORIES[productType] || []).some(
      c => c.toLowerCase() === trimmed.toLowerCase()
    );
    if (isAlreadyDefault) {
      showToast(`Kategori "${trimmed}" sudah merupakan standar bawaan sistem.`, 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/stores/rename-master-option', {
        method: 'POST',
        headers: {
          'X-Store-Slug': storeSlug,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          field: 'class',
          old_value: oldValue,
          new_value: trimmed,
          product_type: productType
        })
      });
      let data: any = {};
      try { data = await res.json(); } catch {}
      if (res.ok && data.success) {
        showToast('Nama kategori berhasil diubah dan disinkronkan!');
        setRenameMasterModalData(null);
        setMasterCategories((prev: any) => {
          const cur = prev[productType] || [];
          return {
            ...prev,
            [productType]: cur.map((c: any) => c === oldValue ? trimmed : c)
          };
        });
        await fetchStoreProfile();
        await fetchProducts(
          productPage,
          productSearch,
          productStatusFilter,
          productCategoryFilter,
          productTypeFilter,
          productSortFilter,
          productStockFilter
        );
      } else {
        showToast(data.message || 'Gagal mengubah nama kategori.', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan koneksi saat mengubah nama kategori.', 'error');
    } finally {
      setSaving(false);
    }
  
}


export async function runHandleExtendStoreActivity(ctx: any) {
  const { fetch, setExtendingActivity, setStoreSettings, setUserStores, showToast, storeSlug } = ctx;

    try {
      setExtendingActivity(true);
      const res = await fetch('/api/stores/extend-activity', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          ...(storeSlug ? { 'X-Store-Slug': storeSlug } : {})
        }
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast('Masa aktif katalog berhasil diperpanjang 45 hari!');
        setStoreSettings((prev: any) => ({
          ...prev,
          dormancy_status: 'active',
          is_suspended: false,
          suspension_reason: 'none',
          dormancy_suspended_at: null,
          is_paused: false
        }));
        setUserStores((prev: any) => {
          const updated = prev.map((s: any) =>
            s.slug?.toLowerCase() === storeSlug.toLowerCase()
              ? { ...s, dormancy_status: 'active', is_suspended: false, suspension_reason: 'none' }
              : s
          );
          try { localStorage.setItem('catavor_stores', JSON.stringify(updated)); } catch {}
          return updated;
        });
      } else {
        showToast(data?.message || 'Gagal memperpanjang masa aktif', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server', 'error');
    } finally {
      setExtendingActivity(false);
    }
  
}

export async function runHandleSaveSettings(e: React.FormEvent | undefined, ctx: any) {
  const { fetch, getHeaders, onThemeChange, setSaving, showToast, storeSettings } = ctx;

    if (e) e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/stores/update', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          store_title: storeSettings.name,
          store_slogan: storeSettings.slogan,
          whatsapp_number: storeSettings.whatsapp_number,
          official_website: storeSettings.official_website,
          store_logo_url: storeSettings.logo_url,
          store_theme: storeSettings.store_theme,
          about_location: storeSettings.address,
          about_hours: storeSettings.operating_hours,
          show_hours: storeSettings.show_hours,
          promo_banner: storeSettings.banner_url,
          social_links: {
            instagram: storeSettings.instagram
          }
        })
      });
      if (res.ok) {
        showToast('Profil dan pengaturan toko berhasil diperbarui!');
        const targetSlug = ctx.storeSlug || storeSettings?.slug || '';
        if (targetSlug && storeSettings.store_theme) {
          writeCachedPublicStoreTheme(targetSlug, storeSettings.store_theme, {
            store_title: storeSettings.name,
            store_logo_url: storeSettings.logo_url,
          });
        }
        if (onThemeChange) {
          onThemeChange(storeSettings.store_theme);
        }
      } else {
        showToast('Gagal memperbarui pengaturan toko', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan sistem saat menyimpan', 'error');
    } finally {
      setSaving(false);
    }
  
}

export async function runHandleExportCatalog(format: 'csv' | 'json' | undefined, ctx: any) {
  const { currentStoreObj, fetch, isExportingCatalog, setIsExportingCatalog, setShowExportModal, showToast, storeSlug } = ctx;
  if (format === undefined) format = 'csv';

    if (isExportingCatalog) return;
    setIsExportingCatalog(true);
    showToast(`Menyiapkan berkas ekspor data item ${format.toUpperCase()}...`);
    try {
      const activeSlug = storeSlug || (currentStoreObj as any)?.slug || '';
      const queryParams = new URLSearchParams({ format });
      if (activeSlug) queryParams.set('slug', activeSlug);

      const res = await fetch(`/api/products/export?${queryParams.toString()}`, {
        headers: activeSlug ? { 'X-Store-Slug': activeSlug } : {}
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || 'Gagal mengekspor data item katalog');
      }
      const blob = await res.blob();
      const contentDisposition = res.headers.get('Content-Disposition');
      let filename = `katalog-items-${activeSlug || 'data'}-${format === 'csv' ? 'data.csv' : 'items.json'}`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="?([^";]+)"?/);
        if (match && match[1]) {
          filename = match[1];
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setShowExportModal(false);
      showToast(`Data item katalog berhasil diekspor (${format.toUpperCase()})!`, 'success');
    } catch (err: any) {
      showToast(err.message || `Gagal mengunduh berkas ${format.toUpperCase()}`, 'error');
    } finally {
      setIsExportingCatalog(false);
    }
  
}

export async function runHandleBatchPhotoUpload(files: FileList | File[], ctx: any) {
  const { clearProductFieldError, productImageFocus, productPhotos, setIsBatchUploading, setPendingProductPhotoFiles, setProductImageFocus, setProductPhotos, showToast } = ctx;

    const selectedList = Array.isArray(files) ? files : Array.from(files || []);
    if (selectedList.length === 0) return;
    setIsBatchUploading(true);
    try {
      const existingPairs: { url: string; focus: string }[] = [];
      productPhotos.forEach((p: any, idx: number) => {
        const trimmed = String(p || '').trim();
        if (trimmed) {
          existingPairs.push({ url: trimmed, focus: normalizeImageFocus(productImageFocus?.[idx]) });
        }
      });
      const result = await processBatchProductPhotoSelections({
        files: selectedList,
        existingValidCount: existingPairs.length,
        maxPhotos: 10,
      });

      if (result.accepted.length > 0) {
        const additions: { url: string; focus: string }[] = [];
        const stagedAdditions: Record<string, File> = {};
        for (const sel of result.accepted) {
          additions.push({ url: sel.previewUrl, focus: DEFAULT_IMAGE_FOCUS });
          stagedAdditions[sel.previewUrl] = sel.file;
        }
        const combined = [...existingPairs, ...additions].slice(0, 10);
        setPendingProductPhotoFiles((prev: any) => ({ ...prev, ...stagedAdditions }));
        setProductPhotos(combined.length > 0 ? combined.map((c) => c.url) : ['']);
        setProductImageFocus?.(combined.length > 0 ? combined.map((c) => c.focus) : [DEFAULT_IMAGE_FOCUS]);
        clearProductFieldError('photos');
      }

      showToast(result.feedbackMessage, result.feedbackTone === 'error' ? 'error' : 'info');
    } finally {
      setIsBatchUploading(false);
    }
  
}

export async function runHandleStartNewProduct(presetType: string | undefined, ctx: any) {
  const { categoriesRef, clearAllPendingProductPhotos, getDefaultCategoryForType, lastPaidPriceRef, setCustomClass, setIsFreePrice, setIsSelectingProductType, setProductFieldErrors, setProductForm, setProductImageFocus, setProductPhotos, setSelectedProductId, setShowCustomClassInput, typeDraftsRef } = ctx;

    setSelectedProductId('new');
    setShowCustomClassInput(false);
    setCustomClass('');
    setIsFreePrice(false);
    lastPaidPriceRef.current = 0;
    setProductFieldErrors({});
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const targetType = presetType || params?.get('type') || params?.get('catalog_type') || '';
    const isValidType = CATALOG_TYPE_OPTIONS.some(t => t.id === targetType);
    const chosenType = isValidType ? targetType : '';
    const typeDef = chosenType ? CATALOG_TYPE_OPTIONS.find(t => t.id === chosenType) : undefined;
    const initialClass = chosenType ? getDefaultCategoryForType(chosenType) : '';

    const defaultAttrs: Record<string, any> = {};
    if (chosenType === 'physical') {
      defaultAttrs.condition = 'Baru';
      defaultAttrs.weight = 0;
      defaultAttrs.weight_unit = 'gram';
      defaultAttrs.material = '';
      defaultAttrs.length_cm = '';
      defaultAttrs.width_cm = '';
      defaultAttrs.height_cm = '';
      defaultAttrs.brand = '';
      defaultAttrs.variant = '';
    }
    if (chosenType === 'food') {
      defaultAttrs.halal_status = 'Bersertifikat Halal Resmi (BPJPH / MUI)';
      defaultAttrs.variant = '';
      defaultAttrs.portion_size = '';
      defaultAttrs.prep_time = '';
      defaultAttrs.storage_temp = 'Suhu Ruang';
      defaultAttrs.expired_info = '';
    }
    if (chosenType === 'digital') {
      defaultAttrs.file_format = '';
      defaultAttrs.file_size = '';
      defaultAttrs.license_type = 'Lisensi Personal';
    }
    if (chosenType === 'service') {
      defaultAttrs.duration = '';
      defaultAttrs.service_location = '';
      defaultAttrs.service_area = '';
      defaultAttrs.price_unit = '';
      defaultAttrs.service_hours = '';
      defaultAttrs.response_time = '';
      defaultAttrs.service_notes = '';
      defaultAttrs.warranty_info = '';
    }
    if (chosenType === 'plant') {
      defaultAttrs.scientific_name = '';
      defaultAttrs.sunlight = 'Partial Sun (Teduh Terang)';
      defaultAttrs.watering = 'Sedang (2-3 Hari Sekali)';
      defaultAttrs.planting_medium = '';
      defaultAttrs.plant_size = '';
      defaultAttrs.plant_height = '';
      defaultAttrs.pot_size = '';
      defaultAttrs.protection_status = 'Non-Dilindungi (Aman Diperjualbelikan)';
      defaultAttrs.delivery_condition = 'Kirim Bersama Pot & Media Tanam';
      defaultAttrs.conservation_status = 'Ready Stock';
    }
    if (chosenType === 'fauna') {
      defaultAttrs.scientific_name = '';
      defaultAttrs.habitat = '';
      defaultAttrs.diet = '';
      defaultAttrs.native_region = '';
      defaultAttrs.age = '';
      defaultAttrs.lifespan = '';
      defaultAttrs.length = '';
      defaultAttrs.weight = '';
      defaultAttrs.width = '';
      defaultAttrs.height = '';
      defaultAttrs.conservation_status = 'Tersedia';
    }
    if (chosenType === 'property') {
      defaultAttrs.transaction_type = 'Dijual';
      defaultAttrs.certificate = 'SHM (Sertifikat Hak Milik)';
      defaultAttrs.land_area = '';
      defaultAttrs.building_area = '';
      defaultAttrs.bedrooms = '';
      defaultAttrs.bathrooms = '';
      defaultAttrs.floors = '';
      defaultAttrs.carport = '';
      defaultAttrs.electricity = '';
      defaultAttrs.water_source = '';
      defaultAttrs.furnishing = 'Tidak Disebutkan';
      defaultAttrs.facing = 'Tidak Disebutkan';
      defaultAttrs.property_location = '';
    }
    if (chosenType === 'automotive') {
      defaultAttrs.vehicle_type = '';
      defaultAttrs.transaction_type = '';
      defaultAttrs.vehicle_condition = '';
      defaultAttrs.brand = '';
      defaultAttrs.model_name = '';
      defaultAttrs.variant_trim = '';
      defaultAttrs.year = '';
      defaultAttrs.color = '';
      defaultAttrs.mileage_km = '';
      defaultAttrs.transmission = '';
      defaultAttrs.fuel_type = '';
      defaultAttrs.engine_cc = '';
      defaultAttrs.battery_kwh = '';
      defaultAttrs.stnk_status = '';
      defaultAttrs.tax_expiry = '';
      defaultAttrs.bpkb_status = '';
      defaultAttrs.plate_code = '';
      defaultAttrs.ownership_history = '';
      defaultAttrs.vehicle_location = '';
      defaultAttrs.warranty_info = '';
      defaultAttrs.credit_info = '';
      defaultAttrs.facilities = '';
      defaultAttrs.price_unit = '';
      defaultAttrs.rental_scheme = '';
    }

    defaultAttrs.conservation_status = getAvailabilityStatusOptions((chosenType || 'physical') as ItemCategoryType)[0].value;

    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'items');
      url.searchParams.set('action', 'new');
      url.searchParams.delete('item');
      if (isValidType) {
        url.searchParams.set('type', targetType);
      } else {
        url.searchParams.delete('type');
        url.searchParams.delete('catalog_type');
      }
      window.history.replaceState(window.history.state || {}, '', url.toString());
    } catch {}

    clearAllPendingProductPhotos();
    const typeConfig = getItemTypeFormConfig((chosenType || 'physical') as ItemCategoryType);
    setProductPhotos(['']);
    setProductImageFocus?.([DEFAULT_IMAGE_FOCUS]);
    setProductForm({
      id: 0,
      name: '',
      price: 0,
      compare_at_price: '' as string | number,
      is_featured: false,
      stock: 1,
      category_id: categoriesRef.current.length > 0 ? String(categoriesRef.current[0].id) : '',
      class: initialClass,
      product_type: chosenType,
      conservation_status: getAvailabilityStatusOptions((chosenType || 'physical') as ItemCategoryType)[0].value,
      scientific_name: '',
      unit: typeDef?.defaultUnit || 'Pcs',
      description: '',
      image_url: '',
      video_url: '',
      is_active: true,
      is_shipping_available: true,
      min_order: 1,
      max_order: '',
      shipping_terms: '',
      warranty_info: '',
      shipping_coverage: typeConfig.deliveryOptions[0] || 'Bisa Kirim se-Indonesia',
      purchase_links: [],
      enable_wa_rekber: chosenType !== 'property' && chosenType !== 'automotive',
      enable_wa_direct: true,
      whatsapp_contact_id: 'default',
      gallery_images: [],
      attributes: defaultAttrs
    });

    typeDraftsRef.current = createInitialTypeDrafts(
      (chosenType || 'physical') as ItemCategoryType,
      initialClass,
      defaultAttrs,
      typeConfig.deliveryOptions[0] || 'Bisa Kirim se-Indonesia',
      getAvailabilityStatusOptions((chosenType || 'physical') as ItemCategoryType)[0].value
    );

    setIsSelectingProductType(!isValidType);
  
}

export async function runHandleCancelToProductTypeSelection(ctx: any) {
  const { categoriesRef, clearAllPendingProductPhotos, lastPaidPriceRef, setCustomClass, setEditingModerationMeta, setIsFreePrice, setIsSelectingProductType, setProductFieldErrors, setProductForm, setProductImageFocus, setProductPhotos, setSelectedProductId, setShowCustomClassInput } = ctx;

    setSelectedProductId('new');
    setIsSelectingProductType(true);
    setEditingModerationMeta(null);
    setShowCustomClassInput(false);
    setCustomClass('');
    setIsFreePrice(false);
    lastPaidPriceRef.current = 0;
    setProductFieldErrors({});
    clearAllPendingProductPhotos();
    setProductPhotos(['']);
    setProductImageFocus?.([DEFAULT_IMAGE_FOCUS]);
    setProductForm({
      id: 0,
      name: '',
      price: 0,
      compare_at_price: '' as string | number,
      is_featured: false,
      stock: 1,
      category_id: categoriesRef.current.length > 0 ? String(categoriesRef.current[0].id) : '',
      class: '',
      product_type: '',
      conservation_status: 'Tersedia',
      scientific_name: '',
      unit: 'Pcs',
      description: '',
      image_url: '',
      video_url: '',
      is_active: true,
      is_shipping_available: true,
      min_order: 1,
      max_order: '',
      shipping_terms: '',
      warranty_info: '',
      shipping_coverage: 'Bisa Kirim se-Indonesia',
      purchase_links: [],
      enable_wa_rekber: true,
      enable_wa_direct: true,
      whatsapp_contact_id: 'default',
      gallery_images: [],
      attributes: {}
    });
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'items');
      url.searchParams.set('action', 'new');
      url.searchParams.delete('type');
      url.searchParams.delete('catalog_type');
      window.history.replaceState(window.history.state || {}, '', url.toString());
    } catch {}
  
}

export async function runHandleConfirmArchiveToggle(ctx: any) {
  const { archiveConfirmModal, fetch, fetchCatalogMetrics, fetchProducts, getHeaders, productCategoryFilter, productPage, productPerPage, productSearch, productSortFilter, productStatusFilter, productStockFilter, productTypeFilter, setArchiveConfirmModal, setPreviewProduct, showToast } = ctx;

    if (!archiveConfirmModal || !archiveConfirmModal.item) return;
    const { item, targetActive } = archiveConfirmModal;
    try {
      const res = await fetch(`/api/products/${item.id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ is_active: targetActive })
      });
      if (res.ok) {
        showToast(targetActive ? 'Item berhasil diaktifkan kembali ke katalog!' : 'Item berhasil diarsipkan dari katalog.');
        setArchiveConfirmModal(null);
        setPreviewProduct((prev: any) => (prev && prev.id === item.id) ? { ...prev, is_active: targetActive } : prev);
        await fetchProducts(
          productPage,
          productSearch,
          productStatusFilter,
          productCategoryFilter,
          productTypeFilter,
          productSortFilter,
          productStockFilter,
          productPerPage
        );
        fetchCatalogMetrics();
      } else {
        const errJson = await res.json().catch(() => ({}));
        showToast(errJson.message || 'Gagal memperbarui status arsip item', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan jaringan', 'error');
    }
  
}

export async function runHandleAddMasterOption(value: string, productType: ItemCategoryType, resetInput: ((val: string) => void) | undefined, ctx: any) {
  const { fetch, fetchCategories, fetchStoreProfile, setMasterCategories, setSaving, showToast, storeSlug } = ctx;

    const trimmed = value.trim();
    if (!trimmed) {
      showToast('Nama kategori tidak boleh kosong.', 'error');
      return false;
    }

    const isAlreadyDefault = (DEFAULT_MASTER_CATEGORIES[productType] || []).some(
      c => c.toLowerCase() === trimmed.toLowerCase()
    );
    if (isAlreadyDefault) {
      showToast(`Kategori "${trimmed}" sudah tersedia sebagai standar bawaan sistem.`, 'error');
      return false;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/stores/add-master-option', {
        method: 'POST',
        headers: {
          'X-Store-Slug': storeSlug,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          field: 'class',
          value: trimmed,
          product_type: productType
        })
      });
      let data: any = {};
      try { data = await res.json(); } catch {}
      if (res.ok && data.success) {
        showToast('Kategori baru berhasil ditambahkan!');
        if (resetInput) resetInput('');
        setMasterCategories((prev: any) => {
          const cur = prev[productType] || [];
          return {
            ...prev,
            [productType]: Array.from(new Set([...cur, trimmed]))
          };
        });
        await fetchStoreProfile();
        await fetchCategories();
        return true;
      } else {
        showToast(data.message || 'Gagal menambahkan kategori baru.', 'error');
        return false;
      }
    } catch {
      showToast('Terjadi kesalahan koneksi saat menambah kategori baru.', 'error');
      return false;
    } finally {
      setSaving(false);
    }
  
}

export async function runHandleConfirmDeleteMasterOption(ctx: any) {
  const { deleteMasterModalData, fetch, fetchProducts, fetchStoreProfile, productCategoryFilter, productPage, productSearch, productSortFilter, productStatusFilter, productStockFilter, productTypeFilter, setDeleteMasterModalData, setMasterCategories, setSaving, showToast, storeSlug } = ctx;

    if (!deleteMasterModalData) return;
    const { field, value, selectedReplacement, productType } = deleteMasterModalData;
    setDeleteMasterModalData(null);

    setSaving(true);
    try {
      const res = await fetch('/api/stores/delete-master-option', {
        method: 'POST',
        headers: {
          'X-Store-Slug': storeSlug,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          field,
          value,
          replacement_option: selectedReplacement,
          product_type: productType
        })
      });
      let data: any = {};
      try { data = await res.json(); } catch {}
      if (res.ok && data.success) {
        showToast('Kategori berhasil dihapus dan item telah dialihkan!');
        setMasterCategories((prev: any) => {
          const cur = prev[productType] || [];
          return {
            ...prev,
            [productType]: cur.filter((c: any) => c !== value)
          };
        });
        await fetchStoreProfile();
        await fetchProducts(
          productPage,
          productSearch,
          productStatusFilter,
          productCategoryFilter,
          productTypeFilter,
          productSortFilter,
          productStockFilter
        );
      } else {
        showToast(data.message || 'Gagal menghapus kategori.', 'error');
      }
    } catch {
      showToast('Koneksi internet bermasalah. Gagal menghapus kategori.', 'error');
    } finally {
      setSaving(false);
    }
  
}

export async function runHandleUpdateProfileName(e: React.FormEvent, ctx: any) {
  const { adminUser, fetch, getHeaders, profileName, setAdminUser, setProfileError, setProfileFieldErrors, setProfileSuccess, setUpdatingProfileName, showToast } = ctx;

    e.preventDefault();
    const trimmed = profileName.trim();
    const validation = validateProfileNameField(trimmed);
    if (!validation.valid) {
      setProfileFieldErrors(validation.errors);
      setProfileError(validation.errors.name || null);
      focusFieldByKey('profile_name', document);
      return;
    }
    setProfileFieldErrors({});

    setUpdatingProfileName(true);
    setProfileError(null);
    setProfileSuccess(null);
    try {
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          name: trimmed
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const updated = { ...adminUser, name: trimmed, ...data.user };
        setAdminUser(updated);
        try {
          localStorage.setItem('catavor_user', JSON.stringify(updated));
        } catch {}
        setProfileSuccess('Nama profil pengelola berhasil diperbarui!');
        showToast('Nama profil pengelola berhasil diperbarui!', 'success');
        setTimeout(() => setProfileSuccess(null), 3000);
      } else {
        const errMsg = data.message || 'Gagal memperbarui nama profil';
        setProfileError(errMsg);
        showToast(errMsg, 'error');
      }
    } catch {
      const netErr = 'Terjadi kesalahan jaringan saat memperbarui profil';
      setProfileError(netErr);
      showToast(netErr, 'error');
    } finally {
      setUpdatingProfileName(false);
    }
  
}
