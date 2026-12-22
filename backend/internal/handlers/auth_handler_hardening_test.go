package handlers

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
	"gorm.io/gorm"
)

func w5SetupAuthDB(t *testing.T, prefix string) *gorm.DB {
	t.Helper()
	db := w4OpenSharedMemoryDB(t, prefix)
	if sqlDB, err := db.DB(); err == nil {
		sqlDB.SetMaxOpenConns(1)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.UserSession{},
		&models.Store{},
		&models.Product{},
		&models.BlacklistedSlug{},
		&models.SubscriptionPlan{},
		&models.SubscriptionOrder{},
		&models.Coupon{},
		&models.CouponRedemption{},
		&models.EmailVerificationOTP{},
		&models.EmailJob{},
		&models.ActivityLog{},
		&models.Setting{},
		&models.MFAAuthCompletion{},
		&models.MFAChallengeFailure{},
		&models.MFAAccountLockout{},
		&models.UserPolicyAgreement{},
		&models.Notification{},
		&models.NotificationRead{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
	); err != nil {
		t.Fatalf("automigrate auth tables: %v", err)
	}
	return db
}

func w5EnrollUserMFA(t *testing.T, db *gorm.DB, cfg *config.Config, u *models.User) (string, []string) {
	t.Helper()
	secret, err := security.GenerateTOTPSecret()
	if err != nil {
		t.Fatalf("GenerateTOTPSecret: %v", err)
	}
	sealed, err := security.SealMFASecret(cfg.MFAEncryptionKey, secret)
	if err != nil {
		t.Fatalf("SealMFASecret: %v", err)
	}
	codes, hashes, err := security.GenerateBackupCodes(cfg.MFAEncryptionKey, 3)
	if err != nil {
		t.Fatalf("GenerateBackupCodes: %v", err)
	}
	hashBytes, _ := json.Marshal(hashes)
	hashStr := string(hashBytes)
	u.TwoFactorEnabled = true
	u.TwoFactorSecretEnc = &sealed
	u.TwoFactorBackupCodesHash = &hashStr
	if err := db.Model(&models.User{}).Where("id = ?", u.ID).Updates(map[string]interface{}{
		"two_factor_enabled":           true,
		"two_factor_secret_enc":        sealed,
		"two_factor_backup_codes_hash": hashStr,
	}).Error; err != nil {
		t.Fatalf("enroll user MFA: %v", err)
	}
	return secret, codes
}

func TestW5AuthHandler_GoogleTokenAndRegisterPaths(t *testing.T) {
	db := w5SetupAuthDB(t, "w5_auth_google_reg")
	cfg := &config.Config{
		AppEnv:             "local",
		JWTSecret:          "w5-auth-jwt-secret-32-chars-minimum",
		JWTExpirationHours: 12,
		GoogleClientID:     "w5-test-google-client-id",
	}
	h := NewAuthHandler(cfg, db)
	h.googleVerifier = func(cred, expectedClientID string) (string, string, string, string, error) {
		if cred == "valid-google-cred" && expectedClientID == "w5-test-google-client-id" {
			return "google-b@auth.test", "Google User B", "gid-bukti-b", "https://catavor.com/avatar.png", nil
		}
		return "", "", "", "", fmt.Errorf("invalid token")
	}

	// 1. Offline guards of verifyGoogleCredential + IssueGoogleRegistrationToken / verifyGoogleRegistrationToken
	if _, _, _, _, err := verifyGoogleCredential("tok", ""); err == nil {
		t.Fatalf("expected error when GOOGLE_CLIENT_ID empty")
	}
	if _, _, _, _, err := verifyGoogleCredential("   ", "client-id"); err == nil {
		t.Fatalf("expected error when credential empty")
	}
	if _, err := h.IssueGoogleRegistrationToken("", "gid-1"); err == nil {
		t.Fatalf("expected error on empty email")
	}
	if _, err := h.IssueGoogleRegistrationToken("a@b.com", ""); err == nil {
		t.Fatalf("expected error on empty googleID")
	}
	grt, err := h.IssueGoogleRegistrationToken("google-a@auth.test", "gid-bukti-a")
	if err != nil {
		t.Fatalf("IssueGoogleRegistrationToken: %v", err)
	}
	if gotGID, ok := h.verifyGoogleRegistrationToken(grt, "google-a@auth.test", "gid-bukti-a"); !ok || gotGID != "gid-bukti-a" {
		t.Fatalf("expected valid grt round-trip, got ok=%v gid=%q", ok, gotGID)
	}
	if _, ok := h.verifyGoogleRegistrationToken(grt, "other@auth.test", "gid-bukti-a"); ok {
		t.Fatalf("expected grt rejection for wrong email")
	}
	if _, ok := h.verifyGoogleRegistrationToken(grt, "google-a@auth.test", "wrong-gid"); ok {
		t.Fatalf("expected grt rejection for wrong googleID")
	}
	if _, ok := h.verifyGoogleRegistrationToken(grt+"tampered", "google-a@auth.test", "gid-bukti-a"); ok {
		t.Fatalf("expected grt rejection for tampered signature")
	}
	if _, ok := h.verifyGoogleRegistrationToken("not-prefixed", "google-a@auth.test", "gid-bukti-a"); ok {
		t.Fatalf("expected grt rejection without grt_ prefix")
	}
	hNoSecret := NewAuthHandler(&config.Config{}, db)
	if _, ok := hNoSecret.verifyGoogleRegistrationToken(grt, "google-a@auth.test", "gid-bukti-a"); ok {
		t.Fatalf("expected grt rejection when JWTSecret empty")
	}

	// Seed blacklisted & existing records for Register guards
	bannedUser := &models.User{Name: "Banned", Email: "banned-reg@auth.test", IsBlacklisted: true}
	mustCreate(t, db, bannedUser)
	mustCreate(t, db, &models.BlacklistedSlug{Slug: "slug-diblokir-reg", Reason: "policy"})
	existingOwner := &models.User{Name: "Existing", Email: "exist-reg@auth.test"}
	mustCreate(t, db, existingOwner)
	mustCreate(t, db, &models.Store{UserID: existingOwner.ID, Slug: "toko-sudah-ada", StoreTitle: "Existing Store"})
	mustCreate(t, db, &models.Store{UserID: existingOwner.ID, Slug: "toko-banned-store", StoreTitle: "Banned Store", DormancyStatus: "banned", IsBlacklisted: true})

	// Seed Bukti C user: existing Google user without store + active session
	gidC := "gid-bukti-c"
	googleCUser := &models.User{
		Name:     "Google User C",
		Email:    "google-c@auth.test",
		GoogleID: &gidC,
	}
	mustCreate(t, db, googleCUser)
	tokC, _ := w5IssueVerifiedBearer(t, db, cfg, googleCUser, nil)

	app := fiber.New()
	app.Post("/register", h.Register)

	// Forged google_id without valid proof -> 401 GOOGLE_VERIFICATION_REQUIRED
	if st, body := w5Req(t, app, http.MethodPost, "/register", `{
		"name":"Forger","email":"forger@auth.test","google_id":"fake-gid","store_slug":"toko-forger"
	}`, nil); st != http.StatusUnauthorized || !strings.Contains(body, "GOOGLE_VERIFICATION_REQUIRED") {
		t.Fatalf("forged google_id expected 401 GOOGLE_VERIFICATION_REQUIRED, got %d: %s", st, body)
	}

	// Bukti A: valid google_registration_token -> 200
	if st, body := w5Req(t, app, http.MethodPost, "/register", fmt.Sprintf(`{
		"name":"Google User A","email":"google-a@auth.test","google_id":"gid-bukti-a",
		"google_registration_token":"%s","store_slug":"toko-google-a","store_title":"Toko Google A","whatsapp_number":"081234567890"
	}`, grt), nil); st != http.StatusOK {
		t.Fatalf("Bukti A register expected 200, got %d: %s", st, body)
	}

	// Bukti B: valid credential via injected h.googleVerifier -> 200 (also verifies same WA number is allowed non-uniquely)
	if st, body := w5Req(t, app, http.MethodPost, "/register", `{
		"name":"Google User B","email":"google-b@auth.test","credential":"valid-google-cred",
		"store_slug":"toko-google-b","whatsapp_number":"081234567890"
	}`, nil); st != http.StatusOK {
		t.Fatalf("Bukti B register expected 200, got %d: %s", st, body)
	}

	// Bukti C: active authenticated Google session -> 200
	if st, body := w5Req(t, app, http.MethodPost, "/register", `{
		"name":"Google User C","email":"google-c@auth.test","google_id":"gid-bukti-c",
		"store_slug":"toko-google-c","store_title":"Toko Google C","whatsapp_number":"+62 812-3456-7890"
	}`, map[string]string{"Authorization": "Bearer " + tokC}); st != http.StatusOK {
		t.Fatalf("Bukti C register expected 200, got %d: %s", st, body)
	}

	// Slug & blacklist rejection matrix (using Bukti A fresh tokens)
	for _, tc := range []struct {
		email string
		slug  string
		want  int
	}{
		{"short@auth.test", "ab", http.StatusUnprocessableEntity},
		{"reserved@auth.test", "admin", http.StatusUnprocessableEntity},
		{"banned-reg@auth.test", "toko-baru-ban1", http.StatusForbidden},
		{"ok1@auth.test", "toko-banned-store", http.StatusForbidden},
		{"ok2@auth.test", "slug-diblokir-reg", http.StatusForbidden},
		{"ok3@auth.test", "toko-sudah-ada", http.StatusUnprocessableEntity},
	} {
		tokReg, err := h.IssueGoogleRegistrationToken(tc.email, "gid-"+tc.slug)
		if err != nil {
			t.Fatal(err)
		}
		st, body := w5Req(t, app, http.MethodPost, "/register", fmt.Sprintf(`{
			"name":"Test","email":"%s","google_id":"gid-%s",
			"google_registration_token":"%s","store_slug":"%s","whatsapp_number":"081234567890"
		}`, tc.email, tc.slug, tokReg, tc.slug), nil)
		if st != tc.want {
			t.Fatalf("register(%s, %s) expected %d, got %d: %s", tc.email, tc.slug, tc.want, st, body)
		}
	}
}

func TestW5AuthHandler_VerifyRefreshAndLogoutPaths(t *testing.T) {
	w3WithNilGlobalDB(t)
	cfg := testCfg()
	hNil := NewAuthHandler(cfg, nil)
	appNil := fiber.New()
	appNil.Get("/verify", hNil.VerifyToken)
	appNil.Post("/refresh", hNil.RefreshToken)
	if st, _ := w5Req(t, appNil, http.MethodGet, "/verify", "", nil); st != http.StatusServiceUnavailable {
		t.Fatalf("nil-DB VerifyToken expected 503, got %d", st)
	}
	if st, _ := w5Req(t, appNil, http.MethodPost, "/refresh", "", nil); st != http.StatusServiceUnavailable {
		t.Fatalf("nil-DB RefreshToken expected 503, got %d", st)
	}

	db := w5SetupAuthDB(t, "w5_auth_verify_refresh")
	h := NewAuthHandler(cfg, db)

	activeUser := &models.User{Name: "Active User", Email: "active@vrf.test", PlatformRole: "merchant"}
	mustCreate(t, db, activeUser)
	activeStore := &models.Store{UserID: activeUser.ID, Slug: "toko-active-vrf", StoreTitle: "Toko Active"}
	mustCreate(t, db, activeStore)
	activeUser.Store = activeStore
	activeUser.Stores = []models.Store{*activeStore}

	bannedUser := &models.User{Name: "Banned User", Email: "banned@vrf.test", PlatformRole: "merchant", IsBlacklisted: true}
	mustCreate(t, db, bannedUser)

	allBannedStoresUser := &models.User{Name: "Stores Banned", Email: "sbanned@vrf.test", PlatformRole: "merchant"}
	mustCreate(t, db, allBannedStoresUser)
	mustCreate(t, db, &models.Store{UserID: allBannedStoresUser.ID, Slug: "toko-sbanned", DormancyStatus: "banned", IsBlacklisted: true})

	var ctxUser *models.User
	var ctxClaims *middleware.JWTClaims
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		if ctxUser != nil {
			c.Locals("user", ctxUser)
		}
		if ctxClaims != nil {
			c.Locals("claims", ctxClaims)
		}
		return c.Next()
	})
	app.Get("/verify", h.VerifyToken)
	app.Post("/refresh", h.RefreshToken)
	app.Post("/logout", h.Logout)

	// Missing user -> 401
	if st, _ := w5Req(t, app, http.MethodGet, "/verify", "", nil); st != http.StatusUnauthorized {
		t.Fatalf("unauth VerifyToken expected 401, got %d", st)
	}
	if st, _ := w5Req(t, app, http.MethodPost, "/refresh", "", nil); st != http.StatusUnauthorized {
		t.Fatalf("unauth RefreshToken expected 401, got %d", st)
	}

	// Banned user -> 403 ACCOUNT_BANNED
	ctxUser = bannedUser
	if st, body := w5Req(t, app, http.MethodGet, "/verify", "", nil); st != http.StatusForbidden || !strings.Contains(body, "ACCOUNT_BANNED") {
		t.Fatalf("banned VerifyToken expected 403 ACCOUNT_BANNED, got %d: %s", st, body)
	}
	if st, body := w5Req(t, app, http.MethodPost, "/refresh", "", nil); st != http.StatusForbidden || !strings.Contains(body, "ACCOUNT_BANNED") {
		t.Fatalf("banned RefreshToken expected 403 ACCOUNT_BANNED, got %d: %s", st, body)
	}

	// Merchant with all stores banned -> 403 ACCOUNT_BANNED
	ctxUser = allBannedStoresUser
	if st, body := w5Req(t, app, http.MethodGet, "/verify", "", nil); st != http.StatusForbidden || !strings.Contains(body, "ACCOUNT_BANNED") {
		t.Fatalf("all-stores-banned VerifyToken expected 403, got %d: %s", st, body)
	}
	if st, body := w5Req(t, app, http.MethodPost, "/refresh", "", nil); st != http.StatusForbidden || !strings.Contains(body, "ACCOUNT_BANNED") {
		t.Fatalf("all-stores-banned RefreshToken expected 403, got %d: %s", st, body)
	}

	// Active user VerifyToken -> 200
	ctxUser = activeUser
	if st, body := w5Req(t, app, http.MethodGet, "/verify", "", map[string]string{"X-Store-Slug": activeStore.Slug}); st != http.StatusOK || !strings.Contains(body, "toko-active-vrf") {
		t.Fatalf("active VerifyToken expected 200, got %d: %s", st, body)
	}

	// RefreshToken guards: missing claims -> 401, absolute expired -> 401, revoked session -> 401
	ctxClaims = nil
	if st, body := w5Req(t, app, http.MethodPost, "/refresh", "", nil); st != http.StatusUnauthorized || !strings.Contains(body, "INVALID_TOKEN") {
		t.Fatalf("missing claims RefreshToken expected 401 INVALID_TOKEN, got %d: %s", st, body)
	}
	ctxClaims = &middleware.JWTClaims{
		UserID:            activeUser.ID,
		AbsoluteExpiresAt: jwt.NewNumericDate(time.Now().UTC().Add(-1 * time.Hour)),
		RegisteredClaims:  jwt.RegisteredClaims{ID: "abs-exp-jti"},
	}
	if st, body := w5Req(t, app, http.MethodPost, "/refresh", "", nil); st != http.StatusUnauthorized || !strings.Contains(body, "SESSION_ABSOLUTE_EXPIRED") {
		t.Fatalf("abs-expired RefreshToken expected 401, got %d: %s", st, body)
	}
	ctxClaims = &middleware.JWTClaims{
		UserID:            activeUser.ID,
		AbsoluteExpiresAt: jwt.NewNumericDate(time.Now().UTC().Add(48 * time.Hour)),
		RegisteredClaims:  jwt.RegisteredClaims{ID: "missing-sess-jti"},
	}
	if st, body := w5Req(t, app, http.MethodPost, "/refresh", "", nil); st != http.StatusUnauthorized || !strings.Contains(body, "SESSION_REVOKED") {
		t.Fatalf("missing session RefreshToken expected 401 SESSION_REVOKED, got %d: %s", st, body)
	}

	// Valid RefreshToken -> 200 + X-Refreshed-Token: 1
	bearerTok, sessJTI := w5IssueVerifiedBearer(t, db, cfg, activeUser, activeStore)
	ctxClaims = &middleware.JWTClaims{
		UserID:            activeUser.ID,
		MfaVerified:       true,
		AuthAt:            jwt.NewNumericDate(time.Now().UTC()),
		AbsoluteExpiresAt: jwt.NewNumericDate(time.Now().UTC().Add(48 * time.Hour)),
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        sessJTI,
			ExpiresAt: jwt.NewNumericDate(time.Now().UTC().Add(12 * time.Hour)),
		},
	}
	resp, raw := w5DoReq(t, app, http.MethodPost, "/refresh", "", nil)
	if resp.StatusCode != http.StatusOK || resp.Header.Get("X-Refreshed-Token") != "1" {
		t.Fatalf("valid RefreshToken expected 200 + X-Refreshed-Token=1, got %d: %s", resp.StatusCode, raw)
	}

	// Logout revoking claims + Authorization bearer + Cookie
	if st, _ := w5Req(t, app, http.MethodPost, "/logout", "", map[string]string{
		"Authorization": "Bearer " + bearerTok,
		"Cookie":        middleware.SessionCookieName + "=" + bearerTok,
	}); st != http.StatusOK {
		t.Fatalf("Logout expected 200, got %d", st)
	}
}

