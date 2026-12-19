import test from 'node:test';
import assert from 'node:assert/strict';
import { initGoogleAnalytics, setStoredConsent, trackPageView, trackEvent } from './adsenseRuntime.ts';

function setupBrowserGlobals() {
  const appended: any[] = [];
  const byId = new Map<string, any>();
  const storage = new Map<string, string>();
  const dispatched: string[] = [];

  const mockDoc = {
    head: {
      appendChild(node: any) {
        appended.push(node);
        if (node.id) byId.set(node.id, node);
      },
    },
    getElementById(id: string) {
      return byId.get(id) || null;
    },
    createElement(tag: string) {
      return {
        remove() { byId.delete(this.id); },
        tagName: tag.toUpperCase(),
        id: '',
        async: false,
        src: '',
      };
    },
  };

  const storageListeners: Array<(event: {key: string | null}) => void> = [];
  const mockWindow: any = {
    addEventListener: (name: string, fn: (event: {key: string | null}) => void) => {
      if (name === 'storage') storageListeners.push(fn);
    },
    location: { origin: 'https://example.invalid', pathname: '/dfauna', search: '?item=123&private=test', href: 'https://example.invalid/dfauna?item=123&private=test#private' },
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
    },
    dispatchEvent: (ev: any) => dispatched.push(String(ev?.type || '')),
  };

  (globalThis as any).window = mockWindow;
  (globalThis as any).document = mockDoc;
  (globalThis as any).CustomEvent = class {
    type: string;
    detail: any;
    constructor(type: string, init?: { detail?: any }) {
      this.type = type;
      this.detail = init?.detail;
    }
  };

  return { mockWindow, appended, dispatched, storage, storageListeners };
}

test('GA requires consent and sends a single public label without the URL or referrer', () => {
  const { mockWindow, appended } = setupBrowserGlobals();
  initGoogleAnalytics('G-D30EHH5K3K', true);
  assert.equal(appended.length, 0);
  setStoredConsent('essential_only');
  trackPageView();
  assert.equal(appended.length, 0);
  assert.equal(mockWindow.dataLayer[0][2].analytics_storage, 'denied');
  setStoredConsent('accepted');
  trackPageView();
  assert.equal(appended.length, 1);
  assert.equal(appended[0].referrerPolicy, 'no-referrer');
  assert.equal(appended[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-D30EHH5K3K');
  const events = mockWindow.dataLayer;
  for (const entry of events) assert.equal(Object.prototype.toString.call(entry), '[object Arguments]');
  assert.equal(events[2][2].analytics_storage, 'granted');
  assert.equal(events[3][0], 'js');
  assert.equal(events[4][0], 'config');
  assert.equal(events[4][2].send_page_view, false);
  assert.equal(events[4][2].page_location, 'https://example.invalid/item');
  assert.equal(events.length, 6);
  assert.equal(events[5][1], 'page_view');
  assert.deepEqual(events[5][2], {
    page_path: '/item', page_location: 'https://example.invalid/item', page_title: 'item', page_referrer: '',
  });
  assert.doesNotMatch(JSON.stringify(events), /dfauna|private|123/);
  mockWindow.location.pathname = '/dfauna/admin';
  trackPageView();
  trackEvent('example');
  assert.equal(events.length, 6);
});

test('GA stops after consent is revoked, including in a sibling tab, or settings disable it', () => {
  const { mockWindow, appended, storage, storageListeners } = setupBrowserGlobals();
  setStoredConsent('accepted');
  initGoogleAnalytics('G-D30EHH5K3K', true);
  assert.equal(appended.length, 1);
  storage.clear();
  storageListeners[0]({key: null});
  assert.equal(mockWindow['ga-disable-G-D30EHH5K3K'], true);
  assert.equal(mockWindow.dataLayer.at(-1)[2].analytics_storage, 'denied');
  setStoredConsent('accepted');
  assert.equal(appended.length, 2);
  setStoredConsent('essential_only');
  const before = mockWindow.dataLayer.length;
  trackEvent('test');
  trackPageView();
  assert.equal(mockWindow.dataLayer.length, before);
  initGoogleAnalytics('', false);
  setStoredConsent('accepted');
  assert.equal(appended.length, 2);
});

test('GA skips login, recovery, preview and administrative routes even with consent', () => {
  const { mockWindow, appended } = setupBrowserGlobals();
  setStoredConsent('accepted');
  for (const path of ['/login', '/reset-password', '/dfauna/preview', '/dfauna/admin', '/platform']) {
    mockWindow.location.pathname = path;
    initGoogleAnalytics('G-D30EHH5K3K', true);
  }
  assert.equal(appended.length, 0);
});
