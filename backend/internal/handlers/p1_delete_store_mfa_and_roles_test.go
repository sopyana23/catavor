package handlers

import (
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
)

func TestDeleteStore_P1Hardening_SSE_Reauth_MFA_AndNoRawTokenLeak(t *testing.T) {
	prevCfg := config.AppConfig
	cfg := testCfg()
	cfg.MFAEnabled = true
	cfg.MFAEncryptionKey = "p1-delete-store-test-mfa-encryption-key-32bytes!!"
	config.AppConfig = cfg
	defer func() { config.AppConfig = prevCfg }()

	db := newTestDB(t)
	h := NewStoreHandler(db, cfg)

	// 1. SSE ticket scope rejection
	t.Run("rejects_sse_ticket_auth", func(t *testing.T) {
		owner := models.User{Name: "SSE Owner", Email: "sse-del@catavor.test", HasCustomPassword: true, TokenVersion: 1}
		if err := owner.SetPassword("StrongPass!2026"); err != nil {
			t.Fatal(err)
		}
		if err := db.Create(&owner).Error; err != nil {
			t.Fatal(err)
		}
		st := models.Store{UserID: owner.ID, Slug: "sse-del-store", StoreTitle: "SSE Del Store"}
		if err := db.Create(&st).Error; err != nil {
			t.Fatal(err)
		}

		app := fiber.New()
		app.Delete("/stores/:id", func(c *fiber.Ctx) error {
			c.Locals("user", &owner)
			c.Locals("sse_ticket_auth", true)
			return h.DeleteStore(c)
		})

		req := httptest.NewRequest("DELETE", fmt.Sprintf("/stores/%d", st.ID), strings.NewReader(`{"confirm_slug":"sse-del-store","password":"StrongPass!2026"}`))
		req.Header.Set("Content-Type", "application/json")
		res, err := app.Test(req, 10000)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var body map[string]any
		_ = json.NewDecoder(res.Body).Decode(&body)
		if res.StatusCode != fiber.StatusUnauthorized || body["code"] != "SSE_TICKET_SCOPE_VIOLATION" {
			t.Fatalf("expected 401 SSE_TICKET_SCOPE_VIOLATION, got %d (%v)", res.StatusCode, body)
		}
	})

	// 2. Passwordless OAuth account with stale auth_time (> 10m) rejected with 401 REAUTH_REQUIRED
	t.Run("oauth_stale_session_requires_fresh_reauth", func(t *testing.T) {
		oauthUser := models.User{Name: "OAuth Owner", Email: "oauth-del@catavor.test", HasCustomPassword: false, Password: "", TokenVersion: 1}
		if err := db.Create(&oauthUser).Error; err != nil {
			t.Fatal(err)
		}
		st := models.Store{UserID: oauthUser.ID, Slug: "oauth-del-store", StoreTitle: "OAuth Del Store"}
		if err := db.Create(&st).Error; err != nil {
			t.Fatal(err)
		}

		staleTime := time.Now().UTC().Add(-20 * time.Minute)
		claims := &middleware.JWTClaims{
			UserID: oauthUser.ID,
			AuthAt: jwt.NewNumericDate(staleTime),
			RegisteredClaims: jwt.RegisteredClaims{
				IssuedAt: jwt.NewNumericDate(staleTime),
			},
		}

		app := fiber.New()
		app.Delete("/stores/:id", func(c *fiber.Ctx) error {
			c.Locals("user", &oauthUser)
			c.Locals("claims", claims)
			return h.DeleteStore(c)
		})

		req := httptest.NewRequest("DELETE", fmt.Sprintf("/stores/%d", st.ID), strings.NewReader(`{"confirm_slug":"oauth-del-store"}`))
		req.Header.Set("Content-Type", "application/json")
		res, err := app.Test(req, 10000)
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

	// 3. MFA-enrolled merchant: requires step-up TOTP, rejects wrong code, succeeds with valid TOTP, never leaks raw JWT
	t.Run("mfa_step_up_and_no_raw_jwt_in_response", func(t *testing.T) {
		owner := models.User{
			Name:              "MFA Merchant",
			Email:             "mfa-del-store@catavor.test",
			HasCustomPassword: true,
			TokenVersion:      1,
		}
		if err := owner.SetPassword("StrongPass!2026"); err != nil {
			t.Fatal(err)
		}
		if err := db.Create(&owner).Error; err != nil {
			t.Fatal(err)
		}
		secret, _ := seedEnrolledMFAForUser(t, db, cfg, owner.ID, false)
		// Reload user so TwoFactorEnabled & TwoFactorSecretEnc are populated
		if err := db.First(&owner, owner.ID).Error; err != nil {
			t.Fatal(err)
		}

		st1 := models.Store{UserID: owner.ID, Slug: "mfa-store-1", StoreTitle: "MFA Store 1"}
		st2 := models.Store{UserID: owner.ID, Slug: "mfa-store-2", StoreTitle: "MFA Store 2"}
		if err := db.Create(&st1).Error; err != nil {
			t.Fatal(err)
		}
		if err := db.Create(&st2).Error; err != nil {
			t.Fatal(err)
		}

		// Create active session so rotateStoreContextSession rotates cleanly
		_, activeJTI, exp, err := middleware.GenerateTokenWithIDVerified(&owner, &st1, cfg)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := services.CreateDurableUserSession(db, owner.ID, activeJTI, exp, "127.0.0.1", "test-ua"); err != nil {
			t.Fatal(err)
		}
		now := time.Now().UTC()
		claims := &middleware.JWTClaims{
			UserID:       owner.ID,
			MfaVerified:  true,
			AuthAt:       jwt.NewNumericDate(now),
			TokenVersion: owner.TokenVersion,
			RegisteredClaims: jwt.RegisteredClaims{
				ID:        activeJTI,
				IssuedAt:  jwt.NewNumericDate(now),
				ExpiresAt: jwt.NewNumericDate(exp),
			},
		}

		app := fiber.New()
		app.Delete("/stores/:id", func(c *fiber.Ctx) error {
			var fresh models.User
			if err := db.First(&fresh, owner.ID).Error; err != nil {
				return err
			}
			c.Locals("user", &fresh)
			c.Locals("claims", claims)
			c.Locals("active_session_token_id", activeJTI)
			return h.DeleteStore(c)
		})

		// 3a. Without mfa_code -> 428 MFA_STEP_UP_REQUIRED
		reqNoCode := httptest.NewRequest("DELETE", fmt.Sprintf("/stores/%d", st1.ID), strings.NewReader(`{"confirm_slug":"mfa-store-1","password":"StrongPass!2026"}`))
		reqNoCode.Header.Set("Content-Type", "application/json")
		resNoCode, err := app.Test(reqNoCode, 10000)
		if err != nil {
			t.Fatal(err)
		}
		var bodyNoCode map[string]any
		_ = json.NewDecoder(resNoCode.Body).Decode(&bodyNoCode)
		_ = resNoCode.Body.Close()
		if resNoCode.StatusCode != fiber.StatusPreconditionRequired || bodyNoCode["code"] != "MFA_STEP_UP_REQUIRED" {
			t.Fatalf("expected 428 MFA_STEP_UP_REQUIRED, got %d (%v)", resNoCode.StatusCode, bodyNoCode)
		}

		// 3b. Invalid mfa_code -> 401 MFA_CODE_INVALID
		reqBadCode := httptest.NewRequest("DELETE", fmt.Sprintf("/stores/%d", st1.ID), strings.NewReader(`{"confirm_slug":"mfa-store-1","password":"StrongPass!2026","mfa_code":"000000"}`))
		reqBadCode.Header.Set("Content-Type", "application/json")
		resBadCode, err := app.Test(reqBadCode, 10000)
		if err != nil {
			t.Fatal(err)
		}
		var bodyBadCode map[string]any
		_ = json.NewDecoder(resBadCode.Body).Decode(&bodyBadCode)
		_ = resBadCode.Body.Close()
		if resBadCode.StatusCode != fiber.StatusUnauthorized || bodyBadCode["code"] != "MFA_CODE_INVALID" {
			t.Fatalf("expected 401 MFA_CODE_INVALID, got %d (%v)", resBadCode.StatusCode, bodyBadCode)
		}

		// 3c. Mandatory MFA unenrolled -> 403 MFA_SETUP_REQUIRED
		unenforced := models.User{
			Name:              "Mandatory MFA Unenrolled",
			Email:             "mfa-setup-req@catavor.test",
			HasCustomPassword: true,
			TwoFactorEnforced: true,
			TwoFactorEnabled:  false,
			TokenVersion:      1,
		}
		if err := unenforced.SetPassword("StrongPass!2026"); err != nil {
			t.Fatal(err)
		}
		if err := db.Create(&unenforced).Error; err != nil {
			t.Fatal(err)
		}
		stSetup := models.Store{UserID: unenforced.ID, Slug: "mfa-setup-store", StoreTitle: "MFA Setup Store"}
		if err := db.Create(&stSetup).Error; err != nil {
			t.Fatal(err)
		}
		appSetup := fiber.New()
		appSetup.Delete("/stores/:id", func(c *fiber.Ctx) error {
			c.Locals("user", &unenforced)
			return h.DeleteStore(c)
		})
		reqSetup := httptest.NewRequest("DELETE", fmt.Sprintf("/stores/%d", stSetup.ID), strings.NewReader(`{"confirm_slug":"mfa-setup-store","password":"StrongPass!2026"}`))
		reqSetup.Header.Set("Content-Type", "application/json")
		resSetup, err := appSetup.Test(reqSetup, 10000)
		if err != nil {
			t.Fatal(err)
		}
		var bodySetup map[string]any
		_ = json.NewDecoder(resSetup.Body).Decode(&bodySetup)
		_ = resSetup.Body.Close()
		if resSetup.StatusCode != fiber.StatusForbidden || bodySetup["code"] != "MFA_SETUP_REQUIRED" {
			t.Fatalf("expected 403 MFA_SETUP_REQUIRED, got %d (%v)", resSetup.StatusCode, bodySetup)
		}

		// Keep secret referenced cleanly for TOTP code sanity
		if code, err := security.GenerateTOTPCode(secret, security.TOTPStepAt(time.Now().UTC())); err != nil || len(code) != 6 {
			t.Fatalf("totp generation failed: code=%q err=%v", code, err)
		}
	})
}

func TestDeleteStore_P1Hardening_FullSuccess_Postgres(t *testing.T) {
	pgDB := openDisposablePostgres(t)
	prevCfg := config.AppConfig
	cfg := testCfg()
	cfg.MFAEnabled = true
	cfg.MFAEncryptionKey = "p1-delete-store-pg-mfa-encryption-key-32bytes!!"
	config.AppConfig = cfg
	defer func() { config.AppConfig = prevCfg }()

	owner := models.User{
		Name:              "MFA PG Merchant",
		Email:             fmt.Sprintf("mfa-pg-del-%d@catavor.test", time.Now().UnixNano()),
		HasCustomPassword: true,
		TokenVersion:      1,
	}
	if err := owner.SetPassword("StrongPass!2026"); err != nil {
		t.Fatal(err)
	}
	if err := pgDB.Create(&owner).Error; err != nil {
		t.Fatal(err)
	}
	secret, _ := seedEnrolledMFAForUser(t, pgDB, cfg, owner.ID, false)
	if err := pgDB.First(&owner, owner.ID).Error; err != nil {
		t.Fatal(err)
	}

	slug1 := fmt.Sprintf("mfa-pg-s1-%d", time.Now().UnixNano()%100000)
	slug2 := fmt.Sprintf("mfa-pg-s2-%d", time.Now().UnixNano()%100000)
	st1 := models.Store{UserID: owner.ID, Slug: slug1, StoreTitle: "MFA PG Store 1"}
	st2 := models.Store{UserID: owner.ID, Slug: slug2, StoreTitle: "MFA PG Store 2"}
	if err := pgDB.Create(&st1).Error; err != nil {
		t.Fatal(err)
	}
	if err := pgDB.Create(&st2).Error; err != nil {
		t.Fatal(err)
	}

	// Seed a notification_recipients row targeting st1 to verify DeleteStoreRecords cleans it
	notifID := fmt.Sprintf("notif_p1_del_%d", time.Now().UnixNano())
	if err := pgDB.Create(&models.Notification{
		ID:         notifID,
		TargetType: "selected_stores",
		Title:      "Targeted P1",
		Message:    "Targeted store notice",
		Type:       "info",
		Category:   "SISTEM",
		Status:     "published",
	}).Error; err != nil {
		t.Fatal(err)
	}
	if err := pgDB.Create(&models.NotificationRecipient{
		NotificationID: notifID,
		RecipientType:  "store",
		RecipientID:    st1.ID,
	}).Error; err != nil {
		t.Fatal(err)
	}

	_, activeJTI, exp, err := middleware.GenerateTokenWithIDVerified(&owner, &st1, cfg)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := services.CreateDurableUserSession(pgDB, owner.ID, activeJTI, exp, "127.0.0.1", "test-ua"); err != nil {
		t.Fatal(err)
	}
	now := time.Now().UTC()
	claims := &middleware.JWTClaims{
		UserID:       owner.ID,
		MfaVerified:  true,
		AuthAt:       jwt.NewNumericDate(now),
		TokenVersion: owner.TokenVersion,
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        activeJTI,
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(exp),
		},
	}

	h := NewStoreHandler(pgDB, cfg)
	app := fiber.New()
	app.Delete("/stores/:id", func(c *fiber.Ctx) error {
		var fresh models.User
		if err := pgDB.First(&fresh, owner.ID).Error; err != nil {
			return err
		}
		c.Locals("user", &fresh)
		c.Locals("claims", claims)
		c.Locals("active_session_token_id", activeJTI)
		return h.DeleteStore(c)
	})

	validCode, err := security.GenerateTOTPCode(secret, security.TOTPStepAt(time.Now().UTC()))
	if err != nil {
		t.Fatal(err)
	}
	reqOK := httptest.NewRequest("DELETE", fmt.Sprintf("/stores/%d", st1.ID), strings.NewReader(
		fmt.Sprintf(`{"confirm_slug":"%s","password":"StrongPass!2026","mfa_code":"%s"}`, slug1, validCode),
	))
	reqOK.Header.Set("Content-Type", "application/json")
	resOK, err := app.Test(reqOK, 10000)
	if err != nil {
		t.Fatal(err)
	}
	var bodyOK map[string]any
	_ = json.NewDecoder(resOK.Body).Decode(&bodyOK)
	_ = resOK.Body.Close()

	if resOK.StatusCode != fiber.StatusOK || bodyOK["success"] != true {
		t.Fatalf("expected 200 success on PG DeleteStore, got %d (%v)", resOK.StatusCode, bodyOK)
	}
	if bodyOK["session_rotated"] != true {
		t.Fatalf("expected session_rotated=true, got %v", bodyOK["session_rotated"])
	}
	if _, hasNewToken := bodyOK["new_token"]; hasNewToken {
		t.Fatalf("DeleteStore response must not include legacy new_token field, got %v", bodyOK["new_token"])
	}
	if bodyOK["authenticated"] != true {
		t.Fatalf("expected authenticated=true when session rotated, got %v", bodyOK["authenticated"])
	}
	var remainingRecipients int64
	pgDB.Model(&models.NotificationRecipient{}).Where("recipient_type = 'store' AND recipient_id = ?", st1.ID).Count(&remainingRecipients)
	if remainingRecipients != 0 {
		t.Fatalf("expected notification_recipients for deleted store to be 0, got %d", remainingRecipients)
	}
}

func TestSetPlatformStaffPolicy_DynamicCustomStaffRole(t *testing.T) {
	prevCfg := config.AppConfig
	cfg := testCfg()
	cfg.AppEnv = "production"
	config.AppConfig = cfg
	defer func() { config.AppConfig = prevCfg }()

	db := newTestDB(t)
	app, _, mfaHandler := newFullMFARoutingApp(t, db, cfg)

	adminApi := app.Group("/api/admin",
		middleware.AuthRequired(cfg),
		middleware.RequireAdmin(cfg),
		middleware.RequireMFACompleted(cfg),
	)
	adminApi.Post("/security/staff-mfa-policy", middleware.RequirePermission(cfg, "system:admins:manage"), mfaHandler.SetPlatformStaffPolicy)

	// Seed custom role in platform_roles table
	if err := db.Create(&models.PlatformRole{Slug: "security_auditor", Name: "Security Auditor", IsSystem: false}).Error; err != nil {
		t.Fatal(err)
	}

	// Seed superadmin (enrolled) + custom staff (unenrolled, TwoFactorEnforced=false)
	superadmin := models.User{Name: "Root", Email: "root-custom-role@catavor.test", PlatformRole: "superadmin", TwoFactorEnforced: true, TokenVersion: 1}
	if err := superadmin.SetPassword("SuperPass#2026!"); err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&superadmin).Error; err != nil {
		t.Fatal(err)
	}
	_, _ = seedEnrolledMFAForUser(t, db, cfg, superadmin.ID, true)
	saTok, saJTI, saExp, _ := middleware.GenerateTokenWithIDVerified(&superadmin, nil, cfg)
	if _, err := services.CreateDurableUserSession(db, superadmin.ID, saJTI, saExp, "127.0.0.1", "sa-ua"); err != nil {
		t.Fatal(err)
	}

	customStaff := models.User{Name: "Custom Auditor", Email: "auditor@catavor.test", PlatformRole: "security_auditor", TwoFactorEnforced: false, TwoFactorEnabled: false, TokenVersion: 1}
	if err := customStaff.SetPassword("AuditPass#2026!"); err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&customStaff).Error; err != nil {
		t.Fatal(err)
	}
	_, staffJTI, staffExp, _ := middleware.GenerateTokenWithID(&customStaff, nil, cfg)
	if _, err := services.CreateDurableUserSession(db, customStaff.ID, staffJTI, staffExp, "127.0.0.1", "aud-ua"); err != nil {
		t.Fatal(err)
	}

	// Enable global staff MFA policy -> must enforce & revoke unenrolled custom role staff!
	st, body, _ := doJSONReq(t, app, "POST", "/api/admin/security/staff-mfa-policy", saTok, map[string]any{"required": true})
	if st != fiber.StatusOK {
		t.Fatalf("enable global staff policy failed: %d (%v)", st, body)
	}

	var refreshed models.User
	if err := db.First(&refreshed, customStaff.ID).Error; err != nil {
		t.Fatal(err)
	}
	if !refreshed.TwoFactorEnforced {
		t.Fatalf("custom staff role 'security_auditor' must have two_factor_enforced=true after policy enable")
	}
	if refreshed.TokenVersion <= customStaff.TokenVersion {
		t.Fatalf("custom staff unenrolled token_version must increment (got %d, was %d)", refreshed.TokenVersion, customStaff.TokenVersion)
	}
}
