import React, { useEffect } from 'react';
import { ArrowRight, ChevronRight, HelpCircle } from 'lucide-react';
import { scrollToStickyAnchor } from '../../../../shared/navigation/scrollAnchor';

export interface MobileLandingNavOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  headerBottomPx: number;
  rekberEnabled: boolean;
  showGuestAuthActions: boolean;
  onOpenHelp: () => void;
  onOpenLogin: () => void;
  onStartFree: () => void;
}

/**
 * Viewport-anchored navigation drawer and clickable scrim for the mobile landing page.
 * Positioned fixed outside the sticky/fixed header to prevent scroll-lock displacement.
 */
export const MobileLandingNavOverlay: React.FC<MobileLandingNavOverlayProps> = ({
  isOpen,
  onClose,
  headerBottomPx,
  rekberEnabled,
  showGuestAuthActions,
  onOpenHelp,
  onOpenLogin,
  onStartFree,
}) => {
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const safeTopPx = Math.max(48, Math.round(headerBottomPx || 64));
  const navItems = [
    { id: 'catalog-types-mobile', label: 'Tipe Katalog' },
    { id: 'features-mobile', label: 'Keunggulan' },
    { id: 'steps-mobile', label: 'Cara Kerja' },
    ...(rekberEnabled ? [{ id: 'escrow-partner-mobile', label: 'Transaksi Aman' }] : []),
    { id: 'pricing-mobile', label: 'Paket & Harga' },
    { id: 'faq-mobile', label: 'FAQ' },
  ];

  return (
    <>
      <div
        aria-hidden="true"
        data-mobile-nav-backdrop="true"
        className="portal-mobile-nav-backdrop"
        onClick={onClose}
        style={{
          position: 'fixed',
          top: `${safeTopPx}px`,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 94,
          backgroundColor: 'rgba(15, 23, 42, 0.36)',
          backdropFilter: 'blur(4px)',
          WebkitBackdropFilter: 'blur(4px)',
        }}
      />

      <nav
        aria-label="Navigasi Halaman Mobile"
        className="portal-mobile-nav-drawer"
        style={{
          position: 'fixed',
          top: `${safeTopPx}px`,
          left: 0,
          right: 0,
          zIndex: 95,
          borderTop: '1px solid #e2e8f0',
          backgroundColor: '#ffffff',
          padding: '0.5rem 1.125rem 1rem',
          maxHeight: `calc(100dvh - ${safeTopPx}px)`,
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          overscrollBehavior: 'contain',
          boxShadow: '0 18px 36px -10px rgba(15, 23, 42, 0.22)',
          boxSizing: 'border-box',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {navItems.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                onClose();
                window.setTimeout(() => {
                  scrollToStickyAnchor({
                    sectionId: item.id,
                    headerSelectorOrEl: '.portal-mobile-header',
                    breathingGapPx: 20,
                  });
                }, 65);
              }}
              style={{
                minHeight: '44px',
                padding: '0.5rem 0.25rem',
                borderBottom: '1px solid #f1f5f9',
                color: '#0f172a',
                fontSize: '0.86rem',
                fontWeight: 600,
                textDecoration: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                boxSizing: 'border-box',
              }}
            >
              <span>{item.label}</span>
              <ChevronRight size={15} style={{ color: '#94a3b8', flexShrink: 0 }} />
            </a>
          ))}
          <a
            href="/bantuan"
            onClick={(e) => {
              e.preventDefault();
              onClose();
              onOpenHelp();
            }}
            style={{
              minHeight: '44px',
              padding: '0.5rem 0.25rem',
              color: '#2563eb',
              fontSize: '0.86rem',
              fontWeight: 700,
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              boxSizing: 'border-box',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <HelpCircle size={15} />
              <span>Pusat Bantuan</span>
            </span>
            <ChevronRight size={15} style={{ color: '#60a5fa', flexShrink: 0 }} />
          </a>
        </div>

        {showGuestAuthActions && (
          <div
            style={{
              marginTop: '0.75rem',
              paddingTop: '0.75rem',
              borderTop: '1px solid #e2e8f0',
              display: 'grid',
              gridTemplateColumns: 'auto minmax(0, 1fr)',
              gap: '0.6rem',
            }}
          >
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLogin();
              }}
              style={{
                minHeight: '44px',
                padding: '0 1.15rem',
                borderRadius: '0.55rem',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#0f172a',
                fontSize: '0.82rem',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              Masuk
            </button>
            <button
              type="button"
              className="btn-portal-primary"
              onClick={() => {
                onClose();
                onStartFree();
              }}
              style={{
                minHeight: '44px',
                padding: '0 0.9rem',
                borderRadius: '0.55rem',
                fontSize: '0.82rem',
                fontWeight: 800,
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.35rem',
                cursor: 'pointer',
              }}
            >
              <span>Buat Katalog Gratis</span>
              <ArrowRight size={14} style={{ flexShrink: 0 }} />
            </button>
          </div>
        )}
      </nav>
    </>
  );
};
