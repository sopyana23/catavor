package services

import (
	"testing"

	"gorm.io/datatypes"
)

func TestSanitizeStoreThemeConfig_AllowlistAndXSSResistance(t *testing.T) {
	raw := map[string]any{
		"template_id":   `editorial-ivory"><script>alert(1)</script>`,
		"palette":       "admin-dark",
		"accent_color":  "red; background:url(javascript:alert(1))",
		"font_pairing":  "comic-sans",
		"surface_style": "neon-slop",
		"hero_layout":   "floating",
		"card_ratio":    "99:1",
		"card_density":  "ultra",
		"about_layout":     "iframe-hack",
		"canvas_bg":        "url(javascript:alert(1))",
		"canvas_intensity": "9999%;</script>",
		"accent_ornament":  "javascript:alert(1)",
	}

	cfg, encoded, ok := SanitizeStoreThemeConfigFromAny(raw, "atelier")
	if !ok {
		t.Fatalf("expected sanitization to succeed with safe defaults")
	}
	if cfg.Palette != "navy" {
		t.Fatalf("admin-dark palette must fall back to navy, got %q", cfg.Palette)
	}
	if cfg.TemplateID != "" {
		t.Fatalf("XSS template_id must be stripped, got %q", cfg.TemplateID)
	}
	if cfg.AccentColor != "" {
		t.Fatalf("invalid CSS injection accent_color must be stripped, got %q", cfg.AccentColor)
	}
	if cfg.FontPairing != "modern" || cfg.SurfaceStyle != "default" || cfg.HeroLayout != "split" || cfg.CardRatio != "square" || cfg.CardDensity != "standard" || cfg.AboutLayout != "bento" || cfg.CanvasBg != "solid" || cfg.CanvasIntensity != "balanced" || cfg.AccentOrnament != "auto" {
		t.Fatalf("unexpected fallback values: %+v", cfg)
	}
	if len(encoded) == 0 {
		t.Fatalf("expected non-empty marshaled JSON")
	}
}

func TestSanitizeStoreThemeConfig_ValidCanvaMixAndMatch(t *testing.T) {
	raw := map[string]any{
		"template_id":   "swiss-minimal",
		"palette":       "VELVET",
		"accent_color":  " #C9A27E ",
		"font_pairing":  "artisanal",
		"surface_style": "sharp",
		"hero_layout":   "centered",
		"card_ratio":    "portrait",
		"card_density":  "clean",
		"about_layout":     "SHOWCASE",
		"canvas_bg":        "ORGANIC",
		"canvas_intensity": " BOLD ",
		"accent_ornament":  " RISO-STRIPE ",
	}

	cfg, _, ok := SanitizeStoreThemeConfigFromAny(raw, "navy")
	if !ok {
		t.Fatalf("expected valid config to sanitize cleanly")
	}
	if cfg.TemplateID != "swiss-minimal" || cfg.Palette != "velvet" || cfg.AccentColor != "#c9a27e" {
		t.Fatalf("unexpected core tokens: %+v", cfg)
	}
	if cfg.FontPairing != "artisanal" || cfg.SurfaceStyle != "sharp" || cfg.HeroLayout != "centered" || cfg.CardRatio != "portrait" || cfg.CardDensity != "clean" || cfg.AboutLayout != "showcase" || cfg.CanvasBg != "organic" || cfg.CanvasIntensity != "bold" || cfg.AccentOrnament != "riso-stripe" {
		t.Fatalf("unexpected modular axes: %+v", cfg)
	}
}

