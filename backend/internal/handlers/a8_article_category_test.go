package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/storage"

	"github.com/gofiber/fiber/v2"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

func newA8TestDB(t *testing.T) *gorm.DB {
	t.Helper()
	db := newTestDB(t)
	if err := db.AutoMigrate(
		&models.Article{},
		&models.Comment{},
		&models.MasterCategory{},
		&models.MasterPreset{},
	); err != nil {
		t.Fatalf("AutoMigrate A8 models: %v", err)
	}
	t.Cleanup(func() { ReloadMasterCategoryCache(nil) })
	return db
}

func TestCategoryHandler_CRUDIsolationAndValidation(t *testing.T) {
	db := newA8TestDB(t)
	cfg := testCfg()
	catH := NewCategoryHandler(db, cfg)

	storeA := models.Store{UserID: 1, Slug: "toko-kat-a", StoreTitle: "Toko Kat A", DormancyStatus: "active"}
	storeB := models.Store{UserID: 2, Slug: "toko-kat-b", StoreTitle: "Toko Kat B", DormancyStatus: "active"}
	storeSus := models.Store{UserID: 3, Slug: "toko-kat-sus", StoreTitle: "Toko Kat Sus", IsSuspended: true, DormancyStatus: "active"}
	mustCreate(t, db, &storeA)
	mustCreate(t, db, &storeB)
	mustCreate(t, db, &storeSus)
	mustCreate(t, db, &models.Category{StoreID: storeSus.ID, Name: "Rahasia Sus", Slug: "rahasia-sus", ProductType: "physical", IsActive: true})

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	withStoreA := func(c *fiber.Ctx) error {
		c.Locals("store", &storeA)
		return c.Next()
	}
	app.Get("/api/u/:slug/categories", catH.Index)
	app.Get("/api/admin/categories", withStoreA, catH.Index)
	app.Post("/api/categories", withStoreA, catH.Store)
	app.Put("/api/categories/:id", withStoreA, catH.Update)
	app.Delete("/api/categories/:id", withStoreA, catH.Destroy)

	// 1. Validasi product_type tidak dikenal ditolak 422
	badType := call(t, app, http.MethodPost, "/api/categories", map[string]any{
		"name":         "Kategori Aneh",
		"product_type": "invalid_sector",
	})
	if badType.Status != http.StatusUnprocessableEntity {
		t.Fatalf("invalid product_type status = %d, want 422 (%s)", badType.Status, badType.Raw)
	}

	// 2. Buat kategori aktif dan nonaktif untuk toko A, pastikan duplikat ditolak 409
	okCreate := call(t, app, http.MethodPost, "/api/categories", map[string]any{
		"name":         "Kopi Artisan",
		"product_type": "food",
		"sort_order":   1,
	})
	if okCreate.Status != http.StatusCreated {
		t.Fatalf("create category status = %d, want 201 (%s)", okCreate.Status, okCreate.Raw)
	}
	createdData, _ := okCreate.Body["data"].(map[string]any)
	catID := uint(createdData["id"].(float64))

	dupCreate := call(t, app, http.MethodPost, "/api/categories", map[string]any{
		"name":         "kopi artisan",
		"product_type": "food",
	})
	if dupCreate.Status != http.StatusConflict {
		t.Fatalf("duplicate category status = %d, want 409 (%s)", dupCreate.Status, dupCreate.Raw)
	}

	// Buat kategori nonaktif langsung via POST is_active: false (regression check GORM default:true)
	createInactive := call(t, app, http.MethodPost, "/api/categories", map[string]any{
		"name":         "Arsip Menu",
		"product_type": "food",
		"is_active":    false,
	})
	if createInactive.Status != http.StatusCreated {
		t.Fatalf("create inactive category status = %d, want 201 (%s)", createInactive.Status, createInactive.Raw)
	}
	inactivePayload, _ := createInactive.Body["data"].(map[string]any)
	if inactivePayload["is_active"] != false {
		t.Fatalf("expected created inactive category is_active=false, got %v", inactivePayload["is_active"])
	}

	// 3. Publik /api/u/:slug/categories hanya melihat is_active=true; merchant /api/admin/categories melihat semua
	pubList := call(t, app, http.MethodGet, "/api/u/toko-kat-a/categories", nil)
	pubData, _ := pubList.Body["data"].([]any)
	if pubList.Status != http.StatusOK || len(pubData) != 1 {
		t.Fatalf("public categories len = %d, want 1 (active only): %s", len(pubData), pubList.Raw)
	}
	adminList := call(t, app, http.MethodGet, "/api/admin/categories", nil)
	adminData, _ := adminList.Body["data"].([]any)
	if adminList.Status != http.StatusOK || len(adminData) != 2 {
		t.Fatalf("merchant categories len = %d, want 2: %s", len(adminData), adminList.Raw)
	}

	// 4. Toko suspended tidak membocorkan daftar kategori ke pengunjung publik
	susResp := call(t, app, http.MethodGet, "/api/u/toko-kat-sus/categories", nil)
	susData, _ := susResp.Body["data"].([]any)
	if susResp.Status != http.StatusOK || len(susData) != 0 || susResp.Body["is_suspended"] != true {
		t.Fatalf("suspended store categories leaked data: %s", susResp.Raw)
	}

	// 5. Update dengan nama kosong ditolak 422 & IDOR ke toko B ditolak 404
	emptyUpd := call(t, app, http.MethodPut, fmt.Sprintf("/api/categories/%d", catID), map[string]any{"name": "   "})
	if emptyUpd.Status != http.StatusUnprocessableEntity {
		t.Fatalf("empty name update status = %d, want 422", emptyUpd.Status)
	}
	catB := models.Category{StoreID: storeB.ID, Name: "Punya B", Slug: "punya-b", ProductType: "physical", IsActive: true}
	mustCreate(t, db, &catB)
	idorUpd := call(t, app, http.MethodPut, fmt.Sprintf("/api/categories/%d", catB.ID), map[string]any{"name": "Hijacked"})
	if idorUpd.Status != http.StatusNotFound {
		t.Fatalf("IDOR update status = %d, want 404", idorUpd.Status)
	}
}

