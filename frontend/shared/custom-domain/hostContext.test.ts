import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPublicStorePath,
  getPublicStorePathPrefix,
  isOnActiveCustomDomain,
  parsePublicStoreSubroute,
  type CustomDomainMeta,
} from './hostContext.ts';

const customTokren: CustomDomainMeta = { host: 'tokren.web.id', slug: 'yuok' };
const platformHost: CustomDomainMeta = { host: null, slug: null };

describe('hostContext custom domain routing helpers', () => {
  it('keeps public storefront root at / instead of /<slug> on verified custom domains', () => {
    assert.equal(isOnActiveCustomDomain('yuok', customTokren), true);
    assert.equal(getPublicStorePathPrefix('yuok', customTokren), '');
    assert.equal(buildPublicStorePath('yuok', '', customTokren), '/');
    assert.equal(buildPublicStorePath('yuok', '/about', customTokren), '/about');
    assert.equal(buildPublicStorePath('yuok', '/about/share', customTokren), '/about/share');
  });

  it('preserves /<slug> paths on platform host (catavor.com)', () => {
    assert.equal(isOnActiveCustomDomain('yuok', platformHost), false);
    assert.equal(getPublicStorePathPrefix('yuok', platformHost), '/yuok');
    assert.equal(buildPublicStorePath('yuok', '', platformHost), '/yuok');
    assert.equal(buildPublicStorePath('yuok', '/about', platformHost), '/yuok/about');
    assert.equal(buildPublicStorePath('yuok', '/about/share', platformHost), '/yuok/about/share');
  });

  it('parses /about and /about/share identically on custom domain and /<slug>/about', () => {
    assert.deepEqual(parsePublicStoreSubroute('/', 'yuok', customTokren), { sub: null, subSub: null });
    assert.deepEqual(parsePublicStoreSubroute('/about', 'yuok', customTokren), { sub: 'about', subSub: null });
    assert.deepEqual(parsePublicStoreSubroute('/about/share', 'yuok', customTokren), { sub: 'about', subSub: 'share' });
    assert.deepEqual(parsePublicStoreSubroute('/yuok/about/share', 'yuok', platformHost), { sub: 'about', subSub: 'share' });
    assert.deepEqual(parsePublicStoreSubroute('/u/yuok', 'yuok', platformHost), { sub: null, subSub: null });
    assert.deepEqual(parsePublicStoreSubroute('/u/yuok/about/share', 'yuok', platformHost), { sub: 'about', subSub: 'share' });
  });
});
