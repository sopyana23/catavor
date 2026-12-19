// Run with node --test tests/checkout-proof.test.mjs after npm ci in tests and each frontend.
// Bundle the real checkout in memory. All requests, including proof uploads, stay inside Playwright.
import { before, after, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const origin = 'https://checkout.invalid';
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function bundleCheckout(device) {
  const root = fileURLToPath(new URL('../frontend/' + device + '/', import.meta.url));
  const resolve = createRequire(root + 'package.json').resolve;
  const { build } = await import(pathToFileURL(resolve('vite')));
  const { default: react } = await import(pathToFileURL(resolve('@vitejs/plugin-react')));
  const component = device === 'tablet' ? 'TabletSubscriptionModal' : 'SubscriptionModal';
  const entry = root.replaceAll('\\', '/') + 'checkout-fixture.tsx';
  const { output } = await build({
    root, configFile: false, envFile: false, logLevel: 'error',
    resolve: { dedupe: ['react', 'react-dom', 'lucide-react'] },
    plugins: [react(), {
      name: 'checkout-fixture',
      resolveId(id) { if (id === entry) return entry; },
      load(id) {
        if (id !== entry) return;
        return `
          import { createRoot } from 'react-dom/client';
          import { ${component} as Checkout } from './src/components/${component}';
          const plans = [
            { code: 'free', name: 'Gratis', price_monthly: 0 },
            { code: 'pro_starter', name: 'Pro Starter', price_monthly: 30000 },
            { code: 'pro_business', name: 'Pro Business', price_monthly: 129000 },
          ].map(p => ({...p, is_active: true, features: []}));
          const credit = Number(new URLSearchParams(location.search).get('credit'));
          const quota = { store_slug: 'fixture', plan: plans[credit ? 1 : 0], remaining_credit_amount: credit };
          const settings = { payment_system_mode: 'manual_qris', payment_manual_enabled: '1',
            payment_manual_qris_enabled: '1', payment_manual_bank_enabled: '0', payment_manual_ewallet_enabled: '0',
            payment_qris_manual_merchant: 'Lab', payment_gateway_aulaa_enabled: '0' };
          window.fixture = { plans, settings, messages: [] };
          createRoot(document.getElementById('app')).render(
            <Checkout isOpen initialPlan="pro_business" onClose={() => {}} showToast={message => window.fixture.messages.push(message)}
              token="fixture" storeSlug="fixture" apiBase="/api" currentQuota={quota} quota={quota}
              plans={plans} settings={settings} />
          );
        `;
      },
    }],
    build: { write: false, minify: false, rolldownOptions: { input: entry } },
  });
  return output.find(asset => asset.isEntry).code;
}

for (const [device, width] of [['mobile', 390], ['tablet', 820], ['desktop', 1400]]) {
  it(device + ' binds payment proof to the confirmed price and ignores late uploads', async t => {
    const script = await bundleCheckout(device);
    const page = await browser.newPage({ viewport: { width, height: 880 } });
    t.after(() => page.close());
    page.setDefaultTimeout(8000);
    const orders = [];
    let discount = 10000;
    let uploads = 0;
    let pending;
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      switch (url.pathname) {
        case '/':
          return route.fulfill({ contentType: 'text/html', body: '<div id="app"></div><script type="module" src="/main.js"></script>' });
        case '/main.js':
          return route.fulfill({ contentType: 'application/javascript', body: script });
        case '/api/subscription/verify-coupon':
          return route.fulfill({ json: { success: true, coupon: {
            code: 'SAVE', type: discount === 129000 ? 'free' : 'discount', discount,
          } } });
        case '/api/storage/upload': {
          const id = ++uploads;
          if (pending && await pending === 'failed') {
            return route.fulfill({ status: 400, json: {success: false, message: 'Stale upload failed'} });
          }
          return route.fulfill({ json: { success: true, url: '/proof-' + id + '.png' } });
        }
        case '/api/subscription/order':
          orders.push(route.request().postDataJSON());
          return route.fulfill({ status: 409, json: { success: false, code: 'PLAN_PRICE_CHANGED' } });
        default: {
          if (!url.pathname.startsWith('/api/')) return route.abort();
          const data = await page.evaluate(key => window.fixture[key], url.pathname.endsWith('/plans') ? 'plans' : 'settings');
          return route.fulfill({ json: { success: true, data } });
        }
      }
    });
    const apply = page.getByRole('button', {name: 'Terapkan', exact: true});
    const remove = page.getByRole('button', {name: /Hapus/}).first();
    const send = page.getByRole('button', {name: /Kirim Bukti/}).first();
    const preview = page.locator('img[alt=Bukti]');
    const upload = () => page.locator('input[type=file]').first().setInputFiles({
      name: 'proof.png', mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP2kAAAAASUVORK5CYII=', 'base64'),
    });
    const applyCoupon = async () => {
      await page.locator('input[type=text]').first().fill('SAVE');
      await apply.click();
      await remove.waitFor({ state: 'visible' });
    };
    await page.goto(origin + '/?plan=pro_business&credit=15000', {waitUntil: 'networkidle'});
    await page.locator('input[placeholder*="Budi"]').first().fill('Fixture');
    const phone = page.locator('input[type=tel]');
    if (await phone.count()) await phone.first().fill('081234567891');

    for (const amount of [10000, 5000]) {
      discount = amount;
      await applyCoupon();
      await upload();
      await send.click();
      await apply.waitFor({ state: 'visible' });
      await preview.waitFor({ state: 'detached' });
      const order = orders.at(-1);
      assert.equal(order.expected_unit_price, 129000);
      assert.equal(order.expected_discount_amount, amount);
      assert.equal(order.expected_final_amount, 129000 - 15000 - amount);
      assert.equal(order.payment_proof_url, '/proof-' + orders.length + '.png');
    }
    const uploadAndWait = async () => {
      const done = page.waitForResponse(res => res.url().includes('storage/upload'));
      await upload();
      assert.equal(await (await done).finished(), null);
      await preview.waitFor({ state: 'visible' });
      await send.and(page.locator('button:enabled')).waitFor({ state: 'visible' });
    };
    const expectProofCleared = async () => {
      await preview.waitFor({ state: 'detached' });
      if (device === 'tablet') {
        const blocked = page.getByRole('button', {name: 'Unggah Bukti Transfer untuk Melanjutkan'});
        await blocked.waitFor({ state: 'visible' });
        assert.equal(await blocked.isDisabled(), true);
      } else {
        await send.click();
        await page.getByText(/(harap|mohon) unggah bukti transfer/i).first().waitFor({ state: 'visible' });
      }
      assert.equal(orders.length, 2);
    };
    await uploadAndWait();
    await applyCoupon();
    await expectProofCleared();
    await uploadAndWait();
    await remove.click();
    await expectProofCleared();

    for (const result of ['success', 'failed']) {
      let unblock;
      pending = new Promise(resolve => { unblock = resolve; });
      const response = page.waitForResponse(res => res.url().includes('storage/upload'));
      await upload();
      await preview.waitFor({state: 'attached'});
      await applyCoupon();
      await page.evaluate(() => { window.fixture.messages.length = 0; });
      unblock(result);
      await (await response).finished();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.deepEqual(await page.evaluate(() => window.fixture.messages), []);
      assert.equal(await page.getByText('Stale upload failed').count(), 0);
      await expectProofCleared();
      await remove.click();
    }

    discount = 129000;
    await page.goto(origin + '/?plan=pro_business', {waitUntil: 'networkidle'});
    await applyCoupon();
    await page.getByRole('button', {name: /Aktifkan Paket/}).click();
    await apply.waitFor({state: 'visible'});
    assert.equal(orders.length, 3);
    assert.equal(orders[2].expected_final_amount, 0);
    assert.ok(!orders[2].payment_proof_url);
  });
}
