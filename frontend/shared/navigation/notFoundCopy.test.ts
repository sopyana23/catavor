import assert from 'node:assert/strict';
import test from 'node:test';
import { getNotFoundCopy } from './notFoundCopy.ts';

test('getNotFoundCopy treats common page slugs (/about, /appeal, /banding) purely as missing pages without catalog wording', () => {
  for (const pageSlug of ['about', 'appeal', 'banding', 'pricing', 'contact']) {
    const copy = getNotFoundCopy({ storeSlug: pageSlug, host: 'catavor.com', pathname: `/${pageSlug}` });
    assert.equal(copy.isCatalogContext, false);
    assert.equal(copy.badge, '404 • Halaman Tidak Ditemukan');
    assert.equal(copy.title, 'Halaman Tidak Ditemukan');
    assert.equal(copy.highlightTarget, `catavor.com/${pageSlug}`);
    assert.doesNotMatch(copy.suffix, /katalog/i);
  }
});

test('getNotFoundCopy uses catalog messaging for explicit /u/ routes and dual wording for arbitrary store slugs', () => {
  const explicitCatalog = getNotFoundCopy({ storeSlug: 'toko-hilang', host: 'catavor.com', pathname: '/u/toko-hilang' });
  assert.equal(explicitCatalog.isCatalogContext, true);
  assert.equal(explicitCatalog.title, 'Katalog Tidak Ditemukan');

  const arbitraryRoot = getNotFoundCopy({ storeSlug: 'toko-tidak-ada', host: 'catavor.com', pathname: '/toko-tidak-ada' });
  assert.equal(arbitraryRoot.isCatalogContext, true);
  assert.equal(arbitraryRoot.title, 'Halaman atau Katalog Tidak Ditemukan');

  const multiSegment = getNotFoundCopy({ storeSlug: null, host: 'catavor.com', pathname: '/foo/bar/baz' });
  assert.equal(multiSegment.isCatalogContext, false);
  assert.equal(multiSegment.highlightTarget, 'catavor.com/foo/bar/baz');
});
