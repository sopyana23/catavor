import { AlertTriangle, Download, ExternalLink, ShieldCheck, Edit3, Info, Sparkles, CheckCircle2, SlidersHorizontal, Check, Search, X, Store, Package, Share2, ChevronRight, LogOut, Archive, ShieldAlert, Layers, ArrowUpDown, Shield, Scale, MessageCircle, Plus, Save, Trash2, HardDriveDownload, FileSpreadsheet, FileCode, Loader2, Sun, Moon } from 'lucide-react';
import { isDarkThemeName } from '../../../../shared/theme/merchantAdminTheme';
import { buildPublicStorePath } from '../../../../shared/custom-domain/hostContext';
import { MobileSheetStack, MobileCustomSelect } from '../MobileCustomSelect';
import apiClient, { API_BASE } from '../../utils/apiClient';
import { checkUrlSecurity } from '../../utils/urlSecurity';
import { DEFAULT_PRODUCT_PLACEHOLDER, resolveActiveStoreSlug } from '../../utils/mobileAppConstants';
import { getClientSessionMarker } from '../../../../shared/auth/cookieSession';
import { FormattedText, ExternalLinkWarningModal } from '../FormattedText';
import { getCatalogReportReasons } from '../../../../shared/reporting/reportReasons';
import { MAX_REPORT_NOTES_LENGTH, MAX_REPORT_EMAIL_LENGTH, submitPublicReport } from '../../../../shared/reporting/submitReport';
import { CatalogFieldError } from '../../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../../shared/catalog/catalogFieldValidationStyles';
import { deriveAutoStoreSlug } from '../../../../shared/validation/commonFormValidation';
import { extractReusableStoreWhatsApp } from '../../../../shared/whatsapp/quickStoreWhatsApp';
import { StoreWhatsAppField } from '../../../../shared/whatsapp/StoreWhatsAppField';
import { GatewayActivationSuccessModal, GatewayOrderTerminalModal } from '../../../../shared/finance/GatewayCheckoutExperience';
import React from 'react';

const MobileImmersiveLightbox = React.lazy(() => import('../MobileImmersiveLightbox').then((m) => ({ default: m.MobileImmersiveLightbox })));
const DocumentPreviewModal = React.lazy(() => import('../DocumentPreviewModal').then((m) => ({ default: m.DocumentPreviewModal })));
const MFAChallengeView = React.lazy(() => import('../MFAChallengeView').then((m) => ({ default: m.MFAChallengeView })));
const MFAOnboardingModal = React.lazy(() => import('../MFAOnboardingModal').then((m) => ({ default: m.MFAOnboardingModal })));
import { getStoreChooserAdminTheme } from '../../../../shared/theme/storeChooserTheme';
import { PUBLIC_PALETTES } from '../../../../shared/theme/storefrontThemeStudio';
const StoreChooserSheet = React.lazy(() => import('../StoreChooserSheet').then((m) => ({ default: m.StoreChooserSheet })));
const MobileNotificationDeleteSheet = React.lazy(() => import('../MobileNotificationDeleteSheet').then((m) => ({ default: m.MobileNotificationDeleteSheet })));

export interface MobileOverlaySheetsProps {
  ctx: Record<string, any>;
}

export const MobileOverlaySheets: React.FC<MobileOverlaySheetsProps> = ({ ctx }) => {
  const {
    actionMenuData,
    activeLightboxImage,
    activeTab,
    adminActiveFilter,
    adminCategoryCounts,
    adminCategorySearch,
    adminClassFilter,
    adminProductTypeFilter,
    adminSheetDragY,
    adminSortBy,
    adminUser,
    archiveConfirmModal,
    attachmentLightbox,
    availableAdminCategories,
    availableCategories,
    availableProductTypes,
    catalogMetrics,
    categorySearch,
    checkAuthResponse,
    checkCreateStoreSlug,
    classFilter,
    closeAttachmentLightbox,
    closeQuickPolicySheet,
    closeSheetWithAnimation,
    closingSheet,
    createAdminSheetDragHandlers,
    createStoreError,
    createStoreFieldErrors,
    createStoreForm,
    createStoreLoading,
    createStoreSlugChecking,
    createStoreSlugStatus,
    crudDropdownPicker,
    crudLoading,
    deleteMasterModalData,
    docPreview,
    exportFormat,
    externalUrlWarning,
    faunaToDelete,
    faunas,
    filteredFaunas,
    finalizeLogin,
    formatPrice,
    gatewayActivationSuccess,
    gatewayOrderTerminal,
    getAuthHeaders,
    getCleanDomain,
    getStoreSlug,
    handleApplyPreset,
    handleClearReadNotifications,
    handleCloseDetailSheet,
    handleCloseStoreChooserModal,
    handleCreateStoreSubmit,
    handleDismissNotification,
    handleDownloadAttachmentImage,
    handleExportCatalog,
    handleFaunaDelete,
    handleLogout,
    handleMFAVerified,
    handleMobileConfirmDiscardAndExit,
    handleMobileConfirmSaveAndExit,
    handleRenameMasterOption,
    handleSafeExternalRedirect,
    handleShareItem,
    handleShareStore,
    handleSheetDragEnd,
    handleSheetDragMove,
    handleSheetDragStart,
    handleSwitchStore,
    handleToggleActiveStatus,
    isAdminSheetDragging,
    isClosingQuickPolicy,
    isDarkAdmin,
    isDetailActive,
    isExportingCatalog,
    isFirstTimeLogin,
    isHybridStore,
    isQuickPolicyDragging,
    isReservedStoreSlug,
    isSheetDragging,
    isStoreOwner,
    isSubmittingReport,
    lightboxIndex,
    loadData,
    masterCategoryContextTab,
    merchantAdminDataTheme,
    mfaChallenge,
    mfaSetupPending,
    mfaStepUpAction,
    toggleTheme,
    openArchiveConfirmModal,
    pendingNotifDelete,
    platformSettings,
    policies,
    presetModalData,
    productTypeCounts,
    productTypeFilter,
    publicCategoryCounts,
    quickPolicyDragY,
    quickPolicyDragYRef,
    quickPolicyTouchStartY: quickPolicyTouchStartYRef,
    renameMasterModalData,
    reportEmail,
    reportFormError,
    reportModalData,
    reportNotes,
    reportReason,
    resolveSafeRekberHref,
    selectedFauna,
    serverAdminTotal,
    serverPagination,
    setActionMenuData,
    setActiveLightboxImage,
    setActiveTab,
    setAdminActiveFilter,
    setAdminCategorySearch,
    setAdminClassFilter,
    setAdminProductTypeFilter,
    setAdminSheetDragY,
    setAdminSortBy,
    setAdminSubTab,
    setArchiveConfirmModal,
    setAttachmentLightbox,
    setCategorySearch,
    setClassFilter,
    setCreateStoreFieldErrors,
    setCreateStoreForm,
    setCrudLoading,
    setDeleteMasterModalData,
    setDocPreview,
    setExportFormat,
    setExternalUrlWarning,
    setFaunaToDelete,
    setGatewayActivationSuccess,
    setGatewayOrderTerminal,
    setIsQuickPolicyDragging,
    setIsSubmittingReport,
    setItemsPage,
    setLightboxIndex,
    setLoginError,
    setMfaChallenge,
    setMfaSetupPending,
    setMfaStepUpAction,
    setPendingNotifDelete,
    setPresetModalData,
    setQuickPolicyDragY,
    setRenameMasterModalData,
    setReportEmail,
    setReportFormError,
    setReportModalData,
    setReportNotes,
    setReportReason,
    setShowCategorySheet,
    setShowCreateStoreModal,
    setShowDiscardConfirmSheet,
    setShowLightbox,
    setShowSortSheet,
    setSortBy,
    settings,
    settingsForm,
    sheetDragY,
    showAdminFilterSheet,
    showCategorySheet,
    showCreateStoreModal,
    showDiscardConfirmSheet,
    showExportSheet,
    showFilterSheet,
    showLightbox,
    showPurchaseOptions,
    showQuickPolicyModal,
    showRekberExplainerModal,
    showSortSheet,
    showStoreSwitcherModal,
    showToast,
    sortBy,
    storeChooserComplianceAlert,
    storeQuota,
    storeSlug,
    supportAttachmentSrc,
    switchingStoreSlug,
    syncMasterOptionsFromStore,
    token,
    totalCatalogItemsCount,
    userStores,
  } = ctx;

  // Defensive fallbacks so partial/lightweight storefront shells never crash an overlay sheet
  const safeAvailableCategories: any[] = Array.isArray(availableCategories) ? availableCategories : [];
  const safePublicCategoryCounts: Record<string, number> = publicCategoryCounts || ctx.categoryCounts || {};
  const safeProductTypeCounts: Record<string, number> = productTypeCounts || {};
  const safePlatformSettings: Record<string, any> = platformSettings || {};
  const safeServerPagination = serverPagination || { totalItems: 0 };
  const safeFilteredFaunas: any[] = Array.isArray(filteredFaunas) ? filteredFaunas : [];
  const safeCategorySearch = typeof categorySearch === 'string' ? categorySearch : '';
  const safeGetCleanDomain =
    typeof getCleanDomain === 'function'
      ? getCleanDomain
      : (rawUrl?: string) => String(rawUrl || 'rekbersyariah.com').replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  const safeResolveRekberHref =
    typeof resolveSafeRekberHref === 'function'
      ? resolveSafeRekberHref
      : (rawUrl?: string) => {
          const sec = checkUrlSecurity(rawUrl || 'https://rekbersyariah.com');
          return sec.isSafe && sec.sanitizedUrl !== '#' ? sec.sanitizedUrl : 'https://rekbersyariah.com';
        };

  return (
    <>
{activeTab === 'admin' && !isDetailActive && faunaToDelete && (
            <div className="bottom-sheet-confirm-overlay" onClick={() => setFaunaToDelete(null)}>
              <div
                className="bottom-sheet-confirm"
                onClick={(e) => e.stopPropagation()}
                style={{
                  transform: `translateY(${adminSheetDragY < 0 ? adminSheetDragY * 0.16 : adminSheetDragY}px)`,
                  transition: isAdminSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              >
                <div
                  {...createAdminSheetDragHandlers(() => setFaunaToDelete(null))}
                  style={{ touchAction: 'none', paddingTop: '0.2rem', paddingBottom: '0.75rem', cursor: isAdminSheetDragging ? 'grabbing' : 'grab', userSelect: 'none' }}
                >
                  <div className="sheet-handle" style={{ marginTop: 0, marginBottom: '0.9rem' }}></div>
                  <div style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '50%',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 0.85rem auto',
                    border: '1px solid rgba(239, 68, 68, 0.2)'
                  }}>
                    <AlertTriangle size={24} style={{ color: '#f87171' }} />
                  </div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.5rem', color: 'var(--text-primary)', textAlign: 'center' }}>
                    Hapus Item Katalog?
                  </h3>
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '1.5rem', lineHeight: '1.45', textAlign: 'center' }}>
                  Apakah Anda yakin ingin menghapus item <strong>"{faunaToDelete.name}"</strong>? Tindakan ini tidak dapat dibatalkan.
                </p>

                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    data-back="true"
                    aria-label="Kembali"
                    className="btn-secondary"
                    onClick={() => setFaunaToDelete(null)}
                    style={{ flex: 1, minHeight: '44px', fontSize: '0.85rem', padding: '0.65rem', borderRadius: '0.55rem', cursor: 'pointer' }}
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ flex: 1, minHeight: '44px', backgroundColor: '#ef4444', borderColor: '#ef4444', color: '#fff', fontSize: '0.85rem', padding: '0.65rem', borderRadius: '0.55rem', fontWeight: 'bold', cursor: 'pointer' }}
                    onClick={async () => {
                      const deleted = await handleFaunaDelete(faunaToDelete.id)
                      if (deleted) {
                        handleCloseDetailSheet();
                        if (typeof window !== 'undefined' && window.location.search.includes('item=')) {
                          const url = new URL(window.location.href);
                          url.searchParams.delete('item');
                          window.history.replaceState({}, '', url.pathname + url.search);
                        }
                      }
                      setFaunaToDelete(null)
                    }}
                  >
                    Hapus
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* CUSTOM CONFIRMATION DIALOG FOR MASTER OPTION DELETION */}
          {activeTab === 'admin' && deleteMasterModalData && (
            <div className="bottom-sheet-confirm-overlay" onClick={() => setDeleteMasterModalData(null)}>
              <div
                className="bottom-sheet-confirm"
                onClick={(e) => e.stopPropagation()}
                style={{
                  overflow: 'hidden',
                  transform: `translateY(${adminSheetDragY < 0 ? adminSheetDragY * 0.16 : adminSheetDragY}px)`,
                  transition: isAdminSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              >
                <div
                  {...createAdminSheetDragHandlers(() => setDeleteMasterModalData(null))}
                  style={{ touchAction: 'none', paddingTop: '0.2rem', paddingBottom: '0.5rem', cursor: isAdminSheetDragging ? 'grabbing' : 'grab', userSelect: 'none' }}
                >
                  <div className="sheet-handle" style={{ marginTop: 0, marginBottom: '0.9rem' }}></div>
                  <h3 style={{ fontSize: '1.12rem', fontWeight: 800, marginBottom: '0.35rem', color: 'var(--danger)', textAlign: 'center' }}>
                    Konfirmasi Hapus
                  </h3>
                </div>
                <MobileSheetStack isDark={activeTab === 'admin' ? Boolean(isDarkAdmin) : isDarkThemeName(settings.store_theme)}>
                  <div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '1.15rem', lineHeight: '1.45', textAlign: 'center' }}>
                      Anda yakin ingin menghapus <strong>"{deleteMasterModalData.value}"</strong>?
                      Semua item yang menggunakan opsi ini akan dialihkan ke opsi pengganti di bawah ini.
                    </p>

                    <div className="form-group" style={{ marginBottom: '1.35rem' }}>
                      <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Pilih Opsi Pengganti *</label>
                      <MobileCustomSelect
                        value={deleteMasterModalData.selectedReplacement}
                        onChange={(val) => setDeleteMasterModalData({
                          ...deleteMasterModalData,
                          selectedReplacement: val
                        })}
                        title="Pilih Opsi Pengganti"
                        subtitle="Item dengan kategori terhapus akan dipindahkan ke sini"
                        options={deleteMasterModalData.replacementOptions.map((opt: any) => ({ value: opt, label: opt }))}
                        ariaLabel="Pilih Opsi Pengganti"
                        triggerStyle={{ minHeight: '44px' }}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        type="button"
                        data-back="true"
                        aria-label="Kembali"
                        className="btn-secondary"
                        onClick={() => setDeleteMasterModalData(null)}
                        style={{ flex: 1, minHeight: '44px', fontSize: '0.85rem', padding: '0.65rem', borderRadius: '0.55rem', cursor: 'pointer' }}
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ flex: 1, minHeight: '44px', backgroundColor: 'var(--danger)', borderColor: 'var(--danger)', fontSize: '0.85rem', padding: '0.65rem', borderRadius: '0.55rem', fontWeight: 'bold', cursor: 'pointer' }}
                    onClick={async () => {
                      const { field, value, selectedReplacement } = deleteMasterModalData;
                      setDeleteMasterModalData(null); // Close modal

                      try {
                        setCrudLoading(true)
                        const res = await fetch(`${API_BASE}/stores/delete-master-option`, {
                          method: 'POST',
                          headers: getAuthHeaders(),
                          body: JSON.stringify({ field, value, replacement_option: selectedReplacement, product_type: field === 'class' ? masterCategoryContextTab : undefined })
                        })
                        let data: any = {}
                        try { data = await res.json() } catch {}
                        if (!checkAuthResponse(res, data)) return
                        if (res.ok && data.success) {
                          syncMasterOptionsFromStore(data.data)
                          apiClient.invalidate()
                          showToast('Kategori/Opsi berhasil dihapus!')
                          loadData()
                        } else {
                          showToast(data.message || 'Gagal menghapus opsi.', 'error')
                        }
                      } catch {
                        showToast('Koneksi internet bermasalah. Gagal menghapus opsi.', 'error')
                      } finally {
                        setCrudLoading(false)
                      }
                    }}
                  >
                    Hapus & Alihkan
                  </button>
                </div>
                </div>
                </MobileSheetStack>
              </div>
            </div>
          )}

