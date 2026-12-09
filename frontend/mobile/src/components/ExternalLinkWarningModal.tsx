import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  ShieldAlert,
  ExternalLink,
  Copy,
  Check,
  Globe,
  AlertTriangle
} from 'lucide-react';
import { cleanDomainString, addUserTrustedDomain } from '../utils/urlSecurity';
import { useModalBackHandler } from '../utils/navigation';

export interface ExternalLinkWarningModalProps {
  url: string | null;
  onClose: () => void;
  onProceed?: (url: string) => void;
  theme?: any;
  isDark?: boolean;
}

export const ExternalLinkWarningModal: React.FC<ExternalLinkWarningModalProps> = ({
  url,
  onClose,
  onProceed,
  theme
}) => {
  const [dontRemind, setDontRemind] = useState(false);
  const [copied, setCopied] = useState(false);

  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const dragStartY = React.useRef(0);
  const closeTimerRef = React.useRef<number | null>(null);

  const [prevUrl, setPrevUrl] = useState(url);
  if (prevUrl !== url) {
    setPrevUrl(url);
    setDontRemind(false);
    setCopied(false);
    setIsClosing(false);
    setDragY(0);
  }

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const closeWithAnimation = useCallback(() => {
    if (closeTimerRef.current !== null) return;
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setIsClosing(false);
      setDragY(0);
      onClose();
    }, 280);
  }, [onClose]);

  useModalBackHandler({
    isOpen: Boolean(url),
    onClose: closeWithAnimation,
    modalId: 'external-link-warning-modal-mobile'
  });

  const handleDragStart = (clientY: number) => {
    dragStartY.current = clientY;
    setIsDragging(true);
  };

  const handleDragMove = (clientY: number) => {
    if (!isDragging) return;
    const delta = clientY - dragStartY.current;
    setDragY(delta >= 0 ? delta : -24 * (1 - Math.exp(delta / 80)));
  };

  const handleDragEnd = () => {
    if (!isDragging) return;
    setIsDragging(false);
    if (dragY >= 70) {
      closeWithAnimation();
    } else {
      setDragY(0);
    }
  };

  useEffect(() => {
    if (!url) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeWithAnimation();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [url, closeWithAnimation]);

  if (!url) return null;

  const domain = cleanDomainString(url);

  const handleCopy = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable in insecure context or permission denied
    }
  };

  const handleConfirmProceed = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (dontRemind && domain) {
      addUserTrustedDomain(domain);
    }

    const newWin = window.open(url, '_blank', 'noopener,noreferrer');
    if (newWin) newWin.opener = null;

    if (onProceed) {
      onProceed(url);
    }
    closeWithAnimation();
  };

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.68)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        zIndex: 10000050,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        alignItems: 'center',
        padding: 0,
        touchAction: 'none',
        overscrollBehavior: 'contain'
      }}
      onClick={(e) => {
        e.stopPropagation();
        closeWithAnimation();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Peringatan Tautan Eksternal"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: '560px',
          width: '100%',
          maxHeight: 'min(90dvh, 90vh)',
          backgroundColor: theme?.surface || 'var(--bg-card, #0f172a)',
          backgroundImage: theme?.cardGradient || 'var(--card-bg-gradient, none)',
          borderTopLeftRadius: '1.5rem',
          borderTopRightRadius: '1.5rem',
          borderBottomLeftRadius: 0,
          borderBottomRightRadius: 0,
          border: `1px solid ${theme?.border || 'var(--border-light, rgba(255, 255, 255, 0.12))'}`,
          borderBottom: 'none',
          boxShadow: '0 -10px 40px rgba(0, 0, 0, 0.45)',
          padding: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'visible',
          position: 'relative',
          color: 'var(--text-primary, #ffffff)',
          transform: isClosing ? 'translateY(100%)' : `translateY(${dragY}px)`,
          transition: isDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
          boxSizing: 'border-box'
        }}
      >
        <div
          aria-hidden="true"
          data-sheet-apron="true"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: '-64px',
            height: '65px',
            backgroundColor: theme?.bgCard || 'var(--bg-card, #1e293b)',
            pointerEvents: 'none',
          }}
        />
        {/* Pinned Sheet Drag Handle Bar + Clean Header (NO Close/X button) */}
        <div
          onMouseDown={e => handleDragStart(e.clientY)}
          onMouseMove={e => isDragging && handleDragMove(e.clientY)}
          onMouseUp={handleDragEnd}
          onTouchStart={e => handleDragStart(e.touches[0].clientY)}
          onTouchMove={e => handleDragMove(e.touches[0].clientY)}
          onTouchEnd={handleDragEnd}
          style={{
            flexShrink: 0,
            cursor: isDragging ? 'grabbing' : 'grab',
            touchAction: 'none',
            userSelect: 'none',
            padding: '0.65rem 1.15rem 0.85rem',
            borderBottom: `1px solid ${theme?.border || 'var(--border-light, rgba(255, 255, 255, 0.08))'}`
          }}
        >
          <div style={{ paddingBottom: '0.65rem', display: 'flex', justifyContent: 'center' }}>
            <div
              style={{
                width: '44px',
                height: '5px',
                backgroundColor: theme?.border || 'var(--border-light, rgba(255, 255, 255, 0.25))',
                borderRadius: '9999px',
                transform: isDragging ? 'scaleX(1.12)' : 'scaleX(1)',
                transition: 'transform 0.15s ease'
              }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', minWidth: 0 }}>
            <div style={{
              width: '42px',
              height: '42px',
              borderRadius: '0.9rem',
              backgroundColor: 'rgba(245, 158, 11, 0.14)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#f59e0b',
              flexShrink: 0
            }}>
              <ShieldAlert size={22} />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-primary, #ffffff)', letterSpacing: '-0.02em', lineHeight: 1.25 }}>
                Peringatan Tautan Eksternal
              </h4>
              <div style={{ fontSize: '0.73rem', color: 'var(--status-warning-text, #92400e)', fontWeight: 700, marginTop: '0.15rem' }}>
                Meninggalkan Ekosistem Catavor
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Content Body (Safe on narrow & short mobile viewports) */}
        <div
          style={{
            flex: '1 1 auto',
            minHeight: 0,
            overflowY: 'auto',
            overflowX: 'hidden',
            WebkitOverflowScrolling: 'touch',
            overscrollBehaviorY: 'contain',
            padding: '0.9rem 1.15rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem',
            boxSizing: 'border-box'
          }}
        >
          {/* Body Description & Security Guidance */}
          <div style={{
            padding: '0.8rem 0.95rem',
            borderRadius: '0.85rem',
            backgroundColor: 'rgba(245, 158, 11, 0.08)',
            border: '1px solid rgba(245, 158, 11, 0.22)',
            color: 'var(--text-primary, #ffffff)',
            fontSize: '0.76rem',
            lineHeight: 1.5,
            display: 'flex',
            gap: '0.6rem',
            boxSizing: 'border-box'
          }}>
            <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: '2px', color: '#f59e0b' }} />
            <div style={{ minWidth: 0 }}>
              Anda akan diarahkan ke situs eksternal pihak ketiga. Pastikan Anda mempercayai tautan ini dan <strong style={{ color: 'var(--text-primary, #ffffff)' }}>jangan pernah membagikan kata sandi</strong> atau data rahasia akun Catavor Anda di situs luar.
            </div>
          </div>

          {/* Target URL Preview Box */}
          <div style={{
            borderRadius: '0.95rem',
            backgroundColor: 'var(--bg-deep, rgba(0, 0, 0, 0.05))',
            border: '1px solid var(--border-light, rgba(255, 255, 255, 0.08))',
            padding: '0.8rem 0.95rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
            boxSizing: 'border-box',
            minWidth: 0
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0, flex: 1 }}>
                <Globe size={14} style={{ color: 'var(--primary, #3b82f6)', flexShrink: 0 }} />
                <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary, #ffffff)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {domain || 'Domain Eksternal'}
                </span>
              </div>
              <span style={{
                fontSize: '0.66rem',
                fontWeight: 700,
                padding: '0.15rem 0.5rem',
                borderRadius: '999px',
                backgroundColor: 'var(--status-warning-bg, rgba(217, 119, 6, 0.12))',
                color: 'var(--status-warning-text, #92400e)',
                border: '1px solid var(--status-warning-border, rgba(217, 119, 6, 0.30))',
                flexShrink: 0
              }}>
                Pihak Ketiga
              </span>
            </div>

            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              backgroundColor: 'var(--bg-card, rgba(0, 0, 0, 0.2))',
              borderRadius: '0.65rem',
              padding: '0.45rem 0.65rem',
              border: '1px solid var(--border-light, rgba(255, 255, 255, 0.06))',
              minWidth: 0
            }}>
              <span style={{
                fontSize: '0.72rem',
                color: 'var(--primary, #3b82f6)',
                fontFamily: 'monospace',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                flex: 1,
                minWidth: 0
              }}>
                {url}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                style={{
                  background: 'none',
                  border: 'none',
                  color: copied ? 'var(--status-open-text, #065f46)' : 'var(--text-secondary, #94a3b8)',
                  cursor: 'pointer',
                  padding: '0.25rem 0.55rem',
                  minWidth: '44px',
                  minHeight: '44px',
                  borderRadius: '0.4rem',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.25rem',
                  flexShrink: 0
                }}
                title="Salin URL Lengkap"
              >
                {copied ? <Check size={12} color="#10b981" /> : <Copy size={12} />}
                <span>{copied ? 'Tersalin' : 'Salin'}</span>
              </button>
            </div>
          </div>

          {/* Checkbox: Jangan Ingatkan Lagi */}
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              cursor: 'pointer',
              userSelect: 'none',
              padding: '0.25rem 0.1rem',
              minHeight: '44px',
              boxSizing: 'border-box'
            }}
          >
            <input
              type="checkbox"
              checked={dontRemind}
              onChange={e => setDontRemind(e.target.checked)}
              style={{
                width: '18px',
                height: '18px',
                accentColor: 'var(--primary, #2563eb)',
                cursor: 'pointer',
                borderRadius: '4px',
                flexShrink: 0
              }}
            />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary, #94a3b8)', fontWeight: 600, lineHeight: 1.35, overflowWrap: 'anywhere' }}>
              Jangan ingatkan saya lagi untuk domain <strong style={{ color: 'var(--text-primary, #ffffff)' }}>{domain}</strong>
            </span>
          </label>
        </div>

        {/* Pinned Footer Action Buttons (Always visible & never clipped on Mobile) */}
        <div
          style={{
            flexShrink: 0,
            padding: '0.75rem 1.15rem calc(1.25rem + env(safe-area-inset-bottom, 0px))',
            borderTop: `1px solid ${theme?.border || 'var(--border-light, rgba(255, 255, 255, 0.08))'}`,
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.35fr)',
            gap: '0.65rem',
            boxSizing: 'border-box'
          }}
        >
          <button
            type="button"
            onClick={closeWithAnimation}
            style={{
              minHeight: '44px',
              minWidth: 0,
              padding: '0.65rem 0.85rem',
              borderRadius: '0.75rem',
              backgroundColor: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.06))',
              border: '1px solid var(--border-light, rgba(255, 255, 255, 0.12))',
              color: 'var(--text-primary, #ffffff)',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxSizing: 'border-box'
            }}
          >
            Batal
          </button>

          <button
            type="button"
            onClick={handleConfirmProceed}
            style={{
              minHeight: '44px',
              minWidth: 0,
              padding: '0.65rem 0.9rem',
              borderRadius: '0.75rem',
              backgroundColor: 'var(--primary, #2563eb)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              color: 'var(--on-primary, #ffffff)',
              fontSize: '0.82rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              boxShadow: '0 4px 14px var(--primary-glow, rgba(37, 99, 235, 0.3))',
              transition: 'all 0.15s ease',
              boxSizing: 'border-box'
            }}
          >
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Buka Tautan</span>
            <ExternalLink size={14} style={{ flexShrink: 0 }} />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
