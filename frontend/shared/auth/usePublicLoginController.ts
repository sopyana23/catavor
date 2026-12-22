import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  COOKIE_SESSION_MARKER,
  markClientSessionActive,
} from './cookieSession';
import {
  OAUTH_BROADCAST_STORAGE_KEY,
  persistSafeRegistrationDraft,
  validateStrictOAuthState,
} from './ephemeralRegistrationCredentials';
import { ensureGoogleIdentityClient } from './googleIdentityLoader';
import {
  appendViewQueryParam,
  filterAccessibleUserStores,
  resolveIsPasswordChangedFlag,
  resolvePostLoginDestination,
} from './publicLoginHelpers';
import {
  fetchPublicPlatformSettings,
  resolveBrandingAssetSrc,
  seedPlatformBrandingCache,
  usePlatformBranding,
} from '../branding/platformBranding';
import { hasPendingCatalogChooserNotice } from '../store/catalogLifecycleSync';
import { fetchStoreProfileDeduped } from '../store/storeProfileFetcher';
import type { PublicAuthMode } from '../storefront/publicStorefrontRoute';
import {
  focusFieldByKey,
  validateLoginFields,
  type FieldErrors,
} from '../validation/commonFormValidation';

export interface MfaChallengePending {
  challenge: string;
  email: string;
  slug: string;
}

export interface MfaSetupPending {
  setupToken: string;
  email: string;
  slug: string;
}

export interface UsePublicLoginControllerOptions {
  apiBase?: string;
  storeSlug?: string | null;
  initialAuthMode?: PublicAuthMode;
  initialRecoveryEmail?: string;
  initialRecoveryOtp?: string;
  onBroadcastLoginSuccess?: (userId: number | string) => void;
  onSaveUserSlug?: (userId: number | string, slug: string) => void;
  onGetSavedUserSlug?: (userId: number | string) => string | null;
  onClearRegistrationDrafts?: () => void;
  onApplyStoreTheme?: (theme: string) => void;
  onSwitchToFullWorkspace: () => void;
}

const DEFAULT_GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  '580067295416-0lh89i8pug3kju8smc3vasg3g34auenb.apps.googleusercontent.com';

