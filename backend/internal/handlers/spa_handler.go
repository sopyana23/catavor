package handlers

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"html"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

var faviconLinkRegex = regexp.MustCompile(`(?i)<link\s+[^>]*rel=["'](?:shortcut\s+)?icon["'][^>]*>`)
var titleTagRegex = regexp.MustCompile(`(?is)<title>.*?</title>`)
var metaDescTagRegex = regexp.MustCompile(`(?is)<meta\s+[^>]*name=["']description["'][^>]*>`)

// Version the bundled icon so link previews do not reuse the old cached image.
const defaultPlatformLogo = "/desktop/logo.png?v=41be5d43"

type spaPlatformBranding struct {
	StoreTitle     string
	PrimaryLogoURL string
	FaviconURL     string
	LoadedAt       time.Time
}

type cachedSPAIndexEntry struct {
	html      string
	modTime   time.Time
	size      int64
	checkedAt time.Time
}

type cachedSPASlugMeta struct {
	IsBlacklisted bool   `json:"is_blacklisted"`
	MetaTags      string `json:"meta_tags"`
	PageTitle     string `json:"page_title"`
	PageDesc      string `json:"page_desc"`
	HasStoreOG    bool   `json:"has_store_og"`
}

var (
	spaIndexCacheMu sync.RWMutex
	spaIndexCache   = make(map[string]cachedSPAIndexEntry)
)

// readCachedIndexHTML serves index.html from an in-process memory cache, re-statting disk at most once every 2 seconds
// so SPA document loads never incur repeated disk reads while still picking up live deploys immediately.
func readCachedIndexHTML(indexPath string) (string, error) {
	now := time.Now()
	spaIndexCacheMu.RLock()
	entry, ok := spaIndexCache[indexPath]
	spaIndexCacheMu.RUnlock()
	if ok && now.Sub(entry.checkedAt) < 2*time.Second {
		return entry.html, nil
	}

	info, statErr := os.Stat(indexPath)
	if statErr == nil && ok && info.ModTime().Equal(entry.modTime) && info.Size() == entry.size {
		spaIndexCacheMu.Lock()
		if cur, exists := spaIndexCache[indexPath]; exists {
			cur.checkedAt = now
			spaIndexCache[indexPath] = cur
		}
		spaIndexCacheMu.Unlock()
		return entry.html, nil
	}

	raw, readErr := os.ReadFile(indexPath)
	if readErr != nil {
		return "", readErr
	}
	htmlStr := string(raw)
	var modTime time.Time
	var size int64
	if info != nil {
		modTime = info.ModTime()
		size = info.Size()
	}
	spaIndexCacheMu.Lock()
	spaIndexCache[indexPath] = cachedSPAIndexEntry{
		html:      htmlStr,
		modTime:   modTime,
		size:      size,
		checkedAt: now,
	}
	spaIndexCacheMu.Unlock()
	return htmlStr, nil
}

// ClearSPAIndexCache resets the in-memory SPA HTML template cache (helpful in tests).
func ClearSPAIndexCache() {
	spaIndexCacheMu.Lock()
	spaIndexCache = make(map[string]cachedSPAIndexEntry)
	spaIndexCacheMu.Unlock()
}

var (
	spaBrandingMu    sync.RWMutex
	spaBrandingCache spaPlatformBranding
)

// InvalidateSPAPlatformBrandingCache clears the cached platform branding so SPA HTML
// immediately reflects uploaded logos or favicons.
func InvalidateSPAPlatformBrandingCache() {
	spaBrandingMu.Lock()
	spaBrandingCache = spaPlatformBranding{}
	spaBrandingMu.Unlock()
}

// GetPlatformBrandAssets returns sanitized platform brand logo and favicon URLs from settings.
func GetPlatformBrandAssets(db *gorm.DB) (storeTitle, primaryLogoURL, faviconURL string) {
	if db == nil {
		return "Catavor", "", ""
	}
	spaBrandingMu.RLock()
	cached := spaBrandingCache
	spaBrandingMu.RUnlock()
	if !cached.LoadedAt.IsZero() && time.Since(cached.LoadedAt) < 15*time.Second {
		return cached.StoreTitle, cached.PrimaryLogoURL, cached.FaviconURL
	}

	var rows []models.Setting
	if err := db.Where("key IN ?", []string{"store_title", "platform_logo_primary_url", "platform_favicon_url"}).Find(&rows).Error; err != nil {
		return "Catavor", "", ""
	}
	res := spaPlatformBranding{StoreTitle: "Catavor", LoadedAt: time.Now()}
	for _, r := range rows {
		val := strings.TrimSpace(r.Value)
		switch r.Key {
		case "store_title":
			if val != "" {
				res.StoreTitle = val
			}
		case "platform_logo_primary_url":
			res.PrimaryLogoURL = val
		case "platform_favicon_url":
			res.FaviconURL = val
		}
	}
	spaBrandingMu.Lock()
	spaBrandingCache = res
	spaBrandingMu.Unlock()
	return res.StoreTitle, res.PrimaryLogoURL, res.FaviconURL
}

var tabletUARegex = regexp.MustCompile(`(?i)(ipad|tablet|playbook|silk|kindle)`)
var androidRegex = regexp.MustCompile(`(?i)android`)
var mobileSubRegex = regexp.MustCompile(`(?i)mobile`)
var mobileUARegex = regexp.MustCompile(`(?i)(android|bb\d+|meego).+mobile|avantgo|bada/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino`)

var spaReservedSegments = map[string]bool{
	"api": true, "sanctum": true, "assets": true, "img": true, "storage": true,
	"desktop": true, "tablet": true, "mobile": true, "auth": true, "login": true,
	"forgot-password": true, "reset-password": true,
	"register": true, "checkout": true, "dashboard": true, "catalogs": true,
	"select-catalog": true, "stores": true, "admin": true, "superadmin": true,
	"moderator": true, "support": true, "platform": true, "ops": true, "system": true,
	"static": true, "help": true, "bantuan": true, "terms": true, "privacy": true,
	"syarat-ketentuan": true, "kebijakan-privasi": true, "ketentuan-penggunaan": true,
	"acceptable-use": true, "acceptable_use": true, "barang-terlarang": true,
	"ketentuan-langganan": true, "transactions": true, "pedoman-transaksi": true,
	"moderation": true, "standar-moderasi": true,
	"policies": true, "kebijakan": true, "legal": true, "prohibited": true,
	"explore": true, "directory": true, "articles": true, "artikel": true,
	"tentang-kami": true, "tentang": true, "about": true, "kontak": true, "contact": true,
	"subscription": true, "langganan": true, "settings": true, "pengaturan": true,
	"u": true,
}

type SPAHandler struct {
	cfg *config.Config
	db  *gorm.DB
}

// staticAssetPrefixes adalah prefix milik app.Static (bukan rute SPA).
// N-28: path di bawah prefix ini TIDAK boleh jatuh ke catch-all ServeSPA.
var staticAssetPrefixes = []string{
	"/storage/",
	"/desktop/",
	"/tablet/",
	"/mobile/",
	"/img/",
	"/assets/",
}

