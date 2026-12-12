import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../../..');

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

test('public product card status and category badges never apply ellipsis clipping', () => {
  const cardTsx = readRepoFile('frontend/shared/catalog/SharedPublicProductCard.tsx');
  assert.ok(cardTsx.includes('catavor-product-card__status-text'));
  assert.equal(/status-pill[\s\S]{0,240}textOverflow:\s*'ellipsis'/.test(cardTsx), false);

  const cardCss = readRepoFile('frontend/shared/catalog/publicProductCard.css');
  const statusPillBlock = cardCss.match(/\.catavor-product-card__status-pill\s*\{[\s\S]*?\}/)?.[0] || '';
  assert.ok(statusPillBlock.includes('white-space: normal'));
  assert.equal(statusPillBlock.includes('text-overflow: ellipsis'), false);
  assert.equal(statusPillBlock.includes('overflow: hidden'), false);

  const categoryBlock = cardCss.match(/\.catavor-product-card__category\s*\{[\s\S]*?\}/)?.[0] || '';
  assert.ok(categoryBlock.includes('white-space: normal'));
  assert.equal(categoryBlock.includes('text-overflow: ellipsis'), false);
});

test('compact card status pills are calibrated for every artistic surface and monochrome palette', () => {
  const engineCss = readRepoFile('frontend/shared/theme/modularStorefrontEngine.css');
  const compactIdx = engineCss.indexOf('@container product-card (inline-size < 208px)');
  assert.ok(compactIdx > -1);
  const compactSection = engineCss.slice(compactIdx);
  for (const selector of [
    '[data-surface="risograph"] .catavor-product-card__status-pill',
    '[data-surface="crayon"] .catavor-product-card__status-pill',
    '[data-surface="sketch"] .catavor-product-card__status-pill',
    '[data-surface="notebook-tab"] .catavor-product-card__status-pill',
    '[data-theme="monochrome"]',
  ]) {
    assert.ok(compactSection.includes(selector), `missing compact calibration for ${selector}`);
  }
});

test('storefrontAboutLayouts uses adaptive auto-fit social grid so narrow mobile/sidebar rails never crush handles', () => {
  const aboutCss = readRepoFile('frontend/shared/theme/storefrontAboutLayouts.css');
  const socialCompactBlock = aboutCss.match(/\.catavor-social-grid--compact\s*\{[\s\S]*?\}/)?.[0] || '';
  assert.ok(socialCompactBlock.includes('repeat(auto-fit, minmax(min(100%, 240px), 1fr))'));
  assert.equal(socialCompactBlock.includes('repeat(2, minmax(0, 1fr))'), false);
});

test('OfficialWebsiteCard and SocialMediaSection never apply ellipsis truncation across Desktop, Tablet, and Mobile', () => {
  const aboutFiles = [
    'frontend/desktop/src/components/StorefrontAboutCards.tsx',
    'frontend/tablet/src/components/TabletAboutComponents.tsx',
    'frontend/mobile/src/components/mobile/MobileStoreSettingsBuilders.tsx',
  ];
  for (const relPath of aboutFiles) {
    const content = readRepoFile(relPath);
    const websiteStart = content.indexOf('export function OfficialWebsiteCard');
    const websiteSlice = content.slice(websiteStart, websiteStart + 2500);
    assert.equal(websiteSlice.includes("textOverflow: 'ellipsis'"), false, `${relPath} OfficialWebsiteCard still has ellipsis`);
    assert.ok(websiteSlice.includes("overflowWrap: 'anywhere'"), `${relPath} OfficialWebsiteCard missing anywhere wrap`);

    const socialStart = content.indexOf('export function SocialMediaSection');
    const socialSlice = content.slice(socialStart, socialStart + 6200);
    assert.equal(socialSlice.includes("textOverflow: 'ellipsis'"), false, `${relPath} SocialMediaSection still has ellipsis`);
    assert.ok(socialSlice.includes("overflowWrap: 'anywhere'"), `${relPath} SocialMediaSection missing anywhere wrap`);
  }
});

