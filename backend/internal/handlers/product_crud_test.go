package handlers

import (
	"encoding/json"
	"math"
	"strconv"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

// merchantApp memasang ProductHandler dengan Locals yang biasanya diisi
// AuthRequired + StoreOwnerRequired: c.Locals("store") dan c.Locals("user").
func merchantApp(db *gorm.DB, st *models.Store, u *models.User) *fiber.App {
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	ph := NewProductHandler(testCfg(), db)
	inject := func(c *fiber.Ctx) error {
		c.Locals("store", st)
		c.Locals("store_id", st.ID)
		c.Locals("user", u)
		c.Locals("user_id", u.ID)
		return c.Next()
	}
	app.Post("/products", inject, ph.Store)
	app.Put("/products/:id", inject, ph.Update)
	app.Delete("/products/:id", inject, ph.Destroy)
	return app
}

// merchantFixtures menyiapkan user + toko + paket free. Paket wajib ada karena
// ProductHandler.Store memanggil services.CanAddProduct -> GetStoreQuotaInfo.
func merchantFixtures(t *testing.T, db *gorm.DB) (*models.User, *models.Store) {
	t.Helper()
	plan := &models.SubscriptionPlan{
		Code:              "free",
		Name:              "Free",
		MaxItems:          -1,
		StorageLimitBytes: 0,
		IsActive:          true,
	}
	mustCreate(t, db, plan)

	u := &models.User{
		Name:     "Budi Pemilik",
		Email:    "budi@toko.test",
		Password: "x",
	}
	mustCreate(t, db, u)

	st := &models.Store{
		UserID:     u.ID,
		Slug:       "tokobudi",
		StoreTitle: "Toko Budi",
		Plan:       "free",
		PlanStatus: "active",
	}
	mustCreate(t, db, st)
	return u, st
}

// ---------------------------------------------------------------------------
// Product.Store — pembuatan produk oleh merchant
// ---------------------------------------------------------------------------

func TestProductStore_SQLite(t *testing.T) {
	t.Run("sukses_dengan_sanitasi_dan_kategori_otomatis", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		app := merchantApp(db, st, u)

		r := call(t, app, "POST", "/products", map[string]any{
			"name":         "  Kaos  Merah  ",
			"class":        "Pakaian & Busana",
			"price":        75000,
			"product_type": "physical",
			"description":  "<script>alert(1)</script>Bahan katun",
			"min_order":    0,
		})
		if r.Status != 201 {
			t.Fatalf("status = %d, want 201; body=%s", r.Status, r.Raw)
		}

		var p models.Product
		if err := db.Where("store_id = ?", st.ID).First(&p).Error; err != nil {
			t.Fatalf("produk tidak tersimpan: %v", err)
		}
		// SanitizePlainText memangkas spasi tepi (bukan menciutkan spasi ganda).
		if p.Name != "Kaos  Merah" {
			t.Errorf("nama = %q, want 'Kaos  Merah' (spasi tepi dibuang)", p.Name)
		}
		if p.MinOrder != 1 {
			t.Errorf("min_order = %d, want 1 (dipaksa minimal 1)", p.MinOrder)
		}
		if p.IsActive != true {
			t.Error("produk baru harus aktif")
		}
		if strings.Contains(p.Description, "<script>") {
			t.Errorf("deskripsi masih memuat script: %q", p.Description)
		}
		if p.CategoryID == nil {
			t.Fatal("category_id kosong: kategori otomatis dari class tidak dibuat")
		}
		var cat models.Category
		if err := db.First(&cat, *p.CategoryID).Error; err != nil {
			t.Fatalf("kategori tidak ada: %v", err)
		}
		if cat.Slug != "pakaian-busana" {
			t.Errorf("slug kategori = %q, want pakaian-busana", cat.Slug)
		}
	})

	t.Run("nama_kosong_422", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		r := call(t, merchantApp(db, st, u), "POST", "/products", map[string]any{
			"name": "   ", "price": 1000,
		})
		if r.Status != 422 {
			t.Fatalf("status = %d, want 422; body=%s", r.Status, r.Raw)
		}
	})

	t.Run("tipe_produk_tidak_dikenal_400", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		r := call(t, merchantApp(db, st, u), "POST", "/products", map[string]any{
			"name": "Barang", "product_type": "barang_ajaib",
		})
		if r.Status != 400 {
			t.Fatalf("status = %d, want 400; body=%s", r.Status, r.Raw)
		}
	})

	t.Run("galeri_lebih_dari_10_foto_400", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		imgs := make([]string, 11)
		for i := range imgs {
			imgs[i] = "https://cdn.test/img.jpg"
		}
		r := call(t, merchantApp(db, st, u), "POST", "/products", map[string]any{
			"name": "Produk Galeri", "gallery_images": imgs,
		})
		if r.Status != 400 {
			t.Fatalf("status = %d, want 400; body=%s", r.Status, r.Raw)
		}
	})

	t.Run("kuota_paket_habis_403", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		// Perketat kuota paket menjadi 1 item, lalu isi satu produk aktif.
		db.Model(&models.SubscriptionPlan{}).Where("code = ?", "free").Update("max_items", 1)
		mustCreate(t, db, &models.Product{StoreID: st.ID, Name: "Sudah Ada", IsActive: true, Price: security.MoneyFromRupiah(1)})

		r := call(t, merchantApp(db, st, u), "POST", "/products", map[string]any{
			"name": "Produk Kelebihan",
		})
		if r.Status != 403 {
			t.Fatalf("status = %d, want 403 (kuota penuh); body=%s", r.Status, r.Raw)
		}
		if !strings.Contains(strings.ToLower(r.Raw), "batas") {
			t.Errorf("pesan kuota tidak informatif: %s", r.Raw)
		}
	})

	t.Run("opsi_wa_aktif_tanpa_nomor_toko_ditolak_422", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		r := call(t, merchantApp(db, st, u), "POST", "/products", map[string]any{
			"name":         "Produk WA Aktif",
			"product_type": "physical",
			"price":        50000,
			"detailed_info": map[string]any{
				"enable_wa_direct": true,
				"enable_wa_rekber": false,
			},
		})
		if r.Status != 422 {
			t.Fatalf("status = %d, want 422 saat toko belum punya WA; body=%s", r.Status, r.Raw)
		}
	})

	t.Run("opsi_wa_nonaktif_tanpa_nomor_toko_sukses_201", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		r := call(t, merchantApp(db, st, u), "POST", "/products", map[string]any{
			"name":         "Produk Marketplace Saja",
			"product_type": "physical",
			"price":        50000,
			"detailed_info": map[string]any{
				"enable_wa_direct": false,
				"enable_wa_rekber": false,
			},
		})
		if r.Status != 201 {
			t.Fatalf("status = %d, want 201 saat WA dinonaktifkan; body=%s", r.Status, r.Raw)
		}
	})

	t.Run("opsi_wa_aktif_setelah_nomor_toko_diisi_sukses_201", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		st.WhatsappNumber = `[{"id":"wa_main","label":"WhatsApp Utama","number":"6281234567890","is_default":true,"use_for_storefront":true}]`
		r := call(t, merchantApp(db, st, u), "POST", "/products", map[string]any{
			"name":         "Produk WA Lengkap",
			"product_type": "physical",
			"price":        50000,
			"detailed_info": map[string]any{
				"enable_wa_direct": true,
				"enable_wa_rekber": true,
			},
		})
		if r.Status != 201 {
			t.Fatalf("status = %d, want 201 saat toko sudah punya WA; body=%s", r.Status, r.Raw)
		}
	})

	t.Run("tanpa_store_403", func(t *testing.T) {
		db := newTestDB(t)
		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		ph := NewProductHandler(testCfg(), db)
		app.Post("/products", ph.Store)
		r := call(t, app, "POST", "/products", map[string]any{"name": "X"})
		if r.Status != 403 {
			t.Fatalf("status = %d, want 403", r.Status)
		}
	})
}

