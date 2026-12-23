import React from 'react';
import { normalizeSupportMessage } from '../../../shared/support/supportHelpers';
import { validateCatalogItemForm, focusCatalogFieldError } from '../../../shared/catalog/itemFormValidation';
import { isPlatformAdmin } from '../utils/rbac';
import { isAnyWAChannelActive, prepareWhatsAppContacts, normalizeQuickWANumber, saveQuickStoreWhatsApp, validateQuickWANumber, validateStoreWhatsAppNumber } from '../../../shared/whatsapp/quickStoreWhatsApp';
import apiClient, { API_BASE } from '../utils/apiClient';
import { parseWAContacts, getAvailabilityStatusOptions, type Fauna, type ItemCategoryType, getItemTypeFormConfig, type SupportTicket, cacheLogoAsBase64, isTokenExpired, isCatalogChooserRoute, type TicketAttachment, DEFAULT_MASTER_CATEGORIES, checkIsStoreSuspended } from '../utils/mobileAppConstants';
import { appendViewParam, broadcastAuthEvent, saveUserActiveSlug, getSavedUserSlug, clearRegistrationDrafts, trySilentCookieRefresh } from '../utils/authSync';
import { detectBrowserTimezone, DEFAULT_TIMEZONE } from '../../../shared/timezone/timezoneHelpers';
import { COOKIE_SESSION_MARKER, markClientSessionActive, getClientSessionMarker } from '../../../shared/auth/cookieSession';
import { persistSafeRegistrationDraft } from '../../../shared/auth/ephemeralRegistrationCredentials';
import { getItemModerationMeta } from '../../../shared/moderation/itemModerationBadge';
import { hasFullProductDetail } from '../../../shared/catalog/catalogMetricsFacets';
import { createInitialTypeDrafts } from '../utils/catalogDraftBuffer';
import { resolveEnabledPaymentFamilies, resolveEffectiveCheckoutFamily, resolveOrderPaymentModeForManual, buildGatewayIssueCopy } from '../../../shared/finance/checkoutPaymentUtils';
import { getStoredRegistrationToken, sendRegistrationOtpApi, clearStoredRegistrationToken, isVerificationTokenErrorResponse } from '../../../shared/auth/registrationOtp';
import { validateStoreSettingsFields, safeParseArrayJson, type SocialLinkInput, type AboutCardInput, focusFieldByKey, validateCreateStoreFields, validateProfileNameField, validateFirstPasswordFields, validateLoginFields } from '../../../shared/validation/commonFormValidation';
import { resolveOrUploadDeferredImage, rollbackUploadedStorageObject, stageDeferredImageFile } from '../../../shared/upload/deferredImageUpload';
import { parseModerationCase } from '../utils/mobileAppHelpers';
import { buildFreshStoreSettingsSeed, clearCatalogChooserNotice, hasPendingCatalogChooserNotice, recordRenamedSlugAlias, replaceUrlAfterModalClose } from '../../../shared/store/catalogLifecycleSync';
import { invalidateStoreProfileCache } from '../../../shared/store/storeProfileFetcher';
import { applyMerchantAdminTheme, applyPublicStoreTheme } from '../../../shared/theme/merchantAdminTheme';
import { writeCachedPublicStoreTheme } from '../../../shared/theme/loadingGateTheme';
import { canManageDetailItem, sanitizeInternalNextPath } from '../../../shared/auth/storeOwnership';
import { isPreviewPathname } from '../../../shared/custom-domain/hostContext';
import {
  extractProductImageFocusList,
  normalizeImageFocus,
} from '../../../shared/catalog/productFocusAndPromo';

export async function runHandleFaunaSubmit(ctx: Record<string, any>, e: React.FormEvent) {
  const {
    MAX_PRODUCT_PHOTOS,
    adminUser,
    crudForm,
    crudImageFiles,
    crudImageFocus,
    crudImages,
    crudMode,
    customClass,
    customConservationStatus,
    customHabitat,
    editId,
    fetchMyQuota,
    getAuthHeaders,
    getStoreSlug,
    handleUnauthorized,
    inlineStoreWaInputRef,
    inlineStoreWaNumber,
    isFreePrice,
    loadData,
    mobileCatalogMetricsLastFetchRef,
    normalizeUploadedUrl,
    platformSettings,
    resetCrudState,
    setActiveTab,
    setAdminItemsRefreshKey,
    setAdminSubTab,
    setCrudError,
    setCrudFieldErrors,
    setCrudLoading,
    setInlineStoreWaError,
    setInlineStoreWaNumber,
    setSettings,
    setSettingsForm,
    setShowCrudSheet,
    setUploadProgressText,
    setView,
    settings,
    showCustomClassInput,
    showCustomConservationStatusInput,
    showCustomHabitatInput,
    showToast,
    storeSlug,
    storefrontWA,
    token,
  } = ctx;

    e.preventDefault()
    setCrudError(null)

    const rawFilteredImages = crudImages.map((img: any) => img.trim()).filter(Boolean)
    const selectedClass = showCustomClassInput ? customClass.trim() : crudForm.class
    const selectedHabitat = showCustomHabitatInput ? customHabitat.trim() : crudForm.habitat
    const selectedConservationStatus = showCustomConservationStatusInput ? customConservationStatus.trim() : crudForm.conservation_status
    const termsVal = (crudForm.shipping_terms || '').trim()
    const isNoShipping = termsVal.toLowerCase().includes('ambil sendiri') || termsVal.toLowerCase().includes('no shipping') || termsVal.toLowerCase().includes('pickup only')

    const validation = validateCatalogItemForm({
      productType: crudForm.product_type,
      name: crudForm.name,
      category: selectedClass,
      price: isFreePrice ? 0 : crudForm.price,
      compareAtPrice: isFreePrice ? 0 : crudForm.compare_at_price,
      isFreePrice,
      minOrder: crudForm.min_order,
      conservationStatus: selectedConservationStatus || crudForm.conservation_status,
      photoCount: rawFilteredImages.length,
      maxPhotos: MAX_PRODUCT_PHOTOS,
      description: crudForm.description,
      habitat: selectedHabitat,
      diet: crudForm.diet,
      purchaseLinks: crudForm.purchase_links,
      attributes: crudForm.attributes
    });

    if (!validation.valid) {
      setCrudFieldErrors(validation.errors);
      showToast(validation.firstMessage || 'Mohon lengkapi kolom wajib yang ditandai merah.', 'error');
      focusCatalogFieldError(validation.firstField, document);
      return;
    }

    setCrudFieldErrors({});
    setCrudLoading(true)

    const currentSlug = getStoreSlug() || (window.location.pathname.toLowerCase().includes('/admin') && !isPlatformAdmin(adminUser) ? (storeSlug || adminUser?.store_slug) : storeSlug) || '';
    const hasConfiguredStoreWA = Boolean(storefrontWA?.cleanNumber);
    const itemNeedsWA = isAnyWAChannelActive(
      crudForm.product_type,
      crudForm.enable_wa_direct,
      crudForm.enable_wa_rekber,
      settings.enable_wa_direct !== false,
      settings.enable_wa_rekber !== false,
      platformSettings.rekber_enabled !== '0'
    );

    if (!hasConfiguredStoreWA && itemNeedsWA) {
      const waCheck = validateQuickWANumber(inlineStoreWaNumber);
      if (!waCheck.valid) {
        const msg = waCheck.message || 'Nomor WhatsApp toko wajib diisi terlebih dahulu.';
        setInlineStoreWaError(msg);
        setCrudError(msg);
        showToast(msg, 'error');
        setCrudLoading(false);
        try {
          inlineStoreWaInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          inlineStoreWaInputRef.current?.focus();
        } catch {}
        return;
      }

      setUploadProgressText('Menyimpan nomor WhatsApp toko ke profil...');
      try {
        const waSaveRes = await saveQuickStoreWhatsApp({
          apiBase: API_BASE,
          token,
          storeSlug: currentSlug,
          rawNumber: inlineStoreWaNumber
        });
        if (!waSaveRes.ok || !waSaveRes.whatsappNumber) {
          const msg = waSaveRes.message || 'Gagal menyimpan nomor WhatsApp toko.';
          setInlineStoreWaError(msg);
          setCrudError(msg);
          showToast(msg, 'error');
          setCrudLoading(false);
          setUploadProgressText(null);
          return;
        }
        setSettings((prev: any) => {
          const next = { ...prev, whatsapp_number: waSaveRes.whatsappNumber! };
          try {
            if (currentSlug) localStorage.setItem(`catavor_store_${currentSlug.toLowerCase()}`, JSON.stringify(next));
            localStorage.setItem('catavor_settings', JSON.stringify(next));
          } catch {}
          return next;
        });
        setSettingsForm((prev: any) => ({ ...prev, whatsapp_number: waSaveRes.whatsappNumber! }));
        setInlineStoreWaNumber('');
        setInlineStoreWaError(null);
      } catch {
        const msg = 'Koneksi terputus saat menyimpan nomor WhatsApp toko.';
        setInlineStoreWaError(msg);
        setCrudError(msg);
        showToast(msg, 'error');
        setCrudLoading(false);
        setUploadProgressText(null);
        return;
      }
    }

    const minOrderNum = Math.max(1, parseInt(String(crudForm.min_order)) || 1);
    const maxOrderParsed = crudForm.max_order !== '' && crudForm.max_order !== null && crudForm.max_order !== undefined ? parseInt(String(crudForm.max_order)) : null;
    const maxOrderNum = (maxOrderParsed && maxOrderParsed > 0) ? Math.max(minOrderNum, maxOrderParsed) : null;

    // Phase 1: Upload any pending uncommitted local File objects to server
    const finalImageUrls: string[] = [];
    const finalImageFocus: string[] = [];

    const totalToUpload = crudImageFiles.filter(Boolean).length;
    let uploadedCount = 0;

    for (let i = 0; i < crudImages.length; i++) {
      const imgVal = crudImages[i].trim();
      const file = crudImageFiles[i];

      if (!imgVal && !file) continue;
      const resolvedFocus = normalizeImageFocus(crudImageFocus?.[i]);

      if (file) {
        uploadedCount++;
        setUploadProgressText(`Mengunggah foto ${uploadedCount} dari ${totalToUpload}...`);
        const formData = new FormData();
        formData.append('image', file);

        try {
          const upRes = await fetch(`${API_BASE}/storage/upload?category=products${currentSlug ? `&slug=${encodeURIComponent(currentSlug)}` : ''}`, {
            method: 'POST',
            headers: {
              'Accept': 'application/json',
              ...(currentSlug ? { 'X-Store-Slug': currentSlug } : {})
            },
            body: formData
          });
          const upData = await upRes.json();
          if (upRes.ok && upData.success && upData.url) {
            const permUrl = normalizeUploadedUrl(upData.url);
            finalImageUrls.push(permUrl);
            finalImageFocus.push(resolvedFocus);
            if (imgVal.startsWith('blob:')) {
              try { URL.revokeObjectURL(imgVal); } catch { }
            }
          } else {
            const errMsg = upData.message || `Gagal mengunggah foto #${i + 1}`;
            setCrudError(errMsg);
            showToast(errMsg, 'error');
            setCrudLoading(false);
            setUploadProgressText(null);
            return;
          }
        } catch (upErr) {
          console.error(upErr);
          const errMsg = `Koneksi terputus saat mengunggah foto #${i + 1}. Periksa internet Anda.`;
          setCrudError(errMsg);
          showToast(errMsg, 'error');
          setCrudLoading(false);
          setUploadProgressText(null);
          return;
        }
      } else if (imgVal && !imgVal.startsWith('blob:')) {
        finalImageUrls.push(imgVal);
        finalImageFocus.push(resolvedFocus);
      }
    }

    if (finalImageUrls.length === 0) {
      const msg = 'Minimal harus mengunggah 1 foto item.';
      setCrudError(msg);
      showToast(msg, 'error');
      setCrudLoading(false);
      setUploadProgressText(null);
      return;
    }

    setUploadProgressText('Menyimpan data katalog...');

    const {
      buildFaunaLegacyWeightSummary,
      composePlantSizeSummary,
      finalizeMeasuredValue,
      normalizeStorageTempValue,
    } = await import('../../../shared/catalog/measurementHelpers');

    const isFauna = crudForm.product_type === 'fauna';
    const isPlant = crudForm.product_type === 'plant';
    const isProperty = crudForm.product_type === 'property';
    const isAutomotive = crudForm.product_type === 'automotive';
    const isFood = crudForm.product_type === 'food';
    const isDigital = crudForm.product_type === 'digital';
    const effectiveAvailabilityStatus = selectedConservationStatus || crudForm.conservation_status || getAvailabilityStatusOptions(crudForm.product_type)[0].value;

    const faunaLength = finalizeMeasuredValue(crudForm.length || '');
    const faunaWeight = finalizeMeasuredValue(crudForm.weight || '');
    const faunaWidth = finalizeMeasuredValue(crudForm.width || '');
    const faunaHeight = finalizeMeasuredValue(crudForm.height || '');
    const faunaAge = finalizeMeasuredValue(crudForm.age || '');
    const faunaLifespan = (crudForm.lifespan || '').trim();
    const faunaNativeRegion = (crudForm.native_region || '').trim();

    const cleanPlantHeight = finalizeMeasuredValue(crudForm.attributes.plant_height || '');
    const cleanPotSize = (crudForm.attributes.pot_size || '').trim();
    const composedPlantSize = isPlant
      ? (composePlantSizeSummary(cleanPlantHeight, cleanPotSize) || crudForm.attributes.plant_size || '')
      : '';

    const finalPriceNum = isFreePrice ? 0 : Number(crudForm.price);
    const parsedCompareAtRaw = !isFreePrice && crudForm.compare_at_price !== '' && crudForm.compare_at_price !== null && crudForm.compare_at_price !== undefined
      ? Number(crudForm.compare_at_price)
      : null;
    const effectiveCompareAt = parsedCompareAtRaw && parsedCompareAtRaw > finalPriceNum ? parsedCompareAtRaw : null;

    const payload = {
      name: crudForm.name,
      scientific_name: (isFauna || isPlant) ? (crudForm.scientific_name || '') : '',
      class: selectedClass || 'Umum',
      habitat: isFauna ? (selectedHabitat || '') : '',
      diet: isFauna ? (crudForm.diet || '') : '',
      conservation_status: effectiveAvailabilityStatus,
      price: finalPriceNum,
      compare_at_price: effectiveCompareAt,
      is_featured: Boolean(crudForm.is_featured),
      min_order: minOrderNum,
      max_order: maxOrderNum,
      video_url: crudForm.video_url || null,
      is_shipping_available: !isNoShipping,
      description: crudForm.description,
      image_url: finalImageUrls[0],
      gallery_images: finalImageUrls,
      image_focus: finalImageFocus,
      product_type: crudForm.product_type,
      is_active: crudForm.is_active !== false,
      attributes: {
        ...crudForm.attributes,
        conservation_status: effectiveAvailabilityStatus,
        ...(isFauna ? {
          habitat: selectedHabitat || '',
          diet: crudForm.diet || '',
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
          furnishing: crudForm.attributes.furnishing === 'Tidak Disebutkan' ? '' : (crudForm.attributes.furnishing || ''),
          facing: crudForm.attributes.facing === 'Tidak Disebutkan' ? '' : (crudForm.attributes.facing || ''),
          bedrooms: crudForm.attributes.bedrooms === '' || Number(crudForm.attributes.bedrooms) <= 0 ? '' : Number(crudForm.attributes.bedrooms),
          bathrooms: crudForm.attributes.bathrooms === '' || Number(crudForm.attributes.bathrooms) <= 0 ? '' : Number(crudForm.attributes.bathrooms),
        } : {}),
        ...(isAutomotive ? {
          year: crudForm.attributes.year ? String(crudForm.attributes.year).trim() : '',
          mileage_km: crudForm.attributes.mileage_km !== undefined && crudForm.attributes.mileage_km !== null && String(crudForm.attributes.mileage_km).trim() !== ''
            ? String(crudForm.attributes.mileage_km).replace(/\D/g, '')
            : '',
          engine_cc: crudForm.attributes.engine_cc !== undefined && crudForm.attributes.engine_cc !== null && String(crudForm.attributes.engine_cc).trim() !== ''
            ? String(crudForm.attributes.engine_cc).replace(/\D/g, '')
            : '',
        } : {}),
        ...(isFood ? {
          storage_temp: normalizeStorageTempValue(crudForm.attributes.storage_temp) || 'Suhu Ruang',
        } : {}),
        ...(isDigital ? {
          file_size: finalizeMeasuredValue(crudForm.attributes.file_size || ''),
        } : {}),
        min_order: minOrderNum,
        max_order: maxOrderNum,
        enable_wa_rekber: (hasConfiguredStoreWA || itemNeedsWA) ? ((isAutomotive ? crudForm.enable_wa_rekber === true : crudForm.enable_wa_rekber !== false) && platformSettings.rekber_enabled !== '0' && settings.enable_wa_rekber !== false) : false,
        enable_wa_direct: (hasConfiguredStoreWA || itemNeedsWA) ? (crudForm.enable_wa_direct !== false && settings.enable_wa_direct !== false) : false,
        whatsapp_contact_id: crudForm.whatsapp_contact_id || 'default'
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
        shipping_terms: termsVal,
        warranty_info: crudForm.product_type === 'service'
          ? String(crudForm.attributes?.warranty_info || '').trim()
          : crudForm.warranty_info,
        shipping_coverage: termsVal || 'Bisa Kirim se-Indonesia',
        images: finalImageUrls,
        image_focus: finalImageFocus,
        purchase_links: isAutomotive
          ? []
          : crudForm.purchase_links.filter((link: any) => link.platform.trim() !== '' && link.url.trim() !== ''),
        enable_wa_rekber: (hasConfiguredStoreWA || itemNeedsWA) ? ((isAutomotive ? crudForm.enable_wa_rekber === true : crudForm.enable_wa_rekber !== false) && platformSettings.rekber_enabled !== '0' && settings.enable_wa_rekber !== false) : false,
        enable_wa_direct: (hasConfiguredStoreWA || itemNeedsWA) ? (crudForm.enable_wa_direct !== false && settings.enable_wa_direct !== false) : false,
        whatsapp_contact_id: crudForm.whatsapp_contact_id || 'default'
      }
    }

    try {
      const url = crudMode === 'create'
        ? `${API_BASE}/products`
        : `${API_BASE}/products/${editId}`
      const method = crudMode === 'create' ? 'POST' : 'PUT'

      const res = await fetch(url, {
        method: method,
        headers: getAuthHeaders(),
        body: JSON.stringify(payload)
      })

      const data = await res.json()
      if (res.ok && data.success) {
        setShowCrudSheet(false)
        setView('tabs')
        setActiveTab('admin')
        setAdminSubTab('items')
        resetCrudState('physical')
        apiClient.invalidate()
        mobileCatalogMetricsLastFetchRef.current = null
        setAdminItemsRefreshKey((prev: any) => prev + 1)
        loadData()
        fetchMyQuota()
        showToast(crudMode === 'create' ? 'Item katalog berhasil ditambahkan!' : 'Item katalog berhasil diperbarui!')
        const activeSlugVal = getStoreSlug()
        if (activeSlugVal) window.history.replaceState({}, '', appendViewParam(`/${activeSlugVal}/admin/items`))
      } else {
        if (res.status === 401) {
          handleUnauthorized()
        } else if (data.errors) {
          const firstErr = Object.values(data.errors)[0] as string[]
          setCrudError(firstErr[0])
          showToast(firstErr[0], 'error')
        } else {
          setCrudError(data.message || 'Gagal menyimpan data.')
          showToast(data.message || 'Gagal menyimpan data.', 'error')
        }
      }
    } catch (err) {
      console.error(err)
      setCrudError('Koneksi terputus ke server.')
      showToast('Koneksi terputus ke server. Periksa jaringan Anda.', 'error')
    } finally {
      setCrudLoading(false)
      setUploadProgressText(null)
    }
  
}

