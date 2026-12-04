package security

import "testing"

// TestSanitizeRichText_Allowlist memastikan sanitizer memakai allowlist dan
// TIDAK bisa dibypass dengan trik yang dulu lolos pada implementasi regex.
func TestSanitizeRichText_Allowlist(t *testing.T) {
	cases := []struct {
		name    string
		in      string
		mustNot []string // substring yang TIDAK boleh tersisa
		mustHas []string // substring yang HARUS tetap ada
	}{
		{
			name:    "script tag dihapus",
			in:      `<p>halo</p><script>alert(1)</script>`,
			mustNot: []string{"<script", "alert(1)"},
			mustHas: []string{"<p>halo</p>"},
		},
		{
			name: "nested tag bypass (regex lama lolos)",
			in:   `<scr<script>ipt>alert(1)</scr</script>ipt>`,
			// Yang wajib hilang adalah TAG-nya. Teks sisa boleh ada asal ter-escape
			// (alert(1) sebagai teks biasa tidak bisa dieksekusi).
			mustNot: []string{"<script", "<script>"},
		},
		{
			name:    "event handler dihapus",
			in:      `<img src="x" onerror="alert(1)">`,
			mustNot: []string{"onerror", "alert(1)"},
		},
		{
			name:    "javascript: protocol ditolak",
			in:      `<a href="javascript:alert(1)">klik</a>`,
			mustNot: []string{"javascript:"},
		},
		{
			name:    "iframe dihapus",
			in:      `<iframe src="//evil.com"></iframe>`,
			mustNot: []string{"<iframe", "evil.com"},
		},
		{
			name:    "format aman dipertahankan",
			in:      `<p><strong>tebal</strong> dan <em>miring</em></p><ul><li>satu</li></ul>`,
			mustHas: []string{"<strong>", "<em>", "<ul>", "<li>"},
		},
		{
			name:    "tautan https aman dipertahankan",
			in:      `<a href="https://example.com">ok</a>`,
			mustHas: []string{`href="https://example.com"`},
		},
		{
			name:    "style tag dihapus",
			in:      `<style>body{display:none}</style><p>teks</p>`,
			mustNot: []string{"<style", "display:none"},
		},
		{
			name:    "form & input dihapus",
			in:      `<form action="/x"><input name="p"></form>`,
			mustNot: []string{"<form", "<input"},
		},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got := SanitizeRichText(c.in, 10000)
			for _, bad := range c.mustNot {
				if contains(got, bad) {
					t.Errorf("HARUSNYA hilang %q, tapi masih ada di output: %q", bad, got)
				}
			}
			for _, good := range c.mustHas {
				if !contains(got, good) {
					t.Errorf("HARUSNYA tetap ada %q, tapi hilang. output: %q", good, got)
				}
			}
		})
	}
}

// TestSanitizeRichText_MaxLen memastikan batas panjang tetap bekerja.
func TestSanitizeRichText_MaxLen(t *testing.T) {
	if got := SanitizeRichText("<p>abcdefghij</p>", 5); len([]rune(got)) > 5 {
		t.Errorf("panjang melebihi maxLen: %q", got)
	}
	// Pastikan pemotongan tepat di tengah tag ("<p><stro") tidak meninggalkan fragmen tag patah tanpa '>'.
	got := SanitizeRichText("<p><strong>halo dunia panjang</strong></p>", 8)
	if len([]rune(got)) > 8 {
		t.Errorf("panjang melebihi maxLen=8: %q", got)
	}
	if contains(got, "<stro") {
		t.Errorf("pemotongan meninggalkan fragmen tag HTML rusak: %q", got)
	}
	// Pastikan setiap '<' yang tersisa memiliki '>' penutup (tidak ada sintaks tag terpotong).
	gotMid := SanitizeRichText(`<p><a href="https://example.com/path">tautan panjang</a></p>`, 18)
	if len([]rune(gotMid)) > 18 {
		t.Errorf("panjang melebihi maxLen=18: %q", gotMid)
	}
	if contains(gotMid, "<a href=") && !contains(gotMid, ">") {
		t.Errorf("pemotongan meninggalkan tag <a> terpotong: %q", gotMid)
	}
	// Payload raksasa harus diproses cepat tanpa menghabiskan memori/CPU.
	huge := make([]byte, 700*1024)
	for i := range huge {
		huge[i] = 'a'
	}
	bounded := SanitizeRichText("<p>"+string(huge)+"</p>", 64)
	if len([]rune(bounded)) > 64 || len(bounded) == 0 {
		t.Errorf("unexpected bounded rich text length: %d", len([]rune(bounded)))
	}
}

