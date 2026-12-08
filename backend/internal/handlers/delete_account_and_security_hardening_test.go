package handlers

import (
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
)

func TestDeleteAccount_SecurityGuards_And_MFAStepUp(t *testing.T) {
	prevCfg := config.AppConfig
	cfg := testCfg()
	cfg.MFAEnabled = true
	cfg.MFAEncryptionKey = "del-account-hardening-mfa-encryption-key-32bytes"
	config.AppConfig = cfg
	defer func() { config.AppConfig = prevCfg }()

	db := newTestDB(t)
	h := NewAuthHandler(cfg, db)

	// 1. db == nil -> 503
	t.Run("nil_db_returns_503", func(t *testing.T) {
		nilHandler := NewAuthHandler(cfg, nil)
		app := fiber.New()
		app.Delete("/account", nilHandler.DeleteAccount)
		res, err := app.Test(httptest.NewRequest("DELETE", "/account", nil), 5000)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var body map[string]any
		_ = json.NewDecoder(res.Body).Decode(&body)
		if res.StatusCode != fiber.StatusServiceUnavailable || body["success"] != false {
			t.Fatalf("expected 503 with success=false, got %d (%v)", res.StatusCode, body)
		}
	})

	// 2. Missing session user local -> 401
	t.Run("missing_user_returns_401", func(t *testing.T) {
		app := fiber.New()
		app.Delete("/account", h.DeleteAccount)
		res, err := app.Test(httptest.NewRequest("DELETE", "/account", nil), 5000)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		if res.StatusCode != fiber.StatusUnauthorized {
			t.Fatalf("expected 401, got %d", res.StatusCode)
		}
	})

	// 3. SSE ticket auth rejected on BOTH DeleteAccount & UpdateProfile -> 401 SSE_TICKET_SCOPE_VIOLATION
	t.Run("rejects_sse_ticket_auth_on_delete_account_and_update_profile", func(t *testing.T) {
		owner := models.User{Name: "SSE Guard User", Email: "sse-del-acc@catavor.test", HasCustomPassword: true, TokenVersion: 1}
		if err := owner.SetPassword("StrongPass!2026"); err != nil {
			t.Fatal(err)
		}
		if err := db.Create(&owner).Error; err != nil {
			t.Fatal(err)
		}

		app := fiber.New()
		app.Delete("/account", func(c *fiber.Ctx) error {
			c.Locals("user", &owner)
			c.Locals("sse_ticket_auth", true)
			return h.DeleteAccount(c)
		})
		app.Put("/profile", func(c *fiber.Ctx) error {
			c.Locals("user", &owner)
			c.Locals("sse_ticket_auth", true)
			return h.UpdateProfile(c)
		})

		reqDel := httptest.NewRequest("DELETE", "/account", strings.NewReader(`{"confirm_phrase":"HAPUS AKUN SAYA","password":"StrongPass!2026"}`))
		reqDel.Header.Set("Content-Type", "application/json")
		resDel, err := app.Test(reqDel, 5000)
		if err != nil {
			t.Fatal(err)
		}
		var bodyDel map[string]any
		_ = json.NewDecoder(resDel.Body).Decode(&bodyDel)
		_ = resDel.Body.Close()
		if resDel.StatusCode != fiber.StatusUnauthorized || bodyDel["code"] != "SSE_TICKET_SCOPE_VIOLATION" {
			t.Fatalf("DeleteAccount: expected 401 SSE_TICKET_SCOPE_VIOLATION, got %d (%v)", resDel.StatusCode, bodyDel)
		}

		reqProf := httptest.NewRequest("PUT", "/profile", strings.NewReader(`{"name":"Hijack"}`))
		reqProf.Header.Set("Content-Type", "application/json")
		resProf, err := app.Test(reqProf, 5000)
		if err != nil {
			t.Fatal(err)
		}
		var bodyProf map[string]any
		_ = json.NewDecoder(resProf.Body).Decode(&bodyProf)
		_ = resProf.Body.Close()
		if resProf.StatusCode != fiber.StatusUnauthorized || bodyProf["code"] != "SSE_TICKET_SCOPE_VIOLATION" {
			t.Fatalf("UpdateProfile: expected 401 SSE_TICKET_SCOPE_VIOLATION, got %d (%v)", resProf.StatusCode, bodyProf)
		}
	})

	// 4. Last superadmin cannot self-delete -> 403
	t.Run("last_superadmin_blocked_403", func(t *testing.T) {
		isoDB := newTestDB(t)
		isoH := NewAuthHandler(cfg, isoDB)
		sa := models.User{Name: "Sole Superadmin", Email: "sole-sa@catavor.test", PlatformRole: "superadmin", HasCustomPassword: true, TokenVersion: 1}
		if err := sa.SetPassword("StrongPass!2026"); err != nil {
			t.Fatal(err)
		}
		if err := isoDB.Create(&sa).Error; err != nil {
			t.Fatal(err)
		}
		app := fiber.New()
		app.Delete("/account", func(c *fiber.Ctx) error {
			c.Locals("user", &sa)
			return isoH.DeleteAccount(c)
		})
		req := httptest.NewRequest("DELETE", "/account", strings.NewReader(`{"confirm_phrase":"HAPUS AKUN SAYA","password":"StrongPass!2026"}`))
		req.Header.Set("Content-Type", "application/json")
		res, err := app.Test(req, 5000)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var body map[string]any
		_ = json.NewDecoder(res.Body).Decode(&body)
		if res.StatusCode != fiber.StatusForbidden || !strings.Contains(fmt.Sprint(body["message"]), "Superadmin") {
			t.Fatalf("expected 403 last superadmin block, got %d (%v)", res.StatusCode, body)
		}
	})

	// 5. Invalid JSON, wrong confirmation phrase, wrong password, and account lockout (429 ACCOUNT_LOCKED)
	t.Run("validation_password_and_lockout_guards", func(t *testing.T) {
		u := models.User{Name: "Lockout Target", Email: "del-lockout@catavor.test", HasCustomPassword: true, TokenVersion: 1}
		if err := u.SetPassword("StrongPass!2026"); err != nil {
			t.Fatal(err)
		}
		if err := db.Create(&u).Error; err != nil {
			t.Fatal(err)
		}
		defer database.ResetLoginFailures(u.Email)

		app := fiber.New()
		app.Delete("/account", func(c *fiber.Ctx) error {
			c.Locals("user", &u)
			return h.DeleteAccount(c)
		})

		// 5a. Invalid JSON -> 400
		reqBadJSON := httptest.NewRequest("DELETE", "/account", strings.NewReader(`{broken`))
		reqBadJSON.Header.Set("Content-Type", "application/json")
		resBadJSON, err := app.Test(reqBadJSON, 5000)
		if err != nil {
			t.Fatal(err)
		}
		_ = resBadJSON.Body.Close()
		if resBadJSON.StatusCode != fiber.StatusBadRequest {
			t.Fatalf("bad JSON: expected 400, got %d", resBadJSON.StatusCode)
		}

		// 5b. Wrong confirmation phrase -> 400
		reqWrongPhrase := httptest.NewRequest("DELETE", "/account", strings.NewReader(`{"confirm_phrase":"SALAH","password":"StrongPass!2026"}`))
		reqWrongPhrase.Header.Set("Content-Type", "application/json")
		resWrongPhrase, err := app.Test(reqWrongPhrase, 5000)
		if err != nil {
			t.Fatal(err)
		}
		var bodyPhrase map[string]any
		_ = json.NewDecoder(resWrongPhrase.Body).Decode(&bodyPhrase)
		_ = resWrongPhrase.Body.Close()
		if resWrongPhrase.StatusCode != fiber.StatusBadRequest || !strings.Contains(fmt.Sprint(bodyPhrase["message"]), "Frasa konfirmasi") {
			t.Fatalf("wrong phrase: expected 400 Frasa konfirmasi, got %d (%v)", resWrongPhrase.StatusCode, bodyPhrase)
		}

		// 5c. Wrong password (using fallback confirmation field = email) -> 400 and triggers lockout on repeated failures
		var gotLocked bool
		for i := 0; i < 8; i++ {
			reqWrongPass := httptest.NewRequest("DELETE", "/account", strings.NewReader(`{"confirmation":"del-lockout@catavor.test","password":"WrongPassword!"}`))
			reqWrongPass.Header.Set("Content-Type", "application/json")
			resWP, err := app.Test(reqWrongPass, 5000)
			if err != nil {
				t.Fatal(err)
			}
			var bodyWP map[string]any
			_ = json.NewDecoder(resWP.Body).Decode(&bodyWP)
			_ = resWP.Body.Close()
			if resWP.StatusCode == fiber.StatusTooManyRequests && bodyWP["code"] == "ACCOUNT_LOCKED" {
				gotLocked = true
				break
			}
			if resWP.StatusCode != fiber.StatusBadRequest {
				t.Fatalf("iter %d: expected 400 or 429 ACCOUNT_LOCKED, got %d (%v)", i, resWP.StatusCode, bodyWP)
			}
		}
		if !gotLocked {
			t.Fatalf("expected brute-force lockout 429 ACCOUNT_LOCKED after repeated wrong passwords")
		}
	})

	// 6. Passwordless OAuth account with stale auth_time -> 401 REAUTH_REQUIRED
	t.Run("oauth_stale_session_returns_401_reauth_required", func(t *testing.T) {
		oauthUser := models.User{Name: "OAuth Account", Email: "oauth-del-acc@catavor.test", HasCustomPassword: false, Password: "", TokenVersion: 1}
		if err := db.Create(&oauthUser).Error; err != nil {
			t.Fatal(err)
		}
		staleTime := time.Now().UTC().Add(-20 * time.Minute)
		claims := &middleware.JWTClaims{
			UserID: oauthUser.ID,
			AuthAt: jwt.NewNumericDate(staleTime),
		}
		app := fiber.New()
		app.Delete("/account", func(c *fiber.Ctx) error {
			c.Locals("user", &oauthUser)
			c.Locals("claims", claims)
			return h.DeleteAccount(c)
		})
		req := httptest.NewRequest("DELETE", "/account", strings.NewReader(`{"confirm_phrase":"HAPUS AKUN SAYA"}`))
		req.Header.Set("Content-Type", "application/json")
		res, err := app.Test(req, 5000)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var body map[string]any
		_ = json.NewDecoder(res.Body).Decode(&body)
		if res.StatusCode != fiber.StatusUnauthorized || body["code"] != "REAUTH_REQUIRED" {
			t.Fatalf("expected 401 REAUTH_REQUIRED, got %d (%v)", res.StatusCode, body)
		}
	})

	// 7. MFA step-up matrix: SETUP_REQUIRED (403), STEP_UP_REQUIRED (428), CODE_INVALID (401), CODE_REUSED (401), MFA_LOCKED (429)
	t.Run("mfa_step_up_matrix", func(t *testing.T) {
		// 7a. Mandatory MFA unenrolled -> 403 MFA_SETUP_REQUIRED
		unenrolled := models.User{Name: "MFA Mandatory", Email: "mfa-mand-del@catavor.test", HasCustomPassword: true, TwoFactorEnforced: true, TwoFactorEnabled: false, TokenVersion: 1}
		if err := unenrolled.SetPassword("StrongPass!2026"); err != nil {
			t.Fatal(err)
		}
		if err := db.Create(&unenrolled).Error; err != nil {
			t.Fatal(err)
		}
		appSetup := fiber.New()
		appSetup.Delete("/account", func(c *fiber.Ctx) error {
			c.Locals("user", &unenrolled)
			return h.DeleteAccount(c)
		})
		reqSetup := httptest.NewRequest("DELETE", "/account", strings.NewReader(`{"confirm_phrase":"HAPUS AKUN SAYA","password":"StrongPass!2026"}`))
		reqSetup.Header.Set("Content-Type", "application/json")
		resSetup, err := appSetup.Test(reqSetup, 5000)
		if err != nil {
			t.Fatal(err)
		}
		var bodySetup map[string]any
		_ = json.NewDecoder(resSetup.Body).Decode(&bodySetup)
		_ = resSetup.Body.Close()
		if resSetup.StatusCode != fiber.StatusForbidden || bodySetup["code"] != "MFA_SETUP_REQUIRED" {
			t.Fatalf("expected 403 MFA_SETUP_REQUIRED, got %d (%v)", resSetup.StatusCode, bodySetup)
		}

		// 7b. Enrolled MFA user: missing code (428), invalid code (401), replay code (401), factor locked (429)
		mfaUser := models.User{Name: "MFA User", Email: "mfa-del-acc@catavor.test", HasCustomPassword: true, TokenVersion: 1}
		if err := mfaUser.SetPassword("StrongPass!2026"); err != nil {
			t.Fatal(err)
		}
		if err := db.Create(&mfaUser).Error; err != nil {
			t.Fatal(err)
		}
		secret, _ := seedEnrolledMFAForUser(t, db, cfg, mfaUser.ID, false)
		if err := db.First(&mfaUser, mfaUser.ID).Error; err != nil {
			t.Fatal(err)
		}

		appMFA := fiber.New()
		appMFA.Delete("/account", func(c *fiber.Ctx) error {
			var fresh models.User
			if err := db.First(&fresh, mfaUser.ID).Error; err != nil {
				return err
			}
			c.Locals("user", &fresh)
			return h.DeleteAccount(c)
		})

		// Missing code -> 428
		reqNoCode := httptest.NewRequest("DELETE", "/account", strings.NewReader(`{"confirm_phrase":"HAPUS AKUN SAYA","password":"StrongPass!2026"}`))
		reqNoCode.Header.Set("Content-Type", "application/json")
		resNoCode, err := appMFA.Test(reqNoCode, 5000)
		if err != nil {
			t.Fatal(err)
		}
		var bodyNoCode map[string]any
		_ = json.NewDecoder(resNoCode.Body).Decode(&bodyNoCode)
		_ = resNoCode.Body.Close()
		if resNoCode.StatusCode != fiber.StatusPreconditionRequired || bodyNoCode["code"] != "MFA_STEP_UP_REQUIRED" {
			t.Fatalf("expected 428 MFA_STEP_UP_REQUIRED, got %d (%v)", resNoCode.StatusCode, bodyNoCode)
		}

		// Invalid code (via fallback "code" field) -> 401 MFA_CODE_INVALID
		reqBad := httptest.NewRequest("DELETE", "/account", strings.NewReader(`{"confirm_phrase":"HAPUS AKUN SAYA","password":"StrongPass!2026","code":"000000"}`))
		reqBad.Header.Set("Content-Type", "application/json")
		resBad, err := appMFA.Test(reqBad, 5000)
		if err != nil {
			t.Fatal(err)
		}
		var bodyBad map[string]any
		_ = json.NewDecoder(resBad.Body).Decode(&bodyBad)
		_ = resBad.Body.Close()
		if resBad.StatusCode != fiber.StatusUnauthorized || bodyBad["code"] != "MFA_CODE_INVALID" {
			t.Fatalf("expected 401 MFA_CODE_INVALID, got %d (%v)", resBad.StatusCode, bodyBad)
		}

		// Replayed TOTP code -> pre-mark current step as already used -> 401 MFA_CODE_REUSED
		curStep := security.TOTPStepAt(time.Now().UTC())
		validCode, err := security.GenerateTOTPCode(secret, curStep)
		if err != nil {
			t.Fatal(err)
		}
		if err := db.Model(&models.User{}).Where("id = ?", mfaUser.ID).Update("two_factor_last_totp_step", curStep).Error; err != nil {
			t.Fatal(err)
		}
		reqReplay := httptest.NewRequest("DELETE", "/account", strings.NewReader(fmt.Sprintf(`{"confirm_phrase":"HAPUS AKUN SAYA","password":"StrongPass!2026","mfa_code":"%s"}`, validCode)))
		reqReplay.Header.Set("Content-Type", "application/json")
		resReplay, err := appMFA.Test(reqReplay, 5000)
		if err != nil {
			t.Fatal(err)
		}
		var bodyReplay map[string]any
		_ = json.NewDecoder(resReplay.Body).Decode(&bodyReplay)
		_ = resReplay.Body.Close()
		if resReplay.StatusCode != fiber.StatusUnauthorized || bodyReplay["code"] != "MFA_CODE_REUSED" {
			t.Fatalf("expected 401 MFA_CODE_REUSED, got %d (%v)", resReplay.StatusCode, bodyReplay)
		}

		// Factor locked -> seed active lockout row -> 429 MFA_LOCKED
		nowUTC := time.Now().UTC()
		lockedUntil := nowUTC.Add(10 * time.Minute)
		if err := db.Save(&models.MFAAccountLockout{
			UserID:          mfaUser.ID,
			FailedAttempts:  5,
			WindowStartedAt: nowUTC,
			LockedUntil:     &lockedUntil,
			UpdatedAt:       nowUTC,
		}).Error; err != nil {
			t.Fatal(err)
		}
		reqLocked := httptest.NewRequest("DELETE", "/account", strings.NewReader(fmt.Sprintf(`{"confirm_phrase":"HAPUS AKUN SAYA","password":"StrongPass!2026","mfa_code":"%s"}`, validCode)))
		reqLocked.Header.Set("Content-Type", "application/json")
		resLocked, err := appMFA.Test(reqLocked, 5000)
		if err != nil {
			t.Fatal(err)
		}
		var bodyLocked map[string]any
		_ = json.NewDecoder(resLocked.Body).Decode(&bodyLocked)
		_ = resLocked.Body.Close()
		if resLocked.StatusCode != fiber.StatusTooManyRequests || bodyLocked["code"] != "MFA_LOCKED" {
			t.Fatalf("expected 429 MFA_LOCKED, got %d (%v)", resLocked.StatusCode, bodyLocked)
		}
	})
}

