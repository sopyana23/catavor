import React from 'react';
import { resolveProofImageUrl } from '../../utils/tabletMerchantAdminHelpers';
import { AuthenticatedProofImage } from '../../../../shared/finance/AuthenticatedProofImage';
import { isGatewayOrderSessionMissing, resolveEnabledPaymentFamilies } from '../../../../shared/finance/checkoutPaymentUtils';
import { GatewaySyncFeedbackBanner, UninitializedGatewayOrderNotice } from '../../../../shared/finance/GatewayCheckoutExperience';
import { SubscriptionPendingStatusCard } from '../../../../shared/finance/SubscriptionPendingStatusCard';
import { isDarkThemeName, useMerchantAdminTheme } from '../../../../shared/theme/merchantAdminTheme';
import { ProofLightbox } from '../../components/ProofLightbox';
import { AlertCircle, Building2, Check, CheckCircle2, Clock, Copy, Crown, ExternalLink, Eye, FileText, QrCode, Receipt, RefreshCw, ShieldCheck, X, XCircle, Zap } from 'lucide-react';
import { createPortal } from 'react-dom';

export interface TabletMerchantSubscriptionViewProps {
  activeSubView?: 'plans' | 'orders';
  cancellingPendingOrderId: any;
  categories: any;
  copiedTabletRefToast: any;
  fetchQuota: any;
  fetchSubscriptionOrders: any;
  formatBytes: any;
  handleCancelPendingOrder: any;
  handleCloseTabletOrder: any;
  handleCloseTabletProof: any;
  handleOpenTabletOrder: any;
  handleOpenTabletProof: any;
  handleSyncOrder: any;
  isNarrowScreen: any;
  isNavExpanded: any;
  onSubViewChange?: (next: 'plans' | 'orders') => void;
  previewTabletProofImg: any;
  productTotalRecords: any;
  quota: any;
  selectedTabletOrder: any;
  setActiveTab: any;
  setCopiedTabletRefToast: any;
  setIsSubModalOpen: any;
  setTabletSyncFeedback: any;
  showToast: any;
  storeSettings: any;
  storeSlug: any;
  subscriptionOrders: any;
  syncingOrderId: any;
  tabletPlatformSettings: any;
  tabletSyncFeedback: any;
  token: any;
}

