import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../..');

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

test('Mobile Tentang Kami header removes redundant Katalog pill across JSX and CSS', () => {
  const shellTsx = readRepoFile('frontend/mobile/src/components/mobile/MobileStorefrontAppShell.tsx');
  const mobileAppCss = readRepoFile('frontend/mobile/src/App.css');
  const engineCss = readRepoFile('frontend/shared/theme/modularStorefrontEngine.css');

  assert.equal(shellTsx.includes('public-header-catalog-pill'), false);
  assert.equal(mobileAppCss.includes('public-header-catalog-pill'), false);
  assert.equal(engineCss.includes('public-header-catalog-pill'), false);
  // Bottom navigation still retains Katalog & Tentang Kami navigation
  assert.ok(shellTsx.includes('onClick={goToCatalog}'));
  assert.ok(shellTsx.includes('onClick={goToAbout}'));
});

test('Ketentuan & Penafian Resmi is retired from Mobile, Tablet, and Desktop Tentang Kami views and global seeder', () => {
  const mobileAbout = readRepoFile('frontend/mobile/src/components/mobile/MobileStorefrontAboutTab.tsx');
  const desktopAbout = readRepoFile('frontend/desktop/src/views/DesktopStorefrontAboutTab.tsx');
  const tabletAbout = readRepoFile('frontend/tablet/src/components/TabletStoreAboutView.tsx');
  const aboutCss = readRepoFile('frontend/shared/theme/storefrontAboutLayouts.css');
  const seederGo = readRepoFile('backend/cmd/seed_master/main.go');
  const tabletAdmin = readRepoFile('frontend/tablet/src/components/TabletMerchantAdmin.tsx');

  for (const [label, src] of [
    ['MobileStorefrontAboutTab', mobileAbout],
    ['DesktopStorefrontAboutTab', desktopAbout],
    ['TabletStoreAboutView', tabletAbout],
  ]) {
    assert.equal(src.includes('Ketentuan &amp; Penafian Resmi'), false, `${label} must not render retired disclaimer`);
    assert.equal(src.includes('Ketentuan & Penafian Resmi'), false, `${label} must not render retired disclaimer`);
    assert.equal(src.includes('about_disclaimer'), false, `${label} must not read retired about_disclaimer`);
  }

  assert.equal(aboutCss.includes('.catavor-about-disclaimer-card'), false);
  assert.equal(seederGo.includes('Informasi harga, ketersediaan stok, dan spesifikasi produk dapat berubah sewaktu-waktu'), false);
  assert.equal(tabletAdmin.includes('Jaminan kualitas terbaik dan garansi kepuasan pelanggan.'), false);
});

test('Tentang Kami operational hours and metadata badges harmonize with store theme, surface, and badge-style tokens', () => {
  const aboutCss = readRepoFile('frontend/shared/theme/storefrontAboutLayouts.css');
  const mobileBuilders = readRepoFile('frontend/mobile/src/components/mobile/MobileStoreSettingsBuilders.tsx');
  const tabletAboutCards = readRepoFile('frontend/tablet/src/components/TabletAboutComponents.tsx');
  const desktopAboutCards = readRepoFile('frontend/desktop/src/components/StorefrontAboutCards.tsx');

  for (const selector of [
    '.catavor-about-hours-badge[data-hours-status="open"]',
    '.catavor-about-hours-badge[data-hours-status="closed"]',
    '.catavor-about-day-closed-badge',
    '.catavor-about-meta-badge',
    '[data-badge-style="pill"]',
    '[data-badge-style="ink"]',
    '[data-badge-style="stamp"]',
    '[data-badge-style="minimal"]',
    '[data-surface="sharp"]',
    '[data-surface="crayon"]',
    '[data-surface="sketch"]',
    '[data-surface="risograph"]',
    '[data-surface="notebook-tab"]',
    '@media (forced-colors: active)',
  ]) {
    assert.ok(aboutCss.includes(selector), `storefrontAboutLayouts.css must define ${selector}`);
  }

  // Must not use color-mix(in oklch, ...) with neutrals
  assert.equal(aboutCss.includes('color-mix(in oklch'), false);

  for (const [label, src] of [
    ['MobileStoreSettingsBuilders', mobileBuilders],
    ['TabletAboutComponents', tabletAboutCards],
    ['StorefrontAboutCards', desktopAboutCards],
  ]) {
    assert.ok(src.includes('catavor-about-hours-badge'), `${label} must use theme-harmonized hours badge`);
    assert.ok(src.includes('catavor-about-day-closed-badge'), `${label} must use theme-harmonized closed day badge`);
    assert.equal(src.includes('<AlertCircle'), false, `${label} must not use danger AlertCircle for normal closed hours`);
  }
});

