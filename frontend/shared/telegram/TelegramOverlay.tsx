import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';

export interface TelegramOverlayProps {
  open: boolean;
  onClose: () => void;
  device: 'desktop' | 'tablet' | 'mobile';
  isDark: boolean;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  modalId: string;
  useBackHandler?: (opts: { isOpen: boolean; onClose: () => void; modalId?: string }) => void;
  MobileSheetStackComponent?: React.ComponentType<{ isDark?: boolean; children: React.ReactNode }>;
}

const SHEET_EASE = 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)';

function useNoopBackHandler(_opts: { isOpen: boolean; onClose: () => void; modalId?: string }): void {
  // No-op default when host SPA does not supply a history back interceptor.
}

interface MobileSheetContentProps {
  onClose: () => void;
  isDark: boolean;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  modalId: string;
  useBackHandler: (opts: { isOpen: boolean; onClose: () => void; modalId?: string }) => void;
  MobileSheetStackComponent?: React.ComponentType<{ isDark?: boolean; children: React.ReactNode }>;
}

const MobileSheetSurface: React.FC<MobileSheetContentProps> = ({
  onClose,
  isDark,
  title,
  subtitle,
  icon,
  footer,
  children,
  modalId,
  useBackHandler,
  MobileSheetStackComponent,
}) => {
  const titleId = useId();
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isClosingSheet, setIsClosingSheet] = useState(false);
  const [isEntered, setIsEntered] = useState(false);
  const dragStartYRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const dismissSheetSmoothly = useCallback(() => {
    if (isClosingSheet) return;
    setIsDragging(false);
    setIsClosingSheet(true);
    setDragY(typeof window !== 'undefined' ? window.innerHeight || 700 : 700);
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onClose();
    }, 240);
  }, [isClosingSheet, onClose]);

  useBackHandler({
    isOpen: true,
    onClose: dismissSheetSmoothly,
    modalId,
  });

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      setIsEntered(true);
    });
    return () => {
      window.cancelAnimationFrame(raf);
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, []);

  const translateY = isClosingSheet ? dragY : isEntered ? dragY : 420;

  const innerContent = (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
      <div
        className="tg-sheet-drag-zone"
        onPointerDown={(e) => {
          dragStartYRef.current = e.clientY;
          setIsDragging(true);
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore unsupported capture
          }
        }}
        onPointerMove={(e) => {
          if (dragStartYRef.current === null) return;
          const delta = e.clientY - dragStartYRef.current;
          if (delta < 0) {
            setDragY(Math.max(-24, delta * 0.18));
          } else {
            setDragY(delta);
          }
        }}
        onPointerUp={() => {
          if (dragStartYRef.current === null) return;
          dragStartYRef.current = null;
          setIsDragging(false);
          if (dragY >= 70) {
            dismissSheetSmoothly();
          } else {
            setDragY(0);
          }
        }}
        onPointerCancel={() => {
          dragStartYRef.current = null;
          setIsDragging(false);
          setDragY(0);
        }}
      >
        <div className="tg-sheet-handle" aria-hidden="true" />
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
          {icon && (
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: '0.65rem',
                background: 'var(--tg-accent-soft)',
                color: 'var(--tg-accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {icon}
            </div>
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2
              id={titleId}
              style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: 'var(--tg-text)' }}
            >
              {title}
            </h2>
            {subtitle && (
              <div style={{ fontSize: '0.74rem', color: 'var(--tg-text-muted)', marginTop: '0.1rem' }}>
                {subtitle}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="tg-sheet-body">{children}</div>
      {footer && <div className="tg-sheet-footer">{footer}</div>}
    </div>
  );

  return (
    <div
      className="tg-sheet-backdrop"
      data-tg-theme={isDark ? 'dark' : 'light'}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          dismissSheetSmoothly();
        }
      }}
    >
      <div
        className="tg-sheet-surface"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{
          transform: `translate3d(0, ${translateY}px, 0)`,
          transition: isDragging ? 'none' : SHEET_EASE,
        }}
      >
        {MobileSheetStackComponent ? (
          <MobileSheetStackComponent isDark={isDark}>{innerContent}</MobileSheetStackComponent>
        ) : (
          innerContent
        )}
        <div className="tg-sheet-apron" aria-hidden="true" />
      </div>
    </div>
  );
};

