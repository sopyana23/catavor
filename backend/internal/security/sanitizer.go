package security

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"net/url"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/microcosm-cc/bluemonday"
)

var (
	htmlTagRegex         = regexp.MustCompile(`(?i)<[^>]*>`)
	unclosedTagRegex     = regexp.MustCompile(`(?i)<[a-z!/][^>]*$`)
	trailingTagFragRegex = regexp.MustCompile(`<[^>]*$`)
	phoneAllowedRegex    = regexp.MustCompile(`[^0-9+\-\s()]`)
	slugAllowedRegex     = regexp.MustCompile(`[^a-z0-9\-]`)
	emailRegex           = regexp.MustCompile(`^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$`)
)

const maxRawRichTextBytes = 512 * 1024

func normalizeLineEndings(s string) string {
	if !strings.ContainsRune(s, '\r') {
		return s
	}
	s = strings.ReplaceAll(s, "\r\n", "\n")
	return strings.ReplaceAll(s, "\r", "\n")
}

func truncateUTF8Bytes(s string, maxBytes int) string {
	if maxBytes <= 0 || len(s) <= maxBytes {
		return s
	}
	cut := maxBytes
	for cut > 0 && !utf8.RuneStart(s[cut]) {
		cut--
	}
	return s[:cut]
}

