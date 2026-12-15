import React from 'react';
import { buildCouponInputProps } from '../../../../shared/coupon/couponInputProps';
import { CouponPlanScopePicker } from '../../../../shared/finance/CouponPlanScopePicker';
import { SUPPORT_TEMPLATE_CATEGORIES } from '../../../../shared/support/supportHelpers';
import { TabletCustomSelect } from '../../components/TabletCustomSelect';
import { AlertTriangle, Check, CheckCircle2, Database, Globe, Loader2, Lock, Package, Percent, Printer, RefreshCw, RotateCcw, ShieldAlert, Sparkles, Store as StoreIcon, Tag, Trash2, X, Zap } from 'lucide-react';

export interface TabletPlatformOverlayModalsProps {
  actionLoadingOrder: any;
  actionReason: any;
  bannedConfirmAcknowledged: any;
  bannedConfirmModalReport: any;
  cannedTemplates: any;
  confirmPortalAction: any;
  couponForm: any;
  couponPlanOptions: any;
  describeSubscriptionOrder: any;
  editingCoupon: any;
  editingTemplate: any;
  executeResetRekberDefaults: any;
  executingConfirmPortalAction: any;
  handleInsertCannedTemplate: any;
  handleSaveCoupon: any;
  handleSaveTemplate: any;
  handleUpdateOrderStatus: any;
  handleUpdateReportStatus: any;
  isDark: any;
  isSavingSettings: any;
  isSubmittingModeration: any;
  loadingCouponPlans: any;
  moderationAction: any;
  moderationStatus: any;
  officialReason?: any;
  orders: any;
  rejectionReason: any;
  reports: any;
  savingCoupon: any;
  savingTemplate: any;
  selectedOrder: any;
  selectedOrderId: any;
  selectedReceiptOrder: any;
  selectedReportDetail: any;
  selectedReportId: any;
  setBannedConfirmAcknowledged: any;
  setBannedConfirmModalReport: any;
  setConfirmPortalAction: any;
  setCouponForm: any;
  setExecutingConfirmPortalAction: any;
  setOfficialReason?: any;
  setRejectionReason: any;
  setSelectedReceiptOrder: any;
  setShowCannedModal: any;
  setShowCouponModal: any;
  setShowModerationConfirmModal: any;
  setShowRejectModal: any;
  setShowResetRekberConfirmModal: any;
  setShowTemplateFormModal: any;
  setTemplateForm: any;
  showCannedModal: any;
  showCouponModal: any;
  showModerationConfirmModal: any;
  showRejectModal: any;
  showResetRekberConfirmModal: any;
  showTemplateFormModal: any;
  suspendDurationDays?: any;
  templateForm: any;
}

