import type { QrPosterCanvas2DContext } from '../custom-domain/qrPosterTemplate';
import {
  appendQrisVersionParam,
  buildManualQrisPosterSpec,
  drawManualQrisPosterOnCanvas,
  normalizeQrisPosterFilename,
  type ManualQrisPosterOptions,
} from './qrisPosterTemplate';

export interface DownloadManualQrisPosterInput extends ManualQrisPosterOptions {
  imageUrl: string;
  version?: string | null;
}

function triggerBlobDownload(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function loadImageElement(src: string, crossOrigin?: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) {
      img.crossOrigin = crossOrigin;
    }
    const timer = window.setTimeout(() => reject(new Error('Timeout memuat gambar QRIS')), 8000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error('Gagal mendekode gambar QRIS'));
    };
    img.src = src;
  });
}

async function loadOptionalLogoSafe(logoUrl?: string | null): Promise<HTMLImageElement | null> {
  const trimmed = String(logoUrl || '').trim();
  if (!trimmed) return null;
  try {
    return await loadImageElement(trimmed, 'anonymous');
  } catch {
    return null;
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

/**
 * Fetches the active QRIS image fresh (respecting cache-busting version tokens),
 * renders it inside a crisp 1200x1680 branded Catavor QRIS poster card preserving a pure-white quiet zone,
 * and triggers PNG download with safe raw-file fallback if canvas export is blocked.
 */
export async function downloadManualQrisPoster(
  input: DownloadManualQrisPosterInput
): Promise<'poster_png' | 'raw_blob' | 'opened_tab'> {
  const versionedUrl = appendQrisVersionParam(input.imageUrl, input.version);
  if (!versionedUrl) {
    throw new Error('Gambar QRIS belum tersedia.');
  }

  const filename = normalizeQrisPosterFilename(input.merchantName);

  try {
    const res = await fetch(versionedUrl, { cache: 'no-cache' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const rawBlob = await res.blob();
    const rawBlobUrl = window.URL.createObjectURL(rawBlob);

    try {
      const [qrImg, logoImg] = await Promise.all([
        loadImageElement(rawBlobUrl),
        loadOptionalLogoSafe(input.logoUrl),
        waitForFontsBriefly(),
      ]);

      const spec = buildManualQrisPosterSpec({
        merchantName: input.merchantName,
        platformName: input.platformName,
        logoUrl: input.logoUrl,
        paymentPurpose: input.paymentPurpose,
        amountText: input.amountText,
        accentColor: input.accentColor,
        domainLabel: input.domainLabel || (typeof window !== 'undefined' ? window.location.host : 'catavor.com'),
      });

      const canvas = document.createElement('canvas');
      canvas.width = spec.width;
      canvas.height = spec.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        triggerBlobDownload(rawBlobUrl, filename);
        return 'raw_blob';
      }

      drawManualQrisPosterOnCanvas(ctx as unknown as QrPosterCanvas2DContext, spec, qrImg, logoImg);
      const posterBlob = await new Promise<Blob | null>((resolve) => {
        try {
          canvas.toBlob((blob) => resolve(blob), 'image/png');
        } catch {
          resolve(null);
        }
      });

      if (posterBlob) {
        const posterUrl = window.URL.createObjectURL(posterBlob);
        try {
          triggerBlobDownload(posterUrl, filename);
        } finally {
          window.setTimeout(() => window.URL.revokeObjectURL(posterUrl), 1500);
        }
        return 'poster_png';
      }

      triggerBlobDownload(rawBlobUrl, filename);
      return 'raw_blob';
    } finally {
      window.setTimeout(() => window.URL.revokeObjectURL(rawBlobUrl), 1500);
    }
  } catch {
    const win = window.open(versionedUrl, '_blank', 'noopener,noreferrer');
    if (win) win.opener = null;
    return 'opened_tab';
  }
}
