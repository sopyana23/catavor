package middleware

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/mfa"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
)

func TestW8_RBAC_PermissionsAdminAndMFACompleted(t *testing.T) {
	db := testDB(t)
	_ = db
	cfg := testCfg()

	superUser := &models.User{Email: "super@example.test", Name: "Super", PlatformRole: "superadmin", TwoFactorEnabled: true}
	superUser.ID = 100
	merchantUser := &models.User{Email: "merch@example.test", Name: "Merch", PlatformRole: "merchant"}
	merchantUser.ID = 101
	staffNoMFA := &models.User{Email: "staff@example.test", Name: "Staff", PlatformRole: "support", TwoFactorEnabled: false}
	staffNoMFA.ID = 102
	staffWithMFA := &models.User{Email: "staff2@example.test", Name: "Staff2", PlatformRole: "support", TwoFactorEnabled: true}
	staffWithMFA.ID = 103

	// Helper app mounting routes with injected locals
	runWithLocals := func(userLocal any, claimsLocal any, mw fiber.Handler) (int, map[string]any) {
		app := newApp()
		app.Get("/check", func(c *fiber.Ctx) error {
			if userLocal != nil {
				c.Locals("user", userLocal)
			}
			if claimsLocal != nil {
				c.Locals("claims", claimsLocal)
			}
			return c.Next()
		}, mw, func(c *fiber.Ctx) error {
			return c.JSON(fiber.Map{"ok": true})
		})
		return doPath(t, app, "/check", nil)
	}

	// RequirePermission
	if code, _ := runWithLocals(nil, nil, RequirePermission(cfg, "stores.view")); code != 401 {
		t.Fatalf("RequirePermission nil user = %d, want 401", code)
	}
	if code, _ := runWithLocals("wrong-type", nil, RequirePermission(cfg, "stores.view")); code != 401 {
		t.Fatalf("RequirePermission bad type = %d, want 401", code)
	}
	if code, _ := runWithLocals(merchantUser, nil, RequirePermission(cfg, "stores.view")); code != 403 {
		t.Fatalf("RequirePermission merchant = %d, want 403", code)
	}
	if code, _ := runWithLocals(superUser, nil, RequirePermission(cfg, "stores.view")); code != 200 {
		t.Fatalf("RequirePermission superadmin = %d, want 200", code)
	}

	// RequireAnyPermission
	if code, _ := runWithLocals(nil, nil, RequireAnyPermission(cfg, "a", "b")); code != 401 {
		t.Fatalf("RequireAnyPermission nil user = %d, want 401", code)
	}
	if code, _ := runWithLocals(12345, nil, RequireAnyPermission(cfg, "a", "b")); code != 401 {
		t.Fatalf("RequireAnyPermission bad type = %d, want 401", code)
	}
	if code, _ := runWithLocals(merchantUser, nil, RequireAnyPermission(cfg, "a", "b")); code != 403 {
		t.Fatalf("RequireAnyPermission merchant = %d, want 403", code)
	}
	if code, _ := runWithLocals(superUser, nil, RequireAnyPermission(cfg, "a", "b")); code != 200 {
		t.Fatalf("RequireAnyPermission superadmin = %d, want 200", code)
	}

	// RequireAdmin
	if code, _ := runWithLocals(nil, nil, RequireAdmin(cfg)); code != 401 {
		t.Fatalf("RequireAdmin nil user = %d, want 401", code)
	}
	if code, _ := runWithLocals("bad", nil, RequireAdmin(cfg)); code != 401 {
		t.Fatalf("RequireAdmin bad type = %d, want 401", code)
	}
	if code, _ := runWithLocals(merchantUser, nil, RequireAdmin(cfg)); code != 403 {
		t.Fatalf("RequireAdmin merchant = %d, want 403", code)
	}
	if code, _ := runWithLocals(staffNoMFA, nil, RequireAdmin(cfg)); code != 200 {
		t.Fatalf("RequireAdmin staff = %d, want 200", code)
	}

	// RequireMFACompleted
	if code, _ := runWithLocals(nil, nil, RequireMFACompleted(cfg)); code != 401 {
		t.Fatalf("RequireMFACompleted nil user = %d, want 401", code)
	}
	if code, _ := runWithLocals(merchantUser, nil, RequireMFACompleted(cfg)); code != 200 {
		t.Fatalf("RequireMFACompleted merchant without MFA = %d, want 200", code)
	}
	if code, body := runWithLocals(staffNoMFA, nil, RequireMFACompleted(nil)); code != 503 || body["code"] != "MFA_SERVICE_UNAVAILABLE" {
		t.Fatalf("RequireMFACompleted nil cfg = %d %v, want 503", code, body)
	}
	if code, body := runWithLocals(staffNoMFA, nil, RequireMFACompleted(cfg)); code != 403 || body["code"] != "MFA_ENROLLMENT_REQUIRED" {
		t.Fatalf("RequireMFACompleted unenrolled staff = %d %v, want 403", code, body)
	}
	if code, body := runWithLocals(staffWithMFA, &JWTClaims{MfaVerified: false}, RequireMFACompleted(cfg)); code != 428 || body["code"] != "MFA_REQUIRED" {
		t.Fatalf("RequireMFACompleted unverified claims = %d %v, want 428", code, body)
	}
	if code, _ := runWithLocals(staffWithMFA, &JWTClaims{MfaVerified: true}, RequireMFACompleted(cfg)); code != 200 {
		t.Fatalf("RequireMFACompleted verified claims = %d, want 200", code)
	}
}

