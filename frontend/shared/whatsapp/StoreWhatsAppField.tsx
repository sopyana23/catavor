import React from 'react';
import { CheckCircle2, Copy, MessageCircle } from 'lucide-react';
import {
  applyPhoneInputWithCaret,
  formatPhoneInputText,
  formatWhatsAppPreview,
  normalizeQuickWANumber,
  validateStoreWhatsAppNumber,
  type ReusableStoreWhatsApp
} from './quickStoreWhatsApp';

export interface StoreWhatsAppFieldProps {
  id: string;
  name?: string;
  label?: string;
  value: string;
  onChange: (nextValue: string) => void;
  error?: string;
  disabled?: boolean;
  surface?: 'light' | 'themed';
  compact?: boolean;
  enterKeyHint?: 'next' | 'done' | 'go' | 'send';
  placeholder?: string;
  hintText?: string;
  reuseSuggestion?: ReusableStoreWhatsApp | null;
  dataFieldKey?: string;
}

export const StoreWhatsAppField: React.FC<StoreWhatsAppFieldProps> = ({
  id,
  name = 'whatsapp_number',
  label = 'Nomor WhatsApp Bisnis',
  value,
  onChange,
  error,
  disabled = false,
  surface = 'light',
  compact = false,
  enterKeyHint = 'next',
  placeholder = '812 3456 7890',
  hintText = 'Dipakai otomatis untuk tombol pesan & Rekber di item katalog. Nomor yang sama boleh dipakai di beberapa katalog.',
  reuseSuggestion = null,
  dataFieldKey
}) => {
  const isLight = surface === 'light';
  const displayValue = formatPhoneInputText(value, { strip62Prefix: true });
  const trimmed = (value || '').trim();
  const check = trimmed ? validateStoreWhatsAppNumber(trimmed) : null;
  const isValid = Boolean(check?.valid && !error);
  const formattedPreview = isValid && check?.normalized ? formatWhatsAppPreview(check.normalized) : '';
  const currentNormalized = normalizeQuickWANumber(value);
  const showReuseButton = Boolean(
    reuseSuggestion &&
    reuseSuggestion.cleanDigits &&
    reuseSuggestion.cleanDigits !== currentNormalized &&
    !disabled
  );

  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = error ? `${hintId} ${errorId}` : hintId;

  const borderColor = error
    ? (isLight ? '#dc2626' : 'var(--danger, #ef4444)')
    : isValid
      ? (isLight ? '#16a34a' : '#10b981')
      : (isLight ? '#cbd5e1' : 'var(--border-light)');

  const frameBg = isLight ? '#ffffff' : 'var(--bg-deep)';
  const addonBg = isLight ? '#f8fafc' : 'rgba(148, 163, 184, 0.08)';
  const addonBorder = isLight ? '#e2e8f0' : 'var(--border-light)';
  const textColor = isLight ? '#0f172a' : 'var(--text-primary)';
  const labelColor = isLight ? '#1e293b' : 'var(--text-primary)';
  const mutedColor = isLight ? '#64748b' : 'var(--text-secondary)';

  return (
    <div data-field-key={dataFieldKey} style={{ display: 'flex', flexDirection: 'column', gap: compact ? '0.3rem' : '0.38rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
        <label
          htmlFor={id}
          style={{
            fontSize: compact ? '0.76rem' : '0.8rem',
            fontWeight: 700,
            color: labelColor,
            margin: 0,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.25rem'
          }}
        >
          <span>{label}</span>
          <span aria-hidden="true" style={{ color: isLight ? '#dc2626' : 'var(--status-danger-text, var(--status-closed-text, #dc2626))' }}>*</span>
        </label>
        <span
          style={{
            fontSize: '0.68rem',
            fontWeight: 700,
            letterSpacing: '0.01em',
            padding: '0.14rem 0.5rem',
            borderRadius: '999px',
            backgroundColor: isValid
              ? (isLight ? '#ecfdf5' : 'rgba(16, 185, 129, 0.14)')
              : (isLight ? '#f1f5f9' : 'rgba(148, 163, 184, 0.12)'),
            color: isValid
              ? (isLight ? '#047857' : 'var(--status-success-text, var(--status-open-text, #047857))')
              : mutedColor,
            border: isValid
              ? (isLight ? '1px solid #a7f3d0' : '1px solid rgba(16, 185, 129, 0.3)')
              : (isLight ? '1px solid #e2e8f0' : '1px solid var(--border-light)')
          }}
        >
          {isValid ? 'Nomor tersimpan' : 'Wajib • Non-Unik'}
        </span>
      </div>

      <p
        id={hintId}
        style={{
          margin: 0,
          fontSize: compact ? '0.7rem' : '0.73rem',
          color: mutedColor,
          lineHeight: 1.45
        }}
      >
        {hintText}
      </p>

      <div
        style={{
          display: 'flex',
          alignItems: 'stretch',
          width: '100%',
          boxSizing: 'border-box',
          borderRadius: compact ? '0.65rem' : '0.75rem',
          overflow: 'hidden',
          backgroundColor: frameBg,
          border: `1.5px solid ${borderColor}`,
          boxShadow: error
            ? '0 0 0 3px rgba(220, 38, 38, 0.1)'
            : isValid
              ? '0 0 0 3px rgba(22, 163, 74, 0.08)'
              : 'none',
          opacity: disabled ? 0.65 : 1,
          transition: 'border-color 0.15s ease, box-shadow 0.15s ease'
        }}
      >
        <span
          aria-hidden="true"
          style={{
            flexShrink: 0,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: compact ? '0 0.65rem' : '0 0.85rem',
            backgroundColor: addonBg,
            borderRight: `1px solid ${addonBorder}`,
            color: isValid ? (isLight ? '#047857' : 'var(--status-success-text, var(--status-open-text, #047857))') : (isLight ? '#475569' : 'var(--text-secondary)'),
            fontSize: compact ? '0.78rem' : '0.82rem',
            fontWeight: 700,
            userSelect: 'none'
          }}
        >
          <MessageCircle size={compact ? 15 : 16} strokeWidth={2} />
          <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' }}>+62</span>
        </span>

        <input
          id={id}
          name={name}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          enterKeyHint={enterKeyHint}
          spellCheck={false}
          required
          disabled={disabled}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={describedBy}
          placeholder={placeholder}
          value={displayValue}
          onChange={(e) => {
            applyPhoneInputWithCaret(e.currentTarget, e.target.value, onChange, { strip62Prefix: true });
          }}
          style={{
            flex: 1,
            minWidth: 0,
            width: '100%',
            minHeight: compact ? '44px' : '46px',
            padding: compact ? '0.62rem 0.75rem' : '0.72rem 0.85rem',
            border: 'none',
            backgroundColor: 'transparent',
            color: textColor,
            fontSize: compact ? '0.88rem' : '0.9rem',
            fontWeight: 600,
            fontVariantNumeric: 'tabular-nums',
            letterSpacing: '0.03em',
            outline: 'none',
            boxSizing: 'border-box'
          }}
        />

        {isValid && (
          <span
            aria-hidden="true"
            style={{
              flexShrink: 0,
              display: 'inline-flex',
              alignItems: 'center',
              paddingRight: compact ? '0.65rem' : '0.85rem',
              color: isLight ? '#16a34a' : 'var(--status-success-text, var(--status-open-text, #16a34a))'
            }}
          >
            <CheckCircle2 size={16} strokeWidth={2.2} />
          </span>
        )}
      </div>

      {error && (
        <div
          id={errorId}
          style={{
            fontSize: compact ? '0.72rem' : '0.74rem',
            color: isLight ? '#dc2626' : 'var(--status-danger-text, var(--status-closed-text, #dc2626))',
            fontWeight: 600,
            lineHeight: 1.4,
            marginTop: '0.1rem'
          }}
        >
          {error}
        </div>
      )}

      {!error && isValid && formattedPreview && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.38rem',
            fontSize: compact ? '0.71rem' : '0.74rem',
            color: isLight ? '#047857' : 'var(--status-success-text, var(--status-open-text, #047857))',
            fontWeight: 600,
            lineHeight: 1.35
          }}
        >
          <CheckCircle2 size={13} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span>
            Format aktif: <strong style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' }}>{formattedPreview}</strong>
          </span>
        </div>
      )}

      {showReuseButton && reuseSuggestion && (
        <button
          type="button"
          onClick={() => onChange(formatPhoneInputText(reuseSuggestion.cleanDigits, { strip62Prefix: true }))}
          style={{
            alignSelf: 'flex-start',
            marginTop: '0.1rem',
            minHeight: '44px',
            padding: compact ? '0.45rem 0.8rem' : '0.45rem 0.75rem',
            borderRadius: '0.55rem',
            border: isLight ? '1px solid #bfdbfe' : '1px solid rgba(59, 130, 246, 0.35)',
            backgroundColor: isLight ? '#eff6ff' : 'rgba(59, 130, 246, 0.12)',
            color: isLight ? '#1d4ed8' : 'var(--primary-strong, var(--status-info-text, #1d4ed8))',
            fontSize: compact ? '0.73rem' : '0.75rem',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            cursor: 'pointer',
            transition: 'all 0.15s ease'
          }}
        >
          <Copy size={13} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span>
            Pakai WA katalog {reuseSuggestion.sourceTitle ? `"${reuseSuggestion.sourceTitle}"` : 'aktif'} ({reuseSuggestion.displayText})
          </span>
        </button>
      )}
    </div>
  );
};
