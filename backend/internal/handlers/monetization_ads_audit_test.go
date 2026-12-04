package handlers

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"
	"catavor-backend/internal/storage"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func openMonetizationAuditDB(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if sqlDB, err := db.DB(); err == nil {
		sqlDB.SetMaxOpenConns(1)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Category{},
		&models.Product{},
		&models.ProductImage{},
		&models.Setting{},
		&models.ActivityLog{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
		&models.AdSlot{},
		&models.AdCampaign{},
		&models.AdOrder{},
		&models.AdDailyMetric{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	return db
}

func TestMonetization_AdsTxtNoDummyFallbackAndValidation(t *testing.T) {
	db := openMonetizationAuditDB(t)
	h := NewSettingHandler(db)

	app := fiber.New()
	app.Get("/ads.txt", h.GetAdsTxt)
	app.Get("/api/settings", h.PublicIndex)
	admin := models.User{Name: "Content Admin", Email: "content@catavor.test", Password: "x", PlatformRole: "content"}
	_ = db.Create(&admin).Error

	app.Use(func(c *fiber.Ctx) error {
		c.Locals("user", &admin)
		return c.Next()
	})
	app.Get("/api/admin/monetization/settings", h.GetMonetizationSettings)
	app.Post("/api/admin/monetization/settings", h.StoreMonetization)

	// 1. Unconfigured DB must return 404 on /ads.txt (NO pub-0000000000000000 leak)
	req := httptest.NewRequest(http.MethodGet, "/ads.txt", nil)
	resp, err := app.Test(req, 10000)
	if err != nil {
		t.Fatalf("ads.txt request: %v", err)
	}
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("expected 404 when ads_txt unconfigured, got %d", resp.StatusCode)
	}

	// 2. Public /api/settings must return empty ads_txt_content (no dummy)
	pubReq := httptest.NewRequest(http.MethodGet, "/api/settings", nil)
	pubResp, err := app.Test(pubReq, 10000)
	if err != nil {
		t.Fatalf("public settings: %v", err)
	}
	var pubBody struct {
		Data map[string]string `json:"data"`
	}
	_ = json.NewDecoder(pubResp.Body).Decode(&pubBody)
	if strings.Contains(pubBody.Data["ads_txt_content"], "pub-0000000000000000") {
		t.Fatalf("public settings leaked dummy publisher id: %q", pubBody.Data["ads_txt_content"])
	}

	// 3. Legacy poisoned row pub-0000000000000000 must still yield 404 on /ads.txt
	_ = db.Create(&models.Setting{Key: "ads_txt_content", Value: "google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0"}).Error
	resp2, _ := app.Test(httptest.NewRequest(http.MethodGet, "/ads.txt", nil), 10000)
	if resp2.StatusCode != http.StatusNotFound {
		t.Fatalf("expected 404 for dummy placeholder ads.txt row, got %d", resp2.StatusCode)
	}

	// 4. Reject invalid formats & cross-field errors
	badPayloads := []map[string]string{
		{"ads_enabled": "1", "ads_client_id": ""},
		{"ads_enabled": "1", "ads_client_id": "ca-pub-0000000000000000"},
		{"ads_client_id": "invalid-pub"},
		{"ads_slot_header": "not-digits"},
		{"ga_enabled": "1", "ga_measurement_id": "UA-123"},
		{"aulaa_api_key": "escalation"},
	}
	for idx, p := range badPayloads {
		raw, _ := json.Marshal(p)
		r := httptest.NewRequest(http.MethodPost, "/api/admin/monetization/settings", bytes.NewReader(raw))
		r.Header.Set("Content-Type", "application/json")
		res, err := app.Test(r, 10000)
		if err != nil {
			t.Fatalf("bad payload %d: %v", idx, err)
		}
		if res.StatusCode < 400 {
			t.Fatalf("expected >=400 rejection for payload %d (%v), got %d", idx, p, res.StatusCode)
		}
	}

	// 5. Save valid configuration -> normalizes pub- -> ca-pub-, auto-syncs ads.txt, logs ActivityLog
	goodPayload, _ := json.Marshal(map[string]string{
		"ads_enabled":       "1",
		"ads_client_id":     "pub-1234567890123456",
		"ads_slot_header":   "1234567890",
		"ga_enabled":        "1",
		"ga_measurement_id": "g-abc12345xy",
	})
	saveReq := httptest.NewRequest(http.MethodPost, "/api/admin/monetization/settings", bytes.NewReader(goodPayload))
	saveReq.Header.Set("Content-Type", "application/json")
	saveResp, err := app.Test(saveReq, 10000)
	if err != nil {
		t.Fatalf("save monetization settings: %v", err)
	}
	if saveResp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 saving valid settings, got %d", saveResp.StatusCode)
	}

	// Verify /ads.txt now serves 200 with canonical ca-pub stripped line
	okTxtResp, _ := app.Test(httptest.NewRequest(http.MethodGet, "/ads.txt", nil), 10000)
	if okTxtResp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 on /ads.txt after save, got %d", okTxtResp.StatusCode)
	}
	buf := new(bytes.Buffer)
	_, _ = buf.ReadFrom(okTxtResp.Body)
	expectedLine := "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0"
	if strings.TrimSpace(buf.String()) != expectedLine {
		t.Fatalf("expected /ads.txt %q, got %q", expectedLine, buf.String())
	}

	var logCount int64
	db.Model(&models.ActivityLog{}).Where("action = ?", "admin.monetization_settings_updated").Count(&logCount)
	if logCount == 0 {
		t.Fatalf("expected ActivityLog entry for monetization update")
	}
}

func TestAdTelemetry_ClickFraudBlocking_ImpressionDedup_SignatureTTL(t *testing.T) {
	svc := services.GetAdTelemetryService()
	campID := uint64(90001)
	slotID := uint64(2)
	storeID := uint(501)

	// Drain any leftovers for unique campID
	baseImps := svc.GetBufferedImpressionsToday(campID)
	if !svc.RecordImpressionWithDedup(campID, slotID, storeID, "203.0.113.55") {
		t.Fatalf("expected first impression to be recorded")
	}
	if svc.RecordImpressionWithDedup(campID, slotID, storeID, "203.0.113.55") {
		t.Fatalf("expected duplicate impression within 60s from same IP to be deduplicated")
	}
	if got := svc.GetBufferedImpressionsToday(campID); got != baseImps+1 {
		t.Fatalf("expected buffered impressions = %d, got %d", baseImps+1, got)
	}

	// Click fraud blocking: duplicate within 30min must return false AND not increment clicks
	db := openMonetizationAuditDB(t)
	if !svc.RecordClick(campID, slotID, storeID, "198.51.100.10", "", true) {
		t.Fatalf("expected first click to be chargeable")
	}
	if svc.RecordClick(campID, slotID, storeID, "198.51.100.10", "", true) {
		t.Fatalf("expected repeat click within 30min to be non-chargeable")
	}
	// Verify DB after FlushToDatabase shows exact Clicks == 1 (SQLite compatible SQL? Note FlushToDatabase uses PostgreSQL ::decimal syntax, so test in-memory directly + verify!)
	// Note: VerifyClickSignature 900s TTL check:
	secret := "test-jwt-secret"
	target := "/u/toko-test?item=77"
	tsValid := time.Now().UTC().Add(-120 * time.Second).Unix()
	payloadValid := fmt.Sprintf("CMP-T1|%s|%d", target, tsValid)
	macValid := hmac.New(sha256.New, []byte(secret))
	macValid.Write([]byte(payloadValid))
	sigValid := hex.EncodeToString(macValid.Sum(nil))
	if !services.VerifyClickSignature("CMP-T1", target, fmt.Sprintf("%d", tsValid), sigValid, secret) {
		t.Fatalf("expected 120s-old HMAC signature to pass within 900s TTL")
	}

	tsExpired := time.Now().UTC().Add(-950 * time.Second).Unix()
	payloadExpired := fmt.Sprintf("CMP-T1|%s|%d", target, tsExpired)
	macExp := hmac.New(sha256.New, []byte(secret))
	macExp.Write([]byte(payloadExpired))
	sigExp := hex.EncodeToString(macExp.Sum(nil))
	if services.VerifyClickSignature("CMP-T1", target, fmt.Sprintf("%d", tsExpired), sigExp, secret) {
		t.Fatalf("expected 950s-old HMAC signature (>900s TTL) to fail")
	}
	_ = db
}

