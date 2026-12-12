import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  Info,
  Layers,
  Loader2,
  Lock,
  RefreshCw,
  ServerCrash,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { describeAulaaChannelLabel } from './checkoutPaymentUtils';
import { resolvePaymentUiPalette } from './paymentUiPalette';

export type GatewayFlowPhase = 'idle' | 'connecting' | 'redirecting' | 'disrupted';

export interface GatewayDisruptionState {
  code?: string;
  channel?: string;
  title?: string;
  message: string;
  manualFallbackAvailable: boolean;
  timestampLabel?: string;
}

export interface GatewayProcessingStepperCardProps {
  phase: 'connecting' | 'redirecting';
  channel?: string;
  planName?: string;
  amountRupiah?: number;
  redirectUrl?: string | null;
  isDark?: boolean;
  compact?: boolean;
}

export const GatewayProcessingStepperCard: React.FC<GatewayProcessingStepperCardProps> = ({
  phase,
  channel,
  planName,
  amountRupiah,
  redirectUrl,
  isDark,
  compact = false,
}) => {
  const palette = resolvePaymentUiPalette(isDark);
  const channelLabel = describeAulaaChannelLabel(channel);

  const steps = [
    {
      id: 'validate',
      label: 'Memvalidasi rincian paket dan tagihan',
      done: true,
      active: false,
    },
    {
      id: 'connect',
      label: `Menghubungi gerbang pembayaran Aulaa (${channelLabel})`,
      done: phase === 'redirecting',
      active: phase === 'connecting',
    },
    {
      id: 'handoff',
      label: 'Menyiapkan halaman instruksi pembayaran tujuan',
      done: false,
      active: phase === 'redirecting',
    },
  ];

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        padding: compact ? '0.95rem' : '1.25rem',
        borderRadius: '0.85rem',
        border: isDark ? '1px solid rgba(56, 189, 248, 0.35)' : '1px solid rgba(2, 132, 199, 0.3)',
        backgroundColor: isDark ? 'rgba(15, 23, 42, 0.92)' : '#f8fafc',
        boxShadow: isDark ? '0 10px 28px rgba(0,0,0,0.35)' : '0 8px 24px rgba(15, 23, 42, 0.08)',
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? '0.75rem' : '0.9rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <div
            style={{
              width: compact ? '34px' : '38px',
              height: compact ? '34px' : '38px',
              borderRadius: '0.65rem',
              backgroundColor: isDark ? 'rgba(14, 165, 233, 0.16)' : '#e0f2fe',
              color: isDark ? '#38bdf8' : '#0284c7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Lock size={compact ? 17 : 19} strokeWidth={1.75} />
          </div>
          <div>
            <div style={{ fontSize: compact ? '0.84rem' : '0.92rem', fontWeight: 800, color: palette.textPrimary }}>
              {phase === 'redirecting' ? 'Tautan Pembayaran Siap' : 'Memproses Sesi Pembayaran Aman'}
            </div>
            <div style={{ fontSize: compact ? '0.72rem' : '0.76rem', color: palette.textSecondary, marginTop: '0.1rem' }}>
              {planName ? `${planName} • ` : ''}
              {typeof amountRupiah === 'number' && amountRupiah > 0
                ? `Rp ${Math.round(amountRupiah).toLocaleString('id-ID')} • `
                : ''}
              {channelLabel}
            </div>
          </div>
        </div>
        <span
          style={{
            fontSize: '0.68rem',
            fontWeight: 700,
            padding: '0.2rem 0.55rem',
            borderRadius: '9999px',
            backgroundColor: isDark ? 'rgba(16, 185, 129, 0.14)' : '#dcfce7',
            color: isDark ? '#6ee7b7' : '#15803d',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
          }}
        >
          <ShieldCheck size={12} strokeWidth={1.75} />
          <span>Koneksi Terenkripsi</span>
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {steps.map((step) => (
          <div
            key={step.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.55rem',
              padding: '0.45rem 0.65rem',
              borderRadius: '0.55rem',
              backgroundColor: step.active
                ? (isDark ? 'rgba(56, 189, 248, 0.1)' : '#e0f2fe')
                : 'transparent',
              color: step.done
                ? (isDark ? '#6ee7b7' : '#047857')
                : step.active
                  ? palette.textPrimary
                  : palette.textSecondary,
              fontSize: compact ? '0.75rem' : '0.8rem',
              fontWeight: step.active || step.done ? 700 : 500,
            }}
          >
            {step.done ? (
              <CheckCircle2 size={15} strokeWidth={1.75} color="#10b981" style={{ flexShrink: 0 }} />
            ) : step.active ? (
              <Loader2 size={15} strokeWidth={2} color={isDark ? '#38bdf8' : '#0284c7'} className="animate-spin" style={{ flexShrink: 0 }} />
            ) : (
              <div
                style={{
                  width: '15px',
                  height: '15px',
                  borderRadius: '9999px',
                  border: `1.5px solid ${palette.border}`,
                  flexShrink: 0,
                }}
              />
            )}
            <span>{step.label}</span>
          </div>
        ))}
      </div>

      {phase === 'redirecting' && redirectUrl && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.65rem',
            paddingTop: '0.55rem',
            borderTop: `1px solid ${palette.border}`,
          }}
        >
          <span style={{ fontSize: '0.74rem', color: palette.textSecondary }}>
            Mengalihkan otomatis ke halaman tujuan pembayaran Aulaa...
          </span>
          <a
            href={redirectUrl}
            style={{
              minHeight: '44px',
              padding: '0.5rem 0.95rem',
              borderRadius: '0.6rem',
              backgroundColor: '#0284c7',
              color: '#ffffff',
              fontSize: '0.78rem',
              fontWeight: 700,
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <ExternalLink size={14} strokeWidth={1.75} />
            <span>Buka Halaman Pembayaran Aulaa</span>
          </a>
        </div>
      )}
    </div>
  );
};

