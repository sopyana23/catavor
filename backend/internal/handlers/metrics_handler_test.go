package handlers

import (
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/middleware"
	"catavor-backend/internal/observability"

	"github.com/gofiber/fiber/v2"
)

func TestMetricsHandler_InternalLoopbackAndBearerGuards(t *testing.T) {
	db := newTestDB(t)
	cfg := testCfg()
	reg := observability.NewRegistry()
	reg.ObserveHTTP("GET", "/healthz", 200, 5*time.Millisecond)

	// 1. AdminMetrics returns Prometheus text exposition directly
	t.Run("admin_metrics_renders_prometheus", func(t *testing.T) {
		h := NewMetricsHandler(db, cfg, reg)
		app := fiber.New()
		app.Get("/api/admin/metrics", h.AdminMetrics)

		res, err := app.Test(httptest.NewRequest("GET", "/api/admin/metrics", nil), 10000)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		raw, _ := io.ReadAll(res.Body)
		body := string(raw)
		if res.StatusCode != fiber.StatusOK {
			t.Fatalf("AdminMetrics status = %d, want 200", res.StatusCode)
		}
		if !strings.Contains(res.Header.Get("Content-Type"), "text/plain") {
			t.Fatalf("unexpected Content-Type: %q", res.Header.Get("Content-Type"))
		}
		if !strings.Contains(body, "catavor_http_requests_total") || !strings.Contains(body, "catavor_audit_write_failures_total") {
			t.Fatalf("AdminMetrics body missing expected metrics: %s", body)
		}
	})

	// 2. InternalMetrics via app.Test (0.0.0.0 remote IP) MUST be rejected 403
	t.Run("internal_metrics_rejects_non_loopback_peer", func(t *testing.T) {
		h := NewMetricsHandler(db, cfg, reg)
		app := fiber.New()
		app.Get("/internal/metrics", h.InternalMetrics)

		res, err := app.Test(httptest.NewRequest("GET", "/internal/metrics", nil), 10000)
		if err != nil {
			t.Fatal(err)
		}
		_ = res.Body.Close()
		if res.StatusCode != fiber.StatusForbidden {
			t.Fatalf("non-loopback /internal/metrics status = %d, want 403", res.StatusCode)
		}
	})

	// 3. Real TCP loopback listener: direct loopback succeeds (200), X-Forwarded-For rejected (403), optional bearer enforced (401/200)
	t.Run("internal_metrics_real_loopback_and_forwarded_rejection", func(t *testing.T) {
		t.Setenv("METRICS_BEARER_TOKEN", "p1-scrape-secret-token")
		h := NewMetricsHandler(db, cfg, reg)
		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		middleware.SetupSecurityMiddlewares(app, cfg)
		app.Get("/internal/metrics", h.InternalMetrics)
		app.Get("/ping-reqid", func(c *fiber.Ctx) error {
			return c.JSON(fiber.Map{"req_id": observability.RequestIDFromContext(c.UserContext())})
		})

		ln, err := net.Listen("tcp", "127.0.0.1:0")
		if err != nil {
			t.Fatalf("listen loopback: %v", err)
		}
		defer ln.Close()
		go func() { _ = app.Listener(ln) }()
		defer func() { _ = app.Shutdown() }()

		baseURL := "http://" + ln.Addr().String()
		client := &http.Client{Timeout: 5 * time.Second}

		// 3a. Loopback WITHOUT bearer token -> 401
		rUnauth, err := client.Get(baseURL + "/internal/metrics")
		if err != nil {
			t.Fatalf("GET unauth: %v", err)
		}
		_ = rUnauth.Body.Close()
		if rUnauth.StatusCode != http.StatusUnauthorized {
			t.Fatalf("missing bearer token = %d, want 401", rUnauth.StatusCode)
		}

		// 3b. Loopback WITH X-Forwarded-For even with valid token -> 403
		reqFwd, _ := http.NewRequest("GET", baseURL+"/internal/metrics", nil)
		reqFwd.Header.Set("Authorization", "Bearer p1-scrape-secret-token")
		reqFwd.Header.Set("X-Forwarded-For", "203.0.113.10")
		rFwd, err := client.Do(reqFwd)
		if err != nil {
			t.Fatalf("GET forwarded: %v", err)
		}
		_ = rFwd.Body.Close()
		if rFwd.StatusCode != http.StatusForbidden {
			t.Fatalf("proxied /internal/metrics = %d, want 403", rFwd.StatusCode)
		}

		// 3c. Direct loopback WITH valid bearer token -> 200 + metrics
		reqOK, _ := http.NewRequest("GET", baseURL+"/internal/metrics", nil)
		reqOK.Header.Set("Authorization", "Bearer p1-scrape-secret-token")
		rOK, err := client.Do(reqOK)
		if err != nil {
			t.Fatalf("GET direct loopback: %v", err)
		}
		rawOK, _ := io.ReadAll(rOK.Body)
		_ = rOK.Body.Close()
		if rOK.StatusCode != http.StatusOK || !strings.Contains(string(rawOK), "catavor_db_pool_open_connections") {
			t.Fatalf("direct loopback /internal/metrics = %d body=%s", rOK.StatusCode, string(rawOK))
		}

		// 3d. X-Request-ID propagated into UserContext
		reqPing, _ := http.NewRequest("GET", baseURL+"/ping-reqid", nil)
		reqPing.Header.Set("X-Request-ID", "trace-p1-001")
		rPing, err := client.Do(reqPing)
		if err != nil {
			t.Fatalf("GET ping-reqid: %v", err)
		}
		rawPing, _ := io.ReadAll(rPing.Body)
		_ = rPing.Body.Close()
		if rPing.StatusCode != http.StatusOK || !strings.Contains(string(rawPing), "trace-p1-001") {
			t.Fatalf("expected trace-p1-001 in UserContext, got %d %s", rPing.StatusCode, string(rawPing))
		}
	})
}
