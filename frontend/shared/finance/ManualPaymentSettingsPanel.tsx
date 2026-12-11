import React from 'react';
import { Building2, Check, Info, QrCode, Wallet } from 'lucide-react';
import { applyPhoneInputWithCaret, formatPhoneInputText } from '../whatsapp/quickStoreWhatsApp';

export interface ManualPaymentSettingsPanelProps {
  device: 'desktop' | 'tablet' | 'mobile';
  isDark: boolean;
  settings: Record<string, string | undefined>;
  onChange: (patch: Record<string, string>) => void;
  onWarnLastDisabled?: (message: string) => void;
  qrisImageControl: React.ReactNode;
}

const EWALLET_PRESETS = ['DANA', 'GoPay', 'OVO', 'ShopeePay'];

export const ManualPaymentSettingsPanel: React.FC<ManualPaymentSettingsPanelProps> = ({
  device,
  isDark,
  settings,
  onChange,
  onWarnLastDisabled,
  qrisImageControl,
}) => {
  const qrisEnabled = settings.payment_manual_qris_enabled !== '0';
  const bankEnabled = settings.payment_manual_bank_enabled !== '0';
  const ewalletEnabled = settings.payment_manual_ewallet_enabled === '1';

  const activeCount = [qrisEnabled, bankEnabled, ewalletEnabled].filter(Boolean).length;

  const toggleMethod = (
    key: 'payment_manual_qris_enabled' | 'payment_manual_bank_enabled' | 'payment_manual_ewallet_enabled',
    currentlyOn: boolean,
  ) => {
    if (currentlyOn && activeCount <= 1) {
      onWarnLastDisabled?.('Minimal satu metode pembayaran manual (QRIS, Transfer Bank, atau E-Wallet) harus tetap aktif.');
      return;
    }
    onChange({ [key]: currentlyOn ? '0' : '1' });
  };

  const surface = 'var(--bg-card, ' + (isDark ? '#0f172a' : '#ffffff') + ')';
  const fieldBg = 'var(--bg-main, ' + (isDark ? '#1e293b' : '#f8fafc') + ')';
  const border = 'var(--border-light, ' + (isDark ? '#334155' : '#cbd5e1') + ')';
  const textPrimary = 'var(--text-primary, ' + (isDark ? '#f8fafc' : '#0f172a') + ')';
  const textSecondary = 'var(--text-secondary, ' + (isDark ? '#94a3b8' : '#475569') + ')';

  const isMobile = device === 'mobile';
  const inputStyle: React.CSSProperties = {
    width: '100%',
    minHeight: '44px',
    padding: '0.6rem 0.8rem',
    borderRadius: '0.55rem',
    backgroundColor: fieldBg,
    border: `1px solid ${border}`,
    color: textPrimary,
    fontSize: '0.82rem',
    boxSizing: 'border-box',
  };

  const labelStyle: React.CSSProperties = {
    fontSize: '0.78rem',
    fontWeight: 700,
    color: textPrimary,
    display: 'block',
    marginBottom: '0.35rem',
  };

  const methodCards = [
    {
      key: 'payment_manual_qris_enabled' as const,
      enabled: qrisEnabled,
      title: 'QRIS Statis / Merchant',
      desc: 'Nominal pas tanpa kode unik',
      Icon: QrCode,
      accent: '#0284c7',
    },
    {
      key: 'payment_manual_bank_enabled' as const,
      enabled: bankEnabled,
      title: 'Transfer Rekening Bank',
      desc: 'Otomatis kode unik 3-digit (100–999)',
      Icon: Building2,
      accent: '#2563eb',
    },
    {
      key: 'payment_manual_ewallet_enabled' as const,
      enabled: ewalletEnabled,
      title: 'E-Wallet Manual',
      desc: 'DANA / GoPay / OVO / ShopeePay + kode unik',
      Icon: Wallet,
      accent: '#059669',
    },
  ];

  return (
    <div
      style={{
        padding: isMobile ? '1rem' : '1.35rem',
        backgroundColor: surface,
        borderRadius: '0.9rem',
        border: `1px solid ${border}`,
        display: 'flex',
        flexDirection: 'column',
        gap: '1.15rem',
      }}
    >
      {/* Active Banner */}
      <div
        style={{
          padding: '0.85rem 1rem',
          borderRadius: '0.75rem',
          backgroundColor: 'rgba(2, 132, 199, 0.08)',
          border: '1px solid rgba(2, 132, 199, 0.25)',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '0.65rem',
        }}
      >
        <QrCode size={20} color="#0284c7" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
        <div>
          <strong style={{ fontSize: '0.88rem', color: textPrimary, display: 'block' }}>
            Pengaturan Metode Pembayaran Manual ({activeCount} Aktif)
          </strong>
          <span style={{ fontSize: '0.74rem', color: textSecondary, lineHeight: 1.45 }}>
            Aktifkan 1, 2, atau seluruh metode di bawah secara dinamis. Perubahan baru berlaku ke checkout setelah menekan tombol Simpan.
          </span>
        </div>
      </div>

      {/* Granular 3-Method Toggle Grid */}
      <div>
        <label style={{ ...labelStyle, marginBottom: '0.5rem' }}>
          Pilih Metode Manual yang Ditampilkan di Checkout:
        </label>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, minmax(0, 1fr))',
            gap: '0.65rem',
          }}
        >
          {methodCards.map(({ key, enabled, title, desc, Icon, accent }) => (
            <button
              key={key}
              type="button"
              role="switch"
              aria-checked={enabled}
              onClick={() => toggleMethod(key, enabled)}
              style={{
                minHeight: '48px',
                padding: '0.75rem 0.9rem',
                borderRadius: '0.65rem',
                backgroundColor: enabled ? 'rgba(16, 185, 129, 0.09)' : fieldBg,
                border: `1.5px solid ${enabled ? '#10b981' : border}`,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.6rem',
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                <Icon size={18} color={enabled ? accent : textSecondary} style={{ flexShrink: 0 }} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: textPrimary }}>{title}</div>
                  <div style={{ fontSize: '0.69rem', color: textSecondary }}>{desc}</div>
                </div>
              </div>
              <span
                style={{
                  flexShrink: 0,
                  width: '22px',
                  height: '22px',
                  borderRadius: '6px',
                  backgroundColor: enabled ? '#10b981' : 'transparent',
                  border: `1.5px solid ${enabled ? '#10b981' : border}`,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ffffff',
                }}
              >
                {enabled && <Check size={14} strokeWidth={3} />}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Config Forms for Enabled Methods */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))',
          gap: '1rem',
          alignItems: 'start',
        }}
      >
        {/* QRIS Config Card */}
        {qrisEnabled && (
          <div
            style={{
              padding: '0.95rem',
              borderRadius: '0.75rem',
              border: `1px solid ${border}`,
              backgroundColor: isDark ? 'rgba(15, 23, 42, 0.45)' : '#f8fafc',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.82rem', fontWeight: 800, color: textPrimary }}>
              <QrCode size={16} color="#0284c7" />
              <span>Rekening QRIS Statis</span>
            </div>
            <div>
              <label style={labelStyle}>Nama Merchant QRIS:</label>
              <input
                type="text"
                value={settings.payment_qris_manual_merchant ?? 'Catavor Official Store'}
                onChange={(e) => onChange({ payment_qris_manual_merchant: e.target.value })}
                placeholder="Contoh: Catavor Official Store"
                style={inputStyle}
              />
            </div>
            {qrisImageControl}
          </div>
        )}

        {/* Bank Transfer Config Card */}
        {bankEnabled && (
          <div
            style={{
              padding: '0.95rem',
              borderRadius: '0.75rem',
              border: `1px solid ${border}`,
              backgroundColor: isDark ? 'rgba(15, 23, 42, 0.45)' : '#f8fafc',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.82rem', fontWeight: 800, color: textPrimary }}>
              <Building2 size={16} color="#2563eb" />
              <span>Rekening Transfer Bank</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '0.65rem' }}>
              <div>
                <label style={labelStyle}>Nama Bank:</label>
                <input
                  type="text"
                  value={settings.payment_bank_name ?? 'Bank Central Asia (BCA)'}
                  onChange={(e) => onChange({ payment_bank_name: e.target.value })}
                  placeholder="Bank Central Asia (BCA)"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Nomor Rekening:</label>
                <input
                  type="text"
                  value={settings.payment_bank_account ?? '8830-1928-3920'}
                  onChange={(e) => onChange({ payment_bank_account: e.target.value })}
                  placeholder="8830-1928-3920"
                  style={inputStyle}
                />
              </div>
            </div>
            <div>
              <label style={labelStyle}>Atas Nama Pemilik Rekening:</label>
              <input
                type="text"
                value={settings.payment_bank_holder ?? 'PT Catavor Media Digital'}
                onChange={(e) => onChange({ payment_bank_holder: e.target.value })}
                placeholder="PT Catavor Media Digital"
                style={inputStyle}
              />
            </div>
          </div>
        )}

        {/* E-Wallet Manual Config Card */}
        {ewalletEnabled && (
          <div
            style={{
              padding: '0.95rem',
              borderRadius: '0.75rem',
              border: `1px solid ${border}`,
              backgroundColor: isDark ? 'rgba(15, 23, 42, 0.45)' : '#f8fafc',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
              gridColumn: !isMobile && qrisEnabled && bankEnabled ? '1 / -1' : undefined,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.82rem', fontWeight: 800, color: textPrimary }}>
              <Wallet size={16} color="#059669" />
              <span>Akun E-Wallet Manual (Kode Unik 3-Digit)</span>
            </div>

            <div>
              <label style={labelStyle}>Penyedia E-Wallet:</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.45rem' }}>
                {EWALLET_PRESETS.map((preset) => {
                  const active = (settings.payment_ewallet_provider || '').trim().toLowerCase() === preset.toLowerCase();
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onChange({ payment_ewallet_provider: preset })}
                      style={{
                        minHeight: isMobile || device === 'tablet' ? '44px' : '36px',
                        padding: '0.3rem 0.75rem',
                        borderRadius: '0.45rem',
                        border: `1px solid ${active ? (isDark ? '#34d399' : '#047857') : border}`,
                        backgroundColor: active ? (isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(4, 120, 87, 0.1)') : fieldBg,
                        color: active ? (isDark ? '#34d399' : '#047857') : textPrimary,
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                value={settings.payment_ewallet_provider ?? 'DANA'}
                onChange={(e) => onChange({ payment_ewallet_provider: e.target.value })}
                placeholder="Contoh: DANA / GoPay / OVO / ShopeePay"
                style={inputStyle}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '0.65rem' }}>
              <div>
                <label style={labelStyle}>Nomor / ID Tujuan E-Wallet *</label>
                <input
                  type="text"
                  inputMode="tel"
                  value={/^[0-9\s+-]+$/.test(settings.payment_ewallet_number ?? '') ? formatPhoneInputText(settings.payment_ewallet_number ?? '') : (settings.payment_ewallet_number ?? '')}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    if (/^[0-9\s+-]*$/.test(nextVal)) {
                      applyPhoneInputWithCaret(e.currentTarget, nextVal, (formatted) =>
                        onChange({ payment_ewallet_number: formatted })
                      );
                    } else {
                      onChange({ payment_ewallet_number: nextVal });
                    }
                  }}
                  placeholder="Contoh: 0812 3456 7890"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Atas Nama Penerima E-Wallet *</label>
                <input
                  type="text"
                  value={settings.payment_ewallet_holder ?? 'PT Catavor Media Digital'}
                  onChange={(e) => onChange({ payment_ewallet_holder: e.target.value })}
                  placeholder="PT Catavor Media Digital"
                  style={inputStyle}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Info Box: Unique 3-digit Code Allocation */}
      <div
        style={{
          padding: '0.8rem 0.9rem',
          borderRadius: '0.65rem',
          backgroundColor: 'rgba(56, 189, 248, 0.08)',
          border: '1px solid rgba(56, 189, 248, 0.25)',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '0.55rem',
        }}
      >
        <Info size={16} color="#0284c7" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
        <p style={{ margin: 0, fontSize: '0.72rem', color: textSecondary, lineHeight: 1.45 }}>
          Transaksi <strong>Transfer Bank</strong> dan <strong>E-Wallet Manual</strong> otomatis mendapat 3 angka kode unik (100–999) pada nominal agar mutasi tidak tertukar. <strong>QRIS Manual</strong> memakai nominal pas.
        </p>
      </div>
    </div>
  );
};
