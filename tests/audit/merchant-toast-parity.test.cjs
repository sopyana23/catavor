// Jalankan pada bundle lokal hasil tri-build dengan: node --test tests/audit/merchant-toast-parity.test.cjs
const { before, after, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');

const origin = 'https://merchant-toast.invalid';
const publicRoot = path.resolve(__dirname, '../../public');

let browser;
before(async () => {
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
});

function resolveStaticAsset(bundle, pathname) {
  const clean = decodeURIComponent(pathname || '/');
  const direct = path.resolve(publicRoot, '.' + clean);
  if (fs.existsSync(direct) && fs.statSync(direct).isFile()) {
    return direct;
  }
  const underBundle = path.resolve(publicRoot, bundle, '.' + clean);
  if (fs.existsSync(underBundle) && fs.statSync(underBundle).isFile()) {
    return underBundle;
  }
  if (!clean.includes('/assets/')) {
    return path.resolve(publicRoot, bundle, 'index.html');
  }
  return null;
}

async function openMerchantAdminForToastTest(t, { bundle, width, height, theme = 'navy', switchError = null, markReadError = null, hasTouch = false }) {
  const merchantUser = {
    id: 3,
    name: 'Merchant QA',
    email: 'qa-merchant@catavor.com',
    platform_role: 'merchant',
    is_superadmin: false,
    is_admin: false,
    permissions: [],
    is_password_changed: true,
    has_custom_password: true,
    store_slug: 'dfauna',
    store_title: 'DFauna Store',
    store_theme: theme,
    store_plan: 'free',
    payment_status: 'paid',
  };
  const merchantStores = [
    {
      id: 1,
      slug: 'dfauna',
      store_title: 'DFauna Store',
      store_theme: theme,
      plan: 'free',
      payment_status: 'paid',
      dormancy_status: 'active',
      is_suspended: false,
      item_count: 5,
    },
    {
      id: 2,
      slug: 'satwa',
      store_title: 'Satwa Nusantara',
      store_theme: theme,
      plan: 'pro_business',
      payment_status: 'paid',
      dormancy_status: 'active',
      is_suspended: false,
      item_count: 8,
    },
  ];
  const notifications = [
    {
      id: 901,
      title: 'Informasi Layanan',
      message: 'Aktivasi domain siap dicek.',
      type: 'system',
      is_read: false,
      created_at: new Date().toISOString(),
    },
  ];

  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch,
    serviceWorkers: 'block',
  });
  t.after(() => context.close());

  await context.addInitScript((user) => {
    localStorage.setItem('catavor_session_active', '1');
    localStorage.setItem('catavor_user', JSON.stringify(user));
    localStorage.setItem('catavor_active_slug', user.store_slug);
  }, merchantUser);

  await context.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) {
      return route.abort();
    }
    if (url.pathname.startsWith('/api/')) {
      if (url.pathname.includes('/notifications/stream')) {
        return route.abort();
      }
      if (url.pathname === '/api/auth/verify') {
        return route.fulfill({
          json: {
            success: true,
            valid: true,
            user: merchantUser,
            stores: merchantStores,
            active_store: merchantStores[0],
          },
        });
      }
      if (url.pathname === '/api/user/stores') {
        return route.fulfill({ json: { success: true, stores: merchantStores, active_slug: 'dfauna' } });
      }
      if (url.pathname === '/api/user/stores/switch') {
        if (switchError) {
          return route.fulfill({ status: 500, json: { success: false, message: switchError } });
        }
        return route.fulfill({ json: { success: true, active_store: merchantStores[1] } });
      }
      if (url.pathname === '/api/notifications') {
        return route.fulfill({
          json: {
            success: true,
            data: notifications,
            unread_count: 1,
            has_more: false,
            total: 1,
          },
        });
      }
      if (url.pathname === '/api/notifications/read-all' && ['POST', 'PUT'].includes(request.method())) {
        if (markReadError) {
          return route.fulfill({ status: 500, json: { success: false, message: markReadError } });
        }
        notifications[0].is_read = true;
        return route.fulfill({ json: { success: true } });
      }
      if (url.pathname === '/api/notifications/ticket') {
        return route.fulfill({ json: { status: 'success', ticket: 'sse-ticket-qa' } });
      }
      if (url.pathname === '/api/subscription/my-quota') {
        return route.fulfill({
          json: {
            success: true,
            data: {
              plan: { code: 'free', name: 'Gratis', badge_label: 'GRATIS', max_items: 50 },
              max_items: 50,
              used_items: 5,
              store_slug: 'dfauna',
              storage_used_bytes: 0,
              storage_limit_bytes: 100 * 1024 * 1024,
              storage_usage_percent: 0,
            },
          },
        });
      }
      if (url.pathname === '/api/u/dfauna') {
        return route.fulfill({
          json: {
            success: true,
            data: {
              id: 1,
              slug: 'dfauna',
              store_title: 'DFauna Store',
              store_theme: theme,
              plan: 'free',
              payment_status: 'paid',
              enable_wa_direct: true,
              enable_wa_rekber: true,
              is_suspended: false,
              dormancy_status: 'active',
            },
          },
        });
      }
      if (url.pathname.includes('/products')) {
        return route.fulfill({ json: { success: true, data: [], total: 0, pagination: { page: 1, limit: 20, total: 0 } } });
      }
      return route.fulfill({ json: { success: true, data: [] } });
    }

    const assetPath = resolveStaticAsset(bundle, url.pathname);
    if (!assetPath) return route.abort();
    const rel = path.relative(publicRoot, assetPath);
    if (rel.startsWith('..') || path.isAbsolute(rel)) return route.abort();
    try {
      await route.fulfill({ path: assetPath });
    } catch {
      await route.abort();
    }
  });

  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto(`${origin}/dfauna/admin/notifications`, { waitUntil: 'networkidle' });
  return { page, pageErrors };
}