// isStaticAssetPath melaporkan apakah path menunjuk berkas statis yang
// seharusnya dilayani app.Static. Bila berkas tidak ada, pemanggil wajib
// mengembalikan 404 -- bukan index.html.
func isStaticAssetPath(path string) bool {
	for _, p := range staticAssetPrefixes {
		if strings.HasPrefix(path, p) {
			return true
		}
	}
	return false
}

func NewSPAHandler(cfg *config.Config, db *gorm.DB) *SPAHandler {
	return &SPAHandler{cfg: cfg, db: db}
}

// extractSPAStoreSlug menguraikan slug toko dari URL publik (/toko, /u/toko, /login/toko)
// atau dari host custom domain yang sudah terverifikasi.
func extractSPAStoreSlug(path string, customResolved *services.ResolvedCustomDomain) (string, bool) {
	if customResolved != nil && strings.TrimSpace(customResolved.StoreSlug) != "" {
		return strings.ToLower(strings.TrimSpace(customResolved.StoreSlug)), true
	}
	cleanPath := strings.Trim(path, "/")
	if cleanPath == "" {
		return "", false
	}
	parts := strings.Split(cleanPath, "/")
	first := strings.ToLower(strings.TrimSpace(parts[0]))
	if (first == "u" || first == "login") && len(parts) > 1 {
		candidate := strings.ToLower(strings.TrimSpace(parts[1]))
		if candidate != "" && !spaReservedSegments[candidate] {
			return candidate, true
		}
		return "", false
	}
	if first != "" && !spaReservedSegments[first] {
		return first, true
	}
	return "", false
}

func isStoreLoginSPARoute(path string) bool {
	trimmed := strings.ToLower(strings.Trim(strings.TrimSpace(path), "/"))
	if trimmed == "" || trimmed == "login" {
		return false
	}
	parts := strings.Split(trimmed, "/")
	if len(parts) == 2 && parts[1] == "login" && !spaReservedSegments[parts[0]] {
		return true
	}
	if len(parts) == 2 && parts[0] == "login" && !spaReservedSegments[parts[1]] {
		return true
	}
	return false
}

func isPreviewSPARoute(path string) bool {
	trimmed := strings.ToLower(strings.Trim(strings.TrimSpace(path), "/"))
	if trimmed == "" {
		return false
	}
	parts := strings.Split(trimmed, "/")
	if parts[0] == "preview" {
		return true
	}
	if parts[0] == "u" && len(parts) >= 3 && !spaReservedSegments[parts[1]] && parts[2] == "preview" {
		return true
	}
	if len(parts) >= 2 && !spaReservedSegments[parts[0]] && parts[1] == "preview" {
		return true
	}
	return false
}

func isPrivateSPARoute(path string) bool {
	lower := strings.ToLower(path)
	return isPreviewSPARoute(path) ||
		strings.Contains(lower, "/admin") ||
		strings.Contains(lower, "/login") ||
		strings.Contains(lower, "/forgot-password") ||
		strings.Contains(lower, "/reset-password") ||
		strings.Contains(lower, "/register") ||
		strings.Contains(lower, "/platform") ||
		strings.Contains(lower, "/ops") ||
		strings.Contains(lower, "/checkout")
}

var legalAliasRedirects = map[string]string{
	"/syarat-ketentuan":     "/terms",
	"/policies":             "/terms",
	"/legal":                "/terms",
	"/kebijakan":            "/terms",
	"/kebijakan-privasi":    "/privacy",
	"/ketentuan-penggunaan": "/acceptable-use",
	"/acceptable_use":       "/acceptable-use",
	"/prohibited":           "/barang-terlarang",
	"/subscription":         "/ketentuan-langganan",
	"/transactions":         "/pedoman-transaksi",
	"/moderation":           "/standar-moderasi",
	"/about":                "/tentang-kami",
	"/tentang":              "/tentang-kami",
	"/contact":              "/kontak",
}

var canonicalPlatformPublicPaths = map[string]string{
	"/":                    "/",
	"/tentang-kami":        "/tentang-kami",
	"/kontak":              "/kontak",
	"/terms":               "/terms",
	"/privacy":             "/privacy",
	"/acceptable-use":      "/acceptable-use",
	"/barang-terlarang":    "/barang-terlarang",
	"/ketentuan-langganan": "/ketentuan-langganan",
	"/pedoman-transaksi":   "/pedoman-transaksi",
	"/standar-moderasi":    "/standar-moderasi",
	"/bantuan":             "/bantuan",
	"/help":                "/bantuan",
	"/support":             "/bantuan",
}

// resolveCanonicalLegalRedirect returns the canonical legal path when the incoming
// SPA route is one of the duplicate legal aliases, enabling HTTP 301 consolidation.
func resolveCanonicalLegalRedirect(path string) (string, bool) {
	normalized := strings.ToLower(strings.TrimRight(strings.TrimSpace(path), "/"))
	if normalized == "" {
		normalized = "/"
	}
	target, ok := legalAliasRedirects[normalized]
	return target, ok
}

