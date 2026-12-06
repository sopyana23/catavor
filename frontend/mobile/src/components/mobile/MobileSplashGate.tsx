import { Sparkles } from 'lucide-react';
import React from 'react';
import { resolveLoadingGateTheme } from '../../../../shared/theme/loadingGateTheme';

export interface MobileSplashGateProps {
  ctx: Record<string, any>;
}

export const MobileSplashGate: React.FC<MobileSplashGateProps> = ({ ctx }) => {
  const {
    activeTab,
    dynamicPlatformLightLogo,
    getStoreSlug,
    initialGateLogoRef,
    platformBranding,
    settings,
    settingsForm,
    storeSlug,
    themeMode,
  } = ctx;

    const currentSlug = storeSlug || getStoreSlug();
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
    const hasLoadedStoreTheme = Boolean(
      currentSlug &&
      (
        (settings?.slug && String(settings.slug).toLowerCase() === currentSlug.toLowerCase()) ||
        (settings?.store_title && settings.store_title !== 'Catavor')
      )
    );
    const resolved = resolveLoadingGateTheme({
      pathname,
      storeSlug: currentSlug,
      isMerchantAdmin: Boolean(activeTab === 'admin' && currentSlug),
      merchantAdminMode: themeMode,
      storeTheme: (settings as any)?.store_theme || (settingsForm as any)?.store_theme,
      hasLoadedStoreTheme,
    });
    const isPortalLanding = resolved.kind === 'portal';
    const isPlatformAdmin = resolved.kind === 'platform-admin';
    const themeStyles = resolved.styles;
    const displayLogo = (isPortalLanding || isPlatformAdmin)
      ? dynamicPlatformLightLogo
      : (initialGateLogoRef.current || settings.store_logo_url || dynamicPlatformLightLogo || '');
    const displayTitle = isPlatformAdmin
      ? (platformBranding.siteTitle || 'Catavor')
      : (currentSlug && settings.store_title && settings.store_title !== 'Catavor')
        ? settings.store_title
        : (currentSlug ? currentSlug.charAt(0).toUpperCase() + currentSlug.slice(1) : (platformBranding.siteTitle || 'Catavor'));
    const displaySubtitle = resolved.subtitle;

    return (
      <div
        data-loading-context={resolved.kind}
        data-loading-theme={resolved.themeId}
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
        padding: '1.5rem',
        color: themeStyles.titleColor,
        fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif"
      }}>
        <style>{`
          @keyframes loaderSlide {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(300%); }
          }
        `}</style>

        {/* Clean Logo Box */}
        {isPortalLanding ? (
          dynamicPlatformLightLogo ? (
            <div style={{
              width: '80px',
              height: '80px',
              borderRadius: '1.25rem',
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.65rem',
              boxShadow: '0 10px 25px rgba(15, 23, 42, 0.08)',
              marginBottom: '1.15rem'
            }}>
              <img
                src={dynamicPlatformLightLogo}
                alt={platformBranding.siteTitle || 'Catavor'}
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
              />
            </div>
          ) : null
        ) : displayLogo ? (
          <div style={{
            width: '80px',
            height: '80px',
            borderRadius: '1.25rem',
            backgroundColor: themeStyles.logoBoxBg,
            border: themeStyles.logoBoxBorder,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0.65rem',
            boxShadow: themeStyles.logoBoxShadow,
            marginBottom: '1.25rem'
          }}>
            <img
              src={displayLogo}
              alt={displayTitle}
              style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', borderRadius: '0.25rem' }}
            />
          </div>
        ) : null}

        {/* Store / Platform Title */}
        <div role="status" aria-live="polite" style={{
          margin: '0 0 0.3rem 0',
          fontSize: '1.2rem',
          fontWeight: 800,
          color: themeStyles.titleColor,
          letterSpacing: '-0.02em'
        }}>
          {displayTitle}
        </div>

        {/* Subtitle */}
        <p style={{
          margin: 0,
          fontSize: '0.78rem',
          color: themeStyles.subtitleColor,
          fontWeight: 500,
          letterSpacing: '0.01em',
          textAlign: 'center'
        }}>
          {displaySubtitle}
        </p>

        {/* Minimalist Progress Line */}
        <div style={{
          width: '120px',
          height: '2.5px',
          backgroundColor: themeStyles.trackBg,
          borderRadius: '2px',
          marginTop: '1.25rem',
          overflow: 'hidden',
          position: 'relative'
        }}>
          <div style={{
            width: '40%',
            height: '100%',
            backgroundColor: themeStyles.accent,
            borderRadius: '2px',
            animation: 'loaderSlide 1.1s infinite ease-in-out'
          }} />
        </div>

        {isPortalLanding && (
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            marginTop: '1.15rem',
            padding: '0.2rem 0.65rem',
            borderRadius: '999px',
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            color: '#1d4ed8',
            fontSize: '0.7rem',
            fontWeight: 700
          }}>
            <Sparkles size={12} />
            <span>Memuat Platform...</span>
          </div>
        )}
      </div>
    );
  
};

export default MobileSplashGate;
