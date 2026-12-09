import React from 'react';
import { AlertCircle, Check, Tag } from 'lucide-react';

export interface CatalogFieldErrorProps {
  message?: string | null;
  style?: React.CSSProperties;
}

/**
 * Renders a concise, non-redundant Indonesian inline error directly under an invalid form field.
 */
export const CatalogFieldError: React.FC<CatalogFieldErrorProps> = ({ message, style }) => {
  if (!message) return null;
  return (
    <div
      role="alert"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.32rem',
        marginTop: '0.3rem',
        fontSize: '0.73rem',
        fontWeight: 600,
        color: 'var(--status-danger-text, #b91c1c)',
        lineHeight: 1.35,
        ...style
      }}
    >
      <AlertCircle size={12} style={{ flexShrink: 0 }} />
      <span>{message}</span>
    </div>
  );
};

export interface CatalogFreePriceSwitchProps {
  isFree: boolean;
  onToggle: (nextIsFree: boolean) => void;
  compact?: boolean;
}

/**
 * Explicit toggle pill allowing merchants to intentionally list an item as Free ("Gratis / Rp 0")
 * without making the numeric price field optional (prevents accidental Rp 0 listings).
 */
export const CatalogFreePriceSwitch: React.FC<CatalogFreePriceSwitchProps> = ({
  isFree,
  onToggle,
  compact = false
}) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isFree}
      data-testid="toggle-item-gratis"
      onClick={() => onToggle(!isFree)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.35rem',
        padding: compact ? '0.4rem 0.75rem' : '0.45rem 0.8rem',
        minHeight: '44px',
        borderRadius: '999px',
        border: isFree ? '1px solid var(--primary)' : '1px solid var(--border-light)',
        backgroundColor: isFree ? 'rgba(16, 185, 129, 0.14)' : 'var(--bg-deep)',
        color: isFree ? 'var(--primary)' : 'var(--text-secondary)',
        fontSize: compact ? '0.7rem' : '0.73rem',
        fontWeight: 700,
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        transition: 'all 0.15s ease',
        flexShrink: 0
      }}
      title={isFree ? 'Item saat ini diatur Gratis (Rp 0). Klik untuk atur harga berbayar.' : 'Aktifkan jika item katalog ini ditawarkan gratis (Rp 0)'}
    >
      {isFree ? <Check size={12} strokeWidth={2.75} style={{ flexShrink: 0 }} /> : <Tag size={12} style={{ flexShrink: 0 }} />}
      <span>{isFree ? 'Gratis Aktif' : 'Gratis (Rp 0)'}</span>
    </button>
  );
};