func TestW5AuthHandler_UpdateProfileSecurityAndMFAMatrix(t *testing.T) {
	cfg := testCfg()
	hNil := NewAuthHandler(cfg, nil)
	appNil := fiber.New()
	appNil.Put("/profile", hNil.UpdateProfile)
	if st, _ := w5Req(t, appNil, http.MethodPut, "/profile", `{}`, nil); st != http.StatusServiceUnavailable {
		t.Fatalf("nil-DB UpdateProfile expected 503, got %d", st)
	}

	db := w5SetupAuthDB(t, "w5_auth_update_profile")
	prevDB := database.DB
	database.DB = db
	t.Cleanup(func() { database.DB = prevDB })
	services.InitOTPService(db)

	h := NewAuthHandler(cfg, db)

	emailMain := "prof-main@w5auth.test"
	emailTaken := "prof-taken@w5auth.test"
	emailNew := "prof-new@w5auth.test"
	emailMFA := "prof-mfa@w5auth.test"
	t.Cleanup(func() {
		database.ResetLoginFailures(emailMain)
		database.ResetLoginFailures(emailNew)
		database.ResetLoginFailures(emailMFA)
	})

	uMain := &models.User{
		Name:              "Main Merchant",
		Email:             emailMain,
		PlatformRole:      "merchant",
		HasCustomPassword: true,
	}
	uMain.Password = fixturePasswordHash(t, "RahasiaLama123!")
	mustCreate(t, db, uMain)
	mustCreate(t, db, &models.Store{UserID: uMain.ID, Slug: "toko-prof-main", StoreTitle: "Toko Prof"})

	uTaken := &models.User{Name: "Taken", Email: emailTaken, PlatformRole: "merchant"}
	mustCreate(t, db, uTaken)

	uStaffNoMFA := &models.User{
		Name:              "Staff Unenrolled",
		Email:             "staff-unenrolled@w5auth.test",
		PlatformRole:      "superadmin",
		HasCustomPassword: true,
		TwoFactorEnabled:  false,
	}
	uStaffNoMFA.Password = fixturePasswordHash(t, "RahasiaLama123!")
	mustCreate(t, db, uStaffNoMFA)

	uMFA := &models.User{
		Name:              "MFA User",
		Email:             emailMFA,
		PlatformRole:      "merchant",
		HasCustomPassword: true,
	}
	uMFA.Password = fixturePasswordHash(t, "RahasiaLama123!")
	mustCreate(t, db, uMFA)
	mfaSecret, _ := w5EnrollUserMFA(t, db, cfg, uMFA)

	var ctxUser *models.User
	var ctxClaims *middleware.JWTClaims
	app := fiber.New()
	app.Put("/profile", func(c *fiber.Ctx) error {
		if ctxUser != nil {
			c.Locals("user", ctxUser)
		}
		if ctxClaims != nil {
			c.Locals("claims", ctxClaims)
		}
		return h.UpdateProfile(c)
	})

	// Unauth 401 & Bad JSON 400
	if st, _ := w5Req(t, app, http.MethodPut, "/profile", `{}`, nil); st != http.StatusUnauthorized {
		t.Fatalf("unauth UpdateProfile expected 401, got %d", st)
	}
	ctxUser = uMain
	ctxClaims = &middleware.JWTClaims{UserID: uMain.ID, AuthAt: jwt.NewNumericDate(time.Now().UTC())}
	if st, _ := w5Req(t, app, http.MethodPut, "/profile", `{bad`, nil); st != http.StatusBadRequest {
		t.Fatalf("bad JSON UpdateProfile expected 400, got %d", st)
	}

	// Simple name update -> 200
	if st, body := w5Req(t, app, http.MethodPut, "/profile", `{"name":"Main Merchant Updated"}`, nil); st != http.StatusOK {
		t.Fatalf("name UpdateProfile expected 200, got %d: %s", st, body)
	}

	// Email & Password validation rejections
	for _, tc := range []struct {
		name    string
		payload string
		want    int
	}{
		{"invalid_email", `{"email":"bukan-email"}`, http.StatusUnprocessableEntity},
		{"duplicate_email", fmt.Sprintf(`{"email":"%s"}`, emailTaken), http.StatusUnprocessableEntity},
		{"email_without_otp", fmt.Sprintf(`{"email":"%s"}`, emailNew), http.StatusUnprocessableEntity},
		{"missing_current_password", `{"password":"KatalogAman#2026"}`, http.StatusUnprocessableEntity},
		{"wrong_current_password", `{"current_password":"Salah123!","password":"KatalogAman#2026"}`, http.StatusUnprocessableEntity},
		{"weak_password", `{"current_password":"RahasiaLama123!","password":"123"}`, http.StatusUnprocessableEntity},
		{"mismatch_confirm", `{"current_password":"RahasiaLama123!","password":"KatalogAman#2026","confirm_password":"KatalogBeda#2026"}`, http.StatusUnprocessableEntity},
		{"same_password", `{"current_password":"RahasiaLama123!","password":"RahasiaLama123!"}`, http.StatusUnprocessableEntity},
	} {
		if st, body := w5Req(t, app, http.MethodPut, "/profile", tc.payload, nil); st != tc.want {
			t.Fatalf("UpdateProfile(%s) expected %d, got %d: %s", tc.name, tc.want, st, body)
		}
	}

	// Valid password change via CurrentPassword -> 200 + X-Refreshed-Token: 1
	resp, raw := w5DoReq(t, app, http.MethodPut, "/profile", `{
		"current_password":"RahasiaLama123!",
		"password":"KatalogAman#2026",
		"confirm_password":"KatalogAman#2026"
	}`, nil)
	if resp.StatusCode != http.StatusOK || resp.Header.Get("X-Refreshed-Token") != "1" {
		t.Fatalf("valid password change expected 200 + X-Refreshed-Token=1, got %d: %s", resp.StatusCode, raw)
	}

	// Valid password change via password_reset OTP -> 200
	resetOTP, err := services.GetOTPService().GenerateAndSendPasswordResetOTP(emailMain, uMain.Name)
	if err != nil {
		t.Fatalf("GenerateAndSendPasswordResetOTP: %v", err)
	}
	if st, body := w5Req(t, app, http.MethodPut, "/profile", fmt.Sprintf(`{
		"otp":"%s","password":"KatalogOTP#2026","confirm_password":"KatalogOTP#2026"
	}`, resetOTP), nil); st != http.StatusOK {
		t.Fatalf("OTP password change expected 200, got %d: %s", st, body)
	}

	// Email change: stale session without password -> 401 REAUTH_REQUIRED
	ctxClaims = &middleware.JWTClaims{UserID: uMain.ID, AuthAt: jwt.NewNumericDate(time.Now().UTC().Add(-2 * time.Hour))}
	if st, body := w5Req(t, app, http.MethodPut, "/profile", fmt.Sprintf(`{"email":"%s","new_email_otp":"123456"}`, emailNew), nil); st != http.StatusUnauthorized || !strings.Contains(body, "REAUTH_REQUIRED") {
		t.Fatalf("stale email change expected 401 REAUTH_REQUIRED, got %d: %s", st, body)
	}

	// Email change with fresh session + valid email_change OTP -> 200
	ctxClaims = &middleware.JWTClaims{UserID: uMain.ID, AuthAt: jwt.NewNumericDate(time.Now().UTC())}
	emailOTP, err := services.GetOTPService().GenerateAndSendEmailChangeOTP(emailNew, uMain.Name)
	if err != nil {
		t.Fatalf("GenerateAndSendEmailChangeOTP: %v", err)
	}
	if st, body := w5Req(t, app, http.MethodPut, "/profile", fmt.Sprintf(`{"email":"%s","new_email_otp":"%s"}`, emailNew, emailOTP), nil); st != http.StatusOK {
		t.Fatalf("valid email change expected 200, got %d: %s", st, body)
	}

	// MFA enforcement matrix on UpdateProfile
	ctxUser = uStaffNoMFA
	ctxClaims = &middleware.JWTClaims{UserID: uStaffNoMFA.ID, AuthAt: jwt.NewNumericDate(time.Now().UTC())}
	if st, body := w5Req(t, app, http.MethodPut, "/profile", `{"current_password":"RahasiaLama123!","password":"KatalogStaff#2026"}`, nil); st != http.StatusForbidden || !strings.Contains(body, "MFA_SETUP_REQUIRED") {
		t.Fatalf("unenrolled staff UpdateProfile expected 403 MFA_SETUP_REQUIRED, got %d: %s", st, body)
	}

	ctxUser = uMFA
	ctxClaims = &middleware.JWTClaims{
		UserID: uMFA.ID,
		AuthAt: jwt.NewNumericDate(time.Now().UTC()),
		RegisteredClaims: jwt.RegisteredClaims{
			ID: "mfa-cred-jti",
		},
	}
	if st, body := w5Req(t, app, http.MethodPut, "/profile", `{"current_password":"RahasiaLama123!","password":"KatalogMFA#2026"}`, nil); st != http.StatusPreconditionRequired || !strings.Contains(body, "MFA_STEP_UP_REQUIRED") {
		t.Fatalf("MFA missing code UpdateProfile expected 428, got %d: %s", st, body)
	}
	if st, body := w5Req(t, app, http.MethodPut, "/profile", `{"current_password":"RahasiaLama123!","password":"KatalogMFA#2026","mfa_code":"000000"}`, nil); st != http.StatusUnauthorized || !strings.Contains(body, "MFA_CODE_INVALID") {
		t.Fatalf("MFA invalid code UpdateProfile expected 401, got %d: %s", st, body)
	}
	// Reload uMFA cleanly because failed MFA attempt mutated in-memory password before transaction
	var freshMFA models.User
	if err := db.First(&freshMFA, uMFA.ID).Error; err != nil {
		t.Fatal(err)
	}
	ctxUser = &freshMFA
	totpCode, err := security.GenerateTOTPCode(mfaSecret, security.TOTPStepAt(time.Now().UTC()))
	if err != nil {
		t.Fatal(err)
	}
	if st, body := w5Req(t, app, http.MethodPut, "/profile", fmt.Sprintf(`{
		"current_password":"RahasiaLama123!","password":"KatalogMFA2#2026","mfa_code":"%s"
	}`, totpCode), nil); st != http.StatusOK {
		t.Fatalf("MFA valid TOTP UpdateProfile expected 200, got %d: %s", st, body)
	}
}

