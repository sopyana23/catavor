import React from 'react';
import { Layers, Plus } from 'lucide-react';

export interface SharedCatalogEmptyStateProps {
  device: 'desktop' | 'tablet' | 'mobile';
  storeTitle?: string | null;
  canCreate?: boolean;
  aboutHref?: string;
  onCreate?: () => void;
  createLabel?: string;
}

/**
 * Shared high-contrast, theme-reactive empty-catalog card aligned cleanly
 * across Desktop, Tablet, and Mobile storefronts using active CSS theme tokens.
 */
export const SharedCatalogEmptyState: React.FC<SharedCatalogEmptyStateProps> = ({
  device,
  storeTitle,
  canCreate = false,
  onCreate,
  aboutHref,
  createLabel = 'Tambah Produk Pertama',
}) => {
  const isMobile = device === 'mobile';
  const isTablet = device === 'tablet';

  const circleSize = isMobile ? 60 : isTablet ? 68 : 74;
  const iconSize = isMobile ? 28 : isTablet ? 32 : 36;

  return (
    <div
      className="glass-panel animate-fade-in"
      style={{
        padding: isMobile ? '2.75rem 1.25rem' : isTablet ? '4rem 2rem' : '4.25rem 2rem',
        textAlign: 'center',
        borderRadius: isMobile ? '1rem' : isTablet ? '1.15rem' : '1.25rem',
        border: '1px solid var(--border-light, #e2e8f0)',
        background: 'var(--card-bg-gradient, var(--bg-card, #ffffff))',
        boxShadow: 'var(--shadow-premium, 0 8px 24px rgba(15, 23, 42, 0.06))',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isMobile ? '1rem' : '1.15rem',
        margin: isMobile ? '1.25rem 0 1rem 0' : isTablet ? '1rem 0 0 0' : undefined,
      }}
    >
      <div
        style={{
          width: `${circleSize}px`,
          height: `${circleSize}px`,
          borderRadius: '50%',
          backgroundColor: 'color-mix(in srgb, var(--primary, #2563eb) 12%, var(--bg-card, #ffffff))',
          border: '2px solid color-mix(in srgb, var(--primary, #2563eb) 30%, var(--border-light, #cbd5e1))',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--primary, #2563eb)',
          boxShadow: '0 0 20px var(--primary-glow, rgba(37, 99, 235, 0.14))',
        }}
      >
        <Layers size={iconSize} />
      </div>

      <div>
        <h3
          style={{
            fontSize: isMobile ? '1.15rem' : isTablet ? '1.3rem' : '1.45rem',
            fontWeight: 800,
            color: 'var(--text-primary, #0f172a)',
            margin: '0 0 0.45rem 0',
          }}
        >
          Katalog Masih Kosong
        </h3>
        <p
          style={{
            fontSize: isMobile ? '0.8rem' : '0.9rem',
            color: 'var(--text-secondary, #475569)',
            maxWidth: isMobile ? '320px' : '460px',
            margin: '0 auto',
            lineHeight: 1.55,
          }}
        >
          Katalog{' '}
          <strong style={{ color: 'var(--text-primary, #0f172a)' }}>
            {storeTitle || 'ini'}
          </strong>{' '}
          belum memiliki item. Silakan kembali lagi nanti.
        </p>
      </div>

      {!canCreate && aboutHref && (
        <a href={aboutHref} className="btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, paddingInline: '1rem', fontSize: '0.85rem', fontWeight: 700 }}>
          Tentang Kami
        </a>
      )}

      {canCreate && onCreate && (
        <button
          type="button"
          className="btn-primary"
          onClick={onCreate}
          style={{
            minHeight: '44px',
            padding: isMobile ? '0.6rem 1.25rem' : '0.75rem 1.55rem',
            fontSize: isMobile ? '0.8rem' : '0.88rem',
            fontWeight: 700,
            borderRadius: '0.65rem',
            marginTop: '0.35rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          <Plus size={16} />
          <span>{createLabel}</span>
        </button>
      )}
    </div>
  );
};
