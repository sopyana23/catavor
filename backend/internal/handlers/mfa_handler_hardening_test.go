package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/mfa"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func w3SetupMFADB(t *testing.T) *gorm.DB {
	t.Helper()
	dsn := fmt.Sprintf("file:w3_mfa_%d?mode=memory&cache=shared", time.Now().UnixNano())
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.UserSession{},
		&models.Setting{},
		&models.ActivityLog{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
		&models.MFAAuthCompletion{},
		&models.MFAChallengeFailure{},
		&models.MFAAccountLockout{},
	); err != nil {
		t.Fatalf("automigrate mfa: %v", err)
	}
	return db
}

func w3MFACfg() *config.Config {
	return &config.Config{
		JWTSecret:          "w3-mfa-jwt-secret-key-at-least-32-bytes",
		MFAEncryptionKey:   "w3-mfa-enc-key-material-32-bytes-min!",
		JWTExpirationHours: 0, // Exercises default fallback hours=12 branch
	}
}

func w3FreshClaims(userID uint, slug string, age time.Duration) *middleware.JWTClaims {
	authAt := time.Now().UTC().Add(-age)
	return &middleware.JWTClaims{
		UserID:    userID,
		StoreSlug: slug,
		AuthAt:    jwt.NewNumericDate(authAt),
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        "w3-jti-fresh",
			IssuedAt:  jwt.NewNumericDate(authAt),
			ExpiresAt: jwt.NewNumericDate(time.Now().UTC().Add(time.Hour)),
		},
	}
}

