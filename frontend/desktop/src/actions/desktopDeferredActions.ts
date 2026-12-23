import { cacheLogoAsBase64, isPlatformAdminPathname } from '../utils/appRouteHelpers';
import { normalizeSupportMessage } from '../../../shared/support/supportHelpers';
import { canManageDetailItem, sanitizeInternalNextPath } from '../../../shared/auth/storeOwnership';
import { isPreviewPathname } from '../../../shared/custom-domain/hostContext';
import type { UserStoreSummary } from '../constants/catalogCoreDefaults';
import { clearClientSessionMarker } from '../../../shared/auth/cookieSession';
import { isSuperAdmin } from '../utils/rbac';
import { clearStoredRegistrationToken, getStoredRegistrationToken, isVerificationTokenErrorResponse, sendRegistrationOtpApi } from '../../../shared/auth/registrationOtp';
import { clearRegistrationDrafts, trySilentCookieRefresh } from '../utils/authSync';
import { getClientSessionMarker } from '../../../shared/auth/cookieSession';
import { isTokenExpired } from '../utils/appRouteHelpers';
import { parseModerationCase } from '../utils/notificationHelpers';
import { DEFAULT_MASTER_CATEGORIES } from '../constants/catalogCoreDefaults';
import type { TicketAttachment } from '../constants/catalogCoreDefaults';
import { isCatalogChooserRoute, isReservedStoreSlug, resolveActiveStoreSlug } from '../utils/appRouteHelpers';
import { MAX_PRODUCT_PHOTOS, type Fauna, type ItemCategoryType, type SupportTicket } from '../constants/catalogCoreDefaults';
import { processBatchProductPhotoSelections } from '../../../shared/upload/batchProductPhotos';
import { isPlatformAdmin } from '../utils/rbac';
import { getSavedUserSlug } from '../utils/authSync';
import { persistSafeRegistrationDraft, resolveMatchingLocalGoogleId } from '../../../shared/auth/ephemeralRegistrationCredentials';
import { getItemModerationMeta } from '../../../shared/moderation/itemModerationBadge';
import { hasFullProductDetail } from '../../../shared/catalog/catalogMetricsFacets';
import apiClient from '../utils/apiClient';
import { createInitialTypeDrafts } from '../utils/catalogDraftBuffer';
import type React from 'react';
import { API_BASE } from '../utils/apiClient';
import { COOKIE_SESSION_MARKER, markClientSessionActive } from '../../../shared/auth/cookieSession';
import { appendViewParam, broadcastAuthEvent, saveUserActiveSlug } from '../utils/authSync';
import {
  focusFieldByKey,
  safeParseArrayJson,
  validateCreateStoreFields,
  validateStoreSettingsFields,
  type AboutCardInput,
  type SocialLinkInput,
} from '../../../shared/validation/commonFormValidation';
import { detectBrowserTimezone } from '../../../shared/timezone/timezoneHelpers';
import { parseWAContacts } from '../constants/catalogCoreDefaults';
import { normalizeQuickWANumber, prepareWhatsAppContacts } from '../../../shared/whatsapp/quickStoreWhatsApp';
import { applyMerchantAdminTheme, applyPublicStoreTheme } from '../../../shared/theme/merchantAdminTheme';
import { writeCachedPublicStoreTheme } from '../../../shared/theme/loadingGateTheme';
import {
  buildFreshStoreSettingsSeed,
  clearCatalogChooserNotice,
  hasPendingCatalogChooserNotice,
  recordRenamedSlugAlias,
  replaceUrlAfterModalClose,
} from '../../../shared/store/catalogLifecycleSync';
import { invalidateStoreProfileCache } from '../../../shared/store/storeProfileFetcher';
import {
  resolveOrUploadDeferredImage,
  rollbackUploadedStorageObject,
} from '../../../shared/upload/deferredImageUpload';
import {
  DEFAULT_IMAGE_FOCUS,
  extractProductImageFocusList,
  normalizeImageFocus,
} from '../../../shared/catalog/productFocusAndPromo';

const DEFAULT_TIMEZONE = 'Asia/Jakarta';

export async function runHandleCreateStoreSubmit(e: React.FormEvent, ctx: any) {
  e.preventDefault();
  const validation = validateCreateStoreFields({
    storeName: ctx.createStoreForm.store_name,
    storeSlug: ctx.createStoreForm.store_slug,
    whatsappNumber: ctx.createStoreForm.whatsapp_number || '',
    slugUnavailable: Boolean(ctx.createStoreSlugStatus && !ctx.createStoreSlugStatus.available),
    slugMessage: ctx.createStoreSlugStatus?.message,
  });
  if (!validation.valid) {
    ctx.setCreateStoreFieldErrors(validation.errors);
    ctx.setCreateStoreError(null);
    if (validation.firstErrorKey) {
      focusFieldByKey(`create_store_${validation.firstErrorKey}`, document);
    }
    return;
  }
  ctx.setCreateStoreFieldErrors({});
  ctx.setCreateStoreLoading(true);
  ctx.setCreateStoreError(null);
  try {
    const normalizedWA = normalizeQuickWANumber(ctx.createStoreForm.whatsapp_number || '');
    const res = await fetch(`${API_BASE}/user/stores/create`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        ...ctx.createStoreForm,
        whatsapp_number: normalizedWA,
        timezone: detectBrowserTimezone(),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      clearCatalogChooserNotice();
      apiClient.invalidate();
      invalidateStoreProfileCache();

      if (!data.mfa_required && !data.mfa_setup_required) {
        markClientSessionActive();
        ctx.setToken(COOKIE_SESSION_MARKER);
      }
      if (data.user) {
        localStorage.setItem('catavor_user', JSON.stringify(data.user));
        ctx.setAdminUser(data.user);
      }
      if (data.stores) {
        localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
        ctx.setUserStores(data.stores);
      }
      const newSlug = data.store?.slug || ctx.createStoreForm.store_slug;
      const newTheme = data.store?.store_theme || ctx.createStoreForm.store_theme || 'navy';
      applyMerchantAdminTheme();
      const freshSeed = buildFreshStoreSettingsSeed(data.store, newSlug, newTheme);
      ctx.setSettings?.(freshSeed);
      ctx.setSettingsForm(freshSeed);
      ctx.setPendingStoreLogo?.(null);
      ctx.setPendingStoreCover?.(null);
      ctx.setSettingsFieldErrors?.({});
      ctx.setSettingsSuccess?.(null);
      ctx.setShowSlugConfirmModal?.(false);
      try {
        localStorage.setItem(`catavor_store_${newSlug.toLowerCase()}`, JSON.stringify(freshSeed));
        localStorage.setItem('catavor_settings', JSON.stringify(freshSeed));
        sessionStorage.removeItem('catavor_merchant_active_ticket');
        sessionStorage.removeItem('catavor_merchant_active_ticket_id');
        sessionStorage.removeItem('catavor_merchant_active_ticket_data');
        sessionStorage.removeItem('catavor_active_desktop_notification_id');
        sessionStorage.removeItem('catavor_active_desktop_notification_data');
      } catch {}

      ctx.setFaunas?.([]);
      ctx.setServerAdminItems?.([]);
      ctx.setServerCatalogItems?.([]);
      ctx.setSelectedFauna?.(null);
      ctx.setIsDetailActive?.(false);
      ctx.setError?.(null);
      ctx.setStoreChooserComplianceAlert?.(null);
      ctx.setIsFirstTimeLogin?.(false);
      if (ctx.desktopLastLoadedSlugRef) {
        ctx.desktopLastLoadedSlugRef.current = '';
      }

      const currentUserId = data.user?.id || ctx.adminUser?.id;
      if (currentUserId && newSlug) {
        saveUserActiveSlug(currentUserId, newSlug);
        broadcastAuthEvent({ type: 'STORE_CHANGED', userId: currentUserId, slug: newSlug, token: COOKIE_SESSION_MARKER });
      } else if (newSlug) {
        try {
          localStorage.setItem('catavor_active_slug', newSlug);
          sessionStorage.setItem('catavor_active_slug_selected', newSlug);
        } catch {}
      }

      ctx.setStoreSlug(newSlug);
      ctx.setShowCreateStoreModal(false);
      ctx.setShowStoreDropdown(false);
      ctx.setShowStoreSwitcherModal(false);
      ctx.setCreateStoreForm({ store_name: '', store_slug: '', store_slogan: '', whatsapp_number: '', store_theme: 'navy' });
      ctx.setCreateStoreSlugStatus(null);
      ctx.setPortalTab('home');
      ctx.setView('admin');
      ctx.setAdminTab('items');
      window.history.pushState({}, '', appendViewParam(`/${newSlug}/admin/items`));
      await ctx.loadData(newSlug);
      ctx.desktopFetchMyQuotaRef?.current?.(true);
      ctx.showToast(`Profil katalog baru "${data.store?.store_title || newSlug}" berhasil dibuat!`, 'success');
    } else {
      if (data?.field_errors && typeof data.field_errors === 'object') {
        ctx.setCreateStoreFieldErrors(data.field_errors);
        const firstServerKey = Object.keys(data.field_errors)[0];
        if (firstServerKey) {
          focusFieldByKey(`create_store_${firstServerKey}`, document);
        }
      }
      ctx.setCreateStoreError(data?.message || 'Gagal membuat profil katalog baru');
    }
  } catch {
    ctx.setCreateStoreError('Koneksi terputus. Gagal membuat profil katalog.');
  } finally {
    ctx.setCreateStoreLoading(false);
  }
}

export async function runHandleStartOrOpenAppeal(ctx: any) {
  const forceNewReappeal = Boolean(ctx.forceNewReappeal);
  const slug = ctx.storeSlug || ctx.getStoreSlug() || '';
  const currentStoreSlug = slug.toLowerCase();
  const currentStoreObj = ctx.userStores?.find((s: any) => s.slug?.toLowerCase() === currentStoreSlug);
  const currentStoreId = currentStoreObj?.id;
  const caseId = ctx.currentSuspensionCaseId;
  const storeTitle = ctx.settings.store_title || currentStoreObj?.store_title || slug || 'Katalog';

  const existingAppeal = ctx.suspendedAppealInfo.activeAppeal || ctx.tickets.find((t: any) => {
    const isCurrentStore = (!t.store_id && !currentStoreId) ||
      (currentStoreId && t.store_id === currentStoreId) ||
      (t.store?.slug || '').toLowerCase() === currentStoreSlug;
    if (!isCurrentStore) return false;
    return (t.subject || '').includes(caseId);
  });

  if (existingAppeal && !forceNewReappeal) {
    ctx.setSelectedTicket(existingAppeal);
    ctx.fetchTicketDetails(existingAppeal.id);
    ctx.setShowCreateTicketModal(false);
    ctx.setDesktopSuspendedView('chat');
    if (slug) window.history.pushState({}, '', `/${slug}/admin/appeal`);
    return;
  }

  const appealPolicy = ctx.suspendedAppealInfo?.appealPolicy;
  if (appealPolicy && !appealPolicy.can_reappeal) {
    ctx.showToast(
      appealPolicy.reappeal_blocked_reason || 'Pengajuan banding belum dapat dikirim kembali saat ini.',
      'error',
    );
    return;
  }

  ctx.setIsStartingAppeal(true);
  try {
    const subject = `Banding Kepatuhan Profil Katalog: ${storeTitle} [${caseId}]`;
    const initialMessage = `Halo Tim Kepatuhan Platform Catavor,

Saya selaku pengelola profil katalog mengajukan permohonan banding dan peninjauan kembali atas penangguhan (suspend) profil katalog kami:
• Profil Katalog: ${storeTitle} (${slug ? `/${slug}` : '-'})
• ID Kasus Penangguhan: ${caseId}
• Alasan Terdeteksi: ${ctx.settings.suspension_reason || 'Pemeriksaan kepatuhan kebijakan komunitas'}

Informasi Konteks:
Penangguhan ini khusus berlaku terhadap akun profil katalog toko, bukan akun Google/Gmail pengguna. Kami telah meninjau kembali data dan operasional katalog kami dan siap memberikan klarifikasi serta bukti kepatuhan agar operasional profil katalog dapat kembali aktif.

Terima kasih atas perhatian dan kerja samanya.`;

    const res = await fetch(`${API_BASE}/support/tickets`, {
      method: 'POST',
      headers: ctx.getAuthHeaders(),
      body: JSON.stringify({
        subject,
        category: 'compliance',
        priority: 'high',
        store_id: currentStoreId || undefined,
        message: initialMessage,
      }),
    });

    const data = await res.json();
    if (res.ok && data.success && data.data) {
      const newTicket = data.data;
      ctx.showToast('Obrolan banding kepatuhan berhasil dibuat.', 'success');
      ctx.setTickets((prev: any[]) => [newTicket, ...prev.filter((t: any) => t.id !== newTicket.id)]);
      ctx.setSelectedTicket(newTicket);
      ctx.fetchTicketDetails(newTicket.id);
      ctx.setShowCreateTicketModal(false);
      ctx.setDesktopSuspendedView('chat');
      if (slug) window.history.pushState({}, '', `/${slug}/admin/appeal`);
    } else {
      ctx.showToast(data.message || 'Gagal memulai obrolan banding.', 'error');
    }
  } catch {
    ctx.showToast('Koneksi terputus. Gagal memulai obrolan banding.', 'error');
  } finally {
    ctx.setIsStartingAppeal(false);
  }
}

