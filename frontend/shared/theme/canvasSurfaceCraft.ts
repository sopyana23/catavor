import {
  resolveCanvasIntensityMultiplier,
  resolveEffectiveTopOrnament,
  type AccentOrnamentId,
  type CanvasBgId,
  type CanvasIntensityId,
  type PublicPaletteId,
  type SurfaceStyleId,
} from './storefrontThemeStudio.ts';

/**
 * Minimal Canvas 2D subset shared by both real browser CanvasRenderingContext2D
 * and lightweight Node mock contexts used in unit tests.
 */
export interface SharedArtisticCanvas2D {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  lineCap?: CanvasLineCap;
  lineJoin?: CanvasLineJoin;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX?: number;
  shadowOffsetY: number;
  save(): void;
  restore(): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  arc(x: number, y: number, radius: number, startAngle: number, endAngle: number): void;
  clip(): void;
  fill(): void;
  stroke(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  setLineDash?: (segments: number[]) => void;
  translate?: (x: number, y: number) => void;
  rotate?: (angle: number) => void;
  createRadialGradient?: (
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
  ) => CanvasGradient;
}

export interface CanvasBackdropStyleOptions {
  canvasBg: CanvasBgId;
  canvasIntensity?: CanvasIntensityId;
  bgDeep: string;
  primary: string;
  textPrimary: string;
  isDark: boolean;
  hexToRgba: (hex: string, alpha: number) => string;
}

export interface ArtisticCardShellOptions {
  surfaceStyle: SurfaceStyleId;
  accentOrnament?: AccentOrnamentId;
  paletteId: PublicPaletteId;
  cardBg: string;
  borderColor: string;
  textPrimary: string;
  primary: string;
  /** Contrasting ink color for text/accents placed over a solid `primary` fill. */
  onPrimary?: string;
  isDark: boolean;
  hexToRgba: (hex: string, alpha: number) => string;
  /** Render signature top craft strip inside card (crayon ribbon, wavy ink, riso stripes, notebook tabs). */
  drawTopStrip?: boolean;
  /** True when the top strip sits over a solid primary-colored header band (e.g., HD QR Poster). */
  onSolidAccentHeader?: boolean;
}

export interface ArtisticPillChromeOptions {
  surfaceStyle: SurfaceStyleId;
  textPrimary: string;
  primary: string;
  onPrimary: string;
  bgCard: string;
  badgeText: string;
  accentTintBg: string;
  accentTintBorder: string;
  isDark: boolean;
  hexToRgba: (hex: string, alpha: number) => string;
  /** Optional subtle rubber-stamp tilt angle (radians) for risograph badges. */
  allowTilt?: boolean;
}

export function traceSharedRoundedRect(
  ctx: SharedArtisticCanvas2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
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

export function resolveSurfaceCanvasRadii(
  surfaceStyle: SurfaceStyleId,
  variant: 'story' | 'poster',
): {
  cardRadius: number;
  frameRadius: number;
  pillRadius: number;
  avatarRadiusRatio: number;
} {
  if (variant === 'poster') {
    switch (surfaceStyle) {
      case 'sharp':
        return { cardRadius: 14, frameRadius: 10, pillRadius: 10, avatarRadiusRatio: 0.16 };
      case 'hairline':
        return { cardRadius: 24, frameRadius: 18, pillRadius: 14, avatarRadiusRatio: 0.24 };
      case 'elevated':
        return { cardRadius: 46, frameRadius: 32, pillRadius: 999, avatarRadiusRatio: 0.5 };
      case 'crayon':
        return { cardRadius: 34, frameRadius: 24, pillRadius: 24, avatarRadiusRatio: 0.34 };
      case 'sketch':
        return { cardRadius: 26, frameRadius: 18, pillRadius: 18, avatarRadiusRatio: 0.48 };
      case 'risograph':
        return { cardRadius: 12, frameRadius: 10, pillRadius: 8, avatarRadiusRatio: 0.14 };
      case 'notebook-tab':
        return { cardRadius: 20, frameRadius: 14, pillRadius: 14, avatarRadiusRatio: 0.22 };
      default:
        return { cardRadius: 40, frameRadius: 28, pillRadius: 999, avatarRadiusRatio: 0.5 };
    }
  }

  switch (surfaceStyle) {
    case 'sharp':
      return { cardRadius: 10, frameRadius: 6, pillRadius: 8, avatarRadiusRatio: 0.14 };
    case 'hairline':
      return { cardRadius: 20, frameRadius: 12, pillRadius: 14, avatarRadiusRatio: 0.24 };
    case 'elevated':
      return { cardRadius: 40, frameRadius: 28, pillRadius: 999, avatarRadiusRatio: 0.5 };
    case 'crayon':
      return { cardRadius: 32, frameRadius: 24, pillRadius: 22, avatarRadiusRatio: 0.34 };
    case 'sketch':
      return { cardRadius: 24, frameRadius: 16, pillRadius: 18, avatarRadiusRatio: 0.48 };
    case 'risograph':
      return { cardRadius: 10, frameRadius: 8, pillRadius: 8, avatarRadiusRatio: 0.14 };
    case 'notebook-tab':
      return { cardRadius: 20, frameRadius: 14, pillRadius: 14, avatarRadiusRatio: 0.22 };
    default:
      return { cardRadius: 32, frameRadius: 22, pillRadius: 999, avatarRadiusRatio: 0.5 };
  }
}

export function isArtisticSurfaceStyle(surfaceStyle: SurfaceStyleId): boolean {
  return (
    surfaceStyle === 'crayon' ||
    surfaceStyle === 'sketch' ||
    surfaceStyle === 'risograph' ||
    surfaceStyle === 'notebook-tab'
  );
}

/**
 * Renders the storefront's selected CanvasBgId onto a Canvas 2D backdrop so downloaded
 * Share PNGs and HD QR Posters match the storefront's exact visual atmosphere.
 */
export function drawStorefrontCanvasBackdropPattern(
  ctx: SharedArtisticCanvas2D,
  width: number,
  height: number,
  opts: CanvasBackdropStyleOptions,
): void {
  const { canvasBg, canvasIntensity, bgDeep, primary, textPrimary, isDark, hexToRgba } = opts;
  const mult = resolveCanvasIntensityMultiplier(canvasIntensity);
  const a = (base: number, maxCap = 0.72) => Math.min(maxCap, Math.max(0.015, base * mult));

  ctx.fillStyle = bgDeep;
  ctx.fillRect(0, 0, width, height);

  if (canvasBg === 'solid') {
    return;
  }

  if (canvasBg === 'ambient' || canvasBg === 'grain') {
    if (typeof ctx.createRadialGradient === 'function') {
      const topWash = ctx.createRadialGradient(
        width * 0.16,
        height * 0.11,
        20,
        width * 0.16,
        height * 0.11,
        width * 0.72,
      );
      topWash.addColorStop(
        0,
        hexToRgba(primary, a(canvasBg === 'grain' ? (isDark ? 0.14 : 0.07) : isDark ? 0.22 : 0.11, 0.42)),
      );
      topWash.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = topWash;
      ctx.fillRect(0, 0, width, height);

      const bottomWash = ctx.createRadialGradient(
        width * 0.86,
        height * 0.89,
        20,
        width * 0.86,
        height * 0.89,
        width * 0.65,
      );
      bottomWash.addColorStop(
        0,
        hexToRgba(primary, a(canvasBg === 'grain' ? (isDark ? 0.10 : 0.05) : isDark ? 0.16 : 0.08, 0.32)),
      );
      bottomWash.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bottomWash;
      ctx.fillRect(0, 0, width, height);
    }

    if (canvasBg === 'grain') {
      // Deterministic fine paper speckle micro-grain (fast & crisp at print DPI)
      ctx.save();
      ctx.fillStyle = hexToRgba(textPrimary, a(isDark ? 0.06 : 0.045, 0.14));
      let seed = 1337;
      for (let i = 0; i < 420; i += 1) {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        const gx = (seed / 4294967296) * width;
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        const gy = (seed / 4294967296) * height;
        const r = (i % 3 === 0 ? 1.8 : 1.15);
        ctx.fillRect(gx, gy, r, r);
      }
      ctx.restore();
    }
    return;
  }

  if (canvasBg === 'dots') {
    ctx.save();
    ctx.fillStyle = hexToRgba(textPrimary, a(isDark ? 0.16 : 0.13, 0.36));
    const step = 30;
    for (let y = 16; y < height; y += step) {
      for (let x = 16; x < width; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  if (canvasBg === 'grid' || canvasBg === 'notebook') {
    ctx.save();
    const minorStep = canvasBg === 'notebook' ? 28 : 42;
    ctx.strokeStyle = hexToRgba(textPrimary, a(isDark ? 0.09 : 0.07, 0.22));
    ctx.lineWidth = 1;
    for (let x = 0; x <= width; x += minorStep) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += minorStep) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    if (canvasBg === 'notebook') {
      const majorStep = minorStep * 5;
      ctx.strokeStyle = hexToRgba(primary, a(isDark ? 0.24 : 0.16, 0.44));
      ctx.lineWidth = 1.5;
      for (let x = 0; x <= width; x += majorStep) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y <= height; y += majorStep) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  if (canvasBg === 'organic') {
    ctx.save();
    ctx.strokeStyle = hexToRgba(primary, a(isDark ? 0.18 : 0.13, 0.36));
    ctx.lineWidth = 2;
    for (let row = 44; row < height + 80; row += 120) {
      ctx.beginPath();
      ctx.moveTo(0, row);
      for (let x = 0; x < width; x += 220) {
        ctx.quadraticCurveTo(x + 55, row - 28, x + 110, row);
        ctx.quadraticCurveTo(x + 165, row + 28, x + 220, row);
      }
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (canvasBg === 'crayon-strokes') {
    const cColors = isDark
      ? ['#f87171', '#f4c95d', '#7dd3fc', '#86d9b8']
      : ['#e0314b', '#eab308', '#2563eb', '#1f8a5b'];
    if (typeof ctx.createRadialGradient === 'function') {
      const spots: Array<[number, number, string]> = [
        [0.14, 0.14, cColors[0]],
        [0.88, 0.22, cColors[2]],
        [0.5, 0.88, cColors[1]],
      ];
      for (const [rx, ry, col] of spots) {
        const g = ctx.createRadialGradient(
          width * rx,
          height * ry,
          20,
          width * rx,
          height * ry,
          width * 0.45,
        );
        g.addColorStop(0, hexToRgba(col, a(isDark ? 0.14 : 0.10, 0.26)));
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      }
    }
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const tile = 260;
    for (let ty = 0; ty < height; ty += tile) {
      for (let tx = 0; tx < width; tx += tile) {
        // Coral wave
        ctx.strokeStyle = hexToRgba(cColors[0], a(isDark ? 0.24 : 0.20, 0.46));
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(tx + 24, ty + 48);
        ctx.quadraticCurveTo(tx + 54, ty + 20, tx + 84, ty + 48);
        ctx.quadraticCurveTo(tx + 114, ty + 76, tx + 140, ty + 44);
        ctx.stroke();

        // Sky ring
        ctx.strokeStyle = hexToRgba(cColors[2], a(isDark ? 0.24 : 0.20, 0.46));
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(tx + 210, ty + 168, 16, 0, Math.PI * 2);
        ctx.stroke();

        // Leaf zig-zag
        ctx.strokeStyle = hexToRgba(cColors[3], a(isDark ? 0.24 : 0.20, 0.46));
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(tx + 42, ty + 186);
        ctx.quadraticCurveTo(tx + 68, ty + 160, tx + 96, ty + 186);
        ctx.stroke();

        // Sun spark cross
        ctx.strokeStyle = hexToRgba(cColors[1], a(isDark ? 0.28 : 0.24, 0.50));
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(tx + 178, ty + 38);
        ctx.lineTo(tx + 196, ty + 56);
        ctx.moveTo(tx + 196, ty + 38);
        ctx.lineTo(tx + 178, ty + 56);
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  if (canvasBg === 'doodle') {
    ctx.save();
    ctx.strokeStyle = hexToRgba(textPrimary, a(isDark ? 0.16 : 0.12, 0.34));
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const tile = 240;
    for (let ty = 0; ty < height; ty += tile) {
      for (let tx = 0; tx < width; tx += tile) {
        // Wavy pen squiggle
        ctx.beginPath();
        ctx.moveTo(tx + 24, ty + 36);
        ctx.quadraticCurveTo(tx + 42, ty + 18, tx + 60, ty + 36);
        ctx.quadraticCurveTo(tx + 78, ty + 54, tx + 96, ty + 36);
        ctx.stroke();

        // 4-point hand-drawn sparkle star
        ctx.beginPath();
        ctx.moveTo(tx + 172, ty + 24);
        ctx.lineTo(tx + 176, ty + 38);
        ctx.lineTo(tx + 190, ty + 42);
        ctx.lineTo(tx + 176, ty + 46);
        ctx.lineTo(tx + 172, ty + 60);
        ctx.lineTo(tx + 168, ty + 46);
        ctx.lineTo(tx + 154, ty + 42);
        ctx.lineTo(tx + 168, ty + 38);
        ctx.closePath();
        ctx.stroke();

        // Dashed wireframe mini box
        ctx.save();
        ctx.setLineDash?.([5, 4]);
        traceSharedRoundedRect(ctx, tx + 28, ty + 132, 34, 24, 4);
        ctx.stroke();
        ctx.restore();

        // Mini sketch arrow
        ctx.beginPath();
        ctx.moveTo(tx + 166, ty + 160);
        ctx.lineTo(tx + 202, ty + 152);
        ctx.lineTo(tx + 192, ty + 144);
        ctx.moveTo(tx + 202, ty + 152);
        ctx.lineTo(tx + 194, ty + 163);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

/**
 * Draws the main card surface shell with full artistic fidelity for Crayon, Sketch,
 * Risograph (2-layer duotone print offset), and Notebook Tab (stacked paper pages).
 */
export function drawArtisticCardShell(
  ctx: SharedArtisticCanvas2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  opts: ArtisticCardShellOptions,
): void {
  const { surfaceStyle, paletteId, cardBg, borderColor, textPrimary, primary, isDark, hexToRgba } = opts;
  const inkStroke = hexToRgba(textPrimary, isDark ? 0.86 : 0.88);

  if (surfaceStyle === 'crayon') {
    // Hard offset primary shadow
    ctx.save();
    traceSharedRoundedRect(ctx, x + 14, y + 14, w, h, radius);
    ctx.fillStyle = hexToRgba(primary, 0.84);
    ctx.fill();
    ctx.restore();

    // Card body
    ctx.save();
    traceSharedRoundedRect(ctx, x, y, w, h, radius);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = inkStroke;
    ctx.stroke();
    ctx.restore();
  } else if (surfaceStyle === 'sketch') {
    // Hard offset ink shadow
    ctx.save();
    traceSharedRoundedRect(ctx, x + 12, y + 12, w, h, radius);
    ctx.fillStyle = hexToRgba(textPrimary, isDark ? 0.42 : 0.72);
    ctx.fill();
    ctx.restore();

    // Card body + double-pass hand-sketched ink border
    ctx.save();
    traceSharedRoundedRect(ctx, x, y, w, h, radius);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = inkStroke;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    traceSharedRoundedRect(ctx, x + 4, y + 4, w - 8, h - 8, Math.max(4, radius - 4));
    ctx.setLineDash?.([14, 8]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = hexToRgba(textPrimary, isDark ? 0.24 : 0.22);
    ctx.stroke();
    ctx.restore();
  } else if (surfaceStyle === 'risograph') {
    // Two-layer Risograph print offset shadow (duotone Pink+Cobalt synergy when palette === 'risograph')
    const secondShadow =
      paletteId === 'risograph'
        ? 'rgba(21, 69, 168, 0.36)'
        : hexToRgba(textPrimary, isDark ? 0.28 : 0.22);

    ctx.save();
    traceSharedRoundedRect(ctx, x + 18, y + 18, w, h, radius);
    ctx.fillStyle = secondShadow;
    ctx.fill();
    ctx.restore();

    ctx.save();
    traceSharedRoundedRect(ctx, x + 10, y + 10, w, h, radius);
    ctx.fillStyle = hexToRgba(primary, 0.84);
    ctx.fill();
    ctx.restore();

    ctx.save();
    traceSharedRoundedRect(ctx, x, y, w, h, radius);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = inkStroke;
    ctx.stroke();
    ctx.restore();
  } else if (surfaceStyle === 'notebook-tab') {
    // Stacked notebook paper sheets beneath main card
    ctx.save();
    traceSharedRoundedRect(ctx, x + 8, y + 16, w - 16, h, radius);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = hexToRgba(textPrimary, isDark ? 0.28 : 0.26);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    traceSharedRoundedRect(ctx, x + 4, y + 8, w - 8, h, radius);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = hexToRgba(textPrimary, isDark ? 0.48 : 0.45);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    traceSharedRoundedRect(ctx, x, y, w, h, radius);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = hexToRgba(textPrimary, isDark ? 0.76 : 0.72);
    ctx.stroke();
    ctx.restore();
  } else {
    // Standard clean elevated / hairline / sharp / glass card shell
    ctx.save();
    ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.54)' : 'rgba(15, 23, 42, 0.12)';
    ctx.shadowBlur = 46;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 18;
    traceSharedRoundedRect(ctx, x, y, w, h, radius);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.restore();

    ctx.save();
    traceSharedRoundedRect(ctx, x, y, w, h, radius);
    ctx.lineWidth = surfaceStyle === 'sharp' ? 3 : 2;
    ctx.strokeStyle = borderColor;
    ctx.stroke();
    ctx.restore();
  }

  if (opts.drawTopStrip && resolveEffectiveTopOrnament(surfaceStyle, opts.accentOrnament) !== 'none') {
    drawArtisticTopStrip(ctx, x, y, w, h, radius, opts);
  }
}

/**
 * Draws the signature decorative craft ribbon along the very top edge of a card shell
 * (clipped inside the card rounded rectangle so corners remain crisp).
 * Honors explicit `accentOrnament` override across any surface style.
 */
export function drawArtisticTopStrip(
  ctx: SharedArtisticCanvas2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  opts: ArtisticCardShellOptions,
): void {
  const { surfaceStyle, accentOrnament, textPrimary, primary, onPrimary, isDark, hexToRgba, onSolidAccentHeader } =
    opts;
  const ornament = resolveEffectiveTopOrnament(surfaceStyle, accentOrnament);
  if (ornament === 'none') {
    return;
  }
  const headerContrastInk = onPrimary || (isDark ? '#0b1120' : '#ffffff');
  ctx.save();
  traceSharedRoundedRect(ctx, x + 2, y + 2, w - 4, h - 4, Math.max(0, radius - 2));
  ctx.clip();

  if (ornament === 'crayon-ribbon') {
    const segs = isDark
      ? ['#f87171', '#f4c95d', '#7dd3fc', '#86d9b8']
      : ['#e0314b', '#eab308', '#2563eb', '#1f8a5b'];
    const segW = w / 4;
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = segs[i];
      ctx.fillRect(x + i * segW, y, segW + 1, 14);
    }
  } else if (ornament === 'sketch-wave') {
    ctx.strokeStyle = onSolidAccentHeader
      ? hexToRgba(headerContrastInk, 0.78)
      : hexToRgba(primary, 0.85);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const startX = x + 36;
    const endX = x + w - 36;
    const waveY = y + 18;
    ctx.moveTo(startX, waveY);
    for (let wx = startX; wx < endX; wx += 32) {
      ctx.quadraticCurveTo(wx + 8, waveY - 7, wx + 16, waveY);
      ctx.quadraticCurveTo(wx + 24, waveY + 7, wx + 32, waveY);
    }
    ctx.stroke();
  } else if (ornament === 'riso-stripe') {
    const stripH = 16;
    ctx.fillStyle = onSolidAccentHeader
      ? hexToRgba(headerContrastInk, 0.16)
      : hexToRgba(primary, isDark ? 0.22 : 0.14);
    ctx.fillRect(x, y, w, stripH);
    ctx.strokeStyle = onSolidAccentHeader ? hexToRgba(headerContrastInk, 0.68) : primary;
    ctx.lineWidth = 7;
    for (let sx = x - 20; sx < x + w + 24; sx += 22) {
      ctx.beginPath();
      ctx.moveTo(sx, y + stripH + 2);
      ctx.lineTo(sx + 16, y - 2);
      ctx.stroke();
    }
    ctx.strokeStyle = onSolidAccentHeader
      ? hexToRgba(headerContrastInk, 0.82)
      : hexToRgba(textPrimary, isDark ? 0.85 : 0.9);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y + stripH);
    ctx.lineTo(x + w, y + stripH);
    ctx.stroke();
  } else if (ornament === 'notebook-tabs') {
    const stripH = 13;
    const tabs: Array<[number, number, string]> = onSolidAccentHeader
      ? [
          [0, 150, hexToRgba(headerContrastInk, 0.92)],
          [162, 140, hexToRgba(headerContrastInk, 0.56)],
          [314, 128, hexToRgba(headerContrastInk, 0.30)],
        ]
      : [
          [0, 150, primary],
          [162, 140, hexToRgba(textPrimary, isDark ? 0.72 : 0.76)],
          [314, 128, hexToRgba(primary, 0.42)],
        ];
    for (const [offset, tabW, col] of tabs) {
      ctx.fillStyle = col;
      ctx.fillRect(x + offset, y, tabW, stripH);
    }
    ctx.setLineDash?.([8, 6]);
    ctx.strokeStyle = onSolidAccentHeader
      ? hexToRgba(headerContrastInk, 0.44)
      : hexToRgba(textPrimary, isDark ? 0.28 : 0.26);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + stripH + 2);
    ctx.lineTo(x + w, y + stripH + 2);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws a surface-matched badge/eyebrow pill background & border (text is drawn by caller).
 * Supports rubber-stamp double borders (risograph), index divider tabs (notebook-tab),
 * dashed ink tags (sketch), and bold stickers (crayon).
 */
export function drawArtisticBadgeChrome(
  ctx: SharedArtisticCanvas2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  opts: ArtisticPillChromeOptions,
): void {
  const { surfaceStyle, textPrimary, primary, bgCard, badgeText, accentTintBg, accentTintBorder, isDark, hexToRgba } = opts;
  const ink = hexToRgba(textPrimary, isDark ? 0.86 : 0.88);

  if (surfaceStyle === 'risograph') {
    // Hard offset stamp shadow + white/card paper + double ink-stamp frame
    ctx.save();
    traceSharedRoundedRect(ctx, x + 4, y + 4, w, h, 5);
    ctx.fillStyle = hexToRgba(primary, 0.36);
    ctx.fill();
    traceSharedRoundedRect(ctx, x, y, w, h, 5);
    ctx.fillStyle = bgCard;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = badgeText;
    ctx.stroke();
    traceSharedRoundedRect(ctx, x + 5, y + 5, w - 10, h - 10, 3);
    ctx.setLineDash?.([6, 4]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = hexToRgba(badgeText, 0.72);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (surfaceStyle === 'notebook-tab') {
    // Index divider category tab: accent left strip + dashed bottom fold
    ctx.save();
    traceSharedRoundedRect(ctx, x, y, w, h, 10);
    ctx.fillStyle = accentTintBg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = hexToRgba(primary, 0.65);
    ctx.stroke();
    // Thick left index tab stripe
    ctx.fillStyle = primary;
    ctx.fillRect(x + 1, y + 1, 8, h - 2);
    // Dashed bottom crease
    ctx.setLineDash?.([6, 4]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = hexToRgba(primary, 0.68);
    ctx.beginPath();
    ctx.moveTo(x + 10, y + h - 1);
    ctx.lineTo(x + w - 4, y + h - 1);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (surfaceStyle === 'sketch') {
    ctx.save();
    traceSharedRoundedRect(ctx, x + 3, y + 3, w, h, 10);
    ctx.fillStyle = hexToRgba(textPrimary, isDark ? 0.34 : 0.42);
    ctx.fill();
    // Opaque card base prevents hard offset shadow from bleeding behind translucent accentTintBg
    traceSharedRoundedRect(ctx, x, y, w, h, 10);
    ctx.fillStyle = bgCard;
    ctx.fill();
    ctx.fillStyle = accentTintBg;
    ctx.fill();
    ctx.setLineDash?.([8, 5]);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (surfaceStyle === 'crayon') {
    ctx.save();
    traceSharedRoundedRect(ctx, x + 3, y + 3, w, h, 18);
    ctx.fillStyle = ink;
    ctx.fill();
    // Opaque card base keeps badge surface bright and preserves >= 4.5:1 WCAG AA badgeText contrast
    traceSharedRoundedRect(ctx, x, y, w, h, 18);
    ctx.fillStyle = bgCard;
    ctx.fill();
    ctx.fillStyle = accentTintBg;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Default clean pill
  ctx.save();
  traceSharedRoundedRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = accentTintBg;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = accentTintBorder;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws the prominent brand-accent canonical URL CTA pill at the bottom of Story Cards & QR Posters
 * with matching tactile craft (stamp press, binder edge, sketch/crayon offset shadow).
 */
export function drawArtisticUrlPillChrome(
  ctx: SharedArtisticCanvas2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  opts: {
    surfaceStyle: SurfaceStyleId;
    primary: string;
    onPrimary: string;
    textPrimary: string;
    isDark: boolean;
    hexToRgba: (hex: string, alpha: number) => string;
  },
): void {
  const { surfaceStyle, primary, onPrimary, textPrimary, isDark, hexToRgba } = opts;
  const ink = hexToRgba(textPrimary, isDark ? 0.88 : 0.9);

  if (surfaceStyle === 'risograph') {
    ctx.save();
    traceSharedRoundedRect(ctx, x + 7, y + 7, w, h, 8);
    ctx.fillStyle = ink;
    ctx.fill();
    traceSharedRoundedRect(ctx, x, y, w, h, 8);
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = ink;
    ctx.stroke();
    traceSharedRoundedRect(ctx, x + 7, y + 7, w - 14, h - 14, 4);
    ctx.setLineDash?.([8, 5]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = hexToRgba(onPrimary, 0.45);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (surfaceStyle === 'notebook-tab') {
    ctx.save();
    traceSharedRoundedRect(ctx, x, y + 5, w, h, 14);
    ctx.fillStyle = ink;
    ctx.fill();
    traceSharedRoundedRect(ctx, x, y, w, h, 14);
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (surfaceStyle === 'crayon' || surfaceStyle === 'sketch') {
    const r = surfaceStyle === 'crayon' ? 20 : 14;
    ctx.save();
    traceSharedRoundedRect(ctx, x + 7, y + 7, w, h, r);
    ctx.fillStyle = ink;
    ctx.fill();
    traceSharedRoundedRect(ctx, x, y, w, h, r);
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.shadowColor = hexToRgba(primary, isDark ? 0.32 : 0.22);
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 6;
  traceSharedRoundedRect(ctx, x, y, w, h, Math.min(h / 2, radius));
  ctx.fillStyle = primary;
  ctx.fill();
  ctx.restore();
}

/**
 * Draws a surface-coherent horizontal rule (dashed for sketch, dotted for notebook-tab,
 * double thin line for risograph, clean solid for others).
 */
export function drawArtisticDivider(
  ctx: SharedArtisticCanvas2D,
  x1: number,
  x2: number,
  y: number,
  opts: {
    surfaceStyle: SurfaceStyleId;
    borderColor: string;
    textPrimary: string;
    isDark: boolean;
    hexToRgba: (hex: string, alpha: number) => string;
  },
): void {
  const { surfaceStyle, borderColor, textPrimary, isDark, hexToRgba } = opts;
  ctx.save();
  if (surfaceStyle === 'sketch') {
    ctx.setLineDash?.([10, 7]);
    ctx.strokeStyle = hexToRgba(textPrimary, isDark ? 0.38 : 0.36);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
  } else if (surfaceStyle === 'notebook-tab') {
    ctx.setLineDash?.([4, 6]);
    ctx.strokeStyle = hexToRgba(textPrimary, isDark ? 0.40 : 0.38);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
  } else if (surfaceStyle === 'risograph') {
    ctx.strokeStyle = hexToRgba(textPrimary, isDark ? 0.42 : 0.42);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y - 2);
    ctx.lineTo(x2, y - 2);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, y + 3);
    ctx.lineTo(x2, y + 3);
    ctx.stroke();
  } else {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
  }
  ctx.restore();
}