func TestSanitizePlainText_UnclosedTagAndLineEndings(t *testing.T) {
	if got := SanitizePlainText("Halo\r\nDunia\r<img src=x onerror=alert(1)", 200); got != "Halo\nDunia" {
		t.Errorf("SanitizePlainText unclosed tag + CRLF = %q, want %q", got, "Halo\nDunia")
	}
	if got := SanitizePlainText("Halo <script>alert(1)</script> aman<svg/onload=alert(1)", 200); contains(got, "<svg") || contains(got, "onload") {
		t.Errorf("SanitizePlainText leaked unclosed svg tag: %q", got)
	}
	// Pemotongan tepat di tengah prefix "<div" tidak boleh menyisakan tag tidak tertutup.
	if got := SanitizePlainText("abcde <div class", 8); contains(got, "<div") {
		t.Errorf("SanitizePlainText truncation leaked partial tag: %q", got)
	}
}

func contains(s, sub string) bool {
	return len(sub) > 0 && len(s) >= len(sub) && indexOf(s, sub) >= 0
}

func indexOf(s, sub string) int {
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return i
		}
	}
	return -1
}

func TestValidatePaymentProofURL(t *testing.T) {
	// 1. Path traversal attacks (N-61)
	traversalPayloads := []string{
		"../../../../backend/.env",
		"../canary_n61.txt",
		"..\\..\\..\\boot.ini",
		"/etc/passwd",
		"C:\\Windows\\system32",
		"storage/../../.env",
	}
	for _, p := range traversalPayloads {
		if _, err := ValidatePaymentProofURL(p); err == nil {
			t.Errorf("Path traversal %q harusnya ditolak, tapi lolos", p)
		}
	}

	// 2. Stored XSS & Open Redirect attacks (N-59)
	maliciousPayloads := []string{
		"data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
		"data:text/javascript;base64,YWxlcnQoMSk=",
		"data:application/pdf;base64,JVBERi0=",
		"https://evil.example.com/phishing",
		"http://evil.example.com/login",
		"javascript:alert(1)",
		"stores/1/products/billing/evil.jpg",
		"stores/abc/billing/evil.jpg",
		"private/support/tickets/2026/11/secret.jpg",
		"private/stores/1/billing/2026/11/secret.exe",
	}
	for _, p := range maliciousPayloads {
		if _, err := ValidatePaymentProofURL(p); err == nil {
			t.Errorf("Payload berbahaya/ilegal %q harusnya ditolak, tapi lolos", p)
		}
	}

	// 3. Valid inputs (Temuan Baru A & D)
	validInputs := []string{
		"data:image/jpeg;base64,/9j/4AAQSkZJRg==",
		"data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==",
		"data:image/webp;base64,UklGR==",
		"billing/users/1/2026/11/proof.jpg",
		"private/billing/users/33/2026/11/proof.jpg",
		"private/stores/1/billing/2026/11/transfer.png",
		"stores/1/billing/2026/11/qris.webp",
		"/storage/private/stores/1/billing/2026/11/transfer.png",
		"/storage/billing/users/1/2026/11/proof.jpg",
		"",
	}
	for _, p := range validInputs {
		if _, err := ValidatePaymentProofURL(p); err != nil {
			t.Errorf("Input sah %q harusnya diterima, tapi error: %v", p, err)
		}
	}
}