export async function runHandleSaveBackupPassword(e: React.FormEvent | undefined, ctx: any) {
  if (e) e.preventDefault();
  const hasCustomPassword = Boolean((ctx.adminUser as any)?.has_custom_password);
  if (hasCustomPassword && !ctx.backupPasswordForm.current_password) {
    const msg = 'Kata sandi saat ini wajib diisi.';
    ctx.setBackupPasswordError(msg);
    ctx.showToast(msg, 'error');
    return { ok: false };
  }
  const googleReauthToken = String(ctx.googleReauthToken || '').trim();
  if (!hasCustomPassword && !googleReauthToken) {
    const msg = 'Verifikasi ulang akun Google wajib diselesaikan sebelum menyetel kata sandi cadangan pertama.';
    ctx.setBackupPasswordError(msg);
    ctx.showToast(msg, 'error');
    return { ok: false, reauthRequired: true };
  }
  const pass = ctx.backupPasswordForm.password || '';
  if (pass.length < 10) {
    const msg = 'Kata sandi minimal 10 karakter.';
    ctx.setBackupPasswordError(msg);
    ctx.showToast(msg, 'error');
    return;
  }
  if (new TextEncoder().encode(pass).length > 72) {
    const msg = 'Kata sandi maksimal 72 karakter/byte.';
    ctx.setBackupPasswordError(msg);
    ctx.showToast(msg, 'error');
    return;
  }
  if (pass.length < 15) {
    const hasLetter = /[a-zA-Z]/.test(pass);
    const hasNumberOrSymbol = /[0-9]/.test(pass) || /[^a-zA-Z0-9\s]/.test(pass);
    if (!hasLetter || !hasNumberOrSymbol) {
      const msg = 'Kata sandi 10-14 karakter harus mengombinasikan huruf dengan angka atau simbol.';
      ctx.setBackupPasswordError(msg);
      ctx.showToast(msg, 'error');
      return;
    }
  }
  if (pass !== ctx.backupPasswordForm.confirm_password) {
    const msg = 'Konfirmasi kata sandi tidak cocok.';
    ctx.setBackupPasswordError(msg);
    ctx.showToast(msg, 'error');
    return;
  }
  if (ctx.backupPasswordForm.current_password && pass === ctx.backupPasswordForm.current_password) {
    const msg = 'Kata sandi baru tidak boleh sama dengan kata sandi saat ini.';
    ctx.setBackupPasswordError(msg);
    ctx.showToast(msg, 'error');
    return;
  }
  ctx.setBackupPasswordLoading(true);
  ctx.setBackupPasswordError(null);
  ctx.setBackupPasswordSuccess(null);
  try {
    const pwdPayload: Record<string, string> = {
      name: ctx.profileForm.name || (ctx.adminUser as any)?.name || 'Admin',
      current_password: ctx.backupPasswordForm.current_password || '',
      password: ctx.backupPasswordForm.password,
      confirm_password: ctx.backupPasswordForm.confirm_password,
    };
    if (!hasCustomPassword && googleReauthToken) {
      pwdPayload.google_reauth_token = googleReauthToken;
    }
    const applyBackupPwdSuccess = (data: any) => {
      if (!data.mfa_required && !data.mfa_setup_required) {
        markClientSessionActive();
        ctx.setToken(COOKIE_SESSION_MARKER);
      }
      if (data.user) {
        const mergedUser = { ...(ctx.adminUser || {}), ...data.user, has_custom_password: true, is_password_changed: true };
        ctx.setAdminUser(mergedUser);
        localStorage.setItem('catavor_user', JSON.stringify(mergedUser));
      } else if (ctx.adminUser) {
        const mergedUser = { ...ctx.adminUser, has_custom_password: true, is_password_changed: true };
        ctx.setAdminUser(mergedUser);
        localStorage.setItem('catavor_user', JSON.stringify(mergedUser));
      }
      const successMsg = hasCustomPassword
        ? 'Kata sandi akun Anda berhasil diperbarui! Pemberitahuan keamanan telah dikirim ke email Anda.'
        : 'Kata sandi akun cadangan berhasil disimpan! Pemberitahuan keamanan telah dikirim ke email Anda.';
      ctx.setBackupPasswordSuccess(successMsg);
      ctx.showToast(successMsg, 'success');
      ctx.setBackupPasswordForm({ current_password: '', password: '', confirm_password: '' });
      ctx.setShowBackupCurrentPasswordText(false);
      ctx.setShowBackupPasswordText(false);
      ctx.setShowBackupConfirmPasswordText(false);
    };
    const res = await fetch(`${API_BASE}/profile`, {
      method: 'POST',
      credentials: 'include',
      headers: ctx.getAuthHeaders(),
      body: JSON.stringify(pwdPayload),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      applyBackupPwdSuccess(data);
      return { ok: true };
    } else if (res.status === 428 && data.code === 'MFA_STEP_UP_REQUIRED') {
      ctx.setMfaStepUpAction({
        email: (ctx.adminUser as any)?.email || 'akun Anda',
        execute: async (mfaCode: string, factorType: string) => {
          const stepRes = await fetch(`${API_BASE}/profile`, {
            method: 'POST',
            credentials: 'include',
            headers: ctx.getAuthHeaders(),
            body: JSON.stringify({ ...pwdPayload, mfa_code: mfaCode, factor_type: factorType }),
          });
          const stepData = await stepRes.json();
          if (!stepRes.ok || !stepData.success) {
            throw new Error(stepData.message || 'Verifikasi faktor kedua gagal.');
          }
          ctx.setMfaStepUpAction(null);
          applyBackupPwdSuccess(stepData);
        },
      });
      return { ok: false };
    } else if (res.status === 401 && data.code === 'REAUTH_REQUIRED') {
      const errorMsg = data.message || 'Sesi Google kedaluwarsa. Silakan verifikasi ulang dengan Google.';
      ctx.setBackupPasswordError(errorMsg);
      ctx.showToast(errorMsg, 'error');
      return { ok: false, reauthRequired: true };
    } else {
      const errorMsg = data.message || 'Gagal menyimpan kata sandi.';
      ctx.setBackupPasswordError(errorMsg);
      ctx.showToast(errorMsg, 'error');
      return { ok: false };
    }
  } catch {
    const netErrorMsg = 'Gagal menghubungi server. Periksa koneksi internet Anda.';
    ctx.setBackupPasswordError(netErrorMsg);
    ctx.showToast(netErrorMsg, 'error');
  } finally {
    ctx.setBackupPasswordLoading(false);
  }
}

export async function runHandleSendProfileBackupOTP(ctx: any) {
  ctx.setProfileOtpLoading(true);
  ctx.setProfileOtpError(null);
  ctx.setProfileOtpSuccess(null);
  try {
    const res = await fetch(`${API_BASE}/profile/request-password-otp`, {
      method: 'POST',
      headers: ctx.getAuthHeaders(),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      ctx.setProfileOtpSent(true);
      ctx.setProfileOtpCooldown(60);
      const sMsg = data.message || 'Kode verifikasi telah dikirim ke WhatsApp / Email akun Anda.';
      ctx.setProfileOtpSuccess(sMsg);
      ctx.showToast(sMsg, 'success');
    } else {
      const errMsg = data.message || 'Gagal mengirim kode verifikasi.';
      ctx.setProfileOtpError(errMsg);
      ctx.showToast(errMsg, 'error');
    }
  } catch {
    const netErr = 'Gagal menghubungi server. Periksa koneksi internet Anda.';
    ctx.setProfileOtpError(netErr);
    ctx.showToast(netErr, 'error');
  } finally {
    ctx.setProfileOtpLoading(false);
  }
}

export async function runHandleResetProfileBackupPassword(e: React.FormEvent | undefined, ctx: any) {
  if (e) e.preventDefault();
  const otp = ctx.profileOtpCode.trim();
  const pwd = ctx.backupPasswordForm.password;
  const confirmPwd = ctx.backupPasswordForm.confirm_password;

  if (otp.length !== 6) {
    const msg = 'Kode OTP harus berjumlah 6 digit angka.';
    ctx.setProfileOtpError(msg);
    ctx.showToast(msg, 'error');
    return;
  }
  if (pwd.length < 10) {
    const msg = 'Kata sandi baru minimal 10 karakter.';
    ctx.setProfileOtpError(msg);
    ctx.showToast(msg, 'error');
    return;
  }
  if (new TextEncoder().encode(pwd).length > 72) {
    const msg = 'Kata sandi baru maksimal 72 karakter/byte.';
    ctx.setProfileOtpError(msg);
    ctx.showToast(msg, 'error');
    return;
  }
  if (pwd.length < 15) {
    const hasLetter = /[a-zA-Z]/.test(pwd);
    const hasNumberOrSymbol = /[0-9]/.test(pwd) || /[^a-zA-Z0-9\s]/.test(pwd);
    if (!hasLetter || !hasNumberOrSymbol) {
      const msg = 'Kata sandi baru 10-14 karakter harus mengombinasikan huruf dengan angka atau simbol.';
      ctx.setProfileOtpError(msg);
      ctx.showToast(msg, 'error');
      return;
    }
  }
  if (pwd !== confirmPwd) {
    const msg = 'Konfirmasi kata sandi baru tidak cocok.';
    ctx.setProfileOtpError(msg);
    ctx.showToast(msg, 'error');
    return;
  }

  ctx.setProfileOtpLoading(true);
  ctx.setProfileOtpError(null);
  try {
    const otpPayload = {
      name: ctx.profileForm.name || (ctx.adminUser as any)?.name || 'Admin',
      password: pwd,
      confirm_password: confirmPwd,
      otp,
    };
    const applyOtpPwdSuccess = (data: any) => {
      if (!data.mfa_required && !data.mfa_setup_required) {
        markClientSessionActive();
        ctx.setToken(COOKIE_SESSION_MARKER);
      }
      if (data.user) {
        const updatedUser = { ...(ctx.adminUser || {}), ...data.user, has_custom_password: true, is_password_changed: true };
        ctx.setAdminUser(updatedUser);
        localStorage.setItem('catavor_user', JSON.stringify(updatedUser));
      } else if (ctx.adminUser) {
        const updatedUser = { ...ctx.adminUser, has_custom_password: true, is_password_changed: true };
        ctx.setAdminUser(updatedUser);
        localStorage.setItem('catavor_user', JSON.stringify(updatedUser));
      }
      ctx.setBackupPasswordForm({ current_password: '', password: '', confirm_password: '' });
      ctx.setShowBackupCurrentPasswordText(false);
      ctx.setShowBackupPasswordText(false);
      ctx.setShowBackupConfirmPasswordText(false);
      ctx.setProfileOtpCode('');
      ctx.setProfileOtpSent(false);
      ctx.setProfilePasswordMode('standard');
      ctx.setProfileOtpError(null);
      ctx.setProfileOtpSuccess(null);
      const sMsg = 'Kata sandi akun Anda berhasil diperbarui via verifikasi OTP!';
      ctx.setBackupPasswordSuccess(sMsg);
      ctx.showToast(sMsg, 'success');
    };
    const res = await fetch(`${API_BASE}/profile`, {
      method: 'POST',
      credentials: 'include',
      headers: ctx.getAuthHeaders(),
      body: JSON.stringify(otpPayload),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      applyOtpPwdSuccess(data);
    } else if (res.status === 428 && data.code === 'MFA_STEP_UP_REQUIRED') {
      ctx.setMfaStepUpAction({
        email: (ctx.adminUser as any)?.email || 'akun Anda',
        execute: async (mfaCode: string, factorType: string) => {
          const stepRes = await fetch(`${API_BASE}/profile`, {
            method: 'POST',
            credentials: 'include',
            headers: ctx.getAuthHeaders(),
            body: JSON.stringify({ ...otpPayload, mfa_code: mfaCode, factor_type: factorType }),
          });
          const stepData = await stepRes.json();
          if (!stepRes.ok || !stepData.success) {
            throw new Error(stepData.message || 'Verifikasi faktor kedua gagal.');
          }
          ctx.setMfaStepUpAction(null);
          applyOtpPwdSuccess(stepData);
        },
      });
    } else {
      const errMsg = data.message || 'Gagal memperbarui kata sandi dengan OTP.';
      ctx.setProfileOtpError(errMsg);
      ctx.showToast(errMsg, 'error');
    }
  } catch {
    const netMsg = 'Gagal menghubungi server. Silakan coba kembali.';
    ctx.setProfileOtpError(netMsg);
    ctx.showToast(netMsg, 'error');
  } finally {
    ctx.setProfileOtpLoading(false);
  }
}

export async function runHandleSettingsSave(
  e: React.FormEvent | undefined,
  forceConfirmSlug: boolean,
  ctx: any
) {
  if (e) e.preventDefault();
  if (ctx.settings.dormancy_status === 'suspended' || ctx.settings.is_suspended) {
    ctx.showToast('Pengaturan nonaktif: toko dibekukan', 'error');
    return;
  }

  const currentNormalized = ((ctx.settings as any)?.slug || ctx.storeSlug || '').toLowerCase();
  const cleanNewSlug = ctx.settingsSlug.trim().toLowerCase();

  const wa = prepareWhatsAppContacts(parseWAContacts(ctx.settingsForm.whatsapp_number, 'draft'));
  if (wa.error) {
    ctx.showToast(wa.error, 'error');
    return;
  }

  const validation = validateStoreSettingsFields({
    storeTitle: ctx.settingsForm.store_title || '',
    slug: cleanNewSlug,
    currentSlug: currentNormalized,
    slugCheckStatus: ctx.slugCheckStatus,
    slugCheckMessage: ctx.slugCheckMessage,
    storeSlogan: ctx.settingsForm.store_slogan || '',
    officialWebsite: ctx.settingsForm.official_website || '',
    socialLinks: safeParseArrayJson<SocialLinkInput>(ctx.settingsForm.social_links),
    aboutCards: safeParseArrayJson<AboutCardInput>(ctx.settingsForm.about_cards),
  });
  if (!validation.valid) {
    ctx.setSettingsFieldErrors(validation.errors);
    if (validation.targetTab && ctx.settingsSubTab !== validation.targetTab) {
      ctx.setSettingsSubTab(validation.targetTab);
    }
    if (validation.firstErrorKey) {
      setTimeout(() => focusFieldByKey(validation.firstErrorKey!, document), 60);
    }
    const specificMsg =
      (validation.firstErrorKey && validation.errors[validation.firstErrorKey]) ||
      'Mohon periksa kembali kolom pengaturan yang masih kosong atau tidak valid.';
    ctx.showToast(specificMsg, 'error');
    return;
  }
  ctx.setSettingsFieldErrors({});

  if (cleanNewSlug && cleanNewSlug !== currentNormalized && !forceConfirmSlug) {
    ctx.setShowSlugConfirmModal(true);
    return;
  }

  ctx.setSettingsLoading(true);
  ctx.setSettingsSuccess(null);
  const uploadedKeysToRollback: string[] = [];
  const currentSlug = ctx.getStoreSlug() || ctx.storeSlug || '';
  const logoUploadHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...(currentSlug ? { 'X-Store-Slug': currentSlug } : {}),
  };
  try {
    const rawLogoValue =
      typeof ctx.settingsForm.store_logo_url === 'string' && /^data:image\//i.test(ctx.settingsForm.store_logo_url.trim()) && !ctx.pendingStoreLogo
        ? (typeof ctx.settings?.store_logo_url === 'string' && !/^data:image\//i.test(ctx.settings.store_logo_url.trim())
            ? ctx.settings.store_logo_url
            : '')
        : ctx.settingsForm.store_logo_url;
    const resolvedLogo = await resolveOrUploadDeferredImage({
      currentValue: rawLogoValue,
      staged: ctx.pendingStoreLogo,
      uploadOpts: {
        endpoint: `${API_BASE}/storage/upload?category=branding&variant=store_logo${currentSlug ? `&slug=${encodeURIComponent(currentSlug)}` : ''}`,
        headers: logoUploadHeaders,
      },
    });
    if (resolvedLogo.uploadedKey) uploadedKeysToRollback.push(resolvedLogo.uploadedKey);

    const resolvedCover = await resolveOrUploadDeferredImage({
      currentValue: ctx.settingsForm.store_cover_url || '',
      staged: ctx.pendingStoreCover || null,
      uploadOpts: {
        endpoint: `${API_BASE}/storage/upload?category=branding&variant=store_cover${currentSlug ? `&slug=${encodeURIComponent(currentSlug)}` : ''}`,
        headers: logoUploadHeaders,
      },
    });
    if (resolvedCover.uploadedKey) uploadedKeysToRollback.push(resolvedCover.uploadedKey);

    ctx.setPendingStoreLogo(null);
    if (ctx.setPendingStoreCover) ctx.setPendingStoreCover(null);
    ctx.setSettingsForm((prev: any) => ({
      ...prev,
      store_logo_url: resolvedLogo.finalUrl,
      store_cover_url: resolvedCover.finalUrl,
    }));

    const payload = {
      ...ctx.settingsForm,
      whatsapp_number: wa.value,
      store_logo_url: resolvedLogo.finalUrl,
      store_cover_url: resolvedCover.finalUrl,
      store_cover_position: ctx.settingsForm.store_cover_position || 'center',
      slug: cleanNewSlug || currentNormalized,
      about_cards: ctx.settingsForm.about_cards ? JSON.parse(ctx.settingsForm.about_cards) : [],
      social_links: ctx.settingsForm.social_links ? JSON.parse(ctx.settingsForm.social_links) : [],
    };

    const res = await fetch(`${API_BASE}/stores/update`, {
      method: 'POST',
      headers: ctx.getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      ctx.fetchMyQuota();
      const store = data.data;
      const updated = {
        slug: store.slug || cleanNewSlug || currentNormalized,
        whatsapp_number: store.whatsapp_number || '',
        store_slogan: store.store_slogan || '',
        promo_banner: store.promo_banner || '',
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
        store_theme: store.store_theme || ctx.settingsForm.store_theme || 'navy',
        theme_config: store.theme_config || ctx.settingsForm.theme_config || null,
        timezone: store.timezone || ctx.settingsForm.timezone || DEFAULT_TIMEZONE,
      };
      ctx.setSettings((prev: any) => ({ ...(prev || {}), ...updated }));
      ctx.setSettingsForm((prev: any) => ({ ...(prev || {}), ...updated }));
      ctx.setShowSlugConfirmModal(false);

      try {
        const slug = store.slug || ctx.getStoreSlug();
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
      } catch {}

      if (updated.store_theme) {
        applyPublicStoreTheme(updated.store_theme, { themeConfig: updated.theme_config });
      }

      if (data.authenticated || data.slug_changed) {
        try {
          markClientSessionActive();
        } catch {}
        ctx.setToken(COOKIE_SESSION_MARKER);
      }

      if (data.slug_changed && data.new_slug) {
        const newSlug = data.new_slug;
        recordRenamedSlugAlias(currentNormalized, newSlug);
        apiClient.invalidate();
        invalidateStoreProfileCache(currentNormalized);
        invalidateStoreProfileCache(newSlug);
        if (ctx.desktopLastLoadedSlugRef) {
          ctx.desktopLastLoadedSlugRef.current = newSlug.toLowerCase();
        }
        ctx.setStoreSlug(newSlug);
        ctx.setUserStores((prev: any[]) => {
          const base = Array.isArray(prev) && prev.length > 0 ? prev : (Array.isArray(ctx.userStores) ? ctx.userStores : []);
          const updatedStores = base.map((s: any) => s.id === store.id ? { ...s, slug: newSlug } : s);
          try { localStorage.setItem('catavor_stores', JSON.stringify(updatedStores)); } catch {}
          return updatedStores;
        });
        const currentUserId = ctx.adminUser?.id;
        if (ctx.adminUser) {
          const nextUser = { ...ctx.adminUser, store_slug: newSlug };
          try { localStorage.setItem('catavor_user', JSON.stringify(nextUser)); } catch {}
          ctx.setAdminUser?.(nextUser);
        }
        try {
          if (currentUserId) {
            saveUserActiveSlug(currentUserId, newSlug);
            broadcastAuthEvent({ type: 'STORE_CHANGED', userId: currentUserId, slug: newSlug, token: COOKIE_SESSION_MARKER });
          }
          localStorage.setItem('catavor_active_slug', newSlug);
          sessionStorage.setItem('catavor_active_slug_selected', newSlug);
          const currentPath = window.location.pathname;
          const updatedPath = currentPath.replace(new RegExp(`^/(?:u/)?${currentNormalized}\\b`, 'i'), `/${newSlug}`);
          replaceUrlAfterModalClose(updatedPath && updatedPath !== currentPath ? `${updatedPath}${window.location.search}` : `/${newSlug}/admin/settings`);
        } catch {}
        ctx.showToast(`Tautan katalog berhasil diperbarui ke catavor.com/${newSlug}!`);
      } else {
        ctx.showToast('Pengaturan katalog Anda berhasil disimpan!');
      }
    } else {
      for (const k of uploadedKeysToRollback) {
        await rollbackUploadedStorageObject({ key: k, headers: logoUploadHeaders, apiBase: API_BASE });
      }
      if (res.status === 401) {
        ctx.handleUnauthorized();
      } else {
        ctx.showToast(data.message || 'Gagal menyimpan pengaturan.', 'error');
      }
    }
  } catch (err: any) {
    for (const k of uploadedKeysToRollback) {
      await rollbackUploadedStorageObject({ key: k, headers: logoUploadHeaders, apiBase: API_BASE });
    }
    console.error(err);
    ctx.showToast(err?.message || 'Koneksi internet bermasalah. Gagal menyimpan pengaturan.', 'error');
  } finally {
    ctx.setSettingsLoading(false);
  }
}


export async function runFetchSupportTickets(silent: boolean | undefined, pageToFetch: number | undefined, ctx: any) {
  const { adminUser, debouncedTicketSearch, desktopIsFetchingTicketsRef, desktopLastTicketsFetchTimeRef, dynamicPlatformFavicon, fetchTicketDetails, getAuthHeaders, getStoreSlug, isFirstTicketLoadRef, playSupportChime, prevTicketMessagesRef, readTicketIdsRef, selectedTicket, setAdminTab, setLoadingTickets, setSelectedTicket, setTicketMetrics, setTicketTotalItems, setTicketTotalPages, setTickets, showToast, storeSlug, ticketFilter, ticketLimit, ticketPage, token, unmarkTicketIdRead } = ctx;
  if (silent === undefined) silent = false;
  if (pageToFetch === undefined) pageToFetch = ticketPage;
    if (!token) return;
    const now = Date.now();
    // Guard: Hindari duplicate in-flight requests yang memicu request storm
    if (desktopIsFetchingTicketsRef.current) return;
    // Guard: Throttle silent re-fetches minimal 1200ms antar pemanggilan
    if (silent && now - desktopLastTicketsFetchTimeRef.current < 1200) return;

    desktopIsFetchingTicketsRef.current = true;
    desktopLastTicketsFetchTimeRef.current = now;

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

      const activeSlug = storeSlug || getStoreSlug() || resolveActiveStoreSlug();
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
            store_slug: t.store_slug || t.store?.slug,
            store: t.store,
            subject: t.subject,
            category: t.category,
            priority: t.priority,
            status: t.status,
            raw_updated_at: t.updated_at,
            raw_last_message_at: t.last_message_at || t.updated_at,
            unread_count: unreadCount,
            has_unread: hasUnread,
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

                // Jika pengguna tidak sedang membuka chat tiket ini, lepas dari daftar tiket yang sudah dibaca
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
                setAdminTab('help');
                const slug = getStoreSlug();
                const tNum = (targetTicket as any).ticket_number || targetTicket.id;
                if (slug) window.history.pushState({}, '', `/${slug}/admin/help?ticket=${tNum}`);
              }
            );
            playSupportChime();

            if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
              try {
                new Notification('Balasan Baru dari CS Catavor', {
                  body: `Tiket #${(targetTicket as any).ticket_number || targetTicket.id}: ${latestSnippet}`,
                  icon: dynamicPlatformFavicon
                });
              } catch {}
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

        // Auto-restore selected ticket on initial page reload ONLY if explicitly in URL query params
        const urlTicketId = (new URLSearchParams(window.location.search)).get('ticket');
        if (urlTicketId && !selectedTicket) {
          const matched = mappedTickets.find(t => String(t.id) === String(urlTicketId) || (t.ticket_number && t.ticket_number.toLowerCase() === String(urlTicketId).toLowerCase()));
          if (matched) {
            setSelectedTicket(matched);
            fetchTicketDetails(matched.id);
          }
        }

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
      desktopIsFetchingTicketsRef.current = false;
      if (!silent) setLoadingTickets(false);
    }
  
}

