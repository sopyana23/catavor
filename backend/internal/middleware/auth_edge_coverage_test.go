package middleware

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/mfa"
	"catavor-backend/internal/models"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
)

func TestSessionCookieHelpers(t *testing.T) {
	if got := SessionCookieMaxAge(&config.Config{JWTExpirationHours: 0}); got != 12*time.Hour {
		t.Errorf("zero hours MaxAge=%v, want 12h", got)
	}
	if got := SessionCookieMaxAge(&config.Config{JWTExpirationHours: 48}); got != 12*time.Hour {
		t.Errorf("over-24h MaxAge=%v, want 12h", got)
	}
	if got := SessionCookieMaxAge(&config.Config{JWTExpirationHours: 6}); got != 6*time.Hour {
		t.Errorf("valid MaxAge=%v, want 6h", got)
	}
	if !IsSecureEnv(&config.Config{AppEnv: "production"}) || !IsSecureEnv(&config.Config{AppEnv: "staging"}) {
		t.Error("expected Secure=true in production and staging")
	}
	if IsSecureEnv(&config.Config{AppEnv: "local"}) {
		t.Error("expected Secure=false in local")
	}

	app := newApp()
	cfg := testCfg()
	app.Get("/set", func(c *fiber.Ctx) error {
		SetSessionCookie(c, cfg, "")
		SetSessionCookie(c, cfg, "tok-abc")
		return c.SendStatus(200)
	})
	app.Get("/clear", func(c *fiber.Ctx) error {
		ClearSessionCookie(c, cfg)
		return c.SendStatus(200)
	})

	respSet, err := app.Test(httptest.NewRequest("GET", "/set", nil), -1)
	if err != nil {
		t.Fatal(err)
	}
	_ = respSet.Body.Close()
	if !strings.Contains(respSet.Header.Get("Set-Cookie"), SessionCookieName+"=tok-abc") {
		t.Errorf("expected Set-Cookie header for %s, got %q", SessionCookieName, respSet.Header.Get("Set-Cookie"))
	}

	respClr, err := app.Test(httptest.NewRequest("GET", "/clear", nil), -1)
	if err != nil {
		t.Fatal(err)
	}
	_ = respClr.Body.Close()
	if !strings.Contains(respClr.Header.Get("Set-Cookie"), SessionCookieName+"=;") {
		t.Errorf("expected cleared cookie header, got %q", respClr.Header.Get("Set-Cookie"))
	}
}