{Boolean(showLightbox && selectedFauna) && (
<React.Suspense fallback={null}><MobileImmersiveLightbox
        isOpen={Boolean(showLightbox && selectedFauna)}
        images={
          selectedFauna
            ? ((selectedFauna.detailed_info?.images && Array.isArray(selectedFauna.detailed_info.images) && selectedFauna.detailed_info.images.length > 0
                ? selectedFauna.detailed_info.images
                : (selectedFauna.image_url ? [selectedFauna.image_url] : [])
              ).map((src: string, idx: number) => ({
                src,
                alt: `${selectedFauna.name} - Foto ${idx + 1}`,
                title: selectedFauna.name,
              })))
            : []
        }
        currentIndex={lightboxIndex}
        onIndexChange={(idx) => setLightboxIndex(idx)}
        onClose={() => setShowLightbox(false)}
        fallbackSrc={DEFAULT_PRODUCT_PLACEHOLDER}
        zIndex={99999}
      /></React.Suspense>
)}

{Boolean(activeLightboxImage) && (
<React.Suspense fallback={null}><MobileImmersiveLightbox
        isOpen={Boolean(activeLightboxImage)}
        images={activeLightboxImage ? [{ src: activeLightboxImage, alt: 'Detail Gambar' }] : []}
        currentIndex={0}
        onClose={() => setActiveLightboxImage(null)}
        zIndex={99999}
      /></React.Suspense>
)}

{Boolean(docPreview) && (
<React.Suspense fallback={null}><DocumentPreviewModal
        data={docPreview}
        onClose={() => setDocPreview(null)}
        token={token || getClientSessionMarker() || ''}
      /></React.Suspense>
)}

{attachmentLightbox?.isOpen && attachmentLightbox.images.length > 0 && (() => {
        const currentIdx = attachmentLightbox.currentIndex;
        const currentImg = attachmentLightbox.images[currentIdx] || attachmentLightbox.images[0];
        return (
          <React.Suspense fallback={null}><MobileImmersiveLightbox
            isOpen={true}
            images={attachmentLightbox.images.map((att: any, idx: any) => ({
              src: supportAttachmentSrc(att),
              alt: att.file_name || `Lampiran_${idx + 1}`,
              title: att.file_name || `Lampiran_${idx + 1}`,
            }))}
            currentIndex={currentIdx}
            onIndexChange={(idx) => setAttachmentLightbox((prev: any) => (prev ? { ...prev, currentIndex: idx } : null))}
            onClose={closeAttachmentLightbox}
            zIndex={99999}
            topActions={
              <>
                <button
                  type="button"
                  title="Download Foto"
                  aria-label="Download Foto"
                  onClick={() => handleDownloadAttachmentImage(supportAttachmentSrc(currentImg), currentImg.file_name)}
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '999px',
                    backgroundColor: 'rgba(15, 23, 42, 0.76)',
                    border: '1px solid rgba(255,255,255,0.22)',
                    color: '#ffffff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    backdropFilter: 'blur(10px)',
                  }}
                >
                  <Download size={18} />
                </button>
                <a
                  href={supportAttachmentSrc(currentImg)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Buka File Asli di Tab Baru"
                  aria-label="Buka File Asli"
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '999px',
                    backgroundColor: 'rgba(15, 23, 42, 0.76)',
                    border: '1px solid rgba(255,255,255,0.22)',
                    color: '#ffffff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textDecoration: 'none',
                    cursor: 'pointer',
                    backdropFilter: 'blur(10px)',
                  }}
                >
                  <ExternalLink size={18} />
                </a>
              </>
            }
          /></React.Suspense>
        );
      })()}

{showQuickPolicyModal && (
        <div
          onClick={closeQuickPolicySheet}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: isClosingQuickPolicy ? 'rgba(0, 0, 0, 0)' : 'rgba(2, 6, 23, 0.78)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            zIndex: 9500,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            transition: 'background-color 0.25s ease'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxHeight: '85vh',
              display: 'flex',
              flexDirection: 'column',
              borderTopLeftRadius: '1.25rem',
              borderTopRightRadius: '1.25rem',
              borderTop: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-card)',
              boxShadow: '0 -18px 48px rgba(0, 0, 0, 0.28)',
              transform: isClosingQuickPolicy
                ? 'translateY(100%)'
                : `translateY(${Math.max(0, quickPolicyDragY)}px)`,
              transition: isQuickPolicyDragging
                ? 'none'
                : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              willChange: 'transform',
              paddingBottom: 'env(safe-area-inset-bottom, 0px)'
            }}
          >
            {/* Clean Drag Handle + Header (Zero 'X' button per AGENTS.md Rule 7.A.3) */}
            <div
              onTouchStart={(e) => {
                quickPolicyTouchStartYRef.current = e.touches[0].clientY;
                setIsQuickPolicyDragging(true);
              }}
              onTouchMove={(e) => {
                const delta = e.touches[0].clientY - quickPolicyTouchStartYRef.current;
                setQuickPolicyDragY(delta > 0 ? delta : 0);
              }}
              onTouchEnd={() => {
                setIsQuickPolicyDragging(false);
                if (quickPolicyDragYRef.current >= 70) {
                  closeQuickPolicySheet();
                } else {
                  setQuickPolicyDragY(0);
                }
              }}
              style={{
                touchAction: 'none',
                userSelect: 'none',
                cursor: 'grab',
                padding: '0.65rem 1.25rem 0.85rem 1.25rem',
                borderBottom: '1px solid var(--border-light)'
              }}
            >
              <div
                style={{
                  width: '40px',
                  height: '4px',
                  borderRadius: '999px',
                  backgroundColor: 'rgba(148, 163, 184, 0.45)',
                  margin: '0 auto 0.75rem auto'
                }}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ShieldCheck size={18} strokeWidth={1.75} style={{ color: 'var(--primary)' }} />
                <span style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  {showQuickPolicyModal === 'terms' ? 'Syarat & Ketentuan' : showQuickPolicyModal === 'privacy' ? 'Kebijakan Privasi' : 'Ketentuan Penggunaan'}
                </span>
              </div>
            </div>

            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
                overscrollBehavior: 'contain',
                padding: '1rem 1.25rem',
                fontSize: '0.82rem',
                color: 'var(--text-secondary)',
                lineHeight: 1.65
              }}
            >
              <FormattedText text={policies[showQuickPolicyModal]?.content || ''} />
            </div>

            <div style={{ padding: '0.85rem 1.25rem 1rem 1.25rem', borderTop: '1px solid var(--border-light)' }}>
              <button
                type="button"
                className="btn-primary btn-full"
                onClick={closeQuickPolicySheet}
                style={{ minHeight: '46px', padding: '0.7rem 1rem', fontSize: '0.84rem', fontWeight: 800, borderRadius: '0.65rem' }}
              >
                Saya Mengerti &amp; Tutup
              </button>
            </div>
          </div>
        </div>
      )}