export async function runProcessGoogleUserPayload(googleUser: { email?: string; name?: string; google_id?: string; avatar?: string; token?: string; credential?: string }, ctx: any) {
  const { desktopLastTokenCheckTimeRef, desktopVerifiedTokenRef, fetchMyStores, getStoreSlug, loadData, registerPlan, setAdminTab, setAdminUser, setIsFirstTimeLogin, setIsPasswordChanged, setMfaChallenge, setMfaSetupPending, setPortalTab, setRegisterForm, setRegisterStep, setSettingsSubTab, setShowStoreSwitcherModal, setStoreChooserComplianceAlert, setStoreSlug, setToken, setUserStores, setView, showToast } = ctx;

    try {
      if (!googleUser.email && !googleUser.token && !googleUser.credential) {
        showToast('Gagal mendapatkan informasi email dari Google. Pastikan izin akses profil disetujui.', 'error');
        return;
      }

      const currentRequestedSlug = getStoreSlug();
      const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase().split('?')[0].replace(/\/+$/, '') : '';
      const isPlatformAdminPortal = !isCatalogChooserRoute(curPath) && (curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath.startsWith('/platform/') || curPath === '/ops' || curPath.startsWith('/ops/'));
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
          timezone: (await import('../../../shared/timezone/timezoneHelpers')).detectBrowserTimezone()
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
          desktopLastTokenCheckTimeRef.current = Date.now();
          desktopVerifiedTokenRef.current = COOKIE_SESSION_MARKER;
          markClientSessionActive();
          localStorage.setItem('catavor_user', JSON.stringify(data.user));
          if (data.stores) {
            localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
            setUserStores(data.stores);
          }
          localStorage.setItem('catavor_password_changed', 'true');
          const userTheme = data.active_store?.store_theme || data.user.store_theme || 'navy';
          applyPublicStoreTheme(userTheme);
          setToken(COOKIE_SESSION_MARKER);
          setAdminUser(data.user);
          setIsPasswordChanged(true);

          if (isPlatformAdmin(data.user)) {
            setStoreSlug(null);
            setPortalTab('home');
            setView('admin');
            window.history.pushState({}, '', '/admin');
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
            showToast('Selamat datang di Platform Console!', 'success');
            return;
          }

          // Case 1: Specific store login (e.g. /adidas/login or /adidas/admin)
          if (currentRequestedSlug) {
            sessionStorage.removeItem('catavor_auth_redirect');
            const targetSlug = currentRequestedSlug;
            saveUserActiveSlug(data.user.id, targetSlug);
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
            setStoreSlug(targetSlug);
            setIsFirstTimeLogin(false);
            setShowStoreSwitcherModal(false);
            setPortalTab('home');
            setView('admin');
            setAdminTab('items');
            window.history.pushState({}, '', `/${targetSlug}/admin/items`);
            loadData(targetSlug);
            showToast(`Selamat datang di ${data.active_store?.store_title || targetSlug}!`, 'success');
            return;
          }

          // Case 2: General login from root /login
          const availableStores = (data.stores && Array.isArray(data.stores)) ? data.stores : [];
          if (availableStores.length === 1 && availableStores[0]?.slug) {
            const singleSlug = availableStores[0].slug;
            saveUserActiveSlug(data.user.id, singleSlug);
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
            setStoreSlug(singleSlug);
            setIsFirstTimeLogin(false);
            setShowStoreSwitcherModal(false);
            setPortalTab('home');
            setView('admin');
            setAdminTab('items');
            window.history.pushState({}, '', `/${singleSlug}/admin/items`);
            loadData(singleSlug);
            showToast(`Selamat datang di ${availableStores[0].store_title || singleSlug}!`, 'success');
            return;
          }

          // Case 3: Merchant with >= 2 stores - Check if user has a remembered active store
          const rememberedSlug = getSavedUserSlug(data.user.id);
          if (rememberedSlug && availableStores.some((s: any) => s.slug === rememberedSlug)) {
            saveUserActiveSlug(data.user.id, rememberedSlug);
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
            setStoreSlug(rememberedSlug);
            setIsFirstTimeLogin(false);
            setShowStoreSwitcherModal(false);
            setPortalTab('home');
            setView('admin');
            setAdminTab('items');
            window.history.pushState({}, '', `/${rememberedSlug}/admin/items`);
            loadData(rememberedSlug);
            const matchedStore = availableStores.find((s: any) => s.slug === rememberedSlug);
            showToast(`Selamat datang kembali di ${matchedStore?.store_title || rememberedSlug}!`, 'success');
            return;
          }

          let redirectRestored = false;
          try {
            const urlNext = typeof window !== 'undefined' ? sanitizeInternalNextPath(new URLSearchParams(window.location.search).get('next')) : null;
            const savedRedirect = sessionStorage.getItem('catavor_auth_redirect');
            const parsed = savedRedirect ? JSON.parse(savedRedirect) : null;
            if (savedRedirect) sessionStorage.removeItem('catavor_auth_redirect');
            const candidatePath = sanitizeInternalNextPath(urlNext || parsed?.path || '');
            const isAllowedTarget = Boolean(candidatePath && (candidatePath.includes('/admin') || isPreviewPathname(candidatePath)));
            if (candidatePath && isAllowedTarget) {
              const pathSlug = candidatePath.split('/').filter(Boolean)[0];
              const allowedStores: any[] = Array.isArray(data.stores) ? data.stores : (data.user?.stores || []);
              const ownsTargetSlug = !pathSlug || isReservedStoreSlug(pathSlug) ||
                allowedStores.some((s: any) => s?.slug?.toLowerCase() === pathSlug.toLowerCase()) ||
                data.user?.store_slug?.toLowerCase() === pathSlug.toLowerCase();
              if (ownsTargetSlug) {
                window.history.pushState({}, '', candidatePath);
                setView(isPreviewPathname(candidatePath) ? 'catalog' : 'admin');
                if (parsed?.tab && !isPreviewPathname(candidatePath)) setAdminTab(parsed.tab);
                if (parsed?.settingsSubTab && !isPreviewPathname(candidatePath)) setSettingsSubTab(parsed.settingsSubTab);
                redirectRestored = true;
                if (pathSlug && !isReservedStoreSlug(pathSlug)) {
                  saveUserActiveSlug(data.user.id, pathSlug);
                  broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
                  setStoreSlug(pathSlug);
                  loadData(pathSlug);
                }
              }
            }
          } catch {}

          if (!redirectRestored) {
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
            try {
              sessionStorage.removeItem('catavor_active_slug_selected');
            } catch {}
            setStoreSlug(null);
            setIsFirstTimeLogin(true);
            setShowStoreSwitcherModal(true);
            setStoreChooserComplianceAlert(null);
            setPortalTab('home');
            applyPublicStoreTheme('navy', { forcePublic: true });
            window.history.pushState({}, '', '/catalogs');
            fetchMyStores();
            showToast('Silakan pilih profil katalog yang ingin Anda kelola.', 'info');
          }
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

export async function runOpenEditModal(rawItem: Fauna, ctx: any) {
  const { activeEditHydrateIdRef, catalogMetrics, getStoreSlug, isStoreOwner, lastPaidPriceRef, setAdminTab, setCrudError, setCrudFieldErrors, setCrudForm, setCrudImageFiles, setCrudImageFocus, setCrudImages, setCrudMode, setCustomClass, setCustomConservationStatus, setCustomHabitat, setCustomShippingCoverage, setEditId, setEditingModerationMeta, setIsFreePrice, setShowCrudModal, setShowCustomClassInput, setShowCustomConservationStatusInput, setShowCustomHabitatInput, setShowCustomShippingCoverageInput, setUploadProgressText, setView, settings, showToast, storeQuota, storeSlug, typeDraftsRef, view } = ctx;

    const inPreview = typeof window !== 'undefined' && isPreviewPathname(window.location.pathname);
    if (!canManageDetailItem({
      isPublicStorefront: view !== 'admin' && !inPreview,
      isAdminView: view === 'admin',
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
        setView('admin');
        setAdminTab('subscription');
        const slug = getStoreSlug();
        if (slug) window.history.pushState({}, '', `/${slug}/admin/subscription`);
        return;
      }
    }

    let item = rawItem;
    if (rawItem?.id && !hasFullProductDetail(rawItem)) {
      activeEditHydrateIdRef.current = rawItem.id;
      try {
        const slug = storeSlug || getStoreSlug() || '';
        const res = await apiClient.get<any>(`/products/${rawItem.id}`, { slug });
        if (activeEditHydrateIdRef.current !== rawItem.id) return;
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
    setEditingModerationMeta(
      (item as any).moderation_status && (item as any).moderation_status !== 'none'
        ? { status: String((item as any).moderation_status), reason: String((item as any).moderation_reason || '') }
        : null
    );

    const itemType = (item.product_type || 'physical') as ItemCategoryType;
    const { getItemTypeFormConfig, getAvailabilityStatusOptions } = await import('../constants/catalogDomainConstants');
    const {
      hydrateLegacyFaunaMeasurements,
      hydrateLegacyPlantSize,
      normalizeElectricityInput,
      normalizeOptionalCountInput,
      normalizePropertyAreaInput,
      normalizeStorageTempValue,
    } = await import('../../../shared/catalog/measurementHelpers');
    const typeConfig = getItemTypeFormConfig(itemType);
    const minOrderVal = item.min_order ?? item.attributes?.min_order ?? 1;
    const maxOrderVal = (item.max_order !== null && item.max_order !== undefined) ? item.max_order : (item.attributes?.max_order ?? '');
    const isRekberEnabled = (item.detailed_info?.enable_wa_rekber !== undefined && item.detailed_info?.enable_wa_rekber !== null)
      ? Boolean(item.detailed_info.enable_wa_rekber)
      : ((item.attributes?.enable_wa_rekber !== undefined && item.attributes?.enable_wa_rekber !== null) ? Boolean(item.attributes.enable_wa_rekber) : itemType !== 'automotive');
    const isDirectEnabled = item.detailed_info?.enable_wa_direct !== undefined
      ? Boolean(item.detailed_info.enable_wa_direct)
      : (item.attributes?.enable_wa_direct !== undefined ? Boolean(item.attributes.enable_wa_direct) : true);

    const faunaM = hydrateLegacyFaunaMeasurements(item);
    const plantM = hydrateLegacyPlantSize(item.attributes);
    const rawHabitat = String(item.attributes?.habitat || item.habitat || '').trim();
    const cleanHabitat = rawHabitat.toLowerCase() === 'general' ? '' : rawHabitat;
    const rawPhysWeight = Number(item.attributes?.weight ?? 0);
    const resolvedPhysWeightUnit: 'gram' | 'kg' =
      item.attributes?.weight_unit === 'kg' || item.attributes?.weight_unit === 'gram'
        ? item.attributes.weight_unit
        : (rawPhysWeight >= 1000 && rawPhysWeight % 100 === 0 ? 'kg' : 'gram');

    setCrudMode('edit')
    setEditId(item.id)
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
      shipping_coverage: item.detailed_info?.shipping_coverage || (item.is_shipping_available ? 'Bisa Kirim se-Indonesia' : 'Ambil Sendiri di Toko (No Shipping)'),
      purchase_links: item.detailed_info?.purchase_links || [
        ...(item.detailed_info?.shopee_url ? [{ platform: 'Shopee', url: item.detailed_info.shopee_url }] : []),
        ...(item.detailed_info?.tokopedia_url ? [{ platform: 'Tokopedia', url: item.detailed_info.tokopedia_url }] : []),
        ...(item.detailed_info?.lazada_url ? [{ platform: 'Lazada', url: item.detailed_info.lazada_url }] : []),
        ...(item.detailed_info?.bukalapak_url ? [{ platform: 'Bukalapak', url: item.detailed_info.bukalapak_url }] : []),
        ...(item.detailed_info?.custom_shop_url ? [{ platform: item.detailed_info.custom_shop_name || 'Marketplace', url: item.detailed_info.custom_shop_url }] : [])
      ],
      enable_wa_rekber: isRekberEnabled,
      enable_wa_direct: isDirectEnabled,
      whatsapp_contact_id: item.detailed_info?.whatsapp_contact_id || 'default',
      product_type: itemType,
      is_active: (item as any).is_active !== false,
      attributes: {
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
        credit_info: item.attributes?.credit_info ?? '',
        plant_height: plantM.plant_height,
        pot_size: plantM.pot_size,
        protection_status: item.attributes?.protection_status || 'Non-Dilindungi (Aman Diperjualbelikan)',
        delivery_condition: item.attributes?.delivery_condition || 'Kirim Bersama Pot & Media Tanam'
      }
    })
    typeDraftsRef.current = createInitialTypeDrafts(
      itemType,
      item.class || typeConfig.defaultCategory,
      item.attributes,
      item.detailed_info?.shipping_coverage || (item.is_shipping_available ? 'Bisa Kirim se-Indonesia' : 'Ambil Sendiri di Toko (No Shipping)'),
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
    setCrudFieldErrors({});
    setShowCrudModal(true)
  
}

export async function runHandleFaunaSubmit(e: React.FormEvent, ctx: any) {
  const { adminTab, crudForm, crudImageFiles, crudImageFocus, crudImages, crudMode, customClass, customConservationStatus, customHabitat, desktopCatalogMetricsLastFetchRef, editId, fetchMyQuota, getAuthHeaders, getStoreSlug, handleUnauthorized, inlineStoreWaInputRef, inlineStoreWaNumber, isDetailActive, isFreePrice, loadData, normalizeUploadedUrl, platformSettings, resetCrudState, selectedFauna, setAdminItemsRefreshKey, setCrudError, setCrudFieldErrors, setCrudLoading, setInlineStoreWaError, setInlineStoreWaNumber, setSelectedFauna, setSettings, setSettingsForm, setShowCrudModal, setUploadProgressText, settings, showCustomClassInput, showCustomConservationStatusInput, showCustomHabitatInput, showToast, storeSlug, storefrontWA, token, view } = ctx;

    e.preventDefault()
    setCrudError(null)

    const [
      { getAvailabilityStatusOptions },
      { validateCatalogItemForm, focusCatalogFieldError },
      { validateQuickWANumber, isAnyWAChannelActive, saveQuickStoreWhatsApp }
    ] = await Promise.all([
      import('../constants/catalogDomainConstants'),
      import('../../../shared/catalog/itemFormValidation'),
      import('../../../shared/whatsapp/quickStoreWhatsApp')
    ]);

    const rawFilteredImages = crudImages.map((img: string) => img.trim()).filter(Boolean)
    const selectedClass = showCustomClassInput ? customClass.trim() : crudForm.class
    const selectedHabitat = showCustomHabitatInput ? customHabitat.trim() : crudForm.habitat
    const selectedConservationStatus = showCustomConservationStatusInput ? customConservationStatus.trim() : crudForm.conservation_status
    const termsVal = (crudForm.shipping_terms || '').trim()
    const isNoShipping = termsVal.toLowerCase().includes('ambil sendiri') || termsVal.toLowerCase().includes('pickup only') || termsVal.toLowerCase().includes('dine-in') || termsVal.toLowerCase().includes('no shipping')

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

    const currentSlug = getStoreSlug() || storeSlug || '';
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
    }

    const isNoMinMax = crudForm.product_type === 'service' || crudForm.product_type === 'property' || crudForm.product_type === 'automotive';
    const minOrderNum = isNoMinMax ? 1 : Math.max(1, parseInt(String(crudForm.min_order)) || 1);
    const maxOrderParsed = isNoMinMax ? null : (crudForm.max_order !== '' && crudForm.max_order !== null && crudForm.max_order !== undefined ? parseInt(String(crudForm.max_order)) : null);
    const maxOrderNum = isNoMinMax ? null : ((maxOrderParsed && maxOrderParsed > 0) ? Math.max(minOrderNum, maxOrderParsed) : null);

    try {
      if (!hasConfiguredStoreWA && itemNeedsWA) {
        setUploadProgressText('Menyimpan nomor WhatsApp toko ke profil...');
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
      }

      // Step A: Deferred Upload Execution - upload any staged File objects right now
      const uploadedImages: string[] = [];
      const uploadedImageFocus: string[] = [];

      for (let i = 0; i < crudImages.length; i++) {
        const imgVal = crudImages[i].trim();
        if (!imgVal) continue;
        const resolvedFocus = normalizeImageFocus(crudImageFocus?.[i]);

        const pendingFile = crudImageFiles[i];
        if (pendingFile && imgVal.startsWith('blob:')) {
          setUploadProgressText(`Mengunggah foto ${uploadedImages.length + 1}...`);
          const formData = new FormData();
          formData.append('image', pendingFile);

          const uploadRes = await fetch(`${API_BASE}/storage/upload?category=products${currentSlug ? `&slug=${encodeURIComponent(currentSlug)}` : ''}`, {
            method: 'POST',
            headers: {
              'Accept': 'application/json',
              ...(currentSlug ? { 'X-Store-Slug': currentSlug } : {})
            },
            body: formData
          });

          const uploadData = await uploadRes.json();
          if (!uploadRes.ok || !uploadData.success || !uploadData.url) {
            throw new Error(uploadData.message || `Gagal mengunggah foto ke-${i + 1}`);
          }
          uploadedImages.push(normalizeUploadedUrl(uploadData.url));
          uploadedImageFocus.push(resolvedFocus);
        } else {
          uploadedImages.push(imgVal);
          uploadedImageFocus.push(resolvedFocus);
        }
      }

      setUploadProgressText('Menyimpan data item...');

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

      const cleanedAttributes: Record<string, any> = {
        ...crudForm.attributes,
        conservation_status: effectiveAvailabilityStatus,
        min_order: minOrderNum,
        max_order: maxOrderNum,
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
        enable_wa_rekber: (hasConfiguredStoreWA || itemNeedsWA) ? ((isAutomotive ? crudForm.enable_wa_rekber === true : crudForm.enable_wa_rekber !== false) && platformSettings.rekber_enabled !== '0' && settings.enable_wa_rekber !== false) : false,
        enable_wa_direct: (hasConfiguredStoreWA || itemNeedsWA) ? (crudForm.enable_wa_direct !== false && settings.enable_wa_direct !== false) : false,
        whatsapp_contact_id: crudForm.whatsapp_contact_id || 'default'
      };

      const finalPriceNum = isFreePrice ? 0 : Number(crudForm.price);
      const parsedCompareAtRaw = !isFreePrice && crudForm.compare_at_price !== '' && crudForm.compare_at_price !== null && crudForm.compare_at_price !== undefined
        ? Number(crudForm.compare_at_price)
        : null;
      const effectiveCompareAt = parsedCompareAtRaw && parsedCompareAtRaw > finalPriceNum ? parsedCompareAtRaw : null;

      const payload = {
        name: crudForm.name,
        scientific_name: (isFauna || isPlant) ? (crudForm.scientific_name || '') : '',
        class: selectedClass,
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
        image_url: uploadedImages[0],
        gallery_images: uploadedImages,
        image_focus: uploadedImageFocus,
        product_type: crudForm.product_type,
        is_active: crudForm.is_active !== false,
        attributes: cleanedAttributes,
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
          images: uploadedImages,
          image_focus: uploadedImageFocus,
          purchase_links: isAutomotive ? [] : crudForm.purchase_links.filter((link: any) => link.platform.trim() !== '' && link.url.trim() !== ''),
          enable_wa_rekber: (hasConfiguredStoreWA || itemNeedsWA) ? ((isAutomotive ? crudForm.enable_wa_rekber === true : crudForm.enable_wa_rekber !== false) && platformSettings.rekber_enabled !== '0' && settings.enable_wa_rekber !== false) : false,
          enable_wa_direct: (hasConfiguredStoreWA || itemNeedsWA) ? (crudForm.enable_wa_direct !== false && settings.enable_wa_direct !== false) : false,
          whatsapp_contact_id: crudForm.whatsapp_contact_id || 'default'
        }
      }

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
        if (crudImages && Array.isArray(crudImages)) {
          crudImages.forEach(img => {
            if (img && img.startsWith('blob:')) {
              try { URL.revokeObjectURL(img); } catch {}
            }
          });
        }
        setShowCrudModal(false);
        resetCrudState('physical');

        const slug = storeSlug || getStoreSlug() || '';
        const targetCleanUrl = (isDetailActive && selectedFauna?.id)
          ? `/${slug}/admin/items?item=${selectedFauna.id}`
          : `/${slug}/admin/items`;
        if (slug) {
          window.history.replaceState({}, '', targetCleanUrl);
        }

        if (data.data && isDetailActive && selectedFauna) {
          setSelectedFauna(data.data);
        }

        apiClient.invalidate();
        desktopCatalogMetricsLastFetchRef.current = null;
        setAdminItemsRefreshKey((prev: number) => prev + 1);
        loadData();
        fetchMyQuota();
        showToast(crudMode === 'create' ? 'Item katalog berhasil ditambahkan!' : 'Item katalog berhasil diperbarui!');
        if (view === 'admin') {
          sessionStorage.setItem('catavor_desktop_view', 'admin');
          sessionStorage.setItem('catavor_desktop_admin_tab', adminTab || 'items');
        }
      } else {
        if (res.status === 401) {
          handleUnauthorized()
        } else if (data.errors) {
          const firstErr = Object.values(data.errors)[0] as string[]
          setCrudError(firstErr[0])
          showToast(firstErr[0], 'error')
        } else {
          setCrudError(data.message || 'Terjadi kesalahan sistem.')
          showToast(data.message || 'Gagal menyimpan item katalog.', 'error')
        }
      }
    } catch (err: any) {
      console.error(err)
      const errDetail = err?.message || 'Koneksi terputus ke server.'
      setCrudError(errDetail)
      showToast(errDetail, 'error')
    } finally {
      setCrudLoading(false)
      setUploadProgressText(null)
    }
  
}


export async function runFinalizeLogin(data: any, currentRequestedSlug: string | null, ctx: any) {
  const { desktopLastTokenCheckTimeRef, desktopVerifiedTokenRef, fetchMyStores, loadData, setAdminTab, setAdminUser, setBannedStores, setCanCreateStore, setIsFirstTimeLogin, setIsPasswordChanged, setLoginForm, setPortalTab, setSettingsForm, setSettingsSubTab, setShowStoreSwitcherModal, setStoreChooserComplianceAlert, setStoreSlug, setToken, setUserStores, setView, showToast } = ctx;

      desktopLastTokenCheckTimeRef.current = Date.now();
      desktopVerifiedTokenRef.current = COOKIE_SESSION_MARKER;
      markClientSessionActive()
      localStorage.setItem('catavor_user', JSON.stringify(data.user))
      if (data.stores) {
        localStorage.setItem('catavor_stores', JSON.stringify(data.stores))
        setUserStores(data.stores)
      }
      const loginBannedStores = Array.isArray(data.banned_stores) ? data.banned_stores : [];
      if (Array.isArray(data.banned_stores)) {
        try { localStorage.setItem('catavor_banned_stores', JSON.stringify(data.banned_stores)); } catch {}
        setBannedStores?.(data.banned_stores);
      }
      if (typeof data.can_create_store === 'boolean') {
        try { localStorage.setItem('catavor_can_create_store', data.can_create_store ? 'true' : 'false'); } catch {}
        setCanCreateStore?.(data.can_create_store);
      }
      const isPassChanged = Boolean(
        data.user?.email === 'admin@catavor.local' && (data.is_password_changed === false || data.user?.is_password_changed === false)
          ? false
          : true
      );
      localStorage.setItem('catavor_password_changed', isPassChanged ? 'true' : 'false');
      const loginTheme = data.active_store?.store_theme || data.user?.store_theme || 'navy';
      applyPublicStoreTheme(loginTheme);
      setSettingsForm((prev: any) => ({ ...prev, store_theme: loginTheme }));

      setToken(COOKIE_SESSION_MARKER)
      setAdminUser(data.user)
      setIsPasswordChanged(isPassChanged)
      setLoginForm({ email: '', password: '' })

      if (isPlatformAdmin(data.user)) {
        setStoreSlug(null);
        setPortalTab('home');
        setView('admin');
        window.history.pushState({}, '', '/admin');
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
        showToast('Selamat datang di Platform Console!', 'success');
        return;
      }

      // Case 1: Specific store login (e.g. /adidas/login or /adidas/admin)
      if (currentRequestedSlug) {
        sessionStorage.removeItem('catavor_auth_redirect');
        const targetSlug = currentRequestedSlug;
        saveUserActiveSlug(data.user.id, targetSlug);
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
        setStoreSlug(targetSlug);
        setIsFirstTimeLogin(false);
        setShowStoreSwitcherModal(false);
        setPortalTab('home');
        setView('admin');
        setAdminTab('items');
        window.history.pushState({}, '', `/${targetSlug}/admin/items`);
        loadData(targetSlug);
        showToast(`Selamat datang di ${data.active_store?.store_title || targetSlug}!`, 'success');
        return;
      }

      // Case 2: General login from root /login
      const availableStores = (data.stores && Array.isArray(data.stores)) ? data.stores : [];
      if (availableStores.length === 1 && availableStores[0]?.slug && loginBannedStores.length === 0) {
        const singleSlug = availableStores[0].slug;
        saveUserActiveSlug(data.user.id, singleSlug);
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
        setStoreSlug(singleSlug);
        setIsFirstTimeLogin(false);
        setShowStoreSwitcherModal(false);
        setPortalTab('home');
        setView('admin');
        setAdminTab('items');
        window.history.pushState({}, '', `/${singleSlug}/admin/items`);
        loadData(singleSlug);
        showToast(`Selamat datang di ${availableStores[0].store_title || singleSlug}!`, 'success');
        return;
      }

      // Case 3: Merchant with >= 2 stores - Check if user has a remembered active store
      const rememberedSlug = getSavedUserSlug(data.user.id);
      if (rememberedSlug && availableStores.some((s: any) => s.slug === rememberedSlug)) {
        saveUserActiveSlug(data.user.id, rememberedSlug);
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
        setStoreSlug(rememberedSlug);
        setIsFirstTimeLogin(false);
        setShowStoreSwitcherModal(false);
        setPortalTab('home');
        setView('admin');
        setAdminTab('items');
        window.history.pushState({}, '', `/${rememberedSlug}/admin/items`);
        loadData(rememberedSlug);
        const matchedStore = availableStores.find((s: any) => s.slug === rememberedSlug);
        showToast(`Selamat datang kembali di ${matchedStore?.store_title || rememberedSlug}!`, 'success');
        return;
      }

      let redirectRestored = false;
      try {
        const urlNext = typeof window !== 'undefined' ? sanitizeInternalNextPath(new URLSearchParams(window.location.search).get('next')) : null;
        const savedRedirect = sessionStorage.getItem('catavor_auth_redirect');
        const parsed = savedRedirect ? JSON.parse(savedRedirect) : null;
        if (savedRedirect) sessionStorage.removeItem('catavor_auth_redirect');
        const candidatePath = sanitizeInternalNextPath(urlNext || parsed?.path || '');
        const isAllowedTarget = Boolean(candidatePath && (candidatePath.includes('/admin') || isPreviewPathname(candidatePath)));
        if (candidatePath && isAllowedTarget) {
          const pathSlug = candidatePath.split('/').filter(Boolean)[0];
          const allowedStores: any[] = Array.isArray(data.stores) ? data.stores : (data.user?.stores || []);
          const ownsTargetSlug = !pathSlug || isReservedStoreSlug(pathSlug) ||
            allowedStores.some((s: any) => s?.slug?.toLowerCase() === pathSlug.toLowerCase()) ||
            data.user?.store_slug?.toLowerCase() === pathSlug.toLowerCase();
          if (ownsTargetSlug) {
            window.history.pushState({}, '', candidatePath);
            setView(isPreviewPathname(candidatePath) ? 'catalog' : 'admin');
            if (parsed?.tab && !isPreviewPathname(candidatePath)) setAdminTab(parsed.tab);
            if (parsed?.settingsSubTab && !isPreviewPathname(candidatePath)) setSettingsSubTab(parsed.settingsSubTab);
            redirectRestored = true;
            if (pathSlug && !isReservedStoreSlug(pathSlug)) {
              saveUserActiveSlug(data.user.id, pathSlug);
              broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
              setStoreSlug(pathSlug);
              loadData(pathSlug);
            }
          }
        }
      } catch {}

      if (!redirectRestored) {
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
        try {
          sessionStorage.removeItem('catavor_active_slug_selected');
        } catch {}
        setStoreSlug(null);
        setIsFirstTimeLogin(true);
        setShowStoreSwitcherModal(true);
        setStoreChooserComplianceAlert(null);
        setPortalTab('home');
        applyPublicStoreTheme('navy', { forcePublic: true });
        window.history.pushState({}, '', '/catalogs');
        fetchMyStores();
        showToast('Silakan pilih profil katalog yang ingin Anda kelola.', 'info');
      }
  
}

export async function runHandleRegisterSubmit(e: React.FormEvent | undefined, vToken: string | undefined, ctx: any) {
  const { agreeTerms, fetchMyQuota, fetchNotificationsFromBackend, loadData, registerForm, registerPlan, setAdminTab, setAdminUser, setAgreeTermsError, setIsPasswordChanged, setPortalTab, setRegOTPCooldown, setRegOtpNextAction, setRegOtpNotice, setRegisterError, setRegisterForm, setRegisterLoading, setSettingsForm, setShowRegOTPModal, setStoreSlug, setToken, setUserStores, setVerificationToken, setView, showToast, verificationToken } = ctx;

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

    const finalizeRegistration = async (resolvedToken?: string) => {
      setRegisterLoading(true);
      setRegisterError(null);

      try {
        const effectiveGoogleId = resolveMatchingLocalGoogleId(registerForm);

        const candidateToken = !effectiveGoogleId
          ? (resolvedToken || getStoredRegistrationToken(registerForm.email) || (verificationToken && !getStoredRegistrationToken(registerForm.email) ? '' : verificationToken))
          : '';
        if (!effectiveGoogleId && !candidateToken) {
          const otpRes = await sendRegistrationOtpApi(API_BASE, registerForm.email, registerForm.name);
          if (!otpRes.ok && otpRes.status !== 429) {
            setRegisterError(otpRes.message);
            return;
          }
          setRegOtpNotice(otpRes.status === 429 ? otpRes.message : null);
          setRegOTPCooldown(otpRes.ok ? 60 : 30);
          setRegOtpNextAction('free_submit');
          setShowRegOTPModal(true);
          return;
        }

        const normalizedWA = normalizeQuickWANumber(registerForm.whatsapp_number || '');
        const res = await fetch(`${API_BASE}/register`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            ...registerForm,
            whatsapp_number: normalizedWA,
            google_id: effectiveGoogleId || undefined,
            plan: 'free',
            payment_status: 'none',
            verification_token: !effectiveGoogleId ? candidateToken : undefined,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'
          })
        });

        const data = await res.json();
        if (res.ok && data.success) {
          setVerificationToken('');
          clearRegistrationDrafts();
          markClientSessionActive();
          localStorage.setItem('catavor_user', JSON.stringify(data.user));
          if (data.stores) {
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
          setView('admin');
          setAdminTab('items');
          window.history.pushState({}, '', appendViewParam(`/${data.user.store_slug}/admin/items`));
          broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user?.id || '0', token: COOKIE_SESSION_MARKER });
          loadData(data.user.store_slug);
          fetchMyQuota();
          fetchNotificationsFromBackend(1, false);
          showToast('Selamat Datang! Akun dan katalog usaha Anda berhasil dibuat.');
        } else {
          if (!effectiveGoogleId && isVerificationTokenErrorResponse(res.status, data?.message)) {
            clearStoredRegistrationToken();
            setVerificationToken('');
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
    };

    await finalizeRegistration(vToken);
  
}

