import { isPlatformAdmin, isSuperAdmin, getRoleBadge } from '../../utils/rbac';
import { ShieldAlert, Store, ShieldCheck, AlertCircle, ArrowRight, ArrowUpRight, Mail, Lock, ArrowLeft, CheckCircle2, Scale, MessageSquare, Clock, Loader2, RefreshCw, ChevronDown, ChevronLeft, ChevronRight, Loader, Layers, Package, Sparkles, Crown, TrendingUp, Users, Eye, Zap, Megaphone, Palette, UserCheck, HelpCircle, Share2, Shield, Search, Star, X, XCircle, HardDriveDownload, SlidersHorizontal, Check, Archive, Edit3 } from 'lucide-react';
import {
  MerchantComplianceWidget,
  MerchantSuspendTimelineCard,
} from '../../../../shared/compliance/MerchantComplianceComponents';
import { isProductFeatured, resolvePrimaryImageFocus, resolveProductPromoDisplay } from '../../../../shared/catalog/productFocusAndPromo';
import { CatalogFieldError } from '../../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../../shared/catalog/catalogFieldValidationStyles';
import { PendingPaymentBanner } from '../../../../shared/finance/PendingPaymentBanner';
import { resolveEnabledPaymentFamilies } from '../../../../shared/finance/checkoutPaymentUtils';
import { formatCompactNumber, DEFAULT_PRODUCT_PLACEHOLDER } from '../../utils/mobileAppConstants';
import { FEATURE_MERCHANT_SPONSORED_ADS_ENABLED } from '../../../../shared/monetization/featureFlags';
import { MobileQuotaWidget } from '../MobileQuotaWidget';
import { getItemModerationMeta } from '../../../../shared/moderation/itemModerationBadge';
import { applyThumbnailErrorFallback, toProductCardThumbnailUrl } from '../../../../shared/media/productThumbnailUrl';
import React from 'react';
import { API_BASE } from '../../utils/apiClient';
import { appendViewParam } from '../../utils/authSync';
import { QRCodeMobileSubPage } from './MobileStoreSettingsBuilders';

