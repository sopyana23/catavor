import React, { useState } from 'react';
import { CouponPlanBadges } from '../../../shared/finance/CouponPlanScopePicker';
import { CouponFilters, FinanceNav, OrderFilters, PaymentModePicker } from '../../../shared/finance/FinanceControls';
import { financeColors, resolvePickerFamilyState } from '../../../shared/finance/financeControlsHelpers';
import { FinancePager } from '../../../shared/finance/FinancePaging';
import { ManualPaymentSettingsPanel } from '../../../shared/finance/ManualPaymentSettingsPanel';
import { revokePendingBlobUrl, visibleImageUrlValue } from '../../../shared/upload/deferredImageUpload';
import { ImpactConfirmDialog } from '../../../shared/admin/ImpactConfirmDialog';
import { resolveStoreDisplayWhatsApp } from '../../../shared/whatsapp/quickStoreWhatsApp';
import { DesktopCustomSelect } from '../components/DesktopCustomSelect';
import { SafeImage } from '../components/SafeImage';
import { AlertCircle, AlertTriangle, CheckCheck, CheckCircle2, Clock, Copy, CreditCard, DollarSign, ExternalLink, Eye, EyeOff, FileText, Layers, Loader2, Plus, QrCode, RefreshCw, RotateCcw, Search, ShieldAlert, Sliders, SlidersHorizontal, Sparkles, Store, Tag, Trash2, Upload, X, XCircle, Zap } from 'lucide-react';

const AdminSubscriptionPlansConsole = React.lazy(() => import('../../../shared/subscription/AdminSubscriptionPlansConsole').then(m => ({ default: m.AdminSubscriptionPlansConsole })));

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface PlatformFinanceConsoleViewProps {
  actionLoading: any;
  aulaaTestResult: any;
  canManageCoupons: any;
  canManageFinance: any;
  canManagePaymentSettings: any;
  canManagePlans: any;
  canReadOrders: any;
  canReadRevenue: any;
  copiedWebhookUrl: any;
  couponPage: any;
  couponPlanOptions: any[];
  couponSearchQuery: any;
  coupons: any[];
  deletingCouponCode: any;
  describeSubscriptionOrder: (...args: any[]) => any;
  fetchCoupons: (...args: any[]) => any;
  financeSubTab: any;
  googleSettings: any;
  handleDeleteCoupon: (...args: any[]) => any;
  handleOpenCreateCouponModal: (...args: any[]) => any;
  handleOpenEditCouponModal: (...args: any[]) => any;
  handleSavePaymentSettings: (...args: any[]) => any;
  handleSyncOrderWithAulaa: (...args: any[]) => any;
  handleTestAulaaConnection: (...args: any[]) => any;
  handleToggleCoupon: (...args: any[]) => any;
  handleUpdateOrderStatus: (...args: any[]) => any;
  handleUploadQRISImage: (...args: any[]) => any;
  isDark: any;
  isTestingAulaa: any;
  isUploadingQRISImage: any;
  loadData: (...args: any[]) => any;
  loadingCoupons: any;
  orderPage: any;
  orders: any[];
  ordersSearchQuery: any;
  pendingOrdersCount: any;
  pendingQRISImage: any;
  savedQrisImage: string;
  savingSettings: any;
  setConfirmPortalAction: FlexibleSetter;
  setCopiedWebhookUrl: FlexibleSetter;
  setCouponSearchQuery: any;
  setFinanceSubTab: (next: 'orders' | 'settings' | 'coupons' | 'plans') => void;
  setGoogleSettings: FlexibleSetter;
  setOrdersSearchQuery: any;
  setPendingQRISImage: FlexibleSetter;
  setRejectReasonInput: FlexibleSetter;
  setRejectingOrder: FlexibleSetter;
  setSelectedProofOrder: FlexibleSetter;
  setShowAulaaSecrets: FlexibleSetter;
  showAulaaSecrets: any;
  showToast: (...args: any[]) => any;
  syncingOrderId: any;
  theme: any;
  token: any;
}

