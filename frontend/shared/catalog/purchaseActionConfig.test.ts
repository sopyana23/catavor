import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildAutomotiveDirectWAMessage,
  buildDirectWAMessageForItem,
  buildPurchaseActionCopy,
  formatMarketplacePlatformPreview,
  getMarketplaceCardLabel,
  isItemRekberOptInEnabled,
  resolvePurchaseChannelState,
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

test('automotive action copy, WA message, and rekber opt-in adapt cleanly to transaction_type and status', () => {
  const defaultSale = buildPurchaseActionCopy('automotive');
  assert.equal(defaultSale.fullLabel, 'Pesan / Tanya Unit');
  assert.equal(defaultSale.directActionTitle, 'WA Langsung Penjual / Dealer');

  const rental = buildPurchaseActionCopy('automotive', 'Rekber Syariah', { transaction_type: 'Sewa / Rental', conservation_status: 'Tersedia' });
  assert.equal(rental.fullLabel, 'Sewa Sekarang');
  assert.equal(rental.modalTitle, 'Pilih Jalur Penyewaan');
  assert.equal(rental.rekberTitle, 'Sewa via Rekber Syariah');

  const booked = buildPurchaseActionCopy('automotive', 'Rekber Syariah', { transaction_type: 'Jual & Kredit', conservation_status: 'Ter-Booking' });
  assert.equal(booked.fullLabel, 'Tanya Status Unit');
  assert.equal(booked.modalTitle, 'Unit Sedang Ter-Booking');

  const sold = buildPurchaseActionCopy('automotive', 'Rekber Syariah', { transaction_type: 'Jual (Cash)', conservation_status: 'Terjual' });
  assert.equal(sold.fullLabel, 'Tanya Unit Serupa');
  assert.equal(sold.modalTitle, 'Unit Sudah Terjual');

  const rented = buildPurchaseActionCopy('automotive', 'Rekber Syariah', { transaction_type: 'Sewa / Rental', conservation_status: 'Disewakan' });
  assert.equal(rented.fullLabel, 'Tanya Jadwal Kosong');
  assert.equal(rented.modalTitle, 'Unit Sedang Disewakan');

  const indent = buildPurchaseActionCopy('automotive', 'Rekber Syariah', { transaction_type: 'Pre-Order / Indent', conservation_status: 'Tersedia' });
  assert.equal(indent.fullLabel, 'Pesan / Tanya Indent');

  const overKredit = buildPurchaseActionCopy('automotive', 'Rekber Syariah', { transaction_type: 'Over Kredit', conservation_status: 'Tersedia' });
  assert.equal(overKredit.fullLabel, 'Tanya Over Kredit');

  assert.equal(isItemRekberOptInEnabled({ product_type: 'automotive', attributes: {}, detailed_info: {} }), false);
  assert.equal(isItemRekberOptInEnabled({ product_type: 'automotive', detailed_info: { enable_wa_rekber: true } }), true);
  assert.equal(isItemRekberOptInEnabled({ product_type: 'automotive', detailed_info: { enable_wa_rekber: false } }), false);
  assert.equal(isItemRekberOptInEnabled({ product_type: 'property', detailed_info: { enable_wa_rekber: true } }), false);
  assert.equal(isItemRekberOptInEnabled({ product_type: 'physical', attributes: {}, detailed_info: {} }), true);

  const rentalMsg = buildAutomotiveDirectWAMessage(
    { name: 'Innova Zenix', conservation_status: 'Tersedia', attributes: { transaction_type: 'Sewa / Rental', rental_scheme: 'Dengan Supir' } },
    'Dealer Uji',
    'Rp 450.000 / hari',
  );
  assert.match(rentalMsg, /menyewa unit/i);
  assert.match(rentalMsg, /Dengan Supir/);

  const bookedMsg = buildAutomotiveDirectWAMessage(
    { name: 'Avanza 2022', conservation_status: 'Ter-Booking', attributes: { transaction_type: 'Jual (Cash)' } },
    'Dealer Uji',
    'Rp 195.000.000',
  );
  assert.match(bookedMsg, /Ter-Booking/);

  // Service rental statuses (Sedang Disewa & Ter-Booking)
  const svcRented = buildPurchaseActionCopy('service', 'Rekber Syariah', { conservation_status: 'Sedang Disewa' });
  assert.equal(svcRented.fullLabel, 'Tanya Jadwal Kosong');
  assert.equal(svcRented.modalTitle, 'Unit Sedang Disewa');
  const svcBooked = buildPurchaseActionCopy('service', 'Rekber Syariah', { conservation_status: 'Ter-Booking' });
  assert.equal(svcBooked.fullLabel, 'Tanya Status Jadwal');
  assert.equal(svcBooked.modalTitle, 'Jadwal / Unit Ter-Booking');
  const svcReady = buildPurchaseActionCopy('service', 'Rekber Syariah', { conservation_status: 'Ready Stock' });
  assert.equal(svcReady.fullLabel, 'Pesan Layanan');
});