func TestResolveStoreThemeConfig_LegacyBackwardCompat(t *testing.T) {
	atelier := ResolveStoreThemeConfig("atelier", nil)
	if atelier.Palette != "atelier" || atelier.FontPairing != "editorial" || atelier.SurfaceStyle != "hairline" || atelier.AboutLayout != "editorial" || atelier.CanvasBg != "ambient" {
		t.Fatalf("legacy atelier store must default to editorial + hairline + editorial about + ambient canvas, got %+v", atelier)
	}

	sage := ResolveStoreThemeConfig("sage", datatypes.JSON([]byte("")))
	if sage.Palette != "sage" || sage.FontPairing != "modern" || sage.SurfaceStyle != "default" || sage.AboutLayout != "bento" || sage.CanvasBg != "solid" {
		t.Fatalf("legacy sage store must default to modern + default + bento about + solid canvas, got %+v", sage)
	}

	migrations := map[string]string{
		"obsidian":   "obsidian",
		"crayon":     "crayon",
		"sketchbook": "sketchbook",
		"chalkboard": "chalkboard",
		"monochrome": "monochrome",
		"sunny":      "sunny",
		"blueprint":  "blueprint",
		"noir-ink":   "noir-ink",
		"kraft":      "kraft",
		"risograph":  "risograph",
		"sepia":      "sepia",
		"cream":      "atelier",
		"ocean":      "nordic",
		"emerald":    "nordic",
		"cyberpunk":  "velvet",
		"dark":       "obsidian",
	}
	for raw, want := range migrations {
		if got := SanitizePublicStoreThemeToken(raw); got != want {
			t.Fatalf("SanitizePublicStoreThemeToken(%q) = %q, want %q", raw, got, want)
		}
	}

	crayon := ResolveStoreThemeConfig("crayon", nil)
	if crayon.Palette != "crayon" || crayon.FontPairing != "playful" || crayon.SurfaceStyle != "crayon" || crayon.CanvasBg != "crayon-strokes" {
		t.Fatalf("crayon default config mismatch: %+v", crayon)
	}
	sketch := ResolveStoreThemeConfig("sketchbook", nil)
	if sketch.Palette != "sketchbook" || sketch.FontPairing != "sketch" || sketch.SurfaceStyle != "sketch" || sketch.CanvasBg != "doodle" {
		t.Fatalf("sketchbook default config mismatch: %+v", sketch)
	}
	chalk := ResolveStoreThemeConfig("chalkboard", nil)
	if chalk.Palette != "chalkboard" || chalk.FontPairing != "sketch" || chalk.SurfaceStyle != "sketch" || chalk.CanvasBg != "doodle" {
		t.Fatalf("chalkboard default config mismatch: %+v", chalk)
	}
	mono := ResolveStoreThemeConfig("monochrome", nil)
	if mono.Palette != "monochrome" || mono.TemplateID != "ink-monochrome-sketch" || mono.FontPairing != "sketch" || mono.SurfaceStyle != "sketch" || mono.CanvasBg != "doodle" {
		t.Fatalf("monochrome default config mismatch: %+v", mono)
	}
	noir := ResolveStoreThemeConfig("noir-ink", nil)
	if noir.Palette != "noir-ink" || noir.TemplateID != "noir-monochrome-zine" || noir.FontPairing != "sketch" || noir.SurfaceStyle != "sketch" || noir.CanvasBg != "doodle" {
		t.Fatalf("noir-ink default config mismatch: %+v", noir)
	}
	bp := ResolveStoreThemeConfig("blueprint", nil)
	if bp.Palette != "blueprint" || bp.TemplateID != "cyanotype-blueprint" || bp.FontPairing != "studio" || bp.SurfaceStyle != "sketch" || bp.CanvasBg != "notebook" {
		t.Fatalf("blueprint default config mismatch: %+v", bp)
	}
	sunny := ResolveStoreThemeConfig("sunny", nil)
	if sunny.Palette != "sunny" || sunny.TemplateID != "butter-crayon-studio" || sunny.FontPairing != "playful" || sunny.SurfaceStyle != "crayon" || sunny.CanvasBg != "crayon-strokes" {
		t.Fatalf("sunny default config mismatch: %+v", sunny)
	}
	kraft := ResolveStoreThemeConfig("kraft", nil)
	if kraft.Palette != "kraft" || kraft.TemplateID != "kraft-archive-parcel" || kraft.SurfaceStyle != "notebook-tab" || kraft.CanvasBg != "grain" {
		t.Fatalf("kraft default config mismatch: %+v", kraft)
	}
	risoPal := ResolveStoreThemeConfig("risograph", nil)
	if risoPal.Palette != "risograph" || risoPal.TemplateID != "risograph-pink-blue" || risoPal.SurfaceStyle != "risograph" || risoPal.AccentColor != "#a81054" {
		t.Fatalf("risograph palette default config mismatch: %+v", risoPal)
	}
	sepia := ResolveStoreThemeConfig("sepia", nil)
	if sepia.Palette != "sepia" || sepia.TemplateID != "sepia-darkroom-archive" || sepia.FontPairing != "editorial" || sepia.SurfaceStyle != "risograph" {
		t.Fatalf("sepia default config mismatch: %+v", sepia)
	}

	// Mix-and-match pieces from artistic themes onto any other palette must sanitize cleanly
	mixed, _, ok := SanitizeStoreThemeConfigFromAny(map[string]any{
		"palette":       "navy",
		"font_pairing":  "playful",
		"surface_style": "sketch",
		"canvas_bg":     "notebook",
	}, "navy")
	if !ok || mixed.Palette != "navy" || mixed.FontPairing != "playful" || mixed.SurfaceStyle != "sketch" || mixed.CanvasBg != "notebook" {
		t.Fatalf("artistic mix-and-match sanitization failed: %+v", mixed)
	}

	// New modular stamp/risograph and notebook-tab surfaces sanitize cleanly on any palette
	riso, _, ok := SanitizeStoreThemeConfigFromAny(map[string]any{
		"palette":       "monochrome",
		"accent_color":  "#9f152a",
		"font_pairing":  "studio",
		"surface_style": "risograph",
		"canvas_bg":     "grain",
	}, "navy")
	if !ok || riso.Palette != "monochrome" || riso.SurfaceStyle != "risograph" || riso.AccentColor != "#9f152a" {
		t.Fatalf("risograph sanitization failed: %+v", riso)
	}
	nbTab, _, ok := SanitizeStoreThemeConfigFromAny(map[string]any{
		"palette":       "sketchbook",
		"accent_color":  "#0f6069",
		"font_pairing":  "sketch",
		"surface_style": "notebook-tab",
		"canvas_bg":     "notebook",
	}, "navy")
	if !ok || nbTab.Palette != "sketchbook" || nbTab.SurfaceStyle != "notebook-tab" || nbTab.AccentColor != "#0f6069" || nbTab.CanvasIntensity != "balanced" || nbTab.AccentOrnament != "auto" {
		t.Fatalf("notebook-tab sanitization failed: %+v", nbTab)
	}

	// Verify all canvas_intensity and accent_ornament allowlist tokens
	for _, intensity := range []string{"subtle", "balanced", "bold"} {
		for _, orn := range []string{"auto", "none", "crayon-ribbon", "sketch-wave", "riso-stripe", "notebook-tabs"} {
			got, _, valid := SanitizeStoreThemeConfigFromAny(map[string]any{
				"palette":          "kraft",
				"canvas_bg":        "grain",
				"canvas_intensity": intensity,
				"accent_ornament":  orn,
			}, "navy")
			if !valid || got.CanvasIntensity != intensity || got.AccentOrnament != orn {
				t.Fatalf("intensity/ornament combo failed (%s/%s): %+v", intensity, orn, got)
			}
		}
	}
}

