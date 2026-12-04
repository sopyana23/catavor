package middleware

import (
	"crypto/sha256"
	"encoding/base64"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/rs/zerolog/log"
)

// inlineScriptRegex menangkap isi <script> tanpa atribut src (script inline).
var inlineScriptRegex = regexp.MustCompile(`(?is)<script(?:\s[^>]*)?>(.*?)</script>`)

// srcAttrRegex mendeteksi script yang punya atribut src (script eksternal,
// tidak perlu hash karena diizinkan lewat daftar host).
var srcAttrRegex = regexp.MustCompile(`(?i)\bsrc\s*=`)

// bundleEntryScriptRegex menangkap pasangan form-factor dan berkas entry JS Vite
// (mis. "/desktop/assets/index-hLa0wvLs.js", "/tablet/assets/index-CJceSNLt-t.js").
var bundleEntryScriptRegex = regexp.MustCompile(`(?i)/(desktop|tablet|mobile)/assets/(index-[A-Za-z0-9_-]+\.js)`)

// fallbackEntryScriptRegex menangkap berkas entry JS saat base path tidak menyertakan
// prefix form-factor (mis. "/assets/index-abc123.js"); nama bundle diambil dari direktori.
var fallbackEntryScriptRegex = regexp.MustCompile(`(?i)assets/(index-[A-Za-z0-9_-]+\.js)`)

var (
	cspHashMu        sync.RWMutex
	cspScriptHash    string
	cspBuildManifest string
	cspHashBuilt     bool
	cspDistDirs      []string
	cspLastMtimes    = make(map[string]time.Time)
	cspLastCheck     time.Time
)

// SetCSPDistDirs mendaftarkan direktori index.html yang perlu dihitung hash
// script inline-nya (desktop, tablet, mobile). Dipanggil sekali saat startup
// dari main.go. Setelah didaftarkan, hash dihitung lazy saat pertama diminta.
func SetCSPDistDirs(dirs ...string) {
	cspHashMu.Lock()
	defer cspHashMu.Unlock()
	cspDistDirs = dirs
	cspHashBuilt = false
	cspScriptHash = ""
	cspBuildManifest = ""
	cspLastMtimes = make(map[string]time.Time)
}

// buildScriptHashes memindai index.html di setiap dist dir, menghitung
// SHA-256 untuk tiap script inline, lalu mengembalikan direktif CSP siap pakai
// (mis. "'sha256-abc...' 'sha256-def...' ").
//
// Keuntungan dibanding hardcode: hash selalu sinkron dengan file yang benar-benar
// disajikan, sehingga tidak jadi rapuh saat index.html diedit.
func buildScriptHashes() string {
	hashes, _, _ := buildScriptHashesWithMtimes()
	return hashes
}

