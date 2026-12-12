import React from 'react';

export interface StorefrontSkeletonGateProps {
  slug?: string | null;
  formFactor: 'mobile' | 'tablet' | 'desktop';
  mode?: 'catalog' | 'detail' | 'about';
  hideHeader?: boolean;
}

function readFastStoreTitle(slug?: string | null): string | null {
  if (typeof document === 'undefined' || !slug) return null;
  const cleanSlug = slug.trim().toLowerCase();
  try {
    const meta = document.querySelector('meta[name="catavor-store-title"]');
    if (meta) {
      const mSlug = (meta.getAttribute('data-slug') || '').trim().toLowerCase();
      if (!mSlug || mSlug === cleanSlug) {
        const val = (meta.getAttribute('content') || '').trim();
        if (val) return val;
      }
    }
  } catch {}
  try {
    const raw = window.localStorage?.getItem(`catavor_store_${cleanSlug}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      const val = String(parsed?.store_title || '').trim();
      if (val) return val;
    }
  } catch {}
  return null;
}

function readFastStoreLogo(slug?: string | null): string | null {
  if (typeof document === 'undefined' || !slug) return null;
  const cleanSlug = slug.trim().toLowerCase();
  try {
    const meta = document.querySelector('meta[name="catavor-store-logo"]');
    if (meta) {
      const mSlug = (meta.getAttribute('data-slug') || '').trim().toLowerCase();
      if (!mSlug || mSlug === cleanSlug) {
        const val = (meta.getAttribute('content') || '').trim();
        if (val && val !== 'null' && val !== 'undefined') return val;
      }
    }
  } catch {}
  try {
    const raw = window.localStorage?.getItem(`catavor_store_${cleanSlug}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      const val = String(parsed?.store_logo_url || '').trim();
      if (val && val !== 'null' && val !== 'undefined') return val;
    }
  } catch {}
  return null;
}

const SHIMMER_ANIMATION = 'catavorShellShimmer 1.4s ease-in-out infinite';

const ShimmerBlock: React.FC<{
  width?: string;
  height?: string;
  aspectRatio?: string;
  borderRadius?: string;
  tone?: 'soft' | 'medium' | 'strong';
  flexShrink?: number;
}> = ({
  width = '100%',
  height,
  aspectRatio,
  borderRadius = '6px',
  tone = 'medium',
  flexShrink,
}) => {
  const bg =
    tone === 'strong'
      ? 'var(--border-light, rgba(148, 163, 184, 0.24))'
      : tone === 'soft'
        ? 'var(--border-light, rgba(148, 163, 184, 0.16))'
        : 'var(--border-light, rgba(148, 163, 184, 0.2))';
  return (
    <div
      style={{
        width,
        height,
        aspectRatio,
        borderRadius,
        backgroundColor: bg,
        animation: SHIMMER_ANIMATION,
        flexShrink,
      }}
    />
  );
};

/**
 * Dependency-free in-flow skeleton fallback used across `/:slug` catalog, detail, and about views
 * so public storefront routes paint matching chrome + shimmer surfaces immediately
 * instead of flashing a blocking full-screen splash screen.
 */