// ---------------------------------------------------------------------------
// Product.Update / Product.Destroy — termasuk isolasi lintas tenant (IDOR)
// ---------------------------------------------------------------------------

func TestProductUpdate_SQLite(t *testing.T) {
	t.Run("update_nama_dan_harga", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		p := &models.Product{StoreID: st.ID, Name: "Lama", Price: security.MoneyFromRupiah(1000), IsActive: true, ProductType: "physical"}
		mustCreate(t, db, p)

		r := call(t, merchantApp(db, st, u), "PUT", "/products/"+strconv.FormatUint(uint64(p.ID), 10), map[string]any{
			"name": "Baru", "price": 25000,
		})
		if r.Status != 200 {
			t.Fatalf("status = %d, want 200; body=%s", r.Status, r.Raw)
		}
		var got models.Product
		if err := db.First(&got, p.ID).Error; err != nil {
			t.Fatalf("reload: %v", err)
		}
		if got.Name != "Baru" {
			t.Errorf("nama = %q, want Baru", got.Name)
		}
		if got.Price != security.MoneyFromRupiah(25000) {
			t.Errorf("harga = %s, want 25000", got.Price)
		}
	})

	t.Run("produk_toko_lain_404", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		// Toko kedua milik user lain.
		other := &models.Store{UserID: u.ID + 1, Slug: "tokolain", StoreTitle: "Toko Lain", Plan: "free", PlanStatus: "active"}
		mustCreate(t, db, other)
		foreign := &models.Product{StoreID: other.ID, Name: "Milik Orang", Price: security.MoneyFromRupiah(1), IsActive: true, ProductType: "physical"}
		mustCreate(t, db, foreign)

		r := call(t, merchantApp(db, st, u), "PUT", "/products/"+strconv.FormatUint(uint64(foreign.ID), 10), map[string]any{
			"name": "Dibajak",
		})
		if r.Status != 404 {
			t.Fatalf("status = %d, want 404 (isolasi tenant); body=%s", r.Status, r.Raw)
		}
		var got models.Product
		db.First(&got, foreign.ID)
		if got.Name != "Milik Orang" {
			t.Errorf("produk tenant lain ikut berubah: %q", got.Name)
		}
	})

	t.Run("id_bukan_angka_404", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		r := call(t, merchantApp(db, st, u), "PUT", "/products/abc", map[string]any{"name": "X"})
		if r.Status != 404 {
			t.Fatalf("status = %d, want 404; body=%s", r.Status, r.Raw)
		}
	})

	t.Run("tipe_tidak_dikenal_400", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		p := &models.Product{StoreID: st.ID, Name: "P", IsActive: true, ProductType: "physical"}
		mustCreate(t, db, p)
		r := call(t, merchantApp(db, st, u), "PUT", "/products/"+strconv.FormatUint(uint64(p.ID), 10), map[string]any{
			"product_type": "makhluk_astral",
		})
		if r.Status != 400 {
			t.Fatalf("status = %d, want 400; body=%s", r.Status, r.Raw)
		}
	})

	t.Run("partial_update_attributes_preservation", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		initialAttrs := []byte(`{"halal_status":"Halal","portion_size":"1 Porsi","prep_time":"15 Menit","storage_temp":"Suhu Ruang","expired_info":"3 Hari"}`)
		p := &models.Product{
			StoreID:     st.ID,
			Name:        "Rendang Padang",
			Price:       security.MoneyFromRupiah(50000),
			IsActive:    true,
			ProductType: "food",
			Attributes:  initialAttrs,
		}
		mustCreate(t, db, p)

		// Simulasikan update parsial hanya halal_status dan price (seperti dari mobile)
		r := call(t, merchantApp(db, st, u), "PUT", "/products/"+strconv.FormatUint(uint64(p.ID), 10), map[string]any{
			"price": 55000,
			"attributes": map[string]any{
				"halal_status": "Bersertifikat Halal Resmi (BPJPH / MUI)",
			},
		})
		if r.Status != 200 {
			t.Fatalf("status = %d, want 200; body=%s", r.Status, r.Raw)
		}

		var updated models.Product
		db.First(&updated, p.ID)
		if updated.Price != security.MoneyFromRupiah(55000) {
			t.Errorf("expected price 55000, got %s", updated.Price)
		}

		var attrs map[string]any
		_ = json.Unmarshal(updated.Attributes, &attrs)
		if attrs["halal_status"] != "Bersertifikat Halal Resmi (BPJPH / MUI)" {
			t.Errorf("halal_status not updated: %v", attrs["halal_status"])
		}
		if attrs["portion_size"] != "1 Porsi" {
			t.Errorf("portion_size was lost in partial update: %v", attrs["portion_size"])
		}
		if attrs["storage_temp"] != "Suhu Ruang" {
			t.Errorf("storage_temp was lost in partial update: %v", attrs["storage_temp"])
		}
		if attrs["expired_info"] != "3 Hari" {
			t.Errorf("expired_info was lost in partial update: %v", attrs["expired_info"])
		}
	})
}

