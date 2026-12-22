package handlers

import (
	"encoding/json"
	"fmt"
	"io"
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

func openHandlerHardeningDB(t *testing.T) *gorm.DB {
	t.Helper()
	dsn := "file:hdl_hard_" + strings.ReplaceAll(t.Name(), "/", "_") + "?mode=memory&cache=shared"
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{
		Logger:  logger.Default.LogMode(logger.Silent),
		NowFunc: func() time.Time { return time.Now().UTC() },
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
		&models.ActivityLog{},
		&models.Article{},
		&models.Comment{},
		&models.BlacklistedSlug{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
	); err != nil {
		t.Fatalf("automigrate handler hardening db: %v", err)
	}
	t.Cleanup(func() {
		// Allow any background SafeGo audit writes to finish before closing shared in-memory DB.
		time.Sleep(40 * time.Millisecond)
		if sqlDB, err := db.DB(); err == nil {
			_ = sqlDB.Close()
		}
	})
	return db
}

func doHardeningReq(t *testing.T, app *fiber.App, method, target, body string, headers map[string]string) (*http.Response, string) {
	t.Helper()
	return doHardeningReqWithin(t, app, 5*time.Second, method, target, body, headers)
}

func doHardeningReqWithin(t *testing.T, app *fiber.App, timeout time.Duration, method, target, body string, headers map[string]string) (*http.Response, string) {
	t.Helper()
	var rdr io.Reader
	if body != "" {
		rdr = strings.NewReader(body)
	}
	req := httptest.NewRequest(method, target, rdr)
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	resp, err := app.Test(req, int(timeout.Milliseconds()))
	if err != nil {
		t.Fatalf("%s %s failed: %v", method, target, err)
	}
	raw, _ := io.ReadAll(resp.Body)
	_ = resp.Body.Close()
	return resp, string(raw)
}

func TestCatalogExportHandler_AuthTenantIsolationFormatsAndFilters(t *testing.T) {
	db := openHandlerHardeningDB(t)
	cfg := &config.Config{AppEnv: "local"}

	// Nil DB -> 503 on both ExportProducts and ExportCatalog.
	nilH := NewCatalogExportHandler(cfg, nil)
	nilApp := fiber.New()
	nilApp.Get("/products", nilH.ExportProducts)
	nilApp.Get("/catalog", nilH.ExportCatalog)
	if resp, _ := doHardeningReq(t, nilApp, http.MethodGet, "/products", "", nil); resp.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("ExportProducts(nil db) = %d, want 503", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, nilApp, http.MethodGet, "/catalog", "", nil); resp.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("ExportCatalog(nil db) = %d, want 503", resp.StatusCode)
	}

	owner := models.User{Name: "Owner Export", Email: "owner-exp@catavor.test", PlatformRole: "merchant"}
	otherOwner := models.User{Name: "Other Owner", Email: "other-exp@catavor.test", PlatformRole: "merchant"}
	lowStaff := models.User{Name: "Basic Staff", Email: "basic-staff@catavor.test", PlatformRole: "support"}
	superAdmin := models.User{Name: "Super Export", Email: "super-exp@catavor.test", PlatformRole: "superadmin"}
	for _, u := range []*models.User{&owner, &otherOwner, &lowStaff, &superAdmin} {
		if err := db.Create(u).Error; err != nil {
			t.Fatal(err)
		}
	}

	storeA := models.Store{UserID: owner.ID, Slug: "exp-toko-a", StoreTitle: "Toko Export A"}
	storeB := models.Store{UserID: otherOwner.ID, Slug: "exp-toko-b", StoreTitle: "Toko Export B"}
	db.Create(&storeA)
	db.Create(&storeB)

	catA := models.Category{StoreID: storeA.ID, Name: "Minuman", Slug: "minuman", ProductType: "food", IsActive: true}
	db.Create(&catA)
	archivedAt := time.Now().UTC()
	pActive := models.Product{StoreID: storeA.ID, CategoryID: &catA.ID, Name: "Kopi Susu", ProductType: "food", Price: security.MoneyFromRupiah(25000), IsActive: true}
	pDraft := models.Product{StoreID: storeA.ID, Name: "Teh Draft", ProductType: "food", Price: security.MoneyFromRupiah(15000), IsActive: false}
	pArchived := models.Product{StoreID: storeA.ID, Name: "Kopi Arsip", ProductType: "food", Price: security.MoneyFromRupiah(30000), IsActive: false, ArchivedAt: &archivedAt}
	db.Create(&pActive)
	db.Create(&pDraft)
	db.Model(&pDraft).Update("is_active", false)
	db.Create(&pArchived)
	db.Model(&pArchived).Updates(map[string]interface{}{"is_active": false, "archived_at": &archivedAt})

	h := NewCatalogExportHandler(cfg, db)
	makeApp := func(u *models.User, s *models.Store) *fiber.App {
		app := fiber.New()
		app.Use(func(c *fiber.Ctx) error {
			if u != nil {
				c.Locals("user", u)
			}
			if s != nil {
				c.Locals("store", s)
			}
			return c.Next()
		})
		app.Get("/products", h.ExportProducts)
		app.Get("/catalog", h.ExportCatalog)
		return app
	}

	// 1. Missing store & unauth -> 403.
	if resp, _ := doHardeningReq(t, makeApp(nil, nil), http.MethodGet, "/products", "", nil); resp.StatusCode != http.StatusForbidden {
		t.Fatalf("ExportProducts(no user/store) = %d, want 403", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, makeApp(nil, nil), http.MethodGet, "/catalog", "", nil); resp.StatusCode != http.StatusForbidden {
		t.Fatalf("ExportCatalog(no user/store) = %d, want 403", resp.StatusCode)
	}

	// 2. Non-superadmin staff without compliance/audit permission inspecting merchant store -> 403 FORBIDDEN_PERMISSION.
	if resp, body := doHardeningReq(t, makeApp(&lowStaff, nil), http.MethodGet, fmt.Sprintf("/products?store_id=%d", storeA.ID), "", nil); resp.StatusCode != http.StatusForbidden || !strings.Contains(body, "FORBIDDEN_PERMISSION") {
		t.Fatalf("lowStaff ExportProducts = (%d, %s), want 403 FORBIDDEN_PERMISSION", resp.StatusCode, body)
	}
	if resp, body := doHardeningReq(t, makeApp(&lowStaff, &storeA), http.MethodGet, "/catalog", "", nil); resp.StatusCode != http.StatusForbidden || !strings.Contains(body, "FORBIDDEN_PERMISSION") {
		t.Fatalf("lowStaff ExportCatalog = (%d, %s), want 403 FORBIDDEN_PERMISSION", resp.StatusCode, body)
	}

	// 3. Cross-tenant merchant cannot resolve another merchant's store by store_id or slug.
	if resp, _ := doHardeningReq(t, makeApp(&otherOwner, nil), http.MethodGet, fmt.Sprintf("/products?store_id=%d", storeA.ID), "", nil); resp.StatusCode != http.StatusForbidden {
		t.Fatalf("cross-tenant store_id ExportProducts = %d, want 403", resp.StatusCode)
	}

	// 4. Superadmin inspecting by X-Store-Slug across CSV & JSON + status filters + scope=items delegation.
	saApp := makeApp(&superAdmin, nil)
	for _, tc := range []struct {
		url        string
		wantCT     string
		wantSubstr string
	}{
		{"/catalog?format=csv&status=active", "text/csv", "Kopi Susu"},
		{"/catalog?format=json&status=draft", "application/json", "Teh Draft"},
		{"/catalog?format=xml&status=archived", "text/csv", "Kopi Arsip"},
		{"/catalog?scope=items&format=json&status=active", "application/json", "Kopi Susu"},
		{"/products?format=csv&status=draft", "text/csv", "Teh Draft"},
		{"/products?format=json&status=archived", "application/json", "Kopi Arsip"},
	} {
		resp, body := doHardeningReq(t, saApp, http.MethodGet, tc.url, "", map[string]string{"X-Store-Slug": storeA.Slug})
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("GET %s = %d body=%s", tc.url, resp.StatusCode, body)
		}
		if !strings.Contains(resp.Header.Get("Content-Type"), tc.wantCT) {
			t.Fatalf("GET %s Content-Type=%q want %q", tc.url, resp.Header.Get("Content-Type"), tc.wantCT)
		}
		if !strings.Contains(body, tc.wantSubstr) {
			t.Fatalf("GET %s missing %q in body=%s", tc.url, tc.wantSubstr, body)
		}
	}

	// 5. Owner fallback via user.Stores and user.Store + canStaffInspectTenantStore nil guard & own-store staff.
	ownerWithStores := owner
	ownerWithStores.Stores = []models.Store{storeA}
	if resp, _ := doHardeningReq(t, makeApp(&ownerWithStores, nil), http.MethodGet, "/catalog?format=csv", "", nil); resp.StatusCode != http.StatusOK {
		t.Fatalf("owner.Stores fallback = %d, want 200", resp.StatusCode)
	}
	ownerWithStorePtr := owner
	ownerWithStorePtr.Store = &storeA
	if resp, _ := doHardeningReq(t, makeApp(&ownerWithStorePtr, nil), http.MethodGet, "/products?format=csv", "", nil); resp.StatusCode != http.StatusOK {
		t.Fatalf("owner.Store fallback = %d, want 200", resp.StatusCode)
	}
	if canStaffInspectTenantStore(db, nil, &storeA) {
		t.Fatal("nil user must not pass canStaffInspectTenantStore")
	}
	ownStaffStore := models.Store{UserID: lowStaff.ID, Slug: "staff-own"}
	if !canStaffInspectTenantStore(db, &lowStaff, &ownStaffStore) {
		t.Fatal("staff owning their own store must pass canStaffInspectTenantStore")
	}
}

func TestActivityLogHandler_GuardsFiltersTimezoneAndExports(t *testing.T) {
	db := openHandlerHardeningDB(t)

	// Helper checks: parseFlexibleAuditDate across RFC3339, YYYY-MM-DD start/end, nil loc, invalid.
	if parseFlexibleAuditDate("", false, nil) != nil || parseFlexibleAuditDate("not-a-date", false, nil) != nil {
		t.Fatal("invalid/empty audit dates must return nil")
	}
	if got := parseFlexibleAuditDate("2026-06-01T10:00:00Z", false, nil); got == nil || got.Year() != 2026 {
		t.Fatalf("RFC3339 audit date failed: %v", got)
	}
	startT := parseFlexibleAuditDate("2026-06-01", false, nil)
	endT := parseFlexibleAuditDate("2026-06-01", true, nil)
	if startT == nil || endT == nil || !endT.After(*startT) {
		t.Fatalf("YYYY-MM-DD start/end audit date failed: start=%v end=%v", startT, endT)
	}

	// Nil DB -> 503 on all 6 endpoints.
	nilH := NewActivityLogHandler(nil)
	nilApp := fiber.New()
	nilApp.Get("/store", nilH.GetStoreActivityLogs)
	nilApp.Get("/store/export", nilH.ExportStoreActivityLogs)
	nilApp.Get("/store/summary", nilH.GetActivitySummary)
	nilApp.Get("/admin", nilH.GetSuperadminAuditLogs)
	nilApp.Get("/admin/export", nilH.ExportSuperadminAuditLogs)
	nilApp.Get("/admin/verify", nilH.VerifySuperadminAuditChain)
	for _, ep := range []string{"/store", "/store/export", "/store/summary", "/admin", "/admin/export", "/admin/verify"} {
		if resp, _ := doHardeningReq(t, nilApp, http.MethodGet, ep, "", nil); resp.StatusCode != http.StatusServiceUnavailable {
			t.Fatalf("ActivityLog %s (nil db) = %d, want 503", ep, resp.StatusCode)
		}
	}

	owner := models.User{Name: "Audit Merchant", Email: "audit-merch@catavor.test", PlatformRole: "merchant"}
	noStoreUser := models.User{Name: "No Store", Email: "nostore-audit@catavor.test", PlatformRole: "merchant"}
	lowStaff := models.User{Name: "No Audit Perm", Email: "noaudit@catavor.test", PlatformRole: "support"}
	superAdmin := models.User{Name: "Super Audit", Email: "super-audit@catavor.test", PlatformRole: "superadmin"}
	for _, u := range []*models.User{&owner, &noStoreUser, &lowStaff, &superAdmin} {
		db.Create(u)
	}
	activeStore := models.Store{UserID: owner.ID, Slug: "audit-active", StoreTitle: "Audit Active", Timezone: "Asia/Makassar"}
	suspStore := models.Store{UserID: owner.ID, Slug: "audit-susp", StoreTitle: "Audit Suspended", IsSuspended: true, DormancyStatus: "suspended"}
	db.Create(&activeStore)
	db.Create(&suspStore)

	// Seed activity logs for activeStore and platform staff.
	services.RecordActivity(services.RecordActivityParams{
		DB: db, StoreID: &activeStore.ID, UserID: &owner.ID,
		ActorRole: "merchant", ActorName: owner.Name, ActorEmail: owner.Email,
		Action: "product.create", Category: "catalog", EntityType: "product",
		EntityTitle: "Produk Uji", Description: "Menambahkan produk uji",
		IPAddress: "127.0.0.1", UserAgent: "test-agent",
	})
	services.RecordActivity(services.RecordActivityParams{
		DB: db, UserID: &superAdmin.ID,
		ActorRole: "superadmin", ActorName: superAdmin.Name, ActorEmail: superAdmin.Email,
		Action: "security.policy_update", Category: "security", EntityType: "setting",
		EntityTitle: "MFA Policy", Description: "Memperbarui kebijakan MFA",
		IPAddress: "127.0.0.1", UserAgent: "test-agent",
	})

	h := NewActivityLogHandler(db)
	makeApp := func(u *models.User, s *models.Store) *fiber.App {
		app := fiber.New()
		app.Use(func(c *fiber.Ctx) error {
			if u != nil {
				c.Locals("user", u)
			}
			if s != nil {
				c.Locals("store", s)
			}
			return c.Next()
		})
		app.Get("/store", h.GetStoreActivityLogs)
		app.Get("/store/export", h.ExportStoreActivityLogs)
		app.Get("/store/summary", h.GetActivitySummary)
		app.Get("/admin", h.GetSuperadminAuditLogs)
		app.Get("/admin/export", h.ExportSuperadminAuditLogs)
		app.Get("/admin/verify", h.VerifySuperadminAuditChain)
		return app
	}

	// Unauthenticated -> 401 on all 6 endpoints.
	unauthApp := makeApp(nil, nil)
	for _, ep := range []string{"/store", "/store/export", "/store/summary", "/admin", "/admin/export", "/admin/verify"} {
		if resp, _ := doHardeningReq(t, unauthApp, http.MethodGet, ep, "", nil); resp.StatusCode != http.StatusUnauthorized {
			t.Fatalf("ActivityLog %s (unauth) = %d, want 401", ep, resp.StatusCode)
		}
	}

	// Merchant without store -> 404; suspended store -> 403 STORE_SUSPENDED.
	if resp, _ := doHardeningReq(t, makeApp(&noStoreUser, nil), http.MethodGet, "/store", "", nil); resp.StatusCode != http.StatusNotFound {
		t.Fatalf("merchant without store = %d, want 404", resp.StatusCode)
	}
	if resp, body := doHardeningReq(t, makeApp(&owner, &suspStore), http.MethodGet, "/store", "", nil); resp.StatusCode != http.StatusForbidden || !strings.Contains(body, "STORE_SUSPENDED") {
		t.Fatalf("suspended store audit logs = (%d, %s), want 403 STORE_SUSPENDED", resp.StatusCode, body)
	}

	// Staff without audit:logs:read -> 403 on merchant inspection (logs & summary) and global superadmin endpoints.
	lowStaffApp := makeApp(&lowStaff, &activeStore)
	for _, ep := range []string{"/store", "/store/summary", "/admin", "/admin/export", "/admin/verify"} {
		if resp, _ := doHardeningReq(t, lowStaffApp, http.MethodGet, ep, "", nil); resp.StatusCode != http.StatusForbidden {
			t.Fatalf("lowStaff %s = %d, want 403", ep, resp.StatusCode)
		}
	}

	// Merchant store logs (DB fallback resolution, page/limit clamps, tz query & X-Timezone header, filters, CSV/JSON export, summary).
	ownerApp := makeApp(&owner, nil)
	futureDateStr := time.Now().UTC().AddDate(0, 0, 2).Format("2006-01-02")
	resp, body := doHardeningReq(t, ownerApp, http.MethodGet,
		"/store?page=0&limit=999&category=catalog&action=product.create&entity_type=product&q=produk&from=2020-01-01&to="+futureDateStr+"&tz=Asia/Jayapura", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, "product.create") {
		t.Fatalf("merchant GetStoreActivityLogs = (%d, %s)", resp.StatusCode, body)
	}
	if resp, body = doHardeningReq(t, makeApp(&owner, &activeStore), http.MethodGet, "/store/export?format=invalid", "", map[string]string{"X-Timezone": "Asia/Makassar"}); resp.StatusCode != http.StatusOK || !strings.Contains(resp.Header.Get("Content-Type"), "text/csv") {
		t.Fatalf("merchant ExportStoreActivityLogs CSV = (%d, ct=%s, body=%s)", resp.StatusCode, resp.Header.Get("Content-Type"), body)
	}
	if resp, body = doHardeningReq(t, makeApp(&owner, &activeStore), http.MethodGet, "/store/export?format=json", "", nil); resp.StatusCode != http.StatusOK || !strings.Contains(body, `"total_exported"`) {
		t.Fatalf("merchant ExportStoreActivityLogs JSON = (%d, %s)", resp.StatusCode, body)
	}
	if resp, body = doHardeningReq(t, makeApp(&owner, &activeStore), http.MethodGet, "/store/summary", "", nil); resp.StatusCode != http.StatusOK || !strings.Contains(body, `"catalog"`) {
		t.Fatalf("merchant GetActivitySummary = (%d, %s)", resp.StatusCode, body)
	}

	// Superadmin global logs (role=staff, role=merchant, store_id), export CSV/JSON, and audit chain verification.
	saApp := makeApp(&superAdmin, nil)
	if resp, body = doHardeningReq(t, saApp, http.MethodGet, "/admin?page=0&limit=999&role=staff&category=security&q=kebijakan", "", nil); resp.StatusCode != http.StatusOK || !strings.Contains(body, "security.policy_update") {
		t.Fatalf("superadmin GetSuperadminAuditLogs(staff) = (%d, %s)", resp.StatusCode, body)
	}
	if resp, body = doHardeningReq(t, saApp, http.MethodGet, fmt.Sprintf("/admin?role=merchant&store_id=%d", activeStore.ID), "", nil); resp.StatusCode != http.StatusOK || !strings.Contains(body, "product.create") {
		t.Fatalf("superadmin GetSuperadminAuditLogs(merchant) = (%d, %s)", resp.StatusCode, body)
	}
	if resp, _ = doHardeningReq(t, saApp, http.MethodGet, "/admin/export?format=csv", "", nil); resp.StatusCode != http.StatusOK {
		t.Fatalf("superadmin ExportSuperadminAuditLogs = %d", resp.StatusCode)
	}
	if resp, body = doHardeningReq(t, saApp, http.MethodGet, "/admin/verify?limit=100", "", nil); resp.StatusCode != http.StatusOK || !strings.Contains(body, `"intact"`) {
		t.Fatalf("superadmin VerifySuperadminAuditChain = (%d, %s)", resp.StatusCode, body)
	}
}

// TestArticleHandler_LegacyDeadRouteCRUDAndComments covers ArticleHandler end-to-end.
// Catatan audit (severity rendah / jalur tidak hidup): ArticleHandler adalah handler artikel
// legacy yang tidak di-mount pada router produksi utama (Help Center aktif memakai SupportHandler).
func TestArticleHandler_LegacyDeadRouteCRUDAndComments(t *testing.T) {
	db := openHandlerHardeningDB(t)

	// 1. Nil DB -> 503 on every ArticleHandler method (including unrouted GetArticleComments & GetAdminComments).
	nilH := NewArticleHandler(nil)
	nilApp := fiber.New()
	nilApp.Get("/articles", nilH.Index)
	nilApp.Get("/articles/:id", nilH.Show)
	nilApp.Post("/articles", nilH.Store)
	nilApp.Put("/articles/:id", nilH.Update)
	nilApp.Delete("/articles/:id", nilH.Destroy)
	nilApp.Get("/articles/:id/comments", nilH.GetArticleComments)
	nilApp.Post("/articles/:id/comments", nilH.StoreComment)
	nilApp.Get("/admin/comments", nilH.GetAdminComments)
	nilApp.Put("/admin/comments/:id/approve", nilH.ApproveComment)
	nilApp.Delete("/admin/comments/:id", nilH.DeleteComment)

	for _, tc := range [][2]string{
		{http.MethodGet, "/articles"},
		{http.MethodGet, "/articles/1"},
		{http.MethodPost, "/articles"},
		{http.MethodPut, "/articles/1"},
		{http.MethodDelete, "/articles/1"},
		{http.MethodGet, "/articles/1/comments"},
		{http.MethodPost, "/articles/1/comments"},
		{http.MethodGet, "/admin/comments"},
		{http.MethodPut, "/admin/comments/1/approve"},
		{http.MethodDelete, "/admin/comments/1"},
	} {
		if resp, _ := doHardeningReq(t, nilApp, tc[0], tc[1], "", nil); resp.StatusCode != http.StatusServiceUnavailable {
			t.Fatalf("ArticleHandler %s %s (nil db) = %d, want 503", tc[0], tc[1], resp.StatusCode)
		}
	}

	h := NewArticleHandler(db)
	app := fiber.New()
	app.Get("/articles", h.Index)
	app.Get("/articles/:id", h.Show)
	app.Post("/articles", h.Store)
	app.Put("/articles/:id", h.Update)
	app.Delete("/articles/:id", h.Destroy)
	app.Get("/articles/:id/comments", h.GetArticleComments)
	app.Post("/articles/:id/comments", h.StoreComment)
	app.Get("/admin/comments", h.GetAdminComments)
	app.Put("/admin/comments/:id/approve", h.ApproveComment)
	app.Delete("/admin/comments/:id", h.DeleteComment)

	// 2. Store validations & creation.
	if resp, _ := doHardeningReq(t, app, http.MethodPost, "/articles", "{bad", nil); resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("Store bad json = %d, want 400", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, app, http.MethodPost, "/articles", `{"title":"","content":""}`, nil); resp.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("Store empty fields = %d, want 422", resp.StatusCode)
	}
	resp, body := doHardeningReq(t, app, http.MethodPost, "/articles", `{"title":"Panduan Katalog","content":"<p>Isi panduan lengkap</p>","author":"Tim Catavor","is_comments_enabled":true}`, nil)
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("Store valid = (%d, %s), want 201", resp.StatusCode, body)
	}
	var createdResp struct {
		Data models.Article `json:"data"`
	}
	if err := json.Unmarshal([]byte(body), &createdResp); err != nil || createdResp.Data.ID == 0 {
		t.Fatalf("parse created article failed: %v body=%s", err, body)
	}
	artID := createdResp.Data.ID

	// Duplicate slug -> 409; non-alphanumeric title auto-generates fallback slug -> 201.
	if resp, _ := doHardeningReq(t, app, http.MethodPost, "/articles", `{"title":"Panduan Katalog","content":"Duplikat"}`, nil); resp.StatusCode != http.StatusConflict {
		t.Fatalf("Store duplicate slug = %d, want 409", resp.StatusCode)
	}
	resp2, body2 := doHardeningReq(t, app, http.MethodPost, "/articles", `{"title":"!!!","content":"Konten simbol","slug":"artikel-kedua"}`, nil)
	if resp2.StatusCode != http.StatusCreated {
		t.Fatalf("Store second article = (%d, %s), want 201", resp2.StatusCode, body2)
	}

	// 3. Index & Show (by numeric ID, by slug, 404).
	if resp, body = doHardeningReq(t, app, http.MethodGet, "/articles", "", nil); resp.StatusCode != http.StatusOK || !strings.Contains(body, "Panduan Katalog") {
		t.Fatalf("Index = (%d, %s)", resp.StatusCode, body)
	}
	if resp, body = doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/articles/%d", artID), "", nil); resp.StatusCode != http.StatusOK || !strings.Contains(body, "Panduan Katalog") {
		t.Fatalf("Show by ID = (%d, %s)", resp.StatusCode, body)
	}
	if resp, body = doHardeningReq(t, app, http.MethodGet, "/articles/panduan-katalog", "", nil); resp.StatusCode != http.StatusOK || !strings.Contains(body, "Panduan Katalog") {
		t.Fatalf("Show by slug = (%d, %s)", resp.StatusCode, body)
	}
	if resp, _ = doHardeningReq(t, app, http.MethodGet, "/articles/tidak-ada", "", nil); resp.StatusCode != http.StatusNotFound {
		t.Fatalf("Show missing = %d, want 404", resp.StatusCode)
	}

	// 4. Update validations & full update.
	if resp, _ = doHardeningReq(t, app, http.MethodPut, "/articles/99999", `{"title":"X"}`, nil); resp.StatusCode != http.StatusNotFound {
		t.Fatalf("Update missing = %d, want 404", resp.StatusCode)
	}
	if resp, _ = doHardeningReq(t, app, http.MethodPut, fmt.Sprintf("/articles/%d", artID), "{bad", nil); resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("Update bad json = %d, want 400", resp.StatusCode)
	}
	if resp, _ = doHardeningReq(t, app, http.MethodPut, fmt.Sprintf("/articles/%d", artID), `{"title":"  "}`, nil); resp.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("Update empty title = %d, want 422", resp.StatusCode)
	}
	if resp, _ = doHardeningReq(t, app, http.MethodPut, fmt.Sprintf("/articles/%d", artID), `{"content":"  "}`, nil); resp.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("Update empty content = %d, want 422", resp.StatusCode)
	}
	if resp, _ = doHardeningReq(t, app, http.MethodPut, fmt.Sprintf("/articles/%d", artID), `{"slug":"!!!"}`, nil); resp.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("Update invalid slug = %d, want 422", resp.StatusCode)
	}
	if resp, _ = doHardeningReq(t, app, http.MethodPut, fmt.Sprintf("/articles/%d", artID), `{"slug":"artikel-kedua"}`, nil); resp.StatusCode != http.StatusConflict {
		t.Fatalf("Update duplicate slug = %d, want 409", resp.StatusCode)
	}
	if resp, _ = doHardeningReq(t, app, http.MethodPut, fmt.Sprintf("/articles/%d", artID),
		`{"title":"Panduan Baru","content":"Isi baru","slug":"panduan-baru","image_url":"/storage/articles/cover.webp","author":"Editor","read_time":"5 menit","meta_description":"Ringkas","is_comments_enabled":true,"require_comment_approval":true,"require_comment_email":true,"verify_comment_email_domain":false}`, nil); resp.StatusCode != http.StatusOK {
		t.Fatalf("Update valid = %d, want 200", resp.StatusCode)
	}

	// 5. Comments lifecycle (StoreComment, GetArticleComments, GetAdminComments, ApproveComment, DeleteComment).
	if resp, _ = doHardeningReq(t, app, http.MethodPost, "/articles/99999/comments", `{"author_name":"A","content":"B"}`, nil); resp.StatusCode != http.StatusNotFound {
		t.Fatalf("StoreComment missing article = %d, want 404", resp.StatusCode)
	}
	if resp, _ = doHardeningReq(t, app, http.MethodPost, fmt.Sprintf("/articles/%d/comments", artID), "{bad", nil); resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("StoreComment bad json = %d, want 400", resp.StatusCode)
	}
	// Honeypot silently returns 200 without creating row.
	if resp, _ = doHardeningReq(t, app, http.MethodPost, fmt.Sprintf("/articles/%d/comments", artID), `{"author_name":"Bot","content":"Spam","website_hp":"http://spam.invalid"}`, nil); resp.StatusCode != http.StatusOK {
		t.Fatalf("StoreComment honeypot = %d, want 200", resp.StatusCode)
	}
	if resp, _ = doHardeningReq(t, app, http.MethodPost, fmt.Sprintf("/articles/%d/comments", artID), `{"author_name":"","content":""}`, nil); resp.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("StoreComment missing fields = %d, want 422", resp.StatusCode)
	}
	if resp, _ = doHardeningReq(t, app, http.MethodPost, fmt.Sprintf("/articles/%d/comments", artID), `{"author_name":"Budi","author_email":"not-email","content":"Halo"}`, nil); resp.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("StoreComment bad email when required = %d, want 422", resp.StatusCode)
	}
	if resp, _ = doHardeningReq(t, app, http.MethodPost, fmt.Sprintf("/articles/%d/comments", artID), `{"author_name":"Budi","author_email":"budi@catavor.test","content":"Halo","parent_id":9999}`, nil); resp.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("StoreComment invalid parent = %d, want 422", resp.StatusCode)
	}
	respC, bodyC := doHardeningReq(t, app, http.MethodPost, fmt.Sprintf("/articles/%d/comments", artID), `{"author_name":"Budi","author_email":"budi@catavor.test","content":"Komentar menunggu moderasi"}`, nil)
	if respC.StatusCode != http.StatusOK || !strings.Contains(bodyC, "menunggu persetujuan") {
		t.Fatalf("StoreComment pending approval = (%d, %s)", respC.StatusCode, bodyC)
	}
	var cResp struct {
		Data models.Comment `json:"data"`
	}
	_ = json.Unmarshal([]byte(bodyC), &cResp)

	// GetAdminComments returns pending comment; ApproveComment approves it; GetArticleComments then returns it.
	if resp, body = doHardeningReq(t, app, http.MethodGet, "/admin/comments?limit=10", "", nil); resp.StatusCode != http.StatusOK || !strings.Contains(body, "Komentar menunggu moderasi") {
		t.Fatalf("GetAdminComments = (%d, %s)", resp.StatusCode, body)
	}
	if resp, _ = doHardeningReq(t, app, http.MethodPut, "/admin/comments/99999/approve", "", nil); resp.StatusCode != http.StatusNotFound {
		t.Fatalf("ApproveComment missing = %d, want 404", resp.StatusCode)
	}
	if resp, _ = doHardeningReq(t, app, http.MethodPut, fmt.Sprintf("/admin/comments/%d/approve", cResp.Data.ID), "", nil); resp.StatusCode != http.StatusOK {
		t.Fatalf("ApproveComment valid = %d, want 200", resp.StatusCode)
	}
	if resp, body = doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/articles/%d/comments", artID), "", nil); resp.StatusCode != http.StatusOK || !strings.Contains(body, "Komentar menunggu moderasi") {
		t.Fatalf("GetArticleComments = (%d, %s)", resp.StatusCode, body)
	}
	if resp, _ = doHardeningReq(t, app, http.MethodDelete, "/admin/comments/99999", "", nil); resp.StatusCode != http.StatusNotFound {
		t.Fatalf("DeleteComment missing = %d, want 404", resp.StatusCode)
	}
	if resp, _ = doHardeningReq(t, app, http.MethodDelete, fmt.Sprintf("/admin/comments/%d", cResp.Data.ID), "", nil); resp.StatusCode != http.StatusOK {
		t.Fatalf("DeleteComment valid = %d, want 200", resp.StatusCode)
	}

	// Disable comments -> 403 on StoreComment.
	_, _ = doHardeningReq(t, app, http.MethodPut, fmt.Sprintf("/articles/%d", artID), `{"is_comments_enabled":false}`, nil)
	if resp, _ = doHardeningReq(t, app, http.MethodPost, fmt.Sprintf("/articles/%d/comments", artID), `{"author_name":"X","content":"Y"}`, nil); resp.StatusCode != http.StatusForbidden {
		t.Fatalf("StoreComment when disabled = %d, want 403", resp.StatusCode)
	}

	// 6. Destroy missing -> 404; valid -> 200.
	if resp, _ = doHardeningReq(t, app, http.MethodDelete, "/articles/99999", "", nil); resp.StatusCode != http.StatusNotFound {
		t.Fatalf("Destroy missing = %d, want 404", resp.StatusCode)
	}
	if resp, _ = doHardeningReq(t, app, http.MethodDelete, fmt.Sprintf("/articles/%d", artID), "", nil); resp.StatusCode != http.StatusOK {
		t.Fatalf("Destroy valid = %d, want 200", resp.StatusCode)
	}
}

