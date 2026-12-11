import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildNativeSharePayload,
  buildSocialShareBundle,
  formatRupiahAmount,
  resolveShareAttribution,
  type ShareStoreContext,
} from './shareMessageTemplates.ts';
import { resolveShareCardTheme, resolveStoreStorySubtitle } from './shareCardCanvas.ts';
import { PUBLIC_PALETTES } from '../theme/storefrontThemeStudio.ts';

const EMOJI_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

const BASE_STORE: ShareStoreContext = {
  storeSlug: 'dfauna',
  storeTitle: 'DFauna Studio & Kurasi',
  storeSlogan: 'Kurasi fauna dan koleksi pilihan',
  aboutDescription: 'Katalog resmi koleksi pilihan dengan pengiriman aman.',
  storeTheme: 'atelier',
  themeConfig: {
    palette: 'atelier',
    accent_color: '#224228',
    surface_style: 'elevated',
    font_pairing: 'editorial',
  },
  plan: 'free',
};

test('formatRupiahAmount formats thousands with dot separator and handles non-positive prices', () => {
  assert.equal(formatRupiahAmount(250000), 'Rp 250.000');
  assert.equal(formatRupiahAmount('1450000'), 'Rp 1.450.000');
  assert.equal(formatRupiahAmount(0), 'Hubungi Penjual');
  assert.equal(formatRupiahAmount(null), 'Hubungi Penjual');
});

test('share attribution follows tier branding policy across Free, Pro Starter, Pro Business, and Custom Domain', () => {
  const freeAttr = resolveShareAttribution('free', null, null, 'DFauna');
  assert.equal(freeAttr.isWhiteLabel, false);
  assert.match(freeAttr.chatFooter, /Catavor/);
  assert.match(freeAttr.cardFooterLeft, /Catavor/);

  const starterAttr = resolveShareAttribution('pro_starter', null, null, 'DFauna');
  assert.equal(starterAttr.isWhiteLabel, false);
  assert.equal(starterAttr.chatFooter, 'Didukung Catavor');
  assert.equal(starterAttr.cardFooterLeft, 'DFauna · Didukung Catavor');

  const bizAttr = resolveShareAttribution('pro_business', null, null, 'DFauna');
  assert.equal(bizAttr.isWhiteLabel, true);
  assert.equal(bizAttr.chatFooter, '');
  assert.doesNotMatch(bizAttr.cardFooterLeft, /Catavor/i);

  const customDomainAttr = resolveShareAttribution('free', 'dfauna.id', 'active', 'DFauna');
  assert.equal(customDomainAttr.isWhiteLabel, true);
  assert.equal(customDomainAttr.chatFooter, '');
  assert.doesNotMatch(customDomainAttr.cardFooterLeft, /Catavor/i);
});

