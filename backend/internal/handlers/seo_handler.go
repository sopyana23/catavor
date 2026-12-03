package handlers

import (
	"fmt"
	"html"
	"strings"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

// SEOHandler serves machine-readable /robots.txt and dynamic /sitemap.xml
// for search engine and Google AdSense crawlers.
type SEOHandler struct {
	cfg *config.Config
	db  *gorm.DB
}

func NewSEOHandler(cfg *config.Config, db *gorm.DB) *SEOHandler {
	return &SEOHandler{cfg: cfg, db: db}
}

func (h *SEOHandler) resolveHostAndOrigin(c *fiber.Ctx) (isCustomHost bool, customResolved *services.ResolvedCustomDomain, origin string) {
	host := services.ResolveRequestHost(string(c.Request().Host()), c.Hostname())
	isCustomHost = h.cfg != nil && !services.IsPlatformHost(host, h.cfg)
	if isCustomHost {
		customResolved, _ = services.ResolveActiveStoreByCustomDomain(h.db, h.cfg, host)
	}
	origin = resolveSPAOrigin(c, h.cfg, customResolved)
	return isCustomHost, customResolved, strings.TrimRight(origin, "/")
}

// GetRobotsTxt serves /robots.txt tailored to platform host or verified custom domain.
func (h *SEOHandler) GetRobotsTxt(c *fiber.Ctx) error {
	isCustomHost, customResolved, origin := h.resolveHostAndOrigin(c)
	c.Set("Content-Type", "text/plain; charset=utf-8")
	c.Set("X-Content-Type-Options", "nosniff")

	if isCustomHost && customResolved == nil {
		c.Set("Cache-Control", "no-store")
		return c.SendString("User-agent: *\nDisallow: /\n")
	}

	c.Set("Cache-Control", "public, max-age=3600")
	var b strings.Builder
	b.WriteString("User-agent: *\n")
	b.WriteString("Allow: /\n")
	b.WriteString("Disallow: /api/\n")
	b.WriteString("Disallow: /sanctum/\n")
	b.WriteString("Disallow: /admin\n")
	b.WriteString("Disallow: /admin/\n")
	b.WriteString("Disallow: /dashboard\n")
	b.WriteString("Disallow: /checkout\n")
	b.WriteString("Disallow: /login\n")
	b.WriteString("Disallow: /register\n")
	b.WriteString("Disallow: /forgot-password\n")
	b.WriteString("Disallow: /reset-password\n")
	b.WriteString("Disallow: /platform\n")
	b.WriteString("Disallow: /ops\n")
	b.WriteString("Disallow: /catalogs\n")
	b.WriteString("Disallow: /select-catalog\n\n")
	b.WriteString("User-agent: Mediapartners-Google\n")
	b.WriteString("Allow: /\n\n")
	b.WriteString(fmt.Sprintf("Sitemap: %s/sitemap.xml\n", origin))
	return c.SendString(b.String())
}

// GetSitemapXML serves dynamic XML sitemap for platform public routes and active storefronts.
func (h *SEOHandler) GetSitemapXML(c *fiber.Ctx) error {
	isCustomHost, customResolved, origin := h.resolveHostAndOrigin(c)
	c.Set("X-Content-Type-Options", "nosniff")

	if isCustomHost && customResolved == nil {
		c.Set("Content-Type", "application/xml; charset=utf-8")
		c.Set("Cache-Control", "no-store")
		return c.Status(fiber.StatusNotFound).SendString(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>`)
	}

	type sitemapEntry struct {
		loc        string
		lastmod    string
		changefreq string
		priority   string
	}

	var entries []sitemapEntry
	today := time.Now().UTC().Format("2006-01-02")

	if isCustomHost && customResolved != nil {
		entries = append(entries, sitemapEntry{
			loc:        origin + "/",
			lastmod:    today,
			changefreq: "daily",
			priority:   "1.0",
		})
	} else {
		staticPlatformRoutes := []struct {
			path     string
			freq     string
			priority string
		}{
			{"/", "daily", "1.0"},
			{"/tentang-kami", "monthly", "0.8"},
			{"/kontak", "monthly", "0.8"},
			{"/bantuan", "weekly", "0.8"},
			{"/terms", "monthly", "0.5"},
			{"/privacy", "monthly", "0.5"},
			{"/acceptable-use", "monthly", "0.5"},
			{"/barang-terlarang", "monthly", "0.5"},
			{"/ketentuan-langganan", "monthly", "0.5"},
			{"/pedoman-transaksi", "monthly", "0.5"},
			{"/standar-moderasi", "monthly", "0.5"},
		}
		for _, r := range staticPlatformRoutes {
			loc := origin + r.path
			if r.path == "/" {
				loc = origin + "/"
			}
			entries = append(entries, sitemapEntry{
				loc:        loc,
				lastmod:    today,
				changefreq: r.freq,
				priority:   r.priority,
			})
		}

		if h.db != nil {
			var stores []models.Store
			if err := h.db.Model(&models.Store{}).
				Select("slug, updated_at").
				Where("is_suspended = ? AND is_blacklisted = ? AND (dormancy_status IS NULL OR dormancy_status NOT IN ?)", false, false, []string{"suspended", "banned", "purged"}).
				Order("updated_at DESC").
				Limit(1000).
				Find(&stores).Error; err == nil {
				for _, s := range stores {
					slug := strings.ToLower(strings.TrimSpace(s.Slug))
					if slug == "" || spaReservedSegments[slug] {
						continue
					}
					lastmod := today
					if !s.UpdatedAt.IsZero() {
						lastmod = s.UpdatedAt.UTC().Format("2006-01-02")
					}
					entries = append(entries, sitemapEntry{
						loc:        origin + "/" + slug,
						lastmod:    lastmod,
						changefreq: "daily",
						priority:   "0.7",
					})
				}
			}
		}
	}

	var b strings.Builder
	b.WriteString(`<?xml version="1.0" encoding="UTF-8"?>` + "\n")
	b.WriteString(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` + "\n")
	for _, e := range entries {
		b.WriteString("  <url>\n")
		b.WriteString("    <loc>" + html.EscapeString(e.loc) + "</loc>\n")
		if e.lastmod != "" {
			b.WriteString("    <lastmod>" + html.EscapeString(e.lastmod) + "</lastmod>\n")
		}
		if e.changefreq != "" {
			b.WriteString("    <changefreq>" + html.EscapeString(e.changefreq) + "</changefreq>\n")
		}
		if e.priority != "" {
			b.WriteString("    <priority>" + html.EscapeString(e.priority) + "</priority>\n")
		}
		b.WriteString("  </url>\n")
	}
	b.WriteString("</urlset>\n")

	c.Set("Content-Type", "application/xml; charset=utf-8")
	c.Set("Cache-Control", "public, max-age=900")
	return c.SendString(b.String())
}
