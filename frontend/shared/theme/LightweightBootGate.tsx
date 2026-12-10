import React, { useState } from 'react';

export interface LightweightBootGateProps {
  slug?: string | null;
  formFactor: 'mobile' | 'tablet' | 'desktop';
}

type BootGateKind = 'platform-admin' | 'merchant-admin' | 'public-store' | 'portal';

function sanitizeLogo(raw?: string | null): string | null {
  const cleaned = String(raw || '').trim();
  if (!cleaned || cleaned === 'null' || cleaned === 'undefined') return null;
  return cleaned;
}

function readMetaContent(name: string, slug?: string | null): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const meta = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
    if (!meta) return null;
    const metaSlug = (meta.getAttribute('data-slug') || '').trim().toLowerCase();
    const targetSlug = String(slug || '').trim().toLowerCase();
    if (metaSlug && targetSlug && metaSlug !== targetSlug) return null;
    return String(meta.getAttribute('content') || '').trim() || null;
  } catch {
    return null;
  }
}

function readCachedStoreField(slug: string, keys: string[]): string | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(`catavor_store_${slug.toLowerCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    for (const k of keys) {
      const val = String(parsed?.[k] || '').trim();
      if (val && val !== 'null' && val !== 'undefined') return val;
    }
    return null;
  } catch {
    return null;
  }
}

function readCachedPlatformLogo(): string | null {
  const fromMeta = sanitizeLogo(readMetaContent('catavor-platform-logo'));
  if (fromMeta) return fromMeta;
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem('catavor_platform_branding_v1');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return sanitizeLogo(parsed?.primaryLogoUrl || parsed?.platform_logo_primary_url);
  } catch {
    return null;
  }
}

function classifyBootKind(pathname: string, slug?: string | null): BootGateKind {
  const low = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (/^\/(admin|platform|ops)(?:\/|$)/.test(low)) return 'platform-admin';
  if (slug && /^\/[^/]+\/admin(?:\/|$)/.test(low)) return 'merchant-admin';
  if (slug) return 'public-store';
  return 'portal';
}

function readBootThemeConfig(slug?: string | null): { surface: string | null; cardRadius: string | null } {
  let surface: string | null = null;
  let cardRadius: string | null = null;

  if (typeof document !== 'undefined' && document.documentElement) {
    surface = document.documentElement.getAttribute('data-surface') || null;
    cardRadius = document.documentElement.getAttribute('data-card-radius') || null;
  }

  if ((!surface || !cardRadius) && slug) {
    const metaRaw = readMetaContent('catavor-store-theme-config', slug);
    if (metaRaw && metaRaw.startsWith('{')) {
      try {
        const parsed = JSON.parse(metaRaw);
        if (!surface && typeof parsed?.surface_style === 'string') {
          surface = parsed.surface_style.trim().toLowerCase() || null;
        }
        if (!cardRadius && typeof parsed?.card_radius === 'string') {
          cardRadius = parsed.card_radius.trim().toLowerCase() || null;
        }
      } catch {}
    }
  }

  if ((!surface || !cardRadius) && slug && typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(`catavor_store_${slug.toLowerCase()}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        let cfg = parsed?.theme_config;
        if (typeof cfg === 'string' && cfg.trim().startsWith('{')) {
          cfg = JSON.parse(cfg);
        }
        if (cfg && typeof cfg === 'object') {
          if (!surface && typeof cfg.surface_style === 'string') {
            surface = cfg.surface_style.trim().toLowerCase() || null;
          }
          if (!cardRadius && typeof cfg.card_radius === 'string') {
            cardRadius = cfg.card_radius.trim().toLowerCase() || null;
          }
        }
      }
    } catch {}
  }

  return { surface, cardRadius };
}

