import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACCENT_ORNAMENT_PRESETS,
  CANVAS_BG_PRESETS,
  CANVAS_INTENSITY_PRESETS,
  CURATED_ACCENT_SWATCHES,
  DARK_ACCENT_SWATCHES,
  FONT_PAIRINGS,
  LIGHT_ACCENT_SWATCHES,
  PALETTE_MAP,
  PUBLIC_PALETTES,
  STORE_COVER_POSITIONS,
  SURFACE_STYLES,
  TEMPLATE_CATEGORIES,
  THEME_STUDIO_TEMPLATES,
  defaultStorefrontThemeConfig,
  generateRandomThemeInspiration,
  getContrastRatio,
  getCuratedAccentSwatches,
  normalizeStoreCoverPosition,
  normalizeStorefrontThemeConfig,
  resolveAccessibleAccent,
  resolveCanvasIntensityMultiplier,
  resolveCoverObjectPosition,
  resolveEffectiveTopOrnament,
  sanitizePaletteId,
} from './storefrontThemeStudio.ts';

test('all 17 curated palettes and 24 starter templates normalize cleanly, cover all 5 niche categories, and meet WCAG AA with zero silent color shift', () => {
  assert.equal(PUBLIC_PALETTES.length, 17);
  assert.equal(THEME_STUDIO_TEMPLATES.length, 24);
  assert.equal(FONT_PAIRINGS.length, 8);
  assert.equal(SURFACE_STYLES.length, 9);
  const seenIds = new Set<string>();
  const seenSignatures = new Set<string>();
  const seenCategories = new Set<string>();

  for (const tpl of THEME_STUDIO_TEMPLATES) {
    assert.ok(!seenIds.has(tpl.id), `duplicate template id: ${tpl.id}`);
    seenIds.add(tpl.id);
    seenCategories.add(tpl.category);

    const sig = JSON.stringify({ ...tpl.config, template_id: '' });
    assert.ok(!seenSignatures.has(sig), `duplicate visual config on ${tpl.id}`);
    seenSignatures.add(sig);

    const normalized = normalizeStorefrontThemeConfig(tpl.config);
    assert.equal(normalized.template_id, tpl.id, `template_id mismatch on ${tpl.id}`);
    assert.equal(normalized.palette, tpl.config.palette, `palette mismatch on ${tpl.id}`);
    assert.equal(normalized.font_pairing, tpl.config.font_pairing, `font mismatch on ${tpl.id}`);
    assert.equal(normalized.surface_style, tpl.config.surface_style, `surface mismatch on ${tpl.id}`);
    assert.equal(normalized.hero_layout, tpl.config.hero_layout, `hero mismatch on ${tpl.id}`);
    assert.equal(normalized.card_ratio, tpl.config.card_ratio, `ratio mismatch on ${tpl.id}`);
    assert.equal(normalized.card_density, tpl.config.card_density, `density mismatch on ${tpl.id}`);
    assert.equal(normalized.about_layout, tpl.config.about_layout, `about_layout mismatch on ${tpl.id}`);
    assert.equal(normalized.canvas_bg, tpl.config.canvas_bg, `canvas_bg mismatch on ${tpl.id}`);

    if (normalized.accent_color) {
      const resolved = resolveAccessibleAccent(normalized.accent_color, normalized.palette);
      assert.ok(resolved, `expected accent resolution for ${tpl.id}`);
      assert.equal(
        resolved.adjusted,
        false,
        `official template ${tpl.id} accent ${normalized.accent_color} must not silently shift (got ${resolved.primary})`,
      );
      assert.ok(
        resolved.contrastOnCard >= 4.5,
        `template ${tpl.id} accent contrast on card < 4.5 (${resolved.contrastOnCard})`,
      );
      assert.ok(
        resolved.contrastOnPrimary >= 4.5,
        `template ${tpl.id} onPrimary contrast < 4.5 (${resolved.contrastOnPrimary})`,
      );
    }
  }

  for (const cat of TEMPLATE_CATEGORIES) {
    if (cat.id !== 'all') {
      assert.ok(seenCategories.has(cat.id), `missing templates for category ${cat.id}`);
    }
  }
  assert.equal(CANVAS_BG_PRESETS.length, 9);
  for (const preset of CANVAS_BG_PRESETS) {
    const check = normalizeStorefrontThemeConfig({ palette: 'navy', canvas_bg: preset.id });
    assert.equal(check.canvas_bg, preset.id, `canvas_bg preset ${preset.id} did not round-trip`);
  }

  // Mix-and-match artistic modular pieces onto existing palettes round-trip cleanly
  const mixCrayonOnNavy = normalizeStorefrontThemeConfig({
    palette: 'navy',
    font_pairing: 'playful',
    surface_style: 'crayon',
    canvas_bg: 'crayon-strokes',
  });
  assert.equal(mixCrayonOnNavy.palette, 'navy');
  assert.equal(mixCrayonOnNavy.font_pairing, 'playful');
  assert.equal(mixCrayonOnNavy.surface_style, 'crayon');
  assert.equal(mixCrayonOnNavy.canvas_bg, 'crayon-strokes');

  const mixSketchOnObsidian = normalizeStorefrontThemeConfig({
    palette: 'obsidian',
    font_pairing: 'sketch',
    surface_style: 'sketch',
    canvas_bg: 'notebook',
  });
  assert.equal(mixSketchOnObsidian.palette, 'obsidian');
  assert.equal(mixSketchOnObsidian.font_pairing, 'sketch');
  assert.equal(mixSketchOnObsidian.surface_style, 'sketch');
  assert.equal(mixSketchOnObsidian.canvas_bg, 'notebook');

  const mixRisographOnNoir = normalizeStorefrontThemeConfig({
    palette: 'noir-ink',
    accent_color: '#f4d05c',
    font_pairing: 'studio',
    surface_style: 'risograph',
    canvas_bg: 'grain',
  });
  assert.equal(mixRisographOnNoir.palette, 'noir-ink');
  assert.equal(mixRisographOnNoir.surface_style, 'risograph');

  const mixNotebookTabOnBlueprint = normalizeStorefrontThemeConfig({
    palette: 'blueprint',
    font_pairing: 'sketch',
    surface_style: 'notebook-tab',
    canvas_bg: 'notebook',
  });
  assert.equal(mixNotebookTabOnBlueprint.palette, 'blueprint');
  assert.equal(mixNotebookTabOnBlueprint.surface_style, 'notebook-tab');
});

