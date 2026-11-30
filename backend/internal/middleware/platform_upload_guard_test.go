package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"catavor-backend/internal/models"

	"github.com/gofiber/fiber/v2"
)

func TestStoreOwnerAndOperationalRequired_PlatformUploadWithoutStore(t *testing.T) {
	newApp := func(user *models.User) *fiber.App {
		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		app.Use(func(c *fiber.Ctx) error {
			if user != nil {
				c.Locals("user", user)
			}
			return c.Next()
		})
		app.Use(StoreOwnerRequired())
		app.Use(OperationalStoreRequired())
		app.Post("/api/storage/upload", func(c *fiber.Ctx) error {
			return c.Status(http.StatusOK).JSON(fiber.Map{"success": true})
		})
		app.Post("/api/products", func(c *fiber.Ctx) error {
			return c.Status(http.StatusOK).JSON(fiber.Map{"success": true})
		})
		return app
	}

	staffNoStore := &models.User{
		Name:         "Platform Admin",
		Email:        "admin@catavor.com",
		PlatformRole: "superadmin",
	}
	staffNoStore.ID = 10

	staffApp := newApp(staffNoStore)

	for _, allowedURL := range []string{
		"/api/storage/upload?category=platform_branding&variant=primary",
		"/api/storage/upload?category=rekber",
		"/api/storage/upload?category=platform_qris",
		"/api/storage/upload?category=articles",
		"/api/storage/upload?category=support",
	} {
		resp, err := staffApp.Test(httptest.NewRequest(http.MethodPost, allowedURL, nil), 5000)
		if err != nil {
			t.Fatalf("POST %s err=%v", allowedURL, err)
		}
		_ = resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("POST %s status=%d, want 200", allowedURL, resp.StatusCode)
		}
	}

	// Tenant-scoped mutations by staff without a store MUST remain blocked (Anti-IDOR / OWASP).
	for _, blockedURL := range []string{
		"/api/storage/upload?category=products",
		"/api/storage/upload?category=branding",
		"/api/storage/upload",
		"/api/products",
	} {
		resp, err := staffApp.Test(httptest.NewRequest(http.MethodPost, blockedURL, nil), 5000)
		if err != nil {
			t.Fatalf("POST %s err=%v", blockedURL, err)
		}
		_ = resp.Body.Close()
		if resp.StatusCode != http.StatusForbidden {
			t.Fatalf("POST %s status=%d, want 403", blockedURL, resp.StatusCode)
		}
	}

	// Non-staff user without a store must NEVER bypass StoreOwnerRequired even with ?category=platform_branding.
	merchantNoStore := &models.User{
		Name:         "Merchant Tanpa Toko",
		Email:        "user@example.com",
		PlatformRole: "",
	}
	merchantNoStore.ID = 11
	merchantApp := newApp(merchantNoStore)
	resp, err := merchantApp.Test(httptest.NewRequest(http.MethodPost, "/api/storage/upload?category=platform_branding", nil), 5000)
	if err != nil {
		t.Fatalf("merchant platform_branding err=%v", err)
	}
	_ = resp.Body.Close()
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("merchant platform_branding status=%d, want 403", resp.StatusCode)
	}
}