func TestW8_Security_NilGuardsHooksOriginsAndRateLimiters(t *testing.T) {
	// Nil app & nil cfg safety
	SetupSecurityMiddlewares(nil, nil)

	prevHook := RuntimeErrorNotifyHook
	t.Cleanup(func() { RuntimeErrorNotifyHook = prevHook })

	var captured []string
	RuntimeErrorNotifyHook = func(source, detail string) {
		captured = append(captured, source+":"+detail)
	}

	app := newApp()
	SetupSecurityMiddlewares(app, nil)
	app.Get("/ok", func(c *fiber.Ctx) error { return c.SendString("ok") })
	app.Get("/panic", func(c *fiber.Ctx) error { panic("boom-w8") })
	app.Get("/fiber502", func(c *fiber.Ctx) error { return fiber.NewError(fiber.StatusBadGateway, "upstream") })
	app.Get("/generic-err", func(c *fiber.Ctx) error { return errors.New("raw error") })
	app.Get("/status503", func(c *fiber.Ctx) error { return c.Status(fiber.StatusServiceUnavailable).SendString("down") })

	for _, p := range []string{"/ok", "/panic", "/fiber502", "/generic-err", "/status503"} {
		resp, err := app.Test(httptest.NewRequest("GET", p, nil), -1)
		if err != nil {
			t.Fatalf("app.Test(%s): %v", p, err)
		}
		_ = resp.Body.Close()
	}
	if len(captured) < 4 {
		t.Fatalf("expected at least 4 RuntimeErrorNotifyHook events, got %d: %v", len(captured), captured)
	}

	// canonicalAuthLimitBucket
	bucketChecks := map[string]string{
		"/api/login":               "/api/auth/login",
		"/api/register/":           "/api/auth/register",
		"/api/send-register-otp":   "/api/auth/send-registration-otp",
		"/api/verify-register-otp": "/api/auth/verify-registration-otp",
		"/api/forgot-password":     "/api/auth/forgot-password-request",
		"/api/reset-password":      "/api/auth/forgot-password-reset",
		"/api/check-email":         "/api/auth/check-email",
		"/api/auth/custom":         "/api/auth/custom",
	}
	for in, want := range bucketChecks {
		if got := canonicalAuthLimitBucket(in); got != want {
			t.Fatalf("canonicalAuthLimitBucket(%q) = %q, want %q", in, got, want)
		}
	}

	// canonicalRateLimitIP
	if got := canonicalRateLimitIP("203.0.113.5, 10.0.0.1"); got != "203.0.113.5" {
		t.Fatalf("XFF first IP = %q", got)
	}
	if got := canonicalRateLimitIP("::ffff:198.51.100.7"); got != "198.51.100.7" {
		t.Fatalf("IPv4-mapped IPv6 = %q", got)
	}
	if got := canonicalRateLimitIP("2001:db8:abcd:1234:5678::1"); got != "2001:db8:abcd:1234::/64" {
		t.Fatalf("IPv6 /64 prefix = %q", got)
	}
	if got := canonicalRateLimitIP("not-an-ip"); got != "not-an-ip" {
		t.Fatalf("raw fallback IP = %q", got)
	}

	// IsOriginAllowed
	if IsOriginAllowed("", &config.Config{AppURL: "https://catavor.com"}) {
		t.Fatal("empty origin must be rejected")
	}
	if IsOriginAllowed("https://catavor.com", nil) {
		t.Fatal("nil config must reject origin")
	}
	localCfg := &config.Config{
		AppEnv:         "local",
		AppURL:         "https://catavor.com/",
		AllowedOrigins: []string{"https://panel.catavor.com/"},
	}
	if !IsOriginAllowed("HTTPS://CATAVOR.COM/", localCfg) {
		t.Fatal("expected AppURL match (case-insensitive, trailing slash ignored)")
	}
	if !IsOriginAllowed("https://panel.catavor.com", localCfg) {
		t.Fatal("expected AllowedOrigins match")
	}
	if !IsOriginAllowed("http://localhost:8000", localCfg) {
		t.Fatal("expected local default port origin allowed")
	}
	prodCfg := &config.Config{AppEnv: "production", AppURL: "https://catavor.com"}
	if IsOriginAllowed("http://localhost:8000", prodCfg) {
		t.Fatal("localhost must be rejected in production")
	}

	// Rate limiters: test local skip + production enforcement + user/user_id/ip keying
	prevAppCfg := config.AppConfig
	t.Cleanup(func() { config.AppConfig = prevAppCfg })

	config.AppConfig = &config.Config{AppEnv: "local"}
	localLimApp := newApp()
	localLimApp.Get("/exp", ExportRateLimiter(), func(c *fiber.Ctx) error { return c.SendStatus(200) })
	localLimApp.Get("/sup", SupportMutationRateLimiter(), func(c *fiber.Ctx) error { return c.SendStatus(200) })
	localLimApp.Get("/tel", TelemetryRateLimiter(), func(c *fiber.Ctx) error { return c.SendStatus(200) })
	for _, p := range []string{"/exp", "/sup", "/tel"} {
		resp, _ := localLimApp.Test(httptest.NewRequest("GET", p, nil), -1)
		_ = resp.Body.Close()
		if resp.StatusCode != 200 {
			t.Fatalf("local bypass %s = %d, want 200", p, resp.StatusCode)
		}
	}

	config.AppConfig = &config.Config{AppEnv: "production"}
	if !isProductionRateLimitEnv() {
		t.Fatal("expected isProductionRateLimitEnv() == true in production")
	}

	// Helper to exhaust a limiter and verify LimitReached triggers
	verifyLimiter := func(name string, mw fiber.Handler, maxReq int, wantCode int, injectMode string) {
		t.Helper()
		a := newApp()
		a.Get("/lim", func(c *fiber.Ctx) error {
			switch injectMode {
			case "user":
				u := &models.User{}
				u.ID = 77
				c.Locals("user", u)
			case "uid":
				c.Locals("user_id", uint(88))
			}
			return c.Next()
		}, mw, func(c *fiber.Ctx) error {
			return c.SendStatus(200)
		})
		lastStatus := 0
		for i := 0; i <= maxReq; i++ {
			resp, err := a.Test(httptest.NewRequest("GET", "/lim", nil), -1)
			if err != nil {
				t.Fatalf("%s req %d: %v", name, i, err)
			}
			lastStatus = resp.StatusCode
			_ = resp.Body.Close()
		}
		if lastStatus != wantCode {
			t.Fatalf("%s after %d reqs: got status %d, want %d", name, maxReq+1, lastStatus, wantCode)
		}
	}

	verifyLimiter("ExportRateLimiter(user)", ExportRateLimiter(), 10, fiber.StatusTooManyRequests, "user")
	verifyLimiter("ExportRateLimiter(uid)", ExportRateLimiter(), 10, fiber.StatusTooManyRequests, "uid")
	verifyLimiter("ExportRateLimiter(ip)", ExportRateLimiter(), 10, fiber.StatusTooManyRequests, "ip")

	verifyLimiter("BroadcastRateLimiter(user)", BroadcastRateLimiter(), 20, fiber.StatusTooManyRequests, "user")
	verifyLimiter("BroadcastRateLimiter(uid)", BroadcastRateLimiter(), 20, fiber.StatusTooManyRequests, "uid")
	verifyLimiter("BroadcastRateLimiter(ip)", BroadcastRateLimiter(), 20, fiber.StatusTooManyRequests, "ip")

	verifyLimiter("SupportMutationRateLimiter(user)", SupportMutationRateLimiter(), 15, fiber.StatusTooManyRequests, "user")
	verifyLimiter("SupportMutationRateLimiter(uid)", SupportMutationRateLimiter(), 15, fiber.StatusTooManyRequests, "uid")
	verifyLimiter("SupportMutationRateLimiter(ip)", SupportMutationRateLimiter(), 15, fiber.StatusTooManyRequests, "ip")

	verifyLimiter("PublicSubmissionRateLimiter", PublicSubmissionRateLimiter(), 15, fiber.StatusTooManyRequests, "ip")
	verifyLimiter("SlugCheckRateLimiter", SlugCheckRateLimiter(), 60, fiber.StatusTooManyRequests, "ip")
	verifyLimiter("AuthRateLimiter", AuthRateLimiter(), 20, fiber.StatusTooManyRequests, "ip")
	verifyLimiter("TelemetryRateLimiter", TelemetryRateLimiter(), 180, fiber.StatusAccepted, "ip")
}

