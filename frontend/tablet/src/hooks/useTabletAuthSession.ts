import { RESERVED_SLUGS, isCatalogChooserRoute } from '../utils/tabletRouteHelpers';
import { clearClientAuthStorage } from '../../../shared/auth/authSessionCleanup';
import { ensureGoogleIdentityClient } from '../../../shared/auth/googleIdentityLoader';
import { COOKIE_SESSION_MARKER, formatUnauthorizedSessionMessage, getClientSessionMarker, hasClientSessionMarker, isPublicAuthOrEntryPathname, markClientSessionActive } from '../../../shared/auth/cookieSession';
import { purgeOAuthBroadcastStorage, validateStrictOAuthState } from '../../../shared/auth/ephemeralRegistrationCredentials';
import { getCustomDomainMeta } from '../../../shared/custom-domain/hostContext';
import { invalidateStoreProfileCache } from '../../../shared/store/storeProfileFetcher';
import type { FieldErrors } from '../../../shared/validation/commonFormValidation';
import { isTokenExpired } from '../utils/auth';
import { broadcastAuthEvent, clearUserActiveSlug, resolveAuthenticatedRedirect, saveUserActiveSlug, subscribeAuthSync } from '../utils/authSync';
import { isPlatformAdmin } from '../utils/rbac';
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export function useTabletAuthSession(ctx: any) {
  const { activeSlug, currentPath, currentUser, isPlatformAdminPath, navigateTo, platformSettings, setActiveSlug, setCurrentUser, setStoreTheme, setToken, token } = ctx;

  const [loginEmail, setLoginEmail] = useState('');

  const [loginPassword, setLoginPassword] = useState('');

  const [loginLoading, setLoginLoading] = useState(false);

  const [loginError, setLoginError] = useState<string | null>(null);

  const [loginFieldErrors, setLoginFieldErrors] = useState<FieldErrors<'email' | 'password'>>({});

  const [mfaChallenge, setMfaChallenge] = useState<{ challenge: string; email: string; slug: string } | null>(null);

  const [mfaSetupPending, setMfaSetupPending] = useState<{ setupToken: string; email: string; slug: string } | null>(null);

  const enteredOnPublicAuthPathRef = useRef<boolean>(
    typeof window !== 'undefined' && isPublicAuthOrEntryPathname(window.location.pathname)
  );
  const [loginRedirectPortal, setLoginRedirectPortal] = useState<string | null>(null);

  const handleUnauthorized = (
    msg = 'Sesi Anda telah berakhir demi keamanan. Silakan login kembali.',
    customRedirectUrl?: string,
    shouldBroadcast: boolean = true
  ) => {
    const safeMsg = formatUnauthorizedSessionMessage(msg);
    const isAlreadyOnPublicAuthEntry =
      typeof window !== 'undefined' && isPublicAuthOrEntryPathname(window.location.pathname);
    const silentPublicBootUnauth =
      isAlreadyOnPublicAuthEntry || (enteredOnPublicAuthPathRef.current && !currentUser);
    const isStaff = isPlatformAdmin(currentUser);
    const targetLoginUrl = customRedirectUrl || (isStaff || isPlatformAdminPath ? '/admin' : (activeSlug ? `/${activeSlug}/admin` : '/login'));
    clearClientAuthStorage(currentUser?.id);
    clearUserActiveSlug(currentUser?.id);
    try {
      localStorage.removeItem('catavor_banned_stores');
      localStorage.removeItem('catavor_can_create_store');
    } catch {}
    invalidateStoreProfileCache();
    setToken(null);
    setCurrentUser(null);
    setLoginError(silentPublicBootUnauth ? null : safeMsg);
    if (shouldBroadcast && !silentPublicBootUnauth) {
      broadcastAuthEvent({ type: 'LOGOUT', explicit: false });
    }
    navigateTo(targetLoginUrl);
  };

  const handleLogout = async (customRedirectUrl?: string) => {
    const isStaff = isPlatformAdmin(currentUser);
    const targetLoginUrl = customRedirectUrl || (isStaff || isPlatformAdminPath ? '/admin' : '/login');
    try {
      await fetch('/api/logout', {
        method: 'POST',
        headers: { Accept: 'application/json' },
        credentials: 'include',
      });
    } catch {
      // Ignore network errors during logout
    }
    broadcastAuthEvent({ type: 'LOGOUT', explicit: true });
    clearClientAuthStorage(currentUser?.id);
    clearUserActiveSlug(currentUser?.id);
    try {
      localStorage.removeItem('catavor_banned_stores');
      localStorage.removeItem('catavor_can_create_store');
    } catch {}
    invalidateStoreProfileCache();
    setToken(null);
    setCurrentUser(null);
    setLoginError(null);
    navigateTo(targetLoginUrl);
  };

  const handleLogoutRef = useRef(handleLogout);
  const latestCallbacksRef = useRef({
    handleUnauthorized,
    handleOAuthToken: (_accessToken: string): Promise<void> => Promise.resolve(),
    navigateTo,
    setActiveSlug,
    setCurrentUser,
    setToken,
  });

  const handleAdminLogout = useCallback(() => {
    void handleLogoutRef.current('/admin');
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeAuthSync((event) => {
      if (event.type === 'LOGOUT') {
        if (token) {
          const isStaff = isPlatformAdmin(currentUser);
          const redirectUrl = event.explicit === true ? (isStaff || isPlatformAdminPath ? '/admin' : '/login') : undefined;
          latestCallbacksRef.current.handleUnauthorized('Sesi akun telah keluar dari tab lain.', redirectUrl, false);
        }
      } else if (event.type === 'LOGIN_SUCCESS') {
        const storedToken = getClientSessionMarker() || (event.token ? COOKIE_SESSION_MARKER : null);
        if (storedToken) {
          latestCallbacksRef.current.setToken(storedToken);
          const rawUser = localStorage.getItem('catavor_user');
          let parsedUser: any = null;
          if (rawUser) {
            try {
              parsedUser = JSON.parse(rawUser);
              latestCallbacksRef.current.setCurrentUser(parsedUser);
            } catch { }
          }
          if (isPlatformAdminPath && isPlatformAdmin(parsedUser || currentUser)) {
            const currentTab = new URLSearchParams(window.location.search).get('tab');
            if (!currentTab || currentTab === 'login') {
              latestCallbacksRef.current.navigateTo('/admin?tab=dashboard');
            }
          }
        }
      }
    });
    return () => unsubscribe();
  }, [token, isPlatformAdminPath, currentUser]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { runHandleLoginSubmit } = await import('../actions/tabletDeferredActions');
    return runHandleLoginSubmit(e, { activeSlug, isPlatformAdminPath, loginEmail, loginPassword, navigateTo, setCurrentUser, setLoginEmail, setLoginError, setLoginFieldErrors, setLoginLoading, setLoginPassword, setLoginRedirectPortal, setMfaChallenge, setMfaSetupPending, setStoreTheme, setToken });
  };

  const handleMFAVerified = (json: any) => {
    const pending = mfaChallenge;
    setMfaChallenge(null);
    if (!pending || !json?.user) {
      setLoginError('Respons verifikasi tidak lengkap. Silakan login ulang.');
      return;
    }
    markClientSessionActive();
    localStorage.setItem('catavor_user', JSON.stringify(json.user));
    const stores = Array.isArray(json.stores) ? json.stores.filter((s: any) => s && s.slug && !RESERVED_SLUGS.includes(s.slug.toLowerCase()) && s.dormancy_status !== 'banned' && !s.is_blacklisted) : [];
    localStorage.setItem('catavor_stores', JSON.stringify(stores));
    if (Array.isArray(json.banned_stores)) {
      try { localStorage.setItem('catavor_banned_stores', JSON.stringify(json.banned_stores)); } catch { }
    }
    if (typeof json.can_create_store === 'boolean') {
      try { localStorage.setItem('catavor_can_create_store', String(json.can_create_store)); } catch { }
    }
    setToken(COOKIE_SESSION_MARKER);
    setCurrentUser(json.user);
    if (json.active_store?.store_theme || json.user?.store_theme) setStoreTheme(json.active_store?.store_theme || json.user?.store_theme);
    const targetSlug = pending.slug || (stores.length === 1 ? stores[0].slug : null);
    if (targetSlug) {
      localStorage.setItem('catavor_active_slug', targetSlug);
      try { sessionStorage.setItem('catavor_active_slug_selected', targetSlug); } catch { }
      if (json.user?.id) saveUserActiveSlug(json.user.id, targetSlug);
    } else {
      localStorage.removeItem('catavor_active_slug');
      try { sessionStorage.removeItem('catavor_active_slug_selected'); } catch { }
    }
    setLoginEmail('');
    setLoginPassword('');
    const destination = resolveAuthenticatedRedirect(json.user, targetSlug);
    broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: json.user?.id || '0', token: COOKIE_SESSION_MARKER });
    navigateTo(destination);
  };

  const processGoogleUserPayload = async (googleUser: { email?: string; name?: string; google_id?: string; avatar?: string; token?: string; credential?: string }) => {
    const { runProcessGoogleUserPayload } = await import('../actions/tabletDeferredActions');
    return runProcessGoogleUserPayload(googleUser, { activeSlug, currentPath, isPlatformAdminPath, navigateTo, setCurrentUser, setLoginError, setLoginLoading, setMfaChallenge, setMfaSetupPending, setStoreTheme, setToken, token });
  };

  const handleOAuthToken = async (accessToken: string) => {
    try {
      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (userInfoRes.ok) {
        const googleUser = await userInfoRes.json();
        if (googleUser && googleUser.email) {
          processGoogleUserPayload({
            email: googleUser.email,
            name: googleUser.name,
            google_id: googleUser.sub,
            avatar: googleUser.picture,
            token: accessToken
          });
          return;
        }
      }
    } catch { }
    processGoogleUserPayload({ token: accessToken });
  };

  useLayoutEffect(() => {
    handleLogoutRef.current = handleLogout;
    latestCallbacksRef.current = {
      handleUnauthorized,
      handleOAuthToken,
      navigateTo,
      setActiveSlug,
      setCurrentUser,
      setToken,
    };
  });

  useEffect(() => {
    if (token) return;
    const lowPath = (currentPath || '/').toLowerCase();
    const isAuthRoute = !activeSlug && (
      lowPath === '/login' || lowPath.startsWith('/login/') ||
      lowPath === '/register' || lowPath.startsWith('/register/') ||
      isPlatformAdminPath
    );
    if (isAuthRoute || lowPath.endsWith('/login')) {
      void ensureGoogleIdentityClient();
    }
  }, [token, activeSlug, currentPath, isPlatformAdminPath]);

  const handleGoogleSSO = () => {
    const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || String(platformSettings?.google_client_id || '').trim() || (window as any).GOOGLE_CLIENT_ID || '580067295416-0lh89i8pug3kju8smc3vasg3g34auenb.apps.googleusercontent.com';

    if (!(window as any).google?.accounts?.oauth2) {
      void ensureGoogleIdentityClient();
    }

    // 1. Google Identity Services GSI SDK
    if ((window as any).google?.accounts?.oauth2) {
      try {
        const client = (window as any).google.accounts.oauth2.initTokenClient({
          client_id: googleClientId,
          scope: 'https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email',
          callback: async (tokenResponse: any) => {
            if (tokenResponse.access_token) {
              handleOAuthToken(tokenResponse.access_token);
            }
          }
        });
        client.requestAccessToken();
        return;
      } catch (err) {
        console.warn('GSI init error, switching to OAuth popup:', err);
      }
    }

    // 2. Real Google OAuth 2.0 Popup Window with State Nonce (RFC 6749 CSRF Prevention)
    const redirectUri = encodeURIComponent(window.location.origin);
    const scope = encodeURIComponent('email profile openid');
    const oauthState = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, '0')).join('');
    try { sessionStorage.setItem('catavor_oauth_state', oauthState); } catch {}
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${googleClientId}&redirect_uri=${redirectUri}&response_type=token&scope=${scope}&state=${oauthState}`;
    const width = 520;
    const height = 640;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;
    const popup = window.open(authUrl, 'google_oauth_popup', `width=${width},height=${height},left=${left},top=${top}`);

    if (popup) {
      const checkPopup = setInterval(() => {
        try {
          if (!popup || popup.closed) {
            clearInterval(checkPopup);
            return;
          }
          let currentHref = '';
          try { currentHref = popup.location?.href || ''; } catch { }
          if (currentHref && currentHref.includes('access_token=')) {
            const hash = popup.location.hash.substring(1);
            const params = new URLSearchParams(hash);
            const accessToken = params.get('access_token');
            const returnedState = params.get('state');
            try { popup.close(); } catch {}
            clearInterval(checkPopup);

            if (!validateStrictOAuthState(returnedState)) {
              console.error('OAuth state CSRF validation failed');
              return;
            }

            if (accessToken) {
              handleOAuthToken(accessToken);
            }
          }
        } catch { }
      }, 500);
    }
  };

  useEffect(() => {
    const validateOAuthState = (returnedState: string | null): boolean => {
      const ok = validateStrictOAuthState(returnedState);
      if (!ok) {
        console.error('OAuth state CSRF validation failed');
      }
      return ok;
    };

    const handleAuthMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'CATAVOR_GOOGLE_AUTH_CALLBACK') {
        const hash = event.data.hash ? event.data.hash.replace(/^#/, '') : '';
        const search = event.data.search ? event.data.search.replace(/^\?/, '') : '';
        const params = new URLSearchParams(hash || search);
        const accessToken = params.get('access_token');
        const state = params.get('state') || event.data.state || null;
        if (accessToken) {
          if (!validateOAuthState(state)) return;
          void latestCallbacksRef.current.handleOAuthToken(accessToken);
        }
      }
    };
    window.addEventListener('message', handleAuthMessage);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('catavor_oauth_channel');
        bc.onmessage = (event) => {
          if (event.data?.type === 'CATAVOR_GOOGLE_AUTH_CALLBACK') {
            const hash = event.data.hash ? event.data.hash.replace(/^#/, '') : '';
            const search = event.data.search ? event.data.search.replace(/^\?/, '') : '';
            const params = new URLSearchParams(hash || search);
            const accessToken = params.get('access_token');
            const state = params.get('state') || event.data.state || null;
            if (accessToken) {
              if (!validateOAuthState(state)) return;
              void latestCallbacksRef.current.handleOAuthToken(accessToken);
            }
          }
        };
      } catch { }
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'catavor_oauth_broadcast' && e.newValue) {
        purgeOAuthBroadcastStorage();
        try {
          const payload = JSON.parse(e.newValue);
          if (payload && (payload.hash || payload.search)) {
            const hash = payload.hash ? payload.hash.replace(/^#/, '') : '';
            const search = payload.search ? payload.search.replace(/^\?/, '') : '';
            const params = new URLSearchParams(hash || search);
            const accessToken = params.get('access_token');
            const state = params.get('state') || payload.state || null;
            if (accessToken) {
              if (!validateOAuthState(state)) return;
              void latestCallbacksRef.current.handleOAuthToken(accessToken);
            }
          }
        } catch { }
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('message', handleAuthMessage);
      window.removeEventListener('storage', handleStorage);
      if (bc) bc.close();
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeAuthSync((event) => {
      if (event.type === 'LOGIN_SUCCESS') {
        const storedToken = getClientSessionMarker() || (event.token ? COOKIE_SESSION_MARKER : null);
        if (storedToken) {
          if (storedToken !== token) {
            latestCallbacksRef.current.setToken(storedToken);
            const rawUser = localStorage.getItem('catavor_user');
            let parsedUser: any = null;
            try { parsedUser = rawUser ? JSON.parse(rawUser) : null; } catch { }
            if (parsedUser) latestCallbacksRef.current.setCurrentUser(parsedUser);

            const rawStores = localStorage.getItem('catavor_stores');
            if (rawStores) {
              try {
                const parsedStores = JSON.parse(rawStores);
                if (Array.isArray(parsedStores) && parsedStores.length > 0 && parsedStores[0]?.slug) {
                  latestCallbacksRef.current.setActiveSlug(parsedStores[0].slug);
                }
              } catch { }
            }
          }

          const currentP = window.location.pathname.toLowerCase();
          let parsedUser: any = null;
          try {
            const rawUser = localStorage.getItem('catavor_user');
            if (rawUser) parsedUser = JSON.parse(rawUser);
          } catch { }
          if (!parsedUser) parsedUser = currentUser;

          const isStaff = isPlatformAdmin(parsedUser);
          const isGenericAdmin = currentP === '/admin' || currentP.startsWith('/admin/');
          const isLogin = currentP === '/login' || currentP.endsWith('/login');
          const isChooser = currentP === '/catalogs' || isCatalogChooserRoute(currentP);
          const isHome = (currentP === '/' || currentP === '') && !getCustomDomainMeta().slug;

          if (isLogin || isHome || isChooser || (isGenericAdmin && !isStaff)) {
            const redirectUrl = resolveAuthenticatedRedirect(parsedUser);
            latestCallbacksRef.current.navigateTo(redirectUrl);
          }
        }
      } else if (event.type === 'STORE_CHANGED') {
        if ((event.token || hasClientSessionMarker()) && !token) {
          markClientSessionActive();
          latestCallbacksRef.current.setToken(COOKIE_SESSION_MARKER);
        }
        const rawUser = localStorage.getItem('catavor_user');
        if (rawUser) {
          try { latestCallbacksRef.current.setCurrentUser(JSON.parse(rawUser)); } catch {}
        }
        if (event.slug && event.slug !== activeSlug) {
          latestCallbacksRef.current.setActiveSlug(event.slug);
        }
      }
    });

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        const storedToken = getClientSessionMarker();
        if (storedToken && !isTokenExpired(storedToken)) {
          if (storedToken !== token) {
            latestCallbacksRef.current.setToken(COOKIE_SESSION_MARKER);
            const rawUser = localStorage.getItem('catavor_user');
            let parsedUser: any = null;
            try { parsedUser = rawUser ? JSON.parse(rawUser) : null; } catch { }
            if (parsedUser) latestCallbacksRef.current.setCurrentUser(parsedUser);

            const rawStores = localStorage.getItem('catavor_stores');
            if (rawStores) {
              try {
                const parsedStores = JSON.parse(rawStores);
                if (Array.isArray(parsedStores) && parsedStores.length > 0 && parsedStores[0]?.slug) {
                  latestCallbacksRef.current.setActiveSlug(parsedStores[0].slug);
                }
              } catch { }
            }
          }
          const currentP = window.location.pathname.toLowerCase();
          let parsedUser: any = null;
          try {
            const rawUser = localStorage.getItem('catavor_user');
            if (rawUser) parsedUser = JSON.parse(rawUser);
          } catch { }
          if (!parsedUser) parsedUser = currentUser;

          const isStaff = isPlatformAdmin(parsedUser);
          const isGenericAdmin = currentP === '/admin' || currentP.startsWith('/admin/');
          const isLogin = currentP === '/login' || currentP.endsWith('/login');
          const isChooser = currentP === '/catalogs' || isCatalogChooserRoute(currentP);
          const isHome = (currentP === '/' || currentP === '') && !getCustomDomainMeta().slug;

          if (isLogin || isHome || isChooser || (isGenericAdmin && !isStaff)) {
            const redirectUrl = resolveAuthenticatedRedirect(parsedUser);
            latestCallbacksRef.current.navigateTo(redirectUrl);
          }
        }
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      unsubscribe();
      window.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [token, currentUser, activeSlug, currentPath]);

  const isLoginRoute = currentPath === '/login' || currentPath === '/forgot-password' || currentPath === '/reset-password';

  const isCheckoutRoute = currentPath === '/checkout' || currentPath.startsWith('/checkout/');

  const isRegisterRoute = currentPath === '/register' || currentPath.startsWith('/register/');

  const isPolicyRoute =
    currentPath === '/terms' || currentPath === '/syarat-ketentuan' ||
    currentPath === '/privacy' || currentPath === '/kebijakan-privasi' ||
    currentPath === '/acceptable-use' || currentPath === '/acceptable_use' || currentPath === '/ketentuan-penggunaan' ||
    currentPath === '/prohibited' || currentPath === '/barang-terlarang' ||
    currentPath === '/policies' || currentPath === '/kebijakan' || currentPath === '/legal' ||
    currentPath === '/subscription' || currentPath === '/ketentuan-langganan' ||
    currentPath === '/transactions' || currentPath === '/pedoman-transaksi' ||
    currentPath === '/moderation' || currentPath === '/standar-moderasi';

  const isHelpRoute = currentPath === '/bantuan' || currentPath === '/help' || currentPath === '/support';

  const isAboutRoute = currentPath === '/tentang-kami' || currentPath === '/tentang' || currentPath === '/about';

  const isContactRoute = currentPath === '/kontak' || currentPath === '/contact';

  const isCatalogChooser = isCatalogChooserRoute(currentPath);

  const isStoreAdminRoute = Boolean(activeSlug) && (
    currentPath === `/${activeSlug}/admin` ||
    currentPath.startsWith(`/${activeSlug}/admin/`) ||
    currentPath === `/${activeSlug}/login` ||
    currentPath === `/login/${activeSlug}` ||
    currentPath === `/login/${activeSlug}/admin`
  );

  const merchantSlug = (() => {
    if ((currentUser as any)?.store_slug) return (currentUser as any).store_slug;
    if ((currentUser as any)?.active_store?.slug) return (currentUser as any).active_store.slug;
    if (Array.isArray((currentUser as any)?.stores) && (currentUser as any).stores[0]?.slug) {
      return (currentUser as any).stores[0].slug;
    }
    if (typeof localStorage !== 'undefined') {
      const active = localStorage.getItem('catavor_active_slug');
      if (active) return active;
      try {
        const rawStores = localStorage.getItem('catavor_stores');
        if (rawStores) {
          const parsed = JSON.parse(rawStores);
          if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.slug) {
            return parsed[0].slug;
          }
        }
      } catch { }
    }
    return activeSlug || '';
  })();

  useEffect(() => {
    if (token && currentUser && !isPlatformAdmin(currentUser) && (currentPath === '/admin' || currentPath.startsWith('/admin/'))) {
      const destination = resolveAuthenticatedRedirect(currentUser, merchantSlug);
      const destPath = destination.split('?')[0].toLowerCase();
      if (destPath !== '/admin') {
        latestCallbacksRef.current.navigateTo(destination);
      } else {
        latestCallbacksRef.current.navigateTo('/catalogs');
      }
    }
  }, [token, currentUser, currentPath, merchantSlug]);

  return {
    handleAdminLogout,
    handleGoogleSSO,
    handleLoginSubmit,
    handleLogout,
    handleLogoutRef,
    handleMFAVerified,
    handleOAuthToken,
    handleUnauthorized,
    isAboutRoute,
    isCatalogChooser,
    isCheckoutRoute,
    isContactRoute,
    isHelpRoute,
    isLoginRoute,
    isPolicyRoute,
    isRegisterRoute,
    isStoreAdminRoute,
    loginEmail,
    loginError,
    loginFieldErrors,
    loginLoading,
    loginPassword,
    loginRedirectPortal,
    merchantSlug,
    mfaChallenge,
    mfaSetupPending,
    processGoogleUserPayload,
    setLoginEmail,
    setLoginError,
    setLoginFieldErrors,
    setLoginLoading,
    setLoginPassword,
    setLoginRedirectPortal,
    setMfaChallenge,
    setMfaSetupPending,
  };
}
