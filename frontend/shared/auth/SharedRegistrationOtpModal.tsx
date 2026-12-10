import React, { useEffect, useRef, useState } from 'react';
import { SharedRegistrationOtpPanel } from './SharedRegistrationOtpPanel';

export interface SharedRegistrationOtpModalProps {
  isOpen: boolean;
  email: string;
  recipientName?: string;
  apiBase?: string;
  device?: 'desktop' | 'tablet' | 'mobile';
  initialCooldown?: number;
  initialNotice?: string | null;
  submitLabel?: string;
  cancelLabel?: string;
  onVerified: (verificationToken: string) => void;
  onClose: () => void;
}

/**
 * Fallback modal/bottom-sheet wrapper around SharedRegistrationOtpPanel.
 * Used only when a 15-minute verification token expires on Step 3 or Checkout so users
 * can re-verify without losing plan selection, coupons, or payment proof context.
 * Step 1 onboarding renders SharedRegistrationOtpPanel directly inline.
 */
export const SharedRegistrationOtpModal: React.FC<SharedRegistrationOtpModalProps> = ({
  isOpen,
  email,
  recipientName = '',
  apiBase = '/api',
  device = 'desktop',
  initialCooldown = 60,
  initialNotice = null,
  submitLabel = 'Verifikasi & Lanjutkan',
  cancelLabel = 'Batal',
  onVerified,
  onClose,
}) => {
  const [busy, setBusy] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartYRef = useRef<number | null>(null);
  const isDraggingRef = useRef(false);
  const dragYRef = useRef(0);

  const handleTouchMoveSheet = (clientY: number) => {
    if (!isDraggingRef.current || dragStartYRef.current === null) return;
    const delta = clientY - dragStartYRef.current;
    const nextY = delta >= 0 ? delta : -24 * (1 - Math.exp(delta / 80));
    dragYRef.current = nextY;
    setDragY(nextY);
  };

  const handleTouchEndSheet = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
    dragStartYRef.current = null;
    if (dragYRef.current >= 70 && !busy) {
      const targetY = typeof window !== 'undefined' ? window.innerHeight : 720;
      dragYRef.current = targetY;
      setDragY(targetY);
      setTimeout(() => {
        dragYRef.current = 0;
        setDragY(0);
        onClose();
      }, 240);
    } else {
      dragYRef.current = 0;
      setDragY(0);
    }
  };

  const [prevResetKey, setPrevResetKey] = useState({ isOpen, email });
  if (prevResetKey.isOpen !== isOpen || prevResetKey.email !== email) {
    setPrevResetKey({ isOpen, email });
    if (isOpen) {
      setDragY(0);
      setIsDragging(false);
    }
  }

  useEffect(() => {
    if (!isOpen) return;
    dragStartYRef.current = null;
  }, [isOpen, email]);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !busy) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, busy, onClose]);

  if (!isOpen) return null;

  const isMobile = device === 'mobile';

  return (
    <div
      onTouchMove={(e) => {
        if (isMobile && e.touches[0]) handleTouchMoveSheet(e.touches[0].clientY);
      }}
      onTouchEnd={() => {
        if (isMobile) handleTouchEndSheet();
      }}
      onClick={() => {
        if (!busy) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        backgroundColor: 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: isMobile ? 'flex-end' : 'center',
        justifyContent: 'center',
        padding: isMobile ? 0 : '1.25rem',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shared-reg-otp-title"
        data-bottom-sheet={isMobile ? 'true' : undefined}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: isMobile ? '100%' : '450px',
          backgroundColor: '#ffffff',
          borderRadius: isMobile ? '1.5rem 1.5rem 0 0' : '1.15rem',
          border: '1px solid #e2e8f0',
          padding: isMobile ? 0 : '1.75rem 1.65rem',
          boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.3)',
          color: '#0f172a',
          boxSizing: 'border-box',
          maxHeight: isMobile ? '90dvh' : undefined,
          display: isMobile ? 'flex' : undefined,
          flexDirection: isMobile ? 'column' : undefined,
          overflow: isMobile ? 'visible' : undefined,
          position: 'relative',
          transform: isMobile ? `translateY(${dragY}px)` : undefined,
          transition: isMobile
            ? (isDragging ? 'none' : 'transform 0.26s cubic-bezier(0.16, 1, 0.3, 1)')
            : undefined,
        }}
      >
        {isMobile && (
          <div
            onTouchStart={(e) => {
              if (busy || e.touches.length !== 1) return;
              dragStartYRef.current = e.touches[0].clientY;
              isDraggingRef.current = true;
              dragYRef.current = 0;
              setIsDragging(true);
            }}
            onTouchMove={(e) => {
              if (e.touches[0]) handleTouchMoveSheet(e.touches[0].clientY);
            }}
            onTouchEnd={handleTouchEndSheet}
            style={{
              touchAction: 'none',
              display: 'flex',
              justifyContent: 'center',
              padding: '0.75rem 0 0.5rem',
              cursor: isDragging ? 'grabbing' : 'grab',
              flexShrink: 0,
            }}
          >
            <div style={{ width: '42px', height: '4px', borderRadius: '999px', backgroundColor: '#cbd5e1' }} />
          </div>
        )}

        <div
          data-sheet-footer={isMobile ? 'true' : undefined}
          style={
            isMobile
              ? {
                  display: 'block',
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '0.25rem 1.25rem calc(1.35rem + env(safe-area-inset-bottom, 0px))',
                  overflowY: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  overscrollBehavior: 'contain',
                  flex: '1 1 auto',
                }
              : undefined
          }
        >
          <SharedRegistrationOtpPanel
            mode="modal"
            device={device}
            email={email}
            recipientName={recipientName}
            apiBase={apiBase}
            initialCooldown={initialCooldown}
            initialNotice={initialNotice}
            submitLabel={submitLabel}
            cancelLabel={cancelLabel}
            titleId="shared-reg-otp-title"
            onVerified={onVerified}
            onCancel={onClose}
            onLoadingChange={setBusy}
          />
        </div>

        {isMobile && (
          <div
            data-sheet-apron="true"
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: '-64px',
              height: '65px',
              backgroundColor: '#ffffff',
              pointerEvents: 'none',
            }}
          />
        )}
      </div>
    </div>
  );
};

export default SharedRegistrationOtpModal;
