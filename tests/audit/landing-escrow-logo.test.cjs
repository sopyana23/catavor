// Regresi paritas: kartu mitra escrow di landing publik harus menampilkan
// LOGO MITRA dari setelan platform di ketiga form-factor.
//
// Sebelum perbaikan, tablet hanya merender ikon generik <BadgeCheck> dan tidak
// pernah membaca rekber_logo_url — sementara desktop (App.tsx:15881) dan mobile
// (App.tsx:16440) merender logo yang diunggah admin. Hasilnya landing tablet
// tidak menampilkan mitra resmi yang sama dengan dua form-factor lain, dan
// jumlah <img> di landing tablet 0 sementara desktop/mobile 1.
//
// Jalankan: node --test tests/audit/landing-escrow-logo.test.cjs
// Prasyarat: public/{desktop,mobile,tablet} sudah dibangun (npm run build).

const { before, after, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

const origin = 'https://landing-escrow.invalid';
const publicRoot = path.resolve(__dirname, '../../public');

// Serve a real PNG at a distinct configured URL. A default brand image must not satisfy this check.
const LOGO = '/fixtures/partner-logo.png';
const PARTNER = 'Rekber Syariah Uji';

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

const settings = {
  rekber_logo_url: LOGO,
  rekber_partner_name: PARTNER,
  rekber_website_url: 'https://rekbersyariah.com',
  rekber_enabled: '1',
  ga_enabled: '0',
  ads_enabled: '0',
};

async function openLanding(bundle, width, height, config = settings) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    hasTouch: bundle !== 'desktop',
    serviceWorkers: 'block',
  });
  await ctx.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === LOGO) {
      return route.fulfill({ path: path.join(publicRoot, bundle, 'img', 'logo.png') });
    }
    if (url.pathname.startsWith('/api/')) {
      if (req.method() !== 'GET') return route.fulfill({ status: 405, json: {} });
      if (url.pathname.includes('/stream') || url.pathname.includes('/ticket')) return route.abort();
      if (['/api/settings', '/api/admin/settings'].includes(url.pathname)) {
        return route.fulfill({ json: { success: true, data: config } });
      }
      return route.fulfill({ json: { success: true, data: [], stores: [], summary: {} } });
    }
    const asset = url.pathname === '/' || url.pathname === '/index.html'
      ? path.join(publicRoot, bundle, 'index.html')
      : path.resolve(publicRoot, '.' + decodeURIComponent(url.pathname));
    const rel = path.relative(publicRoot, asset);
    if (rel.startsWith('..') || path.isAbsolute(rel)) return route.abort();
    try { return await route.fulfill({ path: asset }); } catch { return route.abort(); }
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  return { ctx, page };
}

for (const [bundle, width, height] of [['desktop', 1440, 900], ['tablet', 1024, 768], ['mobile', 390, 844]]) {
  it(bundle + ' keeps analytics off when an opt-out cannot be persisted', async () => {
    const { ctx, page } = await openLanding(bundle, width, height, {
      ...settings, ga_enabled: '1', ga_measurement_id: 'G-FIXTURE123',
    });
    try {
      await page.goto(origin + '/', { waitUntil: 'networkidle' });
      const countViews = () => page.evaluate(() =>
        (window.dataLayer || []).filter(entry => entry[0] === 'event' && entry[1] === 'page_view').length);
      assert.equal(await countViews(), 0);
      await page.getByRole('dialog', { name: /Preferensi Cookie/ }).getByRole('button', { name: 'Terima Semua' }).click();
      await page.waitForFunction(() => !!document.getElementById('catavor-ga4-script'));
      assert.equal(await countViews(), 1);
      await page.locator('summary').filter({ hasText: 'Preferensi cookie' }).click();
      await page.evaluate(() => {
        const blocked = () => { throw new DOMException('Storage blocked', 'SecurityError'); };
        for (const method of ['setItem', 'removeItem']) {
          const original = Storage.prototype[method];
          Storage.prototype[method] = function (...args) {
            if (this === localStorage) blocked();
            return original.apply(this, args);
          };
        }
      });
      await page.getByRole('button', { name: 'Hanya yang penting' }).click();
      await page.getByText(/Pilihan tidak dapat disimpan/).waitFor({ state: 'visible' });
      await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: null })));
      assert.equal(await page.evaluate(() => window['ga-disable-G-FIXTURE123']), true);
      assert.equal(await page.locator('#catavor-ga4-script').count(), 0);
      assert.equal(await countViews(), 1);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await page.reload({ waitUntil: 'networkidle' });
      assert.equal(await countViews(), 0);
      assert.equal(await page.locator('#catavor-ga4-script').count(), 0);
    } finally {
      await ctx.close();
    }
  });

  it(`${bundle}: landing menampilkan logo mitra escrow dari setelan platform`, async () => {
    const { ctx, page } = await openLanding(bundle, width, height);
    try {
      await page.goto(origin + '/', { waitUntil: 'networkidle' });
      const guide = page.locator('details.transaction-guide');
      const toggle = guide.locator('summary').filter({ hasText: PARTNER });
      assert.equal(await guide.getAttribute('open'), null);
      await toggle.click();
      const logo = guide.getByAltText(PARTNER, { exact: true });
      await logo.scrollIntoViewIfNeeded();
      await logo.waitFor({ state: 'visible' });
      assert.equal(await logo.getAttribute('src'), LOGO);
      assert.match(await page.locator('body').innerText(), /rekber|escrow/i);
      await page.waitForFunction(src => {
        const img = document.querySelector(`img[src="${src}"]`);
        return img?.complete && img.naturalWidth > 0;
      }, LOGO);
      await logo.evaluate(img => img.decode());
      await toggle.click();
      assert.equal(await guide.getAttribute('open'), null);
    } finally {
      await ctx.close();
    }
  });
}
