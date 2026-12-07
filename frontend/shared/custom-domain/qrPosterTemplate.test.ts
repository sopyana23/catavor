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