func TestW8_CSP_MtimeAutoRebuildAndManifest(t *testing.T) {
	cspHashMu.Lock()
	prevDirs := cspDistDirs
	prevBuilt := cspHashBuilt
	prevHash := cspScriptHash
	prevManifest := cspBuildManifest
	prevCheck := cspLastCheck
	prevMtimes := cspLastMtimes
	cspHashMu.Unlock()

	t.Cleanup(func() {
		cspHashMu.Lock()
		cspDistDirs = prevDirs
		cspHashBuilt = prevBuilt
		cspScriptHash = prevHash
		cspBuildManifest = prevManifest
		cspLastCheck = prevCheck
		cspLastMtimes = prevMtimes
		cspHashMu.Unlock()
	})

	tmp := t.TempDir()
	deskDir := filepath.Join(tmp, "desktop")
	if err := os.MkdirAll(deskDir, 0755); err != nil {
		t.Fatal(err)
	}
	indexPath := filepath.Join(deskDir, "index.html")
	html1 := `<!doctype html><html><head><script>window.__v=1;</script><script type="module" src="/assets/index-aaa111.js"></script></head></html>`
	if err := os.WriteFile(indexPath, []byte(html1), 0644); err != nil {
		t.Fatal(err)
	}

	cspHashMu.Lock()
	cspDistDirs = []string{"", deskDir, filepath.Join(tmp, "missing")}
	cspHashMu.Unlock()

	RefreshCSPHashes()
	h1 := scriptSrcHashes()
	if !strings.Contains(h1, "'sha256-") {
		t.Fatalf("expected sha256 inline script hash, got %q", h1)
	}
	if m := AppBuildManifest(); !strings.Contains(m, "desktop=index-aaa111.js") {
		t.Fatalf("expected desktop=index-aaa111.js in manifest, got %q", m)
	}

	// Modify file content + advance mtime + expire debounce window -> must rebuild automatically
	html2 := `<!doctype html><html><head><script>window.__v=2;</script><script type="module" src="/assets/index-bbb222.js"></script></head></html>`
	if err := os.WriteFile(indexPath, []byte(html2), 0644); err != nil {
		t.Fatal(err)
	}
	futureTime := time.Now().Add(5 * time.Second)
	_ = os.Chtimes(indexPath, futureTime, futureTime)

	cspHashMu.Lock()
	cspLastCheck = time.Now().Add(-10 * time.Second)
	cspHashMu.Unlock()

	h2 := scriptSrcHashes()
	if h2 == h1 || !strings.Contains(h2, "'sha256-") {
		t.Fatalf("expected rebuilt hash different from h1: h1=%q h2=%q", h1, h2)
	}
	if m := AppBuildManifest(); !strings.Contains(m, "desktop=index-bbb222.js") {
		t.Fatalf("expected updated manifest desktop=index-bbb222.js, got %q", m)
	}
}

