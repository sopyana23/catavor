import type React from 'react';
import { RESERVED_SLUGS } from '../utils/tabletRouteHelpers';
import { COOKIE_SESSION_MARKER, markClientSessionActive } from '../../../shared/auth/cookieSession';
import { persistSafeRegistrationDraft } from '../../../shared/auth/ephemeralRegistrationCredentials';
import { focusFieldByKey, validateLoginFields } from '../../../shared/validation/commonFormValidation';
import { sanitizeInternalNextPath } from '../../../shared/auth/storeOwnership';
import { isPreviewPathname } from '../../../shared/custom-domain/hostContext';
import { broadcastAuthEvent, resolveAuthenticatedRedirect, saveUserActiveSlug } from '../utils/authSync';
import { isPlatformAdmin } from '../utils/rbac';

export async function runHandleLoginSubmit(e: React.FormEvent, ctx: any) {
  const { activeSlug, isPlatformAdminPath, loginEmail, loginPassword, navigateTo, setCurrentUser, setLoginEmail, setLoginError, setLoginFieldErrors, setLoginLoading, setLoginPassword, setLoginRedirectPortal, setMfaChallenge, setMfaSetupPending, setStoreTheme, setToken } = ctx;

    e.preventDefault();
    setLoginError(null);
    setLoginRedirectPortal(null);
    const validation = validateLoginFields({
      email: loginEmail,
      password: loginPassword,
    });
    if (!validation.valid) {
      setLoginFieldErrors(validation.errors);
      if (validation.firstErrorKey) {
        focusFieldByKey(`login_${validation.firstErrorKey}`, document);
      }
      return;
    }
    setLoginFieldErrors({});
    setLoginLoading(true);
    const authPortal = isPlatformAdminPath ? 'admin' : 'merchant';
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Auth-Portal': authPortal,
        },
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword,
          portal: authPortal,
        })
      });
      const json = await res.json();
      if (res.ok && json.success && json.mfa_required) {
        setMfaChallenge({ challenge: json.challenge, email: loginEmail, slug: activeSlug || '' });
        return;
      }
      if (res.ok && json.success && (json.mfa_setup_required || json.requires_2fa_setup) && json.setup_token) {
        setMfaSetupPending({ setupToken: json.setup_token, email: loginEmail, slug: activeSlug || '' });
        return;
      }
      if (res.ok && json.success && json.user) {
        markClientSessionActive();
        localStorage.setItem('catavor_user', JSON.stringify(json.user || {}));
        const rawStoresList = Array.isArray(json.stores) ? json.stores : [];
        const availableStores = rawStoresList.filter((s: any) => s && s.slug && !RESERVED_SLUGS.includes(s.slug.toLowerCase()) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
        localStorage.setItem('catavor_stores', JSON.stringify(availableStores));
        if (Array.isArray(json.banned_stores)) {
          try { localStorage.setItem('catavor_banned_stores', JSON.stringify(json.banned_stores)); } catch { }
        }
        if (typeof json.can_create_store === 'boolean') {
          try { localStorage.setItem('catavor_can_create_store', String(json.can_create_store)); } catch { }
        }

        setToken(COOKIE_SESSION_MARKER);
        setCurrentUser(json.user);
        if (json.active_store?.store_theme || json.user?.store_theme) {
          setStoreTheme(json.active_store?.store_theme || json.user?.store_theme);
        }

        let targetSlug: string | null = null;
        if (availableStores.length === 1 && availableStores[0]?.slug) {
          const singleSlug = String(availableStores[0].slug);
          targetSlug = singleSlug;
          localStorage.setItem('catavor_active_slug', singleSlug);
          try { sessionStorage.setItem('catavor_active_slug_selected', singleSlug); } catch { }
          if (json.user?.id) saveUserActiveSlug(json.user.id, singleSlug);
        } else {
          localStorage.removeItem('catavor_active_slug');
          try { sessionStorage.removeItem('catavor_active_slug_selected'); } catch { }
        }

        setLoginEmail('');
        setLoginPassword('');
        const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        const rawNext = searchParams ? (searchParams.get('next') || searchParams.get('redirect')) : null;
        const nextSafe = sanitizeInternalNextPath(rawNext);
        const nextSlug = nextSafe ? nextSafe.split('/').filter(Boolean)[0] : '';
        const ownsNextSlug = Boolean(
          nextSafe &&
          (isPreviewPathname(nextSafe) || /^\/[^/]+\/admin(?:\/|$|\?)/.test(nextSafe)) &&
          nextSlug &&
          (availableStores.some((s: any) => s?.slug?.toLowerCase() === nextSlug.toLowerCase()) ||
            json.user?.store_slug?.toLowerCase() === nextSlug.toLowerCase())
        );
        const destination = ownsNextSlug && nextSafe ? nextSafe : resolveAuthenticatedRedirect(json.user, targetSlug);
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: json.user?.id || '0', token: COOKIE_SESSION_MARKER });
        navigateTo(destination);
      } else {
        setLoginError(json.message || 'Email atau password tidak sesuai.');
        if (json.redirect_portal) {
          setLoginRedirectPortal(json.redirect_portal);
        } else {
          setLoginRedirectPortal(null);
        }
      }
    } catch {
      setLoginError('Gagal menghubungi server. Periksa koneksi internet Anda.');
      setLoginRedirectPortal(null);
    } finally {
      setLoginLoading(false);
    }
  
}

