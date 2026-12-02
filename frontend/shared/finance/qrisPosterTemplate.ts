import {
  hexToRgba,
  sanitizeAccentHex,
  wrapTextByChars,
  type QrPosterCanvas2DContext,
} from '../custom-domain/qrPosterTemplate.ts';

export interface ManualQrisPosterOptions {
  merchantName?: string | null;
  platformName?: string | null;
  logoUrl?: string | null;
  paymentPurpose?: string | null;
  amountText?: string | null;
  accentColor?: string | null;
  domainLabel?: string | null;
}

export interface ManualQrisPosterSpec {
  width: number;
  height: number;
  cardX: number;
  cardY: number;
  cardW: number;
  cardH: number;
  cardRadius: number;
  accentHex: string;
  accentTintBg: string;
  accentTintBorder: string;
  badgeText: string;
  merchantLines: string[];
  platformSubtitle: string;
  contextPillText: string;
  monogram: string;
  headerCenterY: number;
  titleStartY: number;
  subtitleY: number;
  contextPillY: number;
  qrFrameX: number;
  qrFrameY: number;
  qrFrameSize: number;
  qrQuietPadding: number;
  qrBoxSize: number;
  instructionY: number;
  supportedLabelY: number;
  footerDividerY: number;
  footerTextY: number;
  footerLeftText: string;
  footerRightText: string;
}

const POSTER_W = 1200;
const POSTER_H = 1680;
const DEFAULT_QRIS_ACCENT = '#1E3A8A';

/**
 * Appends or updates the deterministic cache-busting `?v=` param on internal
 * QRIS asset URLs while keeping arbitrary third-party signed URLs untouched.
 */
