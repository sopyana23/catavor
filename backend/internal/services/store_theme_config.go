package services

import (
	"encoding/json"
	"regexp"
	"strings"

	"gorm.io/datatypes"
)

// StoreThemeConfig defines the 4-axis Canva-style modular theme configuration
// for public storefronts only. Never applies to Merchant Admin (admin-light/admin-dark).
type StoreThemeConfig struct {
	TemplateID      string `json:"template_id,omitempty"`
	Palette         string `json:"palette"`
	AccentColor     string `json:"accent_color,omitempty"`
	FontPairing     string `json:"font_pairing"`
	SurfaceStyle    string `json:"surface_style"`
	HeroLayout      string `json:"hero_layout"`
	CardRatio       string `json:"card_ratio"`
	CardDensity     string `json:"card_density"`
	AboutLayout     string `json:"about_layout,omitempty"`
	CanvasBg        string `json:"canvas_bg,omitempty"`
	CanvasIntensity string `json:"canvas_intensity,omitempty"`
	AccentOrnament  string `json:"accent_ornament,omitempty"`
}

var (
	strictHexColorRe = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)
	templateIDRe     = regexp.MustCompile(`^[a-z0-9-]{1,40}$`)
)

// SanitizePublicStoreThemeToken strictly allowlists public storefront palette tokens,
// seamlessly migrates retired legacy tokens to their curated equivalents, and prevents
// admin-only tokens (admin-light/admin-dark) or arbitrary strings from entering public HTML/CSS.
func SanitizePublicStoreThemeToken(raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "navy", "atelier", "sage", "pastel", "nordic", "velvet", "obsidian", "crayon", "sketchbook", "chalkboard", "monochrome", "sunny", "blueprint", "noir-ink", "kraft", "risograph", "sepia":
		return strings.ToLower(strings.TrimSpace(raw))
	case "cream":
		return "atelier"
	case "ocean", "emerald":
		return "nordic"
	case "cyberpunk":
		return "velvet"
	case "dark":
		return "obsidian"
	default:
		return "navy"
	}
}

func sanitizeFontPairing(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "modern", "editorial", "swiss", "artisanal", "studio", "classic", "playful", "sketch":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		return fallback
	}
}

func sanitizeSurfaceStyle(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "default", "hairline", "elevated", "sharp", "glass", "crayon", "sketch", "risograph", "notebook-tab":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		return fallback
	}
}

func sanitizeHeroLayout(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "split", "centered", "compact":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		return fallback
	}
}

func sanitizeCardRatio(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "square", "portrait", "landscape":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		return fallback
	}
}

func sanitizeCardDensity(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "clean", "standard", "detailed":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		return fallback
	}
}

func sanitizeAboutLayout(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "bento", "editorial", "showcase", "compact":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		return fallback
	}
}

func sanitizeCanvasBg(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "solid", "ambient", "grain", "dots", "grid", "organic", "crayon-strokes", "doodle", "notebook":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		return fallback
	}
}

func sanitizeCanvasIntensity(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "subtle", "balanced", "bold":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		if fallback != "" {
			return fallback
		}
		return "balanced"
	}
}

func sanitizeAccentOrnament(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "auto", "none", "crayon-ribbon", "sketch-wave", "riso-stripe", "notebook-tabs":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		if fallback != "" {
			return fallback
		}
		return "auto"
	}
}

func sanitizeAccentHex(raw string) string {
	clean := strings.TrimSpace(raw)
	if clean == "" {
		return ""
	}
	if strictHexColorRe.MatchString(clean) {
		return strings.ToLower(clean)
	}
	return ""
}

func sanitizeTemplateID(raw string) string {
	clean := strings.ToLower(strings.TrimSpace(raw))
	if templateIDRe.MatchString(clean) {
		return clean
	}
	return ""
}

// DefaultStoreThemeConfig returns backward-compatible modular defaults for a legacy store_theme value.
func DefaultStoreThemeConfig(palette string) StoreThemeConfig {
	cfg := defaultStoreThemeConfigBase(palette)
	if cfg.CanvasIntensity == "" {
		cfg.CanvasIntensity = "balanced"
	}
	if cfg.AccentOrnament == "" {
		cfg.AccentOrnament = "auto"
	}
	return cfg
}

