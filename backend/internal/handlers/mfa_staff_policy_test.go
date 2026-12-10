package handlers

import (
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/mfa"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
)

func TestPlatformStaffMFAPolicyToggle_EndToEnd(t *testing.T) {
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

	// 1. Seed Superadmin (enrolled MFA), Support (unenrolled), Finance (enrolled), and Merchant.
	superadmin := models.User{Name: "Super Admin", Email: "sa-policy@catavor.test", PlatformRole: "superadmin", TwoFactorEnforced: true, TokenVersion: 1}
	if err := superadmin.SetPassword("SuperPass#2026!"); err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&superadmin).Error; err != nil {
		t.Fatal(err)
	}
	saSecret, _ := seedEnrolledMFAForUser(t, db, cfg, superadmin.ID, true)
	saTok, saJTI, saExp, _ := middleware.GenerateTokenWithIDVerified(&superadmin, nil, cfg)
	if _, err := services.CreateDurableUserSession(db, superadmin.ID, saJTI, saExp, "127.0.0.1", "sa-ua"); err != nil {
		t.Fatal(err)
	}

	support := models.User{Name: "Support Staff", Email: "sup-policy@catavor.test", PlatformRole: "support", TwoFactorEnforced: true, TokenVersion: 1}
	if err := support.SetPassword("SupPass#2026!"); err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&support).Error; err != nil {
		t.Fatal(err)
	}

	finance := models.User{Name: "Finance Staff", Email: "fin-policy@catavor.test", PlatformRole: "finance", TwoFactorEnforced: true, TokenVersion: 1}
	if err := finance.SetPassword("FinPass#2026!"); err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&finance).Error; err != nil {
		t.Fatal(err)
	}
	finSecret, _ := seedEnrolledMFAForUser(t, db, cfg, finance.ID, true)
	finTok, finJTI, finExp, _ := middleware.GenerateTokenWithIDVerified(&finance, nil, cfg)
	if _, err := services.CreateDurableUserSession(db, finance.ID, finJTI, finExp, "127.0.0.1", "fin-ua"); err != nil {
		t.Fatal(err)
	}

	// Non-superadmin (finance) MUST be rejected from toggling staff policy.
	if st, _, _ := doJSONReq(t, app, "POST", "/api/admin/security/staff-mfa-policy", finTok, map[string]interface{}{"required": false}); st != fiber.StatusForbidden {
		t.Fatalf("non-superadmin toggle must be 403, got %d", st)
	}

	// 2. Superadmin disabling global staff MFA without TOTP code MUST fail closed (428).
	if st, body, _ := doJSONReq(t, app, "POST", "/api/admin/security/staff-mfa-policy", saTok, map[string]interface{}{"required": false}); st != fiber.StatusPreconditionRequired {
		t.Fatalf("missing TOTP code when disabling global policy must return 428, got %d (%v)", st, body)
	}

	// Wrong code -> 401.
	if st, body, _ := doJSONReq(t, app, "POST", "/api/admin/security/staff-mfa-policy", saTok, map[string]interface{}{"required": false, "code": "000000"}); st != fiber.StatusUnauthorized {
		t.Fatalf("invalid TOTP code must return 401, got %d (%v)", st, body)
	}

	// Valid code -> 200 and syncs two_factor_enforced = false.
	saCode, err := security.GenerateTOTPCode(saSecret, security.TOTPStepAt(time.Now().UTC()))
	if err != nil {
		t.Fatal(err)
	}
	if st, body, _ := doJSONReq(t, app, "POST", "/api/admin/security/staff-mfa-policy", saTok, map[string]interface{}{"required": false, "code": saCode}); st != fiber.StatusOK {
		t.Fatalf("valid TOTP disable global staff policy failed: %d (%v)", st, body)
	}

	// Verify EnsureN60MFASchema respects explicit OFF across boot.
	if err := database.EnsureN60MFASchema(db); err != nil {
		t.Fatalf("EnsureN60MFASchema failed: %v", err)
	}
	var supAfterBoot models.User
	_ = db.First(&supAfterBoot, support.ID).Error
	if supAfterBoot.TwoFactorEnforced {
		t.Fatal("EnsureN60MFASchema must NOT re-enable two_factor_enforced when platform_staff_mfa_required is false")
	}

	// 3. While policy is OFF: unenrolled support can log in directly & hit /api/admin/ping.
	stSupLogin, supLoginBody, supHdr := doJSONReq(t, app, "POST", "/api/login", "", map[string]interface{}{
		"email":    "sup-policy@catavor.test",
		"password": "SupPass#2026!",
		"portal":   "admin",
	})
	supTok := extractSessionCookieFromHeaders(supHdr)
	if stSupLogin != fiber.StatusOK || supTok == "" || supLoginBody["token"] != nil {
		t.Fatalf("support login while staff policy OFF must issue cookie session without JSON token, got %d (%v) cookie=%v", stSupLogin, supLoginBody, supTok != "")
	}
	if stPing, _, _ := doJSONReq(t, app, "GET", "/api/admin/ping", supTok, nil); stPing != fiber.StatusOK {
		t.Fatalf("support /api/admin/ping while staff policy OFF expected 200, got %d", stPing)
	}

	// Finance (enrolled) can disable personal MFA while staff policy is OFF.
	finCode, err := security.GenerateTOTPCode(finSecret, security.TOTPStepAt(time.Now().UTC()))
	if err != nil {
		t.Fatal(err)
	}
	stFinDis, finDisBody, finDisHdr := doJSONReq(t, app, "POST", "/api/auth/mfa/disable", finTok, map[string]interface{}{"code": finCode})
	if stFinDis != fiber.StatusOK {
		t.Fatalf("finance disable personal MFA while staff policy OFF expected 200, got %d (%v)", stFinDis, finDisBody)
	}
	finNewTok := extractSessionCookieFromHeaders(finDisHdr)
	if stFinPing, _, _ := doJSONReq(t, app, "GET", "/api/admin/ping", finNewTok, nil); stFinPing != fiber.StatusOK {
		t.Fatalf("finance /api/admin/ping after disabling MFA while policy OFF expected 200, got %d", stFinPing)
	}

	// Newly created staff inherits TwoFactorEnforced = false while policy is OFF.
	_ = db.Create(&models.PlatformRole{Slug: "support", Name: "Support", IsSystem: true}).Error
	newStaff, err := services.GetRBACService().CreateStaffUser(services.CreateStaffParams{
		Name:     "New Support Off",
		Email:    "new-sup-off@catavor.test",
		Password: "NewSupPass#2026!",
		RoleSlug: "support",
		Actor:    &superadmin,
	})
	if err != nil {
		t.Fatalf("CreateStaffUser: %v", err)
	}
	if newStaff.TwoFactorEnforced {
		t.Fatal("CreateStaffUser must set TwoFactorEnforced=false when staff policy is OFF")
	}

	// 4. Superadmin turns policy back ON -> revokes unenrolled staff sessions and re-enforces login setup.
	if stOn, onBody, _ := doJSONReq(t, app, "POST", "/api/admin/security/staff-mfa-policy", saTok, map[string]interface{}{"required": true}); stOn != fiber.StatusOK {
		t.Fatalf("enable global staff MFA policy failed: %d (%v)", stOn, onBody)
	}
	if stSupRevoked, _, _ := doJSONReq(t, app, "GET", "/api/admin/ping", supTok, nil); stSupRevoked != fiber.StatusUnauthorized {
		t.Fatalf("unenrolled support session MUST be revoked when staff MFA policy turns ON, got %d", stSupRevoked)
	}
	stSupReLogin, supReLoginBody, _ := doJSONReq(t, app, "POST", "/api/login", "", map[string]interface{}{
		"email":    "sup-policy@catavor.test",
		"password": "SupPass#2026!",
		"portal":   "admin",
	})
	if stSupReLogin != fiber.StatusOK || supReLoginBody["mfa_setup_required"] != true {
		t.Fatalf("unenrolled support login after re-enabling policy must require MFA setup, got %d (%v)", stSupReLogin, supReLoginBody)
	}

	// 5. Merchant default has MFA OFF (optional), can access merchant routes, enable, and disable cleanly.
	merchant := models.User{Name: "Merchant Opt", Email: "merch-policy@catavor.test", PlatformRole: "merchant", TokenVersion: 1}
	if err := merchant.SetPassword("MerchPass#2026!"); err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&merchant).Error; err != nil {
		t.Fatal(err)
	}
	stMLog, mLogBody, mHdr := doJSONReq(t, app, "POST", "/api/login", "", map[string]interface{}{
		"email":    "merch-policy@catavor.test",
		"password": "MerchPass#2026!",
	})
	mTok := extractSessionCookieFromHeaders(mHdr)
	if stMLog != fiber.StatusOK || mTok == "" || mLogBody["token"] != nil {
		t.Fatalf("merchant login default (MFA OFF) must issue cookie session without JSON token, got %d (%v)", stMLog, mLogBody)
	}
	stMStat, mStatBody, _ := doJSONReq(t, app, "GET", "/api/auth/mfa/status", mTok, nil)
	if stMStat != fiber.StatusOK {
		t.Fatalf("merchant mfa status expected 200, got %d", stMStat)
	}
	mData, _ := mStatBody["data"].(map[string]interface{})
	if mData["enabled"] != false || mData["enforced"] != false {
		t.Fatalf("merchant MFA default must be disabled and unenforced, got %v", mData)
	}
	if mData["needs_reauth"] != false || mData["has_password"] != true {
		t.Fatalf("fresh merchant login must have needs_reauth=false and has_password=true, got %v", mData)
	}
	if _, exists := mData["staff_policy_required"]; exists {
		t.Fatalf("merchant mfa status must not expose staff_policy_required, got %v", mData)
	}
}