func (h *SPAHandler) ServeSPA(c *fiber.Ctx) error {
	path := c.Path()

	// Skip API routes
	if strings.HasPrefix(path, "/api") || strings.HasPrefix(path, "/sanctum") {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "API endpoint tidak ditemukan.",
		})
	}

	// N-28: Jangan sajikan index.html untuk berkas statis yang tidak ada,
	// dan larang CDN menyimpan 404 berkas statis agar tidak mengunci hash bundle valid.
	if isStaticAssetPath(path) {
		c.Set("Cache-Control", "no-store")
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Berkas tidak ditemukan.",
		})
	}

	host := services.ResolveRequestHost(string(c.Request().Host()), c.Hostname())
	isCustomHost := h.cfg != nil && !services.IsPlatformHost(host, h.cfg)
	var customResolved *services.ResolvedCustomDomain
	if isCustomHost {
		if h.db != nil {
			customResolved, _ = services.ResolveActiveStoreByCustomDomain(h.db, h.cfg, host)
		}
	}
	// Consolidate duplicate legal URL aliases onto one canonical URL per document with HTTP 301
	// when NOT serving an active verified custom storefront (so /about on custom domains renders Store About).
	if customResolved == nil {
		if canonicalPath, isAlias := resolveCanonicalLegalRedirect(path); isAlias {
			targetURL := canonicalPath
			if rawQuery := strings.TrimSpace(string(c.Request().URI().QueryString())); rawQuery != "" {
				targetURL = canonicalPath + "?" + rawQuery
			}
			return c.Redirect(targetURL, fiber.StatusMovedPermanently)
		}
	}
	cfg := h.cfg
	if cfg == nil {
		cfg = &config.Config{}
	}
	if isCustomHost {
		lowerPath := strings.ToLower(strings.TrimRight(path, "/"))
		if lowerPath == "" {
			lowerPath = "/"
		}
		trimmedSegs := strings.Split(strings.Trim(lowerPath, "/"), "/")
		canonicalBase := strings.TrimRight(cfg.AppURL, "/")
		isPrivateSlugSubroute := len(trimmedSegs) >= 2 && (trimmedSegs[1] == "admin" ||
			trimmedSegs[1] == "preview" ||
			trimmedSegs[1] == "login" ||
			trimmedSegs[1] == "forgot-password" ||
			trimmedSegs[1] == "reset-password")
		isPlatformOnlyRoute := lowerPath == "/admin" || strings.HasPrefix(lowerPath, "/admin/") ||
			lowerPath == "/preview" || strings.HasPrefix(lowerPath, "/preview/") ||
			lowerPath == "/login" || strings.HasPrefix(lowerPath, "/login/") ||
			lowerPath == "/register" || strings.HasPrefix(lowerPath, "/register/") ||
			lowerPath == "/platform" || strings.HasPrefix(lowerPath, "/platform/") ||
			lowerPath == "/ops" || strings.HasPrefix(lowerPath, "/ops/") ||
			lowerPath == "/catalogs" || lowerPath == "/select-catalog" ||
			lowerPath == "/dashboard" || strings.HasPrefix(lowerPath, "/dashboard/") ||
			lowerPath == "/superadmin" || strings.HasPrefix(lowerPath, "/superadmin/") ||
			lowerPath == "/moderator" || strings.HasPrefix(lowerPath, "/moderator/") ||
			lowerPath == "/support" || strings.HasPrefix(lowerPath, "/support/") ||
			lowerPath == "/forgot-password" || strings.HasPrefix(lowerPath, "/forgot-password/") ||
			lowerPath == "/reset-password" || strings.HasPrefix(lowerPath, "/reset-password/") ||
			lowerPath == "/checkout" || strings.HasPrefix(lowerPath, "/checkout") ||
			lowerPath == "/auth" || strings.HasPrefix(lowerPath, "/auth/")
		if canonicalBase != "" && (isPlatformOnlyRoute || isPrivateSlugSubroute) {
			targetURL := canonicalBase + c.OriginalURL()
			if customResolved != nil && (lowerPath == "/admin" || strings.HasPrefix(lowerPath, "/admin/") || lowerPath == "/preview" || strings.HasPrefix(lowerPath, "/preview/")) {
				targetURL = canonicalBase + "/" + customResolved.StoreSlug + c.OriginalURL()
			}
			return c.Redirect(targetURL, fiber.StatusFound)
		}
		if customResolved == nil {
			c.Set("Content-Type", "text/html; charset=utf-8")
			c.Set("Cache-Control", "no-cache, no-store, must-revalidate")
			return c.Status(fiber.StatusNotFound).SendString("<!doctype html><html lang=\"id\"><head><meta charset=\"utf-8\"><title>Domain Belum Aktif</title></head><body style=\"font-family:system-ui,sans-serif;background:#0f172a;color:#e2e8f0;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;\"><div style=\"max-width:440px;padding:24px;text-align:center;\"><h1 style=\"font-size:20px;margin:0 0 8px;\">Domain Kustom Belum Aktif</h1><p style=\"font-size:14px;color:#94a3b8;margin:0;\">Domain ini belum terhubung ke etalase aktif atau sedang menunggu verifikasi DNS.</p></div></body></html>")
		}
		if len(trimmedSegs) >= 2 && trimmedSegs[0] == "u" && trimmedSegs[1] != "" &&
			!strings.EqualFold(trimmedSegs[1], customResolved.StoreSlug) {
			return c.Status(fiber.StatusNotFound).SendString("<!doctype html><html lang=\"id\"><head><meta charset=\"utf-8\"><title>Halaman Tidak Ditemukan</title></head><body style=\"font-family:system-ui,sans-serif;background:#0f172a;color:#e2e8f0;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;\"><div style=\"max-width:440px;padding:24px;text-align:center;\"><h1 style=\"font-size:20px;margin:0 0 8px;\">Etalase Tidak Ditemukan</h1><p style=\"font-size:14px;color:#94a3b8;margin:0;\">Custom domain ini hanya melayani etalase resmi pemilik domain.</p></div></body></html>")
		}
	}

	targetSlug, hasSlug := extractSPAStoreSlug(path, customResolved)
	isPrivateRoute := isPrivateSPARoute(path)
	isLoginRoute := isStoreLoginSPARoute(path)
	isPreviewRoute := isPreviewSPARoute(path)

	isBlacklistedSlug := false
	storeMetaTags := ""
	pageTitle := ""
	pageDesc := ""
	hasStoreOG := false

	// Fast Redis-cached path for store metadata / OG / blacklist lookup keyed by slug version (instant invalidation on mutations)
	var spaMetaCacheKey string
	resolvedFromCache := false
	if hasSlug && h.db != nil && database.IsRedisAvailable() && database.RedisClient != nil {
		slugVer := database.GetStoreSlugCacheVersion(c.Context(), targetSlug)
		originKey := resolveSPAOrigin(c, h.cfg, customResolved)
		customSlug := ""
		if customResolved != nil {
			customSlug = customResolved.StoreSlug + "|" + customResolved.CustomDomain
		}
		metaFP := database.HashCachePart(originKey + "\x00" + path + "\x00" + customSlug)
		spaMetaCacheKey = fmt.Sprintf("catavor:spa:meta:%s:v%d:%s", targetSlug, slugVer, metaFP)
		if cachedJSON, err := database.RedisClient.Get(c.Context(), spaMetaCacheKey).Result(); err == nil && cachedJSON != "" {
			var cachedMeta cachedSPASlugMeta
			if err := json.Unmarshal([]byte(cachedJSON), &cachedMeta); err == nil {
				isBlacklistedSlug = cachedMeta.IsBlacklisted
				storeMetaTags = cachedMeta.MetaTags
				pageTitle = cachedMeta.PageTitle
				pageDesc = cachedMeta.PageDesc
				hasStoreOG = cachedMeta.HasStoreOG
				resolvedFromCache = true
			}
		}
	}

	if !resolvedFromCache && h.db != nil && hasSlug {
		var count int64
		if err := h.db.Table("blacklisted_slugs").Where("LOWER(slug) = ?", targetSlug).Count(&count).Error; err == nil && count > 0 {
			isBlacklistedSlug = true
		}
		if !isBlacklistedSlug {
			if !isPrivateRoute {
				if ogTags, storeMetaTitle, storeMetaDesc := buildStorefrontOpenGraphMeta(c, h.db, h.cfg, targetSlug, customResolved); ogTags != "" {
					storeMetaTags = ogTags
					pageTitle = storeMetaTitle
					pageDesc = storeMetaDesc
					hasStoreOG = true
				}
			} else if isLoginRoute {
				if loginMetaTags, loginTitle := buildStoreLoginThemeMeta(h.db, targetSlug); loginMetaTags != "" {
					storeMetaTags = loginMetaTags
					pageTitle = loginTitle
				}
			}
		}
		if spaMetaCacheKey != "" && database.IsRedisAvailable() && database.RedisClient != nil {
			payload := cachedSPASlugMeta{
				IsBlacklisted: isBlacklistedSlug,
				MetaTags:      storeMetaTags,
				PageTitle:     pageTitle,
				PageDesc:      pageDesc,
				HasStoreOG:    hasStoreOG,
			}
			if encoded, err := json.Marshal(payload); err == nil {
				_ = database.RedisClient.Set(context.Background(), spaMetaCacheKey, string(encoded), 5*time.Minute).Err()
			}
		}
	}

	userAgent := c.Get("User-Agent")
	viewQuery := strings.ToLower(c.Query("view"))
	deviceCookie := strings.ToLower(c.Cookies("catavor_device"))
	secCHMobile := c.Get("Sec-CH-UA-Mobile")

	var targetDist string
	var fallbackDist string

	isTabletUA := tabletUARegex.MatchString(userAgent) || (androidRegex.MatchString(userAgent) && !mobileSubRegex.MatchString(userAgent))
	isMobileUA := mobileUARegex.MatchString(userAgent)

	// 1. Explicit query parameter (?view=...) takes top priority for dev & testing override
	if viewQuery == "tablet" {
		targetDist = cfg.TabletDistDir
		fallbackDist = cfg.DesktopDistDir
		c.Cookie(&fiber.Cookie{
			Name:     "catavor_device",
			Value:    "tablet",
			Path:     "/",
			MaxAge:   30 * 86400,
			SameSite: "Lax",
		})
	} else if viewQuery == "mobile" {
		targetDist = cfg.MobileDistDir
		fallbackDist = cfg.DesktopDistDir
		c.Cookie(&fiber.Cookie{
			Name:     "catavor_device",
			Value:    "mobile",
			Path:     "/",
			MaxAge:   30 * 86400,
			SameSite: "Lax",
		})
	} else if viewQuery == "desktop" {
		targetDist = cfg.DesktopDistDir
		fallbackDist = cfg.MobileDistDir
		c.Cookie(&fiber.Cookie{
			Name:     "catavor_device",
			Value:    "desktop",
			Path:     "/",
			MaxAge:   30 * 86400,
			SameSite: "Lax",
		})
		// 2. Explicit Tablet Device signals (iPad / Tablet UA) take precedence over generic mobile hints
	} else if isTabletUA {
		targetDist = cfg.TabletDistDir
		fallbackDist = cfg.DesktopDistDir
		// 3. Explicit Mobile Phone signals (Phone UA)
	} else if isMobileUA {
		targetDist = cfg.MobileDistDir
		fallbackDist = cfg.DesktopDistDir
		// 4. Client-side classifier cookie (set by browser measuring actual viewport width)
	} else if deviceCookie == "tablet" {
		targetDist = cfg.TabletDistDir
		fallbackDist = cfg.DesktopDistDir
	} else if deviceCookie == "mobile" {
		targetDist = cfg.MobileDistDir
		fallbackDist = cfg.DesktopDistDir
	} else if deviceCookie == "desktop" {
		targetDist = cfg.DesktopDistDir
		fallbackDist = cfg.MobileDistDir
		// 5. Generic Mobile Client Hint (?1) without explicit tablet or desktop signals
	} else if secCHMobile == "?1" {
		targetDist = cfg.MobileDistDir
		fallbackDist = cfg.DesktopDistDir
		// 6. Default fallback (Desktop)
	} else {
		targetDist = cfg.DesktopDistDir
		fallbackDist = cfg.MobileDistDir
	}

	indexPath := resolveIndexHTML(targetDist)
	if indexPath == "" {
		indexPath = resolveIndexHTML(fallbackDist)
	}
	if indexPath == "" {
		indexPath = resolveIndexHTML(cfg.DesktopDistDir)
	}

	if indexPath == "" {
		return c.Status(fiber.StatusOK).SendString("Frontend belum di-build. Silakan jalankan `.\\build-all.ps1` pada root direktori.")
	}

	c.Set("Content-Type", "text/html; charset=utf-8")
	c.Vary("User-Agent", "Cookie", "Accept-Encoding")
	if isPrivateRoute || isPreviewRoute || isBlacklistedSlug {
		c.Set("Cache-Control", "no-cache, no-store, must-revalidate")
		c.Set("Pragma", "no-cache")
		c.Set("Expires", "0")
	} else {
		// Allow browser bfcache + ETag conditional revalidation while preventing shared proxy device bleed
		c.Set("Cache-Control", "private, no-cache, must-revalidate")
	}

	var headBuilder strings.Builder
	if isPreviewRoute {
		c.Set("X-Robots-Tag", "noindex, nofollow, noarchive")
		headBuilder.WriteString("\n    <meta name=\"robots\" content=\"noindex, nofollow\" />")
		if hasSlug && targetSlug != "" && customResolved == nil {
			origin := resolveSPAOrigin(c, h.cfg, nil)
			canonicalPublic := strings.TrimRight(origin, "/") + "/" + targetSlug
			headBuilder.WriteString(fmt.Sprintf("\n    <link rel=\"canonical\" href=\"%s\" />", html.EscapeString(canonicalPublic)))
		}
	}
	if customResolved != nil {
		escapedHost := html.EscapeString(customResolved.CustomDomain)
		escapedSlug := html.EscapeString(customResolved.StoreSlug)
		escapedCanonical := html.EscapeString("https://" + customResolved.CustomDomain + c.Path())
		headBuilder.WriteString(fmt.Sprintf(
			"\n    <meta name=\"catavor-custom-domain\" content=\"%s\" />\n    <meta name=\"catavor-custom-domain-slug\" content=\"%s\" />\n    <link rel=\"canonical\" href=\"%s\" />",
			escapedHost, escapedSlug, escapedCanonical,
		))
	}

	if storeMetaTags != "" {
		headBuilder.WriteString(storeMetaTags)
	}

	brandTitle, brandLogoURL, brandFaviconURL := GetPlatformBrandAssets(h.db)
	effectiveFavicon := firstNonEmptyTrimmed(brandFaviconURL, brandLogoURL, defaultPlatformLogo)
	effectivePlatformLogo := firstNonEmptyTrimmed(brandLogoURL, defaultPlatformLogo)
	if effectivePlatformLogo != "" && !strings.ContainsAny(effectivePlatformLogo, "\r\n<>\"'") {
		headBuilder.WriteString(fmt.Sprintf("\n    <meta name=\"catavor-platform-logo\" content=\"%s\" />", html.EscapeString(effectivePlatformLogo)))
	}
	if !hasStoreOG && !isPrivateRoute {
		origin := resolveSPAOrigin(c, h.cfg, customResolved)
		normalizedPublicPath := strings.ToLower(strings.TrimRight(strings.TrimSpace(path), "/"))
		if normalizedPublicPath == "" {
			normalizedPublicPath = "/"
		}
		ogLogo := sanitizeOGImageURL(effectiveFavicon, origin)
		if canonicalMetaPath, ok := canonicalPlatformPublicPaths[normalizedPublicPath]; ok && customResolved == nil {
			canonicalURL := origin + canonicalMetaPath
			headBuilder.WriteString(fmt.Sprintf("\n    <link rel=\"canonical\" href=\"%s\" />", html.EscapeString(canonicalURL)))
			pageTitle, pageDesc = resolvePlatformPublicSEOMeta(canonicalMetaPath, brandTitle)
			appendSocialMeta(&headBuilder, brandTitle, "website", pageTitle, pageDesc, canonicalURL, ogLogo)
		} else if ogLogo != "" {
			headBuilder.WriteString(fmt.Sprintf("\n    <meta property=\"og:image\" content=\"%s\" />", html.EscapeString(ogLogo)))
		}
	}

	htmlStr, readErr := readCachedIndexHTML(indexPath)
	if readErr != nil {
		if isBlacklistedSlug {
			return c.Status(fiber.StatusNotFound).SendFile(indexPath)
		}
		return c.SendFile(indexPath)
	}
	if pageTitle != "" {
		safeTitleTag := "<title>" + html.EscapeString(pageTitle) + "</title>"
		if titleTagRegex.MatchString(htmlStr) {
			htmlStr = titleTagRegex.ReplaceAllStringFunc(htmlStr, func(_ string) string {
				return safeTitleTag
			})
		} else {
			headBuilder.WriteString("\n    " + safeTitleTag)
		}
	}
	if pageDesc != "" {
		safeDescTag := fmt.Sprintf("<meta name=\"description\" content=\"%s\" />", html.EscapeString(pageDesc))
		if metaDescTagRegex.MatchString(htmlStr) {
			htmlStr = metaDescTagRegex.ReplaceAllStringFunc(htmlStr, func(_ string) string {
				return safeDescTag
			})
		} else {
			headBuilder.WriteString("\n    " + safeDescTag)
		}
	}
	if effectiveFavicon != "" {
		escIcon := html.EscapeString(effectiveFavicon)
		iconMarkup := fmt.Sprintf("<link rel=\"icon\" href=\"%s\" />\n    <link rel=\"shortcut icon\" href=\"%s\" />\n    <link rel=\"apple-touch-icon\" href=\"%s\" />", escIcon, escIcon, escIcon)
		if faviconLinkRegex.MatchString(htmlStr) {
			htmlStr = faviconLinkRegex.ReplaceAllStringFunc(htmlStr, func(_ string) string {
				return iconMarkup
			})
		} else {
			headBuilder.WriteString("\n    " + iconMarkup)
		}
	}

	if headBuilder.Len() > 0 {
		headBuilder.WriteString("\n  </head>")
		htmlStr = strings.Replace(htmlStr, "</head>", headBuilder.String(), 1)
	}

	if isBlacklistedSlug {
		return c.Status(fiber.StatusNotFound).SendString(htmlStr)
	}
	if !isPrivateRoute && !isPreviewRoute {
		sum := sha256.Sum256([]byte(htmlStr))
		etag := fmt.Sprintf(`W/"spa-%s"`, hex.EncodeToString(sum[:8]))
		c.Set("ETag", etag)
		if matchIfNoneMatch(c.Get("If-None-Match"), etag) {
			c.Set("X-Cache", "HIT-304")
			return c.SendStatus(fiber.StatusNotModified)
		}
	}
	return c.SendString(htmlStr)
}