export const TabletPlatformOverlayModals: React.FC<TabletPlatformOverlayModalsProps> = ({
  actionLoadingOrder,
  actionReason,
  bannedConfirmAcknowledged,
  bannedConfirmModalReport,
  cannedTemplates,
  confirmPortalAction,
  couponForm,
  couponPlanOptions,
  describeSubscriptionOrder,
  editingCoupon,
  editingTemplate,
  executeResetRekberDefaults,
  executingConfirmPortalAction,
  handleInsertCannedTemplate,
  handleSaveCoupon,
  handleSaveTemplate,
  handleUpdateOrderStatus,
  handleUpdateReportStatus,
  isDark,
  isSavingSettings,
  isSubmittingModeration,
  loadingCouponPlans,
  moderationAction,
  moderationStatus,
  officialReason,
  orders,
  rejectionReason,
  reports,
  savingCoupon,
  savingTemplate,
  selectedOrder,
  selectedOrderId,
  selectedReceiptOrder,
  selectedReportDetail,
  selectedReportId,
  setBannedConfirmAcknowledged,
  setBannedConfirmModalReport,
  setConfirmPortalAction,
  setCouponForm,
  setExecutingConfirmPortalAction,
  setOfficialReason,
  setRejectionReason,
  setSelectedReceiptOrder,
  setShowCannedModal,
  setShowCouponModal,
  setShowModerationConfirmModal,
  setShowRejectModal,
  setShowResetRekberConfirmModal,
  setShowTemplateFormModal,
  setTemplateForm,
  showCannedModal,
  showCouponModal,
  showModerationConfirmModal,
  showRejectModal,
  showResetRekberConfirmModal,
  showTemplateFormModal,
  suspendDurationDays,
  templateForm,
}) => {
  return (
    <>
      {showRejectModal && (() => {
        const targetOrd = selectedOrder || orders.find((o: any) => o.id === selectedOrderId);
        const rDesc = targetOrd ? describeSubscriptionOrder(targetOrd) : null;
        const isRevokingActivePlan = Boolean(rDesc?.isActive);
        const revokeReasonMissing = isRevokingActivePlan && !String(rejectionReason || '').trim();
        return (
          <div
            onClick={() => { if (!actionLoadingOrder) setShowRejectModal(false); }}
            style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.65)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}>
            <div
              role="dialog"
              aria-modal="true"
              aria-label={isRevokingActivePlan ? 'Cabut Paket Aktif' : 'Tolak atau Batalkan Pesanan'}
              onClick={(e) => e.stopPropagation()}
              style={{
              width: '100%',
              maxWidth: '520px',
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1rem',
              border: `1px solid ${isRevokingActivePlan ? 'rgba(239, 68, 68, 0.45)' : 'var(--border-light)'}`,
              padding: '1.5rem',
              boxShadow: '0 20px 40px rgba(0,0,0,0.4)'
            }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: '0 0 0.45rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertTriangle size={18} color="#ef4444" />
                <span>
                  {isRevokingActivePlan
                    ? `Cabut Paket Aktif #${rDesc ? rDesc.orderNumber : selectedOrderId}`
                    : `Tolak / Batalkan Pesanan #${rDesc ? rDesc.orderNumber : selectedOrderId}`}
                </span>
              </h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 0.85rem 0', lineHeight: 1.45 }}>
                {rDesc
                  ? isRevokingActivePlan
                    ? `Anda akan mencabut paket aktif ${rDesc.planLabel} pada toko ${rDesc.storeName}. Tuliskan alasan pencabutan resmi agar merchant memahami dasar keputusan ini:`
                    : `Anda akan menolak pesanan paket ${rDesc.planLabel} dari toko ${rDesc.storeName} (${rDesc.configBadge.label}). Tuliskan alasan penolakan agar merchant dapat menindaklanjuti:`
                  : 'Tuliskan alasan penolakan bukti pembayaran agar merchant dapat mengunggah bukti valid.'}
              </p>

              {isRevokingActivePlan && (
                <div style={{
                  padding: '0.8rem 0.95rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  marginBottom: '0.85rem',
                  fontSize: '0.76rem',
                  lineHeight: 1.5,
                  color: 'var(--text-primary)'
                }}>
                  <strong style={{ display: 'block', color: isDark ? '#fca5a5' : '#b91c1c', marginBottom: '0.25rem' }}>
                    Peringatan Dampak Cabut Paket Aktif:
                  </strong>
                  <ul style={{ margin: 0, paddingLeft: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.2rem', color: 'var(--text-secondary)' }}>
                    <li>Paket Pro yang sedang aktif pada katalog ini segera dicabut dan kembali ke paket Starter (Free).</li>
                    <li>Badge Terverifikasi Pro dan hak kuota Pro dinonaktifkan dari etalase publik secara instan.</li>
                    <li>Keputusan pencabutan tercatat pada audit trail dan alasan resmi dikirim ke merchant.</li>
                  </ul>
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.75rem' }}>
                {(isRevokingActivePlan
                  ? [
                      'Pembayaran dibatalkan / chargeback / dana tidak valid',
                      'Aktivasi keliru atas permintaan tim keuangan',
                      'Pelanggaran ketentuan langganan / kupon',
                    ]
                  : [
                      'Bukti pembayaran tidak terbaca / buram',
                      'Nominal mutasi tidak sesuai tagihan',
                      'Dana belum masuk ke rekening / QRIS platform',
                      'Transaksi duplikat / kedaluwarsa'
                    ]
                ).map(preset => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectionReason(preset)}
                    style={{
                      padding: '0.32rem 0.65rem',
                      borderRadius: '999px',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      backgroundColor: rejectionReason === preset ? 'rgba(239, 68, 68, 0.16)' : 'var(--bg-deep)',
                      color: rejectionReason === preset ? '#ef4444' : 'var(--text-secondary)',
                      border: `1px solid ${rejectionReason === preset ? 'rgba(239, 68, 68, 0.4)' : 'var(--border-light)'}`,
                      cursor: 'pointer'
                    }}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <textarea
                required
                rows={3}
                value={rejectionReason}
                onChange={e => setRejectionReason(e.target.value)}
                placeholder={
                  isRevokingActivePlan
                    ? 'Wajib diisi: tuliskan alasan resmi pencabutan paket aktif...'
                    : 'Contoh: Bukti transfer tidak jelas / nominal tidak sesuai / nama pengirim berbeda'
                }
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  borderRadius: '0.5rem',
                  border: `1px solid ${revokeReasonMissing ? '#ef4444' : 'var(--border-light)'}`,
                  backgroundColor: 'var(--bg-deep)',
                  color: 'var(--text-primary)',
                  fontSize: '0.85rem',
                  boxSizing: 'border-box',
                  outline: 'none',
                  marginBottom: revokeReasonMissing ? '0.35rem' : '1.15rem'
                }}
              />
              {revokeReasonMissing && (
                <div style={{ fontSize: '0.72rem', color: '#ef4444', marginBottom: '0.9rem', fontWeight: 600 }}>
                  Alasan resmi wajib diisi sebelum mencabut paket aktif.
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    setShowRejectModal(false);
                    setRejectionReason('');
                  }}
                  style={{
                    minHeight: '44px',
                    padding: '0.55rem 1rem',
                    borderRadius: '0.55rem',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'transparent',
                    color: 'var(--text-muted)',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer'
                  }}
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={actionLoadingOrder || revokeReasonMissing}
                  onClick={() => {
                    if (selectedOrderId && !revokeReasonMissing) {
                      handleUpdateOrderStatus(selectedOrderId, 'rejected', rejectionReason.trim() || 'Ditolak oleh Admin Keuangan');
                    }
                  }}
                  style={{
                    minHeight: '44px',
                    padding: '0.55rem 1.25rem',
                    borderRadius: '0.55rem',
                    border: 'none',
                    backgroundColor: '#ef4444',
                    color: '#ffffff',
                    opacity: actionLoadingOrder || revokeReasonMissing ? 0.55 : 1,
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    whiteSpace: 'nowrap',
                    cursor: actionLoadingOrder || revokeReasonMissing ? 'not-allowed' : 'pointer'
                  }}
                >
                  {isRevokingActivePlan ? 'Ya, Cabut Paket Aktif' : 'Tolak Pesanan'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
      {selectedReceiptOrder && (() => {
        const recDesc = describeSubscriptionOrder(selectedReceiptOrder);
        return (
          <div
            onClick={() => setSelectedReceiptOrder(null)}
            style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.65)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}>
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Tanda Terima Resmi Pesanan"
              onClick={(e) => e.stopPropagation()}
              style={{
              width: '100%',
              maxWidth: '580px',
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1.25rem',
              border: '1px solid var(--border-light)',
              padding: '2rem',
              boxShadow: '0 25px 50px rgba(0,0,0,0.5)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem'
            }}>
              {/* Printable Receipt Area */}
              <div id="catavor-invoice-receipt" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px dashed var(--border-light)', paddingBottom: '1rem' }}>
                  <div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#10b981', letterSpacing: '0.05em' }}>
                      CATAVOR PLATFORM &bull; TANDA TERIMA RESMI
                    </div>
                    <h2 style={{ fontSize: '1.3rem', fontWeight: 900, margin: '0.25rem 0 0 0' }}>
                      Rincian Transaksi Langganan
                    </h2>
                  </div>
                  <div style={{
                    padding: '0.35rem 0.75rem',
                    borderRadius: '999px',
                    backgroundColor: recDesc.statusMeta.bg,
                    color: recDesc.statusMeta.color,
                    border: `1px solid ${recDesc.statusMeta.border}`,
                    fontSize: '0.72rem',
                    fontWeight: 900
                  }}>
                    {recDesc.statusMeta.label}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.85rem', fontSize: '0.82rem' }}>
                  <div>
                    <div style={{ color: 'var(--text-muted)' }}>Nomor Invoice</div>
                    <div style={{ fontWeight: 800, fontFamily: 'monospace' }}>#{recDesc.orderNumber}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted)' }}>Tanggal Transaksi</div>
                    <div style={{ fontWeight: 700 }}>{selectedReceiptOrder.created_at ? new Date(selectedReceiptOrder.created_at).toLocaleDateString('id-ID', { dateStyle: 'long' }) : '-'}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted)' }}>Katalog Merchant Penerima</div>
                    <div style={{ fontWeight: 800 }}>{recDesc.storeName}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted)' }}>Pelanggan / Pemilik</div>
                    <div style={{ fontWeight: 700 }}>{recDesc.customerName}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted)' }}>Paket Langganan</div>
                    <div style={{ fontWeight: 800, color: '#10b981' }}>{recDesc.planLabel}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted)' }}>Konfigurasi Pembayaran</div>
                    <div style={{ fontWeight: 800, color: recDesc.configBadge.color }}>{recDesc.configBadge.label}</div>
                  </div>
                </div>

                <div style={{ padding: '1rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Total Tagihan Akhir</span>
                    <span style={{ fontSize: '1.25rem', fontWeight: 900, color: '#10b981' }}>
                      {recDesc.finalAmount === 0 ? 'GRATIS (Rp 0)' : `Rp ${recDesc.finalAmount.toLocaleString('id-ID')}`}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                    Saluran: {recDesc.subChannelLabel}
                    {recDesc.gatewayRef ? ` • Ref: ${recDesc.gatewayRef}` : ''}
                    {recDesc.uniqueCode > 0 && recDesc.configType === 'manual_bank' ? ` • Kode Unik: +Rp ${recDesc.uniqueCode}` : ''}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', borderTop: '1px solid var(--border-light)', paddingTop: '1rem' }}>
                <button
                  type="button"
                  onClick={() => setSelectedReceiptOrder(null)}
                  style={{
                    minHeight: '44px',
                    padding: '0.55rem 1rem',
                    borderRadius: '0.55rem',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'transparent',
                    color: 'var(--text-muted)',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer'
                  }}
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  style={{
                    minHeight: '44px',
                    padding: '0.55rem 1.25rem',
                    borderRadius: '0.55rem',
                    border: 'none',
                    backgroundColor: 'var(--primary)',
                    color: 'var(--on-primary)',
                    fontWeight: 800,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem'
                  }}
                >
                  <Printer size={15} />
                  <span>Cetak Tanda Terima</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}
      {showCannedModal && (
        <div
          onClick={() => setShowCannedModal(false)}
          style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0,0,0,0.65)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          zIndex: 99999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem'
        }}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pilih Template Balasan Cepat"
            onClick={(e) => e.stopPropagation()}
            style={{
            width: '100%',
            maxWidth: '600px',
            maxHeight: '80vh',
            backgroundColor: 'var(--bg-card)',
            borderRadius: '1.25rem',
            border: '1px solid var(--border-light)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 25px 50px rgba(0,0,0,0.5)'
          }}>
            <div style={{
              padding: '1rem 1.5rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'var(--bg-deep)'
            }}>
              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: 800, margin: 0 }}>Template Respon Cepat CS</h3>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
                  Pilih makro jawaban untuk disisipkan langsung ke balasan tiket
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCannedModal(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {cannedTemplates.filter((tmpl: any) => tmpl.is_active !== false).length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                  Belum ada template balasan CS aktif terdaftar
                </div>
              ) : (
                cannedTemplates.filter((tmpl: any) => tmpl.is_active !== false).map((tmpl: any) => (
                  <div
                    key={tmpl.id}
                    onClick={() => handleInsertCannedTemplate(tmpl.content)}
                    style={{
                      padding: '0.85rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.35rem'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--primary)' }}>
                        {tmpl.title} {(tmpl.shortcut || tmpl.shortcut_code) && `(/${tmpl.shortcut || tmpl.shortcut_code})`}
                      </span>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', padding: '0.1rem 0.4rem', borderRadius: '4px', backgroundColor: 'var(--bg-card)' }}>
                        {tmpl.category?.toUpperCase() || 'UMUM'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.4, whiteSpace: 'pre-wrap' }}>
                      {tmpl.content}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      {showModerationConfirmModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            backgroundColor: 'rgba(0, 0, 0, 0.72)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
            animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSubmittingModeration) {
              setShowModerationConfirmModal(false);
              setBannedConfirmModalReport(null);
              setBannedConfirmAcknowledged(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi Moderasi Laporan"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '520px',
              maxHeight: '90vh',
              borderRadius: '1.25rem',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              boxShadow: '0 25px 50px rgba(0, 0, 0, 0.5), 0 0 30px rgba(239, 68, 68, 0.15)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxSizing: 'border-box'
            }}
          >
            {(() => {
              const activeRep = bannedConfirmModalReport || selectedReportDetail || reports.find((r: any) => r.id === selectedReportId);
              const isItemConfirm = (activeRep?.target_type === 'item') || (moderationAction === 'item_banned');
              const itemName = activeRep?.item_name || activeRep?.target_title;
              const storeTitle = activeRep?.store_title || activeRep?.target_store_name || 'Toko Katalog';
              const storeSlug = activeRep?.store_slug || activeRep?.target_store_slug;

              return (
                <>
                  {/* Modal Header Bar */}
                  <div
                    style={{
                      padding: '1.15rem 1.35rem',
                      borderBottom: '1px solid var(--border-light)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      backgroundColor: 'rgba(239, 68, 68, 0.05)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          width: '42px',
                          height: '42px',
                          borderRadius: '0.75rem',
                          backgroundColor: 'rgba(239, 68, 68, 0.15)',
                          border: '1px solid rgba(239, 68, 68, 0.35)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#ef4444',
                          flexShrink: 0
                        }}
                      >
                        <ShieldAlert size={22} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.25 }}>
                            {isItemConfirm ? 'Konfirmasi Banned Item' : 'Konfirmasi Banned Katalog'}
                          </h3>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '0.12rem 0.5rem',
                              borderRadius: '999px',
                              backgroundColor: 'rgba(239, 68, 68, 0.15)',
                              border: '1px solid rgba(239, 68, 68, 0.35)',
                              color: '#ef4444',
                              fontSize: '0.64rem',
                              fontWeight: 800,
                              textTransform: 'uppercase'
                            }}
                          >
                            <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#ef4444' }} />
                            Permanen
                          </span>
                        </div>
                        <p style={{ margin: '0.2rem 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          {isItemConfirm
                            ? 'Penghapusan seketika & brankas forensik 90 hari (tanpa banding)'
                            : 'Tindakan sanksi fatal, tidak dapat dibatalkan kembali'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Modal Body */}
                  <div
                    style={{
                      padding: '1.25rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1rem',
                      overflowY: 'auto',
                      flex: 1
                    }}
                  >
                    {/* Target Metadata Card */}
                    <div
                      style={{
                        padding: '0.9rem 1rem',
                        borderRadius: '0.85rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid rgba(239, 68, 68, 0.25)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.55rem'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                          {isItemConfirm ? 'Profil Item Terlapor' : 'Profil Katalog Terlapor'}
                        </span>
                        <span
                          style={{
                            fontSize: '0.68rem',
                            padding: '0.15rem 0.5rem',
                            borderRadius: '0.35rem',
                            backgroundColor: 'rgba(239, 68, 68, 0.12)',
                            color: '#ef4444',
                            fontWeight: 800,
                            fontFamily: 'monospace'
                          }}
                        >
                          #{activeRep?.report_number || `RPT-${activeRep?.id || '-'}`}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                        <div
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '0.6rem',
                            backgroundColor: 'rgba(239, 68, 68, 0.12)',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#ef4444',
                            flexShrink: 0,
                            marginTop: '2px'
                          }}
                        >
                          {isItemConfirm ? <Package size={17} /> : <StoreIcon size={17} />}
                        </div>

                        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                          <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.35, wordBreak: 'break-word' }}>
                            {isItemConfirm ? (itemName || (`Item ID: ${activeRep?.target_id || '-'}`)) : storeTitle}
                          </div>

                          {isItemConfirm ? (
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                              Dari Toko: <strong>{storeTitle}</strong> {storeSlug && <span style={{ fontFamily: 'monospace' }}>({storeSlug})</span>}
                            </div>
                          ) : storeSlug && (
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                              catavor.com/{storeSlug}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Impact Warning List */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                      <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        Dampak langsung dari eksekusi sanksi banned ini:
                      </span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {isItemConfirm ? (
                          <>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              <Trash2 size={14} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                              <span><strong>Soft-Delete & Lenyap dari Inventaris Toko:</strong> Item langsung dinonaktifkan dan dihapus dari etalase publik serta dashboard merchant.</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              <CheckCircle2 size={14} style={{ color: '#10b981', flexShrink: 0, marginTop: '2px' }} />
                              <span><strong>Pemulihan Kuota & Storage Seketika:</strong> Kuota item toko langsung kembali tersedia dan kapasitas storage dibebaskan (0 byte terhitung).</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              <Database size={14} style={{ color: '#38bdf8', flexShrink: 0, marginTop: '2px' }} />
                              <span><strong>Vault Forensik Kepatuhan 90 Hari (UU ITE & PP 71/2019):</strong> Berkas bukti digital dan media fisik item diamankan selama 90 hari sebelum pemusnahan permanen.</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              <Lock size={14} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '2px' }} />
                              <span><strong>Keputusan Final Tanpa Banding:</strong> Pemilik toko menerima notifikasi penetapan sanksi fatal tanpa hak pengajuan banding.</span>
                            </div>
                          </>
                        ) : (
                          <>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              <Trash2 size={14} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                              <span><strong>Purge Data Profil & Produk:</strong> Seluruh data produk, etalase, galeri foto, dan media fisik katalog akan dihapus/dibersihkan dari platform.</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              <Lock size={14} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                              <span><strong>Penguncian Slug Permanen:</strong> Slug <code style={{ wordBreak: 'break-all' }}>{storeSlug}</code> didaftarkan ke tabel <em>blacklisted_slugs</em> dan tidak dapat didaftarkan ulang.</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              <Globe size={14} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                              <span><strong>Respons 404 Server Publik:</strong> Pengunjung yang membuka alamat URL ini akan menerima tampilan Error 404 Default Platform.</span>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Official Reason Verification before Permanent Ban */}
                    {setOfficialReason && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          Alasan Resmi ke Merchant <span style={{ color: '#ef4444' }}>*</span>
                        </label>
                        <textarea
                          rows={2}
                          value={officialReason || ''}
                          onChange={(e) => setOfficialReason(e.target.value)}
                          placeholder="Alasan resmi yang akan dikirim ke pemilik katalog..."
                          style={{
                            width: '100%',
                            padding: '0.65rem 0.8rem',
                            borderRadius: '0.6rem',
                            border: `1px solid ${!String(officialReason || '').trim() ? '#ef4444' : 'var(--border-light)'}`,
                            backgroundColor: 'var(--bg-deep)',
                            color: 'var(--text-primary)',
                            fontSize: '0.8rem',
                            boxSizing: 'border-box',
                            resize: 'vertical'
                          }}
                        />
                      </div>
                    )}

                    {/* Acknowledgment Checkbox */}
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.65rem',
                        padding: '0.75rem 0.95rem',
                        borderRadius: '0.75rem',
                        backgroundColor: 'rgba(239, 68, 68, 0.08)',
                        border: '1px solid rgba(239, 68, 68, 0.3)',
                        cursor: 'pointer',
                        userSelect: 'none'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={bannedConfirmAcknowledged}
                        onChange={(e) => setBannedConfirmAcknowledged(e.target.checked)}
                        style={{ marginTop: '3px', accentColor: '#ef4444', width: '16px', height: '16px', cursor: 'pointer' }}
                      />
                      <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.4 }}>
                        {isItemConfirm
                          ? 'Saya telah memeriksa bukti investigasi dan mengonfirmasi tindakan Banned Permanen pada item ini.'
                          : 'Saya telah memeriksa bukti investigasi dan mengonfirmasi tindakan Banned Permanen katalog ini.'}
                      </span>
                    </label>
                  </div>

                  {/* Modal Footer Buttons */}
                  <div
                    style={{
                      display: 'flex',
                      gap: '0.75rem',
                      padding: '1rem 1.25rem',
                      borderTop: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)'
                    }}
                  >
                    <button
                      type="button"
                      disabled={isSubmittingModeration}
                      onClick={() => {
                        setShowModerationConfirmModal(false);
                        setBannedConfirmModalReport(null);
                        setBannedConfirmAcknowledged(false);
                      }}
                      style={{
                        flex: 1,
                        minHeight: '44px',
                        padding: '0.65rem 1rem',
                        borderRadius: '0.65rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'transparent',
                        color: 'var(--text-secondary)',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        cursor: isSubmittingModeration ? 'not-allowed' : 'pointer'
                      }}
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={!bannedConfirmAcknowledged || isSubmittingModeration || !String(officialReason || '').trim()}
                      onClick={() => {
                        if (!bannedConfirmAcknowledged || isSubmittingModeration || !String(officialReason || '').trim()) return;
                        const reportId = activeRep?.id;
                        setShowModerationConfirmModal(false);
                        if (reportId) {
                          handleUpdateReportStatus(
                            reportId,
                            moderationStatus,
                            moderationAction,
                            {
                              officialReason: String(officialReason || ''),
                              internalNotes: String(actionReason || ''),
                              suspendDurationDays: Number(suspendDurationDays) || 7,
                              applyEnforcement: true,
                            }
                          );
                        }
                      }}
                      style={{
                        flex: 1.35,
                        minHeight: '44px',
                        padding: '0.65rem 1rem',
                        borderRadius: '0.65rem',
                        border: 'none',
                        backgroundColor: bannedConfirmAcknowledged ? '#ef4444' : 'var(--bg-muted, #64748b)',
                        color: '#ffffff',
                        fontSize: '0.82rem',
                        fontWeight: 800,
                        cursor: (!bannedConfirmAcknowledged || isSubmittingModeration) ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.45rem',
                        boxShadow: bannedConfirmAcknowledged ? '0 4px 16px rgba(239, 68, 68, 0.35)' : 'none',
                        opacity: (!bannedConfirmAcknowledged || isSubmittingModeration) ? 0.6 : 1
                      }}
                    >
                      {isSubmittingModeration ? (
                        <RefreshCw size={15} className="animate-spin" />
                      ) : (
                        <ShieldAlert size={15} />
                      )}
                      <span>{isItemConfirm ? 'Ya, Banned & Hapus Item' : 'Ya, Banned Katalog'}</span>
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
      {showCouponModal && (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.7)',
                backdropFilter: 'blur(6px)',
                WebkitBackdropFilter: 'blur(6px)',
                zIndex: 10000,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '1.5rem',
                animation: 'fadeIn 0.2s ease'
              }}
              onClick={() => setShowCouponModal(false)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Kelola Kupon Promo"
                style={{
                  width: '100%',
                  maxWidth: '520px',
                  maxHeight: 'min(90dvh, 760px)',
                  backgroundColor: 'var(--bg-card)',
                  borderRadius: '1rem',
                  border: '1px solid var(--border-light)',
                  boxShadow: '0 20px 50px rgba(0, 0, 0, 0.4)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column'
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Modal Header */}
                <div style={{
                  padding: '1.1rem 1.5rem',
                  borderBottom: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexShrink: 0
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: 'rgba(16, 185, 129, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Tag size={20} color="#10b981" />
                    </div>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        {editingCoupon ? `Edit Kupon ${editingCoupon.code}` : 'Tambah Kupon Baru'}
                      </h3>
                      <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Konfigurasi voucher promosi untuk pendaftaran toko.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCouponModal(false)}
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '0.45rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'transparent',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Modal Form */}
                <form onSubmit={handleSaveCoupon} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1, overflow: 'hidden' }}>
                  <div style={{ padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', overflowY: 'auto', minHeight: 0, flex: 1, overscrollBehavior: 'contain' }}>
                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                      Kode Kupon (Wajib Huruf Besar/Angka) *
                    </label>
                    <input
                      {...buildCouponInputProps(
                        (val: any) => setCouponForm((prev: any) => ({ ...prev, code: val })),
                        { stripInvalidChars: true },
                      )}
                      required
                      placeholder="CONTOH: CATAVOR100"
                      value={couponForm.code}
                      style={{
                        width: '100%',
                        minHeight: '44px',
                        padding: '0.65rem 0.85rem',
                        borderRadius: '0.55rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)',
                        color: 'var(--text-primary)',
                        fontSize: '0.85rem',
                        textTransform: 'uppercase',
                        fontWeight: 800,
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                      Label / Deskripsi Kupon *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Gratis Uji Coba Pro 1 Tahun"
                      value={couponForm.label}
                      onChange={(e) => setCouponForm({ ...couponForm, label: e.target.value })}
                      style={{
                        width: '100%',
                        minHeight: '44px',
                        padding: '0.65rem 0.85rem',
                        borderRadius: '0.55rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)',
                        color: 'var(--text-primary)',
                        fontSize: '0.85rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  {/* Type selector */}
                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                      Tipe Diskon
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                      <button
                        type="button"
                        onClick={() => setCouponForm({ ...couponForm, type: 'discount' })}
                        style={{
                          minHeight: '44px',
                          borderRadius: '0.55rem',
                          border: couponForm.type === 'discount' ? '2px solid #10b981' : '1px solid var(--border-light)',
                          backgroundColor: couponForm.type === 'discount' ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-deep)',
                          color: couponForm.type === 'discount' ? '#10b981' : 'var(--text-muted)',
                          fontWeight: 700,
                          fontSize: '0.8rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.4rem',
                          cursor: 'pointer'
                        }}
                      >
                        <Percent size={15} />
                        <span>Potongan Nominal</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCouponForm({ ...couponForm, type: 'free', discount: 0 })}
                        style={{
                          minHeight: '44px',
                          borderRadius: '0.55rem',
                          border: couponForm.type === 'free' ? '2px solid #10b981' : '1px solid var(--border-light)',
                          backgroundColor: couponForm.type === 'free' ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-deep)',
                          color: couponForm.type === 'free' ? '#10b981' : 'var(--text-muted)',
                          fontWeight: 700,
                          fontSize: '0.8rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.4rem',
                          cursor: 'pointer'
                        }}
                      >
                        <Sparkles size={15} />
                        <span>Gratis 100% (Free)</span>
                      </button>
                    </div>
                  </div>

                  {couponForm.type === 'discount' && (
                    <div>
                      <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                        Nominal Potongan Harga (Rp) *
                      </label>
                      <input
                        type="number"
                        min="1000"
                        step="1000"
                        required
                        value={couponForm.discount}
                        onChange={(e) => setCouponForm({ ...couponForm, discount: Number(e.target.value) })}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.55rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          color: 'var(--text-primary)',
                          fontSize: '0.85rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                    <div>
                      <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                        Batas Pemakaian (0 = Bebas)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={couponForm.usage_limit}
                        onChange={(e) => setCouponForm({ ...couponForm, usage_limit: Number(e.target.value) })}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.55rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          color: 'var(--text-primary)',
                          fontSize: '0.85rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                        Tanggal Kedaluwarsa
                      </label>
                      <input
                        type="date"
                        value={couponForm.expires_at}
                        onChange={(e) => setCouponForm({ ...couponForm, expires_at: e.target.value })}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.55rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          color: 'var(--text-primary)',
                          fontSize: '0.85rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>
                  </div>

                  <CouponPlanScopePicker
                    value={couponForm.applicable_plans}
                    onChange={(nextPlans) => setCouponForm({ ...couponForm, applicable_plans: nextPlans })}
                    plans={couponPlanOptions}
                    loadingPlans={loadingCouponPlans}
                    isDark={isDark}
                    minTouchHeight={44}
                    surfaceColor="var(--bg-card)"
                    cardAltColor="var(--bg-deep)"
                    borderColor="var(--border-light)"
                    textPrimaryColor="var(--text-primary)"
                    textSecondaryColor="var(--text-muted)"
                  />

                  {/* Is Active */}
                  <label style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    cursor: 'pointer',
                    padding: '0.75rem 1rem',
                    borderRadius: '0.55rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)'
                  }}>
                    <input
                      type="checkbox"
                      checked={couponForm.is_active}
                      onChange={(e) => setCouponForm({ ...couponForm, is_active: e.target.checked })}
                      style={{ width: '18px', height: '18px', accentColor: '#10b981' }}
                    />
                    <div>
                      <strong style={{ fontSize: '0.82rem', color: 'var(--text-primary)', display: 'block' }}>Kupon Aktif</strong>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Kupon dapat langsung digunakan saat checkout toko.</span>
                    </div>
                  </label>
                  </div>

                  {/* Persistent Modal Actions */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', padding: '0.9rem 1.5rem', borderTop: '1px solid var(--border-light)', flexShrink: 0, backgroundColor: 'var(--bg-card)' }}>
                    <button
                      type="button"
                      onClick={() => setShowCouponModal(false)}
                      style={{
                        minHeight: '44px',
                        padding: '0 1.25rem',
                        borderRadius: '0.55rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'transparent',
                        color: 'var(--text-muted)',
                        fontSize: '0.84rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={savingCoupon}
                      style={{
                        minHeight: '44px',
                        padding: '0 1.5rem',
                        borderRadius: '0.55rem',
                        border: 'none',
                        backgroundColor: '#10b981',
                        color: '#ffffff',
                        fontSize: '0.84rem',
                        fontWeight: 800,
                        cursor: savingCoupon ? 'not-allowed' : 'pointer'
                      }}
                    >
                      {savingCoupon ? 'Menyimpan...' : (editingCoupon ? 'Simpan Perubahan' : 'Buat Kupon')}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
      {showTemplateFormModal && (
        <div
          onClick={() => setShowTemplateFormModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Formulir Template Balasan"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '560px',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1.25rem',
              border: '1px solid var(--border-light)',
              boxShadow: '0 20px 60px rgba(0, 0, 0, 0.35)',
              overflow: 'hidden'
            }}
          >
            {/* Modal Header */}
            <div style={{
              padding: '1.15rem 1.5rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'var(--bg-deep)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '0.65rem',
                  backgroundColor: 'rgba(139, 92, 246, 0.15)',
                  color: '#8b5cf6',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <Zap size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    {editingTemplate ? 'Edit Template Balasan CS' : 'Tambah Template Balasan CS'}
                  </h3>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    Konfigurasi pesan standar balasan cepat staf CS platform
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowTemplateFormModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: '0.35rem',
                  display: 'flex',
                  alignItems: 'center',
                  borderRadius: '0.45rem'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSaveTemplate} style={{ padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', overflowY: 'auto' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-secondary)' }}>
                    Judul Template <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {templateForm.title.length}/60
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={60}
                  value={templateForm.title}
                  onChange={e => setTemplateForm({ ...templateForm, title: e.target.value })}
                  placeholder="Contoh: Salam & Permintaan Screenshot Bukti"
                  required
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)',
                    fontSize: '0.82rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-secondary)', display: 'block', marginBottom: '0.35rem' }}>
                    Shortcut Cepat
                  </label>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#8b5cf6', fontWeight: 800, fontSize: '0.85rem' }}>
                      /
                    </span>
                    <input
                      type="text"
                      value={templateForm.shortcut}
                      onChange={e => setTemplateForm({ ...templateForm, shortcut: e.target.value.replace(/^\//, '').toLowerCase() })}
                      placeholder="salam"
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.85rem 0.65rem 1.6rem',
                        borderRadius: '0.65rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)',
                        color: 'var(--text-primary)',
                        fontSize: '0.82rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-secondary)', display: 'block', marginBottom: '0.35rem' }}>
                    Kategori Template
                  </label>
                  <TabletCustomSelect
                    value={templateForm.category}
                    onChange={(val) => setTemplateForm({ ...templateForm, category: val })}
                    options={SUPPORT_TEMPLATE_CATEGORIES.map((opt) => ({ value: opt.value, label: opt.label }))}
                    triggerStyle={{ minHeight: '44px' }}
                    ariaLabel="Kategori Template"
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-secondary)' }}>
                    Isi Template Pesan <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Klik tag di bawah untuk menyisipkan variabel:
                  </span>
                </div>

                {/* Variable Tag Inserters */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.5rem' }}>
                  {[
                    { tag: '{{merchant_name}}', label: 'Merchant' },
                    { tag: '{{store_name}}', label: 'Toko' },
                    { tag: '{{ticket_number}}', label: 'No Tiket' },
                    { tag: '{{agent_name}}', label: 'Staf CS' }
                  ].map(v => (
                    <button
                      key={v.tag}
                      type="button"
                      onClick={() => setTemplateForm((prev: any) => ({ ...prev, content: prev.content + v.tag }))}
                      style={{
                        padding: '0.25rem 0.55rem',
                        borderRadius: '0.4rem',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        backgroundColor: 'rgba(139, 92, 246, 0.12)',
                        border: '1px dashed rgba(139, 92, 246, 0.35)',
                        color: '#8b5cf6',
                        cursor: 'pointer'
                      }}
                    >
                      + {v.tag}
                    </button>
                  ))}
                </div>

                <textarea
                  value={templateForm.content}
                  onChange={e => setTemplateForm({ ...templateForm, content: e.target.value })}
                  placeholder="Tulis draf pesan template di sini..."
                  rows={5}
                  required
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)',
                    fontSize: '0.82rem',
                    lineHeight: 1.5,
                    outline: 'none',
                    boxSizing: 'border-box',
                    resize: 'vertical'
                  }}
                />
              </div>

              {/* Active Toggle Checkbox */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.75rem 0.85rem',
                borderRadius: '0.65rem',
                backgroundColor: 'var(--bg-deep)',
                border: '1px solid var(--border-light)'
              }}>
                <div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Status Aktif Template
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Template akan muncul di daftar pilihan staf saat merespons tiket bantuan
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={templateForm.is_active}
                  onChange={e => setTemplateForm({ ...templateForm, is_active: e.target.checked })}
                  style={{ width: '18px', height: '18px', accentColor: '#8b5cf6', cursor: 'pointer' }}
                />
              </div>

              {/* Modal Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border-light)' }}>
                <button
                  type="button"
                  onClick={() => setShowTemplateFormModal(false)}
                  style={{
                    padding: '0.6rem 1.15rem',
                    borderRadius: '0.65rem',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'transparent',
                    color: 'var(--text-muted)',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    minHeight: '44px',
                    minWidth: '44px'
                  }}
                >
                  Batal
                </button>

                <button
                  type="submit"
                  disabled={savingTemplate}
                  style={{
                    padding: '0.6rem 1.35rem',
                    borderRadius: '0.65rem',
                    border: 'none',
                    backgroundColor: '#8b5cf6',
                    color: '#ffffff',
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    cursor: savingTemplate ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    boxShadow: '0 4px 14px rgba(139, 92, 246, 0.3)',
                    minHeight: '44px',
                    minWidth: '44px'
                  }}
                >
                  {savingTemplate ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                  <span>{savingTemplate ? 'Menyimpan...' : (editingTemplate ? 'Perbarui Template' : 'Simpan Template')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showResetRekberConfirmModal && (
        <div
          onClick={() => setShowResetRekberConfirmModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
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
            aria-label="Konfirmasi Reset Konfigurasi Rekber Syariah"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '480px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              borderRadius: '1rem',
              padding: '1.5rem',
              boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '0.75rem', backgroundColor: 'rgba(245, 158, 11, 0.14)', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <AlertTriangle size={20} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  Reset Konfigurasi Rekber Syariah?
                </h3>
                <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.84rem', lineHeight: 1.5, color: 'var(--text-muted)' }}>
                  Seluruh nomor WA partner, nama, URL resmi, logo, dan 7 template pesan per kategori akan dikembalikan ke standar resmi pabrik rekbersyariah.com.
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.65rem', borderTop: '1px solid var(--border-light)' }}>
              <button
                type="button"
                onClick={() => setShowResetRekberConfirmModal(false)}
                style={{
                  minHeight: '44px',
                  minWidth: '44px',
                  padding: '0.6rem 1.15rem',
                  borderRadius: '0.65rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'transparent',
                  color: 'var(--text-muted)',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={executeResetRekberDefaults}
                disabled={isSavingSettings}
                style={{
                  minHeight: '44px',
                  minWidth: '44px',
                  padding: '0.6rem 1.25rem',
                  borderRadius: '0.65rem',
                  border: 'none',
                  backgroundColor: '#d97706',
                  color: '#ffffff',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  cursor: isSavingSettings ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}
              >
                <RotateCcw size={15} />
                <span>Ya, Reset Default</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {confirmPortalAction && (
        <div
          onClick={() => { if (!executingConfirmPortalAction) setConfirmPortalAction(null); }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            zIndex: 10060,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi Aksi Portal"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '460px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              borderRadius: '1rem',
              padding: '1.5rem',
              boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem' }}>
              <div style={{
                width: '42px',
                height: '42px',
                borderRadius: '0.75rem',
                backgroundColor: confirmPortalAction.tone === 'warning' ? 'rgba(245, 158, 11, 0.14)' : 'rgba(239, 68, 68, 0.14)',
                color: confirmPortalAction.tone === 'warning' ? '#f59e0b' : '#ef4444',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                {confirmPortalAction.tone === 'warning' ? <AlertTriangle size={20} /> : <Trash2 size={20} />}
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  {confirmPortalAction.title}
                </h3>
                <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.84rem', lineHeight: 1.5, color: 'var(--text-muted)' }}>
                  {confirmPortalAction.message}
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.65rem', borderTop: '1px solid var(--border-light)' }}>
              <button
                type="button"
                disabled={executingConfirmPortalAction}
                onClick={() => setConfirmPortalAction(null)}
                style={{
                  minHeight: '44px',
                  minWidth: '44px',
                  padding: '0.6rem 1.15rem',
                  borderRadius: '0.65rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'transparent',
                  color: 'var(--text-muted)',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: executingConfirmPortalAction ? 'not-allowed' : 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={executingConfirmPortalAction}
                onClick={async () => {
                  if (!confirmPortalAction) return;
                  setExecutingConfirmPortalAction(true);
                  try {
                    await confirmPortalAction.onConfirm();
                    setConfirmPortalAction(null);
                  } finally {
                    setExecutingConfirmPortalAction(false);
                  }
                }}
                style={{
                  minHeight: '44px',
                  minWidth: '44px',
                  padding: '0.6rem 1.25rem',
                  borderRadius: '0.65rem',
                  border: 'none',
                  backgroundColor: confirmPortalAction.tone === 'warning' ? '#d97706' : '#ef4444',
                  color: '#ffffff',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  cursor: executingConfirmPortalAction ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  opacity: executingConfirmPortalAction ? 0.75 : 1
                }}
              >
                {executingConfirmPortalAction && <Loader2 size={14} className="animate-spin" />}
                <span>{confirmPortalAction.confirmLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default TabletPlatformOverlayModals;
