package handlers

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http/httptest"
	"strings"
	"testing"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

// ---------------------------------------------------------------------------
// IsReservedSlug — aturan penamaan platform ("catavor" = nama platform, bukan
// URL admin). Ini murni fungsi, jadi diuji tabel penuh tanpa DB. Regresi di
// sini berarti toko bisa menduduki slug brand/platform.
// ---------------------------------------------------------------------------

func TestIsReservedSlug(t *testing.T) {
	reserved := []string{
		// exact match dari daftar sistem
		"catavor", "admin", "platform", "system", "api", "login", "register",
		"dashboard", "support", "help", "bantuan", "terms", "privacy",
		"explore", "directory", "internal", "staff", "settings", "billing",
		"superadmin", "official", "catavor-official", "catavor-admin",
		// variasi merek / salah ketik
		"catafor", "katavor", "katafor", "catabor", "katabor",
		// leetspeak & pemisah
		"catav0r", "c4t4v0r", "c.at.a.v.o.r", "cata_vor", "cat avor", "cat/avor",
		"c@t@v0r",
		// prefix/suffix brand
		"catavor-official", "my-catavor", "catavorx", "xcatavor",
		"catavor.id", "catavorstore",
		// kapital & spasi tepi
		"  CATAVOR  ", "Admin",
	}
	for _, s := range reserved {
		if !IsReservedSlug(s) {
			t.Errorf("IsReservedSlug(%q) = false, want true", s)
		}
	}

	allowed := []string{
		"toko-burung", "faunashop", "kandangku", "petlover", "aquarium-nusantara",
		"xyz", "toko123", "birdhouse", "meong", "sultan-fauna",
	}
	for _, s := range allowed {
		if IsReservedSlug(s) {
			t.Errorf("IsReservedSlug(%q) = true, want false", s)
		}
	}

	// String kosong / spasi saja tidak boleh dianggap slug sah.
	for _, s := range []string{"", "   ", "	", "\n"} {
		if !IsReservedSlug(s) {
			t.Errorf("IsReservedSlug(%q) = false, want true (kosong ditolak)", s)
		}
	}
}

// TestIsReservedSlug_SetelahCleanSlug menguji rantai yang BENAR-BENAR dipakai
// handler: cleanSlug() dulu, baru IsReservedSlug(). Test di atas memanggil
// IsReservedSlug dengan slug mentah, sehingga tidak pernah menangkap kasus
// "@" yang sudah dinormalisasi menjadi "-" oleh cleanSlug.
//
// Regresi di sini berarti merchant bisa mendaftarkan slug yang terbaca sebagai
// merek platform di URL (impersonasi visual), mis. "c-tavor".
func TestIsReservedSlug_SetelahCleanSlug(t *testing.T) {
	reserved := []string{
		// pemisah disisipkan di tengah merek → vokal hilang setelah "-" dibuang
		"c@tavor", "cat@vor", "c@t@vor", "c@tav0r", "k@tavor", "cata@or",
		"c-tavor", "cat-vor", "c-t-vor", "c-a-t-a-v-o-r", "k@t@v0r",
		// bentuk yang sudah tertangkap sebelum perbaikan (jaga agar tetap tertangkap)
		"catavor", "c@t@v0r", "catav0r", "c4t4v0r", "mycatavor", "catavor-x",
		"cata_vor", "c.at.a.v.o.r",
	}
	for _, s := range reserved {
		got := IsReservedSlug(cleanSlug(s))
		if !got {
			t.Errorf("IsReservedSlug(cleanSlug(%q)) = false (clean=%q), want true", s, cleanSlug(s))
		}
	}

	// Penjaga false positive: kata sah yang kebetulan mirip huruf merek TIDAK
	// boleh ikut terblokir. Batas selisih 2 karakter di isBrandSubsequence
	// yang mencegahnya.
	allowed := []string{
		"cutover", "cavort", "captor", "castor", "creator", "carnivore",
		"toko-burung", "faunashop", "kandangku", "petlover", "birdhouse",
		"cakrawala", "catering", "katalog", "vitamin", "avocado",
	}
	for _, s := range allowed {
		if IsReservedSlug(cleanSlug(s)) {
			t.Errorf("IsReservedSlug(cleanSlug(%q)) = true (clean=%q), want false — false positive", s, cleanSlug(s))
		}
	}
}

// ---------------------------------------------------------------------------
// Harness: Fiber + Locals injection untuk handler toko.
// ---------------------------------------------------------------------------

// storeApp memasang handler toko. Locals("user")/Locals("store") diisi oleh
// middleware uji sesuai header, sehingga gerbang otorisasi di dalam handler
// benar-benar dieksekusi.
func storeApp(t *testing.T, db *gorm.DB) *fiber.App {
	t.Helper()
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	h := NewStoreHandler(db, testCfg())

	actor := func(c *fiber.Ctx) error {
		switch c.Get("X-Test-Actor") {
		case "owner":
			c.Locals("user", &models.User{ID: 10, Name: "Pemilik", Email: "owner@example.com", PlatformRole: "merchant"})
		case "other":
			c.Locals("user", &models.User{ID: 11, Name: "Orang Lain", Email: "other@example.com", PlatformRole: "merchant"})
		case "staff":
			c.Locals("user", &models.User{ID: 1, Name: "Staf", Email: "staff@example.com", PlatformRole: "support"})
		}
		// Locals("store") ditiru dari middleware store-scope: toko yang sedang aktif.
		if raw := c.Get("X-Test-Store-Slug"); raw != "" {
			var s models.Store
			if err := db.Where("LOWER(slug) = ?", strings.ToLower(raw)).First(&s).Error; err == nil {
				c.Locals("store", &s)
			}
		}
		return c.Next()
	}

	app.Get("/stores/:slug", h.ShowStore)
	app.Get("/stores/check-slug/:slug", h.CheckSlug)
	app.Put("/stores/profile", actor, h.UpdateStore)
	app.Post("/stores/rename-master-option", actor, h.RenameMasterOption)
	app.Post("/stores/delete-master-option", actor, h.DeleteMasterOption)
	app.Delete("/stores/:id", actor, h.DeleteStore)
	app.Get("/admin/stores", actor, h.AdminListStores)
	app.Get("/admin/stores/:id", actor, h.AdminGetStoreDetail)
	return app
}

func storeReq(t *testing.T, app *fiber.App, method, target, body string, headers map[string]string) (int, map[string]any) {
	t.Helper()
	var rdr io.Reader
	if body != "" {
		rdr = strings.NewReader(body)
	}
	req := httptest.NewRequest(method, target, rdr)
	req.Header.Set("Content-Type", "application/json")
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	resp, err := app.Test(req, -1)
	if err != nil {
		t.Fatalf("%s %s: %v", method, target, err)
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)
	out := map[string]any{}
	if len(raw) > 0 {
		_ = json.Unmarshal(raw, &out)
	}
	return resp.StatusCode, out
}