export async function runProcessGoogleUserPayload(
  googleUser: { email?: string; name?: string; google_id?: string; avatar?: string; token?: string; credential?: string },
  ctx: any
) {
  const { activeSlug, currentPath, isPlatformAdminPath, navigateTo, setCurrentUser, setLoginError, setLoginLoading, setMfaChallenge, setMfaSetupPending, setStoreTheme, setToken } = ctx;

    setLoginLoading(true);
    setLoginError(null);
    const authPortal = isPlatformAdminPath ? 'admin' : 'merchant';
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Auth-Portal': authPortal,
        },
        body: JSON.stringify({
          email: googleUser.email || '',
          name: googleUser.name || '',
          google_id: googleUser.google_id || '',
          avatar: googleUser.avatar || '',
          token: googleUser.token || '',
          credential: googleUser.credential || '',
          portal: authPortal,
          store_slug: activeSlug || '',
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'
        })
      });

      const data = await res.json();
      const isRegisterFlow = currentPath.startsWith('/register') || (typeof window !== 'undefined' && window.location.pathname.startsWith('/register'));

      if (!res.ok || !data.success) {
        const errMsg = data?.message || 'Gagal otentikasi Google SSO.';
        if (isRegisterFlow) {
          window.dispatchEvent(new CustomEvent('catavor:register-error', {
            detail: { message: errMsg, email: data?.google_data?.email || googleUser.email || '', name: data?.google_data?.name || googleUser.name || '' }
          }));
        } else {
          setLoginError(errMsg);
        }
        return;
      }

      if (data.success && data.mfa_required && data.challenge) {
        setMfaChallenge({
          challenge: data.challenge,
          email: data.user?.email || googleUser.email || 'akun Anda',
          slug: activeSlug || '',
        });
        return;
      }
      if (data.success && (data.mfa_setup_required || data.requires_2fa_setup) && data.setup_token) {
        setMfaSetupPending({
          setupToken: data.setup_token,
          email: data.user?.email || googleUser.email || 'staf pengelola',
          slug: activeSlug || '',
        });
        return;
      }
      if (data.success && !data.requires_store_info && data.user && (data.user.store_slug || data.active_store?.slug || isPlatformAdmin(data.user) || (Array.isArray(data.stores) && data.stores.length > 0) || (Array.isArray(data.banned_stores) && data.banned_stores.length > 0))) {
        markClientSessionActive();
        if (data.user) {
          localStorage.setItem('catavor_user', JSON.stringify(data.user));
          setCurrentUser(data.user);
        }
        const rawStoresList = Array.isArray(data.stores) ? data.stores : [];
        const availableStores = rawStoresList.filter((s: any) => s && s.slug && !RESERVED_SLUGS.includes(s.slug.toLowerCase()) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
        localStorage.setItem('catavor_stores', JSON.stringify(availableStores));
        if (Array.isArray(data.banned_stores)) {
          try { localStorage.setItem('catavor_banned_stores', JSON.stringify(data.banned_stores)); } catch { }
        }
        if (typeof data.can_create_store === 'boolean') {
          try { localStorage.setItem('catavor_can_create_store', String(data.can_create_store)); } catch { }
        }

        setToken(COOKIE_SESSION_MARKER);
        if (data.active_store?.store_theme || data.user?.store_theme) {
          setStoreTheme(data.active_store?.store_theme || data.user?.store_theme);
        }
        let targetSlug: string | null = null;
        if (availableStores.length === 1 && availableStores[0]?.slug) {
          const singleSlug = String(availableStores[0].slug);
          targetSlug = singleSlug;
          localStorage.setItem('catavor_active_slug', singleSlug);
          try { sessionStorage.setItem('catavor_active_slug_selected', singleSlug); } catch { }
          if (data.user?.id) saveUserActiveSlug(data.user.id, singleSlug);
        } else {
          localStorage.removeItem('catavor_active_slug');
          try { sessionStorage.removeItem('catavor_active_slug_selected'); } catch { }
        }

        const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        const rawNext = searchParams ? (searchParams.get('next') || searchParams.get('redirect')) : null;
        const nextSafe = sanitizeInternalNextPath(rawNext);
        const nextSlug = nextSafe ? nextSafe.split('/').filter(Boolean)[0] : '';
        const ownsNextSlug = Boolean(
          nextSafe &&
          (isPreviewPathname(nextSafe) || /^\/[^/]+\/admin(?:\/|$|\?)/.test(nextSafe)) &&
          nextSlug &&
          (availableStores.some((s: any) => s?.slug?.toLowerCase() === nextSlug.toLowerCase()) ||
            data.user?.store_slug?.toLowerCase() === nextSlug.toLowerCase())
        );
        const destination = ownsNextSlug && nextSafe ? nextSafe : resolveAuthenticatedRedirect(data.user, targetSlug);
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user?.id || '0', token: COOKIE_SESSION_MARKER });
        navigateTo(destination);
      } else if (data.success && (data.requires_store_info || data.is_new_user || !data.user)) {
        const userEmail = (data.google_data?.email || data.user?.email || googleUser.email || '').toLowerCase().trim();
        const userName = data.google_data?.name || data.user?.name || googleUser.name || 'Pemilik Toko';
        const userGoogleId = data.google_data?.google_id || data.user?.google_id || googleUser.google_id || '';
        const userAvatar = data.google_data?.avatar || data.user?.avatar || googleUser.avatar || '';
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
        persistSafeRegistrationDraft(updatedForm);
        window.dispatchEvent(new CustomEvent('catavor:register-form-updated', { detail: updatedForm }));
        navigateTo('/register/step-2');
      } else {
        setLoginError(data.message || 'Otentikasi Google gagal diproses.');
      }
    } catch {
      setLoginError('Terjadi kesalahan saat otentikasi Google SSO.');
    } finally {
      setLoginLoading(false);
    }
  
}
