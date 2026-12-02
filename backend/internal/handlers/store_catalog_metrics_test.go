package handlers

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"testing"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/alicebob/miniredis/v2"
	"github.com/gofiber/fiber/v2"
	"github.com/redis/go-redis/v9"
	"gorm.io/datatypes"
)

func TestCatalogMetricsAndProductStockFilter(t *testing.T) {
	db := newTestDB(t)
	if err := db.AutoMigrate(&models.Category{}, &models.Product{}, &models.ProductVariant{}, &models.ProductImage{}); err != nil {
		t.Fatalf("automigrate catalog tables: %v", err)
	}

	owner := models.User{
		Name:         "Pemilik Katalog",
		Email:        "katalog-owner@example.com",
		Password:     "hashed",
		PlatformRole: "merchant",
	}
	if err := db.Create(&owner).Error; err != nil {
		t.Fatalf("create owner: %v", err)
	}

	store := models.Store{
		UserID:         owner.ID,
		Slug:           "toko-uji-stok",
		StoreTitle:     "Toko Uji Stok",
		Plan:           "pro_starter",
		PlanStatus:     "active",
		DormancyStatus: "active",
	}
	if err := db.Create(&store).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}

	items := []struct {
		product  models.Product
		variants []models.ProductVariant
	}{
		{
			product: models.Product{
				StoreID: store.ID, Name: "Variant Out", ProductType: "physical",
				ConservationStatus: "available", Price: security.MoneyFromRupiah(10000), IsActive: true, ModerationStatus: "none",
			},
			variants: []models.ProductVariant{{VariantName: "S", StockQty: 0, IsActive: true}},
		},
		{
			product: models.Product{
				StoreID: store.ID, Name: "Variant Low Active Only", ProductType: "physical",
				ConservationStatus: "available", Price: security.MoneyFromRupiah(12000), IsActive: true, ModerationStatus: "none",
			},
			variants: []models.ProductVariant{
				{VariantName: "M", StockQty: 3, IsActive: true},
				{VariantName: "L", StockQty: 10, IsActive: false},
			},
		},
		{
			product: models.Product{
				StoreID: store.ID, Name: "Variant In Stock", ProductType: "physical",
				ConservationStatus: "available", Price: security.MoneyFromRupiah(15000), IsActive: true, ModerationStatus: "none",
			},
			variants: []models.ProductVariant{{VariantName: "XL", StockQty: 12, IsActive: true}},
		},
		{
			product: models.Product{
				StoreID: store.ID, Name: "JSON Attr Zero", ProductType: "physical",
				ConservationStatus: "available", Price: security.MoneyFromRupiah(18000), IsActive: true, ModerationStatus: "none",
				Attributes: datatypes.JSON([]byte(`{"stock": 0}`)),
			},
		},
		{
			product: models.Product{
				StoreID: store.ID, Name: "JSON Attr Four", ProductType: "physical",
				ConservationStatus: "available", Price: security.MoneyFromRupiah(20000), IsActive: true, ModerationStatus: "none",
				Attributes: datatypes.JSON([]byte(`{"stock": 4}`)),
			},
		},
		{
			product: models.Product{
				StoreID: store.ID, Name: "JSON Detailed Two", ProductType: "food",
				ConservationStatus: "available", Price: security.MoneyFromRupiah(22000), IsActive: true, ModerationStatus: "none",
				DetailedInfo: datatypes.JSON([]byte(`{"stock": 2}`)),
			},
		},
		{
			product: models.Product{
				StoreID: store.ID, Name: "JSON NonNumeric Ready", ProductType: "service",
				ConservationStatus: "Tersedia (Ready Stock)", Price: security.MoneyFromRupiah(25000), IsActive: true, ModerationStatus: "none",
				Attributes: datatypes.JSON([]byte(`{"stock": "ready"}`)),
			},
		},
		{
			product: models.Product{
				StoreID: store.ID, Name: "Status Sold Out", ProductType: "fauna",
				ConservationStatus: "sold_out", Price: security.MoneyFromRupiah(30000), IsActive: true, ModerationStatus: "none",
			},
		},
		{
			product: models.Product{
				StoreID: store.ID, Name: "Status Limited", ProductType: "plant",
				ConservationStatus: "limited", Price: security.MoneyFromRupiah(35000), IsActive: true, ModerationStatus: "none",
			},
		},
		{
			product: models.Product{
				StoreID: store.ID, Name: "Status Habis Label", ProductType: "physical",
				ConservationStatus: "Habis (Sold Out)", Price: security.MoneyFromRupiah(40000), IsActive: true, ModerationStatus: "none",
			},
		},
	}

	for i := range items {
		if err := db.Create(&items[i].product).Error; err != nil {
			t.Fatalf("create product %d (%s): %v", i, items[i].product.Name, err)
		}
		for j := range items[i].variants {
			v := items[i].variants[j]
			wantActive := v.IsActive
			v.ProductID = items[i].product.ID
			if err := db.Create(&v).Error; err != nil {
				t.Fatalf("create variant %s: %v", v.VariantName, err)
			}
			if !wantActive {
				if err := db.Model(&v).Update("is_active", false).Error; err != nil {
					t.Fatalf("deactivate variant %s: %v", v.VariantName, err)
				}
			}
		}
	}

	cfg := &config.Config{JWTSecret: "test-secret"}
	storeH := NewStoreHandler(db, cfg)
	prodH := NewProductHandler(cfg, db)

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Get("/api/u/:slug/catalog-metrics", storeH.CatalogMetrics)
	app.Get("/api/products", prodH.Index)

	// 1. Assert CatalogMetrics
	req := httptest.NewRequest("GET", "/api/u/toko-uji-stok/catalog-metrics", nil)
	resp, err := app.Test(req, -1)
	if err != nil {
		t.Fatalf("catalog-metrics request: %v", err)
	}
	if resp.StatusCode != 200 {
		t.Fatalf("catalog-metrics status = %d, want 200", resp.StatusCode)
	}
	var metricsBody struct {
		Success bool `json:"success"`
		Data    struct {
			TotalItems      int64 `json:"total_items"`
			ActiveItems     int64 `json:"active_items"`
			OutOfStockItems int64 `json:"out_of_stock_items"`
			LowStockItems   int64 `json:"low_stock_items"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&metricsBody); err != nil {
		t.Fatalf("decode catalog-metrics: %v", err)
	}
	if metricsBody.Data.TotalItems != 10 || metricsBody.Data.ActiveItems != 10 {
		t.Fatalf("unexpected totals: %+v", metricsBody.Data)
	}
	if metricsBody.Data.OutOfStockItems != 4 {
		t.Fatalf("out_of_stock_items = %d, want 4", metricsBody.Data.OutOfStockItems)
	}
	if metricsBody.Data.LowStockItems != 4 {
		t.Fatalf("low_stock_items = %d, want 4", metricsBody.Data.LowStockItems)
	}

	// 2. Assert ProductHandler.Index ?stock=in_stock and ?stock=out_of_stock
	checkStockFilter := func(filter string, wantTotal int64) {
		t.Helper()
		r := httptest.NewRequest("GET", "/api/products?store_slug=toko-uji-stok&stock="+filter, nil)
		res, err := app.Test(r, -1)
		if err != nil {
			t.Fatalf("products stock=%s request: %v", filter, err)
		}
		if res.StatusCode != 200 {
			t.Fatalf("products stock=%s status = %d, want 200", filter, res.StatusCode)
		}
		var body struct {
			Success bool  `json:"success"`
			Count   int   `json:"count"`
			Total   int64 `json:"total"`
		}
		if err := json.NewDecoder(res.Body).Decode(&body); err != nil {
			t.Fatalf("decode products stock=%s: %v", filter, err)
		}
		if body.Total != wantTotal || int64(body.Count) != wantTotal {
			t.Fatalf("products stock=%s total=%d count=%d, want %d", filter, body.Total, body.Count, wantTotal)
		}
	}

	checkStockFilter("in_stock", 6)
	checkStockFilter("out_of_stock", 4)
}

func TestStoreIndexProducts_SearchTenantAndModerationIsolation(t *testing.T) {
	db := newTestDB(t)
	if err := db.AutoMigrate(&models.Category{}, &models.Product{}, &models.ProductVariant{}, &models.ProductImage{}, &models.BlacklistedSlug{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	uA := models.User{Name: "Owner A", Email: "ownera@test.local", Password: "x", PlatformRole: "merchant"}
	uB := models.User{Name: "Owner B", Email: "ownerb@test.local", Password: "x", PlatformRole: "merchant"}
	mustCreate(t, db, &uA)
	mustCreate(t, db, &uB)

	stA := models.Store{UserID: uA.ID, Slug: "toko-a", StoreTitle: "Toko A", Plan: "free", PlanStatus: "active", DormancyStatus: "active"}
	stB := models.Store{UserID: uB.ID, Slug: "toko-b", StoreTitle: "Toko B", Plan: "free", PlanStatus: "active", DormancyStatus: "active"}
	mustCreate(t, db, &stA)
	mustCreate(t, db, &stB)

	mustCreate(t, db, &models.Product{StoreID: stA.ID, Name: "Kucing Persia", ProductType: "fauna", Price: security.MoneyFromRupiah(100000), IsActive: true, ModerationStatus: "none"})
	archived := &models.Product{StoreID: stA.ID, Name: "Arsip A", Description: "Ras Persia Arsip", ProductType: "fauna", Price: security.MoneyFromRupiah(50000), IsActive: false, ModerationStatus: "none"}
	mustCreate(t, db, archived)
	db.Model(archived).Update("is_active", false)
	mustCreate(t, db, &models.Product{StoreID: stA.ID, Name: "Banned A", Description: "Persia Banned", ProductType: "fauna", Price: security.MoneyFromRupiah(50000), IsActive: true, ModerationStatus: "banned"})
	mustCreate(t, db, &models.Product{StoreID: stB.ID, Name: "Anjing", ScientificName: "Felis Persia Cross", Description: "Persia milik B", ProductType: "fauna", Price: security.MoneyFromRupiah(200000), IsActive: true, ModerationStatus: "none"})

	storeH := NewStoreHandler(db, &config.Config{JWTSecret: "test-secret"})
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Get("/api/u/:slug/products", storeH.IndexProducts)
	app.Get("/api/u/:slug/catalog-metrics", storeH.CatalogMetrics)

	req := httptest.NewRequest("GET", "/api/u/toko-a/products?search=persia", nil)
	resp, err := app.Test(req, -1)
	if err != nil {
		t.Fatalf("request: %v", err)
	}
	if resp.StatusCode != 200 {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	var out struct {
		Data []struct {
			ID      uint   `json:"id"`
			StoreID uint   `json:"store_id"`
			Name    string `json:"name"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if len(out.Data) != 1 || out.Data[0].StoreID != stA.ID || out.Data[0].Name != "Kucing Persia" {
		t.Fatalf("search leak / unexpected rows: %+v", out.Data)
	}

	// CatalogMetrics publik wajib menyembunyikan item terarsip (archived_items == 0, out_of_stock hanya item aktif)
	mReq := httptest.NewRequest("GET", "/api/u/toko-a/catalog-metrics", nil)
	mRes, err := app.Test(mReq, -1)
	if err != nil {
		t.Fatalf("metrics request: %v", err)
	}
	var mBody struct {
		Data struct {
			TotalItems    int64 `json:"total_items"`
			ActiveItems   int64 `json:"active_items"`
			ArchivedItems int64 `json:"archived_items"`
		} `json:"data"`
	}
	_ = json.NewDecoder(mRes.Body).Decode(&mBody)
	if mBody.Data.TotalItems != 1 || mBody.Data.ActiveItems != 1 || mBody.Data.ArchivedItems != 0 {
		t.Fatalf("public metrics leak archived items: %+v", mBody.Data)
	}

	// Toko blacklisted wajib 404 STORE_BANNED di CatalogMetrics
	db.Model(&stB).Update("is_blacklisted", true)
	bReq := httptest.NewRequest("GET", "/api/u/toko-b/catalog-metrics", nil)
	bRes, err := app.Test(bReq, -1)
	if err != nil {
		t.Fatalf("banned metrics request: %v", err)
	}
	if bRes.StatusCode != 404 {
		t.Fatalf("blacklisted store metrics status = %d, want 404", bRes.StatusCode)
	}

	// Toko suspended tidak boleh membaca/menulis cache CatalogMetrics publik
	mr := miniredis.RunT(t)
	rc := redis.NewClient(&redis.Options{Addr: mr.Addr()})
	restore := database.SetRedisClientForTesting(rc, true)
	defer func() {
		restore()
		_ = rc.Close()
	}()

	db.Model(&stA).Updates(map[string]interface{}{"is_suspended": true, "dormancy_status": "suspended"})
	sReq := httptest.NewRequest("GET", "/api/u/toko-a/catalog-metrics", nil)
	sRes, err := app.Test(sReq, -1)
	if err != nil {
		t.Fatalf("suspended metrics request: %v", err)
	}
	if sRes.StatusCode != 200 {
		t.Fatalf("suspended metrics status = %d, want 200", sRes.StatusCode)
	}
	var sBody struct {
		IsSuspended bool `json:"is_suspended"`
		Data        struct {
			TotalItems int64 `json:"total_items"`
		} `json:"data"`
	}
	_ = json.NewDecoder(sRes.Body).Decode(&sBody)
	if !sBody.IsSuspended || sBody.Data.TotalItems != 0 {
		t.Fatalf("expected suspended empty metrics, got %+v", sBody)
	}
	cacheKey := fmt.Sprintf("catavor:store:%d:products:catalog_metrics:v2:mvfalse", stA.ID)
	if mr.Exists(cacheKey) {
		t.Fatalf("suspended store wrote public cache key %s to Redis", cacheKey)
	}

	// FeaturedStores dengan Redis aktif: 1st MISS-REDIS -> 2nd HIT-REDIS, lalu invalidate via InvalidateFeaturedStoresCache
	app.Get("/api/stores/featured", storeH.FeaturedStores)
	f1, _ := app.Test(httptest.NewRequest("GET", "/api/stores/featured?limit=6", nil), -1)
	if f1.Header.Get("X-Cache") != "MISS-REDIS" {
		t.Fatalf("1st /api/stores/featured X-Cache = %q, want MISS-REDIS", f1.Header.Get("X-Cache"))
	}
	f2, _ := app.Test(httptest.NewRequest("GET", "/api/stores/featured?limit=6", nil), -1)
	if f2.Header.Get("X-Cache") != "HIT-REDIS" {
		t.Fatalf("2nd /api/stores/featured X-Cache = %q, want HIT-REDIS", f2.Header.Get("X-Cache"))
	}
	database.InvalidateFeaturedStoresCache(context.Background())
	f3, _ := app.Test(httptest.NewRequest("GET", "/api/stores/featured?limit=6", nil), -1)
	if f3.Header.Get("X-Cache") != "MISS-REDIS" {
		t.Fatalf("post-invalidate /api/stores/featured X-Cache = %q, want MISS-REDIS", f3.Header.Get("X-Cache"))
	}

	// Public /api/products Redis cache + StoreProducts invalidation
	prodH := NewProductHandler(storeH.cfg, db, nil)
	app.Get("/api/products", prodH.Index)
	p1, _ := app.Test(httptest.NewRequest("GET", "/api/products?scope=public&limit=12", nil), -1)
	if p1.Header.Get("X-Cache") != "MISS-REDIS" {
		t.Fatalf("1st /api/products X-Cache = %q, want MISS-REDIS", p1.Header.Get("X-Cache"))
	}
	p2, _ := app.Test(httptest.NewRequest("GET", "/api/products?scope=public&limit=12", nil), -1)
	if p2.Header.Get("X-Cache") != "HIT-REDIS" {
		t.Fatalf("2nd /api/products X-Cache = %q, want HIT-REDIS", p2.Header.Get("X-Cache"))
	}
	InvalidateStoreProductsCache(stA.ID)
	p3, _ := app.Test(httptest.NewRequest("GET", "/api/products?scope=public&limit=12", nil), -1)
	if p3.Header.Get("X-Cache") != "MISS-REDIS" {
		t.Fatalf("post-invalidate /api/products X-Cache = %q, want MISS-REDIS", p3.Header.Get("X-Cache"))
	}
}
