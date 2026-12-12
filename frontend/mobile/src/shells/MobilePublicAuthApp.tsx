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

export interface MobilePublicAuthAppProps {
  initialRoute: PublicStorefrontRouteMatch;
  onSwitchToFullWorkspace: () => void;
  onNavigateInApp: (targetPath: string) => void;
}

const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

export const MobilePublicAuthApp: React.FC<MobilePublicAuthAppProps> = ({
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

  const [bannedLoginStores, setBannedLoginStores] = useState<BannedStoreSummary[]>([]);
  const [inspectingBannedStore, setInspectingBannedStore] = useState<BannedStoreSummary | null>(null);
  const [localLoginBusy, setLocalLoginBusy] = useState(false);

  useModalBackHandler({
    isOpen: auth.showForgotModal,
    onClose: () => auth.setShowForgotModal(false),
    modalId: 'mobile_public_auth_forgot_password',
  });

  useModalBackHandler({
    isOpen: Boolean(inspectingBannedStore),
    onClose: () => setInspectingBannedStore(null),
    modalId: 'mobile_public_auth_banned_explanation',
  });

  const handleMobileLoginSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      auth.setLoginError(null);
      auth.setLoginNotice(null);
      auth.setLoginRedirectPortal(null);
      setBannedLoginStores([]);

      const validation = validateLoginFields({ email: auth.email, password: auth.password });
      if (!validation.valid) {
        auth.setFieldErrors(validation.errors);
        if (validation.firstErrorKey) {
          focusFieldByKey(`login_${validation.firstErrorKey}`, document);
        }
        return;
      }

      auth.setFieldErrors({});
      setLocalLoginBusy(true);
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
            try { localStorage.setItem('catavor_banned_stores', JSON.stringify(data.banned_stores)); } catch {}
          }
          if (typeof data?.can_create_store === 'boolean') {
            try { localStorage.setItem('catavor_can_create_store', data.can_create_store ? 'true' : 'false'); } catch {}
          }
          auth.finalizeAuthenticatedSession(data);
          return;
        }
        if (
          res.status === 403 &&
          (data?.code === 'ACCOUNT_BANNED' || data?.code === 'ALL_STORES_BANNED' || data?.code === 'USER_BLACKLISTED') &&
          Array.isArray(data?.banned_stores) &&
          data.banned_stores.length > 0
        ) {
          setBannedLoginStores(data.banned_stores);
        }
        auth.setLoginError(data?.message || 'Email atau password tidak sesuai.');
        auth.setLoginRedirectPortal(data?.redirect_portal || null);
      } catch {
        auth.setLoginError('Gagal menghubungi server. Periksa koneksi internet Anda.');
      } finally {
        setLocalLoginBusy(false);
      }
    },
    [auth, storeSlug],
  );

  const warmedWorkspaceRef = useRef(false);
  const warmWorkspaceOnce = useCallback(() => {
    if (warmedWorkspaceRef.current) return;
    warmedWorkspaceRef.current = true;
    void import('./MobileFullWorkspaceApp');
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
          padding: '1.75rem 1.25rem',
          backgroundColor: isStoreScoped ? 'var(--bg-deep)' : '#f8fafc',
          color: isStoreScoped ? 'var(--text-primary)' : '#0f172a',
          fontFamily: "'Plus Jakarta Sans', sans-serif",
          boxSizing: 'border-box',
        }}
      >
        <div style={{ width: '100%', maxWidth: '420px', margin: '0 auto' }}>
          <div
            className="animate-fade-in"
            style={{
              width: '100%',
              padding: '2.25rem 1.6rem',
              borderRadius: '1.25rem',
              backgroundColor: isStoreScoped ? 'var(--bg-card)' : '#ffffff',
              border: isStoreScoped ? '1px solid var(--border-light)' : '1px solid #e2e8f0',
              boxShadow: isStoreScoped
                ? 'var(--shadow-premium)'
                : '0 12px 35px -8px rgba(15, 23, 42, 0.08)',
              boxSizing: 'border-box',
            }}
          >
            <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
              {isStoreScoped ? (
                <div
                  style={{
                    width: '54px',
                    height: '54px',
                    borderRadius: '1rem',
                    backgroundColor: 'var(--primary-glow)',
                    border: '1.5px solid var(--border-light)',
                    color: 'var(--primary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 0.75rem auto',
                    overflow: 'hidden',
                  }}
                >
                  {resolvedStoreLogo ? (
                    <img
                      src={resolvedStoreLogo}
                      alt={storeTitle}
                      width={54}
                      height={54}
                      decoding="async"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <Store size={26} />
                  )}
                </div>
              ) : auth.dynamicPlatformLightLogo ? (
                <img
                  src={auth.dynamicPlatformLightLogo}
                  alt={auth.platformBranding.siteTitle || 'Catavor'}
                  width={190}
                  height={42}
                  decoding="async"
                  style={{
                    height: '42px',
                    width: 'auto',
                    maxWidth: '190px',
                    objectFit: 'contain',
                    display: 'block',
                    margin: '0 auto 0.75rem auto',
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
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 0.75rem auto',
                    border: '1px solid #dbeafe',
                    boxShadow: '0 4px 12px rgba(37, 99, 235, 0.1)',
                  }}
                >
                  <Lock size={22} />
                </div>
              )}

              <h1
                style={{
                  fontSize: isStoreScoped ? '1.25rem' : '1.35rem',
                  fontWeight: 800,
                  color: isStoreScoped ? 'var(--text-primary)' : '#0f172a',
                  margin: '0 0 0.25rem 0',
                  letterSpacing: '-0.02em',
                }}
              >
                {isStoreScoped ? 'Login Administrator' : 'Masuk Administrator'}
              </h1>
              <p
                style={{
                  color: isStoreScoped ? 'var(--text-secondary, var(--text-muted))' : '#64748b',
                  fontSize: '0.8rem',
                  margin: 0,
                  lineHeight: 1.45,
                }}
              >
                {isStoreScoped
                  ? `Kelola etalase katalog & pesanan "${storeTitle}"`
                  : 'Kelola profil katalog & pesanan bisnis Anda'}
              </p>
              {isStoreScoped && (
                <div style={{ marginTop: '0.6rem' }}>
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
                      fontSize: '0.7rem',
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
                  padding: '0.8rem 0.9rem',
                  borderRadius: '0.75rem',
                  fontSize: '0.8rem',
                  marginBottom: '1.1rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}
              >
                <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
                <span>{auth.loginNotice}</span>
                {bannedLoginStores.length > 0 && (
                  <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px dashed rgba(239, 68, 68, 0.3)', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {bannedLoginStores.map((bStore) => (
                      <button
                        key={`login-banned-${bStore.id}-${bStore.slug}`}
                        type="button"
                        onClick={() => setInspectingBannedStore(bStore)}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.55rem 0.8rem',
                          borderRadius: '0.55rem',
                          backgroundColor: isStoreScoped ? 'rgba(225, 29, 72, 0.18)' : '#ffffff',
                          color: isStoreScoped ? '#fda4af' : '#be123c',
                          border: '1px solid rgba(225, 29, 72, 0.4)',
                          fontWeight: 700,
                          fontSize: '0.76rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.5rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                          <Ban size={14} style={{ flexShrink: 0 }} />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            Penjelasan: {bStore.store_title || bStore.slug} (@{bStore.slug})
                          </span>
                        </span>
                        <ArrowRight size={14} style={{ flexShrink: 0 }} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {auth.loginError && (
              <div
                role="alert"
                style={{
                  background: isStoreScoped ? 'rgba(239, 68, 68, 0.12)' : '#fef2f2',
                  border: isStoreScoped ? '1px solid rgba(239, 68, 68, 0.35)' : '1px solid #fecaca',
                  color: isStoreScoped ? 'var(--status-danger-text, #b91c1c)' : '#b91c1c',
                  padding: '0.85rem 0.95rem',
                  borderRadius: '0.75rem',
                  fontSize: '0.82rem',
                  marginBottom: '1.25rem',
                  fontWeight: 600,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span style={{ lineHeight: 1.45 }}>{auth.loginError}</span>
                </div>
                {auth.loginRedirectPortal && (
                  <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px dashed rgba(239, 68, 68, 0.3)' }}>
                    <button
                      type="button"
                      onClick={() => onNavigateInApp(auth.loginRedirectPortal!)}
                      style={{
                        width: '100%',
                        minHeight: '44px',
                        padding: '0.6rem 0.85rem',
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
                {bannedLoginStores.length > 0 && (
                  <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px dashed rgba(239, 68, 68, 0.3)', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {bannedLoginStores.map((bStore) => (
                      <button
                        key={`login-banned-${bStore.id}-${bStore.slug}`}
                        type="button"
                        onClick={() => setInspectingBannedStore(bStore)}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.55rem 0.8rem',
                          borderRadius: '0.55rem',
                          backgroundColor: isStoreScoped ? 'rgba(225, 29, 72, 0.18)' : '#ffffff',
                          color: isStoreScoped ? '#fda4af' : '#be123c',
                          border: '1px solid rgba(225, 29, 72, 0.4)',
                          fontWeight: 700,
                          fontSize: '0.76rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.5rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                          <Ban size={14} style={{ flexShrink: 0 }} />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            Penjelasan: {bStore.store_title || bStore.slug} (@{bStore.slug})
                          </span>
                        </span>
                        <ArrowRight size={14} style={{ flexShrink: 0 }} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={auth.handleGoogleSSO}
              disabled={auth.loginLoading}
              style={{
                width: '100%',
                minHeight: '46px',
                padding: '0.75rem 1rem',
                borderRadius: '0.75rem',
                backgroundColor: isStoreScoped ? 'var(--bg-deep)' : '#ffffff',
                border: isStoreScoped ? '1.5px solid var(--border-light)' : '1.5px solid #cbd5e1',
                color: isStoreScoped ? 'var(--text-primary)' : '#1e293b',
                fontSize: '0.84rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.65rem',
                marginBottom: '1.25rem',
                cursor: auth.loginLoading ? 'not-allowed' : 'pointer',
                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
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

            <div style={{ display: 'flex', alignItems: 'center', margin: '1.25rem 0', gap: '0.5rem' }}>
              <div style={{ flex: 1, height: '1px', backgroundColor: isStoreScoped ? 'var(--border-light)' : '#e2e8f0' }} />
              <span style={{ fontSize: '0.65rem', color: isStoreScoped ? 'var(--text-muted)' : '#64748b', fontWeight: 800, letterSpacing: '0.06em' }}>
                ATAU MASUK MANUAL
              </span>
              <div style={{ flex: 1, height: '1px', backgroundColor: isStoreScoped ? 'var(--border-light)' : '#e2e8f0' }} />
            </div>

            <form noValidate onSubmit={handleMobileLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div data-field-key="login_email">
                <label
                  htmlFor="mobile-portal-login-email"
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: isStoreScoped ? 'var(--text-primary)' : '#1e293b',
                    marginBottom: '0.35rem',
                    display: 'block',
                  }}
                >
                  Email Administrator
                </label>
                <input
                  id="mobile-portal-login-email"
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
                    minHeight: '46px',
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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.15rem' }}>
                  <label
                    htmlFor="mobile-portal-login-password"
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      color: isStoreScoped ? 'var(--text-primary)' : '#1e293b',
                      margin: 0,
                      display: 'block',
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
                      minHeight: '44px',
                      padding: '0 0.35rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      fontSize: '0.74rem',
                      color: isStoreScoped ? 'var(--primary-strong, var(--primary))' : '#1d4ed8',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Lupa Kata Sandi?
                  </button>
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    id="mobile-portal-login-password"
                    type={auth.showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Ketik kata sandi..."
                    value={auth.password}
                    onChange={(e) => {
                      auth.setPassword(e.target.value);
                      if (auth.fieldErrors.password) {
                        auth.setFieldErrors((prev) => ({ ...prev, password: undefined }));
                      }
                    }}
                    style={{
                      width: '100%',
                      minHeight: '46px',
                      padding: '0.75rem 2.9rem 0.75rem 0.9rem',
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
                    style={{
                      position: 'absolute',
                      right: '0.2rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      minWidth: '44px',
                      minHeight: '44px',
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
                    {auth.showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <CatalogFieldError message={auth.fieldErrors.password} />
              </div>

              <button
                type="submit"
                disabled={auth.loginLoading || localLoginBusy}
                style={{
                  width: '100%',
                  minHeight: '48px',
                  padding: '0.8rem',
                  borderRadius: '0.75rem',
                  backgroundColor: isStoreScoped ? 'var(--primary)' : '#2563eb',
                  color: isStoreScoped ? 'var(--on-primary, #ffffff)' : '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.88rem',
                  border: 'none',
                  cursor: (auth.loginLoading || localLoginBusy) ? 'not-allowed' : 'pointer',
                  boxShadow: isStoreScoped
                    ? '0 4px 14px var(--primary-glow)'
                    : '0 4px 14px rgba(37, 99, 235, 0.3)',
                  transition: 'all 0.15s ease',
                }}
              >
                {(auth.loginLoading || localLoginBusy) ? 'Memproses...' : 'Masuk Dashboard'}
              </button>

              <button
                type="button"
                style={{
                  width: '100%',
                  minHeight: '46px',
                  padding: '0.7rem',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  borderRadius: '0.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  backgroundColor: isStoreScoped ? 'transparent' : '#ffffff',
                  border: isStoreScoped ? '1px solid var(--border-light)' : '1.5px solid #cbd5e1',
                  color: isStoreScoped ? 'var(--text-muted)' : '#475569',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onClick={() =>
                  onNavigateInApp(storeSlug ? buildPublicStorePath(storeSlug) : '/')
                }
              >
                {isStoreScoped ? <ArrowLeft size={15} /> : <Home size={15} />}
                <span>
                  {isStoreScoped ? `Kembali ke Katalog Publik (${storeSlug})` : 'Kembali ke Beranda'}
                </span>
              </button>
            </form>

            {!isStoreScoped && (
              <div style={{ textAlign: 'center', marginTop: '0.9rem', fontSize: '0.78rem', color: '#475569' }}>
                Belum punya akun?{' '}
                <button
                  type="button"
                  style={{
                    background: 'none',
                    border: 'none',
                    minHeight: '44px',
                    padding: '0 0.35rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    color: '#1d4ed8',
                    cursor: 'pointer',
                    fontWeight: 800,
                    fontSize: 'inherit',
                  }}
                  onClick={() => onNavigateInApp('/register')}
                >
                  Daftar Gratis
                </button>
                {bannedLoginStores.length > 0 && (
                  <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px dashed rgba(239, 68, 68, 0.3)', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {bannedLoginStores.map((bStore) => (
                      <button
                        key={`login-banned-${bStore.id}-${bStore.slug}`}
                        type="button"
                        onClick={() => setInspectingBannedStore(bStore)}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.55rem 0.8rem',
                          borderRadius: '0.55rem',
                          backgroundColor: isStoreScoped ? 'rgba(225, 29, 72, 0.18)' : '#ffffff',
                          color: isStoreScoped ? '#fda4af' : '#be123c',
                          border: '1px solid rgba(225, 29, 72, 0.4)',
                          fontWeight: 700,
                          fontSize: '0.76rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.5rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                          <Ban size={14} style={{ flexShrink: 0 }} />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            Penjelasan: {bStore.store_title || bStore.slug} (@{bStore.slug})
                          </span>
                        </span>
                        <ArrowRight size={14} style={{ flexShrink: 0 }} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {auth.showForgotModal && (
        <React.Suspense fallback={null}>
          <SharedForgotPasswordModal
            isOpen={auth.showForgotModal}
            onClose={() => auth.setShowForgotModal(false)}
            apiBase={API_BASE}
            device="mobile"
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
        store={inspectingBannedStore}
        onClose={() => setInspectingBannedStore(null)}
        device="mobile"
        isDark={false}
      />
    </ErrorBoundary>
  );
};

export default MobilePublicAuthApp;
