import { FinanceNav, OrderFilters, PaymentModePicker, CouponFilters } from '../../../../shared/finance/FinanceControls';
import { financeColors, resolvePickerFamilyState } from '../../../../shared/finance/financeControlsHelpers';
import { CreditCard, Search, X, Zap, QrCode, Tag, Eye, RefreshCw, XCircle, CheckCircle2, RotateCcw, ShieldAlert, ExternalLink, AlertTriangle, EyeOff, Loader2, AlertCircle, CheckCheck, Copy, Upload, Trash2, Plus, Power, Edit2, Percent, Sparkles } from 'lucide-react';
import { MobileCustomSelect } from '../MobileCustomSelect';
import { FinancePager } from '../../../../shared/finance/FinancePaging';
import { SafeImage } from '../SafeImage';
import { visibleImageUrlValue, revokePendingBlobUrl } from '../../../../shared/upload/deferredImageUpload';
import { ManualPaymentSettingsPanel } from '../../../../shared/finance/ManualPaymentSettingsPanel';
import { CouponPlanBadges, CouponPlanScopePicker } from '../../../../shared/finance/CouponPlanScopePicker';
import React from 'react';
import { buildCouponInputProps } from '../../../../shared/coupon/couponInputProps';
import { resolveStoreDisplayWhatsApp } from '../../../../shared/whatsapp/quickStoreWhatsApp';

const AdminSubscriptionPlansConsole = React.lazy(() => import('../../../../shared/subscription/AdminSubscriptionPlansConsole').then((m) => ({ default: m.AdminSubscriptionPlansConsole })));

export interface MobilePlatformFinanceViewProps {
  ctx: Record<string, any>;
}

