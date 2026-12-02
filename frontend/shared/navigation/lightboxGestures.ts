export const MIN_LIGHTBOX_SCALE = 1;
export const MAX_LIGHTBOX_SCALE = 4;
export const DISMISS_SWIPE_THRESHOLD_PX = 85;
export const HORIZONTAL_SWIPE_THRESHOLD_PX = 40;
export const DOUBLE_TAP_MAX_INTERVAL_MS = 260;
export const DOUBLE_TAP_MIN_INTERVAL_MS = 30;
export const DOUBLE_TAP_MAX_DISTANCE_PX = 44;

export interface TapPoint {
  x: number;
  y: number;
  time: number;
  source: 'touch' | 'mouse';
}

export function isIntentionalDoubleTap(prev: TapPoint | null, next: TapPoint): boolean {
  if (!prev || prev.source !== next.source) return false;
  const dt = next.time - prev.time;
  if (dt < DOUBLE_TAP_MIN_INTERVAL_MS || dt > DOUBLE_TAP_MAX_INTERVAL_MS) return false;
  return Math.hypot(next.x - prev.x, next.y - prev.y) <= DOUBLE_TAP_MAX_DISTANCE_PX;
}

export function clampLightboxScale(scale: number): number {
  if (!Number.isFinite(scale)) return MIN_LIGHTBOX_SCALE;
  return Math.min(MAX_LIGHTBOX_SCALE, Math.max(MIN_LIGHTBOX_SCALE, +scale.toFixed(2)));
}

export function formatZoomPercent(scale: number): number {
  return Math.round(clampLightboxScale(scale) * 100);
}

export function computeBackdropOpacityOnDrag(dismissOffsetY: number): number {
  const progress = Math.min(1, Math.abs(dismissOffsetY) / 360);
  return +Math.max(0.32, 1 - progress * 0.68).toFixed(3);
}

export function classifyUnzoomedSwipe(params: {
  dx: number;
  dy: number;
  canNavigateHorizontal: boolean;
}): 'none' | 'horizontal' | 'dismiss-vertical' {
  const absX = Math.abs(params.dx);
  const absY = Math.abs(params.dy);
  if (absX < 8 && absY < 8) return 'none';
  if (params.canNavigateHorizontal && absX > absY * 1.15) return 'horizontal';
  if (absY >= absX) return 'dismiss-vertical';
  return 'none';
}