export interface GatewayDisruptionPanelProps {
  disruption: GatewayDisruptionState;
  onSwitchToManual?: () => void;
  onRetryGateway?: () => void;
  onContinueFreePlan?: () => void;
  onDismiss?: () => void;
  retrying?: boolean;
  isDark?: boolean;
  compact?: boolean;
}

export const GatewayDisruptionPanel: React.FC<GatewayDisruptionPanelProps> = ({
  disruption,
  onSwitchToManual,
  onRetryGateway,
  onContinueFreePlan,
  onDismiss,
  retrying = false,
  isDark,
  compact = false,
}) => {
  const palette = resolvePaymentUiPalette(isDark);
  const channelLabel = describeAulaaChannelLabel(disruption.channel);

  return (
    <div
      role="alert"
      aria-live="assertive"
      style={{
        padding: compact ? '0.95rem' : '1.2rem',
        borderRadius: '0.85rem',
        border: isDark ? '1.5px solid rgba(245, 158, 11, 0.48)' : '1.5px solid rgba(217, 119, 6, 0.42)',
        backgroundColor: isDark ? 'rgba(30, 27, 20, 0.92)' : '#fffbeb',
        boxShadow: isDark ? '0 10px 28px rgba(0,0,0,0.35)' : '0 8px 22px rgba(217, 119, 6, 0.1)',
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? '0.7rem' : '0.85rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.7rem' }}>
        <div
          style={{
            width: compact ? '34px' : '38px',
            height: compact ? '34px' : '38px',
            borderRadius: '0.65rem',
            backgroundColor: isDark ? 'rgba(245, 158, 11, 0.18)' : '#fef3c7',
            border: isDark ? '1px solid rgba(245, 158, 11, 0.35)' : '1px solid rgba(217, 119, 6, 0.25)',
            color: isDark ? '#fbbf24' : '#b45309',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <ServerCrash size={compact ? 18 : 20} strokeWidth={1.75} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
            <h4
              style={{
                margin: 0,
                fontSize: compact ? '0.84rem' : '0.92rem',
                fontWeight: 800,
                color: isDark ? '#fef3c7' : '#78350f',
              }}
            >
              {disruption.title || 'Saluran Pembayaran Otomatis Sedang Tidak Tersedia'}
            </h4>
            <span
              style={{
                fontSize: '0.66rem',
                fontWeight: 700,
                padding: '0.18rem 0.5rem',
                borderRadius: '9999px',
                backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : '#dcfce7',
                color: isDark ? '#6ee7b7' : '#15803d',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.28rem',
              }}
            >
              <ShieldCheck size={11} strokeWidth={2} />
              <span>Belum Ditagih (Aman)</span>
            </span>
          </div>
          <p
            style={{
              margin: '0.35rem 0 0',
              fontSize: compact ? '0.75rem' : '0.81rem',
              lineHeight: 1.5,
              color: isDark ? '#fde68a' : '#92400e',
            }}
          >
            {disruption.message}
          </p>
          <div
            style={{
              marginTop: '0.45rem',
              fontSize: '0.7rem',
              color: isDark ? 'rgba(253, 230, 138, 0.78)' : '#a16207',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.55rem 1rem',
            }}
          >
            <span>Kanal dipilih: <strong>Aulaa — {channelLabel}</strong></span>
            <span>Status: <strong>Sesi pembayaran tidak diterbitkan (saldo tidak terpotong)</strong></span>
          </div>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.55rem',
          paddingTop: '0.55rem',
          borderTop: isDark ? '1px solid rgba(245, 158, 11, 0.22)' : '1px solid rgba(217, 119, 6, 0.2)',
        }}
      >
        {disruption.manualFallbackAvailable && onSwitchToManual && (
          <button
            type="button"
            onClick={onSwitchToManual}
            style={{
              minHeight: '44px',
              padding: '0.55rem 1rem',
              borderRadius: '0.6rem',
              border: 'none',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              fontSize: compact ? '0.76rem' : '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              flex: compact ? '1 1 100%' : '0 1 auto',
            }}
          >
            <span>Gunakan Pembayaran Manual yang Tersedia</span>
            <ArrowRight size={15} strokeWidth={1.75} />
          </button>
        )}

        {onRetryGateway && (
          <button
            type="button"
            disabled={retrying}
            onClick={onRetryGateway}
            style={{
              minHeight: '44px',
              padding: '0.55rem 0.95rem',
              borderRadius: '0.6rem',
              border: `1px solid ${palette.border}`,
              backgroundColor: palette.surface,
              color: palette.textPrimary,
              fontSize: compact ? '0.75rem' : '0.8rem',
              fontWeight: 700,
              cursor: retrying ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              flex: compact ? '1 1 auto' : '0 1 auto',
            }}
          >
            <RefreshCw size={14} strokeWidth={1.75} className={retrying ? 'animate-spin' : ''} />
            <span>{retrying ? 'Mencoba ulang...' : 'Coba Hubungi Gateway Lagi'}</span>
          </button>
        )}

        {onContinueFreePlan && (
          <button
            type="button"
            onClick={onContinueFreePlan}
            style={{
              minHeight: '44px',
              padding: '0.55rem 0.95rem',
              borderRadius: '0.6rem',
              border: isDark ? '1px solid rgba(148, 163, 184, 0.3)' : '1px solid #cbd5e1',
              backgroundColor: 'transparent',
              color: palette.textPrimary,
              fontSize: compact ? '0.75rem' : '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.35rem',
              flex: compact ? '1 1 100%' : '0 1 auto',
            }}
          >
            <span>Lanjut Daftar Paket Gratis Dulu</span>
          </button>
        )}

        {onDismiss && !onSwitchToManual && !onContinueFreePlan && (
          <button
            type="button"
            onClick={onDismiss}
            style={{
              minHeight: '44px',
              padding: '0.55rem 0.9rem',
              borderRadius: '0.6rem',
              border: `1px solid ${palette.border}`,
              backgroundColor: 'transparent',
              color: palette.textSecondary,
              fontSize: '0.78rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Tutup Pemberitahuan
          </button>
        )}
      </div>
    </div>
  );
};

export interface GatewaySyncFeedback {
  orderId: number | string;
  tone: 'success' | 'warning' | 'error' | 'info';
  title: string;
  message: string;
  paymentUrl?: string;
}

function useGatewayMobileSheetDrag(isActive: boolean, onClose: () => void) {
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [prevActive, setPrevActive] = useState(isActive);
  const startYRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  if (prevActive !== isActive) {
    setPrevActive(isActive);
    if (!isActive) {
      setDragY(0);
      setIsDragging(false);
      setIsClosing(false);
    }
  }

  useEffect(() => {
    if (!isActive) {
      startYRef.current = null;
    }
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [isActive]);

  const dismiss = useCallback(() => {
    if (!isActive) {
      onClose();
      return;
    }
    if (isClosing) return;
    setIsDragging(false);
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setIsClosing(false);
      setDragY(0);
      onClose();
    }, 240);
  }, [isActive, isClosing, onClose]);

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    if (!isActive || isClosing) return;
    startYRef.current = e.touches[0].clientY;
    setIsDragging(true);
  }, [isActive, isClosing]);

  const onTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isActive || !isDragging || startYRef.current === null) return;
    const delta = e.touches[0].clientY - startYRef.current;
    setDragY(delta < 0 ? Math.max(-24, delta * 0.18) : delta);
  }, [isActive, isDragging]);

  const onTouchEnd = useCallback(() => {
    if (!isActive || !isDragging) return;
    setIsDragging(false);
    startYRef.current = null;
    if (dragY >= 70) {
      dismiss();
    } else {
      setDragY(0);
    }
  }, [dismiss, dragY, isActive, isDragging]);

  const sheetMotionStyle: React.CSSProperties = isActive
    ? {
        transform: isClosing ? 'translateY(105%)' : `translateY(${dragY}px)`,
        transition: isDragging
          ? 'none'
          : isClosing
            ? 'transform 0.24s cubic-bezier(0.16, 1, 0.3, 1)'
            : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
      }
    : {};

  return {
    dismiss,
    dragHandlers: { onTouchStart, onTouchMove, onTouchEnd },
    sheetMotionStyle,
  };
}

