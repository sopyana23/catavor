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
  gapPx?: number;
}

/**
 * Computes a collision-free bottom offset (in px) for the bottom-right Back-to-Top
 * button so it never overlaps sticky bottom toolbars or the Cookie Consent dialog.
 */
export function computeSafeBackToTopBottom(input: ComputeSafeBottomInput): number {
  const gap = input.gapPx ?? 12;
  let safeBottom = input.baseBottomPx;

  if (typeof input.stickyFooterTop === 'number' && input.stickyFooterTop > 0 && input.stickyFooterTop < input.viewportHeight) {
    safeBottom = Math.max(safeBottom, Math.ceil(input.viewportHeight - input.stickyFooterTop + gap));
  }

  if (input.cookieBannerRect && input.cookieBannerRect.top > 0 && input.cookieBannerRect.top < input.viewportHeight) {
    const buttonLeft = input.viewportWidth - input.rightPx - input.buttonWidth;
    const horizontallyOverlapsBanner =
      input.cookieBannerRect.right > buttonLeft - gap &&
      input.cookieBannerRect.left < input.viewportWidth - input.rightPx + gap;
    if (horizontallyOverlapsBanner) {
      safeBottom = Math.max(safeBottom, Math.ceil(input.viewportHeight - input.cookieBannerRect.top + gap));
    }
  }

  return safeBottom;
}
