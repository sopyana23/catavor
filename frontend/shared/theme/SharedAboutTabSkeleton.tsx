import React from 'react';

export interface SharedAboutTabSkeletonProps {
  variant?: 'desktop' | 'tablet' | 'mobile';
}

/**
 * In-shell skeleton placeholder rendered inside the About tab Suspense boundary
 * so switching tabs preserves header/navigation without flashing a full-page splash gate.
 */
export const SharedAboutTabSkeleton: React.FC<SharedAboutTabSkeletonProps> = ({
  variant = 'desktop',
}) => {
  const isCompact = variant === 'mobile';
  return (
    <div
      role="status"
      aria-label="Memuat informasi profil katalog"
      style={{
        padding: isCompact ? '0.85rem 0.75rem 2rem' : '1.25rem 0',
        display: 'flex',
        flexDirection: 'column',
        gap: isCompact ? '0.85rem' : '1.25rem',
        width: '100%',
      }}
    >
      <div
        className="glass-panel"
        style={{
          padding: isCompact ? '1.15rem' : '1.5rem',
          borderRadius: '1rem',
          border: '1px solid var(--border-light)',
          background: 'var(--card-bg-gradient, var(--bg-card))',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div
            style={{
              width: isCompact ? '48px' : '56px',
              height: isCompact ? '48px' : '56px',
              borderRadius: '0.85rem',
              backgroundColor: 'var(--bg-deep)',
              flexShrink: 0,
            }}
          />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <div style={{ height: '18px', width: '48%', borderRadius: '6px', backgroundColor: 'var(--bg-deep)' }} />
            <div style={{ height: '12px', width: '72%', borderRadius: '6px', backgroundColor: 'var(--bg-deep)' }} />
          </div>
        </div>
        <div style={{ height: '12px', width: '92%', borderRadius: '6px', backgroundColor: 'var(--bg-deep)', marginTop: '0.25rem' }} />
        <div style={{ height: '12px', width: '78%', borderRadius: '6px', backgroundColor: 'var(--bg-deep)' }} />
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isCompact ? '1fr' : 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: isCompact ? '0.75rem' : '1rem',
        }}
      >
        {[1, 2].map((idx) => (
          <div
            key={idx}
            className="glass-panel"
            style={{
              padding: isCompact ? '1rem' : '1.25rem',
              borderRadius: '0.9rem',
              border: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-card)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
            }}
          >
            <div style={{ height: '13px', width: '40%', borderRadius: '5px', backgroundColor: 'var(--bg-deep)' }} />
            <div style={{ height: '12px', width: '85%', borderRadius: '5px', backgroundColor: 'var(--bg-deep)' }} />
            <div style={{ height: '12px', width: '62%', borderRadius: '5px', backgroundColor: 'var(--bg-deep)' }} />
          </div>
        ))}
      </div>
    </div>
  );
};
