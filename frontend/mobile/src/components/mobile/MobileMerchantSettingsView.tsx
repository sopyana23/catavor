import { Shield, Check, Lock, Key, AlertTriangle, EyeOff, Eye, History, Download, RefreshCw, Search, X, Loader, FileText, ShieldCheck, Package, Store, CreditCard, Flag, ChevronDown, ChevronRight, MessageCircle, Sparkles, Palette, Database, Globe, Upload, Plus, Share2, Trash2, Edit3, Info, User, Smartphone, FolderMinus } from 'lucide-react';
import { SharedThemeStudioPanel, type ThemeStudioFocusRequest } from '../../../../shared/theme/SharedThemeStudioPanel';
import { SharedAboutLayoutSummaryCard } from '../../../../shared/theme/SharedAboutPagePreview';
import { SharedStoreCoverField } from '../../../../shared/theme/SharedStoreCoverField';
import { CatalogFieldError } from '../../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../../shared/catalog/catalogFieldValidationStyles';
import { validateOfficialWebsiteField, validateSocialUrlField } from '../../../../shared/validation/commonFormValidation';
import { getClientSessionMarker, markClientSessionActive, COOKIE_SESSION_MARKER } from '../../../../shared/auth/cookieSession';
import { GoogleStepUpReauthCard } from '../../../../shared/auth/GoogleStepUpReauthCard';
import { exportAuditLogsFile, MERCHANT_AUDIT_CATEGORIES, formatAuditShortDateTimeWIB } from '../../../../shared/audit/auditHelpers';
import { revokePendingBlobUrl, visibleImageUrlValue } from '../../../../shared/upload/deferredImageUpload';
import { MobileCustomSelect } from '../MobileCustomSelect';
import { DEFAULT_TIMEZONE, buildTimezoneSelectOptions, detectBrowserTimezone } from '../../../../shared/timezone/timezoneHelpers';
import { WhatsAppContactsManager, OperationalHoursBuilder } from './MobileStoreSettingsBuilders';
import { renderSocialIcon } from '../../utils/mobileStoreIcons';
import { LazyRichTextarea as RichTextarea } from '../LazyRichTextarea';
import { SOCIAL_MEDIA_OPTIONS, ABOUT_ICONS_OPTIONS, DEFAULT_MASTER_CATEGORIES, type ItemCategoryType } from '../../utils/mobileAppConstants';
import { API_BASE } from '../../utils/apiClient';
import { appendViewParam } from '../../utils/authSync';
import { ErrorBoundary } from '../ErrorBoundary';
import { VerifiedBadgeStatusCard } from '../../../../shared/subscription/VerifiedBadgeStatusCard';
import React from 'react';

const MobileAuditDiffSheet = React.lazy(() => import('../MobileAuditDiffSheet').then((m) => ({ default: m.MobileAuditDiffSheet })));
const CustomDomainSettingsPanel = React.lazy(() => import('../../../../shared/custom-domain/CustomDomainSettingsPanel').then((m) => ({ default: m.CustomDomainSettingsPanel })));
const MFASettingsView = React.lazy(() => import('../MFASettingsView').then((m) => ({ default: m.MFASettingsView })));
const ConnectedDevicesView = React.lazy(() => import('../ConnectedDevicesView').then((m) => ({ default: m.ConnectedDevicesView })));
const DangerZoneSettingsView = React.lazy(() => import('../DangerZoneSettingsView').then((m) => ({ default: m.DangerZoneSettingsView })));
const MobilePoliciesView = React.lazy(() => import('../MobilePoliciesView').then((m) => ({ default: m.MobilePoliciesView })));

export interface MobileMerchantSettingsViewProps {
  ctx: Record<string, any>;
}

