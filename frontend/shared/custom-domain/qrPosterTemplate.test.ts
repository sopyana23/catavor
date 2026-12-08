import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQrPosterLayoutSpec,
  drawQrPosterOnCanvas,
  formatShareDisplayHost,
  hexToRgba,
  normalizeQrDownloadFilename,
  sanitizeAccentHex,
  wrapTextByChars,
  type QrPosterCanvas2DContext,
} from './qrPosterTemplate.ts';
import { CANVAS_BG_PRESETS, PUBLIC_PALETTES, SURFACE_STYLES } from '../theme/storefrontThemeStudio.ts';

function createMockCanvasContext() {
  const ops: Array<{ op: string; args?: unknown[] }> = [];
  const ctx: QrPosterCanvas2DContext = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    shadowColor: '',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    imageSmoothingEnabled: true,
    measureText(text: string) {
      return { width: text.length * 12 };
    },
    save() {
      ops.push({ op: 'save' });
    },
    restore() {
      ops.push({ op: 'restore' });
    },
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    arc() {},
    clip() {
      ops.push({ op: 'clip' });
    },
    fill() {
      ops.push({ op: 'fill' });
    },
    stroke() {
      ops.push({ op: 'stroke' });
    },
    fillRect(x, y, w, h) {
      ops.push({ op: 'fillRect', args: [x, y, w, h] });
    },
    fillText(text, x, y) {
      assert.ok(Number.isFinite(x) && Number.isFinite(y), `non-finite coords for ${text}`);
      ops.push({ op: 'fillText', args: [text, x, y] });
    },
    drawImage(image, dx, dy, dw, dh) {
      assert.ok(
        [dx, dy, dw, dh].every((v) => Number.isFinite(v) && dw > 0 && dh > 0),
        'invalid drawImage bounds'
      );
      ops.push({ op: 'drawImage', args: [image, dx, dy, dw, dh] });
    },
  };
  return { ctx, ops };
}

test('sanitizeAccentHex normalizes 3-char, 6-char, rgb(), and invalid values', () => {
  assert.equal(sanitizeAccentHex('#10b981'), '#10B981');
  assert.equal(sanitizeAccentHex('#0f5'), '#00FF55');
  assert.equal(sanitizeAccentHex('rgb(15, 81, 50)'), '#0F5132');
  assert.equal(sanitizeAccentHex('rgba(30, 58, 138, 0.8)'), '#1E3A8A');
  assert.equal(sanitizeAccentHex('invalid-color'), '#0F766E');
  assert.equal(hexToRgba('#10B981', 0.2), 'rgba(16, 185, 129, 0.2)');
});

test('formatShareDisplayHost & normalizeQrDownloadFilename keep canonical clean text', () => {
  assert.equal(formatShareDisplayHost('https://catavor.com/dfauna/', 'dfauna'), 'catavor.com/dfauna');
  assert.equal(formatShareDisplayHost('https://toko.contoh.id/', 'toko'), 'toko.contoh.id');
  assert.equal(formatShareDisplayHost('', 'dfauna'), 'catavor.com/dfauna');
  assert.equal(normalizeQrDownloadFilename(' DFauna Store! '), 'qrcode-dfauna-store');
  assert.equal(normalizeQrDownloadFilename(''), 'qrcode-katalog');
});

test('wrapTextByChars caps lines and truncates overflow cleanly', () => {
  const lines = wrapTextByChars(
    'Galeri Satwa Eksotik Nusantara Terlengkap Se-Indonesia Raya',
    24,
    2
  );
  assert.equal(lines.length, 2);
  assert.ok(lines[1].endsWith('...'));
});

test('buildQrPosterLayoutSpec keeps header, QR frame, URL pill, and footer non-overlapping', () => {
  const spec = buildQrPosterLayoutSpec({
    storeSlug: 'dfauna',
    storeTitle: 'DFauna Indonesia Official Store & Breeder Hub',
    storeSlogan: 'Koleksi reptil terawat, bergaransi hidup, dan siap kirim ke seluruh kota',
    shareUrl: 'https://catavor.com/dfauna',
    accentColor: '#10b981',
    platformLabel: 'Catavor',
  });

  assert.equal(spec.width, 1200);
  assert.equal(spec.height, 1600);
  assert.equal(spec.sloganLines.length, 1);
  assert.equal(spec.sloganLines[0], 'Jelajahi koleksi lengkap & informasi resmi kami');
  assert.equal(spec.sloganLines[0].includes('...'), false, 'Neutral poster subtitle must never truncate');
  assert.ok(spec.qrFrameY > spec.sloganStartY + 34, 'QR frame must clear subtitle');
  assert.ok(spec.instructionY > spec.qrFrameY + spec.qrFrameSize, 'Instruction below QR frame');
  assert.ok(
    spec.urlPillY + spec.urlPillH < spec.footerDividerY,
    'URL pill must clear footer divider'
  );
  assert.equal(spec.monogram, 'D');
});