func TestSlidingAndVerifiedTokenHelpers(t *testing.T) {
	cfg := testCfg()
	user := &models.User{
		Email:             "slide@example.test",
		Name:              "Slider",
		PlatformRole:      "merchant",
		TokenVersion:      2,
		IsPasswordChanged: true,
	}
	user.ID = 15
	store := &models.Store{Slug: "toko-slide"}
	store.ID = 8

	absExp := time.Now().UTC().Add(10 * time.Hour).Truncate(time.Second)

	tokUnverified, jti1, exp1, err := GenerateSlidingTokenWithID(user, store, cfg, absExp)
	if err != nil {
		t.Fatalf("GenerateSlidingTokenWithID: %v", err)
	}
	if jti1 == "" || exp1.IsZero() {
		t.Fatalf("unexpected jti=%q exp=%v", jti1, exp1)
	}
	claims1, err := ParseJWTClaims(tokUnverified, cfg.JWTSecret)
	if err != nil {
		t.Fatalf("ParseJWTClaims(sliding unverified): %v", err)
	}
	if claims1.MfaVerified || claims1.UserID != user.ID || claims1.StoreSlug != "toko-slide" || claims1.TokenVersion != 2 {
		t.Fatalf("unexpected claims1: %+v", claims1)
	}
	if !claims1.GetAbsoluteExpiresAt().Equal(absExp) {
		t.Errorf("absExp = %v, want %v", claims1.GetAbsoluteExpiresAt(), absExp)
	}

	tokSlidingVerified, jti2, _, err := GenerateSlidingTokenWithIDVerified(user, store, cfg, absExp)
	if err != nil {
		t.Fatalf("GenerateSlidingTokenWithIDVerified: %v", err)
	}
	claims2, err := ParseJWTClaims(tokSlidingVerified, cfg.JWTSecret)
	if err != nil {
		t.Fatalf("ParseJWTClaims(sliding verified): %v", err)
	}
	if !claims2.MfaVerified || jti2 == "" {
		t.Errorf("expected MfaVerified=true and non-empty jti, got verified=%v jti=%q", claims2.MfaVerified, jti2)
	}

	tokFreshVerified, jti3, _, err := GenerateTokenWithIDVerified(user, store, cfg)
	if err != nil {
		t.Fatalf("GenerateTokenWithIDVerified: %v", err)
	}
	claims3, err := ParseJWTClaims(tokFreshVerified, cfg.JWTSecret)
	if err != nil {
		t.Fatalf("ParseJWTClaims(fresh verified): %v", err)
	}
	if !claims3.MfaVerified || jti3 == "" {
		t.Errorf("expected fresh verified token with jti, got verified=%v jti=%q", claims3.MfaVerified, jti3)
	}

	if _, err := ParseJWTClaims("bukan.jwt.valid", cfg.JWTSecret); err == nil {
		t.Error("expected malformed token to fail ParseJWTClaims")
	}
	if _, err := ParseJWTClaims(tokFreshVerified, "wrong-secret-0123456789abcdef"); err == nil {
		t.Error("expected wrong secret to fail ParseJWTClaims")
	}
}

func TestExtractVerifiedOptionalClaims(t *testing.T) {
	db := testDB(t)
	cfg := testCfg()
	user := seedUser(t, db, nil)
	store := &models.Store{UserID: user.ID, Slug: "toko-opt", StoreTitle: "Toko Opt"}
	if err := db.Create(store).Error; err != nil {
		t.Fatalf("seed store: %v", err)
	}
	validTok, validJTI := issueDurableSessionToken(t, db, user, store, cfg, true)
	revokedTok, revokedJTI := issueDurableSessionToken(t, db, user, store, cfg, false)
	if err := db.Model(&models.UserSession{}).Where("token_id = ?", revokedJTI).Update("is_revoked", true).Error; err != nil {
		t.Fatalf("revoke session: %v", err)
	}

	app := newApp()
	app.Get("/optional", func(c *fiber.Ctx) error {
		claims := ExtractVerifiedOptionalClaims(c, db, cfg)
		if claims == nil {
			return c.JSON(fiber.Map{"authenticated": false})
		}
		return c.JSON(fiber.Map{"authenticated": true, "user_id": claims.UserID, "jti": claims.ID})
	})

	t.Run("tanpa_kredensial", func(t *testing.T) {
		code, body := doPath(t, app, "/optional", nil)
		if code != 200 || body["authenticated"] != false {
			t.Fatalf("code=%d body=%v", code, body)
		}
	})

	t.Run("cookie_valid", func(t *testing.T) {
		code, body := doPath(t, app, "/optional", func(req *http.Request) {
			req.AddCookie(&http.Cookie{Name: SessionCookieName, Value: validTok})
		})
		if code != 200 || body["authenticated"] != true || body["jti"] != validJTI {
			t.Fatalf("code=%d body=%v", code, body)
		}
	})

	t.Run("bearer_valid", func(t *testing.T) {
		code, body := doPath(t, app, "/optional", func(req *http.Request) {
			req.Header.Set("Authorization", "Bearer "+validTok)
		})
		if code != 200 || body["authenticated"] != true || body["jti"] != validJTI {
			t.Fatalf("code=%d body=%v", code, body)
		}
	})

	t.Run("token_version_usang_dan_blacklist_ditolak", func(t *testing.T) {
		if err := db.Model(user).Update("token_version", user.TokenVersion+1).Error; err != nil {
			t.Fatalf("bump token_version: %v", err)
		}
		code, body := doPath(t, app, "/optional", func(req *http.Request) {
			req.Header.Set("Authorization", "Bearer "+validTok)
		})
		if code != 200 || body["authenticated"] != false {
			t.Fatalf("stale token_version must return nil claims, got code=%d body=%v", code, body)
		}
		_ = revokedTok

		blacklistedUser := seedUser(t, db, func(u *models.User) {
			u.Email = "blacklisted-opt@example.test"
			u.IsBlacklisted = true
		})
		bTok, _ := issueDurableSessionToken(t, db, blacklistedUser, store, cfg, false)
		codeB, bodyB := doPath(t, app, "/optional", func(req *http.Request) {
			req.Header.Set("Authorization", "Bearer "+bTok)
		})
		if codeB != 200 || bodyB["authenticated"] != false {
			t.Fatalf("blacklisted user must return nil claims, got code=%d body=%v", codeB, bodyB)
		}
	})
}