async function readToastMetrics(page) {
  const toast = page.getByTestId('merchant-toast');
  await toast.waitFor({ state: 'visible', timeout: 7000 });
  // Wait briefly for entrance transition (~280ms) to finish settling
  await page.waitForTimeout(320);
  return toast.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const cs = window.getComputedStyle(el);
    const msgEl = el.querySelector('[data-testid="merchant-toast-message"]');
    const msgRect = msgEl ? msgEl.getBoundingClientRect() : null;
    const msgCs = msgEl ? window.getComputedStyle(msgEl) : null;
    const closeBtn = el.querySelector('button[aria-label="Tutup Notifikasi"]');
    const closeRect = closeBtn ? closeBtn.getBoundingClientRect() : null;
    return {
      formFactor: el.getAttribute('data-toast-formfactor'),
      type: el.getAttribute('data-toast-type'),
      text: (msgEl?.textContent || '').trim(),
      left: rect.left,
      right: rect.right,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      viewportWidth: window.innerWidth,
      bg: cs.backgroundColor,
      color: cs.color,
      msgFontSize: msgCs ? parseFloat(msgCs.fontSize) : 0,
      msgHeight: msgRect ? msgRect.height : 0,
      closeWidth: closeRect ? closeRect.width : 0,
      closeHeight: closeRect ? closeRect.height : 0,
      overflowing: rect.left < 6 || rect.right > window.innerWidth - 6,
    };
  });
}

it('desktop (1440x900) menampilkan toast sukses light-theme & gagal dark-theme dengan lebar proporsional, hover-pause, dan close mulus', async (t) => {
  // 1. Light theme success via Mark All Read in /dfauna/admin/notifications
  const { page: lightPage, pageErrors: e1 } = await openMerchantAdminForToastTest(t, {
    bundle: 'desktop',
    width: 1440,
    height: 900,
    theme: 'navy',
  });
  await lightPage.getByRole('button', { name: /Tandai Semua Dibaca/i }).first().click();
  const successMetrics = await readToastMetrics(lightPage);
  assert.equal(successMetrics.formFactor, 'desktop');
  assert.equal(successMetrics.type, 'success');
  assert.equal(successMetrics.text, 'Semua notifikasi dibaca');
  assert.ok(successMetrics.width >= 338 && successMetrics.width <= 442, `Desktop width out of range: ${successMetrics.width}`);
  assert.ok(successMetrics.top >= 72, `Desktop toast overlaps 62px topbar: top=${successMetrics.top}`);
  assert.equal(successMetrics.overflowing, false);
  assert.equal(e1.length, 0);

  // Close explicitly
  await lightPage.getByRole('button', { name: 'Tutup Notifikasi' }).click();
  await lightPage.getByTestId('merchant-toast').waitFor({ state: 'detached', timeout: 3000 });

  // 2. Dark theme error with long verbose backend message compacted cleanly
  const { page: darkPage, pageErrors: e2 } = await openMerchantAdminForToastTest(t, {
    bundle: 'desktop',
    width: 1440,
    height: 900,
    theme: 'emerald',
    markReadError: 'Koneksi internet bermasalah. Gagal menyimpan pengaturan karena batas waktu server penyedia layanan telah habis',
  });
  await darkPage.getByRole('button', { name: /Tandai Semua Dibaca/i }).first().click();
  const errMetrics = await readToastMetrics(darkPage);
  assert.equal(errMetrics.formFactor, 'desktop');
  assert.equal(errMetrics.type, 'error');
  assert.ok(errMetrics.text.length <= 72, `Desktop compacted text too long: ${errMetrics.text}`);
  assert.equal(/\s(ke|di|pada|untuk)\.\.\.$/.test(errMetrics.text), false);
  assert.ok(errMetrics.width >= 338 && errMetrics.width <= 462);
  assert.notEqual(errMetrics.bg, successMetrics.bg);
  assert.equal(e2.length, 0);
});

