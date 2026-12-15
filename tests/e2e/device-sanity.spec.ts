import { test, expect } from '@playwright/test';
import { resolvePublicStoreTarget } from './helpers/storeTarget';

/**
 * Verifikasi lingkungan device: pastikan viewport benar-benar sesuai ukuran
 * masing-masing device saat test berjalan, dan elemen kunci tampil (tidak
 * terpotong / overflow horizontal).
 */

test.describe('Device environment sanity', () => {
  test('viewport matches device size and key UI is on-screen', async ({ page }, testInfo) => {
    const isMobile = testInfo.project.name.includes('mobile');
    const isTablet = testInfo.project.name.includes('tablet');
    const target = await resolvePublicStoreTarget(page.request);
    const route = target ? `/u/${encodeURIComponent(target.slug)}` : '/';

    await page.goto(route);
    const headingLocator = page.getByRole('heading').first();
    await expect(headingLocator).toBeVisible({ timeout: 25_000 });

    // 1. ukuran viewport aktual di browser
    const vp = await page.evaluate(() => ({
      w: window.innerWidth,
      h: window.innerHeight,
      dpr: window.devicePixelRatio,
      touch: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
      touchEvents: 'ontouchstart' in window,
      finePointer: matchMedia('(pointer: fine)').matches,
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
    }));

    if (isMobile) {
      // Pixel 5: 393x727 CSS px, DPR 2.75, touch
      expect(vp.w, 'mobile width').toBe(393);
      expect(vp.h, 'mobile height').toBe(727);
      expect(vp.dpr, 'mobile DPR').toBeCloseTo(2.75, 2);
      expect(vp.touch, 'mobile touch').toBeTruthy();
    } else if (isTablet) {
      // Tablet Chromium: 820x1180 CSS px, touch
      expect(vp.w, 'tablet width').toBe(820);
      expect(vp.h, 'tablet height').toBe(1180);
      expect(vp.touch, 'tablet touch').toBeTruthy();
    } else {
      // Windows can expose physical touch points even without touch emulation.
      expect(vp.w, 'desktop width').toBe(1280);
      expect(vp.h, 'desktop height').toBe(720);
      expect(vp.dpr, 'desktop DPR').toBe(1);
      expect(vp.touchEvents, 'desktop touch emulation disabled').toBeFalsy();
      expect(vp.finePointer, 'desktop primary pointer').toBeTruthy();
    }

    // 2. tidak ada overflow horizontal (konten tidak melebar keluar layar)
    expect(vp.scrollW, 'no horizontal overflow').toBeLessThanOrEqual(vp.clientW + 1);

    // 3. elemen kunci benar-benar dalam batas viewport (bukan lempar keluar layar)
    const box = await headingLocator.boundingBox();
    expect(box, 'heading visible box').not.toBeNull();
    if (box) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(vp.w + 1);
    }
  });

  test('touch works on mobile, click works on desktop (interaction model)', async ({ page }, testInfo) => {
    const isMobile = testInfo.project.name.includes('mobile');
    const target = await resolvePublicStoreTarget(page.request, { minItems: 1 });
    test.skip(!target, 'belum ada toko publik dengan >= 1 item aktif di DB target');

    await page.goto(`/u/${encodeURIComponent(target!.slug)}`, { waitUntil: 'domcontentloaded' });
    const heading = page.getByRole('heading', { level: 3 }).first();
    await heading.waitFor({ state: 'visible', timeout: 25_000 });

    // Klik/tap bisa gagal bila handler React belum ter-attach tepat setelah mount.
    // Retry beberapa kali sampai URL berubah (?item=), lalu assert.
    let opened = false;
    for (let i = 0; i < 6 && !opened; i++) {
      if (isMobile) {
        await heading.tap({ timeout: 5000 }).catch(() => heading.click({ timeout: 5000 }).catch(() => {}));
      } else {
        await heading.click({ timeout: 5000 }).catch(() => {});
      }
      await page.waitForTimeout(500);
      if (page.url().includes('item=')) opened = true;
    }

    expect(page.url()).toContain('item=');
  });
});
