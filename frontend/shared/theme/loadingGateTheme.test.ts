import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getThemeGateStyles,
  isPlatformAdminConsolePathname,
  readCachedPublicStoreLogo,
  readCachedPublicStoreTheme,
  resolveLoadingGateDisplayLogo,
  resolveLoadingGateDisplayTitle,
  resolveLoadingGateLogoFrameStyle,
  resolveLoadingGateTheme,
  writeCachedPublicStoreTheme,
} from './loadingGateTheme.ts';
import {
  MERCHANT_ADMIN_THEME_STORAGE_KEY,
} from './merchantAdminThemeCore.ts';

test('merchant routes share the device splash for deferred modules and first data', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const source = (file: string) => fs.readFileSync(path.join(root, file + '.tsx'), 'utf8');
  const devices = [
    ['mobile/src/components/mobile/MobileStorefrontAppShell', 'MobileMerchantAdminShell', 'MobileSplashGate', 'mobile/src/components/mobile/MobileMerchantNotificationsView'],
    ['desktop/src/shells/DesktopFullWorkspaceApp', 'DesktopMerchantAdminView', 'desktopLoadingGateNode', 'desktop/src/views/DesktopMerchantNotificationsView'],
    ['tablet/src/shells/TabletFullWorkspaceApp', 'TabletMerchantAdmin', 'initializingGateNode', 'tablet/src/views/merchant/TabletMerchantNotificationsView'],
  ];
  for (const [shell, route, gate, notifications] of devices) {
    const boundary = source(shell).match(/<MerchantPageBoundary\b[\s\S]*?<\/MerchantPageBoundary>/g) || [];
    assert.equal(boundary.length, 1, shell);
    assert.ok(boundary[0].includes('<' + route), route);
    assert.ok(boundary[0].includes(gate), gate);
    assert.match(source(notifications), /notifications\.length === 0 \? \(\s*<MerchantPageLoading/);
  }
  for (const file of [
    'mobile/src/components/mobile/MobileMerchantAdminShell',
    'mobile/src/components/mobile/MobileMerchantSettingsView',
    'desktop/src/views/DesktopMerchantAdminView',
    'desktop/src/views/DesktopAccountSecurityView',
    'tablet/src/components/TabletMerchantAdmin',
    'tablet/src/views/merchant/TabletMerchantProfileView',
  ]) {
    const inline = source(file).match(/<React\.Suspense fallback=\{<div[^\n]*?Memuat[^<]*<\/div>\}>\s*<\w+/g) || [];
    assert.deepEqual(inline.filter(entry => !entry.endsWith('<PlatformRolePortal')), [], file);
  }
});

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

interface FakeMetaEntry {
  content: string;
  slug?: string;
}

