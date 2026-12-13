import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ACCENT_ORNAMENT_PRESETS,
  BADGE_STYLE_PRESETS,
  CANVAS_BG_PRESETS,
  CANVAS_INTENSITY_PRESETS,
  CARD_CTA_STYLE_PRESETS,
  CARD_CUSTOM_RATIO_MAX,
  CARD_CUSTOM_RATIO_MIN,
  CARD_CUSTOM_WIDTH_MAX,
  CARD_CUSTOM_WIDTH_MIN,
  CARD_ELEVATION_PRESETS,
  CARD_IMAGE_FITS,
  CARD_MOTION_PRESETS,
  CARD_ORIENTATIONS,
  CARD_RADIUS_PRESETS,
  CARD_RATIOS,
  CARD_SIZES,
  CARD_TEXT_ALIGN_PRESETS,
  COVER_RATIO_PRESETS,
  CURATED_ACCENT_SWATCHES,
  DARK_ACCENT_SWATCHES,
  DETAIL_SURFACE_PRESETS,
  FONT_PAIRINGS,
  GRID_GAP_PRESETS,
  LIGHT_ACCENT_SWATCHES,
  MOBILE_COLUMN_PRESETS,
  PALETTE_MAP,
  PUBLIC_PALETTES,
  STORE_COVER_POSITIONS,
  SURFACE_STYLES,
  TEMPLATE_CATEGORIES,
  THEME_STUDIO_TEMPLATES,
  applyStorefrontModularThemeToDocument,
  clearStorefrontModularThemeFromDocument,
  defaultStorefrontThemeConfig,
  generateRandomThemeInspiration,
  getContrastRatio,
  getCuratedAccentSwatches,
  hasAdvancedCardCustomizations,
  normalizeStoreCoverPosition,
  normalizeStorefrontThemeConfig,
  resolveAccessibleAccent,
  resolveCanvasIntensityMultiplier,
  resolveCardRatioDisplayLabel,
  resolveStoreLogoRadius,
  resolveCoverObjectPosition,
  resolveEffectiveCardAspectCss,
  resolveEffectiveCardMinWidthPx,
  resolveEffectiveTopOrnament,
  resolveStudioPreviewGridLayout,
  sanitizeCardCustomRatio,
  sanitizeCardCustomWidth,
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
    if (tpl.config.card_size) assert.equal(normalized.card_size, tpl.config.card_size, `card_size mismatch on ${tpl.id}`);
    if (tpl.config.card_orientation) assert.equal(normalized.card_orientation, tpl.config.card_orientation, `card_orientation mismatch on ${tpl.id}`);
    if (tpl.config.card_image_fit) assert.equal(normalized.card_image_fit, tpl.config.card_image_fit, `card_image_fit mismatch on ${tpl.id}`);
    if (tpl.config.card_text_align) assert.equal(normalized.card_text_align, tpl.config.card_text_align, `card_text_align mismatch on ${tpl.id}`);
    if (tpl.config.card_motion) assert.equal(normalized.card_motion, tpl.config.card_motion, `card_motion mismatch on ${tpl.id}`);
    if (tpl.config.badge_style) assert.equal(normalized.badge_style, tpl.config.badge_style, `badge_style mismatch on ${tpl.id}`);
    if (tpl.config.card_cta_style) assert.equal(normalized.card_cta_style, tpl.config.card_cta_style, `card_cta_style mismatch on ${tpl.id}`);
    if (tpl.config.cover_ratio) assert.equal(normalized.cover_ratio, tpl.config.cover_ratio, `cover_ratio mismatch on ${tpl.id}`);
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

  // Starter templates collectively showcase all 5 ratios, all 4 sizes, both orientations, framing, CTA styles, and cover ratios
  const tplNormalized = THEME_STUDIO_TEMPLATES.map((t) => normalizeStorefrontThemeConfig(t.config));
  const seenTplRatios = new Set(tplNormalized.map((c) => c.card_ratio));
  for (const r of ['wide', 'landscape', 'square', 'portrait', 'tall'] as const) {
    assert.ok(seenTplRatios.has(r), `starter templates missing card_ratio=${r}`);
  }
  const seenTplSizes = new Set(tplNormalized.map((c) => c.card_size));
  for (const s of ['compact', 'standard', 'large', 'showcase'] as const) {
    assert.ok(seenTplSizes.has(s), `starter templates missing card_size=${s}`);
  }
  assert.ok(tplNormalized.some((c) => c.card_orientation === 'horizontal'), 'expected horizontal starter template');
  assert.ok(tplNormalized.some((c) => c.card_image_fit === 'framed'), 'expected framed starter template');
  assert.ok(tplNormalized.some((c) => c.card_image_fit === 'contain'), 'expected contain starter template');
  assert.ok(tplNormalized.some((c) => c.card_text_align === 'center'), 'expected centered starter template');
  assert.ok(tplNormalized.some((c) => c.card_cta_style === 'full'), 'expected full CTA starter template');
  assert.ok(tplNormalized.some((c) => c.card_cta_style === 'icon'), 'expected icon CTA starter template');
  assert.ok(tplNormalized.some((c) => c.card_cta_style === 'hidden'), 'expected hidden CTA starter template');
  assert.ok(tplNormalized.some((c) => c.cover_ratio === 'slim'), 'expected slim cover starter template');
  assert.ok(tplNormalized.some((c) => c.cover_ratio === 'tall'), 'expected tall cover starter template');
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
  const seenInspRatios = new Set<string>();
  const seenInspOrientations = new Set<string>();
  const seenInspFits = new Set<string>();
  const seenInspCtas = new Set<string>();
  const seenInspMotions = new Set<string>();
  for (let i = 0; i < 80; i++) {
    const roll = generateRandomThemeInspiration(prev, detRng);
    assert.notEqual(roll.config.palette, prev.palette, 'Inspirasi Acak should vary palette between consecutive clicks');
    assert.ok(roll.styleName.length > 0 && roll.summary.length > 0);
    if (roll.config.surface_style === 'glass') {
      assert.notEqual(roll.config.canvas_bg, 'solid', 'glass surface must never pair with plain solid canvas');
    }
    if (roll.config.card_orientation === 'horizontal') {
      assert.equal(roll.config.mobile_columns, '1', 'horizontal inspiration must pair with 1 mobile column');
      assert.equal(roll.config.card_text_align, 'left', 'horizontal inspiration must stay left-aligned');
    }
    if (roll.config.accent_color) {
      const res = resolveAccessibleAccent(roll.config.accent_color, roll.config.palette);
      assert.ok(res && res.adjusted === false && res.contrastOnCard >= 4.5 && res.contrastOnPrimary >= 4.5);
    }
    seenInspRatios.add(roll.config.card_ratio);
    if (roll.config.card_orientation) seenInspOrientations.add(roll.config.card_orientation);
    if (roll.config.card_image_fit) seenInspFits.add(roll.config.card_image_fit);
    if (roll.config.card_cta_style) seenInspCtas.add(roll.config.card_cta_style);
    if (roll.config.card_motion) seenInspMotions.add(roll.config.card_motion);
    prev = roll.config;
  }
  assert.ok(seenInspRatios.has('wide') && seenInspRatios.has('tall'), `Inspirasi Acak should exercise wide & tall ratios, got ${[...seenInspRatios].join(',')}`);
  assert.ok(seenInspOrientations.has('horizontal') && seenInspOrientations.has('vertical'), 'Inspirasi Acak should exercise both card orientations');
  assert.ok(seenInspFits.has('framed'), 'Inspirasi Acak should exercise framed image fit');
  assert.ok(seenInspCtas.size >= 3, 'Inspirasi Acak should exercise multiple CTA styles');
  assert.ok(seenInspMotions.size >= 3, 'Inspirasi Acak should exercise multiple card motions');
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