export async function runProcessGoogleUserPayload(ctx: Record<string, any>, googleUser: { email?: string; name?: string; google_id?: string; avatar?: string; token?: string; credential?: string }) {
  const {
    getStoreSlug,
    isReservedStoreSlug,
    mobileLastTokenCheckTimeRef,
    mobileVerifiedTokenRef,
    registerPlan,
    setActiveTab,
    setAdminUser,
    setIsPasswordChanged,
    setMfaChallenge,
    setMfaSetupPending,
    setPortalTab,
    setRegisterForm,
    setRegisterStep,
    setSettings,
    setStoreSlug,
    setToken,
    setUserStores,
    setView,
    showToast,
  } = ctx;

    try {
      if (!googleUser.email && !googleUser.token && !googleUser.credential) {
        showToast('Gagal mendapatkan informasi email dari Google. Pastikan izin akses profil disetujui.', 'error');
        return;
      }

      const currentRequestedSlug = getStoreSlug();

      const curPathClean = typeof window !== 'undefined' ? window.location.pathname.toLowerCase().split('?')[0].replace(/\/+$/, '') : '';
      const isPlatformAdminPortal = curPathClean === '/admin' || curPathClean.startsWith('/admin/') || curPathClean === '/platform' || curPathClean === '/ops';
      const authPortal = isPlatformAdminPortal ? 'admin' : 'merchant';

      const res = await fetch(`${API_BASE}/auth/google`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Auth-Portal': authPortal,
          ...(currentRequestedSlug ? { 'X-Store-Slug': currentRequestedSlug } : {})
        },
        body: JSON.stringify({
          email: googleUser.email || '',
          name: googleUser.name || '',
          google_id: googleUser.google_id || '',
          avatar: googleUser.avatar || '',
          token: googleUser.token || '',
          credential: googleUser.credential || '',
          portal: authPortal,
          store_slug: currentRequestedSlug || '',
          plan: registerPlan,
          timezone: detectBrowserTimezone()
        })
      });

      const data = await res.json();

      if (res.ok && data.success) {
        if (data.mfa_required && data.challenge) {
          setMfaChallenge({
            challenge: data.challenge,
            email: data.user?.email || googleUser.email || 'akun Anda',
            slug: currentRequestedSlug || '',
          });
          return;
        }
        if ((data.mfa_setup_required || data.requires_2fa_setup) && data.setup_token) {
          setMfaSetupPending({
            setupToken: data.setup_token,
            email: data.user?.email || googleUser.email || 'staf pengelola',
            slug: currentRequestedSlug || '',
          });
          return;
        }
        if (data.success && !data.requires_store_info && data.user && (data.user.store_slug || data.active_store?.slug || isPlatformAdmin(data.user))) {
          // Existing User with complete store -> Immediate Auto Login to Admin Dashboard
          mobileLastTokenCheckTimeRef.current = Date.now();
          mobileVerifiedTokenRef.current = COOKIE_SESSION_MARKER;
          markClientSessionActive();
          localStorage.setItem('catavor_user', JSON.stringify(data.user));
          if (data.stores && Array.isArray(data.stores)) {
            localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
            setUserStores(data.stores);
          }
          const actSlug = (data.active_store?.slug || data.user?.store_slug || currentRequestedSlug || '').toLowerCase();
          const isGoogleStoreSusp = Boolean(
            data.active_store?.is_suspended ||
            data.active_store?.dormancy_status === 'suspended' ||
            (data.stores && Array.isArray(data.stores) && data.stores.some((s: any) => (actSlug ? s.slug?.toLowerCase() === actSlug : true) && (s.is_suspended || s.dormancy_status === 'suspended')))
          );
          if (isGoogleStoreSusp) {
            if (actSlug) {
              try { sessionStorage.setItem(`catavor_store_suspended_${actSlug}`, '1'); } catch { }
            }
            setSettings((prev: any) => ({
              ...prev,
              is_suspended: true,
              dormancy_status: 'suspended'
            }));
          }
          localStorage.setItem('catavor_password_changed', 'true');
          const userTheme = data.active_store?.store_theme || data.user.store_theme || 'navy';
          applyPublicStoreTheme(userTheme);
          setToken(COOKIE_SESSION_MARKER);
          setAdminUser(data.user);
          setIsPasswordChanged(true);

          if (isPlatformAdmin(data.user)) {
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
            setStoreSlug(null);
            setPortalTab('home');
            setView('tabs');
            setActiveTab('admin');
            window.history.pushState({}, '', '/admin?tab=dashboard');
            showToast('Selamat datang di Platform Console!', 'success');
            return;
          }

          // Case 1: Specific store login (e.g. /adidas/login or /adidas/admin)
          if (currentRequestedSlug) {
            sessionStorage.removeItem('catavor_auth_redirect');
            const targetSlug = currentRequestedSlug;
            saveUserActiveSlug(data.user.id, targetSlug);
            localStorage.setItem('catavor_active_slug', targetSlug);
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
            window.location.href = `/${targetSlug}/admin`;
            return;
          }

          // Case 2: Restored redirect (supports /admin and /:slug/preview)
          try {
            const urlNext = typeof window !== 'undefined' ? sanitizeInternalNextPath(new URLSearchParams(window.location.search).get('next')) : null;
            const savedRedirect = sessionStorage.getItem('catavor_auth_redirect');
            const parsed = savedRedirect ? JSON.parse(savedRedirect) : null;
            if (savedRedirect) sessionStorage.removeItem('catavor_auth_redirect');
            const candidatePath = sanitizeInternalNextPath(urlNext || parsed?.path || '');
            if (candidatePath && (candidatePath.includes('/admin') || isPreviewPathname(candidatePath))) {
              const pathSlug = candidatePath.split('/').filter(Boolean)[0];
              const avail: any[] = Array.isArray(data.stores) ? data.stores : (data.user?.stores || []);
              const ownsTarget = !pathSlug || isReservedStoreSlug(pathSlug) ||
                avail.some((s: any) => s?.slug?.toLowerCase() === pathSlug.toLowerCase()) ||
                data.user?.store_slug?.toLowerCase() === pathSlug.toLowerCase();
              if (ownsTarget) {
                if (pathSlug && !isReservedStoreSlug(pathSlug)) {
                  saveUserActiveSlug(data.user.id, pathSlug);
                  localStorage.setItem('catavor_active_slug', pathSlug);
                }
                broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
                window.location.href = candidatePath;
                return;
              }
            }
          } catch { }

          // Case 3: Target Store Resolution for Merchants (single, remembered, active, or user store_slug)
          const availableStores = (data.stores && Array.isArray(data.stores)) ? data.stores : [];
          const rememberedSlug = getSavedUserSlug(data.user.id);
          const resolvedTargetSlug =
            data.active_store?.slug ||
            data.user?.store_slug ||
            (rememberedSlug && availableStores.some((s: any) => s.slug === rememberedSlug) ? rememberedSlug : null) ||
            (availableStores.length > 0 ? availableStores[0]?.slug : null) ||
            localStorage.getItem('catavor_active_slug');

          if (resolvedTargetSlug && !isReservedStoreSlug(resolvedTargetSlug)) {
            saveUserActiveSlug(data.user.id, resolvedTargetSlug);
            localStorage.setItem('catavor_active_slug', resolvedTargetSlug);
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
            window.location.href = `/${resolvedTargetSlug}/admin`;
            return;
          }

          broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
          window.location.href = '/catalogs';
          return;
        } else {
          // New User OR User without completed store_slug -> Redirect to Store Setup Screen (Step 2)
          // Do NOT mark client session active or persist catavor_user before store creation completes;
          // google_registration_token + HttpOnly catavor_google_reg cookie carry Google verification safely.
          const userEmail = data.google_data?.email || data.user?.email || googleUser.email;
          const userName = data.google_data?.name || data.user?.name || googleUser.name;
          const userGoogleId = data.google_data?.google_id || data.user?.google_id || googleUser.google_id;
          const userAvatar = data.google_data?.avatar || data.user?.avatar || googleUser.avatar;
          const googleRegToken = data.google_registration_token || data.google_data?.google_registration_token || '';

          const updatedForm = {
            name: userName,
            email: userEmail,
            password: '',
            google_id: userGoogleId,
            google_registration_token: googleRegToken,
            avatar: userAvatar,
            store_name: '',
            store_slug: '',
            whatsapp_number: ''
          };
          setRegisterForm(updatedForm);
          persistSafeRegistrationDraft(updatedForm);
          setStoreSlug('');
          setRegisterStep(2);
          setPortalTab('register');
          window.history.pushState({ tab: 'register', step: 2 }, '', '/register/step-2');
          showToast('Otentikasi Google Berhasil! Silakan lengkapi Informasi Katalog, Link Username, & WhatsApp Bisnis Anda di Langkah 2.', 'info');
        }
      } else {
        showToast(data.message || 'Gagal otentikasi Google SSO.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Terjadi kesalahan saat otentikasi Google SSO.', 'error');
    }
  
}