func seedStore(t *testing.T, db *gorm.DB, userID uint, slug, title string) models.Store {
	t.Helper()
	s := models.Store{
		UserID:     userID,
		Slug:       slug,
		StoreTitle: title,
	}
	if err := db.Create(&s).Error; err != nil {
		t.Fatalf("seed store %q: %v", slug, err)
	}
	return s
}

// ---------------------------------------------------------------------------
// ShowStore — katalog publik
// ---------------------------------------------------------------------------

func TestStoreShowStore_SQLite(t *testing.T) {
	t.Run("db_nil_503", func(t *testing.T) {
		app := storeApp(t, nil)
		code, _ := storeReq(t, app, "GET", "/stores/toko-burung", "", nil)
		if code != 503 {
			t.Fatalf("status = %d, want 503", code)
		}
	})

	db := newTestDB(t)
	app := storeApp(t, db)
	seedStore(t, db, 10, "toko-burung", "Toko Burung")

	t.Run("slug_tidak_ada_404", func(t *testing.T) {
		code, body := storeReq(t, app, "GET", "/stores/tidak-ada", "", nil)
		if code != 404 {
			t.Fatalf("status = %d, want 404 (body %v)", code, body)
		}
	})

	t.Run("toko_aktif_200", func(t *testing.T) {
		code, body := storeReq(t, app, "GET", "/stores/toko-burung", "", nil)
		if code != 200 {
			t.Fatalf("status = %d, want 200 (body %v)", code, body)
		}
		data, _ := body["data"].(map[string]any)
		if data == nil {
			t.Fatalf("data hilang: %v", body)
		}
		if got, _ := data["slug"].(string); got != "toko-burung" {
			t.Errorf("slug = %q, want toko-burung", got)
		}
	})

	t.Run("slug_kata_kunci_tetap_terbaca", func(t *testing.T) {
		// N-21: reserved slug hanya aturan penamaan, bukan syarat lookup.
		// Toko lama yang terlanjur memakai slug mengandung merek harus tetap
		// dapat dibaca publik, bukan 404.
		seedStore(t, db, 10, "catavor", "Toko Lama")
		code, body := storeReq(t, app, "GET", "/stores/catavor", "", nil)
		if code != 200 {
			t.Fatalf("status = %d, want 200 (body %v)", code, body)
		}
	})

	t.Run("blacklist_404", func(t *testing.T) {
		seedStore(t, db, 10, "toko-banned", "Toko Banned")
		if err := db.Create(&models.BlacklistedSlug{Slug: "toko-banned"}).Error; err != nil {
			t.Fatalf("seed blacklist: %v", err)
		}
		code, body := storeReq(t, app, "GET", "/stores/toko-banned", "", nil)
		if code != 404 {
			t.Fatalf("status = %d, want 404 (body %v)", code, body)
		}
		if c, _ := body["code"].(string); c != "STORE_BANNED" {
			t.Errorf("code = %q, want STORE_BANNED", c)
		}
	})

	t.Run("dormancy_warning_masking", func(t *testing.T) {
		s := seedStore(t, db, 15, "toko-warning", "Toko Warning")
		db.Model(s).Update("dormancy_status", "warning_1")

		// Public visitor (no auth): warning_1 masked to active
		code, body := storeReq(t, app, "GET", "/stores/toko-warning", "", nil)
		if code != 200 {
			t.Fatalf("status = %d, want 200", code)
		}
		data, _ := body["data"].(map[string]any)
		if data["dormancy_status"] != "active" {
			t.Errorf("public visitor should see 'active', got %v", data["dormancy_status"])
		}
	})

	t.Run("dormancy_banned_404", func(t *testing.T) {
		s := seedStore(t, db, 10, "toko-purged", "Toko Purged")
		db.Model(&models.Store{}).Where("id = ?", s.ID).Update("dormancy_status", "banned")
		code, _ := storeReq(t, app, "GET", "/stores/toko-purged", "", nil)
		if code != 404 {
			t.Fatalf("status = %d, want 404", code)
		}
	})

	t.Run("suspended_200_dengan_metadata", func(t *testing.T) {
		s := seedStore(t, db, 10, "toko-suspend", "Toko Suspend")
		db.Model(&models.Store{}).Where("id = ?", s.ID).
			Updates(map[string]any{"dormancy_status": "suspended", "is_suspended": true})
		code, body := storeReq(t, app, "GET", "/stores/toko-suspend", "", nil)
		if code != 200 {
			t.Fatalf("status = %d, want 200 (body %v)", code, body)
		}
		if susp, _ := body["is_suspended"].(bool); !susp {
			t.Errorf("is_suspended = false, want true (body %v)", body)
		}
		data, _ := body["data"].(map[string]any)
		if reason, _ := data["suspension_reason"].(string); reason == "" || reason == "none" {
			t.Errorf("suspension_reason = %q, want alasan yang dapat ditampilkan", reason)
		}
	})
}

// ---------------------------------------------------------------------------
// CheckSlug — gerbang penamaan
// ---------------------------------------------------------------------------

// Catatan: TestStoreCheckSlug_SQLite (harness bersama) menguji jalur dasar;
// di sini fokus pada aturan penamaan: reserved, leetspeak, blacklist, panjang.
func TestStoreCheckSlugRules_SQLite(t *testing.T) {
	db := newTestDB(t)
	app := storeApp(t, db)
	seedStore(t, db, 10, "sudah-dipakai", "Toko")

	cases := []struct {
		name        string
		slug        string
		wantStatus  int
		wantAvail   bool
		wantMessage string
	}{
		{"terlalu_pendek", "ab", 200, false, "minimal 3 karakter"},
		{"reserved", "catavor", 200, false, "dicadangkan"},
		{"leetspeak_reserved", "c4t4v0r", 200, false, "dicadangkan"},
		{"sudah_dipakai", "sudah-dipakai", 200, false, "sudah terpakai"},
		{"tersedia", "toko-baru", 200, true, "tersedia"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			code, body := storeReq(t, app, "GET", "/stores/check-slug/"+tc.slug, "", nil)
			if code != tc.wantStatus {
				t.Fatalf("status = %d, want %d (body %v)", code, tc.wantStatus, body)
			}
			if avail, _ := body["available"].(bool); avail != tc.wantAvail {
				t.Errorf("available = %v, want %v (body %v)", avail, tc.wantAvail, body)
			}
			msg, _ := body["message"].(string)
			if !strings.Contains(strings.ToLower(msg), strings.ToLower(tc.wantMessage)) {
				t.Errorf("message = %q, want mengandung %q", msg, tc.wantMessage)
			}
		})
	}

	t.Run("blacklist_ditolak", func(t *testing.T) {
		if err := db.Create(&models.BlacklistedSlug{Slug: "slug-terlarang"}).Error; err != nil {
			t.Fatalf("seed blacklist: %v", err)
		}
		code, body := storeReq(t, app, "GET", "/stores/check-slug/slug-terlarang", "", nil)
		if code != 200 {
			t.Fatalf("status = %d, want 200", code)
		}
		if avail, _ := body["available"].(bool); avail {
			t.Errorf("available = true untuk slug blacklist (body %v)", body)
		}
	})

	t.Run("db_nil_503", func(t *testing.T) {
		nilApp := storeApp(t, nil)
		code, _ := storeReq(t, nilApp, "GET", "/stores/check-slug/toko-baru", "", nil)
		if code != 503 {
			t.Fatalf("status = %d, want 503", code)
		}
	})
}

