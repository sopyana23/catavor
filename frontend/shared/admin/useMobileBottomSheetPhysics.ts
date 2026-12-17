import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';

const SHEET_EASE = 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)';

export interface MobileSheetPhysicsResult {
  surfaceStyle: React.CSSProperties;
  dragHandlers: {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => void;
    onPointerUp: () => void;
    onPointerCancel: () => void;
  };
  dismissSmoothly: () => void;
}

/**
 * Shared 60/120 FPS mobile slide-up bottom sheet physics (06_mobile_modal_and_gesture_standards.md):
 * - Entry animation: 280ms cubic-bezier(0.16, 1, 0.3, 1)
 * - Active drag: transition: none (1:1 finger tracking)
 * - Overdrag up: asymptotic rubber-banding clamped to -24px
 * - Dismiss threshold: >= 70px downward with full exit slide before unmount
 */
export function useMobileBottomSheetPhysics(
  enabled: boolean,
  open: boolean,
  onClose: () => void,
  disabled = false
): MobileSheetPhysicsResult {
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [isEntered, setIsEntered] = useState(false);
  const dragStartYRef = useRef<number | null>(null);
  const dragYRef = useRef(0);
  const closeTimerRef = useRef<number | null>(null);

  if ((!open || !enabled) && (dragY !== 0 || isDragging || isClosing || isEntered)) {
    setDragY(0);
    setIsDragging(false);
    setIsClosing(false);
    setIsEntered(false);
  }

  useEffect(() => {
    if (!open || !enabled) {
      dragYRef.current = 0;
      dragStartYRef.current = null;
      return;
    }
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
  }, [open, enabled]);

  const dismissSmoothly = useCallback(() => {
    if (disabled) return;
    if (!enabled) {
      onClose();
      return;
    }
    if (isClosing) return;
    setIsDragging(false);
    setIsClosing(true);
    const exitY = typeof window !== 'undefined' ? Math.max(window.innerHeight || 720, 480) : 720;
    dragYRef.current = exitY;
    setDragY(exitY);
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onClose();
    }, 240);
  }, [disabled, enabled, isClosing, onClose]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (!enabled || disabled || isClosing) return;
      dragStartYRef.current = e.clientY;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore unsupported pointer capture
      }
    },
    [enabled, disabled, isClosing]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (!enabled || dragStartYRef.current === null) return;
      const delta = e.clientY - dragStartYRef.current;
      const nextY = delta < 0 ? Math.max(-24, delta * 0.18) : delta;
      dragYRef.current = nextY;
      setDragY(nextY);
    },
    [enabled]
  );

  const onPointerUp = useCallback(() => {
    if (!enabled || dragStartYRef.current === null) return;
    dragStartYRef.current = null;
    setIsDragging(false);
    if (dragYRef.current >= 70) {
      dismissSmoothly();
    } else {
      dragYRef.current = 0;
      setDragY(0);
    }
  }, [enabled, dismissSmoothly]);

  const onPointerCancel = useCallback(() => {
    if (!enabled) return;
    dragStartYRef.current = null;
    setIsDragging(false);
    dragYRef.current = 0;
    setDragY(0);
  }, [enabled]);

  const translateY = !enabled ? 0 : isClosing ? dragY : isEntered ? dragY : 420;

  return {
    surfaceStyle: enabled
      ? {
          position: 'relative',
          transform: `translate3d(0, ${translateY}px, 0)`,
          transition: isDragging ? 'none' : SHEET_EASE,
          willChange: 'transform',
        }
      : {},
    dragHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
    },
    dismissSmoothly,
  };
}
