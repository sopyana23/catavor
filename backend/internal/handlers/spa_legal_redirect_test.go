package handlers

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"catavor-backend/internal/config"
	"github.com/gofiber/fiber/v2"
)

func TestServeSPA_LegalAliasesRedirectPermanentToCanonical(t *testing.T) {
	cfg := &config.Config{AppURL: "https://catavor.com"}
	spa := NewSPAHandler(cfg, nil)

	app := fiber.New()
	app.Get("/*", spa.ServeSPA)

	cases := []struct {
		path     string
		expected string
	}{
		{"/syarat-ketentuan", "/terms"},
		{"/policies", "/terms"},
		{"/legal", "/terms"},
		{"/kebijakan", "/terms"},
		{"/kebijakan-privasi", "/privacy"},
		{"/ketentuan-penggunaan", "/acceptable-use"},
		{"/acceptable_use", "/acceptable-use"},
		{"/prohibited", "/barang-terlarang"},
		{"/subscription", "/ketentuan-langganan"},
		{"/transactions", "/pedoman-transaksi"},
		{"/moderation", "/standar-moderasi"},
		{"/syarat-ketentuan?view=tablet", "/terms?view=tablet"},
		{"/legal/", "/terms"},
	}

	for _, tc := range cases {
		req := httptest.NewRequest(http.MethodGet, tc.path, nil)
		resp, err := app.Test(req, -1)
		if err != nil {
			t.Fatalf("app.Test(%q, 10000) failed: %v", tc.path, err)
		}
		if resp.StatusCode != fiber.StatusMovedPermanently {
			t.Fatalf("GET %q status = %d, want 301", tc.path, resp.StatusCode)
		}
		loc := resp.Header.Get("Location")
		if loc != tc.expected {
			t.Fatalf("GET %q Location = %q, want %q", tc.path, loc, tc.expected)
		}
	}
}
