package handlers

import (
	"testing"
	"time"

	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
)

// TestStreamTicketIssuedDuringGraceWindowStaysBoundToNewSession verifies that
// when a client exchanges for an SSE ticket using a prev_token_id still inside
// its 30s rotation grace window, IssueStreamTicket binds the ticket to the
// newly rotated active_session_token_id rather than the expiring prev_token_id.
func TestStreamTicketIssuedDuringGraceWindowStaysBoundToNewSession(t *testing.T) {
	db := newTestDB(t)
	cfg := testCfg()
	app, _, _ := newFullMFARoutingApp(t, db, cfg)

	user := models.User{
		Name:              "Merchant Grace",
		Email:             "grace-sse@catavor.test",
		PlatformRole:      "merchant",
		IsPasswordChanged: true,
		TokenVersion:      1,
	}
	if err := user.SetPassword("MerchantGrace#2026!"); err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&user).Error; err != nil {
		t.Fatal(err)
	}

	storeA := models.Store{
		UserID:     user.ID,
		Slug:       "grace-toko-a",
		StoreTitle: "Grace Toko A",
		StoreTheme: "navy",
		Plan:       "free",
	}
	storeB := models.Store{
		UserID:     user.ID,
		Slug:       "grace-toko-b",
		StoreTitle: "Grace Toko B",
		StoreTheme: "navy",
		Plan:       "free",
	}
	if err := db.Create(&storeA).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&storeB).Error; err != nil {
		t.Fatal(err)
	}

	stLogin, loginBody, loginHdr := doJSONReq(t, app, "POST", "/api/login", "", map[string]interface{}{
		"email":    user.Email,
		"password": "MerchantGrace#2026!",
	})
	if stLogin != fiber.StatusOK {
		t.Fatalf("login harus 200, dapat %d: %v", stLogin, loginBody)
	}
	tok1 := extractSessionCookieFromHeaders(loginHdr)
	if tok1 == "" {
		t.Fatal("cookie sesi awal kosong")
	}

	// Switch store rotates token with 30s grace period for prev_token_id (tok1).
	stSwitch, swBody, swHdr := doJSONReq(t, app, "POST", "/api/user/stores/switch", tok1, map[string]interface{}{
		"slug": storeB.Slug,
	})
	if stSwitch != fiber.StatusOK {
		t.Fatalf("switch store harus 200, dapat %d: %v", stSwitch, swBody)
	}
	tok2 := extractSessionCookieFromHeaders(swHdr)
	if tok2 == "" {
		t.Fatal("cookie sesi baru pasca-switch kosong")
	}

	// Request carrying old cookie tok1 still within grace period requests an SSE ticket.
	stTicket, ticketBody, _ := doJSONReq(t, app, "POST", "/api/notifications/stream-ticket", tok1, nil)
	if stTicket != fiber.StatusOK {
		t.Fatalf("stream-ticket dengan prev_token_id dalam grace period harus 200, dapat %d: %v", stTicket, ticketBody)
	}
	sseTicket, _ := ticketBody["ticket"].(string)
	if sseTicket == "" {
		t.Fatal("tiket SSE kosong")
	}

	// Simulate grace period expiry for tok1 so only tok2 remains valid.
	past := time.Now().UTC().Add(-time.Second)
	if err := db.Model(&models.UserSession{}).
		Where("user_id = ?", user.ID).
		Update("prev_token_grace_until", &past).Error; err != nil {
		t.Fatalf("update prev_token_grace_until: %v", err)
	}

	// Old tok1 must now be rejected.
	if stOld, _, _ := doJSONReq(t, app, "GET", "/api/merchant/ping", tok1, nil); stOld != fiber.StatusUnauthorized {
		t.Fatalf("tok1 setelah grace berakhir harus 401, dapat %d", stOld)
	}

	// SSE ticket minted during grace window must STILL succeed because it is bound to tok2.
	stSSE, sseBody, _ := doJSONReq(t, app, "GET", "/api/notifications/stream?ticket="+sseTicket, "", nil)
	if stSSE != fiber.StatusOK {
		t.Fatalf("tiket SSE yang terikat ke sesi baru harus tetap 200 pasca-grace tok1 habis, dapat %d: %v", stSSE, sseBody)
	}

	// Revoking the active session (tok2) must invalidate the SSE ticket too.
	claims2, err := middleware.ParseJWTClaims(tok2, cfg.JWTSecret)
	if err != nil {
		t.Fatalf("ParseJWTClaims tok2: %v", err)
	}
	if err := services.RevokeSessionByTokenID(db, claims2.ID); err != nil {
		t.Fatalf("RevokeSessionByTokenID: %v", err)
	}
	stSSEAfterRevoke, _, _ := doJSONReq(t, app, "GET", "/api/notifications/stream?ticket="+sseTicket, "", nil)
	if stSSEAfterRevoke != fiber.StatusUnauthorized {
		t.Fatalf("tiket SSE setelah sesi aktif dicabut harus 401, dapat %d", stSSEAfterRevoke)
	}
}