export async function runProcessCheckoutSubmission(isFreeCoupon: boolean, ctx: any) {
  const { appliedCoupon, fetchMyQuota, fetchNotificationsFromBackend, loadData, paymentMethod, paymentProofPreview, registerBillingCycle, registerForm, registerPlan, setAdminTab, setAdminUser, setIsPasswordChanged, setPortalTab, setRegisterError, setRegisterLoading, setSettingsForm, setShowPaymentSuccessModal, setStoreSlug, setToken, setView, showToast, verificationToken } = ctx;

    setRegisterLoading(true);
    setRegisterError(null);
    try {
      const effectiveGoogleId = resolveMatchingLocalGoogleId(registerForm);

      const normalizedWA = normalizeQuickWANumber(registerForm.whatsapp_number || '');
      const payload = {
        ...registerForm,
        whatsapp_number: normalizedWA,
        google_id: effectiveGoogleId || undefined,
        plan: registerPlan,
        billing_cycle: registerBillingCycle,
        coupon_code: appliedCoupon?.code || '',
        payment_method: paymentMethod,
        payment_status: isFreeCoupon ? 'approved' : 'pending_approval',
        payment_proof_url: isFreeCoupon ? null : paymentProofPreview,
        verification_token: verificationToken || undefined,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'
      };

      const res = await fetch(`${API_BASE}/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.ok && data.success) {
        markClientSessionActive();
        localStorage.setItem('catavor_user', JSON.stringify(data.user));
        if (data.stores && Array.isArray(data.stores)) {
          localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
        }
        if (data.user?.store_slug) {
          localStorage.setItem('catavor_active_slug', data.user.store_slug);
        }
        localStorage.setItem('catavor_password_changed', 'true');

        const initialTheme = data.user?.store_theme || 'navy';
        const initialWA = data.user?.whatsapp_number || normalizedWA;
        applyMerchantAdminTheme();
        setSettingsForm((prev: any) => ({ ...prev, store_theme: initialTheme, whatsapp_number: initialWA }));

        setToken(COOKIE_SESSION_MARKER);
        setAdminUser(data.user);
        setIsPasswordChanged(true);
        if (data.user?.store_slug) {
          setStoreSlug(data.user.store_slug);
          window.history.pushState({}, '', `/${data.user.store_slug}/admin/items`);
          loadData(data.user.store_slug);
        }

        if (data.payment_url) {
          window.location.href = data.payment_url;
          return;
        }
        if (data.requires_payment_action) {
          showToast('Tautan bayar belum siap. Cek menu Langganan', 'error');
          return;
        }

        setPortalTab('home');
        setView('admin');
        setAdminTab('items');
        setShowPaymentSuccessModal(true);
        fetchMyQuota();
        fetchNotificationsFromBackend(1, false);
      } else {
        if (data.errors) {
          const firstErr = Object.values(data.errors)[0] as string[];
          showToast(firstErr[0] || 'Gagal memproses pendaftaran.', 'error');
        } else {
          showToast(data.message || 'Pendaftaran gagal.', 'error');
        }
      }
    } catch (err) {
      console.error(err);
      showToast('Koneksi terputus. Pastikan server backend Catavor aktif.', 'error');
    } finally {
      setRegisterLoading(false);
    }
  
}

export async function runHandleProfileUpdate(e: React.FormEvent, ctx: any) {
  const { adminUser, getAuthHeaders, handleUnauthorized, profileForm, setAdminUser, setIsPasswordChanged, setMfaStepUpAction, setProfileError, setProfileFieldErrors, setProfileForm, setProfileLoading, setProfileSuccess, setToken, showToast } = ctx;

    e.preventDefault()
    setProfileSuccess(null)
    setProfileError(null)
    const { validateProfileNameField, focusFieldByKey } = await import('../../../shared/validation/commonFormValidation')
    const validation = validateProfileNameField(profileForm.name)
    if (!validation.valid) {
      setProfileFieldErrors(validation.errors)
      setProfileError(validation.errors.name || null)
      focusFieldByKey('profile_name', document)
      return
    }
    setProfileFieldErrors({})
    setProfileLoading(true)

    const applyProfileSuccess = (resData: any) => {
      if (resData.token) {
        markClientSessionActive()
        setToken(COOKIE_SESSION_MARKER)
      }
      if (resData.user) {
        const mergedUser = { ...(adminUser || {}), ...resData.user };
        localStorage.setItem('catavor_user', JSON.stringify(mergedUser))
        localStorage.setItem('catavor_password_changed', 'true')
        setAdminUser(mergedUser)
      }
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
        applyProfileSuccess(data)
      } else if (res.status === 428 && data.code === 'MFA_STEP_UP_REQUIRED') {
        setMfaStepUpAction({
          email: (adminUser as any)?.email || profileForm.email || 'akun Anda',
          execute: async (mfaCode: string, factorType: string) => {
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
            applyProfileSuccess(stepData)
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
      setProfileError('Hubungan ke server terputus.')
      showToast('Koneksi internet terputus. Gagal memperbarui profil.', 'error')
    } finally {
      setProfileLoading(false)
    }
  
}

export async function runHandleFirstPasswordSubmit(e: React.FormEvent, ctx: any) {
  const { adminUser, firstPasswordForm, setAdminUser, setFirstPasswordError, setFirstPasswordFieldErrors, setFirstPasswordLoading, setIsPasswordChanged, setMfaStepUpAction, setToken } = ctx;

    e.preventDefault()
    setFirstPasswordError(null)

    const { validateFirstPasswordFields, focusFieldByKey } = await import('../../../shared/validation/commonFormValidation')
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

    const applyFirstPwdSuccess = (resData: any) => {
      if (resData.token) {
        markClientSessionActive()
        setToken(COOKIE_SESSION_MARKER)
      }
      if (resData.user) {
        const mergedUser = { ...(adminUser || {}), ...resData.user };
        localStorage.setItem('catavor_user', JSON.stringify(mergedUser))
        localStorage.setItem('catavor_password_changed', 'true')
        setAdminUser(mergedUser)
      }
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
        applyFirstPwdSuccess(data)
      } else if (res.status === 428 && data.code === 'MFA_STEP_UP_REQUIRED') {
        setMfaStepUpAction({
          email: firstPasswordForm.email || (adminUser as any)?.email || 'akun Anda',
          execute: async (mfaCode: string, factorType: string) => {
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
            applyFirstPwdSuccess(stepData)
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

export async function runHandleLoginSubmit(e: React.FormEvent, ctx: any) {
  const { finalizeLogin, getStoreSlug, loginForm, setLoginError, setLoginFieldErrors, setLoginLoading, setMfaChallenge, setMfaSetupPending } = ctx;

    e.preventDefault()
    setLoginError(null)
    const { validateLoginFields, focusFieldByKey } = await import('../../../shared/validation/commonFormValidation')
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
    const isPlatformAdminPortal = !isCatalogChooserRoute(curPath) && (curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath.startsWith('/platform/') || curPath === '/ops' || curPath.startsWith('/ops/'));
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
        await finalizeLogin(data, currentRequestedSlug)
      } else {
        setLoginError(data.message || 'Email atau password salah.')
      }
    } catch (err) {
      console.error(err)
      setLoginError('Koneksi terputus ke server.')
    } finally {
      setLoginLoading(false)
    }
  
}

export async function runHandleSwitchStore(targetSlug: string, ctx: any) {
  const {
    adminUser,
    desktopFetchMyQuotaRef,
    desktopLastLoadedSlugRef,
    handleUnauthorized,
    isFirstTimeLogin,
    loadData,
    setAdminTab,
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
    setShowStoreDropdown,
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
    let activeAuthToken = (() => {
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
    if (storeSlug && targetSlug.toLowerCase() === storeSlug.toLowerCase() && !isFirstTimeLogin) {
      setShowStoreDropdown(false);
      setShowStoreSwitcherModal(false);
      setView('admin');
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
      const performSwitch = () => fetch(`${API_BASE}/user/stores/switch`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ slug: targetSlug })
      });

      let res = await performSwitch();
      if (res.status === 401) {
        const latestStored = (() => {
          try { return getClientSessionMarker(); } catch { return null; }
        })();
        if (latestStored && latestStored !== activeAuthToken && !isTokenExpired(latestStored)) {
          activeAuthToken = latestStored;
          setToken(latestStored);
          res = await performSwitch();
        } else {
          const refreshed = await trySilentCookieRefresh();
          if (refreshed) {
            activeAuthToken = refreshed;
            setToken(COOKIE_SESSION_MARKER);
            res = await performSwitch();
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

        const newTheme = data.active_store?.store_theme || data.user?.store_theme || 'navy';
        applyMerchantAdminTheme();
        const switchedSeed = buildFreshStoreSettingsSeed(data.active_store, targetSlug, newTheme);
        setSettings?.(switchedSeed);
        setSettingsForm(switchedSeed);
        try {
          localStorage.setItem(`catavor_store_${targetSlug.toLowerCase()}`, JSON.stringify(switchedSeed));
          localStorage.setItem('catavor_settings', JSON.stringify(switchedSeed));
          sessionStorage.removeItem('catavor_merchant_active_ticket');
          sessionStorage.removeItem('catavor_merchant_active_ticket_id');
          sessionStorage.removeItem('catavor_merchant_active_ticket_data');
          sessionStorage.removeItem('catavor_active_desktop_notification_id');
          sessionStorage.removeItem('catavor_active_desktop_notification_data');
        } catch {}
        ctx.setPendingStoreLogo?.(null);
        ctx.setPendingStoreCover?.(null);
        ctx.setSettingsFieldErrors?.({});
        ctx.setSettingsSuccess?.(null);
        ctx.setShowSlugConfirmModal?.(false);
        ctx.setStoreQuota?.(null);
        ctx.setAnalyticsData?.(null);
        ctx.setCatalogMetrics?.(null);
        ctx.setSelectedTicket?.(null);
        ctx.setSelectedNotificationDetail?.(null);
        ctx.setShowCrudModal?.(false);
        ctx.setEditId?.(null);
        setFaunas?.([]);
        setServerAdminItems?.([]);
        setServerCatalogItems?.([]);
        setSelectedFauna?.(null);
        setIsDetailActive?.(false);
        setError?.(null);
        if (desktopLastLoadedSlugRef) {
          desktopLastLoadedSlugRef.current = '';
        }

        const currentUserId = data.user?.id || adminUser?.id;
        if (currentUserId) {
          saveUserActiveSlug(currentUserId, targetSlug);
          broadcastAuthEvent({ type: 'STORE_CHANGED', userId: currentUserId, slug: targetSlug, token: nextToken });
        } else {
          try {
            localStorage.setItem('catavor_active_slug', targetSlug);
            sessionStorage.setItem('catavor_active_slug_selected', targetSlug);
          } catch {}
        }
        setStoreSlug(targetSlug);
        setShowStoreDropdown(false);
        setShowStoreSwitcherModal(false);
        setStoreChooserComplianceAlert(null);
        setView('admin');
        setAdminTab('items');
        setPortalTab('home');
        window.history.pushState({}, '', appendViewParam(`/${targetSlug}/admin/items`));
        await loadData(targetSlug);
        desktopFetchMyQuotaRef?.current?.(true);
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

export async function runFetchAnalytics(period: '7d' | '30d' | '90d' | undefined, forceRefresh: boolean | undefined, ctx: any) {
  const { adminUser, analyticsCacheRef, analyticsPeriod, getStoreSlug, isSuspendedAccount, setAnalyticsData, setAnalyticsLoading, settings, storeSlug, token } = ctx;
  if (period === undefined) period = analyticsPeriod;
  if (forceRefresh === undefined) forceRefresh = false;

    if (isSuspendedAccount || settings.dormancy_status === 'suspended' || settings.is_suspended) {
      setAnalyticsLoading(false);
      return;
    }
    const currentToken = token || getClientSessionMarker();
    const currentSlug = storeSlug || getStoreSlug() || (adminUser as any)?.store_slug;
    if (!currentToken || !currentSlug) return;

    const cacheKey = `${currentSlug}:${period}`;
    const cached = analyticsCacheRef.current.get(cacheKey);
    const now = Date.now();

    // SWR Pattern: Serve valid cache immediately (< 60 seconds) without network spinner
    if (!forceRefresh && cached && (now - cached.timestamp < 60_000)) {
      setAnalyticsData(cached.data);
      return;
    }

    setAnalyticsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/admin/analytics?period=${period}`, {
        headers: {
          'X-Store-Slug': currentSlug,
          'Accept': 'application/json'
        }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.data) {
          analyticsCacheRef.current.set(cacheKey, { data: data.data, timestamp: Date.now() });
          setAnalyticsData(data.data);
        }
      }
    } catch (err) {
      console.error('Failed to fetch analytics:', err);
    } finally {
      setAnalyticsLoading(false);
    }
  
}