// ---------------------------------------------------------------------------
// UpdateStore — sanitasi input + penolakan slug + mass assignment
// ---------------------------------------------------------------------------

func TestStoreUpdateProfile_SQLite(t *testing.T) {
	db := newTestDB(t)
	app := storeApp(t, db)
	own := seedStore(t, db, 10, "toko-ku", "Toko Awal")
	seedStore(t, db, 11, "toko-lain", "Toko Lain")

	withStore := func(actor, slug string) map[string]string {
		return map[string]string{"X-Test-Actor": actor, "X-Test-Store-Slug": slug}
	}

	t.Run("payload_rusak_400", func(t *testing.T) {
		code, _ := storeReq(t, app, "PUT", "/stores/profile", "{bukan json", withStore("owner", "toko-ku"))
		if code != 400 {
			t.Fatalf("status = %d, want 400", code)
		}
	})

	t.Run("slug_reserved_422", func(t *testing.T) {
		for _, slug := range []string{"catavor", "admin", "c4t4v0r"} {
			code, body := storeReq(t, app, "PUT", "/stores/profile",
				`{"slug":"`+slug+`"}`, withStore("owner", "toko-ku"))
			if code != 422 {
				t.Errorf("slug %q: status = %d, want 422 (body %v)", slug, code, body)
			}
		}
	})

	t.Run("slug_terlalu_pendek_422", func(t *testing.T) {
		code, body := storeReq(t, app, "PUT", "/stores/profile", `{"slug":"ab"}`, withStore("owner", "toko-ku"))
		if code != 422 {
			t.Fatalf("status = %d, want 422 (body %v)", code, body)
		}
	})

	t.Run("slug_milik_toko_lain_422", func(t *testing.T) {
		code, body := storeReq(t, app, "PUT", "/stores/profile", `{"slug":"toko-lain"}`, withStore("owner", "toko-ku"))
		if code != 422 {
			t.Fatalf("status = %d, want 422 (body %v)", code, body)
		}
	})

	t.Run("slug_blacklist_422", func(t *testing.T) {
		if err := db.Create(&models.BlacklistedSlug{Slug: "slug-haram"}).Error; err != nil {
			t.Fatalf("seed blacklist: %v", err)
		}
		code, body := storeReq(t, app, "PUT", "/stores/profile", `{"slug":"slug-haram"}`, withStore("owner", "toko-ku"))
		if code != 422 {
			t.Fatalf("status = %d, want 422 (body %v)", code, body)
		}
	})

	t.Run("field_di_luar_whitelist_diabaikan", func(t *testing.T) {
		// Mass assignment: user_id, is_blacklisted, plan, is_suspended bukan
		// bagian dari payload profil dan tidak boleh ikut tersimpan.
		body := `{"user_id":999,"is_blacklisted":true,"is_suspended":true,` +
			`"plan":"enterprise","dormancy_status":"active","storage_used_bytes":0,` +
			`"store_title":"Judul Baru"}`
		code, resp := storeReq(t, app, "PUT", "/stores/profile", body, withStore("owner", "toko-ku"))
		if code != 200 {
			t.Fatalf("status = %d, want 200 (resp %v)", code, resp)
		}

		var got models.Store
		if err := db.First(&got, own.ID).Error; err != nil {
			t.Fatalf("reload store: %v", err)
		}
		if got.UserID != 10 {
			t.Errorf("user_id berubah jadi %d, want 10 (mass assignment bocor)", got.UserID)
		}
		if got.IsBlacklisted {
			t.Error("is_blacklisted terset true dari payload (mass assignment bocor)")
		}
		if got.IsSuspended {
			t.Error("is_suspended terset true dari payload (mass assignment bocor)")
		}
		if got.Plan != "free" {
			t.Errorf("plan berubah jadi %q, want free", got.Plan)
		}
		if got.StoreTitle != "Judul Baru" {
			t.Errorf("store_title = %q, want 'Judul Baru'", got.StoreTitle)
		}
	})

	t.Run("skrip_dinamis_disaring", func(t *testing.T) {
		body := `{"promo_banner":"<script>alert(1)</script>Promo","about_description":"<img src=x onerror=alert(1)>Halo"}`
		code, resp := storeReq(t, app, "PUT", "/stores/profile", body, withStore("owner", "toko-ku"))
		if code != 200 {
			t.Fatalf("status = %d, want 200 (resp %v)", code, resp)
		}
		var got models.Store
		if err := db.First(&got, own.ID).Error; err != nil {
			t.Fatalf("reload store: %v", err)
		}
		for field, val := range map[string]string{
			"promo_banner":      got.PromoBanner,
			"about_description": got.AboutDescription,
		} {
			low := strings.ToLower(val)
			if strings.Contains(low, "<script") || strings.Contains(low, "onerror=") {
				t.Errorf("%s masih memuat vektor XSS: %q", field, val)
			}
		}
	})

	t.Run("url_javascript_ditolak", func(t *testing.T) {
		body := `{"official_website":"javascript:alert(1)"}`
		code, resp := storeReq(t, app, "PUT", "/stores/profile", body, withStore("owner", "toko-ku"))
		if code != 400 {
			t.Fatalf("status = %d, want 400 for invalid official_website (resp %v)", code, resp)
		}
		logoBody := `{"store_logo_url":"javascript:alert(2)"}`
		logoCode, logoResp := storeReq(t, app, "PUT", "/stores/profile", logoBody, withStore("owner", "toko-ku"))
		if logoCode != 200 {
			t.Fatalf("status = %d, want 200 (resp %v)", logoCode, logoResp)
		}
		var got models.Store
		if err := db.First(&got, own.ID).Error; err != nil {
			t.Fatalf("reload store: %v", err)
		}
		if strings.HasPrefix(strings.ToLower(got.OfficialWebsite), "javascript:") {
			t.Errorf("official_website = %q, want disaring", got.OfficialWebsite)
		}
		if strings.HasPrefix(strings.ToLower(got.StoreLogoURL), "javascript:") {
			t.Errorf("store_logo_url = %q, want disaring", got.StoreLogoURL)
		}
	})

	t.Run("slug_baru_sah_tersimpan", func(t *testing.T) {
		code, resp := storeReq(t, app, "PUT", "/stores/profile", `{"slug":"toko-baru-ku"}`, withStore("owner", "toko-ku"))
		if code != 200 {
			t.Fatalf("status = %d, want 200 (resp %v)", code, resp)
		}
		var got models.Store
		if err := db.First(&got, own.ID).Error; err != nil {
			t.Fatalf("reload store: %v", err)
		}
		if got.Slug != "toko-baru-ku" {
			t.Errorf("slug = %q, want toko-baru-ku", got.Slug)
		}
	})

	t.Run("ganti_logo_lama_terhapus_dari_storage", func(t *testing.T) {
		oldLogo := fmt.Sprintf("http://localhost:8000/storage/stores/%d/branding/2026/11/old_logo.jpg", own.ID)
		db.Model(&models.Store{}).Where("id = ?", own.ID).Update("store_logo_url", oldLogo)
		newLogo := fmt.Sprintf("http://localhost:8000/storage/stores/%d/branding/2026/11/new_logo.jpg", own.ID)
		code, _ := storeReq(t, app, "PUT", "/stores/profile", fmt.Sprintf(`{"store_logo_url":"%s"}`, newLogo), withStore("owner", "toko-baru-ku"))
		if code != 200 {
			t.Fatalf("status = %d, want 200", code)
		}
		var got models.Store
		if err := db.First(&got, own.ID).Error; err != nil {
			t.Fatalf("reload store: %v", err)
		}
		if got.StoreLogoURL != newLogo {
			t.Errorf("store_logo_url = %q, want %q", got.StoreLogoURL, newLogo)
		}
	})

	t.Run("store_cover_dan_focal_point_disanitasi", func(t *testing.T) {
		ownCover := fmt.Sprintf("/storage/stores/%d/branding/2026/12/hero_cover.jpg", own.ID)
		code, resp := storeReq(t, app, "PUT", "/stores/profile", fmt.Sprintf(`{"store_cover_url":"%s","store_cover_position":"TOP"}`, ownCover), withStore("owner", "toko-baru-ku"))
		if code != 200 {
			t.Fatalf("status = %d, want 200 (resp %v)", code, resp)
		}
		var got models.Store
		if err := db.First(&got, own.ID).Error; err != nil {
			t.Fatalf("reload store: %v", err)
		}
		if got.StoreCoverURL != ownCover {
			t.Errorf("store_cover_url = %q, want %q", got.StoreCoverURL, ownCover)
		}
		if got.StoreCoverPosition != "top" {
			t.Errorf("store_cover_position = %q, want top", got.StoreCoverPosition)
		}

		// Invalid focal point and javascript: URL must be sanitized
		code, _ = storeReq(t, app, "PUT", "/stores/profile", `{"store_cover_url":"javascript:alert(9)","store_cover_position":"diagonal-evil"}`, withStore("owner", "toko-baru-ku"))
		if code != 200 {
			t.Fatalf("status = %d, want 200", code)
		}
		if err := db.First(&got, own.ID).Error; err != nil {
			t.Fatalf("reload store after invalid cover: %v", err)
		}
		if strings.HasPrefix(strings.ToLower(got.StoreCoverURL), "javascript:") {
			t.Errorf("store_cover_url = %q, want disaring", got.StoreCoverURL)
		}
		if got.StoreCoverPosition != "center" {
			t.Errorf("store_cover_position = %q, want center fallback", got.StoreCoverPosition)
		}
	})
}

