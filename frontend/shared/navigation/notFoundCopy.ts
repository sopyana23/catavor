export interface NotFoundCopyParams {
  storeSlug?: string | null;
  host?: string;
  pathname: string;
}

export interface NotFoundCopy {
  badge: string;
  title: string;
  prefix: string;
  highlightTarget: string;
  suffix: string;
}

/**
 * Produces accurate, consistent 404 copy across Desktop, Tablet, and Mobile.
 * Unknown single-segment root paths (e.g. /about or /appeal) might be mistyped page
 * routes OR unregistered store slugs, so the message covers both honestly.
 */
export function getNotFoundCopy(params: NotFoundCopyParams): NotFoundCopy {
  const cleanHost = (params.host || 'catavor.com').trim() || 'catavor.com';
  const cleanSlug = (params.storeSlug || '').trim();
  const cleanPath = (params.pathname || '/').trim() || '/';

  if (cleanSlug) {
    return {
      badge: '404 • Tidak Ditemukan',
      title: 'Halaman atau Katalog Tidak Ditemukan',
      prefix: 'Tautan ',
      highlightTarget: `${cleanHost}/${cleanSlug}`,
      suffix: ' tidak tersedia — alamat halaman mungkin keliru, atau katalog dengan nama tersebut belum terdaftar / belum aktif di Catavor.',
    };
  }

  return {
    badge: '404 • Halaman Tidak Ditemukan',
    title: 'Halaman Tidak Ditemukan',
    prefix: 'Alamat URL ',
    highlightTarget: cleanPath,
    suffix: ' tidak tersedia atau salah penulisan di platform Catavor.',
  };
}
