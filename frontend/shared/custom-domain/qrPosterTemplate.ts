import {
  FONT_PAIRING_MAP,
  PALETTE_MAP,
  normalizeStorefrontThemeConfig,
  resolveAccessibleAccent,
  type AccentOrnamentId,
  type CanvasBgId,
  type CanvasIntensityId,
  type PublicPaletteId,
  type SurfaceStyleId,
} from '../theme/storefrontThemeStudio.ts';
import {
  drawArtisticCardShell,
  drawArtisticDivider,
  drawArtisticTopStrip,
  drawArtisticUrlPillChrome,
  drawStorefrontCanvasBackdropPattern,
  isArtisticSurfaceStyle,
  resolveSurfaceCanvasRadii,
} from '../theme/canvasSurfaceCraft.ts';
import { resolveStorefrontBrandingPolicy } from '../branding/storefrontBrandingTier.ts';

export type VerifiedQrDomainMode =
  | 'custom_verified'
  | 'custom_active'
  | 'platform_default'
  | 'platform_fallback'
  | '';

export interface VerifiedQrDomainInfo {
  targetUrl: string;
  mode: VerifiedQrDomainMode;
  reason: string;
}

export interface BrandedQrPosterOptions {
  storeSlug?: string;
  storeTitle?: string;
  storeSlogan?: string;
  storeLogoUrl?: string;
  shareUrl?: string;
  accentColor?: string;
  platformLabel?: string;
  storeTheme?: string;
  themeConfig?: unknown;
  plan?: string;
  customDomain?: string | null;
  customDomainStatus?: string;
  skipDomainVerify?: boolean;
  onDomainResolved?: (info: VerifiedQrDomainInfo) => void;
}

