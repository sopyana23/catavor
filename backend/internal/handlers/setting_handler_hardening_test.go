package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"path/filepath"
	"strings"
	"testing"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/storage"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func w6SetupSettingDB(t *testing.T, prefix string) *gorm.DB {
	t.Helper()
	db := w4OpenSharedMemoryDB(t, prefix)
	if sqlDB, err := db.DB(); err == nil {
		sqlDB.SetMaxOpenConns(1)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.UserSession{},
		&models.Store{},
		&models.Setting{},
		&models.PolicyVersion{},
		&models.PolicyAuditLog{},
		&models.UserPolicyAgreement{},
		&models.ActivityLog{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
	); err != nil {
		t.Fatalf("automigrate %s: %v", prefix, err)
	}
	return db
}

func TestW6_SettingHandler_NilGuardsAndHelpers(t *testing.T) {
	// 1. Nil-DB 503 guards across all SettingHandler endpoints
	nilH := NewSettingHandler(nil).WithConfig(testCfg())
	nilApp := fiber.New()
	nilApp.Get("/pub", nilH.PublicIndex)
	nilApp.Get("/ads.txt", nilH.GetAdsTxt)
	nilApp.Get("/admin", nilH.Index)
	nilApp.Post("/admin", nilH.Store)
	nilApp.Post("/rekber/reset", nilH.ResetRekberDefaults)
	nilApp.Get("/policies", nilH.GetPolicies)
	nilApp.Put("/policies", nilH.UpdatePolicy)
	nilApp.Post("/policies/reset", nilH.ResetDefaultPolicies)
	nilApp.Get("/policies/audit", nilH.GetPolicyAuditLogs)
	nilApp.Post("/agreements", nilH.RecordAgreement)
	nilApp.Get("/monetization", nilH.GetMonetizationSettings)
	nilApp.Post("/monetization", nilH.StoreMonetization)

	for _, tc := range [][2]string{
		{"GET", "/pub"}, {"GET", "/ads.txt"}, {"GET", "/admin"}, {"POST", "/admin"},
		{"POST", "/rekber/reset"}, {"GET", "/policies"}, {"PUT", "/policies"},
		{"POST", "/policies/reset"}, {"GET", "/policies/audit"}, {"POST", "/agreements"},
		{"GET", "/monetization"}, {"POST", "/monetization"},
	} {
		if code, _ := w5Req(t, nilApp, tc[0], tc[1], `{}`, nil); code != fiber.StatusServiceUnavailable {
			t.Fatalf("SettingHandler nil-db %s %s expected 503, got %d", tc[0], tc[1], code)
		}
	}

	// 2. Helper edge cases: maskSecretValue, sanitizeSecretSettingValue, ifNoneMatchMatches, QRIS version helpers, validatePlatformBrandingURLs
	if maskSecretValue("") != "" || maskSecretValue("abcd") != "****" || maskSecretValue("secret1234") != "****1234" {
		t.Fatalf("maskSecretValue unexpected results")
	}
	if got := sanitizeSecretSettingValue("abc\x00\x1fdef\x7f", 4); got != "abcd" {
		t.Fatalf("sanitizeSecretSettingValue unexpected: %q", got)
	}
	if !ifNoneMatchMatches("*", `W/"abc"`) || !ifNoneMatchMatches(`"abc"`, `W/"abc"`) || ifNoneMatchMatches("", `W/"abc"`) {
		t.Fatalf("ifNoneMatchMatches unexpected")
	}
	if stripQRISCacheVersion("") != "" || stripQRISCacheVersion("/storage/qris.png?v=9") != "/storage/qris.png" {
		t.Fatalf("stripQRISCacheVersion unexpected")
	}
	if appendQRISCacheVersion("", "1") != "" || appendQRISCacheVersion("https://cdn.example.com/qris.png", "1") != "https://cdn.example.com/qris.png" {
		t.Fatalf("appendQRISCacheVersion external/empty unexpected")
	}
	if got := appendQRISCacheVersion("/storage/platform/qris.png", "7"); !strings.Contains(got, "v=7") {
		t.Fatalf("appendQRISCacheVersion internal expected v=7, got %q", got)
	}
	if err := validatePlatformBrandingURLs(map[string]string{"platform_favicon_url": "https://cdn.catavor.com/fav.ico"}); err != nil {
		t.Fatalf("valid https branding URL failed: %v", err)
	}
	if err := validatePlatformBrandingURLs(map[string]string{"platform_favicon_url": "/storage/../secret"}); err == nil {
		t.Fatalf("traversal branding URL expected error")
	}
	if err := validatePlatformBrandingURLs(map[string]string{"platform_favicon_url": "javascript:alert(1)"}); err == nil {
		t.Fatalf("javascript branding URL expected error")
	}
	if got := sanitizePolicyMarkdownLinks("[Bad](java\tscript:alert(1)) [Empty](   ) [Rel](/terms) [Mail](mailto:a@b.com) [Hash](#top)"); strings.Contains(got, "javascript") || !strings.Contains(got, "[Rel](/terms)") || !strings.Contains(got, "[Mail](mailto:a@b.com)") || !strings.Contains(got, "[Hash](#top)") {
		t.Fatalf("sanitizePolicyMarkdownLinks unexpected: %q", got)
	}
	if defaultAdsTxtLine("bad") != "" {
		t.Fatalf("defaultAdsTxtLine invalid expected empty")
	}
	if validateAdSenseSlotID("", "Slot") != nil {
		t.Fatalf("validateAdSenseSlotID empty expected nil")
	}
	if got, err := normalizeGAMeasurementID(""); err != nil || got != "" {
		t.Fatalf("normalizeGAMeasurementID empty unexpected: %q %v", got, err)
	}
	if validateAndPreparePaymentSettings(nil, nil) != nil || validateAndPrepareMonetizationSettings(nil, nil) != nil {
		t.Fatalf("empty payload validators expected nil")
	}
}

