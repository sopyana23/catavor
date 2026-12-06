package security

import (
	"errors"
	"math"
	"strings"
	"testing"
	"time"
)

type w10MockSSETicketStore struct {
	saveErr error
	data    map[string]SSETicketMeta
}

func (m *w10MockSSETicketStore) Save(ticket string, meta SSETicketMeta, ttl time.Duration) error {
	if m.saveErr != nil {
		return m.saveErr
	}
	if m.data == nil {
		m.data = map[string]SSETicketMeta{}
	}
	m.data[ticket] = meta
	return nil
}

func (m *w10MockSSETicketStore) Consume(ticket string) (SSETicketMeta, bool) {
	if m.data == nil {
		return SSETicketMeta{}, false
	}
	meta, ok := m.data[ticket]
	if ok {
		delete(m.data, ticket)
	}
	return meta, ok
}

func TestW10_Money_BoundsArithmeticScanAndJSON(t *testing.T) {
	// 1. Constructors & clamping boundaries
	if got := MoneyFromRupiah(math.MaxInt64); got.Minor() != math.MaxInt64 {
		t.Fatalf("MoneyFromRupiah(MaxInt64) = %d, want MaxInt64", got.Minor())
	}
	if got := MoneyFromRupiah(math.MinInt64); got.Minor() != math.MinInt64 {
		t.Fatalf("MoneyFromRupiah(MinInt64) = %d, want MinInt64", got.Minor())
	}
	if got := MoneyFromFloat(1e30); got.Minor() != math.MaxInt64 {
		t.Fatalf("MoneyFromFloat(+1e30) = %d, want MaxInt64", got.Minor())
	}
	if got := MoneyFromFloat(-1e30); got.Minor() != math.MinInt64 {
		t.Fatalf("MoneyFromFloat(-1e30) = %d, want MinInt64", got.Minor())
	}
	if got := MoneyFromFloat(math.NaN()); !got.IsZero() {
		t.Fatalf("MoneyFromFloat(NaN) = %v, want 0", got)
	}
	if got := MoneyFromFloat(math.Inf(1)); !got.IsZero() {
		t.Fatalf("MoneyFromFloat(+Inf) = %v, want 0", got)
	}

	// 2. ParseMoneyString edge cases
	if got, err := ParseMoneyString("+125.50"); err != nil || got.Minor() != 12550 {
		t.Fatalf("ParseMoneyString(+125.50) = (%v, %v)", got, err)
	}
	if got, err := ParseMoneyString("9.995"); err != nil || got.Minor() != 1000 {
		t.Fatalf("ParseMoneyString(9.995) = (%v, %v), want 1000", got, err)
	}
	if got, err := ParseMoneyString("-92233720368547758.09"); err != nil || got.Minor() != math.MinInt64 {
		t.Fatalf("ParseMoneyString negative boundary = (%d, %v), want MinInt64", got.Minor(), err)
	}
	for _, bad := range []string{
		"",
		"+",
		"-",
		".",
		"1.2.3",
		"99999999999999999999",
		"10.5x",
		"92233720368547759",
		"92233720368547758.08",
		"9223372036854775807.999",
	} {
		if _, err := ParseMoneyString(bad); err == nil {
			t.Errorf("ParseMoneyString(%q) should fail", bad)
		}
	}

	// 3. Predicates, comparators, formatting, ClampZero
	pos := MoneyFromRupiah(500)
	neg := MoneyFromRupiah(-200)
	zero := ZeroMoney()
	if pos.GormDataType() != "decimal(15,2)" {
		t.Fatalf("GormDataType = %q", pos.GormDataType())
	}
	if !pos.IsPositive() || pos.IsNegative() || !neg.IsNegative() || neg.IsPositive() {
		t.Fatalf("unexpected sign predicates for pos=%v neg=%v", pos, neg)
	}
	if !neg.Lt(pos) || !neg.Lte(pos) || !pos.Gt(neg) || !pos.Gte(pos) {
		t.Fatal("unexpected Money comparator results")
	}
	if pos.ClampZero() != pos || !neg.ClampZero().IsZero() || !zero.ClampZero().IsZero() {
		t.Fatal("unexpected ClampZero results")
	}
	if pos.Float64() != 500.0 || pos.String() != "500.00" {
		t.Fatalf("Float64=%v String=%q", pos.Float64(), pos.String())
	}
	if s := MoneyFromMinor(math.MinInt64).FormatDecimal(); s != "-92233720368547758.08" {
		t.Fatalf("FormatDecimal(MinInt64) = %q", s)
	}

	// 4. Overflow-clamped Add, Sub, MulInt
	maxM := MoneyFromMinor(math.MaxInt64)
	minM := MoneyFromMinor(math.MinInt64)
	if got := maxM.Add(MoneyFromMinor(10)); got.Minor() != math.MaxInt64 {
		t.Fatalf("MaxInt64 + 10 = %d, want MaxInt64", got.Minor())
	}
	if got := minM.Add(MoneyFromMinor(-10)); got.Minor() != math.MinInt64 {
		t.Fatalf("MinInt64 + (-10) = %d, want MinInt64", got.Minor())
	}
	if got := pos.Sub(MoneyFromRupiah(200)); got.Minor() != 30000 {
		t.Fatalf("500 - 200 = %d, want 30000", got.Minor())
	}
	if got := maxM.Sub(MoneyFromMinor(-5)); got.Minor() != math.MaxInt64 {
		t.Fatalf("MaxInt64 - (-5) = %d, want MaxInt64", got.Minor())
	}
	if got := minM.Sub(MoneyFromMinor(5)); got.Minor() != math.MinInt64 {
		t.Fatalf("MinInt64 - 5 = %d, want MinInt64", got.Minor())
	}
	if got := zero.Sub(minM); got.Minor() != math.MaxInt64 {
		t.Fatalf("0 - MinInt64 = %d, want MaxInt64", got.Minor())
	}
	if got := MoneyFromMinor(-1).Sub(minM); got.Minor() != math.MaxInt64 {
		t.Fatalf("-1 - MinInt64 = %d, want MaxInt64", got.Minor())
	}
	if got := pos.MulInt(0); !got.IsZero() {
		t.Fatalf("pos * 0 = %v, want 0", got)
	}
	if got := pos.MulInt(3); got.Minor() != 150000 {
		t.Fatalf("500 * 3 = %d, want 150000", got.Minor())
	}
	if got := maxM.MulInt(2); got.Minor() != math.MaxInt64 {
		t.Fatalf("MaxInt64 * 2 = %d, want MaxInt64", got.Minor())
	}
	if got := maxM.MulInt(-2); got.Minor() != math.MinInt64 {
		t.Fatalf("MaxInt64 * -2 = %d, want MinInt64", got.Minor())
	}

	// 5. Prorate, RoundToRupiahStep, RupiahInt64
	if got := pos.Prorate(0, time.Hour); !got.IsZero() {
		t.Fatalf("Prorate(0) = %v, want 0", got)
	}
	if got := pos.Prorate(2*time.Hour, time.Hour); got != pos {
		t.Fatalf("Prorate(rem>=tot) = %v, want %v", got, pos)
	}
	if got := MoneyFromRupiah(1000).Prorate(30*time.Minute, time.Hour); got != MoneyFromRupiah(500) {
		t.Fatalf("Prorate(50%%) = %v, want 500", got)
	}
	if got := pos.RoundToRupiahStep(0); got != pos {
		t.Fatalf("RoundToRupiahStep(0) = %v, want %v", got, pos)
	}
	if got := MoneyFromRupiah(-160).RoundToRupiahStep(100); got != MoneyFromRupiah(-200) {
		t.Fatalf("RoundToRupiahStep(-160, 100) = %v, want -200", got)
	}
	if got := MoneyFromMinor(150).RupiahInt64(); got != 2 {
		t.Fatalf("RupiahInt64(1.50) = %d, want 2", got)
	}
	if got := MoneyFromMinor(-150).RupiahInt64(); got != -2 {
		t.Fatalf("RupiahInt64(-1.50) = %d, want -2", got)
	}
	if got := maxM.RupiahInt64(); got <= 0 {
		t.Fatalf("RupiahInt64(MaxInt64) overflowed to %d", got)
	}
	if got := minM.RupiahInt64(); got >= 0 {
		t.Fatalf("RupiahInt64(MinInt64) underflowed to %d", got)
	}

	// 6. SQL Scan & JSON UnmarshalJSON edge cases
	var nilMoney *Money
	if err := nilMoney.Scan("10"); err == nil {
		t.Fatal("nil Money.Scan must error")
	}
	if err := nilMoney.UnmarshalJSON([]byte("10")); err == nil {
		t.Fatal("nil Money.UnmarshalJSON must error")
	}

	var m Money
	if err := m.Scan(nil); err != nil || !m.IsZero() {
		t.Fatalf("Scan(nil) = (%v, %v)", m, err)
	}
	if err := m.Scan(int(42)); err != nil || m != MoneyFromRupiah(42) {
		t.Fatalf("Scan(int 42) = (%v, %v)", m, err)
	}
	if err := m.Scan([]byte("bad")); err == nil {
		t.Fatal("Scan(bad []byte) should error")
	}
	if err := m.Scan("bad"); err == nil {
		t.Fatal("Scan(bad string) should error")
	}
	if err := m.Scan(true); err == nil {
		t.Fatal("Scan(bool) should error")
	}
	if err := m.UnmarshalJSON([]byte(`""`)); err != nil || !m.IsZero() {
		t.Fatalf("UnmarshalJSON empty quoted = (%v, %v)", m, err)
	}
	if err := m.UnmarshalJSON([]byte(`"\uZZZZ"`)); err == nil {
		t.Fatal("UnmarshalJSON invalid escape should error")
	}
	if err := m.UnmarshalJSON([]byte(`"not-a-num"`)); err == nil {
		t.Fatal("UnmarshalJSON bad quoted num should error")
	}
}

