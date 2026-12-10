import React, { useEffect, useState } from 'react';
const ExternalLinkWarningModal = React.lazy(() =>
  import('./ExternalLinkWarningModal').then((m) => ({ default: m.ExternalLinkWarningModal })),
);
import {
  resolveLoadingGateDisplayLogo,
  resolveLoadingGateDisplayTitle,
  resolveLoadingGateLogoFrameStyle,
  resolveLoadingGateTheme,
} from '../../../shared/theme/loadingGateTheme';

export const TabletGlobalSecurityModal: React.FC = () => {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const handlePrompt = (e: any) => {
      if (e.detail?.url) {
        setUrl(e.detail.url);
      }
    };
    window.addEventListener('catavor_prompt_external_url', handlePrompt);
    return () => window.removeEventListener('catavor_prompt_external_url', handlePrompt);
  }, []);

  if (!url) return null;
  return (
    <React.Suspense fallback={null}>
      <ExternalLinkWarningModal url={url} onClose={() => setUrl(null)} />
    </React.Suspense>
  );
};

export interface TabletAppInitializingGateProps {
  activeSlug: string | null;
  currentPath?: string;
  isMerchantAdmin?: boolean;
  storeInfo: { title?: string; logo_url?: string; theme?: string; theme_config?: any; is_hydrated?: boolean } | null;
  storeTheme: string;
  dynamicPlatformLightLogo: string;
  dynamicPlatformDarkLogo: string;
  platformBranding: { siteTitle?: string; brand_name?: string };
}