func TestW8_SessionFingerprint_NilSweepAndEviction(t *testing.T) {
	if !CheckSessionFingerprint(nil, "any-jti", 1) {
		t.Fatal("nil fiber.Ctx must return true safely")
	}
	if got := truncate("short", 10); got != "short" {
		t.Fatalf("truncate short = %q", got)
	}
	if got := truncate("0123456789abcdef", 5); got != "01234" {
		t.Fatalf("truncate long = %q", got)
	}

	fingerprintMu.Lock()
	prevMap := fingerprints
	prevSweep := lastFingerprintSweep
	prevMax := maxSessionFingerprints
	fingerprints = make(map[string]*sessionFingerprint)
	fingerprintMu.Unlock()

	t.Cleanup(func() {
		fingerprintMu.Lock()
		fingerprints = prevMap
		lastFingerprintSweep = prevSweep
		maxSessionFingerprints = prevMax
		fingerprintMu.Unlock()
	})

	now := time.Now()
	fingerprintMu.Lock()
	// 1. sweepFingerprintsLocked removes expired entries when >= 10m since last sweep
	lastFingerprintSweep = now.Add(-15 * time.Minute)
	fingerprints["expired-1"] = &sessionFingerprint{Hash: "h1", FirstSeen: now.Add(-48 * time.Hour), LastSeen: now.Add(-25 * time.Hour)}
	fingerprints["fresh-1"] = &sessionFingerprint{Hash: "h2", FirstSeen: now, LastSeen: now}
	sweepFingerprintsLocked(now)
	if _, exists := fingerprints["expired-1"]; exists {
		fingerprintMu.Unlock()
		t.Fatal("expected expired-1 swept")
	}
	if _, exists := fingerprints["fresh-1"]; !exists {
		fingerprintMu.Unlock()
		t.Fatal("expected fresh-1 preserved")
	}

	// 2. evictFingerprintsIfFullLocked sweeps expired first, then evicts oldest LastSeen
	maxSessionFingerprints = 2
	fingerprints["expired-2"] = &sessionFingerprint{Hash: "h3", FirstSeen: now.Add(-48 * time.Hour), LastSeen: now.Add(-30 * time.Hour)}
	evictFingerprintsIfFullLocked("incoming-1", now)
	if _, exists := fingerprints["expired-2"]; exists {
		fingerprintMu.Unlock()
		t.Fatal("expected expired-2 force-swept when full")
	}

	// Now fill with 2 fresh entries (old-fresh + newer-fresh), then trigger eviction
	fingerprints["old-fresh"] = &sessionFingerprint{Hash: "h4", FirstSeen: now.Add(-2 * time.Hour), LastSeen: now.Add(-2 * time.Hour)}
	fingerprints["fresh-1"].LastSeen = now
	evictFingerprintsIfFullLocked("incoming-2", now)
	if _, exists := fingerprints["old-fresh"]; exists {
		fingerprintMu.Unlock()
		t.Fatal("expected oldest entry old-fresh evicted when over capacity")
	}
	if _, exists := fingerprints["fresh-1"]; !exists {
		fingerprintMu.Unlock()
		t.Fatal("expected newer entry fresh-1 retained")
	}
	fingerprintMu.Unlock()
}

