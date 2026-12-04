package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func setupCatalogExportTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	name := strings.NewReplacer("/", "_", " ", "_").Replace(t.Name())
	db, err := gorm.Open(sqlite.Open("file:"+name+"?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Category{},
		&models.Product{},
		&models.ProductImage{},
		&models.ProductVariant{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
		&models.ActivityLog{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	t.Cleanup(func() {
		time.Sleep(25 * time.Millisecond)
		if sqlDB, err := db.DB(); err == nil {
			_ = sqlDB.Close()
		}
	})
	return db
}

func TestCatalogExportHandler_GuardsAndExportProducts(t *testing.T) {
	t.Run("db_nil_returns_503", func(t *testing.T) {
		h := NewCatalogExportHandler(&config.Config{}, nil)
		app := fiber.New()
		app.Get("/products/export", h.ExportProducts)
		app.Get("/catalog/export", h.ExportCatalog)

		for _, path := range []string{"/products/export", "/catalog/export"} {
			res, err := app.Test(httptest.NewRequest(http.MethodGet, path, nil), 10000)
			if err != nil {
				t.Fatalf("%s request failed: %v", path, err)
			}
			_ = res.Body.Close()
			if res.StatusCode != http.StatusServiceUnavailable {
				t.Errorf("%s status = %d, want 503", path, res.StatusCode)
			}
		}
	})

	t.Run("missing_user_and_store_returns_403", func(t *testing.T) {
		db := setupCatalogExportTestDB(t)
		h := NewCatalogExportHandler(&config.Config{}, db)
		app := fiber.New()
		app.Get("/products/export", h.ExportProducts)

		res, err := app.Test(httptest.NewRequest(http.MethodGet, "/products/export", nil), 10000)
		if err != nil {
			t.Fatalf("request failed: %v", err)
		}
		_ = res.Body.Close()
		if res.StatusCode != http.StatusForbidden {
			t.Errorf("status = %d, want 403", res.StatusCode)
		}
	})

	t.Run("merchant_cross_tenant_resolve_blocked_and_status_filters", func(t *testing.T) {
		db := setupCatalogExportTestDB(t)
		h := NewCatalogExportHandler(&config.Config{}, db)

		uA := models.User{Name: "Pemilik A", Email: "exp-a@example.invalid", PlatformRole: "merchant"}
		uB := models.User{Name: "Pemilik B", Email: "exp-b@example.invalid", PlatformRole: "merchant"}
		mustCreate(t, db, &uA)
		mustCreate(t, db, &uB)

		stA := models.Store{UserID: uA.ID, Slug: "toko-exp-a", StoreTitle: "Toko Exp A"}
		stB := models.Store{UserID: uB.ID, Slug: "toko-exp-b", StoreTitle: "Toko Exp B"}
		mustCreate(t, db, &stA)
		mustCreate(t, db, &stB)

		catA := models.Category{StoreID: stA.ID, Name: "Hardware", ProductType: "physical"}
		mustCreate(t, db, &catA)

		past := time.Now().UTC().Add(-time.Hour)
		pActive := models.Product{StoreID: stA.ID, CategoryID: &catA.ID, Name: "Produk Aktif A", ProductType: "physical", Price: security.MoneyFromRupiah(150000), IsActive: true}
		pDraft := models.Product{StoreID: stA.ID, Name: "Produk Draft A", ProductType: "physical", Price: security.MoneyFromRupiah(50000)}
		pArch := models.Product{StoreID: stA.ID, Name: "Produk Arsip A", ProductType: "physical", Price: security.MoneyFromRupiah(75000), ArchivedAt: &past}
		pOther := models.Product{StoreID: stB.ID, Name: "Produk Rahasia B", ProductType: "physical", Price: security.MoneyFromRupiah(999000), IsActive: true}
		mustCreate(t, db, &pActive)
		mustCreate(t, db, &pDraft)
		db.Model(&pDraft).Update("is_active", false)
		mustCreate(t, db, &pArch)
		db.Model(&pArch).Update("is_active", false)
		mustCreate(t, db, &pOther)

		app := fiber.New()
		app.Get("/products/export", func(c *fiber.Ctx) error {
			c.Locals("user", &uA)
			return h.ExportProducts(c)
		})
		app.Get("/catalog/export", func(c *fiber.Ctx) error {
			c.Locals("user", &uA)
			c.Locals("store", &stA)
			return h.ExportCatalog(c)
		})

		// Non-staff mencoba menembak store_id & slug milik toko B tanpa c.Locals("store")
		idorRes, err := app.Test(httptest.NewRequest(http.MethodGet, fmt.Sprintf("/products/export?store_id=%d", stB.ID), nil), 10000)
		if err != nil {
			t.Fatalf("idor store_id req: %v", err)
		}
		_ = idorRes.Body.Close()
		if idorRes.StatusCode != http.StatusForbidden {
			t.Errorf("non-staff cross-tenant store_id = %d, want 403", idorRes.StatusCode)
		}

		reqSlug := httptest.NewRequest(http.MethodGet, "/products/export", nil)
		reqSlug.Header.Set("X-Store-Slug", stB.Slug)
		idorSlugRes, err := app.Test(reqSlug, 10000)
		if err != nil {
			t.Fatalf("idor slug req: %v", err)
		}
		_ = idorSlugRes.Body.Close()
		if idorSlugRes.StatusCode != http.StatusForbidden {
			t.Errorf("non-staff cross-tenant X-Store-Slug = %d, want 403", idorSlugRes.StatusCode)
		}

		// Export JSON status=active untuk toko milik sendiri via ?store_id=
		resJSON, err := app.Test(httptest.NewRequest(http.MethodGet, fmt.Sprintf("/products/export?store_id=%d&format=json&status=active", stA.ID), nil), 10000)
		if err != nil {
			t.Fatalf("export json req: %v", err)
		}
		defer resJSON.Body.Close()
		if resJSON.StatusCode != http.StatusOK {
			t.Fatalf("export json status = %d, want 200", resJSON.StatusCode)
		}
		var payload map[string]any
		if err := json.NewDecoder(resJSON.Body).Decode(&payload); err != nil {
			t.Fatalf("decode export json: %v", err)
		}
		items, _ := payload["items"].([]any)
		if len(items) != 1 {
			t.Fatalf("active json items = %d, want 1 (%v)", len(items), items)
		}
		firstItem := items[0].(map[string]any)
		if firstItem["name"] != "Produk Aktif A" {
			t.Errorf("unexpected exported item: %v", firstItem["name"])
		}

		// Format tak dikenal jatuh ke CSV + status=draft & status=archived
		for _, tc := range []struct {
			q    string
			want string
			deny string
		}{
			{"format=xml&status=draft", "Produk Draft A", "Produk Aktif A"},
			{"format=csv&status=archived", "Produk Arsip A", "Produk Aktif A"},
		} {
			r, err := app.Test(httptest.NewRequest(http.MethodGet, fmt.Sprintf("/products/export?slug=%s&%s", stA.Slug, tc.q), nil), 10000)
			if err != nil {
				t.Fatalf("%s req: %v", tc.q, err)
			}
			var sb strings.Builder
			buf := make([]byte, 4096)
			for {
				n, rErr := r.Body.Read(buf)
				if n > 0 {
					sb.Write(buf[:n])
				}
				if rErr != nil {
					break
				}
			}
			_ = r.Body.Close()
			if r.StatusCode != http.StatusOK {
				t.Fatalf("%s status = %d, want 200", tc.q, r.StatusCode)
			}
			if !strings.Contains(sb.String(), tc.want) || strings.Contains(sb.String(), tc.deny) {
				t.Errorf("%s body mismatch: want %q without %q, got:\n%s", tc.q, tc.want, tc.deny, sb.String())
			}
		}

		// ExportCatalog?scope=items mendelegasikan ke ExportProducts (katalog-items-...)
		delRes, err := app.Test(httptest.NewRequest(http.MethodGet, "/catalog/export?scope=items&format=csv", nil), 10000)
		if err != nil {
			t.Fatalf("delegation req: %v", err)
		}
		_ = delRes.Body.Close()
		if delRes.StatusCode != http.StatusOK {
			t.Fatalf("delegation status = %d, want 200", delRes.StatusCode)
		}
		if disp := delRes.Header.Get("Content-Disposition"); !strings.Contains(disp, "katalog-items-toko-exp-a") {
			t.Errorf("Content-Disposition = %q, want katalog-items delegation filename", disp)
		}
	})

	t.Run("staff_rbac_perm_required_for_tenant_export", func(t *testing.T) {
		db := setupCatalogExportTestDB(t)
		h := NewCatalogExportHandler(&config.Config{}, db)

		owner := models.User{Name: "Merchant Target", Email: "target-m@example.invalid", PlatformRole: "merchant"}
		staffPlain := models.User{Name: "Staff Biasa", Email: "staff-plain@example.invalid", PlatformRole: "support"}
		staffAuditor := models.User{Name: "Staff Auditor", Email: "staff-audit@example.invalid", PlatformRole: "compliance"}
		superadmin := models.User{Name: "Superadmin", Email: "sa@example.invalid", PlatformRole: "superadmin"}
		mustCreate(t, db, &owner)
		mustCreate(t, db, &staffPlain)
		mustCreate(t, db, &staffAuditor)
		mustCreate(t, db, &superadmin)

		targetStore := models.Store{UserID: owner.ID, Slug: "toko-audit-target", StoreTitle: "Toko Audit"}
		mustCreate(t, db, &targetStore)
		mustCreate(t, db, &models.Product{StoreID: targetStore.ID, Name: "Item Audit", ProductType: "physical", Price: security.MoneyFromRupiah(45000), IsActive: true})

		perm := models.PlatformPermission{Key: "audit:logs:read", Group: "audit", Name: "Read Audit"}
		mustCreate(t, db, &perm)
		role := models.PlatformRole{Slug: "compliance", Name: "Compliance"}
		mustCreate(t, db, &role)
		rolePlain := models.PlatformRole{Slug: "support", Name: "Support"}
		mustCreate(t, db, &rolePlain)
		mustCreate(t, db, &models.PlatformRolePermission{RoleID: role.ID, PermissionID: perm.ID})
		services.GetRBACServiceForDB(db).RefreshCache()

		runAs := func(actor *models.User, target string) int {
			app := fiber.New()
			app.Get("/export", func(c *fiber.Ctx) error {
				c.Locals("user", actor)
				if target == "catalog" {
					return h.ExportCatalog(c)
				}
				return h.ExportProducts(c)
			})
			res, err := app.Test(httptest.NewRequest(http.MethodGet, fmt.Sprintf("/export?store_id=%d&format=json", targetStore.ID), nil), 10000)
			if err != nil {
				t.Fatalf("req failed: %v", err)
			}
			_ = res.Body.Close()
			return res.StatusCode
		}

		if got := runAs(&staffPlain, "products"); got != http.StatusForbidden {
			t.Errorf("staff tanpa izin ExportProducts = %d, want 403", got)
		}
		if got := runAs(&staffPlain, "catalog"); got != http.StatusForbidden {
			t.Errorf("staff tanpa izin ExportCatalog = %d, want 403", got)
		}
		if got := runAs(&staffAuditor, "products"); got != http.StatusOK {
			t.Errorf("staff dengan izin audit:logs:read = %d, want 200", got)
		}
		if got := runAs(&superadmin, "catalog"); got != http.StatusOK {
			t.Errorf("superadmin ExportCatalog = %d, want 200", got)
		}
	})
}