func TestProductDestroy_SQLite(t *testing.T) {
	t.Run("soft_delete", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		p := &models.Product{StoreID: st.ID, Name: "Akan Dihapus", IsActive: true, ProductType: "physical"}
		mustCreate(t, db, p)

		r := call(t, merchantApp(db, st, u), "DELETE", "/products/"+strconv.FormatUint(uint64(p.ID), 10), nil)
		if r.Status != 200 && r.Status != 204 {
			t.Fatalf("status = %d, want 200/204; body=%s", r.Status, r.Raw)
		}

		// Baris harus hilang dari query normal, tapi tetap ada via Unscoped.
		var count int64
		db.Model(&models.Product{}).Where("id = ?", p.ID).Count(&count)
		if count != 0 {
			t.Errorf("produk masih terlihat setelah delete (count=%d)", count)
		}
		db.Unscoped().Model(&models.Product{}).Where("id = ?", p.ID).Count(&count)
		if count != 1 {
			t.Errorf("baris tidak ada di Unscoped (soft delete gagal, count=%d)", count)
		}
	})

	t.Run("produk_toko_lain_404", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		other := &models.Store{UserID: u.ID + 1, Slug: "tokolain", StoreTitle: "Toko Lain", Plan: "free", PlanStatus: "active"}
		mustCreate(t, db, other)
		foreign := &models.Product{StoreID: other.ID, Name: "Milik Orang", IsActive: true, ProductType: "physical"}
		mustCreate(t, db, foreign)

		r := call(t, merchantApp(db, st, u), "DELETE", "/products/"+strconv.FormatUint(uint64(foreign.ID), 10), nil)
		if r.Status != 404 {
			t.Fatalf("status = %d, want 404 (isolasi tenant); body=%s", r.Status, r.Raw)
		}
		var count int64
		db.Model(&models.Product{}).Where("id = ?", foreign.ID).Count(&count)
		if count != 1 {
			t.Error("produk tenant lain terhapus")
		}
	})

	t.Run("batas_15_hapus_per_24_jam_429", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		// Sudah ada 15 produk terhapus dalam 24 jam terakhir.
		for i := 0; i < 15; i++ {
			p := &models.Product{StoreID: st.ID, Name: "Lama", IsActive: true, ProductType: "physical"}
			mustCreate(t, db, p)
			db.Delete(p)
		}
		target := &models.Product{StoreID: st.ID, Name: "Korban Berikutnya", IsActive: true, ProductType: "physical"}
		mustCreate(t, db, target)

		r := call(t, merchantApp(db, st, u), "DELETE", "/products/"+strconv.FormatUint(uint64(target.ID), 10), nil)
		if r.Status != 429 {
			t.Fatalf("status = %d, want 429 (rate limit hapus); body=%s", r.Status, r.Raw)
		}
		if !strings.Contains(r.Raw, "DELETION_LIMIT_EXCEEDED") {
			t.Errorf("kode error tidak ada: %s", r.Raw)
		}
	})
}