export function appendQrisVersionParam(
  rawUrl?: string | null,
  version?: string | null
): string {
  const trimmed = String(rawUrl || '').trim();
  const ver = String(version || '').trim();
  if (!trimmed || !ver) return trimmed;

  try {
    const isRelative = trimmed.startsWith('/');
    const base = isRelative ? 'https://catavor.local' : undefined;
    const parsed = new URL(trimmed, base);
    const lowerPath = parsed.pathname.toLowerCase();
    if (!lowerPath.startsWith('/storage/') && !lowerPath.startsWith('/img/')) {
      return trimmed;
    }
    parsed.searchParams.set('v', ver);
    if (isRelative) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

export function resolveManualQrisDisplayData(
  settings?: Record<string, any> | null,
  fallbackImage = '/img/qris_demo.svg'
): { merchantName: string; imageUrl: string; version: string; logoUrl: string } {
  const merchantName =
    String(settings?.payment_qris_manual_merchant || '').trim() || 'Catavor Official Store';
  const rawImage =
    String(settings?.payment_qris_manual_image || settings?.payment_qris_image || '').trim() ||
    fallbackImage;
  const version = String(settings?.payment_qris_manual_version || '').trim();
  const imageUrl = appendQrisVersionParam(rawImage, version);
  const logoUrl = String(settings?.platform_logo_primary_url || '').trim();
  return { merchantName, imageUrl, version, logoUrl };
}

export function normalizeQrisPosterFilename(merchantName?: string | null): string {
  const clean = String(merchantName || '')
    .trim()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '');
  return `QRIS-${clean || 'Catavor'}.png`;
}

/**
 * Computes aspect-ratio-preserving `contain` coordinates so the QRIS matrix
 * is never stretched, cropped, or distorted inside the quiet-zone box.
 */
export function computeContainDrawRect(
  imgWidth: number,
  imgHeight: number,
  boxX: number,
  boxY: number,
  boxSize: number
): { x: number; y: number; width: number; height: number } {
  const safeW = imgWidth > 0 ? imgWidth : boxSize;
  const safeH = imgHeight > 0 ? imgHeight : boxSize;
  const scale = Math.min(boxSize / safeW, boxSize / safeH);
  const width = Math.round(safeW * scale);
  const height = Math.round(safeH * scale);
  const x = Math.round(boxX + (boxSize - width) / 2);
  const y = Math.round(boxY + (boxSize - height) / 2);
  return { x, y, width, height };
}

export function buildManualQrisPosterSpec(
  options: ManualQrisPosterOptions = {}
): ManualQrisPosterSpec {
  const accentHex = sanitizeAccentHex(options.accentColor || DEFAULT_QRIS_ACCENT);
  const merchantName = String(options.merchantName || '').trim() || 'Catavor Official Store';
  const platformName = String(options.platformName || '').trim() || 'Catavor';
  const domainLabel = String(options.domainLabel || '').trim() || 'catavor.com';
  const paymentPurpose = String(options.paymentPurpose || '').trim();
  const amountText = String(options.amountText || '').trim();

  const merchantLines = wrapTextByChars(merchantName, 28, 2);
  const monogramMatch = merchantName.match(/[a-zA-Z0-9]/);
  const monogram = (monogramMatch ? monogramMatch[0] : 'C').toUpperCase();

  let contextPillText = '';
  if (paymentPurpose && amountText) {
    contextPillText = `${paymentPurpose}  |  ${amountText}`;
  } else {
    contextPillText = amountText || paymentPurpose;
  }
  if (contextPillText.length > 52) {
    contextPillText = `${contextPillText.slice(0, 49).trimEnd()}...`;
  }

  const headerCenterY = 236;
  const titleStartY = 354;
  const titleBottomY = titleStartY + (Math.max(1, merchantLines.length) - 1) * 52;
  const subtitleY = titleBottomY + 42;
  const contextPillY = subtitleY + 26;

  // Enforce generous 56px pure-white quiet zone inside the 720px QR frame
  // so camera & gallery QRIS scanners read finder patterns crisply every time.
  const qrFrameSize = 720;
  const qrQuietPadding = 56;
  const qrBoxSize = qrFrameSize - qrQuietPadding * 2;
  const qrFrameX = (POSTER_W - qrFrameSize) / 2;
  const qrFrameY = contextPillText ? Math.max(544, contextPillY + 76) : Math.max(496, subtitleY + 48);

  const instructionY = qrFrameY + qrFrameSize + 58;
  const supportedLabelY = instructionY + 44;

  return {
    width: POSTER_W,
    height: POSTER_H,
    cardX: 56,
    cardY: 56,
    cardW: POSTER_W - 112,
    cardH: POSTER_H - 112,
    cardRadius: 40,
    accentHex,
    accentTintBg: hexToRgba(accentHex, 0.08),
    accentTintBorder: hexToRgba(accentHex, 0.24),
    badgeText: 'PEMBAYARAN RESMI  •  QRIS NASIONAL',
    merchantLines,
    platformSubtitle: `${platformName} — Sopyana Group`,
    contextPillText,
    monogram,
    headerCenterY,
    titleStartY,
    subtitleY,
    contextPillY,
    qrFrameX,
    qrFrameY,
    qrFrameSize,
    qrQuietPadding,
    qrBoxSize,
    instructionY,
    supportedLabelY,
    footerDividerY: 1506,
    footerTextY: 1558,
    footerLeftText: 'TERVERIFIKASI SISTEM CATAVOR',
    footerRightText: domainLabel,
  };
}

function traceRoundedRect(
  ctx: QrPosterCanvas2DContext,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawOuterViewfinderCorners(
  ctx: QrPosterCanvas2DContext,
  frameX: number,
  frameY: number,
  frameSize: number,
  color: string
): void {
  // Drawn strictly in the outer 16px frame rim — well clear of the 56px QR quiet zone.
  const inset = 16;
  const arm = 40;
  const left = frameX + inset;
  const top = frameY + inset;
  const right = frameX + frameSize - inset;
  const bottom = frameY + frameSize - inset;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const corners: Array<[number, number, number, number]> = [
    [left, top, 1, 1],
    [right, top, -1, 1],
    [left, bottom, 1, -1],
    [right, bottom, -1, -1],
  ];

  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * arm);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * arm, cy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHeaderEmblem(
  ctx: QrPosterCanvas2DContext,
  spec: ManualQrisPosterSpec,
  logoImage: { width?: number; height?: number } | null
): void {
  const cx = spec.width / 2;
  const cy = spec.headerCenterY;
  const radius = 50;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
  ctx.fillStyle = spec.accentTintBg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = spec.accentTintBorder;
  ctx.stroke();
  ctx.restore();

  if (logoImage && (logoImage.width || 0) > 0 && (logoImage.height || 0) > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    const rect = computeContainDrawRect(
      logoImage.width || radius * 2,
      logoImage.height || radius * 2,
      cx - radius,
      cy - radius,
      radius * 2
    );
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(logoImage, rect.x, rect.y, rect.width, rect.height);
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = spec.accentHex;
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = "800 44px 'Outfit', 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.monogram, cx, cy + 2);
  ctx.restore();
}

export function drawManualQrisPosterOnCanvas(
  ctx: QrPosterCanvas2DContext,
  spec: ManualQrisPosterSpec,
  qrImage: { width?: number; height?: number },
  logoImage: { width?: number; height?: number } | null = null
): void {
  const centerX = spec.width / 2;

  // 1. Neutral Studio Backdrop
  ctx.fillStyle = '#EDF2F7';
  ctx.fillRect(0, 0, spec.width, spec.height);

  // 2. Elevated White Card Surface
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 12;
  traceRoundedRect(ctx, spec.cardX, spec.cardY, spec.cardW, spec.cardH, spec.cardRadius);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  traceRoundedRect(ctx, spec.cardX, spec.cardY, spec.cardW, spec.cardH, spec.cardRadius);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  // 3. Top Executive Navy Bar
  ctx.save();
  traceRoundedRect(ctx, spec.cardX, spec.cardY, spec.cardW, spec.cardH, spec.cardRadius);
  ctx.clip();
  ctx.fillStyle = spec.accentHex;
  ctx.fillRect(spec.cardX, spec.cardY, spec.cardW, 18);
  ctx.restore();

  // 4. Official Payment Pill Badge
  ctx.save();
  ctx.font = "800 18px 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";
  const badgeMetrics = ctx.measureText(spec.badgeText);
  const badgeW = Math.min(spec.cardW - 140, Math.max(360, badgeMetrics.width + 68));
  const badgeH = 44;
  const badgeX = centerX - badgeW / 2;
  const badgeY = 108;
  traceRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 22);
  ctx.fillStyle = spec.accentTintBg;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = spec.accentTintBorder;
  ctx.stroke();

  ctx.fillStyle = spec.accentHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.badgeText, centerX, badgeY + badgeH / 2 + 1);
  ctx.restore();

  // 5. Header Emblem + Merchant Title + Subtitle
  drawHeaderEmblem(ctx, spec, logoImage);

  ctx.save();
  ctx.fillStyle = '#0F172A';
  ctx.font = "800 42px 'Outfit', 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  spec.merchantLines.forEach((line, idx) => {
    ctx.fillText(line, centerX, spec.titleStartY + idx * 52, spec.cardW - 140);
  });

  ctx.fillStyle = '#64748B';
  ctx.font = "600 22px 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(spec.platformSubtitle, centerX, spec.subtitleY, spec.cardW - 140);
  ctx.restore();

  // 6. Optional Payment Context / Amount Pill
  if (spec.contextPillText) {
    ctx.save();
    ctx.font = "700 21px 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";
    const ctxMetrics = ctx.measureText(spec.contextPillText);
    const pillW = Math.min(spec.cardW - 140, Math.max(320, ctxMetrics.width + 64));
    const pillH = 46;
    const pillX = centerX - pillW / 2;
    traceRoundedRect(ctx, pillX, spec.contextPillY, pillW, pillH, 23);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#CBD5E1';
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.contextPillText, centerX, spec.contextPillY + pillH / 2 + 1, pillW - 36);
    ctx.restore();
  }

  // 7. Pure-White Scannable QR Stage with Strict Quiet Zone
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.06)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 8;
  traceRoundedRect(ctx, spec.qrFrameX, spec.qrFrameY, spec.qrFrameSize, spec.qrFrameSize, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  traceRoundedRect(ctx, spec.qrFrameX, spec.qrFrameY, spec.qrFrameSize, spec.qrFrameSize, 28);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  drawOuterViewfinderCorners(ctx, spec.qrFrameX, spec.qrFrameY, spec.qrFrameSize, spec.accentHex);

  const boxX = spec.qrFrameX + spec.qrQuietPadding;
  const boxY = spec.qrFrameY + spec.qrQuietPadding;

  // Solid white quiet-zone bed behind the QRIS image guarantees maximum black/white scanner contrast.
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(boxX - 8, boxY - 8, spec.qrBoxSize + 16, spec.qrBoxSize + 16);
  const drawRect = computeContainDrawRect(
    qrImage?.width || spec.qrBoxSize,
    qrImage?.height || spec.qrBoxSize,
    boxX,
    boxY,
    spec.qrBoxSize
  );
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(qrImage, drawRect.x, drawRect.y, drawRect.width, drawRect.height);
  ctx.restore();

  // 8. Scan Instructions & Supported Wallet Networks
  ctx.save();
  ctx.fillStyle = '#0F172A';
  ctx.font = "800 22px 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('SCAN QRIS UNTUK MEMBAYAR SESUAI NOMINAL', centerX, spec.instructionY, spec.cardW - 120);

  ctx.fillStyle = '#475569';
  ctx.font = "600 20px 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    'Mendukung GoPay  •  OVO  •  DANA  •  ShopeePay  •  Mobile Banking',
    centerX,
    spec.supportedLabelY,
    spec.cardW - 120
  );
  ctx.restore();

  // 9. Clean Verification Footer
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(spec.cardX + 56, spec.footerDividerY);
  ctx.lineTo(spec.cardX + spec.cardW - 56, spec.footerDividerY);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = "700 17px 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.footerLeftText, spec.cardX + 56, spec.footerTextY);

  const rightX = spec.cardX + spec.cardW - 56;
  ctx.fillStyle = '#0F172A';
  ctx.font = "700 18px 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = 'right';
  const rightMetrics = ctx.measureText(spec.footerRightText);
  ctx.fillText(spec.footerRightText, rightX, spec.footerTextY);

  ctx.beginPath();
  ctx.arc(rightX - rightMetrics.width - 14, spec.footerTextY, 5, 0, Math.PI * 2);
  ctx.fillStyle = spec.accentHex;
  ctx.fill();
  ctx.restore();
}
