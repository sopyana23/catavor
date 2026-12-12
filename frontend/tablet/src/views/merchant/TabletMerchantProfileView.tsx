import React from 'react';
import { COOKIE_SESSION_MARKER, markClientSessionActive } from '../../../../shared/auth/cookieSession';
import { GoogleStepUpReauthCard } from '../../../../shared/auth/GoogleStepUpReauthCard';
import { CatalogFieldError } from '../../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../../shared/catalog/catalogFieldValidationStyles';
import { AlertCircle, ArrowLeft, Check, CheckCircle2, Eye, EyeOff, FolderMinus, History, Info, Key, Lock, Mail, RefreshCw, Shield, ShieldCheck, Smartphone, UserCheck, X } from 'lucide-react';

const MFASettingsView = React.lazy(() => import('../../components/MFASettingsView').then(m => ({ default: m.MFASettingsView })));
const TabletAuditLogsView = React.lazy(() => import('../../components/TabletAuditLogsView').then(m => ({ default: m.TabletAuditLogsView })));
const TabletConnectedDevicesView = React.lazy(() => import('../../components/TabletConnectedDevicesView').then(m => ({ default: m.TabletConnectedDevicesView })));
const TabletDangerZoneView = React.lazy(() => import('../../components/TabletDangerZoneView').then(m => ({ default: m.TabletDangerZoneView })));

export interface TabletMerchantProfileViewProps {
  adminUser: any;
  backupPasswordError: any;
  backupPasswordSuccess: any;
  currentStoreObj: any;
  currentUser: any;
  handleAccountDeleted: any;
  handleChangePassword: any;
  handleExportCatalog: any;
  handleExportCatalogJSON: any;
  handleSendProfileBackupOTP: any;
  handleStoreDeleted: any;
  handleUpdateProfileName: any;
  hasCustomPassword: any;
  onLogout: any;
  onTokenUpdate: any;
  onUnauthorized: any;
  passwordFieldErrors: any;
  passwordForm: any;
  profileError: any;
  profileFieldErrors: any;
  profileName: any;
  profileOtpCode: any;
  profileOtpCooldown: any;
  profileOtpError: any;
  profileOtpLoading: any;
  profileOtpSent: any;
  profileOtpSuccess: any;
  profilePasswordMode: any;
  profileSubTab: any;
  profileSuccess: any;
  saving: any;
  setBackupPasswordError: any;
  setBackupPasswordSuccess: any;
  setPasswordFieldErrors: any;
  setPasswordForm: any;
  setProfileFieldErrors: any;
  setProfileName: any;
  setProfileOtpCode: any;
  setProfileOtpError: any;
  setProfileOtpSuccess: any;
  setProfilePasswordMode: any;
  setProfileSubTab: any;
  setShowBackupPasswordSection: any;
  setShowConfirmPassword: any;
  setShowNewPassword: any;
  setShowOldPassword: any;
  showBackupPasswordSection: any;
  showConfirmPassword: any;
  showNewPassword: any;
  showOldPassword: any;
  showToast: any;
  storeSlug: any;
  token: any;
  updatingProfileName: any;
  userStores: any;
}