func TestProductA9Remediation_SQLite(t *testing.T) {
	t.Run("validasi_harga_stok_order_dan_sanitasi_detailed_info", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		app := merchantApp(db, st, u)

		for _, bad := range []struct {
			name    string
			payload map[string]any
		}{
			{"harga_negatif", map[string]any{"name": "Item", "price": -100}},
			{"stok_negatif", map[string]any{"name": "Item", "price": 1000, "stock": -2}},
			{"max_order_negatif", map[string]any{"name": "Item", "price": 1000, "min_order": 1, "max_order": -1}},
		} {
			r := call(t, app, "POST", "/products", bad.payload)
			if r.Status != 422 {
				t.Errorf("%s: status = %d, want 422; body=%s", bad.name, r.Status, r.Raw)
			}
		}

		r := call(t, app, "POST", "/products", map[string]any{
			"name":         "Makanan Kucing Premium",
			"product_type": "physical",
			"price":        50000,
			"stock":        15,
			"min_order":    5,
			"max_order":    2,
			"detailed_info": map[string]any{
				"shipping_terms": "<script>alert(1)</script>Kirim Instan",
				"purchase_links": []map[string]any{
					{"platform": "Shopee", "url": "https://shopee.co.id/produk"},
					{"platform": "Jahil", "url": "javascript:alert(1)"},
				},
			},
		})
		if r.Status != 201 {
			t.Fatalf("status = %d, want 201; body=%s", r.Status, r.Raw)
		}

		var got models.Product
		if err := db.Where("store_id = ? AND name = ?", st.ID, "Makanan Kucing Premium").First(&got).Error; err != nil {
			t.Fatalf("reload product: %v", err)
		}
		if got.MaxOrder == nil || *got.MaxOrder != 5 {
			t.Errorf("max_order = %v, want 5 (clamped to min_order)", got.MaxOrder)
		}
		var attrs map[string]any
		_ = json.Unmarshal(got.Attributes, &attrs)
		if attrs["stock"] != float64(15) {
			t.Errorf("attributes.stock = %v, want 15 (kontrak tidak boleh buang stock)", attrs["stock"])
		}
		var dInfo map[string]any
		_ = json.Unmarshal(got.DetailedInfo, &dInfo)
		rawTerms, _ := dInfo["shipping_terms"].(string)
		if strings.Contains(rawTerms, "<script>") {
			t.Errorf("detailed_info.shipping_terms masih mengandung script: %q", rawTerms)
		}
		links, _ := dInfo["purchase_links"].([]any)
		if len(links) != 1 {
			t.Fatalf("purchase_links len = %d, want 1 (javascript link wajib dibuang): %#v", len(links), links)
		}
	})

	t.Run("update_variants_dan_preserve_partial_update", func(t *testing.T) {
		db := newTestDB(t)
		u, st := merchantFixtures(t, db)
		app := merchantApp(db, st, u)

		createRes := call(t, app, "POST", "/products", map[string]any{
			"name":         "Baju Reptil",
			"product_type": "physical",
			"price":        40000,
			"variants": []map[string]any{
				{"variant_name": "Merah S", "sku": "BR-S", "stock_qty": 3},
			},
		})
		if createRes.Status != 201 {
			t.Fatalf("create status = %d; body=%s", createRes.Status, createRes.Raw)
		}
		var p models.Product
		db.Where("store_id = ?", st.ID).First(&p)

		// Partial update tanpa variants: varian lama harus tetap terjaga
		rPartial := call(t, app, "PUT", "/products/"+strconv.FormatUint(uint64(p.ID), 10), map[string]any{
			"price": 45000,
		})
		if rPartial.Status != 200 {
			t.Fatalf("partial put status = %d; body=%s", rPartial.Status, rPartial.Raw)
		}
		var vCount int64
		db.Model(&models.ProductVariant{}).Where("product_id = ?", p.ID).Count(&vCount)
		if vCount != 1 {
			t.Fatalf("partial update menghilangkan varian existing: count=%d", vCount)
		}

		// Update dengan field variants eksplisit: ganti ke 2 varian baru
		rVar := call(t, app, "PUT", "/products/"+strconv.FormatUint(uint64(p.ID), 10), map[string]any{
			"variants": []map[string]any{
				{"variant_name": "Biru M", "sku": "BR-M", "stock_qty": 7},
				{"variant_name": "Hijau L", "sku": "BR-L", "stock_qty": -5},
			},
		})
		if rVar.Status != 200 {
			t.Fatalf("variants put status = %d; body=%s", rVar.Status, rVar.Raw)
		}
		var vars []models.ProductVariant
		db.Where("product_id = ?", p.ID).Order("id ASC").Find(&vars)
		if len(vars) != 2 || vars[0].VariantName != "Biru M" || vars[1].StockQty != 0 {
			t.Fatalf("sinkronisasi varian tidak sesuai: %+v", vars)
		}
	})

	t.Run("anti_bait_and_switch_image_change_dan_kosongkan_galeri", func(t *testing.T) {
		db := newTestDB(t)
		if err := db.AutoMigrate(&models.AdCampaign{}); err != nil {
			t.Fatalf("automigrate AdCampaign: %v", err)
		}
		u, st := merchantFixtures(t, db)
		app := merchantApp(db, st, u)

		p := &models.Product{
			StoreID:     st.ID,
			Name:        "Terrarium Kaca",
			ProductType: "physical",
			Price:       security.MoneyFromRupiah(120000),
			Description: "Deskripsi awal",
			ImageURL:    "https://cdn.test/old.jpg",
			IsActive:    true,
		}
		mustCreate(t, db, p)
		mustCreate(t, db, &models.ProductImage{ProductID: p.ID, ImageURL: "https://cdn.test/old.jpg", IsPrimary: true})

		camp := &models.AdCampaign{
			CampaignCode:    "CMP-A9-01",
			StoreID:         st.ID,
			AdSlotID:        1,
			TargetType:      "product",
			TargetProductID: &p.ID,
			TargetID:        uint64(p.ID),
			CampaignName:    "Promo Terrarium",
			StartAt:         time.Now().UTC(),
			EndAt:           time.Now().UTC().Add(24 * time.Hour),
			Status:          "active",
		}
		mustCreate(t, db, camp)

		r := call(t, app, "PUT", "/products/"+strconv.FormatUint(uint64(p.ID), 10), map[string]any{
			"image_url":      "https://cdn.test/new.jpg",
			"description":    "",
			"gallery_images": []string{},
		})
		if r.Status != 200 {
			t.Fatalf("put status = %d; body=%s", r.Status, r.Raw)
		}

		var gotCamp models.AdCampaign
		db.First(&gotCamp, camp.ID)
		if gotCamp.Status != "in_review" {
			t.Errorf("AdCampaign status = %q, want 'in_review' saat image_url diubah", gotCamp.Status)
		}
		var gotProd models.Product
		db.First(&gotProd, p.ID)
		if gotProd.Description != "" {
			t.Errorf("description = %q, want kosong saat eksplisit dikosongkan", gotProd.Description)
		}
		var imgCount int64
		db.Model(&models.ProductImage{}).Where("product_id = ?", p.ID).Count(&imgCount)
		if imgCount != 0 {
			t.Errorf("ProductImage count = %d, want 0 saat gallery_images: []", imgCount)
		}
	})

	t.Run("show_dan_recommendations_non_numeric_404", func(t *testing.T) {
		db := newTestDB(t)
		ph := NewProductHandler(testCfg(), db)
		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		app.Get("/products/:id", ph.Show)
		app.Get("/products/:id/recommendations", ph.GetRecommendations)

		for _, ep := range []string{"/products/bukan-angka", "/products/bukan-angka/recommendations"} {
			r := call(t, app, "GET", ep, nil)
			if r.Status != 404 {
				t.Errorf("%s: status = %d, want 404", ep, r.Status)
			}
		}
	})
}

