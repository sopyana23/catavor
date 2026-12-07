import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBrandMediaLightboxItem } from './brandMediaLightbox.ts';

test('returns null for empty, whitespace, or unsafe URLs', () => {
  assert.equal(buildBrandMediaLightboxItem('logo', '', 'DFauna'), null);
  assert.equal(buildBrandMediaLightboxItem('cover', '   ', 'DFauna'), null);
  assert.equal(buildBrandMediaLightboxItem('logo', null, 'DFauna'), null);
  assert.equal(buildBrandMediaLightboxItem('cover', 'javascript:alert(1)', 'DFauna'), null);
});

test('builds clean cover lightbox metadata for https and relative storage paths', () => {
  const item = buildBrandMediaLightboxItem(
    'cover',
    'https://catavor.com/storage/stores/1/branding/cover.webp',
    'DFauna Studio & Kurasi'
  );
  assert.deepEqual(item, {
    kind: 'cover',
    src: 'https://catavor.com/storage/stores/1/branding/cover.webp',
    alt: 'Sampul DFauna Studio & Kurasi',
    title: 'Sampul — DFauna Studio & Kurasi',
  });

  const rel = buildBrandMediaLightboxItem('cover', '/storage/stores/1/branding/cover.webp', '');
  assert.equal(rel?.title, 'Sampul — Katalog Resmi');
});

test('builds clean profile logo lightbox metadata', () => {
  const item = buildBrandMediaLightboxItem(
    'logo',
    'https://catavor.com/storage/stores/1/branding/logo.webp',
    'DFauna Studio & Kurasi'
  );
  assert.deepEqual(item, {
    kind: 'logo',
    src: 'https://catavor.com/storage/stores/1/branding/logo.webp',
    alt: 'Foto Profil DFauna Studio & Kurasi',
    title: 'Foto Profil — DFauna Studio & Kurasi',
  });
});