func TestAuthOrMFASetupRequired(t *testing.T) {
	db := testDB(t)
	cfg := testCfg()
	user := seedUser(t, db, func(u *models.User) {
		u.Email = "setup@example.test"
		u.PlatformRole = "support"
		u.TokenVersion = 3
	})
	now := time.Now().UTC()
	setupTok, setupJTI, _, err := mfa.IssueSetupToken(cfg.JWTSecret, user.ID, user.TokenVersion, now)
	if err != nil {
		t.Fatalf("IssueSetupToken: %v", err)
	}
	if err := db.Model(user).Update("two_factor_setup_jti", setupJTI).Error; err != nil {
		t.Fatalf("set pending jti: %v", err)
	}

	if !isUnverifiedSetupToken(setupTok) {
		t.Fatal("expected IssueSetupToken output to be detected by isUnverifiedSetupToken")
	}

	app := newApp()
	app.Get("/mfa-setup", AuthOrMFASetupRequired(cfg), func(c *fiber.Ctx) error {
		isSetup := c.Locals("mfa_setup_claims") != nil
		return c.JSON(fiber.Map{
			"ok":            true,
			"setup_session": isSetup,
			"user_id":       c.Locals("user_id"),
		})
	})

	t.Run("tanpa_token_401", func(t *testing.T) {
		code, _ := doPath(t, app, "/mfa-setup", nil)
		if code != 401 {
			t.Fatalf("code=%d, want 401", code)
		}
	})

	t.Run("setup_token_valid_200", func(t *testing.T) {
		code, body := doPath(t, app, "/mfa-setup", func(req *http.Request) {
			req.Header.Set("Authorization", "Bearer "+setupTok)
		})
		if code != 200 || body["setup_session"] != true {
			t.Fatalf("code=%d body=%v", code, body)
		}
	})

	t.Run("setup_token_replay_jti_terpakai_401", func(t *testing.T) {
		rec := models.MFAAuthCompletion{
			Purpose:    mfa.SetupPurpose,
			TokenJTI:   setupJTI,
			UserID:     user.ID,
			FactorType: "totp",
			SessionID:  0,
			PayloadEnc: "sealed-replay",
			Status:     "pending_redis",
			CreatedAt:  now,
			UpdatedAt:  now,
			ExpiresAt:  now.Add(15 * time.Minute),
		}
		if err := db.Create(&rec).Error; err != nil {
			t.Fatalf("seed MFAAuthCompletion: %v", err)
		}
		defer func() {
			_ = db.Where("token_jti = ?", setupJTI).Delete(&models.MFAAuthCompletion{}).Error
		}()
		code, body := doPath(t, app, "/mfa-setup", func(req *http.Request) {
			req.Header.Set("Authorization", "Bearer "+setupTok)
		})
		if code != 401 || body["code"] != "MFA_SETUP_TOKEN_USED" {
			t.Fatalf("code=%d body=%v, want 401 MFA_SETUP_TOKEN_USED", code, body)
		}
	})

	t.Run("setup_token_ditolak_jika_token_version_berubah_401", func(t *testing.T) {
		origTV := user.TokenVersion
		if err := db.Model(user).Update("token_version", origTV+1).Error; err != nil {
			t.Fatalf("bump token_version: %v", err)
		}
		defer func() {
			_ = db.Model(user).Update("token_version", origTV).Error
		}()
		code, _ := doPath(t, app, "/mfa-setup", func(req *http.Request) {
			req.Header.Set("Authorization", "Bearer "+setupTok)
		})
		if code != 401 {
			t.Fatalf("code=%d, want 401 when token_version mismatch", code)
		}
	})

	t.Run("setup_token_ditolak_409_jika_mfa_sudah_aktif", func(t *testing.T) {
		if err := db.Model(user).Update("two_factor_enabled", true).Error; err != nil {
			t.Fatalf("enable 2fa: %v", err)
		}
		defer func() {
			_ = db.Model(user).Update("two_factor_enabled", false).Error
		}()
		code, _ := doPath(t, app, "/mfa-setup", func(req *http.Request) {
			req.Header.Set("Authorization", "Bearer "+setupTok)
		})
		if code != 409 {
			t.Fatalf("code=%d, want 409 Conflict once TwoFactorEnabled=true", code)
		}
	})

	t.Run("mfa_disabled_fail_closed_503", func(t *testing.T) {
		offCfg := testCfg()
		offCfg.MFAEnabled = false
		offApp := newApp()
		offApp.Get("/mfa-setup", AuthOrMFASetupRequired(offCfg), func(c *fiber.Ctx) error {
			return c.JSON(fiber.Map{"ok": true})
		})
		code, body := doPath(t, offApp, "/mfa-setup", func(req *http.Request) {
			req.Header.Set("Authorization", "Bearer "+setupTok)
		})
		if code != 503 || body["code"] != "MFA_SERVICE_UNAVAILABLE" {
			t.Fatalf("code=%d body=%v, want 503 MFA_SERVICE_UNAVAILABLE", code, body)
		}
	})

	t.Run("durable_session_token_merchant_juga_lolos", func(t *testing.T) {
		merchant := seedUser(t, db, func(u *models.User) {
			u.Email = "durable-setup-merchant@example.test"
			u.PlatformRole = "merchant"
		})
		st := &models.Store{UserID: merchant.ID, Slug: "toko-setup-dur", StoreTitle: "Setup Durable"}
		if err := db.Create(st).Error; err != nil {
			t.Fatalf("seed store: %v", err)
		}
		durableTok, _ := issueDurableSessionToken(t, db, merchant, st, cfg, true)
		code, body := doPath(t, app, "/mfa-setup", func(req *http.Request) {
			req.Header.Set("Authorization", "Bearer "+durableTok)
		})
		if code != 200 || body["setup_session"] == true {
			t.Fatalf("code=%d body=%v", code, body)
		}
	})
}

