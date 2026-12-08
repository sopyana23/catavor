import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeClientPreloadImageHref,
  syncLcpPreloadLink,
  type MinimalHeadDoc,
  type MinimalLinkEl,
} from './lcpPreload.ts';

function makeFakeDoc(initialLinks: Array<Record<string, string>> = []) {
  const links: Array<MinimalLinkEl & { attrs: Record<string, string> }> = [];
  const createEl = (attrs: Record<string, string> = {}) => {
    const el: MinimalLinkEl & { attrs: Record<string, string> } = {
      rel: attrs.rel || '',
      as: attrs.as || '',
      href: attrs.href || '',
      attrs: { ...attrs },
      getAttribute(name: string) {
        if (name === 'rel') return this.attrs.rel ?? (this.rel || null);
        if (name === 'as') return this.attrs.as ?? (this.as || null);
        return this.attrs[name] ?? null;
      },
      setAttribute(name: string, value: string) {
        this.attrs[name] = value;
        if (name === 'href') this.href = value;
        if (name === 'rel') this.rel = value;
        if (name === 'as') this.as = value;
      },
      remove() {
        const idx = links.indexOf(this);
        if (idx >= 0) links.splice(idx, 1);
      },
    };
    return el;
  };
  for (const init of initialLinks) links.push(createEl(init));

  const doc: MinimalHeadDoc = {
    head: {
      querySelector(sel: string) {
        if (sel.includes('data-catavor-lcp-preload="client"')) {
          return links.find((l) => l.getAttribute('data-catavor-lcp-preload') === 'client') || null;
        }
        return links[0] || null;
      },
      querySelectorAll() {
        return [...links];
      },
      appendChild(el) {
        links.push(el as MinimalLinkEl & { attrs: Record<string, string> });
      },
    },
    createElement() {
      return createEl();
    },
  };
  return { doc, links };
}

test('sanitizeClientPreloadImageHref accepts safe public URLs and rejects unsafe/private/data URLs', () => {
  assert.equal(
    sanitizeClientPreloadImageHref('/storage/stores/1/branding/2026/12/cover.webp'),
    '/storage/stores/1/branding/2026/12/cover.webp',
  );
  assert.equal(
    sanitizeClientPreloadImageHref('https://catavor.com/storage/stores/1/products/2026/12/a.webp'),
    'https://catavor.com/storage/stores/1/products/2026/12/a.webp',
  );
  for (const bad of [
    '',
    null,
    undefined,
    'data:image/webp;base64,AAA',
    'blob:https://catavor.com/123',
    'javascript:alert(1)',
    '/storage/private/stores/1/billing/proof.webp',
    '//evil.example/img.webp',
    '/storage/../secret.webp',
  ]) {
    assert.equal(sanitizeClientPreloadImageHref(bad), '');
  }
});

test('syncLcpPreloadLink deduplicates server preload, inserts client preload, and cleans up on unmount', () => {
  const hero = 'https://catavor.com/storage/stores/1/branding/2026/12/cover.webp';
  const detail = 'https://catavor.com/storage/stores/1/products/2026/12/item.webp';

  // 1. Server preload already matches -> zero duplicate inserted
  const { doc, links } = makeFakeDoc([
    { rel: 'preload', as: 'image', href: hero, fetchpriority: 'high', 'data-catavor-lcp-preload': 'server' },
  ]);
  syncLcpPreloadLink(doc, hero);
  assert.equal(links.length, 1);

  // 2. Navigate to product detail -> inserts single managed client preload link
  const cleanup = syncLcpPreloadLink(doc, detail);
  assert.equal(links.length, 2);
  assert.equal(links[1].getAttribute('href'), detail);
  assert.equal(links[1].getAttribute('fetchpriority'), 'high');
  assert.equal(links[1].getAttribute('data-catavor-lcp-preload'), 'client');

  // 3. Cleanup removes only the client preload link and leaves server tag intact
  cleanup();
  assert.equal(links.length, 1);
  assert.equal(links[0].getAttribute('data-catavor-lcp-preload'), 'server');
});
