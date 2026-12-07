package handlers

import (
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"catavor-backend/internal/models"

	"github.com/gofiber/fiber/v2"
	"gorm.io/datatypes"
)

func TestResolveIndexHTML_Isolation(t *testing.T) {
	// 1. Mobile isolation test
	mobileResolved := resolveIndexHTML("public/mobile")
	if mobileResolved != "" {
		clean := filepath.ToSlash(mobileResolved)
		if !strings.HasSuffix(clean, "/mobile/index.html") && !strings.HasSuffix(clean, "mobile/index.html") {
			t.Errorf("Expected mobile index.html path, got: %s", mobileResolved)
		}
		if strings.Contains(clean, "/desktop/") {
			t.Errorf("CRITICAL BUG: resolveIndexHTML for mobile leaked into desktop: %s", mobileResolved)
		}
	}

	// 2. Tablet isolation test
	tabletResolved := resolveIndexHTML("public/tablet")
	if tabletResolved != "" {
		clean := filepath.ToSlash(tabletResolved)
		if !strings.HasSuffix(clean, "/tablet/index.html") && !strings.HasSuffix(clean, "tablet/index.html") {
			t.Errorf("Expected tablet index.html path, got: %s", tabletResolved)
		}
		if strings.Contains(clean, "/desktop/") {
			t.Errorf("CRITICAL BUG: resolveIndexHTML for tablet leaked into desktop: %s", tabletResolved)
		}
	}

	// 3. Desktop isolation test
	desktopResolved := resolveIndexHTML("public/desktop")
	if desktopResolved != "" {
		clean := filepath.ToSlash(desktopResolved)
		if !strings.HasSuffix(clean, "/desktop/index.html") && !strings.HasSuffix(clean, "desktop/index.html") {
			t.Errorf("Expected desktop index.html path, got: %s", desktopResolved)
		}
	}

	// 4. Empty path returns empty
	emptyResolved := resolveIndexHTML("")
	if emptyResolved != "" {
		t.Errorf("Expected empty string for empty input, got: %s", emptyResolved)
	}
}

