package handlers

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gofiber/fiber/v2"
)

func TestCatalogExportAuditRetainsRequestValues(t *testing.T) {
	app := fiber.New(fiber.Config{ProxyHeader: "X-Real-IP"})
	app.Get("/export", func(c *fiber.Ctx) error {
		format, ip, agent := snapshotCatalogExportRequest(c, c.Query("format"))
		// Reuse the same Fiber buffers before the audit consumes the values.
		c.Context().QueryArgs().Set("format", "text")
		c.Request().Header.Set("X-Real-IP", "192.0.2.2")
		c.Request().Header.SetUserAgent("client-b")
		if format != "json" || ip != "192.0.2.1" || agent != "client-a" {
			return c.SendStatus(http.StatusInternalServerError)
		}
		return c.SendStatus(http.StatusNoContent)
	})
	req := httptest.NewRequest(http.MethodGet, "/export?format=json", nil)
	req.Header.Set("X-Real-IP", "192.0.2.1")
	req.Header.Set("User-Agent", "client-a")
	resp, err := app.Test(req, 5000)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusNoContent {
		t.Fatalf("audit used overwritten request values (status %d)", resp.StatusCode)
	}
}
