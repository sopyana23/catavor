package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

func w5SetupStoreDB(t *testing.T, prefix string) *gorm.DB {
	t.Helper()
	db := w4OpenSharedMemoryDB(t, prefix)
	if sqlDB, err := db.DB(); err == nil {
		sqlDB.SetMaxOpenConns(1)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.UserSession{},
		&models.Store{},
		&models.Category{},
		&models.Product{},
		&models.ProductImage{},
		&models.ProductVariant{},
		&models.BlacklistedSlug{},
		&models.SubscriptionPlan{},
		&models.MasterCategory{},
		&models.MasterPreset{},
		&models.ActivityLog{},
		&models.Setting{},
		&models.MFAChallengeFailure{},
		&models.MFAAccountLockout{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
	); err != nil {
		t.Fatalf("automigrate store tables: %v", err)
	}
	return db
}

func w5IssueVerifiedBearer(t *testing.T, db *gorm.DB, cfg *config.Config, user *models.User, store *models.Store) (string, string) {
	t.Helper()
	now := time.Now().UTC()
	tok, tokID, exp, err := middleware.GenerateTokenWithOptions(user, store, cfg, middleware.TokenOptions{
		MFAVerified:       true,
		AuthAt:            now,
		AbsoluteExpiresAt: now.Add(7 * 24 * time.Hour),
	})
	if err != nil {
		t.Fatalf("GenerateTokenWithOptions: %v", err)
	}
	mustCreate(t, db, &models.UserSession{
		UserID:    user.ID,
		TokenID:   tokID,
		ExpiresAt: exp,
		IPAddress: "127.0.0.1",
		UserAgent: "w5-test",
	})
	return tok, tokID
}

func TestW5StoreHandler_AdminListAndDetail(t *testing.T) {
	// Nil-DB guards
	hNil := NewStoreHandler(nil)
	appNil := fiber.New()
	appNil.Get("/admin/stores", hNil.AdminListStores)
	appNil.Get("/admin/stores/:id", hNil.AdminGetStoreDetail)
	if st, _ := w5Req(t, appNil, http.MethodGet, "/admin/stores", "", nil); st != http.StatusServiceUnavailable {
		t.Fatalf("nil-DB AdminListStores expected 503, got %d", st)
	}
	if st, _ := w5Req(t, appNil, http.MethodGet, "/admin/stores/1", "", nil); st != http.StatusServiceUnavailable {
		t.Fatalf("nil-DB AdminGetStoreDetail expected 503, got %d", st)
	}

	db := w5SetupStoreDB(t, "w5_store_admin")
	h := NewStoreHandler(db)

	u1 := &models.User{Name: "Siti Owner", Email: "siti@store.test", PlatformRole: "merchant"}
	mustCreate(t, db, u1)
	u2 := &models.User{Name: "Rudi Banned", Email: "rudi@store.test", PlatformRole: "merchant"}
	mustCreate(t, db, u2)

	now := time.Now().UTC()
	customDom := "katalog.siti.id"

	activeFree := &models.Store{
		UserID:         u1.ID,
		Slug:           "toko-free-siti",
		StoreTitle:     "Alpha Free Store",
		Plan:           "free",
		PlanStatus:     "active",
		DormancyStatus: "active",
		LastActivityAt: now.Add(-1 * time.Hour),
	}
	mustCreate(t, db, activeFree)

	activePro := &models.Store{
		UserID:                        u1.ID,
		Slug:                          "toko-pro-siti",
		StoreTitle:                    "Zeta Pro Store",
		Plan:                          "pro_starter",
		PlanStatus:                    "active",
		DormancyStatus:                "active",
		CustomDomain:                  &customDom,
		CustomDomainStatus:            "active",
		CustomDomainVerificationToken: "secret-verify-tok",
		ReactivationToken:             "secret-reactivate-tok",
		LastActivityAt:                now,
	}
	mustCreate(t, db, activePro)
	mustCreate(t, db, &models.Product{
		StoreID:     activePro.ID,
		Name:        "Produk Pro",
		ProductType: "physical",
		Price:       security.MoneyFromRupiah(150000),
		IsActive:    true,
	})

	suspendedStore := &models.Store{
		UserID:           u2.ID,
		Slug:             "toko-susp-dormant",
		StoreTitle:       "Dormant Suspended",
		Plan:             "free",
		PlanStatus:       "active",
		DormancyStatus:   "suspended",
		IsSuspended:      true,
		SuspensionReason: "dormancy",
	}
	mustCreate(t, db, suspendedStore)

	bannedMod := &models.Store{
		UserID:           u2.ID,
		Slug:             "toko-banned-mod",
		StoreTitle:       "Banned Moderation",
		Plan:             "free",
		PlanStatus:       "active",
		DormancyStatus:   "banned",
		IsBlacklisted:    true,
		SuspensionReason: "moderation_violation",
	}
	mustCreate(t, db, bannedMod)

	purgedStore := &models.Store{
		UserID:         u2.ID,
		Slug:           "toko-purged",
		StoreTitle:     "Purged Store",
		Plan:           "free",
		PlanStatus:     "active",
		DormancyStatus: "purged",
	}
	mustCreate(t, db, purgedStore)

	app := fiber.New()
	app.Get("/admin/stores", h.AdminListStores)
	app.Get("/admin/stores/:id", h.AdminGetStoreDetail)

	// AdminGetStoreDetail checks: bad ID, 404, 200 with secret tokens stripped
	if st, _ := w5Req(t, app, http.MethodGet, "/admin/stores/abc", "", nil); st != http.StatusBadRequest {
		t.Fatalf("AdminGetStoreDetail bad ID expected 400, got %d", st)
	}
	if st, _ := w5Req(t, app, http.MethodGet, "/admin/stores/0", "", nil); st != http.StatusBadRequest {
		t.Fatalf("AdminGetStoreDetail 0 expected 400, got %d", st)
	}
	if st, _ := w5Req(t, app, http.MethodGet, "/admin/stores/99999", "", nil); st != http.StatusNotFound {
		t.Fatalf("AdminGetStoreDetail missing expected 404, got %d", st)
	}
	st, body := w5Req(t, app, http.MethodGet, fmt.Sprintf("/admin/stores/%d", activePro.ID), "", nil)
	if st != http.StatusOK {
		t.Fatalf("AdminGetStoreDetail expected 200, got %d: %s", st, body)
	}
	if strings.Contains(body, "secret-verify-tok") || strings.Contains(body, "secret-reactivate-tok") {
		t.Fatalf("AdminGetStoreDetail leaked secret tokens in response: %s", body)
	}

	// AdminListStores filter & sort matrix
	queries := []string{
		"page=0&limit=500&status=active&plan_status=active&dormancy_level=active&product_filter=has_products&custom_domain=has_domain&plan=pro_starter&q=Zeta",
		"status=active&product_filter=no_products&custom_domain=no_domain&sort=created_at_asc",
		"status=active&sort=products_desc",
		"status=active&sort=title_asc",
		"status=active&sort=title_desc",
		"status=active&sort=activity_desc",
		"status=banned&violation_type=moderation&plan_status=active",
		"status=banned&violation_type=dormancy",
		"status=banned&violation_type=blacklisted",
		"status=banned&violation_type=suspended",
		"status=banned&violation_type=purged",
	}
	for _, q := range queries {
		st, body = w5Req(t, app, http.MethodGet, "/admin/stores?"+q, "", nil)
		if st != http.StatusOK {
			t.Fatalf("AdminListStores(%s) expected 200, got %d: %s", q, st, body)
		}
	}
}

func TestW5StoreHandler_MasterOptionsCRUDAndPresets(t *testing.T) {
	// Nil-DB guards
	hNil := NewStoreHandler(nil)
	appNil := fiber.New()
	appNil.Post("/master/add", hNil.AddMasterOption)
	appNil.Put("/master/rename", hNil.RenameMasterOption)
	appNil.Delete("/master/delete", hNil.DeleteMasterOption)
	appNil.Post("/master/preset", hNil.ApplyMasterPreset)
	appNil.Get("/master/categories", hNil.GetMasterCategoriesHandler)
	for _, tc := range []struct{ m, p string }{
		{http.MethodPost, "/master/add"},
		{http.MethodPut, "/master/rename"},
		{http.MethodDelete, "/master/delete"},
		{http.MethodPost, "/master/preset"},
		{http.MethodGet, "/master/categories"},
	} {
		if st, _ := w5Req(t, appNil, tc.m, tc.p, `{}`, nil); st != http.StatusServiceUnavailable {
			t.Fatalf("nil-DB %s %s expected 503, got %d", tc.m, tc.p, st)
		}
	}

	db := w5SetupStoreDB(t, "w5_store_master")
	h := NewStoreHandler(db)
	owner := &models.User{Name: "Master Merchant", Email: "master@store.test", PlatformRole: "merchant"}
	mustCreate(t, db, owner)
	store := &models.Store{
		UserID:     owner.ID,
		Slug:       "toko-master-w5",
		StoreTitle: "Toko Master W5",
		Plan:       "pro_starter",
	}
	mustCreate(t, db, store)

	var ctxStore *models.Store
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		if ctxStore != nil {
			c.Locals("store", ctxStore)
		}
		return c.Next()
	})
	app.Post("/master/add", h.AddMasterOption)
	app.Put("/master/rename", h.RenameMasterOption)
	app.Delete("/master/delete", h.DeleteMasterOption)
	app.Post("/master/preset", h.ApplyMasterPreset)
	app.Get("/master/categories", h.GetMasterCategoriesHandler)

	// Missing store context -> 403
	for _, tc := range []struct{ m, p string }{
		{http.MethodPost, "/master/add"},
		{http.MethodPut, "/master/rename"},
		{http.MethodDelete, "/master/delete"},
		{http.MethodPost, "/master/preset"},
	} {
		if st, _ := w5Req(t, app, tc.m, tc.p, `{}`, nil); st != http.StatusForbidden {
			t.Fatalf("no-store %s %s expected 403, got %d", tc.m, tc.p, st)
		}
	}

	// GetMasterCategoriesHandler
	if st, body := w5Req(t, app, http.MethodGet, "/master/categories", "", nil); st != http.StatusOK || !strings.Contains(body, "categories") {
		t.Fatalf("GetMasterCategoriesHandler expected 200, got %d: %s", st, body)
	}

	ctxStore = store

	// Validation rejections across Add/Rename/Delete
	for _, tc := range []struct {
		m, p, b string
	}{
		{http.MethodPost, "/master/add", `{}`},
		{http.MethodPost, "/master/add", `{"field":"class","value":"   "}`},
		{http.MethodPost, "/master/add", `{"field":"class","value":"Custom","product_type":"bogus_type"}`},
		{http.MethodPost, "/master/add", `{"field":"class","value":"Ikan Hias","product_type":"fauna"}`},
		{http.MethodPost, "/master/add", `{"field":"unknown_field","value":"Val"}`},
		{http.MethodPut, "/master/rename", `{}`},
		{http.MethodPut, "/master/rename", `{"field":"class","old_value":"  ","new_value":"  "}`},
		{http.MethodPut, "/master/rename", `{"field":"class","old_value":"A","new_value":"B","product_type":"bogus_type"}`},
		{http.MethodPut, "/master/rename", `{"field":"class","old_value":"Ikan Hias","new_value":"Baru","product_type":"fauna"}`},
		{http.MethodPut, "/master/rename", `{"field":"unknown_field","old_value":"A","new_value":"B"}`},
		{http.MethodDelete, "/master/delete", `{}`},
		{http.MethodDelete, "/master/delete", `{"field":"class","value":"   "}`},
		{http.MethodDelete, "/master/delete", `{"field":"class","value":"A","product_type":"bogus_type"}`},
		{http.MethodDelete, "/master/delete", `{"field":"class","value":"Ikan Hias","product_type":"fauna"}`},
		{http.MethodDelete, "/master/delete", `{"field":"unknown_field","value":"A"}`},
		{http.MethodPost, "/master/preset", `{}`},
	} {
		if st, body := w5Req(t, app, tc.m, tc.p, tc.b, nil); st != http.StatusBadRequest {
			t.Fatalf("%s %s (%s) expected 400, got %d: %s", tc.m, tc.p, tc.b, st, body)
		}
	}

	// Add all 4 custom option fields
	for _, payload := range []string{
		`{"field":"class","value":"Reptil Langka","product_type":"fauna"}`,
		`{"field":"habitat","value":"Hutan Hujan"}`,
		`{"field":"conservation_status","value":"Dilindungi Lokal"}`,
		`{"field":"shipping_coverage","value":"Pulau Jawa"}`,
	} {
		if st, body := w5Req(t, app, http.MethodPost, "/master/add", payload, nil); st != http.StatusOK {
			t.Fatalf("AddMasterOption(%s) expected 200, got %d: %s", payload, st, body)
		}
	}

	// Seed a product referencing those custom options
	prod := &models.Product{
		StoreID:            store.ID,
		Name:               "Gecko Eksotis",
		ProductType:        "fauna",
		Class:              "Reptil Langka",
		Habitat:            "Hutan Hujan",
		ConservationStatus: "Dilindungi Lokal",
		Price:              security.MoneyFromRupiah(450000),
		IsActive:           true,
	}
	mustCreate(t, db, prod)

	// Rename all 4 fields and verify product updated in DB
	for _, payload := range []string{
		`{"field":"class","old_value":"Reptil Langka","new_value":"Reptil Khusus","product_type":"fauna"}`,
		`{"field":"habitat","old_value":"Hutan Hujan","new_value":"Hutan Tropis"}`,
		`{"field":"conservation_status","old_value":"Dilindungi Lokal","new_value":"Terbatas"}`,
		`{"field":"shipping_coverage","old_value":"Pulau Jawa","new_value":"Jawa Bali"}`,
	} {
		if st, body := w5Req(t, app, http.MethodPut, "/master/rename", payload, nil); st != http.StatusOK {
			t.Fatalf("RenameMasterOption(%s) expected 200, got %d: %s", payload, st, body)
		}
	}
	var refreshed models.Product
	if err := db.First(&refreshed, prod.ID).Error; err != nil {
		t.Fatalf("reload product after rename: %v", err)
	}
	if refreshed.Class != "Reptil Khusus" || refreshed.Habitat != "Hutan Tropis" || refreshed.ConservationStatus != "Terbatas" {
		t.Fatalf("product master fields not renamed: %+v", refreshed)
	}

	// Delete all 4 fields with replacement_option and verify product migrated
	for _, payload := range []string{
		`{"field":"class","value":"Reptil Khusus","replacement_option":"Lainnya","product_type":"fauna"}`,
		`{"field":"habitat","value":"Hutan Tropis","replacement_option":"Terarium"}`,
		`{"field":"conservation_status","value":"Terbatas","replacement_option":"Aman"}`,
		`{"field":"shipping_coverage","value":"Jawa Bali"}`,
	} {
		if st, body := w5Req(t, app, http.MethodDelete, "/master/delete", payload, nil); st != http.StatusOK {
			t.Fatalf("DeleteMasterOption(%s) expected 200, got %d: %s", payload, st, body)
		}
	}
	if err := db.First(&refreshed, prod.ID).Error; err != nil {
		t.Fatalf("reload product after delete: %v", err)
	}
	if refreshed.Class != "Lainnya" || refreshed.Habitat != "Terarium" || refreshed.ConservationStatus != "Aman" {
		t.Fatalf("product master fields not migrated on delete: %+v", refreshed)
	}

	// ApplyMasterPreset: test missing default (400), then seed fauna + default presets and verify both 200 paths
	prevPresets := masterPresetCache
	t.Cleanup(func() {
		masterPresetOnce = sync.Once{}
		masterPresetCache = prevPresets
		if prevPresets != nil {
			masterPresetOnce.Do(func() {})
		}
	})
	masterPresetOnce = sync.Once{}
	masterPresetCache = nil
	if st, body := w5Req(t, app, http.MethodPost, "/master/preset", `{"preset":"nonexistent_preset_xyz"}`, nil); st != http.StatusBadRequest {
		t.Fatalf("ApplyMasterPreset(empty cache) expected 400, got %d: %s", st, body)
	}

	mustCreate(t, db, &models.MasterPreset{
		ProductType:             "fauna",
		MasterClasses:           datatypes.JSON(`["Reptil","Ikan Hias"]`),
		MasterHabitats:          datatypes.JSON(`["Terarium"]`),
		MasterStatuses:          datatypes.JSON(`["Tersedia"]`),
		MasterShippingCoverages: datatypes.JSON(`["Seluruh Indonesia"]`),
	})
	mustCreate(t, db, &models.MasterPreset{
		ProductType:             "default",
		MasterClasses:           datatypes.JSON(`["Umum"]`),
		MasterHabitats:          datatypes.JSON(`["Standar"]`),
		MasterStatuses:          datatypes.JSON(`["Ready"]`),
		MasterShippingCoverages: datatypes.JSON(`["Nasional"]`),
	})
	masterPresetOnce = sync.Once{}
	masterPresetCache = nil

	if st, body := w5Req(t, app, http.MethodPost, "/master/preset", `{"preset":"fauna"}`, nil); st != http.StatusOK {
		t.Fatalf("ApplyMasterPreset(fauna) expected 200, got %d: %s", st, body)
	}
	if st, body := w5Req(t, app, http.MethodPost, "/master/preset", `{"preset":"nonexistent_preset_xyz"}`, nil); st != http.StatusOK {
		t.Fatalf("ApplyMasterPreset(fallback default) expected 200, got %d: %s", st, body)
	}
}

