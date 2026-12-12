package handlers

import (
	"net/http"
	"testing"
	"time"

	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
)

func TestCheckSlug_TautanTerminologyAndGuards(t *testing.T) {
	db := openStepUpTestDB(t)
	owner := models.User{
		Name:         "Owner Qassotes",
		Email:        "qassotes@example.com",
		PlatformRole: "merchant",
	}
	if err := owner.SetPassword("StrongPass!123"); err != nil {
		t.Fatalf("set password: %v", err)
	}
	if err := db.Create(&owner).Error; err != nil {
		t.Fatalf("create owner: %v", err)
	}
	if err := db.Create(&models.Store{UserID: owner.ID, Slug: "qassotes-used", StoreTitle: "Qassotes Used"}).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}

	cfg := testCfg()
	sh := NewStoreHandler(db, cfg)
	app := fiber.New()
	app.Get("/api/stores/check/:slug", sh.CheckSlug)

	code, body, raw := doStepUpJSONReq(t, app, http.MethodGet, "/api/stores/check/qassotes", nil)
	if code != http.StatusOK || body["available"] != true || body["message"] != "Tautan tersedia!" {
		t.Fatalf("available slug check = %d body=%s", code, raw)
	}

	code, body, raw = doStepUpJSONReq(t, app, http.MethodGet, "/api/stores/check/qassotes-used", nil)
	if code != http.StatusOK || body["available"] != false || body["message"] != "Tautan sudah terpakai." {
		t.Fatalf("used slug check = %d body=%s", code, raw)
	}

	code, body, raw = doStepUpJSONReq(t, app, http.MethodGet, "/api/stores/check/ab", nil)
	if code != http.StatusOK || body["available"] != false || body["message"] != "Tautan katalog minimal 3 karakter." {
		t.Fatalf("short slug check = %d body=%s", code, raw)
	}

	code, body, raw = doStepUpJSONReq(t, app, http.MethodGet, "/api/stores/check/admin", nil)
	if code != http.StatusOK || body["available"] != false || body["message"] != "Tautan ini adalah kata kunci sistem yang dicadangkan." {
		t.Fatalf("reserved slug check = %d body=%s", code, raw)
	}
}

func TestUpdateProfile_ReturnsStoreAndRoleMetadata(t *testing.T) {
	db := openStepUpTestDB(t)
	user := models.User{
		Name:              "SSO Owner",
		Email:             "sso-profile@example.com",
		PlatformRole:      "merchant",
		HasCustomPassword: false,
		IsPasswordChanged: true,
	}
	if err := user.SetPassword("SeedHash!123"); err != nil {
		t.Fatalf("set password: %v", err)
	}
	if err := db.Create(&user).Error; err != nil {
		t.Fatalf("create user: %v", err)
	}
	store := models.Store{
		UserID:     user.ID,
		Slug:       "toko-qassotes",
		StoreTitle: "Toko Qassotes",
		StoreTheme: "navy",
		Plan:       "free",
	}
	if err := db.Create(&store).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}
	if err := db.Create(&models.UserSession{
		UserID:    user.ID,
		TokenID:   "jti-profile-meta",
		ExpiresAt: time.Now().UTC().Add(time.Hour),
	}).Error; err != nil {
		t.Fatalf("create session: %v", err)
	}

	cfg := testCfg()
	ah := NewAuthHandler(cfg, db)
	app := fiber.New()
	app.Post("/api/profile", func(c *fiber.Ctx) error {
		var u models.User
		if err := db.Preload("Store").First(&u, user.ID).Error; err != nil {
			return err
		}
		c.Locals("user", &u)
		c.Locals("claims", &middleware.JWTClaims{
			UserID: u.ID,
			RegisteredClaims: jwt.RegisteredClaims{
				ID:       "jti-profile-meta",
				IssuedAt: jwt.NewNumericDate(time.Now().UTC()),
			},
		})
		return ah.UpdateProfile(c)
	})

	reauthTok, _, err := IssueGoogleReauthToken(cfg, &user)
	if err != nil {
		t.Fatalf("issue reauth token: %v", err)
	}

	code, body, raw := doStepUpJSONReq(t, app, http.MethodPost, "/api/profile", map[string]any{
		"name":                "SSO Owner Updated",
		"password":            "NewBackup!1234",
		"confirm_password":    "NewBackup!1234",
		"google_reauth_token": reauthTok,
	})
	if code != http.StatusOK || body["success"] != true {
		t.Fatalf("UpdateProfile status=%d body=%s", code, raw)
	}
	userMap, ok := body["user"].(map[string]any)
	if !ok {
		t.Fatalf("expected user object in response: %s", raw)
	}
	if userMap["store_slug"] != "toko-qassotes" {
		t.Fatalf("expected store_slug=toko-qassotes, got %v", userMap["store_slug"])
	}
	if userMap["platform_role"] != "merchant" {
		t.Fatalf("expected platform_role=merchant, got %v", userMap["platform_role"])
	}
	if userMap["has_custom_password"] != true {
		t.Fatalf("expected has_custom_password=true, got %v", userMap["has_custom_password"])
	}
}

