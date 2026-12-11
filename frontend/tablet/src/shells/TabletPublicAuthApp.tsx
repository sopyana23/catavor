import React, { lazy, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { COOKIE_SESSION_MARKER } from '../../../shared/auth/cookieSession';
import { CatalogFieldError } from '../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../shared/catalog/catalogFieldValidationStyles';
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
import { smartBack, useModalBackHandler } from '../utils/navigation';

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

export interface TabletPublicAuthAppProps {
  initialRoute: PublicStorefrontRouteMatch;
  onSwitchToFullWorkspace: () => void;
  onNavigateInApp: (targetPath: string) => void;
}

const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

export const TabletPublicAuthApp: React.FC<TabletPublicAuthAppProps> = ({
  initialRoute,
  onSwitchToFullWorkspace,
  onNavigateInApp,
}) => {
  const storeSlug = initialRoute.slug || null;
  const isStoreScoped = Boolean(storeSlug);

  useLayoutEffect(() => {
    const theme = storeSlug ? readCachedPublicStoreTheme(storeSlug) || 'navy' : 'navy';
    applyPublicStoreTheme(theme);
  }, [storeSlug]);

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

  useModalBackHandler({
    isOpen: auth.showForgotModal,
    onClose: () => auth.setShowForgotModal(false),
    modalId: 'tablet_public_auth_forgot_password',
  });

  const warmedWorkspaceRef = useRef(false);
  const warmWorkspaceOnce = useCallback(() => {
    if (warmedWorkspaceRef.current) return;
    warmedWorkspaceRef.current = true;
    void import('./TabletFullWorkspaceApp');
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
      <main
        className={isStoreScoped ? 'catavor-store-login-shell' : undefined}
        onFocusCapture={warmWorkspaceOnce}
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'var(--bg-deep)',
          color: 'var(--text-primary)',
          padding: '2rem 1.5rem',
          boxSizing: 'border-box',
        }}
      >
        <div
          className={isStoreScoped ? 'catavor-store-login-card' : undefined}
          style={{
            width: '100%',
            maxWidth: isStoreScoped ? '440px' : '460px',
            backgroundColor: 'var(--bg-card)',
            borderRadius: '1.25rem',
            border: '1px solid var(--border-light)',
            padding: '2.5rem 2.25rem',
            boxShadow: 'var(--shadow-premium)',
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
                width={210}
                height={48}
                decoding="async"
                style={{
                  height: '48px',
                  width: 'auto',
                  maxWidth: '210px',
                  objectFit: 'contain',
                  display: 'block',
                  margin: '0 auto 1rem auto',
                }}
              />
            ) : (
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '1rem',
                  backgroundColor: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  color: '#2563eb',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1rem',
                  boxShadow: '0 4px 12px rgba(37, 99, 235, 0.1)',
                }}
              >
                <Store size={28} />
              </div>
            )}

            <h1
              className="catavor-login-title"
              style={{
                fontSize: '1.35rem',
                fontWeight: 800,
                color: 'var(--text-primary)',
                margin: '0 0 0.4rem 0',
                letterSpacing: '-0.02em',
                fontFamily: 'var(--font-heading)',
              }}
            >
              {isStoreScoped ? 'Login Administrator' : 'Masuk Dashboard Toko'}
            </h1>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary, var(--text-muted))', margin: 0, lineHeight: 1.5 }}>
              {isStoreScoped
                ? `Kelola etalase katalog & pesanan "${storeTitle}"`
                : 'Kelola katalog produk, pesanan WhatsApp, dan profil usaha Anda'}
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
                padding: '0.85rem 1rem',
                borderRadius: '0.75rem',
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                color: '#065f46',
                fontSize: '0.82rem',
                fontWeight: 600,
                marginBottom: '1.15rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.55rem',
              }}
            >
              <CheckCircle2 size={17} style={{ flexShrink: 0 }} />
              <span>{auth.loginNotice}</span>
            </div>
          )}

          {auth.loginError && (
            <div
              role="alert"
              style={{
                padding: '0.85rem 1rem',
                borderRadius: '0.75rem',
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: 'var(--status-danger-text, #b91c1c)',
                fontSize: '0.82rem',
                fontWeight: 600,
                marginBottom: '1.25rem',
                lineHeight: 1.45,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{auth.loginError}</span>
              </div>
              {auth.loginRedirectPortal && (
                <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px dashed rgba(239, 68, 68, 0.3)' }}>
                  <button
                    type="button"
                    onClick={() => onNavigateInApp(auth.loginRedirectPortal!)}
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      padding: '0.55rem 0.85rem',
                      borderRadius: '0.5rem',
                      backgroundColor: '#b91c1c',
                      color: '#ffffff',
                      border: 'none',
                      fontWeight: 700,
                      fontSize: '0.8rem',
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

          <form noValidate onSubmit={auth.handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
            <button
              type="button"
              onClick={auth.handleGoogleSSO}
              disabled={auth.loginLoading}
              style={{
                minHeight: '48px',
                padding: '0.75rem 1rem',
                borderRadius: '0.65rem',
                backgroundColor: 'var(--bg-deep)',
                border: '1px solid var(--border-light)',
                color: 'var(--text-primary)',
                fontSize: '0.92rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.75rem',
                cursor: auth.loginLoading ? 'not-allowed' : 'pointer',
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>{isStoreScoped ? 'Masuk dengan Google' : 'Masuk dengan Akun Google'}</span>
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', margin: '0.2rem 0' }}>
              <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-light)' }} />
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                {isStoreScoped ? 'ATAU MASUK MANUAL' : 'atau email & sandi'}
              </span>
              <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-light)' }} />
            </div>

            <div data-field-key="login_email">
              <label
                htmlFor="tablet-general-login-email"
                style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem' }}
              >
                {isStoreScoped ? 'Email Administrator' : 'Alamat Email'}
              </label>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  padding: '0 1rem',
                  borderRadius: '0.65rem',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1px solid var(--border-light)',
                  minHeight: '48px',
                  ...catalogInvalidInputStyle(auth.fieldErrors.email),
                }}
              >
                <Mail size={18} color="var(--text-muted)" />
                <input
                  id="tablet-general-login-email"
                  type="email"
                  autoComplete="email"
                  placeholder={isStoreScoped ? 'admin@catavor.com' : 'merchant@email.com'}
                  value={auth.email}
                  onChange={(e) => {
                    auth.setEmail(e.target.value);
                    if (auth.fieldErrors.email) {
                      auth.setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                  style={{
                    flex: 1,
                    minHeight: '46px',
                    height: '46px',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    fontSize: '0.92rem',
                    outline: 'none',
                    width: '100%',
                  }}
                />
              </div>
              <CatalogFieldError message={auth.fieldErrors.email} />
            </div>

            <div data-field-key="login_password">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <label
                  htmlFor="tablet-general-login-password"
                  style={{ fontSize: '0.82rem', fontWeight: 600, margin: 0 }}
                >
                  Kata Sandi
                </label>
                <button
                  type="button"
                  onClick={() => auth.openForgotPasswordModal(auth.email)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--primary-strong, var(--primary))',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    padding: '0.25rem 0',
                    minHeight: '44px',
                  }}
                >
                  Lupa Kata Sandi?
                </button>
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  padding: '0 0.5rem 0 1rem',
                  borderRadius: '0.65rem',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1px solid var(--border-light)',
                  minHeight: '48px',
                  ...catalogInvalidInputStyle(auth.fieldErrors.password),
                }}
              >
                <Lock size={18} color="var(--text-muted)" />
                <input
                  id="tablet-general-login-password"
                  type={auth.showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={auth.password}
                  onChange={(e) => {
                    auth.setPassword(e.target.value);
                    if (auth.fieldErrors.password) {
                      auth.setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
                  style={{
                    flex: 1,
                    minHeight: '46px',
                    height: '46px',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    fontSize: '0.92rem',
                    outline: 'none',
                    width: '100%',
                  }}
                />
                <button
                  type="button"
                  onClick={() => auth.setShowPassword((prev) => !prev)}
                  aria-label={auth.showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  style={{
                    minWidth: '44px',
                    minHeight: '44px',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {auth.showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <CatalogFieldError message={auth.fieldErrors.password} />
            </div>

            <button
              type="submit"
              disabled={auth.loginLoading}
              style={{
                minHeight: '48px',
                padding: '0.75rem',
                borderRadius: '0.65rem',
                backgroundColor: isStoreScoped ? 'var(--primary)' : '#2563eb',
                color: isStoreScoped ? 'var(--on-primary, #ffffff)' : '#ffffff',
                border: 'none',
                fontWeight: 700,
                fontSize: '0.95rem',
                cursor: auth.loginLoading ? 'not-allowed' : 'pointer',
                marginTop: '0.35rem',
                boxShadow: isStoreScoped
                  ? '0 4px 14px var(--primary-glow)'
                  : '0 4px 14px rgba(37, 99, 235, 0.3)',
                transition: 'all 0.15s ease',
              }}
            >
              {auth.loginLoading ? 'Memproses...' : 'Masuk ke Dashboard'}
            </button>

            <button
              type="button"
              onClick={() => {
                if (storeSlug) {
                  onNavigateInApp(buildPublicStorePath(storeSlug));
                } else {
                  smartBack('/');
                }
              }}
              style={{
                minHeight: '44px',
                background: 'transparent',
                color: 'var(--text-muted)',
                border: 'none',
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
              }}
            >
              <ArrowLeft size={16} />
              <span>
                {isStoreScoped ? `Kembali ke Katalog Publik (${storeSlug})` : 'Kembali ke Halaman Utama'}
              </span>
            </button>

            {!isStoreScoped && (
              <div style={{ textAlign: 'center', marginTop: '0.45rem', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Belum punya akun katalog?{' '}
                <button
                  type="button"
                  onClick={() => onNavigateInApp('/register')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--primary-strong, var(--primary))',
                    fontWeight: 800,
                    cursor: 'pointer',
                    padding: '0.25rem 0',
                    minHeight: '44px',
                    fontSize: '0.84rem',
                  }}
                >
                  Daftar Toko Baru
                </button>
              </div>
            )}
          </form>
        </div>
      </main>

      {auth.showForgotModal && (
        <React.Suspense fallback={null}>
          <SharedForgotPasswordModal
            isOpen={auth.showForgotModal}
            onClose={() => auth.setShowForgotModal(false)}
            apiBase={API_BASE}
            device="tablet"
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
    </ErrorBoundary>
  );
};

export default TabletPublicAuthApp;