export async function runFetchTicketDetails(ticketId: number | string, ctx: any) {
  const { adminUser, desktopFetchTicketsPingRef, desktopIsFetchingTicketDetailsRef, getAuthHeaders, markTicketIdRead, readTicketIdsRef, setSelectedTicket, setSupportUnreadCount, setTickets, token } = ctx;

    if (!token) return;
    // Guard: hindari request paralel yang sama untuk ticketId yang sedang dimuat
    if (desktopIsFetchingTicketDetailsRef.current === ticketId || String(desktopIsFetchingTicketDetailsRef.current) === String(ticketId)) {
      return;
    }
    desktopIsFetchingTicketDetailsRef.current = ticketId;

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
          store_slug: t.store_slug || t.store?.slug,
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

        sessionStorage.setItem('catavor_merchant_active_ticket_id', String(mapped.id));
        try {
          sessionStorage.setItem('catavor_merchant_active_ticket_data', JSON.stringify(mapped));
        } catch {}

        // Tandai tiket sebagai dibaca di referensi lokal & panggil API mark-read di backend
        if (typeof markTicketIdRead === 'function') {
          markTicketIdRead(t.id);
          markTicketIdRead(ticketId);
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
          if (desktopFetchTicketsPingRef.current) {
            desktopFetchTicketsPingRef.current();
          }
        }).catch(() => {});

        // Hapus efek belum dibaca di UI tiket lokal
        setTickets((prev: any) => prev.map((item: any) => (item.id === t.id || String(item.id) === String(t.id) || item.id === ticketId || String(item.id) === String(ticketId)) ? { ...item, unread_count: 0, has_unread: false, status: item.status === 'waiting_user' ? 'in_progress' : item.status } : item));
      }
    } catch (e) {
      console.error("Gagal memuat detail tiket:", e);
    } finally {
      desktopIsFetchingTicketDetailsRef.current = null;
    }
  
}