export const TabletAppInitializingGate: React.FC<TabletAppInitializingGateProps> = ({
  activeSlug,
  currentPath,
  isMerchantAdmin,
  storeInfo,
  storeTheme,
  dynamicPlatformLightLogo,
  dynamicPlatformDarkLogo,
  platformBranding,
}) => {
  const pathname = currentPath || (typeof window !== 'undefined' ? window.location.pathname : '/');
  const resolved = resolveLoadingGateTheme({
    pathname,
    storeSlug: activeSlug,
    isMerchantAdmin,
    storeTheme: storeInfo?.theme || storeTheme,
    storeThemeConfig: storeInfo?.theme_config,
    hasLoadedStoreTheme: Boolean(storeInfo?.is_hydrated && storeInfo?.theme),
  });
  const isPublicStore = resolved.kind === 'public-store';
  const themeStyles = resolved.styles;
  // Admin and portal logo boxes use a white surface (#ffffff), so always prefer the light-surface platform logo.
  const platformGateLogo = dynamicPlatformLightLogo || dynamicPlatformDarkLogo;

  const resolvedLogo = resolveLoadingGateDisplayLogo({
    kind: resolved.kind,
    storeSlug: activeSlug,
    liveStoreLogoUrl: storeInfo?.logo_url,
    hasLoadedStore: Boolean(storeInfo?.is_hydrated),
    platformLogo: platformGateLogo,
  });

  const [logoLoadError, setLogoLoadError] = useState(false);
  const [syncAnimDelay] = useState(() => `-${Date.now() % 1100}ms`);
  const [prevLogoSrc, setPrevLogoSrc] = useState(resolvedLogo.src);
  if (prevLogoSrc !== resolvedLogo.src) {
    setPrevLogoSrc(resolvedLogo.src);
    setLogoLoadError(false);
  }

  const activeLogoSrc = !logoLoadError ? resolvedLogo.src : null;
  const hasVisibleLogo = Boolean(activeLogoSrc);
  const frameStyle = resolveLoadingGateLogoFrameStyle(
    resolved.surfaceStyle,
    themeStyles,
    isPublicStore ? (hasVisibleLogo ? resolvedLogo.source : 'none') : 'platform',
    resolved.themeConfig?.card_radius,
  );
  const useLogoLessPublicLayout = isPublicStore && !hasVisibleLogo;

  const displayTitle = resolveLoadingGateDisplayTitle({
    kind: resolved.kind,
    storeSlug: activeSlug,
    liveStoreTitle: storeInfo?.title,
    platformTitle: platformBranding?.siteTitle || 'Catavor',
  });
  const displaySubtitle = resolved.subtitle;

  return (
    <div
      role="status"
      aria-live="polite"
      data-loading-context={resolved.kind}
      data-loading-theme={resolved.themeId}
      data-loading-surface={resolved.surfaceStyle}
      data-loading-has-logo={hasVisibleLogo ? 'true' : 'false'}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        backgroundColor: themeStyles.bg,
        backgroundImage: themeStyles.bgGradient,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem',
        color: themeStyles.titleColor,
        fontFamily: resolved.bodyFontFamily,
      }}
    >
      <style>{`
        @keyframes loaderSlide {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }
      `}</style>

      {hasVisibleLogo && activeLogoSrc ? (
        <div
          data-loading-logo-frame="true"
          style={{
            width: isPublicStore ? '88px' : '84px',
            height: isPublicStore ? '88px' : '84px',
            borderRadius: frameStyle.borderRadius,
            backgroundColor: frameStyle.backgroundColor,
            border: frameStyle.border,
            backdropFilter: frameStyle.backdropFilter,
            WebkitBackdropFilter: frameStyle.WebkitBackdropFilter,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: isPublicStore ? frameStyle.padding : '0.7rem',
            overflow: frameStyle.overflow,
            boxShadow: frameStyle.boxShadow,
            marginBottom: isPublicStore ? '1.3rem' : '1.35rem',
          }}
        >
          <img
            src={activeLogoSrc}
            alt={displayTitle}
            onError={() => setLogoLoadError(true)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: frameStyle.objectFit,
              display: 'block',
              borderRadius: frameStyle.imgBorderRadius,
            }}
          />
        </div>
      ) : useLogoLessPublicLayout ? (
        <div
          aria-hidden="true"
          data-loading-accent-rule="true"
          style={{
            width: '30px',
            height: '2.5px',
            borderRadius: frameStyle.progressRadius,
            backgroundColor: themeStyles.accent,
            opacity: 0.72,
            marginBottom: '0.95rem',
          }}
        />
      ) : null}

      <div
        data-loading-title="true"
        style={{
          margin: useLogoLessPublicLayout ? '0 0 0.42rem 0' : '0 0 0.35rem 0',
          fontSize: useLogoLessPublicLayout ? '1.56rem' : '1.35rem',
          lineHeight: 1.25,
          fontWeight: 800,
          color: themeStyles.titleColor,
          fontFamily: resolved.headingFontFamily,
          fontSizeAdjust: 'from-font',
          letterSpacing: '-0.02em',
          textAlign: 'center',
          maxWidth: '420px',
        }}
      >
        {displayTitle}
      </div>

      <p
        data-loading-subtitle="true"
        style={{
          margin: 0,
          fontSize: useLogoLessPublicLayout ? '0.86rem' : '0.84rem',
          color: themeStyles.subtitleColor,
          fontWeight: 500,
          letterSpacing: '0.01em',
          textAlign: 'center',
          maxWidth: '320px',
        }}
      >
        {displaySubtitle}
      </p>

      <div
        style={{
          width: useLogoLessPublicLayout ? '156px' : '140px',
          height: '3px',
          backgroundColor: themeStyles.trackBg,
          borderRadius: frameStyle.progressRadius,
          marginTop: useLogoLessPublicLayout ? '1.45rem' : '1.35rem',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <div
          style={{
            width: '40%',
            height: '100%',
            backgroundColor: themeStyles.accent,
            borderRadius: frameStyle.progressRadius,
            animation: 'loaderSlide 1.1s infinite ease-in-out',
            animationDelay: syncAnimDelay,
          }}
        />
      </div>
    </div>
  );
};
