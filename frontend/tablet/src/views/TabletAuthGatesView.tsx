import React from 'react';
import { CatalogFieldError } from '../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../shared/catalog/catalogFieldValidationStyles';
import { buildPublicStorePath } from '../../../shared/custom-domain/hostContext';
import { smartBack } from '../utils/navigation';
import { AlertCircle, ArrowLeft, ArrowRight, Home, Lock, Mail, ShieldAlert, ShieldCheck, Sparkles, Store } from 'lucide-react';

export interface TabletAuthGatesViewProps {
  mode: 'platform_denied' | 'platform_login' | 'store_admin_login' | 'general_login';
  activeSlug: any;
  currentUser: any;
  dynamicPlatformDarkLogo: any;
  dynamicPlatformLightLogo: any;
  handleGoogleSSO: any;
  handleLoginSubmit: any;
  handleLogout: any;
  loginEmail: any;
  loginError: any;
  loginFieldErrors: any;
  loginLoading: any;
  loginPassword: any;
  loginRedirectPortal: any;
  merchantSlug: any;
  navigateTo: any;
  openForgotPasswordModal: any;
  platformBranding: any;
  setLoginEmail: any;
  setLoginError: any;
  setLoginFieldErrors: any;
  setLoginPassword: any;
  storeInfo: any;
}

