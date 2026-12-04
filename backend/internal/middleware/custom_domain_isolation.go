package middleware

import (
	"strings"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/limiter"
	"gorm.io/gorm"
)

// customDomainPublicStorefrontPrefixes adalah daftar prefix API yang diizinkan
// diakses melalui host custom domain toko (hanya untuk kebutuhan etalase publik).
var customDomainPublicStorefrontPrefixes = []string{
	"/api/domain/resolve",
	"/api/products",
	"/api/categories",
	"/api/master-categories",
	"/api/settings",
	"/api/policies",
	"/api/reports",
	"/api/faqs",
	"/api/public/faqs",
	"/api/safe-domains",
	"/api/public/safe-domains",
	"/api/analytics/track",
	"/api/telemetry/search",
	"/api/client-logs",
	"/api/showcase",
	"/api/public/showcase",
	"/api/ads/click",
	"/api/public/ads/click",
	"/api/ads/impressions/batch",
	"/api/public/ads/impressions/batch",
}

var customDomainPublicStorefrontPostPrefixes = []string{
	"/api/reports",
	"/api/analytics/track",
	"/api/telemetry/search",
	"/api/client-logs",
	"/api/ads/click",
	"/api/public/ads/click",
	"/api/ads/impressions/batch",
	"/api/public/ads/impressions/batch",
}

func isAllowedPublicCustomDomainAPI(lowerPath string) bool {
	if lowerPath == "/api/u" || strings.HasPrefix(lowerPath, "/api/u/") {
		return true
	}
	for _, prefix := range customDomainPublicStorefrontPrefixes {
		if lowerPath == prefix || strings.HasPrefix(lowerPath, prefix+"/") {
			return true
		}
	}
	return false
}

func isAllowedPublicCustomDomainMethod(method, lowerPath string) bool {
	switch strings.ToUpper(strings.TrimSpace(method)) {
	case fiber.MethodGet, fiber.MethodHead, fiber.MethodOptions:
		return true
	case fiber.MethodPost:
		for _, prefix := range customDomainPublicStorefrontPostPrefixes {
			if lowerPath == prefix || strings.HasPrefix(lowerPath, prefix+"/") {
				return true
			}
		}
		return false
	default:
		return false
	}
}

// CustomDomainTenantIsolation mengisolasi host custom domain dari seluruh endpoint
// autentikasi, panel admin, platform ops, dan lintas-toko agar permintaan ke
// custom domain hanya dapat membaca etalase milik pemilik domain terverifikasi.
func CustomDomainTenantIsolation(db *gorm.DB, cfg *config.Config) fiber.Handler {
	return func(c *fiber.Ctx) error {
		host := services.ResolveRequestHost(string(c.Request().Host()), c.Hostname())
		if host == "" || services.IsPlatformHost(host, cfg) {
			return c.Next()
		}

		lowerPath := strings.ToLower(strings.TrimRight(c.Path(), "/"))
		if lowerPath == "" {
			lowerPath = "/"
		}

		// Endpoint /api/domain/resolve mengembalikan status domain kustom terstruktur (404 jika nonaktif).
		if lowerPath == "/api/domain/resolve" {
			return c.Next()
		}

		// Tolak seluruh endpoint sensitif platform/auth/admin/billing/multi-store pada host custom domain.
		if !isAllowedPublicCustomDomainAPI(lowerPath) ||
			lowerPath == "/api/products/export" ||
			lowerPath == "/api/settings/policy-audit-logs" {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"code":    "CUSTOM_DOMAIN_ENDPOINT_RESTRICTED",
				"message": "Endpoint ini hanya dapat diakses melalui domain resmi platform.",
			})
		}

		if !isAllowedPublicCustomDomainMethod(c.Method(), lowerPath) {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"code":    "CUSTOM_DOMAIN_METHOD_RESTRICTED",
				"message": "Metode permintaan ini tidak diizinkan melalui custom domain etalase.",
			})
		}

		resolved, err := services.ResolveActiveStoreByCustomDomain(db, cfg, host)
		if err != nil || resolved == nil || strings.TrimSpace(resolved.StoreSlug) == "" {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"code":    "CUSTOM_DOMAIN_NOT_FOUND",
				"message": "Custom domain tidak aktif atau belum terverifikasi.",
			})
		}

		expectedSlug := strings.ToLower(strings.TrimSpace(resolved.StoreSlug))
		c.Locals("custom_domain_store_id", resolved.StoreID)
		c.Locals("custom_domain_store_slug", expectedSlug)

		// Wajibkan /api/u/:slug dan filter produk hanya merujuk ke toko pemilik domain.
		if strings.HasPrefix(lowerPath, "/api/u/") {
			rest := strings.TrimPrefix(lowerPath, "/api/u/")
			seg := rest
			if idx := strings.IndexByte(rest, '/'); idx >= 0 {
				seg = rest[:idx]
			}
			if seg == "" || !strings.EqualFold(seg, expectedSlug) {
				return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
					"success": false,
					"code":    "CUSTOM_DOMAIN_TENANT_MISMATCH",
					"message": "Akses katalog toko lain tidak diizinkan melalui custom domain ini.",
				})
			}
		}

		// Tolak manipulasi parameter slug milik tenant lain pada /api/products atau /api/categories.
		for _, candidateSlug := range []string{
			c.Query("slug"),
			c.Query("store_slug"),
			c.Get("X-Store-Slug"),
		} {
			trimmed := strings.TrimSpace(candidateSlug)
			if trimmed != "" && !strings.EqualFold(trimmed, expectedSlug) {
				return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
					"success": false,
					"code":    "CUSTOM_DOMAIN_TENANT_MISMATCH",
					"message": "Parameter toko tidak sesuai dengan pemilik custom domain ini.",
				})
			}
		}

		return c.Next()
	}
}

// CustomDomainSPARateLimiter membatasi burst traffic non-API (HTML/SPA) yang masuk
// langsung ke blok :443 custom domain tanpa melewati proteksi WAF Cloudflare.
func CustomDomainSPARateLimiter(cfg *config.Config) fiber.Handler {
	return limiter.New(limiter.Config{
		Storage:    database.GetRateLimiterStorage(),
		Max:        120,
		Expiration: 1 * time.Minute,
		KeyGenerator: func(c *fiber.Ctx) string {
			host := services.ResolveRequestHost(string(c.Request().Host()), c.Hostname())
			return canonicalRateLimitIP(c.IP()) + "_cd_spa_" + host
		},
		Next: func(c *fiber.Ctx) bool {
			host := services.ResolveRequestHost(string(c.Request().Host()), c.Hostname())
			return host == "" || services.IsPlatformHost(host, cfg)
		},
		LimitReached: func(c *fiber.Ctx) error {
			return c.Status(fiber.StatusTooManyRequests).SendString("Terlalu banyak permintaan ke etalase ini. Harap tunggu sebentar.")
		},
	})
}