const PlatformRolePortal = React.lazy(() => import('../PlatformRolePortal').then((m) => ({ default: m.PlatformRolePortal })));
const AnalyticsPage = React.lazy(() => import('../AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })));
const SubscriptionPage = React.lazy(() => import('../SubscriptionModal').then((m) => ({ default: m.SubscriptionPage })));
const MerchantAdsView = React.lazy(() => import('../../../../shared/monetization/MerchantAdsView').then((m) => ({ default: m.MerchantAdsView })));
const AdminRBACManagement = React.lazy(() => import('../AdminRBACManagement').then((m) => ({ default: m.AdminRBACManagement })));

const MobileMerchantSettingsView = React.lazy(() => import('./MobileMerchantSettingsView').then((m) => ({ default: m.MobileMerchantSettingsView })));
const MobileMerchantNotificationsView = React.lazy(() => import('./MobileMerchantNotificationsView').then((m) => ({ default: m.MobileMerchantNotificationsView })));
const MobileMerchantHelpView = React.lazy(() => import('./MobileMerchantHelpView').then((m) => ({ default: m.MobileMerchantHelpView })));

export interface MobileMerchantAdminShellProps {
  ctx: Record<string, any>;
}

export const MobileMerchantAdminShell: React.FC<MobileMerchantAdminShellProps> = ({ ctx }) => {
  const {
    activeTab,
    adminActiveFilter,
    adminClassFilter,
    adminProductTypeFilter,
    adminSearch,
    adminSortBy,
    adminSubTab,
    adminUser,
    analyticsData,
    analyticsLoading,
    analyticsPeriod,
    catalogMetrics,
    extendingActivity,
    fetchAnalytics,
    fetchMyQuota,
    firstPasswordError,
    firstPasswordFieldErrors,
    firstPasswordForm,
    firstPasswordLoading,
    formatRupiah,
    getStoreSlug,
    handleExtendStoreActivity,
    handleFirstPasswordSubmit,
    handleGoogleSSO,
    handleLoginSubmit,
    handleLogout,
    handleStableLogout,
    handleStartOrOpenAppeal,
    initialProofOrder,
    initialProofUrl,
    initialSubscriptionOrders,
    isPasswordChanged,
    isReservedStoreSlug,
    isServerAdminFiltering,
    isStartingAppeal,
    isStoreOwner,
    isSuspendedAccountState,
    itemsPage,
    loadData,
    loginError,
    loginFieldErrors,
    loginForm,
    loginLoading,
    loginRedirectPortal,
    mobileSubPageView,
    openArchiveConfirmModal,
    openCreateSheet,
    openDetailsSheet,
    openEditSheet,
    openForgotPasswordModal,
    openStoreChooserModal,
    paginatedAdminItems,
    platformSettings,
    serverAdminTotal,
    setAdminActiveFilter,
    setAdminClassFilter,
    setAdminProductTypeFilter,
    setAdminSearch,
    setAdminSortBy,
    setAdminSubTab,
    setAnalyticsPeriod,
    setFirstPasswordFieldErrors,
    setFirstPasswordForm,
    setItemsPage,
    setLoginFieldErrors,
    setLoginForm,
    setMobileSettingsTab,
    setMobileSubPageView,
    setProfileSubTab,
    setShowAdminFilterSheet,
    setShowExportSheet,
    settings,
    showToast,
    storeQuota,
    storeSlug,
    subscriptionPlans,
    suspendedAppealInfo,
    themeMode,
    token,
    totalAdminPages,
    totalCatalogItemsCount,
    unreadTicketsCount,
    userStores,
  } = ctx;
  return (
    <>
      {activeTab === 'admin' && (
                      token && isPlatformAdmin(adminUser) ? (
                        /* DEDICATED PLATFORM CENTRAL MANAGEMENT CONSOLE (MOBILE) */
                        <div style={{ padding: '0.75rem 0.5rem 5rem 0.5rem', width: '100%' }}>
                          <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat...</div>}><PlatformRolePortal
                            token={token || ''}
                            currentUser={adminUser}
                            onLogout={handleStableLogout}
                          /></React.Suspense>
                        </div>
                      ) : token && !isStoreOwner ? (
                        /* 403 FORBIDDEN ACCESS CARD FOR OTHER STORE OWNER */
                        <div className="glass-panel animate-fade-in" style={{ padding: '1.75rem 1.25rem', marginTop: '2rem', textAlign: 'center' }}>
                          <div style={{ width: '56px', height: '56px', borderRadius: '50%', backgroundColor: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem', color: 'var(--status-danger-text, #b91c1c)' }}>
                            <ShieldAlert size={28} />
                          </div>

                          <span style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--status-danger-text, #b91c1c)', textTransform: 'uppercase', letterSpacing: '0.1em', display: 'block', marginBottom: '0.2rem' }}>
                            403 • Akses Admin Ditolak
                          </span>

                          <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                            Izin Pengelola Tidak Ditemukan
                          </h2>

                          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', lineHeight: 1.5, marginBottom: '1.5rem' }}>
                            Anda terautentikasi sebagai pengelola katalog <strong style={{ color: 'var(--primary-strong, var(--primary))' }}>"{adminUser?.store_slug || 'lain'}"</strong>, tetapi mencoba mengakses panel admin katalog <strong style={{ color: 'var(--status-danger-text, #b91c1c)' }}>"{storeSlug}"</strong>. Anda tidak memiliki wewenang untuk mengelola atau melihat data sensitif katalog ini.
                          </p>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                            {adminUser?.store_slug && (
                              <button
                                type="button"
                                className="btn-full btn-primary"
                                onClick={() => window.location.href = `/${adminUser.store_slug}/admin`}
                                style={{ minHeight: '46px', padding: '0.7rem', fontSize: '0.82rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
                              >
                                <span>Ke Dashboard Katalog Saya ({adminUser.store_slug})</span>
                                <ArrowRight size={15} />
                              </button>
                            )}

                            <button
                              type="button"
                              className="btn-full btn-secondary"
                              onClick={handleLogout}
                              style={{ minHeight: '44px', padding: '0.7rem', fontSize: '0.8rem', fontWeight: 600 }}
                            >
                              Keluar Sesi / Ganti Akun
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const target = storeSlug && !isReservedStoreSlug(storeSlug) ? `/${storeSlug}` : '/';
                                window.location.href = target;
                              }}
                              style={{ minHeight: '44px', padding: '0.5rem 0.75rem', background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '0.75rem', cursor: 'pointer', marginTop: '0.25rem', textDecoration: 'underline' }}
                            >
                              Kembali ke Katalog Publik {storeSlug && !isReservedStoreSlug(storeSlug) ? storeSlug : ''}
                            </button>
                          </div>
                        </div>
                      ) : !token ? (
                        /* ADMIN LOGIN (MOBILE - DYNAMIC HIGH-CONTRAST DESIGN - PURE FORM WITHOUT HEADER) */
                        <div className="catavor-store-login-shell" style={{
                          minHeight: '100vh',
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: 'transparent',
                          color: 'var(--text-primary)',
                          padding: '2rem 1rem',
                          boxSizing: 'border-box'
                        }}>
                          <div style={{
                            width: '100%',
                            maxWidth: '400px',
                            backgroundColor: 'var(--bg-card)',
                            borderRadius: '1.25rem',
                            border: '1px solid var(--border-light)',
                            padding: '2rem 1.5rem',
                            boxShadow: 'var(--shadow-premium)',
                            boxSizing: 'border-box'
                          }} className="animate-fade-in catavor-store-login-card">
                            <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                              <div style={{
                                width: '52px',
                                height: '52px',
                                borderRadius: '1rem',
                                backgroundColor: 'var(--primary-glow)',
                                border: '1.5px solid var(--border-light)',
                                color: 'var(--primary)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                margin: '0 auto 0.75rem auto',
                                overflow: 'hidden'
                              }}>
                                {settings?.store_logo_url ? (
                                  <img src={settings.store_logo_url} alt={settings.store_title || storeSlug || ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : (
                                  <Store size={26} />
                                )}
                              </div>
                              <h1 className="catavor-login-title" style={{
                                fontSize: '1.25rem',
                                fontWeight: 800,
                                color: 'var(--text-primary)',
                                margin: '0 0 0.35rem 0',
                                letterSpacing: '-0.02em',
                                fontFamily: 'var(--font-heading, "Outfit", sans-serif)'
                              }}>
                                Login Administrator
                              </h1>
                              <p style={{
                                fontSize: '0.82rem',
                                color: 'var(--text-secondary)',
                                margin: 0,
                                lineHeight: 1.45
                              }}>
                                Kelola etalase katalog &amp; pesanan {settings?.store_title ? `"${settings.store_title}"` : storeSlug ? `"${storeSlug}"` : 'bisnis Anda'}
                              </p>
                              <div style={{ marginTop: '0.6rem' }}>
                                <span style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  padding: '0.2rem 0.65rem',
                                  borderRadius: '999px',
                                  backgroundColor: 'var(--primary-glow)',
                                  color: 'var(--primary-strong, var(--primary))',
                                  border: '1px solid var(--border-light)',
                                  fontSize: '0.7rem',
                                  fontWeight: 700
                                }}>
                                  <ShieldCheck size={13} />
                                  <span>Panel Pengelola Toko</span>
                                </span>
                              </div>
                            </div>

                            {loginError && (
                              <div role="alert" style={{
                                padding: '0.75rem 0.95rem',
                                borderRadius: '0.75rem',
                                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                                border: '1px solid rgba(239, 68, 68, 0.35)',
                                color: 'var(--status-danger-text, #b91c1c)',
                                fontSize: '0.8rem',
                                fontWeight: 600,
                                marginBottom: '1.15rem',
                                lineHeight: 1.4
                              }}>
                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem' }}>
                                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                                  <span>{loginError}</span>
                                </div>
                                {loginRedirectPortal && (
                                  <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px dashed rgba(239, 68, 68, 0.3)' }}>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        window.location.href = loginRedirectPortal;
                                      }}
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

                            {/* Google SSO Login Button Mobile */}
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
                                fontSize: '0.86rem',
                                fontWeight: 700,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.65rem',
                                marginBottom: '0.9rem',
                                cursor: loginLoading ? 'not-allowed' : 'pointer',
                                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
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

                            <div style={{ display: 'flex', alignItems: 'center', margin: '0.2rem 0', gap: '0.65rem' }}>
                              <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-light)' }} />
                              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 800, letterSpacing: '0.06em' }}>ATAU MASUK MANUAL</span>
                              <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-light)' }} />
                            </div>

                            <form noValidate onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.85rem' }}>
                              <div data-field-key="login_email">
                                <label htmlFor="mobile-store-login-email" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
                                  Email Administrator
                                </label>
                                <div style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.65rem',
                                  padding: '0 0.9rem',
                                  borderRadius: '0.75rem',
                                  backgroundColor: 'var(--bg-deep)',
                                  border: '1.5px solid var(--border-light)',
                                  minHeight: '46px',
                                  ...catalogInvalidInputStyle(loginFieldErrors.email)
                                }}>
                                  <Mail size={17} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                                  <input
                                    id="mobile-store-login-email"
                                    type="email"
                                    autoComplete="email"
                                    placeholder="admin@catavor.com"
                                    value={loginForm.email}
                                    onChange={(e) => {
                                      setLoginForm({ ...loginForm, email: e.target.value });
                                      if (loginFieldErrors.email) setLoginFieldErrors((prev: any) => ({ ...prev, email: undefined }));
                                    }}
                                    style={{
                                      flex: 1,
                                      minHeight: '44px',
                                      background: 'transparent',
                                      border: 'none',
                                      color: 'var(--text-primary)',
                                      fontSize: '0.88rem',
                                      outline: 'none',
                                      width: '100%'
                                    }}
                                  />
                                </div>
                                <CatalogFieldError message={loginFieldErrors.email} />
                              </div>

                              <div data-field-key="login_password">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                                  <label htmlFor="mobile-store-login-password" style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                                    Kata Sandi
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => openForgotPasswordModal(loginForm.email || '')}
                                    style={{ background: 'none', border: 'none', padding: '0 0.25rem', minHeight: '44px', display: 'inline-flex', alignItems: 'center', fontSize: '0.74rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, cursor: 'pointer' }}
                                  >
                                    Lupa Kata Sandi?
                                  </button>
                                </div>
                                <div style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.65rem',
                                  padding: '0 0.9rem',
                                  borderRadius: '0.75rem',
                                  backgroundColor: 'var(--bg-deep)',
                                  border: '1.5px solid var(--border-light)',
                                  minHeight: '46px',
                                  ...catalogInvalidInputStyle(loginFieldErrors.password)
                                }}>
                                  <Lock size={17} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                                  <input
                                    id="mobile-store-login-password"
                                    type="password"
                                    autoComplete="current-password"
                                    placeholder="••••••••"
                                    value={loginForm.password}
                                    onChange={(e) => {
                                      setLoginForm({ ...loginForm, password: e.target.value });
                                      if (loginFieldErrors.password) setLoginFieldErrors((prev: any) => ({ ...prev, password: undefined }));
                                    }}
                                    style={{
                                      flex: 1,
                                      minHeight: '44px',
                                      background: 'transparent',
                                      border: 'none',
                                      color: 'var(--text-primary)',
                                      fontSize: '0.88rem',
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
                                  padding: '0.75rem',
                                  borderRadius: '0.75rem',
                                  backgroundColor: 'var(--primary)',
                                  color: 'var(--on-primary, #ffffff)',
                                  border: 'none',
                                  fontWeight: 800,
                                  fontSize: '0.9rem',
                                  cursor: loginLoading ? 'not-allowed' : 'pointer',
                                  boxShadow: '0 4px 14px var(--primary-glow)',
                                  transition: 'all 0.2s ease',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '0.45rem',
                                  marginTop: '0.2rem'
                                }}
                              >
                                {loginLoading ? 'Memverifikasi...' : 'Masuk ke Dashboard'}
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  const target = storeSlug && !isReservedStoreSlug(storeSlug) ? `/${storeSlug}` : '/';
                                  window.location.href = target;
                                }}
                                style={{
                                  width: '100%',
                                  minHeight: '44px',
                                  background: 'transparent',
                                  color: 'var(--text-muted)',
                                  border: 'none',
                                  fontSize: '0.8rem',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '0.4rem',
                                  marginTop: '0.2rem'
                                }}
                              >
                                <ArrowLeft size={15} />
                                <span>Kembali ke Katalog Publik {settings?.store_title || storeSlug ? `(${settings?.store_title || storeSlug})` : ''}</span>
                              </button>
                            </form>
                          </div>
                        </div>
                      ) : (!isPasswordChanged && adminUser?.email === 'admin@catavor.local' && adminUser?.is_password_changed === false) ? (
                        /* FIRST TIME PASSWORD (MOBILE) */
                        <div className="glass-panel animate-fade-in" style={{ padding: '1.5rem', marginTop: '1.5rem' }}>
                          <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                            <Lock size={32} style={{ color: 'var(--secondary)', marginBottom: '0.5rem' }} />
                            <h2 style={{ fontSize: '1.1rem' }}>Ganti Password Pertama Kali</h2>
                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginTop: '0.25rem' }}>
                              Demi alasan keamanan, silakan ganti password bawaan seeder terlebih dahulu.
                            </p>
                          </div>

                          {firstPasswordError && (
                            <div role="alert" className="alert-box alert-success" style={{ background: 'rgba(239, 68, 68, 0.1)', color: 'var(--status-danger-text, #b91c1c)', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                              {firstPasswordError}
                            </div>
                          )}

                          <form noValidate onSubmit={handleFirstPasswordSubmit}>
                            <div className="form-group" data-field-key="first_pwd_name">
                              <label htmlFor="mobile-first-pwd-name" className="form-label">Nama Admin</label>
                              <input
                                id="mobile-first-pwd-name"
                                type="text"
                                autoComplete="name"
                                className="form-input"
                                value={firstPasswordForm.name}
                                onChange={(e) => {
                                  setFirstPasswordForm({ ...firstPasswordForm, name: e.target.value });
                                  if (firstPasswordFieldErrors.name) setFirstPasswordFieldErrors((prev: any) => ({ ...prev, name: undefined }));
                                }}
                                style={{ minHeight: '46px', ...catalogInvalidInputStyle(firstPasswordFieldErrors.name) }}
                              />
                              <CatalogFieldError message={firstPasswordFieldErrors.name} />
                            </div>
                            <div className="form-group" data-field-key="first_pwd_email">
                              <label htmlFor="mobile-first-pwd-email" className="form-label">Email Admin</label>
                              <input
                                id="mobile-first-pwd-email"
                                type="email"
                                autoComplete="email"
                                className="form-input"
                                value={firstPasswordForm.email}
                                onChange={(e) => {
                                  setFirstPasswordForm({ ...firstPasswordForm, email: e.target.value });
                                  if (firstPasswordFieldErrors.email) setFirstPasswordFieldErrors((prev: any) => ({ ...prev, email: undefined }));
                                }}
                                style={{ minHeight: '46px', ...catalogInvalidInputStyle(firstPasswordFieldErrors.email) }}
                              />
                              <CatalogFieldError message={firstPasswordFieldErrors.email} />
                            </div>
                            <div className="form-group" data-field-key="first_pwd_password">
                              <label htmlFor="mobile-first-pwd-new" className="form-label">Password Baru *</label>
                              <input
                                id="mobile-first-pwd-new"
                                type="password"
                                autoComplete="new-password"
                                className="form-input"
                                placeholder="Minimal 10 karakter..."
                                value={firstPasswordForm.password}
                                onChange={(e) => {
                                  setFirstPasswordForm({ ...firstPasswordForm, password: e.target.value });
                                  if (firstPasswordFieldErrors.password) setFirstPasswordFieldErrors((prev: any) => ({ ...prev, password: undefined }));
                                }}
                                style={{ minHeight: '46px', ...catalogInvalidInputStyle(firstPasswordFieldErrors.password) }}
                              />
                              <CatalogFieldError message={firstPasswordFieldErrors.password} />
                            </div>
                            <div className="form-group" style={{ marginBottom: '1.5rem' }} data-field-key="first_pwd_confirm_password">
                              <label htmlFor="mobile-first-pwd-confirm" className="form-label">Ulangi Password Baru *</label>
                              <input
                                id="mobile-first-pwd-confirm"
                                type="password"
                                autoComplete="new-password"
                                className="form-input"
                                placeholder="Ketik ulang password..."
                                value={firstPasswordForm.confirm_password}
                                onChange={(e) => {
                                  setFirstPasswordForm({ ...firstPasswordForm, confirm_password: e.target.value });
                                  if (firstPasswordFieldErrors.confirm_password) setFirstPasswordFieldErrors((prev: any) => ({ ...prev, confirm_password: undefined }));
                                }}
                                style={{ minHeight: '46px', ...catalogInvalidInputStyle(firstPasswordFieldErrors.confirm_password) }}
                              />
                              <CatalogFieldError message={firstPasswordFieldErrors.confirm_password} />
                            </div>
                            <button
                              type="submit"
                              className="btn-full btn-primary"
                              disabled={firstPasswordLoading}
                              style={{ minHeight: '46px' }}
                            >
                              {firstPasswordLoading ? 'Memproses...' : 'Ubah Password & Masuk'}
                            </button>
                          </form>
                        </div>
                      ) : (
                        /* ADMIN DASHBOARD (MOBILE - LOGGED IN & PASSWORD CHANGED) */
                        <div className="animate-fade-in" style={{ marginTop: '1rem' }}>
                          {isSuspendedAccountState && adminSubTab !== 'help' ? (
                            /* DEDICATED SUSPENDED STORE RESOLUTION HUB (ISOLATION MODE) */
                            <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingTop: '0.25rem' }}>
                              {/* Dedicated Resolution Card */}
                              <div
                                className="glass-panel animate-fade-in"
                                style={{
                                  padding: '1.75rem 1.25rem',
                                  borderRadius: '1.15rem',
                                  background: 'var(--bg-card)',
                                  border: '1px solid var(--border-light)',
                                  boxShadow: '0 8px 30px rgba(0, 0, 0, 0.08)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  alignItems: 'center',
                                  textAlign: 'center',
                                  gap: '1.1rem'
                                }}
                              >
                                {/* Shield Icon Badge */}
                                <div style={{
                                  width: '56px',
                                  height: '56px',
                                  borderRadius: '50%',
                                  backgroundColor: 'rgba(225, 29, 72, 0.08)',
                                  border: '1px solid rgba(225, 29, 72, 0.22)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: '#e11d48'
                                }}>
                                  <ShieldAlert size={28} />
                                </div>

                                {/* Title & Status Badge */}
                                <div>
                                  <div style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem',
                                    padding: '0.28rem 0.85rem',
                                    borderRadius: '999px',
                                    backgroundColor: 'rgba(225, 29, 72, 0.08)',
                                    color: 'var(--status-danger-text, #b91c1c)',
                                    fontSize: '0.7rem',
                                    fontWeight: 800,
                                    letterSpacing: '0.05em',
                                    textTransform: 'uppercase',
                                    marginBottom: '0.55rem',
                                    border: '1px solid rgba(225, 29, 72, 0.22)'
                                  }}>
                                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--status-danger-text, #b91c1c)' }} />
                                    Status: Profil Katalog Ditangguhkan
                                  </div>
                                  <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.45rem 0', letterSpacing: '-0.01em' }}>
                                    Operasional Profil Katalog Ditangguhkan
                                  </h3>
                                  <p style={{ margin: '0 0 0.85rem 0', fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.55, maxWidth: '340px' }}>
                                    {settings.suspension_reason === 'moderation_violation'
                                      ? 'Akses publik dan operasional profil katalog ini dinonaktifkan sementara oleh Tim Kepatuhan platform sehubungan dengan peninjauan kebijakan komunitas.'
                                      : 'Profil katalog ini dibekukan sementara karena peninjauan operasional atau masa aktif katalog.'}
                                  </p>

                                  {/* Clear Context: Catalog Profile vs User Gmail */}
                                  <div style={{
                                    padding: '0.75rem 0.95rem',
                                    borderRadius: '0.75rem',
                                    backgroundColor: 'rgba(59, 130, 246, 0.06)',
                                    border: '1px solid rgba(59, 130, 246, 0.22)',
                                    display: 'flex',
                                    alignItems: 'flex-start',
                                    gap: '0.65rem',
                                    textAlign: 'left',
                                    maxWidth: '340px'
                                  }}>
                                    <div style={{
                                      width: '22px',
                                      height: '22px',
                                      borderRadius: '50%',
                                      backgroundColor: 'rgba(59, 130, 246, 0.15)',
                                      color: '#3b82f6',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      flexShrink: 0,
                                      marginTop: '1px'
                                    }}>
                                      <CheckCircle2 size={13} />
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0, fontSize: '0.74rem', lineHeight: 1.45, color: 'var(--text-secondary)' }}>
                                      <strong style={{ color: 'var(--text-primary)' }}>Konteks:</strong> Kasus ini berlaku untuk <span style={{ color: 'var(--primary, #10b981)', fontWeight: 700 }}>Profil: {settings.store_title || storeSlug || 'Katalog'}</span> ({suspendedAppealInfo.caseId}), <em>bukan akun Google/Gmail pengguna</em>. Akun email Anda tetap aktif.
                                    </div>
                                  </div>
                                </div>

                                {/* Impact / Constraints Info Box */}
                                <div style={{
                                  width: '100%',
                                  padding: '0.85rem 1rem',
                                  borderRadius: '0.75rem',
                                  backgroundColor: 'var(--bg-card-hover, rgba(125, 125, 125, 0.05))',
                                  border: '1px solid var(--border-light)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.55rem',
                                  textAlign: 'left'
                                }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.78rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                                    <Lock size={15} style={{ color: '#e11d48', flexShrink: 0 }} />
                                    <span>Etalase publik disembunyikan dari pengunjung</span>
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.78rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                                    <Lock size={15} style={{ color: '#e11d48', flexShrink: 0 }} />
                                    <span>Penambahan dan pengubahan item ditangguhkan</span>
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.78rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                                    <Scale size={15} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                                    <span>Pusat klarifikasi &amp; obrolan banding dibuka</span>
                                  </div>
                                </div>

                                {/* Countdown Suspend + 3-Stage Appeal Timeline + SLA Estimate */}
                                <div style={{ width: '100%', textAlign: 'left' }}>
                                  <MerchantSuspendTimelineCard
                                    storeSlug={storeSlug || getStoreSlug?.() || settings?.slug}
                                    isDark={themeMode === 'dark'}
                                    onOpenAppealChat={() => handleStartOrOpenAppeal(false)}
                                  />
                                </div>

                                {/* Resolution CTA Action Area */}
                                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                                  {suspendedAppealInfo.activeAppeal ? (
                                    suspendedAppealInfo.isAppealRejected ? (
                                      <div style={{
                                        width: '100%',
                                        padding: '0.85rem 0.95rem',
                                        borderRadius: '0.75rem',
                                        backgroundColor: 'rgba(225, 29, 72, 0.08)',
                                        border: '1px solid rgba(225, 29, 72, 0.35)',
                                        display: 'flex',
                                        alignItems: 'flex-start',
                                        gap: '0.65rem',
                                        textAlign: 'left'
                                      }}>
                                        <div style={{
                                          width: '32px',
                                          height: '32px',
                                          borderRadius: '50%',
                                          backgroundColor: 'rgba(225, 29, 72, 0.14)',
                                          color: '#e11d48',
                                          border: '1px solid rgba(225, 29, 72, 0.3)',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          flexShrink: 0
                                        }}>
                                          <XCircle size={16} />
                                        </div>
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                          <div style={{ fontSize: '0.79rem', fontWeight: 800, color: '#be123c' }}>
                                            Permohonan Banding Ditolak (#{suspendedAppealInfo.activeAppeal.ticket_number})
                                          </div>
                                          {suspendedAppealInfo.decisionOfficialReason && (
                                            <div style={{ fontSize: '0.73rem', color: 'var(--text-primary)', lineHeight: 1.45, marginTop: '0.2rem' }}>
                                              <strong>Alasan Resmi:</strong> {suspendedAppealInfo.decisionOfficialReason}
                                            </div>
                                          )}
                                          {suspendedAppealInfo.appealPolicy && (
                                            <div style={{ fontSize: '0.7rem', color: suspendedAppealInfo.appealPolicy.can_reappeal ? 'var(--text-secondary)' : '#d97706', fontWeight: 600, marginTop: '0.25rem', lineHeight: 1.4 }}>
                                              {suspendedAppealInfo.appealPolicy.can_reappeal
                                                ? `Anda dapat mengajukan klarifikasi banding ulang (${suspendedAppealInfo.appealPolicy.attempt_count}/${suspendedAppealInfo.appealPolicy.max_attempts} percobaan terpakai).`
                                                : suspendedAppealInfo.appealPolicy.reappeal_blocked_reason}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    ) : (
                                    <div style={{
                                      width: '100%',
                                      padding: '0.85rem 0.95rem',
                                      borderRadius: '0.75rem',
                                      backgroundColor: 'var(--bg-card-hover, rgba(125, 125, 125, 0.05))',
                                      border: '1px solid var(--border-light)',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '0.65rem',
                                      textAlign: 'left'
                                    }}>
                                      <div style={{
                                        width: '32px',
                                        height: '32px',
                                        borderRadius: '50%',
                                        backgroundColor: suspendedAppealInfo.hasAdminReply ? 'var(--primary-glow)' : 'var(--bg-card)',
                                        color: 'var(--primary)',
                                        border: suspendedAppealInfo.hasAdminReply ? 'none' : '1px solid var(--border-light)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        flexShrink: 0
                                      }}>
                                        {suspendedAppealInfo.hasAdminReply ? <MessageSquare size={16} /> : <Clock size={16} />}
                                      </div>
                                      <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                          {suspendedAppealInfo.hasAdminReply ? 'Ada Tanggapan dari Tim Kepatuhan' : 'Permohonan Banding Sedang Ditinjau'}
                                        </div>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.45, marginTop: '0.1rem' }}>
                                          {suspendedAppealInfo.hasAdminReply
                                            ? 'Tim kepatuhan platform telah merespons permohonan Anda. Buka obrolan banding untuk membaca kelanjutan dialog.'
                                            : 'Obrolan banding untuk kasus ini telah aktif dan sedang diproses tim kepatuhan platform.'}
                                        </div>
                                      </div>
                                    </div>
                                    )
                                  ) : (
                                    <div style={{
                                      width: '100%',
                                      padding: '0.8rem 0.95rem',
                                      borderRadius: '0.75rem',
                                      backgroundColor: 'var(--bg-card-hover, rgba(125, 125, 125, 0.05))',
                                      border: '1px solid var(--border-light)',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '0.65rem',
                                      textAlign: 'left'
                                    }}>
                                      <Scale size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                                      <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                          Pengajuan Banding Kepatuhan Tersedia
                                        </div>
                                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.45, marginTop: '0.1rem' }}>
                                          Anda dapat memulai sesi obrolan banding resmi untuk meninjau kembali penangguhan profil katalog ini.
                                        </div>
                                      </div>
                                    </div>
                                  )}

                                  {/* Indikator Pesan Baru: Ditampilkan tepat di atas tombol banding jika ada pesan baru yang belum dibaca */}
                                  {suspendedAppealInfo.unreadCount > 0 && (
                                    <div style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.4rem',
                                      padding: '0.35rem 0.85rem',
                                      borderRadius: '999px',
                                      backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                      border: '1px solid rgba(239, 68, 68, 0.3)',
                                      color: '#ef4444',
                                      fontSize: '0.74rem',
                                      fontWeight: 800,
                                      boxShadow: '0 2px 8px rgba(239, 68, 68, 0.12)'
                                    }}>
                                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#ef4444', display: 'inline-block' }} />
                                      <span>
                                        {suspendedAppealInfo.unreadCount > 1
                                          ? `${suspendedAppealInfo.unreadCount} Pesan Baru Belum Dibaca`
                                          : '1 Pesan Baru Belum Dibaca'}
                                      </span>
                                    </div>
                                  )}

                                  {/* Instant Dormancy Self-Reactivation CTA when suspended due to inactivity */}
                                  {settings.suspension_reason === 'dormancy' && (
                                    <button
                                      type="button"
                                      data-testid="btn-mobile-dormancy-reactivate"
                                      className="btn-primary"
                                      disabled={extendingActivity}
                                      onClick={handleExtendStoreActivity}
                                      style={{
                                        width: '100%',
                                        minHeight: '44px',
                                        padding: '0.85rem 1.25rem',
                                        borderRadius: '0.75rem',
                                        fontSize: '0.86rem',
                                        fontWeight: 800,
                                        backgroundColor: '#047857',
                                        color: '#ffffff',
                                        border: 'none',
                                        cursor: extendingActivity ? 'not-allowed' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '0.5rem',
                                        boxShadow: '0 4px 18px rgba(16, 185, 129, 0.28)',
                                        transition: 'all 0.2s ease',
                                        opacity: extendingActivity ? 0.7 : 1
                                      }}
                                    >
                                      {extendingActivity ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
                                      <span>{extendingActivity ? 'Mengaktifkan Kembali...' : 'Aktifkan Kembali Katalog Gratis (1-Klik)'}</span>
                                    </button>
                                  )}

                                  {/* Action CTA Button: Label dinamis tanpa teks Pesan Baru */}
                                  <button
                                    type="button"
                                    className={settings.suspension_reason === 'dormancy' ? '' : 'btn-primary'}
                                    disabled={isStartingAppeal}
                                    onClick={() => handleStartOrOpenAppeal(false)}
                                    style={{
                                      width: '100%',
                                      minHeight: '44px',
                                      padding: '0.85rem 1.25rem',
                                      borderRadius: '0.75rem',
                                      fontSize: '0.86rem',
                                      fontWeight: 800,
                                      backgroundColor: settings.suspension_reason === 'dormancy' ? 'var(--bg-deep)' : 'var(--primary)',
                                      color: settings.suspension_reason === 'dormancy' ? 'var(--text-primary)' : 'var(--on-primary, #ffffff)',
                                      border: settings.suspension_reason === 'dormancy' ? '1px solid var(--border-light)' : 'none',
                                      cursor: isStartingAppeal ? 'not-allowed' : 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      gap: '0.5rem',
                                      boxShadow: settings.suspension_reason === 'dormancy' ? 'none' : '0 4px 18px var(--primary-glow)',
                                      transition: 'all 0.2s ease',
                                      opacity: isStartingAppeal ? 0.7 : 1
                                    }}
                                  >
                                    {isStartingAppeal ? (
                                      <>
                                        <Loader2 size={16} className="animate-spin" />
                                        <span>Menghubungkan ke Obrolan Banding...</span>
                                      </>
                                    ) : suspendedAppealInfo.isAppealRejected ? (
                                      <>
                                        <MessageSquare size={16} />
                                        <span>Lihat Riwayat Obrolan Banding</span>
                                        <ArrowRight size={15} />
                                      </>
                                    ) : suspendedAppealInfo.activeAppeal ? (
                                      <>
                                        <MessageSquare size={16} />
                                        <span>Buka Obrolan Banding</span>
                                        <ArrowRight size={15} />
                                      </>
                                    ) : (
                                      <>
                                        <Scale size={16} />
                                        <span>Ajukan Banding Kepatuhan</span>
                                        <ArrowRight size={15} />
                                      </>
                                    )}
                                  </button>

                                  {suspendedAppealInfo.isAppealRejected && (
                                    <button
                                      type="button"
                                      disabled={isStartingAppeal || Boolean(suspendedAppealInfo.appealPolicy && !suspendedAppealInfo.appealPolicy.can_reappeal)}
                                      onClick={() => handleStartOrOpenAppeal(true)}
                                      style={{
                                        width: '100%',
                                        minHeight: '44px',
                                        padding: '0.8rem 1.2rem',
                                        borderRadius: '0.75rem',
                                        fontSize: '0.82rem',
                                        fontWeight: 800,
                                        backgroundColor: 'var(--bg-deep)',
                                        color: suspendedAppealInfo.appealPolicy && !suspendedAppealInfo.appealPolicy.can_reappeal ? 'var(--text-secondary)' : 'var(--text-primary)',
                                        border: '1px solid var(--border-light)',
                                        cursor: isStartingAppeal || (suspendedAppealInfo.appealPolicy && !suspendedAppealInfo.appealPolicy.can_reappeal) ? 'not-allowed' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '0.45rem',
                                        opacity: isStartingAppeal || (suspendedAppealInfo.appealPolicy && !suspendedAppealInfo.appealPolicy.can_reappeal) ? 0.65 : 1,
                                      }}
                                    >
                                      <Scale size={15} />
                                      <span>
                                        {suspendedAppealInfo.appealPolicy && !suspendedAppealInfo.appealPolicy.can_reappeal
                                          ? suspendedAppealInfo.appealPolicy.blocked_code === 'max_attempts_reached'
                                            ? `Batas Banding Tercapai (${suspendedAppealInfo.appealPolicy.attempt_count}/${suspendedAppealInfo.appealPolicy.max_attempts})`
                                            : 'Banding Ulang Belum Tersedia (Jeda 24 Jam)'
                                          : 'Ajukan Klarifikasi Banding Ulang'}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Dedicated Switch Profile Card for Mobile (Warna Dinamis & Harmonis dengan Tema) */}
                              <div
                                className="glass-panel animate-fade-in"
                                style={{
                                  padding: '1.25rem 1.15rem',
                                  borderRadius: '1rem',
                                  background: 'linear-gradient(135deg, var(--primary-glow, rgba(16, 185, 129, 0.08)) 0%, rgba(0, 0, 0, 0.04) 100%)',
                                  border: '1.5px solid var(--border-hover, rgba(255, 255, 255, 0.18))',
                                  boxShadow: '0 4px 18px var(--primary-glow, rgba(0, 0, 0, 0.08))',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.85rem',
                                  textAlign: 'left'
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                    <div style={{
                                      width: '36px',
                                      height: '36px',
                                      borderRadius: '0.75rem',
                                      backgroundColor: 'var(--primary-glow, rgba(16, 185, 129, 0.15))',
                                      border: '1px solid var(--primary, #10b981)',
                                      color: 'var(--primary, #10b981)',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      flexShrink: 0
                                    }}>
                                      <Store size={18} />
                                    </div>
                                    <div>
                                      <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                        Kelola Profil Katalog Lain
                                      </div>
                                      <div style={{ fontSize: '0.7rem', color: 'var(--primary-strong, var(--primary, #1d4ed8))', fontWeight: 700 }}>
                                        {userStores && userStores.length > 0 ? `${userStores.length} Profil Katalog Tersedia` : 'Beralih Katalog'}
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                                  Penangguhan hanya berlaku untuk profil katalog <strong>{settings?.store_title || storeSlug || 'ini'}</strong>. Profil katalog Anda yang lain tetap aktif dan dapat dikelola normal.
                                </p>

                                <button
                                  type="button"
                                  onClick={openStoreChooserModal}
                                  style={{
                                    width: '100%',
                                    minHeight: '46px',
                                    padding: '0.75rem 1rem',
                                    borderRadius: '0.75rem',
                                    backgroundColor: 'var(--primary, #2563eb)',
                                    color: 'var(--on-primary, #ffffff)',
                                    border: 'none',
                                    fontSize: '0.84rem',
                                    fontWeight: 800,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.5rem',
                                    boxShadow: '0 4px 14px var(--primary-glow, rgba(16, 185, 129, 0.3))',
                                    transition: 'all 0.2s ease'
                                  }}
                                >
                                  <Store size={15} />
                                  <span>Ganti Profil / Katalog Toko</span>
                                  <ChevronRight size={15} />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <MerchantComplianceWidget
                                storeSlug={storeSlug || getStoreSlug?.() || settings?.slug}
                                device="mobile"
                                isDark={themeMode === 'dark'}
                                mode="banner"
                                onToast={showToast}
                              />
                              {adminSubTab === 'menu' && (
                                /* CLEAN NATIVE MOBILE MERCHANT ADMIN DASHBOARD */
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>

                                  {/* Dormancy Inactivity Warning Banner (Free Tier Mobile - Dynamic Luxury Theme) */}
                                  {settings.plan === 'free' && (settings.dormancy_status === 'warning_1' || settings.dormancy_status === 'warning_2') && (
                                    <div
                                      className="glass-panel animate-fade-in"
                                      style={{
                                        padding: '1rem',
                                        borderRadius: '0.9rem',
                                        backgroundColor: '#0f172a',
                                        backgroundImage: 'linear-gradient(135deg, rgba(15, 23, 42, 0.96) 0%, rgba(30, 41, 59, 0.94) 100%)',
                                        border: settings.dormancy_status === 'warning_2' ? '1px solid rgba(252, 165, 165, 0.42)' : '1px solid rgba(148, 163, 184, 0.26)',
                                        boxShadow: settings.dormancy_status === 'warning_2' ? '0 6px 20px rgba(239, 68, 68, 0.16)' : '0 6px 20px rgba(0, 0, 0, 0.25)',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '0.85rem',
                                        position: 'relative',
                                        overflow: 'hidden'
                                      }}
                                    >
                                      {/* Left Dynamic Color Accent Bar */}
                                      <div
                                        style={{
                                          position: 'absolute',
                                          top: 0,
                                          left: 0,
                                          bottom: 0,
                                          width: '4px',
                                          backgroundColor: settings.dormancy_status === 'warning_2' ? '#ef4444' : '#3b82f6',
                                          boxShadow: settings.dormancy_status === 'warning_2' ? '0 0 10px #ef4444' : '0 0 10px var(--primary-glow)'
                                        }}
                                      />

                                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', paddingLeft: '0.25rem' }}>
                                        <div style={{
                                          width: '36px',
                                          height: '36px',
                                          borderRadius: '10px',
                                          backgroundColor: settings.dormancy_status === 'warning_2' ? 'rgba(239, 68, 68, 0.18)' : 'rgba(59, 130, 246, 0.18)',
                                          border: settings.dormancy_status === 'warning_2' ? '1px solid rgba(252, 165, 165, 0.35)' : '1px solid rgba(147, 197, 253, 0.3)',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          color: settings.dormancy_status === 'warning_2' ? '#fca5a5' : '#93c5fd',
                                          flexShrink: 0
                                        }}>
                                          <Clock size={18} />
                                        </div>
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.3rem' }}>
                                            <span style={{
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              gap: '0.35rem',
                                              fontSize: '0.64rem',
                                              fontWeight: 800,
                                              padding: '0.2rem 0.55rem',
                                              borderRadius: '20px',
                                              backgroundColor: settings.dormancy_status === 'warning_2' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255, 255, 255, 0.1)',
                                              color: settings.dormancy_status === 'warning_2' ? '#fca5a5' : '#e2e8f0',
                                              border: settings.dormancy_status === 'warning_2' ? '1px solid rgba(252, 165, 165, 0.38)' : '1px solid rgba(226, 232, 240, 0.24)',
                                              letterSpacing: '0.04em',
                                              textTransform: 'uppercase'
                                            }}>
                                              <span style={{
                                                width: '5px',
                                                height: '5px',
                                                borderRadius: '50%',
                                                backgroundColor: settings.dormancy_status === 'warning_2' ? '#fca5a5' : '#60a5fa'
                                              }} />
                                              {settings.dormancy_status === 'warning_2' ? 'Peringatan Masa Aktif' : 'Pemberitahuan Akun'}
                                            </span>
                                          </div>
                                          <h4 style={{ fontSize: '0.84rem', color: '#ffffff', margin: '0 0 0.25rem 0', fontWeight: 800, lineHeight: 1.35 }}>
                                            {settings.dormancy_status === 'warning_2' ? 'Katalog akan dinonaktifkan sementara' : 'Katalog terdeteksi tidak aktif selama 30 hari'}
                                          </h4>
                                          <p style={{ fontSize: '0.73rem', color: '#cbd5e1', margin: 0, lineHeight: 1.45 }}>
                                            Perpanjang masa aktif gratis Anda agar etalase katalog tetap tampil publik dan terhindar dari penonaktifan sistem.
                                          </p>
                                        </div>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={handleExtendStoreActivity}
                                        disabled={extendingActivity}
                                        style={{
                                          width: '100%',
                                          minHeight: '46px',
                                          padding: '0.7rem 1rem',
                                          borderRadius: '0.65rem',
                                          fontSize: '0.78rem',
                                          fontWeight: 800,
                                          backgroundColor: settings.dormancy_status === 'warning_2' ? '#dc2626' : '#1d4ed8',
                                          color: '#ffffff',
                                          border: 'none',
                                          cursor: 'pointer',
                                          boxShadow: settings.dormancy_status === 'warning_2' ? '0 3px 12px rgba(220, 38, 38, 0.35)' : '0 3px 12px var(--primary-glow)',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          gap: '0.5rem',
                                          transition: 'all 0.2s ease'
                                        }}
                                      >
                                        {extendingActivity ? <Loader size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                                        <span>Perpanjang Masa Aktif Katalog</span>
                                      </button>
                                    </div>
                                  )}

                                  {/* 1. Hero Merchant Profile & Store Status Card */}
                                  <div
                                    className="glass-panel animate-fade-in"
                                    style={{
                                      padding: '1rem',
                                      borderRadius: '1rem',
                                      border: '1px solid var(--border-light)',
                                      background: 'var(--card-bg-gradient)',
                                      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.08)',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: '0.75rem'
                                    }}
                                  >
                                    {/* Greeting & Quick Store Switcher Trigger */}
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                                      <div style={{ minWidth: 0, flex: 1 }}>
                                        <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block' }}>
                                          Selamat Datang
                                        </span>
                                        <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                          Halo, {(adminUser?.name || 'Merchant').trim().split(' ')[0]}
                                        </h2>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={openStoreChooserModal}
                                        style={{
                                          minHeight: '44px',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.3rem',
                                          padding: '0.35rem 0.75rem',
                                          borderRadius: '20px',
                                          fontSize: '0.68rem',
                                          fontWeight: 700,
                                          backgroundColor: 'var(--primary-glow)',
                                          color: 'var(--primary-strong, var(--primary))',
                                          border: '1px solid var(--border-light)',
                                          cursor: 'pointer',
                                          flexShrink: 0
                                        }}
                                      >
                                        <Layers size={13} />
                                        <span>Ganti</span>
                                        <ChevronDown size={12} />
                                      </button>
                                    </div>

                                    {/* Quota & Storage Compact Row (Fixed -1 Bug) */}
                                    <div style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      paddingTop: '0.55rem',
                                      borderTop: '1px solid var(--border-light)',
                                      fontSize: '0.72rem',
                                      color: 'var(--text-secondary)'
                                    }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                        <Package size={13} style={{ color: 'var(--primary)' }} />
                                        <span>
                                          Item: <strong style={{ color: 'var(--text-primary)' }}>{catalogMetrics?.total_items ?? totalCatalogItemsCount}</strong> / {(storeQuota?.max_items === -1 || (storeQuota?.max_items || 0) < 0) ? '∞ (Tanpa Batas)' : (storeQuota?.max_items ?? 15)}
                                        </span>
                                      </div>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                        <Sparkles size={13} style={{ color: 'var(--primary)' }} />
                                        <span>
                                          Foto: <strong style={{ color: 'var(--text-primary)' }}>{storeQuota?.plan?.max_images_per_item || 10}/item WebP</strong>
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Pending Payment Status Banner (Mobile Dashboard) */}
                                  {storeQuota?.pending_order && (
                                    <PendingPaymentBanner
                                      device="mobile"
                                      manualFallbackAvailable={resolveEnabledPaymentFamilies({ ...settings, ...platformSettings }).manualEnabled}
                                      pendingOrder={storeQuota.pending_order}
                                      currentPlanCode={storeQuota?.plan?.code || settings.plan || 'free'}
                                      onOpenSubscription={() => {
                                        setAdminSubTab('subscription');
                                        const slug = getStoreSlug();
                                        if (slug) window.history.pushState({}, '', `/${slug}/admin/subscription`);
                                      }}
                                    />
                                  )}

                                  {settings.plan === 'free' && !storeQuota?.pending_order && (
                                    <div
                                      className="glass-panel animate-fade-in"
                                      style={{
                                        padding: '0.85rem 1rem',
                                        borderRadius: '0.85rem',
                                        border: '1px solid var(--border-light)',
                                        background: 'var(--card-bg-gradient)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: '0.75rem'
                                      }}
                                    >
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0, flex: 1 }}>
                                        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f59e0b', flexShrink: 0 }}>
                                          <Sparkles size={16} />
                                        </div>
                                        <div style={{ minWidth: 0 }}>
                                          <div style={{ fontWeight: 800, fontSize: '0.8rem', color: 'var(--text-primary)' }}>
                                            Upgrade ke Pro Starter / Bisnis
                                          </div>
                                          <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', lineHeight: 1.35 }}>
                                            Kuota hingga Unlimited &amp; bebas watermark
                                          </div>
                                        </div>
                                      </div>

                                      <button
                                        type="button"
                                        className="btn-warning"
                                        style={{
                                          minHeight: '44px',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.3rem',
                                          padding: '0.45rem 0.75rem',
                                          fontSize: '0.74rem',
                                          fontWeight: 800,
                                          borderRadius: '0.5rem',
                                          flexShrink: 0
                                        }}
                                        onClick={() => {
                                          setAdminSubTab('subscription');
                                          const slug = getStoreSlug();
                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/subscription`);
                                        }}
                                      >
                                        <Crown size={13} />
                                        <span>Kelola Paket</span>
                                      </button>
                                    </div>
                                  )}

                                  {/* 2. Ringkasan Performa & Analitik Toko (Sleek Modern Snapshot) */}
                                  <div className="glass-panel" style={{
                                    padding: '0.95rem 1rem',
                                    borderRadius: '1rem',
                                    border: '1px solid var(--border-light)',
                                    background: 'var(--card-bg-gradient)',
                                    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.08)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.75rem'
                                  }}>
                                    {/* Header + Period Switcher + Link */}
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.6rem' }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                        <TrendingUp size={16} style={{ color: 'var(--primary)' }} />
                                        <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                          Performa Katalog
                                        </span>
                                      </div>

                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-deep)', padding: '2px', borderRadius: '0.4rem', border: '1px solid var(--border-light)' }}>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setAnalyticsPeriod('7d');
                                              fetchAnalytics('7d');
                                            }}
                                            style={{
                                              minHeight: '44px',
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              padding: '0.25rem 0.65rem',
                                              fontSize: '0.62rem',
                                              fontWeight: 700,
                                              borderRadius: '0.3rem',
                                              border: 'none',
                                              backgroundColor: analyticsPeriod === '7d' ? 'var(--primary)' : 'transparent',
                                              color: analyticsPeriod === '7d' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                              cursor: 'pointer'
                                            }}
                                          >
                                            7 Hari
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setAnalyticsPeriod('30d');
                                              fetchAnalytics('30d');
                                            }}
                                            style={{
                                              minHeight: '44px',
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              padding: '0.25rem 0.65rem',
                                              fontSize: '0.62rem',
                                              fontWeight: 700,
                                              borderRadius: '0.3rem',
                                              border: 'none',
                                              backgroundColor: analyticsPeriod === '30d' ? 'var(--primary)' : 'transparent',
                                              color: analyticsPeriod === '30d' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                              cursor: 'pointer'
                                            }}
                                          >
                                            30 Hari
                                          </button>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setAdminSubTab('analytics');
                                            if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/analytics`);
                                          }}
                                          style={{
                                            minWidth: '44px',
                                            minHeight: '44px',
                                            padding: '0 0.35rem',
                                            background: 'none',
                                            border: 'none',
                                            color: 'var(--primary)',
                                            fontSize: '0.7rem',
                                            fontWeight: 700,
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '0.2rem'
                                          }}
                                        >
                                          <span>Detail</span>
                                          <ArrowUpRight size={13} />
                                        </button>
                                      </div>
                                    </div>

                                    {/* 3 Metrics Clean Grid (Responsive, Compact Number, High Readability) */}
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.45rem' }}>
                                      {/* 1. Pengunjung */}
                                      <div
                                        title={`Total Pengunjung: ${(analyticsData?.total_store_views ?? 0).toLocaleString('id-ID')}`}
                                        style={{
                                          backgroundColor: 'var(--bg-deep)',
                                          padding: '0.6rem 0.35rem',
                                          borderRadius: '0.65rem',
                                          border: '1px solid var(--border-light)',
                                          textAlign: 'center',
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          minWidth: 0
                                        }}
                                      >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', marginBottom: '0.2rem' }}>
                                          <Users size={12} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                                          <span style={{
                                            fontSize: '0.64rem',
                                            color: 'var(--text-secondary)',
                                            fontWeight: 600,
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis'
                                          }}>
                                            Pengunjung
                                          </span>
                                        </div>
                                        <strong
                                          style={{
                                            fontSize: '1.05rem',
                                            color: 'var(--text-primary)',
                                            fontWeight: 800,
                                            fontVariantNumeric: 'tabular-nums',
                                            letterSpacing: '-0.02em',
                                            lineHeight: 1.1,
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            maxWidth: '100%'
                                          }}
                                        >
                                          {formatCompactNumber(analyticsData?.total_store_views ?? 0)}
                                        </strong>
                                      </div>

                                      {/* 2. Lihat Item */}
                                      {(() => {
                                        const totalViews = analyticsData?.total_product_views ?? analyticsData?.top_products?.reduce((acc: any, p: any) => acc + (p.view_count || 0), 0) ?? 0;
                                        return (
                                          <div
                                            title={`Total Lihat Item: ${totalViews.toLocaleString('id-ID')}`}
                                            style={{
                                              backgroundColor: 'var(--bg-deep)',
                                              padding: '0.6rem 0.35rem',
                                              borderRadius: '0.65rem',
                                              border: '1px solid var(--border-light)',
                                              textAlign: 'center',
                                              display: 'flex',
                                              flexDirection: 'column',
                                              alignItems: 'center',
                                              justifyContent: 'center',
                                              minWidth: 0
                                            }}
                                          >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', marginBottom: '0.2rem' }}>
                                              <Eye size={12} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                                              <span style={{
                                                fontSize: '0.64rem',
                                                color: 'var(--text-secondary)',
                                                fontWeight: 600,
                                                whiteSpace: 'nowrap',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis'
                                              }}>
                                                Lihat Item
                                              </span>
                                            </div>
                                            <strong
                                              style={{
                                                fontSize: '1.05rem',
                                                color: 'var(--text-primary)',
                                                fontWeight: 800,
                                                fontVariantNumeric: 'tabular-nums',
                                                letterSpacing: '-0.02em',
                                                lineHeight: 1.1,
                                                whiteSpace: 'nowrap',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                maxWidth: '100%'
                                              }}
                                            >
                                              {formatCompactNumber(totalViews)}
                                            </strong>
                                          </div>
                                        );
                                      })()}

                                      {/* 3. Total Aksi Peminat (WA + Tautan Platform + Rekber + Video) */}
                                      {(() => {
                                        const waClicks = analyticsData?.total_direct_wa ?? analyticsData?.total_wa_clicks ?? 0;
                                        const platformClicks = analyticsData?.total_marketplace_clicks ?? 0;
                                        const rekberClicks = analyticsData?.total_rekber_clicks ?? 0;
                                        const videoViews = analyticsData?.total_video_views ?? 0;
                                        const totalActionsCount = analyticsData?.total_actions ?? (waClicks + platformClicks + rekberClicks + videoViews);
                                        return (
                                          <div
                                            title={`Total Aksi Peminat: ${totalActionsCount.toLocaleString('id-ID')} (Chat WA: ${waClicks}, Tautan Platform: ${platformClicks}, Rekber: ${rekberClicks}, Video: ${videoViews})`}
                                            style={{
                                              backgroundColor: 'var(--bg-deep)',
                                              padding: '0.6rem 0.35rem',
                                              borderRadius: '0.65rem',
                                              border: '1px solid var(--border-light)',
                                              textAlign: 'center',
                                              display: 'flex',
                                              flexDirection: 'column',
                                              alignItems: 'center',
                                              justifyContent: 'center',
                                              minWidth: 0
                                            }}
                                          >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', marginBottom: '0.2rem' }}>
                                              <Zap size={12} style={{ color: 'var(--status-success-text, #065f46)', flexShrink: 0 }} />
                                              <span style={{
                                                fontSize: '0.64rem',
                                                color: 'var(--status-success-text, #065f46)',
                                                fontWeight: 600,
                                                whiteSpace: 'nowrap',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis'
                                              }}>
                                                Total Aksi
                                              </span>
                                            </div>
                                            <strong
                                              style={{
                                                fontSize: '1.05rem',
                                                color: 'var(--status-success-text, #065f46)',
                                                fontWeight: 800,
                                                fontVariantNumeric: 'tabular-nums',
                                                letterSpacing: '-0.02em',
                                                lineHeight: 1.1,
                                                whiteSpace: 'nowrap',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                maxWidth: '100%'
                                              }}
                                            >
                                              {formatCompactNumber(totalActionsCount)}
                                            </strong>
                                          </div>
                                        );
                                      })()}
                                    </div>

                                    {/* Conversion Rate Summary Pill */}
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'var(--primary-glow)', padding: '0.4rem 0.65rem', borderRadius: '0.5rem', border: '1px solid var(--border-light)', fontSize: '0.7rem' }}>
                                      <span style={{ color: 'var(--text-secondary)' }}>Rasio Konversi Aksi:</span>
                                      <span style={{ fontWeight: 800, color: 'var(--primary)' }}>
                                        {(analyticsData?.conversion_rate_percent ?? 0).toFixed(1)}% Pengunjung Bertindak
                                      </span>
                                    </div>
                                  </div>

                                  {/* 3. MENU & FITUR KATALOG (Clean, Native Mobile Standard) */}
                                  <div className="glass-panel" style={{
                                    padding: '0.95rem 1rem',
                                    borderRadius: '1rem',
                                    border: '1px solid var(--border-light)',
                                    background: 'var(--card-bg-gradient)',
                                    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.08)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.75rem'
                                  }}>
                                    <div style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      borderBottom: '1px solid var(--border-light)',
                                      paddingBottom: '0.55rem'
                                    }}>
                                      <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '0.02em' }}>
                                        MENU &amp; FITUR KATALOG
                                      </span>
                                      <span style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                                        {FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? '8 Fitur Pintar' : '7 Fitur Pintar'}
                                      </span>
                                    </div>

                                    {/* Modern Clean 4-Column Grid (8 Symmetrical Smart Features) */}
                                    <div style={{
                                      display: 'grid',
                                      gridTemplateColumns: 'repeat(4, 1fr)',
                                      gap: '0.75rem 0.35rem'
                                    }}>
                                      {/* 1. Analitik */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAdminSubTab('analytics');
                                          const slug = getStoreSlug();
                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/analytics`);
                                        }}
                                        style={{
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'center',
                                          gap: '0.35rem',
                                          background: 'none',
                                          border: 'none',
                                          padding: 0,
                                          cursor: 'pointer'
                                        }}
                                      >
                                        <div style={{
                                          width: '44px',
                                          height: '44px',
                                          borderRadius: '0.75rem',
                                          backgroundColor: 'var(--bg-deep)',
                                          border: '1px solid var(--border-light)',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          color: 'var(--primary)'
                                        }}>
                                          <TrendingUp size={20} />
                                        </div>
                                        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-primary)', textAlign: 'center', lineHeight: 1.2 }}>
                                          Analitik
                                        </span>
                                      </button>

                                      {/* 2. Promosi & Iklan */}
                                      {FEATURE_MERCHANT_SPONSORED_ADS_ENABLED && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setAdminSubTab('ads');
                                            const slug = getStoreSlug();
                                            if (slug) window.history.pushState({}, '', `/${slug}/admin/ads`);
                                          }}
                                          style={{
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            gap: '0.35rem',
                                            background: 'none',
                                            border: 'none',
                                            padding: 0,
                                            cursor: 'pointer'
                                          }}
                                        >
                                          <div style={{
                                            width: '44px',
                                            height: '44px',
                                            borderRadius: '0.75rem',
                                            backgroundColor: 'var(--bg-deep)',
                                            border: '1px solid var(--border-light)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            color: 'var(--primary)'
                                          }}>
                                            <Megaphone size={20} />
                                          </div>
                                          <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-primary)', textAlign: 'center', lineHeight: 1.2 }}>
                                            Promosi
                                          </span>
                                        </button>
                                      )}

                                      {/* 2. Langganan */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAdminSubTab('subscription');
                                          const slug = getStoreSlug();
                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/subscription`);
                                        }}
                                        style={{
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'center',
                                          gap: '0.35rem',
                                          background: 'none',
                                          border: 'none',
                                          padding: 0,
                                          cursor: 'pointer'
                                        }}
                                      >
                                        <div style={{
                                          width: '44px',
                                          height: '44px',
                                          borderRadius: '0.75rem',
                                          backgroundColor: 'var(--bg-deep)',
                                          border: '1px solid var(--border-light)',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          color: 'var(--primary)'
                                        }}>
                                          <Crown size={20} />
                                        </div>
                                        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-primary)', textAlign: 'center', lineHeight: 1.2 }}>
                                          Langganan
                                        </span>
                                      </button>

                                      {/* 3. Tema */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAdminSubTab('settings');
                                          setMobileSettingsTab('theme');
                                          const slug = getStoreSlug();
                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/settings/theme`);
                                        }}
                                        style={{
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'center',
                                          gap: '0.35rem',
                                          background: 'none',
                                          border: 'none',
                                          padding: 0,
                                          cursor: 'pointer'
                                        }}
                                      >
                                        <div style={{
                                          width: '44px',
                                          height: '44px',
                                          borderRadius: '0.75rem',
                                          backgroundColor: 'var(--bg-deep)',
                                          border: '1px solid var(--border-light)',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          color: 'var(--primary)'
                                        }}>
                                          <Palette size={20} />
                                        </div>
                                        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-primary)', textAlign: 'center', lineHeight: 1.2 }}>
                                          Tema
                                        </span>
                                      </button>

                                      {/* 4. Kategori & Opsi Master */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAdminSubTab('settings');
                                          setMobileSettingsTab('master');
                                          const slug = getStoreSlug();
                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/settings/master`);
                                        }}
                                        style={{
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'center',
                                          gap: '0.35rem',
                                          background: 'none',
                                          border: 'none',
                                          padding: 0,
                                          cursor: 'pointer'
                                        }}
                                      >
                                        <div style={{
                                          width: '44px',
                                          height: '44px',
                                          borderRadius: '0.75rem',
                                          backgroundColor: 'var(--bg-deep)',
                                          border: '1px solid var(--border-light)',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          color: 'var(--primary)'
                                        }}>
                                          <Layers size={20} />
                                        </div>
                                        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-primary)', textAlign: 'center', lineHeight: 1.2 }}>
                                          Master
                                        </span>
                                      </button>

                                      {/* 5. Profil Akun */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAdminSubTab('profile');
                                          setProfileSubTab('info');
                                          const slug = getStoreSlug();
                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/profile`);
                                        }}
                                        style={{
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'center',
                                          gap: '0.35rem',
                                          background: 'none',
                                          border: 'none',
                                          padding: 0,
                                          cursor: 'pointer'
                                        }}
                                      >
                                        <div style={{
                                          width: '44px',
                                          height: '44px',
                                          borderRadius: '0.75rem',
                                          backgroundColor: 'var(--bg-deep)',
                                          border: '1px solid var(--border-light)',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          color: 'var(--primary)'
                                        }}>
                                          <UserCheck size={20} />
                                        </div>
                                        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-primary)', textAlign: 'center', lineHeight: 1.2 }}>
                                          Profil Akun
                                        </span>
                                      </button>

                                      {/* 6. Bantuan */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAdminSubTab('help');
                                          const slug = getStoreSlug();
                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/help`);
                                        }}
                                        style={{
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'center',
                                          gap: '0.35rem',
                                          background: 'none',
                                          border: 'none',
                                          padding: 0,
                                          cursor: 'pointer'
                                        }}
                                      >
                                        <div style={{ position: 'relative' }}>
                                          <div style={{
                                            width: '44px',
                                            height: '44px',
                                            borderRadius: '0.75rem',
                                            backgroundColor: 'var(--bg-deep)',
                                            border: `1px solid ${unreadTicketsCount > 0 ? '#0284c7' : 'var(--border-light)'}`,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            color: unreadTicketsCount > 0 ? '#0284c7' : 'var(--primary)',
                                            boxShadow: unreadTicketsCount > 0 ? '0 0 12px rgba(2, 132, 199, 0.35)' : 'none'
                                          }}>
                                            <HelpCircle size={20} />
                                          </div>
                                          {unreadTicketsCount > 0 && (
                                            <span style={{
                                              position: 'absolute',
                                              top: '-4px',
                                              right: '-4px',
                                              minWidth: '18px',
                                              height: '18px',
                                              borderRadius: '999px',
                                              backgroundColor: '#ef4444',
                                              color: '#ffffff',
                                              fontSize: '0.64rem',
                                              fontWeight: 800,
                                              display: 'flex',
                                              alignItems: 'center',
                                              justifyContent: 'center',
                                              padding: '0 4px',
                                              border: '2px solid var(--bg-card)',
                                              boxShadow: '0 0 10px rgba(239, 68, 68, 0.75)',
                                              animation: 'pulse 1.8s infinite'
                                            }}>
                                              {unreadTicketsCount}
                                            </span>
                                          )}
                                        </div>
                                        <span style={{ fontSize: '0.7rem', fontWeight: unreadTicketsCount > 0 ? 800 : 700, color: unreadTicketsCount > 0 ? 'var(--primary)' : 'var(--text-primary)', textAlign: 'center', lineHeight: 1.2 }}>
                                          Bantuan
                                        </span>
                                      </button>

                                      {/* 7. Bagikan */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAdminSubTab('share');
                                          const slug = getStoreSlug();
                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/share`);
                                        }}
                                        style={{
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'center',
                                          gap: '0.35rem',
                                          background: 'none',
                                          border: 'none',
                                          padding: 0,
                                          cursor: 'pointer'
                                        }}
                                      >
                                        <div style={{
                                          width: '44px',
                                          height: '44px',
                                          borderRadius: '0.75rem',
                                          backgroundColor: 'var(--bg-deep)',
                                          border: '1px solid var(--border-light)',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          color: 'var(--primary)'
                                        }}>
                                          <Share2 size={20} />
                                        </div>
                                        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-primary)', textAlign: 'center', lineHeight: 1.2 }}>
                                          Bagikan
                                        </span>
                                      </button>

                                      {/* 9. Kebijakan & Ketentuan Platform */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setAdminSubTab('policies');
                                          const slug = getStoreSlug();
                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/policies`);
                                        }}
                                        style={{
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'center',
                                          gap: '0.35rem',
                                          background: 'none',
                                          border: 'none',
                                          padding: 0,
                                          cursor: 'pointer'
                                        }}
                                      >
                                        <div style={{
                                          width: '44px',
                                          height: '44px',
                                          borderRadius: '0.75rem',
                                          backgroundColor: 'var(--bg-deep)',
                                          border: '1px solid var(--border-light)',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          color: 'var(--primary)'
                                        }}>
                                          <Scale size={20} />
                                        </div>
                                        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-primary)', textAlign: 'center', lineHeight: 1.2 }}>
                                          Kebijakan
                                        </span>
                                      </button>

                                      {/* 10. Hak Akses RBAC (Superadmin Only) */}
                                      {isSuperAdmin(adminUser) && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setAdminSubTab('rbac');
                                            const slug = getStoreSlug();
                                            if (slug) window.history.pushState({}, '', `/${slug}/admin/rbac`);
                                          }}
                                          style={{
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            gap: '0.35rem',
                                            background: 'none',
                                            border: 'none',
                                            padding: 0,
                                            cursor: 'pointer'
                                          }}
                                        >
                                          <div style={{
                                            width: '44px',
                                            height: '44px',
                                            borderRadius: '0.75rem',
                                            backgroundColor: 'rgba(244, 63, 94, 0.1)',
                                            border: '1px solid rgba(244, 63, 94, 0.3)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            color: '#f43f5e'
                                          }}>
                                            <Shield size={20} />
                                          </div>
                                          <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#f43f5e', textAlign: 'center', lineHeight: 1.2 }}>
                                            Hak Akses
                                          </span>
                                        </button>
                                      )}

                                      {/* 10. Portal Operasional Staf (Platform Admin) */}
                                      {isPlatformAdmin(adminUser) && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setAdminSubTab('portal');
                                            const slug = getStoreSlug();
                                            if (slug) window.history.pushState({}, '', `/${slug}/admin/portal`);
                                          }}
                                          style={{
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            gap: '0.35rem',
                                            background: 'none',
                                            border: 'none',
                                            padding: 0,
                                            cursor: 'pointer'
                                          }}
                                        >
                                          <div style={{
                                            width: '44px',
                                            height: '44px',
                                            borderRadius: '0.75rem',
                                            backgroundColor: getRoleBadge(adminUser?.platform_role || '').bg,
                                            border: `1px solid ${getRoleBadge(adminUser?.platform_role || '').border}`,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            color: getRoleBadge(adminUser?.platform_role || '').color
                                          }}>
                                            <Layers size={20} />
                                          </div>
                                          <span style={{ fontSize: '0.7rem', fontWeight: 700, color: getRoleBadge(adminUser?.platform_role || '').color, textAlign: 'center', lineHeight: 1.2 }}>
                                            Portal Staf
                                          </span>
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              )}

                              {adminSubTab === 'items' && (
                                /* TAB 1: ADMIN INVENTORY MANAGEMENT (SEARCH, MULTI-TYPE PILLS, RICH CARDS, SERVER-SIDE PAGINATION) */
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>

                                  {/* Mobile Live Quota Widget */}
                                  <MobileQuotaWidget
                                    quota={storeQuota}
                                    onOpenUpgrade={() => {
                                      setAdminSubTab('subscription');
                                      const slug = getStoreSlug();
                                      if (slug) window.history.pushState({}, '', `/${slug}/admin/subscription`);
                                    }}
                                  />

                                  {/* 1. TOP SEARCH BAR & FILTERS (Menggunakan konsep yang sama dengan Public Catalog) */}
                                  {(totalCatalogItemsCount > 0 || paginatedAdminItems.length > 0 || Boolean(adminSearch || adminProductTypeFilter !== 'all' || adminClassFilter !== 'all' || adminActiveFilter !== 'all')) && (
                                    <>
                                      {/* Row 1: Full-Width Search Input on top + Ekspor & Filter below (anti-truncation on 360px-390px) */}
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', width: '100%' }}>
                                        <div className="search-wrapper" style={{ position: 'relative', width: '100%', minWidth: 0 }}>
                                          {isServerAdminFiltering ? (
                                            <Loader size={16} className="search-icon animate-spin" style={{ color: 'var(--primary)' }} aria-hidden="true" />
                                          ) : (
                                            <Search className="search-icon" />
                                          )}
                                          <input
                                            type="text"
                                            aria-label="Cari item katalog"
                                            className="search-input"
                                            placeholder="Cari item..."
                                            value={adminSearch}
                                            onChange={(e) => {
                                              setAdminSearch(e.target.value);
                                              setItemsPage(1);
                                            }}
                                            style={{ width: '100%', boxSizing: 'border-box' }}
                                          />
                                          {adminSearch && (
                                            <button
                                              type="button"
                                              onClick={() => { setAdminSearch(''); setItemsPage(1); }}
                                              className="search-clear-btn"
                                              aria-label="Hapus pencarian"
                                            >
                                              <X size={14} />
                                            </button>
                                          )}
                                        </div>

                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem', width: '100%' }}>
                                          {/* Ekspor Catalog Trigger Button */}
                                          <button
                                            type="button"
                                            className="advanced-filter-trigger-btn"
                                            onClick={() => setShowExportSheet(true)}
                                            title="Ekspor Data Katalog (CSV / JSON)"
                                            style={{
                                              width: '100%',
                                              minHeight: '44px',
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              justifyContent: 'center',
                                              gap: '0.35rem',
                                              padding: '0 0.75rem'
                                            }}
                                          >
                                            <HardDriveDownload size={14} />
                                            <span>Ekspor</span>
                                          </button>

                                          {/* Unified Industry-Standard Filter Lanjutan & Urutkan Trigger Button */}
                                          <button
                                            type="button"
                                            className={`advanced-filter-trigger-btn ${(adminClassFilter !== 'all' || adminSortBy !== 'newest' || adminActiveFilter !== 'all' || adminProductTypeFilter !== 'all') ? 'active' : ''}`}
                                            onClick={() => setShowAdminFilterSheet(true)}
                                            title="Filter Kategori & Urutan Inventaris"
                                            style={{
                                              width: '100%',
                                              minHeight: '44px',
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              justifyContent: 'center',
                                              gap: '0.35rem',
                                              padding: '0 0.75rem'
                                            }}
                                          >
                                            <SlidersHorizontal size={14} />
                                            <span>Filter</span>
                                            {(adminClassFilter !== 'all' || adminSortBy !== 'newest' || adminActiveFilter !== 'all' || adminProductTypeFilter !== 'all') && (
                                              <span className="filter-badge-dot" />
                                            )}
                                          </button>
                                        </div>
                                      </div>

                                      {/* Row 2: Status & Type Quick Filter Pills (Horizontal Scrollable) */}
                                      <div style={{ display: 'flex', gap: '0.35rem', overflowX: 'auto', paddingBottom: '0.15rem', marginTop: '0.15rem', marginBottom: '0.15rem', WebkitOverflowScrolling: 'touch' }}>
                                        <button
                                          type="button"
                                          onClick={() => { setAdminActiveFilter('all'); setItemsPage(1); }}
                                          style={{
                                            minHeight: '44px',
                                            padding: '0.45rem 0.85rem',
                                            borderRadius: '20px',
                                            fontSize: '0.74rem',
                                            fontWeight: 700,
                                            border: adminActiveFilter === 'all' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                            cursor: 'pointer',
                                            whiteSpace: 'nowrap',
                                            backgroundColor: adminActiveFilter === 'all' ? 'var(--primary)' : 'var(--bg-deep)',
                                            color: adminActiveFilter === 'all' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                            boxShadow: adminActiveFilter === 'all' ? '0 2px 8px var(--primary-glow)' : 'none',
                                            transition: 'all 0.2s ease',
                                            display: 'inline-flex',
                                            alignItems: 'center'
                                          }}
                                        >
                                          Semua ({totalCatalogItemsCount})
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => { setAdminActiveFilter('active'); setItemsPage(1); }}
                                          style={{
                                            minHeight: '44px',
                                            padding: '0.45rem 0.85rem',
                                            borderRadius: '20px',
                                            fontSize: '0.74rem',
                                            fontWeight: 700,
                                            border: adminActiveFilter === 'active' ? '1px solid #047857' : '1px solid var(--border-light)',
                                            cursor: 'pointer',
                                            whiteSpace: 'nowrap',
                                            backgroundColor: adminActiveFilter === 'active' ? '#047857' : 'var(--bg-deep)',
                                            color: adminActiveFilter === 'active' ? '#ffffff' : 'var(--text-secondary)',
                                            boxShadow: adminActiveFilter === 'active' ? '0 2px 8px rgba(4, 120, 87, 0.25)' : 'none',
                                            transition: 'all 0.2s ease',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.28rem'
                                          }}
                                        >
                                          <Check size={11} />
                                          <span>Aktif ({catalogMetrics?.active_items ?? 0})</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => { setAdminActiveFilter('archived'); setItemsPage(1); }}
                                          style={{
                                            minHeight: '44px',
                                            padding: '0.45rem 0.85rem',
                                            borderRadius: '20px',
                                            fontSize: '0.74rem',
                                            fontWeight: 700,
                                            border: adminActiveFilter === 'archived' ? '1px solid #b45309' : '1px solid var(--border-light)',
                                            cursor: 'pointer',
                                            whiteSpace: 'nowrap',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.35rem',
                                            backgroundColor: adminActiveFilter === 'archived' ? '#b45309' : 'var(--bg-deep)',
                                            color: adminActiveFilter === 'archived' ? '#ffffff' : 'var(--text-secondary)',
                                            boxShadow: adminActiveFilter === 'archived' ? '0 2px 8px rgba(180, 83, 9, 0.25)' : 'none',
                                            transition: 'all 0.2s ease'
                                          }}
                                        >
                                          <Archive size={13} />
                                          <span>Arsip ({catalogMetrics?.archived_items ?? 0})</span>
                                        </button>
                                      </div>

                                      {/* Row 3: Summary & Active Filter Tags */}
                                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-secondary)', padding: '0.1rem 0.2rem' }}>
                                        <span>
                                          Menampilkan <strong style={{ color: 'var(--text-primary)' }}>{paginatedAdminItems.length}</strong> dari <strong style={{ color: 'var(--text-primary)' }}>{serverAdminTotal}</strong> item
                                          {adminClassFilter !== 'all' && (
                                            <span style={{ marginLeft: '0.35rem', color: 'var(--primary)', fontWeight: 700 }}>• Kategori: {adminClassFilter}</span>
                                          )}
                                        </span>
                                        {(adminSearch || adminProductTypeFilter !== 'all' || adminClassFilter !== 'all' || adminActiveFilter !== 'all' || adminSortBy !== 'newest') && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setAdminSearch('');
                                              setAdminProductTypeFilter('all');
                                              setAdminClassFilter('all');
                                              setAdminActiveFilter('all');
                                              setAdminSortBy('newest');
                                              setItemsPage(1);
                                            }}
                                            style={{ background: 'none', border: 'none', minHeight: '44px', padding: '0 0.35rem', color: 'var(--primary)', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                                          >
                                            Reset Filter
                                          </button>
                                        )}
                                      </div>
                                    </>
                                  )}

                                  {/* 5. ITEM CARDS LIST */}
                                  {(totalCatalogItemsCount === 0 && paginatedAdminItems.length === 0 && !isServerAdminFiltering && catalogMetrics !== null && !adminSearch.trim() && adminProductTypeFilter === 'all' && adminClassFilter === 'all' && adminActiveFilter === 'all') ? (
                                    <div className="glass-panel" style={{ padding: '2.5rem 1rem', textAlign: 'center', color: 'var(--text-secondary)', borderRadius: '0.85rem', background: 'var(--card-bg-gradient)', border: '1px solid var(--border-light)' }}>
                                      <Package size={36} style={{ marginBottom: '0.65rem', color: 'var(--primary)' }} />
                                      <h4 style={{ color: 'var(--text-primary)', fontSize: '0.95rem', fontWeight: 800, margin: '0 0 0.25rem 0' }}>Belum Ada Item Terdaftar</h4>
                                      <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0 0 1rem 0' }}>Mulai tambahkan barang, menu, jasa, atau file digital pertama Anda.</p>
                                      <button
                                        type="button"
                                        className="btn-primary"
                                        onClick={openCreateSheet}
                                        style={{ minHeight: '44px', padding: '0.55rem 1.1rem', fontSize: '0.78rem', borderRadius: '0.5rem', fontWeight: 700 }}
                                      >
                                        + Tambah Item Pertama
                                      </button>
                                    </div>
                                  ) : isServerAdminFiltering && paginatedAdminItems.length === 0 ? (
                                    <div className="glass-panel" style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-secondary)', borderRadius: '0.85rem', background: 'var(--card-bg-gradient)', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                                      <Loader size={18} className="animate-spin" style={{ color: 'var(--primary)' }} />
                                      <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Mencari item katalog...</span>
                                    </div>
                                  ) : paginatedAdminItems.length === 0 ? (
                                    <div className="glass-panel" style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-secondary)', borderRadius: '0.85rem', background: 'var(--card-bg-gradient)', border: '1px solid var(--border-light)' }}>
                                      <Search size={32} style={{ marginBottom: '0.5rem', color: 'var(--primary)' }} />
                                      <h4 style={{ color: 'var(--text-primary)', fontSize: '0.9rem', fontWeight: 800, margin: '0 0 0.25rem 0' }}>Item Tidak Ditemukan</h4>
                                      <p style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', margin: '0 0 0.85rem 0' }}>Tidak ada item yang sesuai dengan kata kunci atau filter yang Anda pilih.</p>
                                      <button
                                        type="button"
                                        className="btn-secondary"
                                        onClick={() => {
                                          setAdminSearch('');
                                          setAdminProductTypeFilter('all');
                                          setAdminClassFilter('all');
                                          setAdminActiveFilter('all');
                                          setAdminSortBy('newest');
                                          setItemsPage(1);
                                        }}
                                        style={{ minHeight: '44px', padding: '0.5rem 0.95rem', fontSize: '0.75rem', borderRadius: '0.45rem' }}
                                      >
                                        Reset Filter
                                      </button>
                                    </div>
                                  ) : (
                                    <div
                                      className={`catavor-catalog-results-stage${isServerAdminFiltering ? ' is-refining' : ''}`}
                                      style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}
                                    >
                                      {isServerAdminFiltering && (
                                        <div className="catavor-catalog-loading-track" aria-hidden="true" />
                                      )}
                                      {paginatedAdminItems.map((item: any) => {
                                        return (
                                          <div
                                            key={item.id}
                                            className="glass-panel"
                                            style={{
                                              padding: '0.75rem 0.85rem',
                                              borderRadius: '0.75rem',
                                              border: '1px solid var(--border-light)',
                                              background: 'var(--card-bg-gradient)',
                                              display: 'flex',
                                              alignItems: 'center',
                                              justifyContent: 'space-between',
                                              gap: '0.75rem',
                                              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.06)',
                                              transition: 'all 0.2s ease'
                                            }}
                                          >
                                            {/* Left: Thumbnail & Details */}
                                            <div
                                              style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flex: 1, cursor: 'pointer' }}
                                              onClick={() => openDetailsSheet(item.id)}
                                            >
                                              <img
                                                src={toProductCardThumbnailUrl(item.image_url)}
                                                alt={item.name}
                                                loading="lazy"
                                                decoding="async"
                                                style={{
                                                  width: '48px',
                                                  height: '48px',
                                                  objectFit: 'cover',
                                                  objectPosition: resolvePrimaryImageFocus(item),
                                                  borderRadius: '0.55rem',
                                                  border: '1px solid var(--border-light)',
                                                  flexShrink: 0,
                                                  backgroundColor: 'rgba(0,0,0,0.05)'
                                                }}
                                                onError={(e) => {
                                                  applyThumbnailErrorFallback(e.currentTarget, item.image_url, DEFAULT_PRODUCT_PLACEHOLDER);
                                                }}
                                              />
                                              <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '0.22rem' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
                                                  <h4 style={{
                                                    fontSize: '0.88rem',
                                                    fontWeight: 800,
                                                    color: 'var(--text-primary)',
                                                    margin: 0,
                                                    whiteSpace: 'nowrap',
                                                    overflow: 'hidden',
                                                    textOverflow: 'ellipsis',
                                                    lineHeight: 1.25
                                                  }}>
                                                    {item.name}
                                                  </h4>
                                                  {isProductFeatured(item) && (
                                                    <span style={{
                                                      display: 'inline-flex',
                                                      alignItems: 'center',
                                                      gap: '0.15rem',
                                                      fontSize: '0.58rem',
                                                      fontWeight: 800,
                                                      padding: '0.08rem 0.32rem',
                                                      borderRadius: '3px',
                                                      backgroundColor: 'rgba(245, 158, 11, 0.14)',
                                                      color: 'var(--status-warning-text, #d97706)',
                                                      border: '1px solid rgba(245, 158, 11, 0.35)',
                                                      flexShrink: 0
                                                    }}>
                                                      <Star size={9} fill="currentColor" /> UNGGULAN
                                                    </span>
                                                  )}
                                                  {(() => {
                                                    const modMeta = getItemModerationMeta((item as any).moderation_status);
                                                    if (modMeta) {
                                                      return (
                                                        <span style={{
                                                          display: 'inline-flex',
                                                          alignItems: 'center',
                                                          gap: '0.2rem',
                                                          fontSize: '0.58rem',
                                                          fontWeight: 800,
                                                          padding: '0.1rem 0.35rem',
                                                          borderRadius: '3px',
                                                          backgroundColor: modMeta.bg,
                                                          color: modMeta.color,
                                                          border: `1px solid ${modMeta.border}`,
                                                          flexShrink: 0
                                                        }}>
                                                          <ShieldAlert size={9} /> {modMeta.shortLabel}
                                                        </span>
                                                      );
                                                    }
                                                    return (item as any).is_active === false && (
                                                    <span style={{
                                                      display: 'inline-flex',
                                                      alignItems: 'center',
                                                      gap: '0.15rem',
                                                      fontSize: '0.58rem',
                                                      fontWeight: 800,
                                                      padding: '0.08rem 0.35rem',
                                                      borderRadius: '3px',
                                                      backgroundColor: 'rgba(239, 68, 68, 0.15)',
                                                      color: 'var(--status-danger-text, #b91c1c)',
                                                      border: '1px solid rgba(239, 68, 68, 0.35)',
                                                      flexShrink: 0
                                                    }}>
                                                      <Lock size={9} /> ARSIP
                                                    </span>
                                                  );
                                                  })()}
                                                </div>

                                                {(() => {
                                                  const promo = resolveProductPromoDisplay(item.price, item.compare_at_price);
                                                  return (
                                                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.32rem', minWidth: 0, flexWrap: 'wrap' }}>
                                                      <span style={{
                                                        fontSize: '0.86rem',
                                                        color: 'var(--primary)',
                                                        fontWeight: 800,
                                                        letterSpacing: '-0.01em',
                                                        whiteSpace: 'nowrap'
                                                      }}>
                                                        {formatRupiah(item.price)}
                                                      </span>
                                                      {promo.hasDiscount && promo.compareAtPrice !== null && (
                                                        <>
                                                          <del style={{ fontSize: '0.7rem', color: 'var(--text-muted, #94a3b8)', whiteSpace: 'nowrap' }}>
                                                            {formatRupiah(promo.compareAtPrice)}
                                                          </del>
                                                          <span style={{ fontSize: '0.64rem', fontWeight: 800, color: 'var(--status-danger-text, #dc2626)' }}>
                                                            -{promo.discountPercent}%
                                                          </span>
                                                        </>
                                                      )}
                                                    </div>
                                                  );
                                                })()}
                                              </div>
                                            </div>

                                            {/* Right: Action Buttons Stack */}
                                            <div style={{
                                              display: 'flex',
                                              flexDirection: 'column',
                                              alignItems: 'stretch',
                                              justifyContent: 'center',
                                              flexShrink: 0,
                                              gap: '0.28rem',
                                              minWidth: '66px'
                                            }}>
                                              <button
                                                type="button"
                                                className="btn-secondary"
                                                onClick={() => openDetailsSheet(item.id)}
                                                style={{
                                                  minHeight: '44px',
                                                  padding: '0.45rem 0.6rem',
                                                  borderRadius: '0.45rem',
                                                  fontSize: '0.72rem',
                                                  fontWeight: 700,
                                                  display: 'inline-flex',
                                                  alignItems: 'center',
                                                  justifyContent: 'center',
                                                  gap: '0.25rem',
                                                  cursor: 'pointer',
                                                  width: '100%'
                                                }}
                                                title="Detail Item"
                                              >
                                                <Eye size={12} />
                                                <span>Detail</span>
                                              </button>

                                              {(item as any).is_active !== false ? (
                                                <button
                                                  type="button"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    openArchiveConfirmModal(item, false);
                                                  }}
                                                  style={{
                                                    minHeight: '44px',
                                                    padding: '0.45rem 0.6rem',
                                                    borderRadius: '0.45rem',
                                                    fontSize: '0.72rem',
                                                    fontWeight: 700,
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    gap: '0.25rem',
                                                    backgroundColor: 'rgba(245, 158, 11, 0.1)',
                                                    color: 'var(--status-warning-text, #92400e)',
                                                    border: '1px solid rgba(245, 158, 11, 0.3)',
                                                    cursor: 'pointer',
                                                    width: '100%'
                                                  }}
                                                  title="Arsipkan Item"
                                                >
                                                  <Archive size={12} />
                                                  <span>Arsip</span>
                                                </button>
                                              ) : (() => {
                                                const rowModMeta = getItemModerationMeta((item as any).moderation_status);
                                                if (rowModMeta && rowModMeta.status === 'needs_fix') {
                                                  return (
                                                    <button
                                                      type="button"
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        openEditSheet(item);
                                                      }}
                                                      style={{
                                                        minHeight: '44px',
                                                        padding: '0.45rem 0.6rem',
                                                        borderRadius: '0.45rem',
                                                        fontSize: '0.72rem',
                                                        fontWeight: 700,
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        gap: '0.25rem',
                                                        backgroundColor: rowModMeta.bg,
                                                        color: rowModMeta.color,
                                                        border: `1px solid ${rowModMeta.border}`,
                                                        cursor: 'pointer',
                                                        width: '100%'
                                                      }}
                                                      title={rowModMeta.title}
                                                    >
                                                      <Edit3 size={12} />
                                                      <span>Perbaiki</span>
                                                    </button>
                                                  );
                                                }
                                                if (rowModMeta && rowModMeta.isLocked) {
                                                  return (
                                                    <button
                                                      type="button"
                                                      disabled
                                                      aria-disabled="true"
                                                      onClick={(e) => e.stopPropagation()}
                                                      style={{
                                                        minHeight: '44px',
                                                        padding: '0.45rem 0.6rem',
                                                        borderRadius: '0.45rem',
                                                        fontSize: '0.72rem',
                                                        fontWeight: 700,
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        gap: '0.25rem',
                                                        backgroundColor: rowModMeta.bg,
                                                        color: rowModMeta.color,
                                                        border: `1px solid ${rowModMeta.border}`,
                                                        cursor: 'not-allowed',
                                                        opacity: 0.65,
                                                        width: '100%'
                                                      }}
                                                      title={rowModMeta.title}
                                                    >
                                                      <Lock size={12} />
                                                      <span>{rowModMeta.shortLabel}</span>
                                                    </button>
                                                  );
                                                }
                                                return (
                                                  <button
                                                    type="button"
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      openArchiveConfirmModal(item, true);
                                                    }}
                                                    style={{
                                                      minHeight: '44px',
                                                      padding: '0.45rem 0.6rem',
                                                      borderRadius: '0.45rem',
                                                      fontSize: '0.72rem',
                                                      fontWeight: 700,
                                                      display: 'inline-flex',
                                                      alignItems: 'center',
                                                      justifyContent: 'center',
                                                      gap: '0.25rem',
                                                      backgroundColor: 'rgba(16, 185, 129, 0.12)',
                                                      color: 'var(--status-open-text, #065f46)',
                                                      border: '1px solid rgba(16, 185, 129, 0.3)',
                                                      cursor: 'pointer',
                                                      width: '100%'
                                                    }}
                                                    title="Aktifkan Kembali ke Katalog"
                                                  >
                                                    <CheckCircle2 size={12} />
                                                    <span>Aktifkan</span>
                                                  </button>
                                                );
                                              })()}
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}

                                  {/* 6. PAGINATION CONTROLS */}
                                  {totalAdminPages > 1 && (
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.65rem', marginTop: '1rem', paddingBottom: '1.5rem' }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                        <button
                                          type="button"
                                          disabled={itemsPage === 1}
                                          onClick={() => setItemsPage((prev: any) => Math.max(prev - 1, 1))}
                                          style={{
                                            background: 'var(--card-bg-gradient)',
                                            border: '1px solid var(--border-light)',
                                            color: itemsPage === 1 ? 'var(--text-muted)' : 'var(--text-primary)',
                                            borderRadius: '0.4rem',
                                            minHeight: '44px',
                                            padding: '0.35rem 0.75rem',
                                            fontSize: '0.75rem',
                                            fontWeight: 700,
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '0.25rem',
                                            cursor: itemsPage === 1 ? 'not-allowed' : 'pointer'
                                          }}
                                        >
                                          <ChevronLeft size={14} />
                                          <span>Prev</span>
                                        </button>

                                        {/* Page Numbers */}
                                        {Array.from({ length: totalAdminPages }).map((_, idx) => {
                                          const pageNum = idx + 1;
                                          if (
                                            totalAdminPages > 5 &&
                                            pageNum !== 1 &&
                                            pageNum !== totalAdminPages &&
                                            Math.abs(pageNum - itemsPage) > 1
                                          ) {
                                            if (pageNum === 2 && itemsPage > 3) {
                                              return <span key={pageNum} style={{ color: 'var(--text-muted)', fontSize: '0.75rem', padding: '0 0.2rem' }}>...</span>;
                                            }
                                            if (pageNum === totalAdminPages - 1 && itemsPage < totalAdminPages - 2) {
                                              return <span key={pageNum} style={{ color: 'var(--text-muted)', fontSize: '0.75rem', padding: '0 0.2rem' }}>...</span>;
                                            }
                                            return null;
                                          }

                                          return (
                                            <button
                                              type="button"
                                              key={pageNum}
                                              onClick={() => setItemsPage(pageNum)}
                                              style={{
                                                border: pageNum === itemsPage ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                                backgroundColor: pageNum === itemsPage ? 'var(--primary)' : 'var(--card-bg-gradient)',
                                                color: pageNum === itemsPage ? 'var(--on-primary, #ffffff)' : 'var(--text-primary)',
                                                borderRadius: '0.4rem',
                                                minWidth: '44px',
                                                minHeight: '44px',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                cursor: 'pointer',
                                                fontSize: '0.75rem',
                                                fontWeight: pageNum === itemsPage ? 800 : 600
                                              }}
                                            >
                                              {pageNum}
                                            </button>
                                          );
                                        })}

                                        <button
                                          type="button"
                                          disabled={itemsPage === totalAdminPages}
                                          onClick={() => setItemsPage((prev: any) => Math.min(prev + 1, totalAdminPages))}
                                          style={{
                                            background: 'var(--card-bg-gradient)',
                                            border: '1px solid var(--border-light)',
                                            color: itemsPage === totalAdminPages ? 'var(--text-muted)' : 'var(--text-primary)',
                                            borderRadius: '0.4rem',
                                            minHeight: '44px',
                                            padding: '0.35rem 0.75rem',
                                            fontSize: '0.75rem',
                                            fontWeight: 700,
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '0.25rem',
                                            cursor: itemsPage === totalAdminPages ? 'not-allowed' : 'pointer'
                                          }}
                                        >
                                          <span>Next</span>
                                          <ChevronRight size={14} />
                                        </button>
                                      </div>

                                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                                        Halaman {itemsPage} dari {totalAdminPages}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              )}

                              {(adminSubTab === 'settings' || adminSubTab === 'profile' || adminSubTab === 'audit_logs' || adminSubTab === 'policies') && (
                                <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat pengaturan...</div>}>
                                  <MobileMerchantSettingsView ctx={ctx} />
                                </React.Suspense>
                              )}

                              {adminSubTab === 'notifications' && (
                                <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat notifikasi...</div>}>
                                  <MobileMerchantNotificationsView ctx={ctx} />
                                </React.Suspense>
                              )}

                              {adminSubTab === 'help' && (
                                <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat pusat bantuan...</div>}>
                                  <MobileMerchantHelpView ctx={ctx} />
                                </React.Suspense>
                              )}

                              {adminSubTab === 'analytics' && (
                                <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', width: '100%', paddingBottom: '30px' }}>
                                  <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat...</div>}><AnalyticsPage
                                    analyticsData={analyticsData}
                                    loading={analyticsLoading}
                                    period={analyticsPeriod}
                                    onPeriodChange={(p) => {
                                      setAnalyticsPeriod(p);
                                      fetchAnalytics(p);
                                    }}
                                    onRefresh={() => fetchAnalytics(analyticsPeriod, true)}
                                    storeSlug={storeSlug || ''}
                                    storeTitle={settings.store_title}
                                    isMobile={true}
                                    onBackToMenu={() => {
                                      setAdminSubTab('menu');
                                      const slug = getStoreSlug();
                                      if (slug) window.history.pushState({}, '', `/${slug}/admin`);
                                    }}
                                    onViewProduct={(pId) => {
                                      openDetailsSheet(pId);
                                    }}
                                  /></React.Suspense>
                                </div>
                              )}

                              {adminSubTab === 'subscription' && (
                                <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', width: '100%', paddingBottom: '30px' }}>
                                  <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat...</div>}><SubscriptionPage
                                    currentQuota={storeQuota}
                                    plans={subscriptionPlans}
                                    settings={settings}
                                    activeView={mobileSubPageView}
                                    onViewChange={(v) => setMobileSubPageView(v)}
                                    initialOrders={initialSubscriptionOrders || undefined}
                                    initialSelectedOrder={initialProofOrder || undefined}
                                    initialProofUrl={initialProofUrl || undefined}
                                    onSuccessUpgrade={() => {
                                      fetchMyQuota();
                                      loadData();
                                      showToast('Status langganan dan kuota berhasil diperbarui!', 'success');
                                    }}
                                    apiBase={API_BASE}
                                    token={token}
                                    onOpenHelp={() => {
                                      setAdminSubTab('help');
                                      const slug = getStoreSlug();
                                      if (slug) window.history.pushState({}, '', appendViewParam(`/${slug}/admin/help`));
                                    }}
                                    onBack={() => {
                                      if (mobileSubPageView !== 'plans') {
                                        if (typeof window !== 'undefined' && window.history.state?.subView) {
                                          window.history.back();
                                        } else {
                                          setMobileSubPageView('plans');
                                          const slug = getStoreSlug();
                                          if (slug) window.history.replaceState({}, '', `/${slug}/admin/subscription`);
                                        }
                                      } else {
                                        setAdminSubTab('menu');
                                        const slug = getStoreSlug();
                                        if (slug) window.history.pushState({}, '', `/${slug}/admin`);
                                      }
                                    }}
                                  /></React.Suspense>
                                </div>
                              )}

                              {FEATURE_MERCHANT_SPONSORED_ADS_ENABLED && adminSubTab === 'ads' && (
                                <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', width: '100%', paddingBottom: '30px' }}>
                                  <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat...</div>}><MerchantAdsView
                                    device="mobile"
                                    isDark={themeMode === 'dark'}
                                    token={token}
                                    storeSlug={storeSlug}
                                    settings={settings}
                                    onToast={(msg, type) => showToast(msg, type || 'success')}
                                  /></React.Suspense>
                                </div>
                              )}

                              {adminSubTab === 'share' && (
                                <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', width: '100%', paddingBottom: '30px' }}>
                                  <QRCodeMobileSubPage
                                    onBack={() => {
                                      setAdminSubTab('menu');
                                      const slug = getStoreSlug();
                                      if (slug) window.history.pushState({}, '', `/${slug}/admin`);
                                    }}
                                    storeSlug={storeSlug || ''}
                                    storeTitle={settings.store_title}
                                    storeLogoUrl={settings.store_logo_url}
                                    storeCoverUrl={settings.store_cover_url}
                                    storeCoverPosition={settings.store_cover_position}
                                    storeSlogan={settings.about_slogan || settings.store_slogan}
                                    aboutDescription={settings.about_description}
                                    storeTheme={settings.store_theme}
                                    themeConfig={settings.theme_config}
                                    plan={settings.plan || storeQuota?.plan?.code}
                                    customDomain={(settings as any).custom_domain || storeQuota?.custom_domain}
                                    customDomainStatus={(settings as any).custom_domain_status || storeQuota?.custom_domain_status}
                                    onToast={showToast}
                                  />
                                </div>
                              )}

                              {adminSubTab === 'rbac' && (
                                <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', width: '100%', paddingBottom: '30px' }}>
                                  <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat...</div>}><AdminRBACManagement
                                    token={token || ''}
                                    currentUserEmail={adminUser?.email}
                                    onClose={() => {
                                      setAdminSubTab('menu');
                                      const slug = getStoreSlug();
                                      if (slug) window.history.pushState({}, '', `/${slug}/admin`);
                                    }}
                                  /></React.Suspense>
                                </div>
                              )}

                              {adminSubTab === 'portal' && (
                                <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', width: '100%', paddingBottom: '30px' }}>
                                  <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat...</div>}><PlatformRolePortal
                                    token={token || ''}
                                    currentUser={adminUser}
                                    onBack={() => {
                                      setAdminSubTab('menu');
                                      const slug = getStoreSlug();
                                      if (slug) window.history.pushState({}, '', `/${slug}/admin`);
                                    }}
                                    onOpenRBAC={() => {
                                      setAdminSubTab('rbac');
                                      const slug = getStoreSlug();
                                      if (slug) window.history.pushState({}, '', `/${slug}/admin/rbac`);
                                    }}
                                  /></React.Suspense>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )
                    )}
    </>
  );
};

export default MobileMerchantAdminShell;
