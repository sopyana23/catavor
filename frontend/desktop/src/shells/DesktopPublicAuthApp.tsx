import React, { lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Ban,
  CheckCircle2,
  Eye,
  EyeOff,
  Home,
  Lock,
  ShieldCheck,
  Store,
} from 'lucide-react';
import '../styles/publicLanding.css';
import { COOKIE_SESSION_MARKER } from '../../../shared/auth/cookieSession';
import { CatalogFieldError } from '../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../shared/catalog/catalogFieldValidationStyles';
import {
  MerchantBannedExplanationModal,
  type BannedStoreSummary,
} from '../../../shared/compliance/MerchantComplianceComponents';
import { focusFieldByKey, validateLoginFields } from '../../../shared/validation/commonFormValidation';
import { buildPublicStorePath } from '../../../shared/custom-domain/hostContext';
import type { PublicStorefrontRouteMatch } from '../../../shared/storefront/publicStorefrontRoute';
import { usePublicLoginController } from '../../../shared/auth/usePublicLoginController';
import {
  readCachedPublicStoreLogo,
  readCachedPublicStoreTheme,
  readCachedPublicStoreTitle,
  sanitizeGateLogoUrl,
} from '../../../shared/theme/loadingGateTheme';
import { applyPublicStoreTheme } from '../../../shared/theme/merchantAdminTheme';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { broadcastAuthEvent, clearRegistrationDrafts, getSavedUserSlug, saveUserActiveSlug } from '../utils/authSync';
import { useModalBackHandler } from '../utils/navigation';

const SharedForgotPasswordModal = lazy(() =>
  import('../../../shared/auth/SharedForgotPasswordModal').then((m) => ({
    default: m.SharedForgotPasswordModal,
  })),
);
const MFAChallengeView = lazy(() =>
  import('../components/MFAChallengeView').then((m) => ({ default: m.MFAChallengeView })),
);
const MFAOnboardingModal = lazy(() =>
  import('../components/MFAOnboardingModal').then((m) => ({ default: m.MFAOnboardingModal })),
);

export interface DesktopPublicAuthAppProps {
  initialRoute: PublicStorefrontRouteMatch;
  onSwitchToFullWorkspace: () => void;
  onNavigateInApp: (targetPath: string) => void;
}

const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