func TestW5StoreHandler_IndexCatalogUpdateAndSwitchStore(t *testing.T) {
	w3WithNilGlobalDB(t)
	db := w5SetupStoreDB(t, "w5_store_catalog_update")
	cfg := &config.Config{
		AppEnv:             "local",
		JWTSecret:          "w5-store-jwt-secret-32-chars-minimum",
		JWTExpirationHours: 12,
	}
	h := NewStoreHandler(db, cfg)

	owner := &models.User{Name: "Pemilik Katalog", Email: "owner@cat.test", PlatformRole: "merchant"}
	mustCreate(t, db, owner)
	stranger := &models.User{Name: "Pengunjung Lain", Email: "stranger@cat.test", PlatformRole: "merchant"}
	mustCreate(t, db, stranger)
	staff := &models.User{Name: "Admin Support", Email: "staff@cat.test", PlatformRole: "support"}
	mustCreate(t, db, staff)

	storeMain := &models.Store{
		UserID:     owner.ID,
		Slug:       "toko-utama-w5",
		StoreTitle: "Toko Utama W5",
		Plan:       "pro_starter",
		Timezone:   "Asia/Jakarta",
	}
	mustCreate(t, db, storeMain)
	storeSecond := &models.Store{
		UserID:     owner.ID,
		Slug:       "toko-kedua-w5",
		StoreTitle: "Toko Kedua W5",
		Plan:       "free",
	}
	mustCreate(t, db, storeSecond)
	storeBanned := &models.Store{
		UserID:         owner.ID,
		Slug:           "toko-terblokir-w5",
		StoreTitle:     "Toko Terblokir",
		DormancyStatus: "banned",
		IsBlacklisted:  true,
	}
	mustCreate(t, db, storeBanned)
	storeSusp := &models.Store{
		UserID:         owner.ID,
		Slug:           "toko-susp-w5",
		StoreTitle:     "Toko Suspended",
		DormancyStatus: "suspended",
		IsSuspended:    true,
	}
	mustCreate(t, db, storeSusp)
	mustCreate(t, db, &models.BlacklistedSlug{Slug: "slug-hitam-w5", Reason: "policy"})

	cat := &models.Category{StoreID: storeMain.ID, Name: "Reptil", Slug: "reptil"}
	mustCreate(t, db, cat)

	pActive := &models.Product{
		StoreID:            storeMain.ID,
		CategoryID:         &cat.ID,
		Name:               "Iguana Hijau",
		ScientificName:     "Iguana iguana",
		Description:        "Sehat dan jinak",
		ProductType:        "fauna",
		Class:              "Reptil",
		Habitat:            "Tropis",
		ConservationStatus: "Least Concern",
		Price:              security.MoneyFromRupiah(350000),
		IsActive:           true,
	}
	mustCreate(t, db, pActive)

	pArchived := &models.Product{
		StoreID:     storeMain.ID,
		Name:        "Item Arsip",
		ProductType: "fauna",
		Price:       security.MoneyFromRupiah(100000),
	}
	mustCreate(t, db, pArchived)
	db.Model(pArchived).Update("is_active", false)

	pHidden := &models.Product{
		StoreID:          storeMain.ID,
		Name:             "Item Moderasi",
		ProductType:      "fauna",
		Price:            security.MoneyFromRupiah(200000),
		ModerationStatus: "hidden",
		IsActive:         true,
	}
	mustCreate(t, db, pHidden)

	// Tokens covering all 4 branches of isMerchantRequester:
	// 1. owner with storeMain claim, 2. owner with storeSecond claim (matches user_id lookup), 3. staff, 4. stranger
	tokOwnerMain, tokMainID := w5IssueVerifiedBearer(t, db, cfg, owner, storeMain)
	tokOwnerSecond, _ := w5IssueVerifiedBearer(t, db, cfg, owner, storeSecond)
	tokStaff, _ := w5IssueVerifiedBearer(t, db, cfg, staff, nil)
	tokStranger, _ := w5IssueVerifiedBearer(t, db, cfg, stranger, nil)

	var activeUser *models.User
	var activeStore *models.Store
	var activeClaims *middleware.JWTClaims

	app := fiber.New()
	app.Get("/public/:slug/products", h.IndexProducts)
	app.Get("/public/:slug/faunas", h.IndexFauna)
	app.Put("/store/update", func(c *fiber.Ctx) error {
		if activeUser != nil {
			c.Locals("user", activeUser)
		}
		if activeStore != nil {
			c.Locals("store", activeStore)
		}
		if activeClaims != nil {
			c.Locals("claims", activeClaims)
		}
		return h.UpdateStore(c)
	})
	app.Post("/store/switch", func(c *fiber.Ctx) error {
		if activeUser != nil {
			c.Locals("user", activeUser)
		}
		if activeClaims != nil {
			c.Locals("claims", activeClaims)
		}
		return h.SwitchStore(c)
	})

	// 1. IndexProducts & IndexFauna guards (blacklisted, banned, suspended, not found)
	for _, base := range []string{"/public/%s/products", "/public/%s/faunas"} {
		if st, _ := w5Req(t, app, http.MethodGet, fmt.Sprintf(base, "slug-hitam-w5"), "", nil); st != http.StatusNotFound {
			t.Fatalf("blacklisted %s expected 404, got %d", base, st)
		}
		if st, _ := w5Req(t, app, http.MethodGet, fmt.Sprintf(base, "toko-tidak-ada"), "", nil); st != http.StatusNotFound {
			t.Fatalf("missing %s expected 404, got %d", base, st)
		}
		if st, _ := w5Req(t, app, http.MethodGet, fmt.Sprintf(base, "toko-terblokir-w5"), "", nil); st != http.StatusNotFound {
			t.Fatalf("banned %s expected 404, got %d", base, st)
		}
		if st, _ := w5Req(t, app, http.MethodGet, fmt.Sprintf(base, "toko-susp-w5"), "", nil); st != http.StatusOK {
			t.Fatalf("suspended %s expected 200, got %d", base, st)
		}
	}

	// 2. isMerchantRequester branches + status/filter/sort/pagination on IndexProducts & IndexFauna
	for _, hdr := range []map[string]string{
		{"Authorization": "Bearer " + tokOwnerMain},
		{"Authorization": "Bearer " + tokOwnerSecond},
		{"Authorization": "Bearer " + tokStaff},
		{"Authorization": "Bearer " + tokStranger},
	} {
		for _, statusQ := range []string{"active", "archived", "hidden", "all"} {
			if st, _ := w5Req(t, app, http.MethodGet, "/public/toko-utama-w5/products?status="+statusQ, "", hdr); st != http.StatusOK {
				t.Fatalf("IndexProducts status=%s expected 200, got %d", statusQ, st)
			}
			if st, _ := w5Req(t, app, http.MethodGet, "/public/toko-utama-w5/faunas?status="+statusQ, "", hdr); st != http.StatusOK {
				t.Fatalf("IndexFauna status=%s expected 200, got %d", statusQ, st)
			}
		}
	}
	for _, q := range []string{
		fmt.Sprintf("search=iguana&product_type=fauna&class=Reptil&category_id=%d&habitat=tropis&status=least&stock=in_stock&sort=oldest&page=1&limit=200", cat.ID),
		"stock=out_of_stock&sort=name_asc&page=1&limit=0",
		"sort=name_desc",
		"sort=price_asc",
		"sort=price_desc",
	} {
		if st, _ := w5Req(t, app, http.MethodGet, "/public/toko-utama-w5/products?"+q, "", nil); st != http.StatusOK {
			t.Fatalf("IndexProducts(%s) expected 200, got %d", q, st)
		}
		if st, _ := w5Req(t, app, http.MethodGet, "/public/toko-utama-w5/faunas?"+q, "", nil); st != http.StatusOK {
			t.Fatalf("IndexFauna(%s) expected 200, got %d", q, st)
		}
	}

	// 3. UpdateStore (about fields, WA contacts, timezone validation, slug change validations + success)
	activeUser = owner
	activeStore = storeMain
	activeClaims = &middleware.JWTClaims{
		UserID: owner.ID,
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        tokMainID,
			ExpiresAt: jwt.NewNumericDate(time.Now().UTC().Add(12 * time.Hour)),
		},
	}

	if st, _ := w5Req(t, app, http.MethodPut, "/store/update", `{"timezone":"Mars/Olympus"}`, nil); st != http.StatusUnprocessableEntity {
		t.Fatalf("UpdateStore invalid timezone expected 422, got %d", st)
	}
	for _, badSlug := range []string{"ab", "admin", "slug-hitam-w5", "toko-kedua-w5"} {
		if st, body := w5Req(t, app, http.MethodPut, "/store/update", fmt.Sprintf(`{"slug":"%s"}`, badSlug), nil); st != http.StatusUnprocessableEntity {
			t.Fatalf("UpdateStore badSlug=%s expected 422, got %d: %s", badSlug, st, body)
		}
	}
	updatePayload := `{
		"store_theme":"emerald",
		"about_title":"Tentang Kami",
		"about_slogan":"Katalog Terpercaya",
		"about_description":"Deskripsi lengkap",
		"about_location":"Jakarta Selatan",
		"about_hours":"09:00-18:00",
		"show_hours":true,
		"about_disclaimer":"Syarat berlaku",
		"enable_wa_direct":true,
		"enable_wa_rekber":false,
		"official_website":"https://catavor.com",
		"whatsapp_contacts":[{"label":"CS","number":"628123456789"}],
		"about_cards":[{"title":"Garansi","desc":"100%"}],
		"social_links":[{"platform":"instagram","url":"https://instagram.com/catavor"}],
		"timezone":"Asia/Makassar",
		"slug":"toko-utama-baru-w5"
	}`
	st, body := w5Req(t, app, http.MethodPut, "/store/update", updatePayload, nil)
	if st != http.StatusOK || !strings.Contains(body, `"slug_changed":true`) {
		t.Fatalf("UpdateStore valid expected 200 with slug_changed:true, got %d: %s", st, body)
	}

	// 4. SwitchStore guards + valid rotation
	hNil := NewStoreHandler(nil)
	appNil := fiber.New()
	appNil.Post("/switch", hNil.SwitchStore)
	if st, _ := w5Req(t, appNil, http.MethodPost, "/switch", `{}`, nil); st != http.StatusServiceUnavailable {
		t.Fatalf("nil-DB SwitchStore expected 503, got %d", st)
	}

	activeUser = nil
	if st, _ := w5Req(t, app, http.MethodPost, "/store/switch", `{"slug":"toko-kedua-w5"}`, nil); st != http.StatusUnauthorized {
		t.Fatalf("unauth SwitchStore expected 401, got %d", st)
	}
	activeUser = owner
	if st, _ := w5Req(t, app, http.MethodPost, "/store/switch", `{bad`, nil); st != http.StatusBadRequest {
		t.Fatalf("bad JSON SwitchStore expected 400, got %d", st)
	}
	if st, _ := w5Req(t, app, http.MethodPost, "/store/switch", `{"slug":""}`, nil); st != http.StatusBadRequest {
		t.Fatalf("empty slug SwitchStore expected 400, got %d", st)
	}
	if st, _ := w5Req(t, app, http.MethodPost, "/store/switch", `{"store_slug":"toko-bukan-milik"}`, nil); st != http.StatusForbidden {
		t.Fatalf("foreign store SwitchStore expected 403, got %d", st)
	}
	if st, _ := w5Req(t, app, http.MethodPost, "/store/switch", `{"target_slug":"toko-terblokir-w5"}`, nil); st != http.StatusForbidden {
		t.Fatalf("banned store SwitchStore expected 403, got %d", st)
	}

	// Absolute expired session
	activeClaims = &middleware.JWTClaims{
		UserID:            owner.ID,
		AbsoluteExpiresAt: jwt.NewNumericDate(time.Now().UTC().Add(-1 * time.Hour)),
		RegisteredClaims:  jwt.RegisteredClaims{ID: "expired-abs"},
	}
	if st, _ := w5Req(t, app, http.MethodPost, "/store/switch", `{"slug":"toko-kedua-w5"}`, nil); st != http.StatusUnauthorized {
		t.Fatalf("absolute-expired SwitchStore expected 401, got %d", st)
	}

	// Missing UserSession row -> 401 SESSION_REVOKED
	activeClaims = &middleware.JWTClaims{
		UserID:            owner.ID,
		AbsoluteExpiresAt: jwt.NewNumericDate(time.Now().UTC().Add(48 * time.Hour)),
		RegisteredClaims:  jwt.RegisteredClaims{ID: "missing-session-jti"},
	}
	if st, body := w5Req(t, app, http.MethodPost, "/store/switch", `{"slug":"toko-kedua-w5"}`, nil); st != http.StatusUnauthorized || !strings.Contains(body, "SESSION_REVOKED") {
		t.Fatalf("revoked session SwitchStore expected 401 SESSION_REVOKED, got %d: %s", st, body)
	}

	// Valid switch with active UserSession
	_, freshJTI := w5IssueVerifiedBearer(t, db, cfg, owner, storeMain)
	activeClaims = &middleware.JWTClaims{
		UserID:            owner.ID,
		AbsoluteExpiresAt: jwt.NewNumericDate(time.Now().UTC().Add(48 * time.Hour)),
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        freshJTI,
			ExpiresAt: jwt.NewNumericDate(time.Now().UTC().Add(12 * time.Hour)),
		},
	}
	if st, body := w5Req(t, app, http.MethodPost, "/store/switch", `{"slug":"toko-kedua-w5"}`, nil); st != http.StatusOK || !strings.Contains(body, "toko-kedua-w5") {
		t.Fatalf("valid SwitchStore expected 200, got %d: %s", st, body)
	}
}

