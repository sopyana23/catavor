import React, { useEffect, useState } from 'react';
import { AuthenticatedProofImage } from '../../../../shared/finance/AuthenticatedProofImage';
import { CouponPlanBadges } from '../../../../shared/finance/CouponPlanScopePicker';
import { CouponFilters, FinanceNav, OrderFilters, PaymentModePicker } from '../../../../shared/finance/FinanceControls';
import { financeColors, resolvePickerFamilyState } from '../../../../shared/finance/financeControlsHelpers';
import { FinancePager } from '../../../../shared/finance/FinancePaging';
import { GatewaySyncFeedbackBanner, UninitializedGatewayOrderNotice } from '../../../../shared/finance/GatewayCheckoutExperience';
import { ManualPaymentSettingsPanel } from '../../../../shared/finance/ManualPaymentSettingsPanel';
import { ImpactConfirmDialog } from '../../../../shared/admin/ImpactConfirmDialog';
import { resolveStoreDisplayWhatsApp } from '../../../../shared/whatsapp/quickStoreWhatsApp';
import { formatPhoneNumber } from '../../utils/catalogConfig';
import { revokePendingBlobUrl, visibleImageUrlValue } from '../../../../shared/upload/deferredImageUpload';
import { SafeImage } from '../../components/SafeImage';
import { TabletCustomSelect } from '../../components/TabletCustomSelect';
import { TabletMasterDetailView } from '../../components/TabletMasterDetailView';
import { AlertCircle, AlertTriangle, CheckCheck, CheckCircle2, Copy, CreditCard, Edit2, ExternalLink, Eye, EyeOff, Image as ImageIcon, Loader2, Maximize2, Phone, Plus, Power, QrCode, Receipt, RefreshCw, RotateCcw, Search, ShieldAlert, Tag, Trash2, Upload, X, XCircle, Zap } from 'lucide-react';

const AdminSubscriptionPlansConsole = React.lazy(() => import('../../../../shared/subscription/AdminSubscriptionPlansConsole').then(m => ({ default: m.AdminSubscriptionPlansConsole })));

export interface TabletPlatformFinanceViewProps {
  actionLoadingOrder: any;
  adminSyncFeedback: any;
  aulaaTestResult: any;
  canManageCoupons: any;
  canManageFinance: any;
  canManagePaymentSettings: any;
  canManagePlans: any;
  canReadOrders: any;
  canReadRevenue: any;
  copiedWebhookUrl: any;
  couponPage: any;
  couponPlanOptions: any;
  couponSearchFilter: any;
  coupons: any;
  deletingCouponCode: any;
  describeSubscriptionOrder: any;
  fetchOrders: any;
  filteredOrders: any;
  financeSubTab: any;
  googleSettings: any;
  handleDeleteCoupon: any;
  handleOpenCreateCouponModal: any;
  handleOpenEditCouponModal: any;
  handleSavePaymentSettings: any;
  handleSyncOrderWithAulaa: any;
  handleTestAulaaConnection: any;
  handleToggleCoupon: any;
  handleUpdateOrderStatus: any;
  handleUploadQRISImage: any;
  isDark: any;
  isSavingSettings: any;
  isTestingAulaa: any;
  isUploadingQRISImage: any;
  loadingCoupons: any;
  openDocumentPreview: any;
  orderPage: any;
  ordersSearchQuery: any;
  pendingOrdersCount: any;
  pendingQRISImage: any;
  savedQrisImage: string;
  selectedOrder: any;
  selectedOrderId: any;
  setAdminSyncFeedback: any;
  setConfirmPortalAction: any;
  setCopiedWebhookUrl: any;
  setCouponSearchFilter: any;
  setFinanceSubTab: any;
  setGoogleSettings: any;
  setOrdersSearchQuery: any;
  setPendingQRISImage: any;
  setRejectionReason: any;
  setSelectedOrderId: any;
  setSelectedReceiptOrder: any;
  setShowAulaaSecrets: any;
  setShowRejectModal: any;
  showAulaaSecrets: any;
  showToast: any;
  syncingOrderId: any;
  theme: any;
  togglingCouponCode: any;
  token: any;
}

