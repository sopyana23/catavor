package handlers

import (
	"encoding/json"
	"io"
	"net/http/httptest"
	"strings"
	"testing"

	"catavor-backend/internal/database"

	"github.com/alicebob/miniredis/v2"
	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"github.com/redis/go-redis/v9"
	"gorm.io/gorm"
)

// TestHealthHandler_NilDB membuktikan Readiness mengembalikan 503 ketika DB nil.
// Ini adalah inti dari DI refactor: handler testable tanpa global state / DB live.
func TestHealthHandler_NilDB(t *testing.T) {
	h := NewHealthHandler(nil) // db = nil → simulasi DB belum diinisialisasi

	app := fiber.New()
	app.Get("/readyz", h.Readiness)

	req := httptest.NewRequest("GET", "/readyz", nil)
	resp, err := app.Test(req, 10000)
	if err != nil {
		t.Fatalf("request error: %v", err)
	}
	if resp.StatusCode != fiber.StatusServiceUnavailable {
		t.Errorf("expected 503, got %d", resp.StatusCode)
	}
	body, _ := io.ReadAll(resp.Body)
	if !strings.Contains(string(body), "not_ready") {
		t.Errorf("expected 'not_ready' in body, got: %s", string(body))
	}
}

// TestHealthHandler_LivenessNoDB membuktikan Liveness tidak bergantung pada DB.
func TestHealthHandler_LivenessNoDB(t *testing.T) {
	app := fiber.New()
	app.Get("/healthz", LivenessHandler)

	req := httptest.NewRequest("GET", "/healthz", nil)
	resp, err := app.Test(req, 10000)
	if err != nil {
		t.Fatalf("request error: %v", err)
	}
	if resp.StatusCode != fiber.StatusOK {
		t.Errorf("expected 200, got %d", resp.StatusCode)
	}
}

func TestHealthHandler_ReadinessIncludesRedisState_A12(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatalf("sqlite: %v", err)
	}
	h := NewHealthHandler(db)
	app := fiber.New()
	app.Get("/readyz", h.Readiness)

	// 1. Redis disabled
	restoreDisabled := database.SetRedisClientForTesting(nil, false)
	resp1, _ := app.Test(httptest.NewRequest("GET", "/readyz", nil), 10000)
	var b1 map[string]any
	_ = json.NewDecoder(resp1.Body).Decode(&b1)
	restoreDisabled()
	if resp1.StatusCode != fiber.StatusOK || b1["db"] != "ok" || b1["redis"] != "disabled" {
		t.Fatalf("unexpected readyz payload without redis: status=%d body=%v", resp1.StatusCode, b1)
	}

	// 2. Redis ok
	mr, err := miniredis.Run()
	if err != nil {
		t.Fatalf("miniredis: %v", err)
	}
	defer mr.Close()
	rc := redis.NewClient(&redis.Options{Addr: mr.Addr()})
	defer rc.Close()
	restoreUp := database.SetRedisClientForTesting(rc, true)
	defer restoreUp()
	resp2, _ := app.Test(httptest.NewRequest("GET", "/readyz", nil), 10000)
	var b2 map[string]any
	_ = json.NewDecoder(resp2.Body).Decode(&b2)
	if resp2.StatusCode != fiber.StatusOK || b2["redis"] != "ok" {
		t.Fatalf("unexpected readyz payload with redis ok: status=%d body=%v", resp2.StatusCode, b2)
	}
}
