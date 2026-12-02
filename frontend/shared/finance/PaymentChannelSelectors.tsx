import React from 'react';
import { Building2, Check, CreditCard, QrCode, Wallet, Zap } from 'lucide-react';
import {
  resolveAvailableAulaaCategories,
  resolveAvailableManualMethods,
  type AulaaMethodOption,
  type ManualMethodId,
} from './checkoutPaymentUtils';

export interface ManualMethodSelectorProps {
  value: ManualMethodId;
  onChange: (next: ManualMethodId) => void;
  settings?: Record<string, any> | null;
  isDark?: boolean;
  compact?: boolean;
}

export const ManualMethodSelector: React.FC<ManualMethodSelectorProps> = ({
  value,
  onChange,
  settings,
  isDark = false,
  compact = false,
}) => {
  const available = resolveAvailableManualMethods(settings);
  const border = isDark ? '#334155' : '#cbd5e1';
  const surface = isDark ? 'rgba(255,255,255,0.03)' : '#ffffff';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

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
      <label
        style={{
          fontSize: compact ? '0.75rem' : '0.8rem',
          fontWeight: 700,
          color: isDark ? '#cbd5e1' : '#334155',
          display: 'block',
        }}
      >
        Pilih Metode Pembayaran Manual:
      </label>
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
          const active = value === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              style={{
                minHeight: '46px',
                padding: compact ? '0.6rem 0.7rem' : '0.7rem 0.85rem',
                borderRadius: '0.6rem',
                border: active ? `2px solid ${item.color}` : `1px solid ${border}`,
                backgroundColor: active
                  ? isDark
                    ? 'rgba(37, 99, 235, 0.14)'
                    : '#eff6ff'
                  : surface,
                color: textPrimary,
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
                <Icon size={compact ? 16 : 18} color={active ? item.color : textSecondary} style={{ flexShrink: 0 }} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: compact ? '0.76rem' : '0.82rem', fontWeight: 800, color: textPrimary }}>
                    {item.label}
                  </div>
                  <div style={{ fontSize: '0.66rem', color: textSecondary }}>{item.sub}</div>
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
  isDark?: boolean;
  compact?: boolean;
}

export const AulaaChannelSelector: React.FC<AulaaChannelSelectorProps> = ({
  value,
  onChange,
  settings,
  liveMethods,
  isDark = false,
  compact = false,
}) => {
  const availability = resolveAvailableAulaaCategories(settings, liveMethods);
  const border = isDark ? '#334155' : '#cbd5e1';
  const surface = isDark ? 'rgba(255,255,255,0.03)' : '#ffffff';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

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
    activeCat === 'va' ? vaMethods : activeCat === 'ewallet' ? ewalletMethods : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
      <label
        style={{
          fontSize: compact ? '0.74rem' : '0.8rem',
          fontWeight: 700,
          color: isDark ? '#cbd5e1' : '#334155',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
        }}
      >
        <span>Pilih Kanal Pembayaran Aulaa:</span>
        {cards.length > 1 && (
          <span style={{ fontSize: '0.69rem', color: textSecondary, fontWeight: 500 }}>
            Klik untuk memilih
          </span>
        )}
      </label>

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
          const active = activeCat === ch.cat;
          return (
            <button
              key={ch.cat}
              type="button"
              onClick={() => onChange(ch.targetValue)}
              style={{
                minHeight: '46px',
                padding: compact ? '0.6rem 0.65rem' : '0.72rem 0.9rem',
                borderRadius: '0.6rem',
                border: active ? `2px solid ${ch.color}` : `1px solid ${border}`,
                backgroundColor: active
                  ? isDark
                    ? 'rgba(37, 99, 235, 0.14)'
                    : '#eff6ff'
                  : surface,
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
                  <div style={{ fontSize: compact ? '0.73rem' : '0.82rem', fontWeight: 800, color: textPrimary }}>
                    {ch.label}
                  </div>
                  <div style={{ fontSize: '0.65rem', color: textSecondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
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
          <span style={{ fontSize: '0.7rem', fontWeight: 700, color: textSecondary }}>
            Pilih Langsung ({activeCat === 'va' ? 'Bank Virtual Account' : 'Dompet Digital'}) atau Pilih Nanti di Aulaa:
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            <button
              type="button"
              onClick={() => onChange(activeCat)}
              style={{
                minHeight: '38px',
                padding: '0.35rem 0.7rem',
                borderRadius: '0.5rem',
                border: cleanVal === activeCat ? '1.5px solid #2563eb' : `1px solid ${border}`,
                backgroundColor: cleanVal === activeCat ? (isDark ? 'rgba(37,99,235,0.2)' : '#eff6ff') : surface,
                color: textPrimary,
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
                    minHeight: '38px',
                    padding: '0.35rem 0.7rem',
                    borderRadius: '0.5rem',
                    border: picked ? '1.5px solid #2563eb' : `1px solid ${border}`,
                    backgroundColor: picked ? (isDark ? 'rgba(37,99,235,0.2)' : '#eff6ff') : surface,
                    color: textPrimary,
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