export async function runHandleOpenAppealTicket(notif: any, ctx: any) {
  const { fetchTicketDetails, getStoreSlug, handleClearSelectedNotification, handleStartOrOpenAppeal, isSuspendedAccount, setAdminTab, setNewTicketForm, setSelectedTicket, setShowCreateTicketModal, showToast, tickets } = ctx;

    const modCase = parseModerationCase(notif);
    if (!modCase.isAppealEligible) {
      showToast('Sanksi pemblokiran/penghapusan permanen bersifat final dan tidak menerima pengajuan banding.', 'error');
      return;
    }

    if (isSuspendedAccount) {
      handleClearSelectedNotification(false);
      handleStartOrOpenAppeal();
      return;
    }

    const slug = getStoreSlug();

    // SaaS Best Practice: Jika permohonan banding sudah diajukan dan sedang aktif, langsung arahkan ke ruang obrolan tiket tersebut
    const existingAppeal = tickets.find((t: any) => 
      (t.category === 'catalog_help' || (t.subject || '').toLowerCase().includes('banding') || (t.subject || '').toLowerCase().includes('pembekuan') || (t.subject || '').toLowerCase().includes('suspend') || (t.category || '').toLowerCase() === 'compliance') &&
      t.status !== 'closed' && t.status !== 'resolved'
    );

    if (existingAppeal) {
      setSelectedTicket(existingAppeal);
      fetchTicketDetails(existingAppeal.id);
      handleClearSelectedNotification(false);
      setAdminTab('help');
      setShowCreateTicketModal(false);
      showToast(`Permohonan banding Anda sedang aktif diproses (Tiket #${existingAppeal.id}).`, 'info');
      if (slug) {
        window.history.pushState({}, '', `/${slug}/admin/help?ticket=${existingAppeal.id}`);
      }
      return;
    }

    handleClearSelectedNotification(false);
    setAdminTab('help');
    setShowCreateTicketModal(true);

    const subject = `Banding Kepatuhan Moderasi - #${modCase.reportNumber || 'RPT-MODERASI'}`;
    const targetLabel = modCase.targetType === 'store' ? 'Profil Toko' : 'Item Katalog';
    const draftMessage = `Yth. Tim Kepatuhan & Trust & Safety Catavor,

Saya bermaksud mengajukan permohonan banding resmi dan klarifikasi atas tindakan moderasi yang diberlakukan terhadap:

• Nomor Laporan/Kasus: #${modCase.reportNumber || 'RPT-MODERASI'}
• Entitas Terdampak: ${modCase.targetName || 'Item Terkait'} (${targetLabel})
• Dugaan Pelanggaran: ${modCase.reason}
• Tindakan Moderasi: ${modCase.statusBadge}
• Catatan Peninjau: "${modCase.notes || 'Penonaktifan sementara atas dasar kepatuhan kebijakan'}"

--- ALASAN & FAKTA KLARIFIKASI BANDING ---
[Jelaskan mengapa produk/toko Anda telah sesuai dengan pedoman atau lampirkan perbaikan data yang telah Anda lakukan]

1. Penjelasan legalitas / keaslian / izin edar:
2. Perbaikan deskripsi / foto yang telah dilakukan:
3. Dokumen pendukung terlampir:

Mohon kiranya tim Trust & Safety dapat meninjau kembali kasus ini dan memulihkan visibilitas etalase kami.

Terima kasih atas perhatian dan kerja samanya.`;

    setNewTicketForm({
      subject,
      category: 'compliance',
      priority: 'high',
      message: draftMessage
    });

    if (slug) {
      window.history.pushState({}, '', `/${slug}/admin/help`);
    }
  
}

export async function runHandleUploadSupportAttachment(files: FileList | null, isReply: boolean | undefined, ctx: any) {
  const { getStoreSlug, setIsUploadingAttachment, setTicketNewAttachments, setTicketReplyAttachments, showToast, storeSlug, ticketNewAttachments, ticketReplyAttachments } = ctx;
  if (isReply === undefined) isReply = false;

    if (!files || files.length === 0) return;
    const currentAttachments = isReply ? ticketReplyAttachments : ticketNewAttachments;
    if (currentAttachments.length + files.length > 5) {
      showToast('Maksimum 5 file lampiran per pengiriman.', 'error');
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
        showToast(`${uploaded.length} file berhasil dilampirkan!`);
      }
    } catch (err) {
      console.error("Error uploading attachment:", err);
      showToast('Terjadi kesalahan saat mengunggah berkas lampiran.', 'error');
    } finally {
      setIsUploadingAttachment(false);
    }
  
}

export async function runHandleOpenFixItem(notif: any, ctx: any) {
  const { faunas, getStoreSlug, handleClearSelectedNotification, openEditModal, setActiveImageIndex, setAdminTab, setIsDetailActive, setSelectedFauna, setView, showToast, storeSlug } = ctx;

    let targetItemId: number | null = null;
    const actionUrl = notif?.action_url || notif?.actionUrl || '';
    if (actionUrl) {
      try {
        const dummyBase = 'http://localhost';
        const parsed = new URL(actionUrl.startsWith('http') ? actionUrl : `${dummyBase}/${actionUrl.replace(/^\//, '')}`);
        const editVal = parsed.searchParams.get('item') || parsed.searchParams.get('item_id') || parsed.searchParams.get('edit');
        if (editVal) targetItemId = parseInt(editVal, 10);
      } catch {}
    }
    if (!targetItemId && (notif?.item_id || notif?.itemId || notif?.fauna_id || notif?.faunaId)) {
      targetItemId = Number(notif.item_id || notif.itemId || notif.fauna_id || notif.faunaId);
    }
    if (!targetItemId) {
      const modCase = parseModerationCase(notif);
      if (modCase.targetName) {
        const matched = faunas.find((f: any) => (f.name || '').toLowerCase() === modCase.targetName.toLowerCase());
        if (matched) targetItemId = matched.id;
      }
    }

    handleClearSelectedNotification(false);

    setView('admin');
    setAdminTab('items');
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
          console.error('Failed to fetch item for fix view', err);
        }
      }

      if (resolvedItem) {
        setSelectedFauna(resolvedItem);
        setActiveImageIndex(0);
        if ((resolvedItem as any).moderation_status === 'needs_fix') {
          openEditModal(resolvedItem);
          showToast('Membuka formulir perbaikan item untuk diajukan tinjauan ulang.', 'info');
          return;
        }
        setIsDetailActive(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (slug) window.history.pushState({}, '', `/${slug}/admin/items?item=${targetItemId}`);
        return;
      }

      if (slug) window.history.pushState({}, '', `/${slug}/admin/items?item=${targetItemId}`);
      showToast('Item tidak ditemukan pada inventaris aktif. Silakan periksa daftar inventaris.', 'info');
    } else {
      if (slug) window.history.pushState({}, '', `/${slug}/admin/items`);
      showToast('Membuka inventaris. Silakan pilih item yang perlu diperbaiki.', 'info');
    }
  
}

export async function runHandleDownloadDocument(att: any, e: React.MouseEvent | undefined, _ctx?: any) {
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

export async function runHandleSubmitCSAT(ticketId: string | number, ctx: any) {
  const { csatComment, csatRating, getAuthHeaders, setIsSubmittingCSAT, setSelectedTicket, setTickets, showToast, token } = ctx;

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

export async function runHandleCustomDomainSave(e: React.FormEvent, ctx: any) {
  const { authFetch, customDomainInput, fetchMyQuota, setCustomDomainLoading, showToast } = ctx;

      e.preventDefault();
      setCustomDomainLoading(true);
      try {
        const res = await authFetch(`${API_BASE}/subscription/custom-domain`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ custom_domain: customDomainInput })
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.message || 'Gagal menyimpan custom domain');
        }
        showToast(data.message || 'Pengaturan custom domain berhasil disimpan!', 'success');
        fetchMyQuota();
      } catch (err: any) {
        showToast(err.message || 'Gagal menyimpan custom domain', 'error');
      } finally {
        setCustomDomainLoading(false);
      }
    
}

export async function runHandleThemeSelect(themeId: string, themeName: string, ctx: any, themeConfig?: any) {
  const { getAuthHeaders, getStoreSlug, handleUnauthorized, setSettings, setSettingsForm, settings, showToast, token } = ctx;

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
    } catch {}

    showToast(`Gaya etalase publik "${themeName}" berhasil disimpan!`, 'success');
  } catch {
    showToast('Gagal terhubung ke server. Perubahan tampilan belum tersimpan.', 'error');
  }
}

export async function runHandleToggleActiveStatus(item: Fauna, newActive: boolean, ctx: any) {
  const { faunas, getAuthHeaders, getStoreSlug, loadData, setSelectedFauna, settings, showToast, storeQuota, storeSlug } = ctx;

      if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
        showToast('Operasional toko sedang dibekukan sementara.', 'error');
        return;
      }
      if (newActive) {
        const maxActive = storeQuota?.max_items ?? (settings.plan === 'free' ? 15 : -1);
        const currentActive = storeQuota?.active_items_count ?? faunas.filter((f: any) => (f as any).is_active !== false).length;
        if (maxActive !== -1 && currentActive >= maxActive) {
          showToast(`Kuota penuh (${maxActive} item). Upgrade paket`, 'error');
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
            is_active: newActive
          })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          apiClient.invalidate();
          showToast(newActive ? 'Produk berhasil diaktifkan kembali!' : 'Produk berhasil diarsipkan.');
          setSelectedFauna((prev: any) => prev ? { ...prev, is_active: newActive } : null);
          const activeSlug = storeSlug || getStoreSlug() || '';
          loadData(activeSlug);
        } else {
          showToast(data.message || 'Gagal memperbarui status produk.', 'error');
        }
      } catch (err) {
        console.error(err);
        showToast('Koneksi terputus. Gagal memperbarui status produk.', 'error');
      }
    
}

export async function runHandleExportCatalog(format: 'csv' | 'json' | undefined, ctx: any) {
  const { getStoreSlug, showToast, storeSlug, token } = ctx;
  if (format === undefined) format = 'csv';

      const slug = storeSlug || getStoreSlug() || '';
      if (!token) {
        showToast('Sesi autentikasi tidak ditemukan', 'error');
        return;
      }
      showToast(`Menyiapkan berkas ekspor data item ${format.toUpperCase()}...`);
      try {
        const queryParams = new URLSearchParams({ format });
        if (slug) queryParams.set('slug', slug);
        const res = await fetch(`${API_BASE}/products/export?${queryParams.toString()}`, {
          headers: {
            ...(slug ? { 'X-Store-Slug': slug } : {})
          }
        });
        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          showToast(errJson.message || 'Gagal mengekspor data item katalog', 'error');
          return;
        }
        const blob = await res.blob();
        const contentDisposition = res.headers.get('Content-Disposition');
        let filename = `katalog-items-${slug}-${format === 'csv' ? 'data.csv' : 'items.json'}`;
        if (contentDisposition) {
          const match = contentDisposition.match(/filename="?([^";]+)"?/);
          if (match && match[1]) filename = match[1];
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast(`Data item katalog (${format.toUpperCase()}) berhasil diunduh!`);
      } catch {
        showToast(`Gagal mengunduh berkas ekspor ${format.toUpperCase()}`, 'error');
      }
    
}

export async function runHandleDeleteMasterOption(field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage', value: string, ctx: any) {
  const { getUniqueClasses, getUniqueConservationStatuses, getUniqueHabitats, getUniqueShippingCoverages, masterCategoryContextTab, setDeleteMasterModalData, showToast } = ctx;

      if (field === 'class' && (DEFAULT_MASTER_CATEGORIES[masterCategoryContextTab as ItemCategoryType] || []).includes(value)) {
        showToast(`Kategori "${value}" adalah standar bawaan sistem dan tidak dapat dihapus.`, 'error')
        return
      }
  
      // Determine the list of available options for replacement
      let options: string[] = []
      if (field === 'class') options = getUniqueClasses()
      else if (field === 'habitat') options = getUniqueHabitats()
      else if (field === 'conservation_status') options = getUniqueConservationStatuses()
      else if (field === 'shipping_coverage') options = getUniqueShippingCoverages()
  
      // Filter out the value to delete and any "+ Tambah Baru..." or "__NEW__" items
      const replacementOptions = options.filter(opt => opt !== value && opt !== '+ Tambah Baru...' && opt !== '__NEW__')
  
      if (replacementOptions.length === 0) {
        showToast('Tidak ada opsi pengganti lain yang tersedia untuk menghapus opsi ini.', 'error')
        return
      }
  
      setDeleteMasterModalData({
        field,
        value,
        replacementOptions,
        selectedReplacement: replacementOptions[0]
      })
    
}

