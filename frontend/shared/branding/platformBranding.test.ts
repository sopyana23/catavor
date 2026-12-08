import test from 'node:test';
import assert from 'node:assert/strict';
import {
  preloadBrandingImages,
  resolveBrandingAssetSrc,
  resolvePlatformBranding,
  sanitizeClientBrandUrl,
  seedPlatformBrandingCache,
  syncDocumentBranding,
} from './platformBrandingCore.ts';

function setupMockDocument() {
  const appended: any[] = [];
  let removed = false;
  const links = new Map<string, any>();

  const mockDoc = {
    querySelector(selector: string) {
      return links.get(selector) || null;
    },
    createElement(_tag: string) {
      const attrs: Record<string, string> = {};
      const el: any = {
        rel: '',
        as: '',
        type: '',
        href: '',
        setAttribute(k: string, v: string) {
          attrs[k] = v;
        },
        getAttribute(k: string) {
          if (k === 'href') return el.href || null;
          return attrs[k] ?? null;
        },
        remove() {
          removed = true;
          links.delete('link[data-catavor-brand-preload="primary"]');
        },
      };
      return el;
    },
    head: {
      appendChild(el: any) {
        // Snapshot href at exact moment appendChild is invoked
        appended.push({
          rel: el.rel,
          as: el.as,
          hrefAtInsert: el.href,
          preloadAttr: el.getAttribute('data-catavor-brand-preload'),
        });
        if (el.getAttribute('data-catavor-brand-preload') === 'primary') {
          links.set('link[data-catavor-brand-preload="primary"]', el);
        } else if (el.rel) {
          links.set(`link[rel="${el.rel}"]`, el);
        }
        return el;
      },
    },
  };

  return { mockDoc, appended, getRemoved: () => removed };
}

test('sanitizeClientBrandUrl rejects malformed http URLs and accepts valid assets', () => {
  assert.equal(sanitizeClientBrandUrl('https://'), '');
  assert.equal(sanitizeClientBrandUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeClientBrandUrl('/storage/platform/logo.png'), '/storage/platform/logo.png');
  assert.equal(sanitizeClientBrandUrl('https://catavor.com/logo.png'), 'https://catavor.com/logo.png');
});

test('syncDocumentBranding sets preload href BEFORE appending link to document.head', () => {
  const { mockDoc, appended, getRemoved } = setupMockDocument();
  (globalThis as any).document = mockDoc;

  try {
    syncDocumentBranding({
      platform_logo_primary_url: '/storage/platform/brand-light.png',
      platform_favicon_url: '/storage/platform/favicon.png',
    });

    const preloadEntry = appended.find((e) => e.rel === 'preload');
    assert.ok(preloadEntry, 'preload link should be inserted');
    assert.equal(preloadEntry.as, 'image');
    assert.equal(
      preloadEntry.hrefAtInsert,
      '/storage/platform/brand-light.png',
      'href must already be populated before appendChild runs',
    );

    // Clearing branding URL removes existing preload link cleanly
    syncDocumentBranding({ platform_logo_primary_url: '' });
    assert.equal(getRemoved(), true);
  } finally {
    delete (globalThis as any).document;
  }
});