type platformPublicSEOMeta struct {
	Title       string
	Description string
}

var platformPublicSEOMetaTable = map[string]platformPublicSEOMeta{
	"/": {
		Title:       "%s — Platform Katalog Produk Digital & Etalase Bisnis",
		Description: "Buat katalog produk digital interaktif untuk produk fisik, kuliner, jasa, digital, tanaman hias, fauna non-dilindungi, dan properti dalam hitungan detik di %s.",
	},
	"/tentang-kami": {
		Title:       "Tentang Kami — %s | Sopyana Group",
		Description: "Mengenal %s yang dikelola Sopyana Group: platform katalog digital terintegrasi dengan standar keamanan, moderasi konten, dan pengalaman optimal di desktop, tablet, dan mobile.",
	},
	"/kontak": {
		Title:       "Kontak Resmi — %s",
		Description: "Hubungi tim layanan resmi %s (Sopyana Group) melalui email atau WhatsApp terverifikasi untuk dukungan pengguna, kemitraan bisnis, pelaporan konten, dan pertanyaan privasi.",
	},
	"/bantuan": {
		Title:       "Pusat Bantuan & FAQ — %s",
		Description: "Panduan lengkap pengelolaan katalog digital, pertanyaan umum (FAQ), verifikasi pembayaran, dan saluran bantuan resmi pengguna %s.",
	},
	"/terms": {
		Title:       "Syarat & Ketentuan — %s",
		Description: "Ketentuan layanan resmi, hak dan kewajiban merchant maupun pengunjung, serta aturan hukum penggunaan platform katalog digital %s.",
	},
	"/privacy": {
		Title:       "Kebijakan Privasi — %s",
		Description: "Kebijakan pengumpulan, pemrosesan, perlindungan data pribadi pengguna, dan preferensi cookie pada platform %s.",
	},
	"/acceptable-use": {
		Title:       "Ketentuan Penggunaan yang Wajar — %s",
		Description: "Aturan penggunaan wajar, pencegahan spam dan penyalahgunaan sistem, serta standar operasional pelaku usaha di ekosistem %s.",
	},
	"/barang-terlarang": {
		Title:       "Daftar Barang & Jasa Terlarang — %s",
		Description: "Kebijakan komoditas yang dilarang tayang demi kepatuhan hukum, keselamatan konsumen, dan keamanan ekosistem katalog %s.",
	},
	"/ketentuan-langganan": {
		Title:       "Ketentuan Paket & Langganan — %s",
		Description: "Rincian paket Gratis dan Pro, siklus penagihan, perpanjangan otomatis, kuota media, dan ketentuan berlangganan %s.",
	},
	"/pedoman-transaksi": {
		Title:       "Pedoman Transaksi Aman & Rekber — %s",
		Description: "Panduan transaksi aman, verifikasi pesanan langsung ke merchant, penggunaan rekening bersama resmi, dan pencegahan penipuan di %s.",
	},
	"/standar-moderasi": {
		Title:       "Standar Moderasi & Pelaporan Konten — %s",
		Description: "Kebijakan peninjauan etalase, penanganan laporan publik, dan prosedur penegakan kepatuhan konten di platform %s.",
	},
}

