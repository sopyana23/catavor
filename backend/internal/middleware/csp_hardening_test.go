package middleware

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"

	"github.com/gofiber/fiber/v2"
)

func TestBuildScriptHashesAndFallbackManifestAndMtimeSync(t *testing.T) {
	tmpRoot := t.TempDir()
	deskDir := filepath.Join(tmpRoot, "desktop")
	tabDir := filepath.Join(tmpRoot, "tablet")
	if err := os.MkdirAll(deskDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(tabDir, 0o755); err != nil {
		t.Fatal(err)
	}

	// Desktop uses standard /desktop/assets/index-*.js, plus duplicate inline scripts, empty script, and external src script
	deskHTML := `<!doctype html><html><head>
<script src="/desktop/assets/index-Desk001.js"></script>
<script>console.log("init");</script>
<script>console.log("init");</script>
<script>   </script>
</head><body></body></html>`
	// Tablet uses fallback assets/index-*.js (without /tablet/ prefix)
	tabHTML := `<!doctype html><html><head>
<script type="module" src="assets/index-Tab002.js"></script>
<script>window.__tabBoot = 1;</script>
</head><body></body></html>`

	deskIdx := filepath.Join(deskDir, "index.html")
	tabIdx := filepath.Join(tabDir, "index.html")
	if err := os.WriteFile(deskIdx, []byte(deskHTML), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(tabIdx, []byte(tabHTML), 0o644); err != nil {
		t.Fatal(err)
	}

	t.Cleanup(func() {
		SetCSPDistDirs()
	})
	SetCSPDistDirs("", deskDir, tabDir, filepath.Join(tmpRoot, "missing"))

	// 1. Direct buildScriptHashes() deduplicates identical scripts and ignores src & blank scripts -> exactly 2 sha256 hashes
	hashes := buildScriptHashes()
	fields := strings.Fields(hashes)
	if len(fields) != 2 {
		t.Fatalf("expected 2 deduplicated inline hashes, got %d (%q)", len(fields), hashes)
	}
	for _, h := range fields {
		if !strings.HasPrefix(h, "'sha256-") || !strings.HasSuffix(h, "'") {
			t.Fatalf("unexpected hash token: %q", h)
		}
	}

	// 2. AppBuildManifest captures both canonical /desktop/assets/ and fallback tablet/assets/
	manifest := AppBuildManifest()
	if !strings.Contains(manifest, "desktop=index-Desk001.js") || !strings.Contains(manifest, "tablet=index-Tab002.js") {
		t.Fatalf("unexpected build manifest: %q", manifest)
	}

	// 3. Updating index.html with a new mtime + bypassing debounce triggers automatic hash resync
	updatedDesk := `<!doctype html><html><head>
<script src="/desktop/assets/index-Desk009.js"></script>
<script>console.log("init-v2");</script>
</head><body></body></html>`
	if err := os.WriteFile(deskIdx, []byte(updatedDesk), 0o644); err != nil {
		t.Fatal(err)
	}
	futureTime := time.Now().Add(10 * time.Second)
	if err := os.Chtimes(deskIdx, futureTime, futureTime); err != nil {
		t.Fatal(err)
	}
	cspHashMu.Lock()
	cspLastCheck = time.Now().Add(-5 * time.Second)
	cspHashMu.Unlock()

	hashes2 := scriptSrcHashes()
	if hashes2 == hashes {
		t.Fatalf("expected scriptSrcHashes to auto-refresh after index.html mtime change")
	}
	manifest2 := AppBuildManifest()
	if !strings.Contains(manifest2, "desktop=index-Desk009.js") {
		t.Fatalf("expected refreshed manifest with Desk009, got %q", manifest2)
	}

	// 4. Empty dist dir with no inline scripts returns empty string cleanly
	emptyDir := filepath.Join(tmpRoot, "empty")
	_ = os.MkdirAll(emptyDir, 0o755)
	_ = os.WriteFile(filepath.Join(emptyDir, "index.html"), []byte("<html><script src='/a.js'></script></html>"), 0o644)
	SetCSPDistDirs(emptyDir)
	RefreshCSPHashes()
	if got := scriptSrcHashes(); got != "" {
		t.Fatalf("expected empty hashes when no inline script present, got %q", got)
	}
}

func TestIsSecureCookieContext_AllBranches(t *testing.T) {
	if !isSecureCookieContext(nil, &config.Config{AppEnv: "production"}) {
		t.Fatalf("production env must be secure even with nil ctx")
	}
	if isSecureCookieContext(nil, &config.Config{AppEnv: "local"}) {
		t.Fatalf("local env with nil ctx must not be secure")
	}

	app := fiber.New()
	var gotPlain, gotForwardedHTTPS bool
	app.Get("/probe", func(c *fiber.Ctx) error {
		localCfg := &config.Config{AppEnv: "local"}
		if c.Query("mode") == "https" {
			gotForwardedHTTPS = isSecureCookieContext(c, localCfg)
		} else {
			gotPlain = isSecureCookieContext(c, localCfg)
		}
		return c.SendStatus(fiber.StatusOK)
	})

	req1 := httptest.NewRequest(http.MethodGet, "/probe?mode=plain", nil)
	resp1, err := app.Test(req1, -1)
	if err != nil {
		t.Fatal(err)
	}
	resp1.Body.Close()
	if gotPlain {
		t.Fatalf("plain HTTP local request should not be secure")
	}

	req2 := httptest.NewRequest(http.MethodGet, "/probe?mode=https", nil)
	req2.Header.Set("X-Forwarded-Proto", "https")
	resp2, err := app.Test(req2, -1)
	if err != nil {
		t.Fatal(err)
	}
	resp2.Body.Close()
	if !gotForwardedHTTPS {
		t.Fatalf("X-Forwarded-Proto: https request should set secure cookie context")
	}
}
