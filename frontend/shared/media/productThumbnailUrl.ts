const PRODUCT_MEDIA_WEBP_RE =
  /^(.*\/storage\/stores\/[1-9]\d*\/products\/.+)\.webp$/i;
const PRODUCT_MEDIA_RELATIVE_WEBP_RE =
  /^(\/?storage\/stores\/[1-9]\d*\/products\/.+)\.webp$/i;
const FORBIDDEN_SEGMENT_RE =
  /(?:^|\/)(?:\.\.|private|support|billing|ad_proofs)(?:\/|$)/i;

export const PRODUCT_THUMBNAIL_SUFFIX = '_thumb.webp';

/**
 * Derives the deterministic 480px WebP card thumbnail URL for a canonical
 * Catavor product image URL:
 *   /storage/stores/<id>/products/<...>/<uuid>.webp -> .../<uuid>_thumb.webp
 *
 * Non-product URLs, external URLs, data:/blob: URLs, non-.webp files, and URLs
 * already pointing to *_thumb.webp are returned unchanged.
 */
export function toProductCardThumbnailUrl(rawUrl?: string | null): string {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) return '';
  if (/^(?:data:|blob:)/i.test(trimmed)) return trimmed;

  const hashIdx = trimmed.indexOf('#');
  const beforeHash = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;
  const hashPart = hashIdx >= 0 ? trimmed.slice(hashIdx) : '';

  const queryIdx = beforeHash.indexOf('?');
  const pathPart = queryIdx >= 0 ? beforeHash.slice(0, queryIdx) : beforeHash;
  const queryPart = queryIdx >= 0 ? beforeHash.slice(queryIdx) : '';

  const lowerPath = pathPart.toLowerCase();
  if (lowerPath.endsWith(PRODUCT_THUMBNAIL_SUFFIX)) {
    return trimmed;
  }
  if (FORBIDDEN_SEGMENT_RE.test(pathPart)) {
    return trimmed;
  }

  const fullMatch = PRODUCT_MEDIA_WEBP_RE.exec(pathPart);
  if (fullMatch && fullMatch[1]) {
    return `${fullMatch[1]}${PRODUCT_THUMBNAIL_SUFFIX}${queryPart}${hashPart}`;
  }

  const relMatch = PRODUCT_MEDIA_RELATIVE_WEBP_RE.exec(pathPart);
  if (relMatch && relMatch[1]) {
    return `${relMatch[1]}${PRODUCT_THUMBNAIL_SUFFIX}${queryPart}${hashPart}`;
  }

  return trimmed;
}

/**
 * Progressive error fallback handler for imperative <img> elements using
 * `toProductCardThumbnailUrl`:
 *   1. If the derived *_thumb.webp fails, retry the original full-resolution URL once.
 *   2. If the original URL also fails and `finalFallbackUrl` is provided, apply it once.
 *   3. Otherwise stop retrying to prevent infinite error loops.
 */
export function applyThumbnailErrorFallback(
  imgEl: HTMLImageElement,
  originalUrl?: string | null,
  finalFallbackUrl?: string,
): void {
  const normalizedOriginal = (originalUrl ?? '').trim();
  const normalizedFallback = (finalFallbackUrl ?? '').trim();

  // Reset stage automatically if React reused the same <img> DOM node for a new product URL
  const stage =
    imgEl.dataset.thumbOrig === normalizedOriginal
      ? imgEl.dataset.thumbStage || 'thumb'
      : 'thumb';
  imgEl.dataset.thumbOrig = normalizedOriginal;

  if (stage === 'thumb' && normalizedOriginal) {
    const derived = toProductCardThumbnailUrl(normalizedOriginal);
    if (derived !== normalizedOriginal) {
      imgEl.dataset.thumbStage = 'original';
      imgEl.src = normalizedOriginal;
      return;
    }
  }

  if (stage !== 'fallback' && stage !== 'exhausted' && normalizedFallback) {
    imgEl.dataset.thumbStage = 'fallback';
    imgEl.src = normalizedFallback;
    return;
  }

  imgEl.dataset.thumbStage = 'exhausted';
}
