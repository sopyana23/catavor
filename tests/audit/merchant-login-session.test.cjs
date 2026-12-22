// Jalankan pada bundle lokal hasil tri-build dengan: node --test tests/audit/merchant-login-session.test.cjs
const { before, after, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const { chromium } = require('playwright');

const origin = 'https://merchant-session.invalid';
const publicRoot = path.resolve(__dirname, '../../public');

let browser;
before(async () => {
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
});

const merchantUser = {
  id: 3,
  name: 'Merchant QA',
  email: 'george66ricardo@gmail.com',
  platform_role: 'merchant',
  is_superadmin: false,
  is_admin: false,
  permissions: [],
  is_password_changed: true,
  has_custom_password: true,
  store_slug: 'dfauna',
  store_title: 'DFauna Store',
  store_theme: 'navy',
  store_plan: 'free',
  payment_status: 'paid',
};

const merchantStores = [
  {
    id: 1,
    slug: 'dfauna',
    store_title: 'DFauna Store',
    store_theme: 'navy',
    plan: 'free',
    payment_status: 'paid',
    dormancy_status: 'active',
    is_suspended: false,
    item_count: 12,
  },
  {
    id: 3,
    slug: 'yuok',
    store_title: 'Yuok Catalog',
    store_theme: 'emerald',
    plan: 'pro_business',
    payment_status: 'paid',
    dormancy_status: 'active',
    is_suspended: false,
    item_count: 8,
  },
];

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

function attachBundleRoutes(context, bundle, handlers = {}) {
  return context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) {
      return route.abort();
    }
    if (url.pathname === '/health') {
      if (handlers.onHealth) {
        const handled = await handlers.onHealth(route, request, url);
        if (handled) return;
      }
      return route.fulfill({ status: 200, body: 'ok' });
    }
    if (url.pathname.startsWith('/api/')) {
      if (url.pathname.includes('/notifications/stream')) {
        return route.abort();
      }
      if (handlers.onApi) {
        const handled = await handlers.onApi(route, request, url);
        if (handled) return;
      }
      const { user, stores } = handlers.session?.() ?? { user: merchantUser, stores: merchantStores };
      const active = stores[0];
      if (url.pathname === '/api/login' && request.method() === 'POST') {
        return route.fulfill({
          json: {
            success: true,
            authenticated: true,
            message: 'Login berhasil.',
            is_password_changed: true,
            has_custom_password: true,
            stores,
            stores_count: stores.length,
            active_store: stores[0],
            user,
          },
        });
      }
      if (url.pathname === '/api/auth/verify') {
        return route.fulfill({
          json: {
            success: true,
            valid: true,
            user,
            stores,
            active_store: stores[0],
          },
        });
      }
      if (url.pathname === '/api/user/stores') {
        return route.fulfill({ json: { success: true, stores, active_slug: active.slug } });
      }
      if (url.pathname === '/api/notifications') {
        return route.fulfill({ json: { success: true, data: [], unread_count: 0, has_more: false, total: 0 } });
      }
      if (url.pathname === '/api/notifications/ticket') {
        return route.fulfill({ json: { status: 'success', ticket: 'sse-ticket-qa' } });
      }
      if (url.pathname === '/api/subscription/my-quota') {
        return route.fulfill({ json: { success: true, data: { plan: 'free', max_items: 50, used_items: 12, store_slug: active.slug } } });
      }
      if (url.pathname === '/api/admin/analytics') {
        return route.fulfill({ json: { success: true, data: { views: 100, clicks: 10, summary: {} } } });
      }
      const store = stores.find(item => url.pathname === '/api/u/' + item.slug);
      if (store) {
        return route.fulfill({
          json: {
            success: true,
            data: {
              ...store,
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
}

for (const [bundle, width, height] of [
  ['desktop', 1280, 800],
  ['tablet', 800, 1024],
  ['mobile', 375, 812],
]) {
  it(`${bundle}: login merchant tidak memicu /api/auth/refresh dan tetap bertahan di dashboard`, async t => {
    const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
    t.after(() => context.close());

    const refreshCalls = [];
    await attachBundleRoutes(context, bundle, {
      onApi: async (_route, _req, url) => {
        if (url.pathname === '/api/auth/refresh') {
          refreshCalls.push(url.pathname);
        }
        return false;
      },
    });

    const page = await context.newPage();
    await page.goto(origin + '/login', { waitUntil: 'networkidle' });

    await page.locator('[data-field-key="login_email"] input').first().fill(merchantUser.email);
    await page.locator('[data-field-key="login_password"] input').first().fill('MerchantSecret#2026!');
    await page.locator('button[type="submit"]').filter({ hasText: /Masuk.*Dashboard/i }).first().click();

    await page.waitForFunction(
      () => localStorage.getItem('catavor_session_active') === '1' && !window.location.pathname.endsWith('/login'),
      { timeout: 10000 }
    );
    await page.waitForTimeout(800);

    assert.equal(refreshCalls.length, 0, `${bundle}: dilarang memanggil POST /api/auth/refresh saat login`);
    assert.equal(await page.evaluate(() => localStorage.getItem('catavor_session_active')), '1');
    const finalPath = new URL(page.url()).pathname;
    assert.ok(!finalPath.endsWith('/login'), `${bundle}: tidak boleh terpental kembali ke /login, got ${finalPath}`);
  });

  it(`${bundle}: pergantian akun di dua tab tidak menyisakan toko lama saat kuota belum lengkap`, async t => {
    const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
    t.after(() => context.close());
    let session = { user: merchantUser, stores: [merchantStores[0]] };
    await attachBundleRoutes(context, bundle, { session: () => session });
    const tabA = await context.newPage();
    const tabB = await context.newPage();
    const tabs = [tabA, tabB];
    const errors = [];
    for (const tab of tabs) {
      tab.on('pageerror', e => errors.push(e.name));
      tab.on('console', msg => {
        if (msg.type() === 'error' && msg.text().includes('[ErrorBoundary:')) errors.push('ErrorBoundary');
      });
    }
    // SPA navigation may replace an in-flight document. Verify the resulting session in both tabs.
    const waitForStore = (tab, slug) => tab.waitForFunction(expected =>
      location.pathname.startsWith('/' + expected + '/admin') &&
      localStorage.getItem('catavor_session_active') === '1', slug);
    async function signIn() {
      await tabA.locator('[data-field-key="login_email"] input').first().fill(session.user.email);
      await tabA.locator('[data-field-key="login_password"] input').first().fill('Fixture-Only-97!');
      await tabA.locator('button[type="submit"]').filter({ hasText: /Masuk.*Dashboard/i }).first().click();
      await waitForStore(tabA, session.stores[0].slug);
    }
    await tabA.goto(origin + '/login', { waitUntil: 'networkidle' });
    await signIn();
    await tabB.goto(origin + '/dfauna/admin', { waitUntil: 'networkidle' });
    await tabA.evaluate(() => {
      const channel = new BroadcastChannel('catavor_auth_sync');
      channel.postMessage({ type: 'LOGOUT', explicit: true, senderTabId: 'qa-switch', eventId: 'qa-switch-logout' });
      channel.close();
    });
    for (const tab of tabs) {
      await tab.waitForFunction(() => location.pathname === '/login' && localStorage.getItem('catavor_session_active') === null);
    }
    const second = { ...merchantStores[0], id: 53, slug: 'labsecond', store_title: 'Lab Second' };
    session = {
      stores: [second],
      user: { ...merchantUser, id: 62, email: 'second@example.invalid', name: 'Second Merchant',
        store_slug: second.slug, store_title: second.store_title },
    };
    const loaded = tabs.map(tab => tab.waitForResponse(res => new URL(res.url()).pathname === '/api/u/labsecond'));
    await signIn();
    await Promise.all(loaded);
    for (const tab of tabs) {
      await waitForStore(tab, second.slug);
      await tab.waitForLoadState('networkidle');
      await tab.waitForFunction(() => /Katalog|Inventaris|Halo, Second/i.test(document.body.innerText));
      assert.doesNotMatch(await tab.locator('body').innerText(), /Merchant QA|DFauna Store|@dfauna|Yuok Catalog|Kendala Memuat Konten Utama/i);
    }
    assert.deepEqual(errors, []);
  });
}

it('desktop multi-tab: 401 sementara akibat rotasi cookie tab lain pulih lewat /api/auth/verify tanpa eviksi', async t => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  t.after(() => context.close());

  let injectTransient401ForStores = false;
  let injectTransient401ForNotif = false;
  let stores401Count = 0;
  let stores200After401 = 0;
  let notif401Count = 0;
  let verifyCount = 0;
  const refreshCalls = [];

  await attachBundleRoutes(context, 'desktop', {
    onApi: async (route, req, url) => {
      if (url.pathname === '/api/auth/refresh') {
        refreshCalls.push(url.pathname);
        return false;
      }
      if (url.pathname === '/api/login' && req.method() === 'POST') {
        // Aktifkan simulasi in-flight 401 pada GET awal tepat saat login selesai
        injectTransient401ForStores = true;
        injectTransient401ForNotif = true;
        return false;
      }
      if (url.pathname === '/api/user/stores') {
        if (injectTransient401ForStores) {
          injectTransient401ForStores = false;
          stores401Count += 1;
          await route.fulfill({
            status: 401,
            json: { success: false, code: 'SESSION_REVOKED', message: 'Sesi login telah dicabut atau tidak ditemukan.' },
          });
          return true;
        }
        if (stores401Count > 0) {
          stores200After401 += 1;
        }
        return false;
      }
      if (url.pathname === '/api/notifications') {
        if (injectTransient401ForNotif) {
          injectTransient401ForNotif = false;
          notif401Count += 1;
          await route.fulfill({
            status: 401,
            json: { success: false, code: 'SESSION_REVOKED', message: 'Sesi login telah dicabut atau tidak ditemukan.' },
          });
          return true;
        }
        return false;
      }
      if (url.pathname === '/api/auth/verify') {
        verifyCount += 1;
        return false;
      }
      return false;
    },
  });

  // Tab B sudah terbuka di portal admin /login menunggu BroadcastChannel
  const tabB = await context.newPage();
  await tabB.goto(origin + '/login', { waitUntil: 'networkidle' });

  // Tab A melakukan login
  const tabA = await context.newPage();
  await tabA.goto(origin + '/login', { waitUntil: 'networkidle' });
  await tabA.locator('[data-field-key="login_email"] input').first().fill(merchantUser.email);
  await tabA.locator('[data-field-key="login_password"] input').first().fill('MerchantSecret#2026!');
  await tabA.locator('button[type="submit"]').filter({ hasText: /Masuk.*Dashboard/i }).first().click();

  await tabA.waitForFunction(
    () => localStorage.getItem('catavor_session_active') === '1' && !window.location.pathname.endsWith('/login'),
    { timeout: 10000 }
  );
  await tabA.waitForTimeout(1000);

  assert.equal(refreshCalls.length, 0, 'tidak boleh memanggil /api/auth/refresh destruktif');
  assert.ok(stores401Count >= 1 || notif401Count >= 1, 'simulasi 401 in-flight harus benar-benar terpicu');
  assert.ok(verifyCount >= 1, 'recovery harus memverifikasi cookie via /api/auth/verify');
  assert.ok(stores200After401 >= 1, 'request /api/user/stores yang sempat 401 harus diretry dan sukses 200');
  assert.equal(await tabA.evaluate(() => localStorage.getItem('catavor_session_active')), '1');
  assert.ok(!new URL(tabA.url()).pathname.endsWith('/login'), 'Tab A harus tetap di dashboard, bukan /login');
  assert.ok(!new URL(tabB.url()).pathname.endsWith('/login'), 'Tab B juga harus tersinkron tetap masuk, bukan dieviksi');
});

it('desktop: pencabutan sesi sungguhan (stores 401 DAN verify 401) tetap mengeviksi ke login', async t => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  t.after(() => context.close());

  let sessionRevokedOnServer = false;
  await attachBundleRoutes(context, 'desktop', {
    onApi: async (route, _req, url) => {
      if (sessionRevokedOnServer) {
        await route.fulfill({
          status: 401,
          json: { success: false, code: 'SESSION_REVOKED', message: 'Sesi Anda telah dicabut dari server.' },
        });
        return true;
      }
      return false;
    },
  });

  const page = await context.newPage();
  await page.goto(origin + '/login', { waitUntil: 'networkidle' });
  await page.locator('[data-field-key="login_email"] input').first().fill(merchantUser.email);
  await page.locator('[data-field-key="login_password"] input').first().fill('MerchantSecret#2026!');
  await page.locator('button[type="submit"]').filter({ hasText: /Masuk.*Dashboard/i }).first().click();

  await page.waitForFunction(
    () => localStorage.getItem('catavor_session_active') === '1' && !window.location.pathname.endsWith('/login'),
    { timeout: 10000 }
  );

  // Sekarang cabut sesi di sisi server dan picu fetch API
  sessionRevokedOnServer = true;
  await page.evaluate(() => fetch('/api/user/stores', { credentials: 'include' }).catch(() => null));

  await page.waitForFunction(
    () => localStorage.getItem('catavor_session_active') === null,
    { timeout: 10000 }
  );
  assert.equal(await page.evaluate(() => localStorage.getItem('catavor_session_active')), null);
});

for (const [bundle, width, height] of [
  ['desktop', 1280, 800],
  ['tablet', 800, 1024],
]) {
  it(`${bundle} multi-tab: passive LOGOUT & StorageEvent diabaikan bila /api/auth/verify 200 OK (0 POST /api/logout)`, async t => {
    const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
    t.after(() => context.close());

    let verifyCallsAfterSeed = 0;
    let logoutPostCalls = 0;
    let counting = false;

    await attachBundleRoutes(context, bundle, {
      onApi: async (route, req, url) => {
        if (url.pathname === '/api/logout' && req.method() === 'POST') {
          logoutPostCalls += 1;
          await route.fulfill({ json: { success: true } });
          return true;
        }
        if (url.pathname === '/api/auth/verify' && counting) {
          verifyCallsAfterSeed += 1;
        }
        return false;
      },
    });

    // Tab A login terlebih dahulu
    const tabA = await context.newPage();
    await tabA.goto(origin + '/login', { waitUntil: 'networkidle' });
    await tabA.locator('[data-field-key="login_email"] input').first().fill(merchantUser.email);
    await tabA.locator('[data-field-key="login_password"] input').first().fill('MerchantSecret#2026!');
    await tabA.locator('button[type="submit"]').filter({ hasText: /Masuk.*Dashboard/i }).first().click();

    await tabA.waitForFunction(
      () => localStorage.getItem('catavor_session_active') === '1' && !window.location.pathname.endsWith('/login'),
      { timeout: 10000 }
    );

    // Tab B terbuka di dashboard toko yang aktif
    const tabB = await context.newPage();
    await tabB.goto(origin + '/dfauna/admin', { waitUntil: 'networkidle' });
    await tabB.waitForTimeout(500);

    counting = true;

    // Simulasi tab usang menghapus localStorage dan menyiarkan passive/legacy LOGOUT
    await tabA.evaluate(() => {
      localStorage.removeItem('catavor_session_active');
      const bc = new BroadcastChannel('catavor_auth_sync');
      bc.postMessage({
        type: 'LOGOUT',
        explicit: false,
        senderTabId: 'legacy-rogue-tab',
        eventId: 'evt-passive-logout-1',
      });
      bc.close();
    });

    await tabB.waitForFunction(
      () => localStorage.getItem('catavor_session_active') === '1',
      { timeout: 8000 }
    );
    await tabB.waitForTimeout(700);

    assert.equal(logoutPostCalls, 0, `${bundle}: menerima LOGOUT lintas-tab dilarang memanggil POST /api/logout`);
    assert.ok(verifyCallsAfterSeed >= 1, `${bundle}: Tab B wajib memverifikasi server truth via /api/auth/verify`);
    assert.equal(await tabB.evaluate(() => localStorage.getItem('catavor_session_active')), '1');
    const tabBPath = new URL(tabB.url()).pathname;
    assert.ok(!tabBPath.endsWith('/login'), `${bundle}: Tab B tidak boleh terpental ke /login, got ${tabBPath}`);
    const bodyText = await tabB.evaluate(() => document.body.innerText || '');
    assert.ok(
      !bodyText.includes('Sesi akun telah keluar dari tab lain.'),
      `${bundle}: pesan logout tab lain tidak boleh muncul saat sesi server valid`
    );
  });
}

it('desktop multi-tab: explicit LOGOUT (explicit: true) segera mengeluarkan tab saudara ke /login', async t => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  t.after(() => context.close());

  await attachBundleRoutes(context, 'desktop');

  const tabA = await context.newPage();
  await tabA.goto(origin + '/login', { waitUntil: 'networkidle' });
  await tabA.locator('[data-field-key="login_email"] input').first().fill(merchantUser.email);
  await tabA.locator('[data-field-key="login_password"] input').first().fill('MerchantSecret#2026!');
  await tabA.locator('button[type="submit"]').filter({ hasText: /Masuk.*Dashboard/i }).first().click();

  await tabA.waitForFunction(
    () => localStorage.getItem('catavor_session_active') === '1' && !window.location.pathname.endsWith('/login'),
    { timeout: 10000 }
  );

  const tabB = await context.newPage();
  await tabB.goto(origin + '/dfauna/admin', { waitUntil: 'networkidle' });
  await tabB.waitForTimeout(500);

  // Simulasi explicit logout dari Tab A (seperti klik tombol Keluar)
  await tabA.evaluate(() => {
    const bc = new BroadcastChannel('catavor_auth_sync');
    bc.postMessage({
      type: 'LOGOUT',
      explicit: true,
      senderTabId: 'tab-explicit-logout',
      eventId: 'evt-explicit-logout-1',
    });
    bc.close();
  });

  await tabB.waitForFunction(
    () => window.location.pathname === '/login' && localStorage.getItem('catavor_session_active') === null,
    { timeout: 10000 }
  );
  assert.equal(new URL(tabB.url()).pathname, '/login');
  assert.equal(await tabB.evaluate(() => localStorage.getItem('catavor_session_active')), null);
});

it('desktop stale build: X-App-Build mismatch tampilkan banner >=44px tanpa hapus input & karantina passive LOGOUT', async t => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  t.after(() => context.close());

  await attachBundleRoutes(context, 'desktop');

  const tabA = await context.newPage();
  await tabA.goto(origin + '/login', { waitUntil: 'networkidle' });
  await tabA.locator('[data-field-key="login_email"] input').first().fill(merchantUser.email);
  await tabA.locator('[data-field-key="login_password"] input').first().fill('MerchantSecret#2026!');
  await tabA.locator('button[type="submit"]').filter({ hasText: /Masuk.*Dashboard/i }).first().click();

  await tabA.waitForFunction(
    () => localStorage.getItem('catavor_session_active') === '1' && !window.location.pathname.endsWith('/login'),
    { timeout: 10000 }
  );
  await tabA.goto(origin + '/dfauna/admin', { waitUntil: 'networkidle' });

  const tabB = await context.newPage();
  await tabB.goto(origin + '/dfauna/admin', { waitUntil: 'networkidle' });
  await tabB.waitForTimeout(400);

  // Pasang spy BroadcastChannel di Tab B untuk memastikan Tab A yang stale tidak menyiarkan passive LOGOUT
  await tabB.evaluate(() => {
    window.__receivedBroadcastLogouts = [];
    const spy = new BroadcastChannel('catavor_auth_sync');
    spy.onmessage = (e) => {
      if (e.data && e.data.type === 'LOGOUT') {
        window.__receivedBroadcastLogouts.push(e.data);
      }
    };
  });

  // Simulasikan pengguna sedang mengetik di input aktif pada Tab A
  await tabA.evaluate(() => {
    const inp = document.createElement('input');
    inp.id = 'qa-draft-input';
    inp.type = 'text';
    inp.value = 'Draft penting tidak boleh hilang';
    document.body.appendChild(inp);
    inp.focus();
  });

  // Inject header X-App-Build versi lebih baru khusus pada respons Tab A
  let forceTabA401 = false;
  await tabA.route('**/api/**', async route => {
    const reqUrl = new URL(route.request().url());
    if (forceTabA401 && (reqUrl.pathname === '/api/user/stores' || reqUrl.pathname === '/api/auth/verify')) {
      return route.fulfill({
        status: 401,
        headers: { 'X-App-Build': 'desktop=index-NEWBUILD999.js,tablet=index-tab.js,mobile=index-mob.js' },
        json: { success: false, code: 'SESSION_REVOKED', message: 'Stale tab 401' },
      });
    }
    if (reqUrl.pathname === '/api/notifications') {
      return route.fulfill({
        status: 200,
        headers: { 'X-App-Build': 'desktop=index-NEWBUILD999.js,tablet=index-tab.js,mobile=index-mob.js' },
        json: { success: true, data: [], unread_count: 0, has_more: false, total: 0 },
      });
    }
    return route.fallback();
  });

  await tabA.evaluate(() => fetch('/api/notifications', { credentials: 'include' }).then(r => r.json()));

  const banner = tabA.locator('#catavor-stale-build-banner');
  await banner.waitFor({ state: 'visible', timeout: 8000 });

  const reloadBtn = banner.locator('button', { hasText: 'Muat Ulang' });
  const laterBtn = banner.locator('button', { hasText: 'Nanti' });
  const reloadBox = await reloadBtn.boundingBox();
  const laterBox = await laterBtn.boundingBox();
  assert.ok(reloadBox && reloadBox.height >= 44, `Tombol Muat Ulang harus >= 44px, got ${reloadBox?.height}`);
  assert.ok(laterBox && laterBox.height >= 44, `Tombol Nanti harus >= 44px, got ${laterBox?.height}`);

  const bannerText = await banner.innerText();
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(bannerText), 'Banner pembaruan tidak boleh memakai emoji');

  // Input yang sedang fokus tidak boleh terhapus/ter-reload
  const draftVal = await tabA.evaluate(() => document.getElementById('qa-draft-input')?.value || '');
  assert.equal(draftVal, 'Draft penting tidak boleh hilang');

  // Sekarang picu 401 di Tab A yang sudah dikarantina sebagai stale build
  forceTabA401 = true;
  await tabA.evaluate(() => fetch('/api/user/stores', { credentials: 'include' }).catch(() => null));
  await tabB.waitForTimeout(900);

  const receivedLogouts = await tabB.evaluate(() => window.__receivedBroadcastLogouts || []);
  assert.equal(receivedLogouts.length, 0, 'Tab stale terkarantina dilarang menyiarkan passive LOGOUT via BroadcastChannel');
  assert.equal(await tabB.evaluate(() => localStorage.getItem('catavor_session_active')), '1');
  assert.ok(!new URL(tabB.url()).pathname.endsWith('/login'), 'Tab B yang sehat harus tetap login di dashboard');
});

it('desktop multi-tab SSE multiplexing: 3 tab berbagi 1 EventSource, fan-out real-time, failover otomatis, & isolasi per toko', async t => {
  const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon',
    '.json': 'application/json; charset=utf-8',
    '.woff2': 'font/woff2',
  };

  let ticketRequests = 0;
  const activeStreams = new Map(); // id -> { res, slug }
  let nextStreamId = 1;

  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const p = reqUrl.pathname;

    if (p === '/health') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('ok');
      return;
    }

    if (p === '/api/notifications/ticket' && req.method === 'POST') {
      ticketRequests += 1;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'success', ticket: `mux-ticket-${ticketRequests}` }));
      return;
    }

    if (p === '/api/notifications/stream') {
      const streamSlug = (reqUrl.searchParams.get('slug') || '').toLowerCase();
      const id = nextStreamId++;
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      });
      res.write(`event: connected\ndata: {"status":"connected","client_id":"qa-${id}"}\n\n`);
      activeStreams.set(id, { res, slug: streamSlug });
      req.on('close', () => {
        activeStreams.delete(id);
      });
      return;
    }

    if (p.startsWith('/api/')) {
      let body = { success: true, data: [] };
      if (p === '/api/login' && req.method === 'POST') {
        body = {
          success: true,
          authenticated: true,
          message: 'Login berhasil.',
          is_password_changed: true,
          has_custom_password: true,
          stores: merchantStores,
          stores_count: merchantStores.length,
          active_store: merchantStores[0],
          user: merchantUser,
        };
      } else if (p === '/api/auth/verify') {
        body = {
          success: true,
          valid: true,
          user: merchantUser,
          stores: merchantStores,
          active_store: merchantStores[0],
        };
      } else if (p === '/api/user/stores') {
        body = { success: true, stores: merchantStores, active_slug: 'dfauna' };
      } else if (p === '/api/notifications') {
        body = { success: true, data: [], unread_count: 0, has_more: false, total: 0 };
      } else if (p === '/api/subscription/my-quota') {
        body = {
          success: true,
          data: {
            plan: 'free',
            max_items: 50,
            used_items: 12,
            active_items_count: 12,
            archived_items_count: 0,
            storage_used_bytes: 1024,
            max_storage_bytes: 52428800,
            store_slug: 'dfauna',
          },
        };
      } else if (p === '/api/admin/analytics') {
        body = { success: true, data: { views: 100, clicks: 10, summary: {} } };
      } else if (p === '/api/u/dfauna' || p === '/api/u/yuok') {
        const slug = p.endsWith('yuok') ? 'yuok' : 'dfauna';
        body = {
          success: true,
          data: {
            slug,
            store_title: slug === 'yuok' ? 'Yuok Catalog' : 'DFauna Store',
            store_theme: 'navy',
            plan: slug === 'yuok' ? 'pro_business' : 'free',
            enable_wa_direct: true,
            enable_wa_rekber: true,
            is_suspended: false,
            dormancy_status: 'active',
          },
        };
      } else if (p.includes('/products')) {
        body = { success: true, data: [], total: 0, pagination: { page: 1, limit: 20, total: 0 } };
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
      return;
    }

    const assetPath = resolveStaticAsset('desktop', p);
    if (!assetPath) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    const ext = path.extname(assetPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
    fs.createReadStream(assetPath).pipe(res);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  t.after(async () => {
    await context.close().catch(() => {});
    for (const { res } of activeStreams.values()) {
      try { res.end(); } catch {}
    }
    activeStreams.clear();
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  });

  // Seed sesi lokal untuk 3 tab sekaligus di toko dfauna
  const tab1 = await context.newPage();
  await tab1.addInitScript(({ user, stores }) => {
    localStorage.setItem('catavor_session_active', '1');
    localStorage.setItem('catavor_user', JSON.stringify(user));
    localStorage.setItem('catavor_stores', JSON.stringify(stores));
  }, { user: merchantUser, stores: merchantStores });

  await tab1.goto(`${baseUrl}/dfauna/admin/notifications`, { waitUntil: 'domcontentloaded' });
  // Tunggu leader Tab 1 benar-benar membuka 1 stream SSE untuk dfauna
  const waitUntil = async (fn, timeoutMs = 8000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (fn()) return;
      await new Promise((r) => setTimeout(r, 80));
    }
    throw new Error('Condition timed out');
  };
  await waitUntil(() => Array.from(activeStreams.values()).filter((s) => s.slug === 'dfauna').length === 1);

  const tab2 = await context.newPage();
  const tab3 = await context.newPage();
  await Promise.all([
    tab2.goto(`${baseUrl}/dfauna/admin/notifications`, { waitUntil: 'domcontentloaded' }),
    tab3.goto(`${baseUrl}/dfauna/admin/notifications`, { waitUntil: 'domcontentloaded' }),
  ]);
  await tab2.waitForTimeout(1200);

  // 1. 3 tab pada scope dfauna wajib hanya memakai 1 tiket dan 1 stream SSE aktif!
  const dfaunaStreams = Array.from(activeStreams.values()).filter((s) => s.slug === 'dfauna');
  assert.equal(dfaunaStreams.length, 1, `3 tab dfauna wajib hanya membuka 1 stream SSE, dapat ${dfaunaStreams.length}`);
  assert.equal(ticketRequests, 1, `3 tab dfauna wajib hanya meminta 1 tiket SSE, dapat ${ticketRequests}`);

  // 2. Kirim 1 frame notifikasi lewat 1 stream leader -> seluruh 3 tab wajib menerimanya real-time!
  const notif1 = JSON.stringify({
    event: 'notification',
    notification: {
      id: 'sse-mux-1',
      title: 'Pesanan Masuk Lintas Tab',
      message: 'Sinkron 3 tab lewat Web Locks',
      type: 'info',
      read: false,
      created_at: new Date().toISOString(),
    },
  });
  dfaunaStreams[0].res.write(`data: ${notif1}\n\n`);

  await Promise.all([
    tab1.waitForFunction(() => (document.body.innerText || '').includes('Pesanan Masuk Lintas Tab'), null, { timeout: 8000 }),
    tab2.waitForFunction(() => (document.body.innerText || '').includes('Pesanan Masuk Lintas Tab'), null, { timeout: 8000 }),
    tab3.waitForFunction(() => (document.body.innerText || '').includes('Pesanan Masuk Lintas Tab'), null, { timeout: 8000 }),
  ]);

  // 3. Tutup Tab 1 (leader) -> Tab 2 atau Tab 3 wajib otomatis mengambil alih Web Lock & membuka 1 stream pengganti!
  await tab1.close();
  await waitUntil(() => ticketRequests >= 2 && Array.from(activeStreams.values()).filter((s) => s.slug === 'dfauna').length === 1, 10000);
  await tab2.waitForTimeout(400);

  const postFailoverStreams = Array.from(activeStreams.values()).filter((s) => s.slug === 'dfauna');
  assert.equal(postFailoverStreams.length, 1, `Setelah failover, dfauna tetap wajib hanya 1 stream SSE, dapat ${postFailoverStreams.length}`);
  assert.equal(ticketRequests, 2, `Failover hanya boleh meminta 1 tiket baru (total 2), dapat ${ticketRequests}`);

  const notif2 = JSON.stringify({
    event: 'notification',
    notification: {
      id: 'sse-mux-2',
      title: 'Failover Leader SSE Sukses',
      message: 'Tab saudara mengambil alih otomatis',
      type: 'info',
      read: false,
      created_at: new Date().toISOString(),
    },
  });
  postFailoverStreams[0].res.write(`data: ${notif2}\n\n`);

  await Promise.all([
    tab2.waitForFunction(() => (document.body.innerText || '').includes('Failover Leader SSE Sukses'), null, { timeout: 8000 }),
    tab3.waitForFunction(() => (document.body.innerText || '').includes('Failover Leader SSE Sukses'), null, { timeout: 8000 }),
  ]);

  // 4. Buka Tab 4 di toko berbeda (/yuok/admin/notifications) -> wajib terisolasi di stream scope store:yuok sendiri
  const tab4 = await context.newPage();
  await tab4.goto(`${baseUrl}/yuok/admin/notifications`, { waitUntil: 'domcontentloaded' });
  await waitUntil(() => Array.from(activeStreams.values()).filter((s) => s.slug === 'yuok').length === 1, 8000);

  const yuokStreams = Array.from(activeStreams.values()).filter((s) => s.slug === 'yuok');
  const dfaunaStillOne = Array.from(activeStreams.values()).filter((s) => s.slug === 'dfauna');
  assert.equal(dfaunaStillOne.length, 1, 'dfauna tetap 1 stream');
  assert.equal(yuokStreams.length, 1, 'yuok terisolasi 1 stream sendiri');
  assert.equal(activeStreams.size, 2, 'Total stream lintas 2 toko (3 tab tersisa) wajib persis 2');
});