func TestSanitizeStoreThemeConfig_CardDimensionsAndCreativeAxes(t *testing.T) {
	// 1. Valid Paket B configuration with precision sliders and all 5 decoupled card craft axes
	raw := map[string]any{
		"palette":           "atelier",
		"card_ratio":        "TALL",
		"card_size":         "LARGE",
		"card_custom_width": 315,
		"card_custom_ratio": 1.346,
		"mobile_columns":    "1",
		"card_orientation":  "HORIZONTAL",
		"card_image_fit":    "FRAMED",
		"card_radius":       "ROUNDED",
		"card_elevation":    "OFFSET",
		"grid_gap":          "AIRY",
		"card_text_align":   "CENTER",
		"card_motion":       "PLAYFUL",
		"badge_style":       "STAMP",
		"card_cta_style":    "FULL",
		"cover_ratio":       "TALL",
	}
	cfg, encoded, ok := SanitizeStoreThemeConfigFromAny(raw, "navy")
	if !ok {
		t.Fatalf("expected valid Paket B+C config to pass sanitization")
	}
	if cfg.CardRatio != "tall" || cfg.CardSize != "large" || cfg.CardCustomWidth != 315 || cfg.CardCustomRatio != 1.35 {
		t.Fatalf("unexpected card dimensions: %+v", cfg)
	}
	if cfg.MobileColumns != "1" || cfg.CardOrientation != "horizontal" || cfg.CardImageFit != "framed" || cfg.CardRadius != "rounded" || cfg.CardElevation != "offset" || cfg.GridGap != "airy" || cfg.CardTextAlign != "center" || cfg.CardMotion != "playful" || cfg.BadgeStyle != "stamp" || cfg.CardCTAStyle != "full" || cfg.CoverRatio != "tall" {
		t.Fatalf("unexpected card creative axes: %+v", cfg)
	}
	roundTrip := ResolveStoreThemeConfig("navy", encoded)
	if roundTrip != cfg {
		t.Fatalf("round-trip mismatch: got %+v, want %+v", roundTrip, cfg)
	}

	// 2. Clamp extreme numeric inputs & tolerate adversarial non-numeric types without failing the config
	clampedHigh, _, ok := SanitizeStoreThemeConfigFromAny(map[string]any{
		"palette":           "navy",
		"card_ratio":        "wide",
		"card_custom_width": 9999,
		"card_custom_ratio": 9.99,
		"mobile_columns":    1,
	}, "navy")
	if !ok || clampedHigh.CardRatio != "wide" || clampedHigh.CardCustomWidth != CardCustomWidthMax || clampedHigh.CardCustomRatio != CardCustomRatioMax || clampedHigh.MobileColumns != "1" {
		t.Fatalf("high clamp failed: %+v", clampedHigh)
	}

	clampedLow, _, ok := SanitizeStoreThemeConfigFromAny(map[string]any{
		"palette":           "navy",
		"card_custom_width": 50,
		"card_custom_ratio": 0.12,
	}, "navy")
	if !ok || clampedLow.CardCustomWidth != CardCustomWidthMin || clampedLow.CardCustomRatio != CardCustomRatioMin {
		t.Fatalf("low clamp failed: %+v", clampedLow)
	}

	adversarial, _, ok := SanitizeStoreThemeConfigFromAny(map[string]any{
		"palette":           "navy",
		"card_size":         `huge"><script>`,
		"card_custom_width": "javascript:alert(1)",
		"card_custom_ratio": "expression(alert(1))",
		"mobile_columns":    "99",
		"card_orientation":  "diagonal",
		"card_image_fit":    "stretch",
		"card_radius":       "999px",
		"card_elevation":    "neon-glow",
		"grid_gap":          "100rem",
		"card_text_align":   "justify",
		"card_motion":       "spin360",
		"badge_style":       "blink",
		"card_cta_style":    "marquee",
		"cover_ratio":       "99:1",
	}, "navy")
	if !ok {
		t.Fatalf("adversarial card fields must safely fall back to defaults")
	}
	if adversarial.CardSize != "standard" || adversarial.CardCustomWidth != 0 || adversarial.CardCustomRatio != 0 || adversarial.MobileColumns != "2" || adversarial.CardOrientation != "vertical" || adversarial.CardImageFit != "cover" || adversarial.CardRadius != "auto" || adversarial.CardElevation != "auto" || adversarial.GridGap != "standard" || adversarial.CardTextAlign != "left" || adversarial.CardMotion != "auto" || adversarial.BadgeStyle != "auto" || adversarial.CardCTAStyle != "auto" || adversarial.CoverRatio != "standard" {
		t.Fatalf("adversarial card fallback mismatch: %+v", adversarial)
	}
}