test('resolveBrandingAssetSrc resolves separate landing header logos per device with primary fallback', () => {
  const custom = resolvePlatformBranding({
    platform_logo_primary_url: '/storage/platform/admin-primary.png',
    platform_logo_dark_url: '/storage/platform/admin-dark.png',
    platform_logo_landing_desktop_url: '/storage/platform/landing-desktop.png',
    platform_logo_landing_tablet_url: '/storage/platform/landing-tablet.png',
    platform_logo_landing_mobile_url: '/storage/platform/landing-mobile.png',
  });

  assert.equal(resolveBrandingAssetSrc(custom, 'light'), '/storage/platform/admin-primary.png');
  assert.equal(resolveBrandingAssetSrc(custom, 'dark'), '/storage/platform/admin-dark.png');
  assert.equal(resolveBrandingAssetSrc(custom, 'landing_desktop'), '/storage/platform/landing-desktop.png');
  assert.equal(resolveBrandingAssetSrc(custom, 'landing_tablet'), '/storage/platform/landing-tablet.png');
  assert.equal(resolveBrandingAssetSrc(custom, 'landing_mobile'), '/storage/platform/landing-mobile.png');

  const fallbackOnly = resolvePlatformBranding({
    platform_logo_primary_url: '/storage/platform/admin-primary.png',
    platform_logo_dark_url: '/storage/platform/admin-dark.png',
  });
  assert.equal(resolveBrandingAssetSrc(fallbackOnly, 'landing_desktop'), '/storage/platform/admin-primary.png');
  assert.equal(resolveBrandingAssetSrc(fallbackOnly, 'landing_tablet'), '/storage/platform/admin-primary.png');
  assert.equal(resolveBrandingAssetSrc(fallbackOnly, 'landing_mobile'), '/storage/platform/admin-primary.png');
});

test('seedPlatformBrandingCache does not eagerly preload all 7 platform branding variants', () => {
  const createdSrcs: string[] = [];
  const origWindow = (globalThis as any).window;
  const origImage = (globalThis as any).Image;
  (globalThis as any).window = {};
  (globalThis as any).Image = class MockImage {
    decoding = '';
    set src(val: string) {
      createdSrcs.push(val);
    }
  };
  try {
    const resolved = seedPlatformBrandingCache({
      platform_logo_primary_url: '/storage/platform/primary.png',
      platform_logo_dark_url: '/storage/platform/dark.png',
      platform_favicon_url: '/storage/platform/favicon.png',
      platform_logo_email_url: '/storage/platform/email.png',
      platform_logo_landing_desktop_url: '/storage/platform/landing-desktop.png',
      platform_logo_landing_tablet_url: '/storage/platform/landing-tablet.png',
      platform_logo_landing_mobile_url: '/storage/platform/landing-mobile.png',
    });
    assert.equal(createdSrcs.length, 0, 'seedPlatformBrandingCache must not trigger eager multi-variant Image downloads');

    preloadBrandingImages(resolved);
    assert.equal(createdSrcs.length, 0, 'preloadBrandingImages without explicit usage must be a no-op');

    preloadBrandingImages(resolved, 'landing_desktop');
    assert.deepEqual(createdSrcs, ['/storage/platform/landing-desktop.png']);
  } finally {
    if (origWindow === undefined) delete (globalThis as any).window;
    else (globalThis as any).window = origWindow;
    if (origImage === undefined) delete (globalThis as any).Image;
    else (globalThis as any).Image = origImage;
  }
});

test('syncDocumentBranding honors preloadUsage to avoid preloading unused primary logo on landing', () => {
  const { mockDoc, appended } = setupMockDocument();
  (globalThis as any).document = mockDoc;
  try {
    syncDocumentBranding(
      {
        platform_logo_primary_url: '/storage/platform/primary.png',
        platform_logo_landing_desktop_url: '/storage/platform/landing-desktop.png',
        platform_favicon_url: '/storage/platform/favicon.png',
      },
      { preloadUsage: 'landing_desktop' },
    );
    const preloadEntry = appended.find((e) => e.rel === 'preload');
    assert.ok(preloadEntry);
    assert.equal(preloadEntry.hrefAtInsert, '/storage/platform/landing-desktop.png');

    appended.length = 0;
    syncDocumentBranding(
      {
        platform_logo_primary_url: '/storage/platform/primary.png',
        platform_favicon_url: '/storage/platform/favicon.png',
      },
      { preloadUsage: 'none' },
    );
    assert.equal(appended.find((e) => e.rel === 'preload'), undefined);
  } finally {
    delete (globalThis as any).document;
  }
});