func TestUpdateProfile_MigratesSelfSSEWithoutSessionRevoked(t *testing.T) {
	db := openStepUpTestDB(t)
	user := models.User{
		Name:              "SSO Migrate Owner",
		Email:             "sso-sse@example.com",
		PlatformRole:      "merchant",
		HasCustomPassword: false,
		IsPasswordChanged: true,
	}
	if err := user.SetPassword("SeedHash!123"); err != nil {
		t.Fatalf("set password: %v", err)
	}
	if err := db.Create(&user).Error; err != nil {
		t.Fatalf("create user: %v", err)
	}
	store := models.Store{
		UserID:     user.ID,
		Slug:       "toko-sse",
		StoreTitle: "Toko SSE",
		StoreTheme: "navy",
		Plan:       "free",
	}
	if err := db.Create(&store).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}
	if err := db.Create(&models.UserSession{
		UserID:    user.ID,
		TokenID:   "jti-self-sse",
		ExpiresAt: time.Now().UTC().Add(time.Hour),
	}).Error; err != nil {
		t.Fatalf("create self session: %v", err)
	}
	if err := db.Create(&models.UserSession{
		UserID:    user.ID,
		TokenID:   "jti-other-sse",
		ExpiresAt: time.Now().UTC().Add(time.Hour),
	}).Error; err != nil {
		t.Fatalf("create other session: %v", err)
	}

	hub := services.GetNotificationHub()
	selfClient := hub.RegisterWithSession(user.ID, store.ID, "free", "merchant", "jti-self-sse")
	if selfClient == nil {
		t.Fatal("failed to register self SSE client")
	}
	defer hub.Unregister(selfClient)

	otherClient := hub.RegisterWithSession(user.ID, store.ID, "free", "merchant", "jti-other-sse")
	if otherClient == nil {
		t.Fatal("failed to register other SSE client")
	}
	defer hub.Unregister(otherClient)

	cfg := testCfg()
	ah := NewAuthHandler(cfg, db)
	app := fiber.New()
	app.Post("/api/profile", func(c *fiber.Ctx) error {
		var u models.User
		if err := db.Preload("Store").First(&u, user.ID).Error; err != nil {
			return err
		}
		c.Locals("user", &u)
		c.Locals("claims", &middleware.JWTClaims{
			UserID: u.ID,
			RegisteredClaims: jwt.RegisteredClaims{
				ID:       "jti-self-sse",
				IssuedAt: jwt.NewNumericDate(time.Now().UTC()),
			},
		})
		return ah.UpdateProfile(c)
	})

	reauthTok, _, err := IssueGoogleReauthToken(cfg, &user)
	if err != nil {
		t.Fatalf("issue reauth token: %v", err)
	}

	code, body, raw := doStepUpJSONReq(t, app, http.MethodPost, "/api/profile", map[string]any{
		"name":                "SSO Migrate Owner",
		"password":            "NewBackup!1234",
		"confirm_password":    "NewBackup!1234",
		"google_reauth_token": reauthTok,
	})
	if code != http.StatusOK || body["success"] != true {
		t.Fatalf("UpdateProfile status=%d body=%s", code, raw)
	}

	select {
	case <-selfClient.Done:
		t.Fatal("self SSE client was disconnected on password save; expected seamless token migration")
	default:
	}
	select {
	case msg := <-selfClient.Send:
		t.Fatalf("expected no session_revoked frame on self SSE client, got %s", string(msg))
	default:
	}

	select {
	case <-otherClient.Done:
	case <-time.After(time.Second):
		t.Fatal("expected other session SSE client to be disconnected on password save")
	}
}
