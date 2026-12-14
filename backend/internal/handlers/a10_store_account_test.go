package handlers

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/database"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"

	"github.com/gofiber/fiber/v2"
)

func TestUpdateStore_SocialLinksXSSSanitizationAndSlugRotation(t *testing.T) {
	db := newTestDB(t)
	if err := db.AutoMigrate(&models.BlacklistedSlug{}, &models.UserSession{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	u, st := merchantFixtures(t, db)
	cfg := testCfg()
	tok, tokID, exp, err := middleware.GenerateTokenWithOptions(u, st, cfg, middleware.TokenOptions{})
	if err != nil {
		t.Fatalf("generate token: %v", err)
	}
	mustCreate(t, db, &models.UserSession{
		UserID: u.ID, TokenID: tokID, IPAddress: "127.0.0.1", ExpiresAt: exp, LastActiveAt: time.Now().UTC(),
	})

	sh := NewStoreHandler(db, cfg)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Post("/stores/update", func(c *fiber.Ctx) error {
		claims, _ := middleware.ParseJWTClaims(tok, cfg.JWTSecret)
		c.Locals("user", u)
		c.Locals("store", st)
		c.Locals("claims", claims)
		return c.Next()
	}, sh.UpdateStore)

	r := call(t, app, "POST", "/stores/update", map[string]any{
		"slug": "tokobudi-baru",
		"social_links": []map[string]any{
			{"platform": "Evil", "url": "javascript:alert(1)"},
			{"platform": "YouTube", "url": "https://youtube.com/watch?v=x&t=12"},
		},
		"about_cards": []map[string]any{
			{"title": "<script>x</script>Jam Buka", "description": "Senin-Jumat"},
		},
	})
	if r.Status != 200 {
		t.Fatalf("status = %d, want 200; body=%s", r.Status, r.Raw)
	}
	var body struct {
		SlugChanged   bool   `json:"slug_changed"`
		NewSlug       string `json:"new_slug"`
		Authenticated bool   `json:"authenticated"`
		Token         string `json:"token"`
	}
	_ = json.Unmarshal([]byte(r.Raw), &body)
	if !body.SlugChanged || body.NewSlug != "tokobudi-baru" {
		t.Fatalf("expected slug rotation to tokobudi-baru, got %+v", body)
	}
	if !body.Authenticated || body.Token != "" {
		t.Fatalf("expected authenticated=true and no JSON token when slug changed, got %+v", body)
	}
	if extractSessionCookieFromHeaders(r.Headers) == "" {
		t.Fatalf("expected rotated HttpOnly session cookie when slug changed")
	}

	var updated models.Store
	db.First(&updated, st.ID)
	sLinks := string(updated.SocialLinks)
	if strings.Contains(strings.ToLower(sLinks), "javascript:") {
		t.Fatalf("javascript: XSS survived into DB social_links: %s", sLinks)
	}
	if strings.Contains(sLinks, "&amp;") || !strings.Contains(sLinks, "watch?v=x&t=12") {
		t.Fatalf("valid URL query parameter corrupted in social_links: %s", sLinks)
	}
	if strings.Contains(strings.ToLower(string(updated.AboutCards)), "<script") {
		t.Fatalf("script tag survived in about_cards: %s", string(updated.AboutCards))
	}
}

func TestCreateAndSwitchStore_MultiStoreDTOAndBannedFilter(t *testing.T) {
	db := newTestDB(t)
	if err := db.AutoMigrate(&models.BlacklistedSlug{}, &models.UserSession{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	u, st := merchantFixtures(t, db)

	cfg := testCfg()
	tok, tokID, exp, err := middleware.GenerateTokenWithOptions(u, st, cfg, middleware.TokenOptions{})
	if err != nil {
		t.Fatalf("generate token: %v", err)
	}
	mustCreate(t, db, &models.UserSession{
		UserID: u.ID, TokenID: tokID, IPAddress: "127.0.0.1", ExpiresAt: exp, LastActiveAt: time.Now().UTC(),
	})

	sh := NewStoreHandler(db, cfg)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	inject := func(c *fiber.Ctx) error {
		claims, _ := middleware.ParseJWTClaims(tok, cfg.JWTSecret)
		c.Locals("user", u)
		c.Locals("store", st)
		c.Locals("claims", claims)
		return c.Next()
	}
	app.Get("/user/stores", inject, sh.GetMyStores)
	app.Post("/user/stores/create", inject, sh.CreateStore)
	app.Post("/user/stores/switch", inject, sh.SwitchStore)

	// 1. Clean user without banned catalogs can create a second store
	cr := call(t, app, "POST", "/user/stores/create", map[string]any{
		"store_name":      "Toko Baru Kedua",
		"store_slug":      "toko-kedua-a10",
		"whatsapp_number": "081234567890",
	})
	if cr.Status != 200 {
		t.Fatalf("create store status = %d; body=%s", cr.Status, cr.Raw)
	}

	var crBody struct {
		Authenticated bool             `json:"authenticated"`
		Token         string           `json:"token"`
		Stores        []map[string]any `json:"stores"`
	}
	_ = json.Unmarshal([]byte(cr.Raw), &crBody)
	crCookieTok := extractSessionCookieFromHeaders(cr.Headers)
	if !crBody.Authenticated || crBody.Token != "" || crCookieTok == "" || len(crBody.Stores) != 2 {
		t.Fatalf("unexpected create store payload: body=%+v cookie_set=%v", crBody, crCookieTok != "")
	}
	if _, leaked := crBody.Stores[0]["is_blacklisted"]; leaked {
		t.Fatalf("stores summary leaked internal field is_blacklisted: %#v", crBody.Stores[0])
	}

	// Duplicate slug rejected cleanly with 422
	dup := call(t, app, "POST", "/user/stores/create", map[string]any{
		"store_name":      "Duplikat",
		"store_slug":      "toko-kedua-a10",
		"whatsapp_number": "081234567890",
	})
	if dup.Status != 422 {
		t.Fatalf("duplicate slug status = %d, want 422; body=%s", dup.Status, dup.Raw)
	}

	// 2. Once user has a permanently banned store, QA #2 blocks new store creation and QA #3 exposes banned_stores cleanly
	bannedStore := &models.Store{
		UserID: u.ID, Slug: "toko-banned-u", StoreTitle: "Banned", Plan: "free", PlanStatus: "active", DormancyStatus: "banned", IsBlacklisted: true,
	}
	mustCreate(t, db, bannedStore)

	crBlocked := call(t, app, "POST", "/user/stores/create", map[string]any{
		"store_name":      "Toko Ketiga Terblokir",
		"store_slug":      "toko-ketiga-blocked",
		"whatsapp_number": "081234567890",
	})
	if crBlocked.Status != 403 || !strings.Contains(crBlocked.Raw, "ACCOUNT_CREATE_STORE_BLOCKED") {
		t.Fatalf("expected 403 ACCOUNT_CREATE_STORE_BLOCKED for user with banned store, got %d body=%s", crBlocked.Status, crBlocked.Raw)
	}

	ms := call(t, app, "GET", "/user/stores", nil)
	if ms.Status != 200 {
		t.Fatalf("get my stores status = %d; body=%s", ms.Status, ms.Raw)
	}
	var msBody struct {
		Stores         []map[string]any `json:"stores"`
		BannedStores   []map[string]any `json:"banned_stores"`
		CanCreateStore bool             `json:"can_create_store"`
	}
	_ = json.Unmarshal([]byte(ms.Raw), &msBody)
	if msBody.CanCreateStore {
		t.Fatalf("expected can_create_store=false for owner with banned store")
	}
	if len(msBody.BannedStores) != 1 || msBody.BannedStores[0]["slug"] != "toko-banned-u" {
		t.Fatalf("expected banned_stores to contain toko-banned-u, got %#v", msBody.BannedStores)
	}
	if _, leaked := msBody.BannedStores[0]["is_blacklisted"]; leaked {
		t.Fatalf("banned_stores leaked internal is_blacklisted: %#v", msBody.BannedStores[0])
	}
	for _, s := range msBody.Stores {
		if s["slug"] == "toko-banned-u" {
			t.Fatalf("banned store leaked into active stores array: %#v", msBody.Stores)
		}
	}

	// Switch to banned store rejected cleanly with 403
	appSw := fiber.New(fiber.Config{DisableStartupMessage: true})
	appSw.Post("/user/stores/switch", func(c *fiber.Ctx) error {
		claims, _ := middleware.ParseJWTClaims(crCookieTok, cfg.JWTSecret)
		c.Locals("user", u)
		c.Locals("claims", claims)
		return c.Next()
	}, sh.SwitchStore)
	swBad := call(t, appSw, "POST", "/user/stores/switch", map[string]any{"slug": "toko-banned-u"})
	if swBad.Status != 403 {
		t.Fatalf("switch to banned store status = %d, want 403; body=%s", swBad.Status, swBad.Raw)
	}
}

func TestUpdateProfileAndDeleteAccountGuard_A10Security(t *testing.T) {
	db := newTestDB(t)
	if err := db.AutoMigrate(&models.UserSession{}, &models.BlacklistedSlug{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	u, st := merchantFixtures(t, db)
	db.Model(u).Updates(map[string]any{"has_custom_password": false, "password": ""})
	u.HasCustomPassword = false
	u.Password = ""
	cfg := testCfg()

	staleAuthAt := time.Now().UTC().Add(-20 * time.Minute)
	staleTok, _, _, _ := middleware.GenerateTokenWithOptions(u, st, cfg, middleware.TokenOptions{AuthAt: staleAuthAt})

	ah := NewAuthHandler(cfg, db)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	withStale := func(c *fiber.Ctx) error {
		claims, _ := middleware.ParseJWTClaims(staleTok, cfg.JWTSecret)
		c.Locals("user", u)
		c.Locals("store", st)
		c.Locals("claims", claims)
		return c.Next()
	}
	app.Post("/profile", withStale, ah.UpdateProfile)
	app.Delete("/account", withStale, ah.DeleteAccount)

	// Email change without new_email_otp must reject 422 EMAIL_OTP_VERIFICATION_REQUIRED upfront
	profRes := call(t, app, "POST", "/profile", map[string]any{
		"email": "baru.a10@test.local",
	})
	if profRes.Status != 422 || !strings.Contains(profRes.Raw, "EMAIL_OTP_VERIFICATION_REQUIRED") {
		t.Fatalf("expected 422 EMAIL_OTP_VERIFICATION_REQUIRED, got %d: %s", profRes.Status, profRes.Raw)
	}

	// OAuth account without custom password & stale session (>10m) must fail DeleteAccount with 401 REAUTH_REQUIRED
	delStale := call(t, app, "DELETE", "/account", map[string]any{
		"confirm_phrase": "HAPUS AKUN SAYA",
	})
	if delStale.Status != 401 || !strings.Contains(delStale.Raw, "REAUTH_REQUIRED") {
		t.Fatalf("expected 401 REAUTH_REQUIRED for stale OAuth session, got %d: %s", delStale.Status, delStale.Raw)
	}
}

func TestSwitchStore_GracePeriodAllowsInFlightRequestsWithoutReLogin(t *testing.T) {
	db := newTestDB(t)
	if err := db.AutoMigrate(&models.BlacklistedSlug{}, &models.UserSession{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	prevDB := database.DB
	database.DB = db
	t.Cleanup(func() { database.DB = prevDB })

	u, stA := merchantFixtures(t, db)
	stB := &models.Store{
		UserID:     u.ID,
		Slug:       "tokobudi-cabang",
		StoreTitle: "Toko Budi Cabang",
		StoreTheme: "emerald",
		Plan:       "pro_starter",
		PlanStatus: "active",
	}
	mustCreate(t, db, stB)

	cfg := testCfg()
	authAt := time.Now().UTC().Add(-25 * time.Minute)
	oldTok, oldJTI, exp, err := middleware.GenerateTokenWithOptions(u, stA, cfg, middleware.TokenOptions{
		AuthAt: authAt,
	})
	if err != nil {
		t.Fatalf("generate token: %v", err)
	}
	mustCreate(t, db, &models.UserSession{
		UserID: u.ID, TokenID: oldJTI, IPAddress: "127.0.0.1", ExpiresAt: exp, LastActiveAt: time.Now().UTC(),
	})

	sh := NewStoreHandler(db, cfg)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	authGrp := app.Group("/api", middleware.AuthRequired(cfg))
	authGrp.Post("/user/stores/switch", sh.SwitchStore)
	authGrp.Get("/ping", func(c *fiber.Ctx) error {
		return c.JSON(fiber.Map{
			"success":    true,
			"store_slug": c.Locals("store_slug"),
		})
	})

	// Switch from store A to store B
	swReq := httptest.NewRequest(http.MethodPost, "/api/user/stores/switch", bytes.NewReader([]byte(`{"slug":"tokobudi-cabang"}`)))
	swReq.Header.Set("Content-Type", "application/json")
	swReq.Header.Set("Authorization", "Bearer "+oldTok)
	swResp, err := app.Test(swReq, 5000)
	if err != nil {
		t.Fatalf("switch req: %v", err)
	}
	defer swResp.Body.Close()
	if swResp.StatusCode != 200 {
		t.Fatalf("switch status = %d, want 200", swResp.StatusCode)
	}

	var swBody struct {
		Success       bool   `json:"success"`
		Authenticated bool   `json:"authenticated"`
		Token         string `json:"token"`
		User          struct {
			StoreSlug  string `json:"store_slug"`
			StoreTitle string `json:"store_title"`
			StoreTheme string `json:"store_theme"`
		} `json:"user"`
	}
	if err := json.NewDecoder(swResp.Body).Decode(&swBody); err != nil {
		t.Fatalf("decode switch body: %v", err)
	}
	swCookieTok := extractSessionCookieFromHeaders(swResp.Header)
	if !swBody.Success || !swBody.Authenticated || swBody.Token != "" || swCookieTok == "" {
		t.Fatalf("expected authenticated cookie from SwitchStore without JSON token leak, got body=%+v cookie_set=%v", swBody, swCookieTok != "")
	}
	if swBody.User.StoreSlug != "tokobudi-cabang" || swBody.User.StoreTheme != "emerald" {
		t.Fatalf("expected synced user payload for tokobudi-cabang, got %+v", swBody.User)
	}

	// 1. New session cookie works immediately and carries target store context
	newPing := httptest.NewRequest(http.MethodGet, "/api/ping", nil)
	newPing.AddCookie(&http.Cookie{Name: middleware.SessionCookieName, Value: swCookieTok})
	newPingResp, _ := app.Test(newPing, 5000)
	if newPingResp.StatusCode != 200 {
		t.Fatalf("new token ping status = %d, want 200", newPingResp.StatusCode)
	}

	// 2. Concurrent in-flight request with pre-switch token MUST succeed during 30s grace window (no false 401 logout)
	gracePing := httptest.NewRequest(http.MethodGet, "/api/ping", nil)
	gracePing.Header.Set("Authorization", "Bearer "+oldTok)
	gracePingResp, _ := app.Test(gracePing, 5000)
	if gracePingResp.StatusCode != 200 {
		t.Fatalf("in-flight pre-switch token during 30s grace period got %d, want 200", gracePingResp.StatusCode)
	}

	// 3. Once grace period expires, old token MUST be rejected with 401
	past := time.Now().UTC().Add(-1 * time.Second)
	db.Model(&models.UserSession{}).Where("user_id = ?", u.ID).Update("prev_token_grace_until", &past)
	expiredPing := httptest.NewRequest(http.MethodGet, "/api/ping", nil)
	expiredPing.Header.Set("Authorization", "Bearer "+oldTok)
	expiredPingResp, _ := app.Test(expiredPing, 5000)
	if expiredPingResp.StatusCode != 401 {
		t.Fatalf("expired grace pre-switch token got %d, want 401", expiredPingResp.StatusCode)
	}
}

func TestUpdateStoreWhatsAppContacts(t *testing.T) {
	db := newTestDB(t)
	user, store := merchantFixtures(t, db)
	app := fiber.New()
	app.Post("/stores/update", func(c *fiber.Ctx) error {
		c.Locals("user", user)
		c.Locals("store", store)
		return c.Next()
	}, NewStoreHandler(db, testCfg()).UpdateStore)
	send := func(payload map[string]any, status int) {
		t.Helper()
		r := call(t, app, "POST", "/stores/update", payload)
		if r.Status != status {
			t.Fatalf("status %d, want %d: %s", r.Status, status, r.Raw)
		}
	}
	send(map[string]any{"whatsapp_contacts": []map[string]any{{"id": "sales", "number": "+62 0812 3456 7890", "use_for_storefront": true}, {"id": "support", "number": "626281398765432"}}}, 200)
	var persisted models.Store
	if err := db.First(&persisted, store.ID).Error; err != nil {
		t.Fatal(err)
	}
	var contacts []map[string]any
	if json.Unmarshal([]byte(persisted.WhatsappNumber), &contacts) != nil || len(contacts) != 2 || contacts[0]["number"] != "6281234567890" || contacts[1]["number"] != "6281398765432" {
		t.Fatalf("unexpected persisted contacts %s", persisted.WhatsappNumber)
	}
	send(map[string]any{"whatsapp_number": `[{"number":"081234567890"},{"number":"62081234567890"}]`}, 400)
	var unchanged models.Store
	if err := db.First(&unchanged, store.ID).Error; err != nil || unchanged.WhatsappNumber != persisted.WhatsappNumber {
		t.Fatal("duplicate submission changed stored contacts")
	}
}