test('drawQrPosterOnCanvas renders QR crisply with monogram fallback and logo cover-crop', () => {
  const spec = buildQrPosterLayoutSpec({
    storeSlug: 'dfauna',
    storeTitle: 'DFauna Official',
    storeSlogan: 'Kualitas Terjamin',
    shareUrl: 'https://catavor.com/dfauna',
    accentColor: '#0F5132',
  });

  const qrMock = { id: 'qr-svg' };

  // Without logo (monogram fallback)
  const m1 = createMockCanvasContext();
  drawQrPosterOnCanvas(m1.ctx, spec, qrMock, null);
  const drawnTexts1 = m1.ops.filter((o) => o.op === 'fillText').map((o) => o.args?.[0]);
  assert.ok(drawnTexts1.includes('KATALOG DIGITAL RESMI'));
  assert.ok(drawnTexts1.includes('DFauna Official'));
  assert.ok(drawnTexts1.includes('D'));
  assert.ok(drawnTexts1.includes('catavor.com/dfauna'));
  assert.ok(drawnTexts1.includes('Didukung oleh Catavor'));
  assert.equal(m1.ops.filter((o) => o.op === 'drawImage').length, 1);

  // With store logo image (cover crop)
  const m2 = createMockCanvasContext();
  drawQrPosterOnCanvas(m2.ctx, spec, qrMock, { width: 400, height: 200 });
  assert.equal(m2.ops.filter((o) => o.op === 'drawImage').length, 2);
});

test('buildQrPosterLayoutSpec adapts to storefront theme palette, surface style, and tier white-label policy', () => {
  const freeSpec = buildQrPosterLayoutSpec({
    storeSlug: 'dfauna',
    storeTitle: 'DFauna Studio & Kurasi',
    storeTheme: 'atelier',
    themeConfig: { palette: 'atelier', accent_color: '#224228', surface_style: 'elevated', font_pairing: 'editorial' },
    plan: 'free',
    shareUrl: 'https://catavor.com/dfauna',
  });
  assert.equal(freeSpec.isDark, false);
  assert.equal(freeSpec.canvasBg, '#faf6f0');
  assert.equal(freeSpec.cardRadius, 46);
  assert.equal(freeSpec.footerRightText, 'Dibuat dengan Catavor');
  assert.equal(freeSpec.displayUrl, 'catavor.com/dfauna');

  const starterSpec = buildQrPosterLayoutSpec({
    storeSlug: 'dfauna',
    storeTitle: 'DFauna Studio & Kurasi',
    plan: 'pro_starter',
    shareUrl: 'https://catavor.com/dfauna',
  });
  assert.equal(starterSpec.footerRightText, 'Didukung Catavor');

  const bizSpec = buildQrPosterLayoutSpec({
    storeSlug: 'dfauna',
    storeTitle: 'DFauna Studio & Kurasi',
    storeTheme: 'velvet',
    themeConfig: { palette: 'velvet', surface_style: 'sharp', font_pairing: 'swiss' },
    plan: 'pro_business',
    customDomain: 'dfauna.id',
    customDomainStatus: 'active',
    shareUrl: 'https://dfauna.id',
  });
  assert.equal(bizSpec.isDark, true);
  assert.equal(bizSpec.cardRadius, 14);
  assert.equal(bizSpec.displayUrl, 'dfauna.id');
  assert.equal(bizSpec.footerRightText, 'Katalog Resmi');
  assert.doesNotMatch(bizSpec.footerRightText, /Catavor/i);
});

function parseCssColor(color: string): [number, number, number, number] {
  const s = color.trim();
  if (s.startsWith('#')) {
    const clean = s.slice(1);
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    return [
      parseInt(full.slice(0, 2), 16),
      parseInt(full.slice(2, 4), 16),
      parseInt(full.slice(4, 6), 16),
      1,
    ];
  }
  const m = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (!m) throw new Error(`Unsupported color in test: ${color}`);
  return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] !== undefined ? Number(m[4]) : 1];
}

