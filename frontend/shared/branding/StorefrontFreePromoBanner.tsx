import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { isOnActiveCustomDomain } from '../custom-domain/hostContext';
import { shouldShowFreePromoBanner } from './storefrontFreePromo';

export interface StorefrontFreePromoBannerProps {
  plan?: string | null;
  storeTitle?: string | null;
  storeSlug?: string | null;
  dormancyStatus?: string | null;
  isSuspended?: boolean;
  isBlacklisted?: boolean;
  isPreviewMode?: boolean;
  variant?: 'desktop' | 'tablet' | 'mobile';
  onCreateCatalog?: () => void;
  style?: React.CSSProperties;
}

export const StorefrontFreePromoBanner: React.FC<StorefrontFreePromoBannerProps> = ({
  plan,
  storeTitle,
  storeSlug,
  dormancyStatus,
  isSuspended = false,
  isBlacklisted = false,
  isPreviewMode = false,
  variant = 'desktop',
  onCreateCatalog,
  style,
}) => {
  const eligible = shouldShowFreePromoBanner({
    plan,
    isCustomDomain: isOnActiveCustomDomain(storeSlug),
    isPreviewMode,
    isSuspended,
    dormancyStatus,
    isBlacklisted,
  });

  if (!eligible) return null;

  const isMobile = variant === 'mobile';
  const isTablet = variant === 'tablet';
  const handleAction = () => {
    if (onCreateCatalog) {
      onCreateCatalog();
      return;
    }
    if (typeof window !== 'undefined') {
      window.location.assign('/register');
    }
  };

  return (
    <aside
      aria-label="Buat katalog digital gratis di Catavor"
      data-testid="storefront-free-promo-banner"
      data-promo-placement="below-grid"
      data-promo-variant={variant}
      className="glass-panel mobile-promo-banner animate-fade-in"
      style={{
        width: '100%',
        boxSizing: 'border-box',
        padding: isMobile ? '0.7rem 0.9rem' : isTablet ? '0.8rem 1.15rem' : '0.85rem 1.25rem',
        borderRadius: isMobile ? '0.75rem' : '0.85rem',
        background: 'linear-gradient(135deg, var(--primary-glow) 0%, var(--bg-card) 100%)',
        border: '1px solid var(--border-light)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: isMobile ? 'wrap' : 'nowrap',
        gap: isMobile ? '0.65rem' : '1rem',
        marginTop: isMobile ? '1.1rem' : '1.5rem',
        marginBottom: 0,
        boxShadow: '0 4px 18px var(--primary-glow)',
        backdropFilter: 'blur(12px)',
        transition: 'all 0.25s ease',
        ...style,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '0.55rem' : '0.75rem', flex: '1 1 200px', minWidth: 0 }}>
        <div
          style={{
            width: isMobile ? '32px' : '34px',
            height: isMobile ? '32px' : '34px',
            borderRadius: '50%',
            backgroundColor: 'var(--btn-secondary-bg)',
            border: '1px solid var(--border-light)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--primary-strong, var(--primary))',
            flexShrink: 0,
          }}
        >
          <Sparkles size={isMobile ? 14 : 16} />
        </div>
        <div
          style={{
            fontSize: isMobile ? '0.76rem' : '0.86rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.4,
            minWidth: 0,
            flex: 1,
          }}
        >
          <span>
            Ingin membuat katalog digital seperti{' '}
            <strong style={{ color: 'var(--text-primary)', fontWeight: 800 }}>
              {(storeTitle || '').trim() || 'toko ini'}
            </strong>
            ?
          </span>
        </div>
      </div>

      <button
        type="button"
        className="mobile-promo-cta"
        onClick={handleAction}
        style={{
          minHeight: isMobile || isTablet ? '44px' : '38px',
          padding: isMobile ? '0.5rem 0.9rem' : '0.5rem 1.15rem',
          fontSize: isMobile ? '0.74rem' : '0.82rem',
          fontWeight: 800,
          borderRadius: isMobile ? '0.55rem' : '0.6rem',
          backgroundColor: 'var(--primary)',
          backgroundImage: 'linear-gradient(135deg, var(--primary) 0%, var(--primary-hover) 100%)',
          color: 'var(--on-primary, #ffffff)',
          border: 'none',
          cursor: 'pointer',
          whiteSpace: 'nowrap',
          boxShadow: '0 2px 10px var(--primary-glow)',
          transition: 'all 0.2s ease',
          flexShrink: 0,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: isMobile ? '0.28rem' : '0.35rem',
        }}
      >
        <span>Buat Katalog Gratis</span>
        <ArrowRight size={isMobile ? 13 : 14} style={{ flexShrink: 0 }} />
      </button>
    </aside>
  );
};
