import React from 'react';
import { ArrowRight, Eye, Flag, Globe, Info, LayoutDashboard, LayoutGrid, Menu, Share2 } from 'lucide-react';
import { isOnActiveCustomDomain } from '../../../shared/custom-domain/hostContext';
import { resolveStorefrontBrandingPolicy } from '../../../shared/branding/storefrontBrandingTier';
import { ErrorBoundary } from './ErrorBoundary';

export interface DesktopStorefrontHeaderProps {
  view: string;
  error: any;
  settings: any;
  activePublicTab?: string;
  onSelectPublicTab?: (tab: 'catalog' | 'about') => void;
  totalCatalogItemsCount?: number;
  goToCatalog: () => void;
  handleShareStore: () => void;
  handleReportStore: () => void;
  setActionMenuData: (val: any) => void;
}

export const DesktopStoreOwnerPreviewBar: React.FC<{
  isPublicPreviewMode: boolean;
  isDetailActive: boolean;
  handleCloseDetail: () => void;
  setView: (v: any) => void;
  getStoreSlug: () => string | null;
}> = ({ isPublicPreviewMode, isDetailActive, handleCloseDetail, setView, getStoreSlug }) => {
  const renderStoreOwnerPreviewBar = (_options?: { isDetail?: boolean }) => {
    if (!isPublicPreviewMode) return null;
    return (
      <aside 
        aria-label="Mode Pratinjau Publik"
        className="desktop-preview-bar"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 1100,
          width: '100%',
        }}
      >
        <div className="desktop-preview-bar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div style={{
              width: '26px',
              height: '26px',
              borderRadius: '50%',
              backgroundColor: 'var(--primary-glow)',
              border: '1px solid var(--border-light)',
              color: 'var(--primary-strong, var(--primary))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <Eye size={14} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                Mode Pratinjau Katalog
              </span>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                — Tampilan langsung yang dilihat pengunjung &amp; pelanggan Anda
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => {
                if (isDetailActive) {
                  handleCloseDetail();
                }
                setView('admin');
                const slug = getStoreSlug();
                if (slug) window.history.pushState({}, '', `/${slug}/admin/items`);
              }}
              style={{
                backgroundColor: 'var(--primary)',
                color: 'var(--on-primary, #ffffff)',
                border: 'none',
                padding: '0.35rem 0.95rem',
                borderRadius: '999px',
                fontWeight: 800,
                fontSize: '0.76rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
                boxShadow: '0 2px 10px var(--primary-glow)',
                transition: 'all 0.15s ease'
              }}
              title="Kembali ke Dashboard Admin"
            >
              <LayoutDashboard size={13} />
              <span>Dashboard Admin</span>
              <ArrowRight size={12} />
            </button>
          </div>
        </div>
      </aside>
    );
  };
  return <>{renderStoreOwnerPreviewBar()}</>;
};