export const StorefrontSkeletonGate: React.FC<StorefrontSkeletonGateProps> = ({
  slug,
  formFactor,
  mode = 'catalog',
  hideHeader = false,
}) => {
  const storeTitle = readFastStoreTitle(slug);
  const storeLogo = readFastStoreLogo(slug);
  const maxWidth = formFactor === 'desktop' ? '1280px' : formFactor === 'tablet' ? '1024px' : '100%';
  const paddingX = formFactor === 'desktop' ? '2rem' : formFactor === 'tablet' ? '1.25rem' : '0.85rem';
  const gridCols =
    formFactor === 'desktop'
      ? 'repeat(4, minmax(0, 1fr))'
      : formFactor === 'tablet'
        ? 'repeat(3, minmax(0, 1fr))'
        : 'repeat(2, minmax(0, 1fr))';
  const cardCount = formFactor === 'desktop' ? 8 : formFactor === 'tablet' ? 6 : 4;
  const isDetail = mode === 'detail';
  const isAbout = mode === 'about';
  const ariaLabel = isDetail
    ? 'Memuat detail produk'
    : isAbout
      ? 'Memuat informasi profil katalog'
      : 'Memuat etalase katalog';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={ariaLabel}
      data-storefront-skeleton-gate="true"
      data-skeleton-mode={mode}
      data-form-factor={formFactor}
      style={{
        minHeight: hideHeader ? '60vh' : '100vh',
        backgroundColor: 'var(--bg-deep, #f8fafc)',
        color: 'var(--text-primary, #0f172a)',
        fontFamily: "var(--font-body, 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif)",
        boxSizing: 'border-box',
      }}
    >
      <style>{`
        @keyframes catavorShellShimmer {
          0% { opacity: 0.45; }
          50% { opacity: 0.85; }
          100% { opacity: 0.45; }
        }
      `}</style>

      {!hideHeader && (
        <header
          style={{
            borderBottom: '1px solid var(--border-light, rgba(148, 163, 184, 0.2))',
            backgroundColor: 'var(--bg-card, #ffffff)',
            padding: formFactor === 'mobile' ? '0.7rem 0.85rem' : '0.85rem 1.5rem',
          }}
        >
          <div
            style={{
              maxWidth,
              margin: '0 auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
              {storeLogo ? (
                <img
                  src={storeLogo}
                  alt={storeTitle || ''}
                  width={34}
                  height={34}
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '0.65rem',
                    objectFit: 'cover',
                    flexShrink: 0,
                    border: '1px solid var(--border-light, rgba(148, 163, 184, 0.25))',
                  }}
                />
              ) : (
                <ShimmerBlock width="34px" height="34px" borderRadius="0.65rem" flexShrink={0} />
              )}
              {storeTitle ? (
                <span
                  style={{
                    fontWeight: 800,
                    fontSize: formFactor === 'mobile' ? '0.98rem' : '1.08rem',
                    color: 'var(--text-primary, #0f172a)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {storeTitle}
                </span>
              ) : (
                <ShimmerBlock
                  width={formFactor === 'mobile' ? '130px' : '180px'}
                  height="18px"
                  tone="strong"
                />
              )}
            </div>
            <ShimmerBlock
              width={formFactor === 'mobile' ? '36px' : '84px'}
              height="36px"
              borderRadius="0.55rem"
            />
          </div>
        </header>
      )}

      {isDetail ? (
        <main
          style={{
            maxWidth: formFactor === 'desktop' ? '1160px' : maxWidth,
            margin: '0 auto',
            padding: `${formFactor === 'mobile' ? '0.9rem' : '1.5rem'} ${paddingX} 2.75rem`,
            boxSizing: 'border-box',
          }}
        >
          <div style={{ marginBottom: formFactor === 'mobile' ? '0.85rem' : '1.25rem' }}>
            <ShimmerBlock width="148px" height="32px" borderRadius="999px" />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: formFactor === 'mobile' ? '1fr' : 'minmax(0, 1.05fr) minmax(0, 1fr)',
              gap: formFactor === 'desktop' ? '2rem' : '1.25rem',
              alignItems: 'start',
            }}
          >
            {/* Gallery Column Skeleton */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div
                style={{
                  borderRadius: '1rem',
                  border: '1px solid var(--border-light, rgba(148, 163, 184, 0.2))',
                  backgroundColor: 'var(--bg-card, #ffffff)',
                  overflow: 'hidden',
                }}
              >
                <ShimmerBlock aspectRatio="1 / 1" borderRadius="0" tone="soft" />
              </div>
              <div style={{ display: 'flex', gap: '0.55rem' }}>
                {[0, 1, 2, 3].map((thumb) => (
                  <ShimmerBlock
                    key={thumb}
                    width={formFactor === 'mobile' ? '52px' : '64px'}
                    height={formFactor === 'mobile' ? '52px' : '64px'}
                    borderRadius="0.6rem"
                    tone="soft"
                  />
                ))}
              </div>
            </div>

            {/* Detail Content Column Skeleton */}
            <div
              style={{
                borderRadius: '1rem',
                border: '1px solid var(--border-light, rgba(148, 163, 184, 0.2))',
                backgroundColor: 'var(--bg-card, #ffffff)',
                padding: formFactor === 'mobile' ? '1rem' : '1.5rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.85rem',
              }}
            >
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <ShimmerBlock width="84px" height="22px" borderRadius="999px" />
                <ShimmerBlock width="72px" height="22px" borderRadius="999px" tone="soft" />
              </div>
              <ShimmerBlock width="88%" height={formFactor === 'mobile' ? '22px' : '28px'} tone="strong" />
              <ShimmerBlock width="46%" height={formFactor === 'mobile' ? '24px' : '30px'} tone="strong" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', paddingTop: '0.25rem' }}>
                <ShimmerBlock width="100%" height="12px" tone="soft" />
                <ShimmerBlock width="94%" height="12px" tone="soft" />
                <ShimmerBlock width="68%" height="12px" tone="soft" />
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: '0.6rem',
                  paddingTop: '0.35rem',
                }}
              >
                <ShimmerBlock height="52px" borderRadius="0.65rem" tone="soft" />
                <ShimmerBlock height="52px" borderRadius="0.65rem" tone="soft" />
              </div>
              <div style={{ display: 'flex', gap: '0.65rem', paddingTop: '0.45rem' }}>
                <ShimmerBlock height="44px" borderRadius="0.75rem" tone="strong" />
                <ShimmerBlock width={formFactor === 'mobile' ? '44%' : '40%'} height="44px" borderRadius="0.75rem" />
              </div>
            </div>
          </div>
        </main>
      ) : isAbout ? (
        <main
          style={{
            maxWidth,
            margin: '0 auto',
            padding: `${formFactor === 'mobile' ? '1rem' : '1.5rem'} ${paddingX} 2.5rem`,
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            gap: formFactor === 'mobile' ? '0.85rem' : '1.25rem',
          }}
        >
          <div
            style={{
              borderRadius: '1rem',
              border: '1px solid var(--border-light, rgba(148, 163, 184, 0.2))',
              backgroundColor: 'var(--bg-card, #ffffff)',
              padding: formFactor === 'mobile' ? '1.15rem' : '1.5rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <ShimmerBlock
                width={formFactor === 'mobile' ? '48px' : '56px'}
                height={formFactor === 'mobile' ? '48px' : '56px'}
                borderRadius="0.85rem"
                flexShrink={0}
              />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <ShimmerBlock width="48%" height="18px" tone="strong" />
                <ShimmerBlock width="72%" height="12px" tone="soft" />
              </div>
            </div>
            <ShimmerBlock width="92%" height="12px" tone="soft" />
            <ShimmerBlock width="78%" height="12px" tone="soft" />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: formFactor === 'mobile' ? '1fr' : 'repeat(2, minmax(0, 1fr))',
              gap: formFactor === 'mobile' ? '0.75rem' : '1rem',
            }}
          >
            {[0, 1].map((idx) => (
              <div
                key={idx}
                style={{
                  borderRadius: '0.9rem',
                  border: '1px solid var(--border-light, rgba(148, 163, 184, 0.2))',
                  backgroundColor: 'var(--bg-card, #ffffff)',
                  padding: formFactor === 'mobile' ? '1rem' : '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                }}
              >
                <ShimmerBlock width="40%" height="13px" tone="strong" />
                <ShimmerBlock width="85%" height="12px" tone="soft" />
                <ShimmerBlock width="62%" height="12px" tone="soft" />
              </div>
            ))}
          </div>
        </main>
      ) : (
        <main
          style={{
            maxWidth,
            margin: '0 auto',
            padding: `${formFactor === 'mobile' ? '1rem' : '1.5rem'} ${paddingX} 2.5rem`,
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              borderRadius: '1rem',
              border: '1px solid var(--border-light, rgba(148, 163, 184, 0.2))',
              backgroundColor: 'var(--bg-card, #ffffff)',
              padding: formFactor === 'mobile' ? '1rem' : '1.5rem',
              marginBottom: '1.15rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.9rem',
            }}
          >
            <ShimmerBlock
              width={formFactor === 'mobile' ? '48px' : '64px'}
              height={formFactor === 'mobile' ? '48px' : '64px'}
              borderRadius="0.9rem"
              flexShrink={0}
            />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <ShimmerBlock width="45%" height="18px" tone="strong" />
              <ShimmerBlock width="70%" height="12px" borderRadius="5px" tone="soft" />
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: gridCols,
              gap: formFactor === 'mobile' ? '0.75rem' : '1.1rem',
            }}
          >
            {Array.from({ length: cardCount }).map((_, idx) => (
              <div
                key={idx}
                style={{
                  borderRadius: '0.9rem',
                  border: '1px solid var(--border-light, rgba(148, 163, 184, 0.2))',
                  backgroundColor: 'var(--bg-card, #ffffff)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <ShimmerBlock aspectRatio="1 / 1" borderRadius="0" tone="soft" />
                <div style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <ShimmerBlock width="38%" height="10px" borderRadius="4px" tone="soft" />
                  <ShimmerBlock width="82%" height="14px" borderRadius="4px" tone="strong" />
                  <ShimmerBlock width="52%" height="13px" borderRadius="4px" />
                </div>
              </div>
            ))}
          </div>
        </main>
      )}
    </div>
  );
};

export default StorefrontSkeletonGate;
