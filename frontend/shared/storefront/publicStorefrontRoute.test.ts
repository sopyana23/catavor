import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePublicStorefrontRoute } from './publicStorefrontRoute.ts';

test('matches standard anonymous public storefront routes', () => {
  const catalog = resolvePublicStorefrontRoute({ pathname: '/dfunny' });
  assert.equal(catalog.isPublicStorefront, true);
  assert.equal(catalog.slug, 'dfunny');
  assert.equal(catalog.initialTab, 'catalog');
  assert.equal(catalog.initialItemId, null);

  const detail = resolvePublicStorefrontRoute({ pathname: '/dfunny', search: '?item=34' });
  assert.equal(detail.isPublicStorefront, true);
  assert.equal(detail.slug, 'dfunny');
  assert.equal(detail.initialItemId, 34);

  const about = resolvePublicStorefrontRoute({ pathname: '/u/dfunny/about' });
  assert.equal(about.isPublicStorefront, true);
  assert.equal(about.slug, 'dfunny');
  assert.equal(about.initialTab, 'about');

  const qr = resolvePublicStorefrontRoute({ pathname: '/dfunny/about/share' });
  assert.equal(qr.isPublicStorefront, true);
  assert.equal(qr.initialTab, 'about');
  assert.equal(qr.initialAboutSubView, 'qrcode');
  assert.equal(qr.isShareRoute, true);

  const customDomain = resolvePublicStorefrontRoute({ pathname: '/', customDomainSlug: 'dfunny' });
  assert.equal(customDomain.isPublicStorefront, true);
  assert.equal(customDomain.slug, 'dfunny');
});

test('routes authenticated sessions, admin paths, and platform portal pages to full workspace', () => {
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/dfunny', hasSessionMarker: true }).isPublicStorefront, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/dfunny', savedAdminView: true }).isPublicStorefront, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/dfunny/admin' }).isPublicStorefront, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/dfunny/admin/items' }).isPublicStorefront, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/dfunny/login' }).isPublicStorefront, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/dfunny', search: '?tab=admin' }).isPublicStorefront, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/dfunny', search: '?ticket=12' }).isPublicStorefront, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/' }).isPublicStorefront, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/login' }).isPublicStorefront, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/register' }).isPublicStorefront, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/platform' }).isPublicStorefront, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/admin' }).isPublicStorefront, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/terms' }).isPublicStorefront, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/admin', customDomainSlug: 'dfunny' }).isPublicStorefront, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/dfunny', hash: '#access_token=abc' }).isPublicStorefront, false);
});

test('classifies anonymous root landing and public informational routes for thin landing shell', () => {
  const home = resolvePublicStorefrontRoute({ pathname: '/' });
  assert.equal(home.isPublicStorefront, false);
  assert.equal(home.isPublicLanding, true);
  assert.equal(home.initialLandingTab, 'home');

  const about = resolvePublicStorefrontRoute({ pathname: '/tentang-kami' });
  assert.equal(about.isPublicLanding, true);
  assert.equal(about.initialLandingTab, 'about');

  const help = resolvePublicStorefrontRoute({ pathname: '/bantuan' });
  assert.equal(help.isPublicLanding, true);
  assert.equal(help.initialLandingTab, 'help');

  const privacy = resolvePublicStorefrontRoute({ pathname: '/privacy' });
  assert.equal(privacy.isPublicLanding, true);
  assert.equal(privacy.initialLandingTab, 'privacy');

  // Auth, register, checkout, authenticated sessions, and custom domains stay out of thin landing shell
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/', hasSessionMarker: true }).isPublicLanding, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/login' }).isPublicLanding, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/register' }).isPublicLanding, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/checkout' }).isPublicLanding, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/', search: '?tab=login' }).isPublicLanding, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/', customDomainSlug: 'dfunny' }).isPublicLanding, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/dfunny' }).isPublicLanding, false);
});