export function usePublicLoginController(options: UsePublicLoginControllerOptions) {
  const {
    apiBase = '/api',
    storeSlug = null,
    initialAuthMode = 'login',
    initialRecoveryEmail = '',
    initialRecoveryOtp = '',
    onBroadcastLoginSuccess,
    onSaveUserSlug,
    onGetSavedUserSlug,
    onClearRegistrationDrafts,
    onApplyStoreTheme,
    onSwitchToFullWorkspace,
  } = options;

  const cleanApiBase = useMemo(() => apiBase.replace(/\/+$/, ''), [apiBase]);

  const [email, setEmail] = useState(initialRecoveryEmail || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [loginRedirectPortal, setLoginRedirectPortal] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<'email' | 'password'>>({});

  const [mfaChallenge, setMfaChallenge] = useState<MfaChallengePending | null>(null);
  const [mfaSetupPending, setMfaSetupPending] = useState<MfaSetupPending | null>(null);

  const [showForgotModal, setShowForgotModal] = useState(
    initialAuthMode === 'forgot' || initialAuthMode === 'reset',
  );
  const [forgotInitialEmail, setForgotInitialEmail] = useState(initialRecoveryEmail || '');
  const [forgotInitialOtp, setForgotInitialOtp] = useState(initialRecoveryOtp || '');
  const [forgotInitialStep, setForgotInitialStep] = useState<1 | 2>(
    initialAuthMode === 'reset' && (initialRecoveryEmail || '').includes('@') ? 2 : 1,
  );

  const [platformSettings, setPlatformSettings] = useState<Record<string, any>>({});
  const [storeProfile, setStoreProfile] = useState<{ slug: string; data: Record<string, any> } | null>(null);
  const storeInfo = storeProfile && storeProfile.slug === storeSlug ? storeProfile.data : null;

  const platformBranding = usePlatformBranding({
    syncHead: true,
    isStorefront: Boolean(storeSlug),
    initialSettings: platformSettings,
  });
  const dynamicPlatformLightLogo = useMemo(
    () => resolveBrandingAssetSrc(platformBranding, 'light'),
    [platformBranding],
  );

  // Background non-blocking hydration of platform settings (logos + google_client_id)
  useEffect(() => {
    let cancelled = false;
    void fetchPublicPlatformSettings(false)
      .then((data) => {
        if (cancelled || !data) return;
        setPlatformSettings(data);
        seedPlatformBrandingCache(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Background non-blocking store profile hydration ONLY for /:slug/login
  useEffect(() => {
    if (!storeSlug) return;
    let cancelled = false;
    void fetchStoreProfileDeduped(storeSlug, null, false, { scope: 'public' }).then((data) => {
      if (cancelled || !data) return;
      setStoreProfile({ slug: storeSlug, data });
      if (data.store_theme && onApplyStoreTheme) {
        onApplyStoreTheme(String(data.store_theme));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [storeSlug, onApplyStoreTheme]);

  // Gentle idle prefetch of Google GSI client (only after initial paint settles)
  useEffect(() => {
    const w = window as any;
    const warmGsi = () => {
      void ensureGoogleIdentityClient({ timeoutMs: 2500 });
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(warmGsi, { timeout: 2000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(warmGsi, 350);
    return () => window.clearTimeout(timer);
  }, []);

  const navigateWithWorkspace = useCallback(
    (rawDestination: string) => {
      const search = typeof window !== 'undefined' ? window.location.search : '';
      const targetUrl = appendViewQueryParam(rawDestination, search);
      if (typeof window !== 'undefined') {
        window.history.pushState({}, '', targetUrl);
      }
      onSwitchToFullWorkspace();
    },
    [onSwitchToFullWorkspace],
  );

  const finalizeAuthenticatedSession = useCallback(
    (data: any) => {
      const user = data?.user || null;
      const availableStores = filterAccessibleUserStores(data?.stores);
      try {
        localStorage.setItem('catavor_user', JSON.stringify(user || {}));
        localStorage.setItem('catavor_stores', JSON.stringify(availableStores));
        localStorage.setItem(
          'catavor_password_changed',
          resolveIsPasswordChangedFlag(data) ? 'true' : 'false',
        );
      } catch {}

      const activeSessionSlug = (() => {
        try {
          return sessionStorage.getItem('catavor_active_slug_selected');
        } catch {
          return null;
        }
      })();
      const rememberedSlug =
        user?.id && onGetSavedUserSlug ? onGetSavedUserSlug(user.id) : null;

      const { destination, selectedSlug } = resolvePostLoginDestination({
        user,
        stores: availableStores,
        requestedSlug: storeSlug,
        rememberedSlug,
        activeSessionSlug,
        search: typeof window !== 'undefined' ? window.location.search : '',
        hasPendingChooserNotice: hasPendingCatalogChooserNotice(),
      });

      try {
        if (selectedSlug) {
          localStorage.setItem('catavor_active_slug', selectedSlug);
          sessionStorage.setItem('catavor_active_slug_selected', selectedSlug);
          if (user?.id && onSaveUserSlug) {
            onSaveUserSlug(user.id, selectedSlug);
          }
        } else {
          localStorage.removeItem('catavor_active_slug');
          sessionStorage.removeItem('catavor_active_slug_selected');
        }
      } catch {}

      markClientSessionActive();
      onClearRegistrationDrafts?.();
      if (data?.active_store?.store_theme && onApplyStoreTheme) {
        onApplyStoreTheme(String(data.active_store.store_theme));
      } else if (user?.store_theme && onApplyStoreTheme) {
        onApplyStoreTheme(String(user.store_theme));
      }
      if (user?.id && onBroadcastLoginSuccess) {
        onBroadcastLoginSuccess(user.id);
      }
      setEmail('');
      setPassword('');
      navigateWithWorkspace(destination);
    },
    [
      navigateWithWorkspace,
      onApplyStoreTheme,
      onBroadcastLoginSuccess,
      onClearRegistrationDrafts,
      onGetSavedUserSlug,
      onSaveUserSlug,
      storeSlug,
    ],
  );

  const handleLoginSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setLoginError(null);
      setLoginNotice(null);
      setLoginRedirectPortal(null);

      const validation = validateLoginFields({ email, password });
      if (!validation.valid) {
        setFieldErrors(validation.errors);
        if (validation.firstErrorKey) {
          focusFieldByKey(`login_${validation.firstErrorKey}`, document);
        }
        return;
      }

      setFieldErrors({});
      setLoginLoading(true);
      try {
        const res = await fetch(`${cleanApiBase}/login`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Auth-Portal': 'merchant',
            ...(storeSlug ? { 'X-Store-Slug': storeSlug } : {}),
          },
          body: JSON.stringify({
            email,
            password,
            portal: 'merchant',
            store_slug: storeSlug || '',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.success && data?.mfa_required) {
          setMfaChallenge({
            challenge: data.challenge,
            email,
            slug: storeSlug || '',
          });
          return;
        }
        if (
          res.ok &&
          data?.success &&
          (data?.mfa_setup_required || data?.requires_2fa_setup) &&
          data?.setup_token
        ) {
          setMfaSetupPending({
            setupToken: data.setup_token,
            email,
            slug: storeSlug || '',
          });
          return;
        }
        if (res.ok && data?.success && data?.user) {
          finalizeAuthenticatedSession(data);
          return;
        }
        setLoginError(data?.message || 'Email atau password tidak sesuai.');
        setLoginRedirectPortal(data?.redirect_portal || null);
      } catch {
        setLoginError('Gagal menghubungi server. Periksa koneksi internet Anda.');
      } finally {
        setLoginLoading(false);
      }
    },
    [cleanApiBase, email, finalizeAuthenticatedSession, password, storeSlug],
  );

  const processGoogleUserPayload = useCallback(
    async (googleUser: {
      email?: string;
      name?: string;
      google_id?: string;
      avatar?: string;
      token?: string;
      credential?: string;
    }) => {
      setLoginLoading(true);
      setLoginError(null);
      setLoginNotice(null);
      setLoginRedirectPortal(null);
      try {
        const res = await fetch(`${cleanApiBase}/auth/google`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Auth-Portal': 'merchant',
            ...(storeSlug ? { 'X-Store-Slug': storeSlug } : {}),
          },
          body: JSON.stringify({
            email: googleUser.email || '',
            name: googleUser.name || '',
            google_id: googleUser.google_id || '',
            avatar: googleUser.avatar || '',
            token: googleUser.token || '',
            credential: googleUser.credential || '',
            portal: 'merchant',
            store_slug: storeSlug || '',
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.success) {
          setLoginError(data?.message || 'Gagal otentikasi Google SSO.');
          setLoginRedirectPortal(data?.redirect_portal || null);
          return;
        }
        if (data.mfa_required && data.challenge) {
          setMfaChallenge({
            challenge: data.challenge,
            email: data.user?.email || googleUser.email || 'akun Anda',
            slug: storeSlug || '',
          });
          return;
        }
        if ((data.mfa_setup_required || data.requires_2fa_setup) && data.setup_token) {
          setMfaSetupPending({
            setupToken: data.setup_token,
            email: data.user?.email || googleUser.email || 'staf pengelola',
            slug: storeSlug || '',
          });
          return;
        }
        if (data.requires_store_info || data.is_new_user || !data.user) {
          persistSafeRegistrationDraft({
            name: data.google_data?.name || googleUser.name || 'Pemilik Toko',
            email: (data.google_data?.email || googleUser.email || '').toLowerCase().trim(),
            password: '',
            google_id: data.google_data?.google_id || googleUser.google_id || '',
            google_registration_token:
              data.google_registration_token || data.google_data?.google_registration_token || '',
            avatar: data.google_data?.avatar || googleUser.avatar || '',
            store_name: '',
            store_slug: '',
            whatsapp_number: '',
          });
          navigateWithWorkspace('/register/step-2');
          return;
        }
        finalizeAuthenticatedSession(data);
      } catch {
        setLoginError('Terjadi kesalahan saat otentikasi Google SSO.');
      } finally {
        setLoginLoading(false);
      }
    },
    [cleanApiBase, finalizeAuthenticatedSession, navigateWithWorkspace, storeSlug],
  );

  const handleOAuthAccessToken = useCallback(
    async (accessToken: string) => {
      try {
        const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (userInfoRes.ok) {
          const g = await userInfoRes.json();
          if (g?.email) {
            await processGoogleUserPayload({
              email: g.email,
              name: g.name,
              google_id: g.sub,
              avatar: g.picture,
              token: accessToken,
            });
            return;
          }
        }
      } catch {}
      await processGoogleUserPayload({
        email: '',
        name: '',
        google_id: '',
        token: accessToken,
      });
    },
    [processGoogleUserPayload],
  );

  const latestOAuthRef = useRef(handleOAuthAccessToken);
  useEffect(() => {
    latestOAuthRef.current = handleOAuthAccessToken;
  }, [handleOAuthAccessToken]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type !== 'CATAVOR_GOOGLE_AUTH_CALLBACK') return;
      const hash = String(event.data.hash || '').replace(/^#/, '');
      const search = String(event.data.search || '').replace(/^\?/, '');
      const params = new URLSearchParams(hash || search);
      const accessToken = params.get('access_token');
      const state = params.get('state') || event.data.state || null;
      if (accessToken && validateStrictOAuthState(state)) {
        void latestOAuthRef.current(accessToken);
      }
    };
    window.addEventListener('message', onMessage);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('catavor_oauth_channel');
        bc.onmessage = (event) => {
          if (event.data?.type !== 'CATAVOR_GOOGLE_AUTH_CALLBACK') return;
          const hash = String(event.data.hash || '').replace(/^#/, '');
          const search = String(event.data.search || '').replace(/^\?/, '');
          const params = new URLSearchParams(hash || search);
          const accessToken = params.get('access_token');
          const state = params.get('state') || event.data.state || null;
          if (accessToken && validateStrictOAuthState(state)) {
            void latestOAuthRef.current(accessToken);
          }
        };
      } catch {}
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key !== OAUTH_BROADCAST_STORAGE_KEY || !e.newValue) return;
      try {
        const data = JSON.parse(e.newValue);
        const hash = String(data?.hash || '').replace(/^#/, '');
        const search = String(data?.search || '').replace(/^\?/, '');
        const params = new URLSearchParams(hash || search);
        const accessToken = params.get('access_token');
        const state = params.get('state') || data?.state || null;
        if (accessToken && validateStrictOAuthState(state)) {
          localStorage.removeItem(OAUTH_BROADCAST_STORAGE_KEY);
          void latestOAuthRef.current(accessToken);
        }
      } catch {}
    };
    window.addEventListener('storage', onStorage);

    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('storage', onStorage);
      try {
        bc?.close();
      } catch {}
    };
  }, []);

  const handleGoogleSSO = useCallback(() => {
    const googleClientId =
      String(platformSettings?.google_client_id || '').trim() ||
      (window as any).GOOGLE_CLIENT_ID ||
      DEFAULT_GOOGLE_CLIENT_ID;

    if (!(window as any).google?.accounts?.oauth2) {
      void ensureGoogleIdentityClient();
    }

    if ((window as any).google?.accounts?.oauth2) {
      try {
        const client = (window as any).google.accounts.oauth2.initTokenClient({
          client_id: googleClientId,
          scope:
            'https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email',
          callback: (tokenResponse: any) => {
            if (tokenResponse?.access_token) {
              void handleOAuthAccessToken(tokenResponse.access_token);
            }
          },
        });
        client.requestAccessToken();
        return;
      } catch {}
    }

    const redirectUri = encodeURIComponent(window.location.origin);
    const scope = encodeURIComponent('email profile openid');
    const oauthState = Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    try {
      sessionStorage.setItem('catavor_oauth_state', oauthState);
    } catch {}
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${googleClientId}&redirect_uri=${redirectUri}&response_type=token&scope=${scope}&state=${oauthState}`;
    const width = 520;
    const height = 640;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;
    const popup = window.open(
      authUrl,
      'google_oauth_popup',
      `width=${width},height=${height},left=${left},top=${top}`,
    );
    if (!popup) {
      setLoginError('Popup diblokir oleh browser Anda. Izinkan popup untuk login dengan Google.');
      return;
    }
    const timer = window.setInterval(() => {
      try {
        if (!popup || popup.closed) {
          window.clearInterval(timer);
          return;
        }
        let href = '';
        try {
          href = popup.location?.href || '';
        } catch {}
        if (href && href.includes('access_token=')) {
          const hash = popup.location.hash.substring(1);
          const params = new URLSearchParams(hash);
          const accessToken = params.get('access_token');
          const returnedState = params.get('state');
          try {
            popup.close();
          } catch {}
          window.clearInterval(timer);
          if (accessToken && validateStrictOAuthState(returnedState)) {
            void handleOAuthAccessToken(accessToken);
          }
        }
      } catch {}
    }, 500);
  }, [handleOAuthAccessToken, platformSettings?.google_client_id]);

  const openForgotPasswordModal = useCallback(
    (prefillEmail?: string) => {
      const targetEmail = (prefillEmail ?? email).trim();
      setForgotInitialEmail(targetEmail);
      setForgotInitialOtp('');
      setForgotInitialStep(1);
      setShowForgotModal(true);
    },
    [email],
  );

  const handleResetPasswordSuccess = useCallback(
    (res: {
      email: string;
      newPassword: string;
      authenticated?: boolean;
      mfaRequired: boolean;
      mfaSetupRequired: boolean;
    }) => {
      setEmail(res.email);
      setPassword(res.newPassword);
      setLoginError(null);
      if (res.authenticated && !res.mfaRequired && !res.mfaSetupRequired) {
        markClientSessionActive();
        try {
          if (COOKIE_SESSION_MARKER && storeSlug) {
            localStorage.setItem('catavor_active_slug', storeSlug);
            sessionStorage.setItem('catavor_active_slug_selected', storeSlug);
          }
        } catch {}
        navigateWithWorkspace(storeSlug ? `/${storeSlug}/admin` : '/catalogs');
        return;
      }
      setLoginNotice('Kata sandi berhasil diperbarui! Silakan masuk menggunakan kata sandi baru Anda.');
    },
    [navigateWithWorkspace, storeSlug],
  );

  return {
    cleanApiBase,
    email,
    setEmail,
    password,
    setPassword,
    showPassword,
    setShowPassword,
    loginLoading,
    loginError,
    setLoginError,
    loginNotice,
    setLoginNotice,
    loginRedirectPortal,
    setLoginRedirectPortal,
    fieldErrors,
    setFieldErrors,
    mfaChallenge,
    setMfaChallenge,
    mfaSetupPending,
    setMfaSetupPending,
    showForgotModal,
    setShowForgotModal,
    forgotInitialEmail,
    forgotInitialOtp,
    forgotInitialStep,
    platformBranding,
    dynamicPlatformLightLogo,
    storeInfo,
    handleLoginSubmit,
    handleGoogleSSO,
    openForgotPasswordModal,
    handleResetPasswordSuccess,
    finalizeAuthenticatedSession,
    navigateWithWorkspace,
  };
}
