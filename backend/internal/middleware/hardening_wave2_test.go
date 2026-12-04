package middleware

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"

	"github.com/gofiber/fiber/v2"
)

func TestSessionCookie_NilSafeAndHTTPSAware(t *testing.T) {
	// 1. Nil config & nil ctx must never panic.
	if got := SessionCookieMaxAge(nil); got != 12*time.Hour {
		t.Fatalf("SessionCookieMaxAge(nil) = %v, want 12h", got)
	}
	if IsSecureEnv(nil) {
		t.Fatal("IsSecureEnv(nil) must be false")
	}
	SetSessionCookie(nil, nil, "tok")
	ClearSessionCookie(nil, nil)

	// 2. X-Forwarded-Proto: https forces Secure flag even when cfg is nil / local.
	app := fiber.New()
	app.Get("/set", func(c *fiber.Ctx) error {
		SetSessionCookie(c, nil, "jwt-sample-token")
		return c.SendStatus(fiber.StatusOK)
	})
	app.Get("/clear", func(c *fiber.Ctx) error {
		ClearSessionCookie(c, &config.Config{AppEnv: "local"})
		return c.SendStatus(fiber.StatusOK)
	})

	req := httptest.NewRequest(http.MethodGet, "/set", nil)
	req.Header.Set("X-Forwarded-Proto", "https")
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test /set: %v", err)
	}
	setCookie := strings.ToLower(resp.Header.Get("Set-Cookie"))
	if !strings.Contains(setCookie, "httponly") || !strings.Contains(setCookie, "secure") || !strings.Contains(setCookie, "samesite=strict") {
		t.Fatalf("expected HttpOnly+Secure+SameSite=Strict on HTTPS request, got %q", resp.Header.Get("Set-Cookie"))
	}

	reqClear := httptest.NewRequest(http.MethodGet, "/clear", nil)
	reqClear.Header.Set("X-Forwarded-Proto", "https")
	respClear, err := app.Test(reqClear)
	if err != nil {
		t.Fatalf("app.Test /clear: %v", err)
	}
	if !strings.Contains(strings.ToLower(respClear.Header.Get("Set-Cookie")), "secure") {
		t.Fatalf("expected Secure flag on ClearSessionCookie over HTTPS, got %q", respClear.Header.Get("Set-Cookie"))
	}
}

func TestStorageSecurityHeaders_ActiveDocumentsAndImages(t *testing.T) {
	app := fiber.New()
	app.Use("/storage", StorageSecurityHeaders())
	app.Get("/storage/*", func(c *fiber.Ctx) error {
		return c.SendString("ok")
	})

	activePaths := []string{
		"/storage/stores/1/vector.svg",
		"/storage/stores/1/invoice.pdf",
		"/storage/stores/1/page.html",
		"/storage/stores/1/feed.xml",
	}
	for _, p := range activePaths {
		resp, err := app.Test(httptest.NewRequest(http.MethodGet, p, nil))
		if err != nil {
			t.Fatalf("GET %s: %v", p, err)
		}
		if got := resp.Header.Get("X-Content-Type-Options"); got != "nosniff" {
			t.Errorf("%s: X-Content-Type-Options = %q, want nosniff", p, got)
		}
		if got := resp.Header.Get("Content-Disposition"); !strings.HasPrefix(got, "attachment;") {
			t.Errorf("%s: Content-Disposition = %q, want attachment", p, got)
		}
		if got := resp.Header.Get("Content-Security-Policy"); got != "sandbox; default-src 'none'" {
			t.Errorf("%s: Content-Security-Policy = %q, want sandbox", p, got)
		}
	}

	respImg, err := app.Test(httptest.NewRequest(http.MethodGet, "/storage/stores/1/photo.webp", nil))
	if err != nil {
		t.Fatalf("GET photo.webp: %v", err)
	}
	if respImg.Header.Get("X-Content-Type-Options") != "nosniff" {
		t.Errorf("photo.webp missing nosniff")
	}
	if respImg.Header.Get("Content-Disposition") != "" {
		t.Errorf("photo.webp should stay inline, got Content-Disposition=%q", respImg.Header.Get("Content-Disposition"))
	}
}

func TestSessionFingerprint_HardSizeCap(t *testing.T) {
	fingerprintMu.Lock()
	origMap := fingerprints
	origMax := maxSessionFingerprints
	fingerprints = map[string]*sessionFingerprint{}
	maxSessionFingerprints = 5
	fingerprintMu.Unlock()

	defer func() {
		fingerprintMu.Lock()
		fingerprints = origMap
		maxSessionFingerprints = origMax
		fingerprintMu.Unlock()
	}()

	for i := 0; i < 12; i++ {
		RegisterSessionFingerprint(fmt.Sprintf("jti-cap-%d", i), "127.0.0.1", "TestUA")
	}

	fingerprintMu.RLock()
	gotLen := len(fingerprints)
	fingerprintMu.RUnlock()
	if gotLen > 5 {
		t.Fatalf("fingerprints exceeded hard cap 5: got %d", gotLen)
	}
}