func TestW8_Auth_SSETicketSessionsAndMFASetupEdgeCases(t *testing.T) {
	db := testDB(t)
	cfg := testCfg()

	user := seedUser(t, db, func(u *models.User) {
		u.Email = "sse-w8@example.test"
		u.PlatformRole = "merchant"
		u.TokenVersion = 2
	})
	storeA := &models.Store{UserID: user.ID, Slug: "toko-w8-a", StoreTitle: "Toko A", DormancyStatus: "active"}
	storeB := &models.Store{UserID: user.ID, Slug: "toko-w8-b", StoreTitle: "Toko B", DormancyStatus: "active"}
	if err := db.Create(storeA).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Create(storeB).Error; err != nil {
		t.Fatal(err)
	}

	_, validJTI := issueDurableSessionToken(t, db, user, storeA, cfg, false)
	_, revokedJTI := issueDurableSessionToken(t, db, user, storeA, cfg, false)
	if err := db.Model(&models.UserSession{}).Where("token_id = ?", revokedJTI).Update("is_revoked", true).Error; err != nil {
		t.Fatal(err)
	}

	app := newApp()
	app.Get("/api/notifications/stream", AuthRequired(cfg), func(c *fiber.Ctx) error {
		return c.JSON(fiber.Map{
			"ok":          true,
			"store_slug":  c.Locals("store_slug"),
			"sse_ticket":  c.Locals("sse_ticket_auth"),
			"session_jti": c.Locals("active_session_token_id"),
		})
	})
	app.Get("/api/products", AuthRequired(cfg), func(c *fiber.Ctx) error {
		return c.SendStatus(200)
	})

	// 1. Scope violation on non-SSE route
	tktScope, _, _ := security.IssueSSETicketWithSession(user.ID, false, user.TokenVersion, validJTI)
	if code, body := doPath(t, app, "/api/products?ticket="+tktScope, nil); code != 401 || body["code"] != "SSE_TICKET_SCOPE_VIOLATION" {
		t.Fatalf("scope violation = %d %v", code, body)
	}

	// 2. Invalid ticket
	if code, body := doPath(t, app, "/api/notifications/stream?ticket=bogus", nil); code != 401 || body["code"] != "INVALID_TICKET" {
		t.Fatalf("invalid ticket = %d %v", code, body)
	}

	// 3. Stale token version
	tktStale, _, _ := security.IssueSSETicketWithSession(user.ID, false, 1, validJTI)
	if code, body := doPath(t, app, "/api/notifications/stream?ticket="+tktStale, nil); code != 401 || body["code"] != "PASSWORD_CHANGED" {
		t.Fatalf("stale version ticket = %d %v", code, body)
	}

	// 4. Revoked session in DB
	tktRevokedSess, _, _ := security.IssueSSETicketWithSession(user.ID, false, user.TokenVersion, revokedJTI)
	if code, body := doPath(t, app, "/api/notifications/stream?ticket="+tktRevokedSess, nil); code != 401 || body["code"] != "SESSION_REVOKED" {
		t.Fatalf("revoked session ticket = %d %v", code, body)
	}

	// 5. Blacklisted JTI
	database.BlacklistToken("bl-jti-w8", 2*time.Minute)
	tktBlacklisted, _, _ := security.IssueSSETicketWithSession(user.ID, false, user.TokenVersion, "bl-jti-w8")
	if code, body := doPath(t, app, "/api/notifications/stream?ticket="+tktBlacklisted, nil); code != 401 || body["code"] != "SESSION_REVOKED" {
		t.Fatalf("blacklisted JTI ticket = %d %v", code, body)
	}

	// 6. Happy path with ?slug= selecting second store
	tktOK, _, _ := security.IssueSSETicketWithSession(user.ID, false, user.TokenVersion, validJTI)
	code, body := doPath(t, app, "/api/notifications/stream?ticket="+tktOK+"&slug=toko-w8-b", nil)
	if code != 200 || body["store_slug"] != "toko-w8-b" || body["session_jti"] != validJTI {
		t.Fatalf("valid SSE ticket with slug = %d %v", code, body)
	}

	// 7. Banned user / all stores banned
	bannedUser := seedUser(t, db, func(u *models.User) {
		u.Email = "banned-sse@example.test"
		u.IsBlacklisted = true
	})
	tktBanned, _, _ := security.IssueSSETicketWithSession(bannedUser.ID, false, bannedUser.TokenVersion, "")
	if code, body := doPath(t, app, "/api/notifications/stream?ticket="+tktBanned, nil); code != 403 || body["code"] != "ACCOUNT_BANNED" {
		t.Fatalf("blacklisted user SSE = %d %v", code, body)
	}

	allStoresBannedUser := seedUser(t, db, func(u *models.User) {
		u.Email = "all-stores-banned@example.test"
	})
	if err := db.Create(&models.Store{UserID: allStoresBannedUser.ID, Slug: "banned-st", StoreTitle: "B", DormancyStatus: "banned"}).Error; err != nil {
		t.Fatal(err)
	}
	tktStoreBan, _, _ := security.IssueSSETicketWithSession(allStoresBannedUser.ID, false, allStoresBannedUser.TokenVersion, "")
	if code, body := doPath(t, app, "/api/notifications/stream?ticket="+tktStoreBan, nil); code != 403 || body["code"] != "ACCOUNT_BANNED" {
		t.Fatalf("all-stores-banned SSE = %d %v", code, body)
	}

	// 8. AuthOrMFASetupRequired edge cases
	staff := seedUser(t, db, func(u *models.User) {
		u.Email = "mfa-edge@example.test"
		u.PlatformRole = "support"
		u.TokenVersion = 4
	})
	now := time.Now().UTC()
	setupTok, setupJTI, _, err := mfa.IssueSetupToken(cfg.JWTSecret, staff.ID, staff.TokenVersion, now)
	if err != nil {
		t.Fatal(err)
	}

	// MFA disabled in config -> 503
	cfgDisabled := testCfg()
	cfgDisabled.MFAEnabled = false
	appDis := newApp()
	appDis.Get("/setup", AuthOrMFASetupRequired(cfgDisabled), func(c *fiber.Ctx) error { return c.SendStatus(200) })
	if code, body := doPath(t, appDis, "/setup", func(r *http.Request) { r.Header.Set("Authorization", "Bearer "+setupTok) }); code != 503 || body["code"] != "MFA_SERVICE_UNAVAILABLE" {
		t.Fatalf("MFA disabled = %d %v", code, body)
	}

	appSetup := newApp()
	appSetup.Get("/setup", AuthOrMFASetupRequired(cfg), func(c *fiber.Ctx) error { return c.SendStatus(200) })

	// Unverified setup token signed with wrong secret -> 401 MFA_SETUP_TOKEN_INVALID
	wrongSigSetup, _, _, _ := mfa.IssueSetupToken("different-secret-0123456789abcdef", staff.ID, staff.TokenVersion, now)
	if code, body := doPath(t, appSetup, "/setup", func(r *http.Request) { r.Header.Set("Authorization", "Bearer "+wrongSigSetup) }); code != 401 || body["code"] != "MFA_SETUP_TOKEN_INVALID" {
		t.Fatalf("wrong sig setup token = %d %v", code, body)
	}

	// Stale token version -> 401 PASSWORD_CHANGED
	staleSetup, _, _, _ := mfa.IssueSetupToken(cfg.JWTSecret, staff.ID, 1, now)
	if code, body := doPath(t, appSetup, "/setup", func(r *http.Request) { r.Header.Set("Authorization", "Bearer "+staleSetup) }); code != 401 || body["code"] != "PASSWORD_CHANGED" {
		t.Fatalf("stale setup token = %d %v", code, body)
	}

	// Non-mandatory role (merchant) -> 401 MFA_SETUP_TOKEN_INVALID
	merchSetup, _, _, _ := mfa.IssueSetupToken(cfg.JWTSecret, user.ID, user.TokenVersion, now)
	if code, body := doPath(t, appSetup, "/setup", func(r *http.Request) { r.Header.Set("Authorization", "Bearer "+merchSetup) }); code != 401 || body["code"] != "MFA_SETUP_TOKEN_INVALID" {
		t.Fatalf("merchant setup token = %d %v", code, body)
	}

	// Already enabled MFA -> 409 MFA_ALREADY_ENABLED
	if err := db.Model(staff).Update("two_factor_enabled", true).Error; err != nil {
		t.Fatal(err)
	}
	if code, body := doPath(t, appSetup, "/setup", func(r *http.Request) { r.Header.Set("Authorization", "Bearer "+setupTok) }); code != 409 || body["code"] != "MFA_ALREADY_ENABLED" {
		t.Fatalf("already enabled MFA = %d %v", code, body)
	}
	_ = db.Model(staff).Update("two_factor_enabled", false).Error

	// Used JTI -> 401 MFA_SETUP_TOKEN_USED
	if err := db.Create(&models.MFAAuthCompletion{
		Purpose:    mfa.SetupPurpose,
		TokenJTI:   setupJTI,
		UserID:     staff.ID,
		FactorType: "totp",
		SessionID:  1,
		PayloadEnc: "enc",
		Status:     "redis_committed",
		CreatedAt:  now,
		UpdatedAt:  now,
		ExpiresAt:  now.Add(time.Hour),
	}).Error; err != nil {
		t.Fatal(err)
	}
	if code, body := doPath(t, appSetup, "/setup", func(r *http.Request) { r.Header.Set("Authorization", "Bearer "+setupTok) }); code != 401 || body["code"] != "MFA_SETUP_TOKEN_USED" {
		t.Fatalf("used setup JTI = %d %v", code, body)
	}

	// Unknown user -> 401 USER_NOT_FOUND
	ghostSetup, _, _, _ := mfa.IssueSetupToken(cfg.JWTSecret, 999999, 1, now)
	if code, body := doPath(t, appSetup, "/setup", func(r *http.Request) { r.Header.Set("Authorization", "Bearer "+ghostSetup) }); code != 401 || body["code"] != "USER_NOT_FOUND" {
		t.Fatalf("ghost user setup token = %d %v", code, body)
	}

	// isUnverifiedSetupToken audience branch
	audOnlyTok := jwt.NewWithClaims(jwt.SigningMethodHS256, &mfa.SetupClaims{
		RegisteredClaims: jwt.RegisteredClaims{Audience: jwt.ClaimStrings{mfa.SetupAudience}},
	})
	audStr, _ := audOnlyTok.SignedString([]byte("any"))
	if !isUnverifiedSetupToken(audStr) {
		t.Fatal("expected audience-only setup token detected")
	}
	if isUnverifiedSetupToken("not.a.jwt") {
		t.Fatal("expected malformed string rejected by isUnverifiedSetupToken")
	}

	// isSupportAppealPath
	appAppeal := newApp()
	appAppeal.Get("/api/support/tickets", func(c *fiber.Ctx) error { return c.JSON(fiber.Map{"ok": isSupportAppealPath(c)}) })
	appAppeal.Get("/api/storage/upload", func(c *fiber.Ctx) error { return c.JSON(fiber.Map{"ok": isSupportAppealPath(c)}) })
	appAppeal.Get("/api/other", func(c *fiber.Ctx) error { return c.JSON(fiber.Map{"ok": isSupportAppealPath(c)}) })

	if _, b := doPath(t, appAppeal, "/api/support/tickets", nil); b["ok"] != true {
		t.Fatal("expected /api/support/tickets to be appeal path")
	}
	if _, b := doPath(t, appAppeal, "/api/storage/upload?category=tickets", nil); b["ok"] != true {
		t.Fatal("expected /api/storage/upload?category=tickets to be appeal path")
	}
	if _, b := doPath(t, appAppeal, "/api/other", nil); b["ok"] != false {
		t.Fatal("expected /api/other NOT to be appeal path")
	}
}
