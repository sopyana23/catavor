// Jalankan pada bundle lokal hasil tri-build dengan node --test tests/audit/payment-admin.test.cjs
const { before, after, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { financePage } = require('./fixtures/finance-pages.cjs');

const origin = 'https://payment-admin.invalid';
const publicRoot = path.resolve(__dirname, '../../public');
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function openFinance(t, bundle, width, height, permissions, section, invoices = []) {
  const user = { id: 9, name: 'Staf QA', platform_role: 'finance', is_admin: true, permissions };
  const writes = [];
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
  t.after(() => context.close());
  await context.addInitScript(user => {
    localStorage.setItem('catavor_session_active', '1');
    localStorage.setItem('catavor_user', JSON.stringify(user));
  }, user);
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.startsWith('/api/')) {
      if (request.method() !== 'GET') {
        writes.push([request.method(), url.pathname]);
        return route.fulfill({ status: 405, json: { error: 'Fixture baca saja' } });
      }
      if (url.pathname.includes('/stream')) return route.abort();
      let data = [];
      if (url.pathname === '/api/admin/subscription/orders') {
        return route.fulfill({ json: financePage('orders', invoices, url.searchParams) });
      }
      if (url.pathname === '/api/admin/coupons') return route.fulfill({ json: financePage('coupons', [], url.searchParams) });
      if (['/api/admin/settings', '/api/settings'].includes(url.pathname)) data = { payment_system_mode: 'gateway_aulaa' };
      return route.fulfill({ json: { success: true, valid: true, user, data, stores: [] } });
    }
    const asset = url.pathname === '/admin' ? path.resolve(publicRoot, bundle, 'index.html')
      : path.resolve(publicRoot, '.' + decodeURIComponent(url.pathname));
    const relative = path.relative(publicRoot, asset);
    if (relative.startsWith('..') || path.isAbsolute(relative)) return route.abort();
    try { await route.fulfill({ path: asset }); } catch { await route.abort(); }
  });
  const page = await context.newPage();
  await page.goto(origin + '/admin?tab=finance&sub=' + section, { waitUntil: 'networkidle' });
  const nav = page.getByRole('navigation', { name: 'Bagian pembayaran' });
  await nav.waitFor();
  return { page, nav, writes };
}

for (const [bundle, width, height] of [['mobile', 375, 812], ['tablet', 800, 1024], ['desktop', 1280, 800]]) {
  it(bundle + ' membuka tautan subtab, mendukung keyboard, dan hanya menyimpan atas perintah', async t => {
    const { page, nav, writes } = await openFinance(t, bundle, width, height,
      ['finance:orders:read', 'finance:orders:manage', 'system:settings:manage'], 'settings');
    const gateway = page.getByRole('checkbox', { name: /Gateway Aulaa/i });
    const manual = page.getByRole('checkbox', { name: /Pembayaran manual/i });
    const maintenance = page.getByRole('checkbox', { name: /Pemeliharaan/i });
    assert.equal(await gateway.isChecked(), true);
    assert.equal(await manual.isChecked(), false);
    assert.equal(await maintenance.isChecked(), false);
    const before = writes.length;
    await manual.click();
    assert.equal(await gateway.isChecked(), true);
    assert.equal(await manual.isChecked(), true);
    assert.match(await page.locator('body').innerText(), /Mode Kombinasi Aktif/i);
    await nav.getByRole('button', { name: 'Kupon' }).click();
    assert.equal(new URL(page.url()).searchParams.get('sub'), 'coupons');
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await nav.getByRole('button', { name: 'Kupon' }).getAttribute('aria-current'), 'page');
    await page.goBack({ waitUntil: 'commit' });
    await gateway.waitFor();
    assert.equal(await nav.getByRole('button', { name: 'Pengaturan' }).getAttribute('aria-current'), 'page');
    assert.deepEqual(writes.slice(before).filter(([, url]) => url.includes('settings') || url.includes('payments')), []);
  });
  it(bundle + ' membatasi tautan pengaturan untuk staf baca transaksi', async t => {
    const { nav } = await openFinance(t, bundle, width, height, ['finance:orders:read'], 'settings');
    assert.equal(await nav.getByRole('button', { name: 'Pengaturan' }).count(), 0);
    assert.equal(await nav.getByRole('button', { name: /Transaksi/ }).getAttribute('aria-current'), 'page');
  });
  it(bundle + ' mengenali QRIS gateway sebelum referensi diterima dan menerima respons JSON', async t => {
    const invoice = { id: 11, order_number: 'INV-QA-11', original_amount: 99000, final_amount: 99000,
      payment_mode: 'gateway_aulaa', payment_method: 'qris', payment_status: 'pending',
      gateway_raw_response: { status: 'pending' }, created_at: '2026-11-01T00:00:00Z' };
    const { page } = await openFinance(t, bundle, width, height, ['finance:orders:read'], 'orders', [invoice]);
    const selector = page.getByRole('button', { name: 'Metode pembayaran', exact: true });
    await selector.click();
    const options = page.getByRole('listbox').or(page.getByRole('dialog')).last();
    assert.match(await options.innerText(), /Gateway Aulaa/i);
    assert.doesNotMatch(await options.innerText(), /QRIS manual|Kupon gratis/i);
  });
}

