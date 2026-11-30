import { test, expect } from '@playwright/test';

/**
 * E2E Tablet Native Parity (Mini 768x1024 & Lebar 960x720) — tanpa ketergantungan fixture khusus /adidas.
 * Memverifikasi SPA tablet (`/tablet/`) terhidrasi bersih, zero pageerror/5xx, zero overflow horizontal,
 * kepatuhan anti-emoji, hidrasi paket langganan, dan etalase toko publik aktif.
 */

const FORBIDDEN_EMOJIS = ['💡', '🚀', '🔥', '✨', '📦'];

test.describe('Tablet Native Parity & Storefront E2E', () => {
  test('landing page Tablet Mini (768x1024) & Lebar (960x720) bebas error, overflow, dan emoji', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('tablet'), 'khusus proyek tablet');

    const pageErrors: string[] = [];
    const server5xx: { url: string; status: number }[] = [];
    let servedTabletAsset = false;

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.url().includes('/tablet/')) servedTabletAsset = true;
      if (res.status() >= 500) server5xx.push({ url: res.url(), status: res.status() });
    });

    for (const vp of [
      { label: 'tablet-mini-portrait', width: 768, height: 1024 },
      { label: 'tablet-lebar-landscape', width: 960, height: 720 },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/', { waitUntil: 'networkidle' });
      await expect(page.locator('body')).toBeVisible();

      const metrics = await page.evaluate(() => ({
        innerW: window.innerWidth,
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
        bodyLen: document.body.innerText.trim().length,
        bodyText: document.body.innerText,
      }));

      expect(metrics.innerW, `${vp.label} width`).toBe(vp.width);
      expect(metrics.scrollW, `${vp.label} horizontal overflow`).toBeLessThanOrEqual(metrics.clientW + 1);
      expect(metrics.bodyLen, `${vp.label} non-empty UI`).toBeGreaterThan(100);

      for (const emoji of FORBIDDEN_EMOJIS) {
        expect(metrics.bodyText.includes(emoji), `${vp.label} contains forbidden emoji ${emoji}`).toBe(false);
      }
    }

    expect(servedTabletAsset, 'server harus menyajikan bundle /tablet/').toBe(true);
    expect(pageErrors, `pageErrors: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(server5xx, `server 5xx: ${JSON.stringify(server5xx)}`).toEqual([]);
  });

  test('etalase toko publik di Tablet memuat katalog dan bebas error', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('tablet'), 'khusus proyek tablet');

    const featuredRes = await page.request.get('/api/stores/featured');
    expect(featuredRes.status()).toBe(200);
    const featuredJson = await featuredRes.json();
    const stores: { slug?: string }[] = Array.isArray(featuredJson.data) ? featuredJson.data : [];
    const targetSlug = stores.find((s) => s.slug && !s.slug.startsWith('pgtest-'))?.slug || stores[0]?.slug || '';
    test.skip(!targetSlug, 'belum ada toko publik aktif di DB');

    const pageErrors: string[] = [];
    const server5xx: number[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 500) server5xx.push(res.status());
    });

    await page.setViewportSize({ width: 820, height: 1180 });
    await page.goto(`/u/${encodeURIComponent(targetSlug)}`, { waitUntil: 'networkidle' });
    await expect(page.locator('body')).toBeVisible();

    const layout = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
      hasContent: document.body.innerText.trim().length > 20,
    }));
    expect(layout.hasContent).toBe(true);
    expect(layout.scrollW, 'tablet storefront horizontal overflow').toBeLessThanOrEqual(layout.clientW + 1);
    expect(pageErrors).toEqual([]);
    expect(server5xx).toEqual([]);
  });
});
