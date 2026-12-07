package handlers

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/gofiber/fiber/v2"
)

func TestStoreHandler_GetStoreQR_CanonicalCustomDomainAndIsolation(t *testing.T) {
	db := newTestDB(t)
	seedCustomDomainPlans(t, db)
	cfg := testCfg()
	cfg.AppURL = "https://catavor.com"
	cfg.PlatformDomains = []string{"catavor.com"}
	cfg.CustomDomainCNAMETarget = "cname.catavor.com"

	activeDomain := "shop.a7example.com"
	pendingDomain := "pending.a7example.com"
	expiredDomain := "expired.a7example.com"
	verifyToken := "catavor-verify=a7token123456"

	storeNormal := models.Store{
		UserID:             1,
		Slug:               "toko-normal",
		StoreTitle:         "Toko Normal",
		Plan:               "free",
		PlanStatus:         "active",
		CustomDomain:       &pendingDomain,
		CustomDomainStatus: "pending",
		DormancyStatus:     "active",
	}
	storeCustom := models.Store{
		UserID:                        2,
		Slug:                          "toko-custom",
		StoreTitle:                    "Toko Custom Domain",
		Plan:                          "pro_business",
		PlanStatus:                    "active",
		CustomDomain:                  &activeDomain,
		CustomDomainStatus:            "active",
		CustomDomainVerificationToken: verifyToken,
		DormancyStatus:                "active",
	}
	storeExpiredBiz := models.Store{
		UserID:             4,
		Slug:               "toko-expired-biz",
		StoreTitle:         "Toko Bisnis Expired",
		Plan:               "pro_business",
		PlanStatus:         "expired",
		CustomDomain:       &expiredDomain,
		CustomDomainStatus: "active",
		DormancyStatus:     "active",
	}
	storeSuspended := models.Store{
		UserID:         3,
		Slug:           "toko-suspend",
		StoreTitle:     "Toko Suspend",
		IsSuspended:    true,
		DormancyStatus: "active",
	}
	mustCreate(t, db, &storeNormal)
	mustCreate(t, db, &storeCustom)
	mustCreate(t, db, &storeExpiredBiz)
	mustCreate(t, db, &storeSuspended)
	mustCreate(t, db, &models.BlacklistedSlug{Slug: "toko-banned", Reason: "Test ban"})

	prodActive := models.Product{
		StoreID:          storeCustom.ID,
		Name:             "Produk Unggulan",
		ProductType:      "physical",
		Price:            security.MoneyFromRupiah(125000),
		IsActive:         true,
		ModerationStatus: "none",
	}
	prodBanned := models.Product{
		StoreID:          storeCustom.ID,
		Name:             "Produk Terlarang",
		ProductType:      "physical",
		Price:            security.MoneyFromRupiah(99000),
		IsActive:         true,
		ModerationStatus: "banned",
	}
	mustCreate(t, db, &prodActive)
	mustCreate(t, db, &prodBanned)

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	okResolver := &stubHandlerDNSResolver{
		txtByHost: map[string][]string{
			"_catavor-verify.shop.a7example.com": {verifyToken},
		},
		cnameByHost: map[string]string{
			"shop.a7example.com": "cname.catavor.com.",
		},
	}
	h := NewStoreHandler(db, cfg, okResolver)
	app.Get("/api/u/:slug/qr", h.GetStoreQR)

	// 1. Toko normal dengan domain pending tidak memakai pending domain, fallback ke https://catavor.com/toko-normal
	res1, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/u/toko-normal/qr", nil), 10000)
	if err != nil {
		t.Fatalf("GET qr normal: %v", err)
	}
	body1, _ := io.ReadAll(res1.Body)
	_ = res1.Body.Close()
	if res1.StatusCode != http.StatusOK {
		t.Fatalf("normal qr status = %d, want 200", res1.StatusCode)
	}
	if !strings.Contains(res1.Header.Get("Content-Type"), "image/svg+xml") {
		t.Fatalf("expected svg Content-Type, got %q", res1.Header.Get("Content-Type"))
	}
	if !strings.Contains(string(body1), "<svg") || res1.Header.Get("X-QR-Target-URL") != "https://catavor.com/toko-normal" {
		t.Fatalf("unexpected normal QR response target=%q body=%q", res1.Header.Get("X-QR-Target-URL"), string(body1[:minInt(len(body1), 80)]))
	}

	// 2. Toko dengan custom domain aktif + item aktif -> mengodekan URL custom domain root + ?item=
	url2 := fmt.Sprintf("/api/u/toko-custom/qr?item=%d", prodActive.ID)
	res2, err := app.Test(httptest.NewRequest(http.MethodGet, url2, nil), 10000)
	if err != nil {
		t.Fatalf("GET qr custom: %v", err)
	}
	_ = res2.Body.Close()
	wantTarget2 := fmt.Sprintf("https://shop.a7example.com?item=%d", prodActive.ID)
	if res2.StatusCode != http.StatusOK || res2.Header.Get("X-QR-Target-URL") != wantTarget2 {
		t.Fatalf("custom QR status=%d target=%q, want 200 & %q", res2.StatusCode, res2.Header.Get("X-QR-Target-URL"), wantTarget2)
	}

	// 3. Item banned diabaikan dari query parameter QR agar tidak mengekspos item moderasi
	url3 := fmt.Sprintf("/api/u/toko-custom/qr?item=%d", prodBanned.ID)
	res3, _ := app.Test(httptest.NewRequest(http.MethodGet, url3, nil), 10000)
	_ = res3.Body.Close()
	if res3.Header.Get("X-QR-Target-URL") != "https://shop.a7example.com" {
		t.Fatalf("banned item should be stripped from QR target, got %q", res3.Header.Get("X-QR-Target-URL"))
	}

	// 4. Blacklisted slug -> 404, Suspended slug -> 403
	resBan, _ := app.Test(httptest.NewRequest(http.MethodGet, "/api/u/toko-banned/qr", nil), 10000)
	_ = resBan.Body.Close()
	if resBan.StatusCode != http.StatusNotFound {
		t.Fatalf("banned qr status = %d, want 404", resBan.StatusCode)
	}
	resSus, _ := app.Test(httptest.NewRequest(http.MethodGet, "/api/u/toko-suspend/qr", nil), 10000)
	_ = resSus.Body.Close()
	if resSus.StatusCode != http.StatusForbidden {
		t.Fatalf("suspended qr status = %d, want 403", resSus.StatusCode)
	}

	// 5. verify_domain=1 saat DNS sehat -> custom_verified + Cache-Control: no-store
	resVerifyOK, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/u/toko-custom/qr?verify_domain=1", nil), 10000)
	if err != nil {
		t.Fatalf("GET qr verify_domain ok: %v", err)
	}
	_ = resVerifyOK.Body.Close()
	if resVerifyOK.StatusCode != http.StatusOK ||
		resVerifyOK.Header.Get("X-QR-Target-URL") != "https://shop.a7example.com" ||
		resVerifyOK.Header.Get("X-QR-Domain-Mode") != "custom_verified" ||
		resVerifyOK.Header.Get("Cache-Control") != "no-store" {
		t.Fatalf("verify_domain ok mismatch: status=%d target=%q mode=%q cc=%q",
			resVerifyOK.StatusCode,
			resVerifyOK.Header.Get("X-QR-Target-URL"),
			resVerifyOK.Header.Get("X-QR-Domain-Mode"),
			resVerifyOK.Header.Get("Cache-Control"))
	}

	// 6. verify_domain=1 saat DNS terputus -> fallback aman ke https://catavor.com/toko-custom
	brokenApp := fiber.New(fiber.Config{DisableStartupMessage: true})
	brokenResolver := &stubHandlerDNSResolver{
		txtByHost:   map[string][]string{},
		cnameByHost: map[string]string{},
		ipsByHost:   map[string][]string{},
	}
	brokenApp.Get("/api/u/:slug/qr", NewStoreHandler(db, cfg, brokenResolver).GetStoreQR)
	resVerifyFail, err := brokenApp.Test(httptest.NewRequest(http.MethodGet, "/api/u/toko-custom/qr?verify_domain=1", nil), 10000)
	if err != nil {
		t.Fatalf("GET qr verify_domain fail: %v", err)
	}
	_ = resVerifyFail.Body.Close()
	if resVerifyFail.StatusCode != http.StatusOK ||
		resVerifyFail.Header.Get("X-QR-Target-URL") != "https://catavor.com/toko-custom" ||
		resVerifyFail.Header.Get("X-QR-Domain-Mode") != "platform_fallback" ||
		strings.TrimSpace(resVerifyFail.Header.Get("X-QR-Domain-Reason")) == "" {
		t.Fatalf("verify_domain fail fallback mismatch: status=%d target=%q mode=%q reason=%q",
			resVerifyFail.StatusCode,
			resVerifyFail.Header.Get("X-QR-Target-URL"),
			resVerifyFail.Header.Get("X-QR-Domain-Mode"),
			resVerifyFail.Header.Get("X-QR-Domain-Reason"))
	}

	// 7. Paket Pro Bisnis expired tidak boleh memakai custom domain -> fallback ke https://catavor.com/toko-expired-biz
	resExp, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/u/toko-expired-biz/qr?verify_domain=1", nil), 10000)
	if err != nil {
		t.Fatalf("GET qr expired biz: %v", err)
	}
	_ = resExp.Body.Close()
	if resExp.StatusCode != http.StatusOK ||
		resExp.Header.Get("X-QR-Target-URL") != "https://catavor.com/toko-expired-biz" ||
		resExp.Header.Get("X-QR-Domain-Mode") != "platform_fallback" {
		t.Fatalf("expired biz fallback mismatch: status=%d target=%q mode=%q",
			resExp.StatusCode,
			resExp.Header.Get("X-QR-Target-URL"),
			resExp.Header.Get("X-QR-Domain-Mode"))
	}
}

