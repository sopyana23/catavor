package handlers

import (
	"bytes"
	"context"
	"fmt"
	"math"
	"net/http"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"
	"catavor-backend/internal/storage"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func w5SetupProductDB(t *testing.T, prefix string) *gorm.DB {
	t.Helper()
	db := w4OpenSharedMemoryDB(t, prefix)
	if sqlDB, err := db.DB(); err == nil {
		sqlDB.SetMaxOpenConns(1)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.UserSession{},
		&models.Store{},
		&models.SubscriptionPlan{},
		&models.Category{},
		&models.Product{},
		&models.ProductImage{},
		&models.ProductVariant{},
		&models.AdSlot{},
		&models.AdCampaign{},
		&models.Report{},
		&models.Notification{},
		&models.NotificationRecipient{},
		&models.ActivityLog{},
		&models.Setting{},
	); err != nil {
		t.Fatalf("automigrate product tables: %v", err)
	}
	mustCreate(t, db, &models.SubscriptionPlan{
		Code:              "pro_starter",
		Name:              "Pro Starter",
		PriceMonthly:      security.MoneyFromRupiah(50000),
		StorageLimitBytes: 2 << 30,
		MaxItems:          150,
		MaxImagesPerItem:  10,
		IsActive:          true,
	})
	return db
}

func TestW5ProductHandler_NilGuardsHelpersAuthAndDeepUpdatePaths(t *testing.T) {
	tmpDir := t.TempDir()
	cfg := &config.Config{
		AppEnv:             "local",
		JWTSecret:          "w5-product-jwt-secret-32-chars-minimum",
		StorageDriver:      "local",
		StorageLocalRoot:   filepath.Join(tmpDir, "public"),
		StoragePrivateRoot: filepath.Join(tmpDir, "private"),
		StoragePublicURL:   "/storage",
	}
	localStrg := storage.NewLocalStorageService(cfg)

	// 1. Nil-DB 503 guards across all 8 ProductHandler endpoints
	hNil := NewProductHandler(cfg, nil, localStrg)
	appNil := fiber.New()
	appNil.Get("/products", hNil.Index)
	appNil.Get("/products/:id", hNil.Show)
	appNil.Post("/products", hNil.Store)
	appNil.Put("/products/:id", hNil.Update)
	appNil.Delete("/products/:id", hNil.Destroy)
	appNil.Get("/products/:id/recommendations", hNil.GetRecommendations)
	appNil.Post("/products/:id/resubmit", hNil.ResubmitForReview)
	appNil.Post("/products/restore-archived", hNil.RestoreArchived)
	for _, tc := range []struct {
		method string
		path   string
	}{
		{http.MethodGet, "/products"},
		{http.MethodGet, "/products/1"},
		{http.MethodPost, "/products"},
		{http.MethodPut, "/products/1"},
		{http.MethodDelete, "/products/1"},
		{http.MethodGet, "/products/1/recommendations"},
		{http.MethodPost, "/products/1/resubmit"},
		{http.MethodPost, "/products/restore-archived"},
	} {
		resp, body := doHardeningReq(t, appNil, tc.method, tc.path, `{}`, nil)
		if resp.StatusCode != http.StatusServiceUnavailable {
			t.Fatalf("nil-db %s %s status=%d body=%s, want 503", tc.method, tc.path, resp.StatusCode, body)
		}
	}

	// 2. Unit coverage for sanitizeDetailedInfoMap
	sanitized := sanitizeDetailedInfoMap(map[string]interface{}{
		"stock":           float64(12),
		"weight":          float64(350.5),
		"dimensions":      "10x10cm",
		"condition":       int(1),
		"custom_flag":     true,
		"custom_num":      42.5,
		"custom_str":      "<b>safe</b>",
		"enable_wa":       true,
		"bad_nan_ignored": math.NaN(),
	})
	if sanitized["stock"] != 12 || sanitized["custom_flag"] != true {
		t.Fatalf("sanitizeDetailedInfoMap float stock got %+v", sanitized)
	}
	sanitizedInt := sanitizeDetailedInfoMap(map[string]interface{}{"stock": 7})
	if sanitizedInt["stock"] != 7 {
		t.Fatalf("sanitizeDetailedInfoMap int stock got %+v", sanitizedInt)
	}
	sanitizedStr := sanitizeDetailedInfoMap(map[string]interface{}{"stock": "ready"})
	if sanitizedStr["stock"] != "ready" {
		t.Fatalf("sanitizeDetailedInfoMap string stock got %+v", sanitizedStr)
	}

	// 3. Setup isolated DB, users, stores, JWT tokens
	db := w5SetupProductDB(t, "w5_products")
	owner := models.User{Name: "Prod Owner", Email: "w5-prod-owner@test.com", PlatformRole: "merchant", TokenVersion: 1}
	mustCreate(t, db, &owner)
	other := models.User{Name: "Prod Other", Email: "w5-prod-other@test.com", PlatformRole: "merchant", TokenVersion: 1}
	mustCreate(t, db, &other)
	staff := models.User{Name: "Prod Staff", Email: "w5-prod-staff@test.com", PlatformRole: "superadmin", TokenVersion: 1}
	mustCreate(t, db, &staff)

	storeMain := models.Store{UserID: owner.ID, Slug: "w5-prod-main", StoreTitle: "Main Store", Plan: "pro_starter", WhatsappNumber: "6281234567890"}
	mustCreate(t, db, &storeMain)
	storeNoWA := models.Store{UserID: owner.ID, Slug: "w5-prod-nowa", StoreTitle: "No WA Store", Plan: "pro_starter", WhatsappNumber: ""}
	mustCreate(t, db, &storeNoWA)
	storeOther := models.Store{UserID: other.ID, Slug: "w5-prod-other", StoreTitle: "Other Store", Plan: "pro_starter", WhatsappNumber: "628987654321"}
	mustCreate(t, db, &storeOther)

	// Unit coverage for resolveOrCreateCategoryTx (existing ID, existing name, slug collision, blank name)
	existingCat := models.Category{StoreID: storeMain.ID, Name: "Reptil", Slug: "reptil", ProductType: "fauna", IsActive: true}
	mustCreate(t, db, &existingCat)
	catID1, created1 := resolveOrCreateCategoryTx(db, storeMain.ID, "fauna", &existingCat.ID, "")
	if catID1 == nil || *catID1 != existingCat.ID || created1 {
		t.Fatalf("resolveOrCreateCategoryTx by ID got %v created=%v", catID1, created1)
	}
	catID2, created2 := resolveOrCreateCategoryTx(db, storeMain.ID, "fauna", nil, "reptil")
	if catID2 == nil || *catID2 != existingCat.ID || created2 {
		t.Fatalf("resolveOrCreateCategoryTx by name got %v created=%v", catID2, created2)
	}
	if cid, cr := resolveOrCreateCategoryTx(db, storeMain.ID, "fauna", nil, ""); cid != nil || cr {
		t.Fatalf("resolveOrCreateCategoryTx blank got %v %v", cid, cr)
	}
	catID3, created3 := resolveOrCreateCategoryTx(db, storeMain.ID, "fauna", nil, "Amfibi Eksotis")
	if catID3 == nil || !created3 {
		t.Fatalf("resolveOrCreateCategoryTx new got %v created=%v", catID3, created3)
	}

	// Mint durable JWTs for isCallerAuthorizedForStore tests (owner via storeNoWA token accessing storeMain via DB owner check + staff token)
	mintTok := func(u *models.User, s *models.Store) string {
		tok, jti, exp, err := middleware.GenerateTokenWithOptions(u, s, cfg, middleware.TokenOptions{
			MFAVerified:       true,
			AuthAt:            time.Now().UTC(),
			AbsoluteExpiresAt: time.Now().UTC().Add(24 * time.Hour),
		})
		if err != nil {
			t.Fatalf("mint token: %v", err)
		}
		mustCreate(t, db, &models.UserSession{
			UserID:       u.ID,
			TokenID:      jti,
			DeviceName:   "w5-test",
			DeviceType:   "desktop",
			IPAddress:    "127.0.0.1",
			ExpiresAt:    exp,
			LastActiveAt: time.Now().UTC(),
		})
		return tok
	}
	ownerOtherStoreTok := mintTok(&owner, &storeNoWA)
	staffTok := mintTok(&staff, nil)
	otherTok := mintTok(&other, &storeOther)

	// Upload an owned store image so Update can hard-delete it when replaced
	oldImgKey := fmt.Sprintf("stores/%d/products/2026/12/old-cover.png", storeMain.ID)
	pngBytes := w4MakePNGBytes(t, 16, 16, false)
	if _, err := localStrg.Upload(context.Background(), oldImgKey, bytes.NewReader(pngBytes), int64(len(pngBytes)), "image/png"); err != nil {
		t.Fatalf("seed old cover: %v", err)
	}
	oldImgURL := "/storage/" + oldImgKey
	newImgKey := fmt.Sprintf("stores/%d/products/2026/12/new-cover.png", storeMain.ID)
	if _, err := localStrg.Upload(context.Background(), newImgKey, bytes.NewReader(pngBytes), int64(len(pngBytes)), "image/png"); err != nil {
		t.Fatalf("seed new cover: %v", err)
	}
	newImgURL := "/storage/" + newImgKey

	h := NewProductHandler(cfg, db, localStrg)
	var curUser interface{}
	var curStore *models.Store
	var curCustomDomainStoreID uint
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		if curUser != nil {
			c.Locals("user", curUser)
		}
		if curStore != nil {
			c.Locals("store", curStore)
		}
		if curCustomDomainStoreID > 0 {
			c.Locals("custom_domain_store_id", curCustomDomainStoreID)
		}
		return c.Next()
	})
	app.Get("/products/:id", h.Show)
	app.Post("/products", h.Store)
	app.Put("/products/:id", h.Update)
	app.Delete("/products/:id", h.Destroy)
	app.Get("/products/:id/recommendations", h.GetRecommendations)
	app.Post("/products/:id/resubmit", h.ResubmitForReview)
	app.Post("/products/restore-archived", h.RestoreArchived)

	// 4. Store with wrong-type Locals("user") must succeed cleanly without panic
	curUser = "not-a-user-pointer"
	curStore = &storeMain
	storePayload := fmt.Sprintf(`{
		"name":"Gecko W5",
		"product_type":"fauna",
		"scientific_name":"Eublepharis macularius",
		"class":"Reptil",
		"habitat":"Gurun",
		"diet":"Serangga",
		"conservation_status":"available",
		"price":200000,
		"stock":5,
		"image_url":%q,
		"gallery_images":[%q],
		"variants":[{"variant_name":"Normal","sku":"GK-01","stock_qty":3},{"variant_name":"  ","sku":"SKIP","stock_qty":-1}]
	}`, oldImgURL, oldImgURL)
	resp, body := doHardeningReq(t, app, http.MethodPost, "/products", storePayload, nil)
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("Store wrong-type user status=%d body=%s, want 201", resp.StatusCode, body)
	}
	createdProdData := w4ParseJSONBody(t, body)["data"].(map[string]interface{})
	prodID := uint(createdProdData["id"].(float64))

	// Create a second product in same store for GetRecommendations + Show authorization tests
	recProd := models.Product{StoreID: storeMain.ID, Name: "Gecko Companion", ProductType: "fauna", Class: "Reptil", Price: security.MoneyFromRupiah(180000), IsActive: true}
	mustCreate(t, db, &recProd)

	// 5. Show validations + custom_domain_store_id isolation + isCallerAuthorizedForStore
	curUser = nil
	curStore = nil
	resp, _ = doHardeningReq(t, app, http.MethodGet, "/products/export", "", nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("Show id=export status=%d, want 400", resp.StatusCode)
	}
	resp, _ = doHardeningReq(t, app, http.MethodGet, "/products/invalid", "", nil)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("Show invalid id status=%d, want 404", resp.StatusCode)
	}
	curCustomDomainStoreID = storeOther.ID
	resp, _ = doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/products/%d", prodID), "", nil)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("Show cross custom_domain status=%d, want 404", resp.StatusCode)
	}
	curCustomDomainStoreID = 0

	// Mark product inactive (respecting GORM default:true) -> anon & other merchant get 404; owner JWT (by DB owner check) & staff JWT get 200!
	db.Model(&models.Product{}).Where("id = ?", prodID).Update("is_active", false)
	resp, _ = doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/products/%d", prodID), "", nil)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("Show inactive anon status=%d, want 404", resp.StatusCode)
	}
	resp, _ = doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/products/%d", prodID), "", map[string]string{"Authorization": "Bearer " + otherTok})
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("Show inactive other merchant status=%d, want 404", resp.StatusCode)
	}
	resp, _ = doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/products/%d", prodID), "", map[string]string{"Authorization": "Bearer " + ownerOtherStoreTok})
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("Show inactive owner JWT status=%d, want 200", resp.StatusCode)
	}
	resp, _ = doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/products/%d", prodID), "", map[string]string{"Authorization": "Bearer " + staffTok})
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("Show inactive staff JWT status=%d, want 200", resp.StatusCode)
	}
	db.Model(&models.Product{}).Where("id = ?", prodID).Update("is_active", true)

	// GetRecommendations
	resp, body = doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/products/%d/recommendations", prodID), "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, "Gecko Companion") {
		t.Fatalf("GetRecommendations status=%d body=%s", resp.StatusCode, body)
	}

	// 6. Update validation matrix
	curUser = "not-a-user-pointer"
	curStore = &storeMain
	updPath := fmt.Sprintf("/products/%d", prodID)
	tooManyImgs := make([]string, 11)
	for i := range tooManyImgs {
		tooManyImgs[i] = newImgURL
	}
	for _, tc := range []struct {
		name    string
		payload string
		want    int
	}{
		{"negative stock", `{"stock":-1}`, http.StatusUnprocessableEntity},
		{"negative price", `{"price":-500}`, http.StatusUnprocessableEntity},
		{"negative max_order", `{"min_order":1,"max_order":-1}`, http.StatusUnprocessableEntity},
		{"too many gallery images", fmt.Sprintf(`{"gallery_images":["%s"]}`, strings.Join(tooManyImgs, `","`)), http.StatusBadRequest},
		{"foreign store media IDOR", fmt.Sprintf(`{"image_url":"/storage/stores/%d/products/stolen.jpg"}`, storeOther.ID), http.StatusBadRequest},
	} {
		resp, body = doHardeningReq(t, app, http.MethodPut, updPath, tc.payload, nil)
		if resp.StatusCode != tc.want {
			t.Fatalf("Update [%s] status=%d body=%s, want %d", tc.name, resp.StatusCode, body, tc.want)
		}
	}

	// Store with empty WhatsApp blocks enabling explicit WA on Update
	noWAProd := models.Product{StoreID: storeNoWA.ID, Name: "No WA Item", ProductType: "physical", Price: security.MoneyFromRupiah(50000), IsActive: true}
	mustCreate(t, db, &noWAProd)
	curStore = &storeNoWA
	resp, _ = doHardeningReq(t, app, http.MethodPut, fmt.Sprintf("/products/%d", noWAProd.ID), `{"attributes":{"enable_wa_direct":true}}`, nil)
	if resp.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("Update explicit WA without store WhatsApp status=%d, want 422", resp.StatusCode)
	}

	// 7. Update deep side effects: active AdCampaign freeze (Anti Bait-and-Switch) + price +30% + sold_out + fauna->food + variant replacement + old image cleanup
	curStore = &storeMain
	adSlot := models.AdSlot{SlotCode: "w5_prod_slot", Name: "Slot", TargetEntity: "product", PricingModel: "flat_daily", DefaultRatePerDay: security.MoneyFromRupiah(10000), IsActive: true}
	mustCreate(t, db, &adSlot)
	pIDCopy := prodID
	adCamp := models.AdCampaign{
		CampaignCode:    "CMP-W5-BAIT",
		StoreID:         storeMain.ID,
		AdSlotID:        adSlot.ID,
		TargetType:      "product",
		TargetProductID: &pIDCopy,
		TargetID:        uint64(prodID),
		CampaignName:    "Active Gecko Ad",
		StartAt:         time.Now().UTC().Add(-time.Hour),
		EndAt:           time.Now().UTC().Add(48 * time.Hour),
		Status:          "active",
	}
	mustCreate(t, db, &adCamp)

	// Start store telemetry service briefly if not started? Not needed; handler checks nil safely.
	updDeep1 := fmt.Sprintf(`{
		"name":"Gecko Food Mix W5",
		"product_type":"food",
		"class":"Pakan",
		"conservation_status":"sold_out",
		"price":260000,
		"min_order":1,
		"max_order":5,
		"stock":4,
		"video_url":"https://www.youtube.com/watch?v=dQw4w9WgXcQ",
		"is_shipping_available":true,
		"description":"Pakan bergizi tinggi",
		"image_url":%q,
		"gallery_images":[%q],
		"detailed_info":{"stock":4,"weight":"200g","images":[%q]},
		"attributes":{"habitat":"should_be_stripped","diet":"should_be_stripped"},
		"variants":[{"variant_name":"200g","sku":"PK-200","price_override":260000,"stock_qty":4}]
	}`, newImgURL, newImgURL, newImgURL)
	resp, body = doHardeningReq(t, app, http.MethodPut, updPath, updDeep1, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("Update deep #1 status=%d body=%s, want 200", resp.StatusCode, body)
	}
	var campAfter models.AdCampaign
	db.First(&campAfter, adCamp.ID)
	if campAfter.Status != "in_review" {
		t.Fatalf("expected active ad campaign frozen to in_review (Anti Bait-and-Switch), got %q", campAfter.Status)
	}
	var prodAfter1 models.Product
	db.First(&prodAfter1, prodID)
	if prodAfter1.ScientificName != "" || prodAfter1.Habitat != "" || prodAfter1.Diet != "" {
		t.Fatalf("fauna->food should clear scientific/habitat/diet, got sci=%q hab=%q diet=%q", prodAfter1.ScientificName, prodAfter1.Habitat, prodAfter1.Diet)
	}

	// Second update: price drop -25% + available + needs_fix auto-resubmit with open item report
	db.Model(&models.Product{}).Where("id = ?", prodID).Updates(map[string]interface{}{
		"moderation_status": "needs_fix",
		"is_active":         false,
	})
	pIDRef := prodID
	itemReport := models.Report{
		ReportNumber:   "RPT-W5-ITEM-1",
		TargetType:     "item",
		ProductID:      &pIDRef,
		StoreID:        storeMain.ID,
		StoreSlug:      storeMain.Slug,
		StoreTitle:     storeMain.StoreTitle,
		ReasonCategory: "misleading",
		ReasonLabel:    "Keterangan kurang jelas",
		Status:         "action_taken",
	}
	mustCreate(t, db, &itemReport)

	curUser = &owner
	resp, _ = doHardeningReq(t, app, http.MethodPut, updPath, `{"price":180000,"is_active":true}`, nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("Update needs_fix self-reactivation status=%d, want 403", resp.StatusCode)
	}
	resp, body = doHardeningReq(t, app, http.MethodPut, updPath, `{"price":180000,"conservation_status":"available"}`, nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, "peninjauan ulang") {
		t.Fatalf("Update needs_fix auto-resubmit status=%d body=%s", resp.StatusCode, body)
	}
	var repAfter models.Report
	db.First(&repAfter, itemReport.ID)
	if repAfter.Status != "re_review" {
		t.Fatalf("expected report status re_review after needs_fix update, got %q", repAfter.Status)
	}

	// 8. ResubmitForReview (400 when not needs_fix, 200 when needs_fix)
	resp, _ = doHardeningReq(t, app, http.MethodPost, fmt.Sprintf("/products/%d/resubmit", recProd.ID), "", nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("ResubmitForReview active product status=%d, want 400", resp.StatusCode)
	}
	db.Model(&models.Product{}).Where("id = ?", recProd.ID).Update("moderation_status", "needs_fix")
	resp, body = doHardeningReq(t, app, http.MethodPost, fmt.Sprintf("/products/%d/resubmit", recProd.ID), "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("ResubmitForReview needs_fix status=%d body=%s, want 200", resp.StatusCode, body)
	}

	// 9. RestoreArchived (restores archived item within quota, then returns 0 when none left)
	now := time.Now().UTC()
	archProd := models.Product{StoreID: storeMain.ID, Name: "Archived Item", ProductType: "physical", Price: security.MoneyFromRupiah(50000), ArchivedAt: &now}
	mustCreate(t, db, &archProd)
	db.Model(&models.Product{}).Where("id = ?", archProd.ID).Update("is_active", false)

	resp, body = doHardeningReq(t, app, http.MethodPost, "/products/restore-archived", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"restored_count":1`) {
		t.Fatalf("RestoreArchived status=%d body=%s, want restored_count=1", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, app, http.MethodPost, "/products/restore-archived", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"restored_count":0`) {
		t.Fatalf("RestoreArchived second call status=%d body=%s, want restored_count=0", resp.StatusCode, body)
	}

	// 10. Destroy with wrong-type Locals("user") succeeds cleanly without panic
	curUser = "not-a-user-pointer"
	resp, body = doHardeningReq(t, app, http.MethodDelete, fmt.Sprintf("/products/%d", archProd.ID), "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("Destroy wrong-type user status=%d body=%s, want 200", resp.StatusCode, body)
	}

	// Ensure unused services import is exercised via RestoreArchived/quota sync
	_ = services.GetNotificationHub()
}