func resolvePlatformPublicSEOMeta(canonicalPath string, brandTitle string) (string, string) {
	brand := strings.TrimSpace(brandTitle)
	if brand == "" {
		brand = "Catavor"
	}
	entry, ok := platformPublicSEOMetaTable[canonicalPath]
	if !ok {
		return brand + " — Platform Katalog Digital", "Platform katalog produk digital dan etalase usaha modern oleh Sopyana Group."
	}
	return fmt.Sprintf(entry.Title, brand), truncateSEODescription(fmt.Sprintf(entry.Description, brand), 160)
}

func truncateSEODescription(desc string, maxRunes int) string {
	clean := firstNonEmptyTrimmed(desc)
	if clean == "" || maxRunes <= 3 {
		return clean
	}
	runes := []rune(clean)
	if len(runes) <= maxRunes {
		return clean
	}
	return strings.TrimSpace(string(runes[:maxRunes-3])) + "..."
}

func appendSocialMeta(b *strings.Builder, siteName, ogType, title, desc, canonicalURL, imageURL string) {
	safeSite := firstNonEmptyTrimmed(siteName)
	if safeSite == "" {
		safeSite = "Catavor"
	}
	b.WriteString(fmt.Sprintf("\n    <meta property=\"og:site_name\" content=\"%s\" />", html.EscapeString(safeSite)))
	b.WriteString(fmt.Sprintf("\n    <meta property=\"og:type\" content=\"%s\" />", html.EscapeString(ogType)))
	b.WriteString(fmt.Sprintf("\n    <meta property=\"og:title\" content=\"%s\" />", html.EscapeString(title)))
	if desc != "" {
		b.WriteString(fmt.Sprintf("\n    <meta property=\"og:description\" content=\"%s\" />", html.EscapeString(desc)))
	}
	if canonicalURL != "" {
		b.WriteString(fmt.Sprintf("\n    <meta property=\"og:url\" content=\"%s\" />", html.EscapeString(canonicalURL)))
	}
	if imageURL != "" {
		b.WriteString(fmt.Sprintf("\n    <meta property=\"og:image\" content=\"%s\" />", html.EscapeString(imageURL)))
		b.WriteString(fmt.Sprintf("\n    <meta name=\"twitter:image\" content=\"%s\" />", html.EscapeString(imageURL)))
		b.WriteString("\n    <meta name=\"twitter:card\" content=\"summary_large_image\" />")
	} else {
		b.WriteString("\n    <meta name=\"twitter:card\" content=\"summary\" />")
	}
	b.WriteString(fmt.Sprintf("\n    <meta name=\"twitter:title\" content=\"%s\" />", html.EscapeString(title)))
	if desc != "" {
		b.WriteString(fmt.Sprintf("\n    <meta name=\"twitter:description\" content=\"%s\" />", html.EscapeString(desc)))
	}
}

