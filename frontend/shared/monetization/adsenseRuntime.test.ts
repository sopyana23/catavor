import test from 'node:test';
import assert from 'node:assert/strict';
import { initGoogleAnalytics, setStoredConsent, trackPageView } from './adsenseRuntime.ts';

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
        tagName: tag.toUpperCase(),
        id: '',
        async: false,
        src: '',
      };
    },
  };

  const mockWindow: any = {
    location: { pathname: '/dfauna', search: '', href: 'https://catavor.com/dfauna' },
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

  return { mockWindow, appended, dispatched };
}

test('initGoogleAnalytics pushes native Arguments objects into window.dataLayer', () => {
  const { mockWindow, appended } = setupBrowserGlobals();

  initGoogleAnalytics('G-D30EHH5K3K', true);
  // Immediate duplicate trackPageView for same path within 500ms should be suppressed
  trackPageView('/dfauna', 'DFauna');

  assert.equal(appended.length, 1);
  assert.equal(
    appended[0].src,
    'https://www.googletagmanager.com/gtag/js?id=G-D30EHH5K3K'
  );
  assert.ok(Array.isArray(mockWindow.dataLayer));
  assert.equal(mockWindow.dataLayer.length, 3);

  for (const entry of mockWindow.dataLayer) {
    assert.equal(
      Object.prototype.toString.call(entry),
      '[object Arguments]',
      'gtag.js requires Arguments objects rather than plain Array instances'
    );
  }

  assert.equal(mockWindow.dataLayer[0][0], 'consent');
  assert.equal(mockWindow.dataLayer[0][1], 'default');
  assert.equal(mockWindow.dataLayer[1][0], 'js');
  assert.equal(mockWindow.dataLayer[2][0], 'config');
  assert.equal(mockWindow.dataLayer[2][1], 'G-D30EHH5K3K');

  setStoredConsent('accepted');
  assert.equal(mockWindow.dataLayer.length, 4);
  assert.equal(
    Object.prototype.toString.call(mockWindow.dataLayer[3]),
    '[object Arguments]'
  );
  assert.equal(mockWindow.dataLayer[3][0], 'consent');
  assert.equal(mockWindow.dataLayer[3][1], 'update');
  assert.equal(mockWindow.dataLayer[3][2].analytics_storage, 'granted');
});
