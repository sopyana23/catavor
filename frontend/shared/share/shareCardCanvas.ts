import {
  FONT_PAIRING_MAP,
  PALETTE_MAP,
  ensureFontPairingLoaded,
  normalizeStoreCoverPosition,
  normalizeStorefrontThemeConfig,
  resolveAccessibleAccent,
  resolveEffectiveTopOrnament,
  type StorefrontThemeConfig,
} from '../theme/storefrontThemeStudio.ts';
import {
  drawArtisticBadgeChrome,
  drawArtisticCardShell,
  drawArtisticDivider,
  drawArtisticTopStrip,
  drawArtisticUrlPillChrome,
  drawStorefrontCanvasBackdropPattern,
  isArtisticSurfaceStyle,
  resolveSurfaceCanvasRadii,
} from '../theme/canvasSurfaceCraft.ts';
import {
  DEFAULT_QR_POSTER_SUBTITLE,
  hexToRgba,
  normalizeQrDownloadFilename,
  wrapTextByChars,
  type VerifiedQrDomainMode,
} from '../custom-domain/qrPosterTemplate.ts';
import {
  buildSocialShareBundle,
  resolvePrimaryItemImage,
  type ShareStoreContext,
  type ShareTarget,
} from './shareMessageTemplates.ts';

async function copyUrlSilently(url: string): Promise<boolean> {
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

function buildInternalStoreQrUrl(
  storeSlug: string,
  opts?: { itemId?: string | number; verifyDomain?: boolean },
): string {
  const cleanSlug = String(storeSlug || '').trim().toLowerCase();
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

interface LoadedStoreQrResult {
  img: HTMLImageElement | null;
  targetUrl: string;
  domainMode: VerifiedQrDomainMode;
  domainReason: string;
}

function normalizeQrDomainMode(raw?: string | null): VerifiedQrDomainMode {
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

export const STORY_CARD_WIDTH = 1080;
export const STORY_CARD_HEIGHT = 1920;

export function resolveStoreStorySubtitle(): string {
  return DEFAULT_QR_POSTER_SUBTITLE;
}

export interface ResolvedShareCardTheme {
  config: StorefrontThemeConfig;
  isDark: boolean;
  bgDeep: string;
  bgCard: string;
  bgSubtle: string;
  textPrimary: string;
  textSecondary: string;
  borderColor: string;
  primary: string;
  onPrimary: string;
  badgeText: string;
  accentTintBg: string;
  accentTintBorder: string;
  headingFont: string;
  bodyFont: string;
  cardRadius: number;
  mediaRadius: number;
  pillRadius: number;
  avatarRadiusRatio: number;
}

export function resolveShareCardTheme(
  storeTheme?: string | null,
  themeConfig?: unknown,
): ResolvedShareCardTheme {
  const config = normalizeStorefrontThemeConfig(themeConfig, storeTheme);
  const palette = PALETTE_MAP[config.palette] || PALETTE_MAP.navy;
  const accessible = config.accent_color
    ? resolveAccessibleAccent(config.accent_color, palette.id)
    : null;
  const primary = accessible?.primary || palette.primary;
  const onPrimary = accessible?.onPrimary || palette.onPrimary;
  // Derive high-contrast tonal badge text so tinted badge pills stay >= 4.5:1 WCAG AA
  // across every light/dark palette (including navy #2563eb over soft tint).
  const tonalRamp = accessible || resolveAccessibleAccent(primary, palette.id);
  const badgeText = tonalRamp?.primaryStrong || primary;
  const fontPairing = FONT_PAIRING_MAP[config.font_pairing] || FONT_PAIRING_MAP.modern;

  const radii = resolveSurfaceCanvasRadii(config.surface_style, 'story');

  return {
    config,
    isDark: palette.isDark,
    bgDeep: palette.bgDeep,
    bgCard: palette.bgCard,
    bgSubtle: palette.bgCardHover,
    textPrimary: palette.textPrimary,
    textSecondary: palette.textSecondary,
    borderColor: palette.borderLight,
    primary,
    onPrimary,
    badgeText,
    accentTintBg: hexToRgba(primary, palette.isDark ? 0.16 : 0.08),
    accentTintBorder: hexToRgba(primary, palette.isDark ? 0.38 : 0.26),
    headingFont: fontPairing.headingFamily,
    bodyFont: fontPairing.bodyFamily,
    cardRadius: radii.cardRadius,
    mediaRadius: radii.frameRadius,
    pillRadius: radii.pillRadius,
    avatarRadiusRatio: radii.avatarRadiusRatio,
  };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  verticalAlign: 'top' | 'center' | 'bottom' = 'center',
): void {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const targetRatio = w / h;
  const imgRatio = iw / ih;
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;

  if (imgRatio > targetRatio) {
    sw = ih * targetRatio;
    sx = (iw - sw) / 2;
  } else {
    sh = iw / targetRatio;
    if (verticalAlign === 'top') {
      sy = 0;
    } else if (verticalAlign === 'bottom') {
      sy = ih - sh;
    } else {
      sy = (ih - sh) / 2;
    }
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

async function loadImageSafe(src?: string | null, timeoutMs = 3200): Promise<HTMLImageElement | null> {
  const trimmed = String(src || '').trim();
  if (!trimmed || typeof Image === 'undefined') return null;

  return new Promise<HTMLImageElement | null>((resolve) => {
    let settled = false;
    const finish = (res: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(res);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = trimmed;
  });
}

async function loadStoreQrImageSafe(
  storeSlug: string,
  opts?: { itemId?: string | number; verifyDomain?: boolean },
): Promise<LoadedStoreQrResult> {
  const qrUrl = buildInternalStoreQrUrl(storeSlug, opts);
  const empty: LoadedStoreQrResult = { img: null, targetUrl: '', domainMode: '', domainReason: '' };
  if (!qrUrl || typeof fetch === 'undefined') return empty;
  try {
    const res = await fetch(qrUrl, {
      headers: { Accept: 'image/svg+xml' },
      cache: opts?.verifyDomain ? 'no-store' : 'default',
    });
    if (!res.ok) return empty;
    const targetUrl = String(res.headers.get('X-QR-Target-URL') || '').trim();
    const domainMode = normalizeQrDomainMode(res.headers.get('X-QR-Domain-Mode'));
    const domainReason = String(res.headers.get('X-QR-Domain-Reason') || '').trim();
    let svgText = await res.text();
    const tagMatch = svgText.match(/<svg\b[^>]*>/i);
    if (tagMatch && !(/\bwidth\s*=/i.test(tagMatch[0]) && /\bheight\s*=/i.test(tagMatch[0]))) {
      const patched = tagMatch[0].replace(/<svg\b/i, '<svg width="512" height="512"');
      svgText = svgText.replace(tagMatch[0], patched);
    }
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    try {
      const img = await loadImageSafe(blobUrl, 2500);
      return { img, targetUrl, domainMode, domainReason };
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  } catch {
    return empty;
  }
}

function drawBackdrop(ctx: CanvasRenderingContext2D, theme: ResolvedShareCardTheme): void {
  const W = STORY_CARD_WIDTH;
  const H = STORY_CARD_HEIGHT;
  drawStorefrontCanvasBackdropPattern(ctx, W, H, {
    canvasBg: theme.config.canvas_bg,
    canvasIntensity: theme.config.canvas_intensity,
    bgDeep: theme.bgDeep,
    primary: theme.primary,
    textPrimary: theme.textPrimary,
    isDark: theme.isDark,
    hexToRgba,
  });
}

function drawAvatarBadge(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  monogram: string,
  cx: number,
  cy: number,
  size: number,
  theme: ResolvedShareCardTheme,
  radiusRatio = 0.5,
): void {
  const x = cx - size / 2;
  const y = cy - size / 2;
  const r = size * radiusRatio;

  ctx.save();
  ctx.shadowColor = theme.isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  drawRoundedRectPath(ctx, x, y, size, size, r);
  ctx.fillStyle = theme.bgCard;
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, x, y, size, size, r);
  ctx.clip();
  if (logoImg) {
    drawImageCover(ctx, logoImg, x, y, size, size, 'center');
  } else {
    ctx.fillStyle = theme.accentTintBg;
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = theme.badgeText;
    ctx.font = `800 ${Math.round(size * 0.42)}px ${theme.headingFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(monogram, cx, cy + 2);
  }
  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, x, y, size, size, r);
  if (isArtisticSurfaceStyle(theme.config.surface_style)) {
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = hexToRgba(theme.textPrimary, theme.isDark ? 0.86 : 0.9);
  } else {
    ctx.lineWidth = 4;
    ctx.strokeStyle = theme.bgCard;
  }
  ctx.stroke();
  ctx.restore();
}

export interface RenderedStoryCard {
  canvas: HTMLCanvasElement;
  dataUrl: string;
  blob: Blob | null;
  filename: string;
  verifiedTargetUrl: string;
  domainMode: VerifiedQrDomainMode;
  domainReason: string;
}

export async function renderShareStoryCard(
  store: ShareStoreContext,
  target: ShareTarget,
  opts?: { verifyDomain?: boolean },
): Promise<RenderedStoryCard> {
  const theme = resolveShareCardTheme(store.storeTheme, store.themeConfig);
  ensureFontPairingLoaded(theme.config.font_pairing);
  if (typeof document !== 'undefined' && 'fonts' in document && document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready.then(() => undefined).catch(() => undefined),
      new Promise<void>((r) => setTimeout(r, 450)),
    ]);
  }
  const coverAlign = normalizeStoreCoverPosition(store.storeCoverPosition);

  const [logoImg, coverImg, itemImg, qrResult] = await Promise.all([
    loadImageSafe(store.storeLogoUrl),
    target.kind === 'store' ? loadImageSafe(store.storeCoverUrl) : Promise.resolve(null),
    target.kind === 'item' ? loadImageSafe(resolvePrimaryItemImage(target.item)) : Promise.resolve(null),
    loadStoreQrImageSafe(store.storeSlug, {
      itemId: target.kind === 'item' ? target.item?.id : undefined,
      verifyDomain: opts?.verifyDomain,
    }),
  ]);

  const qrImg = qrResult.img;
  const effectiveStore: ShareStoreContext = {
    ...store,
    ...(qrResult.targetUrl ? { verifiedCanonicalUrl: qrResult.targetUrl } : {}),
    ...(qrResult.domainMode === 'platform_fallback' || qrResult.domainMode === 'platform_default'
      ? { customDomain: null, customDomainStatus: 'none' }
      : {}),
  };
  const bundle = buildSocialShareBundle(effectiveStore, target);
  const monogram = (bundle.storeTitle.charAt(0) || 'C').toUpperCase();

  const canvas = document.createElement('canvas');
  canvas.width = STORY_CARD_WIDTH;
  canvas.height = STORY_CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.imageSmoothingEnabled = true;

  drawBackdrop(ctx, theme);

  const cardX = 44;
  const cardY = 64;
  const cardW = STORY_CARD_WIDTH - cardX * 2; // 992
  const cardH = STORY_CARD_HEIGHT - cardY * 2; // 1792

  // Main Card Shell (synchronized with all 9 modular surface styles & custom top ornament)
  const shellOpts = {
    surfaceStyle: theme.config.surface_style,
    accentOrnament: theme.config.accent_ornament,
    paletteId: theme.config.palette,
    cardBg: theme.bgCard,
    borderColor: theme.borderColor,
    textPrimary: theme.textPrimary,
    primary: theme.primary,
    onPrimary: theme.onPrimary,
    isDark: theme.isDark,
    hexToRgba,
    drawTopStrip: target.kind === 'item',
  };
  drawArtisticCardShell(ctx, cardX, cardY, cardW, cardH, theme.cardRadius, shellOpts);

  const innerX = cardX + 48;
  const innerW = cardW - 96; // 896
  const centerX = STORY_CARD_WIDTH / 2;

  if (target.kind === 'store') {
    // =========================================================================
    // STORY TEMPLATE A: PROFIL KATALOG (9:16)
    // =========================================================================
    const coverH = 440;
    ctx.save();
    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, theme.cardRadius);
    ctx.clip();

    if (coverImg) {
      drawImageCover(ctx, coverImg, cardX, cardY, cardW, coverH, coverAlign);
      const scrim = ctx.createLinearGradient(0, cardY + coverH * 0.45, 0, cardY + coverH);
      scrim.addColorStop(0, 'rgba(0, 0, 0, 0)');
      scrim.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
      ctx.fillStyle = scrim;
      ctx.fillRect(cardX, cardY, cardW, coverH);
    } else {
      const heroGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + coverH);
      heroGrad.addColorStop(0, hexToRgba(theme.primary, theme.isDark ? 0.3 : 0.16));
      heroGrad.addColorStop(1, hexToRgba(theme.primary, theme.isDark ? 0.1 : 0.05));
      ctx.fillStyle = heroGrad;
      ctx.fillRect(cardX, cardY, cardW, coverH);

      // Clean architectural lines inside fallback banner
      ctx.strokeStyle = hexToRgba(theme.primary, theme.isDark ? 0.22 : 0.14);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cardX + cardW * 0.85, cardY + coverH * 0.25, 196, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    drawArtisticTopStrip(ctx, cardX, cardY, cardW, cardH, theme.cardRadius, shellOpts);

    // Overlapping Store Avatar
    const avatarSize = 180;
    const avatarCy = cardY + coverH;
    drawAvatarBadge(ctx, logoImg, monogram, centerX, avatarCy, avatarSize, theme, theme.avatarRadiusRatio);

    // Badge Pill (surface-aware: stamp, notebook-tab, sketch, crayon, or clean pill)
    const badgeY = avatarCy + avatarSize / 2 + 34;
    const badgeText = 'PROFIL KATALOG RESMI';
    ctx.font = `800 23px ${theme.bodyFont}`;
    const badgeW = Math.min(innerW, ctx.measureText(badgeText).width + 68);
    const badgeX = centerX - badgeW / 2;
    ctx.save();
    if (theme.config.surface_style === 'risograph') {
      ctx.translate(centerX, badgeY + 26);
      ctx.rotate(-0.025);
      ctx.translate(-centerX, -(badgeY + 26));
    }
    drawArtisticBadgeChrome(ctx, badgeX, badgeY, badgeW, 52, theme.pillRadius, {
      surfaceStyle: theme.config.surface_style,
      textPrimary: theme.textPrimary,
      primary: theme.primary,
      onPrimary: theme.onPrimary,
      bgCard: theme.bgCard,
      badgeText: theme.badgeText,
      accentTintBg: theme.accentTintBg,
      accentTintBorder: theme.accentTintBorder,
      isDark: theme.isDark,
      hexToRgba,
    });
    ctx.fillStyle = theme.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, centerX + (theme.config.surface_style === 'notebook-tab' ? 4 : 0), badgeY + 27);
    ctx.restore();

    // Store Title
    const titleLines = wrapTextByChars(bundle.storeTitle, 22, 2);
    ctx.fillStyle = theme.textPrimary;
    ctx.font = `800 66px ${theme.headingFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let cursorY = badgeY + 78;
    for (const line of titleLines) {
      ctx.fillText(line, centerX, cursorY, innerW);
      cursorY += 76;
    }

    // Neutral single-line subtitle (consistent with downloaded HD QR poster, never truncates)
    const neutralSubtitle = resolveStoreStorySubtitle();
    ctx.fillStyle = theme.textSecondary;
    ctx.font = `500 32px ${theme.bodyFont}`;
    cursorY += 10;
    ctx.fillText(neutralSubtitle, centerX, cursorY, innerW);
    cursorY += 46;

    // Surface-matched Divider
    const dividerY = Math.max(cursorY + 42, cardY + 840);
    drawArtisticDivider(ctx, innerX, innerX + innerW, dividerY, {
      surfaceStyle: theme.config.surface_style,
      borderColor: theme.borderColor,
      textPrimary: theme.textPrimary,
      isDark: theme.isDark,
      hexToRgba,
    });

    // QR Code Frame (prominent & crisp for instant scanning and legible preview)
    const qrFrameSize = 460;
    const qrFrameX = centerX - qrFrameSize / 2;
    const qrFrameY = dividerY + 46;
    if (isArtisticSurfaceStyle(theme.config.surface_style)) {
      ctx.save();
      drawRoundedRectPath(ctx, qrFrameX + 8, qrFrameY + 8, qrFrameSize, qrFrameSize, theme.mediaRadius);
      ctx.fillStyle =
        theme.config.surface_style === 'risograph' || theme.config.surface_style === 'crayon'
          ? hexToRgba(theme.primary, 0.72)
          : hexToRgba(theme.textPrimary, theme.isDark ? 0.36 : 0.42);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    if (!isArtisticSurfaceStyle(theme.config.surface_style)) {
      ctx.shadowColor = theme.isDark ? 'rgba(0, 0, 0, 0.42)' : 'rgba(15, 23, 42, 0.09)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
    }
    drawRoundedRectPath(ctx, qrFrameX, qrFrameY, qrFrameSize, qrFrameSize, theme.mediaRadius);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
    drawRoundedRectPath(ctx, qrFrameX, qrFrameY, qrFrameSize, qrFrameSize, theme.mediaRadius);
    ctx.lineWidth = isArtisticSurfaceStyle(theme.config.surface_style) ? 3.5 : 2;
    ctx.strokeStyle = isArtisticSurfaceStyle(theme.config.surface_style)
      ? hexToRgba(theme.textPrimary, theme.isDark ? 0.85 : 0.88)
      : theme.accentTintBorder;
    ctx.stroke();

    if (qrImg) {
      const qrPad = 32;
      ctx.drawImage(qrImg, qrFrameX + qrPad, qrFrameY + qrPad, qrFrameSize - qrPad * 2, qrFrameSize - qrPad * 2);
    } else {
      ctx.fillStyle = '#334155';
      ctx.font = `700 26px ${theme.bodyFont}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Buka tautan katalog di bawah', centerX, qrFrameY + qrFrameSize / 2);
    }

    // Instruction + URL Pill
    const instrY = qrFrameY + qrFrameSize + 40;
    ctx.fillStyle = theme.textSecondary;
    ctx.font = `600 29px ${theme.bodyFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('Pindai kode QR atau kunjungi tautan katalog', centerX, instrY, innerW);

    const pillY = instrY + 56;
    const pillH = 84;
    const displayUrl = bundle.displayHost.length > 34
      ? `${bundle.displayHost.slice(0, 31)}...`
      : bundle.displayHost;
    drawArtisticUrlPillChrome(ctx, innerX, pillY, innerW, pillH, theme.pillRadius, {
      surfaceStyle: theme.config.surface_style,
      primary: theme.primary,
      onPrimary: theme.onPrimary,
      textPrimary: theme.textPrimary,
      isDark: theme.isDark,
      hexToRgba,
    });
    ctx.fillStyle = theme.onPrimary;
    ctx.font = `700 34px ${theme.bodyFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(displayUrl, centerX, pillY + pillH / 2 + 1, innerW - 48);
  } else {
    // =========================================================================
    // STORY TEMPLATE B: DETAIL ITEM (9:16)
    // =========================================================================
    const hasTopOrnament =
      resolveEffectiveTopOrnament(theme.config.surface_style, theme.config.accent_ornament) !== 'none';
    const topBarY = cardY + (hasTopOrnament ? 54 : 44);
    const miniLogoSize = 74;
    drawAvatarBadge(
      ctx,
      logoImg,
      monogram,
      innerX + miniLogoSize / 2,
      topBarY + miniLogoSize / 2,
      miniLogoSize,
      theme,
      theme.avatarRadiusRatio,
    );

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = theme.textPrimary;
    ctx.font = `800 33px ${theme.headingFont}`;
    ctx.fillText(
      bundle.storeTitle.length > 26 ? `${bundle.storeTitle.slice(0, 23)}...` : bundle.storeTitle,
      innerX + miniLogoSize + 22,
      topBarY + 4,
    );

    ctx.fillStyle = theme.textSecondary;
    ctx.font = `600 24px ${theme.bodyFont}`;
    const shortHost = bundle.displayHost.split('?')[0];
    ctx.fillText(
      shortHost.length > 34 ? `${shortHost.slice(0, 31)}...` : shortHost,
      innerX + miniLogoSize + 22,
      topBarY + 42,
    );

    // Product Hero Square Showcase (896x836)
    const mediaX = innerX;
    const mediaY = topBarY + miniLogoSize + 36;
    const mediaW = innerW;
    const mediaH = 836;

    ctx.save();
    drawRoundedRectPath(ctx, mediaX, mediaY, mediaW, mediaH, theme.mediaRadius);
    ctx.clip();
    ctx.fillStyle = theme.bgSubtle;
    ctx.fillRect(mediaX, mediaY, mediaW, mediaH);
    if (itemImg) {
      drawImageCover(ctx, itemImg, mediaX, mediaY, mediaW, mediaH, 'center');
    } else {
      ctx.fillStyle = theme.accentTintBg;
      ctx.fillRect(mediaX, mediaY, mediaW, mediaH);
      ctx.fillStyle = theme.primary;
      ctx.font = `800 104px ${theme.headingFont}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((bundle.title.charAt(0) || 'I').toUpperCase(), mediaX + mediaW / 2, mediaY + mediaH / 2);
    }
    ctx.restore();

    ctx.save();
    drawRoundedRectPath(ctx, mediaX, mediaY, mediaW, mediaH, theme.mediaRadius);
    ctx.lineWidth = isArtisticSurfaceStyle(theme.config.surface_style) ? 3.5 : 2;
    ctx.strokeStyle = isArtisticSurfaceStyle(theme.config.surface_style)
      ? hexToRgba(theme.textPrimary, theme.isDark ? 0.82 : 0.86)
      : theme.borderColor;
    ctx.stroke();
    ctx.restore();

    // Category Badge Pill (stamp / notebook-tab / sketch / crayon aware)
    const badgeY = mediaY + mediaH + 34;
    const badgeText = bundle.badgeLabel.toUpperCase();
    ctx.font = `800 22px ${theme.bodyFont}`;
    const badgeW = Math.min(innerW, ctx.measureText(badgeText).width + 58);
    drawArtisticBadgeChrome(ctx, innerX, badgeY, badgeW, 48, theme.pillRadius, {
      surfaceStyle: theme.config.surface_style,
      textPrimary: theme.textPrimary,
      primary: theme.primary,
      onPrimary: theme.onPrimary,
      bgCard: theme.bgCard,
      badgeText: theme.badgeText,
      accentTintBg: theme.accentTintBg,
      accentTintBorder: theme.accentTintBorder,
      isDark: theme.isDark,
      hexToRgba,
    });
    ctx.fillStyle = theme.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      badgeText,
      innerX + badgeW / 2 + (theme.config.surface_style === 'notebook-tab' ? 4 : 0),
      badgeY + 25,
    );

    // Item Title
    const titleLines = wrapTextByChars(bundle.title, 26, 2);
    ctx.fillStyle = theme.textPrimary;
    ctx.font = `800 54px ${theme.headingFont}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    let cursorY = badgeY + 66;
    for (const line of titleLines) {
      ctx.fillText(line, innerX, cursorY, innerW);
      cursorY += 62;
    }

    // Prominent Price
    cursorY += 8;
    ctx.fillStyle = theme.primary;
    ctx.font = `800 56px ${theme.bodyFont}`;
    ctx.fillText(bundle.priceLabel, innerX, cursorY);
    cursorY += 72;

    // Brief Description Excerpt
    const rawDesc = String(target.item?.description || '').replace(/\s+/g, ' ').trim();
    if (rawDesc) {
      const descLines = wrapTextByChars(rawDesc, 44, 2);
      ctx.fillStyle = theme.textSecondary;
      ctx.font = `500 27px ${theme.bodyFont}`;
      for (const line of descLines) {
        ctx.fillText(line, innerX, cursorY, innerW);
        cursorY += 38;
      }
    }

    // Bottom CTA & Mini QR Bar
    const footerBoxH = 178;
    const footerBoxY = cardY + cardH - 122 - footerBoxH;
    drawRoundedRectPath(ctx, innerX, footerBoxY, innerW, footerBoxH, theme.mediaRadius);
    ctx.fillStyle = theme.bgSubtle;
    ctx.fill();
    ctx.lineWidth = isArtisticSurfaceStyle(theme.config.surface_style) ? 2.5 : 1.5;
    if (theme.config.surface_style === 'sketch') {
      ctx.save();
      ctx.setLineDash([10, 6]);
      ctx.strokeStyle = hexToRgba(theme.textPrimary, theme.isDark ? 0.65 : 0.72);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.strokeStyle = isArtisticSurfaceStyle(theme.config.surface_style)
        ? hexToRgba(theme.textPrimary, theme.isDark ? 0.65 : 0.75)
        : theme.borderColor;
      ctx.stroke();
    }

    const qrBoxSize = 142;
    const qrBoxX = innerX + innerW - qrBoxSize - 18;
    const qrBoxY = footerBoxY + (footerBoxH - qrBoxSize) / 2;
    if (qrImg) {
      drawRoundedRectPath(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, Math.min(14, theme.mediaRadius));
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.drawImage(qrImg, qrBoxX + 10, qrBoxY + 10, qrBoxSize - 20, qrBoxSize - 20);
    }

    const ctaTextMaxW = qrImg ? innerW - qrBoxSize - 64 : innerW - 48;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = theme.textPrimary;
    ctx.font = `700 29px ${theme.headingFont}`;
    ctx.fillText('Lihat detail & pesan sekarang', innerX + 26, footerBoxY + 34, ctaTextMaxW);

    ctx.fillStyle = theme.primary;
    ctx.font = `700 26px ${theme.bodyFont}`;
    const displayShort = bundle.displayHost.length > 34
      ? `${bundle.displayHost.slice(0, 31)}...`
      : bundle.displayHost;
    ctx.fillText(displayShort, innerX + 26, footerBoxY + 80, ctaTextMaxW);

    ctx.fillStyle = theme.textSecondary;
    ctx.font = `500 22px ${theme.bodyFont}`;
    ctx.fillText('Buka tautan atau pindai kode QR katalog', innerX + 26, footerBoxY + 122, ctaTextMaxW);
  }

  // Tier-aware Bottom Footer Line inside Card
  const footerDividerY = cardY + cardH - 96;
  drawArtisticDivider(ctx, innerX, innerX + innerW, footerDividerY, {
    surfaceStyle: theme.config.surface_style,
    borderColor: theme.borderColor,
    textPrimary: theme.textPrimary,
    isDark: theme.isDark,
    hexToRgba,
  });

  ctx.fillStyle = theme.textSecondary;
  ctx.font = `600 26px ${theme.bodyFont}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(bundle.attribution.cardFooterLeft, innerX, footerDividerY + 48);
  ctx.textAlign = 'right';
  ctx.fillText(bundle.attribution.cardFooterRight, innerX + innerW, footerDividerY + 48);

  const baseSlug = normalizeQrDownloadFilename(store.storeSlug).replace(/^qrcode-/, '');
  const filename =
    target.kind === 'item'
      ? `story-${baseSlug}-item-${String(target.item?.id ?? 'produk')}.png`
      : `story-${baseSlug}.png`;

  const blob = await new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), 'image/png');
    } catch {
      resolve(null);
    }
  });
  const dataUrl = canvas.toDataURL('image/png');

  return {
    canvas,
    dataUrl,
    blob,
    filename,
    verifiedTargetUrl: qrResult.targetUrl || bundle.canonicalUrl,
    domainMode: qrResult.domainMode,
    domainReason: qrResult.domainReason,
  };
}

function triggerDownloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadStoryCardPng(
  store: ShareStoreContext,
  target: ShareTarget,
): Promise<{
  filename: string;
  verifiedTargetUrl: string;
  domainMode: VerifiedQrDomainMode;
  domainReason: string;
}> {
  const rendered = await renderShareStoryCard(store, target, { verifyDomain: true });
  if (rendered.blob) {
    triggerDownloadBlob(rendered.blob, rendered.filename);
  } else {
    const a = document.createElement('a');
    a.href = rendered.dataUrl;
    a.download = rendered.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
  return {
    filename: rendered.filename,
    verifiedTargetUrl: rendered.verifiedTargetUrl,
    domainMode: rendered.domainMode,
    domainReason: rendered.domainReason,
  };
}

export async function shareStoryCardToSocial(
  store: ShareStoreContext,
  target: ShareTarget,
): Promise<{
  mode: 'native-file' | 'downloaded' | 'cancelled';
  urlCopied: boolean;
  filename: string;
  verifiedTargetUrl: string;
  domainMode: VerifiedQrDomainMode;
  domainReason: string;
}> {
  const rendered = await renderShareStoryCard(store, target, { verifyDomain: true });
  const effectiveStore: ShareStoreContext = {
    ...store,
    ...(rendered.verifiedTargetUrl ? { verifiedCanonicalUrl: rendered.verifiedTargetUrl } : {}),
    ...(rendered.domainMode === 'platform_fallback' || rendered.domainMode === 'platform_default'
      ? { customDomain: null, customDomainStatus: 'none' }
      : {}),
  };
  const bundle = buildSocialShareBundle(effectiveStore, target);
  const urlCopied = await copyUrlSilently(bundle.canonicalUrl);

  if (
    rendered.blob &&
    typeof navigator !== 'undefined' &&
    typeof File !== 'undefined' &&
    typeof navigator.share === 'function'
  ) {
    const file = new File([rendered.blob], rendered.filename, { type: 'image/png' });
    const canShareFiles =
      typeof navigator.canShare === 'function'
        ? navigator.canShare({ files: [file] })
        : false;
    if (canShareFiles) {
      try {
        await navigator.share({
          files: [file],
          title: bundle.nativeShareData.title,
          text: bundle.storyCaption,
        });
        return {
          mode: 'native-file',
          urlCopied,
          filename: rendered.filename,
          verifiedTargetUrl: rendered.verifiedTargetUrl,
          domainMode: rendered.domainMode,
          domainReason: rendered.domainReason,
        };
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          return {
            mode: 'cancelled',
            urlCopied,
            filename: rendered.filename,
            verifiedTargetUrl: rendered.verifiedTargetUrl,
            domainMode: rendered.domainMode,
            domainReason: rendered.domainReason,
          };
        }
        // Fall through to clean PNG download
      }
    }
  }

  if (rendered.blob) {
    triggerDownloadBlob(rendered.blob, rendered.filename);
  }
  return {
    mode: 'downloaded',
    urlCopied,
    filename: rendered.filename,
    verifiedTargetUrl: rendered.verifiedTargetUrl,
    domainMode: rendered.domainMode,
    domainReason: rendered.domainReason,
  };
}