func TestSanitizeStoreThemeConfig_DetailSurfaceAllowlist(t *testing.T) {
	// Default value must be "auto"
	def := DefaultStoreThemeConfig("atelier")
	if def.DetailSurface != "auto" {
		t.Fatalf("expected default DetailSurface 'auto', got %q", def.DetailSurface)
	}

	// Valid options round-trip cleanly (case-insensitive & trimmed)
	cases := map[string]string{
		"auto":          "auto",
		" AUTO ":        "auto",
		"card":          "card",
		" CARD ":        "card",
		"transparent":   "transparent",
		" Transparent ": "transparent",
	}
	for rawVal, want := range cases {
		cfg, encoded, ok := SanitizeStoreThemeConfigFromAny(map[string]any{
			"palette":        "atelier",
			"canvas_bg":      "grid",
			"detail_surface": rawVal,
		}, "navy")
		if !ok {
			t.Fatalf("expected valid detail_surface %q to sanitize cleanly", rawVal)
		}
		if cfg.DetailSurface != want {
			t.Fatalf("detail_surface %q -> got %q, want %q", rawVal, cfg.DetailSurface, want)
		}
		rt := ResolveStoreThemeConfig("navy", encoded)
		if rt.DetailSurface != want {
			t.Fatalf("detail_surface round-trip %q -> got %q, want %q", rawVal, rt.DetailSurface, want)
		}
	}

	// Adversarial/unknown values safely fall back to "auto"
	for _, bad := range []any{`glass"><script>alert(1)</script>`, "floating", "", 123, true} {
		cfg, _, ok := SanitizeStoreThemeConfigFromAny(map[string]any{
			"palette":        "navy",
			"detail_surface": bad,
		}, "navy")
		if !ok {
			t.Fatalf("expected adversarial detail_surface %#v to fall back cleanly", bad)
		}
		if cfg.DetailSurface != "auto" {
			t.Fatalf("adversarial detail_surface %#v -> got %q, want 'auto'", bad, cfg.DetailSurface)
		}
	}
}