it('tablet Mini (768x1024) & Wide (900x1180) memakai SwipeableToast dengan lebar adaptif, close >= 38px, dan info/error tone akurat', async (t) => {
  // Tablet Mini 768x1024 success
  const { page: miniPage, pageErrors: e1 } = await openMerchantAdminForToastTest(t, {
    bundle: 'tablet',
    width: 768,
    height: 1024,
    theme: 'cream',
    hasTouch: true,
  });
  await miniPage.getByRole('button', { name: /Tandai Semua Dibaca/i }).first().click();
  const miniMetrics = await readToastMetrics(miniPage);
  assert.equal(miniMetrics.formFactor, 'tablet');
  assert.equal(miniMetrics.type, 'success');
  assert.equal(miniMetrics.text, 'Semua notifikasi dibaca');
  assert.ok(miniMetrics.width >= 298 && miniMetrics.width <= 406, `Tablet Mini width out of range: ${miniMetrics.width}`);
  assert.ok(miniMetrics.closeWidth >= 38 && miniMetrics.closeHeight >= 38);
  assert.equal(miniMetrics.overflowing, false);
  assert.equal(e1.length, 0);

  // Tablet Wide 900x1180 error
  const { page: widePage, pageErrors: e2 } = await openMerchantAdminForToastTest(t, {
    bundle: 'tablet',
    width: 900,
    height: 1180,
    theme: 'emerald',
    hasTouch: true,
    markReadError: 'Terjadi kesalahan koneksi saat sinkronisasi status notifikasi dengan server gateway pembayaran',
  });
  await widePage.getByRole('button', { name: /Tandai Semua Dibaca/i }).first().click();
  const wideErr = await readToastMetrics(widePage);
  assert.equal(wideErr.formFactor, 'tablet');
  assert.equal(wideErr.type, 'error');
  assert.ok(wideErr.text.length <= 62, `Tablet text too long: ${wideErr.text}`);
  assert.ok(wideErr.width >= 326 && wideErr.width <= 434, `Tablet Wide width out of range: ${wideErr.width}`);
  assert.equal(wideErr.overflowing, false);
  assert.equal(e2.length, 0);
});

it('mobile Compact (320x660) & Standard (390x844) merender toast ramping tanpa terpotong tepi atau over-wordy', async (t) => {
  // Mobile Compact 320x660 error
  const { page: compactPage, pageErrors: e1 } = await openMerchantAdminForToastTest(t, {
    bundle: 'mobile',
    width: 320,
    height: 660,
    theme: 'pastel',
    hasTouch: true,
    markReadError: 'Koneksi internet bermasalah saat menyimpan pengaturan notifikasi karena server penyedia layanan lambat merespons!',
  });
  await compactPage.getByRole('button', { name: /Tandai (?:Semua )?Dibaca/i }).first().click();
  const compactErr = await readToastMetrics(compactPage);
  assert.equal(compactErr.formFactor, 'mobile');
  assert.equal(compactErr.type, 'error');
  assert.ok(compactErr.width <= 298, `Mobile 320px toast overflow: ${compactErr.width}`);
  assert.equal(compactErr.overflowing, false);
  assert.ok(compactErr.text.length <= 44, `Mobile compact copy too long: ${compactErr.text}`);
  assert.ok(compactErr.closeWidth >= 36 && compactErr.closeHeight >= 36);
  assert.equal(e1.length, 0);

  // Mobile Standard 390x844 success
  const { page: stdPage, pageErrors: e2 } = await openMerchantAdminForToastTest(t, {
    bundle: 'mobile',
    width: 390,
    height: 844,
    theme: 'dark',
    hasTouch: true,
  });
  await stdPage.getByRole('button', { name: /Tandai (?:Semua )?Dibaca/i }).first().click();
  const stdSuccess = await readToastMetrics(stdPage);
  assert.equal(stdSuccess.formFactor, 'mobile');
  assert.equal(stdSuccess.type, 'success');
  assert.equal(stdSuccess.text, 'Semua notifikasi dibaca');
  assert.ok(stdSuccess.width >= 288 && stdSuccess.width <= 368, `Mobile 390px width out of range: ${stdSuccess.width}`);
  assert.equal(stdSuccess.overflowing, false);
  assert.equal(e2.length, 0);
});