test('resolvePurchaseChannelState bypasses modal when exactly 1 channel exists across all 8 catalog types', () => {
  const baseSettings = { enable_wa_direct: true, enable_wa_rekber: true };
  const basePlatform = { rekber_enabled: '1' };

  // Automotive default (rekber opt-in omitted, legacy link hidden) -> single direct_wa
  const autoSingle = resolvePurchaseChannelState({
    item: {
      product_type: 'automotive',
      attributes: { enable_wa_direct: true },
      detailed_info: { purchase_links: [{ platform: 'Tokopedia', url: 'https://example.test/x' }] },
    },
    settings: baseSettings,
    platformSettings: basePlatform,
    hasPhone: true,
  });
  assert.equal(autoSingle.totalOptionCount, 1);
  assert.equal(autoSingle.singleActionKind, 'direct_wa');

  // Physical with only WA direct enabled (rekber off, no links) -> single direct_wa
  const physDirectOnly = resolvePurchaseChannelState({
    item: { product_type: 'physical', detailed_info: { enable_wa_direct: true, enable_wa_rekber: false } },
    settings: baseSettings,
    platformSettings: basePlatform,
    hasPhone: true,
  });
  assert.equal(physDirectOnly.totalOptionCount, 1);
  assert.equal(physDirectOnly.singleActionKind, 'direct_wa');

  // Service with only Rekber enabled -> single rekber
  const svcRekberOnly = resolvePurchaseChannelState({
    item: { product_type: 'service', detailed_info: { enable_wa_direct: false, enable_wa_rekber: true } },
    settings: baseSettings,
    platformSettings: basePlatform,
    hasPhone: true,
  });
  assert.equal(svcRekberOnly.totalOptionCount, 1);
  assert.equal(svcRekberOnly.singleActionKind, 'rekber');

  // Food with no phone and 1 marketplace link -> single marketplace
  const foodLinkOnly = resolvePurchaseChannelState({
    item: { product_type: 'food', detailed_info: { purchase_links: [{ platform: 'Shopee', url: 'https://shopee.co.id/x' }] } },
    settings: baseSettings,
    platformSettings: basePlatform,
    hasPhone: false,
  });
  assert.equal(foodLinkOnly.totalOptionCount, 1);
  assert.equal(foodLinkOnly.singleActionKind, 'marketplace');

  // Property with WA direct + 1 portal link -> 2 options -> opens modal (null)
  const propTwoOpts = resolvePurchaseChannelState({
    item: { product_type: 'property', detailed_info: { purchase_links: [{ platform: 'Rumah123', url: 'https://rumah123.com/x' }] } },
    settings: baseSettings,
    platformSettings: basePlatform,
    hasPhone: true,
  });
  assert.equal(propTwoOpts.totalOptionCount, 2);
  assert.equal(propTwoOpts.singleActionKind, null);

  // Automotive with WA direct + Rekber opted in -> 2 options -> opens modal (null)
  const autoTwoOpts = resolvePurchaseChannelState({
    item: { product_type: 'automotive', detailed_info: { enable_wa_direct: true, enable_wa_rekber: true } },
    settings: baseSettings,
    platformSettings: basePlatform,
    hasPhone: true,
  });
  assert.equal(autoTwoOpts.totalOptionCount, 2);
  assert.equal(autoTwoOpts.singleActionKind, null);

  // No channels -> 0 options -> null (fallback empty notice modal)
  const noOpts = resolvePurchaseChannelState({
    item: { product_type: 'physical', detailed_info: { enable_wa_direct: false, enable_wa_rekber: false } },
    settings: baseSettings,
    platformSettings: basePlatform,
    hasPhone: false,
  });
  assert.equal(noOpts.totalOptionCount, 0);
  assert.equal(noOpts.singleActionKind, null);

  // Shared direct WA message builder produces contextual text for service with hours
  const svcMsg = buildDirectWAMessageForItem({
    item: {
      name: 'Towing 24 Jam',
      product_type: 'service',
      attributes: { service_hours: 'Siaga 24 Jam', service_area: 'Jabodetabek' },
    },
    storeTitle: 'Bintang Towing',
    priceText: 'Mulai dari Rp 350.000',
  });
  assert.match(svcMsg, /Siaga 24 Jam/);
  assert.match(svcMsg, /Jabodetabek/);
  assert.match(svcMsg, /Mulai dari Rp 350\.000/);
});