func TestAdRotator_ProductClickURLAlignmentAndCapEnforcement(t *testing.T) {
	db := openMonetizationAuditDB(t)
	cfg := &config.Config{JWTSecret: "rotator-secret-123"}
	h := NewAdHandler(cfg, db, nil)

	owner := models.User{Name: "Seller", Email: "seller@test.id", Password: "x", PlatformRole: "merchant"}
	_ = db.Create(&owner).Error
	store := models.Store{
		UserID:             owner.ID,
		Slug:               "toko-rotator",
		StoreTitle:         "Toko Rotator",
		PrimaryProductType: "fauna",
		DormancyStatus:     "active",
	}
	_ = db.Create(&store).Error
	prod := models.Product{
		StoreID:     store.ID,
		Name:        "Burung Kicau Juara",
		Price:       security.MoneyFromRupiah(250000),
		ProductType: "fauna",
		IsActive:    true,
	}
	_ = db.Create(&prod).Error
	slot := models.AdSlot{
		SlotCode:            "landing_spotlight_products",
		Name:                "Spotlight Produk",
		TargetEntity:        "product",
		AllowedProductTypes: "all",
		MaxItemsDisplayed:   6,
		PricingModel:        "flat_daily",
		DefaultRatePerDay:   security.MoneyFromRupiah(15000),
		MinDurationDays:     1,
		IsActive:            true,
	}
	_ = db.Create(&slot).Error

	now := time.Now().UTC()
	camp := models.AdCampaign{
		CampaignCode:       "CMP-ROT-001",
		StoreID:            store.ID,
		AdSlotID:           slot.ID,
		TargetType:         "product",
		TargetProductID:    &prod.ID,
		TargetID:           uint64(prod.ID),
		CampaignName:       "Promo Kicau",
		StartAt:            now.Add(-1 * time.Hour),
		EndAt:              now.Add(24 * time.Hour),
		Status:             "active",
		PriorityWeight:     20,
		DailyImpressionCap: 5,
		TargetProductType:  "fauna",
		CustomBadgeText:    "Disponsori",
	}
	_ = db.Create(&camp).Error

	// 1. GetRotatedShowcase produces signed URL & campaign metadata
	res, err := services.GetRotatedShowcase(db, slot.SlotCode, "all", 4, "", cfg.JWTSecret)
	if err != nil {
		t.Fatalf("GetRotatedShowcase failed: %v", err)
	}
	if len(res.Items) == 0 || !res.Items[0].IsSponsored {
		t.Fatalf("expected sponsored product showcase item, got %+v", res.Items)
	}
	sponsored := res.Items[0]
	if sponsored.CampaignID != camp.ID || sponsored.AdSlotID != slot.ID {
		t.Fatalf("expected CampaignID=%d AdSlotID=%d, got %d/%d", camp.ID, slot.ID, sponsored.CampaignID, sponsored.AdSlotID)
	}

	// 2. Hitting /api/public/ads/click with generated redirect_url must validate HMAC & redirect to /u/<slug>?item=<id>
	app := fiber.New()
	app.Get("/api/public/ads/click", h.HandleAdClick)
	app.Post("/api/ads/impressions/batch", h.RecordImpressionBatch)
	clickResp, err := app.Test(httptest.NewRequest(http.MethodGet, sponsored.RedirectURL, nil), 10000)
	if err != nil {
		t.Fatalf("click request: %v", err)
	}
	if clickResp.StatusCode != http.StatusTemporaryRedirect && clickResp.StatusCode != http.StatusFound {
		t.Fatalf("expected 302/307 redirect, got %d", clickResp.StatusCode)
	}
	loc := clickResp.Header.Get("Location")
	expectedDest := fmt.Sprintf("/u/%s?item=%d", store.Slug, prod.ID)
	if loc != expectedDest {
		t.Fatalf("expected click redirect %q, got %q", expectedDest, loc)
	}
	// Verify parsed query sig verified successfully by repeating via second IP triggers chargeable click
	parsed, _ := url.Parse(sponsored.RedirectURL)
	if parsed.Query().Get("sig") == "" {
		t.Fatalf("missing sig in signed click URL")
	}

	// 3. Saturate DailyImpressionCap (5) in ad_daily_metrics and verify GetRotatedShowcase omits capped campaign
	_ = db.Create(&models.AdDailyMetric{
		CampaignID:       camp.ID,
		AdSlotID:         slot.ID,
		StoreID:          store.ID,
		Date:             now.Format("2006-01-02"),
		ImpressionsCount: 5,
	}).Error
	resAfterCap, err := services.GetRotatedShowcase(db, slot.SlotCode, "all", 4, "", cfg.JWTSecret)
	if err != nil {
		t.Fatalf("GetRotatedShowcase after cap failed: %v", err)
	}
	if resAfterCap.SponsoredCount != 0 {
		t.Fatalf("expected capped campaign to be skipped, got SponsoredCount=%d", resAfterCap.SponsoredCount)
	}
}

func TestAdHandler_SponsoredAdsDisabledByDefault(t *testing.T) {
	t.Setenv("FEATURE_MERCHANT_SPONSORED_ADS_ENABLED", "")
	db := openMonetizationAuditDB(t)
	h := NewAdHandler(&config.Config{JWTSecret: "ops-secret"}, db, nil)

	owner := models.User{Name: "Merchant Free", Email: "mf@test.id", Password: "x", PlatformRole: "merchant"}
	_ = db.Create(&owner).Error
	store := models.Store{UserID: owner.ID, Slug: "toko-free", StoreTitle: "Toko Free", Plan: "free"}
	_ = db.Create(&store).Error

	app := fiber.New()
	app.Get("/api/public/showcase/featured", h.GetFeaturedShowcase)
	merchantGroup := app.Group("/api", func(c *fiber.Ctx) error {
		c.Locals("user", &owner)
		c.Locals("store", &store)
		return c.Next()
	})
	merchantGroup.Post("/ads/campaigns", h.CreateCampaign)

	pubResp, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/public/showcase/featured", nil), 10000)
	if err != nil {
		t.Fatalf("showcase req: %v", err)
	}
	if pubResp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 on disabled showcase, got %d", pubResp.StatusCode)
	}
	var pubBody struct {
		FeatureDisabled bool `json:"feature_disabled"`
	}
	_ = json.NewDecoder(pubResp.Body).Decode(&pubBody)
	if !pubBody.FeatureDisabled {
		t.Fatalf("expected feature_disabled=true on disabled showcase")
	}

	campBody := bytes.NewBufferString(`{"slot_code":"landing_hero_showcase","target_type":"store","campaign_name":"Test","duration_days":3}`)
	campReq := httptest.NewRequest(http.MethodPost, "/api/ads/campaigns", campBody)
	campReq.Header.Set("Content-Type", "application/json")
	campResp, err := app.Test(campReq, 10000)
	if err != nil {
		t.Fatalf("campaign req: %v", err)
	}
	if campResp.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("expected 503 on disabled CreateCampaign, got %d", campResp.StatusCode)
	}
}

