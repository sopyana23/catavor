package middleware

import (
	"path/filepath"
	"strings"

	"github.com/gofiber/fiber/v2"
)

// IsActiveStorageDocument mendeteksi berkas dokumen/markup aktif yang berisiko eksekusi skrip inline
// (SVG, PDF, HTML, XHTML, XML) jika disajikan secara inline dari origin aplikasi.
func IsActiveStorageDocument(pathOrKey, contentType string) (bool, string) {
	ext := strings.ToLower(filepath.Ext(strings.TrimSpace(pathOrKey)))
	ct := strings.ToLower(strings.TrimSpace(strings.Split(contentType, ";")[0]))

	switch {
	case ext == ".svg" || ext == ".svgz" || ct == "image/svg+xml":
		return true, "image/svg+xml"
	case ext == ".pdf" || ct == "application/pdf":
		return true, "application/pdf"
	case ext == ".html" || ext == ".htm" || ct == "text/html":
		return true, "text/html; charset=utf-8"
	case ext == ".xhtml" || ct == "application/xhtml+xml":
		return true, "application/xhtml+xml"
	case ext == ".xml" || ct == "application/xml" || ct == "text/xml":
		return true, "application/xml"
	default:
		return false, contentType
	}
}

// ApplyActiveStorageHeaders memaksa berkas dokumen aktif diunduh sebagai attachment dan terisolasi CSP sandbox.
func ApplyActiveStorageHeaders(c *fiber.Ctx, pathOrKey, forcedContentType string) {
	if c == nil {
		return
	}
	safeBase := filepath.Base(strings.TrimSpace(pathOrKey))
	safeBase = strings.NewReplacer(`"`, `_`, "\r", "", "\n", "").Replace(safeBase)
	if safeBase == "" || safeBase == "." || safeBase == "/" {
		safeBase = "download"
	}
	if forcedContentType != "" {
		c.Set("Content-Type", forcedContentType)
	}
	c.Set("Content-Disposition", `attachment; filename="`+safeBase+`"`)
	c.Set("Content-Security-Policy", "sandbox; default-src 'none'")
	c.Set("X-Content-Type-Options", "nosniff")
}

// StorageSecurityHeaders melindungi endpoint statis lokal `/storage` agar berkas SVG/PDF/HTML/XML
// tidak pernah dieksekusi inline pada origin aplikasi (paritas dengan proxy cloud storage).
func StorageSecurityHeaders() fiber.Handler {
	return func(c *fiber.Ctx) error {
		c.Set("X-Content-Type-Options", "nosniff")
		if isActive, forcedCT := IsActiveStorageDocument(c.Path(), ""); isActive {
			ApplyActiveStorageHeaders(c, c.Path(), forcedCT)
		}
		return c.Next()
	}
}