export const MobilePlatformFinanceView: React.FC<MobilePlatformFinanceViewProps> = ({ ctx }) => {
  const {
    activeView,
    aulaaTestResult,
    canAccessFinance,
    canManageCoupons,
    canManageFinance,
    canManagePaymentSettings,
    canManagePlans,
    canReadOrders,
    canReadRevenue,
    copiedWebhookUrl,
    couponDragY,
    couponDragYRef,
    couponForm,
    couponPage,
    couponPlanOptions,
    couponSearchFilter,
    couponTouchStartYRef,
    coupons,
    deletingCouponCode,
    describeSubscriptionOrder,
    editingCoupon,
    financeSubTab,
    googleSettings,
    handleDeleteCoupon,
    handleOpenCreateCouponModal,
    handleOpenEditCouponModal,
    handleSaveCoupon,
    handleSavePaymentSettings,
    handleSyncOrderWithAulaa,
    handleTestAulaaConnection,
    handleToggleCoupon,
    handleUploadQRISImage,
    isDark,
    isDraggingCoupon,
    isTestingAulaa,
    isUploadingQRISImage,
    loadingCouponPlans,
    loadingCoupons,
    orderPage,
    orders,
    ordersFilter,
    ordersSearchQuery,
    pendingOrdersCount,
    pendingQRISImage,
    savedQrisImage,
    savingCoupon,
    savingSettings,
    setConfirmPortalAction,
    setCopiedWebhookUrl,
    setCouponDragY,
    setCouponForm,
    setCouponSearchFilter,
    setFinanceSubTab,
    setGoogleSettings,
    setIsDraggingCoupon,
    setOrdersFilter,
    setOrdersSearchQuery,
    setPendingOrderConfirm,
    setPendingQRISImage,
    setRejectReasonInput,
    setRejectingOrder,
    setSelectedProofOrder,
    setShowAulaaSecrets,
    setShowCouponModal,
    showAulaaSecrets,
    showCouponModal,
    showToast,
    syncingOrderId,
    theme,
    togglingCouponCode,
    token,
  } = ctx;

  return (
    <>
{activeView === 'finance' && canAccessFinance && (
        <div className="finance-workspace" style={{ ...financeColors(isDark, theme), display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          <FinanceNav section={financeSubTab} select={setFinanceSubTab} settings={canManagePaymentSettings}
            coupons={canManageCoupons} pending={pendingOrdersCount} orders={canReadOrders} plans={canManagePlans}/>

          {financeSubTab === 'orders' && (
            <>
              {/* Summary Metrics Bar */}
              {(() => {
                const { total: totalCnt = 0, pending: pendingCnt = 0, paid: paidCnt = 0, rejected: rejectedCnt = 0, revenue = 0 } = orderPage.summary;
                const totalVerifiedRevenue = Number(revenue ?? 0);
                const revenueRedacted = !canReadRevenue || Boolean(orderPage.summary?.revenue_redacted);
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div className="finance-summary" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem' }}>
                      {[
                        { key: 'all', label: 'Total Transaksi', count: totalCnt, color: isDark ? '#34d399' : '#047857' },
                        { key: 'pending', label: 'Perlu Verifikasi', count: pendingCnt, color: isDark ? '#fbbf24' : '#92400e' },
                        { key: 'paid', label: 'Lunas & Aktif', count: paidCnt, color: isDark ? '#38bdf8' : '#0369a1' },
                        { key: 'rejected', label: 'Ditolak / Batal', count: rejectedCnt, color: isDark ? '#fca5a5' : '#b91c1c' }
                      ].map(stat => (
                        <button type="button" aria-pressed={ordersFilter === stat.key}
                          key={stat.key}
                          onClick={() => setOrdersFilter(stat.key as any)}
                          style={{
                            minHeight: '44px', textAlign: 'left', font: 'inherit', padding: '0.7rem 0.85rem',
                            borderRadius: '0.85rem',
                            backgroundColor: ordersFilter === stat.key ? `${stat.color}14` : theme.surface,
                            border: `1px solid ${ordersFilter === stat.key ? stat.color : theme.border}`,
                            cursor: 'pointer',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                          }}
                        >
                          <div>
                            <div style={{ fontSize: '0.68rem', color: theme.textSecondary, fontWeight: 700 }}>{stat.label}</div>
                            <div style={{ fontSize: '1.15rem', fontWeight: 900, color: stat.color, marginTop: '0.1rem' }}>{stat.count}</div>
                          </div>
                          <CreditCard size={18} color={stat.color} style={{ opacity: 0.8 }} />
                        </button>
                      ))}
                    </div>
                    <div style={{
                      padding: '0.75rem 0.9rem',
                      borderRadius: '0.85rem',
                      backgroundColor: theme.surface,
                      border: `1px solid ${theme.border}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem'
                    }}>
                      <div>
                        <div style={{ fontSize: '0.68rem', color: theme.textSecondary, fontWeight: 700, textTransform: 'uppercase' }}>
                          Omzet Terverifikasi
                        </div>
                        <div style={{ fontSize: '1.05rem', fontWeight: 900, color: revenueRedacted ? theme.textMuted : (isDark ? '#34d399' : '#047857'), marginTop: '0.1rem' }}>
                          {revenueRedacted ? 'Akses Omzet Dibatasi' : `Rp ${totalVerifiedRevenue.toLocaleString('id-ID')}`}
                        </div>
                      </div>
                      <span style={{ fontSize: '0.68rem', color: theme.textSecondary, textAlign: 'right' }}>
                        {revenueRedacted ? 'Perlu izin finance:revenue:read' : 'Transaksi aktif'}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Search Input */}
              <div style={{ position: 'relative' }}>
                <Search size={15} color={theme.textMuted} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  value={ordersSearchQuery}
                  onChange={e => setOrdersSearchQuery(e.target.value)}
                  placeholder="Cari no. invoice, toko, pelanggan, pengirim, ref Aulaa..."
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0.55rem 2.75rem 0.55rem 2.35rem',
                    borderRadius: '0.75rem',
                    backgroundColor: theme.surface,
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.78rem',
                    boxSizing: 'border-box'
                  }}
                />
                {ordersSearchQuery && (
                  <button
                    type="button"
                    aria-label="Bersihkan pencarian transaksi"
                    onClick={() => setOrdersSearchQuery('')}
                    style={{ position: 'absolute', right: '0.15rem', top: '50%', transform: 'translateY(-50%)', minWidth: '44px', minHeight: '44px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', color: theme.textMuted, cursor: 'pointer', padding: 0 }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <OrderFilters Picker={MobileCustomSelect} status={orderPage.status} channel={orderPage.kind}
                facets={orderPage.facets} ready={orderPage.ready} onStatus={orderPage.setStatus} onChannel={orderPage.setKind} />

              {/* Orders Feed */}
              {(() => {
                const filteredList = orders;
                if (!orderPage.ready) return null;
                if (filteredList.length === 0) {
                  return (
                    <div style={{ padding: '2.5rem 1rem', textAlign: 'center', backgroundColor: theme.surface, borderRadius: '1.15rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                      <CreditCard size={36} color="#10b981" style={{ margin: '0 auto 0.65rem' }} />
                      <h4 style={{ margin: 0, color: theme.textPrimary, fontSize: '0.92rem', fontWeight: 800 }}>Tidak Ada Transaksi Ditemukan</h4>
                      <p style={{ margin: '0.25rem 0 0', color: theme.textSecondary, fontSize: '0.76rem' }}>Belum ada transaksi yang sesuai dengan filter status atau sistem pembayaran saat ini.</p>
                    </div>
                  );
                }

                return filteredList.map((o: any) => {
                  const d = describeSubscriptionOrder(o);
                  const statusColor = d.isPaid ? (isDark ? '#34d399' : '#047857') : d.isPending ? (isDark ? '#fbbf24' : '#92400e') : (isDark ? '#fca5a5' : '#b91c1c');
                  const statusBg = d.isPaid ? 'rgba(16, 185, 129, 0.14)' : d.isPending ? 'rgba(245, 158, 11, 0.14)' : 'rgba(239, 68, 68, 0.14)';
                  const configAccent = d.isAulaaGateway ? (isDark ? '#34d399' : '#047857') : d.isManualQRIS ? (isDark ? '#38bdf8' : '#0369a1') : d.isFreeCoupon ? (isDark ? '#d8b4fe' : '#7e22ce') : (isDark ? '#93c5fd' : '#1d4ed8');

                  return (
                    <div
                      key={o.id}
                      onClick={() => setSelectedProofOrder(o)}
                      style={{
                        padding: '1rem',
                        borderRadius: '1.15rem',
                        backgroundColor: theme.surface,
                        border: d.isPending ? '1.5px solid rgba(250, 204, 21, 0.55)' : `1px solid ${theme.border}`,
                        boxShadow: theme.cardShadow,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.75rem',
                        cursor: 'pointer'
                      }}
                    >
                      {/* Row 1: Plan, Type, Invoice & Status Badge */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                          <span style={{
                            padding: '0.15rem 0.55rem',
                            borderRadius: '999px',
                            fontSize: '0.64rem',
                            fontWeight: 800,
                            backgroundColor: 'rgba(16, 185, 129, 0.15)',
                            color: isDark ? '#34d399' : '#047857',
                            border: '1px solid rgba(16, 185, 129, 0.3)'
                          }}>
                            {d.planLabel}
                          </span>
                          <span style={{
                            padding: '0.15rem 0.5rem',
                            borderRadius: '999px',
                            fontSize: '0.62rem',
                            fontWeight: 700,
                            backgroundColor: theme.cardAlt,
                            color: theme.textSecondary,
                            border: `1px solid ${theme.border}`
                          }}>
                            {d.orderTypeLabel}
                          </span>
                          <span style={{ fontSize: '0.66rem', fontFamily: 'monospace', color: theme.textMuted, fontWeight: 700 }}>
                            #{d.orderNumber}
                          </span>
                        </div>
                        <span style={{
                          fontSize: '0.66rem',
                          fontWeight: 800,
                          padding: '0.18rem 0.55rem',
                          borderRadius: '999px',
                          backgroundColor: statusBg,
                          color: statusColor
                        }}>
                          {d.statusLabel}
                        </span>
                      </div>

                      {/* Row 2: Store, Customer & Total Nominal */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <h4 style={{ margin: '0 0 0.15rem 0', fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                            {d.storeTitle} {d.storeSlug ? <span style={{ fontSize: '0.72rem', fontWeight: 600, color: theme.textMuted }}>/@{d.storeSlug}</span> : null}
                          </h4>
                          <div style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                            Pelanggan: <strong style={{ color: theme.textPrimary }}>{d.customerName}</strong> ({d.customerEmail})
                          </div>
                        </div>

                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <span style={{ fontSize: '1.02rem', fontWeight: 900, color: isDark ? '#34d399' : '#047857', display: 'block' }}>
                            Rp {d.finalAmount.toLocaleString('id-ID')}
                          </span>
                          {d.isManualBank && d.uniqueCode > 0 && (
                            <span style={{ fontSize: '0.64rem', color: isDark ? '#38bdf8' : '#0369a1', fontWeight: 700, display: 'block' }}>
                              Kode Unik Mutasi: +Rp {d.uniqueCode}
                            </span>
                          )}
                          {d.isManualQRIS && (
                            <span style={{ fontSize: '0.64rem', color: theme.textMuted, display: 'block' }}>
                              Nominal Pas QRIS
                            </span>
                          )}
                          <span style={{ fontSize: '0.65rem', color: theme.textMuted }}>
                            {d.createdAt ? new Date(d.createdAt).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Baru'}
                          </span>
                        </div>
                      </div>

                      {/* Row 3: Dynamic Payment Configuration Box (Represents Aulaa vs Manual QRIS vs Manual Bank vs Coupon) */}
                      <div style={{
                        padding: '0.65rem 0.75rem',
                        borderRadius: '0.75rem',
                        backgroundColor: `${configAccent}10`,
                        border: `1px solid ${configAccent}35`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.35rem',
                        fontSize: '0.72rem'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ fontWeight: 800, color: configAccent, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            {d.isAulaaGateway ? <Zap size={13} /> : d.isManualQRIS ? <QrCode size={13} /> : d.isFreeCoupon ? <Tag size={13} /> : <CreditCard size={13} />}
                            <span>{d.configBadgeLabel}</span>
                          </span>
                          <span style={{ fontSize: '0.66rem', fontWeight: 700, color: theme.textSecondary }}>
                            {d.configChannelLabel}
                          </span>
                        </div>

                        {d.isAulaaGateway && (
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem', color: theme.textSecondary, fontSize: '0.69rem' }}>
                            <div>Ref Aulaa: <strong style={{ color: d.isGatewayUninitialized ? (isDark ? '#fca5a5' : '#b91c1c') : theme.textPrimary, fontFamily: d.gatewayReference ? 'monospace' : 'inherit' }}>{d.gatewayReference || (d.isGatewayUninitialized ? 'Sesi Gagal Terbentuk' : 'Menunggu Sesi')}</strong></div>
                            <div>Link Sesi: <strong style={{ color: d.gatewayPaymentLink ? (isDark ? '#34d399' : '#047857') : theme.textMuted }}>{d.gatewayPaymentLink ? 'Tersedia' : 'Belum Terbit'}</strong></div>
                            {d.gatewayRawSummary && (
                              <div style={{ gridColumn: '1 / -1', color: theme.textMuted }}>Webhook: {d.gatewayRawSummary}</div>
                            )}
                          </div>
                        )}

                        {d.isManualQRIS && (
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem', color: theme.textSecondary, fontSize: '0.69rem' }}>
                            <div>Pengirim: <strong style={{ color: theme.textPrimary }}>{d.senderAccountName}</strong></div>
                            <div>WA: <strong style={{ color: theme.textPrimary }}>{resolveStoreDisplayWhatsApp(d.senderPhoneRaw || d.senderPhone)?.displayText || '-'}</strong></div>
                            <div>QRIS Tujuan: <strong style={{ color: theme.textPrimary }}>{d.targetQrisMerchant}</strong></div>
                            <div>Bukti Scan: <strong style={{ color: d.proofUrl ? (isDark ? '#34d399' : '#047857') : (isDark ? '#fbbf24' : '#92400e') }}>{d.proofUrl ? 'Terlampir' : 'Belum Ada'}</strong></div>
                          </div>
                        )}

                        {d.isManualBank && (
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem', color: theme.textSecondary, fontSize: '0.69rem' }}>
                            <div>Rek. Pengirim: <strong style={{ color: theme.textPrimary }}>{d.senderAccountName}</strong></div>
                            <div>WA: <strong style={{ color: theme.textPrimary }}>{resolveStoreDisplayWhatsApp(d.senderPhoneRaw || d.senderPhone)?.displayText || '-'}</strong></div>
                            <div>Bank Tujuan: <strong style={{ color: theme.textPrimary }}>{d.targetBankName}</strong></div>
                            <div>Bukti Transfer: <strong style={{ color: d.proofUrl ? (isDark ? '#34d399' : '#047857') : (isDark ? '#fbbf24' : '#92400e') }}>{d.proofUrl ? 'Terlampir' : 'Belum Ada'}</strong></div>
                          </div>
                        )}

                        {d.isFreeCoupon && (
                          <div style={{ color: theme.textSecondary, fontSize: '0.69rem' }}>
                            Kode Promo: <strong style={{ color: theme.textPrimary }}>{d.couponCode || 'FREE'}</strong> • Diskon: <strong style={{ color: isDark ? '#34d399' : '#047857' }}>-Rp {d.discountAmount.toLocaleString('id-ID')}</strong>
                          </div>
                        )}

                        {d.isRejected && d.rejectionReason && (
                          <div style={{ color: isDark ? '#fca5a5' : '#b91c1c', fontSize: '0.68rem', fontWeight: 700, paddingTop: '0.2rem', borderTop: `1px dashed ${theme.border}` }}>
                            Alasan Ditolak: {d.rejectionReason}
                          </div>
                        )}
                      </div>

                      {/* Row 4: Action Triggers (Always Present on Every Card!) */}
                      <div
                        onClick={e => e.stopPropagation()}
                        style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', paddingTop: '0.35rem', borderTop: `1px solid ${theme.border}` }}
                      >
                        <div style={{ display: 'flex', gap: '0.45rem' }}>
                          <button
                            type="button"
                            onClick={() => setSelectedProofOrder(o)}
                            style={{
                              flex: 1,
                              minHeight: '44px',
                              padding: '0.45rem 0.65rem',
                              borderRadius: '0.65rem',
                              backgroundColor: theme.cardAlt,
                              border: `1px solid ${theme.border}`,
                              color: isDark ? '#38bdf8' : '#0369a1',
                              fontSize: '0.73rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.35rem'
                            }}
                          >
                            <Eye size={14} />
                            <span>Detail</span>
                          </button>

                          {d.isAulaaGateway && d.isPending && (
                            <button
                              type="button"
                              disabled={syncingOrderId === o.id}
                              onClick={() => handleSyncOrderWithAulaa(o.id)}
                              style={{
                                minHeight: '44px',
                                padding: '0.45rem 0.75rem',
                                borderRadius: '0.65rem',
                                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                                border: '1px solid rgba(16, 185, 129, 0.35)',
                                color: isDark ? '#34d399' : '#047857',
                                fontSize: '0.72rem',
                                fontWeight: 800,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem'
                              }}
                            >
                              <RefreshCw size={13} className={syncingOrderId === o.id ? 'animate-spin' : ''} />
                              <span>{syncingOrderId === o.id ? 'Sinkron...' : 'Cek Aulaa'}</span>
                            </button>
                          )}
                        </div>

                        {canManageFinance ? (
                          d.isPending ? (
                            <div style={{ display: 'grid', gridTemplateColumns: (d.isGatewayUninitialized || d.isGatewayAwaitingCustomer) ? '1fr' : '1fr 1.2fr', gap: '0.45rem' }}>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingOrder(o);
                                  setRejectReasonInput(
                                    d.isGatewayUninitialized
                                      ? 'Sesi pembayaran otomatis Gateway Aulaa gagal terbentuk sehingga pelanggan belum menerima instruksi pembayaran.'
                                      : d.isManualQRIS
                                        ? 'Dana scan QRIS belum masuk ke mutasi merchant'
                                        : d.isAulaaGateway
                                          ? 'Pembayaran gateway melewati batas waktu / dibatalkan'
                                          : 'Dana transfer belum masuk ke mutasi rekening bank'
                                  );
                                }}
                                style={{
                                  minHeight: '44px',
                                  padding: '0.45rem',
                                  borderRadius: '0.65rem',
                                  backgroundColor: 'rgba(239, 68, 68, 0.14)',
                                  border: '1px solid rgba(239, 68, 68, 0.35)',
                                  color: isDark ? '#fca5a5' : '#b91c1c',
                                  fontSize: '0.74rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '0.3rem'
                                }}
                              >
                                <XCircle size={14} />
                                <span>{d.isGatewayUninitialized ? 'Batalkan Tagihan Gagal' : 'Tolak'}</span>
                              </button>
                              {!d.isGatewayUninitialized && !d.isGatewayAwaitingCustomer && (
                                <button
                                  type="button"
                                  onClick={() => setPendingOrderConfirm({ order: o, status: 'active' })}
                                  style={{
                                    minHeight: '44px',
                                    padding: '0.45rem',
                                    borderRadius: '0.65rem',
                                    backgroundColor: '#047857',
                                    color: '#ffffff',
                                    border: 'none',
                                    fontSize: '0.74rem',
                                    fontWeight: 800,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.3rem'
                                  }}
                                >
                                  <CheckCircle2 size={14} />
                                  <span>Terima &amp; Aktifkan</span>
                                </button>
                              )}
                            </div>
                          ) : d.isPaid ? (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem' }}>
                              <button
                                type="button"
                                onClick={() => setPendingOrderConfirm({ order: o, status: 'pending_verification' })}
                                style={{
                                  minHeight: '44px',
                                  padding: '0.4rem',
                                  borderRadius: '0.6rem',
                                  backgroundColor: theme.cardAlt,
                                  border: `1px solid ${theme.border}`,
                                  color: theme.textSecondary,
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '0.3rem'
                                }}
                              >
                                <RotateCcw size={13} />
                                <span>Set Pending</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingOrder(o);
                                  setRejectReasonInput('Pembatalan verifikasi oleh admin keuangan');
                                }}
                                style={{
                                  minHeight: '44px',
                                  padding: '0.4rem',
                                  borderRadius: '0.6rem',
                                  backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                  border: '1px solid rgba(239, 68, 68, 0.3)',
                                  color: isDark ? '#fca5a5' : '#b91c1c',
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '0.3rem'
                                }}
                              >
                                <XCircle size={13} />
                                <span>Batalkan / Tolak</span>
                              </button>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                              <button
                                type="button"
                                onClick={() => setPendingOrderConfirm({ order: o, status: 'pending_verification' })}
                                style={{
                                  width: '100%',
                                  minHeight: '44px',
                                  padding: '0.4rem',
                                  borderRadius: '0.6rem',
                                  backgroundColor: theme.cardAlt,
                                  border: `1px solid ${theme.border}`,
                                  color: theme.textSecondary,
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '0.3rem'
                                }}
                              >
                                <RotateCcw size={13} />
                                <span>Kembalikan Pending</span>
                              </button>
                            </div>
                          )
                        ) : (
                          <div style={{
                            padding: '0.4rem 0.6rem',
                            borderRadius: '0.5rem',
                            backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#f8fafc',
                            border: `1px dashed ${theme.border}`,
                            fontSize: '0.7rem',
                            color: theme.textMuted,
                            textAlign: 'center'
                          }}>
                            Aksi verifikasi memerlukan izin <code style={{ fontSize: '0.66rem' }}>finance:orders:manage</code>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                });
              })()}
              <FinancePager list={orderPage} device="mobile" />
            </>
          )}

          {/* Mobile Payment System Configuration */}
          {financeSubTab === 'settings' && canManagePaymentSettings && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <PaymentModePicker
                value={googleSettings.payment_system_mode || 'gateway_aulaa'}
                gatewayEnabled={googleSettings.payment_gateway_aulaa_enabled}
                manualEnabled={googleSettings.payment_manual_enabled}
                onPatch={patch => setGoogleSettings((prev: any) => ({ ...prev, ...patch }))}
                onError={msg => showToast(msg, 'error')}
              />
              {/* 2. Configuration Panels (Supports Single Mode, Combined Mode, or Maintenance Override) */}
              {(() => {
                const { isMaintenance, gwOn, manOn } = resolvePickerFamilyState(
                  googleSettings.payment_system_mode || 'gateway_aulaa',
                  googleSettings.payment_gateway_aulaa_enabled,
                  googleSettings.payment_manual_enabled,
                );

                // PANEL 3: MAINTENANCE MODE
                if (isMaintenance) {
                  return (
                    <div style={{
                      padding: '1.15rem',
                      backgroundColor: theme.surface,
                      borderRadius: '0.95rem',
                      border: `1px solid ${theme.border}`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.85rem'
                    }}>
                      {/* Active Status Banner */}
                      <div style={{
                        padding: '0.75rem 0.85rem',
                        borderRadius: '0.65rem',
                        backgroundColor: 'rgba(239, 68, 68, 0.08)',
                        border: '1px solid rgba(239, 68, 68, 0.25)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem'
                      }}>
                        <ShieldAlert size={18} color={isDark ? '#fca5a5' : '#b91c1c'} />
                        <div>
                          <strong style={{ fontSize: '0.8rem', color: isDark ? '#fca5a5' : '#b91c1c', display: 'block' }}>
                            Pemeliharaan checkout
                          </strong>
                          <span style={{ fontSize: '0.68rem', color: theme.textSecondary }}>
                            Jika mode ini disimpan, checkout paket berbayar akan ditutup.
                          </span>
                        </div>
                      </div>

                      <div>
                        <label style={{ fontSize: '0.75rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.3rem' }}>
                          Judul Pengumuman:
                        </label>
                        <input
                          type="text"
                          value={googleSettings.payment_maintenance_title || 'Sistem Pembayaran Dalam Pemeliharaan'}
                          onChange={(e) => setGoogleSettings((prev: any) => ({ ...prev, payment_maintenance_title: e.target.value }))}
                          placeholder="Sistem Pembayaran Dalam Pemeliharaan"
                          style={{
                            width: '100%',
                            minHeight: '44px',
                            padding: '0.6rem 0.75rem',
                            borderRadius: '0.55rem',
                            backgroundColor: theme.cardAlt,
                            border: `1px solid ${theme.border}`,
                            color: theme.textPrimary,
                            fontSize: '0.8rem'
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '0.75rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.3rem' }}>
                          Isi Pesan Peringatan Pemeliharaan:
                        </label>
                        <textarea
                          rows={3}
                          value={googleSettings.payment_maintenance_message || 'Layanan transaksi pembayaran sedang dalam pemeliharaan berkala untuk peningkatan keandalan jaringan. Silakan hubungi admin atau coba beberapa saat lagi.'}
                          onChange={(e) => setGoogleSettings((prev: any) => ({ ...prev, payment_maintenance_message: e.target.value }))}
                          placeholder="Pesan pemeliharaan..."
                          style={{
                            width: '100%',
                            padding: '0.6rem 0.75rem',
                            borderRadius: '0.55rem',
                            backgroundColor: theme.cardAlt,
                            border: `1px solid ${theme.border}`,
                            color: theme.textPrimary,
                            fontSize: '0.8rem',
                            lineHeight: 1.45,
                            resize: 'vertical'
                          }}
                        />
                      </div>

                      {/* Mobile Live Preview Card */}
                      <div style={{
                        marginTop: '0.5rem',
                        padding: '1rem',
                        borderRadius: '0.75rem',
                        backgroundColor: 'rgba(239, 68, 68, 0.06)',
                        border: '1.5px solid rgba(239, 68, 68, 0.25)',
                        textAlign: 'center',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.45rem'
                      }}>
                        <div style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '50%',
                          backgroundColor: 'rgba(239, 68, 68, 0.15)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#ef4444'
                        }}>
                          <ShieldAlert size={18} />
                        </div>
                        <h5 style={{ margin: 0, fontSize: '0.82rem', fontWeight: 800, color: theme.textPrimary }}>
                          {googleSettings.payment_maintenance_title || 'Sistem Pembayaran Dalam Pemeliharaan'}
                        </h5>
                        <p style={{ margin: 0, fontSize: '0.7rem', color: theme.textSecondary, lineHeight: 1.35 }}>
                          {googleSettings.payment_maintenance_message || 'Layanan transaksi pembayaran sedang dalam pemeliharaan berkala untuk peningkatan keandalan jaringan. Silakan hubungi admin atau coba beberapa saat lagi.'}
                        </p>
                      </div>
                    </div>
                  );
                }

                // PANEL 1: AULAA GATEWAY
                const gatewayPanel = gwOn ? (
                    <div style={{
                      padding: '1.15rem',
                      backgroundColor: theme.surface,
                      borderRadius: '0.95rem',
                      border: `1px solid ${theme.border}`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1rem'
                    }}>
                      {/* Active Status Banner */}
                      <div style={{
                        padding: '0.75rem 0.85rem',
                        borderRadius: '0.65rem',
                        backgroundColor: 'rgba(16, 185, 129, 0.08)',
                        border: '1px solid rgba(16, 185, 129, 0.25)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.65rem'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Zap size={18} color="#10b981" />
                          <div>
                            <strong style={{ fontSize: '0.8rem', color: theme.textPrimary, display: 'block' }}>
                              Gateway Aulaa.co
                            </strong>
                            <span style={{ fontSize: '0.68rem', color: theme.textSecondary }}>
                              Pembayaran instan otomatis via API Aulaa.co
                            </span>
                          </div>
                        </div>
                        <a
                          href="https://aulaa.co/docs"
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            minHeight: '44px',
                            fontSize: '0.68rem',
                            color: isDark ? '#34d399' : '#047857',
                            textDecoration: 'none',
                            fontWeight: 700,
                            padding: '0 0.6rem',
                            borderRadius: '0.4rem',
                            border: '1px solid rgba(16, 185, 129, 0.3)',
                            backgroundColor: 'rgba(16, 185, 129, 0.05)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          <ExternalLink size={12} /> API Docs
                        </a>
                      </div>

                      {/* Sub-channel Toggles */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                        <label style={{ fontSize: '0.75rem', fontWeight: 700, color: theme.textPrimary }}>
                          Sub-Kanal yang Ditampilkan di Checkout:
                        </label>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                          {[
                            { key: 'payment_aulaa_channel_qris', label: 'QRIS Instan', desc: 'GoPay, OVO, ShopeePay, BCA', icon: QrCode, color: '#10b981' },
                            { key: 'payment_aulaa_channel_va', label: 'Virtual Account', desc: 'BCA, Mandiri, BRI, BNI', icon: CreditCard, color: '#0284c7' },
                            { key: 'payment_aulaa_channel_ewallet', label: 'Dompet Digital', desc: 'DANA, LinkAja, AstraPay', icon: Zap, color: '#f59e0b' },
                            { key: 'payment_aulaa_channel_cc', label: 'Kartu Kredit / Debit', desc: 'Visa & Mastercard', icon: CreditCard, color: '#a855f7' },
                          ].map(ch => {
                            const isEnabled = googleSettings[ch.key] !== '0';
                            const ChIcon = ch.icon;
                            return (
                              <div
                                key={ch.key}
                                onClick={() => setGoogleSettings((prev: any) => ({ ...prev, [ch.key]: isEnabled ? '0' : '1' }))}
                                style={{
                                  minHeight: '44px',
                                  padding: '0.55rem 0.75rem',
                                  borderRadius: '0.55rem',
                                  backgroundColor: isEnabled ? 'rgba(16, 185, 129, 0.08)' : theme.cardAlt,
                                  border: `1px solid ${isEnabled ? '#10b981' : theme.border}`,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between'
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  <ChIcon size={16} color={ch.color} />
                                  <div>
                                    <div style={{ fontSize: '0.76rem', fontWeight: 700, color: theme.textPrimary }}>{ch.label}</div>
                                    <div style={{ fontSize: '0.66rem', color: theme.textSecondary }}>{ch.desc}</div>
                                  </div>
                                </div>
                                <input
                                  type="checkbox"
                                  checked={isEnabled}
                                  onChange={() => { }}
                                  style={{ accentColor: '#10b981', cursor: 'pointer', width: '18px', height: '18px' }}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {gwOn && !String(googleSettings.aulaa_api_key || '').trim() && (
                        <div
                          role="alert"
                          style={{
                            padding: '0.75rem 0.85rem',
                            borderRadius: '0.65rem',
                            backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : '#fffbeb',
                            border: '1px solid rgba(245, 158, 11, 0.45)',
                            color: isDark ? '#fde68a' : '#92400e',
                            fontSize: '0.72rem',
                            lineHeight: 1.45,
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.5rem'
                          }}
                        >
                          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                          <div>
                            <strong style={{ display: 'block', marginBottom: '0.12rem' }}>
                              Konfigurasi Aulaa Belum Lengkap (API Key Kosong)
                            </strong>
                            Saluran otomatis Aulaa diaktifkan namun API Key belum diisi. Simpan API Key &amp; Webhook Secret lalu jalankan <strong>Uji Koneksi</strong> agar pembayaran otomatis dapat menerbitkan tagihan.
                          </div>
                        </div>
                      )}

                      {/* API Key */}
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                          <label style={{ fontSize: '0.75rem', fontWeight: 700, color: theme.textPrimary }}>
                            Aulaa API Key:
                          </label>
                          <button className="finance-utility"
                            type="button"
                            onClick={() => setShowAulaaSecrets(!showAulaaSecrets)}
                            style={{ minHeight: '44px', background: 'none', border: 'none', color: isDark ? '#34d399' : '#047857', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                          >
                            {showAulaaSecrets ? <EyeOff size={13} /> : <Eye size={13} />}
                            <span>{showAulaaSecrets ? 'Tutup' : 'Lihat'}</span>
                          </button>
                        </div>
                        <input
                          type={showAulaaSecrets ? 'text' : 'password'}
                          value={googleSettings.aulaa_api_key || ''}
                          onChange={(e) => setGoogleSettings((prev: any) => ({ ...prev, aulaa_api_key: e.target.value }))}
                          placeholder="aulk_live_xxxxxxxxxxxxxxxx"
                          style={{
                            width: '100%',
                            minHeight: '44px',
                            padding: '0.6rem 0.75rem',
                            borderRadius: '0.55rem',
                            backgroundColor: theme.cardAlt,
                            border: `1px solid ${theme.border}`,
                            color: theme.textPrimary,
                            fontSize: '0.8rem',
                            fontFamily: 'monospace'
                          }}
                        />
                      </div>

                      {/* Webhook Secret */}
                      <div>
                        <label style={{ fontSize: '0.75rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.3rem' }}>
                          Aulaa Webhook Secret (HMAC-SHA256):
                        </label>
                        <input
                          type={showAulaaSecrets ? 'text' : 'password'}
                          value={googleSettings.aulaa_webhook_secret || ''}
                          onChange={(e) => setGoogleSettings((prev: any) => ({ ...prev, aulaa_webhook_secret: e.target.value }))}
                          placeholder="whsec_xxxxxxxxxxxxxxxxxxxxxxxx"
                          style={{
                            width: '100%',
                            minHeight: '44px',
                            padding: '0.6rem 0.75rem',
                            borderRadius: '0.55rem',
                            backgroundColor: theme.cardAlt,
                            border: `1px solid ${theme.border}`,
                            color: theme.textPrimary,
                            fontSize: '0.8rem',
                            fontFamily: 'monospace'
                          }}
                        />
                      </div>

                      {/* Base URL */}
                      <div>
                        <label style={{ fontSize: '0.75rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.3rem' }}>
                          Base URL API:
                        </label>
                        <input
                          type="text"
                          value={googleSettings.aulaa_base_url || 'https://api.aulaa.co/v1'}
                          onChange={(e) => setGoogleSettings((prev: any) => ({ ...prev, aulaa_base_url: e.target.value }))}
                          placeholder="https://api.aulaa.co/v1"
                          style={{
                            width: '100%',
                            minHeight: '44px',
                            padding: '0.6rem 0.75rem',
                            borderRadius: '0.55rem',
                            backgroundColor: theme.cardAlt,
                            border: `1px solid ${theme.border}`,
                            color: theme.textPrimary,
                            fontSize: '0.8rem'
                          }}
                        />
                      </div>

                      {/* Connection Test Tool */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                        <button
                          type="button"
                          disabled={isTestingAulaa || !googleSettings.aulaa_api_key}
                          onClick={handleTestAulaaConnection}
                          style={{
                            width: '100%',
                            minHeight: '44px',
                            padding: '0.6rem 0.95rem',
                            borderRadius: '0.55rem',
                            backgroundColor: isTestingAulaa ? theme.cardAlt : 'rgba(16, 185, 129, 0.15)',
                            color: isDark ? '#34d399' : '#047857',
                            border: '1px solid rgba(16, 185, 129, 0.35)',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            cursor: (isTestingAulaa || !googleSettings.aulaa_api_key) ? 'not-allowed' : 'pointer',
                            opacity: (!googleSettings.aulaa_api_key) ? 0.55 : 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.45rem',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          {isTestingAulaa ? <Loader2 size={14} className="animate-spin" /> : <Zap size={14} />}
                          <span>{isTestingAulaa ? 'Menguji Koneksi...' : 'Uji Koneksi & Cek Metode Aktif'}</span>
                        </button>

                        {aulaaTestResult && (
                          <div style={{
                            padding: '0.75rem 0.85rem',
                            borderRadius: '0.6rem',
                            backgroundColor: aulaaTestResult.success ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
                            border: `1px solid ${aulaaTestResult.success ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)'}`,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.4rem'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', fontWeight: 700, color: aulaaTestResult.success ? (isDark ? '#34d399' : '#047857') : (isDark ? '#fca5a5' : '#b91c1c') }}>
                              {aulaaTestResult.success ? <CheckCircle2 size={14} style={{ flexShrink: 0 }} /> : <AlertCircle size={14} style={{ flexShrink: 0 }} />}
                              <span>{aulaaTestResult.message}</span>
                            </div>
                            {aulaaTestResult.methods && aulaaTestResult.methods.length > 0 && (
                              <div>
                                <span style={{ fontSize: '0.68rem', color: theme.textSecondary, display: 'block', marginBottom: '0.35rem' }}>
                                  Metode Pembayaran Terdeteksi pada Project Aulaa:
                                </span>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                                  {aulaaTestResult.methods.map((m: any, idx: number) => (
                                    <span
                                      key={idx}
                                      style={{
                                        fontSize: '0.66rem',
                                        fontWeight: 600,
                                        padding: '0.2rem 0.5rem',
                                        borderRadius: '9999px',
                                        backgroundColor: theme.surface,
                                        border: `1px solid ${theme.border}`,
                                        color: theme.textPrimary
                                      }}
                                    >
                                      {m.name || m.code} ({m.type})
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Webhook URL Box */}
                      <div style={{
                        padding: '0.75rem',
                        borderRadius: '0.6rem',
                        backgroundColor: 'rgba(16, 185, 129, 0.08)',
                        border: '1px solid rgba(16, 185, 129, 0.25)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.35rem'
                      }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: isDark ? '#34d399' : '#047857' }}>
                          URL Webhook Catavor:
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <code style={{
                            flex: 1,
                            fontSize: '0.7rem',
                            padding: '0.35rem 0.5rem',
                            backgroundColor: theme.surface,
                            borderRadius: '0.35rem',
                            border: `1px solid ${theme.border}`,
                            color: theme.textPrimary,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}>
                            {typeof window !== 'undefined' ? `${window.location.origin}/api/payments/webhook/aulaa` : '/api/payments/webhook/aulaa'}
                          </code>
                          <button className="finance-utility"
                            type="button"
                            onClick={() => {
                              if (typeof window !== 'undefined') {
                                navigator.clipboard.writeText(`${window.location.origin}/api/payments/webhook/aulaa`);
                                setCopiedWebhookUrl(true);
                                setTimeout(() => setCopiedWebhookUrl(false), 2000);
                                showToast('URL webhook disalin!', 'success');
                              }
                            }}
                            style={{
                              minHeight: '44px',
                              padding: '0 0.65rem',
                              borderRadius: '0.4rem',
                              backgroundColor: copiedWebhookUrl ? '#047857' : theme.surface,
                              color: copiedWebhookUrl ? '#ffffff' : theme.textPrimary,
                              border: `1px solid ${theme.border}`,
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.25rem'
                            }}
                          >
                            {copiedWebhookUrl ? <CheckCheck size={13} /> : <Copy size={13} />}
                            <span>{copiedWebhookUrl ? 'Tersalin' : 'Salin'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                ) : null;

                // PANEL 2: MANUAL PAYMENTS (QRIS, BANK TRANSFER, E-WALLET)
                const isQrisStaged = (googleSettings.payment_qris_manual_image || '').trim() !== savedQrisImage;
                const qrisImageControl = (
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem', flexWrap: 'wrap', gap: '0.45rem' }}>
                        <label style={{ fontSize: '0.75rem', fontWeight: 700, color: theme.textPrimary, margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                          <span>Gambar QRIS Merchant:</span>
                          {isQrisStaged ? (
                            <span style={{
                              fontSize: '0.65rem',
                              fontWeight: 800,
                              padding: '0.12rem 0.45rem',
                              borderRadius: '0.35rem',
                              backgroundColor: 'rgba(245, 158, 11, 0.15)',
                              color: isDark ? '#fbbf24' : '#92400e',
                              border: '1px solid rgba(245, 158, 11, 0.3)'
                            }}>
                              Draf Belum Disimpan
                            </span>
                          ) : googleSettings.payment_qris_manual_image ? (
                            <span style={{
                              fontSize: '0.65rem',
                              fontWeight: 800,
                              padding: '0.12rem 0.45rem',
                              borderRadius: '0.35rem',
                              backgroundColor: 'rgba(16, 185, 129, 0.12)',
                              color: isDark ? '#34d399' : '#047857',
                              border: '1px solid rgba(16, 185, 129, 0.25)'
                            }}>
                              Tersimpan Aktif
                            </span>
                          ) : null}
                        </label>
                        {isQrisStaged && (
                          <button
                            type="button"
                            onClick={() => setGoogleSettings((prev: any) => ({ ...prev, payment_qris_manual_image: savedQrisImage }))}
                            style={{
                              minHeight: '44px',
                              border: 'none',
                              background: 'transparent',
                              color: theme.textSecondary,
                              fontSize: '0.7rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                              padding: '0.1rem 0.35rem',
                              textDecoration: 'underline'
                            }}
                            title="Kembalikan ke gambar QRIS yang terakhir disimpan"
                          >
                            Batal / Kembalikan ke Awal
                          </button>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{ width: '64px', height: '64px', borderRadius: '0.65rem', overflow: 'hidden', flexShrink: 0 }}>
                          <SafeImage
                            src={googleSettings.payment_qris_manual_image}
                            alt="QRIS Merchant"
                            emptyLabel="Belum Ada QRIS"
                            emptySubLabel="Unggah berkas QRIS"
                            errorLabel="QRIS Rusak"
                            errorSubLabel="Tidak terbaca"
                            compact={true}
                            objectFit="contain"
                            isDark={isDark}
                            title={googleSettings.payment_qris_manual_image ? 'Pratinjau Gambar QRIS' : 'QRIS belum diunggah'}
                          />
                        </div>
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                          <input
                            type="text"
                            className="mobile-field"
                            value={visibleImageUrlValue(googleSettings.payment_qris_manual_image)}
                            onChange={(e) => {
                              revokePendingBlobUrl(pendingQRISImage?.previewUrl);
                              setPendingQRISImage(null);
                              setGoogleSettings((prev: any) => ({ ...prev, payment_qris_manual_image: e.target.value }));
                            }}
                            placeholder="Unggah berkas QRIS atau tempel URL gambar..."
                            style={{
                              width: '100%',
                              minHeight: '44px',
                              padding: '0.45rem 0.65rem',
                              borderRadius: '0.45rem',
                              backgroundColor: theme.cardAlt,
                              border: `1px solid ${theme.border}`,
                              color: theme.textPrimary,
                              fontSize: '0.75rem'
                            }}
                          />
                          <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
                            <label style={{
                              minHeight: '44px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0 0.75rem',
                              borderRadius: '0.45rem',
                              backgroundColor: theme.surface,
                              border: `1px solid ${theme.border}`,
                              color: theme.textPrimary,
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              cursor: isUploadingQRISImage ? 'not-allowed' : 'pointer',
                              width: 'fit-content'
                            }}>
                              <Upload size={13} color="#0284c7" />
                              <span>{isUploadingQRISImage ? 'Mengunggah...' : 'Unggah File QRIS'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                disabled={isUploadingQRISImage}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleUploadQRISImage(f);
                                  e.target.value = '';
                                }}
                                style={{ display: 'none' }}
                              />
                            </label>
                            {googleSettings.payment_qris_manual_image && (
                              <button
                                type="button"
                                onClick={() => {
                                  revokePendingBlobUrl(pendingQRISImage?.previewUrl);
                                  setPendingQRISImage(null);
                                  setGoogleSettings((prev: any) => ({ ...prev, payment_qris_manual_image: '' }));
                                }}
                                style={{
                                  minHeight: '44px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  padding: '0 0.75rem',
                                  borderRadius: '0.45rem',
                                  backgroundColor: 'transparent',
                                  border: `1px solid ${theme.border}`,
                                  color: isDark ? '#fca5a5' : '#b91c1c',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  cursor: 'pointer'
                                }}
                              >
                                <Trash2 size={13} />
                                <span>Hapus</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                  const manualPanel = manOn ? (
                    <ManualPaymentSettingsPanel
                      device="mobile"
                      isDark={isDark}
                      settings={googleSettings}
                      onChange={(patch) => setGoogleSettings((prev: any) => ({ ...prev, ...patch }))}
                      onWarnLastDisabled={(msg) => showToast(msg, 'error')}
                      qrisImageControl={qrisImageControl}
                    />
                  ) : null;

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      {gatewayPanel}
                      {manualPanel}
                    </div>
                  );
              })()}
              <div className="finance-save-bar">
                <button type="button" className="finance-action" onClick={handleSavePaymentSettings} disabled={savingSettings}>
                  {savingSettings ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                  {savingSettings ? 'Menyimpan...' : 'Simpan pengaturan'}
                </button>
              </div>
            </div>
          )}

          {/* Mobile Coupon Management Sub-Tab */}
          {financeSubTab === 'coupons' && canManageCoupons && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Header Info & Create Button */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                backgroundColor: theme.surface,
                padding: '0.9rem',
                borderRadius: '0.85rem',
                border: `1px solid ${theme.border}`
              }}>
                <div>
                  <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: theme.textPrimary }}>
                    Kupon langganan
                  </h4>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.72rem', color: theme.textSecondary }}>
                    Kelola diskon, kuota, dan masa berlaku kupon.
                  </p>
                </div>
                <button
                  type="button"
                  className="finance-action"
                  onClick={handleOpenCreateCouponModal}
                  style={{
                    minHeight: '44px',
                    padding: '0 0.85rem',
                    borderRadius: '0.55rem',
                    backgroundColor: '#047857',
                    border: 'none',
                    color: '#ffffff',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    whiteSpace: 'nowrap'
                  }}
                >
                  <Plus size={15} />
                  <span>Tambah</span>
                </button>
              </div>

              {/* Search Bar */}
              <div style={{ position: 'relative' }}>
                <Search size={15} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: theme.textSecondary }} />
                <input
                  type="text"
                  aria-label="Cari kupon"
                  placeholder="Cari kode atau nama kupon..."
                  value={couponSearchFilter}
                  onChange={(e) => setCouponSearchFilter(e.target.value)}
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0.6rem 0.85rem 0.6rem 2.35rem',
                    borderRadius: '0.55rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.8rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <CouponFilters Picker={MobileCustomSelect} facets={couponPage.facets} ready={couponPage.ready} status={couponPage.status} kind={couponPage.kind}
                onStatus={couponPage.setStatus} onKind={couponPage.setKind} />
              {/* Coupons Card List */}
              {couponPage.error ? null : loadingCoupons ? (
                <div style={{ textAlign: 'center', padding: '2rem 1rem', color: theme.textSecondary, fontSize: '0.8rem' }}>
                  Memuat daftar kupon...
                </div>
              ) : (() => {
                const filtered = coupons;
                if (filtered.length === 0) {
                  return (
                    <div style={{
                      textAlign: 'center',
                      padding: '2.5rem 1rem',
                      backgroundColor: theme.surface,
                      borderRadius: '0.85rem',
                      border: `1px solid ${theme.border}`,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.65rem'
                    }}>
                      <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: theme.cardAlt, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Tag size={24} style={{ color: theme.textSecondary }} />
                      </div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 800, color: theme.textPrimary }}>
                        {couponSearchFilter ? 'Kupon Tidak Ditemukan' : 'Belum Ada Kupon'}
                      </div>
                      <p style={{ fontSize: '0.74rem', color: theme.textSecondary, margin: 0, maxWidth: '280px', lineHeight: 1.4 }}>
                        {couponSearchFilter
                          ? `Tidak ada kupon yang cocok dengan kata kunci "${couponSearchFilter}".`
                          : 'Buat kupon promosi atau kupon uji coba gratis untuk merchant pertama Anda.'}
                      </p>
                      {!couponSearchFilter && (
                        <button
                          type="button"
                          className="finance-action"
                          onClick={handleOpenCreateCouponModal}
                          style={{
                            minHeight: '44px',
                            padding: '0 1rem',
                            borderRadius: '0.55rem',
                            backgroundColor: '#047857',
                            border: 'none',
                            color: '#ffffff',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            marginTop: '0.5rem'
                          }}
                        >
                          <Plus size={15} />
                          <span>Buat Kupon Pertama</span>
                        </button>
                      )}
                    </div>
                  );
                }

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {filtered.map((item: any) => {
                      const isFree = item.type === 'free';
                      const isExpired = item.expires_at && new Date(item.expires_at) < new Date();
                      const isLimitReached = item.usage_limit > 0 && item.used_count >= item.usage_limit;

                      return (
                        <div
                          key={item.id || item.code}
                          style={{
                            padding: '1rem',
                            backgroundColor: theme.surface,
                            borderRadius: '0.85rem',
                            border: `1px solid ${item.is_active && !isExpired && !isLimitReached ? theme.border : 'rgba(239, 68, 68, 0.25)'}`,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.65rem'
                          }}
                        >
                          {/* Card Top: Code + Badge */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              <span style={{ fontSize: '0.95rem', fontWeight: 900, color: theme.textPrimary, letterSpacing: '0.04em' }}>
                                {item.code}
                              </span>
                              <span style={{
                                fontSize: '0.65rem',
                                fontWeight: 800,
                                padding: '0.15rem 0.5rem',
                                borderRadius: '999px',
                                backgroundColor: isFree ? 'rgba(16, 185, 129, 0.12)' : 'rgba(3, 105, 161, 0.12)',
                                color: isFree ? (isDark ? '#34d399' : '#047857') : (isDark ? '#38bdf8' : '#0369a1'),
                                border: isFree ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(3, 105, 161, 0.3)'
                              }}>
                                {isFree ? '100% GRATIS' : `DISKON Rp ${Number(item.discount || 0).toLocaleString('id-ID')}`}
                              </span>
                            </div>

                            <span style={{
                              fontSize: '0.65rem',
                              fontWeight: 800,
                              padding: '0.15rem 0.5rem',
                              borderRadius: '999px',
                              backgroundColor: !item.is_active ? 'rgba(239, 68, 68, 0.12)' : (isExpired || isLimitReached ? 'rgba(245, 158, 11, 0.12)' : 'rgba(16, 185, 129, 0.12)'),
                              color: !item.is_active ? (isDark ? '#fca5a5' : '#b91c1c') : (isExpired || isLimitReached ? (isDark ? '#fbbf24' : '#92400e') : (isDark ? '#34d399' : '#047857')),
                              border: !item.is_active ? '1px solid rgba(239, 68, 68, 0.25)' : (isExpired || isLimitReached ? '1px solid rgba(245, 158, 11, 0.25)' : '1px solid rgba(16, 185, 129, 0.25)')
                            }}>
                              {!item.is_active ? 'NONAKTIF' : (isExpired ? 'KEDALUWARSA' : (isLimitReached ? 'HABIS' : 'AKTIF'))}
                            </span>
                          </div>

                          {/* Label Description */}
                          <div style={{ fontSize: '0.78rem', color: theme.textSecondary }}>
                            {item.label}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.7rem', color: theme.textSecondary }}>Berlaku Paket:</span>
                            <CouponPlanBadges
                              applicablePlans={item.applicable_plans}
                              plans={couponPlanOptions}
                              isDark={isDark}
                            />
                          </div>

                          {/* Metadata row */}
                          <div style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 1fr',
                            gap: '0.5rem',
                            padding: '0.55rem 0.75rem',
                            backgroundColor: theme.cardAlt,
                            borderRadius: '0.5rem',
                            fontSize: '0.72rem'
                          }}>
                            <div>
                              <span style={{ color: theme.textSecondary }}>Pemakaian: </span>
                              <strong style={{ color: theme.textPrimary }}>
                                {item.used_count || 0} {item.usage_limit > 0 ? `/ ${item.usage_limit}` : '(Tanpa batas)'}
                              </strong>
                            </div>
                            <div>
                              <span style={{ color: theme.textSecondary }}>Berlaku: </span>
                              <strong style={{ color: theme.textPrimary }}>
                                {item.expires_at ? new Date(item.expires_at).toLocaleDateString('id-ID') : 'Permanen'}
                              </strong>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div style={{ display: 'flex', gap: '0.4rem', borderTop: `1px solid ${theme.border}`, paddingTop: '0.55rem' }}>
                            <button
                              type="button"
                              onClick={() => handleToggleCoupon(item.code)}
                              disabled={togglingCouponCode === item.code}
                              style={{
                                flex: 1,
                                minHeight: '44px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.35rem',
                                borderRadius: '0.45rem',
                                border: `1px solid ${theme.border}`,
                                backgroundColor: item.is_active ? 'rgba(239, 68, 68, 0.08)' : 'rgba(16, 185, 129, 0.08)',
                                color: item.is_active ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#34d399' : '#047857'),
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                cursor: 'pointer'
                              }}
                            >
                              <Power size={13} />
                              <span>{togglingCouponCode === item.code ? '...' : (item.is_active ? 'Nonaktifkan' : 'Aktifkan')}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenEditCouponModal(item)}
                              style={{
                                flex: 1,
                                minHeight: '44px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.35rem',
                                borderRadius: '0.45rem',
                                border: `1px solid ${theme.border}`,
                                backgroundColor: theme.surface,
                                color: theme.textPrimary,
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                cursor: 'pointer'
                              }}
                            >
                              <Edit2 size={13} />
                              <span>Edit</span>
                            </button>

                            <button
                              type="button"
                              aria-label={`Hapus kupon ${item.code}`}
                              onClick={() => {
                                setConfirmPortalAction({
                                  title: 'Hapus Kupon Diskon?',
                                  subtitle: `Kode kupon ${item.code}`,
                                  message: `Kupon "${item.code}" akan dihapus permanen dan tidak lagi dapat dipakai oleh merchant saat checkout langganan.`,
                                  confirmLabel: 'Hapus Kupon',
                                  tone: 'danger',
                                  onConfirm: () => handleDeleteCoupon(item.code)
                                });
                              }}
                              disabled={deletingCouponCode === item.code}
                              style={{
                                width: '44px',
                                minHeight: '44px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                borderRadius: '0.45rem',
                                border: `1px solid ${theme.border}`,
                                backgroundColor: 'transparent',
                                color: isDark ? '#fca5a5' : '#b91c1c',
                                cursor: 'pointer'
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
              <FinancePager list={couponPage} device="mobile" />
            </div>
          )}

          {/* Modal Bottom Sheet Add/Edit Coupon (Mobile) */}
          {showCouponModal && (() => {
            const onCouponTouchStart = (e: React.TouchEvent) => {
              couponTouchStartYRef.current = e.touches[0].clientY;
              couponDragYRef.current = 0;
              setIsDraggingCoupon(true);
            };
            const onCouponTouchMove = (e: React.TouchEvent) => {
              if (couponTouchStartYRef.current === null) return;
              const rawDelta = e.touches[0].clientY - couponTouchStartYRef.current;
              const damped = rawDelta < 0 ? -24 * (1 - Math.exp(rawDelta / 120)) : rawDelta;
              couponDragYRef.current = damped;
              setCouponDragY(damped);
            };
            const onCouponTouchEnd = () => {
              const delta = couponDragYRef.current;
              couponTouchStartYRef.current = null;
              couponDragYRef.current = 0;
              setIsDraggingCoupon(false);
              if (delta >= 70) {
                setCouponDragY(520);
                setTimeout(() => {
                  setCouponDragY(0);
                  setShowCouponModal(false);
                }, 220);
              } else {
                setCouponDragY(0);
              }
            };
            return (
            <div
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.65)',
                backdropFilter: 'blur(4px)',
                zIndex: 9999,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-end',
                animation: 'fadeIn 0.2s ease'
              }}
              onClick={() => { setCouponDragY(0); setShowCouponModal(false); }}
            >
              <div
                style={{
                  position: 'relative',
                  backgroundColor: theme.surface,
                  borderTopLeftRadius: '1.5rem',
                  borderTopRightRadius: '1.5rem',
                  maxHeight: '90dvh',
                  display: 'flex',
                  flexDirection: 'column',
                  boxShadow: '0 -10px 40px rgba(0, 0, 0, 0.3)',
                  overflow: 'visible',
                  transform: `translateY(${couponDragY}px)`,
                  transition: isDraggingCoupon ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
                role="dialog"
                aria-modal="true"
                aria-label={editingCoupon ? `Edit Kupon ${editingCoupon.code}` : 'Tambah Kupon Baru'}
                data-mobile-bottom-sheet="true"
                onClick={(e) => e.stopPropagation()}
              >
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: '-64px',
                    height: '64px',
                    backgroundColor: theme.surface,
                    pointerEvents: 'none'
                  }}
                />
                <div style={{ overflow: 'hidden', borderTopLeftRadius: '1.5rem', borderTopRightRadius: '1.5rem', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                {/* Drag Handle Bar + Clean Header (Anti-Stiff touchAction: none, no X button) */}
                <div
                  onTouchStart={onCouponTouchStart}
                  onTouchMove={onCouponTouchMove}
                  onTouchEnd={onCouponTouchEnd}
                  style={{ touchAction: 'none', userSelect: 'none' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'center', padding: '0.75rem 0 0.35rem 0' }}>
                    <div style={{ width: '38px', height: '4px', borderRadius: '999px', backgroundColor: theme.border }} />
                  </div>

                  {/* Clean Header (Haram tombol close 'X' di header per standard mobile) */}
                  <div style={{ padding: '0.5rem 1.25rem 0.85rem 1.25rem', borderBottom: `1px solid ${theme.border}`, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Tag size={18} color="#10b981" />
                    <div>
                      <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: theme.textPrimary }}>
                        {editingCoupon ? `Edit Kupon ${editingCoupon.code}` : 'Tambah Kupon Baru'}
                      </h3>
                      <p style={{ margin: 0, fontSize: '0.72rem', color: theme.textSecondary }}>
                        Konfigurasi aturan pemotongan biaya pendaftaran &amp; paket.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Body Form */}
                <form onSubmit={handleSaveCoupon} style={{ padding: '1rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px)) 1.25rem', overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                  <div>
                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                      Kode Kupon (Wajib Huruf Besar/Angka) *
                    </label>
                    <input
                      {...buildCouponInputProps(
                        (val) => setCouponForm((prev: any) => ({ ...prev, code: val })),
                        { stripInvalidChars: true },
                      )}
                      required
                      placeholder="CONTOH: PROMOHEMAT"
                      value={couponForm.code}
                      style={{
                        width: '100%',
                        minHeight: '44px',
                        padding: '0.6rem 0.85rem',
                        borderRadius: '0.55rem',
                        backgroundColor: theme.cardAlt,
                        border: `1px solid ${theme.border}`,
                        color: theme.textPrimary,
                        fontSize: '0.82rem',
                        textTransform: 'uppercase',
                        fontWeight: 700,
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                      Deskripsi / Label Kupon *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Diskon Grand Opening 50%"
                      value={couponForm.label}
                      onChange={(e) => setCouponForm({ ...couponForm, label: e.target.value })}
                      style={{
                        width: '100%',
                        minHeight: '44px',
                        padding: '0.6rem 0.85rem',
                        borderRadius: '0.55rem',
                        backgroundColor: theme.cardAlt,
                        border: `1px solid ${theme.border}`,
                        color: theme.textPrimary,
                        fontSize: '0.82rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  {/* Tipe Kupon Segmented Switcher */}
                  <div>
                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                      Tipe Kupon
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem' }}>
                      <button
                        type="button"
                        onClick={() => setCouponForm({ ...couponForm, type: 'discount' })}
                        style={{
                          minHeight: '44px',
                          borderRadius: '0.55rem',
                          border: couponForm.type === 'discount' ? '2px solid #10b981' : `1px solid ${theme.border}`,
                          backgroundColor: couponForm.type === 'discount' ? 'rgba(16, 185, 129, 0.12)' : theme.cardAlt,
                          color: couponForm.type === 'discount' ? (isDark ? '#34d399' : '#047857') : theme.textSecondary,
                          fontWeight: 700,
                          fontSize: '0.76rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          cursor: 'pointer'
                        }}
                      >
                        <Percent size={14} />
                        <span>Potongan Nominal</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCouponForm({ ...couponForm, type: 'free', discount: 0 })}
                        style={{
                          minHeight: '44px',
                          borderRadius: '0.55rem',
                          border: couponForm.type === 'free' ? '2px solid #10b981' : `1px solid ${theme.border}`,
                          backgroundColor: couponForm.type === 'free' ? 'rgba(16, 185, 129, 0.12)' : theme.cardAlt,
                          color: couponForm.type === 'free' ? (isDark ? '#34d399' : '#047857') : theme.textSecondary,
                          fontWeight: 700,
                          fontSize: '0.76rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          cursor: 'pointer'
                        }}
                      >
                        <Sparkles size={14} />
                        <span>Gratis 100% (Free)</span>
                      </button>
                    </div>
                  </div>

                  {couponForm.type === 'discount' && (
                    <div>
                      <label style={{ fontSize: '0.75rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                        Nominal Potongan (Rp) *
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
                          padding: '0.6rem 0.85rem',
                          borderRadius: '0.55rem',
                          backgroundColor: theme.cardAlt,
                          border: `1px solid ${theme.border}`,
                          color: theme.textPrimary,
                          fontSize: '0.82rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                    <div>
                      <label style={{ fontSize: '0.75rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                        Batas Pakai (0 = Bebas)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={couponForm.usage_limit}
                        onChange={(e) => setCouponForm({ ...couponForm, usage_limit: Number(e.target.value) })}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.6rem 0.85rem',
                          borderRadius: '0.55rem',
                          backgroundColor: theme.cardAlt,
                          border: `1px solid ${theme.border}`,
                          color: theme.textPrimary,
                          fontSize: '0.82rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.75rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                        Tanggal Kedaluwarsa
                      </label>
                      <input
                        type="date"
                        value={couponForm.expires_at}
                        onChange={(e) => setCouponForm({ ...couponForm, expires_at: e.target.value })}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.6rem 0.85rem',
                          borderRadius: '0.55rem',
                          backgroundColor: theme.cardAlt,
                          border: `1px solid ${theme.border}`,
                          color: theme.textPrimary,
                          fontSize: '0.82rem',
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
                    surfaceColor={theme.surface}
                    cardAltColor={theme.cardAlt}
                    borderColor={theme.border}
                    textPrimaryColor={theme.textPrimary}
                    textSecondaryColor={theme.textSecondary}
                  />

                  {/* Switch is_active */}
                  <label style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.65rem',
                    cursor: 'pointer',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.55rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`
                  }}>
                    <input
                      type="checkbox"
                      checked={couponForm.is_active}
                      onChange={(e) => setCouponForm({ ...couponForm, is_active: e.target.checked })}
                      style={{ width: '18px', height: '18px', accentColor: '#10b981' }}
                    />
                    <div>
                      <strong style={{ fontSize: '0.78rem', color: theme.textPrimary, display: 'block' }}>Kupon Aktif</strong>
                      <span style={{ fontSize: '0.68rem', color: theme.textSecondary }}>Pengguna dapat langsung menerapkan kupon ini saat checkout.</span>
                    </div>
                  </label>

                  {/* Footer Action Buttons */}
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={() => setShowCouponModal(false)}
                      style={{
                        flex: 1,
                        minHeight: '44px',
                        padding: '0.65rem',
                        borderRadius: '0.55rem',
                        border: `1px solid ${theme.border}`,
                        backgroundColor: 'transparent',
                        color: theme.textSecondary,
                        fontSize: '0.8rem',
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
                        flex: 1.5,
                        minHeight: '44px',
                        padding: '0.65rem',
                        borderRadius: '0.55rem',
                        border: 'none',
                        backgroundColor: '#047857',
                        color: '#ffffff',
                        fontSize: '0.8rem',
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
            </div>
            );
          })()}

          {financeSubTab === 'plans' && canManagePlans && (
            <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}><AdminSubscriptionPlansConsole
              device="mobile"
              token={token}
              isDark={isDark}
              theme={theme as any}
              onToast={(msg, type) => showToast(msg, type || 'success')}
            /></React.Suspense>
          )}
        </div>
      )}
    </>
  );
};

export default MobilePlatformFinanceView;
