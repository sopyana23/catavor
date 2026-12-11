import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  clampLightboxScale,
  classifyUnzoomedSwipe,
  computeBackdropOpacityOnDrag,
  DISMISS_SWIPE_THRESHOLD_PX,
  formatZoomPercent,
  HORIZONTAL_SWIPE_THRESHOLD_PX,
  isIntentionalDoubleTap,
  type TapPoint,
} from '../navigation/lightboxGestures';

export interface ResponsiveLightboxImageItem {
  src: string;
  alt?: string;
  title?: string;
}

export interface ResponsiveImageLightboxProps {
  isOpen: boolean;
  images: ResponsiveLightboxImageItem[];
  currentIndex: number;
  onIndexChange?: (nextIndex: number) => void;
  onClose: () => void;
  formFactor: 'desktop' | 'tablet';
  fallbackSrc?: string;
  showCounter?: boolean;
  topActions?: React.ReactNode;
  zIndex?: number;
  autoHideIdleMs?: number;
}

export const ResponsiveImageLightbox: React.FC<ResponsiveImageLightboxProps> = ({
  isOpen,
  images,
  currentIndex,
  onIndexChange,
  onClose,
  formFactor,
  fallbackSrc,
  showCounter = true,
  topActions,
  zIndex = 99999,
  autoHideIdleMs,
}) => {
  const isDesktop = formFactor === 'desktop';
  const idleMs = autoHideIdleMs ?? (isDesktop ? 3000 : 2800);
  const safeIndex = images.length > 0 ? ((currentIndex % images.length) + images.length) % images.length : 0;
  const activeItem = images[safeIndex];

  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [controlsVisible, setControlsVisible] = useState<boolean>(true);
  const [isDraggingPan, setIsDraggingPan] = useState<boolean>(false);
  const [swipeOffsetX, setSwipeOffsetX] = useState<number>(0);
  const [dismissOffsetY, setDismissOffsetY] = useState<number>(0);
  const [isSwiping, setIsSwiping] = useState<boolean>(false);
  const [isCompactViewport, setIsCompactViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 900 : !isDesktop
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 900px)');
    const syncViewport = () => setIsCompactViewport(mq.matches);
    syncViewport();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', syncViewport);
      return () => mq.removeEventListener('change', syncViewport);
    }
    mq.addListener(syncViewport);
    return () => mq.removeListener(syncViewport);
  }, []);

  const isCompactHud = !isDesktop || isCompactViewport;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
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
  const idleTimerRef = useRef<number | null>(null);
  const isHoveringHudRef = useRef<boolean>(false);
  const mouseDownRef = useRef<{ x: number; y: number; time: number; onImage: boolean } | null>(null);

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  const clearSingleTapTimer = useCallback(() => {
    if (singleTapTimerRef.current !== null) {
      window.clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = null;
    }
  }, []);

  const scheduleIdleHide = useCallback(() => {
    clearIdleTimer();
    if (idleMs <= 0 || isHoveringHudRef.current) return;
    idleTimerRef.current = window.setTimeout(() => {
      if (!isHoveringHudRef.current) {
        setControlsVisible(false);
      }
    }, idleMs);
  }, [clearIdleTimer, idleMs]);

  const wakeHud = useCallback(() => {
    setControlsVisible(true);
    scheduleIdleHide();
  }, [scheduleIdleHide]);

  const resetTransform = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSwipeOffsetX(0);
    setDismissOffsetY(0);
    setIsSwiping(false);
    setIsDraggingPan(false);
  }, []);

  const [prevLightboxSync, setPrevLightboxSync] = useState({ isOpen, safeIndex });
  if (prevLightboxSync.isOpen !== isOpen || prevLightboxSync.safeIndex !== safeIndex) {
    const justOpened = isOpen && !prevLightboxSync.isOpen;
    setPrevLightboxSync({ isOpen, safeIndex });
    if (justOpened) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setSwipeOffsetX(0);
      setDismissOffsetY(0);
      setIsSwiping(false);
      setIsDraggingPan(false);
      setControlsVisible(true);
    } else if (isOpen) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setSwipeOffsetX(0);
      setDismissOffsetY(0);
    }
  }

  useEffect(() => {
    if (!isOpen) {
      clearIdleTimer();
      clearSingleTapTimer();
      isHoveringHudRef.current = false;
      return;
    }
    lastTapRef.current = null;
    openedAtRef.current = Date.now();
    scheduleIdleHide();
    return () => {
      clearIdleTimer();
      clearSingleTapTimer();
    };
  }, [isOpen, clearIdleTimer, clearSingleTapTimer, scheduleIdleHide]);

  const navigateBy = useCallback(
    (delta: number) => {
      if (images.length <= 1 || !onIndexChange) return;
      wakeHud();
      onIndexChange((safeIndex + delta + images.length) % images.length);
    },
    [images.length, onIndexChange, safeIndex, wakeHud]
  );

  const handleZoomStep = useCallback(
    (delta: number) => {
      wakeHud();
      setZoom((prev) => {
        const next = clampLightboxScale(prev + delta);
        if (next <= 1.01) setPan({ x: 0, y: 0 });
        return next;
      });
    },
    [wakeHud]
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === '0') {
        e.preventDefault();
        resetTransform();
        wakeHud();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleZoomStep(0.4);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        handleZoomStep(-0.4);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigateBy(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateBy(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, resetTransform, wakeHud, handleZoomStep, navigateBy]);

  useEffect(() => {
    const el = containerRef.current;
    if (!isOpen || !el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      wakeHud();
      const step = e.ctrlKey || e.metaKey ? 0.24 : 0.18;
      setZoom((prev) => {
        const next = clampLightboxScale(e.deltaY < 0 ? prev + step : prev - step);
        if (next <= 1.01) setPan({ x: 0, y: 0 });
        return next;
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [isOpen, wakeHud]);

  const toggleDoubleTapZoom = useCallback(() => {
    clearIdleTimer();
    setZoom((prev) => {
      if (prev > 1.05) {
        setPan({ x: 0, y: 0 });
        return 1;
      }
      return 2.4;
    });
    setControlsVisible(true);
    scheduleIdleHide();
  }, [clearIdleTimer, scheduleIdleHide]);

  const scheduleSingleTapToggle = useCallback(() => {
    clearIdleTimer();
    clearSingleTapTimer();
    singleTapTimerRef.current = window.setTimeout(() => {
      singleTapTimerRef.current = null;
      setControlsVisible((prev) => {
        const next = !prev;
        if (next) scheduleIdleHide();
        return next;
      });
    }, 220);
  }, [clearIdleTimer, clearSingleTapTimer, scheduleIdleHide]);

  const isPointInsideRenderedImage = useCallback((clientX: number, clientY: number): boolean => {
    const rect = imgRef.current?.getBoundingClientRect();
    if (!rect) return false;
    return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
  }, []);

  // Touch handlers (Tablet touchscreens & desktop touch displays)
  const handleTouchStart = (e: React.TouchEvent) => {
    lastTouchActivityRef.current = Date.now();
    clearIdleTimer();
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
      if (nextScale <= 1.01) setPan({ x: 0, y: 0 });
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

  // Mouse handlers (ignoring synthetic post-touch events for 800ms)
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    if (Date.now() - lastTouchActivityRef.current < 800) return;
    const onImage = isPointInsideRenderedImage(e.clientX, e.clientY);
    mouseDownRef.current = { x: e.clientX, y: e.clientY, time: Date.now(), onImage };
    gestureMovedRef.current = false;
    if (zoom > 1.02) {
      e.preventDefault();
      setIsDraggingPan(true);
      panStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
    }
  };

  const handleStageMouseMove = (e: React.MouseEvent) => {
    if (Date.now() - lastTouchActivityRef.current < 800) return;
    if (!mouseDownRef.current) {
      wakeHud();
      return;
    }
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

    // Di desktop: klik di ruang gelap luar area foto langsung menutup lightbox (kecuali sedang zoom).
    if (isDesktop && !start.onImage && zoom <= 1.02) {
      onClose();
      return;
    }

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
  const backdropOpacity = isDismissDragging ? computeBackdropOpacityOnDrag(dismissOffsetY) : (isDesktop ? 0.94 : 0.96);
  const dragScale = isDismissDragging ? Math.max(0.88, 1 - Math.abs(dismissOffsetY) / 1400) : 1;
  const stageTransform =
    zoom > 1.02
      ? `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`
      : `translate(${swipeOffsetX}px, ${dismissOffsetY}px) scale(${dragScale})`;

  const hudHidden = !controlsVisible || isDismissDragging;

  const imgStyle: React.CSSProperties = isDesktop
    ? {
        maxWidth: hudHidden ? '96vw' : 'calc(100vw - 8.5rem)',
        maxHeight: hudHidden ? '94vh' : 'calc(100vh - 7.5rem)',
        width: 'auto',
        height: 'auto',
        objectFit: 'contain',
        pointerEvents: 'none',
        display: 'block',
        borderRadius: '0.35rem',
        boxShadow: '0 20px 60px rgba(0,0,0,0.65)',
        transition: 'max-width 0.22s ease, max-height 0.22s ease',
      }
    : {
        width: '100%',
        height: '100%',
        maxWidth: '100vw',
        maxHeight: '100dvh',
        objectFit: 'contain',
        pointerEvents: 'none',
        display: 'block',
      };

  const navBtnVisualSize = isCompactHud ? '34px' : '42px';
  const closeBtnVisualSize = isCompactHud ? '32px' : '36px';

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label="Penampil Detail Gambar"
      data-testid="responsive-image-lightbox"
      data-form-factor={formFactor}
      data-hud-visible={hudHidden ? 'false' : 'true'}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100dvh',
        zIndex,
        backgroundColor: `rgba(5, 8, 15, ${backdropOpacity})`,
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        transition: isSwiping ? 'none' : 'background-color 0.22s ease',
        overflow: 'hidden',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        touchAction: 'none',
      }}
    >
      {/* FULL-CANVAS STAGE */}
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
        onMouseMove={handleStageMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          mouseDownRef.current = null;
          setIsDraggingPan(false);
        }}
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
          cursor: zoom > 1.02 ? (isDraggingPan ? 'grabbing' : 'grab') : 'zoom-in',
        }}
      >
        <img
          ref={imgRef}
          src={activeItem.src}
          alt={activeItem.alt || 'Detail Gambar'}
          draggable={false}
          style={imgStyle}
          onError={(e) => {
            if (fallbackSrc && e.currentTarget.src !== fallbackSrc) {
              e.currentTarget.src = fallbackSrc;
            }
          }}
        />
      </div>

      {/* AUTO-HIDING TOP BAR */}
      <div
        data-testid="lightbox-top-hud"
        onMouseEnter={() => {
          isHoveringHudRef.current = true;
          clearIdleTimer();
          setControlsVisible(true);
        }}
        onMouseLeave={() => {
          isHoveringHudRef.current = false;
          scheduleIdleHide();
        }}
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
          padding: isCompactHud
            ? 'max(0.7rem, env(safe-area-inset-top)) 0.9rem 1.05rem'
            : '1rem 1.65rem 1.45rem',
          background: 'linear-gradient(180deg, rgba(0,0,0,0.74) 0%, rgba(0,0,0,0.3) 60%, transparent 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: isCompactHud ? '0.6rem' : '0.85rem',
          opacity: hudHidden ? 0 : 1,
          transform: hudHidden ? 'translateY(-14px)' : 'translateY(0)',
          pointerEvents: hudHidden ? 'none' : 'auto',
          transition: 'opacity 0.22s cubic-bezier(0.16, 1, 0.3, 1), transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: isCompactHud ? '0.55rem' : '0.75rem', minWidth: 0, flex: 1 }}>
          {showCounter && total > 1 && (
            <span
              style={{
                fontSize: isCompactHud ? '0.7rem' : '0.76rem',
                fontWeight: 700,
                color: '#f8fafc',
                backgroundColor: 'rgba(15, 23, 42, 0.62)',
                border: '1px solid rgba(255,255,255,0.16)',
                padding: isCompactHud ? '0.2rem 0.58rem' : '0.24rem 0.68rem',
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
                fontSize: isCompactHud ? '0.78rem' : '0.88rem',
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

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
          {topActions}
          <button
            type="button"
            data-testid="lightbox-close-btn"
            aria-label="Tutup tampilan gambar"
            title="Tutup (Esc)"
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
                width: closeBtnVisualSize,
                height: closeBtnVisualSize,
                borderRadius: '999px',
                backgroundColor: 'rgba(15, 23, 42, 0.62)',
                border: '1px solid rgba(255,255,255,0.18)',
                color: '#f8fafc',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.32)',
              }}
            >
              <X size={isCompactHud ? 15 : 17} strokeWidth={2.2} />
            </span>
          </button>
        </div>
      </div>

      {/* PREV / NEXT NAVIGATION */}
      {total > 1 && zoom <= 1.02 && (
        <>
          <button
            type="button"
            data-testid="lightbox-prev-btn"
            aria-label="Gambar sebelumnya"
            onMouseEnter={() => {
              isHoveringHudRef.current = true;
              clearIdleTimer();
              setControlsVisible(true);
            }}
            onMouseLeave={() => {
              isHoveringHudRef.current = false;
              scheduleIdleHide();
            }}
            onClick={(e) => {
              e.stopPropagation();
              navigateBy(-1);
            }}
            onTouchStart={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onMouseUp={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              left: isCompactHud ? '0.5rem' : '1.15rem',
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
                width: navBtnVisualSize,
                height: navBtnVisualSize,
                borderRadius: '999px',
                backgroundColor: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid rgba(255,255,255,0.18)',
                color: '#f8fafc',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                boxShadow: '0 6px 20px rgba(0,0,0,0.38)',
              }}
            >
              <ChevronLeft size={isCompactHud ? 18 : 20} />
            </span>
          </button>
          <button
            type="button"
            data-testid="lightbox-next-btn"
            aria-label="Gambar berikutnya"
            onMouseEnter={() => {
              isHoveringHudRef.current = true;
              clearIdleTimer();
              setControlsVisible(true);
            }}
            onMouseLeave={() => {
              isHoveringHudRef.current = false;
              scheduleIdleHide();
            }}
            onClick={(e) => {
              e.stopPropagation();
              navigateBy(1);
            }}
            onTouchStart={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onMouseUp={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              right: isCompactHud ? '0.5rem' : '1.15rem',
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
                width: navBtnVisualSize,
                height: navBtnVisualSize,
                borderRadius: '999px',
                backgroundColor: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid rgba(255,255,255,0.18)',
                color: '#f8fafc',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                boxShadow: '0 6px 20px rgba(0,0,0,0.38)',
              }}
            >
              <ChevronRight size={isCompactHud ? 18 : 20} />
            </span>
          </button>
        </>
      )}

      {/* AUTO-HIDING BOTTOM BAR */}
      <div
        data-testid="lightbox-bottom-hud"
        onMouseEnter={() => {
          isHoveringHudRef.current = true;
          clearIdleTimer();
          setControlsVisible(true);
        }}
        onMouseLeave={() => {
          isHoveringHudRef.current = false;
          scheduleIdleHide();
        }}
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
          padding: isCompactHud
            ? '0.95rem 1rem max(0.85rem, env(safe-area-inset-bottom))'
            : '1.25rem 1.75rem 1.05rem',
          background: 'linear-gradient(0deg, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.36) 65%, transparent 100%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: isCompactHud ? '0.5rem' : '0.6rem',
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
            height: isCompactHud ? '32px' : '36px',
            gap: isCompactHud ? '0.38rem' : '0.42rem',
            padding: isCompactHud ? '0 0.24rem 0 0.62rem' : '0 0.36rem',
            borderRadius: '999px',
            backgroundColor: 'rgba(15, 23, 42, 0.68)',
            border: '1px solid rgba(255,255,255,0.16)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            boxShadow: '0 6px 20px rgba(0, 0, 0, 0.34)',
          }}
        >
          {isDesktop && !isCompactViewport && (
            <button
              type="button"
              data-testid="lightbox-zoom-out-btn"
              aria-label="Perkecil gambar"
              title="Perkecil (-)"
              disabled={zoom <= 1.01}
              onClick={() => handleZoomStep(-0.4)}
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '999px',
                border: 'none',
                backgroundColor: 'transparent',
                color: zoom <= 1.01 ? 'rgba(255,255,255,0.3)' : '#f8fafc',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: zoom <= 1.01 ? 'default' : 'pointer',
              }}
            >
              <ZoomOut size={15} />
            </button>
          )}
          <span
            data-testid="lightbox-zoom-size"
            style={{
              fontSize: isCompactHud ? '0.7rem' : '0.74rem',
              fontWeight: 700,
              letterSpacing: '0.015em',
              color: '#f8fafc',
              minWidth: isCompactHud ? '36px' : '40px',
              textAlign: 'center',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {formatZoomPercent(zoom)}%
          </span>
          {isDesktop && !isCompactViewport && (
            <button
              type="button"
              data-testid="lightbox-zoom-in-btn"
              aria-label="Perbesar gambar"
              title="Perbesar (+)"
              disabled={zoom >= 3.99}
              onClick={() => handleZoomStep(0.4)}
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '999px',
                border: 'none',
                backgroundColor: 'transparent',
                color: zoom >= 3.99 ? 'rgba(255,255,255,0.3)' : '#f8fafc',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: zoom >= 3.99 ? 'default' : 'pointer',
              }}
            >
              <ZoomIn size={15} />
            </button>
          )}
          <span style={{ width: '1px', height: isCompactHud ? '12px' : '14px', backgroundColor: 'rgba(255,255,255,0.18)' }} />
          <button
            type="button"
            data-testid="lightbox-reset-btn"
            title="Reset Zoom (0)"
            onClick={(e) => {
              e.stopPropagation();
              resetTransform();
              wakeHud();
            }}
            disabled={zoom <= 1.02}
            style={{
              height: isCompactHud ? '25px' : '28px',
              minHeight: isCompactHud ? '25px' : '28px',
              padding: isCompactHud ? '0 0.54rem' : '0 0.65rem',
              borderRadius: '999px',
              border: 'none',
              backgroundColor: zoom > 1.02 ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
              color: zoom > 1.02 ? '#38bdf8' : 'rgba(248,250,252,0.52)',
              fontSize: isCompactHud ? '0.69rem' : '0.73rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.26rem',
              cursor: zoom > 1.02 ? 'pointer' : 'default',
            }}
          >
            <RotateCcw size={isCompactHud ? 11 : 12} />
            <span>Reset</span>
          </button>
        </div>

        {total > 1 && onIndexChange && (
          <div
            style={{
              display: 'flex',
              gap: isDesktop ? '0.55rem' : '0.45rem',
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
                  wakeHud();
                  onIndexChange(idx);
                }}
                style={{
                  width: isDesktop ? '52px' : '48px',
                  height: isDesktop ? '52px' : '48px',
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
