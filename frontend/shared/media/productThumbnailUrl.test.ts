import test from 'node:test';
import assert from 'node:assert/strict';
import { applyThumbnailErrorFallback, toProductCardThumbnailUrl } from './productThumbnailUrl.ts';

test('toProductCardThumbnailUrl rewrites canonical relative product WebP paths', () => {
  assert.equal(
    toProductCardThumbnailUrl('/storage/stores/7/products/2026/12/a1b2c3.webp'),
    '/storage/stores/7/products/2026/12/a1b2c3_thumb.webp',
  );
  assert.equal(
    toProductCardThumbnailUrl('storage/stores/42/products/2026/12/item.WEBP?v=9#top'),
    'storage/stores/42/products/2026/12/item_thumb.webp?v=9#top',
  );
});

test('toProductCardThumbnailUrl rewrites absolute origin & custom-domain product WebP URLs', () => {
  assert.equal(
    toProductCardThumbnailUrl('https://catavor.com/storage/stores/15/products/2026/12/pic.webp'),
    'https://catavor.com/storage/stores/15/products/2026/12/pic_thumb.webp',
  );
  assert.equal(
    toProductCardThumbnailUrl('https://toko.example.id/storage/stores/3/products/2026/12/pic.webp?cb=1'),
    'https://toko.example.id/storage/stores/3/products/2026/12/pic_thumb.webp?cb=1',
  );
});

test('toProductCardThumbnailUrl is idempotent on existing thumbnails and ignores non-product/unsafe URLs', () => {
  const unchanged = [
    '',
    'https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?auto=format&fit=crop&w=600&q=80',
    '/storage/stores/7/products/2026/12/a1b2c3_thumb.webp',
    '/storage/stores/7/products/2026/12/legacy.jpg',
    '/storage/stores/7/branding/logo.webp',
    '/storage/platform/branding/logo.webp',
    '/storage/stores/0/products/2026/12/invalid.webp',
    '/storage/stores/7/products/../billing/proof.webp',
    '/storage/private/stores/7/products/secret.webp',
    'blob:https://catavor.com/9f8e7d6c',
    'data:image/webp;base64,UklGRh4AAABXRUJQVlA4',
  ];

  for (const input of unchanged) {
    assert.equal(toProductCardThumbnailUrl(input), input, `expected unchanged for ${input}`);
  }
});

test('toProductCardThumbnailUrl handles nullish and whitespace inputs safely', () => {
  assert.equal(toProductCardThumbnailUrl(null), '');
  assert.equal(toProductCardThumbnailUrl(undefined), '');
  assert.equal(toProductCardThumbnailUrl('   '), '');
});

test('applyThumbnailErrorFallback steps thumb -> original -> fallback -> exhausted and resets on DOM node reuse', () => {
  const fakeImg = {
    src: '/storage/stores/7/products/2026/12/a_thumb.webp',
    dataset: {} as Record<string, string>,
  } as unknown as HTMLImageElement;

  const origA = '/storage/stores/7/products/2026/12/a.webp';
  const fallback = '/img/placeholder.webp';

  // 1st error: falls back to original full-res WebP
  applyThumbnailErrorFallback(fakeImg, origA, fallback);
  assert.equal(fakeImg.src, origA);
  assert.equal(fakeImg.dataset.thumbStage, 'original');

  // 2nd error: falls back to final placeholder
  applyThumbnailErrorFallback(fakeImg, origA, fallback);
  assert.equal(fakeImg.src, fallback);
  assert.equal(fakeImg.dataset.thumbStage, 'fallback');

  // 3rd error: marks exhausted and stops mutating src
  applyThumbnailErrorFallback(fakeImg, origA, fallback);
  assert.equal(fakeImg.src, fallback);
  assert.equal(fakeImg.dataset.thumbStage, 'exhausted');

  // DOM node reused by React for a brand new product B: resets stage cleanly!
  const origB = '/storage/stores/7/products/2026/12/b.webp';
  fakeImg.src = toProductCardThumbnailUrl(origB);
  applyThumbnailErrorFallback(fakeImg, origB, fallback);
  assert.equal(fakeImg.src, origB);
  assert.equal(fakeImg.dataset.thumbStage, 'original');
});
