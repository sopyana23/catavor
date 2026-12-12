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

interface FastLayoutHints {
  heroLayout: 'split' | 'centered' | 'compact';
  cardOrientation: 'vertical' | 'horizontal';
  cardRatio: 'square' | 'portrait' | 'landscape';
}

function readFastLayoutHints(slug?: string | null): FastLayoutHints {
  const defaults: FastLayoutHints = {
    heroLayout: 'split',
    cardOrientation: 'vertical',
    cardRatio: 'square',
  };
  if (typeof document === 'undefined' || !slug) return defaults;
  const cleanSlug = slug.trim().toLowerCase();
  const applyCfg = (cfg: any) => {
    if (!cfg || typeof cfg !== 'object') return;
    if (cfg.hero_layout === 'split' || cfg.hero_layout === 'centered' || cfg.hero_layout === 'compact') {
      defaults.heroLayout = cfg.hero_layout;
    }
    if (cfg.card_orientation === 'vertical' || cfg.card_orientation === 'horizontal') {
      defaults.cardOrientation = cfg.card_orientation;
    }
    if (cfg.card_ratio === 'square' || cfg.card_ratio === 'portrait' || cfg.card_ratio === 'landscape') {
      defaults.cardRatio = cfg.card_ratio;
    }
  };
  try {
    const meta = document.querySelector('meta[name="catavor-store-theme-config"]');
    if (meta) {
      const mSlug = (meta.getAttribute('data-slug') || '').trim().toLowerCase();
      if (!mSlug || mSlug === cleanSlug) {
        const rawCfg = (meta.getAttribute('content') || '').trim();
        if (rawCfg.startsWith('{')) applyCfg(JSON.parse(rawCfg));
      }
    }
  } catch {}
  try {
    const raw = window.localStorage?.getItem(`catavor_store_${cleanSlug}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      const cfg =
        typeof parsed?.theme_config === 'string' && parsed.theme_config.trim().startsWith('{')
          ? JSON.parse(parsed.theme_config)
          : parsed?.theme_config;
      applyCfg(cfg);
    }
  } catch {}
  try {
    const doc = document.documentElement;
    const h = doc.getAttribute('data-hero');
    const o = doc.getAttribute('data-card-orientation');
    const r = doc.getAttribute('data-card-ratio');
    applyCfg({ hero_layout: h, card_orientation: o, card_ratio: r });
  } catch {}
  return defaults;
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
  const layoutHints = readFastLayoutHints(slug);
  const paddingX = formFactor === 'desktop' ? '2rem' : formFactor === 'tablet' ? '1.5rem' : '0.75rem';
  const cardAspectRatio =
    layoutHints.cardRatio === 'portrait'
      ? '4 / 5'
      : layoutHints.cardRatio === 'landscape'
        ? '4 / 3'
        : '1 / 1';
  const isHorizontalCard = layoutHints.cardOrientation === 'horizontal';
  const isCenteredHero = layoutHints.heroLayout === 'centered';
  const isCompactHero = layoutHints.heroLayout === 'compact';
  const cardCount = formFactor === 'desktop' ? 8 : formFactor === 'tablet' ? 6 : 4;
  const isDetail = mode === 'detail';
  const isAbout = mode === 'about';
  const ariaLabel = isDetail
    ? 'Memuat detail produk'
    : isAbout
      ? 'Memuat informasi profil katalog'
      : 'Memuat etalase katalog';

  const containerClass = hideHeader
    ? ''
    : formFactor === 'desktop'
      ? 'catavor-sk-container-desktop'
      : formFactor === 'tablet'
        ? 'catavor-sk-container-tablet'
        : 'catavor-sk-container-mobile';

  const gridClass = isHorizontalCard
    ? 'catavor-sk-grid-horizontal'
    : formFactor === 'desktop'
      ? 'catavor-sk-grid-desktop'
      : formFactor === 'tablet'
        ? 'catavor-sk-grid-tablet'
        : 'catavor-sk-grid-mobile';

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
        display: 'flex',
        flexDirection: 'column',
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
        .catavor-sk-container-desktop {
          width: 100%;
          max-width: 1380px;
          margin: 0 auto;
          padding-left: 2rem;
          padding-right: 2rem;
          box-sizing: border-box;
        }
        @media (min-width: 1600px) {
          .catavor-sk-container-desktop {
            max-width: 1520px;
            padding-left: 2.5rem;
            padding-right: 2.5rem;
          }
        }
        .catavor-sk-container-tablet {
          width: 100%;
          max-width: 1024px;
          margin: 0 auto;
          padding-left: 1.5rem;
          padding-right: 1.5rem;
          box-sizing: border-box;
        }
        @media (max-width: 879.98px) {
          .catavor-sk-container-tablet {
            padding-left: 1rem;
            padding-right: 1rem;
          }
        }
        .catavor-sk-container-mobile {
          width: 100%;
          max-width: 100%;
          margin: 0 auto;
          padding-left: 0.75rem;
          padding-right: 0.75rem;
          box-sizing: border-box;
        }
        .catavor-sk-grid-desktop {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 1.5rem;
          width: 100%;
        }
        @media (min-width: 1280px) {
          .catavor-sk-grid-desktop {
            grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
            gap: 1.65rem;
          }
        }
        @media (min-width: 1536px) {
          .catavor-sk-grid-desktop {
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 1.75rem;
          }
        }
        .catavor-sk-grid-tablet {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 1.15rem;
          width: 100%;
        }
        @media (max-width: 879.98px) {
          .catavor-sk-grid-tablet {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 0.9rem;
          }
        }
        .catavor-sk-grid-mobile {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.75rem;
          width: 100%;
        }
        .catavor-sk-grid-horizontal {
          display: grid;
          grid-template-columns: ${formFactor === 'mobile' ? '1fr' : 'repeat(2, minmax(0, 1fr))'};
          gap: ${formFactor === 'mobile' ? '0.75rem' : '1.25rem'};
          width: 100%;
        }
      `}</style>

      {!hideHeader && (
        <header
          style={{
            borderBottom: '1px solid var(--border-light, rgba(148, 163, 184, 0.2))',
            backgroundColor: 'var(--bg-card, #ffffff)',
            minHeight: formFactor === 'mobile' ? '59px' : '66px',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <div
            className={containerClass}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
              {formFactor === 'mobile' ? (
                <>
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
                        fontSize: '0.98rem',
                        color: 'var(--text-primary, #0f172a)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {storeTitle}
                    </span>
                  ) : (
                    <ShimmerBlock width="130px" height="18px" tone="strong" />
                  )}
                </>
              ) : (
                <>
                  <ShimmerBlock width="92px" height="22px" borderRadius="0.45rem" tone="strong" />
                  <ShimmerBlock width="108px" height="22px" borderRadius="999px" tone="soft" />
                </>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {formFactor !== 'mobile' && (
                <ShimmerBlock width="84px" height="34px" borderRadius="0.55rem" tone="soft" />
              )}
              <ShimmerBlock
                width={formFactor === 'mobile' ? '36px' : '84px'}
                height={formFactor === 'mobile' ? '36px' : '34px'}
                borderRadius="0.55rem"
              />
            </div>
          </div>
        </header>
      )}

      {isDetail ? (
        <main
          className={containerClass}
          style={{
            paddingTop: formFactor === 'mobile' ? '0.9rem' : '1.5rem',
            paddingBottom: '2.75rem',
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
          className={containerClass}
          style={{
            paddingTop: formFactor === 'mobile' ? '0.9rem' : '1.35rem',
            paddingBottom: '2.5rem',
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
          className={containerClass}
          style={{
            paddingTop: formFactor === 'mobile' ? '0.85rem' : '1.25rem',
            paddingBottom: formFactor === 'mobile' ? '1.5rem' : '2.75rem',
            flex: 1,
          }}
        >
          {/* Matched Hero Silhouette (prevents vertical shift / perceived zoom jump) */}
          <div
            style={{
              borderRadius: '1rem',
              border: '1px solid var(--border-light, rgba(148, 163, 184, 0.2))',
              backgroundColor: 'var(--bg-card, #ffffff)',
              padding: formFactor === 'mobile' ? '1.1rem 1rem' : isCompactHero ? '1.15rem 1.35rem' : '1.45rem 1.75rem',
              marginBottom: formFactor === 'mobile' ? '0.85rem' : '1.15rem',
              display: 'flex',
              flexDirection: isCenteredHero || formFactor === 'mobile' ? 'column' : 'row',
              alignItems: 'center',
              justifyContent: isCenteredHero || formFactor === 'mobile' ? 'center' : 'space-between',
              gap: formFactor === 'mobile' ? '0.7rem' : '1rem',
              textAlign: isCenteredHero || formFactor === 'mobile' ? 'center' : 'left',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: isCenteredHero || formFactor === 'mobile' ? 'column' : 'row',
                alignItems: 'center',
                gap: formFactor === 'mobile' ? '0.6rem' : '1rem',
                flex: 1,
                width: '100%',
              }}
            >
              {storeLogo ? (
                <img
                  src={storeLogo}
                  alt={storeTitle || ''}
                  width={formFactor === 'mobile' ? 56 : 72}
                  height={formFactor === 'mobile' ? 56 : 72}
                  style={{
                    width: formFactor === 'mobile' ? '56px' : '72px',
                    height: formFactor === 'mobile' ? '56px' : '72px',
                    borderRadius: '1rem',
                    objectFit: 'cover',
                    flexShrink: 0,
                    border: '1px solid var(--border-light, rgba(148, 163, 184, 0.25))',
                  }}
                />
              ) : (
                <ShimmerBlock
                  width={formFactor === 'mobile' ? '56px' : '72px'}
                  height={formFactor === 'mobile' ? '56px' : '72px'}
                  borderRadius="1rem"
                  flexShrink={0}
                />
              )}
              <div
                style={{
                  flex: 1,
                  width: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: isCenteredHero || formFactor === 'mobile' ? 'center' : 'flex-start',
                  gap: '0.45rem',
                }}
              >
                <ShimmerBlock width={formFactor === 'mobile' ? '54%' : '38%'} height="20px" tone="strong" />
                <ShimmerBlock width={formFactor === 'mobile' ? '78%' : '56%'} height="13px" borderRadius="5px" tone="soft" />
                {formFactor !== 'mobile' && (
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.2rem' }}>
                    <ShimmerBlock width="74px" height="16px" borderRadius="999px" tone="soft" />
                    <ShimmerBlock width="96px" height="16px" borderRadius="999px" tone="soft" />
                  </div>
                )}
              </div>
            </div>
            {formFactor !== 'mobile' && !isCenteredHero && (
              <div style={{ display: 'flex', gap: '0.6rem', flexShrink: 0 }}>
                <ShimmerBlock width="128px" height="40px" borderRadius="0.7rem" tone="strong" />
                <ShimmerBlock width="112px" height="40px" borderRadius="0.7rem" tone="soft" />
              </div>
            )}
          </div>

          {/* Search & Filter Bar Silhouette */}
          <div
            style={{
              borderRadius: formFactor === 'mobile' ? '999px' : '0.95rem',
              border: '1px solid var(--border-light, rgba(148, 163, 184, 0.2))',
              backgroundColor: 'var(--bg-card, #ffffff)',
              padding: formFactor === 'mobile' ? '0.65rem 0.9rem' : '0.7rem 0.95rem',
              marginBottom: formFactor === 'mobile' ? '0.85rem' : '1.15rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
            }}
          >
            <ShimmerBlock width={formFactor === 'mobile' ? '58%' : '42%'} height="18px" borderRadius="6px" tone="soft" />
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <ShimmerBlock width={formFactor === 'mobile' ? '64px' : '116px'} height="28px" borderRadius="0.55rem" tone="soft" />
              {formFactor !== 'mobile' && (
                <ShimmerBlock width="96px" height="28px" borderRadius="0.55rem" tone="soft" />
              )}
            </div>
          </div>

          <div className={gridClass}>
            {Array.from({ length: cardCount }).map((_, idx) => (
              <div
                key={idx}
                style={{
                  borderRadius: formFactor === 'mobile' ? '0.85rem' : '1rem',
                  border: '1px solid var(--border-light, rgba(148, 163, 184, 0.2))',
                  backgroundColor: 'var(--bg-card, #ffffff)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: isHorizontalCard ? 'row' : 'column',
                }}
              >
                {isHorizontalCard ? (
                  <>
                    <ShimmerBlock
                      width={formFactor === 'mobile' ? '104px' : '136px'}
                      height={formFactor === 'mobile' ? '104px' : '136px'}
                      borderRadius="0"
                      tone="soft"
                      flexShrink={0}
                    />
                    <div style={{ padding: '0.85rem', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.45rem' }}>
                      <ShimmerBlock width="40%" height="10px" borderRadius="4px" tone="soft" />
                      <ShimmerBlock width="84%" height="14px" borderRadius="4px" tone="strong" />
                      <ShimmerBlock width="52%" height="13px" borderRadius="4px" />
                    </div>
                  </>
                ) : (
                  <>
                    <ShimmerBlock aspectRatio={cardAspectRatio} borderRadius="0" tone="soft" />
                    <div
                      style={{
                        padding: formFactor === 'mobile' ? '0.75rem' : '1.05rem 1rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.45rem',
                      }}
                    >
                      <ShimmerBlock width="38%" height="10px" borderRadius="4px" tone="soft" />
                      <ShimmerBlock width="82%" height="14px" borderRadius="4px" tone="strong" />
                      <ShimmerBlock width="52%" height="13px" borderRadius="4px" />
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </main>
      )}

      {!hideHeader && !isDetail && formFactor === 'mobile' && (
        <nav
          aria-hidden="true"
          style={{
            marginTop: 'auto',
            borderTop: '1px solid var(--border-light, rgba(148, 163, 184, 0.2))',
            backgroundColor: 'var(--bg-card, #ffffff)',
            height: '56px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-around',
            padding: '0 1.5rem',
          }}
        >
          <ShimmerBlock width="72px" height="24px" borderRadius="999px" tone="soft" />
          <ShimmerBlock width="84px" height="24px" borderRadius="999px" tone="soft" />
        </nav>
      )}
    </div>
  );
};

export default StorefrontSkeletonGate;