export const TabletAuthGatesView: React.FC<TabletAuthGatesViewProps> = ({
  mode,
  activeSlug,
  currentUser,
  dynamicPlatformDarkLogo,
  dynamicPlatformLightLogo,
  handleGoogleSSO,
  handleLoginSubmit,
  handleLogout,
  loginEmail,
  loginError,
  loginFieldErrors,
  loginLoading,
  loginPassword,
  loginRedirectPortal,
  merchantSlug,
  navigateTo,
  openForgotPasswordModal,
  platformBranding,
  setLoginEmail,
  setLoginError,
  setLoginFieldErrors,
  setLoginPassword,
  storeInfo,
}) => {
  if (mode === 'platform_denied') {
    return (
          <div style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'var(--bg-deep)',
            color: 'var(--text-primary)',
            padding: '2rem'
          }}>
            <div style={{
              width: '100%',
              maxWidth: '520px',
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1.25rem',
              border: '1px solid var(--border-light)',
              padding: '2.5rem',
              boxShadow: 'var(--shadow-premium)',
              textAlign: 'center'
            }}>
              <div style={{
                width: '60px',
                height: '60px',
                borderRadius: '1.15rem',
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.28)',
                color: 'var(--status-danger-text, #b91c1c)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1.25rem'
              }}>
                <ShieldAlert size={30} />
              </div>
              <h1 style={{ fontSize: '1.35rem', fontWeight: 800, margin: '0 0 0.5rem 0' }}>
                Akses Dibatasi — Staf Platform
              </h1>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', margin: '0 0 1.5rem 0', lineHeight: 1.6 }}>
                Akun Anda saat ini (<strong>{currentUser?.email || 'Merchant'}</strong>) terdaftar sebagai merchant/penjual, bukan staf pengelola platform Catavor.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => navigateTo(merchantSlug ? `/${merchantSlug}/admin` : '/')}
                  style={{
                    minHeight: '48px',
                    padding: '0.75rem 1.25rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--primary)',
                    color: 'var(--on-primary, #ffffff)',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.95rem',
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
                    backgroundColor: 'var(--bg-deep)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-light)',
                    fontWeight: 600,
                    fontSize: '0.9rem',
                    cursor: 'pointer'
                  }}
                >
                  Keluar &amp; Masuk Akun Pengelola
                </button>
                <button
                  type="button"
                  onClick={() => smartBack('/')}
                  style={{
                    minHeight: '44px',
                    background: 'transparent',
                    color: 'var(--text-muted)',
                    border: 'none',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    marginTop: '0.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem'
                  }}
                >
                  <Home size={16} />
                  <span>Kembali ke Halaman Utama</span>
                </button>
              </div>
            </div>
          </div>
        );
  }
  if (mode === 'platform_login') {
    return (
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
            {dynamicPlatformDarkLogo ? (
              <img
                src={dynamicPlatformDarkLogo}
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
              marginBottom: '1.5rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span style={{ lineHeight: 1.45 }}>{loginError}</span>
              </div>
              {loginRedirectPortal && (
                <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px dashed rgba(239, 68, 68, 0.3)' }}>
                  <button
                    type="button"
                    onClick={() => {
                      navigateTo(loginRedirectPortal);
                    }}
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

          <form noValidate onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            <div data-field-key="login_email">
              <label htmlFor="tablet-staff-login-email" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '0.4rem' }}>
                Email Akun Pengelola
              </label>
              <input
                id="tablet-staff-login-email"
                type="email"
                autoComplete="email"
                placeholder="staf@catavor.com"
                value={loginEmail}
                onChange={(e) => {
                  setLoginEmail(e.target.value);
                  if (loginFieldErrors.email) setLoginFieldErrors((prev: any) => ({ ...prev, email: undefined }));
                }}
                style={{
                  width: '100%',
                  minHeight: '48px',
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
              <label htmlFor="tablet-staff-login-password" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '0.4rem' }}>
                Kata Sandi
              </label>
              <input
                id="tablet-staff-login-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={loginPassword}
                onChange={(e) => {
                  setLoginPassword(e.target.value);
                  if (loginFieldErrors.password) setLoginFieldErrors((prev: any) => ({ ...prev, password: undefined }));
                }}
                style={{
                  width: '100%',
                  minHeight: '48px',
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
                minHeight: '48px',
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
                smartBack('/');
              }}
              style={{
                width: '100%',
                minHeight: '44px',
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
              <span>Kembali ke Halaman Utama</span>
            </button>
          </form>
        </div>
      </main>
    );
  }
  if (mode === 'store_admin_login') {
    return (
        <main className="catavor-store-login-shell" style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'transparent',
          color: 'var(--text-primary)',
          padding: '2rem 1.5rem',
          boxSizing: 'border-box'
        }}>
          <div className="catavor-store-login-card" style={{
            width: '100%',
            maxWidth: '440px',
            backgroundColor: 'var(--bg-card)',
            borderRadius: '1.25rem',
            border: '1px solid var(--border-light)',
            padding: '2.5rem 2.25rem',
            boxShadow: 'var(--shadow-premium)',
            boxSizing: 'border-box'
          }}>
            <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
              <div style={{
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
                overflow: 'hidden'
              }}>
                {storeInfo?.logo_url ? (
                  <img src={storeInfo.logo_url} alt={storeInfo.title || activeSlug || ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <Store size={28} />
                )}
              </div>
              <h1 className="catavor-login-title" style={{
                fontSize: '1.35rem',
                fontWeight: 800,
                color: 'var(--text-primary)',
                margin: '0 0 0.35rem 0',
                letterSpacing: '-0.02em',
                fontFamily: 'var(--font-heading)'
              }}>
                Login Administrator
              </h1>
              <p style={{
                fontSize: '0.84rem',
                color: 'var(--text-secondary)',
                margin: 0,
                lineHeight: 1.5
              }}>
                Kelola etalase katalog &amp; pesanan {storeInfo?.title ? `"${storeInfo.title}"` : activeSlug ? `"${activeSlug}"` : 'bisnis Anda'}
              </p>
              <div style={{ marginTop: '0.65rem' }}>
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.2rem 0.65rem',
                  borderRadius: '999px',
                  backgroundColor: 'var(--primary-glow)',
                  color: 'var(--primary-strong, var(--primary))',
                  border: '1px solid var(--border-light)',
                  fontSize: '0.72rem',
                  fontWeight: 700
                }}>
                  <ShieldCheck size={13} />
                  <span>Panel Pengelola Toko</span>
                </span>
              </div>
            </div>

            {loginError && (
              <div style={{
                padding: '0.85rem 1rem',
                borderRadius: '0.75rem',
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: 'var(--status-danger-text, #b91c1c)',
                fontSize: '0.82rem',
                fontWeight: 600,
                marginBottom: '1.25rem',
                lineHeight: 1.45
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                  <AlertCircle size={17} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{loginError}</span>
                </div>
                {loginRedirectPortal && (
                  <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px dashed rgba(239, 68, 68, 0.3)' }}>
                    <button
                      type="button"
                      onClick={() => navigateTo(loginRedirectPortal)}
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

            <form noValidate onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              <button
                type="button"
                onClick={handleGoogleSSO}
                disabled={loginLoading}
                style={{
                  width: '100%',
                  minHeight: '46px',
                  padding: '0.75rem 1rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1.5px solid var(--border-light)',
                  color: 'var(--text-primary)',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.65rem',
                  cursor: loginLoading ? 'not-allowed' : 'pointer',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                  transition: 'all 0.15s ease'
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

              <div style={{ display: 'flex', alignItems: 'center', margin: '0.2rem 0', gap: '0.75rem' }}>
                <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-light)' }} />
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800, letterSpacing: '0.06em' }}>ATAU MASUK MANUAL</span>
                <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-light)' }} />
              </div>

              <div data-field-key="login_email">
                <label htmlFor="tablet-merchant-login-email" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.4rem' }}>
                  Email Administrator
                </label>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  padding: '0 0.95rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1.5px solid var(--border-light)',
                  minHeight: '46px',
                  ...catalogInvalidInputStyle(loginFieldErrors.email)
                }}>
                  <Mail size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  <input
                    id="tablet-merchant-login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="nama@email.com"
                    value={loginEmail}
                    onChange={(e) => {
                      setLoginEmail(e.target.value);
                      if (loginFieldErrors.email) setLoginFieldErrors((prev: any) => ({ ...prev, email: undefined }));
                    }}
                    style={{
                      flex: 1,
                      minHeight: '44px',
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-primary)',
                      fontSize: '0.9rem',
                      outline: 'none',
                      width: '100%'
                    }}
                  />
                </div>
                <CatalogFieldError message={loginFieldErrors.email} />
              </div>

              <div data-field-key="login_password">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                  <label htmlFor="tablet-merchant-login-password" style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                    Kata Sandi
                  </label>
                  <button
                    type="button"
                    onClick={() => openForgotPasswordModal(loginEmail || '')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--primary-strong, var(--primary))',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      padding: '0.25rem 0',
                      minHeight: '44px'
                    }}
                  >
                    Lupa Kata Sandi?
                  </button>
                </div>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  padding: '0 0.95rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1.5px solid var(--border-light)',
                  minHeight: '46px',
                  ...catalogInvalidInputStyle(loginFieldErrors.password)
                }}>
                  <Lock size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  <input
                    id="tablet-merchant-login-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi..."
                    value={loginPassword}
                    onChange={(e) => {
                      setLoginPassword(e.target.value);
                      if (loginFieldErrors.password) setLoginFieldErrors((prev: any) => ({ ...prev, password: undefined }));
                    }}
                    style={{
                      flex: 1,
                      minHeight: '44px',
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-primary)',
                      fontSize: '0.9rem',
                      outline: 'none',
                      width: '100%'
                    }}
                  />
                </div>
                <CatalogFieldError message={loginFieldErrors.password} />
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                style={{
                  width: '100%',
                  minHeight: '46px',
                  padding: '0.8rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'var(--primary)',
                  color: 'var(--on-primary, #ffffff)',
                  border: 'none',
                  fontWeight: 800,
                  fontSize: '0.92rem',
                  cursor: loginLoading ? 'not-allowed' : 'pointer',
                  boxShadow: '0 4px 14px var(--primary-glow)',
                  transition: 'all 0.2s ease',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  marginTop: '0.25rem'
                }}
              >
                {loginLoading ? 'Memverifikasi...' : 'Masuk Dashboard'}
              </button>

              <button
                type="button"
                onClick={() => navigateTo(activeSlug ? buildPublicStorePath(activeSlug) : '/')}
                style={{
                  width: '100%',
                  minHeight: '44px',
                  background: 'transparent',
                  color: 'var(--text-muted)',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  marginTop: '0.25rem'
                }}
              >
                <ArrowLeft size={15} />
                <span>Kembali ke Katalog Publik {activeSlug ? `(${activeSlug})` : ''}</span>
              </button>
            </form>
          </div>
        </main>
      );
  }
  return (
      <main style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'var(--bg-deep)',
        color: 'var(--text-primary)',
        padding: '2rem'
      }}>
        <div style={{
          width: '100%',
          maxWidth: '460px',
          backgroundColor: 'var(--bg-card)',
          borderRadius: '1.25rem',
          border: '1px solid var(--border-light)',
          padding: '2.5rem',
          boxShadow: 'var(--shadow-premium)'
        }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            {dynamicPlatformLightLogo ? (
              <img
                src={dynamicPlatformLightLogo}
                alt={platformBranding.siteTitle || 'Catavor'}
                style={{ height: '48px', maxWidth: '210px', objectFit: 'contain', display: 'block', margin: '0 auto 1rem auto' }}
              />
            ) : (
              <div style={{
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
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.1)'
              }}>
                <Store size={28} />
              </div>
            )}
            <h1 style={{ fontSize: '1.35rem', fontWeight: 800, margin: '0 0 0.5rem 0' }}>
              Masuk Administrator
            </h1>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', margin: 0 }}>
              Kelola profil katalog & pesanan bisnis Anda
            </p>
          </div>

          {loginError && (
            <div style={{
              padding: '0.85rem 1rem',
              borderRadius: '0.5rem',
              backgroundColor: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: 'var(--status-danger-text, #b91c1c)',
              fontSize: '0.85rem',
              marginBottom: '1.25rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span style={{ lineHeight: 1.45 }}>{loginError}</span>
              </div>
              {loginRedirectPortal && (
                <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px dashed rgba(239, 68, 68, 0.3)' }}>
                  <button
                    type="button"
                    onClick={() => {
                      navigateTo(loginRedirectPortal);
                    }}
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

          <form noValidate onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            <button
              type="button"
              onClick={handleGoogleSSO}
              disabled={loginLoading}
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
                cursor: loginLoading ? 'not-allowed' : 'pointer'
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              Masuk dengan Google
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', margin: '0.25rem 0' }}>
              <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-light)' }} />
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em' }}>ATAU MASUK MANUAL</span>
              <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-light)' }} />
            </div>

            <div data-field-key="login_email">
              <label htmlFor="tablet-general-login-email" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                Email Administrator
              </label>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                padding: '0 1rem',
                borderRadius: '0.65rem',
                backgroundColor: 'var(--bg-deep)',
                border: '1px solid var(--border-light)',
                minHeight: '48px',
                ...catalogInvalidInputStyle(loginFieldErrors.email)
              }}>
                <Mail size={18} color="var(--text-muted)" />
                <input
                  id="tablet-general-login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="nama@email.com"
                  value={loginEmail}
                  onChange={(e) => {
                    setLoginEmail(e.target.value);
                    if (loginFieldErrors.email) setLoginFieldErrors((prev: any) => ({ ...prev, email: undefined }));
                  }}
                  style={{
                    flex: 1,
                    minHeight: '46px',
                    height: '46px',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    fontSize: '0.92rem',
                    outline: 'none'
                  }}
                />
              </div>
              <CatalogFieldError message={loginFieldErrors.email} />
            </div>

            <div data-field-key="login_password">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <label htmlFor="tablet-general-login-password" style={{ fontSize: '0.82rem', fontWeight: 600, margin: 0 }}>
                  Kata Sandi
                </label>
                <button
                  type="button"
                  onClick={() => openForgotPasswordModal(loginEmail || '')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--primary-strong, var(--primary))',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    padding: '0.25rem 0',
                    minHeight: '44px'
                  }}
                >
                  Lupa Kata Sandi?
                </button>
              </div>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                padding: '0 1rem',
                borderRadius: '0.65rem',
                backgroundColor: 'var(--bg-deep)',
                border: '1px solid var(--border-light)',
                minHeight: '48px',
                ...catalogInvalidInputStyle(loginFieldErrors.password)
              }}>
                <Lock size={18} color="var(--text-muted)" />
                <input
                  id="tablet-general-login-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi..."
                  value={loginPassword}
                  onChange={(e) => {
                    setLoginPassword(e.target.value);
                    if (loginFieldErrors.password) setLoginFieldErrors((prev: any) => ({ ...prev, password: undefined }));
                  }}
                  style={{
                    flex: 1,
                    minHeight: '46px',
                    height: '46px',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    fontSize: '0.92rem',
                    outline: 'none'
                  }}
                />
              </div>
              <CatalogFieldError message={loginFieldErrors.password} />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              style={{
                minHeight: '48px',
                padding: '0.75rem',
                borderRadius: '0.65rem',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                border: 'none',
                fontWeight: 700,
                fontSize: '0.95rem',
                cursor: loginLoading ? 'not-allowed' : 'pointer',
                marginTop: '0.5rem',
                boxShadow: '0 4px 14px rgba(37, 99, 235, 0.3)',
                transition: 'all 0.15s ease'
              }}
            >
              {loginLoading ? 'Memproses...' : 'Masuk Dashboard'}
            </button>

            <button
              type="button"
              onClick={() => smartBack('/')}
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
                gap: '0.45rem'
              }}
            >
              <ArrowLeft size={16} />
              <span>Kembali ke Halaman Utama</span>
            </button>

            <div style={{ textAlign: 'center', marginTop: '0.85rem', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Belum punya akun katalog?{' '}
              <button
                type="button"
                onClick={() => navigateTo('/register')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--primary-strong, var(--primary))',
                  fontWeight: 800,
                  cursor: 'pointer',
                  padding: '0.25rem 0',
                  minHeight: '44px',
                  fontSize: '0.84rem'
                }}
              >
                Daftar Baru
              </button>
            </div>
          </form>
        </div>
      </main>
    );
};

export default TabletAuthGatesView;
