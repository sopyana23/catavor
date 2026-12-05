import { test, expect } from '@playwright/test';
import { resolvePublicStoreTarget } from '../e2e/helpers/storeTarget';

/**
 * Cross-Browser Firefox (Gecko) Tri-SPA Verification Suite.
 * Verifies public landing, storefront catalog + Smart Back modal interception,
 * and merchant login/admin layout + accessibility invariants across 6 viewports
 * (Mobile 320x660 & 390x844, Tablet 768x1024 & 1024x768, Desktop 1440x900 & 1920x1080).
 */
test.describe('Firefox cross-browser tri-SPA audit', () => {
  test('public landing renders cleanly with lang=id, 0px overflow, and 0 page errors', async ({ page }) => {
    const pageErrors: string[] = [];
    const serverErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 500) {
        serverErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const heading = page.getByRole('heading', { level: 1 }).first();
    await expect(heading).toBeVisible({ timeout: 25_000 });

    const audit = await page.evaluate(() => {
      const vpMeta = document.querySelector('meta[name="viewport"]')?.getAttribute('content') || '';
      return {
        ua: navigator.userAgent,
        lang: document.documentElement.lang,
        viewportMeta: vpMeta,
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
        innerW: window.innerWidth,
      };
    });

    expect(audit.ua, 'running on real Firefox engine').toContain('Firefox');
    expect(audit.lang, 'HTML lang attribute must be Indonesian (id)').toBe('id');
    expect(audit.viewportMeta.toLowerCase(), 'viewport must allow pinch-zoom').not.toContain('user-scalable=no');
    expect(audit.scrollW, `no horizontal overflow (${audit.scrollW} vs ${audit.clientW})`).toBeLessThanOrEqual(
      audit.clientW + 1,
    );

    const box = await heading.boundingBox();
    expect(box, 'primary heading must have visible layout box').not.toBeNull();
    if (box) {
      expect(box.x).toBeGreaterThanOrEqual(-1);
      expect(box.x + box.width).toBeLessThanOrEqual(audit.innerW + 2);
    }

    expect(pageErrors, `uncaught Firefox page errors: ${pageErrors.join('; ')}`).toEqual([]);
    expect(serverErrors, `HTTP 5xx responses: ${serverErrors.join('; ')}`).toEqual([]);
  });

  test('storefront catalog renders with 0px overflow and Smart Back closes item detail on Firefox', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const target = await resolvePublicStoreTarget(page.request, { minItems: 1 });
    test.skip(!target, 'belum ada toko publik dengan >= 1 item aktif di DB target');

    const storePath = `/u/${encodeURIComponent(target!.slug)}`;
    await page.goto(storePath, { waitUntil: 'domcontentloaded' });

    const itemHeading = page.getByRole('heading', { level: 3 }).first();
    await expect(itemHeading).toBeVisible({ timeout: 25_000 });

    const overflowCheck = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
    }));
    expect(overflowCheck.lang).toBe('id');
    expect(overflowCheck.scrollW).toBeLessThanOrEqual(overflowCheck.clientW + 1);

    let opened = false;
    for (let attempt = 0; attempt < 6 && !opened; attempt++) {
      await itemHeading.click({ timeout: 5_000 }).catch(() => {});
      await page.waitForTimeout(450);
      if (page.url().includes('item=')) {
        opened = true;
      }
    }
    expect(opened, 'clicking catalog item must open ?item= detail overlay').toBeTruthy();

    await page.goBack({ waitUntil: 'domcontentloaded' }).catch(() => {});
    await page.waitForTimeout(600);
    expect(page.url(), 'browser Back must close detail overlay and remain on storefront').toContain(target!.slug);
    expect(page.url(), 'browser Back must clear ?item= query parameter').not.toContain('item=');
    expect(pageErrors, `uncaught Firefox page errors: ${pageErrors.join('; ')}`).toEqual([]);
  });

  test('merchant login/admin entry renders accessible inputs, lang=id, and 0px overflow on Firefox', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/login', { waitUntil: 'domcontentloaded' });
    const emailInput = page.locator('input[type="email"], input[name="email"]').first();
    await expect(emailInput).toBeVisible({ timeout: 25_000 });

    const domAudit = await page.evaluate(() => {
      const inputs = Array.from(document.querySelectorAll('input')).filter((el) => {
        const style = window.getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden' && el.type !== 'hidden';
      });
      const unlabeled = inputs.filter((el) => {
        const hasAria = Boolean(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby'));
        const hasIdLabel = Boolean(el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`));
        const hasWrappingLabel = Boolean(el.closest('label'));
        const hasPlaceholder = Boolean(el.getAttribute('placeholder'));
        return !(hasAria || hasIdLabel || hasWrappingLabel || hasPlaceholder);
      });
      return {
        lang: document.documentElement.lang,
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
        visibleInputs: inputs.length,
        unlabeledCount: unlabeled.length,
      };
    });

    expect(domAudit.lang).toBe('id');
    expect(domAudit.visibleInputs).toBeGreaterThanOrEqual(2);
    expect(domAudit.unlabeledCount, 'all visible login inputs must have accessible names').toBe(0);
    expect(domAudit.scrollW).toBeLessThanOrEqual(domAudit.clientW + 1);
    expect(pageErrors, `uncaught Firefox page errors: ${pageErrors.join('; ')}`).toEqual([]);
  });
});
