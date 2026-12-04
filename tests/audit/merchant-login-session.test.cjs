// Jalankan pada bundle lokal hasil tri-build dengan: node --test tests/audit/merchant-login-session.test.cjs
const { before, after, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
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
      if (url.pathname === '/api/login' && request.method() === 'POST') {
        return route.fulfill({
          json: {
            success: true,
            authenticated: true,
            message: 'Login berhasil.',
            is_password_changed: true,
            has_custom_password: true,
            stores: merchantStores,
            stores_count: merchantStores.length,
            active_store: merchantStores[0],
            user: merchantUser,
          },
        });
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
      if (url.pathname === '/api/notifications') {
        return route.fulfill({ json: { success: true, data: [], unread_count: 0, has_more: false, total: 0 } });
      }
      if (url.pathname === '/api/notifications/ticket') {
        return route.fulfill({ json: { status: 'success', ticket: 'sse-ticket-qa' } });
      }
      if (url.pathname === '/api/subscription/my-quota') {
        return route.fulfill({ json: { success: true, data: { plan: 'free', max_items: 50, used_items: 12, store_slug: 'dfauna' } } });
      }
      if (url.pathname === '/api/admin/analytics') {
        return route.fulfill({ json: { success: true, data: { views: 100, clicks: 10, summary: {} } } });
      }
      if (url.pathname === '/api/u/dfauna' || url.pathname === '/api/u/yuok') {
        const slug = url.pathname.endsWith('yuok') ? 'yuok' : 'dfauna';
        return route.fulfill({
          json: {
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
