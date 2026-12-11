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

  // Strict public/preview separation: authenticated or saved admin sessions MUST still render pure public storefront on `/:slug`
  const authedPublicCatalog = resolvePublicStorefrontRoute({ pathname: '/dfunny', hasSessionMarker: true });
  assert.equal(authedPublicCatalog.isPublicStorefront, true);
  assert.equal(authedPublicCatalog.isPreviewRoute, false);

  const savedAdminPublicCatalog = resolvePublicStorefrontRoute({ pathname: '/dfunny/about', savedAdminView: true });
  assert.equal(savedAdminPublicCatalog.isPublicStorefront, true);
  assert.equal(savedAdminPublicCatalog.initialTab, 'about');
  assert.equal(savedAdminPublicCatalog.isPreviewRoute, false);
});

test('routes explicit preview routes, admin paths, and platform portal pages to full workspace', () => {
  const previewRoot = resolvePublicStorefrontRoute({ pathname: '/dfunny/preview', hasSessionMarker: true });
  assert.equal(previewRoot.isPublicStorefront, false);
  assert.equal(previewRoot.isPreviewRoute, true);
  assert.equal(previewRoot.slug, 'dfunny');

  const previewAbout = resolvePublicStorefrontRoute({ pathname: '/u/dfunny/preview/about', hasSessionMarker: true });
  assert.equal(previewAbout.isPublicStorefront, false);
  assert.equal(previewAbout.isPreviewRoute, true);
  assert.equal(previewAbout.slug, 'dfunny');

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

test('classifies anonymous /login, /:slug/login, and recovery routes for thin public auth shell', () => {
  const rootLogin = resolvePublicStorefrontRoute({ pathname: '/login' });
  assert.equal(rootLogin.isPublicAuth, true);
  assert.equal(rootLogin.authMode, 'login');
  assert.equal(rootLogin.slug, null);

  const queryLogin = resolvePublicStorefrontRoute({ pathname: '/', search: '?tab=login' });
  assert.equal(queryLogin.isPublicAuth, true);
  assert.equal(queryLogin.authMode, 'login');

  const storeLogin = resolvePublicStorefrontRoute({ pathname: '/dfunny/login' });
  assert.equal(storeLogin.isPublicAuth, true);
  assert.equal(storeLogin.authMode, 'login');
  assert.equal(storeLogin.slug, 'dfunny');

  const customDomainLogin = resolvePublicStorefrontRoute({ pathname: '/login', customDomainSlug: 'dfunny' });
  assert.equal(customDomainLogin.isPublicAuth, true);
  assert.equal(customDomainLogin.slug, 'dfunny');

  const forgot = resolvePublicStorefrontRoute({ pathname: '/forgot-password', search: '?email=user%40catavor.com' });
  assert.equal(forgot.isPublicAuth, true);
  assert.equal(forgot.authMode, 'forgot');
  assert.equal(forgot.initialRecoveryEmail, 'user@catavor.com');

  const reset = resolvePublicStorefrontRoute({ pathname: '/reset-password', search: '?email=user%40catavor.com&otp=123456' });
  assert.equal(reset.isPublicAuth, true);
  assert.equal(reset.authMode, 'reset');
  assert.equal(reset.initialRecoveryEmail, 'user@catavor.com');
  assert.equal(reset.initialRecoveryOtp, '123456');

  // Authenticated sessions and platform admin portals MUST NOT use thin public auth shell
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/login', hasSessionMarker: true }).isPublicAuth, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/dfunny/login', hasSessionMarker: true }).isPublicAuth, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/admin' }).isPublicAuth, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/platform' }).isPublicAuth, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/ops' }).isPublicAuth, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/register' }).isPublicAuth, false);
  assert.equal(resolvePublicStorefrontRoute({ pathname: '/catalogs' }).isPublicAuth, false);
});