func TestStoreHandler_MasterOptionsScopedProductTypeAndPresets(t *testing.T) {
	db := newA8TestDB(t)
	cfg := testCfg()
	storeH := NewStoreHandler(db, cfg)

	store := models.Store{
		UserID:         1,
		Slug:           "toko-master-opt",
		StoreTitle:     "Toko Master Opt",
		DormancyStatus: "active",
	}
	mustCreate(t, db, &store)

	// Produk lintas 2 sektor memakai nama class custom yang sama ("Eksklusif")
	prodFood := models.Product{StoreID: store.ID, Name: "Paket Food", ProductType: "food", Class: "Eksklusif", IsActive: true}
	prodPhys := models.Product{StoreID: store.ID, Name: "Tas Kulit", ProductType: "physical", Class: "Eksklusif", IsActive: true}
	mustCreate(t, db, &prodFood)
	mustCreate(t, db, &prodPhys)

	mustCreate(t, db, &models.MasterPreset{
		ProductType:             "food",
		MasterClasses:           datatypes.JSON(`["Minuman Kopi","Pastry"]`),
		MasterHabitats:          datatypes.JSON(`["Dingin"]`),
		MasterStatuses:          datatypes.JSON(`["available"]`),
		MasterShippingCoverages: datatypes.JSON(`["Dalam Kota"]`),
	})

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	withStore := func(c *fiber.Ctx) error {
		var latest models.Store
		_ = db.First(&latest, store.ID).Error
		c.Locals("store", &latest)
		return c.Next()
	}
	app.Get("/api/master-categories", storeH.GetMasterCategoriesHandler)
	app.Post("/api/stores/add-master-option", withStore, storeH.AddMasterOption)
	app.Post("/api/stores/rename-master-option", withStore, storeH.RenameMasterOption)
	app.Post("/api/stores/delete-master-option", withStore, storeH.DeleteMasterOption)
	app.Post("/api/stores/apply-master-preset", withStore, storeH.ApplyMasterPreset)

	// Guard missing store returns 403 cleanly (no panic)
	noStoreApp := fiber.New(fiber.Config{DisableStartupMessage: true})
	noStoreApp.Post("/api/stores/add-master-option", storeH.AddMasterOption)
	guardResp := call(t, noStoreApp, http.MethodPost, "/api/stores/add-master-option", map[string]any{"field": "class", "value": "Baru"})
	if guardResp.Status != http.StatusForbidden {
		t.Fatalf("missing store status = %d, want 403", guardResp.Status)
	}

	// 1. Add custom option & verify system default rejection
	sysReject := call(t, app, http.MethodPost, "/api/stores/add-master-option", map[string]any{
		"field": "class", "value": "Lainnya", "product_type": "food",
	})
	if sysReject.Status != http.StatusBadRequest {
		t.Fatalf("adding system default category status = %d, want 400", sysReject.Status)
	}
	addFood := call(t, app, http.MethodPost, "/api/stores/add-master-option", map[string]any{
		"field": "class", "value": "Eksklusif", "product_type": "food",
	})
	if addFood.Status != http.StatusOK {
		t.Fatalf("add food option status = %d, want 200 (%s)", addFood.Status, addFood.Raw)
	}
	_ = call(t, app, http.MethodPost, "/api/stores/add-master-option", map[string]any{
		"field": "class", "value": "Eksklusif", "product_type": "physical",
	})

	// 2. Rename 'Eksklusif' -> 'Signature Food' scoped ke food TIDAK boleh mengubah produk physical
	renResp := call(t, app, http.MethodPost, "/api/stores/rename-master-option", map[string]any{
		"field":        "class",
		"old_value":    "Eksklusif",
		"new_value":    "Signature Food",
		"product_type": "food",
	})
	if renResp.Status != http.StatusOK {
		t.Fatalf("rename option status = %d, want 200 (%s)", renResp.Status, renResp.Raw)
	}
	var refreshedFood, refreshedPhys models.Product
	_ = db.First(&refreshedFood, prodFood.ID).Error
	_ = db.First(&refreshedPhys, prodPhys.ID).Error
	if refreshedFood.Class != "Signature Food" || refreshedPhys.Class != "Eksklusif" {
		t.Fatalf("rename leaked across product types: food=%q phys=%q", refreshedFood.Class, refreshedPhys.Class)
	}

	// Rename ke item yang sudah ada tidak menggandakan entry di JSON
	_ = call(t, app, http.MethodPost, "/api/stores/add-master-option", map[string]any{
		"field": "class", "value": "Signature Kedua", "product_type": "food",
	})
	_ = call(t, app, http.MethodPost, "/api/stores/rename-master-option", map[string]any{
		"field": "class", "old_value": "Signature Kedua", "new_value": "signature food", "product_type": "food",
	})
	var afterStore models.Store
	_ = db.First(&afterStore, store.ID).Error
	var catMap map[string][]string
	_ = json.Unmarshal(afterStore.MasterCategories, &catMap)
	sigCount := 0
	for _, c := range catMap["food"] {
		if strings.EqualFold(c, "signature food") {
			sigCount++
		}
	}
	if sigCount != 1 {
		t.Fatalf("expected deduplicated rename entry in MasterCategories[food], got %v", catMap["food"])
	}

	// 3. Delete option scoped ke food + ganti produk dengan replacement
	delResp := call(t, app, http.MethodPost, "/api/stores/delete-master-option", map[string]any{
		"field":              "class",
		"value":              "Signature Food",
		"replacement_option": "Lainnya",
		"product_type":       "food",
	})
	if delResp.Status != http.StatusOK {
		t.Fatalf("delete option status = %d, want 200 (%s)", delResp.Status, delResp.Raw)
	}
	_ = db.First(&refreshedFood, prodFood.ID).Error
	_ = db.First(&refreshedPhys, prodPhys.ID).Error
	if refreshedFood.Class != "Lainnya" || refreshedPhys.Class != "Eksklusif" {
		t.Fatalf("delete replacement leaked across product types: food=%q phys=%q", refreshedFood.Class, refreshedPhys.Class)
	}

	// 4. ApplyMasterPreset menyinkronkan MasterClasses dan MasterCategories[preset]
	presetResp := call(t, app, http.MethodPost, "/api/stores/apply-master-preset", map[string]any{"preset": "food"})
	if presetResp.Status != http.StatusOK {
		t.Fatalf("apply preset status = %d, want 200 (%s)", presetResp.Status, presetResp.Raw)
	}
	_ = db.First(&afterStore, store.ID).Error
	_ = json.Unmarshal(afterStore.MasterCategories, &catMap)
	if len(catMap["food"]) != 2 || catMap["food"][0] != "Minuman Kopi" {
		t.Fatalf("ApplyMasterPreset did not sync MasterCategories[food], got %v", catMap["food"])
	}

	// 5. GetMasterCategoriesHandler
	mcResp := call(t, app, http.MethodGet, "/api/master-categories", nil)
	if mcResp.Status != http.StatusOK || mcResp.Body["categories"] == nil {
		t.Fatalf("GET /api/master-categories unexpected: %d %s", mcResp.Status, mcResp.Raw)
	}
}

