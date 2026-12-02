export interface CookieBannerLayoutInput {
  viewportWidth: number;
  viewportHeight: number;
  bannerHeight: number;
  stickyFooterTop?: number | null;
}

export interface CookieBannerLayout {
  anchor: 'bottom-left' | 'bottom-center';
  bottomPx: number;
  leftStyle: string;
  transformStyle: string;
  widthStyle: string;
  maxWidthPx: number;
  isCompactMobile: boolean;
  bodyPaddingBottomPx: number;
}

/**
 * Computes responsive placement for CookieConsentBanner across Desktop, Tablet, and Mobile
 * plus the body bottom padding needed so footers can scroll cleanly above the fixed banner.
 */
export function computeCookieBannerLayout(input: CookieBannerLayoutInput): CookieBannerLayout {
  const vw = Math.max(320, Math.round(input.viewportWidth || 1024));
  const vh = Math.max(320, Math.round(input.viewportHeight || 768));
  const measuredHeight = Math.max(0, Math.ceil(input.bannerHeight || 0));

  const isDesktop = vw >= 1024;
  const isTablet = vw >= 768 && vw < 1024;
  const isCompactMobile = vw < 480;

  const baseBottomPx = isDesktop ? 20 : isTablet ? 16 : 12;
  let bottomPx = baseBottomPx;

  if (
    typeof input.stickyFooterTop === 'number' &&
    input.stickyFooterTop > 0 &&
    input.stickyFooterTop < vh
  ) {
    bottomPx = Math.max(bottomPx, Math.ceil(vh - input.stickyFooterTop + 12));
  }

  const anchor: 'bottom-left' | 'bottom-center' = isDesktop ? 'bottom-left' : 'bottom-center';
  const maxWidthPx = isDesktop ? 420 : isTablet ? 520 : 480;
  const sideMarginPx = isDesktop ? 20 : 12;

  const bodyPaddingBottomPx = measuredHeight > 0 ? measuredHeight + bottomPx + 16 : 0;

  return {
    anchor,
    bottomPx,
    leftStyle: isDesktop ? `${sideMarginPx}px` : '50%',
    transformStyle: isDesktop ? 'none' : 'translateX(-50%)',
    widthStyle: `calc(100% - ${sideMarginPx * 2}px)`,
    maxWidthPx,
    isCompactMobile,
    bodyPaddingBottomPx,
  };
}