func TestProductHandler_ResubmitMediaRefAndDetailedInfoSanitization(t *testing.T) {
	// 1. sanitizeDetailedInfoMap coverage
	if got := sanitizeDetailedInfoMap(nil); got != nil {
		t.Errorf("nil raw map = %v, want nil", got)
	}
	sanitized := sanitizeDetailedInfoMap(map[string]interface{}{
		"images":              []string{"/storage/stores/1/a.webp", "javascript:alert(1)"},
		"shopee_url":          "https://shopee.co.id/item",
		"enable_wa_direct":    true,
		"native_region":       "<b>Kalimantan</b>",
		"purchase_links":      []interface{}{map[string]interface{}{"platform": "Tokopedia", "url": "https://tokopedia.com/x"}},
		"ignored_script_html": "<script>alert(1)</script>",
	})
	if imgs, ok := sanitized["images"].([]string); !ok || len(imgs) != 1 || imgs[0] != "/storage/stores/1/a.webp" {
		t.Errorf("sanitized images = %#v", sanitized["images"])
	}

	// 1b. External marketplace URL validation, automotive stripping, and attribute value sanitization
	for _, bad := range []string{"", "/admin/products", " //evil.com", "\\\\evil.com", "javascript:alert(1)", "mailto:a@b.com", "tel:+628123", "data:text/html,x", "https://"} {
		if got := sanitizeExternalMarketplaceURL(bad); got != "" {
			t.Errorf("sanitizeExternalMarketplaceURL(%q) = %q, want empty", bad, got)
		}
	}
	if got := sanitizeExternalMarketplaceURL("tokopedia.com/demo"); got != "https://tokopedia.com/demo" {
		t.Errorf("sanitizeExternalMarketplaceURL bare domain = %q, want https://tokopedia.com/demo", got)
	}
	marketSanitized := sanitizeDetailedInfoMap(map[string]interface{}{
		"shopee_url": "/admin/settings",
		"purchase_links": []interface{}{
			map[string]interface{}{"platform": "Internal", "url": "/admin/products"},
			map[string]interface{}{"platform": "Mail", "url": "mailto:test@example.com"},
			map[string]interface{}{"platform": "Valid", "url": "https://shopee.co.id/ok"},
		},
	})
	if _, exists := marketSanitized["shopee_url"]; exists {
		t.Errorf("relative shopee_url must be dropped: %#v", marketSanitized)
	}
	if links, ok := marketSanitized["purchase_links"].([]map[string]string); !ok || len(links) != 1 || links[0]["url"] != "https://shopee.co.id/ok" {
		t.Errorf("purchase_links after external filter = %#v", marketSanitized["purchase_links"])
	}
	autoDetailed := map[string]interface{}{
		"purchase_links":   []map[string]string{{"platform": "Shopee", "url": "https://shopee.co.id/ok"}},
		"shopee_url":       "https://shopee.co.id/ok",
		"tokopedia_url":    "https://tokopedia.com/ok",
		"lazada_url":       "https://lazada.co.id/ok",
		"bukalapak_url":    "https://bukalapak.com/ok",
		"custom_shop_url":  "https://example.com/ok",
		"custom_shop_name": "Toko",
		"vehicle_location": "Jakarta",
	}
	stripAutomotiveMarketplaceFields(autoDetailed)
	for _, k := range []string{"purchase_links", "shopee_url", "tokopedia_url", "lazada_url", "bukalapak_url", "custom_shop_url", "custom_shop_name"} {
		if _, exists := autoDetailed[k]; exists {
			t.Errorf("automotive marketplace key %q should be stripped", k)
		}
	}
	if autoDetailed["vehicle_location"] != "Jakarta" {
		t.Errorf("stripAutomotiveMarketplaceFields dropped unrelated key: %#v", autoDetailed)
	}
	cleanAttrs := sanitizeProductAttributeValues(map[string]interface{}{
		"warranty_info": "<script>alert(1)</script>Garansi <b>1 bulan</b>",
		"mileage_km":    float64(25000),
		"bad_nan":       math.NaN(),
		"nested":        map[string]interface{}{"x": 1},
		"flag":          true,
		"cleared":       nil,
	})
	if cleanAttrs["warranty_info"] != "alert(1)Garansi 1 bulan" {
		t.Errorf("sanitized warranty_info = %#v, want %q", cleanAttrs["warranty_info"], "alert(1)Garansi 1 bulan")
	}
	if _, exists := cleanAttrs["bad_nan"]; exists {
		t.Errorf("NaN attribute should be dropped: %#v", cleanAttrs)
	}
	if _, exists := cleanAttrs["nested"]; exists {
		t.Errorf("nested map attribute should be dropped: %#v", cleanAttrs)
	}
	if cleanAttrs["mileage_km"] != float64(25000) || cleanAttrs["flag"] != true || cleanAttrs["cleared"] != nil {
		t.Errorf("valid scalar attributes corrupted: %#v", cleanAttrs)
	}

	// 2. isMediaURLReferencedElsewhere & ResubmitForReview
	db := newTestDB(t)
	_ = db.AutoMigrate(&models.Notification{}, &models.Report{})
	user, st := merchantFixtures(t, db)
	now := time.Now().UTC()

	prodFix := models.Product{
		StoreID: st.ID, Name: "Produk Fix W10", ProductType: "physical",
		Price: security.MoneyFromRupiah(50000), ImageURL: "/storage/stores/1/shared.webp",
		ModerationStatus: "needs_fix", IsActive: false, ModeratedAt: &now,
	}
	prodNormal := models.Product{
		StoreID: st.ID, Name: "Produk Normal W10", ProductType: "physical",
		Price: security.MoneyFromRupiah(50000), ImageURL: "/storage/stores/1/shared.webp",
		ModerationStatus: "none", IsActive: true,
	}
	mustCreate(t, db, &prodFix)
	mustCreate(t, db, &prodNormal)
	mustCreate(t, db, &models.ProductImage{ProductID: prodNormal.ID, ImageURL: "/storage/stores/1/gal.webp", SortOrder: 1})
	mustCreate(t, db, &models.Report{
		ReportNumber: "RPT-RESUB-W10", TargetType: "item", StoreID: st.ID,
		ProductID: &prodFix.ID, ReasonCategory: "info", ReasonLabel: "Info Kurang", Status: "pending",
	})

	if !isMediaURLReferencedElsewhere(db, prodFix.ID, "/storage/stores/1/shared.webp") {
		t.Errorf("shared product image should report referenced elsewhere")
	}
	if !isMediaURLReferencedElsewhere(db, prodFix.ID, "/storage/stores/1/gal.webp") {
		t.Errorf("shared gallery image should report referenced elsewhere")
	}
	if isMediaURLReferencedElsewhere(db, prodFix.ID, "/storage/stores/1/unused.webp") {
		t.Errorf("unused URL should not be referenced")
	}

	ph := NewProductHandler(testCfg(), db)
	var withStore bool
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Use(func(c *fiber.Ctx) error {
		if withStore {
			c.Locals("store", st)
			c.Locals("user", user)
		}
		return c.Next()
	})
	app.Post("/products/:id/resubmit", ph.ResubmitForReview)

	// Guard: missing store -> 403
	if r := call(t, app, "POST", "/products/1/resubmit", nil); r.Status != 403 {
		t.Errorf("missing store resubmit = %d, want 403", r.Status)
	}

	withStore = true
	// Invalid/missing ID -> 404
	if r := call(t, app, "POST", "/products/abc/resubmit", nil); r.Status != 404 {
		t.Errorf("bad id resubmit = %d, want 404", r.Status)
	}
	if r := call(t, app, "POST", "/products/999999/resubmit", nil); r.Status != 404 {
		t.Errorf("missing product resubmit = %d, want 404", r.Status)
	}
	// Normal product not in needs_fix/hidden -> 400
	if r := call(t, app, "POST", "/products/"+strconv.FormatUint(uint64(prodNormal.ID), 10)+"/resubmit", nil); r.Status != 400 {
		t.Errorf("non-moderated resubmit = %d, want 400", r.Status)
	}

	// Happy ResubmitForReview -> 200, transitions status to in_review & report to re_review
	rOK := call(t, app, "POST", "/products/"+strconv.FormatUint(uint64(prodFix.ID), 10)+"/resubmit", nil)
	if rOK.Status != 200 {
		t.Fatalf("happy resubmit = %d raw=%s", rOK.Status, rOK.Raw)
	}
	var updatedP models.Product
	db.First(&updatedP, prodFix.ID)
	if updatedP.ModerationStatus != "in_review" || updatedP.ResubmitCount != 1 {
		t.Errorf("updated product = (%q, count=%d)", updatedP.ModerationStatus, updatedP.ResubmitCount)
	}
	var updatedR models.Report
	db.Where("report_number = ?", "RPT-RESUB-W10").First(&updatedR)
	if updatedR.Status != "re_review" {
		t.Errorf("associated report status = %q, want re_review", updatedR.Status)
	}
}