export async function runOpenEditSheet(ctx: Record<string, any>, rawItem: Fauna) {
  const {
    activeMobileEditHydrateIdRef,
    activeTab,
    catalogMetrics,
    getStoreSlug,
    isStoreOwner,
    lastPaidPriceRef,
    setActiveTab,
    setAdminSubTab,
    setCrudError,
    setCrudFieldErrors,
    setCrudForm,
    setCrudImageFiles,
    setCrudImageFocus,
    setCrudImages,
    setCrudMode,
    setCustomClass,
    setCustomConservationStatus,
    setCustomHabitat,
    setCustomShippingCoverage,
    setEditId,
    setEditingModerationMeta,
    setIsFreePrice,
    setShowCustomClassInput,
    setShowCustomConservationStatusInput,
    setShowCustomHabitatInput,
    setShowCustomShippingCoverageInput,
    setUploadProgressText,
    setView,
    settings,
    showToast,
    storeQuota,
    storeSlug,
    typeDraftsRef,
  } = ctx;

    const inPreview = typeof window !== 'undefined' && isPreviewPathname(window.location.pathname);
    if (!canManageDetailItem({
      isPublicStorefront: activeTab !== 'admin' && !inPreview,
      isAdminView: activeTab === 'admin',
      isPreviewAuthorized: inPreview && Boolean(isStoreOwner),
      isVerifiedStoreOwner: Boolean(isStoreOwner),
      item: rawItem as any,
      activeStoreId: settings?.id,
      activeStoreSlug: storeSlug || getStoreSlug?.() || '',
    })) {
      showToast('Anda tidak memiliki izin untuk mengedit item katalog ini.', 'error');
      return;
    }

    if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
      showToast('Edit item nonaktif: toko dibekukan', 'error');
      return;
    }
    const itemModMeta = getItemModerationMeta((rawItem as any).moderation_status);
    if (itemModMeta && itemModMeta.isLocked) {
      showToast(itemModMeta.bannerDescription, 'error');
      return;
    }
    if ((rawItem as any).is_active === false && (rawItem as any).moderation_status !== 'needs_fix') {
      const maxActive = storeQuota?.max_items ?? (settings.plan === 'free' ? 15 : -1);
      const currentActive = storeQuota?.active_items_count ?? catalogMetrics?.active_items ?? 0;
      if (maxActive !== -1 && currentActive >= maxActive) {
        showToast(`Kuota aktif penuh (${currentActive}/${maxActive}). Arsipkan item lain`, 'error');
        setActiveTab('admin');
        setAdminSubTab('subscription');
        const slug = getStoreSlug();
        if (slug) window.history.pushState({}, '', `/${slug}/admin/subscription`);
        return;
      }
    }

    let item = rawItem;
    if (rawItem?.id && !hasFullProductDetail(rawItem)) {
      activeMobileEditHydrateIdRef.current = rawItem.id;
      try {
        const slug = storeSlug || getStoreSlug() || '';
        const res = await apiClient.get<any>(`/products/${rawItem.id}`, slug ? { slug } : undefined);
        if (activeMobileEditHydrateIdRef.current !== rawItem.id) return;
        if (res && res.success && res.data) {
          item = res.data;
        } else {
          showToast(res?.message || 'Gagal memuat detail lengkap item untuk diedit.', 'error');
          return;
        }
      } catch {
        showToast('Gagal memuat detail lengkap item untuk diedit.', 'error');
        return;
      }
    }

    setCrudMode('edit')
    setEditId(item.id)
    setEditingModerationMeta(
      (item as any).moderation_status && (item as any).moderation_status !== 'none'
        ? { status: String((item as any).moderation_status), reason: String((item as any).moderation_reason || '') }
        : null
    )
    const itemType = (item.product_type || 'physical') as ItemCategoryType;
    const typeConfig = getItemTypeFormConfig(itemType);

    const minOrderVal = item.min_order ?? item.attributes?.min_order ?? 1;
    const maxOrderVal = (item.max_order !== null && item.max_order !== undefined) ? item.max_order : (item.attributes?.max_order ?? '');
    const isRekberEnabled = (item.detailed_info?.enable_wa_rekber !== undefined && item.detailed_info?.enable_wa_rekber !== null)
      ? Boolean(item.detailed_info.enable_wa_rekber)
      : ((item.attributes?.enable_wa_rekber !== undefined && item.attributes?.enable_wa_rekber !== null) ? Boolean(item.attributes.enable_wa_rekber) : itemType !== 'automotive');
    const isDirectEnabled = item.detailed_info?.enable_wa_direct !== undefined
      ? Boolean(item.detailed_info.enable_wa_direct)
      : (item.attributes?.enable_wa_direct !== undefined ? Boolean(item.attributes.enable_wa_direct) : true);

    const {
      hydrateLegacyFaunaMeasurements,
      hydrateLegacyPlantSize,
      normalizeElectricityInput,
      normalizeOptionalCountInput,
      normalizePropertyAreaInput,
      normalizeStorageTempValue,
    } = await import('../../../shared/catalog/measurementHelpers');

    const faunaM = hydrateLegacyFaunaMeasurements(item);
    const plantM = hydrateLegacyPlantSize(item.attributes);
    const rawHabitat = String(item.attributes?.habitat || item.habitat || '').trim();
    const cleanHabitat = rawHabitat.toLowerCase() === 'general' ? '' : rawHabitat;
    const rawPhysWeight = Number(item.attributes?.weight ?? 0);
    const resolvedPhysWeightUnit: 'gram' | 'kg' =
      item.attributes?.weight_unit === 'kg' || item.attributes?.weight_unit === 'gram'
        ? item.attributes.weight_unit
        : (rawPhysWeight >= 1000 && rawPhysWeight % 100 === 0 ? 'kg' : 'gram');

    setCrudForm({
      name: item.name,
      scientific_name: item.scientific_name || '',
      class: item.class || typeConfig.defaultCategory,
      habitat: cleanHabitat,
      diet: item.attributes?.diet || item.diet || '',
      conservation_status: item.conservation_status || getAvailabilityStatusOptions(itemType)[0].value,
      price: item.price,
      compare_at_price: item.compare_at_price && Number(item.compare_at_price) > 0 ? Number(item.compare_at_price) : '',
      is_featured: Boolean((item as any).is_featured),
      min_order: minOrderVal,
      max_order: maxOrderVal,
      video_url: item.video_url || '',
      is_shipping_available: item.is_shipping_available,
      description: item.description,
      image_url: item.image_url,
      native_region: faunaM.native_region,
      age: faunaM.age,
      lifespan: faunaM.lifespan,
      weight: faunaM.weight || faunaM.legacyCombinedNote,
      length: faunaM.length,
      width: faunaM.width,
      height: faunaM.height,
      shipping_terms: item.detailed_info?.shipping_terms || '',
      warranty_info: item.detailed_info?.warranty_info || '',
      shipping_coverage: item.detailed_info?.shipping_coverage || (item.is_shipping_available ? typeConfig.deliveryOptions[0] : 'Ambil Sendiri di Toko (No Shipping)'),
      purchase_links: item.detailed_info?.purchase_links || [
        ...(item.detailed_info?.shopee_url ? [{ platform: 'Shopee', url: item.detailed_info.shopee_url }] : []),
        ...(item.detailed_info?.tokopedia_url ? [{ platform: 'Tokopedia', url: item.detailed_info.tokopedia_url }] : []),
        ...(item.detailed_info?.lazada_url ? [{ platform: 'Lazada', url: item.detailed_info.lazada_url }] : []),
        ...(item.detailed_info?.bukalapak_url ? [{ platform: 'Bukalapak', url: item.detailed_info.bukalapak_url }] : []),
        ...(item.detailed_info?.custom_shop_url ? [{ platform: item.detailed_info.custom_shop_name || 'Marketplace', url: item.detailed_info.custom_shop_url }] : [])
      ],
      enable_wa_rekber: isRekberEnabled,
      enable_wa_direct: isDirectEnabled,
      whatsapp_contact_id: item.detailed_info?.whatsapp_contact_id || item.attributes?.whatsapp_contact_id || 'default',
      product_type: itemType,
      is_active: (item as any).is_active !== false,
      attributes: {
        ...(item.attributes || {}),
        condition: (item.attributes?.condition as any) || 'Baru',
        weight: itemType === 'physical' ? rawPhysWeight : 0,
        weight_unit: resolvedPhysWeightUnit,
        material: item.attributes?.material ?? '',
        length_cm: item.attributes?.length_cm ? String(item.attributes.length_cm) : '',
        width_cm: item.attributes?.width_cm ? String(item.attributes.width_cm) : '',
        height_cm: item.attributes?.height_cm ? String(item.attributes.height_cm) : '',
        brand: item.attributes?.brand ?? '',
        variant: item.attributes?.variant ?? '',
        file_format: item.attributes?.file_format ?? '',
        file_size: item.attributes?.file_size ?? '',
        license_type: item.attributes?.license_type || 'Lisensi Personal',
        duration: item.attributes?.duration ?? '',
        service_location: item.attributes?.service_location ?? '',
        service_area: item.attributes?.service_area ?? item.attributes?.service_coverage ?? '',
        price_unit: item.attributes?.price_unit ?? '',
        service_hours: item.attributes?.service_hours ?? '',
        response_time: item.attributes?.response_time ?? '',
        service_notes: item.attributes?.service_notes ?? '',
        rental_scheme: item.attributes?.rental_scheme ?? '',
        transaction_type: (item.attributes?.transaction_type as any) || 'Dijual',
        certificate: item.attributes?.certificate || 'SHM (Sertifikat Hak Milik)',
        land_area: normalizePropertyAreaInput(item.attributes?.land_area),
        building_area: normalizePropertyAreaInput(item.attributes?.building_area),
        bedrooms: normalizeOptionalCountInput(item.attributes?.bedrooms),
        bathrooms: normalizeOptionalCountInput(item.attributes?.bathrooms),
        floors: normalizeOptionalCountInput(item.attributes?.floors),
        electricity: normalizeElectricityInput(item.attributes?.electricity),
        water_source: item.attributes?.water_source ?? '',
        furnishing: item.attributes?.furnishing || 'Tidak Disebutkan',
        carport: normalizeOptionalCountInput(item.attributes?.carport),
        facing: item.attributes?.facing || 'Tidak Disebutkan',
        property_location: item.attributes?.property_location ?? '',
        facilities: item.attributes?.facilities ?? '',
        halal_status: item.attributes?.halal_status || 'Bersertifikat Halal Resmi (BPJPH / MUI)',
        portion_size: item.attributes?.portion_size ?? '',
        prep_time: item.attributes?.prep_time ?? '',
        storage_temp: normalizeStorageTempValue(item.attributes?.storage_temp) || 'Suhu Ruang',
        expired_info: item.attributes?.expired_info ?? '',
        sunlight: item.attributes?.sunlight || 'Partial Sun (Teduh Terang)',
        watering: item.attributes?.watering || 'Sedang (2-3 Hari Sekali)',
        planting_medium: item.attributes?.planting_medium ?? '',
        plant_size: item.attributes?.plant_size ?? '',
        plant_height: plantM.plant_height,
        pot_size: plantM.pot_size,
        protection_status: item.attributes?.protection_status || 'Non-Dilindungi (Aman Diperjualbelikan)',
        delivery_condition: item.attributes?.delivery_condition || 'Kirim Bersama Pot & Media Tanam',
        vehicle_type: item.attributes?.vehicle_type ?? '',
        vehicle_condition: item.attributes?.vehicle_condition ?? '',
        model_name: item.attributes?.model_name ?? '',
        variant_trim: item.attributes?.variant_trim ?? '',
        year: item.attributes?.year !== undefined && item.attributes?.year !== null ? String(item.attributes.year) : '',
        color: item.attributes?.color ?? '',
        mileage_km: item.attributes?.mileage_km !== undefined && item.attributes?.mileage_km !== null ? String(item.attributes.mileage_km) : '',
        transmission: item.attributes?.transmission ?? '',
        fuel_type: item.attributes?.fuel_type ?? '',
        engine_cc: item.attributes?.engine_cc !== undefined && item.attributes?.engine_cc !== null ? String(item.attributes.engine_cc) : '',
        battery_kwh: item.attributes?.battery_kwh ?? '',
        stnk_status: item.attributes?.stnk_status ?? '',
        tax_expiry: item.attributes?.tax_expiry ?? '',
        bpkb_status: item.attributes?.bpkb_status ?? '',
        plate_code: item.attributes?.plate_code ?? '',
        ownership_history: item.attributes?.ownership_history ?? '',
        vehicle_location: item.attributes?.vehicle_location ?? '',
        warranty_info: item.attributes?.warranty_info ?? item.detailed_info?.warranty_info ?? '',
        credit_info: item.attributes?.credit_info ?? ''
      }
    })
    typeDraftsRef.current = createInitialTypeDrafts(
      itemType,
      item.class || typeConfig.defaultCategory,
      item.attributes,
      item.detailed_info?.shipping_coverage || (item.is_shipping_available ? typeConfig.deliveryOptions[0] : 'Ambil Sendiri di Toko (No Shipping)'),
      item.conservation_status || getAvailabilityStatusOptions(itemType)[0].value
    );
    setCustomClass('')
    setShowCustomClassInput(false)
    setCustomHabitat('')
    setShowCustomHabitatInput(false)
    setCustomConservationStatus('')
    setShowCustomConservationStatusInput(false)
    setCustomShippingCoverage('')
    setShowCustomShippingCoverageInput(false)
    const initialImages = item.detailed_info?.images && Array.isArray(item.detailed_info.images) && item.detailed_info.images.length > 0
      ? item.detailed_info.images
      : [item.image_url];
    const initialImageFocus = extractProductImageFocusList(item, initialImages.length);
    setCrudImages(initialImages)
    setCrudImageFiles(initialImages.map(() => null))
    setCrudImageFocus?.(initialImageFocus)
    setUploadProgressText(null)
    setCrudError(null)
    const itemPrice = Number(item.price || 0);
    setIsFreePrice(itemPrice === 0);
    lastPaidPriceRef.current = itemPrice > 0 ? itemPrice : 0;
    setCrudFieldErrors({})
    setView('fauna-editor')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  
}

