import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, X } from 'lucide-react';
import {
  clampLightboxScale,
  classifyUnzoomedSwipe,
  computeBackdropOpacityOnDrag,
  DISMISS_SWIPE_THRESHOLD_PX,
  formatZoomPercent,
  HORIZONTAL_SWIPE_THRESHOLD_PX,
  isIntentionalDoubleTap,
  type TapPoint,
} from '../../../shared/navigation/lightboxGestures';

export interface MobileLightboxImageItem {
  src: string;
  alt?: string;
  title?: string;
}

export interface MobileImmersiveLightboxProps {
  isOpen: boolean;
  images: MobileLightboxImageItem[];
  currentIndex: number;
  onIndexChange?: (nextIndex: number) => void;
  onClose: () => void;
  fallbackSrc?: string;
  topActions?: React.ReactNode;
  zIndex?: number;
  /** Default true: tampilkan kontrol sejenak saat dibuka lalu sembunyikan otomatis; ketuk layar kapan saja untuk toggle. */
  autoHideOnOpenMs?: number;
}

export const MobileImmersiveLightbox: React.FC<MobileImmersiveLightboxProps> = ({
  isOpen,
  images,
  currentIndex,
  onIndexChange,
  onClose,
  fallbackSrc,
  topActions,
  zIndex = 99999,
  autoHideOnOpenMs = 2600,
}) => {
  const safeIndex = images.length > 0 ? ((currentIndex % images.length) + images.length) % images.length : 0;
  const activeItem = images[safeIndex];

  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [controlsVisible, setControlsVisible] = useState<boolean>(true);
  const [isDraggingPan, setIsDraggingPan] = useState<boolean>(false);
  const [swipeOffsetX, setSwipeOffsetX] = useState<number>(0);
  const [dismissOffsetY, setDismissOffsetY] = useState<number>(0);
  const [isSwiping, setIsSwiping] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const panStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1);
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const swipeAxisRef = useRef<'none' | 'horizontal' | 'dismiss-vertical'>('none');
  const gestureMovedRef = useRef<boolean>(false);
  const lastTapRef = useRef<TapPoint | null>(null);
  const lastTouchActivityRef = useRef<number>(0);
  const openedAtRef = useRef<number>(0);
  const singleTapTimerRef = useRef<number | null>(null);
  const autoHideTimerRef = useRef<number | null>(null);
  const mouseDownRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const clearAutoHide = useCallback(() => {
    if (autoHideTimerRef.current !== null) {
      window.clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
  }, []);

  const clearSingleTapTimer = useCallback(() => {
    if (singleTapTimerRef.current !== null) {
      window.clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = null;
    }
  }, []);

  const resetTransform = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSwipeOffsetX(0);
    setDismissOffsetY(0);
    setIsSwiping(false);
    setIsDraggingPan(false);
  }, []);

  // Reset transform & kontrol saat dibuka atau pindah gambar
  const [prevLightboxView, setPrevLightboxView] = useState({ isOpen, safeIndex, autoHideOnOpenMs });
  if (
    prevLightboxView.isOpen !== isOpen ||
    prevLightboxView.safeIndex !== safeIndex ||
    prevLightboxView.autoHideOnOpenMs !== autoHideOnOpenMs
  ) {
    const reopenedOrAutoHideChanged =
      isOpen && (!prevLightboxView.isOpen || prevLightboxView.autoHideOnOpenMs !== autoHideOnOpenMs);
    const indexChangedWhileOpen = isOpen && prevLightboxView.safeIndex !== safeIndex;
    setPrevLightboxView({ isOpen, safeIndex, autoHideOnOpenMs });
    if (reopenedOrAutoHideChanged) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setSwipeOffsetX(0);
      setDismissOffsetY(0);
      setIsSwiping(false);
      setIsDraggingPan(false);
      setControlsVisible(true);
    } else if (indexChangedWhileOpen) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setSwipeOffsetX(0);
      setDismissOffsetY(0);
    }
  }

  useEffect(() => {
    if (!isOpen) {
      clearAutoHide();
      clearSingleTapTimer();
      return;
    }
    lastTapRef.current = null;
    openedAtRef.current = Date.now();
    clearAutoHide();
    if (autoHideOnOpenMs > 0) {
      autoHideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, autoHideOnOpenMs);
    }
    return () => {
      clearAutoHide();
      clearSingleTapTimer();
    };
  }, [isOpen, autoHideOnOpenMs, clearAutoHide, clearSingleTapTimer]);

  // Keyboard support (Escape, ArrowLeft/Right, 0 untuk reset)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === '0') {
        resetTransform();
      } else if (e.key === 'ArrowRight' && images.length > 1 && onIndexChange) {
        onIndexChange((safeIndex + 1) % images.length);
      } else if (e.key === 'ArrowLeft' && images.length > 1 && onIndexChange) {
        onIndexChange((safeIndex - 1 + images.length) % images.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, resetTransform, images.length, onIndexChange, safeIndex]);

  // Desktop mouse wheel / trackpad pinch zoom
  useEffect(() => {
    const el = containerRef.current;
    if (!isOpen || !el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      clearAutoHide();
      const step = e.ctrlKey || e.metaKey ? 0.22 : 0.16;
      setZoom((prev) => {
        const next = clampLightboxScale(e.deltaY < 0 ? prev + step : prev - step);
        if (next <= 1) setPan({ x: 0, y: 0 });
        return next;
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [isOpen, clearAutoHide]);

  const toggleDoubleTapZoom = useCallback(() => {
    clearAutoHide();
    setZoom((prev) => {
      if (prev > 1.05) {
        setPan({ x: 0, y: 0 });
        return 1;
      }
      return 2.4;
    });
  }, [clearAutoHide]);

  const scheduleSingleTapToggle = useCallback(() => {
    clearAutoHide();
    clearSingleTapTimer();
    singleTapTimerRef.current = window.setTimeout(() => {
      singleTapTimerRef.current = null;
      setControlsVisible((prev) => !prev);
    }, 220);
  }, [clearAutoHide, clearSingleTapTimer]);

  const navigateBy = useCallback(
    (delta: number) => {
      if (images.length <= 1 || !onIndexChange) return;
      onIndexChange((safeIndex + delta + images.length) % images.length);
    },
    [images.length, onIndexChange, safeIndex]
  );

  // Touch handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    lastTouchActivityRef.current = Date.now();
    clearAutoHide();
    if (e.touches.length === 2) {
      clearSingleTapTimer();
      lastTapRef.current = null;
      gestureMovedRef.current = true;
      swipeAxisRef.current = 'none';
      setIsDraggingPan(false);
      setIsSwiping(false);
      setSwipeOffsetX(0);
      setDismissOffsetY(0);
      pinchStartDistRef.current = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      pinchStartScaleRef.current = zoom;
      return;
    }

    if (e.touches.length === 1) {
      const touch = e.touches[0];
      gestureMovedRef.current = false;
      swipeAxisRef.current = 'none';
      touchStartRef.current = { x: touch.clientX, y: touch.clientY, time: Date.now() };
      if (zoom > 1.02) {
        setIsDraggingPan(true);
        panStartRef.current = { x: touch.clientX - pan.x, y: touch.clientY - pan.y };
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    lastTouchActivityRef.current = Date.now();
    if (e.touches.length === 2 && pinchStartDistRef.current !== null) {
      gestureMovedRef.current = true;
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const nextScale = clampLightboxScale(pinchStartScaleRef.current * (dist / pinchStartDistRef.current));
      setZoom(nextScale);
      if (nextScale <= 1) setPan({ x: 0, y: 0 });
      return;
    }

    if (e.touches.length !== 1 || !touchStartRef.current) return;
    const touch = e.touches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;

    if (Math.hypot(dx, dy) > 8) {
      gestureMovedRef.current = true;
    }

    if (zoom > 1.02 && isDraggingPan) {
      setPan({
        x: touch.clientX - panStartRef.current.x,
        y: touch.clientY - panStartRef.current.y,
      });
      return;
    }

    if (swipeAxisRef.current === 'none') {
      swipeAxisRef.current = classifyUnzoomedSwipe({
        dx,
        dy,
        canNavigateHorizontal: images.length > 1,
      });
    }

    if (swipeAxisRef.current === 'horizontal') {
      setIsSwiping(true);
      setSwipeOffsetX(dx * 0.72);
    } else if (swipeAxisRef.current === 'dismiss-vertical') {
      setIsSwiping(true);
      setDismissOffsetY(dy > 0 ? dy : dy * 0.35);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    lastTouchActivityRef.current = Date.now();
    if (pinchStartDistRef.current !== null) {
      pinchStartDistRef.current = null;
      touchStartRef.current = null;
      setIsDraggingPan(false);
      setIsSwiping(false);
      return;
    }

    setIsDraggingPan(false);
    setIsSwiping(false);

    const start = touchStartRef.current;
    touchStartRef.current = null;

    if (gestureMovedRef.current && start && e.changedTouches.length === 1 && zoom <= 1.02) {
      const touch = e.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      const dt = Date.now() - start.time;

      if (swipeAxisRef.current === 'dismiss-vertical' && dy >= DISMISS_SWIPE_THRESHOLD_PX) {
        onClose();
        return;
      }
      if (swipeAxisRef.current === 'horizontal' && images.length > 1 && Math.abs(dx) >= HORIZONTAL_SWIPE_THRESHOLD_PX && dt < 650) {
        navigateBy(dx < 0 ? 1 : -1);
      }
    }

    setSwipeOffsetX(0);
    setDismissOffsetY(0);
    swipeAxisRef.current = 'none';

    if (!gestureMovedRef.current && e.changedTouches.length === 1) {
      const now = Date.now();
      if (now - openedAtRef.current < 120) return;
      const touch = e.changedTouches[0];
      const tapPoint: TapPoint = { x: touch.clientX, y: touch.clientY, time: now, source: 'touch' };
      if (isIntentionalDoubleTap(lastTapRef.current, tapPoint)) {
        lastTapRef.current = null;
        clearSingleTapTimer();
        toggleDoubleTapZoom();
      } else {
        lastTapRef.current = tapPoint;
        scheduleSingleTapToggle();
      }
    }
  };

  // Mouse handlers (desktop/trackpad only: abaikan mouse event sintetis pasca-sentuhan touch mobile)
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    if (Date.now() - lastTouchActivityRef.current < 800) return;
    mouseDownRef.current = { x: e.clientX, y: e.clientY, time: Date.now() };
    gestureMovedRef.current = false;
    if (zoom > 1.02) {
      e.preventDefault();
      setIsDraggingPan(true);
      panStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (Date.now() - lastTouchActivityRef.current < 800) return;
    if (!mouseDownRef.current) return;
    const dist = Math.hypot(e.clientX - mouseDownRef.current.x, e.clientY - mouseDownRef.current.y);
    if (dist > 6) {
      gestureMovedRef.current = true;
    }
    if (isDraggingPan && zoom > 1.02) {
      e.preventDefault();
      setPan({
        x: e.clientX - panStartRef.current.x,
        y: e.clientY - panStartRef.current.y,
      });
    }
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (Date.now() - lastTouchActivityRef.current < 800) {
      mouseDownRef.current = null;
      return;
    }
    const start = mouseDownRef.current;
    mouseDownRef.current = null;
    setIsDraggingPan(false);

    if (!start || gestureMovedRef.current) return;
    const now = Date.now();
    if (now - openedAtRef.current < 120) return;
    const tapPoint: TapPoint = { x: e.clientX, y: e.clientY, time: now, source: 'mouse' };
    if (isIntentionalDoubleTap(lastTapRef.current, tapPoint)) {
      lastTapRef.current = null;
      clearSingleTapTimer();
      toggleDoubleTapZoom();
    } else {
      lastTapRef.current = tapPoint;
      scheduleSingleTapToggle();
    }
  };

  if (!isOpen || !activeItem) return null;

  const total = images.length;
  const isDismissDragging = dismissOffsetY !== 0;
  const backdropOpacity = isDismissDragging ? computeBackdropOpacityOnDrag(dismissOffsetY) : 1;
  const dragScale = isDismissDragging ? Math.max(0.88, 1 - Math.abs(dismissOffsetY) / 1400) : 1;
  const stageTransform =
    zoom > 1.02
      ? `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`
      : `translate(${swipeOffsetX}px, ${dismissOffsetY}px) scale(${dragScale})`;

  const hudHidden = !controlsVisible || isDismissDragging;

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label="Penampil Detail Gambar"
      data-testid="mobile-immersive-lightbox"
      data-hud-visible={hudHidden ? 'false' : 'true'}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100dvh',
        zIndex,
        backgroundColor: `rgba(0, 0, 0, ${backdropOpacity})`,
        transition: isSwiping ? 'none' : 'background-color 0.22s ease',
        overflow: 'hidden',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        touchAction: 'none',
      }}
    >
      {/* FULL-CANVAS EDGE-TO-EDGE IMAGE STAGE */}
      <div
        data-testid="lightbox-stage"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => {
          pinchStartDistRef.current = null;
          touchStartRef.current = null;
          resetTransform();
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: stageTransform,
          transition: isDraggingPan || isSwiping ? 'none' : 'transform 0.24s cubic-bezier(0.16, 1, 0.3, 1)',
          cursor: zoom > 1.02 ? (isDraggingPan ? 'grabbing' : 'grab') : 'pointer',
        }}
      >
        <img
          src={activeItem.src}
          alt={activeItem.alt || 'Detail Gambar'}
          draggable={false}
          style={{
            width: '100%',
            height: '100%',
            maxWidth: '100vw',
            maxHeight: '100dvh',
            objectFit: 'contain',
            pointerEvents: 'none',
            display: 'block',
          }}
          onError={(e) => {
            if (fallbackSrc && e.currentTarget.src !== fallbackSrc) {
              e.currentTarget.src = fallbackSrc;
            }
          }}
        />
      </div>

      {/* AUTO-HIDING TOP BAR (Counter / Title + Optional Actions + Close) */}
      <div
        data-testid="lightbox-top-hud"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onMouseUp={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 20,
          padding: 'max(0.65rem, env(safe-area-inset-top)) 0.75rem 1rem',
          background: 'linear-gradient(180deg, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.28) 60%, transparent 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.55rem',
          opacity: hudHidden ? 0 : 1,
          transform: hudHidden ? 'translateY(-14px)' : 'translateY(0)',
          pointerEvents: hudHidden ? 'none' : 'auto',
          transition: 'opacity 0.22s cubic-bezier(0.16, 1, 0.3, 1), transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0, flex: 1 }}>
          {total > 1 && (
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                color: '#f8fafc',
                backgroundColor: 'rgba(15, 23, 42, 0.58)',
                border: '1px solid rgba(255,255,255,0.16)',
                padding: '0.2rem 0.54rem',
                borderRadius: '999px',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                whiteSpace: 'nowrap',
                flexShrink: 0,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {safeIndex + 1} / {total}
            </span>
          )}
          {activeItem.title && (
            <span
              style={{
                fontSize: '0.76rem',
                fontWeight: 600,
                color: '#f8fafc',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {activeItem.title}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
          {topActions}
          <button
            type="button"
            data-testid="lightbox-close-btn"
            aria-label="Tutup tampilan gambar"
            title="Tutup"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            style={{
              width: '44px',
              height: '44px',
              minWidth: '44px',
              padding: 0,
              border: 'none',
              backgroundColor: 'transparent',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              cursor: 'pointer',
            }}
          >
            <span
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '999px',
                backgroundColor: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid rgba(255,255,255,0.18)',
                color: '#f8fafc',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.3)',
              }}
            >
              <X size={14} strokeWidth={2.2} />
            </span>
          </button>
        </div>
      </div>

      {/* PREV / NEXT ARROWS FOR MULTI-IMAGE GALLERY (Auto-hides with HUD) */}
      {total > 1 && zoom <= 1.02 && (
        <>
          <button
            type="button"
            aria-label="Gambar sebelumnya"
            onClick={(e) => {
              e.stopPropagation();
              navigateBy(-1);
            }}
            onTouchStart={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onMouseUp={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              left: '0.35rem',
              top: '50%',
              transform: 'translateY(-50%)',
              zIndex: 20,
              width: '44px',
              height: '44px',
              padding: 0,
              border: 'none',
              backgroundColor: 'transparent',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              opacity: hudHidden ? 0 : 1,
              pointerEvents: hudHidden ? 'none' : 'auto',
              transition: 'opacity 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <span
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '999px',
                backgroundColor: 'rgba(15, 23, 42, 0.56)',
                border: '1px solid rgba(255,255,255,0.16)',
                color: '#f8fafc',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
              }}
            >
              <ChevronLeft size={16} />
            </span>
          </button>
          <button
            type="button"
            aria-label="Gambar berikutnya"
            onClick={(e) => {
              e.stopPropagation();
              navigateBy(1);
            }}
            onTouchStart={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onMouseUp={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              right: '0.35rem',
              top: '50%',
              transform: 'translateY(-50%)',
              zIndex: 20,
              width: '44px',
              height: '44px',
              padding: 0,
              border: 'none',
              backgroundColor: 'transparent',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              opacity: hudHidden ? 0 : 1,
              pointerEvents: hudHidden ? 'none' : 'auto',
              transition: 'opacity 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <span
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '999px',
                backgroundColor: 'rgba(15, 23, 42, 0.56)',
                border: '1px solid rgba(255,255,255,0.16)',
                color: '#f8fafc',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
              }}
            >
              <ChevronRight size={16} />
            </span>
          </button>
        </>
      )}

      {/* AUTO-HIDING BOTTOM BAR (Zoom Size Pill + Reset + Thumbnails) */}
      <div
        data-testid="lightbox-bottom-hud"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onMouseUp={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 20,
          padding: '0.9rem 0.85rem max(0.8rem, env(safe-area-inset-bottom))',
          background: 'linear-gradient(0deg, rgba(0,0,0,0.76) 0%, rgba(0,0,0,0.34) 65%, transparent 100%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '0.5rem',
          opacity: hudHidden ? 0 : 1,
          transform: hudHidden ? 'translateY(14px)' : 'translateY(0)',
          pointerEvents: hudHidden ? 'none' : 'auto',
          transition: 'opacity 0.22s cubic-bezier(0.16, 1, 0.3, 1), transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            height: '30px',
            gap: '0.36rem',
            padding: '0 0.22rem 0 0.58rem',
            borderRadius: '999px',
            backgroundColor: 'rgba(15, 23, 42, 0.64)',
            border: '1px solid rgba(255,255,255,0.16)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            boxShadow: '0 6px 20px rgba(0, 0, 0, 0.32)',
          }}
        >
          <span
            data-testid="lightbox-zoom-size"
            style={{
              fontSize: '0.68rem',
              fontWeight: 700,
              letterSpacing: '0.015em',
              color: '#f8fafc',
              minWidth: '34px',
              textAlign: 'center',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {formatZoomPercent(zoom)}%
          </span>
          <span style={{ width: '1px', height: '11px', backgroundColor: 'rgba(255,255,255,0.16)' }} />
          <button
            type="button"
            data-testid="lightbox-reset-btn"
            onClick={(e) => {
              e.stopPropagation();
              resetTransform();
            }}
            disabled={zoom <= 1.02}
            style={{
              height: '24px',
              minHeight: '24px',
              padding: '0 0.5rem',
              borderRadius: '999px',
              border: 'none',
              backgroundColor: zoom > 1.02 ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
              color: zoom > 1.02 ? '#38bdf8' : 'rgba(248,250,252,0.52)',
              fontSize: '0.67rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.24rem',
              cursor: zoom > 1.02 ? 'pointer' : 'default',
            }}
          >
            <RotateCcw size={11} />
            <span>Reset</span>
          </button>
        </div>

        {total > 1 && onIndexChange && (
          <div
            style={{
              display: 'flex',
              gap: '0.45rem',
              overflowX: 'auto',
              maxWidth: '100%',
              padding: '0.2rem 0.25rem',
              justifyContent: 'center',
            }}
          >
            {images.map((item, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Lihat gambar ${idx + 1}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onIndexChange(idx);
                }}
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '0.45rem',
                  overflow: 'hidden',
                  border: safeIndex === idx ? '2px solid #38bdf8' : '1px solid rgba(255,255,255,0.28)',
                  padding: 0,
                  cursor: 'pointer',
                  backgroundColor: '#0f172a',
                  transform: safeIndex === idx ? 'scale(1.06)' : 'scale(1)',
                  transition: 'transform 0.18s ease, border-color 0.18s ease',
                  flexShrink: 0,
                }}
              >
                <img
                  src={item.src}
                  alt={item.alt || `Thumb ${idx + 1}`}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  onError={(e) => {
                    if (fallbackSrc && e.currentTarget.src !== fallbackSrc) {
                      e.currentTarget.src = fallbackSrc;
                    }
                  }}
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
