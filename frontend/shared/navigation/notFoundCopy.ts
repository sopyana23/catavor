export interface NotFoundCopyParams {
  storeSlug?: string | null;
  host?: string;
  pathname: string;
  isCustomDomain?: boolean;
}

export interface NotFoundCopy {
  isCatalogContext: boolean;
  badge: string;
  title: string;
  prefix: string;
  highlightTarget: string;
  suffix: string;
}

const LIKELY_PUBLIC_PAGE_SLUGS = new Set([
  'about',
  'tentang',
  'tentang-kami',
  'appeal',
  'banding',
  'contact',
  'kontak',
  'hubungi-kami',
  'career',
  'careers',
  'karir',
  'blog',
  'news',
  'berita',
  'press',
  'media',
  'team',
  'tim',
  'pricing',
  'harga',
  'features',
  'fitur',
  'status',
  'changelog',
  'docs',
  'documentation',
  'dokumentasi',
  'security',
  'keamanan',
  'refund',
  'pengembalian',
  'partner',
  'partners',
  'mitra',
  'affiliate',
  'afiliasi',
  'demo',
  'download',
  'unduh',
  'report',
  'lapor',
  'complaint',
  'pengaduan',
  'feedback',
  'masukan',
  'dispute',
  'sengketa',
  'verification',
  'verifikasi',
  'faq',
  'promo',
  'home',
  'beranda',
  'explore',
  'directory',
  'articles',
  'artikel',
  'sitemap',
  'sitemap.xml',
  'robots.txt',
]);

/**
 * Produces accurate, consistent 404 copy across Desktop, Tablet, and Mobile.
 * Common page paths (e.g. /about, /appeal, /banding) render a pure "Halaman Tidak Ditemukan"
 * message without misleadingly claiming an unregistered catalog.
 */
export function getNotFoundCopy(params: NotFoundCopyParams): NotFoundCopy {
  const cleanHost = (params.host || 'catavor.com').trim() || 'catavor.com';
  const cleanSlug = (params.storeSlug || '').trim();
  const cleanPath = (params.pathname || '/').trim() || '/';
  const normalizedPath = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
  const isExplicitCatalogRoute = Boolean(params.isCustomDomain) || /^\/u\//i.test(normalizedPath);
  const isLikelyPage = Boolean(cleanSlug) && !isExplicitCatalogRoute && LIKELY_PUBLIC_PAGE_SLUGS.has(cleanSlug.toLowerCase());

  if (!cleanSlug || isLikelyPage) {
    return {
      isCatalogContext: false,
      badge: '404 • Halaman Tidak Ditemukan',
      title: 'Halaman Tidak Ditemukan',
      prefix: 'Halaman ',
      highlightTarget: `${cleanHost}${normalizedPath}`,
      suffix: ' tidak tersedia atau belum dipublikasikan di platform Catavor.',
    };
  }

  if (isExplicitCatalogRoute) {
    return {
      isCatalogContext: true,
      badge: '404 • Katalog Tidak Ditemukan',
      title: 'Katalog Tidak Ditemukan',
      prefix: 'Tautan katalog ',
      highlightTarget: `${cleanHost}${normalizedPath}`,
      suffix: ' belum terdaftar atau sedang tidak aktif di platform Catavor.',
    };
  }

  return {
    isCatalogContext: true,
    badge: '404 • Tidak Ditemukan',
    title: 'Halaman atau Katalog Tidak Ditemukan',
    prefix: 'Tautan ',
    highlightTarget: `${cleanHost}/${cleanSlug}`,
    suffix: ' tidak tersedia — alamat halaman mungkin keliru, atau katalog dengan nama tersebut belum terdaftar / belum aktif di Catavor.',
  };
}