export const GatewaySyncFeedbackBanner: React.FC<{
  feedback: GatewaySyncFeedback;
  onDismiss?: () => void;
  isDark?: boolean;
}> = ({ feedback, onDismiss, isDark }) => {
  const toneStyles = {
    success: {
      bg: isDark ? 'rgba(16, 185, 129, 0.14)' : '#ecfdf5',
      border: isDark ? 'rgba(16, 185, 129, 0.4)' : '#6ee7b7',
      color: isDark ? '#6ee7b7' : '#065f46',
      Icon: CheckCircle2,
    },
    warning: {
      bg: isDark ? 'rgba(245, 158, 11, 0.14)' : '#fffbeb',
      border: isDark ? 'rgba(245, 158, 11, 0.42)' : '#fcd34d',
      color: isDark ? '#fde68a' : '#92400e',
      Icon: AlertTriangle,
    },
    error: {
      bg: isDark ? 'rgba(239, 68, 68, 0.14)' : '#fef2f2',
      border: isDark ? 'rgba(239, 68, 68, 0.4)' : '#fca5a5',
      color: isDark ? '#fecaca' : '#991b1b',
      Icon: XCircle,
    },
    info: {
      bg: isDark ? 'rgba(56, 189, 248, 0.14)' : '#f0f9ff',
      border: isDark ? 'rgba(56, 189, 248, 0.38)' : '#7dd3fc',
      color: isDark ? '#bae6fd' : '#075985',
      Icon: Info,
    },
  }[feedback.tone];

  const Icon = toneStyles.Icon;

  return (
    <div
      role="alert"
      aria-live="polite"
      style={{
        padding: '0.78rem 0.9rem',
        borderRadius: '0.65rem',
        backgroundColor: toneStyles.bg,
        border: `1px solid ${toneStyles.border}`,
        color: toneStyles.color,
        display: 'flex',
        flexDirection: 'column',
        gap: '0.45rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.55rem' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', flex: 1, minWidth: 0 }}>
          <Icon size={16} strokeWidth={1.75} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.79rem', fontWeight: 800 }}>{feedback.title}</div>
            <div style={{ fontSize: '0.75rem', lineHeight: 1.45, marginTop: '0.15rem', opacity: 0.95 }}>
              {feedback.message}
            </div>
          </div>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            style={{
              minHeight: '44px',
              minWidth: '44px',
              border: 'none',
              background: 'transparent',
              color: toneStyles.color,
              fontSize: '0.74rem',
              fontWeight: 700,
              cursor: 'pointer',
              padding: '0 0.55rem',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            Tutup
          </button>
        )}
      </div>
      {feedback.paymentUrl && (
        <div>
          <a
            href={feedback.paymentUrl}
            target="_blank"
            rel="noreferrer"
            style={{
              minHeight: '44px',
              padding: '0.45rem 0.9rem',
              borderRadius: '0.5rem',
              backgroundColor: '#0284c7',
              color: '#ffffff',
              fontSize: '0.76rem',
              fontWeight: 700,
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
            }}
          >
            <ExternalLink size={14} strokeWidth={1.75} />
            <span>Buka Halaman Pembayaran Aulaa</span>
          </a>
        </div>
      )}
    </div>
  );
};

export const UninitializedGatewayOrderNotice: React.FC<{
  orderNumber?: string;
  onCancelOrder?: () => void;
  cancelling?: boolean;
  isDark?: boolean;
  compact?: boolean;
  isAdminView?: boolean;
  manualFallbackAvailable?: boolean;
}> = ({
  orderNumber,
  onCancelOrder,
  cancelling = false,
  isDark,
  compact = false,
  isAdminView = false,
  manualFallbackAvailable = false,
}) => {
  return (
    <div
      role="alert"
      style={{
        padding: compact ? '0.75rem 0.85rem' : '0.85rem 1rem',
        borderRadius: '0.68rem',
        backgroundColor: isDark ? 'rgba(245, 158, 11, 0.12)' : '#fffbeb',
        border: isDark ? '1px solid rgba(245, 158, 11, 0.4)' : '1px solid rgba(217, 119, 6, 0.35)',
        color: isDark ? '#fde68a' : '#92400e',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.55rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem' }}>
        <AlertTriangle size={17} strokeWidth={1.75} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: compact ? '0.78rem' : '0.82rem', fontWeight: 800 }}>
            Sesi Pembayaran Gateway Aulaa Belum Terbentuk
          </div>
          <div style={{ fontSize: compact ? '0.72rem' : '0.76rem', lineHeight: 1.45, marginTop: '0.18rem' }}>
            {isAdminView
              ? `Tautan tujuan pembayaran untuk tagihan ${orderNumber || 'ini'} gagal diterbitkan ke Aulaa. Pelanggan belum menerima tujuan pembayaran dan tidak perlu dikonfirmasi lunas secara manual.`
              : manualFallbackAvailable
                ? `Tautan tujuan pembayaran pada gerbang otomatis gagal diterbitkan saat pengajuan${orderNumber ? ` (${orderNumber})` : ''}. Saldo Anda belum terpotong; silakan batalkan tagihan ini lalu gunakan metode Pembayaran Manual yang tersedia.`
                : `Tautan tujuan pembayaran pada gerbang otomatis gagal diterbitkan saat pengajuan${orderNumber ? ` (${orderNumber})` : ''}. Saldo Anda belum terpotong; silakan batalkan tagihan ini lalu coba ajukan kembali setelah saluran pulih.`}
          </div>
        </div>
      </div>
      {onCancelOrder && (
        <div>
          <button
            type="button"
            disabled={cancelling}
            onClick={onCancelOrder}
            style={{
              minHeight: '44px',
              padding: '0.5rem 0.95rem',
              borderRadius: '0.55rem',
              border: isDark ? '1px solid rgba(239, 68, 68, 0.45)' : '1px solid rgba(220, 38, 38, 0.35)',
              backgroundColor: isDark ? 'rgba(239, 68, 68, 0.16)' : '#fef2f2',
              color: isDark ? '#fca5a5' : '#b91c1c',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: cancelling ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <Trash2 size={14} strokeWidth={1.75} />
            <span>
              {cancelling
                ? 'Membatalkan Tagihan...'
                : manualFallbackAvailable
                  ? 'Batalkan & Beralih ke Pembayaran Manual'
                  : 'Batalkan Tagihan Gagal'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};

export interface GatewayActivationSuccessData {
  orderNumber: string;
  planCode?: string;
  planName: string;
  amountRupiah?: number;
  paymentChannelLabel?: string;
  validUntilLabel?: string;
  unlockedHighlights?: string[];
}

export interface GatewayActivationSuccessModalProps {
  data: GatewayActivationSuccessData | null;
  device: 'desktop' | 'tablet' | 'mobile';
  isDark?: boolean;
  onClose: () => void;
  onManageSubscription?: () => void;
}

export const GatewayActivationSuccessModal: React.FC<GatewayActivationSuccessModalProps> = ({
  data,
  device,
  isDark,
  onClose,
  onManageSubscription,
}) => {
  const palette = resolvePaymentUiPalette(isDark);
  const isMobile = device === 'mobile';
  const mobileDrag = useGatewayMobileSheetDrag(Boolean(data) && isMobile, onClose);

  useEffect(() => {
    if (!data) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        if (isMobile) mobileDrag.dismiss();
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [data, isMobile, mobileDrag, onClose]);

  if (!data) return null;

  const handleClose = isMobile ? mobileDrag.dismiss : onClose;
  const highlights =
    data.unlockedHighlights && data.unlockedHighlights.length > 0
      ? data.unlockedHighlights
      : data.planCode === 'pro_business'
        ? [
            'Kuota produk Tanpa Batas dengan 10 foto HD per item',
            'Optimasi foto WebP HD otomatis & etalase 100% bebas iklan sponsor',
            'Custom Domain pribadi, Lencana Terverifikasi, & Dukungan Prioritas VIP',
          ]
        : [
            'Kuota katalog paket Pro aktif dengan hingga 10 foto HD per item',
            'Optimasi foto WebP HD otomatis & etalase 100% bebas iklan sponsor',
            'Lencana Terverifikasi resmi & prioritas direktori pencarian',
          ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gateway-activation-success-title"
      data-testid="gateway-activation-success-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 999999,
        backgroundColor: 'rgba(15, 23, 42, 0.62)',
        backdropFilter: 'blur(4px)',
        WebkitBackdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: isMobile ? 'flex-end' : 'center',
        justifyContent: 'center',
        padding: isMobile ? 0 : '1.25rem',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: isMobile ? '100%' : '540px',
          maxHeight: isMobile ? '90dvh' : '90vh',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          WebkitOverflowScrolling: 'touch',
          backgroundColor: palette.surface,
          borderRadius: isMobile ? '1.5rem 1.5rem 0 0' : '1rem',
          border: `1px solid ${palette.actionBtnBorder('#10b981')}`,
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)',
          padding: isMobile ? '0.85rem 1.15rem calc(1.35rem + env(safe-area-inset-bottom, 0px))' : '1.5rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          boxSizing: 'border-box',
          ...mobileDrag.sheetMotionStyle,
        }}
      >
        {isMobile && (
          <div
            {...mobileDrag.dragHandlers}
            style={{ display: 'flex', justifyContent: 'center', padding: '0.2rem 0 0.45rem', touchAction: 'none' }}
          >
            <div style={{ width: '40px', height: '4px', borderRadius: '9999px', backgroundColor: isDark ? 'rgba(255, 255, 255, 0.28)' : 'rgba(100, 116, 139, 0.42)' }} />
          </div>
        )}

        <div
          {...(isMobile ? mobileDrag.dragHandlers : {})}
          style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', touchAction: isMobile ? 'none' : undefined }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem', minWidth: 0 }}>
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '0.85rem',
                backgroundColor: palette.activeCardBg('#10b981'),
                border: `1px solid ${palette.actionBtnBorder('#10b981')}`,
                color: palette.actionBtnText('#047857', '#34d399'),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <CheckCircle2 size={24} strokeWidth={1.75} />
            </div>
            <div style={{ minWidth: 0 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  letterSpacing: '0.04em',
                  padding: '0.18rem 0.55rem',
                  borderRadius: '9999px',
                  backgroundColor: palette.activeCardBg('#10b981'),
                  color: palette.actionBtnText('#047857', '#6ee7b7'),
                }}
              >
                <ShieldCheck size={12} strokeWidth={2} />
                <span>PEMBAYARAN SELESAI</span>
              </span>
              <h3
                id="gateway-activation-success-title"
                style={{
                  margin: '0.4rem 0 0',
                  fontSize: isMobile ? '1rem' : '1.12rem',
                  fontWeight: 800,
                  color: palette.textPrimary,
                  lineHeight: 1.3,
                }}
              >
                Paket Anda Telah Aktif Menjadi Paket {data.planName}
              </h3>
              <p
                style={{
                  margin: '0.3rem 0 0',
                  fontSize: '0.8rem',
                  color: palette.textSecondary,
                  lineHeight: 1.5,
                }}
              >
                Pembayaran telah berhasil diverifikasi. Seluruh kuota dan fitur Paket {data.planName} kini langsung aktif dan bukti transaksi juga telah dikirim ke email Anda.
              </p>
            </div>
          </div>

          {!isMobile && (
            <button
              type="button"
              onClick={handleClose}
              aria-label="Tutup dialog"
              style={{
                width: device === 'tablet' ? '44px' : '38px',
                height: device === 'tablet' ? '44px' : '38px',
                borderRadius: '0.55rem',
                border: `1px solid ${palette.border}`,
                backgroundColor: 'transparent',
                color: palette.textSecondary,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <X size={16} strokeWidth={1.75} />
            </button>
          )}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
            gap: '0.65rem',
            padding: '0.9rem',
            borderRadius: '0.75rem',
            backgroundColor: palette.boxSurface,
            border: `1px solid ${palette.border}`,
          }}
        >
          <div>
            <div style={{ fontSize: '0.68rem', fontWeight: 600, color: palette.textSecondary }}>Nomor Invoice</div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: palette.textPrimary, fontFamily: 'monospace', marginTop: '0.12rem', wordBreak: 'break-all' }}>
              {data.orderNumber}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.68rem', fontWeight: 600, color: palette.textSecondary }}>Paket Aktif Baru</div>
            <div style={{ fontSize: '0.82rem', fontWeight: 800, color: palette.actionBtnText('#047857', '#6ee7b7'), marginTop: '0.12rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <Layers size={13} strokeWidth={1.75} />
              <span>Paket {data.planName}</span>
            </div>
          </div>
          {typeof data.amountRupiah === 'number' && data.amountRupiah > 0 && (
            <div>
              <div style={{ fontSize: '0.68rem', fontWeight: 600, color: palette.textSecondary }}>Total Dibayarkan</div>
              <div style={{ fontSize: '0.82rem', fontWeight: 800, color: palette.textPrimary, marginTop: '0.12rem' }}>
                Rp {Math.round(data.amountRupiah).toLocaleString('id-ID')}
              </div>
            </div>
          )}
          <div>
            <div style={{ fontSize: '0.68rem', fontWeight: 600, color: palette.textSecondary }}>Metode Pembayaran</div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: palette.textPrimary, marginTop: '0.12rem' }}>
              {data.paymentChannelLabel || 'Aulaa Payment Gateway'}
            </div>
          </div>
          {data.validUntilLabel && (
            <div style={{ gridColumn: isMobile ? undefined : '1 / -1', paddingTop: '0.35rem', borderTop: `1px solid ${palette.border}` }}>
              <div style={{ fontSize: '0.72rem', color: palette.textSecondary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <CalendarCheck size={14} strokeWidth={1.75} style={{ color: palette.actionBtnText('#047857', '#6ee7b7') }} />
                <span>Masa aktif hingga <strong style={{ color: palette.textPrimary }}>{data.validUntilLabel}</strong></span>
              </div>
            </div>
          )}
        </div>

        <div
          style={{
            padding: '0.85rem 0.95rem',
            borderRadius: '0.75rem',
            backgroundColor: palette.activeCardBg('#10b981'),
            border: `1px solid ${palette.actionBtnBorder('#10b981')}`,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem',
          }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: palette.actionBtnText('#047857', '#6ee7b7') }}>
            Fasilitas Paket {data.planName} yang Terbuka
          </div>
          {highlights.map((item, idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.45rem',
                fontSize: '0.75rem',
                lineHeight: 1.45,
                color: palette.textPrimary,
              }}
            >
              <CheckCircle2 size={14} strokeWidth={2} color="#10b981" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
              <span>{item}</span>
            </div>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: isMobile ? 'column' : 'row',
            justifyContent: 'flex-end',
            gap: '0.6rem',
            paddingTop: '0.25rem',
          }}
        >
          {onManageSubscription && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onManageSubscription();
              }}
              style={{
                minHeight: '44px',
                padding: '0.6rem 1rem',
                borderRadius: '0.65rem',
                border: `1px solid ${palette.border}`,
                backgroundColor: palette.surface,
                color: palette.textPrimary,
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Lihat Rincian Langganan
            </button>
          )}
          <button
            type="button"
            onClick={handleClose}
            style={{
              minHeight: '44px',
              padding: '0.6rem 1.25rem',
              borderRadius: '0.65rem',
              border: 'none',
              backgroundColor: 'var(--primary, #047857)',
              color: '#ffffff',
              fontSize: '0.82rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
            }}
          >
            <span>Mulai Kelola Katalog</span>
            <ArrowRight size={15} strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </div>
  );
};

export interface GatewayOrderTerminalData {
  kind: 'expired' | 'failed';
  orderNumber: string;
  planName: string;
  amountRupiah?: number;
  paymentChannelLabel?: string;
  manualFallbackAvailable?: boolean;
  manualChannelsLabel?: string;
}

export interface GatewayOrderTerminalModalProps {
  data: GatewayOrderTerminalData | null;
  device: 'desktop' | 'tablet' | 'mobile';
  isDark?: boolean;
  onClose: () => void;
  onRetryUpgrade?: () => void;
}

export const GatewayOrderTerminalModal: React.FC<GatewayOrderTerminalModalProps> = ({
  data,
  device,
  isDark,
  onClose,
  onRetryUpgrade,
}) => {
  const isMobile = device === 'mobile';
  const mobileDrag = useGatewayMobileSheetDrag(Boolean(data) && isMobile, onClose);

  useEffect(() => {
    if (!data) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        if (isMobile) mobileDrag.dismiss();
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [data, isMobile, mobileDrag, onClose]);

  if (!data) return null;

  const handleClose = isMobile ? mobileDrag.dismiss : onClose;
  const palette = resolvePaymentUiPalette(isDark);
  const isFailed = data.kind === 'failed';
  const accentHex = isFailed ? '#ef4444' : '#f59e0b';
  const accentColor = palette.actionBtnText(isFailed ? '#b91c1c' : '#92400e', isFailed ? '#fca5a5' : '#fcd34d');
  const badgeBg = palette.activeCardBg(accentHex);
  const badgeText = palette.actionBtnText(isFailed ? '#b91c1c' : '#92400e', isFailed ? '#fca5a5' : '#fde68a');
  const HeaderIcon = isFailed ? AlertTriangle : Clock;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gateway-order-terminal-title"
      data-testid="gateway-order-terminal-modal"
      onClick={handleClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99995,
        backgroundColor: 'rgba(15, 23, 42, 0.62)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: isMobile ? 'flex-end' : 'center',
        justifyContent: 'center',
        padding: isMobile ? '0' : '1.25rem',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: isMobile ? '100%' : '500px',
          maxHeight: isMobile ? '90dvh' : '88vh',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          WebkitOverflowScrolling: 'touch',
          backgroundColor: palette.surface,
          border: `1px solid ${palette.border}`,
          borderRadius: isMobile ? '1.5rem 1.5rem 0 0' : '1rem',
          boxShadow: '0 24px 56px rgba(15, 23, 42, 0.25)',
          padding: isMobile ? '0.85rem 1.15rem calc(1.35rem + env(safe-area-inset-bottom, 0px))' : '1.5rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          boxSizing: 'border-box',
          ...mobileDrag.sheetMotionStyle,
        }}
      >
        {isMobile && (
          <div
            {...mobileDrag.dragHandlers}
            style={{ display: 'flex', justifyContent: 'center', padding: '0.2rem 0 0.35rem', touchAction: 'none' }}
          >
            <div
              style={{
                width: '40px',
                height: '4px',
                borderRadius: '9999px',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.28)' : 'rgba(100, 116, 139, 0.42)',
              }}
            />
          </div>
        )}

        <div
          {...(isMobile ? mobileDrag.dragHandlers : {})}
          style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.85rem', touchAction: isMobile ? 'none' : undefined }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.8rem', minWidth: 0 }}>
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '0.85rem',
                backgroundColor: badgeBg,
                border: `1px solid ${palette.actionBtnBorder(accentHex)}`,
                color: accentColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <HeaderIcon size={23} strokeWidth={1.75} />
            </div>
            <div style={{ minWidth: 0 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  letterSpacing: '0.04em',
                  padding: '0.18rem 0.55rem',
                  borderRadius: '9999px',
                  backgroundColor: badgeBg,
                  color: badgeText,
                }}
              >
                <span>{isFailed ? 'PEMBAYARAN GAGAL' : 'INVOICE KEDALUWARSA'}</span>
              </span>
              <h3
                id="gateway-order-terminal-title"
                style={{
                  margin: '0.4rem 0 0',
                  fontSize: isMobile ? '1rem' : '1.1rem',
                  fontWeight: 800,
                  color: palette.textPrimary,
                  lineHeight: 1.3,
                }}
              >
                {isFailed ? 'Pembayaran Tidak Berhasil Diproses' : 'Batas Waktu Pembayaran Telah Berakhir'}
              </h3>
              <p
                style={{
                  margin: '0.3rem 0 0',
                  fontSize: '0.79rem',
                  color: palette.textSecondary,
                  lineHeight: 1.5,
                }}
              >
                {isFailed
                  ? `Transaksi untuk Paket ${data.planName} dinyatakan gagal oleh penyedia saluran pembayaran.`
                  : `Sesi pembayaran untuk Paket ${data.planName} telah melewati batas waktu dan ditutup secara otomatis.`}
              </p>
            </div>
          </div>

          {!isMobile && (
            <button
              type="button"
              onClick={handleClose}
              aria-label="Tutup dialog"
              style={{
                width: device === 'tablet' ? '44px' : '38px',
                height: device === 'tablet' ? '44px' : '38px',
                borderRadius: '0.55rem',
                border: `1px solid ${palette.border}`,
                backgroundColor: 'transparent',
                color: palette.textSecondary,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <X size={16} strokeWidth={1.75} />
            </button>
          )}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
            gap: '0.65rem',
            padding: '0.9rem',
            borderRadius: '0.75rem',
            backgroundColor: palette.boxSurface,
            border: `1px solid ${palette.border}`,
          }}
        >
          <div>
            <div style={{ fontSize: '0.68rem', fontWeight: 600, color: palette.textSecondary }}>Nomor Invoice</div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: palette.textPrimary, fontFamily: 'monospace', marginTop: '0.12rem', wordBreak: 'break-all' }}>
              {data.orderNumber}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.68rem', fontWeight: 600, color: palette.textSecondary }}>Status Transaksi</div>
            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: accentColor, marginTop: '0.12rem' }}>
              {isFailed ? 'GAGAL DIPROSES' : 'KEDALUWARSA'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.68rem', fontWeight: 600, color: palette.textSecondary }}>Paket Tujuan</div>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: palette.textPrimary, marginTop: '0.12rem' }}>
              Paket {data.planName}
            </div>
          </div>
          {typeof data.amountRupiah === 'number' && data.amountRupiah > 0 && (
            <div>
              <div style={{ fontSize: '0.68rem', fontWeight: 600, color: palette.textSecondary }}>Nominal Tagihan</div>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: palette.textPrimary, marginTop: '0.12rem' }}>
                Rp {Math.round(data.amountRupiah).toLocaleString('id-ID')}
              </div>
            </div>
          )}
          <div style={{ gridColumn: isMobile ? undefined : '1 / -1' }}>
            <div style={{ fontSize: '0.68rem', fontWeight: 600, color: palette.textSecondary }}>Saluran Pembayaran</div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: palette.textPrimary, marginTop: '0.12rem' }}>
              {data.paymentChannelLabel || 'Aulaa Payment Gateway'}
            </div>
          </div>
        </div>

        <div
          style={{
            padding: '0.8rem 0.9rem',
            borderRadius: '0.75rem',
            backgroundColor: palette.activeCardBg('#10b981'),
            border: `1px solid ${palette.actionBtnBorder('#10b981')}`,
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.5rem',
            fontSize: '0.75rem',
            lineHeight: 1.5,
            color: palette.textPrimary,
          }}
        >
          <ShieldCheck size={16} strokeWidth={1.85} color="#10b981" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
          <span>
            <strong>Katalog Anda tetap aktif normal.</strong> Tidak ada saldo yang terpotong dari tagihan ini dan rincian status juga telah kami kirim ke notifikasi serta email Anda.
          </span>
        </div>

        {data.manualFallbackAvailable && (
          <div
            style={{
              padding: '0.78rem 0.9rem',
              borderRadius: '0.75rem',
              backgroundColor: palette.activeCardBg('#38bdf8'),
              border: `1px solid ${palette.actionBtnBorder('#38bdf8')}`,
              fontSize: '0.75rem',
              lineHeight: 1.5,
              color: palette.textPrimary,
            }}
          >
            Anda dapat membuat sesi pembayaran otomatis baru atau memilih metode <strong>Pembayaran Manual yang tersedia{data.manualChannelsLabel ? ` (${data.manualChannelsLabel})` : ''}</strong> melalui menu Paket &amp; Langganan.
          </div>
        )}

        <div
          style={{
            display: 'flex',
            flexDirection: isMobile ? 'column' : 'row',
            justifyContent: 'flex-end',
            gap: '0.6rem',
            paddingTop: '0.2rem',
          }}
        >
          <button
            type="button"
            onClick={handleClose}
            style={{
              minHeight: '44px',
              padding: '0.6rem 1rem',
              borderRadius: '0.65rem',
              border: `1px solid ${palette.border}`,
              backgroundColor: palette.surface,
              color: palette.textPrimary,
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Tutup
          </button>
          {onRetryUpgrade && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onRetryUpgrade();
              }}
              style={{
                minHeight: '44px',
                padding: '0.6rem 1.25rem',
                borderRadius: '0.65rem',
                border: 'none',
                backgroundColor: isFailed ? '#dc2626' : '#0284c7',
                color: '#ffffff',
                fontSize: '0.82rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
              }}
            >
              <span>{isFailed ? 'Coba Bayar Kembali' : 'Buat Tagihan Baru'}</span>
              <ArrowRight size={15} strokeWidth={1.75} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