test('resolveAccessibleAccent auto-calibrates adversarial & curated colors to WCAG 2.1 AA (>= 4.5:1) including tinted badges', () => {
  const blendHex = (bgHex: string, fgHex: string, alpha: number): string => {
    const parse = (h: string) => [
      parseInt(h.slice(1, 3), 16),
      parseInt(h.slice(3, 5), 16),
      parseInt(h.slice(5, 7), 16),
    ];
    const [br, bg, bb] = parse(bgHex);
    const [fr, fg, fb] = parse(fgHex);
    const mix = (b: number, f: number) => Math.round(b * (1 - alpha) + f * alpha).toString(16).padStart(2, '0');
    return `#${mix(br, fr)}${mix(bg, fg)}${mix(bb, fb)}`;
  };

  const testHexes = [
    '#ffffff', '#f5f5dc', '#ffff00', '#000000', '#1a0e12', '#808080', '#38bdf8',
    ...CURATED_ACCENT_SWATCHES.map((s) => s.hex),
    ...DARK_ACCENT_SWATCHES.map((s) => s.hex),
  ];
  for (const palette of PUBLIC_PALETTES) {
    // Every mode-specific curated swatch MUST pass with adjusted: false
    for (const sw of getCuratedAccentSwatches(palette.isDark)) {
      const swRes = resolveAccessibleAccent(sw.hex, palette.id);
      assert.ok(swRes, `expected resolution for swatch ${sw.name} on ${palette.id}`);
      assert.equal(
        swRes.adjusted,
        false,
        `curated swatch ${sw.name} (${sw.hex}) shifted on ${palette.id} -> ${swRes.primary}`,
      );
      assert.ok(swRes.primarySoft.startsWith('rgba('));
      assert.match(swRes.primaryStrong, /^#[0-9a-f]{6}$/);
    }
    for (const hex of testHexes) {
      const res = resolveAccessibleAccent(hex, palette.id);
      assert.ok(res, `expected resolution for ${hex} on ${palette.id}`);
      assert.ok(
        res.contrastOnCard >= 4.5,
        `contrastOnCard failed for ${hex} -> ${res.primary} on ${palette.id} (${PALETTE_MAP[palette.id].bgCard}): ${res.contrastOnCard}`,
      );
      assert.ok(
        res.contrastOnPrimary >= 4.5,
        `contrastOnPrimary failed for ${hex} -> ${res.primary} with ${res.onPrimary}: ${res.contrastOnPrimary}`,
      );
      const tintAlpha = palette.isDark ? 0.16 : 0.12;
      const tintedCard = blendHex(palette.bgCard, res.primary, tintAlpha);
      const tintedRatio = getContrastRatio(res.primary, tintedCard);
      assert.ok(
        tintedRatio >= 4.5,
        `tinted badge contrast failed for ${hex} -> ${res.primary} on ${palette.id} tinted(${tintedCard}): ${tintedRatio.toFixed(2)}`,
      );
    }
  }
  assert.equal(LIGHT_ACCENT_SWATCHES.length, 18);
  assert.equal(DARK_ACCENT_SWATCHES.length, 18);
  assert.equal(new Set(LIGHT_ACCENT_SWATCHES.map((s) => s.hex.toLowerCase())).size, 18);
  assert.equal(new Set(DARK_ACCENT_SWATCHES.map((s) => s.hex.toLowerCase())).size, 18);
});

test('retired legacy palettes migrate gracefully and Inspirasi Acak produces harmonious WCAG-safe combos', () => {
  assert.equal(sanitizePaletteId('cream'), 'atelier');
  assert.equal(sanitizePaletteId('ocean'), 'nordic');
  assert.equal(sanitizePaletteId('emerald'), 'nordic');
  assert.equal(sanitizePaletteId('cyberpunk'), 'velvet');
  assert.equal(sanitizePaletteId('dark'), 'obsidian');
  assert.equal(sanitizePaletteId('obsidian'), 'obsidian');

  let seed = 42;
  const detRng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  let prev = defaultStorefrontThemeConfig('navy');
  for (let i = 0; i < 40; i++) {
    const roll = generateRandomThemeInspiration(prev, detRng);
    assert.notEqual(roll.config.palette, prev.palette, 'Inspirasi Acak should vary palette between consecutive clicks');
    assert.ok(roll.styleName.length > 0 && roll.summary.length > 0);
    if (roll.config.surface_style === 'glass') {
      assert.notEqual(roll.config.canvas_bg, 'solid', 'glass surface must never pair with plain solid canvas');
    }
    if (roll.config.accent_color) {
      const res = resolveAccessibleAccent(roll.config.accent_color, roll.config.palette);
      assert.ok(res && res.adjusted === false && res.contrastOnCard >= 4.5 && res.contrastOnPrimary >= 4.5);
    }
    prev = roll.config;
  }
});

test('normalizeStorefrontThemeConfig rejects XSS, admin-only tokens, and invalid axes', () => {
  const cfg = normalizeStorefrontThemeConfig(
    {
      template_id: 'bad"><script>',
      palette: 'admin-dark',
      accent_color: 'javascript:alert(1)',
      font_pairing: 'papyrus',
      surface_style: 'neon-bubble',
      hero_layout: 'floating',
      card_ratio: '21:9',
      card_density: 'ultra',
      about_layout: 'javascript:alert(1)',
      canvas_bg: 'url(javascript:alert(1))',
      canvas_intensity: 'extreme"><script>',
      accent_ornament: 'url(javascript:alert(1))',
    },
    'navy',
  );

  assert.equal(cfg.template_id, '');
  assert.equal(cfg.palette, 'navy');
  assert.equal(cfg.accent_color, '');
  assert.equal(cfg.font_pairing, 'modern');
  assert.equal(cfg.surface_style, 'default');
  assert.equal(cfg.hero_layout, 'split');
  assert.equal(cfg.card_ratio, 'square');
  assert.equal(cfg.card_density, 'standard');
  assert.equal(cfg.about_layout, 'bento');
  assert.equal(cfg.canvas_bg, 'solid');
  assert.equal(cfg.canvas_intensity, 'balanced');
  assert.equal(cfg.accent_ornament, 'auto');
});

test('canvas_intensity and accent_ornament normalize cleanly and resolve effective ornaments across all surfaces', () => {
  assert.equal(CANVAS_INTENSITY_PRESETS.length, 3);
  assert.equal(ACCENT_ORNAMENT_PRESETS.length, 6);
  assert.ok(resolveCanvasIntensityMultiplier('subtle') < resolveCanvasIntensityMultiplier('balanced'));
  assert.ok(resolveCanvasIntensityMultiplier('balanced') < resolveCanvasIntensityMultiplier('bold'));

  // Auto matches artistic surfaces and stays none on clean surfaces
  assert.equal(resolveEffectiveTopOrnament('crayon', 'auto'), 'crayon-ribbon');
  assert.equal(resolveEffectiveTopOrnament('sketch', 'auto'), 'sketch-wave');
  assert.equal(resolveEffectiveTopOrnament('risograph', 'auto'), 'riso-stripe');
  assert.equal(resolveEffectiveTopOrnament('notebook-tab', 'auto'), 'notebook-tabs');
  assert.equal(resolveEffectiveTopOrnament('hairline', 'auto'), 'none');
  assert.equal(resolveEffectiveTopOrnament('default', 'auto'), 'none');

  // Explicit overrides work in both directions
  assert.equal(resolveEffectiveTopOrnament('crayon', 'none'), 'none');
  assert.equal(resolveEffectiveTopOrnament('hairline', 'riso-stripe'), 'riso-stripe');
  assert.equal(resolveEffectiveTopOrnament('elevated', 'crayon-ribbon'), 'crayon-ribbon');

  for (const lvl of CANVAS_INTENSITY_PRESETS) {
    for (const orn of ACCENT_ORNAMENT_PRESETS) {
      const normalized = normalizeStorefrontThemeConfig({
        palette: 'kraft',
        surface_style: 'hairline',
        canvas_bg: 'grain',
        canvas_intensity: lvl.id,
        accent_ornament: orn.id,
      });
      assert.equal(normalized.canvas_intensity, lvl.id);
      assert.equal(normalized.accent_ornament, orn.id);
    }
  }
});

test('legacy stores without theme_config retain backward-compatible defaults', () => {
  const atelier = defaultStorefrontThemeConfig('atelier');
  assert.equal(atelier.font_pairing, 'editorial');
  assert.equal(atelier.surface_style, 'hairline');
  assert.equal(atelier.about_layout, 'editorial');
  assert.equal(atelier.canvas_bg, 'ambient');

  const velvet = defaultStorefrontThemeConfig('velvet');
  assert.equal(velvet.font_pairing, 'editorial');
  assert.equal(velvet.surface_style, 'hairline');
  assert.equal(velvet.about_layout, 'editorial');
  assert.equal(velvet.canvas_bg, 'ambient');

  const sage = defaultStorefrontThemeConfig('sage');
  assert.equal(sage.font_pairing, 'modern');
  assert.equal(sage.surface_style, 'default');
  assert.equal(sage.about_layout, 'bento');
  assert.equal(sage.canvas_bg, 'solid');

  const crayon = defaultStorefrontThemeConfig('crayon');
  assert.equal(crayon.template_id, 'crayon-playhouse');
  assert.equal(crayon.font_pairing, 'playful');
  assert.equal(crayon.surface_style, 'crayon');
  assert.equal(crayon.canvas_bg, 'crayon-strokes');

  const sketchbook = defaultStorefrontThemeConfig('sketchbook');
  assert.equal(sketchbook.template_id, 'sketch-wireframe');
  assert.equal(sketchbook.font_pairing, 'sketch');
  assert.equal(sketchbook.surface_style, 'sketch');
  assert.equal(sketchbook.canvas_bg, 'doodle');

  const chalkboard = defaultStorefrontThemeConfig('chalkboard');
  assert.equal(chalkboard.template_id, 'chalkboard-doodle');
  assert.equal(chalkboard.font_pairing, 'sketch');
  assert.equal(chalkboard.surface_style, 'sketch');
  assert.equal(chalkboard.canvas_bg, 'doodle');

  const monochrome = defaultStorefrontThemeConfig('monochrome');
  assert.equal(monochrome.template_id, 'ink-monochrome-sketch');
  assert.equal(monochrome.font_pairing, 'sketch');
  assert.equal(monochrome.surface_style, 'sketch');
  assert.equal(monochrome.canvas_bg, 'doodle');

  const noirInk = defaultStorefrontThemeConfig('noir-ink');
  assert.equal(noirInk.template_id, 'noir-monochrome-zine');
  assert.equal(noirInk.font_pairing, 'sketch');
  assert.equal(noirInk.surface_style, 'sketch');
  assert.equal(noirInk.canvas_bg, 'doodle');

  const blueprint = defaultStorefrontThemeConfig('blueprint');
  assert.equal(blueprint.template_id, 'cyanotype-blueprint');
  assert.equal(blueprint.font_pairing, 'studio');
  assert.equal(blueprint.surface_style, 'sketch');
  assert.equal(blueprint.canvas_bg, 'notebook');

  const sunny = defaultStorefrontThemeConfig('sunny');
  assert.equal(sunny.template_id, 'butter-crayon-studio');
  assert.equal(sunny.font_pairing, 'playful');
  assert.equal(sunny.surface_style, 'crayon');
  assert.equal(sunny.canvas_bg, 'crayon-strokes');

  const kraft = defaultStorefrontThemeConfig('kraft');
  assert.equal(kraft.template_id, 'kraft-archive-parcel');
  assert.equal(kraft.surface_style, 'notebook-tab');
  assert.equal(kraft.canvas_bg, 'grain');

  const risoPal = defaultStorefrontThemeConfig('risograph');
  assert.equal(risoPal.template_id, 'risograph-pink-blue');
  assert.equal(risoPal.accent_color, '#a81054');
  assert.equal(risoPal.surface_style, 'risograph');

  const sepia = defaultStorefrontThemeConfig('sepia');
  assert.equal(sepia.template_id, 'sepia-darkroom-archive');
  assert.equal(sepia.font_pairing, 'editorial');
  assert.equal(sepia.surface_style, 'risograph');
});

test('store cover focal point sanitizer only accepts top, center, or bottom with safe fallback', () => {
  assert.equal(STORE_COVER_POSITIONS.length, 3);
  assert.equal(normalizeStoreCoverPosition('TOP'), 'top');
  assert.equal(normalizeStoreCoverPosition('center'), 'center');
  assert.equal(normalizeStoreCoverPosition(' bottom '), 'bottom');
  assert.equal(normalizeStoreCoverPosition('left'), 'center');
  assert.equal(normalizeStoreCoverPosition(''), 'center');
  assert.equal(normalizeStoreCoverPosition(null), 'center');

  assert.equal(resolveCoverObjectPosition('top'), 'center top');
  assert.equal(resolveCoverObjectPosition('center'), 'center center');
  assert.equal(resolveCoverObjectPosition('bottom'), 'center bottom');
  assert.equal(resolveCoverObjectPosition('bad-value'), 'center center');
});
