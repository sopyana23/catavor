import assert from 'node:assert/strict';
import test from 'node:test';
import { getNotFoundCopy } from './notFoundCopy.ts';

test('getNotFoundCopy covers both mistyped pages and unregistered catalog slugs on single-segment paths', () => {
  const copy = getNotFoundCopy({ storeSlug: 'about', host: 'catavor.com', pathname: '/about' });
  assert.equal(copy.title, 'Halaman atau Katalog Tidak Ditemukan');
  assert.equal(copy.highlightTarget, 'catavor.com/about');
  assert.match(copy.suffix, /alamat halaman mungkin keliru/i);
  assert.match(copy.suffix, /katalog dengan nama tersebut belum terdaftar/i);
});

test('getNotFoundCopy formats invalid multi-segment URLs without catalog phrasing', () => {
  const copy = getNotFoundCopy({ storeSlug: null, host: 'catavor.com', pathname: '/foo/bar/baz' });
  assert.equal(copy.title, 'Halaman Tidak Ditemukan');
  assert.equal(copy.highlightTarget, '/foo/bar/baz');
  assert.doesNotMatch(copy.suffix, /identitas katalog/i);
});
