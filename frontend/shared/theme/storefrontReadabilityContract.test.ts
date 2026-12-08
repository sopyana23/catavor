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
