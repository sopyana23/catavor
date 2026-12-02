import assert from 'node:assert/strict';
import test from 'node:test';
import { resolvePortalTabPath } from './portalTabRoute.ts';

test('resolvePortalTabPath preserves /bantuan and help aliases instead of resetting to /', () => {
  assert.equal(resolvePortalTabPath({ portalTab: 'help', currentPath: '/bantuan' }), '/bantuan');
  assert.equal(resolvePortalTabPath({ portalTab: 'help', currentPath: '/bantuan/' }), '/bantuan');
  assert.equal(resolvePortalTabPath({ portalTab: 'help', currentPath: '/help' }), '/help');
  assert.equal(resolvePortalTabPath({ portalTab: 'help', currentPath: '/support' }), '/support');
  assert.equal(resolvePortalTabPath({ portalTab: 'help', currentPath: '/' }), '/bantuan');
});

test('resolvePortalTabPath maps and preserves all policy and onboarding routes accurately', () => {
  assert.equal(resolvePortalTabPath({ portalTab: 'prohibited', currentPath: '/barang-terlarang' }), '/barang-terlarang');
  assert.equal(resolvePortalTabPath({ portalTab: 'prohibited', currentPath: '/prohibited' }), '/prohibited');
  assert.equal(resolvePortalTabPath({ portalTab: 'subscription', currentPath: '/ketentuan-langganan' }), '/ketentuan-langganan');
  assert.equal(resolvePortalTabPath({ portalTab: 'transactions', currentPath: '/pedoman-transaksi' }), '/pedoman-transaksi');
  assert.equal(resolvePortalTabPath({ portalTab: 'moderation', currentPath: '/standar-moderasi' }), '/standar-moderasi');
  assert.equal(resolvePortalTabPath({ portalTab: 'terms', currentPath: '/terms' }), '/terms');
  assert.equal(resolvePortalTabPath({ portalTab: 'privacy', currentPath: '/privacy' }), '/privacy');
  assert.equal(resolvePortalTabPath({ portalTab: 'acceptable_use', currentPath: '/acceptable-use' }), '/acceptable-use');
  assert.equal(resolvePortalTabPath({ portalTab: 'login', currentPath: '/forgot-password' }), '/login');
  assert.equal(
    resolvePortalTabPath({ portalTab: 'register', currentPath: '/register', registerStep: 3, registerPlan: 'pro_starter' }),
    '/register/step-3?plan=pro_starter'
  );
  assert.equal(
    resolvePortalTabPath({ portalTab: 'checkout', currentPath: '/checkout', registerPlan: 'pro_business', registerBillingCycle: 'annual' }),
    '/checkout?plan=pro_business&billing=annual'
  );
  assert.equal(resolvePortalTabPath({ portalTab: 'home', currentPath: '/' }), '/');
});