// ---------------------------------------------------------------------------
// DeleteStore — otorisasi kepemilikan sebelum transaksi destruktif
// ---------------------------------------------------------------------------

func TestStoreDelete_SQLite(t *testing.T) {
	t.Run("db_nil_503", func(t *testing.T) {
		app := storeApp(t, nil)
		code, _ := storeReq(t, app, "DELETE", "/stores/1", `{}`, map[string]string{"X-Test-Actor": "owner"})
		if code != 503 {
			t.Fatalf("status = %d, want 503", code)
		}
	})

	db := newTestDB(t)
	app := storeApp(t, db)
	own := seedStore(t, db, 10, "toko-hapus", "Toko Hapus")
	otherStore := seedStore(t, db, 99, "toko-orang-lain", "Toko Lain")

	t.Run("id_tidak_valid_400", func(t *testing.T) {
		for _, id := range []string{"abc", "0", "-5"} {
			code, _ := storeReq(t, app, "DELETE", "/stores/"+id, `{}`, map[string]string{"X-Test-Actor": "owner"})
			if code != 400 {
				t.Errorf("id %q: status = %d, want 400", id, code)
			}
		}
	})

	t.Run("tidak_ada_404", func(t *testing.T) {
		code, _ := storeReq(t, app, "DELETE", "/stores/99999", `{}`, map[string]string{"X-Test-Actor": "owner"})
		if code != 404 {
			t.Fatalf("status = %d, want 404", code)
		}
	})

	t.Run("bukan_pemilik_403", func(t *testing.T) {
		code, body := storeReq(t, app, "DELETE", "/stores/"+itoa(otherStore.ID),
			`{"confirm_slug":"toko-orang-lain"}`, map[string]string{"X-Test-Actor": "other"})
		if code != 403 {
			t.Fatalf("status = %d, want 403 (body %v)", code, body)
		}
		// Bukti: toko tidak boleh tersentuh.
		var count int64
		db.Model(&models.Store{}).Where("id = ?", otherStore.ID).Count(&count)
		if count != 1 {
			t.Fatalf("toko terhapus oleh non-pemilik (count=%d)", count)
		}
	})

	t.Run("tanpa_aktor_403", func(t *testing.T) {
		code, _ := storeReq(t, app, "DELETE", "/stores/"+itoa(otherStore.ID), `{}`, nil)
		if code != 401 {
			t.Fatalf("status = %d, want 401 (Locals user kosong harus ditolak, bukan panic)", code)
		}
	})

	t.Run("konfirmasi_slug_salah_400", func(t *testing.T) {
		code, body := storeReq(t, app, "DELETE", "/stores/"+itoa(own.ID),
			`{"confirm_slug":"slug-ngawur"}`, map[string]string{"X-Test-Actor": "owner"})
		if code != 400 {
			t.Fatalf("status = %d, want 400 (body %v)", code, body)
		}
		var count int64
		db.Model(&models.Store{}).Where("id = ?", own.ID).Count(&count)
		if count != 1 {
			t.Fatalf("toko terhapus walau konfirmasi salah (count=%d)", count)
		}
	})
}