func TestDeleteStore_IDOR_Guards_And_MFALockout(t *testing.T) {
	prevCfg := config.AppConfig
	cfg := testCfg()
	cfg.MFAEnabled = true
	cfg.MFAEncryptionKey = "del-store-hardening-mfa-encryption-key-32bytes!!"
	config.AppConfig = cfg
	defer func() { config.AppConfig = prevCfg }()

	db := newTestDB(t)
	h := NewStoreHandler(db, cfg)

	ownerA := models.User{Name: "Tenant A", Email: "tenant-a-del@catavor.test", HasCustomPassword: true, TokenVersion: 1}
	ownerB := models.User{Name: "Tenant B", Email: "tenant-b-del@catavor.test", HasCustomPassword: true, TokenVersion: 1}
	_ = ownerA.SetPassword("StrongPass!2026")
	_ = ownerB.SetPassword("StrongPass!2026")
	if err := db.Create(&ownerA).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&ownerB).Error; err != nil {
		t.Fatal(err)
	}
	defer database.ResetLoginFailures(ownerA.Email)

	storeA := models.Store{UserID: ownerA.ID, Slug: "tenant-a-store", StoreTitle: "Tenant A Store"}
	if err := db.Create(&storeA).Error; err != nil {
		t.Fatal(err)
	}

	// nil DB -> 503
	appNil := fiber.New()
	appNil.Delete("/stores/:id", NewStoreHandler(nil, cfg).DeleteStore)
	resNil, err := appNil.Test(httptest.NewRequest("DELETE", "/stores/1", nil), 5000)
	if err != nil {
		t.Fatal(err)
	}
	_ = resNil.Body.Close()
	if resNil.StatusCode != fiber.StatusServiceUnavailable {
		t.Fatalf("expected 503 on nil db, got %d", resNil.StatusCode)
	}

	// Missing user -> 401
	appNoUser := fiber.New()
	appNoUser.Delete("/stores/:id", h.DeleteStore)
	resNoUser, err := appNoUser.Test(httptest.NewRequest("DELETE", fmt.Sprintf("/stores/%d", storeA.ID), nil), 5000)
	if err != nil {
		t.Fatal(err)
	}
	_ = resNoUser.Body.Close()
	if resNoUser.StatusCode != fiber.StatusUnauthorized {
		t.Fatalf("expected 401 without user local, got %d", resNoUser.StatusCode)
	}

	// Cross-tenant IDOR: Tenant B attempting to delete Tenant A's store -> 403
	appB := fiber.New()
	appB.Delete("/stores/:id", func(c *fiber.Ctx) error {
		c.Locals("user", &ownerB)
		return h.DeleteStore(c)
	})
	reqIDOR := httptest.NewRequest("DELETE", fmt.Sprintf("/stores/%d", storeA.ID), strings.NewReader(`{"confirm_slug":"tenant-a-store","password":"StrongPass!2026"}`))
	reqIDOR.Header.Set("Content-Type", "application/json")
	resIDOR, err := appB.Test(reqIDOR, 5000)
	if err != nil {
		t.Fatal(err)
	}
	var bodyIDOR map[string]any
	_ = json.NewDecoder(resIDOR.Body).Decode(&bodyIDOR)
	_ = resIDOR.Body.Close()
	if resIDOR.StatusCode != fiber.StatusForbidden || bodyIDOR["success"] != false {
		t.Fatalf("IDOR guard failed: expected 403, got %d (%v)", resIDOR.StatusCode, bodyIDOR)
	}

	// Owner A input validation & bad ID / not found / slug mismatch / wrong password lockout
	appA := fiber.New()
	appA.Delete("/stores/:id", func(c *fiber.Ctx) error {
		var fresh models.User
		_ = db.First(&fresh, ownerA.ID).Error
		c.Locals("user", &fresh)
		return h.DeleteStore(c)
	})

	for _, tc := range []struct {
		name   string
		path   string
		body   string
		status int
	}{
		{"invalid_id", "/stores/abc", `{}`, fiber.StatusBadRequest},
		{"not_found", "/stores/999999", `{}`, fiber.StatusNotFound},
		{"bad_json", fmt.Sprintf("/stores/%d", storeA.ID), `{broken`, fiber.StatusBadRequest},
		{"wrong_slug", fmt.Sprintf("/stores/%d", storeA.ID), `{"slug":"wrong-slug","password":"StrongPass!2026"}`, fiber.StatusBadRequest},
	} {
		req := httptest.NewRequest("DELETE", tc.path, strings.NewReader(tc.body))
		req.Header.Set("Content-Type", "application/json")
		res, err := appA.Test(req, 5000)
		if err != nil {
			t.Fatal(err)
		}
		_ = res.Body.Close()
		if res.StatusCode != tc.status {
			t.Fatalf("%s: expected %d, got %d", tc.name, tc.status, res.StatusCode)
		}
	}

	// Wrong password lockout -> 429 ACCOUNT_LOCKED
	var locked bool
	for i := 0; i < 8; i++ {
		req := httptest.NewRequest("DELETE", fmt.Sprintf("/stores/%d", storeA.ID), strings.NewReader(`{"confirm_slug":"tenant-a-store","password":"WrongPassword!"}`))
		req.Header.Set("Content-Type", "application/json")
		res, err := appA.Test(req, 5000)
		if err != nil {
			t.Fatal(err)
		}
		var b map[string]any
		_ = json.NewDecoder(res.Body).Decode(&b)
		_ = res.Body.Close()
		if res.StatusCode == fiber.StatusTooManyRequests && b["code"] == "ACCOUNT_LOCKED" {
			locked = true
			break
		}
	}
	if !locked {
		t.Fatalf("expected 429 ACCOUNT_LOCKED on repeated wrong passwords in DeleteStore")
	}
	database.ResetLoginFailures(ownerA.Email)

	// MFA replay & locked factor branches in DeleteStore
	secret, _ := seedEnrolledMFAForUser(t, db, cfg, ownerA.ID, false)
	curStep := security.TOTPStepAt(time.Now().UTC())
	validCode, err := security.GenerateTOTPCode(secret, curStep)
	if err != nil {
		t.Fatal(err)
	}
	if err := db.Model(&models.User{}).Where("id = ?", ownerA.ID).Update("two_factor_last_totp_step", curStep).Error; err != nil {
		t.Fatal(err)
	}
	reqReplay := httptest.NewRequest("DELETE", fmt.Sprintf("/stores/%d", storeA.ID), strings.NewReader(fmt.Sprintf(`{"confirm_slug":"tenant-a-store","password":"StrongPass!2026","code":"%s"}`, validCode)))
	reqReplay.Header.Set("Content-Type", "application/json")
	resReplay, err := appA.Test(reqReplay, 5000)
	if err != nil {
		t.Fatal(err)
	}
	var bodyReplay map[string]any
	_ = json.NewDecoder(resReplay.Body).Decode(&bodyReplay)
	_ = resReplay.Body.Close()
	if resReplay.StatusCode != fiber.StatusUnauthorized || bodyReplay["code"] != "MFA_CODE_REUSED" {
		t.Fatalf("DeleteStore replay: expected 401 MFA_CODE_REUSED, got %d (%v)", resReplay.StatusCode, bodyReplay)
	}

	nowStoreUTC := time.Now().UTC()
	storeLockedUntil := nowStoreUTC.Add(10 * time.Minute)
	if err := db.Save(&models.MFAAccountLockout{
		UserID:          ownerA.ID,
		FailedAttempts:  5,
		WindowStartedAt: nowStoreUTC,
		LockedUntil:     &storeLockedUntil,
		UpdatedAt:       nowStoreUTC,
	}).Error; err != nil {
		t.Fatal(err)
	}
	reqLock := httptest.NewRequest("DELETE", fmt.Sprintf("/stores/%d", storeA.ID), strings.NewReader(fmt.Sprintf(`{"confirm_slug":"tenant-a-store","password":"StrongPass!2026","mfa_code":"%s"}`, validCode)))
	reqLock.Header.Set("Content-Type", "application/json")
	resLock, err := appA.Test(reqLock, 5000)
	if err != nil {
		t.Fatal(err)
	}
	var bodyLock map[string]any
	_ = json.NewDecoder(resLock.Body).Decode(&bodyLock)
	_ = resLock.Body.Close()
	if resLock.StatusCode != fiber.StatusTooManyRequests || bodyLock["code"] != "MFA_LOCKED" {
		t.Fatalf("DeleteStore locked: expected 429 MFA_LOCKED, got %d (%v)", resLock.StatusCode, bodyLock)
	}
}