func TestW5AuthHandler_DeleteAccountGuards(t *testing.T) {
	cfg := testCfg()
	hNil := NewAuthHandler(cfg, nil)
	appNil := fiber.New()
	appNil.Delete("/account", hNil.DeleteAccount)
	if st, _ := w5Req(t, appNil, http.MethodDelete, "/account", `{}`, nil); st != http.StatusServiceUnavailable {
		t.Fatalf("nil-DB DeleteAccount expected 503, got %d", st)
	}

	db := w5SetupAuthDB(t, "w5_auth_delete_guards")
	h := NewAuthHandler(cfg, db)

	soleAdmin := &models.User{Name: "Sole SA", Email: "solesa@del.test", PlatformRole: "superadmin"}
	mustCreate(t, db, soleAdmin)

	merchantEmail := "merch@del.test"
	t.Cleanup(func() { database.ResetLoginFailures(merchantEmail) })
	merchant := &models.User{
		Name:              "Merchant Del",
		Email:             merchantEmail,
		PlatformRole:      "merchant",
		HasCustomPassword: true,
	}
	merchant.Password = fixturePasswordHash(t, "RahasiaKuat123!")
	mustCreate(t, db, merchant)

	oauthUser := &models.User{
		Name:              "OAuth Del",
		Email:             "oauth@del.test",
		PlatformRole:      "merchant",
		HasCustomPassword: false,
		Password:          "",
	}
	mustCreate(t, db, oauthUser)

	staffUnenrolled := &models.User{
		Name:              "Staff Del",
		Email:             "staff-del@del.test",
		PlatformRole:      "finance",
		HasCustomPassword: false,
		Password:          "",
		TwoFactorEnabled:  false,
	}
	mustCreate(t, db, staffUnenrolled)

	mfaUserEmail := "mfa-del@del.test"
	t.Cleanup(func() { database.ResetLoginFailures(mfaUserEmail) })
	mfaUser := &models.User{
		Name:              "MFA Del",
		Email:             mfaUserEmail,
		PlatformRole:      "merchant",
		HasCustomPassword: true,
	}
	mfaUser.Password = fixturePasswordHash(t, "RahasiaKuat123!")
	mustCreate(t, db, mfaUser)
	w5EnrollUserMFA(t, db, cfg, mfaUser)

	var ctxUser *models.User
	var ctxClaims *middleware.JWTClaims
	app := fiber.New()
	app.Delete("/account", func(c *fiber.Ctx) error {
		if ctxUser != nil {
			c.Locals("user", ctxUser)
		}
		if ctxClaims != nil {
			c.Locals("claims", ctxClaims)
		}
		return h.DeleteAccount(c)
	})

	// Unauth 401
	if st, _ := w5Req(t, app, http.MethodDelete, "/account", `{}`, nil); st != http.StatusUnauthorized {
		t.Fatalf("unauth DeleteAccount expected 401, got %d", st)
	}
	// Sole superadmin 403
	ctxUser = soleAdmin
	if st, _ := w5Req(t, app, http.MethodDelete, "/account", `{"confirm_phrase":"HAPUS AKUN SAYA"}`, nil); st != http.StatusForbidden {
		t.Fatalf("sole superadmin DeleteAccount expected 403, got %d", st)
	}
	// Bad JSON, wrong phrase, wrong password
	ctxUser = merchant
	if st, _ := w5Req(t, app, http.MethodDelete, "/account", `{bad`, nil); st != http.StatusBadRequest {
		t.Fatalf("bad JSON DeleteAccount expected 400, got %d", st)
	}
	if st, _ := w5Req(t, app, http.MethodDelete, "/account", `{"confirm_phrase":"SALAH","password":"RahasiaKuat123!"}`, nil); st != http.StatusBadRequest {
		t.Fatalf("wrong phrase DeleteAccount expected 400, got %d", st)
	}
	if st, _ := w5Req(t, app, http.MethodDelete, "/account", `{"confirmation":"HAPUS AKUN SAYA","password":"WrongPassword1!"}`, nil); st != http.StatusBadRequest {
		t.Fatalf("wrong password DeleteAccount expected 400, got %d", st)
	}
	// OAuth stale session -> 401 REAUTH_REQUIRED
	ctxUser = oauthUser
	ctxClaims = &middleware.JWTClaims{UserID: oauthUser.ID, AuthAt: jwt.NewNumericDate(time.Now().UTC().Add(-2 * time.Hour))}
	if st, body := w5Req(t, app, http.MethodDelete, "/account", `{"confirm_phrase":"HAPUS AKUN SAYA"}`, nil); st != http.StatusUnauthorized || !strings.Contains(body, "REAUTH_REQUIRED") {
		t.Fatalf("OAuth stale DeleteAccount expected 401 REAUTH_REQUIRED, got %d: %s", st, body)
	}
	// MFA unenrolled staff -> 403 MFA_SETUP_REQUIRED
	ctxUser = staffUnenrolled
	ctxClaims = &middleware.JWTClaims{UserID: staffUnenrolled.ID, AuthAt: jwt.NewNumericDate(time.Now().UTC())}
	if st, body := w5Req(t, app, http.MethodDelete, "/account", `{"confirm_phrase":"HAPUS AKUN SAYA"}`, nil); st != http.StatusForbidden || !strings.Contains(body, "MFA_SETUP_REQUIRED") {
		t.Fatalf("MFA unenrolled DeleteAccount expected 403, got %d: %s", st, body)
	}
	// MFA enrolled: missing code -> 428, invalid code -> 401
	ctxUser = mfaUser
	ctxClaims = &middleware.JWTClaims{UserID: mfaUser.ID, AuthAt: jwt.NewNumericDate(time.Now().UTC())}
	if st, body := w5Req(t, app, http.MethodDelete, "/account", `{"confirm_phrase":"HAPUS AKUN SAYA","password":"RahasiaKuat123!"}`, nil); st != http.StatusPreconditionRequired || !strings.Contains(body, "MFA_STEP_UP_REQUIRED") {
		t.Fatalf("MFA missing code DeleteAccount expected 428, got %d: %s", st, body)
	}
	if st, body := w5Req(t, app, http.MethodDelete, "/account", `{"confirm_phrase":"HAPUS AKUN SAYA","password":"RahasiaKuat123!","mfa_code":"000000"}`, nil); st != http.StatusUnauthorized || !strings.Contains(body, "MFA_CODE_INVALID") {
		t.Fatalf("MFA invalid code DeleteAccount expected 401, got %d: %s", st, body)
	}
}

