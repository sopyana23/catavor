import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildPurchaseActionCopy,
  formatMarketplacePlatformPreview,
  getMarketplaceCardLabel,
  type PurchaseProductType,
} from './purchaseActionConfig.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../../..');

const ALL_PRODUCT_TYPES: PurchaseProductType[] = [
  'physical',
  'food',
  'service',
  'digital',
  'fauna',
  'plant',
  'property',
];

test('every catalog type uses concise uniform Rekber Syariah title and description', () => {
  for (const type of ALL_PRODUCT_TYPES) {
    const cfg = buildPurchaseActionCopy(type);
    assert.equal(cfg.rekberTitle, 'Order via Rekber Syariah', `type=${type} rekberTitle`);
    assert.equal(cfg.rekberSubtitle, 'Gunakan rekening bersama syariah', `type=${type} rekberSubtitle`);
  }
});

test('custom rekberPartnerName is respected cleanly', () => {
  const cfg = buildPurchaseActionCopy('food', 'Rekber Amanah');
  assert.equal(cfg.rekberTitle, 'Order via Rekber Amanah');
  assert.equal(cfg.rekberSubtitle, 'Gunakan rekening bersama Rekber Amanah');
});

test('marketplace platform preview condenses long lists cleanly', () => {
  assert.equal(
    formatMarketplacePlatformPreview([{ platform: 'Shopee' }, { platform: 'Tokopedia' }]),
    'Shopee, Tokopedia',
  );
  assert.equal(
    formatMarketplacePlatformPreview([
      { platform: 'Shopee' },
      { platform: 'Tokopedia' },
      { platform: 'Lazada' },
      { platform: 'Blibli' },
      { platform: 'TikTok Shop' },
    ]),
    'Shopee, Tokopedia, Lazada +2 lainnya',
  );
});

test('marketplace card labels are concise and never include verbose sub-descriptions', () => {
  assert.equal(getMarketplaceCardLabel('Tokopedia', 'physical'), 'Beli di Tokopedia');
  assert.equal(getMarketplaceCardLabel('Shopee', 'food'), 'Beli di Shopee');
  assert.equal(getMarketplaceCardLabel('Fiverr', 'service'), 'Order di Fiverr');
});

test('Desktop, Tablet, and Mobile purchase modals remove verbose marketplace card sub-descriptions and wire scrollable list class', () => {
  const modalFiles = [
    'frontend/desktop/src/views/DesktopPublicOverlayModals.tsx',
    'frontend/tablet/src/components/TabletProductDetailView.tsx',
    'frontend/mobile/src/components/mobile/MobileProductDetailView.tsx',
  ];
  for (const relPath of modalFiles) {
    const content = fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
    assert.equal(
      content.includes('Buka halaman produk resmi di'),
      false,
      `${relPath} still renders verbose marketplace card description`,
    );
    assert.equal(
      content.includes('Buka transaksi resmi kami di'),
      false,
      `${relPath} still renders verbose single marketplace description`,
    );
    assert.equal(
      content.includes('Buka profil / lapak jasa resmi kami di'),
      false,
      `${relPath} still renders verbose service marketplace description`,
    );
    assert.ok(
      content.includes('catavor-purchase-marketplace-list'),
      `${relPath} must use catavor-purchase-marketplace-list for professional scrollable marketplace list`,
    );
  }
});