func TestSPAHandler_StoreThemeMetaInjection_PublicVsAdminIsolation(t *testing.T) {
	db := newTestDB(t)
	cfg := testCfg()
	tmpDir := t.TempDir()
	desktopDir := filepath.Join(tmpDir, "desktop")
	if err := os.MkdirAll(desktopDir, 0755); err != nil {
		t.Fatalf("mkdir desktopDir: %v", err)
	}
	if err := os.WriteFile(
		filepath.Join(desktopDir, "index.html"),
		[]byte("<!doctype html><html><head><title>Catavor</title></head><body><div id=\"root\"></div></body></html>"),
		0644,
	); err != nil {
		t.Fatalf("write index.html: %v", err)
	}
	cfg.AppURL = "https://catavor.com"
	cfg.PlatformDomains = []string{"catavor.com"}
	cfg.DesktopDistDir = desktopDir
	cfg.TabletDistDir = desktopDir
	cfg.MobileDistDir = desktopDir

	mustCreate(t, db, &models.Store{
		UserID:         101,
		Slug:           "toko-cyber",
		StoreTitle:     "Toko Cyber",
		StoreTheme:     "cyberpunk",
		DormancyStatus: "active",
	})
	mustCreate(t, db, &models.Store{
		UserID:         102,
		Slug:           "toko-invalid",
		StoreTitle:     "Toko Invalid Theme",
		StoreTheme:     "admin-dark",
		DormancyStatus: "active",
	})
	mustCreate(t, db, &models.Store{
		UserID:         103,
		Slug:           "toko-atelier",
		StoreTitle:     "Atelier Studio",
		StoreTheme:     "atelier",
		StoreLogoURL:   "/storage/stores/103/atelier-logo.webp",
		DormancyStatus: "active",
	})
	mustCreate(t, db, &models.Store{
		UserID:         104,
		Slug:           "toko-velvet",
		StoreTitle:     "Velvet House",
		StoreTheme:     "velvet",
		ThemeConfig:    datatypes.JSON([]byte(`{"template_id":"oxblood-velvet","palette":"velvet","accent_color":"#e0869a","font_pairing":"artisanal","surface_style":"sharp","hero_layout":"centered","card_ratio":"portrait","card_density":"clean"}`)),
		DormancyStatus: "active",
	})

	spaHandler := NewSPAHandler(cfg, db)
	app := fiber.New()
	app.Get("/*", spaHandler.ServeSPA)

	// 1. Public storefront route injects sanitized store theme meta tag (legacy cyberpunk migrates safely to velvet)
	reqPub := httptest.NewRequest(http.MethodGet, "/toko-cyber", nil)
	reqPub.Host = "catavor.com"
	respPub, err := app.Test(reqPub)
	if err != nil {
		t.Fatalf("public request failed: %v", err)
	}
	bodyPubBytes, _ := io.ReadAll(respPub.Body)
	bodyPub := string(bodyPubBytes)
	expectedMeta := `<meta name="catavor-store-theme" content="velvet" data-slug="toko-cyber" />`
	if !strings.Contains(bodyPub, expectedMeta) {
		t.Fatalf("expected public HTML to contain %s, got:\n%s", expectedMeta, bodyPub)
	}

	// 2. Merchant Admin route MUST NOT inject public store theme meta tag
	reqAdmin := httptest.NewRequest(http.MethodGet, "/toko-cyber/admin/items", nil)
	reqAdmin.Host = "catavor.com"
	respAdmin, err := app.Test(reqAdmin)
	if err != nil {
		t.Fatalf("admin request failed: %v", err)
	}
	bodyAdminBytes, _ := io.ReadAll(respAdmin.Body)
	bodyAdmin := string(bodyAdminBytes)
	if strings.Contains(bodyAdmin, `catavor-store-theme`) {
		t.Fatalf("merchant admin HTML MUST NOT contain catavor-store-theme meta, got:\n%s", bodyAdmin)
	}

	// 3. Invalid or admin-only theme value in DB falls back safely to 'navy'
	reqFallback := httptest.NewRequest(http.MethodGet, "/toko-invalid", nil)
	reqFallback.Host = "catavor.com"
	respFallback, err := app.Test(reqFallback)
	if err != nil {
		t.Fatalf("fallback request failed: %v", err)
	}
	bodyFallbackBytes, _ := io.ReadAll(respFallback.Body)
	bodyFallback := string(bodyFallbackBytes)
	expectedFallbackMeta := `<meta name="catavor-store-theme" content="navy" data-slug="toko-invalid" />`
	if !strings.Contains(bodyFallback, expectedFallbackMeta) {
		t.Fatalf("expected fallback HTML to contain %s, got:\n%s", expectedFallbackMeta, bodyFallback)
	}

	// 4. Editorial themes (atelier & velvet) inject accurately on public routes and stay absent on admin routes
	for _, tc := range []struct {
		slug  string
		theme string
	}{
		{slug: "toko-atelier", theme: "atelier"},
		{slug: "toko-velvet", theme: "velvet"},
	} {
		reqEd := httptest.NewRequest(http.MethodGet, "/"+tc.slug, nil)
		reqEd.Host = "catavor.com"
		respEd, err := app.Test(reqEd)
		if err != nil {
			t.Fatalf("%s public request failed: %v", tc.slug, err)
		}
		bodyEdBytes, _ := io.ReadAll(respEd.Body)
		bodyEd := string(bodyEdBytes)
		wantMeta := `<meta name="catavor-store-theme" content="` + tc.theme + `" data-slug="` + tc.slug + `" />`
		if !strings.Contains(bodyEd, wantMeta) {
			t.Fatalf("expected %s HTML to contain %s, got:\n%s", tc.slug, wantMeta, bodyEd)
		}
		if !strings.Contains(bodyEd, `name="catavor-store-theme-config"`) {
			t.Fatalf("expected %s HTML to contain catavor-store-theme-config meta", tc.slug)
		}
		if tc.slug == "toko-velvet" && !strings.Contains(bodyEd, `&#34;card_ratio&#34;:&#34;portrait&#34;`) {
			t.Fatalf("expected %s theme-config meta to serialize custom portrait card_ratio, got:\n%s", tc.slug, bodyEd)
		}
		if tc.slug == "toko-atelier" {
			wantLogoMeta := `<meta name="catavor-store-logo" content="/storage/stores/103/atelier-logo.webp" data-slug="toko-atelier" />`
			if !strings.Contains(bodyEd, wantLogoMeta) {
				t.Fatalf("expected %s HTML to contain %s, got:\n%s", tc.slug, wantLogoMeta, bodyEd)
			}
			wantTitleMeta := `<meta name="catavor-store-title" content="Atelier Studio" data-slug="toko-atelier" />`
			if !strings.Contains(bodyEd, wantTitleMeta) {
				t.Fatalf("expected %s HTML to contain %s, got:\n%s", tc.slug, wantTitleMeta, bodyEd)
			}
		}
		if tc.slug == "toko-velvet" {
			wantEmptyLogoMeta := `<meta name="catavor-store-logo" content="" data-slug="toko-velvet" />`
			if !strings.Contains(bodyEd, wantEmptyLogoMeta) {
				t.Fatalf("expected %s HTML without uploaded logo to contain explicit empty %s, got:\n%s", tc.slug, wantEmptyLogoMeta, bodyEd)
			}
		}

		reqEdAdmin := httptest.NewRequest(http.MethodGet, "/"+tc.slug+"/admin/settings", nil)
		reqEdAdmin.Host = "catavor.com"
		respEdAdmin, err := app.Test(reqEdAdmin)
		if err != nil {
			t.Fatalf("%s admin request failed: %v", tc.slug, err)
		}
		bodyEdAdminBytes, _ := io.ReadAll(respEdAdmin.Body)
		bodyEdAdmin := string(bodyEdAdminBytes)
		if strings.Contains(bodyEdAdmin, `catavor-store-theme`) || strings.Contains(bodyEdAdmin, `catavor-store-logo`) {
			t.Fatalf("%s admin HTML MUST NOT contain catavor-store-theme, theme-config, or store-logo meta", tc.slug)
		}
		if !strings.Contains(bodyEdAdmin, `name="catavor-platform-logo"`) {
			t.Fatalf("%s admin HTML should expose catavor-platform-logo meta for default Catavor admin loading gate", tc.slug)
		}
	}
}