// PART4

func TestProductStore_StructuredAttributeSchemaRetention(t *testing.T) {
	db := newTestDB(t)
	u, st := merchantFixtures(t, db)
	app := merchantApp(db, st, u)

	t.Run("property_retains_water_source", func(t *testing.T) {
		r := call(t, app, "POST", "/products", map[string]any{
			"name":         "Rumah Cluster BSD",
			"class":        "Rumah Tinggal (Landed House)",
			"price":        850000000,
			"product_type": "property",
			"description":  "Rumah siap huni",
			"attributes": map[string]any{
				"transaction_type":  "Dijual",
				"certificate":       "SHM (Sertifikat Hak Milik)",
				"land_area":         "120",
				"building_area":     "90",
				"water_source":      "PDAM & Sumur Bor",
				"electricity":       "2200",
				"property_location": "Serpong, Tangerang Selatan",
			},
		})
		if r.Status != 201 {
			t.Fatalf("status = %d, want 201; body=%s", r.Status, r.Raw)
		}
		var p models.Product
		if err := db.Where("store_id = ? AND product_type = ?", st.ID, "property").Order("id DESC").First(&p).Error; err != nil {
			t.Fatalf("reload property: %v", err)
		}
		var attrs map[string]any
		if err := json.Unmarshal(p.Attributes, &attrs); err != nil {
			t.Fatalf("unmarshal attrs: %v", err)
		}
		if attrs["water_source"] != "PDAM & Sumur Bor" {
			t.Fatalf("water_source hilang/berubah = %#v", attrs["water_source"])
		}
	})

	t.Run("fauna_retains_structured_measurements_and_age", func(t *testing.T) {
		r := call(t, app, "POST", "/products", map[string]any{
			"name":         "Arwana Super Red",
			"class":        "Ikan Hias",
			"price":        3500000,
			"product_type": "fauna",
			"habitat":      "Air Tawar",
			"diet":         "Udang & Jangkrik",
			"description":  "Sehat lincah",
			"attributes": map[string]any{
				"habitat":       "Air Tawar",
				"diet":          "Udang & Jangkrik",
				"native_region": "Kalimantan Barat",
				"age":           "8 Bulan",
				"lifespan":      "15-20 Tahun",
				"length":        "18-20 cm",
				"weight":        "350 gram",
				"width":         "4 cm",
				"height":        "7 cm",
			},
			"detailed_info": map[string]any{
				"native_region": "Kalimantan Barat",
				"age":           "8 Bulan",
				"lifespan":      "15-20 Tahun",
				"length":        "18-20 cm",
				"weight":        "350 gram",
				"width":         "4 cm",
				"height":        "7 cm",
			},
		})
		if r.Status != 201 {
			t.Fatalf("status = %d, want 201; body=%s", r.Status, r.Raw)
		}
		var p models.Product
		if err := db.Where("store_id = ? AND product_type = ?", st.ID, "fauna").Order("id DESC").First(&p).Error; err != nil {
			t.Fatalf("reload fauna: %v", err)
		}
		var attrs, dInfo map[string]any
		_ = json.Unmarshal(p.Attributes, &attrs)
		_ = json.Unmarshal(p.DetailedInfo, &dInfo)
		for k, want := range map[string]string{
			"age": "8 Bulan", "lifespan": "15-20 Tahun",
			"length": "18-20 cm", "weight": "350 gram", "width": "4 cm", "height": "7 cm",
		} {
			if attrs[k] != want {
				t.Errorf("attributes[%s] = %#v, want %q", k, attrs[k], want)
			}
			if dInfo[k] != want {
				t.Errorf("detailed_info[%s] = %#v, want %q", k, dInfo[k], want)
			}
		}
	})

	t.Run("physical_and_plant_retain_dimensions_and_material", func(t *testing.T) {
		rPhys := call(t, app, "POST", "/products", map[string]any{
			"name":         "Meja Kayu Jati",
			"class":        "Perlengkapan Rumah",
			"price":        1200000,
			"product_type": "physical",
			"description":  "Kokoh",
			"attributes": map[string]any{
				"condition":   "Baru",
				"weight":      15000,
				"weight_unit": "kg",
				"material":    "Kayu Jati Solid",
				"length_cm":   "120",
				"width_cm":    "60",
				"height_cm":   "75",
			},
		})
		if rPhys.Status != 201 {
			t.Fatalf("physical status = %d; body=%s", rPhys.Status, rPhys.Raw)
		}
		var phys models.Product
		db.Where("store_id = ? AND product_type = ?", st.ID, "physical").Order("id DESC").First(&phys)
		var pAttrs map[string]any
		_ = json.Unmarshal(phys.Attributes, &pAttrs)
		if pAttrs["material"] != "Kayu Jati Solid" || pAttrs["weight_unit"] != "kg" || pAttrs["length_cm"] != "120" {
			t.Errorf("physical attrs lost: %#v", pAttrs)
		}

		rPlant := call(t, app, "POST", "/products", map[string]any{
			"name":         "Monstera King",
			"class":        "Tanaman Hias Daun",
			"price":        175000,
			"product_type": "plant",
			"description":  "Daun rimbun",
			"attributes": map[string]any{
				"sunlight":           "Partial Sun (Teduh Terang)",
				"watering":           "Sedang (2-3 Hari Sekali)",
				"planting_medium":    "Sekam Bakar, Humus",
				"plant_height":       "30-40 cm",
				"pot_size":           "Pot D17",
				"plant_size":         "30-40 cm • Pot D17",
				"protection_status":  "Non-Dilindungi (Aman Diperjualbelikan)",
				"delivery_condition": "Kirim Bersama Pot & Media Tanam",
			},
		})
		if rPlant.Status != 201 {
			t.Fatalf("plant status = %d; body=%s", rPlant.Status, rPlant.Raw)
		}
		var plant models.Product
		db.Where("store_id = ? AND product_type = ?", st.ID, "plant").Order("id DESC").First(&plant)
		var plAttrs map[string]any
		_ = json.Unmarshal(plant.Attributes, &plAttrs)
		if plAttrs["plant_height"] != "30-40 cm" || plAttrs["pot_size"] != "Pot D17" {
			t.Errorf("plant attrs lost: %#v", plAttrs)
		}
	})
}

