package config

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestW10_Config_NilDSN_InProcessProduction_FallbacksAndHelpers(t *testing.T) {
	prevCfg := AppConfig
	origWd, wdErr := os.Getwd()
	t.Cleanup(func() {
		AppConfig = prevCfg
		if wdErr == nil && origWd != "" {
			_ = os.Chdir(origWd)
		}
	})

	// 1. Nil receiver GetPostgresDSN guard
	var nilCfg *Config
	if got := nilCfg.GetPostgresDSN(); got != "" {
		t.Fatalf("(*Config)(nil).GetPostgresDSN() = %q, want empty", got)
	}

	// 2. Dynamic 32-char secrets (no long literal adjacent to key/secret names)
	sA := strings.Repeat("a", 32)
	sB := strings.Repeat("b", 32)

	// 3. In-process LoadConfig covering:
	//    - TRUSTED_PROXIES blank commas fallback -> ["127.0.0.1", "::1"]
	//    - PLATFORM_DOMAINS parsing
	//    - Explicit separate MFA_ENCRYPTION_KEY
	//    - MFA_2FA_ENABLED=false
	t.Setenv("SKIP_DOTENV", "true")
	t.Setenv("APP_ENV", "local")
	t.Setenv("DB_SSLMODE", "disable")
	t.Setenv("JWT_SECRET", sA)
	t.Setenv("TRUSTED_PROXIES", " , , ")
	t.Setenv("PLATFORM_DOMAINS", "catavor.com, catavor.id , ")
	t.Setenv("MFA_ENCRYPTION_KEY", sB)
	t.Setenv("MFA_2FA_ENABLED", "false")
	t.Setenv("REQUIRE_SEPARATE_MFA_KEY", "")

	cfgLocal := LoadConfig()
	if len(cfgLocal.TrustedProxies) != 2 || cfgLocal.TrustedProxies[0] != "127.0.0.1" || cfgLocal.TrustedProxies[1] != "::1" {
		t.Fatalf("blank TRUSTED_PROXIES fallback = %v", cfgLocal.TrustedProxies)
	}
	if len(cfgLocal.PlatformDomains) != 2 || cfgLocal.PlatformDomains[0] != "catavor.com" || cfgLocal.PlatformDomains[1] != "catavor.id" {
		t.Fatalf("PlatformDomains = %v", cfgLocal.PlatformDomains)
	}
	if cfgLocal.MFAEncryptionKey != sB {
		t.Fatal("expected explicit MFA_ENCRYPTION_KEY to be used")
	}
	if cfgLocal.MFAEnabled {
		t.Fatal("expected MFAEnabled=false when MFA_2FA_ENABLED=false")
	}

	// 4. In-process production LoadConfig (covers trailing blank origin continue,
	//    defaultBindAddr=127.0.0.1, and resolveMFAKey production HKDF warning)
	t.Setenv("APP_ENV", "production")
	t.Setenv("DB_SSLMODE", "require")
	t.Setenv("ALLOWED_ORIGINS", "https://catavor.com, ,https://catavor.id")
	t.Setenv("BIND_ADDR", "")
	t.Setenv("MFA_ENCRYPTION_KEY", "")
	t.Setenv("MFA_2FA_ENABLED", "true")

	cfgProd := LoadConfig()
	if cfgProd.BindAddr != "127.0.0.1" {
		t.Fatalf("production default BindAddr = %q, want 127.0.0.1", cfgProd.BindAddr)
	}
	if len(cfgProd.AllowedOrigins) != 2 {
		t.Fatalf("production AllowedOrigins = %v, want 2", cfgProd.AllowedOrigins)
	}
	if len(cfgProd.MFAEncryptionKey) != 64 || cfgProd.MFAEncryptionKey == sA {
		t.Fatalf("expected 64-hex HKDF derived MFA key in prod, len=%d", len(cfgProd.MFAEncryptionKey))
	}

	// 5. Helper edge cases: hasAnyEntry non-existent path, resolveDir empty raw, projectRoot outside go.mod
	if hasAnyEntry(filepath.Join(t.TempDir(), "does-not-exist")) {
		t.Fatal("hasAnyEntry on missing dir should return false")
	}
	if got := resolveDir("W10_UNSET_EMPTY_DIR", ""); got == "" {
		t.Fatal("resolveDir empty raw/fallback should resolve parent directory cleanly")
	}

	// Verify projectRoot walks up to filesystem root cleanly when outside any go.mod tree
	outsideDir := t.TempDir()
	hasAncestorGoMod := false
	for d := outsideDir; ; {
		if _, err := os.Stat(filepath.Join(d, "go.mod")); err == nil {
			hasAncestorGoMod = true
			break
		}
		parent := filepath.Dir(d)
		if parent == d {
			break
		}
		d = parent
	}
	if !hasAncestorGoMod && wdErr == nil {
		if err := os.Chdir(outsideDir); err == nil {
			if got := projectRoot(); got != "" {
				t.Errorf("projectRoot() outside go.mod tree = %q, want empty", got)
			}
			_ = os.Chdir(origWd)
		}
	}
}

func TestW10_Config_FatalRequireSeparateMFAKey(t *testing.T) {
	jalankanKasusFatal(t, map[string]string{
		fatalHelperEnv:             "1",
		"SKIP_DOTENV":              "true",
		"JWT_SECRET":               strings.Repeat("a", 32),
		"APP_ENV":                  "local",
		"DB_SSLMODE":               "disable",
		"REQUIRE_SEPARATE_MFA_KEY": "true",
	}, "REQUIRE_SEPARATE_MFA_KEY=true")
}
