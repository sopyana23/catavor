import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = dirname(fileURLToPath(import.meta.url));

function hexToRelativeLuminance(hex: string): number {
  const clean = hex.trim().replace(/^#/, '');
  const full = clean.length === 3
    ? clean.split('').map((ch) => ch + ch).join('')
    : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  const [r, g, b] = [0, 2, 4].map((offset) => parseInt(full.slice(offset, offset + 2), 16) / 255);
  const linearize = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = hexToRelativeLuminance(hexA);
  const l2 = hexToRelativeLuminance(hexB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function parseThemeTokens(css: string, theme: string): Record<string, string> {
  const tokens: Record<string, string> = {};
  const blockRegex = /([^{}]+)\{([^{}]+)\}/g;
  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(css)) !== null) {
    const selector = match[1];
    const body = match[2];
    const matchesTheme =
      selector.includes(`[data-theme="${theme}"]`) ||
      (theme === 'dark' && selector.includes(':root') && body.includes('--bg-deep: #080c14')) ||
      (theme === 'navy' && selector.includes(':root') && body.includes('--bg-deep: #f8fafc'));
    if (!matchesTheme) continue;
    const varRegex = /(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\b/g;
    let varMatch: RegExpExecArray | null;
    while ((varMatch = varRegex.exec(body)) !== null) {
      tokens[varMatch[1]] = varMatch[2];
    }
  }
  return tokens;
}

const SPA_FILES = [
  { name: 'desktop', path: resolve(currentDir, '../../desktop/src/index.css'), themes: ['admin-light', 'admin-dark', 'navy', 'dark', 'atelier', 'sage', 'pastel', 'nordic', 'velvet', 'obsidian', 'crayon', 'sketchbook', 'chalkboard', 'monochrome', 'sunny', 'blueprint', 'noir-ink', 'kraft', 'risograph', 'sepia'] },
  { name: 'tablet', path: resolve(currentDir, '../../tablet/src/index.css'), themes: ['admin-light', 'admin-dark', 'navy', 'dark', 'atelier', 'sage', 'pastel', 'nordic', 'velvet', 'obsidian', 'crayon', 'sketchbook', 'chalkboard', 'monochrome', 'sunny', 'blueprint', 'noir-ink', 'kraft', 'risograph', 'sepia'] },
  { name: 'mobile', path: resolve(currentDir, '../../mobile/src/index.css'), themes: ['admin-light', 'admin-dark', 'navy', 'dark', 'atelier', 'sage', 'pastel', 'nordic', 'velvet', 'obsidian', 'crayon', 'sketchbook', 'chalkboard', 'monochrome', 'sunny', 'blueprint', 'noir-ink', 'kraft', 'risograph', 'sepia'] },
];

for (const spa of SPA_FILES) {
  const css = readFileSync(spa.path, 'utf8');

  test(`${spa.name}: declares :focus-visible outline, forced-colors, contrast-color(), and .visually-hidden utility`, () => {
    assert.ok(css.includes(':focus-visible'), `${spa.name} missing :focus-visible`);
    assert.ok(css.includes('forced-colors: active'), `${spa.name} missing forced-colors media query`);
    assert.ok(css.includes('.visually-hidden'), `${spa.name} missing .visually-hidden`);
    assert.ok(css.includes('contrast-color(var(--primary))'), `${spa.name} missing contrast-color() progressive enhancement`);
  });

  for (const theme of spa.themes) {
    test(`${spa.name} [data-theme="${theme}"] meets WCAG 1.4.3 AA (>= 4.5:1) on text and primary buttons`, () => {
      const t = parseThemeTokens(css, theme);
      for (const required of ['--bg-deep', '--bg-card', '--text-primary', '--text-secondary', '--text-muted', '--primary', '--primary-hover', '--on-primary']) {
        assert.ok(t[required], `${spa.name} [${theme}] missing ${required}`);
      }

      assert.ok(contrastRatio(t['--text-primary'], t['--bg-deep']) >= 7.0, `${spa.name} [${theme}] --text-primary on --bg-deep < 7.0`);
      assert.ok(contrastRatio(t['--text-primary'], t['--bg-card']) >= 7.0, `${spa.name} [${theme}] --text-primary on --bg-card < 7.0`);
      assert.ok(contrastRatio(t['--text-secondary'], t['--bg-deep']) >= 4.5, `${spa.name} [${theme}] --text-secondary on --bg-deep < 4.5`);
      assert.ok(contrastRatio(t['--text-secondary'], t['--bg-card']) >= 4.5, `${spa.name} [${theme}] --text-secondary on --bg-card < 4.5`);
      assert.ok(contrastRatio(t['--text-muted'], t['--bg-deep']) >= 4.5, `${spa.name} [${theme}] --text-muted on --bg-deep < 4.5`);
      assert.ok(contrastRatio(t['--text-muted'], t['--bg-card']) >= 4.5, `${spa.name} [${theme}] --text-muted on --bg-card < 4.5`);
      assert.ok(contrastRatio(t['--on-primary'], t['--primary']) >= 4.5, `${spa.name} [${theme}] --on-primary on --primary < 4.5`);
      assert.ok(contrastRatio(t['--on-primary'], t['--primary-hover']) >= 4.5, `${spa.name} [${theme}] --on-primary on --primary-hover < 4.5`);
    });
  }
}

test('HTML lang="id" and Tablet zoom accessibility metadata are valid across all 3 SPAs', () => {
  const desktopHtml = readFileSync(resolve(currentDir, '../../desktop/index.html'), 'utf8');
  const tabletHtml = readFileSync(resolve(currentDir, '../../tablet/index.html'), 'utf8');
  const mobileHtml = readFileSync(resolve(currentDir, '../../mobile/index.html'), 'utf8');

  assert.ok(desktopHtml.includes('<html lang="id">'), 'desktop/index.html missing lang="id"');
  assert.ok(tabletHtml.includes('<html lang="id">'), 'tablet/index.html missing lang="id"');
  assert.ok(mobileHtml.includes('<html lang="id">'), 'mobile/index.html missing lang="id"');
  assert.ok(!tabletHtml.includes('user-scalable=no'), 'tablet/index.html must not disable pinch zoom');
  assert.ok(!tabletHtml.includes('maximum-scale=1.0'), 'tablet/index.html must not cap viewport scale at 1.0');
});

test('modularStorefrontEngine.css defines WCAG AA --primary-strong and semantic --status-*-text tokens for all 17 curated palettes', () => {
  const engineCss = readFileSync(resolve(currentDir, '../theme/modularStorefrontEngine.css'), 'utf8');
  const desktopCss = readFileSync(resolve(currentDir, '../../desktop/src/index.css'), 'utf8');

  const curatedThemes = ['navy', 'atelier', 'sage', 'pastel', 'nordic', 'velvet', 'obsidian', 'crayon', 'sketchbook', 'chalkboard', 'monochrome', 'sunny', 'blueprint', 'noir-ink', 'kraft', 'risograph', 'sepia'];
  const darkSet = new Set(['nordic', 'velvet', 'obsidian', 'chalkboard', 'blueprint', 'noir-ink', 'sepia']);

  for (const theme of curatedThemes) {
    const base = parseThemeTokens(desktopCss, theme);
    const strongTokens = parseThemeTokens(engineCss, theme);
    const strong = strongTokens['--primary-strong'];
    assert.ok(strong, `modularStorefrontEngine.css missing --primary-strong for [data-theme="${theme}"]`);
    assert.ok(
      contrastRatio(strong, base['--bg-card']) >= 5.5,
      `${theme}: --primary-strong (${strong}) on --bg-card (${base['--bg-card']}) < 5.5`,
    );

    const statusBlock = darkSet.has(theme)
      ? parseThemeTokens(engineCss, theme)
      : (() => {
          const rootMatch = engineCss.match(/:root\s*\{([^}]+)\}/);
          const out: Record<string, string> = {};
          if (rootMatch) {
            const varRegex = /(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\b/g;
            let m: RegExpExecArray | null;
            while ((m = varRegex.exec(rootMatch[1])) !== null) out[m[1]] = m[2];
          }
          return out;
        })();

    for (const statusVar of ['--status-open-text', '--status-closed-text', '--status-warning-text', '--status-info-text', '--status-purple-text']) {
      const hex = statusBlock[statusVar];
      assert.ok(hex, `missing ${statusVar} for ${theme}`);
      assert.ok(
        contrastRatio(hex, base['--bg-card']) >= 4.5,
        `${theme}: ${statusVar} (${hex}) on --bg-card (${base['--bg-card']}) < 4.5`,
      );
    }
  }
});

test('UnifiedShareModal and modularStorefrontEngine.css stay coherent with sharp/glass surfaces and semantic tokens', () => {
  const engineCss = readFileSync(resolve(currentDir, '../theme/modularStorefrontEngine.css'), 'utf8');
  const shareTsx = readFileSync(resolve(currentDir, '../share/UnifiedShareModal.tsx'), 'utf8');
  const mobileAppCss = readFileSync(resolve(currentDir, '../../mobile/src/App.css'), 'utf8');

  for (const cls of ['.catavor-share-shell', '.catavor-share-stage', '.catavor-share-tablist', '.catavor-share-control', '.catavor-action-popover']) {
    assert.ok(engineCss.includes(`[data-surface="sharp"] ${cls}`) || engineCss.includes(cls), `modularStorefrontEngine.css missing ${cls}`);
  }
  assert.ok(engineCss.includes('[data-surface="glass"] .catavor-share-shell'), 'modularStorefrontEngine.css missing glass style for .catavor-share-shell');
  assert.ok(shareTsx.includes('catavor-share-shell'), 'UnifiedShareModal.tsx missing catavor-share-shell hook');
  assert.ok(shareTsx.includes('var(--status-warning-bg'), 'UnifiedShareModal.tsx fallback banner should use --status-warning-bg');
  assert.ok(shareTsx.includes('var(--primary-strong'), 'UnifiedShareModal.tsx should use --primary-strong for tinted icons/copied state');
  assert.ok(mobileAppCss.includes('var(--status-closed-text'), 'mobile App.css report-icon-box should use --status-closed-text');
});

test('Public Report, Purchase, and Rekber modals enforce WCAG AA crimson CTA, zero undefined --text-main, and sharp/glass surface hooks', () => {
  const engineCss = readFileSync(resolve(currentDir, '../theme/modularStorefrontEngine.css'), 'utf8');
  const desktopOverlays = readFileSync(resolve(currentDir, '../../desktop/src/views/DesktopPublicOverlayModals.tsx'), 'utf8');
  const tabletReport = readFileSync(resolve(currentDir, '../../tablet/src/components/TabletReportModal.tsx'), 'utf8');
  const tabletDetail = readFileSync(resolve(currentDir, '../../tablet/src/components/TabletProductDetailView.tsx'), 'utf8');
  const mobileOverlays = readFileSync(resolve(currentDir, '../../mobile/src/components/mobile/MobileOverlaySheets.tsx'), 'utf8');

  for (const cls of ['.catavor-public-modal', '.catavor-public-modal-card', '.catavor-public-modal-control', '.catavor-public-modal-icon']) {
    assert.ok(engineCss.includes(cls), `modularStorefrontEngine.css missing ${cls}`);
  }
  assert.ok(!desktopOverlays.includes('var(--text-main)'), 'DesktopPublicOverlayModals must not reference undefined var(--text-main)');
  assert.ok(desktopOverlays.includes('#b91c1c') && tabletReport.includes('#b91c1c') && mobileOverlays.includes('#b91c1c'), 'Report submit CTA must use WCAG AA #b91c1c across all 3 SPAs');
  assert.ok(contrastRatio('#ffffff', '#b91c1c') >= 4.5, '#ffffff on #b91c1c must pass WCAG AA');
  assert.ok(tabletDetail.includes('data-purchase-modal="true"') && tabletDetail.includes('data-rekber-modal="true"'), 'TabletProductDetailView must expose public modal surface hooks');
  assert.ok(!mobileOverlays.includes('(*Escrow*)'), 'MobileOverlaySheets Rekber modal must not render literal markdown (*Escrow*)');
});

test('modularStorefrontEngine.css defines stamp/risograph, notebook-tab, and monochrome/sketch badge-button craft rules', () => {
  const engineCss = readFileSync(resolve(currentDir, '../theme/modularStorefrontEngine.css'), 'utf8');
  for (const selector of [
    ':is([data-theme="monochrome"], [data-theme="noir-ink"]) .catavor-product-card__status-pill',
    '[data-surface="sketch"] .catavor-product-card__status-pill',
    '[data-surface="crayon"] .catavor-product-card__status-pill',
    '[data-surface="risograph"] .catavor-product-card__status-pill',
    '[data-surface="risograph"] .catavor-product-card__category',
    '[data-surface="risograph"] .catavor-product-card__cta',
    '[data-surface="notebook-tab"] .catavor-product-card__category',
    '[data-surface="notebook-tab"] .catavor-product-card__status-pill',
    '[data-surface="notebook-tab"] .catavor-product-card__cta',
  ]) {
    assert.ok(engineCss.includes(selector), `modularStorefrontEngine.css missing ${selector}`);
  }
});
