package handlers

import (
	"context"
	"os"
	"strings"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func isProductionReadinessEnv() bool {
	env := ""
	if config.AppConfig != nil && strings.TrimSpace(config.AppConfig.AppEnv) != "" {
		env = config.AppConfig.AppEnv
	} else {
		env = os.Getenv("APP_ENV")
	}
	switch strings.ToLower(strings.TrimSpace(env)) {
	case "production", "prod", "staging":
		return true
	default:
		return false
	}
}

// startedAt dipakai untuk melaporkan uptime pada liveness probe.
var startedAt = time.Now()

func timeoutContext(d time.Duration) (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.Background(), d)
}

// Health probe untuk load balancer / orchestrator.
//
// /healthz = liveness: proses hidup. Sengaja TIDAK menyentuh DB — kalau DB mati
// sesaat, container tidak boleh di-restart (itu hanya memperparah).
// /readyz  = readiness: siap menerima trafik, yaitu DB benar-benar bisa di-query.
// Kalau DB down, LB harus berhenti mengirim trafik ke instance ini.
//
// Sengaja tanpa auth (probe tidak bisa login) dan tanpa detail internal
// (jangan bocorkan versi/DSN ke publik).

// HealthHandler mengenkapsulasi dependensi DB untuk health probe.
// db diinjeksikan via constructor → testable tanpa global state.
type HealthHandler struct {
	db *gorm.DB
}

// NewHealthHandler membuat HealthHandler dengan DB yang diinjeksikan.
func NewHealthHandler(db *gorm.DB) *HealthHandler {
	return &HealthHandler{db: db}
}

// LivenessHandler mengembalikan 200 selama proses berjalan.
// Tidak bergantung pada DB — tetap package-level function.
func LivenessHandler(c *fiber.Ctx) error {
	return c.JSON(fiber.Map{
		"status": "ok",
		"uptime": time.Since(startedAt).Round(time.Second).String(),
	})
}

// Readiness memverifikasi dependensi kritis (database).
// Method pada HealthHandler — menggunakan db yang diinjeksikan.
func (h *HealthHandler) Readiness(c *fiber.Ctx) error {
	ctx, cancel := timeoutContext(2 * time.Second)
	defer cancel()

	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"status": "not_ready",
			"reason": "database not initialized",
		})
	}

	sqlDB, err := h.db.DB()
	if err != nil || sqlDB == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"status": "not_ready",
			"reason": "database handle unavailable",
		})
	}

	if err := sqlDB.PingContext(ctx); err != nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"status": "not_ready",
			"reason": "database unreachable",
		})
	}

	redisStatus := "disabled"
	if database.RedisClient != nil {
		if err := database.RedisClient.Ping(ctx).Err(); err != nil {
			redisStatus = "degraded"
		} else {
			redisStatus = "ok"
		}
	}

	if isProductionReadinessEnv() && redisStatus != "ok" {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"status": "not_ready",
			"db":     "ok",
			"redis":  redisStatus,
			"reason": "redis unavailable",
		})
	}

	return c.JSON(fiber.Map{
		"status": "ready",
		"db":     "ok",
		"redis":  redisStatus,
	})
}

// ConfigHandler mengembalikan info non-sensitif untuk verifikasi deploy.
// Hanya aktif bila diizinkan eksplisit (lihat route), karena menyebut
// environment bisa membantu penyerang memetakan target.
func ConfigHandler(cfg *config.Config) fiber.Handler {
	return func(c *fiber.Ctx) error {
		return c.JSON(fiber.Map{
			"environment":   cfg.AppEnv,
			"tls_enabled":   cfg.TLSCertFile != "" && cfg.TLSKeyFile != "",
			"body_limit_mb": 12,
		})
	}
}
