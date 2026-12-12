import React from 'react';
import { exportAuditLogsFile, formatAuditDateTimeWIB, MERCHANT_AUDIT_CATEGORIES } from '../../../shared/audit/auditHelpers';
import { COOKIE_SESSION_MARKER, getClientSessionMarker, markClientSessionActive } from '../../../shared/auth/cookieSession';
import { GoogleStepUpReauthCard } from '../../../shared/auth/GoogleStepUpReauthCard';
import { CatalogFieldError } from '../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../shared/catalog/catalogFieldValidationStyles';
import { DesktopCustomSelect } from '../components/DesktopCustomSelect';
import { API_BASE } from '../utils/apiClient';
import { isSuperAdmin } from '../utils/rbac';
import { AlertCircle, ArrowLeft, Check, CheckCircle2, ChevronLeft, ChevronRight, Copy, CreditCard, Download, Eye, EyeOff, FileText, Flag, FolderMinus, History, Info, Key, Loader, Lock, Mail, Package, RefreshCw, Search, Shield, ShieldCheck, Store, UserCheck, X } from 'lucide-react';

const MFASettingsView = React.lazy(() => import('../components/MFASettingsView').then(m => ({ default: m.MFASettingsView })))
const ConnectedDevicesView = React.lazy(() => import('../components/ConnectedDevicesView').then(m => ({ default: m.ConnectedDevicesView })))
const DangerZoneSettingsView = React.lazy(() => import('../components/DangerZoneSettingsView').then(m => ({ default: m.DangerZoneSettingsView })))

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopAccountSecurityViewProps {
  activityCategory: any;
  activityHasMore: any;
  activityLimit: any;
  activityLoading: any;
  activityLogs: any[];
  activityPage: any;
  activitySearch: any;
  activitySearchInput: any;
  activitySearchTimerRef: any;
  activitySelectedLog: any;
  activityTotal: any;
  adminUser: any;
  backupPasswordError: any;
  backupPasswordForm: any;
  backupPasswordLoading: any;
  backupPasswordSuccess: any;
  copiedActivityDiff: any;
  fetchActivityLogs: (...args: any[]) => any;
  getStoreSlug: () => string | null;
  handleCatalogDeleted: (deletedSlug: string, remainingStores: any[], sessionRotated?: boolean) => void;
  handleExportCatalog: any;
  handleLogout: any;
  handleProfileUpdate: any;
  handleResetProfileBackupPassword: any;
  handleSaveBackupPassword: any;
  handleSendProfileBackupOTP: any;
  handleSwitchStore: any;
  isExportingActivity: any;
  isUserNavRef: any;
  profileError: any;
  profileFieldErrors: any;
  profileForm: any;
  profileLoading: any;
  profileOtpCode: any;
  profileOtpCooldown: any;
  profileOtpError: any;
  profileOtpLoading: any;
  profileOtpSent: any;
  profileOtpSuccess: any;
  profilePasswordMode: any;
  profileSubTab: any;
  profileSuccess: any;
  setActivityCategory: FlexibleSetter;
  setActivityLimit: FlexibleSetter;
  setActivityPage: FlexibleSetter;
  setActivitySearch: FlexibleSetter;
  setActivitySearchInput: FlexibleSetter;
  setActivitySelectedLog: FlexibleSetter;
  setAdminTab: FlexibleSetter;
  setBackupPasswordError: FlexibleSetter;
  setBackupPasswordForm: FlexibleSetter;
  setBackupPasswordSuccess: FlexibleSetter;
  setCopiedActivityDiff: FlexibleSetter;
  setIsExportingActivity: FlexibleSetter;
  setProfileFieldErrors: FlexibleSetter;
  setProfileForm: FlexibleSetter;
  setProfileOtpCode: FlexibleSetter;
  setProfileOtpError: FlexibleSetter;
  setProfileOtpSuccess: FlexibleSetter;
  setProfilePasswordMode: FlexibleSetter;
  setProfileSubTab: FlexibleSetter;
  setShowBackupConfirmPasswordText: FlexibleSetter;
  setShowBackupCurrentPasswordText: FlexibleSetter;
  setShowBackupPasswordSection: FlexibleSetter;
  setShowBackupPasswordText: FlexibleSetter;
  setToken: FlexibleSetter;
  setUserStores: FlexibleSetter;
  settings: any;
  showBackupConfirmPasswordText: any;
  showBackupCurrentPasswordText: any;
  showBackupPasswordSection: any;
  showBackupPasswordText: any;
  showToast: (message: string, type?: 'success' | 'error' | 'info', actionLabel?: string, onAction?: () => void) => void;
  storeSlug: any;
  token: any;
  userStores: any[];
}

