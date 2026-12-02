package handlers

import (
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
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

func TestServeSPA_DynamicMetaPerPublicRoute(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file:TestServeSPAMeta?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.User{}, &models.Store{}, &models.Setting{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	db.Exec("DELETE FROM stores")
	db.Exec("DELETE FROM settings")
	InvalidateSPAPlatformBrandingCache()

	if err := db.Create(&models.Store{
		UserID:         1,
		Slug:           "toko-aktif",
		StoreTitle:     "Toko $100 Aktif",
		StoreSlogan:    "Promo mulai $10 hemat & cepat",
		DormancyStatus: "active",
	}).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}

	tmpDir := t.TempDir()
	for _, sub := range []string{"desktop", "tablet", "mobile"} {
		dir := filepath.Join(tmpDir, sub)
		if err := os.MkdirAll(dir, 0o755); err != nil {
			t.Fatalf("mkdir %s: %v", sub, err)
		}
		htmlContent := "<!doctype html><html><head><meta charset=\"utf-8\"><link rel=\"icon\" href=\"/logo.png\" /><title>Catavor Default</title></head><body><div id=\"root\"></div></body></html>"
		if err := os.WriteFile(filepath.Join(dir, "index.html"), []byte(htmlContent), 0o644); err != nil {
			t.Fatalf("write index %s: %v", sub, err)
		}
	}

	cfg := &config.Config{
		AppURL:         "https://catavor.com",
		DesktopDistDir: filepath.Join(tmpDir, "desktop"),
		TabletDistDir:  filepath.Join(tmpDir, "tablet"),
		MobileDistDir:  filepath.Join(tmpDir, "mobile"),
	}
	spa := NewSPAHandler(cfg, db)
	app := fiber.New()
	app.Get("/*", spa.ServeSPA)

	cases := []struct {
		path          string
		wantTitlePart string
		wantCanonical string
		wantOGType    string
	}{
		{"/", "<title>Catavor — Platform Katalog Produk Digital", `<link rel="canonical" href="https://catavor.com/" />`, "website"},
		{"/tentang-kami", "<title>Tentang Kami — Catavor | Sopyana Group</title>", `<link rel="canonical" href="https://catavor.com/tentang-kami" />`, "website"},
		{"/kontak", "<title>Kontak Resmi — Catavor</title>", `<link rel="canonical" href="https://catavor.com/kontak" />`, "website"},
		{"/bantuan", "<title>Pusat Bantuan &amp; FAQ — Catavor</title>", `<link rel="canonical" href="https://catavor.com/bantuan" />`, "website"},
		{"/help", "<title>Pusat Bantuan &amp; FAQ — Catavor</title>", `<link rel="canonical" href="https://catavor.com/bantuan" />`, "website"},
		{"/terms", "<title>Syarat &amp; Ketentuan — Catavor</title>", `<link rel="canonical" href="https://catavor.com/terms" />`, "website"},
		{"/privacy", "<title>Kebijakan Privasi — Catavor</title>", `<link rel="canonical" href="https://catavor.com/privacy" />`, "website"},
		{"/acceptable-use", "<title>Ketentuan Penggunaan yang Wajar — Catavor</title>", `<link rel="canonical" href="https://catavor.com/acceptable-use" />`, "website"},
		{"/barang-terlarang", "<title>Daftar Barang &amp; Jasa Terlarang — Catavor</title>", `<link rel="canonical" href="https://catavor.com/barang-terlarang" />`, "website"},
		{"/ketentuan-langganan", "<title>Ketentuan Paket &amp; Langganan — Catavor</title>", `<link rel="canonical" href="https://catavor.com/ketentuan-langganan" />`, "website"},
		{"/pedoman-transaksi", "<title>Pedoman Transaksi Aman &amp; Rekber — Catavor</title>", `<link rel="canonical" href="https://catavor.com/pedoman-transaksi" />`, "website"},
		{"/standar-moderasi", "<title>Standar Moderasi &amp; Pelaporan Konten — Catavor</title>", `<link rel="canonical" href="https://catavor.com/standar-moderasi" />`, "website"},
		{"/toko-aktif", "<title>Toko $100 Aktif — Katalog Digital</title>", `content="https://catavor.com/toko-aktif"`, "website"},
	}

	for _, tc := range cases {
		req := httptest.NewRequest(http.MethodGet, tc.path, nil)
		req.Host = "catavor.com"
		resp, err := app.Test(req, -1)
		if err != nil {
			t.Fatalf("GET %q err=%v", tc.path, err)
		}
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("GET %q status=%d, want 200", tc.path, resp.StatusCode)
		}
		raw, _ := io.ReadAll(resp.Body)
		body := string(raw)
		if !strings.Contains(body, tc.wantTitlePart) {
			t.Fatalf("GET %q missing title %q in head", tc.path, tc.wantTitlePart)
		}
		if !strings.Contains(body, `<meta name="description" content="`) {
			t.Fatalf("GET %q missing meta description", tc.path)
		}
		if !strings.Contains(body, tc.wantCanonical) {
			t.Fatalf("GET %q missing canonical/url marker %q", tc.path, tc.wantCanonical)
		}
		if !strings.Contains(body, `content="`+tc.wantOGType+`"`) {
			t.Fatalf("GET %q missing og:type=%q", tc.path, tc.wantOGType)
		}
		if tc.path == "/toko-aktif" && !strings.Contains(body, "Promo mulai $10 hemat") {
			t.Fatalf("GET /toko-aktif failed literal $ preservation in meta description: %s", body)
		}
	}
}