func TestW5AuthHandler_DeleteAccountPostgres(t *testing.T) {
	pgDB := openDisposablePostgres(t)
	cfg := testCfg()
	h := NewAuthHandler(cfg, pgDB)

	email := "pg-del-account@catavor.test"
	t.Cleanup(func() { database.ResetLoginFailures(email) })

	user := &models.User{
		Name:              "PG Delete Account Merchant",
		Email:             email,
		PlatformRole:      "merchant",
		HasCustomPassword: true,
	}
	user.Password = fixturePasswordHash(t, "RahasiaKuat123!")
	mustCreate(t, pgDB, user)
	mfaSecret, _ := w5EnrollUserMFA(t, pgDB, cfg, user)

	dom := "hapus-akun.pgtest.id"
	store := &models.Store{
		UserID:       user.ID,
		Slug:         "pg-del-account-store",
		StoreTitle:   "PG Delete Account Store",
		Plan:         "free",
		CustomDomain: &dom,
	}
	mustCreate(t, pgDB, store)
	mustCreate(t, pgDB, &models.Product{
		StoreID:     store.ID,
		Name:        "Produk Ikut Terhapus",
		ProductType: "physical",
		Price:       security.MoneyFromRupiah(50000),
		IsActive:    true,
	})
	mustCreate(t, pgDB, &models.SupportTicket{
		TicketNumber: "TKT-W5-PG-DEL-1",
		StoreID:      &store.ID,
		UserID:       user.ID,
		Subject:      "Tiket Hapus Akun",
		Category:     "general",
		Status:       "open",
	})
	now := time.Now().UTC()
	_, sessJTI, sessExp, err := middleware.GenerateTokenWithOptions(user, store, cfg, middleware.TokenOptions{
		MFAVerified:       true,
		AuthAt:            now,
		AbsoluteExpiresAt: now.Add(7 * 24 * time.Hour),
	})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := services.CreateDurableUserSession(pgDB, user.ID, sessJTI, sessExp, "127.0.0.1", "pg-del-test"); err != nil {
		t.Fatal(err)
	}

	totpCode, err := security.GenerateTOTPCode(mfaSecret, security.TOTPStepAt(now))
	if err != nil {
		t.Fatal(err)
	}

	app := fiber.New()
	app.Delete("/account", func(c *fiber.Ctx) error {
		c.Locals("user", user)
		c.Locals("claims", &middleware.JWTClaims{
			UserID:            user.ID,
			StoreID:           store.ID,
			StoreSlug:         store.Slug,
			MfaVerified:       true,
			AuthAt:            jwt.NewNumericDate(now),
			AbsoluteExpiresAt: jwt.NewNumericDate(now.Add(7 * 24 * time.Hour)),
			RegisteredClaims: jwt.RegisteredClaims{
				ID:        sessJTI,
				ExpiresAt: jwt.NewNumericDate(sessExp),
			},
		})
		return h.DeleteAccount(c)
	})

	st, body := w5Req(t, app, http.MethodDelete, "/account", fmt.Sprintf(`{
		"confirm_phrase":"HAPUS AKUN SAYA",
		"password":"RahasiaKuat123!",
		"mfa_code":"%s"
	}`, totpCode), nil)
	if st != http.StatusOK {
		t.Fatalf("PG DeleteAccount expected 200, got %d: %s", st, body)
	}

	var uCnt, sCnt, pCnt, tCnt, sessCnt int64
	pgDB.Model(&models.User{}).Where("id = ?", user.ID).Count(&uCnt)
	pgDB.Model(&models.Store{}).Where("user_id = ?", user.ID).Count(&sCnt)
	pgDB.Model(&models.Product{}).Where("store_id = ?", store.ID).Count(&pCnt)
	pgDB.Model(&models.SupportTicket{}).Where("user_id = ?", user.ID).Count(&tCnt)
	pgDB.Model(&models.UserSession{}).Where("user_id = ?", user.ID).Count(&sessCnt)
	if uCnt != 0 || sCnt != 0 || pCnt != 0 || tCnt != 0 || sessCnt != 0 {
		t.Fatalf("expected all account records purged, got user=%d store=%d prod=%d ticket=%d sess=%d", uCnt, sCnt, pCnt, tCnt, sessCnt)
	}
}

