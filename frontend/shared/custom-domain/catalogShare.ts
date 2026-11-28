import { buildCanonicalStoreURL, getCustomDomainMeta } from './hostContext';

/**
 * Resolves the canonical public URL for a merchant catalog, prioritizing verified
 * custom domains and avoiding duplicate `/<slug>` paths when opened on a custom host.
 */
export function resolveCatalogShareUrl(
  storeSlug: string,
  customDomain?: string | null,
  customDomainStatus?: string | null
): string {
  const cleanSlug = (storeSlug || '').trim().toLowerCase();
  const cleanDomain = (customDomain || '').trim().toLowerCase();
  if (cleanDomain && customDomainStatus === 'active') {
    return buildCanonicalStoreURL(cleanSlug, cleanDomain, customDomainStatus);
  }
  if (!cleanSlug) return '';

  if (typeof window !== 'undefined') {
    const meta = getCustomDomainMeta();
    if (meta.slug && meta.host && meta.slug === cleanSlug) {
      return window.location.origin;
    }
    return `${window.location.origin}/${cleanSlug}`;
  }
  return `https://catavor.com/${cleanSlug}`;
}

/**
 * Returns the backend-generated deterministic SVG QR URL for a public store slug
 * (no external third-party QR dependency).
 */
export function getInternalStoreQRUrl(storeSlug: string): string {
  const cleanSlug = (storeSlug || '').trim().toLowerCase();
  if (!cleanSlug) return '';
  return `/api/u/${encodeURIComponent(cleanSlug)}/qr`;
}

/**
 * Copies the catalog share URL with safe fallback when Clipboard API is unavailable.
 */
export async function copyCatalogShareUrl(url: string): Promise<boolean> {
  if (!url) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return true;
    }
  } catch {
    // Fallback below
  }
  if (typeof document === 'undefined') return false;
  try {
    const el = document.createElement('textarea');
    el.value = url;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Fetches internal SVG QR from `/api/u/:slug/qr`, renders it onto a high-DPI 1024x1024 canvas
 * with clean white quiet zone, and downloads as a print-ready HD PNG file.
 */
export async function downloadInternalQrAsPng(
  qrSvgUrl: string,
  storeSlug: string
): Promise<'png' | 'svg'> {
  const filenameBase = `qrcode-${(storeSlug || 'katalog').trim().toLowerCase() || 'katalog'}`;
  const res = await fetch(qrSvgUrl, { headers: { Accept: 'image/svg+xml' } });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const svgText = await res.text();
  const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  const svgObjUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Gagal memuat SVG QR'));
      image.src = svgObjUrl;
    });

    const size = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, size, size);

      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((blob) => resolve(blob), 'image/png')
      );
      if (pngBlob) {
        const pngUrl = URL.createObjectURL(pngBlob);
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `${filenameBase}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(pngUrl);
        return 'png';
      }
    }

    const a = document.createElement('a');
    a.href = svgObjUrl;
    a.download = `${filenameBase}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return 'svg';
  } finally {
    URL.revokeObjectURL(svgObjUrl);
  }
}
