import { buildCanonicalStoreURL, getCustomDomainMeta } from './hostContext';
import {
  buildQrPosterLayoutSpec,
  drawQrPosterOnCanvas,
  normalizeQrDownloadFilename,
  type BrandedQrPosterOptions,
  type QrPosterCanvas2DContext,
  type VerifiedQrDomainInfo,
  type VerifiedQrDomainMode,
} from './qrPosterTemplate';
import {
  ensureFontPairingLoaded,
  normalizeStorefrontThemeConfig,
} from '../theme/storefrontThemeStudio';

export type { BrandedQrPosterOptions, VerifiedQrDomainInfo, VerifiedQrDomainMode };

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
    const origin = String(window.location.origin || '').trim();
    if (origin && origin !== 'null') {
      if (meta.slug && meta.host && meta.slug === cleanSlug) {
        return origin;
      }
      return `${origin}/${cleanSlug}`;
    }
  }
  return `https://catavor.com/${cleanSlug}`;
}

/**
 * Returns the backend-generated deterministic SVG QR URL for a public store slug
 * (no external third-party QR dependency).
 */
export function getInternalStoreQRUrl(
  storeSlug: string,
  opts?: { itemId?: string | number; verifyDomain?: boolean }
): string {
  const cleanSlug = (storeSlug || '').trim().toLowerCase();
  if (!cleanSlug) return '';
  const params: string[] = [];
  if (opts?.itemId !== undefined && opts?.itemId !== null && String(opts.itemId).trim() !== '') {
    params.push(`item=${encodeURIComponent(String(opts.itemId).trim())}`);
  }
  if (opts?.verifyDomain) {
    params.push('verify_domain=1');
  }
  const base = `/api/u/${encodeURIComponent(cleanSlug)}/qr`;
  return params.length > 0 ? `${base}?${params.join('&')}` : base;
}

function appendQueryParam(url: string, key: string, value: string): string {
  if (!url) return url;
  if (new RegExp(`[?&]${key}=`, 'i').test(url)) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}

function parseVerifiedDomainMode(raw?: string | null): VerifiedQrDomainMode {
  const v = String(raw || '').trim().toLowerCase();
  if (
    v === 'custom_verified' ||
    v === 'custom_active' ||
    v === 'platform_default' ||
    v === 'platform_fallback'
  ) {
    return v;
  }
  return '';
}

/**
 * Probes the backend QR endpoint with `verify_domain=1` to confirm whether a store's
 * custom domain is currently active, eligible, and connected before sharing/printing.
 */
export async function probeVerifiedQrTarget(
  storeSlug: string,
  itemId?: string | number
): Promise<VerifiedQrDomainInfo | null> {
  const url = getInternalStoreQRUrl(storeSlug, { itemId, verifyDomain: true });
  if (!url || typeof fetch === 'undefined') return null;
  try {
    const res = await fetch(url, {
      headers: { Accept: 'image/svg+xml' },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const targetUrl = String(res.headers.get('X-QR-Target-URL') || '').trim();
    const mode = parseVerifiedDomainMode(res.headers.get('X-QR-Domain-Mode'));
    const reason = String(res.headers.get('X-QR-Domain-Reason') || '').trim();
    if (!targetUrl && !mode) return null;
    return { targetUrl, mode, reason };
  } catch {
    return null;
  }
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

function resolveActivePrimaryHex(): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') return '';
  try {
    return getComputedStyle(document.documentElement).getPropertyValue('--primary').trim();
  } catch {
    return '';
  }
}

async function waitForFontsBriefly(timeoutMs = 250): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document) || !document.fonts?.ready) {
    return;
  }
  await Promise.race([
    document.fonts.ready.then(() => undefined).catch(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

async function loadPosterLogoSafe(logoUrl?: string): Promise<HTMLImageElement | null> {
  const trimmed = String(logoUrl || '').trim();
  if (!trimmed || typeof Image === 'undefined') return null;

  return new Promise<HTMLImageElement | null>((resolve) => {
    let settled = false;
    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), 2200);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = trimmed;
  });
}

async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise<Blob | null>((resolve, reject) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } catch (err) {
      reject(err);
    }
  });
}