export async function runFetchSupportTickets(ctx: Record<string, any>, silent: boolean = false, pageToFetch?: number) {
  const {
    adminUser,
    debouncedTicketSearch,
    dynamicPlatformFavicon,
    fetchTicketDetails,
    getAuthHeaders,
    getStoreSlug,
    isFirstTicketLoadRef,
    mobileIsFetchingTicketsRef,
    mobileLastTicketsFetchTimeRef,
    playSupportChime,
    prevTicketMessagesRef,
    readTicketIdsRef,
    selectedTicket,
    setAdminSubTab,
    setLoadingTickets,
    setSelectedTicket,
    setTicketMetrics,
    setTicketTotalItems,
    setTicketTotalPages,
    setTickets,
    showToast,
    ticketFilter,
    ticketLimit,
    ticketPage,
    token,
    unmarkTicketIdRead,
  } = ctx;
  if (pageToFetch === undefined) pageToFetch = ticketPage;

    if (!token) return;
    const now = Date.now();
    // Throttle silent background fetches to at most once every 1200ms
    if (silent && now - mobileLastTicketsFetchTimeRef.current < 1200) {
      return;
    }
    // Prevent concurrent in-flight requests
    if (mobileIsFetchingTicketsRef.current) {
      return;
    }
    mobileIsFetchingTicketsRef.current = true;
    mobileLastTicketsFetchTimeRef.current = now;
    try {
      if (!silent) setLoadingTickets(true);
      const queryParams = new URLSearchParams();
      queryParams.set('page', String(pageToFetch));
      queryParams.set('limit', String(ticketLimit));
      if (ticketFilter !== 'all') {
        queryParams.set('status', ticketFilter);
      }
      if (debouncedTicketSearch.trim()) {
        queryParams.set('q', debouncedTicketSearch.trim());
      }
      const activeSlug = getStoreSlug();
      if (activeSlug) {
        queryParams.set('store_slug', activeSlug);
      }

      const res = await fetch(`${API_BASE}/support/tickets?${queryParams.toString()}`, {
        headers: getAuthHeaders()
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        if (data.pagination) {
          setTicketTotalPages(data.pagination.total_pages || 1);
          setTicketTotalItems(data.pagination.total_items || data.data.length);
        }
        if (data.metrics) {
          setTicketMetrics({
            total: Number(data.metrics.total) || 0,
            active: Number(data.metrics.active) || 0,
            resolved: Number(data.metrics.resolved) || 0
          });
        } else {
          // Client-side fallback if server metrics is not yet provided:
          // Update only when fetching all without search filter to keep counts stable across tab switches
          if (ticketFilter === 'all' && !debouncedTicketSearch.trim()) {
            const allItems = data.data;
            const act = allItems.filter((t: any) => t.status === 'open' || t.status === 'in_progress' || t.status === 'waiting_agent' || t.status === 'waiting_user').length;
            const res = allItems.filter((t: any) => t.status === 'resolved' || t.status === 'closed').length;
            setTicketMetrics({
              total: data.pagination?.total_items || allItems.length,
              active: act,
              resolved: res
            });
          }
        }
        const mappedTickets: SupportTicket[] = data.data.map((t: any) => {
          const msgs = Array.isArray(t.messages) ? t.messages : [];
          const hasUnreadAgent = msgs.some((m: any) => (m.sender_type === 'agent' || m.sender_type === 'support') && !m.read_at);
          const isViewed = selectedTicket?.id === t.id || readTicketIdsRef.current.has(t.id) || readTicketIdsRef.current.has(String(t.id));
          const unreadCount = isViewed ? 0 : (t.unread_count !== undefined ? t.unread_count : (hasUnreadAgent ? msgs.filter((m: any) => (m.sender_type === 'agent' || m.sender_type === 'support') && !m.read_at).length : 0));
          const hasUnread = unreadCount > 0;

          return {
            id: t.id,
            ticket_number: t.ticket_number,
            store_id: t.store_id,
            store_slug: t.store?.slug || (typeof t.store_slug === 'string' ? t.store_slug : undefined),
            store: t.store,
            subject: t.subject,
            category: t.category,
            priority: t.priority,
            status: t.status,
            raw_updated_at: t.updated_at,
            raw_last_message_at: t.last_message_at || t.updated_at,
            unread_count: unreadCount,
            has_unread: hasUnread,
            message_count: typeof t.message_count === 'number' ? t.message_count : msgs.length,
            rating: t.rating,
            rating_comment: t.rating_comment,
            rated_at: t.rated_at,
            sla_due_at: t.sla_due_at,
            sla_breached: t.sla_breached,
            created_at: new Date(t.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
            updated_at: new Date(t.updated_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
            last_message_at: t.last_message_at ? new Date(t.last_message_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : undefined,
            messages: msgs.map((m: any) => normalizeSupportMessage(m, adminUser?.name))
          };
        });

        // Deteksi balasan baru dari CS untuk memicu notifikasi toast & audio chime
        if (!isFirstTicketLoadRef.current) {
          let totalNewIncoming = 0;
          let latestTicket: any = null;
          let latestSnippet = '';

          mappedTickets.forEach(t => {
            const prevCount = prevTicketMessagesRef.current[String(t.id)] || 0;
            const curCount = t.messages.length;
            if (curCount > prevCount && prevCount > 0) {
              const newMsgs = t.messages.slice(prevCount);
              const agentMsgs = newMsgs.filter((m: any) => m.sender === 'agent' || m.sender === 'support');
              if (agentMsgs.length > 0) {
                totalNewIncoming += agentMsgs.length;
                latestTicket = t;
                const lastMsg = agentMsgs[agentMsgs.length - 1];
                latestSnippet = lastMsg?.message ? (lastMsg.message.length > 50 ? lastMsg.message.substring(0, 50) + '...' : lastMsg.message) : '';

                // Jika balasan baru tiba dan pengguna tidak sedang membuka obrolan tiket ini, lepas dari readTicketIdsRef
                if (selectedTicket?.id !== t.id) {
                  if (typeof unmarkTicketIdRead === 'function') {
                    unmarkTicketIdRead(t.id);
                  } else {
                    readTicketIdsRef.current.delete(t.id);
                    readTicketIdsRef.current.delete(String(t.id));
                  }
                }
              }
            }
          });

          if (totalNewIncoming > 0 && latestTicket) {
            const toastText = totalNewIncoming === 1
              ? '1 pesan masuk'
              : `${totalNewIncoming} pesan masuk`;

            const targetTicket = latestTicket;
            showToast(
              toastText,
              'info',
              undefined,
              () => {
                setSelectedTicket(targetTicket);
                fetchTicketDetails(targetTicket.id);
                setAdminSubTab('help');
                const slug = getStoreSlug();
                if (slug) window.history.pushState({}, '', `/${slug}/admin/help?ticket=${targetTicket.id}`);
              }
            );
            playSupportChime();

            if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
              try {
                new Notification('Balasan Baru dari CS Catavor', {
                  body: `Tiket #${(targetTicket as any).ticket_number || targetTicket.id}: ${latestSnippet}`,
                  icon: dynamicPlatformFavicon
                });
              } catch { }
            }
          }
        }

        const counts: Record<string, number> = {};
        mappedTickets.forEach(t => {
          counts[String(t.id)] = t.messages.length;
        });
        prevTicketMessagesRef.current = counts;
        isFirstTicketLoadRef.current = false;

        setTickets(mappedTickets);

        // Sinkronisasi status tiket aktif jika status diupdate oleh CS (tanpa menimpa thread pesan lengkap)
        if (selectedTicket) {
          const updatedActive = mappedTickets.find(t => t.id === selectedTicket.id);
          if (updatedActive && updatedActive.status !== selectedTicket.status) {
            setSelectedTicket((prev: any) => prev ? { ...prev, status: updatedActive.status } : prev);
          }
        }
      }
    } catch (e) {
      console.error("Gagal mengambil daftar tiket support:", e);
    } finally {
      mobileIsFetchingTicketsRef.current = false;
      if (!silent) setLoadingTickets(false);
    }
  
}

export async function runProcessCheckoutSubmission(ctx: Record<string, any>, isFreeCoupon: boolean, overrideToken?: string, planOverride?: string) {
  const {
    appliedCoupon,
    fetchMyQuota,
    fetchNotificationsFromBackend,
    mobileAulaaChannel,
    paymentMethod,
    paymentProofNote,
    paymentProofPreview,
    platformSettings,
    registerBillingCycle,
    registerForm,
    registerPlan,
    selectedPaymentFamily,
    setAdminUser,
    setIsPasswordChanged,
    setMobileGatewayDisruption,
    setMobileGatewayPhase,
    setMobileGatewayRedirectUrl,
    setPendingCheckoutIsFree,
    setPendingCheckoutPlanOverride,
    setRegOTPCooldown,
    setRegOtpNextAction,
    setRegOtpNotice,
    setRegisterError,
    setRegisterLoading,
    setRegisterPlan,
    setSettingsForm,
    setShowRegOTPModal,
    setToken,
    setUserStores,
    setVerificationToken,
    settings,
    showToast,
    verificationToken,
  } = ctx;

    const waCheck = validateStoreWhatsAppNumber(registerForm.whatsapp_number || '');
    if (!waCheck.valid) {
      const msg = waCheck.message || 'Nomor WhatsApp bisnis wajib diisi.';
      setRegisterError(msg);
      showToast(msg, 'error');
      return;
    }

    const mergedCheckoutSettings = { ...(settings || {}), ...platformSettings };
    const { isMaintenance: checkoutMaintenance } = resolveEnabledPaymentFamilies(mergedCheckoutSettings);
    const activeFamily = resolveEffectiveCheckoutFamily(selectedPaymentFamily, mergedCheckoutSettings);
    const isAulaaSelected = !checkoutMaintenance && activeFamily === 'gateway_aulaa';
    if (!isFreeCoupon && checkoutMaintenance) {
      const msg = 'Sistem pembayaran sedang dalam pemeliharaan sementara.';
      setRegisterError(msg);
      showToast(msg, 'error');
      return;
    }
    if (!isFreeCoupon && !isAulaaSelected && !paymentProofPreview) {
      const msg = 'Bukti transfer / pembayaran wajib diunggah sebelum melanjutkan.';
      setRegisterError(msg);
      showToast(msg, 'error');
      return;
    }

    const effectivePlan = planOverride || (isFreeCoupon && registerPlan === 'free' ? 'free' : registerPlan);
    if (planOverride === 'free') {
      setRegisterPlan('free');
    }

    const effectiveToken = !registerForm.google_id
      ? (overrideToken || getStoredRegistrationToken(registerForm.email) || (verificationToken && getStoredRegistrationToken(registerForm.email) ? verificationToken : ''))
      : '';
    if (!registerForm.google_id && !effectiveToken) {
      setPendingCheckoutIsFree(isFreeCoupon);
      setPendingCheckoutPlanOverride(planOverride);
      setRegisterLoading(true);
      setRegisterError(null);
      try {
        const otpRes = await sendRegistrationOtpApi(API_BASE, registerForm.email, registerForm.name);
        if (!otpRes.ok && otpRes.status !== 429) {
          setRegisterError(otpRes.message);
          showToast(otpRes.message, 'error');
          return;
        }
        setRegOtpNotice(otpRes.status === 429 ? otpRes.message : null);
        setRegOTPCooldown(otpRes.ok ? 60 : 30);
        setRegOtpNextAction('checkout_submit');
        setShowRegOTPModal(true);
      } finally {
        setRegisterLoading(false);
      }
      return;
    }

    setPendingCheckoutIsFree(isFreeCoupon);
    setPendingCheckoutPlanOverride(planOverride);
    setRegisterLoading(true);
    setRegisterError(null);
    if (isAulaaSelected && !isFreeCoupon) {
      setMobileGatewayDisruption(null);
      setMobileGatewayRedirectUrl(null);
      setMobileGatewayPhase('connecting');
    }
    try {
      const isAulaa = isAulaaSelected;
      const payload = {
        ...registerForm,
        whatsapp_number: waCheck.normalized,
        verification_token: !registerForm.google_id ? effectiveToken : undefined,
        plan: effectivePlan,
        billing_cycle: registerBillingCycle,
        coupon_code: appliedCoupon?.code || '',
        payment_method: isFreeCoupon ? 'free' : (isAulaa ? mobileAulaaChannel : paymentMethod),
        payment_mode: isFreeCoupon ? 'free' : (isAulaa ? 'gateway_aulaa' : resolveOrderPaymentModeForManual(paymentMethod)),
        payment_status: isFreeCoupon ? 'approved' : 'pending_approval',
        payment_proof_url: isFreeCoupon ? null : paymentProofPreview,
        payment_note: paymentProofNote || undefined,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'
      };

      const res = await fetch(`${API_BASE}/register`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setVerificationToken(null);
        clearStoredRegistrationToken();
        clearRegistrationDrafts();
        markClientSessionActive();
        localStorage.setItem('catavor_user', JSON.stringify(data.user));
        if (data.stores && Array.isArray(data.stores)) {
          localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
          setUserStores(data.stores);
        }
        localStorage.setItem('catavor_password_changed', 'true');

        const initialTheme = data.user?.store_theme || 'navy';
        const initialWA = data.user?.whatsapp_number || waCheck.normalized;
        applyMerchantAdminTheme();
        setSettingsForm((prev: any) => ({ ...prev, store_theme: initialTheme, whatsapp_number: initialWA }));

        if (data.user?.store_slug) {
          saveUserActiveSlug(data.user.id, data.user.store_slug);
          localStorage.setItem('catavor_active_slug', data.user.store_slug);
          try { sessionStorage.setItem('catavor_active_slug_selected', data.user.store_slug); } catch {}
        }
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user?.id || '0', token: COOKIE_SESSION_MARKER });
        if (data.payment_url) {
          setMobileGatewayRedirectUrl(data.payment_url);
          setMobileGatewayPhase('redirecting');
          window.setTimeout(() => {
            window.location.href = data.payment_url;
          }, 450);
          return;
        }
        if (data.requires_payment_action || (isAulaa && !isFreeCoupon)) {
          const copy = buildGatewayIssueCopy(mergedCheckoutSettings, 'link_missing', { allowFreePlan: true });
          setMobileGatewayDisruption({
            code: 'GATEWAY_LINK_MISSING',
            channel: mobileAulaaChannel,
            message: copy.message,
            manualFallbackAvailable: copy.manualAvailable
          });
          setMobileGatewayPhase('disrupted');
          return;
        }
        if (data.user?.store_slug) {
          window.location.href = appendViewParam(`/${data.user.store_slug}/admin`);
          return;
        }
        setToken(COOKIE_SESSION_MARKER);
        setAdminUser(data.user);
        setIsPasswordChanged(true);
        fetchMyQuota(true);
        fetchNotificationsFromBackend(1, false);
      } else {
        if (!registerForm.google_id && isVerificationTokenErrorResponse(res.status, data?.message)) {
          setMobileGatewayPhase('idle');
          clearStoredRegistrationToken();
          setVerificationToken(null);
          const otpRes = await sendRegistrationOtpApi(API_BASE, registerForm.email, registerForm.name);
          setRegOtpNotice(otpRes.ok ? data.message : otpRes.message);
          setRegOTPCooldown(otpRes.ok ? 60 : 30);
          setRegOtpNextAction('checkout_submit');
          setShowRegOTPModal(true);
          return;
        }
        if (isAulaa && !isFreeCoupon && (data?.gateway_error || data?.code === 'GATEWAY_NOT_CONFIGURED' || data?.code === 'GATEWAY_UNAVAILABLE')) {
          const copy = buildGatewayIssueCopy(mergedCheckoutSettings, 'disruption', {
            allowFreePlan: true,
            serverManualFallback: typeof data?.manual_fallback_available === 'boolean' ? data.manual_fallback_available : undefined
          });
          setMobileGatewayDisruption({
            code: data?.code,
            channel: mobileAulaaChannel,
            message: data?.message || copy.message,
            manualFallbackAvailable: copy.manualAvailable
          });
          setMobileGatewayPhase('disrupted');
          return;
        }
        setMobileGatewayPhase('idle');
        if (data.errors) {
          const firstErr = Object.values(data.errors)[0] as string[];
          const msg = firstErr[0] || 'Gagal memproses pendaftaran.';
          setRegisterError(msg);
          showToast(msg, 'error');
        } else {
          const msg = data.error || data.message || 'Pendaftaran gagal.';
          setRegisterError(msg);
          showToast(msg, 'error');
        }
      }
    } catch (err) {
      console.error(err);
      const msg = 'Koneksi terputus. Pastikan server backend Catavor aktif.';
      setRegisterError(msg);
      showToast(msg, 'error');
    } finally {
      setRegisterLoading(false);
    }
  
}

export async function runHandleSettingsSave(ctx: Record<string, any>, e?: React.FormEvent, forceConfirmSlug: boolean = false) {
  const {
    adminUser,
    fetchMyQuota,
    getAuthHeaders,
    getStoreSlug,
    handleUnauthorized,
    mobileSettingsTab,
    pendingStoreCover,
    pendingStoreLogo,
    setMobileSettingsTab,
    setPendingStoreCover,
    setPendingStoreLogo,
    setSettings,
    setSettingsFieldErrors,
    setSettingsForm,
    setSettingsLoading,
    setSettingsSuccess,
    setShowSlugConfirmModal,
    setStoreSlug,
    setToken,
    setUserStores,
    settings,
    settingsForm,
    settingsSlug,
    showToast,
    slugCheckMessage,
    slugCheckStatus,
    storeSlug,
    userStores,
  } = ctx;

    if (e) e.preventDefault()
    if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
      showToast('Pengaturan nonaktif: toko dibekukan', 'error');
      return;
    }

    const currentNormalized = ((settings as any)?.slug || storeSlug || '').toLowerCase();
    const cleanNewSlug = settingsSlug.trim().toLowerCase();

    let whatsappNumber = settingsForm.whatsapp_number;
    if (whatsappNumber !== settings.whatsapp_number) {
      const contacts = parseWAContacts(whatsappNumber, 'draft');
      const { error, index, value } = prepareWhatsAppContacts(contacts);
      if (error) {
        const key = `settings_wa_${index}`;
        const message = error;
        setSettingsFieldErrors({ [key]: message });
        if (mobileSettingsTab !== 'contact') setMobileSettingsTab('contact');
        focusFieldByKey(key);
        showToast(message, 'error');
        return;
      }
      whatsappNumber = value;
    }

    const validation = validateStoreSettingsFields({
      storeTitle: settingsForm.store_title || '',
      slug: cleanNewSlug,
      currentSlug: currentNormalized,
      slugCheckStatus,
      slugCheckMessage,
      storeSlogan: settingsForm.store_slogan || '',
      officialWebsite: settingsForm.official_website || '',
      socialLinks: safeParseArrayJson<SocialLinkInput>(settingsForm.social_links),
      aboutCards: safeParseArrayJson<AboutCardInput>(settingsForm.about_cards),
    });
    if (!validation.valid) {
      setSettingsFieldErrors(validation.errors);
      if (validation.targetTab && mobileSettingsTab !== validation.targetTab) {
        setMobileSettingsTab(validation.targetTab);
      }
      if (validation.firstErrorKey) {
        setTimeout(() => focusFieldByKey(validation.firstErrorKey!, document), 60);
      }
      const specificMsg =
        (validation.firstErrorKey && validation.errors[validation.firstErrorKey]) ||
        'Mohon periksa kembali kolom pengaturan yang masih kosong atau tidak valid.';
      showToast(specificMsg, 'error');
      return;
    }
    setSettingsFieldErrors({});

    // If slug changed, ask for confirmation
    if (cleanNewSlug && cleanNewSlug !== currentNormalized && !forceConfirmSlug) {
      setShowSlugConfirmModal(true);
      return;
    }

    setSettingsLoading(true)
    setSettingsSuccess(null)
    const uploadedKeysToRollback: string[] = [];
    const currentLogoSlug = getStoreSlug() || (window.location.pathname.toLowerCase().includes('/admin') && !isPlatformAdmin(adminUser) ? (storeSlug || adminUser?.store_slug) : storeSlug) || '';
    const logoUploadHeaders: Record<string, string> = {
      Accept: 'application/json',
      ...(currentLogoSlug ? { 'X-Store-Slug': currentLogoSlug } : {}),
    };
    try {
      const rawLogoValue =
        typeof settingsForm.store_logo_url === 'string' && /^data:image\//i.test(settingsForm.store_logo_url.trim()) && !pendingStoreLogo
          ? (typeof settings?.store_logo_url === 'string' && !/^data:image\//i.test(settings.store_logo_url.trim())
              ? settings.store_logo_url
              : '')
          : settingsForm.store_logo_url;
      const resolvedLogo = await resolveOrUploadDeferredImage({
        currentValue: rawLogoValue,
        staged: pendingStoreLogo,
        uploadOpts: {
          endpoint: `${API_BASE}/storage/upload?category=branding${currentLogoSlug ? `&slug=${encodeURIComponent(currentLogoSlug)}` : ''}`,
          headers: logoUploadHeaders,
        },
      });
      if (resolvedLogo.uploadedKey) uploadedKeysToRollback.push(resolvedLogo.uploadedKey);

      const resolvedCover = await resolveOrUploadDeferredImage({
        currentValue: settingsForm.store_cover_url || '',
        staged: pendingStoreCover || null,
        uploadOpts: {
          endpoint: `${API_BASE}/storage/upload?category=branding&variant=store_cover${currentLogoSlug ? `&slug=${encodeURIComponent(currentLogoSlug)}` : ''}`,
          headers: logoUploadHeaders,
        },
      });
      if (resolvedCover.uploadedKey) uploadedKeysToRollback.push(resolvedCover.uploadedKey);

      setPendingStoreLogo(null);
      if (setPendingStoreCover) setPendingStoreCover(null);
      setSettingsForm((prev: any) => ({
        ...prev,
        store_logo_url: resolvedLogo.finalUrl,
        store_cover_url: resolvedCover.finalUrl,
      }));

      // Decode arrays from JSON string for backend validation
      const payload = {
        ...settingsForm,
        whatsapp_number: whatsappNumber,
        store_logo_url: resolvedLogo.finalUrl,
        store_cover_url: resolvedCover.finalUrl,
        store_cover_position: settingsForm.store_cover_position || 'center',
        slug: cleanNewSlug || currentNormalized,
        about_cards: settingsForm.about_cards ? JSON.parse(settingsForm.about_cards) : [],
        social_links: settingsForm.social_links ? JSON.parse(settingsForm.social_links) : []
      };

      const res = await fetch(`${API_BASE}/stores/update`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload)
      })
      const data = await res.json()
      if (res.ok && data.success) {
        fetchMyQuota()
        const store = data.data;
        const updated = {
          slug: store.slug || cleanNewSlug || currentNormalized,
          whatsapp_number: store.whatsapp_number || '',
          store_slogan: store.store_slogan || '',
          promo_banner: store.promo_banner || '',
          articles_enabled: '0',
          about_title: store.about_title || '',
          about_slogan: store.about_slogan || '',
          about_description: store.about_description || '',
          about_cards: store.about_cards ? JSON.stringify(store.about_cards) : '',
          about_location: store.about_location || '',
          about_hours: store.about_hours || '',
          show_hours: store.show_hours !== undefined ? Boolean(store.show_hours) : false,
          about_disclaimer: store.about_disclaimer || '',
          social_links: store.social_links ? JSON.stringify(store.social_links) : '',
          official_website: store.official_website || '',
          store_title: store.store_title || 'Catavor',
          store_logo_url: store.store_logo_url || '',
          store_cover_url: store.store_cover_url || '',
          store_cover_position: store.store_cover_position || 'center',
          store_theme: store.store_theme || settingsForm.store_theme || 'navy',
          theme_config: store.theme_config || settingsForm.theme_config || null,
          timezone: store.timezone || settingsForm.timezone || DEFAULT_TIMEZONE,
        }
        setSettings((prev: any) => ({ ...(prev || {}), ...updated }))
        setSettingsForm((prev: any) => ({ ...(prev || {}), ...updated }))
        setShowSlugConfirmModal(false);

        try {
          const slug = store.slug || getStoreSlug();
          if (slug) {
            invalidateStoreProfileCache(slug);
            cacheLogoAsBase64(slug, updated.store_logo_url);
            localStorage.setItem(`catavor_store_${slug.toLowerCase()}`, JSON.stringify(updated));
            writeCachedPublicStoreTheme(slug, updated.store_theme, {
              store_title: updated.store_title,
              store_logo_url: updated.store_logo_url,
              theme_config: updated.theme_config,
            });
          }
          localStorage.setItem('catavor_settings', JSON.stringify(updated));
        } catch { }

        applyPublicStoreTheme(updated.store_theme, { themeConfig: updated.theme_config });

        if (data.slug_changed && data.new_slug) {
          const newSlug = data.new_slug;
          recordRenamedSlugAlias(currentNormalized, newSlug);
          if (data.authenticated || data.slug_changed) {
            try {
              markClientSessionActive();
            } catch { }
            setToken(COOKIE_SESSION_MARKER);
          }
          apiClient.invalidate();
          invalidateStoreProfileCache(currentNormalized);
          invalidateStoreProfileCache(newSlug);
          if (ctx.mobileLastLoadedSlugRef) {
            ctx.mobileLastLoadedSlugRef.current = newSlug.toLowerCase();
          }
          setStoreSlug(newSlug);
          const updatedStores = (userStores || []).map((s: any) => s.id === store.id ? { ...s, slug: newSlug } : s);
          setUserStores(updatedStores);
          const currentUserId = adminUser?.id;
          if (adminUser) {
            const nextUser = { ...adminUser, store_slug: newSlug };
            try { localStorage.setItem('catavor_user', JSON.stringify(nextUser)); } catch { }
            ctx.setAdminUser?.(nextUser);
          }
          try {
            if (currentUserId) {
              saveUserActiveSlug(currentUserId, newSlug);
              broadcastAuthEvent({ type: 'STORE_CHANGED', userId: currentUserId, slug: newSlug, token: COOKIE_SESSION_MARKER });
            }
            localStorage.setItem('catavor_active_slug', newSlug);
            sessionStorage.setItem('catavor_active_slug_selected', newSlug);
            localStorage.setItem('catavor_stores', JSON.stringify(updatedStores));
            const currentPath = window.location.pathname;
            const updatedPath = currentPath.replace(new RegExp(`^/${currentNormalized}\\b`, 'i'), `/${newSlug}`);
            replaceUrlAfterModalClose(updatedPath && updatedPath !== currentPath ? `${updatedPath}${window.location.search}` : `/${newSlug}/admin/settings`);
          } catch { }
          showToast(`Tautan toko berhasil diperbarui ke catavor.com/${newSlug}!`);
        } else {
          showToast('Pengaturan & identitas katalog berhasil disimpan!');
        }
      } else {
        for (const k of uploadedKeysToRollback) {
          await rollbackUploadedStorageObject({ key: k, headers: logoUploadHeaders, apiBase: API_BASE });
        }
        if (res.status === 401) {
          handleUnauthorized()
        } else {
          showToast(data.message || 'Gagal menyimpan pengaturan.', 'error')
        }
      }
    } catch (err: any) {
      for (const k of uploadedKeysToRollback) {
        await rollbackUploadedStorageObject({ key: k, headers: logoUploadHeaders, apiBase: API_BASE });
      }
      console.error(err)
      showToast(err?.message || 'Koneksi internet bermasalah. Gagal menyimpan pengaturan.', 'error')
    } finally {
      setSettingsLoading(false)
    }
  
}