function compositeOver(fg: string, bg: string): [number, number, number] {
  const [fr, fgG, fb, fa] = parseCssColor(fg);
  const [br, bgG, bb] = parseCssColor(bg);
  return [
    Math.round(fr * fa + br * (1 - fa)),
    Math.round(fgG * fa + bgG * (1 - fa)),
    Math.round(fb * fa + bb * (1 - fa)),
  ];
}

function wcagContrast(c1: string | [number, number, number], c2: string | [number, number, number]): number {
  const toLum = (c: string | [number, number, number]) => {
    const [r, g, b] = Array.isArray(c) ? c : parseCssColor(c).slice(0, 3);
    const [rl, gl, bl] = [r, g, b].map((v) => {
      const n = v / 255;
      return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
  };
  const l1 = toLum(c1);
  const l2 = toLum(c2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test('all 7 curated palettes resist Merchant Admin accent leak and maintain WCAG AA contrast on header band, eyebrow pill, and white QR brackets', () => {
  for (const palette of PUBLIC_PALETTES) {
    // Simulate download triggered from Merchant Admin (admin-light `--primary: #2563eb`)
    const spec = buildQrPosterLayoutSpec({
      storeSlug: 'dfauna',
      storeTitle: 'DFauna Studio & Kurasi',
      storeTheme: palette.id,
      themeConfig: { palette: palette.id, accent_color: '', surface_style: 'elevated', font_pairing: 'editorial' },
      accentColor: '#2563eb',
      plan: 'pro_business',
      shareUrl: 'https://catavor.com/dfauna',
    });

    assert.equal(
      spec.accentHex.toLowerCase(),
      palette.primary.toLowerCase(),
      `${palette.id}: Merchant Admin accentColor must not override explicit store palette`,
    );
    assert.ok(
      wcagContrast(spec.onAccentHex, spec.accentHex) >= 4.5,
      `${palette.id}: onAccentHex vs accentHex contrast < 4.5`,
    );
    assert.ok(
      wcagContrast(spec.onAccentHex, spec.headerBandEndHex) >= 4.5,
      `${palette.id}: onAccentHex vs headerBandEndHex contrast < 4.5`,
    );
    const pillOverStart = compositeOver(spec.eyebrowBg, spec.accentHex);
    const pillOverEnd = compositeOver(spec.eyebrowBg, spec.headerBandEndHex);
    assert.ok(
      wcagContrast(spec.onAccentHex, pillOverStart) >= 4.5,
      `${palette.id}: eyebrow pill contrast (start) < 4.5`,
    );
    assert.ok(
      wcagContrast(spec.onAccentHex, pillOverEnd) >= 4.5,
      `${palette.id}: eyebrow pill contrast (end) < 4.5`,
    );
    assert.ok(
      wcagContrast(spec.qrBracketColor, '#FFFFFF') >= 4.5,
      `${palette.id}: qrBracketColor on pure white QR plate contrast < 4.5`,
    );
  }

  // Edge case: Obsidian Carbon with pale Ivory Chalk (#e4e4e7) custom accent
  const ivorySpec = buildQrPosterLayoutSpec({
    storeSlug: 'dfauna',
    storeTitle: 'DFauna Studio & Kurasi',
    storeTheme: 'obsidian',
    themeConfig: { palette: 'obsidian', accent_color: '#e4e4e7', surface_style: 'sharp', font_pairing: 'swiss' },
    plan: 'pro_business',
    shareUrl: 'https://catavor.com/dfauna',
  });
  assert.ok(
    wcagContrast(ivorySpec.qrBracketColor, '#FFFFFF') >= 4.5,
    'Obsidian + Ivory Chalk must calibrate qrBracketColor >= 4.5:1 on white QR plate',
  );
  assert.ok(
    wcagContrast(ivorySpec.onAccentHex, compositeOver(ivorySpec.eyebrowBg, ivorySpec.accentHex)) >= 4.5,
    'Obsidian + Ivory Chalk eyebrow pill must stay >= 4.5:1',
  );
});

test('drawQrPosterOnCanvas renders all 9 surface styles and 9 canvas backgrounds cleanly across artistic and paper-archive palettes', () => {
  const artisticCombos = [
    { palette: 'crayon', surface_style: 'crayon', canvas_bg: 'crayon-strokes', font_pairing: 'playful' },
    { palette: 'monochrome', surface_style: 'sketch', canvas_bg: 'doodle', font_pairing: 'sketch' },
    { palette: 'risograph', accent_color: '#a81054', surface_style: 'risograph', canvas_bg: 'dots', font_pairing: 'studio' },
    { palette: 'kraft', surface_style: 'notebook-tab', canvas_bg: 'grain', font_pairing: 'sketch' },
    { palette: 'blueprint', surface_style: 'sketch', canvas_bg: 'notebook', font_pairing: 'studio' },
    { palette: 'sepia', surface_style: 'risograph', canvas_bg: 'grain', font_pairing: 'editorial' },
    { palette: 'noir-ink', accent_color: '#f4d05c', surface_style: 'risograph', canvas_bg: 'grid', font_pairing: 'studio' },
  ] as const;

  for (const cfg of artisticCombos) {
    const spec = buildQrPosterLayoutSpec({
      storeSlug: `toko-${cfg.palette}`,
      storeTitle: `Studio ${cfg.palette}`,
      storeTheme: cfg.palette,
      themeConfig: cfg,
      plan: 'pro_business',
      shareUrl: `https://catavor.com/toko-${cfg.palette}`,
    });
    assert.equal(spec.surfaceStyle, cfg.surface_style);
    assert.equal(spec.canvasBgId, cfg.canvas_bg);
    assert.equal(spec.paletteId, cfg.palette);

    const mock = createMockCanvasContext();
    drawQrPosterOnCanvas(mock.ctx, spec, { id: 'qr' }, null);
    assert.ok(mock.ops.some((o) => o.op === 'drawImage'), `QR image missing for ${cfg.palette}/${cfg.surface_style}`);
    assert.ok(mock.ops.filter((o) => o.op === 'fillText').length >= 6, `Poster texts missing for ${cfg.palette}`);
  }

  for (const st of SURFACE_STYLES) {
    for (const cv of CANVAS_BG_PRESETS) {
      const spec = buildQrPosterLayoutSpec({
        storeSlug: 'mix',
        storeTitle: 'Mix Studio',
        storeTheme: 'monochrome',
        themeConfig: { palette: 'monochrome', surface_style: st.id, canvas_bg: cv.id },
      });
      const mock = createMockCanvasContext();
      drawQrPosterOnCanvas(mock.ctx, spec, { id: 'qr' }, null);
      assert.equal(mock.ops.filter((o) => o.op === 'drawImage').length, 1);
    }
  }

  // Verify explicit canvas_intensity and accent_ornament overrides propagate into spec & render cleanly
  const mixOverrideSpec = buildQrPosterLayoutSpec({
    storeSlug: 'editorial-riso',
    storeTitle: 'Atelier Riso Hairline',
    storeTheme: 'kraft',
    themeConfig: {
      palette: 'kraft',
      surface_style: 'hairline',
      canvas_bg: 'grain',
      canvas_intensity: 'bold',
      accent_ornament: 'riso-stripe',
    },
  });
  assert.equal(mixOverrideSpec.canvasIntensity, 'bold');
  assert.equal(mixOverrideSpec.accentOrnament, 'riso-stripe');
  const mixMock = createMockCanvasContext();
  drawQrPosterOnCanvas(mixMock.ctx, mixOverrideSpec, { id: 'qr' }, null);
  assert.equal(mixMock.ops.filter((o) => o.op === 'drawImage').length, 1);

  const cleanCrayonSpec = buildQrPosterLayoutSpec({
    storeSlug: 'clean-crayon',
    storeTitle: 'Krayon Bersih',
    storeTheme: 'crayon',
    themeConfig: {
      palette: 'crayon',
      surface_style: 'crayon',
      canvas_bg: 'crayon-strokes',
      canvas_intensity: 'subtle',
      accent_ornament: 'none',
    },
  });
  assert.equal(cleanCrayonSpec.canvasIntensity, 'subtle');
  assert.equal(cleanCrayonSpec.accentOrnament, 'none');
  const cleanMock = createMockCanvasContext();
  drawQrPosterOnCanvas(cleanMock.ctx, cleanCrayonSpec, { id: 'qr' }, null);
  assert.equal(cleanMock.ops.filter((o) => o.op === 'drawImage').length, 1);
});