test('Root App entrypoints use zero-bloat LightweightBootGate, deep t=0 leaf preloads, and zero raw Memuat portal fallbacks', () => {
  const mobileApp = readRepoFile('frontend/mobile/src/App.tsx');
  const desktopApp = readRepoFile('frontend/desktop/src/App.tsx');
  const tabletApp = readRepoFile('frontend/tablet/src/App.tsx');
  const bootGate = readRepoFile('frontend/shared/theme/LightweightBootGate.tsx');
  const desktopPortal = readRepoFile('frontend/desktop/src/views/DesktopPublicPortalShell.tsx');
  const mobilePortal = readRepoFile('frontend/mobile/src/components/mobile/MobilePublicPortalShell.tsx');

  // LightweightBootGate must stay dependency-free (no loadingGateTheme / storefrontThemeStudio bloat on entry)
  assert.equal(bootGate.includes('loadingGateTheme'), false);
  assert.equal(bootGate.includes('storefrontThemeStudio'), false);
  assert.equal(bootGate.includes('lucide-react'), false);

  for (const [label, src] of [
    ['mobile/App.tsx', mobileApp],
    ['desktop/App.tsx', desktopApp],
    ['tablet/App.tsx', tabletApp],
  ]) {
    assert.equal(src.includes('ThinShellFallback'), false, `${label} must not render blank ThinShellFallback`);
    assert.equal(src.includes('loadingGateTheme'), false, `${label} must not pull heavy loadingGateTheme into entry chunk`);
    assert.ok(src.includes('LightweightBootGate'), `${label} must use LightweightBootGate`);
    assert.ok(src.includes('startTransition'), `${label} must use startTransition for smooth route handoffs`);
  }

  assert.ok(mobileApp.includes("import('./components/mobile/MobileStorefrontAboutTab')"));
  assert.ok(desktopApp.includes("import('./views/DesktopStorefrontAboutTab')"));
  assert.ok(tabletApp.includes("import('./components/TabletStoreAboutView')"));

  // Authenticated portal shells must not flash raw Memuat text fallbacks
  assert.equal(desktopPortal.includes('Memuat halaman...'), false);
  assert.equal(desktopPortal.includes('Memuat beranda Catavor...'), false);
  assert.equal(mobilePortal.includes('Memuat halaman...'), false);
  assert.equal(mobilePortal.includes('Memuat pendaftaran...'), false);
});