func TestStoreCustomDomainEligibility_And_QRTargetNilSafe(t *testing.T) {
	cfg := testCfg()
	db := newTestDB(t)
	h := NewStoreHandler(db, cfg)
	hNilDB := NewStoreHandler(nil, cfg)

	pastGrace := time.Now().UTC().Add(-2 * time.Hour)
	futureGrace := time.Now().UTC().Add(24 * time.Hour)

	if h.isStorePlanEligibleForCustomDomain(nil) {
		t.Fatal("nil store must not be eligible")
	}
	if h.isStorePlanEligibleForCustomDomain(&models.Store{Plan: "pro_business", PlanStatus: "expired"}) {
		t.Fatal("expired plan_status must not be eligible")
	}
	if h.isStorePlanEligibleForCustomDomain(&models.Store{Plan: "pro_business", PlanStatus: "grace", GracePeriodUntil: &pastGrace}) {
		t.Fatal("past grace_period_until must not be eligible")
	}
	if !hNilDB.isStorePlanEligibleForCustomDomain(&models.Store{Plan: "pro_business", PlanStatus: "active", GracePeriodUntil: &futureGrace}) {
		t.Fatal("pro_business fallback must be eligible when db is nil")
	}
	if hNilDB.isStorePlanEligibleForCustomDomain(&models.Store{Plan: "free", PlanStatus: "active"}) {
		t.Fatal("free fallback must not be eligible")
	}

	// DB-backed plan lookup branch
	planRow := models.SubscriptionPlan{Code: "custom_vip", Name: "Custom VIP", HasCustomDomain: true, IsActive: true}
	if err := db.Create(&planRow).Error; err != nil {
		t.Fatal(err)
	}
	if !h.isStorePlanEligibleForCustomDomain(&models.Store{Plan: "custom_vip", PlanStatus: "active"}) {
		t.Fatal("DB plan with HasCustomDomain=true must be eligible")
	}

	// Regression test: resolveCanonicalStoreQRTarget(c, nil, false) must not panic
	app := fiber.New()
	app.Get("/qr-nil", func(c *fiber.Ctx) error {
		target, mode, reason := h.resolveCanonicalStoreQRTarget(c, nil, false)
		return c.JSON(fiber.Map{"target": target, "mode": mode, "reason": reason})
	})
	res, err := app.Test(httptest.NewRequest("GET", "/qr-nil", nil), 5000)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	var body map[string]any
	_ = json.NewDecoder(res.Body).Decode(&body)
	if res.StatusCode != fiber.StatusOK || body["mode"] != "platform_default" {
		t.Fatalf("expected 200 platform_default on nil store, got %d (%v)", res.StatusCode, body)
	}
}