func TestSPAHandler_OpenGraphStoreProductAndIsolation(t *testing.T) {
	db := newTestDB(t)
	store := models.Store{
		UserID:         1,
		Slug:           "katalog-og",
		StoreTitle:     `Kopi <script>"Nusantara"`,
		StoreSlogan:    "Racikan & Kopi Pilihan",
		StoreLogoURL:   "/storage/stores/1/logo.webp",
		DormancyStatus: "active",
	}
	susStore := models.Store{
		UserID:         2,
		Slug:           "katalog-suspend",
		StoreTitle:     "Rahasia Suspend",
		IsSuspended:    true,
		DormancyStatus: "active",
	}
	mustCreate(t, db, &store)
	mustCreate(t, db, &susStore)
	mustCreate(t, db, &models.BlacklistedSlug{Slug: "toko-blokir", Reason: "Banned"})

	itemActive := models.Product{
		StoreID:          store.ID,
		Name:             "Arabika Gayo",
		Description:      "Single origin roasted bean",
		ProductType:      "food",
		Price:            security.MoneyFromRupiah(85000),
		ImageURL:         "/storage/stores/1/gayo.webp",
		IsActive:         true,
		ModerationStatus: "none",
	}
	itemBanned := models.Product{
		StoreID:          store.ID,
		Name:             "Item Banned Rahasia",
		Description:      "Tidak boleh bocor di OG",
		ProductType:      "food",
		Price:            security.MoneyFromRupiah(50000),
		ImageURL:         "/storage/stores/1/banned.webp",
		IsActive:         true,
		ModerationStatus: "banned",
	}
	mustCreate(t, db, &itemActive)
	mustCreate(t, db, &itemBanned)

	distDir := t.TempDir()
	indexHTML := `<!doctype html><html><head><title>Catavor</title></head><body><div id="root"></div></body></html>`
	if err := os.WriteFile(filepath.Join(distDir, "index.html"), []byte(indexHTML), 0644); err != nil {
		t.Fatalf("write index.html: %v", err)
	}

	cfg := testCfg()
	cfg.AppURL = "https://catavor.com"
	cfg.PlatformDomains = []string{"catavor.com"}
	cfg.DesktopDistDir = distDir
	cfg.MobileDistDir = distDir
	cfg.TabletDistDir = distDir

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	t.Cleanup(func() { _ = app.Shutdown() })
	spa := NewSPAHandler(cfg, db)
	app.Use(spa.ServeSPA)

	// 1. Halaman toko normal menyuntikkan OG meta yang di-escape aman (anti-XSS)
	resStore := callWithHeaders(t, app, http.MethodGet, "/katalog-og", nil, map[string]string{"Host": "catavor.com"})
	if resStore.Status != http.StatusOK {
		t.Fatalf("store SPA status = %d, want 200", resStore.Status)
	}
	if strings.Contains(resStore.Raw, `<script>"Nusantara"`) {
		t.Fatalf("raw XSS string leaked in HTML: %s", resStore.Raw)
	}
	for _, want := range []string{
		`property="og:type" content="website"`,
		`property="og:title" content="Kopi &lt;script&gt;&#34;Nusantara&#34; — Katalog Digital"`,
		`property="og:image" content="https://catavor.com/storage/stores/1/logo.webp"`,
	} {
		if !strings.Contains(resStore.Raw, want) {
			t.Fatalf("expected store HTML to contain %q, got:\n%s", want, resStore.Raw)
		}
	}

	// 2. Rute /u/:slug?item=<active> menyuntikkan metadata item spesifik
	resItem := callWithHeaders(t, app, http.MethodGet, fmt.Sprintf("/u/katalog-og?item=%d", itemActive.ID), nil, map[string]string{"Host": "catavor.com"})
	if resItem.Status != http.StatusOK {
		t.Fatalf("/u/ store item status = %d, want 200", resItem.Status)
	}
	for _, want := range []string{
		`property="og:type" content="product"`,
		`Arabika Gayo — Kopi`,
		`property="og:image" content="https://catavor.com/storage/stores/1/gayo.webp"`,
		fmt.Sprintf(`?item=%d`, itemActive.ID),
	} {
		if !strings.Contains(resItem.Raw, want) {
			t.Fatalf("expected item HTML to contain %q, got:\n%s", want, resItem.Raw)
		}
	}

	// 3. Item banned tidak membocorkan nama/gambar item banned ke OG
	resBannedItem := callWithHeaders(t, app, http.MethodGet, fmt.Sprintf("/katalog-og?item=%d", itemBanned.ID), nil, map[string]string{"Host": "catavor.com"})
	if strings.Contains(resBannedItem.Raw, "Item Banned Rahasia") || strings.Contains(resBannedItem.Raw, "banned.webp") {
		t.Fatalf("banned item metadata leaked into OG HTML")
	}

	// 4. Rute /u/<blacklisted> mengembalikan 404 (tidak lolos karena prefix /u/)
	resBlacklisted := callWithHeaders(t, app, http.MethodGet, "/u/toko-blokir", nil, map[string]string{"Host": "catavor.com"})
	if resBlacklisted.Status != http.StatusNotFound {
		t.Fatalf("/u/toko-blokir status = %d, want 404", resBlacklisted.Status)
	}

	// 5. Toko suspend tidak membocorkan judul toko ke OG
	resSuspend := callWithHeaders(t, app, http.MethodGet, "/katalog-suspend", nil, map[string]string{"Host": "catavor.com"})
	if strings.Contains(resSuspend.Raw, "Rahasia Suspend") {
		t.Fatalf("suspended store metadata leaked into OG HTML")
	}
}