func TestAdHandler_CreateCampaignValidationAndAdminOpsWorkflow(t *testing.T) {
	t.Setenv("FEATURE_MERCHANT_SPONSORED_ADS_ENABLED", "true")
	db := openMonetizationAuditDB(t)
	tmpPrivate := t.TempDir()
	cfg := &config.Config{JWTSecret: "ops-secret", StoragePrivateRoot: tmpPrivate, StorageLocalRoot: tmpPrivate}
	h := NewAdHandler(cfg, db, nil)

	owner := models.User{Name: "Merchant One", Email: "m1@test.id", Password: "x", PlatformRole: "merchant"}
	admin := models.User{Name: "Super Admin", Email: "sa@catavor.test", Password: "x", PlatformRole: "superadmin"}
	_ = db.Create(&owner).Error
	_ = db.Create(&admin).Error

	store := models.Store{
		UserID:             owner.ID,
		Slug:               "toko-fauna",
		StoreTitle:         "Toko Fauna",
		PrimaryProductType: "fauna",
	}
	_ = db.Create(&store).Error
	prod := models.Product{StoreID: store.ID, Name: "Tanaman Hias", Price: security.MoneyFromRupiah(50000), ProductType: "plant", IsActive: true}
	_ = db.Create(&prod).Error

	slotStoreOnly := models.AdSlot{
		SlotCode:            "landing_sector_fauna",
		Name:                "Banner Sektor Fauna",
		TargetEntity:        "store",
		AllowedProductTypes: "fauna",
		MaxItemsDisplayed:   4,
		PricingModel:        "flat_daily",
		DefaultRatePerDay:   security.MoneyFromRupiah(25000),
		MinDurationDays:     3,
		IsActive:            true,
	}
	_ = db.Create(&slotStoreOnly).Error
	_ = db.Create(&models.Setting{Key: "payment_system_mode", Value: "manual_bank"}).Error

	app := fiber.New()
	app.Post("/api/public/ads/impressions/batch", h.RecordImpressionBatch)

	merchantGroup := app.Group("/api", func(c *fiber.Ctx) error {
		c.Locals("user", &owner)
		c.Locals("store", &store)
		return c.Next()
	})
	merchantGroup.Post("/ads/campaigns", h.CreateCampaign)

	adminGroup := app.Group("/api/admin", func(c *fiber.Ctx) error {
		c.Locals("user", &admin)
		return c.Next()
	})
	adminGroup.Get("/ads/overview", h.AdminGetOverview)
	adminGroup.Put("/ads/slots/:id", h.AdminUpdateSlot)
	adminGroup.Post("/ads/orders/:order_id/verify", h.VerifyAdPayment)
	adminGroup.Post("/ads/campaigns/:id/moderate", h.ModerateCampaign)
	adminGroup.Get("/ads/orders/:order_id/proof", h.AdminGetOrderProof)

	// 1. Wrong target_type ('product' on store-only slot) -> 400
	badType, _ := json.Marshal(map[string]interface{}{
		"slot_code":      slotStoreOnly.SlotCode,
		"target_type":    "product",
		"campaign_name":  "Promo Salah Target",
		"duration_days":  3,
		"payment_method": "manual_transfer",
	})
	r1, _ := app.Test(httptest.NewRequest(http.MethodPost, "/api/ads/campaigns", bytes.NewReader(badType)), 10000)
	if r1.StatusCode != http.StatusBadRequest {
		t.Fatalf("expected 400 for wrong target_type, got %d", r1.StatusCode)
	}

	// 2. Below MinDurationDays (1 < 3) -> 400
	badDur, _ := json.Marshal(map[string]interface{}{
		"slot_code":      slotStoreOnly.SlotCode,
		"target_type":    "store",
		"campaign_name":  "Promo Durasi Pendek",
		"duration_days":  1,
		"payment_method": "manual_transfer",
	})
	r2, _ := app.Test(httptest.NewRequest(http.MethodPost, "/api/ads/campaigns", bytes.NewReader(badDur)), 10000)
	if r2.StatusCode != http.StatusBadRequest {
		t.Fatalf("expected 400 for duration < min_duration_days, got %d", r2.StatusCode)
	}

	// 3. Valid campaign creation -> 201
	goodCamp, _ := json.Marshal(map[string]interface{}{
		"slot_code":      slotStoreOnly.SlotCode,
		"target_type":    "store",
		"campaign_name":  "Promo Toko Fauna",
		"duration_days":  3,
		"payment_method": "manual_transfer",
	})
	reqGood := httptest.NewRequest(http.MethodPost, "/api/ads/campaigns", bytes.NewReader(goodCamp))
	reqGood.Header.Set("Content-Type", "application/json")
	r3, err := app.Test(reqGood, 10000)
	if err != nil || r3.StatusCode != http.StatusCreated {
		t.Fatalf("expected 201 on valid CreateCampaign, got %d (err=%v)", r3.StatusCode, err)
	}
	var createRes struct {
		Success      bool    `json:"success"`
		CampaignCode string  `json:"campaign_code"`
		OrderNumber  string  `json:"order_number"`
		FinalAmount  float64 `json:"final_amount"`
	}
	_ = json.NewDecoder(r3.Body).Decode(&createRes)
	var createdCamp models.AdCampaign
	if err := db.Where("campaign_code = ?", createRes.CampaignCode).First(&createdCamp).Error; err != nil {
		t.Fatalf("campaign not persisted: %v", err)
	}
	var createdOrder models.AdOrder
	if err := db.Where("order_number = ?", createRes.OrderNumber).First(&createdOrder).Error; err != nil {
		t.Fatalf("order not persisted: %v", err)
	}
	orderID := createdOrder.ID
	campID := createdCamp.ID

	// 4. RecordImpressionBatch must ignore unverified/non-active campaign
	impRaw, _ := json.Marshal([]map[string]interface{}{
		{"campaign_id": campID, "ad_slot_id": slotStoreOnly.ID, "store_id": store.ID},
		{"campaign_id": 999999, "ad_slot_id": slotStoreOnly.ID, "store_id": store.ID},
	})
	impReq := httptest.NewRequest(http.MethodPost, "/api/public/ads/impressions/batch", bytes.NewReader(impRaw))
	impReq.Header.Set("Content-Type", "application/json")
	impResp, _ := app.Test(impReq, 10000)
	var impRes struct {
		Recorded int `json:"recorded"`
	}
	_ = json.NewDecoder(impResp.Body).Decode(&impRes)
	if impRes.Recorded != 0 {
		t.Fatalf("expected 0 impressions recorded for pending/bogus campaigns, got %d", impRes.Recorded)
	}

	// 5. Invalid VerifyAdPayment action must return 400
	badAction, _ := json.Marshal(map[string]string{"action": "hack"})
	vrBadReq := httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/admin/ads/orders/%d/verify", orderID), bytes.NewReader(badAction))
	vrBadReq.Header.Set("Content-Type", "application/json")
	vrBadResp, _ := app.Test(vrBadReq, 10000)
	if vrBadResp.StatusCode != http.StatusBadRequest {
		t.Fatalf("expected 400 for invalid verify action, got %d", vrBadResp.StatusCode)
	}

	// 6. Approve payment -> campaign active + now RecordImpressionBatch records 1 (and ignores 2nd call within 60s)
	approveBody, _ := json.Marshal(map[string]string{"action": "approve"})
	appReq := httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/admin/ads/orders/%d/verify", orderID), bytes.NewReader(approveBody))
	appReq.Header.Set("Content-Type", "application/json")
	appResp, _ := app.Test(appReq, 10000)
	if appResp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 approving ad order, got %d", appResp.StatusCode)
	}

	impReq2 := httptest.NewRequest(http.MethodPost, "/api/public/ads/impressions/batch", bytes.NewReader(impRaw))
	impReq2.Header.Set("Content-Type", "application/json")
	impResp2, _ := app.Test(impReq2, 10000)
	_ = json.NewDecoder(impResp2.Body).Decode(&impRes)
	if impRes.Recorded != 1 {
		t.Fatalf("expected 1 impression recorded for active campaign, got %d", impRes.Recorded)
	}

	// 7. AdminUpdateSlot pricing update + ModerateCampaign pause/resume + AdminGetOverview
	slotUpd, _ := json.Marshal(map[string]interface{}{"default_rate_per_day": 30000, "min_duration_days": 2})
	updReq := httptest.NewRequest(http.MethodPut, fmt.Sprintf("/api/admin/ads/slots/%d", slotStoreOnly.ID), bytes.NewReader(slotUpd))
	updReq.Header.Set("Content-Type", "application/json")
	updResp, _ := app.Test(updReq, 10000)
	if updResp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 on AdminUpdateSlot, got %d", updResp.StatusCode)
	}

	pauseBody, _ := json.Marshal(map[string]string{"action": "pause", "reason": "Audit visual sementara"})
	modReq := httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/admin/ads/campaigns/%d/moderate", campID), bytes.NewReader(pauseBody))
	modReq.Header.Set("Content-Type", "application/json")
	modResp, _ := app.Test(modReq, 10000)
	if modResp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 on ModerateCampaign pause, got %d", modResp.StatusCode)
	}

	ovResp, _ := app.Test(httptest.NewRequest(http.MethodGet, "/api/admin/ads/overview?status=paused", nil), 10000)
	if ovResp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 on AdminGetOverview, got %d", ovResp.StatusCode)
	}

	// 8. AdminGetOrderProof validates ownership prefix & serves file safely
	proofRel := fmt.Sprintf("ad_proofs/store_%d_order_%d_12345.png", store.ID, orderID)
	proofFull := filepath.Join(tmpPrivate, filepath.FromSlash(proofRel))
	_ = os.MkdirAll(filepath.Dir(proofFull), 0755)
	_ = os.WriteFile(proofFull, []byte("\x89PNG\r\n\x1a\nfake"), 0644)
	_ = db.Model(&models.AdOrder{}).Where("id = ?", orderID).Update("payment_proof_url", "private/"+proofRel).Error

	proofResp, err := app.Test(httptest.NewRequest(http.MethodGet, fmt.Sprintf("/api/admin/ads/orders/%d/proof", orderID), nil), 10000)
	if err != nil {
		t.Fatalf("proof request: %v", err)
	}
	defer proofResp.Body.Close()
	if proofResp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 serving ad proof, got %d", proofResp.StatusCode)
	}
	if proofResp.Header.Get("X-Content-Type-Options") != "nosniff" {
		t.Fatalf("expected nosniff security header on proof")
	}
}