test('catalog grids never mount unconditional empty AdSense grid-column wrappers that create orphan rows', () => {
  const catalogFiles = [
    'frontend/desktop/src/views/DesktopStorefrontCatalogView.tsx',
    'frontend/tablet/src/components/TabletStoreCatalog.tsx',
    'frontend/mobile/src/components/mobile/MobileStorefrontCatalogView.tsx',
  ];
  for (const relPath of catalogFiles) {
    const content = readRepoFile(relPath);
    assert.equal(
      /<div\s+style=\{\{\s*gridColumn:\s*'1 \/ -1'/.test(content),
      false,
      `${relPath} must pass gridColumn: '1 / -1' directly on <AdSenseUnit> so null ads never inject empty grid tracks`,
    );
    assert.ok(
      content.includes("gridColumn: '1 / -1'"),
      `${relPath} should keep gridColumn: '1 / -1' directly on <AdSenseUnit> for active Free-tier infeed slots`,
    );
  }
});

test('desktop showcase, horizontal scale presets, cover ratios, ornaments on cover, and mobile-column studio hint stay wired', () => {
  const engineCss = readRepoFile('frontend/shared/theme/modularStorefrontEngine.css');
  assert.ok(engineCss.includes('minmax(min(460px, 100%), 1fr)'), 'showcase & horizontal standard must guarantee 2-col separation at 1440px');
  assert.ok(engineCss.includes('[data-cover-ratio="standard"]'), 'cover_ratio="standard" must explicitly enforce 3 / 1 even on compact hero');
  assert.ok(engineCss.includes(':root[data-ornament="crayon-ribbon"] .desktop-store-showcase::before'), 'top hero ornaments must override cover ::before rule');

  const desktopCss = readRepoFile('frontend/desktop/src/styles/publicStorefront.css');
  const tabletCss = readRepoFile('frontend/tablet/src/styles/tabletPublicStorefront.css');
  assert.ok(desktopCss.includes(':not([data-ornament="crayon-ribbon"])'), 'desktop cover rule must not suppress explicit ornaments');
  assert.ok(tabletCss.includes(':not([data-ornament="crayon-ribbon"])'), 'tablet cover rule must not suppress explicit ornaments');

  const studioTsx = readRepoFile('frontend/shared/theme/SharedThemeStudioPanel.tsx');
  assert.ok(studioTsx.includes('data-testid="mobile-columns-scope-hint"'), 'Theme Studio must clarify Kolom di Layar HP scope on Desktop/Tablet');
  assert.ok(studioTsx.includes('data-preview-viewport-toggle='), 'Theme Studio must provide Desktop/HP preview viewport switcher');
  assert.ok(studioTsx.includes('data-preview-phone-frame='), 'Theme Studio HP preview must wrap Hero + Grid inside a true narrow phone viewport frame');
});

test('theme save handlers across Desktop, Tablet, and Mobile commit only after server confirmation and invalidate caches cleanly', () => {
  const handlers = [
    {
      relPath: 'frontend/desktop/src/actions/desktopDeferredActions.ts',
      fnMarker: 'export async function runHandleThemeSelect(',
    },
    {
      relPath: 'frontend/mobile/src/actions/mobileDeferredActions.ts',
      fnMarker: 'export async function runHandleThemeSelect(',
    },
    {
      relPath: 'frontend/tablet/src/components/TabletStoreSettingsView.tsx',
      fnMarker: 'const handleThemeSelect = async (',
    },
  ];

  for (const { relPath, fnMarker } of handlers) {
    const content = readRepoFile(relPath);
    const start = content.indexOf(fnMarker);
    assert.ok(start > -1, `${relPath} missing ${fnMarker}`);
    const body = content.slice(start, start + 2600);

    const fetchIdx = body.indexOf('/stores/update');
    const setSettingsIdx = body.indexOf('setSettingsForm(');
    assert.ok(fetchIdx > -1, `${relPath} missing /stores/update call`);
    assert.ok(setSettingsIdx > fetchIdx, `${relPath} must commit settingsForm only after /stores/update succeeds (no fake-clean rollback drift)`);

    assert.ok(body.includes('invalidateStoreProfileCache('), `${relPath} must invalidate store profile cache after theme save`);
    assert.ok(body.includes("res.status === 401"), `${relPath} must handle HTTP 401 session expiry`);
    assert.ok(body.includes("'error'"), `${relPath} must surface an error toast on failed theme save`);
    assert.equal(body.includes('disimpan secara lokal!'), false, `${relPath} must never lie about local-only save on network error`);
    assert.equal(body.includes('diterapkan secara lokal!'), false, `${relPath} must never lie about local-only apply on network error`);
  }

  const tabletRouting = readRepoFile('frontend/tablet/src/hooks/useTabletLifecycleAndRouting.ts');
  assert.ok(
    tabletRouting.includes('themeConfig: storeInfo?.theme_config'),
    'Tablet routing theme sync must forward storeInfo.theme_config on Admin -> Public Storefront switch',
  );
  assert.ok(
    tabletRouting.includes('newThemeConfig?: Record<string, unknown> | null'),
    'Tablet handleThemeChange must sync theme_config in addition to legacy storeTheme',
  );
});

test('Free promo banner renders cleanly below the product grid and above attribution footer across Desktop, Tablet, and Mobile', () => {
  const specs = [
    { relPath: 'frontend/desktop/src/views/DesktopStorefrontCatalogView.tsx', gridMarker: 'className="fauna-grid"' },
    { relPath: 'frontend/tablet/src/components/TabletStoreCatalog.tsx', gridMarker: 'className="tablet-catalog-grid"' },
    { relPath: 'frontend/mobile/src/components/mobile/MobileStorefrontCatalogView.tsx', gridMarker: 'className="mobile-list-grid"' },
  ];
  for (const { relPath, gridMarker } of specs) {
    const content = readRepoFile(relPath);
    const gridIdx = content.indexOf(gridMarker);
    const promoIdx = content.indexOf('<StorefrontFreePromoBanner');
    const footerIdx = content.indexOf('<StorefrontAttributionFooter');
    assert.ok(gridIdx > -1, `${relPath} missing ${gridMarker}`);
    assert.ok(promoIdx > gridIdx, `${relPath} must mount <StorefrontFreePromoBanner> after product grid`);
    assert.ok(footerIdx > promoIdx, `${relPath} must mount <StorefrontFreePromoBanner> before <StorefrontAttributionFooter>`);
  }
});
