import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_IMAGE_FOCUS,
  extractProductImageFocusList,
  formatImageFocusCoords,
  isProductFeatured,
  normalizeImageFocus,
  parseImageFocusCoords,
  resolveGalleryImageFocus,
  resolvePrimaryImageFocus,
  resolveProductPromoDisplay,
  validateCompareAtPrice,
} from './productFocusAndPromo.ts';

test('normalizes, clamps, and parses focal point coordinates safely', () => {
  assert.equal(normalizeImageFocus(''), DEFAULT_IMAGE_FOCUS);
  assert.equal(normalizeImageFocus('top'), '50% 15%');
  assert.equal(normalizeImageFocus('bottom'), '50% 85%');
  assert.equal(normalizeImageFocus('34.6% 120%'), '35% 100%');
  assert.equal(normalizeImageFocus('-10% 42%'), '0% 42%');
  // Reject CSS injection attempts cleanly
  assert.equal(normalizeImageFocus('50% 50%; background:url(x)'), DEFAULT_IMAGE_FOCUS);
  assert.deepEqual(parseImageFocusCoords('28% 72%'), { x: 28, y: 72 });
  assert.equal(formatImageFocusCoords(120, -4), '100% 0%');
});

test('resolves primary and per-slide image focal points across list and detail payloads', () => {
  assert.equal(
    resolvePrimaryImageFocus({
      primary_image_focus: '30% 25%',
      images: [{ focal_point: '10% 10%' }],
    }),
    '30% 25%',
  );
  assert.equal(
    resolvePrimaryImageFocus({
      images: [{ focal_point: '20% 80%' }, { focal_point: '70% 15%' }],
    }),
    '20% 80%',
  );
  assert.equal(
    resolveGalleryImageFocus(
      {
        primary_image_focus: '25% 40%',
        detailed_info: { image_focus: ['25% 40%', '80% 15%'] },
      },
      1,
    ),
    '80% 15%',
  );
  assert.deepEqual(
    extractProductImageFocusList(
      { primary_image_focus: '40% 20%', images: [{}, { focal_point: '65% 75%' }] },
      3,
    ),
    ['40% 20%', '65% 75%', '50% 50%'],
  );
});

test('computes promo discount percentage and validates compare_at_price rules', () => {
  assert.deepEqual(resolveProductPromoDisplay(100000, 150000), {
    hasDiscount: true,
    compareAtPrice: 150000,
    discountPercent: 33,
  });
  assert.deepEqual(resolveProductPromoDisplay(100000, 90000), {
    hasDiscount: false,
    compareAtPrice: null,
    discountPercent: 0,
  });
  assert.deepEqual(resolveProductPromoDisplay(0, 100000), {
    hasDiscount: false,
    compareAtPrice: null,
    discountPercent: 0,
  });

  assert.equal(validateCompareAtPrice(100000, null), null);
  assert.equal(validateCompareAtPrice(100000, 0), null);
  assert.equal(validateCompareAtPrice(100000, 150000), null);
  assert.match(validateCompareAtPrice(100000, 100000) || '', /lebih besar/);
  assert.match(validateCompareAtPrice(0, 50000, true) || '', /Gratis/);
  assert.equal(isProductFeatured({ is_featured: true }), true);
  assert.equal(isProductFeatured({ is_featured: false }), false);
});
