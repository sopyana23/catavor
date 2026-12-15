import React from 'react';
import { CatalogFieldError } from '../../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../../shared/catalog/catalogFieldValidationStyles';
import { deriveAutoStoreSlug } from '../../../../shared/validation/commonFormValidation';
import { extractReusableStoreWhatsApp } from '../../../../shared/whatsapp/quickStoreWhatsApp';
import { StoreWhatsAppField } from '../../../../shared/whatsapp/StoreWhatsAppField';
import { TabletCustomSelect } from '../../components/TabletCustomSelect';
import { AlertCircle, Edit3, FileCode, FileSpreadsheet, HardDriveDownload, Info, Plus, Save, Store as StoreIcon, Trash2, X } from 'lucide-react';

const GatewayActivationSuccessModal = React.lazy(() => import('../../../../shared/finance/GatewayCheckoutExperience').then(m => ({ default: m.GatewayActivationSuccessModal })));
const GatewayOrderTerminalModal = React.lazy(() => import('../../../../shared/finance/GatewayCheckoutExperience').then(m => ({ default: m.GatewayOrderTerminalModal })));
const MFAChallengeView = React.lazy(() => import('../../components/MFAChallengeView').then(m => ({ default: m.MFAChallengeView })));
import { getStoreChooserAdminTheme } from '../../../../shared/theme/storeChooserTheme';
import { PUBLIC_PALETTES } from '../../../../shared/theme/storefrontThemeStudio';
const StoreChooserModal = React.lazy(() => import('../../components/StoreChooserModal').then(m => ({ default: m.StoreChooserModal })));
const TabletSubscriptionModal = React.lazy(() => import('../../components/TabletSubscriptionModal').then(m => ({ default: m.TabletSubscriptionModal })));

export interface TabletMerchantOverlayModalsProps {
  adminDataTheme?: 'admin-light' | 'admin-dark';
  confirmDeleteProduct: any;
  createStoreError: any;
  createStoreFieldErrors: any;
  createStoreForm: any;
  createStoreLoading: any;
  createStoreSlugChecking: any;
  createStoreSlugStatus: any;
  currentUser: any;
  deleteMasterModalData: any;
  executeDeleteProduct: any;
  fetchQuota: any;
  fetchSubscriptionOrders: any;
  gatewayActivationSuccess: any;
  gatewayOrderTerminal: any;
  handleCloseCreateStoreModal: () => void;
  handleCloseStoreChooserModal: any;
  handleConfirmDeleteMasterOption: any;
  handleCreateStoreSubmit: any;
  handleExportCatalog: any;
  handleOpenCreateStoreFromChooser: () => void;
  handleRenameMasterOption: any;
  handleSwitchStore: any;
  isDeletingProduct: any;
  isExportingCatalog: any;
  isFirstTimeLogin?: boolean;
  isSubModalOpen: any;
  mfaStepUpAction: any;
  onLogout: any;
  onUnauthorized: any;
  quota: any;
  renameMasterModalData: any;
  saving: any;
  setActiveTab: any;
  setConfirmDeleteProduct: any;
  setCreateStoreError: any;
  setCreateStoreFieldErrors: any;
  setCreateStoreForm: any;
  setDeleteMasterModalData: any;
  setGatewayActivationSuccess: any;
  setGatewayOrderTerminal: any;
  setIsSubModalOpen: any;
  setMfaStepUpAction: any;
  setRenameMasterModalData: any;
  setShowCreateStoreModal: any;
  setShowExportModal: any;
  setShowStoreChooserModal: any;
  showCreateStoreModal: any;
  showExportModal: any;
  showStoreChooserModal: any;
  showToast: any;
  storeChooserComplianceAlert?: any;
  storeSettings: any;
  storeSlug: any;
  switchingSlug: any;
  token: any;
  userStores: any;
  isUserStoresLoading?: boolean;
  bannedStores?: any[];
  canCreateStore?: boolean;
}

