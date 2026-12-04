package observability

import (
	"context"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestRequestIDContextPropagation(t *testing.T) {
	if got := RequestIDFromContext(nil); got != "" {
		t.Fatalf("nil context must yield empty request id, got %q", got)
	}
	ctx := WithRequestID(context.Background(), "  req-abc-123  ")
	if got := RequestIDFromContext(ctx); got != "req-abc-123" {
		t.Fatalf("RequestIDFromContext = %q, want req-abc-123", got)
	}
	// Empty request ID leaves context untouched
	emptyCtx := WithRequestID(context.Background(), "   ")
	if got := RequestIDFromContext(emptyCtx); got != "" {
		t.Fatalf("empty req id must not attach value, got %q", got)
	}
}

func TestNormalizeRouteLabel_CardinalityGuard(t *testing.T) {
	cases := map[string]string{
		"":                        "unmatched_or_static",
		"*":                       "unmatched_or_static",
		"/*":                      "unmatched_or_static",
		strings.Repeat("/a", 70):  "unmatched_or_static",
		"/api/products/:id":       "/api/products/:id",
		"  /api/auth/login  ":     "/api/auth/login",
	}
	for in, want := range cases {
		if got := NormalizeRouteLabel(in); got != want {
			t.Errorf("NormalizeRouteLabel(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestRegistry_RenderPrometheusAndOverflowCap(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	reg := NewRegistry()
	reg.IncInFlight()
	reg.ObserveHTTP("GET", "/api/products", 200, 42*time.Millisecond)
	reg.ObserveHTTP("POST", "/api/login", 401, 12*time.Millisecond)
	reg.ObserveHTTP("GET", "/*", 404, 3*time.Millisecond)
	reg.DecInFlight()

	// Exceed maxTrackedRouteKeys to prove cardinality cap collapses excess to "overflow"
	for i := 0; i < maxTrackedRouteKeys+25; i++ {
		reg.ObserveHTTP("GET", fmt.Sprintf("/api/r/%d", i), 200, time.Millisecond)
	}

	out := reg.RenderPrometheus(context.Background(), db, func(context.Context) int { return 1 }, 7)
	requiredSnippets := []string{
		"# TYPE catavor_http_requests_total counter",
		`catavor_http_requests_total{method="GET",route="/api/products",status_class="2xx",status="200"} 1`,
		`catavor_http_requests_total{method="POST",route="/api/login",status_class="4xx",status="401"} 1`,
		`catavor_http_requests_total{method="GET",route="unmatched_or_static",status_class="4xx",status="404"} 1`,
		`route="overflow"`,
		"catavor_http_request_duration_seconds_bucket{",
		"catavor_http_in_flight_requests 0",
		"catavor_db_pool_open_connections ",
		"catavor_redis_status 1",
		"catavor_audit_write_failures_total 7",
		"catavor_process_uptime_seconds ",
		"catavor_go_goroutines ",
	}
	for _, want := range requiredSnippets {
		if !strings.Contains(out, want) {
			t.Errorf("prometheus output missing expected snippet %q", want)
		}
	}
}