func TestArticleHandler_DeadPathHardening(t *testing.T) {
	db := newA8TestDB(t)
	artH := NewArticleHandler(db)

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Get("/articles", artH.Index)
	app.Get("/articles/:id", artH.Show)
	app.Post("/articles", artH.Store)
	app.Put("/articles/:id", artH.Update)
	app.Delete("/articles/:id", artH.Destroy)
	app.Post("/articles/:id/comments", artH.StoreComment)
	app.Put("/admin/comments/:id/approve", artH.ApproveComment)
	app.Delete("/admin/comments/:id", artH.DeleteComment)

	// 1. Create two articles & verify slug duplicate returns 409
	a1Resp := call(t, app, http.MethodPost, "/articles", map[string]any{
		"title":               "Panduan A8",
		"slug":                "panduan-a8",
		"content":             "<p>Isi artikel</p>",
		"is_comments_enabled": true,
	})
	if a1Resp.Status != http.StatusCreated {
		t.Fatalf("create article 1 = %d, want 201", a1Resp.Status)
	}
	a1ID := uint(a1Resp.Body["data"].(map[string]any)["id"].(float64))

	dupResp := call(t, app, http.MethodPost, "/articles", map[string]any{
		"title":   "Duplikat",
		"slug":    "panduan-a8",
		"content": "<p>Test</p>",
	})
	if dupResp.Status != http.StatusConflict {
		t.Fatalf("duplicate article slug = %d, want 409", dupResp.Status)
	}

	// 2. Partial Update tanpa mengirim boolean tidak mereset is_comments_enabled menjadi false
	updTitleOnly := call(t, app, http.MethodPut, fmt.Sprintf("/articles/%d", a1ID), map[string]any{
		"title": "Panduan A8 Revisi",
	})
	if updTitleOnly.Status != http.StatusOK || updTitleOnly.Body["data"].(map[string]any)["is_comments_enabled"] != true {
		t.Fatalf("partial update wiped boolean flags: %s", updTitleOnly.Raw)
	}

	// 3. Cross-article ParentID comment ditolak 422
	a2 := models.Article{Title: "Artikel Dua", Slug: "artikel-dua", Content: "Body", IsCommentsEnabled: true}
	mustCreate(t, db, &a2)
	cOnA2 := models.Comment{ArticleID: a2.ID, AuthorName: "Budi", Content: "Komentar 2", IsApproved: true}
	mustCreate(t, db, &cOnA2)

	crossParent := call(t, app, http.MethodPost, fmt.Sprintf("/articles/%d/comments", a1ID), map[string]any{
		"author_name": "Ali",
		"content":     "Balas lintas artikel",
		"parent_id":   cOnA2.ID,
	})
	if crossParent.Status != http.StatusUnprocessableEntity {
		t.Fatalf("cross-article parent comment = %d, want 422 (%s)", crossParent.Status, crossParent.Raw)
	}

	// 4. Nonaktifkan komentar lalu pastikan POST komentar ditolak 403
	_ = call(t, app, http.MethodPut, fmt.Sprintf("/articles/%d", a1ID), map[string]any{"is_comments_enabled": false})
	closedComment := call(t, app, http.MethodPost, fmt.Sprintf("/articles/%d/comments", a1ID), map[string]any{
		"author_name": "Ali",
		"content":     "Maksa komentar",
	})
	if closedComment.Status != http.StatusForbidden {
		t.Fatalf("comment on closed article = %d, want 403", closedComment.Status)
	}

	// 5. Missing IDs pada Destroy / ApproveComment / DeleteComment mengembalikan 404
	if r := call(t, app, http.MethodDelete, "/articles/999999", nil); r.Status != http.StatusNotFound {
		t.Fatalf("destroy missing article = %d, want 404", r.Status)
	}
	if r := call(t, app, http.MethodPut, "/admin/comments/999999/approve", nil); r.Status != http.StatusNotFound {
		t.Fatalf("approve missing comment = %d, want 404", r.Status)
	}
	if r := call(t, app, http.MethodDelete, "/admin/comments/999999", nil); r.Status != http.StatusNotFound {
		t.Fatalf("delete missing comment = %d, want 404", r.Status)
	}
}