function resolveBootStoreLogoFrame(
  surface: string | null | undefined,
  cardRadius: string | null | undefined,
): { frameRadius: string; imgRadius: string; progressRadius: string } {
  const cleanRadius = String(cardRadius || '').trim().toLowerCase();
  if (cleanRadius && cleanRadius !== 'auto') {
    if (cleanRadius === 'rounded') {
      return { frameRadius: '999px', imgRadius: '999px', progressRadius: '999px' };
    }
    if (cleanRadius === 'sharp') {
      return { frameRadius: '4px', imgRadius: '2px', progressRadius: '0px' };
    }
    if (cleanRadius === 'soft') {
      return { frameRadius: '12px', imgRadius: '11px', progressRadius: '999px' };
    }
    if (cleanRadius === 'organic') {
      return {
        frameRadius: '20px 13px 22px 14px / 14px 22px 13px 20px',
        imgRadius: '16px',
        progressRadius: '999px',
      };
    }
  }

  switch (String(surface || '').trim().toLowerCase()) {
    case 'elevated':
      return { frameRadius: '999px', imgRadius: '999px', progressRadius: '999px' };
    case 'sketch':
      return {
        frameRadius: '56% 44% 52% 48% / 48% 54% 46% 52%',
        imgRadius: '50%',
        progressRadius: '6px',
      };
    case 'crayon':
      return {
        frameRadius: '20px 14px 22px 16px / 16px 22px 14px 20px',
        imgRadius: '16px',
        progressRadius: '999px',
      };
    case 'sharp':
      return { frameRadius: '4px', imgRadius: '2px', progressRadius: '0px' };
    case 'risograph':
      return { frameRadius: '6px', imgRadius: '4px', progressRadius: '2px' };
    case 'notebook-tab':
      return { frameRadius: '10px 10px 4px 4px', imgRadius: '8px', progressRadius: '4px' };
    case 'hairline':
      return { frameRadius: '12px', imgRadius: '11px', progressRadius: '4px' };
    case 'glass':
      return { frameRadius: '18px', imgRadius: '17px', progressRadius: '999px' };
    case 'default':
    default:
      return { frameRadius: '16px', imgRadius: '15px', progressRadius: '999px' };
  }
}

/**
 * Dependency-free boot loading gate used strictly as the root App.tsx Suspense fallback.
 * Reads theme CSS custom properties already applied synchronously by index.html plus
 * SSR <meta>/localStorage branding so there is zero blank flash and zero heavy bundle import
 * on the landing entry path.
 */