func TestClientLogFinanceQueryDormancyAndCategoryHandlersHardening(t *testing.T) {
	// 1. ClientLogHandler (clipClientLog redaction/bounds + LogClientError branches).
	if clipClientLog("abc", 0) != "" || clipClientLog("abc", -5) != "" {
		t.Fatal("clipClientLog with non-positive max must return empty")
	}
	clipped := clipClientLog("Bearer secretTok123 email user@catavor.id ?token=xyz999 "+strings.Repeat("a", 50), 60)
	if strings.Contains(clipped, "secretTok123") || strings.Contains(clipped, "user@catavor.id") || strings.Contains(clipped, "xyz999") || !strings.HasSuffix(clipped, "…[dipotong]") {
		t.Fatalf("clipClientLog redaction/truncation mismatch: %q", clipped)
	}
	logApp := fiber.New()
	logApp.Post("/client-log", LogClientError)
	if resp, _ := doHardeningReq(t, logApp, http.MethodPost, "/client-log", `{"message":"ignored"}`, map[string]string{"X-Hp-Check": "bot"}); resp.StatusCode != http.StatusOK {
		t.Fatalf("LogClientError honeypot = %d, want 200", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, logApp, http.MethodPost, "/client-log", "{bad", nil); resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("LogClientError bad json = %d, want 400", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, logApp, http.MethodPost, "/client-log", `{"message":"  ","stack":""}`, nil); resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("LogClientError empty = %d, want 400", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, logApp, http.MethodPost, "/client-log", `{"message":"Crash in UI","stack":"Error: boom\n  at app.js:1","section":"checkout","component":"PayModal","platform":"mobile","build":"1.0","url":"/checkout?token=abc","tags":["t1","t2","t3","t4","t5","t6"]}`, nil); resp.StatusCode != http.StatusOK {
		t.Fatalf("LogClientError valid = %d, want 200", resp.StatusCode)
	}

	// 2. finance_pages.go pure query parser, search escaping, and facet aggregation.
	if got := financeSearchPattern(`a%b_c\d`); got != `%a\%b\_c\\d%` {
		t.Fatalf("financeSearchPattern = %q", got)
	}
	qApp := fiber.New()
	qApp.Get("/fq", func(c *fiber.Ctx) error {
		q, err := parseFinanceQuery(c, "channel")
		if err != nil {
			return err
		}
		return c.JSON(q)
	})
	for _, bad := range []string{"/fq?page=0", "/fq?limit=101", "/fq?q=" + strings.Repeat("a", 151)} {
		if resp, _ := doHardeningReq(t, qApp, http.MethodGet, bad, "", nil); resp.StatusCode != http.StatusBadRequest {
			t.Fatalf("parseFinanceQuery %s = %d, want 400", bad, resp.StatusCode)
		}
	}
	if resp, _ := doHardeningReq(t, qApp, http.MethodGet, "/fq?page=2&limit=25&status=all&channel=manual_bank&q=INV", "", nil); resp.StatusCode != http.StatusOK {
		t.Fatalf("parseFinanceQuery valid = %d, want 200", resp.StatusCode)
	}
	agg := (financeQuery{Page: 9, Limit: 10, Status: "active", Kind: "discount"}).aggregate([]financeBucket{
		{State: "active", Kind: "discount", Raw: "active", N: 3, Revenue: "150000"},
		{State: "inactive", Kind: "free", Raw: "inactive", N: 2},
	}, "type")
	if agg.Total != 3 || agg.Page != 1 || agg.Facets["type"]["discount"] != 3 {
		t.Fatalf("financeQuery.aggregate unexpected: %+v", agg)
	}

	// 3. DormancyHandler edge & multi-store context paths.
	db := openHandlerHardeningDB(t)
	nilDormH := NewDormancyHandler(nil)
	nilDormApp := fiber.New()
	nilDormApp.Get("/reactivate", nilDormH.HandlePublicReactivateStore)
	nilDormApp.Post("/reactivate", nilDormH.HandlePublicReactivateStoreConfirm)
	nilDormApp.Post("/extend", nilDormH.HandleExtendStoreActivity)
	nilDormApp.Get("/metrics", nilDormH.HandleGetDormancyMetrics)
	for _, tc := range [][2]string{
		{http.MethodGet, "/reactivate"},
		{http.MethodPost, "/reactivate"},
		{http.MethodPost, "/extend"},
		{http.MethodGet, "/metrics"},
	} {
		if resp, _ := doHardeningReq(t, nilDormApp, tc[0], tc[1], "", nil); resp.StatusCode != http.StatusServiceUnavailable {
			t.Fatalf("DormancyHandler %s %s (nil db) = %d, want 503", tc[0], tc[1], resp.StatusCode)
		}
	}

	owner := models.User{Name: "Multi Store Owner", Email: "dorm-multi@catavor.test", PlatformRole: "merchant"}
	emptyOwner := models.User{Name: "Zero Store Owner", Email: "dorm-zero@catavor.test", PlatformRole: "merchant"}
	db.Create(&owner)
	db.Create(&emptyOwner)
	s1 := models.Store{UserID: owner.ID, Slug: "dorm-s1", StoreTitle: "Dorm S1", DormancyStatus: "warning_30d"}
	s2 := models.Store{UserID: owner.ID, Slug: "dorm-s2", StoreTitle: "Dorm S2", DormancyStatus: "active"}
	db.Create(&s1)
	db.Create(&s2)

	dormH := NewDormancyHandler(db)
	dormApp := fiber.New()
	dormApp.Get("/reactivate", dormH.HandlePublicReactivateStore)
	dormApp.Post("/reactivate", dormH.HandlePublicReactivateStoreConfirm)
	dormApp.Get("/metrics", dormH.HandleGetDormancyMetrics)
	dormApp.Post("/extend-unauth", dormH.HandleExtendStoreActivity)
	dormApp.Post("/extend-multi", func(c *fiber.Ctx) error {
		c.Locals("user", &owner)
		return dormH.HandleExtendStoreActivity(c)
	})
	dormApp.Post("/extend-zero", func(c *fiber.Ctx) error {
		c.Locals("user", &emptyOwner)
		return dormH.HandleExtendStoreActivity(c)
	})

	if resp, _ := doHardeningReq(t, dormApp, http.MethodGet, "/reactivate", "", nil); resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("GET /reactivate empty token = %d, want 400", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, dormApp, http.MethodGet, "/reactivate?token=bad-token", "", nil); resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("GET /reactivate invalid token = %d, want 400", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, dormApp, http.MethodPost, "/reactivate", `{"token":""}`, nil); resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("POST /reactivate empty token = %d, want 400", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, dormApp, http.MethodPost, "/reactivate", `{"token":"bad-token"}`, nil); resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("POST /reactivate invalid token = %d, want 400", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, dormApp, http.MethodPost, "/extend-unauth", "", nil); resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("POST /extend-unauth = %d, want 401", resp.StatusCode)
	}
	if resp, body := doHardeningReq(t, dormApp, http.MethodPost, "/extend-multi", "", nil); resp.StatusCode != http.StatusBadRequest || !strings.Contains(body, "STORE_CONTEXT_REQUIRED") {
		t.Fatalf("POST /extend-multi without slug = (%d, %s), want 400 STORE_CONTEXT_REQUIRED", resp.StatusCode, body)
	}
	if resp, _ := doHardeningReq(t, dormApp, http.MethodPost, "/extend-multi", "", map[string]string{"X-Store-Slug": s1.Slug}); resp.StatusCode != http.StatusOK {
		t.Fatalf("POST /extend-multi with X-Store-Slug = %d, want 200", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, dormApp, http.MethodPost, "/extend-zero", "", nil); resp.StatusCode != http.StatusNotFound {
		t.Fatalf("POST /extend-zero = %d, want 404", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, dormApp, http.MethodGet, "/metrics", "", nil); resp.StatusCode != http.StatusOK {
		t.Fatalf("GET /metrics = %d, want 200", resp.StatusCode)
	}

	// 4. CategoryHandler edge branches (Index, Store, Update, Destroy).
	catH := NewCategoryHandler(db, &config.Config{AppEnv: "local"})
	nilCatH := NewCategoryHandler(nil)
	catApp := fiber.New()
	catApp.Get("/nil-idx", nilCatH.Index)
	catApp.Get("/no-store", catH.Index)
	catApp.Get("/pub/:slug", catH.Index)
	catApp.Post("/no-store", catH.Store)
	catApp.Put("/no-store/:id", catH.Update)
	catApp.Delete("/no-store/:id", catH.Destroy)
	catApp.Post("/cats", func(c *fiber.Ctx) error { c.Locals("store", &s1); return catH.Store(c) })
	catApp.Put("/cats/:id", func(c *fiber.Ctx) error { c.Locals("store", &s1); return catH.Update(c) })
	catApp.Delete("/cats/:id", func(c *fiber.Ctx) error { c.Locals("store", &s1); return catH.Destroy(c) })

	db.Create(&models.BlacklistedSlug{Slug: "banned-cat-slug"})
	suspCatStore := models.Store{UserID: owner.ID, Slug: "susp-cat-slug", StoreTitle: "Susp Cat", IsSuspended: true, DormancyStatus: "suspended"}
	db.Create(&suspCatStore)

	if resp, _ := doHardeningReq(t, catApp, http.MethodGet, "/nil-idx", "", nil); resp.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("Category Index nil db = %d, want 503", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, catApp, http.MethodGet, "/no-store", "", nil); resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("Category Index no store = %d, want 400", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, catApp, http.MethodGet, "/pub/banned-cat-slug", "", nil); resp.StatusCode != http.StatusNotFound {
		t.Fatalf("Category Index blacklisted slug = %d, want 404", resp.StatusCode)
	}
	if resp, body := doHardeningReq(t, catApp, http.MethodGet, "/pub/susp-cat-slug", "", nil); resp.StatusCode != http.StatusOK || !strings.Contains(body, `"is_suspended":true`) {
		t.Fatalf("Category Index suspended store = (%d, %s)", resp.StatusCode, body)
	}
	if resp, _ := doHardeningReq(t, catApp, http.MethodPost, "/no-store", `{"name":"A"}`, nil); resp.StatusCode != http.StatusForbidden {
		t.Fatalf("Category Store no store = %d, want 403", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, catApp, http.MethodPost, "/cats", "{bad", nil); resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("Category Store bad json = %d, want 400", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, catApp, http.MethodPost, "/cats", `{"name":""}`, nil); resp.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("Category Store empty name = %d, want 422", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, catApp, http.MethodPost, "/cats", `{"name":"InvalidType","product_type":"spaceship"}`, nil); resp.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("Category Store invalid type = %d, want 422", resp.StatusCode)
	}
	respCat, bodyCat := doHardeningReq(t, catApp, http.MethodPost, "/cats", `{"name":"Makanan Ringan","product_type":"food","is_active":false}`, nil)
	if respCat.StatusCode != http.StatusCreated {
		t.Fatalf("Category Store valid inactive = (%d, %s)", respCat.StatusCode, bodyCat)
	}
	var catResp struct {
		Data models.Category `json:"data"`
	}
	_ = json.Unmarshal([]byte(bodyCat), &catResp)
	if resp, _ := doHardeningReq(t, catApp, http.MethodPost, "/cats", `{"name":"Makanan Ringan","product_type":"food"}`, nil); resp.StatusCode != http.StatusConflict {
		t.Fatalf("Category Store duplicate = %d, want 409", resp.StatusCode)
	}
	// Second category for duplicate update collision test.
	_, _ = doHardeningReq(t, catApp, http.MethodPost, "/cats", `{"name":"Minuman Dingin","product_type":"food"}`, nil)
	if resp, _ := doHardeningReq(t, catApp, http.MethodGet, "/pub/"+s1.Slug+"?product_type=food", "", nil); resp.StatusCode != http.StatusOK {
		t.Fatalf("Category public Index = %d, want 200", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, catApp, http.MethodPut, "/no-store/1", `{"name":"X"}`, nil); resp.StatusCode != http.StatusForbidden {
		t.Fatalf("Category Update no store = %d, want 403", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, catApp, http.MethodPut, "/cats/99999", `{"name":"X"}`, nil); resp.StatusCode != http.StatusNotFound {
		t.Fatalf("Category Update missing = %d, want 404", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, catApp, http.MethodPut, fmt.Sprintf("/cats/%d", catResp.Data.ID), "{bad", nil); resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("Category Update bad json = %d, want 400", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, catApp, http.MethodPut, fmt.Sprintf("/cats/%d", catResp.Data.ID), `{"name":"  "}`, nil); resp.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("Category Update empty name = %d, want 422", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, catApp, http.MethodPut, fmt.Sprintf("/cats/%d", catResp.Data.ID), `{"name":"Minuman Dingin"}`, nil); resp.StatusCode != http.StatusConflict {
		t.Fatalf("Category Update duplicate = %d, want 409", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, catApp, http.MethodPut, fmt.Sprintf("/cats/%d", catResp.Data.ID), `{"name":"Camilan","sort_order":2,"is_active":true}`, nil); resp.StatusCode != http.StatusOK {
		t.Fatalf("Category Update valid = %d, want 200", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, catApp, http.MethodDelete, "/no-store/1", "", nil); resp.StatusCode != http.StatusForbidden {
		t.Fatalf("Category Destroy no store = %d, want 403", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, catApp, http.MethodDelete, "/cats/99999", "", nil); resp.StatusCode != http.StatusNotFound {
		t.Fatalf("Category Destroy missing = %d, want 404", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, catApp, http.MethodDelete, fmt.Sprintf("/cats/%d", catResp.Data.ID), "", nil); resp.StatusCode != http.StatusOK {
		t.Fatalf("Category Destroy valid = %d, want 200", resp.StatusCode)
	}
}
