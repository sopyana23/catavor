import React, { useEffect, useState } from 'react';
import { ExternalLinkWarningModal } from './ExternalLinkWarningModal';
import { getThemeGateStyles } from '../utils/tabletRouteHelpers';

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
  return <ExternalLinkWarningModal url={url} onClose={() => setUrl(null)} />;
};

export interface TabletAppInitializingGateProps {
  activeSlug: string | null;
  storeInfo: { title?: string; logo_url?: string; theme?: string } | null;
  storeTheme: string;
  dynamicPlatformLightLogo: string;
  dynamicPlatformDarkLogo: string;
  platformBranding: { siteTitle?: string; brand_name?: string };
}

export const TabletAppInitializingGate: React.FC<TabletAppInitializingGateProps> = ({
  activeSlug,
  storeInfo,
  storeTheme,
  dynamicPlatformLightLogo,
  dynamicPlatformDarkLogo,
  platformBranding,
}) => {

    const isPortalLanding = !activeSlug;
    const themeStyles = getThemeGateStyles(storeTheme, isPortalLanding);
    const displayTitle = (storeInfo?.title && storeInfo.title !== 'Catavor')
      ? storeInfo.title
      : (activeSlug ? activeSlug.charAt(0).toUpperCase() + activeSlug.slice(1) : 'Catavor');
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

        {isPortalLanding ? (
          dynamicPlatformLightLogo ? (
            <div style={{
              width: '84px',
              height: '84px',
              borderRadius: '1.25rem',
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.7rem',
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
        ) : (() => {
          const merchantGateLogo = storeInfo?.logo_url || dynamicPlatformLightLogo || '';
          if (!merchantGateLogo) return null;
          return (
            <div style={{
              width: '84px',
              height: '84px',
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
                src={merchantGateLogo}
                alt={displayTitle}
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', borderRadius: '0.25rem' }}
              />
            </div>
          );
        })()}

        <div style={{
          margin: '0 0 0.35rem 0',
          fontSize: '1.35rem',
          fontWeight: 800,
          color: themeStyles.titleColor,
          letterSpacing: '-0.02em'
        }}>
          {displayTitle}
        </div>

        <p style={{
          margin: 0,
          fontSize: '0.84rem',
          color: themeStyles.subtitleColor,
          fontWeight: 500,
          letterSpacing: '0.01em'
        }}>
          {displaySubtitle}
        </p>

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
      </div>
    );
  
};
