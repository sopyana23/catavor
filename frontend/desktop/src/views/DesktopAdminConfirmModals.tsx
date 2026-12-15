import React from 'react';
import { DesktopCustomSelect } from '../components/DesktopCustomSelect';
import apiClient, { API_BASE } from '../utils/apiClient';
import { AlertTriangle, Archive, CheckCircle2, Edit3, Info, Loader2, Save, Sparkles, Trash2, X } from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopAdminConfirmModalsProps {
  archiveConfirmModal: any;
  checkAuthResponse: any;
  crudLoading: any;
  deleteMasterModalData: { field: string; value: string; selectedReplacement: string; replacementOptions: string[]; [key: string]: any } | null;
  faunas: any[];
  getAuthHeaders: any;
  getStoreSlug: () => string | null;
  handleConfirmDiscardAndExit: any;
  handleDesktopConfirmSaveAndExit: any;
  handleExecuteProductDelete: any;
  handleRenameMasterOption: (...args: any[]) => any;
  handleToggleActiveStatus: (item: any, next: boolean) => any;
  isDeletingItem: any;
  itemToDelete: any;
  loadData: any;
  masterCategoryContextTab: any;
  renameMasterModalData: { field: string; fieldLabel: string; oldValue: string; newValue: string; [key: string]: any } | null;
  setAdminTab: FlexibleSetter;
  setArchiveConfirmModal: FlexibleSetter;
  setCrudLoading: FlexibleSetter;
  setDeleteMasterModalData: FlexibleSetter;
  setItemToDelete: FlexibleSetter;
  setRenameMasterModalData: FlexibleSetter;
  setShowDiscardConfirmModal: FlexibleSetter;
  settings: any;
  showDiscardConfirmModal: any;
  showToast: (message: string, type?: 'success' | 'error' | 'info', actionLabel?: string, onAction?: () => void) => void;
  storeQuota: any;
  syncMasterOptionsFromStore: any;
}