export const TabletMerchantOverlayModals: React.FC<TabletMerchantOverlayModalsProps> = ({
  adminDataTheme = 'admin-light',
  bannedStores = [],
  canCreateStore = true,
  confirmDeleteProduct,
  createStoreError,
  createStoreFieldErrors,
  createStoreForm,
  createStoreLoading,
  createStoreSlugChecking,
  createStoreSlugStatus,
  currentUser,
  deleteMasterModalData,
  executeDeleteProduct,
  fetchQuota,
  fetchSubscriptionOrders,
  gatewayActivationSuccess,
  gatewayOrderTerminal,
  handleCloseCreateStoreModal,
  handleCloseStoreChooserModal,
  handleConfirmDeleteMasterOption,
  handleCreateStoreSubmit,
  handleExportCatalog,
  handleOpenCreateStoreFromChooser,
  handleRenameMasterOption,
  handleSwitchStore,
  isDeletingProduct,
  isExportingCatalog,
  isFirstTimeLogin,
  isSubModalOpen,
  mfaStepUpAction,
  onLogout,
  onUnauthorized,
  quota,
  renameMasterModalData,
  saving,
  setActiveTab,
  setConfirmDeleteProduct,
  setCreateStoreFieldErrors,
  setCreateStoreForm,
  setDeleteMasterModalData,
  setGatewayActivationSuccess,
  setGatewayOrderTerminal,
  setIsSubModalOpen,
  setMfaStepUpAction,
  setRenameMasterModalData,
  setShowExportModal,
  showCreateStoreModal,
  showExportModal,
  showStoreChooserModal,
  showToast,
  storeChooserComplianceAlert,
  storeSettings,
  storeSlug,
  switchingSlug,
  token,
  userStores,
  isUserStoresLoading = false,
}) => {
  return (
    <>
      {renameMasterModalData && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ubah nama kategori master"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            backgroundColor: 'rgba(0, 0, 0, 0.7)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
            animation: 'fadeIn 0.18s ease'
          }}
          onClick={() => setRenameMasterModalData(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '480px',
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1rem',
              border: '1px solid var(--border-light)',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              animation: 'scaleUp 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            {/* Modal Header */}
            <div style={{
              padding: '1.25rem 1.5rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '0.5rem',
                  backgroundColor: 'var(--primary-glow)',
                  color: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <Edit3 size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    Ubah Nama Kategori
                  </h3>
                  {renameMasterModalData.fieldLabel && (
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {renameMasterModalData.fieldLabel}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRenameMasterModalData(null)}
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'transparent',
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
                  Nama Kategori Saat Ini:
                </label>
                <div style={{
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.55rem',
                  overflowWrap: 'anywhere', backgroundColor: 'var(--bg-deep)',
                  border: '1px solid var(--border-light)',
                  color: 'var(--text-secondary)',
                  fontSize: '0.88rem',
                  fontWeight: 600
                }}>
                  {renameMasterModalData.oldValue}
                </div>
              </div>

              <div>
                <label htmlFor="tablet-rename-master-input" style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
                  Nama Baru Kategori *
                </label>
                <input
                  type="text"
                  id="tablet-rename-master-input" aria-label="Nama baru kategori"
                  placeholder="Masukkan nama baru kategori..."
                  value={renameMasterModalData.newValue}
                  onChange={(e) => setRenameMasterModalData({ ...renameMasterModalData, newValue: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (renameMasterModalData.newValue.trim() && !saving) {
                        handleRenameMasterOption(
                          renameMasterModalData.oldValue,
                          renameMasterModalData.newValue,
                          renameMasterModalData.productType
                        );
                      }
                    }
                  }}
                  autoFocus
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.55rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--text-muted)',
                    color: 'var(--text-primary)',
                    fontSize: '0.9rem',
                    outlineColor: 'var(--primary)'
                  }}
                />
              </div>

              {/* Informative Synchronize Note */}
              <div style={{
                padding: '0.75rem 0.95rem',
                borderRadius: '0.65rem',
                backgroundColor: 'var(--primary-soft)',
                border: '1px solid var(--btn-secondary-border)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.65rem'
              }}>
                <Info size={16} color="var(--primary-strong)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  Perubahan nama kategori ini akan otomatis disinkronkan ke seluruh item katalog yang menggunakan kategori ini secara aman.
                </span>
              </div>
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '1rem 1.5rem',
              borderTop: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '0.75rem',
              backgroundColor: 'var(--bg-deep)'
            }}>
              <button
                type="button"
                onClick={() => setRenameMasterModalData(null)}
                style={{
                  minHeight: '44px',
                  padding: '0 1.25rem',
                  borderRadius: '0.55rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-secondary)',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving || !renameMasterModalData.newValue.trim() || renameMasterModalData.newValue.trim() === renameMasterModalData.oldValue}
                onClick={() => handleRenameMasterOption(
                  renameMasterModalData.oldValue,
                  renameMasterModalData.newValue,
                  renameMasterModalData.productType
                )}
                style={{
                  minHeight: '44px',
                  padding: '0 1.5rem',
                  borderRadius: '0.55rem',
                  border: 'none',
                  backgroundColor: 'var(--primary)',
                  color: 'var(--on-primary)',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: (saving || !renameMasterModalData.newValue.trim() || renameMasterModalData.newValue.trim() === renameMasterModalData.oldValue) ? 'not-allowed' : 'pointer',
                  opacity: (saving || !renameMasterModalData.newValue.trim() || renameMasterModalData.newValue.trim() === renameMasterModalData.oldValue) ? 0.6 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                <Save size={15} />
                <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {deleteMasterModalData && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tablet-delete-master-title"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            backgroundColor: 'rgba(0, 0, 0, 0.7)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
            animation: 'fadeIn 0.18s ease'
          }}
          onClick={() => setDeleteMasterModalData(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '500px',
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1rem',
              border: '1px solid var(--border-light)',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              animation: 'scaleUp 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            {/* Modal Header */}
            <div style={{
              padding: '1.25rem 1.5rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '0.5rem',
                  backgroundColor: 'rgba(239, 68, 68, 0.12)',
                  color: 'var(--status-danger-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <Trash2 size={18} />
                </div>
                <div>
                  <h3 id="tablet-delete-master-title" style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--status-danger-text)' }}>
                    Konfirmasi Hapus Kategori
                  </h3>
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    Pengalihan Relasi Item Katalog Wajib Dilakukan
                  </span>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup konfirmasi hapus kategori"
                onClick={() => setDeleteMasterModalData(null)}
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'transparent',
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.86rem', lineHeight: 1.5 }}>
                Anda akan menghapus kategori <strong style={{ color: 'var(--text-primary)' }}>"{deleteMasterModalData.value}"</strong>. 
                Seluruh item katalog yang saat ini menggunakan kategori ini akan dialihkan ke kategori pengganti di bawah ini.
              </p>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.45rem' }}>
                  Pilih Kategori Pengganti *
                </label>
                <TabletCustomSelect
                  value={deleteMasterModalData.selectedReplacement}
                  onChange={(val) => setDeleteMasterModalData({
                    ...deleteMasterModalData,
                    selectedReplacement: val
                  })}
                  options={deleteMasterModalData.replacementOptions.map((opt: any) => ({
                    value: opt,
                    label: opt
                  }))}
                  placeholder="Pilih Kategori Pengganti..."
                  triggerStyle={{ minHeight: '44px', fontSize: '0.88rem' }}
                />
              </div>

              {/* Informative Note */}
              <div style={{
                padding: '0.75rem 0.95rem',
                borderRadius: '0.65rem',
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.2)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.65rem'
              }}>
                <AlertCircle size={16} color="var(--status-danger-text)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  Tindakan ini tidak dapat dibatalkan. Kategori lama akan dihapus permanen dari daftar etalase toko Anda.
                </span>
              </div>
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '1rem 1.5rem',
              borderTop: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '0.75rem',
              backgroundColor: 'var(--bg-deep)'
            }}>
              <button
                type="button"
                onClick={() => setDeleteMasterModalData(null)}
                style={{
                  minHeight: '44px',
                  padding: '0 1.25rem',
                  borderRadius: '0.55rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-secondary)',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving || !deleteMasterModalData.selectedReplacement}
                onClick={handleConfirmDeleteMasterOption}
                style={{
                  minHeight: '44px',
                  padding: '0 1.5rem',
                  borderRadius: '0.55rem',
                  border: 'none',
                  backgroundColor: '#b91c1c',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: (saving || !deleteMasterModalData.selectedReplacement) ? 'not-allowed' : 'pointer',
                  opacity: (saving || !deleteMasterModalData.selectedReplacement) ? 0.6 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                <Trash2 size={15} />
                <span>{saving ? 'Menghapus...' : 'Hapus & Alihkan'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {Boolean(isSubModalOpen) && (
<React.Suspense fallback={null}>
<TabletSubscriptionModal
        isOpen={Boolean(isSubModalOpen)}
        initialPlan={isSubModalOpen === 'pro_business' ? isSubModalOpen : undefined}
        onClose={() => setIsSubModalOpen(false)}
        token={token}
        storeSlug={storeSlug}
        currentQuota={quota}
        onViewOrders={() => setActiveTab('subscription')}
        onOpenHelp={() => {
          setActiveTab('help');
          if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/help`);
        }}
        onSuccessUpgrade={() => {
          fetchQuota(true);
          fetchSubscriptionOrders();
        }}
        showToast={showToast}
        onLogout={onLogout}
        onUnauthorized={onUnauthorized}
      />
</React.Suspense>
)}
      {Boolean(showStoreChooserModal) && (
<React.Suspense fallback={null}>
<StoreChooserModal
        isOpen={Boolean(showStoreChooserModal)}
        onClose={handleCloseStoreChooserModal}
        user={currentUser}
        stores={userStores}
        activeSlug={storeChooserComplianceAlert ? null : (storeSlug || null)}
        complianceAlert={storeChooserComplianceAlert}
        isFirstTimeLogin={Boolean(isFirstTimeLogin)}
        onSelectStore={handleSwitchStore}
        onCreateNewStore={handleOpenCreateStoreFromChooser}
        onLogout={onLogout}
        switchingSlug={switchingSlug}
        activeTheme={adminDataTheme}
        loading={Boolean(isUserStoresLoading)}
        bannedStores={bannedStores}
        canCreateStore={canCreateStore}
      />
</React.Suspense>
)}
      {showCreateStoreModal && (() => {
        const createAdminTheme = getStoreChooserAdminTheme(adminDataTheme);
        return (
        <div
          data-theme={createAdminTheme.themeId}
          data-create-store-theme={createAdminTheme.themeId}
          style={{
            ...(createAdminTheme.cssVars as React.CSSProperties),
            position: 'fixed',
            inset: 0,
            backgroundColor: createAdminTheme.isLight ? 'rgba(15, 23, 42, 0.52)' : 'rgba(5, 10, 24, 0.78)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            fontFamily: createAdminTheme.fontFamily,
            zIndex: 100005,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
          onClick={() => handleCloseCreateStoreModal()}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tablet-create-store-title"
            style={{
              width: '100%',
              maxWidth: '520px',
              maxHeight: '90vh',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              borderRadius: '1.15rem',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{
              padding: '1.15rem 1.5rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              backgroundColor: 'var(--bg-deep)',
              flexShrink: 0
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '10px',
                  backgroundColor: createAdminTheme.userCardBg,
                  color: 'var(--primary-strong, var(--primary))',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <StoreIcon size={20} />
                </div>
                <div>
                  <h3 id="tablet-create-store-title" style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    Buat Profil Katalog Baru
                  </h3>
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    Tambahkan etalase bisnis baru di bawah akun Anda
                  </span>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup dialog buat profil katalog"
                disabled={createStoreLoading}
                onClick={() => handleCloseCreateStoreModal()}
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: createStoreLoading ? 'not-allowed' : 'pointer',
                  opacity: createStoreLoading ? 0.5 : 1,
                  flexShrink: 0
                }}
              >
                <X size={18} />
              </button>
            </div>

            <form id="tablet-create-store-form" noValidate onSubmit={handleCreateStoreSubmit} style={{ flex: 1, minHeight: 0, padding: '1.35rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', overflowY: 'auto', overscrollBehavior: 'contain' }}>
              {createStoreError && (
                <div
                  role="alert"
                  aria-live="assertive"
                  style={{
                    padding: '0.75rem 0.9rem',
                    borderRadius: '0.6rem',
                    backgroundColor: 'rgba(239, 68, 68, 0.12)',
                    border: '1px solid rgba(239, 68, 68, 0.35)',
                    color: 'var(--status-danger-text, var(--status-closed-text, #991b1b))',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <AlertCircle size={16} style={{ flexShrink: 0 }} />
                  <span>{createStoreError}</span>
                </div>
              )}

              <div data-field-key="create_store_store_name">
                <label htmlFor="tablet-create-store-name" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
                  Nama Katalog / Toko *
                </label>
                <input
                  id="tablet-create-store-name"
                  type="text"
                  aria-invalid={Boolean(createStoreFieldErrors.store_name)}
                  value={createStoreForm.store_name}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setCreateStoreForm((prev: any) => {
                      const prevAuto = deriveAutoStoreSlug(prev.store_name || '');
                      const shouldAutoUpdateSlug = !prev.store_slug || prev.store_slug === prevAuto;
                      const nextSlug = shouldAutoUpdateSlug ? deriveAutoStoreSlug(nextName) : prev.store_slug;
                      return { ...prev, store_name: nextName, store_slug: nextSlug };
                    });
                    if (createStoreFieldErrors.store_name || createStoreFieldErrors.store_slug) {
                      setCreateStoreFieldErrors((prev: any) => ({ ...prev, store_name: undefined, store_slug: undefined }));
                    }
                  }}
                  placeholder="Contoh: Catavor Heritage Nursery"
                  disabled={createStoreLoading}
                  style={{
                    width: '100%',
                    minHeight: '46px',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.6rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)',
                    fontSize: '0.88rem',
                    boxSizing: 'border-box',
                    ...catalogInvalidInputStyle(createStoreFieldErrors.store_name)
                  }}
                />
                <CatalogFieldError message={createStoreFieldErrors.store_name} />
              </div>

              <div data-field-key="create_store_store_slug">
                <label htmlFor="tablet-create-store-slug" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
                  Link Username Katalog (Slug) *
                </label>
                <input
                  id="tablet-create-store-slug"
                  type="text"
                  aria-invalid={Boolean(createStoreFieldErrors.store_slug)}
                  value={createStoreForm.store_slug}
                  onChange={(e) => {
                    setCreateStoreForm((prev: any) => ({ ...prev, store_slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') }));
                    if (createStoreFieldErrors.store_slug) setCreateStoreFieldErrors((prev: any) => ({ ...prev, store_slug: undefined }));
                  }}
                  placeholder="contoh: nursery-jakarta"
                  disabled={createStoreLoading}
                  style={{
                    width: '100%',
                    minHeight: '46px',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.6rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)',
                    fontSize: '0.88rem',
                    boxSizing: 'border-box',
                    ...catalogInvalidInputStyle(createStoreFieldErrors.store_slug)
                  }}
                />
                <CatalogFieldError message={createStoreFieldErrors.store_slug} />
                {createStoreSlugChecking && (
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.25rem' }}>
                    Memeriksa ketersediaan username...
                  </span>
                )}
                {!createStoreSlugChecking && createStoreSlugStatus && (
                  <span style={{
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    color: createStoreSlugStatus.available
                      ? 'var(--status-success-text, var(--status-open-text, #065f46))'
                      : 'var(--status-danger-text, var(--status-closed-text, #991b1b))',
                    display: 'block',
                    marginTop: '0.25rem'
                  }}>
                    {createStoreSlugStatus.message}
                  </span>
                )}
              </div>

              <div>
                <label htmlFor="tablet-create-store-slogan" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
                  Slogan Katalog (Opsional)
                </label>
                <input
                  id="tablet-create-store-slogan"
                  type="text"
                  value={createStoreForm.store_slogan || ''}
                  onChange={(e: any) => setCreateStoreForm((prev: any) => ({ ...prev, store_slogan: e.target.value }))}
                  placeholder="Contoh: Koleksi produk pilihan dan layanan terpercaya"
                  disabled={createStoreLoading}
                  style={{
                    width: '100%',
                    minHeight: '46px',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.6rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)',
                    fontSize: '0.88rem',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <StoreWhatsAppField
                id="tablet-create-store-whatsapp"
                dataFieldKey="create_store_whatsapp_number"
                surface="themed"
                value={createStoreForm.whatsapp_number || ''}
                onChange={(nextVal) => {
                  setCreateStoreForm((prev: any) => ({ ...prev, whatsapp_number: nextVal }));
                  if (createStoreFieldErrors.whatsapp_number) {
                    setCreateStoreFieldErrors((prev: any) => ({ ...prev, whatsapp_number: undefined }));
                  }
                }}
                error={createStoreFieldErrors.whatsapp_number}
                disabled={createStoreLoading}
                enterKeyHint="done"
                reuseSuggestion={extractReusableStoreWhatsApp(userStores, storeSlug, storeSettings?.whatsapp_number)}
              />

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.45rem', color: 'var(--text-primary)' }}>
                  Tema Visual Etalase
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.45rem' }}>
                  {PUBLIC_PALETTES.map((th) => {
                    const active = (createStoreForm.store_theme || 'navy') === th.id;
                    const edge = th.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)';
                    return (
                      <button
                        key={th.id}
                        type="button"
                        aria-pressed={active}
                        disabled={createStoreLoading}
                        onClick={() => setCreateStoreForm((prev: any) => ({ ...prev, store_theme: th.id }))}
                        style={{
                          minHeight: '44px',
                          padding: '0.48rem 0.65rem',
                          borderRadius: '0.55rem',
                          border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: active ? 'var(--primary-glow)' : 'var(--bg-deep)',
                          color: 'var(--text-primary)',
                          fontSize: '0.74rem',
                          fontWeight: active ? 700 : 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'flex-start',
                          gap: '0.45rem',
                          cursor: createStoreLoading ? 'not-allowed' : 'pointer'
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', padding: '2px 3px', borderRadius: '5px', backgroundColor: th.bgDeep, border: `1px solid ${edge}`, flexShrink: 0 }}>
                          <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: th.bgCard, border: `1px solid ${edge}` }} />
                          <span style={{ width: '9px', height: '9px', borderRadius: '9999px', backgroundColor: th.primary }} />
                        </span>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{th.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </form>

            <div style={{
              padding: '0.95rem 1.5rem',
              borderTop: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-deep)',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.75rem',
              flexShrink: 0
            }}>
              <button
                type="button"
                onClick={() => handleCloseCreateStoreModal()}
                disabled={createStoreLoading}
                style={{
                  minHeight: '44px',
                  padding: '0.65rem 1.25rem',
                  borderRadius: '0.6rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-primary)',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: createStoreLoading ? 'not-allowed' : 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="submit"
                form="tablet-create-store-form"
                disabled={createStoreLoading || createStoreSlugChecking || (createStoreSlugStatus !== null && !createStoreSlugStatus.available)}
                style={{
                  minHeight: '44px',
                  padding: '0.65rem 1.35rem',
                  borderRadius: '0.6rem',
                  border: 'none',
                  backgroundColor: 'var(--primary)',
                  color: 'var(--on-primary)',
                  fontSize: '0.85rem',
                  fontWeight: 800,
                  cursor: createStoreLoading || createStoreSlugChecking || (createStoreSlugStatus !== null && !createStoreSlugStatus.available) ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                <Plus size={16} />
                <span>{createStoreLoading ? 'Membuat...' : 'Buat Katalog'}</span>
              </button>
            </div>
          </div>
        </div>
        );
      })()}
      {showExportModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
          onClick={() => setShowExportModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tablet-export-modal-title"
            style={{
              width: '100%',
              maxWidth: '520px',
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1rem',
              border: '1px solid var(--border-light)',
              boxShadow: 'var(--shadow-premium, 0 20px 40px rgba(0, 0, 0, 0.35))',
              overflow: 'hidden'
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div style={{
              padding: '1.25rem 1.5rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'var(--bg-card)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '9px',
                  backgroundColor: 'var(--primary-glow)',
                  color: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <HardDriveDownload size={19} />
                </div>
                <div>
                  <h3 id="tablet-export-modal-title" style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    Ekspor Data Item Katalog
                  </h3>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    Pilih format berkas untuk mengunduh daftar item dan inventaris katalog Anda.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                style={{
                  background: 'var(--bg-deep)',
                  border: '1px solid var(--border-light)',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  padding: '0.4rem',
                  display: 'flex',
                  borderRadius: '8px',
                  transition: 'all 0.15s ease'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', backgroundColor: 'var(--bg-card)' }}>
              {/* Option 1: CSV */}
              <div
                style={{
                  padding: '1.1rem 1.25rem',
                  borderRadius: '0.85rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  transition: 'all 0.15s ease'
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
                    <div style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '6px',
                      backgroundColor: 'rgba(16, 185, 129, 0.14)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <FileSpreadsheet size={15} style={{ color: 'var(--status-success-text)' }} />
                    </div>
                    <span style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      Format CSV (Microsoft Excel)
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    Tabel data item terstruktur (ID, nama, tipe, kategori, harga, stok, dan spesifikasi). Dilengkapi UTF-8 BOM untuk Excel &amp; Google Sheets.
                  </p>
                </div>
                <button
                  type="button"
                  id="btn-tablet-export-csv"
                  disabled={isExportingCatalog}
                  onClick={() => handleExportCatalog('csv')}
                  style={{
                    minHeight: '44px',
                    padding: '0.55rem 1.15rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--primary)',
                    color: 'var(--on-primary)',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    cursor: isExportingCatalog ? 'not-allowed' : 'pointer',
                    opacity: isExportingCatalog ? 0.7 : 1,
                    flexShrink: 0,
                    boxShadow: '0 4px 12px var(--primary-glow)'
                  }}
                >
                  <FileSpreadsheet size={15} />
                  <span>Unduh CSV</span>
                </button>
              </div>

              {/* Option 2: JSON */}
              <div
                style={{
                  padding: '1.1rem 1.25rem',
                  borderRadius: '0.85rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  transition: 'all 0.15s ease'
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
                    <div style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '6px',
                      backgroundColor: 'var(--primary-glow)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <FileCode size={15} style={{ color: 'var(--primary)' }} />
                    </div>
                    <span style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      Format JSON (Data Item Katalog)
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    Salinan digital teknis berisi data item katalog, varian harga, galeri foto, dan atribut spesifikasi domain untuk kebutuhan portabilitas &amp; arsip.
                  </p>
                </div>
                <button
                  type="button"
                  id="btn-tablet-export-json"
                  disabled={isExportingCatalog}
                  onClick={() => handleExportCatalog('json')}
                  style={{
                    minHeight: '44px',
                    padding: '0.55rem 1.15rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--primary)',
                    color: 'var(--on-primary)',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    cursor: isExportingCatalog ? 'not-allowed' : 'pointer',
                    opacity: isExportingCatalog ? 0.7 : 1,
                    flexShrink: 0,
                    boxShadow: '0 4px 12px var(--primary-glow)'
                  }}
                >
                  <FileCode size={15} />
                  <span>Unduh JSON</span>
                </button>
              </div>
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '0.85rem 1.5rem',
              borderTop: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              backgroundColor: 'var(--bg-deep)'
            }}>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                style={{
                  minHeight: '40px',
                  padding: '0 1.25rem',
                  borderRadius: '0.55rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-primary)',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
      {mfaStepUpAction && (
        <React.Suspense fallback={null}>
          <MFAChallengeView
          email={mfaStepUpAction.email}
          apiBase="/api"
          title="Konfirmasi Perubahan Kredensial"
          subtitle="Akun Anda dilindungi MFA. Masukkan kode 6 digit authenticator atau kode cadangan untuk menyimpan kata sandi baru."
          submitLabel="Konfirmasi & Simpan"
          cancelLabel="Batal"
          onCancel={() => setMfaStepUpAction(null)}
          onStepUpVerify={mfaStepUpAction.execute}
        />
        </React.Suspense>
      )}
      {confirmDeleteProduct && (
        <div
          onClick={() => {
            if (!isDeletingProduct) setConfirmDeleteProduct(null);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            zIndex: 10050,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tablet-delete-product-title"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '460px',
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1rem',
              border: '1px solid var(--border-light)',
              boxShadow: 'var(--shadow-premium, 0 20px 40px rgba(0,0,0,0.35))',
              overflow: 'hidden'
            }}
          >
            <div style={{
              padding: '1.15rem 1.35rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(239, 68, 68, 0.14)',
                  color: 'var(--status-danger-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <Trash2 size={19} />
                </div>
                <h3 id="tablet-delete-product-title" style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  Hapus Item Katalog?
                </h3>
              </div>
              <button
                type="button"
                disabled={isDeletingProduct}
                onClick={() => setConfirmDeleteProduct(null)}
                aria-label="Tutup dialog konfirmasi hapus"
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)',
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: isDeletingProduct ? 'not-allowed' : 'pointer'
                }}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: '1.25rem 1.35rem', fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              Anda akan menghapus permanen <strong style={{ color: 'var(--text-primary)' }}>"{confirmDeleteProduct.name || `#${confirmDeleteProduct.id}`}"</strong> beserta seluruh media foto terkait. Tindakan ini tidak dapat dibatalkan.
            </div>
            <div style={{
              padding: '0.95rem 1.35rem',
              borderTop: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-deep)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '0.65rem'
            }}>
              <button
                type="button"
                disabled={isDeletingProduct}
                onClick={() => setConfirmDeleteProduct(null)}
                style={{
                  minHeight: '44px',
                  padding: '0 1.15rem',
                  borderRadius: '0.6rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-primary)',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: isDeletingProduct ? 'not-allowed' : 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeletingProduct}
                onClick={() => executeDeleteProduct(confirmDeleteProduct.id)}
                style={{
                  minHeight: '44px',
                  padding: '0 1.25rem',
                  borderRadius: '0.6rem',
                  border: 'none',
                  backgroundColor: '#b91c1c',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  cursor: isDeletingProduct ? 'not-allowed' : 'pointer',
                  opacity: isDeletingProduct ? 0.7 : 1
                }}
              >
                <Trash2 size={15} />
                <span>{isDeletingProduct ? 'Menghapus...' : 'Hapus Permanen'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {Boolean(gatewayActivationSuccess) && (
<React.Suspense fallback={null}>
<GatewayActivationSuccessModal
        data={gatewayActivationSuccess}
        device="tablet"
        onClose={() => setGatewayActivationSuccess(null)}
        onManageSubscription={() => setActiveTab('subscription')}
      />
</React.Suspense>
)}
      {Boolean(gatewayOrderTerminal) && (
<React.Suspense fallback={null}>
<GatewayOrderTerminalModal
        data={gatewayOrderTerminal}
        device="tablet"
        onClose={() => setGatewayOrderTerminal(null)}
        onRetryUpgrade={() => setActiveTab('subscription')}
      />
</React.Suspense>
)}
    </>
  );
};

export default TabletMerchantOverlayModals;
