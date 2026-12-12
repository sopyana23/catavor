import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import {
  compactToastMessage,
  detectIsLightTheme,
  getDefaultToastMaxChars,
  getToastPalette,
  getToastStatusLabel,
  type ToastDeviceFormFactor,
  type ToastTone,
} from './toastHelpers';

export interface ToastItem {
  message: string;
  type?: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
  duration?: number;
}

export interface SharedSwipeableToastProps {
  toast: ToastItem | null;
  onClose: () => void;
  formFactor: ToastDeviceFormFactor;
  position?: 'top' | 'bottom';
  className?: string;
}

export const SharedSwipeableToast: React.FC<SharedSwipeableToastProps> = ({
  toast,
  onClose,
  formFactor,
  position = 'top',
  className = '',
}) => {
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isEntered, setIsEntered] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [exitDirection, setExitDirection] = useState<'left' | 'right' | 'up' | 'down' | null>(null);
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : formFactor === 'desktop' ? 1440 : formFactor === 'tablet' ? 820 : 390
  );
  const [isLightTheme, setIsLightTheme] = useState<boolean>(() => detectIsLightTheme());

  const startPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const remainingTimeRef = useRef<number>(3800);
  const startTimeRef = useRef<number>(0);
  const onCloseRef = useRef(onClose);
  const isExitingRef = useRef(isExiting);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
    isExitingRef.current = isExiting;
  });

  const [prevToast, setPrevToast] = useState<ToastItem | null>(toast);
  if (prevToast !== toast) {
    setPrevToast(toast);
    if (toast) {
      setIsLightTheme(detectIsLightTheme());
      setIsExiting(false);
      setIsDragging(false);
      setDragOffset({ x: 0, y: 0 });
      setExitDirection(null);
      setIsEntered(false);
    } else {
      setIsEntered(false);
    }
  }

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncViewport = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const syncTheme = () => setIsLightTheme(detectIsLightTheme());
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (document.body) {
      observer.observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
    }
    return () => observer.disconnect();
  }, [toast]);

  const triggerDismiss = useCallback((dir: 'left' | 'right' | 'up' | 'down') => {
    if (isExitingRef.current) return;
    isExitingRef.current = true;
    setIsDragging(false);
    setIsExiting(true);
    setExitDirection(dir);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (exitTimerRef.current) {
      clearTimeout(exitTimerRef.current);
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(10);
      }
    } catch {
      // Haptic pulse not available on this device/browser
    }

    exitTimerRef.current = setTimeout(() => {
      exitTimerRef.current = null;
      onCloseRef.current();
      setIsExiting(false);
      setDragOffset({ x: 0, y: 0 });
      setExitDirection(null);
    }, 210);
  }, []);

  const startTimer = useCallback(
    (duration: number) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      remainingTimeRef.current = duration;
      startTimeRef.current = Date.now();
      timerRef.current = setTimeout(() => {
        triggerDismiss(position === 'bottom' ? 'down' : 'up');
      }, duration);
    },
    [position, triggerDismiss]
  );

  const pauseTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
      const elapsed = Date.now() - startTimeRef.current;
      remainingTimeRef.current = Math.max(800, remainingTimeRef.current - elapsed);
    }
  }, []);

  const resumeTimer = useCallback(() => {
    if (!timerRef.current && !isExitingRef.current && remainingTimeRef.current > 0) {
      startTimeRef.current = Date.now();
      timerRef.current = setTimeout(() => {
        triggerDismiss(position === 'bottom' ? 'down' : 'up');
      }, remainingTimeRef.current);
    }
  }, [position, triggerDismiss]);

  useEffect(() => {
    if (toast) {
      if (exitTimerRef.current) {
        clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      isExitingRef.current = false;
      const rafId = requestAnimationFrame(() => setIsEntered(true));
      const defaultDuration = toast.actionLabel ? 6000 : 3800;
      startTimer(toast.duration || defaultDuration);
      return () => {
        cancelAnimationFrame(rafId);
        if (timerRef.current) clearTimeout(timerRef.current);
      };
    }

    if (timerRef.current) clearTimeout(timerRef.current);
    if (exitTimerRef.current) {
      clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [toast, startTimer]);

  if (!toast) return null;

  const isInteractiveTarget = (target: EventTarget | null) =>
    target instanceof Element && Boolean(target.closest('button, a, input, [role="button"]'));

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1 || isInteractiveTarget(e.target) || isExitingRef.current) return;
    pauseTimer();
    const touch = e.touches[0];
    startPosRef.current = { x: touch.clientX, y: touch.clientY };
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - startPosRef.current.x;
    const dy = touch.clientY - startPosRef.current.y;
    const effectiveDy = position === 'top' && dy > 0 ? dy * 0.3 : dy;
    setDragOffset({ x: dx, y: effectiveDy });
  };

  const handleTouchEnd = () => {
    if (!isDragging) return;
    setIsDragging(false);
    const { x: dx, y: dy } = dragOffset;
    if (dx > 50) triggerDismiss('right');
    else if (dx < -50) triggerDismiss('left');
    else if (position === 'top' && dy < -35) triggerDismiss('up');
    else if (position === 'bottom' && dy > 35) triggerDismiss('down');
    else {
      setDragOffset({ x: 0, y: 0 });
      resumeTimer();
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0 || isInteractiveTarget(e.target) || isExitingRef.current) return;
    pauseTimer();
    startPosRef.current = { x: e.clientX, y: e.clientY };
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - startPosRef.current.x;
    const dy = e.clientY - startPosRef.current.y;
    const effectiveDy = position === 'top' && dy > 0 ? dy * 0.3 : dy;
    setDragOffset({ x: dx, y: effectiveDy });
  };

  const handleMouseEnd = () => {
    if (!isDragging) return;
    setIsDragging(false);
    const { x: dx, y: dy } = dragOffset;
    if (dx > 50) triggerDismiss('right');
    else if (dx < -50) triggerDismiss('left');
    else if (position === 'top' && dy < -35) triggerDismiss('up');
    else if (position === 'bottom' && dy > 35) triggerDismiss('down');
    else {
      setDragOffset({ x: 0, y: 0 });
      resumeTimer();
    }
  };

  const isCenteredX = formFactor !== 'desktop';
  const baseX = isCenteredX ? '-50%' : '0px';

  const getTransform = () => {
    if (!isEntered && !isExiting) {
      return position === 'top'
        ? `translateX(${baseX}) translateY(-12px) scale(0.97)`
        : `translateX(${baseX}) translateY(12px) scale(0.97)`;
    }
    if (isExiting) {
      switch (exitDirection) {
        case 'right':
          return 'translateX(120vw) translateY(0) rotate(6deg)';
        case 'left':
          return 'translateX(-120vw) translateY(0) rotate(-6deg)';
        case 'up':
          return `translateX(${baseX}) translateY(-56px) scale(0.94)`;
        case 'down':
          return `translateX(${baseX}) translateY(56px) scale(0.94)`;
        default:
          return `translateX(${baseX}) translateY(-40px) scale(0.94)`;
      }
    }
    if (isDragging) {
      const rotation = dragOffset.x * 0.04;
      return isCenteredX
        ? `translate(calc(-50% + ${dragOffset.x}px), ${dragOffset.y}px) rotate(${rotation}deg)`
        : `translate(${dragOffset.x}px, ${dragOffset.y}px) rotate(${rotation}deg)`;
    }
    return `translateX(${baseX}) translateY(0) scale(1) rotate(0deg)`;
  };

  const getOpacity = () => {
    if ((!isEntered && !isExiting) || isExiting) return 0;
    if (isDragging) {
      const distance = Math.sqrt(dragOffset.x * dragOffset.x + dragOffset.y * dragOffset.y);
      return Math.max(0.25, 1 - distance / 170);
    }
    return 1;
  };

  const tone: ToastTone =
    toast.type === 'error' ? 'error' : toast.type === 'info' ? 'info' : 'success';
  const palette = getToastPalette(tone, isLightTheme);

  const isTabletMini = formFactor === 'tablet' && viewportWidth < 880;
  const isMobileCompact = formFactor === 'mobile' && viewportWidth < 380;

  const defaultMaxChars = getDefaultToastMaxChars(formFactor);
  const effectiveMaxChars =
    formFactor === 'mobile'
      ? isMobileCompact
        ? 44
        : 50
      : formFactor === 'tablet'
      ? isTabletMini
        ? 56
        : 62
      : defaultMaxChars;

  // QA #18: Never truncate error toast messages — show the complete actionable error clearly.
  const displayMessage =
    tone === 'error'
      ? String(toast.message || '').replace(/\s+/g, ' ').trim()
      : compactToastMessage(toast.message, effectiveMaxChars);
  const statusLabel = getToastStatusLabel(tone, displayMessage);
  const showEyebrow = formFactor !== 'mobile';

  const metrics =
    formFactor === 'desktop'
      ? {
          topOffset: '76px',
          bottomOffset: '24px',
          minWidth: '340px',
          maxWidth: 'min(calc(100vw - 48px), 440px)',
          padding: '0.7rem 0.82rem 0.7rem 0.86rem',
          borderRadius: '0.85rem',
          gap: '0.72rem',
          iconBoxSize: 32,
          iconSize: 16,
          messageFontSize: '0.84rem',
          messageFontWeight: 600,
          closeSize: 32,
        }
      : formFactor === 'tablet'
      ? {
          topOffset: isTabletMini ? '14px' : '16px',
          bottomOffset: '20px',
          minWidth: isTabletMini ? '300px' : '328px',
          maxWidth: isTabletMini
            ? 'min(calc(100vw - 36px), 404px)'
            : 'min(calc(100vw - 48px), 432px)',
          padding: isTabletMini
            ? '0.62rem 0.72rem 0.62rem 0.78rem'
            : '0.68rem 0.78rem 0.68rem 0.84rem',
          borderRadius: '0.88rem',
          gap: isTabletMini ? '0.62rem' : '0.68rem',
          iconBoxSize: isTabletMini ? 30 : 32,
          iconSize: 16,
          messageFontSize: isTabletMini ? '0.8125rem' : '0.84rem',
          messageFontWeight: 600,
          closeSize: 44,
        }
      : {
          topOffset: 'max(12px, env(safe-area-inset-top))',
          bottomOffset: 'max(16px, env(safe-area-inset-bottom))',
          minWidth: isMobileCompact
            ? 'min(268px, calc(100vw - 24px))'
            : 'min(290px, calc(100vw - 24px))',
          maxWidth: isMobileCompact
            ? 'calc(100vw - 24px)'
            : 'min(calc(100vw - 24px), 384px)',
          padding: isMobileCompact
            ? '0.54rem 0.6rem 0.54rem 0.64rem'
            : '0.58rem 0.68rem 0.58rem 0.7rem',
          borderRadius: '0.85rem',
          gap: isMobileCompact ? '0.5rem' : '0.58rem',
          iconBoxSize: isMobileCompact ? 28 : 30,
          iconSize: 15,
          messageFontSize: isMobileCompact ? '0.78rem' : '0.8125rem',
          messageFontWeight: 600,
          closeSize: 44,
        };

  return (
    <div
      role="alert"
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      data-testid="merchant-toast"
      data-toast-formfactor={formFactor}
      data-toast-type={tone}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseEnd}
      onMouseEnter={() => {
        if (formFactor === 'desktop' && !isDragging) {
          pauseTimer();
        }
      }}
      onMouseLeave={() => {
        if (isDragging) {
          handleMouseEnd();
        } else if (formFactor === 'desktop') {
          resumeTimer();
        }
      }}
      className={`swipeable-toast swipeable-toast--${formFactor} ${className}`.trim()}
      style={{
        position: 'fixed',
        top: position === 'top' ? metrics.topOffset : 'auto',
        bottom: position === 'bottom' ? metrics.bottomOffset : 'auto',
        left: isCenteredX ? '50%' : 'auto',
        right: isCenteredX ? 'auto' : '24px',
        transform: getTransform(),
        opacity: getOpacity(),
        transition: isDragging
          ? 'none'
          : isExiting
          ? 'transform 0.21s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.21s cubic-bezier(0.4, 0, 0.2, 1)'
          : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.22s ease',
        zIndex: 999999,
        padding: metrics.padding,
        borderRadius: metrics.borderRadius,
        backgroundColor: palette.bgTint,
        color: 'var(--text-primary, #f8fafc)',
        boxShadow: palette.shadow,
        display: 'flex',
        alignItems: 'center',
        gap: metrics.gap,
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        border: `1px solid ${palette.border}`,
        minWidth: metrics.minWidth,
        maxWidth: metrics.maxWidth,
        width: 'fit-content',
        boxSizing: 'border-box',
        overflow: 'hidden',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        touchAction: 'none',
        cursor: isDragging ? 'grabbing' : 'grab',
      }}
    >
      {/* Semantic vector icon container */}
      <div
        aria-hidden="true"
        style={{
          width: `${metrics.iconBoxSize}px`,
          height: `${metrics.iconBoxSize}px`,
          borderRadius: '0.55rem',
          backgroundColor: palette.iconBg,
          border: `1px solid ${palette.iconBorder}`,
          color: palette.labelColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {tone === 'success' ? (
          <CheckCircle2 size={metrics.iconSize} strokeWidth={1.9} />
        ) : tone === 'info' ? (
          <Info size={metrics.iconSize} strokeWidth={1.9} />
        ) : (
          <AlertTriangle size={metrics.iconSize} strokeWidth={1.9} />
        )}
      </div>

      {/* Editorial text block */}
      <div
        style={{
          flex: '1 1 auto',
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.12rem',
          textAlign: 'left',
        }}
      >
        {showEyebrow && (
          <span
            style={{
              fontSize: '0.66rem',
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              lineHeight: 1.1,
              color: palette.labelColor,
            }}
          >
            {statusLabel}
          </span>
        )}
        <span
          data-testid="merchant-toast-message"
          style={{
            fontSize: metrics.messageFontSize,
            fontWeight: metrics.messageFontWeight,
            lineHeight: 1.36,
            color: 'var(--text-primary, #f8fafc)',
            whiteSpace: 'normal',
            overflowWrap: 'break-word',
          }}
        >
          {displayMessage}
        </span>
      </div>

      {/* Optional CTA action button */}
      {toast.actionLabel && toast.onAction && (
        <button
          type="button"
          onTouchStart={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            toast.onAction?.();
            triggerDismiss('right');
          }}
          style={{
            background: palette.iconBg,
            border: `1px solid ${palette.iconBorder}`,
            color: palette.labelColor,
            padding: formFactor === 'mobile' ? '0.28rem 0.58rem' : '0.32rem 0.72rem',
            borderRadius: '0.55rem',
            fontSize: '0.73rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.25rem',
            flexShrink: 0,
            minHeight: formFactor === 'desktop' ? '32px' : '44px',
            touchAction: 'manipulation',
            transition: 'background-color 0.16s ease',
          }}
        >
          {toast.actionLabel}
        </button>
      )}

      {/* Dismiss button */}
      <button
        type="button"
        onTouchStart={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          triggerDismiss('right');
        }}
        aria-label="Tutup Notifikasi"
        title="Tutup"
        style={{
          background: palette.closeBg,
          border: '1px solid var(--border-light, rgba(148, 163, 184, 0.22))',
          color: 'var(--text-secondary, #94a3b8)',
          padding: 0,
          width: `${metrics.closeSize}px`,
          height: `${metrics.closeSize}px`,
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '0.55rem',
          flexShrink: 0,
          touchAction: 'manipulation',
          transition: 'color 0.15s ease, background-color 0.15s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.color = 'var(--text-primary, #ffffff)';
          e.currentTarget.style.backgroundColor = palette.closeHoverBg;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.color = 'var(--text-secondary, #94a3b8)';
          e.currentTarget.style.backgroundColor = palette.closeBg;
        }}
      >
        <X size={formFactor === 'mobile' ? 14 : 15} strokeWidth={2} />
      </button>
    </div>
  );
};