func buildStorefrontOpenGraphMeta(c *fiber.Ctx, db *gorm.DB, cfg *config.Config, slug string, customResolved *services.ResolvedCustomDomain) (string, string, string) {
	var store models.Store
	if err := db.Where("LOWER(slug) = ?", slug).First(&store).Error; err != nil {
		return "", "", ""
	}
	if store.IsBlacklisted || store.IsSuspended || store.DormancyStatus == "banned" || store.DormancyStatus == "purged" || store.DormancyStatus == "suspended" {
		return "", "", ""
	}

	origin := resolveSPAOrigin(c, cfg, customResolved)
	storeRootURL := origin + "/" + store.Slug
	if customResolved != nil {
		storeRootURL = "https://" + customResolved.CustomDomain
	} else if store.CustomDomain != nil && strings.TrimSpace(*store.CustomDomain) != "" && strings.EqualFold(strings.TrimSpace(store.CustomDomainStatus), "active") {
		storeRootURL = "https://" + strings.ToLower(strings.TrimSpace(*store.CustomDomain))
	}
	canonicalURL := storeRootURL

	storeTitle := strings.TrimSpace(store.StoreTitle)
	if storeTitle == "" {
		storeTitle = store.Slug
	}
	isAboutRoute := isStorefrontAboutPath(c.Path()) || strings.EqualFold(strings.TrimSpace(c.Query("tab")), "about")
	ogTitle := storeTitle + " — Katalog Digital"
	ogDesc := firstNonEmptyTrimmed(store.StoreSlogan, store.AboutSlogan, store.AboutDescription, "Jelajahi katalog digital resmi dan lakukan pemesanan dengan mudah.")
	ogImage := sanitizeOGImageURL(firstNonEmptyTrimmed(store.StoreCoverURL, store.StoreLogoURL), origin)
	ogType := "website"
	lcpPreloadHref := ""
	isItemDetailRoute := false

	if itemStr := strings.TrimSpace(c.Query("item")); itemStr != "" {
		if itemID, err := strconv.ParseUint(itemStr, 10, 64); err == nil && itemID > 0 {
			var product models.Product
			if err := db.Where("id = ? AND store_id = ? AND is_active = true AND (moderation_status IS NULL OR moderation_status = 'none' OR moderation_status NOT IN ('hidden', 'banned'))", itemID, store.ID).First(&product).Error; err == nil {
				isItemDetailRoute = true
				ogType = "product"
				ogTitle = strings.TrimSpace(product.Name) + " — " + storeTitle
				if product.Price.IsPositive() {
					ogDesc = fmt.Sprintf("%s — %s", formatRupiahID(product.Price.RupiahInt64()), firstNonEmptyTrimmed(product.Description, storeTitle))
				} else {
					ogDesc = firstNonEmptyTrimmed(product.Description, store.StoreSlogan, storeTitle)
				}
				if pImg := sanitizeOGImageURL(product.ImageURL, origin); pImg != "" {
					ogImage = pImg
				}
				lcpPreloadHref = sanitizePreloadImageHref(product.ImageURL)
				canonicalURL = fmt.Sprintf("%s?item=%d", strings.TrimRight(storeRootURL, "/"), product.ID)
			}
		}
	}

	ogShareURL := canonicalURL
	if !isItemDetailRoute && isAboutRoute {
		canonicalURL = strings.TrimRight(storeRootURL, "/") + "/about"
		ogShareURL = canonicalURL
		ogTitle = "Tentang Kami — " + storeTitle
		ogDesc = firstNonEmptyTrimmed(store.AboutDescription, store.AboutSlogan, store.StoreSlogan, "Kenali profil, lokasi, dan informasi resmi dari "+storeTitle+".")
	} else if !isItemDetailRoute {
		filterLabel, filterQuery := buildStorefrontFilterOGSummary(c)
		if filterLabel != "" {
			ogTitle = filterLabel + " — " + storeTitle
			ogShareURL = strings.TrimRight(storeRootURL, "/") + "?" + filterQuery
		}
	}

	// Conditional LCP hero preload for storefront catalog (skip on About sub-routes to avoid unused preload warnings)
	if !isItemDetailRoute && !isAboutRoute {
		if coverHref := sanitizePreloadImageHref(store.StoreCoverURL); coverHref != "" {
			lcpPreloadHref = coverHref
		} else {
			// Store without cover banner: first visible product card thumbnail is the LCP candidate
			var firstProd models.Product
			if err := db.Select("image_url").
				Where("store_id = ? AND deleted_at IS NULL AND is_active = true AND COALESCE(image_url, '') != '' AND (moderation_status IS NULL OR moderation_status = '' OR moderation_status = 'none' OR moderation_status NOT IN ('hidden', 'banned', 'locked', 'suspended'))", store.ID).
				Order("created_at DESC").
				Limit(1).
				First(&firstProd).Error; err == nil {
				lcpPreloadHref = deriveProductCardPreloadHref(firstProd.ImageURL)
			}
		}
	}

	ogDesc = truncateSEODescription(ogDesc, 160)

	resolvedThemeCfg := services.ResolveStoreThemeConfig(store.StoreTheme, store.ThemeConfig)
	storeTheme := resolvedThemeCfg.Palette
	themeConfigCompact := services.MarshalCompactStoreThemeConfig(resolvedThemeCfg)
	cleanSlug := strings.ToLower(strings.TrimSpace(store.Slug))

	var b strings.Builder
	b.WriteString(fmt.Sprintf(
		"\n    <meta name=\"catavor-store-theme\" content=\"%s\" data-slug=\"%s\" />",
		html.EscapeString(storeTheme),
		html.EscapeString(cleanSlug),
	))
	if themeConfigCompact != "" {
		b.WriteString(fmt.Sprintf(
			"\n    <meta name=\"catavor-store-theme-config\" content=\"%s\" data-slug=\"%s\" />",
			html.EscapeString(themeConfigCompact),
			html.EscapeString(cleanSlug),
		))
	}
	storeLogo := strings.TrimSpace(store.StoreLogoURL)
	if strings.ContainsAny(storeLogo, "\r\n<>\"'") {
		storeLogo = ""
	}
	b.WriteString(fmt.Sprintf(
		"\n    <meta name=\"catavor-store-logo\" content=\"%s\" data-slug=\"%s\" />",
		html.EscapeString(storeLogo),
		html.EscapeString(cleanSlug),
	))
	b.WriteString(fmt.Sprintf(
		"\n    <meta name=\"catavor-store-title\" content=\"%s\" data-slug=\"%s\" />",
		html.EscapeString(storeTitle),
		html.EscapeString(cleanSlug),
	))
	isCustomHost := customResolved != nil || (store.CustomDomain != nil && strings.TrimSpace(*store.CustomDomain) != "" && strings.EqualFold(strings.TrimSpace(store.CustomDomainStatus), "active"))
	ogSiteName := resolveStorefrontOGSiteName(store.Plan, isCustomHost, storeTitle)
	if customResolved == nil && canonicalURL != "" {
		b.WriteString(fmt.Sprintf("\n    <link rel=\"canonical\" href=\"%s\" />", html.EscapeString(canonicalURL)))
	}
	appendSocialMeta(&b, ogSiteName, ogType, ogTitle, ogDesc, ogShareURL, ogImage)
	if lcpPreloadHref != "" {
		b.WriteString(fmt.Sprintf(
			"\n    <link rel=\"preload\" as=\"image\" href=\"%s\" fetchpriority=\"high\" data-catavor-lcp-preload=\"server\" />",
			html.EscapeString(lcpPreloadHref),
		))
	}
	return b.String(), ogTitle, ogDesc
}

