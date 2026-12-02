package handlers

import (
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestSEOHandler_RobotsAndSitemap(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file:TestSEOHandler?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.User{}, &models.Store{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	db.Exec("DELETE FROM stores")

	stores := []models.Store{
		{UserID: 1, Slug: "toko-aktif", StoreTitle: "Toko Aktif", DormancyStatus: "active", IsSuspended: false, IsBlacklisted: false},
		{UserID: 2, Slug: "toko-suspend", StoreTitle: "Toko Suspend", DormancyStatus: "suspended", IsSuspended: true, IsBlacklisted: false},
		{UserID: 3, Slug: "toko-blacklist", StoreTitle: "Toko Blacklist", DormancyStatus: "active", IsSuspended: false, IsBlacklisted: true},
	}
	for _, s := range stores {
		if err := db.Create(&s).Error; err != nil {
			t.Fatalf("create store %s: %v", s.Slug, err)
		}
	}

	cfg := &config.Config{AppURL: "https://catavor.com"}
	seo := NewSEOHandler(cfg, db)
	spa := NewSPAHandler(cfg, db)

	app := fiber.New()
	app.Get("/robots.txt", seo.GetRobotsTxt)
	app.Get("/sitemap.xml", seo.GetSitemapXML)
	app.Get("/*", spa.ServeSPA)

	// 1. /robots.txt
	rReq := httptest.NewRequest(http.MethodGet, "/robots.txt", nil)
	rReq.Host = "catavor.com"
	rResp, err := app.Test(rReq, -1)
	if err != nil {
		t.Fatalf("GET /robots.txt err=%v", err)
	}
	if rResp.StatusCode != http.StatusOK {
		t.Fatalf("GET /robots.txt failed: status=%d", rResp.StatusCode)
	}
	rBytes, _ := io.ReadAll(rResp.Body)
	rBody := string(rBytes)
	if ct := rResp.Header.Get("Content-Type"); !strings.Contains(ct, "text/plain") {
		t.Fatalf("/robots.txt Content-Type=%q, want text/plain", ct)
	}
	if !strings.Contains(rBody, "User-agent: Mediapartners-Google") || !strings.Contains(rBody, "Sitemap: https://catavor.com/sitemap.xml") {
		t.Fatalf("/robots.txt missing Mediapartners-Google or Sitemap: %s", rBody)
	}
	if !strings.Contains(rBody, "Disallow: /admin") || !strings.Contains(rBody, "Disallow: /api/") {
		t.Fatalf("/robots.txt missing admin/api disallow: %s", rBody)
	}

	// 2. /sitemap.xml
	sReq := httptest.NewRequest(http.MethodGet, "/sitemap.xml", nil)
	sReq.Host = "catavor.com"
	sResp, err := app.Test(sReq, -1)
	if err != nil {
		t.Fatalf("GET /sitemap.xml err=%v", err)
	}
	if sResp.StatusCode != http.StatusOK {
		t.Fatalf("GET /sitemap.xml failed: status=%d", sResp.StatusCode)
	}
	sBytes, _ := io.ReadAll(sResp.Body)
	sBody := string(sBytes)
	if ct := sResp.Header.Get("Content-Type"); !strings.Contains(ct, "application/xml") {
		t.Fatalf("/sitemap.xml Content-Type=%q, want application/xml", ct)
	}
	for _, want := range []string{
		"<loc>https://catavor.com/</loc>",
		"<loc>https://catavor.com/tentang-kami</loc>",
		"<loc>https://catavor.com/kontak</loc>",
		"<loc>https://catavor.com/bantuan</loc>",
		"<loc>https://catavor.com/terms</loc>",
		"<loc>https://catavor.com/privacy</loc>",
		"<loc>https://catavor.com/toko-aktif</loc>",
	} {
		if !strings.Contains(sBody, want) {
			t.Fatalf("/sitemap.xml missing %q", want)
		}
	}
	for _, forbid := range []string{"toko-suspend", "toko-blacklist"} {
		if strings.Contains(sBody, forbid) {
			t.Fatalf("/sitemap.xml must exclude %q", forbid)
		}
	}

	// 3. /about and /contact aliases redirect permanently to canonical paths
	for alias, canonical := range map[string]string{
		"/about":   "/tentang-kami",
		"/tentang": "/tentang-kami",
		"/contact": "/kontak",
	} {
		aReq := httptest.NewRequest(http.MethodGet, alias, nil)
		aResp, _ := app.Test(aReq, -1)
		if aResp.StatusCode != fiber.StatusMovedPermanently || aResp.Header.Get("Location") != canonical {
			t.Fatalf("GET %q got (%d, %q), want (301, %q)", alias, aResp.StatusCode, aResp.Header.Get("Location"), canonical)
		}
	}
}
