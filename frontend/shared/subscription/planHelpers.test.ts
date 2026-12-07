import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDefaultFeaturesFromQuotas,
  formatStorageQuota,
  getPlanFeaturesList,
  resolvePlanHighlight,
  resolvePlanPricing,
  validatePlanEditorDraft,
} from './planHelpers.ts';

test('resolvePlanPricing handles regular, active promo, expired promo, and free plans', () => {
  const now = Date.UTC(2026, 11, 1, 10, 0, 0);

  // Active promo
  const active = resolvePlanPricing(
    {
      code: 'pro_starter',
      price_monthly: 50000,
      promo_price_monthly: 30000,
      promo_label: 'Diskon Launch',
      promo_starts_at: new Date(now - 3600_000).toISOString(),
      promo_ends_at: new Date(now + 3600_000).toISOString(),
    },
    now
  );
  assert.equal(active.hasActivePromo, true);
  assert.equal(active.effectivePrice, 30000);
  assert.equal(active.compareAtPrice, 50000);
  assert.equal(active.discountPercent, 40);
  assert.equal(active.savingsAmount, 20000);
  assert.equal(active.promoBadge, 'Diskon Launch');

  // Expired promo automatically falls back to base price without strikethrough
  const expired = resolvePlanPricing(
    {
      code: 'pro_starter',
      price_monthly: 50000,
      promo_price_monthly: 30000,
      promo_starts_at: new Date(now - 7200_000).toISOString(),
      promo_ends_at: new Date(now - 1000).toISOString(),
    },
    now
  );
  assert.equal(expired.hasActivePromo, false);
  assert.equal(expired.effectivePrice, 50000);
  assert.equal(expired.compareAtPrice, 0);

  // Free plan never resolves promo or non-zero price
  const free = resolvePlanPricing({
    code: 'free',
    price_monthly: 0,
    promo_price_monthly: 10000,
  });
  assert.equal(free.effectivePrice, 0);
  assert.equal(free.hasActivePromo, false);
});

test('formatStorageQuota & getPlanFeaturesList fallback cleanly', () => {
  assert.equal(formatStorageQuota(100 * 1024 * 1024), '100 MB');
  assert.equal(formatStorageQuota(2 * 1024 * 1024 * 1024), '2 GB');
  assert.equal(formatStorageQuota(1536 * 1024 * 1024), '1.5 GB');

  const custom = getPlanFeaturesList({
    code: 'pro_business',
    max_items: -1,
    storage_limit_bytes: 10 * 1024 * 1024 * 1024,
    max_images_per_item: 10,
    has_custom_domain: true,
    has_verified_badge: true,
    has_priority_search: true,
    has_priority_support: true,
    features: [{ label: 'Keuntungan Kustom', highlight: true, included: true }],
  });
  assert.equal(custom.length, 1);
  assert.equal(custom[0].label, 'Keuntungan Kustom');

  const fallback = buildDefaultFeaturesFromQuotas({
    code: 'pro_business',
    max_items: -1,
    storage_limit_bytes: 10 * 1024 * 1024 * 1024,
    max_images_per_item: 10,
    has_custom_domain: true,
  });
  assert.ok(fallback.some((f) => f.label.includes('Unlimited')));
  assert.ok(fallback.some((f) => f.label.includes('WebP otomatis')));
  assert.ok(!fallback.some((f) => /\b(MB|GB)\s+Storage\b/i.test(f.label)));
});