func TestW10_SSETicket_StoreFallbackExpiryAndEviction(t *testing.T) {
	t.Cleanup(func() {
		SetSSETicketStore(nil)
		ResetSSETickets()
	})
	ResetSSETickets()

	// 1. External store happy path (Save + Consume)
	ext := &w10MockSSETicketStore{}
	SetSSETicketStore(ext)

	tkExt, _, err := IssueSSETicketWithSession(101, true, 3, "jti-ext-1")
	if err != nil || tkExt == "" {
		t.Fatalf("IssueSSETicketWithSession ext failed: %v", err)
	}
	meta, ok := ConsumeSSETicketWithMeta(tkExt)
	if !ok || meta.UserID != 101 || !meta.MFAVerified || meta.TokenVersion != 3 || meta.TokenID != "jti-ext-1" {
		t.Fatalf("ConsumeSSETicketWithMeta ext = (%+v, %v)", meta, ok)
	}
	if fp := TicketFingerprint(tkExt); len(fp) != 16 || fp == tkExt {
		t.Fatalf("TicketFingerprint = %q, want 16 hex chars", fp)
	}

	// 2. External store failure falls back to in-memory map cleanly
	SetSSETicketStore(&w10MockSSETicketStore{saveErr: errors.New("redis down")})
	tkFallback, _, err := IssueSSETicket(202)
	if err != nil {
		t.Fatalf("fallback issue failed: %v", err)
	}
	if uid, ok := ConsumeSSETicket(tkFallback); !ok || uid != 202 {
		t.Fatalf("ConsumeSSETicket fallback = (%d, %v), want (202, true)", uid, ok)
	}

	// 3. In-memory expired sweep + per-user sseTicketMaxLive eviction while preserving other users
	SetSSETicketStore(nil)
	ResetSSETickets()

	sseTicketMu.Lock()
	sseTickets["expired-tk"] = sseTicket{userID: 7, expiresAt: time.Now().UTC().Add(-time.Minute)}
	sseTickets["other-user-tk"] = sseTicket{userID: 8, expiresAt: time.Now().UTC().Add(time.Minute)}
	sseTicketMu.Unlock()

	var issued []string
	for i := 0; i < sseTicketMaxLive+1; i++ {
		tk, _, err := IssueSSETicket(7)
		if err != nil {
			t.Fatalf("issue #%d: %v", i, err)
		}
		issued = append(issued, tk)
	}

	// Other user's ticket must survive eviction of user 7's oldest ticket
	if uid, ok := ConsumeSSETicket("other-user-tk"); !ok || uid != 8 {
		t.Fatalf("other user's ticket should remain live, got (%d, %v)", uid, ok)
	}
	// Expired ticket must have been purged
	if _, ok := ConsumeSSETicket("expired-tk"); ok {
		t.Fatal("expired ticket should not be consumable")
	}
	// Latest issued ticket for user 7 must be consumable
	if uid, ok := ConsumeSSETicket(issued[len(issued)-1]); !ok || uid != 7 {
		t.Fatalf("latest ticket should be consumable, got (%d, %v)", uid, ok)
	}
}

