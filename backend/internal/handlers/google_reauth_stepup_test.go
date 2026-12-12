package handlers

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"

	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
	"gorm.io/gorm"
)

func openStepUpTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	db := newTestDB(t)
	if err := db.AutoMigrate(
		&models.BlacklistedSlug{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	return db
}

func doStepUpJSONReq(t *testing.T, app *fiber.App, method, target string, payload any) (int, map[string]any, string) {
	t.Helper()
	var bodyBytes []byte
	if payload != nil {
		var err error
		bodyBytes, err = json.Marshal(payload)
		if err != nil {
			t.Fatalf("marshal payload: %v", err)
		}
	}
	req := httptest.NewRequest(method, target, bytes.NewReader(bodyBytes))
	req.Header.Set("Content-Type", "application/json")
	res, err := app.Test(req, 10000)
	if err != nil {
		t.Fatalf("%s %s failed: %v", method, target, err)
	}
	defer res.Body.Close()
	buf := new(bytes.Buffer)
	_, _ = buf.ReadFrom(res.Body)
	raw := buf.String()
	var parsed map[string]any
	_ = json.Unmarshal([]byte(raw), &parsed)
	return res.StatusCode, parsed, raw
}

func TestGoogleStepUpReauth_EndToEndGuardsAndReplay(t *testing.T) {
	db := openStepUpTestDB(t)
	cfg := testCfg()
	cfg.MFAEnabled = false

	gid := "gid-sso-stepup-1"
	gidOther := "gid-sso-other-9"
	ssoUser := &models.User{
		Name:              "SSO Owner",
		Email:             "sso-owner@catavor.test",
		PlatformRole:      "merchant",
		GoogleID:          &gid,
		HasCustomPassword: false,
		Password:          "",
		TokenVersion:      1,
	}
	if err := db.Create(ssoUser).Error; err != nil {
		t.Fatal(err)
	}

	otherUser := &models.User{
		Name:              "SSO Other",
		Email:             "sso-other@catavor.test",
		PlatformRole:      "merchant",
		GoogleID:          &gidOther,
		HasCustomPassword: false,
		Password:          "",
		TokenVersion:      1,
	}
	if err := db.Create(otherUser).Error; err != nil {
		t.Fatal(err)
	}

	storeA := &models.Store{
		UserID:     ssoUser.ID,
		Slug:       "toko-sso-satu",
		StoreTitle: "Toko SSO Satu",
		Plan:       "free",
	}
	storeB := &models.Store{
		UserID:     ssoUser.ID,
		Slug:       "toko-sso-dua",
		StoreTitle: "Toko SSO Dua",
		Plan:       "free",
	}
	if err := db.Create(storeA).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Create(storeB).Error; err != nil {
		t.Fatal(err)
	}

	ah := NewAuthHandler(cfg, db)
	ah.googleVerifier = func(credentialStr, expectedClientID string) (string, string, string, string, error) {
		switch credentialStr {
		case "valid-owner":
			return "sso-owner@catavor.test", "SSO Owner", gid, "", nil
		case "wrong-email":
			return "attacker@evil.test", "Attacker", gid, "", nil
		case "wrong-gid":
			return "sso-owner@catavor.test", "SSO Owner", "gid-hijack-999", "", nil
		default:
			return "", "", "", "", errors.New("invalid google token")
		}
	}
	sh := NewStoreHandler(db, cfg)

	activeActor := ssoUser
	activeStore := storeA
	isSSE := false
	freshClaims := func(u *models.User) *middleware.JWTClaims {
		return &middleware.JWTClaims{
			UserID: u.ID,
			AuthAt: jwt.NewNumericDate(time.Now().UTC()),
		}
	}

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Use(func(c *fiber.Ctx) error {
		c.Locals("user", activeActor)
		c.Locals("store", activeStore)
		c.Locals("claims", freshClaims(activeActor))
		if isSSE {
			c.Locals("sse_ticket_auth", true)
		}
		return c.Next()
	})
	app.Post("/auth/reauth/google", ah.GoogleReauth)
	app.Post("/profile", ah.UpdateProfile)
	app.Delete("/stores/:id", sh.DeleteStore)
	app.Delete("/user/account", ah.DeleteAccount)

	// 1. GoogleReauth rejects SSE, missing credential, invalid credential, email mismatch, GoogleID mismatch
	isSSE = true
	if st, body, _ := doStepUpJSONReq(t, app, http.MethodPost, "/auth/reauth/google", map[string]string{"token": "valid-owner"}); st != http.StatusUnauthorized || body["code"] != "SSE_TICKET_SCOPE_VIOLATION" {
		t.Fatalf("SSE reauth expected 401 SSE_TICKET_SCOPE_VIOLATION, got %d (%v)", st, body)
	}
	isSSE = false

	if st, body, _ := doStepUpJSONReq(t, app, http.MethodPost, "/auth/reauth/google", map[string]string{}); st != http.StatusUnauthorized || body["code"] != "GOOGLE_VERIFICATION_REQUIRED" {
		t.Fatalf("missing cred expected 401 GOOGLE_VERIFICATION_REQUIRED, got %d (%v)", st, body)
	}
	if st, body, _ := doStepUpJSONReq(t, app, http.MethodPost, "/auth/reauth/google", map[string]string{"token": "bad-tok"}); st != http.StatusUnauthorized || body["code"] != "GOOGLE_VERIFICATION_REQUIRED" {
		t.Fatalf("bad cred expected 401 GOOGLE_VERIFICATION_REQUIRED, got %d (%v)", st, body)
	}
	if st, body, _ := doStepUpJSONReq(t, app, http.MethodPost, "/auth/reauth/google", map[string]string{"token": "wrong-email"}); st != http.StatusUnauthorized || body["code"] != "GOOGLE_EMAIL_MISMATCH" {
		t.Fatalf("email mismatch expected 401 GOOGLE_EMAIL_MISMATCH, got %d (%v)", st, body)
	}
	if st, body, _ := doStepUpJSONReq(t, app, http.MethodPost, "/auth/reauth/google", map[string]string{"token": "wrong-gid"}); st != http.StatusUnauthorized || body["code"] != "GOOGLE_IDENTITY_MISMATCH" {
		t.Fatalf("google_id mismatch expected 401 GOOGLE_IDENTITY_MISMATCH, got %d (%v)", st, body)
	}

	// 2. Fresh (<10m) pure SSO session WITHOUT google_reauth_token MUST BE BLOCKED on all 3 sensitive actions
	if st, body, _ := doStepUpJSONReq(t, app, http.MethodPost, "/profile", map[string]string{
		"name":             "SSO Owner",
		"password":         "CadanganKuat#2026",
		"confirm_password": "CadanganKuat#2026",
	}); st != http.StatusUnauthorized || body["code"] != "REAUTH_REQUIRED" || body["requires_google_reauth"] != true {
		t.Fatalf("fresh SSO set backup password without reauth expected 401 REAUTH_REQUIRED, got %d (%v)", st, body)
	}
	var checkUnchanged models.User
	_ = db.First(&checkUnchanged, ssoUser.ID).Error
	if checkUnchanged.HasCustomPassword {
		t.Fatal("HasCustomPassword must stay false after rejected set backup password")
	}

	if st, body, _ := doStepUpJSONReq(t, app, http.MethodDelete, fmt.Sprintf("/stores/%d", storeA.ID), map[string]string{
		"confirm_slug": "toko-sso-satu",
	}); st != http.StatusUnauthorized || body["code"] != "REAUTH_REQUIRED" || body["requires_google_reauth"] != true {
		t.Fatalf("fresh SSO DeleteStore without reauth expected 401 REAUTH_REQUIRED, got %d (%v)", st, body)
	}

	if st, body, _ := doStepUpJSONReq(t, app, http.MethodDelete, "/user/account", map[string]string{
		"confirm_phrase": "HAPUS AKUN SAYA",
	}); st != http.StatusUnauthorized || body["code"] != "REAUTH_REQUIRED" || body["requires_google_reauth"] != true {
		t.Fatalf("fresh SSO DeleteAccount without reauth expected 401 REAUTH_REQUIRED, got %d (%v)", st, body)
	}

	// 3. Issue valid Google re-auth token -> cross-user rejection -> non-destructive typo -> single-use consume -> replay rejection
	stReauth, bodyReauth, _ := doStepUpJSONReq(t, app, http.MethodPost, "/auth/reauth/google", map[string]string{"token": "valid-owner"})
	if stReauth != http.StatusOK || bodyReauth["success"] != true {
		t.Fatalf("valid GoogleReauth expected 200, got %d (%v)", stReauth, bodyReauth)
	}
	tokForStore, _ := bodyReauth["google_reauth_token"].(string)
	if !strings.HasPrefix(tokForStore, googleReauthTokenPrefix) {
		t.Fatalf("unexpected google_reauth_token prefix: %q", tokForStore)
	}

	// Cross-user token bound check
	activeActor = otherUser
	if st, body, _ := doStepUpJSONReq(t, app, http.MethodDelete, "/user/account", map[string]string{
		"confirm_phrase":      "HAPUS AKUN SAYA",
		"google_reauth_token": tokForStore,
	}); st != http.StatusUnauthorized || body["code"] != "REAUTH_REQUIRED" {
		t.Fatalf("cross-user reauth token must be rejected 401, got %d (%v)", st, body)
	}
	activeActor = ssoUser

	// Typo in confirm_slug must NOT burn tokForStore (must remain peekable & unconsumed)
	if st, _, _ := doStepUpJSONReq(t, app, http.MethodDelete, fmt.Sprintf("/stores/%d", storeA.ID), map[string]string{
		"confirm_slug":        "typo-slug",
		"google_reauth_token": tokForStore,
	}); st != http.StatusBadRequest {
		t.Fatalf("wrong slug expected 400, got %d", st)
	}
	if !PeekGoogleReauthToken(cfg, ssoUser, tokForStore) {
		t.Fatal("failed confirm_slug check must NOT consume google_reauth_token")
	}

	// Single-use consume & immediate replay rejection on tokForStore
	if !ConsumeGoogleReauthToken(cfg, ssoUser, tokForStore) {
		t.Fatal("expected first ConsumeGoogleReauthToken to succeed")
	}
	if PeekGoogleReauthToken(cfg, ssoUser, tokForStore) || ConsumeGoogleReauthToken(cfg, ssoUser, tokForStore) {
		t.Fatal("consumed google_reauth_token must never succeed a second time")
	}
	if st, body, _ := doStepUpJSONReq(t, app, http.MethodDelete, fmt.Sprintf("/stores/%d", storeB.ID), map[string]string{
		"confirm_slug":        "toko-sso-dua",
		"google_reauth_token": tokForStore,
	}); st != http.StatusUnauthorized || body["code"] != "REAUTH_REQUIRED" {
		t.Fatalf("replayed google_reauth_token on DeleteStore expected 401 REAUTH_REQUIRED, got %d (%v)", st, body)
	}
	if st, body, _ := doStepUpJSONReq(t, app, http.MethodDelete, "/user/account", map[string]string{
		"confirm_phrase":      "HAPUS AKUN SAYA",
		"google_reauth_token": tokForStore,
	}); st != http.StatusUnauthorized || body["code"] != "REAUTH_REQUIRED" {
		t.Fatalf("replayed google_reauth_token on DeleteAccount expected 401 REAUTH_REQUIRED, got %d (%v)", st, body)
	}

	// 4. Separate fresh pure SSO user setting first backup password requires valid google_reauth_token & rotates TokenVersion
	gidPwd := "gid-sso-pwd-2"
	ssoPwdUser := &models.User{
		Name:              "SSO Backup User",
		Email:             "sso-backup@catavor.test",
		PlatformRole:      "merchant",
		GoogleID:          &gidPwd,
		HasCustomPassword: false,
		Password:          "",
		TokenVersion:      1,
	}
	if err := db.Create(ssoPwdUser).Error; err != nil {
		t.Fatal(err)
	}
	ah.googleVerifier = func(credentialStr, expectedClientID string) (string, string, string, string, error) {
		if credentialStr == "valid-backup" {
			return "sso-backup@catavor.test", "SSO Backup User", gidPwd, "", nil
		}
		return "", "", "", "", errors.New("bad")
	}
	activeActor = ssoPwdUser
	_, bodyPwdTok, _ := doStepUpJSONReq(t, app, http.MethodPost, "/auth/reauth/google", map[string]string{"token": "valid-backup"})
	tokPwd, _ := bodyPwdTok["google_reauth_token"].(string)

	if st, body, raw := doStepUpJSONReq(t, app, http.MethodPost, "/profile", map[string]string{
		"name":                "SSO Backup User",
		"password":            "CadanganKuat#2026",
		"confirm_password":    "CadanganKuat#2026",
		"google_reauth_token": tokPwd,
	}); st != http.StatusOK || body["success"] != true {
		t.Fatalf("UpdateProfile first backup password with google_reauth_token expected 200, got %d: %s", st, raw)
	}

	var updatedPwdUser models.User
	if err := db.First(&updatedPwdUser, ssoPwdUser.ID).Error; err != nil {
		t.Fatal(err)
	}
	if !updatedPwdUser.HasCustomPassword || !updatedPwdUser.CheckPassword("CadanganKuat#2026") {
		t.Fatal("expected HasCustomPassword=true and password hash persisted after valid Google re-auth")
	}
	// Once TokenVersion bumped and tokPwd consumed, replay fails
	if ConsumeGoogleReauthToken(cfg, &updatedPwdUser, tokPwd) {
		t.Fatal("reused google_reauth_token must never succeed twice")
	}
}

func TestGoogleStepUpReauth_DeleteStoreAndAccount_DisposablePostgres(t *testing.T) {
	pgDB := openDisposablePostgres(t)
	cfg := testCfg()
	cfg.MFAEnabled = false

	gid := "gid-pg-stepup-1"
	user := &models.User{
		Name:              "PG SSO Owner",
		Email:             "pg-sso-stepup@catavor.test",
		PlatformRole:      "merchant",
		GoogleID:          &gid,
		HasCustomPassword: false,
		Password:          "",
		TokenVersion:      1,
	}
	mustCreate(t, pgDB, user)

	stA := &models.Store{UserID: user.ID, Slug: "pg-sso-satu", StoreTitle: "PG SSO Satu", Plan: "free"}
	stB := &models.Store{UserID: user.ID, Slug: "pg-sso-dua", StoreTitle: "PG SSO Dua", Plan: "free"}
	mustCreate(t, pgDB, stA)
	mustCreate(t, pgDB, stB)

	ah := NewAuthHandler(cfg, pgDB)
	ah.googleVerifier = func(credentialStr, expectedClientID string) (string, string, string, string, error) {
		if credentialStr == "pg-valid" {
			return "pg-sso-stepup@catavor.test", "PG SSO Owner", gid, "", nil
		}
		return "", "", "", "", errors.New("bad")
	}
	sh := NewStoreHandler(pgDB, cfg)

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Use(func(c *fiber.Ctx) error {
		c.Locals("user", user)
		c.Locals("claims", &middleware.JWTClaims{UserID: user.ID, AuthAt: jwt.NewNumericDate(time.Now().UTC())})
		return c.Next()
	})
	app.Post("/auth/reauth/google", ah.GoogleReauth)
	app.Delete("/stores/:id", sh.DeleteStore)
	app.Delete("/user/account", ah.DeleteAccount)

	_, bodyStoreTok, _ := doStepUpJSONReq(t, app, http.MethodPost, "/auth/reauth/google", map[string]string{"token": "pg-valid"})
	tokStore, _ := bodyStoreTok["google_reauth_token"].(string)
	if st, body, raw := doStepUpJSONReq(t, app, http.MethodDelete, fmt.Sprintf("/stores/%d", stA.ID), map[string]string{
		"confirm_slug":        "pg-sso-satu",
		"google_reauth_token": tokStore,
	}); st != http.StatusOK || body["success"] != true {
		t.Fatalf("PG DeleteStore with google_reauth_token expected 200, got %d: %s", st, raw)
	}

	_, bodyAccTok, _ := doStepUpJSONReq(t, app, http.MethodPost, "/auth/reauth/google", map[string]string{"token": "pg-valid"})
	tokAcc, _ := bodyAccTok["google_reauth_token"].(string)
	if st, body, raw := doStepUpJSONReq(t, app, http.MethodDelete, "/user/account", map[string]string{
		"confirm_phrase":      "HAPUS AKUN SAYA",
		"google_reauth_token": tokAcc,
	}); st != http.StatusOK || body["success"] != true {
		t.Fatalf("PG DeleteAccount with google_reauth_token expected 200, got %d: %s", st, raw)
	}
}
