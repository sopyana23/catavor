package middleware

import (
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

func TestJWTClaims_AuthTimeAndAbsoluteExpiryGuards(t *testing.T) {
	var nilClaims *JWTClaims
	if !nilClaims.GetAuthTime().IsZero() {
		t.Fatal("nil claims GetAuthTime must be zero")
	}
	if !nilClaims.GetAbsoluteExpiresAt().IsZero() {
		t.Fatal("nil claims GetAbsoluteExpiresAt must be zero")
	}
	if nilClaims.IsAbsoluteExpired() {
		t.Fatal("nil claims IsAbsoluteExpired must be false")
	}

	tAuth := time.Date(2026, 12, 8, 10, 0, 0, 0, time.UTC)
	tIat := time.Date(2026, 12, 8, 10, 5, 0, 0, time.UTC)

	withAuthAt := &JWTClaims{
		AuthAt:           jwt.NewNumericDate(tAuth),
		RegisteredClaims: jwt.RegisteredClaims{IssuedAt: jwt.NewNumericDate(tIat)},
	}
	if !withAuthAt.GetAuthTime().Equal(tAuth) {
		t.Fatalf("expected explicit AuthAt %v, got %v", tAuth, withAuthAt.GetAuthTime())
	}

	fallbackIat := &JWTClaims{
		RegisteredClaims: jwt.RegisteredClaims{IssuedAt: jwt.NewNumericDate(tIat)},
	}
	if !fallbackIat.GetAuthTime().Equal(tIat) {
		t.Fatalf("expected IssuedAt fallback %v, got %v", tIat, fallbackIat.GetAuthTime())
	}

	emptyClaims := &JWTClaims{}
	if !emptyClaims.GetAuthTime().IsZero() {
		t.Fatalf("expected zero time for empty claims, got %v", emptyClaims.GetAuthTime())
	}
	if emptyClaims.IsAbsoluteExpired() {
		t.Fatal("claims without AbsoluteExpiresAt must not report expired")
	}

	past := time.Now().UTC().Add(-1 * time.Minute)
	future := time.Now().UTC().Add(30 * time.Minute)
	expiredClaims := &JWTClaims{AbsoluteExpiresAt: jwt.NewNumericDate(past)}
	activeClaims := &JWTClaims{AbsoluteExpiresAt: jwt.NewNumericDate(future)}
	if !expiredClaims.IsAbsoluteExpired() {
		t.Fatal("past AbsoluteExpiresAt must be expired")
	}
	if activeClaims.IsAbsoluteExpired() {
		t.Fatal("future AbsoluteExpiresAt must not be expired")
	}
	if !activeClaims.GetAbsoluteExpiresAt().Equal(future.Truncate(time.Second)) {
		t.Fatalf("unexpected GetAbsoluteExpiresAt: %v", activeClaims.GetAbsoluteExpiresAt())
	}
}

func TestNormalizeUploadCategory_PrivilegeBoundariesAndAliases(t *testing.T) {
	cases := []struct {
		raw           string
		isSupportPath bool
		isStaff       bool
		wantCat       string
		wantPlatform  bool
	}{
		{"", true, false, "support", false},
		{"", false, false, "products", false},
		{"rekber", false, true, "platform_partners", true},
		{"platform_branding", false, true, "platform_branding", true},
		{"qris", false, true, "platform_payments", true},
		// Critical privilege boundary: "payment" maps to platform_payments ONLY for staff, billing for merchants
		{"payment", false, true, "platform_payments", true},
		{"payment", false, false, "billing", false},
		{"logo", false, false, "branding", false},
		{"articles", false, true, "articles", true},
		{"screenshots", false, false, "support", false},
		{"proof", false, false, "billing", false},
		{"unknown-category", false, false, "products", false},
	}

	for _, tc := range cases {
		cat, isPlat := NormalizeUploadCategory(tc.raw, tc.isSupportPath, tc.isStaff)
		if cat != tc.wantCat || isPlat != tc.wantPlatform {
			t.Fatalf("NormalizeUploadCategory(%q, support=%v, staff=%v) = (%q, %v), want (%q, %v)",
				tc.raw, tc.isSupportPath, tc.isStaff, cat, isPlat, tc.wantCat, tc.wantPlatform)
		}
	}
}
