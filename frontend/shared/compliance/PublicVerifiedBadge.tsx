import React, { useState, useRef, useEffect } from 'react';
import { BadgeCheck } from 'lucide-react';

export interface PublicVerifiedBadgeProps {
  isVerified?: boolean | null;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  labelText?: string;
  compact?: boolean;
}

/**
 * Blue Pro Verified Badge with accessible hover/click tooltip for public catalog headers and About pages (QA #5).
 */
export const PublicVerifiedBadge: React.FC<PublicVerifiedBadgeProps> = ({
  isVerified,
  size = 'md',
  showLabel = false,
  labelText = 'Terverifikasi Pro',
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!isVerified) return null;

  const iconSize = size === 'lg' ? 18 : size === 'sm' ? 14 : 16;
  const tooltipText = 'Katalog Terverifikasi Pro — Langganan Pro aktif dan profil terverifikasi di Catavor.';

  return (
    <span
      ref={wrapRef}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        flexShrink: 0,
      }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        title={tooltipText}
        aria-label={tooltipText}
        aria-expanded={open}
        data-testid="public-pro-verified-badge"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: showLabel ? '0.28rem' : 0,
          padding: showLabel ? (compact ? '0.16rem 0.5rem' : '0.22rem 0.62rem') : '2px',
          borderRadius: '999px',
          border: showLabel ? '1px solid rgba(37, 99, 235, 0.28)' : 'none',
          backgroundColor: showLabel ? 'rgba(37, 99, 235, 0.12)' : 'transparent',
          color: '#2563eb',
          cursor: 'pointer',
          lineHeight: 1,
          fontSize: size === 'sm' ? '0.7rem' : '0.74rem',
          fontWeight: 700,
        }}
      >
        <BadgeCheck size={iconSize} strokeWidth={2.2} style={{ color: '#2563eb', flexShrink: 0 }} />
        {showLabel && <span style={{ color: '#2563eb', whiteSpace: 'nowrap' }}>{labelText}</span>}
      </button>

      {open && (
        <span
          role="tooltip"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1200,
            width: 'max-content',
            maxWidth: '230px',
            padding: '0.48rem 0.68rem',
            borderRadius: '0.6rem',
            backgroundColor: '#0f172a',
            color: '#f8fafc',
            border: '1px solid rgba(148, 163, 184, 0.28)',
            boxShadow: '0 10px 26px rgba(15, 23, 42, 0.35)',
            fontSize: '0.72rem',
            fontWeight: 500,
            lineHeight: 1.45,
            textAlign: 'left',
            pointerEvents: 'none',
          }}
        >
          <strong style={{ display: 'block', color: '#60a5fa', marginBottom: '2px', fontSize: '0.72rem' }}>
            Terverifikasi Pro
          </strong>
          Katalog ini berlangganan paket Pro aktif di Catavor.
        </span>
      )}
    </span>
  );
};