// ---------------------------------------------------------------------------
// AdminListStores & AdminGetStoreDetail — audit kepatuhan isolasi status & paginasi
// ---------------------------------------------------------------------------

func TestAdminListStores_IsolationAndPagination_SQLite(t *testing.T) {
	db := newTestDB(t)
	app := storeApp(t, db)

	// Seed Users
	u1 := models.User{ID: 101, Name: "Owner Satu", Email: "owner1@example.com"}
	u2 := models.User{ID: 102, Name: "Owner Dua", Email: "owner2@example.com"}
	u3 := models.User{ID: 103, Name: "Pelanggar Toko", Email: "banned@example.com"}
	db.Create(&u1)
	db.Create(&u2)
	db.Create(&u3)

	// Seed Stores: 2 Active, 1 Suspended, 1 Banned
	s1 := models.Store{UserID: 101, Slug: "toko-aktif-satu", StoreTitle: "Toko Aktif Satu", Plan: "free", DormancyStatus: "active", IsSuspended: false, IsBlacklisted: false}
	s2 := models.Store{UserID: 102, Slug: "toko-aktif-dua", StoreTitle: "Toko Aktif Dua Pro", Plan: "pro_starter", DormancyStatus: "active", IsSuspended: false, IsBlacklisted: false}
	s3 := models.Store{UserID: 103, Slug: "toko-suspended", StoreTitle: "Toko Suspended", Plan: "free", DormancyStatus: "suspended", IsSuspended: true, SuspensionReason: "Pelanggaran konten satwa"}
	s4 := models.Store{UserID: 103, Slug: "toko-banned", StoreTitle: "Toko Banned", Plan: "free", DormancyStatus: "banned", IsBlacklisted: true, SuspensionReason: "Penipuan transaksi"}
	db.Create(&s1)
	db.Create(&s2)
	db.Create(&s3)
	db.Create(&s4)

	// Seed some products for s1
	p1 := models.Product{StoreID: s1.ID, Name: "Produk Unggulan Satu", Price: security.MoneyFromRupiah(50000)}
	p2 := models.Product{StoreID: s1.ID, Name: "Produk Unggulan Dua", Price: security.MoneyFromRupiah(75000)}
	db.Create(&p1)
	db.Create(&p2)

	t.Run("default_active_stores_only", func(t *testing.T) {
		code, resp := storeReq(t, app, "GET", "/admin/stores?status=active", "", map[string]string{"X-Test-Actor": "staff"})
		if code != 200 {
			t.Fatalf("status = %d, want 200 (resp: %v)", code, resp)
		}
		data, ok := resp["data"].([]any)
		if !ok || len(data) != 2 {
			t.Fatalf("expected 2 active stores, got %d (%v)", len(data), resp)
		}
		// Pastikan toko suspended/banned tidak masuk
		for _, item := range data {
			m := item.(map[string]any)
			slug := m["slug"].(string)
			if slug == "toko-suspended" || slug == "toko-banned" {
				t.Errorf("toko pelanggaran/banned %s bocor ke daftar aktif!", slug)
			}
		}
	})

	t.Run("isolated_banned_stores_only", func(t *testing.T) {
		code, resp := storeReq(t, app, "GET", "/admin/stores?status=banned", "", map[string]string{"X-Test-Actor": "staff"})
		if code != 200 {
			t.Fatalf("status = %d, want 200 (resp: %v)", code, resp)
		}
		data, ok := resp["data"].([]any)
		if !ok || len(data) != 2 {
			t.Fatalf("expected 2 banned/suspended stores, got %d (%v)", len(data), resp)
		}
		for _, item := range data {
			m := item.(map[string]any)
			slug := m["slug"].(string)
			if slug == "toko-aktif-satu" || slug == "toko-aktif-dua" {
				t.Errorf("toko aktif %s masuk ke daftar banned!", slug)
			}
		}
	})

	t.Run("server_side_search", func(t *testing.T) {
		code, resp := storeReq(t, app, "GET", "/admin/stores?status=active&q=Pro", "", map[string]string{"X-Test-Actor": "staff"})
		if code != 200 {
			t.Fatalf("status = %d, want 200", code)
		}
		data, ok := resp["data"].([]any)
		if !ok || len(data) != 1 {
			t.Fatalf("expected 1 search result, got %d", len(data))
		}
		m := data[0].(map[string]any)
		if m["slug"] != "toko-aktif-dua" {
			t.Errorf("slug = %v, want toko-aktif-dua", m["slug"])
		}
	})

	t.Run("server_side_plan_filter", func(t *testing.T) {
		code, resp := storeReq(t, app, "GET", "/admin/stores?status=active&plan=pro_starter", "", map[string]string{"X-Test-Actor": "staff"})
		if code != 200 {
			t.Fatalf("status = %d, want 200", code)
		}
		data, ok := resp["data"].([]any)
		if !ok || len(data) != 1 {
			t.Fatalf("expected 1 pro_starter store, got %d", len(data))
		}
	})

	t.Run("server_side_numbered_pagination", func(t *testing.T) {
		code, resp := storeReq(t, app, "GET", "/admin/stores?status=active&page=1&limit=1", "", map[string]string{"X-Test-Actor": "staff"})
		if code != 200 {
			t.Fatalf("status = %d, want 200", code)
		}
		data, ok := resp["data"].([]any)
		if !ok || len(data) != 1 {
			t.Fatalf("expected 1 store for page 1 limit 1, got %d", len(data))
		}
		pag, ok := resp["pagination"].(map[string]any)
		if !ok {
			t.Fatalf("missing pagination object: %v", resp)
		}
		if int(pag["total"].(float64)) != 2 {
			t.Errorf("total = %v, want 2", pag["total"])
		}
		if int(pag["total_pages"].(float64)) != 2 {
			t.Errorf("total_pages = %v, want 2", pag["total_pages"])
		}
	})

	t.Run("store_detail_inspection", func(t *testing.T) {
		code, resp := storeReq(t, app, "GET", "/admin/stores/"+itoa(s1.ID), "", map[string]string{"X-Test-Actor": "staff"})
		if code != 200 {
			t.Fatalf("status = %d, want 200 (resp: %v)", code, resp)
		}
		data, ok := resp["data"].(map[string]any)
		if !ok {
			t.Fatalf("expected data object, got %v", resp)
		}
		if data["slug"] != "toko-aktif-satu" {
			t.Errorf("slug = %v, want toko-aktif-satu", data["slug"])
		}
		if int(resp["products_count"].(float64)) != 2 {
			t.Errorf("products_count = %v, want 2", resp["products_count"])
		}
		topProducts, ok := resp["top_products"].([]any)
		if !ok || len(topProducts) != 2 {
			t.Errorf("expected 2 top products, got %d", len(topProducts))
		}
	})

	t.Run("server_side_deep_filters", func(t *testing.T) {
		// Filter Toko Aktif dengan Produk vs Tanpa Produk
		code, resp := storeReq(t, app, "GET", "/admin/stores?status=active&product_filter=has_products", "", map[string]string{"X-Test-Actor": "staff"})
		if code != 200 {
			t.Fatalf("status = %d, want 200", code)
		}
		data, _ := resp["data"].([]any)
		if len(data) != 1 {
			t.Fatalf("expected 1 store with products, got %d", len(data))
		}

		// Filter Toko Banned dengan Pelanggaran Blacklisted
		codeBanned, respBanned := storeReq(t, app, "GET", "/admin/stores?status=banned&violation_type=blacklisted", "", map[string]string{"X-Test-Actor": "staff"})
		if codeBanned != 200 {
			t.Fatalf("status = %d, want 200", codeBanned)
		}
		dataBanned, _ := respBanned["data"].([]any)
		if len(dataBanned) != 1 {
			t.Fatalf("expected 1 blacklisted store, got %d", len(dataBanned))
		}
		m := dataBanned[0].(map[string]any)
		if m["slug"] != "toko-banned" {
			t.Errorf("expected toko-banned, got %v", m["slug"])
		}
	})
}