func TestW10_MFACrypto_Locals_Sanitizer_And_QRCode_Edges(t *testing.T) {
	k1 := strings.Repeat("k", 32)
	k2 := strings.Repeat("m", 32)
	totpSample := strings.Join([]string{"JBSWY3DP", "EHPK3PXP"}, "")

	// 1. mfa.go error & fallback paths
	if _, err := GenerateTOTPCode("", 1); !errors.Is(err, ErrInvalidTOTPSecret) {
		t.Fatalf("empty base32 secret err = %v", err)
	}
	if _, err := GenerateTOTPCode("!!!", 1); !errors.Is(err, ErrInvalidTOTPSecret) {
		t.Fatalf("invalid base32 secret err = %v", err)
	}
	if _, err := VerifyTOTP("!!!", "123456", time.Now()); !errors.Is(err, ErrInvalidTOTPSecret) {
		t.Fatalf("VerifyTOTP invalid secret err = %v", err)
	}

	v1FromZero, err := SealMFASecretForUser(k1, 0, totpSample)
	if err != nil || !strings.HasPrefix(v1FromZero, "v1:") {
		t.Fatalf("SealMFASecretForUser(userID=0) = (%q, %v)", v1FromZero, err)
	}
	if got, err := OpenMFASecretForUser(k1, 0, v1FromZero); err != nil || got != totpSample {
		t.Fatalf("OpenMFASecretForUser v1 compat = (%q, %v)", got, err)
	}

	v2Sealed, err := SealMFASecretForUser(k1, 42, totpSample)
	if err != nil || !strings.HasPrefix(v2Sealed, "v2:") {
		t.Fatalf("SealMFASecretForUser(42) = (%q, %v)", v2Sealed, err)
	}
	for _, tc := range []struct {
		key string
		uid uint
		in  string
	}{
		{k1, 0, v2Sealed},
		{k1, 42, "v2:%%%"},
		{k1, 42, "v2:YWJj"},
		{k1, 43, v2Sealed},
		{k2, 42, v2Sealed},
	} {
		if _, err := OpenMFASecretForUser(tc.key, tc.uid, tc.in); !errors.Is(err, ErrMFADecrypt) {
			t.Errorf("OpenMFASecretForUser(%d, %q) err = %v, want ErrMFADecrypt", tc.uid, tc.in, err)
		}
	}
	for _, badV1 := range []string{"raw-no-prefix", "v1:%%%", "v1:YWJj"} {
		if _, err := OpenMFASecret(k1, badV1); !errors.Is(err, ErrMFADecrypt) {
			t.Errorf("OpenMFASecret(%q) err = %v, want ErrMFADecrypt", badV1, err)
		}
	}
	codes, hashes, err := GenerateBackupCodes(k1, 0)
	if err != nil || len(codes) != 10 || len(hashes) != 10 {
		t.Fatalf("GenerateBackupCodes(0) = len(%d, %d), err=%v", len(codes), len(hashes), err)
	}

	// 2. locals.go remaining integer/overflow branches
	if _, ok := UserIDFromLocals(uint32(0)); ok {
		t.Fatal("uint32(0) must be rejected")
	}
	if uid, ok := UserIDFromLocals(uint32(11)); !ok || uid != 11 {
		t.Fatalf("uint32(11) = (%d, %v)", uid, ok)
	}
	if _, ok := UserIDFromLocals(int32(0)); ok {
		t.Fatal("int32(0) must be rejected")
	}
	if _, ok := UserIDFromLocals(int32(-5)); ok {
		t.Fatal("int32(-5) must be rejected")
	}
	if uid, ok := UserIDFromLocals(int32(12)); !ok || uid != 12 {
		t.Fatalf("int32(12) = (%d, %v)", uid, ok)
	}
	if _, ok := UserIDFromLocals(float64(1e30)); ok {
		t.Fatal("float64(1e30) must be rejected")
	}

	// 3. sanitizer.go uncovered branches & ValidateOrderLimits float/int clamping
	if got := truncateUTF8Bytes("AB\u20acCD", 4); got != "AB" {
		t.Fatalf("truncateUTF8Bytes multi-byte boundary = %q, want AB", got)
	}
	if got := SanitizeRichText("", 50); got != "" {
		t.Fatalf("SanitizeRichText empty = %q", got)
	}
	if got := SanitizeRichText("<blockquote><strong>Halo Dunia Panjang</strong></blockquote>", 6); len([]rune(got)) > 6 {
		t.Fatalf("SanitizeRichText tiny maxLen exceeded: %q", got)
	}
	if got := SanitizeURL("http://[::1"); got != "" {
		t.Fatalf("SanitizeURL malformed = %q, want empty", got)
	}
	if got := SanitizeURL("ftp://files.example.com/a.zip"); got != "" {
		t.Fatalf("SanitizeURL ftp = %q, want empty", got)
	}
	if got := SanitizeVideoURL("mailto:a@example.invalid"); got != "" {
		t.Fatalf("SanitizeVideoURL mailto = %q, want empty", got)
	}
	if got := SanitizeVideoURL("https:///only-path.mp4"); got != "" {
		t.Fatalf("SanitizeVideoURL empty host = %q, want empty", got)
	}
	if got := SanitizeVideoURL("http://[::1"); got != "" {
		t.Fatalf("SanitizeVideoURL malformed = %q, want empty", got)
	}

	waJSON := `[{"id":"CS Satu!","name":"Admin","phone":"+62 812-345","is_default":true,"use_for_storefront":true},{"id":"","label":"","phone":"   "},{"id":"cs2","phone":"+62 813-999","is_default":false,"use_for_storefront":false}]`
	waOut := SanitizeWhatsAppContacts(waJSON)
	if !strings.Contains(waOut, "cs-satu") || !strings.Contains(waOut, "+62 812-345") {
		t.Fatalf("unexpected SanitizeWhatsAppContacts output: %s", waOut)
	}

	if !isAllSameRune("") {
		t.Fatal("isAllSameRune empty should return true")
	}
	if err := ValidatePassword(strings.Join([]string{"password", "123"}, "")); err == nil {
		t.Fatal("common breached password must be rejected")
	}
	if err := ValidatePassword(strings.Join([]string{"p@ss", "w0rd123"}, "")); err == nil {
		t.Fatal("leetspeak breached password must be rejected")
	}
	if err := ValidatePassword(strings.Join([]string{"KopiPagi", "2026"}, "")); err != nil {
		t.Fatalf("valid 12-char mixed password rejected: %v", err)
	}

	if got := SanitizeSocialLinks("{invalid-json"); got != "[]" {
		t.Fatalf("SanitizeSocialLinks invalid JSON = %q", got)
	}
	slOut := SanitizeSocialLinks(`[null,{"title":"<b>Toko</b>","url":"javascript:alert(1)","active":true,"rank":2}]`)
	if !strings.Contains(slOut, `"active":true`) || strings.Contains(slOut, "javascript:") {
		t.Fatalf("unexpected SanitizeSocialLinks output: %s", slOut)
	}

	minI, maxI := ValidateOrderLimits(int(4), int(2))
	if minI != 4 || maxI == nil || *maxI != 4 {
		t.Fatalf("ValidateOrderLimits(int 4, int 2) = (%d, %v)", minI, maxI)
	}
	minInf, maxInf := ValidateOrderLimits(math.Inf(1), math.NaN())
	if minInf != 1 || maxInf != nil {
		t.Fatalf("ValidateOrderLimits(+Inf, NaN) = (%d, %v), want (1, nil)", minInf, maxInf)
	}
	minHuge, maxHuge := ValidateOrderLimits(float64(1e30), float64(1e30))
	if minHuge != math.MaxInt32 || maxHuge == nil || *maxHuge != math.MaxInt32 {
		t.Fatalf("ValidateOrderLimits(1e30, 1e30) = (%d, %v), want MaxInt32", minHuge, maxHuge)
	}
	minHugeInt, maxHugeInt := ValidateOrderLimits(math.MaxInt32+5, math.MaxInt32+10)
	if minHugeInt != math.MaxInt32 || maxHugeInt == nil || *maxHugeInt != math.MaxInt32 {
		t.Fatalf("ValidateOrderLimits(int > MaxInt32) = (%d, %v), want MaxInt32", minHugeInt, maxHugeInt)
	}

	oversizedData := "data:image/png;base64," + strings.Repeat("A", 3_000_010)
	if _, err := ValidatePaymentProofURL(oversizedData); err == nil {
		t.Fatal("oversized data URL must be rejected")
	}
	if _, err := ValidatePaymentProofURL("/storage/"); err == nil {
		t.Fatal("empty key after /storage/ strip must be rejected")
	}

	// 4. qrcode.go border default & over-capacity errors
	if svg, err := GenerateQRCodeSVG("ok", 0); err != nil || !strings.Contains(svg, "<svg") {
		t.Fatalf("GenerateQRCodeSVG(border=0) err=%v", err)
	}
	tooLong := strings.Repeat("Q", 3000)
	if _, err := GenerateQRCodeSVG(tooLong, 4); err == nil {
		t.Fatal("GenerateQRCodeSVG over-capacity payload must error")
	}
	if _, err := GenerateQRCodeDataURL(tooLong); err == nil {
		t.Fatal("GenerateQRCodeDataURL over-capacity payload must error")
	}
}
