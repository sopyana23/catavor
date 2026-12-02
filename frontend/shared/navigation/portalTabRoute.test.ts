import assert from 'node:assert/strict';
import test from 'node:test';
import { hasRegistrationCheckoutDraft, resolvePortalTabPath } from './portalTabRoute.ts';

test('resolvePortalTabPath preserves /bantuan and help aliases instead of resetting to /', () => {
  assert.equal(resolvePortalTabPath({ portalTab: 'help', currentPath: '/bantuan' }), '/bantuan');
  assert.equal(resolvePortalTabPath({ portalTab: 'help', currentPath: '/bantuan/' }), '/bantuan');
  assert.equal(resolvePortalTabPath({ portalTab: 'help', currentPath: '/help' }), '/help');
  assert.equal(resolvePortalTabPath({ portalTab: 'help', currentPath: '/support' }), '/support');
  assert.equal(resolvePortalTabPath({ portalTab: 'help', currentPath: '/' }), '/bantuan');
});

test('resolvePortalTabPath canonicalizes all 14 legal URLs into 7 single canonical routes', () => {
  assert.equal(resolvePortalTabPath({ portalTab: 'terms', currentPath: '/syarat-ketentuan' }), '/terms');
  assert.equal(resolvePortalTabPath({ portalTab: 'terms', currentPath: '/policies' }), '/terms');
  assert.equal(resolvePortalTabPath({ portalTab: 'terms', currentPath: '/legal' }), '/terms');
  assert.equal(resolvePortalTabPath({ portalTab: 'terms', currentPath: '/kebijakan' }), '/terms');
  assert.equal(resolvePortalTabPath({ portalTab: 'privacy', currentPath: '/kebijakan-privasi' }), '/privacy');
  assert.equal(resolvePortalTabPath({ portalTab: 'acceptable_use', currentPath: '/ketentuan-penggunaan' }), '/acceptable-use');
  assert.equal(resolvePortalTabPath({ portalTab: 'prohibited', currentPath: '/prohibited' }), '/barang-terlarang');
  assert.equal(resolvePortalTabPath({ portalTab: 'prohibited', currentPath: '/barang-terlarang' }), '/barang-terlarang');
  assert.equal(resolvePortalTabPath({ portalTab: 'subscription', currentPath: '/subscription' }), '/ketentuan-langganan');
  assert.equal(resolvePortalTabPath({ portalTab: 'transactions', currentPath: '/transactions' }), '/pedoman-transaksi');
  assert.equal(resolvePortalTabPath({ portalTab: 'moderation', currentPath: '/moderation' }), '/standar-moderasi');
});

test('resolvePortalTabPath handles checkout drafts, onboarding steps, and login cleanly', () => {
  assert.equal(resolvePortalTabPath({ portalTab: 'login', currentPath: '/forgot-password' }), '/login');
  assert.equal(
    resolvePortalTabPath({ portalTab: 'register', currentPath: '/register', registerStep: 3, registerPlan: 'pro_starter' }),
    '/register/step-3?plan=pro_starter'
  );
  assert.equal(
    resolvePortalTabPath({ portalTab: 'checkout', currentPath: '/checkout', hasCheckoutDraft: false, registerPlan: 'free' }),
    '/checkout'
  );
  assert.equal(
    resolvePortalTabPath({ portalTab: 'checkout', currentPath: '/checkout', hasCheckoutDraft: false, registerPlan: 'pro_starter' }),
    '/checkout?plan=pro_starter'
  );
  assert.equal(
    resolvePortalTabPath({ portalTab: 'checkout', currentPath: '/checkout', hasCheckoutDraft: true, registerPlan: 'pro_business', registerBillingCycle: 'annual' }),
    '/checkout?plan=pro_business&billing=annual'
  );
  assert.equal(resolvePortalTabPath({ portalTab: 'home', currentPath: '/' }), '/');
});

test('hasRegistrationCheckoutDraft validates email and store_slug cleanly', () => {
  assert.equal(hasRegistrationCheckoutDraft(null), false);
  assert.equal(hasRegistrationCheckoutDraft({ email: 'a@b.com', store_slug: '' }), false);
  assert.equal(hasRegistrationCheckoutDraft({ email: 'a@b.com', store_slug: 'toko-satu' }), true);
});
