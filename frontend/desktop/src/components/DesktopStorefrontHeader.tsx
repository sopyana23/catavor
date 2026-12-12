import React from 'react';
import { ArrowRight, ExternalLink, Eye, Flag, Globe, Info, LayoutDashboard, LayoutGrid, Link2, Menu, Pencil, Share2 } from 'lucide-react';
import { buildCanonicalStoreURL, buildPublicStorePath, isOnActiveCustomDomain } from '../../../shared/custom-domain/hostContext';
import { resolveStorefrontBrandingPolicy } from '../../../shared/branding/storefrontBrandingTier';
import { PublicVerifiedBadge } from '../../../shared/compliance/PublicVerifiedBadge';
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
  hideReportAction?: boolean;
  setActionMenuData: (val: any) => void;
}

export const DesktopStoreOwnerPreviewBar: React.FC<{
  isPublicPreviewMode: boolean;
  isDetailActive: boolean;
  handleCloseDetail: () => void;
  setView: (v: any) => void;
  getStoreSlug: () => string | null;
  settings?: any;
  selectedFauna?: any;
  canEditCurrentItem?: boolean;
  openEditModal?: (item: any) => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({
  isPublicPreviewMode,
  isDetailActive,
  handleCloseDetail,
  setView,
  getStoreSlug,
  settings,
  selectedFauna,
  canEditCurrentItem = false,
  openEditModal,
  showToast,
}) => {
  const renderStoreOwnerPreviewBar = (_options?: { isDetail?: boolean }) => {
    if (!isPublicPreviewMode) return null;
    const slug = settings?.slug || getStoreSlug() || '';
    const canonicalPublicUrl = slug
      ? buildCanonicalStoreURL(slug, settings?.custom_domain, settings?.custom_domain_status)
      : (typeof window !== 'undefined' ? window.location.origin : '/');
    const publicTargetPath = isDetailActive && selectedFauna?.id && slug
      ? `${canonicalPublicUrl}?item=${selectedFauna.id}`
      : canonicalPublicUrl;
    const isSuspended = Boolean(settings?.is_suspended || settings?.dormancy_status === 'suspended');
    const isWarning = settings?.dormancy_status === 'warning_1' || settings?.dormancy_status === 'warning_2';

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
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', minWidth: 0 }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                Mode Pratinjau
              </span>
              <span style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                padding: '0.12rem 0.5rem',
                borderRadius: '999px',
                backgroundColor: isSuspended ? 'rgba(239, 68, 68, 0.14)' : isWarning ? 'rgba(245, 158, 11, 0.14)' : 'var(--primary-glow)',
                color: isSuspended ? '#ef4444' : isWarning ? '#d97706' : 'var(--primary-strong, var(--primary))',
                border: '1px solid var(--border-light)',
                whiteSpace: 'nowrap',
              }}>
                {isSuspended ? 'Ditangguhkan' : isWarning ? 'Peringatan Akun' : 'Tayang Publik'}
              </span>
              <span style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                — Perubahan terlihat nyata tanpa menghitung statistik toko
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
            {isDetailActive && canEditCurrentItem && selectedFauna && openEditModal && (
              <button
                type="button"
                disabled={isSuspended}
                onClick={() => {
                  if (isSuspended) return;
                  const target = selectedFauna;
                  handleCloseDetail();
                  openEditModal(target);
                }}
                style={{
                  backgroundColor: 'var(--bg-card-hover)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-light)',
                  padding: '0.32rem 0.78rem',
                  borderRadius: '999px',
                  fontWeight: 700,
                  fontSize: '0.74rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  cursor: isSuspended ? 'not-allowed' : 'pointer',
                  opacity: isSuspended ? 0.5 : 1,
                  whiteSpace: 'nowrap',
                }}
                title="Edit item ini langsung dari pratinjau"
              >
                <Pencil size={12} />
                <span>Edit Item</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (!publicTargetPath) return;
                navigator.clipboard?.writeText(publicTargetPath)
                  .then(() => showToast?.('Tautan publik disalin (aman dibagikan ke pembeli)', 'success'))
                  .catch(() => showToast?.('Tautan publik: ' + publicTargetPath, 'info'));
              }}
              style={{
                backgroundColor: 'var(--bg-card-hover)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-light)',
                padding: '0.32rem 0.75rem',
                borderRadius: '999px',
                fontWeight: 600,
                fontSize: '0.74rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
              title="Salin tautan halaman publik (bukan URL pratinjau)"
            >
              <Link2 size={12} />
              <span>Salin Link Publik</span>
            </button>
            {slug && (
              <a
                href={isDetailActive && selectedFauna?.id ? `${buildPublicStorePath(slug)}?item=${selectedFauna.id}` : buildPublicStorePath(slug)}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  backgroundColor: 'var(--bg-card-hover)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-light)',
                  padding: '0.32rem 0.78rem',
                  borderRadius: '999px',
                  fontWeight: 700,
                  fontSize: '0.74rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                }}
                title="Buka halaman publik asli di tab baru (tanpa mode pratinjau)"
              >
                <ExternalLink size={12} />
                <span>Buka Publik</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                if (isDetailActive) {
                  handleCloseDetail();
                }
                setView('admin');
                const targetSlug = getStoreSlug();
                if (targetSlug) window.history.pushState({}, '', `/${targetSlug}/admin/items`);
              }}
              style={{
                backgroundColor: 'var(--primary)',
                color: 'var(--on-primary, #ffffff)',
                border: 'none',
                padding: '0.34rem 0.92rem',
                borderRadius: '999px',
                fontWeight: 800,
                fontSize: '0.75rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.38rem',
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
  hideReportAction = false,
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
  const isStoreVerified = Boolean(settings?.is_verified || settings?.has_verified_badge);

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
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0 }}>
                    <button
                      type="button"
                      onClick={() => {
                        if (onSelectPublicTab) {
                          onSelectPublicTab('catalog');
                        } else {
                          goToCatalog();
                        }
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        cursor: 'pointer',
                        minWidth: 0,
                      }}
                      title={settings?.store_title || 'Katalog'}
                    >
                      <span style={{
                        fontSize: '0.96rem',
                        fontWeight: 800,
                        color: 'var(--text-primary)',
                        letterSpacing: '-0.015em',
                        maxWidth: '220px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}>
                        {settings?.store_title || 'Katalog'}
                      </span>
                      <PublicVerifiedBadge isVerified={isStoreVerified} size="md" />
                    </button>
                    <span
                      aria-hidden="true"
                      style={{ width: '1px', height: '18px', backgroundColor: 'var(--border-light)', flexShrink: 0 }}
                    />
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
                  </div>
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
                      {!hideReportAction && (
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
                      )}
                    </>
                  ) : (
                    <>
                      <button 
                        className="btn-secondary" 
                        onClick={goToCatalog}
                        style={{ padding: '0.45rem 0.95rem', fontSize: '0.82rem', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}
                      >
                        <Eye size={14} />
                        <span>Pratinjau Katalog</span>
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
