package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"
	"catavor-backend/internal/storage"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func w4MakePNGBytes(t *testing.T, w, h int, withAlpha bool) []byte {
	t.Helper()
	var buf bytes.Buffer
	if withAlpha {
		img := image.NewNRGBA(image.Rect(0, 0, w, h))
		for y := 0; y < h; y++ {
			for x := 0; x < w; x++ {
				img.SetNRGBA(x, y, color.NRGBA{R: 30, G: 90, B: 180, A: 180})
			}
		}
		if err := png.Encode(&buf, img); err != nil {
			t.Fatalf("encode alpha png: %v", err)
		}
		return buf.Bytes()
	}
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			img.SetRGBA(x, y, color.RGBA{R: 40, G: 110, B: 200, A: 255})
		}
	}
	if err := png.Encode(&buf, img); err != nil {
		t.Fatalf("encode opaque png: %v", err)
	}
	return buf.Bytes()
}

func w4MultipartReq(t *testing.T, app *fiber.App, method, path, fieldName, fileName string, fileData []byte, fields map[string]string, headers map[string]string) (*http.Response, string) {
	t.Helper()
	var body bytes.Buffer
	mw := multipart.NewWriter(&body)
	if fieldName != "" {
		fw, err := mw.CreateFormFile(fieldName, fileName)
		if err != nil {
			t.Fatalf("create form file: %v", err)
		}
		if _, err := fw.Write(fileData); err != nil {
			t.Fatalf("write form file: %v", err)
		}
	}
	for k, v := range fields {
		if err := mw.WriteField(k, v); err != nil {
			t.Fatalf("write form field %s: %v", k, err)
		}
	}
	if err := mw.Close(); err != nil {
		t.Fatalf("close multipart writer: %v", err)
	}

	req := httptest.NewRequest(method, path, &body)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	resp, err := app.Test(req, 10000)
	if err != nil {
		t.Fatalf("%s %s multipart error: %v", method, path, err)
	}
	raw, _ := io.ReadAll(resp.Body)
	_ = resp.Body.Close()
	return resp, string(raw)
}

func w4SetupAdDB(t *testing.T) *gorm.DB {
	t.Helper()
	db := w4OpenSharedMemoryDB(t, "w4_ads")
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Product{},
		&models.AdSlot{},
		&models.AdCampaign{},
		&models.AdOrder{},
		&models.AdDailyMetric{},
		&models.Setting{},
		&models.Notification{},
		&models.NotificationRecipient{},
		&models.ActivityLog{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
	); err != nil {
		t.Fatalf("automigrate ad tables: %v", err)
	}
	return db
}

