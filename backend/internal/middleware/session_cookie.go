package middleware

import (
	"strings"
	"time"

	"catavor-backend/internal/config"

	"github.com/gofiber/fiber/v2"
)

// SessionCookieMaxAge mengikuti masa hidup token yang diterbitkan (nil-safe).
func SessionCookieMaxAge(cfg *config.Config) time.Duration {
	hours := 12
	if cfg != nil && cfg.JWTExpirationHours > 0 && cfg.JWTExpirationHours <= 24 {
		hours = cfg.JWTExpirationHours
	}
	return time.Duration(hours) * time.Hour
}

// IsSecureEnv: cookie Secure hanya saat HTTPS, supaya dev di http://localhost
// tetap bisa login (browser menolak cookie Secure pada http).
func IsSecureEnv(cfg *config.Config) bool {
	if cfg == nil {
		return false
	}
	switch strings.ToLower(strings.TrimSpace(cfg.AppEnv)) {
	case "production", "prod", "staging":
		return true
	default:
		return false
	}
}

func isSecureCookieContext(c *fiber.Ctx, cfg *config.Config) bool {
	if IsSecureEnv(cfg) {
		return true
	}
	if c == nil {
		return false
	}
	if c.Secure() {
		return true
	}
	return strings.EqualFold(strings.TrimSpace(c.Get("X-Forwarded-Proto")), "https")
}

// SetSessionCookie menulis JWT ke cookie HttpOnly dengan SameSite=Strict (M1 / POLISH-R3-05).
func SetSessionCookie(c *fiber.Ctx, cfg *config.Config, token string) {
	if c == nil || token == "" {
		return
	}
	maxAge := SessionCookieMaxAge(cfg)
	c.Cookie(&fiber.Cookie{
		Name:     SessionCookieName,
		Value:    token,
		Path:     "/",
		MaxAge:   int(maxAge.Seconds()),
		Expires:  time.Now().UTC().Add(maxAge),
		HTTPOnly: true,
		Secure:   isSecureCookieContext(c, cfg),
		SameSite: fiber.CookieSameSiteStrictMode,
	})
}

// ClearSessionCookie menghapus cookie saat logout / sesi dicabut.
func ClearSessionCookie(c *fiber.Ctx, cfg *config.Config) {
	if c == nil {
		return
	}
	c.Cookie(&fiber.Cookie{
		Name:     SessionCookieName,
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		Expires:  time.Now().UTC().Add(-time.Hour),
		HTTPOnly: true,
		Secure:   isSecureCookieContext(c, cfg),
		SameSite: fiber.CookieSameSiteStrictMode,
	})
}
