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
	"catavor-backend/internal/security"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestServeSPA_ConditionalLCPHeroPreload(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.User{}, &models.Store{}, &models.Product{}, &models.Setting{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	distDir := t.TempDir()
	baseHTML := `<!doctype html><html><head><title>Catavor</title></head><body><div id="root"></div></body></html>`
	for _, sub := range []string{"desktop", "tablet", "mobile"} {
		dir := filepath.Join(distDir, sub)
		if err := os.MkdirAll(dir, 0o755); err != nil {
			t.Fatalf("mkdir %s: %v", sub, err)
		}
		if err := os.WriteFile(filepath.Join(dir, "index.html"), []byte(baseHTML), 0o644); err != nil {
			t.Fatalf("write index.html: %v", err)
		}
	}

	cfg := &config.Config{
		AppEnv:         "production",
		AppURL:         "https://catavor.com",
		DesktopDistDir: filepath.Join(distDir, "desktop"),
		TabletDistDir:  filepath.Join(distDir, "tablet"),
		MobileDistDir:  filepath.Join(distDir, "mobile"),
	}

	owner := models.User{Name: "LCP Owner", Email: "lcp-owner@test.com", PlatformRole: "merchant"}
	if err := db.Create(&owner).Error; err != nil {
		t.Fatalf("create owner: %v", err)
	}

	coverStore := models.Store{
		UserID:         owner.ID,
		Slug:           "lcp-cover-store",
		StoreTitle:     "LCP Cover Store",
		StoreCoverURL:  "https://catavor.com/storage/stores/1/branding/2026/12/hero-cover.webp",
		DormancyStatus: "active",
	}
	if err := db.Create(&coverStore).Error; err != nil {
		t.Fatalf("create coverStore: %v", err)
	}

	prodOnCover := models.Product{
		StoreID:  coverStore.ID,
		Name:     "Hero Item Detail",
		Price:    security.MoneyFromRupiah(250000),
		ImageURL: "https://catavor.com/storage/stores/1/products/2026/12/detail-hero.webp",
		IsActive: true,
	}
	if err := db.Create(&prodOnCover).Error; err != nil {
		t.Fatalf("create prodOnCover: %v", err)
	}

	coverlessStore := models.Store{
		UserID:         owner.ID,
		Slug:           "lcp-nocover-store",
		StoreTitle:     "LCP Coverless Store",
		StoreCoverURL:  "",
		DormancyStatus: "active",
	}
	if err := db.Create(&coverlessStore).Error; err != nil {
		t.Fatalf("create coverlessStore: %v", err)
	}
	prodNoCover := models.Product{
		StoreID:  coverlessStore.ID,
		Name:     "First Card Item",
		Price:    security.MoneyFromRupiah(150000),
		ImageURL: "/storage/stores/2/products/2026/12/first-card.webp",
		IsActive: true,
	}
	if err := db.Create(&prodNoCover).Error; err != nil {
		t.Fatalf("create prodNoCover: %v", err)
	}

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	spa := NewSPAHandler(cfg, db)
	app.Get("/*", spa.ServeSPA)

	fetchHTML := func(target string) string {
		t.Helper()
		req := httptest.NewRequest(http.MethodGet, target, nil)
		req.Host = "catavor.com"
		req.Header.Set("Host", "catavor.com")
		req.Header.Set("User-Agent", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148")
		resp, err := app.Test(req, 5000)
		if err != nil {
			t.Fatalf("GET %s: %v", target, err)
		}
		defer resp.Body.Close()
		b, _ := io.ReadAll(resp.Body)
		return string(b)
	}

	// 1. Store WITH cover -> preloads exact store cover banner with fetchpriority="high"
	coverHTML := fetchHTML("/lcp-cover-store")
	wantCoverPreload := `<link rel="preload" as="image" href="https://catavor.com/storage/stores/1/branding/2026/12/hero-cover.webp" fetchpriority="high" data-catavor-lcp-preload="server" />`
	if !strings.Contains(coverHTML, wantCoverPreload) {
		t.Fatalf("expected cover preload link %q in HTML, got:\n%s", wantCoverPreload, coverHTML)
	}

	// 2. Product detail (?item=<id>) -> preloads FULL product hero image (not cover, not _thumb.webp)
	detailHTML := fetchHTML("/lcp-cover-store?item=1")
	wantDetailPreload := `<link rel="preload" as="image" href="https://catavor.com/storage/stores/1/products/2026/12/detail-hero.webp" fetchpriority="high" data-catavor-lcp-preload="server" />`
	if !strings.Contains(detailHTML, wantDetailPreload) {
		t.Fatalf("expected product hero preload link %q in HTML, got:\n%s", wantDetailPreload, detailHTML)
	}
	if strings.Contains(detailHTML, `hero-cover.webp" fetchpriority="high"`) {
		t.Fatalf("product detail route must not preload store cover banner")
	}

	// 3. Coverless store -> preloads 1st visible product card 480px _thumb.webp
	noCoverHTML := fetchHTML("/lcp-nocover-store")
	wantCardPreload := `<link rel="preload" as="image" href="/storage/stores/2/products/2026/12/first-card_thumb.webp" fetchpriority="high" data-catavor-lcp-preload="server" />`
	if !strings.Contains(noCoverHTML, wantCardPreload) {
		t.Fatalf("expected coverless card thumbnail preload %q in HTML, got:\n%s", wantCardPreload, noCoverHTML)
	}

	// 4. Store About sub-route -> does NOT inject unused catalog cover preload
	aboutHTML := fetchHTML("/lcp-cover-store/about")
	if strings.Contains(aboutHTML, `rel="preload" as="image"`) {
		t.Fatalf("about sub-route should not preload catalog cover banner: %s", aboutHTML)
	}

	// 5. Private admin route -> ZERO preload injected
	adminHTML := fetchHTML("/lcp-cover-store/admin")
	if strings.Contains(adminHTML, `rel="preload" as="image"`) {
		t.Fatalf("admin route must not inject storefront preload: %s", adminHTML)
	}

	// 6. Sanitizer rejects unsafe/private URLs
	for _, bad := range []string{"", "javascript:alert(1)", "data:image/png;base64,AAA", "blob:https://catavor.com/1", "/storage/private/stores/1/billing/proof.webp", "//evil.com/x.webp", "/storage/../etc/passwd"} {
		if got := sanitizePreloadImageHref(bad); got != "" {
			t.Fatalf("sanitizePreloadImageHref(%q) = %q, want empty", bad, got)
		}
	}
}