test('Public catalog cold boot uses in-flow StorefrontSkeletonGate instead of full-page splash across Desktop, Tablet, and Mobile', () => {
  const skeletonGate = readRepoFile('frontend/shared/theme/StorefrontSkeletonGate.tsx');
  assert.equal(skeletonGate.includes('loadingGateTheme'), false);
  assert.equal(skeletonGate.includes('storefrontThemeStudio'), false);
  assert.equal(skeletonGate.includes('lucide-react'), false);
  assert.equal(skeletonGate.includes('position: \'fixed\''), false);
  assert.ok(skeletonGate.includes('data-storefront-skeleton-gate="true"'));
  assert.ok(skeletonGate.includes('data-skeleton-mode={mode}'));
  assert.ok(skeletonGate.includes("mode = 'catalog'"));

  for (const [label, path] of [
    ['mobile/App.tsx', 'frontend/mobile/src/App.tsx'],
    ['desktop/App.tsx', 'frontend/desktop/src/App.tsx'],
    ['tablet/App.tsx', 'frontend/tablet/src/App.tsx'],
    ['MobilePublicStorefrontApp.tsx', 'frontend/mobile/src/shells/MobilePublicStorefrontApp.tsx'],
    ['DesktopPublicStorefrontApp.tsx', 'frontend/desktop/src/shells/DesktopPublicStorefrontApp.tsx'],
    ['TabletPublicStorefrontApp.tsx', 'frontend/tablet/src/shells/TabletPublicStorefrontApp.tsx'],
    ['TabletStoreCatalog.tsx', 'frontend/tablet/src/components/TabletStoreCatalog.tsx'],
  ]) {
    const src = readRepoFile(path);
    assert.ok(src.includes('StorefrontSkeletonGate'), `${label} must use StorefrontSkeletonGate for public catalog/detail skeleton`);
  }

  const mobileStore = readRepoFile('frontend/mobile/src/shells/MobilePublicStorefrontApp.tsx');
  const desktopStore = readRepoFile('frontend/desktop/src/shells/DesktopPublicStorefrontApp.tsx');
  const tabletStoreShell = readRepoFile('frontend/tablet/src/shells/TabletPublicStorefrontApp.tsx');
  const tabletStore = readRepoFile('frontend/tablet/src/components/TabletStoreCatalog.tsx');
  assert.equal(mobileStore.includes('ctrl.loading || (ctrl.isDetailActive'), false);
  assert.equal(desktopStore.includes('ctrl.loading || (ctrl.isDetailActive'), false);
  assert.equal(tabletStore.includes('loading || (isDetailActive'), false);
  assert.equal(tabletStoreShell.includes('TabletAppInitializingGate'), false);
  assert.equal(tabletStore.includes('TabletAppInitializingGate'), false);
  assert.equal(desktopStore.includes('DesktopLoadingGate'), false);

  // Storefront catalog views must transition directly from skeleton to content without interim spinner text/loaders
  const desktopCatalogView = readRepoFile('frontend/desktop/src/views/DesktopStorefrontCatalogView.tsx');
  const mobileCatalogView = readRepoFile('frontend/mobile/src/components/mobile/MobileStorefrontCatalogView.tsx');
  const mobileAppShell = readRepoFile('frontend/mobile/src/components/mobile/MobileStorefrontAppShell.tsx');
  assert.equal(desktopCatalogView.includes('Memuat katalog produk...'), false);
  assert.equal(desktopCatalogView.includes('DesktopLoadingGate'), false);
  assert.equal(mobileCatalogView.includes('size={28} style={{ color: \'var(--primary)\' }}'), false);
  assert.equal(mobileStore.includes('MobileSplashGate'), false);

  // MobileStorefrontAppShell must only use MobileSplashGate for authenticated admin tab, never public catalog/about Suspense
  const catalogSuspenseSlice = mobileAppShell.slice(
    mobileAppShell.indexOf("{(activeTab === 'catalog' || activeTab === 'about') && ("),
    mobileAppShell.indexOf('{activeTab === \'admin\' && ('),
  );
  assert.equal(catalogSuspenseSlice.includes('MobileSplashGate'), false);
  assert.ok(catalogSuspenseSlice.includes('StorefrontSkeletonGate'));

  // Cold boot must never render a second header inside Desktop inner Suspense or flash a second grid skeleton before initial data resolves
  assert.ok(skeletonGate.includes('catavor-sk-container-desktop'));
  assert.ok(skeletonGate.includes('max-width: 1380px'));
  assert.ok(desktopStore.includes('desktopInnerCatalogSkeletonNode'));
  assert.ok(desktopStore.includes('desktopInnerAboutSkeletonNode'));
  assert.ok(desktopStore.includes('hasInitialCatalogSettled'));
  assert.ok(mobileStore.includes('hasInitialCatalogSettled'));
  assert.ok(mobileStore.includes('<React.Suspense fallback={null}>'));
  assert.ok(tabletStore.includes('hasInitialCatalogSettled'));
  assert.ok(tabletStore.includes('initialAboutChunkReady'));
  assert.equal(skeletonGate.includes('<img'), false);
});