function createFakeBrowser(
  initialStorage: Record<string, string> = {},
  meta?: FakeMetaEntry,
  extraMetas?: Record<string, FakeMetaEntry>,
  domSurface?: string,
  domCardRadius?: string,
) {
  const store = new Map<string, string>(Object.entries(initialStorage));
  const metasByName = new Map<string, Map<string, string>>();

  const registerMeta = (name: string, entry: FakeMetaEntry) => {
    const attrs = new Map<string, string>();
    attrs.set('content', entry.content);
    if (entry.slug) attrs.set('data-slug', entry.slug);
    metasByName.set(name, attrs);
  };

  if (meta) {
    registerMeta('catavor-store-theme', meta);
  }
  if (extraMetas) {
    for (const [name, entry] of Object.entries(extraMetas)) {
      registerMeta(name, entry);
    }
  }

  const makeMetaHandle = (attrs: Map<string, string>) => ({
    getAttribute: (name: string) => (attrs.has(name) ? attrs.get(name)! : null),
    setAttribute: (name: string, value: string) => {
      attrs.set(name, value);
    },
  });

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
    documentElement: {
      getAttribute: (name: string) => {
        if (name === 'data-surface') return domSurface ?? null;
        if (name === 'data-card-radius') return domCardRadius ?? null;
        return null;
      },
    },
    querySelector: (selector: string) => {
      const m = selector.match(/meta\[name="([^"]+)"\]/);
      if (m && metasByName.has(m[1])) {
        return makeMetaHandle(metasByName.get(m[1])!);
      }
      return null;
    },
  };

  return {
    store,
    metaAttrs: metasByName.get('catavor-store-theme') || new Map<string, string>(),
    metasByName,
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
    'atelier',
    'sage',
    'pastel',
    'nordic',
    'velvet',
    'obsidian',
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
    // 1. Cold visit via SSR meta tag (legacy cream gracefully migrates to atelier)
    const ssrCream = resolveLoadingGateTheme({
      pathname: '/toko-cream',
      storeSlug: 'toko-cream',
      storeTheme: 'navy',
      hasLoadedStoreTheme: false,
    });
    assert.equal(ssrCream.kind, 'public-store');
    assert.equal(ssrCream.themeId, 'atelier');
    assert.equal(ssrCream.styles.bg, '#faf6f0');
    assert.equal(ssrCream.styles.accent, '#6b4226');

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

    // 3. Live loaded legacy theme overrides stale cache and migrates cleanly (cyberpunk -> velvet)
    const liveCyber = resolveLoadingGateTheme({
      pathname: '/toko-sage',
      storeSlug: 'toko-sage',
      storeTheme: 'cyberpunk',
      hasLoadedStoreTheme: true,
    });
    assert.equal(liveCyber.kind, 'public-store');
    assert.equal(liveCyber.themeId, 'velvet');
    assert.equal(liveCyber.styles.bg, '#130b0f');
    assert.equal(liveCyber.styles.accent, '#e0869a');

    // 3b. New Obsidian Carbon palette resolves natively
    const liveObsidian = resolveLoadingGateTheme({
      pathname: '/toko-obsidian',
      storeSlug: 'toko-obsidian',
      storeTheme: 'obsidian',
      hasLoadedStoreTheme: true,
    });
    assert.equal(liveObsidian.kind, 'public-store');
    assert.equal(liveObsidian.themeId, 'obsidian');
    assert.equal(liveObsidian.styles.isDark, true);
    assert.equal(liveObsidian.styles.bg, '#0c0c0e');
    assert.equal(liveObsidian.styles.accent, '#d4b08c');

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
    assert.equal(readCachedPublicStoreTheme('toko-demo'), 'nordic');
    assert.equal(env.metaAttrs.get('content'), 'nordic');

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

test('Merchant loading gates strictly omit Catavor fallback when merchant has no uploaded logo', () => {
  const platformLogo = '/assets/catavor-brand.webp';

  // 1. Cold public store WITHOUT logo -> null (NEVER Catavor logo)
  const envNoLogo = createFakeBrowser(
    {},
    { content: 'atelier', slug: 'toko-polos' },
    {
      'catavor-store-logo': { content: '', slug: 'toko-polos' },
      'catavor-store-title': { content: 'Toko Polos Nusantara', slug: 'toko-polos' },
    },
  );
  try {
    const logo = resolveLoadingGateDisplayLogo({
      kind: 'public-store',
      storeSlug: 'toko-polos',
      liveStoreLogoUrl: '',
      hasLoadedStore: false,
      platformLogo,
    });
    assert.deepEqual(logo, { src: null, source: 'none' });
    assert.equal(
      resolveLoadingGateDisplayTitle({
        kind: 'public-store',
        storeSlug: 'toko-polos',
        platformTitle: 'Catavor',
      }),
      'Toko Polos Nusantara',
    );
  } finally {
    envNoLogo.restore();
  }

  // 2. Authoritative empty SSR meta overrides stale localStorage logo (merchant deleted their logo)
  const envDeletedLogo = createFakeBrowser(
    {
      'catavor_store_toko-hapus': JSON.stringify({
        store_theme: 'navy',
        store_logo_url: '/storage/stores/9/old-logo.webp',
      }),
    },
    { content: 'navy', slug: 'toko-hapus' },
    {
      'catavor-store-logo': { content: '', slug: 'toko-hapus' },
    },
  );
  try {
    const logo = resolveLoadingGateDisplayLogo({
      kind: 'public-store',
      storeSlug: 'toko-hapus',
      initialFastLogo: 'data:image/webp;base64,STALE',
      hasLoadedStore: false,
      platformLogo,
    });
    assert.deepEqual(logo, { src: null, source: 'none' });
  } finally {
    envDeletedLogo.restore();
  }

  // 3. Cold public store WITH SSR logo -> immediate merchant logo
  const envWithLogo = createFakeBrowser(
    {},
    { content: 'atelier', slug: 'dfauna' },
    {
      'catavor-store-logo': { content: '/storage/stores/1/dfauna.webp', slug: 'dfauna' },
    },
  );
  try {
    const logo = resolveLoadingGateDisplayLogo({
      kind: 'public-store',
      storeSlug: 'dfauna',
      hasLoadedStore: false,
      platformLogo,
    });
    assert.deepEqual(logo, { src: '/storage/stores/1/dfauna.webp', source: 'merchant' });
  } finally {
    envWithLogo.restore();
  }

  // 4. Merchant admin ALWAYS uses Catavor platform logo (never merchant logo, never affected by public dynamic themes)
  const merchantAdminWithStoreLogo = resolveLoadingGateDisplayLogo({
    kind: 'merchant-admin',
    storeSlug: 'dfauna',
    liveStoreLogoUrl: '/storage/stores/1/dfauna.webp',
    hasLoadedStore: true,
    platformLogo,
  });
  assert.deepEqual(merchantAdminWithStoreLogo, { src: platformLogo, source: 'platform' });

  const merchantAdminNoLogo = resolveLoadingGateDisplayLogo({
    kind: 'merchant-admin',
    storeSlug: 'toko-polos',
    liveStoreLogoUrl: '',
    hasLoadedStore: true,
    platformLogo,
  });
  assert.deepEqual(merchantAdminNoLogo, { src: platformLogo, source: 'platform' });

  // 4B. Cold merchant admin without cached platformBranding still gets Catavor logo from SSR catavor-platform-logo meta
  const envColdAdmin = createFakeBrowser(
    {},
    undefined,
    {
      'catavor-platform-logo': { content: '/storage/platform/catavor-light.webp' },
    },
  );
  try {
    const coldAdminLogo = resolveLoadingGateDisplayLogo({
      kind: 'merchant-admin',
      storeSlug: 'dfauna',
      liveStoreLogoUrl: '/storage/stores/1/dfauna.webp',
      hasLoadedStore: false,
      platformLogo: '',
    });
    assert.deepEqual(coldAdminLogo, { src: '/storage/platform/catavor-light.webp', source: 'platform' });
  } finally {
    envColdAdmin.restore();
  }

  // 5. Portal landing and Platform Admin keep Catavor platform logo
  assert.deepEqual(
    resolveLoadingGateDisplayLogo({ kind: 'portal', platformLogo }),
    { src: platformLogo, source: 'platform' },
  );
  assert.deepEqual(
    resolveLoadingGateDisplayLogo({ kind: 'platform-admin', platformLogo }),
    { src: platformLogo, source: 'platform' },
  );
});

test('Dynamic surface_style controls loading gate logo frame geometry and progress radius', () => {
  const styles = getThemeGateStyles('atelier', false);

  const elevated = resolveLoadingGateLogoFrameStyle('elevated', styles, 'merchant');
  assert.equal(elevated.borderRadius, '999px');
  assert.equal(elevated.padding, '0px');
  assert.equal(elevated.objectFit, 'cover');
  assert.equal(elevated.progressRadius, '999px');

  const hairline = resolveLoadingGateLogoFrameStyle('hairline', styles, 'merchant');
  assert.equal(hairline.borderRadius, '12px');
  assert.equal(hairline.objectFit, 'cover');
  assert.equal(hairline.progressRadius, '4px');

  const sharp = resolveLoadingGateLogoFrameStyle('sharp', styles, 'merchant');
  assert.equal(sharp.borderRadius, '4px');
  assert.equal(sharp.boxShadow, 'none');
  assert.equal(sharp.progressRadius, '0px');

  const glass = resolveLoadingGateLogoFrameStyle('glass', styles, 'merchant');
  assert.equal(glass.borderRadius, '18px');
  assert.equal(glass.backdropFilter, 'blur(16px)');

  const def = resolveLoadingGateLogoFrameStyle('default', styles, 'merchant');
  assert.equal(def.borderRadius, '16px');
  assert.equal(def.objectFit, 'cover');

  const platform = resolveLoadingGateLogoFrameStyle('elevated', styles, 'platform');
  assert.equal(platform.borderRadius, '1.25rem');
  assert.equal(platform.objectFit, 'contain');
  assert.equal(platform.padding, '0.75rem');
  assert.equal(platform.progressRadius, '2px');
});

test('Merchant Admin loading gate is completely isolated from public storefront dynamic theme_config', () => {
  const cfgJson = JSON.stringify({
    palette: 'atelier',
    accent_color: '#224228',
    font_pairing: 'editorial',
    surface_style: 'elevated',
    hero_layout: 'centered',
  });
  const env = createFakeBrowser(
    {
      [MERCHANT_ADMIN_THEME_STORAGE_KEY]: 'dark',
      catavor_store_dfauna: JSON.stringify({
        store_theme: 'atelier',
        store_logo_url: '/storage/stores/1/dfauna.webp',
        theme_config: JSON.parse(cfgJson),
      }),
    },
    { content: 'atelier', slug: 'dfauna' },
    {
      'catavor-store-theme-config': { content: cfgJson, slug: 'dfauna' },
    },
    'elevated',
  );
  try {
    const resolved = resolveLoadingGateTheme({
      pathname: '/dfauna/admin/items',
      storeSlug: 'dfauna',
      storeTheme: 'atelier',
      storeThemeConfig: JSON.parse(cfgJson),
      hasLoadedStoreTheme: true,
    });
    assert.equal(resolved.kind, 'merchant-admin');
    assert.equal(resolved.themeId, 'admin-dark');
    assert.equal(resolved.surfaceStyle, 'default');
    assert.equal(resolved.themeConfig, null);
    assert.equal(resolved.styles.accent, '#60a5fa');
    assert.match(resolved.headingFontFamily, /Outfit/);
    assert.equal(
      resolveLoadingGateDisplayTitle({
        kind: 'merchant-admin',
        storeSlug: 'dfauna',
        liveStoreTitle: 'DFauna Studio & Kurasi',
        platformTitle: 'Custom Platform Name',
      }),
      'Catavor',
    );
  } finally {
    env.restore();
  }
});

test('resolveLoadingGateTheme reads SSR theme_config surface_style, font_pairing, and accent_color', () => {
  const cfgJson = JSON.stringify({
    palette: 'atelier',
    accent_color: '#224228',
    font_pairing: 'editorial',
    surface_style: 'elevated',
    hero_layout: 'centered',
  });
  const env = createFakeBrowser(
    {},
    { content: 'atelier', slug: 'dfauna' },
    {
      'catavor-store-theme-config': { content: cfgJson, slug: 'dfauna' },
    },
  );
  try {
    const resolved = resolveLoadingGateTheme({
      pathname: '/dfauna',
      storeSlug: 'dfauna',
    });
    assert.equal(resolved.kind, 'public-store');
    assert.equal(resolved.themeId, 'atelier');
    assert.equal(resolved.surfaceStyle, 'elevated');
    assert.match(resolved.headingFontFamily, /Cormorant Garamond/);
    assert.equal(resolved.styles.accent, '#224228');
  } finally {
    env.restore();
  }
});

test('writeCachedPublicStoreTheme clears stale cached store logo and base64 cache when set to empty', () => {
  const env = createFakeBrowser(
    {
      'catavor_store_toko-clear': JSON.stringify({
        store_theme: 'atelier',
        store_logo_url: '/storage/stores/5/old.webp',
      }),
      'catavor_logo_b64_toko-clear': 'data:image/webp;base64,ABC',
    },
    { content: 'atelier', slug: 'toko-clear' },
    {
      'catavor-store-logo': { content: '/storage/stores/5/old.webp', slug: 'toko-clear' },
    },
  );
  try {
    assert.equal(readCachedPublicStoreLogo('toko-clear'), '/storage/stores/5/old.webp');
    writeCachedPublicStoreTheme('toko-clear', 'atelier', { store_logo_url: '' });
    assert.equal(readCachedPublicStoreLogo('toko-clear'), null);
    assert.equal(env.store.has('catavor_logo_b64_toko-clear'), false);
    assert.equal(env.metasByName.get('catavor-store-logo')?.get('content'), '');
  } finally {
    env.restore();
  }
});

test('resolveLoadingGateLogoFrameStyle honors card_radius overrides, elevated circularity, and DOM data-card-radius fallback', () => {
  const styles = getThemeGateStyles('atelier', false);

  // Explicit card_radius overrides beat surface_style so circular logos never flash square
  assert.equal(resolveLoadingGateLogoFrameStyle('sharp', styles, 'store', 'rounded').borderRadius, '999px');
  assert.equal(resolveLoadingGateLogoFrameStyle('default', styles, 'store', 'rounded').borderRadius, '999px');
  assert.equal(resolveLoadingGateLogoFrameStyle('elevated', styles, 'store', 'sharp').borderRadius, '4px');
  assert.equal(resolveLoadingGateLogoFrameStyle('elevated', styles, 'store', 'soft').borderRadius, '12px');
  assert.equal(
    resolveLoadingGateLogoFrameStyle('sharp', styles, 'store', 'organic').borderRadius,
    '20px 13px 22px 14px / 14px 22px 13px 20px',
  );

  // Elevated surface with card_radius=auto resolves to circular 999px
  assert.equal(resolveLoadingGateLogoFrameStyle('elevated', styles, 'store', 'auto').borderRadius, '999px');

  // Platform logo stays default platform frame radius (ignores store card_radius)
  assert.equal(resolveLoadingGateLogoFrameStyle('elevated', styles, 'platform', 'rounded').borderRadius, '1.25rem');

  // Falls back to documentElement[data-card-radius] when cardRadius argument is omitted
  const env = createFakeBrowser({}, undefined, undefined, 'sharp', 'rounded');
  try {
    assert.equal(resolveLoadingGateLogoFrameStyle('sharp', styles, 'store').borderRadius, '999px');
  } finally {
    env.restore();
  }
});

test('LightweightBootGate remains dependency-free (React only), matches full loading gate circular radius, and shares 1:1 subtitles & font-size-adjust', () => {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const bootGateSource = fs.readFileSync(path.join(dir, 'LightweightBootGate.tsx'), 'utf8');
  const importLines = bootGateSource
    .split('\n')
    .filter((line) => /^\s*import\s+/.test(line));
  assert.equal(importLines.length, 1, 'LightweightBootGate must import only React to stay tiny');
  assert.match(importLines[0], /from\s+['"]react['"]/);
  assert.match(bootGateSource, /cleanRadius === 'rounded'[\s\S]*?'999px'/);
  assert.match(bootGateSource, /case 'elevated':[\s\S]*?'999px'/);
  assert.match(bootGateSource, /data-loading-logo-frame="true"/);

  // Exact subtitle parity with loadingGateTheme.ts (eliminates Phase 1 -> Phase 2 copy jump)
  assert.match(bootGateSource, /'Mempersiapkan Halaman\.\.\.'/);
  assert.match(bootGateSource, /'Platform Katalog Digital & Biolink Usaha'/);
  assert.match(bootGateSource, /'Mempersiapkan Panel Admin\.\.\.'/);
  assert.match(bootGateSource, /'Mempersiapkan Konsol Platform\.\.\.'/);
  assert.doesNotMatch(bootGateSource, /Menyiapkan etalase katalog/);
  assert.doesNotMatch(bootGateSource, /Katalog Bisnis Digital/);
  assert.doesNotMatch(bootGateSource, /Panel Pengelola/);
  assert.match(bootGateSource, /fontSizeAdjust:\s*'from-font'/);
  assert.match(bootGateSource, /loaderSlide 1\.1s infinite ease-in-out/);
});
