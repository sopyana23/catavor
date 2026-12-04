package observability

import (
	"context"
	"fmt"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"gorm.io/gorm"
)

type ctxKeyRequestID struct{}

// WithRequestID attaches an X-Request-ID string onto a request context so
// downstream services, DB calls, and audit logs can correlate events.
func WithRequestID(ctx context.Context, reqID string) context.Context {
	if ctx == nil {
		ctx = context.Background()
	}
	clean := strings.TrimSpace(reqID)
	if clean == "" {
		return ctx
	}
	return context.WithValue(ctx, ctxKeyRequestID{}, strings.Clone(clean))
}

// RequestIDFromContext returns the X-Request-ID propagated into ctx, or "".
func RequestIDFromContext(ctx context.Context) string {
	if ctx == nil {
		return ""
	}
	if v, ok := ctx.Value(ctxKeyRequestID{}).(string); ok {
		return v
	}
	return ""
}

const (
	// PrometheusContentType is the standard OpenMetrics/Prometheus text 0.0.4 media type.
	PrometheusContentType = "text/plain; version=0.0.4; charset=utf-8"

	maxTrackedRouteKeys = 512
)

var defaultDurationBuckets = []float64{
	0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0, 10.0,
}

type reqCounterKey struct {
	Method      string
	Route       string
	StatusClass string
	Status      string
}

type histKey struct {
	Method string
	Route  string
}

type histogramData struct {
	buckets []uint64
	count   uint64
	sum     float64
}

// Registry stores low-cardinality HTTP RED metrics and exposes Prometheus text format
// without external collector dependencies.
type Registry struct {
	startedAt time.Time
	inFlight  atomic.Int64

	mu       sync.RWMutex
	counters map[reqCounterKey]uint64
	hists    map[histKey]*histogramData
	routes   map[string]struct{}
}

var defaultRegistry = NewRegistry()

// DefaultRegistry returns the process-wide metrics registry.
func DefaultRegistry() *Registry {
	return defaultRegistry
}

// NewRegistry creates an isolated metrics registry (useful for unit tests).
func NewRegistry() *Registry {
	return &Registry{
		startedAt: time.Now().UTC(),
		counters:  make(map[reqCounterKey]uint64),
		hists:     make(map[histKey]*histogramData),
		routes:    make(map[string]struct{}),
	}
}

func (r *Registry) IncInFlight() {
	if r != nil {
		r.inFlight.Add(1)
	}
}

func (r *Registry) DecInFlight() {
	if r != nil {
		r.inFlight.Add(-1)
	}
}

// NormalizeRouteLabel prevents high-cardinality label explosion from scanner URLs
// or wildcard SPA fallback paths.
func NormalizeRouteLabel(routePattern string) string {
	clean := strings.TrimSpace(routePattern)
	if clean == "" || clean == "*" || clean == "/*" || clean == "+" || clean == "/+" {
		return "unmatched_or_static"
	}
	if len(clean) > 120 {
		return "unmatched_or_static"
	}
	return strings.Clone(clean)
}

func statusClassFor(status int) string {
	switch {
	case status >= 100 && status < 200:
		return "1xx"
	case status >= 200 && status < 300:
		return "2xx"
	case status >= 300 && status < 400:
		return "3xx"
	case status >= 400 && status < 500:
		return "4xx"
	case status >= 500 && status < 600:
		return "5xx"
	default:
		return "other"
	}
}

// ObserveHTTP records a completed HTTP request count and duration histogram sample.
func (r *Registry) ObserveHTTP(method, routePattern string, status int, duration time.Duration) {
	if r == nil {
		return
	}
	// Clone method so zero-copy Fiber/fasthttp request buffer reuse can never mutate Go map keys.
	m := strings.Clone(strings.ToUpper(strings.TrimSpace(method)))
	if m == "" {
		m = "UNKNOWN"
	}
	route := NormalizeRouteLabel(routePattern)
	if status <= 0 {
		status = 200
	}
	sec := duration.Seconds()
	if sec < 0 {
		sec = 0
	}

	r.mu.Lock()
	defer r.mu.Unlock()

	if _, exists := r.routes[route]; !exists {
		if len(r.routes) >= maxTrackedRouteKeys {
			route = "overflow"
		} else {
			r.routes[route] = struct{}{}
		}
	}

	ck := reqCounterKey{
		Method:      m,
		Route:       route,
		StatusClass: statusClassFor(status),
		Status:      strconv.Itoa(status),
	}
	r.counters[ck]++

	hk := histKey{Method: m, Route: route}
	h, ok := r.hists[hk]
	if !ok {
		h = &histogramData{buckets: make([]uint64, len(defaultDurationBuckets))}
		r.hists[hk] = h
	}
	for i, bound := range defaultDurationBuckets {
		if sec <= bound {
			h.buckets[i]++
		}
	}
	h.count++
	h.sum += sec
}