func defaultStoreThemeConfigBase(palette string) StoreThemeConfig {
	p := SanitizePublicStoreThemeToken(palette)
	if p == "atelier" || p == "velvet" {
		return StoreThemeConfig{
			TemplateID:   map[string]string{"atelier": "atelier-ivory", "velvet": "oxblood-velvet"}[p],
			Palette:      p,
			AccentColor:  "",
			FontPairing:  "editorial",
			SurfaceStyle: "hairline",
			HeroLayout:   "split",
			CardRatio:    "square",
			CardDensity:  "standard",
			AboutLayout:  "editorial",
			CanvasBg:     "ambient",
		}
	}
	if p == "crayon" {
		return StoreThemeConfig{
			TemplateID:   "crayon-playhouse",
			Palette:      p,
			AccentColor:  "",
			FontPairing:  "playful",
			SurfaceStyle: "crayon",
			HeroLayout:   "centered",
			CardRatio:    "square",
			CardDensity:  "standard",
			AboutLayout:  "showcase",
			CanvasBg:     "crayon-strokes",
		}
	}
	if p == "sketchbook" || p == "chalkboard" {
		return StoreThemeConfig{
			TemplateID:   map[string]string{"sketchbook": "sketch-wireframe", "chalkboard": "chalkboard-doodle"}[p],
			Palette:      p,
			AccentColor:  "",
			FontPairing:  "sketch",
			SurfaceStyle: "sketch",
			HeroLayout:   map[string]string{"sketchbook": "split", "chalkboard": "centered"}[p],
			CardRatio:    map[string]string{"sketchbook": "portrait", "chalkboard": "square"}[p],
			CardDensity:  "standard",
			AboutLayout:  map[string]string{"sketchbook": "bento", "chalkboard": "editorial"}[p],
			CanvasBg:     "doodle",
		}
	}
	if p == "monochrome" {
		return StoreThemeConfig{
			TemplateID:   "ink-monochrome-sketch",
			Palette:      p,
			AccentColor:  "",
			FontPairing:  "sketch",
			SurfaceStyle: "sketch",
			HeroLayout:   "centered",
			CardRatio:    "square",
			CardDensity:  "standard",
			AboutLayout:  "editorial",
			CanvasBg:     "doodle",
		}
	}
	if p == "noir-ink" {
		return StoreThemeConfig{
			TemplateID:   "noir-monochrome-zine",
			Palette:      p,
			AccentColor:  "",
			FontPairing:  "sketch",
			SurfaceStyle: "sketch",
			HeroLayout:   "split",
			CardRatio:    "portrait",
			CardDensity:  "clean",
			AboutLayout:  "showcase",
			CanvasBg:     "doodle",
		}
	}
	if p == "blueprint" {
		return StoreThemeConfig{
			TemplateID:   "cyanotype-blueprint",
			Palette:      p,
			AccentColor:  "",
			FontPairing:  "studio",
			SurfaceStyle: "sketch",
			HeroLayout:   "split",
			CardRatio:    "landscape",
			CardDensity:  "detailed",
			AboutLayout:  "bento",
			CanvasBg:     "notebook",
		}
	}
	if p == "sunny" {
		return StoreThemeConfig{
			TemplateID:   "butter-crayon-studio",
			Palette:      p,
			AccentColor:  "",
			FontPairing:  "playful",
			SurfaceStyle: "crayon",
			HeroLayout:   "split",
			CardRatio:    "portrait",
			CardDensity:  "standard",
			AboutLayout:  "bento",
			CanvasBg:     "crayon-strokes",
		}
	}
	if p == "kraft" {
		return StoreThemeConfig{
			TemplateID:   "kraft-archive-parcel",
			Palette:      p,
			AccentColor:  "",
			FontPairing:  "sketch",
			SurfaceStyle: "notebook-tab",
			HeroLayout:   "split",
			CardRatio:    "square",
			CardDensity:  "standard",
			AboutLayout:  "bento",
			CanvasBg:     "grain",
		}
	}
	if p == "risograph" {
		return StoreThemeConfig{
			TemplateID:   "risograph-pink-blue",
			Palette:      p,
			AccentColor:  "#a81054",
			FontPairing:  "studio",
			SurfaceStyle: "risograph",
			HeroLayout:   "centered",
			CardRatio:    "portrait",
			CardDensity:  "standard",
			AboutLayout:  "editorial",
			CanvasBg:     "dots",
		}
	}
	if p == "sepia" {
		return StoreThemeConfig{
			TemplateID:   "sepia-darkroom-archive",
			Palette:      p,
			AccentColor:  "",
			FontPairing:  "editorial",
			SurfaceStyle: "risograph",
			HeroLayout:   "split",
			CardRatio:    "portrait",
			CardDensity:  "clean",
			AboutLayout:  "editorial",
			CanvasBg:     "grain",
		}
	}
	return StoreThemeConfig{
		TemplateID:   "",
		Palette:      p,
		AccentColor:  "",
		FontPairing:  "modern",
		SurfaceStyle: "default",
		HeroLayout:   "split",
		CardRatio:    "square",
		CardDensity:  "standard",
		AboutLayout:  "bento",
		CanvasBg:     "solid",
	}
}

