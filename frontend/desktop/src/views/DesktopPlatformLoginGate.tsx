import { PasswordInput } from '../../../shared/auth/PasswordInput';
import React, { useLayoutEffect } from 'react';
import { resolveBrandingAssetSrc } from '../../../shared/branding/platformBranding';
import { CatalogFieldError } from '../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../shared/catalog/catalogFieldValidationStyles';
import { API_BASE } from '../utils/apiClient';
import { AlertCircle, Home, Lock, ShieldCheck, Sparkles } from 'lucide-react';

const MFAChallengeView = React.lazy(() => import('../components/MFAChallengeView').then(m => ({ default: m.MFAChallengeView })))
const MFAOnboardingModal = React.lazy(() => import('../components/MFAOnboardingModal').then(m => ({ default: m.MFAOnboardingModal })))

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopPlatformLoginGateProps {
  finalizeLogin: any;
  handleLoginSubmit: any;
  handleMFAVerified: any;
  loginError: any;
  loginFieldErrors: any;
  loginForm: any;
  loginLoading: any;
  mfaChallenge: any;
  mfaSetupPending: any;
  platformBranding: any;
  setLoginError: FlexibleSetter;
  setLoginFieldErrors: FlexibleSetter;
  setLoginForm: FlexibleSetter;
  setMfaChallenge: FlexibleSetter;
  setMfaSetupPending: FlexibleSetter;
}