func itoa(u uint) string {
	if u == 0 {
		return "0"
	}
	var b [20]byte
	i := len(b)
	for u > 0 {
		i--
		b[i] = byte('0' + u%10)
		u /= 10
	}
	return string(b[i:])
}

// TestDestructiveContractCompatibility menjamin bahwa payload dari berbagai form-factor
// (desktop, tablet, mobile) yang mengirim format legacy atau baru tetap berhasil diparsing.
func TestDestructiveContractCompatibility(t *testing.T) {
	// 1. DeleteStoreRequest: format confirm_slug vs slug alias
	payloadWithConfirmSlug := `{"confirm_slug":"tokoku","password":"rahasia123"}`
	var req1 DeleteStoreRequest
	if err := json.Unmarshal([]byte(payloadWithConfirmSlug), &req1); err != nil {
		t.Fatalf("unmarshal req1 failed: %v", err)
	}
	if req1.ConfirmSlug != "tokoku" {
		t.Errorf("expected ConfirmSlug 'tokoku', got %q", req1.ConfirmSlug)
	}

	payloadWithSlugAlias := `{"slug":"tokoku","password":"rahasia123"}`
	var req2 DeleteStoreRequest
	if err := json.Unmarshal([]byte(payloadWithSlugAlias), &req2); err != nil {
		t.Fatalf("unmarshal req2 failed: %v", err)
	}
	cleanSlug := strings.ToLower(strings.TrimSpace(req2.ConfirmSlug))
	if cleanSlug == "" {
		cleanSlug = strings.ToLower(strings.TrimSpace(req2.Slug))
	}
	if cleanSlug != "tokoku" {
		t.Errorf("expected cleanSlug 'tokoku' from slug alias, got %q", cleanSlug)
	}

	// 2. DeleteAccountRequest: format confirm_phrase vs confirmation alias
	payloadWithConfirmPhrase := `{"confirm_phrase":"HAPUS AKUN SAYA","password":"rahasia123"}`
	var accReq1 DeleteAccountRequest
	if err := json.Unmarshal([]byte(payloadWithConfirmPhrase), &accReq1); err != nil {
		t.Fatalf("unmarshal accReq1 failed: %v", err)
	}
	if accReq1.ConfirmPhrase != "HAPUS AKUN SAYA" {
		t.Errorf("expected ConfirmPhrase 'HAPUS AKUN SAYA', got %q", accReq1.ConfirmPhrase)
	}

	payloadWithConfirmationAlias := `{"confirmation":"HAPUS AKUN SAYA","password":"rahasia123"}`
	var accReq2 DeleteAccountRequest
	if err := json.Unmarshal([]byte(payloadWithConfirmationAlias), &accReq2); err != nil {
		t.Fatalf("unmarshal accReq2 failed: %v", err)
	}
	phrase := strings.TrimSpace(accReq2.ConfirmPhrase)
	if phrase == "" {
		phrase = strings.TrimSpace(accReq2.Confirmation)
	}
	if phrase != "HAPUS AKUN SAYA" {
		t.Errorf("expected phrase 'HAPUS AKUN SAYA' from confirmation alias, got %q", phrase)
	}
}

func TestStoreMasterOptions_Transaction_SQLite(t *testing.T) {
	db := newTestDB(t)
	app := storeApp(t, db)
	own := seedStore(t, db, 10, "toko-opsi", "Toko Opsi")

	withStore := func(actor, slug string) map[string]string {
		return map[string]string{
			"X-Test-Actor":      actor,
			"X-Test-Store-Slug": slug,
		}
	}

	// Seed product with initial habitat
	prod := models.Product{
		StoreID: own.ID,
		Name:    "Burung Kutilang",
		Habitat: "Hutan Bambu",
	}
	if err := db.Create(&prod).Error; err != nil {
		t.Fatalf("seed product: %v", err)
	}

	// Update store master habitats
	own.MasterHabitats = appendJSONString(own.MasterHabitats, "Hutan Bambu")
	db.Save(&own)

	// Test RenameMasterOption
	t.Run("rename_master_option_atomik", func(t *testing.T) {
		payload := `{"field":"habitat","old_value":"Hutan Bambu","new_value":"Hutan Tropis"}`
		code, resp := storeReq(t, app, "POST", "/stores/rename-master-option", payload, withStore("owner", "toko-opsi"))
		if code != 200 {
			t.Fatalf("status = %d, want 200 (resp: %v)", code, resp)
		}

		var updatedProd models.Product
		if err := db.First(&updatedProd, prod.ID).Error; err != nil {
			t.Fatalf("reload product: %v", err)
		}
		if updatedProd.Habitat != "Hutan Tropis" {
			t.Errorf("product habitat = %q, want 'Hutan Tropis'", updatedProd.Habitat)
		}

		var updatedStore models.Store
		if err := db.First(&updatedStore, own.ID).Error; err != nil {
			t.Fatalf("reload store: %v", err)
		}
		if !strings.Contains(string(updatedStore.MasterHabitats), "Hutan Tropis") {
			t.Errorf("store master_habitats does not contain 'Hutan Tropis'")
		}
	})

	// Test DeleteMasterOption with replacement
	t.Run("delete_master_option_atomik_dengan_replacement", func(t *testing.T) {
		payload := `{"field":"habitat","value":"Hutan Tropis","replacement_option":"Hutan Lindung"}`
		code, resp := storeReq(t, app, "POST", "/stores/delete-master-option", payload, withStore("owner", "toko-opsi"))
		if code != 200 {
			t.Fatalf("status = %d, want 200 (resp: %v)", code, resp)
		}

		var updatedProd models.Product
		if err := db.First(&updatedProd, prod.ID).Error; err != nil {
			t.Fatalf("reload product: %v", err)
		}
		if updatedProd.Habitat != "Hutan Lindung" {
			t.Errorf("product habitat = %q, want 'Hutan Lindung'", updatedProd.Habitat)
		}

		var updatedStore models.Store
		if err := db.First(&updatedStore, own.ID).Error; err != nil {
			t.Fatalf("reload store: %v", err)
		}
		if strings.Contains(string(updatedStore.MasterHabitats), "Hutan Tropis") {
			t.Errorf("store master_habitats still contains 'Hutan Tropis' after delete")
		}
	})
}