export const LightweightBootGate: React.FC<LightweightBootGateProps> = ({
  slug,
  formFactor,
}) => {
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const cleanSlug = String(slug || '').trim().toLowerCase() || null;
  const kind = classifyBootKind(pathname, cleanSlug);
  const isPublicStore = kind === 'public-store';

  const bootThemeCfg = isPublicStore
    ? readBootThemeConfig(cleanSlug)
    : { surface: null, cardRadius: null };
  const logoFrameMetrics = isPublicStore
    ? resolveBootStoreLogoFrame(bootThemeCfg.surface, bootThemeCfg.cardRadius)
    : { frameRadius: '1.25rem', imgRadius: '0.25rem', progressRadius: '2px' };

  const isDarkAdmin = (() => {
    if (typeof window === 'undefined' || !window.localStorage) return kind === 'platform-admin';
    try {
      if (kind === 'platform-admin') {
        return window.localStorage.getItem('catavor_admin_theme_mode') !== 'light';
      }
      if (kind === 'merchant-admin') {
        return window.localStorage.getItem('catavor_merchant_admin_theme') === 'dark';
      }
    } catch {}
    return false;
  })();

  const logoSrc = (() => {
    if (isPublicStore && cleanSlug) {
      return (
        sanitizeLogo(readMetaContent('catavor-store-logo', cleanSlug)) ||
        sanitizeLogo(readCachedStoreField(cleanSlug, ['store_logo_url', 'logo_url']))
      );
    }
    return readCachedPlatformLogo();
  })();

  const [logoFailed, setLogoFailed] = useState(false);
  const visibleLogo = !logoFailed ? logoSrc : null;

  const title = (() => {
    if (isPublicStore && cleanSlug) {
      const fromMeta = readMetaContent('catavor-store-title', cleanSlug);
      if (fromMeta && fromMeta !== 'Catavor') return fromMeta;
      const fromCache = readCachedStoreField(cleanSlug, ['store_title', 'name']);
      if (fromCache && fromCache !== 'Catavor') return fromCache;
      return 'Katalog Resmi';
    }
    return 'Catavor';
  })();

  const subtitle =
    kind === 'public-store'
      ? 'Menyiapkan etalase katalog'
      : kind === 'portal'
        ? 'Katalog Bisnis Digital'
        : 'Panel Pengelola';

  const bg = isPublicStore
    ? 'var(--bg-deep, #0f172a)'
    : kind === 'portal'
      ? '#f8fafc'
      : isDarkAdmin
        ? '#0b0f19'
        : '#f8fafc';

  const titleColor = isPublicStore
    ? 'var(--text-primary, #f8fafc)'
    : kind === 'portal'
      ? '#0f172a'
      : isDarkAdmin
        ? '#f8fafc'
        : '#0f172a';

  const subtitleColor = isPublicStore
    ? 'var(--text-secondary, #94a3b8)'
    : kind === 'portal'
      ? '#475569'
      : isDarkAdmin
        ? '#94a3b8'
        : '#475569';

  const accent = isPublicStore ? 'var(--primary, #2563eb)' : '#2563eb';
  const trackBg = isPublicStore
    ? 'var(--border-light, rgba(148, 163, 184, 0.25))'
    : isDarkAdmin
      ? 'rgba(148, 163, 184, 0.22)'
      : 'rgba(15, 23, 42, 0.1)';
  const frameBg = isPublicStore
    ? 'var(--bg-card, rgba(255, 255, 255, 0.06))'
    : '#ffffff';
  const frameBorder = isPublicStore
    ? '1px solid var(--border-light, rgba(148, 163, 184, 0.22))'
    : isDarkAdmin
      ? '1px solid rgba(148, 163, 184, 0.2)'
      : '1px solid rgba(15, 23, 42, 0.08)';

  const logoSize =
    formFactor === 'mobile'
      ? isPublicStore
        ? '84px'
        : '80px'
      : formFactor === 'tablet'
        ? isPublicStore
          ? '88px'
          : '84px'
        : isPublicStore
          ? '92px'
          : '88px';
  const frameRadius = logoFrameMetrics.frameRadius;
  const imgRadius = logoFrameMetrics.imgRadius;
  const progressRadius = logoFrameMetrics.progressRadius;

  return (
    <div
      role="status"
      aria-live="polite"
      data-loading-context={kind}
      data-loading-boot-gate="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        backgroundColor: bg,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: formFactor === 'mobile' ? '1.5rem' : '2rem',
        color: titleColor,
        fontFamily: isPublicStore
          ? "var(--font-body, 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif)"
          : "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <style>{`
        @keyframes catavorBootLoaderSlide {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }
      `}</style>

      {visibleLogo ? (
        <div
          data-loading-logo-frame="true"
          style={{
            width: logoSize,
            height: logoSize,
            borderRadius: frameRadius,
            backgroundColor: frameBg,
            border: frameBorder,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: isPublicStore ? '0' : '0.65rem',
            overflow: 'hidden',
            marginBottom: '1.25rem',
            boxShadow: '0 10px 28px rgba(15, 23, 42, 0.12)',
          }}
        >
          <img
            src={visibleLogo}
            alt={title}
            onError={() => setLogoFailed(true)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: isPublicStore ? 'cover' : 'contain',
              display: 'block',
              borderRadius: imgRadius,
            }}
          />
        </div>
      ) : (
        <div
          aria-hidden="true"
          style={{
            width: '28px',
            height: '2.5px',
            borderRadius: '999px',
            backgroundColor: accent,
            opacity: 0.72,
            marginBottom: '0.9rem',
          }}
        />
      )}

      <div
        style={{
          fontSize: formFactor === 'mobile' ? '1.15rem' : '1.28rem',
          fontWeight: 800,
          letterSpacing: '-0.02em',
          color: titleColor,
          fontFamily: isPublicStore
            ? "var(--font-heading, 'Outfit', 'Plus Jakarta Sans', sans-serif)"
            : "'Outfit', 'Plus Jakarta Sans', sans-serif",
          textAlign: 'center',
          maxWidth: '280px',
          lineHeight: 1.25,
        }}
      >
        {title}
      </div>

      <div
        style={{
          fontSize: formFactor === 'mobile' ? '0.78rem' : '0.84rem',
          fontWeight: 500,
          color: subtitleColor,
          marginTop: '0.35rem',
          textAlign: 'center',
        }}
      >
        {subtitle}
      </div>

      <div
        aria-hidden="true"
        style={{
          width: formFactor === 'mobile' ? '156px' : '180px',
          height: '3px',
          borderRadius: progressRadius,
          backgroundColor: trackBg,
          overflow: 'hidden',
          marginTop: '1.35rem',
        }}
      >
        <div
          style={{
            width: '40%',
            height: '100%',
            borderRadius: progressRadius,
            backgroundColor: accent,
            animation: 'catavorBootLoaderSlide 1.3s ease-in-out infinite',
          }}
        />
      </div>
    </div>
  );
};

export default LightweightBootGate;
