package security

import (
	"strings"
	"testing"
)

func TestTelegramBotTokenCryptoRoundTripMaskAndTamperRejection(t *testing.T) {
	key := "unit-test-mfa-master-key-32bytes!!"
	token := "7412895512:AAH9kL8pQ3rS7tUvW2xYz1234567890a9F2"

	if err := ValidateTelegramBotTokenFormat(token); err != nil {
		t.Fatalf("expected valid token, got error: %v", err)
	}
	for _, bad := range []string{"", "invalid-no-colon", "abc:12345678901234567890123456", "1234:short"} {
		if err := ValidateTelegramBotTokenFormat(bad); err == nil {
			t.Errorf("expected invalid format error for %q", bad)
		}
	}

	enc, masked, fp, err := SealTelegramBotToken(key, token)
	if err != nil {
		t.Fatalf("SealTelegramBotToken failed: %v", err)
	}
	if !strings.HasPrefix(enc, "tgv1:") {
		t.Fatalf("expected tgv1: prefix, got %q", enc)
	}
	if strings.Contains(enc, "AAH9kL8p") || strings.Contains(masked, "AAH9kL8p") {
		t.Fatalf("plaintext secret leaked in enc=%q or masked=%q", enc, masked)
	}
	if masked != "7412895512:***a9F2" {
		t.Fatalf("unexpected mask: got %q, want %q", masked, "7412895512:***a9F2")
	}
	if len(fp) != 64 {
		t.Fatalf("expected 64-hex fingerprint, got len=%d", len(fp))
	}

	plain, err := OpenTelegramBotToken(key, enc)
	if err != nil {
		t.Fatalf("OpenTelegramBotToken failed: %v", err)
	}
	if plain != token {
		t.Fatalf("round-trip mismatch: got %q, want %q", plain, token)
	}

	// Wrong key must fail GCM authentication
	if _, err := OpenTelegramBotToken("wrong-key-material", enc); err == nil {
		t.Fatal("expected decryption failure with wrong key")
	}

	// Tampered ciphertext must fail GCM authentication
	tampered := enc[:len(enc)-2] + "ZZ"
	if _, err := OpenTelegramBotToken(key, tampered); err == nil {
		t.Fatal("expected decryption failure on tampered ciphertext")
	}

	// Fingerprint is deterministic for duplicate prevention
	fp2 := FingerprintTelegramBotToken(key, "  "+token+"  ")
	if fp != fp2 {
		t.Fatalf("fingerprint not deterministic: %q != %q", fp, fp2)
	}
}