{renameMasterModalData && (
        <div
          onClick={() => {
            if (!crudLoading) {
              setRenameMasterModalData(null);
              setAdminSheetDragY(0);
            }
          }}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.78)', backdropFilter: 'blur(10px)', zIndex: 9999, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '480px',
              borderTopLeftRadius: '1.35rem',
              borderTopRightRadius: '1.35rem',
              borderTop: '1px solid rgba(255,255,255,0.15)',
              background: 'linear-gradient(180deg, rgba(15, 23, 42, 0.98) 0%, rgba(9, 14, 26, 0.99) 100%)',
              boxShadow: '0 -14px 40px rgba(0, 0, 0, 0.75)',
              paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))',
              transform: `translateY(${adminSheetDragY < 0 ? adminSheetDragY * 0.16 : adminSheetDragY}px)`,
              transition: isAdminSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            <div
              {...createAdminSheetDragHandlers(() => !crudLoading && setRenameMasterModalData(null))}
              style={{ touchAction: 'none', padding: '0.65rem 1.25rem 0.85rem 1.25rem', borderBottom: '1px solid rgba(255,255,255,0.1)', userSelect: 'none' }}
            >
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.7rem' }}>
                <div style={{ width: '40px', height: '4px', borderRadius: '9999px', backgroundColor: 'rgba(255,255,255,0.22)' }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Edit3 size={18} style={{ color: 'var(--primary)' }} />
                <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#ffffff' }}>
                  Ubah Nama {renameMasterModalData.fieldLabel}
                </span>
              </div>
            </div>

            <div style={{ padding: '1rem 1.25rem 0 1.25rem' }}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94a3b8', display: 'block', marginBottom: '0.3rem' }}>
                  Nama Saat Ini:
                </label>
                <div style={{ padding: '0.45rem 0.65rem', borderRadius: '0.45rem', backgroundColor: 'rgba(255,255,255,0.05)', color: '#e2e8f0', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.85rem', border: '1px solid rgba(255,255,255,0.08)' }}>
                  {renameMasterModalData.oldValue}
                </div>

                <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#ffffff', display: 'block', marginBottom: '0.3rem' }}>
                  Nama Baru:
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Masukkan nama baru..."
                  value={renameMasterModalData.newValue}
                  onChange={(e) => setRenameMasterModalData({ ...renameMasterModalData, newValue: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleRenameMasterOption(renameMasterModalData.field, renameMasterModalData.oldValue, renameMasterModalData.newValue);
                    }
                  }}
                  autoFocus
                  style={{ width: '100%', minHeight: '44px', padding: '0.55rem 0.75rem', fontSize: '0.85rem', borderRadius: '0.5rem' }}
                />
              </div>

              <div style={{ padding: '0.65rem', borderRadius: '0.5rem', backgroundColor: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.25)', marginBottom: '1rem', display: 'flex', gap: '0.45rem' }}>
                <Info size={15} style={{ color: '#60a5fa', flexShrink: 0, marginTop: '2px' }} />
                <span style={{ fontSize: '0.72rem', color: '#93c5fd', lineHeight: 1.35 }}>
                  Otomatis disinkronkan ke seluruh item katalog yang memakai opsi ini.
                </span>
              </div>

              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <button type="button" className="btn-secondary" onClick={() => setRenameMasterModalData(null)} disabled={crudLoading} style={{ flex: 1, minHeight: '44px', padding: '0.55rem 0.85rem', fontSize: '0.82rem' }}>
                  Batal
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={crudLoading || !renameMasterModalData.newValue.trim()}
                  onClick={() => handleRenameMasterOption(renameMasterModalData.field, renameMasterModalData.oldValue, renameMasterModalData.newValue)}
                  style={{ flex: 1.4, minHeight: '44px', padding: '0.55rem 1rem', fontSize: '0.82rem', fontWeight: 800 }}
                >
                  {crudLoading ? 'Menyimpan...' : 'Simpan Nama Baru'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

{presetModalData && (
        <div
          onClick={() => {
            if (!crudLoading) {
              setPresetModalData(null);
              setAdminSheetDragY(0);
            }
          }}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.78)', backdropFilter: 'blur(10px)', zIndex: 9999, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '480px',
              borderTopLeftRadius: '1.35rem',
              borderTopRightRadius: '1.35rem',
              borderTop: '1px solid rgba(255,255,255,0.15)',
              background: 'linear-gradient(180deg, rgba(15, 23, 42, 0.98) 0%, rgba(9, 14, 26, 0.99) 100%)',
              boxShadow: '0 -14px 40px rgba(0, 0, 0, 0.75)',
              paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))',
              transform: `translateY(${adminSheetDragY < 0 ? adminSheetDragY * 0.16 : adminSheetDragY}px)`,
              transition: isAdminSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            <div
              {...createAdminSheetDragHandlers(() => !crudLoading && setPresetModalData(null))}
              style={{ touchAction: 'none', padding: '0.65rem 1.25rem 0.85rem 1.25rem', borderBottom: '1px solid rgba(255,255,255,0.1)', userSelect: 'none' }}
            >
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.7rem' }}>
                <div style={{ width: '40px', height: '4px', borderRadius: '9999px', backgroundColor: 'rgba(255,255,255,0.22)' }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Sparkles size={18} style={{ color: 'var(--primary)' }} />
                <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#ffffff' }}>
                  Terapkan Template {presetModalData.title}
                </span>
              </div>
            </div>

            <div style={{ padding: '1rem 1.25rem 0 1.25rem' }}>
              <p style={{ fontSize: '0.78rem', color: '#cbd5e1', marginBottom: '0.85rem', lineHeight: 1.4 }}>
                Template ini akan menyusun ulang opsi kategori katalog bawaan sesuai standar <strong>{presetModalData.title}</strong>:
              </p>

              <div style={{ marginBottom: '1rem' }}>
                <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#94a3b8', display: 'block', marginBottom: '0.35rem' }}>
                  Kategori yang Akan Dimuat:
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                  {presetModalData.sampleCategories.map((cat: any, idx: any) => (
                    <span key={idx} style={{ fontSize: '0.72rem', padding: '0.25rem 0.5rem', borderRadius: '5px', backgroundColor: 'rgba(255,255,255,0.06)', color: '#ffffff', border: '1px solid rgba(255,255,255,0.1)' }}>
                      {cat}
                    </span>
                  ))}
                </div>
              </div>

              <div style={{ padding: '0.65rem', borderRadius: '0.5rem', backgroundColor: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.25)', marginBottom: '1rem', display: 'flex', gap: '0.45rem' }}>
                <CheckCircle2 size={15} style={{ color: '#34d399', flexShrink: 0, marginTop: '2px' }} />
                <span style={{ fontSize: '0.72rem', color: '#6ee7b7', lineHeight: 1.35 }}>
                  Item katalog Anda tetap aman &amp; tidak akan terhapus.
                </span>
              </div>

              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <button type="button" className="btn-secondary" onClick={() => setPresetModalData(null)} disabled={crudLoading} style={{ flex: 1, minHeight: '44px', padding: '0.55rem 0.85rem', fontSize: '0.82rem' }}>
                  Batal
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={crudLoading}
                  onClick={() => handleApplyPreset(presetModalData.key)}
                  style={{ flex: 1.4, minHeight: '44px', padding: '0.55rem 1rem', fontSize: '0.82rem', fontWeight: 800 }}
                >
                  {crudLoading ? 'Menerapkan...' : 'Terapkan Template Ini'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

{showFilterSheet && (
        <div
          className={`bottom-sheet-backdrop ${closingSheet === 'filter' ? 'is-closing' : ''}`}
          onClick={() => closeSheetWithAnimation('filter')}
          style={{ touchAction: 'none' }}
        >
          <div
            className={`bottom-sheet-content filter-modal-content ${closingSheet === 'filter' ? 'is-closing' : ''} ${isSheetDragging ? 'is-dragging' : ''}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: `translateY(${sheetDragY}px)`,
              transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              maxHeight: '90dvh',
              display: 'flex',
              flexDirection: 'column',
              padding: '0.65rem 0 0 0',
              overflow: 'visible'
            }}
          >
            {/* Smooth Drag Handle Area */}
            <div
              className="bottom-sheet-handle-bar"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('filter')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('filter')}
              style={{ touchAction: 'none' }}
            >
              <div className="bottom-sheet-handle" />
            </div>

            {/* Header (Clean without X icon, dismissible via drag handle/header, backdrop, or footer actions) */}
            <div
              className="bottom-sheet-header"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('filter')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('filter')}
              style={{ padding: '0 1.25rem 0.65rem', touchAction: 'none', userSelect: 'none', cursor: isSheetDragging ? 'grabbing' : 'grab' }}
            >
              <div className="bottom-sheet-title-box">
                <SlidersHorizontal size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                <div>
                  <h3 className="bottom-sheet-title">Filter &amp; Urutkan Item</h3>
                </div>
              </div>
            </div>

            {/* Content Container (Fixed Sort + Isolated Category Scroll) */}
            <div style={{ padding: '0.75rem 1.25rem 0.5rem', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
              {/* SECTION 1: URUTKAN (SORT BY) - Static Fixed Header */}
              <div style={{ marginBottom: '1rem', flexShrink: 0 }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)', display: 'block', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Urutkan Berdasarkan
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '0.45rem' }}>
                  {[
                    { key: 'newest', label: 'Terbaru' },
                    { key: 'price_asc', label: 'Harga: Termurah' },
                    { key: 'price_desc', label: 'Harga: Tertinggi' },
                    { key: 'name_asc', label: 'Nama: A - Z' },
                    { key: 'oldest', label: 'Terlama' }
                  ].map((s) => {
                    const isSelected = sortBy === s.key;
                    return (
                      <button
                        key={s.key}
                        type="button"
                        className="catavor-filter-option"
                        onClick={() => setSortBy(s.key as any)}
                        style={{
                          minHeight: '44px',
                          padding: '0.5rem 0.75rem',
                          borderRadius: '0.65rem',
                          fontSize: '0.75rem',
                          fontWeight: isSelected ? 800 : 600,
                          textAlign: 'left',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: isSelected ? 'var(--primary-glow)' : 'var(--bg-deep)',
                          color: isSelected ? 'var(--primary-strong, var(--primary))' : 'var(--text-primary)',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease'
                        }}
                      >
                        <span>{s.label}</span>
                        {isSelected && <Check size={14} strokeWidth={3} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SECTION 2: KATEGORI PRODUK - Isolated Scroll for Category List */}
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem', flexShrink: 0 }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Kategori Item ({safeAvailableCategories.length})
                  </span>
                  {classFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setClassFilter('all')}
                      style={{ background: 'none', border: 'none', color: 'var(--primary-strong, var(--primary))', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', minHeight: '44px', padding: '0 0.35rem', display: 'inline-flex', alignItems: 'center' }}
                    >
                      Pilih Semua
                    </button>
                  )}
                </div>

                {/* Quick Category Search */}
                {safeAvailableCategories.length > 6 && (
                  <div className="category-search-input-box" style={{ flexShrink: 0, marginBottom: '0.5rem' }}>
                    <Search size={13} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                    <input
                      type="text"
                      className="category-search-input catavor-filter-input"
                      placeholder="Cari kategori cepat..."
                      value={safeCategorySearch}
                      onChange={(e) => setCategorySearch(e.target.value)}
                    />
                    {safeCategorySearch && (
                      <button
                        type="button"
                        aria-label="Hapus pencarian kategori"
                        onClick={() => setCategorySearch('')}
                        style={{ position: 'absolute', right: '0.1rem', top: '50%', transform: 'translateY(-50%)', minWidth: '44px', minHeight: '44px', background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                )}

                {/* Dedicated Scroll Container ONLY for the Category List items */}
                <div className="unified-category-list-scroll-box">
                  <button
                    type="button"
                    className={`unified-category-item catavor-filter-option ${classFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setClassFilter('all')}
                  >
                    <div className="unified-category-left">
                      <span className="unified-category-name">Semua Kategori</span>
                    </div>
                    <div className="unified-category-right">
                      <span className="unified-category-badge">
                        {productTypeFilter === 'all' ? (totalCatalogItemsCount ?? 0) : (safeProductTypeCounts[productTypeFilter] ?? 0)} item
                      </span>
                      <div className={`unified-category-radio ${classFilter === 'all' ? 'selected' : ''}`}>
                        {classFilter === 'all' && <Check size={12} strokeWidth={3.5} />}
                      </div>
                    </div>
                  </button>

                  {safeAvailableCategories
                    .filter((cat: any) => !safeCategorySearch.trim() || String(cat).toLowerCase().includes(safeCategorySearch.toLowerCase()))
                    .map((cat: any) => {
                      const count = safePublicCategoryCounts[cat] ?? 0;
                      const isSelected = classFilter === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          className={`unified-category-item catavor-filter-option ${isSelected ? 'active' : ''}`}
                          onClick={() => setClassFilter(cat)}
                        >
                          <div className="unified-category-left">
                            <span className="unified-category-name">{cat}</span>
                          </div>
                          <div className="unified-category-right">
                            <span className="unified-category-badge">{count} item</span>
                            <div className={`unified-category-radio ${isSelected ? 'selected' : ''}`}>
                              {isSelected && <Check size={12} strokeWidth={3.5} />}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>

            {/* Footer Bottom Sticky Actions (Pinned Flush to Screen Bottom) */}
            <div className="bottom-sheet-sticky-footer">
              <button
                type="button"
                className="btn-secondary catavor-filter-control"
                onClick={() => {
                  setClassFilter('all');
                  setSortBy('newest');
                }}
                style={{ flex: 1, minHeight: '44px', padding: '0.75rem', fontSize: '0.82rem', fontWeight: 700, borderRadius: '0.75rem' }}
              >
                Reset
              </button>
              <button
                type="button"
                className="btn-primary catavor-filter-apply-btn"
                onClick={() => closeSheetWithAnimation('filter')}
                style={{ flex: 2, minHeight: '44px', padding: '0.75rem', fontSize: '0.84rem', fontWeight: 800, borderRadius: '0.75rem' }}
              >
                Terapkan ({safeServerPagination.totalItems > 0 ? safeServerPagination.totalItems : safeFilteredFaunas.length} Item)
              </button>
            </div>
          </div>
        </div>
      )}

{showAdminFilterSheet && (
        <div
          className={`bottom-sheet-backdrop ${closingSheet === 'filter' ? 'is-closing' : ''}`}
          onClick={() => closeSheetWithAnimation('filter')}
          style={{ touchAction: 'none' }}
        >
          <div
            className={`bottom-sheet-content filter-modal-content ${closingSheet === 'filter' ? 'is-closing' : ''} ${isSheetDragging ? 'is-dragging' : ''}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: `translateY(${sheetDragY}px)`,
              transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              maxHeight: '90dvh',
              display: 'flex',
              flexDirection: 'column',
              padding: '0.65rem 0 0 0',
              overflow: 'visible'
            }}
          >
            {/* Smooth Drag Handle Area */}
            <div
              className="bottom-sheet-handle-bar"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('filter')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('filter')}
              style={{ touchAction: 'none' }}
            >
              <div className="bottom-sheet-handle" />
            </div>

            {/* Header */}
            <div
              className="bottom-sheet-header"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('filter')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('filter')}
              style={{ padding: '0 1.25rem 0.65rem', touchAction: 'none', userSelect: 'none', cursor: isSheetDragging ? 'grabbing' : 'grab' }}
            >
              <div className="bottom-sheet-title-box">
                <SlidersHorizontal size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                <div>
                  <h3 className="bottom-sheet-title">Filter &amp; Urutkan Inventaris</h3>
                </div>
              </div>
            </div>

            {/* Content Container - Unified Single Smooth Scrollable Container */}
            <div
              style={{
                padding: '0.75rem 1.25rem 0.75rem',
                display: 'flex',
                flexDirection: 'column',
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
                overscrollBehavior: 'contain',
                touchAction: 'pan-y'
              }}
            >

              {/* SECTION 1: STATUS ITEM (Aktif vs Arsip) */}
              <div style={{ marginBottom: '1rem', flexShrink: 0 }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)', display: 'block', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Status Katalog
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.45rem' }}>
                  {[
                    { key: 'all', label: `Semua (${totalCatalogItemsCount})` },
                    { key: 'active', label: `Aktif (${catalogMetrics?.active_items ?? 0})` },
                    { key: 'archived', label: `Arsip (${catalogMetrics?.archived_items ?? 0})` }
                  ].map((s) => {
                    const isSelected = adminActiveFilter === s.key;
                    return (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => {
                          setAdminActiveFilter(s.key as any);
                          setItemsPage(1);
                        }}
                        style={{
                          minHeight: '44px',
                          padding: '0.5rem 0.6rem',
                          borderRadius: '0.65rem',
                          fontSize: '0.73rem',
                          fontWeight: isSelected ? 800 : 600,
                          textAlign: 'center',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: isSelected ? 'var(--primary-glow)' : 'var(--bg-deep)',
                          color: isSelected ? 'var(--primary-strong, var(--primary))' : 'var(--text-primary)',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease'
                        }}
                      >
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SECTION 2: URUTKAN (SORT BY) */}
              <div style={{ marginBottom: '1rem', flexShrink: 0 }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)', display: 'block', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Urutkan Berdasarkan
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '0.45rem' }}>
                  {[
                    { key: 'newest', label: 'Terbaru' },
                    { key: 'price_asc', label: 'Harga: Termurah' },
                    { key: 'price_desc', label: 'Harga: Tertinggi' },
                    { key: 'name_asc', label: 'Nama: A - Z' },
                    { key: 'oldest', label: 'Terlama' }
                  ].map((s) => {
                    const isSelected = adminSortBy === s.key;
                    return (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => {
                          setAdminSortBy(s.key as any);
                          setItemsPage(1);
                        }}
                        style={{
                          minHeight: '44px',
                          padding: '0.5rem 0.75rem',
                          borderRadius: '0.65rem',
                          fontSize: '0.75rem',
                          fontWeight: isSelected ? 800 : 600,
                          textAlign: 'left',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: isSelected ? 'var(--primary-glow)' : 'var(--bg-deep)',
                          color: isSelected ? 'var(--primary-strong, var(--primary))' : 'var(--text-primary)',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease'
                        }}
                      >
                        <span>{s.label}</span>
                        {isSelected && <Check size={14} strokeWidth={3} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SECTION 3: TIPE PRODUK (Khusus Toko Hybrid / Multi-Type) */}
              {isHybridStore && (
                <div style={{ marginBottom: '1rem', flexShrink: 0 }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)', display: 'block', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Tipe Item Inventaris
                  </span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '0.45rem' }}>
                    <button
                      type="button"
                      onClick={() => { setAdminProductTypeFilter('all'); setAdminClassFilter('all'); setItemsPage(1); }}
                      style={{
                        padding: '0.5rem 0.65rem',
                        borderRadius: '0.65rem',
                        fontSize: '0.74rem',
                        fontWeight: adminProductTypeFilter === 'all' ? 800 : 600,
                        textAlign: 'left',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        border: adminProductTypeFilter === 'all' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                        backgroundColor: adminProductTypeFilter === 'all' ? 'var(--primary-glow)' : 'var(--bg-deep)',
                        color: adminProductTypeFilter === 'all' ? 'var(--primary)' : 'var(--text-primary)',
                        cursor: 'pointer'
                      }}
                    >
                      <span>Semua Tipe</span>
                      {adminProductTypeFilter === 'all' && <Check size={14} strokeWidth={3} />}
                    </button>
                    {availableProductTypes.map((t: any) => {
                      const isSelected = adminProductTypeFilter === t;
                      const label = t === 'physical' ? 'Barang' : t === 'property' ? 'Properti' : t === 'food' ? 'Kuliner' : t === 'service' ? 'Jasa' : t === 'digital' ? 'Digital' : t === 'plant' ? 'Tanaman' : 'Hewan';
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => { setAdminProductTypeFilter(t as any); setAdminClassFilter('all'); setItemsPage(1); }}
                          style={{
                            padding: '0.5rem 0.65rem',
                            borderRadius: '0.65rem',
                            fontSize: '0.74rem',
                            fontWeight: isSelected ? 800 : 600,
                            textAlign: 'left',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                            backgroundColor: isSelected ? 'var(--primary-glow)' : 'var(--bg-deep)',
                            color: isSelected ? 'var(--primary)' : 'var(--text-primary)',
                            cursor: 'pointer'
                          }}
                        >
                          <span>{label}</span>
                          {isSelected && <Check size={14} strokeWidth={3} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SECTION 4: KATEGORI PRODUK */}
              <div style={{ display: 'flex', flexDirection: 'column', width: '100%', marginBottom: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem', flexShrink: 0 }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Kategori Item ({availableAdminCategories.length})
                  </span>
                  {adminClassFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => { setAdminClassFilter('all'); setItemsPage(1); }}
                      style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Pilih Semua
                    </button>
                  )}
                </div>

                {/* Quick Category Search */}
                {availableAdminCategories.length > 5 && (
                  <div className="category-search-input-box" style={{ flexShrink: 0, marginBottom: '0.5rem' }}>
                    <Search size={13} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                    <input
                      type="text"
                      className="category-search-input"
                      placeholder="Cari kategori cepat..."
                      value={adminCategorySearch}
                      onChange={(e) => setAdminCategorySearch(e.target.value)}
                    />
                    {adminCategorySearch && (
                      <button
                        type="button"
                        onClick={() => setAdminCategorySearch('')}
                        aria-label="Hapus pencarian kategori"
                        style={{ position: 'absolute', right: '0.45rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: '32px', minHeight: '32px' }}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                )}

                {/* Category List - Flowing directly within the unified scroll pane */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', width: '100%', boxSizing: 'border-box' }}>
                  <button
                    type="button"
                    className={`unified-category-item ${adminClassFilter === 'all' ? 'active' : ''}`}
                    onClick={() => { setAdminClassFilter('all'); setItemsPage(1); }}
                  >
                    <div className="unified-category-left">
                      <span className="unified-category-name">Semua Kategori</span>
                    </div>
                    <div className="unified-category-right">
                      <span className="unified-category-badge">
                        {adminProductTypeFilter === 'all' ? totalCatalogItemsCount : (productTypeCounts[adminProductTypeFilter] ?? 0)} item
                      </span>
                      <div className={`unified-category-radio ${adminClassFilter === 'all' ? 'selected' : ''}`}>
                        {adminClassFilter === 'all' && <Check size={12} strokeWidth={3.5} />}
                      </div>
                    </div>
                  </button>

                  {availableAdminCategories
                    .filter((cat: any) => !adminCategorySearch.trim() || cat.toLowerCase().includes(adminCategorySearch.toLowerCase()))
                    .map((cat: any) => {
                      const count = adminCategoryCounts[cat] ?? 0;
                      const isSelected = adminClassFilter === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          className={`unified-category-item ${isSelected ? 'active' : ''}`}
                          onClick={() => { setAdminClassFilter(cat); setItemsPage(1); }}
                        >
                          <div className="unified-category-left">
                            <span className="unified-category-name">{cat}</span>
                          </div>
                          <div className="unified-category-right">
                            <span className="unified-category-badge">{count} item</span>
                            <div className={`unified-category-radio ${isSelected ? 'selected' : ''}`}>
                              {isSelected && <Check size={12} strokeWidth={3.5} />}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>

            {/* Footer Bottom Sticky Actions */}
            <div className="bottom-sheet-sticky-footer">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setAdminClassFilter('all');
                  setAdminProductTypeFilter('all');
                  setAdminActiveFilter('all');
                  setAdminSortBy('newest');
                  setItemsPage(1);
                }}
                style={{ flex: 1, minHeight: '44px', padding: '0.75rem', fontSize: '0.82rem', fontWeight: 700, borderRadius: '0.75rem' }}
              >
                Reset
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => closeSheetWithAnimation('filter')}
                style={{ flex: 2, minHeight: '44px', padding: '0.75rem', fontSize: '0.84rem', fontWeight: 800, borderRadius: '0.75rem' }}
              >
                Terapkan ({serverAdminTotal} Item)
              </button>
            </div>
          </div>
        </div>
      )}

{actionMenuData && (
        <div
          className={`bottom-sheet-backdrop ${closingSheet === 'action_menu' ? 'is-closing' : ''}`}
          onClick={() => closeSheetWithAnimation('action_menu')}
        >
          <div
            className={`bottom-sheet-content action-menu-modal-content ${closingSheet === 'action_menu' ? 'is-closing' : ''} ${isSheetDragging ? 'is-dragging' : ''}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: `translateY(${sheetDragY}px)`,
              transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              maxHeight: '90dvh',
              padding: '0.65rem 0 0 0'
            }}
          >
            {/* Drag Handle */}
            <div
              className="bottom-sheet-handle-bar"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('action_menu')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('action_menu')}
            >
              <div className="bottom-sheet-handle" />
            </div>

            {/* Header / Context Preview */}
            <div
              className="bottom-sheet-header"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('action_menu')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('action_menu')}
              style={{ padding: '0 1.25rem 0.65rem', touchAction: 'none', userSelect: 'none', cursor: isSheetDragging ? 'grabbing' : 'grab' }}
            >
              <div className="bottom-sheet-title-box">
                <div style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--primary-glow)',
                  border: '1px solid var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--primary-strong, var(--primary))',
                  flexShrink: 0
                }}>
                  {actionMenuData.type === 'store' ? <Store size={17} /> : <Package size={17} />}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h3 className="bottom-sheet-title" style={{ fontSize: '0.92rem' }}>
                    {actionMenuData.type === 'admin_menu'
                      ? (settings.store_title || storeSlug || 'Pengelola Katalog')
                      : actionMenuData.type === 'store'
                        ? (settings.store_title || 'Katalog Digital')
                        : (actionMenuData.item?.name || 'Item Katalog')}
                  </h3>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {actionMenuData.type === 'admin_menu'
                      ? (adminUser?.email ? `Akun: ${adminUser.email}` : 'Opsi & Pengaturan Cepat')
                      : actionMenuData.type === 'store'
                        ? 'Opsi dan menu katalog'
                        : `${actionMenuData.item?.class || 'Item'} • ${formatPrice(actionMenuData.item?.price)}`}
                  </span>
                </div>
              </div>
            </div>

            {/* Menu List */}
            {actionMenuData.type === 'admin_menu' ? (
              <div style={{ padding: '0.85rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {/* Option 0: Mode Tampilan Panel Admin (Tactile Light / Dark Switch) */}
                {toggleTheme && (
                  <button
                    type="button"
                    role="switch"
                    data-testid="merchant-admin-sheet-theme-toggle"
                    className="action-menu-btn admin-theme-switch-card"
                    onClick={() => {
                      toggleTheme();
                    }}
                    aria-checked={Boolean(isDarkAdmin)}
                    aria-label={isDarkAdmin ? 'Mode Tampilan Panel Admin: Gelap. Ketuk untuk beralih ke Terang' : 'Mode Tampilan Panel Admin: Terang. Ketuk untuk beralih ke Gelap'}
                  >
                    <div
                      className="action-menu-icon-box admin-theme-switch-icon"
                      style={{
                        backgroundColor: isDarkAdmin ? 'rgba(96, 165, 250, 0.14)' : 'rgba(37, 99, 235, 0.10)',
                        border: isDarkAdmin ? '1px solid rgba(96, 165, 250, 0.30)' : '1px solid rgba(37, 99, 235, 0.22)',
                        color: isDarkAdmin ? '#93c5fd' : '#2563eb'
                      }}
                    >
                      {isDarkAdmin ? <Moon size={18} strokeWidth={1.85} /> : <Sun size={18} strokeWidth={1.85} />}
                    </div>
                    <div className="action-menu-text-box">
                      <span className="action-menu-title">Mode Tampilan Panel Admin</span>
                      <span className="action-menu-desc">
                        {isDarkAdmin ? 'Mode Gelap · Enterprise Slate' : 'Mode Terang · Biru Putih'}
                      </span>
                    </div>
                    <span
                      className={`admin-theme-switch-track ${isDarkAdmin ? 'is-dark' : 'is-light'}`}
                      aria-hidden="true"
                    >
                      <span className="admin-theme-switch-thumb" />
                      <span
                        className="admin-theme-switch-slot"
                        style={{
                          color: isDarkAdmin ? '#64748b' : '#2563eb',
                          opacity: isDarkAdmin ? 0.55 : 1
                        }}
                      >
                        <Sun size={14} strokeWidth={2.1} />
                      </span>
                      <span
                        className="admin-theme-switch-slot"
                        style={{
                          color: isDarkAdmin ? '#fbbf24' : '#64748b',
                          opacity: isDarkAdmin ? 1 : 0.6
                        }}
                      >
                        <Moon size={13} strokeWidth={2.1} />
                      </span>
                    </span>
                  </button>
                )}

                {/* Option 1: Bagikan */}
                <button
                  type="button"
                  className="action-menu-btn"
                  onClick={() => {
                    setActionMenuData(null);
                    handleShareStore();
                  }}
                >
                  <div className="action-menu-icon-box share-icon-box">
                    <Share2 size={18} />
                  </div>
                  <div className="action-menu-text-box">
                    <span className="action-menu-title">Bagikan Katalog</span>
                    <span className="action-menu-desc">Salin tautan atau bagikan QR Code katalog ini</span>
                  </div>
                  <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                </button>

                {/* Option 2: Keluar / Logout */}
                <button
                  type="button"
                  className="action-menu-btn danger-menu-btn"
                  onClick={() => {
                    setActionMenuData(null);
                    handleLogout();
                  }}
                >
                  <div className="action-menu-icon-box report-icon-box">
                    <LogOut size={18} />
                  </div>
                  <div className="action-menu-text-box">
                    <span className="action-menu-title" style={{ color: 'var(--status-closed-text, #991b1b)' }}>Keluar Akun</span>
                    <span className="action-menu-desc">Akhiri sesi login pengelola katalog</span>
                  </div>
                  <ChevronRight size={16} style={{ color: 'var(--status-closed-text, #991b1b)' }} />
                </button>
              </div>
            ) : (
              <div style={{ padding: '0.85rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {/* Option 1: Bagikan */}
                <button
                  type="button"
                  className="action-menu-btn"
                  onClick={() => {
                    if (actionMenuData.type === 'store') {
                      handleShareStore();
                    } else {
                      handleShareItem(actionMenuData.item);
                    }
                    setActionMenuData(null);
                  }}
                >
                  <div className="action-menu-icon-box share-icon-box">
                    <Share2 size={18} />
                  </div>
                  <div className="action-menu-text-box">
                    <span className="action-menu-title">
                      {actionMenuData.type === 'store' ? 'Bagikan Katalog' : 'Bagikan Item Ini'}
                    </span>
                    <span className="action-menu-desc">
                      {actionMenuData.type === 'store'
                        ? 'Salin tautan atau bagikan QR code katalog ini'
                        : 'Salin tautan langsung item untuk dibagikan ke chat & medsos'}
                    </span>
                  </div>
                  <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                </button>

                {/* Option 1b: Buka Tampilan Publik when viewing an item from Admin Detail */}
                {activeTab === 'admin' && actionMenuData.type === 'item' && actionMenuData.item?.id && (
                  <button
                    type="button"
                    className="action-menu-btn"
                    onClick={() => {
                      const slug = storeSlug || getStoreSlug() || '';
                      const itemId = actionMenuData.item?.id;
                      setActionMenuData(null);
                      if (slug && itemId) {
                        window.open(`${window.location.origin}${buildPublicStorePath(slug)}?item=${itemId}`, '_blank', 'noopener,noreferrer');
                      }
                    }}
                  >
                    <div className="action-menu-icon-box" style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary-strong, var(--primary))' }}>
                      <ExternalLink size={18} />
                    </div>
                    <div className="action-menu-text-box">
                      <span className="action-menu-title" style={{ color: 'var(--primary-strong, var(--primary))' }}>Buka Tampilan Publik</span>
                      <span className="action-menu-desc">Lihat halaman detail item ini dengan tema etalase publik</span>
                    </div>
                    <ChevronRight size={16} style={{ color: 'var(--primary-strong, var(--primary))' }} />
                  </button>
                )}

                {/* Option 2: Kelola Inventaris for Store (Owner), or Archive / Unarchive for Item (Owner), or Laporkan for Public */}
                {isStoreOwner ? (
                  actionMenuData.type === 'store' ? (
                    <button
                      type="button"
                      className="action-menu-btn"
                      onClick={() => {
                        setActionMenuData(null);
                        setActiveTab('admin');
                        setAdminSubTab('items');
                        const slug = storeSlug || getStoreSlug();
                        if (slug) window.history.pushState({}, '', `/${slug}/admin/items`);
                      }}
                    >
                      <div className="action-menu-icon-box" style={{ backgroundColor: 'var(--primary-glow)', color: 'var(--primary-strong, var(--primary))' }}>
                        <Package size={18} />
                      </div>
                      <div className="action-menu-text-box">
                        <span className="action-menu-title" style={{ color: 'var(--primary-strong, var(--primary))' }}>Kelola Inventaris & Katalog</span>
                        <span className="action-menu-desc">Atur daftar item katalog, tambah item baru, atau kelola kategori</span>
                      </div>
                      <ChevronRight size={16} style={{ color: 'var(--primary-strong, var(--primary))' }} />
                    </button>
                  ) : (
                    (actionMenuData.item as any)?.is_active !== false ? (
                      <button
                        type="button"
                        className="action-menu-btn"
                        onClick={() => {
                          const itemToArchive = actionMenuData.item;
                          setActionMenuData(null);
                          openArchiveConfirmModal(itemToArchive, false);
                        }}
                      >
                        <div className="action-menu-icon-box" style={{ backgroundColor: 'var(--status-warning-bg, rgba(217, 119, 6, 0.11))', color: 'var(--status-warning-text, #92400e)' }}>
                          <Archive size={18} />
                        </div>
                        <div className="action-menu-text-box">
                          <span className="action-menu-title" style={{ color: 'var(--status-warning-text, #92400e)' }}>Arsipkan Item Ini</span>
                          <span className="action-menu-desc">Sembunyikan dari etalase katalog (data tetap tersimpan aman)</span>
                        </div>
                        <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="action-menu-btn"
                        onClick={() => {
                          const itemToActivate = actionMenuData.item;
                          setActionMenuData(null);
                          openArchiveConfirmModal(itemToActivate, true);
                        }}
                      >
                        <div className="action-menu-icon-box" style={{ backgroundColor: 'var(--status-open-bg, rgba(16, 185, 129, 0.12))', color: 'var(--status-open-text, #065f46)' }}>
                          <CheckCircle2 size={18} />
                        </div>
                        <div className="action-menu-text-box">
                          <span className="action-menu-title" style={{ color: 'var(--status-open-text, #065f46)' }}>Aktifkan Kembali Item</span>
                          <span className="action-menu-desc">Tampilkan kembali item ini di etalase katalog</span>
                        </div>
                        <ChevronRight size={16} style={{ color: 'var(--text-muted)' }} />
                      </button>
                    )
                  )
                ) : (
                  <button
                    type="button"
                    className="action-menu-btn danger-menu-btn"
                    onClick={() => {
                      const savedData = actionMenuData;
                      setActionMenuData(null);
                      const initialReasons = getCatalogReportReasons(savedData.type as any, savedData.item);
                      setReportReason(initialReasons[0]?.id || 'other');
                      setReportNotes('');
                      setReportEmail('');
                      setTimeout(() => {
                        setReportModalData(savedData);
                      }, 80);
                    }}
                  >
                    <div className="action-menu-icon-box report-icon-box">
                      <ShieldAlert size={18} />
                    </div>
                    <div className="action-menu-text-box">
                      <span className="action-menu-title" style={{ color: 'var(--status-closed-text, #991b1b)' }}>
                        {actionMenuData.type === 'store' ? 'Laporkan Katalog Ini' : 'Laporkan Item Ini'}
                      </span>
                      <span className="action-menu-desc">
                        {actionMenuData.type === 'store'
                          ? 'Laporkan jika katalog memuat konten, komoditas, atau layanan terlarang'
                          : 'Laporkan jika item palsu, berbahaya, menyesatkan, atau melanggar aturan'}
                      </span>
                    </div>
                    <ChevronRight size={16} style={{ color: 'var(--status-closed-text, #991b1b)' }} />
                  </button>
                )}
              </div>
            )}

            {/* Bottom Safe Cancel */}
            <div className="bottom-sheet-sticky-footer" style={{ borderTop: 'none', paddingTop: '0.35rem' }}>
              <button
                type="button"
                className="btn-secondary btn-full"
                onClick={() => closeSheetWithAnimation('action_menu')}
                style={{ minHeight: '44px', padding: '0.75rem', fontSize: '0.82rem', fontWeight: 700, borderRadius: '0.75rem' }}
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

{reportModalData && (
        <div
          className={`bottom-sheet-backdrop ${closingSheet === 'report' ? 'is-closing' : ''}`}
          onClick={() => closeSheetWithAnimation('report')}
        >
          <div
            className={`bottom-sheet-content ${closingSheet === 'report' ? 'is-closing' : ''} ${isSheetDragging ? 'is-dragging' : ''}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: `translateY(${sheetDragY}px)`,
              transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              maxHeight: '90dvh',
              display: 'flex',
              flexDirection: 'column',
              padding: '0.65rem 0 0 0'
            }}
          >
            {/* Sheet Handle - Centered */}
            <div
              className="bottom-sheet-handle-bar"
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0.4rem 0 0.65rem',
                flexShrink: 0,
                cursor: 'grab',
                touchAction: 'none',
                userSelect: 'none'
              }}
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('report')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('report')}
            >
              <div className="bottom-sheet-handle" style={{ margin: '0 auto' }} />
            </div>

            {/* Header */}
            <div
              className="bottom-sheet-header"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('report')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('report')}
              style={{ padding: '0 1.25rem 0.65rem', touchAction: 'none', userSelect: 'none', cursor: isSheetDragging ? 'grabbing' : 'grab' }}
            >
              <div className="bottom-sheet-title-box">
                <div className="catavor-public-modal-icon" style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))',
                  border: '1px solid var(--status-closed-border, rgba(220, 38, 38, 0.28))',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--status-closed-text, #991b1b)',
                  flexShrink: 0
                }}>
                  <ShieldAlert size={18} />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h3 className="bottom-sheet-title" style={{ fontSize: '0.92rem', color: 'var(--status-closed-text, #991b1b)' }}>
                    {reportModalData.type === 'store'
                      ? (settings.store_title ? `Laporkan Katalog: ${settings.store_title}` : 'Laporkan Katalog Ini')
                      : `Laporkan Item: ${reportModalData.item?.name || 'Item Katalog'}`}
                  </h3>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', display: 'block' }}>
                    Pilih alasan pelanggaran yang paling relevan untuk ditinjau Tim Kepatuhan
                  </span>
                </div>
              </div>
            </div>

            {/* Scrollable Report Form Body */}
            <div style={{ padding: '0.75rem 1.25rem', overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', flex: 1, display: 'flex', flexDirection: 'column', gap: '1rem', minHeight: 0 }}>
              {/* Reason Selector */}
              <div>
                <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)', display: 'block', marginBottom: '0.45rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Alasan Pelaporan *
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  {getCatalogReportReasons(reportModalData.type as any, reportModalData.item).map((reason) => {
                    const isSelected = reportReason === reason.id;
                    return (
                      <button
                        key={reason.id}
                        type="button"
                        className={`unified-category-item catavor-public-modal-control ${isSelected ? 'active' : ''}`}
                        onClick={() => setReportReason(reason.id)}
                        style={{ padding: '0.65rem 0.85rem' }}
                      >
                        <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: isSelected ? 'var(--primary-strong, var(--primary))' : 'var(--text-primary)', display: 'block' }}>
                            {reason.title}
                          </span>
                          <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.12rem', lineHeight: 1.3 }}>
                            {reason.desc}
                          </span>
                        </div>
                        <div className={`unified-category-radio ${isSelected ? 'selected' : ''}`} style={{ borderColor: isSelected ? 'var(--primary)' : 'var(--border-light)' }}>
                          {isSelected && <Check size={12} strokeWidth={3.5} />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Additional Details (Textarea) */}
              <div>
                <label style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)', display: 'block', marginBottom: '0.45rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Keterangan Tambahan (Opsional)
                </label>
                <textarea
                  className="search-input catavor-public-modal-control"
                  placeholder="Jelaskan detail pelanggaran yang Anda temukan..."
                  value={reportNotes}
                  maxLength={MAX_REPORT_NOTES_LENGTH}
                  onChange={(e) => {
                    setReportNotes(e.target.value);
                    if (reportFormError) setReportFormError(null);
                  }}
                  rows={3}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.65rem',
                    resize: 'none',
                    fontSize: '0.78rem',
                    lineHeight: 1.4,
                    height: 'auto'
                  }}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.25rem', fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                  {reportNotes.length}/{MAX_REPORT_NOTES_LENGTH} karakter
                </div>
              </div>

              {/* Email (Optional) */}
              <div>
                <label style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)', display: 'block', marginBottom: '0.45rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Email Pelapor (Opsional)
                </label>
                <input
                  type="email"
                  className="search-input catavor-public-modal-control"
                  placeholder="email@anda.com (untuk pembaruan status laporan)"
                  value={reportEmail}
                  maxLength={MAX_REPORT_EMAIL_LENGTH}
                  onChange={(e) => {
                    setReportEmail(e.target.value);
                    if (reportFormError) setReportFormError(null);
                  }}
                  style={{ width: '100%', padding: '0.6rem 0.85rem' }}
                />
              </div>

              {reportFormError && (
                <div
                  role="alert"
                  className="catavor-public-modal-control"
                  style={{
                    padding: '0.7rem 0.85rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--status-closed-bg, rgba(220, 38, 38, 0.10))',
                    border: '1px solid var(--status-closed-border, rgba(220, 38, 38, 0.28))',
                    color: 'var(--status-closed-text, #991b1b)',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    lineHeight: 1.4
                  }}
                >
                  {reportFormError}
                </div>
              )}
            </div>

            {/* Sticky Action Footer */}
            <div
              className="bottom-sheet-sticky-footer"
              style={{
                padding: '0.75rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))',
                marginTop: 'auto'
              }}
            >
              <button
                type="button"
                className="btn-secondary catavor-public-modal-control"
                onClick={() => {
                  setReportModalData(null);
                  setReportFormError(null);
                }}
                disabled={isSubmittingReport}
                style={{ flex: 1, minHeight: '44px', padding: '0.75rem', fontSize: '0.82rem', fontWeight: 700, borderRadius: '0.75rem' }}
              >
                Batal
              </button>
              <button
                type="button"
                className="catavor-public-modal-control"
                disabled={isSubmittingReport}
                onClick={async () => {
                  const reasonList = getCatalogReportReasons(reportModalData.type as any, reportModalData.item);
                  const currentReasonObj = reasonList.find(r => r.id === reportReason);
                  const reasonLabel = currentReasonObj ? currentReasonObj.title : 'Pelanggaran Ketentuan';
                  const targetName = reportModalData.type === 'store'
                    ? (settings.store_title || 'katalog ini')
                    : (reportModalData.item?.name || 'item ini');

                  setReportFormError(null);
                  setIsSubmittingReport(true);
                  try {
                    const result = await submitPublicReport({
                      apiBase: API_BASE,
                      targetTitle: targetName,
                      payload: {
                        target_type: reportModalData.type === 'store' ? 'catalog' : 'item',
                        store_id: (settings as any).id || 0,
                        store_slug: storeSlug || '',
                        store_title: settings.store_title || 'Katalog Digital',
                        product_id: reportModalData.type === 'item' ? reportModalData.item?.id : null,
                        fauna_id: reportModalData.type === 'item' ? reportModalData.item?.id : null,
                        item_name: reportModalData.type === 'item' ? reportModalData.item?.name : null,
                        reason_category: reportReason,
                        reason_label: reasonLabel,
                        description: reportNotes,
                        reporter_email: reportEmail
                      }
                    });
                    if (result.ok) {
                      setReportModalData(null);
                      setReportNotes('');
                      setReportEmail('');
                      setReportFormError(null);
                      showToast(result.message, result.duplicate ? 'info' : 'success');
                    } else {
                      setReportFormError(result.message);
                      showToast(result.message, 'error');
                    }
                  } finally {
                    setIsSubmittingReport(false);
                  }
                }}
                style={{
                  flex: 2,
                  minHeight: '44px',
                  padding: '0.75rem',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  borderRadius: '0.75rem',
                  backgroundColor: '#b91c1c',
                  border: '1px solid #b91c1c',
                  color: '#ffffff',
                  cursor: isSubmittingReport ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 14px rgba(185, 28, 28, 0.28)'
                }}
              >
                {isSubmittingReport ? 'Mengirim Laporan...' : 'Kirim Laporan'}
              </button>
            </div>
          </div>
        </div>
      )}

{showCategorySheet && (
        <div
          className={`bottom-sheet-backdrop ${closingSheet === 'category' ? 'is-closing' : ''}`}
          onClick={() => closeSheetWithAnimation('category')}
        >
          <div
            className={`bottom-sheet-content ${closingSheet === 'category' ? 'is-closing' : ''} ${isSheetDragging ? 'is-dragging' : ''}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: `translateY(${sheetDragY}px)`,
              transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            {/* Smooth Drag Handle Area (Touch & Mouse Drag to Dismiss) */}
            <div
              className="bottom-sheet-handle-bar"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('category')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('category')}
            >
              <div className="bottom-sheet-handle" />
            </div>

            {/* Header without X icon */}
            <div
              className="bottom-sheet-header"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('category')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('category')}
            >
              <div className="bottom-sheet-title-box">
                <Layers size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                <h3 className="bottom-sheet-title">Pilih Kategori Item</h3>
              </div>
            </div>

            <div className="bottom-sheet-scrollable-body">
              <button
                type="button"
                className={`bottom-sheet-item ${classFilter === 'all' ? 'active' : ''}`}
                onClick={() => {
                  setClassFilter('all');
                  setShowCategorySheet(false);
                }}
              >
                <div className="bottom-sheet-item-left">
                  <span className="bottom-sheet-item-name">Semua Kategori</span>
                  <span className="bottom-sheet-item-badge">{totalCatalogItemsCount} item</span>
                </div>
                <div className={`bottom-sheet-radio ${classFilter === 'all' ? 'selected' : ''}`}>
                  {classFilter === 'all' && (
                    <Check size={12} strokeWidth={3.5} style={{ display: 'block', margin: 'auto' }} />
                  )}
                </div>
              </button>

              {safeAvailableCategories.map((cat: any) => {
                const count = safePublicCategoryCounts[cat] ?? 0;
                const isSelected = classFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    className={`bottom-sheet-item ${isSelected ? 'active' : ''}`}
                    onClick={() => {
                      setClassFilter(cat);
                      setShowCategorySheet(false);
                    }}
                  >
                    <div className="bottom-sheet-item-left">
                      <span className="bottom-sheet-item-name">{cat}</span>
                      <span className="bottom-sheet-item-badge">{count} item</span>
                    </div>
                    <div className={`bottom-sheet-radio ${isSelected ? 'selected' : ''}`}>
                      {isSelected && (
                        <Check size={12} strokeWidth={3.5} style={{ display: 'block', margin: 'auto' }} />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

{showSortSheet && (
        <div
          className={`bottom-sheet-backdrop ${closingSheet === 'sort' ? 'is-closing' : ''}`}
          onClick={() => closeSheetWithAnimation('sort')}
        >
          <div
            className={`bottom-sheet-content ${closingSheet === 'sort' ? 'is-closing' : ''} ${isSheetDragging ? 'is-dragging' : ''}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: `translateY(${sheetDragY}px)`,
              transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            {/* Smooth Drag Handle Area (Touch & Mouse Drag to Dismiss) */}
            <div
              className="bottom-sheet-handle-bar"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('sort')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('sort')}
            >
              <div className="bottom-sheet-handle" />
            </div>

            {/* Header without X icon */}
            <div
              className="bottom-sheet-header"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('sort')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('sort')}
            >
              <div className="bottom-sheet-title-box">
                <ArrowUpDown size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                <h3 className="bottom-sheet-title">Urutkan Item</h3>
              </div>
            </div>

            <div className="bottom-sheet-scrollable-body">
              {[
                { id: 'newest', label: 'Item Terbaru', desc: 'Menampilkan item yang baru ditambahkan' },
                { id: 'price_asc', label: 'Harga: Termurah', desc: 'Urutan dari harga paling hemat' },
                { id: 'price_desc', label: 'Harga: Tertinggi', desc: 'Urutan dari harga paling tinggi / eksklusif' },
                { id: 'name_asc', label: 'Nama Item: A - Z', desc: 'Urutan alfabetis nama item katalog' },
                { id: 'oldest', label: 'Item Terlama', desc: 'Item katalog pertama' }
              ].map((opt) => {
                const isSelected = sortBy === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`bottom-sheet-item ${isSelected ? 'active' : ''}`}
                    onClick={() => {
                      setSortBy(opt.id as any);
                      setShowSortSheet(false);
                    }}
                  >
                    <div className="bottom-sheet-item-col">
                      <span className="bottom-sheet-item-name">{opt.label}</span>
                      <span className="bottom-sheet-item-desc">{opt.desc}</span>
                    </div>
                    <div className={`bottom-sheet-radio ${isSelected ? 'selected' : ''}`}>
                      {isSelected && (
                        <Check size={12} strokeWidth={3.5} style={{ display: 'block', margin: 'auto' }} />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

{crudDropdownPicker && (
        <div
          className={`bottom-sheet-backdrop ${closingSheet === 'crud_dropdown' ? 'is-closing' : ''}`}
          style={{ zIndex: 11000 }}
          onClick={() => closeSheetWithAnimation('crud_dropdown')}
        >
          <div
            className={`bottom-sheet-content ${closingSheet === 'crud_dropdown' ? 'is-closing' : ''} ${isSheetDragging ? 'is-dragging' : ''}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: `translateY(${sheetDragY >= 0 ? sheetDragY : Math.max(-24, sheetDragY * 0.18)}px)`,
              transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            {/* Smooth Drag Handle Area (Touch & Mouse Drag to Dismiss) */}
            <div
              className="bottom-sheet-handle-bar"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('crud_dropdown')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('crud_dropdown')}
            >
              <div className="bottom-sheet-handle" />
            </div>

            {/* Header */}
            <div
              className="bottom-sheet-header"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('crud_dropdown')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('crud_dropdown')}
            >
              <div className="bottom-sheet-title-box">
                {crudDropdownPicker.icon ? (
                  <crudDropdownPicker.icon size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                ) : (
                  <Layers size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                )}
                <h3 className="bottom-sheet-title">{crudDropdownPicker.title}</h3>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="bottom-sheet-scrollable-body" style={{ maxHeight: '60vh' }}>
              {crudDropdownPicker.options.map((opt: any) => {
                const isSelected = crudDropdownPicker.selectedValue === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`bottom-sheet-item ${isSelected ? 'active' : ''}`}
                    style={opt.isAction ? { borderStyle: 'dashed', borderColor: 'var(--primary)', backgroundColor: 'var(--primary-glow)' } : {}}
                    onClick={() => {
                      crudDropdownPicker.onSelect(opt.value);
                      closeSheetWithAnimation('crud_dropdown');
                    }}
                  >
                    <div className="bottom-sheet-item-left">
                      <div className="bottom-sheet-item-col">
                        <span className="bottom-sheet-item-name" style={opt.isAction ? { color: 'var(--primary)', fontWeight: 800 } : {}}>
                          {opt.label}
                        </span>
                        {opt.desc && (
                          <span className="bottom-sheet-item-desc">{opt.desc}</span>
                        )}
                      </div>
                      {opt.badge && (
                        <span className="bottom-sheet-item-badge">{opt.badge}</span>
                      )}
                    </div>
                    <div className={`bottom-sheet-radio ${isSelected ? 'selected' : ''}`}>
                      {isSelected && (
                        <Check size={12} strokeWidth={3.5} style={{ display: 'block', margin: 'auto' }} />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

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

{mfaStepUpAction && (
        <React.Suspense fallback={null}><MFAChallengeView
          email={mfaStepUpAction.email}
          apiBase={API_BASE}
          title="Konfirmasi Perubahan Kredensial"
          subtitle="Akun Anda dilindungi MFA. Masukkan kode 6 digit authenticator atau kode cadangan untuk menyimpan perubahan kata sandi."
          submitLabel="Konfirmasi & Simpan"
          cancelLabel="Batal"
          onCancel={() => setMfaStepUpAction(null)}
          onStepUpVerify={mfaStepUpAction.execute}
        /></React.Suspense>
      )}

{showRekberExplainerModal && !showPurchaseOptions && (
        <div
          className={`bottom-sheet-backdrop ${closingSheet === 'rekber_explainer' ? 'is-closing' : ''}`}
          style={{ zIndex: 10020 }}
          onClick={() => closeSheetWithAnimation('rekber_explainer')}
        >
          <div
            data-rekber-modal="true"
            className={`bottom-sheet-content ${closingSheet === 'rekber_explainer' ? 'is-closing' : ''} ${isSheetDragging ? 'is-dragging' : ''}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: `translateY(${sheetDragY}px)`,
              transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              maxHeight: '90dvh',
              display: 'flex',
              flexDirection: 'column',
              padding: '0.65rem 0 0 0',
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              backgroundColor: 'var(--bg-card)',
              borderTop: '1px solid var(--border-light)',
              boxShadow: '0 -10px 36px rgba(0, 0, 0, 0.35)'
            }}
          >
            {/* Smooth Drag Handle Area (Swipe up/down to drag and close) */}
            <div
              className="bottom-sheet-handle-bar"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('rekber_explainer')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('rekber_explainer')}
              style={{ cursor: isSheetDragging ? 'grabbing' : 'grab', padding: '0.4rem 0 0.65rem', touchAction: 'none', userSelect: 'none' }}
            >
              <div className="bottom-sheet-handle" style={{ backgroundColor: 'var(--primary)', opacity: 0.75 }} />
            </div>

            {/* Header */}
            <div
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('rekber_explainer')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('rekber_explainer')}
              style={{ display: 'flex', alignItems: 'center', marginBottom: '0.75rem', padding: '0 1.25rem 0.65rem', borderBottom: '1px solid var(--border-light)', touchAction: 'none', userSelect: 'none', cursor: isSheetDragging ? 'grabbing' : 'grab', flexShrink: 0 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div className="catavor-public-modal-icon" style={{ width: '36px', height: '36px', borderRadius: '0.55rem', backgroundColor: 'var(--primary-glow)', color: 'var(--primary-strong, var(--primary))', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.02em' }}>
                    {safePlatformSettings.rekber_partner_name || 'Rekber Syariah'}
                  </h3>
                  <span style={{ fontSize: '0.7rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700 }}>
                    Amanah • Transparan • {safeGetCleanDomain(safePlatformSettings.rekber_website_url)}
                  </span>
                </div>
              </div>
            </div>

            {/* Scrollable Content */}
            <div style={{ overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', padding: '0 1.25rem 0.5rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', color: 'var(--text-secondary)', fontSize: '0.8rem', lineHeight: 1.5, flex: 1, minHeight: 0 }}>
              {/* Intro */}
              <div className="catavor-public-modal-card" style={{ padding: '0.75rem 0.85rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-card-hover)', border: '1px solid var(--border-light)' }}>
                <p style={{ margin: 0, color: 'var(--text-primary)' }}>
                  <strong>Rekening Bersama (Rekber) Syariah</strong> adalah penengah amanah (<em>Escrow</em>) yang menjaga uang pembayaran pembeli secara aman sampai barang/jasa diterima dan diverifikasi sesuai pesanan.
                </p>
              </div>

              {/* 4 Keunggulan */}
              <div>
                <h4 style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.03em', margin: '0 0 0.5rem 0' }}>
                  Mengapa Menggunakan Rekber Syariah?
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                  <div className="catavor-public-modal-card" style={{ padding: '0.65rem', borderRadius: '0.55rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                      <CheckCircle2 size={13} /> 100% Anti-Penipuan
                    </div>
                    <p style={{ margin: 0, fontSize: '0.68rem', lineHeight: 1.35, color: 'var(--text-secondary)' }}>
                      Uang tidak diteruskan jika barang belum diterima &amp; diverifikasi pembeli.
                    </p>
                  </div>

                  <div className="catavor-public-modal-card" style={{ padding: '0.65rem', borderRadius: '0.55rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                      <Shield size={13} /> Aman untuk Penjual
                    </div>
                    <p style={{ margin: 0, fontSize: '0.68rem', lineHeight: 1.35, color: 'var(--text-secondary)' }}>
                      Penjual memiliki kepastian dana sebelum mengirimkan pesanan.
                    </p>
                  </div>

                  <div className="catavor-public-modal-card" style={{ padding: '0.65rem', borderRadius: '0.55rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                      <Scale size={13} /> Prinsip Syariah
                    </div>
                    <p style={{ margin: 0, fontSize: '0.68rem', lineHeight: 1.35, color: 'var(--text-secondary)' }}>
                      Bebas riba &amp; gharar, berlandaskan akad muamalah yang adil.
                    </p>
                  </div>

                  <div className="catavor-public-modal-card" style={{ padding: '0.65rem', borderRadius: '0.55rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 700, fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                      <MessageCircle size={13} /> Grup WA Resmi
                    </div>
                    <p style={{ margin: 0, fontSize: '0.68rem', lineHeight: 1.35, color: 'var(--text-secondary)' }}>
                      Transaksi dikawal langsung oleh admin via grup WhatsApp khusus.
                    </p>
                  </div>
                </div>
              </div>

              {/* 5 Langkah Alur Transaksi */}
              <div className="catavor-public-modal-card" style={{ padding: '0.75rem 0.85rem', borderRadius: '0.65rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                <h4 style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.4rem 0' }}>
                  Alur Transaksi:
                </h4>
                <ol style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.72rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', color: 'var(--text-secondary)' }}>
                  <li><strong style={{ color: 'var(--text-primary)' }}>Hubungi Penjual:</strong> Pembeli mengontak WhatsApp penjual dengan pesan resmi permohonan transaksi via Rekber Syariah ({safeGetCleanDomain(safePlatformSettings.rekber_website_url)}).</li>
                  <li><strong style={{ color: 'var(--text-primary)' }}>Pendaftaran Transaksi:</strong> Penjual / Pembeli mendaftarkan detail transaksi ke website {safeGetCleanDomain(safePlatformSettings.rekber_website_url)} atau langsung menghubungi admin resmi Rekber Syariah.</li>
                  <li><strong style={{ color: 'var(--text-primary)' }}>Pembuatan Grup WA Resmi:</strong> Admin Rekber Syariah membuat grup WhatsApp khusus yang beranggotakan Admin Rekber, Pembeli, dan Penjual untuk memandu transaksi.</li>
                  <li><strong style={{ color: 'var(--text-primary)' }}>Penyetoran Dana &amp; Pengiriman:</strong> Pembeli menyetorkan dana aman ke Rekening Bersama Syariah, lalu penjual mengirimkan barang / memulai jasa.</li>
                  <li><strong style={{ color: 'var(--text-primary)' }}>Verifikasi &amp; Pencairan Dana:</strong> Barang diterima dan diperiksa pembeli. Setelah sesuai kesepakatan, dana di Rekber Syariah langsung dicairkan ke rekening penjual.</li>
                </ol>
              </div>
            </div>

            {/* Footer Button & Official Website Link */}
            <div style={{ marginTop: '0.75rem', padding: '0.75rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))', borderTop: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.5rem', flexShrink: 0 }}>
              <a
                className="catavor-public-modal-control"
                href={safeResolveRekberHref(safePlatformSettings.rekber_website_url)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => handleSafeExternalRedirect(safeResolveRekberHref(safePlatformSettings.rekber_website_url), e)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                  fontSize: '0.76rem',
                  color: 'var(--primary-strong, var(--primary))',
                  fontWeight: 700,
                  textDecoration: 'none',
                  minHeight: '44px',
                  padding: '0.4rem',
                  borderRadius: '0.5rem',
                  backgroundColor: 'var(--primary-glow)'
                }}
              >
                <span>Kunjungi {safeGetCleanDomain(safePlatformSettings.rekber_website_url)}</span>
                <ExternalLink size={13} />
              </a>

              <button
                type="button"
                className="btn-primary catavor-public-modal-control"
                onClick={() => closeSheetWithAnimation('rekber_explainer')}
                style={{ width: '100%', minHeight: '44px', padding: '0.75rem', borderRadius: '0.65rem', fontSize: '0.88rem', fontWeight: 700, cursor: 'pointer' }}
              >
                Saya Paham
              </button>
            </div>
          </div>
        </div>
      )}

{Boolean(token) && showStoreSwitcherModal && !showCreateStoreModal && (
<React.Suspense fallback={null}><StoreChooserSheet
        isOpen={Boolean(token) && showStoreSwitcherModal && !showCreateStoreModal}
        user={adminUser}
        stores={userStores}
        activeSlug={(() => {
          if (storeChooserComplianceAlert) return null;
          const isValid = (s?: string | null) => Boolean(s && !isReservedStoreSlug(s));
          const resolved =
            (isValid(storeSlug) ? storeSlug : null) ||
            (isValid(resolveActiveStoreSlug()) ? resolveActiveStoreSlug() : null) ||
            (isValid(adminUser?.store_slug) ? adminUser?.store_slug : null);
          if (resolved && isValid(resolved)) return resolved;
          return null;
        })()}
        complianceAlert={storeChooserComplianceAlert}
        onSelectStore={(targetStore) => handleSwitchStore(targetStore.slug)}
        onCreateNewStore={() => {
          setShowCreateStoreModal(true);
        }}
        onClose={handleCloseStoreChooserModal}
        onLogout={handleLogout}
        switchingSlug={switchingStoreSlug}
        isFirstTimeLogin={isFirstTimeLogin}
        activeTheme={merchantAdminDataTheme}
      /></React.Suspense>
)}

{showCreateStoreModal && (() => {
        const createAdminTheme = getStoreChooserAdminTheme(merchantAdminDataTheme);
        return (
        <div
          data-theme={createAdminTheme.themeId}
          data-create-store-theme={createAdminTheme.themeId}
          className="bottom-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-create-store-title"
          style={{
            ...(createAdminTheme.cssVars as React.CSSProperties),
            fontFamily: createAdminTheme.fontFamily,
            zIndex: 100005,
          }}
          onClick={() => {
            if (!createStoreLoading) setShowCreateStoreModal(false);
          }}
        >
          <div
            className={`bottom-sheet-content ${isSheetDragging ? 'is-dragging' : ''}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: `translateY(${sheetDragY >= 0 ? sheetDragY : Math.max(-24, sheetDragY * 0.18)}px)`,
              transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              maxHeight: '88vh',
              padding: '0.65rem 1.15rem calc(1.25rem + env(safe-area-inset-bottom, 0px))'
            }}
          >
            {/* Smooth Drag Handle Area */}
            <div
              className="bottom-sheet-handle-bar"
              style={{ touchAction: 'none' }}
              onTouchStart={(e) => { if (!createStoreLoading) handleSheetDragStart(e.touches[0].clientY); }}
              onTouchMove={(e) => { if (!createStoreLoading) handleSheetDragMove(e.touches[0].clientY); }}
              onTouchEnd={() => handleSheetDragEnd('create_store')}
              onMouseDown={(e) => { if (!createStoreLoading) handleSheetDragStart(e.clientY); }}
              onMouseMove={(e) => { if (!createStoreLoading) handleSheetDragMove(e.clientY); }}
              onMouseUp={() => handleSheetDragEnd('create_store')}
            >
              <div className="bottom-sheet-handle" />
            </div>

            {/* Header (Clean — zero X close button per mobile bottom-sheet standard) */}
            <div
              className="bottom-sheet-header"
              style={{ touchAction: 'none' }}
              onTouchStart={(e) => { if (!createStoreLoading) handleSheetDragStart(e.touches[0].clientY); }}
              onTouchMove={(e) => { if (!createStoreLoading) handleSheetDragMove(e.touches[0].clientY); }}
              onTouchEnd={() => handleSheetDragEnd('create_store')}
              onMouseDown={(e) => { if (!createStoreLoading) handleSheetDragStart(e.clientY); }}
              onMouseMove={(e) => { if (!createStoreLoading) handleSheetDragMove(e.clientY); }}
              onMouseUp={() => handleSheetDragEnd('create_store')}
            >
              <div className="bottom-sheet-title-box">
                <Plus size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                <div>
                  <h3 id="mobile-create-store-title" className="bottom-sheet-title">Buat Profil Katalog Baru</h3>
                </div>
              </div>
            </div>

            {createStoreError && (
              <div
                role="alert"
                aria-live="assertive"
                style={{ margin: '0.5rem 0.15rem 0', padding: '0.65rem 0.85rem', borderRadius: '0.6rem', backgroundColor: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', color: 'var(--status-danger-text, #b91c1c)', fontSize: '0.75rem', fontWeight: 600 }}
              >
                {createStoreError}
              </div>
            )}

            {/* Scrollable Form Body */}
            <div className="bottom-sheet-scrollable-body" style={{ maxHeight: '58vh', padding: '0.65rem 0.15rem', overscrollBehavior: 'contain' }}>
              <form id="create-store-mobile-form" noValidate onSubmit={handleCreateStoreSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {/* Nama Usaha */}
                <div className="form-group" style={{ marginBottom: 0 }} data-field-key="create_store_store_name">
                  <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.3rem' }}>
                    Nama Katalog / Brand / Usaha *
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    aria-invalid={Boolean(createStoreFieldErrors.store_name)}
                    disabled={createStoreLoading}
                    placeholder="Contoh: Studio Foto Kayu, Kedai Kopi Dua"
                    value={createStoreForm.store_name}
                    onChange={(e) => {
                      const name = e.target.value;
                      const prevAuto = deriveAutoStoreSlug(createStoreForm.store_name || '');
                      const shouldAutoUpdateSlug = !createStoreForm.store_slug || createStoreForm.store_slug === prevAuto;
                      const nextSlug = shouldAutoUpdateSlug ? deriveAutoStoreSlug(name) : createStoreForm.store_slug;
                      setCreateStoreForm((prev: any) => ({
                        ...prev,
                        store_name: name,
                        store_slug: nextSlug
                      }));
                      if (createStoreFieldErrors.store_name || createStoreFieldErrors.store_slug) {
                        setCreateStoreFieldErrors((prev: any) => ({ ...prev, store_name: undefined, store_slug: undefined }));
                      }
                      if (shouldAutoUpdateSlug) checkCreateStoreSlug(nextSlug);
                    }}
                    style={{ fontSize: '0.85rem', padding: '0.65rem 0.85rem', borderRadius: '0.6rem', ...catalogInvalidInputStyle(createStoreFieldErrors.store_name) }}
                  />
                  <CatalogFieldError message={createStoreFieldErrors.store_name} />
                </div>

                {/* URL Toko / Slug */}
                <div className="form-group" style={{ marginBottom: 0 }} data-field-key="create_store_store_slug">
                  <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.3rem' }}>
                    Link / URL Katalog *
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      className="form-input"
                      aria-invalid={Boolean(createStoreFieldErrors.store_slug)}
                      disabled={createStoreLoading}
                      placeholder="nama-katalog"
                      value={createStoreForm.store_slug}
                      onChange={(e) => {
                        const slugVal = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '');
                        setCreateStoreForm((prev: any) => ({ ...prev, store_slug: slugVal }));
                        if (createStoreFieldErrors.store_slug) setCreateStoreFieldErrors((prev: any) => ({ ...prev, store_slug: undefined }));
                        checkCreateStoreSlug(slugVal);
                      }}
                      style={{
                        fontSize: '0.85rem',
                        padding: '0.65rem 0.85rem',
                        borderRadius: '0.6rem',
                        borderColor: createStoreFieldErrors.store_slug ? 'var(--danger)' : createStoreSlugStatus?.available === true ? 'var(--primary)' : createStoreSlugStatus?.available === false ? 'var(--danger)' : undefined,
                        ...catalogInvalidInputStyle(createStoreFieldErrors.store_slug)
                      }}
                    />
                  </div>
                  <CatalogFieldError message={createStoreFieldErrors.store_slug} />
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.25rem', fontSize: '0.68rem' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>
                      catavor.com/<strong>{createStoreForm.store_slug || 'nama-katalog'}</strong>
                    </span>
                    {createStoreSlugChecking && <span style={{ color: 'var(--text-secondary)' }}>Mengecek...</span>}
                    {!createStoreSlugChecking && createStoreSlugStatus?.available === true && (
                      <span style={{ color: 'var(--primary)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                        <Check size={11} />
                        <span>Tersedia</span>
                      </span>
                    )}
                    {!createStoreSlugChecking && createStoreSlugStatus?.available === false && (
                      <span style={{ color: 'var(--danger)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                        <X size={11} />
                        <span>Sudah dipakai</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Slogan */}
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.3rem' }}>
                    Slogan / Deskripsi Singkat
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Contoh: Jasa Pemotretan & Event Kreatif"
                    value={createStoreForm.store_slogan}
                    onChange={(e) => setCreateStoreForm((prev: any) => ({ ...prev, store_slogan: e.target.value }))}
                    style={{ fontSize: '0.85rem', padding: '0.65rem 0.85rem', borderRadius: '0.6rem' }}
                  />
                </div>

                {/* Nomor WhatsApp */}
                <StoreWhatsAppField
                  id="mobile-overlay-create-store-whatsapp"
                  dataFieldKey="create_store_whatsapp_number"
                  surface="themed"
                  compact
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
                  reuseSuggestion={extractReusableStoreWhatsApp(userStores, storeSlug, settings?.whatsapp_number || settingsForm?.whatsapp_number)}
                />

                {/* Tema Visual Katalog */}
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
                    Tema Warna Tampilan
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.4rem' }}>
                    {PUBLIC_PALETTES.map(tm => {
                      const edge = tm.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)';
                      return (
                      <button
                        key={tm.id}
                        type="button"
                        onClick={() => setCreateStoreForm((prev: any) => ({ ...prev, store_theme: tm.id }))}
                        style={{
                          minHeight: '44px',
                          padding: '0.45rem 0.55rem',
                          borderRadius: '0.5rem',
                          border: createStoreForm.store_theme === tm.id ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: createStoreForm.store_theme === tm.id ? 'var(--primary-glow)' : 'var(--bg-deep)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', padding: '2px 3px', borderRadius: '5px', backgroundColor: tm.bgDeep, border: `1px solid ${edge}`, flexShrink: 0 }}>
                          <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: tm.bgCard, border: `1px solid ${edge}` }} />
                          <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: tm.primary }} />
                        </span>
                        <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tm.name}</span>
                      </button>
                      );
                    })}
                  </div>
                </div>
              </form>
            </div>

            {/* Action Buttons Container - Clean Compact Spacing */}
            <div style={{
              paddingTop: '0.65rem',
              borderTop: '1px solid var(--border-light)',
              marginTop: '0.35rem',
              display: 'flex',
              gap: '0.65rem',
              flexShrink: 0
            }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setShowCreateStoreModal(false)}
                disabled={createStoreLoading}
                style={{ flex: 1, minHeight: '44px', padding: '0.75rem', borderRadius: '0.75rem', fontSize: '0.84rem', fontWeight: 700, cursor: createStoreLoading ? 'not-allowed' : 'pointer' }}
              >
                Batal
              </button>
              <button
                type="submit"
                form="create-store-mobile-form"
                className="btn-primary"
                disabled={createStoreLoading || createStoreSlugChecking}
                style={{ flex: 2, minHeight: '44px', padding: '0.75rem', borderRadius: '0.75rem', fontSize: '0.84rem', fontWeight: 800, cursor: createStoreLoading ? 'not-allowed' : 'pointer', boxShadow: '0 4px 14px var(--primary-glow)' }}
              >
                {createStoreLoading ? 'Membuat Profil...' : 'Buat Katalog & Buka'}
              </button>
            </div>
          </div>
        </div>
        );
      })()}

{externalUrlWarning && (
        <ExternalLinkWarningModal
          url={externalUrlWarning}
          onClose={() => setExternalUrlWarning(null)}
        />
      )}

{archiveConfirmModal && (() => {
        const item = archiveConfirmModal.item;
        const targetActive = archiveConfirmModal.targetActive;
        const maxActive = storeQuota?.max_items ?? (settings.plan === 'free' ? 15 : -1);
        const currentActive = storeQuota?.active_items_count ?? faunas.filter((f: any) => (f as any).is_active !== false).length;
        const isQuotaExceeded = targetActive && maxActive !== -1 && currentActive >= maxActive;

        return (
          <div
            className="bottom-sheet-backdrop"
            style={{ zIndex: 100020 }}
            onClick={() => setArchiveConfirmModal(null)}
          >
            <div
              className={`bottom-sheet-content ${isSheetDragging ? 'is-dragging' : ''}`}
              onClick={(e) => e.stopPropagation()}
              style={{
                transform: `translateY(${sheetDragY >= 0 ? sheetDragY : Math.max(-24, sheetDragY * 0.18)}px)`,
                transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
                maxHeight: '88vh',
                padding: '0.65rem 0 calc(1.75rem + env(safe-area-inset-bottom, 16px)) 0',
                borderBottomLeftRadius: 0,
                borderBottomRightRadius: 0,
                width: '100%',
                display: 'flex',
                flexDirection: 'column'
              }}
            >
              <div
                className="bottom-sheet-handle-bar"
                onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
                onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
                onTouchEnd={() => handleSheetDragEnd('archive_confirm')}
                onMouseDown={(e) => handleSheetDragStart(e.clientY)}
                onMouseMove={(e) => handleSheetDragMove(e.clientY)}
                onMouseUp={() => handleSheetDragEnd('archive_confirm')}
                style={{ cursor: 'grab', touchAction: 'none' }}
              >
                <div className="bottom-sheet-handle" />
              </div>

              {/* Header */}
              <div
                className="bottom-sheet-header"
                onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
                onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
                onTouchEnd={() => handleSheetDragEnd('archive_confirm')}
                onMouseDown={(e) => handleSheetDragStart(e.clientY)}
                onMouseMove={(e) => handleSheetDragMove(e.clientY)}
                onMouseUp={() => handleSheetDragEnd('archive_confirm')}
                style={{
                  padding: '0 1.25rem 0.75rem',
                  borderBottom: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  touchAction: 'none',
                  cursor: 'grab'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flex: 1, minWidth: 0 }}>
                  <div style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    backgroundColor: isQuotaExceeded ? 'rgba(239, 68, 68, 0.14)' : (targetActive ? 'rgba(16, 185, 129, 0.14)' : 'rgba(245, 158, 11, 0.14)'),
                    border: `1px solid ${isQuotaExceeded ? 'rgba(239, 68, 68, 0.3)' : (targetActive ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)')}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: isQuotaExceeded ? '#ef4444' : (targetActive ? '#10b981' : '#f59e0b'),
                    flexShrink: 0
                  }}>
                    {isQuotaExceeded ? <AlertTriangle size={18} /> : (targetActive ? <CheckCircle2 size={18} /> : <Archive size={18} />)}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h3 style={{ fontSize: '0.98rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                      {isQuotaExceeded
                        ? 'Batas Kuota Katalog Penuh'
                        : (targetActive ? 'Aktifkan Item ke Katalog?' : 'Arsipkan Item Ini?')}
                    </h3>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.name}
                    </span>
                  </div>
                </div>
              </div>

              {/* Body */}
              <div style={{ padding: '1rem 1.25rem' }}>
                {isQuotaExceeded ? (
                  <div style={{
                    padding: '0.85rem',
                    borderRadius: '0.55rem',
                    backgroundColor: 'rgba(239, 68, 68, 0.08)',
                    border: '1px solid rgba(239, 68, 68, 0.25)',
                    fontSize: '0.78rem',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.5
                  }}>
                    Batas item aktif paket <strong>{storeQuota?.plan?.name || 'Anda'}</strong> ({maxActive} item) telah tercapai ({currentActive}/{maxActive} item). Silakan upgrade ke paket Pro atau arsipkan item lain terlebih dahulu.
                  </div>
                ) : (
                  <div style={{
                    padding: '0.85rem',
                    borderRadius: '0.55rem',
                    backgroundColor: targetActive ? 'rgba(16, 185, 129, 0.05)' : 'rgba(245, 158, 11, 0.05)',
                    border: targetActive ? '1px solid rgba(16, 185, 129, 0.2)' : '1px solid rgba(245, 158, 11, 0.2)',
                    fontSize: '0.78rem',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.55
                  }}>
                    {targetActive ? (
                      <ul style={{ margin: 0, paddingLeft: '1.15rem' }}>
                        <li>Item akan segera <strong>ditampilkan kembali</strong> di etalase katalog.</li>
                        <li>Calon pembeli dapat melihat dan memesan item ini.</li>
                        <li>Item ini akan menggunakan 1 kuota item aktif katalog Anda.</li>
                      </ul>
                    ) : (
                      <ul style={{ margin: 0, paddingLeft: '1.15rem' }}>
                        <li>Item akan <strong>disembunyikan dari etalase katalog</strong> publik.</li>
                        <li>Data, foto, dan varian <strong>tetap tersimpan aman</strong> di database.</li>
                        <li>Anda dapat mengaktifkannya kembali kapan saja melalui tab <strong>"Arsip"</strong>.</li>
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div style={{ padding: '0 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {isQuotaExceeded ? (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      setArchiveConfirmModal(null);
                      setActiveTab('admin');
                      setAdminSubTab('subscription');
                      const slug = storeSlug || getStoreSlug() || '';
                      if (slug) window.history.pushState({}, '', `/${slug}/admin/subscription`);
                    }}
                    style={{ padding: '0.7rem 1rem', fontSize: '0.84rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}
                  >
                    <Sparkles size={14} style={{ flexShrink: 0 }} />
                    <span>Lihat Paket Langganan</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-primary"
                    style={{
                      minHeight: '44px',
                      padding: '0.7rem 1rem',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      backgroundColor: targetActive ? 'var(--primary)' : '#b45309',
                      borderColor: targetActive ? 'var(--primary)' : '#b45309',
                      color: targetActive ? 'var(--on-primary, #ffffff)' : '#ffffff',
                      boxShadow: targetActive ? '0 2px 10px var(--primary-glow)' : '0 2px 10px rgba(180, 83, 9, 0.3)'
                    }}
                    onClick={() => {
                      const itemToToggle = archiveConfirmModal.item;
                      const nextStatus = archiveConfirmModal.targetActive;
                      setArchiveConfirmModal(null);
                      handleToggleActiveStatus(itemToToggle, nextStatus);
                    }}
                  >
                    {targetActive ? 'Ya, Aktifkan Item' : 'Ya, Arsipkan Item'}
                  </button>
                )}
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setArchiveConfirmModal(null)}
                  style={{ padding: '0.65rem 1rem', fontSize: '0.82rem', fontWeight: 600 }}
                >
                  Batal
                </button>
              </div>
            </div>
          </div>
        );
      })()}

{showDiscardConfirmSheet && (
        <div
          className="bottom-sheet-backdrop"
          style={{ zIndex: 100010 }}
          onClick={() => setShowDiscardConfirmSheet(false)}
        >
          <div
            className={`bottom-sheet-content ${isSheetDragging ? 'is-dragging' : ''}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: `translateY(${sheetDragY >= 0 ? sheetDragY : Math.max(-24, sheetDragY * 0.18)}px)`,
              transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              maxHeight: '88vh',
              padding: '0.65rem 0 calc(1.75rem + env(safe-area-inset-bottom, 16px)) 0',
              borderBottomLeftRadius: 0,
              borderBottomRightRadius: 0,
              width: '100%',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            {/* Smooth Drag Handle Area */}
            <div
              className="bottom-sheet-handle-bar"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('discard_confirm')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('discard_confirm')}
            >
              <div className="bottom-sheet-handle" />
            </div>

            {/* Header (Interactive Drag Area with Icon & Title) */}
            <div
              className="bottom-sheet-header"
              style={{
                padding: '0 1.25rem 0.75rem',
                borderBottom: '1px solid var(--border-light)',
                cursor: 'grab',
                touchAction: 'none',
                userSelect: 'none'
              }}
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('discard_confirm')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('discard_confirm')}
            >
              <div className="bottom-sheet-title-box" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(245, 158, 11, 0.14)',
                  border: '1px solid rgba(245, 158, 11, 0.28)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <AlertTriangle size={18} color="#f59e0b" />
                </div>
                <div>
                  <h3 className="bottom-sheet-title" style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800 }}>
                    Perubahan Belum Disimpan
                  </h3>
                </div>
              </div>
            </div>

            {/* Sheet Body Content */}
            <div style={{ padding: '1rem 1.25rem 0.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <p style={{
                margin: 0,
                fontSize: '0.85rem',
                color: 'var(--text-secondary)',
                lineHeight: 1.45
              }}>
                Ada data atau gambar yang belum disimpan. Simpan perubahan Anda sekarang atau buang perubahan sebelum meninggalkan formulir?
              </p>

              {/* Action Buttons Stack */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.35rem' }}>
                {/* Primary: Simpan Perubahan */}
                <button
                  type="button"
                  onClick={handleMobileConfirmSaveAndExit}
                  style={{
                    height: '46px',
                    width: '100%',
                    borderRadius: '0.85rem',
                    backgroundColor: 'var(--primary)',
                    color: 'var(--on-primary, #ffffff)',
                    fontWeight: 700,
                    fontSize: '0.92rem',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    boxShadow: '0 4px 14px var(--primary-glow)',
                    WebkitTapHighlightColor: 'transparent'
                  }}
                >
                  <Save size={17} />
                  <span>Simpan Perubahan</span>
                </button>

                {/* Destructive: Buang Perubahan */}
                <button
                  type="button"
                  onClick={handleMobileConfirmDiscardAndExit}
                  style={{
                    height: '44px',
                    width: '100%',
                    borderRadius: '0.85rem',
                    backgroundColor: 'rgba(239, 68, 68, 0.08)',
                    border: '1px solid rgba(239, 68, 68, 0.28)',
                    color: 'var(--status-danger-text, #b91c1c)',
                    fontWeight: 600,
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
                    WebkitTapHighlightColor: 'transparent'
                  }}
                >
                  <Trash2 size={16} />
                  <span>Buang Perubahan</span>
                </button>

                {/* Cancel / Keep Editing */}
                <button
                  type="button"
                  onClick={() => setShowDiscardConfirmSheet(false)}
                  style={{
                    height: '44px',
                    width: '100%',
                    borderRadius: '0.85rem',
                    backgroundColor: 'transparent',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-secondary)',
                    fontWeight: 600,
                    fontSize: '0.86rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    WebkitTapHighlightColor: 'transparent'
                  }}
                >
                  <span>Lanjut Mengedit</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

{showExportSheet && (
        <div
          id="modal-export-catalog-mobile"
          className={`bottom-sheet-backdrop ${closingSheet === 'export_catalog' ? 'is-closing' : ''}`}
          onClick={() => {
            if (!isExportingCatalog) {
              closeSheetWithAnimation('export_catalog');
            }
          }}
        >
          <div
            className={`bottom-sheet-content ${closingSheet === 'export_catalog' ? 'is-closing' : ''} ${isSheetDragging ? 'is-dragging' : ''}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: `translateY(${sheetDragY >= 0 ? sheetDragY : Math.max(-24, sheetDragY * 0.18)}px)`,
              transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              padding: '0.65rem 0 0 0',
              background: 'var(--bg-card)'
            }}
          >
            {/* Drag Handle Bar (touch-action none) */}
            <div
              className="bottom-sheet-handle-bar"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('export_catalog')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('export_catalog')}
            >
              <div className="bottom-sheet-handle" />
            </div>

            {/* Header: Clean & professional, NO 'X' button per Rule 7.A */}
            <div
              className="bottom-sheet-header"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={() => handleSheetDragEnd('export_catalog')}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={() => handleSheetDragEnd('export_catalog')}
              style={{ padding: '0 1.25rem 0.75rem' }}
            >
              <div className="bottom-sheet-title-box">
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--primary-glow)',
                    border: '1px solid var(--border-light)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--primary)',
                    flexShrink: 0
                  }}
                >
                  <HardDriveDownload size={19} />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h3
                    className="bottom-sheet-title"
                    style={{
                      margin: 0,
                      fontSize: '0.98rem',
                      fontWeight: 800,
                      color: 'var(--text-primary)',
                      lineHeight: 1.25
                    }}
                  >
                    Ekspor Data Item Katalog
                  </h3>
                  <span
                    style={{
                      margin: '0.2rem 0 0',
                      fontSize: '0.73rem',
                      color: 'var(--text-secondary)',
                      display: 'block',
                      lineHeight: 1.35,
                      whiteSpace: 'normal',
                      overflowWrap: 'break-word'
                    }}
                  >
                    Unduh daftar produk & inventaris katalog Anda
                  </span>
                </div>
              </div>
            </div>

            {/* Body: Scrollable with touch containment */}
            <div
              className="bottom-sheet-scrollable-body"
              style={{
                padding: '0.85rem 1.15rem 0.65rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.65rem'
              }}
            >
              {/* Option 1: CSV / Excel */}
              <div
                id="btn-option-csv-mobile"
                className={`bottom-sheet-item ${exportFormat === 'csv' ? 'active' : ''}`}
                onClick={() => setExportFormat('csv')}
                style={{
                  padding: '0.85rem 0.95rem',
                  borderRadius: '0.85rem',
                  cursor: 'pointer',
                  alignItems: 'flex-start',
                  border: exportFormat === 'csv' ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                  backgroundColor: exportFormat === 'csv' ? 'var(--primary-glow)' : 'var(--bg-deep)'
                }}
              >
                <div className="bottom-sheet-item-left" style={{ alignItems: 'flex-start', gap: '0.75rem' }}>
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '0.55rem',
                      backgroundColor: 'rgba(16, 185, 129, 0.14)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#10b981',
                      flexShrink: 0,
                      marginTop: '0.1rem'
                    }}
                  >
                    <FileSpreadsheet size={16} />
                  </div>
                  <div className="bottom-sheet-item-col">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <span className="bottom-sheet-item-name" style={{ fontSize: '0.88rem', fontWeight: 800 }}>
                        Format CSV (Microsoft Excel)
                      </span>
                      <span className="bottom-sheet-item-badge">Spreadsheet</span>
                    </div>
                    <p className="bottom-sheet-item-desc" style={{ margin: '0.25rem 0 0', fontSize: '0.73rem', lineHeight: 1.45 }}>
                      Tabel produk terstruktur (ID, nama, tipe, kategori, harga, stok, spesifikasi). Dilengkapi UTF-8 BOM untuk Excel &amp; Google Sheets.
                    </p>
                  </div>
                </div>
                <div
                  className={`bottom-sheet-radio ${exportFormat === 'csv' ? 'selected' : ''}`}
                  style={{ marginTop: '0.2rem' }}
                >
                  {exportFormat === 'csv' && <Check size={14} strokeWidth={2.5} />}
                </div>
              </div>

              {/* Option 2: JSON Items */}
              <div
                id="btn-option-json-mobile"
                className={`bottom-sheet-item ${exportFormat === 'json' ? 'active' : ''}`}
                onClick={() => setExportFormat('json')}
                style={{
                  padding: '0.85rem 0.95rem',
                  borderRadius: '0.85rem',
                  cursor: 'pointer',
                  alignItems: 'flex-start',
                  border: exportFormat === 'json' ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                  backgroundColor: exportFormat === 'json' ? 'var(--primary-glow)' : 'var(--bg-deep)'
                }}
              >
                <div className="bottom-sheet-item-left" style={{ alignItems: 'flex-start', gap: '0.75rem' }}>
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '0.55rem',
                      backgroundColor: 'var(--primary-glow)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--primary)',
                      flexShrink: 0,
                      marginTop: '0.1rem'
                    }}
                  >
                    <FileCode size={16} />
                  </div>
                  <div className="bottom-sheet-item-col">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <span className="bottom-sheet-item-name" style={{ fontSize: '0.88rem', fontWeight: 800 }}>
                        Format JSON (Data Item Produk)
                      </span>
                      <span className="bottom-sheet-item-badge">JSON Raw</span>
                    </div>
                    <p className="bottom-sheet-item-desc" style={{ margin: '0.25rem 0 0', fontSize: '0.73rem', lineHeight: 1.45 }}>
                      Salinan digital teknis berisi seluruh data produk, varian harga, galeri media, dan atribut spesifikasi domain untuk integrasi atau arsip.
                    </p>
                  </div>
                </div>
                <div
                  className={`bottom-sheet-radio ${exportFormat === 'json' ? 'selected' : ''}`}
                  style={{ marginTop: '0.2rem' }}
                >
                  {exportFormat === 'json' && <Check size={14} strokeWidth={2.5} />}
                </div>
              </div>
            </div>

            {/* Sticky Footer: Action Row in Thumb Resting Zone */}
            <div
              className="bottom-sheet-sticky-footer"
              style={{
                padding: '0.75rem 1.15rem max(1.15rem, env(safe-area-inset-bottom))',
                backgroundColor: 'var(--bg-deep)',
                borderTop: '1px solid var(--border-light)',
                display: 'flex',
                gap: '0.65rem'
              }}
            >
              <button
                type="button"
                className="btn-secondary"
                disabled={isExportingCatalog}
                onClick={() => {
                  closeSheetWithAnimation('export_catalog');
                }}
                style={{
                  flex: 1,
                  minHeight: '44px',
                  padding: '0.65rem 1rem',
                  borderRadius: '0.65rem',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: isExportingCatalog ? 'not-allowed' : 'pointer'
                }}
              >
                Tutup
              </button>
              <button
                type="button"
                id="btn-confirm-export-mobile"
                className="btn-primary"
                disabled={isExportingCatalog}
                onClick={() => handleExportCatalog(exportFormat)}
                style={{
                  flex: 1.6,
                  minHeight: '44px',
                  padding: '0.65rem 1rem',
                  borderRadius: '0.65rem',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  cursor: isExportingCatalog ? 'not-allowed' : 'pointer',
                  boxShadow: '0 4px 14px var(--primary-glow)'
                }}
              >
                {isExportingCatalog ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Mengunduh...</span>
                  </>
                ) : (
                  <>
                    {exportFormat === 'csv' ? <FileSpreadsheet size={16} /> : <FileCode size={16} />}
                    <span>Unduh {exportFormat.toUpperCase()}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

{Boolean(gatewayActivationSuccess) && (
<GatewayActivationSuccessModal
        data={gatewayActivationSuccess}
        device="mobile"
        onClose={() => setGatewayActivationSuccess(null)}
        onManageSubscription={() => {
          setAdminSubTab('subscription');
        }}
      />
)}

{Boolean(gatewayOrderTerminal) && (
<GatewayOrderTerminalModal
        data={gatewayOrderTerminal}
        device="mobile"
        onClose={() => setGatewayOrderTerminal(null)}
        onRetryUpgrade={() => {
          setAdminSubTab('subscription');
        }}
      />
)}

{Boolean(pendingNotifDelete) && (
<React.Suspense fallback={null}><MobileNotificationDeleteSheet
        action={pendingNotifDelete}
        onClose={() => setPendingNotifDelete(null)}
        onConfirm={(act) => {
          setPendingNotifDelete(null);
          if (act.kind === 'single') {
            handleDismissNotification(act.id);
          } else {
            handleClearReadNotifications();
          }
        }}
      /></React.Suspense>
)}
    </>
  );
};

export default MobileOverlaySheets;
