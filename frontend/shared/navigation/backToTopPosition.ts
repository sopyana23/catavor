export interface ObstacleRect {
  top: number;
  left: number;
  right: number;
}

export interface ComputeSafeBottomInput {
  baseBottomPx: number;
  viewportWidth: number;
  viewportHeight: number;
  buttonWidth: number;
  rightPx: number;
  stickyFooterTop?: number | null;
  cookieBannerRect?: ObstacleRect | null;
  /** Top viewport coordinate of the bottom-most in-flow dock boundary (e.g., Free Promo Banner or Footer). */
  dockBoundaryTop?: number | null;
  /** Optional full rect of the dock element; when provided, docking only engages on horizontal overlap. */
  dockBoundaryRect?: ObstacleRect | null;
  gapPx?: number;
  dockGapPx?: number;
}

export interface SafeBackToTopLayout {
  bottomPx: number;
  isDocked: boolean;
}

function horizontallyOverlapsButton(rect: ObstacleRect, input: ComputeSafeBottomInput, gap: number): boolean {
  const buttonRight = input.viewportWidth - input.rightPx;
  const buttonLeft = buttonRight - input.buttonWidth;
  return rect.right > buttonLeft - gap && rect.left < buttonRight + gap;
}

/**
 * Computes a collision-free bottom offset (in px) and dock state for the bottom-right
 * Back-to-Top button so it clears fixed sticky bars, the Cookie Consent dialog, and
 * smoothly docks above the Free Promo Banner or page Footer only when overlapping them.
 */
export function computeSafeBackToTopLayout(input: ComputeSafeBottomInput): SafeBackToTopLayout {
  const gap = input.gapPx ?? 12;
  const dockGap = input.dockGapPx ?? gap;
  let fixedSafeBottom = input.baseBottomPx;

  if (typeof input.stickyFooterTop === 'number' && input.stickyFooterTop > 0 && input.stickyFooterTop < input.viewportHeight) {
    fixedSafeBottom = Math.max(fixedSafeBottom, Math.ceil(input.viewportHeight - input.stickyFooterTop + gap));
  }

  if (
    input.cookieBannerRect &&
    input.cookieBannerRect.top > 0 &&
    input.cookieBannerRect.top < input.viewportHeight &&
    horizontallyOverlapsButton(input.cookieBannerRect, input, gap)
  ) {
    fixedSafeBottom = Math.max(fixedSafeBottom, Math.ceil(input.viewportHeight - input.cookieBannerRect.top + gap));
  }

  const effectiveDockTop = input.dockBoundaryRect ? input.dockBoundaryRect.top : input.dockBoundaryTop;
  const dockOverlaps = input.dockBoundaryRect
    ? horizontallyOverlapsButton(input.dockBoundaryRect, input, dockGap)
    : true;

  let dockBottom = 0;
  if (
    dockOverlaps &&
    typeof effectiveDockTop === 'number' &&
    Number.isFinite(effectiveDockTop) &&
    effectiveDockTop < input.viewportHeight
  ) {
    const maxAllowedBottom = Math.max(fixedSafeBottom, input.viewportHeight - 56);
    dockBottom = Math.min(maxAllowedBottom, Math.ceil(input.viewportHeight - effectiveDockTop + dockGap));
  }

  if (dockBottom > fixedSafeBottom) {
    return { bottomPx: dockBottom, isDocked: true };
  }

  return { bottomPx: fixedSafeBottom, isDocked: false };
}

/**
 * Computes a collision-free bottom offset (in px) for the bottom-right Back-to-Top
 * button so it never overlaps sticky bottom toolbars, Cookie Consent, or footer dock bounds.
 */
export function computeSafeBackToTopBottom(input: ComputeSafeBottomInput): number {
  return computeSafeBackToTopLayout(input).bottomPx;
}
