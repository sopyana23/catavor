package middleware

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"catavor-backend/internal/config"

	"github.com/gofiber/fiber/v2"
)

func TestSanitizedErrorHandler_HidesInternal500AndPreserves4xx(t *testing.T) {
	cfg := &config.Config{AppEnv: "production", Port: "8000"}
	app := fiber.New(fiber.Config{
		ErrorHandler: SanitizedErrorHandler(cfg),
	})
	SetupSecurityMiddlewares(app, cfg)

	app.Get("/panic", func(c *fiber.Ctx) error {
		panic("pq: password authentication failed for user catavor_secret_db")
	})
	app.Get("/raw-err", func(c *fiber.Ctx) error {
		return errors.New("dial tcp 127.0.0.1:5432: secret connection detail")
	})
	app.Get("/client-400", func(c *fiber.Ctx) error {
		return fiber.NewError(fiber.StatusBadRequest, "Parameter halaman tidak valid.")
	})

	// 1. Panic must return sanitized JSON 500 without leaking panic string.
	reqPanic := httptest.NewRequest(http.MethodGet, "/panic", nil)
	respPanic, err := app.Test(reqPanic, 5000)
	if err != nil {
		t.Fatalf("panic request failed: %v", err)
	}
	panicBody, _ := io.ReadAll(respPanic.Body)
	_ = respPanic.Body.Close()
	if respPanic.StatusCode != http.StatusInternalServerError {
		t.Fatalf("panic status=%d, want 500", respPanic.StatusCode)
	}
	if strings.Contains(string(panicBody), "catavor_secret_db") || !strings.Contains(string(panicBody), "Terjadi kesalahan internal pada server.") {
		t.Fatalf("panic response leaked internals or missing generic message: %s", string(panicBody))
	}

	// 2. Raw Go error must return sanitized JSON 500 without leaking dial/db string.
	reqRaw := httptest.NewRequest(http.MethodGet, "/raw-err", nil)
	// A valid request ID may contain the same digits as the database port.
	const traceID = "trace-5432"
	reqRaw.Header.Set("X-Request-ID", traceID)
	respRaw, err := app.Test(reqRaw, 5000)
	if err != nil {
		t.Fatalf("raw-err request failed: %v", err)
	}
	rawBody, _ := io.ReadAll(respRaw.Body)
	_ = respRaw.Body.Close()
	if respRaw.StatusCode != http.StatusInternalServerError {
		t.Fatalf("raw-err status=%d, want 500", respRaw.StatusCode)
	}
	var payload map[string]any
	if err := json.Unmarshal(rawBody, &payload); err != nil {
		t.Fatalf("invalid JSON error response: %v", err)
	}
	if len(payload) != 3 || payload["success"] != false || payload["request_id"] != traceID ||
		payload["message"] != "Terjadi kesalahan internal pada server." {
		t.Fatalf("unexpected raw-err response: %s", string(rawBody))
	}

	// 3. 4xx Fiber error must preserve status and client-safe message.
	req400 := httptest.NewRequest(http.MethodGet, "/client-400", nil)
	resp400, err := app.Test(req400, 5000)
	if err != nil {
		t.Fatalf("client-400 request failed: %v", err)
	}
	body400, _ := io.ReadAll(resp400.Body)
	_ = resp400.Body.Close()
	if resp400.StatusCode != http.StatusBadRequest || !strings.Contains(string(body400), "Parameter halaman tidak valid.") {
		t.Fatalf("400 response mismatch: status=%d body=%s", resp400.StatusCode, string(body400))
	}
}

func TestMonitoringRejectionDoesNotNotifyItself(t *testing.T) {
	old := RuntimeErrorNotifyHook
	t.Cleanup(func() { RuntimeErrorNotifyHook = old })
	calls := 0
	RuntimeErrorNotifyHook = func(source, detail string) { calls++ }
	app := fiber.New()
	SetupSecurityMiddlewares(app, &config.Config{AppEnv: "production", Port: "8000"})
	app.Post("/internal/ops/monitoring-alert", func(c *fiber.Ctx) error {
		if c.Query("fail") == "true" {
			return c.SendStatus(500)
		}
		return c.Status(503).JSON(fiber.Map{"accepted": false})
	})
	app.Post("/other", func(c *fiber.Ctx) error { return c.SendStatus(503) })
	for _, tc := range []struct {
		path         string
		status, want int
	}{
		{"/internal/ops/monitoring-alert", 503, 0},
		{"/internal/ops/monitoring-alert?fail=true", 500, 1},
		{"/other", 503, 2},
	} {
		res, err := app.Test(httptest.NewRequest("POST", tc.path, nil))
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		if res.StatusCode != tc.status || calls != tc.want {
			t.Fatalf("%s: HTTP %d, notifications %d", tc.path, res.StatusCode, calls)
		}
	}
}