func buildScriptHashesWithMtimes() (string, string, map[string]time.Time) {
	seen := map[string]bool{}
	mtimes := make(map[string]time.Time)
	bundleBuilds := make(map[string]string, 3)
	var parts []string

	for _, dir := range cspDistDirs {
		if dir == "" {
			continue
		}
		indexPath := filepath.Join(dir, "index.html")
		fi, err := os.Stat(indexPath)
		if err != nil {
			continue
		}
		mtimes[indexPath] = fi.ModTime()

		data, err := os.ReadFile(indexPath)
		if err != nil {
			continue
		}
		html := string(data)

		if m := bundleEntryScriptRegex.FindStringSubmatch(html); len(m) == 3 {
			bundleBuilds[strings.ToLower(m[1])] = m[2]
		} else if m := fallbackEntryScriptRegex.FindStringSubmatch(html); len(m) == 2 {
			baseDir := strings.ToLower(filepath.Base(filepath.Clean(dir)))
			if baseDir == "desktop" || baseDir == "tablet" || baseDir == "mobile" {
				bundleBuilds[baseDir] = m[1]
			}
		}

		matches := inlineScriptRegex.FindAllStringSubmatch(html, -1)
		for _, m := range matches {
			full := m[0]
			// Lewati script eksternal (punya atribut src).
			gtIdx := strings.Index(full, ">")
			if gtIdx < 0 {
				continue
			}
			openTag := full[:gtIdx+1]
			if srcAttrRegex.MatchString(openTag) {
				continue
			}
			body := m[1]
			if strings.TrimSpace(body) == "" {
				continue
			}
			sum := sha256.Sum256([]byte(body))
			h := "'sha256-" + base64.StdEncoding.EncodeToString(sum[:]) + "'"
			if !seen[h] {
				seen[h] = true
				parts = append(parts, h)
			}
		}
	}

	manifestParts := make([]string, 0, len(bundleBuilds))
	for _, bundle := range []string{"desktop", "tablet", "mobile"} {
		if asset, ok := bundleBuilds[bundle]; ok && asset != "" {
			manifestParts = append(manifestParts, bundle+"="+asset)
		}
	}
	buildManifest := strings.Join(manifestParts, ",")

	if len(parts) == 0 {
		return "", buildManifest, mtimes
	}
	log.Info().Int("hashes", len(parts)).Str("build_manifest", buildManifest).Msg("CSP: hash script inline dan build manifest dihitung dari index.html")
	return strings.Join(parts, " ") + " ", buildManifest, mtimes
}

// scriptSrcHashes mengembalikan direktif hash script inline (di-cache).
// String kosong berarti tidak ada script inline (CSP tanpa 'unsafe-inline').
// Secara otomatis mendeteksi perubahan berkas index.html di disk (auto-sync).
func scriptSrcHashes() string {
	cspHashMu.RLock()
	cached := cspScriptHash
	isBuilt := cspHashBuilt
	lastCheck := cspLastCheck
	cspHashMu.RUnlock()

	now := time.Now()
	// Debounce check berkas disk (2 detik) agar zero-overhead pada beban tinggi
	if isBuilt && now.Sub(lastCheck) < 2*time.Second {
		return cached
	}

	cspHashMu.Lock()
	defer cspHashMu.Unlock()

	if len(cspDistDirs) == 0 {
		cspDistDirs = []string{"public/desktop", "public/tablet", "public/mobile"}
	}

	needsRebuild := !cspHashBuilt || (cspScriptHash == "" && cspBuildManifest == "")
	if !needsRebuild {
		for _, dir := range cspDistDirs {
			if dir == "" {
				continue
			}
			indexPath := filepath.Join(dir, "index.html")
			fi, err := os.Stat(indexPath)
			if err != nil {
				continue
			}
			if last, ok := cspLastMtimes[indexPath]; !ok || !fi.ModTime().Equal(last) {
				needsRebuild = true
				break
			}
		}
	}

	cspLastCheck = now
	if needsRebuild {
		hashes, manifest, mtimes := buildScriptHashesWithMtimes()
		cspScriptHash = hashes
		cspBuildManifest = manifest
		cspLastMtimes = mtimes
		cspHashBuilt = true
	}

	return cspScriptHash
}

// AppBuildManifest mengembalikan daftar asset entry JS aktif per form-factor
// (mis. "desktop=index-abc.js,tablet=index-def.js,mobile=index-ghi.js")
// yang selalu sinkron dengan pemindaian index.html pada CSP.
func AppBuildManifest() string {
	scriptSrcHashes()
	cspHashMu.RLock()
	manifest := cspBuildManifest
	cspHashMu.RUnlock()
	return manifest
}

// RefreshCSPHashes membangun ulang hash dan build manifest (mis. setelah deploy asset baru).
func RefreshCSPHashes() {
	cspHashMu.Lock()
	cspHashBuilt = false
	cspScriptHash = ""
	cspBuildManifest = ""
	cspLastMtimes = make(map[string]time.Time)
	cspHashMu.Unlock()
	scriptSrcHashes()
}
