import React from 'react';
import { AlertTriangle, ArrowRight, Clock, CreditCard, FileCheck2 } from 'lucide-react';
import { isGatewayOrderSessionMissing } from './checkoutPaymentUtils';

export interface PendingOrderSummary {
  id: number;
  order_number: string;
  plan_code: string;
  plan_name?: string;
  final_amount: number;
  unique_code?: number;
  payment_method?: string;
  payment_mode?: string;
  gateway_provider?: string;
  gateway_reference?: string;
  gateway_payment_link?: string;
  payment_status: string;
  created_at?: string;
  expires_at?: string;
}

export interface PendingPaymentBannerProps {
  pendingOrder?: PendingOrderSummary | null;
  currentPlanCode?: string;
  device: 'desktop' | 'tablet' | 'mobile';
  compact?: boolean;
  manualFallbackAvailable?: boolean;
  onOpenSubscription: () => void;
}

function formatRupiah(amount: number): string {
  const rounded = Math.round(Number(amount) || 0);
  return `Rp ${rounded.toLocaleString('id-ID')}`;
}

function resolvePlanLabel(planCode?: string, planName?: string): string {
  if (planName && planName.trim()) return planName.trim();
  const clean = String(planCode || '').toLowerCase().trim();
  if (clean === 'pro_business') return 'Pro Bisnis';
  if (clean === 'pro_starter' || clean === 'pro') return 'Pro Starter';
  return 'Paket Berbayar';
}