test('decoupled card dimensions, precision sliders, and 5 card craft axes sanitize, clamp, and map to CSS contracts cleanly', () => {
  assert.equal(CARD_RATIOS.length, 5);
  assert.equal(CARD_SIZES.length, 4);
  assert.equal(MOBILE_COLUMN_PRESETS.length, 2);
  assert.equal(CARD_ORIENTATIONS.length, 2);
  assert.equal(CARD_IMAGE_FITS.length, 3);
  assert.equal(CARD_RADIUS_PRESETS.length, 5);
  assert.equal(CARD_ELEVATION_PRESETS.length, 4);
  assert.equal(GRID_GAP_PRESETS.length, 3);
  assert.equal(CARD_TEXT_ALIGN_PRESETS.length, 2);
  assert.equal(CARD_MOTION_PRESETS.length, 5);
  assert.equal(BADGE_STYLE_PRESETS.length, 5);
  assert.equal(CARD_CTA_STYLE_PRESETS.length, 4);
  assert.equal(COVER_RATIO_PRESETS.length, 3);

  // Numeric clamping boundaries
  assert.equal(sanitizeCardCustomWidth(0), 0);
  assert.equal(sanitizeCardCustomWidth(-20), 0);
  assert.equal(sanitizeCardCustomWidth('not-a-number'), 0);
  assert.equal(sanitizeCardCustomWidth(100), CARD_CUSTOM_WIDTH_MIN);
  assert.equal(sanitizeCardCustomWidth(315), 315);
  assert.equal(sanitizeCardCustomWidth(900), CARD_CUSTOM_WIDTH_MAX);

  assert.equal(sanitizeCardCustomRatio(0), 0);
  assert.equal(sanitizeCardCustomRatio(-1), 0);
  assert.equal(sanitizeCardCustomRatio('bad'), 0);
  assert.equal(sanitizeCardCustomRatio(0.2), CARD_CUSTOM_RATIO_MIN);
  assert.equal(sanitizeCardCustomRatio(1.346), 1.35);
  assert.equal(sanitizeCardCustomRatio(5.0), CARD_CUSTOM_RATIO_MAX);

  // Aspect & display helpers
  assert.equal(resolveEffectiveCardAspectCss('wide', 0), '16 / 9');
  assert.equal(resolveEffectiveCardAspectCss('tall', 0), '2 / 3');
  assert.equal(resolveEffectiveCardAspectCss('square', 1.35), '1 / 1.35');
  assert.equal(resolveCardRatioDisplayLabel('wide', 0), '16:9');
  assert.equal(resolveCardRatioDisplayLabel('square', 1.35), '1 : 1.35');
  assert.equal(resolveEffectiveCardMinWidthPx('compact', 0), 215);
  assert.equal(resolveEffectiveCardMinWidthPx('showcase', 0), 420);
  assert.equal(resolveEffectiveCardMinWidthPx('standard', 310), 310);

  // Full round-trip + advanced indicator
  const defaultCfg = defaultStorefrontThemeConfig('navy');
  assert.equal(hasAdvancedCardCustomizations(defaultCfg), false);

  const customCfg = normalizeStorefrontThemeConfig({
    palette: 'atelier',
    card_ratio: 'tall',
    card_size: 'large',
    card_custom_width: 330,
    card_custom_ratio: 1.4,
    mobile_columns: '1',
    card_orientation: 'horizontal',
    card_image_fit: 'framed',
    card_radius: 'rounded',
    card_elevation: 'offset',
    grid_gap: 'airy',
    card_text_align: 'center',
    card_motion: 'playful',
    badge_style: 'stamp',
    card_cta_style: 'full',
    cover_ratio: 'tall',
  });
  assert.equal(customCfg.card_ratio, 'tall');
  assert.equal(customCfg.card_size, 'large');
  assert.equal(customCfg.card_custom_width, 330);
  assert.equal(customCfg.card_custom_ratio, 1.4);
  assert.equal(customCfg.mobile_columns, '1');
  assert.equal(customCfg.card_orientation, 'horizontal');
  assert.equal(customCfg.card_image_fit, 'framed');
  assert.equal(customCfg.card_radius, 'rounded');
  assert.equal(customCfg.card_elevation, 'offset');
  assert.equal(customCfg.grid_gap, 'airy');
  assert.equal(customCfg.card_text_align, 'center');
  assert.equal(customCfg.card_motion, 'playful');
  assert.equal(customCfg.badge_style, 'stamp');
  assert.equal(customCfg.card_cta_style, 'full');
  assert.equal(customCfg.cover_ratio, 'tall');
  assert.equal(hasAdvancedCardCustomizations(customCfg), true);

  // Each Paket C axis individually triggers hasAdvancedCardCustomizations
  assert.equal(hasAdvancedCardCustomizations(normalizeStorefrontThemeConfig({ palette: 'navy', card_motion: 'zoom' })), true);
  assert.equal(hasAdvancedCardCustomizations(normalizeStorefrontThemeConfig({ palette: 'navy', badge_style: 'ink' })), true);
  assert.equal(hasAdvancedCardCustomizations(normalizeStorefrontThemeConfig({ palette: 'navy', card_cta_style: 'hidden' })), true);
  assert.equal(hasAdvancedCardCustomizations(normalizeStorefrontThemeConfig({ palette: 'navy', cover_ratio: 'slim' })), true);

  // Adversarial injection falls back safely
  const badCfg = normalizeStorefrontThemeConfig({
    palette: 'navy',
    card_ratio: '32:9',
    card_size: 'gigantic',
    card_custom_width: 'alert(1)',
    card_custom_ratio: 'expression(1)',
    mobile_columns: '4',
    card_orientation: 'diagonal',
    card_image_fit: 'fill',
    card_radius: '999px',
    card_elevation: 'neon',
    grid_gap: 'huge',
    card_text_align: 'right',
    card_motion: 'shake',
    badge_style: 'flash',
    card_cta_style: 'blink',
    cover_ratio: '9:1',
  });
  assert.equal(badCfg.card_ratio, 'square');
  assert.equal(badCfg.card_size, 'standard');
  assert.equal(badCfg.card_custom_width, 0);
  assert.equal(badCfg.card_custom_ratio, 0);
  assert.equal(badCfg.mobile_columns, '2');
  assert.equal(badCfg.card_orientation, 'vertical');
  assert.equal(badCfg.card_image_fit, 'contain');
  assert.equal(badCfg.card_radius, 'auto');
  assert.equal(badCfg.card_elevation, 'auto');
  assert.equal(badCfg.grid_gap, 'standard');
  assert.equal(badCfg.card_text_align, 'left');
  assert.equal(badCfg.card_motion, 'auto');
  assert.equal(badCfg.badge_style, 'auto');
  assert.equal(badCfg.card_cta_style, 'auto');
  assert.equal(badCfg.cover_ratio, 'standard');
  assert.equal(hasAdvancedCardCustomizations(badCfg), false);

  // Contract check: modularStorefrontEngine.css wires all new attributes & safe min(..., 100%) clamp
  const cssPath = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'modularStorefrontEngine.css');
  const cssText = fs.readFileSync(cssPath, 'utf8');
  for (const token of [
    '[data-card-ratio="wide"]',
    '[data-card-ratio="tall"]',
    '[data-card-custom-ratio="true"]',
    '[data-card-size="compact"]',
    '[data-card-size="showcase"]',
    '[data-card-custom-width="true"]',
    'min(var(--catavor-card-min-w, 280px), 100%)',
    '[data-mobile-columns="1"]',
    '[data-card-orientation="horizontal"]',
    '[data-card-image-fit="contain"]',
    '[data-card-image-fit="framed"]',
    '[data-card-radius="rounded"]',
    '[data-card-elevation="offset"]',
    '[data-grid-gap="airy"]',
    '[data-card-align="center"]',
    '[data-card-motion="none"]',
    '[data-card-motion="lift"]',
    '[data-card-motion="zoom"]',
    '[data-card-motion="playful"]',
    '[data-badge-style="pill"]',
    '[data-badge-style="ink"]',
    '[data-badge-style="stamp"]',
    '[data-badge-style="minimal"]',
    '[data-card-cta="full"]',
    '[data-card-cta="icon"]',
    '[data-card-cta="hidden"]',
    '[data-cover-ratio="slim"]',
    '[data-cover-ratio="tall"]',
  ]) {
    assert.ok(cssText.includes(token), `modularStorefrontEngine.css missing selector/rule: ${token}`);
  }
});