export const DesktopPublicAuthApp: React.FC<DesktopPublicAuthAppProps> = ({
  initialRoute,
  onSwitchToFullWorkspace,
  onNavigateInApp,
}) => {
  const storeSlug = initialRoute.slug || null;
  const isStoreScoped = Boolean(storeSlug);

  useLayoutEffect(() => {
    if (isStoreScoped && storeSlug) {
      applyPublicStoreTheme(readCachedPublicStoreTheme(storeSlug) || 'navy');
    } else {
      document.documentElement.setAttribute('data-theme', 'navy');
      document.body.setAttribute('data-theme', 'navy');
    }
  }, [isStoreScoped, storeSlug]);

  const handleBroadcastLoginSuccess = useCallback((userId: number | string) => {
    broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId, token: COOKIE_SESSION_MARKER });
  }, []);

  const auth = usePublicLoginController({
    apiBase: API_BASE,
    storeSlug,
    initialAuthMode: initialRoute.authMode,
    initialRecoveryEmail: initialRoute.initialRecoveryEmail,
    initialRecoveryOtp: initialRoute.initialRecoveryOtp,
    onBroadcastLoginSuccess: handleBroadcastLoginSuccess,
    onSaveUserSlug: saveUserActiveSlug,
    onGetSavedUserSlug: getSavedUserSlug,
    onClearRegistrationDrafts: clearRegistrationDrafts,
    onApplyStoreTheme: applyPublicStoreTheme,
    onSwitchToFullWorkspace,
  });

  const [loginBannedStores, setLoginBannedStores] = useState<BannedStoreSummary[]>([]);
  const [activeBannedModalStore, setActiveBannedModalStore] = useState<BannedStoreSummary | null>(null);
  const [submittingManualLogin, setSubmittingManualLogin] = useState(false);

  // Capture 403 ACCOUNT_BANNED / ALL_STORES_BANNED banned_stores payload from Google SSO too while mounted
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.fetch !== 'function') return;
    const origFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const res = await origFetch(input, init);
      try {
        const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        if (res.status === 403 && urlStr.includes('/auth/google')) {
          const cloned = res.clone();
          const data = await cloned.json().catch(() => null);
          if (
            data &&
            (data.code === 'ACCOUNT_BANNED' || data.code === 'ALL_STORES_BANNED') &&
            Array.isArray(data.banned_stores) &&
            data.banned_stores.length > 0
          ) {
            setLoginBannedStores(data.banned_stores);
          }
        }
      } catch {
        // non-blocking
      }
      return res;
    };
    return () => {
      window.fetch = origFetch;
    };
  }, []);

  const handleManualLoginSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      auth.setLoginError(null);
      auth.setLoginNotice(null);
      auth.setLoginRedirectPortal(null);
      setLoginBannedStores([]);

      const validation = validateLoginFields({ email: auth.email, password: auth.password });
      if (!validation.valid) {
        auth.setFieldErrors(validation.errors);
        if (validation.firstErrorKey) {
          focusFieldByKey(`login_${validation.firstErrorKey}`, document);
        }
        return;
      }

      auth.setFieldErrors({});
      setSubmittingManualLogin(true);
      try {
        const res = await fetch(`${API_BASE}/login`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Auth-Portal': 'merchant',
            ...(storeSlug ? { 'X-Store-Slug': storeSlug } : {}),
          },
          body: JSON.stringify({
            email: auth.email,
            password: auth.password,
            portal: 'merchant',
            store_slug: storeSlug || '',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.success && data?.mfa_required) {
          auth.setMfaChallenge({
            challenge: data.challenge,
            email: auth.email,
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
          auth.setMfaSetupPending({
            setupToken: data.setup_token,
            email: auth.email,
            slug: storeSlug || '',
          });
          return;
        }
        if (res.ok && data?.success && data?.user) {
          if (Array.isArray(data?.banned_stores)) {
            try {
              localStorage.setItem('catavor_banned_stores', JSON.stringify(data.banned_stores));
            } catch {}
          }
          if (typeof data?.can_create_store === 'boolean') {
            try {
              localStorage.setItem('catavor_can_create_store', data.can_create_store ? 'true' : 'false');
            } catch {}
          }
          auth.finalizeAuthenticatedSession(data);
          return;
        }
        if (
          res.status === 403 &&
          (data?.code === 'ACCOUNT_BANNED' || data?.code === 'ALL_STORES_BANNED') &&
          Array.isArray(data?.banned_stores) &&
          data.banned_stores.length > 0
        ) {
          setLoginBannedStores(data.banned_stores);
        }
        auth.setLoginError(data?.message || 'Email atau password tidak sesuai.');
        auth.setLoginRedirectPortal(data?.redirect_portal || null);
      } catch {
        auth.setLoginError('Gagal menghubungi server. Periksa koneksi internet Anda.');
      } finally {
        setSubmittingManualLogin(false);
      }
    },
    [auth, storeSlug],
  );

  const isAuthSubmitting = auth.loginLoading || submittingManualLogin;

  useModalBackHandler({
    isOpen: auth.showForgotModal,
    onClose: () => auth.setShowForgotModal(false),
    modalId: 'desktop_public_auth_forgot_password',
  });

  // Defer workspace prewarming until form interaction or 6s idle so cold /login stays lean
  const warmedWorkspaceRef = useRef(false);
  const warmWorkspaceOnce = useCallback(() => {
    if (warmedWorkspaceRef.current) return;
    warmedWorkspaceRef.current = true;
    void import('./DesktopFullWorkspaceApp');
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(warmWorkspaceOnce, 6000);
    return () => window.clearTimeout(timer);
  }, [warmWorkspaceOnce]);

  const storeTitle =
    String(auth.storeInfo?.store_title || auth.storeInfo?.title || '').trim() ||
    readCachedPublicStoreTitle(storeSlug) ||
    storeSlug ||
    'bisnis Anda';
  const rawStoreLogo =
    auth.storeInfo?.store_logo_url ||
    auth.storeInfo?.logo_url ||
    readCachedPublicStoreLogo(storeSlug) ||
    '';
  const resolvedStoreLogo = sanitizeGateLogoUrl(rawStoreLogo) || '';

  return (
    <ErrorBoundary sectionName="Halaman Masuk">
      <div
        className={isStoreScoped ? undefined : 'portal-container'}
        onFocusCapture={warmWorkspaceOnce}
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: isStoreScoped ? '2rem' : '3rem 1.5rem',
          backgroundColor: isStoreScoped ? 'var(--bg-deep)' : '#f8fafc',
          color: isStoreScoped ? 'var(--text-primary)' : '#0f172a',
          fontFamily: "'Plus Jakarta Sans', sans-serif",
          boxSizing: 'border-box',
        }}
      >
        <div
          className="animate-fade-in"
          style={{
            width: '100%',
            maxWidth: '420px',
            padding: '2.5rem 2.25rem',
            borderRadius: '1.25rem',
            backgroundColor: isStoreScoped ? 'var(--bg-card)' : '#ffffff',
            border: isStoreScoped ? '1px solid var(--border-light)' : '1px solid #e2e8f0',
            boxShadow: isStoreScoped
              ? 'var(--shadow-premium)'
              : '0 20px 45px -10px rgba(15, 23, 42, 0.1), 0 0 1px rgba(15, 23, 42, 0.08)',
            boxSizing: 'border-box',
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
            {isStoreScoped ? (
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '1rem',
                  backgroundColor: 'var(--primary-glow)',
                  border: '1.5px solid var(--border-light)',
                  color: 'var(--primary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 0.85rem auto',
                  overflow: 'hidden',
                }}
              >
                {resolvedStoreLogo ? (
                  <img
                    src={resolvedStoreLogo}
                    alt={storeTitle}
                    width={56}
                    height={56}
                    decoding="async"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <Store size={28} />
                )}
              </div>
            ) : auth.dynamicPlatformLightLogo ? (
              <img
                src={auth.dynamicPlatformLightLogo}
                alt={auth.platformBranding.siteTitle || 'Catavor'}
                width={200}
                height={46}
                decoding="async"
                style={{
                  height: '46px',
                  width: 'auto',
                  maxWidth: '200px',
                  objectFit: 'contain',
                  display: 'block',
                  margin: '0 auto 0.85rem auto',
                }}
              />
            ) : (
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  background: '#eff6ff',
                  color: '#2563eb',
                  border: '1px solid #dbeafe',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 0.85rem auto',
                  boxShadow: '0 4px 12px rgba(37, 99, 235, 0.1)',
                }}
              >
                <Lock size={22} />
              </div>
            )}

            <h1
              style={{
                fontSize: isStoreScoped ? '1.35rem' : '1.45rem',
                fontWeight: 800,
                color: isStoreScoped ? 'var(--text-primary)' : '#0f172a',
                margin: '0 0 0.35rem 0',
                letterSpacing: '-0.02em',
              }}
            >
              {isStoreScoped ? 'Login Administrator' : 'Masuk Administrator'}
            </h1>
            <p
              style={{
                color: isStoreScoped ? 'var(--text-secondary)' : '#64748b',
                fontSize: '0.82rem',
                margin: 0,
                lineHeight: 1.45,
              }}
            >
              {isStoreScoped
                ? `Kelola etalase katalog & pesanan "${storeTitle}"`
                : 'Kelola profil katalog & pesanan bisnis Anda'}
            </p>
            {isStoreScoped && (
              <div style={{ marginTop: '0.65rem' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.2rem 0.65rem',
                    borderRadius: '999px',
                    backgroundColor: 'var(--primary-glow)',
                    color: 'var(--primary-strong, var(--primary))',
                    border: '1px solid var(--border-light)',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                  }}
                >
                  <ShieldCheck size={13} />
                  <span>Panel Pengelola Toko</span>
                </span>
              </div>
            )}
          </div>

          {auth.loginNotice && (
            <div
              role="status"
              style={{
                background: '#ecfdf5',
                border: '1px solid #a7f3d0',
                color: '#065f46',
                padding: '0.75rem 0.9rem',
                borderRadius: '0.75rem',
                fontSize: '0.8rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                marginBottom: '1.15rem',
                fontWeight: 600,
              }}
            >
              <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
              <span>{auth.loginNotice}</span>
            </div>
          )}

          {auth.loginError && (
            <div
              role="alert"
              style={{
                background: isStoreScoped ? 'rgba(239, 68, 68, 0.12)' : '#fef2f2',
                border: isStoreScoped ? '1px solid rgba(239, 68, 68, 0.35)' : '1px solid #fecaca',
                color: isStoreScoped ? 'var(--status-danger-text, #b91c1c)' : '#b91c1c',
                padding: '0.75rem 0.9rem',
                borderRadius: '0.75rem',
                fontSize: '0.8rem',
                marginBottom: '1.25rem',
                fontWeight: 600,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{auth.loginError}</span>
              </div>
              {loginBannedStores.length > 0 && (
                <div style={{ marginTop: '0.75rem', paddingTop: '0.7rem', borderTop: '1px dashed rgba(239, 68, 68, 0.35)', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, opacity: 0.9 }}>
                    Lihat nomor kasus, alasan resmi, dan jalur keberatan:
                  </div>
                  {loginBannedStores.map((bs) => (
                    <button
                      key={`login-banned-${bs.id}-${bs.slug}`}
                      type="button"
                      onClick={() => setActiveBannedModalStore(bs)}
                      style={{
                        width: '100%',
                        padding: '0.55rem 0.8rem',
                        borderRadius: '0.55rem',
                        backgroundColor: '#b91c1c',
                        color: '#ffffff',
                        border: 'none',
                        fontWeight: 700,
                        fontSize: '0.76rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.45rem',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                        <Ban size={14} style={{ flexShrink: 0 }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {bs.store_title || bs.slug} (@{bs.slug}){bs.case_number ? ` • #${bs.case_number}` : ''}
                        </span>
                      </span>
                      <ArrowRight size={14} style={{ flexShrink: 0 }} />
                    </button>
                  ))}
                </div>
              )}
              {auth.loginRedirectPortal && (
                <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px dashed rgba(239, 68, 68, 0.3)' }}>
                  <button
                    type="button"
                    onClick={() => onNavigateInApp(auth.loginRedirectPortal!)}
                    style={{
                      width: '100%',
                      padding: '0.55rem 0.85rem',
                      borderRadius: '0.5rem',
                      backgroundColor: '#b91c1c',
                      color: '#ffffff',
                      border: 'none',
                      fontWeight: 700,
                      fontSize: '0.78rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.4rem',
                      cursor: 'pointer',
                    }}
                  >
                    <span>
                      {auth.loginRedirectPortal === '/admin'
                        ? 'Buka Portal Konsol Pengelola (/admin)'
                        : 'Buka Portal Merchant (/login)'}
                    </span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setLoginBannedStores([]);
              auth.handleGoogleSSO();
            }}
            disabled={isAuthSubmitting}
            style={{
              width: '100%',
              padding: '0.75rem 1rem',
              borderRadius: '0.75rem',
              backgroundColor: isStoreScoped ? 'var(--bg-deep)' : '#ffffff',
              border: isStoreScoped ? '1.5px solid var(--border-light)' : '1.5px solid #cbd5e1',
              color: isStoreScoped ? 'var(--text-primary)' : '#1e293b',
              fontSize: '0.86rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.65rem',
              marginBottom: '1.25rem',
              cursor: isAuthSubmitting ? 'not-allowed' : 'pointer',
              boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
              transition: 'all 0.15s ease',
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            <span>Masuk dengan Google</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', margin: '1.25rem 0', gap: '0.75rem' }}>
            <div style={{ flex: 1, height: '1px', backgroundColor: isStoreScoped ? 'var(--border-light)' : '#e2e8f0' }} />
            <span style={{ fontSize: '0.68rem', color: isStoreScoped ? 'var(--text-muted)' : '#64748b', fontWeight: 800, letterSpacing: '0.06em' }}>
              ATAU MASUK MANUAL
            </span>
            <div style={{ flex: 1, height: '1px', backgroundColor: isStoreScoped ? 'var(--border-light)' : '#e2e8f0' }} />
          </div>

          <form noValidate onSubmit={handleManualLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div data-field-key="login_email">
              <label
                htmlFor="desktop-portal-login-email"
                style={{
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  color: isStoreScoped ? 'var(--text-primary)' : '#1e293b',
                  marginBottom: '0.4rem',
                  display: 'block',
                }}
              >
                Email Administrator
              </label>
              <input
                id="desktop-portal-login-email"
                type="email"
                autoComplete="email"
                placeholder="nama@email.com"
                value={auth.email}
                onChange={(e) => {
                  auth.setEmail(e.target.value);
                  if (auth.fieldErrors.email) {
                    auth.setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
                style={{
                  width: '100%',
                  padding: '0.75rem 0.9rem',
                  borderRadius: '0.75rem',
                  border: isStoreScoped ? '1.5px solid var(--border-light)' : '1.5px solid #cbd5e1',
                  backgroundColor: isStoreScoped ? 'var(--bg-deep)' : '#ffffff',
                  color: isStoreScoped ? 'var(--text-primary)' : '#0f172a',
                  fontSize: '0.88rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                  ...catalogInvalidInputStyle(auth.fieldErrors.email),
                }}
              />
              <CatalogFieldError message={auth.fieldErrors.email} />
            </div>

            <div data-field-key="login_password">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <label
                  htmlFor="desktop-portal-login-password"
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color: isStoreScoped ? 'var(--text-primary)' : '#1e293b',
                    margin: 0,
                  }}
                >
                  Kata Sandi
                </label>
                <button
                  type="button"
                  onClick={() => auth.openForgotPasswordModal(auth.email)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: isStoreScoped ? 'var(--primary-strong, var(--primary))' : '#1d4ed8',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  Lupa Kata Sandi?
                </button>
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  id="desktop-portal-login-password"
                  type={auth.showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi..."
                  value={auth.password}
                  onChange={(e) => {
                    auth.setPassword(e.target.value);
                    if (auth.fieldErrors.password) {
                      auth.setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
                  style={{
                    width: '100%',
                    padding: '0.75rem 2.75rem 0.75rem 0.9rem',
                    borderRadius: '0.75rem',
                    border: isStoreScoped ? '1.5px solid var(--border-light)' : '1.5px solid #cbd5e1',
                    backgroundColor: isStoreScoped ? 'var(--bg-deep)' : '#ffffff',
                    color: isStoreScoped ? 'var(--text-primary)' : '#0f172a',
                    fontSize: '0.88rem',
                    outline: 'none',
                    boxSizing: 'border-box',
                    ...catalogInvalidInputStyle(auth.fieldErrors.password),
                  }}
                />
                <button
                  type="button"
                  onClick={() => auth.setShowPassword((prev) => !prev)}
                  aria-label={auth.showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  title={auth.showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  style={{
                    position: 'absolute',
                    right: '0.35rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: '36px',
                    height: '36px',
                    background: 'none',
                    border: 'none',
                    color: isStoreScoped ? 'var(--text-muted)' : '#475569',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 0,
                  }}
                >
                  {auth.showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <CatalogFieldError message={auth.fieldErrors.password} />
            </div>

            <button
              type="submit"
              disabled={isAuthSubmitting}
              style={{
                width: '100%',
                padding: '0.85rem',
                borderRadius: '0.75rem',
                backgroundColor: isStoreScoped ? 'var(--primary)' : '#2563eb',
                color: isStoreScoped ? 'var(--on-primary, #ffffff)' : '#ffffff',
                fontWeight: 800,
                fontSize: '0.88rem',
                border: 'none',
                cursor: isAuthSubmitting ? 'not-allowed' : 'pointer',
                boxShadow: isStoreScoped
                  ? '0 4px 14px var(--primary-glow)'
                  : '0 4px 14px rgba(37, 99, 235, 0.3)',
                transition: 'all 0.15s ease',
              }}
            >
              {isAuthSubmitting ? 'Memproses...' : 'Masuk Dashboard'}
            </button>

            <button
              type="button"
              onClick={() =>
                onNavigateInApp(storeSlug ? buildPublicStorePath(storeSlug) : '/')
              }
              style={{
                width: '100%',
                padding: '0.75rem',
                fontWeight: 700,
                fontSize: '0.82rem',
                borderRadius: '0.75rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                backgroundColor: isStoreScoped ? 'transparent' : '#ffffff',
                border: isStoreScoped ? '1px solid var(--border-light)' : '1.5px solid #cbd5e1',
                color: isStoreScoped ? 'var(--text-muted)' : '#475569',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              {isStoreScoped ? <ArrowLeft size={16} /> : <Home size={16} />}
              <span>
                {isStoreScoped ? `Kembali ke Katalog Publik (${storeSlug})` : 'Kembali ke Halaman Utama'}
              </span>
            </button>
          </form>

          {!isStoreScoped && (
            <div style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.82rem', color: '#475569' }}>
              Belum punya akun katalog?{' '}
              <button
                type="button"
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: '#1d4ed8',
                  cursor: 'pointer',
                  fontWeight: 800,
                  fontSize: 'inherit',
                }}
                onClick={() => onNavigateInApp('/register')}
              >
                Daftar Baru
              </button>
            </div>
          )}
        </div>
      </div>

      {auth.showForgotModal && (
        <React.Suspense fallback={null}>
          <SharedForgotPasswordModal
            isOpen={auth.showForgotModal}
            onClose={() => auth.setShowForgotModal(false)}
            apiBase={API_BASE}
            device="desktop"
            initialEmail={auth.forgotInitialEmail}
            initialOtp={auth.forgotInitialOtp}
            initialStep={auth.forgotInitialStep}
            onResetSuccess={auth.handleResetPasswordSuccess}
          />
        </React.Suspense>
      )}

      {auth.mfaChallenge && (
        <React.Suspense fallback={null}>
          <MFAChallengeView
            challenge={auth.mfaChallenge.challenge}
            email={auth.mfaChallenge.email}
            apiBase={API_BASE}
            onCancel={() => auth.setMfaChallenge(null)}
            onVerified={(verifiedData) => {
              auth.setMfaChallenge(null);
              auth.finalizeAuthenticatedSession(verifiedData);
            }}
          />
        </React.Suspense>
      )}

      {auth.mfaSetupPending && (
        <React.Suspense fallback={null}>
          <MFAOnboardingModal
            setupToken={auth.mfaSetupPending.setupToken}
            email={auth.mfaSetupPending.email}
            apiBase={API_BASE}
            onCancel={() => auth.setMfaSetupPending(null)}
            onCompleted={(verifiedPayload) => {
              auth.setMfaSetupPending(null);
              auth.finalizeAuthenticatedSession(verifiedPayload);
            }}
          />
        </React.Suspense>
      )}
      <MerchantBannedExplanationModal
        store={activeBannedModalStore}
        onClose={() => setActiveBannedModalStore(null)}
        device="desktop"
        isDark={isStoreScoped}
      />
    </ErrorBoundary>
  );
};

export default DesktopPublicAuthApp;
