package handlers

import (
	"context"
	"crypto/subtle"
	"os"
	"strings"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/observability"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

// MetricsHandler exposes Prometheus text-format observability metrics for both
// local loopback scrapers (/internal/metrics) and MFA-verified platform admins (/api/admin/metrics).
type MetricsHandler struct {
	db          *gorm.DB
	cfg         *config.Config
	registry    *observability.Registry
	bearerToken string
}

// NewMetricsHandler constructs a MetricsHandler bound to db and the metrics registry.
func NewMetricsHandler(db *gorm.DB, cfg *config.Config, registry *observability.Registry) *MetricsHandler {
	if registry == nil {
		registry = observability.DefaultRegistry()
	}
	return &MetricsHandler{
		db:          db,
		cfg:         cfg,
		registry:    registry,
		bearerToken: strings.TrimSpace(os.Getenv("METRICS_BEARER_TOKEN")),
	}
}

func (h *MetricsHandler) isDirectLoopback(c *fiber.Ctx) bool {
	if c == nil || c.Context() == nil {
		return false
	}
	if hasForwardedClientHeaders(c) {
		return false
	}
	peerIP := c.Context().RemoteIP()
	return peerIP != nil && peerIP.IsLoopback()
}

func (h *MetricsHandler) verifyOptionalBearer(c *fiber.Ctx) bool {
	if h.bearerToken == "" {
		return true
	}
	auth := strings.TrimSpace(c.Get("Authorization"))
	const prefix = "Bearer "
	if len(auth) <= len(prefix) || !strings.EqualFold(auth[:len(prefix)], prefix) {
		return false
	}
	provided := strings.TrimSpace(auth[len(prefix):])
	return subtle.ConstantTimeCompare([]byte(provided), []byte(h.bearerToken)) == 1
}

func (h *MetricsHandler) render(c *fiber.Ctx) error {
	ctx, cancel := context.WithTimeout(c.UserContext(), 2*time.Second)
	defer cancel()

	redisStatusFn := func(pingCtx context.Context) int {
		if database.RedisClient == nil {
			return -1
		}
		if err := database.RedisClient.Ping(pingCtx).Err(); err != nil {
			return 0
		}
		return 1
	}

	payload := h.registry.RenderPrometheus(ctx, h.db, redisStatusFn, services.GetAuditWriteFailures())
	c.Set("Content-Type", observability.PrometheusContentType)
	c.Set("Cache-Control", "no-store")
	return c.Status(fiber.StatusOK).SendString(payload)
}

// InternalMetrics serves Prometheus metrics strictly to direct loopback callers
// (127.0.0.1 / ::1 with zero reverse-proxy headers) and optional METRICS_BEARER_TOKEN.
func (h *MetricsHandler) InternalMetrics(c *fiber.Ctx) error {
	if !h.isDirectLoopback(c) {
		return c.Status(fiber.StatusForbidden).SendString("forbidden")
	}
	if !h.verifyOptionalBearer(c) {
		return c.Status(fiber.StatusUnauthorized).SendString("unauthorized")
	}
	return h.render(c)
}

// AdminMetrics serves Prometheus metrics behind adminApi (AuthRequired + RequireAdmin + MFA + RBAC).
func (h *MetricsHandler) AdminMetrics(c *fiber.Ctx) error {
	return h.render(c)
}