func TestPlatformStaffMFAPolicy_LockedByServerEnv(t *testing.T) {
	t.Setenv("LOCK_PLATFORM_STAFF_MFA_REQUIRED", "true")

	prevCfg := config.AppConfig
	cfg := testCfg()
	cfg.AppEnv = "production"
	config.AppConfig = cfg
	defer func() { config.AppConfig = prevCfg }()

	db := newTestDB(t)
	// Even if a stale DB setting row says false, server env lock MUST override to (true, true).
	_ = db.Create(&models.Setting{Key: mfa.SettingKeyPlatformStaffMFARequired, Value: "false"}).Error
	if req, explicit := mfa.IsPlatformStaffMFAPolicyRequired(db); !req || !explicit {
		t.Fatalf("LOCK_PLATFORM_STAFF_MFA_REQUIRED=true must force (true, true), got (%v, %v)", req, explicit)
	}

	app, _, mfaHandler := newFullMFARoutingApp(t, db, cfg)
	adminApi := app.Group("/api/admin",
		middleware.AuthRequired(cfg),
		middleware.RequireAdmin(cfg),
		middleware.RequireMFACompleted(cfg),
	)
	adminApi.Post("/security/staff-mfa-policy", middleware.RequirePermission(cfg, "system:admins:manage"), mfaHandler.SetPlatformStaffPolicy)

	sa := models.User{Name: "Locked SA", Email: "sa-locked@catavor.test", PlatformRole: "superadmin", TwoFactorEnforced: true, TokenVersion: 1}
	if err := sa.SetPassword("SuperPass#2026!"); err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&sa).Error; err != nil {
		t.Fatal(err)
	}
	saSecret, _ := seedEnrolledMFAForUser(t, db, cfg, sa.ID, true)
	saTok, saJTI, saExp, _ := middleware.GenerateTokenWithIDVerified(&sa, nil, cfg)
	if _, err := services.CreateDurableUserSession(db, sa.ID, saJTI, saExp, "127.0.0.1", "sa-ua"); err != nil {
		t.Fatal(err)
	}

	saCode, err := security.GenerateTOTPCode(saSecret, security.TOTPStepAt(time.Now().UTC()))
	if err != nil {
		t.Fatal(err)
	}
	st, body, _ := doJSONReq(t, app, "POST", "/api/admin/security/staff-mfa-policy", saTok, map[string]interface{}{
		"required": false,
		"code":     saCode,
	})
	if st != fiber.StatusForbidden || body["code"] != "STAFF_MFA_POLICY_LOCKED" {
		t.Fatalf("expected 403 STAFF_MFA_POLICY_LOCKED when env locked, got %d (%v)", st, body)
	}
}