func TestW6_SettingHandler_RBACPaymentMonetizationAndRekber(t *testing.T) {
	db := w6SetupSettingDB(t, "w6_set_rbac")
	cfg := testCfg()
	tmpRoot := t.TempDir()
	localStore := storage.NewLocalStorageService(&config.Config{
		StorageLocalRoot:   filepath.Join(tmpRoot, "public"),
		StoragePrivateRoot: filepath.Join(tmpRoot, "private"),
		StoragePublicURL:   "/storage",
	})

	// Seed an old platform asset to prove post-commit deletion in Store and ResetRekberDefaults
	_, _ = localStore.Upload(context.Background(), "platform/partners/old-rekber.png", bytes.NewReader([]byte("png")), 3, "image/png")
	_, _ = localStore.Upload(context.Background(), "platform/branding/old-logo.png", bytes.NewReader([]byte("png")), 3, "image/png")

	mustCreate(t, db, &models.Setting{Key: "rekber_logo_url", Value: "/storage/platform/partners/old-rekber.png"})
	mustCreate(t, db, &models.Setting{Key: "platform_logo_primary_url", Value: "/storage/platform/branding/old-logo.png"})
	mustCreate(t, db, &models.Setting{Key: "ads_client_id", Value: "ca-pub-0000000000000000"})
	// Legacy icon using unicode escape (no raw emoji in source) to exercise legacy auto-heal in applyFallbacks
	mustCreate(t, db, &models.Setting{Key: "rekber_template_physical", Value: "Halo \U0001f4e6 {rekber_wa_number}"})
	mustCreate(t, db, &models.Setting{Key: "aulaa_api_key", Value: "super-secret-9876"})

	w3SeedRBACRole(t, db, "finance", "finance:settings:manage")
	w3SeedRBACRole(t, db, "content", "monetization:google:manage")
	w3SeedRBACRole(t, db, "support", "support:tickets:read")

	superadmin := models.User{Name: "SA", Email: "sa@w6.test", Password: "x", PlatformRole: "superadmin"}
	financeStaff := models.User{Name: "Fin", Email: "fin@w6.test", Password: "x", PlatformRole: "finance"}
	monStaff := models.User{Name: "Mon", Email: "mon@w6.test", Password: "x", PlatformRole: "content"}
	supportStaff := models.User{Name: "Sup", Email: "sup@w6.test", Password: "x", PlatformRole: "support"}
	merchant := models.User{Name: "Mer", Email: "mer@w6.test", Password: "x", PlatformRole: "merchant"}
	for _, u := range []*models.User{&superadmin, &financeStaff, &monStaff, &supportStaff, &merchant} {
		mustCreate(t, db, u)
	}

	h := NewSettingHandler(db, localStore).WithConfig(cfg)
	var currentActor *models.User
	useActorIDOnly := false

	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		if currentActor != nil {
			if useActorIDOnly {
				c.Locals("user_id", currentActor.ID)
			} else {
				c.Locals("user", currentActor)
			}
		}
		return c.Next()
	})
	app.Get("/pub", h.PublicIndex)
	app.Get("/ads.txt", h.GetAdsTxt)
	app.Get("/admin", h.Index)
	app.Post("/admin", h.Store)
	app.Post("/rekber/reset", h.ResetRekberDefaults)
	app.Get("/monetization", h.GetMonetizationSettings)
	app.Post("/monetization", h.StoreMonetization)

	// PublicIndex + ETag 304 + legacy icon auto-heal + placeholder ads_client_id cleared
	resp, pubBody := w5DoReq(t, app, "GET", "/pub", "", nil)
	if resp.StatusCode != 200 || resp.Header.Get("ETag") == "" || strings.Contains(pubBody, "0000000000000000") {
		t.Fatalf("PublicIndex unexpected: code=%d etag=%q", resp.StatusCode, resp.Header.Get("ETag"))
	}
	if code, _ := w5Req(t, app, "GET", "/pub", "", map[string]string{"If-None-Match": resp.Header.Get("ETag")}); code != fiber.StatusNotModified {
		t.Fatalf("PublicIndex ETag match expected 304, got %d", code)
	}

	// GetAdsTxt unconfigured -> 404
	if code, _ := w5Req(t, app, "GET", "/ads.txt", "", nil); code != fiber.StatusNotFound {
		t.Fatalf("GetAdsTxt unconfigured expected 404, got %d", code)
	}

	// Index auth & RBAC scoping
	currentActor = nil
	if code, _ := w5Req(t, app, "GET", "/admin", "", nil); code != fiber.StatusUnauthorized {
		t.Fatalf("Index unauth expected 401, got %d", code)
	}
	currentActor = &merchant
	if code, _ := w5Req(t, app, "GET", "/admin", "", nil); code != fiber.StatusForbidden {
		t.Fatalf("Index merchant expected 403, got %d", code)
	}
	currentActor = &supportStaff
	if code, _ := w5Req(t, app, "GET", "/admin", "", nil); code != fiber.StatusForbidden {
		t.Fatalf("Index support without settings perm expected 403, got %d", code)
	}
	currentActor = &financeStaff
	useActorIDOnly = true // exercises resolveActor via Locals("user_id")
	code, finBody := w5Req(t, app, "GET", "/admin", "", nil)
	if code != 200 || !strings.Contains(finBody, "****9876") || strings.Contains(finBody, "ads_enabled") {
		t.Fatalf("Index finance scoped unexpected: %d %s", code, finBody)
	}
	useActorIDOnly = false
	currentActor = &monStaff
	code, monBody := w5Req(t, app, "GET", "/admin", "", nil)
	if code != 200 || !strings.Contains(monBody, "ads_enabled") || strings.Contains(monBody, "aulaa_api_key") {
		t.Fatalf("Index monetization scoped unexpected: %d %s", code, monBody)
	}

	// Store RBAC & validation matrix
	currentActor = nil
	if code, _ := w5Req(t, app, "POST", "/admin", `{}`, nil); code != fiber.StatusUnauthorized {
		t.Fatalf("Store unauth expected 401, got %d", code)
	}
	currentActor = &merchant
	if code, _ := w5Req(t, app, "POST", "/admin", `{}`, nil); code != fiber.StatusForbidden {
		t.Fatalf("Store merchant expected 403, got %d", code)
	}
	currentActor = &supportStaff
	if code, _ := w5Req(t, app, "POST", "/admin", `{}`, nil); code != fiber.StatusForbidden {
		t.Fatalf("Store support expected 403, got %d", code)
	}
	currentActor = &financeStaff
	if code, _ := w5Req(t, app, "POST", "/admin", `{"ads_enabled":"1"}`, nil); code != fiber.StatusForbidden {
		t.Fatalf("Store finance touching ads expected 403, got %d", code)
	}

	currentActor = &superadmin
	if code, _ := w5Req(t, app, "POST", "/admin", `{bad`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("Store bad json expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/admin", `{"unknown_secret_key":"1"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("Store disallowed key expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/admin", `{"aulaa_base_url":"http://127.0.0.1:1234"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("Store invalid aulaa_base_url expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/admin", `{"payment_system_mode":"alien_mode"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("Store invalid payment_system_mode expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/admin", `{"payment_qris_manual_image":"javascript:alert(1)"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("Store bad QRIS URL expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/admin", `{"payment_qris_manual_image":"/storage/../etc/passwd"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("Store traversal QRIS URL expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/admin", `{"payment_gateway_aulaa_enabled":"0","payment_manual_enabled":"0"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("Store both payment families off expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/admin", `{"payment_system_mode":"manual","payment_manual_qris_enabled":"0","payment_manual_bank_enabled":"0","payment_manual_ewallet_enabled":"0"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("Store all manual methods off expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/admin", `{"payment_system_mode":"manual","payment_manual_ewallet_enabled":"1","payment_ewallet_provider":"","payment_ewallet_number":"","payment_ewallet_holder":""}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("Store ewallet missing fields expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/admin", `{"payment_system_mode":"gateway_aulaa","payment_aulaa_channel_qris":"0","payment_aulaa_channel_va":"0","payment_aulaa_channel_ewallet":"0","payment_aulaa_channel_cc":"0"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("Store all aulaa channels off expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/admin", `{"ads_enabled":"maybe"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("Store invalid ads bool expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/admin", `{"ads_txt_content":"google.com, pub-0000000000000000, DIRECT"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("Store dummy ads_txt_content expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/admin", `{"ads_enabled":"1","ads_client_id":""}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("Store ads_enabled without client_id expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/admin", `{"ga_enabled":"1","ga_measurement_id":""}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("Store ga_enabled without measurement_id expected 400, got %d", code)
	}

	// Valid Store: hybrid->combined sync, masked secret preserved, legal_entity_name -> company_name sync, branding logo replaced (deletes old)
	code, body := w5Req(t, app, "POST", "/admin", `{
		"payment_system_mode": "hybrid",
		"payment_qris_manual_image": "/storage/platform/payments/qris/new.png?v=1",
		"payment_manual_ewallet_enabled": "1",
		"payment_ewallet_provider": "DANA",
		"payment_ewallet_number": "08123456789",
		"payment_ewallet_holder": "PT Catavor",
		"aulaa_api_key": "****9876",
		"legal_entity_name": "PT Catavor Nusantara",
		"platform_logo_primary_url": "/storage/platform/branding/new-logo.png"
	}`, nil)
	if code != 200 {
		t.Fatalf("Store valid combined expected 200, got %d body=%s", code, body)
	}
	// Verify masked secret was NOT overwritten with "****9876"
	var apiKeyRow models.Setting
	if err := db.Where("key = ?", "aulaa_api_key").First(&apiKeyRow).Error; err != nil || apiKeyRow.Value != "super-secret-9876" {
		t.Fatalf("masked secret should be preserved, got %q err=%v", apiKeyRow.Value, err)
	}

	// Switch to gateway_aulaa only and manual_qris via family toggles
	if code, body := w5Req(t, app, "POST", "/admin", `{"payment_gateway_aulaa_enabled":"1","payment_manual_enabled":"0"}`, nil); code != 200 {
		t.Fatalf("Store gateway family only expected 200, got %d %s", code, body)
	}
	if code, body := w5Req(t, app, "POST", "/admin", `{"payment_gateway_aulaa_enabled":"0","payment_manual_enabled":"1"}`, nil); code != 200 {
		t.Fatalf("Store manual family only expected 200, got %d %s", code, body)
	}
	if code, body := w5Req(t, app, "POST", "/admin", `{"payment_gateway_aulaa_enabled":"1","payment_manual_enabled":"1"}`, nil); code != 200 {
		t.Fatalf("Store both families expected 200, got %d %s", code, body)
	}

	// StoreMonetization & GetMonetizationSettings & GetAdsTxt fallback + explicit
	if code, _ := w5Req(t, app, "POST", "/monetization", `{bad`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("StoreMonetization bad json expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/monetization", `{"store_title":"Hack"}`, nil); code != fiber.StatusForbidden {
		t.Fatalf("StoreMonetization non-monetization key expected 403, got %d", code)
	}
	if code, body := w5Req(t, app, "POST", "/monetization", `{"ads_enabled":"1","ads_client_id":"ca-pub-1234567890123456","ga_enabled":"1","ga_measurement_id":"G-ABC1234567","":"ignored"}`, nil); code != 200 {
		t.Fatalf("StoreMonetization valid expected 200, got %d body=%s", code, body)
	}
	if code, body := w5Req(t, app, "GET", "/monetization", "", nil); code != 200 || !strings.Contains(body, "ca-pub-1234567890123456") {
		t.Fatalf("GetMonetizationSettings unexpected: %d %s", code, body)
	}
	if code, body := w5Req(t, app, "GET", "/ads.txt", "", nil); code != 200 || !strings.Contains(body, "pub-1234567890123456") {
		t.Fatalf("GetAdsTxt expected generated line, got %d %s", code, body)
	}
	// Clear ads_txt_content directly to test GetAdsTxt fallback from ads_client_id
	db.Where("key = ?", "ads_txt_content").Delete(&models.Setting{})
	if code, body := w5Req(t, app, "GET", "/ads.txt", "", nil); code != 200 || !strings.Contains(body, "pub-1234567890123456") {
		t.Fatalf("GetAdsTxt fallback from ads_client_id expected 200, got %d %s", code, body)
	}

	// ResetRekberDefaults: unauth 401, merchant 403, staff via user_id 200
	currentActor = nil
	if code, _ := w5Req(t, app, "POST", "/rekber/reset", `{}`, nil); code != fiber.StatusUnauthorized {
		t.Fatalf("ResetRekberDefaults unauth expected 401, got %d", code)
	}
	currentActor = &merchant
	if code, _ := w5Req(t, app, "POST", "/rekber/reset", `{}`, nil); code != fiber.StatusForbidden {
		t.Fatalf("ResetRekberDefaults merchant expected 403, got %d", code)
	}
	currentActor = &superadmin
	useActorIDOnly = true
	if code, body := w5Req(t, app, "POST", "/rekber/reset", `{}`, nil); code != 200 {
		t.Fatalf("ResetRekberDefaults superadmin expected 200, got %d %s", code, body)
	}
}

func TestW6_SettingHandler_PoliciesAuditAndAgreements(t *testing.T) {
	db := w6SetupSettingDB(t, "w6_set_pol")
	cfg := testCfg()

	admin := models.User{Name: "Pol Admin", Email: "pol-admin@w6.test", Password: "x", PlatformRole: "superadmin"}
	owner := models.User{Name: "Pol Owner", Email: "pol-owner@w6.test", Password: "x", PlatformRole: "merchant"}
	other := models.User{Name: "Pol Other", Email: "pol-other@w6.test", Password: "x", PlatformRole: "merchant"}
	for _, u := range []*models.User{&admin, &owner, &other} {
		mustCreate(t, db, u)
	}
	store := models.Store{UserID: owner.ID, Slug: "toko-pol-w6", StoreTitle: "Toko Pol W6"}
	mustCreate(t, db, &store)

	h := NewSettingHandler(db).WithConfig(cfg)
	var currentActor *models.User
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		if currentActor != nil {
			c.Locals("user", currentActor)
		}
		return c.Next()
	})
	app.Get("/policies", h.GetPolicies)
	app.Put("/policies", h.UpdatePolicy)
	app.Post("/policies/reset", h.ResetDefaultPolicies)
	app.Get("/policies/audit", h.GetPolicyAuditLogs)
	app.Post("/agreements", h.RecordAgreement)

	// GetPolicies hydrates defaults + acceptable_use <-> prohibited alias
	if code, body := w5Req(t, app, "GET", "/policies", "", nil); code != 200 || !strings.Contains(body, "terms") {
		t.Fatalf("GetPolicies expected 200, got %d", code)
	}

	// UpdatePolicy auth & validation matrix
	currentActor = nil
	if code, _ := w5Req(t, app, "PUT", "/policies", `{}`, nil); code != fiber.StatusUnauthorized {
		t.Fatalf("UpdatePolicy unauth expected 401, got %d", code)
	}
	currentActor = &owner
	if code, _ := w5Req(t, app, "PUT", "/policies", `{"type":"terms"}`, nil); code != fiber.StatusForbidden {
		t.Fatalf("UpdatePolicy merchant expected 403, got %d", code)
	}

	currentActor = &admin
	if code, _ := w5Req(t, app, "PUT", "/policies", `{bad`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("UpdatePolicy bad json expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", "/policies", `{"type":"unknown_pillar","title":"X"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("UpdatePolicy invalid type expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", "/policies", `{"type":"terms","title":"   "}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("UpdatePolicy blank title expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", "/policies", `{"type":"terms","title":"Syarat","sections":"not-an-object"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("UpdatePolicy invalid sections expected 400, got %d", code)
	}
	// > 50 articles rejected
	tooMany := database.PolicySectionData{Articles: make([]database.PolicyArticle, 51)}
	tooManyBytes, _ := json.Marshal(tooMany)
	if code, _ := w5Req(t, app, "PUT", "/policies", fmt.Sprintf(`{"type":"terms","title":"Syarat","sections":%s}`, string(tooManyBytes)), nil); code != fiber.StatusBadRequest {
		t.Fatalf("UpdatePolicy >50 articles expected 400, got %d", code)
	}
	// Valid sections with >30 highlights (clamped to 30) & empty content auto-builds markdown + strips javascript link
	hl := make([]string, 35)
	for i := range hl {
		hl[i] = fmt.Sprintf("Poin %d [Klik](java\tscript:alert(1))", i)
	}
	validSec := database.PolicySectionData{
		Category: "Legal",
		Badge:    "Resmi",
		IconKey:  "shield",
		Summary:  "Ringkasan [Aman](/privacy)",
		Articles: []database.PolicyArticle{{Number: "Pasal 1", Heading: "Ketentuan", Content: "Isi [Link](https://catavor.com)", Highlights: hl}},
	}
	validSecBytes, _ := json.Marshal(validSec)
	code, body := w5Req(t, app, "PUT", "/policies", fmt.Sprintf(`{"type":"terms","title":"Syarat W6","version":"","change_type":"weird","sections":%s}`, string(validSecBytes)), nil)
	if code != 200 || strings.Contains(body, "javascript:") {
		t.Fatalf("UpdatePolicy valid sections expected 200 safe, got %d body=%s", code, body)
	}

	// ResetDefaultPolicies: invalid type 400, single type 200, "all" 200
	if code, _ := w5Req(t, app, "POST", "/policies/reset", `{"type":"bogus"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("ResetDefaultPolicies bogus expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/policies/reset", `{"type":"terms"}`, nil); code != 200 {
		t.Fatalf("ResetDefaultPolicies terms expected 200, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/policies/reset", `{"type":"all"}`, nil); code != 200 {
		t.Fatalf("ResetDefaultPolicies all expected 200, got %d", code)
	}

	// GetPolicyAuditLogs: merchant 403, admin with page clamping & per_page clamping 200
	currentActor = &owner
	if code, _ := w5Req(t, app, "GET", "/policies/audit", "", nil); code != fiber.StatusForbidden {
		t.Fatalf("GetPolicyAuditLogs merchant expected 403, got %d", code)
	}
	currentActor = &admin
	if code, body := w5Req(t, app, "GET", "/policies/audit?page=99&per_page=500", "", nil); code != 200 || !strings.Contains(body, `"per_page":100`) {
		t.Fatalf("GetPolicyAuditLogs clamped expected 200 per_page=100, got %d body=%s", code, body)
	}

	// RecordAgreement: bad json 400, store_id=0 400, unauth with store_id 401, foreign merchant 403, valid owner 200, guest without store_id 200
	currentActor = nil
	if code, _ := w5Req(t, app, "POST", "/agreements", `{bad`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("RecordAgreement bad json expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/agreements", `{"store_id":0,"policy_type":"terms"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("RecordAgreement store_id=0 expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/agreements", fmt.Sprintf(`{"store_id":%d,"policy_type":"terms"}`, store.ID), nil); code != fiber.StatusUnauthorized {
		t.Fatalf("RecordAgreement unauth store expected 401, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/agreements", `{"policy_type":"privacy","policy_version":"v2.0","agreed_context":"checkout"}`, nil); code != 200 {
		t.Fatalf("RecordAgreement guest without store expected 200, got %d", code)
	}
	currentActor = &other
	if code, _ := w5Req(t, app, "POST", "/agreements", fmt.Sprintf(`{"store_id":%d,"policy_type":"terms"}`, store.ID), nil); code != fiber.StatusForbidden {
		t.Fatalf("RecordAgreement foreign owner expected 403, got %d", code)
	}
	currentActor = &owner
	if code, _ := w5Req(t, app, "POST", "/agreements", fmt.Sprintf(`{"store_id":%d,"policy_type":"terms","policy_version":"v2.0"}`, store.ID), nil); code != 200 {
		t.Fatalf("RecordAgreement owner expected 200, got %d", code)
	}
}
