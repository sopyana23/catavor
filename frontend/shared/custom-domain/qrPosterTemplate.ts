export interface BrandedQrPosterOptions {
  storeSlug?: string;
  storeTitle?: string;
  storeSlogan?: string;
  storeLogoUrl?: string;
  shareUrl?: string;
  accentColor?: string;
  platformLabel?: string;
}

export interface QrPosterLayoutSpec {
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
  storeName: string;
  titleLines: string[];
  sloganLines: string[];
  monogram: string;
  displayUrl: string;
  urlFontSize: number;
  headerCenterY: number;
  titleStartY: number;
  sloganStartY: number;
  qrFrameX: number;
  qrFrameY: number;
  qrFrameSize: number;
  qrImageX: number;
  qrImageY: number;
  qrImageSize: number;
  instructionY: number;
  urlPillY: number;
  urlPillH: number;
  footerDividerY: number;
  footerTextY: number;
  footerLeftText: string;
  footerRightText: string;
}

const DEFAULT_ACCENT_HEX = '#0F766E';
const CANVAS_W = 1200;
const CANVAS_H = 1600;

/**
 * Sanitizes a CSS hex or rgb(...) color string into `#RRGGBB`, falling back to slate-emerald.
 */
export function sanitizeAccentHex(raw?: string | null): string {
  const value = String(raw || '').trim();
  if (!value) return DEFAULT_ACCENT_HEX;

  const shortHex = value.match(/^#([0-9a-f]{3})$/i);
  if (shortHex) {
    const [r, g, b] = shortHex[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }

  const fullHex = value.match(/^#([0-9a-f]{6})$/i);
  if (fullHex) {
    return `#${fullHex[1].toUpperCase()}`;
  }

  const rgbMatch = value.match(
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*[,/]\s*[\d.]+%?)?\s*\)$/i
  );
  if (rgbMatch) {
    const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
    return `#${toHex(Number(rgbMatch[1]))}${toHex(Number(rgbMatch[2]))}${toHex(Number(rgbMatch[3]))}`.toUpperCase();
  }

  return DEFAULT_ACCENT_HEX;
}

/**
 * Converts a `#RRGGBB` hex string into an `rgba(...)` CSS color string.
 */
export function hexToRgba(hex: string, alpha: number): string {
  const clean = sanitizeAccentHex(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const clampedAlpha = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clampedAlpha})`;
}

/**
 * Strips protocol and trailing slashes for clean printed card display.
 */
export function formatShareDisplayHost(shareUrl?: string | null, storeSlug?: string | null): string {
  const trimmed = String(shareUrl || '').trim();
  if (trimmed) {
    return trimmed.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  }
  const cleanSlug = String(storeSlug || '').trim().toLowerCase();
  return cleanSlug ? `catavor.com/${cleanSlug}` : 'catavor.com';
}

/**
 * Produces a deterministic download filename without unsafe characters.
 */
export function normalizeQrDownloadFilename(storeSlug?: string | null): string {
  const clean = String(storeSlug || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `qrcode-${clean || 'katalog'}`;
}

/**
 * Wraps prose greedily to fit `maxCharsPerLine` within at most `maxLines`, adding an ellipsis if truncated.
 */
export function wrapTextByChars(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned || maxLines <= 0) return [];

  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i += 1) {
    let word = words[i];
    if (word.length > maxCharsPerLine && !current) {
      word = `${word.slice(0, Math.max(1, maxCharsPerLine - 1))}...`;
    }
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
      continue;
    }

    if (lines.length + 1 >= maxLines) {
      const remaining = current || word;
      const clipped =
        remaining.length >= maxCharsPerLine
          ? `${remaining.slice(0, Math.max(1, maxCharsPerLine - 3)).trimEnd()}...`
          : `${remaining.trimEnd()}...`;
      lines.push(clipped);
      return lines;
    }

    lines.push(current);
    current = word.length > maxCharsPerLine ? `${word.slice(0, maxCharsPerLine - 3)}...` : word;
  }

  if (current) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

/**
 * Computes geometry and typography tokens for the 1200x1600 executive QR poster PNG.
 */
export function buildQrPosterLayoutSpec(options: BrandedQrPosterOptions = {}): QrPosterLayoutSpec {
  const accentHex = sanitizeAccentHex(options.accentColor);
  const storeName = String(options.storeTitle || '').trim() || formatStoreFallbackName(options.storeSlug) || 'Katalog Digital';
  const slogan = String(options.storeSlogan || '').trim();
  const displayUrl = formatShareDisplayHost(options.shareUrl, options.storeSlug);
  const platformLabel = String(options.platformLabel || '').trim() || 'Catavor';

  const titleLines = wrapTextByChars(storeName, 28, 2);
  const sloganLines = slogan ? wrapTextByChars(slogan, 48, 2) : [];

  const monogramMatch = storeName.match(/[a-zA-Z0-9]/);
  const monogram = (monogramMatch ? monogramMatch[0] : 'C').toUpperCase();

  const headerCenterY = 266;
  const titleStartY = 390;
  const titleBottomY = titleStartY + (Math.max(1, titleLines.length) - 1) * 56;
  const sloganStartY = titleBottomY + 48;
  const headerBottomY =
    sloganLines.length > 0
      ? sloganStartY + (sloganLines.length - 1) * 34
      : titleBottomY;

  const qrFrameSize = 680;
  const qrFrameX = (CANVAS_W - qrFrameSize) / 2;
  const qrFrameY = Math.min(580, Math.max(526, headerBottomY + 46));
  const qrPadding = 52;
  const qrImageSize = qrFrameSize - qrPadding * 2;

  const instructionY = qrFrameY + qrFrameSize + 52;
  const urlPillY = instructionY + 26;
  const urlPillH = 56;

  let urlFontSize = 24;
  if (displayUrl.length > 46) {
    urlFontSize = 18;
  } else if (displayUrl.length > 36) {
    urlFontSize = 21;
  }

  return {
    width: CANVAS_W,
    height: CANVAS_H,
    cardX: 64,
    cardY: 64,
    cardW: CANVAS_W - 128,
    cardH: CANVAS_H - 128,
    cardRadius: 44,
    accentHex,
    accentTintBg: hexToRgba(accentHex, 0.10),
    accentTintBorder: hexToRgba(accentHex, 0.28),
    badgeText: 'KATALOG DIGITAL RESMI',
    storeName,
    titleLines,
    sloganLines,
    monogram,
    displayUrl,
    urlFontSize,
    headerCenterY,
    titleStartY,
    sloganStartY,
    qrFrameX,
    qrFrameY,
    qrFrameSize,
    qrImageX: qrFrameX + qrPadding,
    qrImageY: qrFrameY + qrPadding,
    qrImageSize,
    instructionY,
    urlPillY,
    urlPillH,
    footerDividerY: 1434,
    footerTextY: 1484,
    footerLeftText: 'PINDAI DENGAN KAMERA PONSEL',
    footerRightText: `Didukung oleh ${platformLabel}`,
  };
}

function formatStoreFallbackName(slug?: string | null): string {
  const clean = String(slug || '').trim();
  if (!clean) return '';
  return clean
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export interface CanvasTextMeasurable {
  measureText(text: string): { width: number };
}

export interface QrPosterCanvas2DContext extends CanvasTextMeasurable {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  imageSmoothingEnabled: boolean;
  save(): void;
  restore(): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cpx: number, cpY: number, x: number, y: number): void;
  arc(x: number, y: number, radius: number, startAngle: number, endAngle: number): void;
  clip(): void;
  fill(): void;
  stroke(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  drawImage(image: any, dx: number, dy: number, dw: number, dh: number): void;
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

function drawCornerBrackets(
  ctx: QrPosterCanvas2DContext,
  x: number,
  y: number,
  size: number,
  color: string
): void {
  const inset = 18;
  const arm = 42;
  const left = x + inset;
  const top = y + inset;
  const right = x + size - inset;
  const bottom = y + size - inset;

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

function drawStoreAvatar(
  ctx: QrPosterCanvas2DContext,
  spec: QrPosterLayoutSpec,
  logoImage: { width?: number; height?: number } | null
): void {
  const cx = spec.width / 2;
  const cy = spec.headerCenterY;
  const radius = 58;

  // Outer accent ring
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
  ctx.fillStyle = spec.accentTintBg;
  ctx.fill();
  ctx.lineWidth = 2.5;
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

    const iw = logoImage.width || radius * 2;
    const ih = logoImage.height || radius * 2;
    const scale = Math.max((radius * 2) / iw, (radius * 2) / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(logoImage, cx - dw / 2, cy - dh / 2, dw, dh);
    ctx.restore();
    return;
  }

  // Fallback typographic monogram circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = spec.accentHex;
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = "800 50px 'Outfit', 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.monogram, cx, cy + 3);
  ctx.restore();
}

/**
 * Renders the branded executive QR poster onto a Canvas 2D context.
 */
export function drawQrPosterOnCanvas(
  ctx: QrPosterCanvas2DContext,
  spec: QrPosterLayoutSpec,
  qrImage: unknown,
  logoImage: { width?: number; height?: number } | null = null
): void {
  const centerX = spec.width / 2;

  // 1. Matte Studio Backdrop
  ctx.fillStyle = '#EEF2F6';
  ctx.fillRect(0, 0, spec.width, spec.height);

  // Subtle architectural corner dots pattern along outer frame margin
  ctx.save();
  ctx.fillStyle = '#CBD5E1';
  for (let gx = 32; gx < spec.width; gx += 48) {
    ctx.beginPath();
    ctx.arc(gx, 32, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx, spec.height - 32, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 2. Main White Card Surface with Soft Elevation
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 14;
  traceRoundedRect(ctx, spec.cardX, spec.cardY, spec.cardW, spec.cardH, spec.cardRadius);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  traceRoundedRect(ctx, spec.cardX, spec.cardY, spec.cardW, spec.cardH, spec.cardRadius);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  // 3. Top Brand Accent Header Bar (clipped to rounded card top)
  ctx.save();
  traceRoundedRect(ctx, spec.cardX, spec.cardY, spec.cardW, spec.cardH, spec.cardRadius);
  ctx.clip();
  ctx.fillStyle = spec.accentHex;
  ctx.fillRect(spec.cardX, spec.cardY, spec.cardW, 18);
  ctx.restore();

  // 4. Official Category Pill Badge
  ctx.save();
  ctx.font = "800 19px 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";
  const badgeMetrics = ctx.measureText(spec.badgeText);
  const badgeW = Math.min(spec.cardW - 160, Math.max(300, badgeMetrics.width + 64));
  const badgeH = 44;
  const badgeX = centerX - badgeW / 2;
  const badgeY = 122;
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

  // 5. Store Avatar / Monogram
  drawStoreAvatar(ctx, spec, logoImage);

  // 6. Store Title (up to 2 lines)
  ctx.save();
  ctx.fillStyle = '#0F172A';
  ctx.font = "800 46px 'Outfit', 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  spec.titleLines.forEach((line, idx) => {
    ctx.fillText(line, centerX, spec.titleStartY + idx * 56, spec.cardW - 140);
  });
  ctx.restore();

  // 7. Store Slogan (optional, up to 2 lines)
  if (spec.sloganLines.length > 0) {
    ctx.save();
    ctx.fillStyle = '#475569';
    ctx.font = "500 24px 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    spec.sloganLines.forEach((line, idx) => {
      ctx.fillText(line, centerX, spec.sloganStartY + idx * 34, spec.cardW - 160);
    });
    ctx.restore();
  }

  // 8. Framed QR Focal Stage + Viewfinder Corner Brackets
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.06)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 8;
  traceRoundedRect(ctx, spec.qrFrameX, spec.qrFrameY, spec.qrFrameSize, spec.qrFrameSize, 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  traceRoundedRect(ctx, spec.qrFrameX, spec.qrFrameY, spec.qrFrameSize, spec.qrFrameSize, 32);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  drawCornerBrackets(ctx, spec.qrFrameX, spec.qrFrameY, spec.qrFrameSize, spec.accentHex);

  // Crisp QR Matrix Rendering (keep crisp edges, high contrast quiet zone)
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qrImage, spec.qrImageX, spec.qrImageY, spec.qrImageSize, spec.qrImageSize);
  ctx.restore();

  // 9. Call-to-Action Instruction
  ctx.save();
  ctx.fillStyle = '#0F172A';
  ctx.font = "800 21px 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('ARAHKAN KAMERA UNTUK MEMBUKA ETALASE', centerX, spec.instructionY);
  ctx.restore();

  // 10. Canonical Store URL Pill
  ctx.save();
  ctx.font = `700 ${spec.urlFontSize}px 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif`;
  const urlMetrics = ctx.measureText(spec.displayUrl);
  const pillW = Math.min(spec.cardW - 120, Math.max(360, urlMetrics.width + 72));
  const pillX = centerX - pillW / 2;
  traceRoundedRect(ctx, pillX, spec.urlPillY, pillW, spec.urlPillH, 28);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#CBD5E1';
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.displayUrl, centerX, spec.urlPillY + spec.urlPillH / 2 + 1, pillW - 44);
  ctx.restore();

  // 11. Subtle Co-Branded Footer Rule
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(spec.cardX + 56, spec.footerDividerY);
  ctx.lineTo(spec.cardX + spec.cardW - 56, spec.footerDividerY);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.fillStyle = '#94A3B8';
  ctx.font = "700 17px 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.footerLeftText, spec.cardX + 56, spec.footerTextY);

  const rightX = spec.cardX + spec.cardW - 56;
  ctx.fillStyle = '#64748B';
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
