import { CookiePreferences } from '../monetization/CookiePreferences';
import React from 'react';
import { isOnActiveCustomDomain } from '../custom-domain/hostContext';
import { resolveStorefrontBrandingPolicy } from './storefrontBrandingTier';

export interface StorefrontAttributionFooterProps {
  plan?: string | null;
  storeTitle?: string | null;
  storeSlug?: string | null;
  compact?: boolean;
  onReportStore?: () => void;
}

const CURRENT_YEAR = new Date().getFullYear();

export const StorefrontAttributionFooter: React.FC<StorefrontAttributionFooterProps> = ({
  plan,
  storeTitle,
  storeSlug,
  compact = false,
  onReportStore,
}) => {
  const policy = resolveStorefrontBrandingPolicy({
    plan,
    isCustomDomain: isOnActiveCustomDomain(storeSlug),
  });
  const displayStore = (storeTitle || '').trim() || 'Katalog Resmi';
  const year = CURRENT_YEAR;

  return (
    <footer
      className="catavor-storefront-footer"
      data-branding-tier={policy.tier}
      style={{
        width: '100%',
        marginTop: compact ? '1.35rem' : '2.25rem',
        padding: compact ? '1rem 0.25rem 0.5rem' : '1.25rem 0 0.75rem',
        borderTop: '1px solid var(--border-light)',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: compact ? 'center' : 'space-between',
        gap: compact ? '0.45rem 0.85rem' : '0.6rem 1.25rem',
        fontSize: compact ? '0.72rem' : '0.76rem',
        backgroundColor: 'var(--bg-deep)',
        color: 'var(--text-muted)',
        lineHeight: 1.5,
      }}
    >
      <span style={{ fontWeight: 500 }}>
        &copy; {year}{' '}
        <strong style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
          {displayStore}
        </strong>
      </span>

      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: '0.65rem',
        }}
      >
        <CookiePreferences />
        {policy.showFooterPlatformAttribution && policy.footerAttributionPrefix && (
          <a
            href="/"
            className="catavor-attribution-action"
            title="Catavor - Platform Katalog Digital"
            style={{
              color: 'var(--text-muted)',
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.28rem',
              transition: 'color 0.15s ease',
            }}
          >
            <span>{policy.footerAttributionPrefix}</span>
            <strong style={{ color: 'var(--text-secondary)', fontWeight: 700 }}>Catavor</strong>
          </a>
        )}
        {!policy.showFooterPlatformAttribution && onReportStore && (
          <button
            type="button"
            className="catavor-attribution-action"
            onClick={onReportStore}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              display: 'inline-flex',
              alignItems: 'center',
              color: 'var(--text-muted)',
              fontSize: 'inherit',
              fontWeight: 500,
              cursor: 'pointer',
              textDecoration: 'underline',
              textUnderlineOffset: '3px',
            }}
          >
            Laporkan Penyalahgunaan
          </button>
        )}
      </div>
    </footer>
  );
};