func escapePromLabel(v string) string {
	v = strings.ReplaceAll(v, `\`, `\\`)
	v = strings.ReplaceAll(v, "\n", `\n`)
	v = strings.ReplaceAll(v, `"`, `\"`)
	return v
}

// RenderPrometheus formats all HTTP, DB pool, Redis, Audit, and Go runtime metrics
// into Prometheus text exposition format 0.0.4.
func (r *Registry) RenderPrometheus(
	ctx context.Context,
	db *gorm.DB,
	redisStatusFn func(context.Context) int,
	auditWriteFailures uint64,
) string {
	var b strings.Builder
	b.Grow(4096)

	// 1. Process & Go runtime metrics
	uptime := time.Since(r.startedAt).Seconds()
	if uptime < 0 {
		uptime = 0
	}
	var memStats runtime.MemStats
	runtime.ReadMemStats(&memStats)

	b.WriteString("# HELP catavor_process_uptime_seconds Process uptime in seconds.\n")
	b.WriteString("# TYPE catavor_process_uptime_seconds gauge\n")
	fmt.Fprintf(&b, "catavor_process_uptime_seconds %.3f\n", uptime)

	b.WriteString("# HELP catavor_go_goroutines Number of active goroutines.\n")
	b.WriteString("# TYPE catavor_go_goroutines gauge\n")
	fmt.Fprintf(&b, "catavor_go_goroutines %d\n", runtime.NumGoroutine())

	b.WriteString("# HELP catavor_go_memstats_alloc_bytes Number of bytes allocated and still in use.\n")
	b.WriteString("# TYPE catavor_go_memstats_alloc_bytes gauge\n")
	fmt.Fprintf(&b, "catavor_go_memstats_alloc_bytes %d\n", memStats.Alloc)

	// 2. Audit integrity health metric
	b.WriteString("# HELP catavor_audit_write_failures_total Total failed audit log persistence attempts since process start.\n")
	b.WriteString("# TYPE catavor_audit_write_failures_total counter\n")
	fmt.Fprintf(&b, "catavor_audit_write_failures_total %d\n", auditWriteFailures)

	// 3. Redis connectivity status (-1=disabled, 0=degraded, 1=ok)
	redisStatus := -1
	if redisStatusFn != nil {
		redisStatus = redisStatusFn(ctx)
	}
	b.WriteString("# HELP catavor_redis_status Redis connectivity state (-1=disabled, 0=degraded, 1=ok).\n")
	b.WriteString("# TYPE catavor_redis_status gauge\n")
	fmt.Fprintf(&b, "catavor_redis_status %d\n", redisStatus)

	// 4. Database connection pool metrics
	if db != nil {
		if sqlDB, err := db.DB(); err == nil && sqlDB != nil {
			st := sqlDB.Stats()
			b.WriteString("# HELP catavor_db_pool_max_open_connections Maximum open database connections configured.\n")
			b.WriteString("# TYPE catavor_db_pool_max_open_connections gauge\n")
			fmt.Fprintf(&b, "catavor_db_pool_max_open_connections %d\n", st.MaxOpenConnections)

			b.WriteString("# HELP catavor_db_pool_open_connections Number of established database connections both in use and idle.\n")
			b.WriteString("# TYPE catavor_db_pool_open_connections gauge\n")
			fmt.Fprintf(&b, "catavor_db_pool_open_connections %d\n", st.OpenConnections)

			b.WriteString("# HELP catavor_db_pool_in_use_connections Number of database connections currently in use.\n")
			b.WriteString("# TYPE catavor_db_pool_in_use_connections gauge\n")
			fmt.Fprintf(&b, "catavor_db_pool_in_use_connections %d\n", st.InUse)

			b.WriteString("# HELP catavor_db_pool_idle_connections Number of idle database connections.\n")
			b.WriteString("# TYPE catavor_db_pool_idle_connections gauge\n")
			fmt.Fprintf(&b, "catavor_db_pool_idle_connections %d\n", st.Idle)

			b.WriteString("# HELP catavor_db_pool_wait_count_total Total number of database connections waited for.\n")
			b.WriteString("# TYPE catavor_db_pool_wait_count_total counter\n")
			fmt.Fprintf(&b, "catavor_db_pool_wait_count_total %d\n", st.WaitCount)

			b.WriteString("# HELP catavor_db_pool_wait_duration_seconds_total Total time blocked waiting for a new database connection.\n")
			b.WriteString("# TYPE catavor_db_pool_wait_duration_seconds_total counter\n")
			fmt.Fprintf(&b, "catavor_db_pool_wait_duration_seconds_total %.6f\n", st.WaitDuration.Seconds())
		}
	}

	// 5. HTTP RED metrics
	b.WriteString("# HELP catavor_http_in_flight_requests Current number of HTTP requests being served.\n")
	b.WriteString("# TYPE catavor_http_in_flight_requests gauge\n")
	fmt.Fprintf(&b, "catavor_http_in_flight_requests %d\n", r.inFlight.Load())

	func() {
		r.mu.RLock()
		defer r.mu.RUnlock()

		counterKeys := make([]reqCounterKey, 0, len(r.counters))
		for k := range r.counters {
			counterKeys = append(counterKeys, k)
		}
		sort.Slice(counterKeys, func(i, j int) bool {
			if counterKeys[i].Route != counterKeys[j].Route {
				return counterKeys[i].Route < counterKeys[j].Route
			}
			if counterKeys[i].Method != counterKeys[j].Method {
				return counterKeys[i].Method < counterKeys[j].Method
			}
			return counterKeys[i].Status < counterKeys[j].Status
		})

		b.WriteString("# HELP catavor_http_requests_total Total number of HTTP requests processed.\n")
		b.WriteString("# TYPE catavor_http_requests_total counter\n")
		for _, k := range counterKeys {
			count, ok := r.counters[k]
			if !ok {
				continue
			}
			fmt.Fprintf(&b, "catavor_http_requests_total{method=%q,route=%q,status_class=%q,status=%q} %d\n",
				escapePromLabel(k.Method),
				escapePromLabel(k.Route),
				escapePromLabel(k.StatusClass),
				escapePromLabel(k.Status),
				count,
			)
		}

		histKeys := make([]histKey, 0, len(r.hists))
		for k := range r.hists {
			histKeys = append(histKeys, k)
		}
		sort.Slice(histKeys, func(i, j int) bool {
			if histKeys[i].Route != histKeys[j].Route {
				return histKeys[i].Route < histKeys[j].Route
			}
			return histKeys[i].Method < histKeys[j].Method
		})

		b.WriteString("# HELP catavor_http_request_duration_seconds HTTP request latency histogram in seconds.\n")
		b.WriteString("# TYPE catavor_http_request_duration_seconds histogram\n")
		for _, k := range histKeys {
			h := r.hists[k]
			if h == nil {
				continue
			}
			mEsc := escapePromLabel(k.Method)
			rEsc := escapePromLabel(k.Route)
			for i, bound := range defaultDurationBuckets {
				fmt.Fprintf(&b, "catavor_http_request_duration_seconds_bucket{method=%q,route=%q,le=\"%g\"} %d\n",
					mEsc, rEsc, bound, h.buckets[i],
				)
			}
			fmt.Fprintf(&b, "catavor_http_request_duration_seconds_bucket{method=%q,route=%q,le=\"+Inf\"} %d\n",
				mEsc, rEsc, h.count,
			)
			fmt.Fprintf(&b, "catavor_http_request_duration_seconds_sum{method=%q,route=%q} %.6f\n",
				mEsc, rEsc, h.sum,
			)
			fmt.Fprintf(&b, "catavor_http_request_duration_seconds_count{method=%q,route=%q} %d\n",
				mEsc, rEsc, h.count,
			)
		}
	}()

	return b.String()
}
