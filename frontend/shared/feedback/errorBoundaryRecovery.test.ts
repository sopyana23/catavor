import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildErrorReferenceCode,
  formatErrorSectionTitle,
  isDynamicChunkLoadError,
  isRootErrorSection,
  resolveErrorSemanticParentPath,
  shouldPushRecoveryHistoryEntry,
} from './errorBoundaryRecovery.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(__dirname, '..', '..');

test('isRootErrorSection identifies root boundaries across all 3 devices', () => {
  assert.equal(isRootErrorSection('Aplikasi Catavor Mobile'), true);
  assert.equal(isRootErrorSection('Aplikasi Catavor Tablet'), true);
  assert.equal(isRootErrorSection('Aplikasi Catavor Desktop'), true);
  assert.equal(isRootErrorSection(undefined), true);
  assert.equal(isRootErrorSection('Konten Utama (Desktop)'), false);
  assert.equal(isRootErrorSection('Konten Utama (Desktop)', true), true);
  assert.equal(isRootErrorSection('Aplikasi Catavor Mobile', false), false);
});

test('formatErrorSectionTitle strips robotic device suffixes cleanly', () => {
  assert.equal(formatErrorSectionTitle('Aplikasi Catavor Mobile'), 'Tampilan Terkendala Sementara');
  assert.equal(formatErrorSectionTitle('Konten Utama (Desktop)'), 'Kendala Memuat Konten Utama');
  assert.equal(formatErrorSectionTitle('Panel Aksi'), 'Kendala Memuat Panel Aksi');
});

test('buildErrorReferenceCode returns deterministic CTV code', () => {
  const err = new TypeError('Cannot read properties of undefined');
  const codeA = buildErrorReferenceCode(err, 'Panel Aksi');
  const codeB = buildErrorReferenceCode(err, 'Panel Aksi');
  assert.match(codeA, /^CTV-[0-9A-F]{6}$/);
  assert.equal(codeA, codeB);
});

test('isDynamicChunkLoadError detects ES module/chunk/Vite CSS preload failures and ignores normal runtime errors', () => {
  assert.equal(isDynamicChunkLoadError(new TypeError('Failed to fetch dynamically imported module: /assets/Foo.js')), true);
  assert.equal(isDynamicChunkLoadError(new Error('Unable to preload CSS for /tablet/assets/TabletStoreCatalog-abc.css')), true);
  assert.equal(isDynamicChunkLoadError(new Error('ChunkLoadError: Loading chunk 12 failed')), true);
  assert.equal(isDynamicChunkLoadError(new TypeError("Cannot read properties of undefined (reading 'x')")), false);
  assert.equal(isDynamicChunkLoadError(null), false);
});

test('shouldPushRecoveryHistoryEntry prevents infinite Back trap on rapid persistent re-crash', () => {
  const url = 'https://catavor.com/dfunny';
  assert.equal(shouldPushRecoveryHistoryEntry(url, null, 10_000), true);
  // Rapid re-crash 800ms after recovery on the same URL -> do not trap user
  assert.equal(shouldPushRecoveryHistoryEntry(url, { href: url, at: 10_000 }, 10_800), false);
  // After loop window expires -> safe to push guard again
  assert.equal(shouldPushRecoveryHistoryEntry(url, { href: url, at: 10_000 }, 13_000), true);
  // Different URL -> always push guard
  assert.equal(
    shouldPushRecoveryHistoryEntry('https://catavor.com/other', { href: url, at: 10_000 }, 10_200),
    true,
  );
});

test('resolveErrorSemanticParentPath steps up semantically without hardcoding landing page', () => {
  assert.equal(resolveErrorSemanticParentPath('/dfunny', '?item=34'), '/dfunny');
  assert.equal(resolveErrorSemanticParentPath('/dfunny/about', ''), '/dfunny');
  assert.equal(resolveErrorSemanticParentPath('/dfunny/admin/items', ''), '/dfunny/admin');
  assert.equal(resolveErrorSemanticParentPath('/dfunny', '?tab=about'), '/dfunny');
  assert.equal(resolveErrorSemanticParentPath('/dfunny', ''), '/dfunny');
});

test('MobilePublicStorefrontApp contract: supplies all required public overlay props and scroll-safe share handler', () => {
  const pubApp = fs.readFileSync(
    path.join(FRONTEND_DIR, 'mobile', 'src', 'shells', 'MobilePublicStorefrontApp.tsx'),
    'utf8',
  );

  const requiredCtxKeys = [
    'publicCategoryCounts:',
    'categoryCounts:',
    'availableCategories:',
    'productTypeCounts:',
    'resolveSafeRekberHref:',
    'getCleanDomain:',
    'handleSafeExternalRedirect',
    'handleShareStore',
    'handleShareItem',
    'showFilterSheet',
    'showCategorySheet',
    'showSortSheet',
    'showRekberExplainerModal:',
    'externalUrlWarning:',
    'actionMenuData:',
    'reportModalData:',
  ];
  for (const key of requiredCtxKeys) {
    assert.ok(pubApp.includes(key), `MobilePublicStorefrontApp appViewCtx missing ${key}`);
  }

  assert.match(pubApp, /modalId:\s*'mobile_pub_share',\s*lockScroll:\s*false/);
  assert.ok(!pubApp.includes("modalId: 'mobile_pub_ext_warn'"), 'Duplicate ExternalLinkWarningModal back handler must stay removed');
  assert.ok(pubApp.includes("modalId: 'mobile_pub_purchase_marketplaces'"), 'Marketplace submenu LIFO back handler must be present');
});

test('UnifiedShareModal & DesktopPublicOverlayModals maintain scroll and external-link safety contracts', () => {
  const shareModal = fs.readFileSync(
    path.join(FRONTEND_DIR, 'shared', 'share', 'UnifiedShareModal.tsx'),
    'utf8',
  );
  assert.ok(shareModal.includes("position: 'fixed'"), 'Mobile UnifiedShareModal must render fixed scroll viewport');
  assert.ok(shareModal.includes("height: '100dvh'"), 'Mobile UnifiedShareModal must use 100dvh viewport height');
  assert.ok(shareModal.includes("overscrollBehavior: 'contain'"), 'UnifiedShareModal must isolate scroll chaining');
  assert.ok(shareModal.includes('data-unified-share-scroll-body="true"'), 'Desktop/Tablet share modal must have dedicated scroll body');

  const desktopOverlays = fs.readFileSync(
    path.join(FRONTEND_DIR, 'desktop', 'src', 'views', 'DesktopPublicOverlayModals.tsx'),
    'utf8',
  );
  assert.ok(
    desktopOverlays.includes('handleSafeExternalRedirect(safeRekberHref, e)'),
    'Desktop Rekber explainer external link must route through handleSafeExternalRedirect',
  );
});