test('Store profile share templates match exact Dzik copy format with zero duplicate url and honor verifiedCanonicalUrl', () => {
  const storeWithTagline: ShareStoreContext = {
    ...BASE_STORE,
    storeSlogan:
      'Standar kurasi lintas kategori dengan transparansi spesifikasi, dokumentasi foto asli, dan proteksi transaksi aman.',
  };
  const freeBundle = buildSocialShareBundle(storeWithTagline, { kind: 'store' });
  assert.equal(freeBundle.kind, 'store');
  assert.equal(freeBundle.canonicalUrl, 'https://catavor.com/dfauna');
  const expectedExact = [
    'DFauna Studio & Kurasi',
    'Standar kurasi lintas kategori dengan transparansi spesifikasi, dokumentasi foto asli, dan proteksi transaksi aman.',
    '',
    'Buka katalog resmi: https://catavor.com/dfauna',
  ].join('\n');
  assert.equal(freeBundle.copyMessageText, expectedExact);
  assert.equal(
    freeBundle.nativeShareData.title,
    'DFauna Studio & Kurasi — Katalog Resmi',
  );
  assert.equal(
    freeBundle.nativeShareData.text,
    [
      'DFauna Studio & Kurasi',
      'Standar kurasi lintas kategori dengan transparansi spesifikasi, dokumentasi foto asli, dan proteksi transaksi aman.',
      '',
      'Buka katalog resmi:',
    ].join('\n'),
  );
  assert.equal(freeBundle.nativeShareData.url, 'https://catavor.com/dfauna');
  assert.equal(freeBundle.nativeShareData.text.includes('https://'), false);
  assert.match(freeBundle.whatsappText, /\*DFauna Studio & Kurasi\*/);
  assert.match(freeBundle.whatsappText, /Catavor/);
  assert.equal(EMOJI_REGEX.test(freeBundle.whatsappText), false);
  assert.equal(EMOJI_REGEX.test(freeBundle.copyMessageText), false);
  assert.equal(EMOJI_REGEX.test(freeBundle.telegramText), false);

  const bizBundle = buildSocialShareBundle(
    { ...storeWithTagline, plan: 'pro_business', customDomain: 'dfauna.id', customDomainStatus: 'active' },
    { kind: 'store' },
  );
  assert.equal(bizBundle.canonicalUrl, 'https://dfauna.id');
  assert.equal(bizBundle.nativeShareData.url, 'https://dfauna.id');
  assert.equal(bizBundle.nativeShareData.text.includes('dfauna.id'), false);
  assert.match(bizBundle.copyMessageText, /Buka katalog resmi: https:\/\/dfauna\.id$/);
  assert.doesNotMatch(bizBundle.whatsappText, /Catavor/i);
  assert.doesNotMatch(bizBundle.copyMessageText, /Catavor/i);

  // Server-verified fallback overrides stale custom domain URL
  const fallbackBundle = buildSocialShareBundle(
    {
      ...storeWithTagline,
      plan: 'pro_business',
      customDomain: null,
      customDomainStatus: 'none',
      verifiedCanonicalUrl: 'https://catavor.com/dfauna',
    },
    { kind: 'store' },
  );
  assert.equal(fallbackBundle.canonicalUrl, 'https://catavor.com/dfauna');
  assert.equal(fallbackBundle.displayHost, 'catavor.com/dfauna');
});

test('Item share templates include formatted price, category, item URL, and zero emojis', () => {
  const bundle = buildSocialShareBundle(
    { ...BASE_STORE, plan: 'pro_starter' },
    {
      kind: 'item',
      item: {
        id: 77,
        name: 'Betta Halfmoon Super Delta',
        price: 250000,
        category: 'Ikan Hias',
        product_type: 'fauna',
        description: 'Spesimen sehat dan aktif siap kirim.',
      },
    },
  );

  assert.equal(bundle.kind, 'item');
  assert.equal(bundle.canonicalUrl, 'https://catavor.com/dfauna?item=77');
  assert.equal(bundle.priceLabel, 'Rp 250.000');
  assert.match(bundle.whatsappText, /\*Betta Halfmoon Super Delta\*/);
  assert.match(bundle.whatsappText, /Rp 250\.000/);
  assert.match(bundle.whatsappText, /Ikan Hias/);
  assert.match(bundle.whatsappText, /Didukung Catavor/);
  assert.match(bundle.whatsappUrl, /^https:\/\/wa\.me\/\?text=/);
  assert.match(bundle.telegramUrl, /^https:\/\/t\.me\/share\/url\?/);
  assert.equal(EMOJI_REGEX.test(bundle.whatsappText), false);
  assert.equal(EMOJI_REGEX.test(bundle.copyMessageText), false);

  // Regression: GORM relation category object must extract `.name` cleanly and never emit [object Object]
  const gormRelationBundle = buildSocialShareBundle(
    { ...BASE_STORE, plan: 'pro_business' },
    {
      kind: 'item',
      item: {
        id: 34,
        name: 'Ruang Kantor & Studio Kreatif BSD City',
        price: 145000000,
        category: { name: 'Ruko & Komersial' },
        class: 'Ruko & Komersial',
        product_type: 'property',
      },
    },
  );
  assert.equal(gormRelationBundle.badgeLabel, 'Ruko & Komersial');
  assert.match(gormRelationBundle.whatsappText, /Kategori: Ruko & Komersial/);
  assert.doesNotMatch(gormRelationBundle.badgeLabel, /\[object Object\]/i);
  assert.doesNotMatch(gormRelationBundle.whatsappText, /\[object Object\]/i);
  assert.doesNotMatch(gormRelationBundle.copyMessageText, /\[object Object\]/i);

  // Empty category object falls back cleanly to product_type label
  const emptyObjBundle = buildSocialShareBundle(
    { ...BASE_STORE, plan: 'pro_business' },
    {
      kind: 'item',
      item: {
        id: 35,
        name: 'Unit Properti Baru',
        price: 500000000,
        category: {},
        product_type: 'property',
      },
    },
  );
  assert.equal(emptyObjBundle.badgeLabel, 'Properti');
  assert.doesNotMatch(emptyObjBundle.badgeLabel, /\[object Object\]/i);
});

