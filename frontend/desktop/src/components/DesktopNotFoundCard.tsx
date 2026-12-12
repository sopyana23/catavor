import React from 'react';
import { Ban, Compass, Plus, Store } from 'lucide-react';
import { getNotFoundCopy } from '../../../shared/navigation/notFoundCopy';
import { getLastStoreProfileError } from '../../../shared/store/storeProfileFetcher';

export interface DesktopNotFoundCardProps {
  storeSlug: string | null;
}

export const DesktopNotFoundCard: React.FC<DesktopNotFoundCardProps> = ({ storeSlug }) => {
  return (
    <div 
            className="animate-fade-in" 
            style={{ 
              padding: '4rem 2.5rem 3rem 2.5rem', 
              textAlign: 'center', 
              borderRadius: '1.25rem',
              backgroundColor: 'var(--bg-card, #ffffff)',
              border: '1px solid var(--border-light, #e2e8f0)',
              boxShadow: '0 20px 40px -15px rgba(15, 23, 42, 0.06), 0 4px 6px -2px rgba(15, 23, 42, 0.02)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '1.35rem',
              position: 'relative',
              maxWidth: '620px',
              margin: '3rem auto'
            }}
          >
            {/* Status Badge */}
            {(() => {
              const pathnameSlug = typeof window !== 'undefined'
                ? window.location.pathname.split('/').filter(Boolean)[0] || null
                : null;
              const lastError = getLastStoreProfileError(storeSlug) || getLastStoreProfileError(pathnameSlug);
              const isStoreBanned = lastError?.code === 'STORE_BANNED';

              if (isStoreBanned) {
                return (
                  <>
                    <div style={{ 
                      display: 'inline-flex', 
                      alignItems: 'center', 
                      gap: '0.5rem', 
                      padding: '0.35rem 1rem', 
                      borderRadius: '9999px', 
                      backgroundColor: 'rgba(100, 116, 139, 0.1)', 
                      border: '1px solid rgba(100, 116, 139, 0.24)', 
                      color: 'var(--text-secondary, #475569)', 
                      fontSize: '0.75rem', 
                      fontWeight: 700, 
                      letterSpacing: '0.04em',
                      textTransform: 'uppercase'
                    }}>
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: 'var(--text-secondary, #475569)' }} />
                      Katalog Tidak Tersedia
                    </div>

                    <div 
                      style={{ 
                        width: '88px', 
                        height: '88px', 
                        borderRadius: '1.5rem', 
                        backgroundColor: 'rgba(100, 116, 139, 0.08)', 
                        border: '1px solid rgba(100, 116, 139, 0.18)', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        color: 'var(--text-secondary, #475569)',
                      }}
                    >
                      <Ban size={42} strokeWidth={1.75} />
                    </div>

                    <div style={{ maxWidth: '480px', margin: '0 auto' }}>
                      <h3 style={{ 
                        fontSize: '1.6rem', 
                        fontWeight: 800, 
                        color: 'var(--text-primary, #0f172a)', 
                        marginBottom: '0.5rem', 
                        letterSpacing: '-0.02em',
                        fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif"
                      }}>
                        Katalog Tidak Lagi Tersedia
                      </h3>
                      <p style={{ 
                        fontSize: '0.94rem', 
                        color: 'var(--text-muted, #64748b)', 
                        lineHeight: 1.65, 
                        margin: 0 
                      }}>
                        Katalog ini tidak lagi tersedia di Catavor.
                      </p>
                    </div>
                  </>
                );
              }

              const notFoundCopy = getNotFoundCopy({
                storeSlug,
                host: typeof window !== 'undefined' ? window.location.host : 'catavor.com',
                pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
              });
              return (
                <>
                  <div style={{ 
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    gap: '0.5rem', 
                    padding: '0.35rem 1rem', 
                    borderRadius: '9999px', 
                    backgroundColor: 'rgba(30, 58, 138, 0.06)', 
                    border: '1px solid rgba(30, 58, 138, 0.14)', 
                    color: 'var(--primary, #1e3a8a)', 
                    fontSize: '0.75rem', 
                    fontWeight: 700, 
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase'
                  }}>
                    <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: 'var(--primary, #1e3a8a)' }} />
                    {notFoundCopy.badge}
                  </div>

                  {/* Premium Icon Badge */}
                  <div 
                    style={{ 
                      width: '88px', 
                      height: '88px', 
                      borderRadius: '1.5rem', 
                      backgroundColor: 'rgba(30, 58, 138, 0.05)', 
                      border: '1px solid rgba(30, 58, 138, 0.12)', 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center', 
                      color: 'var(--primary, #1e3a8a)',
                      boxShadow: 'inset 0 1px 1px rgba(255, 255, 255, 0.9), 0 6px 16px rgba(30, 58, 138, 0.06)'
                    }}
                  >
                    {notFoundCopy.isCatalogContext ? <Store size={44} strokeWidth={1.75} /> : <Compass size={44} strokeWidth={1.75} />}
                  </div>

                  {/* Text Content */}
                  <div style={{ maxWidth: '480px', margin: '0 auto' }}>
                    <h3 style={{ 
                      fontSize: '1.6rem', 
                      fontWeight: 800, 
                      color: 'var(--text-primary, #0f172a)', 
                      marginBottom: '0.5rem', 
                      letterSpacing: '-0.02em',
                      fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif"
                    }}>
                      {notFoundCopy.title}
                    </h3>
                    <p style={{ 
                      fontSize: '0.94rem', 
                      color: 'var(--text-muted, #64748b)', 
                      lineHeight: 1.65, 
                      margin: 0 
                    }}>
                      {notFoundCopy.prefix}
                      <strong style={{ color: 'var(--text-primary, #0f172a)', fontWeight: 700 }}>{notFoundCopy.highlightTarget}</strong>
                      {notFoundCopy.suffix}
                    </p>
                  </div>
                </>
              );
            })()}

            {/* Actions */}
            <div style={{ display: 'flex', gap: '0.85rem', marginTop: '0.4rem', justifyContent: 'center' }}>
              <button 
                type="button"
                className="btn-primary" 
                onClick={() => { window.location.href = window.location.origin; }}
                style={{ 
                  padding: '0.82rem 1.6rem', 
                  fontSize: '0.88rem', 
                  fontWeight: 700, 
                  borderRadius: '0.75rem', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.5rem', 
                  cursor: 'pointer',
                  boxShadow: '0 4px 14px rgba(30, 58, 138, 0.2)'
                }}
              >
                <Compass size={18} />
                Ke Halaman Utama Portal
              </button>
              <button 
                type="button"
                className="btn-secondary" 
                onClick={() => { window.location.href = `${window.location.origin}/register`; }}
                style={{ 
                  padding: '0.82rem 1.5rem', 
                  fontSize: '0.88rem', 
                  fontWeight: 700, 
                  borderRadius: '0.75rem', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.45rem', 
                  backgroundColor: 'var(--bg-card, #ffffff)', 
                  border: '1px solid var(--border-light, #cbd5e1)',
                  color: 'var(--text-primary, #0f172a)',
                  cursor: 'pointer'
                }}
              >
                <Plus size={17} />
                Buat Katalog Anda
              </button>
            </div>

            {/* Brand Platform Footer */}
            <div style={{ borderTop: '1px solid var(--border-light, #f1f5f9)', paddingTop: '1rem', width: '100%', marginTop: '0.5rem' }}>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted, #94a3b8)', margin: 0, fontWeight: 500 }}>
                Powered by <strong style={{ color: 'var(--text-secondary, #64748b)', fontWeight: 700 }}>Catavor</strong> • Multi-Tenant Digital Catalog Platform
              </p>
            </div>
          </div>
  );
};
