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
  const showAttribution = Boolean(policy.showFooterPlatformAttribution && policy.footerAttributionPrefix);
  const showReport = !policy.showFooterPlatformAttribution && Boolean(onReportStore);

  return (
    <footer
      className={compact ? 'catavor-storefront-footer catavor-storefront-footer--compact' : 'catavor-storefront-footer'}
      data-branding-tier={policy.tier}
      data-compact={compact ? 'true' : undefined}
    >
      <div className="catavor-storefront-footer__copy">
        <span>&copy; {year}</span>{' '}
        <strong>{displayStore}</strong>
      </div>

      <div className="catavor-storefront-footer__meta">
        <CookiePreferences />
        {showAttribution && (
          <a
            href="/"
            className="catavor-attribution-action catavor-storefront-footer__brand-link"
            title="Catavor - Platform Katalog Digital"
          >
            <span>{policy.footerAttributionPrefix}</span>
            <strong>Catavor</strong>
          </a>
        )}
        {showReport && (
          <button
            type="button"
            className="catavor-attribution-action catavor-storefront-footer__report-btn"
            onClick={onReportStore}
          >
            Laporkan Penyalahgunaan
          </button>
        )}
      </div>
    </footer>
  );
};