func TestW5StoreHandler_DeleteStoreGuards(t *testing.T) {
	// Nil-DB guard
	hNil := NewStoreHandler(nil)
	appNil := fiber.New()
	appNil.Delete("/stores/:id", hNil.DeleteStore)
	if st, _ := w5Req(t, appNil, http.MethodDelete, "/stores/1", `{}`, nil); st != http.StatusServiceUnavailable {
		t.Fatalf("nil-DB DeleteStore expected 503, got %d", st)
	}

	db := w5SetupStoreDB(t, "w5_store_delete_guards")
	cfg := testCfg()
	h := NewStoreHandler(db, cfg)

	ownerEmail := "del-owner@w5store.test"
	t.Cleanup(func() { database.ResetLoginFailures(ownerEmail) })

	owner := &models.User{
		Name:              "Owner Delete",
		Email:             ownerEmail,
		PlatformRole:      "merchant",
		HasCustomPassword: true,
	}
	if err := owner.SetPassword("RahasiaKuat123!"); err != nil {
		t.Fatal(err)
	}
	mustCreate(t, db, owner)

	other := &models.User{Name: "Other User", Email: "other-del@w5store.test", PlatformRole: "merchant"}
	mustCreate(t, db, other)

	oauthUser := &models.User{
		Name:              "OAuth User",
		Email:             "oauth-del@w5store.test",
		PlatformRole:      "merchant",
		HasCustomPassword: false,
		Password:          "",
	}
	mustCreate(t, db, oauthUser)

	staffUnenrolled := &models.User{
		Name:              "Staff No MFA",
		Email:             "staff-nomfa@w5store.test",
		PlatformRole:      "superadmin",
		HasCustomPassword: false,
		Password:          "",
		TwoFactorEnabled:  false,
	}
	mustCreate(t, db, staffUnenrolled)

	secret, err := security.GenerateTOTPSecret()
	if err != nil {
		t.Fatal(err)
	}
	sealed, err := security.SealMFASecret(cfg.MFAEncryptionKey, secret)
	if err != nil {
		t.Fatal(err)
	}
	_, hashes, err := security.GenerateBackupCodes(cfg.MFAEncryptionKey, 2)
	if err != nil {
		t.Fatal(err)
	}
	hashJSON, _ := json.Marshal(hashes)
	hashStr := string(hashJSON)

	mfaOwner := &models.User{
		Name:                     "MFA Owner",
		Email:                    "mfa-del-owner@w5store.test",
		PlatformRole:             "merchant",
		HasCustomPassword:        true,
		TwoFactorEnabled:         true,
		TwoFactorSecretEnc:       &sealed,
		TwoFactorBackupCodesHash: &hashStr,
	}
	t.Cleanup(func() { database.ResetLoginFailures(mfaOwner.Email) })
	if err := mfaOwner.SetPassword("RahasiaKuat123!"); err != nil {
		t.Fatal(err)
	}
	mustCreate(t, db, mfaOwner)

	stOwner := &models.Store{UserID: owner.ID, Slug: "toko-del-owner", StoreTitle: "Toko Del Owner"}
	mustCreate(t, db, stOwner)
	stOAuth := &models.Store{UserID: oauthUser.ID, Slug: "toko-del-oauth", StoreTitle: "Toko Del OAuth"}
	mustCreate(t, db, stOAuth)
	stMFA := &models.Store{UserID: mfaOwner.ID, Slug: "toko-del-mfa", StoreTitle: "Toko Del MFA"}
	mustCreate(t, db, stMFA)

	var activeUser *models.User
	var activeClaims *middleware.JWTClaims
	var sseAuth bool

	app := fiber.New()
	app.Delete("/stores/:id", func(c *fiber.Ctx) error {
		if activeUser != nil {
			c.Locals("user", activeUser)
		}
		if activeClaims != nil {
			c.Locals("claims", activeClaims)
		}
		if sseAuth {
			c.Locals("sse_ticket_auth", true)
		}
		return h.DeleteStore(c)
	})

	// Unauth 401
	if st, _ := w5Req(t, app, http.MethodDelete, fmt.Sprintf("/stores/%d", stOwner.ID), `{}`, nil); st != http.StatusUnauthorized {
		t.Fatalf("unauth DeleteStore expected 401, got %d", st)
	}
	// SSE ticket scope violation 401
	activeUser = owner
	sseAuth = true
	if st, _ := w5Req(t, app, http.MethodDelete, fmt.Sprintf("/stores/%d", stOwner.ID), `{}`, nil); st != http.StatusUnauthorized {
		t.Fatalf("SSE ticket DeleteStore expected 401, got %d", st)
	}
	sseAuth = false

	// Invalid ID 400, Not found 404
	if st, _ := w5Req(t, app, http.MethodDelete, "/stores/abc", `{}`, nil); st != http.StatusBadRequest {
		t.Fatalf("bad ID DeleteStore expected 400, got %d", st)
	}
	if st, _ := w5Req(t, app, http.MethodDelete, "/stores/99999", `{}`, nil); st != http.StatusNotFound {
		t.Fatalf("missing store DeleteStore expected 404, got %d", st)
	}

	// Non-owner 403
	activeUser = other
	if st, _ := w5Req(t, app, http.MethodDelete, fmt.Sprintf("/stores/%d", stOwner.ID), `{}`, nil); st != http.StatusForbidden {
		t.Fatalf("non-owner DeleteStore expected 403, got %d", st)
	}

	// Bad JSON, wrong confirm_slug, wrong password
	activeUser = owner
	if st, _ := w5Req(t, app, http.MethodDelete, fmt.Sprintf("/stores/%d", stOwner.ID), `{bad`, nil); st != http.StatusBadRequest {
		t.Fatalf("bad JSON DeleteStore expected 400, got %d", st)
	}
	if st, _ := w5Req(t, app, http.MethodDelete, fmt.Sprintf("/stores/%d", stOwner.ID), `{"confirm_slug":"wrong-slug","password":"RahasiaKuat123!"}`, nil); st != http.StatusBadRequest {
		t.Fatalf("wrong slug DeleteStore expected 400, got %d", st)
	}
	if st, _ := w5Req(t, app, http.MethodDelete, fmt.Sprintf("/stores/%d", stOwner.ID), `{"slug":"toko-del-owner","password":"SalahPassword1!"}`, nil); st != http.StatusBadRequest {
		t.Fatalf("wrong password DeleteStore expected 400, got %d", st)
	}

	// OAuth stale session -> 401 REAUTH_REQUIRED
	activeUser = oauthUser
	activeClaims = &middleware.JWTClaims{
		UserID: oauthUser.ID,
		AuthAt: jwt.NewNumericDate(time.Now().UTC().Add(-2 * time.Hour)),
	}
	if st, body := w5Req(t, app, http.MethodDelete, fmt.Sprintf("/stores/%d", stOAuth.ID), `{"confirm_slug":"toko-del-oauth"}`, nil); st != http.StatusUnauthorized || !strings.Contains(body, "REAUTH_REQUIRED") {
		t.Fatalf("OAuth stale session DeleteStore expected 401 REAUTH_REQUIRED, got %d: %s", st, body)
	}

	// Superadmin without MFA enrolled -> 403 MFA_SETUP_REQUIRED
	activeUser = staffUnenrolled
	activeClaims = &middleware.JWTClaims{UserID: staffUnenrolled.ID, AuthAt: jwt.NewNumericDate(time.Now().UTC())}
	if st, body := w5Req(t, app, http.MethodDelete, fmt.Sprintf("/stores/%d", stOwner.ID), `{"confirm_slug":"toko-del-owner"}`, nil); st != http.StatusForbidden || !strings.Contains(body, "MFA_SETUP_REQUIRED") {
		t.Fatalf("MFA unenrolled DeleteStore expected 403 MFA_SETUP_REQUIRED, got %d: %s", st, body)
	}

	// MFA-enrolled owner: missing code -> 428, invalid code -> 401
	activeUser = mfaOwner
	activeClaims = &middleware.JWTClaims{UserID: mfaOwner.ID, AuthAt: jwt.NewNumericDate(time.Now().UTC())}
	if st, body := w5Req(t, app, http.MethodDelete, fmt.Sprintf("/stores/%d", stMFA.ID), `{"confirm_slug":"toko-del-mfa","password":"RahasiaKuat123!"}`, nil); st != http.StatusPreconditionRequired || !strings.Contains(body, "MFA_STEP_UP_REQUIRED") {
		t.Fatalf("MFA missing code DeleteStore expected 428, got %d: %s", st, body)
	}
	if st, body := w5Req(t, app, http.MethodDelete, fmt.Sprintf("/stores/%d", stMFA.ID), `{"confirm_slug":"toko-del-mfa","password":"RahasiaKuat123!","mfa_code":"000000"}`, nil); st != http.StatusUnauthorized || !strings.Contains(body, "MFA_CODE_INVALID") {
		t.Fatalf("MFA invalid code DeleteStore expected 401, got %d: %s", st, body)
	}
}