export const TabletMerchantSubscriptionView: React.FC<TabletMerchantSubscriptionViewProps> = ({
  activeSubView = 'plans',
  cancellingPendingOrderId,
  categories,
  copiedTabletRefToast,
  fetchQuota,
  fetchSubscriptionOrders,
  handleCancelPendingOrder,
  handleCloseTabletOrder,
  handleCloseTabletProof,
  handleOpenTabletOrder,
  handleOpenTabletProof,
  handleSyncOrder,
  isNarrowScreen,
  isNavExpanded,
  onSubViewChange,
  previewTabletProofImg,
  productTotalRecords,
  quota,
  selectedTabletOrder,
  setActiveTab,
  setCopiedTabletRefToast,
  setIsSubModalOpen,
  setTabletSyncFeedback,
  showToast,
  storeSettings,
  storeSlug,
  subscriptionOrders,
  syncingOrderId,
  tabletPlatformSettings,
  tabletSyncFeedback,
  token,
}) => {
  const { isDarkAdmin } = useMerchantAdminTheme(false);
  const docDataTheme = typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') : null;
  const isDark = docDataTheme ? isDarkThemeName(docDataTheme) : isDarkAdmin;
  const sem = {
    emerald: isDark ? '#6ee7b7' : '#047857',
    emeraldBg: isDark ? 'rgba(16, 185, 129, 0.14)' : 'rgba(4, 120, 87, 0.10)',
    emeraldBorder: isDark ? 'rgba(52, 211, 153, 0.34)' : 'rgba(4, 120, 87, 0.28)',
    amber: isDark ? '#fcd34d' : '#92400e',
    amberBg: isDark ? 'rgba(245, 158, 11, 0.14)' : 'rgba(180, 83, 9, 0.10)',
    amberBorder: isDark ? 'rgba(251, 191, 36, 0.34)' : 'rgba(180, 83, 9, 0.28)',
    blue: isDark ? '#93c5fd' : '#1d4ed8',
    blueBg: isDark ? 'rgba(59, 130, 246, 0.16)' : 'rgba(29, 78, 216, 0.09)',
    blueBorder: isDark ? 'rgba(147, 197, 253, 0.34)' : 'rgba(29, 78, 216, 0.25)',
    sky: isDark ? '#7dd3fc' : '#0369a1',
    skyBg: isDark ? 'rgba(14, 165, 233, 0.15)' : 'rgba(3, 105, 161, 0.09)',
    skyBorder: isDark ? 'rgba(125, 211, 252, 0.34)' : 'rgba(3, 105, 161, 0.25)',
    red: isDark ? '#fca5a5' : '#b91c1c',
    redBg: isDark ? 'rgba(239, 68, 68, 0.15)' : 'rgba(185, 28, 28, 0.09)',
    redBorder: isDark ? 'rgba(252, 165, 165, 0.34)' : 'rgba(185, 28, 28, 0.25)',
    slate: isDark ? '#cbd5e1' : '#334155',
    slateBg: isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(51, 65, 85, 0.09)',
    slateBorder: isDark ? 'rgba(203, 213, 225, 0.30)' : 'rgba(51, 65, 85, 0.24)',
    subtleSurface: isDark ? 'rgba(255, 255, 255, 0.05)' : 'var(--bg-card, #ffffff)',
    insetSurface: isDark ? 'rgba(0, 0, 0, 0.22)' : 'var(--bg-deep, #f8fafc)',
  };

  return (
    (
          <div style={{
            flex: 1,
            minHeight: 0,
            height: '100%',
            overflowY: 'auto',
            overflowX: 'hidden',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain',
            width: '100%',
            boxSizing: 'border-box'
          }}>
            <div style={{ padding: '1.75rem 2rem 4rem 2rem', maxWidth: '960px', margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.85rem', marginBottom: '1.25rem' }}>
              <div>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 800, margin: '0 0 0.35rem 0' }}>
                  {activeSubView === 'orders' ? 'Riwayat Tagihan & Transaksi' : 'Paket Berlangganan & Kuota Toko'}
                </h2>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', margin: 0 }}>
                  {activeSubView === 'orders'
                    ? 'Daftar invoice, status verifikasi pembayaran, dan riwayat aktivasi paket katalog Anda.'
                    : 'Pantau penggunaan kuota produk dan status paket katalog Anda.'}
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                {onSubViewChange && (
                  <div style={{ display: 'inline-flex', padding: '0.25rem', borderRadius: '0.7rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', gap: '0.25rem' }}>
                    <button
                      type="button"
                      onClick={() => onSubViewChange('plans')}
                      style={{
                        minHeight: '40px',
                        padding: '0.4rem 0.9rem',
                        borderRadius: '0.5rem',
                        border: 'none',
                        backgroundColor: activeSubView !== 'orders' ? 'var(--primary)' : 'transparent',
                        color: activeSubView !== 'orders' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem'
                      }}
                    >
                      <Crown size={14} />
                      <span>Paket &amp; Kuota</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSubViewChange('orders')}
                      style={{
                        minHeight: '40px',
                        padding: '0.4rem 0.9rem',
                        borderRadius: '0.5rem',
                        border: 'none',
                        backgroundColor: activeSubView === 'orders' ? 'var(--primary)' : 'transparent',
                        color: activeSubView === 'orders' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem'
                      }}
                    >
                      <Receipt size={14} />
                      <span>Riwayat Tagihan ({subscriptionOrders.length})</span>
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    fetchQuota(true);
                    fetchSubscriptionOrders();
                    showToast('Data kuota diperbarui');
                  }}
                  style={{
                    minHeight: '44px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.5rem 0.95rem',
                    borderRadius: '0.5rem',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  <RefreshCw size={15} />
                  Segarkan
                </button>
              </div>
            </div>

            {quota?.pending_order && (
              <div style={{ marginBottom: '1.25rem' }}>
                <SubscriptionPendingStatusCard
                  device="tablet"
                  compact={isNarrowScreen || isNavExpanded}
                  isDark={isDark}
                  manualFallbackAvailable={resolveEnabledPaymentFamilies(tabletPlatformSettings).manualEnabled}
                  pendingOrder={quota.pending_order}
                  currentPlanCode={quota?.plan?.code || 'free'}
                  currentPlanName={quota?.plan?.name}
                  onViewOrderDetail={() => {
                    const matched = subscriptionOrders.find(
                      (o: any) => Number(o.id) === Number(quota?.pending_order?.id) ||
                        (quota?.pending_order?.order_number && String(o.order_number) === String(quota.pending_order.order_number))
                    );
                    if (matched) {
                      handleOpenTabletOrder(matched);
                    } else if (quota?.pending_order) {
                      handleOpenTabletOrder({
                        ...quota.pending_order,
                        plan: { name: quota.pending_order.plan_name, code: quota.pending_order.plan_code }
                      });
                    }
                  }}
                  onContactSupport={() => {
                    setActiveTab('help');
                    if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/help`);
                  }}
                  onCancelPendingOrder={handleCancelPendingOrder}
                  cancelling={cancellingPendingOrderId === quota?.pending_order?.id}
                />
              </div>
            )}

            {activeSubView !== 'orders' && (
              <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem', marginBottom: '1.5rem' }}>
              {/* Plan Card */}
              <div style={{
                backgroundColor: 'var(--bg-card)',
                borderRadius: '1rem',
                border: '1px solid var(--border-light)',
                padding: '1.5rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between'
              }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                    <span style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      padding: '0.2rem 0.65rem',
                      borderRadius: '999px',
                      backgroundColor: quota?.is_in_grace_period ? 'rgba(239, 68, 68, 0.12)' : 'var(--primary-soft)',
                      color: quota?.is_in_grace_period ? 'var(--status-danger-text, #b91c1c)' : 'var(--primary)',
                      border: '1px solid var(--border-light)'
                    }}>
                      {quota?.is_in_grace_period ? 'MASA TENGGANG' : 'PAKET AKTIF'}
                    </span>
                    <Crown size={20} color="var(--primary)" />
                  </div>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 0.35rem 0' }}>
                    {quota?.plan?.name || 'Gratis Terbatas (Free Tier)'}
                  </h3>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.45, margin: 0 }}>
                    {quota?.plan?.description || 'Katalog digital esensial untuk memulai usaha dan membagikan produk Anda ke pelanggan.'}
                  </p>
                  {quota?.days_remaining !== undefined && quota.days_remaining > 0 && (
                    <div style={{ marginTop: '0.75rem', fontSize: '0.78rem', color: quota.days_remaining <= 7 ? '#ef4444' : 'var(--text-secondary)' }}>
                      Masa aktif tersisa: <strong>{quota.days_remaining} hari</strong>
                    </div>
                  )}
                  {quota?.next_plan && (
                    <div style={{
                      marginTop: '0.75rem',
                      padding: '0.5rem 0.7rem',
                      borderRadius: '0.55rem',
                      backgroundColor: sem.amberBg,
                      border: `1px solid ${sem.amberBorder}`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      fontSize: '0.76rem',
                      color: sem.amber,
                      fontWeight: 700
                    }}>
                      <Clock size={14} style={{ flexShrink: 0 }} />
                      <span>Jadwal siklus berikutnya: {quota.next_plan.name}</span>
                    </div>
                  )}
                </div>

                <div style={{ marginTop: '1.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setIsSubModalOpen(true)}
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      padding: '0.65rem 1rem',
                      borderRadius: '0.65rem',
                      backgroundColor: 'var(--primary)',
                      color: 'var(--on-primary, #ffffff)',
                      border: 'none',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      cursor: 'pointer'
                    }}
                  >
                    <Zap size={16} />
                    <span style={{ whiteSpace: 'nowrap' }}>{quota?.pending_order ? 'Lihat Paket (Terkunci)' : 'Pilih & Upgrade Paket'}</span>
                  </button>
                </div>
              </div>

              {/* Usage Stats Card */}
              <div style={{
                backgroundColor: 'var(--bg-card)',
                borderRadius: '1rem',
                border: '1px solid var(--border-light)',
                padding: '1.5rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.25rem'
              }}>
                <h4 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>
                  Penggunaan Sumber Daya
                </h4>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Kuota Item Produk Aktif</span>
                    <span style={{ fontWeight: 700 }}>
                      {quota?.active_items_count ?? productTotalRecords} / {quota?.max_items === -1 ? 'Unlimited' : `${quota?.max_items ?? 15} Item`}
                    </span>
                  </div>
                  <div style={{ height: '8px', backgroundColor: 'var(--bg-deep)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div style={{
                      height: '100%',
                      width: `${Math.min(100, quota?.items_usage_percent ?? Math.round((productTotalRecords / 15) * 100))}%`,
                      backgroundColor: 'var(--primary)',
                      borderRadius: '999px'
                    }} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem', marginBottom: '0.35rem', gap: '0.5rem' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Optimasi Media</span>
                    <span style={{ fontWeight: 700, color: 'var(--primary)', whiteSpace: 'nowrap' }}>
                      WebP HD ({quota?.plan?.max_images_per_item || 10} foto/item)
                    </span>
                  </div>
                  {(quota?.is_storage_over_limit || (quota?.storage_usage_percent ?? 0) >= 90) && (
                    <div style={{
                      marginTop: '0.35rem',
                      padding: '0.5rem 0.7rem',
                      borderRadius: '0.55rem',
                      backgroundColor: quota?.is_storage_over_limit ? 'rgba(239, 68, 68, 0.1)' : 'rgba(245, 158, 11, 0.1)',
                      border: `1px solid ${quota?.is_storage_over_limit ? 'rgba(239, 68, 68, 0.32)' : 'rgba(245, 158, 11, 0.32)'}`,
                      color: quota?.is_storage_over_limit ? '#ef4444' : '#b45309',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                    }}>
                      {quota?.is_storage_over_limit
                        ? 'Batas penggunaan wajar (Fair Usage) media toko tercapai. Hapus foto lama tidak terpakai atau upgrade paket.'
                        : 'Penggunaan media mendekati batas wajar (Fair Usage). Hapus foto lama tidak terpakai atau upgrade paket.'}
                    </div>
                  )}
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Kategori Aktif</span>
                    <span style={{ fontWeight: 700 }}>{categories.length} Kategori</span>
                  </div>
                  <div style={{ height: '8px', backgroundColor: 'var(--bg-deep)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${Math.min(100, categories.length * 10)}%`, backgroundColor: '#0284c7', borderRadius: '999px' }} />
                  </div>
                </div>
              </div>
            </div>

            {/* Features Checklist */}
            <div style={{
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1rem',
              border: '1px solid var(--border-light)',
              padding: '1.5rem',
              marginBottom: '1.5rem'
            }}>
              <h4 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 1rem 0' }}>
                Fitur & Layanan Aktif Pada Toko Anda
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem', fontSize: '0.88rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                  <ShieldCheck size={18} color="var(--primary)" />
                  Katalog Publik Terverifikasi
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                  <ShieldCheck size={18} color="var(--primary)" />
                  Pemesanan WhatsApp Instan
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                  <ShieldCheck size={18} color="var(--primary)" />
                  Master-Detail Split View Tablet
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                  <ShieldCheck size={18} color="var(--primary)" />
                  Tema Dinamis Multi-Warna
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                  <ShieldCheck size={18} color={quota?.plan?.has_custom_domain ? 'var(--primary)' : 'var(--text-muted)'} />
                  <span>Custom Domain: {quota?.plan?.has_custom_domain ? (storeSettings.custom_domain || 'Tersedia') : 'Paket Pro Bisnis'}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                  <ShieldCheck size={18} color={quota?.plan?.has_priority_support ? 'var(--primary)' : 'var(--text-muted)'} />
                  <span>Dukungan CS: {quota?.plan?.has_priority_support ? 'Jalur Prioritas' : 'Dukungan Reguler'}</span>
                </div>
              </div>
            </div>
              </>
            )}

            {/* Riwayat Tagihan / Orders */}
            <div style={{
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1rem',
              border: '1px solid var(--border-light)',
              padding: '1.5rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Receipt size={18} color="var(--primary)" />
                  <h4 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>
                    Riwayat Tagihan & Transaksi Berlangganan
                  </h4>
                </div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {subscriptionOrders.length} transaksi tercatat
                </span>
              </div>

              {subscriptionOrders.length === 0 ? (
                <div style={{
                  padding: '2.5rem',
                  textAlign: 'center',
                  backgroundColor: 'var(--bg-deep)',
                  borderRadius: '0.75rem',
                  border: '1px dashed var(--border-light)',
                  color: 'var(--text-muted)',
                  fontSize: '0.85rem'
                }}>
                  Belum ada riwayat pesanan paket berlangganan. Silakan pilih paket untuk upgrade kapasitas toko Anda.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {subscriptionOrders.map((order: any) => {
                    const st = String(order.payment_status || order.status || 'pending').toLowerCase();
                    const isPaid = st === 'paid';
                    const isPending = st === 'pending';
                    const isPendingVerification = st === 'pending_verification';
                    const isRejected = st === 'rejected';
                    const isFailed = st === 'failed';
                    const isExpired = st === 'expired';
                    const isCancelled = st === 'cancelled' || st === 'canceled';

                    const statusBg = isPaid
                      ? sem.emeraldBg
                      : isPending
                      ? sem.amberBg
                      : isPendingVerification
                      ? sem.blueBg
                      : (isRejected || isFailed)
                      ? sem.redBg
                      : sem.slateBg;

                    const statusColor = isPaid
                      ? sem.emerald
                      : isPending
                      ? sem.amber
                      : isPendingVerification
                      ? sem.blue
                      : (isRejected || isFailed)
                      ? sem.red
                      : sem.slate;

                    const statusBorder = isPaid
                      ? sem.emeraldBorder
                      : isPending
                      ? sem.amberBorder
                      : isPendingVerification
                      ? sem.blueBorder
                      : (isRejected || isFailed)
                      ? sem.redBorder
                      : sem.slateBorder;

                    const statusLabel = isPaid
                      ? 'Lunas'
                      : isPending
                      ? 'Menunggu Pembayaran'
                      : isPendingVerification
                      ? 'Menunggu Verifikasi Admin'
                      : isRejected
                      ? 'Ditolak'
                      : isFailed
                      ? 'Pembayaran Gagal'
                      : isExpired
                      ? 'Kedaluwarsa'
                      : isCancelled
                      ? 'Dibatalkan'
                      : st || 'Selesai';

                    const planTitle = (() => {
                      if (order.plan_name && order.plan_name !== 'Paket Berlangganan') return order.plan_name;
                      if (order.Plan?.name) return order.Plan.name;
                      switch (order.plan_code?.toLowerCase()) {
                        case 'free': return 'Gratis Terbatas';
                        case 'pro_starter': return 'Pro Starter';
                        case 'pro_business': return 'Pro Bisnis';
                        default: return order.plan_code ? order.plan_code.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()) : 'Paket Berlangganan';
                      }
                    })();

                    const cycleTitle = order.billing_cycle === 'annual' ? 'Tahunan (Hemat 20%)' : 'Bulanan';

                    const paymentMethodLabel = (() => {
                      if (order.payment_mode === 'coupon_free' || order.final_amount === 0) return 'Kupon 100%';
                      if (order.payment_mode === 'gateway_aulaa') return 'Gateway Aulaa';
                      if (order.payment_method === 'bank') return 'Transfer Bank';
                      if (order.payment_method === 'qris') return 'QRIS';
                      return order.payment_method ? order.payment_method.toUpperCase() : 'Transfer';
                    })();

                    const formattedDate = order.created_at
                      ? new Date(order.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })
                      : '-';

                    if (isNarrowScreen) {
                      return (
                        <div
                          key={order.id || order.order_number}
                          style={{
                            padding: '1rem',
                            borderRadius: '0.75rem',
                            backgroundColor: 'var(--bg-deep)',
                            border: '1px solid var(--border-light)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.75rem',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.12)'
                          }}
                        >
                          {/* ROW 1: PLAN NAME & STATUS BADGE */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0, flex: 1 }}>
                              <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '0.5rem',
                                background: 'var(--primary-glow, rgba(16, 185, 129, 0.12))',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'var(--primary, #10b981)',
                                flexShrink: 0
                              }}>
                                <Crown size={16} />
                              </div>
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{
                                  fontSize: '0.9rem',
                                  fontWeight: 800,
                                  color: 'var(--text-primary)',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis'
                                }}>
                                  {planTitle}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                                  {cycleTitle}
                                </div>
                              </div>
                            </div>

                            {/* Status Badge in Top Right */}
                            <span style={{
                              fontSize: '0.7rem',
                              fontWeight: 800,
                              padding: '0.2rem 0.65rem',
                              borderRadius: '999px',
                              backgroundColor: statusBg,
                              color: statusColor,
                              border: `1px solid ${statusBorder}`,
                              flexShrink: 0
                            }}>
                              {statusLabel}
                            </span>
                          </div>

                          {/* ROW 2: INVOICE IDENTIFIER & DATE SUB-BAR */}
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '0.45rem 0.75rem',
                            borderRadius: '0.5rem',
                            background: sem.subtleSurface,
                            border: '1px solid var(--border-light)',
                            gap: '0.5rem',
                            flexWrap: 'wrap'
                          }}>
                            <span style={{
                              fontSize: '0.74rem',
                              color: 'var(--text-secondary)',
                              fontFamily: 'monospace',
                              fontWeight: 600,
                              wordBreak: 'break-all'
                            }}>
                              #{order.order_number || order.id}
                            </span>
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                              {formattedDate}
                            </span>
                          </div>

                          {/* ROW 3: PAYMENT METHOD & NOMINAL AMOUNT */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Metode Pembayaran</span>
                              <span style={{
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                color: 'var(--text-primary)',
                                padding: '0.15rem 0.55rem',
                                borderRadius: '0.35rem',
                                background: sem.slateBg,
                                border: `1px solid ${sem.slateBorder}`,
                                display: 'inline-block',
                                width: 'fit-content'
                              }}>
                                {paymentMethodLabel}
                              </span>
                            </div>

                            <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.1rem' }}>
                              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Total Tagihan</span>
                              <strong style={{ fontSize: '1.05rem', fontWeight: 900, color: 'var(--primary)' }}>
                                Rp {Number(order.final_amount ?? order.total_amount ?? order.amount ?? 0).toLocaleString('id-ID')}
                              </strong>
                            </div>
                          </div>

                          {/* UNIQUE CODE NOTE */}
                          {order.unique_code > 0 && (
                            <div style={{
                              fontSize: '0.72rem',
                              color: sem.emerald,
                              fontWeight: 600,
                              background: sem.emeraldBg,
                              padding: '0.35rem 0.65rem',
                              borderRadius: '0.4rem',
                              border: `1px solid ${sem.emeraldBorder}`
                            }}>
                              Termasuk kode unik transfer: <strong>+Rp {order.unique_code}</strong>
                            </div>
                          )}

                          {/* REJECTION REASON */}
                          {isRejected && order.rejection_reason && (
                            <div style={{
                              fontSize: '0.72rem',
                              color: sem.red,
                              fontWeight: 700,
                              background: sem.redBg,
                              padding: '0.4rem 0.65rem',
                              borderRadius: '0.4rem',
                              border: `1px solid ${sem.redBorder}`
                            }}>
                              Alasan Penolakan: {order.rejection_reason}
                            </div>
                          )}

                          {/* ROW 5: ACTION BUTTONS FOOTER */}
                          <div style={{
                            display: 'flex',
                            gap: '0.45rem',
                            justifyContent: 'flex-end',
                            alignItems: 'center',
                            paddingTop: '0.55rem',
                            borderTop: '1px solid var(--border-light)',
                            flexWrap: 'wrap'
                          }}>
                            <button
                              type="button"
                              onClick={() => handleOpenTabletOrder(order)}
                              style={{
                                minHeight: '44px',
                                padding: '0.45rem 0.9rem',
                                borderRadius: '0.5rem',
                                background: sem.subtleSurface,
                                border: '1px solid var(--border-light)',
                                color: 'var(--text-primary)',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              <FileText size={15} />
                              <span>Rincian</span>
                            </button>

                            {(order.payment_proof_url || order.proof_url) && (
                              <button
                                type="button"
                                onClick={() => handleOpenTabletProof(resolveProofImageUrl(order, token), order)}
                                style={{
                                  minHeight: '44px',
                                  padding: '0.45rem 0.9rem',
                                  borderRadius: '0.5rem',
                                  background: sem.blueBg,
                                  border: `1px solid ${sem.blueBorder}`,
                                  color: sem.blue,
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem'
                                }}
                              >
                                <Eye size={15} />
                                <span>Bukti Bayar</span>
                              </button>
                            )}

                            {isPending && order.gateway_payment_link && (
                              <a
                                href={order.gateway_payment_link}
                                target="_blank"
                                rel="noreferrer"
                                style={{
                                  minHeight: '44px',
                                  padding: '0.45rem 0.9rem',
                                  borderRadius: '0.5rem',
                                  background: 'var(--primary)',
                                  color: 'var(--on-primary, #ffffff)',
                                  fontSize: '0.78rem',
                                  fontWeight: 800,
                                  textDecoration: 'none',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem'
                                }}
                              >
                                <ExternalLink size={15} />
                                <span>Bayar Online</span>
                              </a>
                            )}

                            {(isPending || isPendingVerification) && (
                              <button
                                type="button"
                                disabled={syncingOrderId === order.id}
                                onClick={() => handleSyncOrder(order.id)}
                                style={{
                                  minHeight: '44px',
                                  padding: '0.45rem 0.9rem',
                                  borderRadius: '0.5rem',
                                  background: 'var(--btn-secondary-bg, var(--bg-card))',
                                  border: '1px solid var(--btn-secondary-border, var(--border-light))',
                                  color: 'var(--btn-secondary-text, var(--text-primary))',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem'
                                }}
                              >
                                <RefreshCw size={15} className={syncingOrderId === order.id ? 'animate-spin' : ''} />
                                <span>{syncingOrderId === order.id ? 'Sinkron...' : 'Cek Status'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={order.id || order.order_number}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.95rem 1.25rem',
                          borderRadius: '0.75rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          gap: '1rem'
                        }}
                      >
                        {/* Left Block: Plan Info & Metadata */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0, flex: 1 }}>
                          <div style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '0.6rem',
                            background: 'var(--primary-glow, rgba(16, 185, 129, 0.12))',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--primary, #10b981)',
                            flexShrink: 0
                          }}>
                            <Crown size={19} />
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <span style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                {planTitle} &bull; {cycleTitle}
                              </span>
                              <span style={{
                                display: 'inline-block',
                                padding: '0.15rem 0.55rem',
                                borderRadius: '999px',
                                backgroundColor: statusBg,
                                color: statusColor,
                                border: `1px solid ${statusBorder}`,
                                fontSize: '0.7rem',
                                fontWeight: 800
                              }}>
                                {statusLabel}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                              <span style={{ fontFamily: 'monospace' }}>#{order.order_number || order.id}</span>
                              <span>&bull;</span>
                              <span>{formattedDate}</span>
                              <span>&bull;</span>
                              <span style={{
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                padding: '1px 6px',
                                borderRadius: '4px',
                                background: sem.slateBg,
                                border: `1px solid ${sem.slateBorder}`,
                                color: sem.slate
                              }}>
                                {paymentMethodLabel}
                              </span>
                              {order.unique_code > 0 && (
                                <span style={{ color: 'var(--primary)', fontWeight: 600 }}>
                                  (+Rp {order.unique_code})
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Right Block: Amount & Action Buttons */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexShrink: 0 }}>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Total Tagihan</div>
                            <div style={{ fontSize: '1.05rem', fontWeight: 900, color: 'var(--primary)' }}>
                              Rp {Number(order.final_amount ?? order.total_amount ?? order.amount ?? 0).toLocaleString('id-ID')}
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                            <button
                              type="button"
                              onClick={() => handleOpenTabletOrder(order)}
                              style={{
                                minHeight: '44px',
                                padding: '0.45rem 0.95rem',
                                borderRadius: '0.5rem',
                                background: sem.subtleSurface,
                                border: '1px solid var(--border-light)',
                                color: 'var(--text-primary)',
                                fontSize: '0.8rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              <FileText size={16} />
                              <span>Rincian</span>
                            </button>

                            {(order.payment_proof_url || order.proof_url) && (
                              <button
                                type="button"
                                onClick={() => handleOpenTabletProof(resolveProofImageUrl(order, token), order)}
                                style={{
                                  minHeight: '44px',
                                  padding: '0.45rem 0.95rem',
                                  borderRadius: '0.5rem',
                                  background: sem.blueBg,
                                  border: `1px solid ${sem.blueBorder}`,
                                  color: sem.blue,
                                  fontSize: '0.8rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem'
                                }}
                              >
                                <Eye size={16} />
                                <span>Bukti Bayar</span>
                              </button>
                            )}

                            {isPending && order.gateway_payment_link && (
                              <a
                                href={order.gateway_payment_link}
                                target="_blank"
                                rel="noreferrer"
                                style={{
                                  minHeight: '44px',
                                  padding: '0.45rem 0.95rem',
                                  borderRadius: '0.5rem',
                                  background: 'var(--primary)',
                                  color: 'var(--on-primary, #ffffff)',
                                  fontSize: '0.8rem',
                                  fontWeight: 800,
                                  textDecoration: 'none',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem'
                                }}
                              >
                                <ExternalLink size={16} />
                                <span>Bayar Online</span>
                              </a>
                            )}

                            {(isPending || isPendingVerification) && (
                              <button
                                type="button"
                                disabled={syncingOrderId === order.id}
                                onClick={() => handleSyncOrder(order.id)}
                                style={{
                                  minHeight: '44px',
                                  padding: '0.45rem 0.95rem',
                                  borderRadius: '0.5rem',
                                  background: 'var(--btn-secondary-bg, var(--bg-card))',
                                  border: '1px solid var(--btn-secondary-border, var(--border-light))',
                                  color: 'var(--btn-secondary-text, var(--text-primary))',
                                  fontSize: '0.8rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem'
                                }}
                              >
                                <RefreshCw size={16} className={syncingOrderId === order.id ? 'animate-spin' : ''} />
                                <span>{syncingOrderId === order.id ? 'Sinkron...' : 'Cek Status'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ==========================================================
                TABLET ORDER DETAIL MODAL (CENTERED MEDIUM PANEL)
                ========================================================== */}
            {selectedTabletOrder && !previewTabletProofImg && (
              <div
                style={{
                  position: 'fixed',
                  inset: 0,
                  backgroundColor: 'rgba(0, 0, 0, 0.75)',
                  backdropFilter: 'blur(4px)',
                  WebkitBackdropFilter: 'blur(4px)',
                  zIndex: 9998,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: isNarrowScreen ? '1rem' : '1.5rem',
                  animation: 'fadeIn 0.2s ease'
                }}
                onClick={handleCloseTabletOrder}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Detail Pesanan Langganan"
                  style={{
                    width: '100%',
                    maxWidth: isNarrowScreen ? '620px' : '720px',
                    maxHeight: '88vh',
                    backgroundColor: 'var(--bg-card, #1e293b)',
                    borderRadius: '1rem',
                    border: '1px solid var(--border-light, #334155)',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: 'var(--shadow-premium, 0 24px 48px rgba(0,0,0,0.45))',
                    overflow: 'hidden'
                  }}
                  onClick={e => e.stopPropagation()}
                >
                  {/* MODAL HEADER */}
                  <div style={{
                    padding: '1.15rem 1.4rem',
                    borderBottom: '1px solid var(--border-light, #334155)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: 'var(--bg-card)'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '0.5rem',
                        background: 'var(--primary-glow, rgba(16, 185, 129, 0.15))',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--primary, #10b981)'
                      }}>
                        <Receipt size={20} />
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                          Rincian Transaksi Langganan
                        </h4>
                        <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                          #{selectedTabletOrder.order_number}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      {(() => {
                        if (selectedTabletOrder._isHydrating) {
                          return (
                            <span style={{
                              fontSize: '0.68rem',
                              fontWeight: 800,
                              padding: '3px 8px',
                              borderRadius: '999px',
                              background: 'rgba(255, 255, 255, 0.08)',
                              color: '#94a3b8',
                              border: '1px solid rgba(255, 255, 255, 0.15)'
                            }}>
                              MEMUAT...
                            </span>
                          );
                        }
                        const st = selectedTabletOrder.payment_status || selectedTabletOrder.status;
                        let badgeBg = sem.amberBg;
                        let badgeColor = sem.amber;
                        let badgeBorder = sem.amberBorder;
                        let badgeLabel = 'MENUNGGU';
                        let IconComp = AlertCircle;

                        if (st === 'paid') {
                          badgeBg = sem.emeraldBg;
                          badgeColor = sem.emerald;
                          badgeBorder = sem.emeraldBorder;
                          badgeLabel = 'LUNAS';
                          IconComp = null as any;
                        } else if (st === 'pending_verification') {
                          badgeBg = sem.blueBg;
                          badgeColor = sem.blue;
                          badgeBorder = sem.blueBorder;
                          badgeLabel = 'VERIFIKASI';
                          IconComp = Clock;
                        } else if (st === 'rejected') {
                          badgeBg = sem.redBg;
                          badgeColor = sem.red;
                          badgeBorder = sem.redBorder;
                          badgeLabel = 'DITOLAK';
                          IconComp = XCircle;
                        } else if (st === 'expired') {
                          badgeBg = sem.slateBg;
                          badgeColor = sem.slate;
                          badgeBorder = sem.slateBorder;
                          badgeLabel = 'KEDALUWARSA';
                          IconComp = Clock;
                        }

                        return (
                          <span style={{
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            padding: '3px 9px',
                            borderRadius: '999px',
                            background: badgeBg,
                            color: badgeColor,
                            border: `1px solid ${badgeBorder}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem'
                          }}>
                            {IconComp && <IconComp size={12} />}
                            <span>{badgeLabel}</span>
                          </span>
                        );
                      })()}

                      <button
                        type="button"
                        aria-label="Tutup rincian transaksi"
                        onClick={handleCloseTabletOrder}
                        style={{
                          minWidth: '44px',
                          minHeight: '44px',
                          borderRadius: '0.5rem',
                          background: 'transparent',
                          border: '1px solid var(--border-light)',
                          color: 'var(--text-secondary)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <X size={20} />
                      </button>
                    </div>
                  </div>

                  {/* MODAL BODY */}
                  <div style={{
                    padding: '1.25rem 1.4rem',
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem',
                    flex: 1
                  }}>
                    {selectedTabletOrder._isHydrating ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '0.5rem 0' }}>
                        <div style={{ height: '80px', borderRadius: '0.65rem', background: 'rgba(255,255,255,0.06)', animation: 'pulse 1.5s infinite' }} />
                        <div style={{ height: '100px', borderRadius: '0.65rem', background: 'rgba(255,255,255,0.06)', animation: 'pulse 1.5s infinite' }} />
                        <div style={{ height: '140px', borderRadius: '0.65rem', background: 'rgba(255,255,255,0.06)', animation: 'pulse 1.5s infinite' }} />
                      </div>
                    ) : (
                      <>
                        {/* FINANCIAL & PLAN SUMMARY */}
                        <div style={{
                          padding: '1rem',
                          borderRadius: '0.75rem',
                          background: 'rgba(255,255,255,0.02)',
                          border: '1px solid var(--border-light, #334155)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.55rem'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Paket Langganan</span>
                            <strong style={{ fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                              {(() => {
                                switch (selectedTabletOrder.plan_code) {
                                  case 'free': return 'Gratis Terbatas';
                                  case 'pro_starter': return 'Pro Starter';
                                  case 'pro_business': return 'Pro Bisnis';
                                  default: return selectedTabletOrder.plan_code || 'Paket Langganan';
                                }
                              })()}
                            </strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Siklus Penagihan</span>
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>
                              {selectedTabletOrder.billing_cycle === 'annual' ? 'Tahunan (Hemat 20%)' : 'Bulanan'}
                            </span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Durasi Paket</span>
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>
                              {selectedTabletOrder.duration_months ? `${selectedTabletOrder.duration_months} Bulan` : '1 Bulan'}
                            </span>
                          </div>
                          <div style={{ height: '1px', backgroundColor: 'var(--border-light, #334155)', margin: '0.2rem 0' }} />
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Subtotal Paket</span>
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>
                              Rp {Number(selectedTabletOrder.original_amount || selectedTabletOrder.amount || 0).toLocaleString('id-ID')}
                            </span>
                          </div>
                          {selectedTabletOrder.discount_amount > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', color: sem.emerald }}>
                              <span style={{ fontSize: '0.8rem' }}>
                                Diskon Kupon {selectedTabletOrder.coupon_code ? `(${selectedTabletOrder.coupon_code})` : ''}
                              </span>
                              <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                                -Rp {Number(selectedTabletOrder.discount_amount).toLocaleString('id-ID')}
                              </span>
                            </div>
                          )}
                          {selectedTabletOrder.unique_code > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--primary)' }}>
                              <span style={{ fontSize: '0.8rem' }}>Kode Unik Transfer</span>
                              <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                                +Rp {selectedTabletOrder.unique_code}
                              </span>
                            </div>
                          )}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.3rem', paddingTop: '0.4rem', borderTop: '1px solid var(--border-light, #334155)' }}>
                            <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>Total Tagihan</strong>
                            <strong style={{ fontSize: '1.08rem', color: 'var(--primary)', fontWeight: 900 }}>
                              {selectedTabletOrder.final_amount === 0 ? 'Rp 0 (Gratis Kupon)' : `Rp ${Number(selectedTabletOrder.final_amount || 0).toLocaleString('id-ID')}`}
                            </strong>
                          </div>
                        </div>

                        {/* CONTEXTUAL BLOCK: PAYMENT METHOD */}
                        {(() => {
                          const mode = selectedTabletOrder.payment_mode || (selectedTabletOrder.final_amount === 0 ? 'coupon_free' : 'gateway_aulaa');
                          const isGateway = mode === 'gateway_aulaa';
                          const isCoupon = mode === 'coupon_free' || selectedTabletOrder.final_amount === 0;
                          const isManual = !isGateway && !isCoupon;

                          const st = selectedTabletOrder.payment_status || selectedTabletOrder.status;
                          const isPending = st === 'pending';

                          if (isGateway) {
                            return (
                              <div style={{
                                padding: '1rem',
                                borderRadius: '0.75rem',
                                background: 'rgba(14, 165, 233, 0.04)',
                                border: '1px solid rgba(14, 165, 233, 0.25)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.75rem'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  <Zap size={18} color={sem.sky} />
                                  <strong style={{ fontSize: '0.86rem', color: sem.sky }}>
                                    Metode Pembayaran: Gateway Aulaa.co (Otomatis &amp; Real-time)
                                  </strong>
                                </div>

                                {selectedTabletOrder.gateway_reference && (
                                  <div style={{
                                    padding: '0.65rem 0.85rem',
                                    borderRadius: '0.5rem',
                                    background: sem.insetSurface,
                                    border: '1px solid var(--border-light)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '0.5rem'
                                  }}>
                                    <div>
                                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>ID Transaksi Gateway</div>
                                      <div style={{ fontSize: '0.82rem', color: 'var(--text-primary)', fontFamily: 'monospace', fontWeight: 700 }}>
                                        {selectedTabletOrder.gateway_reference}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        navigator.clipboard.writeText(selectedTabletOrder.gateway_reference);
                                        setCopiedTabletRefToast(true);
                                        setTimeout(() => setCopiedTabletRefToast(false), 2000);
                                      }}
                                      style={{
                                        minHeight: '44px',
                                        padding: '0.4rem 0.85rem',
                                        borderRadius: '0.45rem',
                                        border: '1px solid var(--border-light)',
                                        background: 'var(--bg-card)',
                                        color: copiedTabletRefToast ? sem.emerald : 'var(--text-primary)',
                                        fontSize: '0.76rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.35rem'
                                      }}
                                    >
                                      {copiedTabletRefToast ? <Check size={13} /> : <Copy size={13} />}
                                      <span>{copiedTabletRefToast ? 'Tersalin' : 'Salin Ref'}</span>
                                    </button>
                                  </div>
                                )}

                                {isPending && isGatewayOrderSessionMissing(selectedTabletOrder) && (
                                  <UninitializedGatewayOrderNotice
                                    orderNumber={selectedTabletOrder.order_number}
                                    cancelling={cancellingPendingOrderId === selectedTabletOrder.id}
                                    onCancelOrder={() => handleCancelPendingOrder(selectedTabletOrder.id)}
                                    manualFallbackAvailable={resolveEnabledPaymentFamilies(tabletPlatformSettings).manualEnabled}
                                    compact
                                  />
                                )}

                                {tabletSyncFeedback && String(tabletSyncFeedback.orderId) === String(selectedTabletOrder.id) && (
                                  <GatewaySyncFeedbackBanner
                                    feedback={tabletSyncFeedback}
                                    onDismiss={() => setTabletSyncFeedback(null)}
                                  />
                                )}

                                {isPending && (
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                                    {selectedTabletOrder.gateway_payment_link && (
                                      <a
                                        href={selectedTabletOrder.gateway_payment_link}
                                        target="_blank"
                                        rel="noreferrer"
                                        style={{
                                          flex: 1,
                                          minHeight: '44px',
                                          padding: '0.65rem 1rem',
                                          borderRadius: '0.6rem',
                                          background: 'var(--primary)',
                                          color: 'var(--on-primary, #ffffff)',
                                          fontWeight: 800,
                                          fontSize: '0.84rem',
                                          textAlign: 'center',
                                          textDecoration: 'none',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          gap: '0.45rem',
                                          boxShadow: '0 4px 12px var(--primary-glow)'
                                        }}
                                      >
                                        <ExternalLink size={16} />
                                        <span>Lanjutkan Pembayaran di Aulaa.co</span>
                                      </a>
                                    )}
                                    <button
                                      type="button"
                                      disabled={syncingOrderId === selectedTabletOrder.id}
                                      onClick={() => handleSyncOrder(selectedTabletOrder.id)}
                                      style={{
                                        minHeight: '44px',
                                        padding: '0.6rem 1rem',
                                        borderRadius: '0.6rem',
                                        background: 'var(--bg-card)',
                                        border: '1px solid var(--border-light)',
                                        color: 'var(--text-primary)',
                                        fontSize: '0.82rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '0.4rem'
                                      }}
                                    >
                                      <RefreshCw size={15} className={syncingOrderId === selectedTabletOrder.id ? 'animate-spin' : ''} />
                                      <span>{syncingOrderId === selectedTabletOrder.id ? 'Menyinkronkan...' : 'Sinkronkan Status Gateway'}</span>
                                    </button>
                                    {!isGatewayOrderSessionMissing(selectedTabletOrder) && (
                                      <button
                                        type="button"
                                        disabled={cancellingPendingOrderId === selectedTabletOrder.id}
                                        onClick={() => handleCancelPendingOrder(selectedTabletOrder.id)}
                                        style={{
                                          minHeight: '44px',
                                          padding: '0.6rem 1rem',
                                          borderRadius: '0.6rem',
                                          background: sem.redBg,
                                          border: `1px solid ${sem.redBorder}`,
                                          color: sem.red,
                                          fontSize: '0.8rem',
                                          fontWeight: 700,
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          gap: '0.4rem'
                                        }}
                                      >
                                        <XCircle size={15} />
                                        <span>{cancellingPendingOrderId === selectedTabletOrder.id ? 'Membatalkan...' : 'Batalkan Tagihan'}</span>
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          }

                          if (isManual) {
                            const isBank = selectedTabletOrder.payment_method === 'bank';
                            const resolvedProof = resolveProofImageUrl(selectedTabletOrder, token);

                            return (
                              <div style={{
                                padding: '1rem',
                                borderRadius: '0.75rem',
                                background: 'rgba(16, 185, 129, 0.04)',
                                border: '1px solid rgba(16, 185, 129, 0.2)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.75rem'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  {isBank ? <Building2 size={18} color="var(--primary)" /> : <QrCode size={18} color="var(--primary)" />}
                                  <strong style={{ fontSize: '0.86rem', color: 'var(--primary)' }}>
                                    Metode Pembayaran: {isBank ? 'Transfer Bank' : 'Manual QRIS'} (Verifikasi Tim Catavor)
                                  </strong>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.8rem' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <span style={{ color: 'var(--text-muted)' }}>Nama Pengirim / Pemilik Rekening:</span>
                                    <strong style={{ color: 'var(--text-primary)' }}>
                                      {selectedTabletOrder.sender_account_name || '-'}
                                    </strong>
                                  </div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <span style={{ color: 'var(--text-muted)' }}>No. WhatsApp / HP:</span>
                                    <span style={{ color: 'var(--text-primary)' }}>
                                      {selectedTabletOrder.sender_phone || '-'}
                                    </span>
                                  </div>
                                </div>

                                {/* PROOF THUMBNAIL */}
                                <div>
                                  <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.45rem' }}>
                                    Foto Bukti Pembayaran:
                                  </span>
                                  {resolvedProof ? (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                                      <div
                                        onClick={() => handleOpenTabletProof(resolvedProof, selectedTabletOrder)}
                                        style={{
                                          width: '84px',
                                          height: '84px',
                                          borderRadius: '0.5rem',
                                          overflow: 'hidden',
                                          border: '1px solid var(--border-light, #334155)',
                                          cursor: 'pointer',
                                          backgroundColor: '#000000',
                                          position: 'relative'
                                        }}
                                      >
                                        <AuthenticatedProofImage
                                          src={resolvedProof}
                                          alt="Bukti Transfer"
                                          apiToken={token}
                                          storeSlug={storeSlug}
                                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                        />
                                      </div>
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                                        <span style={{ fontSize: '0.8rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                                          Foto Bukti Transfer
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => handleOpenTabletProof(resolvedProof, selectedTabletOrder)}
                                          style={{
                                            minHeight: '44px',
                                            padding: '0.45rem 0.9rem',
                                            borderRadius: '0.45rem',
                                            background: sem.subtleSurface,
                                            border: '1px solid var(--border-light)',
                                            color: 'var(--text-primary)',
                                            fontSize: '0.78rem',
                                            fontWeight: 700,
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.35rem'
                                          }}
                                        >
                                          <Eye size={14} />
                                          <span>Perbesar Foto Bukti</span>
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div style={{
                                      padding: '0.7rem',
                                      borderRadius: '0.5rem',
                                      background: sem.amberBg,
                                      border: `1px dashed ${sem.amberBorder}`,
                                      color: sem.amber,
                                      fontSize: '0.76rem'
                                    }}>
                                      Belum ada foto bukti pembayaran yang diunggah.
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          }

                          if (isCoupon) {
                            return (
                              <div style={{
                                padding: '1rem',
                                borderRadius: '0.75rem',
                                background: sem.emeraldBg,
                                border: `1px solid ${sem.emeraldBorder}`,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.65rem'
                              }}>
                                <CheckCircle2 size={18} color={sem.emerald} />
                                <div>
                                  <div style={{ fontSize: '0.86rem', fontWeight: 800, color: sem.emerald }}>
                                    Aktivasi Bebas Biaya (Kupon 100% / Gratis)
                                  </div>
                                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                                    Paket langganan aktif tanpa tagihan tunai. Kupon: <strong>{selectedTabletOrder.coupon_code || 'BEBAS BIAYA'}</strong>
                                  </div>
                                </div>
                              </div>
                            );
                          }

                          return null;
                        })()}

                        {/* STATUS CALLOUTS */}
                        {(() => {
                          const st = selectedTabletOrder.payment_status || selectedTabletOrder.status;
                          if (st === 'pending_verification') {
                            return (
                              <div style={{
                                padding: '0.75rem 1rem',
                                borderRadius: '0.5rem',
                                background: sem.blueBg,
                                border: `1px solid ${sem.blueBorder}`,
                                color: sem.blue,
                                fontSize: '0.78rem',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.45rem'
                              }}>
                                <Clock size={16} />
                                <span>Bukti transfer sedang dalam antrean verifikasi staf keuangan Catavor (1x24 jam kerja).</span>
                              </div>
                            );
                          }
                          if (st === 'rejected') {
                            return (
                              <div style={{
                                padding: '0.75rem 1rem',
                                borderRadius: '0.5rem',
                                background: sem.redBg,
                                border: `1px solid ${sem.redBorder}`,
                                color: sem.red,
                                fontSize: '0.78rem',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.2rem'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 800 }}>
                                  <XCircle size={16} />
                                  <span>Pembayaran Ditolak Verifikator</span>
                                </div>
                                <div style={{ fontSize: '0.74rem' }}>
                                  Alasan: <strong>{selectedTabletOrder.rejection_reason || 'Bukti transfer tidak valid atau dana belum terverifikasi di mutasi.'}</strong>
                                </div>
                              </div>
                            );
                          }
                          if (st === 'paid') {
                            return (
                              <div style={{
                                padding: '0.75rem 1rem',
                                borderRadius: '0.5rem',
                                background: sem.emeraldBg,
                                border: `1px solid ${sem.emeraldBorder}`,
                                color: sem.emerald,
                                fontSize: '0.78rem',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.45rem'
                              }}>
                                <CheckCircle2 size={16} />
                                <span>Pembayaran telah lunas dan paket langganan telah aktif.</span>
                              </div>
                            );
                          }
                          return null;
                        })()}
                      </>
                    )}
                  </div>

                  {/* MODAL FOOTER */}
                  <div style={{
                    padding: '0.9rem 1.4rem',
                    borderTop: '1px solid var(--border-light)',
                    backgroundColor: 'var(--bg-deep)',
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: '0.75rem'
                  }}>
                    <button
                      type="button"
                      onClick={handleCloseTabletOrder}
                      style={{
                        minHeight: '44px',
                        padding: '0.55rem 1.75rem',
                        borderRadius: '0.55rem',
                        background: '#ffffff',
                        border: '1px solid #cbd5e1',
                        color: '#0f172a',
                        fontSize: '0.86rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      Tutup
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* PROOF LIGHTBOX (TABLET NATIVE ZOOM & PAN) */}
            {previewTabletProofImg && createPortal(
              <ProofLightbox
                imageUrl={previewTabletProofImg}
                onClose={handleCloseTabletProof}
                isMobile={false}
              />,
              document.body
            )}
            </div>
          </div>
        )
  );
};

export default TabletMerchantSubscriptionView;
