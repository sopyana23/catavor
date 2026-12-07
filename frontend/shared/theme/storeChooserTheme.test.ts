import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getStoreChooserAdminTheme,
  resolveStoreChooserDataTheme,
} from './storeChooserTheme.ts';
import { MERCHANT_ADMIN_THEME_STORAGE_KEY } from './merchantAdminThemeCore.ts';

function withFakeStorage(initial: Record<string, string>, fn: () => void) {
  const map = new Map<string, string>(Object.entries(initial));
  const prevWindow = (globalThis as any).window;
  (globalThis as any).window = {
    localStorage: {
      getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
      setItem: (k: string, v: string) => map.set(k, String(v)),
      removeItem: (k: string) => map.delete(k),
    },
  };
  try {
    fn();
  } finally {
    (globalThis as any).window = prevWindow;
  }
}

test('StoreChooser strictly rejects all public storefront themes and follows Merchant Admin Light default', () => {
  withFakeStorage({ [MERCHANT_ADMIN_THEME_STORAGE_KEY]: 'light' }, () => {
    const publicThemes = [
      'atelier',
      'velvet',
      'sage',
      'pastel',
      'cream',
      'cyberpunk',
      'ocean',
      'nordic',
      'emerald',
      'dark',
      'navy',
      '',
      undefined,
    ];
    for (const candidate of publicThemes) {
      const theme = getStoreChooserAdminTheme(candidate);
      assert.equal(theme.themeId, 'admin-light', `expected admin-light when passed ${String(candidate)}`);
      assert.equal(theme.isLight, true);
      assert.equal(theme.primary, '#2563eb');
      assert.equal(theme.bgDeep, '#f8fafc');
      assert.equal(theme.bgCard, '#ffffff');
      assert.equal(theme.cssVars['--primary'], '#2563eb');
      assert.equal(theme.cssVars['--bg-surface'], '#ffffff');
      assert.equal(theme.cssVars['--btn-secondary-text'], '#0f172a');
    }
  });
});

test('StoreChooser follows Merchant Admin Dark preference even if public light themes like atelier are passed', () => {
  withFakeStorage({ [MERCHANT_ADMIN_THEME_STORAGE_KEY]: 'dark' }, () => {
    for (const candidate of ['atelier', 'cream', 'sage', 'navy', 'admin-dark', undefined]) {
      const theme = getStoreChooserAdminTheme(candidate);
      assert.equal(theme.themeId, 'admin-dark', `expected admin-dark when passed ${String(candidate)}`);
      assert.equal(theme.isLight, false);
      assert.equal(theme.primary, '#60a5fa');
      assert.equal(theme.bgDeep, '#0b1120');
      assert.equal(theme.bgCard, '#111827');
      assert.equal(theme.cssVars['--primary'], '#2563eb');
      assert.equal(theme.cssVars['--bg-surface'], '#111827');
      assert.equal(theme.cssVars['--btn-secondary-text'], '#f1f5f9');
    }

    // Explicit admin-light overrides storage when caller passes live admin state
    assert.equal(resolveStoreChooserDataTheme('admin-light'), 'admin-light');
  });
});