test('validatePlanEditorDraft blocks anti-zero-price and invalid promo ranges', () => {
  assert.ok(
    validatePlanEditorDraft({
      code: 'pro_starter',
      name: 'Pro Starter',
      description: 'Deskripsi paket yang valid.',
      priceMonthly: 0,
      promoEnabled: false,
      promoPriceMonthly: 0,
      isUnlimitedItems: false,
      maxItems: 150,
      storageMB: 2048,
      maxImagesPerItem: 10,
      features: [{ label: '150 item', highlight: true, included: true }],
    })?.includes('minimal Rp')
  );

  assert.ok(
    validatePlanEditorDraft({
      code: 'pro_starter',
      name: 'Pro Starter',
      description: 'Deskripsi paket yang valid.',
      priceMonthly: 50000,
      promoEnabled: true,
      promoPriceMonthly: 55000,
      isUnlimitedItems: false,
      maxItems: 150,
      storageMB: 2048,
      maxImagesPerItem: 10,
      features: [{ label: '150 item', highlight: true, included: true }],
    })?.includes('lebih rendah')
  );

  assert.equal(
    validatePlanEditorDraft({
      code: 'pro_starter',
      name: 'Pro Starter',
      description: 'Deskripsi paket yang valid.',
      priceMonthly: 50000,
      promoEnabled: true,
      promoPriceMonthly: 35000,
      promoStartsAt: '2026-12-01T10:00',
      promoEndsAt: '2026-12-10T10:00',
      isUnlimitedItems: false,
      maxItems: 150,
      storageMB: 2048,
      maxImagesPerItem: 10,
      features: [{ label: '150 item', highlight: true, included: true }],
    }),
    null
  );
});

test('resolvePlanHighlight drives distinct highlighted card styling and badge text', () => {
  const highlightedStarter = resolvePlanHighlight({ code: 'pro_starter', is_highlighted: true, badge_label: '' });
  assert.equal(highlightedStarter.isHighlighted, true);
  assert.equal(highlightedStarter.badgeText, 'PAKET UNGGULAN');
  assert.ok(highlightedStarter.borderStyle.includes('2px solid'));
  assert.ok(highlightedStarter.glowShadow.includes('rgba'));

  const highlightedFree = resolvePlanHighlight({ code: 'free', is_highlighted: true, badge_label: 'FAVORIT' });
  assert.equal(highlightedFree.isHighlighted, true);
  assert.equal(highlightedFree.badgeText, 'FAVORIT');
  assert.equal(highlightedFree.accentColor, '#16a34a');

  const calmBiz = resolvePlanHighlight({ code: 'pro_business', is_highlighted: false, badge_label: 'VIP' });
  assert.equal(calmBiz.isHighlighted, false);
  assert.equal(calmBiz.badgeText, 'VIP');
  assert.ok(calmBiz.borderStyle.startsWith('1px solid'));
});

test('option 1 strategy contract: merchant-facing UI hides Cloud Storage marketing bars while Platform Admin keeps storage_used_bytes visibility', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
  const read = (rel: string) => fs.readFileSync(path.join(repoRoot, rel), 'utf8');

  const merchantFiles = [
    'frontend/desktop/src/components/SubscriptionModal.tsx',
    'frontend/desktop/src/components/MerchantAdminShell.tsx',
    'frontend/tablet/src/components/TabletQuotaWidget.tsx',
    'frontend/tablet/src/views/merchant/TabletMerchantSubscriptionView.tsx',
    'frontend/tablet/src/components/TabletSubscriptionModal.tsx',
    'frontend/mobile/src/components/MobileQuotaWidget.tsx',
    'frontend/mobile/src/components/mobile/MobileMerchantAdminShell.tsx',
    'frontend/shared/finance/GatewayCheckoutExperience.tsx',
  ];

  for (const rel of merchantFiles) {
    const src = read(rel);
    assert.doesNotMatch(src, /Cloud Storage|Penyimpanan Media Cloud|Kapasitas Cloud|% Storage|Storage:\s*<strong|Penyimpanan media \d+ GB/, `${rel} should not display Cloud Storage marketing labels`);
  }

  // Platform Admin consoles MUST retain exact per-store byte visibility & FUP limit editor
  assert.match(read('frontend/desktop/src/components/AdminStoresManagement.tsx'), /storage_used_bytes/);
  assert.match(read('frontend/tablet/src/components/TabletPlatformStoresView.tsx'), /storage_used_bytes/);
  assert.match(read('frontend/mobile/src/components/AdminStoresManagement.tsx'), /storage_used_bytes/);
  assert.match(read('frontend/shared/subscription/AdminSubscriptionPlansConsole.tsx'), /Batas Wajar Media FUP/);
});
