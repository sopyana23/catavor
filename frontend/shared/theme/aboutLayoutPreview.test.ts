import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildStorefrontCanvasPreviewStyle,
  getAboutLayoutMeta,
  parseAboutPreviewCards,
  resolveAboutPreviewHeadline,
  resolveAboutPreviewSubtitle,
  stripPlainTextExcerpt,
} from './aboutPagePreviewHelpers.ts';
import {
  ABOUT_LAYOUTS,
  CANVAS_BG_PRESETS,
  PUBLIC_PALETTES,
} from './storefrontThemeStudio.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..', '..', '..');

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(repoRoot, relPath), 'utf8');
}

test('parseAboutPreviewCards handles JSON strings, arrays, malformed input, and max 3 cards', () => {
  assert.deepEqual(parseAboutPreviewCards(''), []);
  assert.deepEqual(parseAboutPreviewCards('{not-valid-json'), []);
  assert.deepEqual(parseAboutPreviewCards(null), []);

  const jsonInput = JSON.stringify([
    { title: 'Garansi Sehat', content: 'Karantina 14 hari', icon: 'shield' },
    { title: '   ', content: 'Pengiriman terpantau' },
    { title: '', content: '' },
    { title: 'Kualitas Terkurasi', content: 'Seleksi ketat' },
    { title: 'Kartu Keempat', content: 'Harus dipangkas dari pratinjau ringkas' },
  ]);

  const parsed = parseAboutPreviewCards(jsonInput);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].title, 'Garansi Sehat');
  assert.equal(parsed[1].title, 'Nilai Unggulan');
  assert.equal(parsed[2].title, 'Kualitas Terkurasi');

  const arrayParsed = parseAboutPreviewCards([{ title: 'Asli Lokal', content: 'Resmi' }]);
  assert.equal(arrayParsed.length, 1);
  assert.equal(arrayParsed[0].title, 'Asli Lokal');
});

test('stripPlainTextExcerpt strips HTML and markdown cleanly and enforces max length', () => {
  const html = '<p><strong>Halo</strong> <em>Dzik</em> &nbsp; ## Deskripsi   toko   kami!</p>';
  assert.equal(stripPlainTextExcerpt(html, 80), 'Halo Dzik &nbsp; Deskripsi toko kami!');

  const longText = 'Ini adalah cerita panjang tentang toko katalog digital terpercaya di Indonesia.';
  const clipped = stripPlainTextExcerpt(longText, 24);
  assert.ok(clipped.endsWith('...'));
  assert.ok(clipped.length <= 26);
});

test('resolveAboutPreviewHeadline and resolveAboutPreviewSubtitle respect real merchant data hierarchy', () => {
  assert.equal(resolveAboutPreviewHeadline('Kisah DFauna', 'DFauna'), 'Kisah DFauna');
  assert.equal(resolveAboutPreviewHeadline('   ', 'DFauna'), 'Tentang DFauna');
  assert.equal(resolveAboutPreviewHeadline('', ''), 'Tentang Nama Katalog Anda');

  assert.equal(
    resolveAboutPreviewSubtitle('Slogan Khusus', '<p>Deskripsi panjang</p>', 'Slogan Toko'),
    'Slogan Khusus',
  );
  assert.equal(
    resolveAboutPreviewSubtitle('', '<p>Deskripsi <b>resmi</b> toko</p>', 'Slogan Toko'),
    'Deskripsi resmi toko',
  );
  assert.equal(
    resolveAboutPreviewSubtitle('', '', 'Slogan Toko'),
    'Slogan Toko',
  );
  assert.ok(resolveAboutPreviewSubtitle('', '', '').length > 10);
});

test('getAboutLayoutMeta and buildStorefrontCanvasPreviewStyle support every curated layout and canvas mode', () => {
  for (const layout of ABOUT_LAYOUTS) {
    const meta = getAboutLayoutMeta(layout.id);
    assert.equal(meta.id, layout.id);
    assert.ok(meta.name.length > 0);
  }

  for (const pal of PUBLIC_PALETTES) {
    for (const preset of CANVAS_BG_PRESETS) {
      const subtle = buildStorefrontCanvasPreviewStyle(preset.id, pal, pal.primary, 'subtle');
      const balanced = buildStorefrontCanvasPreviewStyle(preset.id, pal, pal.primary, 'balanced');
      const bold = buildStorefrontCanvasPreviewStyle(preset.id, pal, pal.primary, 'bold');
      assert.equal(balanced.backgroundColor, pal.bgDeep);
      assert.equal(typeof balanced.backgroundImage, 'string');
      if (preset.id === 'solid') {
        assert.equal(balanced.backgroundImage, 'none');
      } else {
        assert.notEqual(balanced.backgroundImage, 'none');
        assert.notEqual(
          subtle.backgroundImage,
          bold.backgroundImage,
          `${pal.id}/${preset.id} subtle vs bold preview must differ visibly`,
        );
      }
    }
  }
});

test('non-redundancy contract: SharedAboutLayoutPicker exists ONLY inside SharedThemeStudioPanel, not duplicated in settings About sub-tabs', () => {
  const studioSource = readRepoFile('frontend/shared/theme/SharedThemeStudioPanel.tsx');
  const desktopSettings = readRepoFile('frontend/desktop/src/views/DesktopMerchantSettingsView.tsx');
  const tabletSettings = readRepoFile('frontend/tablet/src/components/TabletStoreSettingsView.tsx');
  const mobileSettings = readRepoFile('frontend/mobile/src/components/mobile/MobileMerchantSettingsView.tsx');
  const desktopPreview = readRepoFile('frontend/desktop/src/components/DesktopSettingsLivePreview.tsx');

  // Single source of truth for editing about_layout
  assert.match(studioSource, /<SharedAboutLayoutPicker/);
  assert.match(studioSource, /id="studio-about-layout-section"/);
  assert.match(studioSource, /<SharedAboutPagePreviewCanvas/);
  assert.doesNotMatch(studioSource, /Komitmen 1/);
  assert.doesNotMatch(studioSource, /Profil resmi &amp; layanan pelanggan/);

  // Zero redundant picker in Desktop, Tablet, Mobile About sub-tabs
  for (const [label, src] of [
    ['DesktopMerchantSettingsView', desktopSettings],
    ['TabletStoreSettingsView', tabletSettings],
    ['MobileMerchantSettingsView', mobileSettings],
  ] as const) {
    assert.doesNotMatch(src, /SharedAboutLayoutPicker/, `${label} must not duplicate SharedAboutLayoutPicker`);
    assert.match(src, /<SharedAboutLayoutSummaryCard/, `${label} must render SharedAboutLayoutSummaryCard`);
    assert.match(src, /focusRequest=\{studioFocusRequest\}/, `${label} must pass focusRequest to SharedThemeStudioPanel`);
    assert.match(src, /onConsumeFocusRequest=/, `${label} must consume focusRequest so manual tab visits stay clean`);
  }

  // Desktop avoids double preview & duplicate CTA (uses sticky right DesktopSettingsLivePreview + left summary card CTA)
  assert.match(desktopSettings, /showInlinePreview=\{false\}/);
  assert.match(desktopPreview, /<SharedAboutPagePreviewCanvas/);
  assert.doesNotMatch(desktopPreview, /Ubah Tata Letak di Studio Tema/);

  // Tablet & Mobile show inline live preview directly inside About sub-tab
  assert.match(tabletSettings, /showInlinePreview=\{true\}/);
  assert.match(mobileSettings, /showInlinePreview=\{true\}/);
});
