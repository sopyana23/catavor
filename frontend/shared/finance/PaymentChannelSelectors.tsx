import React from 'react';
import { AlertTriangle, Building2, Check, CreditCard, QrCode, ShieldCheck, Wallet, Zap } from 'lucide-react';
import {
  buildGatewayIssueCopy,
  describeActiveManualChannels,
  resolveAvailableAulaaCategories,
  resolveAvailableManualMethods,
  resolveEnabledPaymentFamilies,
  type AulaaGatewayReadinessStatus,
  type AulaaMethodOption,
  type ManualMethodId,
} from './checkoutPaymentUtils';
import { resolvePaymentUiPalette } from './paymentUiPalette';

export interface ManualMethodSelectorProps {
  value: ManualMethodId;
  onChange: (next: ManualMethodId) => void;
  settings?: Record<string, any> | null;
  isDark?: boolean;
  compact?: boolean;
  selected?: boolean;
  hideLabel?: boolean;
}

export const ManualMethodSelector: React.FC<ManualMethodSelectorProps> = ({
  value,
  onChange,
  settings,
  isDark,
  compact = false,
  selected = true,
  hideLabel = false,
}) => {
  const available = resolveAvailableManualMethods(settings);
  const palette = resolvePaymentUiPalette(isDark);

  const ewalletProvider = String(settings?.payment_ewallet_provider || 'E-Wallet').trim();

  const meta: Record<
    ManualMethodId,
    { label: string; sub: string; Icon: typeof QrCode; color: string }
  > = {
    bank: {
      label: 'Transfer Bank',
      sub: 'Kode unik 3-digit',
      Icon: Building2,
      color: '#2563eb',
    },
    qris: {
      label: 'Scan QRIS',
      sub: 'Nominal pas',
      Icon: QrCode,
      color: '#0284c7',
    },
    ewallet: {
      label: ewalletProvider || 'E-Wallet',
      sub: 'Kode unik 3-digit',
      Icon: Wallet,
      color: '#059669',
    },
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
      {!hideLabel && (
        <label
          style={{
            fontSize: compact ? '0.75rem' : '0.8rem',
            fontWeight: 700,
            color: palette.label,
            display: 'block',
          }}
        >
          Pilih Metode Pembayaran Manual:
        </label>
      )}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: compact
            ? available.length === 1
              ? '1fr'
              : 'repeat(auto-fit, minmax(132px, 1fr))'
            : `repeat(${available.length}, minmax(0, 1fr))`,
          gap: '0.55rem',
        }}
      >
        {available.map((id) => {
          const item = meta[id];
          const Icon = item.Icon;
          const active = selected && value === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              style={{
                minHeight: '46px',
                padding: compact ? '0.6rem 0.7rem' : '0.7rem 0.85rem',
                borderRadius: '0.6rem',
                border: active ? `2px solid ${item.color}` : `1px solid ${palette.border}`,
                backgroundColor: active ? palette.activeCardBg(item.color) : palette.surface,
                color: palette.textPrimary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.45rem',
                textAlign: 'left',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                <Icon size={compact ? 16 : 18} color={active ? item.color : palette.textSecondary} style={{ flexShrink: 0 }} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: compact ? '0.76rem' : '0.82rem', fontWeight: 800, color: palette.textPrimary }}>
                    {item.label}
                  </div>
                  <div style={{ fontSize: '0.66rem', color: palette.textSecondary }}>{item.sub}</div>
                </div>
              </div>
              {active && <Check size={15} color={item.color} style={{ flexShrink: 0 }} />}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export interface AulaaChannelSelectorProps {
  value: string;
  onChange: (next: string) => void;
  settings?: Record<string, any> | null;
  liveMethods?: AulaaMethodOption[] | null;
  gatewayReady?: boolean;
  gatewayStatus?: AulaaGatewayReadinessStatus;
  isDark?: boolean;
  compact?: boolean;
  selected?: boolean;
  hideLabel?: boolean;
}

export const AulaaChannelSelector: React.FC<AulaaChannelSelectorProps> = ({
  value,
  onChange,
  settings,
  liveMethods,
  gatewayReady,
  gatewayStatus,
  isDark,
  compact = false,
  selected = true,
  hideLabel = false,
}) => {
  const availability = resolveAvailableAulaaCategories(settings, liveMethods);
  const palette = resolvePaymentUiPalette(isDark);
  const isGatewayDisrupted =
    gatewayReady === false ||
    gatewayStatus === 'unconfigured' ||
    gatewayStatus === 'unreachable';

  const cleanVal = String(value || '').trim().toLowerCase();
  const activeCat =
    cleanVal === 'qris'
      ? 'qris'
      : cleanVal === 'credit_card' || cleanVal === 'cc'
        ? 'cc'
        : cleanVal === 'va' || cleanVal.endsWith('_va')
          ? 'va'
          : cleanVal === 'ewallet' || ['dana', 'ovo', 'gopay', 'shopeepay', 'linkaja', 'astrapay'].includes(cleanVal)
            ? 'ewallet'
            : liveMethods?.find((m) => m.code.toLowerCase() === cleanVal)?.category || 'qris';

  const vaMethods = (liveMethods || []).filter((m) => m.category === 'va');
  const ewalletMethods = (liveMethods || []).filter((m) => m.category === 'ewallet');

  const cards = [
    availability.qris && {
      cat: 'qris' as const,
      targetValue: 'qris',
      label: 'QRIS Instan',
      desc: 'GoPay, OVO, ShopeePay, BCA',
      Icon: QrCode,
      color: '#10b981',
    },
    availability.va && {
      cat: 'va' as const,
      targetValue: 'va',
      label: 'Virtual Account',
      desc: vaMethods.length > 0 ? vaMethods.slice(0, 3).map((m) => m.name.replace(' Virtual Account', '')).join(', ') : 'BCA, Mandiri, BRI, BNI',
      Icon: CreditCard,
      color: '#0284c7',
    },
    availability.ewallet && {
      cat: 'ewallet' as const,
      targetValue: 'ewallet',
      label: 'Dompet Digital',
      desc: ewalletMethods.length > 0 ? ewalletMethods.slice(0, 3).map((m) => m.name).join(', ') : 'DANA, OVO, GoPay, ShopeePay',
      Icon: Zap,
      color: '#d97706',
    },
    availability.cc && {
      cat: 'cc' as const,
      targetValue: 'credit_card',
      label: 'Kartu Kredit / Debit',
      desc: 'Visa, Mastercard, JCB',
      Icon: CreditCard,
      color: '#8b5cf6',
    },
  ].filter(Boolean) as Array<{
    cat: 'qris' | 'va' | 'ewallet' | 'cc';
    targetValue: string;
    label: string;
    desc: string;
    Icon: typeof QrCode;
    color: string;
  }>;

  const subOptions =
    selected && activeCat === 'va'
      ? vaMethods
      : selected && activeCat === 'ewallet'
        ? ewalletMethods
        : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
      {!hideLabel && (
        <label
          style={{
            fontSize: compact ? '0.74rem' : '0.8rem',
            fontWeight: 700,
            color: palette.label,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
          }}
        >
          <span>Pilih Kanal Pembayaran Aulaa:</span>
          {cards.length > 1 && (
            <span style={{ fontSize: '0.69rem', color: palette.textSecondary, fontWeight: 500 }}>
              Klik untuk memilih
            </span>
          )}
        </label>
      )}

      {!hideLabel && isGatewayDisrupted && (
        <div
          role="status"
          aria-live="polite"
          style={{
            padding: compact ? '0.6rem 0.7rem' : '0.7rem 0.85rem',
            borderRadius: '0.6rem',
            border: isDark ? '1px solid rgba(245, 158, 11, 0.38)' : '1px solid rgba(217, 119, 6, 0.35)',
            backgroundColor: isDark ? 'rgba(245, 158, 11, 0.12)' : '#fffbeb',
            color: isDark ? '#fde68a' : '#92400e',
            fontSize: compact ? '0.71rem' : '0.76rem',
            lineHeight: 1.45,
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.5rem',
          }}
        >
          <AlertTriangle size={15} strokeWidth={1.75} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
          <span>
            {buildGatewayIssueCopy(settings, 'advisory').message}
          </span>
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            cards.length === 1
              ? '1fr'
              : compact
                ? 'repeat(2, minmax(0, 1fr))'
                : 'repeat(2, minmax(0, 1fr))',
          gap: compact ? '0.5rem' : '0.65rem',
        }}
      >
        {cards.map((ch) => {
          const Icon = ch.Icon;
          const active = selected && activeCat === ch.cat;
          return (
            <button
              key={ch.cat}
              type="button"
              onClick={() => onChange(ch.targetValue)}
              style={{
                minHeight: '46px',
                padding: compact ? '0.6rem 0.65rem' : '0.72rem 0.9rem',
                borderRadius: '0.6rem',
                border: active ? `2px solid ${ch.color}` : `1px solid ${palette.border}`,
                backgroundColor: active ? palette.activeCardBg(ch.color) : palette.surface,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.45rem',
                textAlign: 'left',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                <Icon size={compact ? 16 : 19} color={ch.color} style={{ flexShrink: 0 }} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: compact ? '0.73rem' : '0.82rem', fontWeight: 800, color: palette.textPrimary }}>
                    {ch.label}
                  </div>
                  <div style={{ fontSize: '0.65rem', color: palette.textSecondary, whiteSpace: 'normal', lineHeight: 1.3, overflowWrap: 'break-word' }}>
                    {ch.desc}
                  </div>
                </div>
              </div>
              {active && <Check size={15} color={ch.color} style={{ flexShrink: 0 }} />}
            </button>
          );
        })}
      </div>

      {/* Live bank / e-wallet specific options returned by Aulaa GET /v1/payments/methods */}
      {subOptions.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', paddingTop: '0.2rem' }}>
          <span style={{ fontSize: '0.7rem', fontWeight: 700, color: palette.textSecondary }}>
            Pilih Langsung ({activeCat === 'va' ? 'Bank Virtual Account' : 'Dompet Digital'}) atau Pilih Nanti di Aulaa:
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            <button
              type="button"
              onClick={() => onChange(activeCat)}
              style={{
                minHeight: '44px',
                padding: '0.45rem 0.78rem',
                borderRadius: '0.5rem',
                border: cleanVal === activeCat ? '1.5px solid #2563eb' : `1px solid ${palette.border}`,
                backgroundColor: cleanVal === activeCat ? palette.actionBtnBg('#2563eb') : palette.surface,
                color: palette.textPrimary,
                fontSize: '0.72rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Pilih di Halaman Aulaa
            </button>
            {subOptions.map((sub) => {
              const picked = cleanVal === sub.code.toLowerCase();
              return (
                <button
                  key={sub.code}
                  type="button"
                  onClick={() => onChange(sub.code)}
                  style={{
                    minHeight: '44px',
                    padding: '0.45rem 0.78rem',
                    borderRadius: '0.5rem',
                    border: picked ? '1.5px solid #2563eb' : `1px solid ${palette.border}`,
                    backgroundColor: picked ? palette.actionBtnBg('#2563eb') : palette.surface,
                    color: palette.textPrimary,
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {sub.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export interface CombinedPaymentMethodPickerProps {
  selectedFamily: 'gateway_aulaa' | 'manual';
  onSelectFamily: (next: 'gateway_aulaa' | 'manual') => void;
  aulaaChannel: string;
  onSelectAulaaChannel: (next: string) => void;
  manualMethod: ManualMethodId;
  onSelectManualMethod: (next: ManualMethodId) => void;
  settings?: Record<string, any> | null;
  liveMethods?: AulaaMethodOption[] | null;
  gatewayReady?: boolean;
  gatewayStatus?: AulaaGatewayReadinessStatus;
  isDark?: boolean;
  compact?: boolean;
}

export const CombinedPaymentMethodPicker: React.FC<CombinedPaymentMethodPickerProps> = ({
  selectedFamily,
  onSelectFamily,
  aulaaChannel,
  onSelectAulaaChannel,
  manualMethod,
  onSelectManualMethod,
  settings,
  liveMethods,
  gatewayReady,
  gatewayStatus,
  isDark,
  compact = false,
}) => {
  const { gatewayAulaaEnabled, manualEnabled, isCombined } = resolveEnabledPaymentFamilies(settings);
  const palette = resolvePaymentUiPalette(isDark);
  const isGatewayDisrupted =
    gatewayReady === false ||
    gatewayStatus === 'unconfigured' ||
    gatewayStatus === 'unreachable';

  if (!isCombined) {
    if (gatewayAulaaEnabled) {
      return (
        <AulaaChannelSelector
          value={aulaaChannel}
          onChange={(next) => {
            onSelectFamily('gateway_aulaa');
            onSelectAulaaChannel(next);
          }}
          settings={settings}
          liveMethods={liveMethods}
          gatewayReady={gatewayReady}
          gatewayStatus={gatewayStatus}
          isDark={isDark}
          compact={compact}
        />
      );
    }
    return (
      <ManualMethodSelector
        value={manualMethod}
        onChange={(next) => {
          onSelectFamily('manual');
          onSelectManualMethod(next);
        }}
        settings={settings}
        isDark={isDark}
        compact={compact}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '0.75rem' : '0.9rem' }}>
      <div style={{ fontSize: compact ? '0.76rem' : '0.82rem', fontWeight: 700, color: palette.label }}>
        Pilih Metode Pembayaran (Otomatis atau Manual):
      </div>

      {gatewayAulaaEnabled && (
        <div
          style={{
            padding: compact ? '0.75rem' : '0.9rem',
            borderRadius: '0.7rem',
            border: selectedFamily === 'gateway_aulaa'
              ? (isGatewayDisrupted ? '1.5px solid #d97706' : '1.5px solid #10b981')
              : `1px solid ${palette.border}`,
            backgroundColor: selectedFamily === 'gateway_aulaa'
              ? palette.activeCardBg(isGatewayDisrupted ? '#d97706' : '#10b981')
              : palette.surface,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.6rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Zap size={compact ? 15 : 16} color={isGatewayDisrupted ? '#d97706' : '#10b981'} strokeWidth={1.75} />
              <span style={{ fontSize: compact ? '0.78rem' : '0.84rem', fontWeight: 800, color: palette.textPrimary }}>
                Pembayaran Otomatis (Aulaa)
              </span>
            </div>
            {isGatewayDisrupted ? (
              <span
                style={{
                  fontSize: '0.66rem',
                  fontWeight: 700,
                  padding: '0.18rem 0.52rem',
                  borderRadius: '9999px',
                  backgroundColor: isDark ? 'rgba(245, 158, 11, 0.18)' : '#fef3c7',
                  color: isDark ? '#fcd34d' : '#b45309',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.28rem',
                }}
              >
                <AlertTriangle size={11} strokeWidth={2} />
                <span>Saluran Sedang Gangguan</span>
              </span>
            ) : (
              <span
                style={{
                  fontSize: '0.66rem',
                  fontWeight: 700,
                  padding: '0.18rem 0.5rem',
                  borderRadius: '9999px',
                  backgroundColor: isDark ? 'rgba(16, 185, 129, 0.16)' : '#dcfce7',
                  color: isDark ? '#6ee7b7' : '#15803d',
                }}
              >
                Aktivasi Instan
              </span>
            )}
          </div>
          {isGatewayDisrupted && (
            <div
              role="status"
              aria-live="polite"
              style={{
                padding: compact ? '0.55rem 0.65rem' : '0.62rem 0.78rem',
                borderRadius: '0.55rem',
                border: isDark ? '1px solid rgba(245, 158, 11, 0.32)' : '1px solid rgba(217, 119, 6, 0.28)',
                backgroundColor: isDark ? 'rgba(245, 158, 11, 0.1)' : '#fffbeb',
                color: isDark ? '#fde68a' : '#92400e',
                fontSize: compact ? '0.69rem' : '0.73rem',
                lineHeight: 1.45,
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.45rem',
              }}
            >
              <AlertTriangle size={14} strokeWidth={1.75} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              {manualEnabled ? (
                <span>
                  Koneksi ke gerbang otomatis Aulaa sedang tidak tersedia sementara waktu. Silakan gunakan metode <strong>Pembayaran Manual yang tersedia{describeActiveManualChannels(settings) ? ` (${describeActiveManualChannels(settings)})` : ''}</strong> di bawah agar transaksi tetap dapat diproses.
                </span>
              ) : (
                <span>
                  Koneksi ke gerbang otomatis Aulaa sedang tidak tersedia sementara waktu. Apabila sesi gagal diterbitkan, saldo Anda tidak akan terpotong; silakan coba beberapa saat lagi.
                </span>
              )}
            </div>
          )}
          <AulaaChannelSelector
            value={aulaaChannel}
            onChange={(next) => {
              onSelectFamily('gateway_aulaa');
              onSelectAulaaChannel(next);
            }}
            settings={settings}
            liveMethods={liveMethods}
            gatewayReady={gatewayReady}
            gatewayStatus={gatewayStatus}
            isDark={isDark}
            compact={compact}
            selected={selectedFamily === 'gateway_aulaa'}
            hideLabel
          />
        </div>
      )}

      {manualEnabled && (
        <div
          style={{
            padding: compact ? '0.75rem' : '0.9rem',
            borderRadius: '0.7rem',
            border: selectedFamily === 'manual'
              ? '1.5px solid #2563eb'
              : `1px solid ${palette.border}`,
            backgroundColor: selectedFamily === 'manual'
              ? palette.activeCardBg('#2563eb')
              : palette.surface,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.6rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <ShieldCheck size={compact ? 15 : 16} color="#2563eb" />
              <span style={{ fontSize: compact ? '0.78rem' : '0.84rem', fontWeight: 800, color: palette.textPrimary }}>
                Pembayaran Manual (Verifikasi Admin)
              </span>
            </div>
            <span
              style={{
                fontSize: '0.66rem',
                fontWeight: 700,
                padding: '0.18rem 0.5rem',
                borderRadius: '9999px',
                backgroundColor: isDark ? 'rgba(37, 99, 235, 0.18)' : '#dbeafe',
                color: isDark ? '#93c5fd' : '#1d4ed8',
              }}
            >
              Unggah Bukti Transfer
            </span>
          </div>
          <ManualMethodSelector
            value={manualMethod}
            onChange={(next) => {
              onSelectFamily('manual');
              onSelectManualMethod(next);
            }}
            settings={settings}
            isDark={isDark}
            compact={compact}
            selected={selectedFamily === 'manual'}
            hideLabel
          />
        </div>
      )}
    </div>
  );
};
