package services

import (
	"encoding/json"
	"math"
	"regexp"
	"strings"

	"gorm.io/datatypes"
)

const (
	CardCustomWidthMin = 185
	CardCustomWidthMax = 440
	CardCustomRatioMin = 0.55
	CardCustomRatioMax = 1.65
)

// StoreThemeConfig defines the Canva-style modular theme configuration
// for public storefronts only. Never applies to Merchant Admin (admin-light/admin-dark).
type StoreThemeConfig struct {
	TemplateID      string  `json:"template_id,omitempty"`
	Palette         string  `json:"palette"`
	AccentColor     string  `json:"accent_color,omitempty"`
	FontPairing     string  `json:"font_pairing"`
	SurfaceStyle    string  `json:"surface_style"`
	HeroLayout      string  `json:"hero_layout"`
	CardRatio       string  `json:"card_ratio"`
	CardDensity     string  `json:"card_density"`
	CardSize        string  `json:"card_size,omitempty"`
	CardCustomWidth int     `json:"card_custom_width,omitempty"`
	CardCustomRatio float64 `json:"card_custom_ratio,omitempty"`
	MobileColumns   string  `json:"mobile_columns,omitempty"`
	CardOrientation string  `json:"card_orientation,omitempty"`
	CardImageFit    string  `json:"card_image_fit,omitempty"`
	CardRadius      string  `json:"card_radius,omitempty"`
	CardElevation   string  `json:"card_elevation,omitempty"`
	GridGap         string  `json:"grid_gap,omitempty"`
	CardTextAlign   string  `json:"card_text_align,omitempty"`
	CardMotion      string  `json:"card_motion,omitempty"`
	BadgeStyle      string  `json:"badge_style,omitempty"`
	CardCTAStyle    string  `json:"card_cta_style,omitempty"`
	CoverRatio      string  `json:"cover_ratio,omitempty"`
	AboutLayout     string  `json:"about_layout,omitempty"`
	CanvasBg        string  `json:"canvas_bg,omitempty"`
	CanvasIntensity string  `json:"canvas_intensity,omitempty"`
	AccentOrnament  string  `json:"accent_ornament,omitempty"`
	DetailSurface   string  `json:"detail_surface,omitempty"`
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
	case "wide", "landscape", "square", "portrait", "tall":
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

func sanitizeCardSize(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "compact", "standard", "large", "showcase":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		if fallback != "" {
			return fallback
		}
		return "standard"
	}
}

func sanitizeCardCustomWidth(raw int) int {
	if raw <= 0 {
		return 0
	}
	if raw < CardCustomWidthMin {
		return CardCustomWidthMin
	}
	if raw > CardCustomWidthMax {
		return CardCustomWidthMax
	}
	return raw
}

func sanitizeCardCustomRatio(raw float64) float64 {
	if math.IsNaN(raw) || math.IsInf(raw, 0) || raw <= 0 {
		return 0
	}
	clamped := raw
	if clamped < CardCustomRatioMin {
		clamped = CardCustomRatioMin
	}
	if clamped > CardCustomRatioMax {
		clamped = CardCustomRatioMax
	}
	return math.Round(clamped*100) / 100
}

func sanitizeMobileColumns(raw string, fallback string) string {
	switch strings.TrimSpace(raw) {
	case "1", "2":
		return strings.TrimSpace(raw)
	default:
		if fallback != "" {
			return fallback
		}
		return "2"
	}
}

func sanitizeCardOrientation(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "vertical", "horizontal":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		if fallback != "" {
			return fallback
		}
		return "vertical"
	}
}

func sanitizeCardImageFit(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "cover", "contain", "framed":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		if fallback != "" {
			return fallback
		}
		return "cover"
	}
}

func sanitizeCardRadius(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "auto", "sharp", "soft", "rounded", "organic":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		if fallback != "" {
			return fallback
		}
		return "auto"
	}
}

func sanitizeCardElevation(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "auto", "flat", "soft", "offset":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		if fallback != "" {
			return fallback
		}
		return "auto"
	}
}

func sanitizeGridGap(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "tight", "standard", "airy":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		if fallback != "" {
			return fallback
		}
		return "standard"
	}
}

func sanitizeCardTextAlign(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "left", "center":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		if fallback != "" {
			return fallback
		}
		return "left"
	}
}

func sanitizeCardMotion(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "auto", "none", "lift", "zoom", "playful":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		if fallback != "" {
			return fallback
		}
		return "auto"
	}
}

func sanitizeBadgeStyle(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "auto", "pill", "ink", "stamp", "minimal":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		if fallback != "" {
			return fallback
		}
		return "auto"
	}
}

func sanitizeCardCTAStyle(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "auto", "full", "icon", "hidden":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		if fallback != "" {
			return fallback
		}
		return "auto"
	}
}

