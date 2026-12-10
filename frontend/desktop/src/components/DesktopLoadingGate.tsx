import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  resolveLoadingGateDisplayLogo,
  resolveLoadingGateDisplayTitle,
  resolveLoadingGateLogoFrameStyle,
  resolveLoadingGateTheme,
} from '../../../shared/theme/loadingGateTheme';
import type { MerchantAdminThemeMode } from '../../../shared/theme/merchantAdminTheme';

export interface DesktopLoadingGateProps {
  storeSlug: string | null;
  settings: any;
  settingsForm: any;
  platformBranding: any;
  dynamicPlatformLightLogo: string;
  initialFastLogo?: string | null;
  getStoreSlug: () => string | null;
  isMerchantAdmin?: boolean;
  merchantAdminThemeMode?: MerchantAdminThemeMode;
}

export const DesktopLoadingGate: React.FC<DesktopLoadingGateProps> = ({
  storeSlug,
  settings,
  settingsForm,
  platformBranding,
  dynamicPlatformLightLogo,
  initialFastLogo,
  getStoreSlug,
  isMerchantAdmin,
  merchantAdminThemeMode,
}) => {
  const currentSlug = storeSlug || getStoreSlug();
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const hasLoadedStoreTheme = Boolean(
    currentSlug &&
      ((settings?.slug && String(settings.slug).toLowerCase() === currentSlug.toLowerCase()) ||
        (settings?.store_title && settings.store_title !== 'Catavor')),
  );
  const resolved = resolveLoadingGateTheme({
    pathname,
    storeSlug: currentSlug,
    isMerchantAdmin,
    merchantAdminMode: merchantAdminThemeMode,
    storeTheme: (settings as any)?.store_theme || (settingsForm as any)?.store_theme,
    storeThemeConfig: (settings as any)?.theme_config || (settingsForm as any)?.theme_config,
    hasLoadedStoreTheme,
  });
  const isPortalLanding = resolved.kind === 'portal';
  const isPublicStore = resolved.kind === 'public-store';
  const themeStyles = resolved.styles;

  const resolvedLogo = resolveLoadingGateDisplayLogo({
    kind: resolved.kind,
    storeSlug: currentSlug,
    liveStoreLogoUrl: settings?.store_logo_url,
    hasLoadedStore: false,
    initialFastLogo: initialFastLogo ?? null,
    platformLogo: dynamicPlatformLightLogo,
  });

  const [logoLoadError, setLogoLoadError] = useState(false);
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
    storeSlug: currentSlug,
    liveStoreTitle: settings?.store_title,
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

      {/* Dynamic Profile Logo Frame (public storefront) or default Catavor Logo Box (portal / admin) */}
      {hasVisibleLogo && activeLogoSrc ? (
        <div
          data-loading-logo-frame="true"
          style={{
            width: isPublicStore ? '92px' : '88px',
            height: isPublicStore ? '92px' : '88px',
            borderRadius: frameStyle.borderRadius,
            backgroundColor: frameStyle.backgroundColor,
            border: frameStyle.border,
            backdropFilter: frameStyle.backdropFilter,
            WebkitBackdropFilter: frameStyle.WebkitBackdropFilter,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: isPublicStore ? frameStyle.padding : '0.75rem',
            overflow: frameStyle.overflow,
            boxShadow: frameStyle.boxShadow,
            marginBottom: isPortalLanding ? '1.25rem' : '1.35rem',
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
            width: '32px',
            height: '2.5px',
            borderRadius: frameStyle.progressRadius,
            backgroundColor: themeStyles.accent,
            opacity: 0.72,
            marginBottom: '1rem',
          }}
        />
      ) : null}

      {/* Store / Platform Title */}
      <div
        style={{
          margin: useLogoLessPublicLayout ? '0 0 0.45rem 0' : '0 0 0.35rem 0',
          fontSize: useLogoLessPublicLayout ? '1.65rem' : '1.35rem',
          lineHeight: 1.25,
          fontWeight: 800,
          color: themeStyles.titleColor,
          fontFamily: resolved.headingFontFamily,
          letterSpacing: '-0.02em',
          textAlign: 'center',
          maxWidth: '480px',
        }}
      >
        {displayTitle}
      </div>

      {/* Subtitle */}
      <p
        style={{
          margin: 0,
          fontSize: useLogoLessPublicLayout ? '0.88rem' : '0.84rem',
          color: themeStyles.subtitleColor,
          fontWeight: 500,
          letterSpacing: '0.01em',
          textAlign: 'center',
          maxWidth: '340px',
        }}
      >
        {displaySubtitle}
      </p>

      {/* Minimalist Progress Line */}
      <div
        style={{
          width: useLogoLessPublicLayout ? '164px' : '140px',
          height: '3px',
          backgroundColor: themeStyles.trackBg,
          borderRadius: frameStyle.progressRadius,
          marginTop: useLogoLessPublicLayout ? '1.5rem' : '1.35rem',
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
          }}
        />
      </div>

      {isPortalLanding && (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            marginTop: '1.25rem',
            padding: '0.25rem 0.75rem',
            borderRadius: '999px',
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            color: '#1d4ed8',
            fontSize: '0.74rem',
            fontWeight: 700,
          }}
        >
          <Sparkles size={13} />
          <span>Memuat Platform...</span>
        </div>
      )}
    </div>
  );
};