export async function runHandleSwitchStore(ctx: Record<string, any>, targetSlug: string, overrideToken?: string) {
  const {
    adminUser,
    fetchMyQuota,
    handleUnauthorized,
    isFirstTimeLogin,
    loadData,
    mobileLastLoadedSlugRef,
    setActiveTab,
    setAdminSubTab,
    setAdminUser,
    setError,
    setFaunas,
    setIsDetailActive,
    setIsFirstTimeLogin,
    setPortalTab,
    setSelectedFauna,
    setServerAdminItems,
    setServerCatalogItems,
    setSettings,
    setSettingsForm,
    setShowStoreSwitcherModal,
    setStoreChooserComplianceAlert,
    setStoreSlug,
    setSwitchingStoreSlug,
    setToken,
    setUserStores,
    setView,
    showToast,
    storeSlug,
    token,
  } = ctx;

    if (!targetSlug) return;
    let activeAuthToken = overrideToken || (() => {
      try {
        return getClientSessionMarker();
      } catch {
        return null;
      }
    })() || token;
    if (!activeAuthToken || isTokenExpired(activeAuthToken)) {
      const refreshed = await trySilentCookieRefresh();
      if (refreshed) {
        activeAuthToken = refreshed;
        setToken(COOKIE_SESSION_MARKER);
      }
    }
    if (!activeAuthToken) {
      handleUnauthorized('Sesi Anda telah berakhir demi keamanan. Silakan login kembali.');
      return;
    }

    setIsFirstTimeLogin(false);
    const onChooserPath = typeof window !== 'undefined' && isCatalogChooserRoute(window.location.pathname);
    if (storeSlug && targetSlug.toLowerCase() === storeSlug.toLowerCase() && !isFirstTimeLogin && !onChooserPath && !hasPendingCatalogChooserNotice()) {
      setShowStoreSwitcherModal(false);
      setView('tabs');
      setActiveTab('admin');
      if (typeof window !== 'undefined') {
        const path = window.location.pathname.toLowerCase();
        if (isCatalogChooserRoute(path) || path.includes('/catalogs') || !path.startsWith(`/${targetSlug.toLowerCase()}`)) {
          window.history.pushState({}, '', appendViewParam(`/${targetSlug}/admin`));
        }
      }
      return;
    }
    setSwitchingStoreSlug(targetSlug);
    try {
      const performSwitch = (_bearer: string) => fetch(`${API_BASE}/user/stores/switch`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ slug: targetSlug })
      });

      let res = await performSwitch(activeAuthToken);
      if (res.status === 401) {
        const latestStored = (() => {
          try { return getClientSessionMarker(); } catch { return null; }
        })();
        if (latestStored && latestStored !== activeAuthToken && !isTokenExpired(latestStored)) {
          activeAuthToken = latestStored;
          setToken(latestStored);
          res = await performSwitch(latestStored);
        } else {
          const refreshed = await trySilentCookieRefresh();
          if (refreshed) {
            activeAuthToken = refreshed;
            setToken(COOKIE_SESSION_MARKER);
            res = await performSwitch(refreshed);
          }
        }
      }

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        clearCatalogChooserNotice();
        apiClient.invalidate();
        invalidateStoreProfileCache();

        const nextToken = COOKIE_SESSION_MARKER;
        if (!data.mfa_required && !data.mfa_setup_required) {
          markClientSessionActive();
          setToken(COOKIE_SESSION_MARKER);
        }
        if (data.user) {
          localStorage.setItem('catavor_user', JSON.stringify(data.user));
          setAdminUser(data.user);
        } else if (adminUser) {
          const updatedUser = {
            ...adminUser,
            store_slug: data.active_store?.slug || targetSlug,
            store_title: data.active_store?.store_title || adminUser.store_title,
            store_theme: data.active_store?.store_theme || adminUser.store_theme,
            store_plan: data.active_store?.plan || adminUser.store_plan,
            payment_status: data.active_store?.payment_status || adminUser.payment_status,
          };
          localStorage.setItem('catavor_user', JSON.stringify(updatedUser));
          setAdminUser(updatedUser);
        }
        if (data.stores) {
          localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
          setUserStores(data.stores);
        }

        const isTargetSuspended = Boolean(
          data.active_store?.is_suspended ||
          data.active_store?.dormancy_status === 'suspended' ||
          (data.stores && Array.isArray(data.stores) && data.stores.some((s: any) => s.slug?.toLowerCase() === targetSlug.toLowerCase() && (s.is_suspended || s.dormancy_status === 'suspended')))
        );
        if (isTargetSuspended) {
          try { sessionStorage.setItem(`catavor_store_suspended_${targetSlug.toLowerCase()}`, '1'); } catch { }
          setSettings((prev: any) => ({
            ...prev,
            is_suspended: true,
            dormancy_status: 'suspended'
          }));
        }

        const newTheme = data.active_store?.store_theme || data.user?.store_theme || 'navy';
        applyMerchantAdminTheme();
        const switchedSeed = buildFreshStoreSettingsSeed(data.active_store, targetSlug, newTheme);
        setSettings(switchedSeed);
        setSettingsForm(switchedSeed);
        try {
          localStorage.setItem(`catavor_store_${targetSlug.toLowerCase()}`, JSON.stringify(switchedSeed));
          localStorage.setItem('catavor_settings', JSON.stringify(switchedSeed));
          sessionStorage.removeItem('catavor_merchant_active_ticket_id');
          sessionStorage.removeItem('catavor_merchant_active_ticket_data');
          sessionStorage.removeItem('catavor_active_notification_id');
          sessionStorage.removeItem('catavor_active_notification_data');
        } catch { }
        ctx.setPendingStoreLogo?.(null);
        ctx.setPendingStoreCover?.(null);
        ctx.setSettingsFieldErrors?.({});
        ctx.setSettingsSuccess?.(null);
        ctx.setShowSlugConfirmModal?.(false);
        ctx.setStoreQuota?.(null);
        ctx.setAnalyticsData?.(null);
        ctx.setCatalogMetrics?.(null);
        ctx.setTickets?.([]);
        ctx.setSelectedTicket?.(null);
        ctx.setInitialSubscriptionOrders?.(null);
        ctx.setInitialProofOrder?.(null);
        ctx.setInitialProofUrl?.(null);
        ctx.setInlineStoreWaNumber?.('');
        ctx.setInlineStoreWaError?.(null);
        ctx.resetCrudState?.();
        setFaunas?.([]);
        setServerAdminItems?.(null);
        setServerCatalogItems?.([]);
        setSelectedFauna?.(null);
        setIsDetailActive?.(false);
        setError?.(null);
        if (mobileLastLoadedSlugRef) {
          mobileLastLoadedSlugRef.current = '';
        }

        const currentUserId = data.user?.id || adminUser?.id;
        if (currentUserId) {
          saveUserActiveSlug(currentUserId, targetSlug);
          broadcastAuthEvent({ type: 'STORE_CHANGED', userId: currentUserId, slug: targetSlug, token: nextToken });
        } else {
          try {
            localStorage.setItem('catavor_active_slug', targetSlug);
            sessionStorage.setItem('catavor_active_slug_selected', targetSlug);
          } catch { }
        }
        setStoreSlug(targetSlug);
        setShowStoreSwitcherModal(false);
        setStoreChooserComplianceAlert(null);
        setView('tabs');
        setActiveTab('admin');
        setAdminSubTab('menu');
        setPortalTab('home');
        window.history.pushState({}, '', appendViewParam(`/${targetSlug}/admin`));
        await loadData(targetSlug);
        fetchMyQuota?.(true);
        showToast(`Beralih ke profil katalog "${data.active_store?.store_title || targetSlug}"`, 'success');
      } else if (res.status === 401) {
        handleUnauthorized(data?.message || 'Sesi Anda telah berakhir demi keamanan. Silakan login kembali.');
      } else {
        showToast(data.message || 'Gagal beralih profil katalog', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan koneksi saat beralih profil katalog', 'error');
    } finally {
      setSwitchingStoreSlug(null);
    }
  
}

export async function runHandleOpenAppealTicket(ctx: Record<string, any>, notifItem: any) {
  const {
    fetchSupportTickets,
    fetchTicketDetails,
    getAuthHeaders,
    getStoreSlug,
    handleStartOrOpenAppeal,
    isSuspendedAccountState,
    setAdminSubTab,
    setIsCreatingTicket,
    setNewTicketForm,
    setSelectedNotification,
    setSelectedTicket,
    showToast,
    storeSlug,
    tickets,
    token,
    userStores,
  } = ctx;

    const modCase = parseModerationCase(notifItem);
    if (!modCase.isAppealEligible) {
      showToast('Sanksi pemblokiran/penghapusan permanen bersifat final dan tidak menerima pengajuan banding.', 'error');
      return;
    }

    if (isSuspendedAccountState) {
      setSelectedNotification(null);
      handleStartOrOpenAppeal();
      return;
    }

    const slug = storeSlug || getStoreSlug() || '';
    const currentStoreSlug = slug.toLowerCase();
    const currentStoreObj = userStores?.find((s: any) => s.slug?.toLowerCase() === currentStoreSlug);
    const currentStoreId = currentStoreObj?.id;

    // SaaS Best Practice: Jika permohonan banding sudah diajukan dan sedang aktif, langsung arahkan ke ruang obrolan tiket tersebut
    let existingAppeal = tickets.find((t: any) => {
      const isCurrentStore = (!t.store_id && !currentStoreId) ||
        (currentStoreId && t.store_id === currentStoreId) ||
        (t.store?.slug || '').toLowerCase() === currentStoreSlug;
      if (!isCurrentStore) return false;
      const cat = (t.category || '').toLowerCase();
      return cat === 'appeal' ||
        cat === 'catalog_help' ||
        cat === 'compliance' ||
        (t.subject || '').toLowerCase().includes('banding') ||
        (t.subject || '').toLowerCase().includes('pembekuan') ||
        (t.subject || '').toLowerCase().includes('suspend');
    });

    // Fallback Eager Check: Jika tickets di memori belum selesai dimuat, ambil langsung dari backend tanpa menunda
    if (!existingAppeal && token) {
      try {
        const queryParams = new URLSearchParams();
        queryParams.set('page', '1');
        queryParams.set('limit', '20');
        if (slug) queryParams.set('store_slug', slug);
        const res = await fetch(`${API_BASE}/support/tickets?${queryParams.toString()}`, {
          headers: getAuthHeaders()
        });
        const resJson = await res.json();
        if (resJson.success && Array.isArray(resJson.data)) {
          existingAppeal = resJson.data.find((t: any) => {
            const isCurrentStore = (!t.store_id && !currentStoreId) ||
              (currentStoreId && t.store_id === currentStoreId) ||
              (t.store?.slug || '').toLowerCase() === currentStoreSlug;
            if (!isCurrentStore) return false;
            const cat = (t.category || '').toLowerCase();
            return cat === 'appeal' ||
              cat === 'catalog_help' ||
              cat === 'compliance' ||
              (t.subject || '').toLowerCase().includes('banding') ||
              (t.subject || '').toLowerCase().includes('pembekuan') ||
              (t.subject || '').toLowerCase().includes('suspend');
          });
          if (existingAppeal) {
            fetchSupportTickets(true);
          }
        }
      } catch { }
    }

    if (existingAppeal) {
      setSelectedTicket(existingAppeal);
      fetchTicketDetails(existingAppeal.id);
      setAdminSubTab('help');
      setIsCreatingTicket(false);
      setSelectedNotification(null);
      showToast('Membuka obrolan banding kepatuhan...', 'info');
      if (slug) {
        window.history.pushState({}, '', `/${slug}/admin/appeal`);
      }
      return;
    }

    const reportCode = modCase.reportNumber || 'RPT-MODERASI';
    const entityLabel = modCase.targetName || (modCase.targetType === 'store' ? 'Profil Katalog' : 'Item Katalog');

    const appealSubject = `[Banding Kepatuhan] Sanggahan Tindakan atas ${entityLabel} (#${reportCode})`;
    const appealMessage = `Yth. Tim Kepatuhan & Keamanan Catavor (Trust & Safety),

Saya bermaksud mengajukan permohonan banding resmi dan klarifikasi atas tindakan moderasi yang dijatuhkan pada entitas kami:
• Nomor Kasus / Tiket: #${reportCode}
• Entitas Terdampak: ${entityLabel} (${modCase.targetType === 'store' ? 'Profil Katalog' : 'Item Katalog'})
• Kategori Dugaan Pelanggaran: ${modCase.reason}
• Catatan Peninjau Kepatuhan: "${modCase.notes || 'Penonaktifan sementara sesuai standar kebijakan'}"

---
Penjelasan & Argumen Sanggahan:
[Mohon jelaskan secara terperinci alasan mengapa item atau profil usaha Anda telah memenuhi ketentuan atau jika ada kesalahpahaman data]

Tindakan Korektif yang Telah Dilakukan:
[Jelaskan perubahan judul, deskripsi, kepemilikan izin, atau bukti legalitas yang telah Anda lengkapi]

Dokumen & Bukti Pendukung:
- Saya bersedia melampirkan foto fisik item/unit asli, bukti izin edar resmi / sertifikasi, atau dokumen keabsahan lainnya pada ruang tiket ini.

Mohon bantuan peninjauan ulang (re-evaluation) agar status visibilitas dapat segera dipulihkan. Terima kasih atas pengertian dan kerjasamanya.`;

    setNewTicketForm({
      subject: appealSubject,
      category: 'compliance',
      priority: 'high',
      message: appealMessage
    });

    setAdminSubTab('help');
    setIsCreatingTicket(true);
    setSelectedTicket(null);
    setSelectedNotification(null);
    showToast('Formulir banding kepatuhan telah disiapkan secara otomatis.', 'success');
    if (slug) {
      window.history.pushState({}, '', `/${slug}/admin/appeal`);
    }
  
}

