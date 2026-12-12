import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeStorefrontBrandingTier,
  resolveStorefrontBrandingPolicy,
} from './storefrontBrandingTier.ts';
import { shouldShowFreePromoBanner } from './storefrontFreePromo.ts';

test('free plan shows platform header brand, subtle footer attribution, and promo banner', () => {
  const policy = resolveStorefrontBrandingPolicy('free');
  assert.equal(policy.tier, 'free');
  assert.equal(policy.showPlatformHeaderBrand, true);
  assert.equal(policy.showFooterPlatformAttribution, true);
  assert.equal(policy.footerAttributionPrefix, 'Dibuat dengan');
  assert.equal(policy.showFreePromoBanner, true);
});

test('empty or unknown plan falls back safely to free tier', () => {
  assert.equal(normalizeStorefrontBrandingTier(''), 'free');
  assert.equal(normalizeStorefrontBrandingTier(null), 'free');
  assert.equal(normalizeStorefrontBrandingTier(undefined), 'free');
  assert.equal(normalizeStorefrontBrandingTier('legacy_trial'), 'free');

  const policy = resolveStorefrontBrandingPolicy(undefined);
  assert.equal(policy.showPlatformHeaderBrand, true);
  assert.equal(policy.showFooterPlatformAttribution, true);
});

test('pro_starter hides top platform header brand and keeps subtle footer attribution', () => {
  const policy = resolveStorefrontBrandingPolicy('pro_starter');
  assert.equal(policy.tier, 'pro_starter');
  assert.equal(policy.showPlatformHeaderBrand, false);
  assert.equal(policy.showFooterPlatformAttribution, true);
  assert.equal(policy.footerAttributionPrefix, 'Ditenagai oleh');
  assert.equal(policy.showFreePromoBanner, false);
});

test('pro_business enforces 100% white-label header and footer', () => {
  const policy = resolveStorefrontBrandingPolicy('  PRO_BUSINESS ');
  assert.equal(policy.tier, 'pro_business');
  assert.equal(policy.showPlatformHeaderBrand, false);
  assert.equal(policy.showFooterPlatformAttribution, false);
  assert.equal(policy.footerAttributionPrefix, '');
  assert.equal(policy.showFreePromoBanner, false);
});

test('shouldShowFreePromoBanner only enables banner for active public free catalogs (never preview, custom domain, or suspended)', () => {
  assert.equal(shouldShowFreePromoBanner({ plan: 'free' }), true);
  assert.equal(shouldShowFreePromoBanner({ plan: 'free', dormancyStatus: 'active' }), true);
  assert.equal(shouldShowFreePromoBanner({ plan: 'pro_starter' }), false);
  assert.equal(shouldShowFreePromoBanner({ plan: 'pro_business' }), false);
  assert.equal(shouldShowFreePromoBanner({ plan: 'free', isCustomDomain: true }), false);
  assert.equal(shouldShowFreePromoBanner({ plan: 'free', isPreviewMode: true }), false);
  assert.equal(shouldShowFreePromoBanner({ plan: 'free', isSuspended: true }), false);
  assert.equal(shouldShowFreePromoBanner({ plan: 'free', dormancyStatus: 'suspended' }), false);
  assert.equal(shouldShowFreePromoBanner({ plan: 'free', dormancyStatus: 'banned' }), false);
  assert.equal(shouldShowFreePromoBanner({ plan: 'free', isBlacklisted: true }), false);
});

test('active custom domain always enforces full white-label regardless of plan string', () => {
  const policy = resolveStorefrontBrandingPolicy({ plan: 'pro_starter', isCustomDomain: true });
  assert.equal(policy.showPlatformHeaderBrand, false);
  assert.equal(policy.showFooterPlatformAttribution, false);
  assert.equal(policy.footerAttributionPrefix, '');
  assert.equal(policy.showFreePromoBanner, false);
});

test('shouldShowFreePromoBanner only enables banner for active public free catalogs (never preview, custom domain, or suspended)', () => {
  assert.equal(shouldShowFreePromoBanner({ plan: 'free' }), true);
  assert.equal(shouldShowFreePromoBanner({ plan: 'free', dormancyStatus: 'active' }), true);
  assert.equal(shouldShowFreePromoBanner({ plan: 'pro_starter' }), false);
  assert.equal(shouldShowFreePromoBanner({ plan: 'pro_business' }), false);
  assert.equal(shouldShowFreePromoBanner({ plan: 'free', isCustomDomain: true }), false);
  assert.equal(shouldShowFreePromoBanner({ plan: 'free', isPreviewMode: true }), false);
  assert.equal(shouldShowFreePromoBanner({ plan: 'free', isSuspended: true }), false);
  assert.equal(shouldShowFreePromoBanner({ plan: 'free', dormancyStatus: 'suspended' }), false);
  assert.equal(shouldShowFreePromoBanner({ plan: 'free', dormancyStatus: 'banned' }), false);
  assert.equal(shouldShowFreePromoBanner({ plan: 'free', isBlacklisted: true }), false);
});
