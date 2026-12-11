export const DEFAULT_IMAGE_FOCUS = '50% 50%';

export interface ImageFocusCoords {
  x: number;
  y: number;
}

export interface ProductPromoDisplay {
  hasDiscount: boolean;
  compareAtPrice: number | null;
  discountPercent: number;
}

/**
 * Normalizes any raw focal-point string ("top", "center", "35% 70%")
 * into a safe, clamped CSS object-position coordinate pair ("X% Y%").
 */
export function normalizeImageFocus(raw?: string | null): string {
  const clean = String(raw || '').trim().toLowerCase();
  switch (clean) {
    case '':
    case 'center':
    case 'center center':
      return DEFAULT_IMAGE_FOCUS;
    case 'top':
    case 'center top':
      return '50% 15%';
    case 'bottom':
    case 'center bottom':
      return '50% 85%';
    case 'left':
    case 'left center':
      return '15% 50%';
    case 'right':
    case 'right center':
      return '85% 50%';
    default:
      break;
  }

  const parts = clean.split(/\s+/);
  if (parts.length !== 2) return DEFAULT_IMAGE_FOCUS;
  const parsePct = (token: string): number | null => {
    if (!token.endsWith('%')) return null;
    const num = Number(token.slice(0, -1));
    if (!Number.isFinite(num)) return null;
    return Math.min(100, Math.max(0, Math.round(num)));
  };

  const x = parsePct(parts[0]);
  const y = parsePct(parts[1]);
  if (x === null || y === null) return DEFAULT_IMAGE_FOCUS;
  return `${x}% ${y}%`;
}

export function parseImageFocusCoords(raw?: string | null): ImageFocusCoords {
  const norm = normalizeImageFocus(raw);
  const [xTok, yTok] = norm.split(' ');
  const x = Number(xTok.replace('%', ''));
  const y = Number(yTok.replace('%', ''));
  return {
    x: Number.isFinite(x) ? x : 50,
    y: Number.isFinite(y) ? y : 50,
  };
}

export function formatImageFocusCoords(x: number, y: number): string {
  const safeX = Number.isFinite(x) ? Math.min(100, Math.max(0, Math.round(x))) : 50;
  const safeY = Number.isFinite(y) ? Math.min(100, Math.max(0, Math.round(y))) : 50;
  return `${safeX}% ${safeY}%`;
}

/**
 * Resolves the primary product card image focal point across list projections (`primary_image_focus`),
 * preloaded gallery `images[0].focal_point`, and full `detailed_info.image_focus[0]`.
 */
export function resolvePrimaryImageFocus(item: any): string {
  if (!item || typeof item !== 'object') return DEFAULT_IMAGE_FOCUS;
  if (typeof item.primary_image_focus === 'string' && item.primary_image_focus.trim()) {
    return normalizeImageFocus(item.primary_image_focus);
  }
  const gallery = Array.isArray(item.images) ? item.images : Array.isArray(item.Images) ? item.Images : null;
  if (gallery && gallery[0] && typeof gallery[0] === 'object' && gallery[0].focal_point) {
    return normalizeImageFocus(gallery[0].focal_point);
  }
  const diFocus = item.detailed_info?.image_focus;
  if (Array.isArray(diFocus) && diFocus[0]) {
    return normalizeImageFocus(diFocus[0]);
  }
  return DEFAULT_IMAGE_FOCUS;
}

/**
 * Resolves focal point for a specific slide index on product detail gallery views.
 */
export function resolveGalleryImageFocus(item: any, index: number): string {
  if (!item || typeof item !== 'object') return DEFAULT_IMAGE_FOCUS;
  const safeIdx = Math.max(0, Math.floor(index));
  const gallery = Array.isArray(item.images) ? item.images : Array.isArray(item.Images) ? item.Images : null;
  if (gallery && gallery[safeIdx] && typeof gallery[safeIdx] === 'object' && gallery[safeIdx].focal_point) {
    return normalizeImageFocus(gallery[safeIdx].focal_point);
  }
  const diFocus = item.detailed_info?.image_focus;
  if (Array.isArray(diFocus) && diFocus[safeIdx]) {
    return normalizeImageFocus(diFocus[safeIdx]);
  }
  if (safeIdx === 0) {
    return resolvePrimaryImageFocus(item);
  }
  return DEFAULT_IMAGE_FOCUS;
}

/**
 * Hydrates aligned focal point array for merchant create/edit forms (length >= targetCount).
 */
export function extractProductImageFocusList(item: any, targetCount = 1): string[] {
  const count = Math.max(1, targetCount);
  const out: string[] = [];
  const gallery = Array.isArray(item?.images) ? item.images : Array.isArray(item?.Images) ? item.Images : null;
  const diFocus = Array.isArray(item?.detailed_info?.image_focus) ? item.detailed_info.image_focus : null;

  for (let i = 0; i < count; i++) {
    let raw: string | null = null;
    if (diFocus && typeof diFocus[i] === 'string' && diFocus[i].trim()) {
      raw = diFocus[i];
    } else if (gallery && gallery[i] && typeof gallery[i] === 'object' && gallery[i].focal_point) {
      raw = gallery[i].focal_point;
    } else if (i === 0 && item?.primary_image_focus) {
      raw = item.primary_image_focus;
    }
    out.push(normalizeImageFocus(raw));
  }
  return out;
}

export function resolveProductPromoDisplay(
  priceRaw: unknown,
  compareAtRaw: unknown,
): ProductPromoDisplay {
  const price = Number(priceRaw);
  const compareAt =
    compareAtRaw === null || compareAtRaw === undefined || compareAtRaw === ''
      ? NaN
      : Number(compareAtRaw);
  if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(compareAt) || compareAt <= price) {
    return { hasDiscount: false, compareAtPrice: null, discountPercent: 0 };
  }
  const pct = Math.min(99, Math.max(1, Math.round(((compareAt - price) / compareAt) * 100)));
  return {
    hasDiscount: true,
    compareAtPrice: compareAt,
    discountPercent: pct,
  };
}

export function validateCompareAtPrice(
  priceRaw: unknown,
  compareAtRaw: unknown,
  isFreePrice = false,
): string | null {
  if (compareAtRaw === null || compareAtRaw === undefined || compareAtRaw === '') {
    return null;
  }
  const compareAt = Number(compareAtRaw);
  if (!Number.isFinite(compareAt) || compareAt < 0) {
    return 'Harga coret tidak valid atau bernilai negatif.';
  }
  if (compareAt === 0) {
    return null;
  }
  const price = Number(priceRaw) || 0;
  if (isFreePrice || price <= 0) {
    return 'Harga coret tidak dapat dipasang pada item Gratis (Rp 0).';
  }
  if (compareAt <= price) {
    return 'Harga coret harus lebih besar dari harga jual aktif.';
  }
  return null;
}

export function isProductFeatured(item: any): boolean {
  if (!item || typeof item !== 'object') return false;
  return Boolean(item.is_featured || item.attributes?.is_featured || item.detailed_info?.is_featured);
}
