package handlers

import (
	"fmt"
	"strings"
	"testing"

	"catavor-backend/internal/models"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func w6SetupFAQAndCategoryDB(t *testing.T, prefix string) *gorm.DB {
	t.Helper()
	db := w4OpenSharedMemoryDB(t, prefix)
	if sqlDB, err := db.DB(); err == nil {
		sqlDB.SetMaxOpenConns(1)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.UserSession{},
		&models.Store{},
		&models.BlacklistedSlug{},
		&models.Category{},
		&models.Product{},
		&models.PlatformFAQ{},
		&models.ActivityLog{},
	); err != nil {
		t.Fatalf("automigrate %s: %v", prefix, err)
	}
	return db
}

func TestW6_FAQHandler_FullLifecycleAndNilGuards(t *testing.T) {
	// 1. Nil-DB 503 guards across all 7 endpoints + direct recordFAQActivity nil-db safety
	nilH := NewFAQHandler(nil)
	nilApp := fiber.New()
	nilApp.Get("/pub", nilH.GetPublicFAQs)
	nilApp.Get("/admin", nilH.GetAdminFAQs)
	nilApp.Post("/admin", nilH.CreateFAQ)
	nilApp.Put("/admin/:id", nilH.UpdateFAQ)
	nilApp.Delete("/admin/:id", nilH.DeleteFAQ)
	nilApp.Put("/admin/reorder", nilH.ReorderFAQs)
	nilApp.Post("/admin/reset", nilH.ResetDefaultFAQs)
	nilApp.Get("/record-nil", func(c *fiber.Ctx) error {
		nilH.recordFAQActivity(c, "test", "title", "desc", nil)
		return c.SendStatus(fiber.StatusOK)
	})

	nilCases := [][2]string{
		{"GET", "/pub"},
		{"GET", "/admin"},
		{"POST", "/admin"},
		{"PUT", "/admin/1"},
		{"DELETE", "/admin/1"},
		{"PUT", "/admin/reorder"},
		{"POST", "/admin/reset"},
	}
	for _, tc := range nilCases {
		if code, _ := w5Req(t, nilApp, tc[0], tc[1], `{}`, nil); code != fiber.StatusServiceUnavailable {
			t.Fatalf("nil-db %s %s expected 503, got %d", tc[0], tc[1], code)
		}
	}
	if code, _ := w5Req(t, nilApp, "GET", "/record-nil", "", nil); code != fiber.StatusOK {
		t.Fatalf("recordFAQActivity nil-db expected 200, got %d", code)
	}

	// 2. Full CRUD, actor resolution (user_id fallback + empty actor), inactive creation, reorder, reset
	db := w6SetupFAQAndCategoryDB(t, "w6_faq")
	admin := models.User{
		Name:         "FAQ Admin",
		Email:        "faq-admin@w6.test",
		Password:     "x",
		PlatformRole: "superadmin",
	}
	mustCreate(t, db, &admin)

	h := NewFAQHandler(db)
	actorMode := "user_id"
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		switch actorMode {
		case "user_id":
			c.Locals("user_id", admin.ID)
		case "user":
			c.Locals("user", &admin)
		case "none":
			// leave empty to exercise fallback actorRole = "superadmin"
		}
		return c.Next()
	})
	app.Get("/pub", h.GetPublicFAQs)
	app.Get("/admin", h.GetAdminFAQs)
	app.Post("/admin", h.CreateFAQ)
	app.Put("/admin/reorder", h.ReorderFAQs)
	app.Put("/admin/:id", h.UpdateFAQ)
	app.Delete("/admin/:id", h.DeleteFAQ)
	app.Post("/admin/reset", h.ResetDefaultFAQs)

	// Bad JSON, empty question, empty answer
	if code, _ := w5Req(t, app, "POST", "/admin", `{bad`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("bad JSON CreateFAQ expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/admin", `{"question":"   ","answer":"Ada"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("empty question expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/admin", `{"question":"Apa?","answer":"  "}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("empty answer expected 400, got %d", code)
	}

	// Create inactive item with explicit sort_order via Locals("user_id")
	code, body := w5Req(t, app, "POST", "/admin", `{"question":"Pertanyaan Nonaktif","answer":"Jawaban 1","category":"","sort_order":7,"is_active":false}`, nil)
	if code != fiber.StatusCreated {
		t.Fatalf("create inactive FAQ expected 201, got %d body=%s", code, body)
	}
	parsed := w4ParseJSONBody(t, body)
	dataMap := parsed["data"].(map[string]interface{})
	faq1ID := uint(dataMap["id"].(float64))
	if dataMap["is_active"] != false {
		t.Fatalf("expected is_active=false persisted, got %v", dataMap["is_active"])
	}
	if dataMap["category"] != "umum" {
		t.Fatalf("expected default category 'umum', got %v", dataMap["category"])
	}

	// Create active item with auto sort_order and no actor (hits actorRole fallback)
	actorMode = "none"
	code, body = w5Req(t, app, "POST", "/admin", `{"question":"Pertanyaan Aktif","answer":"Jawaban 2","category":"Billing"}`, nil)
	if code != fiber.StatusCreated {
		t.Fatalf("create active FAQ expected 201, got %d body=%s", code, body)
	}
	faq2ID := uint(w4ParseJSONBody(t, body)["data"].(map[string]interface{})["id"].(float64))

	// GetPublicFAQs returns only active, GetAdminFAQs returns both
	code, pubBody := w5Req(t, app, "GET", "/pub", "", nil)
	if code != fiber.StatusOK || !strings.Contains(pubBody, "Pertanyaan Aktif") || strings.Contains(pubBody, "Pertanyaan Nonaktif") {
		t.Fatalf("GetPublicFAQs unexpected: code=%d body=%s", code, pubBody)
	}
	code, admBody := w5Req(t, app, "GET", "/admin", "", nil)
	if code != fiber.StatusOK || !strings.Contains(admBody, "Pertanyaan Nonaktif") {
		t.Fatalf("GetAdminFAQs unexpected: code=%d body=%s", code, admBody)
	}

	// UpdateFAQ error & success branches
	actorMode = "user"
	if code, _ := w5Req(t, app, "PUT", "/admin/0", `{}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("UpdateFAQ id=0 expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", "/admin/99999", `{"question":"X"}`, nil); code != fiber.StatusNotFound {
		t.Fatalf("UpdateFAQ missing expected 404, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", fmt.Sprintf("/admin/%d", faq1ID), `{bad`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("UpdateFAQ bad json expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", fmt.Sprintf("/admin/%d", faq1ID), `{"question":"   "}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("UpdateFAQ blank sanitized question expected 400, got %d", code)
	}
	code, body = w5Req(t, app, "PUT", fmt.Sprintf("/admin/%d", faq1ID), `{"question":"Pertanyaan Baru","answer":"Jawaban Baru","category":"Teknis","sort_order":2,"is_active":true}`, nil)
	if code != fiber.StatusOK || !strings.Contains(body, "Pertanyaan Baru") {
		t.Fatalf("UpdateFAQ valid expected 200, got %d body=%s", code, body)
	}

	// ReorderFAQs error & success
	if code, _ := w5Req(t, app, "PUT", "/admin/reorder", `{"ids":[]}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("ReorderFAQs empty expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", "/admin/reorder", fmt.Sprintf(`{"ids":[%d,%d]}`, faq2ID, faq1ID), nil); code != fiber.StatusOK {
		t.Fatalf("ReorderFAQs valid expected 200, got %d", code)
	}

	// DeleteFAQ error & success
	if code, _ := w5Req(t, app, "DELETE", "/admin/abc", "", nil); code != fiber.StatusBadRequest {
		t.Fatalf("DeleteFAQ invalid id expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "DELETE", "/admin/99999", "", nil); code != fiber.StatusNotFound {
		t.Fatalf("DeleteFAQ missing expected 404, got %d", code)
	}
	if code, _ := w5Req(t, app, "DELETE", fmt.Sprintf("/admin/%d", faq1ID), "", nil); code != fiber.StatusOK {
		t.Fatalf("DeleteFAQ valid expected 200, got %d", code)
	}

	// ResetDefaultFAQs
	if code, _ := w5Req(t, app, "POST", "/admin/reset", `{}`, nil); code != fiber.StatusOK {
		t.Fatalf("ResetDefaultFAQs expected 200, got %d", code)
	}

	// 3. Broken DB error branches (missing table -> 500)
	brokenDB := w4OpenSharedMemoryDB(t, "w6_faq_broken")
	if sqlDB, err := brokenDB.DB(); err == nil {
		sqlDB.SetMaxOpenConns(1)
	}
	bh := NewFAQHandler(brokenDB)
	bApp := fiber.New()
	bApp.Get("/pub", bh.GetPublicFAQs)
	bApp.Get("/admin", bh.GetAdminFAQs)
	bApp.Post("/admin", bh.CreateFAQ)
	bApp.Put("/admin/reorder", bh.ReorderFAQs)
	bApp.Post("/admin/reset", bh.ResetDefaultFAQs)
	if code, _ := w5Req(t, bApp, "GET", "/pub", "", nil); code != fiber.StatusInternalServerError {
		t.Fatalf("broken DB GetPublicFAQs expected 500, got %d", code)
	}
	if code, _ := w5Req(t, bApp, "GET", "/admin", "", nil); code != fiber.StatusInternalServerError {
		t.Fatalf("broken DB GetAdminFAQs expected 500, got %d", code)
	}
	if code, _ := w5Req(t, bApp, "POST", "/admin", `{"question":"Q","answer":"A"}`, nil); code != fiber.StatusInternalServerError {
		t.Fatalf("broken DB CreateFAQ expected 500, got %d", code)
	}
	if code, _ := w5Req(t, bApp, "PUT", "/admin/reorder", `{"ids":[1]}`, nil); code != fiber.StatusInternalServerError {
		t.Fatalf("broken DB ReorderFAQs expected 500, got %d", code)
	}
	if code, _ := w5Req(t, bApp, "POST", "/admin/reset", `{}`, nil); code != fiber.StatusInternalServerError {
		t.Fatalf("broken DB ResetDefaultFAQs expected 500, got %d", code)
	}
}

func TestW6_CategoryHandler_HardeningAndNilGuards(t *testing.T) {
	// 1. Nil-DB 503 guards across ALL 4 endpoints (proves Step 2 fix for Store/Update/Destroy)
	nilH := NewCategoryHandler(nil, testCfg())
	nilApp := fiber.New()
	nilApp.Use(func(c *fiber.Ctx) error {
		c.Locals("store", &models.Store{ID: 1, Slug: "nil-store"})
		return c.Next()
	})
	nilApp.Get("/cats", nilH.Index)
	nilApp.Post("/cats", nilH.Store)
	nilApp.Put("/cats/:id", nilH.Update)
	nilApp.Delete("/cats/:id", nilH.Destroy)
	for _, tc := range [][2]string{{"GET", "/cats"}, {"POST", "/cats"}, {"PUT", "/cats/1"}, {"DELETE", "/cats/1"}} {
		if code, _ := w5Req(t, nilApp, tc[0], tc[1], `{"name":"Test"}`, nil); code != fiber.StatusServiceUnavailable {
			t.Fatalf("nil-db CategoryHandler %s %s expected 503, got %d", tc[0], tc[1], code)
		}
	}

	InvalidateStoreCategoriesCache(nil, 0)

	// 2. Full Index, Store, Update, Destroy coverage
	db := w6SetupFAQAndCategoryDB(t, "w6_cat")
	cfg := testCfg()
	owner := models.User{Name: "Cat Owner", Email: "cat-owner@w6.test", Password: "x", PlatformRole: "merchant"}
	mustCreate(t, db, &owner)
	store := models.Store{UserID: owner.ID, Slug: "toko-kucing-w6", StoreTitle: "Toko Kucing W6"}
	mustCreate(t, db, &store)
	suspendedStore := models.Store{UserID: owner.ID, Slug: "toko-susp-w6", StoreTitle: "Toko Susp", IsSuspended: true}
	mustCreate(t, db, &suspendedStore)
	bannedStore := models.Store{UserID: owner.ID, Slug: "toko-ban-w6", StoreTitle: "Toko Ban", DormancyStatus: "banned"}
	mustCreate(t, db, &bannedStore)
	mustCreate(t, db, &models.BlacklistedSlug{Slug: "toko-blacklisted-w6", Reason: "policy"})

	h := NewCategoryHandler(db, cfg)
	var activeStore *models.Store
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		if activeStore != nil {
			c.Locals("store", activeStore)
		}
		return c.Next()
	})
	app.Get("/cats", h.Index)
	app.Get("/public/:slug/cats", h.Index)
	app.Post("/cats", h.Store)
	app.Put("/cats/:id", h.Update)
	app.Delete("/cats/:id", h.Destroy)

	// No store / slug -> 400 on Index, 403 on Store/Update/Destroy
	if code, _ := w5Req(t, app, "GET", "/cats", "", nil); code != fiber.StatusBadRequest {
		t.Fatalf("Index without store/slug expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/cats", `{"name":"X"}`, nil); code != fiber.StatusForbidden {
		t.Fatalf("Store without store expected 403, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", "/cats/1", `{"name":"X"}`, nil); code != fiber.StatusForbidden {
		t.Fatalf("Update without store expected 403, got %d", code)
	}
	if code, _ := w5Req(t, app, "DELETE", "/cats/1", "", nil); code != fiber.StatusForbidden {
		t.Fatalf("Destroy without store expected 403, got %d", code)
	}

	// Public slug lookups: blacklisted, banned, unknown, suspended
	if code, _ := w5Req(t, app, "GET", "/public/toko-blacklisted-w6/cats", "", nil); code != fiber.StatusNotFound {
		t.Fatalf("blacklisted slug expected 404, got %d", code)
	}
	if code, _ := w5Req(t, app, "GET", "/public/toko-ban-w6/cats", "", nil); code != fiber.StatusNotFound {
		t.Fatalf("banned slug expected 404, got %d", code)
	}
	if code, _ := w5Req(t, app, "GET", "/public/toko-missing-w6/cats", "", nil); code != fiber.StatusNotFound {
		t.Fatalf("missing slug expected 404, got %d", code)
	}
	code, body := w5Req(t, app, "GET", "/public/toko-susp-w6/cats", "", nil)
	if code != fiber.StatusOK || !strings.Contains(body, `"is_suspended":true`) {
		t.Fatalf("suspended public expected 200 is_suspended, got %d body=%s", code, body)
	}

	// Merchant CRUD with activeStore
	activeStore = &store
	if code, _ := w5Req(t, app, "POST", "/cats", `{bad`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("Store bad json expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/cats", `{"name":"   "}`, nil); code != fiber.StatusUnprocessableEntity {
		t.Fatalf("Store blank name expected 422, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/cats", `{"name":"InvalidType","product_type":"rocket"}`, nil); code != fiber.StatusUnprocessableEntity {
		t.Fatalf("Store invalid product_type expected 422, got %d", code)
	}

	// Empty product_type defaults to physical + symbol-only name falls back to kategori-* slug + is_active=false
	code, body = w5Req(t, app, "POST", "/cats", `{"name":"***","product_type":"","sort_order":3,"is_active":false}`, nil)
	if code != fiber.StatusCreated {
		t.Fatalf("Store symbol fallback expected 201, got %d body=%s", code, body)
	}
	cat1 := w4ParseJSONBody(t, body)["data"].(map[string]interface{})
	cat1ID := uint(cat1["id"].(float64))
	if !strings.HasPrefix(cat1["slug"].(string), "kategori-") || cat1["is_active"] != false {
		t.Fatalf("unexpected symbol cat: %+v", cat1)
	}

	// Duplicate name -> 409
	if code, _ := w5Req(t, app, "POST", "/cats", `{"name":"***","product_type":"physical"}`, nil); code != fiber.StatusConflict {
		t.Fatalf("Store duplicate expected 409, got %d", code)
	}

	// Second active category in food
	code, body = w5Req(t, app, "POST", "/cats", `{"name":"Minuman Segar","product_type":"food","sort_order":1}`, nil)
	if code != fiber.StatusCreated {
		t.Fatalf("Store food expected 201, got %d body=%s", code, body)
	}
	cat2ID := uint(w4ParseJSONBody(t, body)["data"].(map[string]interface{})["id"].(float64))

	// Index with product_type=all and specific product_type
	if code, body := w5Req(t, app, "GET", "/cats?product_type=all", "", nil); code != fiber.StatusOK || !strings.Contains(body, "Minuman Segar") {
		t.Fatalf("Index product_type=all expected 200, got %d body=%s", code, body)
	}
	if code, body := w5Req(t, app, "GET", "/cats?product_type=food", "", nil); code != fiber.StatusOK || !strings.Contains(body, "Minuman Segar") {
		t.Fatalf("Index product_type=food expected 200, got %d body=%s", code, body)
	}

	// Update error & symbol-slug fallback & duplicate & valid update
	if code, _ := w5Req(t, app, "PUT", "/cats/99999", `{"name":"X"}`, nil); code != fiber.StatusNotFound {
		t.Fatalf("Update missing expected 404, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", fmt.Sprintf("/cats/%d", cat1ID), `{bad`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("Update bad json expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", fmt.Sprintf("/cats/%d", cat1ID), `{"name":"   "}`, nil); code != fiber.StatusUnprocessableEntity {
		t.Fatalf("Update blank name expected 422, got %d", code)
	}
	code, body = w5Req(t, app, "PUT", fmt.Sprintf("/cats/%d", cat1ID), `{"name":"---","sort_order":5,"is_active":true}`, nil)
	if code != fiber.StatusOK || !strings.Contains(body, fmt.Sprintf("kategori-%d", cat1ID)) {
		t.Fatalf("Update symbol slug fallback expected 200, got %d body=%s", code, body)
	}

	// Attach product to cat2 then Destroy cat2 -> detaches product.CategoryID to nil
	prod := models.Product{StoreID: store.ID, Name: "Es Teh", CategoryID: &cat2ID, ProductType: "food", IsActive: true}
	mustCreate(t, db, &prod)
	if code, _ := w5Req(t, app, "DELETE", "/cats/99999", "", nil); code != fiber.StatusNotFound {
		t.Fatalf("Destroy missing expected 404, got %d", code)
	}
	if code, _ := w5Req(t, app, "DELETE", fmt.Sprintf("/cats/%d", cat2ID), "", nil); code != fiber.StatusOK {
		t.Fatalf("Destroy valid expected 200, got %d", code)
	}
	var refreshedProd models.Product
	if err := db.First(&refreshedProd, prod.ID).Error; err != nil || refreshedProd.CategoryID != nil {
		t.Fatalf("expected product.CategoryID detached to nil, got %+v err=%v", refreshedProd.CategoryID, err)
	}

	// Broken DB error branches for CategoryHandler
	brokenDB := w4OpenSharedMemoryDB(t, "w6_cat_broken")
	if sqlDB, err := brokenDB.DB(); err == nil {
		sqlDB.SetMaxOpenConns(1)
	}
	bh := NewCategoryHandler(brokenDB, cfg)
	bApp := fiber.New()
	bApp.Use(func(c *fiber.Ctx) error {
		c.Locals("store", &models.Store{ID: 1, Slug: "broken"})
		return c.Next()
	})
	bApp.Get("/cats", bh.Index)
	bApp.Post("/cats", bh.Store)
	if code, _ := w5Req(t, bApp, "GET", "/cats", "", nil); code != fiber.StatusInternalServerError {
		t.Fatalf("broken DB Category Index expected 500, got %d", code)
	}
	if code, _ := w5Req(t, bApp, "POST", "/cats", `{"name":"FailCat"}`, nil); code != fiber.StatusInternalServerError {
		t.Fatalf("broken DB Category Store expected 500, got %d", code)
	}
}

func TestW6_ActivityLogHandler_SafeLocalsAndNilDB(t *testing.T) {
	// Proves Step 2 safe Locals("user") type-assertion guards never panic on wrong type or typed-nil *models.User
	db := w6SetupFAQAndCategoryDB(t, "w6_actlog")
	h := NewActivityLogHandler(db)
	nilH := NewActivityLogHandler(nil)

	register := func(app *fiber.App, handler *ActivityLogHandler) {
		app.Get("/store-logs", handler.GetStoreActivityLogs)
		app.Get("/store-export", handler.ExportStoreActivityLogs)
		app.Get("/super-logs", handler.GetSuperadminAuditLogs)
		app.Get("/super-export", handler.ExportSuperadminAuditLogs)
		app.Get("/super-verify", handler.VerifySuperadminAuditChain)
		app.Get("/summary", handler.GetActivitySummary)
	}

	paths := []string{"/store-logs", "/store-export", "/super-logs", "/super-export", "/super-verify", "/summary"}

	// Nil DB -> 503 across all 6 endpoints
	nilApp := fiber.New()
	register(nilApp, nilH)
	for _, p := range paths {
		if code, _ := w5Req(t, nilApp, "GET", p, "", nil); code != fiber.StatusServiceUnavailable {
			t.Fatalf("ActivityLogHandler nil-db %s expected 503, got %d", p, code)
		}
	}

	// Wrong-type Locals("user") and typed-nil (*models.User)(nil) -> 401 without panic
	for _, mode := range []string{"wrong_type", "typed_nil", "missing"} {
		app := fiber.New()
		m := mode
		app.Use(func(c *fiber.Ctx) error {
			switch m {
			case "wrong_type":
				c.Locals("user", "not-a-user-pointer")
			case "typed_nil":
				var nilUser *models.User
				c.Locals("user", nilUser)
			}
			return c.Next()
		})
		register(app, h)
		for _, p := range paths {
			if code, _ := w5Req(t, app, "GET", p, "", nil); code != fiber.StatusUnauthorized {
				t.Fatalf("ActivityLogHandler mode=%s %s expected 401, got %d", mode, p, code)
			}
		}
	}
}