func TestSPAHandler_OpenGraphRupiahFormatAndTierSiteName(t *testing.T) {
	if got := formatRupiahID(250000); got != "Rp 250.000" {
		t.Fatalf("formatRupiahID(250000) = %q, want Rp 250.000", got)
	}
	if got := formatRupiahID(1450000); got != "Rp 1.450.000" {
		t.Fatalf("formatRupiahID(1450000) = %q, want Rp 1.450.000", got)
	}
	if got := formatRupiahID(850); got != "Rp 850" {
		t.Fatalf("formatRupiahID(850) = %q, want Rp 850", got)
	}

	if got := resolveStorefrontOGSiteName("free", false, "DFauna Studio"); got != "Catavor" {
		t.Fatalf("free og:site_name = %q, want Catavor", got)
	}
	if got := resolveStorefrontOGSiteName("pro_starter", false, "DFauna Studio"); got != "DFauna Studio · didukung Catavor" {
		t.Fatalf("pro_starter og:site_name = %q, want DFauna Studio · didukung Catavor", got)
	}
	if got := resolveStorefrontOGSiteName("pro_business", false, "DFauna Studio"); got != "DFauna Studio" {
		t.Fatalf("pro_business og:site_name = %q, want DFauna Studio", got)
	}
	if got := resolveStorefrontOGSiteName("free", true, "DFauna Studio"); got != "DFauna Studio" {
		t.Fatalf("custom domain og:site_name = %q, want DFauna Studio", got)
	}
}

