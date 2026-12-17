import React, { useEffect } from 'react';
import { AlertTriangle, ShieldAlert, CheckCircle2, X } from 'lucide-react';
import { useMobileBottomSheetPhysics } from './useMobileBottomSheetPhysics';

export interface ImpactConfirmDetail {
  label: string;
  value: string;
  tone?: 'neutral' | 'warning' | 'danger' | 'success';
}

export interface ImpactConfirmDialogProps {
  open: boolean;
  device: 'desktop' | 'tablet' | 'mobile';
  isDark?: boolean;
  tone?: 'warning' | 'danger' | 'success' | 'info';
  title: string;
  subtitle?: string;
  impactList?: string[];
  details?: ImpactConfirmDetail[];
  confirmLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  reasonValue?: string;
  onReasonChange?: (val: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Reusable high-impact confirmation dialog across Desktop, Tablet, and Mobile admin actions (QA #11).
 * Mobile uses a Slide-Up Bottom Sheet with NO X close button in the header and safe-area footer padding.
 */
export const ImpactConfirmDialog: React.FC<ImpactConfirmDialogProps> = ({
  open,
  device,
  isDark = true,
  tone = 'warning',
  title,
  subtitle,
  impactList = [],
  details = [],
  confirmLabel,
  cancelLabel = 'Batal',
  busy = false,
  requireReason = false,
  reasonLabel = 'Alasan Resmi ke Merchant',
  reasonPlaceholder = 'Tuliskan alasan resmi yang jelas untuk disampaikan ke merchant...',
  reasonValue = '',
  onReasonChange,
  onConfirm,
  onCancel,
}) => {
  const isMobile = device === 'mobile';
  const sheet = useMobileBottomSheetPhysics(isMobile, open, onCancel, busy);
  const dismiss = sheet.dismissSmoothly;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, dismiss]);

  if (!open) return null;
  const accentColor =
    tone === 'danger' ? '#e11d48' : tone === 'success' ? '#059669' : tone === 'info' ? '#2563eb' : '#d97706';
  const accentBg =
    tone === 'danger'
      ? 'rgba(225, 29, 72, 0.14)'
      : tone === 'success'
        ? 'rgba(5, 150, 105, 0.14)'
        : tone === 'info'
          ? 'rgba(37, 99, 235, 0.14)'
          : 'rgba(217, 119, 6, 0.14)';

  const bg = isDark ? '#0f172a' : '#ffffff';
  const cardBg = isDark ? 'rgba(30, 41, 59, 0.72)' : '#f8fafc';
  const border = isDark ? 'rgba(148, 163, 184, 0.22)' : '#e2e8f0';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#475569';
  const reasonInvalid = requireReason && !String(reasonValue || '').trim();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={() => !busy && sheet.dismissSmoothly()}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10050,
        backgroundColor: 'rgba(2, 6, 23, 0.76)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: isMobile ? 'flex-end' : 'center',
        justifyContent: 'center',
        padding: isMobile ? 0 : '1rem',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: isMobile ? '100%' : '480px',
          maxHeight: '90dvh',
          backgroundColor: bg,
          border: `1px solid ${border}`,
          borderRadius: isMobile ? '1.5rem 1.5rem 0 0' : '1rem',
          display: 'flex',
          flexDirection: 'column',
          overflow: isMobile ? 'visible' : 'hidden',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.42)',
          ...sheet.surfaceStyle,
        }}
      >
        <div
          {...(isMobile ? sheet.dragHandlers : {})}
          style={isMobile ? { touchAction: 'none', cursor: 'grab' } : undefined}
        >
        {isMobile && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '0.65rem 0 0.2rem', touchAction: 'none' }}>
            <div style={{ width: '44px', height: '5px', borderRadius: '999px', backgroundColor: isDark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.28)' }} />
          </div>
        )}

        <div
          style={{
            padding: isMobile ? '0.7rem 1.15rem 0.85rem' : '1.1rem 1.3rem',
            borderBottom: `1px solid ${border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '0.7rem',
                backgroundColor: accentBg,
                color: accentColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {tone === 'danger' ? <ShieldAlert size={19} /> : tone === 'success' ? <CheckCircle2 size={19} /> : <AlertTriangle size={19} />}
            </div>
            <div>
              <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: textPrimary }}>{title}</h4>
              {subtitle && (
                <p style={{ margin: '0.15rem 0 0', fontSize: '0.76rem', color: textSecondary }}>{subtitle}</p>
              )}
            </div>
          </div>
          {!isMobile && (
            <button
              type="button"
              disabled={busy}
              onClick={sheet.dismissSmoothly}
              aria-label="Tutup"
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '0.5rem',
                border: `1px solid ${border}`,
                backgroundColor: 'transparent',
                color: textSecondary,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={15} />
            </button>
          )}
        </div>
        </div>

        <div
          style={{
            padding: isMobile ? '0.95rem 1.15rem' : '1.15rem 1.3rem',
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.8rem',
            minHeight: 0,
            flex: 1,
          }}
        >
          {details.length > 0 && (
            <div
              style={{
                padding: '0.8rem 0.95rem',
                borderRadius: '0.75rem',
                backgroundColor: cardBg,
                border: `1px solid ${border}`,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.35rem',
                fontSize: '0.8rem',
              }}
            >
              {details.map((d, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem' }}>
                  <span style={{ color: textSecondary }}>{d.label}</span>
                  <strong
                    style={{
                      color:
                        d.tone === 'danger'
                          ? '#e11d48'
                          : d.tone === 'warning'
                            ? '#d97706'
                            : d.tone === 'success'
                              ? '#059669'
                              : textPrimary,
                      textAlign: 'right',
                    }}
                  >
                    {d.value}
                  </strong>
                </div>
              ))}
            </div>
          )}

          {impactList.length > 0 && (
            <div
              style={{
                padding: '0.75rem 0.95rem',
                borderRadius: '0.75rem',
                backgroundColor: accentBg,
                border: `1px solid ${accentColor}44`,
                fontSize: '0.78rem',
                color: textPrimary,
                lineHeight: 1.5,
              }}
            >
              <strong style={{ display: 'block', marginBottom: '0.25rem', color: accentColor }}>
                Dampak Langsung Tindakan:
              </strong>
              <ul style={{ margin: 0, paddingLeft: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                {impactList.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {onReasonChange && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.76rem', fontWeight: 700, color: textPrimary }}>
                {reasonLabel} {requireReason ? <span style={{ color: '#e11d48' }}>*</span> : '(opsional)'}
              </label>
              <textarea
                rows={3}
                value={reasonValue}
                onChange={(e) => onReasonChange(e.target.value)}
                placeholder={reasonPlaceholder}
                style={{
                  width: '100%',
                  padding: '0.65rem 0.8rem',
                  borderRadius: '0.65rem',
                  border: `1px solid ${reasonInvalid ? '#e11d48' : border}`,
                  backgroundColor: cardBg,
                  color: textPrimary,
                  fontSize: '0.82rem',
                  resize: 'vertical',
                  boxSizing: 'border-box',
                }}
              />
              {reasonInvalid && (
                <span style={{ fontSize: '0.72rem', color: '#e11d48' }}>
                  Alasan resmi wajib diisi untuk tindakan berdampak tinggi ini.
                </span>
              )}
            </div>
          )}
        </div>

        <div
          style={{
            padding: isMobile ? '0.8rem 1.15rem calc(20px + env(safe-area-inset-bottom, 0px))' : '0.85rem 1.3rem',
            borderTop: `1px solid ${border}`,
            display: 'flex',
            gap: '0.6rem',
            justifyContent: isMobile ? 'stretch' : 'flex-end',
          }}
        >
          <button
            type="button"
            disabled={busy}
            onClick={sheet.dismissSmoothly}
            style={{
              flex: isMobile ? 1 : undefined,
              minHeight: '44px',
              padding: '0 1rem',
              borderRadius: '0.65rem',
              border: `1px solid ${border}`,
              backgroundColor: 'transparent',
              color: textSecondary,
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy || reasonInvalid}
            onClick={onConfirm}
            style={{
              flex: isMobile ? 1.3 : undefined,
              minHeight: '44px',
              padding: '0 1.15rem',
              borderRadius: '0.65rem',
              border: 'none',
              backgroundColor: accentColor,
              color: '#ffffff',
              opacity: busy || reasonInvalid ? 0.55 : 1,
              fontSize: '0.82rem',
              fontWeight: 800,
              cursor: busy || reasonInvalid ? 'not-allowed' : 'pointer',
            }}
          >
            {busy ? 'Memproses...' : confirmLabel}
          </button>
        </div>
        {isMobile && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: '100%',
              height: '64px',
              backgroundColor: bg,
            }}
          />
        )}
      </div>
    </div>
  );
};