func sanitizeCoverRatio(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "slim", "standard", "tall":
		return strings.ToLower(strings.TrimSpace(raw))
	default:
		if fallback != "" {
			return fallback
		}
		return "standard"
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

func sanitizeDetailSurface(raw string, fallback string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "auto", "card", "transparent":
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
	if cfg.CardSize == "" {
		cfg.CardSize = "standard"
	}
	if cfg.MobileColumns == "" {
		cfg.MobileColumns = "2"
	}
	if cfg.CardOrientation == "" {
		cfg.CardOrientation = "vertical"
	}
	if cfg.CardImageFit == "" {
		cfg.CardImageFit = "cover"
	}
	if cfg.CardRadius == "" {
		cfg.CardRadius = "auto"
	}
	if cfg.CardElevation == "" {
		cfg.CardElevation = "auto"
	}
	if cfg.GridGap == "" {
		cfg.GridGap = "standard"
	}
	if cfg.CardTextAlign == "" {
		cfg.CardTextAlign = "left"
	}
	if cfg.CardMotion == "" {
		cfg.CardMotion = "auto"
	}
	if cfg.BadgeStyle == "" {
		cfg.BadgeStyle = "auto"
	}
	if cfg.CardCTAStyle == "" {
		cfg.CardCTAStyle = "auto"
	}
	if cfg.CoverRatio == "" {
		cfg.CoverRatio = "standard"
	}
	if cfg.DetailSurface == "" {
		cfg.DetailSurface = "auto"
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
		CardSize:        sanitizeCardSize(candidate.CardSize, defaults.CardSize),
		CardCustomWidth: sanitizeCardCustomWidth(candidate.CardCustomWidth),
		CardCustomRatio: sanitizeCardCustomRatio(candidate.CardCustomRatio),
		MobileColumns:   sanitizeMobileColumns(candidate.MobileColumns, defaults.MobileColumns),
		CardOrientation: sanitizeCardOrientation(candidate.CardOrientation, defaults.CardOrientation),
		CardImageFit:    sanitizeCardImageFit(candidate.CardImageFit, defaults.CardImageFit),
		CardRadius:      sanitizeCardRadius(candidate.CardRadius, defaults.CardRadius),
		CardElevation:   sanitizeCardElevation(candidate.CardElevation, defaults.CardElevation),
		GridGap:         sanitizeGridGap(candidate.GridGap, defaults.GridGap),
		CardTextAlign:   sanitizeCardTextAlign(candidate.CardTextAlign, defaults.CardTextAlign),
		CardMotion:      sanitizeCardMotion(candidate.CardMotion, defaults.CardMotion),
		BadgeStyle:      sanitizeBadgeStyle(candidate.BadgeStyle, defaults.BadgeStyle),
		CardCTAStyle:    sanitizeCardCTAStyle(candidate.CardCTAStyle, defaults.CardCTAStyle),
		CoverRatio:      sanitizeCoverRatio(candidate.CoverRatio, defaults.CoverRatio),
		AboutLayout:     sanitizeAboutLayout(candidate.AboutLayout, defaults.AboutLayout),
		CanvasBg:        sanitizeCanvasBg(candidate.CanvasBg, defaults.CanvasBg),
		CanvasIntensity: sanitizeCanvasIntensity(candidate.CanvasIntensity, defaults.CanvasIntensity),
		AccentOrnament:  sanitizeAccentOrnament(candidate.AccentOrnament, defaults.AccentOrnament),
		DetailSurface:   sanitizeDetailSurface(candidate.DetailSurface, defaults.DetailSurface),
	}
}

func parseTolerantStoreThemeConfig(rawBytes []byte) (StoreThemeConfig, bool) {
	var rawMap map[string]any
	if err := json.Unmarshal(rawBytes, &rawMap); err != nil || rawMap == nil {
		return StoreThemeConfig{}, false
	}
	strField := func(key string) string {
		if v, ok := rawMap[key].(string); ok {
			return v
		}
		return ""
	}
	intField := func(key string) int {
		switch v := rawMap[key].(type) {
		case float64:
			if math.IsNaN(v) || math.IsInf(v, 0) {
				return 0
			}
			return int(math.Round(v))
		case int:
			return v
		default:
			return 0
		}
	}
	floatField := func(key string) float64 {
		switch v := rawMap[key].(type) {
		case float64:
			return v
		case int:
			return float64(v)
		default:
			return 0
		}
	}
	mobileCols := strField("mobile_columns")
	if mobileCols == "" {
		if n := intField("mobile_columns"); n == 1 {
			mobileCols = "1"
		} else if n == 2 {
			mobileCols = "2"
		}
	}
	return StoreThemeConfig{
		TemplateID:      strField("template_id"),
		Palette:         strField("palette"),
		AccentColor:     strField("accent_color"),
		FontPairing:     strField("font_pairing"),
		SurfaceStyle:    strField("surface_style"),
		HeroLayout:      strField("hero_layout"),
		CardRatio:       strField("card_ratio"),
		CardDensity:     strField("card_density"),
		CardSize:        strField("card_size"),
		CardCustomWidth: intField("card_custom_width"),
		CardCustomRatio: floatField("card_custom_ratio"),
		MobileColumns:   mobileCols,
		CardOrientation: strField("card_orientation"),
		CardImageFit:    strField("card_image_fit"),
		CardRadius:      strField("card_radius"),
		CardElevation:   strField("card_elevation"),
		GridGap:         strField("grid_gap"),
		CardTextAlign:   strField("card_text_align"),
		CardMotion:      strField("card_motion"),
		BadgeStyle:      strField("badge_style"),
		CardCTAStyle:    strField("card_cta_style"),
		CoverRatio:      strField("cover_ratio"),
		AboutLayout:     strField("about_layout"),
		CanvasBg:        strField("canvas_bg"),
		CanvasIntensity: strField("canvas_intensity"),
		AccentOrnament:  strField("accent_ornament"),
		DetailSurface:   strField("detail_surface"),
	}, true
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

	parsed, ok := parseTolerantStoreThemeConfig(rawBytes)
	if !ok {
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