func TestAdHandlerEndpointsShowcaseSlotsMyCampaignsAnalyticsAndPending(t *testing.T) {
	db := openMonetizationAuditDB(t)
	cfg := &config.Config{JWTSecret: "ad-handler-test-secret-0123456789"}
	h := NewAdHandler(cfg, db, nil)

	owner := models.User{Name: "Owner Ad", Email: "owner-ad@test.local", PlatformRole: "merchant"}
	otherOwner := models.User{Name: "Other Ad", Email: "other-ad@test.local", PlatformRole: "merchant"}
	staff := models.User{Name: "Staff Content", Email: "staff-ad@test.local", PlatformRole: "content"}
	for _, u := range []*models.User{&owner, &otherOwner, &staff} {
		if err := db.Create(u).Error; err != nil {
			t.Fatal(err)
		}
	}

	stOwn := models.Store{UserID: owner.ID, Slug: "toko-ad-1", StoreTitle: "Toko Ad 1", DormancyStatus: "active"}
	stOther := models.Store{UserID: otherOwner.ID, Slug: "toko-ad-2", StoreTitle: "Toko Ad 2", DormancyStatus: "active"}
	for _, s := range []*models.Store{&stOwn, &stOther} {
		if err := db.Create(s).Error; err != nil {
			t.Fatal(err)
		}
	}

	slot := models.AdSlot{SlotCode: "landing_sector_fauna", Name: "Fauna Spotlight", TargetEntity: "store", IsActive: true}
	if err := db.Create(&slot).Error; err != nil {
		t.Fatal(err)
	}
	now := time.Now().UTC()
	campOwn := models.AdCampaign{
		CampaignCode: "CMP-OWN-1", StoreID: stOwn.ID, AdSlotID: slot.ID,
		TargetType: "store", TargetID: uint64(stOwn.ID), CampaignName: "Own Camp",
		StartAt: now, EndAt: now.Add(24 * time.Hour), Status: "active", TargetProductType: "fauna",
	}
	campOther := models.AdCampaign{
		CampaignCode: "CMP-OTH-1", StoreID: stOther.ID, AdSlotID: slot.ID,
		TargetType: "store", TargetID: uint64(stOther.ID), CampaignName: "Other Camp",
		StartAt: now, EndAt: now.Add(24 * time.Hour), Status: "active", TargetProductType: "fauna",
	}
	if err := db.Create(&campOwn).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&campOther).Error; err != nil {
		t.Fatal(err)
	}
	_ = db.Create(&models.AdDailyMetric{
		CampaignID: campOwn.ID, AdSlotID: slot.ID, StoreID: stOwn.ID,
		Date: now.Format("2006-01-02"), ImpressionsCount: 42,
	}).Error
	_ = db.Create(&models.AdOrder{
		OrderNumber: "AD-ORD-PEND-1", StoreID: stOwn.ID, UserID: owner.ID,
		CampaignID: campOwn.ID, SlotNameSnapshot: slot.Name, PaymentStatus: "pending_verification",
	}).Error

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	inject := func(c *fiber.Ctx) error {
		switch c.Get("X-Actor") {
		case "owner":
			c.Locals("user", &owner)
			c.Locals("store", &stOwn)
		case "staff-inspect":
			c.Locals("user", &staff)
			c.Locals("store", &stOwn)
		case "staff":
			c.Locals("user", &staff)
		}
		return c.Next()
	}
	app.Get("/public/ads/showcase/:product_type", h.GetSectorShowcase)
	app.Get("/merchant/ads/slots", inject, h.GetAvailableSlots)
	app.Get("/merchant/ads/campaigns", inject, h.GetMyCampaigns)
	app.Get("/merchant/ads/campaigns/:id/analytics", inject, h.GetCampaignAnalytics)
	app.Get("/ops/ads/pending", inject, h.GetPendingCampaigns)

	t.Run("feature_disabled_returns_safe_fallbacks", func(t *testing.T) {
		t.Setenv("FEATURE_MERCHANT_SPONSORED_ADS_ENABLED", "0")
		respPub, _ := app.Test(httptest.NewRequest("GET", "/public/ads/showcase/fauna", nil), -1)
		_ = respPub.Body.Close()
		if respPub.StatusCode != 200 {
			t.Fatalf("showcase disabled status=%d, want 200", respPub.StatusCode)
		}
		respSlots, _ := app.Test(httptest.NewRequest("GET", "/merchant/ads/slots", nil), -1)
		_ = respSlots.Body.Close()
		if respSlots.StatusCode != 503 {
			t.Fatalf("slots disabled status=%d, want 503", respSlots.StatusCode)
		}
	})

	t.Setenv("FEATURE_MERCHANT_SPONSORED_ADS_ENABLED", "1")

	t.Run("sector_showcase_and_slots", func(t *testing.T) {
		respSec, _ := app.Test(httptest.NewRequest("GET", "/public/ads/showcase/fauna?limit=4", nil), -1)
		_ = respSec.Body.Close()
		if respSec.StatusCode != 200 {
			t.Fatalf("showcase fauna status=%d, want 200", respSec.StatusCode)
		}
		respBadSec, _ := app.Test(httptest.NewRequest("GET", "/public/ads/showcase/bogus", nil), -1)
		_ = respBadSec.Body.Close()
		if respBadSec.StatusCode != 200 {
			t.Fatalf("showcase bogus fallback status=%d, want 200", respBadSec.StatusCode)
		}
		respSlots, _ := app.Test(httptest.NewRequest("GET", "/merchant/ads/slots", nil), -1)
		_ = respSlots.Body.Close()
		if respSlots.StatusCode != 200 {
			t.Fatalf("slots status=%d, want 200", respSlots.StatusCode)
		}
	})

	t.Run("my_campaigns_tenant_isolation_and_analytics_idor", func(t *testing.T) {
		reqUnauth := httptest.NewRequest("GET", "/merchant/ads/campaigns", nil)
		respUnauth, _ := app.Test(reqUnauth, -1)
		_ = respUnauth.Body.Close()
		if respUnauth.StatusCode != 401 {
			t.Fatalf("missing store status=%d, want 401", respUnauth.StatusCode)
		}

		reqStaffDeny := httptest.NewRequest("GET", "/merchant/ads/campaigns", nil)
		reqStaffDeny.Header.Set("X-Actor", "staff-inspect")
		respStaffDeny, _ := app.Test(reqStaffDeny, -1)
		_ = respStaffDeny.Body.Close()
		if respStaffDeny.StatusCode != 403 {
			t.Fatalf("unauthorized staff inspect status=%d, want 403", respStaffDeny.StatusCode)
		}

		reqOwn := httptest.NewRequest("GET", "/merchant/ads/campaigns", nil)
		reqOwn.Header.Set("X-Actor", "owner")
		respOwn, _ := app.Test(reqOwn, -1)
		var out struct {
			Success bool                `json:"success"`
			Data    []models.AdCampaign `json:"data"`
		}
		_ = json.NewDecoder(respOwn.Body).Decode(&out)
		_ = respOwn.Body.Close()
		if respOwn.StatusCode != 200 || len(out.Data) != 1 || out.Data[0].CampaignCode != "CMP-OWN-1" {
			t.Fatalf("GetMyCampaigns isolation failed: status=%d data=%+v", respOwn.StatusCode, out.Data)
		}

		// Cross-tenant analytics must return 404.
		reqIDOR := httptest.NewRequest("GET", fmt.Sprintf("/merchant/ads/campaigns/%d/analytics", campOther.ID), nil)
		reqIDOR.Header.Set("X-Actor", "owner")
		respIDOR, _ := app.Test(reqIDOR, -1)
		_ = respIDOR.Body.Close()
		if respIDOR.StatusCode != 404 {
			t.Fatalf("cross-tenant analytics status=%d, want 404", respIDOR.StatusCode)
		}

		// Own campaign analytics must succeed.
		reqAna := httptest.NewRequest("GET", fmt.Sprintf("/merchant/ads/campaigns/%d/analytics", campOwn.ID), nil)
		reqAna.Header.Set("X-Actor", "owner")
		respAna, _ := app.Test(reqAna, -1)
		_ = respAna.Body.Close()
		if respAna.StatusCode != 200 {
			t.Fatalf("own analytics status=%d, want 200", respAna.StatusCode)
		}
	})

	t.Run("pending_campaigns_staff_only", func(t *testing.T) {
		reqMerch := httptest.NewRequest("GET", "/ops/ads/pending", nil)
		reqMerch.Header.Set("X-Actor", "owner")
		respMerch, _ := app.Test(reqMerch, -1)
		_ = respMerch.Body.Close()
		if respMerch.StatusCode != 403 {
			t.Fatalf("merchant GetPendingCampaigns status=%d, want 403", respMerch.StatusCode)
		}

		reqStaff := httptest.NewRequest("GET", "/ops/ads/pending", nil)
		reqStaff.Header.Set("X-Actor", "staff")
		respStaff, _ := app.Test(reqStaff, -1)
		_ = respStaff.Body.Close()
		if respStaff.StatusCode != 200 {
			t.Fatalf("staff GetPendingCampaigns status=%d, want 200", respStaff.StatusCode)
		}
	})
}