test('buildNativeSharePayload emits exactly one url field and keeps text free of duplicate URLs across item and store scopes', () => {
  const itemBundle = buildSocialShareBundle(BASE_STORE, {
    kind: 'item',
    item: {
      id: 99,
      name: 'Monstera Thai Constellation',
      price: 450000,
      category: 'Tanaman Hias',
      product_type: 'plant',
      description: 'Variegata stabil daun sehat.',
    },
  });
  const itemNative = buildNativeSharePayload({
    bundle: itemBundle,
    shareUrl: itemBundle.canonicalUrl,
  });
  assert.equal(itemNative.url, 'https://catavor.com/dfauna?item=99');
  assert.equal(itemNative.title, 'Monstera Thai Constellation (Rp 450.000) — DFauna Studio & Kurasi');
  assert.equal(itemNative.text.includes('http://') || itemNative.text.includes('https://'), false);
  assert.match(itemNative.text, /Harga: Rp 450\.000 · Kategori: Tanaman Hias/);
  assert.match(itemNative.text, /Katalog: DFauna Studio & Kurasi/);
  assert.match(itemNative.text, /Lihat detail lengkap & pemesanan:$/);

  const storeBundle = buildSocialShareBundle(BASE_STORE, { kind: 'store' });
  const catalogNative = buildNativeSharePayload({
    bundle: storeBundle,
    shareScope: 'catalog',
    shareUrl: 'https://catavor.com/dfauna',
  });
  assert.equal(catalogNative.url, 'https://catavor.com/dfauna');
  assert.equal(catalogNative.text.includes('catavor.com'), false);
  assert.match(catalogNative.text, /Buka katalog resmi:$/);

  const aboutNative = buildNativeSharePayload({
    bundle: storeBundle,
    shareScope: 'about',
    shareUrl: 'https://catavor.com/dfauna/about',
  });
  assert.equal(aboutNative.url, 'https://catavor.com/dfauna/about');
  assert.equal(aboutNative.title, 'Tentang DFauna Studio & Kurasi — Profil Resmi');
  assert.equal(aboutNative.text.includes('https://'), false);
  assert.match(aboutNative.text, /DFauna Studio & Kurasi/);

  const filteredNative = buildNativeSharePayload({
    bundle: storeBundle,
    shareScope: 'filtered',
    shareUrl: 'https://catavor.com/dfauna?type=plant',
    filterSummaryText: 'Tipe: Tanaman',
  });
  assert.equal(filteredNative.url, 'https://catavor.com/dfauna?type=plant');
  assert.equal(filteredNative.title, 'DFauna Studio & Kurasi — Pilihan Terkurasi');
  assert.equal(filteredNative.text.includes('https://'), false);
  assert.match(filteredNative.text, /Filter aktif: Tipe: Tanaman/);
});

test('resolveShareCardTheme maps storefront palette, custom accent, and surface style radii accurately', () => {
  const atelierElevated = resolveShareCardTheme('atelier', {
    palette: 'atelier',
    accent_color: '#224228',
    surface_style: 'elevated',
    font_pairing: 'editorial',
  });
  assert.equal(atelierElevated.isDark, false);
  assert.equal(atelierElevated.bgDeep, '#faf6f0');
  assert.equal(atelierElevated.cardRadius, 40);
  assert.match(atelierElevated.headingFont, /Cormorant Garamond/i);

  const velvetSharp = resolveShareCardTheme('velvet', {
    palette: 'velvet',
    surface_style: 'sharp',
    font_pairing: 'swiss',
  });
  assert.equal(velvetSharp.isDark, true);
  assert.equal(velvetSharp.bgDeep, '#130b0f');
  assert.equal(velvetSharp.cardRadius, 10);
  assert.equal(velvetSharp.pillRadius, 8);

  const risoTheme = resolveShareCardTheme('risograph', {
    palette: 'risograph',
    accent_color: '#a81054',
    surface_style: 'risograph',
    canvas_bg: 'dots',
    font_pairing: 'studio',
  });
  assert.equal(risoTheme.config.surface_style, 'risograph');
  assert.equal(risoTheme.config.canvas_bg, 'dots');
  assert.equal(risoTheme.cardRadius, 10);
  assert.equal(risoTheme.avatarRadiusRatio, 0.14);

  const kraftTab = resolveShareCardTheme('kraft', {
    palette: 'kraft',
    surface_style: 'notebook-tab',
    canvas_bg: 'grain',
    font_pairing: 'sketch',
  });
  assert.equal(kraftTab.config.surface_style, 'notebook-tab');
  assert.equal(kraftTab.cardRadius, 20);
  assert.equal(kraftTab.avatarRadiusRatio, 0.22);

  const crayonTheme = resolveShareCardTheme('crayon', {
    palette: 'crayon',
    surface_style: 'crayon',
    canvas_bg: 'crayon-strokes',
    font_pairing: 'playful',
  });
  assert.equal(crayonTheme.cardRadius, 32);
  assert.equal(crayonTheme.avatarRadiusRatio, 0.34);

  const sketchTheme = resolveShareCardTheme('blueprint', {
    palette: 'blueprint',
    surface_style: 'sketch',
    canvas_bg: 'notebook',
    font_pairing: 'studio',
  });
  assert.equal(sketchTheme.isDark, true);
  assert.equal(sketchTheme.cardRadius, 24);
  assert.equal(sketchTheme.avatarRadiusRatio, 0.48);
});

