import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveCookieBannerCopy,
  resolveCookieBannerSurfaceTokens,
} from './cookieBannerTheme.ts';

test('Official Catavor portal keeps Catavor copy and default non-storefront styling', () => {
  const copyWithAds = resolveCookieBannerCopy({
    isPublicCatalog: false,
    storeTitle: 'DFauna Studio',
    storePlan: 'pro_business',
    adsAllowedHere: true,
  });
  assert.equal(copyWithAds.brandingMode, 'platform');
  assert.match(copyWithAds.body, /^Catavor menggunakan cookie esensial/);

  const copyNoAds = resolveCookieBannerCopy({
    isPublicCatalog: false,
    adsAllowedHere: false,
  });
  assert.equal(copyNoAds.brandingMode, 'platform');
  assert.match(copyNoAds.body, /^Catavor menggunakan cookie esensial/);
  assert.doesNotMatch(copyNoAds.body, /iklan/);

  const surface = resolveCookieBannerSurfaceTokens({
    isPublicCatalog: false,
    isDark: false,
    surfaceStyle: 'elevated',
  });
  assert.equal(surface.useStorefrontTheme, false);
  assert.equal(surface.primaryBtnBg, '#1d4ed8');
  assert.equal(surface.borderRadius, '0.85rem');
});

test('Public catalog copy follows tier policy: Free=Catavor, Pro Starter=Store (didukung Catavor), Pro Business/Custom Domain=100% white-label', () => {
  // Free with ads active
  const freeWithAds = resolveCookieBannerCopy({
    isPublicCatalog: true,
    storeTitle: 'Warung Kopi Nusantara',
    storePlan: 'free',
    adsAllowedHere: true,
  });
  assert.equal(freeWithAds.brandingMode, 'free-store');
  assert.match(freeWithAds.body, /^Catavor menggunakan cookie esensial/);
  assert.match(freeWithAds.body, /etalase paket gratis/);

  // Free without ads (e.g. GA only) omits free-tier ad mention
  const freeNoAds = resolveCookieBannerCopy({
    isPublicCatalog: true,
    storeTitle: 'Warung Kopi Nusantara',
    storePlan: 'free',
    adsAllowedHere: false,
  });
  assert.equal(freeNoAds.brandingMode, 'free-store');
  assert.match(freeNoAds.body, /^Catavor menggunakan cookie esensial/);
  assert.doesNotMatch(freeNoAds.body, /iklan/);

  // Pro Starter: store name + "didukung Catavor", NO ad copy
  const proStarter = resolveCookieBannerCopy({
    isPublicCatalog: true,
    storeTitle: 'DFauna Studio & Kurasi',
    storePlan: 'pro_starter',
    adsAllowedHere: false,
  });
  assert.equal(proStarter.brandingMode, 'pro-starter-store');
  assert.match(proStarter.body, /^DFauna Studio & Kurasi \(didukung Catavor\) menggunakan cookie esensial/);
  assert.doesNotMatch(proStarter.body, /iklan|paket gratis/i);

  // Pro Business: pure store name, ZERO Catavor mention, ZERO ad copy
  const proBiz = resolveCookieBannerCopy({
    isPublicCatalog: true,
    storeTitle: 'DFauna Studio & Kurasi',
    storePlan: 'pro_business',
    adsAllowedHere: false,
  });
  assert.equal(proBiz.brandingMode, 'white-label-store');
  assert.match(proBiz.body, /^DFauna Studio & Kurasi menggunakan cookie esensial/);
  assert.doesNotMatch(proBiz.body, /catavor|iklan|paket gratis/i);

  // Custom Domain: always 100% white-label even if plan falls back
  const customDomain = resolveCookieBannerCopy({
    isPublicCatalog: true,
    storeTitle: 'Studio Keramik Jogja',
    storePlan: 'pro_starter',
    isCustomDomain: true,
    adsAllowedHere: false,
  });
  assert.equal(customDomain.brandingMode, 'white-label-store');
  assert.match(customDomain.body, /^Studio Keramik Jogja menggunakan cookie esensial/);
  assert.doesNotMatch(customDomain.body, /catavor|iklan/i);
});

test('Public catalog cookie banner adapts to all 5 dynamic surface_style presets and uses --primary / --on-primary', () => {
  const elevated = resolveCookieBannerSurfaceTokens({ isPublicCatalog: true, surfaceStyle: 'elevated' });
  assert.equal(elevated.useStorefrontTheme, true);
  assert.equal(elevated.borderRadius, '1.15rem');
  assert.equal(elevated.buttonRadius, '999px');
  assert.equal(elevated.iconRadius, '999px');
  assert.equal(elevated.primaryBtnBg, 'var(--primary, #1d4ed8)');
  assert.equal(elevated.primaryBtnColor, 'var(--on-primary, #ffffff)');

  const sharp = resolveCookieBannerSurfaceTokens({ isPublicCatalog: true, surfaceStyle: 'sharp' });
  assert.equal(sharp.borderRadius, '4px');
  assert.equal(sharp.buttonRadius, '4px');
  assert.equal(sharp.boxShadow, 'none');

  const hairline = resolveCookieBannerSurfaceTokens({ isPublicCatalog: true, surfaceStyle: 'hairline' });
  assert.equal(hairline.borderRadius, '0.75rem');
  assert.equal(hairline.buttonRadius, '0.5rem');

  const glass = resolveCookieBannerSurfaceTokens({ isPublicCatalog: true, surfaceStyle: 'glass' });
  assert.equal(glass.borderRadius, '1rem');
  assert.equal(glass.backdropFilter, 'blur(18px)');

  const def = resolveCookieBannerSurfaceTokens({ isPublicCatalog: true, surfaceStyle: 'default' });
  assert.equal(def.borderRadius, '0.85rem');
  assert.equal(def.buttonRadius, '0.6rem');
});