export interface QrPosterLayoutSpec {
  width: number;
  height: number;
  cardX: number;
  cardY: number;
  cardW: number;
  cardH: number;
  cardRadius: number;
  qrFrameRadius: number;
  pillRadius: number;
  avatarRadiusRatio: number;
  surfaceStyle: SurfaceStyleId;
  canvasBgId: CanvasBgId;
  canvasIntensity: CanvasIntensityId;
  accentOrnament: AccentOrnamentId;
  paletteId: PublicPaletteId;
  isDark: boolean;
  canvasBg: string;
  cardBg: string;
  stageBg: string;
  borderColor: string;
  textPrimary: string;
  textSecondary: string;
  accentHex: string;
  onAccentHex: string;
  headerBandEndHex: string;
  eyebrowBg: string;
  eyebrowBorder: string;
  qrBracketColor: string;
  accentTintBg: string;
  accentTintBorder: string;
  headingFont: string;
  bodyFont: string;
  headerBandH: number;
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
export const DEFAULT_QR_POSTER_SUBTITLE = 'Jelajahi koleksi lengkap & informasi resmi kami';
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

function relativeLuminance(hex: string): number {
  const clean = sanitizeAccentHex(hex).slice(1);
  const channels = [0, 2, 4].map((offset) => {
    const v = parseInt(clean.slice(offset, offset + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatioHex(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function pickContrastOnAccent(hex: string): string {
  const lightRatio = contrastRatioHex('#FFFFFF', hex);
  const darkRatio = contrastRatioHex('#0F172A', hex);
  return darkRatio > lightRatio ? '#0F172A' : '#FFFFFF';
}

function mixHexColors(baseHex: string, targetHex: string, ratio: number): string {
  const a = sanitizeAccentHex(baseHex).slice(1);
  const b = sanitizeAccentHex(targetHex).slice(1);
  const t = Math.max(0, Math.min(1, ratio));
  const channels = [0, 2, 4].map((offset) => {
    const c1 = parseInt(a.slice(offset, offset + 2), 16);
    const c2 = parseInt(b.slice(offset, offset + 2), 16);
    return Math.round(c1 + (c2 - c1) * t)
      .toString(16)
      .padStart(2, '0');
  });
  return `#${channels.join('').toUpperCase()}`;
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
 * Computes geometry, theme palette, typography, and tier branding tokens for the 1200x1600 editorial QR poster PNG.
 */
export function buildQrPosterLayoutSpec(options: BrandedQrPosterOptions = {}): QrPosterLayoutSpec {
  const hasExplicitTheme = Boolean(options.storeTheme || options.themeConfig);
  const storeName =
    String(options.storeTitle || '').trim() || formatStoreFallbackName(options.storeSlug) || 'Katalog Digital';
  const displayUrl = formatShareDisplayHost(options.shareUrl, options.storeSlug);
  const platformLabel = String(options.platformLabel || '').trim() || 'Catavor';

  let isDark = false;
  let canvasBg = '#EEF2F6';
  let cardBg = '#FFFFFF';
  let stageBg = '#F8FAFC';
  let borderColor = '#E2E8F0';
  let textPrimary = '#0F172A';
  let textSecondary = '#475569';
  let accentHex = sanitizeAccentHex(options.accentColor);
  let onAccentHex = pickContrastOnAccent(accentHex);
  let headingFont = "'Outfit', 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";
  let bodyFont = "'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif";
  let cardRadius = 40;
  let qrFrameRadius = 28;
  let pillRadius = 999;
  let avatarRadiusRatio = 0.5;
  let surfaceStyle: SurfaceStyleId = 'default';
  let canvasBgId: CanvasBgId = 'ambient';
  let canvasIntensity: CanvasIntensityId = 'balanced';
  let accentOrnament: AccentOrnamentId = 'auto';
  let paletteId: PublicPaletteId = 'navy';

  if (hasExplicitTheme) {
    const config = normalizeStorefrontThemeConfig(options.themeConfig, options.storeTheme);
    const palette = PALETTE_MAP[config.palette] || PALETTE_MAP.navy;
    const accessible = config.accent_color
      ? resolveAccessibleAccent(config.accent_color, palette.id)
      : null;
    const fontPairing = FONT_PAIRING_MAP[config.font_pairing] || FONT_PAIRING_MAP.modern;

    surfaceStyle = config.surface_style;
    canvasBgId = config.canvas_bg;
    canvasIntensity = config.canvas_intensity || 'balanced';
    accentOrnament = config.accent_ornament || 'auto';
    paletteId = palette.id;
    isDark = palette.isDark;
    canvasBg = palette.bgDeep;
    cardBg = palette.bgCard;
    stageBg = palette.bgCardHover;
    borderColor = palette.borderLight;
    textPrimary = palette.textPrimary;
    textSecondary = palette.textSecondary;
    // Explicit storefront theme always takes precedence over ambient DOM accent overrides
    // (such as Merchant Admin's blue `--primary`) so downloaded posters match the store's true palette.
    accentHex = sanitizeAccentHex(accessible?.primary || palette.primary);
    onAccentHex = accessible?.onPrimary || palette.onPrimary || pickContrastOnAccent(accentHex);
    headingFont = fontPairing.headingFamily;
    bodyFont = fontPairing.bodyFamily;

    const radii = resolveSurfaceCanvasRadii(config.surface_style, 'poster');
    cardRadius = radii.cardRadius;
    qrFrameRadius = radii.frameRadius;
    pillRadius = radii.pillRadius;
    avatarRadiusRatio = radii.avatarRadiusRatio;
  }

  // Tier-aware footer attribution:
  // - Pro Business / verified active custom domain -> 100% white-label
  // - Pro Starter -> "Didukung Catavor"
  // - Free -> "Dibuat dengan Catavor"
  // - Unspecified plan (legacy caller) -> "Didukung oleh <platformLabel>"
  const isCustomDomainActive = Boolean(
    String(options.customDomain || '').trim() &&
      String(options.customDomainStatus || '').trim().toLowerCase() === 'active'
  );
  let footerRightText = `Didukung oleh ${platformLabel}`;
  if (options.plan || isCustomDomainActive) {
    const policy = resolveStorefrontBrandingPolicy({
      plan: options.plan,
      isCustomDomain: isCustomDomainActive,
    });
    if (!policy.showFooterPlatformAttribution) {
      footerRightText = 'Katalog Resmi';
    } else if (policy.tier === 'pro_starter') {
      footerRightText = `Didukung ${platformLabel}`;
    } else {
      footerRightText = `Dibuat dengan ${platformLabel}`;
    }
  }

  const titleLines = wrapTextByChars(storeName, 26, 2);
  // Always use a concise, domain-neutral single-line subtitle on downloaded QR posters
  // so long merchant descriptions never truncate awkwardly with "..." on printed cards.
  const sloganLines = [DEFAULT_QR_POSTER_SUBTITLE];

  const monogramMatch = storeName.match(/[a-zA-Z0-9]/);
  const monogram = (monogramMatch ? monogramMatch[0] : 'C').toUpperCase();

  const cardY = 64;
  const headerBandH = 172;
  const headerCenterY = cardY + headerBandH; // Avatar straddles the editorial header band cleanly (236)
  const titleStartY = 368;
  const titleBottomY = titleStartY + (Math.max(1, titleLines.length) - 1) * 56;
  const sloganStartY = titleBottomY + 46;
  const headerBottomY = sloganStartY;

  const qrFrameSize = 640;
  const qrFrameX = (CANVAS_W - qrFrameSize) / 2;
  const qrFrameY = Math.min(568, Math.max(508, headerBottomY + 68));
  const qrPadding = 54;
  const qrImageSize = qrFrameSize - qrPadding * 2;

  const instructionY = qrFrameY + qrFrameSize + 56;
  const urlPillY = instructionY + 28;
  const urlPillH = 66;

  let urlFontSize = 25;
  if (displayUrl.length > 46) {
    urlFontSize = 18;
  } else if (displayUrl.length > 36) {
    urlFontSize = 21;
  }

  // Derive high-contrast header band tonal depth & opposite-polarity eyebrow pill scrim so
  // `KATALOG DIGITAL RESMI` always stays >= 4.5:1 WCAG AA across all 7 palettes and custom accents.
  const usesLightOnAccent = relativeLuminance(onAccentHex) >= 0.5;
  const headerBandEndHex = usesLightOnAccent
    ? mixHexColors(accentHex, '#000000', 0.18)
    : mixHexColors(accentHex, '#FFFFFF', 0.14);
  const eyebrowBg = usesLightOnAccent ? 'rgba(0, 0, 0, 0.18)' : 'rgba(255, 255, 255, 0.24)';
  const eyebrowBorder = usesLightOnAccent
    ? 'rgba(255, 255, 255, 0.34)'
    : hexToRgba(onAccentHex, 0.28);

  // Corner brackets always sit on the pure #FFFFFF ISO QR quiet-zone plate;
  // for dark themes (where brand accents are luminous/pastel), calibrate to a crisp
  // same-hue light-surface tone (>= 4.5:1 on white) so brackets never fade out.
  const qrBracketColor =
    contrastRatioHex(accentHex, '#FFFFFF') >= 4.5
      ? accentHex
      : sanitizeAccentHex(resolveAccessibleAccent(accentHex, 'navy')?.primary || accentHex);

  return {
    width: CANVAS_W,
    height: CANVAS_H,
    cardX: 64,
    cardY,
    cardW: CANVAS_W - 128,
    cardH: CANVAS_H - 128,
    cardRadius,
    qrFrameRadius,
    pillRadius,
    avatarRadiusRatio,
    surfaceStyle,
    canvasBgId,
    canvasIntensity,
    accentOrnament,
    paletteId,
    isDark,
    canvasBg,
    cardBg,
    stageBg,
    borderColor,
    textPrimary,
    textSecondary,
    accentHex,
    onAccentHex,
    headerBandEndHex,
    eyebrowBg,
    eyebrowBorder,
    qrBracketColor,
    accentTintBg: hexToRgba(accentHex, isDark ? 0.18 : 0.10),
    accentTintBorder: hexToRgba(accentHex, isDark ? 0.42 : 0.28),
    headingFont,
    bodyFont,
    headerBandH,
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
    footerRightText,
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
  setLineDash?: (segments: number[]) => void;
  translate?: (x: number, y: number) => void;
  rotate?: (angle: number) => void;
  createLinearGradient?: (x0: number, y0: number, x1: number, y1: number) => CanvasGradient;
  createRadialGradient?: (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) => CanvasGradient;
}

function traceRoundedRect(
  ctx: QrPosterCanvas2DContext,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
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
  const inset = 22;
  const arm = 44;
  const left = x + inset;
  const top = y + inset;
  const right = x + size - inset;
  const bottom = y + size - inset;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 5.5;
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
  const size = 128;
  const half = size / 2;
  const x = cx - half;
  const y = cy - half;
  const r = size * spec.avatarRadiusRatio;

  // Elevated card-colored halo plate separating logo from header band
  ctx.save();
  ctx.shadowColor = spec.isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 8;
  traceRoundedRect(ctx, x - 7, y - 7, size + 14, size + 14, r + 6);
  ctx.fillStyle = spec.cardBg;
  ctx.fill();
  ctx.restore();

  traceRoundedRect(ctx, x - 7, y - 7, size + 14, size + 14, r + 6);
  ctx.lineWidth = isArtisticSurfaceStyle(spec.surfaceStyle) ? 3.5 : 2;
  ctx.strokeStyle = isArtisticSurfaceStyle(spec.surfaceStyle)
    ? hexToRgba(spec.textPrimary, spec.isDark ? 0.85 : 0.88)
    : spec.accentTintBorder;
  ctx.stroke();

  if (logoImage && (logoImage.width || 0) > 0 && (logoImage.height || 0) > 0) {
    ctx.save();
    traceRoundedRect(ctx, x, y, size, size, r);
    ctx.clip();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, y, size, size);

    const iw = logoImage.width || size;
    const ih = logoImage.height || size;
    const scale = Math.max(size / iw, size / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(logoImage, cx - dw / 2, cy - dh / 2, dw, dh);
    ctx.restore();
    return;
  }

  // Refined typographic monogram fallback
  ctx.save();
  traceRoundedRect(ctx, x, y, size, size, r);
  ctx.fillStyle = spec.accentHex;
  ctx.fill();
  ctx.fillStyle = spec.onAccentHex;
  ctx.font = `800 52px ${spec.headingFont}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.monogram, cx, cy + 3);
  ctx.restore();
}

/**
 * Renders the print-grade editorial QR poster onto a Canvas 2D context.
 */
export function drawQrPosterOnCanvas(
  ctx: QrPosterCanvas2DContext,
  spec: QrPosterLayoutSpec,
  qrImage: unknown,
  logoImage: { width?: number; height?: number } | null = null
): void {
  const centerX = spec.width / 2;

  // 1. Editorial Print Backdrop (theme, canvas_bg, & canvas_intensity synchronized)
  drawStorefrontCanvasBackdropPattern(ctx, spec.width, spec.height, {
    canvasBg: spec.canvasBgId,
    canvasIntensity: spec.canvasIntensity,
    bgDeep: spec.canvasBg,
    primary: spec.accentHex,
    textPrimary: spec.textPrimary,
    isDark: spec.isDark,
    hexToRgba,
  });

  // Fine architectural outer stationery frame
  ctx.save();
  traceRoundedRect(ctx, 28, 28, spec.width - 56, spec.height - 56, Math.max(12, spec.cardRadius + 10));
  if (spec.surfaceStyle === 'sketch') {
    ctx.setLineDash?.([12, 8]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = hexToRgba(spec.textPrimary, spec.isDark ? 0.36 : 0.32);
  } else if (spec.surfaceStyle === 'risograph') {
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = hexToRgba(spec.accentHex, spec.isDark ? 0.48 : 0.36);
  } else {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = hexToRgba(spec.accentHex, spec.isDark ? 0.28 : 0.18);
  }
  ctx.stroke();
  ctx.restore();

  // 2. Main Editorial Card Surface (full artistic parity for Crayon, Sketch, Risograph, Notebook Tab)
  const shellOpts = {
    surfaceStyle: spec.surfaceStyle,
    accentOrnament: spec.accentOrnament,
    paletteId: spec.paletteId,
    cardBg: spec.cardBg,
    borderColor: spec.borderColor,
    textPrimary: spec.textPrimary,
    primary: spec.accentHex,
    onPrimary: spec.onAccentHex,
    isDark: spec.isDark,
    hexToRgba,
    drawTopStrip: false,
  };
  drawArtisticCardShell(ctx, spec.cardX, spec.cardY, spec.cardW, spec.cardH, spec.cardRadius, shellOpts);

  // 3. Executive Top Editorial Header Band (clipped neatly to top of card)
  ctx.save();
  traceRoundedRect(ctx, spec.cardX, spec.cardY, spec.cardW, spec.cardH, spec.cardRadius);
  ctx.clip();

  if (typeof ctx.createLinearGradient === 'function') {
    const bandGrad = ctx.createLinearGradient(
      spec.cardX,
      spec.cardY,
      spec.cardX + spec.cardW,
      spec.cardY + spec.headerBandH
    );
    bandGrad.addColorStop(0, spec.accentHex);
    bandGrad.addColorStop(1, spec.headerBandEndHex);
    ctx.fillStyle = bandGrad;
  } else {
    ctx.fillStyle = spec.accentHex;
  }
  ctx.fillRect(spec.cardX, spec.cardY, spec.cardW, spec.headerBandH);

  // Understated architectural geometric arcs inside header band
  ctx.strokeStyle = hexToRgba(spec.onAccentHex, 0.14);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(spec.cardX + spec.cardW - 80, spec.cardY + 26, 170, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(spec.cardX + 90, spec.cardY + spec.headerBandH + 10, 140, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Signature top craft strip (honors auto surface match OR explicit merchant accent_ornament override)
  drawArtisticTopStrip(ctx, spec.cardX, spec.cardY, spec.cardW, spec.cardH, spec.cardRadius, {
    ...shellOpts,
    onPrimary: spec.onAccentHex,
    onSolidAccentHeader: true,
  });

  // 4. Official Eyebrow Pill inside Top Header Band (surface-coherent border & stamp tilt)
  ctx.save();
  ctx.font = `700 18px ${spec.bodyFont}`;
  const badgeMetrics = ctx.measureText(spec.badgeText);
  const badgeW = Math.min(spec.cardW - 180, Math.max(290, badgeMetrics.width + 64));
  const badgeH = 42;
  const badgeX = centerX - badgeW / 2;
  const badgeY = spec.cardY + 46;
  if (spec.surfaceStyle === 'risograph') {
    ctx.translate?.(centerX, badgeY + badgeH / 2);
    ctx.rotate?.(-0.022);
    ctx.translate?.(-centerX, -(badgeY + badgeH / 2));
  }
  traceRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, Math.min(21, spec.pillRadius));
  ctx.fillStyle = spec.eyebrowBg;
  ctx.fill();
  if (spec.surfaceStyle === 'sketch') {
    ctx.setLineDash?.([7, 5]);
    ctx.lineWidth = 1.8;
  } else if (spec.surfaceStyle === 'risograph' || spec.surfaceStyle === 'crayon') {
    ctx.lineWidth = 2;
  } else {
    ctx.lineWidth = 1.2;
  }
  ctx.strokeStyle = spec.eyebrowBorder;
  ctx.stroke();
  if (spec.surfaceStyle === 'risograph') {
    traceRoundedRect(ctx, badgeX + 4, badgeY + 4, badgeW - 8, badgeH - 8, 3);
    ctx.setLineDash?.([5, 4]);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = spec.eyebrowBorder;
    ctx.stroke();
  } else if (spec.surfaceStyle === 'notebook-tab') {
    ctx.fillStyle = spec.onAccentHex;
    ctx.fillRect(badgeX + 2, badgeY + 4, 5, badgeH - 8);
  }

  ctx.fillStyle = spec.onAccentHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.badgeText, centerX, badgeY + badgeH / 2 + 1);
  ctx.restore();

  // 5. Store Avatar / Monogram Crest straddling header band
  drawStoreAvatar(ctx, spec, logoImage);

  // 6. Store Title (up to 2 lines)
  ctx.save();
  ctx.fillStyle = spec.textPrimary;
  ctx.font = `800 48px ${spec.headingFont}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  spec.titleLines.forEach((line, idx) => {
    ctx.fillText(line, centerX, spec.titleStartY + idx * 56, spec.cardW - 140);
  });
  ctx.restore();

  // 7. Store Slogan (optional, up to 2 lines)
  if (spec.sloganLines.length > 0) {
    ctx.save();
    ctx.fillStyle = spec.textSecondary;
    ctx.font = `500 24px ${spec.bodyFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    spec.sloganLines.forEach((line, idx) => {
      ctx.fillText(line, centerX, spec.sloganStartY + idx * 34, spec.cardW - 160);
    });
    ctx.restore();
  }

  // Subtle centered architectural accent divider balanced between subtitle and QR stage
  const subtitleBaseline =
    spec.sloganLines.length > 0
      ? spec.sloganStartY + (spec.sloganLines.length - 1) * 34
      : spec.titleStartY + (Math.max(1, spec.titleLines.length) - 1) * 56;
  const pedestalPad = 18;
  const midRuleY = Math.round((subtitleBaseline + 12 + (spec.qrFrameY - pedestalPad)) / 2);
  drawArtisticDivider(ctx, spec.cardX + 120, spec.cardX + spec.cardW - 120, midRuleY, {
    surfaceStyle: spec.surfaceStyle,
    borderColor: spec.borderColor,
    textPrimary: spec.textPrimary,
    isDark: spec.isDark,
    hexToRgba,
  });
  ctx.save();
  traceRoundedRect(ctx, centerX - 38, midRuleY - 2.5, 76, 5, 3);
  ctx.fillStyle = spec.accentHex;
  ctx.fill();
  ctx.restore();

  // 8. Framed QR Focal Stage + High-Contrast Pure White Quiet Zone Plate
  ctx.save();
  traceRoundedRect(
    ctx,
    spec.qrFrameX - pedestalPad,
    spec.qrFrameY - pedestalPad,
    spec.qrFrameSize + pedestalPad * 2,
    spec.qrFrameSize + pedestalPad * 2,
    spec.qrFrameRadius + 8
  );
  ctx.fillStyle = spec.stageBg;
  ctx.fill();
  if (spec.surfaceStyle === 'sketch') {
    ctx.setLineDash?.([10, 6]);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = hexToRgba(spec.textPrimary, spec.isDark ? 0.65 : 0.72);
  } else if (isArtisticSurfaceStyle(spec.surfaceStyle)) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = hexToRgba(spec.textPrimary, spec.isDark ? 0.72 : 0.78);
  } else {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = spec.borderColor;
  }
  ctx.stroke();
  ctx.restore();

  // Pure white ISO-compliant quiet-zone plate (always #FFFFFF for instant scan even on Dark themes)
  ctx.save();
  ctx.shadowColor = spec.isDark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(15, 23, 42, 0.08)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 8;
  traceRoundedRect(ctx, spec.qrFrameX, spec.qrFrameY, spec.qrFrameSize, spec.qrFrameSize, spec.qrFrameRadius);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  traceRoundedRect(ctx, spec.qrFrameX, spec.qrFrameY, spec.qrFrameSize, spec.qrFrameSize, spec.qrFrameRadius);
  ctx.lineWidth = 2;
  ctx.strokeStyle = spec.accentTintBorder;
  ctx.stroke();

  drawCornerBrackets(ctx, spec.qrFrameX, spec.qrFrameY, spec.qrFrameSize, spec.qrBracketColor);

  // Crisp QR Matrix Rendering (keep sharp module edges, generous quiet zone)
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qrImage, spec.qrImageX, spec.qrImageY, spec.qrImageSize, spec.qrImageSize);
  ctx.restore();

  // 9. Call-to-Action Instruction
  ctx.save();
  ctx.fillStyle = spec.textSecondary;
  ctx.font = `700 20px ${spec.bodyFont}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('ARAHKAN KAMERA UNTUK MEMBUKA ETALASE', centerX, spec.instructionY);
  ctx.restore();

  // 10. High-Contrast Canonical Store URL Pill (brand accent solid fill + artistic surface craft)
  ctx.save();
  ctx.font = `700 ${spec.urlFontSize}px ${spec.bodyFont}`;
  const urlMetrics = ctx.measureText(spec.displayUrl);
  const pillW = Math.min(spec.cardW - 120, Math.max(400, urlMetrics.width + 88));
  const pillX = centerX - pillW / 2;
  drawArtisticUrlPillChrome(ctx, pillX, spec.urlPillY, pillW, spec.urlPillH, Math.min(33, spec.pillRadius), {
    surfaceStyle: spec.surfaceStyle,
    primary: spec.accentHex,
    onPrimary: spec.onAccentHex,
    textPrimary: spec.textPrimary,
    isDark: spec.isDark,
    hexToRgba,
  });
  ctx.restore();

  ctx.save();
  ctx.font = `700 ${spec.urlFontSize}px ${spec.bodyFont}`;
  ctx.fillStyle = spec.onAccentHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.displayUrl, centerX, spec.urlPillY + spec.urlPillH / 2 + 1, pillW - 52);
  ctx.restore();

  // 11. Clean Tier-Aware Footer Rule
  drawArtisticDivider(ctx, spec.cardX + 56, spec.cardX + spec.cardW - 56, spec.footerDividerY, {
    surfaceStyle: spec.surfaceStyle,
    borderColor: spec.borderColor,
    textPrimary: spec.textPrimary,
    isDark: spec.isDark,
    hexToRgba,
  });
  ctx.save();

  ctx.fillStyle = spec.textSecondary;
  ctx.font = `700 17px ${spec.bodyFont}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.footerLeftText, spec.cardX + 56, spec.footerTextY);

  const rightX = spec.cardX + spec.cardW - 56;
  ctx.fillStyle = spec.textPrimary;
  ctx.font = `700 18px ${spec.bodyFont}`;
  ctx.textAlign = 'right';
  const rightMetrics = ctx.measureText(spec.footerRightText);
  ctx.fillText(spec.footerRightText, rightX, spec.footerTextY);

  ctx.beginPath();
  ctx.arc(rightX - rightMetrics.width - 14, spec.footerTextY, 5, 0, Math.PI * 2);
  ctx.fillStyle = spec.accentHex;
  ctx.fill();
  ctx.restore();
}
