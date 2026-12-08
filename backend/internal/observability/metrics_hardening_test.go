package observability

import (
	"context"
	"strings"
	"testing"
	"time"
)

func TestDefaultRegistryAndRequestIDAndStatusClasses(t *testing.T) {
	reg := DefaultRegistry()
	if reg == nil {
		t.Fatalf("DefaultRegistry() returned nil")
	}
	if DefaultRegistry() != reg {
		t.Fatalf("DefaultRegistry() must return singleton instance")
	}

	// Nil and blank context handling
	if got := RequestIDFromContext(nil); got != "" {
		t.Fatalf("RequestIDFromContext(nil) = %q, want empty", got)
	}
	ctxFromNil := WithRequestID(nil, "  req-abc-123  ")
	if got := RequestIDFromContext(ctxFromNil); got != "req-abc-123" {
		t.Fatalf("WithRequestID(nil) = %q, want req-abc-123", got)
	}
	ctxBlank := WithRequestID(context.Background(), "   ")
	if got := RequestIDFromContext(ctxBlank); got != "" {
		t.Fatalf("WithRequestID(blank) = %q, want empty", got)
	}

	// Route label normalization bounds
	for _, bad := range []string{"", "*", "/*", "+", "/+", strings.Repeat("/a", 70)} {
		if got := NormalizeRouteLabel(bad); got != "unmatched_or_static" {
			t.Fatalf("NormalizeRouteLabel(%q) = %q, want unmatched_or_static", bad, got)
		}
	}

	// All status classes including 1xx, 3xx, and out-of-range
	cases := map[int]string{
		101: "1xx",
		200: "2xx",
		302: "3xx",
		404: "4xx",
		503: "5xx",
		999: "other",
	}
	for code, want := range cases {
		if got := statusClassFor(code); got != want {
			t.Fatalf("statusClassFor(%d) = %q, want %q", code, got, want)
		}
	}

	// Nil-safe registry methods and negative/zero inputs
	var nilReg *Registry
	nilReg.IncInFlight()
	nilReg.DecInFlight()
	nilReg.ObserveHTTP("GET", "/test", 200, time.Millisecond)

	iso := NewRegistry()
	iso.ObserveHTTP("", "/api/health", 0, -5*time.Millisecond)
	out := iso.RenderPrometheus(context.Background(), nil, nil, 0)
	if !strings.Contains(out, `method="UNKNOWN"`) || !strings.Contains(out, `status="200"`) {
		t.Fatalf("unexpected Prometheus output for normalized empty method/status:\n%s", out)
	}
}
