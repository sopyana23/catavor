package handlers

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/models"

	"github.com/google/uuid"
)

const (
	googleReauthTokenPrefix = "greauth_"
	googleReauthRedisPrefix = "google_reauth_once:"
	googleReauthTokenTTL    = 5 * time.Minute
)

type memGoogleReauthEntry struct {
	binding   string
	expiresAt int64
}

var (
	memGoogleReauthMu    sync.Mutex
	memGoogleReauthStore = make(map[string]memGoogleReauthEntry)
)

func resolveGoogleReauthSecret(cfg *config.Config) string {
	if cfg != nil && strings.TrimSpace(cfg.JWTSecret) != "" {
		return strings.TrimSpace(cfg.JWTSecret)
	}
	return strings.TrimSpace(os.Getenv("JWT_SECRET"))
}

func sweepExpiredMemGoogleReauthLocked(nowUnix int64) {
	for k, v := range memGoogleReauthStore {
		if nowUnix > v.expiresAt {
			delete(memGoogleReauthStore, k)
		}
	}
}

func buildGoogleReauthBinding(user *models.User, email string) string {
	return fmt.Sprintf("%d|%s|%d", user.ID, strings.ToLower(strings.TrimSpace(email)), user.TokenVersion)
}

// IssueGoogleReauthToken menerbitkan token step-up sekali pakai berumur singkat (5 menit)
// setelah pemilik akun SSO berhasil memverifikasi ulang identitas Google-nya.
func IssueGoogleReauthToken(cfg *config.Config, user *models.User) (string, int, error) {
	if user == nil || user.ID == 0 || strings.TrimSpace(user.Email) == "" {
		return "", 0, errors.New("google reauth: pengguna tidak valid")
	}
	secret := resolveGoogleReauthSecret(cfg)
	if secret == "" {
		return "", 0, errors.New("google reauth: secret belum terkonfigurasi")
	}

	now := time.Now().UTC()
	expUnix := now.Add(googleReauthTokenTTL).Unix()
	nonce := strings.ReplaceAll(uuid.New().String(), "-", "")
	cleanEmail := strings.ToLower(strings.TrimSpace(user.Email))
	payload := fmt.Sprintf("%d|%s|%d|%s|%d", user.ID, cleanEmail, user.TokenVersion, nonce, expUnix)
	payloadB64 := base64.RawURLEncoding.EncodeToString([]byte(payload))

	mac := hmac.New(sha256.New, []byte("catavor-google-reauth-v1|"+secret))
	mac.Write([]byte(payloadB64))
	sig := hex.EncodeToString(mac.Sum(nil))

	binding := buildGoogleReauthBinding(user, cleanEmail)
	redisKey := googleReauthRedisPrefix + nonce
	if err := database.SetExpiringKey(context.Background(), redisKey, binding, googleReauthTokenTTL); err != nil {
		// Fallback aman untuk unit test / lingkungan tanpa Redis aktif.
		memGoogleReauthMu.Lock()
		sweepExpiredMemGoogleReauthLocked(now.Unix())
		memGoogleReauthStore[nonce] = memGoogleReauthEntry{
			binding:   binding,
			expiresAt: expUnix,
		}
		memGoogleReauthMu.Unlock()
	}

	return googleReauthTokenPrefix + payloadB64 + "." + sig, int(googleReauthTokenTTL.Seconds()), nil
}

func parseAndVerifyGoogleReauthToken(cfg *config.Config, user *models.User, rawToken string) (nonce string, expectedBinding string, ok bool) {
	if user == nil || user.ID == 0 {
		return "", "", false
	}
	trimmed := strings.TrimSpace(rawToken)
	raw, hasPrefix := strings.CutPrefix(trimmed, googleReauthTokenPrefix)
	if !hasPrefix {
		return "", "", false
	}
	parts := strings.Split(raw, ".")
	if len(parts) != 2 || parts[0] == "" || parts[1] == "" {
		return "", "", false
	}
	secret := resolveGoogleReauthSecret(cfg)
	if secret == "" {
		return "", "", false
	}

	mac := hmac.New(sha256.New, []byte("catavor-google-reauth-v1|"+secret))
	mac.Write([]byte(parts[0]))
	expectedSig := hex.EncodeToString(mac.Sum(nil))
	if subtle.ConstantTimeCompare([]byte(strings.ToLower(parts[1])), []byte(expectedSig)) != 1 {
		return "", "", false
	}

	decoded, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return "", "", false
	}
	fields := strings.Split(string(decoded), "|")
	if len(fields) != 5 {
		return "", "", false
	}

	tokUID, errUID := strconv.ParseUint(fields[0], 10, 64)
	tokEmail := fields[1]
	tokVer, errVer := strconv.Atoi(fields[2])
	tokNonce := fields[3]
	tokExp, errExp := strconv.ParseInt(fields[4], 10, 64)
	if errUID != nil || errVer != nil || errExp != nil || tokNonce == "" {
		return "", "", false
	}
	if uint(tokUID) != user.ID || tokVer != user.TokenVersion {
		return "", "", false
	}
	if !strings.EqualFold(tokEmail, strings.TrimSpace(user.Email)) {
		return "", "", false
	}
	if time.Now().UTC().Unix() > tokExp {
		return "", "", false
	}

	return tokNonce, buildGoogleReauthBinding(user, user.Email), true
}

// PeekGoogleReauthToken memvalidasi tanda tangan, masa berlaku, dan keberadaan nonce
// tanpa menghabiskannya terlebih dahulu (agar typo input lain tidak menghanguskan token).
func PeekGoogleReauthToken(cfg *config.Config, user *models.User, rawToken string) bool {
	nonce, expectedBinding, ok := parseAndVerifyGoogleReauthToken(cfg, user, rawToken)
	if !ok {
		return false
	}
	if database.IsRedisAvailable() {
		return database.HasExpiringKey(context.Background(), googleReauthRedisPrefix+nonce)
	}
	memGoogleReauthMu.Lock()
	defer memGoogleReauthMu.Unlock()
	nowUnix := time.Now().UTC().Unix()
	sweepExpiredMemGoogleReauthLocked(nowUnix)
	entry, exists := memGoogleReauthStore[nonce]
	return exists && nowUnix <= entry.expiresAt && entry.binding == expectedBinding
}

// ConsumeGoogleReauthToken memvalidasi dan menghapus nonce secara atomik (strictly single-use).
func ConsumeGoogleReauthToken(cfg *config.Config, user *models.User, rawToken string) bool {
	nonce, expectedBinding, ok := parseAndVerifyGoogleReauthToken(cfg, user, rawToken)
	if !ok {
		return false
	}
	if database.IsRedisAvailable() {
		val, found, err := database.GetAndDeleteKey(context.Background(), googleReauthRedisPrefix+nonce)
		if err != nil || !found {
			return false
		}
		return val == expectedBinding
	}
	memGoogleReauthMu.Lock()
	defer memGoogleReauthMu.Unlock()
	nowUnix := time.Now().UTC().Unix()
	sweepExpiredMemGoogleReauthLocked(nowUnix)
	entry, exists := memGoogleReauthStore[nonce]
	if !exists {
		return false
	}
	delete(memGoogleReauthStore, nonce)
	return nowUnix <= entry.expiresAt && entry.binding == expectedBinding
}