func TestArticleHandler_ImageCleanupOnUpdateAndDestroy(t *testing.T) {
	db := newA8TestDB(t)
	localRoot := t.TempDir()
	cfg := &config.Config{
		AppEnv:             "local",
		StorageLocalRoot:   localRoot,
		StoragePrivateRoot: t.TempDir(),
		StoragePublicURL:   "/storage",
	}
	localStore := storage.NewLocalStorageService(cfg)
	artH := NewArticleHandler(db, localStore)

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Post("/articles", artH.Store)
	app.Put("/articles/:id", artH.Update)
	app.Delete("/articles/:id", artH.Destroy)

	seedFile := func(key string) string {
		if _, err := localStore.Upload(t.Context(), key, bytes.NewReader([]byte("img-bytes")), 9, "image/png"); err != nil {
			t.Fatalf("seed %s: %v", key, err)
		}
		return filepath.Join(localRoot, filepath.FromSlash(key))
	}

	img1Path := seedFile("articles/2026/12/a1.png")
	sharedPath := seedFile("articles/2026/12/shared.png")
	platformPath := seedFile("platform/branding/keep.png")

	r1 := call(t, app, http.MethodPost, "/articles", map[string]any{
		"title":     "Artikel 1",
		"slug":      "artikel-1-cleanup",
		"content":   "<p>Body 1</p>",
		"image_url": "/storage/articles/2026/12/a1.png",
	})
	if r1.Status != http.StatusCreated {
		t.Fatalf("create a1 = %d", r1.Status)
	}
	a1ID := uint(r1.Body["data"].(map[string]any)["id"].(float64))

	r2 := call(t, app, http.MethodPost, "/articles", map[string]any{
		"title":     "Artikel 2",
		"slug":      "artikel-2-cleanup",
		"content":   "<p>Body 2</p>",
		"image_url": "/storage/articles/2026/12/shared.png",
	})
	if r2.Status != http.StatusCreated {
		t.Fatalf("create a2 = %d", r2.Status)
	}
	a2ID := uint(r2.Body["data"].(map[string]any)["id"].(float64))

	// Replace a1 image with shared.png -> old a1.png must be removed from disk
	upd := call(t, app, http.MethodPut, fmt.Sprintf("/articles/%d", a1ID), map[string]any{
		"image_url": "/storage/articles/2026/12/shared.png",
	})
	if upd.Status != http.StatusOK {
		t.Fatalf("update a1 = %d (%s)", upd.Status, upd.Raw)
	}
	if _, err := os.Stat(img1Path); !os.IsNotExist(err) {
		t.Fatalf("expected replaced a1.png to be deleted, err=%v", err)
	}

	// Delete a1 while a2 still references shared.png -> shared.png MUST survive
	if del1 := call(t, app, http.MethodDelete, fmt.Sprintf("/articles/%d", a1ID), nil); del1.Status != http.StatusOK {
		t.Fatalf("delete a1 = %d", del1.Status)
	}
	if _, err := os.Stat(sharedPath); err != nil {
		t.Fatalf("shared.png must remain while still referenced by a2: %v", err)
	}

	// Delete last article referencing shared.png -> shared.png MUST be deleted
	if del2 := call(t, app, http.MethodDelete, fmt.Sprintf("/articles/%d", a2ID), nil); del2.Status != http.StatusOK {
		t.Fatalf("delete a2 = %d", del2.Status)
	}
	if _, err := os.Stat(sharedPath); !os.IsNotExist(err) {
		t.Fatalf("expected unreferenced shared.png to be deleted, err=%v", err)
	}

	// Non-articles/ prefix path on article must NEVER be deleted by ArticleHandler
	r3 := call(t, app, http.MethodPost, "/articles", map[string]any{
		"title":     "Artikel 3",
		"slug":      "artikel-3-cleanup",
		"content":   "<p>Body 3</p>",
		"image_url": "/storage/platform/branding/keep.png",
	})
	a3ID := uint(r3.Body["data"].(map[string]any)["id"].(float64))
	_ = call(t, app, http.MethodDelete, fmt.Sprintf("/articles/%d", a3ID), nil)
	if _, err := os.Stat(platformPath); err != nil {
		t.Fatalf("platform file must never be deleted by ArticleHandler: %v", err)
	}
}