func TestW3MFAHandler_GuardsReauthAndHelperEdges(t *testing.T) {
	db := w3SetupMFADB(t)
	cfg := w3MFACfg()

	// 1. guard: nil db / empty keyMat -> 503 MFA_SERVICE_UNAVAILABLE on all guarded endpoints
	unready := NewMFAHandler(cfg, nil, "", "", true)
	disabled := NewMFAHandler(cfg, db, cfg.MFAEncryptionKey, cfg.JWTSecret, false)
	appUnready := fiber.New()
	appUnready.Post("/start", unready.StartEnrollment)
	appUnready.Post("/confirm", unready.ConfirmEnrollment)
	appUnready.Post("/verify", unready.VerifyChallenge)
	appUnready.Post("/disable", unready.Disable)
	appUnready.Get("/status", unready.Status)
	appUnready.Put("/policy", unready.SetPlatformStaffPolicy)
	appUnready.Put("/policy-disabled", func(c *fiber.Ctx) error {
		c.Locals("user", &models.User{ID: 1, PlatformRole: "superadmin"})
		return disabled.SetPlatformStaffPolicy(c)
	})

	for _, ep := range []struct{ method, path string }{
		{http.MethodPost, "/start"},
		{http.MethodPost, "/confirm"},
		{http.MethodPost, "/verify"},
		{http.MethodPost, "/disable"},
		{http.MethodGet, "/status"},
		{http.MethodPut, "/policy"},
	} {
		r, b := doHardeningReq(t, appUnready, ep.method, ep.path, `{}`, map[string]string{"Content-Type": "application/json"})
		if r.StatusCode != http.StatusServiceUnavailable || !strings.Contains(b, "MFA_SERVICE_UNAVAILABLE") {
			t.Fatalf("unready %s %s status=%d body=%s, want 503", ep.method, ep.path, r.StatusCode, b)
		}
	}
	if r, b := doHardeningReq(t, appUnready, http.MethodPut, "/policy-disabled", `{"required":true}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusNotFound || !strings.Contains(b, "MFA_DISABLED") {
		t.Fatalf("policy required=true when disabled status=%d body=%s, want 404", r.StatusCode, b)
	}

	// 2. Unauthenticated user missing from Locals -> 401 UNAUTHENTICATED across endpoints
	h := NewMFAHandler(cfg, db, cfg.MFAEncryptionKey, cfg.JWTSecret, true)
	appNoUser := fiber.New()
	appNoUser.Post("/start", h.StartEnrollment)
	appNoUser.Post("/confirm", h.ConfirmEnrollment)
	appNoUser.Post("/disable", h.Disable)
	appNoUser.Get("/status", h.Status)
	appNoUser.Put("/policy", h.SetPlatformStaffPolicy)
	for _, ep := range []struct{ method, path string }{
		{http.MethodPost, "/start"},
		{http.MethodPost, "/confirm"},
		{http.MethodPost, "/disable"},
		{http.MethodGet, "/status"},
		{http.MethodPut, "/policy"},
	} {
		r, b := doHardeningReq(t, appNoUser, ep.method, ep.path, `{}`, map[string]string{"Content-Type": "application/json"})
		if r.StatusCode != http.StatusUnauthorized || !strings.Contains(b, "UNAUTHENTICATED") {
			t.Fatalf("no-user %s %s status=%d body=%s, want 401", ep.method, ep.path, r.StatusCode, b)
		}
	}

	// 3. Helper edge cases: createSecurityAuditTx nil tx + empty actor name fallback, resolvePrimaryStoreForSession
	if err := createSecurityAuditTx(nil, nil, nil, "TEST", "desc", nil, time.Now().UTC()); err != mfa.ErrStorageUnavailable {
		t.Fatalf("createSecurityAuditTx(nil) err=%v, want ErrStorageUnavailable", err)
	}
	uStore := models.Store{ID: 77, Slug: "solo-store", StoreTitle: "Solo"}
	fullSingle := &models.User{ID: 1, Store: &uStore}
	_, _, prim := resolvePrimaryStoreForSession(db, fullSingle, "solo-store")
	if prim == nil || prim.ID != 77 {
		t.Fatalf("resolvePrimaryStoreForSession fallback failed: %+v", prim)
	}
	fullEmptyActive := &models.User{ID: 1, Stores: []models.Store{uStore}}
	_, _, prim2 := resolvePrimaryStoreForSession(db, fullEmptyActive, "nonexistent-slug")
	if prim2 == nil || prim2.ID != 77 {
		t.Fatalf("resolvePrimaryStoreForSession stores[0] fallback failed: %+v", prim2)
	}

	// 4. requireFreshAuth: sse_ticket_auth rejected, expired setup_claims rejected, inline current_password wrong/locked/valid
	user := models.User{Name: "", Email: "w3-reauth@test.com", PlatformRole: "merchant", HasCustomPassword: true}
	if err := user.SetPassword("SandiKuat#2026"); err != nil {
		t.Fatal(err)
	}
	mustCreate(t, db, &user)
	t.Cleanup(func() {
		database.ResetLoginFailures(user.Email)
	})

	var (
		sseFlag     bool
		setupClaims *mfa.SetupClaims
		jwtClaims   *middleware.JWTClaims
	)
	appAuth := fiber.New()
	appAuth.Use(func(c *fiber.Ctx) error {
		c.Locals("user", &user)
		if sseFlag {
			c.Locals("sse_ticket_auth", true)
		}
		if setupClaims != nil {
			c.Locals("mfa_setup_claims", setupClaims)
		}
		if jwtClaims != nil {
			c.Locals("claims", jwtClaims)
		}
		return c.Next()
	})
	appAuth.Post("/start", h.StartEnrollment)
	appAuth.Get("/status", h.Status)

	// SSE ticket rejected on StartEnrollment & marks needs_reauth=true on Status
	sseFlag = true
	if r, b := doHardeningReq(t, appAuth, http.MethodPost, "/start", `{}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnauthorized || !strings.Contains(b, "REAUTH_REQUIRED") {
		t.Fatalf("sse StartEnrollment status=%d body=%s, want 401", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, appAuth, http.MethodGet, "/status", "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, `"needs_reauth":true`) {
		t.Fatalf("sse Status status=%d body=%s", r.StatusCode, b)
	}
	sseFlag = false

	// Expired setupClaims rejected on StartEnrollment
	past := time.Now().UTC().Add(-20 * time.Minute)
	setupClaims = &mfa.SetupClaims{
		UserID: user.ID,
		RegisteredClaims: jwt.RegisteredClaims{
			IssuedAt:  jwt.NewNumericDate(past),
			ExpiresAt: jwt.NewNumericDate(past.Add(5 * time.Minute)),
		},
	}
	if r, b := doHardeningReq(t, appAuth, http.MethodPost, "/start", `{}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnauthorized || !strings.Contains(b, "REAUTH_REQUIRED") {
		t.Fatalf("expired setupClaims status=%d body=%s, want 401", r.StatusCode, b)
	}
	// Fresh setupClaims marks needs_reauth=false on Status
	now := time.Now().UTC()
	setupClaims = &mfa.SetupClaims{
		UserID: user.ID,
		RegisteredClaims: jwt.RegisteredClaims{
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(10 * time.Minute)),
		},
	}
	if r, b := doHardeningReq(t, appAuth, http.MethodGet, "/status", "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, `"needs_reauth":false`) {
		t.Fatalf("fresh setupClaims Status status=%d body=%s", r.StatusCode, b)
	}
	setupClaims = nil

	// Stale JWT session + wrong inline current_password -> 401, repeated until ACCOUNT_LOCKED -> 429, then reset + valid current_password -> 200
	jwtClaims = w3FreshClaims(user.ID, "", 30*time.Minute)
	if r, _ := doHardeningReq(t, appAuth, http.MethodPost, "/start", `{"current_password":"WrongPassword1!"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnauthorized {
		t.Fatalf("wrong inline pwd status=%d, want 401", r.StatusCode)
	}
	for i := 0; i < 6; i++ {
		database.RecordLoginFailure(user.Email)
	}
	if r, b := doHardeningReq(t, appAuth, http.MethodPost, "/start", `{"current_password":"SandiKuat#2026"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusTooManyRequests || !strings.Contains(b, "ACCOUNT_LOCKED") {
		t.Fatalf("locked inline pwd status=%d body=%s, want 429 ACCOUNT_LOCKED", r.StatusCode, b)
	}
	database.ResetLoginFailures(user.Email)

	// Valid inline current_password succeeds and starts enrollment
	if r, b := doHardeningReq(t, appAuth, http.MethodPost, "/start", `{"current_password":"SandiKuat#2026"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusOK || !strings.Contains(b, `"setup_jti"`) {
		t.Fatalf("valid inline pwd StartEnrollment status=%d body=%s, want 200", r.StatusCode, b)
	}

	// StartEnrollment when user already has TwoFactorEnabled -> 409 MFA_ALREADY_ENABLED
	user.TwoFactorEnabled = true
	if r, b := doHardeningReq(t, appAuth, http.MethodPost, "/start", `{"current_password":"SandiKuat#2026"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusConflict || !strings.Contains(b, "MFA_ALREADY_ENABLED") {
		t.Fatalf("already enabled StartEnrollment status=%d body=%s, want 409", r.StatusCode, b)
	}
}

func TestW3MFAHandler_ConfirmVerifyDisablePolicy_ErrorsAndDIRBAC(t *testing.T) {
	w3WithNilGlobalDB(t)

	db := w3SetupMFADB(t)
	cfg := w3MFACfg()
	w3SeedRBACRole(t, db, "compliance", "compliance:reports:read", "compliance:reports:manage")

	// Staff user with compliance role seeded ONLY in isolated h.db while global database.DB == nil!
	staff := models.User{
		Name:              "",
		Email:             "w3-staff-mfa@test.com",
		PlatformRole:      "compliance",
		TokenVersion:      2,
		HasCustomPassword: true,
	}
	if err := staff.SetPassword("StaffPass#2026"); err != nil {
		t.Fatal(err)
	}
	mustCreate(t, db, &staff)
	h := NewMFAHandler(cfg, db, cfg.MFAEncryptionKey, cfg.JWTSecret, true)

	// 1. ConfirmEnrollment error matrix: bad JSON, stale auth, empty code, MFA_NOT_STARTED, MFA_LOCKED, MFA_SETUP_MISMATCH, MFA_SETUP_EXPIRED, priorFails exhausted, setupClaims version/non-mandatory/used, corrupt secret
	var (
		activeUser  = &staff
		activeClaim = w3FreshClaims(staff.ID, "", 1*time.Minute)
		activeSetup *mfa.SetupClaims
	)
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		c.Locals("user", activeUser)
		if activeClaim != nil {
			c.Locals("claims", activeClaim)
		}
		if activeSetup != nil {
			c.Locals("mfa_setup_claims", activeSetup)
		}
		return c.Next()
	})
	app.Post("/start", h.StartEnrollment)
	app.Post("/confirm", h.ConfirmEnrollment)
	app.Post("/verify", h.VerifyChallenge)
	app.Post("/disable", h.Disable)
	app.Put("/policy", h.SetPlatformStaffPolicy)

	// Bad JSON -> 400; empty code -> 422; stale auth -> 401
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/confirm", `{bad`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("confirm bad json status=%d, want 400", r.StatusCode)
	}
	if r, b := doHardeningReq(t, app, http.MethodPost, "/confirm", `{"code":""}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnprocessableEntity || !strings.Contains(b, "CODE_REQUIRED") {
		t.Fatalf("confirm empty code status=%d body=%s, want 422", r.StatusCode, b)
	}
	activeClaim = w3FreshClaims(staff.ID, "", 30*time.Minute)
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/confirm", `{"code":"123456"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnauthorized {
		t.Fatalf("confirm stale auth status=%d, want 401", r.StatusCode)
	}
	activeClaim = w3FreshClaims(staff.ID, "", 1*time.Minute)

	// MFA_NOT_STARTED -> 409
	if r, b := doHardeningReq(t, app, http.MethodPost, "/confirm", `{"code":"123456"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusConflict || !strings.Contains(b, "MFA_NOT_STARTED") {
		t.Fatalf("confirm not started status=%d body=%s, want 409", r.StatusCode, b)
	}

	// Lockout guard before tx -> 429 MFA_LOCKED
	lockUntil := time.Now().UTC().Add(5 * time.Minute)
	mustCreate(t, db, &models.MFAAccountLockout{UserID: staff.ID, FailedAttempts: 10, WindowStartedAt: time.Now().UTC(), LockedUntil: &lockUntil, UpdatedAt: time.Now().UTC()})
	if r, b := doHardeningReq(t, app, http.MethodPost, "/confirm", `{"code":"123456"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusTooManyRequests || !strings.Contains(b, "MFA_LOCKED") {
		t.Fatalf("confirm locked status=%d body=%s, want 429", r.StatusCode, b)
	}
	db.Where("user_id = ?", staff.ID).Delete(&models.MFAAccountLockout{})

	// Start enrollment to get secret + setup_jti
	rStart, bStart := doHardeningReq(t, app, http.MethodPost, "/start", `{}`, map[string]string{"Content-Type": "application/json"})
	if rStart.StatusCode != http.StatusOK {
		t.Fatalf("start enrollment failed: %d %s", rStart.StatusCode, bStart)
	}
	var startParsed struct {
		Data struct {
			Secret   string `json:"secret"`
			SetupJTI string `json:"setup_jti"`
		} `json:"data"`
	}
	_ = json.Unmarshal([]byte(bStart), &startParsed)

	// Mismatched setup_jti -> 409 MFA_SETUP_MISMATCH
	if r, b := doHardeningReq(t, app, http.MethodPost, "/confirm", `{"code":"123456","setup_jti":"wrong-jti"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusConflict || !strings.Contains(b, "MFA_SETUP_MISMATCH") {
		t.Fatalf("confirm setup mismatch status=%d body=%s, want 409", r.StatusCode, b)
	}

	// Exhausted prior failures on pendingJTI -> 401 MFA_SETUP_EXPIRED
	for i := 0; i < mfa.MaxChallengeFailures; i++ {
		mustCreate(t, db, &models.MFAChallengeFailure{
			TokenJTI:        startParsed.Data.SetupJTI,
			LeaseGeneration: int64(i + 1),
			UserID:          staff.ID,
			CreatedAt:       time.Now().UTC(),
		})
	}
	if r, b := doHardeningReq(t, app, http.MethodPost, "/confirm", `{"code":"123456"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnauthorized || !strings.Contains(b, "MFA_SETUP_EXPIRED") {
		t.Fatalf("confirm exhausted prior fails status=%d body=%s, want 401", r.StatusCode, b)
	}
	db.Where("token_jti = ?", startParsed.Data.SetupJTI).Delete(&models.MFAChallengeFailure{})

	// Expired pendingJTI -> 401 MFA_SETUP_EXPIRED
	expiredJTI, _, err := mfa.NewPendingSetupJTI(staff.ID, time.Now().UTC().Add(-2*time.Hour))
	if err != nil {
		t.Fatal(err)
	}
	db.Model(&models.User{}).Where("id = ?", staff.ID).Update("two_factor_setup_jti", expiredJTI)
	if r, b := doHardeningReq(t, app, http.MethodPost, "/confirm", `{"code":"123456"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnauthorized || !strings.Contains(b, "MFA_SETUP_EXPIRED") {
		t.Fatalf("confirm expired jti status=%d body=%s, want 401", r.StatusCode, b)
	}
	db.Model(&models.User{}).Where("id = ?", staff.ID).Update("two_factor_setup_jti", startParsed.Data.SetupJTI)

	// setupClaims with stale TokenVersion -> 401 PASSWORD_CHANGED
	now := time.Now().UTC()
	activeClaim = nil
	activeSetup = &mfa.SetupClaims{
		UserID:       staff.ID,
		TokenVersion: 1, // staff.TokenVersion is 2
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        "setup-jti-stale-ver",
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(10 * time.Minute)),
		},
	}
	if r, b := doHardeningReq(t, app, http.MethodPost, "/confirm", `{"code":"123456"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnauthorized || !strings.Contains(b, "PASSWORD_CHANGED") {
		t.Fatalf("confirm stale token_version status=%d body=%s, want 401", r.StatusCode, b)
	}

	// setupClaims when policy turned off (not mandatory) -> 401 MFA_SETUP_TOKEN_INVALID
	activeSetup.TokenVersion = 2
	mustCreate(t, db, &models.Setting{Key: mfa.SettingKeyPlatformStaffMFARequired, Value: "false"})
	if r, b := doHardeningReq(t, app, http.MethodPost, "/confirm", `{"code":"123456"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnauthorized || !strings.Contains(b, "MFA_SETUP_TOKEN_INVALID") {
		t.Fatalf("confirm non-mandatory setupClaims status=%d body=%s, want 401", r.StatusCode, b)
	}
	db.Model(&models.Setting{}).Where("key = ?", mfa.SettingKeyPlatformStaffMFARequired).Update("value", "true")

	// setupClaims already redeemed in MFAAuthCompletion -> 401 MFA_SETUP_TOKEN_USED
	mustCreate(t, db, &models.MFAAuthCompletion{
		Purpose:    mfa.SetupPurpose,
		TokenJTI:   activeSetup.ID,
		UserID:     staff.ID,
		FactorType: mfa.FactorTOTP,
		Status:     "redis_committed",
		CreatedAt:  now,
		UpdatedAt:  now,
		ExpiresAt:  now.Add(time.Hour),
	})
	if r, b := doHardeningReq(t, app, http.MethodPost, "/confirm", `{"code":"123456"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnauthorized || !strings.Contains(b, "MFA_SETUP_TOKEN_USED") {
		t.Fatalf("confirm reused setupClaims status=%d body=%s, want 401", r.StatusCode, b)
	}
	db.Where("token_jti = ?", activeSetup.ID).Delete(&models.MFAAuthCompletion{})

	// Corrupt secret ciphertext -> 500 MFA_SECRET_CORRUPT
	var savedStaff models.User
	db.First(&savedStaff, staff.ID)
	origEnc := *savedStaff.TwoFactorSecretEnc
	db.Model(&models.User{}).Where("id = ?", staff.ID).Update("two_factor_secret_enc", "corrupt:not-valid-aead")
	if r, b := doHardeningReq(t, app, http.MethodPost, "/confirm", `{"code":"123456"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusInternalServerError || !strings.Contains(b, "MFA_SECRET_CORRUPT") {
		t.Fatalf("confirm corrupt secret status=%d body=%s, want 500", r.StatusCode, b)
	}
	db.Model(&models.User{}).Where("id = ?", staff.ID).Update("two_factor_secret_enc", origEnc)

	// DI RBAC Regression on ConfirmEnrollment (database.DB == nil!): valid TOTP returns compliance:reports:read in user.permissions!
	codeNow, err := security.GenerateTOTPCode(startParsed.Data.Secret, security.TOTPStepAt(time.Now().UTC()))
	if err != nil {
		t.Fatal(err)
	}
	rConf, bConf := doHardeningReq(t, app, http.MethodPost, "/confirm", `{"code":"`+codeNow+`","setup_jti":"`+startParsed.Data.SetupJTI+`"}`, map[string]string{"Content-Type": "application/json"})
	if rConf.StatusCode != http.StatusOK {
		t.Fatalf("confirm DI RBAC status=%d body=%s, want 200", rConf.StatusCode, bConf)
	}
	if !strings.Contains(bConf, `"compliance:reports:read"`) {
		t.Fatalf("ConfirmEnrollment missing h.db RBAC permission compliance:reports:read when database.DB==nil: %s", bConf)
	}
	db.First(&staff, staff.ID)

	// 2. VerifyChallenge validation + error sentinel matrix + DI RBAC permission payload!
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/verify", `{bad`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("verify bad json status=%d, want 400", r.StatusCode)
	}
	if r, b := doHardeningReq(t, app, http.MethodPost, "/verify", `{"challenge":""}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnprocessableEntity || !strings.Contains(b, "CHALLENGE_REQUIRED") {
		t.Fatalf("verify missing challenge status=%d body=%s, want 422", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, app, http.MethodPost, "/verify", `{"challenge":"bogus.jwt.token","code":"123456"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnauthorized || !strings.Contains(b, "MFA_CHALLENGE_INVALID") {
		t.Fatalf("verify invalid challenge status=%d body=%s, want 401", r.StatusCode, b)
	}

	chalTok, _, _, err := mfa.IssueChallengeWithVersion(cfg.JWTSecret, staff.ID, staff.TokenVersion, time.Now().UTC())
	if err != nil {
		t.Fatal(err)
	}
	if r, b := doHardeningReq(t, app, http.MethodPost, "/verify", `{"challenge":"`+chalTok+`","factor_type":"sms","code":"123456"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnprocessableEntity || !strings.Contains(b, "FACTOR_UNSUPPORTED") {
		t.Fatalf("verify unsupported factor status=%d body=%s, want 422", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, app, http.MethodPost, "/verify", `{"challenge":"`+chalTok+`","code":""}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnprocessableEntity || !strings.Contains(b, "CODE_REQUIRED") {
		t.Fatalf("verify empty code status=%d body=%s, want 422", r.StatusCode, b)
	}

	// Same TOTP step used during ConfirmEnrollment -> MFA_CODE_REUSED (401)!
	if r, b := doHardeningReq(t, app, http.MethodPost, "/verify", `{"challenge":"`+chalTok+`","code":"`+codeNow+`","factor_type":"totp"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnauthorized || !strings.Contains(b, "MFA_CODE_REUSED") {
		t.Fatalf("verify TOTP replay status=%d body=%s, want 401 MFA_CODE_REUSED", r.StatusCode, b)
	}

	// Blacklisted non-staff merchant -> 403 USER_BLACKLISTED
	bannedMerch := models.User{Email: "w3-banned-merch@test.com", Name: "Banned Merch", PlatformRole: "merchant", IsBlacklisted: true, TokenVersion: 1}
	mustCreate(t, db, &bannedMerch)
	banChal, _, _, _ := mfa.IssueChallengeWithVersion(cfg.JWTSecret, bannedMerch.ID, 1, time.Now().UTC())
	if r, b := doHardeningReq(t, app, http.MethodPost, "/verify", `{"challenge":"`+banChal+`","code":"000000"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusForbidden || !strings.Contains(b, "USER_BLACKLISTED") {
		t.Fatalf("verify blacklisted status=%d body=%s, want 403 USER_BLACKLISTED", r.StatusCode, b)
	}

	// Unenrolled user -> 409 MFA_NOT_ENROLLED
	unenrolled := models.User{Email: "w3-unenrolled@test.com", Name: "Unenrolled", PlatformRole: "merchant", TokenVersion: 1}
	mustCreate(t, db, &unenrolled)
	unChal, _, _, _ := mfa.IssueChallengeWithVersion(cfg.JWTSecret, unenrolled.ID, 1, time.Now().UTC())
	if r, b := doHardeningReq(t, app, http.MethodPost, "/verify", `{"challenge":"`+unChal+`","code":"000000"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusConflict || !strings.Contains(b, "MFA_NOT_ENROLLED") {
		t.Fatalf("verify unenrolled status=%d body=%s, want 409 MFA_NOT_ENROLLED", r.StatusCode, b)
	}

	// DI RBAC Regression on VerifyChallenge (database.DB == nil!): rewind last TOTP step and redeem -> returns compliance:reports:read!
	db.Model(&models.User{}).Where("id = ?", staff.ID).Update("two_factor_last_totp_step", 0)
	rVer, bVer := doHardeningReq(t, app, http.MethodPost, "/verify", `{"challenge":"`+chalTok+`","code":"`+codeNow+`","factor_type":"totp"}`, map[string]string{"Content-Type": "application/json"})
	if rVer.StatusCode != http.StatusOK || !strings.Contains(bVer, `"compliance:reports:read"`) {
		t.Fatalf("VerifyChallenge DI RBAC status=%d body=%s", rVer.StatusCode, bVer)
	}

	// 3. Disable validation & error mapping for opt-in merchant
	merchant := models.User{Email: "w3-merch-dis@test.com", Name: "Merch Dis", PlatformRole: "merchant", TokenVersion: 1}
	mustCreate(t, db, &merchant)
	activeUser = &merchant
	activeSetup = nil
	activeClaim = w3FreshClaims(merchant.ID, "", 1*time.Minute)

	// Not enrolled -> 409 MFA_NOT_ENROLLED
	if r, b := doHardeningReq(t, app, http.MethodPost, "/disable", `{"code":"123456"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusConflict || !strings.Contains(b, "MFA_NOT_ENROLLED") {
		t.Fatalf("disable not enrolled status=%d body=%s, want 409", r.StatusCode, b)
	}

	// Enroll merchant directly
	mSec, _ := security.GenerateTOTPSecret()
	mSealed, _ := security.SealMFASecretForUser(cfg.MFAEncryptionKey, merchant.ID, mSec)
	stepNow := security.TOTPStepAt(time.Now().UTC())
	mCode, _ := security.GenerateTOTPCode(mSec, stepNow)
	db.Model(&models.User{}).Where("id = ?", merchant.ID).Updates(map[string]interface{}{
		"two_factor_enabled":        true,
		"two_factor_secret_enc":     mSealed,
		"two_factor_last_totp_step": stepNow, // Will trigger ErrReplay first!
	})
	db.First(&merchant, merchant.ID)
	activeUser = &merchant

	// Bad JSON -> 400; empty code -> 422; unsupported factor -> 422; replay -> 401; invalid code -> 401
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/disable", `{bad`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("disable bad json status=%d, want 400", r.StatusCode)
	}
	if r, b := doHardeningReq(t, app, http.MethodPost, "/disable", `{"code":""}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnprocessableEntity || !strings.Contains(b, "CODE_REQUIRED") {
		t.Fatalf("disable empty code status=%d body=%s, want 422", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, app, http.MethodPost, "/disable", `{"code":"123456","factor_type":"sms"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnprocessableEntity || !strings.Contains(b, "FACTOR_UNSUPPORTED") {
		t.Fatalf("disable unsupported factor status=%d body=%s, want 422", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, app, http.MethodPost, "/disable", `{"code":"`+mCode+`","factor_type":"totp"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnauthorized || !strings.Contains(b, "MFA_CODE_REUSED") {
		t.Fatalf("disable TOTP replay status=%d body=%s, want 401 MFA_CODE_REUSED", r.StatusCode, b)
	}
	db.Model(&models.User{}).Where("id = ?", merchant.ID).Update("two_factor_last_totp_step", 0)
	if r, b := doHardeningReq(t, app, http.MethodPost, "/disable", `{"code":"000000","factor_type":"totp"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnauthorized || !strings.Contains(b, "MFA_CODE_INVALID") {
		t.Fatalf("disable wrong code status=%d body=%s, want 401 MFA_CODE_INVALID", r.StatusCode, b)
	}
	// Happy path merchant disable -> 200
	if r, b := doHardeningReq(t, app, http.MethodPost, "/disable", `{"code":"`+mCode+`","factor_type":"totp"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusOK {
		t.Fatalf("disable happy path status=%d body=%s, want 200", r.StatusCode, b)
	}

	// 4. SetPlatformStaffPolicy: non-superadmin 403, missing required 400, stale auth 401, superadmin step-up error matrix & success
	activeUser = &staff
	activeClaim = w3FreshClaims(staff.ID, "", 1*time.Minute)
	if r, b := doHardeningReq(t, app, http.MethodPut, "/policy", `{"required":false}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusForbidden || !strings.Contains(b, "FORBIDDEN_SUPERADMIN_ONLY") {
		t.Fatalf("non-superadmin policy status=%d body=%s, want 403", r.StatusCode, b)
	}

	sSec, _ := security.GenerateTOTPSecret()
	super := models.User{Email: "w3-super@test.com", Name: "Super", PlatformRole: "superadmin", TwoFactorEnabled: true, TokenVersion: 1}
	mustCreate(t, db, &super)
	sSealed, _ := security.SealMFASecretForUser(cfg.MFAEncryptionKey, super.ID, sSec)
	sCode, _ := security.GenerateTOTPCode(sSec, stepNow)
	db.Model(&models.User{}).Where("id = ?", super.ID).Updates(map[string]interface{}{
		"two_factor_secret_enc":     sSealed,
		"two_factor_last_totp_step": stepNow, // trigger replay first
	})
	db.First(&super, super.ID)
	activeUser = &super
	activeClaim = w3FreshClaims(super.ID, "", 1*time.Minute)

	if r, b := doHardeningReq(t, app, http.MethodPut, "/policy", `{}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusBadRequest || !strings.Contains(b, "INVALID_BODY") {
		t.Fatalf("policy missing required status=%d body=%s, want 400", r.StatusCode, b)
	}
	activeClaim = w3FreshClaims(super.ID, "", 30*time.Minute)
	if r, _ := doHardeningReq(t, app, http.MethodPut, "/policy", `{"required":false}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnauthorized {
		t.Fatalf("policy stale auth status=%d, want 401", r.StatusCode)
	}
	activeClaim = w3FreshClaims(super.ID, "", 1*time.Minute)
	if r, b := doHardeningReq(t, app, http.MethodPut, "/policy", `{"required":false}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusPreconditionRequired || !strings.Contains(b, "MFA_STEP_UP_REQUIRED") {
		t.Fatalf("policy missing step-up code status=%d body=%s, want 428", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, app, http.MethodPut, "/policy", `{"required":false,"code":"`+sCode+`","factor_type":"totp"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnauthorized || !strings.Contains(b, "MFA_CODE_REUSED") {
		t.Fatalf("policy step-up replay status=%d body=%s, want 401 MFA_CODE_REUSED", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, app, http.MethodPut, "/policy", `{"required":false,"code":"123456","factor_type":"sms"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnprocessableEntity || !strings.Contains(b, "FACTOR_UNSUPPORTED") {
		t.Fatalf("policy step-up unsupported factor status=%d body=%s, want 422", r.StatusCode, b)
	}
	db.Model(&models.User{}).Where("id = ?", super.ID).Update("two_factor_last_totp_step", 0)
	if r, b := doHardeningReq(t, app, http.MethodPut, "/policy", `{"required":false,"code":"000000","factor_type":"totp"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnauthorized || !strings.Contains(b, "MFA_CODE_INVALID") {
		t.Fatalf("policy step-up invalid code status=%d body=%s, want 401", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, app, http.MethodPut, "/policy", `{"required":false,"code":"`+sCode+`","factor_type":"totp"}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusOK {
		t.Fatalf("policy disable valid TOTP status=%d body=%s, want 200", r.StatusCode, b)
	}
}
