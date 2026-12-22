import { test, expect } from '@playwright/test';

/**
 * Regresi untuk temuan lama "sesi tanpa store cache -> store chooser"
 * (sekarang berjalan penuh di atas cookie sesi HttpOnly, tanpa JWT di localStorage).
 *
 * Yang diuji:
 * 1. Cookie sesi HttpOnly + catavor_session_active=1 dengan catavor_stores KOSONG,
 *    buka /{slug}/admin -> tetap di admin (bukan terlempar ke /catalogs).
 * 2. Slug milik orang lain + cookie sesi -> backend tetap otoritatif menolak
 *    (defense-in-depth: 403/404, bukan 200).
 */
const EMAIL = process.env.CATAVOR_ADMIN_EMAIL || '';
const PASSWORD = process.env.CATAVOR_ADMIN_PASSWORD || '';

test.describe('Sesi dari cookie saja (refresh admin)', () => {
  test('pratinjau tanpa sesi menampilkan formulir login dan menyimpan tujuan', async ({ page }) => {
    await page.goto('/adidas/preview', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(url => url.pathname === '/adidas/login' &&
      url.searchParams.get('next') === '/adidas/preview');
    await expect(page.locator('input[type="email"]').first()).toBeVisible();
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
    await expect(page.getByText('Halaman atau Katalog Tidak Ditemukan')).toHaveCount(0);
  });

  test('refresh /{slug}/admin dengan stores kosong tidak melempar ke /catalogs', async ({ page }) => {
    test.skip(!EMAIL || !PASSWORD, 'kredensial uji tidak diset (CATAVOR_ADMIN_EMAIL/PASSWORD)');

    const base = new URL(page.url() === 'about:blank' ? (process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:8000') : page.url()).origin;
    const login = await page.request.post('/api/auth/login', {
      headers: { Origin: base },
      data: { email: EMAIL, password: PASSWORD },
    });
    expect(login.status()).toBe(200);
    const body = await login.json();
    expect(body.authenticated).toBe(true);
    expect(body).not.toHaveProperty('token');

    const storesRes = await page.request.get('/api/user/stores');
    let slug = '';
    if (storesRes.ok()) {
      const s = await storesRes.json();
      const list = s.stores || s.data || [];
      slug = Array.isArray(list) && list.length ? list[0].slug : '';
    }
    test.skip(!slug, 'user uji tidak punya store');

    // Tab baru: hanya cookie HttpOnly + penanda non-rahasia, TANPA catavor_stores / active_slug
    await page.goto('/');
    await page.evaluate((user) => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem('catavor_session_active', '1');
      localStorage.setItem('catavor_user', JSON.stringify(user));
    }, body.user);

    await page.goto(`/${slug}/admin`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2500);

    const finalPath = new URL(page.url()).pathname.toLowerCase();
    expect(finalPath, 'harus tetap di admin, bukan terlempar ke chooser').not.toBe('/catalogs');
    expect(finalPath).toContain(slug.toLowerCase());
  });

  test('slug milik orang lain ditolak backend walau client lolos guard', async ({ page }) => {
    test.skip(!EMAIL || !PASSWORD, 'kredensial uji tidak diset');

    const base = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:8000';
    const login = await page.request.post('/api/auth/login', {
      headers: { Origin: base },
      data: { email: EMAIL, password: PASSWORD },
    });
    expect(login.status()).toBe(200);

    // shop66698 milik merchant lain (store uji lawan, sudah dibanned platform)
    const res = await page.request.get('/api/user/stores/shop66698/analytics', {
      headers: { 'X-Store-Slug': 'shop66698' },
    });
    // Harus 403/404, tidak boleh 200
    expect([403, 404]).toContain(res.status());
  });
});
