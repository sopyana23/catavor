import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getThemeGateStyles,
  isPlatformAdminConsolePathname,
  readCachedPublicStoreTheme,
  resolveLoadingGateTheme,
  writeCachedPublicStoreTheme,
} from './loadingGateTheme.ts';
import {
  MERCHANT_ADMIN_THEME_STORAGE_KEY,
} from './merchantAdminThemeCore.ts';

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function relLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relLuminance(fgHex);
  const l2 = relLuminance(bgHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function createFakeBrowser(initialStorage: Record<string, string> = {}, meta?: { content: string; slug?: string }) {
  const store = new Map<string, string>(Object.entries(initialStorage));
  const metaAttrs = new Map<string, string>();
  if (meta) {
    metaAttrs.set('content', meta.content);
    if (meta.slug) metaAttrs.set('data-slug', meta.slug);
  }
  const fakeMeta = meta
    ? {
        getAttribute: (name: string) => metaAttrs.get(name) ?? null,
        setAttribute: (name: string, value: string) => {
          metaAttrs.set(name, value);
        },
      }
    : null;

  const prevWindow = (globalThis as any).window;
  const prevDocument = (globalThis as any).document;

  (globalThis as any).window = {
    location: { pathname: '/' },
    localStorage: {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };
  (globalThis as any).document = {
    querySelector: (selector: string) => {
      if (selector.includes('catavor-store-theme')) return fakeMeta;
      return null;
    },
  };

  return {
    store,
    metaAttrs,
    restore: () => {
      (globalThis as any).window = prevWindow;
      (globalThis as any).document = prevDocument;
    },
  };
}

test('all 14 loading gate palettes satisfy WCAG 2.1 AA (>= 4.5:1) for title and subtitle on bg', () => {
  const themes = [
    'portal',
    'admin-light',
    'admin-dark',
    'navy',
    'dark',
    'emerald',
    'cyberpunk',
    'ocean',
    'nordic',
    'pastel',
    'cream',
    'sage',
    'atelier',
    'velvet',
  ];

  for (const theme of themes) {
    const styles = getThemeGateStyles(theme, theme === 'portal');
    assert.equal(styles.themeId, theme, `themeId mismatch for ${theme}`);
    const titleRatio = contrastRatio(styles.titleColor, styles.bg);
    const subtitleRatio = contrastRatio(styles.subtitleColor, styles.bg);
    assert.ok(
      titleRatio >= 4.5,
      `title contrast for ${theme} (${styles.titleColor} on ${styles.bg}) was ${titleRatio.toFixed(2)} (< 4.5)`,
    );
    assert.ok(
      subtitleRatio >= 4.5,
      `subtitle contrast for ${theme} (${styles.subtitleColor} on ${styles.bg}) was ${subtitleRatio.toFixed(2)} (< 4.5)`,
    );
  }
});

test('Merchant Admin loading gate strictly follows admin-light / admin-dark and ignores public storefront themes', () => {
  const env = createFakeBrowser(
    {
      [MERCHANT_ADMIN_THEME_STORAGE_KEY]: 'dark',
      catavor_store_toko_demo: JSON.stringify({ store_theme: 'cyberpunk' }),
      'catavor_store_toko-demo': JSON.stringify({ store_theme: 'cyberpunk' }),
    },
    { content: 'cyberpunk', slug: 'toko-demo' },
  );

  try {
    // 1. Admin Dark ignores public cyberpunk theme
    const darkAdmin = resolveLoadingGateTheme({
      pathname: '/toko-demo/admin/items',
      storeSlug: 'toko-demo',
      storeTheme: 'cyberpunk',
      hasLoadedStoreTheme: true,
    });
    assert.equal(darkAdmin.kind, 'merchant-admin');
    assert.equal(darkAdmin.themeId, 'admin-dark');
    assert.equal(darkAdmin.styles.bg, '#0b1120');
    assert.equal(darkAdmin.styles.accent, '#60a5fa');

    // 2. Admin Light ignores public emerald/cyberpunk theme
    env.store.set(MERCHANT_ADMIN_THEME_STORAGE_KEY, 'light');
    const lightAdmin = resolveLoadingGateTheme({
      pathname: '/toko-demo/admin',
      storeSlug: 'toko-demo',
      storeTheme: 'emerald',
      hasLoadedStoreTheme: true,
    });
    assert.equal(lightAdmin.kind, 'merchant-admin');
    assert.equal(lightAdmin.themeId, 'admin-light');
    assert.equal(lightAdmin.styles.bg, '#f8fafc');
    assert.equal(lightAdmin.styles.accent, '#2563eb');
  } finally {
    env.restore();
  }
});

test('Public storefront loading gate follows selected store theme and ignores admin-dark setting', () => {
  const env = createFakeBrowser(
    {
      [MERCHANT_ADMIN_THEME_STORAGE_KEY]: 'dark',
      'catavor_store_toko-sage': JSON.stringify({ store_theme: 'sage' }),
    },
    { content: 'cream', slug: 'toko-cream' },
  );

  try {
    // 1. Cold visit via SSR meta tag (no localStorage cache for toko-cream)
    const ssrCream = resolveLoadingGateTheme({
      pathname: '/toko-cream',
      storeSlug: 'toko-cream',
      storeTheme: 'navy',
      hasLoadedStoreTheme: false,
    });
    assert.equal(ssrCream.kind, 'public-store');
    assert.equal(ssrCream.themeId, 'cream');
    assert.equal(ssrCream.styles.bg, '#faf7f2');
    assert.equal(ssrCream.styles.accent, '#0f5132');

    // 2. Repeat visit via localStorage cache (SSR meta is for different slug, so ignored!)
    const cachedSage = resolveLoadingGateTheme({
      pathname: '/toko-sage',
      storeSlug: 'toko-sage',
      storeTheme: 'navy',
      hasLoadedStoreTheme: false,
    });
    assert.equal(cachedSage.kind, 'public-store');
    assert.equal(cachedSage.themeId, 'sage');
    assert.equal(cachedSage.styles.bg, '#f4f0e8');
    assert.equal(cachedSage.styles.accent, '#41614f');

    // 3. Live loaded theme overrides stale cache immediately
    const liveCyber = resolveLoadingGateTheme({
      pathname: '/toko-sage',
      storeSlug: 'toko-sage',
      storeTheme: 'cyberpunk',
      hasLoadedStoreTheme: true,
    });
    assert.equal(liveCyber.kind, 'public-store');
    assert.equal(liveCyber.themeId, 'cyberpunk');
    assert.equal(liveCyber.styles.bg, '#0b0716');
    assert.equal(liveCyber.styles.accent, '#b46ef8');

    // 4. Editorial themes (atelier light & velvet dark) resolve directly from live store theme
    const liveAtelier = resolveLoadingGateTheme({
      pathname: '/toko-atelier',
      storeSlug: 'toko-atelier',
      storeTheme: 'atelier',
      hasLoadedStoreTheme: true,
    });
    assert.equal(liveAtelier.kind, 'public-store');
    assert.equal(liveAtelier.themeId, 'atelier');
    assert.equal(liveAtelier.styles.isDark, false);
    assert.equal(liveAtelier.styles.bg, '#faf6f0');
    assert.equal(liveAtelier.styles.accent, '#6b4226');

    const liveVelvet = resolveLoadingGateTheme({
      pathname: '/toko-velvet',
      storeSlug: 'toko-velvet',
      storeTheme: 'velvet',
      hasLoadedStoreTheme: true,
    });
    assert.equal(liveVelvet.kind, 'public-store');
    assert.equal(liveVelvet.themeId, 'velvet');
    assert.equal(liveVelvet.styles.isDark, true);
    assert.equal(liveVelvet.styles.bg, '#130b0f');
    assert.equal(liveVelvet.styles.accent, '#e0869a');

    // 5. Default public store with no cache/meta falls back to Platform Blue-White ('navy')
    const defaultStore = resolveLoadingGateTheme({
      pathname: '/toko-baru',
      storeSlug: 'toko-baru',
    });
    assert.equal(defaultStore.kind, 'public-store');
    assert.equal(defaultStore.themeId, 'navy');
    assert.equal(defaultStore.styles.bg, '#f8fafc');
    assert.equal(defaultStore.styles.accent, '#2563eb');
  } finally {
    env.restore();
  }
});

test('writeCachedPublicStoreTheme persists normalized public theme and updates matching SSR meta', () => {
  const env = createFakeBrowser({}, { content: 'navy', slug: 'toko-demo' });
  try {
    writeCachedPublicStoreTheme('toko-demo', 'ocean', { store_title: 'Toko Demo' });
    assert.equal(readCachedPublicStoreTheme('toko-demo'), 'ocean');
    assert.equal(env.metaAttrs.get('content'), 'ocean');

    // Refuses to persist admin-dark as a public storefront theme
    writeCachedPublicStoreTheme('toko-demo', 'admin-dark');
    assert.equal(readCachedPublicStoreTheme('toko-demo'), 'navy');
  } finally {
    env.restore();
  }
});

test('Platform Admin Console paths are separated from Merchant Admin and Portal paths', () => {
  assert.equal(isPlatformAdminConsolePathname('/admin'), true);
  assert.equal(isPlatformAdminConsolePathname('/platform/stores'), true);
  assert.equal(isPlatformAdminConsolePathname('/ops'), true);
  assert.equal(isPlatformAdminConsolePathname('/toko-demo/admin'), false);
  assert.equal(isPlatformAdminConsolePathname('/toko-demo'), false);
  assert.equal(isPlatformAdminConsolePathname('/'), false);
});