func buildStoreLoginThemeMeta(db *gorm.DB, slug string) (string, string) {
	var store models.Store
	if err := db.Select("slug, store_title, store_logo_url, store_theme, theme_config, is_blacklisted, dormancy_status").
		Where("LOWER(slug) = ?", slug).
		First(&store).Error; err != nil {
		return "", ""
	}
	if store.IsBlacklisted || store.DormancyStatus == "banned" || store.DormancyStatus == "purged" {
		return "", ""
	}
	storeTitle := strings.TrimSpace(store.StoreTitle)
	if storeTitle == "" {
		storeTitle = store.Slug
	}
	resolvedThemeCfg := services.ResolveStoreThemeConfig(store.StoreTheme, store.ThemeConfig)
	storeTheme := resolvedThemeCfg.Palette
	themeConfigCompact := services.MarshalCompactStoreThemeConfig(resolvedThemeCfg)
	cleanSlug := strings.ToLower(strings.TrimSpace(store.Slug))

	var b strings.Builder
	b.WriteString("\n    <meta name=\"robots\" content=\"noindex, nofollow\" />")
	b.WriteString(fmt.Sprintf(
		"\n    <meta name=\"catavor-store-theme\" content=\"%s\" data-slug=\"%s\" />",
		html.EscapeString(storeTheme),
		html.EscapeString(cleanSlug),
	))
	if themeConfigCompact != "" {
		b.WriteString(fmt.Sprintf(
			"\n    <meta name=\"catavor-store-theme-config\" content=\"%s\" data-slug=\"%s\" />",
			html.EscapeString(themeConfigCompact),
			html.EscapeString(cleanSlug),
		))
	}
	storeLogo := strings.TrimSpace(store.StoreLogoURL)
	if !strings.ContainsAny(storeLogo, "\r\n<>\"'") {
		b.WriteString(fmt.Sprintf(
			"\n    <meta name=\"catavor-store-logo\" content=\"%s\" data-slug=\"%s\" />",
			html.EscapeString(storeLogo),
			html.EscapeString(cleanSlug),
		))
	}
	b.WriteString(fmt.Sprintf(
		"\n    <meta name=\"catavor-store-title\" content=\"%s\" data-slug=\"%s\" />",
		html.EscapeString(storeTitle),
		html.EscapeString(cleanSlug),
	))
	return b.String(), "Masuk Pengelola — " + storeTitle
}

func buildStorefrontFilterOGSummary(c *fiber.Ctx) (string, string) {
	typeLabels := map[string]string{
		"physical": "Produk Fisik",
		"food":     "Kuliner & F&B",
		"digital":  "Produk Digital",
		"service":  "Jasa & Layanan",
		"plant":    "Tanaman & Botani",
		"fauna":    "Fauna & Satwa",
		"property":   "Properti & Ruang",
		"automotive": "Otomotif & Kendaraan",
	}
	vals := url.Values{}
	var parts []string

	rawType := strings.ToLower(strings.TrimSpace(c.Query("type")))
	if lbl, ok := typeLabels[rawType]; ok {
		parts = append(parts, lbl)
		vals.Set("type", rawType)
	}
	rawCat := strings.TrimSpace(firstNonEmptyTrimmed(c.Query("cat"), c.Query("class")))
	if rawCat != "" && !strings.EqualFold(rawCat, "all") {
		if len(rawCat) > 60 {
			rawCat = rawCat[:60]
		}
		parts = append(parts, rawCat)
		vals.Set("cat", rawCat)
	}
	rawSub := strings.TrimSpace(firstNonEmptyTrimmed(c.Query("sub"), c.Query("habitat")))
	if rawSub != "" && !strings.EqualFold(rawSub, "all") && !strings.EqualFold(rawSub, "share") && !strings.EqualFold(rawSub, "qrcode") {
		if len(rawSub) > 60 {
			rawSub = rawSub[:60]
		}
		parts = append(parts, rawSub)
		vals.Set("sub", rawSub)
	}
	rawQ := strings.TrimSpace(firstNonEmptyTrimmed(c.Query("q"), c.Query("search")))
	if rawQ != "" {
		if len(rawQ) > 60 {
			rawQ = rawQ[:60]
		}
		parts = append(parts, fmt.Sprintf("Pencarian \"%s\"", rawQ))
		vals.Set("q", rawQ)
	}
	if len(parts) == 0 {
		return "", ""
	}
	return strings.Join(parts, " · "), vals.Encode()
}