export const DesktopPlatformLoginGate: React.FC<DesktopPlatformLoginGateProps> = ({
  finalizeLogin,
  handleLoginSubmit,
  handleMFAVerified,
  loginError,
  loginFieldErrors,
  loginForm,
  loginLoading,
  mfaChallenge,
  mfaSetupPending,
  platformBranding,
  setLoginError,
  setLoginFieldErrors,
  setLoginForm,
  setMfaChallenge,
  setMfaSetupPending
}) => {
  useLayoutEffect(() => {
    try {
      const mode = localStorage.getItem('catavor_admin_theme_mode');
      const attr = mode === 'light' ? 'admin-light' : 'admin-dark';
      document.documentElement.setAttribute('data-theme', attr);
      document.body.setAttribute('data-theme', attr);
    } catch {}
  }, []);

  return (
    (
      <main style={{
        minHeight: '100vh',
        width: '100%',
        backgroundColor: '#0b0f19',
        color: '#f8fafc',
        fontFamily: "'Plus Jakarta Sans', sans-serif",
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem 1.5rem',
        boxSizing: 'border-box'
      }}>
        <div style={{
          width: '100%',
          maxWidth: '460px',
          backgroundColor: '#0f172a',
          background: 'linear-gradient(180deg, rgba(30, 41, 59, 0.75) 0%, rgba(15, 23, 42, 0.95) 100%)',
          border: '1px solid rgba(148, 163, 184, 0.18)',
          borderRadius: '1.5rem',
          padding: '2.5rem 2.25rem',
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.6)',
          backdropFilter: 'blur(16px)',
          boxSizing: 'border-box'
        }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            {resolveBrandingAssetSrc(platformBranding, 'dark') ? (
              <img
                src={resolveBrandingAssetSrc(platformBranding, 'dark')}
                alt={platformBranding.siteTitle || 'Catavor'}
                style={{ height: '52px', maxWidth: '220px', objectFit: 'contain', display: 'block', margin: '0 auto 1.25rem auto' }}
              />
            ) : (
              <div style={{
                width: '60px',
                height: '60px',
                borderRadius: '1.15rem',
                backgroundColor: '#1d4ed8',
                background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                boxShadow: '0 10px 25px rgba(37, 99, 235, 0.35)',
                marginBottom: '1.25rem'
              }}>
                <ShieldCheck size={32} />
              </div>
            )}
            <div>
              <span style={{
                display: 'inline-block',
                padding: '0.25rem 0.75rem',
                borderRadius: '999px',
                backgroundColor: 'rgba(59, 130, 246, 0.15)',
                border: '1px solid rgba(59, 130, 246, 0.3)',
                color: '#60a5fa',
                fontSize: '0.72rem',
                fontWeight: 800,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                marginBottom: '0.75rem'
              }}>
                Portal Staf Pengelola
              </span>
            </div>
            <h1 style={{ fontSize: '1.55rem', fontWeight: 900, color: '#f8fafc', margin: 0 }}>
              Catavor Enterprise
            </h1>
            <p style={{ color: '#94a3b8', fontSize: '0.82rem', marginTop: '0.4rem', lineHeight: 1.5 }}>
              Konsol operasional terpusat, RBAC, dan tata kelola ekosistem Catavor
            </p>
          </div>

          {loginError && (
            <div style={{
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#fca5a5',
              padding: '0.85rem 1rem',
              borderRadius: '0.75rem',
              fontSize: '0.82rem',
              marginBottom: '1.5rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem'
            }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{loginError}</span>
            </div>
          )}

          <form noValidate onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            <div data-field-key="login_email">
              <label htmlFor="desktop-staff-login-email" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '0.4rem' }}>
                Email Akun Pengelola
              </label>
              <input
                id="desktop-staff-login-email"
                type="email"
                autoComplete="email"
                placeholder="staf@catavor.com"
                value={loginForm.email}
                onChange={(e) => {
                  setLoginForm({ ...loginForm, email: e.target.value });
                  if (loginFieldErrors.email) setLoginFieldErrors(prev => ({ ...prev, email: undefined }));
                }}
                style={{
                  width: '100%',
                  padding: '0.85rem 1rem',
                  borderRadius: '0.75rem',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  color: '#ffffff',
                  fontSize: '0.9rem',
                  boxSizing: 'border-box',
                  outline: 'none',
                  ...catalogInvalidInputStyle(loginFieldErrors.email)
                }}
              />
              <CatalogFieldError message={loginFieldErrors.email} />
            </div>
            <div data-field-key="login_password">
              <label htmlFor="desktop-staff-login-password" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '0.4rem' }}>
                Kata Sandi
              </label>
              <PasswordInput
                id="desktop-staff-login-password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={loginForm.password}
                onChange={(e) => {
                  setLoginForm({ ...loginForm, password: e.target.value });
                  if (loginFieldErrors.password) setLoginFieldErrors(prev => ({ ...prev, password: undefined }));
                }}
                style={{
                  width: '100%',
                  padding: '0.85rem 1rem',
                  borderRadius: '0.75rem',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  color: '#ffffff',
                  fontSize: '0.9rem',
                  boxSizing: 'border-box',
                  outline: 'none',
                  ...catalogInvalidInputStyle(loginFieldErrors.password)
                }}
              />
              <CatalogFieldError message={loginFieldErrors.password} />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              style={{
                width: '100%',
                marginTop: '0.65rem',
                padding: '0.9rem',
                borderRadius: '0.75rem',
                backgroundColor: '#1d4ed8',
                background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                color: '#ffffff',
                border: 'none',
                fontWeight: 800,
                fontSize: '0.92rem',
                cursor: loginLoading ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.65rem',
                boxShadow: '0 4px 14px rgba(37, 99, 235, 0.35)',
                transition: 'all 0.2s ease'
              }}
            >
              {loginLoading ? <Sparkles size={18} /> : <Lock size={18} />}
              <span>{loginLoading ? 'Mengautentikasi...' : 'Masuk Konsol Pengelola'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setLoginError(null);
                window.location.href = '/';
              }}
              style={{
                width: '100%',
                padding: '0.75rem',
                borderRadius: '0.75rem',
                background: 'transparent',
                color: '#94a3b8',
                border: '1px solid rgba(148, 163, 184, 0.15)',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
                marginTop: '0.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem'
              }}
            >
              <Home size={16} />
              <span>Kembali ke Beranda Catavor</span>
            </button>
          </form>

          <div style={{ marginTop: '1.75rem', textAlign: 'center', borderTop: '1px solid rgba(148, 163, 184, 0.12)', paddingTop: '1.15rem' }}>
            <span style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <Lock size={12} style={{ flexShrink: 0 }} />
              <span>Akses terbatas khusus personel resmi Catavor.</span>
            </span>
          </div>
        </div>

        {mfaChallenge && (
          <React.Suspense fallback={null}>
          <MFAChallengeView
            challenge={mfaChallenge.challenge}
            email={mfaChallenge.email}
            apiBase={API_BASE}
            onCancel={() => { setMfaChallenge(null); setLoginError(null); }}
            onVerified={handleMFAVerified}
          />
          </React.Suspense>
        )}
        {mfaSetupPending && (
          <React.Suspense fallback={null}>
          <MFAOnboardingModal
            setupToken={mfaSetupPending.setupToken}
            email={mfaSetupPending.email}
            apiBase={API_BASE}
            onCancel={() => { setMfaSetupPending(null); setLoginError(null); }}
            onCompleted={(verifiedData) => {
              const pending = mfaSetupPending;
              setMfaSetupPending(null);
              finalizeLogin(verifiedData, pending?.slug || null);
            }}
          />
          </React.Suspense>
        )}
      </main>
    )
  );
};
