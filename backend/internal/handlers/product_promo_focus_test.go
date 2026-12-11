package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	"catavor-backend/internal/models"
)

func TestProductPromoFeaturedAndFocalPoint_Lifecycle(t *testing.T) {
	db := newTestDB(t)
	cfg := testCfg()
	u, st := merchantFixtures(t, db)
	app := merchantApp(db, st, u)
	sh := NewStoreHandler(db, cfg)
	app.Get("/api/u/:slug/products", sh.IndexProducts)

	// 1. Reject invalid compare_at_price <= price
	badPromoBody := `{
		"name":"Item Promo Gagal",
		"class":"Umum",
		"product_type":"physical",
		"conservation_status":"available",
		"price":100000,
		"compare_at_price":90000,
		"min_order":1,
		"description":"Deskripsi produk minimal validasi panjang.",
		"image_url":"https://cdn.example/p1.jpg",
		"gallery_images":["https://cdn.example/p1.jpg"]
	}`
	reqBad := httptest.NewRequest(http.MethodPost, "/products", bytes.NewBufferString(badPromoBody))
	reqBad.Header.Set("Content-Type", "application/json")
	resBad, err := app.Test(reqBad, 5000)
	if err != nil {
		t.Fatalf("bad promo req error: %v", err)
	}
	if resBad.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("expected 422 for compare_at_price <= price, got %d", resBad.StatusCode)
	}

	// 2. Reject compare_at_price on Free (Rp 0) item
	freePromoBody := `{
		"name":"Item Gratis Promo",
		"class":"Umum",
		"product_type":"digital",
		"conservation_status":"available",
		"price":0,
		"compare_at_price":50000,
		"min_order":1,
		"description":"Deskripsi item digital minimal valid.",
		"image_url":"https://cdn.example/free.jpg",
		"gallery_images":["https://cdn.example/free.jpg"]
	}`
	reqFree := httptest.NewRequest(http.MethodPost, "/products", bytes.NewBufferString(freePromoBody))
	reqFree.Header.Set("Content-Type", "application/json")
	resFree, err := app.Test(reqFree, 5000)
	if err != nil {
		t.Fatalf("free promo req error: %v", err)
	}
	if resFree.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("expected 422 for compare_at_price on free item, got %d", resFree.StatusCode)
	}

	// 3. Create standard (non-featured) product first (higher age, created first -> lower ID)
	regBody := `{
		"name":"Produk Reguler",
		"class":"Umum",
		"product_type":"physical",
		"conservation_status":"available",
		"price":100000,
		"is_featured":false,
		"min_order":1,
		"description":"Produk reguler untuk uji urutan unggulan.",
		"image_url":"https://cdn.example/reg.jpg",
		"gallery_images":["https://cdn.example/reg.jpg"]
	}`
	reqReg := httptest.NewRequest(http.MethodPost, "/products", bytes.NewBufferString(regBody))
	reqReg.Header.Set("Content-Type", "application/json")
	resReg, err := app.Test(reqReg, 5000)
	if err != nil || resReg.StatusCode != http.StatusCreated {
		t.Fatalf("create regular failed: err=%v status=%d", err, resReg.StatusCode)
	}

	// 4. Create second non-featured product to get higher ID
	laterBody := `{
		"name":"Produk Baru Biasa",
		"class":"Umum",
		"product_type":"physical",
		"conservation_status":"available",
		"price":120000,
		"is_featured":false,
		"min_order":1,
		"description":"Produk baru non-unggulan dengan id lebih tinggi.",
		"image_url":"https://cdn.example/later.jpg",
		"gallery_images":["https://cdn.example/later.jpg"]
	}`
	reqLater := httptest.NewRequest(http.MethodPost, "/products", bytes.NewBufferString(laterBody))
	reqLater.Header.Set("Content-Type", "application/json")
	resLater, err := app.Test(reqLater, 5000)
	if err != nil || resLater.StatusCode != http.StatusCreated {
		t.Fatalf("create later failed: err=%v status=%d", err, resLater.StatusCode)
	}

	// 5. Update first (lowest ID) product to Featured + Promo + clamped/sanitized focal point
	var regProd models.Product
	if err := db.Where("name = ?", "Produk Reguler").First(&regProd).Error; err != nil {
		t.Fatalf("find regular product: %v", err)
	}

	updateBody := `{
		"compare_at_price":150000,
		"is_featured":true,
		"gallery_images":["https://cdn.example/reg.jpg","https://cdn.example/reg2.jpg"],
		"image_focus":["25% 120%","12%; background:red 50%"],
		"detailed_info":{
			"images":["https://cdn.example/reg.jpg","https://cdn.example/reg2.jpg"],
			"image_focus":["25% 120%","12%; background:red 50%"]
		}
	}`
	reqUpd := httptest.NewRequest(http.MethodPut, fmt.Sprintf("/products/%d", regProd.ID), bytes.NewBufferString(updateBody))
	reqUpd.Header.Set("Content-Type", "application/json")
	resUpd, err := app.Test(reqUpd, 5000)
	if err != nil || resUpd.StatusCode != http.StatusOK {
		t.Fatalf("update featured promo failed: err=%v status=%d", err, resUpd.StatusCode)
	}

	// 6. Verify public listing returns compare_at_price, is_featured DESC ordering (regProd comes FIRST despite lower ID!), primary_image_focus clamped & sanitized, and Images[i].FocalPoint
	resList, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/u/tokobudi/products?page=1&limit=10", nil), 5000)
	if err != nil || resList.StatusCode != http.StatusOK {
		t.Fatalf("list products failed: err=%v status=%d", err, resList.StatusCode)
	}
	var payload struct {
		Success bool             `json:"success"`
		Data    []models.Product `json:"data"`
	}
	if err := json.NewDecoder(resList.Body).Decode(&payload); err != nil {
		t.Fatalf("decode list: %v", err)
	}
	if len(payload.Data) != 2 {
		t.Fatalf("expected 2 products, got %d", len(payload.Data))
	}
	first := payload.Data[0]
	if first.ID != regProd.ID {
		t.Fatalf("expected featured product (ID %d) first despite lower ID, got ID %d", regProd.ID, first.ID)
	}
	if !first.IsFeatured {
		t.Fatalf("expected first.IsFeatured=true")
	}
	if first.CompareAtPrice == nil || first.CompareAtPrice.RupiahInt64() != 150000 {
		t.Fatalf("expected compare_at_price 150000, got %+v", first.CompareAtPrice)
	}
	if first.PrimaryImageFocus != "25% 100%" {
		t.Fatalf("expected clamped focus '25%% 100%%', got %q", first.PrimaryImageFocus)
	}
	if len(first.Images) != 2 || first.Images[1].FocalPoint != "50% 50%" {
		t.Fatalf("expected sanitized fallback focus '50%% 50%%' for injected string on image[1], got %+v", first.Images)
	}

	// 7. Clear compare_at_price explicitly to null
	clearBody := `{"compare_at_price":null,"is_featured":false}`
	reqClear := httptest.NewRequest(http.MethodPut, fmt.Sprintf("/products/%d", regProd.ID), bytes.NewBufferString(clearBody))
	reqClear.Header.Set("Content-Type", "application/json")
	resClear, err := app.Test(reqClear, 5000)
	if err != nil || resClear.StatusCode != http.StatusOK {
		t.Fatalf("clear promo failed: err=%v status=%d", err, resClear.StatusCode)
	}
	var cleared models.Product
	if err := db.First(&cleared, regProd.ID).Error; err != nil {
		t.Fatalf("reload product: %v", err)
	}
	if cleared.CompareAtPrice != nil || cleared.IsFeatured {
		t.Fatalf("expected compare_at_price nil and is_featured false, got compare=%+v featured=%v", cleared.CompareAtPrice, cleared.IsFeatured)
	}
}
