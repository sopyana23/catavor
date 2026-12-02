import React, { useState } from 'react';
import { Building2, Check, Copy, Download, QrCode, Wallet } from 'lucide-react';
import type { ManualMethodId } from './checkoutPaymentUtils';

export interface ManualPaymentDestinationBoxProps {
  method: ManualMethodId;
  settings?: Record<string, any> | null;
  isDark?: boolean;
  compact?: boolean;
  onDownloadQris?: () => void;
  fallbackQrisImage?: string;
}

export const ManualPaymentDestinationBox: React.FC<ManualPaymentDestinationBoxProps> = ({
  method,
  settings,
  isDark = false,
  compact = false,
  onDownloadQris,
  fallbackQrisImage = '/img/qris_demo.svg',
}) => {
  const [copiedTarget, setCopiedTarget] = useState<'bank' | 'ewallet' | null>(null);

  const surface = isDark ? 'rgba(15, 23, 42, 0.72)' : '#f8fafc';
  const cardBg = isDark ? '#0f172a' : '#ffffff';
  const border = isDark ? '#334155' : '#e2e8f0';
  const innerBorder = isDark ? '#475569' : '#cbd5e1';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

  const copyValue = (target: 'bank' | 'ewallet', raw: string) => {
    const cleaned = raw.replace(/[^0-9A-Za-z+]/g, '');
    try {
      navigator.clipboard.writeText(cleaned || raw);
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget(null), 2000);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  if (method === 'bank') {
    const bankName = settings?.payment_bank_name || 'Bank Central Asia (BCA)';
    const bankAccount = settings?.payment_bank_account || '8830-1928-3920';
    const bankHolder = settings?.payment_bank_holder || 'PT Catavor Media Digital';

    return (
      <div
        style={{
          padding: compact ? '0.95rem' : '1.15rem',
          borderRadius: '0.75rem',
          backgroundColor: surface,
          border: `1px solid ${border}`,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.7rem',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', gap: '0.5rem' }}>
          <span style={{ color: textSecondary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <Building2 size={14} /> Bank Tujuan:
          </span>
          <strong style={{ color: textPrimary, textAlign: 'right' }}>{bankName}</strong>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: cardBg,
            padding: '0.7rem 0.9rem',
            borderRadius: '0.65rem',
            border: `1px solid ${innerBorder}`,
            gap: '0.65rem',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.69rem', color: textSecondary }}>Nomor Rekening:</div>
            <div style={{ fontSize: compact ? '1.05rem' : '1.2rem', fontWeight: 900, color: textPrimary, letterSpacing: '0.02em', wordBreak: 'break-all' }}>
              {bankAccount}
            </div>
          </div>
          <button
            type="button"
            onClick={() => copyValue('bank', bankAccount)}
            style={{
              minHeight: '44px',
              padding: '0.45rem 0.9rem',
              borderRadius: '0.5rem',
              backgroundColor: isDark ? 'rgba(37, 99, 235, 0.2)' : '#eff6ff',
              border: `1px solid ${isDark ? 'rgba(59, 130, 246, 0.45)' : '#bfdbfe'}`,
              color: isDark ? '#93c5fd' : '#1d4ed8',
              fontSize: '0.76rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            {copiedTarget === 'bank' ? <Check size={14} /> : <Copy size={14} />}
            <span>{copiedTarget === 'bank' ? 'Disalin!' : 'Salin'}</span>
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', gap: '0.5rem' }}>
          <span style={{ color: textSecondary }}>Atas Nama:</span>
          <strong style={{ color: textPrimary, textAlign: 'right' }}>{bankHolder}</strong>
        </div>
      </div>
    );
  }

  if (method === 'ewallet') {
    const provider = settings?.payment_ewallet_provider || 'DANA';
    const walletNumber = settings?.payment_ewallet_number || '-';
    const walletHolder = settings?.payment_ewallet_holder || 'PT Catavor Media Digital';

    return (
      <div
        style={{
          padding: compact ? '0.95rem' : '1.15rem',
          borderRadius: '0.75rem',
          backgroundColor: surface,
          border: `1px solid ${border}`,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.7rem',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', gap: '0.5rem' }}>
          <span style={{ color: textSecondary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <Wallet size={14} /> Tujuan E-Wallet:
          </span>
          <strong style={{ color: '#059669', textAlign: 'right' }}>{provider}</strong>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: cardBg,
            padding: '0.7rem 0.9rem',
            borderRadius: '0.65rem',
            border: `1px solid ${innerBorder}`,
            gap: '0.65rem',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.69rem', color: textSecondary }}>Nomor / ID {provider}:</div>
            <div style={{ fontSize: compact ? '1.05rem' : '1.2rem', fontWeight: 900, color: textPrimary, letterSpacing: '0.02em', wordBreak: 'break-all' }}>
              {walletNumber}
            </div>
          </div>
          {walletNumber && walletNumber !== '-' && (
            <button
              type="button"
              onClick={() => copyValue('ewallet', walletNumber)}
              style={{
                minHeight: '44px',
                padding: '0.45rem 0.9rem',
                borderRadius: '0.5rem',
                backgroundColor: isDark ? 'rgba(5, 150, 105, 0.2)' : '#ecfdf5',
                border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.4)' : '#a7f3d0'}`,
                color: isDark ? '#6ee7b7' : '#047857',
                fontSize: '0.76rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              {copiedTarget === 'ewallet' ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedTarget === 'ewallet' ? 'Disalin!' : 'Salin'}</span>
            </button>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', gap: '0.5rem' }}>
          <span style={{ color: textSecondary }}>Atas Nama:</span>
          <strong style={{ color: textPrimary, textAlign: 'right' }}>{walletHolder}</strong>
        </div>
      </div>
    );
  }

  // QRIS Statis / Merchant
  const qrisMerchant = settings?.payment_qris_manual_merchant || 'Catavor Official Store';
  const qrisImage =
    settings?.payment_qris_manual_image ||
    settings?.payment_qris_image ||
    fallbackQrisImage;

  const handleFallbackDownload = async () => {
    if (onDownloadQris) {
      onDownloadQris();
      return;
    }
    try {
      const res = await fetch(qrisImage);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `QRIS-${qrisMerchant.replace(/[^a-z0-9]/gi, '-')}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      window.open(qrisImage, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div
      style={{
        padding: compact ? '1rem' : '1.25rem',
        borderRadius: '0.75rem',
        backgroundColor: surface,
        border: `1px solid ${border}`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '0.8rem',
        textAlign: 'center',
      }}
    >
      <div style={{ fontSize: '0.86rem', fontWeight: 800, color: textPrimary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
        <QrCode size={15} color="#0284c7" />
        <span>{qrisMerchant}</span>
      </div>

      <div
        style={{
          width: compact ? '168px' : '196px',
          height: compact ? '168px' : '196px',
          borderRadius: '12px',
          backgroundColor: '#ffffff',
          padding: '8px',
          border: '2px solid #2563eb',
          boxShadow: '0 4px 14px rgba(37, 99, 235, 0.12)',
        }}
      >
        <img
          src={qrisImage}
          alt="QRIS Catavor"
          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
        />
      </div>

      <p style={{ fontSize: '0.74rem', color: textSecondary, margin: 0, maxWidth: '360px', lineHeight: 1.45 }}>
        Scan QRIS dengan GoPay, OVO, ShopeePay, DANA, BCA Mobile, Mandiri Livin, atau m-banking lainnya sesuai nominal pas.
      </p>

      <button
        type="button"
        onClick={handleFallbackDownload}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.45rem',
          minHeight: '44px',
          padding: '0.45rem 1rem',
          borderRadius: '0.5rem',
          backgroundColor: isDark ? 'rgba(37, 99, 235, 0.2)' : '#eff6ff',
          border: `1px solid ${isDark ? 'rgba(59, 130, 246, 0.45)' : '#bfdbfe'}`,
          color: isDark ? '#93c5fd' : '#1d4ed8',
          fontSize: '0.78rem',
          fontWeight: 700,
          cursor: 'pointer',
        }}
      >
        <Download size={15} />
        <span>Download Gambar QRIS</span>
      </button>
    </div>
  );
};