func TestW4AdHandler_FeatureDisabledAndNilGuards(t *testing.T) {
	// 1. Feature disabled checks
	t.Setenv("FEATURE_MERCHANT_SPONSORED_ADS_ENABLED", "false")
	hDisabled := NewAdHandler(nil, nil, nil)
	appDis := fiber.New()
	appDis.Get("/featured", hDisabled.GetFeaturedShowcase)
	appDis.Get("/sector/:product_type", hDisabled.GetSectorShowcase)
	appDis.Get("/slots", hDisabled.GetAvailableSlots)
	appDis.Get("/campaigns", hDisabled.GetMyCampaigns)
	appDis.Post("/campaigns", hDisabled.CreateCampaign)
	appDis.Post("/orders/:order_id/proof", hDisabled.UploadPaymentProof)
	appDis.Get("/campaigns/:id/analytics", hDisabled.GetCampaignAnalytics)

	resp, body := doHardeningReq(t, appDis, http.MethodGet, "/featured", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"feature_disabled":true`) {
		t.Fatalf("disabled featured status=%d body=%s", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, appDis, http.MethodGet, "/sector/food", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"feature_disabled":true`) {
		t.Fatalf("disabled sector status=%d body=%s", resp.StatusCode, body)
	}
	for _, tc := range []struct {
		method string
		path   string
	}{
		{http.MethodGet, "/slots"},
		{http.MethodGet, "/campaigns"},
		{http.MethodPost, "/campaigns"},
		{http.MethodPost, "/orders/1/proof"},
		{http.MethodGet, "/campaigns/1/analytics"},
	} {
		resp, body = doHardeningReq(t, appDis, tc.method, tc.path, `{}`, nil)
		if resp.StatusCode != http.StatusServiceUnavailable || !strings.Contains(body, "FEATURE_DISABLED") {
			t.Fatalf("disabled %s %s status=%d body=%s, want 503 FEATURE_DISABLED", tc.method, tc.path, resp.StatusCode, body)
		}
	}

	// 2. Feature enabled + nil DB across all endpoints + nil cfg on showcase
	t.Setenv("FEATURE_MERCHANT_SPONSORED_ADS_ENABLED", "true")
	hNil := NewAdHandler(nil, nil, nil)
	appNil := fiber.New()
	appNil.Get("/featured", hNil.GetFeaturedShowcase)
	appNil.Get("/sector/:product_type", hNil.GetSectorShowcase)
	appNil.Get("/click", hNil.HandleAdClick)
	appNil.Post("/impressions", hNil.RecordImpressionBatch)
	appNil.Get("/slots", hNil.GetAvailableSlots)
	appNil.Get("/campaigns", hNil.GetMyCampaigns)
	appNil.Post("/campaigns", hNil.CreateCampaign)
	appNil.Post("/orders/:order_id/proof", hNil.UploadPaymentProof)
	appNil.Get("/campaigns/:id/analytics", hNil.GetCampaignAnalytics)
	appNil.Get("/ops/pending", hNil.GetPendingCampaigns)
	appNil.Post("/ops/orders/:order_id/verify", hNil.VerifyAdPayment)
	appNil.Get("/ops/overview", hNil.AdminGetOverview)
	appNil.Put("/ops/slots/:id", hNil.AdminUpdateSlot)
	appNil.Post("/ops/campaigns/:id/moderate", hNil.ModerateCampaign)
	appNil.Get("/ops/orders/:order_id/proof", hNil.AdminGetOrderProof)

	resp, _ = doHardeningReq(t, appNil, http.MethodGet, "/click?c=CMP-1", "", nil)
	if resp.StatusCode != http.StatusTemporaryRedirect || resp.Header.Get("Location") != "/" {
		t.Fatalf("nil-db HandleAdClick status=%d loc=%q, want 307 /", resp.StatusCode, resp.Header.Get("Location"))
	}

	for _, tc := range []struct {
		method string
		path   string
	}{
		{http.MethodGet, "/featured"},
		{http.MethodGet, "/sector/food"},
		{http.MethodPost, "/impressions"},
		{http.MethodGet, "/slots"},
		{http.MethodGet, "/campaigns"},
		{http.MethodPost, "/campaigns"},
		{http.MethodPost, "/orders/1/proof"},
		{http.MethodGet, "/campaigns/1/analytics"},
		{http.MethodGet, "/ops/pending"},
		{http.MethodPost, "/ops/orders/1/verify"},
		{http.MethodGet, "/ops/overview"},
		{http.MethodPut, "/ops/slots/1"},
		{http.MethodPost, "/ops/campaigns/1/moderate"},
		{http.MethodGet, "/ops/orders/1/proof"},
	} {
		resp, body = doHardeningReq(t, appNil, tc.method, tc.path, `{}`, nil)
		if resp.StatusCode != http.StatusServiceUnavailable {
			t.Fatalf("nil-db %s %s status=%d body=%s, want 503", tc.method, tc.path, resp.StatusCode, body)
		}
	}

	// Nil cfg + valid DB must NOT panic on GetFeaturedShowcase & GetSectorShowcase
	db := w4SetupAdDB(t)
	hNilCfg := NewAdHandler(nil, db, nil)
	appNilCfg := fiber.New()
	appNilCfg.Get("/featured", hNilCfg.GetFeaturedShowcase)
	appNilCfg.Get("/sector/:product_type", hNilCfg.GetSectorShowcase)

	resp, body = doHardeningReq(t, appNilCfg, http.MethodGet, "/featured?limit=6&session_id=w4-s1", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"success":true`) {
		t.Fatalf("nil-cfg featured status=%d body=%s", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, appNilCfg, http.MethodGet, "/sector/food?limit=4", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"product_type":"food"`) {
		t.Fatalf("nil-cfg sector food status=%d body=%s", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, appNilCfg, http.MethodGet, "/sector/invalid-sector", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"product_type":"all"`) {
		t.Fatalf("nil-cfg sector invalid status=%d body=%s", resp.StatusCode, body)
	}
}

func TestW4AdHandler_DIRBACCreateGatewayModerationAndTelemetry(t *testing.T) {
	t.Setenv("FEATURE_MERCHANT_SPONSORED_ADS_ENABLED", "true")
	t.Setenv("AULAA_ALLOW_LOCAL_HTTP", "true")
	w3WithNilGlobalDB(t)

	db := w4SetupAdDB(t)
	w3SeedRBACRole(t, db, "finance", "finance:orders:read")
	w3SeedRBACRole(t, db, "support", "support:tickets:read")

	tmpDir := t.TempDir()
	cfg := &config.Config{
		AppEnv:             "local",
		AppURL:             "https://catavor.com",
		JWTSecret:          "w4-ads-jwt-secret-32-chars-minimum",
		StorageDriver:      "local",
		StorageLocalRoot:   filepath.Join(tmpDir, "public"),
		StoragePrivateRoot: filepath.Join(tmpDir, "private"),
		StoragePublicURL:   "/storage",
	}
	localStorage := storage.NewLocalStorageService(cfg)

	merchant1 := models.User{Name: "Merchant 1", Email: "w4-ad-m1@test.com", PlatformRole: "merchant"}
	mustCreate(t, db, &merchant1)
	merchant2 := models.User{Name: "Merchant 2", Email: "w4-ad-m2@test.com", PlatformRole: "merchant"}
	mustCreate(t, db, &merchant2)
	financeStaff := models.User{Name: "Finance Staff", Email: "w4-ad-fin@test.com", PlatformRole: "finance"}
	mustCreate(t, db, &financeStaff)
	supportStaff := models.User{Name: "Support Staff", Email: "w4-ad-sup@test.com", PlatformRole: "support"}
	mustCreate(t, db, &supportStaff)

	store1 := models.Store{UserID: merchant1.ID, Slug: "w4-ad-store1", StoreTitle: "Alpha Store", Plan: "pro_starter", PrimaryProductType: "fauna"}
	mustCreate(t, db, &store1)
	store2 := models.Store{UserID: merchant2.ID, Slug: "w4-ad-store2", StoreTitle: "Beta Store", Plan: "pro_starter", PrimaryProductType: "food"}
	mustCreate(t, db, &store2)

	prod1Fauna := models.Product{StoreID: store1.ID, Name: "Gecko Alpha", ProductType: "fauna", IsActive: true, Price: security.MoneyFromRupiah(150000)}
	mustCreate(t, db, &prod1Fauna)
	prod1Food := models.Product{StoreID: store1.ID, Name: "Snack Alpha", ProductType: "food", IsActive: true, Price: security.MoneyFromRupiah(25000)}
	mustCreate(t, db, &prod1Food)
	prod2Other := models.Product{StoreID: store2.ID, Name: "Other Product", ProductType: "fauna", IsActive: true, Price: security.MoneyFromRupiah(100000)}
	mustCreate(t, db, &prod2Other)

	slotStore := models.AdSlot{
		SlotCode:            "w4_store_hero",
		Name:                "Hero Store Slot",
		TargetEntity:        "store",
		PricingModel:        "flat_daily",
		DefaultRatePerDay:   security.MoneyFromRupiah(10000),
		MinDurationDays:     2,
		MaxItemsDisplayed:   4,
		AllowedProductTypes: "all",
		IsActive:            true,
	}
	mustCreate(t, db, &slotStore)

	slotProd := models.AdSlot{
		SlotCode:            "w4_prod_fauna",
		Name:                "Fauna Product Slot",
		TargetEntity:        "product",
		PricingModel:        "flat_daily",
		DefaultRatePerDay:   security.MoneyFromRupiah(15000),
		MinDurationDays:     1,
		MaxItemsDisplayed:   6,
		AllowedProductTypes: "fauna",
		IsActive:            true,
	}
	mustCreate(t, db, &slotProd)

	var aulaaFail atomic.Bool
	mockAulaa := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if aulaaFail.Load() {
			w.WriteHeader(http.StatusInternalServerError)
			_, _ = w.Write([]byte(`{"error":"upstream failed"}`))
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"id":"aul_w4_99","order_id":"INV-AD-MOCK","amount":30000,"status":"pending","payment_link":"https://pay.aulaa.test/w4-ad"}`))
	}))
	defer mockAulaa.Close()

	setSetting := func(key, val string) {
		var s models.Setting
		if err := db.Where("key = ?", key).First(&s).Error; err == nil {
			db.Model(&s).Update("value", val)
		} else {
			mustCreate(t, db, &models.Setting{Key: key, Value: val})
		}
	}

	h := NewAdHandler(cfg, db, localStorage)
	var curUser *models.User
	var curStore *models.Store
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		if curUser != nil {
			c.Locals("user", curUser)
		}
		if curStore != nil {
			c.Locals("store", curStore)
		}
		return c.Next()
	})
	app.Get("/slots", h.GetAvailableSlots)
	app.Get("/campaigns", h.GetMyCampaigns)
	app.Post("/campaigns", h.CreateCampaign)
	app.Post("/orders/:order_id/proof", h.UploadPaymentProof)
	app.Get("/campaigns/:id/analytics", h.GetCampaignAnalytics)
	app.Get("/ops/pending", h.GetPendingCampaigns)
	app.Post("/ops/orders/:order_id/verify", h.VerifyAdPayment)
	app.Get("/ops/overview", h.AdminGetOverview)
	app.Put("/ops/slots/:id", h.AdminUpdateSlot)
	app.Post("/ops/campaigns/:id/moderate", h.ModerateCampaign)
	app.Get("/ops/orders/:order_id/proof", h.AdminGetOrderProof)
	app.Get("/api/public/ads/click", h.HandleAdClick)
	app.Post("/api/public/ads/impressions/batch", h.RecordImpressionBatch)

	// 1. GetAvailableSlots
	resp, body := doHardeningReq(t, app, http.MethodGet, "/slots", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, "w4_store_hero") {
		t.Fatalf("GetAvailableSlots status=%d body=%s", resp.StatusCode, body)
	}

	// 2. CreateCampaign validations + IDOR + maintenance mode
	curUser = &supportStaff
	curStore = &store1
	resp, _ = doHardeningReq(t, app, http.MethodPost, "/campaigns", `{"slot_code":"w4_store_hero"}`, nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("staff CreateCampaign on merchant store status=%d, want 403", resp.StatusCode)
	}

	curUser = &merchant1
	curStore = &store1
	setSetting("payment_system_mode", "manual")
	setSetting("manual_payment_methods", `["bank","qris"]`)

	for _, tc := range []struct {
		name    string
		payload string
		want    int
	}{
		{"bad json", `{bad`, http.StatusBadRequest},
		{"unknown slot", `{"slot_code":"missing"}`, http.StatusBadRequest},
		{"store slot rejects product", `{"slot_code":"w4_store_hero","target_type":"product","duration_days":3}`, http.StatusBadRequest},
		{"product slot rejects store", `{"slot_code":"w4_prod_fauna","target_type":"store","duration_days":2}`, http.StatusBadRequest},
		{"min duration violation", `{"slot_code":"w4_store_hero","target_type":"store","duration_days":1}`, http.StatusBadRequest},
		{"missing target_product_id", `{"slot_code":"w4_prod_fauna","target_type":"product","duration_days":2}`, http.StatusBadRequest},
		{"idor other store product", fmt.Sprintf(`{"slot_code":"w4_prod_fauna","target_type":"product","target_product_id":%d,"duration_days":2}`, prod2Other.ID), http.StatusForbidden},
		{"disallowed product type", fmt.Sprintf(`{"slot_code":"w4_prod_fauna","target_type":"product","target_product_id":%d,"duration_days":2}`, prod1Food.ID), http.StatusBadRequest},
	} {
		resp, body = doHardeningReq(t, app, http.MethodPost, "/campaigns", tc.payload, nil)
		if resp.StatusCode != tc.want {
			t.Fatalf("CreateCampaign [%s] status=%d body=%s, want %d", tc.name, resp.StatusCode, body, tc.want)
		}
	}

	setSetting("payment_system_mode", "maintenance")
	resp, body = doHardeningReq(t, app, http.MethodPost, "/campaigns",
		fmt.Sprintf(`{"slot_code":"w4_prod_fauna","target_type":"product","target_product_id":%d,"duration_days":2,"payment_method":"bank"}`, prod1Fauna.ID), nil)
	if resp.StatusCode != http.StatusServiceUnavailable || !strings.Contains(body, "PAYMENT_GATEWAY_MAINTENANCE") {
		t.Fatalf("maintenance mode CreateCampaign status=%d body=%s", resp.StatusCode, body)
	}

	// 3. Manual bank transfer campaign creation (for product)
	setSetting("payment_system_mode", "manual")
	resp, body = doHardeningReq(t, app, http.MethodPost, "/campaigns",
		fmt.Sprintf(`{"slot_code":"w4_prod_fauna","target_type":"product","target_product_id":%d,"campaign_name":"Promo Gecko W4","duration_days":2,"payment_method":"bank"}`, prod1Fauna.ID), nil)
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("manual CreateCampaign status=%d body=%s, want 201", resp.StatusCode, body)
	}
	createdManual := w4ParseJSONBody(t, body)
	manualOrderID := uint64(createdManual["order_id"].(float64))
	manualCampCode := createdManual["campaign_code"].(string)

	// Create a second manual order to exercise VerifyAdPayment reject flow
	resp, body = doHardeningReq(t, app, http.MethodPost, "/campaigns",
		`{"slot_code":"w4_store_hero","target_type":"store","campaign_name":"Promo Reject W4","duration_days":2,"payment_method":"bank"}`, nil)
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("second manual CreateCampaign status=%d body=%s", resp.StatusCode, body)
	}
	rejectOrderID := uint64(w4ParseJSONBody(t, body)["order_id"].(float64))

	// 4. Gateway Aulaa flow: unconfigured -> 503, mock 500 -> 502 rollback, mock 200 -> 201 + UploadPaymentProof 409
	setSetting("payment_system_mode", "gateway_aulaa")
	resp, body = doHardeningReq(t, app, http.MethodPost, "/campaigns",
		`{"slot_code":"w4_store_hero","target_type":"store","campaign_name":"Aulaa Uncfg","duration_days":2,"payment_method":"qris"}`, nil)
	if resp.StatusCode != http.StatusServiceUnavailable || !strings.Contains(body, "GATEWAY_NOT_CONFIGURED") {
		t.Fatalf("unconfigured aulaa status=%d body=%s, want 503", resp.StatusCode, body)
	}

	setSetting("aulaa_api_key", "test_aulaa_key_w4")
	setSetting("aulaa_base_url", mockAulaa.URL)

	var beforeCampCount, beforeOrderCount int64
	db.Model(&models.AdCampaign{}).Count(&beforeCampCount)
	db.Model(&models.AdOrder{}).Count(&beforeOrderCount)

	aulaaFail.Store(true)
	resp, body = doHardeningReq(t, app, http.MethodPost, "/campaigns",
		`{"slot_code":"w4_store_hero","target_type":"store","campaign_name":"Aulaa Rollback","duration_days":2,"payment_method":"qris"}`, nil)
	if resp.StatusCode != http.StatusBadGateway || !strings.Contains(body, "GATEWAY_UNAVAILABLE") {
		t.Fatalf("aulaa 500 CreateCampaign status=%d body=%s, want 502", resp.StatusCode, body)
	}
	var afterFailCampCount, afterFailOrderCount int64
	db.Model(&models.AdCampaign{}).Count(&afterFailCampCount)
	db.Model(&models.AdOrder{}).Count(&afterFailOrderCount)
	if afterFailCampCount != beforeCampCount || afterFailOrderCount != beforeOrderCount {
		t.Fatalf("aulaa failure did not roll back atomically: camps %d->%d orders %d->%d", beforeCampCount, afterFailCampCount, beforeOrderCount, afterFailOrderCount)
	}

	aulaaFail.Store(false)
	resp, body = doHardeningReq(t, app, http.MethodPost, "/campaigns",
		`{"slot_code":"w4_store_hero","target_type":"store","campaign_name":"Aulaa Success","duration_days":2,"payment_method":"qris"}`, nil)
	if resp.StatusCode != http.StatusCreated || !strings.Contains(body, "https://pay.aulaa.test/w4-ad") {
		t.Fatalf("aulaa 200 CreateCampaign status=%d body=%s, want 201", resp.StatusCode, body)
	}
	aulaaOrderID := uint64(w4ParseJSONBody(t, body)["order_id"].(float64))

	// Uploading proof on gateway_aulaa order must return 409 Conflict
	pngBytes := w4MakePNGBytes(t, 16, 16, false)
	resp, body = w4MultipartReq(t, app, http.MethodPost, fmt.Sprintf("/orders/%d/proof", aulaaOrderID), "proof", "proof.png", pngBytes, nil, nil)
	if resp.StatusCode != http.StatusConflict {
		t.Fatalf("UploadPaymentProof on aulaa order status=%d body=%s, want 409", resp.StatusCode, body)
	}

	// 5. UploadPaymentProof validations + valid PNG upload on manual order
	resp, _ = w4MultipartReq(t, app, http.MethodPost, fmt.Sprintf("/orders/%d/proof", manualOrderID), "", "", nil, nil, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("UploadPaymentProof missing file status=%d, want 400", resp.StatusCode)
	}
	resp, _ = w4MultipartReq(t, app, http.MethodPost, fmt.Sprintf("/orders/%d/proof", manualOrderID), "proof", "bad.txt", []byte("not an image"), nil, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("UploadPaymentProof text file status=%d, want 400", resp.StatusCode)
	}
	resp, body = w4MultipartReq(t, app, http.MethodPost, fmt.Sprintf("/orders/%d/proof", manualOrderID), "proof", "bukti.png", pngBytes,
		map[string]string{"sender_name": "Budi W4", "sender_bank": "BCA"}, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("UploadPaymentProof valid PNG status=%d body=%s, want 200", resp.StatusCode, body)
	}

	// 6. DI RBAC on GetMyCampaigns, GetCampaignAnalytics, and AdminGetOrderProof (database.DB == nil)
	var manualCamp models.AdCampaign
	if err := db.Where("campaign_code = ?", manualCampCode).First(&manualCamp).Error; err != nil {
		t.Fatalf("load manual campaign: %v", err)
	}

	curUser = &supportStaff
	curStore = &store1
	resp, _ = doHardeningReq(t, app, http.MethodGet, "/campaigns", "", nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("support staff GetMyCampaigns status=%d, want 403", resp.StatusCode)
	}
	resp, _ = doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/campaigns/%d/analytics", manualCamp.ID), "", nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("support staff GetCampaignAnalytics status=%d, want 403", resp.StatusCode)
	}

	curUser = &financeStaff
	curStore = &store1
	resp, body = doHardeningReq(t, app, http.MethodGet, "/campaigns", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, manualCampCode) {
		t.Fatalf("finance staff GetMyCampaigns status=%d body=%s, want 200", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/campaigns/%d/analytics", manualCamp.ID), "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, manualCampCode) {
		t.Fatalf("finance staff GetCampaignAnalytics status=%d body=%s, want 200", resp.StatusCode, body)
	}

	// AdminGetOrderProof auth matrix + security headers + poisoned URL rejections
	proofPath := fmt.Sprintf("/ops/orders/%d/proof", manualOrderID)
	curUser = nil
	curStore = nil
	resp, _ = doHardeningReq(t, app, http.MethodGet, proofPath, "", nil)
	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("unauth AdminGetOrderProof status=%d, want 401", resp.StatusCode)
	}
	curUser = &merchant2
	curStore = &store2
	resp, _ = doHardeningReq(t, app, http.MethodGet, proofPath, "", nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("cross-tenant merchant AdminGetOrderProof status=%d, want 403", resp.StatusCode)
	}
	curUser = &supportStaff
	curStore = nil
	resp, _ = doHardeningReq(t, app, http.MethodGet, proofPath, "", nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("support staff AdminGetOrderProof status=%d, want 403", resp.StatusCode)
	}
	curUser = &financeStaff
	resp, _ = doHardeningReq(t, app, http.MethodGet, proofPath, "", nil)
	if resp.StatusCode != http.StatusOK || resp.Header.Get("Content-Security-Policy") != "sandbox; default-src 'none'" || resp.Header.Get("Content-Type") != "image/png" {
		t.Fatalf("finance staff AdminGetOrderProof status=%d ct=%q csp=%q", resp.StatusCode, resp.Header.Get("Content-Type"), resp.Header.Get("Content-Security-Policy"))
	}

	// External URL and cross-order prefix in DB must be rejected
	var origOrder models.AdOrder
	db.First(&origOrder, manualOrderID)
	db.Model(&models.AdOrder{}).Where("id = ?", manualOrderID).Update("payment_proof_url", "https://evil.example/x.png")
	resp, _ = doHardeningReq(t, app, http.MethodGet, proofPath, "", nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("external URL AdminGetOrderProof status=%d, want 400", resp.StatusCode)
	}
	db.Model(&models.AdOrder{}).Where("id = ?", manualOrderID).Update("payment_proof_url", "private/ad_proofs/store_999_order_999_1.png")
	resp, _ = doHardeningReq(t, app, http.MethodGet, proofPath, "", nil)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("prefix mismatch AdminGetOrderProof status=%d, want 404", resp.StatusCode)
	}
	db.Model(&models.AdOrder{}).Where("id = ?", manualOrderID).Update("payment_proof_url", origOrder.PaymentProofURL)

	// 7. GetPendingCampaigns + VerifyAdPayment (approve, duplicate approve, reject)
	curUser = &merchant1
	resp, _ = doHardeningReq(t, app, http.MethodGet, "/ops/pending", "", nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("merchant GetPendingCampaigns status=%d, want 403", resp.StatusCode)
	}

	curUser = &financeStaff
	resp, body = doHardeningReq(t, app, http.MethodGet, "/ops/pending", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, origOrder.OrderNumber) {
		t.Fatalf("staff GetPendingCampaigns status=%d body=%s", resp.StatusCode, body)
	}

	resp, _ = doHardeningReq(t, app, http.MethodPost, fmt.Sprintf("/ops/orders/%d/verify", manualOrderID), `{"action":"invalid"}`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("VerifyAdPayment invalid action status=%d, want 400", resp.StatusCode)
	}
	resp, body = doHardeningReq(t, app, http.MethodPost, fmt.Sprintf("/ops/orders/%d/verify", manualOrderID), `{"action":"approve"}`, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("VerifyAdPayment approve status=%d body=%s, want 200", resp.StatusCode, body)
	}
	// Duplicate approve must fail cleanly
	resp, _ = doHardeningReq(t, app, http.MethodPost, fmt.Sprintf("/ops/orders/%d/verify", manualOrderID), `{"action":"approve"}`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("VerifyAdPayment duplicate approve status=%d, want 400", resp.StatusCode)
	}
	// Reject second order with empty reason -> default rejection reason applied
	resp, body = doHardeningReq(t, app, http.MethodPost, fmt.Sprintf("/ops/orders/%d/verify", rejectOrderID), `{"action":"reject"}`, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("VerifyAdPayment reject status=%d body=%s, want 200", resp.StatusCode, body)
	}

	// 8. AdminGetOverview with filters & pagination clamping
	resp, body = doHardeningReq(t, app, http.MethodGet,
		fmt.Sprintf("/ops/overview?status=active&slot_id=%d&q=Alpha&per_page=500&page=99", slotProd.ID), "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"per_page":100`) || !strings.Contains(body, manualCampCode) {
		t.Fatalf("AdminGetOverview filtered status=%d body=%s", resp.StatusCode, body)
	}

	// 9. AdminUpdateSlot validations + success
	resp, _ = doHardeningReq(t, app, http.MethodPut, "/ops/slots/bad", `{}`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("AdminUpdateSlot bad id status=%d, want 400", resp.StatusCode)
	}
	resp, _ = doHardeningReq(t, app, http.MethodPut, "/ops/slots/999999", `{"name":"X"}`, nil)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("AdminUpdateSlot missing status=%d, want 404", resp.StatusCode)
	}
	for _, payload := range []string{
		`{"name":"   "}`,
		`{"default_rate_per_day":-100}`,
		`{"min_duration_days":0}`,
		`{"max_items_displayed":99}`,
	} {
		resp, _ = doHardeningReq(t, app, http.MethodPut, fmt.Sprintf("/ops/slots/%d", slotStore.ID), payload, nil)
		if resp.StatusCode != http.StatusBadRequest {
			t.Fatalf("AdminUpdateSlot invalid %s status=%d, want 400", payload, resp.StatusCode)
		}
	}
	resp, body = doHardeningReq(t, app, http.MethodPut, fmt.Sprintf("/ops/slots/%d", slotStore.ID),
		`{"name":"Hero Updated","description":"Updated desc","default_rate_per_day":12000,"min_duration_days":3,"max_items_displayed":8,"allowed_product_types":"","is_active":true}`, nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, "Hero Updated") {
		t.Fatalf("AdminUpdateSlot valid status=%d body=%s", resp.StatusCode, body)
	}

	// 10. HandleAdClick signed product redirect & RecordImpressionBatch dedup + overflow
	destURL := fmt.Sprintf("/u/%s?item=%d", store1.Slug, prod1Fauna.ID)
	signedURL := services.GenerateSignedClickURL(manualCampCode, destURL, cfg.JWTSecret) + "&is_wa=1"
	resp, _ = doHardeningReq(t, app, http.MethodGet, signedURL, "", nil)
	if resp.StatusCode != http.StatusTemporaryRedirect || resp.Header.Get("Location") != destURL {
		t.Fatalf("HandleAdClick status=%d loc=%q, want 307 %q", resp.StatusCode, resp.Header.Get("Location"), destURL)
	}

	resp, _ = doHardeningReq(t, app, http.MethodPost, "/api/public/ads/impressions/batch", `{bad`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("RecordImpressionBatch bad JSON status=%d, want 400", resp.StatusCode)
	}
	tooMany := make([]map[string]interface{}, 51)
	for i := range tooMany {
		tooMany[i] = map[string]interface{}{"campaign_id": manualCamp.ID, "ad_slot_id": slotProd.ID, "store_id": store1.ID}
	}
	tooManyJSON, _ := json.Marshal(tooMany)
	resp, _ = doHardeningReq(t, app, http.MethodPost, "/api/public/ads/impressions/batch", string(tooManyJSON), nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("RecordImpressionBatch >50 status=%d, want 400", resp.StatusCode)
	}
	resp, body = doHardeningReq(t, app, http.MethodPost, "/api/public/ads/impressions/batch", `[]`, nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"recorded":0`) {
		t.Fatalf("RecordImpressionBatch empty status=%d body=%s", resp.StatusCode, body)
	}
	dupPayload := fmt.Sprintf(`[{"campaign_id":%d,"ad_slot_id":%d,"store_id":%d},{"campaign_id":%d,"ad_slot_id":%d,"store_id":%d}]`,
		manualCamp.ID, slotProd.ID, store1.ID, manualCamp.ID, slotProd.ID, store1.ID)
	resp, body = doHardeningReq(t, app, http.MethodPost, "/api/public/ads/impressions/batch", dupPayload, nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"recorded":1`) {
		t.Fatalf("RecordImpressionBatch dedup status=%d body=%s, want recorded=1", resp.StatusCode, body)
	}

	// 11. ModerateCampaign state transitions: resume while active (400) -> pause (200) -> pause again (400) -> resume (200) -> complete (200) -> reject (200)
	modPath := fmt.Sprintf("/ops/campaigns/%d/moderate", manualCamp.ID)
	resp, _ = doHardeningReq(t, app, http.MethodPost, modPath, `{"action":"bogus"}`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("ModerateCampaign invalid action status=%d, want 400", resp.StatusCode)
	}
	resp, _ = doHardeningReq(t, app, http.MethodPost, modPath, `{"action":"resume"}`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("ModerateCampaign resume while active status=%d, want 400", resp.StatusCode)
	}
	resp, body = doHardeningReq(t, app, http.MethodPost, modPath, `{"action":"pause","reason":"Review kreatif"}`, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("ModerateCampaign pause status=%d body=%s, want 200", resp.StatusCode, body)
	}
	resp, _ = doHardeningReq(t, app, http.MethodPost, modPath, `{"action":"pause"}`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("ModerateCampaign pause while paused status=%d, want 400", resp.StatusCode)
	}
	resp, body = doHardeningReq(t, app, http.MethodPost, modPath, `{"action":"resume"}`, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("ModerateCampaign resume status=%d body=%s, want 200", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, app, http.MethodPost, modPath, `{"action":"complete"}`, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("ModerateCampaign complete status=%d body=%s, want 200", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, app, http.MethodPost, modPath, `{"action":"reject","reason":"Melanggar aturan"}`, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("ModerateCampaign reject status=%d body=%s, want 200", resp.StatusCode, body)
	}
}