export const MobileMerchantSettingsView: React.FC<MobileMerchantSettingsViewProps> = ({ ctx }) => {
  const {
    activityCategory,
    activityHasMore,
    activityLoading,
    activityLogs,
    activityPage,
    activitySearch,
    activitySearchInput,
    activitySearchTimerRef,
    activitySelectedLog,
    activityTotal,
    adminSheetDragY,
    adminSubTab,
    adminUser,
    backupPasswordError,
    backupPasswordForm,
    backupPasswordLoading,
    backupPasswordSuccess,
    createAdminSheetDragHandlers,
    faunas,
    fetchActivityLogs,
    fetchMyQuota,
    getCategoryOptionsForType,
    getStoreSlug,
    handleAddMasterOption,
    handleCatalogDeleted,
    handleDeleteMasterOption,
    handleExportCatalog,
    handleCoverUpload,
    handleLogoUpload,
    handleLogout,
    handleProfileUpdate,
    handleSaveBackupPassword,
    handleSettingsSave,
    handleThemeSelect,
    isAdminSheetDragging,
    isExportingActivity,
    coverUploading,
    logoUploading,
    masterCategoryContextTab,
    mobileAccountSubTab,
    mobileSettingsTab,
    newClassInput,
    pendingStoreCover,
    pendingStoreLogo,
    profileError,
    profileFieldErrors,
    profileForm,
    profileLoading,
    profileSuccess,
    setActiveTab,
    setActivityCategory,
    setActivityPage,
    setActivitySearch,
    setActivitySearchInput,
    setActivitySelectedLog,
    setAdminSheetDragY,
    setAdminSubTab,
    setBackupPasswordForm,
    setIsExportingActivity,
    setMasterCategoryContextTab,
    setMobileAccountSubTab,
    setMobileSettingsTab,
    setMobileSubPageView,
    setNewClassInput,
    setPendingStoreCover,
    setPendingStoreLogo,
    setProfileFieldErrors,
    setProfileForm,
    setRenameMasterModalData,
    setSettingsFieldErrors,
    setSettingsForm,
    setSettingsSlug,
    setShowBackupConfirmPasswordText,
    setShowBackupCurrentPasswordText,
    setShowBackupPasswordSection,
    setShowBackupPasswordText,
    setShowSlugConfirmModal,
    setToken,
    settings,
    settingsFieldErrors,
    settingsForm,
    settingsLoading,
    settingsSlug,
    settingsSuccess,
    showBackupConfirmPasswordText,
    showBackupCurrentPasswordText,
    showBackupPasswordSection,
    showBackupPasswordText,
    showSlugConfirmModal,
    showToast,
    slugCheckMessage,
    slugCheckStatus,
    storeQuota,
    storeSlug,
    token,
    userStores,
  } = ctx;

  const [studioFocusRequest, setStudioFocusRequest] = React.useState<ThemeStudioFocusRequest | null>(null);
  const [backupGoogleReauthToken, setBackupGoogleReauthToken] = React.useState<string>('');
  const hasCustomPassword = Boolean((adminUser as any)?.has_custom_password);
  const submitBackupPasswordWithReauth = async (e?: React.FormEvent) => {
    e?.preventDefault?.();
    const res = await handleSaveBackupPassword(e, backupGoogleReauthToken);
    if (res?.ok || res?.reauthRequired) {
      setBackupGoogleReauthToken('');
    }
  };

  const openAboutLayoutStudio = React.useCallback(() => {
    const slug = getStoreSlug();
    setStudioFocusRequest({
      tab: 'layout',
      previewPage: 'about',
      section: 'about_layout',
      nonce: Date.now(),
    });
    setMobileSettingsTab('theme');
    if (slug) {
      window.history.pushState({}, '', `/${slug}/admin/settings/theme`);
    }
  }, [getStoreSlug, setMobileSettingsTab]);

  const renderMobileUserProfileContent = () => (
    <div className="glass-panel" style={{ padding: '1.25rem', borderRadius: '0.85rem', border: '1px solid var(--border-light)', background: 'var(--card-bg-gradient, var(--bg-card))' }}>
      {profileSuccess && (
        <div className="alert-box alert-success" style={{ marginBottom: '1rem' }}>
          {profileSuccess}
        </div>
      )}
      {profileError && (
        <div role="alert" className="alert-box alert-success" style={{ background: 'rgba(239, 68, 68, 0.1)', color: 'var(--status-danger-text, #b91c1c)', border: '1px solid rgba(239, 68, 68, 0.3)', marginBottom: '1rem' }}>
          {profileError}
        </div>
      )}

      {/* Account Summary Mini Card */}
      <div style={{
        padding: '0.85rem',
        borderRadius: '0.65rem',
        backgroundColor: 'var(--bg-deep)',
        border: '1px solid var(--border-light)',
        marginBottom: '1.15rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Role Akun</span>
          <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--primary-strong, var(--primary))', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <Shield size={12} />
            {(adminUser as any)?.role === 'superadmin' || (adminUser as any)?.is_superadmin ? 'Superadmin' : 'Pengelola Katalog'}
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>ID Akun</span>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'monospace' }}>
            #{(adminUser as any)?.id || '-'}
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Status</span>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--status-success-text, #047857)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <Check size={12} /> Terverifikasi
          </span>
        </div>
      </div>

      <form noValidate onSubmit={handleProfileUpdate} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div className="form-group" data-field-key="profile_name">
          <label htmlFor="mobile-profile-name" className="form-label" style={{ color: 'var(--text-primary)', fontWeight: 700 }}>Nama Lengkap Pengelola *</label>
          <input
            id="mobile-profile-name"
            type="text"
            autoComplete="name"
            className="form-input"
            placeholder="Nama lengkap Anda..."
            value={profileForm.name}
            onChange={(e) => {
              setProfileForm({ ...profileForm, name: e.target.value });
              if (profileFieldErrors.name) setProfileFieldErrors((prev: any) => ({ ...prev, name: undefined }));
            }}
            style={{ minHeight: '46px', ...catalogInvalidInputStyle(profileFieldErrors.name) }}
          />
          <CatalogFieldError message={profileFieldErrors.name} />
          <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', margin: '0.3rem 0 0 0' }}>
            Nama ini digunakan sebagai identitas akun pengelola di seluruh sistem.
          </p>
        </div>

        <div className="form-group">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
            <label htmlFor="mobile-profile-email" className="form-label" style={{ margin: 0, color: 'var(--text-primary)', fontWeight: 700 }}>Email Login Terdaftar</label>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
              <Lock size={10} /> Terkunci
            </span>
          </div>
          <div style={{ position: 'relative' }}>
            <input
              id="mobile-profile-email"
              type="email"
              aria-label="Alamat email login terdaftar"
              className="form-input"
              disabled
              value={profileForm.email || adminUser?.email || ''}
              style={{
                minHeight: '46px',
                opacity: 0.85,
                cursor: 'not-allowed',
                backgroundColor: 'var(--bg-deep)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-light)',
                paddingRight: '2.25rem',
                fontSize: '0.82rem'
              }}
            />
            <div style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}>
              <Lock size={13} />
            </div>
          </div>
          <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)', margin: '0.3rem 0 0 0', lineHeight: 1.35 }}>
            Email dikunci untuk keamanan otentikasi Single Sign-On (SSO).
          </p>
        </div>

        <button
          type="submit"
          className="btn-full btn-primary"
          disabled={profileLoading}
          style={{ minHeight: '46px', fontSize: '0.82rem', padding: '0.7rem', fontWeight: 800 }}
        >
          {profileLoading ? 'Memproses...' : 'Simpan Nama Profil'}
        </button>
      </form>

      {/* Mobile Backup Password Accordion */}
      <div style={{
        marginTop: '1.25rem',
        backgroundColor: 'var(--bg-deep)',
        border: '1px solid var(--border-light)',
        borderRadius: '0.75rem',
        padding: '1rem'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Key size={14} style={{ color: 'var(--primary)' }} />
              <span>{(adminUser as any)?.has_custom_password ? 'Ubah Kata Sandi Akun' : 'Kata Sandi Cadangan'}</span>
            </div>
            <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)', margin: '0.2rem 0 0 0' }}>
              {(adminUser as any)?.has_custom_password
                ? 'Perbarui kata sandi akun Anda secara berkala untuk menjaga keamanan.'
                : 'Untuk login darurat jika Google SSO bermasalah.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowBackupPasswordSection(!showBackupPasswordSection)}
            className="btn-secondary"
            style={{ minHeight: '44px', minWidth: '44px', padding: '0.5rem 0.85rem', fontSize: '0.74rem', borderRadius: '0.5rem', fontWeight: 700, flexShrink: 0 }}
          >
            {showBackupPasswordSection ? 'Tutup' : ((adminUser as any)?.has_custom_password ? 'Ubah' : 'Setel')}
          </button>
        </div>

        {showBackupPasswordSection && (
          <div style={{ marginTop: '0.85rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border-light)' }}>
            {backupPasswordSuccess && (
              <div
                className="animate-fade-in"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.65rem',
                  padding: '0.75rem 0.85rem',
                  borderRadius: '0.65rem',
                  background: 'rgba(16, 185, 129, 0.08)',
                  border: '1px solid rgba(16, 185, 129, 0.28)',
                  backdropFilter: 'blur(8px)',
                  marginBottom: '0.85rem',
                  boxShadow: '0 4px 14px rgba(16, 185, 129, 0.08)'
                }}
              >
                <div style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(16, 185, 129, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--status-success-text, #047857)',
                  flexShrink: 0,
                  marginTop: '1px'
                }}>
                  <Check size={14} />
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--status-success-text, #047857)', margin: '0 0 0.2rem 0' }}>
                    Kata Sandi Berhasil Disimpan
                  </p>
                  <p style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
                    {backupPasswordSuccess}
                  </p>
                </div>
              </div>
            )}

            {backupPasswordError && (
              <div
                className="animate-fade-in"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.65rem',
                  padding: '0.75rem 0.85rem',
                  borderRadius: '0.65rem',
                  background: 'rgba(239, 68, 68, 0.08)',
                  border: '1px solid rgba(239, 68, 68, 0.28)',
                  backdropFilter: 'blur(8px)',
                  marginBottom: '0.85rem',
                  boxShadow: '0 4px 14px rgba(239, 68, 68, 0.08)'
                }}
              >
                <div style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(239, 68, 68, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--status-danger-text, #b91c1c)',
                  flexShrink: 0,
                  marginTop: '1px'
                }}>
                  <AlertTriangle size={14} />
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--status-danger-text, #b91c1c)', margin: '0 0 0.2rem 0' }}>
                    Gagal Menyimpan
                  </p>
                  <p style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
                    {backupPasswordError}
                  </p>
                </div>
              </div>
            )}

            {/* Password Saat Ini (Jika sudah pernah dibuat) */}
            {Boolean((adminUser as any)?.has_custom_password) && (
              <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                <label htmlFor="mobile-backup-pwd-current" className="form-label" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Kata Sandi Saat Ini *</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="mobile-backup-pwd-current"
                    type={showBackupCurrentPasswordText ? 'text' : 'password'}
                    autoComplete="current-password"
                    className="form-input"
                    placeholder="Masukkan kata sandi lama Anda..."
                    value={backupPasswordForm.current_password}
                    onChange={(e) => setBackupPasswordForm({ ...backupPasswordForm, current_password: e.target.value })}
                    style={{ minHeight: '46px', paddingRight: '3rem', fontSize: '0.82rem' }}
                  />
                  <button
                    type="button"
                    aria-label={showBackupCurrentPasswordText ? 'Sembunyikan kata sandi saat ini' : 'Tampilkan kata sandi saat ini'}
                    onClick={() => setShowBackupCurrentPasswordText(!showBackupCurrentPasswordText)}
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '44px',
                      height: '44px',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      padding: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                    title={showBackupCurrentPasswordText ? 'Sembunyikan kata sandi saat ini' : 'Tampilkan kata sandi saat ini'}
                  >
                    {showBackupCurrentPasswordText ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            )}

            <div className="form-group" style={{ marginBottom: '0.75rem' }}>
              <label htmlFor="mobile-backup-pwd-new" className="form-label" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Kata Sandi Baru *</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="mobile-backup-pwd-new"
                  type={showBackupPasswordText ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="form-input"
                  placeholder="Minimal 10 karakter..."
                  value={backupPasswordForm.password}
                  onChange={(e) => setBackupPasswordForm({ ...backupPasswordForm, password: e.target.value })}
                  style={{ minHeight: '46px', paddingRight: '3rem', fontSize: '0.82rem' }}
                />
                <button
                  type="button"
                  aria-label={showBackupPasswordText ? 'Sembunyikan kata sandi baru' : 'Tampilkan kata sandi baru'}
                  onClick={() => setShowBackupPasswordText(!showBackupPasswordText)}
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: '44px',
                    height: '44px',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                  title={showBackupPasswordText ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                >
                  {showBackupPasswordText ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label htmlFor="mobile-backup-pwd-confirm" className="form-label" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Ulangi Kata Sandi *</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="mobile-backup-pwd-confirm"
                  type={showBackupConfirmPasswordText ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="form-input"
                  placeholder="Ketik ulang kata sandi baru..."
                  value={backupPasswordForm.confirm_password}
                  onChange={(e) => setBackupPasswordForm({ ...backupPasswordForm, confirm_password: e.target.value })}
                  style={{ minHeight: '46px', paddingRight: '3rem', fontSize: '0.82rem' }}
                />
                <button
                  type="button"
                  aria-label={showBackupConfirmPasswordText ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
                  onClick={() => setShowBackupConfirmPasswordText(!showBackupConfirmPasswordText)}
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: '44px',
                    height: '44px',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                  title={showBackupConfirmPasswordText ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
                >
                  {showBackupConfirmPasswordText ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            {!hasCustomPassword && (
              <GoogleStepUpReauthCard
                compact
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
              className="btn-full btn-primary"
              style={{
                minHeight: '46px',
                padding: '0.65rem',
                fontSize: '0.8rem',
                fontWeight: 800,
                opacity: (backupPasswordLoading || (!hasCustomPassword && !backupGoogleReauthToken.trim())) ? 0.6 : 1,
                cursor: (backupPasswordLoading || (!hasCustomPassword && !backupGoogleReauthToken.trim())) ? 'not-allowed' : 'pointer'
              }}
            >
              {backupPasswordLoading ? 'Menyimpan...' : (hasCustomPassword ? 'Perbarui Kata Sandi' : 'Simpan Sandi')}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  const renderMobileAuditLogsContent = () => (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {/* Top Stats Banner & Actions */}
      <div className="glass-panel" style={{ padding: '0.9rem 1rem', borderRadius: '0.85rem', border: '1px solid var(--border-light)', background: 'var(--card-bg-gradient, var(--bg-card))', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <div style={{ width: '34px', height: '34px', borderRadius: '0.6rem', backgroundColor: 'var(--primary-glow)', border: '1px solid var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
            <History size={17} />
          </div>
          <div style={{ minWidth: 0 }}>
            <h3 style={{ fontSize: '0.92rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
              Riwayat Aktivitas &amp; Log
            </h3>
            <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', margin: '0.1rem 0 0 0' }}>
              {activityLoading && activityLogs.length === 0
                ? 'Memuat rekaman aktivitas...'
                : `${activityTotal.toLocaleString('id-ID')} rekaman aksi operasional tercatat`}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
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
                showToast(err?.message || 'Gagal mengekspor log CSV', 'error');
              } finally {
                setIsExportingActivity(false);
              }
            }}
            className="btn-secondary"
            style={{ flex: 1, minHeight: '44px', padding: '0.45rem 0.75rem', fontSize: '0.75rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', cursor: isExportingActivity ? 'not-allowed' : 'pointer', borderRadius: '0.6rem' }}
          >
            <Download size={14} />
            <span>{isExportingActivity ? 'Ekspor...' : 'Ekspor CSV'}</span>
          </button>
          <button
            type="button"
            onClick={() => fetchActivityLogs(1, false, activityCategory, activitySearch)}
            disabled={activityLoading}
            className="btn-secondary"
            style={{ flex: 1, minHeight: '44px', padding: '0.45rem 0.75rem', fontSize: '0.75rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', cursor: 'pointer', borderRadius: '0.6rem' }}
          >
            <RefreshCw size={14} className={activityLoading ? 'animate-spin' : ''} />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      {/* Search Bar (Debounced 350ms) */}
      <div className="search-wrapper" style={{ position: 'relative', width: '100%' }}>
        <Search className="search-icon" size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
        <input
          type="text"
          className="search-input"
          placeholder="Cari aksi, produk, atau IP..."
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
              fetchActivityLogs(1, false, activityCategory, trimmed);
            }, 350);
          }}
          style={{ paddingLeft: '2.2rem', paddingRight: activitySearchInput ? '2.2rem' : '0.75rem', fontSize: '0.78rem', minHeight: '44px' }}
        />
        {activitySearchInput && (
          <button
            type="button"
            onClick={() => {
              if (activitySearchTimerRef.current) window.clearTimeout(activitySearchTimerRef.current);
              setActivitySearchInput('');
              setActivitySearch('');
              fetchActivityLogs(1, false, activityCategory, '');
            }}
            style={{ position: 'absolute', right: 0, top: '50%', transform: 'translateY(-50%)', width: '44px', height: '44px', background: 'none', border: 'none', color: 'var(--text-muted)', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            aria-label="Hapus pencarian"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Horizontal Scrollable Category Filter Chips */}
      <div style={{ display: 'flex', gap: '0.4rem', overflowX: 'auto', paddingBottom: '0.35rem', WebkitOverflowScrolling: 'touch' }}>
        {MERCHANT_AUDIT_CATEGORIES.map(cat => {
          const isActive = activityCategory === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => {
                setActivityCategory(cat.key);
                setActivityPage(1);
                fetchActivityLogs(1, false, cat.key, activitySearch);
              }}
              style={{
                minHeight: '44px',
                padding: '0.45rem 0.85rem',
                borderRadius: '0.55rem',
                fontSize: '0.72rem',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                border: isActive ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                backgroundColor: isActive ? 'var(--primary)' : 'var(--bg-deep)',
                color: isActive ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                boxShadow: isActive ? '0 2px 8px var(--primary-glow)' : 'none',
                transition: 'all 0.2s ease',
                flexShrink: 0
              }}
            >
              {cat.shortLabel || cat.label}
            </button>
          );
        })}
      </div>

      {/* Activity Logs Timeline Stream */}
      {activityLoading && activityLogs.length === 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '3.5rem 1.5rem', gap: '0.65rem', color: 'var(--text-secondary)' }}>
          <Loader size={24} className="animate-spin" style={{ color: 'var(--primary)' }} />
          <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>Memuat riwayat log...</span>
        </div>
      ) : activityLogs.length === 0 ? (
        <div className="glass-panel" style={{ padding: '2.5rem 1.5rem', textAlign: 'center', borderRadius: '0.85rem', border: '1px solid var(--border-light)', background: 'var(--card-bg-gradient, var(--bg-card))' }}>
          <History size={36} style={{ color: 'var(--text-muted)', marginBottom: '0.65rem', opacity: 0.6 }} />
          <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.25rem 0' }}>Belum Ada Log Aktivitas</h4>
          <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', margin: 0 }}>Setiap aksi perubahan data &amp; login akan tercatat otomatis di sini.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          {activityLogs.map((logItem: any) => {
            const cat = (logItem.category || '').toLowerCase();
            let iconBg = 'rgba(59, 130, 246, 0.12)';
            let iconColor = '#60a5fa';
            let IconComp = FileText;

            if (cat === 'security') {
              iconBg = 'rgba(16, 185, 129, 0.12)';
              iconColor = '#10b981';
              IconComp = ShieldCheck;
            } else if (cat === 'catalog') {
              iconBg = 'rgba(59, 130, 246, 0.12)';
              iconColor = '#60a5fa';
              IconComp = Package;
            } else if (cat === 'store') {
              iconBg = 'rgba(168, 85, 247, 0.12)';
              iconColor = '#c084fc';
              IconComp = Store;
            } else if (cat === 'billing') {
              iconBg = 'rgba(245, 158, 11, 0.12)';
              iconColor = '#f59e0b';
              IconComp = CreditCard;
            } else if (cat === 'moderation') {
              iconBg = 'rgba(244, 63, 94, 0.12)';
              iconColor = '#f43f5e';
              IconComp = Flag;
            }

            return (
              <div
                key={logItem.id || logItem.created_at}
                className="glass-panel"
                style={{
                  padding: '0.85rem 0.95rem',
                  borderRadius: '0.85rem',
                  border: '1px solid var(--border-light)',
                  background: 'var(--card-bg-gradient, var(--bg-card))',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                    <div style={{ width: '26px', height: '26px', borderRadius: '6px', backgroundColor: iconBg, color: iconColor, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <IconComp size={14} />
                    </div>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, fontFamily: 'monospace', padding: '0.12rem 0.45rem', borderRadius: '4px', backgroundColor: iconBg, color: iconColor }}>
                      {logItem.action}
                    </span>
                  </div>

                  <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                    {formatAuditShortDateTimeWIB(logItem.created_at)}
                  </span>
                </div>

                <p style={{ fontSize: '0.78rem', color: 'var(--text-primary)', margin: 0, lineHeight: 1.4, fontWeight: 500 }}>
                  {logItem.description}
                </p>

                {(logItem.entity_title || logItem.entity_type) && (
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                    Target: <strong style={{ color: 'var(--text-secondary)' }}>{logItem.entity_title || logItem.entity_type}</strong>
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.68rem', color: 'var(--text-secondary)', borderTop: '1px dashed var(--border-light)', paddingTop: '0.45rem', marginTop: '0.1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <span>Oleh: <strong style={{ color: 'var(--text-primary)' }}>{logItem.actor_name}</strong></span>
                    {logItem.ip_address && (
                      <span style={{ fontFamily: 'monospace', fontSize: '0.64rem', color: 'var(--text-muted)', backgroundColor: 'var(--bg-deep)', padding: '0.08rem 0.35rem', borderRadius: '4px' }}>
                        IP: {logItem.ip_address}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivitySelectedLog(logItem)}
                    style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', minHeight: '44px', padding: '0 0.25rem' }}
                  >
                    <Eye size={13} />
                    <span>{logItem.changes ? 'Detail Diff' : 'Inspeksi'}</span>
                  </button>
                </div>
              </div>
            );
          })}

          {/* Load More Button for Mobile */}
          {activityHasMore && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '0.5rem' }}>
              <button
                type="button"
                onClick={() => fetchActivityLogs(activityPage + 1, true, activityCategory, activitySearch)}
                disabled={activityLoading}
                className="btn-secondary"
                style={{ minHeight: '44px', padding: '0.5rem 1.25rem', fontSize: '0.78rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem', borderRadius: '0.6rem' }}
              >
                {activityLoading ? <Loader size={14} className="animate-spin" /> : <ChevronDown size={14} />}
                <span>Muat Log Sebelumnya</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Mobile Native Swipeable Bottom Sheet (Zero Close-X, 1:1 Drag Physics, useModalBackHandler) */}
      <React.Suspense fallback={null}><MobileAuditDiffSheet
        logItem={activitySelectedLog}
        onClose={() => setActivitySelectedLog(null)}
        showToast={showToast}
      /></React.Suspense>
    </div>
  );

  return (
    <>
      {adminSubTab === 'settings' && (
                                <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingTop: '0.25rem' }}>
                                  {settingsSuccess && (
                                    <div className="alert-box alert-success" style={{ marginBottom: '1rem' }}>
                                      {settingsSuccess}
                                    </div>
                                  )}

                                  {mobileSettingsTab === 'menu' ? (
                                    /* Mobile Settings Category List (5 Pillars Structure) */
                                    <div key="mobile-settings-menu" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                      <div
                                        className="glass-panel"
                                        onClick={() => {
                                          const slug = getStoreSlug();
                                          setMobileSettingsTab('general');
                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/settings/general`);
                                        }}
                                        style={{ padding: '1rem 1.25rem', borderRadius: '0.75rem', cursor: 'pointer', display: 'flex', gap: '1rem', alignItems: 'center', border: '1px solid var(--border-light)' }}
                                      >
                                        <div style={{ width: '40px', height: '40px', borderRadius: '0.65rem', background: 'var(--primary-glow)', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
                                          <Store size={20} style={{ color: 'var(--primary)' }} />
                                        </div>
                                        <div style={{ flex: 1 }}>
                                          <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.15rem 0' }}>Profil &amp; Identitas Utama</h4>
                                          <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', margin: 0 }}>Nama katalog, slogan, logo resmi</p>
                                        </div>
                                        <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                                      </div>

                                      <div
                                        className="glass-panel"
                                        onClick={() => {
                                          const slug = getStoreSlug();
                                          setMobileSettingsTab('contact');
                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/settings/contact`);
                                        }}
                                        style={{ padding: '1rem 1.25rem', borderRadius: '0.75rem', cursor: 'pointer', display: 'flex', gap: '1rem', alignItems: 'center', border: '1px solid var(--border-light)' }}
                                      >
                                        <div style={{ width: '40px', height: '40px', borderRadius: '0.65rem', background: 'var(--primary-glow)', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
                                          <MessageCircle size={20} style={{ color: 'var(--primary)' }} />
                                        </div>
                                        <div style={{ flex: 1 }}>
                                          <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.15rem 0' }}>Kontak &amp; Saluran Resmi</h4>
                                          <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', margin: 0 }}>WhatsApp CS, website resmi, sosmed, alamat, jam buka</p>
                                        </div>
                                        <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                                      </div>

                                      <div
                                        className="glass-panel"
                                        onClick={() => {
                                          const slug = getStoreSlug();
                                          setMobileSettingsTab('about');
                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/settings/about`);
                                        }}
                                        style={{ padding: '1rem 1.25rem', borderRadius: '0.75rem', cursor: 'pointer', display: 'flex', gap: '1rem', alignItems: 'center', border: '1px solid var(--border-light)' }}
                                      >
                                        <div style={{ width: '40px', height: '40px', borderRadius: '0.65rem', background: 'var(--primary-glow)', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
                                          <Sparkles size={20} style={{ color: 'var(--primary)' }} />
                                        </div>
                                        <div style={{ flex: 1 }}>
                                          <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.15rem 0' }}>Halaman Tentang Kami</h4>
                                          <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', margin: 0 }}>Judul, deskripsi profil, disclaimer, kartu komitmen</p>
                                        </div>
                                        <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                                      </div>

                                      <div
                                        className="glass-panel"
                                        onClick={() => {
                                          const slug = getStoreSlug();
                                          setMobileSettingsTab('theme');
                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/settings/theme`);
                                        }}
                                        style={{ padding: '1rem 1.25rem', borderRadius: '0.75rem', cursor: 'pointer', display: 'flex', gap: '1rem', alignItems: 'center', border: '1px solid var(--border-light)' }}
                                      >
                                        <div style={{ width: '40px', height: '40px', borderRadius: '0.65rem', background: 'var(--primary-glow)', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
                                          <Palette size={20} style={{ color: 'var(--primary)' }} />
                                        </div>
                                        <div style={{ flex: 1 }}>
                                          <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.15rem 0' }}>Tema &amp; Tampilan Visual</h4>
                                          <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', margin: 0 }}>Pilih palet warna &amp; gaya estetik (Canva-Style)</p>
                                        </div>
                                        <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                                      </div>

                                      <div
                                        className="glass-panel"
                                        onClick={() => {
                                          const slug = getStoreSlug();
                                          setMobileSettingsTab('master');
                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/settings/master`);
                                        }}
                                        style={{ padding: '1rem 1.25rem', borderRadius: '0.75rem', cursor: 'pointer', display: 'flex', gap: '1rem', alignItems: 'center', border: '1px solid var(--border-light)' }}
                                      >
                                        <div style={{ width: '40px', height: '40px', borderRadius: '0.65rem', background: 'var(--primary-glow)', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
                                          <Database size={20} style={{ color: 'var(--primary)' }} />
                                        </div>
                                        <div style={{ flex: 1 }}>
                                          <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.15rem 0' }}>Master Data Katalog</h4>
                                          <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', margin: 0 }}>Pilihan kelas, habitat, status, coverage kirim</p>
                                        </div>
                                        <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                                      </div>

                                      <div
                                        className="glass-panel"
                                        data-testid="mobile-settings-domain-card"
                                        onClick={() => {
                                          const slug = getStoreSlug();
                                          setMobileSettingsTab('domain');
                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/settings/domain`);
                                        }}
                                        style={{
                                          padding: '1rem 1.25rem',
                                          borderRadius: '0.75rem',
                                          cursor: 'pointer',
                                          display: 'flex',
                                          gap: '1rem',
                                          alignItems: 'center',
                                          border: '1px solid var(--border-light)'
                                        }}
                                      >
                                        <div style={{
                                          width: '40px',
                                          height: '40px',
                                          borderRadius: '0.65rem',
                                          background: storeQuota?.plan?.has_custom_domain ? 'var(--primary-glow)' : 'rgba(245, 158, 11, 0.12)',
                                          border: '1px solid var(--border-light)',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          color: storeQuota?.plan?.has_custom_domain ? 'var(--primary)' : '#d97706',
                                          flexShrink: 0
                                        }}>
                                          <Globe size={20} style={{ color: storeQuota?.plan?.has_custom_domain ? 'var(--primary)' : 'var(--status-warning-text, #92400e)' }} />
                                        </div>
                                        <div style={{ flex: 1 }}>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                                            <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Custom Domain</h4>
                                            <span style={{
                                              fontSize: '0.58rem',
                                              fontWeight: 900,
                                              padding: '2px 6px',
                                              borderRadius: '4px',
                                              backgroundColor: 'rgba(245, 158, 11, 0.16)',
                                              color: 'var(--status-warning-text, #92400e)',
                                              border: '1px solid rgba(245, 158, 11, 0.35)',
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              gap: '2px'
                                            }}>
                                              {!storeQuota?.plan?.has_custom_domain && <Lock size={10} />}
                                              PRO BISNIS
                                            </span>
                                          </div>
                                          <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0' }}>
                                            {storeQuota?.plan?.has_custom_domain
                                              ? (storeQuota?.custom_domain ? storeQuota.custom_domain : 'Hubungkan domain kustom Anda (brand.com)')
                                              : 'Eksklusif Pro Bisnis — Hubungkan domain brand.com'}
                                          </p>
                                        </div>
                                        <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                                      </div>

                                      {/* Akun & Keamanan (Menu Khusus) */}
                                      <div
                                        className="glass-panel"
                                        onClick={() => {
                                          const slug = getStoreSlug();
                                          setMobileSettingsTab('account');
                                          setMobileAccountSubTab('menu');
                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/settings/account`);
                                        }}
                                        style={{
                                          padding: '1rem 1.25rem',
                                          borderRadius: '0.75rem',
                                          cursor: 'pointer',
                                          display: 'flex',
                                          gap: '1rem',
                                          alignItems: 'center',
                                          border: '1px solid var(--border-light)',
                                          background: 'var(--card-bg-gradient, var(--bg-card))'
                                        }}
                                      >
                                        <div style={{
                                          width: '40px',
                                          height: '40px',
                                          borderRadius: '0.65rem',
                                          background: 'var(--primary-glow)',
                                          border: '1px solid var(--border-light)',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          color: 'var(--primary)',
                                          flexShrink: 0
                                        }}>
                                          <ShieldCheck size={20} style={{ color: 'var(--primary)' }} />
                                        </div>
                                        <div style={{ flex: 1 }}>
                                          <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Akun &amp; Keamanan</h4>
                                          <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0' }}>
                                            Profil pengguna, sesi &amp; perangkat, log audit, dan penutupan akun
                                          </p>
                                        </div>
                                        <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                                      </div>
                                    </div>
                                  ) : (
                                    /* Active Settings Sub-Tab View */
                                    <div key={`mobile-settings-sub-${mobileSettingsTab}`} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                      {mobileSettingsTab !== 'master' && mobileSettingsTab !== 'domain' && mobileSettingsTab !== 'security' && mobileSettingsTab !== 'danger' && mobileSettingsTab !== 'account' && (
                                        <form noValidate onSubmit={handleSettingsSave} className="glass-panel animate-fade-in" style={{ padding: '1rem', border: '1px solid var(--border-light)' }}>
                                          {/* SUB-TAB 4: TEMA (Modular Theme Studio 4-Sumbu ala Canva) */}
                                          {mobileSettingsTab === 'theme' && (
                                            <SharedThemeStudioPanel
                                              formFactor="mobile"
                                              storeTitle={settingsForm?.store_title || settings?.store_title}
                                              storeSlogan={settingsForm?.store_slogan || settings?.store_slogan}
                                              storeLogoUrl={visibleImageUrlValue(settingsForm?.store_logo_url || settings?.store_logo_url)}
                                              storeCoverUrl={visibleImageUrlValue(settingsForm?.store_cover_url || settings?.store_cover_url)}
                                              storeCoverPosition={settingsForm?.store_cover_position || settings?.store_cover_position || 'center'}
                                              storeSlug={settingsSlug || storeSlug || ''}
                                              aboutTitle={settingsForm?.about_title || settings?.about_title}
                                              aboutSlogan={settingsForm?.about_slogan || settings?.about_slogan}
                                              aboutDescription={settingsForm?.about_description || settings?.about_description}
                                              aboutCards={settingsForm?.about_cards ?? settings?.about_cards}
                                              aboutLocation={settingsForm?.about_location || settings?.about_location}
                                              hasWhatsApp={Boolean((settingsForm?.whatsapp_number || settings?.whatsapp_number || '').trim())}
                                              focusRequest={studioFocusRequest}
                                              onConsumeFocusRequest={() => setStudioFocusRequest(null)}
                                              currentTheme={settingsForm?.store_theme || settings?.store_theme || 'navy'}
                                              currentThemeConfig={settingsForm?.theme_config ?? settings?.theme_config}
                                              onSaveThemeConfig={(nextConfig, summaryLabel) =>
                                                handleThemeSelect(nextConfig.palette, summaryLabel, nextConfig)
                                              }
                                            />
                                          )}

                                          {/* SUB-TAB 1: PROFIL & IDENTITAS UTAMA */}
                                          {mobileSettingsTab === 'general' && (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                              <VerifiedBadgeStatusCard
                                                compact
                                                planCode={storeQuota?.plan?.code || settings?.plan}
                                                planName={storeQuota?.plan?.name}
                                                hasVerifiedBadge={storeQuota?.plan?.has_verified_badge}
                                                onOpenPlans={() => {
                                                  setAdminSubTab('subscription');
                                                  const slug = getStoreSlug();
                                                  if (slug) window.history.pushState({}, '', `/${slug}/admin/subscription`);
                                                }}
                                              />

                                              <div className="form-group" data-field-key="settings_store_title">
                                                <label className="form-label">Nama / Judul Katalog *</label>
                                                <input
                                                  type="text"
                                                  aria-label="Nama atau Judul Katalog"
                                                  className="form-input"
                                                  placeholder="Contoh: Catavor Digital"
                                                  value={settingsForm.store_title || ''}
                                                  onChange={(e) => {
                                                    setSettingsForm({ ...settingsForm, store_title: e.target.value });
                                                    if (settingsFieldErrors.settings_store_title) {
                                                      setSettingsFieldErrors((prev: any) => ({ ...prev, settings_store_title: undefined }));
                                                    }
                                                  }}
                                                  style={catalogInvalidInputStyle(settingsFieldErrors.settings_store_title)}
                                                />
                                                <CatalogFieldError message={settingsFieldErrors.settings_store_title} />
                                              </div>

                                              <div className="form-group" data-field-key="settings_store_slug">
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem', flexWrap: 'wrap', gap: '0.35rem' }}>
                                                  <label className="form-label" style={{ margin: 0 }}>ID / Tautan Katalog *</label>
                                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.72rem' }}>
                                                    {slugCheckStatus === 'checking' && (
                                                      <span style={{ color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                                        <Loader size={11} className="animate-spin" /> Cek...
                                                      </span>
                                                    )}
                                                    {slugCheckStatus === 'available' && (
                                                      <span style={{ color: 'var(--status-success-text, #065f46)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                                        <Check size={12} /> {slugCheckMessage}
                                                      </span>
                                                    )}
                                                    {slugCheckStatus === 'current' && (
                                                      <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Tautan Saat Ini</span>
                                                    )}
                                                    {(slugCheckStatus === 'taken' || slugCheckStatus === 'invalid') && (
                                                      <span style={{ color: 'var(--status-danger-text, #b91c1c)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                                        <AlertTriangle size={12} /> {slugCheckMessage}
                                                      </span>
                                                    )}
                                                  </div>
                                                </div>
                                                <div style={{ display: 'flex', alignItems: 'stretch', width: '100%', maxWidth: '100%', boxSizing: 'border-box', overflow: 'hidden', borderRadius: '0.5rem' }}>
                                                  <span style={{
                                                    flexShrink: 0,
                                                    whiteSpace: 'nowrap',
                                                    padding: '0.5rem 0.65rem',
                                                    background: 'rgba(255,255,255,0.05)',
                                                    border: '1px solid var(--border-light)',
                                                    borderRight: 'none',
                                                    borderRadius: '0.5rem 0 0 0.5rem',
                                                    fontSize: '0.78rem',
                                                    color: 'var(--text-secondary)',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    userSelect: 'none',
                                                    fontFamily: 'monospace'
                                                  }}>
                                                    catavor.com/
                                                  </span>
                                                  <input
                                                    type="text"
                                                    aria-label="ID atau Tautan Katalog"
                                                    className="form-input"
                                                    placeholder="nama-katalog-anda"
                                                    value={settingsSlug}
                                                    onChange={(e) => {
                                                      const val = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '');
                                                      setSettingsSlug(val);
                                                      if (settingsFieldErrors.settings_store_slug) {
                                                        setSettingsFieldErrors((prev: any) => ({ ...prev, settings_store_slug: undefined }));
                                                      }
                                                    }}
                                                    style={{
                                                      flex: 1,
                                                      minWidth: 0,
                                                      width: '100%',
                                                      boxSizing: 'border-box',
                                                      borderRadius: '0 0.5rem 0.5rem 0',
                                                      fontFamily: 'monospace',
                                                      fontSize: '0.82rem',
                                                      borderColor: settingsFieldErrors.settings_store_slug ? '#f87171' : slugCheckStatus === 'available' ? '#34d399' : (slugCheckStatus === 'taken' || slugCheckStatus === 'invalid') ? '#f87171' : undefined,
                                                      ...catalogInvalidInputStyle(settingsFieldErrors.settings_store_slug)
                                                    }}
                                                  />
                                                </div>
                                                <CatalogFieldError message={settingsFieldErrors.settings_store_slug} />
                                                <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', margin: '0.3rem 0 0 0', lineHeight: 1.35 }}>
                                                  Alamat link publik katalog. Hanya huruf kecil, angka, dan strip (-).
                                                </p>
                                              </div>

                                              <div className="form-group">
                                                <label className="form-label">Logo Resmi Katalog</label>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                                  {settingsForm.store_logo_url && (
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem', backgroundColor: 'var(--bg-card-hover)', border: '1px dashed var(--border-hover)', borderRadius: '0.5rem' }}>
                                                      <img
                                                        src={settingsForm.store_logo_url}
                                                        alt="Logo Preview"
                                                        style={{ height: '38px', width: 'auto', objectFit: 'contain', borderRadius: '4px' }}
                                                      />
                                                      <button
                                                        type="button"
                                                        className="btn-danger btn-small"
                                                        onClick={() => {
                                                          revokePendingBlobUrl(pendingStoreLogo?.previewUrl);
                                                          setPendingStoreLogo(null);
                                                          setSettingsForm({ ...settingsForm, store_logo_url: '' });
                                                        }}
                                                        style={{ minHeight: '44px', padding: '0.5rem 0.85rem', fontSize: '0.76rem', fontWeight: 700, borderRadius: '0.45rem', cursor: 'pointer', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', color: 'var(--status-danger-text, #b91c1c)' }}
                                                      >
                                                        Hapus Logo
                                                      </button>
                                                    </div>
                                                  )}

                                                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                                                    <input
                                                      type="file"
                                                      accept="image/*"
                                                      onChange={handleLogoUpload}
                                                      disabled={logoUploading}
                                                      style={{ display: 'none' }}
                                                      id="store-logo-file-input"
                                                    />
                                                    <label
                                                      htmlFor="store-logo-file-input"
                                                      className="btn-secondary"
                                                      style={{
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        gap: '0.5rem',
                                                        cursor: 'pointer',
                                                        padding: '0.65rem 1rem',
                                                        fontSize: '0.82rem',
                                                        fontWeight: 700,
                                                        width: '100%',
                                                        borderRadius: '0.5rem',
                                                        background: 'var(--btn-secondary-bg)',
                                                        color: 'var(--btn-secondary-text)',
                                                        border: '1px solid var(--btn-secondary-border)'
                                                      }}
                                                    >
                                                      <Upload size={14} style={{ color: 'var(--primary)' }} />
                                                      <span>{logoUploading ? 'Memproses...' : 'Pilih File Logo dari Perangkat'}</span>
                                                    </label>
                                                  </div>

                                                  <input
                                                    type="text"
                                                    aria-label="URL gambar logo katalog"
                                                    className="form-input"
                                                    placeholder="Atau tempel URL gambar logo langsung..."
                                                    value={visibleImageUrlValue(settingsForm.store_logo_url)}
                                                    onChange={(e) => {
                                                      revokePendingBlobUrl(pendingStoreLogo?.previewUrl);
                                                      setPendingStoreLogo(null);
                                                      setSettingsForm({ ...settingsForm, store_logo_url: e.target.value });
                                                    }}
                                                    style={{ fontSize: '0.82rem' }}
                                                  />
                                                </div>
                                              </div>

                                              <div className="form-group">
                                                <SharedStoreCoverField
                                                  formFactor="mobile"
                                                  coverUrl={settingsForm.store_cover_url || ''}
                                                  coverPosition={settingsForm.store_cover_position || 'center'}
                                                  logoUrl={settingsForm.store_logo_url || ''}
                                                  storeTitle={settingsForm.store_title || settings?.store_title}
                                                  uploading={coverUploading}
                                                  inputId="store-cover-file-input-mobile"
                                                  onFileSelect={handleCoverUpload}
                                                  onUrlChange={(val) => {
                                                    revokePendingBlobUrl(pendingStoreCover?.previewUrl);
                                                    setPendingStoreCover(null);
                                                    setSettingsForm({ ...settingsForm, store_cover_url: val });
                                                  }}
                                                  onPositionChange={(pos) => setSettingsForm({ ...settingsForm, store_cover_position: pos })}
                                                  onRemove={() => {
                                                    revokePendingBlobUrl(pendingStoreCover?.previewUrl);
                                                    setPendingStoreCover(null);
                                                    setSettingsForm({ ...settingsForm, store_cover_url: '' });
                                                  }}
                                                />
                                              </div>

                                              <div className="form-group" data-field-key="settings_store_slogan">
                                                <label className="form-label">Slogan / Tagline Utama *</label>
                                                <input
                                                  type="text"
                                                  aria-label="Slogan atau Tagline Utama"
                                                  className="form-input"
                                                  placeholder="Slogan atau tagline bisnis Anda..."
                                                  value={settingsForm.store_slogan}
                                                  onChange={(e) => {
                                                    setSettingsForm({ ...settingsForm, store_slogan: e.target.value });
                                                    if (settingsFieldErrors.settings_store_slogan) {
                                                      setSettingsFieldErrors((prev: any) => ({ ...prev, settings_store_slogan: undefined }));
                                                    }
                                                  }}
                                                  style={catalogInvalidInputStyle(settingsFieldErrors.settings_store_slogan)}
                                                />
                                                <CatalogFieldError message={settingsFieldErrors.settings_store_slogan} />
                                              </div>

                                              <div className="form-group" data-field-key="settings_timezone">
                                                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                  <Globe size={14} style={{ color: 'var(--primary)' }} />
                                                  <span>Zona Waktu Pelaporan &amp; Analitik</span>
                                                </label>
                                                <MobileCustomSelect
                                                  title="Zona Waktu Toko"
                                                  subtitle="Dipakai untuk grafik kunjungan 24 jam, batas ganti hari, & ekspor laporan"
                                                  icon={<Globe size={18} style={{ color: 'var(--primary)' }} />}
                                                  value={settingsForm.timezone || DEFAULT_TIMEZONE}
                                                  onChange={(val) => setSettingsForm({ ...settingsForm, timezone: val })}
                                                  searchable
                                                  searchPlaceholder="Cari kota/zona dunia (mis. Riyadh, WITA, UTC+9)..."
                                                  options={buildTimezoneSelectOptions(settingsForm.timezone, detectBrowserTimezone()).map((opt) => ({
                                                    value: opt.value,
                                                    label: opt.label,
                                                    description: `${opt.value} • ${opt.offsetLabel}`,
                                                    searchText: opt.searchText,
                                                    badge: opt.shortLabel,
                                                  }))}
                                                />
                                                <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.25rem', lineHeight: 1.45 }}>
                                                  Menentukan batas hari (00:00), jam sibuk analitik, tanggal ekspor CSV/ZIP, dan notifikasi langganan.
                                                </span>
                                              </div>


                                            </div>
                                          )}

                                          {/* SUB-TAB 2: KONTAK & SALURAN RESMI */}
                                          {mobileSettingsTab === 'contact' && (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                              <div className="form-group">
                                                <WhatsAppContactsManager
                                                  value={settingsForm.whatsapp_number}
                                                  onChange={(newVal) => setSettingsForm({ ...settingsForm, whatsapp_number: newVal })}
                                                />
                                              </div>

                                              <div className="form-group" data-field-key="settings_official_website" style={{ borderTop: '1px dashed var(--border-light)', paddingTop: '0.85rem' }}>
                                                <label className="form-label" style={{ fontWeight: 800 }}>
                                                  Website Resmi / Portal Official
                                                </label>
                                                <input
                                                  type="text"
                                                  inputMode="url"
                                                  autoCapitalize="none"
                                                  autoCorrect="off"
                                                  spellCheck={false}
                                                  className="form-input"
                                                  placeholder="Contoh: https://website-resmi.com"
                                                  value={settingsForm.official_website || ''}
                                                  onChange={(e) => {
                                                    const nextVal = e.target.value;
                                                    setSettingsForm({ ...settingsForm, official_website: nextVal });
                                                    if (settingsFieldErrors.settings_official_website) {
                                                      const err = validateOfficialWebsiteField(nextVal);
                                                      setSettingsFieldErrors((prev: any) => ({ ...prev, settings_official_website: err || undefined }));
                                                    }
                                                  }}
                                                  onBlur={(e) => {
                                                    const err = validateOfficialWebsiteField(e.target.value);
                                                    setSettingsFieldErrors((prev: any) => ({ ...prev, settings_official_website: err || undefined }));
                                                  }}
                                                  style={catalogInvalidInputStyle(settingsFieldErrors.settings_official_website)}
                                                />
                                                <CatalogFieldError message={settingsFieldErrors.settings_official_website} />
                                                <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.2rem' }}>
                                                  * Kosongkan jika tidak ada. Jika diisi, komponen Website Resmi akan tampil di Hubungi Kami.
                                                </span>
                                              </div>

                                              <div className="form-group" style={{ borderTop: '1px dashed var(--border-light)', paddingTop: '0.85rem' }}>
                                                <RichTextarea
                                                  label="Lokasi / Alamat Resmi"
                                                  rows={4}
                                                  placeholder="Tuliskan alamat lengkap toko, gedung, patokan, tautan Google Maps, atau instruksi rute (Mendukung format teks tebal, poin, dan mode layar penuh)..."
                                                  value={settingsForm.about_location || ''}
                                                  onChange={(val) => setSettingsForm({ ...settingsForm, about_location: val })}
                                                />
                                              </div>

                                              <div className="form-group" style={{ borderTop: '1px dashed var(--border-light)', paddingTop: '0.85rem' }}>
                                                <OperationalHoursBuilder
                                                  value={settingsForm.about_hours || ''}
                                                  onChange={(val) => setSettingsForm({ ...settingsForm, about_hours: val })}
                                                  showHours={settingsForm.show_hours ?? false}
                                                  onToggleShowHours={(show) => setSettingsForm({ ...settingsForm, show_hours: show })}
                                                />
                                              </div>

                                              {/* Dynamic Social Links Builder */}
                                              <div style={{ borderTop: '1px dashed var(--border-light)', paddingTop: '0.85rem' }}>
                                                {(() => {
                                                  const currentLinks = (() => {
                                                    try {
                                                      return settingsForm.social_links ? JSON.parse(settingsForm.social_links) : [];
                                                    } catch {
                                                      return [];
                                                    }
                                                  })();

                                                  return (
                                                    <>
                                                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
                                                        <div>
                                                          <label className="form-label" style={{ margin: 0, fontSize: '0.82rem', fontWeight: 800 }}>Tautan Media Sosial Resmi</label>
                                                          <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.1rem' }}>
                                                            Hubungkan akun Instagram, TikTok, Facebook, YouTube, dll.
                                                          </span>
                                                        </div>
                                                        {currentLinks.length > 0 && (
                                                          <button
                                                            type="button"
                                                            className="btn-primary"
                                                            onClick={() => {
                                                              const newLinks = [...currentLinks, { platform: 'Instagram', url: '' }];
                                                              setSettingsForm({ ...settingsForm, social_links: JSON.stringify(newLinks) });
                                                            }}
                                                            style={{
                                                              display: 'flex',
                                                              alignItems: 'center',
                                                              gap: '0.25rem',
                                                              padding: '0.35rem 0.65rem',
                                                              fontSize: '0.72rem',
                                                              fontWeight: 800,
                                                              borderRadius: '0.35rem',
                                                              cursor: 'pointer',
                                                              boxShadow: '0 2px 8px rgba(16, 185, 129, 0.25)'
                                                            }}
                                                          >
                                                            <Plus size={12} /> Tambah
                                                          </button>
                                                        )}
                                                      </div>

                                                      {currentLinks.length === 0 ? (
                                                        <div style={{
                                                          padding: '1rem',
                                                          borderRadius: '0.65rem',
                                                          backgroundColor: 'var(--primary-glow)',
                                                          border: '2px dashed var(--primary)',
                                                          display: 'flex',
                                                          flexDirection: 'column',
                                                          alignItems: 'center',
                                                          textAlign: 'center',
                                                          gap: '0.75rem',
                                                          marginBottom: '1rem',
                                                          boxShadow: '0 4px 14px rgba(16, 185, 129, 0.1)'
                                                        }}>
                                                          <div style={{ width: '42px', height: '42px', borderRadius: '50%', backgroundColor: 'var(--primary)', color: 'var(--on-primary, #ffffff)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 4px 12px var(--primary-glow)' }}>
                                                            <Share2 size={20} />
                                                          </div>
                                                          <div>
                                                            <h4 style={{ fontSize: '0.85rem', fontWeight: 800, margin: '0 0 0.25rem 0', color: 'var(--text-primary)' }}>
                                                              Belum Ada Tautan Media Sosial Resmi
                                                            </h4>
                                                            <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
                                                              Hubungkan akun Instagram, TikTok, Facebook, YouTube, atau WhatsApp resmi Anda agar pengunjung mudah terhubung.
                                                            </p>
                                                          </div>
                                                          <button
                                                            type="button"
                                                            className="btn-primary"
                                                            onClick={() => {
                                                              const newLinks = [...currentLinks, { platform: 'Instagram', url: '' }];
                                                              setSettingsForm({ ...settingsForm, social_links: JSON.stringify(newLinks) });
                                                            }}
                                                            style={{
                                                              width: '100%',
                                                              minHeight: '44px',
                                                              display: 'inline-flex',
                                                              alignItems: 'center',
                                                              justifyContent: 'center',
                                                              gap: '0.4rem',
                                                              padding: '0.65rem 1rem',
                                                              fontSize: '0.8rem',
                                                              fontWeight: 800,
                                                              boxShadow: '0 4px 12px rgba(16, 185, 129, 0.3)'
                                                            }}
                                                          >
                                                            <Plus size={15} /> Tambah Sosmed Sekarang
                                                          </button>
                                                        </div>
                                                      ) : (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                                          {currentLinks.map((link: any, index: number) => (
                                                            <div key={index} style={{ padding: '0.75rem', border: '1px solid var(--border-light)', borderRadius: '0.5rem', position: 'relative', backgroundColor: 'rgba(255,255,255,0.01)' }}>
                                                              <button
                                                                type="button"
                                                                onClick={() => {
                                                                  const newLinks = currentLinks.filter((_: any, idx: number) => idx !== index);
                                                                  setSettingsForm({ ...settingsForm, social_links: JSON.stringify(newLinks) });
                                                                }}
                                                                style={{ position: 'absolute', top: '0.5rem', right: '0.5rem', background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}
                                                                title="Hapus Sosmed"
                                                              >
                                                                <Trash2 size={12} />
                                                              </button>

                                                              <div className="form-group" style={{ marginBottom: '0.5rem', width: '90%' }}>
                                                                <label className="form-label" style={{ fontSize: '0.7rem' }}>Platform *</label>
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                                  <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: 'var(--primary-glow)', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
                                                                    {renderSocialIcon(link.platform || 'Instagram', 16)}
                                                                  </div>
                                                                  <div style={{ flex: 1, minWidth: 0 }}>
                                                                    <MobileCustomSelect
                                                                      value={link.platform || 'Instagram'}
                                                                      onChange={(val) => {
                                                                        const newLinks = [...currentLinks];
                                                                        newLinks[index].platform = val;
                                                                        setSettingsForm({ ...settingsForm, social_links: JSON.stringify(newLinks) });
                                                                      }}
                                                                      title="Pilih Platform Sosial Media"
                                                                      subtitle="Pilih saluran media sosial resmi toko"
                                                                      options={SOCIAL_MEDIA_OPTIONS.map((opt) => ({ value: opt.key, label: opt.label }))}
                                                                      ariaLabel="Platform Sosial Media"
                                                                      triggerStyle={{ minHeight: '44px', padding: '0.35rem 0.65rem', fontSize: '0.78rem' }}
                                                                    />
                                                                  </div>
                                                                </div>
                                                              </div>

                                                              <div className="form-group" style={{ marginBottom: 0 }} data-field-key={`settings_social_url_${index}`}>
                                                                <label className="form-label" style={{ fontSize: '0.7rem' }}>URL / Tautan Profil *</label>
                                                                <input
                                                                  type="text"
                                                                  inputMode="url"
                                                                  autoCapitalize="none"
                                                                  autoCorrect="off"
                                                                  spellCheck={false}
                                                                  className="form-input"
                                                                  placeholder="Contoh: https://instagram.com/akun"
                                                                  value={link.url}
                                                                  onChange={(e) => {
                                                                    const nextUrl = e.target.value;
                                                                    const newLinks = [...currentLinks];
                                                                    newLinks[index].url = nextUrl;
                                                                    setSettingsForm({ ...settingsForm, social_links: JSON.stringify(newLinks) });
                                                                    const errKey = `settings_social_url_${index}`;
                                                                    if (settingsFieldErrors[errKey]) {
                                                                      const err = validateSocialUrlField(nextUrl);
                                                                      setSettingsFieldErrors((prev: any) => ({ ...prev, [errKey]: err || undefined }));
                                                                    }
                                                                  }}
                                                                  onBlur={(e) => {
                                                                    const errKey = `settings_social_url_${index}`;
                                                                    const err = validateSocialUrlField(e.target.value);
                                                                    setSettingsFieldErrors((prev: any) => ({ ...prev, [errKey]: err || undefined }));
                                                                  }}
                                                                  style={{ fontSize: '0.75rem', padding: '0.3rem 0.5rem', ...catalogInvalidInputStyle(settingsFieldErrors[`settings_social_url_${index}`]) }}
                                                                />
                                                                <CatalogFieldError message={settingsFieldErrors[`settings_social_url_${index}`]} />
                                                              </div>
                                                            </div>
                                                          ))}
                                                        </div>
                                                      )}
                                                    </>
                                                  );
                                                })()}
                                              </div>
                                            </div>
                                          )}

                                          {/* SUB-TAB 3: HALAMAN TENTANG KAMI */}
                                          {mobileSettingsTab === 'about' && (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                              {/* Non-redundant status & live preview card pointing to Studio Tema */}
                                              <SharedAboutLayoutSummaryCard
                                                formFactor="mobile"
                                                showInlinePreview={true}
                                                themeConfig={settingsForm?.theme_config ?? settings?.theme_config}
                                                fallbackTheme={settingsForm?.store_theme || settings?.store_theme || 'navy'}
                                                storeTitle={settingsForm?.store_title || settings?.store_title}
                                                storeSlogan={settingsForm?.store_slogan || settings?.store_slogan}
                                                storeLogoUrl={visibleImageUrlValue(settingsForm?.store_logo_url || settings?.store_logo_url)}
                                                storeCoverUrl={visibleImageUrlValue(settingsForm?.store_cover_url || settings?.store_cover_url)}
                                                storeCoverPosition={settingsForm?.store_cover_position || settings?.store_cover_position || 'center'}
                                                aboutTitle={settingsForm?.about_title}
                                                aboutSlogan={settingsForm?.about_slogan}
                                                aboutDescription={settingsForm?.about_description}
                                                aboutCards={settingsForm?.about_cards}
                                                aboutLocation={settingsForm?.about_location}
                                                hasWhatsApp={Boolean((settingsForm?.whatsapp_number || '').trim())}
                                                onOpenThemeStudioAboutLayout={openAboutLayoutStudio}
                                              />

                                              <div className="form-group">
                                                <label className="form-label">Judul Halaman Tentang Kami</label>
                                                <input
                                                  type="text"
                                                  className="form-input"
                                                  placeholder="Contoh: Tentang Catavor"
                                                  value={settingsForm.about_title || ''}
                                                  onChange={(e) => setSettingsForm({ ...settingsForm, about_title: e.target.value })}
                                                />
                                              </div>

                                              <div className="form-group">
                                                <label className="form-label">Slogan Halaman Tentang Kami</label>
                                                <input
                                                  type="text"
                                                  className="form-input"
                                                  placeholder="Contoh: Platform Katalog Digital &amp; Biolink Bisnis Modern"
                                                  value={settingsForm.about_slogan || ''}
                                                  onChange={(e) => setSettingsForm({ ...settingsForm, about_slogan: e.target.value })}
                                                />
                                              </div>

                                              <div className="form-group">
                                                <RichTextarea
                                                  label="Deskripsi Profil Lengkap"
                                                  rows={5}
                                                  placeholder="Tuliskan detail profil lengkap bisnis Anda, visi misi, sejarah, atau informasi penting toko (Mendukung format teks tebal, miring, daftar poin, dan mode layar penuh)..."
                                                  value={settingsForm.about_description || ''}
                                                  onChange={(val) => setSettingsForm({ ...settingsForm, about_description: val })}
                                                />
                                              </div>



                                              {/* About Cards Builder */}
                                              <div style={{ marginTop: '1rem', borderTop: '1px dashed var(--border-light)', paddingTop: '1rem' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                                                  <label className="form-label" style={{ margin: 0, fontSize: '0.85rem' }}>Kartu Komitmen / Nilai Unggulan</label>
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      const currentCards = (() => {
                                                        try {
                                                          return settingsForm.about_cards ? JSON.parse(settingsForm.about_cards) : [];
                                                        } catch {
                                                          return [];
                                                        }
                                                      })();
                                                      const newCards = [...currentCards, { title: '', content: '', icon: 'shield' }];
                                                      setSettingsForm({ ...settingsForm, about_cards: JSON.stringify(newCards) });
                                                    }}
                                                    style={{
                                                      minHeight: '44px',
                                                      display: 'inline-flex',
                                                      alignItems: 'center',
                                                      gap: '0.3rem',
                                                      padding: '0.45rem 0.75rem',
                                                      fontSize: '0.74rem',
                                                      fontWeight: 700,
                                                      backgroundColor: 'var(--primary-glow)',
                                                      color: 'var(--primary)',
                                                      border: '1px solid var(--border-light)',
                                                      borderRadius: '0.45rem',
                                                      cursor: 'pointer'
                                                    }}
                                                  >
                                                    <Plus size={10} /> Tambah Kartu
                                                  </button>
                                                </div>

                                                {(() => {
                                                  const currentCards = (() => {
                                                    try {
                                                      return settingsForm.about_cards ? JSON.parse(settingsForm.about_cards) : [];
                                                    } catch {
                                                      return [];
                                                    }
                                                  })();

                                                  if (currentCards.length === 0) {
                                                    return (
                                                      <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.5rem 0 1rem 0', fontStyle: 'italic' }}>
                                                        Belum ada kartu komitmen.
                                                      </p>
                                                    );
                                                  }

                                                  return (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                                      {currentCards.map((card: any, index: number) => (
                                                        <div key={index} style={{ padding: '0.75rem', border: '1px solid var(--border-light)', borderRadius: '0.5rem', position: 'relative', backgroundColor: 'rgba(255,255,255,0.01)' }}>
                                                          <button
                                                            type="button"
                                                            onClick={() => {
                                                              const newCards = currentCards.filter((_: any, idx: number) => idx !== index);
                                                              setSettingsForm({ ...settingsForm, about_cards: JSON.stringify(newCards) });
                                                            }}
                                                            style={{ position: 'absolute', top: '0.5rem', right: '0.5rem', background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}
                                                            title="Hapus Kartu"
                                                          >
                                                            <Trash2 size={12} />
                                                          </button>

                                                          <div className="form-group" style={{ marginBottom: '0.5rem', width: '90%' }}>
                                                            <label className="form-label" style={{ fontSize: '0.7rem' }}>Ikon Kartu *</label>
                                                            <MobileCustomSelect
                                                              value={card.icon || 'shield'}
                                                              onChange={(val) => {
                                                                const newCards = [...currentCards];
                                                                newCards[index].icon = val;
                                                                setSettingsForm({ ...settingsForm, about_cards: JSON.stringify(newCards) });
                                                              }}
                                                              title="Pilih Ikon Kartu"
                                                              subtitle="Pilih ikon vektor untuk kartu komitmen"
                                                              options={ABOUT_ICONS_OPTIONS.map((opt) => ({ value: opt.key, label: opt.label }))}
                                                              ariaLabel="Pilih Ikon Kartu"
                                                              triggerStyle={{ minHeight: '44px', padding: '0.35rem 0.65rem', fontSize: '0.78rem' }}
                                                            />
                                                          </div>

                                                          <div className="form-group" style={{ marginBottom: '0.5rem', width: '90%' }} data-field-key={`settings_about_card_title_${index}`}>
                                                            <label className="form-label" style={{ fontSize: '0.7rem' }}>Judul Komitmen *</label>
                                                            <input
                                                              type="text"
                                                              className="form-input"
                                                              placeholder="Judul..."
                                                              value={card.title}
                                                              onChange={(e) => {
                                                                const newCards = [...currentCards];
                                                                newCards[index].title = e.target.value;
                                                                setSettingsForm({ ...settingsForm, about_cards: JSON.stringify(newCards) });
                                                                const errKey = `settings_about_card_title_${index}`;
                                                                if (settingsFieldErrors[errKey]) {
                                                                  setSettingsFieldErrors((prev: any) => ({ ...prev, [errKey]: undefined }));
                                                                }
                                                              }}
                                                              style={{ fontSize: '0.75rem', padding: '0.35rem 0.5rem', ...catalogInvalidInputStyle(settingsFieldErrors[`settings_about_card_title_${index}`]) }}
                                                            />
                                                            <CatalogFieldError message={settingsFieldErrors[`settings_about_card_title_${index}`]} />
                                                          </div>
                                                          <div className="form-group" style={{ marginBottom: 0 }} data-field-key={`settings_about_card_content_${index}`}>
                                                            <label className="form-label" style={{ fontSize: '0.7rem' }}>Deskripsi Kartu *</label>
                                                            <textarea
                                                              rows={4}
                                                              className="form-input"
                                                              placeholder="Isi penjelasan komitmen..."
                                                              value={card.content}
                                                              onChange={(e) => {
                                                                const newCards = [...currentCards];
                                                                newCards[index].content = e.target.value;
                                                                setSettingsForm({ ...settingsForm, about_cards: JSON.stringify(newCards) });
                                                                const errKey = `settings_about_card_content_${index}`;
                                                                if (settingsFieldErrors[errKey]) {
                                                                  setSettingsFieldErrors((prev: any) => ({ ...prev, [errKey]: undefined }));
                                                                }
                                                              }}
                                                              style={{ fontSize: '0.75rem', padding: '0.45rem 0.55rem', minHeight: '85px', resize: 'vertical', ...catalogInvalidInputStyle(settingsFieldErrors[`settings_about_card_content_${index}`]) }}
                                                            />
                                                            <CatalogFieldError message={settingsFieldErrors[`settings_about_card_content_${index}`]} />
                                                          </div>
                                                        </div>
                                                      ))}
                                                    </div>
                                                  );
                                                })()}
                                              </div>
                                            </div>
                                          )}

                                          {mobileSettingsTab !== 'theme' && (
                                            <button
                                              type="submit"
                                              className="btn-primary btn-full"
                                              disabled={settingsLoading || settings.dormancy_status === 'suspended' || settings.is_suspended}
                                              style={{
                                                marginTop: '0.5rem',
                                                minHeight: '44px',
                                                padding: '0.75rem',
                                                fontWeight: 800,
                                                ...((settings.dormancy_status === 'suspended' || settings.is_suspended) ? { opacity: 0.5, cursor: 'not-allowed' } : {})
                                              }}
                                              title={(settings.dormancy_status === 'suspended' || settings.is_suspended) ? 'Toko sedang dibekukan sementara' : ''}
                                            >
                                              {(settings.dormancy_status === 'suspended' || settings.is_suspended)
                                                ? 'Terkunci: Toko Sedang Dibekukan'
                                                : (settingsLoading ? 'Menyimpan...' : 'Simpan Pengaturan')}
                                            </button>
                                          )}
                                        </form>
                                      )}

                                      {/* Modal Konfirmasi Penggantian Tautan / Slug Toko di Mobile (Slide-Up Bottom Sheet) */}
                                      {showSlugConfirmModal && (
                                        <div
                                          onClick={() => {
                                            if (!settingsLoading) {
                                              setShowSlugConfirmModal(false);
                                              setAdminSheetDragY(0);
                                            }
                                          }}
                                          style={{
                                            position: 'fixed',
                                            inset: 0,
                                            zIndex: 9999,
                                            backgroundColor: 'rgba(15, 23, 42, 0.68)',
                                            backdropFilter: 'blur(8px)',
                                            WebkitBackdropFilter: 'blur(8px)',
                                            display: 'flex',
                                            alignItems: 'flex-end',
                                            justifyContent: 'center',
                                            touchAction: 'none'
                                          }}
                                        >
                                          <div
                                            role="dialog"
                                            aria-modal="true"
                                            aria-labelledby="mobile-slug-confirm-title"
                                            data-bottom-sheet="true"
                                            onClick={(e) => e.stopPropagation()}
                                            style={{
                                              position: 'relative',
                                              width: '100%',
                                              maxWidth: '480px',
                                              maxHeight: '90dvh',
                                              display: 'flex',
                                              flexDirection: 'column',
                                              overflow: 'visible',
                                              overscrollBehavior: 'contain',
                                              borderTopLeftRadius: '1.5rem',
                                              borderTopRightRadius: '1.5rem',
                                              borderTop: '1px solid rgba(239, 68, 68, 0.4)',
                                              backgroundColor: 'var(--bg-card)',
                                              color: 'var(--text-primary)',
                                              boxShadow: '0 -14px 40px rgba(0, 0, 0, 0.35)',
                                              paddingBottom: 'calc(20px + env(safe-area-inset-bottom, 0px))',
                                              transform: `translateY(${adminSheetDragY}px)`,
                                              transition: isAdminSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
                                            }}
                                          >
                                            <div
                                              data-sheet-apron="true"
                                              aria-hidden="true"
                                              style={{
                                                position: 'absolute',
                                                left: 0,
                                                right: 0,
                                                bottom: '-64px',
                                                height: '65px',
                                                backgroundColor: 'var(--bg-card)',
                                                pointerEvents: 'none'
                                              }}
                                            />
                                            <div
                                              data-sheet-drag-handle="true"
                                              {...createAdminSheetDragHandlers(() => !settingsLoading && setShowSlugConfirmModal(false))}
                                              style={{ touchAction: 'none', flexShrink: 0, padding: '0.65rem 1.25rem 0.9rem 1.25rem', borderBottom: '1px solid var(--border-light)', userSelect: 'none' }}
                                            >
                                              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.75rem' }}>
                                                <div style={{ width: '40px', height: '4px', borderRadius: '9999px', backgroundColor: 'var(--border-hover, var(--text-muted))', opacity: 0.55 }} />
                                              </div>
                                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                                <div style={{
                                                  width: '38px',
                                                  height: '38px',
                                                  borderRadius: '9px',
                                                  backgroundColor: 'rgba(239, 68, 68, 0.12)',
                                                  border: '1px solid rgba(239, 68, 68, 0.35)',
                                                  display: 'flex',
                                                  alignItems: 'center',
                                                  justifyContent: 'center',
                                                  color: 'var(--status-danger-text, #b91c1c)',
                                                  flexShrink: 0
                                                }}>
                                                  <AlertTriangle size={20} />
                                                </div>
                                                <div>
                                                  <h3 id="mobile-slug-confirm-title" style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                                    Ubah Tautan Toko?
                                                  </h3>
                                                  <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                                    Tautan lama akan langsung dinonaktifkan
                                                  </p>
                                                </div>
                                              </div>
                                            </div>

                                            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', padding: '1rem 1.25rem 0 1.25rem' }}>
                                              <div style={{
                                                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                                                border: '1px solid rgba(239, 68, 68, 0.25)',
                                                borderRadius: '0.65rem',
                                                padding: '0.85rem',
                                                marginBottom: '1rem',
                                                fontSize: '0.76rem',
                                                lineHeight: 1.5,
                                                color: 'var(--text-primary)'
                                              }}>
                                                <p style={{ margin: '0 0 0.4rem 0', fontWeight: 700, color: 'var(--status-danger-text, #b91c1c)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                                  <AlertTriangle size={14} />
                                                  <span>Dampak Pergantian Tautan:</span>
                                                </p>
                                                <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>
                                                  <li>Tautan lama <strong>catavor.com/{storeSlug || 'toko-lama'}</strong> tidak bisa diakses lagi.</li>
                                                  <li>Kode QR atau brosur cetak lama tidak akan berfungsi.</li>
                                                  <li>Link di medsos atau chat pelanggan akan menjadi tidak aktif.</li>
                                                </ul>
                                              </div>

                                              <div style={{
                                                marginBottom: '1.25rem',
                                                padding: '0.75rem 0.85rem',
                                                backgroundColor: 'var(--bg-deep)',
                                                borderRadius: '0.55rem',
                                                border: '1px solid var(--border-light)'
                                              }}>
                                                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                                                  Tautan Baru Anda:
                                                </div>
                                                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--status-info-text, #0369a1)', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                                                  https://catavor.com/{settingsSlug.trim().toLowerCase()}
                                                </div>
                                              </div>

                                              <div data-sheet-footer="true" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    setShowSlugConfirmModal(false);
                                                    handleSettingsSave(undefined, true);
                                                  }}
                                                  className="btn-danger btn-full"
                                                  disabled={settingsLoading}
                                                  style={{ minHeight: '44px', padding: '0.65rem', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer' }}
                                                >
                                                  {settingsLoading ? 'Memproses...' : 'Ya, Saya Paham & Ubah Tautan'}
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => setShowSlugConfirmModal(false)}
                                                  className="btn-secondary btn-full"
                                                  disabled={settingsLoading}
                                                  style={{ minHeight: '44px', padding: '0.6rem', fontSize: '0.82rem', cursor: 'pointer' }}
                                                >
                                                  Batalkan
                                                </button>
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      )}

                                      {/* Custom Domain Settings View on Mobile (Visible on all plans) */}
                                      {mobileSettingsTab === 'domain' && (
                                        <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat...</div>}><CustomDomainSettingsPanel
                                          variant="mobile"
                                          storeSlug={storeSlug || ''}
                                          quota={storeQuota}
                                          apiBase={API_BASE}
                                          authFetch={(url, init) =>
                                            fetch(url, {
                                              ...init,
                                              headers: {
                                                Accept: 'application/json',
                                                ...(init?.headers || {}),
                                              },
                                            })
                                          }
                                          showToast={showToast}
                                          onRefreshQuota={fetchMyQuota}
                                          onOpenUpgrade={() => {
                                            setActiveTab('admin');
                                            setAdminSubTab('subscription');
                                            setMobileSubPageView('plans');
                                            const slug = getStoreSlug();
                                            if (slug) window.history.pushState({}, '', appendViewParam(`/${slug}/admin/subscription`));
                                          }}
                                        /></React.Suspense>
                                      )}

                                      {/* Master Data Subtab on Mobile (Touch-Optimized Hub) */}
                                      {mobileSettingsTab === 'master' && (
                                        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                          {/* Header and 1-Click Preset Bar */}
                                          <div className="glass-panel" style={{ padding: '1rem', border: '1px solid var(--border-light)', borderRadius: '0.85rem', background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.08) 0%, rgba(59, 130, 246, 0.05) 100%)' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                                              <span style={{ fontSize: '0.65rem', fontWeight: 900, padding: '0.15rem 0.5rem', borderRadius: '4px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)' }}>
                                                TWO-TIER MASTER DATA
                                              </span>
                                            </div>
                                            <h3 style={{ fontSize: '1rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                                              Kelola Kategori &amp; Opsi Katalog
                                            </h3>
                                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.72rem', margin: '0.25rem 0 0 0', lineHeight: 1.4 }}>
                                              Atur kategori etalase katalog per model bisnis. Kategori sistem terkunci permanen, kategori kustom dapat ditambah/dihapus mandiri.
                                            </p>
                                          </div>

                                          {/* Dedicated Category Manager (master_classes) */}
                                          <div className="glass-panel" style={{ padding: '1rem', backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-light)', borderRadius: '0.75rem' }}>
                                            {(() => {
                                              const activeCategories = getCategoryOptionsForType(masterCategoryContextTab);
                                              const defaultList = DEFAULT_MASTER_CATEGORIES[masterCategoryContextTab as ItemCategoryType] || [];
                                              const defaultCount = activeCategories.filter((c: any) => defaultList.includes(c)).length;
                                              const customCount = activeCategories.filter((c: any) => !defaultList.includes(c)).length;

                                              const typeDefinitions: { id: ItemCategoryType; label: string; desc: string }[] = [
                                                { id: 'physical', label: 'Barang Fisik', desc: 'Produk ritel, pakaian, fashion & elektronik' },
                                                { id: 'food', label: 'Kuliner', desc: 'Makanan, minuman, snack & katering' },
                                                { id: 'service', label: 'Jasa', desc: 'Jasa konsultasi, servis & freelance' },
                                                { id: 'digital', label: 'Digital', desc: 'E-book, template, software & aset' },
                                                { id: 'fauna', label: 'Hewan', desc: 'Hewan peliharaan & hewan hidup' },
                                                { id: 'plant', label: 'Tanaman', desc: 'Tanaman hias, bibit & perkebunan' },
                                                { id: 'property', label: 'Properti', desc: 'Rumah, kavling, ruko & apartemen' }
                                              ];
                                              const activeTypeDef = typeDefinitions.find(t => t.id === masterCategoryContextTab) || typeDefinitions[0];

                                              return (
                                                <>
                                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                                                    <h4 style={{ fontSize: '0.85rem', fontWeight: 800, margin: 0, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                                      <Package size={15} /> Master Kategori Etalase
                                                    </h4>
                                                    <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                                                      <span style={{ fontSize: '0.62rem', fontWeight: 700, padding: '0.1rem 0.35rem', borderRadius: '4px', backgroundColor: 'rgba(255,255,255,0.06)', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                                                        <Lock size={9} strokeWidth={2.2} /> {defaultCount}
                                                      </span>
                                                      {customCount > 0 && (
                                                        <span style={{ fontSize: '0.62rem', fontWeight: 700, padding: '0.1rem 0.35rem', borderRadius: '4px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)' }}>
                                                          +{customCount}
                                                        </span>
                                                      )}
                                                      <span style={{ fontSize: '0.65rem', fontWeight: 700, padding: '0.1rem 0.4rem', borderRadius: '4px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)' }}>
                                                        {activeCategories.length} Opsi
                                                      </span>
                                                    </div>
                                                  </div>

                                                  {/* Context Switcher Tabs */}
                                                  <div style={{ display: 'flex', gap: '0.35rem', overflowX: 'auto', paddingBottom: '0.5rem', marginBottom: '0.6rem', WebkitOverflowScrolling: 'touch' }}>
                                                    {typeDefinitions.map(tab => (
                                                      <button
                                                        key={tab.id}
                                                        type="button"
                                                        onClick={() => setMasterCategoryContextTab(tab.id)}
                                                        style={{
                                                          minHeight: '44px',
                                                          padding: '0.45rem 0.78rem',
                                                          borderRadius: '0.5rem',
                                                          fontSize: '0.74rem',
                                                          fontWeight: 700,
                                                          whiteSpace: 'nowrap',
                                                          display: 'inline-flex',
                                                          alignItems: 'center',
                                                          border: masterCategoryContextTab === tab.id ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                                          backgroundColor: masterCategoryContextTab === tab.id ? 'var(--primary)' : 'var(--bg-deep)',
                                                          color: masterCategoryContextTab === tab.id ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                                          cursor: 'pointer'
                                                        }}
                                                      >
                                                        {tab.label}
                                                      </button>
                                                    ))}
                                                  </div>

                                                  <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginBottom: '0.65rem', padding: '0.35rem 0.5rem', borderRadius: '0.35rem', backgroundColor: 'rgba(255,255,255,0.02)' }}>
                                                    {activeTypeDef.desc}
                                                  </div>

                                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.85rem' }}>
                                                    {activeCategories.map((c: any) => {
                                                      const isDefault = defaultList.includes(c);
                                                      const count = faunas.filter((f: any) => (f.product_type || 'physical') === masterCategoryContextTab && f.class === c).length;
                                                      return (
                                                        <span
                                                          key={c}
                                                          className="badge"
                                                          style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            flexWrap: 'wrap',
                                                            gap: '0.35rem',
                                                            backgroundColor: 'var(--bg-card)',
                                                            border: isDefault ? '1px solid var(--border-light)' : '1px solid var(--primary-glow)',
                                                            padding: isDefault ? '0.45rem 0.6rem' : '0.25rem 0.35rem 0.25rem 0.65rem',
                                                            minHeight: '44px',
                                                            maxWidth: '100%',
                                                            borderRadius: '0.5rem',
                                                            fontSize: '0.76rem'
                                                          }}
                                                        >
                                                          <span>{c}</span>
                                                          {isDefault ? (
                                                            <span
                                                              title="Kategori standar bawaan sistem (Terkunci &amp; Permanen)"
                                                              style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                color: 'var(--text-muted)',
                                                                opacity: 0.65
                                                              }}
                                                            >
                                                              <Lock size={10} strokeWidth={2.2} />
                                                            </span>
                                                          ) : (
                                                            <span
                                                              style={{
                                                                fontSize: '0.58rem',
                                                                padding: '0.05rem 0.3rem',
                                                                borderRadius: '3px',
                                                                backgroundColor: 'var(--primary-glow)',
                                                                color: 'var(--primary)',
                                                                fontWeight: 700,
                                                                textTransform: 'uppercase'
                                                              }}
                                                            >
                                                              Kustom
                                                            </span>
                                                          )}
                                                          <span style={{ fontSize: '0.62rem', padding: '0.05rem 0.35rem', borderRadius: '999px', backgroundColor: 'rgba(255,255,255,0.08)', color: 'var(--text-secondary)' }}>
                                                            {count}
                                                          </span>
                                                          {!isDefault && (
                                                            <>
                                                              <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                  e.preventDefault();
                                                                  e.stopPropagation();
                                                                  setRenameMasterModalData({
                                                                    field: 'class',
                                                                    fieldLabel: `Kategori (${activeTypeDef.label})`,
                                                                    oldValue: c,
                                                                    newValue: c
                                                                  });
                                                                }}
                                                                style={{ minWidth: '44px', minHeight: '44px', background: 'transparent', border: '1px solid var(--border-light)', borderRadius: '0.45rem', padding: 0, cursor: 'pointer', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                                                                title={`Ubah nama ${c}`}
                                                                aria-label={`Ubah nama kategori ${c}`}
                                                              >
                                                                <Edit3 size={14} />
                                                              </button>
                                                              <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                  e.preventDefault();
                                                                  e.stopPropagation();
                                                                  handleDeleteMasterOption('class', c);
                                                                }}
                                                                style={{ minWidth: '44px', minHeight: '44px', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)', borderRadius: '0.45rem', padding: 0, cursor: 'pointer', color: 'var(--danger)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                                                                title={`Hapus opsi ${c}`}
                                                                aria-label={`Hapus kategori ${c}`}
                                                              >
                                                                <Trash2 size={14} />
                                                              </button>
                                                            </>
                                                          )}
                                                        </span>
                                                      );
                                                    })}
                                                  </div>

                                                  <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                                                    <input
                                                      type="text"
                                                      placeholder={`Ketik kategori ${activeTypeDef.label} baru...`}
                                                      className="form-input"
                                                      style={{ padding: '0.45rem 0.7rem', fontSize: '0.82rem', minHeight: '44px', flex: 1 }}
                                                      value={newClassInput}
                                                      onChange={(e) => setNewClassInput(e.target.value)}
                                                      onKeyDown={(e) => {
                                                        if (e.key === 'Enter') {
                                                          e.preventDefault();
                                                          handleAddMasterOption('class', newClassInput, setNewClassInput);
                                                        }
                                                      }}
                                                    />
                                                    <button
                                                      type="button"
                                                      className="btn-primary"
                                                      style={{ padding: '0 0.95rem', fontSize: '0.8rem', minHeight: '44px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem', whiteSpace: 'nowrap', flexShrink: 0 }}
                                                      onClick={() => handleAddMasterOption('class', newClassInput, setNewClassInput)}
                                                    >
                                                      <Plus size={14} /> Tambah
                                                    </button>
                                                  </div>

                                                  <div style={{
                                                    marginTop: '0.85rem',
                                                    padding: '0.65rem 0.75rem',
                                                    borderRadius: '0.5rem',
                                                    backgroundColor: 'rgba(255, 255, 255, 0.02)',
                                                    border: '1px solid var(--border-light)',
                                                    display: 'flex',
                                                    alignItems: 'flex-start',
                                                    gap: '0.45rem'
                                                  }}>
                                                    <Info size={13} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: '2px' }} />
                                                    <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                                                      Status ketersediaan &amp; cakupan pengiriman adalah kontrol terstandarisasi langsung pada formulir produk.
                                                    </span>
                                                  </div>
                                                </>
                                              );
                                            })()}
                                          </div>
                                        </div>
                                      )}

                                      {/* Security & Connected Devices on Mobile */}
                                      {mobileSettingsTab === 'security' && (
                                        <div className="animate-fade-in">
                                          <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat...</div>}><MFASettingsView
                                            token={token || ''}
                                            apiBase={API_BASE}
                                            showToast={(type, msg) => showToast(msg, type)}
                                            onTokenUpdate={(_nextTok) => {
                                              markClientSessionActive();
                                              setToken(COOKIE_SESSION_MARKER);
                                            }}
                                          /></React.Suspense>
                                          <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat...</div>}><ConnectedDevicesView
                                            token={token || ''}
                                            apiBase={API_BASE}
                                            onLogoutCurrent={handleLogout}
                                            showToast={(type, msg) => showToast(msg, type)}
                                          /></React.Suspense>
                                        </div>
                                      )}

                                      {/* Danger Zone on Mobile */}
                                      {mobileSettingsTab === 'danger' && (
                                        <div className="animate-fade-in">
                                          <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat...</div>}><DangerZoneSettingsView
                                            currentStore={
                                              storeSlug
                                                ? (userStores && userStores.find((s: any) => s.slug?.toLowerCase() === storeSlug.toLowerCase())) ||
                                                  (settings ? { id: (settings as any).id || (settings as any).store_id || 0, slug: storeSlug, store_title: (settings as any).store_title } : null)
                                                : (userStores && userStores[0]) || null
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
                                            showToast={(type, msg) => showToast(msg, type)}
                                            onExportCatalog={handleExportCatalog}
                                          /></React.Suspense>
                                        </div>
                                      )}

                                      {/* Akun dan Keamanan on Mobile */}
                                      {mobileSettingsTab === 'account' && (
                                        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                          {mobileAccountSubTab === 'menu' ? (
                                            /* Sub-menu Halaman Akun & Keamanan */
                                            <div key="mobile-account-menu" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                              {/* 1. Profil Pengguna */}
                                              <div
                                                className="glass-panel"
                                                role="button"
                                                tabIndex={0}
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter' || e.key === ' ') {
                                                    e.preventDefault();
                                                    const slug = getStoreSlug();
                                                    setMobileAccountSubTab('profile');
                                                    if (slug) window.history.pushState({}, '', `/${slug}/admin/settings/account/profile`);
                                                  }
                                                }}
                                                onClick={() => {
                                                  const slug = getStoreSlug();
                                                  setMobileAccountSubTab('profile');
                                                  if (slug) window.history.pushState({}, '', `/${slug}/admin/settings/account/profile`);
                                                }}
                                                style={{
                                                  padding: '1rem 1.15rem',
                                                  borderRadius: '0.75rem',
                                                  cursor: 'pointer',
                                                  display: 'flex',
                                                  gap: '1rem',
                                                  alignItems: 'center',
                                                  border: '1px solid var(--border-light)',
                                                  background: 'var(--card-bg-gradient, var(--bg-card))',
                                                  transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease'
                                                }}
                                              >
                                                <div style={{
                                                  width: '40px',
                                                  height: '40px',
                                                  borderRadius: '0.65rem',
                                                  background: 'var(--primary-glow)',
                                                  border: '1px solid var(--border-light)',
                                                  display: 'flex',
                                                  alignItems: 'center',
                                                  justifyContent: 'center',
                                                  color: 'var(--primary)',
                                                  flexShrink: 0
                                                }}>
                                                  <User size={20} style={{ color: 'var(--primary)' }} />
                                                </div>
                                                <div style={{ flex: 1 }}>
                                                  <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Profil Pengguna</h4>
                                                  <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0' }}>
                                                    Nama pengelola, email login, &amp; kata sandi cadangan
                                                  </p>
                                                </div>
                                                <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                                              </div>

                                              {/* 2. Sesi dan Perangkat */}
                                              <div
                                                className="glass-panel"
                                                role="button"
                                                tabIndex={0}
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter' || e.key === ' ') {
                                                    e.preventDefault();
                                                    const slug = getStoreSlug();
                                                    setMobileAccountSubTab('devices');
                                                    if (slug) window.history.pushState({}, '', `/${slug}/admin/settings/account/devices`);
                                                  }
                                                }}
                                                onClick={() => {
                                                  const slug = getStoreSlug();
                                                  setMobileAccountSubTab('devices');
                                                  if (slug) window.history.pushState({}, '', `/${slug}/admin/settings/account/devices`);
                                                }}
                                                style={{
                                                  padding: '1rem 1.15rem',
                                                  borderRadius: '0.75rem',
                                                  cursor: 'pointer',
                                                  display: 'flex',
                                                  gap: '1rem',
                                                  alignItems: 'center',
                                                  border: '1px solid var(--border-light)',
                                                  background: 'var(--card-bg-gradient, var(--bg-card))',
                                                  transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease'
                                                }}
                                              >
                                                <div style={{
                                                  width: '40px',
                                                  height: '40px',
                                                  borderRadius: '0.65rem',
                                                  background: 'var(--primary-glow)',
                                                  border: '1px solid var(--border-light)',
                                                  display: 'flex',
                                                  alignItems: 'center',
                                                  justifyContent: 'center',
                                                  color: 'var(--primary)',
                                                  flexShrink: 0
                                                }}>
                                                  <Smartphone size={20} style={{ color: 'var(--primary)' }} />
                                                </div>
                                                <div style={{ flex: 1 }}>
                                                  <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Sesi dan Perangkat</h4>
                                                  <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0' }}>
                                                    Kelola sesi browser aktif &amp; cabut akses perangkat
                                                  </p>
                                                </div>
                                                <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                                              </div>

                                              {/* 3. Riwayat Log dan Audit */}
                                              <div
                                                className="glass-panel"
                                                role="button"
                                                tabIndex={0}
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter' || e.key === ' ') {
                                                    e.preventDefault();
                                                    const slug = getStoreSlug();
                                                    setActivityCategory('all');
                                                    setActivitySearch('');
                                                    setActivitySearchInput('');
                                                    setActivityPage(1);
                                                    setMobileAccountSubTab('audit_logs');
                                                    if (slug) window.history.pushState({}, '', `/${slug}/admin/settings/account/audit-logs`);
                                                  }
                                                }}
                                                onClick={() => {
                                                  const slug = getStoreSlug();
                                                  setActivityCategory('all');
                                                  setActivitySearch('');
                                                  setActivitySearchInput('');
                                                  setActivityPage(1);
                                                  setMobileAccountSubTab('audit_logs');
                                                  if (slug) window.history.pushState({}, '', `/${slug}/admin/settings/account/audit-logs`);
                                                }}
                                                style={{
                                                  padding: '1rem 1.15rem',
                                                  borderRadius: '0.75rem',
                                                  cursor: 'pointer',
                                                  display: 'flex',
                                                  gap: '1rem',
                                                  alignItems: 'center',
                                                  border: '1px solid var(--border-light)',
                                                  background: 'var(--card-bg-gradient, var(--bg-card))',
                                                  transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease'
                                                }}
                                              >
                                                <div style={{
                                                  width: '40px',
                                                  height: '40px',
                                                  borderRadius: '0.65rem',
                                                  background: 'var(--primary-glow)',
                                                  border: '1px solid var(--border-light)',
                                                  display: 'flex',
                                                  alignItems: 'center',
                                                  justifyContent: 'center',
                                                  color: 'var(--primary)',
                                                  flexShrink: 0
                                                }}>
                                                  <History size={20} style={{ color: 'var(--primary)' }} />
                                                </div>
                                                <div style={{ flex: 1 }}>
                                                  <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Riwayat Log dan Audit</h4>
                                                  <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0' }}>
                                                    Lacak aktivitas keamanan, riwayat login, &amp; data katalog
                                                  </p>
                                                </div>
                                                <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                                              </div>

                                              {/* 4. Penutupan Akun & Katalog */}
                                              <div
                                                className="glass-panel"
                                                role="button"
                                                tabIndex={0}
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter' || e.key === ' ') {
                                                    e.preventDefault();
                                                    const slug = getStoreSlug();
                                                    setMobileAccountSubTab('danger');
                                                    if (slug) window.history.pushState({}, '', `/${slug}/admin/settings/account/danger`);
                                                  }
                                                }}
                                                onClick={() => {
                                                  const slug = getStoreSlug();
                                                  setMobileAccountSubTab('danger');
                                                  if (slug) window.history.pushState({}, '', `/${slug}/admin/settings/account/danger`);
                                                }}
                                                style={{
                                                  padding: '1rem 1.15rem',
                                                  borderRadius: '0.75rem',
                                                  cursor: 'pointer',
                                                  display: 'flex',
                                                  gap: '1rem',
                                                  alignItems: 'center',
                                                  border: '1px solid var(--border-light)',
                                                  backgroundColor: 'var(--card-bg-gradient, var(--bg-card))',
                                                  transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease'
                                                }}
                                              >
                                                <div style={{
                                                  width: '40px',
                                                  height: '40px',
                                                  borderRadius: '0.65rem',
                                                  background: 'var(--btn-secondary-bg, rgba(255,255,255,0.05))',
                                                  border: '1px solid var(--border-light)',
                                                  display: 'flex',
                                                  alignItems: 'center',
                                                  justifyContent: 'center',
                                                  color: 'var(--text-secondary)',
                                                  flexShrink: 0
                                                }}>
                                                  <FolderMinus size={18} />
                                                </div>
                                                <div style={{ flex: 1 }}>
                                                  <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Penutupan Akun &amp; Katalog</h4>
                                                  <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0' }}>
                                                    Hapus profil katalog aktif atau tutup akun pengguna
                                                  </p>
                                                </div>
                                                <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                                              </div>
                                            </div>
                                          ) : (
                                            /* Sub-views without redundant top tab switcher */
                                            <div key={`mobile-account-sub-${mobileAccountSubTab}`} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                              {/* Active Sub-tab View */}
                                              {mobileAccountSubTab === 'profile' && (
                                                <div className="animate-fade-in">
                                                  {renderMobileUserProfileContent()}
                                                </div>
                                              )}

                                              {mobileAccountSubTab === 'devices' && (
                                                <div className="animate-fade-in">
                                                  <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat...</div>}><MFASettingsView
                                            token={token || ''}
                                            apiBase={API_BASE}
                                            showToast={(type, msg) => showToast(msg, type)}
                                            onTokenUpdate={(_nextTok) => {
                                              markClientSessionActive();
                                              setToken(COOKIE_SESSION_MARKER);
                                            }}
                                          /></React.Suspense>
                                                  <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat...</div>}><ConnectedDevicesView
                                                    token={token || ''}
                                                    apiBase={API_BASE}
                                                    onLogoutCurrent={handleLogout}
                                                    showToast={(type, msg) => showToast(msg, type)}
                                                  /></React.Suspense>
                                                </div>
                                              )}

                                              {mobileAccountSubTab === 'audit_logs' && (
                                                <div className="animate-fade-in">
                                                  {renderMobileAuditLogsContent()}
                                                </div>
                                              )}

                                              {mobileAccountSubTab === 'danger' && (
                                                <div className="animate-fade-in">
                                                  <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat...</div>}><DangerZoneSettingsView
                                                    currentStore={
                                                      storeSlug
                                                        ? (userStores && userStores.find((s: any) => s.slug?.toLowerCase() === storeSlug.toLowerCase())) ||
                                                          (settings ? { id: (settings as any).id || (settings as any).store_id || 0, slug: storeSlug, store_title: (settings as any).store_title } : null)
                                                        : (userStores && userStores[0]) || null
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
                                                    showToast={(type, msg) => showToast(msg, type)}
                                                    onExportCatalog={handleExportCatalog}
                                                  /></React.Suspense>
                                                </div>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}

                              {adminSubTab === 'profile' && (
                                /* TAB: ADMIN PROFILE (MOBILE) */
                                <div style={{ paddingTop: '0.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                  {renderMobileUserProfileContent()}
                                </div>
                              )}

                              {adminSubTab === 'audit_logs' && (
                                /* TAB: RIWAYAT & LOG AUDIT (MOBILE) */
                                <div style={{ paddingTop: '0.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                  {renderMobileAuditLogsContent()}
                                </div>
                              )}

                              {adminSubTab === 'policies' && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingTop: '0.25rem' }}>
                                  <ErrorBoundary sectionName="Kebijakan Platform">
                                    <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat...</div>}><MobilePoliciesView
                                      onOpenHelpdesk={() => {
                                        setAdminSubTab('help');
                                        const slug = getStoreSlug();
                                        if (slug) window.history.pushState({}, '', `/${slug}/admin/help`);
                                      }}
                                    /></React.Suspense>
                                  </ErrorBoundary>
                                </div>
                              )}
    </>
  );
};

export default MobileMerchantSettingsView;