it('tablet: pilihan katalog terakhir bertahan saat login dan saat berganti lewat Pusat Katalog', async t => {
  const context = await browser.newContext({
    viewport: { width: 800, height: 1024 }, hasTouch: true, serviceWorkers: 'block',
  });
  t.after(() => context.close());
  const stores = Array.from({ length: 12 }, (_, i) => ({
    ...merchantStores[0], id: i + 1, slug: 'katalogqa' + (i + 1), store_title: 'Katalog QA ' + (i + 1),
  }));
  let active = stores[0];
  const switches = [];
  const session = () => ({
    user: { ...merchantUser, store_slug: active.slug, store_title: active.store_title },
    stores: [active, ...stores.filter(store => store !== active)],
  });
  await attachBundleRoutes(context, 'tablet', {
    session,
    onApi: async (route, request, url) => {
      if (url.pathname !== '/api/user/stores/switch') return false;
      const target = stores.find(store => store.slug === request.postDataJSON().slug);
      assert.ok(target);
      active = target;
      switches.push(active.slug);
      await route.fulfill({ json: { success: true, ...session(), active_store: active } });
      return true;
    },
  });
  const page = await context.newPage();
  // Keep navigation pending long enough to detect an unwanted history.back() from modal cleanup.
  await page.route('**/katalogqa*/admin', async route => {
    await new Promise(resolve => setTimeout(resolve, 180));
    await route.fallback();
  });
  await page.goto(origin + '/login');
  await page.locator('input[type=email]:visible').first().fill(merchantUser.email);
  await page.locator('input[type=password]:visible').first().fill('MerchantSecret#2026!');
  await page.locator('form:has(input[type=password]) button[type=submit]').first().click();
  const chooser = page.getByText(/^(Pusat Katalog|Katalog)$/).first();
  for (const store of [stores[11], stores[1]]) {
    await page.getByText(store.store_title, { exact: true }).last().tap();
    await page.waitForURL(origin + '/' + store.slug + '/admin', { timeout: 8000 });
    await chooser.waitFor();
    assert.equal(await page.evaluate(() => sessionStorage.getItem('catavor_active_slug_selected')), store.slug);
    if (store === stores[11]) await chooser.tap();
  }
  assert.deepEqual(switches, ['katalogqa12', 'katalogqa2']);
});
