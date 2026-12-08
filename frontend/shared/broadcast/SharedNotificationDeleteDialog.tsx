import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import {
  buildNotificationDeleteCopy,
  type PendingNotificationDeleteAction,
} from './notificationDeleteConfirm';

export interface SharedNotificationDeleteDialogProps {
  action: PendingNotificationDeleteAction | null;
  onCancel: () => void;
  onConfirm: (action: PendingNotificationDeleteAction) => void;
  touchFriendly?: boolean;
}

/**
 * Native top-layer modal confirmation dialog for notification deletion on Desktop and Tablet.
 */
export const SharedNotificationDeleteDialog: React.FC<SharedNotificationDeleteDialogProps> = ({
  action,
  onCancel,
  onConfirm,
  touchFriendly = false,
}) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (action) {
      if (!dialog.open) {
        dialog.showModal();
        window.requestAnimationFrame(() => {
          cancelBtnRef.current?.focus();
        });
      }
    } else if (dialog.open) {
      dialog.returnValue = '';
      dialog.close();
    }
  }, [action]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const isOutsideDialog = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    const handleCancel = (e: Event) => {
      e.preventDefault();
      onCancel();
    };

    const handleClose = () => {
      const val = dialog.returnValue;
      dialog.returnValue = '';
      if (val === 'confirm' && action) {
        onConfirm(action);
      } else if (action) {
        onCancel();
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      pressedOutsideRef.current = isOutsideDialog(e);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutsideRef.current && isOutsideDialog(e)) {
        pressedOutsideRef.current = false;
        onCancel();
      }
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      dialog.addEventListener('pointerdown', handlePointerDown);
      dialog.addEventListener('pointerup', handlePointerUp);
    }

    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [action, onCancel, onConfirm]);

  const copy = action ? buildNotificationDeleteCopy(action) : null;
  const btnMinHeight = touchFriendly ? '44px' : '40px';

  return (
    <>
      <style>{`
        dialog.catavor-notif-confirm-dialog {
          position: fixed;
          inset: 0;
          margin: auto;
          padding: 0;
          border: 1px solid var(--border-hover, var(--border-light, rgba(148, 163, 184, 0.28)));
          border-radius: 1rem;
          background: var(--bg-card, #0f172a);
          color: var(--text-primary, #f8fafc);
          width: min(calc(100vw - 2rem), 440px);
          max-width: 440px;
          max-height: calc(100dvh - 2rem);
          overflow-y: auto;
          box-shadow: 0 24px 60px rgba(2, 6, 23, 0.45);
          overscroll-behavior: contain;
          box-sizing: border-box;
        }
        dialog.catavor-notif-confirm-dialog::backdrop {
          overflow: hidden;
          overscroll-behavior: contain;
          background: rgba(2, 6, 23, 0.62);
          backdrop-filter: blur(4px);
          -webkit-backdrop-filter: blur(4px);
        }
      `}</style>
      <dialog
        ref={dialogRef}
        className="catavor-notif-confirm-dialog"
        aria-labelledby={titleId}
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        {copy && action && (
          <div style={{ padding: touchFriendly ? '1.35rem' : '1.45rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '0.75rem',
                  backgroundColor: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.28)',
                  color: '#ef4444',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Trash2 size={20} />
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <h1
                  id={titleId}
                  style={{
                    margin: 0,
                    fontSize: '1.05rem',
                    fontWeight: 800,
                    lineHeight: 1.35,
                    color: 'var(--text-primary)',
                  }}
                >
                  {copy.title}
                </h1>
                <p
                  style={{
                    margin: '0.35rem 0 0 0',
                    fontSize: '0.84rem',
                    lineHeight: 1.55,
                    color: 'var(--text-secondary)',
                  }}
                >
                  {copy.description}
                </p>
              </div>
            </div>

            {copy.previewTitle && (
              <div
                style={{
                  padding: '0.7rem 0.85rem',
                  borderRadius: '0.65rem',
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
                padding: '0.65rem 0.8rem',
                borderRadius: '0.65rem',
                backgroundColor: 'rgba(245, 158, 11, 0.08)',
                border: '1px solid rgba(245, 158, 11, 0.24)',
                fontSize: '0.76rem',
                color: 'var(--text-secondary)',
                lineHeight: 1.5,
              }}
            >
              <AlertTriangle size={15} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '2px' }} />
              <span>{copy.warningNote}</span>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.65rem',
                marginTop: '0.25rem',
              }}
            >
              <button
                ref={cancelBtnRef}
                type="button"
                autoFocus
                onClick={onCancel}
                style={{
                  minHeight: btnMinHeight,
                  padding: '0.55rem 1.2rem',
                  borderRadius: '0.65rem',
                  border: '1px solid var(--border-hover, var(--border-light, #cbd5e1))',
                  backgroundColor: 'var(--bg-deep, #f8fafc)',
                  color: 'var(--text-primary)',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {copy.cancelLabel}
              </button>
              <button
                type="button"
                onClick={() => onConfirm(action)}
                style={{
                  minHeight: btnMinHeight,
                  padding: '0.55rem 1.25rem',
                  borderRadius: '0.65rem',
                  border: '1px solid rgba(239, 68, 68, 0.45)',
                  backgroundColor: '#ef4444',
                  color: '#ffffff',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  whiteSpace: 'nowrap',
                }}
              >
                <Trash2 size={14} />
                <span>{copy.confirmLabel}</span>
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
};
