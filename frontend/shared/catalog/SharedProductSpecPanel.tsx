import React from 'react';
import { buildProductSpecifications } from './productSpecBuilder';

export interface SharedProductSpecPanelProps {
  item: any;
  variant: 'desktop' | 'tablet-sheet' | 'tablet-full' | 'mobile';
}

/**
 * Unified Public Product Specification Panel across Desktop, Tablet, and Mobile.
 * Displays scannable key metric cards on top followed by a clean structured attribute list.
 */
export const SharedProductSpecPanel: React.FC<SharedProductSpecPanelProps> = ({ item, variant }) => {
  const { sectionTitle, highlights, rows } = buildProductSpecifications(item);

  if (highlights.length === 0 && rows.length === 0) {
    return null;
  }

  const isDesktop = variant === 'desktop';
  const isMobile = variant === 'mobile';
  const isTabletFull = variant === 'tablet-full';

  const containerWrapperStyle: React.CSSProperties = isDesktop
    ? {
        borderTop: '1px solid var(--border-light)',
        borderBottom: '1px solid var(--border-light)',
        padding: '1.25rem 0',
        marginBottom: '1.5rem',
      }
    : isMobile
      ? {
          padding: '1rem',
          borderBottom: '1px solid var(--border-light)',
        }
      : {
          display: 'flex',
          flexDirection: 'column',
          gap: '0.7rem',
        };

  return (
    <section aria-label={sectionTitle} style={containerWrapperStyle}>
      <h3
        className="catavor-detail-section-heading"
        style={{
          fontSize: isDesktop ? '1.05rem' : '0.95rem',
          fontWeight: isTabletFull ? 800 : 700,
          color: 'var(--text-primary)',
          fontFamily: 'var(--font-heading)',
          margin: 0,
          marginBottom: highlights.length > 0 ? '0.8rem' : '0.65rem',
          letterSpacing: '-0.01em',
        }}
      >
        {sectionTitle}
      </h3>

      {/* Scannable Key Specification Metric Cards (2 to 4 items) */}
      {highlights.length > 0 && (
        <div
          data-testid="product-spec-highlights"
          style={{
            display: 'grid',
            gridTemplateColumns: isDesktop
              ? `repeat(${Math.min(highlights.length, 4)}, minmax(0, 1fr))`
              : isMobile
                ? 'repeat(2, minmax(0, 1fr))'
                : `repeat(${Math.min(highlights.length, 2)}, minmax(0, 1fr))`,
            gap: isMobile ? '0.5rem' : '0.65rem',
            marginBottom: '0.85rem',
          }}
        >
          {highlights.map((hl) => (
            <div
              key={hl.key}
              className="catavor-detail-spec-tile"
              style={{
                padding: isMobile ? '0.65rem 0.75rem' : '0.7rem 0.85rem',
                borderRadius: '0.65rem',
                backgroundColor: hl.accent ? 'var(--primary-glow)' : 'var(--bg-card)',
                border: hl.accent ? '1px solid color-mix(in srgb, var(--primary) 34%, transparent)' : '1px solid var(--border-light)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.2rem',
                minWidth: 0,
              }}
            >
              <span
                title={hl.label}
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.03em',
                  color: 'var(--text-secondary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {hl.label}
              </span>
              <span
                style={{
                  fontSize: isDesktop ? '0.9rem' : '0.84rem',
                  fontWeight: 800,
                  color: hl.accent ? 'var(--primary-strong, var(--primary))' : 'var(--text-primary)',
                  lineHeight: 1.3,
                  wordBreak: 'break-word',
                }}
              >
                {hl.value}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Full Structured Specification Table */}
      {rows.length > 0 && (
        <div
          data-testid="product-spec-rows"
          className="catavor-detail-spec-table"
          style={{
            display: isDesktop ? 'grid' : 'flex',
            ...(isDesktop
              ? {
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: '0 2rem',
                }
              : {
                  flexDirection: 'column' as const,
                }),
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-light)',
            borderRadius: '0.75rem',
            padding: isDesktop ? '0.5rem 1.25rem' : '0.25rem 0.95rem',
          }}
        >
          {rows.map((row, idx) => {
            const isLastSingleCol = !isDesktop && idx === rows.length - 1;
            return (
              <div
                key={row.key}
                style={{
                  display: 'grid',
                  gridTemplateColumns: isDesktop
                    ? 'minmax(125px, 155px) 1fr'
                    : isMobile
                      ? 'minmax(110px, 138px) 1fr'
                      : 'minmax(130px, 155px) 1fr',
                  gap: '0.75rem',
                  alignItems: 'baseline',
                  padding: isDesktop ? '0.58rem 0' : '0.55rem 0',
                  borderBottom: isLastSingleCol ? 'none' : '1px solid var(--border-light)',
                  fontSize: isDesktop ? '0.87rem' : '0.83rem',
                  lineHeight: 1.45,
                }}
              >
                <span style={{ color: 'var(--text-secondary)', fontWeight: 600, minWidth: 0 }}>
                  {row.label}
                </span>
                <span
                  style={{
                    fontWeight: 700,
                    color: row.highlight ? 'var(--primary-strong, var(--primary))' : 'var(--text-primary)',
                    textAlign: 'right',
                    wordBreak: 'break-word',
                    letterSpacing: '0.01em',
                  }}
                >
                  {row.value}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