interface NativeDialogSurfaceProps {
  onClose: () => void;
  isDark: boolean;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  modalId: string;
  useBackHandler: (opts: { isOpen: boolean; onClose: () => void; modalId?: string }) => void;
}

const NativeDialogSurface: React.FC<NativeDialogSurfaceProps> = ({
  onClose,
  isDark,
  title,
  subtitle,
  icon,
  footer,
  children,
  modalId,
  useBackHandler,
}) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pointerDownOnDialogRef = useRef(false);

  const closeNativeDialog = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    } else {
      onClose();
    }
  }, [onClose]);

  useBackHandler({
    isOpen: true,
    onClose: closeNativeDialog,
    modalId,
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      try {
        dialog.showModal();
      } catch {
        // Ignore if already open
      }
    }
    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  const supportsClosedBy =
    typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;

  return (
    <dialog
      ref={dialogRef}
      className="tg-native-dialog"
      data-tg-theme={isDark ? 'dark' : 'light'}
      aria-labelledby={titleId}
      {...(supportsClosedBy ? { closedBy: 'any' } : {})}
      onClose={() => {
        onClose();
      }}
      onPointerDown={(e) => {
        pointerDownOnDialogRef.current = e.target === dialogRef.current;
      }}
      onPointerUp={(e) => {
        if (!supportsClosedBy && pointerDownOnDialogRef.current && e.target === dialogRef.current) {
          dialogRef.current?.close();
        }
        pointerDownOnDialogRef.current = false;
      }}
    >
      <div className="tg-dialog-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
          {icon && (
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: '0.65rem',
                background: 'var(--tg-accent-soft)',
                color: 'var(--tg-accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {icon}
            </div>
          )}
          <div style={{ minWidth: 0 }}>
            <h2
              id={titleId}
              style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: 'var(--tg-text)' }}
            >
              {title}
            </h2>
            {subtitle && (
              <div style={{ fontSize: '0.76rem', color: 'var(--tg-text-muted)', marginTop: '0.1rem' }}>
                {subtitle}
              </div>
            )}
          </div>
        </div>
        <button
          type="button"
          className="tg-btn tg-btn-sm"
          aria-label="Tutup dialog"
          onClick={() => dialogRef.current?.close()}
          style={{ padding: '0.4rem', minWidth: 36 }}
        >
          <X size={16} strokeWidth={2} />
        </button>
      </div>

      <div className="tg-dialog-body">{children}</div>
      {footer && <div className="tg-dialog-footer">{footer}</div>}
    </dialog>
  );
};

/**
 * Adaptive overlay container:
 * - Desktop & Tablet (>= 768px): Native <dialog> opened via showModal() (NO role="dialog", NO aria-modal, NO manual focus trap).
 * - Mobile (< 768px): Slide-Up Bottom Sheet with 1:1 drag physics, upward rubber-banding (-24px),
 *   >= 70px drag-down dismissal, ZERO header close 'X' button, and optional MobileSheetStack in-sheet drill-down.
 */
export const TelegramOverlay: React.FC<TelegramOverlayProps> = ({
  open,
  onClose,
  device,
  isDark,
  title,
  subtitle,
  icon,
  footer,
  children,
  modalId,
  useBackHandler = useNoopBackHandler,
  MobileSheetStackComponent,
}) => {
  if (!open) return null;

  if (device === 'mobile') {
    return (
      <MobileSheetSurface
        onClose={onClose}
        isDark={isDark}
        title={title}
        subtitle={subtitle}
        icon={icon}
        footer={footer}
        modalId={modalId}
        useBackHandler={useBackHandler}
        MobileSheetStackComponent={MobileSheetStackComponent}
      >
        {children}
      </MobileSheetSurface>
    );
  }

  return (
    <NativeDialogSurface
      onClose={onClose}
      isDark={isDark}
      title={title}
      subtitle={subtitle}
      icon={icon}
      footer={footer}
      modalId={modalId}
      useBackHandler={useBackHandler}
    >
      {children}
    </NativeDialogSurface>
  );
};