test('resolveStudioPreviewGridLayout matches real Desktop & Mobile storefront columns for every vertical, horizontal, and custom-width setting', () => {
  // Exact bug scenario: Showcase (2 Kolom Desktop) + 1 Kolom Besar HP must show 2 columns on Desktop preview and 1 column on HP preview
  const showcaseOneColHp = {
    card_size: 'showcase' as const,
    card_custom_width: 0,
    card_orientation: 'vertical' as const,
    mobile_columns: '1' as const,
  };
  const desktopShowcase = resolveStudioPreviewGridLayout(showcaseOneColHp, 'desktop');
  assert.equal(desktopShowcase.columns, 2);
  assert.equal(desktopShowcase.gridTemplateColumns, 'repeat(2, minmax(0, 1fr))');
  assert.equal(desktopShowcase.sampleCount, 2);
  assert.ok(desktopShowcase.viewportLabel.includes('2 Kolom Desktop'));
  assert.ok(desktopShowcase.viewportLabel.includes('HP 1 Kolom'));

  const mobileShowcase = resolveStudioPreviewGridLayout(showcaseOneColHp, 'mobile');
  assert.equal(mobileShowcase.columns, 1);
  assert.equal(mobileShowcase.gridTemplateColumns, '1fr');
  assert.equal(mobileShowcase.columnSummaryLabel, '1 Kolom Besar');

  // All 4 Vertical Desktop presets must produce distinct, label-accurate columns (5 / 4 / 3 / 2)
  assert.equal(resolveStudioPreviewGridLayout({ card_size: 'compact', card_custom_width: 0, card_orientation: 'vertical', mobile_columns: '2' }, 'desktop').columns, 5);
  assert.equal(resolveStudioPreviewGridLayout({ card_size: 'standard', card_custom_width: 0, card_orientation: 'vertical', mobile_columns: '2' }, 'desktop').columns, 4);
  assert.equal(resolveStudioPreviewGridLayout({ card_size: 'large', card_custom_width: 0, card_orientation: 'vertical', mobile_columns: '2' }, 'desktop').columns, 3);
  assert.equal(resolveStudioPreviewGridLayout({ card_size: 'showcase', card_custom_width: 0, card_orientation: 'vertical', mobile_columns: '2' }, 'desktop').columns, 2);

  // Vertical Desktop custom width (185..440px) NEVER collapses to 1 column on Desktop
  assert.equal(resolveStudioPreviewGridLayout({ card_size: 'standard', card_custom_width: 190, card_orientation: 'vertical', mobile_columns: '2' }, 'desktop').columns, 5);
  assert.equal(resolveStudioPreviewGridLayout({ card_size: 'standard', card_custom_width: 280, card_orientation: 'vertical', mobile_columns: '2' }, 'desktop').columns, 4);
  assert.equal(resolveStudioPreviewGridLayout({ card_size: 'standard', card_custom_width: 350, card_orientation: 'vertical', mobile_columns: '2' }, 'desktop').columns, 3);
  assert.equal(resolveStudioPreviewGridLayout({ card_size: 'standard', card_custom_width: 440, card_orientation: 'vertical', mobile_columns: '1' }, 'desktop').columns, 2);

  // Mobile Vertical 2 Kolom
  const mobileTwoCol = resolveStudioPreviewGridLayout({ card_size: 'showcase', card_custom_width: 0, card_orientation: 'vertical', mobile_columns: '2' }, 'mobile');
  assert.equal(mobileTwoCol.columns, 2);
  assert.equal(mobileTwoCol.gridTemplateColumns, 'repeat(2, minmax(0, 1fr))');

  // All 4 Horizontal Desktop presets match modularStorefrontEngine.css (3 / 2 / 2 lebar / 1 penuh)
  const hCompact = resolveStudioPreviewGridLayout({ card_size: 'compact', card_custom_width: 0, card_orientation: 'horizontal', mobile_columns: '2' }, 'desktop');
  const hStandard = resolveStudioPreviewGridLayout({ card_size: 'standard', card_custom_width: 0, card_orientation: 'horizontal', mobile_columns: '2' }, 'desktop');
  const hLarge = resolveStudioPreviewGridLayout({ card_size: 'large', card_custom_width: 0, card_orientation: 'horizontal', mobile_columns: '2' }, 'desktop');
  const hShowcase = resolveStudioPreviewGridLayout({ card_size: 'showcase', card_custom_width: 0, card_orientation: 'horizontal', mobile_columns: '2' }, 'desktop');
  assert.equal(hCompact.columns, 3);
  assert.equal(hStandard.columns, 2);
  assert.equal(hLarge.columns, 2);
  assert.equal(hLarge.columnSummaryLabel, '2 Kolom Lebar');
  assert.equal(hShowcase.columns, 1);
  assert.equal(hShowcase.columnSummaryLabel, '1 Kolom Penuh');

  // Horizontal Mobile is always 1 column
  const hMobile = resolveStudioPreviewGridLayout({ card_size: 'compact', card_custom_width: 0, card_orientation: 'horizontal', mobile_columns: '2' }, 'mobile');
  assert.equal(hMobile.columns, 1);
  assert.equal(hMobile.gridTemplateColumns, '1fr');

  // Horizontal Desktop custom width transitions cleanly 3 -> 2 -> 1
  assert.equal(resolveStudioPreviewGridLayout({ card_size: 'standard', card_custom_width: 220, card_orientation: 'horizontal', mobile_columns: '2' }, 'desktop').columns, 3);
  assert.equal(resolveStudioPreviewGridLayout({ card_size: 'standard', card_custom_width: 320, card_orientation: 'horizontal', mobile_columns: '2' }, 'desktop').columns, 2);
  assert.equal(resolveStudioPreviewGridLayout({ card_size: 'standard', card_custom_width: 440, card_orientation: 'horizontal', mobile_columns: '2' }, 'desktop').columns, 1);

  // Every CARD_SIZES entry exposes a non-empty horizontalBadge alongside badge
  for (const cs of CARD_SIZES) {
    assert.ok(cs.badge.length > 0 && cs.horizontalBadge.length > 0, `CARD_SIZES[${cs.id}] missing vertical or horizontal badge`);
  }
});

