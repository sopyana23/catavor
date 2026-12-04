package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	"catavor-backend/internal/models"

	"github.com/gofiber/fiber/v2"
	"gorm.io/datatypes"
)

func TestProductListProjection_OmitsHeavyFieldsOnListWhileKeepingShowFull(t *testing.T) {
	db := newTestDB(t)
	cfg := testCfg()
	_, store := merchantFixtures(t, db)
	store.Slug = "toko-proyeksi"
	if err := db.Save(store).Error; err != nil {
		t.Fatalf("save store: %v", err)
	}

	cat := models.Category{
		StoreID:     store.ID,
		Name:        "Elektronik",
		Slug:        "elektronik",
		ProductType: "physical",
		IsActive:    true,
	}
	if err := db.Create(&cat).Error; err != nil {
		t.Fatalf("create category: %v", err)
	}

	heavyProd := models.Product{
		StoreID:          store.ID,
		CategoryID:       &cat.ID,
		Name:             "Router Enterprise",
		Class:            "Jaringan",
		Habitat:          "Indoor",
		ProductType:      "physical",
		Description:      "LONG_SECRET_DESCRIPTION_SHOULD_NOT_BE_IN_LIST",
		DetailedInfo:     datatypes.JSON([]byte(`{"shipping_terms":"LONG_SHIPPING_TERMS_PAYLOAD","images":["https://cdn.example/1.jpg"]}`)),
		Attributes:       datatypes.JSON([]byte(`{"brand":"Mikrotik","weight":"450"}`)),
		ModerationStatus: "none",
		ModerationReason: "INTERNAL_MODERATION_REASON",
		ImageURL:         "https://cdn.example/cover.jpg",
		IsActive:         true,
	}
	if err := db.Create(&heavyProd).Error; err != nil {
		t.Fatalf("create product: %v", err)
	}
	img := models.ProductImage{
		ProductID:  heavyProd.ID,
		ImageURL:   "https://cdn.example/cover.jpg",
		StorageKey: "stores/1/secret-storage-key.jpg",
		IsPrimary:  true,
	}
	if err := db.Create(&img).Error; err != nil {
		t.Fatalf("create image: %v", err)
	}

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	sh := NewStoreHandler(db, cfg)
	ph := NewProductHandler(cfg, db)
	app.Get("/api/u/:slug/products", sh.IndexProducts)
	app.Get("/api/u/:slug/catalog-metrics", sh.CatalogMetrics)
	app.Get("/api/products", ph.Index)
	app.Get("/api/products/:id", ph.Show)
	app.Get("/api/products/:id/recommendations", ph.GetRecommendations)

	// 1. /api/u/:slug/products must omit Description, DetailedInfo, ModerationReason, and StorageKey
	resList, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/u/toko-proyeksi/products?page=1&limit=10", nil), 10000)
	if err != nil || resList.StatusCode != http.StatusOK {
		t.Fatalf("store IndexProducts failed: status=%d err=%v", resList.StatusCode, err)
	}
	var listPayload struct {
		Success bool             `json:"success"`
		Data    []models.Product `json:"data"`
	}
	if err := json.NewDecoder(resList.Body).Decode(&listPayload); err != nil {
		t.Fatalf("decode IndexProducts: %v", err)
	}
	if len(listPayload.Data) != 1 {
		t.Fatalf("expected 1 product, got %d", len(listPayload.Data))
	}
	gotList := listPayload.Data[0]
	if gotList.Description != "" {
		t.Fatalf("expected empty Description in list projection, got %q", gotList.Description)
	}
	if len(gotList.DetailedInfo) > 0 && string(gotList.DetailedInfo) != "null" {
		t.Fatalf("expected DetailedInfo omitted in list projection, got %s", string(gotList.DetailedInfo))
	}
	if gotList.ModerationReason != "" {
		t.Fatalf("expected ModerationReason omitted from public list, got %q", gotList.ModerationReason)
	}
	if len(gotList.Images) != 1 || gotList.Images[0].StorageKey != "" {
		t.Fatalf("expected Image StorageKey omitted in list projection, got %+v", gotList.Images)
	}
	if len(gotList.Attributes) == 0 {
		t.Fatalf("expected lightweight card Attributes preserved in list")
	}

	// 2. /api/products/:id Show must still return full Description + DetailedInfo
	resShow, err := app.Test(httptest.NewRequest(http.MethodGet, fmt.Sprintf("/api/products/%d", heavyProd.ID), nil), 10000)
	if err != nil || resShow.StatusCode != http.StatusOK {
		t.Fatalf("product Show failed: status=%d err=%v", resShow.StatusCode, err)
	}
	var showPayload struct {
		Success bool           `json:"success"`
		Data    models.Product `json:"data"`
	}
	if err := json.NewDecoder(resShow.Body).Decode(&showPayload); err != nil {
		t.Fatalf("decode Show: %v", err)
	}
	if showPayload.Data.Description != "LONG_SECRET_DESCRIPTION_SHOULD_NOT_BE_IN_LIST" {
		t.Fatalf("expected full Description in Show, got %q", showPayload.Data.Description)
	}
	if len(showPayload.Data.DetailedInfo) == 0 {
		t.Fatalf("expected full DetailedInfo in Show")
	}

	// 3. CatalogMetrics must return SQL facets grouped by product_type, class, habitat
	resMetrics, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/u/toko-proyeksi/catalog-metrics", nil), 10000)
	if err != nil || resMetrics.StatusCode != http.StatusOK {
		t.Fatalf("CatalogMetrics failed: status=%d err=%v", resMetrics.StatusCode, err)
	}
	var metricsPayload struct {
		Success bool `json:"success"`
		Data    struct {
			ByType           map[string]int64            `json:"by_type"`
			ByCategory       map[string]int64            `json:"by_category"`
			BySubtype        map[string]int64            `json:"by_subtype"`
			CategoriesByType map[string]map[string]int64 `json:"categories_by_type"`
			SubtypesByType   map[string]map[string]int64 `json:"subtypes_by_type"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resMetrics.Body).Decode(&metricsPayload); err != nil {
		t.Fatalf("decode CatalogMetrics: %v", err)
	}
	if metricsPayload.Data.CategoriesByType["physical"]["Jaringan"] != 1 {
		t.Fatalf("expected categories_by_type[physical][Jaringan]=1, got %+v", metricsPayload.Data.CategoriesByType)
	}
	if metricsPayload.Data.SubtypesByType["physical"]["Indoor"] != 1 {
		t.Fatalf("expected subtypes_by_type[physical][Indoor]=1, got %+v", metricsPayload.Data.SubtypesByType)
	}
}
