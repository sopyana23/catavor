import React from 'react';

export interface StorefrontSkeletonGateProps {
  slug?: string | null;
  formFactor: 'mobile' | 'tablet' | 'desktop';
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

/**
 * Dependency-free in-flow skeleton fallback used by App.tsx Suspense on `/:slug`
 * so public catalog routes immediately paint storefront chrome + shimmer cards
 * instead of flashing a full-screen centered splash screen.
 */
export const StorefrontSkeletonGate: React.FC<StorefrontSkeletonGateProps> = ({
  slug,
  formFactor,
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

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Memuat etalase katalog"
      data-storefront-skeleton-gate="true"
      data-form-factor={formFactor}
      style={{
        minHeight: '100vh',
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

      {/* Top Navigation Bar Skeleton */}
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
              <div
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '0.65rem',
                  backgroundColor: 'var(--border-light, rgba(148, 163, 184, 0.2))',
                  animation: 'catavorShellShimmer 1.4s ease-in-out infinite',
                  flexShrink: 0,
                }}
              />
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
              <div
                style={{
                  width: formFactor === 'mobile' ? '130px' : '180px',
                  height: '18px',
                  borderRadius: '6px',
                  backgroundColor: 'var(--border-light, rgba(148, 163, 184, 0.24))',
                  animation: 'catavorShellShimmer 1.4s ease-in-out infinite',
                }}
              />
            )}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <div
              style={{
                width: formFactor === 'mobile' ? '36px' : '84px',
                height: '36px',
                borderRadius: '0.55rem',
                backgroundColor: 'var(--border-light, rgba(148, 163, 184, 0.2))',
                animation: 'catavorShellShimmer 1.4s ease-in-out infinite',
              }}
            />
          </div>
        </div>
      </header>

      {/* Main Content Skeleton: Filter + Shimmer Product Grid */}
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
          <div
            style={{
              width: formFactor === 'mobile' ? '48px' : '64px',
              height: formFactor === 'mobile' ? '48px' : '64px',
              borderRadius: '0.9rem',
              backgroundColor: 'var(--border-light, rgba(148, 163, 184, 0.2))',
              animation: 'catavorShellShimmer 1.4s ease-in-out infinite',
              flexShrink: 0,
            }}
          />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div
              style={{
                height: '18px',
                width: '45%',
                borderRadius: '6px',
                backgroundColor: 'var(--border-light, rgba(148, 163, 184, 0.24))',
                animation: 'catavorShellShimmer 1.4s ease-in-out infinite',
              }}
            />
            <div
              style={{
                height: '12px',
                width: '70%',
                borderRadius: '5px',
                backgroundColor: 'var(--border-light, rgba(148, 163, 184, 0.16))',
                animation: 'catavorShellShimmer 1.4s ease-in-out infinite',
              }}
            />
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
              <div
                style={{
                  width: '100%',
                  aspectRatio: '1 / 1',
                  backgroundColor: 'var(--border-light, rgba(148, 163, 184, 0.16))',
                  animation: 'catavorShellShimmer 1.4s ease-in-out infinite',
                }}
              />
              <div style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <div
                  style={{
                    height: '10px',
                    width: '38%',
                    borderRadius: '4px',
                    backgroundColor: 'var(--border-light, rgba(148, 163, 184, 0.18))',
                    animation: 'catavorShellShimmer 1.4s ease-in-out infinite',
                  }}
                />
                <div
                  style={{
                    height: '14px',
                    width: '82%',
                    borderRadius: '4px',
                    backgroundColor: 'var(--border-light, rgba(148, 163, 184, 0.24))',
                    animation: 'catavorShellShimmer 1.4s ease-in-out infinite',
                  }}
                />
                <div
                  style={{
                    height: '13px',
                    width: '52%',
                    borderRadius: '4px',
                    backgroundColor: 'var(--border-light, rgba(148, 163, 184, 0.2))',
                    animation: 'catavorShellShimmer 1.4s ease-in-out infinite',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
};

export default StorefrontSkeletonGate;