export const DesktopStorefrontHeader: React.FC<DesktopStorefrontHeaderProps> = ({
  view,
  error,
  settings,
  activePublicTab = 'catalog',
  onSelectPublicTab,
  totalCatalogItemsCount = 0,
  goToCatalog,
  handleShareStore,
  handleReportStore,
  setActionMenuData,
}) => {
  const brandingPolicy = resolveStorefrontBrandingPolicy({
    plan: settings?.plan,
    isCustomDomain: isOnActiveCustomDomain(settings?.slug),
  });
  const isStoreActiveForPublic = Boolean(
    !error &&
    settings &&
    settings.dormancy_status !== 'suspended' &&
    !settings.is_suspended &&
    settings.dormancy_status !== 'banned'
  );
  const showProStoreNav = view === 'catalog' && isStoreActiveForPublic && !brandingPolicy.showPlatformHeaderBrand;

  return (
    <>
      {view !== 'admin' && (
        <ErrorBoundary sectionName="Bilah Navigasi Atas (Desktop)">
        <div className="desktop-public-top-stack">

        {/* Header (Shows stylish Catavor brand header on 404 error pages, and store header on valid pages) */}
        {error ? (
          <header className="app-header">
            <div className="container header-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <a href="/" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }}>
                <span style={{ 
                  fontSize: '1.45rem', 
                  fontWeight: 800, 
                  color: 'var(--text-primary)', 
                  letterSpacing: '-0.01em',
                  fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif"
                }}>
                  Catavor
                </span>
              </a>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <button 
                  type="button"
                  className="btn-primary" 
                  onClick={() => { window.location.href = window.location.origin; }}
                  style={{ 
                    padding: '0.5rem 1.15rem', 
                    fontSize: '0.82rem', 
                    fontWeight: 800, 
                    borderRadius: '0.5rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    cursor: 'pointer'
                  }}
                >
                  <Globe size={15} />
                  <span>Portal Utama</span>
                </button>
              </div>
            </div>
          </header>
        ) : (
          <header className="app-header public-storefront-header catavor-public-header" data-branding-tier={brandingPolicy.tier}>
            <div className="container header-content">
              <div className="logo-area">
                {showProStoreNav ? (
                  <nav aria-label="Navigasi Etalase Toko" className="catavor-pro-header-nav">
                    <button
                      type="button"
                      className={`catavor-pro-header-tab${activePublicTab === 'catalog' ? ' is-active' : ''}`}
                      aria-current={activePublicTab === 'catalog' ? 'page' : undefined}
                      onClick={() => {
                        if (onSelectPublicTab) {
                          onSelectPublicTab('catalog');
                        } else {
                          goToCatalog();
                        }
                      }}
                    >
                      <LayoutGrid size={14} />
                      <span>Katalog</span>
                      {Number(totalCatalogItemsCount) > 0 && (
                        <span className="catavor-pro-header-count">{totalCatalogItemsCount}</span>
                      )}
                    </button>
                    <button
                      type="button"
                      className={`catavor-pro-header-tab${activePublicTab === 'about' ? ' is-active' : ''}`}
                      aria-current={activePublicTab === 'about' ? 'page' : undefined}
                      onClick={() => {
                        if (onSelectPublicTab) {
                          onSelectPublicTab('about');
                        }
                      }}
                    >
                      <Info size={14} />
                      <span>Tentang Kami</span>
                    </button>
                  </nav>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <a 
                      href="/" 
                      style={{ 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        textDecoration: 'none',
                        cursor: 'pointer',
                        transition: 'opacity 0.2s ease'
                      }}
                      title="Catavor - Platform Katalog Digital"
                    >
                      <span style={{
                        fontSize: '1.25rem',
                        fontWeight: 850,
                        color: 'var(--primary-strong, var(--primary))',
                        letterSpacing: '-0.025em',
                        fontFamily: "'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif",
                        textShadow: '0 0 16px var(--primary-glow)',
                        lineHeight: 1
                      }}>
                        Catavor
                      </span>
                    </a>
                    <span className="catavor-header-brand-badge" style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '0.18rem 0.6rem',
                      borderRadius: '999px',
                      backgroundColor: 'var(--primary-glow)',
                      color: 'var(--primary-strong, var(--primary))',
                      border: '1px solid var(--border-light)',
                      whiteSpace: 'nowrap',
                      letterSpacing: '0.02em',
                      display: 'inline-flex',
                      alignItems: 'center'
                    }}>
                      Platform Katalog
                    </span>
                  </div>
                )}
              </div>
              {!error && settings && settings.dormancy_status !== 'suspended' && !settings.is_suspended && settings.dormancy_status !== 'banned' && (
                <div className="nav-actions" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  {view === 'catalog' ? (
                    <>
                      <button
                        type="button"
                        onClick={handleShareStore}
                        className="btn-secondary catavor-header-action-btn"
                        style={{
                          padding: '0.45rem 0.95rem',
                          fontSize: '0.82rem',
                          borderRadius: '8px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.38rem',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                        title="Bagikan Profil Katalog Ini"
                      >
                        <Share2 size={14} />
                        <span>Bagikan</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleReportStore}
                        className="btn-secondary catavor-header-action-btn"
                        style={{
                          padding: '0.45rem 0.95rem',
                          fontSize: '0.82rem',
                          borderRadius: '8px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.38rem',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                        title="Laporkan Profil / Katalog Toko Ini"
                      >
                        <Flag size={14} />
                        <span>Laporkan</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button 
                        className="btn-secondary" 
                        onClick={goToCatalog}
                        style={{ padding: '0.45rem 0.95rem', fontSize: '0.82rem', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}
                      >
                        <Eye size={14} />
                        <span>Lihat Toko Publik</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActionMenuData({ type: 'admin_menu' })}
                        className="header-menu-pill-btn"
                        title="Menu Pengelola"
                      >
                        <Menu size={15} />
                        <span>Menu Admin</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            {error && (
              <div className="nav-actions" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <button 
                  type="button" 
                  className="btn-secondary" 
                  onClick={() => { window.location.href = window.location.origin; }}
                  style={{ padding: '0.45rem 1rem', fontSize: '0.82rem', fontWeight: 700, borderRadius: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', border: '1px solid var(--border-light)' }}
                >
                  <Globe size={14} />
                  Portal Utama
                </button>
              </div>
            )}
            </div>
          </header>
        )}
      </div>
      </ErrorBoundary>
      )}
    </>
  );
};