func TestGetRecommendations_HierarchicalRelevanceAndSoldOutDemotion(t *testing.T) {
	db := newTestDB(t)
	_, st := merchantFixtures(t, db)
	ph := NewProductHandler(testCfg(), db)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Get("/products/:id/recommendations", ph.GetRecommendations)

	// Target item: fauna / Reptil / Terestrial / Rp 500.000
	target := &models.Product{
		StoreID:            st.ID,
		Name:               "Target Gecko",
		ProductType:        "fauna",
		Class:              "Reptil",
		Habitat:            "Terestrial",
		ConservationStatus: "available",
		Price:              security.MoneyFromRupiah(500000),
		IsActive:           true,
	}
	mustCreate(t, db, target)

	// Seed candidates across tiers + sold-out + price proximity
	soldOutTier0 := &models.Product{
		StoreID: st.ID, Name: "SoldOut Exact", ProductType: "fauna", Class: "Reptil", Habitat: "Terestrial",
		ConservationStatus: "sold_out", Price: security.MoneyFromRupiah(500000), PopularityScore: 999, IsActive: true,
	}
	tier0Far := &models.Product{
		StoreID: st.ID, Name: "Tier0 Far Price", ProductType: "fauna", Class: "Reptil", Habitat: "Terestrial",
		ConservationStatus: "available", Price: security.MoneyFromRupiah(1500000), PopularityScore: 10, IsActive: true,
	}
	tier0Close := &models.Product{
		StoreID: st.ID, Name: "Tier0 Close Price", ProductType: "fauna", Class: "Reptil", Habitat: "Terestrial",
		ConservationStatus: "available", Price: security.MoneyFromRupiah(520000), PopularityScore: 5, IsActive: true,
	}
	tier1 := &models.Product{
		StoreID: st.ID, Name: "Tier1 SameTypeClass", ProductType: "fauna", Class: "Reptil", Habitat: "Akuatik",
		ConservationStatus: "available", Price: security.MoneyFromRupiah(500000), PopularityScore: 20, IsActive: true,
	}
	tier2 := &models.Product{
		StoreID: st.ID, Name: "Tier2 SameTypeHabitat", ProductType: "fauna", Class: "Mamalia", Habitat: "Terestrial",
		ConservationStatus: "available", Price: security.MoneyFromRupiah(500000), PopularityScore: 30, IsActive: true,
	}
	tier3 := &models.Product{
		StoreID: st.ID, Name: "Tier3 SameTypeOnly", ProductType: "fauna", Class: "Aves", Habitat: "Arboreal",
		ConservationStatus: "available", Price: security.MoneyFromRupiah(500000), PopularityScore: 40, IsActive: true,
	}
	tier4 := &models.Product{
		StoreID: st.ID, Name: "Tier4 RelatedPlant", ProductType: "plant", Class: "Aroid", Habitat: "Indoor",
		ConservationStatus: "available", Price: security.MoneyFromRupiah(500000), PopularityScore: 50, IsActive: true,
	}
	tier5 := &models.Product{
		StoreID: st.ID, Name: "Tier5 UnrelatedDigital", ProductType: "digital", Class: "Ebook", Habitat: "PDF",
		ConservationStatus: "available", Price: security.MoneyFromRupiah(500000), PopularityScore: 100, IsActive: true,
	}
	for _, p := range []*models.Product{soldOutTier0, tier0Far, tier0Close, tier1, tier2, tier3, tier4, tier5} {
		mustCreate(t, db, p)
	}

	// Case 1: Top 4 must follow Tier 0 (closest price first) -> Tier 0 (farther) -> Tier 1 -> Tier 2, demoting sold_out
	res := call(t, app, "GET", "/products/"+strconv.FormatUint(uint64(target.ID), 10)+"/recommendations", nil)
	if res.Status != 200 {
		t.Fatalf("recommendations status = %d; body=%s", res.Status, res.Raw)
	}
	var payload struct {
		Success bool `json:"success"`
		Data    []struct {
			ID   uint   `json:"id"`
			Name string `json:"name"`
		} `json:"data"`
	}
	if err := json.Unmarshal([]byte(res.Raw), &payload); err != nil {
		t.Fatalf("unmarshal recommendations: %v", err)
	}
	wantOrder1 := []string{"Tier0 Close Price", "Tier0 Far Price", "Tier1 SameTypeClass", "Tier2 SameTypeHabitat"}
	if len(payload.Data) != len(wantOrder1) {
		t.Fatalf("got %d recs, want %d: %+v", len(payload.Data), len(wantOrder1), payload.Data)
	}
	for i, wantName := range wantOrder1 {
		if payload.Data[i].Name != wantName {
			t.Errorf("rec[%d] = %q, want %q (all=%+v)", i, payload.Data[i].Name, wantName, payload.Data)
		}
	}

	// Case 2: Deactivate top 4 so fallback waterfall exercises Tier 3 -> Tier 4 (related family) -> Tier 5 -> sold_out
	db.Model(&models.Product{}).Where("id IN ?", []uint{tier0Close.ID, tier0Far.ID, tier1.ID, tier2.ID}).Update("is_active", false)
	res2 := call(t, app, "GET", "/products/"+strconv.FormatUint(uint64(target.ID), 10)+"/recommendations", nil)
	if res2.Status != 200 {
		t.Fatalf("recommendations fallback status = %d; body=%s", res2.Status, res2.Raw)
	}
	var payload2 struct {
		Data []struct {
			Name string `json:"name"`
		} `json:"data"`
	}
	if err := json.Unmarshal([]byte(res2.Raw), &payload2); err != nil {
		t.Fatalf("unmarshal recommendations fallback: %v", err)
	}
	wantOrder2 := []string{"Tier3 SameTypeOnly", "Tier4 RelatedPlant", "Tier5 UnrelatedDigital", "SoldOut Exact"}
	if len(payload2.Data) != len(wantOrder2) {
		t.Fatalf("fallback got %d recs, want %d: %+v", len(payload2.Data), len(wantOrder2), payload2.Data)
	}
	for i, wantName := range wantOrder2 {
		if payload2.Data[i].Name != wantName {
			t.Errorf("fallback rec[%d] = %q, want %q (all=%+v)", i, payload2.Data[i].Name, wantName, payload2.Data)
		}
	}
}