export const PendingPaymentBanner: React.FC<PendingPaymentBannerProps> = ({
  pendingOrder,
  currentPlanCode = 'free',
  device,
  compact = false,
  manualFallbackAvailable = false,
  onOpenSubscription,
}) => {
  if (!pendingOrder) return null;

  const status = String(pendingOrder.payment_status || '').toLowerCase().trim();
  if (status !== 'pending' && status !== 'pending_verification') {
    return null;
  }

  const isVerifying = status === 'pending_verification';
  const isGatewayBroken = isGatewayOrderSessionMissing(pendingOrder);
  const targetPlanLabel = resolvePlanLabel(pendingOrder.plan_code, pendingOrder.plan_name);
  const isCurrentlyFree = String(currentPlanCode || 'free').toLowerCase().trim() === 'free';
  const isStacked = device === 'mobile' || Boolean(compact);
  const touchMinH = device === 'desktop' ? '38px' : '44px';

  const accentColor = isGatewayBroken ? '#dc2626' : isVerifying ? '#d97706' : '#2563eb';
  const accentBg = isGatewayBroken
    ? 'rgba(239, 68, 68, 0.14)'
    : isVerifying
      ? 'rgba(245, 158, 11, 0.14)'
      : 'rgba(37, 99, 235, 0.12)';
  const accentBorder = isGatewayBroken
    ? 'rgba(239, 68, 68, 0.38)'
    : isVerifying
      ? 'rgba(245, 158, 11, 0.35)'
      : 'rgba(37, 99, 235, 0.32)';

  const title = isGatewayBroken
    ? `Sesi Pembayaran Paket ${targetPlanLabel} Belum Terbentuk`
    : isVerifying
      ? `Pembayaran Paket ${targetPlanLabel} Sedang Diverifikasi`
      : `Menunggu Pembayaran Paket ${targetPlanLabel}`;

  const description = isGatewayBroken
    ? manualFallbackAvailable
      ? `Tautan pembayaran gerbang otomatis untuk invoice ${pendingOrder.order_number} gagal diterbitkan karena kendala saluran. Saldo Anda belum terpotong; buka menu Langganan untuk membatalkan tagihan ini lalu gunakan metode Pembayaran Manual yang tersedia.`
      : `Tautan pembayaran gerbang otomatis untuk invoice ${pendingOrder.order_number} gagal diterbitkan karena kendala saluran. Saldo Anda belum terpotong; buka menu Langganan untuk membatalkan tagihan ini sebelum mengajukan ulang.`
    : isVerifying
      ? isCurrentlyFree
        ? `Invoice ${pendingOrder.order_number} (${formatRupiah(pendingOrder.final_amount)}) telah kami terima dan sedang ditinjau Tim Finance (est. 1x24 jam). Selama verifikasi berjalan, katalog aktif sementara pada paket Gratis Terbatas dan otomatis beralih setelah disetujui.`
        : `Bukti pembayaran invoice ${pendingOrder.order_number} (${formatRupiah(pendingOrder.final_amount)}) sedang ditinjau Tim Finance (est. 1x24 jam). Paket saat ini tetap aktif normal selama proses konfirmasi.`
      : isCurrentlyFree
        ? `Invoice ${pendingOrder.order_number} sebesar ${formatRupiah(pendingOrder.final_amount)} masih menunggu penyelesaian pembayaran. Selesaikan transaksi agar paket ${targetPlanLabel} segera aktif di katalog Anda.`
        : `Invoice perpanjangan/upgrade ${pendingOrder.order_number} sebesar ${formatRupiah(pendingOrder.final_amount)} masih menunggu penyelesaian pembayaran.`;

  const statusBadgeText = isGatewayBroken
    ? 'Sesi Gateway Gagal'
    : isVerifying
      ? 'Dalam Verifikasi'
      : 'Belum Dibayar';
  const ctaText = isGatewayBroken
    ? manualFallbackAvailable
      ? 'Batalkan & Beralih ke Manual'
      : 'Batalkan Tagihan Gagal'
    : isVerifying
      ? 'Lihat Status Tagihan'
      : 'Selesaikan Pembayaran';

  if (isStacked) {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="pending-payment-banner"
        style={{
          padding: '0.85rem 0.95rem',
          borderRadius: '0.85rem',
          background: 'var(--card-bg-gradient, var(--bg-card, #ffffff))',
          border: `1px solid ${accentBorder}`,
          borderLeft: `4px solid ${accentColor}`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          gap: '0.65rem',
          marginBottom: device === 'mobile' ? '0.25rem' : '0',
          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.06)',
          boxSizing: 'border-box',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem', flex: 'none', minWidth: 0 }}>
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '9px',
              backgroundColor: accentBg,
              border: `1px solid ${accentBorder}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: accentColor,
              flexShrink: 0,
              marginTop: '0.05rem',
            }}
          >
            {isGatewayBroken ? <AlertTriangle size={18} /> : isVerifying ? <FileCheck2 size={18} /> : <Clock size={18} />}
          </div>

          <div style={{ minWidth: 0, flex: 1 }}>
            <strong style={{ display: 'block', color: 'var(--text-primary, #0f172a)', fontSize: '0.86rem', fontWeight: 800, lineHeight: 1.3 }}>
              {title}
            </strong>
            <div style={{ marginTop: '0.28rem' }}>
              <span
                style={{
                  display: 'inline-block',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  padding: '0.15rem 0.5rem',
                  borderRadius: '999px',
                  backgroundColor: accentBg,
                  color: accentColor,
                  border: `1px solid ${accentBorder}`,
                  whiteSpace: 'nowrap',
                }}
              >
                {statusBadgeText}
              </span>
            </div>
          </div>
        </div>

        <p style={{ margin: 0, flex: 'none', color: 'var(--text-secondary, #475569)', fontSize: '0.77rem', lineHeight: 1.48, overflowWrap: 'anywhere' }}>
          {description}
        </p>

        <button
          type="button"
          onClick={onOpenSubscription}
          className="btn-secondary"
          style={{
            flex: 'none',
            minHeight: touchMinH,
            width: '100%',
            padding: '0.55rem 0.95rem',
            borderRadius: '0.65rem',
            fontSize: '0.8rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.45rem',
            borderColor: accentBorder,
            color: 'var(--text-primary, #0f172a)',
            boxSizing: 'border-box',
          }}
        >
          <CreditCard size={15} />
          <span>{ctaText}</span>
          <ArrowRight size={14} />
        </button>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="pending-payment-banner"
      style={{
        padding: '0.95rem 1.2rem',
        borderRadius: '0.95rem',
        background: 'var(--card-bg-gradient, var(--bg-card, #ffffff))',
        border: `1px solid ${accentBorder}`,
        borderLeft: `4px solid ${accentColor}`,
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.85rem 1.15rem',
        marginBottom: device === 'desktop' ? '1rem' : '0',
        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.06)',
        boxSizing: 'border-box',
        flexShrink: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.8rem', flex: '1 1 320px', minWidth: 0 }}>
        <div
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            backgroundColor: accentBg,
            border: `1px solid ${accentBorder}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: accentColor,
            flexShrink: 0,
            marginTop: '0.1rem',
          }}
        >
          {isGatewayBroken ? <AlertTriangle size={20} /> : isVerifying ? <FileCheck2 size={20} /> : <Clock size={20} />}
        </div>

        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
            <strong style={{ color: 'var(--text-primary, #0f172a)', fontSize: '0.94rem', fontWeight: 800, lineHeight: 1.3 }}>
              {title}
            </strong>
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                padding: '0.15rem 0.5rem',
                borderRadius: '999px',
                backgroundColor: accentBg,
                color: accentColor,
                border: `1px solid ${accentBorder}`,
                whiteSpace: 'nowrap',
              }}
            >
              {statusBadgeText}
            </span>
          </div>

          <p style={{ margin: 0, color: 'var(--text-secondary, #475569)', fontSize: '0.8rem', lineHeight: 1.48 }}>
            {description}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenSubscription}
        className="btn-secondary"
        style={{
          minHeight: touchMinH,
          width: 'auto',
          padding: '0.55rem 1.05rem',
          borderRadius: '0.65rem',
          fontSize: '0.82rem',
          fontWeight: 700,
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.45rem',
          flexShrink: 0,
          borderColor: accentBorder,
          color: 'var(--text-primary, #0f172a)',
        }}
      >
        <CreditCard size={15} />
        <span>{ctaText}</span>
        <ArrowRight size={14} />
      </button>
    </div>
  );
};