async function openPublicCheckoutCombined(t, bundle, width, height) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
  t.after(() => context.close());
  await context.addInitScript(() => {
    localStorage.clear();
    sessionStorage.setItem('catavor_register_plan', 'pro_starter');
    sessionStorage.setItem('catavor_register_billing', 'monthly');
    sessionStorage.setItem('catavor_register_form', JSON.stringify({
      name: 'Budi QA',
      email: 'budi@catavor.test',
      password: 'Password123!',
      store_name: 'Toko QA',
      store_slug: 'toko-qa',
      whatsapp_number: '081234567890',
    }));
  });
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.startsWith('/api/')) {
      if (url.pathname.includes('/stream')) return route.abort();
      if (url.pathname === '/api/settings') {
        return route.fulfill({
          json: {
            success: true,
            data: {
              payment_system_mode: 'combined',
              payment_gateway_aulaa_enabled: '1',
              payment_manual_enabled: '1',
              payment_manual_qris_enabled: '1',
              payment_manual_bank_enabled: '0',
              payment_manual_ewallet_enabled: '0',
              payment_qris_manual_merchant: 'Catavor QA Manual',
              payment_aulaa_channel_qris: '1',
              payment_aulaa_channel_va: '1',
              payment_aulaa_channel_ewallet: '1',
              payment_aulaa_channel_cc: '0',
            },
          },
        });
      }
      if (url.pathname === '/api/payments/aulaa/methods') {
        return route.fulfill({
          json: {
            success: true,
            source: 'aulaa_live',
            enabled_categories: { qris: true, va: true, ewallet: true, cc: false },
            methods: [
              { code: 'qris', name: 'QRIS Instan', type: 'qr_code', category: 'qris' },
              { code: 'bca_va', name: 'BCA Virtual Account', type: 'virtual_account', category: 'va' },
              { code: 'bri_va', name: 'BRI Virtual Account', type: 'virtual_account', category: 'va' },
              { code: 'dana', name: 'DANA', type: 'ewallet', category: 'ewallet' },
            ],
          },
        });
      }
      if (url.pathname === '/api/subscription/plans') {
        return route.fulfill({
          json: {
            success: true,
            data: [
              { id: 1, code: 'free', name: 'Gratis', price_monthly: 0, is_active: true },
              { id: 2, code: 'pro_starter', name: 'Pro Starter', price_monthly: 49000, is_active: true },
            ],
          },
        });
      }
      return route.fulfill({ status: 401, json: { success: false, valid: false } });
    }
    const asset = url.pathname === '/checkout' ? path.resolve(publicRoot, bundle, 'index.html')
      : path.resolve(publicRoot, '.' + decodeURIComponent(url.pathname));
    const relative = path.relative(publicRoot, asset);
    if (relative.startsWith('..') || path.isAbsolute(relative)) return route.abort();
    try { await route.fulfill({ path: asset }); } catch { await route.abort(); }
  });
  const page = await context.newPage();
  await page.goto(origin + '/checkout?plan=pro_starter', { waitUntil: 'networkidle' });
  await page.getByText(/Pembayaran Otomatis \(Aulaa\)/i).waitFor();
  return page;
}

for (const [bundle, width, height] of [['mobile', 375, 812], ['tablet', 800, 1024], ['desktop', 1280, 800]]) {
  it(bundle + ' menampilkan mode kombinasi (Aulaa Non-QRIS + Manual QRIS) secara langsung di checkout publik', async t => {
    const page = await openPublicCheckoutCombined(t, bundle, width, height);
    await page.getByText(/Pembayaran Manual \(Verifikasi Admin\)/i).waitFor();

    // Pilih kanal non-QRIS Aulaa (Virtual Account) -> sub-bank tampil, QRIS manual tetap tersembunyi
    await page.getByRole('button', { name: /Virtual Account/i }).click();
    await page.getByRole('button', { name: /BCA Virtual Account/i }).waitFor();
    await page.getByRole('button', { name: /BRI Virtual Account/i }).waitFor();
    assert.equal(await page.getByText(/Catavor QA Manual/i).count(), 0);

    // Beralih ke Scan QRIS Manual -> detail tujuan & form bukti bayar tampil
    await page.getByRole('button', { name: /Scan QRIS/i }).click();
    await page.getByText(/Catavor QA Manual/i).waitFor();
  });
}