func TestW5StoreHandler_DeleteStorePostgres(t *testing.T) {
	pgDB := openDisposablePostgres(t)
	cfg := testCfg()
	h := NewStoreHandler(pgDB, cfg)

	ownerEmail := "pg-del-store@catavor.test"
	t.Cleanup(func() { database.ResetLoginFailures(ownerEmail) })

	owner := &models.User{
		Name:              "PG Store Owner",
		Email:             ownerEmail,
		PlatformRole:      "merchant",
		HasCustomPassword: true,
	}
	if err := owner.SetPassword("RahasiaKuat123!"); err != nil {
		t.Fatal(err)
	}
	mustCreate(t, pgDB, owner)

	dom := "hapus.pgtest.id"
	storeA := &models.Store{
		UserID:       owner.ID,
		Slug:         "pg-store-delete-a",
		StoreTitle:   "PG Store A",
		Plan:         "free",
		CustomDomain: &dom,
	}
	storeB := &models.Store{
		UserID:     owner.ID,
		Slug:       "pg-store-keep-b",
		StoreTitle: "PG Store B",
		Plan:       "free",
	}
	mustCreate(t, pgDB, storeA)
	mustCreate(t, pgDB, storeB)
	mustCreate(t, pgDB, &models.Product{
		StoreID:     storeA.ID,
		Name:        "Produk A",
		ProductType: "physical",
		Price:       security.MoneyFromRupiah(25000),
		IsActive:    true,
	})

	now := time.Now().UTC()
	_, sessJTI, sessExp, err := middleware.GenerateTokenWithOptions(owner, storeA, cfg, middleware.TokenOptions{
		MFAVerified:       true,
		AuthAt:            now,
		AbsoluteExpiresAt: now.Add(7 * 24 * time.Hour),
	})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := services.CreateDurableUserSession(pgDB, owner.ID, sessJTI, sessExp, "127.0.0.1", "pg-test"); err != nil {
		t.Fatal(err)
	}

	app := fiber.New()
	app.Delete("/stores/:id", func(c *fiber.Ctx) error {
		c.Locals("user", owner)
		c.Locals("claims", &middleware.JWTClaims{
			UserID:            owner.ID,
			StoreID:           storeA.ID,
			StoreSlug:         storeA.Slug,
			AuthAt:            jwt.NewNumericDate(now),
			AbsoluteExpiresAt: jwt.NewNumericDate(now.Add(7 * 24 * time.Hour)),
			RegisteredClaims: jwt.RegisteredClaims{
				ID:        sessJTI,
				ExpiresAt: jwt.NewNumericDate(sessExp),
			},
		})
		return h.DeleteStore(c)
	})

	st, body := w5Req(t, app, http.MethodDelete, fmt.Sprintf("/stores/%d", storeA.ID), `{"confirm_slug":"pg-store-delete-a","password":"RahasiaKuat123!"}`, nil)
	if st != http.StatusOK {
		t.Fatalf("PG DeleteStore expected 200, got %d: %s", st, body)
	}
	parsed := w4ParseJSONBody(t, body)
	if int(parsed["remaining_count"].(float64)) != 1 {
		t.Fatalf("expected remaining_count=1, got %v", parsed["remaining_count"])
	}
	if parsed["session_rotated"] != true {
		t.Fatalf("expected session_rotated=true, got %v", parsed["session_rotated"])
	}
	var countA int64
	pgDB.Model(&models.Store{}).Where("id = ?", storeA.ID).Count(&countA)
	if countA != 0 {
		t.Fatalf("expected storeA purged from stores table, found %d", countA)
	}
}
