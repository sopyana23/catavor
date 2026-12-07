import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSocialShareBundle,
  formatRupiahAmount,
  resolveShareAttribution,
  type ShareStoreContext,
} from './shareMessageTemplates.ts';
import { resolveShareCardTheme, resolveStoreStorySubtitle } from './shareCardCanvas.ts';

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
  assert.equal(freeBundle.nativeShareData.text, expectedExact);
  assert.equal(freeBundle.nativeShareData.url, undefined);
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
  assert.match(bizBundle.nativeShareData.text, /Buka katalog resmi: https:\/\/dfauna\.id$/);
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
});

test('resolveStoreStorySubtitle returns neutral single-line copy without truncation', () => {
  const subtitle = resolveStoreStorySubtitle();
  assert.equal(subtitle, 'Jelajahi koleksi lengkap & informasi resmi kami');
  assert.equal(subtitle.includes('...'), false);
  assert.equal(EMOJI_REGEX.test(subtitle), false);
});