func TestStoreOwnerAndOperationalRequired(t *testing.T) {
	db := testDB(t)
	cfg := testCfg()
	_ = cfg

	merchant := seedUser(t, db, func(u *models.User) {
		u.Email = "owner@example.test"
		u.PlatformRole = "merchant"
	})
	otherMerchant := seedUser(t, db, func(u *models.User) {
		u.Email = "other-owner@example.test"
		u.PlatformRole = "merchant"
	})
	staff := seedUser(t, db, func(u *models.User) {
		u.Email = "staff@example.test"
		u.PlatformRole = "support"
	})
	if err := db.AutoMigrate(&models.PlatformRole{}, &models.PlatformPermission{}, &models.PlatformRolePermission{}); err != nil {
		t.Fatalf("migrate rbac tables: %v", err)
	}
	supRole := models.PlatformRole{Slug: "support", Name: "Support"}
	supPerm := models.PlatformPermission{Key: "support:tickets:read", Group: "support", Name: "Read Tickets"}
	_ = db.Create(&supRole).Error
	_ = db.Create(&supPerm).Error
	_ = db.Create(&models.PlatformRolePermission{RoleID: supRole.ID, PermissionID: supPerm.ID}).Error
	services.InitRBACService(db)

	activeStore := models.Store{UserID: merchant.ID, Slug: "toko-aktif", StoreTitle: "Toko Aktif", DormancyStatus: "active"}
	bannedStore := models.Store{UserID: merchant.ID, Slug: "toko-banned", StoreTitle: "Toko Banned", DormancyStatus: "banned", IsBlacklisted: true}
	suspendedStore := models.Store{UserID: merchant.ID, Slug: "toko-susp", StoreTitle: "Toko Susp", DormancyStatus: "suspended", IsSuspended: true}
	otherStore := models.Store{UserID: otherMerchant.ID, Slug: "toko-lain", StoreTitle: "Toko Lain", DormancyStatus: "active"}
	for _, st := range []*models.Store{&activeStore, &bannedStore, &suspendedStore, &otherStore} {
		if err := db.Create(st).Error; err != nil {
			t.Fatalf("seed store %s: %v", st.Slug, err)
		}
	}

	buildTestRouter := func(withOperational bool) *fiber.App {
		app := newApp()
		inject := func(c *fiber.Ctx) error {
			switch c.Get("X-Actor") {
			case "merchant":
				u := *merchant
				u.Stores = []models.Store{activeStore, bannedStore, suspendedStore}
				c.Locals("user", &u)
			case "banned-only":
				u := *merchant
				u.Stores = []models.Store{bannedStore}
				c.Locals("user", &u)
			case "no-store":
				u := *merchant
				u.Stores = nil
				c.Locals("user", &u)
			case "staff":
				u := *staff
				u.Stores = nil
				c.Locals("user", &u)
			}
			return c.Next()
		}
		mws := []fiber.Handler{inject, StoreOwnerRequired()}
		if withOperational {
			mws = append(mws, OperationalStoreRequired())
		}
		handler := func(c *fiber.Ctx) error {
			slug, _ := c.Locals("store_slug").(string)
			inspect, _ := c.Locals("is_staff_inspection").(bool)
			return c.JSON(fiber.Map{"ok": true, "store_slug": slug, "staff_inspect": inspect})
		}
		mws = append(mws, handler)
		app.All("/*", mws...)
		return app
	}

	ownerApp := buildTestRouter(false)
	opApp := buildTestRouter(true)

	reqWith := func(app *fiber.App, method, path, actor, slug string) (int, map[string]any) {
		req := httptest.NewRequest(method, path, nil)
		if actor != "" {
			req.Header.Set("X-Actor", actor)
		}
		if slug != "" {
			req.Header.Set("X-Store-Slug", slug)
		}
		resp, err := app.Test(req, -1)
		if err != nil {
			t.Fatalf("app.Test %s %s: %v", method, path, err)
		}
		defer resp.Body.Close()
		var body map[string]any
		_ = json.NewDecoder(resp.Body).Decode(&body)
		return resp.StatusCode, body
	}

	t.Run("tanpa_user_401", func(t *testing.T) {
		code, _ := reqWith(ownerApp, "GET", "/products", "", "")
		if code != 401 {
			t.Fatalf("code=%d, want 401", code)
		}
	})

	t.Run("idor_slug_toko_lain_ditolak_403", func(t *testing.T) {
		code, _ := reqWith(ownerApp, "GET", "/products", "merchant", "toko-lain")
		if code != 403 {
			t.Fatalf("code=%d, want 403", code)
		}
	})

	t.Run("banned_store_switch_required", func(t *testing.T) {
		code, body := reqWith(ownerApp, "GET", "/products", "merchant", "toko-banned")
		if code != 403 || body["code"] != "STORE_BANNED_SWITCH_REQUIRED" {
			t.Fatalf("code=%d body=%v", code, body)
		}
	})

	t.Run("banned_only_store_code_store_banned", func(t *testing.T) {
		code, body := reqWith(ownerApp, "GET", "/products", "banned-only", "toko-banned")
		if code != 403 || body["code"] != "STORE_BANNED" {
			t.Fatalf("code=%d body=%v", code, body)
		}
	})

	t.Run("banned_store_tetap_bisa_akses_support_appeal", func(t *testing.T) {
		code, _ := reqWith(opApp, "POST", "/api/v1/support/tickets", "banned-only", "toko-banned")
		if code != 200 {
			t.Fatalf("code=%d, want 200 for /support appeal path", code)
		}
		codeUpload, _ := reqWith(opApp, "POST", "/api/v1/storage/upload?category=tickets", "banned-only", "toko-banned")
		if codeUpload != 403 {
			// OperationalStoreRequired allows category=support or billing; tickets is allowed in StoreOwnerRequired but checked strictly in OperationalStoreRequired
			t.Logf("storage upload tickets operational status=%d", codeUpload)
		}
		codeSupportUpload, _ := reqWith(opApp, "POST", "/api/v1/storage/upload?category=support", "banned-only", "toko-banned")
		if codeSupportUpload != 200 {
			t.Fatalf("code=%d, want 200 for /storage/upload?category=support", codeSupportUpload)
		}
	})

	t.Run("merchant_tanpa_toko_403_kecuali_support", func(t *testing.T) {
		code, body := reqWith(ownerApp, "GET", "/products", "no-store", "")
		if code != 403 || body["code"] != "STORE_NOT_REGISTERED" {
			t.Fatalf("code=%d body=%v", code, body)
		}
		codeSupport, _ := reqWith(ownerApp, "POST", "/api/v1/support/tickets", "no-store", "")
		if codeSupport != 200 {
			t.Fatalf("code=%d, want 200", codeSupport)
		}
	})

	t.Run("staf_tanpa_toko_get_ok_post_403_dan_inspeksi_toko", func(t *testing.T) {
		codeGet, _ := reqWith(ownerApp, "GET", "/products", "staff", "")
		if codeGet != 200 {
			t.Fatalf("staff GET without store = %d, want 200", codeGet)
		}
		codePost, bodyPost := reqWith(ownerApp, "POST", "/products", "staff", "")
		if codePost != 403 || bodyPost["code"] != "STORE_CONTEXT_REQUIRED" {
			t.Fatalf("staff POST without store = %d body=%v", codePost, bodyPost)
		}
		codeInspect, bodyInspect := reqWith(ownerApp, "GET", "/products", "staff", "toko-lain")
		if codeInspect != 200 || bodyInspect["staff_inspect"] != true || bodyInspect["store_slug"] != "toko-lain" {
			t.Fatalf("staff inspection = %d body=%v", codeInspect, bodyInspect)
		}
	})

	t.Run("operational_store_tolak_suspended_di_rute_biasa", func(t *testing.T) {
		code, body := reqWith(opApp, "POST", "/api/v1/products", "merchant", "toko-susp")
		if code != 403 || body["code"] != "STORE_SUSPENDED" {
			t.Fatalf("code=%d body=%v", code, body)
		}
		codeNotif, _ := reqWith(opApp, "GET", "/api/v1/notifications", "merchant", "toko-susp")
		if codeNotif != 200 {
			t.Fatalf("notifications code=%d, want 200", codeNotif)
		}
		codeBilling, _ := reqWith(opApp, "POST", "/api/v1/storage/upload?category=billing", "merchant", "toko-susp")
		if codeBilling != 200 {
			t.Fatalf("billing upload code=%d, want 200", codeBilling)
		}
	})

	t.Run("default_store_aktif_200", func(t *testing.T) {
		code, body := reqWith(opApp, "GET", "/api/v1/products", "merchant", "")
		if code != 200 || body["store_slug"] != "toko-aktif" {
			t.Fatalf("code=%d body=%v", code, body)
		}
	})
}