function triggerBlobDownload(blobUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function withExplicitSvgDimensions(svgText: string, px = 640): string {
  const tagMatch = svgText.match(/<svg\b[^>]*>/i);
  if (!tagMatch) return svgText;
  const openTag = tagMatch[0];
  if (/\bwidth\s*=/i.test(openTag) && /\bheight\s*=/i.test(openTag)) {
    return svgText;
  }
  const patched = openTag.replace(/<svg\b/i, `<svg width="${px}" height="${px}"`);
  return svgText.replace(openTag, patched);
}

/**
 * Fetches internal SVG QR from `/api/u/:slug/qr?verify_domain=1`, composes an editorial
 * 1200x1600 theme-aware branded QR poster card onto an offscreen canvas using the
 * server-verified canonical URL (custom domain if active & connected, otherwise fallback
 * `catavor.com/<slug>`), and downloads it as HD PNG.
 */
export async function downloadInternalQrAsPng(
  qrSvgUrl: string,
  storeSlug: string,
  options?: BrandedQrPosterOptions
): Promise<'png' | 'svg'> {
  const filenameBase = normalizeQrDownloadFilename(storeSlug);
  const effectiveFetchUrl = options?.skipDomainVerify
    ? qrSvgUrl
    : appendQueryParam(qrSvgUrl, 'verify_domain', '1');
  const res = await fetch(effectiveFetchUrl, {
    headers: { Accept: 'image/svg+xml' },
    cache: options?.skipDomainVerify ? 'default' : 'no-store',
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const verifiedTargetUrl = String(res.headers.get('X-QR-Target-URL') || '').trim();
  const verifiedDomainMode = parseVerifiedDomainMode(res.headers.get('X-QR-Domain-Mode'));
  const verifiedDomainReason = String(res.headers.get('X-QR-Domain-Reason') || '').trim();
  const effectiveShareUrl = verifiedTargetUrl || options?.shareUrl;

  if (options?.onDomainResolved && (verifiedTargetUrl || verifiedDomainMode)) {
    options.onDomainResolved({
      targetUrl: effectiveShareUrl || '',
      mode: verifiedDomainMode,
      reason: verifiedDomainReason,
    });
  }

  const effectiveCustomDomainStatus =
    verifiedDomainMode === 'platform_fallback' || verifiedDomainMode === 'platform_default'
      ? 'none'
      : verifiedDomainMode === 'custom_verified' || verifiedDomainMode === 'custom_active'
        ? 'active'
        : options?.customDomainStatus;

  const rawSvgText = await res.text();
  const svgText = withExplicitSvgDimensions(rawSvgText, 640);
  const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  const svgObjUrl = URL.createObjectURL(svgBlob);

  try {
    const hasExplicitTheme = Boolean(options?.storeTheme || options?.themeConfig);
    if (hasExplicitTheme) {
      const normalized = normalizeStorefrontThemeConfig(options?.themeConfig, options?.storeTheme);
      ensureFontPairingLoaded(normalized.font_pairing);
    }

    const [qrImg, logoImg] = await Promise.all([
      new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Gagal memuat SVG QR'));
        image.src = svgObjUrl;
      }),
      loadPosterLogoSafe(options?.storeLogoUrl),
      waitForFontsBriefly(),
    ]);

    const spec = buildQrPosterLayoutSpec({
      storeSlug,
      storeTitle: options?.storeTitle,
      storeSlogan: options?.storeSlogan,
      storeLogoUrl: options?.storeLogoUrl,
      shareUrl: effectiveShareUrl,
      // Never leak Merchant Admin's ambient `--primary` (#2563eb / #60a5fa) into a store
      // that already carries an explicit storefront palette/themeConfig.
      accentColor: options?.accentColor || (hasExplicitTheme ? undefined : resolveActivePrimaryHex()),
      platformLabel: options?.platformLabel,
      storeTheme: options?.storeTheme,
      themeConfig: options?.themeConfig,
      plan: options?.plan,
      customDomain:
        effectiveCustomDomainStatus === 'active' ? options?.customDomain : null,
      customDomainStatus: effectiveCustomDomainStatus,
    });

    const canvas = document.createElement('canvas');
    canvas.width = spec.width;
    canvas.height = spec.height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const posterCtx = ctx as unknown as QrPosterCanvas2DContext;
      drawQrPosterOnCanvas(posterCtx, spec, qrImg, logoImg);

      let pngBlob: Blob | null = null;
      try {
        pngBlob = await canvasToPngBlob(canvas);
      } catch {
        pngBlob = null;
      }

      // If an external logo lacked CORS headers and tainted canvas, re-render with monogram fallback.
      if (!pngBlob && logoImg) {
        drawQrPosterOnCanvas(posterCtx, spec, qrImg, null);
        pngBlob = await canvasToPngBlob(canvas).catch(() => null);
      }

      if (pngBlob) {
        const pngUrl = URL.createObjectURL(pngBlob);
        try {
          triggerBlobDownload(pngUrl, `${filenameBase}.png`);
          return 'png';
        } finally {
          setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
        }
      }
    }

    triggerBlobDownload(svgObjUrl, `${filenameBase}.svg`);
    return 'svg';
  } finally {
    setTimeout(() => URL.revokeObjectURL(svgObjUrl), 1000);
  }
}