func TestAuthHandler_ClearGoogleRegistration_AndManualSwitchAfterSSO(t *testing.T) {
	w3WithNilGlobalDB(t)
	cfg := testCfg()
	db := w5SetupAuthDB(t, "w5_clear_google_reg")
	h := NewAuthHandler(cfg, db)
	database.DB = db
	services.InitOTPService(db)

	// Seed free plan for Register
	mustCreate(t, db, &models.SubscriptionPlan{
		Code:     "free",
		Name:     "Free",
		IsActive: true,
		MaxItems: 50,
	})

	// 1. Storeless Google user (Case A incomplete onboarding)
	storelessGID := "gid-storeless-reset"
	storelessUser := &models.User{
		Name:         "Storeless Google",
		Email:        "storeless.sso@auth.test",
		GoogleID:     &storelessGID,
		PlatformRole: "merchant",
	}
	mustCreate(t, db, storelessUser)
	storelessTok, storelessJTI := w5IssueVerifiedBearer(t, db, cfg, storelessUser, nil)

	// 2. Active merchant with store (must NEVER have session cookie cleared by ClearGoogleRegistration)
	activeGID := "gid-active-merchant"
	activeUser := &models.User{
		Name:         "Active Merchant",
		Email:        "active.merchant@auth.test",
		GoogleID:     &activeGID,
		PlatformRole: "merchant",
	}
	mustCreate(t, db, activeUser)
	activeStore := &models.Store{UserID: activeUser.ID, Slug: "toko-active-keep", StoreTitle: "Toko Active Keep"}
	mustCreate(t, db, activeStore)
	activeTok, activeJTI := w5IssueVerifiedBearer(t, db, cfg, activeUser, activeStore)

	app := fiber.New()
	app.Post("/auth/clear-google-registration", h.ClearGoogleRegistration)
	app.Post("/auth/send-registration-otp", h.SendRegistrationOTP)
	app.Post("/register", h.Register)

	// A. ClearGoogleRegistration clears catavor_google_reg AND revokes storeless Google onboarding session
	reqStoreless := httptest.NewRequest(http.MethodPost, "/auth/clear-google-registration", nil)
	reqStoreless.AddCookie(&http.Cookie{Name: googleRegCookieName, Value: "grt_stale_token"})
	reqStoreless.AddCookie(&http.Cookie{Name: middleware.SessionCookieName, Value: storelessTok})
	respStoreless, err := app.Test(reqStoreless, -1)
	if err != nil {
		t.Fatalf("clear-google-registration storeless failed: %v", err)
	}
	if respStoreless.StatusCode != http.StatusOK {
		t.Fatalf("expected 200, got %d", respStoreless.StatusCode)
	}
	clearedGoogleCookie := false
	clearedSessionCookie := false
	for _, ck := range respStoreless.Cookies() {
		if ck.Name == googleRegCookieName && ck.MaxAge < 0 {
			clearedGoogleCookie = true
		}
		if ck.Name == middleware.SessionCookieName && ck.MaxAge < 0 {
			clearedSessionCookie = true
		}
	}
	if !clearedGoogleCookie {
		t.Fatalf("expected %s cookie to be cleared (MaxAge < 0)", googleRegCookieName)
	}
	if !clearedSessionCookie {
		t.Fatalf("expected storeless Google onboarding %s cookie to be cleared", middleware.SessionCookieName)
	}
	if !database.IsTokenBlacklisted(storelessJTI) {
		t.Fatalf("expected storeless Google onboarding session JTI to be blacklisted")
	}

	// B. ClearGoogleRegistration clears catavor_google_reg but PRESERVES active merchant session with a store
	reqActive := httptest.NewRequest(http.MethodPost, "/auth/clear-google-registration", nil)
	reqActive.AddCookie(&http.Cookie{Name: googleRegCookieName, Value: "grt_other"})
	reqActive.AddCookie(&http.Cookie{Name: middleware.SessionCookieName, Value: activeTok})
	respActive, err := app.Test(reqActive, -1)
	if err != nil {
		t.Fatalf("clear-google-registration active failed: %v", err)
	}
	if respActive.StatusCode != http.StatusOK {
		t.Fatalf("expected 200, got %d", respActive.StatusCode)
	}
	activeGoogleCleared := false
	activeSessionCleared := false
	for _, ck := range respActive.Cookies() {
		if ck.Name == googleRegCookieName && ck.MaxAge < 0 {
			activeGoogleCleared = true
		}
		if ck.Name == middleware.SessionCookieName && ck.MaxAge < 0 {
			activeSessionCleared = true
		}
	}
	if !activeGoogleCleared {
		t.Fatalf("expected %s cookie to be cleared for active user too", googleRegCookieName)
	}
	if activeSessionCleared || database.IsTokenBlacklisted(activeJTI) {
		t.Fatalf("must NOT revoke or clear session cookie of merchant who already owns a store")
	}

	// C. SendRegistrationOTP also clears any leftover catavor_google_reg cookie
	reqOTP := httptest.NewRequest(http.MethodPost, "/auth/send-registration-otp", strings.NewReader(`{"email":"manual.new@auth.test","name":"Manual User"}`))
	reqOTP.Header.Set("Content-Type", "application/json")
	reqOTP.AddCookie(&http.Cookie{Name: googleRegCookieName, Value: "grt_old_sso"})
	respOTP, err := app.Test(reqOTP, -1)
	if err != nil {
		t.Fatalf("send-registration-otp failed: %v", err)
	}
	if respOTP.StatusCode != http.StatusOK {
		t.Fatalf("send-registration-otp expected 200, got %d", respOTP.StatusCode)
	}
	otpClearedGoogleCookie := false
	for _, ck := range respOTP.Cookies() {
		if ck.Name == googleRegCookieName && ck.MaxAge < 0 {
			otpClearedGoogleCookie = true
		}
	}
	if !otpClearedGoogleCookie {
		t.Fatalf("SendRegistrationOTP must clear stale %s cookie", googleRegCookieName)
	}

	// D. Manual registration with a DIFFERENT email succeeds even if a stale catavor_google_reg cookie for SSO email exists
	staleGRT, err := h.IssueGoogleRegistrationToken("sso.previous@auth.test", "gid-prev-sso")
	if err != nil {
		t.Fatalf("issue stale GRT: %v", err)
	}
	// Seed verified OTP token for manual.new@auth.test
	manualToken := "vt_manual_switch_after_sso_12345"
	mustCreate(t, db, &models.EmailVerificationOTP{
		Email:     "manual.new@auth.test",
		Purpose:   "registration",
		OTPHash:   "consumed:manual_test",
		Token:     manualToken,
		ExpiresAt: time.Now().UTC().Add(15 * time.Minute),
	})

	reqManual := httptest.NewRequest(http.MethodPost, "/register", strings.NewReader(fmt.Sprintf(`{
		"name":"Manual User",
		"email":"manual.new@auth.test",
		"password":"KatalogBaru#9271!Qz",
		"verification_token":"%s",
		"store_name":"Toko Manual Baru",
		"store_slug":"toko-manual-baru",
		"whatsapp_number":"081234567890"
	}`, manualToken)))
	reqManual.Header.Set("Content-Type", "application/json")
	reqManual.AddCookie(&http.Cookie{Name: googleRegCookieName, Value: staleGRT})
	respManual, err := app.Test(reqManual, -1)
	if err != nil {
		t.Fatalf("manual register after SSO failed: %v", err)
	}
	if respManual.StatusCode != http.StatusOK {
		rawBody, _ := io.ReadAll(respManual.Body)
		t.Fatalf("manual register with different email expected 200, got %d: %s", respManual.StatusCode, string(rawBody))
	}

	var createdUser models.User
	if err := db.Where("LOWER(email) = ?", "manual.new@auth.test").First(&createdUser).Error; err != nil {
		t.Fatalf("expected manual.new@auth.test to be created: %v", err)
	}
	if createdUser.GoogleID != nil && *createdUser.GoogleID != "" {
		t.Fatalf("manual user must NOT inherit stale GoogleID, got %q", *createdUser.GoogleID)
	}
	if !createdUser.HasCustomPassword {
		t.Fatalf("manual user must have HasCustomPassword=true")
	}
}