// SanitizeStoreThemeConfig normalizes a candidate StoreThemeConfig with safe allowlist fallbacks.
func SanitizeStoreThemeConfig(candidate StoreThemeConfig, fallbackPalette string) StoreThemeConfig {
	palette := fallbackPalette
	if strings.TrimSpace(candidate.Palette) != "" {
		palette = candidate.Palette
	}
	defaults := DefaultStoreThemeConfig(palette)

	return StoreThemeConfig{
		TemplateID:      sanitizeTemplateID(candidate.TemplateID),
		Palette:         defaults.Palette,
		AccentColor:     sanitizeAccentHex(candidate.AccentColor),
		FontPairing:     sanitizeFontPairing(candidate.FontPairing, defaults.FontPairing),
		SurfaceStyle:    sanitizeSurfaceStyle(candidate.SurfaceStyle, defaults.SurfaceStyle),
		HeroLayout:      sanitizeHeroLayout(candidate.HeroLayout, defaults.HeroLayout),
		CardRatio:       sanitizeCardRatio(candidate.CardRatio, defaults.CardRatio),
		CardDensity:     sanitizeCardDensity(candidate.CardDensity, defaults.CardDensity),
		AboutLayout:     sanitizeAboutLayout(candidate.AboutLayout, defaults.AboutLayout),
		CanvasBg:        sanitizeCanvasBg(candidate.CanvasBg, defaults.CanvasBg),
		CanvasIntensity: sanitizeCanvasIntensity(candidate.CanvasIntensity, defaults.CanvasIntensity),
		AccentOrnament:  sanitizeAccentOrnament(candidate.AccentOrnament, defaults.AccentOrnament),
	}
}

// SanitizeStoreThemeConfigFromAny parses an incoming API JSON map/string into a strictly sanitized StoreThemeConfig.
func SanitizeStoreThemeConfigFromAny(raw any, fallbackPalette string) (StoreThemeConfig, datatypes.JSON, bool) {
	if raw == nil {
		return StoreThemeConfig{}, nil, false
	}
	var rawBytes []byte
	switch v := raw.(type) {
	case string:
		trimmed := strings.TrimSpace(v)
		if trimmed == "" || trimmed == "null" {
			return StoreThemeConfig{}, nil, false
		}
		rawBytes = []byte(trimmed)
	case []byte:
		trimmed := strings.TrimSpace(string(v))
		if trimmed == "" || trimmed == "null" {
			return StoreThemeConfig{}, nil, false
		}
		rawBytes = []byte(trimmed)
	default:
		b, err := json.Marshal(v)
		if err != nil {
			return StoreThemeConfig{}, nil, false
		}
		rawBytes = b
	}

	var parsed StoreThemeConfig
	if err := json.Unmarshal(rawBytes, &parsed); err != nil {
		return StoreThemeConfig{}, nil, false
	}

	clean := SanitizeStoreThemeConfig(parsed, fallbackPalette)
	encoded, err := json.Marshal(clean)
	if err != nil {
		return StoreThemeConfig{}, nil, false
	}
	return clean, datatypes.JSON(encoded), true
}

// ResolveStoreThemeConfig resolves the active modular theme config for a Store record,
// seamlessly falling back to backward-compatible defaults when theme_config is null/empty.
func ResolveStoreThemeConfig(storeTheme string, rawJSON datatypes.JSON) StoreThemeConfig {
	if len(rawJSON) > 0 {
		if clean, _, ok := SanitizeStoreThemeConfigFromAny([]byte(rawJSON), storeTheme); ok {
			return clean
		}
	}
	return DefaultStoreThemeConfig(storeTheme)
}

// MarshalCompactStoreThemeConfig encodes a resolved StoreThemeConfig as compact JSON for SSR meta tags.
func MarshalCompactStoreThemeConfig(cfg StoreThemeConfig) string {
	b, err := json.Marshal(cfg)
	if err != nil {
		return ""
	}
	return string(b)
}