func TestProductHandler_AutomotiveAndAttributeHardening(t *testing.T) {
	db := newTestDB(t)
	hUser, hStore := merchantFixtures(t, db)
	hApp := merchantApp(db, hStore, hUser)

	// 1. Create automotive item with marketplace links + HTML in attribute
	autoResp := call(t, hApp, "POST", "/products", map[string]any{
		"name":         "Honda Civic Turbo",
		"product_type": "automotive",
		"price":        420000000,
		"attributes": map[string]any{
			"vehicle_type":  "Mobil",
			"warranty_info": "<img src=x onerror=alert(1)>Garansi Mesin",
		},
		"detailed_info": map[string]any{
			"purchase_links":   []map[string]string{{"platform": "Shopee", "url": "https://shopee.co.id/car"}},
			"shopee_url":       "https://shopee.co.id/car",
			"vehicle_location": "Bandung",
		},
	})
	if autoResp.Status != fiber.StatusCreated && autoResp.Status != fiber.StatusOK {
		t.Fatalf("create automotive status = %d body=%s", autoResp.Status, autoResp.Raw)
	}
	var autoCreated models.Product
	if err := db.Where("name = ?", "Honda Civic Turbo").First(&autoCreated).Error; err != nil {
		t.Fatalf("automotive product not persisted: %v", err)
	}
	var autoD map[string]any
	_ = json.Unmarshal(autoCreated.DetailedInfo, &autoD)
	if _, exists := autoD["purchase_links"]; exists {
		t.Errorf("automotive create must strip purchase_links: %#v", autoD)
	}
	if _, exists := autoD["shopee_url"]; exists {
		t.Errorf("automotive create must strip shopee_url: %#v", autoD)
	}
	if autoD["vehicle_location"] != "Bandung" {
		t.Errorf("automotive vehicle_location lost: %#v", autoD)
	}
	var autoA map[string]any
	_ = json.Unmarshal(autoCreated.Attributes, &autoA)
	if autoA["warranty_info"] != "Garansi Mesin" {
		t.Errorf("automotive warranty_info not sanitized: %#v", autoA["warranty_info"])
	}

	// 2. Create physical item with valid + internal marketplace links, then retype to automotive without detailed_info
	physResp := call(t, hApp, "POST", "/products", map[string]any{
		"name":         "Barang Retype ke Otomotif",
		"product_type": "physical",
		"price":        150000,
		"detailed_info": map[string]any{
			"purchase_links": []map[string]string{
				{"platform": "Internal", "url": "/admin/settings"},
				{"platform": "Tokopedia", "url": "https://tokopedia.com/item-ok"},
			},
			"tokopedia_url": "https://tokopedia.com/item-ok",
		},
	})
	if physResp.Status != fiber.StatusCreated && physResp.Status != fiber.StatusOK {
		t.Fatalf("create physical status = %d body=%s", physResp.Status, physResp.Raw)
	}
	var physCreated models.Product
	if err := db.Where("name = ?", "Barang Retype ke Otomotif").First(&physCreated).Error; err != nil {
		t.Fatalf("physical product not persisted: %v", err)
	}
	var physD map[string]any
	_ = json.Unmarshal(physCreated.DetailedInfo, &physD)
	if links, ok := physD["purchase_links"].([]any); !ok || len(links) != 1 {
		t.Fatalf("physical create should keep only external link, got %#v", physD["purchase_links"])
	}

	retypeResp := call(t, hApp, "PUT", "/products/"+strconv.FormatUint(uint64(physCreated.ID), 10), map[string]any{
		"product_type": "automotive",
	})
	if retypeResp.Status != fiber.StatusOK {
		t.Fatalf("retype physical->automotive status = %d body=%s", retypeResp.Status, retypeResp.Raw)
	}
	var retyped models.Product
	if err := db.First(&retyped, physCreated.ID).Error; err != nil {
		t.Fatalf("reload retyped product: %v", err)
	}
	var retypedD map[string]any
	_ = json.Unmarshal(retyped.DetailedInfo, &retypedD)
	if _, exists := retypedD["purchase_links"]; exists {
		t.Errorf("retype to automotive must strip existing purchase_links: %#v", retypedD)
	}
	if _, exists := retypedD["tokopedia_url"]; exists {
		t.Errorf("retype to automotive must strip existing tokopedia_url: %#v", retypedD)
	}
}
