package security

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"regexp"
	"strings"

	"golang.org/x/crypto/hkdf"
)

const (
	telegramAEADPrefix     = "tgv1:"
	telegramAEADSalt       = "catavor-tg-aead-salt-v1"
	telegramAEADInfo       = "catavor-telegram-bot-token-v1"
	telegramAEADAAD        = "catavor-tg-bot-v1"
	telegramFallbackKeyMat = "catavor-tg-dev-fallback-key-v1"
)

var (
	telegramBotTokenFormatRe = regexp.MustCompile(`^[0-9]{5,16}:[A-Za-z0-9_-]{20,100}$`)
	// ErrInvalidTelegramBotToken indicates a malformed Telegram BotFather token.
	ErrInvalidTelegramBotToken = errors.New("telegram: format token bot tidak valid (contoh: 123456789:ABCdef...)")
	// ErrTelegramTokenDecrypt indicates ciphertext authentication or decoding failure.
	ErrTelegramTokenDecrypt = errors.New("telegram: gagal mendekripsi token bot (kunci tidak cocok atau data rusak)")
)

// ResolveTelegramKeyMaterial picks the encryption key material for Telegram bot tokens
// using MFA_ENCRYPTION_KEY when present, falling back to JWT_SECRET, or a deterministic
// test fallback when both are blank in unit tests.
func ResolveTelegramKeyMaterial(mfaKey, jwtSecret string) string {
	if k := strings.TrimSpace(mfaKey); k != "" {
		return k
	}
	if k := strings.TrimSpace(jwtSecret); k != "" {
		return k
	}
	return telegramFallbackKeyMat
}

// ValidateTelegramBotTokenFormat verifies that raw matches BotFather's `<bot_id>:<secret>` structure.
func ValidateTelegramBotTokenFormat(raw string) error {
	cleaned := strings.TrimSpace(raw)
	if !telegramBotTokenFormatRe.MatchString(cleaned) {
		return ErrInvalidTelegramBotToken
	}
	return nil
}

// MaskTelegramBotToken produces a display-safe masked token that hides the secret segment.
func MaskTelegramBotToken(raw string) string {
	cleaned := strings.TrimSpace(raw)
	if cleaned == "" {
		return "***"
	}
	prefix := ""
	secret := cleaned
	if idx := strings.IndexByte(cleaned, ':'); idx > 0 {
		prefix = cleaned[:idx]
		if len(prefix) > 10 {
			prefix = prefix[:10]
		}
		secret = cleaned[idx+1:]
	} else if len(cleaned) > 6 {
		prefix = cleaned[:4]
		secret = cleaned[4:]
	}
	tail := ""
	if len(secret) >= 4 {
		tail = secret[len(secret)-4:]
	}
	if prefix != "" {
		return prefix + ":***" + tail
	}
	return "***" + tail
}

// FingerprintTelegramBotToken computes a deterministic keyed HMAC-SHA256 hex digest
// for unique-token enforcement without storing plaintext tokens.
func FingerprintTelegramBotToken(keyMaterial, raw string) string {
	mat := ResolveTelegramKeyMaterial(keyMaterial, "")
	mac := hmac.New(sha256.New, deriveKey("catavor-tg-bot-fp-v1|"+mat))
	mac.Write([]byte(strings.TrimSpace(raw)))
	return hex.EncodeToString(mac.Sum(nil))
}

func deriveTelegramAEADKey(keyMaterial string) ([]byte, error) {
	mat := ResolveTelegramKeyMaterial(keyMaterial, "")
	r := hkdf.New(sha256.New, []byte(mat), []byte(telegramAEADSalt), []byte(telegramAEADInfo))
	key := make([]byte, 32)
	if _, err := io.ReadFull(r, key); err != nil {
		return nil, err
	}
	return key, nil
}

// SealTelegramBotToken encrypts a Telegram bot token with AES-256-GCM (HKDF-SHA256 key)
// and returns the sealed ciphertext, display mask, and uniqueness fingerprint.
func SealTelegramBotToken(keyMaterial, plaintext string) (encrypted, masked, fingerprint string, err error) {
	cleaned := strings.TrimSpace(plaintext)
	if cleaned == "" {
		return "", "", "", ErrInvalidTelegramBotToken
	}
	key, err := deriveTelegramAEADKey(keyMaterial)
	if err != nil {
		return "", "", "", err
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return "", "", "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", "", "", err
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return "", "", "", err
	}
	sealed := gcm.Seal(nonce, nonce, []byte(cleaned), []byte(telegramAEADAAD))
	return telegramAEADPrefix + base64Std.EncodeToString(sealed),
		MaskTelegramBotToken(cleaned),
		FingerprintTelegramBotToken(keyMaterial, cleaned),
		nil
}

// OpenTelegramBotToken decrypts a sealed "tgv1:..." Telegram bot token and verifies the GCM tag.
func OpenTelegramBotToken(keyMaterial, stored string) (string, error) {
	raw, ok := strings.CutPrefix(strings.TrimSpace(stored), telegramAEADPrefix)
	if !ok || raw == "" {
		return "", ErrTelegramTokenDecrypt
	}
	sealed, err := base64Std.DecodeString(raw)
	if err != nil {
		return "", ErrTelegramTokenDecrypt
	}
	key, err := deriveTelegramAEADKey(keyMaterial)
	if err != nil {
		return "", ErrTelegramTokenDecrypt
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return "", ErrTelegramTokenDecrypt
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", ErrTelegramTokenDecrypt
	}
	if len(sealed) < gcm.NonceSize() {
		return "", ErrTelegramTokenDecrypt
	}
	nonce, ciphertext := sealed[:gcm.NonceSize()], sealed[gcm.NonceSize():]
	plain, err := gcm.Open(nil, nonce, ciphertext, []byte(telegramAEADAAD))
	if err != nil {
		return "", ErrTelegramTokenDecrypt
	}
	return string(plain), nil
}
