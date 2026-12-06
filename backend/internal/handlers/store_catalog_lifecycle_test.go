package handlers

import (
	"encoding/json"
	"fmt"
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
		"store_name": "AB",
		"store_slug": "toko-valid-abc",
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
		"store_name": "Toko Valid",
		"store_slug": "ab",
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
		"store_name": "XY",
		"store_slug": "xy",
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

	// 4. Reserved slug -> 422 + field_errors.store_slug
	rReserved := call(t, app, "POST", "/user/stores/create", map[string]any{
		"store_name": "Katalog Admin",
		"store_slug": "admin",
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
		"store_name": "Toko Duplikat",
		"store_slug": st.Slug,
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

	// 6. Valid creation rotates session cookie to the newly created store
	rOK := call(t, app, "POST", "/user/stores/create", map[string]any{
		"store_name":  "Studio Kreatif Dua",
		"store_slug":  "studio-kreatif-dua",
		"store_theme": "emerald",
	})
	if rOK.Status != fiber.StatusOK {
		t.Fatalf("valid create status = %d, want 200; body=%s", rOK.Status, rOK.Raw)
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