// EscapeLikePattern escapes SQL LIKE/ILIKE wildcards (%, _) and the backslash
// escape character (\). Pair with an explicit `ESCAPE '\'` clause in SQL.
func EscapeLikePattern(s string) string {
	s = strings.ReplaceAll(s, `\`, `\\`)
	s = strings.ReplaceAll(s, "%", `\%`)
	s = strings.ReplaceAll(s, "_", `\_`)
	return s
}

// SanitizePlainText removes all HTML tags (including trailing unclosed tags), normalizes line endings, removes control bytes, and limits length.
func SanitizePlainText(input string, maxLen int) string {
	if input == "" {
		return ""
	}

	// 1. Normalize line endings and remove null bytes + non-printable control characters
	normalized := normalizeLineEndings(input)
	cleaned := strings.Map(func(r rune) rune {
		if r == 0 || (r < 32 && r != '\t' && r != '\n') {
			return -1
		}
		return r
	}, normalized)

	// 2. Strip complete and trailing unclosed HTML tags
	cleaned = htmlTagRegex.ReplaceAllString(cleaned, "")
	cleaned = unclosedTagRegex.ReplaceAllString(cleaned, "")

	// 3. Trim extra whitespace
	cleaned = strings.TrimSpace(cleaned)

	// 4. Enforce max length constraint without leaving an unclosed tag fragment
	if maxLen > 0 {
		runes := []rune(cleaned)
		if len(runes) > maxLen {
			cleaned = strings.TrimSpace(unclosedTagRegex.ReplaceAllString(string(runes[:maxLen]), ""))
		}
	}

	return cleaned
}

// SanitizeRichText removes dangerous executable tags (script, iframe, on*) while preserving safe markdown and text structure
// richTextPolicy adalah ALLOWLIST sanitizer (bluemonday): hanya tag/atribut yang
// didaftarkan di sini yang dipertahankan; sisanya dibuang. Ini menggantikan
// pendekatan blacklist-regex yang bisa dibypass (mis. "<scr<script>ipt>").
//
// SECURITY (L2): allowlist tidak bisa dibypass dengan trik nested-tag karena
// parsing dilakukan oleh parser HTML sungguhan, bukan regex.
var richTextPolicy = func() *bluemonday.Policy {
	p := bluemonday.NewPolicy()

	// Tag teks dasar yang aman untuk deskripsi produk/artikel.
	p.AllowElements(
		"p", "br", "hr", "span", "div",
		"strong", "b", "em", "i", "u", "s", "strike", "del", "ins", "mark", "small", "sub", "sup",
		"h1", "h2", "h3", "h4", "h5", "h6",
		"ul", "ol", "li", "dl", "dt", "dd",
		"blockquote", "pre", "code",
		"table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption", "colgroup", "col",
	)

	// Atribut aman (tanpa event handler).
	p.AllowAttrs("class", "title", "dir", "lang").Globally()
	p.AllowAttrs("align", "colspan", "rowspan", "scope").OnElements("table", "thead", "tbody", "tfoot", "tr", "th", "td")

	// Tautan: hanya protokol aman, dan rel/target dipaksa aman.
	p.AllowAttrs("href").OnElements("a")
	p.AllowAttrs("title").OnElements("a")
	p.RequireNoFollowOnLinks(true)
	p.AddTargetBlankToFullyQualifiedLinks(true)

	// Gambar inline (opsional): hanya src http/https, tanpa data: URI.
	p.AllowAttrs("src", "alt", "title", "width", "height").OnElements("img")
	p.AllowURLSchemes("http", "https", "mailto", "tel")

	return p
}()

// SanitizeRichText membersihkan HTML rich-text memakai allowlist (bluemonday).
// Tag/atribut di luar daftar dihapus; event handler & protokol berbahaya
// (javascript:, data:) tidak mungkin lolos karena parser HTML asli yang menilai.
func SanitizeRichText(input string, maxLen int) string {
	if input == "" {
		return ""
	}

	// 1. Buang null byte, normalisasi line endings, dan batasi ukuran mentah sebelum parsing HTML
	// agar payload multi-megabyte tidak membebani CPU tokenizer bluemonday.
	cleaned := normalizeLineEndings(strings.ReplaceAll(input, "\x00", ""))
	rawLimit := maxRawRichTextBytes
	if maxLen > 0 {
		budget := maxLen * 8
		if budget < 4096 {
			budget = 4096
		}
		if budget < rawLimit {
			rawLimit = budget
		}
	}
	cleaned = truncateUTF8Bytes(cleaned, rawLimit)

	// 2. Allowlist sanitize (parser HTML, bukan regex).
	cleaned = richTextPolicy.Sanitize(cleaned)

	// 3. Trim.
	cleaned = strings.TrimSpace(cleaned)

	// 4. Batasi panjang secara aman tanpa memotong tag HTML di tengah jalan.
	if maxLen > 0 {
		runes := []rune(cleaned)
		if len(runes) > maxLen {
			truncated := trailingTagFragRegex.ReplaceAllString(string(runes[:maxLen]), "")
			repaired := strings.TrimSpace(richTextPolicy.Sanitize(truncated))
			if len([]rune(repaired)) <= maxLen {
				cleaned = repaired
			} else {
				// Bila penutupan tag HTML otomatis melebihi maxLen, turunkan ke plain text terpotong aman.
				cleaned = SanitizePlainText(cleaned, maxLen)
			}
		}
	}

	return cleaned
}

// SanitizeURL validates and permits only standard safe protocols (http, https, mailto, tel)
func SanitizeURL(rawURL string) string {
	trimmed := strings.TrimSpace(rawURL)
	if trimmed == "" {
		return ""
	}

	// Reject javascript / vbscript / data URLs
	lower := strings.ToLower(trimmed)
	if strings.HasPrefix(lower, "javascript:") ||
		strings.HasPrefix(lower, "vbscript:") ||
		strings.HasPrefix(lower, "data:") ||
		strings.HasPrefix(lower, "file:") {
		return ""
	}

	// Allow safe relative paths (e.g. /storage/stores/...)
	if strings.HasPrefix(trimmed, "/") {
		if strings.HasPrefix(trimmed, "//") {
			return ""
		}
		return trimmed
	}

	// Auto prefix http/https if it looks like a domain without scheme (e.g. instagram.com/myuser)
	if !strings.Contains(trimmed, "://") && !strings.HasPrefix(lower, "mailto:") && !strings.HasPrefix(lower, "tel:") {
		trimmed = "https://" + trimmed
	}

	parsed, err := url.Parse(trimmed)
	if err != nil {
		return ""
	}

	scheme := strings.ToLower(parsed.Scheme)
	if scheme != "http" && scheme != "https" && scheme != "mailto" && scheme != "tel" {
		return ""
	}

	return trimmed
}

// SanitizeVideoURL memverifikasi bahwa URL embed video berasal dari domain
// tepercaya, atau merupakan file video langsung dengan ekstensi yang sah.
//
// SECURITY: pencocokan domain WAJIB berbasis label utuh, bukan substring.
// Versi sebelumnya memakai strings.Contains(host, "youtube.com") sehingga
// "https://youtube.com.evil.com/embed" LOLOS — cukup bagi penjual untuk
// menyisipkan URL pihak ketiga ke halaman toko publik.
//
// Kontrak:
//   - Domain resmi (YouTube, youtu.be, youtube-nocookie, Vimeo) beserta
//     subdomainnya → diterima.
//   - File video langsung (.mp4/.webm/.mov/.ogg/.m3u8) → diterima dari host
//     mana pun, karena dirender sebagai elemen <video>, bukan iframe.
//   - Path relatif "/..." (aset milik sendiri) → diterima.
//   - Skema berbahaya (javascript:, data:, file:, blob:) → ditolak.
//   - Selain itu → string kosong, fail-closed.
func SanitizeVideoURL(rawURL string) string {
	trimmed := strings.TrimSpace(rawURL)
	if trimmed == "" {
		return ""
	}

	// Tolak skema berbahaya sebelum parsing apa pun.
	lower := strings.ToLower(trimmed)
	for _, bad := range []string{"javascript:", "vbscript:", "data:", "file:", "blob:"} {
		if strings.HasPrefix(lower, bad) {
			return ""
		}
	}

	// Path relatif hanya boleh menunjuk ke aset sendiri. Protokol-relatif
	// ("//evil.com") ditolak karena berarti host pihak ketiga.
	if strings.HasPrefix(trimmed, "/") {
		if strings.HasPrefix(trimmed, "//") {
			return ""
		}
		return SanitizeURL(trimmed)
	}

	cleaned := SanitizeURL(trimmed)
	if cleaned == "" {
		return ""
	}

	parsed, err := url.Parse(cleaned)
	if err != nil {
		return ""
	}
	if parsed.Scheme != "http" && parsed.Scheme != "https" {
		return ""
	}

	// Hostname() membuang port; buang juga titik di ujung (FQDN absolut).
	host := strings.TrimSuffix(strings.ToLower(parsed.Hostname()), ".")
	if host == "" {
		return ""
	}

	// File video langsung: aman dari host mana pun karena dirender sebagai
	// elemen <video src>, bukan iframe (tidak mengeksekusi HTML/JS).
	path := strings.ToLower(parsed.Path)
	for _, ext := range []string{".mp4", ".webm", ".mov", ".ogg", ".m3u8"} {
		if strings.HasSuffix(path, ext) {
			return cleaned
		}
	}

	if isTrustedVideoHost(host) {
		return cleaned
	}

	return ""
}

// videoAllowedHosts adalah domain platform video yang diizinkan. Pencocokan
// dilakukan pada label domain utuh agar host penyerang tidak bisa menyelipkan
// nama domain ini sebagai substring.
var videoAllowedHosts = []string{
	"youtube.com",
	"youtube-nocookie.com",
	"youtu.be",
	"vimeo.com",
}

// isTrustedVideoHost melaporkan apakah host adalah salah satu domain video sah
// atau subdomain darinya (mis. www.youtube.com, m.youtube.com).
func isTrustedVideoHost(host string) bool {
	for _, allowed := range videoAllowedHosts {
		if host == allowed || strings.HasSuffix(host, "."+allowed) {
			return true
		}
	}
	return false
}

// SanitizePhone keeps only phone digits and format symbols (+, -, space, parentheses)
func SanitizePhone(phone string) string {
	cleaned := phoneAllowedRegex.ReplaceAllString(phone, "")
	cleaned = strings.TrimSpace(cleaned)
	if len(cleaned) > 30 {
		cleaned = cleaned[:30]
	}
	return cleaned
}

// NormalizeWhatsAppNumber extracts digits from a phone string (or first contact in a JSON array)
// and normalizes Indonesian local numbers (08.../8...) into international format (62...).
func NormalizeWhatsAppNumber(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return ""
	}
	if strings.HasPrefix(trimmed, "[") && strings.HasSuffix(trimmed, "]") {
		var rawList []map[string]interface{}
		if err := json.Unmarshal([]byte(trimmed), &rawList); err == nil {
			for _, item := range rawList {
				for _, key := range []string{"number", "phone", "whatsapp"} {
					if v, ok := item[key].(string); ok && strings.TrimSpace(v) != "" {
						trimmed = v
						break
					}
				}
				if !strings.HasPrefix(strings.TrimSpace(trimmed), "[") {
					break
				}
			}
		}
	}

	var b strings.Builder
	b.Grow(len(trimmed))
	for _, r := range trimmed {
		if r >= '0' && r <= '9' {
			b.WriteRune(r)
		}
	}
	digits := b.String()
	// A pasted local number may include a country code already shown by the form.
	national := digits
	for strings.HasPrefix(national, "62") || strings.HasPrefix(national, "0") {
		if strings.HasPrefix(national, "62") {
			national = national[2:]
		} else {
			national = national[1:]
		}
	}
	if strings.HasPrefix(national, "8") {
		return "62" + national
	}
	if digits == "" {
		return ""
	}
	if strings.HasPrefix(digits, "0") {
		return "62" + digits[1:]
	}
	return digits
}

// ValidateWhatsAppNumber normalizes and validates a mandatory business WhatsApp number.
// WhatsApp numbers are intentionally non-unique across stores/catalogs.
func ValidateWhatsAppNumber(raw string) (string, string) {
	normalized := NormalizeWhatsAppNumber(raw)
	if normalized == "" {
		return "", "Nomor WhatsApp bisnis wajib diisi agar katalog siap menerima pesanan."
	}
	if len(normalized) < 9 || len(normalized) > 16 {
		return normalized, "Nomor WhatsApp belum valid. Masukkan 9-15 digit angka aktif (contoh: 081234567890)."
	}
	return normalized, ""
}

type WAContactSanitized struct {
	ID               string `json:"id"`
	Label            string `json:"label"`
	Number           string `json:"number"`
	IsDefault        bool   `json:"is_default"`
	UseForStorefront bool   `json:"use_for_storefront"`
}

// PrepareWhatsAppContacts validates a single store's contacts before persisting any changes.
// Never silently drop a duplicate: product routing may reference either contact ID.
func PrepareWhatsAppContacts(input string) (string, string) {
	raw := strings.TrimSpace(input)
	if raw == "" {
		return "", ""
	}
	var contacts []map[string]interface{}
	if strings.HasPrefix(raw, "[") {
		if err := json.Unmarshal([]byte(raw), &contacts); err != nil {
			return "", "Format daftar kontak WhatsApp tidak valid."
		}
	} else if strings.Contains(raw, ",") {
		for _, number := range strings.Split(raw, ",") {
			contacts = append(contacts, map[string]interface{}{"number": number})
		}
	} else {
		return ValidateWhatsAppNumber(raw)
	}
	if len(contacts) == 0 {
		return "", ""
	}
	seen := make(map[string]int, len(contacts))
	for i, contact := range contacts {
		var number string
		for _, key := range []string{"number", "phone", "whatsapp"} {
			if text, ok := contact[key].(string); ok && strings.TrimSpace(text) != "" {
				number = text
				break
			}
		}
		normalized, message := ValidateWhatsAppNumber(number)
		if message != "" {
			return "", fmt.Sprintf("Periksa nomor WhatsApp kontak %d.", i+1)
		}
		if first, exists := seen[normalized]; exists {
			return "", fmt.Sprintf("Nomor kontak %d sama dengan kontak %d. Ganti nomor atau hapus salah satunya.", i+1, first+1)
		}
		seen[normalized] = i + 1
		contact["number"] = normalized
	}
	encoded, err := json.Marshal(contacts)
	if err != nil {
		return "", "Format daftar kontak WhatsApp tidak valid."
	}
	return SanitizeWhatsAppContacts(string(encoded)), ""
}

// SanitizeWhatsAppContacts securely sanitizes single phone number or JSON array of multiple contacts
func SanitizeWhatsAppContacts(input string) string {
	trimmed := strings.TrimSpace(input)
	if trimmed == "" {
		return ""
	}

	if strings.HasPrefix(trimmed, "[") && strings.HasSuffix(trimmed, "]") {
		var rawList []map[string]interface{}
		if err := json.Unmarshal([]byte(trimmed), &rawList); err == nil && len(rawList) > 0 {
			var sanitized []WAContactSanitized
			hasDefault := false
			hasStorefront := false

			for idx, item := range rawList {
				id, _ := item["id"].(string)
				id = strings.TrimSpace(id)
				if id == "" {
					id = fmt.Sprintf("wa_%d", idx+1)
				} else {
					id = SanitizeSlug(id)
				}

				label, _ := item["label"].(string)
				if label == "" {
					label, _ = item["name"].(string)
				}
				label = SanitizePlainText(label, 100)
				if label == "" {
					if idx == 0 {
						label = "WhatsApp Utama"
					} else {
						label = fmt.Sprintf("WhatsApp CS %d", idx+1)
					}
				}

				numStr := ""
				if num, ok := item["number"].(string); ok {
					numStr = num
				} else if phone, ok := item["phone"].(string); ok {
					numStr = phone
				}
				cleanedNum := SanitizePhone(numStr)
				if cleanedNum == "" {
					continue
				}

				isDef, _ := item["is_default"].(bool)
				if isDef {
					hasDefault = true
				}
				useFront, _ := item["use_for_storefront"].(bool)
				if useFront {
					hasStorefront = true
				}

				sanitized = append(sanitized, WAContactSanitized{
					ID:               id,
					Label:            label,
					Number:           cleanedNum,
					IsDefault:        isDef,
					UseForStorefront: useFront,
				})
			}

			if len(sanitized) > 0 {
				if !hasDefault {
					sanitized[0].IsDefault = true
				}
				if !hasStorefront {
					found := false
					for i := range sanitized {
						if sanitized[i].IsDefault {
							sanitized[i].UseForStorefront = true
							found = true
							break
						}
					}
					if !found {
						sanitized[0].UseForStorefront = true
					}
				}
				marshaled, err := json.Marshal(sanitized)
				if err == nil {
					return string(marshaled)
				}
			}
		}
	}

	return SanitizePhone(trimmed)
}

// SanitizeSlug ensures the slug contains only lowercase alphanumeric characters and hyphens
func SanitizeSlug(slug string) string {
	lowered := strings.ToLower(strings.TrimSpace(slug))
	cleaned := slugAllowedRegex.ReplaceAllString(lowered, "-")
	// Collapse multiple hyphens
	multiHyphen := regexp.MustCompile(`-+`)
	cleaned = multiHyphen.ReplaceAllString(cleaned, "-")
	cleaned = strings.Trim(cleaned, "-")
	if len(cleaned) > 200 {
		cleaned = cleaned[:200]
	}
	return cleaned
}

// ValidateEmail validates an email address against standard RFC structure
func ValidateEmail(email string) bool {
	trimmed := strings.TrimSpace(email)
	if len(trimmed) == 0 || len(trimmed) > 254 {
		return false
	}
	return emailRegex.MatchString(trimmed)
}

var commonBreachedPasswords = map[string]struct{}{
	"password":      {},
	"passwords":     {},
	"password123":   {},
	"password1234":  {},
	"admin123":      {},
	"admin1234":     {},
	"administrator": {},
	"catavor":       {},
	"catavor123":    {},
	"dfauna":        {},
	"dfauna123":     {},
	"qwerty":        {},
	"qwertyuiop":    {},
	"12345678":      {},
	"123456789":     {},
	"1234567890":    {},
	"letmein123":    {},
	"welcome123":    {},
	"indonesia":     {},
	"indonesia123":  {},
	"rahasia123":    {},
	"iloveyou123":   {},
	"sunshine123":   {},
}

func normalizeLeetspeak(s string) string {
	var b strings.Builder
	b.Grow(len(s))
	for _, r := range strings.ToLower(s) {
		switch r {
		case '@', '4':
			b.WriteRune('a')
		case '0':
			b.WriteRune('o')
		case '1', '!', '|':
			b.WriteRune('i')
		case '3':
			b.WriteRune('e')
		case '$', '5':
			b.WriteRune('s')
		case '7':
			b.WriteRune('t')
		default:
			if unicode.IsLetter(r) || unicode.IsDigit(r) {
				b.WriteRune(r)
			}
		}
	}
	return b.String()
}

func isCommonBreachedPassword(pw string) bool {
	lower := strings.ToLower(pw)
	if _, exists := commonBreachedPasswords[lower]; exists {
		return true
	}
	for common := range commonBreachedPasswords {
		if len(common) >= 6 && strings.Contains(lower, common) {
			return true
		}
	}

	normalized := normalizeLeetspeak(pw)
	if _, exists := commonBreachedPasswords[normalized]; exists {
		return true
	}
	for common := range commonBreachedPasswords {
		normCommon := normalizeLeetspeak(common)
		if len(normCommon) >= 6 && strings.Contains(normalized, normCommon) {
			return true
		}
	}
	return false
}

func isAllSameRune(s string) bool {
	runes := []rune(s)
	if len(runes) == 0 {
		return true
	}
	first := runes[0]
	for _, r := range runes[1:] {
		if r != first {
			return false
		}
	}
	return true
}

// ValidatePassword menegakkan standar NIST SP 800-63B untuk keamanan kata sandi (N-54).
func ValidatePassword(password string) error {
	trimmed := strings.TrimSpace(password)
	if trimmed == "" {
		return errors.New("Kata sandi tidak boleh kosong.")
	}

	runeLen := utf8.RuneCountInString(password)
	if runeLen < 10 {
		return errors.New("Kata sandi minimal 10 karakter.")
	}
	if len([]byte(password)) > 72 {
		return errors.New("Kata sandi melewati batas maksimum sistem (maksimal 72 karakter/byte).")
	}

	if isAllSameRune(password) {
		return errors.New("Kata sandi tidak boleh hanya berupa karakter berulang.")
	}

	if isCommonBreachedPassword(password) {
		return errors.New("Kata sandi terlalu umum atau mudah ditebak. Silakan gunakan kombinasi kata sandi lain.")
	}

	// NIST Passphrase Rule: kata sandi panjang (>= 15 karakter) bebas dari kewajiban simbol/angka
	if runeLen >= 15 {
		return nil
	}

	// Kata sandi pendek (10 - 14 karakter) membutuhkan variasi karakter
	var hasLetter, hasNumberOrSpecial bool
	for _, r := range password {
		switch {
		case unicode.IsLetter(r):
			hasLetter = true
		case unicode.IsNumber(r) || unicode.IsPunct(r) || unicode.IsSymbol(r):
			hasNumberOrSpecial = true
		}
	}

	if !hasLetter || !hasNumberOrSpecial {
		return errors.New("Kata sandi 10-14 karakter harus mengombinasikan huruf dengan angka atau simbol.")
	}

	return nil
}

// ValidatePrice ensures price is non-negative and valid decimal
func ValidatePrice(price float64) float64 {
	if math.IsNaN(price) || math.IsInf(price, 0) || price < 0 {
		return 0
	}
	// Round to 2 decimal places
	return math.Round(price*100) / 100
}

// SanitizeSocialLinks cleans an array of social links / about card objects JSON string.
// Memvalidasi JSON secara terstruktur: URL (url/link) wajib lolos SanitizeURL (menolak javascript:/data:)
// tanpa HTML-escaping karakter '&' menjadi '&amp;', sementara teks lainnya dibersihkan dengan SanitizePlainText.
func SanitizeSocialLinks(jsonStr string) string {
	trimmed := strings.TrimSpace(strings.ReplaceAll(jsonStr, "\x00", ""))
	if trimmed == "" || strings.EqualFold(trimmed, "null") {
		return "[]"
	}
	var items []map[string]interface{}
	if err := json.Unmarshal([]byte(trimmed), &items); err != nil {
		return "[]"
	}
	cleaned := make([]map[string]interface{}, 0, len(items))
	for _, item := range items {
		if item == nil {
			continue
		}
		outItem := make(map[string]interface{}, len(item))
		for k, v := range item {
			lk := strings.ToLower(strings.TrimSpace(k))
			switch val := v.(type) {
			case string:
				if lk == "url" || lk == "link" || strings.HasSuffix(lk, "_url") {
					if safeURL := SanitizeURL(val); safeURL != "" {
						outItem[k] = safeURL
					}
				} else {
					outItem[k] = SanitizePlainText(val, 2000)
				}
			case bool, float64, int:
				outItem[k] = val
			}
		}
		if len(outItem) > 0 {
			cleaned = append(cleaned, outItem)
		}
	}
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(cleaned); err != nil {
		return "[]"
	}
	return strings.TrimSpace(buf.String())
}

// ClampText restricts text length safely by runes
func ClampText(text string, maxLen int) string {
	if maxLen <= 0 {
		return text
	}
	runes := []rune(text)
	if len(runes) > maxLen {
		return string(runes[:maxLen])
	}
	return text
}

// ValidateOrderLimits validates and clamps min and max purchase quantities safely within INT4 bounds.
func ValidateOrderLimits(minVal interface{}, maxVal interface{}) (int, *int) {
	minOrder := 1
	if minVal != nil {
		switch v := minVal.(type) {
		case float64:
			if !math.IsNaN(v) && !math.IsInf(v, 0) && v >= 1 {
				if v >= float64(math.MaxInt32) {
					minOrder = math.MaxInt32
				} else {
					minOrder = int(v)
				}
			}
		case int:
			if v >= 1 {
				if v > math.MaxInt32 {
					minOrder = math.MaxInt32
				} else {
					minOrder = v
				}
			}
		}
	}

	var maxOrder *int
	if maxVal != nil {
		switch v := maxVal.(type) {
		case float64:
			if !math.IsNaN(v) && !math.IsInf(v, 0) && v > 0 {
				var valInt int
				if v >= float64(math.MaxInt32) {
					valInt = math.MaxInt32
				} else {
					valInt = int(v)
				}
				if valInt < minOrder {
					valInt = minOrder
				}
				maxOrder = &valInt
			}
		case int:
			if v > 0 {
				valInt := v
				if valInt > math.MaxInt32 {
					valInt = math.MaxInt32
				}
				if valInt < minOrder {
					valInt = minOrder
				}
				maxOrder = &valInt
			}
		}
	}

	return minOrder, maxOrder
}

// IsBotHoneypotTriggered detects automated spam bots by checking if a hidden honeypot trap field was filled.
// Legitimate human users will not see or fill this hidden field.
func IsBotHoneypotTriggered(val string) bool {
	return strings.TrimSpace(val) != ""
}

// ValidatePaymentProofURL validates that a payment proof URL or storage key is safe
// against path traversal and restricted to image data URLs or valid billing storage keys (N-61/N-59).
func ValidatePaymentProofURL(raw string) (string, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", nil
	}

	// Format 1: Data URL base64 gambar
	if strings.HasPrefix(trimmed, "data:") {
		// Batasi panjang string data URL maksimal 3MB (~2MB ukuran payload gambar asli)
		if len(trimmed) > 3_000_000 {
			return "", fmt.Errorf("ukuran data URL gambar bukti pembayaran melebihi batas maksimal 2MB")
		}
		lower := strings.ToLower(trimmed)
		if strings.HasPrefix(lower, "data:image/jpeg;base64,") ||
			strings.HasPrefix(lower, "data:image/png;base64,") ||
			strings.HasPrefix(lower, "data:image/webp;base64,") ||
			strings.HasPrefix(lower, "data:image/jpg;base64,") {
			return trimmed, nil
		}
		return "", fmt.Errorf("format data gambar bukti pembayaran tidak didukung")
	}

	// Format 2: Storage key untuk bukti pembayaran
	// Tolak skema drive (C:), protocol (http:), backslash, dan path traversal ("..")
	cleanKey := filepath.ToSlash(trimmed)
	if strings.Contains(cleanKey, "..") || strings.Contains(cleanKey, "\\") || strings.Contains(cleanKey, ":") {
		return "", fmt.Errorf("format bukti pembayaran tidak valid")
	}

	// Normalisasi leading slash & prefix storage/ secara seragam di Windows maupun Linux (Temuan Baru D)
	cleanKey = strings.TrimLeft(cleanKey, "/")
	cleanKey = strings.TrimPrefix(cleanKey, "storage/")
	cleanKey = strings.TrimLeft(cleanKey, "/")

	if cleanKey == "" {
		return "", fmt.Errorf("format bukti pembayaran tidak valid: path kosong")
	}

	// Ekstensi wajib file gambar yang diizinkan
	ext := strings.ToLower(filepath.Ext(cleanKey))
	if ext != ".jpg" && ext != ".jpeg" && ext != ".png" && ext != ".webp" {
		return "", fmt.Errorf("ekstensi file bukti pembayaran harus gambar (.jpg, .jpeg, .png, .webp)")
	}

	lowerKey := strings.ToLower(cleanKey)
	subKey := strings.TrimPrefix(lowerKey, "private/")

	// Validasi namespace:
	// Format sah 1: billing/... (misal billing/2026/11/x.jpg atau billing/users/33/2026/11/x.jpg)
	if strings.HasPrefix(subKey, "billing/") {
		return cleanKey, nil
	}

	// Format sah 2: stores/<storeID>/billing/... (Temuan Baru A)
	if strings.HasPrefix(subKey, "stores/") {
		parts := strings.Split(subKey, "/")
		if len(parts) >= 4 && parts[2] == "billing" {
			if _, err := strconv.ParseUint(parts[1], 10, 64); err == nil {
				return cleanKey, nil
			}
		}
	}

	return "", fmt.Errorf("namespace penyimpanan bukti pembayaran tidak diizinkan")
}
