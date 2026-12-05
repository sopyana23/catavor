import React from 'react';
import { Sparkles } from 'lucide-react';
import { getCustomDomainMeta } from '../../../shared/custom-domain/hostContext';
import {
  getFastStoreLogo,
  getThemeGateStyles,
  isCatalogChooserRoute,
} from '../utils/appRouteHelpers';

export interface DesktopLoadingGateProps {
  storeSlug: string | null;
  settings: any;
  settingsForm: any;
  platformBranding: any;
  dynamicPlatformLightLogo: string;
  initialGateLogoRef: React.MutableRefObject<string | null>;
  getStoreSlug: () => string | null;
}

export const DesktopLoadingGate: React.FC<DesktopLoadingGateProps> = ({
  storeSlug,
  settings,
  settingsForm,
  platformBranding,
  dynamicPlatformLightLogo,
  initialGateLogoRef,
  getStoreSlug,
}) => {

    const currentSlug = getStoreSlug();
    const isPortalLanding = !currentSlug;
    let themeFromCache = 'navy';
    if (currentSlug) {
      try {
        const storeCached = localStorage.getItem(`catavor_store_${currentSlug.toLowerCase()}`);
        if (storeCached) {
          const parsed = JSON.parse(storeCached);
          if (parsed?.store_theme) {
            themeFromCache = parsed.store_theme;
          }
        }
      } catch {}
    }
    const activeTheme = isPortalLanding 
      ? 'portal' 
      : ((settings as any)?.store_theme || (settingsForm as any)?.store_theme || themeFromCache || 'navy');
    const themeStyles = getThemeGateStyles(activeTheme, isPortalLanding);
    const displayLogo = isPortalLanding ? dynamicPlatformLightLogo : (initialGateLogoRef.current || settings.store_logo_url || dynamicPlatformLightLogo || '');
    const displayTitle = (currentSlug && settings.store_title && settings.store_title !== 'Catavor')
      ? settings.store_title
      : (currentSlug ? currentSlug.charAt(0).toUpperCase() + currentSlug.slice(1) : 'Catavor');
    const displaySubtitle = isPortalLanding
      ? 'Platform Katalog Digital & Biolink Usaha'
      : 'Mempersiapkan Halaman...';

    return (
      <div role="status" aria-live="polite" style={{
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
              width: '88px',
              height: '88px',
              borderRadius: '1.25rem',
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.75rem',
              boxShadow: '0 12px 30px rgba(15, 23, 42, 0.08)',
              marginBottom: '1.25rem'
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
            width: '88px',
            height: '88px',
            borderRadius: '1.25rem',
            backgroundColor: themeStyles.logoBoxBg,
            border: themeStyles.logoBoxBorder,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0.75rem',
            boxShadow: themeStyles.logoBoxShadow,
            marginBottom: '1.35rem'
          }}>
            <img 
              src={displayLogo} 
              alt={displayTitle} 
              style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', borderRadius: '0.25rem' }} 
            />
          </div>
        ) : null}

        {/* Store / Platform Title */}
        <div style={{
          margin: '0 0 0.35rem 0',
          fontSize: '1.35rem',
          fontWeight: 800,
          color: themeStyles.titleColor,
          letterSpacing: '-0.02em'
        }}>
          {displayTitle}
        </div>
        
        {/* Subtitle */}
        <p style={{
          margin: 0,
          fontSize: '0.84rem',
          color: themeStyles.subtitleColor,
          fontWeight: 500,
          letterSpacing: '0.01em'
        }}>
          {displaySubtitle}
        </p>

        {/* Minimalist Progress Line */}
        <div style={{
          width: '140px',
          height: '3px',
          backgroundColor: themeStyles.trackBg,
          borderRadius: '2px',
          marginTop: '1.35rem',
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
            marginTop: '1.25rem', 
            padding: '0.25rem 0.75rem', 
            borderRadius: '999px', 
            background: '#eff6ff', 
            border: '1px solid #bfdbfe', 
            color: '#1d4ed8', 
            fontSize: '0.74rem', 
            fontWeight: 700 
          }}>
            <Sparkles size={13} />
            <span>Memuat Platform...</span>
          </div>
        )}
      </div>
    );
  
};
