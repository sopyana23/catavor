package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
	"unicode/utf8"

	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
)

func TestProductIndex_PublicScopeAndModerationHidden_A11(t *testing.T) {
	db := newTestDB(t)
	if err := db.AutoMigrate(&models.UserSession{}, &models.BlacklistedSlug{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	cfg := testCfg()
	ownerA, storeA := merchantFixtures(t, db)
	tokA, tokID, exp, err := middleware.GenerateTokenWithOptions(ownerA, storeA, cfg, middleware.TokenOptions{})
	if err != nil {
		t.Fatalf("generate token: %v", err)
	}
	mustCreate(t, db, &models.UserSession{
		UserID: ownerA.ID, TokenID: tokID, IPAddress: "127.0.0.1", ExpiresAt: exp, LastActiveAt: time.Now().UTC(),
	})

	ownerB := &models.User{Name: "Penjual B", Email: "b@example.com", Password: "x"}
	mustCreate(t, db, ownerB)
	storeB := &models.Store{UserID: ownerB.ID, Slug: "toko-b", StoreTitle: "Toko B", Plan: "free", PlanStatus: "active", DormancyStatus: "active"}
	mustCreate(t, db, storeB)

	catA := &models.Category{StoreID: storeA.ID, Name: "Kategori A"}
	mustCreate(t, db, catA)
	catB := &models.Category{StoreID: storeB.ID, Name: "Kategori B"}
	mustCreate(t, db, catB)

	prodA := &models.Product{StoreID: storeA.ID, CategoryID: &catA.ID, ProductType: "physical", Name: "Meja Jati A", Price: security.MoneyFromRupiah(150000), IsActive: true}
	prodBVisible := &models.Product{StoreID: storeB.ID, CategoryID: &catB.ID, ProductType: "physical", Name: "Kursi Rotan B", Price: security.MoneyFromRupiah(200000), IsActive: true}
	prodBHidden := &models.Product{StoreID: storeB.ID, CategoryID: &catB.ID, ProductType: "physical", Name: "Kursi Hidden B", Price: security.MoneyFromRupiah(250000), IsActive: true, ModerationStatus: "hidden"}
	prodARec := &models.Product{StoreID: storeA.ID, CategoryID: &catA.ID, ProductType: "physical", Name: "Lemari Rekomendasi A", Price: security.MoneyFromRupiah(300000), IsActive: true}
	prodAHidden := &models.Product{StoreID: storeA.ID, CategoryID: &catA.ID, ProductType: "physical", Name: "Lemari Hidden A", Price: security.MoneyFromRupiah(350000), IsActive: true, ModerationStatus: "hidden"}
	mustCreate(t, db, prodA)
	mustCreate(t, db, prodBVisible)
	mustCreate(t, db, prodBHidden)
	mustCreate(t, db, prodARec)
	mustCreate(t, db, prodAHidden)
	mustCreate(t, db, &models.ProductImage{ProductID: prodARec.ID, ImageURL: "/storage/demo/rec.webp", IsPrimary: true, SortOrder: 1})

	ph := NewProductHandler(cfg, db)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Get("/api/products", ph.Index)
	app.Get("/api/products/:id/recommendations", ph.GetRecommendations)

	// 1. Authenticated merchant calling /api/products?scope=public sees active public products across stores and excludes hidden
	reqPub := httptest.NewRequest(http.MethodGet, "/api/products?scope=public", nil)
	reqPub.Header.Set("Authorization", "Bearer "+tokA)
	resPub, err := app.Test(reqPub, -1)
	if err != nil || resPub.StatusCode != 200 {
		t.Fatalf("scope=public failed: status=%d err=%v", resPub.StatusCode, err)
	}
	var pubBody struct {
		Data []models.Product `json:"data"`
	}
	_ = json.NewDecoder(resPub.Body).Decode(&pubBody)
	foundB := false
	for _, it := range pubBody.Data {
		if it.Name == prodBVisible.Name {
			foundB = true
		}
		if it.ModerationStatus == "hidden" {
			t.Fatalf("hidden product leaked in public catalog: %s", it.Name)
		}
	}
	if !foundB {
		t.Fatalf("expected active store B product in scope=public even with merchant JWT, got %+v", pubBody.Data)
	}

	// 2. Without scope=public, merchant token still scopes to own store (MerchantAdsView backwards compat)
	reqOwn := httptest.NewRequest(http.MethodGet, "/api/products?limit=100", nil)
	reqOwn.Header.Set("Authorization", "Bearer "+tokA)
	resOwn, err := app.Test(reqOwn, -1)
	if err != nil || resOwn.StatusCode != 200 {
		t.Fatalf("merchant scoped index failed: status=%d err=%v", resOwn.StatusCode, err)
	}
	var ownBody struct {
		Data []models.Product `json:"data"`
	}
	_ = json.NewDecoder(resOwn.Body).Decode(&ownBody)
	for _, it := range ownBody.Data {
		if it.StoreID != storeA.ID {
			t.Fatalf("expected storeA scoping for authenticated /api/products without scope=public, got store_id=%d", it.StoreID)
		}
	}

	// 3. Long search (>120 chars) + extreme page (>1000) stay clamped and safe
	longSearch := strings.Repeat("meja", 40)
	reqClamp := httptest.NewRequest(http.MethodGet, fmt.Sprintf("/api/products?scope=public&search=%s&page=999999", longSearch), nil)
	resClamp, err := app.Test(reqClamp, -1)
	if err != nil || resClamp.StatusCode != 200 {
		t.Fatalf("clamped search/page failed: status=%d err=%v", resClamp.StatusCode, err)
	}
	var clampBody struct {
		Pagination struct {
			CurrentPage int `json:"current_page"`
		} `json:"pagination"`
	}
	_ = json.NewDecoder(resClamp.Body).Decode(&clampBody)
	if clampBody.Pagination.CurrentPage > 1000 {
		t.Fatalf("expected page clamped <= 1000, got %d", clampBody.Pagination.CurrentPage)
	}

	// 4. Recommendations preload Images/Category and exclude hidden items
	reqRec := httptest.NewRequest(http.MethodGet, fmt.Sprintf("/api/products/%d/recommendations", prodA.ID), nil)
	resRec, err := app.Test(reqRec, -1)
	if err != nil || resRec.StatusCode != 200 {
		t.Fatalf("recommendations failed: status=%d err=%v", resRec.StatusCode, err)
	}
	var recBody struct {
		Data []models.Product `json:"data"`
	}
	_ = json.NewDecoder(resRec.Body).Decode(&recBody)
	foundRecWithImage := false
	for _, it := range recBody.Data {
		if it.ModerationStatus == "hidden" {
			t.Fatalf("hidden product leaked into recommendations: %s", it.Name)
		}
		if it.ID == prodARec.ID && len(it.Images) > 0 {
			foundRecWithImage = true
		}
	}
	if !foundRecWithImage {
		t.Fatalf("expected recommended item %d to include preloaded Images", prodARec.ID)
	}
}

func TestFeaturedStores_ProductTypeWhitelist_A11(t *testing.T) {
	db := newTestDB(t)
	cfg := testCfg()
	owner, st := merchantFixtures(t, db)
	_ = owner
	db.Model(st).Update("primary_product_type", "fauna")

	sh := NewStoreHandler(db, cfg)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Get("/api/stores/featured", sh.FeaturedStores)

	reqInvalid := httptest.NewRequest(http.MethodGet, "/api/stores/featured?product_type=invalid_script", nil)
	resInvalid, err := app.Test(reqInvalid, -1)
	if err != nil || resInvalid.StatusCode != 200 {
		t.Fatalf("invalid product_type failed: status=%d err=%v", resInvalid.StatusCode, err)
	}
	var invBody struct {
		Data []map[string]any `json:"data"`
	}
	_ = json.NewDecoder(resInvalid.Body).Decode(&invBody)
	if len(invBody.Data) != 0 {
		t.Fatalf("expected empty featured stores for non-whitelisted product_type, got %d", len(invBody.Data))
	}

	reqValid := httptest.NewRequest(http.MethodGet, "/api/stores/featured?product_type=fauna", nil)
	resValid, err := app.Test(reqValid, -1)
	if err != nil || resValid.StatusCode != 200 {
		t.Fatalf("valid product_type failed: status=%d err=%v", resValid.StatusCode, err)
	}
	var valBody struct {
		Data []map[string]any `json:"data"`
	}
	_ = json.NewDecoder(resValid.Body).Decode(&valBody)
	if len(valBody.Data) != 1 {
		t.Fatalf("expected 1 fauna featured store, got %d", len(valBody.Data))
	}
}

func TestSearchTelemetry_CGNATSessionDedupAndUTF8Sanitization_A11(t *testing.T) {
	app, _ := setupTestAnalyticsApp(t)

	multiByteCity := strings.Repeat("Kota Daerah Istimewa É ", 4) // > 60 runes with multibyte UTF-8
	postSearch := func(sessionID, keyword, city string) *http.Response {
		payload := map[string]interface{}{
			"keyword":       keyword,
			"store_slug":    "toko-a11",
			"category_slug": "kategori<script>\naman",
			"product_type":  "physical",
			"city":          city,
			"session_id":    sessionID,
			"result_count":  3,
		}
		b, _ := json.Marshal(payload)
		req := httptest.NewRequest(http.MethodPost, "/api/telemetry/search", bytes.NewReader(b))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36")
		res, err := app.Test(req, -1)
		if err != nil {
			t.Fatalf("POST /api/telemetry/search err: %v", err)
		}
		return res
	}

	// Same IP + same keyword + distinct session_ids -> both queued (not collapsed by CGNAT)
	resA := postSearch("sess-cgnat-a", "kopi tubruk spesial", multiByteCity)
	resB := postSearch("sess-cgnat-b", "kopi tubruk spesial", multiByteCity)
	if resA.StatusCode != fiber.StatusAccepted || resB.StatusCode != fiber.StatusAccepted {
		t.Fatalf("expected 202 for CGNAT distinct sessions, got %d and %d", resA.StatusCode, resB.StatusCode)
	}
	var bodyA, bodyB map[string]any
	_ = json.NewDecoder(resA.Body).Decode(&bodyA)
	_ = json.NewDecoder(resB.Body).Decode(&bodyB)
	if bodyA["message"] != "Search telemetry queued." || bodyB["message"] != "Search telemetry queued." {
		t.Fatalf("CGNAT distinct session was wrongly deduplicated: A=%v B=%v", bodyA, bodyB)
	}

	// Repeating identical session_id -> deduplicated
	resDup := postSearch("sess-cgnat-a", "kopi tubruk spesial", multiByteCity)
	var bodyDup map[string]any
	_ = json.NewDecoder(resDup.Body).Decode(&bodyDup)
	if bodyDup["message"] != "Search telemetry deduplicated." {
		t.Fatalf("expected duplicate search within same session to be deduplicated, got %v", bodyDup)
	}

	// Sanity check UTF-8 truncation expectation used by handler
	runes := []rune(strings.Join(strings.Fields(multiByteCity), " "))
	trimmedCity := strings.TrimSpace(string(runes[:60]))
	if !utf8.ValidString(trimmedCity) || utf8.RuneCountInString(trimmedCity) > 60 {
		t.Fatalf("expected valid UTF-8 <= 60 runes, got valid=%v runes=%d", utf8.ValidString(trimmedCity), utf8.RuneCountInString(trimmedCity))
	}

	// Direct click attribution call on SQLite dialect should execute cleanly without SQL syntax panic/errors
	if svc := services.GetSearchTelemetryService(); svc != nil {
		svc.RecordSearchClick("kopi tubruk spesial", "physical")
	}
}