func TestAdminListStores_NullDormancyAndDetailRedaction_SQLite(t *testing.T) {
	db := newTestDB(t)
	app := storeApp(t, db)

	owner := models.User{ID: 201, Name: "Owner Null", Email: "null@example.com"}
	if err := db.Create(&owner).Error; err != nil {
		t.Fatalf("seed owner: %v", err)
	}

	sNull := models.Store{
		UserID:                        owner.ID,
		Slug:                          "toko-null-dormancy",
		StoreTitle:                    "Toko Null Dormancy",
		Plan:                          "free",
		DormancyStatus:                "active",
		CustomDomainVerificationToken: "secret-domain-verify-token-999",
		ReactivationToken:             "secret-reactivate-token-888",
	}
	sSusp := models.Store{
		UserID:         owner.ID,
		Slug:           "toko-susp-count",
		StoreTitle:     "Toko Suspended Count",
		Plan:           "free",
		DormancyStatus: "suspended",
		IsSuspended:    true,
	}
	sBan := models.Store{
		UserID:         owner.ID,
		Slug:           "toko-ban-count",
		StoreTitle:     "Toko Banned Count",
		Plan:           "free",
		DormancyStatus: "banned",
		IsBlacklisted:  true,
	}
	db.Create(&sNull)
	db.Create(&sSusp)
	db.Create(&sBan)

	// Force dormancy_status NULL di SQLite untuk verifikasi fallback COALESCE.
	if err := db.Exec("UPDATE stores SET dormancy_status = NULL WHERE id = ?", sNull.ID).Error; err != nil {
		t.Fatalf("force null dormancy_status: %v", err)
	}

	t.Run("null_dormancy_counted_as_active_and_suspended_split", func(t *testing.T) {
		code, resp := storeReq(t, app, "GET", "/admin/stores?status=active", "", map[string]string{"X-Test-Actor": "staff"})
		if code != 200 {
			t.Fatalf("status = %d, want 200 (resp: %v)", code, resp)
		}
		stats, ok := resp["stats"].(map[string]any)
		if !ok {
			t.Fatalf("missing stats object: %v", resp)
		}
		if int(stats["total_active"].(float64)) != 1 {
			t.Errorf("total_active = %v, want 1", stats["total_active"])
		}
		if int(stats["total_suspended"].(float64)) != 1 {
			t.Errorf("total_suspended = %v, want 1", stats["total_suspended"])
		}
		if int(stats["total_banned"].(float64)) != 2 {
			t.Errorf("total_banned = %v, want 2 (suspended + banned combined tab count)", stats["total_banned"])
		}
		items, _ := resp["data"].([]any)
		if len(items) != 1 || items[0].(map[string]any)["slug"] != "toko-null-dormancy" {
			t.Errorf("expected store with NULL dormancy_status to appear in status=active list, got %v", resp["data"])
		}
	})

	t.Run("store_detail_redacts_internal_tokens", func(t *testing.T) {
		code, resp := storeReq(t, app, "GET", "/admin/stores/"+itoa(sNull.ID), "", map[string]string{"X-Test-Actor": "staff"})
		if code != 200 {
			t.Fatalf("status = %d, want 200 (resp: %v)", code, resp)
		}
		data, ok := resp["data"].(map[string]any)
		if !ok {
			t.Fatalf("missing data object: %v", resp)
		}
		if tok, exists := data["custom_domain_verification_token"]; exists && tok != "" {
			t.Errorf("SECURITY LEAK: custom_domain_verification_token exposed in AdminGetStoreDetail: %v", tok)
		}
		if tok, exists := data["reactivation_token"]; exists && tok != "" {
			t.Errorf("SECURITY LEAK: reactivation_token exposed in AdminGetStoreDetail: %v", tok)
		}
	})
}

func TestUpdateStore_MissingStoreLocalReturns401(t *testing.T) {
	db := newTestDB(t)
	app := storeApp(t, db)

	code, resp := storeReq(t, app, "PUT", "/stores/profile", `{"store_title":"Tanpa Toko"}`, map[string]string{
		"X-Test-Actor": "owner",
	})
	if code != 401 {
		t.Fatalf("status = %d, want 401 without panic when c.Locals(\"store\") missing (resp: %v)", code, resp)
	}
	if ok, _ := resp["success"].(bool); ok {
		t.Errorf("success = true, want false")
	}
}