test('resolveStoreStorySubtitle returns neutral single-line copy without truncation', () => {
  const subtitle = resolveStoreStorySubtitle();
  assert.equal(subtitle, 'Jelajahi koleksi lengkap & informasi resmi kami');
  assert.equal(subtitle.includes('...'), false);
  assert.equal(EMOJI_REGEX.test(subtitle), false);
});

function parseColorRgba(color: string): [number, number, number, number] {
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
  if (!m) throw new Error(`Unsupported color: ${color}`);
  return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] !== undefined ? Number(m[4]) : 1];
}

function blendRgb(fg: string, bg: string): [number, number, number] {
  const [fr, fgG, fb, fa] = parseColorRgba(fg);
  const [br, bgG, bb] = parseColorRgba(bg);
  return [
    Math.round(fr * fa + br * (1 - fa)),
    Math.round(fgG * fa + bgG * (1 - fa)),
    Math.round(fb * fa + bb * (1 - fa)),
  ];
}

function storyContrast(c1: string | [number, number, number], c2: string | [number, number, number]): number {
  const lum = (c: string | [number, number, number]) => {
    const [r, g, b] = Array.isArray(c) ? c : parseColorRgba(c).slice(0, 3);
    const [rl, gl, bl] = [r, g, b].map((v) => {
      const n = v / 255;
      return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
  };
  const l1 = lum(c1);
  const l2 = lum(c2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test('resolveShareCardTheme achieves >= 4.5:1 WCAG AA contrast across all 7 curated palettes including Blush Porcelain and Obsidian Carbon', () => {
  for (const palette of PUBLIC_PALETTES) {
    const t = resolveShareCardTheme(palette.id, {
      palette: palette.id,
      accent_color: '',
      surface_style: 'elevated',
      font_pairing: 'editorial',
    });
    const badgeBg = blendRgb(t.accentTintBg, t.bgCard);
    assert.ok(
      storyContrast(t.badgeText, badgeBg) >= 4.5,
      `${palette.id}: Story badgeText over accentTintBg contrast < 4.5`,
    );
    assert.ok(
      storyContrast(t.onPrimary, t.primary) >= 4.5,
      `${palette.id}: Story URL pill onPrimary vs primary contrast < 4.5`,
    );
    assert.ok(
      storyContrast(t.primary, t.bgCard) >= 4.5,
      `${palette.id}: Story price primary vs bgCard contrast < 4.5`,
    );
    assert.ok(
      storyContrast(t.primary, t.bgSubtle) >= 4.5,
      `${palette.id}: Story CTA link primary vs bgSubtle contrast < 4.5`,
    );
  }

  const blush = resolveShareCardTheme('pastel', { palette: 'pastel' });
  assert.equal(blush.bgDeep, '#fdf6f7');
  assert.equal(blush.primary, '#a61d4c');

  const obsidian = resolveShareCardTheme('obsidian', { palette: 'obsidian' });
  assert.equal(obsidian.isDark, true);
  assert.equal(obsidian.bgDeep, '#0c0c0e');
  assert.equal(obsidian.primary, '#d4b08c');
});