func isStorefrontAboutPath(path string) bool {
	trimmed := strings.ToLower(strings.Trim(strings.TrimSpace(path), "/"))
	if trimmed == "" {
		return false
	}
	parts := strings.Split(trimmed, "/")
	last := parts[len(parts)-1]
	return last == "about" || last == "tentang-kami" || last == "tentang" || last == "kontak"
}

// sanitizePreloadImageHref validates a public hero/product image URL for <link rel="preload" as="image">
// while preserving its exact stored string format so React's <img src={...}> hits the browser preload cache.
func sanitizePreloadImageHref(raw string) string {
	clean := strings.TrimSpace(raw)
	if clean == "" || strings.ContainsAny(clean, "\r\n<>\"'\\") {
		return ""
	}
	lower := strings.ToLower(clean)
	if strings.HasPrefix(lower, "data:") || strings.HasPrefix(lower, "blob:") || strings.HasPrefix(lower, "javascript:") {
		return ""
	}
	if strings.Contains(lower, "..") || strings.Contains(lower, "/private/") || strings.HasPrefix(lower, "private/") {
		return ""
	}
	if strings.HasPrefix(clean, "/") && !strings.HasPrefix(clean, "//") {
		return clean
	}
	u, err := url.Parse(clean)
	if err != nil {
		return ""
	}
	scheme := strings.ToLower(u.Scheme)
	if (scheme != "https" && scheme != "http") || u.Host == "" {
		return ""
	}
	return clean
}

// deriveProductCardPreloadHref maps a canonical product WebP URL to its deterministic 480px _thumb.webp
// URL so coverless storefronts preload the exact card thumbnail rendered by SharedPublicProductCard.
func deriveProductCardPreloadHref(raw string) string {
	safe := sanitizePreloadImageHref(raw)
	if safe == "" {
		return ""
	}
	storageKey := services.ExtractStorageKey(safe)
	if storageKey == "" {
		return safe
	}
	thumbKey := services.ProductThumbnailKeyFor(storageKey)
	if thumbKey == "" {
		return safe
	}
	lowerSafe := strings.ToLower(safe)
	idx := strings.Index(lowerSafe, strings.ToLower(storageKey))
	if idx < 0 {
		return safe
	}
	return safe[:idx] + thumbKey + safe[idx+len(storageKey):]
}

func formatRupiahID(amount int64) string {
	if amount <= 0 {
		return "Rp 0"
	}
	digits := strconv.FormatInt(amount, 10)
	n := len(digits)
	if n <= 3 {
		return "Rp " + digits
	}
	var out strings.Builder
	out.WriteString("Rp ")
	rem := n % 3
	if rem > 0 {
		out.WriteString(digits[:rem])
		if rem < n {
			out.WriteByte('.')
		}
	}
	for i := rem; i < n; i += 3 {
		if i > rem {
			out.WriteByte('.')
		}
		out.WriteString(digits[i : i+3])
	}
	return out.String()
}

func resolveStorefrontOGSiteName(plan string, isCustomDomain bool, storeTitle string) string {
	cleanStore := strings.TrimSpace(storeTitle)
	if cleanStore == "" {
		cleanStore = "Catavor"
	}
	normalized := strings.ToLower(strings.TrimSpace(plan))
	if isCustomDomain || normalized == "pro_business" || normalized == "business" || normalized == "enterprise" {
		return cleanStore
	}
	if normalized == "pro_starter" || normalized == "starter" || normalized == "pro" {
		return cleanStore + " · didukung Catavor"
	}
	return "Catavor"
}

func sanitizePublicStoreThemeToken(raw string) string {
	return services.SanitizePublicStoreThemeToken(raw)
}

func resolveSPAOrigin(c *fiber.Ctx, cfg *config.Config, customResolved *services.ResolvedCustomDomain) string {
	if customResolved != nil && strings.TrimSpace(customResolved.CustomDomain) != "" {
		return "https://" + strings.ToLower(strings.TrimSpace(customResolved.CustomDomain))
	}
	if reqHost := strings.TrimSpace(string(c.Request().Host())); reqHost != "" && !strings.ContainsAny(reqHost, " \t\r\n/@\\?#") {
		hostOnly := services.ResolveRequestHost(reqHost, c.Hostname())
		if strings.HasPrefix(hostOnly, "127.") || hostOnly == "localhost" || hostOnly == "::1" {
			proto := c.Protocol()
			if proto != "http" && proto != "https" {
				proto = "http"
			}
			return proto + "://" + reqHost
		}
		if cfg != nil && strings.TrimSpace(cfg.AppURL) != "" {
			return strings.TrimRight(strings.TrimSpace(cfg.AppURL), "/")
		}
		if services.IsPlatformHost(hostOnly, cfg) {
			return "https://" + reqHost
		}
	}
	if cfg != nil && strings.TrimSpace(cfg.AppURL) != "" {
		return strings.TrimRight(strings.TrimSpace(cfg.AppURL), "/")
	}
	return "https://catavor.com"
}

func sanitizeOGImageURL(raw string, origin string) string {
	clean := strings.TrimSpace(raw)
	if clean == "" || strings.ContainsAny(clean, "\r\n<>\"'") {
		return ""
	}
	if strings.HasPrefix(clean, "/") && !strings.HasPrefix(clean, "//") {
		return strings.TrimRight(origin, "/") + clean
	}
	u, err := url.Parse(clean)
	if err != nil {
		return ""
	}
	scheme := strings.ToLower(u.Scheme)
	if (scheme != "https" && scheme != "http") || u.Host == "" {
		return ""
	}
	return u.String()
}

func firstNonEmptyTrimmed(values ...string) string {
	for _, v := range values {
		clean := strings.TrimSpace(v)
		if clean != "" {
			clean = strings.Join(strings.Fields(clean), " ")
			return clean
		}
	}
	return ""
}

func resolveIndexHTML(distDir string) string {
	if distDir == "" {
		return ""
	}

	cleanDir := filepath.Clean(distDir)
	base := filepath.Base(cleanDir) // "desktop", "tablet", or "mobile"

	candidates := []string{
		filepath.Join(cleanDir, "index.html"),
		filepath.Join(".", cleanDir, "index.html"),
		filepath.Join("..", cleanDir, "index.html"),
		filepath.Join("public", base, "index.html"),
		filepath.Join(".", "public", base, "index.html"),
		filepath.Join("..", "public", base, "index.html"),
	}

	for _, p := range candidates {
		if fi, err := os.Stat(p); err == nil && !fi.IsDir() {
			abs, err := filepath.Abs(p)
			if err == nil {
				return abs
			}
			return p
		}
	}
	return ""
}