export const PlatformFinanceConsoleView: React.FC<PlatformFinanceConsoleViewProps> = ({
  actionLoading,
  aulaaTestResult,
  canManageCoupons,
  canManageFinance,
  canManagePaymentSettings,
  canManagePlans,
  canReadOrders,
  canReadRevenue,
  copiedWebhookUrl,
  couponPage,
  couponPlanOptions,
  couponSearchQuery,
  coupons,
  deletingCouponCode,
  describeSubscriptionOrder,
  fetchCoupons,
  financeSubTab,
  googleSettings,
  handleDeleteCoupon,
  handleOpenCreateCouponModal,
  handleOpenEditCouponModal,
  handleSavePaymentSettings,
  handleSyncOrderWithAulaa,
  handleTestAulaaConnection,
  handleToggleCoupon,
  handleUpdateOrderStatus,
  handleUploadQRISImage,
  isDark,
  isTestingAulaa,
  isUploadingQRISImage,
  loadData,
  loadingCoupons,
  orderPage,
  orders,
  ordersSearchQuery,
  pendingOrdersCount,
  pendingQRISImage,
  savedQrisImage,
  savingSettings,
  setConfirmPortalAction,
  setCopiedWebhookUrl,
  setCouponSearchQuery,
  setFinanceSubTab,
  setGoogleSettings,
  setOrdersSearchQuery,
  setPendingQRISImage,
  setRejectReasonInput,
  setRejectingOrder,
  setSelectedProofOrder,
  setShowAulaaSecrets,
  showAulaaSecrets,
  showToast,
  syncingOrderId,
  theme,
  token,
}) => {
  const [pendingFinanceAction, setPendingFinanceAction] = useState<{
    order: any;
    desc: any;
    targetStatus: 'active' | 'pending_verification';
  } | null>(null);

  return (
    <>
      {<div className="finance-workspace" style={{ ...financeColors(isDark, theme), display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          <FinanceNav section={financeSubTab} select={setFinanceSubTab} settings={canManagePaymentSettings}
            coupons={canManageCoupons} pending={pendingOrdersCount} orders={canReadOrders} plans={canManagePlans}/>

          {financeSubTab === 'orders' && (() => {
            const filteredOrders = orders.map(o => ({ raw: o, desc: describeSubscriptionOrder(o) }));
            const { total: totalOrdersCount = 0, pending: pendingCount = 0, paid: activeCount = 0,
              rejected: rejectedCount = 0 } = orderPage.summary;
            const totalVerifiedRevenue = Number(orderPage.summary?.revenue ?? 0);
            const revenueRedacted = !canReadRevenue || Boolean(orderPage.summary?.revenue_redacted);

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {/* 4-Column Executive Summary Metrics */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.85rem' }}>
                  <div style={{
                    padding: '1rem 1.15rem',
                    borderRadius: '0.95rem',
                    backgroundColor: theme.surface,
                    border: `1px solid ${theme.border}`,
                    boxShadow: theme.cardShadow
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, color: theme.textMuted, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Total Pesanan Paket
                      </span>
                      <FileText size={15} color={isDark ? '#38bdf8' : '#0369a1'} />
                    </div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 900, color: theme.textPrimary }}>
                      {totalOrdersCount}
                    </div>
                    <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                      Seluruh metode &amp; konfigurasi
                    </span>
                  </div>

                  <div style={{
                    padding: '1rem 1.15rem',
                    borderRadius: '0.95rem',
                    backgroundColor: theme.surface,
                    border: pendingCount > 0 ? '1px solid rgba(250, 204, 21, 0.45)' : `1px solid ${theme.border}`,
                    boxShadow: theme.cardShadow
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, color: isDark ? '#facc15' : '#92400e', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Perlu Tindakan / Pending
                      </span>
                      <Clock size={15} color={isDark ? '#facc15' : '#92400e'} />
                    </div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 900, color: isDark ? '#facc15' : '#92400e' }}>
                      {pendingCount}
                    </div>
                    <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                      Menunggu verifikasi / bayar
                    </span>
                  </div>

                  <div style={{
                    padding: '1rem 1.15rem',
                    borderRadius: '0.95rem',
                    backgroundColor: theme.surface,
                    border: `1px solid ${theme.border}`,
                    boxShadow: theme.cardShadow
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, color: isDark ? '#34d399' : '#047857', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Paket Aktif (Lunas)
                      </span>
                      <CheckCircle2 size={15} color="#10b981" />
                    </div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 900, color: isDark ? '#34d399' : '#047857' }}>
                      {activeCount}
                    </div>
                    <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                      {rejectedCount} pesanan ditolak/batal
                    </span>
                  </div>

                  <div style={{
                    padding: '1rem 1.15rem',
                    borderRadius: '0.95rem',
                    backgroundColor: theme.surface,
                    border: `1px solid ${theme.border}`,
                    boxShadow: theme.cardShadow
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0369a1', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Pendapatan Terverifikasi
                      </span>
                      <DollarSign size={15} color={isDark ? '#38bdf8' : '#0369a1'} />
                    </div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 900, color: revenueRedacted ? theme.textMuted : theme.textPrimary }}>
                      {revenueRedacted ? 'Akses Omzet Dibatasi' : `Rp ${totalVerifiedRevenue.toLocaleString('id-ID')}`}
                    </div>
                    <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                      {revenueRedacted ? 'Perlu izin finance:revenue:read' : 'Akumulasi transaksi berstatus aktif'}
                    </span>
                  </div>
                </div>

                {/* Search & Dual Filter Command Bar (Status + Sistem Pembayaran) */}
                <div style={{
                  padding: '1rem 1.25rem',
                  borderRadius: '1rem',
                  backgroundColor: theme.surface,
                  border: `1px solid ${theme.border}`,
                  boxShadow: theme.cardShadow,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <div style={{ position: 'relative', flex: 1, minWidth: '280px' }}>
                      <Search size={15} color={theme.textMuted} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
                      <input
                        type="text"
                        value={ordersSearchQuery}
                        onChange={(e) => setOrdersSearchQuery(e.target.value)}
                        placeholder="Cari no. invoice, nama toko, pelanggan, pengirim, referensi Aulaa, atau kode kupon..."
                        style={{
                          width: '100%',
                          padding: '0.6rem 2.2rem 0.6rem 2.35rem',
                          borderRadius: '0.65rem',
                          backgroundColor: theme.cardAlt,
                          border: `1px solid ${theme.border}`,
                          color: theme.textPrimary,
                          fontSize: '0.8rem',
                          outline: 'none'
                        }}
                      />
                      {ordersSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setOrdersSearchQuery('')}
                          style={{
                            position: 'absolute',
                            right: '0.6rem',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            background: 'none',
                            border: 'none',
                            color: theme.textMuted,
                            cursor: 'pointer',
                            padding: '0.2rem',
                            display: 'flex'
                          }}
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => loadData()}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        padding: '0.6rem 1rem',
                        borderRadius: '0.65rem',
                        backgroundColor: theme.cardAlt,
                        border: `1px solid ${theme.border}`,
                        color: theme.textPrimary,
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <RefreshCw size={14} />
                      <span>Segarkan Data</span>
                    </button>
                  </div>

                  <OrderFilters Picker={DesktopCustomSelect} status={orderPage.status} channel={orderPage.kind}
                    facets={orderPage.facets} ready={orderPage.ready} onStatus={orderPage.setStatus} onChannel={orderPage.setKind}/>
                </div>

                {/* Orders Feed */}
                {!orderPage.ready ? null : filteredOrders.length === 0 ? (
                  <div style={{ padding: '3rem 1.5rem', textAlign: 'center', backgroundColor: theme.surface, borderRadius: '1.15rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                    <CreditCard size={38} color="#10b981" style={{ margin: '0 auto 0.65rem' }} />
                    <h4 style={{ margin: 0, color: theme.textPrimary, fontSize: '0.96rem', fontWeight: 800 }}>Tidak Ada Pesanan yang Sesuai Filter</h4>
                    <p style={{ margin: '0.3rem 0 0', color: theme.textSecondary, fontSize: '0.8rem' }}>
                      Coba ubah filter status, sistem pembayaran, atau kata kunci pencarian di atas.
                    </p>
                  </div>
                ) : (
                  filteredOrders.map(({ raw: o, desc }) => (
                    <div
                      key={o.id}
                      onClick={() => setSelectedProofOrder(o)}
                      style={{
                        padding: '1.25rem 1.35rem',
                        borderRadius: '1.15rem',
                        backgroundColor: theme.surface,
                        border: desc.isPending ? '1.5px solid rgba(250, 204, 21, 0.5)' : `1px solid ${theme.border}`,
                        boxShadow: theme.cardShadow,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.9rem',
                        cursor: 'pointer',
                        transition: 'border-color 0.2s ease, transform 0.15s ease'
                      }}
                    >
                      {/* Top Header Row: Badges + Order Number + Status */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <span style={{
                            padding: '0.22rem 0.6rem',
                            borderRadius: '999px',
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            backgroundColor: 'rgba(16, 185, 129, 0.15)',
                            color: isDark ? '#34d399' : '#047857',
                            border: '1px solid rgba(16, 185, 129, 0.3)'
                          }}>
                            {desc.planLabel}
                          </span>
                          <span style={{
                            padding: '0.22rem 0.6rem',
                            borderRadius: '999px',
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            backgroundColor: desc.configBadge.bg,
                            color: desc.configBadge.color,
                            border: `1px solid ${desc.configBadge.border}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem'
                          }}>
                            {desc.configType === 'gateway_aulaa' ? <Zap size={12} /> : desc.configType === 'manual_qris' ? <QrCode size={12} /> : desc.configType === 'coupon_free' ? <Tag size={12} /> : <CreditCard size={12} />}
                            <span>{desc.configBadge.label}</span>
                          </span>
                          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: theme.textSecondary, fontFamily: 'monospace' }}>
                            #{desc.orderNumber}
                          </span>
                          <span style={{ fontSize: '0.72rem', color: theme.textMuted }}>
                            • {o.created_at ? new Date(o.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Baru saja'}
                          </span>
                        </div>

                        <span style={{
                          padding: '0.24rem 0.65rem',
                          borderRadius: '999px',
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          backgroundColor: desc.statusMeta.bg,
                          color: desc.statusMeta.color,
                          border: `1px solid ${desc.statusMeta.border}`
                        }}>
                          {desc.statusMeta.label}
                        </span>
                      </div>

                      {/* Middle Row: Store & Customer Info vs Nominal Breakdown */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
                        <div style={{ flex: 1, minWidth: '240px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                            <Store size={16} color={isDark ? '#38bdf8' : '#0369a1'} />
                            <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: theme.textPrimary }}>
                              {desc.storeName}
                            </h4>
                            {desc.storeSlug && (
                              <span style={{ fontSize: '0.74rem', color: theme.textMuted, fontWeight: 600 }}>
                                (/{desc.storeSlug})
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: theme.textSecondary, marginTop: '0.28rem', display: 'flex', flexWrap: 'wrap', gap: '0.45rem 0.85rem', alignItems: 'center' }}>
                            <span>Pelanggan: <strong style={{ color: theme.textPrimary }}>{desc.customerName}</strong></span>
                            {(() => {
                              const wa = resolveStoreDisplayWhatsApp(desc.customerPhone);
                              if (!wa) return null;
                              return (
                                <span>
                                  • WA: <strong style={{ color: theme.textPrimary }}>{wa.displayText}{wa.extraCount > 0 ? ` (+${wa.extraCount})` : ''}</strong>
                                </span>
                              );
                            })()}
                            {desc.customerEmail && <span>• Email: {desc.customerEmail}</span>}
                          </div>
                        </div>

                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <span style={{ fontSize: '1.18rem', fontWeight: 900, color: isDark ? '#34d399' : '#047857', display: 'block' }}>
                            {desc.finalAmount === 0 ? 'GRATIS (Rp 0)' : `Rp ${desc.finalAmount.toLocaleString('id-ID')}`}
                          </span>
                          <div style={{ fontSize: '0.72rem', color: theme.textMuted, marginTop: '0.15rem' }}>
                            <span>Harga Dasar: Rp {desc.originalAmount.toLocaleString('id-ID')}</span>
                            {desc.discountAmount > 0 && (
                              <span style={{ color: isDark ? '#34d399' : '#047857', fontWeight: 700 }}> • Diskon: -Rp {desc.discountAmount.toLocaleString('id-ID')}</span>
                            )}
                            {desc.configType === 'manual_bank' && desc.uniqueCode > 0 && (
                              <span style={{ color: isDark ? '#fbbf24' : '#92400e', fontWeight: 700 }}> • Kode Unik: +{desc.uniqueCode}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Dynamic Payment System Configuration Specific Detail Box */}
                      <div style={{
                        padding: '0.8rem 1rem',
                        borderRadius: '0.8rem',
                        backgroundColor: theme.cardAlt,
                        border: `1px solid ${theme.border}`,
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                        gap: '0.65rem 1.25rem',
                        fontSize: '0.76rem'
                      }}>
                        <div>
                          <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                            Saluran &amp; Konfigurasi Pembayaran
                          </span>
                          <strong style={{ color: theme.textPrimary }}>{desc.subChannelLabel}</strong>
                          <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                            {desc.configBadge.modeDesc}
                          </div>
                        </div>

                        {desc.configType === 'gateway_aulaa' && (
                          <>
                            <div>
                              <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                Referensi Transaksi Aulaa
                              </span>
                              <strong style={{ color: desc.isGatewayUninitialized ? '#f87171' : (isDark ? '#38bdf8' : '#0369a1'), fontFamily: desc.gatewayRef ? 'monospace' : 'inherit' }}>
                                {desc.gatewayRef || (desc.isGatewayUninitialized ? 'Sesi gagal diterbitkan (pelanggan belum ditagih)' : 'Menunggu inisiasi checkout')}
                              </strong>
                              <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                                Provider: {desc.gatewayProvider.toUpperCase()}
                              </div>
                            </div>
                            <div>
                              <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                Tautan Checkout &amp; Webhook
                              </span>
                              <strong style={{ color: desc.gatewayLink ? (isDark ? '#34d399' : '#047857') : theme.textSecondary }}>
                                {desc.gatewayLink ? 'Link Pembayaran Tersedia' : 'Tidak ada link aktif'}
                              </strong>
                              <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                                {desc.gatewayRawResponse ? 'Payload respons gateway tercatat' : 'Menunggu callback webhook'}
                              </div>
                            </div>
                          </>
                        )}

                        {desc.configType === 'manual_qris' && (
                          <>
                            <div>
                              <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                Pengirim / Akun E-Wallet &amp; Bank
                              </span>
                              <strong style={{ color: theme.textPrimary }}>
                                {desc.senderAccountName || desc.customerName || 'Belum diisi merchant'}
                              </strong>
                              <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                                Kebijakan: Nominal Pas (Tanpa Kode Unik 3 Digit)
                              </div>
                            </div>
                            <div>
                              <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                Status Bukti Scan QRIS
                              </span>
                              <strong style={{ color: desc.proofUrl ? (isDark ? '#34d399' : '#047857') : (isDark ? '#fbbf24' : '#92400e') }}>
                                {desc.proofUrl ? 'Lampiran Bukti QRIS Tersedia' : 'Belum Unggah Bukti Bayar'}
                              </strong>
                              {desc.notes && (
                                <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                                  Catatan: "{desc.notes}"
                                </div>
                              )}
                            </div>
                          </>
                        )}

                        {desc.configType === 'manual_bank' && (
                          <>
                            <div>
                              <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                Rekening Pengirim &amp; Kode Mutasi
                              </span>
                              <strong style={{ color: theme.textPrimary }}>
                                {desc.senderAccountName || desc.customerName || 'Belum diisi merchant'}
                              </strong>
                              <div style={{ fontSize: '0.68rem', color: isDark ? '#fbbf24' : '#92400e', fontWeight: 700, marginTop: '0.1rem' }}>
                                {desc.uniqueCode > 0 ? `Kode Unik 3 Digit: +Rp ${desc.uniqueCode}` : 'Tanpa kode unik tambahan'}
                              </div>
                            </div>
                            <div>
                              <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                Status Bukti Transfer Bank
                              </span>
                              <strong style={{ color: desc.proofUrl ? (isDark ? '#34d399' : '#047857') : (isDark ? '#fbbf24' : '#92400e') }}>
                                {desc.proofUrl ? 'Bukti Transfer Rekening Tersedia' : 'Belum Unggah Bukti Transfer'}
                              </strong>
                              {desc.notes && (
                                <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                                  Catatan: "{desc.notes}"
                                </div>
                              )}
                            </div>
                          </>
                        )}

                        {desc.configType === 'coupon_free' && (
                          <>
                            <div>
                              <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                Kode Kupon Promo Digunakan
                              </span>
                              <strong style={{ color: isDark ? '#34d399' : '#047857', fontFamily: 'monospace' }}>
                                {desc.couponCode || 'PROMO-FREE-100'}
                              </strong>
                              <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                                Potongan Penuh: Rp {desc.discountAmount.toLocaleString('id-ID')}
                              </div>
                            </div>
                            <div>
                              <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                Verifikasi Pembayaran
                              </span>
                              <strong style={{ color: isDark ? '#34d399' : '#047857' }}>
                                Bebas Bukti Transfer (Rp 0)
                              </strong>
                            </div>
                          </>
                        )}
                      </div>

                      {desc.rejectionReason && (
                        <div style={{
                          padding: '0.55rem 0.85rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'rgba(239, 68, 68, 0.1)',
                          border: '1px solid rgba(239, 68, 68, 0.28)',
                          fontSize: '0.75rem',
                          color: isDark ? '#fca5a5' : '#b91c1c',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.45rem'
                        }}>
                          <AlertTriangle size={14} />
                          <span><strong>Alasan Penolakan:</strong> {desc.rejectionReason}</span>
                        </div>
                      )}

                      {/* Always-Present Action Bar on Every Card (Proportional Desktop Buttons) */}
                      <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '0.65rem',
                          paddingTop: '0.65rem',
                          borderTop: `1px solid ${theme.border}`
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => setSelectedProofOrder(o)}
                            style={{
                              padding: '0.48rem 0.9rem',
                              borderRadius: '0.6rem',
                              backgroundColor: theme.cardAlt,
                              border: `1px solid ${theme.borderStrong}`,
                              color: isDark ? '#38bdf8' : '#0369a1',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.4rem'
                            }}
                          >
                            <Eye size={14} />
                            <span>{desc.proofUrl ? 'Detail & Bukti Bayar' : 'Detail & Verifikasi'}</span>
                          </button>

                          {desc.configType === 'gateway_aulaa' && (
                            <button
                              type="button"
                              disabled={syncingOrderId === o.id}
                              onClick={() => handleSyncOrderWithAulaa(o.id)}
                              style={{
                                padding: '0.48rem 0.9rem',
                                borderRadius: '0.6rem',
                                backgroundColor: 'rgba(56, 189, 248, 0.12)',
                                border: '1px solid rgba(56, 189, 248, 0.35)',
                                color: isDark ? '#38bdf8' : '#0369a1',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                cursor: syncingOrderId === o.id ? 'not-allowed' : 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.4rem'
                              }}
                            >
                              <RefreshCw size={13} className={syncingOrderId === o.id ? 'animate-spin' : ''} />
                              <span>{syncingOrderId === o.id ? 'Sinkronisasi...' : 'Sinkronisasi Aulaa'}</span>
                            </button>
                          )}

                          {desc.gatewayLink && (
                            <a
                              href={desc.gatewayLink}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                padding: '0.48rem 0.85rem',
                                borderRadius: '0.6rem',
                                backgroundColor: theme.cardAlt,
                                border: `1px solid ${theme.border}`,
                                color: theme.textSecondary,
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                textDecoration: 'none',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              <ExternalLink size={13} />
                              <span>Link Checkout</span>
                            </a>
                          )}
                        </div>

                        {canManageFinance && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            {desc.isPending && (
                              <>
                                <button
                                  type="button"
                                  disabled={actionLoading}
                                  onClick={() => {
                                    setRejectingOrder(o);
                                    setRejectReasonInput(
                                      desc.rejectionReason ||
                                        (desc.isGatewayUninitialized
                                          ? 'Sesi pembayaran otomatis Gateway Aulaa gagal terbentuk sehingga pelanggan belum menerima instruksi pembayaran.'
                                          : '')
                                    );
                                  }}
                                  style={{
                                    padding: '0.48rem 0.95rem',
                                    borderRadius: '0.6rem',
                                    backgroundColor: 'rgba(239, 68, 68, 0.14)',
                                    border: '1px solid rgba(239, 68, 68, 0.35)',
                                    color: isDark ? '#fca5a5' : '#b91c1c',
                                    fontSize: '0.76rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem'
                                  }}
                                >
                                  <XCircle size={14} />
                                  <span>{desc.isGatewayUninitialized ? 'Batalkan Tagihan Gagal' : 'Tolak Pesanan'}</span>
                                </button>
                                {!desc.isGatewayUninitialized && !desc.isGatewayAwaitingCustomer && (
                                  <button
                                    type="button"
                                    disabled={actionLoading}
                                    onClick={() => setPendingFinanceAction({ order: o, desc, targetStatus: 'active' })}
                                    style={{
                                      padding: '0.48rem 1.05rem',
                                      borderRadius: '0.6rem',
                                      backgroundColor: '#047857',
                                      color: '#ffffff',
                                      border: 'none',
                                      fontSize: '0.76rem',
                                      fontWeight: 800,
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.35rem',
                                      boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)'
                                    }}
                                  >
                                    <CheckCircle2 size={14} />
                                    <span>Terima &amp; Aktifkan Paket</span>
                                  </button>
                                )}
                              </>
                            )}

                            {desc.isActive && (
                              <>
                                <button
                                  type="button"
                                  disabled={actionLoading}
                                  onClick={() => setPendingFinanceAction({ order: o, desc, targetStatus: 'pending_verification' })}
                                  style={{
                                    padding: '0.45rem 0.85rem',
                                    borderRadius: '0.6rem',
                                    backgroundColor: 'rgba(245, 158, 11, 0.14)',
                                    border: '1px solid rgba(245, 158, 11, 0.35)',
                                    color: isDark ? '#fbbf24' : '#92400e',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem'
                                  }}
                                >
                                  <RotateCcw size={13} />
                                  <span>Kembalikan ke Pending</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={actionLoading}
                                  onClick={() => {
                                    setRejectingOrder(o);
                                    setRejectReasonInput(desc.rejectionReason || '');
                                  }}
                                  style={{
                                    padding: '0.45rem 0.85rem',
                                    borderRadius: '0.6rem',
                                    backgroundColor: 'rgba(239, 68, 68, 0.14)',
                                    border: '1px solid rgba(239, 68, 68, 0.35)',
                                    color: isDark ? '#fca5a5' : '#b91c1c',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem'
                                  }}
                                >
                                  <XCircle size={13} />
                                  <span>Cabut &amp; Tolak</span>
                                </button>
                              </>
                            )}

                            {desc.isRejected && (
                              <>
                                <button
                                  type="button"
                                  disabled={actionLoading}
                                  onClick={() => setPendingFinanceAction({ order: o, desc, targetStatus: 'pending_verification' })}
                                  style={{
                                    padding: '0.45rem 0.85rem',
                                    borderRadius: '0.6rem',
                                    backgroundColor: theme.cardAlt,
                                    border: `1px solid ${theme.border}`,
                                    color: theme.textPrimary,
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem'
                                  }}
                                >
                                  <RotateCcw size={13} />
                                  <span>Kembalikan ke Pending</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={actionLoading}
                                  onClick={() => setPendingFinanceAction({ order: o, desc, targetStatus: 'active' })}
                                  style={{
                                    padding: '0.45rem 0.95rem',
                                    borderRadius: '0.6rem',
                                    backgroundColor: '#047857',
                                    color: '#ffffff',
                                    border: 'none',
                                    fontSize: '0.74rem',
                                    fontWeight: 800,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem'
                                  }}
                                >
                                  <CheckCircle2 size={13} />
                                  <span>Terima &amp; Aktifkan Paket</span>
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
                <FinancePager list={orderPage} device="desktop"/>
              </div>
            );
          })()}

          {/* Payment System Configuration Tab */}
          {financeSubTab === 'settings' && canManagePaymentSettings && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Header Info Banner */}
              <div style={{
                padding: '1.25rem 1.5rem',
                backgroundColor: theme.surface,
                borderRadius: '1rem',
                border: `1px solid ${theme.border}`,
                boxShadow: theme.cardShadow,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem'
              }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: theme.textPrimary, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <SlidersHorizontal size={20} color="#10b981" />
                    <span>Konfigurasi Sistem Pembayaran Platform</span>
                  </h3>
                  <p style={{ margin: '0.35rem 0 0', fontSize: '0.8rem', color: theme.textSecondary, lineHeight: 1.5 }}>
                    Tentukan mode checkout aktif (Payment Gateway Aulaa, QRIS Merchant manual, atau Pemeliharaan) serta kelola sub-kanal pembayaran, nomor rekening, dan kredensial API secara terpusat.
                  </p>
                </div>
                <button
                  type="button"
                  className="finance-action"
                  onClick={handleSavePaymentSettings}
                  disabled={savingSettings}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.65rem 1.25rem',
                    backgroundColor: '#047857',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '0.65rem',
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    cursor: savingSettings ? 'not-allowed' : 'pointer',
                    opacity: savingSettings ? 0.7 : 1,
                    boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  {savingSettings ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                  <span>{savingSettings ? 'Menyimpan...' : 'Simpan Konfigurasi'}</span>
                </button>
              </div>

              <PaymentModePicker
                value={googleSettings.payment_system_mode || 'gateway_aulaa'}
                gatewayEnabled={googleSettings.payment_gateway_aulaa_enabled}
                manualEnabled={googleSettings.payment_manual_enabled}
                onPatch={patch => setGoogleSettings(prev => ({ ...prev, ...patch }))}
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
                      padding: '1.5rem',
                      backgroundColor: theme.surface,
                      borderRadius: '1rem',
                      border: `1px solid ${theme.border}`,
                      boxShadow: theme.cardShadow,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1.25rem'
                    }}>
                      {/* Active Status Banner */}
                      <div style={{
                        padding: '0.9rem 1.15rem',
                        borderRadius: '0.75rem',
                        backgroundColor: 'rgba(239, 68, 68, 0.08)',
                        border: '1px solid rgba(239, 68, 68, 0.25)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.65rem'
                      }}>
                        <ShieldAlert size={20} color="#ef4444" />
                        <div>
                          <strong style={{ fontSize: '0.88rem', color: isDark ? '#fca5a5' : '#b91c1c', display: 'block' }}>
                            Pemeliharaan checkout
                          </strong>
                          <span style={{ fontSize: '0.74rem', color: theme.textSecondary }}>
                            Jika mode ini disimpan, checkout paket berbayar ditutup dan pengunjung melihat pengumuman berikut.
                          </span>
                        </div>
                      </div>

                      {/* 2-Column Content */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1.25rem', alignItems: 'start' }}>
                        {/* Left: Input Form */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
                          <div>
                            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                              Judul Pengumuman Pemeliharaan:
                            </label>
                            <input
                              type="text"
                              value={googleSettings.payment_maintenance_title || 'Sistem Pembayaran Dalam Pemeliharaan'}
                              onChange={(e) => setGoogleSettings(prev => ({ ...prev, payment_maintenance_title: e.target.value }))}
                              placeholder="Contoh: Sistem Pembayaran Dalam Pemeliharaan"
                              style={{
                                width: '100%',
                                padding: '0.65rem 0.85rem',
                                borderRadius: '0.55rem',
                                backgroundColor: theme.cardAlt,
                                border: `1px solid ${theme.border}`,
                                color: theme.textPrimary,
                                fontSize: '0.82rem'
                              }}
                            />
                          </div>

                          <div>
                            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                              Isi Pesan Peringatan Pemeliharaan:
                            </label>
                            <textarea
                              rows={4}
                              value={googleSettings.payment_maintenance_message || 'Layanan transaksi pembayaran sedang dalam pemeliharaan berkala untuk peningkatan keandalan jaringan. Silakan hubungi admin atau coba beberapa saat lagi.'}
                              onChange={(e) => setGoogleSettings(prev => ({ ...prev, payment_maintenance_message: e.target.value }))}
                              placeholder="Tuliskan alasan atau instruksi alternatif bagi pengunjung..."
                              style={{
                                width: '100%',
                                padding: '0.65rem 0.85rem',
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
                        </div>

                        {/* Right: Live Preview Card */}
                        <div>
                          <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.5rem' }}>
                            Pratinjau Tampilan Checkout Pengunjung:
                          </label>
                          <div style={{
                            padding: '1.5rem',
                            borderRadius: '0.85rem',
                            backgroundColor: isDark ? 'rgba(239, 68, 68, 0.05)' : '#fff7ed',
                            border: '1px dashed rgba(239, 68, 68, 0.4)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            textAlign: 'center',
                            gap: '0.75rem'
                          }}>
                            <div style={{
                              width: '48px',
                              height: '48px',
                              borderRadius: '50%',
                              backgroundColor: 'rgba(239, 68, 68, 0.15)',
                              color: isDark ? '#fca5a5' : '#b91c1c',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}>
                              <ShieldAlert size={24} />
                            </div>
                            <div>
                              <h4 style={{ margin: '0 0 0.35rem', fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                                {googleSettings.payment_maintenance_title || 'Sistem Pembayaran Dalam Pemeliharaan'}
                              </h4>
                              <p style={{ margin: 0, fontSize: '0.74rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                                {googleSettings.payment_maintenance_message || 'Layanan transaksi pembayaran sedang dalam pemeliharaan berkala untuk peningkatan keandalan jaringan. Silakan hubungi admin atau coba beberapa saat lagi.'}
                              </p>
                            </div>
                            <span style={{ fontSize: '0.68rem', fontWeight: 700, color: isDark ? '#fca5a5' : '#b91c1c', backgroundColor: 'rgba(239, 68, 68, 0.12)', padding: '0.2rem 0.55rem', borderRadius: '0.35rem' }}>
                              Checkout Dinonaktifkan Sementara
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }

                // PANEL 1: AULAA PAYMENT GATEWAY
                const gatewayPanel = gwOn ? (
                    <div style={{
                      padding: '1.5rem',
                      backgroundColor: theme.surface,
                      borderRadius: '1rem',
                      border: `1px solid ${theme.border}`,
                      boxShadow: theme.cardShadow,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1.25rem'
                    }}>
                      {/* Active Status Banner */}
                      <div style={{
                        padding: '0.9rem 1.15rem',
                        borderRadius: '0.75rem',
                        backgroundColor: 'rgba(16, 185, 129, 0.08)',
                        border: '1px solid rgba(16, 185, 129, 0.25)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '1rem'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <Zap size={20} color="#10b981" />
                          <div>
                            <strong style={{ fontSize: '0.88rem', color: theme.textPrimary, display: 'block' }}>
                              Konfigurasi Gateway Aulaa.co
                            </strong>
                            <span style={{ fontSize: '0.74rem', color: theme.textSecondary }}>
                              Transaksi pendaftaran dan upgrade merchant dialihkan ke sesi checkout aman Aulaa secara instan dan otomatis.
                            </span>
                          </div>
                        </div>
                        <a 
                          href="https://aulaa.co/docs" 
                          target="_blank" 
                          rel="noreferrer" 
                          style={{ 
                            fontSize: '0.74rem', 
                            color: isDark ? '#34d399' : '#047857', 
                            textDecoration: 'none', 
                            fontWeight: 700,
                            padding: '0.35rem 0.75rem',
                            borderRadius: '0.45rem',
                            border: '1px solid rgba(16, 185, 129, 0.3)',
                            backgroundColor: 'rgba(16, 185, 129, 0.05)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          <ExternalLink size={12} /> Dokumentasi API
                        </a>
                      </div>

                      {/* 2-Column Content */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1.2fr', gap: '1.25rem', alignItems: 'start' }}>
                        {/* Sub-channel Toggles */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                          <div>
                            <label style={{ fontSize: '0.82rem', fontWeight: 800, color: theme.textPrimary, display: 'block' }}>
                              Sub-Kanal Pembayaran yang Ditampilkan di Checkout:
                            </label>
                            <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                              Centang metode pembayaran yang ingin Anda aktifkan untuk dilihat oleh calon pengguna.
                            </span>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                            {[
                              { key: 'payment_aulaa_channel_qris', label: 'QRIS Instan', desc: 'GoPay, OVO, ShopeePay, BCA', icon: QrCode, color: isDark ? '#34d399' : '#047857' },
                              { key: 'payment_aulaa_channel_va', label: 'Virtual Account', desc: 'BCA, Mandiri, BRI, BNI', icon: CreditCard, color: '#38bdf8' },
                              { key: 'payment_aulaa_channel_ewallet', label: 'Dompet Digital', desc: 'DANA, LinkAja, AstraPay', icon: Zap, color: '#f59e0b' },
                              { key: 'payment_aulaa_channel_cc', label: 'Kartu Kredit / Debit', desc: 'Visa, Mastercard, JCB', icon: CreditCard, color: '#c084fc' },
                            ].map(ch => {
                              const isEnabled = googleSettings[ch.key] !== '0';
                              const ChIcon = ch.icon;
                              return (
                                <div
                                  key={ch.key}
                                  onClick={() => setGoogleSettings(prev => ({ ...prev, [ch.key]: isEnabled ? '0' : '1' }))}
                                  style={{
                                    padding: '0.75rem 0.95rem',
                                    borderRadius: '0.65rem',
                                    backgroundColor: isEnabled ? 'rgba(16, 185, 129, 0.08)' : theme.cardAlt,
                                    border: `1px solid ${isEnabled ? '#10b981' : theme.border}`,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    transition: 'all 0.15s ease'
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                    <ChIcon size={18} color={ch.color} />
                                    <div>
                                      <div style={{ fontSize: '0.8rem', fontWeight: 800, color: theme.textPrimary }}>{ch.label}</div>
                                      <div style={{ fontSize: '0.7rem', color: theme.textSecondary }}>{ch.desc}</div>
                                    </div>
                                  </div>
                                  <input
                                    type="checkbox"
                                    checked={isEnabled}
                                    onChange={() => {}}
                                    style={{ accentColor: '#10b981', cursor: 'pointer', width: '17px', height: '17px' }}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* API Credentials & Webhook Listener */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
                          {gwOn && !String(googleSettings.aulaa_api_key || '').trim() && (
                            <div
                              role="alert"
                              style={{
                                padding: '0.8rem 1rem',
                                borderRadius: '0.7rem',
                                backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : '#fffbeb',
                                border: '1px solid rgba(245, 158, 11, 0.45)',
                                color: isDark ? '#fde68a' : '#92400e',
                                fontSize: '0.76rem',
                                lineHeight: 1.48,
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '0.55rem'
                              }}
                            >
                              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                              <div>
                                <strong style={{ display: 'block', marginBottom: '0.15rem' }}>
                                  Konfigurasi Aulaa Belum Lengkap (API Key Kosong)
                                </strong>
                                Saluran pembayaran otomatis Aulaa sedang diaktifkan, namun <strong>Aulaa API Key</strong> belum tersimpan. Pelanggan tidak dapat menerbitkan tautan pembayaran E-Wallet, Virtual Account, atau QRIS otomatis sebelum API Key diisi, disimpan, dan lulus <strong>Uji Koneksi</strong>.
                              </div>
                            </div>
                          )}
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                              <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary }}>
                                Aulaa API Key:
                              </label>
                              <button className="finance-utility"
                                type="button"
                                onClick={() => setShowAulaaSecrets(!showAulaaSecrets)}
                                style={{ background: 'none', border: 'none', color: isDark ? '#34d399' : '#047857', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                              >
                                {showAulaaSecrets ? <EyeOff size={13} /> : <Eye size={13} />}
                                <span>{showAulaaSecrets ? 'Sembunyikan' : 'Tampilkan'}</span>
                              </button>
                            </div>
                            <input
                              type={showAulaaSecrets ? 'text' : 'password'}
                              value={googleSettings.aulaa_api_key || ''}
                              onChange={(e) => setGoogleSettings(prev => ({ ...prev, aulaa_api_key: e.target.value }))}
                              placeholder="Contoh: pgw_id_xxxxxxxxxxxxxxxx"
                              style={{
                                width: '100%',
                                padding: '0.65rem 0.85rem',
                                borderRadius: '0.55rem',
                                backgroundColor: theme.cardAlt,
                                border: `1px solid ${theme.border}`,
                                color: theme.textPrimary,
                                fontSize: '0.82rem',
                                fontFamily: 'monospace'
                              }}
                            />
                          </div>

                          <div>
                            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                              Aulaa Webhook Secret (HMAC-SHA256):
                            </label>
                            <input
                              type={showAulaaSecrets ? 'text' : 'password'}
                              value={googleSettings.aulaa_webhook_secret || ''}
                              onChange={(e) => setGoogleSettings(prev => ({ ...prev, aulaa_webhook_secret: e.target.value }))}
                              placeholder="Contoh: whsec_xxxxxxxxxxxxxxxxxxxxxxxx"
                              style={{
                                width: '100%',
                                padding: '0.65rem 0.85rem',
                                borderRadius: '0.55rem',
                                backgroundColor: theme.cardAlt,
                                border: `1px solid ${theme.border}`,
                                color: theme.textPrimary,
                                fontSize: '0.82rem',
                                fontFamily: 'monospace'
                              }}
                            />
                          </div>

                          <div>
                            <input
                              type="text"
                              value={googleSettings.aulaa_base_url || 'https://api.aulaa.co/v1'}
                              onChange={(e) => setGoogleSettings(prev => ({ ...prev, aulaa_base_url: e.target.value }))}
                              placeholder="https://api.aulaa.co/v1"
                              style={{
                                width: '100%',
                                padding: '0.65rem 0.85rem',
                                borderRadius: '0.55rem',
                                backgroundColor: theme.cardAlt,
                                border: `1px solid ${theme.border}`,
                                color: theme.textPrimary,
                                fontSize: '0.82rem',
                                fontFamily: 'monospace'
                              }}
                            />
                          </div>

                          {/* Test Connection Button & Live Indicator */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                              <button
                                type="button"
                                disabled={isTestingAulaa || !googleSettings.aulaa_api_key}
                                onClick={handleTestAulaaConnection}
                                style={{
                                  padding: '0.55rem 0.95rem',
                                  borderRadius: '0.5rem',
                                  backgroundColor: isTestingAulaa ? theme.cardAlt : 'rgba(16, 185, 129, 0.15)',
                                  color: isDark ? '#34d399' : '#047857',
                                  border: '1px solid rgba(16, 185, 129, 0.35)',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  cursor: (isTestingAulaa || !googleSettings.aulaa_api_key) ? 'not-allowed' : 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.45rem',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                {isTestingAulaa ? <Loader2 size={14} className="animate-spin" /> : <Zap size={14} />}
                                <span>{isTestingAulaa ? 'Menguji Koneksi...' : 'Uji Koneksi & Cek Metode Aktif'}</span>
                              </button>
                            </div>

                            {/* Live Result Feedback */}
                            {aulaaTestResult && (
                              <div style={{
                                padding: '0.75rem 0.85rem',
                                borderRadius: '0.55rem',
                                backgroundColor: aulaaTestResult.success ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
                                border: `1px solid ${aulaaTestResult.success ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)'}`,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.4rem'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.76rem', fontWeight: 700, color: aulaaTestResult.success ? '#10b981' : '#ef4444' }}>
                                  {aulaaTestResult.success ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                                  <span>{aulaaTestResult.message}</span>
                                </div>
                                {aulaaTestResult.methods && aulaaTestResult.methods.length > 0 && (
                                  <div>
                                    <span style={{ fontSize: '0.7rem', color: theme.textSecondary, display: 'block', marginBottom: '0.35rem' }}>
                                      Metode Pembayaran Terdeteksi pada Project Aulaa:
                                    </span>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                                      {aulaaTestResult.methods.map((m: any, idx: number) => (
                                        <span
                                          key={idx}
                                          style={{
                                            fontSize: '0.68rem',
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

                          {/* Webhook Endpoint Banner */}
                          <div style={{
                            padding: '0.85rem',
                            borderRadius: '0.65rem',
                            backgroundColor: 'rgba(16, 185, 129, 0.08)',
                            border: '1px solid rgba(16, 185, 129, 0.25)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.45rem'
                          }}>
                            <div style={{ fontSize: '0.74rem', fontWeight: 700, color: isDark ? '#34d399' : '#047857' }}>
                              Webhook Listener URL Platform Catavor:
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              <code style={{
                                flex: 1,
                                fontSize: '0.74rem',
                                padding: '0.35rem 0.55rem',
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
                                    setTimeout(() => setCopiedWebhookUrl(false), 2500);
                                    showToast('URL webhook berhasil disalin!', 'success');
                                  }
                                }}
                                style={{
                                  padding: '0.35rem 0.65rem',
                                  borderRadius: '0.4rem',
                                  backgroundColor: copiedWebhookUrl ? '#10b981' : theme.surface,
                                  color: copiedWebhookUrl ? '#ffffff' : theme.textPrimary,
                                  border: `1px solid ${theme.border}`,
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.3rem'
                                }}
                              >
                                {copiedWebhookUrl ? <CheckCheck size={13} /> : <Copy size={13} />}
                                <span>{copiedWebhookUrl ? 'Tersalin' : 'Salin'}</span>
                              </button>
                            </div>
                            <span style={{ fontSize: '0.68rem', color: theme.textSecondary }}>
                              Salin URL ini ke Pengaturan Webhook di dashboard pengembang Aulaa.co Anda.
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                ) : null;

                // PANEL 2: MANUAL PAYMENTS (QRIS, BANK TRANSFER, E-WALLET)
                const isQrisStaged = (googleSettings.payment_qris_manual_image || '').trim() !== savedQrisImage;
                const qrisImageControl = (
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                          <span>Gambar / Kode QRIS Merchant:</span>
                          {isQrisStaged ? (
                            <span style={{
                              fontSize: '0.67rem',
                              fontWeight: 800,
                              padding: '0.12rem 0.5rem',
                              borderRadius: '0.35rem',
                              backgroundColor: 'rgba(245, 158, 11, 0.15)',
                              color: isDark ? '#fbbf24' : '#92400e',
                              border: '1px solid rgba(245, 158, 11, 0.3)'
                            }}>
                              Draf Belum Disimpan
                            </span>
                          ) : googleSettings.payment_qris_manual_image ? (
                            <span style={{
                              fontSize: '0.67rem',
                              fontWeight: 800,
                              padding: '0.12rem 0.5rem',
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
                            onClick={() => setGoogleSettings(prev => ({ ...prev, payment_qris_manual_image: savedQrisImage }))}
                            style={{
                              border: 'none',
                              background: 'transparent',
                              color: theme.textSecondary,
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                              padding: '0.15rem 0.4rem',
                              textDecoration: 'underline'
                            }}
                            title="Kembalikan ke gambar QRIS yang terakhir disimpan"
                          >
                            Batal / Kembalikan ke Awal
                          </button>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                        <div style={{ width: '84px', height: '84px', borderRadius: '0.65rem', overflow: 'hidden', flexShrink: 0 }}>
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
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                          <input
                            type="text"
                            value={visibleImageUrlValue(googleSettings.payment_qris_manual_image)}
                            onChange={(e) => {
                              revokePendingBlobUrl(pendingQRISImage?.previewUrl);
                              setPendingQRISImage(null);
                              setGoogleSettings(prev => ({ ...prev, payment_qris_manual_image: e.target.value }));
                            }}
                            placeholder="Unggah berkas QRIS atau tempel URL gambar..."
                            style={{
                              width: '100%',
                              padding: '0.5rem 0.75rem',
                              borderRadius: '0.45rem',
                              backgroundColor: theme.cardAlt,
                              border: `1px solid ${theme.border}`,
                              color: theme.textPrimary,
                              fontSize: '0.78rem'
                            }}
                          />
                          <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                            <label style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.45rem 0.85rem',
                              borderRadius: '0.45rem',
                              backgroundColor: theme.surface,
                              border: `1px solid ${theme.border}`,
                              color: theme.textPrimary,
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              cursor: isUploadingQRISImage ? 'not-allowed' : 'pointer',
                              width: 'fit-content'
                            }}>
                              <Upload size={14} color="#0284c7" />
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
                                  setGoogleSettings(prev => ({ ...prev, payment_qris_manual_image: '' }));
                                }}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  padding: '0.45rem 0.85rem',
                                  borderRadius: '0.45rem',
                                  backgroundColor: 'transparent',
                                  border: `1px solid ${theme.border}`,
                                  color: isDark ? '#fca5a5' : '#b91c1c',
                                  fontSize: '0.74rem',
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
                      device="desktop"
                      isDark={isDark}
                      settings={googleSettings}
                      onChange={(patch) => setGoogleSettings(prev => ({ ...prev, ...patch }))}
                      onWarnLastDisabled={(msg) => showToast(msg, 'error')}
                      qrisImageControl={qrisImageControl}
                    />
                  ) : null;

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                      {gatewayPanel}
                      {manualPanel}
                    </div>
                  );
              })()}
            </div>
          )}

          {/* VIEW 3: MANAJEMEN KUPON & DISKON PLATFORM */}
          {financeSubTab === 'coupons' && canManageCoupons && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Top Banner Card */}
              <div style={{
                padding: '1.25rem 1.5rem',
                backgroundColor: theme.surface,
                borderRadius: '1rem',
                border: `1px solid ${theme.border}`,
                boxShadow: theme.cardShadow,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  <div style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '0.75rem',
                    backgroundColor: 'rgba(2, 132, 199, 0.12)',
                    color: '#0284c7',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    <Tag size={22} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: theme.textPrimary }}>
                      Kupon langganan
                    </h3>
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.8rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                      Kelola potongan harga, kuota pemakaian, dan masa berlaku kupon langganan.
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <button
                    type="button"
                    onClick={fetchCoupons}
                    disabled={loadingCoupons}
                    style={{
                      padding: '0.6rem 0.95rem',
                      borderRadius: '0.65rem',
                      backgroundColor: theme.surface,
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      transition: 'all 0.15s ease'
                    }}
                    title="Segarkan Data Kupon"
                  >
                    <RefreshCw size={14} className={loadingCoupons ? 'animate-spin' : ''} />
                    <span>Segarkan</span>
                  </button>

                  <button
                    type="button"
                    className="finance-action"
                    onClick={handleOpenCreateCouponModal}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.65rem 1.25rem',
                      backgroundColor: '#0284c7',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '0.65rem',
                      fontSize: '0.82rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      boxShadow: '0 4px 12px rgba(2, 132, 199, 0.25)',
                      whiteSpace: 'nowrap',
                      flexShrink: 0
                    }}
                  >
                    <Plus size={16} />
                    <span>Tambah Kupon Baru</span>
                  </button>
                </div>
              </div>

              {/* Metric Summary Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.85rem' }}>
                <div style={{ padding: '1rem 1.15rem', backgroundColor: theme.surface, borderRadius: '0.85rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                  <div style={{ fontSize: '0.74rem', color: theme.textSecondary, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Layers size={14} color="#0284c7" />
                    <span>Total Kupon</span>
                  </div>
                  <div style={{ fontSize: '1.45rem', fontWeight: 900, color: theme.textPrimary, marginTop: '0.4rem' }}>
                    {couponPage.summary.total ?? 0}
                  </div>
                </div>

                <div style={{ padding: '1rem 1.15rem', backgroundColor: theme.surface, borderRadius: '0.85rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                  <div style={{ fontSize: '0.74rem', color: theme.textSecondary, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <CheckCircle2 size={14} color="#10b981" />
                    <span>Kupon Aktif</span>
                  </div>
                  <div style={{ fontSize: '1.45rem', fontWeight: 900, color: isDark ? '#34d399' : '#047857', marginTop: '0.4rem' }}>
                    {couponPage.summary.active ?? 0}
                  </div>
                </div>

                <div style={{ padding: '1rem 1.15rem', backgroundColor: theme.surface, borderRadius: '0.85rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                  <div style={{ fontSize: '0.74rem', color: theme.textSecondary, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Sparkles size={14} color="#f59e0b" />
                    <span>Kupon Gratis 100%</span>
                  </div>
                  <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#f59e0b', marginTop: '0.4rem' }}>
                    {couponPage.summary.free ?? 0}
                  </div>
                </div>

                <div style={{ padding: '1rem 1.15rem', backgroundColor: theme.surface, borderRadius: '0.85rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                  <div style={{ fontSize: '0.74rem', color: theme.textSecondary, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <DollarSign size={14} color="#8b5cf6" />
                    <span>Kupon Potongan Rp</span>
                  </div>
                  <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#8b5cf6', marginTop: '0.4rem' }}>
                    {couponPage.summary.discount ?? 0}
                  </div>
                </div>
              </div>

              {/* Filter and Search Bar */}
              <div style={{
                padding: '0.85rem 1rem',
                backgroundColor: theme.surface,
                borderRadius: '0.85rem',
                border: `1px solid ${theme.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                flexWrap: 'wrap'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flex: 1, minWidth: '240px' }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.5rem 0.85rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    borderRadius: '0.55rem',
                    flex: 1
                  }}>
                    <Search size={15} color={theme.textSecondary} />
                    <input
                      type="text"
                      aria-label="Cari kupon"
                      placeholder="Cari kode kupon atau deskripsi..."
                      value={couponSearchQuery}
                      onChange={(e) => setCouponSearchQuery(e.target.value)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        outline: 'none',
                        color: theme.textPrimary,
                        fontSize: '0.82rem',
                        width: '100%'
                      }}
                    />
                    {couponSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setCouponSearchQuery('')}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: theme.textSecondary }}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>

                <CouponFilters Picker={DesktopCustomSelect} facets={couponPage.facets} ready={couponPage.ready} status={couponPage.status} kind={couponPage.kind}
                    onStatus={couponPage.setStatus} onKind={couponPage.setKind}/>
              </div>

              {/* Table of Coupons */}
              <div style={{
                backgroundColor: theme.surface,
                borderRadius: '1rem',
                border: `1px solid ${theme.border}`,
                boxShadow: theme.cardShadow,
                overflow: 'hidden'
              }}>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ borderBottom: `1px solid ${theme.border}`, backgroundColor: theme.cardAlt }}>
                        <th style={{ padding: '0.85rem 1.15rem', fontSize: '0.76rem', fontWeight: 800, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Kode Kupon</th>
                        <th style={{ padding: '0.85rem 1.15rem', fontSize: '0.76rem', fontWeight: 800, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Deskripsi / Label</th>
                        <th style={{ padding: '0.85rem 1.15rem', fontSize: '0.76rem', fontWeight: 800, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Tipe &amp; Diskon</th>
                        <th style={{ padding: '0.85rem 1.15rem', fontSize: '0.76rem', fontWeight: 800, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Kuota Pemakaian</th>
                        <th style={{ padding: '0.85rem 1.15rem', fontSize: '0.76rem', fontWeight: 800, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Masa Berlaku</th>
                        <th style={{ padding: '0.85rem 1.15rem', fontSize: '0.76rem', fontWeight: 800, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Status</th>
                        <th style={{ padding: '0.85rem 1.15rem', fontSize: '0.76rem', fontWeight: 800, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em', textAlign: 'right' }}>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const filtered = coupons;
                        if (couponPage.error) return null;
                        if (loadingCoupons) {
                          return (
                            <tr>
                              <td colSpan={7} style={{ padding: '3rem', textAlign: 'center', color: theme.textSecondary }}>
                                <Loader2 size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem' }} />
                                <div style={{ fontSize: '0.82rem' }}>Memuat daftar kupon platform...</div>
                              </td>
                            </tr>
                          );
                        }

                        if (filtered.length === 0) {
                          return (
                            <tr>
                              <td colSpan={7} style={{ padding: '3.5rem 1.5rem', textAlign: 'center' }}>
                                <Tag size={36} color={theme.textSecondary} style={{ margin: '0 auto 0.75rem', opacity: 0.5 }} />
                                <div style={{ fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>Tidak Ada Kupon Ditemukan</div>
                                <div style={{ fontSize: '0.78rem', color: theme.textSecondary, marginTop: '0.25rem' }}>
                                  {couponSearchQuery ? 'Coba ubah kata kunci pencarian atau filter yang dipilih.' : 'Belum ada kupon yang dibuat. Klik tombol di atas untuk membuat kupon baru.'}
                                </div>
                              </td>
                            </tr>
                          );
                        }

                        return filtered.map((cItem) => {
                          const isExpired = cItem.expires_at ? new Date(cItem.expires_at).getTime() < Date.now() : false;
                          const isFull = cItem.usage_limit > 0 && cItem.used_count >= cItem.usage_limit;

                          return (
                            <tr key={cItem.code} style={{ borderBottom: `1px solid ${theme.border}`, transition: 'background-color 0.15s ease' }}>
                              {/* Kode Kupon */}
                              <td style={{ padding: '0.95rem 1.15rem' }}>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                                  <code style={{
                                    fontSize: '0.82rem',
                                    fontWeight: 800,
                                    padding: '0.25rem 0.55rem',
                                    borderRadius: '0.4rem',
                                    backgroundColor: 'rgba(2, 132, 199, 0.1)',
                                    color: '#0284c7',
                                    border: '1px solid rgba(2, 132, 199, 0.25)',
                                    fontFamily: 'monospace',
                                    letterSpacing: '0.04em'
                                  }}>
                                    {cItem.code}
                                  </code>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard.writeText(cItem.code);
                                      showToast(`Kode "${cItem.code}" disalin!`, 'success');
                                    }}
                                    style={{ background: 'none', border: 'none', color: theme.textSecondary, cursor: 'pointer', padding: '0.2rem' }}
                                    title="Salin Kode Kupon"
                                  >
                                    <Copy size={13} />
                                  </button>
                                </div>
                              </td>

                              {/* Label */}
                              <td style={{ padding: '0.95rem 1.15rem' }}>
                                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: theme.textPrimary }}>
                                  {cItem.label || '-'}
                                </div>
                                <div style={{ marginTop: '0.35rem' }}>
                                  <CouponPlanBadges
                                    applicablePlans={cItem.applicable_plans}
                                    plans={couponPlanOptions}
                                    isDark={isDark}
                                  />
                                </div>
                              </td>

                              {/* Tipe & Diskon */}
                              <td style={{ padding: '0.95rem 1.15rem' }}>
                                {cItem.type === 'free' ? (
                                  <span style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 800,
                                    padding: '0.2rem 0.6rem',
                                    borderRadius: '999px',
                                    backgroundColor: 'rgba(16, 185, 129, 0.12)',
                                    color: isDark ? '#34d399' : '#047857',
                                    border: '1px solid rgba(16, 185, 129, 0.3)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.25rem'
                                  }}>
                                    <Sparkles size={11} /> GRATIS 100%
                                  </span>
                                ) : (
                                  <span style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 800,
                                    padding: '0.2rem 0.6rem',
                                    borderRadius: '999px',
                                    backgroundColor: 'rgba(2, 132, 199, 0.12)',
                                    color: isDark ? '#38bdf8' : '#0369a1',
                                    border: '1px solid rgba(2, 132, 199, 0.3)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.25rem'
                                  }}>
                                    Potongan Rp {Number(cItem.discount || 0).toLocaleString('id-ID')}
                                  </span>
                                )}
                              </td>

                              {/* Kuota */}
                              <td style={{ padding: '0.95rem 1.15rem' }}>
                                <div style={{ fontSize: '0.78rem', color: isFull ? (isDark ? '#fca5a5' : '#b91c1c') : theme.textPrimary, fontWeight: 700 }}>
                                  {cItem.usage_limit > 0 ? (
                                    <span>{cItem.used_count || 0} / {cItem.usage_limit} kali</span>
                                  ) : (
                                    <span>{cItem.used_count || 0} kali (Tanpa Batas)</span>
                                  )}
                                </div>
                                {isFull && (
                                  <span style={{ fontSize: '0.66rem', color: isDark ? '#fca5a5' : '#b91c1c', display: 'block', marginTop: '0.15rem' }}>
                                    Kuota habis
                                  </span>
                                )}
                              </td>

                              {/* Masa Berlaku */}
                              <td style={{ padding: '0.95rem 1.15rem' }}>
                                <div style={{ fontSize: '0.78rem', color: isExpired ? (isDark ? '#fca5a5' : '#b91c1c') : theme.textSecondary }}>
                                  {cItem.expires_at ? (
                                    <>
                                      <span>{new Date(cItem.expires_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                      {isExpired && <span style={{ color: isDark ? '#fca5a5' : '#b91c1c', fontWeight: 700, marginLeft: '0.35rem' }}>(Kedaluwarsa)</span>}
                                    </>
                                  ) : (
                                    <span>Berlaku Selamanya</span>
                                  )}
                                </div>
                              </td>

                              {/* Status Aktif Switch */}
                              <td style={{ padding: '0.95rem 1.15rem' }}>
                                <button
                                  type="button"
                                  onClick={() => handleToggleCoupon(cItem.code)}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem',
                                    padding: '0.25rem 0.65rem',
                                    borderRadius: '999px',
                                    fontSize: '0.72rem',
                                    fontWeight: 800,
                                    border: `1px solid ${cItem.is_active !== false ? 'rgba(16, 185, 129, 0.3)' : 'rgba(148, 163, 184, 0.3)'}`,
                                    backgroundColor: cItem.is_active !== false ? 'rgba(16, 185, 129, 0.12)' : theme.cardAlt,
                                    color: cItem.is_active !== false ? (isDark ? '#34d399' : '#047857') : theme.textSecondary,
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                  }}
                                  title="Klik untuk mengubah status aktif"
                                >
                                  {cItem.is_active !== false ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                                  <span>{cItem.is_active !== false ? 'Aktif' : 'Nonaktif'}</span>
                                </button>
                              </td>

                              {/* Aksi */}
                              <td style={{ padding: '0.95rem 1.15rem', textAlign: 'right' }}>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditCouponModal(cItem)}
                                    style={{
                                      padding: '0.35rem 0.65rem',
                                      borderRadius: '0.45rem',
                                      backgroundColor: theme.surface,
                                      border: `1px solid ${theme.border}`,
                                      color: theme.textPrimary,
                                      fontSize: '0.74rem',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '0.25rem'
                                    }}
                                  >
                                    <Sliders size={13} color="#0284c7" />
                                    <span>Edit</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmPortalAction({
                                        title: 'Hapus Kupon Promosi?',
                                        message: `Yakin ingin menghapus kupon "${cItem.code}" secara permanen?`,
                                        confirmLabel: 'Ya, Hapus Kupon',
                                        tone: 'danger',
                                        onConfirm: () => handleDeleteCoupon(cItem.code)
                                      });
                                    }}
                                    disabled={deletingCouponCode === cItem.code}
                                    style={{
                                      padding: '0.35rem 0.65rem',
                                      borderRadius: '0.45rem',
                                      backgroundColor: 'transparent',
                                      border: '1px solid rgba(239, 68, 68, 0.25)',
                                      color: isDark ? '#fca5a5' : '#b91c1c',
                                      fontSize: '0.74rem',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '0.25rem'
                                    }}
                                  >
                                    {deletingCouponCode === cItem.code ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                                    <span>Hapus</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
              <FinancePager list={couponPage} device="desktop"/>
            </div>
          )}

          {financeSubTab === 'plans' && canManagePlans && (
            <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminSubscriptionPlansConsole
              device="desktop"
              token={token}
              isDark={isDark}
              theme={theme as any}
              onToast={(msg, type) => showToast(msg, type || 'success')}
            />
</React.Suspense>
          )}
        </div>}

      <ImpactConfirmDialog
        open={Boolean(pendingFinanceAction)}
        device="desktop"
        isDark={isDark}
        tone={pendingFinanceAction?.targetStatus === 'active' ? 'success' : 'warning'}
        title={
          pendingFinanceAction?.targetStatus === 'active'
            ? 'Terima Pembayaran & Aktifkan Paket Pro?'
            : 'Kembalikan Pesanan ke Antrean Pending?'
        }
        subtitle={
          pendingFinanceAction
            ? `${pendingFinanceAction.desc.storeName} • Invoice #${pendingFinanceAction.desc.orderNumber}`
            : ''
        }
        details={
          pendingFinanceAction
            ? [
                {
                  label: 'Katalog',
                  value: `${pendingFinanceAction.desc.storeName}${pendingFinanceAction.desc.storeSlug ? ` (/${pendingFinanceAction.desc.storeSlug})` : ''}`,
                },
                { label: 'Nomor Invoice', value: `#${pendingFinanceAction.desc.orderNumber}` },
                {
                  label: 'Nominal Tagihan',
                  value:
                    pendingFinanceAction.desc.finalAmount === 0
                      ? 'GRATIS (Rp 0)'
                      : `Rp ${pendingFinanceAction.desc.finalAmount.toLocaleString('id-ID')}`,
                  tone: 'success',
                },
                { label: 'Paket Tujuan', value: pendingFinanceAction.desc.planLabel },
              ]
            : []
        }
        impactList={
          pendingFinanceAction?.targetStatus === 'active'
            ? [
                'Status langganan katalog langsung ditingkatkan ke paket Pro aktif.',
                'Kuota item, kapasitas storage Pro, dan badge Terverifikasi Pro langsung aktif.',
                'Email konfirmasi aktivasi & notifikasi in-app dikirim otomatis ke merchant.',
              ]
            : [
                'Status pesanan dikembalikan ke antrean menunggu verifikasi (pending_verification).',
                'Apabila paket Pro sebelumnya aktif dari invoice ini, status langganan akan disesuaikan ulang.',
                'Perubahan dicatat dalam audit trail keuangan platform.',
              ]
        }
        confirmLabel={
          pendingFinanceAction?.targetStatus === 'active'
            ? 'Ya, Aktifkan Paket Pro'
            : 'Ya, Kembalikan ke Pending'
        }
        busy={Boolean(actionLoading)}
        onConfirm={async () => {
          if (!pendingFinanceAction) return;
          const { order, targetStatus } = pendingFinanceAction;
          setPendingFinanceAction(null);
          await handleUpdateOrderStatus(order.id, targetStatus);
        }}
        onCancel={() => setPendingFinanceAction(null)}
      />
    </>
  );
};