export const TabletPlatformFinanceView: React.FC<TabletPlatformFinanceViewProps> = ({
  actionLoadingOrder,
  adminSyncFeedback,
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
  couponSearchFilter,
  coupons,
  deletingCouponCode,
  describeSubscriptionOrder,
  fetchOrders,
  filteredOrders,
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
  isSavingSettings,
  isTestingAulaa,
  isUploadingQRISImage,
  loadingCoupons,
  openDocumentPreview,
  orderPage,
  ordersSearchQuery,
  pendingOrdersCount,
  pendingQRISImage,
  savedQrisImage,
  selectedOrder,
  selectedOrderId,
  setAdminSyncFeedback,
  setConfirmPortalAction,
  setCopiedWebhookUrl,
  setCouponSearchFilter,
  setFinanceSubTab,
  setGoogleSettings,
  setOrdersSearchQuery,
  setPendingQRISImage,
  setRejectionReason,
  setSelectedOrderId,
  setSelectedReceiptOrder,
  setShowAulaaSecrets,
  setShowRejectModal,
  showAulaaSecrets,
  showToast,
  syncingOrderId,
  theme,
  togglingCouponCode,
  token,
}) => {
  const [isWideTablet, setIsWideTablet] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 880 : true
  );
  const [pendingFinanceAction, setPendingFinanceAction] = useState<{
    order: any;
    nextStatus: 'active' | 'pending_verification';
  } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setIsWideTablet(window.innerWidth >= 880);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    (
            <div className="finance-workspace" style={{ ...financeColors(isDark, theme), display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, height: '100%', overflow: 'hidden' }}>
              <div className="finance-toolbar">
                <FinanceNav section={financeSubTab} select={setFinanceSubTab} settings={canManagePaymentSettings}
                  coupons={canManageCoupons} pending={pendingOrdersCount} orders={canReadOrders} plans={canManagePlans}/>

                {financeSubTab === 'settings' && canManagePaymentSettings && (
                  <button
                    type="button"
                    className="finance-action"
                    onClick={handleSavePaymentSettings}
                    disabled={isSavingSettings}
                    style={{
                      minHeight: '44px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0 1.25rem',
                      backgroundColor: '#047857',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '0.65rem',
                      fontSize: '0.82rem',
                      fontWeight: 800,
                      cursor: isSavingSettings ? 'not-allowed' : 'pointer',
                      opacity: isSavingSettings ? 0.7 : 1,
                      boxShadow: '0 4px 12px rgba(4, 120, 87, 0.25)'
                    }}
                  >
                    {isSavingSettings ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                    <span>{isSavingSettings ? 'Menyimpan...' : 'Simpan Konfigurasi'}</span>
                  </button>
                )}

                {financeSubTab === 'coupons' && canManageCoupons && (
                  <button
                    type="button"
                    className="finance-action"
                    onClick={handleOpenCreateCouponModal}
                    style={{
                      minHeight: '44px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0 1.25rem',
                      backgroundColor: '#047857',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '0.65rem',
                      fontSize: '0.82rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      boxShadow: '0 4px 12px rgba(4, 120, 87, 0.25)'
                    }}
                  >
                    <Plus size={16} />
                    <span>Buat Kupon Baru</span>
                  </button>
                )}
              </div>

              {financeSubTab === 'orders' ? (
                <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {(() => {
                    const totalVerifiedRevenue = Number(orderPage.summary?.revenue ?? 0);
                    const revenueRedacted = !canReadRevenue || Boolean(orderPage.summary?.revenue_redacted);
                    return (
                      <div style={{
                        padding: '0.75rem 1rem',
                        borderRadius: '0.85rem',
                        backgroundColor: theme.card,
                        border: `1px solid ${theme.border}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                        flexWrap: 'wrap'
                      }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                          <span style={{ fontSize: '0.72rem', fontWeight: 700, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            Omzet Terverifikasi
                          </span>
                          <span style={{ fontSize: '1.15rem', fontWeight: 900, color: revenueRedacted ? theme.textMuted : (isDark ? '#34d399' : '#047857') }}>
                            {revenueRedacted ? 'Akses Omzet Dibatasi' : `Rp ${totalVerifiedRevenue.toLocaleString('id-ID')}`}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                          {revenueRedacted ? 'Perlu izin finance:revenue:read' : 'Akumulasi transaksi aktif'}
                        </span>
                      </div>
                    );
                  })()}
                  <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
                  <TabletMasterDetailView
                    title="Billing Langganan Pro"
                    subtitle={`${orderPage.total} transaksi`}
                    hideHeaderTitle={true}
                    selectedId={selectedOrderId}
                    onClearSelection={() => setSelectedOrderId(null)}
                    masterPane={
                      <div className="finance-scroll-pane" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                        {/* Search Input + Status & Payment System Configuration Filters */}
                        <div style={{
                          padding: '0.75rem',
                          borderBottom: '1px solid var(--border-light)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.55rem'
                        }}>
                          {/* Search Box */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            <div style={{ position: 'relative', flex: 1 }}>
                              <Search size={14} style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                              <input
                                type="text"
                                value={ordersSearchQuery}
                                onChange={(e) => setOrdersSearchQuery(e.target.value)}
                                placeholder="Cari invoice, toko, pelanggan, ref Aulaa..."
                                style={{
                                  width: '100%',
                                  minHeight: '44px',
                                  padding: '0.45rem 2rem 0.45rem 2.1rem',
                                  borderRadius: '0.6rem',
                                  backgroundColor: 'var(--bg-deep)',
                                  border: '1px solid var(--border-light)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.76rem',
                                  outline: 'none'
                                }}
                              />
                              {ordersSearchQuery && (
                                <button
                                  type="button"
                                  aria-label="Bersihkan pencarian pesanan"
                                  onClick={() => setOrdersSearchQuery('')}
                                  style={{
                                    position: 'absolute',
                                    right: '0.15rem',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'none',
                                    border: 'none',
                                    color: 'var(--text-muted)',
                                    cursor: 'pointer',
                                    minWidth: '44px',
                                    minHeight: '44px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: 0
                                  }}
                                >
                                  <X size={14} />
                                </button>
                              )}
                            </div>
                            <button
                              type="button"
                              aria-label="Segarkan Data Pesanan"
                              onClick={() => fetchOrders()}
                              title="Segarkan Data Pesanan"
                              style={{
                                minHeight: '44px',
                                minWidth: '44px',
                                borderRadius: '0.6rem',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px solid var(--border-light)',
                                color: 'var(--text-primary)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer'
                              }}
                            >
                              <RefreshCw size={15} />
                            </button>
                          </div>

                          <OrderFilters Picker={TabletCustomSelect} status={orderPage.status} channel={orderPage.kind}
                            facets={orderPage.facets} ready={orderPage.ready} onStatus={orderPage.setStatus} onChannel={orderPage.setKind} />
                        </div>

                        {/* Master List Cards */}
                        <div style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                          {!orderPage.ready ? null : filteredOrders.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
                              <CreditCard size={36} color="#10b981" style={{ marginBottom: '0.5rem' }} />
                              <div style={{ fontSize: '0.9rem', fontWeight: 700 }}>Tidak ada transaksi yang sesuai filter</div>
                            </div>
                          ) : (
                            filteredOrders.map((ord: any) => {
                              const isSelected = selectedOrderId === ord.id;
                              const desc = describeSubscriptionOrder(ord);
                              return (
                                <div
                                  key={ord.id}
                                  onClick={() => setSelectedOrderId(ord.id)}
                                  style={{
                                    padding: '0.9rem',
                                    borderRadius: '0.85rem',
                                    backgroundColor: isSelected ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-card)',
                                    border: `1.5px solid ${isSelected ? '#10b981' : (desc.isPending ? 'rgba(245, 158, 11, 0.45)' : 'var(--border-light)')}`,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.45rem'
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                                      <span style={{ fontSize: '0.66rem', fontWeight: 800, color: isDark ? '#34d399' : '#047857' }}>
                                        {desc.planLabel}
                                      </span>
                                      <span style={{
                                        padding: '0.12rem 0.45rem',
                                        borderRadius: '999px',
                                        fontSize: '0.62rem',
                                        fontWeight: 800,
                                        backgroundColor: desc.configBadge.bg,
                                        color: desc.configBadge.color,
                                        border: `1px solid ${desc.configBadge.border}`
                                      }}>
                                        {desc.configBadge.shortLabel}
                                      </span>
                                    </div>
                                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                                      #{desc.orderNumber}
                                    </span>
                                  </div>

                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                                    <div>
                                      <div style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                        {desc.storeName}
                                      </div>
                                      <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.1rem' }}>
                                        {desc.customerName} • {desc.subChannelLabel}
                                      </div>
                                    </div>
                                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                      <span style={{ fontSize: '0.88rem', fontWeight: 900, color: isDark ? '#34d399' : '#047857', display: 'block' }}>
                                        {desc.finalAmount === 0 ? 'GRATIS' : `Rp ${desc.finalAmount.toLocaleString('id-ID')}`}
                                      </span>
                                      <span style={{
                                        fontSize: '0.64rem',
                                        fontWeight: 800,
                                        padding: '0.12rem 0.45rem',
                                        borderRadius: '999px',
                                        backgroundColor: desc.statusMeta.bg,
                                        color: desc.statusMeta.color,
                                        border: `1px solid ${desc.statusMeta.border}`,
                                        display: 'inline-block',
                                        marginTop: '0.18rem'
                                      }}>
                                        {desc.statusMeta.shortLabel}
                                      </span>
                                    </div>
                                  </div>

                                  {/* Quick Action Triggers inside Master Card */}
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: '0.4rem',
                                      paddingTop: '0.45rem',
                                      marginTop: '0.15rem',
                                      borderTop: '1px dashed var(--border-light)'
                                    }}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => setSelectedOrderId(ord.id)}
                                      style={{
                                        minHeight: '44px',
                                        padding: '0.25rem 0.6rem',
                                        borderRadius: '0.5rem',
                                        backgroundColor: 'var(--bg-deep)',
                                        border: '1px solid var(--border-light)',
                                        color: isDark ? '#38bdf8' : '#0369a1',
                                        fontSize: '0.68rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.3rem'
                                      }}
                                    >
                                      <Eye size={12} />
                                      <span>{desc.proofUrl ? 'Detail & Bukti' : 'Detail'}</span>
                                    </button>

                                    {canManageFinance && (
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                        {!desc.isRejected && (
                                          <button
                                            type="button"
                                            disabled={actionLoadingOrder}
                                            onClick={() => {
                                              setSelectedOrderId(ord.id);
                                              setRejectionReason(desc.rejectionReason || '');
                                              setShowRejectModal(true);
                                            }}
                                            style={{
                                              minHeight: '44px',
                                              padding: '0.25rem 0.6rem',
                                              borderRadius: '0.5rem',
                                              backgroundColor: 'rgba(239, 68, 68, 0.12)',
                                              border: '1px solid rgba(239, 68, 68, 0.3)',
                                              color: isDark ? '#fca5a5' : '#b91c1c',
                                              fontSize: '0.68rem',
                                              fontWeight: 700,
                                              cursor: 'pointer'
                                            }}
                                          >
                                            {desc.isGatewayUninitialized ? 'Batalkan Tagihan Gagal' : 'Tolak'}
                                          </button>
                                        )}
                                        {!desc.isActive && !desc.isRejected && !desc.isGatewayUninitialized && !desc.isGatewayAwaitingCustomer && (
                                          <button
                                            type="button"
                                            disabled={actionLoadingOrder}
                                            onClick={() => setPendingFinanceAction({ order: ord, nextStatus: 'active' })}
                                            style={{
                                              minHeight: '44px',
                                              padding: '0.25rem 0.65rem',
                                              borderRadius: '0.5rem',
                                              backgroundColor: '#047857',
                                              border: 'none',
                                              color: '#ffffff',
                                              fontSize: '0.68rem',
                                              fontWeight: 800,
                                              cursor: 'pointer'
                                            }}
                                          >
                                            Terima
                                          </button>
                                        )}
                                        {!desc.isPending && (
                                          <button
                                            type="button"
                                            disabled={actionLoadingOrder}
                                            onClick={() => setPendingFinanceAction({ order: ord, nextStatus: 'pending_verification' })}
                                            style={{
                                              minHeight: '44px',
                                              padding: '0.25rem 0.6rem',
                                              borderRadius: '0.5rem',
                                              backgroundColor: 'rgba(245, 158, 11, 0.12)',
                                              border: '1px solid rgba(245, 158, 11, 0.3)',
                                              color: isDark ? '#fbbf24' : '#92400e',
                                              fontSize: '0.68rem',
                                              fontWeight: 700,
                                              cursor: 'pointer'
                                            }}
                                          >
                                            Pending
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                        <FinancePager list={orderPage} device="tablet" />
                      </div>
                    }
                    detailPane={
                      selectedOrder ? (() => {
                        const desc = describeSubscriptionOrder(selectedOrder);
                        return (
                          <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.1rem', overflowY: 'auto' }}>
                            {/* Top Header Banner */}
                            <div style={{
                              padding: '1.15rem',
                              borderRadius: '1rem',
                              backgroundColor: 'var(--bg-deep)',
                              border: `1.5px solid ${desc.configBadge.border}`,
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.85rem'
                            }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: isDark ? '#34d399' : '#047857', fontFamily: 'monospace' }}>
                                    Invoice #{desc.orderNumber}
                                  </span>
                                  <span style={{
                                    padding: '0.18rem 0.55rem',
                                    borderRadius: '999px',
                                    fontSize: '0.66rem',
                                    fontWeight: 800,
                                    backgroundColor: desc.configBadge.bg,
                                    color: desc.configBadge.color,
                                    border: `1px solid ${desc.configBadge.border}`
                                  }}>
                                    {desc.configBadge.label}
                                  </span>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedReceiptOrder(selectedOrder)}
                                    style={{
                                      minHeight: '44px',
                                      padding: '0.35rem 0.75rem',
                                      borderRadius: '0.5rem',
                                      border: '1px solid var(--border-light)',
                                      backgroundColor: 'var(--bg-card)',
                                      color: 'var(--text-secondary)',
                                      fontSize: '0.74rem',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.35rem'
                                    }}
                                  >
                                    <Receipt size={14} />
                                    <span>Tanda Terima</span>
                                  </button>
                                  <span style={{
                                    fontSize: '0.7rem',
                                    fontWeight: 800,
                                    padding: '0.24rem 0.65rem',
                                    borderRadius: '999px',
                                    backgroundColor: desc.statusMeta.bg,
                                    color: desc.statusMeta.color,
                                    border: `1px solid ${desc.statusMeta.border}`
                                  }}>
                                    {desc.statusMeta.label}
                                  </span>
                                </div>
                              </div>

                              {/* 1. Identitas Toko & Pelanggan + 2. Rincian Paket & Tagihan */}
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0.85rem' }}>
                                <div style={{ padding: '0.85rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                  <div style={{ fontSize: '0.68rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0369a1', textTransform: 'uppercase', marginBottom: '0.15rem' }}>
                                    1. Identitas Toko &amp; Pelanggan
                                  </div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                    <span style={{ color: 'var(--text-muted)' }}>Toko:</span>
                                    <strong style={{ color: 'var(--text-primary)', textAlign: 'right' }}>{desc.storeName}</strong>
                                  </div>
                                  {desc.storeSlug && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                      <span style={{ color: 'var(--text-muted)' }}>Slug Katalog:</span>
                                      <a href={`/${desc.storeSlug}`} target="_blank" rel="noreferrer" style={{ color: isDark ? '#38bdf8' : '#0369a1', fontWeight: 700, textDecoration: 'none' }}>
                                        /{desc.storeSlug}
                                      </a>
                                    </div>
                                  )}
                                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                    <span style={{ color: 'var(--text-muted)' }}>Pelanggan:</span>
                                    <strong style={{ color: 'var(--text-primary)', textAlign: 'right' }}>{desc.customerName}</strong>
                                  </div>
                                  {desc.customerEmail && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                      <span style={{ color: 'var(--text-muted)' }}>Email:</span>
                                      <span style={{ color: 'var(--text-primary)', textAlign: 'right' }}>{desc.customerEmail}</span>
                                    </div>
                                  )}
                                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                    <span style={{ color: 'var(--text-muted)' }}>WhatsApp:</span>
                                    <strong style={{ color: 'var(--text-primary)', textAlign: 'right' }}>
                                      {(() => {
                                        const wa = resolveStoreDisplayWhatsApp(desc.customerPhone);
                                        return wa ? wa.displayText : (desc.customerPhone ? formatPhoneNumber(desc.customerPhone) : '-');
                                      })()}
                                    </strong>
                                  </div>
                                </div>

                                <div style={{ padding: '0.85rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                  <div style={{ fontSize: '0.68rem', fontWeight: 800, color: isDark ? '#34d399' : '#047857', textTransform: 'uppercase', marginBottom: '0.15rem' }}>
                                    2. Rincian Paket &amp; Tagihan
                                  </div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                    <span style={{ color: 'var(--text-muted)' }}>Paket:</span>
                                    <strong style={{ color: isDark ? '#34d399' : '#047857' }}>{desc.planLabel}</strong>
                                  </div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                    <span style={{ color: 'var(--text-muted)' }}>Harga Dasar:</span>
                                    <span>Rp {desc.originalAmount.toLocaleString('id-ID')}</span>
                                  </div>
                                  {desc.discountAmount > 0 && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                      <span style={{ color: 'var(--text-muted)' }}>Diskon {desc.couponCode ? `(${desc.couponCode})` : ''}:</span>
                                      <strong style={{ color: isDark ? '#34d399' : '#047857' }}>-Rp {desc.discountAmount.toLocaleString('id-ID')}</strong>
                                    </div>
                                  )}
                                  {desc.configType === 'manual_bank' && desc.uniqueCode > 0 && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                      <span style={{ color: 'var(--text-muted)' }}>Kode Unik 3 Digit:</span>
                                      <strong style={{ color: isDark ? '#fbbf24' : '#92400e' }}>+Rp {desc.uniqueCode}</strong>
                                    </div>
                                  )}
                                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', paddingTop: '0.35rem', borderTop: '1px dashed var(--border-light)' }}>
                                    <strong style={{ color: 'var(--text-primary)' }}>Total Tagihan:</strong>
                                    <strong style={{ fontSize: '0.96rem', color: isDark ? '#34d399' : '#047857' }}>
                                      {desc.finalAmount === 0 ? 'GRATIS (Rp 0)' : `Rp ${desc.finalAmount.toLocaleString('id-ID')}`}
                                    </strong>
                                  </div>
                                </div>
                              </div>

                              {/* 3. Detail Spesifik Konfigurasi Sistem Pembayaran */}
                              <div style={{
                                padding: '0.95rem',
                                borderRadius: '0.75rem',
                                backgroundColor: 'var(--bg-card)',
                                border: '1px solid var(--border-light)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.65rem',
                                fontSize: '0.78rem'
                              }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                                  <span style={{ fontSize: '0.68rem', fontWeight: 800, color: desc.configBadge.color, textTransform: 'uppercase' }}>
                                    3. Konfigurasi Sistem Pembayaran: {desc.configBadge.label}
                                  </span>
                                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{desc.configBadge.modeDesc}</span>
                                </div>

                                {desc.configType === 'gateway_aulaa' && (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                    {desc.isGatewayUninitialized && (
                                      <UninitializedGatewayOrderNotice
                                        orderNumber={desc.orderNumber}
                                        compact
                                        isAdminView
                                      />
                                    )}
                                    {adminSyncFeedback && adminSyncFeedback.orderId === selectedOrder.id && (
                                      <GatewaySyncFeedbackBanner
                                        feedback={adminSyncFeedback}
                                        onDismiss={() => setAdminSyncFeedback(null)}
                                      />
                                    )}
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
                                      <div>
                                        <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Saluran Gateway</span>
                                        <strong>{desc.subChannelLabel}</strong>
                                      </div>
                                      <div>
                                        <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Referensi Aulaa</span>
                                        <strong style={{ color: desc.isGatewayUninitialized ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#38bdf8' : '#0369a1'), fontFamily: desc.gatewayRef ? 'monospace' : 'inherit' }}>
                                          {desc.gatewayRef || (desc.isGatewayUninitialized ? 'Sesi gagal diterbitkan (pelanggan belum ditagih)' : 'Belum tersedia')}
                                        </strong>
                                      </div>
                                      <div>
                                        <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Link Checkout</span>
                                        {desc.gatewayLink ? (
                                          <a href={desc.gatewayLink} target="_blank" rel="noreferrer" style={{ color: isDark ? '#34d399' : '#047857', fontWeight: 700, textDecoration: 'none' }}>
                                            Buka Link Pembayaran
                                          </a>
                                        ) : (
                                          <span style={{ color: 'var(--text-muted)' }}>Tidak ada link aktif</span>
                                        )}
                                      </div>
                                    </div>
                                    {desc.gatewayRawResponse && (
                                      <div style={{
                                        padding: '0.55rem 0.7rem',
                                        borderRadius: '0.5rem',
                                        backgroundColor: 'var(--bg-deep)',
                                        border: '1px solid var(--border-light)',
                                        fontSize: '0.7rem',
                                        fontFamily: 'monospace',
                                        color: 'var(--text-secondary)',
                                        maxHeight: '90px',
                                        overflowY: 'auto',
                                        wordBreak: 'break-all'
                                      }}>
                                        {desc.gatewayRawResponse}
                                      </div>
                                    )}
                                  </div>
                                )}

                                {desc.configType === 'manual_qris' && (
                                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
                                    <div>
                                      <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Merchant QRIS Tujuan</span>
                                      <strong>{googleSettings.payment_qris_manual_merchant || 'Catavor Official Merchant'}</strong>
                                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Nominal Pas (Tanpa Kode Unik)</div>
                                    </div>
                                    <div>
                                      <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Nama Pengirim (E-Wallet/Bank)</span>
                                      <strong>{desc.senderAccountName || desc.customerName || 'Belum diisi'}</strong>
                                    </div>
                                    <div>
                                      <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Catatan Pembayaran</span>
                                      <span>{desc.notes || 'Tidak ada catatan'}</span>
                                    </div>
                                  </div>
                                )}

                                {desc.configType === 'manual_bank' && (
                                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
                                    <div>
                                      <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Rekening Tujuan Platform</span>
                                      <strong>{googleSettings.payment_bank_name || 'Bank BCA'} • {googleSettings.payment_bank_account || '8720192831'}</strong>
                                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>a.n. {googleSettings.payment_bank_holder || 'PT Catavor Digital Nusantara'}</div>
                                    </div>
                                    <div>
                                      <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Rekening Pengirim</span>
                                      <strong>{desc.senderAccountName || desc.customerName || 'Belum diisi'}</strong>
                                      <div style={{ fontSize: '0.68rem', color: '#f59e0b', fontWeight: 700 }}>
                                        {desc.uniqueCode > 0 ? `Kode Unik Mutasi: +Rp ${desc.uniqueCode}` : 'Tanpa kode unik'}
                                      </div>
                                    </div>
                                    <div>
                                      <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Catatan Transfer</span>
                                      <span>{desc.notes || 'Tidak ada catatan'}</span>
                                    </div>
                                  </div>
                                )}

                                {desc.configType === 'coupon_free' && (
                                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
                                    <div>
                                      <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Kode Kupon Promo</span>
                                      <strong style={{ color: '#10b981', fontFamily: 'monospace' }}>{desc.couponCode || 'PROMO-FREE-100'}</strong>
                                    </div>
                                    <div>
                                      <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Potongan Diskon</span>
                                      <strong style={{ color: '#10b981' }}>100% (Rp {desc.discountAmount.toLocaleString('id-ID')})</strong>
                                    </div>
                                  </div>
                                )}

                                {/* Bukti Pembayaran Preview */}
                                {(desc.configType === 'manual_qris' || desc.configType === 'manual_bank' || Boolean(desc.proofUrl)) && (
                                  <div style={{ marginTop: '0.4rem', paddingTop: '0.65rem', borderTop: '1px dashed var(--border-light)' }}>
                                    <div style={{ fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.45rem' }}>Lampiran Bukti Pembayaran:</div>
                                    {desc.proofUrl ? (
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                                        <div style={{ width: '110px', height: '110px', borderRadius: '0.55rem', overflow: 'hidden', border: '1px solid var(--border-light)' }}>
                                          <AuthenticatedProofImage
                                            src={desc.proofUrl}
                                            alt="Bukti Pembayaran"
                                            apiToken={token}
                                            fallbackText="Bukti Rusak"
                                            onClick={(resolvedSrc) => {
                                              openDocumentPreview({
                                                file_url: resolvedSrc || desc.proofUrl,
                                                file_name: `Bukti_Bayar_Invoice_${desc.orderNumber}.jpg`
                                              });
                                            }}
                                            style={{
                                              width: '100%',
                                              height: '100%',
                                              objectFit: 'cover',
                                              cursor: 'pointer'
                                            }}
                                          />
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            openDocumentPreview({
                                              file_url: desc.proofUrl,
                                              file_name: `Bukti_Bayar_Invoice_${desc.orderNumber}.jpg`
                                            });
                                          }}
                                          style={{
                                            minHeight: '44px',
                                            padding: '0.5rem 0.9rem',
                                            borderRadius: '0.55rem',
                                            border: '1px solid var(--border-light)',
                                            backgroundColor: 'var(--bg-deep)',
                                            color: 'var(--text-primary)',
                                            fontSize: '0.76rem',
                                            fontWeight: 700,
                                            whiteSpace: 'nowrap',
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.35rem'
                                          }}
                                        >
                                          <Maximize2 size={14} />
                                          <span>Perbesar Bukti</span>
                                        </button>
                                      </div>
                                    ) : (
                                      <div style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.65rem',
                                        padding: '0.75rem 0.9rem',
                                        borderRadius: '0.55rem',
                                        backgroundColor: 'var(--bg-deep)',
                                        border: '1px dashed var(--border-light)',
                                        color: 'var(--text-muted)',
                                        fontSize: '0.76rem'
                                      }}>
                                        <ImageIcon size={17} style={{ opacity: 0.7 }} />
                                        <span>Merchant belum mengunggah foto bukti pembayaran</span>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* 4. Jejak Waktu & Audit Verifikasi */}
                              <div style={{
                                padding: '0.75rem 0.9rem',
                                borderRadius: '0.7rem',
                                backgroundColor: 'var(--bg-card)',
                                border: '1px solid var(--border-light)',
                                display: 'flex',
                                flexWrap: 'wrap',
                                justifyContent: 'space-between',
                                gap: '0.5rem 1rem',
                                fontSize: '0.74rem',
                                color: 'var(--text-secondary)'
                              }}>
                                <div>
                                  <span style={{ color: 'var(--text-muted)' }}>Dibuat: </span>
                                  <strong>{selectedOrder.created_at ? new Date(selectedOrder.created_at).toLocaleString('id-ID') : '-'}</strong>
                                </div>
                                {selectedOrder.paid_at && (
                                  <div>
                                    <span style={{ color: 'var(--text-muted)' }}>Diverifikasi: </span>
                                    <strong style={{ color: isDark ? '#34d399' : '#047857' }}>{new Date(selectedOrder.paid_at).toLocaleString('id-ID')}</strong>
                                  </div>
                                )}
                                {desc.approvedByName && (
                                  <div>
                                    <span style={{ color: 'var(--text-muted)' }}>Verifikator: </span>
                                    <strong>{desc.approvedByName}</strong>
                                  </div>
                                )}
                                {desc.rejectionReason && (
                                  <div style={{ width: '100%', color: isDark ? '#fca5a5' : '#b91c1c', paddingTop: '0.3rem', borderTop: '1px dashed var(--border-light)' }}>
                                    <strong>Alasan Penolakan:</strong> {desc.rejectionReason}
                                  </div>
                                )}
                              </div>

                              {/* 5. Panel Aksi Verifikasi & Trigger (Selalu Ada) */}
                              <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                flexWrap: 'wrap',
                                gap: '0.6rem',
                                paddingTop: '0.5rem',
                                borderTop: '1px solid var(--border-light)'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                  {desc.configType === 'gateway_aulaa' && (
                                    <button
                                      type="button"
                                      disabled={syncingOrderId === selectedOrder.id}
                                      onClick={() => handleSyncOrderWithAulaa(selectedOrder.id)}
                                      style={{
                                        minHeight: '44px',
                                        padding: '0.55rem 0.95rem',
                                        borderRadius: '0.6rem',
                                        backgroundColor: 'rgba(56, 189, 248, 0.14)',
                                        border: '1px solid rgba(56, 189, 248, 0.35)',
                                        color: isDark ? '#38bdf8' : '#0369a1',
                                        fontSize: '0.76rem',
                                        fontWeight: 700,
                                        whiteSpace: 'nowrap',
                                        cursor: syncingOrderId === selectedOrder.id ? 'not-allowed' : 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.4rem'
                                      }}
                                    >
                                      <RefreshCw size={14} className={syncingOrderId === selectedOrder.id ? 'animate-spin' : ''} />
                                      <span>{syncingOrderId === selectedOrder.id ? 'Sinkronisasi...' : 'Cek Status Aulaa'}</span>
                                    </button>
                                  )}

                                  {(() => {
                                    const wa = resolveStoreDisplayWhatsApp(desc.customerPhoneDigits || desc.customerPhone);
                                    if (!wa) return null;
                                    return (
                                      <a
                                        href={`https://wa.me/${wa.cleanDigits}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        style={{
                                          minHeight: '44px',
                                          padding: '0.55rem 0.9rem',
                                          borderRadius: '0.6rem',
                                          backgroundColor: 'var(--bg-card)',
                                          border: '1px solid var(--border-light)',
                                          color: 'var(--text-primary)',
                                          fontSize: '0.76rem',
                                          fontWeight: 700,
                                          textDecoration: 'none',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.35rem'
                                        }}
                                      >
                                        <Phone size={14} color="#10b981" />
                                        <span>Hubungi WA Merchant</span>
                                      </a>
                                    );
                                  })()}
                                </div>

                                {canManageFinance && (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                    {!desc.isPending && (
                                      <button
                                        type="button"
                                        disabled={actionLoadingOrder}
                                        onClick={() => setPendingFinanceAction({ order: selectedOrder, nextStatus: 'pending_verification' })}
                                        style={{
                                          minHeight: '44px',
                                          padding: '0.55rem 0.95rem',
                                          borderRadius: '0.6rem',
                                          backgroundColor: 'rgba(245, 158, 11, 0.14)',
                                          border: '1px solid rgba(245, 158, 11, 0.35)',
                                          color: isDark ? '#fbbf24' : '#92400e',
                                          fontSize: '0.76rem',
                                          fontWeight: 700,
                                          whiteSpace: 'nowrap',
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.35rem'
                                        }}
                                      >
                                        <RotateCcw size={14} />
                                        <span>Set Pending</span>
                                      </button>
                                    )}

                                    {!desc.isRejected && (
                                      <button
                                        type="button"
                                        disabled={actionLoadingOrder}
                                        onClick={() => {
                                          setRejectionReason(desc.rejectionReason || '');
                                          setShowRejectModal(true);
                                        }}
                                        style={{
                                          minHeight: '44px',
                                          padding: '0.55rem 1rem',
                                          borderRadius: '0.6rem',
                                          border: '1px solid rgba(239, 68, 68, 0.35)',
                                          backgroundColor: 'rgba(239, 68, 68, 0.12)',
                                          color: isDark ? '#fca5a5' : '#b91c1c',
                                          fontWeight: 700,
                                          fontSize: '0.78rem',
                                          whiteSpace: 'nowrap',
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.35rem'
                                        }}
                                      >
                                        <XCircle size={14} />
                                        <span>{desc.isActive ? 'Cabut' : 'Tolak'}</span>
                                      </button>
                                    )}

                                    {!desc.isActive && !desc.isGatewayUninitialized && (
                                      <button
                                        type="button"
                                        disabled={actionLoadingOrder}
                                        onClick={() => setPendingFinanceAction({ order: selectedOrder, nextStatus: 'active' })}
                                        style={{
                                          minHeight: '44px',
                                          padding: '0.55rem 1.15rem',
                                          borderRadius: '0.6rem',
                                          border: 'none',
                                          backgroundColor: '#047857',
                                          color: '#ffffff',
                                          fontWeight: 800,
                                          fontSize: '0.78rem',
                                          whiteSpace: 'nowrap',
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.35rem'
                                        }}
                                      >
                                        <CheckCircle2 size={15} />
                                        <span>Terima &amp; Aktifkan</span>
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })() : null
                    }
                  />
                  </div>
                </div>
              ) : financeSubTab === 'settings' ? (
                /* VIEW 2: KONFIGURASI SISTEM PEMBAYARAN PLATFORM */
                <div className="finance-scroll-pane" style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', padding: '1.25rem 1.25rem 3.5rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem', boxSizing: 'border-box' }}>
                  <PaymentModePicker
                    value={googleSettings.payment_system_mode || 'gateway_aulaa'}
                    gatewayEnabled={googleSettings.payment_gateway_aulaa_enabled}
                    manualEnabled={googleSettings.payment_manual_enabled}
                    onPatch={(patch: any) => setGoogleSettings((prev: any) => ({ ...prev, ...patch }))}
                    onError={msg => showToast(msg, 'error')}
                  />
                  {/* Configuration Panels (Supports Single Mode, Combined Mode, or Maintenance Override) */}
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
                          padding: '1.25rem',
                          backgroundColor: 'var(--bg-card)',
                          borderRadius: '0.85rem',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '1.25rem'
                        }}>
                          {/* Active Banner */}
                          <div style={{
                            padding: '0.85rem 1rem',
                            borderRadius: '0.75rem',
                            backgroundColor: 'rgba(239, 68, 68, 0.08)',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.65rem'
                          }}>
                            <ShieldAlert size={20} color={isDark ? '#fca5a5' : '#b91c1c'} />
                            <div>
                              <strong style={{ fontSize: '0.88rem', color: isDark ? '#fca5a5' : '#b91c1c', display: 'block' }}>
                                Pemeliharaan checkout
                              </strong>
                              <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                                Jika mode ini disimpan, checkout paket berbayar ditutup dan pengunjung melihat pengumuman berikut.
                              </span>
                            </div>
                          </div>

                          {/* 2-Column Grid */}
                          <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: '1.25rem' }}>
                            {/* Left: Inputs */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                              <div>
                                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                                  Judul Pengumuman:
                                </label>
                                <input
                                  type="text"
                                  value={googleSettings.payment_maintenance_title || 'Sistem Pembayaran Dalam Pemeliharaan'}
                                  onChange={(e: any) => setGoogleSettings((prev: any) => ({ ...prev, payment_maintenance_title: e.target.value }))}
                                  placeholder="Sistem Pembayaran Dalam Pemeliharaan"
                                  style={{
                                    width: '100%',
                                    minHeight: '44px',
                                    padding: '0.6rem 0.75rem',
                                    borderRadius: '0.55rem',
                                    backgroundColor: 'var(--bg-main)',
                                    border: '1px solid var(--border-light)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.82rem'
                                  }}
                                />
                              </div>

                              <div>
                                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                                  Isi Pesan Peringatan Pemeliharaan:
                                </label>
                                <textarea
                                  rows={4}
                                  value={googleSettings.payment_maintenance_message || 'Layanan transaksi pembayaran sedang dalam pemeliharaan berkala untuk peningkatan keandalan jaringan. Silakan hubungi admin atau coba beberapa saat lagi.'}
                                  onChange={(e: any) => setGoogleSettings((prev: any) => ({ ...prev, payment_maintenance_message: e.target.value }))}
                                  placeholder="Pesan pemeliharaan..."
                                  style={{
                                    width: '100%',
                                    padding: '0.6rem 0.75rem',
                                    borderRadius: '0.55rem',
                                    backgroundColor: 'var(--bg-main)',
                                    border: '1px solid var(--border-light)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.8rem',
                                    lineHeight: 1.45,
                                    resize: 'vertical'
                                  }}
                                />
                              </div>
                            </div>

                            {/* Right: Live Preview */}
                            <div>
                              <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.5rem' }}>
                                Pratinjau Halaman Checkout Pengunjung:
                              </label>
                              <div style={{
                                padding: '1.5rem 1.25rem',
                                borderRadius: '0.75rem',
                                backgroundColor: isDark ? 'rgba(239, 68, 68, 0.05)' : '#fff7ed',
                                border: '1px dashed rgba(239, 68, 68, 0.35)',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                textAlign: 'center',
                                gap: '0.65rem'
                              }}>
                                <div style={{
                                  width: '44px',
                                  height: '44px',
                                  borderRadius: '50%',
                                  backgroundColor: 'rgba(239, 68, 68, 0.15)',
                                  color: '#ef4444',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center'
                                }}>
                                  <ShieldAlert size={22} />
                                </div>
                                <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                  {googleSettings.payment_maintenance_title || 'Sistem Pembayaran Dalam Pemeliharaan'}
                                </h4>
                                <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.45, maxWidth: '280px' }}>
                                  {googleSettings.payment_maintenance_message || 'Layanan transaksi pembayaran sedang dalam pemeliharaan berkala untuk peningkatan keandalan jaringan. Silakan hubungi admin atau coba beberapa saat lagi.'}
                                </p>
                                <div style={{
                                  marginTop: '0.25rem',
                                  fontSize: '0.7rem',
                                  color: 'var(--text-muted)',
                                  padding: '0.35rem 0.65rem',
                                  backgroundColor: 'var(--bg-card)',
                                  borderRadius: '0.45rem',
                                  border: '1px solid var(--border-light)'
                                }}>
                                  Tombol checkout dinonaktifkan sementara
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    // PANEL 1: AULAA GATEWAY
                    const gatewayPanel = gwOn ? (
                        <div style={{
                          padding: '1.25rem',
                          backgroundColor: 'var(--bg-card)',
                          borderRadius: '0.85rem',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '1.25rem'
                        }}>
                          {/* Active Banner */}
                          <div style={{
                            padding: '0.85rem 1rem',
                            borderRadius: '0.75rem',
                            backgroundColor: 'rgba(16, 185, 129, 0.08)',
                            border: '1px solid rgba(16, 185, 129, 0.25)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.75rem'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                              <Zap size={20} color="#10b981" />
                              <div>
                                <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)', display: 'block' }}>
                                  Konfigurasi Gateway Aulaa.co
                                </strong>
                                <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                                  Transaksi pendaftaran dan upgrade merchant diproses otomatis via gateway Aulaa.
                                </span>
                              </div>
                            </div>
                            <a
                              href="https://aulaa.co/docs"
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                minHeight: '44px',
                                fontSize: '0.74rem',
                                color: isDark ? '#34d399' : '#047857',
                                textDecoration: 'none',
                                fontWeight: 700,
                                padding: '0 0.75rem',
                                borderRadius: '0.45rem',
                                border: '1px solid rgba(16, 185, 129, 0.3)',
                                backgroundColor: 'rgba(16, 185, 129, 0.05)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              <ExternalLink size={13} /> Dokumentasi API
                            </a>
                          </div>

                          {/* 2-Column Grid */}
                          <div className="finance-gateway-fields" style={{ display: 'grid', gridTemplateColumns: '1.1fr 1.2fr', gap: '1.25rem' }}>
                            {/* Left: Sub-channel Toggles */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                              <div>
                                <label style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', display: 'block' }}>
                                  Sub-Kanal yang Ditampilkan di Checkout:
                                </label>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                  Centang metode pembayaran yang ingin Anda aktifkan untuk dilihat oleh calon pengguna.
                                </span>
                              </div>

                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                {[
                                  { key: 'payment_aulaa_channel_qris', label: 'QRIS Instan', desc: 'GoPay, OVO, ShopeePay, BCA', icon: QrCode, color: '#10b981' },
                                  { key: 'payment_aulaa_channel_va', label: 'Virtual Account', desc: 'BCA, Mandiri, BRI, BNI', icon: CreditCard, color: '#0284c7' },
                                  { key: 'payment_aulaa_channel_ewallet', label: 'Dompet Digital', desc: 'DANA, LinkAja, AstraPay', icon: Zap, color: '#f59e0b' },
                                  { key: 'payment_aulaa_channel_cc', label: 'Kartu Kredit / Debit', desc: 'Visa, Mastercard, JCB', icon: CreditCard, color: '#a855f7' },
                                ].map(ch => {
                                  const isEnabled = googleSettings[ch.key] !== '0';
                                  const ChIcon = ch.icon;
                                  return (
                                    <div
                                      key={ch.key}
                                      onClick={() => setGoogleSettings((prev: any) => ({ ...prev, [ch.key]: isEnabled ? '0' : '1' }))}
                                      style={{
                                        minHeight: '44px',
                                        padding: '0.65rem 0.85rem',
                                        borderRadius: '0.6rem',
                                        backgroundColor: isEnabled ? 'rgba(16, 185, 129, 0.08)' : 'var(--bg-main)',
                                        border: `1px solid ${isEnabled ? '#10b981' : 'var(--border-light)'}`,
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between'
                                      }}
                                    >
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                        <ChIcon size={18} color={ch.color} />
                                        <div>
                                          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)' }}>{ch.label}</div>
                                          <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>{ch.desc}</div>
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

                            {/* Right: API Credentials & Webhook Listener */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                              {gwOn && !String(googleSettings.aulaa_api_key || '').trim() && (
                                <div
                                  role="alert"
                                  style={{
                                    padding: '0.75rem 0.9rem',
                                    borderRadius: '0.65rem',
                                    backgroundColor: 'rgba(245, 158, 11, 0.14)',
                                    border: '1px solid rgba(245, 158, 11, 0.42)',
                                    color: isDark ? '#fbbf24' : '#92400e',
                                    fontSize: '0.74rem',
                                    lineHeight: 1.48,
                                    display: 'flex',
                                    alignItems: 'flex-start',
                                    gap: '0.5rem'
                                  }}
                                >
                                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                                  <div>
                                    <strong style={{ display: 'block', marginBottom: '0.12rem' }}>
                                      Konfigurasi Aulaa Belum Lengkap (API Key Kosong)
                                    </strong>
                                    Saluran pembayaran otomatis Aulaa aktif, namun <strong>Aulaa API Key</strong> belum diisi. Simpan API Key &amp; Webhook Secret lalu jalankan <strong>Uji Koneksi</strong> agar pelanggan dapat menerbitkan tagihan otomatis.
                                  </div>
                                </div>
                              )}
                              <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                    Aulaa API Key:
                                  </label>
                                  <button className="finance-utility"
                                    type="button"
                                    onClick={() => setShowAulaaSecrets(!showAulaaSecrets)}
                                    style={{ minHeight: '44px', background: 'none', border: 'none', color: isDark ? '#34d399' : '#047857', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                                  >
                                    {showAulaaSecrets ? <EyeOff size={13} /> : <Eye size={13} />}
                                    <span>{showAulaaSecrets ? 'Sembunyikan' : 'Tampilkan'}</span>
                                  </button>
                                </div>
                                <input
                                  type={showAulaaSecrets ? 'text' : 'password'}
                                  value={googleSettings.aulaa_api_key || ''}
                                  onChange={(e: any) => setGoogleSettings((prev: any) => ({ ...prev, aulaa_api_key: e.target.value }))}
                                  placeholder="Contoh: pgw_id_xxxxxxxxxxxxxxxx"
                                  style={{
                                    width: '100%',
                                    minHeight: '44px',
                                    padding: '0.6rem 0.75rem',
                                    borderRadius: '0.55rem',
                                    backgroundColor: 'var(--bg-main)',
                                    border: '1px solid var(--border-light)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.82rem',
                                    fontFamily: 'monospace'
                                  }}
                                />
                              </div>

                              <div>
                                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                                  Aulaa Webhook Secret (HMAC-SHA256):
                                </label>
                                <input
                                  type={showAulaaSecrets ? 'text' : 'password'}
                                  value={googleSettings.aulaa_webhook_secret || ''}
                                  onChange={(e: any) => setGoogleSettings((prev: any) => ({ ...prev, aulaa_webhook_secret: e.target.value }))}
                                  placeholder="whsec_xxxxxxxxxxxxxxxxxxxxxxxx"
                                  style={{
                                    width: '100%',
                                    minHeight: '44px',
                                    padding: '0.6rem 0.75rem',
                                    borderRadius: '0.55rem',
                                    backgroundColor: 'var(--bg-main)',
                                    border: '1px solid var(--border-light)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.82rem',
                                    fontFamily: 'monospace'
                                  }}
                                />
                              </div>

                              <div>
                                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                                  Base URL API:
                                </label>
                                <input
                                  type="text"
                                  value={googleSettings.aulaa_base_url || 'https://api.aulaa.co/v1'}
                                  onChange={(e: any) => setGoogleSettings((prev: any) => ({ ...prev, aulaa_base_url: e.target.value }))}
                                  placeholder="https://api.aulaa.co/v1"
                                  style={{
                                    width: '100%',
                                    minHeight: '44px',
                                    padding: '0.6rem 0.75rem',
                                    borderRadius: '0.55rem',
                                    backgroundColor: 'var(--bg-main)',
                                    border: '1px solid var(--border-light)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.82rem'
                                  }}
                                />
                              </div>

                              {/* Test Connection Button & Live Indicator */}
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                                  <button
                                    type="button"
                                    disabled={isTestingAulaa || !googleSettings.aulaa_api_key}
                                    onClick={handleTestAulaaConnection}
                                    style={{
                                      minHeight: '44px',
                                      padding: '0.55rem 0.95rem',
                                      borderRadius: '0.5rem',
                                      backgroundColor: isTestingAulaa ? 'var(--bg-main)' : 'rgba(16, 185, 129, 0.15)',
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
                                    {isTestingAulaa ? <Loader2 size={15} className="animate-spin" /> : <Zap size={15} />}
                                    <span>{isTestingAulaa ? 'Menguji Koneksi...' : 'Uji Koneksi & Cek Metode Aktif'}</span>
                                  </button>
                                </div>

                                {/* Live Result Feedback */}
                                {aulaaTestResult && (
                                  <div style={{
                                    padding: '0.75rem',
                                    borderRadius: '0.55rem',
                                    backgroundColor: aulaaTestResult.success ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
                                    border: `1px solid ${aulaaTestResult.success ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)'}`,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.35rem'
                                  }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.76rem', fontWeight: 700, color: aulaaTestResult.success ? (isDark ? '#34d399' : '#047857') : (isDark ? '#fca5a5' : '#b91c1c') }}>
                                      {aulaaTestResult.success ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                                      <span>{aulaaTestResult.message}</span>
                                    </div>
                                    {aulaaTestResult.methods && aulaaTestResult.methods.length > 0 && (
                                      <div>
                                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.3rem' }}>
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
                                                backgroundColor: 'var(--bg-card)',
                                                border: '1px solid var(--border-light)',
                                                color: 'var(--text-primary)'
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
                                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: isDark ? '#34d399' : '#047857' }}>
                                  URL Webhook Catavor:
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                  <code style={{
                                    flex: 1,
                                    fontSize: '0.72rem',
                                    padding: '0.35rem 0.5rem',
                                    backgroundColor: 'var(--bg-card)',
                                    borderRadius: '0.35rem',
                                    border: '1px solid var(--border-light)',
                                    color: 'var(--text-primary)',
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
                                        showToast('URL webhook berhasil disalin!', 'success');
                                      }
                                    }}
                                    style={{
                                      minHeight: '44px',
                                      padding: '0 0.65rem',
                                      borderRadius: '0.4rem',
                                      backgroundColor: copiedWebhookUrl ? '#047857' : 'var(--bg-card)',
                                      color: copiedWebhookUrl ? '#ffffff' : 'var(--text-primary)',
                                      border: '1px solid var(--border-light)',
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
                          </div>
                        </div>
                    ) : null;

                    // PANEL 2: MANUAL PAYMENTS (QRIS, BANK TRANSFER, E-WALLET)
                    const isQrisStaged = (googleSettings.payment_qris_manual_image || '').trim() !== savedQrisImage;
                    const qrisImageControl = (
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem', flexWrap: 'wrap', gap: '0.45rem' }}>
                            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                              <span>Gambar QRIS Merchant:</span>
                              {isQrisStaged ? (
                                <span style={{
                                  fontSize: '0.66rem',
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
                                  fontSize: '0.66rem',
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
                                  color: 'var(--text-muted)',
                                  fontSize: '0.72rem',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  padding: '0.1rem 0.45rem',
                                  textDecoration: 'underline'
                                }}
                                title="Kembalikan ke gambar QRIS yang terakhir disimpan"
                              >
                                Batal / Kembalikan ke Awal
                              </button>
                            )}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <div style={{ width: '74px', height: '74px', borderRadius: '0.65rem', overflow: 'hidden', flexShrink: 0 }}>
                              <SafeImage
                                src={googleSettings.payment_qris_manual_image}
                                alt="QRIS Merchant"
                                emptyLabel="Belum Ada QRIS"
                                emptySubLabel="Unggah berkas QRIS"
                                errorLabel="QRIS Rusak"
                                errorSubLabel="Tidak terbaca"
                                compact={true}
                                objectFit="contain"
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
                                  setGoogleSettings((prev: any) => ({ ...prev, payment_qris_manual_image: e.target.value }));
                                }}
                                placeholder="Unggah file atau masukkan URL gambar..."
                                style={{
                                  width: '100%',
                                  minHeight: '44px',
                                  padding: '0.45rem 0.65rem',
                                  borderRadius: '0.45rem',
                                  backgroundColor: 'var(--bg-main)',
                                  border: '1px solid var(--border-light)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.76rem'
                                }}
                              />
                              <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                                <label style={{
                                  minHeight: '44px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  padding: '0 0.75rem',
                                  borderRadius: '0.45rem',
                                  backgroundColor: 'var(--bg-card)',
                                  border: '1px solid var(--border-light)',
                                  color: 'var(--text-primary)',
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
                                      border: '1px solid var(--border-light)',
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
                          device="tablet"
                          isDark={isDark}
                          settings={googleSettings}
                          onChange={(patch: any) => setGoogleSettings((prev: any) => ({ ...prev, ...patch }))}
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
              ) : financeSubTab === 'coupons' ? (
                /* VIEW 3: MANAJEMEN KUPON PLATFORM (TABLET) */
                <div className="finance-scroll-pane" style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', padding: '1.25rem 1.25rem 3.5rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem', boxSizing: 'border-box' }}>
                  {/* Top Bar: Search & Stats */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    flexWrap: 'wrap',
                    backgroundColor: 'var(--bg-card)',
                    padding: '1rem 1.25rem',
                    borderRadius: '0.85rem',
                    border: '1px solid var(--border-light)'
                  }}>
                    <div style={{ position: 'relative', width: '320px', maxWidth: '100%' }}>
                      <Search size={15} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                      <input
                        type="text"
                        aria-label="Cari kupon"
                        placeholder="Cari kode atau label kupon..."
                        value={couponSearchFilter}
                        onChange={(e) => setCouponSearchFilter(e.target.value)}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.6rem 0.85rem 0.6rem 2.35rem',
                          borderRadius: '0.55rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          color: 'var(--text-primary)',
                          fontSize: '0.82rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>

                    {/* Stats badges */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                      <div style={{ padding: '0.45rem 0.85rem', borderRadius: '0.55rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', fontSize: '0.75rem' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Total: </span>
                        <strong style={{ color: 'var(--text-primary)' }}>{couponPage.summary.total ?? 0}</strong>
                      </div>
                      <div style={{ padding: '0.45rem 0.85rem', borderRadius: '0.55rem', backgroundColor: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.25)', fontSize: '0.75rem' }}>
                        <span style={{ color: isDark ? '#34d399' : '#047857' }}>Aktif: </span>
                        <strong style={{ color: isDark ? '#34d399' : '#047857' }}>{couponPage.summary.active ?? 0}</strong>
                      </div>
                      <div style={{ padding: '0.45rem 0.85rem', borderRadius: '0.55rem', backgroundColor: 'rgba(2, 132, 199, 0.1)', border: '1px solid rgba(2, 132, 199, 0.25)', fontSize: '0.75rem' }}>
                        <span style={{ color: isDark ? '#38bdf8' : '#0369a1' }}>Diskon: </span>
                        <strong style={{ color: isDark ? '#38bdf8' : '#0369a1' }}>{couponPage.summary.discount ?? 0}</strong>
                      </div>
                      <div style={{ padding: '0.45rem 0.85rem', borderRadius: '0.55rem', backgroundColor: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.25)', fontSize: '0.75rem' }}>
                        <span style={{ color: isDark ? '#fbbf24' : '#92400e' }}>Gratis: </span>
                        <strong style={{ color: isDark ? '#fbbf24' : '#92400e' }}>{couponPage.summary.free ?? 0}</strong>
                      </div>
                    </div>
                  </div>

                  <CouponFilters Picker={TabletCustomSelect} facets={couponPage.facets} ready={couponPage.ready} status={couponPage.status} kind={couponPage.kind}
                    onStatus={couponPage.setStatus} onKind={couponPage.setKind} />
                  {/* Coupons Table */}
                  {couponPage.error ? null : loadingCoupons ? (
                    <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      Memuat data kupon...
                    </div>
                  ) : (() => {
                    const filtered = coupons;
                    if (filtered.length === 0) {
                      return (
                        <div style={{
                          textAlign: 'center',
                          padding: '3.5rem 1.5rem',
                          backgroundColor: 'var(--bg-card)',
                          borderRadius: '0.85rem',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '0.75rem'
                        }}>
                          <div style={{ width: '56px', height: '56px', borderRadius: '50%', backgroundColor: 'var(--bg-deep)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Tag size={28} style={{ color: 'var(--text-muted)' }} />
                          </div>
                          <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                            {couponSearchFilter ? 'Kupon Tidak Ditemukan' : 'Belum Ada Kupon Diskon'}
                          </div>
                          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0, maxWidth: '380px', lineHeight: 1.5 }}>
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
                                padding: '0 1.25rem',
                                borderRadius: '0.65rem',
                                backgroundColor: '#047857',
                                border: 'none',
                                color: '#ffffff',
                                fontSize: '0.82rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.45rem',
                                marginTop: '0.5rem'
                              }}
                            >
                              <Plus size={16} />
                              <span>Buat Kupon Pertama</span>
                            </button>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div style={{
                        display: 'grid',
                        gridTemplateColumns: isWideTablet ? 'repeat(2, minmax(0, 1fr))' : '1fr',
                        gap: '0.85rem'
                      }}>
                        {filtered.map((item: any) => {
                          const isFree = item.type === 'free';
                          const isExpired = item.expires_at && new Date(item.expires_at) < new Date();
                          const isLimitReached = item.usage_limit > 0 && item.used_count >= item.usage_limit;

                          return (
                            <div
                              key={item.id || item.code}
                              style={{
                                backgroundColor: 'var(--bg-card)',
                                borderRadius: '0.85rem',
                                border: '1px solid var(--border-light)',
                                padding: '1rem',
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                                gap: '0.75rem',
                                boxSizing: 'border-box'
                              }}
                            >
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                                {/* Card Top: Code + Status + Discount */}
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                                  <span style={{
                                    fontFamily: 'monospace',
                                    fontWeight: 900,
                                    fontSize: '0.94rem',
                                    color: 'var(--text-primary)',
                                    letterSpacing: '0.04em',
                                    padding: '0.2rem 0.55rem',
                                    borderRadius: '0.45rem',
                                    backgroundColor: 'var(--bg-deep)',
                                    border: '1px solid var(--border-light)'
                                  }}>
                                    {item.code}
                                  </span>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                                    <span style={{
                                      fontSize: '0.7rem',
                                      fontWeight: 800,
                                      padding: '0.2rem 0.55rem',
                                      borderRadius: '999px',
                                      backgroundColor: isFree ? 'rgba(16, 185, 129, 0.12)' : 'rgba(2, 132, 199, 0.12)',
                                      color: isFree ? (isDark ? '#34d399' : '#047857') : (isDark ? '#38bdf8' : '#0369a1'),
                                      border: isFree ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(2, 132, 199, 0.3)'
                                    }}>
                                      {isFree ? '100% GRATIS' : `Rp ${Number(item.discount || 0).toLocaleString('id-ID')}`}
                                    </span>
                                    <span style={{
                                      fontSize: '0.68rem',
                                      fontWeight: 800,
                                      padding: '0.2rem 0.55rem',
                                      borderRadius: '999px',
                                      backgroundColor: !item.is_active ? 'rgba(239, 68, 68, 0.12)' : (isExpired || isLimitReached ? 'rgba(245, 158, 11, 0.12)' : 'rgba(16, 185, 129, 0.12)'),
                                      color: !item.is_active ? (isDark ? '#fca5a5' : '#b91c1c') : (isExpired || isLimitReached ? (isDark ? '#fbbf24' : '#92400e') : (isDark ? '#34d399' : '#047857')),
                                      border: !item.is_active ? '1px solid rgba(239, 68, 68, 0.25)' : (isExpired || isLimitReached ? '1px solid rgba(245, 158, 11, 0.25)' : '1px solid rgba(16, 185, 129, 0.25)')
                                    }}>
                                      {!item.is_active ? 'NONAKTIF' : (isExpired ? 'KEDALUWARSA' : (isLimitReached ? 'HABIS' : 'AKTIF'))}
                                    </span>
                                  </div>
                                </div>

                                {/* Description & Plans */}
                                <div>
                                  <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.4 }}>
                                    {item.label}
                                  </div>
                                  <div style={{ marginTop: '0.35rem' }}>
                                    <CouponPlanBadges
                                      applicablePlans={item.applicable_plans}
                                      plans={couponPlanOptions}
                                      isDark={isDark}
                                    />
                                  </div>
                                </div>

                                {/* Usage & Validity */}
                                <div style={{
                                  display: 'grid',
                                  gridTemplateColumns: '1fr 1fr',
                                  gap: '0.5rem',
                                  padding: '0.55rem 0.7rem',
                                  borderRadius: '0.55rem',
                                  backgroundColor: 'var(--bg-deep)',
                                  border: '1px solid var(--border-light)',
                                  fontSize: '0.74rem'
                                }}>
                                  <div>
                                    <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>Pemakaian</div>
                                    <div style={{ color: 'var(--text-primary)', fontWeight: 700, marginTop: '2px' }}>
                                      <strong>{item.used_count || 0}</strong>{' '}
                                      {item.usage_limit > 0 ? `/ ${item.usage_limit}` : <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>(Bebas)</span>}
                                    </div>
                                  </div>
                                  <div>
                                    <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>Berlaku Hingga</div>
                                    <div style={{ color: 'var(--text-primary)', fontWeight: 700, marginTop: '2px' }}>
                                      {item.expires_at ? new Date(item.expires_at).toLocaleDateString('id-ID') : 'Permanen'}
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Touch Action Footer */}
                              <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.45rem',
                                paddingTop: '0.55rem',
                                borderTop: '1px dashed var(--border-light)'
                              }}>
                                <button
                                  type="button"
                                  aria-label={item.is_active ? `Nonaktifkan kupon ${item.code}` : `Aktifkan kupon ${item.code}`}
                                  onClick={() => handleToggleCoupon(item.code)}
                                  disabled={togglingCouponCode === item.code}
                                  style={{
                                    flex: 1,
                                    minHeight: '44px',
                                    padding: '0 0.7rem',
                                    borderRadius: '0.55rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: item.is_active ? 'rgba(239, 68, 68, 0.08)' : 'rgba(16, 185, 129, 0.08)',
                                    color: item.is_active ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#34d399' : '#047857'),
                                    fontSize: '0.75rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.35rem'
                                  }}
                                >
                                  <Power size={14} />
                                  <span>{item.is_active ? 'Nonaktifkan' : 'Aktifkan'}</span>
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Edit kupon ${item.code}`}
                                  onClick={() => handleOpenEditCouponModal(item)}
                                  title="Edit kupon"
                                  style={{
                                    minHeight: '44px',
                                    minWidth: '44px',
                                    padding: '0 0.75rem',
                                    borderRadius: '0.55rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: 'var(--bg-deep)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.75rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.3rem'
                                  }}
                                >
                                  <Edit2 size={14} />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Hapus kupon ${item.code}`}
                                  onClick={() => {
                                    setConfirmPortalAction({
                                      title: 'Hapus Kupon Promosi?',
                                      message: `Yakin ingin menghapus kupon "${item.code}" secara permanen?`,
                                      confirmLabel: 'Ya, Hapus Kupon',
                                      tone: 'danger',
                                      onConfirm: () => handleDeleteCoupon(item.code)
                                    });
                                  }}
                                  disabled={deletingCouponCode === item.code}
                                  title="Hapus kupon"
                                  style={{
                                    minHeight: '44px',
                                    minWidth: '44px',
                                    borderRadius: '0.55rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: 'transparent',
                                    color: isDark ? '#fca5a5' : '#b91c1c',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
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
                  <FinancePager list={couponPage} device="tablet" />
                </div>
              ) : null}

              {financeSubTab === 'plans' && canManagePlans && (
                <div className="finance-scroll-pane" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', padding: '1rem 1.25rem 3.5rem 1.25rem', boxSizing: 'border-box' }}>
                  <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminSubscriptionPlansConsole
                    device="tablet"
                    token={token}
                    isDark={isDark}
                    theme={theme as any}
                    onToast={(msg, type) => showToast(msg, type || 'success')}
                  />
</React.Suspense>
                </div>
              )}

              {/* High-Impact Confirmation Dialog for Approve/Activate & Reset Pending (#11) */}
              {(() => {
                const targetDesc = pendingFinanceAction ? describeSubscriptionOrder(pendingFinanceAction.order) : null;
                const isApprove = pendingFinanceAction?.nextStatus === 'active';
                return (
                  <ImpactConfirmDialog
                    open={Boolean(pendingFinanceAction)}
                    device="tablet"
                    isDark={isDark}
                    tone={isApprove ? 'success' : 'warning'}
                    title={isApprove ? 'Terima Pembayaran & Aktifkan Paket?' : 'Kembalikan Order ke Status Pending?'}
                    subtitle={
                      targetDesc
                        ? `Invoice #${targetDesc.orderNumber} • ${targetDesc.storeName}`
                        : ''
                    }
                    details={
                      targetDesc
                        ? [
                            { label: 'Katalog', value: targetDesc.storeName },
                            { label: 'Paket', value: targetDesc.planLabel, tone: 'success' },
                            {
                              label: 'Total Tagihan',
                              value: targetDesc.finalAmount === 0 ? 'GRATIS (Rp 0)' : `Rp ${targetDesc.finalAmount.toLocaleString('id-ID')}`,
                            },
                            { label: 'Saluran', value: targetDesc.configBadge.shortLabel },
                          ]
                        : []
                    }
                    impactList={
                      isApprove
                        ? [
                            'Paket langganan katalog langsung diaktifkan sesuai durasi paket terpilih.',
                            'Lencana Terverifikasi Pro dan kuota Pro langsung terbuka pada etalase dan dashboard merchant.',
                            'Notifikasi konfirmasi dikirim ke merchant dan dicatat pada audit trail keuangan.',
                          ]
                        : [
                            'Status order dikembalikan ke antrean menunggu verifikasi bukti pembayaran.',
                            'Staf keuangan dapat meninjau ulang bukti mutasi sebelum mengaktifkan atau menolak.',
                            'Perubahan status dicatat pada audit trail keuangan.',
                          ]
                    }
                    confirmLabel={isApprove ? 'Ya, Terima & Aktifkan' : 'Ya, Set Pending'}
                    busy={Boolean(actionLoadingOrder)}
                    onConfirm={async () => {
                      if (!pendingFinanceAction) return;
                      const { order, nextStatus } = pendingFinanceAction;
                      await handleUpdateOrderStatus(order.id, nextStatus);
                      setPendingFinanceAction(null);
                    }}
                    onCancel={() => setPendingFinanceAction(null)}
                  />
                );
              })()}
            </div>
          )
  );
};

export default TabletPlatformFinanceView;
