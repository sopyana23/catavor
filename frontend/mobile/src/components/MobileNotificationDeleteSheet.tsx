import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { useModalBackHandler } from '../utils/navigation';
import {
  buildNotificationDeleteCopy,
  type PendingNotificationDeleteAction,
} from '../../../shared/broadcast/notificationDeleteConfirm';

export interface MobileNotificationDeleteSheetProps {
  action: PendingNotificationDeleteAction | null;
  onClose: () => void;
  onConfirm: (action: PendingNotificationDeleteAction) => void;
}

/** Native slide-up confirmation bottom sheet for Mobile notification deletion. */
export const MobileNotificationDeleteSheet: React.FC<MobileNotificationDeleteSheetProps> = ({
  action,
  onClose,
  onConfirm,
}) => {
  const isOpen = Boolean(action);
  const [isClosing, setIsClosing] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const isDraggingRef = useRef(false);
  const pointerStartYRef = useRef(0);
  const currentDragYRef = useRef(0);
  const animationFrameId = useRef<number | null>(null);

  const closeWithAnimation = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    isDraggingRef.current = false;

    if (sheetRef.current) {
      sheetRef.current.style.transition = 'transform 0.26s cubic-bezier(0.16, 1, 0.3, 1)';
      sheetRef.current.style.transform = 'translateY(100%)';
    }
    if (backdropRef.current) {
      backdropRef.current.style.transition = 'opacity 0.22s cubic-bezier(0.16, 1, 0.3, 1)';
      backdropRef.current.style.opacity = '0';
    }

    window.setTimeout(() => {
      setIsClosing(false);
      onClose();
    }, 240);
  }, [isClosing, onClose]);

  useModalBackHandler({
    isOpen: isOpen && !isClosing,
    onClose: closeWithAnimation,
    modalId: 'mobile-notification-delete-confirm',
  });

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (prevIsOpen !== isOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setIsClosing(false);
    }
  }

  useEffect(() => {
    if (!isOpen) return;
    isDraggingRef.current = false;
    currentDragYRef.current = 0;

    const frameId = requestAnimationFrame(() => {
      if (sheetRef.current) {
        sheetRef.current.style.transition = 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)';
        sheetRef.current.style.transform = 'translateY(0px)';
      }
      if (backdropRef.current) {
        backdropRef.current.style.transition = 'opacity 0.24s ease-out';
        backdropRef.current.style.opacity = '1';
      }
      cancelBtnRef.current?.focus();
    });
    return () => cancelAnimationFrame(frameId);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeWithAnimation();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeWithAnimation]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isClosing) return;
    if ((e.target as HTMLElement).closest('button, a, input')) return;

    isDraggingRef.current = true;
    pointerStartYRef.current = e.clientY;
    currentDragYRef.current = 0;

    if (sheetRef.current) {
      sheetRef.current.style.transition = 'none';
    }
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || isClosing) return;
    const delta = e.clientY - pointerStartYRef.current;
    const targetY =
      delta > 0 ? delta : Math.max(-24, (delta * 24) / (60 + Math.abs(delta)));
    currentDragYRef.current = targetY;

    if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
    animationFrameId.current = requestAnimationFrame(() => {
      if (sheetRef.current) {
        sheetRef.current.style.transform = `translateY(${targetY}px)`;
      }
      if (backdropRef.current && targetY > 0) {
        backdropRef.current.style.opacity = String(Math.max(0.2, 1 - targetY / 320));
      }
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || isClosing) return;
    isDraggingRef.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}

    if (currentDragYRef.current >= 70) {
      closeWithAnimation();
    } else {
      if (sheetRef.current) {
        sheetRef.current.style.transition = 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)';
        sheetRef.current.style.transform = 'translateY(0px)';
      }
      if (backdropRef.current) {
        backdropRef.current.style.transition = 'opacity 0.25s ease';
        backdropRef.current.style.opacity = '1';
      }
    }
  };

  if (!action) return null;
  const copy = buildNotificationDeleteCopy(action);

  const sheetNode = (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 999999,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        pointerEvents: 'auto',
      }}
    >
      <div
        ref={backdropRef}
        onClick={closeWithAnimation}
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: 'rgba(2, 6, 23, 0.65)',
          backdropFilter: 'blur(4px)',
          WebkitBackdropFilter: 'blur(4px)',
          opacity: 0,
        }}
      />

      <div
        ref={sheetRef}
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '100vw',
          maxHeight: '85dvh',
          backgroundColor: 'var(--bg-card, #0f172a)',
          borderTop: '1px solid var(--border-light)',
          borderTopLeftRadius: '1.35rem',
          borderTopRightRadius: '1.35rem',
          boxShadow: '0 -12px 40px rgba(0, 0, 0, 0.35)',
          display: 'flex',
          flexDirection: 'column',
          overflowX: 'hidden',
          boxSizing: 'border-box',
          transform: 'translateY(100%)',
          willChange: 'transform',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1rem)',
        }}
      >
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            touchAction: 'none',
            padding: '0.65rem clamp(0.95rem, 4vw, 1.25rem) 0.75rem clamp(0.95rem, 4vw, 1.25rem)',
            borderBottom: '1px solid var(--border-light)',
            cursor: 'grab',
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              width: '40px',
              height: '4px',
              borderRadius: '999px',
              backgroundColor: 'var(--border-hover, rgba(148, 163, 184, 0.45))',
              margin: '0 auto 0.8rem auto',
            }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '0.75rem',
                backgroundColor: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#ef4444',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Trash2 size={18} />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <h2
                style={{
                  margin: 0,
                  fontSize: '0.98rem',
                  fontWeight: 800,
                  color: 'var(--text-primary)',
                }}
              >
                {copy.title}
              </h2>
            </div>
          </div>
        </div>

        <div
          style={{
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain',
            padding: '1rem clamp(0.95rem, 4vw, 1.25rem)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem',
            boxSizing: 'border-box',
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: '0.84rem',
              lineHeight: 1.55,
              color: 'var(--text-secondary)',
            }}
          >
            {copy.description}
          </p>

          {copy.previewTitle && (
            <div
              style={{
                padding: '0.75rem 0.9rem',
                borderRadius: '0.75rem',
                backgroundColor: 'var(--bg-deep)',
                border: '1px solid var(--border-light)',
                fontSize: '0.8rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                lineHeight: 1.45,
                wordBreak: 'break-word',
              }}
            >
              &ldquo;{copy.previewTitle}&rdquo;
            </div>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.55rem',
              padding: '0.7rem 0.85rem',
              borderRadius: '0.75rem',
              backgroundColor: 'rgba(245, 158, 11, 0.1)',
              border: '1px solid rgba(245, 158, 11, 0.25)',
              fontSize: '0.76rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.5,
            }}
          >
            <AlertTriangle size={15} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '2px' }} />
            <span>{copy.warningNote}</span>
          </div>
        </div>

        <div
          style={{
            padding: '0.35rem clamp(0.95rem, 4vw, 1.25rem) 0.25rem clamp(0.95rem, 4vw, 1.25rem)',
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.65rem',
            boxSizing: 'border-box',
          }}
        >
          <button
            ref={cancelBtnRef}
            type="button"
            autoFocus
            onClick={closeWithAnimation}
            style={{
              width: '100%',
              minHeight: '48px',
              padding: '0 0.75rem',
              borderRadius: '0.8rem',
              border: '1px solid var(--border-hover, var(--border-light, #cbd5e1))',
              backgroundColor: 'var(--bg-deep)',
              color: 'var(--text-primary)',
              fontSize: '0.86rem',
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              boxSizing: 'border-box',
            }}
          >
            {copy.cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              const target = action;
              onClose();
              onConfirm(target);
            }}
            style={{
              width: '100%',
              minHeight: '48px',
              padding: '0 0.75rem',
              borderRadius: '0.8rem',
              border: '1px solid rgba(239, 68, 68, 0.45)',
              backgroundColor: '#ef4444',
              color: '#ffffff',
              fontSize: '0.86rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              whiteSpace: 'nowrap',
              boxSizing: 'border-box',
            }}
          >
            <Trash2 size={15} />
            <span>{copy.confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(sheetNode, document.body) : null;
};
