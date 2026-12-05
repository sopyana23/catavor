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
import {
  resolveOrUploadDeferredImage,
  rollbackUploadedStorageObject,
} from '../../../shared/upload/deferredImageUpload';

const DEFAULT_TIMEZONE = 'Asia/Jakarta';

export async function runHandleCreateStoreSubmit(e: React.FormEvent, ctx: any) {
  e.preventDefault();
  const validation = validateCreateStoreFields({
    storeName: ctx.createStoreForm.store_name,
    storeSlug: ctx.createStoreForm.store_slug,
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
    const res = await fetch(`${API_BASE}/user/stores/create`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        ...ctx.createStoreForm,
        timezone: detectBrowserTimezone(),
      }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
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
      document.documentElement.setAttribute('data-theme', newTheme);
      document.body.setAttribute('data-theme', newTheme);
      ctx.setSettingsForm((prev: any) => ({ ...prev, store_theme: newTheme }));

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
      ctx.showToast(`Profil katalog baru "${data.store?.store_title || newSlug}" berhasil dibuat!`, 'success');
    } else {
      ctx.setCreateStoreError(data.message || 'Gagal membuat profil katalog baru');
    }
  } catch {
    ctx.setCreateStoreError('Koneksi terputus. Gagal membuat profil katalog.');
  } finally {
    ctx.setCreateStoreLoading(false);
  }
}

export async function runHandleStartOrOpenAppeal(ctx: any) {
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

  if (existingAppeal) {
    ctx.setSelectedTicket(existingAppeal);
    ctx.fetchTicketDetails(existingAppeal.id);
    ctx.setShowCreateTicketModal(false);
    ctx.setDesktopSuspendedView('chat');
    if (slug) window.history.pushState({}, '', `/${slug}/admin/appeal`);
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
    return;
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
    const pwdPayload = {
      name: ctx.profileForm.name || (ctx.adminUser as any)?.name || 'Admin',
      current_password: ctx.backupPasswordForm.current_password || '',
      password: ctx.backupPasswordForm.password,
      confirm_password: ctx.backupPasswordForm.confirm_password,
    };
    const applyBackupPwdSuccess = (data: any) => {
      if (!data.mfa_required && !data.mfa_setup_required) {
        markClientSessionActive();
        ctx.setToken(COOKIE_SESSION_MARKER);
      }
      if (data.user) {
        ctx.setAdminUser(data.user);
        localStorage.setItem('catavor_user', JSON.stringify(data.user));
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
      headers: ctx.getAuthHeaders(),
      body: JSON.stringify(pwdPayload),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      applyBackupPwdSuccess(data);
    } else if (res.status === 428 && data.code === 'MFA_STEP_UP_REQUIRED') {
      ctx.setMfaStepUpAction({
        email: (ctx.adminUser as any)?.email || 'akun Anda',
        execute: async (mfaCode: string, factorType: string) => {
          const stepRes = await fetch(`${API_BASE}/profile`, {
            method: 'POST',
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
    } else {
      const errorMsg = data.message || 'Gagal menyimpan kata sandi.';
      ctx.setBackupPasswordError(errorMsg);
      ctx.showToast(errorMsg, 'error');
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
    ctx.showToast('Mohon periksa kembali kolom pengaturan yang masih kosong atau tidak valid.', 'error');
    return;
  }
  ctx.setSettingsFieldErrors({});

  if (cleanNewSlug && cleanNewSlug !== currentNormalized && !forceConfirmSlug) {
    ctx.setShowSlugConfirmModal(true);
    return;
  }

  ctx.setSettingsLoading(true);
  ctx.setSettingsSuccess(null);
  let uploadedLogoKey = '';
  const currentSlug = ctx.getStoreSlug() || ctx.storeSlug || '';
  const logoUploadHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...(currentSlug ? { 'X-Store-Slug': currentSlug } : {}),
  };
  try {
    const resolvedLogo = await resolveOrUploadDeferredImage({
      currentValue: ctx.settingsForm.store_logo_url,
      staged: ctx.pendingStoreLogo,
      uploadOpts: {
        endpoint: `${API_BASE}/storage/upload?category=branding${currentSlug ? `&slug=${encodeURIComponent(currentSlug)}` : ''}`,
        headers: logoUploadHeaders,
      },
    });
    uploadedLogoKey = resolvedLogo.uploadedKey;
    ctx.setPendingStoreLogo(null);
    ctx.setSettingsForm((prev: any) => ({ ...prev, store_logo_url: resolvedLogo.finalUrl }));

    const payload = {
      ...ctx.settingsForm,
      store_logo_url: resolvedLogo.finalUrl,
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
        store_theme: store.store_theme || ctx.settingsForm.store_theme || 'navy',
        timezone: store.timezone || ctx.settingsForm.timezone || DEFAULT_TIMEZONE,
      };
      ctx.setSettings(updated);
      ctx.setSettingsForm(updated);
      ctx.setShowSlugConfirmModal(false);

      try {
        const slug = store.slug || ctx.getStoreSlug();
        if (slug) {
          localStorage.setItem(`catavor_store_${slug.toLowerCase()}`, JSON.stringify(updated));
        }
        localStorage.setItem('catavor_settings', JSON.stringify(updated));
      } catch {}

      if (updated.store_theme) {
        document.documentElement.setAttribute('data-theme', updated.store_theme);
        document.body.setAttribute('data-theme', updated.store_theme);
      }

      if (data.authenticated || data.slug_changed) {
        try {
          markClientSessionActive();
        } catch {}
        ctx.setToken(COOKIE_SESSION_MARKER);
      }

      if (data.slug_changed && data.new_slug) {
        const newSlug = data.new_slug;
        ctx.setStoreSlug(newSlug);
        ctx.setUserStores((prev: any[]) => (prev || []).map((s: any) => s.id === store.id ? { ...s, slug: newSlug } : s));
        try {
          localStorage.setItem('catavor_active_slug', newSlug);
          sessionStorage.setItem('catavor_active_slug_selected', newSlug);
          const currentPath = window.location.pathname;
          const updatedPath = currentPath.replace(new RegExp(`^/${currentNormalized}\\b`), `/${newSlug}`);
          window.history.replaceState({}, '', updatedPath || `/${newSlug}/admin?tab=settings`);
        } catch {}
        ctx.showToast(`Tautan katalog berhasil diperbarui ke catavor.com/${newSlug}!`);
      } else {
        ctx.showToast('Pengaturan katalog Anda berhasil disimpan!');
      }
    } else {
      if (uploadedLogoKey) {
        await rollbackUploadedStorageObject({ key: uploadedLogoKey, headers: logoUploadHeaders, apiBase: API_BASE });
      }
      if (res.status === 401) {
        ctx.handleUnauthorized();
      } else {
        ctx.showToast(data.message || 'Gagal menyimpan pengaturan.', 'error');
      }
    }
  } catch (err: any) {
    if (uploadedLogoKey) {
      await rollbackUploadedStorageObject({ key: uploadedLogoKey, headers: logoUploadHeaders, apiBase: API_BASE });
    }
    console.error(err);
    ctx.showToast(err?.message || 'Koneksi internet bermasalah. Gagal menyimpan pengaturan.', 'error');
  } finally {
    ctx.setSettingsLoading(false);
  }
}