export async function runHandleSaveBackupPassword(ctx: Record<string, any>, e?: React.FormEvent, googleReauthTokenArg?: string) {
  const {
    adminUser,
    backupPasswordForm,
    getAuthHeaders,
    profileForm,
    profileOtpCode,
    profilePasswordMode,
    setAdminUser,
    setBackupPasswordError,
    setBackupPasswordForm,
    setBackupPasswordLoading,
    setBackupPasswordSuccess,
    setMfaStepUpAction,
    setProfileOtpCode,
    setProfilePasswordMode,
    setShowBackupConfirmPasswordText,
    setShowBackupCurrentPasswordText,
    setShowBackupPasswordText,
    setToken,
    showToast,
  } = ctx;

    if (e) e.preventDefault();
    const isUpdating = Boolean((adminUser as any)?.has_custom_password);
    if (isUpdating) {
      if (profilePasswordMode === 'standard' && !backupPasswordForm.current_password) {
        const msg = 'Kata sandi saat ini wajib diisi.';
        setBackupPasswordError(msg);
        showToast(msg, 'error');
        return;
      }
      if (profilePasswordMode === 'otp' && (!profileOtpCode || profileOtpCode.trim().length !== 6)) {
        const msg = 'Kode verifikasi OTP harus berjumlah 6 digit angka.';
        setBackupPasswordError(msg);
        showToast(msg, 'error');
        return;
      }
    }
    const pass = backupPasswordForm.password || '';
    if (pass.length < 10) {
      const msg = 'Kata sandi minimal 10 karakter.';
      setBackupPasswordError(msg);
      showToast(msg, 'error');
      return;
    }
    if (new TextEncoder().encode(pass).length > 72) {
      const msg = 'Kata sandi maksimal 72 karakter/byte.';
      setBackupPasswordError(msg);
      showToast(msg, 'error');
      return;
    }
    if (pass.length < 15) {
      const hasLetter = /[a-zA-Z]/.test(pass);
      const hasNumberOrSymbol = /[0-9]/.test(pass) || /[^a-zA-Z0-9\s]/.test(pass);
      if (!hasLetter || !hasNumberOrSymbol) {
        const msg = 'Kata sandi 10-14 karakter harus mengombinasikan huruf dengan angka atau simbol.';
        setBackupPasswordError(msg);
        showToast(msg, 'error');
        return;
      }
    }
    if (pass !== backupPasswordForm.confirm_password) {
      const msg = 'Konfirmasi kata sandi tidak cocok.';
      setBackupPasswordError(msg);
      showToast(msg, 'error');
      return;
    }
    if (backupPasswordForm.current_password && pass === backupPasswordForm.current_password) {
      const msg = 'Kata sandi baru tidak boleh sama dengan kata sandi saat ini.';
      setBackupPasswordError(msg);
      showToast(msg, 'error');
      return;
    }
    const googleReauthToken = String(googleReauthTokenArg || '').trim();
    if (!isUpdating && !googleReauthToken) {
      const msg = 'Verifikasi ulang akun Google wajib diselesaikan sebelum menyetel kata sandi cadangan pertama.';
      setBackupPasswordError(msg);
      showToast(msg, 'error');
      return { ok: false, reauthRequired: true };
    }
    setBackupPasswordLoading(true);
    setBackupPasswordError(null);
    setBackupPasswordSuccess(null);
    try {
      const payload: any = {
        name: profileForm.name || (adminUser as any)?.name || 'Admin',
        password: backupPasswordForm.password,
        confirm_password: backupPasswordForm.confirm_password
      };
      if (isUpdating) {
        if (profilePasswordMode === 'otp') {
          payload.otp = profileOtpCode.trim();
        } else {
          payload.current_password = backupPasswordForm.current_password;
        }
      } else if (googleReauthToken) {
        payload.google_reauth_token = googleReauthToken;
      }
      const applyMobilePwdSuccess = (data: any) => {
        if (!data.mfa_required && !data.mfa_setup_required) {
          markClientSessionActive();
          setToken(COOKIE_SESSION_MARKER);
        }
        const successMsg = isUpdating ? 'Kata sandi akun berhasil diperbarui!' : 'Kata sandi akun cadangan berhasil disimpan!';
        setBackupPasswordSuccess(successMsg);
        showToast(successMsg, 'success');
        setBackupPasswordForm({ current_password: '', password: '', confirm_password: '' });
        setShowBackupCurrentPasswordText(false);
        setShowBackupPasswordText(false);
        setShowBackupConfirmPasswordText(false);
        setProfileOtpCode('');
        setProfilePasswordMode('standard');
        if (data.user) {
          const updatedUser = { ...(adminUser || {}), ...data.user, has_custom_password: true };
          setAdminUser(updatedUser);
          localStorage.setItem('catavor_user', JSON.stringify(updatedUser));
        } else if (adminUser) {
          const updatedUser = { ...adminUser, has_custom_password: true };
          setAdminUser(updatedUser);
          localStorage.setItem('catavor_user', JSON.stringify(updatedUser));
        }
      };
      const res = await fetch(`${API_BASE}/profile`, {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        applyMobilePwdSuccess(data);
        return { ok: true };
      } else if (res.status === 428 && data.code === 'MFA_STEP_UP_REQUIRED') {
        setMfaStepUpAction({
          email: (adminUser as any)?.email || 'akun Anda',
          execute: async (mfaCode: any, factorType: any) => {
            const stepRes = await fetch(`${API_BASE}/profile`, {
              method: 'POST',
              credentials: 'include',
              headers: getAuthHeaders(),
              body: JSON.stringify({ ...payload, mfa_code: mfaCode, factor_type: factorType })
            });
            const stepData = await stepRes.json();
            if (!stepRes.ok || !stepData.success) {
              throw new Error(stepData.message || 'Verifikasi faktor kedua gagal.');
            }
            setMfaStepUpAction(null);
            applyMobilePwdSuccess(stepData);
          }
        });
        return { ok: false };
      } else if (res.status === 401 && data.code === 'REAUTH_REQUIRED') {
        const errorMsg = data.message || 'Sesi Google kedaluwarsa. Silakan verifikasi ulang dengan Google.';
        setBackupPasswordError(errorMsg);
        showToast(errorMsg, 'error');
        return { ok: false, reauthRequired: true };
      } else {
        const errorMsg = data.message || (isUpdating ? 'Gagal memperbarui kata sandi.' : 'Gagal menyimpan kata sandi cadangan.');
        setBackupPasswordError(errorMsg);
        showToast(errorMsg, 'error');
        return { ok: false };
      }
    } catch {
      const netErrorMsg = 'Gagal menghubungi server. Periksa koneksi internet Anda.';
      setBackupPasswordError(netErrorMsg);
      showToast(netErrorMsg, 'error');
    } finally {
      setBackupPasswordLoading(false);
    }
  
}

export async function runHandleRegisterSubmit(ctx: Record<string, any>, e?: React.FormEvent, overrideToken?: string) {
  const {
    agreeTerms,
    fetchMyQuota,
    fetchNotificationsFromBackend,
    loadData,
    registerForm,
    registerPlan,
    setActiveTab,
    setAdminSubTab,
    setAdminUser,
    setAgreeTermsError,
    setIsPasswordChanged,
    setPortalTab,
    setRegOTPCooldown,
    setRegOtpNextAction,
    setRegOtpNotice,
    setRegisterError,
    setRegisterForm,
    setRegisterLoading,
    setSettingsForm,
    setShowRegOTPModal,
    setStoreSlug,
    setToken,
    setUserStores,
    setVerificationToken,
    setView,
    showToast,
    verificationToken,
  } = ctx;

    if (e) e.preventDefault();
    if (!agreeTerms) {
      setAgreeTermsError(true);
      showToast('Silakan centang persetujuan Syarat & Ketentuan serta Kebijakan Privasi terlebih dahulu.', 'error');
      return;
    }
    setAgreeTermsError(false);
    if (registerPlan === 'pro_starter' || registerPlan === 'pro_business') {
      // Defer API registration & token storage until checkout submission!
      setPortalTab('checkout');
      return;
    }

    const effectiveToken = !registerForm.google_id
      ? (overrideToken || getStoredRegistrationToken(registerForm.email) || (verificationToken && getStoredRegistrationToken(registerForm.email) ? verificationToken : ''))
      : '';
    if (!registerForm.google_id && !effectiveToken) {
      setRegisterLoading(true);
      setRegisterError(null);
      try {
        const otpRes = await sendRegistrationOtpApi(API_BASE, registerForm.email, registerForm.name);
        if (!otpRes.ok && otpRes.status !== 429) {
          setRegisterError(otpRes.message);
          return;
        }
        setRegOtpNotice(otpRes.status === 429 ? otpRes.message : null);
        setRegOTPCooldown(otpRes.ok ? 60 : 30);
        setRegOtpNextAction('free_submit');
        setShowRegOTPModal(true);
      } finally {
        setRegisterLoading(false);
      }
      return;
    }

    setRegisterLoading(true);
    setRegisterError(null);

    try {
      const normalizedWA = normalizeQuickWANumber(registerForm.whatsapp_number || '');
      const res = await fetch(`${API_BASE}/register`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          ...registerForm,
          whatsapp_number: normalizedWA,
          verification_token: !registerForm.google_id ? effectiveToken : undefined,
          plan: 'free',
          payment_status: 'none',
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setVerificationToken(null);
        clearRegistrationDrafts();
        markClientSessionActive();
        localStorage.setItem('catavor_user', JSON.stringify(data.user));
        if (data.stores && Array.isArray(data.stores)) {
          localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
          setUserStores(data.stores);
        }
        localStorage.setItem('catavor_password_changed', 'true');

        const initialTheme = data.user?.store_theme || 'navy';
        const initialWA = data.user?.whatsapp_number || normalizedWA;
        applyMerchantAdminTheme();
        setSettingsForm((prev: any) => ({ ...prev, store_theme: initialTheme, whatsapp_number: initialWA }));

        setToken(COOKIE_SESSION_MARKER);
        setAdminUser(data.user);
        setIsPasswordChanged(true);
        setRegisterForm({ name: '', email: '', password: '', store_name: '', store_slug: '', whatsapp_number: '' });
        if (data.user?.store_slug) {
          saveUserActiveSlug(data.user.id, data.user.store_slug);
          localStorage.setItem('catavor_active_slug', data.user.store_slug);
          try { sessionStorage.setItem('catavor_active_slug_selected', data.user.store_slug); } catch {}
        }
        setStoreSlug(data.user.store_slug);
        setPortalTab('home');
        setView('tabs');
        setActiveTab('admin');
        setAdminSubTab('menu');
        window.history.pushState({}, '', appendViewParam(`/${data.user.store_slug}/admin`));
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user?.id || '0', token: COOKIE_SESSION_MARKER });
        loadData(data.user.store_slug);
        fetchMyQuota(true);
        fetchNotificationsFromBackend(1, false);
      } else {
        if (!registerForm.google_id && isVerificationTokenErrorResponse(res.status, data?.message)) {
          clearStoredRegistrationToken();
          setVerificationToken(null);
          const otpRes = await sendRegistrationOtpApi(API_BASE, registerForm.email, registerForm.name);
          setRegOtpNotice(otpRes.ok ? data.message : otpRes.message);
          setRegOTPCooldown(otpRes.ok ? 60 : 30);
          setRegOtpNextAction('free_submit');
          setShowRegOTPModal(true);
          return;
        }
        if (data.errors) {
          const firstErr = Object.values(data.errors)[0] as string[];
          setRegisterError(firstErr[0] || 'Gagal mendaftar.');
        } else {
          setRegisterError(data.message || 'Registrasi gagal.');
        }
      }
    } catch (err) {
      console.error(err);
      setRegisterError('Koneksi terputus. Pastikan server backend Catavor aktif.');
    } finally {
      setRegisterLoading(false);
    }
  
}

export async function runFetchTicketDetails(ctx: Record<string, any>, ticketId: number | string) {
  const {
    adminUser,
    getAuthHeaders,
    markTicketIdRead,
    mobileFetchTicketsPingRef,
    mobileIsFetchingTicketDetailsRef,
    readTicketIdsRef,
    setSelectedTicket,
    setSupportUnreadCount,
    setTickets,
    token,
  } = ctx;

    if (!token) return;
    if (mobileIsFetchingTicketDetailsRef.current) return;
    mobileIsFetchingTicketDetailsRef.current = true;
    try {
      const res = await fetch(`${API_BASE}/support/tickets/${ticketId}`, {
        headers: getAuthHeaders()
      });
      const data = await res.json();
      if (data.success && data.data) {
        const t = data.data.ticket || data.data;
        const msgList = Array.isArray(data.data.messages) ? data.data.messages : (Array.isArray(t.messages) ? t.messages : []);
        const mapped: SupportTicket = {
          id: t.id,
          ticket_number: t.ticket_number,
          store_id: t.store_id,
          store_slug: t.store?.slug || (typeof t.store_slug === 'string' ? t.store_slug : undefined),
          store: t.store,
          subject: t.subject,
          category: t.category,
          priority: t.priority,
          status: t.status,
          raw_updated_at: t.updated_at,
          raw_last_message_at: t.last_message_at || t.updated_at,
          unread_count: 0,
          has_unread: false,
          rating: t.rating,
          rating_comment: t.rating_comment,
          rated_at: t.rated_at,
          sla_due_at: t.sla_due_at,
          sla_breached: t.sla_breached,
          created_at: new Date(t.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
          updated_at: new Date(t.updated_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
          last_message_at: t.last_message_at ? new Date(t.last_message_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : undefined,
          messages: msgList.map((m: any) => normalizeSupportMessage(m, adminUser?.name))
        };
        try {
          sessionStorage.setItem('catavor_merchant_active_ticket_id', String(mapped.id));
          sessionStorage.setItem('catavor_merchant_active_ticket_data', JSON.stringify(mapped));
        } catch { }
        setSelectedTicket((prev: any) => {
          if (!prev || prev.id !== mapped.id) return mapped;
          if (
            prev.status === mapped.status &&
            prev.messages.length === mapped.messages.length &&
            prev.updated_at === mapped.updated_at &&
            prev.rating === mapped.rating &&
            prev.rating_comment === mapped.rating_comment
          ) {
            return prev;
          }
          return mapped;
        });

        // Tandai tiket sebagai dibaca di referensi lokal & panggil API mark-read di backend
        if (typeof markTicketIdRead === 'function') {
          markTicketIdRead(t.id);
          if (String(ticketId) !== String(t.id)) {
            markTicketIdRead(ticketId);
          }
        } else {
          readTicketIdsRef.current.add(t.id);
          readTicketIdsRef.current.add(String(t.id));
          readTicketIdsRef.current.add(ticketId);
          readTicketIdsRef.current.add(String(ticketId));
        }

        setSupportUnreadCount((prev: any) => Math.max(0, prev - 1));

        fetch(`${API_BASE}/support/tickets/${ticketId}/mark-read`, {
          method: 'POST',
          headers: getAuthHeaders()
        }).then(() => {
          if (mobileFetchTicketsPingRef.current) {
            mobileFetchTicketsPingRef.current();
          }
        }).catch(() => { });

        // Langsung hilangkan efek belum dibaca pada daftar tiket lokal
        setTickets((prev: any) => prev.map((item: any) => (item.id === t.id || String(item.id) === String(t.id) || item.id === ticketId || String(item.id) === String(ticketId)) ? { ...item, unread_count: 0, has_unread: false, status: item.status === 'waiting_user' ? 'in_progress' : item.status } : item));
      }
    } catch (e) {
      console.error("Gagal memuat detail tiket:", e);
    } finally {
      mobileIsFetchingTicketDetailsRef.current = false;
    }
  
}

export async function runHandleCreateStoreSubmit(ctx: Record<string, any>, e: React.FormEvent) {
  const {
    adminUser,
    createStoreForm,
    createStoreSlugStatus,
    fetchMyQuota,
    loadData,
    mobileLastLoadedSlugRef,
    setActiveTab,
    setAdminSubTab,
    setAdminUser,
    setCreateStoreError,
    setCreateStoreFieldErrors,
    setCreateStoreForm,
    setCreateStoreLoading,
    setCreateStoreSlugStatus,
    setError,
    setFaunas,
    setIsDetailActive,
    setIsFirstTimeLogin,
    setPortalTab,
    setSelectedFauna,
    setServerAdminItems,
    setServerCatalogItems,
    setSettings,
    setSettingsForm,
    setShowCreateStoreModal,
    setShowStoreSwitcherModal,
    setStoreChooserComplianceAlert,
    setStoreSlug,
    setToken,
    setUserStores,
    setView,
    showToast,
  } = ctx;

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
      const res = await fetch(`${API_BASE}/user/stores/create`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          ...createStoreForm,
          whatsapp_number: normalizedWA,
          timezone: detectBrowserTimezone(),
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        clearCatalogChooserNotice();
        apiClient.invalidate();
        invalidateStoreProfileCache();

        if (!data.mfa_required && !data.mfa_setup_required) {
          markClientSessionActive();
          setToken(COOKIE_SESSION_MARKER);
        }
        if (data.user) {
          localStorage.setItem('catavor_user', JSON.stringify(data.user));
          setAdminUser(data.user);
        }
        if (data.stores) {
          localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
          setUserStores(data.stores);
        }
        const newSlug = data.store?.slug || createStoreForm.store_slug;
        const newTheme = data.store?.store_theme || createStoreForm.store_theme || 'navy';
        applyMerchantAdminTheme();
        const freshSeed = buildFreshStoreSettingsSeed(data.store, newSlug, newTheme);
        setSettings?.(freshSeed);
        setSettingsForm(freshSeed);
        try {
          localStorage.setItem(`catavor_store_${newSlug.toLowerCase()}`, JSON.stringify(freshSeed));
          localStorage.setItem('catavor_settings', JSON.stringify(freshSeed));
          sessionStorage.removeItem('catavor_merchant_active_ticket_id');
          sessionStorage.removeItem('catavor_merchant_active_ticket_data');
          sessionStorage.removeItem('catavor_active_notification_id');
          sessionStorage.removeItem('catavor_active_notification_data');
        } catch { }
        ctx.setPendingStoreLogo?.(null);
        ctx.setPendingStoreCover?.(null);
        ctx.setSettingsFieldErrors?.({});
        ctx.setSettingsSuccess?.(null);
        ctx.setShowSlugConfirmModal?.(false);
        ctx.setStoreQuota?.(null);
        ctx.setAnalyticsData?.(null);
        ctx.setCatalogMetrics?.(null);
        ctx.setTickets?.([]);
        ctx.setSelectedTicket?.(null);
        ctx.resetCrudState?.();
        setFaunas?.([]);
        setServerAdminItems?.(null);
        setServerCatalogItems?.([]);
        setSelectedFauna?.(null);
        setIsDetailActive?.(false);
        setError?.(null);
        setStoreChooserComplianceAlert?.(null);
        setIsFirstTimeLogin?.(false);
        if (mobileLastLoadedSlugRef) {
          mobileLastLoadedSlugRef.current = '';
        }

        const currentUserId = data.user?.id || adminUser?.id;
        if (currentUserId && newSlug) {
          saveUserActiveSlug(currentUserId, newSlug);
          broadcastAuthEvent({ type: 'STORE_CHANGED', userId: currentUserId, slug: newSlug, token: COOKIE_SESSION_MARKER });
        } else if (newSlug) {
          try {
            localStorage.setItem('catavor_active_slug', newSlug);
            sessionStorage.setItem('catavor_active_slug_selected', newSlug);
          } catch { }
        }

        setStoreSlug(newSlug);
        setShowCreateStoreModal(false);
        setShowStoreSwitcherModal(false);
        setCreateStoreForm({ store_name: '', store_slug: '', store_slogan: '', whatsapp_number: '', store_theme: 'navy' });
        setCreateStoreSlugStatus(null);
        setPortalTab('home');
        setView('tabs');
        setActiveTab('admin');
        setAdminSubTab('menu');
        window.history.pushState({}, '', appendViewParam(`/${newSlug}/admin`));
        await loadData(newSlug);
        fetchMyQuota?.(true);
        showToast(`Profil katalog baru "${data.store?.store_title || newSlug}" berhasil dibuat!`, 'success');
      } else {
        if (data?.field_errors && typeof data.field_errors === 'object') {
          setCreateStoreFieldErrors(data.field_errors);
          const firstServerKey = Object.keys(data.field_errors)[0];
          if (firstServerKey) {
            focusFieldByKey(`create_store_${firstServerKey}`, document);
          }
        }
        setCreateStoreError(data?.message || 'Gagal membuat profil katalog baru');
      }
    } catch {
      setCreateStoreError('Koneksi terputus. Gagal membuat profil katalog.');
    } finally {
      setCreateStoreLoading(false);
    }
  
}

export async function runHandleStartOrOpenAppeal(ctx: Record<string, any>) {
  const {
    currentSuspensionCaseId,
    fetchTicketDetails,
    getAuthHeaders,
    getStoreSlug,
    setAdminSubTab,
    setIsCreatingTicket,
    setIsStartingAppeal,
    setSelectedTicket,
    setTickets,
    settings,
    showToast,
    storeSlug,
    suspendedAppealInfo,
    tickets,
    userStores,
  } = ctx;

    const forceNewReappeal = Boolean(ctx.forceNewReappeal);
    const slug = storeSlug || getStoreSlug() || '';
    const currentStoreSlug = slug.toLowerCase();
    const currentStoreObj = userStores?.find((s: any) => s.slug?.toLowerCase() === currentStoreSlug);
    const currentStoreId = currentStoreObj?.id;
    const caseId = currentSuspensionCaseId;
    const storeTitle = settings.store_title || currentStoreObj?.store_title || slug || 'Katalog';

    // 1. Jika obrolan banding untuk kasus ini sudah dibuat, langsung buka tiket tersebut
    const existingAppeal = suspendedAppealInfo.activeAppeal || tickets.find((t: any) => {
      const isCurrentStore = (!t.store_id && !currentStoreId) ||
        (currentStoreId && t.store_id === currentStoreId) ||
        (t.store?.slug || '').toLowerCase() === currentStoreSlug;
      if (!isCurrentStore) return false;
      return (t.subject || '').includes(caseId);
    });

    if (existingAppeal && !forceNewReappeal) {
      setSelectedTicket(existingAppeal);
      fetchTicketDetails(existingAppeal.id);
      setIsCreatingTicket(false);
      setAdminSubTab('help');
      if (slug) window.history.pushState({}, '', `/${slug}/admin/appeal`);
      return;
    }

    const appealPolicy = suspendedAppealInfo?.appealPolicy;
    if (appealPolicy && !appealPolicy.can_reappeal) {
      showToast(appealPolicy.reappeal_blocked_reason || 'Pengajuan banding belum dapat dikirim kembali saat ini.', 'error');
      return;
    }

    // 2. Jika belum ada obrolan untuk kasus ini, buat obrolan baru dengan Case ID unik
    setIsStartingAppeal(true);
    try {
      const subject = `Banding Kepatuhan Profil Katalog: ${storeTitle} [${caseId}]`;
      const initialMessage = `Halo Tim Kepatuhan Platform Catavor,

Saya selaku pengelola profil katalog mengajukan permohonan banding dan peninjauan kembali atas penangguhan (suspend) profil katalog kami:
• Profil Katalog: ${storeTitle} (${slug ? `/${slug}` : '-'})
• ID Kasus Penangguhan: ${caseId}
• Alasan Terdeteksi: ${settings.suspension_reason || 'Pemeriksaan kepatuhan kebijakan komunitas'}

Informasi Konteks:
Penangguhan ini khusus berlaku terhadap akun profil katalog toko, bukan akun Google/Gmail pengguna. Kami telah meninjau kembali data dan operasional katalog kami dan siap memberikan klarifikasi serta bukti kepatuhan agar operasional profil katalog dapat kembali aktif.

Terima kasih atas perhatian dan kerja samanya.`;

      const res = await fetch(`${API_BASE}/support/tickets`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          subject,
          category: 'compliance',
          priority: 'high',
          store_id: currentStoreId || undefined,
          message: initialMessage
        })
      });

      const data = await res.json();
      if (res.ok && data.success && data.data) {
        const newTicket = data.data;
        showToast('Obrolan banding kepatuhan berhasil dibuat.', 'success');
        setTickets((prev: any) => [newTicket, ...prev.filter((t: any) => t.id !== newTicket.id)]);
        setSelectedTicket(newTicket);
        fetchTicketDetails(newTicket.id);
        setIsCreatingTicket(false);
        setAdminSubTab('help');
        if (slug) window.history.pushState({}, '', `/${slug}/admin/appeal`);
      } else {
        showToast(data.message || 'Gagal memulai obrolan banding.', 'error');
      }
    } catch {
      showToast('Koneksi terputus. Gagal memulai obrolan banding.', 'error');
    } finally {
      setIsStartingAppeal(false);
    }
  
}

