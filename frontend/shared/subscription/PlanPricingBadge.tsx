import React from 'react';
import {
  formatRupiahPlain,
  resolvePlanPricing,
  type DynamicSubscriptionPlan,
} from './planHelpers';

export interface PlanPriceDisplayProps {
  plan?: Partial<DynamicSubscriptionPlan> | null;
  accentColor?: string;
  priceColor?: string;
  mutedColor?: string;
  size?: 'sm' | 'md' | 'lg';
  periodLabel?: string;
  freeLabel?: string;
}

export const PlanPriceDisplay: React.FC<PlanPriceDisplayProps> = ({
  plan,
  accentColor = '#0284c7',
  priceColor = '#0f172a',
  mutedColor = '#64748b',
  size = 'md',
  periodLabel = '/ bulan',
  freeLabel = 'Rp 0',
}) => {
  const pricing = resolvePlanPricing(plan);
  const mainFontSize = size === 'lg' ? '2.1rem' : size === 'sm' ? '0.92rem' : '1.45rem';
  const strikeFontSize = size === 'lg' ? '0.92rem' : size === 'sm' ? '0.72rem' : '0.82rem';
  const periodFontSize = size === 'lg' ? '0.84rem' : size === 'sm' ? '0.68rem' : '0.76rem';

  if (pricing.effectivePrice <= 0) {
    return (
      <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: '0.35rem', flexWrap: 'wrap' }}>
        <span style={{ fontSize: mainFontSize, fontWeight: 900, color: priceColor }}>
          {freeLabel}
        </span>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', alignItems: size === 'sm' ? 'flex-end' : 'flex-start' }}>
      {pricing.hasActivePromo && pricing.compareAtPrice > 0 && (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: strikeFontSize,
              color: mutedColor,
              textDecoration: 'line-through',
              fontWeight: 600,
            }}
          >
            {formatRupiahPlain(pricing.compareAtPrice)}
          </span>
          <span
            style={{
              fontSize: '0.65rem',
              fontWeight: 800,
              color: '#b91c1c',
              backgroundColor: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              padding: '0.1rem 0.42rem',
              borderRadius: '999px',
              whiteSpace: 'nowrap',
            }}
          >
            {pricing.promoBadge}
          </span>
        </div>
      )}

      <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: '0.32rem', flexWrap: 'wrap' }}>
        <span style={{ fontSize: mainFontSize, fontWeight: 900, color: accentColor, letterSpacing: '-0.02em' }}>
          {formatRupiahPlain(pricing.effectivePrice)}
        </span>
        {periodLabel && (
          <span style={{ fontSize: periodFontSize, color: mutedColor, fontWeight: 500 }}>
            {periodLabel}
          </span>
        )}
      </div>
    </div>
  );
};
