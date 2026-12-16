import { PasswordInput } from '../../../../shared/auth/PasswordInput';
import { isPlatformAdmin } from '../../utils/rbac';
import { resolveActiveStoreSlug } from '../../utils/mobileAppConstants';
import { ShieldAlert, ShieldCheck, AlertCircle, ArrowLeft, ArrowRight, Sparkles, Lock } from 'lucide-react';
import { resolveAuthenticatedRedirect } from '../../utils/authSync';
import { resolveBrandingAssetSrc } from '../../../../shared/branding/platformBranding';
import { CatalogFieldError } from '../../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../../shared/catalog/catalogFieldValidationStyles';
import { API_BASE } from '../../utils/apiClient';
import React, { useLayoutEffect } from 'react';

const MFAChallengeView = React.lazy(() => import('../MFAChallengeView').then((m) => ({ default: m.MFAChallengeView })));
const MFAOnboardingModal = React.lazy(() => import('../MFAOnboardingModal').then((m) => ({ default: m.MFAOnboardingModal })));

export interface MobilePlatformLoginGateProps {
  ctx: Record<string, any>;
}

export const MobilePlatformLoginGate: React.FC<MobilePlatformLoginGateProps> = ({ ctx }) => {
  useLayoutEffect(() => {
    const savedMode = localStorage.getItem('catavor_admin_theme_mode') === 'light' ? 'admin-light' : 'admin-dark';
    document.documentElement.setAttribute('data-theme', savedMode);
    document.body.setAttribute('data-theme', savedMode);
  }, []);

  const {
    adminUser,
    currentPath,
    finalizeLogin,
    handleLoginSubmit,
    handleLogout,
    handleMFAVerified,
    loadData,
    loginError,
    loginFieldErrors,
    loginForm,
    loginLoading,
    loginRedirectPortal,
    mfaChallenge,
    mfaSetupPending,
    platformBranding,
    setActiveTab,
    setAdminSubTab,
    setLoginError,
    setLoginFieldErrors,
    setLoginForm,
    setMfaChallenge,
    setMfaSetupPending,
    setPortalTab,
    setStoreSlug,
    setView,
    storeSlug,
    token,
    userStores,
  } = ctx;

    if (token && adminUser && !isPlatformAdmin(adminUser)) {
      const merchantSlug = storeSlug || adminUser?.store_slug || resolveActiveStoreSlug() || (userStores?.[0]?.slug) || '';
      if (currentPath === '/platform' || currentPath.startsWith('/platform/') || currentPath === '/ops' || currentPath.startsWith('/ops/')) {
        return (
          <div style={{
            minHeight: '100vh',
            width: '100%',
            maxWidth: '100vw',
            backgroundColor: '#0b0f19',
            color: '#f8fafc',
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
            boxSizing: 'border-box'
          }}>
            <div style={{
              width: '100%',
              maxWidth: '460px',
              backgroundColor: '#0f172a',
              background: 'linear-gradient(180deg, rgba(30, 41, 59, 0.75) 0%, rgba(15, 23, 42, 0.95) 100%)',
              border: '1px solid rgba(148, 163, 184, 0.18)',
              borderRadius: '1.25rem',
              padding: '2rem 1.5rem',
              boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.6)',
              backdropFilter: 'blur(16px)',
              boxSizing: 'border-box',
              textAlign: 'center'
            }}>
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '1.15rem',
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.28)',
                color: '#ef4444',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1.25rem'
              }}>
                <ShieldAlert size={28} />
              </div>
              <h1 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 0.5rem 0' }}>
                Akses Dibatasi — Staf Platform
              </h1>
              <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: '0 0 1.5rem 0', lineHeight: 1.5 }}>
                Akun Anda saat ini (<strong>{adminUser?.email || 'Merchant'}</strong>) terdaftar sebagai merchant/penjual, bukan staf pengelola platform Catavor.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    if (merchantSlug) {
                      setStoreSlug(merchantSlug);
                      setView('tabs');
                      setActiveTab('admin');
                      setAdminSubTab('menu');
                      setPortalTab('home');
                      window.history.pushState({}, '', `/${merchantSlug}/admin`);
                      loadData(merchantSlug);
                    } else {
                      setPortalTab('home');
                      window.history.pushState({}, '', '/catalogs');
                    }
                  }}
                  style={{
                    minHeight: '46px',
                    padding: '0.75rem 1.25rem',
                    borderRadius: '0.65rem',
                    backgroundColor: '#1d4ed8',
                    color: '#ffffff',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    cursor: 'pointer'
                  }}
                >
                  Buka Dashboard Toko Saya
                </button>
                <button
                  type="button"
                  onClick={() => handleLogout('/admin')}
                  style={{
                    minHeight: '44px',
                    padding: '0.75rem 1.25rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'rgba(30, 41, 59, 0.8)',
                    color: '#f8fafc',
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    cursor: 'pointer'
                  }}
                >
                  Keluar &amp; Masuk Akun Pengelola
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPortalTab('home');
                    window.history.pushState({}, '', '/');
                  }}
                  style={{
                    minHeight: '44px',
                    background: 'transparent',
                    color: '#cbd5e1',
                    border: 'none',
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    marginTop: '0.25rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem'
                  }}
                >
                  <ArrowLeft size={14} />
                  <span>Kembali ke Halaman Utama</span>
                </button>
              </div>
            </div>
          </div>
        );
      }

      const redirectUrl = resolveAuthenticatedRedirect(adminUser, storeSlug);
      const pathOnly = redirectUrl.split('?')[0];
      if (pathOnly !== '/admin') {
        window.location.replace(redirectUrl);
        return (
          <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-deep)', color: 'var(--text-muted)', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            <p style={{ fontSize: '0.85rem' }}>Mengarahkan ke Dashboard Katalog...</p>
          </div>
        );
      }
    }
    return (
      <div style={{
        minHeight: '100vh',
        width: '100%',
        maxWidth: '100vw',
        backgroundColor: '#0b0f19',
        color: '#f8fafc',
        fontFamily: "'Plus Jakarta Sans', sans-serif",
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.25rem',
        boxSizing: 'border-box'
      }}>
        <div style={{
          width: '100%',
          maxWidth: '400px',
          backgroundColor: '#0f172a',
          background: 'linear-gradient(180deg, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.95) 100%)',
          border: '1px solid rgba(148, 163, 184, 0.15)',
          borderRadius: '1.25rem',
          padding: '1.75rem 1.5rem',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          backdropFilter: 'blur(12px)',
          boxSizing: 'border-box'
        }}>
          <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
            {resolveBrandingAssetSrc(platformBranding, 'dark') ? (
              <img
                src={resolveBrandingAssetSrc(platformBranding, 'dark')}
                alt={platformBranding.siteTitle || 'Catavor'}
                style={{ height: '46px', maxWidth: '190px', objectFit: 'contain', display: 'block', margin: '0 auto 0.85rem auto' }}
              />
            ) : (
              <div style={{
                width: '48px',
                height: '48px',
                borderRadius: '0.85rem',
                backgroundColor: '#1d4ed8',
                background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                boxShadow: '0 8px 20px rgba(37, 99, 235, 0.3)',
                marginBottom: '0.85rem'
              }}>
                <ShieldCheck size={26} />
              </div>
            )}
            <div>
              <span style={{
                display: 'inline-block',
                padding: '0.2rem 0.6rem',
                borderRadius: '999px',
                backgroundColor: 'rgba(59, 130, 246, 0.15)',
                border: '1px solid rgba(59, 130, 246, 0.3)',
                color: '#60a5fa',
                fontSize: '0.68rem',
                fontWeight: 800,
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
                marginBottom: '0.5rem'
              }}>
                Portal Staf Pengelola
              </span>
            </div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 900, color: '#f8fafc', margin: 0 }}>
              Catavor Enterprise
            </h1>
            <p style={{ color: '#94a3b8', fontSize: '0.75rem', marginTop: '0.3rem', lineHeight: 1.4 }}>
              Konsol operasional &amp; tata kelola platform Catavor
            </p>
          </div>

          {loginError && (
            <div style={{
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#fca5a5',
              padding: '0.75rem 0.85rem',
              borderRadius: '0.65rem',
              fontSize: '0.76rem',
              marginBottom: '1.25rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span style={{ lineHeight: 1.45 }}>{loginError}</span>
              </div>
              {loginRedirectPortal && (
                <div style={{ marginTop: '0.65rem', paddingTop: '0.65rem', borderTop: '1px dashed rgba(239, 68, 68, 0.3)' }}>
                  <button
                    type="button"
                    onClick={() => {
                      window.location.href = loginRedirectPortal;
                    }}
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      padding: '0.5rem 0.75rem',
                      borderRadius: '0.5rem',
                      backgroundColor: '#b91c1c',
                      color: '#ffffff',
                      border: 'none',
                      fontWeight: 700,
                      fontSize: '0.75rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.4rem',
                      cursor: 'pointer'
                    }}
                  >
                    <span>{loginRedirectPortal === '/admin' ? 'Buka Portal Konsol Pengelola (/admin)' : 'Buka Portal Merchant (/login)'}</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              )}
            </div>
          )}

          <form noValidate onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
            <div data-field-key="login_email">
              <label htmlFor="mobile-staff-login-email" style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '0.35rem' }}>
                Email Akun Pengelola
              </label>
              <input
                id="mobile-staff-login-email"
                type="email"
                autoComplete="email"
                placeholder="staf@catavor.com"
                value={loginForm.email}
                onChange={(e) => {
                  setLoginForm({ ...loginForm, email: e.target.value });
                  if (loginFieldErrors.email) setLoginFieldErrors((prev: any) => ({ ...prev, email: undefined }));
                }}
                style={{
                  width: '100%',
                  minHeight: '46px',
                  padding: '0.7rem 0.85rem',
                  borderRadius: '0.65rem',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  color: '#ffffff',
                  fontSize: '0.82rem',
                  boxSizing: 'border-box',
                  outline: 'none',
                  ...catalogInvalidInputStyle(loginFieldErrors.email)
                }}
              />
              <CatalogFieldError message={loginFieldErrors.email} />
            </div>
            <div data-field-key="login_password">
              <label htmlFor="mobile-staff-login-password" style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '0.35rem' }}>
                Kata Sandi
              </label>
              <PasswordInput
                id="mobile-staff-login-password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={loginForm.password}
                onChange={(e) => {
                  setLoginForm({ ...loginForm, password: e.target.value });
                  if (loginFieldErrors.password) setLoginFieldErrors((prev: any) => ({ ...prev, password: undefined }));
                }}
                style={{
                  width: '100%',
                  minHeight: '46px',
                  padding: '0.7rem 0.85rem',
                  borderRadius: '0.65rem',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  color: '#ffffff',
                  fontSize: '0.82rem',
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
                minHeight: '46px',
                marginTop: '0.45rem',
                padding: '0.78rem',
                borderRadius: '0.65rem',
                backgroundColor: '#1d4ed8',
                background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                color: '#ffffff',
                border: 'none',
                fontWeight: 800,
                fontSize: '0.82rem',
                cursor: loginLoading ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.35)'
              }}
            >
              {loginLoading ? <Sparkles size={16} /> : <Lock size={16} />}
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
                minHeight: '44px',
                padding: '0.65rem',
                borderRadius: '0.65rem',
                background: 'transparent',
                color: '#cbd5e1',
                border: '1px solid rgba(148, 163, 184, 0.25)',
                fontSize: '0.76rem',
                fontWeight: 600,
                cursor: 'pointer',
                marginTop: '0.2rem',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem'
              }}
            >
              <ArrowLeft size={14} />
              <span>Kembali ke Beranda Catavor</span>
            </button>
          </form>

          <div style={{ marginTop: '1.25rem', textAlign: 'center', borderTop: '1px solid rgba(148, 163, 184, 0.1)', paddingTop: '0.85rem' }}>
            <span style={{ fontSize: '0.66rem', color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <Lock size={11} style={{ flexShrink: 0 }} />
              <span>Akses terbatas untuk personel pengelola resmi Catavor.</span>
            </span>
          </div>
        </div>

        {mfaChallenge && (
          <React.Suspense fallback={null}><MFAChallengeView
            challenge={mfaChallenge.challenge}
            email={mfaChallenge.email}
            apiBase={API_BASE}
            onCancel={() => { setMfaChallenge(null); setLoginError(null); }}
            onVerified={handleMFAVerified}
          /></React.Suspense>
        )}
        {mfaSetupPending && (
          <React.Suspense fallback={null}><MFAOnboardingModal
            setupToken={mfaSetupPending.setupToken}
            email={mfaSetupPending.email}
            apiBase={API_BASE}
            onCancel={() => { setMfaSetupPending(null); setLoginError(null); }}
            onCompleted={(verifiedData) => {
              const pending = mfaSetupPending;
              setMfaSetupPending(null);
              finalizeLogin(verifiedData, pending?.slug || null);
            }}
          /></React.Suspense>
        )}
      </div>
    );
  
};

export default MobilePlatformLoginGate;