export async function runHandleProfileUpdate(ctx: Record<string, any>, e: React.FormEvent) {
  const {
    adminUser,
    getAuthHeaders,
    handleUnauthorized,
    profileForm,
    setAdminUser,
    setIsPasswordChanged,
    setMfaStepUpAction,
    setProfileError,
    setProfileFieldErrors,
    setProfileForm,
    setProfileLoading,
    setProfileSuccess,
    setToken,
    showToast,
  } = ctx;

    e.preventDefault()
    setProfileSuccess(null)
    setProfileError(null)
    const validation = validateProfileNameField(profileForm.name)
    if (!validation.valid) {
      setProfileFieldErrors(validation.errors)
      setProfileError(validation.errors.name || null)
      focusFieldByKey('profile_name', document)
      return
    }
    setProfileFieldErrors({})
    setProfileLoading(true)

    const applyMobileProfileSuccess = (resData: any) => {
      if (resData.token) {
        markClientSessionActive()
        setToken(COOKIE_SESSION_MARKER)
      }
      localStorage.setItem('catavor_user', JSON.stringify(resData.user))
      localStorage.setItem('catavor_password_changed', 'true')
      setAdminUser(resData.user)
      setIsPasswordChanged(true)
      setProfileForm((prev: any) => ({ ...prev, password: '' }))
      setProfileSuccess('Profil admin berhasil diperbarui!')
      showToast('Profil admin berhasil diperbarui!')
      setTimeout(() => setProfileSuccess(null), 2000)
    }

    try {
      const res = await fetch(`${API_BASE}/profile`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(profileForm)
      })

      const data = await res.json()
      if (res.ok && data.success) {
        applyMobileProfileSuccess(data)
      } else if (res.status === 428 && data.code === 'MFA_STEP_UP_REQUIRED') {
        setMfaStepUpAction({
          email: (adminUser as any)?.email || profileForm.email || 'akun Anda',
          execute: async (mfaCode: any, factorType: any) => {
            const stepRes = await fetch(`${API_BASE}/profile`, {
              method: 'POST',
              headers: getAuthHeaders(),
              body: JSON.stringify({ ...profileForm, mfa_code: mfaCode, factor_type: factorType })
            })
            const stepData = await stepRes.json()
            if (!stepRes.ok || !stepData.success) {
              throw new Error(stepData.message || 'Verifikasi faktor kedua gagal.')
            }
            setMfaStepUpAction(null)
            applyMobileProfileSuccess(stepData)
          }
        })
      } else {
        if (res.status === 401 && data.code !== 'REAUTH_REQUIRED' && data.code !== 'MFA_CODE_INVALID' && data.code !== 'MFA_CODE_REUSED') {
          handleUnauthorized()
        } else if (data.errors) {
          const firstErr = Object.values(data.errors)[0] as string[]
          setProfileError(firstErr[0])
          showToast(firstErr[0], 'error')
        } else {
          setProfileError(data.message || 'Gagal memperbarui profil.')
          showToast(data.message || 'Gagal memperbarui profil.', 'error')
        }
      }
    } catch (err) {
      console.error(err)
      setProfileError('Koneksi ke server terputus.')
      showToast('Koneksi internet terputus. Gagal memperbarui profil.', 'error')
    } finally {
      setProfileLoading(false)
    }
  
}

export async function runHandleUploadSupportAttachment(ctx: Record<string, any>, files: FileList | null, isReply: boolean = false) {
  const {
    getStoreSlug,
    setIsUploadingAttachment,
    setTicketNewAttachments,
    setTicketReplyAttachments,
    showToast,
    storeSlug,
    ticketNewAttachments,
    ticketReplyAttachments,
  } = ctx;

    if (!files || files.length === 0) return;
    const currentAttachments = isReply ? ticketReplyAttachments : ticketNewAttachments;
    if (currentAttachments.length + files.length > 5) {
      showToast('Maksimum 5 file screenshot/gambar per pengiriman.', 'error');
      return;
    }

    setIsUploadingAttachment(true);
    try {
      const uploaded: TicketAttachment[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.size > 10 * 1024 * 1024) {
          showToast(`File ${file.name} melebihi batas 10MB.`, 'error');
          continue;
        }

        const formData = new FormData();
        formData.append('image', file);
        formData.append('category', 'support');

        const currentSlug = storeSlug || getStoreSlug() || '';
        const res = await fetch(`${API_BASE}/storage/upload?category=support`, {
          method: 'POST',
          headers: {
            ...(currentSlug ? { 'X-Store-Slug': currentSlug } : {})
          },
          body: formData
        });
        const data = await res.json();
        if (res.ok && data.success) {
          const lowerName = (file.name || '').toLowerCase();
          let detectedType = file.type || '';
          if (!detectedType) {
            if (lowerName.endsWith('.pdf')) detectedType = 'application/pdf';
            else if (lowerName.endsWith('.png')) detectedType = 'image/png';
            else if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) detectedType = 'image/jpeg';
            else if (lowerName.endsWith('.webp')) detectedType = 'image/webp';
            else if (lowerName.endsWith('.gif')) detectedType = 'image/gif';
            else detectedType = 'application/octet-stream';
          }
          const localBlobUrl = URL.createObjectURL(file);
          uploaded.push({
            file_url: data.file_url || data.url || localBlobUrl,
            storage_key: data.key || data.storage_key || '',
            file_name: file.name,
            file_size: file.size,
            file_type: detectedType,
            blob_url: localBlobUrl
          });
        } else {
          showToast(data.message || `Gagal mengunggah ${file.name}`, 'error');
        }
      }

      if (uploaded.length > 0) {
        if (isReply) {
          setTicketReplyAttachments((prev: any) => [...prev, ...uploaded]);
        } else {
          setTicketNewAttachments((prev: any) => [...prev, ...uploaded]);
        }
        showToast(`${uploaded.length} screenshot berhasil diunggah!`);
      }
    } catch (err) {
      console.error("Error uploading attachment:", err);
      showToast('Terjadi kesalahan saat mengunggah gambar screenshot.', 'error');
    } finally {
      setIsUploadingAttachment(false);
    }
  
}

export async function runHandleOpenFixItem(ctx: Record<string, any>, notif: any) {
  const {
    faunas,
    getStoreSlug,
    openEditSheet,
    setActiveImageIndex,
    setActiveTab,
    setAdminSubTab,
    setIsDetailActive,
    setSelectedFauna,
    setSelectedNotification,
    showToast,
    storeSlug,
  } = ctx;

    let targetItemId: number | null = null;
    const actionUrl = notif?.action_url || notif?.actionUrl || '';
    if (actionUrl) {
      try {
        const dummy = 'https://catavor.local';
        const url = new URL(actionUrl.startsWith('http') ? actionUrl : `${dummy}${actionUrl.startsWith('/') ? '' : '/'}${actionUrl}`);
        const editParam = url.searchParams.get('item') || url.searchParams.get('edit') || url.searchParams.get('id') || url.searchParams.get('item_id');
        if (editParam) {
          const parsed = parseInt(editParam, 10);
          if (!isNaN(parsed) && parsed > 0) targetItemId = parsed;
        }
      } catch { }
    }

    if (!targetItemId && (notif?.item_id || notif?.itemId || notif?.fauna_id || notif?.faunaId)) {
      const fallbackId = Number(notif.item_id || notif.itemId || notif.fauna_id || notif.faunaId);
      if (!isNaN(fallbackId) && fallbackId > 0) targetItemId = fallbackId;
    }

    if (!targetItemId) {
      const modCase = parseModerationCase(notif);
      if (modCase.targetName) {
        const matched = faunas.find((f: any) => (f.name || '').toLowerCase() === modCase.targetName.toLowerCase());
        if (matched) targetItemId = matched.id;
      }
    }

    setSelectedNotification(null);
    try {
      sessionStorage.removeItem('catavor_active_notification_id');
      sessionStorage.removeItem('catavor_active_notification_data');
    } catch { }

    const slug = storeSlug || getStoreSlug();

    if (targetItemId) {
      let resolvedItem = faunas.find((f: any) => f.id === targetItemId) || null;
      if (!resolvedItem) {
        try {
          const res = await apiClient.get<any>(`/products/${targetItemId}`, { slug: slug || '' });
          if (res?.success && res?.data) {
            resolvedItem = res.data;
          }
        } catch (err) {
          console.error('Failed to fetch item for mobile fix view', err);
        }
      }

      if (resolvedItem) {
        setSelectedFauna(resolvedItem);
        setActiveImageIndex(0);
        if ((resolvedItem as any).moderation_status === 'needs_fix') {
          setActiveTab('admin');
          setAdminSubTab('items');
          openEditSheet(resolvedItem);
          showToast('Membuka formulir perbaikan item untuk diajukan tinjauan ulang.', 'info');
          return;
        }
        setIsDetailActive(true);
        window.scrollTo({ top: 0, behavior: 'instant' });
        if (slug) window.history.pushState({}, '', `/${slug}/admin/items?item=${targetItemId}`);
        return;
      }
    }

    setActiveTab('admin');
    setAdminSubTab('items');
    if (slug) window.history.pushState({}, '', `/${slug}/admin/items`);
    showToast('Silakan pilih item yang perlu diperbaiki dari inventaris.', 'info');
  
}

export async function runHandleFirstPasswordSubmit(ctx: Record<string, any>, e: React.FormEvent) {
  const {
    adminUser,
    firstPasswordForm,
    setAdminUser,
    setFirstPasswordError,
    setFirstPasswordFieldErrors,
    setFirstPasswordLoading,
    setIsPasswordChanged,
    setMfaStepUpAction,
    setToken,
  } = ctx;

    e.preventDefault()
    setFirstPasswordError(null)

    const validation = validateFirstPasswordFields({
      name: firstPasswordForm.name,
      email: firstPasswordForm.email,
      password: firstPasswordForm.password,
      confirmPassword: firstPasswordForm.confirm_password,
    })
    if (!validation.valid) {
      setFirstPasswordFieldErrors(validation.errors)
      if (validation.firstErrorKey) {
        setFirstPasswordError(validation.errors[validation.firstErrorKey] || null)
        focusFieldByKey(`first_pwd_${validation.firstErrorKey}`, document)
      }
      return
    }
    setFirstPasswordFieldErrors({})

    const firstPayload = {
      name: firstPasswordForm.name,
      email: firstPasswordForm.email,
      password: firstPasswordForm.password
    }

    const applyMobileFirstPwdSuccess = (resData: any) => {
      if (resData.token) {
        markClientSessionActive()
        setToken(COOKIE_SESSION_MARKER)
      }
      localStorage.setItem('catavor_user', JSON.stringify(resData.user))
      localStorage.setItem('catavor_password_changed', 'true')
      setAdminUser(resData.user)
      setIsPasswordChanged(true)
    }

    setFirstPasswordLoading(true)
    try {
      const res = await fetch(`${API_BASE}/profile`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(firstPayload)
      })

      const data = await res.json()
      if (res.ok && data.success) {
        applyMobileFirstPwdSuccess(data)
      } else if (res.status === 428 && data.code === 'MFA_STEP_UP_REQUIRED') {
        setMfaStepUpAction({
          email: firstPasswordForm.email || (adminUser as any)?.email || 'akun Anda',
          execute: async (mfaCode: any, factorType: any) => {
            const stepRes = await fetch(`${API_BASE}/profile`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
              },
              body: JSON.stringify({ ...firstPayload, mfa_code: mfaCode, factor_type: factorType })
            })
            const stepData = await stepRes.json()
            if (!stepRes.ok || !stepData.success) {
              throw new Error(stepData.message || 'Verifikasi faktor kedua gagal.')
            }
            setMfaStepUpAction(null)
            applyMobileFirstPwdSuccess(stepData)
          }
        })
      } else {
        setFirstPasswordError(data.message || 'Gagal mengubah password.')
      }
    } catch (err) {
      console.error(err)
      setFirstPasswordError('Hubungan ke server terputus.')
    } finally {
      setFirstPasswordLoading(false)
    }
  
}

export async function runHandleLoginSubmit(ctx: Record<string, any>, e: React.FormEvent) {
  const {
    finalizeLogin,
    getStoreSlug,
    loginForm,
    setLoginError,
    setLoginFieldErrors,
    setLoginLoading,
    setLoginRedirectPortal,
    setMfaChallenge,
    setMfaSetupPending,
  } = ctx;

    e.preventDefault()
    setLoginError(null)
    setLoginRedirectPortal(null)
    const validation = validateLoginFields({
      email: loginForm.email,
      password: loginForm.password,
    })
    if (!validation.valid) {
      setLoginFieldErrors(validation.errors)
      if (validation.firstErrorKey) {
        focusFieldByKey(`login_${validation.firstErrorKey}`, document)
      }
      return
    }
    setLoginFieldErrors({})
    setLoginLoading(true)

    const currentRequestedSlug = getStoreSlug();
    const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase().split('?')[0].replace(/\/+$/, '') : '';
    const isPlatformAdminPortal = curPath === '/admin' || curPath.startsWith('/admin') || curPath === '/platform' || curPath === '/ops';
    const authPortal = isPlatformAdminPortal ? 'admin' : 'merchant';

    try {
      const res = await fetch(`${API_BASE}/login`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Auth-Portal': authPortal,
          ...(currentRequestedSlug ? { 'X-Store-Slug': currentRequestedSlug } : {})
        },
        body: JSON.stringify({
          ...loginForm,
          portal: authPortal,
          store_slug: currentRequestedSlug || ''
        })
      })

      const data = await res.json()
      if (res.ok && data.success && data.mfa_required) {
        setMfaChallenge({ challenge: data.challenge, email: loginForm.email, slug: currentRequestedSlug || '' })
        return
      }
      if (res.ok && data.success && (data.mfa_setup_required || data.requires_2fa_setup) && data.setup_token) {
        setMfaSetupPending({ setupToken: data.setup_token, email: loginForm.email, slug: currentRequestedSlug || '' })
        return
      }
      if (res.ok && data.success && data.user) {
        finalizeLogin(data, currentRequestedSlug)
      } else {
        setLoginError(data.message || 'Email atau password salah.')
        if (data.redirect_portal) {
          setLoginRedirectPortal(data.redirect_portal)
        } else {
          setLoginRedirectPortal(null)
        }
      }
    } catch (err) {
      console.error(err)
      setLoginError('Koneksi terputus ke server.')
      setLoginRedirectPortal(null)
    } finally {
      setLoginLoading(false)
    }
  
}

