package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/database"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
)

func TestCreateStore_ValidationFieldErrorsAndSessionRotation(t *testing.T) {
	db := newTestDB(t)
	if err := db.AutoMigrate(&models.BlacklistedSlug{}, &models.UserSession{}, &models.ActivityLog{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	u, st := merchantFixtures(t, db)
	cfg := testCfg()
	tok, tokID, exp, err := middleware.GenerateTokenWithOptions(u, st, cfg, middleware.TokenOptions{})
	if err != nil {
		t.Fatalf("generate token: %v", err)
	}
	mustCreate(t, db, &models.UserSession{
		UserID: u.ID, TokenID: tokID, IPAddress: "127.0.0.1", ExpiresAt: exp, LastActiveAt: time.Now().UTC(),
	})

	sh := NewStoreHandler(db, cfg)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Post("/user/stores/create", func(c *fiber.Ctx) error {
		claims, _ := middleware.ParseJWTClaims(tok, cfg.JWTSecret)
		c.Locals("user", u)
		c.Locals("claims", claims)
		return c.Next()
	}, sh.CreateStore)

	// 1. Store name < 3 chars even with valid slug -> 422 + field_errors.store_name
	rShortName := call(t, app, "POST", "/user/stores/create", map[string]any{
		"store_name":      "AB",
		"store_slug":      "toko-valid-abc",
		"whatsapp_number": "081234567890",
	})
	if rShortName.Status != fiber.StatusUnprocessableEntity {
		t.Fatalf("short store_name status = %d, want 422; body=%s", rShortName.Status, rShortName.Raw)
	}
	var shortNameBody struct {
		Success     bool              `json:"success"`
		Message     string            `json:"message"`
		FieldErrors map[string]string `json:"field_errors"`
	}
	_ = json.Unmarshal([]byte(rShortName.Raw), &shortNameBody)
	if shortNameBody.FieldErrors["store_name"] == "" {
		t.Fatalf("expected field_errors.store_name for <3 char title, got %+v", shortNameBody)
	}

	// 2. Store slug < 3 chars with valid name -> 422 + field_errors.store_slug
	rShortSlug := call(t, app, "POST", "/user/stores/create", map[string]any{
		"store_name":      "Toko Valid",
		"store_slug":      "ab",
		"whatsapp_number": "081234567890",
	})
	if rShortSlug.Status != fiber.StatusUnprocessableEntity {
		t.Fatalf("short store_slug status = %d, want 422; body=%s", rShortSlug.Status, rShortSlug.Raw)
	}
	var shortSlugBody struct {
		FieldErrors map[string]string `json:"field_errors"`
	}
	_ = json.Unmarshal([]byte(rShortSlug.Raw), &shortSlugBody)
	if shortSlugBody.FieldErrors["store_slug"] == "" {
		t.Fatalf("expected field_errors.store_slug for <3 char slug, got %+v", shortSlugBody)
	}

	// 3. Both < 3 chars -> 422 + both field_errors
	rBothShort := call(t, app, "POST", "/user/stores/create", map[string]any{
		"store_name":      "XY",
		"store_slug":      "xy",
		"whatsapp_number": "081234567890",
	})
	if rBothShort.Status != fiber.StatusUnprocessableEntity {
		t.Fatalf("both short status = %d, want 422; body=%s", rBothShort.Status, rBothShort.Raw)
	}
	var bothShortBody struct {
		FieldErrors map[string]string `json:"field_errors"`
	}
	_ = json.Unmarshal([]byte(rBothShort.Raw), &bothShortBody)
	if bothShortBody.FieldErrors["store_name"] == "" || bothShortBody.FieldErrors["store_slug"] == "" {
		t.Fatalf("expected both store_name & store_slug field_errors, got %+v", bothShortBody)
	}

	// 3b. Missing or invalid WhatsApp number -> 422 + field_errors.whatsapp_number
	rNoWA := call(t, app, "POST", "/user/stores/create", map[string]any{
		"store_name": "Toko Tanpa WA",
		"store_slug": "toko-tanpa-wa",
	})
	if rNoWA.Status != fiber.StatusUnprocessableEntity {
		t.Fatalf("missing whatsapp_number status = %d, want 422; body=%s", rNoWA.Status, rNoWA.Raw)
	}
	var noWABody struct {
		FieldErrors map[string]string `json:"field_errors"`
	}
	_ = json.Unmarshal([]byte(rNoWA.Raw), &noWABody)
	if noWABody.FieldErrors["whatsapp_number"] == "" {
		t.Fatalf("expected field_errors.whatsapp_number when empty, got %+v", noWABody)
	}

	rBadWA := call(t, app, "POST", "/user/stores/create", map[string]any{
		"store_name":      "Toko WA Pendek",
		"store_slug":      "toko-wa-pendek",
		"whatsapp_number": "08123",
	})
	if rBadWA.Status != fiber.StatusUnprocessableEntity {
		t.Fatalf("invalid whatsapp_number status = %d, want 422; body=%s", rBadWA.Status, rBadWA.Raw)
	}

	// 4. Reserved slug -> 422 + field_errors.store_slug
	rReserved := call(t, app, "POST", "/user/stores/create", map[string]any{
		"store_name":      "Katalog Admin",
		"store_slug":      "admin",
		"whatsapp_number": "081234567890",
	})
	if rReserved.Status != fiber.StatusUnprocessableEntity {
		t.Fatalf("reserved slug status = %d, want 422; body=%s", rReserved.Status, rReserved.Raw)
	}
	var reservedBody struct {
		FieldErrors map[string]string `json:"field_errors"`
	}
	_ = json.Unmarshal([]byte(rReserved.Raw), &reservedBody)
	if reservedBody.FieldErrors["store_slug"] == "" {
		t.Fatalf("expected field_errors.store_slug for reserved slug, got %+v", reservedBody)
	}

	// 5. Duplicate slug -> 422 + field_errors.store_slug
	rDup := call(t, app, "POST", "/user/stores/create", map[string]any{
		"store_name":      "Toko Duplikat",
		"store_slug":      st.Slug,
		"whatsapp_number": "081234567890",
	})
	if rDup.Status != fiber.StatusUnprocessableEntity {
		t.Fatalf("duplicate slug status = %d, want 422; body=%s", rDup.Status, rDup.Raw)
	}
	var dupBody struct {
		FieldErrors map[string]string `json:"field_errors"`
	}
	_ = json.Unmarshal([]byte(rDup.Raw), &dupBody)
	if dupBody.FieldErrors["store_slug"] == "" {
		t.Fatalf("expected field_errors.store_slug for duplicate slug, got %+v", dupBody)
	}

	// 6. Valid creation rotates session cookie, normalizes WA (08.. -> 62..), and allows reusing an existing WA number non-uniquely
	rOK := call(t, app, "POST", "/user/stores/create", map[string]any{
		"store_name":      "Studio Kreatif Dua",
		"store_slug":      "studio-kreatif-dua",
		"store_theme":     "emerald",
		"whatsapp_number": "0812-3456-7890",
	})
	if rOK.Status != fiber.StatusOK {
		t.Fatalf("valid create status = %d, want 200; body=%s", rOK.Status, rOK.Raw)
	}
	var createdStore models.Store
	if err := db.Where("slug = ?", "studio-kreatif-dua").First(&createdStore).Error; err != nil {
		t.Fatalf("load created store: %v", err)
	}
	if createdStore.WhatsappNumber != "6281234567890" {
		t.Fatalf("expected normalized whatsapp_number 6281234567890, got %q", createdStore.WhatsappNumber)
	}
	rotatedTok := extractSessionCookieFromHeaders(rOK.Headers)
	if rotatedTok == "" {
		t.Fatalf("expected rotated session cookie after CreateStore")
	}
	newClaims, err := middleware.ParseJWTClaims(rotatedTok, cfg.JWTSecret)
	if err != nil {
		t.Fatalf("parse rotated token: %v", err)
	}
	if newClaims.StoreSlug != "studio-kreatif-dua" || newClaims.StoreID == 0 || newClaims.StoreID == st.ID {
		t.Fatalf("expected rotated JWT pinned to studio-kreatif-dua, got slug=%q id=%d", newClaims.StoreSlug, newClaims.StoreID)
	}

	// 7. Create a 3rd catalog reusing the exact same WA number (non-unique) using the rotated active session
	appReuse := fiber.New(fiber.Config{DisableStartupMessage: true})
	appReuse.Post("/user/stores/create", func(c *fiber.Ctx) error {
		c.Locals("user", u)
		c.Locals("claims", newClaims)
		return c.Next()
	}, sh.CreateStore)
	rReuse := call(t, appReuse, "POST", "/user/stores/create", map[string]any{
		"store_name":      "Studio Kreatif Tiga",
		"store_slug":      "studio-kreatif-tiga",
		"whatsapp_number": "+62 812 3456 7890",
	})
	if rReuse.Status != fiber.StatusOK {
		t.Fatalf("reusing same whatsapp_number across catalogs must succeed, got %d: %s", rReuse.Status, rReuse.Raw)
	}
	var thirdStore models.Store
	if err := db.Where("slug = ?", "studio-kreatif-tiga").First(&thirdStore).Error; err != nil {
		t.Fatalf("load third store: %v", err)
	}
	if thirdStore.WhatsappNumber != "6281234567890" {
		t.Fatalf("expected normalized shared WA 6281234567890, got %q", thirdStore.WhatsappNumber)
	}
}

func TestRotateStoreContextSession_UnboundZeroStoreVerify(t *testing.T) {
	db := newTestDB(t)
	prevDB := database.DB
	database.DB = db
	defer func() { database.DB = prevDB }()

	if err := db.AutoMigrate(&models.UserSession{}, &models.PlatformRole{}, &models.PlatformRolePermission{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	owner := models.User{
		Name:              "Zero Store Owner",
		Email:             "zero-store@catavor.test",
		HasCustomPassword: true,
		TokenVersion:      1,
	}
	if err := owner.SetPassword("StrongPass!2026"); err != nil {
		t.Fatalf("set password: %v", err)
	}
	mustCreate(t, db, &owner)

	cfg := testCfg()
	tok, activeJTI, exp, err := middleware.GenerateTokenWithID(&owner, nil, cfg)
	if err != nil {
		t.Fatalf("generate token: %v", err)
	}
	if _, err := services.CreateDurableUserSession(db, owner.ID, activeJTI, exp, "127.0.0.1", "test-ua"); err != nil {
		t.Fatalf("create session: %v", err)
	}

	sh := NewStoreHandler(db, cfg)
	ah := NewAuthHandler(cfg, db)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	authGrp := app.Group("/api", middleware.AuthRequired(cfg))
	authGrp.Post("/test-rotate-nil", func(c *fiber.Ctx) error {
		u := c.Locals("user").(*models.User)
		newTok, err := sh.rotateStoreContextSession(c, u, nil, cfg)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(fiber.Map{"rotated": newTok != ""})
	})
	authGrp.Get("/auth/verify", ah.VerifyToken)

	reqRot := httptest.NewRequest("POST", "/api/test-rotate-nil", nil)
	reqRot.AddCookie(&http.Cookie{Name: middleware.SessionCookieName, Value: tok})
	resRot, err := app.Test(reqRot, 10000)
	if err != nil {
		t.Fatalf("rotate request failed: %v", err)
	}
	_ = resRot.Body.Close()
	if resRot.StatusCode != fiber.StatusOK {
		t.Fatalf("rotate nil status = %d, want 200", resRot.StatusCode)
	}
	newTok := extractSessionCookieFromHeaders(resRot.Header)
	if newTok == "" {
		t.Fatalf("expected rotated session cookie")
	}
	claims, err := middleware.ParseJWTClaims(newTok, cfg.JWTSecret)
	if err != nil || claims.StoreSlug != "" || claims.StoreID != 0 {
		t.Fatalf("expected unbound claims, got %+v (err=%v)", claims, err)
	}

	reqVer := httptest.NewRequest("GET", "/api/auth/verify", nil)
	reqVer.AddCookie(&http.Cookie{Name: middleware.SessionCookieName, Value: newTok})
	resVer, err := app.Test(reqVer, 10000)
	if err != nil {
		t.Fatalf("verify request failed: %v", err)
	}
	var verifyBody struct {
		Success bool  `json:"success"`
		Valid   bool  `json:"valid"`
		Stores  []any `json:"stores"`
	}
	_ = json.NewDecoder(resVer.Body).Decode(&verifyBody)
	_ = resVer.Body.Close()
	if resVer.StatusCode != fiber.StatusOK || !verifyBody.Success || !verifyBody.Valid || len(verifyBody.Stores) != 0 {
		t.Fatalf("expected 200 valid 0-store verify response, got status=%d body=%+v", resVer.StatusCode, verifyBody)
	}
}

func TestDeleteStore_ActiveVsInactiveSessionRotationAndVerify_Postgres(t *testing.T) {
	pgDB := openDisposablePostgres(t)
	prevDB := database.DB
	database.DB = pgDB
	defer func() { database.DB = prevDB }()

	owner := models.User{
		Name:              "Lifecycle Owner",
		Email:             fmt.Sprintf("lifecycle-owner-%d@catavor.test", time.Now().UnixNano()),
		HasCustomPassword: true,
		TokenVersion:      1,
	}
	if err := owner.SetPassword("StrongPass!2026"); err != nil {
		t.Fatalf("set password: %v", err)
	}
	if err := pgDB.Create(&owner).Error; err != nil {
		t.Fatalf("create owner: %v", err)
	}

	suffix := time.Now().UnixNano() % 100000
	slugA := fmt.Sprintf("katalog-alpha-%d", suffix)
	slugB := fmt.Sprintf("katalog-beta-%d", suffix)
	slugC := fmt.Sprintf("katalog-gamma-%d", suffix)
	stA := models.Store{UserID: owner.ID, Slug: slugA, StoreTitle: "Katalog Alpha", Plan: "free", DormancyStatus: "active"}
	stB := models.Store{UserID: owner.ID, Slug: slugB, StoreTitle: "Katalog Beta", Plan: "free", DormancyStatus: "active"}
	stC := models.Store{UserID: owner.ID, Slug: slugC, StoreTitle: "Katalog Gamma", Plan: "free", DormancyStatus: "active"}
	for _, st := range []*models.Store{&stA, &stB, &stC} {
		if err := pgDB.Create(st).Error; err != nil {
			t.Fatalf("create store %s: %v", st.Slug, err)
		}
	}

	cfg := testCfg()
	tok, activeJTI, exp, err := middleware.GenerateTokenWithID(&owner, &stA, cfg)
	if err != nil {
		t.Fatalf("generate token: %v", err)
	}
	if _, err := services.CreateDurableUserSession(pgDB, owner.ID, activeJTI, exp, "127.0.0.1", "test-ua"); err != nil {
		t.Fatalf("create session: %v", err)
	}

	sh := NewStoreHandler(pgDB, cfg)
	ah := NewAuthHandler(cfg, pgDB)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	authGrp := app.Group("/api", middleware.AuthRequired(cfg))
	authGrp.Delete("/stores/:id", sh.DeleteStore)
	authGrp.Get("/auth/verify", ah.VerifyToken)
	authGrp.Get("/user/stores", sh.GetMyStores)

	doAuthedReq := func(method, target, cookieTok, body string) *http.Response {
		req := httptest.NewRequest(method, target, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Accept", "application/json")
		req.AddCookie(&http.Cookie{Name: middleware.SessionCookieName, Value: cookieTok})
		res, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("%s %s failed: %v", method, target, err)
		}
		return res
	}

	// 1. Delete NON-active store C while pinned to A -> chooser_required=false and rotated JWT keeps StoreSlug=slugA
	resDelC := doAuthedReq("DELETE", fmt.Sprintf("/api/stores/%d", stC.ID), tok, fmt.Sprintf(`{"confirm_slug":"%s","password":"StrongPass!2026"}`, slugC))
	var bodyDelC map[string]any
	_ = json.NewDecoder(resDelC.Body).Decode(&bodyDelC)
	_ = resDelC.Body.Close()
	if resDelC.StatusCode != fiber.StatusOK || bodyDelC["success"] != true {
		t.Fatalf("delete non-active store C failed: status=%d body=%v", resDelC.StatusCode, bodyDelC)
	}
	if bodyDelC["chooser_required"] != false {
		t.Fatalf("expected chooser_required=false when deleting non-active store, got %v", bodyDelC["chooser_required"])
	}
	tokAfterC := extractSessionCookieFromHeaders(resDelC.Header)
	if tokAfterC == "" {
		t.Fatalf("expected rotated session cookie after deleting C")
	}
	claimsAfterC, err := middleware.ParseJWTClaims(tokAfterC, cfg.JWTSecret)
	if err != nil || claimsAfterC.StoreSlug != slugA || claimsAfterC.StoreID != stA.ID {
		t.Fatalf("expected JWT to stay pinned to %s, got %+v (err=%v)", slugA, claimsAfterC, err)
	}

	// 2. Delete ACTIVE store A (1 remaining store B) -> chooser_required=true, rotated JWT unbound (StoreSlug=="", StoreID==0)
	resDelA := doAuthedReq("DELETE", fmt.Sprintf("/api/stores/%d", stA.ID), tokAfterC, fmt.Sprintf(`{"confirm_slug":"%s","password":"StrongPass!2026"}`, slugA))
	var bodyDelA map[string]any
	_ = json.NewDecoder(resDelA.Body).Decode(&bodyDelA)
	_ = resDelA.Body.Close()
	if resDelA.StatusCode != fiber.StatusOK || bodyDelA["success"] != true {
		t.Fatalf("delete active store A failed: status=%d body=%v", resDelA.StatusCode, bodyDelA)
	}
	if bodyDelA["session_rotated"] != true || bodyDelA["authenticated"] != true || bodyDelA["chooser_required"] != true {
		t.Fatalf("unexpected delete active store A flags: %v", bodyDelA)
	}
	tokAfterA := extractSessionCookieFromHeaders(resDelA.Header)
	if tokAfterA == "" {
		t.Fatalf("expected rotated session cookie after deleting active store A")
	}
	claimsAfterA, err := middleware.ParseJWTClaims(tokAfterA, cfg.JWTSecret)
	if err != nil {
		t.Fatalf("parse claims after deleting A: %v", err)
	}
	if claimsAfterA.StoreSlug != "" || claimsAfterA.StoreID != 0 {
		t.Fatalf("expected unbound JWT claims after deleting active store, got slug=%q id=%d", claimsAfterA.StoreSlug, claimsAfterA.StoreID)
	}

	// Subsequent /api/auth/verify with unbound rotated cookie MUST stay authenticated (200 OK)
	resVerify1 := doAuthedReq("GET", "/api/auth/verify", tokAfterA, "")
	if resVerify1.StatusCode != fiber.StatusOK {
		t.Fatalf("/api/auth/verify after deleting active store A = %d, want 200", resVerify1.StatusCode)
	}
	_ = resVerify1.Body.Close()

	// 3. Delete last remaining store B (0 stores left) -> session stays authenticated (200 OK), verify returns empty stores list
	resDelB := doAuthedReq("DELETE", fmt.Sprintf("/api/stores/%d", stB.ID), tokAfterA, fmt.Sprintf(`{"confirm_slug":"%s","password":"StrongPass!2026"}`, slugB))
	var bodyDelB map[string]any
	_ = json.NewDecoder(resDelB.Body).Decode(&bodyDelB)
	_ = resDelB.Body.Close()
	if resDelB.StatusCode != fiber.StatusOK || bodyDelB["success"] != true || bodyDelB["remaining_count"] != float64(0) {
		t.Fatalf("delete last store B failed: status=%d body=%v", resDelB.StatusCode, bodyDelB)
	}
	tokAfterB := extractSessionCookieFromHeaders(resDelB.Header)
	if tokAfterB == "" {
		t.Fatalf("expected rotated session cookie after deleting last store B")
	}
	resVerify0 := doAuthedReq("GET", "/api/auth/verify", tokAfterB, "")
	var verify0Body struct {
		Success bool  `json:"success"`
		Valid   bool  `json:"valid"`
		Stores  []any `json:"stores"`
	}
	_ = json.NewDecoder(resVerify0.Body).Decode(&verify0Body)
	_ = resVerify0.Body.Close()
	if resVerify0.StatusCode != fiber.StatusOK || !verify0Body.Success || !verify0Body.Valid || len(verify0Body.Stores) != 0 {
		t.Fatalf("expected 200 valid 0-store session after deleting last store, got status=%d body=%+v", resVerify0.StatusCode, verify0Body)
	}
}

func TestRegister_MandatoryNonUniqueWhatsAppAndImmediateItemCreation(t *testing.T) {
	db := newTestDB(t)
	prevDB := database.DB
	database.DB = db
	defer func() { database.DB = prevDB }()

	if err := db.AutoMigrate(
		&models.UserSession{},
		&models.PlatformRole{},
		&models.PlatformRolePermission{},
		&models.BlacklistedSlug{},
		&models.Product{},
		&models.SubscriptionPlan{},
		&models.Notification{},
		&models.ActivityLog{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	db.Create(&models.SubscriptionPlan{
		Code:             "free",
		Name:             "Gratis",
		MaxItems:         15,
		StorageLimitBytes: 100 * 1024 * 1024,
		MaxImagesPerItem: 5,
		IsActive:         true,
	})

	cfg := testCfg()
	authH := NewAuthHandler(cfg, db)
	prodH := NewProductHandler(cfg, db)

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Post("/api/auth/register", authH.Register)
	app.Post("/api/products", func(c *fiber.Ctx) error {
		slug := c.Get("X-Store-Slug")
		var st models.Store
		if err := db.Where("slug = ?", slug).First(&st).Error; err != nil {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"success": false})
		}
		var u models.User
		_ = db.First(&u, st.UserID).Error
		c.Locals("user", &u)
		c.Locals("store", &st)
		return c.Next()
	}, prodH.Store)

	grt1, err := authH.IssueGoogleRegistrationToken("wa-owner-1@catavor.test", "gid-wa-1")
	if err != nil {
		t.Fatalf("issue grt1: %v", err)
	}

	// 1. Register without whatsapp_number -> 422 + field_errors.whatsapp_number
	rMissing := call(t, app, "POST", "/api/auth/register", map[string]any{
		"name":                      "Owner Satu",
		"email":                     "wa-owner-1@catavor.test",
		"google_id":                 "gid-wa-1",
		"google_registration_token": grt1,
		"store_name":                "Toko WA Satu",
		"store_slug":                "toko-wa-satu",
	})
	if rMissing.Status != fiber.StatusUnprocessableEntity {
		t.Fatalf("register missing WA = %d, want 422; body=%s", rMissing.Status, rMissing.Raw)
	}
	var missingBody struct {
		FieldErrors map[string]string `json:"field_errors"`
	}
	_ = json.Unmarshal([]byte(rMissing.Raw), &missingBody)
	if missingBody.FieldErrors["whatsapp_number"] == "" {
		t.Fatalf("expected field_errors.whatsapp_number, got %+v", missingBody)
	}

	// 2. Register with invalid short whatsapp_number -> 422
	rBad := call(t, app, "POST", "/api/auth/register", map[string]any{
		"name":                      "Owner Satu",
		"email":                     "wa-owner-1@catavor.test",
		"google_id":                 "gid-wa-1",
		"google_registration_token": grt1,
		"store_name":                "Toko WA Satu",
		"store_slug":                "toko-wa-satu",
		"whatsapp_number":           "08123",
	})
	if rBad.Status != fiber.StatusUnprocessableEntity {
		t.Fatalf("register short WA = %d, want 422; body=%s", rBad.Status, rBad.Raw)
	}

	// 3. Register account #1 with formatted local WA -> 200 & normalized to 6281234567890
	rOK1 := call(t, app, "POST", "/api/auth/register", map[string]any{
		"name":                      "Owner Satu",
		"email":                     "wa-owner-1@catavor.test",
		"google_id":                 "gid-wa-1",
		"google_registration_token": grt1,
		"store_name":                "Toko WA Satu",
		"store_slug":                "toko-wa-satu",
		"whatsapp_number":           "0812-3456-7890",
	})
	if rOK1.Status != fiber.StatusOK && rOK1.Status != fiber.StatusCreated {
		t.Fatalf("register account 1 failed: %d; body=%s", rOK1.Status, rOK1.Raw)
	}
	var st1 models.Store
	if err := db.Where("slug = ?", "toko-wa-satu").First(&st1).Error; err != nil {
		t.Fatalf("load st1: %v", err)
	}
	if st1.WhatsappNumber != "6281234567890" {
		t.Fatalf("expected normalized WA 6281234567890, got %q", st1.WhatsappNumber)
	}

	// 4. Register account #2 with the EXACT SAME WA number -> must succeed (non-unique across catalogs)
	grt2, err := authH.IssueGoogleRegistrationToken("wa-owner-2@catavor.test", "gid-wa-2")
	if err != nil {
		t.Fatalf("issue grt2: %v", err)
	}
	rOK2 := call(t, app, "POST", "/api/auth/register", map[string]any{
		"name":                      "Owner Dua",
		"email":                     "wa-owner-2@catavor.test",
		"google_id":                 "gid-wa-2",
		"google_registration_token": grt2,
		"store_name":                "Toko WA Dua",
		"store_slug":                "toko-wa-dua",
		"whatsapp_number":           "+62 812 3456 7890",
	})
	if rOK2.Status != fiber.StatusOK && rOK2.Status != fiber.StatusCreated {
		t.Fatalf("register account 2 with shared WA must succeed, got %d; body=%s", rOK2.Status, rOK2.Raw)
	}

	// 5. Immediately create a product with WA direct & Rekber enabled WITHOUT editing store profile first -> must succeed
	prodPayload, _ := json.Marshal(map[string]any{
		"name":         "Kopi Arabika Gayo 250g",
		"product_type": "physical",
		"price":        85000,
		"description":  "Roasting medium freshly brewed.",
		"attributes": map[string]any{
			"enable_wa_direct": true,
			"enable_wa_rekber": true,
		},
	})
	prodReq := httptest.NewRequest(http.MethodPost, "/api/products", bytes.NewReader(prodPayload))
	prodReq.Header.Set("Content-Type", "application/json")
	prodReq.Header.Set("X-Store-Slug", "toko-wa-satu")
	prodResp, err := app.Test(prodReq, 10000)
	if err != nil {
		t.Fatalf("create product after register: %v", err)
	}
	defer prodResp.Body.Close()
	if prodResp.StatusCode != fiber.StatusCreated && prodResp.StatusCode != fiber.StatusOK {
		raw, _ := io.ReadAll(prodResp.Body)
		t.Fatalf("expected immediate product creation with WA channels to succeed after register, got %d: %s", prodResp.StatusCode, string(raw))
	}
}