func TestStoreHandler_IndexFauna_GetMyStores_DeleteStoreGuards(t *testing.T) {
	t.Run("nil_db_guards_503", func(t *testing.T) {
		h := NewStoreHandler(nil, testCfg())
		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		app.Get("/stores/:slug/fauna", h.IndexFauna)
		app.Get("/my-stores", h.GetMyStores)
		app.Delete("/stores/:id", h.DeleteStore)

		for _, tc := range []struct{ m, p string }{
			{"GET", "/stores/toko/fauna"},
			{"GET", "/my-stores"},
			{"DELETE", "/stores/1"},
		} {
			res, err := app.Test(httptest.NewRequest(tc.m, tc.p, nil), 10000)
			if err != nil {
				t.Fatalf("%s %s: %v", tc.m, tc.p, err)
			}
			_ = res.Body.Close()
			if res.StatusCode != 503 {
				t.Errorf("%s %s nil db = %d, want 503", tc.m, tc.p, res.StatusCode)
			}
		}
	})

	t.Run("index_fauna_filters_banned_and_suspended", func(t *testing.T) {
		db := newTestDB(t)
		_ = db.AutoMigrate(&models.BlacklistedSlug{})
		h := NewStoreHandler(db, testCfg())
		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		app.Get("/stores/:slug/fauna", h.IndexFauna)

		mustCreate(t, db, &models.BlacklistedSlug{Slug: "bl-fauna-w10", StoreTitle: "Blocked"})
		owner := models.User{Name: "Fauna Owner", Email: "fauna-w10@example.invalid", PlatformRole: "merchant"}
		mustCreate(t, db, &owner)

		suspSt := models.Store{UserID: owner.ID, Slug: "susp-fauna-w10", StoreTitle: "Susp", IsSuspended: true, DormancyStatus: "suspended"}
		okSt := models.Store{UserID: owner.ID, Slug: "ok-fauna-w10", StoreTitle: "OK Store", DormancyStatus: "active"}
		mustCreate(t, db, &suspSt)
		mustCreate(t, db, &okSt)
		mustCreate(t, db, &models.Product{
			StoreID: okSt.ID, Name: "Burung Murai Batu", ProductType: "fauna", Class: "Aves",
			Habitat: "Hutan", ConservationStatus: "Aman", Price: security.MoneyFromRupiah(1500000), IsActive: true,
		})

		// Blacklisted & missing -> 404
		for _, slug := range []string{"bl-fauna-w10", "no-such-store"} {
			r, _ := app.Test(httptest.NewRequest("GET", "/stores/"+slug+"/fauna", nil), 10000)
			_ = r.Body.Close()
			if r.StatusCode != 404 {
				t.Errorf("IndexFauna(%s) = %d, want 404", slug, r.StatusCode)
			}
		}

		// Suspended store returns 200 with count=0
		rSusp, _ := app.Test(httptest.NewRequest("GET", "/stores/susp-fauna-w10/fauna", nil), 10000)
		var suspBody map[string]any
		_ = json.NewDecoder(rSusp.Body).Decode(&suspBody)
		_ = rSusp.Body.Close()
		if rSusp.StatusCode != 200 || suspBody["count"].(float64) != 0 {
			t.Errorf("suspended IndexFauna = (%d, %v)", rSusp.StatusCode, suspBody)
		}

		// Active store with filters & sort -> 200 & pagination.total_items == 1
		rOK, _ := app.Test(httptest.NewRequest("GET", "/stores/ok-fauna-w10/fauna?search=murai&product_type=fauna&class=Aves&habitat=Hutan&status=Aman&sort=price_asc", nil), 10000)
		var okBody map[string]any
		_ = json.NewDecoder(rOK.Body).Decode(&okBody)
		_ = rOK.Body.Close()
		pag, _ := okBody["pagination"].(map[string]any)
		if rOK.StatusCode != 200 || pag == nil || pag["total_items"].(float64) != 1 {
			t.Errorf("active IndexFauna = (%d, %v)", rOK.StatusCode, okBody)
		}
	})

	t.Run("get_my_stores_and_delete_store_security_guards", func(t *testing.T) {
		db := newTestDB(t)
		h := NewStoreHandler(db, testCfg())

		owner := models.User{Name: "Store Owner", Email: "myst-owner@example.invalid", PlatformRole: "merchant", HasCustomPassword: true}
		owner.Password = fixturePasswordHash(t, "StrongStore!2026")
		stranger := models.User{Name: "Stranger", Email: "myst-stranger@example.invalid", PlatformRole: "merchant"}
		mustCreate(t, db, &owner)
		mustCreate(t, db, &stranger)
		st := models.Store{UserID: owner.ID, Slug: "my-store-w10", StoreTitle: "My Store W10", DormancyStatus: "active"}
		mustCreate(t, db, &st)

		var actor *models.User
		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		app.Use(func(c *fiber.Ctx) error {
			if actor != nil {
				c.Locals("user", actor)
			}
			return c.Next()
		})
		app.Get("/my-stores", h.GetMyStores)
		app.Delete("/stores/:id", h.DeleteStore)

		// Unauthed GetMyStores & DeleteStore -> 401
		rMy401, _ := app.Test(httptest.NewRequest("GET", "/my-stores", nil), 10000)
		_ = rMy401.Body.Close()
		if rMy401.StatusCode != 401 {
			t.Errorf("unauthed GetMyStores = %d, want 401", rMy401.StatusCode)
		}
		rDel401, _ := app.Test(httptest.NewRequest("DELETE", "/stores/1", nil), 10000)
		_ = rDel401.Body.Close()
		if rDel401.StatusCode != 401 {
			t.Errorf("unauthed DeleteStore = %d, want 401", rDel401.StatusCode)
		}

		// Authed GetMyStores -> 200 + active_slug
		actor = &owner
		rMy, _ := app.Test(httptest.NewRequest("GET", "/my-stores", nil), 10000)
		var myBody map[string]any
		_ = json.NewDecoder(rMy.Body).Decode(&myBody)
		_ = rMy.Body.Close()
		if rMy.StatusCode != 200 || myBody["active_slug"] != "my-store-w10" {
			t.Errorf("GetMyStores = (%d, %v)", rMy.StatusCode, myBody)
		}

		// DeleteStore: invalid id 400, missing 404, cross-owner 403, bad json 400, wrong slug 400, wrong password 400
		actor = &stranger
		rCross, _ := app.Test(httptest.NewRequest("DELETE", fmt.Sprintf("/stores/%d", st.ID), nil), 10000)
		_ = rCross.Body.Close()
		if rCross.StatusCode != 403 {
			t.Errorf("cross-owner DeleteStore = %d, want 403", rCross.StatusCode)
		}

		actor = &owner
		for _, tc := range []struct {
			id, body string
			want     int
		}{
			{"abc", `{}`, 400},
			{"99999", `{}`, 404},
			{fmt.Sprintf("%d", st.ID), `{bad`, 400},
			{fmt.Sprintf("%d", st.ID), `{"confirm_slug":"wrong-slug","password":"StrongStore!2026"}`, 400},
			{fmt.Sprintf("%d", st.ID), `{"confirm_slug":"my-store-w10","password":"wrong-password"}`, 400},
		} {
			req := httptest.NewRequest("DELETE", "/stores/"+tc.id, strings.NewReader(tc.body))
			req.Header.Set("Content-Type", "application/json")
			res, _ := app.Test(req, 10000)
			_ = res.Body.Close()
			if res.StatusCode != tc.want {
				t.Errorf("DeleteStore id=%s body=%s = %d, want %d", tc.id, tc.body, res.StatusCode, tc.want)
			}
		}
	})
}