test('resolveStoreLogoRadius synchronizes store logo shapes across all surface styles, card_radius overrides, and size tiers', () => {
  // Surface style defaults when card_radius is auto
  assert.equal(resolveStoreLogoRadius({ surface_style: 'elevated', card_radius: 'auto' }, 'sm'), '999px');
  assert.equal(resolveStoreLogoRadius({ surface_style: 'elevated', card_radius: 'auto' }, 'md'), '999px');
  assert.equal(resolveStoreLogoRadius({ surface_style: 'elevated', card_radius: 'auto' }, 'lg'), '999px');

  assert.equal(resolveStoreLogoRadius({ surface_style: 'sharp', card_radius: 'auto' }, 'sm'), '3px');
  assert.equal(resolveStoreLogoRadius({ surface_style: 'sharp', card_radius: 'auto' }, 'md'), '4px');

  assert.equal(resolveStoreLogoRadius({ surface_style: 'risograph', card_radius: 'auto' }, 'sm'), '4px');
  assert.equal(resolveStoreLogoRadius({ surface_style: 'risograph', card_radius: 'auto' }, 'md'), '6px');

  assert.equal(resolveStoreLogoRadius({ surface_style: 'sketch', card_radius: 'auto' }, 'sm'), '56% 44% 52% 48% / 48% 54% 46% 52%');
  assert.equal(resolveStoreLogoRadius({ surface_style: 'sketch', card_radius: 'auto' }, 'md'), '56% 44% 52% 48% / 48% 54% 46% 52%');

  assert.equal(resolveStoreLogoRadius({ surface_style: 'crayon', card_radius: 'auto' }, 'sm'), '13px 9px 14px 10px / 10px 14px 9px 13px');
  assert.equal(resolveStoreLogoRadius({ surface_style: 'crayon', card_radius: 'auto' }, 'md'), '20px 14px 22px 16px / 16px 22px 14px 20px');

  assert.equal(resolveStoreLogoRadius({ surface_style: 'notebook-tab', card_radius: 'auto' }, 'sm'), '8px 8px 3px 3px');
  assert.equal(resolveStoreLogoRadius({ surface_style: 'notebook-tab', card_radius: 'auto' }, 'md'), '10px 10px 4px 4px');

  assert.equal(resolveStoreLogoRadius({ surface_style: 'hairline', card_radius: 'auto' }, 'sm'), '8px');
  assert.equal(resolveStoreLogoRadius({ surface_style: 'hairline', card_radius: 'auto' }, 'md'), '12px');

  assert.equal(resolveStoreLogoRadius({ surface_style: 'default', card_radius: 'auto' }, 'sm'), '9px');
  assert.equal(resolveStoreLogoRadius({ surface_style: 'default', card_radius: 'auto' }, 'md'), '12px');
  assert.equal(resolveStoreLogoRadius({ surface_style: 'default', card_radius: 'auto' }, 'lg'), '14px');
  assert.equal(resolveStoreLogoRadius({ surface_style: 'glass', card_radius: 'auto' }, 'md'), '12px');

  // Explicit card_radius overrides beat surface_style across all tiers
  assert.equal(resolveStoreLogoRadius({ surface_style: 'elevated', card_radius: 'sharp' }, 'sm'), '3px');
  assert.equal(resolveStoreLogoRadius({ surface_style: 'elevated', card_radius: 'sharp' }, 'md'), '4px');

  assert.equal(resolveStoreLogoRadius({ surface_style: 'sharp', card_radius: 'rounded' }, 'sm'), '999px');
  assert.equal(resolveStoreLogoRadius({ surface_style: 'default', card_radius: 'rounded' }, 'md'), '999px');
  assert.equal(resolveStoreLogoRadius({ surface_style: 'default', card_radius: 'rounded' }, 'lg'), '999px');

  assert.equal(resolveStoreLogoRadius({ surface_style: 'elevated', card_radius: 'soft' }, 'sm'), '8px');
  assert.equal(resolveStoreLogoRadius({ surface_style: 'elevated', card_radius: 'soft' }, 'md'), '10px');
  assert.equal(resolveStoreLogoRadius({ surface_style: 'elevated', card_radius: 'soft' }, 'lg'), '12px');

  assert.equal(resolveStoreLogoRadius({ surface_style: 'sharp', card_radius: 'organic' }, 'sm'), '13px 8px 14px 9px / 9px 14px 8px 13px');
  assert.equal(resolveStoreLogoRadius({ surface_style: 'sharp', card_radius: 'organic' }, 'md'), '20px 13px 22px 14px / 14px 22px 13px 20px');
});