func TestStoreHandler_ModerationBannedAndFeaturedStoresIsolation(t *testing.T) {
	db := newTestDB(t)
	cfg := testCfg()

	activeDomain := "active-feat.a7example.com"
	storeOk := models.Store{
		UserID:             1,
		Slug:               "featured-ok",
		StoreTitle:         "Featured OK",
		PrimaryProductType: "fauna",
		IsFeatured:         true,
		CustomDomain:       &activeDomain,
		CustomDomainStatus: "active",
		DormancyStatus:     "active",
	}
	storeSuspended := models.Store{
		UserID:             2,
		Slug:               "featured-suspend",
		StoreTitle:         "Featured Suspend",
		PrimaryProductType: "fauna",
		IsFeatured:         true,
		IsSuspended:        true,
		DormancyStatus:     "active",
	}
	storeBlacklistedSlug := models.Store{
		UserID:             3,
		Slug:               "featured-blacklisted-slug",
		StoreTitle:         "Featured Blacklisted Slug",
		PrimaryProductType: "fauna",
		IsFeatured:         true,
		DormancyStatus:     "active",
	}
	mustCreate(t, db, &storeOk)
	mustCreate(t, db, &storeSuspended)
	mustCreate(t, db, &storeBlacklistedSlug)
	mustCreate(t, db, &models.BlacklistedSlug{Slug: "featured-blacklisted-slug", Reason: "Banned"})

	mustCreate(t, db, &models.Product{
		StoreID:          storeOk.ID,
		Name:             "Cupang Halfmoon",
		ProductType:      "fauna",
		Price:            security.MoneyFromRupiah(75000),
		IsActive:         true,
		ModerationStatus: "none",
	})
	mustCreate(t, db, &models.Product{
		StoreID:          storeOk.ID,
		Name:             "Ikan Banned",
		ProductType:      "fauna",
		Price:            security.MoneyFromRupiah(99000),
		IsActive:         true,
		ModerationStatus: "banned",
	})

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	h := NewStoreHandler(db, cfg)
	app.Get("/api/stores/featured", h.FeaturedStores)
	app.Get("/api/u/:slug/products", h.IndexProducts)
	app.Get("/api/u/:slug/catalog-metrics", h.CatalogMetrics)

	// 1. FeaturedStores hanya mengembalikan storeOk dengan item_count = 1 (tidak termasuk item banned) & custom_domain_status = active
	resFeat, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/stores/featured", nil), 10000)
	if err != nil {
		t.Fatalf("GET featured: %v", err)
	}
	var featPayload struct {
		Success bool                     `json:"success"`
		Data    []map[string]interface{} `json:"data"`
	}
	_ = json.NewDecoder(resFeat.Body).Decode(&featPayload)
	_ = resFeat.Body.Close()
	if !featPayload.Success || len(featPayload.Data) != 1 {
		t.Fatalf("expected 1 active featured store, got %+v", featPayload.Data)
	}
	if featPayload.Data[0]["slug"] != "featured-ok" || featPayload.Data[0]["item_count"] != float64(1) || featPayload.Data[0]["custom_domain_status"] != "active" {
		t.Fatalf("unexpected featured store payload: %+v", featPayload.Data[0])
	}

	// 2. IndexProducts mengecualikan item moderation_status = 'banned'
	resProds, _ := app.Test(httptest.NewRequest(http.MethodGet, "/api/u/featured-ok/products", nil), 10000)
	var prodsPayload struct {
		Success bool                     `json:"success"`
		Data    []map[string]interface{} `json:"data"`
	}
	_ = json.NewDecoder(resProds.Body).Decode(&prodsPayload)
	_ = resProds.Body.Close()
	if len(prodsPayload.Data) != 1 || prodsPayload.Data[0]["name"] != "Cupang Halfmoon" {
		t.Fatalf("IndexProducts leaked banned item or failed count: %+v", prodsPayload.Data)
	}

	// 3. CatalogMetrics mengecualikan item moderation_status = 'banned'
	resMetrics, _ := app.Test(httptest.NewRequest(http.MethodGet, "/api/u/featured-ok/catalog-metrics", nil), 10000)
	var metricsPayload struct {
		Success bool                   `json:"success"`
		Data    map[string]interface{} `json:"data"`
	}
	_ = json.NewDecoder(resMetrics.Body).Decode(&metricsPayload)
	_ = resMetrics.Body.Close()
	if metricsPayload.Data["total_items"] != float64(1) {
		t.Fatalf("CatalogMetrics total_items = %v, want 1 (excluding banned)", metricsPayload.Data["total_items"])
	}
}

func minInt(a, b int) int {
	if a < b {
		return a
	}
	return b
}