func TestParsePrice_AllNumericTypesAndLocales(t *testing.T) {
	cases := []struct {
		name string
		in   any
		want float64
	}{
		{"float64", float64(12500.5), 12500.5},
		{"float32", float32(250.25), 250.25},
		{"int", int(1000), 1000},
		{"int64", int64(250000), 250000},
		{"int32", int32(42), 42},
		{"uint", uint(99), 99},
		{"uint64", uint64(500000), 500000},
		{"nil", nil, 0},
		{"bool", true, 0},
		{"struct_default", struct{}{}, 0},
		{"id_rp_full", "Rp 1.500.000,50", 1500000.5},
		{"en_full", "1,500,000.50", 1500000.5},
		{"id_multi_dot", "1.250.000", 1250000},
		{"id_single_dot_thousands", "50.000", 50000},
		{"en_single_dot_decimal", "99.95", 99.95},
		{"en_multi_comma", "1,250,000", 1250000},
		{"id_single_comma_decimal", "99,5", 99.5},
		{"en_single_comma_thousands", "50,000", 50000},
		{"blank", "   ", 0},
		{"invalid_string", "Rp abc", 0},
	}
	for _, tc := range cases {
		if got := parsePrice(tc.in); got != tc.want {
			t.Fatalf("%s: parsePrice(%#v) = %v, want %v", tc.name, tc.in, got, tc.want)
		}
	}
}

func TestFinanceOrdersPage_ValidationAndAggregationGuards(t *testing.T) {
	db := newTestDB(t)
	h := NewSubscriptionHandler(db)
	app := fiber.New()
	app.Get("/orders", h.financeOrdersPage)

	for _, tc := range []struct {
		name  string
		query string
	}{
		{"page_zero", "?page=0"},
		{"limit_over_100", "?limit=101"},
		{"keyword_over_150_runes", "?q=" + strings.Repeat("a", 151)},
	} {
		res, err := app.Test(httptest.NewRequest("GET", "/orders"+tc.query, nil), 5000)
		if err != nil {
			t.Fatal(err)
		}
		_ = res.Body.Close()
		if res.StatusCode != fiber.StatusBadRequest {
			t.Fatalf("%s: expected 400, got %d", tc.name, res.StatusCode)
		}
	}

	if got := financeSearchPattern(`a%b_c\d`); got != `%a\%b\_c\\d%` {
		t.Fatalf("unexpected search escape: %q", got)
	}
}