export const DesktopAdminConfirmModals: React.FC<DesktopAdminConfirmModalsProps> = ({
  archiveConfirmModal,
  checkAuthResponse,
  crudLoading,
  deleteMasterModalData,
  faunas,
  getAuthHeaders,
  getStoreSlug,
  handleConfirmDiscardAndExit,
  handleDesktopConfirmSaveAndExit,
  handleExecuteProductDelete,
  handleRenameMasterOption,
  handleToggleActiveStatus,
  isDeletingItem,
  itemToDelete,
  loadData,
  masterCategoryContextTab,
  renameMasterModalData,
  setAdminTab,
  setArchiveConfirmModal,
  setCrudLoading,
  setDeleteMasterModalData,
  setItemToDelete,
  setRenameMasterModalData,
  setShowDiscardConfirmModal,
  settings,
  showDiscardConfirmModal,
  showToast,
  storeQuota,
  syncMasterOptionsFromStore
}) => {
  return (
    <>
{archiveConfirmModal && (() => {
        const item = archiveConfirmModal.item;
        const targetActive = archiveConfirmModal.targetActive;
        const maxActive = storeQuota?.max_items ?? (settings.plan === 'free' ? 15 : -1);
        const currentActive = storeQuota?.active_items_count ?? faunas.filter(f => (f as any).is_active !== false).length;
        const isQuotaExceeded = targetActive && maxActive !== -1 && currentActive >= maxActive;

        return (
          <div className="modal-overlay" onClick={() => setArchiveConfirmModal(null)} style={{ zIndex: 9999 }}>
            <div 
              role="dialog"
              aria-modal="true"
              aria-labelledby="desktop-archive-confirm-title"
              className="glass-panel animate-scale-up" 
              onClick={(e) => e.stopPropagation()} 
              style={{ 
                maxWidth: '460px', 
                width: '90%', 
                padding: '1.75rem', 
                borderRadius: '1rem', 
                border: targetActive ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(245, 158, 11, 0.3)', 
                backgroundColor: 'var(--bg-card)', 
                position: 'relative', 
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.85)' 
              }}
            >
              <button 
                type="button" 
                className="modal-close-btn" 
                aria-label="Tutup dialog arsip item"
                onClick={() => setArchiveConfirmModal(null)}
                style={{ position: 'absolute', top: '1rem', right: '1rem' }}
              >
                <X size={18} />
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '1.1rem' }}>
                <div style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  backgroundColor: isQuotaExceeded ? 'rgba(239, 68, 68, 0.12)' : (targetActive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)'),
                  color: isQuotaExceeded ? 'var(--status-danger-text)' : (targetActive ? 'var(--status-success-text)' : 'var(--status-warning-text)')
                }}>
                  {isQuotaExceeded ? <AlertTriangle size={24} /> : (targetActive ? <CheckCircle2 size={24} /> : <Archive size={24} />)}
                </div>
                <div>
                  <h3 id="desktop-archive-confirm-title" style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                    {isQuotaExceeded 
                      ? 'Kuota Item Aktif Penuh'
                      : (targetActive ? 'Aktifkan Item ke Katalog?' : 'Arsipkan Item Ini?')}
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    {item.name}
                  </span>
                </div>
              </div>

              {isQuotaExceeded ? (
                <div style={{
                  padding: '0.85rem 1rem',
                  borderRadius: '0.65rem',
                  backgroundColor: 'rgba(239, 68, 68, 0.08)',
                  border: '1px solid rgba(239, 68, 68, 0.25)',
                  fontSize: '0.8rem',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.5,
                  marginBottom: '1.35rem'
                }}>
                  Batas item katalog aktif untuk paket <strong>{storeQuota?.plan?.name || 'Anda'}</strong> ({maxActive} item) telah tercapai ({currentActive}/{maxActive} item aktif). Silakan upgrade ke paket Pro atau arsipkan item lain untuk mengaktifkan item ini.
                </div>
              ) : (
                <div style={{
                  padding: '0.85rem 1rem',
                  borderRadius: '0.65rem',
                  backgroundColor: targetActive ? 'rgba(16, 185, 129, 0.05)' : 'rgba(245, 158, 11, 0.05)',
                  border: targetActive ? '1px solid rgba(16, 185, 129, 0.2)' : '1px solid rgba(245, 158, 11, 0.2)',
                  fontSize: '0.8rem',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.55,
                  marginBottom: '1.35rem'
                }}>
                  {targetActive ? (
                    <ul style={{ margin: 0, paddingLeft: '1.15rem' }}>
                      <li>Item akan segera <strong>ditampilkan kembali</strong> di etalase katalog publik Anda.</li>
                      <li>Calon pembeli dapat melihat spesifikasi item dan melakukan pemesanan via WhatsApp.</li>
                      <li>Item ini akan menggunakan 1 kuota item aktif katalog Anda.</li>
                    </ul>
                  ) : (
                    <ul style={{ margin: 0, paddingLeft: '1.15rem' }}>
                      <li>Item akan <strong>disembunyikan dari etalase publik</strong> dan tidak dapat dilihat oleh calon pembeli.</li>
                      <li>Seluruh data, foto, varian, dan riwayat pesanan <strong>tetap tersimpan aman</strong> di database.</li>
                      <li>Anda dapat mengaktifkannya kembali kapan saja melalui tab <strong>"Diarsipkan"</strong>.</li>
                    </ul>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.65rem', justifyContent: 'flex-end' }}>
                <button 
                  type="button" 
                  className="btn-secondary" 
                  onClick={() => setArchiveConfirmModal(null)}
                  style={{ padding: '0.45rem 1rem', fontSize: '0.82rem' }}
                >
                  Batal
                </button>
                {isQuotaExceeded ? (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      setArchiveConfirmModal(null);
                      setAdminTab('subscription');
                      const slug = getStoreSlug();
                      if (slug) window.history.pushState({}, '', `/${slug}/admin/subscription`);
                    }}
                    style={{ background: 'var(--primary)', color: 'var(--on-primary)', padding: '0.45rem 1.15rem', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <Sparkles size={14} style={{ flexShrink: 0 }} />
                    <span>Lihat Paket Langganan</span>
                  </button>
                ) : (
                  <button 
                    type="button" 
                    className="btn-primary"
                    style={{ 
                      padding: '0.45rem 1.15rem', 
                      fontSize: '0.82rem',
                      background: targetActive ? 'var(--primary)' : '#92400e',
                      color: targetActive ? 'var(--on-primary)' : '#fff',
                      borderColor: targetActive ? 'var(--primary)' : '#92400e',
                      boxShadow: targetActive ? '0 2px 10px var(--primary-glow)' : '0 2px 10px rgba(217, 119, 6, 0.3)'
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
              </div>
            </div>
          </div>
        );
      })()}
{itemToDelete && (
        <div className="modal-overlay" onClick={() => !isDeletingItem && setItemToDelete(null)} style={{ zIndex: 9999 }}>
          <div 
            role="dialog"
            aria-modal="true"
            aria-labelledby="desktop-delete-item-title"
            className="glass-panel animate-scale-up" 
            onClick={(e) => e.stopPropagation()} 
            style={{ 
              maxWidth: '460px', 
              width: '90%', 
              padding: '1.75rem', 
              borderRadius: '1rem', 
              border: '1px solid rgba(239, 68, 68, 0.3)', 
              backgroundColor: 'var(--bg-card)', 
              position: 'relative', 
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.85)' 
            }}
          >
            <button 
              type="button" 
              className="modal-close-btn" 
              aria-label="Tutup dialog hapus item"
              disabled={isDeletingItem}
              onClick={() => setItemToDelete(null)}
              style={{ position: 'absolute', top: '1rem', right: '1rem' }}
            >
              <X size={18} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '1.1rem' }}>
              <div style={{
                width: '46px',
                height: '46px',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                color: 'var(--status-danger-text)'
              }}>
                <Trash2 size={24} />
              </div>
              <div>
                <h3 id="desktop-delete-item-title" style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                  Hapus Item Permanen
                </h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0 0' }}>
                  Konfirmasi tindakan destruktif katalog
                </p>
              </div>
            </div>

            <div style={{
              backgroundColor: 'rgba(239, 68, 68, 0.05)',
              border: '1px solid rgba(239, 68, 68, 0.15)',
              borderRadius: '0.65rem',
              padding: '0.85rem 1rem',
              marginBottom: '1.25rem',
              fontSize: '0.84rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.5
            }}>
              Apakah Anda yakin ingin menghapus postingan <strong style={{ color: 'var(--text-primary)' }}>"{itemToDelete.name}"</strong>? Seluruh foto dan data terkait akan dihapus secara permanen dari server. Tindakan ini tidak dapat dibatalkan.
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button 
                type="button" 
                className="btn-secondary" 
                disabled={isDeletingItem}
                onClick={() => setItemToDelete(null)}
                style={{ padding: '0.45rem 1rem', fontSize: '0.82rem' }}
              >
                Batal
              </button>
              <button 
                type="button" 
                className="btn-primary"
                disabled={isDeletingItem}
                style={{ 
                  padding: '0.45rem 1.15rem', 
                  fontSize: '0.82rem',
                  background: '#b91c1c',
                  borderColor: '#b91c1c',
                  color: '#ffffff',
                  boxShadow: '0 2px 10px rgba(185, 28, 28, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
                onClick={handleExecuteProductDelete}
              >
                {isDeletingItem ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    <span>Ya, Hapus Permanen</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
{deleteMasterModalData && (
        <div className="modal-overlay" onClick={() => setDeleteMasterModalData(null)} style={{ zIndex: 9999 }}>
          <div role="dialog" aria-modal="true" aria-labelledby="desktop-delete-master-title" className="glass-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px', width: '90%', padding: '2rem', borderRadius: '1rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card)', position: 'relative', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.9)' }}>
            <button type="button" aria-label="Tutup dialog hapus opsi master" className="modal-close-btn" onClick={() => setDeleteMasterModalData(null)}>
              <X size={18} />
            </button>
            <h3 id="desktop-delete-master-title" style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '0.75rem', color: 'var(--status-danger-text)' }}>
              Konfirmasi Hapus Opsi Master
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1.25rem', lineHeight: '1.4' }}>
              Anda yakin ingin menghapus opsi <strong>"{deleteMasterModalData.value}"</strong>?
              Semua postingan fauna yang menggunakan opsi ini akan dialihkan ke opsi pengganti di bawah ini.
            </p>

            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
              <label className="form-label">Pilih Opsi Pengganti *</label>
              <DesktopCustomSelect
                value={deleteMasterModalData.selectedReplacement}
                onChange={(val) => setDeleteMasterModalData({
                  ...deleteMasterModalData,
                  selectedReplacement: val
                })}
                options={deleteMasterModalData.replacementOptions.map(opt => ({
                  value: opt,
                  label: opt
                }))}
                placeholder="Pilih Opsi Pengganti..."
                style={{ width: '100%', height: '42px' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
              <button 
                type="button" 
                className="btn-secondary" 
                onClick={() => setDeleteMasterModalData(null)}
              >
                Batal
              </button>
              <button 
                type="button" 
                className="btn-primary"
                style={{ background: '#b91c1c', borderColor: '#b91c1c', color: '#ffffff' }}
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
        </div>
      )}
{showDiscardConfirmModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowDiscardConfirmModal(false)}
          style={{
            zIndex: 10050,
            padding: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(0, 0, 0, 0.72)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)'
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi batalkan perubahan formulir"
            className="discard-modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '460px',
              width: '100%',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              borderRadius: '1.25rem',
              boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.06)',
              padding: '1.75rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem'
            }}
          >
            {/* Header with amber glowing warning icon */}
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
              <div style={{
                width: '48px',
                height: '48px',
                borderRadius: '1rem',
                backgroundColor: 'rgba(245, 158, 11, 0.12)',
                border: '1px solid rgba(245, 158, 11, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                boxShadow: '0 0 20px rgba(245, 158, 11, 0.18)'
              }}>
                <AlertTriangle size={24} color="#f59e0b" />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h3 style={{
                  margin: '0 0 0.35rem 0',
                  fontSize: '1.15rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  letterSpacing: '-0.01em'
                }}>
                  Perubahan Belum Disimpan
                </h3>
                <p style={{
                  margin: 0,
                  fontSize: '0.86rem',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.5
                }}>
                  Ada data atau gambar yang belum disimpan. Simpan perubahan Anda sekarang atau buang perubahan sebelum meninggalkan formulir?
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.35rem' }}>
              {/* Simpan Perubahan (Primary Action) */}
              <button
                type="button"
                onClick={handleDesktopConfirmSaveAndExit}
                style={{
                  height: '44px',
                  width: '100%',
                  borderRadius: '0.75rem',
                  background: 'var(--primary)',
                  color: 'var(--on-primary)',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  transition: 'all 0.15s ease',
                  boxShadow: '0 4px 14px var(--primary-glow)'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.opacity = '0.92'; }}
                onMouseLeave={(e) => { e.currentTarget.style.opacity = '1'; }}
              >
                <Save size={16} />
                <span>Simpan Perubahan</span>
              </button>

              <div style={{ display: 'flex', gap: '0.6rem' }}>
                {/* Buang Perubahan (Destructive) */}
                <button
                  type="button"
                  onClick={handleConfirmDiscardAndExit}
                  style={{
                    flex: 1,
                    height: '42px',
                    borderRadius: '0.75rem',
                    backgroundColor: 'rgba(239, 68, 68, 0.08)',
                    border: '1px solid rgba(239, 68, 68, 0.25)',
                    color: 'var(--status-danger-text)',
                    fontWeight: 600,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.16)';
                    e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.4)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)';
                    e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.25)';
                  }}
                >
                  <Trash2 size={15} />
                  <span>Buang Perubahan</span>
                </button>

                {/* Lanjut Mengedit (Cancel / Keep Editing) */}
                <button
                  type="button"
                  onClick={() => setShowDiscardConfirmModal(false)}
                  style={{
                    flex: 1,
                    height: '42px',
                    borderRadius: '0.75rem',
                    backgroundColor: 'transparent',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-secondary)',
                    fontWeight: 600,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--text-muted)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-light)'; }}
                >
                  <span>Lanjut Mengedit</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
{renameMasterModalData && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={() => setRenameMasterModalData(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="desktop-rename-master-title" className="glass-panel animate-scale-up" style={{ width: '100%', maxWidth: '480px', padding: '1.5rem', borderRadius: '1.25rem', border: '1px solid var(--border-light)', background: 'var(--bg-card)', color: 'var(--text-primary)', boxShadow: 'var(--shadow-lg)' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '0.85rem', borderBottom: '1px solid var(--border-light)', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Edit3 size={20} style={{ color: 'var(--primary)' }} />
                <span id="desktop-rename-master-title" style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  Ubah Nama {renameMasterModalData.fieldLabel}
                </span>
              </div>
              <button type="button" aria-label="Tutup dialog ubah nama" onClick={() => setRenameMasterModalData(null)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '0.25rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={18} /></button>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '0.4rem' }}>
                Nama Saat Ini:
              </label>
              <div style={{ padding: '0.5rem 0.75rem', borderRadius: '0.5rem', overflowWrap: 'anywhere', backgroundColor: 'var(--bg-inset)', color: 'var(--text-primary)', fontSize: '0.88rem', fontWeight: 600, marginBottom: '1rem', border: '1px solid var(--border-light)' }}>
                {renameMasterModalData.oldValue}
              </div>

              <label htmlFor="desktop-rename-master-input" style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.4rem' }}>
                Nama Baru:
              </label>
              <input 
                type="text" 
                id="desktop-rename-master-input" aria-label="Nama baru opsi master"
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
                style={{ width: '100%', borderColor: 'var(--text-muted)', padding: '0.65rem 0.85rem', fontSize: '0.9rem', borderRadius: '0.6rem' }}
              />
            </div>

            <div style={{ padding: '0.75rem', borderRadius: '0.6rem', backgroundColor: 'var(--primary-soft)', border: '1px solid var(--btn-secondary-border)', marginBottom: '1.25rem', display: 'flex', gap: '0.5rem' }}>
              <Info size={16} style={{ color: 'var(--primary-strong)', flexShrink: 0, marginTop: '2px' }} />
              <span style={{ fontSize: '0.75rem', color: 'var(--text-primary)', lineHeight: 1.4 }}>
                Perubahan nama ini akan otomatis disinkronkan ke seluruh item katalog yang menggunakan opsi ini secara aman.
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button type="button" className="btn-secondary" onClick={() => setRenameMasterModalData(null)} style={{ padding: '0.55rem 1rem', fontSize: '0.82rem' }}>
                Batal
              </button>
              <button 
                type="button" 
                className="btn-primary" 
                disabled={crudLoading || !renameMasterModalData.newValue.trim()} 
                onClick={() => handleRenameMasterOption(renameMasterModalData.field, renameMasterModalData.oldValue, renameMasterModalData.newValue)}
                style={{ background: 'var(--primary)', color: 'var(--on-primary)', padding: '0.55rem 1.25rem', fontSize: '0.82rem', fontWeight: 800 }}
              >
                {crudLoading ? 'Menyimpan...' : 'Simpan Nama Baru'}
              </button>
            </div>
          </div>
        </div>
      )}
</>
  );
};
