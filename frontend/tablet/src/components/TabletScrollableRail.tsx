import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface TabletScrollableRailProps {
  children: React.ReactNode;
  ariaLabel?: string;
  role?: string;
  fadeColor?: string;
  gap?: string;
  onOverflowChange?: (hasOverflow: boolean) => void;
}

/**
 * Pembungkus horizontal scrollable rail ramah sentuhan (touch target 44px)
 * dengan indikator fade + tombol geser kiri/kanan agar tab tidak terpotong diam-diam.
 */
export const TabletScrollableRail: React.FC<TabletScrollableRailProps> = ({
  children,
  ariaLabel,
  role,
  fadeColor = 'var(--bg-card, #ffffff)',
  gap = '0.45rem',
  onOverflowChange,
}) => {
  const railRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const syncScrollState = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    const left = el.scrollLeft > 4;
    const right = maxScroll > 4 && el.scrollLeft < maxScroll - 4;
    setCanScrollLeft(left);
    setCanScrollRight(right);
    onOverflowChange?.(maxScroll > 4);
  }, [onOverflowChange]);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    syncScrollState();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncScrollState);
      ro.observe(el);
    }
    window.addEventListener('resize', syncScrollState);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', syncScrollState);
    };
  }, [syncScrollState, children]);

  const scrollByAmount = (delta: number) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByAmount(-240)}
          aria-label="Geser tab ke kiri"
          title="Geser ke kiri"
          style={{
            width: '44px',
            height: '44px',
            borderRadius: '999px',
            border: '1px solid var(--border-light, #cbd5e1)',
            backgroundColor: 'var(--bg-inset, #f8fafc)',
            color: 'var(--text-primary, #0f172a)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            cursor: 'pointer',
            boxShadow: '0 2px 6px rgba(15, 23, 42, 0.08)',
          }}
        >
          <ChevronLeft size={18} />
        </button>
      )}

      <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
        {canScrollLeft && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              bottom: 0,
              width: '28px',
              background: `linear-gradient(to right, ${fadeColor}, transparent)`,
              pointerEvents: 'none',
              zIndex: 2,
            }}
          />
        )}
        <div
          ref={railRef}
          role={role}
          aria-label={ariaLabel}
          onScroll={syncScrollState}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap,
            overflowX: 'auto',
            scrollBehavior: 'smooth',
            WebkitOverflowScrolling: 'touch',
            scrollbarWidth: 'thin',
            paddingBottom: '0.2rem',
          }}
        >
          {children}
        </div>
        {canScrollRight && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              right: 0,
              top: 0,
              bottom: 0,
              width: '32px',
              background: `linear-gradient(to left, ${fadeColor}, transparent)`,
              pointerEvents: 'none',
              zIndex: 2,
            }}
          />
        )}
      </div>

      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByAmount(240)}
          aria-label="Geser tab ke kanan"
          title="Geser ke kanan"
          style={{
            width: '44px',
            height: '44px',
            borderRadius: '999px',
            border: '1px solid var(--border-light, #cbd5e1)',
            backgroundColor: 'var(--bg-inset, #f8fafc)',
            color: 'var(--text-primary, #0f172a)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            cursor: 'pointer',
            boxShadow: '0 2px 6px rgba(15, 23, 42, 0.08)',
          }}
        >
          <ChevronRight size={18} />
        </button>
      )}
    </div>
  );
};