export const DesktopAccountSecurityView: React.FC<DesktopAccountSecurityViewProps> = ({
  activityCategory,
  activityHasMore,
  activityLimit,
  activityLoading,
  activityLogs,
  activityPage,
  activitySearch,
  activitySearchInput,
  activitySearchTimerRef,
  activitySelectedLog,
  activityTotal,
  adminUser,
  backupPasswordError,
  backupPasswordForm,
  backupPasswordLoading,
  backupPasswordSuccess,
  copiedActivityDiff,
  fetchActivityLogs,
  getStoreSlug,
  handleCatalogDeleted,
  handleExportCatalog,
  handleLogout,
  handleProfileUpdate,
  handleResetProfileBackupPassword,
  handleSaveBackupPassword,
  handleSendProfileBackupOTP,
  isExportingActivity,
  isUserNavRef,
  profileError,
  profileFieldErrors,
  profileForm,
  profileLoading,
  profileOtpCode,
  profileOtpCooldown,
  profileOtpError,
  profileOtpLoading,
  profileOtpSent,
  profileOtpSuccess,
  profilePasswordMode,
  profileSubTab,
  profileSuccess,
  setActivityCategory,
  setActivityLimit,
  setActivityPage,
  setActivitySearch,
  setActivitySearchInput,
  setActivitySelectedLog,
  setAdminTab,
  setBackupPasswordError,
  setBackupPasswordForm,
  setBackupPasswordSuccess,
  setCopiedActivityDiff,
  setIsExportingActivity,
  setProfileFieldErrors,
  setProfileForm,
  setProfileOtpCode,
  setProfileOtpError,
  setProfileOtpSuccess,
  setProfilePasswordMode,
  setProfileSubTab,
  setShowBackupConfirmPasswordText,
  setShowBackupCurrentPasswordText,
  setShowBackupPasswordSection,
  setShowBackupPasswordText,
  setToken,
  settings,
  showBackupConfirmPasswordText,
  showBackupCurrentPasswordText,
  showBackupPasswordSection,
  showBackupPasswordText,
  showToast,
  storeSlug,
  token,
  userStores
}) => {
  const [backupGoogleReauthToken, setBackupGoogleReauthToken] = React.useState<string>('');
  const hasCustomPassword = Boolean((adminUser as any)?.has_custom_password);
  const submitBackupPasswordWithReauth = async (e?: React.FormEvent) => {
    e?.preventDefault?.();
    const res = await handleSaveBackupPassword(e, backupGoogleReauthToken);
    if (res?.ok || res?.reauthRequired) {
      setBackupGoogleReauthToken('');
    }
  };
  return (
    (
                <div style={{ marginTop: '0.5rem', minWidth: 0, maxWidth: '100%' }}>
                  {/* Segmented Control Header with Guaranteed Consistent Tab Bar Position */}
                  <div style={{ marginBottom: '1.5rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '1.25rem', minWidth: 0, maxWidth: '100%' }}>
                    {/* Top Row: Page Title on the Left, Tabs on the Right */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem', marginBottom: '0.75rem', minWidth: 0, maxWidth: '100%' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                        <div style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: 'var(--primary-glow)', border: '1px solid var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
                          <ShieldCheck size={20} />
                        </div>
                        <h2 style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                          Akun &amp; Keamanan
                        </h2>
                      </div>

                      {/* Segmented SubTab Pills - Wrap safely within viewport without horizontal overflow */}
                      <div style={{ display: 'flex', gap: '0.4rem', backgroundColor: 'var(--bg-deep)', padding: '0.3rem', borderRadius: '0.75rem', border: '1px solid var(--border-light)', flexWrap: 'wrap', minWidth: 0, maxWidth: '100%', boxSizing: 'border-box' }}>
                        <button
                          type="button"
                          onClick={() => {
                            isUserNavRef.current = true;
                            setAdminTab('profile');
                            setProfileSubTab('info');
                          }}
                          style={{
                            minHeight: '38px',
                            padding: '0.5rem 1.15rem',
                            borderRadius: '0.55rem',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.45rem',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                            border: profileSubTab === 'info' ? '1px solid var(--primary)' : '1px solid transparent',
                            backgroundColor: profileSubTab === 'info' ? 'var(--primary)' : 'transparent',
                            color: profileSubTab === 'info' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                            boxShadow: profileSubTab === 'info' ? '0 2px 8px var(--primary-glow)' : 'none',
                            transition: 'all 0.2s ease'
                          }}
                        >
                          <UserCheck size={15} />
                          <span>Profil Pengguna</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            isUserNavRef.current = true;
                            setAdminTab('profile');
                            setProfileSubTab('security');
                          }}
                          style={{
                            minHeight: '38px',
                            padding: '0.5rem 1.15rem',
                            borderRadius: '0.55rem',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.45rem',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                            border: profileSubTab === 'security' ? '1px solid var(--primary)' : '1px solid transparent',
                            backgroundColor: profileSubTab === 'security' ? 'var(--primary)' : 'transparent',
                            color: profileSubTab === 'security' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                            boxShadow: profileSubTab === 'security' ? '0 2px 8px var(--primary-glow)' : 'none',
                            transition: 'all 0.2s ease'
                          }}
                        >
                          <ShieldCheck size={15} />
                          <span>Sesi &amp; Perangkat</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            isUserNavRef.current = true;
                            setAdminTab('profile');
                            setProfileSubTab('logs');
                            fetchActivityLogs(1, false);
                          }}
                          style={{
                            minHeight: '38px',
                            padding: '0.5rem 1.15rem',
                            borderRadius: '0.55rem',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.45rem',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                            border: profileSubTab === 'logs' ? '1px solid var(--primary)' : '1px solid transparent',
                            backgroundColor: profileSubTab === 'logs' ? 'var(--primary)' : 'transparent',
                            color: profileSubTab === 'logs' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                            boxShadow: profileSubTab === 'logs' ? '0 2px 8px var(--primary-glow)' : 'none',
                            transition: 'all 0.2s ease'
                          }}
                        >
                          <History size={15} />
                          <span>Riwayat Log &amp; Audit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            isUserNavRef.current = true;
                            setAdminTab('profile');
                            setProfileSubTab('danger');
                          }}
                          style={{
                            minHeight: '38px',
                            padding: '0.5rem 1.15rem',
                            borderRadius: '0.55rem',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.45rem',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                            border: profileSubTab === 'danger' ? '1px solid var(--primary)' : '1px solid transparent',
                            backgroundColor: profileSubTab === 'danger' ? 'var(--primary)' : 'transparent',
                            color: profileSubTab === 'danger' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                            boxShadow: profileSubTab === 'danger' ? '0 2px 8px var(--primary-glow)' : 'none',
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
                          {profileSubTab === 'info' ? 'Profil Pengelola Katalog:' : profileSubTab === 'security' ? 'Keamanan & Sesi Perangkat:' : profileSubTab === 'danger' ? 'Penutupan Akun & Katalog:' : (isSuperAdmin(adminUser) ? 'System-Wide Audit Trail (Superadmin):' : 'Riwayat Aktivitas & Log Audit:')}
                        </strong>
                        {profileSubTab === 'info' 
                          ? 'Kelola identitas akun pengelola katalog Anda dan perbarui nama profil tampilan.' 
                          : profileSubTab === 'security'
                            ? 'Pantau semua perangkat komputer dan smartphone yang sedang aktif terhubung ke akun Anda.'
                            : profileSubTab === 'danger'
                              ? 'Opsi lanjutan untuk menghapus profil katalog aktif atau mengajukan penutupan akun pengguna permanen.'
                              : (isSuperAdmin(adminUser) 
                                  ? 'Audit trail seluruh aksi administratif, penertiban katalog, broadcast notifikasi, dan perubahan kebijakan lintas platform.' 
                                  : 'Riwayat aktivitas katalog, perubahan harga, password, serta login Anda')}
                      </p>
                    </div>
                  </div>

                  {/* TAB 1: PROFIL PENGGUNA (2-Column Desktop Balanced Layout) */}
                  {profileSubTab === 'info' && (
                    <div className="desktop-profile-split animate-fade-in">
                      {/* Left Card: Identitas Pengelola Form */}
                      <div className="glass-panel" style={{ width: '100%', padding: '1.6rem 1.75rem', borderRadius: '1rem', border: '1px solid var(--border-light)', background: 'var(--card-bg-gradient)', boxSizing: 'border-box' }}>
                        <div style={{ marginBottom: '1.15rem', paddingBottom: '0.85rem', borderBottom: '1px solid var(--border-light)' }}>
                          <h3 style={{ fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                            Identitas Pengelola
                          </h3>
                          <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0 0' }}>
                            Perbarui nama tampilan yang tercatat pada aktivitas pengelolaan katalog Anda.
                          </p>
                        </div>

                        {profileSuccess && (
                          <div className="alert-message alert-success" style={{ marginBottom: '1.15rem' }}>
                            {profileSuccess}
                          </div>
                        )}
                        {profileError && (
                          <div className="alert-message alert-error" style={{ marginBottom: '1.15rem' }}>
                            {profileError}
                          </div>
                        )}

                        {/* Edit Profile Name Form */}
                        <form noValidate onSubmit={handleProfileUpdate} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                        <div className="form-group" data-field-key="profile_name">
                          <label className="form-label" style={{ color: 'var(--text-primary)', fontWeight: 700 }}>Nama Lengkap Pengelola / Admin *</label>
                          <input 
                            type="text" 
                            aria-label="Nama Lengkap Pengelola atau Admin"
                            className="form-input" 
                            placeholder="Nama lengkap Anda..."
                            value={profileForm.name}
                            onChange={(e) => {
                              setProfileForm({ ...profileForm, name: e.target.value });
                              if (profileFieldErrors.name) setProfileFieldErrors(prev => ({ ...prev, name: undefined }));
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
                            <label className="form-label" style={{ margin: 0, color: 'var(--text-primary)', fontWeight: 700 }}>Alamat Email Login Terdaftar</label>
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
                              value={profileForm.email || adminUser?.email || ''}
                              style={{
                                opacity: 0.85,
                                cursor: 'not-allowed',
                                backgroundColor: 'var(--bg-deep)',
                                color: 'var(--text-secondary)',
                                border: '1px solid var(--border-light)',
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
                            disabled={profileLoading}
                            style={{ padding: '0.65rem 1.6rem', fontSize: '0.85rem', fontWeight: 800 }}
                          >
                            {profileLoading ? 'Menyimpan...' : 'Simpan Nama Profil'}
                          </button>
                        </div>
                      </form>
                      </div>

                      {/* Right Column: Account Summary + Backup Password Card */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', minWidth: 0 }}>
                        {/* Account Summary Overview Card */}
                        <div
                          className="glass-panel"
                          style={{
                            padding: '1.35rem 1.5rem',
                            borderRadius: '1rem',
                            border: '1px solid var(--border-light)',
                            background: 'var(--card-bg-gradient)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.95rem'
                          }}
                        >
                          <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            <Shield size={16} style={{ color: 'var(--primary)' }} />
                            <span>Ringkasan Status Akun</span>
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}>
                            <div style={{ padding: '0.8rem 0.9rem', borderRadius: '0.72rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>Role Akun</span>
                              <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--primary)', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                <Shield size={13} />
                                {(adminUser as any)?.role === 'superadmin' || (adminUser as any)?.is_superadmin ? 'Superadmin' : 'Merchant'}
                              </div>
                            </div>
                            <div style={{ padding: '0.8rem 0.9rem', borderRadius: '0.72rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>ID Akun</span>
                              <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '0.2rem', fontFamily: 'monospace' }}>
                                #{(adminUser as any)?.id || '-'}
                              </div>
                            </div>
                            <div style={{ padding: '0.8rem 0.9rem', borderRadius: '0.72rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>Otentikasi</span>
                              <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--status-success-text, #047857)', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                <Check size={13} />
                                Terverifikasi
                              </div>
                            </div>
                          </div>
                        </div>

                      {/* Backup Password Accordion Section */}
                      <div className="glass-panel" style={{
                        background: 'var(--card-bg-gradient)',
                        border: '1px solid var(--border-light)',
                        borderRadius: '1rem',
                        padding: '1.35rem 1.5rem'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                          <div>
                            <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              <Key size={16} style={{ color: 'var(--primary)' }} />
                              <span>{(adminUser as any)?.has_custom_password ? 'Ubah Kata Sandi Akun' : 'Kata Sandi Akun Cadangan (Opsional)'}</span>
                            </div>
                            <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', margin: '0.25rem 0 0 0' }}>
                              {(adminUser as any)?.has_custom_password
                                ? 'Perbarui kata sandi akun Anda secara berkala untuk menjaga keamanan akun dan proteksi data toko Anda.'
                                : 'Setel kata sandi agar Anda tetap dapat login manual via email & kata sandi jika sewaktu-waktu Google SSO mengalami gangguan.'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowBackupPasswordSection(!showBackupPasswordSection)}
                            className="btn-secondary"
                            style={{ padding: '0.45rem 0.95rem', fontSize: '0.76rem', borderRadius: '0.5rem', fontWeight: 700 }}
                          >
                            {showBackupPasswordSection ? 'Tutup Formulir' : ((adminUser as any)?.has_custom_password ? 'Ubah Kata Sandi' : 'Setel Kata Sandi')}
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
                                    padding: '0.2rem',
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
                                    padding: '0.2rem',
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

                            {/* Petunjuk Kriteria Kata Sandi Standar Industri */}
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
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.45rem' }}>
                                {[
                                  { label: 'Minimal 10 karakter', valid: (backupPasswordForm.password?.length || 0) >= 10 },
                                  { label: 'Maksimal 72 karakter/byte', valid: (backupPasswordForm.password?.length || 0) > 0 && new TextEncoder().encode(backupPasswordForm.password || '').length <= 72 },
                                  { label: 'Kombinasi huruf & angka/simbol (bila < 15 kar)', valid: (backupPasswordForm.password?.length || 0) >= 15 || (/[a-zA-Z]/.test(backupPasswordForm.password || '') && (/[0-9]/.test(backupPasswordForm.password || '') || /[^a-zA-Z0-9\s]/.test(backupPasswordForm.password || ''))) },
                                  { label: 'Bukan karakter berulang', valid: (backupPasswordForm.password?.length || 0) >= 10 && !/^(.)\1+$/.test(backupPasswordForm.password || '') },
                                ].map((req, idx) => (
                                  <div
                                    key={idx}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '0.4rem',
                                      fontSize: '0.71rem',
                                      fontWeight: req.valid ? 700 : 500,
                                      color: req.valid ? 'var(--status-success-text, #065f46)' : 'var(--text-secondary)',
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
                                      color: req.valid ? 'var(--status-success-text, #065f46)' : 'var(--text-secondary)',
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
                                      <h5 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                        Pemulihan Kata Sandi via OTP Email
                                      </h5>
                                      <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                                        Kode OTP akan dikirimkan ke email terdaftar: <strong style={{ color: 'var(--primary)', fontWeight: 700 }}>{profileForm.email || (adminUser as any)?.email}</strong>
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
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      gap: '0.45rem',
                                      padding: '0.42rem 0.85rem',
                                      borderRadius: '0.55rem',
                                      fontSize: '0.76rem',
                                      fontWeight: 800,
                                      background: 'var(--primary-glow, rgba(16, 185, 129, 0.12))',
                                      border: '1.5px solid var(--primary)',
                                      color: 'var(--primary-strong, var(--primary))',
                                      cursor: 'pointer',
                                      boxShadow: '0 2px 6px rgba(0, 0, 0, 0.05)',
                                      transition: 'all 0.2s ease-in-out',
                                      whiteSpace: 'nowrap'
                                    }}
                                    onMouseEnter={(e) => {
                                      e.currentTarget.style.background = 'var(--primary)';
                                      e.currentTarget.style.color = '#ffffff';
                                      e.currentTarget.style.borderColor = 'var(--primary)';
                                      e.currentTarget.style.boxShadow = '0 4px 12px var(--primary-glow, rgba(16, 185, 129, 0.3))';
                                      e.currentTarget.style.transform = 'translateY(-1px)';
                                    }}
                                    onMouseLeave={(e) => {
                                      e.currentTarget.style.background = 'var(--primary-glow, rgba(16, 185, 129, 0.12))';
                                      e.currentTarget.style.color = 'var(--primary)';
                                      e.currentTarget.style.borderColor = 'var(--primary)';
                                      e.currentTarget.style.boxShadow = '0 2px 6px rgba(0, 0, 0, 0.05)';
                                      e.currentTarget.style.transform = 'translateY(0)';
                                    }}
                                    title="Kembali menggunakan kata sandi lama / saat ini"
                                  >
                                    <ArrowLeft size={13} strokeWidth={2.5} style={{ flexShrink: 0 }} />
                                    <span>Batal & Gunakan Sandi Lama</span>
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
                                          padding: '0.6rem 1.35rem',
                                          fontSize: '0.8rem',
                                          fontWeight: 800,
                                          borderRadius: '0.55rem',
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: '0.45rem',
                                          cursor: profileOtpLoading ? 'not-allowed' : 'pointer'
                                        }}
                                      >
                                        <Mail size={15} />
                                        {profileOtpLoading ? 'Mengirim Kode OTP...' : 'Kirim Kode OTP ke Email Saya'}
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
                                          width: '100%',
                                          padding: '0.6rem',
                                          borderRadius: '0.5rem',
                                          fontSize: '1.35rem',
                                          fontWeight: 800,
                                          letterSpacing: '8px',
                                          textAlign: 'center',
                                          fontFamily: 'monospace',
                                          backgroundColor: 'var(--bg-deep)',
                                          border: '2px solid var(--primary)',
                                          color: 'var(--primary)'
                                        }}
                                      />
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem', marginBottom: '0.85rem' }}>
                                      <div>
                                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.35rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                          Kata Sandi Baru
                                        </label>
                                        <div style={{ position: 'relative' }}>
                                          <input
                                            type={showBackupPasswordText ? 'text' : 'password'}
                                            className="form-input"
                                            placeholder="Minimal 10 karakter"
                                            value={backupPasswordForm.password}
                                            onChange={(e) => setBackupPasswordForm({ ...backupPasswordForm, password: e.target.value })}
                                            style={{ paddingRight: '2.5rem' }}
                                          />
                                          <button
                                            type="button"
                                            onClick={() => setShowBackupPasswordText(!showBackupPasswordText)}
                                            style={{
                                              position: 'absolute',
                                              right: '0.65rem',
                                              top: '50%',
                                              transform: 'translateY(-50%)',
                                              background: 'none',
                                              border: 'none',
                                              padding: '0.25rem',
                                              cursor: 'pointer',
                                              color: 'var(--text-secondary)',
                                              display: 'flex',
                                              alignItems: 'center',
                                              justifyContent: 'center'
                                            }}
                                            title={showBackupPasswordText ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                            aria-label={showBackupPasswordText ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                          >
                                            {showBackupPasswordText ? <EyeOff size={16} /> : <Eye size={16} />}
                                          </button>
                                        </div>
                                      </div>
                                      <div>
                                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.35rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                          Konfirmasi Kata Sandi Baru
                                        </label>
                                        <div style={{ position: 'relative' }}>
                                          <input
                                            type={showBackupConfirmPasswordText ? 'text' : 'password'}
                                            className="form-input"
                                            placeholder="Ulangi kata sandi baru"
                                            value={backupPasswordForm.confirm_password}
                                            onChange={(e) => setBackupPasswordForm({ ...backupPasswordForm, confirm_password: e.target.value })}
                                            style={{ paddingRight: '2.5rem' }}
                                          />
                                          <button
                                            type="button"
                                            onClick={() => setShowBackupConfirmPasswordText(!showBackupConfirmPasswordText)}
                                            style={{
                                              position: 'absolute',
                                              right: '0.65rem',
                                              top: '50%',
                                              transform: 'translateY(-50%)',
                                              background: 'none',
                                              border: 'none',
                                              padding: '0.25rem',
                                              cursor: 'pointer',
                                              color: 'var(--text-secondary)',
                                              display: 'flex',
                                              alignItems: 'center',
                                              justifyContent: 'center'
                                              }}
                                            title={showBackupConfirmPasswordText ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
                                            aria-label={showBackupConfirmPasswordText ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
                                          >
                                            {showBackupConfirmPasswordText ? <EyeOff size={16} /> : <Eye size={16} />}
                                          </button>
                                        </div>
                                      </div>
                                    </div>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                                      <button
                                        type="button"
                                        onClick={handleResetProfileBackupPassword}
                                        disabled={profileOtpLoading || profileOtpCode.length !== 6}
                                        className="btn-primary"
                                        style={{
                                          padding: '0.6rem 1.4rem',
                                          fontSize: '0.8rem',
                                          borderRadius: '0.55rem',
                                          fontWeight: 800,
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: '0.45rem',
                                          cursor: (profileOtpLoading || profileOtpCode.length !== 6) ? 'not-allowed' : 'pointer',
                                          opacity: (profileOtpLoading || profileOtpCode.length !== 6) ? 0.6 : 1
                                        }}
                                      >
                                        <CheckCircle2 size={15} />
                                        {profileOtpLoading ? 'Memverifikasi...' : 'Verifikasi OTP & Simpan Kata Sandi'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={handleSendProfileBackupOTP}
                                        disabled={profileOtpCooldown > 0 || profileOtpLoading}
                                        className="btn-secondary"
                                        style={{
                                          padding: '0.55rem 0.95rem',
                                          fontSize: '0.78rem',
                                          fontWeight: 700,
                                          borderRadius: '0.55rem',
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: '0.4rem',
                                          cursor: profileOtpCooldown > 0 ? 'default' : 'pointer',
                                          color: profileOtpCooldown > 0 ? 'var(--text-muted)' : 'var(--text-primary)'
                                        }}
                                      >
                                        <RefreshCw size={13} />
                                        {profileOtpCooldown > 0 ? `Kirim ulang OTP (${profileOtpCooldown}s)` : 'Kirim Ulang OTP'}
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <>
                                {Boolean((adminUser as any)?.has_custom_password) && (
                                  <div style={{ marginBottom: '0.85rem', maxWidth: '460px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                                      <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700, margin: 0 }}>Kata Sandi Saat Ini</label>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setProfilePasswordMode('otp');
                                          setProfileOtpError(null);
                                          setProfileOtpSuccess(null);
                                        }}
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          padding: '0.28rem 0.75rem',
                                          borderRadius: '0.5rem',
                                          background: 'var(--primary-glow, rgba(16, 185, 129, 0.12))',
                                          border: '1px solid var(--primary)',
                                          color: 'var(--primary-strong, var(--primary))',
                                          fontSize: '0.74rem',
                                          fontWeight: 700,
                                          cursor: 'pointer',
                                          boxShadow: '0 1px 4px rgba(0, 0, 0, 0.06)',
                                          transition: 'all 0.2s ease'
                                        }}
                                        title="Gunakan verifikasi OTP jika lupa kata sandi lama"
                                      >
                                        Lupa Kata Sandi?
                                      </button>
                                    </div>
                                    <div style={{ position: 'relative' }}>
                                      <input
                                        type={showBackupCurrentPasswordText ? 'text' : 'password'}
                                        className="form-input"
                                        placeholder="Masukkan kata sandi akun saat ini"
                                        value={backupPasswordForm.current_password}
                                        onChange={(e) => setBackupPasswordForm({ ...backupPasswordForm, current_password: e.target.value })}
                                        style={{ paddingRight: '2.5rem' }}
                                      />
                                      <button
                                        type="button"
                                        onClick={() => setShowBackupCurrentPasswordText(!showBackupCurrentPasswordText)}
                                        style={{
                                          position: 'absolute',
                                          right: '0.65rem',
                                          top: '50%',
                                          transform: 'translateY(-50%)',
                                          background: 'none',
                                          border: 'none',
                                          padding: '0.25rem',
                                          cursor: 'pointer',
                                          color: 'var(--text-secondary)',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center'
                                        }}
                                        title={showBackupCurrentPasswordText ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                        aria-label={showBackupCurrentPasswordText ? 'Sembunyikan kata sandi saat ini' : 'Tampilkan kata sandi saat ini'}
                                      >
                                        {showBackupCurrentPasswordText ? <EyeOff size={16} /> : <Eye size={16} />}
                                      </button>
                                    </div>
                                  </div>
                                )}

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem', marginBottom: '0.85rem' }}>
                                  <div>
                                    <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700 }}>Kata Sandi Baru</label>
                                    <div style={{ position: 'relative' }}>
                                      <input
                                        type={showBackupPasswordText ? 'text' : 'password'}
                                        className="form-input"
                                        placeholder="Minimal 10 karakter"
                                        value={backupPasswordForm.password}
                                        onChange={(e) => setBackupPasswordForm({ ...backupPasswordForm, password: e.target.value })}
                                        style={{ paddingRight: '2.5rem' }}
                                      />
                                      <button
                                        type="button"
                                        onClick={() => setShowBackupPasswordText(!showBackupPasswordText)}
                                        style={{
                                          position: 'absolute',
                                          right: '0.65rem',
                                          top: '50%',
                                          transform: 'translateY(-50%)',
                                          background: 'none',
                                          border: 'none',
                                          padding: '0.25rem',
                                          cursor: 'pointer',
                                          color: 'var(--text-secondary)',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center'
                                        }}
                                        title={showBackupPasswordText ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                        aria-label={showBackupPasswordText ? 'Sembunyikan kata sandi baru' : 'Tampilkan kata sandi baru'}
                                      >
                                        {showBackupPasswordText ? <EyeOff size={16} /> : <Eye size={16} />}
                                      </button>
                                    </div>
                                  </div>
                                  <div>
                                    <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700 }}>Konfirmasi Kata Sandi Baru</label>
                                    <div style={{ position: 'relative' }}>
                                      <input
                                        type={showBackupConfirmPasswordText ? 'text' : 'password'}
                                        className="form-input"
                                        placeholder="Ulangi kata sandi baru"
                                        value={backupPasswordForm.confirm_password}
                                        onChange={(e) => setBackupPasswordForm({ ...backupPasswordForm, confirm_password: e.target.value })}
                                        style={{ paddingRight: '2.5rem' }}
                                      />
                                      <button
                                        type="button"
                                        onClick={() => setShowBackupConfirmPasswordText(!showBackupConfirmPasswordText)}
                                        style={{
                                          position: 'absolute',
                                          right: '0.65rem',
                                          top: '50%',
                                          transform: 'translateY(-50%)',
                                          background: 'none',
                                          border: 'none',
                                          padding: '0.25rem',
                                          cursor: 'pointer',
                                          color: 'var(--text-secondary)',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center'
                                        }}
                                        title={showBackupConfirmPasswordText ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
                                        aria-label={showBackupConfirmPasswordText ? 'Sembunyikan konfirmasi kata sandi baru' : 'Tampilkan konfirmasi kata sandi baru'}
                                      >
                                        {showBackupConfirmPasswordText ? <EyeOff size={16} /> : <Eye size={16} />}
                                      </button>
                                    </div>
                                  </div>
                                </div>
                                {!hasCustomPassword && (
                                  <GoogleStepUpReauthCard
                                    userEmail={(adminUser as any)?.email}
                                    apiBase={API_BASE}
                                    reauthToken={backupGoogleReauthToken}
                                    onTokenChange={(tok) => setBackupGoogleReauthToken(tok)}
                                    disabled={backupPasswordLoading}
                                    actionLabel="menyetel kata sandi cadangan pertama"
                                  />
                                )}
                                <button
                                  type="button"
                                  onClick={submitBackupPasswordWithReauth}
                                  disabled={backupPasswordLoading || (!hasCustomPassword && !backupGoogleReauthToken.trim())}
                                  className="btn-primary"
                                  style={{
                                    padding: '0.55rem 1.35rem',
                                    fontSize: '0.8rem',
                                    borderRadius: '0.5rem',
                                    fontWeight: 800,
                                    opacity: (backupPasswordLoading || (!hasCustomPassword && !backupGoogleReauthToken.trim())) ? 0.6 : 1,
                                    cursor: (backupPasswordLoading || (!hasCustomPassword && !backupGoogleReauthToken.trim())) ? 'not-allowed' : 'pointer'
                                  }}
                                >
                                  {backupPasswordLoading ? 'Menyimpan...' : (hasCustomPassword ? 'Perbarui Kata Sandi' : 'Simpan Kata Sandi Cadangan')}
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: RIWAYAT LOG & AUDIT (ENTERPRISE DATA TABLE) */}
                  {profileSubTab === 'logs' && (
                    <div className="glass-panel animate-fade-in" style={{ padding: '1.5rem', borderRadius: '1.1rem', border: '1px solid var(--border-light)', background: 'var(--card-bg-gradient)' }}>
                      {/* Toolbar & Filter Bar */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.25rem', paddingBottom: '1.15rem', borderBottom: '1px solid var(--border-light)' }}>
                        {/* Category Filter Pills */}
                        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
                          {MERCHANT_AUDIT_CATEGORIES.map(cat => {
                            const isActive = activityCategory === cat.key;
                            return (
                              <button
                                key={cat.key}
                                type="button"
                                onClick={() => {
                                  setActivityCategory(cat.key);
                                  setActivityPage(1);
                                  fetchActivityLogs(1, false, cat.key, activitySearch, activityLimit);
                                }}
                                style={{
                                  padding: '0.45rem 0.9rem',
                                  borderRadius: '0.65rem',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  border: isActive ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                  backgroundColor: isActive ? 'var(--primary)' : 'var(--bg-deep)',
                                  color: isActive ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                  boxShadow: isActive ? '0 2px 8px var(--primary-glow)' : 'none',
                                  transition: 'all 0.2s ease',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {cat.label}
                              </button>
                            );
                          })}
                        </div>

                        {/* Search Toolbar, Export & Refresh */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                          <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '380px' }}>
                            <Search size={14} style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                            <input
                              type="text"
                              className="form-input"
                              placeholder="Cari aksi, produk, aktor, atau IP..."
                              value={activitySearchInput}
                              onChange={(e) => {
                                const val = e.target.value;
                                setActivitySearchInput(val);
                                if (activitySearchTimerRef.current) {
                                  window.clearTimeout(activitySearchTimerRef.current);
                                }
                                activitySearchTimerRef.current = window.setTimeout(() => {
                                  const trimmed = val.trim();
                                  setActivitySearch(trimmed);
                                  setActivityPage(1);
                                  fetchActivityLogs(1, false, activityCategory, trimmed, activityLimit);
                                }, 350);
                              }}
                              style={{ paddingLeft: '2.25rem', paddingRight: activitySearchInput ? '2rem' : '0.75rem', paddingTop: '0.45rem', paddingBottom: '0.45rem', fontSize: '0.8rem', borderRadius: '0.55rem', width: '100%', boxSizing: 'border-box' }}
                            />
                            {activitySearchInput && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (activitySearchTimerRef.current) window.clearTimeout(activitySearchTimerRef.current);
                                  setActivitySearchInput('');
                                  setActivitySearch('');
                                  setActivityPage(1);
                                  fetchActivityLogs(1, false, activityCategory, '', activityLimit);
                                }}
                                style={{ position: 'absolute', right: '0.55rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.2rem' }}
                                aria-label="Hapus pencarian"
                              >
                                <X size={14} />
                              </button>
                            )}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--primary-strong, var(--primary))', backgroundColor: 'var(--primary-glow)', padding: '0.35rem 0.85rem', borderRadius: '999px', border: '1px solid var(--border-light)', whiteSpace: 'nowrap' }}>
                              {activityLoading && activityLogs.length === 0 ? 'Memuat...' : `${activityTotal.toLocaleString('id-ID')} Rekaman`}
                            </span>
                            <button
                              type="button"
                              disabled={isExportingActivity}
                              onClick={async () => {
                                const token = getClientSessionMarker();
                                if (!token) return;
                                setIsExportingActivity(true);
                                try {
                                  const filename = await exportAuditLogsFile({
                                    endpoint: '/api/activity-logs/export',
                                    token,
                                    format: 'csv',
                                    category: activityCategory,
                                    q: activitySearch,
                                    storeSlug: storeSlug || getStoreSlug() || '',
                                  });
                                  showToast(`Berhasil mengekspor ${filename}`, 'success');
                                } catch (err: any) {
                                  showToast(err?.message || 'Gagal mengekspor log aktivitas CSV', 'error');
                                } finally {
                                  setIsExportingActivity(false);
                                }
                              }}
                              className="btn-secondary"
                              style={{ padding: '0.45rem 0.85rem', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', cursor: isExportingActivity ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap' }}
                            >
                              <Download size={14} />
                              <span>{isExportingActivity ? 'Mengekspor...' : 'Ekspor CSV'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => fetchActivityLogs(activityPage, false, activityCategory, activitySearch, activityLimit)}
                              disabled={activityLoading}
                              className="btn-secondary"
                              style={{ padding: '0.45rem 0.85rem', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                              title="Segarkan Log"
                            >
                              <RefreshCw size={14} className={activityLoading ? 'animate-spin' : ''} />
                              <span>Segarkan</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Activity Log Enterprise Data Table */}
                      {activityLoading && activityLogs.length === 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '4rem 2rem', gap: '0.85rem', color: 'var(--text-secondary)' }}>
                          <Loader size={28} className="animate-spin" style={{ color: 'var(--primary)' }} />
                          <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>Memuat log aktivitas...</span>
                        </div>
                      ) : activityLogs.length === 0 ? (
                        <div style={{ padding: '3.5rem 1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                          <History size={42} style={{ margin: '0 auto 0.85rem', opacity: 0.5 }} />
                          <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.35rem 0' }}>Belum Ada Log Aktivitas</h4>
                          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0 }}>Setiap aksi perubahan data, login, dan pembaruan sistem akan tercatat rapi di sini.</p>
                        </div>
                      ) : (
                        <>
                          <div style={{ borderRadius: '0.85rem', border: '1px solid var(--border-light)', overflow: 'hidden' }}>
                            <div style={{ overflowX: 'auto' }}>
                              <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.8rem' }}>
                                <thead>
                                  <tr style={{ backgroundColor: 'var(--bg-deep)', borderBottom: '1px solid var(--border-light)', color: 'var(--text-secondary)', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                                    <th style={{ padding: '0.8rem 0.75rem', width: '110px' }}>Waktu</th>
                                    <th style={{ padding: '0.8rem 0.65rem', width: '166px' }}>Kode Aksi</th>
                                    <th style={{ padding: '0.8rem 0.65rem', width: '110px' }}>Kategori</th>
                                    <th style={{ padding: '0.8rem 0.65rem', width: '134px' }}>Aktor</th>
                                    <th style={{ padding: '0.8rem 0.65rem' }}>Deskripsi &amp; Target</th>
                                    <th style={{ padding: '0.8rem 0.65rem', width: '104px' }}>Alamat IP</th>
                                    <th style={{ padding: '0.8rem 0.75rem', width: '92px', textAlign: 'center' }}>Tindakan</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {activityLogs.map((logItem: any) => {
                                    const cat = (logItem.category || '').toLowerCase();
                                    let iconBg = 'rgba(59, 130, 246, 0.15)';
                                    let iconColor = 'var(--status-info-text, #0369a1)';
                                    let IconComp = FileText;
                                    let catLabel = 'Aktivitas';

                                    if (cat === 'security') {
                                      iconBg = 'rgba(16, 185, 129, 0.15)';
                                      iconColor = 'var(--status-success-text, #065f46)';
                                      IconComp = ShieldCheck;
                                      catLabel = 'Autentikasi';
                                    } else if (cat === 'catalog') {
                                      iconBg = 'rgba(59, 130, 246, 0.15)';
                                      iconColor = 'var(--status-info-text, #0369a1)';
                                      IconComp = Package;
                                      catLabel = 'Produk';
                                    } else if (cat === 'store') {
                                      iconBg = 'rgba(168, 85, 247, 0.15)';
                                      iconColor = 'var(--status-purple-text, #6d28d9)';
                                      IconComp = Store;
                                      catLabel = 'Katalog';
                                    } else if (cat === 'billing') {
                                      iconBg = 'rgba(245, 158, 11, 0.15)';
                                      iconColor = 'var(--status-warning-text, #92400e)';
                                      IconComp = CreditCard;
                                      catLabel = 'Paket';
                                    } else if (cat === 'moderation') {
                                      iconBg = 'rgba(244, 63, 94, 0.15)';
                                      iconColor = 'var(--status-danger-text, #b91c1c)';
                                      IconComp = Flag;
                                      catLabel = 'Moderasi';
                                    }

                                    return (
                                      <tr key={logItem.id || logItem.created_at} style={{ borderBottom: '1px solid var(--border-light)' }}>
                                        <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>
                                          <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '0.74rem', color: 'var(--text-primary)' }}>
                                            {logItem.created_at ? new Date(logItem.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '-'}
                                          </div>
                                          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                                            {logItem.created_at ? new Date(logItem.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : ''}
                                          </div>
                                        </td>
                                        <td style={{ padding: '0.75rem 0.65rem', wordBreak: 'break-word' }}>
                                          <span style={{ fontSize: '0.71rem', fontWeight: 800, fontFamily: 'monospace', padding: '0.18rem 0.45rem', borderRadius: '5px', backgroundColor: iconBg, color: iconColor, display: 'inline-block', maxWidth: '100%', overflowWrap: 'anywhere' }}>
                                            {logItem.action}
                                          </span>
                                        </td>
                                        <td style={{ padding: '0.75rem 0.65rem' }}>
                                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem', padding: '0.18rem 0.5rem', borderRadius: '999px', fontSize: '0.68rem', fontWeight: 800, backgroundColor: iconBg, color: iconColor, whiteSpace: 'nowrap' }}>
                                            <IconComp size={11} />
                                            <span>{catLabel}</span>
                                          </span>
                                        </td>
                                        <td style={{ padding: '0.75rem 0.65rem', overflow: 'hidden' }}>
                                          <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.76rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {logItem.actor_name || 'Sistem'}
                                          </div>
                                          {logItem.actor_role && (
                                            <div style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>{logItem.actor_role}</div>
                                          )}
                                        </td>
                                        <td style={{ padding: '0.75rem 0.65rem', overflowWrap: 'anywhere' }}>
                                          <div style={{ color: 'var(--text-primary)', fontWeight: 500, lineHeight: 1.4, fontSize: '0.78rem' }}>
                                            {logItem.description}
                                          </div>
                                          {(logItem.entity_title || logItem.entity_type) && (
                                            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                                              Target: <strong style={{ color: 'var(--text-secondary)' }}>{logItem.entity_title || logItem.entity_type}</strong>
                                            </div>
                                          )}
                                        </td>
                                        <td style={{ padding: '0.75rem 0.65rem', fontFamily: 'monospace', fontSize: '0.71rem', color: 'var(--text-secondary)', wordBreak: 'break-all' }}>
                                          {logItem.ip_address || '-'}
                                        </td>
                                        <td style={{ padding: '0.75rem', textAlign: 'center' }}>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setCopiedActivityDiff(false);
                                              setActivitySelectedLog(logItem);
                                            }}
                                            style={{
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              gap: '0.3rem',
                                              padding: '0.32rem 0.62rem',
                                              borderRadius: '0.5rem',
                                              border: '1px solid var(--border-light)',
                                              backgroundColor: 'var(--bg-deep)',
                                              color: 'var(--primary)',
                                              fontSize: '0.72rem',
                                              fontWeight: 700,
                                              cursor: 'pointer',
                                              whiteSpace: 'nowrap'
                                            }}
                                          >
                                            <Eye size={13} />
                                            <span>Detail</span>
                                          </button>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>

                            {/* Enterprise Desktop Pagination Bar */}
                            {(() => {
                              const totalPages = Math.max(1, Math.ceil((activityTotal || activityLogs.length) / activityLimit));
                              const startRow = activityLogs.length === 0 ? 0 : (activityPage - 1) * activityLimit + 1;
                              const endRow = Math.min((activityPage - 1) * activityLimit + activityLogs.length, activityTotal || activityLogs.length);
                              return (
                                <div style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: '0.75rem',
                                  flexWrap: 'wrap',
                                  padding: '0.85rem 1rem',
                                  backgroundColor: 'var(--bg-deep)',
                                  borderTop: '1px solid var(--border-light)'
                                }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                                    <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                                      Menampilkan <strong style={{ color: 'var(--text-primary)' }}>{startRow} - {endRow}</strong> dari <strong style={{ color: 'var(--text-primary)' }}>{activityTotal || activityLogs.length}</strong> data
                                    </span>
                                    <DesktopCustomSelect
                                      value={String(activityLimit)}
                                      onChange={(val) => {
                                        const nextLimit = Number(val) || 15;
                                        setActivityLimit(nextLimit);
                                        setActivityPage(1);
                                        fetchActivityLogs(1, false, activityCategory, activitySearch, nextLimit);
                                      }}
                                      options={[
                                        { value: '15', label: '15 baris' },
                                        { value: '25', label: '25 baris' },
                                        { value: '50', label: '50 baris' },
                                      ]}
                                      style={{ width: 'auto', minWidth: '105px' }}
                                      triggerStyle={{ height: '32px', padding: '0 0.65rem', fontSize: '0.74rem', borderRadius: '0.5rem' }}
                                    />
                                  </div>

                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                                    <button
                                      type="button"
                                      disabled={activityPage <= 1 || activityLoading}
                                      onClick={() => fetchActivityLogs(1, false, activityCategory, activitySearch, activityLimit)}
                                      className="desktop-pagination-btn"
                                      title="Halaman Pertama"
                                    >
                                      Awal
                                    </button>
                                    <button
                                      type="button"
                                      disabled={activityPage <= 1 || activityLoading}
                                      onClick={() => fetchActivityLogs(Math.max(1, activityPage - 1), false, activityCategory, activitySearch, activityLimit)}
                                      className="desktop-pagination-btn"
                                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                                      title="Halaman Sebelumnya"
                                    >
                                      <ChevronLeft size={14} />
                                      <span>Sebelumnya</span>
                                    </button>
                                    {Array.from({ length: totalPages }).map((_, idx) => {
                                      const pageNum = idx + 1;
                                      if (
                                        totalPages > 7 &&
                                        pageNum !== 1 &&
                                        pageNum !== totalPages &&
                                        Math.abs(pageNum - activityPage) > 2
                                      ) {
                                        if (pageNum === 2 && activityPage > 4) {
                                          return <span key={pageNum} style={{ color: 'var(--text-muted)', padding: '0 0.25rem' }}>...</span>;
                                        }
                                        if (pageNum === totalPages - 1 && activityPage < totalPages - 3) {
                                          return <span key={pageNum} style={{ color: 'var(--text-muted)', padding: '0 0.25rem' }}>...</span>;
                                        }
                                        return null;
                                      }
                                      return (
                                        <button
                                          type="button"
                                          key={pageNum}
                                          disabled={activityLoading}
                                          onClick={() => fetchActivityLogs(pageNum, false, activityCategory, activitySearch, activityLimit)}
                                          className={`desktop-pagination-btn ${pageNum === activityPage ? 'active' : ''}`}
                                        >
                                          {pageNum}
                                        </button>
                                      );
                                    })}
                                    <button
                                      type="button"
                                      disabled={activityPage >= totalPages || !activityHasMore || activityLoading}
                                      onClick={() => fetchActivityLogs(Math.min(totalPages, activityPage + 1), false, activityCategory, activitySearch, activityLimit)}
                                      className="desktop-pagination-btn"
                                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                                      title="Halaman Berikutnya"
                                    >
                                      <span>Selanjutnya</span>
                                      <ChevronRight size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={activityPage >= totalPages || !activityHasMore || activityLoading}
                                      onClick={() => fetchActivityLogs(totalPages, false, activityCategory, activitySearch, activityLimit)}
                                      className="desktop-pagination-btn"
                                      title="Halaman Terakhir"
                                    >
                                      Akhir
                                    </button>
                                    <form
                                      onSubmit={(ev) => {
                                        ev.preventDefault();
                                        const input = ev.currentTarget.elements.namedItem('auditQuickJumpPage') as HTMLInputElement | null;
                                        const raw = parseInt(input?.value || '', 10);
                                        if (!Number.isNaN(raw)) {
                                          const targetPage = Math.min(totalPages, Math.max(1, raw));
                                          fetchActivityLogs(targetPage, false, activityCategory, activitySearch, activityLimit);
                                          if (input) input.value = '';
                                        }
                                      }}
                                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', marginLeft: '0.35rem' }}
                                    >
                                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Ke hal:</span>
                                      <input
                                        name="auditQuickJumpPage"
                                        type="number"
                                        min={1}
                                        max={totalPages}
                                        placeholder={String(activityPage)}
                                        aria-label="Lompat ke halaman riwayat aktivitas"
                                        style={{
                                          width: '54px',
                                          height: '30px',
                                          padding: '0 0.4rem',
                                          fontSize: '0.78rem',
                                          borderRadius: '6px',
                                          border: '1px solid var(--border-light)',
                                          backgroundColor: 'var(--bg-card)',
                                          color: 'var(--text-primary)'
                                        }}
                                      />
                                    </form>
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        </>
                      )}

                      {/* Inspect Diff & Audit Detail Modal */}
                      {activitySelectedLog && (
                        <div
                          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}
                          onClick={(e) => { if (e.target === e.currentTarget) setActivitySelectedLog(null); }}
                        >
                          <div role="dialog" aria-modal="true" aria-labelledby="desktop-audit-diff-title" className="glass-panel animate-scale-up" style={{ width: '100%', maxWidth: '640px', borderRadius: '1.15rem', border: '1px solid var(--border-light)', background: 'var(--card-bg-gradient)', boxShadow: 'var(--shadow-premium)', overflow: 'hidden' }}>
                            <div style={{ padding: '1.15rem 1.4rem', borderBottom: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'var(--bg-deep)' }}>
                              <div>
                                <span style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--primary)' }}>
                                  Detail Rekaman &amp; Diff Audit
                                </span>
                                <h3 id="desktop-audit-diff-title" style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0.15rem 0 0 0', fontFamily: 'monospace' }}>
                                  {activitySelectedLog.action}
                                </h3>
                              </div>
                              <button
                                type="button"
                                onClick={() => setActivitySelectedLog(null)}
                                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '0.35rem', borderRadius: '0.5rem', display: 'flex', alignItems: 'center' }}
                                aria-label="Tutup modal detail audit"
                              >
                                <X size={18} />
                              </button>
                            </div>

                            <div style={{ padding: '1.2rem 1.4rem', maxHeight: '440px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                              <p style={{ fontSize: '0.84rem', color: 'var(--text-primary)', margin: 0, lineHeight: 1.5, fontWeight: 500 }}>
                                {activitySelectedLog.description}
                              </p>

                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.75rem' }}>
                                <div style={{ padding: '0.7rem 0.9rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>Aktor &amp; Waktu</div>
                                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '0.15rem' }}>
                                    {activitySelectedLog.actor_name || 'Sistem'}
                                  </div>
                                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                    {formatAuditDateTimeWIB(activitySelectedLog.created_at)}
                                  </div>
                                </div>
                                <div style={{ padding: '0.7rem 0.9rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>Alamat IP &amp; Target</div>
                                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'monospace', marginTop: '0.15rem' }}>
                                    {activitySelectedLog.ip_address || '-'}
                                  </div>
                                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                    {activitySelectedLog.entity_title || activitySelectedLog.entity_type || '-'}
                                  </div>
                                </div>
                              </div>

                              {activitySelectedLog.user_agent && (
                                <div style={{ padding: '0.6rem 0.85rem', borderRadius: '0.55rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', fontSize: '0.7rem', fontFamily: 'monospace', color: 'var(--text-secondary)', wordBreak: 'break-all' }}>
                                  UA: {activitySelectedLog.user_agent}
                                </div>
                              )}

                              {activitySelectedLog.changes ? (
                                <div style={{ backgroundColor: 'var(--bg-deep)', padding: '0.9rem', borderRadius: '0.75rem', border: '1px solid var(--border-light)' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>Payload Snapshot (JSON)</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const text = typeof activitySelectedLog.changes === 'string'
                                          ? activitySelectedLog.changes
                                          : JSON.stringify(activitySelectedLog.changes, null, 2);
                                        navigator.clipboard.writeText(text);
                                        setCopiedActivityDiff(true);
                                        showToast('Snapshot JSON disalin ke clipboard', 'success');
                                        window.setTimeout(() => setCopiedActivityDiff(false), 2000);
                                      }}
                                      style={{ background: 'none', border: 'none', color: copiedActivityDiff ? 'var(--status-success-text, #047857)' : 'var(--primary-strong, var(--primary))', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                                    >
                                      {copiedActivityDiff ? <Check size={13} /> : <Copy size={13} />}
                                      <span>{copiedActivityDiff ? 'Tersalin' : 'Salin JSON'}</span>
                                    </button>
                                  </div>
                                  <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.76rem', color: 'var(--primary)', whiteSpace: 'pre-wrap', overflowX: 'auto', lineHeight: 1.5 }}>
                                    {typeof activitySelectedLog.changes === 'string'
                                      ? activitySelectedLog.changes
                                      : JSON.stringify(activitySelectedLog.changes, null, 2)}
                                  </pre>
                                </div>
                              ) : (
                                <div style={{ padding: '0.85rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px dashed var(--border-light)', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                                  Rekaman ini mencatat peristiwa operasional tanpa payload diff perubahan field.
                                </div>
                              )}
                            </div>

                            <div style={{ padding: '0.9rem 1.4rem', borderTop: '1px solid var(--border-light)', display: 'flex', justifyContent: 'flex-end', backgroundColor: 'var(--bg-deep)' }}>
                              <button
                                type="button"
                                className="btn-primary"
                                onClick={() => setActivitySelectedLog(null)}
                                style={{ padding: '0.45rem 1.25rem', fontSize: '0.8rem', fontWeight: 700 }}
                              >
                                Tutup
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: SESI & PERANGKAT TERHUBUNG (2-Column Balanced Grid) */}
                  {profileSubTab === 'security' && (
                    <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat pengaturan keamanan...</div>}>
                      <div className="desktop-security-split animate-fade-in">
                        <div style={{ minWidth: 0 }}>
                          <MFASettingsView
                            token={token || ''}
                            apiBase={API_BASE}
                            showToast={(type, msg) => showToast(msg, type)}
                            onTokenUpdate={() => {
                              markClientSessionActive()
                              setToken(COOKIE_SESSION_MARKER)
                            }}
                          />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <ConnectedDevicesView token={token || ''} apiBase={API_BASE} onLogoutCurrent={handleLogout} showToast={(type, msg) => showToast(msg, type)} />
                        </div>
                      </div>
                    </React.Suspense>
                  )}

                  {/* TAB 4: ZONA BERBAHAYA */}
                  {profileSubTab === 'danger' && (
                    <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat zona berbahaya...</div>}>
                      <DangerZoneSettingsView
                        currentStore={
                          (storeSlug
                            ? (userStores && userStores.find(s => s.slug?.toLowerCase() === storeSlug.toLowerCase())) ||
                              (settings ? { id: (settings as any).id || (settings as any).store_id || 0, slug: storeSlug, store_title: (settings as any).store_title } : null)
                            : (userStores && userStores[0]) || null)
                        }
                        currentUser={adminUser ? { id: adminUser.id, email: adminUser.email, name: adminUser.name, has_custom_password: Boolean((adminUser as any).has_custom_password !== false) } : null}
                        userStores={userStores || []}
                        token={token || ''}
                        apiBase={API_BASE}
                        onStoreDeleted={(deletedSlug, remainingStores, sessionRotated) => {
                          handleCatalogDeleted(deletedSlug, remainingStores, sessionRotated);
                        }}
                        onAccountDeleted={() => {
                          handleLogout();
                        }}
                        onExportCatalog={handleExportCatalog}
                        showToast={(type, msg) => showToast(msg, type)}
                      />
                    </React.Suspense>
                  )}
                </div>
              )
  );
};
