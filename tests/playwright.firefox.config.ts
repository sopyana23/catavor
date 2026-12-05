import { defineConfig } from '@playwright/test';

/**
 * Catavor Cross-Browser Firefox (Gecko) Audit Config.
 * Covers all 3 dedicated SPA bundles (mobile, tablet, desktop) across 6 viewports.
 * Note: Playwright Firefox does not support `isMobile: true`, so mobile/tablet projects
 * use `isMobile: false` with `hasTouch: true` and authentic Firefox Mobile/Tablet UAs.
 */
const MOBILE_FIREFOX_UA =
  'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0';
const TABLET_FIREFOX_UA =
  'Mozilla/5.0 (Android 14; Tablet; rv:133.0) Gecko/133.0 Firefox/133.0';
const DESKTOP_FIREFOX_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';

export default defineConfig({
  testDir: './firefox',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 2,
  retries: 0,
  reporter: [['list']],
  use: {
    browserName: 'firefox',
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:8000',
    headless: true,
    isMobile: false,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'firefox-mobile-compact',
      use: { viewport: { width: 320, height: 660 }, hasTouch: true, userAgent: MOBILE_FIREFOX_UA },
    },
    {
      name: 'firefox-mobile-standard',
      use: { viewport: { width: 390, height: 844 }, hasTouch: true, userAgent: MOBILE_FIREFOX_UA },
    },
    {
      name: 'firefox-tablet-mini',
      use: { viewport: { width: 768, height: 1024 }, hasTouch: true, userAgent: TABLET_FIREFOX_UA },
    },
    {
      name: 'firefox-tablet-wide',
      use: { viewport: { width: 1024, height: 768 }, hasTouch: true, userAgent: TABLET_FIREFOX_UA },
    },
    {
      name: 'firefox-desktop-laptop',
      use: { viewport: { width: 1440, height: 900 }, hasTouch: false, userAgent: DESKTOP_FIREFOX_UA },
    },
    {
      name: 'firefox-desktop-hd',
      use: { viewport: { width: 1920, height: 1080 }, hasTouch: false, userAgent: DESKTOP_FIREFOX_UA },
    },
  ],
});
