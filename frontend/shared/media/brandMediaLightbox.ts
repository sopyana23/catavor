export type BrandMediaKind = 'logo' | 'cover';

export interface BrandMediaLightboxItem {
  kind: BrandMediaKind;
  src: string;
  alt: string;
  title: string;
}

const SAFE_MEDIA_URL_PATTERN = /^(https?:\/\/|\/|data:image\/)/i;

/**
 * Builds a single-image lightbox item for a store's profile logo or cover banner.
 * Returns null when the URL is empty or unsafe so fallback initials never open an empty lightbox.
 */
export function buildBrandMediaLightboxItem(
  kind: BrandMediaKind,
  rawUrl?: string | null,
  storeTitle?: string | null
): BrandMediaLightboxItem | null {
  const cleanUrl = String(rawUrl || '').trim();
  if (!cleanUrl || !SAFE_MEDIA_URL_PATTERN.test(cleanUrl)) {
    return null;
  }
  const cleanStore = String(storeTitle || '').trim() || 'Katalog Resmi';
  if (kind === 'cover') {
    return {
      kind: 'cover',
      src: cleanUrl,
      alt: `Sampul ${cleanStore}`,
      title: `Sampul — ${cleanStore}`,
    };
  }
  return {
    kind: 'logo',
    src: cleanUrl,
    alt: `Foto Profil ${cleanStore}`,
    title: `Foto Profil — ${cleanStore}`,
  };
}
