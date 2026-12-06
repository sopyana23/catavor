import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveBrandingAssetSrc,
  resolvePlatformBranding,
  sanitizeClientBrandUrl,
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
