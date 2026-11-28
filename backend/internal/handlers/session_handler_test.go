package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"catavor-backend/internal/database"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
	"gorm.io/gorm"
)

func setupSessionHandlerTestApp(t *testing.T, db *gorm.DB, currentUser **models.User, currentClaims **middleware.JWTClaims) *fiber.App {
	t.Helper()
	_ = db.AutoMigrate(&models.User{}, &models.UserSession{}, &models.ActivityLog{})

	prevDB := database.DB
	database.DB = db
	t.Cleanup(func() { database.DB = prevDB })

	h := NewSessionHandler(testCfg(), db)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Use(func(c *fiber.Ctx) error {
		if *currentUser != nil {
			c.Locals("user", *currentUser)
			c.Locals("user_id", (*currentUser).ID)
		}
		if *currentClaims != nil {
			c.Locals("claims", *currentClaims)
		}
		return c.Next()
	})

	app.Get("/api/user/sessions", h.GetSessions)
	app.Post("/api/user/sessions/:id/revoke", h.RevokeSession)
	app.Post("/api/user/sessions/revoke-others", h.RevokeOtherSessions)
	return app
}

func TestSessionHandler_GetSessions_AntiIDORAndFlags(t *testing.T) {
	db := newTestDB(t)
	userA := &models.User{Name: "Alice", Email: "alice-sess@example.com", PlatformRole: "merchant", TokenVersion: 1}
	userB := &models.User{Name: "Bob", Email: "bob-sess@example.com", PlatformRole: "merchant", TokenVersion: 1}
	if err := db.Create(userA).Error; err != nil {
		t.Fatalf("seed userA: %v", err)
	}
	if err := db.Create(userB).Error; err != nil {
		t.Fatalf("seed userB: %v", err)
	}

	now := time.Now().UTC()
	activeCurrent := models.UserSession{
		UserID:       userA.ID,
		TokenID:      "jti-alice-current",
		IPAddress:    "203.0.113.10",
		DeviceName:   "Chrome di Windows 10/11",
		DeviceType:   "desktop",
		Browser:      "Chrome",
		OS:           "Windows 10/11",
		Location:     "Jakarta, ID",
		LastActiveAt: now,
		ExpiresAt:    now.Add(24 * time.Hour),
	}
	activeOther := models.UserSession{
		UserID:       userA.ID,
		TokenID:      "jti-alice-mobile",
		IPAddress:    "203.0.113.11",
		DeviceName:   "Safari di iPhone",
		DeviceType:   "mobile",
		Browser:      "Safari",
		OS:           "iOS",
		LastActiveAt: now.Add(-10 * time.Minute),
		ExpiresAt:    now.Add(24 * time.Hour),
	}
	revokedSess := models.UserSession{
		UserID:       userA.ID,
		TokenID:      "jti-alice-revoked",
		IPAddress:    "203.0.113.12",
		DeviceName:   "Firefox di Linux",
		DeviceType:   "desktop",
		LastActiveAt: now.Add(-20 * time.Minute),
		ExpiresAt:    now.Add(24 * time.Hour),
		IsRevoked:    true,
	}
	expiredSess := models.UserSession{
		UserID:       userA.ID,
		TokenID:      "jti-alice-expired",
		IPAddress:    "203.0.113.13",
		DeviceName:   "Edge di Windows",
		DeviceType:   "desktop",
		LastActiveAt: now.Add(-48 * time.Hour),
		ExpiresAt:    now.Add(-1 * time.Hour),
	}
	bobSess := models.UserSession{
		UserID:       userB.ID,
		TokenID:      "jti-bob-1",
		IPAddress:    "198.51.100.5",
		DeviceName:   "Chrome di macOS",
		DeviceType:   "desktop",
		LastActiveAt: now,
		ExpiresAt:    now.Add(24 * time.Hour),
	}
	for _, s := range []*models.UserSession{&activeCurrent, &activeOther, &revokedSess, &expiredSess, &bobSess} {
		if err := db.Create(s).Error; err != nil {
			t.Fatalf("seed session: %v", err)
		}
	}

	curUser := userA
	curClaims := &middleware.JWTClaims{UserID: userA.ID, RegisteredClaims: jwt.RegisteredClaims{ID: "jti-alice-current"}}
	app := setupSessionHandlerTestApp(t, db, &curUser, &curClaims)

	resp, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/user/sessions", nil), 5000)
	if err != nil {
		t.Fatalf("GetSessions request failed: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}

	var body struct {
		Success bool                         `json:"success"`
		Data    []models.UserSessionResponse `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&body); err != nil {
		t.Fatalf("decode GetSessions response: %v", err)
	}
	if !body.Success || len(body.Data) != 2 {
		t.Fatalf("expected 2 active sessions for userA, got %+v", body)
	}
	if body.Data[0].ID != activeCurrent.ID || !body.Data[0].IsCurrent || body.Data[0].Location != "Jakarta, ID" {
		t.Fatalf("first session mismatch: %+v", body.Data[0])
	}
	if body.Data[1].ID != activeOther.ID || body.Data[1].IsCurrent {
		t.Fatalf("second session mismatch: %+v", body.Data[1])
	}
}

func TestSessionHandler_RevokeSession_AntiIDORSelfRevokeAndSSEKickout(t *testing.T) {
	db := newTestDB(t)
	userA := &models.User{Name: "Alice", Email: "alice-rev@example.com", PlatformRole: "merchant", TokenVersion: 1}
	userB := &models.User{Name: "Bob", Email: "bob-rev@example.com", PlatformRole: "merchant", TokenVersion: 1}
	_ = db.Create(userA).Error
	_ = db.Create(userB).Error

	now := time.Now().UTC()
	sessA1 := models.UserSession{UserID: userA.ID, TokenID: "jti-a1", IPAddress: "1.1.1.1", DeviceName: "A Desktop", LastActiveAt: now, ExpiresAt: now.Add(24 * time.Hour)}
	sessA2 := models.UserSession{UserID: userA.ID, TokenID: "jti-a2", IPAddress: "1.1.1.2", DeviceName: "A Mobile", LastActiveAt: now, ExpiresAt: now.Add(24 * time.Hour)}
	sessB1 := models.UserSession{UserID: userB.ID, TokenID: "jti-b1", IPAddress: "2.2.2.2", DeviceName: "Bob Desktop", LastActiveAt: now, ExpiresAt: now.Add(24 * time.Hour)}
	_ = db.Create(&sessA1).Error
	_ = db.Create(&sessA2).Error
	_ = db.Create(&sessB1).Error

	curUser := userA
	curClaims := &middleware.JWTClaims{UserID: userA.ID, RegisteredClaims: jwt.RegisteredClaims{ID: "jti-a1"}}
	app := setupSessionHandlerTestApp(t, db, &curUser, &curClaims)

	// Register SSE clients for sessA1 and sessA2
	hub := services.GetNotificationHub()
	sseA1 := hub.RegisterWithSession(userA.ID, 0, "free", "merchant", "jti-a1")
	sseA2 := hub.RegisterWithSession(userA.ID, 0, "free", "merchant", "jti-a2")
	t.Cleanup(func() {
		hub.Unregister(sseA1)
		hub.Unregister(sseA2)
	})

	// 1. Invalid ID -> 400
	respBad, _ := app.Test(httptest.NewRequest(http.MethodPost, "/api/user/sessions/not-a-number/revoke", nil), 5000)
	if respBad.StatusCode != http.StatusBadRequest {
		t.Fatalf("invalid session id status=%d, want 400", respBad.StatusCode)
	}

	// 2. Cross-tenant/IDOR attempt on userB's session -> 404
	respIDOR, _ := app.Test(httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/user/sessions/%d/revoke", sessB1.ID), nil), 5000)
	if respIDOR.StatusCode != http.StatusNotFound {
		t.Fatalf("cross-user revoke status=%d, want 404", respIDOR.StatusCode)
	}

	// 3. Revoke sessA2 -> 200, DB updated, blacklisted, SSE sseA2 disconnected, sseA1 stays connected
	respRev2, _ := app.Test(httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/user/sessions/%d/revoke", sessA2.ID), nil), 5000)
	if respRev2.StatusCode != http.StatusOK {
		t.Fatalf("revoke sessA2 status=%d, want 200", respRev2.StatusCode)
	}
	var rev2Body map[string]any
	_ = json.NewDecoder(respRev2.Body).Decode(&rev2Body)
	if rev2Body["is_current"] != false {
		t.Fatalf("expected is_current=false, got %v", rev2Body["is_current"])
	}
	if !database.IsTokenBlacklisted("jti-a2") {
		t.Fatal("expected jti-a2 to be blacklisted")
	}

	select {
	case <-sseA2.Done:
	case <-time.After(500 * time.Millisecond):
		t.Fatal("expected SSE stream for jti-a2 to close immediately upon revocation")
	}
	select {
	case <-sseA1.Done:
		t.Fatal("SSE stream for active session jti-a1 must stay open")
	default:
	}

	// 4. Idempotent repeat revoke on already-revoked sessA2 -> 200
	respRepeat, _ := app.Test(httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/user/sessions/%d/revoke", sessA2.ID), nil), 5000)
	if respRepeat.StatusCode != http.StatusOK {
		t.Fatalf("repeat revoke status=%d, want 200", respRepeat.StatusCode)
	}

	// 5. Self-revoke sessA1 -> 200 with is_current=true and sseA1 disconnected
	respSelf, _ := app.Test(httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/user/sessions/%d/revoke", sessA1.ID), nil), 5000)
	if respSelf.StatusCode != http.StatusOK {
		t.Fatalf("self-revoke status=%d, want 200", respSelf.StatusCode)
	}
	var selfBody map[string]any
	_ = json.NewDecoder(respSelf.Body).Decode(&selfBody)
	if selfBody["is_current"] != true {
		t.Fatalf("expected is_current=true for self revoke, got %v", selfBody["is_current"])
	}
	select {
	case <-sseA1.Done:
	case <-time.After(500 * time.Millisecond):
		t.Fatal("expected SSE stream for self-revoked session jti-a1 to close immediately")
	}
}

func TestSessionHandler_RevokeOtherSessions_AtomicAndSSEKickout(t *testing.T) {
	db := newTestDB(t)
	user := &models.User{Name: "MultiDevice", Email: "multi@example.com", PlatformRole: "superadmin", TokenVersion: 1}
	_ = db.Create(user).Error

	now := time.Now().UTC()
	keepSess := models.UserSession{UserID: user.ID, TokenID: "jti-keep", IPAddress: "10.0.0.1", DeviceName: "Primary", LastActiveAt: now, ExpiresAt: now.Add(24 * time.Hour)}
	other1 := models.UserSession{UserID: user.ID, TokenID: "jti-other-1", IPAddress: "10.0.0.2", DeviceName: "Phone", LastActiveAt: now, ExpiresAt: now.Add(24 * time.Hour)}
	other2 := models.UserSession{UserID: user.ID, TokenID: "jti-other-2", IPAddress: "10.0.0.3", DeviceName: "Tablet", LastActiveAt: now, ExpiresAt: now.Add(24 * time.Hour)}
	_ = db.Create(&keepSess).Error
	_ = db.Create(&other1).Error
	_ = db.Create(&other2).Error

	curUser := user
	curClaims := &middleware.JWTClaims{UserID: user.ID, RegisteredClaims: jwt.RegisteredClaims{ID: "jti-keep"}}
	app := setupSessionHandlerTestApp(t, db, &curUser, &curClaims)

	hub := services.GetNotificationHub()
	sseKeep := hub.RegisterWithSession(user.ID, 0, "free", "superadmin", "jti-keep")
	sseO1 := hub.RegisterWithSession(user.ID, 0, "free", "superadmin", "jti-other-1")
	sseO2 := hub.RegisterWithSession(user.ID, 0, "free", "superadmin", "jti-other-2")
	t.Cleanup(func() {
		hub.Unregister(sseKeep)
		hub.Unregister(sseO1)
		hub.Unregister(sseO2)
	})

	resp, err := app.Test(httptest.NewRequest(http.MethodPost, "/api/user/sessions/revoke-others", nil), 5000)
	if err != nil {
		t.Fatalf("RevokeOtherSessions failed: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status=%d, want 200", resp.StatusCode)
	}
	var body map[string]any
	_ = json.NewDecoder(resp.Body).Decode(&body)
	if int(body["revoked_count"].(float64)) != 2 {
		t.Fatalf("expected revoked_count=2, got %v", body["revoked_count"])
	}

	if !database.IsTokenBlacklisted("jti-other-1") || !database.IsTokenBlacklisted("jti-other-2") {
		t.Fatal("expected other session tokens to be blacklisted")
	}
	if database.IsTokenBlacklisted("jti-keep") {
		t.Fatal("current session token must NOT be blacklisted")
	}

	for _, sse := range []*services.SSEClient{sseO1, sseO2} {
		select {
		case <-sse.Done:
		case <-time.After(500 * time.Millisecond):
			t.Fatal("expected other SSE connections to be closed immediately")
		}
	}
	select {
	case <-sseKeep.Done:
		t.Fatal("SSE stream for jti-keep must stay alive")
	default:
	}
}