test('detail_surface presets normalize cleanly and sync data-detail-surface attribute to documentElement and body', () => {
  assert.deepEqual(
    DETAIL_SURFACE_PRESETS.map((p) => p.id),
    ['auto', 'card', 'transparent'],
  );

  // Default & valid values
  assert.equal(defaultStorefrontThemeConfig('atelier').detail_surface, 'auto');
  assert.equal(normalizeStorefrontThemeConfig({ palette: 'atelier' }).detail_surface, 'auto');
  assert.equal(normalizeStorefrontThemeConfig({ palette: 'atelier', detail_surface: 'card' }).detail_surface, 'card');
  assert.equal(normalizeStorefrontThemeConfig({ palette: 'atelier', detail_surface: 'transparent' }).detail_surface, 'transparent');
  assert.equal(normalizeStorefrontThemeConfig({ palette: 'atelier', detail_surface: 'invalid-mode' }).detail_surface, 'auto');

  // DOM attribute sync & cleanup
  const makeFakeEl = () => {
    const attrs = new Map<string, string>();
    const styles = new Map<string, string>();
    return {
      attrs,
      setAttribute: (k: string, v: string) => attrs.set(k, v),
      getAttribute: (k: string) => attrs.get(k) ?? null,
      removeAttribute: (k: string) => attrs.delete(k),
      style: {
        setProperty: (k: string, v: string) => styles.set(k, v),
        removeProperty: (k: string) => styles.delete(k),
      },
    };
  };

  const prevDoc = (globalThis as any).document;
  const fakeHtml = makeFakeEl();
  const fakeBody = makeFakeEl();
  (globalThis as any).document = {
    documentElement: fakeHtml,
    body: fakeBody,
    head: { appendChild: () => {} },
    getElementById: () => ({ id: 'existing-font-link' }),
  };
  try {
    applyStorefrontModularThemeToDocument({ palette: 'atelier', canvas_bg: 'grid', detail_surface: 'card' });
    assert.equal(fakeHtml.getAttribute('data-detail-surface'), 'card');
    assert.equal(fakeBody.getAttribute('data-detail-surface'), 'card');

    applyStorefrontModularThemeToDocument({ palette: 'atelier', canvas_bg: 'grid', detail_surface: 'transparent' });
    assert.equal(fakeHtml.getAttribute('data-detail-surface'), 'transparent');
    assert.equal(fakeBody.getAttribute('data-detail-surface'), 'transparent');

    clearStorefrontModularThemeFromDocument();
    assert.equal(fakeHtml.getAttribute('data-detail-surface'), null);
    assert.equal(fakeBody.getAttribute('data-detail-surface'), null);
  } finally {
    (globalThis as any).document = prevDoc;
  }
});

test('normalizeHexColorInput normalizes 3-char and 6-char hex values with or without #', async () => {
  const { normalizeHexColorInput } = await import('./storefrontThemeStudio.ts');
  assert.equal(normalizeHexColorInput('#0EA5E9'), '#0ea5e9');
  assert.equal(normalizeHexColorInput('0ea5e9'), '#0ea5e9');
  assert.equal(normalizeHexColorInput('#f3a'), '#ff33aa');
  assert.equal(normalizeHexColorInput(' f3a '), '#ff33aa');
  assert.equal(normalizeHexColorInput('#12'), null);
  assert.equal(normalizeHexColorInput('not-hex'), null);
});