export async function runHandleAddMasterOption(field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage', value: string, resetInput: (val: string) => void, productTypeOverride: ItemCategoryType | undefined, ctx: any) {
  const { checkAuthResponse, getAuthHeaders, loadData, masterCategoryContextTab, setCrudLoading, showToast, syncMasterOptionsFromStore } = ctx;

      const trimmed = value.trim()
      if (!trimmed) {
        showToast('Nilai opsi tidak boleh kosong.', 'error')
        return
      }
  
      const effectiveType = productTypeOverride || masterCategoryContextTab
      if (field === 'class') {
        const isAlreadyDefault = (DEFAULT_MASTER_CATEGORIES[effectiveType as ItemCategoryType] || []).some(
          (c: any) => c.toLowerCase() === trimmed.toLowerCase()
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
          body: JSON.stringify({ 
            field, 
            value: trimmed, 
            product_type: field === 'class' ? effectiveType : undefined 
          })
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

export async function runHandleRenameMasterOption(field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage', oldValue: string, newValue: string, ctx: any) {
  const { checkAuthResponse, getAuthHeaders, loadData, masterCategoryContextTab, setCrudLoading, setRenameMasterModalData, showToast, syncMasterOptionsFromStore } = ctx;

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
          (c: any) => c.toLowerCase() === trimmed.toLowerCase()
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

export async function runHandleExecuteProductDelete(ctx: any) {
  const { adminTab, desktopCatalogMetricsLastFetchRef, fetchMyQuota, getAuthHeaders, handleCloseDetail, handleUnauthorized, itemToDelete, loadData, setAdminItemsRefreshKey, setIsDeletingItem, setItemToDelete, settings, showToast, view } = ctx;

      if (!itemToDelete) return;
      if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
        showToast('Hapus item nonaktif: toko dibekukan', 'error');
        setItemToDelete(null);
        return;
      }
  
      setIsDeletingItem(true);
      try {
        const res = await fetch(`${API_BASE}/products/${itemToDelete.id}`, {
          method: 'DELETE',
          headers: getAuthHeaders()
        });
        const data = await res.json();
        if (res.ok && data.success) {
          apiClient.invalidate();
          desktopCatalogMetricsLastFetchRef.current = null;
          setAdminItemsRefreshKey((prev: any) => prev + 1);
          showToast('Data item berhasil dihapus permanen!');
          setItemToDelete(null);
          handleCloseDetail();
          loadData();
          fetchMyQuota();
          if (view === 'admin') {
            sessionStorage.setItem('catavor_desktop_view', 'admin');
            sessionStorage.setItem('catavor_desktop_admin_tab', adminTab || 'items');
          }
        } else {
          if (res.status === 401) {
            handleUnauthorized();
          } else {
            showToast(data.message || 'Gagal menghapus data item.', 'error');
          }
        }
      } catch (err) {
        console.error(err);
        showToast('Koneksi terputus. Gagal menghapus data item.', 'error');
      } finally {
        setIsDeletingItem(false);
      }
    
}

export async function runFetchDetails(id: number, ctx: any) {
  const { activeDetailItemIdRef, activeDetailRequestIdRef, faunas, getStoreSlug, handleCloseDetail, serverAdminItems, serverCatalogItems, setActiveImageIndex, setDetailRecommendations, setIsDetailActive, setSelectedFauna, showToast, storeSlug } = ctx;

      try {
        const currentSlug = storeSlug || getStoreSlug() || '';
        const detailScope = typeof window !== 'undefined' && isPreviewPathname(window.location.pathname)
          ? 'preview'
          : (typeof window !== 'undefined' && window.location.pathname.toLowerCase().includes('/admin'))
            ? undefined
            : 'public';
        const queryObj: Record<string, string> = {};
        if (currentSlug) queryObj.slug = currentSlug;
        if (detailScope) queryObj.scope = detailScope;
        activeDetailItemIdRef.current = String(id);
        activeDetailRequestIdRef.current = id;
        setDetailRecommendations(null);
        const localItem = serverCatalogItems.find((f: any) => f.id === id) || (serverAdminItems || []).find((f: any) => f.id === id) || faunas.find((f: any) => f.id === id);
        if (localItem) {
          setSelectedFauna(localItem);
          setActiveImageIndex(0);
          setIsDetailActive(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
  
        const [res, recRes] = await Promise.all([
          apiClient.get<any>(`/products/${id}`, queryObj),
          apiClient.get<any>(`/products/${id}/recommendations`, queryObj).catch(() => null),
        ]);
        if (activeDetailRequestIdRef.current !== id) return;
        if (recRes && recRes.success && Array.isArray(recRes.data)) {
          setDetailRecommendations(recRes.data);
        }
        if (res && res.success && res.data) {
          if (!localItem) {
            setActiveImageIndex(0);
            setIsDetailActive(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          setSelectedFauna(res.data);
          activeDetailItemIdRef.current = String(res.data.id);
        } else if (!localItem) {
          showToast?.(res?.message || 'Item tidak ditemukan atau sedang dinonaktifkan.', 'error');
          handleCloseDetail();
        }
      } catch (err: any) {
        if (activeDetailRequestIdRef.current !== id) return;
        console.error(err);
        if (!serverCatalogItems.some((f: any) => f.id === id) && !faunas.some((f: any) => f.id === id)) {
          showToast?.(err?.message || 'Gagal mengambil data detail.', 'error');
          handleCloseDetail();
        }
      }
    
}

export async function runHandleMarkAsRead(notifId: string | number, ctx: any) {
  const { getStoreSlug, notifUnreadCount, notifications, popoverNotifications, setNotifUnreadCount, setNotifications, setPopoverNotifications, showToast, storeSlug } = ctx;

      const targetId = String(notifId);
      const prevNotifications = notifications;
      const prevPopover = popoverNotifications;
      const prevUnread = notifUnreadCount;
      const wasUnread =
        prevNotifications.some((n: any) => String(n.id) === targetId && !n.read) ||
        prevPopover.some((n: any) => String(n.id) === targetId && !n.read);
  
      setNotifications((prev: any) => prev.map((n: any) => String(n.id) === targetId ? { ...n, read: true } : n));
      setPopoverNotifications((prev: any) => prev.map((n: any) => String(n.id) === targetId ? { ...n, read: true } : n));
      if (wasUnread) {
        setNotifUnreadCount((prev: any) => Math.max(0, prev - 1));
      }
      try {
        const token = getClientSessionMarker();
        if (!token && !localStorage.getItem('catavor_user')) return;
        const slug = storeSlug || getStoreSlug() || '';
        const res = await fetch(`/api/notifications/${encodeURIComponent(notifId)}/read`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Accept': 'application/json',
            ...(slug ? { 'X-Store-Slug': slug } : {})
          }
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
      } catch (err) {
        setNotifications(prevNotifications);
        setPopoverNotifications(prevPopover);
        setNotifUnreadCount(prevUnread);
        showToast('Gagal menandai notifikasi terbaca', 'error');
        console.warn('Failed to mark read on server:', err);
      }
    
}

export async function runHandleMarkAllAsRead(ctx: any) {
  const { getStoreSlug, notifUnreadCount, notifications, popoverNotifications, setNotifUnreadCount, setNotifications, setPopoverNotifications, showToast, storeSlug } = ctx;

      const prevNotifications = notifications;
      const prevPopover = popoverNotifications;
      const prevUnread = notifUnreadCount;
      setNotifications((prev: any) => prev.map((n: any) => ({ ...n, read: true })));
      setPopoverNotifications((prev: any) => prev.map((n: any) => ({ ...n, read: true })));
      setNotifUnreadCount(0);
      try {
        const token = getClientSessionMarker();
        if (!token && !localStorage.getItem('catavor_user')) return;
        const slug = storeSlug || getStoreSlug() || '';
        const res = await fetch('/api/notifications/read-all', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Accept': 'application/json',
            ...(slug ? { 'X-Store-Slug': slug } : {})
          }
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        showToast('Semua notifikasi telah ditandai dibaca!');
      } catch (err) {
        setNotifications(prevNotifications);
        setPopoverNotifications(prevPopover);
        setNotifUnreadCount(prevUnread);
        showToast('Gagal menandai semua notifikasi terbaca', 'error');
        console.warn('Failed to mark all read on server:', err);
      }
    
}

export async function runHandleClearReadNotifications(ctx: any) {
  const { fetchNotificationsFromBackend, getStoreSlug, notifTotal, notifications, popoverNotifications, setNotifTotal, setNotifications, setPopoverNotifications, showToast, storeSlug } = ctx;

      const prevNotifications = notifications;
      const prevPopover = popoverNotifications;
      const prevTotal = notifTotal;
      const removedCount = prevNotifications.filter((n: any) => n.read).length;
      setNotifications((prev: any) => prev.filter((n: any) => !n.read));
      setPopoverNotifications((prev: any) => prev.filter((n: any) => !n.read));
      if (removedCount > 0) {
        setNotifTotal((c: any) => Math.max(0, c - removedCount));
      }
      try {
        const token = getClientSessionMarker();
        if (!token && !localStorage.getItem('catavor_user')) return;
        const slug = storeSlug || getStoreSlug() || '';
        const res = await fetch('/api/notifications/clear-read', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Accept': 'application/json',
            ...(slug ? { 'X-Store-Slug': slug } : {})
          }
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        showToast('Riwayat notifikasi terbaca telah dibersihkan!');
        fetchNotificationsFromBackend(1, false);
      } catch (err) {
        setNotifications(prevNotifications);
        setPopoverNotifications(prevPopover);
        setNotifTotal(prevTotal);
        showToast('Gagal membersihkan riwayat notifikasi terbaca', 'error');
        console.warn('Failed to clear read notifications on server:', err);
      }
    
}

export async function runHandleExtendStoreActivity(ctx: any) {
  const { getStoreSlug, setExtendingActivity, setSettings, setUserStores, showToast, storeSlug } = ctx;

      try {
        setExtendingActivity(true);
        const token = getClientSessionMarker();
        if (!token) return;
        const slug = storeSlug || getStoreSlug() || '';
        const res = await fetch('/api/stores/extend-activity', {
          method: 'POST',
          headers: {
            'Accept': 'application/json',
            ...(slug ? { 'X-Store-Slug': slug } : {})
          }
        });
        const data = await res.json();
        if (res.ok) {
          showToast('Masa aktif katalog berhasil diperpanjang 45 hari!');
          const nextAct = data.last_activity_at || new Date().toISOString();
          setSettings((prev: any) => ({
            ...prev,
            dormancy_status: 'active',
            is_suspended: false,
            suspension_reason: 'none',
            dormancy_suspended_at: undefined,
            last_activity_at: nextAct
          }));
          setUserStores((prev: any[]) => {
            const updated = prev.map((s: any) =>
              s.slug?.toLowerCase() === slug.toLowerCase()
                ? { ...s, dormancy_status: 'active', is_suspended: false, suspension_reason: 'none', last_activity_at: nextAct }
                : s
            );
            try { localStorage.setItem('catavor_stores', JSON.stringify(updated)); } catch {}
            return updated;
          });
        } else {
          showToast(data.message || 'Gagal memperpanjang masa aktif', 'error');
        }
      } catch {
        showToast('Gagal menghubungi server', 'error');
      } finally {
        setExtendingActivity(false);
      }
    
}

export async function runHandleDismissNotification(notifId: string | number, ctx: any) {
  const { getStoreSlug, handleClearSelectedNotification, notifTotal, notifUnreadCount, notifications, popoverNotifications, selectedNotificationDetail, setNotifTotal, setNotifUnreadCount, setNotifications, setPopoverNotifications, setSelectedNotificationDetail, showToast, storeSlug } = ctx;

      const targetId = String(notifId);
      const prevNotifications = notifications;
      const prevPopover = popoverNotifications;
      const prevUnread = notifUnreadCount;
      const prevTotal = notifTotal;
      const prevSelectedDetail = selectedNotificationDetail;
      const removed =
        prevNotifications.find((n: any) => String(n.id) === targetId) ||
        prevPopover.find((n: any) => String(n.id) === targetId);
  
      setNotifications((prev: any[]) => prev.filter((n: any) => String(n.id) !== targetId));
      setPopoverNotifications((prev: any[]) => prev.filter((n: any) => String(n.id) !== targetId));
      if (removed) {
        if (!removed.read) setNotifUnreadCount((c: any) => Math.max(0, c - 1));
        setNotifTotal((c: any) => Math.max(0, c - 1));
      }
      if (selectedNotificationDetail && String(selectedNotificationDetail.id) === targetId) {
        handleClearSelectedNotification(true);
      }
      try {
        const token = getClientSessionMarker();
        if (!token && !localStorage.getItem('catavor_user')) return;
        const slug = storeSlug || getStoreSlug() || '';
        const res = await fetch(`/api/notifications/${encodeURIComponent(notifId)}/dismiss`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Accept': 'application/json',
            ...(slug ? { 'X-Store-Slug': slug } : {})
          }
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        showToast('Notifikasi diabaikan dari daftar');
      } catch (err) {
        setNotifications(prevNotifications);
        setPopoverNotifications(prevPopover);
        setNotifUnreadCount(prevUnread);
        setNotifTotal(prevTotal);
        if (prevSelectedDetail && String(prevSelectedDetail.id) === targetId) {
          setSelectedNotificationDetail(prevSelectedDetail);
        }
        showToast('Gagal mengabaikan notifikasi', 'error');
        console.warn('Failed to dismiss notification on server:', err);
      }
    
}


export async function runFetchActivityLogs(pageToFetch: number | undefined, append: boolean | undefined, category: string | undefined, search: string | undefined, limit: number | undefined, ctx: any) {
  const { activityCategory, activityLimit, activityRequestSeqRef, activitySearch, getStoreSlug, setActivityHasMore, setActivityLoading, setActivityLogs, setActivityPage, setActivityTotal, settings, storeSlug } = ctx;
  if (pageToFetch === undefined) pageToFetch = 1;
  if (append === undefined) append = false;
  if (category === undefined) category = activityCategory;
  if (search === undefined) search = activitySearch;
  if (limit === undefined) limit = activityLimit;

      const reqSeq = ++activityRequestSeqRef.current;
      try {
        if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
          if (reqSeq === activityRequestSeqRef.current) {
            setActivityLoading(false);
          }
          return;
        }
        const token = getClientSessionMarker();
        if (!token) {
          if (reqSeq === activityRequestSeqRef.current) {
            setActivityLoading(false);
          }
          return;
        }
        const slug = storeSlug || getStoreSlug() || '';
        if (isPlatformAdminPathname() || !slug || isReservedStoreSlug(slug)) {
          if (reqSeq === activityRequestSeqRef.current) {
            setActivityLoading(false);
          }
          return;
        }
        setActivityLoading(true);
        const endpoint = '/api/activity-logs';
  
        const queryParams = new URLSearchParams({
          page: String(pageToFetch),
          limit: String(limit),
          category: category || '',
          q: search || '',
        });
  
        const res = await fetch(`${endpoint}?${queryParams.toString()}`, {
          headers: {
            'Accept': 'application/json',
            ...(slug ? { 'X-Store-Slug': slug } : {})
          }
        });
        if (reqSeq !== activityRequestSeqRef.current) return;
        if (res.ok) {
          const json = await res.json();
          if (reqSeq !== activityRequestSeqRef.current) return;
          const dataList = Array.isArray(json.data) ? json.data : [];
          if (append) {
            setActivityLogs((prev: any) => {
              const existingIds = new Set(prev.map((item: any) => item.id));
              const newItems = dataList.filter((item: any) => !existingIds.has(item.id));
              return [...prev, ...newItems];
            });
          } else {
            setActivityLogs(dataList);
          }
          setActivityPage(pageToFetch);
          setActivityTotal(json.total || 0);
          setActivityHasMore(Boolean(json.has_more));
        }
      } catch (err) {
        if (reqSeq === activityRequestSeqRef.current) {
          console.warn('Failed to fetch activity logs:', err);
        }
      } finally {
        if (reqSeq === activityRequestSeqRef.current) {
          setActivityLoading(false);
        }
      }
    
}

export async function runFetchMyStores(ctx: any) {
  const { getStoreSlug, setBannedStores, setCanCreateStore, setSettings, setUserStores, storeSlug, token } = ctx;

      const currentToken = (getClientSessionMarker()) || token;
      if (!currentToken) return;
      try {
        const res = await fetch(`${API_BASE}/user/stores`, {
          credentials: 'include',
          headers: {
            'Accept': 'application/json'
          }
        });
        const data = await res.json();
        if (data.success && Array.isArray(data.stores)) {
          const normalizedStores: UserStoreSummary[] = data.stores.map((st: any) => ({
            ...st,
            is_suspended: Boolean(st.is_suspended || st.dormancy_status === 'suspended'),
            item_count: typeof st.item_count === 'number' ? st.item_count : Number(st.products_count ?? st.product_count ?? st.total_items ?? st.total_products ?? 0)
          }));
          setUserStores(normalizedStores);
          const nextBanned = Array.isArray(data.banned_stores) ? data.banned_stores : [];
          const nextCanCreate = typeof data.can_create_store === 'boolean' ? data.can_create_store : nextBanned.length === 0;
          setBannedStores?.(nextBanned);
          setCanCreateStore?.(nextCanCreate);
          try {
            localStorage.setItem('catavor_stores', JSON.stringify(normalizedStores));
            localStorage.setItem('catavor_banned_stores', JSON.stringify(nextBanned));
            localStorage.setItem('catavor_can_create_store', nextCanCreate ? 'true' : 'false');
          } catch {}

          const currentSlug = (storeSlug || getStoreSlug() || '').toLowerCase();
          const activeMatch = normalizedStores.find(st => st.slug.toLowerCase() === currentSlug);
          if (activeMatch) {
            const isSusp = Boolean(activeMatch.is_suspended || activeMatch.dormancy_status === 'suspended');
            setSettings((prev: any) => ({
              ...prev,
              dormancy_status: activeMatch.dormancy_status || (isSusp ? 'suspended' : 'active'),
              is_suspended: isSusp,
              suspension_reason: activeMatch.suspension_reason || prev.suspension_reason
            }));
          }
        }
      } catch (err) {
        console.error('Failed to fetch user stores:', err);
      }
    
}

export async function runHandleCloseStoreChooserModal(ctx: any) {
  const { adminUser, loadData, setIsFirstTimeLogin, setPortalTab, setShowStoreSwitcherModal, setStoreChooserComplianceAlert, setStoreSlug, setView, storeChooserComplianceAlert, storeSlug, userStores } = ctx;

      if ((storeChooserComplianceAlert || hasPendingCatalogChooserNotice()) && !storeSlug) {
        return;
      }

      setShowStoreSwitcherModal(false);
      setStoreChooserComplianceAlert(null);
      setIsFirstTimeLogin(false);
      const isChooserUrl = typeof window !== 'undefined' && isCatalogChooserRoute(window.location.pathname);
      if (isChooserUrl) {
        const isValid = (s?: string | null) => Boolean(s && !isReservedStoreSlug(s));
        const activeSlug = 
          (isValid(storeSlug) ? storeSlug : null) ||
          (isValid(resolveActiveStoreSlug()) ? resolveActiveStoreSlug() : null) ||
          (isValid(adminUser?.store_slug) ? adminUser?.store_slug : null) ||
          (userStores && userStores.find((s: any) => isValid(s.slug))?.slug) ||
          null;
  
        if (activeSlug && isValid(activeSlug)) {
          setStoreSlug(activeSlug);
          try { localStorage.setItem('catavor_active_slug', activeSlug); } catch {}
          setView('admin');
          if (window.history.length > 1) {
            window.history.back();
          } else {
            window.history.pushState({}, '', appendViewParam(`/${activeSlug}/admin`));
          }
          loadData(activeSlug);
        } else {
          setView('catalog');
          setPortalTab('home');
          if (window.history.length > 1) {
            window.history.back();
          } else {
            window.history.pushState({}, '', '/');
          }
        }
      }
    
}

export async function runHandleBatchImageUpload(files: FileList | File[], ctx: any) {
  const { crudImageFiles, crudImageFocus, crudImages, setCrudError, setCrudImageFiles, setCrudImageFocus, setCrudImages, setIsBatchUploading, showToast } = ctx;

      const selectedList = Array.isArray(files) ? files : Array.from(files || []);
      if (selectedList.length === 0) return;
      setCrudError(null);

      const existingPairs: { url: string; file: File | null; focus: string }[] = [];
      crudImages.forEach((u: any, i: number) => {
        const trimmed = String(u || '').trim();
        if (trimmed) {
          existingPairs.push({ url: trimmed, file: crudImageFiles[i] || null, focus: normalizeImageFocus(crudImageFocus?.[i]) });
        }
      });

      setIsBatchUploading?.(true);
      try {
        const result = await processBatchProductPhotoSelections({
          files: selectedList,
          existingValidCount: existingPairs.length,
          maxPhotos: MAX_PRODUCT_PHOTOS,
        });

        if (result.accepted.length > 0) {
          const newPairs = result.accepted.map((sel) => ({
            url: sel.previewUrl,
            file: sel.file,
            focus: DEFAULT_IMAGE_FOCUS,
          }));
          const combinedPairs = [...existingPairs, ...newPairs].slice(0, MAX_PRODUCT_PHOTOS);
          setCrudImages(combinedPairs.map((p) => p.url));
          setCrudImageFiles(combinedPairs.map((p) => p.file));
          setCrudImageFocus?.(combinedPairs.map((p) => p.focus));
        }

        if (result.feedbackTone === 'error') {
          setCrudError(result.feedbackMessage);
        }
        showToast(result.feedbackMessage, result.feedbackTone);
      } finally {
        setIsBatchUploading?.(false);
      }
}

export async function runHandleAccountBanned(msg: any | undefined, ctx: any) {
  const { setActivePublicTab, setAdminUser, setBannedStores, setCanCreateStore, setIsPasswordChanged, setLoginForm, setPortalTab, setStoreQuota, setStoreSlug, setToken, setUserStores, setView, showToast } = ctx;
  if (msg === undefined) msg = 'Akun dan profil katalog Anda telah dinonaktifkan secara permanen oleh platform karena pelanggaran kepatuhan. Sesi login telah dicabut.';

      try {
        clearClientSessionMarker();
        localStorage.removeItem('catavor_user');
        localStorage.removeItem('catavor_stores');
        localStorage.removeItem('catavor_banned_stores');
        localStorage.removeItem('catavor_can_create_store');
        localStorage.removeItem('catavor_password_changed');
        localStorage.removeItem('catavor_settings');
        localStorage.removeItem('catavor_active_slug');
        sessionStorage.removeItem('catavor_active_slug_selected');
        Object.keys(localStorage).forEach(key => {
          if (key.startsWith('catavor_store_') || key.startsWith('catavor_auth') || key.startsWith('catavor_admin')) {
            localStorage.removeItem(key);
          }
        });
        sessionStorage.removeItem('catavor_auth_redirect');
        sessionStorage.removeItem('catavor_portal_tab');
      } catch {}
  
      applyPublicStoreTheme('navy', { forcePublic: true });
      setToken(null);
      setAdminUser(null);
      setUserStores([]);
      setBannedStores?.([]);
      setCanCreateStore?.(true);
      setStoreQuota(null);
      setStoreSlug(null);
      setIsPasswordChanged(true);
      setView('catalog');
      setActivePublicTab('catalog');
      setPortalTab('home');
      setLoginForm({ email: '', password: '' });
      window.history.pushState({}, '', '/');
      broadcastAuthEvent({ type: 'LOGOUT', explicit: true });
      showToast(msg, 'error');
    
}

export async function runHandleStoreBannedEviction(bannedSlug: string | undefined, customMessage: string | undefined, ctx: any) {
  const { fetchMyStores, getStoreSlug, setBannedStores, setError, setShowStoreSwitcherModal, setStoreChooserComplianceAlert, setStoreSlug, setView, showToast, storeSlug, view } = ctx;

      const slugToEvict = (bannedSlug || storeSlug || getStoreSlug() || '').toLowerCase();
      const message = customMessage || `Profil katalog '${slugToEvict}' telah dinonaktifkan secara permanen karena pelanggaran pedoman platform. Anda dapat beralih ke profil katalog Anda yang lain di bawah ini.`;
      const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
      const isViewingBannedAdmin = Boolean(
        slugToEvict && (curPath.startsWith(`/${slugToEvict}/admin`) || (view === 'admin' && String(storeSlug || '').toLowerCase() === slugToEvict))
      );

      if (isViewingBannedAdmin) {
        setBannedStores?.((prev: any[]) => {
          const list = Array.isArray(prev) ? prev : [];
          if (list.some((bs: any) => String(bs?.slug || '').toLowerCase() === slugToEvict)) return list;
          return [
            ...list,
            {
              slug: slugToEvict,
              store_title: slugToEvict,
              official_reason: message,
            },
          ];
        });
        setError?.(null);
        setStoreSlug(slugToEvict);
        setView?.('admin');
        setShowStoreSwitcherModal(false);
        fetchMyStores();
        return;
      }

      showToast(message, 'error');
      setStoreChooserComplianceAlert({
        type: 'banned',
        message: message,
        bannedSlug: slugToEvict
      });
  
      try {
        if (slugToEvict) {
          sessionStorage.removeItem(`catavor_store_suspended_${slugToEvict}`);
          localStorage.removeItem(`catavor_store_${slugToEvict}`);
        }
        sessionStorage.removeItem('catavor_active_slug_selected');
        localStorage.removeItem('catavor_active_slug');
      } catch {}
  
      applyPublicStoreTheme('navy', { forcePublic: true });
      setStoreSlug(null);
      fetchMyStores();
  
      window.history.pushState({ chooser: true }, '', '/catalogs');
      setShowStoreSwitcherModal(true);
    
}

export async function runHandleOpenPolicy(type: 'terms' | 'privacy' | 'acceptable_use', ctx: any) {
  const { isUserNavRef, registerBillingCycle, registerPlan, registerStep, setPortalTab, setPreviousPortalTab } = ctx;

      setPreviousPortalTab('register');
      sessionStorage.setItem('catavor_policy_return_tab', 'register');
      sessionStorage.setItem('catavor_policy_return_step', String(registerStep || 3));
      sessionStorage.setItem('catavor_policy_return_plan', registerPlan);
      isUserNavRef.current = true;
  
      const currentStepUrl = registerStep === 1 
        ? '/register' 
        : registerStep === 2 
          ? '/register/step-2' 
          : `/register/step-3${registerPlan !== 'free' ? '?plan=' + registerPlan : ''}`;
  
      if (typeof window !== 'undefined') {
        window.history.replaceState(
          { tab: 'register', step: registerStep || 3, plan: registerPlan, billing: registerBillingCycle },
          '',
          currentStepUrl
        );
  
        const targetPolicyUrl = type === 'terms' ? '/terms' : type === 'privacy' ? '/privacy' : '/acceptable-use';
        window.history.pushState(
          { tab: type, fromTab: 'register', fromStep: registerStep || 3, plan: registerPlan },
          '',
          targetPolicyUrl
        );
      }
  
      setPortalTab(type);
      window.scrollTo({ top: 0, behavior: 'instant' });
      document.body.scrollTop = 0;
      document.documentElement.scrollTop = 0;
    
}

export async function runHandleLogout(ctx: any) {
  const { adminUser, getAuthHeaders, handleUnauthorized, setPortalTab, setShowStoreSwitcherModal, setStoreSlug } = ctx;

      const isStaff = isPlatformAdmin(adminUser) || isSuperAdmin(adminUser);
      const targetLoginUrl = isStaff ? '/admin' : '/login';
      try {
        await fetch(`${API_BASE}/logout`, {
          method: 'POST',
          headers: getAuthHeaders()
        })
      } catch (err) {
        console.error(err)
      } finally {
        setShowStoreSwitcherModal(false)
        setStoreSlug(null)
        broadcastAuthEvent({ type: 'LOGOUT', explicit: true })
        handleUnauthorized('Sesi telah ditutup.', false, false, targetLoginUrl)
        setPortalTab('login')
        if (typeof window !== 'undefined') {
          window.location.href = targetLoginUrl;
        }
      }
    
}

export async function runHandleUpgradeToPro(ctx: any) {
  const { getAuthHeaders, loadData, showToast } = ctx;

      try {
        const res = await fetch(`${API_BASE}/stores/upgrade-plan`, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({ plan: 'pro' })
        })
        const data = await res.json()
        if (data.success) {
          showToast('Selamat! Toko Anda telah berhasil di-upgrade ke Plan Pro (Unlimited)!', 'success')
          loadData()
        } else {
          showToast(data.message || 'Gagal upgrade plan', 'error')
        }
      } catch {
        showToast('Terjadi kesalahan saat upgrade plan', 'error')
      }
    
}

export async function runOpenDocumentPreview(att: any, ctx: any) {
  const { setDocPreview, supportAttachmentSrc } = ctx;

      if (!att) return;
      const isImage = (att.file_type && att.file_type.startsWith('image/')) || 
        /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_name || '') || 
        /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_url || '');
      const isPdf = (att.file_type || '').includes('pdf') || 
        (att.file_name || '').toLowerCase().endsWith('.pdf') || 
        (att.file_url || '').toLowerCase().endsWith('.pdf');
  
      setDocPreview({
        isOpen: true,
        id: att.id,
        url: supportAttachmentSrc(att),
        blobUrl: att.blob_url || att.blobUrl,
        fileName: att.file_name || (isPdf ? 'Dokumen.pdf' : isImage ? 'Lampiran_Gambar.jpg' : 'Berkas_Lampiran'),
        fileSize: att.file_size,
        fileType: att.file_type || (isPdf ? 'application/pdf' : isImage ? 'image/jpeg' : 'application/octet-stream')
      });
    
}

export async function runHandleNavigateToTicketFromNotif(notifItem: any, ctx: any) {
  const { extractTicketFromNotif, fetchTicketDetails, getStoreSlug, handleClearSelectedNotification, setAdminTab, setSelectedTicket, setShowCreateTicketModal, tickets } = ctx;

      const ticketRef = extractTicketFromNotif(notifItem);
      setAdminTab('help');
      setShowCreateTicketModal(false);
      handleClearSelectedNotification(false);
      const slug = getStoreSlug();
  
      if (ticketRef) {
        const found = tickets.find((t: any) => String(t.id) === String(ticketRef) || String(t.ticket_number) === String(ticketRef));
        if (found) {
          setSelectedTicket(found);
          fetchTicketDetails(found.id);
        } else {
          fetchTicketDetails(ticketRef);
        }
        if (slug) {
          window.history.pushState({}, '', `/${slug}/admin/help?ticket=${ticketRef}`);
        }
      } else {
        setSelectedTicket(null);
        if (slug) {
          window.history.pushState({}, '', `/${slug}/admin/help`);
        }
      }
    
}

export async function runFetchTicketsPing(ctx: any) {
  const { getAuthHeaders, getStoreSlug, isStoreOwner, setSupportUnreadCount, storeSlug, token, view } = ctx;

      // Only ping support tickets if user is logged in, is the store owner, and in admin view
      if (!token || !isStoreOwner || view !== 'admin') return;
      try {
        const slug = storeSlug || getStoreSlug() || '';
        const queryParams = new URLSearchParams();
        if (slug) {
          queryParams.set('store_slug', slug);
        }
        const res = await fetch(`${API_BASE}/support/tickets-ping?${queryParams.toString()}`, {
          headers: getAuthHeaders()
        });
        if (res.ok) {
          const d = await res.json();
          if (d.success && typeof d.unread_count === 'number') {
            setSupportUnreadCount(d.unread_count);
          }
        }
      } catch {}
    
}