export async function runHandleRenameMasterOption(ctx: Record<string, any>, field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage', oldValue: string, newValue: string) {
  const {
    checkAuthResponse,
    getAuthHeaders,
    loadData,
    masterCategoryContextTab,
    setCrudLoading,
    setRenameMasterModalData,
    showToast,
    syncMasterOptionsFromStore,
  } = ctx;

    if (field === 'class' && (DEFAULT_MASTER_CATEGORIES[masterCategoryContextTab as ItemCategoryType] || []).includes(oldValue)) {
      showToast(`Kategori "${oldValue}" adalah standar bawaan sistem dan tidak dapat diubah namanya.`, 'error')
      setRenameMasterModalData(null)
      return
    }

    const trimmed = newValue.trim()
    if (!trimmed) {
      showToast('Nama opsi tidak boleh kosong.', 'error')
      return
    }
    if (trimmed === oldValue) {
      setRenameMasterModalData(null)
      return
    }

    if (field === 'class') {
      const isAlreadyDefault = (DEFAULT_MASTER_CATEGORIES[masterCategoryContextTab as ItemCategoryType] || []).some(
        c => c.toLowerCase() === trimmed.toLowerCase()
      )
      if (isAlreadyDefault) {
        showToast(`Kategori "${trimmed}" sudah merupakan standar bawaan sistem.`, 'error')
        return
      }
    }

    try {
      setCrudLoading(true)
      const res = await fetch(`${API_BASE}/stores/rename-master-option`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ field, old_value: oldValue, new_value: trimmed, product_type: field === 'class' ? masterCategoryContextTab : undefined })
      })
      let data: any = {}
      try { data = await res.json() } catch {}
      if (!checkAuthResponse(res, data)) return
      if (res.ok && data.success) {
        syncMasterOptionsFromStore(data.data)
        apiClient.invalidate()
        showToast('Nama kategori/opsi berhasil diubah dan disinkronkan!')
        setRenameMasterModalData(null)
        loadData()
      } else {
        showToast(data.message || 'Gagal mengubah nama opsi.', 'error')
      }
    } catch {
      showToast('Terjadi kesalahan koneksi saat mengubah nama opsi.', 'error')
    } finally {
      setCrudLoading(false)
    }
  
}

export async function runHandleToggleActiveStatus(ctx: Record<string, any>, item: Fauna, newActive: boolean) {
  const {
    faunas,
    fetchMyQuota,
    getAuthHeaders,
    loadData,
    setSelectedFauna,
    settings,
    showToast,
    storeQuota,
  } = ctx;

    if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
      showToast?.('Operasional toko sedang dibekukan sementara.', 'error');
      return;
    }
    if (newActive) {
      const maxActive = storeQuota?.max_items ?? (settings.plan === 'free' ? 15 : -1);
      const currentActive = storeQuota?.active_items_count ?? faunas.filter((f: any) => (f as any).is_active !== false).length;
      if (maxActive !== -1 && currentActive >= maxActive) {
        showToast?.(`Kuota penuh (${maxActive} item). Upgrade paket`, 'error');
        return;
      }
    }

    try {
      const res = await fetch(`${API_BASE}/products/${item.id}`, {
        method: 'PUT',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: item.name,
          scientific_name: item.scientific_name,
          class: item.class,
          price: item.price,
          description: item.description,
          min_order: item.min_order,
          max_order: item.max_order,
          is_shipping_available: item.is_shipping_available,
          is_active: newActive
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast?.(newActive ? 'Item berhasil diaktifkan kembali ke katalog!' : 'Item berhasil diarsipkan.');
        setSelectedFauna((prev: any) => prev ? { ...prev, is_active: newActive } : null);
        loadData();
        fetchMyQuota();
      } else {
        showToast?.(data.message || 'Gagal memperbarui status produk.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast?.('Koneksi terputus. Gagal memperbarui status produk.', 'error');
    }
  
}

export async function runHandleThemeSelect(ctx: Record<string, any>, themeId: string, themeName: string, themeConfig?: any) {
  const {
    getAuthHeaders,
    getStoreSlug,
    handleUnauthorized,
    setSettings,
    setSettingsForm,
    settings,
    showToast,
    token,
  } = ctx;

  if (settings?.dormancy_status === 'suspended' || settings?.is_suspended) {
    showToast('Pengaturan nonaktif: toko dibekukan', 'error');
    return;
  }

  if (!token) {
    if (handleUnauthorized) {
      handleUnauthorized();
    } else {
      showToast('Sesi Anda telah berakhir. Silakan masuk ulang untuk menyimpan gaya etalase.', 'error');
    }
    return;
  }

  // Persist to PostgreSQL first before committing local state/caches so failed saves
  // preserve draft dirty state and never show a false success confirmation.
  try {
    const payload: Record<string, any> = {
      store_theme: themeId,
    };
    if (themeConfig) {
      payload.theme_config = themeConfig;
    }

    const res = await fetch(`${API_BASE}/stores/update`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });

    const resData = await res.json().catch(() => null);
    if (!res.ok || !resData?.success) {
      if (res.status === 401 && handleUnauthorized) {
        handleUnauthorized();
        return;
      }
      showToast(resData?.message || 'Gagal menyimpan gaya etalase publik. Silakan coba lagi.', 'error');
      return;
    }

    const savedTheme = resData?.data?.store_theme || themeId;
    const savedThemeConfig = resData?.data?.theme_config || themeConfig || null;

    setSettingsForm((prev: any) => ({
      ...prev,
      store_theme: savedTheme,
      ...(savedThemeConfig ? { theme_config: savedThemeConfig } : {}),
    }));
    setSettings((prev: any) => ({
      ...prev,
      store_theme: savedTheme,
      ...(savedThemeConfig ? { theme_config: savedThemeConfig } : {}),
    }));
    // Storefront theme ONLY applies to Public Catalog pages; keep Merchant Admin Light/Dark untouched.

    const slug = (resData?.data?.slug || getStoreSlug() || '').toLowerCase();
    try {
      if (slug) {
        invalidateStoreProfileCache(slug);
        writeCachedPublicStoreTheme(slug, savedTheme, savedThemeConfig ? { theme_config: savedThemeConfig } : undefined);
        localStorage.setItem(
          'catavor_settings',
          JSON.stringify({
            ...settings,
            slug,
            store_theme: savedTheme,
            ...(savedThemeConfig ? { theme_config: savedThemeConfig } : {}),
          }),
        );
      }
    } catch { }

    showToast(`Gaya etalase publik "${themeName}" berhasil disimpan!`, 'success');
  } catch {
    showToast('Gagal terhubung ke server. Perubahan tampilan belum tersimpan.', 'error');
  }
}

export async function runFetchAnalytics(ctx: Record<string, any>, period?: '7d' | '30d' | '90d', forceRefresh: boolean = false) {
  const {
    analyticsPeriod,
    checkAuthResponse,
    getStoreSlug,
    isSuspendedAccountState,
    mobileAnalyticsCacheRef,
    setAnalyticsData,
    setAnalyticsLoading,
    settings,
    storeSlug,
    token,
  } = ctx;
  if (period === undefined) period = analyticsPeriod;

    if (isSuspendedAccountState || checkIsStoreSuspended(storeSlug) || settings.dormancy_status === 'suspended' || settings.is_suspended) {
      setAnalyticsLoading(false);
      return;
    }
    const currentToken = token || getClientSessionMarker();
    const slug = storeSlug || getStoreSlug();
    if (!currentToken || !slug) return;

    const cacheKey = `${slug}:${period}`;
    const cached = mobileAnalyticsCacheRef.current.get(cacheKey);
    const now = Date.now();

    // SWR Pattern: Serve valid cache immediately (< 60 seconds) without network spinner
    if (!forceRefresh && cached && (now - cached.timestamp < 60_000)) {
      setAnalyticsData(cached.data);
      return;
    }

    try {
      setAnalyticsLoading(true);
      const res = await fetch(`${API_BASE}/admin/analytics?period=${period}`, {
        headers: {
          'X-Store-Slug': slug,
          'Accept': 'application/json'
        }
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) {
        checkAuthResponse(res, data);
        return;
      }
      if (res.ok && data.success && data.data) {
        mobileAnalyticsCacheRef.current.set(cacheKey, { data: data.data, timestamp: Date.now() });
        setAnalyticsData(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch analytics:', err);
    } finally {
      setAnalyticsLoading(false);
    }
  
}

export async function runHandleDownloadDocument(_ctx: Record<string, any>, att: any, e?: React.MouseEvent) {
    if (e) e.stopPropagation();
    if (!att) return;
    const isImage = (att.file_type && att.file_type.startsWith('image/')) ||
      /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_name || '') ||
      /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_url || '');
    const fileName = att.file_name || (isImage ? 'Lampiran_Gambar.jpg' : 'Dokumen.pdf');

    try {
      const targetUrl = att.id ? `/api/support/attachments/${att.id}?download=1` : att.file_url;
      const res = await fetch(targetUrl, {
        credentials: 'include'
      });
      if (res.ok) {
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
        return;
      }
    } catch (err) {
      console.warn('Direct download blob error, falling back:', err);
    }

    const link = document.createElement('a');
    link.href = att.id ? `/api/support/attachments/${att.id}?download=1` : att.file_url;
    link.download = fileName;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  
}

export async function runHandleAddMasterOption(ctx: Record<string, any>, field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage', value: string, resetInput: (val: string) => void) {
  const {
    checkAuthResponse,
    getAuthHeaders,
    loadData,
    masterCategoryContextTab,
    setCrudLoading,
    showToast,
    syncMasterOptionsFromStore,
  } = ctx;

    const trimmed = value.trim()
    if (!trimmed) {
      showToast('Nilai opsi tidak boleh kosong.', 'error')
      return
    }

    if (field === 'class') {
      const isAlreadyDefault = (DEFAULT_MASTER_CATEGORIES[masterCategoryContextTab as ItemCategoryType] || []).some(
        c => c.toLowerCase() === trimmed.toLowerCase()
      )
      if (isAlreadyDefault) {
        showToast(`Kategori "${trimmed}" sudah tersedia sebagai standar bawaan sistem.`, 'error')
        return
      }
    }

    try {
      setCrudLoading(true)
      const res = await fetch(`${API_BASE}/stores/add-master-option`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ field, value: trimmed, product_type: field === 'class' ? masterCategoryContextTab : undefined })
      })
      let data: any = {}
      try { data = await res.json() } catch {}
      if (!checkAuthResponse(res, data)) return
      if (res.ok && data.success) {
        syncMasterOptionsFromStore(data.data)
        apiClient.invalidate()
        showToast('Kategori/Opsi baru berhasil ditambahkan!')
        resetInput('')
        loadData()
      } else {
        showToast(data.message || 'Gagal menambahkan opsi baru.', 'error')
      }
    } catch {
      showToast('Terjadi kesalahan koneksi saat menambah opsi baru.', 'error')
    } finally {
      setCrudLoading(false)
    }
  
}

export async function runHandleFaunaDelete(ctx: Record<string, any>, id: number) {
  const {
    activeDetailItemIdRef,
    faunasRef,
    fetchMyQuota,
    getAuthHeaders,
    handleUnauthorized,
    loadData,
    mobileCatalogMetricsLastFetchRef,
    setAdminItemsRefreshKey,
    setFaunas,
    setServerAdminItems,
    setServerCatalogItems,
    settings,
    showToast,
  } = ctx;

    if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
      showToast('Hapus item nonaktif: toko dibekukan', 'error');
      return false;
    }
    try {
      const res = await fetch(`${API_BASE}/products/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      })
      const data = await res.json()
      if (res.ok && data.success) {
        apiClient.invalidate()
        setFaunas((prev: any) => {
          const next = prev.filter((f: any) => f.id !== id);
          faunasRef.current = next;
          return next;
        });
        setServerAdminItems((prev: any) => (prev ? prev.filter((f: any) => f.id !== id) : prev));
        setServerCatalogItems((prev: any) => prev.filter((f: any) => f.id !== id));
        if (activeDetailItemIdRef.current === String(id)) {
          activeDetailItemIdRef.current = null;
        }
        mobileCatalogMetricsLastFetchRef.current = null
        setAdminItemsRefreshKey((prev: any) => prev + 1)
        loadData()
        fetchMyQuota()
        showToast('Data produk berhasil dihapus!')
        return true
      } else {
        if (res.status === 401) {
          handleUnauthorized()
        } else {
          showToast(data.message || 'Gagal menghapus data produk.', 'error')
        }
        return false
      }
    } catch (err) {
      console.error(err)
      showToast('Koneksi terputus. Gagal menghapus data produk.', 'error')
      return false
    }
  
}

export async function runHandleSubmitCSAT(ctx: Record<string, any>, ticketId: string | number) {
  const {
    csatComment,
    csatRating,
    getAuthHeaders,
    setIsSubmittingCSAT,
    setSelectedTicket,
    setTickets,
    showToast,
    token,
  } = ctx;

    if (!token || !ticketId) return;
    setIsSubmittingCSAT(true);
    try {
      const res = await fetch(`${API_BASE}/support/tickets/${ticketId}/rating`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          rating: csatRating,
          comment: csatComment.trim()
        })
      });
      const data = await res.json();
      if (data.success) {
        showToast('Terima kasih! Ulasan kepuasan Anda berhasil disimpan.', 'success');
        setSelectedTicket((prev: any) => prev ? { ...prev, rating: csatRating, rating_comment: csatComment.trim(), rated_at: new Date().toISOString() } : null);
        setTickets((prev: any) => prev.map((t: any) => (t.id === ticketId || String(t.id) === String(ticketId)) ? { ...t, rating: csatRating, rating_comment: csatComment.trim(), rated_at: new Date().toISOString() } : t));
      } else {
        showToast(data.message || 'Gagal mengirim rating CSAT.', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Gagal menghubungi server.', 'error');
    } finally {
      setIsSubmittingCSAT(false);
    }
  
}

export async function runHandleRequestProfileOtp(ctx: Record<string, any>) {
  const {
    getAuthHeaders,
    setProfileOtpCooldown,
    setProfileOtpError,
    setProfileOtpLoading,
    setProfileOtpSent,
    setProfileOtpSuccess,
    showToast,
  } = ctx;

    setProfileOtpLoading(true);
    setProfileOtpError(null);
    setProfileOtpSuccess(null);
    try {
      const res = await fetch(`${API_BASE}/profile/request-password-otp`, {
        method: 'POST',
        headers: getAuthHeaders()
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setProfileOtpSent(true);
        setProfileOtpCooldown(60);
        const sMsg = data.message || 'Kode verifikasi telah dikirim ke WhatsApp / Email akun Anda.';
        setProfileOtpSuccess(sMsg);
        showToast(sMsg, 'success');
      } else {
        const errMsg = data.message || 'Gagal mengirim kode verifikasi.';
        setProfileOtpError(errMsg);
        showToast(errMsg, 'error');
      }
    } catch {
      const netMsg = 'Gagal menghubungi server. Periksa koneksi internet Anda.';
      setProfileOtpError(netMsg);
      showToast(netMsg, 'error');
    } finally {
      setProfileOtpLoading(false);
    }
  
}

export async function runHandleApplyPreset(ctx: Record<string, any>, presetKey: string) {
  const {
    checkAuthResponse,
    getAuthHeaders,
    loadData,
    setCrudLoading,
    setPresetModalData,
    showToast,
    syncMasterOptionsFromStore,
  } = ctx;

    try {
      setCrudLoading(true)
      const res = await fetch(`${API_BASE}/stores/apply-master-preset`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ preset: presetKey })
      })
      let data: any = {}
      try { data = await res.json() } catch {}
      if (!checkAuthResponse(res, data)) return
      if (res.ok && data.success) {
        syncMasterOptionsFromStore(data.data)
        apiClient.invalidate()
        showToast('Template preset industri berhasil diterapkan ke profil katalog!')
        setPresetModalData(null)
        loadData()
      } else {
        showToast(data.message || 'Gagal menerapkan preset industri.', 'error')
      }
    } catch {
      showToast('Terjadi kesalahan koneksi saat menerapkan preset industri.', 'error')
    } finally {
      setCrudLoading(false)
    }
  
}

export async function runHandleCustomDomainSave(ctx: Record<string, any>, e: React.FormEvent) {
  const {
    customDomainInput,
    fetchMyQuota,
    setCustomDomainLoading,
    showToast,
  } = ctx;

    e.preventDefault();
    setCustomDomainLoading(true);
    try {
      const res = await fetch(`${API_BASE}/subscription/custom-domain`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({ custom_domain: customDomainInput })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal menyimpan custom domain');
      }
      showToast('Pengaturan custom domain berhasil disimpan!', 'success');
      fetchMyQuota();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyimpan custom domain', 'error');
    } finally {
      setCustomDomainLoading(false);
    }
  
}

export async function runHandleLogoUpload(ctx: Record<string, any>, e: React.ChangeEvent<HTMLInputElement>) {
  const {
    pendingStoreLogoRef,
    setLogoUploading,
    setPendingStoreLogo,
    setSettingsForm,
    showToast,
  } = ctx;

    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setLogoUploading(true)
    try {
      const staged = await stageDeferredImageFile(file, {
        maxSizeBytes: 10 * 1024 * 1024,
        requireSquare: true,
        nonSquareMessage: 'Logo/Ikon harus berukuran persegi (rasio 1:1, contoh: 512x512px atau 200x200px)!',
        prevPreviewUrl: pendingStoreLogoRef.current?.previewUrl,
      })
      if (!staged.ok) {
        showToast(staged.error, 'error')
        return
      }
      setPendingStoreLogo(staged.selection)
      setSettingsForm((prev: any) => ({ ...prev, store_logo_url: staged.selection.previewUrl }))
      showToast('Logo siap. Klik Simpan Pengaturan', 'info')
    } finally {
      setLogoUploading(false)
    }
  
}

export async function runHandleCoverUpload(ctx: Record<string, any>, e: React.ChangeEvent<HTMLInputElement>) {
  const {
    pendingStoreCoverRef,
    setCoverUploading,
    setPendingStoreCover,
    setSettingsForm,
    showToast,
  } = ctx;

    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setCoverUploading(true)
    try {
      const staged = await stageDeferredImageFile(file, {
        maxSizeBytes: 5 * 1024 * 1024,
        requireSquare: false,
        prevPreviewUrl: pendingStoreCoverRef.current?.previewUrl,
      })
      if (!staged.ok) {
        showToast(staged.error, 'error')
        return
      }
      setPendingStoreCover(staged.selection)
      setSettingsForm((prev: any) => ({ ...prev, store_cover_url: staged.selection.previewUrl }))
      showToast('Sampul siap. Klik Simpan Pengaturan', 'info')
    } finally {
      setCoverUploading(false)
    }
}