export const TabletMerchantProfileView: React.FC<TabletMerchantProfileViewProps> = ({
  adminUser,
  backupPasswordError,
  backupPasswordSuccess,
  currentStoreObj,
  currentUser,
  handleAccountDeleted,
  handleChangePassword,
  handleExportCatalog,
  handleExportCatalogJSON,
  handleSendProfileBackupOTP,
  handleStoreDeleted,
  handleUpdateProfileName,
  hasCustomPassword,
  onLogout,
  onTokenUpdate,
  onUnauthorized,
  passwordFieldErrors,
  passwordForm,
  profileError,
  profileFieldErrors,
  profileName,
  profileOtpCode,
  profileOtpCooldown,
  profileOtpError,
  profileOtpLoading,
  profileOtpSent,
  profileOtpSuccess,
  profilePasswordMode,
  profileSubTab,
  profileSuccess,
  saving,
  setBackupPasswordError,
  setBackupPasswordSuccess,
  setPasswordFieldErrors,
  setPasswordForm,
  setProfileFieldErrors,
  setProfileName,
  setProfileOtpCode,
  setProfileOtpError,
  setProfileOtpSuccess,
  setProfilePasswordMode,
  setProfileSubTab,
  setShowBackupPasswordSection,
  setShowConfirmPassword,
  setShowNewPassword,
  setShowOldPassword,
  showBackupPasswordSection,
  showConfirmPassword,
  showNewPassword,
  showOldPassword,
  showToast,
  storeSlug,
  token,
  updatingProfileName,
  userStores,
}) => {
  const [backupGoogleReauthToken, setBackupGoogleReauthToken] = React.useState<string>('');
  const submitBackupPasswordWithReauth = async (e?: React.FormEvent) => {
    e?.preventDefault?.();
    const res = await handleChangePassword(e, backupGoogleReauthToken);
    if (res?.ok || res?.reauthRequired) {
      setBackupGoogleReauthToken('');
    }
  };
  return (
    (
          <div style={{
            flex: 1,
            minHeight: 0,
            height: '100%',
            maxHeight: '100%',
            overflowY: 'auto',
            overflowX: 'hidden',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain',
            width: '100%',
            boxSizing: 'border-box'
          }}>
            <div style={{
              maxWidth: '1040px',
              margin: '0 auto',
              padding: '1.75rem 2rem 8rem 2rem',
              width: '100%',
              boxSizing: 'border-box',
              overflowX: 'hidden'
            }}>
            {/* Segmented Control Header with Guaranteed Consistent Tab Bar Position (Desktop Parity with Tablet Ergonomics) */}
            <div style={{ marginBottom: '1.5rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '1.25rem' }}>
              {/* Row 1: Page Title and Subtitle */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.85rem' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: 'var(--primary-glow)', border: '1px solid var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                    Akun &amp; Keamanan
                  </h2>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0 0', lineHeight: 1.4 }}>
                    Kelola kredensial akun, sesi login aktif, log audit riwayat, dan penutupan akun katalog.
                  </p>
                </div>
              </div>

              {/* Row 2: Dedicated Full-Width Segmented SubTab Track with Zero Page-Level Horizontal Spill */}
              <div 
                className="no-scrollbar"
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  minWidth: 0,
                  overflowX: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  scrollbarWidth: 'none',
                  msOverflowStyle: 'none',
                  overscrollBehaviorX: 'contain',
                  paddingBottom: '2px',
                  marginBottom: '0.85rem',
                  boxSizing: 'border-box'
                }}
              >
                <div 
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.4rem',
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: 'var(--bg-deep)',
                    padding: '0.35rem',
                    borderRadius: '0.75rem',
                    border: '1px solid var(--border-light)'
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setProfileSubTab('info')}
                    style={{
                      minHeight: '44px',
                      padding: '0.45rem 1rem',
                      borderRadius: '0.55rem',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      border: profileSubTab === 'info' ? '1px solid var(--primary)' : '1px solid transparent',
                      backgroundColor: profileSubTab === 'info' ? 'var(--primary)' : 'transparent',
                      color: profileSubTab === 'info' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                      boxShadow: profileSubTab === 'info' ? '0 2px 8px var(--primary-glow)' : 'none',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <UserCheck size={15} />
                    <span>Profil Pengguna</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setProfileSubTab('devices')}
                    style={{
                      minHeight: '44px',
                      padding: '0.45rem 1rem',
                      borderRadius: '0.55rem',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      border: (profileSubTab === 'devices' || (profileSubTab as string) === 'security') ? '1px solid var(--primary)' : '1px solid transparent',
                      backgroundColor: (profileSubTab === 'devices' || (profileSubTab as string) === 'security') ? 'var(--primary)' : 'transparent',
                      color: (profileSubTab === 'devices' || (profileSubTab as string) === 'security') ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                      boxShadow: (profileSubTab === 'devices' || (profileSubTab as string) === 'security') ? '0 2px 8px var(--primary-glow)' : 'none',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <Smartphone size={15} />
                    <span>Sesi &amp; Perangkat</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setProfileSubTab('audit_logs')}
                    style={{
                      minHeight: '44px',
                      padding: '0.45rem 1rem',
                      borderRadius: '0.55rem',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      border: (profileSubTab === 'audit_logs' || (profileSubTab as string) === 'logs') ? '1px solid var(--primary)' : '1px solid transparent',
                      backgroundColor: (profileSubTab === 'audit_logs' || (profileSubTab as string) === 'logs') ? 'var(--primary)' : 'transparent',
                      color: (profileSubTab === 'audit_logs' || (profileSubTab as string) === 'logs') ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                      boxShadow: (profileSubTab === 'audit_logs' || (profileSubTab as string) === 'logs') ? '0 2px 8px var(--primary-glow)' : 'none',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <History size={15} />
                    <span>Riwayat Log &amp; Audit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setProfileSubTab('danger')}
                    style={{
                      minHeight: '44px',
                      padding: '0.45rem 1rem',
                      borderRadius: '0.55rem',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      border: profileSubTab === 'danger' ? '1px solid var(--border-light)' : '1px solid transparent',
                      backgroundColor: profileSubTab === 'danger' ? 'var(--bg-card, rgba(255,255,255,0.06))' : 'transparent',
                      color: profileSubTab === 'danger' ? 'var(--text-primary)' : 'var(--text-secondary)',
                      boxShadow: profileSubTab === 'danger' ? 'var(--shadow-sm)' : 'none',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <FolderMinus size={15} />
                    <span>Penutupan Akun &amp; Katalog</span>
                  </button>
                </div>
              </div>

              {/* Dedicated Description Row: Ditempatkan di bawah baris judul & tab dengan min-height stabil */}
              <div style={{ minHeight: '38px', display: 'flex', alignItems: 'center' }}>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
                  <strong style={{ color: 'var(--text-primary)', marginRight: '0.35rem' }}>
                    {profileSubTab === 'info'
                      ? 'Profil Pengelola Katalog:'
                      : (profileSubTab === 'devices' || (profileSubTab as string) === 'security')
                        ? 'Keamanan & Sesi Perangkat:'
                        : profileSubTab === 'danger'
                          ? 'Penutupan Akun & Katalog:'
                          : 'Riwayat Aktivitas & Log Audit:'}
                  </strong>
                  {profileSubTab === 'info' 
                    ? 'Kelola identitas akun pengelola katalog Anda dan perbarui nama profil tampilan.' 
                    : (profileSubTab === 'devices' || (profileSubTab as string) === 'security')
                      ? 'Pantau semua perangkat komputer dan smartphone yang sedang aktif terhubung ke akun Anda.'
                      : profileSubTab === 'danger'
                        ? 'Opsi lanjutan untuk menghapus profil katalog aktif atau mengajukan penutupan akun pengguna permanen.'
                        : 'Riwayat aktivitas katalog, perubahan harga, password, serta login Anda'}
                </p>
              </div>
            </div>

            {/* SUB-TAB 1: PROFIL PENGGUNA (Desktop Parity with Tablet Ergonomics) */}
            {profileSubTab === 'info' && (
              <div className="glass-panel" style={{
                maxWidth: '640px',
                padding: '1.75rem',
                borderRadius: '1rem',
                border: '1px solid var(--border-light)',
                background: 'var(--card-bg-gradient)'
              }}>
                {profileSuccess && (
                  <div className="alert-message alert-success" style={{ marginBottom: '1.25rem' }}>
                    <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
                    <span>{profileSuccess}</span>
                  </div>
                )}
                {profileError && (
                  <div className="alert-message alert-error" style={{ marginBottom: '1.25rem' }}>
                    <AlertCircle size={16} style={{ flexShrink: 0 }} />
                    <span>{profileError}</span>
                  </div>
                )}

                {/* Account Summary Overview Card */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '0.85rem',
                  marginBottom: '1.5rem',
                  padding: '1.1rem',
                  borderRadius: '0.85rem',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1px solid var(--border-light)'
                }}>
                  <div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>Role Akun</span>
                    <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--primary)', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Shield size={14} />
                      {(adminUser?.role === 'superadmin' || adminUser?.is_superadmin) ? 'Superadmin Platform' : 'Pengelola Katalog (Merchant)'}
                    </div>
                  </div>

                  <div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>ID Akun Pengguna</span>
                    <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '0.2rem', fontFamily: 'monospace' }}>
                      #{adminUser?.id || currentUser?.id || '-'}
                    </div>
                  </div>

                  <div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>Status Otentikasi</span>
                    <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--status-success-text, #047857)', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Check size={14} />
                      Aktif &amp; Terverifikasi
                    </div>
                  </div>
                </div>

                {/* Edit Profile Name Form */}
                <form noValidate onSubmit={handleUpdateProfileName} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <div className="form-group" data-field-key="profile_name">
                    <label className="form-label">
                      Nama Lengkap Pengelola / Admin *
                    </label>
                    <input
                      type="text"
                      aria-label="Nama Lengkap Pengelola atau Admin"
                      className="form-input"
                      placeholder="Nama lengkap Anda..."
                      value={profileName}
                      onChange={(e) => {
                        setProfileName(e.target.value);
                        if (profileFieldErrors.name) setProfileFieldErrors((prev: any) => ({ ...prev, name: undefined }));
                      }}
                      style={catalogInvalidInputStyle(profileFieldErrors.name)}
                    />
                    <CatalogFieldError message={profileFieldErrors.name} />
                    <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', margin: '0.35rem 0 0 0' }}>
                      Nama ini digunakan sebagai identitas akun pengelola dan ditampilkan pada catatan riwayat log aktivitas.
                    </p>
                  </div>

                  <div className="form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                      <label className="form-label" style={{ margin: 0 }}>
                        Alamat Email Login Terdaftar
                      </label>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <Lock size={12} /> Terkunci
                      </span>
                    </div>
                    <div style={{ position: 'relative' }}>
                      <input 
                        type="email" 
                        className="form-input"
                        disabled
                        aria-label="Alamat email login terdaftar"
                        value={adminUser?.email || currentUser?.email || ''}
                        style={{
                          opacity: 0.85,
                          cursor: 'not-allowed',
                          paddingRight: '2.5rem'
                        }}
                      />
                      <div style={{ position: 'absolute', right: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}>
                        <Lock size={15} />
                      </div>
                    </div>
                    <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', margin: '0.35rem 0 0 0', lineHeight: 1.4 }}>
                      Alamat email terdaftar dikunci untuk integritas keamanan Single Sign-On (SSO) dan sinkronisasi hak kelola lintas katalog.
                    </p>
                  </div>

                  <div style={{
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    borderRadius: '0.75rem',
                    padding: '0.85rem 1rem',
                    fontSize: '0.78rem',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.5,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.55rem'
                  }}>
                    <Info size={16} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: '2px' }} />
                    <div>
                      <strong style={{ color: 'var(--text-primary)' }}>Catatan Keamanan Akun:</strong> Kata sandi dan email akun Anda tersinkronisasi dengan sistem autentikasi pusat. Jika memerlukan pemulihan akses, gunakan fitur lupa sandi di halaman login utama.
                    </div>
                  </div>

                  <div>
                    <button 
                      type="submit" 
                      className="btn-primary"
                      disabled={updatingProfileName || !profileName.trim() || profileName.trim() === (adminUser?.name || currentUser?.name || '')}
                      style={{ padding: '0.65rem 1.6rem', fontSize: '0.85rem', fontWeight: 800 }}
                    >
                      {updatingProfileName ? (
                        <>
                          <RefreshCw size={15} className="animate-spin" />
                          <span>Menyimpan...</span>
                        </>
                      ) : (
                        <span>Simpan Nama Profil</span>
                      )}
                    </button>
                  </div>
                </form>

                {/* Backup Password Accordion Section */}
                <div style={{
                  marginTop: '1.5rem',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1px solid var(--border-light)',
                  borderRadius: '0.85rem',
                  padding: '1.15rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <Key size={16} style={{ color: 'var(--primary)' }} />
                        <span>{hasCustomPassword ? 'Ubah Kata Sandi Akun' : 'Kata Sandi Akun Cadangan (Opsional)'}</span>
                      </div>
                      <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', margin: '0.25rem 0 0 0' }}>
                        {hasCustomPassword
                          ? 'Perbarui kata sandi akun Anda secara berkala untuk menjaga keamanan akun dan proteksi data toko Anda.'
                          : 'Setel kata sandi agar Anda tetap dapat login manual via email & kata sandi jika sewaktu-waktu Google SSO mengalami gangguan.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowBackupPasswordSection(!showBackupPasswordSection)}
                      className="btn-secondary"
                      style={{ minHeight: '44px', padding: '0.45rem 0.95rem', fontSize: '0.76rem', borderRadius: '0.5rem', fontWeight: 700 }}
                    >
                      {showBackupPasswordSection ? 'Tutup Formulir' : (hasCustomPassword ? 'Ubah Kata Sandi' : 'Setel Kata Sandi')}
                    </button>
                  </div>

                  {showBackupPasswordSection && (
                    <div style={{ marginTop: '1.1rem', paddingTop: '1.1rem', borderTop: '1px solid var(--border-light)' }}>
                      {backupPasswordSuccess && (
                        <div 
                          className="animate-fade-in"
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.75rem',
                            padding: '0.85rem 1rem',
                            borderRadius: '0.75rem',
                            background: 'rgba(16, 185, 129, 0.08)',
                            border: '1px solid rgba(16, 185, 129, 0.28)',
                            backdropFilter: 'blur(8px)',
                            marginBottom: '0.95rem',
                            boxShadow: '0 4px 16px rgba(16, 185, 129, 0.08)'
                          }}
                        >
                          <div style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '50%',
                            background: 'rgba(16, 185, 129, 0.16)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            color: '#10b981',
                            marginTop: '1px'
                          }}>
                            <CheckCircle2 size={16} strokeWidth={2.5} />
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--status-success-text, #047857)', letterSpacing: '0.01em' }}>
                                Berhasil Disimpan
                              </span>
                              <span style={{
                                fontSize: '0.65rem',
                                fontWeight: 700,
                                padding: '0.1rem 0.45rem',
                                borderRadius: '999px',
                                background: 'rgba(16, 185, 129, 0.2)',
                                color: 'var(--status-success-text, #047857)',
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em'
                              }}>
                                Sandi Aktif
                              </span>
                            </div>
                            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                              {backupPasswordSuccess}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setBackupPasswordSuccess(null)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--text-secondary)',
                              cursor: 'pointer',
                              minWidth: '44px',
                              minHeight: '44px',
                              padding: 0,
                              borderRadius: '0.35rem',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              opacity: 0.7,
                              flexShrink: 0
                            }}
                            title="Tutup pemberitahuan"
                            aria-label="Tutup pemberitahuan"
                          >
                            <X size={15} />
                          </button>
                        </div>
                      )}

                      {backupPasswordError && (
                        <div 
                          className="animate-fade-in"
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.75rem',
                            padding: '0.85rem 1rem',
                            borderRadius: '0.75rem',
                            background: 'rgba(239, 68, 68, 0.08)',
                            border: '1px solid rgba(239, 68, 68, 0.28)',
                            backdropFilter: 'blur(8px)',
                            marginBottom: '0.95rem',
                            boxShadow: '0 4px 16px rgba(239, 68, 68, 0.08)'
                          }}
                        >
                          <div style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '50%',
                            background: 'rgba(239, 68, 68, 0.16)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            color: '#ef4444',
                            marginTop: '1px'
                          }}>
                            <AlertCircle size={16} strokeWidth={2.5} />
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--status-danger-text, #b91c1c)', letterSpacing: '0.01em' }}>
                                Gagal Menyimpan
                              </span>
                              <span style={{
                                fontSize: '0.65rem',
                                fontWeight: 700,
                                padding: '0.1rem 0.45rem',
                                borderRadius: '999px',
                                background: 'rgba(239, 68, 68, 0.2)',
                                color: 'var(--status-danger-text, #b91c1c)',
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em'
                              }}>
                                Perhatian
                              </span>
                            </div>
                            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                              {backupPasswordError}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setBackupPasswordError(null)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--text-secondary)',
                              cursor: 'pointer',
                              minWidth: '44px',
                              minHeight: '44px',
                              padding: 0,
                              borderRadius: '0.35rem',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              opacity: 0.7,
                              flexShrink: 0
                            }}
                            title="Tutup pemberitahuan"
                            aria-label="Tutup pemberitahuan"
                          >
                            <X size={15} />
                          </button>
                        </div>
                      )}

                      {/* Petunjuk Kriteria Keamanan Kata Sandi */}
                      <div style={{
                        padding: '0.85rem 1rem',
                        borderRadius: '0.75rem',
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: '1px solid var(--border-light)',
                        marginBottom: '0.95rem'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.45rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            <ShieldCheck size={16} style={{ color: 'var(--primary)' }} />
                            <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                              Kriteria Keamanan Kata Sandi (Standar Industri)
                            </span>
                          </div>
                          <span style={{
                            fontSize: '0.62rem',
                            fontWeight: 700,
                            padding: '0.15rem 0.45rem',
                            borderRadius: '999px',
                            background: 'rgba(59, 130, 246, 0.12)',
                            color: 'var(--status-info-text, #0369a1)',
                            border: '1px solid rgba(59, 130, 246, 0.25)'
                          }}>
                            Best Practice
                          </span>
                        </div>
                        <p style={{ margin: '0 0 0.55rem 0', fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                          Demi menjaga keamanan akun toko dari serangan brute-force, kata sandi mengikuti standar NIST SP 800-63B:
                        </p>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.45rem' }}>
                          {[
                            { label: 'Minimal 10 karakter', valid: [...(passwordForm.new_password || '')].length >= 10 },
                            { label: 'Maksimal 72 karakter/byte', valid: (passwordForm.new_password?.length || 0) > 0 && new TextEncoder().encode(passwordForm.new_password || '').length <= 72 },
                            { label: 'Kombinasi huruf & angka/simbol (bila < 15 kar)', valid: [...(passwordForm.new_password || '')].length >= 15 || (/[a-zA-Z]/.test(passwordForm.new_password || '') && (/[0-9]/.test(passwordForm.new_password || '') || /[^a-zA-Z0-9\s]/.test(passwordForm.new_password || ''))) },
                          ].map((req, idx) => (
                            <div
                              key={idx}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.4rem',
                                fontSize: '0.71rem',
                                fontWeight: req.valid ? 700 : 500,
                                color: req.valid ? 'var(--status-success-text, #047857)' : 'var(--text-secondary)',
                                transition: 'all 0.2s ease'
                              }}
                            >
                              <div style={{
                                width: '15px',
                                height: '15px',
                                borderRadius: '50%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                background: req.valid ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255, 255, 255, 0.08)',
                                color: req.valid ? 'var(--status-success-text, #047857)' : 'var(--text-secondary)',
                                flexShrink: 0
                              }}>
                                {req.valid ? <Check size={10} strokeWidth={3} /> : <span style={{ width: '4px', height: '4px', borderRadius: '50%', background: 'currentColor' }} />}
                              </div>
                              <span>{req.label}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {profilePasswordMode === 'otp' ? (
                        <div style={{
                          marginTop: '0.85rem',
                          padding: '1.25rem',
                          borderRadius: '0.75rem',
                          background: 'var(--bg-deep)',
                          border: '1.5px solid var(--border-light)',
                          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.04)'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                              <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '8px',
                                background: 'var(--primary-glow, rgba(16, 185, 129, 0.15))',
                                color: 'var(--primary)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                              }}>
                                <Key size={16} />
                              </div>
                              <div>
                                <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                  Pemulihan Kata Sandi via OTP Email
                                </h4>
                                <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                                  Kode OTP akan dikirimkan ke email terdaftar: <strong style={{ color: 'var(--primary)', fontWeight: 700 }}>{adminUser?.email || currentUser?.email}</strong>
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setProfilePasswordMode('standard');
                                setProfileOtpError(null);
                                setProfileOtpSuccess(null);
                              }}
                              className="btn-dynamic-outline"
                              style={{ minHeight: '44px' }}
                              title="Kembali menggunakan kata sandi lama / saat ini"
                            >
                              <ArrowLeft size={13} strokeWidth={2.5} style={{ flexShrink: 0 }} />
                              <span>Batal &amp; Gunakan Sandi Lama</span>
                            </button>
                          </div>

                          {profileOtpSuccess && (
                            <div style={{
                              marginBottom: '0.85rem',
                              fontSize: '0.75rem',
                              padding: '0.65rem 0.85rem',
                              borderRadius: '0.5rem',
                              background: 'rgba(16, 185, 129, 0.12)',
                              border: '1px solid rgba(16, 185, 129, 0.3)',
                              color: 'var(--status-success-text, #047857)',
                              fontWeight: 600,
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.45rem'
                            }}>
                              <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
                              <span>{profileOtpSuccess}</span>
                            </div>
                          )}
                          {profileOtpError && (
                            <div style={{
                              marginBottom: '0.85rem',
                              fontSize: '0.75rem',
                              padding: '0.65rem 0.85rem',
                              borderRadius: '0.5rem',
                              background: 'rgba(239, 68, 68, 0.12)',
                              border: '1px solid rgba(239, 68, 68, 0.3)',
                              color: 'var(--status-danger-text, #b91c1c)',
                              fontWeight: 600,
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.45rem'
                            }}>
                              <AlertCircle size={15} style={{ flexShrink: 0 }} />
                              <span>{profileOtpError}</span>
                            </div>
                          )}

                          {!profileOtpSent ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.75rem' }}>
                              <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                                Klik tombol di bawah untuk menerima 6-digit kode OTP ke alamat email terdaftar Anda guna mereset kata sandi akun secara aman.
                              </p>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  onClick={handleSendProfileBackupOTP}
                                  disabled={profileOtpLoading}
                                  className="btn-primary"
                                  style={{
                                    minHeight: '44px',
                                    padding: '0.6rem 1.35rem',
                                    fontSize: '0.8rem',
                                    fontWeight: 800,
                                    borderRadius: '0.55rem',
                                    cursor: profileOtpLoading ? 'not-allowed' : 'pointer'
                                  }}
                                >
                                  <Mail size={15} />
                                  <span style={{ whiteSpace: 'nowrap' }}>{profileOtpLoading ? 'Mengirim OTP...' : 'Kirim Kode OTP'}</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div style={{ marginBottom: '0.85rem', maxWidth: '240px' }}>
                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.35rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                  Kode OTP 6-Digit
                                </label>
                                <input
                                  type="text"
                                  maxLength={6}
                                  placeholder="------"
                                  value={profileOtpCode}
                                  onChange={(e) => setProfileOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                                  className="form-input"
                                  style={{
                                    padding: '0.6rem',
                                    borderRadius: '0.5rem',
                                    fontSize: '1.35rem',
                                    fontWeight: 800,
                                    letterSpacing: '8px',
                                    textAlign: 'center',
                                    fontFamily: 'monospace',
                                    border: '2px solid var(--primary)',
                                    color: 'var(--primary)'
                                  }}
                                />
                              </div>

                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem', marginBottom: '0.85rem' }}>
                                <div className="form-group">
                                  <label className="form-label" style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                    Kata Sandi Baru
                                  </label>
                                  <div style={{ position: 'relative' }}>
                                    <input
                                      type={showNewPassword ? 'text' : 'password'}
                                      className="form-input"
                                      placeholder="Minimal 10 karakter"
                                      value={passwordForm.new_password}
                                      onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })}
                                      style={{ minHeight: '46px', paddingRight: '3rem' }}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setShowNewPassword(!showNewPassword)}
                                      aria-label={showNewPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                      style={{
                                        position: 'absolute',
                                        right: '0.15rem',
                                        top: '50%',
                                        transform: 'translateY(-50%)',
                                        width: '44px',
                                        height: '44px',
                                        background: 'none',
                                        border: 'none',
                                        padding: 0,
                                        cursor: 'pointer',
                                        color: 'var(--text-secondary)',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                      }}
                                      title={showNewPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                    >
                                      {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                  </div>
                                </div>
                                <div className="form-group">
                                  <label className="form-label" style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                    Konfirmasi Kata Sandi Baru
                                  </label>
                                  <div style={{ position: 'relative' }}>
                                    <input
                                      type={showConfirmPassword ? 'text' : 'password'}
                                      className="form-input"
                                      placeholder="Ulangi kata sandi baru"
                                      value={passwordForm.confirm_password}
                                      onChange={(e) => setPasswordForm({ ...passwordForm, confirm_password: e.target.value })}
                                      style={{ minHeight: '46px', paddingRight: '3rem' }}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                      aria-label={showConfirmPassword ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
                                      style={{
                                        position: 'absolute',
                                        right: '0.15rem',
                                        top: '50%',
                                        transform: 'translateY(-50%)',
                                        width: '44px',
                                        height: '44px',
                                        background: 'none',
                                        border: 'none',
                                        padding: 0,
                                        cursor: 'pointer',
                                        color: 'var(--text-secondary)',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                      }}
                                      title={showConfirmPassword ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
                                    >
                                      {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                  </div>
                                </div>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  onClick={handleChangePassword}
                                  disabled={saving || profileOtpCode.length !== 6}
                                  className="btn-primary"
                                  style={{
                                    minHeight: '44px',
                                    padding: '0.6rem 1.4rem',
                                    fontSize: '0.8rem',
                                    fontWeight: 800,
                                    cursor: (saving || profileOtpCode.length !== 6) ? 'not-allowed' : 'pointer',
                                    opacity: (saving || profileOtpCode.length !== 6) ? 0.6 : 1
                                  }}
                                >
                                  <CheckCircle2 size={15} />
                                  <span style={{ whiteSpace: 'nowrap' }}>{saving ? 'Memverifikasi...' : 'Verifikasi & Simpan'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={handleSendProfileBackupOTP}
                                  disabled={profileOtpCooldown > 0 || profileOtpLoading}
                                  className="btn-secondary"
                                  style={{
                                    minHeight: '44px',
                                    padding: '0.55rem 0.95rem',
                                    fontSize: '0.78rem',
                                    cursor: profileOtpCooldown > 0 ? 'default' : 'pointer',
                                    color: profileOtpCooldown > 0 ? 'var(--text-muted)' : 'var(--text-primary)'
                                  }}
                                >
                                  <RefreshCw size={13} className={profileOtpLoading ? 'animate-spin' : ''} />
                                  <span>{profileOtpCooldown > 0 ? `Kirim ulang OTP (${profileOtpCooldown}s)` : 'Kirim Ulang OTP'}</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <form noValidate onSubmit={submitBackupPasswordWithReauth} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginTop: '0.75rem' }}>
                          {hasCustomPassword && (
                            <div style={{ maxWidth: '460px' }} data-field-key="pwd_old_password">
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                                <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700, margin: 0 }}>Kata Sandi Saat Ini</label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProfilePasswordMode('otp');
                                    setProfileOtpError(null);
                                    setProfileOtpSuccess(null);
                                  }}
                                  className="btn-dynamic-outline"
                                  style={{ minHeight: '44px' }}
                                  title="Gunakan verifikasi OTP jika lupa kata sandi lama"
                                >
                                  Lupa Kata Sandi?
                                </button>
                              </div>
                              <div style={{ position: 'relative' }}>
                                <input
                                  type={showOldPassword ? 'text' : 'password'}
                                  className="form-input"
                                  placeholder="Masukkan kata sandi akun saat ini"
                                  value={passwordForm.old_password}
                                  onChange={(e) => {
                                    setPasswordForm({ ...passwordForm, old_password: e.target.value });
                                    if (passwordFieldErrors.old_password) setPasswordFieldErrors((prev: any) => ({ ...prev, old_password: undefined }));
                                  }}
                                  style={{ minHeight: '46px', paddingRight: '3rem', ...catalogInvalidInputStyle(passwordFieldErrors.old_password) }}
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowOldPassword(!showOldPassword)}
                                  aria-label={showOldPassword ? 'Sembunyikan kata sandi saat ini' : 'Tampilkan kata sandi saat ini'}
                                  style={{
                                    position: 'absolute',
                                    right: '0.15rem',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    width: '44px',
                                    height: '44px',
                                    background: 'none',
                                    border: 'none',
                                    padding: 0,
                                    cursor: 'pointer',
                                    color: 'var(--text-secondary)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                  }}
                                  title={showOldPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                >
                                  {showOldPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                              </div>
                              <CatalogFieldError message={passwordFieldErrors.old_password} />
                            </div>
                          )}

                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem' }}>
                            <div className="form-group" data-field-key="pwd_new_password">
                              <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700 }}>
                                Kata Sandi Baru
                              </label>
                              <div style={{ position: 'relative' }}>
                                <input
                                  type={showNewPassword ? 'text' : 'password'}
                                  className="form-input"
                                  placeholder="Minimal 10 karakter"
                                  value={passwordForm.new_password}
                                  onChange={(e) => {
                                    setPasswordForm({ ...passwordForm, new_password: e.target.value });
                                    if (passwordFieldErrors.new_password) setPasswordFieldErrors((prev: any) => ({ ...prev, new_password: undefined }));
                                  }}
                                  style={{ minHeight: '46px', paddingRight: '3rem', ...catalogInvalidInputStyle(passwordFieldErrors.new_password) }}
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowNewPassword(!showNewPassword)}
                                  aria-label={showNewPassword ? 'Sembunyikan kata sandi baru' : 'Tampilkan kata sandi baru'}
                                  style={{
                                    position: 'absolute',
                                    right: '0.15rem',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    width: '44px',
                                    height: '44px',
                                    background: 'none',
                                    border: 'none',
                                    padding: 0,
                                    cursor: 'pointer',
                                    color: 'var(--text-secondary)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                  }}
                                  title={showNewPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                >
                                  {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                              </div>
                              <CatalogFieldError message={passwordFieldErrors.new_password} />
                            </div>

                            <div className="form-group" data-field-key="pwd_confirm_password">
                              <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700 }}>
                                Konfirmasi Kata Sandi Baru
                              </label>
                              <div style={{ position: 'relative' }}>
                                <input
                                  type={showConfirmPassword ? 'text' : 'password'}
                                  className="form-input"
                                  placeholder="Ulangi kata sandi baru"
                                  value={passwordForm.confirm_password}
                                  onChange={(e) => {
                                    setPasswordForm({ ...passwordForm, confirm_password: e.target.value });
                                    if (passwordFieldErrors.confirm_password) setPasswordFieldErrors((prev: any) => ({ ...prev, confirm_password: undefined }));
                                  }}
                                  style={{ minHeight: '46px', paddingRight: '3rem', ...catalogInvalidInputStyle(passwordFieldErrors.confirm_password) }}
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                  aria-label={showConfirmPassword ? 'Sembunyikan konfirmasi kata sandi baru' : 'Tampilkan konfirmasi kata sandi baru'}
                                  style={{
                                    position: 'absolute',
                                    right: '0.15rem',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    width: '44px',
                                    height: '44px',
                                    background: 'none',
                                    border: 'none',
                                    padding: 0,
                                    cursor: 'pointer',
                                    color: 'var(--text-secondary)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                  }}
                                  title={showConfirmPassword ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
                                >
                                  {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                              </div>
                              <CatalogFieldError message={passwordFieldErrors.confirm_password} />
                            </div>
                          </div>

                          {!hasCustomPassword && (
                            <GoogleStepUpReauthCard
                              userEmail={adminUser?.email || currentUser?.email}
                              apiBase="/api"
                              reauthToken={backupGoogleReauthToken}
                              onTokenChange={(tok) => setBackupGoogleReauthToken(tok)}
                              disabled={saving}
                              actionLabel="menyetel kata sandi cadangan pertama"
                            />
                          )}

                          <div style={{ marginTop: '0.45rem' }}>
                            <button
                              type="submit"
                              disabled={saving || (!hasCustomPassword && !backupGoogleReauthToken.trim())}
                              className="btn-primary"
                              style={{
                                minHeight: '44px',
                                padding: '0.6rem 1.4rem',
                                fontSize: '0.82rem',
                                cursor: (saving || (!hasCustomPassword && !backupGoogleReauthToken.trim())) ? 'not-allowed' : 'pointer',
                                opacity: (saving || (!hasCustomPassword && !backupGoogleReauthToken.trim())) ? 0.6 : 1
                              }}
                            >
                              {saving ? (
                                <>
                                  <RefreshCw size={15} className="animate-spin" />
                                  <span>Menyimpan...</span>
                                </>
                              ) : hasCustomPassword ? (
                                <>
                                  <Lock size={15} />
                                  <span>Perbarui Kata Sandi</span>
                                </>
                              ) : (
                                <>
                                  <Key size={15} />
                                  <span>Simpan Kata Sandi Cadangan</span>
                                </>
                              )}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SUB-TAB 2: SESI & PERANGKAT TERHUBUNG */}
            {profileSubTab === 'devices' && (
              <div className="animate-fade-in">
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat modul...</div>}>
<MFASettingsView
                  token={token}
                  apiBase="/api"
                  showToast={(type, message) => showToast(message, type as 'success' | 'error')}
                  onTokenUpdate={() => {
                    markClientSessionActive();
                    onTokenUpdate?.(COOKIE_SESSION_MARKER);
                  }}
                />
</React.Suspense>
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat modul...</div>}>
<TabletConnectedDevicesView
                  token={token}
                  showToast={showToast}
                  onLogoutCurrent={onLogout}
                  onLogout={onLogout}
                  onUnauthorized={onUnauthorized}
                />
</React.Suspense>
              </div>
            )}

            {/* SUB-TAB 3: JEJAK AUDIT & LOG AKTIVITAS */}
            {profileSubTab === 'audit_logs' && (
              <div className="animate-fade-in">
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat modul...</div>}>
<TabletAuditLogsView
                  token={token}
                  currentUser={adminUser || currentUser}
                  storeSlug={storeSlug}
                  showToast={showToast}
                  onLogout={onLogout}
                  onUnauthorized={onUnauthorized}
                />
</React.Suspense>
              </div>
            )}

            {/* SUB-TAB 4: PENUTUPAN AKUN & KATALOG */}
            {profileSubTab === 'danger' && (
              <div className="animate-fade-in">
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat modul...</div>}>
<TabletDangerZoneView
                  currentStore={currentStoreObj}
                  currentUser={adminUser || currentUser}
                  userStores={userStores}
                  token={token}
                  onStoreDeleted={handleStoreDeleted}
                  onAccountDeleted={handleAccountDeleted}
                  onExportCatalog={handleExportCatalog}
                  onExportCatalogJSON={handleExportCatalogJSON}
                  showToast={showToast}
                />
</React.Suspense>
              </div>
            )}
            </div>
          </div>
        )
  );
};

export default TabletMerchantProfileView;