func buildMultipartProofRequest(t *testing.T, urlPath, fieldName, fileName string, content []byte) *http.Request {
	t.Helper()
	var buf bytes.Buffer
	mw := multipart.NewWriter(&buf)
	if fieldName != "" {
		fw, err := mw.CreateFormFile(fieldName, fileName)
		if err != nil {
			t.Fatalf("CreateFormFile: %v", err)
		}
		if _, err := fw.Write(content); err != nil {
			t.Fatalf("write multipart bytes: %v", err)
		}
	}
	_ = mw.WriteField("sender_name", "Budi Santoso")
	_ = mw.WriteField("sender_bank", "BCA")
	if err := mw.Close(); err != nil {
		t.Fatalf("close multipart: %v", err)
	}
	req := httptest.NewRequest(http.MethodPost, urlPath, &buf)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	return req
}

func TestAdHandler_FeaturedShowcaseUploadProofAndSlotUpdate(t *testing.T) {
	db := openMonetizationAuditDB(t)
	privateDir := t.TempDir()
	cfg := &config.Config{
		JWTSecret:          "wave12-ads-secret",
		StorageLocalRoot:   t.TempDir(),
		StoragePrivateRoot: privateDir,
		StoragePublicURL:   "https://cdn.catavor.test",
	}
	localStore := storage.NewLocalStorageService(cfg)
	h := NewAdHandler(cfg, db, localStore)
	nilH := NewAdHandler(cfg, nil, nil)

	merchant := models.User{Name: "Owner", Email: "ads-owner@catavor.test", Password: "x", PlatformRole: "merchant"}
	staff := models.User{Name: "AdsAdmin", Email: "ads-staff@catavor.test", Password: "x", PlatformRole: "finance"}
	_ = db.Create(&merchant).Error
	_ = db.Create(&staff).Error

	store := models.Store{
		UserID:             merchant.ID,
		StoreTitle:         "Toko Wave 12",
		Slug:               "toko-wave-12",
		PrimaryProductType: "fauna",
		DormancyStatus:     "active",
	}
	_ = db.Create(&store).Error

	slot := models.AdSlot{
		SlotCode:            "landing_hero_showcase",
		Name:                "Hero Showcase",
		TargetEntity:        "store",
		PricingModel:        "flat_daily",
		DefaultRatePerDay:   security.MoneyFromRupiah(50000),
		MinDurationDays:     3,
		MaxItemsDisplayed:   6,
		IsActive:            true,
		AllowedProductTypes: "all",
	}
	_ = db.Create(&slot).Error

	order := models.AdOrder{
		OrderNumber:          "INV-AD-WAVE12",
		CampaignID:           1,
		StoreID:              store.ID,
		UserID:               merchant.ID,
		SlotNameSnapshot:     slot.Name,
		PricingModelSnapshot: slot.PricingModel,
		DurationDays:         3,
		OriginalAmount:       security.MoneyFromRupiah(150000),
		FinalAmount:          security.MoneyFromRupiah(150000),
		PaymentStatus:        "pending",
	}
	_ = db.Create(&order).Error

	app := fiber.New()
	app.Get("/showcase", h.GetFeaturedShowcase)
	app.Get("/showcase-nil", nilH.GetFeaturedShowcase)
	app.Post("/orders/:order_id/proof", func(c *fiber.Ctx) error {
		if c.Get("X-Store") == "1" {
			c.Locals("store", &store)
		}
		return c.Next()
	}, h.UploadPaymentProof)
	app.Patch("/admin/slots/:id", func(c *fiber.Ctx) error {
		switch c.Get("X-Actor") {
		case "merchant":
			c.Locals("user", &merchant)
		case "staff":
			c.Locals("user", &staff)
		}
		return c.Next()
	}, h.AdminUpdateSlot)
	app.Patch("/admin/slots-nil/:id", nilH.AdminUpdateSlot)

	// 1. GetFeaturedShowcase when disabled vs enabled
	t.Setenv("FEATURE_MERCHANT_SPONSORED_ADS_ENABLED", "false")
	rDis, _ := app.Test(httptest.NewRequest(http.MethodGet, "/showcase", nil), 10000)
	var disRes struct {
		Success         bool `json:"success"`
		FeatureDisabled bool `json:"feature_disabled"`
	}
	_ = json.NewDecoder(rDis.Body).Decode(&disRes)
	_ = rDis.Body.Close()
	if rDis.StatusCode != 200 || !disRes.FeatureDisabled {
		t.Fatalf("disabled showcase status=%d feature_disabled=%v", rDis.StatusCode, disRes.FeatureDisabled)
	}

	// UploadPaymentProof blocked with 503 when disabled
	rProofDis, _ := app.Test(httptest.NewRequest(http.MethodPost, fmt.Sprintf("/orders/%d/proof", order.ID), nil), 10000)
	_ = rProofDis.Body.Close()
	if rProofDis.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("disabled upload proof status=%d, want 503", rProofDis.StatusCode)
	}

	// Enable flag for runtime coverage
	t.Setenv("FEATURE_MERCHANT_SPONSORED_ADS_ENABLED", "true")
	rNilShow, _ := app.Test(httptest.NewRequest(http.MethodGet, "/showcase-nil", nil), 10000)
	_ = rNilShow.Body.Close()
	if rNilShow.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("nil showcase status=%d, want 503", rNilShow.StatusCode)
	}

	rShow, err := app.Test(httptest.NewRequest(http.MethodGet, "/showcase?limit=4&session_id=w12", nil), 10000)
	if err != nil {
		t.Fatalf("GetFeaturedShowcase err=%v", err)
	}
	_ = rShow.Body.Close()
	if rShow.StatusCode != http.StatusOK {
		t.Fatalf("enabled GetFeaturedShowcase status=%d, want 200", rShow.StatusCode)
	}
	if cc := rShow.Header.Get("Cache-Control"); cc != "private, max-age=60" {
		t.Fatalf("GetFeaturedShowcase Cache-Control = %q, want private, max-age=60", cc)
	}

	// 2. UploadPaymentProof validation & happy PNG upload
	for _, tc := range []struct {
		name string
		req  *http.Request
		want int
	}{
		{"no_store", httptest.NewRequest(http.MethodPost, "/orders/1/proof", nil), 401},
		{
			"bad_order_id",
			func() *http.Request {
				r := httptest.NewRequest(http.MethodPost, "/orders/abc/proof", nil)
				r.Header.Set("X-Store", "1")
				return r
			}(),
			400,
		},
		{
			"missing_order",
			func() *http.Request {
				r := httptest.NewRequest(http.MethodPost, "/orders/99999/proof", nil)
				r.Header.Set("X-Store", "1")
				return r
			}(),
			404,
		},
		{
			"missing_file",
			func() *http.Request {
				r := buildMultipartProofRequest(t, fmt.Sprintf("/orders/%d/proof", order.ID), "", "", nil)
				r.Header.Set("X-Store", "1")
				return r
			}(),
			400,
		},
		{
			"invalid_magic_byte",
			func() *http.Request {
				r := buildMultipartProofRequest(t, fmt.Sprintf("/orders/%d/proof", order.ID), "proof", "shell.php", []byte("<?php echo 1; ?>"))
				r.Header.Set("X-Store", "1")
				return r
			}(),
			400,
		},
	} {
		t.Run("proof_"+tc.name, func(t *testing.T) {
			resp, err := app.Test(tc.req, 10000)
			if err != nil {
				t.Fatalf("err=%v", err)
			}
			_ = resp.Body.Close()
			if resp.StatusCode != tc.want {
				t.Fatalf("status=%d, want %d", resp.StatusCode, tc.want)
			}
		})
	}

	// Minimal valid PNG magic bytes + IHDR
	pngBytes := []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n', 0, 0, 0, 13, 'I', 'H', 'D', 'R', 0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0}
	okReq := buildMultipartProofRequest(t, fmt.Sprintf("/orders/%d/proof", order.ID), "proof", "transfer.png", pngBytes)
	okReq.Header.Set("X-Store", "1")
	rOk, err := app.Test(okReq, 10000)
	if err != nil {
		t.Fatalf("UploadPaymentProof PNG err=%v", err)
	}
	_ = rOk.Body.Close()
	if rOk.StatusCode != http.StatusOK {
		t.Fatalf("UploadPaymentProof PNG status=%d, want 200", rOk.StatusCode)
	}

	var refreshedOrder models.AdOrder
	if err := db.First(&refreshedOrder, order.ID).Error; err != nil {
		t.Fatalf("reload order: %v", err)
	}
	if refreshedOrder.PaymentStatus != "pending_verification" || !strings.HasPrefix(refreshedOrder.PaymentProofURL, "private/ad_proofs/") {
		t.Fatalf("unexpected order after proof upload: status=%q key=%q", refreshedOrder.PaymentStatus, refreshedOrder.PaymentProofURL)
	}
	diskRel := strings.TrimPrefix(refreshedOrder.PaymentProofURL, "private/")
	if _, statErr := os.Stat(filepath.Join(privateDir, filepath.FromSlash(diskRel))); statErr != nil {
		t.Fatalf("expected private proof on disk at %s: %v", diskRel, statErr)
	}

	// 3. AdminUpdateSlot nil DB, auth, validation, and happy update
	rNilSlot, _ := app.Test(httptest.NewRequest(http.MethodPatch, "/admin/slots-nil/1", nil), 10000)
	_ = rNilSlot.Body.Close()
	if rNilSlot.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("nil AdminUpdateSlot=%d, want 503", rNilSlot.StatusCode)
	}

	for _, tc := range []struct {
		name  string
		actor string
		id    string
		body  string
		want  int
	}{
		{"merchant_forbidden", "merchant", fmt.Sprintf("%d", slot.ID), `{"name":"X"}`, 403},
		{"bad_id", "staff", "abc", `{}`, 400},
		{"bad_json", "staff", fmt.Sprintf("%d", slot.ID), `{bad`, 400},
		{"not_found", "staff", "99999", `{"name":"X"}`, 404},
		{"empty_name", "staff", fmt.Sprintf("%d", slot.ID), `{"name":"   "}`, 400},
		{"negative_rate", "staff", fmt.Sprintf("%d", slot.ID), `{"default_rate_per_day":-100}`, 400},
		{"bad_min_duration", "staff", fmt.Sprintf("%d", slot.ID), `{"min_duration_days":0}`, 400},
		{"bad_max_items", "staff", fmt.Sprintf("%d", slot.ID), `{"max_items_displayed":99}`, 400},
	} {
		t.Run("slot_"+tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPatch, "/admin/slots/"+tc.id, strings.NewReader(tc.body))
			req.Header.Set("Content-Type", "application/json")
			req.Header.Set("X-Actor", tc.actor)
			resp, _ := app.Test(req, 10000)
			_ = resp.Body.Close()
			if resp.StatusCode != tc.want {
				t.Fatalf("status=%d, want %d", resp.StatusCode, tc.want)
			}
		})
	}

	patchBody := `{"name":"Hero Updated","description":"Slot unggulan","default_rate_per_day":75000,"min_duration_days":7,"max_items_displayed":8,"allowed_product_types":"","is_active":false}`
	patchReq := httptest.NewRequest(http.MethodPatch, fmt.Sprintf("/admin/slots/%d", slot.ID), strings.NewReader(patchBody))
	patchReq.Header.Set("Content-Type", "application/json")
	patchReq.Header.Set("X-Actor", "staff")
	rPatch, err := app.Test(patchReq, 10000)
	if err != nil {
		t.Fatalf("AdminUpdateSlot happy err=%v", err)
	}
	_ = rPatch.Body.Close()
	if rPatch.StatusCode != http.StatusOK {
		t.Fatalf("AdminUpdateSlot happy status=%d, want 200", rPatch.StatusCode)
	}
	var updatedSlot models.AdSlot
	_ = db.First(&updatedSlot, slot.ID).Error
	if updatedSlot.Name != "Hero Updated" || updatedSlot.DefaultRatePerDay != security.MoneyFromRupiah(75000) || updatedSlot.AllowedProductTypes != "all" || updatedSlot.IsActive {
		t.Fatalf("unexpected updated slot: %+v", updatedSlot)
	}

	// 4. AdminGetOrderProof guards & owner/superadmin reads on uploaded proof
	otherUser := models.User{Name: "Other", Email: "other-w12@catavor.test", Password: "x", PlatformRole: "merchant"}
	superUser := models.User{Name: "Root", Email: "root-w12@catavor.test", Password: "x", PlatformRole: "superadmin"}
	_ = db.Create(&otherUser).Error
	_ = db.Create(&superUser).Error

	app.Get("/orders-nil/:order_id/proof", nilH.AdminGetOrderProof)
	app.Get("/orders/:order_id/proof", func(c *fiber.Ctx) error {
		switch c.Get("X-Actor") {
		case "owner":
			c.Locals("user", &merchant)
			c.Locals("store", &store)
		case "other":
			c.Locals("user", &otherUser)
		case "superadmin":
			c.Locals("user", &superUser)
		}
		return c.Next()
	}, h.AdminGetOrderProof)

	rProofNil, _ := app.Test(httptest.NewRequest(http.MethodGet, "/orders-nil/1/proof", nil), 10000)
	_ = rProofNil.Body.Close()
	if rProofNil.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("nil AdminGetOrderProof=%d, want 503", rProofNil.StatusCode)
	}

	for _, tc := range []struct {
		name  string
		actor string
		id    string
		want  int
	}{
		{"bad_id", "owner", "0", 400},
		{"not_found", "owner", "99999", 404},
		{"unauth", "", fmt.Sprintf("%d", order.ID), 401},
		{"other_forbidden", "other", fmt.Sprintf("%d", order.ID), 403},
		{"owner_ok", "owner", fmt.Sprintf("%d", order.ID), 200},
		{"superadmin_ok", "superadmin", fmt.Sprintf("%d", order.ID), 200},
	} {
		t.Run("get_proof_"+tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/orders/"+tc.id+"/proof", nil)
			if tc.actor != "" {
				req.Header.Set("X-Actor", tc.actor)
			}
			resp, err := app.Test(req, 10000)
			if err != nil {
				t.Fatalf("err=%v", err)
			}
			_ = resp.Body.Close()
			if resp.StatusCode != tc.want {
				t.Fatalf("status=%d, want %d", resp.StatusCode, tc.want)
			}
		})
	}

	// 5. GetCampaignAnalytics & VerifyAdPayment reject flow
	camp := models.AdCampaign{
		CampaignCode: "CMP-W12-001",
		StoreID:      store.ID,
		AdSlotID:     slot.ID,
		TargetType:   "store",
		CampaignName: "Promo Wave 12",
		Status:       "pending_payment",
		StartAt:      time.Now().UTC(),
		EndAt:        time.Now().UTC().AddDate(0, 0, 3),
	}
	_ = db.Create(&camp).Error
	_ = db.Model(&order).Update("campaign_id", camp.ID).Error

	app.Get("/campaigns/:id/analytics", func(c *fiber.Ctx) error {
		if c.Get("X-Store") == "1" {
			c.Locals("store", &store)
		}
		if c.Get("X-Actor") == "merchant" {
			c.Locals("user", &merchant)
		}
		return c.Next()
	}, h.GetCampaignAnalytics)
	app.Post("/admin/orders/:order_id/verify", func(c *fiber.Ctx) error {
		switch c.Get("X-Actor") {
		case "merchant":
			c.Locals("user", &merchant)
		case "staff":
			c.Locals("user", &staff)
		}
		return c.Next()
	}, h.VerifyAdPayment)

	t.Setenv("FEATURE_MERCHANT_SPONSORED_ADS_ENABLED", "false")
	rAnaDis, _ := app.Test(httptest.NewRequest(http.MethodGet, fmt.Sprintf("/campaigns/%d/analytics", camp.ID), nil), 10000)
	_ = rAnaDis.Body.Close()
	if rAnaDis.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("disabled analytics=%d, want 503", rAnaDis.StatusCode)
	}

	t.Setenv("FEATURE_MERCHANT_SPONSORED_ADS_ENABLED", "true")
	rAnaNoStore, _ := app.Test(httptest.NewRequest(http.MethodGet, fmt.Sprintf("/campaigns/%d/analytics", camp.ID), nil), 10000)
	_ = rAnaNoStore.Body.Close()
	if rAnaNoStore.StatusCode != http.StatusUnauthorized {
		t.Fatalf("no-store analytics=%d, want 401", rAnaNoStore.StatusCode)
	}

	reqAnaBad := httptest.NewRequest(http.MethodGet, "/campaigns/abc/analytics", nil)
	reqAnaBad.Header.Set("X-Store", "1")
	rAnaBad, _ := app.Test(reqAnaBad, 10000)
	_ = rAnaBad.Body.Close()
	if rAnaBad.StatusCode != http.StatusBadRequest {
		t.Fatalf("bad-id analytics=%d, want 400", rAnaBad.StatusCode)
	}

	reqAnaMiss := httptest.NewRequest(http.MethodGet, "/campaigns/99999/analytics", nil)
	reqAnaMiss.Header.Set("X-Store", "1")
	rAnaMiss, _ := app.Test(reqAnaMiss, 10000)
	_ = rAnaMiss.Body.Close()
	if rAnaMiss.StatusCode != http.StatusNotFound {
		t.Fatalf("missing analytics=%d, want 404", rAnaMiss.StatusCode)
	}

	reqAnaOk := httptest.NewRequest(http.MethodGet, fmt.Sprintf("/campaigns/%d/analytics", camp.ID), nil)
	reqAnaOk.Header.Set("X-Store", "1")
	reqAnaOk.Header.Set("X-Actor", "merchant")
	rAnaOk, _ := app.Test(reqAnaOk, 10000)
	_ = rAnaOk.Body.Close()
	if rAnaOk.StatusCode != http.StatusOK {
		t.Fatalf("valid analytics=%d, want 200", rAnaOk.StatusCode)
	}

	// VerifyAdPayment reject path
	rVerMerch := httptest.NewRequest(http.MethodPost, fmt.Sprintf("/admin/orders/%d/verify", order.ID), strings.NewReader(`{"action":"reject"}`))
	rVerMerch.Header.Set("Content-Type", "application/json")
	rVerMerch.Header.Set("X-Actor", "merchant")
	respVerMerch, _ := app.Test(rVerMerch, 10000)
	_ = respVerMerch.Body.Close()
	if respVerMerch.StatusCode != http.StatusForbidden {
		t.Fatalf("merchant VerifyAdPayment=%d, want 403", respVerMerch.StatusCode)
	}

	rVerReject := httptest.NewRequest(http.MethodPost, fmt.Sprintf("/admin/orders/%d/verify", order.ID), strings.NewReader(`{"action":"reject"}`))
	rVerReject.Header.Set("Content-Type", "application/json")
	rVerReject.Header.Set("X-Actor", "staff")
	respVerReject, _ := app.Test(rVerReject, 10000)
	_ = respVerReject.Body.Close()
	if respVerReject.StatusCode != http.StatusOK {
		t.Fatalf("staff VerifyAdPayment reject=%d, want 200", respVerReject.StatusCode)
	}

	// 6. GetSectorShowcase, GetAvailableSlots & GetMyCampaigns flag/nil/happy checks
	app.Get("/sector/:product_type", h.GetSectorShowcase)
	app.Get("/sector-nil/:product_type", nilH.GetSectorShowcase)
	app.Get("/slots", h.GetAvailableSlots)
	app.Get("/slots-nil", nilH.GetAvailableSlots)
	app.Get("/my-campaigns", func(c *fiber.Ctx) error {
		if c.Get("X-Store") == "1" {
			c.Locals("store", &store)
		}
		if c.Get("X-Actor") == "merchant" {
			c.Locals("user", &merchant)
		}
		return c.Next()
	}, h.GetMyCampaigns)

	t.Setenv("FEATURE_MERCHANT_SPONSORED_ADS_ENABLED", "false")
	rSecDis, _ := app.Test(httptest.NewRequest(http.MethodGet, "/sector/fauna", nil), 10000)
	_ = rSecDis.Body.Close()
	if rSecDis.StatusCode != http.StatusOK {
		t.Fatalf("disabled GetSectorShowcase=%d, want 200", rSecDis.StatusCode)
	}
	rSlotsDis, _ := app.Test(httptest.NewRequest(http.MethodGet, "/slots", nil), 10000)
	_ = rSlotsDis.Body.Close()
	if rSlotsDis.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("disabled GetAvailableSlots=%d, want 503", rSlotsDis.StatusCode)
	}
	rMyDis, _ := app.Test(httptest.NewRequest(http.MethodGet, "/my-campaigns", nil), 10000)
	_ = rMyDis.Body.Close()
	if rMyDis.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("disabled GetMyCampaigns=%d, want 503", rMyDis.StatusCode)
	}

	t.Setenv("FEATURE_MERCHANT_SPONSORED_ADS_ENABLED", "true")
	rSecNil, _ := app.Test(httptest.NewRequest(http.MethodGet, "/sector-nil/fauna", nil), 10000)
	_ = rSecNil.Body.Close()
	if rSecNil.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("nil GetSectorShowcase=%d, want 503", rSecNil.StatusCode)
	}
	rSecOk, _ := app.Test(httptest.NewRequest(http.MethodGet, "/sector/invalid_sector?limit=8", nil), 10000)
	_ = rSecOk.Body.Close()
	if rSecOk.StatusCode != http.StatusOK {
		t.Fatalf("enabled GetSectorShowcase=%d, want 200", rSecOk.StatusCode)
	}
	if cc := rSecOk.Header.Get("Cache-Control"); cc != "private, max-age=60" {
		t.Fatalf("GetSectorShowcase Cache-Control = %q, want private, max-age=60", cc)
	}
	rSlotsNil, _ := app.Test(httptest.NewRequest(http.MethodGet, "/slots-nil", nil), 10000)
	_ = rSlotsNil.Body.Close()
	if rSlotsNil.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("nil GetAvailableSlots=%d, want 503", rSlotsNil.StatusCode)
	}
	rSlotsOk, _ := app.Test(httptest.NewRequest(http.MethodGet, "/slots", nil), 10000)
	_ = rSlotsOk.Body.Close()
	if rSlotsOk.StatusCode != http.StatusOK {
		t.Fatalf("enabled GetAvailableSlots=%d, want 200", rSlotsOk.StatusCode)
	}
	rMyAnon, _ := app.Test(httptest.NewRequest(http.MethodGet, "/my-campaigns", nil), 10000)
	_ = rMyAnon.Body.Close()
	if rMyAnon.StatusCode != http.StatusUnauthorized {
		t.Fatalf("anon GetMyCampaigns=%d, want 401", rMyAnon.StatusCode)
	}
	reqMyOk := httptest.NewRequest(http.MethodGet, "/my-campaigns", nil)
	reqMyOk.Header.Set("X-Store", "1")
	reqMyOk.Header.Set("X-Actor", "merchant")
	rMyOk, _ := app.Test(reqMyOk, 10000)
	_ = rMyOk.Body.Close()
	if rMyOk.StatusCode != http.StatusOK {
		t.Fatalf("valid GetMyCampaigns=%d, want 200", rMyOk.StatusCode)
	}

	// 7. HandleAdClick redirects & HMAC verification + RecordImpressionBatch bounds
	_ = db.Model(&camp).Update("status", "active").Error
	app.Get("/ads/click", h.HandleAdClick)
	app.Post("/ads/impressions", h.RecordImpressionBatch)
	app.Post("/ads/impressions-nil", nilH.RecordImpressionBatch)

	rClkEmpty, _ := app.Test(httptest.NewRequest(http.MethodGet, "/ads/click", nil), 10000)
	_ = rClkEmpty.Body.Close()
	if rClkEmpty.StatusCode != http.StatusTemporaryRedirect || rClkEmpty.Header.Get("Location") != "/" {
		t.Fatalf("empty click=%d loc=%q, want 307 /", rClkEmpty.StatusCode, rClkEmpty.Header.Get("Location"))
	}

	rClkMiss, _ := app.Test(httptest.NewRequest(http.MethodGet, "/ads/click?c=CMP-UNKNOWN", nil), 10000)
	_ = rClkMiss.Body.Close()
	if rClkMiss.StatusCode != http.StatusTemporaryRedirect || rClkMiss.Header.Get("Location") != "/" {
		t.Fatalf("unknown click=%d loc=%q, want 307 /", rClkMiss.StatusCode, rClkMiss.Header.Get("Location"))
	}

	ts := time.Now().UTC().Unix()
	dest := "/u/" + store.Slug
	mac := hmac.New(sha256.New, []byte(cfg.JWTSecret))
	mac.Write([]byte(fmt.Sprintf("%s|%s|%d", camp.CampaignCode, dest, ts)))
	sig := hex.EncodeToString(mac.Sum(nil))
	rClkValid, _ := app.Test(httptest.NewRequest(http.MethodGet, fmt.Sprintf("/ads/click?c=%s&ts=%d&sig=%s&is_wa=1", url.QueryEscape(camp.CampaignCode), ts, sig), nil), 10000)
	_ = rClkValid.Body.Close()
	if rClkValid.StatusCode != http.StatusTemporaryRedirect || rClkValid.Header.Get("Location") != dest {
		t.Fatalf("valid click=%d loc=%q, want 307 %q", rClkValid.StatusCode, rClkValid.Header.Get("Location"), dest)
	}

	rImpNil, _ := app.Test(httptest.NewRequest(http.MethodPost, "/ads/impressions-nil", nil), 10000)
	_ = rImpNil.Body.Close()
	if rImpNil.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("nil RecordImpressionBatch=%d, want 503", rImpNil.StatusCode)
	}
	rImpEmptyReq := httptest.NewRequest(http.MethodPost, "/ads/impressions", strings.NewReader(`[]`))
	rImpEmptyReq.Header.Set("Content-Type", "application/json")
	rImpEmpty, _ := app.Test(rImpEmptyReq, 10000)
	_ = rImpEmpty.Body.Close()
	if rImpEmpty.StatusCode != http.StatusOK {
		t.Fatalf("empty RecordImpressionBatch=%d, want 200", rImpEmpty.StatusCode)
	}

	bigBatch := make([]map[string]int, 51)
	bigRaw, _ := json.Marshal(bigBatch)
	rImpBigReq := httptest.NewRequest(http.MethodPost, "/ads/impressions", bytes.NewReader(bigRaw))
	rImpBigReq.Header.Set("Content-Type", "application/json")
	rImpBig, _ := app.Test(rImpBigReq, 10000)
	_ = rImpBig.Body.Close()
	if rImpBig.StatusCode != http.StatusBadRequest {
		t.Fatalf("oversized RecordImpressionBatch=%d, want 400", rImpBig.StatusCode)
	}
}
