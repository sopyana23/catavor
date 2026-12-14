package handlers

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"

	"regexp"
	"strconv"
	"strings"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/mfa"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"
	"catavor-backend/internal/storage"

	"github.com/go-playground/validator/v10"
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"github.com/rs/zerolog/log"
	"gorm.io/datatypes"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var validate = validator.New()

type LoginRequest struct {
	Email     string `json:"email" validate:"required,email,max=254"`
	Password  string `json:"password" validate:"required,max=72"`
	StoreSlug string `json:"store_slug"`
	Portal    string `json:"portal"`
}

type RegisterRequest struct {
	Name                    string  `json:"name"`
	Email                   string  `json:"email"`
	Password                string  `json:"password"`
	VerificationToken       string  `json:"verification_token"`
	GoogleRegistrationToken string  `json:"google_registration_token,omitempty"`
	Credential              string  `json:"credential,omitempty"`
	IDToken                 string  `json:"id_token,omitempty"`
	Token                   string  `json:"token,omitempty"`
	StoreSlug               string  `json:"store_slug"`
	Slug                    string  `json:"slug"`
	StoreName               string  `json:"store_name"`
	StoreTitle              string  `json:"store_title"`
	GoogleID                string  `json:"google_id"`
	Avatar                  string  `json:"avatar"`
	Plan                    string  `json:"plan"`
	BillingCycle            string  `json:"billing_cycle"`
	PaymentMethod           string  `json:"payment_method"`
	PaymentMode             string  `json:"payment_mode"`
	PaymentStatus           string  `json:"payment_status"`
	PaymentProofURL         string  `json:"payment_proof_url"`
	PaymentNote             string  `json:"payment_note"`
	SenderAccountName       string  `json:"sender_account_name"`
	SenderPhone             string  `json:"sender_phone"`
	CouponCode              string  `json:"coupon_code"`
	AmountPaid              float64 `json:"amount_paid"`
	WhatsappNumber          string  `json:"whatsapp_number"`
	RegistrationTimezone    string  `json:"registration_timezone"`
	Timezone                string  `json:"timezone"`
	WebsiteHP               string  `json:"website_hp,omitempty"` // Anti-bot honeypot field
}

type CheckEmailRequest struct {
	Email string `json:"email"`
}

type SendRegistrationOTPRequest struct {
	Email     string `json:"email"`
	Name      string `json:"name"`
	WebsiteHP string `json:"website_hp,omitempty"` // Anti-bot honeypot field
}

type VerifyRegistrationOTPRequest struct {
	Email string `json:"email"`
	OTP   string `json:"otp"`
}

type ForgotPasswordRequest struct {
	Email string `json:"email"`
}

type ForgotPasswordResetRequest struct {
	Email           string `json:"email"`
	OTP             string `json:"otp"`
	NewPassword     string `json:"new_password"`
	Password        string `json:"password"`
	ConfirmPassword string `json:"confirm_password"`
	MFACode         string `json:"mfa_code,omitempty"`
	Code            string `json:"code,omitempty"`
	FactorType      string `json:"factor_type,omitempty"`
}

type GoogleAuthRequest struct {
	Email      string `json:"email"`
	Name       string `json:"name"`
	GoogleID   string `json:"google_id"`
	Avatar     string `json:"avatar"`
	Credential string `json:"credential"`
	IDToken    string `json:"id_token"`
	Token      string `json:"token"`
	Portal     string `json:"portal"`
	StoreName  string `json:"store_name"`
	StoreSlug  string `json:"store_slug"`
	Plan       string `json:"plan"`
	Timezone   string `json:"timezone"`
}

type UpdateProfileRequest struct {
	Name              string `json:"name"`
	Email             string `json:"email"`
	NewEmailToken     string `json:"new_email_token,omitempty"`
	NewEmailOTP       string `json:"new_email_otp,omitempty"`
	CurrentPassword   string `json:"current_password"`
	Password          string `json:"password"`
	ConfirmPassword   string `json:"confirm_password"`
	OTP               string `json:"otp"`
	MFACode           string `json:"mfa_code"`
	Code              string `json:"code"`
	FactorType        string `json:"factor_type"`
	GoogleReauthToken string `json:"google_reauth_token,omitempty"`
}

type StoreSummary struct {
	ID                 uint   `json:"id"`
	Slug               string `json:"slug"`
	StoreTitle         string `json:"store_title"`
	StoreSlogan        string `json:"store_slogan"`
	StoreTheme         string `json:"store_theme"`
	StoreLogoURL       string `json:"store_logo_url"`
	StoreCoverURL      string `json:"store_cover_url"`
	StoreCoverPosition string `json:"store_cover_position"`
	Plan               string `json:"plan"`
	PaymentStatus      string `json:"payment_status"`
	WhatsappNumber     string `json:"whatsapp_number"`
	Timezone           string `json:"timezone"`
	ItemCount          int64  `json:"item_count"`
	DormancyStatus     string `json:"dormancy_status,omitempty"`
	SuspensionReason   string `json:"suspension_reason,omitempty"`
	IsSuspended        bool   `json:"is_suspended"`
	IsBlacklisted      bool   `json:"is_blacklisted"`
}

// preloadUserStores memuat relasi Stores dengan urutan yang DETERMINISTIK.
//
// Tanpa ORDER BY, Postgres/GORM mengembalikan baris dalam urutan fisik yang
// tidak dijamin. Kode pemanggil memakai Stores[0] sebagai toko default saat
// login, sehingga urutan acak membuat pengguna dengan beberapa toko bisa
// mendarat di toko yang salah (pernah teramati: toko blacklisted jadi default).
//
// Urutan: toko non-suspended & non-blacklisted lebih dulu, lalu toko aktif,
// lalu id terkecil. Hasilnya stabil dan toko yang bisa dipakai selalu menang.
func preloadUserStores(q *gorm.DB) *gorm.DB {
	return q.Preload("Stores", func(db *gorm.DB) *gorm.DB {
		return db.Order("is_blacklisted ASC, is_suspended ASC, id ASC")
	})
}

func sessionStore(user *models.User, selectedID uint) *models.Store {
	for i := range user.Stores {
		if user.Stores[i].ID == selectedID {
			return &user.Stores[i]
		}
	}
	if user.Store != nil && user.Store.ID == selectedID {
		return user.Store
	}
	return nil
}

// buildStoreSummaries menyusun ringkasan toko untuk respons autentikasi.
func buildStoreSummaries(db *gorm.DB, stores []models.Store, singleStore *models.Store, targetSlug string) ([]StoreSummary, StoreSummary) {
	var list []StoreSummary
	for _, s := range stores {
		if s.DormancyStatus == "banned" || s.IsBlacklisted {
			continue
		}
		theme := s.StoreTheme
		if theme == "" {
			theme = "navy"
		}
		var itemCount int64
		db.Model(&models.Product{}).Where("store_id = ?", s.ID).Count(&itemCount)
		_, sTz := services.ResolveStoreLocation(&s)

		list = append(list, StoreSummary{
			ID:                 s.ID,
			Slug:               s.Slug,
			StoreTitle:         s.StoreTitle,
			StoreSlogan:        s.StoreSlogan,
			StoreTheme:         theme,
			StoreLogoURL:       s.StoreLogoURL,
			StoreCoverURL:      s.StoreCoverURL,
			StoreCoverPosition: sanitizeStoreCoverPosition(s.StoreCoverPosition),
			Plan:               s.Plan,
			PaymentStatus:      s.PaymentStatus,
			WhatsappNumber:     s.WhatsappNumber,
			Timezone:           sTz,
			ItemCount:          itemCount,
			DormancyStatus:     s.DormancyStatus,
			SuspensionReason:   s.SuspensionReason,
			IsSuspended:        s.IsSuspended || s.DormancyStatus == "suspended",
			IsBlacklisted:      s.IsBlacklisted,
		})
	}
	if len(list) == 0 && singleStore != nil && singleStore.DormancyStatus != "banned" && !singleStore.IsBlacklisted {
		theme := singleStore.StoreTheme
		if theme == "" {
			theme = "navy"
		}
		var itemCount int64
		db.Model(&models.Product{}).Where("store_id = ?", singleStore.ID).Count(&itemCount)
		_, sTz := services.ResolveStoreLocation(singleStore)

		summary := StoreSummary{
			ID:                 singleStore.ID,
			Slug:               singleStore.Slug,
			StoreTitle:         singleStore.StoreTitle,
			StoreSlogan:        singleStore.StoreSlogan,
			StoreTheme:         theme,
			StoreLogoURL:       singleStore.StoreLogoURL,
			StoreCoverURL:      singleStore.StoreCoverURL,
			StoreCoverPosition: sanitizeStoreCoverPosition(singleStore.StoreCoverPosition),
			Plan:               singleStore.Plan,
			PaymentStatus:      singleStore.PaymentStatus,
			WhatsappNumber:     singleStore.WhatsappNumber,
			Timezone:           sTz,
			ItemCount:          itemCount,
			DormancyStatus:     singleStore.DormancyStatus,
			SuspensionReason:   singleStore.SuspensionReason,
			IsSuspended:        singleStore.IsSuspended || singleStore.DormancyStatus == "suspended",
			IsBlacklisted:      singleStore.IsBlacklisted,
		}
		list = append(list, summary)
		return list, summary
	}

	if len(list) > 0 {
		if targetSlug != "" {
			for _, item := range list {
				if strings.EqualFold(item.Slug, targetSlug) {
					return list, item
				}
			}
		}
		return list, list[0]
	}

	return list, StoreSummary{StoreTheme: "navy"}
}

type GoogleCredentialVerifier func(credentialStr string, expectedClientID string) (email, name, googleID, avatar string, err error)

type AuthHandler struct {
	cfg            *config.Config
	db             *gorm.DB
	storage        storage.StorageService
	googleVerifier GoogleCredentialVerifier
}

const googleRegCookieName = "catavor_google_reg"
const googleRegTokenTTL = 30 * time.Minute

// IssueGoogleRegistrationToken menerbitkan bukti HMAC-SHA256 berumur 30 menit bahwa
// GoogleAuth baru saja memverifikasi kepemilikan email + googleID secara kriptografis.
func (h *AuthHandler) IssueGoogleRegistrationToken(email, googleID string) (string, error) {
	cleanEmail := strings.ToLower(strings.TrimSpace(email))
	cleanGID := strings.TrimSpace(googleID)
	secret := ""
	if h.cfg != nil {
		secret = strings.TrimSpace(h.cfg.JWTSecret)
	}
	if cleanEmail == "" || cleanGID == "" || secret == "" {
		return "", errors.New("google registration token: parameter tidak lengkap")
	}
	exp := time.Now().UTC().Add(googleRegTokenTTL).Unix()
	payload := fmt.Sprintf("%s|%s|%d", cleanEmail, cleanGID, exp)
	payloadB64 := base64.RawURLEncoding.EncodeToString([]byte(payload))
	mac := hmac.New(sha256.New, []byte("catavor-google-reg-v1|"+secret))
	mac.Write([]byte(payloadB64))
	sig := hex.EncodeToString(mac.Sum(nil))
	return "grt_" + payloadB64 + "." + sig, nil
}

func (h *AuthHandler) verifyGoogleRegistrationToken(rawToken, expectedEmail, expectedGoogleID string) (string, bool) {
	trimmed := strings.TrimSpace(rawToken)
	raw, ok := strings.CutPrefix(trimmed, "grt_")
	if !ok {
		return "", false
	}
	parts := strings.Split(raw, ".")
	if len(parts) != 2 || parts[0] == "" || parts[1] == "" {
		return "", false
	}
	secret := ""
	if h.cfg != nil {
		secret = strings.TrimSpace(h.cfg.JWTSecret)
	}
	if secret == "" {
		return "", false
	}
	mac := hmac.New(sha256.New, []byte("catavor-google-reg-v1|"+secret))
	mac.Write([]byte(parts[0]))
	expectedSig := hex.EncodeToString(mac.Sum(nil))
	if subtle.ConstantTimeCompare([]byte(strings.ToLower(parts[1])), []byte(expectedSig)) != 1 {
		return "", false
	}
	decoded, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return "", false
	}
	fields := strings.Split(string(decoded), "|")
	if len(fields) != 3 {
		return "", false
	}
	tokEmail, tokGID, expStr := fields[0], fields[1], fields[2]
	expUnix, err := strconv.ParseInt(expStr, 10, 64)
	if err != nil || time.Now().UTC().Unix() > expUnix {
		return "", false
	}
	if !strings.EqualFold(tokEmail, strings.TrimSpace(expectedEmail)) {
		return "", false
	}
	if strings.TrimSpace(expectedGoogleID) != "" && tokGID != strings.TrimSpace(expectedGoogleID) {
		return "", false
	}
	return tokGID, tokGID != ""
}

func setGoogleRegCookie(c *fiber.Ctx, cfg *config.Config, token string) {
	if token == "" {
		return
	}
	secure := c.Secure() || (cfg != nil && cfg.AppEnv != "local" && cfg.AppEnv != "development" && cfg.AppEnv != "")
	c.Cookie(&fiber.Cookie{
		Name:     googleRegCookieName,
		Value:    token,
		Path:     "/",
		HTTPOnly: true,
		Secure:   secure,
		SameSite: "Lax",
		Expires:  time.Now().UTC().Add(googleRegTokenTTL),
	})
}

func clearGoogleRegCookie(c *fiber.Ctx, cfg *config.Config) {
	secure := c.Secure() || (cfg != nil && cfg.AppEnv != "local" && cfg.AppEnv != "development" && cfg.AppEnv != "")
	c.Cookie(&fiber.Cookie{
		Name:     googleRegCookieName,
		Value:    "",
		Path:     "/",
		HTTPOnly: true,
		Secure:   secure,
		SameSite: "Lax",
		MaxAge:   -1,
		Expires:  time.Unix(0, 0),
	})
}

func NewAuthHandler(cfg *config.Config, db *gorm.DB, strg ...storage.StorageService) *AuthHandler {
	h := &AuthHandler{
		cfg:            cfg,
		db:             db,
		googleVerifier: verifyGoogleCredential,
	}
	if len(strg) > 0 {
		h.storage = strg[0]
	}
	return h
}

// evaluateMFASessionGate mengevaluasi satu kebijakan MFA berbasis role untuk
// seluruh jalur penerbitan sesi. Mengembalikan allowSession=true HANYA jika
// sesi penuh boleh diterbitkan langsung tanpa faktor kedua. Bila false, respons
// HTTP yang sesuai (challenge 200, wajib setup 403, lockout 429, atau fail-closed 503)
// sudah ditulis ke c tanpa pernah menerbitkan token sesi maupun cookie.
func (h *AuthHandler) evaluateMFASessionGate(
	c *fiber.Ctx,
	user *models.User,
	method string,
	targetSlug string,
	storeList []StoreSummary,
	activeStore StoreSummary,
) (bool, error) {
	now := time.Now().UTC()
	mfaEnabled := h.cfg != nil && h.cfg.MFAEnabled
	var keyMat, jwtSecret string
	if h.cfg != nil {
		keyMat = h.cfg.MFAEncryptionKey
		jwtSecret = h.cfg.JWTSecret
	}

	gate := mfa.EvaluateLoginGate(h.db, user, mfaEnabled, keyMat, jwtSecret, now, targetSlug)
	switch gate.Action {
	case mfa.GateAllowSession:
		return true, nil

	case mfa.GateRequireChallenge:
		logAuthEvent(h.db, c, "AUTH_MFA_CHALLENGE", "Kredensial tahap pertama valid, menunggu faktor kedua", user, map[string]interface{}{
			"jti":    gate.JTI,
			"method": method,
		})
		return false, c.JSON(fiber.Map{
			"success":                  true,
			"mfa_required":             true,
			"requires_2fa":             true,
			"message":                  "Masukkan kode 6 digit dari aplikasi authenticator Anda.",
			"challenge":                gate.Token,
			"challenge_expires_at":     gate.ExpiresAt,
			"factors":                  []string{mfa.FactorTOTP, mfa.FactorBackupCode},
			"is_password_changed":      user.IsPasswordChanged,
			"has_custom_password":      user.HasCustomPassword,
			"active_store":             activeStore,
			"stores_count":             len(storeList),
			"requires_store_selection": activeStore.ID == 0 && len(storeList) > 0,
		})

	case mfa.GateRequireSetup:
		logAuthEvent(h.db, c, "AUTH_MFA_SETUP_REQUIRED", "Login staf platform ditahan: wajib menyelesaikan pendaftaran MFA", user, map[string]interface{}{
			"jti":    gate.JTI,
			"method": method,
			"role":   user.PlatformRole,
		})
		// Kredensial tahap pertama valid, tetapi sesi penuh & cookie TIDAK diterbitkan.
		// Klien hanya memperoleh setup_token berumur pendek yang terbatas pada /api/auth/mfa/*.
		return false, c.Status(fiber.StatusOK).JSON(fiber.Map{
			"success":            true,
			"code":               "MFA_SETUP_REQUIRED",
			"mfa_setup_required": true,
			"requires_2fa_setup": true,
			"setup_token":        gate.Token,
			"setup_expires_at":   gate.ExpiresAt,
			"message":            "Seluruh staf pengelola platform wajib mengaktifkan verifikasi dua langkah (MFA) sebelum dapat mengakses sistem.",
		})

	case mfa.GateRejectLocked:
		logAuthEvent(h.db, c, "AUTH_MFA_LOCKED", "Autentikasi ditolak: faktor kedua sementara dikunci", user, map[string]interface{}{
			"method": method,
		})
		return false, c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
			"success": false,
			"code":    "MFA_LOCKED",
			"message": "Terlalu banyak percobaan faktor kedua yang salah. Akun sementara dikunci.",
		})

	default:
		log.Error().Err(gate.Err).Uint("user_id", user.ID).Str("method", method).Msg("mfa: gate fail-closed")
		return false, c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"code":    "MFA_SERVICE_UNAVAILABLE",
			"message": "Layanan verifikasi keamanan sedang tidak dapat memproses permintaan ini.",
		})
	}
}

// mintDurableSession membuat JWT sesi penuh dan menyimpannya ke tabel user_sessions
// secara sinkron sebelum token/cookie dikembalikan ke klien (fail-closed pada error DB).
func (h *AuthHandler) mintDurableSession(c *fiber.Ctx, user *models.User, store *models.Store, opts middleware.TokenOptions) (string, string, time.Time, error) {
	if h.db == nil || h.cfg == nil {
		return "", "", time.Time{}, services.ErrSessionStorageUnavailable
	}
	token, tokenID, expiresAt, err := middleware.GenerateTokenWithOptions(user, store, h.cfg, opts)
	if err != nil {
		return "", "", time.Time{}, err
	}
	if _, err := services.CreateDurableUserSession(h.db, user.ID, tokenID, expiresAt, c.IP(), c.Get("User-Agent")); err != nil {
		return "", "", time.Time{}, err
	}
	middleware.RegisterSessionFingerprint(tokenID, c.IP(), c.Get("User-Agent"))
	return token, tokenID, expiresAt, nil
}

func (h *AuthHandler) Login(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var req LoginRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data login tidak valid.",
		})
	}

	if err := validate.Struct(req); err != nil {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Email dan password wajib diisi.",
		})
	}

	cleanedEmail := strings.ToLower(strings.TrimSpace(req.Email))

	// Security Defense: Check if account is temporarily locked due to excessive failed attempts
	isLocked, remaining := database.IsAccountLoginLocked(cleanedEmail)
	if isLocked {
		mins := int(remaining.Minutes()) + 1
		return c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
			"success": false,
			"code":    "ACCOUNT_LOCKED",
			"message": fmt.Sprintf("Akun Anda sementara dikunci karena terlalu banyak percobaan salah. Harap coba lagi dalam %d menit.", mins),
		})
	}

	var user models.User
	if err := preloadUserStores(h.db.Preload("Store")).Where("LOWER(email) = ?", cleanedEmail).First(&user).Error; err != nil {
		_, _ = database.RecordLoginFailure(cleanedEmail)
		// N-35: login gagal untuk email yang tidak terdaftar. Email TIDAK
		// dimasukkan sebagai aktor (tidak ada user), hanya ke Changes agar
		// pola enumerasi/brute force terlihat di audit log.
		logAuthEvent(h.db, c, "AUTH_LOGIN_FAILED", "Login gagal: email tidak terdaftar", nil, map[string]interface{}{
			"method": "password",
			"reason": "unknown_email",
			"email":  cleanedEmail,
		})
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Email atau kata sandi yang Anda masukkan salah.",
		})
	}

	if !user.CheckPassword(req.Password) {
		attempts, locked := database.RecordLoginFailure(cleanedEmail)
		logAuthEvent(h.db, c, "AUTH_LOGIN_FAILED", "Login gagal: kata sandi salah", &user, map[string]interface{}{
			"method":   "password",
			"reason":   "bad_password",
			"attempts": attempts,
			"locked":   locked,
		})
		if locked {
			services.NotifyTelegramSystemError("security_lockout", fmt.Sprintf("Brute-force login lockout terpicu pada IP %s (attempts=%d)", c.IP(), attempts))
			return c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
				"success": false,
				"code":    "ACCOUNT_LOCKED",
				"message": "Terlalu banyak percobaan kata sandi salah. Akun Anda sementara dikunci selama 15 menit demi keamanan.",
			})
		}
		remainingAttempts := 5 - attempts
		if remainingAttempts > 0 && remainingAttempts <= 2 {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"success": false,
				"message": fmt.Sprintf("Email atau kata sandi yang Anda masukkan salah. Sisa kesempatan: %d kali sebelum akun dikunci sementara.", remainingAttempts),
			})
		}
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Email atau kata sandi yang Anda masukkan salah.",
		})
	}

	// Reset failed attempts counter on successful password verification
	database.ResetLoginFailures(cleanedEmail)

	isPlatformAdmin := strings.EqualFold(user.PlatformRole, "superadmin") ||
		user.IsPlatformStaff()

	// Enterprise Portal Separation & Stealth Defense (Opsi 1)
	requestedPortal := strings.ToLower(strings.TrimSpace(req.Portal))
	if requestedPortal == "" {
		requestedPortal = strings.ToLower(strings.TrimSpace(c.Get("X-Auth-Portal")))
	}

	if isPlatformAdmin {
		// Akun Staf Pengelola Platform WAJIB masuk melalui portal resmi /admin (portal: "admin")
		if requestedPortal != "admin" {
			logAuthEvent(h.db, c, "AUTH_LOGIN_PORTAL_MISMATCH", "Percobaan login akun staf pengelola melalui portal merchant ditolak (stealth)", &user, map[string]interface{}{
				"method": "password",
				"portal": requestedPortal,
				"reason": "admin_on_merchant_portal",
			})
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"success": false,
				"message": "Email atau kata sandi yang Anda masukkan salah.",
			})
		}
	} else {
		// Akun Merchant biasa TIDAK DIIZINKAN masuk melalui konsol pengelola /admin (portal: "admin")
		if requestedPortal == "admin" {
			logAuthEvent(h.db, c, "AUTH_LOGIN_PORTAL_MISMATCH", "Percobaan login akun merchant melalui portal pengelola ditolak", &user, map[string]interface{}{
				"method": "password",
				"portal": requestedPortal,
				"reason": "merchant_on_admin_portal",
			})
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success":         false,
				"code":            "PORTAL_ACCESS_DENIED",
				"message":         "Akun Anda tidak memiliki hak akses ke konsol pengelola platform. Silakan masuk melalui portal merchant di /login.",
				"redirect_portal": "/login",
			})
		}
	}

	if !isPlatformAdmin && user.IsBlacklisted {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "USER_BLACKLISTED",
			"message": "Akun Anda telah dinonaktifkan secara permanen karena pelanggaran pedoman platform. Surat pemberitahuan resmi telah dikirimkan ke alamat email terdaftar Anda.",
		})
	}

	targetSlug := cleanSlug(req.StoreSlug)
	if targetSlug == "" {
		targetSlug = cleanSlug(c.Get("X-Store-Slug"))
	}
	storeList, activeStore := buildStoreSummaries(h.db, user.Stores, user.Store, targetSlug)

	if !isPlatformAdmin && len(storeList) == 0 && (len(user.Stores) > 0 || user.Store != nil) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success":       false,
			"code":          "ALL_STORES_BANNED",
			"message":       "Akun dan seluruh profil katalog Anda telah dinonaktifkan secara permanen oleh platform karena pelanggaran kepatuhan.",
			"banned_stores": buildBannedStoreSummaries(h.db, user.ID),
			"appeal_email":  "hello@catavor.com",
		})
	}

	primaryStore := sessionStore(&user, activeStore.ID)

	allowSession, gateErr := h.evaluateMFASessionGate(c, &user, "password", targetSlug, storeList, activeStore)
	if !allowSession {
		return gateErr
	}

	isLocalStaffBypass := h.cfg != nil &&
		(h.cfg.AppEnv == "local" || h.cfg.AppEnv == "development") &&
		user.IsPlatformStaff() &&
		!user.TwoFactorEnforced &&
		!user.TwoFactorEnabled

	token, _, _, err := h.mintDurableSession(c, &user, primaryStore, middleware.TokenOptions{
		MFAVerified: isLocalStaffBypass,
	})
	if err != nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"code":    "SESSION_STORAGE_ERROR",
			"message": "Gagal menyimpan sesi login secara aman.",
		})
	}

	// Touch store activity upon admin login
	services.TouchStoreActivity(h.db, activeStore.ID)

	actorRole := user.PlatformStaffRoleLabel()
	var activeStoreID *uint
	if activeStore.ID > 0 {
		activeStoreID = &activeStore.ID
	}
	// Industry Standard Security: Detect logins from new or unrecognized devices / browsers
	var previousLoginCount int64
	h.db.Model(&models.ActivityLog{}).Where(
		"user_id = ? AND category = 'security' AND action = 'auth.login'",
		user.ID,
	).Count(&previousLoginCount)

	if previousLoginCount > 0 {
		var matchUA int64
		h.db.Model(&models.ActivityLog{}).Where(
			"user_id = ? AND category = 'security' AND action = 'auth.login' AND user_agent = ?",
			user.ID, c.Get("User-Agent"),
		).Count(&matchUA)

		if matchUA == 0 {
			// Unrecognized device / browser detected! Enqueue security alert email
			subj, body := services.BuildNewDeviceLoginSecurityEmail(user.Name, user.Email, c.Get("User-Agent"), c.IP())
			_, _ = services.EnqueueEmail(user.Email, user.Name, "Catavor Keamanan", subj, body, "security_alert", fmt.Sprintf("new_dev_%d_%d", user.ID, time.Now().Unix()))
		}
	}

	services.RecordActivity(services.RecordActivityParams{
		DB:          h.db,
		StoreID:     activeStoreID,
		UserID:      &user.ID,
		ActorRole:   actorRole,
		ActorName:   user.Name,
		ActorEmail:  user.Email,
		Action:      "auth.login",
		Category:    "security",
		EntityType:  "user",
		EntityID:    &user.ID,
		EntityTitle: user.Email,
		Description: fmt.Sprintf("Pengguna %s (%s) berhasil login ke sistem.", user.Name, user.Email),
		IPAddress:   c.IP(),
		UserAgent:   c.Get("User-Agent"),
	})

	// SECURITY (M1): JWT juga disimpan di cookie HttpOnly agar tidak bisa dicuri XSS.
	setSessionCookie(c, h.cfg, token)

	return c.JSON(fiber.Map{
		"success":                  true,
		"authenticated":            true,
		"message":                  "Login berhasil.",
		"is_password_changed":      user.IsPasswordChanged,
		"has_custom_password":      user.HasCustomPassword,
		"stores":                   storeList,
		"stores_count":             len(storeList),
		"requires_store_selection": activeStore.ID == 0 && len(storeList) > 0,
		"active_store":             activeStore,
		"user": fiber.Map{
			"id":                  user.ID,
			"name":                user.Name,
			"email":               user.Email,
			"platform_role":       user.PlatformRole,
			"is_superadmin":       user.IsSuperadmin(),
			"is_admin":            user.IsPlatformStaff(),
			"permissions":         services.GetRBACServiceForDB(h.db).GetUserPermissions(&user),
			"is_password_changed": user.IsPasswordChanged,
			"has_custom_password": user.HasCustomPassword,
			"store_slug":          activeStore.Slug,
			"store_title":         activeStore.StoreTitle,
			"store_theme":         activeStore.StoreTheme,
			"store_plan":          activeStore.Plan,
			"payment_status":      activeStore.PaymentStatus,
			"dormancy_status":     activeStore.DormancyStatus,
			"suspension_reason":   activeStore.SuspensionReason,
			"is_blacklisted":      user.IsBlacklisted || activeStore.IsBlacklisted,
		},
	})
}

func (h *AuthHandler) Register(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var req RegisterRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data pendaftaran tidak valid.",
		})
	}

	// Security Defense: Anti-bot honeypot check
	if security.IsBotHoneypotTriggered(req.WebsiteHP) {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Permintaan pendaftaran ditolak oleh filter keamanan sistem.",
		})
	}

	if req.StoreTitle == "" && req.StoreName != "" {
		req.StoreTitle = req.StoreName
	}
	if req.StoreSlug == "" && req.Slug != "" {
		req.StoreSlug = req.Slug
	}
	if req.RegistrationTimezone == "" && req.Timezone != "" {
		req.RegistrationTimezone = req.Timezone
	}

	req.Name = security.SanitizePlainText(req.Name, 100)
	req.StoreTitle = security.SanitizePlainText(req.StoreTitle, 100)
	req.StoreSlug = security.SanitizeSlug(req.StoreSlug)
	req.WhatsappNumber = strings.TrimSpace(req.WhatsappNumber)
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))

	if req.GoogleID != "" && req.Name == "" {
		if req.StoreTitle != "" {
			req.Name = req.StoreTitle
		} else {
			req.Name = "Pemilik Toko"
		}
	}

	if req.StoreSlug == "" && req.StoreTitle != "" {
		req.StoreSlug = cleanSlug(req.StoreTitle)
	}

	if req.Name == "" || req.StoreSlug == "" || req.Email == "" {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Mohon lengkapi Nama, Email, dan Link Username Toko.",
		})
	}

	if !security.ValidateEmail(req.Email) {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Format email tidak valid.",
		})
	}

	// SECURITY: Klaim registrasi Google SSO WAJIB dibuktikan secara kriptografis melalui salah satu:
	// 1. Token registrasi Google bertanda tangan HMAC (google_registration_token / cookie catavor_google_reg),
	// 2. Kredensial Google langsung (credential / id_token / token) yang diverifikasi ke Google,
	// 3. Sesi login aktif yang valid (Authorization / cookie catavor_session) milik user Google dengan email yang sama.
	// Mengirim "google_id" mentah di body JSON tanpa bukti kriptografis DITOLAK 401 untuk mencegah
	// bypass kebijakan kata sandi, bypass verifikasi email OTP, dan pengambilalihan akun tanpa toko.
	claimedGoogle := strings.TrimSpace(req.GoogleID) != ""
	isGoogleAuth := false
	var existingUser models.User
	var targetUser models.User
	userFound := false

	if req.Email != "" {
		if err := h.db.Preload("Store").Where("LOWER(email) = ?", strings.ToLower(req.Email)).First(&existingUser).Error; err == nil {
			userFound = true
		}
	}

	// Bukti A: google_registration_token dari respons GoogleAuth atau cookie HttpOnly catavor_google_reg
	candidateGRT := strings.TrimSpace(req.GoogleRegistrationToken)
	if candidateGRT == "" && strings.HasPrefix(strings.TrimSpace(req.VerificationToken), "grt_") {
		candidateGRT = strings.TrimSpace(req.VerificationToken)
	}
	if candidateGRT == "" {
		candidateGRT = strings.TrimSpace(c.Cookies(googleRegCookieName))
	}
	if candidateGRT != "" {
		if verifiedGID, ok := h.verifyGoogleRegistrationToken(candidateGRT, req.Email, req.GoogleID); ok {
			isGoogleAuth = true
			req.GoogleID = verifiedGID
		}
	}

	// Bukti B: Kredensial OAuth/ID Token Google langsung pada body request
	if !isGoogleAuth {
		rawCred := strings.TrimSpace(req.Credential)
		if rawCred == "" {
			rawCred = strings.TrimSpace(req.IDToken)
		}
		if rawCred == "" {
			rawCred = strings.TrimSpace(req.Token)
		}
		if rawCred != "" && h.googleVerifier != nil {
			expectedClientID := ""
			if h.cfg != nil {
				expectedClientID = h.cfg.GoogleClientID
			}
			if gEmail, gName, gSub, gAvatar, gErr := h.googleVerifier(rawCred, expectedClientID); gErr == nil && strings.EqualFold(gEmail, req.Email) && gSub != "" {
				if req.GoogleID == "" || req.GoogleID == gSub {
					isGoogleAuth = true
					req.GoogleID = gSub
					if req.Name == "" && gName != "" {
						req.Name = security.SanitizePlainText(gName, 100)
					}
					if req.Avatar == "" && gAvatar != "" {
						req.Avatar = gAvatar
					}
				}
			}
		}
	}

	// Bukti C: Sesi aktif yang sudah terautentikasi milik akun Google yang sama
	if !isGoogleAuth {
		if claims := middleware.ExtractOptionalClaims(c, h.cfg); claims != nil && claims.UserID > 0 && claims.ID != "" && !database.IsTokenBlacklisted(claims.ID) {
			var activeSessCount int64
			if !h.db.Migrator().HasTable(&models.UserSession{}) {
				activeSessCount = 1
			} else {
				h.db.Model(&models.UserSession{}).
					Where("token_id = ? AND user_id = ? AND is_revoked = false AND expires_at > ?", claims.ID, claims.UserID, time.Now().UTC()).
					Count(&activeSessCount)
			}
			if activeSessCount > 0 {
				var sessionUser models.User
				if h.db.Preload("Store").First(&sessionUser, claims.UserID).Error == nil &&
					!sessionUser.IsBlacklisted &&
					sessionUser.TokenVersion == claims.TokenVersion &&
					strings.EqualFold(sessionUser.Email, req.Email) &&
					sessionUser.GoogleID != nil && *sessionUser.GoogleID != "" {
					if req.GoogleID == "" || req.GoogleID == *sessionUser.GoogleID {
						isGoogleAuth = true
						req.GoogleID = *sessionUser.GoogleID
						existingUser = sessionUser
						userFound = true
					}
				}
			}
		}
	}

	if claimedGoogle && !isGoogleAuth {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"code":    "GOOGLE_VERIFICATION_REQUIRED",
			"message": "Sesi verifikasi Google tidak valid atau telah kedaluwarsa. Silakan ulangi masuk dengan Google.",
		})
	}

	// Bypass password validation completely for Google SSO users
	if !isGoogleAuth {
		if err := security.ValidatePassword(req.Password); err != nil {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": safeErrMsg(err, "Permintaan tidak dapat diproses."),
			})
		}
	}

	normalizedWA, waErr := security.ValidateWhatsAppNumber(req.WhatsappNumber)
	if waErr != "" {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success":      false,
			"message":      waErr,
			"field_errors": fiber.Map{"whatsapp_number": waErr},
		})
	}
	req.WhatsappNumber = normalizedWA

	slug := req.StoreSlug
	if len(slug) < 3 {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Nama pengguna / slug toko minimal 3 karakter huruf atau angka.",
		})
	}

	if IsReservedSlug(slug) {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": fmt.Sprintf("Nama pengguna / slug toko '%s' adalah kata kunci sistem yang dicadangkan dan tidak dapat digunakan sebagai nama toko.", slug),
		})
	}

	// Check if email or slug is blacklisted due to permanent moderation ban
	var blacklistedUserCount int64
	h.db.Model(&models.User{}).Where("LOWER(email) = ? AND is_blacklisted = true", req.Email).Count(&blacklistedUserCount)
	var blacklistedEmailOwnerCount int64
	if h.db.Migrator().HasTable(&models.BlacklistedSlug{}) {
		h.db.Model(&models.BlacklistedSlug{}).Where("LOWER(owner_email) = ?", strings.ToLower(strings.TrimSpace(req.Email))).Count(&blacklistedEmailOwnerCount)
	}
	if blacklistedUserCount > 0 || blacklistedEmailOwnerCount > 0 {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "ACCOUNT_BANNED",
			"message": "Pendaftaran ditolak: Alamat email ini memiliki catatan penonaktifan permanen karena pelanggaran pedoman platform Catavor. Hubungi hello@catavor.com untuk keberatan resmi.",
		})
	}

	var blacklistedStoreCount int64
	h.db.Model(&models.Store{}).Where("LOWER(slug) = ? AND (is_blacklisted = true OR dormancy_status = 'banned')", slug).Count(&blacklistedStoreCount)
	if blacklistedStoreCount > 0 {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Pendaftaran ditolak: Nama pengguna / slug toko ini telah dinonaktifkan secara permanen dan tidak dapat digunakan kembali.",
		})
	}

	var blacklistedSlugCount int64
	h.db.Model(&models.BlacklistedSlug{}).Where("LOWER(slug) = ?", slug).Count(&blacklistedSlugCount)
	if blacklistedSlugCount > 0 {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Pendaftaran ditolak: Nama pengguna / slug toko ini telah dinonaktifkan secara permanen oleh platform dan tidak dapat digunakan kembali.",
		})
	}

	// Check store slug uniqueness
	var existingStore models.Store
	if err := h.db.Where("LOWER(slug) = ?", slug).First(&existingStore).Error; err == nil {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Nama pengguna toko sudah terpakai. Silakan pilih nama lain.",
		})
	}

	// PRE-FLIGHT VALIDATION (R4-L2): Validasi paket, kupon, status maintenance,
	// dan bukti pembayaran SEBELUM mengonsumsi OTP token dan SEBELUM menyimpan User baru.
	requestedPlan, origAmount := resolvePlanForCheckoutOrRegister(h.db, req.Plan, "free")

	// Strict platform policy: Only monthly billing cycle is supported (no annual)
	billingCycle := "monthly"
	durationMonths := 1

	now := time.Now().UTC()
	var discountAmount security.Money
	var finalAmount security.Money
	cleanCoupon := strings.ToUpper(strings.TrimSpace(req.CouponCode))

	if requestedPlan != "free" {
		if cleanCoupon != "" {
			validCoupon, disc, fin, err := services.ValidateCoupon(h.db, cleanCoupon, requestedPlan, origAmount)
			if err != nil || validCoupon == nil {
				if errors.Is(err, services.ErrCouponPlanMismatch) {
					return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
						"success": false,
						"code":    "COUPON_PLAN_MISMATCH",
						"message": err.Error(),
					})
				}
				return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
					"success": false,
					"message": "Kode kupon tidak valid atau tidak dapat digunakan.",
				})
			}
			discountAmount = disc
			finalAmount = fin
		} else {
			finalAmount = origAmount
		}
	}

	// Security Defense Against Free Upgrade Exploit:
	// A paid plan is only activated immediately if the final payable amount is 0 (100% coupon applied).
	// If finalAmount > 0, the store starts in Free tier with payment_status 'pending_verification'
	// until an administrator verifies the bank transfer.
	actualStorePlan := "free"
	paymentStatus := "free_active"
	var planExpiresAt *time.Time
	planStatus := "active"
	customDomainStatus := "none"

	if requestedPlan != "free" {
		if finalAmount.IsZero() {
			actualStorePlan = requestedPlan
			paymentStatus = "paid"
			exp := now.AddDate(0, durationMonths, 0)
			planExpiresAt = &exp
		} else {
			actualStorePlan = "free"
			paymentStatus = "pending_verification"
		}
	}

	policy := services.LoadPlatformPaymentPolicy(h.db)
	if requestedPlan != "free" && policy.IsMaintenance() {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"code":    "PAYMENT_GATEWAY_MAINTENANCE",
			"message": "Sistem pembayaran saat ini sedang dalam pemeliharaan. Pendaftaran paket berbayar sementara ditangguhkan.",
		})
	}

	var resolvedFamily, resolvedMode, resolvedMethod string
	if requestedPlan != "free" && finalAmount.IsPositive() {
		var selErr error
		resolvedFamily, resolvedMode, resolvedMethod, selErr = services.ValidatePaidCheckoutSelection(policy, req.PaymentMode, req.PaymentMethod)
		if selErr != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": selErr.Error(),
			})
		}
	}

	var validatedProofURL string
	if strings.TrimSpace(req.PaymentProofURL) != "" {
		trimmedProof := strings.TrimSpace(req.PaymentProofURL)
		// SECURITY (R3-1 Anti-IDOR): Registrant does not have a store or storage session yet.
		// Payment proof MUST be an uploaded data URI image, never an existing internal storage key.
		if !strings.HasPrefix(strings.ToLower(trimmedProof), "data:image/") {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Bukti transfer pembayaran untuk pendaftaran akun baru wajib berupa gambar (data:image/...;base64,...), bukan kunci penyimpanan internal.",
			})
		}
		cleanedProof, proofErr := security.ValidatePaymentProofURL(trimmedProof)
		if proofErr != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Bukti transfer pembayaran tidak valid: " + proofErr.Error(),
			})
		}
		validatedProofURL = cleanedProof
	}

	if requestedPlan != "free" && finalAmount.IsPositive() && resolvedFamily == "manual" {
		if validatedProofURL == "" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Bukti transfer pembayaran wajib diunggah sebelum menyelesaikan pendaftaran paket berbayar.",
			})
		}
	}

	// Pre-flight check for existing email & verification token presence BEFORE entering transaction.
	var preparedNewUser *models.User
	shouldLinkGoogleID := false
	if userFound {
		if existingUser.IsPlatformStaff() {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Alamat email ini sudah terdaftar dalam sistem. Silakan gunakan alamat email lain atau masuk ke akun yang sudah terdaftar.",
			})
		}
		if isGoogleAuth {
			if existingUser.Store != nil {
				return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
					"success": false,
					"message": "Alamat email ini sudah terdaftar dalam sistem. Silakan gunakan alamat email lain atau masuk ke akun yang sudah terdaftar.",
				})
			}
			// Tolak pengaitan Google ID baru ke akun yang sebelumnya sudah punya Google ID berbeda
			if existingUser.GoogleID != nil && *existingUser.GoogleID != "" && *existingUser.GoogleID != req.GoogleID {
				return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
					"success": false,
					"code":    "GOOGLE_IDENTITY_MISMATCH",
					"message": "Identitas akun Google tidak cocok dengan akun terdaftar.",
				})
			}
			targetUser = existingUser
			if (targetUser.GoogleID == nil || *targetUser.GoogleID == "") && req.GoogleID != "" {
				shouldLinkGoogleID = true
			}
		} else {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Alamat email ini sudah terdaftar dalam sistem. Silakan gunakan alamat email lain atau masuk ke akun yang sudah terdaftar.",
			})
		}
	} else {
		// SECURITY (N-11): registrasi password manual wajib membawa verification_token yang sah.
		// Token hanya dikonsumsi secara atomik DI DALAM transaksi DB agar gagal kupon/slug race tidak menghanguskan OTP.
		if !isGoogleAuth && strings.TrimSpace(req.VerificationToken) == "" {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Verifikasi email wajib diselesaikan sebelum mendaftar.",
			})
		}

		nowUser := time.Now().UTC()
		newUser := models.User{
			Name:              req.Name,
			Email:             req.Email,
			EmailVerifiedAt:   &nowUser,
			IsPasswordChanged: true,
		}
		// Compute bcrypt outside DB transaction so no DB connection/row lock is held during hashing.
		if isGoogleAuth {
			googleID := req.GoogleID
			if googleID == "" {
				googleID = "G_" + uuid.New().String()[:12]
			}
			newUser.GoogleID = &googleID
			newUser.HasCustomPassword = false
			_ = newUser.SetPassword("G_SSO_" + googleID + "_" + uuid.New().String()[:8])
		} else {
			newUser.HasCustomPassword = true
			if err := newUser.SetPassword(req.Password); err != nil {
				return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
					"success": false,
					"message": "Gagal memproses kata sandi.",
				})
			}
		}
		preparedNewUser = &newUser
	}

	storeTitle := req.StoreTitle
	if storeTitle == "" {
		storeTitle = req.Name + " Store"
	}

	tz := services.NormalizeIANATimezone(req.RegistrationTimezone)

	// Universal Default Master Data
	defaultClasses, _ := json.Marshal([]string{"Pakaian & Busana", "Aksesoris & Fashion", "Gadget & Elektronik", "Kebutuhan Rumah Tangga", "Kerajinan Tangan"})
	defaultHabitats, _ := json.Marshal([]string{"Item Baru (Ready Stock)", "Pre-Order (PO)", "Varian Koleksi Khusus"})
	defaultStatuses, _ := json.Marshal([]string{"Tersedia (Ready Stock)", "Habis (Sold Out)", "Stok Terbatas (Limited)"})
	defaultShipping, _ := json.Marshal([]string{"Bisa Kirim Seluruh Indonesia", "Jabodetabek Saja", "Ambil Sendiri di Toko"})

	newStore := models.Store{
		Slug:                    slug,
		StoreTitle:              storeTitle,
		StoreSlogan:             "Memudahkan pelanggan menjelajahi produk dan informasi bisnis.",
		WhatsappNumber:          req.WhatsappNumber,
		Plan:                    actualStorePlan,
		PlanStatus:              planStatus,
		PlanExpiresAt:           planExpiresAt,
		CustomDomainStatus:      customDomainStatus,
		PaymentStatus:           paymentStatus,
		StoreTheme:              "navy",
		Timezone:                tz,
		RegistrationTimezone:    tz,
		EnableWADirect:          true,
		EnableWARekber:          true,
		MasterClasses:           datatypes.JSON(defaultClasses),
		MasterHabitats:          datatypes.JSON(defaultHabitats),
		MasterStatuses:          datatypes.JSON(defaultStatuses),
		MasterShippingCoverages: datatypes.JSON(defaultShipping),
	}

	var paymentURL string
	var uniqueCode int
	var createdSubOrder models.SubscriptionOrder

	txErr := h.db.Transaction(func(tx *gorm.DB) error {
		if preparedNewUser != nil {
			if !isGoogleAuth {
				if !services.GetOTPService().ValidateAndConsumeTokenInTx(tx, req.Email, req.VerificationToken, "registration") {
					return errors.New("INVALID_OTP_TOKEN: Token verifikasi tidak valid atau sudah kedaluwarsa. Silakan minta kode baru.")
				}
			}
			if err := tx.Create(preparedNewUser).Error; err != nil {
				if isUniqueConstraintErr(err) {
					return errors.New("DUPLICATE_EMAIL: Alamat email ini sudah terdaftar dalam sistem. Silakan gunakan alamat email lain atau masuk ke akun yang sudah terdaftar.")
				}
				return err
			}
			targetUser = *preparedNewUser
		} else if shouldLinkGoogleID {
			if err := tx.Model(&models.User{}).Where("id = ?", targetUser.ID).Update("google_id", req.GoogleID).Error; err != nil {
				return err
			}
			targetUser.GoogleID = &req.GoogleID
		}

		newStore.UserID = targetUser.ID
		if err := tx.Create(&newStore).Error; err != nil {
			if isUniqueConstraintErr(err) {
				return errors.New("DUPLICATE_SLUG: Nama pengguna toko sudah terpakai. Silakan pilih nama lain.")
			}
			return err
		}
		if requestedPlan == "free" {
			return nil
		}

		var redemptionID uint
		if cleanCoupon != "" {
			validCoupon, disc, fin, redemption, cErr := services.ValidateAndReserveCouponForPlanInTx(tx, cleanCoupon, newStore.ID, targetUser.ID, nil, requestedPlan, origAmount)
			if cErr != nil || validCoupon == nil {
				if errors.Is(cErr, services.ErrCouponPlanMismatch) {
					return fmt.Errorf("COUPON_PLAN_MISMATCH: %s", cErr.Error())
				}
				return fmt.Errorf("INVALID_COUPON: Kode kupon tidak valid atau tidak dapat digunakan.")
			}
			discountAmount = disc
			finalAmount = fin
			if redemption != nil {
				redemptionID = redemption.ID
			}
		}

		payMethod := resolvedMethod
		effectiveMode := resolvedMode
		if finalAmount.IsZero() {
			payMethod = "coupon_free"
			effectiveMode = "coupon_free"
			exp := now.AddDate(0, durationMonths, 0)
			if err := tx.Model(&newStore).Updates(map[string]interface{}{
				"plan":            requestedPlan,
				"payment_status":  "paid",
				"plan_expires_at": &exp,
			}).Error; err != nil {
				return err
			}
			newStore.Plan = requestedPlan
			newStore.PaymentStatus = "paid"
			newStore.PlanExpiresAt = &exp
		} else {
			if resolvedFamily == "gateway_aulaa" {
				aulaaCfg := services.GetAulaaConfig(tx)
				if !services.IsAulaaConfigured(aulaaCfg) {
					msg, _ := services.FormatGatewayIssueGuidance(policy, "not_configured", true)
					return fmt.Errorf("GATEWAY_NOT_CONFIGURED: %s", msg)
				}
			}
			if err := tx.Model(&newStore).Updates(map[string]interface{}{
				"plan":           "free",
				"payment_status": "pending_verification",
			}).Error; err != nil {
				return err
			}
			newStore.Plan = "free"
			newStore.PaymentStatus = "pending_verification"
		}

		orderPaymentStatus := "paid"
		var orderPaidAt *time.Time = &now
		var orderExpiresAt *time.Time

		if finalAmount.IsPositive() {
			if validatedProofURL != "" && resolvedFamily == "manual" {
				orderPaymentStatus = "pending_verification"
				orderTTL := now.Add(2 * time.Hour)
				orderExpiresAt = &orderTTL
			} else {
				orderPaymentStatus = "pending"
				orderTTL := now.Add(24 * time.Hour)
				orderExpiresAt = &orderTTL
			}
			orderPaidAt = nil

			if resolvedFamily == "manual" && services.ManualMethodNeedsUniqueCode(payMethod) {
				uniqueCode, finalAmount = services.AllocateUniqueNominal(tx, finalAmount)
			}
		}

		orderNumber := fmt.Sprintf("INV-SUB-%s-%04d-%s", services.FormatWIB(now, "20060102150405"), newStore.ID%10000, strings.ToUpper(uuid.New().String()[:6]))
		senderName := strings.TrimSpace(req.SenderAccountName)
		if senderName == "" && resolvedFamily == "manual" {
			senderName = strings.TrimSpace(req.Name)
		}
		senderPhone := security.NormalizeWhatsAppNumber(req.SenderPhone)
		if senderPhone == "" {
			senderPhone = strings.TrimSpace(req.WhatsappNumber)
		}
		orderNotes := strings.TrimSpace(req.PaymentNote)
		if orderNotes == "" {
			orderNotes = fmt.Sprintf("Pendaftaran awal toko %s (%s)", storeTitle, requestedPlan)
		}

		planNameSnap := requestedPlan
		planVersionSnap := 1
		maxItemsSnap := 0
		maxImagesSnap := 0
		storageLimitSnap := int64(0)
		var resolvedPlanRow models.SubscriptionPlan
		if err := tx.Where("LOWER(code) = ?", strings.ToLower(requestedPlan)).First(&resolvedPlanRow).Error; err == nil {
			if strings.TrimSpace(resolvedPlanRow.Name) != "" {
				planNameSnap = resolvedPlanRow.Name
			}
			if resolvedPlanRow.Version > 0 {
				planVersionSnap = resolvedPlanRow.Version
			}
			maxItemsSnap = resolvedPlanRow.MaxItems
			maxImagesSnap = resolvedPlanRow.MaxImagesPerItem
			storageLimitSnap = resolvedPlanRow.StorageLimitBytes
		}

		createdSubOrder = models.SubscriptionOrder{
			StoreID:                   newStore.ID,
			UserID:                    targetUser.ID,
			OrderNumber:               orderNumber,
			Type:                      "initial",
			PlanCode:                  requestedPlan,
			PlanNameSnapshot:          planNameSnap,
			PlanVersionSnapshot:       planVersionSnap,
			MaxItemsSnapshot:          maxItemsSnap,
			MaxImagesPerItemSnapshot:  maxImagesSnap,
			StorageLimitBytesSnapshot: storageLimitSnap,
			BillingCycle:              billingCycle,
			DurationMonths:            durationMonths,
			OriginalAmount:            origAmount,
			DiscountAmount:            discountAmount,
			FinalAmount:               finalAmount,
			UniqueCode:                uniqueCode,
			CouponCode:                cleanCoupon,
			PaymentMethod:             payMethod,
			PaymentMode:               effectiveMode,
			SenderAccountName:         senderName,
			SenderPhone:               senderPhone,
			PaymentProofURL:           validatedProofURL,
			PaymentStatus:             orderPaymentStatus,
			Notes:                     orderNotes,
			PaidAt:                    orderPaidAt,
			ExpiresAt:                 orderExpiresAt,
		}
		if effectiveMode == "gateway_aulaa" && finalAmount.IsPositive() {
			createdSubOrder.GatewayProvider = "aulaa"
		}

		if err := tx.Create(&createdSubOrder).Error; err != nil {
			return err
		}
		if redemptionID > 0 {
			if err := services.AttachOrderToCouponRedemptionInTx(tx, redemptionID, createdSubOrder.ID, newStore.ID); err != nil {
				return err
			}
		}
		if requestedPlan != "free" && resolvedFamily == "gateway_aulaa" && createdSubOrder.ID > 0 && createdSubOrder.FinalAmount.IsPositive() {
			aulaaCfg := services.GetAulaaConfig(tx)
			if !services.IsAulaaConfigured(aulaaCfg) {
				msg, _ := services.FormatGatewayIssueGuidance(policy, "not_configured", true)
				return fmt.Errorf("GATEWAY_NOT_CONFIGURED: %s", msg)
			}
			baseOrigin := ""
			if h.cfg != nil && strings.TrimSpace(h.cfg.AppURL) != "" {
				baseOrigin = strings.TrimRight(h.cfg.AppURL, "/")
			} else {
				baseOrigin = strings.TrimRight(c.BaseURL(), "/")
			}
			redirectURL := fmt.Sprintf("%s/%s/admin?payment=success&order_number=%s", baseOrigin, newStore.Slug, createdSubOrder.OrderNumber)
			aulaaResp, aErr := services.CreateAulaaPayment(aulaaCfg, services.AulaaCreatePaymentRequest{
				OrderID:       createdSubOrder.OrderNumber,
				Amount:        createdSubOrder.FinalAmount.Float64(),
				RedirectURL:   redirectURL,
				PaymentMethod: createdSubOrder.PaymentMethod,
			})
			if aErr != nil || aulaaResp == nil || strings.TrimSpace(aulaaResp.PaymentLink) == "" {
				log.Warn().Err(aErr).Str("order_number", createdSubOrder.OrderNumber).Msg("Aulaa payment initiation gagal saat registrasi; membatalkan transaksi agar OTP tetap utuh")
				msg, _ := services.FormatGatewayIssueGuidance(policy, "unavailable", true)
				return fmt.Errorf("GATEWAY_UNAVAILABLE: %s", msg)
			}
			rawB, _ := json.Marshal(aulaaResp)
			createdSubOrder.GatewayReference = aulaaResp.ID
			createdSubOrder.GatewayPaymentLink = aulaaResp.PaymentLink
			createdSubOrder.GatewayRawResponse = datatypes.JSON(rawB)
			updates := map[string]interface{}{
				"gateway_reference":    createdSubOrder.GatewayReference,
				"gateway_payment_link": createdSubOrder.GatewayPaymentLink,
				"gateway_raw_response": createdSubOrder.GatewayRawResponse,
			}
			if parsedExp := services.ParseAulaaPaidAt(aulaaResp.ExpiredAt, time.Time{}); !parsedExp.IsZero() {
				createdSubOrder.ExpiresAt = &parsedExp
				updates["expires_at"] = createdSubOrder.ExpiresAt
			}
			if err := tx.Model(&models.SubscriptionOrder{}).Where("id = ?", createdSubOrder.ID).Updates(updates).Error; err != nil {
				return err
			}
			paymentURL = aulaaResp.PaymentLink
		}
		return nil
	})

	if txErr != nil {
		msg := txErr.Error()
		switch {
		case strings.Contains(msg, "GATEWAY_NOT_CONFIGURED:"):
			return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
				"success":                   false,
				"code":                      "GATEWAY_NOT_CONFIGURED",
				"gateway_error":             true,
				"gateway_provider":          "aulaa",
				"manual_fallback_available": policy.ManualEnabled,
				"message":                   strings.TrimSpace(strings.TrimPrefix(msg, "GATEWAY_NOT_CONFIGURED:")),
			})
		case strings.Contains(msg, "GATEWAY_UNAVAILABLE:"):
			return c.Status(fiber.StatusBadGateway).JSON(fiber.Map{
				"success":                   false,
				"code":                      "GATEWAY_UNAVAILABLE",
				"gateway_error":             true,
				"gateway_provider":          "aulaa",
				"manual_fallback_available": policy.ManualEnabled,
				"message":                   strings.TrimSpace(strings.TrimPrefix(msg, "GATEWAY_UNAVAILABLE:")),
			})
		case strings.Contains(msg, "INVALID_OTP_TOKEN:"):
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Token verifikasi tidak valid atau sudah kedaluwarsa. Silakan minta kode baru.",
			})
		case strings.Contains(msg, "DUPLICATE_EMAIL:"):
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Alamat email ini sudah terdaftar dalam sistem. Silakan gunakan alamat email lain atau masuk ke akun yang sudah terdaftar.",
			})
		case strings.Contains(msg, "DUPLICATE_SLUG:"):
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Nama pengguna toko sudah terpakai. Silakan pilih nama lain.",
			})
		case strings.Contains(msg, "COUPON_PLAN_MISMATCH:"):
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"code":    "COUPON_PLAN_MISMATCH",
				"message": strings.TrimSpace(strings.TrimPrefix(msg, "COUPON_PLAN_MISMATCH:")),
			})
		case strings.Contains(msg, "INVALID_COUPON:"):
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Kode kupon tidak valid atau tidak dapat digunakan.",
			})
		default:
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal membuat profil toko.",
			})
		}
	}

	singleSummary := StoreSummary{
		ID:             newStore.ID,
		Slug:           newStore.Slug,
		StoreTitle:     newStore.StoreTitle,
		StoreSlogan:    newStore.StoreSlogan,
		StoreTheme:     newStore.StoreTheme,
		Plan:           newStore.Plan,
		PaymentStatus:  newStore.PaymentStatus,
		WhatsappNumber: newStore.WhatsappNumber,
	}

	clearGoogleRegCookie(c, h.cfg)
	allowRegSession, regGateErr := h.evaluateMFASessionGate(c, &targetUser, "register", newStore.Slug, []StoreSummary{singleSummary}, singleSummary)
	if !allowRegSession {
		return regGateErr
	}

	token, _, _, sessErr := h.mintDurableSession(c, &targetUser, &newStore, middleware.TokenOptions{
		MFAVerified: false,
	})
	if sessErr != nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"code":    "SESSION_STORAGE_ERROR",
			"message": "Pendaftaran tersimpan, namun sesi login gagal dibuat. Silakan masuk melalui halaman login.",
		})
	}

	regMsg := "Pendaftaran akun dan toko berhasil!"
	if requestedPlan != "free" && finalAmount.IsPositive() {
		if paymentURL != "" {
			regMsg = "Pendaftaran akun berhasil! Mengalihkan Anda ke halaman pembayaran otomatis Aulaa untuk menyelesaikan aktivasi paket."
		} else {
			regMsg = "Pendaftaran berhasil! Akun dan katalog Anda telah aktif. Bukti pembayaran paket Pro Anda sedang dalam antrean verifikasi tim kami."
		}
	}

	var onboardingOrderPtr *models.SubscriptionOrder
	if createdSubOrder.ID > 0 {
		ordCopy := createdSubOrder
		onboardingOrderPtr = &ordCopy
	}
	services.DispatchRegistrationOnboarding(h.db, &targetUser, &newStore, onboardingOrderPtr)

	regMethod := "password"
	if isGoogleAuth {
		regMethod = "google_sso"
	}
	storeIDForAudit := newStore.ID
	services.RecordActivity(services.RecordActivityParams{
		DB:          h.db,
		StoreID:     &storeIDForAudit,
		UserID:      &targetUser.ID,
		ActorRole:   "merchant",
		ActorName:   targetUser.Name,
		ActorEmail:  targetUser.Email,
		Action:      "auth.register",
		Category:    "security",
		EntityType:  "user",
		EntityID:    &targetUser.ID,
		EntityTitle: targetUser.Email,
		Description: fmt.Sprintf("Akun %s mendaftar (%s) dan mulai sesi admin katalog.", targetUser.Email, regMethod),
		Changes: map[string]interface{}{
			"auth_method": regMethod,
			"store_slug":  newStore.Slug,
			"plan":        requestedPlan,
		},
		IPAddress: c.IP(),
		UserAgent: c.Get("User-Agent"),
	})
	services.RecordActivity(services.RecordActivityParams{
		DB:          h.db,
		StoreID:     &storeIDForAudit,
		UserID:      &targetUser.ID,
		ActorRole:   "merchant",
		ActorName:   targetUser.Name,
		ActorEmail:  targetUser.Email,
		Action:      "store.create",
		Category:    "store",
		EntityType:  "store",
		EntityID:    &storeIDForAudit,
		EntityTitle: newStore.StoreTitle,
		Description: fmt.Sprintf("Membuat profil katalog baru '%s' (catavor.com/%s).", newStore.StoreTitle, newStore.Slug),
		Changes: map[string]interface{}{
			"slug": newStore.Slug,
			"plan": requestedPlan,
		},
		IPAddress: c.IP(),
		UserAgent: c.Get("User-Agent"),
	})
	if createdSubOrder.ID > 0 && requestedPlan != "free" {
		orderIDForAudit := createdSubOrder.ID
		services.RecordActivity(services.RecordActivityParams{
			DB:          h.db,
			StoreID:     &storeIDForAudit,
			UserID:      &targetUser.ID,
			ActorRole:   "merchant",
			ActorName:   targetUser.Name,
			ActorEmail:  targetUser.Email,
			Action:      "billing.subscription_order_created",
			Category:    "billing",
			EntityType:  "subscription_order",
			EntityID:    &orderIDForAudit,
			EntityTitle: createdSubOrder.OrderNumber,
			Description: fmt.Sprintf("Membuat tagihan langganan %s (%s) via %s.", createdSubOrder.OrderNumber, services.ResolveFriendlyPlanName(h.db, createdSubOrder.PlanCode), services.FormatOrderPaymentChannelLabel(createdSubOrder.PaymentMode, createdSubOrder.PaymentMethod, createdSubOrder.GatewayProvider)),
			Changes: map[string]interface{}{
				"plan_code":      createdSubOrder.PlanCode,
				"payment_mode":   createdSubOrder.PaymentMode,
				"payment_method": createdSubOrder.PaymentMethod,
				"payment_status": createdSubOrder.PaymentStatus,
				"final_amount":   createdSubOrder.FinalAmount,
			},
			IPAddress: c.IP(),
			UserAgent: c.Get("User-Agent"),
		})
	}

	setSessionCookie(c, h.cfg, token)

	respPayload := fiber.Map{
		"success":       true,
		"authenticated": true,
		"message":       regMsg,
		"payment_url":   paymentURL,
		"stores":        []StoreSummary{singleSummary},
		"active_store":  singleSummary,
		"user": fiber.Map{
			"id":                  targetUser.ID,
			"name":                targetUser.Name,
			"email":               targetUser.Email,
			"is_password_changed": true,
			"store_slug":          newStore.Slug,
			"store_title":         newStore.StoreTitle,
			"store_theme":         newStore.StoreTheme,
			"store_plan":          newStore.Plan,
			"payment_status":      newStore.PaymentStatus,
		},
	}
	if createdSubOrder.ID > 0 && createdSubOrder.PaymentStatus != "paid" {
		if createdSubOrder.PaymentMode == "gateway_aulaa" && createdSubOrder.FinalAmount.IsPositive() && paymentURL == "" {
			respPayload["requires_payment_action"] = true
		}
		respPayload["pending_order"] = fiber.Map{
			"id":             createdSubOrder.ID,
			"order_number":   createdSubOrder.OrderNumber,
			"plan_code":      createdSubOrder.PlanCode,
			"final_amount":   createdSubOrder.FinalAmount,
			"unique_code":    createdSubOrder.UniqueCode,
			"payment_status": createdSubOrder.PaymentStatus,
			"payment_method": createdSubOrder.PaymentMethod,
			"payment_mode":   createdSubOrder.PaymentMode,
			"expires_at":     createdSubOrder.ExpiresAt,
		}
	}

	return c.JSON(respPayload)
}

func (h *AuthHandler) GoogleAuth(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var req GoogleAuthRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	credentialStr := req.Credential
	if credentialStr == "" {
		credentialStr = req.IDToken
	}
	if credentialStr == "" {
		credentialStr = req.Token
	}

	if credentialStr == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Kredensial token resmi Google wajib disertakan.",
		})
	}

	// Cryptographically verify Google credential via official Google endpoints
	verifier := h.googleVerifier
	if verifier == nil {
		verifier = verifyGoogleCredential
	}
	var expectedGoogleClientID string
	if h.cfg != nil {
		expectedGoogleClientID = h.cfg.GoogleClientID
	}
	verifiedEmail, verifiedName, verifiedGoogleID, verifiedAvatar, err := verifier(credentialStr, expectedGoogleClientID)
	if err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Verifikasi otentikasi Google gagal.",
		})
	}

	email := verifiedEmail
	name := verifiedName
	if name == "" {
		name = strings.TrimSpace(req.Name)
	}
	googleID := verifiedGoogleID
	avatar := verifiedAvatar
	if avatar == "" {
		avatar = strings.TrimSpace(req.Avatar)
	}

	if email == "" {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mendapatkan email dari otentikasi Google.",
		})
	}

	email = strings.ToLower(email)

	// Check if user already exists
	var user models.User
	query := preloadUserStores(h.db.Preload("Store")).Where("LOWER(email) = ?", email)
	if googleID != "" {
		query = preloadUserStores(h.db.Preload("Store")).Where("LOWER(email) = ? OR google_id = ?", email, googleID)
	}

	err = query.First(&user).Error

	// CASE A: USER ALREADY EXISTS (LOGIN FLOW)
	if err == nil {
		// SECURITY (N-14 & Cloudflare Audit): cegah pengambilalihan akun via Google SSO mismatch.
		// Jika akun sudah memiliki google_id tertaut, google_id kredensial Google saat ini WAJIB cocok.
		if user.GoogleID != nil && *user.GoogleID != "" && *user.GoogleID != googleID {
			logAuthEvent(h.db, c, "AUTH_GOOGLE_IDENTITY_MISMATCH", "Percobaan Google SSO dengan ID Google berbeda ditolak", &user, map[string]interface{}{
				"method":             "google_sso",
				"stored_google_id":   *user.GoogleID,
				"incoming_google_id": googleID,
			})
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"success": false,
				"code":    "GOOGLE_IDENTITY_MISMATCH",
				"message": "Autentikasi gagal: identitas akun Google tidak cocok dengan akun yang telah terdaftar.",
			})
		}
		if strings.ToLower(strings.TrimSpace(user.Email)) != email {
			logAuthEvent(h.db, c, "AUTH_GOOGLE_EMAIL_MISMATCH", "Percobaan Google SSO dengan email berbeda ditolak", &user, map[string]interface{}{
				"method":         "google_sso",
				"stored_email":   user.Email,
				"incoming_email": email,
			})
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"success": false,
				"code":    "GOOGLE_EMAIL_MISMATCH",
				"message": "Autentikasi gagal: email akun Google tidak cocok dengan akun yang terhubung.",
			})
		}

		// N-14: akun yang emailnya belum diverifikasi tidak boleh diambil alih
		// lewat Google SSO. Penjagaan hanya berlaku bila akun ini BELUM pernah
		// ditautkan ke Google (google_id kosong). Akun yang sudah punya
		// google_id berarti pemiliknya dulu masuk lewat Google dan emailnya
		// memang terverifikasi di sisi Google — mengunci mereka akan
		// menutup akses pemilik sah (terbukti 5 akun seperti ini di data
		// produksi).
		belumTertautGoogle := user.GoogleID == nil || *user.GoogleID == ""
		if user.EmailVerifiedAt == nil && belumTertautGoogle {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"message": "Akun dengan email ini belum diverifikasi. Selesaikan verifikasi email terlebih dahulu, atau masuk menggunakan kata sandi.",
			})
		}

		if belumTertautGoogle && googleID != "" {
			user.GoogleID = &googleID
			h.db.Save(&user)
		}

		isPlatformAdmin := strings.EqualFold(user.PlatformRole, "superadmin") || user.IsPlatformStaff()
		requestedPortal := strings.ToLower(strings.TrimSpace(req.Portal))
		if requestedPortal == "" {
			requestedPortal = strings.ToLower(strings.TrimSpace(c.Get("X-Auth-Portal")))
		}
		if isPlatformAdmin {
			if requestedPortal != "admin" {
				logAuthEvent(h.db, c, "AUTH_LOGIN_PORTAL_MISMATCH", "Percobaan Google SSO akun staf pengelola melalui portal merchant ditolak (stealth)", &user, map[string]interface{}{
					"method": "google_sso",
					"portal": requestedPortal,
					"reason": "admin_on_merchant_portal",
				})
				return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
					"success": false,
					"message": "Autentikasi gagal. Akun tidak memiliki izin untuk masuk melalui portal ini.",
				})
			}
		} else {
			if requestedPortal == "admin" {
				logAuthEvent(h.db, c, "AUTH_LOGIN_PORTAL_MISMATCH", "Percobaan Google SSO akun merchant melalui portal pengelola ditolak", &user, map[string]interface{}{
					"method": "google_sso",
					"portal": requestedPortal,
					"reason": "merchant_on_admin_portal",
				})
				return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
					"success":         false,
					"code":            "PORTAL_ACCESS_DENIED",
					"message":         "Akun Anda tidak memiliki hak akses ke konsol pengelola platform. Silakan masuk melalui portal merchant di /login.",
					"redirect_portal": "/login",
				})
			}
			if user.IsBlacklisted {
				return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
					"success": false,
					"code":    "USER_BLACKLISTED",
					"message": "Akun Anda telah dinonaktifkan secara permanen karena pelanggaran pedoman platform.",
				})
			}
		}

		targetSlug := cleanSlug(req.StoreSlug)
		if targetSlug == "" {
			targetSlug = cleanSlug(c.Get("X-Store-Slug"))
		}
		storeList, activeStore := buildStoreSummaries(h.db, user.Stores, user.Store, targetSlug)

		if !isPlatformAdmin && len(storeList) == 0 && (len(user.Stores) > 0 || user.Store != nil) {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"code":    "ALL_STORES_BANNED",
				"message": "Akun dan seluruh profil katalog Anda telah dinonaktifkan secara permanen oleh platform karena pelanggaran kepatuhan.",
			})
		}

		primaryStore := sessionStore(&user, activeStore.ID)

		allowSession, gateErr := h.evaluateMFASessionGate(c, &user, "google_sso", targetSlug, storeList, activeStore)
		if !allowSession {
			return gateErr
		}

		token, _, _, err := h.mintDurableSession(c, &user, primaryStore, middleware.TokenOptions{
			MFAVerified: false,
		})
		if err != nil {
			return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
				"success": false,
				"code":    "SESSION_STORAGE_ERROR",
				"message": "Gagal menyimpan sesi login secara aman.",
			})
		}

		// Touch store activity upon Google login
		services.TouchStoreActivity(h.db, activeStore.ID)

		// Industry Standard Security: Detect logins from new or unrecognized devices / browsers
		var previousLoginCount int64
		h.db.Model(&models.ActivityLog{}).Where(
			"user_id = ? AND category = 'security' AND action = 'auth.login'",
			user.ID,
		).Count(&previousLoginCount)

		if previousLoginCount > 0 {
			var matchUA int64
			h.db.Model(&models.ActivityLog{}).Where(
				"user_id = ? AND category = 'security' AND action = 'auth.login' AND user_agent = ?",
				user.ID, c.Get("User-Agent"),
			).Count(&matchUA)

			if matchUA == 0 {
				// Unrecognized device / browser detected! Enqueue security alert email
				subj, body := services.BuildNewDeviceLoginSecurityEmail(user.Name, user.Email, c.Get("User-Agent"), c.IP())
				_, _ = services.EnqueueEmail(user.Email, user.Name, "Catavor Keamanan", subj, body, "security_alert", fmt.Sprintf("new_dev_%d_%d", user.ID, time.Now().Unix()))
			}
		}

		var activeStoreID *uint
		if activeStore.ID > 0 {
			activeStoreID = &activeStore.ID
		}
		services.RecordActivity(services.RecordActivityParams{
			DB:          h.db,
			StoreID:     activeStoreID,
			UserID:      &user.ID,
			ActorRole:   "merchant",
			ActorName:   user.Name,
			ActorEmail:  user.Email,
			Action:      "auth.login",
			Category:    "security",
			EntityType:  "user",
			EntityID:    &user.ID,
			EntityTitle: user.Email,
			Description: fmt.Sprintf("Pengguna %s (%s) berhasil login via Google SSO.", user.Name, user.Email),
			IPAddress:   c.IP(),
			UserAgent:   c.Get("User-Agent"),
		})

		setSessionCookie(c, h.cfg, token)
		var existingGRT string
		if len(storeList) == 0 && user.GoogleID != nil && *user.GoogleID != "" {
			if tok, gErr := h.IssueGoogleRegistrationToken(user.Email, *user.GoogleID); gErr == nil {
				existingGRT = tok
				setGoogleRegCookie(c, h.cfg, tok)
			}
		}

		respMap := fiber.Map{
			"success":                  true,
			"authenticated":            true,
			"is_new_user":              false,
			"message":                  "Login Google berhasil!",
			"is_password_changed":      true,
			"has_custom_password":      user.HasCustomPassword,
			"stores":                   storeList,
			"stores_count":             len(storeList),
			"requires_store_selection": activeStore.ID == 0 && len(storeList) > 0,
			"active_store":             activeStore,
			"user": fiber.Map{
				"id":                  user.ID,
				"name":                user.Name,
				"email":               user.Email,
				"google_id":           user.GoogleID,
				"avatar":              avatar,
				"has_custom_password": user.HasCustomPassword,
				"store_slug":          activeStore.Slug,
				"store_title":         activeStore.StoreTitle,
				"store_theme":         activeStore.StoreTheme,
				"store_plan":          activeStore.Plan,
				"payment_status":      activeStore.PaymentStatus,
			},
		}
		if existingGRT != "" {
			respMap["google_registration_token"] = existingGRT
		}
		return c.JSON(respMap)
	}

	// CASE B: NEW USER (REGISTRATION FLOW)
	storeName := security.SanitizePlainText(req.StoreName, 100)
	storeSlug := cleanSlug(security.SanitizePlainText(req.StoreSlug, 50))

	if storeName == "" || storeSlug == "" {
		regToken, _ := h.IssueGoogleRegistrationToken(email, googleID)
		setGoogleRegCookie(c, h.cfg, regToken)
		return c.JSON(fiber.Map{
			"success":                   true,
			"is_new_user":               true,
			"requires_store_info":       true,
			"google_registration_token": regToken,
			"message":                   "Otentikasi Google berhasil! Silakan tentukan Nama Toko dan Link Username Anda.",
			"google_data": fiber.Map{
				"name":                      name,
				"email":                     email,
				"google_id":                 googleID,
				"avatar":                    avatar,
				"google_registration_token": regToken,
			},
		})
	}

	if len(storeSlug) < 3 {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Link username toko minimal 3 karakter.",
		})
	}

	if IsReservedSlug(storeSlug) {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Link username toko \"" + storeSlug + "\" dicadangkan untuk sistem platform.",
		})
	}

	var blacklistedSlugCount int64
	h.db.Model(&models.BlacklistedSlug{}).Where("LOWER(slug) = ?", storeSlug).Count(&blacklistedSlugCount)
	if blacklistedSlugCount > 0 {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Pendaftaran ditolak: Link username toko ini telah dinonaktifkan secara permanen oleh platform dan tidak dapat digunakan kembali.",
		})
	}

	var bannedStoreCount int64
	h.db.Model(&models.Store{}).Where("LOWER(slug) = ? AND (is_blacklisted = true OR dormancy_status = 'banned')", storeSlug).Count(&bannedStoreCount)
	if bannedStoreCount > 0 {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Pendaftaran ditolak: Link username toko ini telah dinonaktifkan secara permanen dan tidak dapat digunakan kembali.",
		})
	}

	// Validate slug uniqueness
	var existingStore models.Store
	if err := h.db.Where("LOWER(slug) = ?", storeSlug).First(&existingStore).Error; err == nil {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Link username toko \"" + storeSlug + "\" sudah digunakan. Silakan pilih username lain.",
		})
	}

	// Create new User + Store atomically in one transaction (compute bcrypt outside tx).
	now := time.Now().UTC()
	userName := name
	if userName == "" {
		userName = "Pemilik Toko"
	}

	newUser := models.User{
		Name:              userName,
		Email:             email,
		GoogleID:          &googleID,
		EmailVerifiedAt:   &now,
		IsPasswordChanged: true,
		HasCustomPassword: false,
	}
	_ = newUser.SetPassword("G_SSO_" + googleID + "_" + uuid.New().String()[:8])

	clientTimezone := services.NormalizeIANATimezone(req.Timezone)

	// N-13: paket berbayar TIDAK boleh aktif dari parameter request. Semua
	// registrasi lewat Google wajib mulai dari paket gratis; upgrade hanya
	// lewat alur berbayar (invoice + verifikasi admin) di Register().
	// Nilai `req.Plan` sengaja diabaikan di sini.
	_ = req.Plan

	plan := "free"
	var planExpiresAt *time.Time
	planStatus := "active"
	customDomainStatus := "none"
	paymentStatus := "free_active"

	// Universal Default Master Data
	defaultClasses, _ := json.Marshal([]string{"Pakaian & Busana", "Aksesoris & Fashion", "Gadget & Elektronik", "Kebutuhan Rumah Tangga", "Kerajinan Tangan"})
	defaultHabitats, _ := json.Marshal([]string{"Item Baru (Ready Stock)", "Pre-Order (PO)", "Varian Koleksi Khusus"})
	defaultStatuses, _ := json.Marshal([]string{"Tersedia (Ready Stock)", "Habis (Sold Out)", "Stok Terbatas (Limited)"})
	defaultShipping, _ := json.Marshal([]string{"Bisa Kirim Seluruh Indonesia", "Jabodetabek Saja", "Ambil Sendiri di Toko"})

	newStore := models.Store{
		Slug:                    storeSlug,
		StoreTitle:              storeName,
		StoreSlogan:             "Memudahkan pelanggan menjelajahi produk dan informasi bisnis.",
		Plan:                    plan,
		PlanStatus:              planStatus,
		PlanExpiresAt:           planExpiresAt,
		CustomDomainStatus:      customDomainStatus,
		PaymentStatus:           paymentStatus,
		StoreTheme:              "navy",
		Timezone:                clientTimezone,
		RegistrationTimezone:    clientTimezone,
		EnableWADirect:          true,
		EnableWARekber:          true,
		MasterClasses:           datatypes.JSON(defaultClasses),
		MasterHabitats:          datatypes.JSON(defaultHabitats),
		MasterStatuses:          datatypes.JSON(defaultStatuses),
		MasterShippingCoverages: datatypes.JSON(defaultShipping),
	}

	if txErr := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&newUser).Error; err != nil {
			if isUniqueConstraintErr(err) {
				return errors.New("DUPLICATE_EMAIL")
			}
			return err
		}
		newStore.UserID = newUser.ID
		if err := tx.Create(&newStore).Error; err != nil {
			if isUniqueConstraintErr(err) {
				return errors.New("DUPLICATE_SLUG")
			}
			return err
		}
		return nil
	}); txErr != nil {
		if strings.Contains(txErr.Error(), "DUPLICATE_EMAIL") {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Alamat email ini sudah terdaftar dalam sistem. Silakan masuk melalui halaman login.",
			})
		}
		if strings.Contains(txErr.Error(), "DUPLICATE_SLUG") {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Link username toko \"" + storeSlug + "\" sudah digunakan. Silakan pilih username lain.",
			})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mendaftarkan akun dan toko baru.",
		})
	}

	newSummary := StoreSummary{
		ID:            newStore.ID,
		Slug:          newStore.Slug,
		StoreTitle:    newStore.StoreTitle,
		StoreSlogan:   newStore.StoreSlogan,
		StoreTheme:    newStore.StoreTheme,
		Plan:          newStore.Plan,
		PaymentStatus: newStore.PaymentStatus,
	}
	allowNewGoogleSession, gGateErr := h.evaluateMFASessionGate(c, &newUser, "google_register", newStore.Slug, []StoreSummary{newSummary}, newSummary)
	if !allowNewGoogleSession {
		return gGateErr
	}

	token, _, _, gSessErr := h.mintDurableSession(c, &newUser, &newStore, middleware.TokenOptions{
		MFAVerified: false,
	})
	if gSessErr != nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"code":    "SESSION_STORAGE_ERROR",
			"message": "Pendaftaran tersimpan, namun sesi login gagal dibuat. Silakan masuk melalui halaman login.",
		})
	}
	services.DispatchRegistrationOnboarding(h.db, &newUser, &newStore, nil)
	setSessionCookie(c, h.cfg, token)

	return c.JSON(fiber.Map{
		"success":             true,
		"authenticated":       true,
		"is_new_user":         true,
		"message":             "Pendaftaran Google berhasil!",
		"is_password_changed": true,
		"has_custom_password": false,
		"stores":              []StoreSummary{newSummary},
		"stores_count":        1,
		"active_store":        newSummary,
		"user": fiber.Map{
			"id":                  newUser.ID,
			"name":                newUser.Name,
			"email":               newUser.Email,
			"avatar":              avatar,
			"has_custom_password": false,
			"store_slug":          newStore.Slug,
			"store_title":         newStore.StoreTitle,
			"store_theme":         newStore.StoreTheme,
			"store_plan":          newStore.Plan,
			"payment_status":      newStore.PaymentStatus,
		},
	})
}

// claimsEmailVerified menormalkan klaim `email_verified` dari Google.
// Google mengirim nilai ini sebagai bool (endpoint userinfo) maupun string
// "true"/"false" (sebagian respons tokeninfo), jadi keduanya harus diterima.
// Nilai yang tidak dikenali diperlakukan sebagai TIDAK terverifikasi
// (fail-closed).
func claimsEmailVerified(v any) bool {
	switch t := v.(type) {
	case bool:
		return t
	case string:
		return strings.EqualFold(strings.TrimSpace(t), "true")
	default:
		return false
	}
}

var (
	googleTokenInfoEndpoint = "https://oauth2.googleapis.com/tokeninfo"
	googleUserInfoEndpoint  = "https://www.googleapis.com/oauth2/v3/userinfo"
)

// verifyGoogleCredential cryptographically validates Google ID Token or Access Token via official Google endpoints
func verifyGoogleCredential(credentialStr string, expectedClientID string) (email, name, googleID, avatar string, err error) {
	expectedClientID = strings.TrimSpace(expectedClientID)
	if expectedClientID == "" {
		return "", "", "", "", fmt.Errorf("layanan Google SSO belum dikonfigurasi pada server (GOOGLE_CLIENT_ID kosong)")
	}

	credentialStr = strings.TrimSpace(credentialStr)
	if credentialStr == "" {
		return "", "", "", "", fmt.Errorf("kredensial Google kosong")
	}

	client := &http.Client{
		Timeout: 8 * time.Second,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			return http.ErrUseLastResponse
		},
	}

	// 1. Validate ID Token using Google TokenInfo endpoint (verifies Google's RSA signature, issuer, audience, and expiry)
	tURL := googleTokenInfoEndpoint + "?id_token=" + url.QueryEscape(credentialStr)
	resp, tErr := client.Get(tURL)
	if tErr == nil && resp.StatusCode == http.StatusOK {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 64*1024))
		_ = resp.Body.Close()
		var gMap struct {
			Email         string `json:"email"`
			EmailVerified any    `json:"email_verified"`
			Name          string `json:"name"`
			Sub           string `json:"sub"`
			Picture       string `json:"picture"`
			Aud           string `json:"aud"`
			Iss           string `json:"iss"`
		}
		if err := json.Unmarshal(body, &gMap); err == nil && gMap.Email != "" && gMap.Sub != "" {
			if expectedClientID != "" && gMap.Aud != expectedClientID {
				return "", "", "", "", fmt.Errorf("token Google audience tidak cocok dengan konfigurasi aplikasi")
			}
			if gMap.Iss != "" && gMap.Iss != "https://accounts.google.com" && gMap.Iss != "accounts.google.com" {
				return "", "", "", "", fmt.Errorf("issuer token Google tidak valid")
			}
			if !claimsEmailVerified(gMap.EmailVerified) {
				return "", "", "", "", fmt.Errorf("email Google belum terverifikasi")
			}
			return strings.ToLower(strings.TrimSpace(gMap.Email)), gMap.Name, gMap.Sub, gMap.Picture, nil
		}
	} else if resp != nil {
		_ = resp.Body.Close()
	}

	// 2. Fallback: Validate OAuth2 Access Token — WAJIB periksa audience (aud/azp) lewat tokeninfo
	// terlebih dahulu bila GOOGLE_CLIENT_ID dikonfigurasi, agar access token dari aplikasi OAuth pihak ketiga
	// tidak dapat dipakai menembus autentikasi Catavor (RFC 9700 / Confused Deputy Prevention).
	if expectedClientID != "" {
		atURL := googleTokenInfoEndpoint + "?access_token=" + url.QueryEscape(credentialStr)
		atResp, atErr := client.Get(atURL)
		if atErr != nil || atResp == nil || atResp.StatusCode != http.StatusOK {
			if atResp != nil {
				_ = atResp.Body.Close()
			}
			return "", "", "", "", fmt.Errorf("access token Google tidak valid")
		}
		atBody, _ := io.ReadAll(io.LimitReader(atResp.Body, 64*1024))
		_ = atResp.Body.Close()
		var atInfo struct {
			Aud string `json:"aud"`
			Azp string `json:"azp"`
		}
		if json.Unmarshal(atBody, &atInfo) != nil || (atInfo.Aud != expectedClientID && atInfo.Azp != expectedClientID) {
			return "", "", "", "", fmt.Errorf("access token Google bukan diterbitkan untuk aplikasi ini")
		}
	}

	uReq, uErr := http.NewRequest("GET", googleUserInfoEndpoint, nil)
	if uErr == nil {
		uReq.Header.Set("Authorization", "Bearer "+credentialStr)
		uResp, err := client.Do(uReq)
		if err == nil && uResp.StatusCode == http.StatusOK {
			uBody, _ := io.ReadAll(io.LimitReader(uResp.Body, 64*1024))
			_ = uResp.Body.Close()
			var uMap struct {
				Email         string `json:"email"`
				EmailVerified any    `json:"email_verified"`
				Name          string `json:"name"`
				Sub           string `json:"sub"`
				Picture       string `json:"picture"`
			}
			if err := json.Unmarshal(uBody, &uMap); err == nil && uMap.Email != "" && uMap.Sub != "" {
				if !claimsEmailVerified(uMap.EmailVerified) {
					return "", "", "", "", fmt.Errorf("email Google belum terverifikasi")
				}
				return strings.ToLower(strings.TrimSpace(uMap.Email)), uMap.Name, uMap.Sub, uMap.Picture, nil
			}
		} else if uResp != nil {
			_ = uResp.Body.Close()
		}
	}

	return "", "", "", "", fmt.Errorf("token otentikasi Google tidak valid atau telah kedaluwarsa")
}

// VerifyToken checks token validity, returns fresh user profile & store state
func (h *AuthHandler) VerifyToken(c *fiber.Ctx) error {
	c.Set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
	c.Set("Pragma", "no-cache")
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"code":    "USER_NOT_FOUND",
			"message": "Pengguna tidak ditemukan.",
		})
	}

	isPlatformAdmin := strings.EqualFold(user.PlatformRole, "superadmin") ||
		user.IsPlatformStaff()

	if !isPlatformAdmin && user.IsBlacklisted {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "ACCOUNT_BANNED",
			"message": "Akun dan profil katalog Anda telah dinonaktifkan secara permanen karena pelanggaran pedoman platform. Sesi login telah dicabut.",
		})
	}

	targetSlug := c.Get("X-Store-Slug")
	if targetSlug == "" {
		if s, ok := c.Locals("store_slug").(string); ok && s != "" {
			targetSlug = s
		}
	}
	storeList, activeStore := buildStoreSummaries(h.db, user.Stores, user.Store, targetSlug)

	if !isPlatformAdmin && len(storeList) == 0 {
		var totalStoresCount int64
		h.db.Model(&models.Store{}).Where("user_id = ?", user.ID).Count(&totalStoresCount)
		if totalStoresCount > 0 {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success":       false,
				"code":          "ACCOUNT_BANNED",
				"message":       "Seluruh profil katalog Anda telah dinonaktifkan secara permanen oleh platform karena pelanggaran kepatuhan. Sesi login telah dicabut.",
				"banned_stores": buildBannedStoreSummaries(h.db, user.ID),
				"appeal_email":  "hello@catavor.com",
			})
		}
	}

	verifyBannedStores := buildBannedStoreSummaries(h.db, user.ID)
	return c.JSON(fiber.Map{
		"success":             true,
		"valid":               true,
		"message":             "Sesi token valid dan aktif.",
		"is_password_changed": user.IsPasswordChanged,
		"stores":              storeList,
		"banned_stores":       verifyBannedStores,
		"can_create_store":    !user.IsBlacklisted && len(verifyBannedStores) == 0,
		"active_store":        activeStore,
		"user": fiber.Map{
			"id":                  user.ID,
			"name":                user.Name,
			"email":               user.Email,
			"platform_role":       user.PlatformRole,
			"is_superadmin":       user.IsSuperadmin(),
			"is_admin":            user.IsPlatformStaff(),
			"permissions":         services.GetRBACServiceForDB(h.db).GetUserPermissions(user),
			"is_password_changed": user.IsPasswordChanged,
			"has_custom_password": user.HasCustomPassword,
			"store_slug":          activeStore.Slug,
			"store_title":         activeStore.StoreTitle,
			"store_theme":         activeStore.StoreTheme,
			"store_plan":          activeStore.Plan,
			"payment_status":      activeStore.PaymentStatus,
		},
	})
}

// RefreshToken issues a renewed JWT token with extended expiration for an active session
func (h *AuthHandler) RefreshToken(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"code":    "USER_NOT_FOUND",
			"message": "Pengguna tidak ditemukan.",
		})
	}

	isPlatformAdmin := strings.EqualFold(user.PlatformRole, "superadmin") ||
		user.IsPlatformStaff()

	if !isPlatformAdmin && user.IsBlacklisted {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "ACCOUNT_BANNED",
			"message": "Akun dan profil katalog Anda telah dinonaktifkan secara permanen karena pelanggaran pedoman platform. Sesi login telah dicabut.",
		})
	}

	targetSlug := c.Get("X-Store-Slug")
	storeList, activeStore := buildStoreSummaries(h.db, user.Stores, user.Store, targetSlug)

	if !isPlatformAdmin && len(storeList) == 0 {
		var totalStoresCount int64
		h.db.Model(&models.Store{}).Where("user_id = ?", user.ID).Count(&totalStoresCount)
		if totalStoresCount > 0 {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"code":    "ACCOUNT_BANNED",
				"message": "Seluruh profil katalog Anda telah dinonaktifkan secara permanen oleh platform karena pelanggaran kepatuhan. Sesi login telah dicabut.",
			})
		}
	}

	var currentStore *models.Store
	if activeStore.ID > 0 {
		for i := range user.Stores {
			if user.Stores[i].ID == activeStore.ID {
				currentStore = &user.Stores[i]
				break
			}
		}
	}
	if currentStore == nil {
		currentStore = user.Store
	}

	claims, _ := c.Locals("claims").(*middleware.JWTClaims)
	if claims == nil || strings.TrimSpace(claims.ID) == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"code":    "INVALID_TOKEN",
			"message": "Sesi autentikasi tidak valid. Silakan login kembali.",
		})
	}
	if claims.IsAbsoluteExpired() {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"code":    "SESSION_ABSOLUTE_EXPIRED",
			"message": "Sesi telah mencapai batas maksimum (7 hari). Silakan login kembali.",
		})
	}
	if decision := middleware.MfaPolicyForWithDB(h.db, user, claims, h.cfg); decision != nil {
		return c.Status(decision.Status).JSON(fiber.Map{
			"success": false,
			"code":    decision.RequireCode,
			"message": decision.Message,
		})
	}

	absExp := claims.GetAbsoluteExpiresAt()
	if absExp.IsZero() {
		absExp = time.Now().Add(7 * 24 * time.Hour)
	}

	newToken, newTokenID, newExpiresAt, err := middleware.GenerateTokenWithOptions(user, currentStore, h.cfg, middleware.TokenOptions{
		MFAVerified:       claims.MfaVerified,
		AuthAt:            claims.GetAuthTime(),
		AbsoluteExpiresAt: absExp,
	})
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memperpanjang sesi token.",
		})
	}

	if rotErr := services.RotateUserSessionTokenStrict(h.db, user.ID, claims.ID, newTokenID, newExpiresAt, c.IP()); rotErr != nil {
		if errors.Is(rotErr, services.ErrSessionNotFound) {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"success": false,
				"code":    "SESSION_REVOKED",
				"message": "Sesi login telah dicabut. Silakan masuk kembali.",
			})
		}
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"code":    "SESSION_STORAGE_ERROR",
			"message": "Gagal menyimpan perpanjangan sesi.",
		})
	}

	ttl := 72 * time.Hour
	if claims.ExpiresAt != nil {
		if remaining := time.Until(claims.ExpiresAt.Time); remaining > 0 {
			ttl = remaining
		}
	}
	database.BlacklistTokenWithGracePeriod(claims.ID, 30*time.Second, ttl)
	middleware.RegisterSessionFingerprint(newTokenID, c.IP(), c.Get("User-Agent"))

	setSessionCookie(c, h.cfg, newToken)
	c.Set("X-Refreshed-Token", "1")

	return c.JSON(fiber.Map{
		"success":             true,
		"authenticated":       true,
		"message":             "Sesi login berhasil diperpanjang.",
		"is_password_changed": user.IsPasswordChanged,
		"stores":              storeList,
		"active_store":        activeStore,
		"user": fiber.Map{
			"id":                  user.ID,
			"name":                user.Name,
			"email":               user.Email,
			"platform_role":       user.PlatformRole,
			"is_superadmin":       user.IsSuperadmin(),
			"is_admin":            user.IsPlatformStaff(),
			"permissions":         services.GetRBACServiceForDB(h.db).GetUserPermissions(user),
			"is_password_changed": user.IsPasswordChanged,
			"has_custom_password": user.HasCustomPassword,
			"store_slug":          activeStore.Slug,
			"store_title":         activeStore.StoreTitle,
			"store_theme":         activeStore.StoreTheme,
			"store_plan":          activeStore.Plan,
			"payment_status":      activeStore.PaymentStatus,
		},
	})
}

func (h *AuthHandler) Logout(c *fiber.Ctx) error {
	revokeTokenStr := func(rawToken string) {
		trimmed := strings.TrimSpace(rawToken)
		if trimmed == "" {
			return
		}
		if strings.HasPrefix(strings.ToLower(trimmed), "bearer ") {
			trimmed = strings.TrimSpace(trimmed[7:])
		}
		if h.cfg != nil && h.cfg.JWTSecret != "" {
			if claims, err := middleware.ParseJWTClaims(trimmed, h.cfg.JWTSecret); err == nil && claims != nil && claims.ID != "" {
				ttl := 72 * time.Hour
				if claims.ExpiresAt != nil {
					remaining := time.Until(claims.ExpiresAt.Time)
					if remaining > 0 {
						ttl = remaining
					}
				}
				database.BlacklistToken(claims.ID, ttl)
				middleware.RevokeSessionFingerprint(claims.ID)
				_ = services.RevokeSessionByTokenID(h.db, claims.ID)
			}
		}
	}

	// Revoke current JWT token via Blacklist (Redis & Memory) and Database
	if claims, ok := c.Locals("claims").(*middleware.JWTClaims); ok && claims != nil && claims.ID != "" {
		ttl := 72 * time.Hour
		if claims.ExpiresAt != nil {
			remaining := time.Until(claims.ExpiresAt.Time)
			if remaining > 0 {
				ttl = remaining
			}
		}
		database.BlacklistToken(claims.ID, ttl)
		middleware.RevokeSessionFingerprint(claims.ID)
		_ = services.RevokeSessionByTokenID(h.db, claims.ID)
	}

	// Double-revocation: ensure both cookie session and Authorization header token are revoked
	revokeTokenStr(c.Cookies(middleware.SessionCookieName))
	revokeTokenStr(c.Get("Authorization"))

	// SECURITY (M1): hapus cookie sesi HttpOnly dan cookie registrasi Google saat logout.
	clearSessionCookie(c, h.cfg)
	clearGoogleRegCookie(c, h.cfg)

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Logout berhasil. Sesi Anda telah ditutup dengan aman.",
	})
}

// ClearGoogleRegistration clears the HttpOnly catavor_google_reg cookie when a user backs out
// of Google SSO onboarding (e.g. returning to Step 1 or exiting the register wizard) so manual
// registration with another email is never bound to a prior Google SSO session.
// If an incomplete Google-only onboarding session cookie exists for a non-staff user with zero
// stores, that storeless onboarding session is also revoked and cleared; active merchant/staff
// sessions are never touched.
func (h *AuthHandler) ClearGoogleRegistration(c *fiber.Ctx) error {
	clearGoogleRegCookie(c, h.cfg)

	if h.db != nil && h.cfg != nil {
		if claims := middleware.ExtractOptionalClaims(c, h.cfg); claims != nil && claims.UserID > 0 && claims.ID != "" {
			var u models.User
			if err := h.db.Select("id", "google_id", "platform_role", "token_version").First(&u, claims.UserID).Error; err == nil {
				if !u.IsPlatformStaff() && u.GoogleID != nil && *u.GoogleID != "" {
					var storeCount int64
					h.db.Model(&models.Store{}).Where("user_id = ?", u.ID).Count(&storeCount)
					if storeCount == 0 {
						ttl := 24 * time.Hour
						if claims.ExpiresAt != nil {
							if remaining := time.Until(claims.ExpiresAt.Time); remaining > 0 {
								ttl = remaining
							}
						}
						database.BlacklistToken(claims.ID, ttl)
						middleware.RevokeSessionFingerprint(claims.ID)
						_ = services.RevokeSessionByTokenID(h.db, claims.ID)
						clearSessionCookie(c, h.cfg)
					}
				}
			}
		}
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Status registrasi Google SSO berhasil direset.",
	})
}

func (h *AuthHandler) UpdateProfile(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Autentikasi diperlukan.",
		})
	}
	if sseAuth, _ := c.Locals("sse_ticket_auth").(bool); sseAuth {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"code":    "SSE_TICKET_SCOPE_VIOLATION",
			"message": "Tiket stream notifikasi tidak dapat digunakan untuk mengubah profil akun.",
		})
	}

	var req UpdateProfileRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	now := time.Now().UTC()
	claims, _ := c.Locals("claims").(*middleware.JWTClaims)

	if req.Name != "" {
		user.Name = security.SanitizePlainText(req.Name, 100)
	}

	originalEmail := user.Email
	emailChanging := false
	var pendingNewEmail string
	if req.Email != "" && strings.ToLower(strings.TrimSpace(req.Email)) != strings.ToLower(strings.TrimSpace(user.Email)) {
		reqEmail := strings.ToLower(strings.TrimSpace(req.Email))
		if !security.ValidateEmail(reqEmail) {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Format email tidak valid.",
			})
		}
		var cnt int64
		h.db.Model(&models.User{}).Where("LOWER(email) = ? AND id != ?", reqEmail, user.ID).Count(&cnt)
		if cnt > 0 {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Email sudah digunakan oleh pengguna lain.",
			})
		}
		pendingNewEmail = reqEmail
		emailChanging = true
	}

	// Tolak lebih awal sebelum mengonsumsi OTP sekali pakai apabila akun wajib/aktif MFA
	// belum menyertakan kode faktor kedua pada perubahan kredensial, atau bila perubahan email tidak menyertakan token/OTP email baru.
	if emailChanging && strings.TrimSpace(req.NewEmailToken) == "" && strings.TrimSpace(req.NewEmailOTP) == "" {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"code":    "EMAIL_OTP_VERIFICATION_REQUIRED",
			"message": "Perubahan alamat email memerlukan verifikasi OTP ke alamat email baru tersebut. Silakan minta kode verifikasi email terlebih dahulu.",
		})
	}
	if emailChanging || req.Password != "" {
		if mfa.RequiresMFAWithDB(h.db, user, h.cfg != nil && h.cfg.MFAEnabled) {
			if !user.TwoFactorEnabled {
				return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
					"success": false,
					"code":    "MFA_SETUP_REQUIRED",
					"message": "Wajib mengaktifkan MFA sebelum mengubah kredensial akun.",
				})
			}
			if h.cfg == nil || !h.cfg.MFAEnabled || strings.TrimSpace(h.cfg.MFAEncryptionKey) == "" {
				return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
					"success": false,
					"code":    "MFA_SERVICE_UNAVAILABLE",
					"message": "Layanan MFA belum siap memproses perubahan kredensial.",
				})
			}
			earlyMFACode := strings.TrimSpace(req.MFACode)
			if earlyMFACode == "" {
				earlyMFACode = strings.TrimSpace(req.Code)
			}
			if earlyMFACode == "" {
				return c.Status(fiber.StatusPreconditionRequired).JSON(fiber.Map{
					"success": false,
					"code":    "MFA_STEP_UP_REQUIRED",
					"message": "Masukkan kode 6 digit authenticator atau kode cadangan untuk mengonfirmasi perubahan kredensial.",
				})
			}
		}
	}

	hadCustomPassword := user.HasCustomPassword && user.Password != ""
	passwordWasChanged := false
	otpReauthed := false
	passwordReauthed := false
	if strings.TrimSpace(req.CurrentPassword) != "" && (user.HasCustomPassword || user.Password != "") {
		lockIdent := strings.ToLower(strings.TrimSpace(originalEmail))
		if locked, retryRem := database.IsAccountLoginLocked(lockIdent); locked {
			return c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
				"success": false,
				"code":    "ACCOUNT_LOCKED",
				"message": fmt.Sprintf("Terlalu banyak percobaan kata sandi salah. Silakan tunggu %d detik sebelum mencoba kembali.", int(retryRem.Seconds())+1),
			})
		}
		if user.CheckPassword(req.CurrentPassword) {
			database.ResetLoginFailures(lockIdent)
			passwordReauthed = true
		} else {
			database.RecordLoginFailure(lockIdent)
		}
	}

	if req.Password != "" {
		if user.HasCustomPassword {
			if strings.TrimSpace(req.OTP) != "" {
				token, err := services.GetOTPService().VerifyOTP(originalEmail, strings.TrimSpace(req.OTP), "password_reset")
				if err != nil {
					return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
						"success": false,
						"message": safeErrMsg(err, "Permintaan tidak dapat diproses."),
					})
				}
				// SECURITY (N-11): token verifikasi wajib valid & terpakai.
				if !services.GetOTPService().ValidateAndConsumeToken(originalEmail, token, "password_reset") {
					return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
						"success": false,
						"message": "Token verifikasi tidak valid atau sudah kedaluwarsa. Silakan minta kode baru.",
					})
				}
				otpReauthed = true
			} else {
				if strings.TrimSpace(req.CurrentPassword) == "" {
					return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
						"success": false,
						"message": "Kata sandi saat ini wajib diisi untuk mengubah kata sandi akun.",
					})
				}
				if !passwordReauthed {
					return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
						"success": false,
						"message": "Kata sandi saat ini yang Anda masukkan salah.",
					})
				}
			}
		}

		if err := security.ValidatePassword(req.Password); err != nil {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": safeErrMsg(err, "Permintaan tidak dapat diproses."),
			})
		}
		if req.ConfirmPassword != "" && req.Password != req.ConfirmPassword {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Konfirmasi kata sandi tidak cocok.",
			})
		}

		if req.CurrentPassword != "" && strings.TrimSpace(req.CurrentPassword) == strings.TrimSpace(req.Password) {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Kata sandi baru tidak boleh sama dengan kata sandi saat ini.",
			})
		}
		if (user.HasCustomPassword || user.Password != "") && user.CheckPassword(req.Password) {
			return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
				"success": false,
				"message": "Kata sandi baru tidak boleh sama dengan kata sandi saat ini. Silakan gunakan kombinasi kata sandi yang berbeda.",
			})
		}

		passwordWasChanged = true
	}

	credentialChanged := emailChanging || passwordWasChanged
	var newToken string

	if credentialChanged {
		mfaActive := mfa.RequiresMFAWithDB(h.db, user, h.cfg != nil && h.cfg.MFAEnabled)
		settingFirstBackupPasswordSSO := passwordWasChanged && !hadCustomPassword
		sessionFresh := claims != nil && !claims.GetAuthTime().IsZero() && now.Sub(claims.GetAuthTime()) <= mfa.FreshReauthMaxAge
		googleReauthPeeked := PeekGoogleReauthToken(h.cfg, user, req.GoogleReauthToken)

		if settingFirstBackupPasswordSSO && !mfaActive && !otpReauthed {
			if !googleReauthPeeked {
				return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
					"success":                false,
					"code":                   "REAUTH_REQUIRED",
					"requires_google_reauth": true,
					"message":                "Penyetelan kata sandi cadangan pertama pada akun Google SSO memerlukan verifikasi ulang dengan Google terlebih dahulu.",
				})
			}
		} else if !sessionFresh && !passwordReauthed && !otpReauthed && !googleReauthPeeked {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"success": false,
				"code":    "REAUTH_REQUIRED",
				"message": "Perubahan email atau kata sandi memerlukan autentikasi segar (<= 10 menit) atau konfirmasi kata sandi saat ini.",
			})
		}
		if emailChanging {
			// Verifikasi bahwa pengguna sah memiliki akses ke alamat email baru (Anti Pre-Account Takeover)
			emailVerified := false
			if strings.TrimSpace(req.NewEmailToken) != "" {
				emailVerified = services.GetOTPService().ValidateAndConsumeToken(pendingNewEmail, req.NewEmailToken, "email_change")
			} else if strings.TrimSpace(req.NewEmailOTP) != "" {
				if _, err := services.GetOTPService().VerifyOTP(pendingNewEmail, req.NewEmailOTP, "email_change"); err == nil {
					emailVerified = true
				}
			}
			if !emailVerified {
				return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
					"success": false,
					"code":    "EMAIL_OTP_VERIFICATION_REQUIRED",
					"message": "Perubahan alamat email memerlukan verifikasi OTP ke alamat email baru tersebut. Silakan minta kode verifikasi email terlebih dahulu.",
				})
			}
			user.Email = pendingNewEmail
			nowUTC := time.Now().UTC()
			user.EmailVerifiedAt = &nowUTC
		}

		if mfaActive && !user.TwoFactorEnabled {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"code":    "MFA_SETUP_REQUIRED",
				"message": "Wajib mengaktifkan MFA sebelum mengubah kredensial akun.",
			})
		}

		if settingFirstBackupPasswordSSO && !mfaActive && !otpReauthed {
			if !ConsumeGoogleReauthToken(h.cfg, user, req.GoogleReauthToken) {
				return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
					"success":                false,
					"code":                   "REAUTH_REQUIRED",
					"requires_google_reauth": true,
					"message":                "Token verifikasi ulang Google tidak valid atau sudah digunakan. Silakan verifikasi ulang dengan Google.",
				})
			}
		} else if googleReauthPeeked {
			_ = ConsumeGoogleReauthToken(h.cfg, user, req.GoogleReauthToken)
		}

		if passwordWasChanged {
			if err := user.SetPassword(req.Password); err != nil {
				return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
					"success": false,
					"message": "Gagal mengenkripsi kata sandi.",
				})
			}
			user.HasCustomPassword = true
			user.IsPasswordChanged = true
		}

		candidateTokenID := uuid.New().String()
		hours := 12
		if h.cfg != nil && h.cfg.JWTExpirationHours > 0 {
			hours = h.cfg.JWTExpirationHours
		}
		newExpiresAt := now.Add(time.Duration(hours) * time.Hour)
		absExp := now.Add(7 * 24 * time.Hour)
		if claims != nil && !claims.GetAbsoluteExpiresAt().IsZero() {
			absExp = claims.GetAbsoluteExpiresAt()
		}

		var revoked []string
		var evicted []string

		if mfaActive {
			if h.cfg == nil || !h.cfg.MFAEnabled || strings.TrimSpace(h.cfg.MFAEncryptionKey) == "" {
				return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
					"success": false,
					"code":    "MFA_SERVICE_UNAVAILABLE",
					"message": "Layanan MFA belum siap memproses perubahan kredensial.",
				})
			}
			mfaCode := strings.TrimSpace(req.MFACode)
			if mfaCode == "" {
				mfaCode = strings.TrimSpace(req.Code)
			}
			if mfaCode == "" {
				return c.Status(fiber.StatusPreconditionRequired).JSON(fiber.Map{
					"success": false,
					"code":    "MFA_STEP_UP_REQUIRED",
					"message": "Masukkan kode 6 digit authenticator atau kode cadangan untuk mengonfirmasi perubahan kredensial.",
				})
			}
			failCtx := "credchange-u"
			if claims != nil && claims.ID != "" {
				failCtx = "cred:" + claims.ID
			}
			_, stepErr := mfa.VerifyStepUpAndMutate(
				h.db,
				h.cfg.MFAEncryptionKey,
				user.ID,
				mfaCode,
				req.FactorType,
				failCtx,
				now,
				func(tx *gorm.DB, lockedUser *models.User, usedFactor string) error {
					user.TokenVersion = lockedUser.TokenVersion + 1
					user.TwoFactorLastTOTPStep = lockedUser.TwoFactorLastTOTPStep
					user.TwoFactorBackupCodesHash = lockedUser.TwoFactorBackupCodesHash
					if err := tx.Save(user).Error; err != nil {
						return err
					}
					var revErr error
					revoked, revErr = services.RevokeUserSessionsTx(tx, user.ID, "", now)
					if revErr != nil {
						return revErr
					}
					_, ev, sErr := services.CreateUserSessionTx(tx, user.ID, candidateTokenID, newExpiresAt, c.IP(), c.Get("User-Agent"), now)
					if sErr != nil {
						return sErr
					}
					evicted = ev
					return nil
				},
			)
			if stepErr != nil {
				switch {
				case errors.Is(stepErr, mfa.ErrFactorLocked):
					return c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
						"success": false,
						"code":    "MFA_LOCKED",
						"message": "Terlalu banyak kode salah. Faktor kedua sementara dikunci.",
					})
				case errors.Is(stepErr, mfa.ErrReplay):
					return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
						"success": false,
						"code":    "MFA_CODE_REUSED",
						"message": "Kode ini sudah dipakai. Tunggu kode berikutnya.",
					})
				case errors.Is(stepErr, mfa.ErrFactorInvalid):
					return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
						"success": false,
						"code":    "MFA_CODE_INVALID",
						"message": "Kode verifikasi faktor kedua salah.",
					})
				default:
					return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
						"success": false,
						"code":    "MFA_STORAGE_ERROR",
						"message": "Gagal memperbarui kredensial akun.",
					})
				}
			}
		} else {
			user.TokenVersion++
			txErr := h.db.Transaction(func(tx *gorm.DB) error {
				if err := tx.Save(user).Error; err != nil {
					return err
				}
				var revErr error
				revoked, revErr = services.RevokeUserSessionsTx(tx, user.ID, "", now)
				if revErr != nil {
					return revErr
				}
				_, ev, sErr := services.CreateUserSessionTx(tx, user.ID, candidateTokenID, newExpiresAt, c.IP(), c.Get("User-Agent"), now)
				if sErr != nil {
					return sErr
				}
				evicted = ev
				return nil
			})
			if txErr != nil {
				log.Error().Err(txErr).Msg("UpdateProfile credential tx failed")
				return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
					"success": false,
					"message": "Gagal memperbarui kredensial profil.",
				})
			}
		}

		if claims != nil && claims.ID != "" {
			services.GetNotificationHub().UpdateClientSessionToken(claims.ID, candidateTokenID)
		}
		services.BlacklistTokenIDs(revoked, 72*time.Hour)
		services.BlacklistTokenIDs(evicted, 72*time.Hour)

		activeStore, _ := c.Locals("store").(*models.Store)
		if activeStore == nil {
			activeStore = user.Store
		}
		if activeStore == nil && h.db != nil {
			var fallbackStore models.Store
			if err := h.db.Where("user_id = ? AND dormancy_status != 'banned' AND is_blacklisted = false", user.ID).
				Order("id ASC").First(&fallbackStore).Error; err == nil {
				activeStore = &fallbackStore
			}
		}
		signedTok, _, _, signErr := middleware.GenerateTokenWithOptions(user, activeStore, h.cfg, middleware.TokenOptions{
			TokenID:           candidateTokenID,
			MFAVerified:       mfaActive || (claims != nil && claims.MfaVerified),
			AuthAt:            now,
			AbsoluteExpiresAt: absExp,
		})
		if signErr != nil {
			_ = services.RevokeSessionByTokenID(h.db, candidateTokenID)
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal menerbitkan sesi baru setelah perubahan kredensial.",
			})
		}
		newToken = signedTok
		middleware.RegisterSessionFingerprint(candidateTokenID, c.IP(), c.Get("User-Agent"))
		setSessionCookie(c, h.cfg, newToken)
		c.Set("X-Refreshed-Token", "1")
	} else {
		if err := h.db.Save(user).Error; err != nil {
			log.Error().Err(err).Msg("UpdateProfile DB.Save failed")
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal memperbarui profil.",
			})
		}
	}

	actorRole := user.PlatformStaffRoleLabel()
	action := "auth.profile_updated"
	desc := fmt.Sprintf("Pengguna %s memperbarui data profil.", user.Name)
	if passwordWasChanged {
		action = "auth.password_changed"
		desc = fmt.Sprintf("Pengguna %s berhasil mengganti kata sandi akun.", user.Name)
	} else if emailChanging {
		action = "auth.email_changed"
		desc = fmt.Sprintf("Pengguna %s mengubah alamat email akun menjadi %s.", user.Name, user.Email)
	}

	activeProfileStore, _ := c.Locals("store").(*models.Store)
	if activeProfileStore == nil {
		activeProfileStore = user.Store
	}
	if activeProfileStore == nil && h.db != nil {
		var fallbackStore models.Store
		if err := h.db.Where("user_id = ? AND dormancy_status != 'banned' AND is_blacklisted = false", user.ID).
			Order("id ASC").First(&fallbackStore).Error; err == nil {
			activeProfileStore = &fallbackStore
		}
	}
	profileAuditStoreID := resolveUserAuditStoreID(h.db, c, user)
	if profileAuditStoreID == nil && activeProfileStore != nil && activeProfileStore.ID > 0 && !user.IsPlatformStaff() {
		sid := activeProfileStore.ID
		profileAuditStoreID = &sid
	}

	services.RecordActivity(services.RecordActivityParams{
		DB:          h.db,
		StoreID:     profileAuditStoreID,
		UserID:      &user.ID,
		ActorRole:   actorRole,
		ActorName:   user.Name,
		ActorEmail:  user.Email,
		Action:      action,
		Category:    "security",
		EntityType:  "user",
		EntityID:    &user.ID,
		EntityTitle: user.Email,
		Description: desc,
		IPAddress:   c.IP(),
		UserAgent:   c.Get("User-Agent"),
	})

	if passwordWasChanged {
		subj, body := services.BuildPasswordChangedSecurityEmail(user.Name, user.Email, c.Get("User-Agent"), c.IP())
		_, _ = services.EnqueueEmail(user.Email, user.Name, "Catavor Keamanan", subj, body, "security_alert", fmt.Sprintf("pwd_change_%d_%d", user.ID, time.Now().Unix()))
	}
	if emailChanging && originalEmail != "" {
		alertSubj, alertBody := services.BuildEmailChangedSecurityEmail(user.Name, originalEmail, user.Email, c.Get("User-Agent"), c.IP())
		_, _ = services.EnqueueEmail(originalEmail, user.Name, "Catavor Keamanan", alertSubj, alertBody, "security_alert", fmt.Sprintf("email_change_%d_%d", user.ID, time.Now().Unix()))
	}

	userPayload := fiber.Map{
		"id":                  user.ID,
		"name":                user.Name,
		"email":               user.Email,
		"platform_role":       user.PlatformRole,
		"is_superadmin":       user.IsSuperadmin(),
		"is_admin":            user.IsPlatformStaff(),
		"permissions":         services.GetRBACServiceForDB(h.db).GetUserPermissions(user),
		"is_password_changed": user.IsPasswordChanged,
		"has_custom_password": user.HasCustomPassword,
	}
	if activeProfileStore != nil && activeProfileStore.ID > 0 {
		userPayload["store_slug"] = activeProfileStore.Slug
		userPayload["store_title"] = activeProfileStore.StoreTitle
		userPayload["store_theme"] = activeProfileStore.StoreTheme
		userPayload["store_plan"] = activeProfileStore.Plan
		userPayload["payment_status"] = activeProfileStore.PaymentStatus
		userPayload["dormancy_status"] = activeProfileStore.DormancyStatus
		userPayload["suspension_reason"] = activeProfileStore.SuspensionReason
		userPayload["is_blacklisted"] = user.IsBlacklisted || activeProfileStore.IsBlacklisted
	}

	resMap := fiber.Map{
		"success": true,
		"message": "Profil dan kata sandi berhasil diperbarui.",
		"user":    userPayload,
	}
	if newToken != "" {
		resMap["authenticated"] = true
	}

	return c.JSON(resMap)
}

// CheckEmail validates email syntax for registration wizard without leaking account existence.
// Returns uniform anti-enumeration availability (N-17); duplicate account notices are handled privately via email.
func (h *AuthHandler) CheckEmail(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}

	var req CheckEmailRequest
	if err := c.BodyParser(&req); err != nil {
		if uErr := json.Unmarshal(c.Body(), &req); uErr != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Format permintaan tidak valid.",
			})
		}
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	if email == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Alamat email wajib disertakan.",
		})
	}

	if !security.ValidateEmail(email) {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Format alamat email tidak valid.",
		})
	}

	return c.JSON(fiber.Map{
		"success":   true,
		"available": true,
		"message":   "Silakan lanjutkan proses verifikasi email Anda.",
	})
}

// SendRegistrationOTP issues a 6-digit email OTP for manual registration.
func (h *AuthHandler) SendRegistrationOTP(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var req SendRegistrationOTPRequest
	if err := c.BodyParser(&req); err != nil {
		if uErr := json.Unmarshal(c.Body(), &req); uErr != nil {
			// SECURITY: jangan pernah echo err.Error() atau body request ke klien
			// (body bisa memuat kredensial). Detail hanya ke log server.
			log.Warn().
				Err(err).
				Str("parse_error", uErr.Error()).
				Str("path", c.Path()).
				Str("ip", c.IP()).
				Msg("SendRegistrationOTP: invalid request body")
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Format data tidak valid.",
			})
		}
	}

	// Security Defense: Anti-bot honeypot check.
	// N-17: balasan honeypot juga harus memakai pesan seragam — pesan berbeda
	// akan berfungsi sebagai oracle status email bagi penyerang.
	if security.IsBotHoneypotTriggered(req.WebsiteHP) {
		return c.JSON(fiber.Map{
			"success": true,
			"message": "Jika email tersebut dapat digunakan, kode OTP 6-digit telah dikirimkan ke kotak masuk Anda.",
		})
	}

	reqEmail := strings.TrimSpace(strings.ToLower(req.Email))
	if reqEmail == "" || !security.ValidateEmail(reqEmail) {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Format alamat email tidak valid.",
		})
	}

	// Memulai pendaftaran email manual wajib memutus cookie registrasi Google SSO lama
	// agar pendaftaran manual tidak pernah mewarisi identitas Google SSO sebelumnya.
	clearGoogleRegCookie(c, h.cfg)

	// N-17: jangan bocorkan status pendaftaran pada respons HTTP.
	// Ketiga kondisi (honeypot, blacklist, email terdaftar, email baru) mengembalikan responsSeragam.
	responsSeragam := fiber.Map{
		"success": true,
		"message": "Jika email tersebut dapat digunakan, kode OTP 6-digit telah dikirimkan ke kotak masuk Anda.",
	}

	// Check if email is blacklisted
	var blacklistedCount int64
	h.db.Model(&models.User{}).Where("LOWER(email) = ? AND is_blacklisted = true", reqEmail).Count(&blacklistedCount)
	if blacklistedCount > 0 {
		log.Warn().Str("ip", c.IP()).Msg("SendRegistrationOTP: email blacklisted (respons disamarkan)")
		return c.JSON(responsSeragam)
	}

	// Check if email already registered; notify actual inbox owner privately without leaking HTTP oracle.
	var existingUser models.User
	if err := h.db.Where("LOWER(email) = ?", reqEmail).First(&existingUser).Error; err == nil {
		log.Info().Str("ip", c.IP()).Msg("SendRegistrationOTP: email sudah terdaftar (respons disamarkan)")
		noticeSubj, noticeBody := services.BuildRegistrationExistingAccountNoticeEmail(reqEmail)
		_, _ = services.EnqueueEmail(reqEmail, existingUser.Name, "Catavor Keamanan", noticeSubj, noticeBody, "registration_existing_notice", fmt.Sprintf("reg_exists_%d", existingUser.ID))
		return c.JSON(responsSeragam)
	}

	_, err := services.GetOTPService().GenerateAndSendRegistrationOTP(reqEmail, req.Name)
	if err != nil {
		return c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
			"success": false,
			"message": safeErrMsg(err, "Permintaan tidak dapat diproses."),
		})
	}

	// Respons akhir WAJIB identik dengan responsSeragam di atas; kalau berbeda,
	// perbedaan itulah yang membocorkan status pendaftaran email.
	return c.JSON(responsSeragam)
}

// VerifyRegistrationOTP checks the OTP and generates a temporary verification token.
func (h *AuthHandler) VerifyRegistrationOTP(c *fiber.Ctx) error {
	var req VerifyRegistrationOTPRequest
	if err := c.BodyParser(&req); err != nil {
		if uErr := json.Unmarshal(c.Body(), &req); uErr != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Format data tidak valid.",
			})
		}
	}

	reqEmail := strings.TrimSpace(strings.ToLower(req.Email))
	token, err := services.GetOTPService().VerifyOTP(reqEmail, req.OTP, "registration")
	if err != nil {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": safeErrMsg(err, "Permintaan tidak dapat diproses."),
		})
	}

	return c.JSON(fiber.Map{
		"success":            true,
		"message":            "Email berhasil diverifikasi!",
		"verification_token": token,
	})
}

// ForgotPasswordRequest sends a password recovery OTP to the user's email.
func (h *AuthHandler) ForgotPasswordRequest(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var req ForgotPasswordRequest
	if err := c.BodyParser(&req); err != nil {
		if uErr := json.Unmarshal(c.Body(), &req); uErr != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Format data tidak valid.",
			})
		}
	}

	reqEmail := strings.TrimSpace(strings.ToLower(req.Email))
	if reqEmail == "" || !security.ValidateEmail(reqEmail) {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Format alamat email tidak valid.",
		})
	}

	// Memulai pendaftaran email manual wajib memutus cookie registrasi Google SSO lama
	// agar pendaftaran manual tidak pernah mewarisi identitas Google SSO sebelumnya.
	clearGoogleRegCookie(c, h.cfg)

	const uniformRecoveryMsg = "Jika email terdaftar, instruksi pemulihan telah dikirimkan ke kotak masuk Anda."

	var user models.User
	if err := h.db.Where("LOWER(email) = ?", reqEmail).First(&user).Error; err != nil {
		// Return uniform message even if not found to prevent user enumeration (N-17)
		return c.JSON(fiber.Map{
			"success": true,
			"message": uniformRecoveryMsg,
		})
	}

	// N-17 + Staff Protection: akun blacklisted maupun staf pengelola platform tidak boleh
	// dibedakan dari email tak terdaftar dan staf platform tidak boleh di-reset via OTP publik 1FA.
	if user.IsBlacklisted || user.IsPlatformStaff() {
		log.Warn().Str("ip", c.IP()).Bool("staff", user.IsPlatformStaff()).Msg("ForgotPasswordRequest: ditahan & respons disamarkan")
		return c.JSON(fiber.Map{
			"success": true,
			"message": uniformRecoveryMsg,
		})
	}

	_, err := services.GetOTPService().GenerateAndSendPasswordResetOTP(user.Email, user.Name)
	if err != nil {
		return c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
			"success": false,
			"message": safeErrMsg(err, "Permintaan tidak dapat diproses."),
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": uniformRecoveryMsg,
	})
}

// ForgotPasswordReset validates the recovery OTP and resets the user's password.
func (h *AuthHandler) ForgotPasswordReset(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var req ForgotPasswordResetRequest
	if err := c.BodyParser(&req); err != nil {
		if uErr := json.Unmarshal(c.Body(), &req); uErr != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Format data tidak valid.",
			})
		}
	}

	reqEmail := strings.TrimSpace(strings.ToLower(req.Email))
	if req.NewPassword == "" && req.Password != "" {
		req.NewPassword = req.Password
	}
	if req.NewPassword == "" || req.ConfirmPassword == "" {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Kata sandi baru dan konfirmasi kata sandi wajib diisi.",
		})
	}

	if req.NewPassword != req.ConfirmPassword {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Konfirmasi kata sandi tidak cocok.",
		})
	}

	if err := security.ValidatePassword(req.NewPassword); err != nil {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": safeErrMsg(err, "Permintaan tidak dapat diproses."),
		})
	}

	token, err := services.GetOTPService().VerifyOTP(reqEmail, req.OTP, "password_reset")
	if err != nil {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": safeErrMsg(err, "Permintaan tidak dapat diproses."),
		})
	}

	// SECURITY (N-11): cek user SEBELUM token dikonsumsi, agar token tidak
	// hangus hanya karena email tidak terdaftar.
	var user models.User
	if err := h.db.Preload("Store").Where("LOWER(email) = ?", reqEmail).First(&user).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Pengguna tidak ditemukan.",
		})
	}

	// SECURITY: Akun staf platform & akun dengan TwoFactorEnforced tanpa MFA aktif TIDAK BOLEH
	// di-reset lewat alur OTP email publik (karena akan menerbitkan setup_token kepada pengambil alih email
	// atau menimpa kata sandi akun istimewa melalui 1FA). Pemulihan staf wajib melalui Superadmin.
	if user.IsPlatformStaff() || (user.TwoFactorEnforced && !user.TwoFactorEnabled) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "STAFF_RECOVERY_RESTRICTED",
			"message": "Pemulihan kata sandi untuk akun pengelola platform wajib melalui Superadmin.",
		})
	}

	// Consume verification token — SECURITY (N-11): wajib diperiksa hasilnya.
	if !services.GetOTPService().ValidateAndConsumeToken(reqEmail, token, "password_reset") {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Token verifikasi tidak valid atau sudah kedaluwarsa. Silakan minta kode baru.",
		})
	}

	// Industry Standard & NIST SP 800-63B / OWASP ASVS: Prevent password reuse against previous active password
	if user.Password != "" && user.CheckPassword(req.NewPassword) {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Kata sandi baru tidak boleh sama dengan kata sandi sebelumnya. Silakan buat kombinasi kata sandi yang baru.",
		})
	}

	if err := user.SetPassword(req.NewPassword); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mengenkripsi kata sandi.",
		})
	}

	now := time.Now().UTC()
	user.EmailVerifiedAt = &now
	user.IsPasswordChanged = true
	user.HasCustomPassword = true
	user.TokenVersion++

	var revokedResetIDs []string
	if err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(&user).Error; err != nil {
			return err
		}
		var revErr error
		revokedResetIDs, revErr = services.RevokeUserSessionsTx(tx, user.ID, "", now)
		return revErr
	}); err != nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memperbarui kata sandi.",
		})
	}
	services.BlacklistTokenIDs(revokedResetIDs, 72*time.Hour)

	// Enqueue real-time transactional security alert email
	subj, body := services.BuildPasswordChangedSecurityEmail(user.Name, user.Email, c.Get("User-Agent"), c.IP())
	_, _ = services.EnqueueEmail(user.Email, user.Name, "Catavor Keamanan", subj, body, "security_alert", fmt.Sprintf("pwd_reset_%d_%d", user.ID, time.Now().Unix()))

	_ = preloadUserStores(h.db.Preload("Store")).First(&user, user.ID).Error
	services.RecordActivity(services.RecordActivityParams{
		DB:          h.db,
		StoreID:     resolveUserAuditStoreID(h.db, c, &user),
		UserID:      &user.ID,
		ActorRole:   user.PlatformStaffRoleLabel(),
		ActorName:   user.Name,
		ActorEmail:  user.Email,
		Action:      "auth.password_reset_via_otp",
		Category:    "security",
		EntityType:  "user",
		EntityID:    &user.ID,
		EntityTitle: user.Email,
		Description: fmt.Sprintf("Kata sandi akun %s berhasil diatur ulang melalui verifikasi OTP email.", user.Email),
		IPAddress:   c.IP(),
		UserAgent:   c.Get("User-Agent"),
	})

	storeList, activeStore := buildStoreSummaries(h.db, user.Stores, user.Store, "")

	// Reset kata sandi melalui OTP email TIDAK boleh menerbitkan sesi penuh
	// bagi staf platform maupun merchant yang telah mengaktifkan MFA.
	allowResetSession, resetGateErr := h.evaluateMFASessionGate(c, &user, "password_reset_otp", activeStore.Slug, storeList, activeStore)
	if !allowResetSession {
		return resetGateErr
	}

	var primaryStore *models.Store
	if len(user.Stores) > 0 {
		primaryStore = &user.Stores[0]
	} else {
		primaryStore = user.Store
	}

	newToken, _, _, sessErr := h.mintDurableSession(c, &user, primaryStore, middleware.TokenOptions{
		MFAVerified: false,
	})
	if sessErr != nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"code":    "SESSION_STORAGE_ERROR",
			"message": "Kata sandi berhasil diperbarui, silakan masuk kembali melalui halaman login.",
		})
	}
	setSessionCookie(c, h.cfg, newToken)

	return c.JSON(fiber.Map{
		"success":       true,
		"authenticated": true,
		"message":       "Kata sandi Anda berhasil diperbarui.",
	})
}

// RequestProfilePasswordOTP sends a password recovery OTP strictly for the authenticated session user.
// SECURITY (N-17): tidak lagi menerima lookup email tanpa sesi agar tidak membocorkan status registrasi/ban akun.
func (h *AuthHandler) RequestProfilePasswordOTP(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil || user.ID == 0 || user.Email == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Autentikasi sesi diperlukan.",
		})
	}

	if user.IsBlacklisted {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akun Anda telah dinonaktifkan.",
		})
	}

	_, err := services.GetOTPService().GenerateAndSendPasswordResetOTP(user.Email, user.Name)
	if err != nil {
		return c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
			"success": false,
			"message": safeErrMsg(err, "Permintaan tidak dapat diproses."),
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": fmt.Sprintf("Kode verifikasi telah dikirimkan ke %s.", user.Email),
	})
}

// RequestEmailChangeOTP sends an OTP to a prospective new email address to authorize an email change.
func (h *AuthHandler) RequestEmailChangeOTP(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil || user.ID == 0 {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Autentikasi sesi diperlukan.",
		})
	}

	var req struct {
		NewEmail string `json:"new_email"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	newEmail := strings.ToLower(strings.TrimSpace(req.NewEmail))
	if !security.ValidateEmail(newEmail) {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Format alamat email baru tidak valid.",
		})
	}

	if newEmail == strings.ToLower(strings.TrimSpace(user.Email)) {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Alamat email baru sama dengan alamat email saat ini.",
		})
	}

	var cnt int64
	h.db.Model(&models.User{}).Where("LOWER(email) = ? AND id != ?", newEmail, user.ID).Count(&cnt)
	if cnt > 0 {
		return c.Status(fiber.StatusUnprocessableEntity).JSON(fiber.Map{
			"success": false,
			"message": "Alamat email sudah digunakan oleh pengguna lain.",
		})
	}

	_, err := services.GetOTPService().GenerateAndSendEmailChangeOTP(newEmail, user.Name)
	if err != nil {
		return c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
			"success": false,
			"message": safeErrMsg(err, "Permintaan kode verifikasi tidak dapat diproses."),
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": fmt.Sprintf("Kode verifikasi perubahan email telah dikirimkan ke %s.", newEmail),
	})
}

func cleanSlug(s string) string {
	s = strings.ToLower(strings.TrimSpace(s))
	reg := regexp.MustCompile("[^a-z0-9-]+")
	s = reg.ReplaceAllString(s, "-")
	s = strings.Trim(s, "-")
	return s
}

type DeleteAccountRequest struct {
	ConfirmPhrase     string `json:"confirm_phrase"`
	Confirmation      string `json:"confirmation,omitempty"`
	Password          string `json:"password"`
	MFACode           string `json:"mfa_code,omitempty"`
	Code              string `json:"code,omitempty"`
	FactorType        string `json:"factor_type,omitempty"`
	GoogleReauthToken string `json:"google_reauth_token,omitempty"`
}

// GoogleReauth memverifikasi ulang kepemilikan akun Google pada sesi aktif dan menerbitkan
// token step-up sekali pakai berumur singkat untuk tindakan berisiko tinggi (hapus akun, hapus katalog,
// atau penyetelan kata sandi cadangan pertama pada akun SSO murni).
func (h *AuthHandler) GoogleReauth(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Autentikasi diperlukan.",
		})
	}
	if sseAuth, _ := c.Locals("sse_ticket_auth").(bool); sseAuth {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"code":    "SSE_TICKET_SCOPE_VIOLATION",
			"message": "Tiket stream notifikasi tidak dapat digunakan untuk verifikasi ulang akun.",
		})
	}

	var req GoogleAuthRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	credentialStr := strings.TrimSpace(req.Credential)
	if credentialStr == "" {
		credentialStr = strings.TrimSpace(req.IDToken)
	}
	if credentialStr == "" {
		credentialStr = strings.TrimSpace(req.Token)
	}
	if credentialStr == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"code":    "GOOGLE_VERIFICATION_REQUIRED",
			"message": "Kredensial verifikasi Google wajib disertakan.",
		})
	}

	verifier := h.googleVerifier
	if verifier == nil {
		verifier = verifyGoogleCredential
	}
	var expectedGoogleClientID string
	if h.cfg != nil {
		expectedGoogleClientID = h.cfg.GoogleClientID
	}
	verifiedEmail, _, verifiedGoogleID, _, err := verifier(credentialStr, expectedGoogleClientID)
	if err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"code":    "GOOGLE_VERIFICATION_REQUIRED",
			"message": "Verifikasi ulang akun Google gagal. Silakan coba kembali.",
		})
	}

	if verifiedEmail == "" || !strings.EqualFold(strings.TrimSpace(verifiedEmail), strings.TrimSpace(user.Email)) {
		logAuthEvent(h.db, c, "AUTH_GOOGLE_REAUTH_EMAIL_MISMATCH", "Percobaan re-auth Google dengan email berbeda ditolak", user, map[string]interface{}{
			"method":         "google_reauth",
			"stored_email":   user.Email,
			"incoming_email": verifiedEmail,
		})
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"code":    "GOOGLE_EMAIL_MISMATCH",
			"message": "Akun Google yang dipilih tidak cocok dengan email akun yang sedang login.",
		})
	}

	if user.GoogleID != nil && *user.GoogleID != "" && verifiedGoogleID != "" && *user.GoogleID != verifiedGoogleID {
		logAuthEvent(h.db, c, "AUTH_GOOGLE_REAUTH_IDENTITY_MISMATCH", "Percobaan re-auth Google dengan Google ID berbeda ditolak", user, map[string]interface{}{
			"method":             "google_reauth",
			"stored_google_id":   *user.GoogleID,
			"incoming_google_id": verifiedGoogleID,
		})
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"code":    "GOOGLE_IDENTITY_MISMATCH",
			"message": "Identitas akun Google tidak cocok dengan akun yang terhubung.",
		})
	}

	if user.IsBlacklisted {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "USER_BLACKLISTED",
			"message": "Akun Anda dinonaktifkan secara permanen.",
		})
	}

	cfg := h.cfg
	if cfg == nil {
		cfg = config.LoadConfig()
	}
	reauthToken, ttlSec, err := IssueGoogleReauthToken(cfg, user)
	if err != nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menerbitkan token verifikasi ulang Google.",
		})
	}

	services.RecordActivity(services.RecordActivityParams{
		DB:          h.db,
		StoreID:     resolveUserAuditStoreID(h.db, c, user),
		UserID:      &user.ID,
		ActorRole:   "merchant",
		ActorName:   user.Name,
		ActorEmail:  user.Email,
		Action:      "auth.reauth_google",
		Category:    "security",
		EntityType:  "user",
		EntityID:    &user.ID,
		EntityTitle: user.Email,
		Description: fmt.Sprintf("Pengguna %s (%s) melakukan verifikasi ulang Google untuk tindakan sensitif.", user.Name, user.Email),
		IPAddress:   c.IP(),
		UserAgent:   c.Get("User-Agent"),
	})

	return c.JSON(fiber.Map{
		"success":             true,
		"google_reauth_token": reauthToken,
		"expires_in_seconds":  ttlSec,
		"message":             "Verifikasi ulang akun Google berhasil.",
	})
}

// DeleteAccount handles permanent deletion of user account and all owned catalogs (Right to Erasure)
func (h *AuthHandler) DeleteAccount(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Autentikasi diperlukan.",
		})
	}
	if sseAuth, _ := c.Locals("sse_ticket_auth").(bool); sseAuth {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"code":    "SSE_TICKET_SCOPE_VIOLATION",
			"message": "Tiket stream notifikasi tidak dapat digunakan untuk penghapusan akun.",
		})
	}

	if user.IsSuperadmin() {
		var superCount int64
		if err := h.db.Model(&models.User{}).Where("LOWER(TRIM(platform_role)) = ?", "superadmin").Count(&superCount).Error; err != nil || superCount <= 1 {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"message": "Akun Superadmin terakhir tidak dapat dihapus secara mandiri.",
			})
		}
	}

	var req DeleteAccountRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data konfirmasi tidak valid.",
		})
	}

	// 1. Validate confirmation phrase (support confirm_phrase with fallback to confirmation)
	phrase := strings.TrimSpace(req.ConfirmPhrase)
	if phrase == "" {
		phrase = strings.TrimSpace(req.Confirmation)
	}
	expectedPhrase := "HAPUS AKUN SAYA"
	if phrase != expectedPhrase && !strings.EqualFold(phrase, user.Email) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Frasa konfirmasi tidak sesuai. Silakan ketik 'HAPUS AKUN SAYA' untuk melanjutkan.",
		})
	}

	// 2. Validate password if user has password (guarded by brute-force lockout)
	if user.HasCustomPassword && user.Password != "" {
		lockIdent := strings.ToLower(strings.TrimSpace(user.Email))
		if locked, retryRem := database.IsAccountLoginLocked(lockIdent); locked {
			return c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
				"success": false,
				"code":    "ACCOUNT_LOCKED",
				"message": fmt.Sprintf("Terlalu banyak percobaan kata sandi salah. Silakan tunggu %d detik sebelum mencoba kembali.", int(retryRem.Seconds())+1),
			})
		}
		if req.Password == "" || !user.CheckPassword(req.Password) {
			if req.Password != "" {
				database.RecordLoginFailure(lockIdent)
			}
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Kata sandi akun yang Anda masukkan salah.",
			})
		}
		database.ResetLoginFailures(lockIdent)
	}

	cfg := h.cfg
	if cfg == nil {
		cfg = config.LoadConfig()
	}

	// 2a. Enforce explicit Google step-up re-authentication for OAuth accounts without password & non-MFA
	now := time.Now().UTC()
	isPureSSO := !user.HasCustomPassword || user.Password == ""
	requiresMFA := mfa.RequiresMFAWithDB(h.db, user, cfg != nil && cfg.MFAEnabled)
	if isPureSSO && !requiresMFA {
		claims, _ := c.Locals("claims").(*middleware.JWTClaims)
		sessionFresh := claims != nil && !claims.GetAuthTime().IsZero() && now.Sub(claims.GetAuthTime()) <= mfa.FreshReauthMaxAge
		if !PeekGoogleReauthToken(cfg, user, req.GoogleReauthToken) {
			msg := "Akun Google SSO memerlukan verifikasi ulang dengan Google sebelum menghapus akun secara permanen."
			if !sessionFresh {
				msg = "Sesi autentikasi Google telah melewati batas 10 menit. Silakan verifikasi ulang dengan Google terlebih dahulu."
			}
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"success":                false,
				"code":                   "REAUTH_REQUIRED",
				"requires_google_reauth": true,
				"message":                msg,
			})
		}
	}

	// 2b. Enforce MFA step-up when MFA is active/required on the account
	if mfa.RequiresMFAWithDB(h.db, user, cfg != nil && cfg.MFAEnabled) {
		if !user.TwoFactorEnabled {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"code":    "MFA_SETUP_REQUIRED",
				"message": "Wajib mengaktifkan MFA sebelum menghapus akun.",
			})
		}
		mfaCode := strings.TrimSpace(req.MFACode)
		if mfaCode == "" {
			mfaCode = strings.TrimSpace(req.Code)
		}
		if mfaCode == "" {
			return c.Status(fiber.StatusPreconditionRequired).JSON(fiber.Map{
				"success": false,
				"code":    "MFA_STEP_UP_REQUIRED",
				"message": "Masukkan kode 6 digit authenticator atau kode cadangan untuk mengonfirmasi penghapusan akun.",
			})
		}
		_, stepErr := mfa.VerifyStepUpAndMutate(
			h.db,
			cfg.MFAEncryptionKey,
			user.ID,
			mfaCode,
			req.FactorType,
			fmt.Sprintf("delacc-%d", user.ID),
			now,
			func(tx *gorm.DB, lockedUser *models.User, usedFactor string) error {
				return nil
			},
		)
		if stepErr != nil {
			switch {
			case errors.Is(stepErr, mfa.ErrFactorLocked):
				return c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
					"success": false,
					"code":    "MFA_LOCKED",
					"message": "Terlalu banyak kode salah. Faktor kedua sementara dikunci.",
				})
			case errors.Is(stepErr, mfa.ErrReplay):
				return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
					"success": false,
					"code":    "MFA_CODE_REUSED",
					"message": "Kode faktor kedua sudah pernah digunakan. Tunggu kode berikutnya.",
				})
			default:
				return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
					"success": false,
					"code":    "MFA_CODE_INVALID",
					"message": "Kode verifikasi faktor kedua salah.",
				})
			}
		}
	}

	if isPureSSO && !requiresMFA {
		if !ConsumeGoogleReauthToken(cfg, user, req.GoogleReauthToken) {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"success":                false,
				"code":                   "REAUTH_REQUIRED",
				"requires_google_reauth": true,
				"message":                "Token verifikasi ulang Google tidak valid atau sudah digunakan. Silakan verifikasi ulang dengan Google.",
			})
		}
	}

	var stores []models.Store
	var activeSess []models.UserSession
	if txErr := h.db.Transaction(func(tx *gorm.DB) error {
		var owner models.User
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Select("id").First(&owner, user.ID).Error; err != nil {
			return err
		}
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("user_id = ?", owner.ID).Order("id").Find(&stores).Error; err != nil {
			return err
		}
		if err := tx.Select("token_id").Where("user_id = ?", owner.ID).Find(&activeSess).Error; err != nil {
			return err
		}
		_, keys, err := services.DeleteOwnerTicketRecords(tx, owner.ID)
		if err != nil {
			return err
		}
		if err := services.QueueClosedAccountMedia(tx, owner.ID, keys); err != nil {
			return err
		}
		storeIDs := make([]uint, 0, len(stores))
		for _, store := range stores {
			storeIDs = append(storeIDs, store.ID)
		}
		if err := services.DeleteStoreRecords(tx, storeIDs...); err != nil {
			return err
		}
		if err := tx.Exec("DELETE FROM email_jobs WHERE LOWER(recipient_email)=LOWER(?)", user.Email).Error; err != nil {
			return err
		}
		if err := tx.Exec("DELETE FROM email_verification_otps WHERE LOWER(email)=LOWER(?)", user.Email).Error; err != nil {
			return err
		}
		if err := tx.Where("target_type = 'single_user' AND target_id = ?", owner.ID).Delete(&models.Notification{}).Error; err != nil {
			return err
		}
		// Delete MFA records BEFORE UserSession & User to satisfy PostgreSQL FK RESTRICT on mfa_auth_completions.session_id
		if tx.Migrator().HasTable(&models.MFAAuthCompletion{}) {
			sessIDs := tx.Unscoped().Model(&models.UserSession{}).Select("id").Where("user_id = ?", user.ID)
			if err := tx.Unscoped().Where("user_id = ? OR session_id IN (?)", user.ID, sessIDs).Delete(&models.MFAAuthCompletion{}).Error; err != nil {
				return err
			}
		}
		if tx.Migrator().HasTable(&models.MFAChallengeFailure{}) {
			if err := tx.Unscoped().Where("user_id = ?", user.ID).Delete(&models.MFAChallengeFailure{}).Error; err != nil {
				return err
			}
		}
		if tx.Migrator().HasTable(&models.MFAAccountLockout{}) {
			if err := tx.Unscoped().Where("user_id = ?", user.ID).Delete(&models.MFAAccountLockout{}).Error; err != nil {
				return err
			}
		}

		if err := tx.Unscoped().Where("user_id = ?", user.ID).Delete(&models.UserSession{}).Error; err != nil {
			return err
		}
		if err := tx.Model(&models.UserPolicyAgreement{}).Where("user_id = ?", user.ID).UpdateColumn("user_id", nil).Error; err != nil {
			return err
		}
		if err := tx.Unscoped().Where("user_id = ?", user.ID).Delete(&models.NotificationRead{}).Error; err != nil {
			return err
		}
		if err := services.RecordActivityErr(services.RecordActivityParams{
			DB:          tx,
			UserID:      &user.ID,
			ActorRole:   user.PlatformStaffRoleLabel(),
			ActorName:   user.Name,
			ActorEmail:  user.Email,
			Action:      "account.delete",
			Category:    "security",
			EntityType:  "user",
			EntityID:    &user.ID,
			EntityTitle: user.Email,
			Description: fmt.Sprintf("Akun %s menghapus permanen akun dan %d katalog terkait.", user.Email, len(storeIDs)),
			Changes: map[string]interface{}{
				"store_ids":   storeIDs,
				"store_count": len(storeIDs),
			},
			IPAddress: c.IP(),
			UserAgent: c.Get("User-Agent"),
		}); err != nil {
			return err
		}

		user.TokenVersion += 10
		if err := tx.Model(&models.User{}).Where("id = ?", user.ID).Update("token_version", user.TokenVersion).Error; err != nil {
			return err
		}

		return tx.Unscoped().Delete(&user).Error
	}); txErr != nil {
		log.Error().Err(txErr).Uint("user_id", user.ID).Msg("DeleteAccount: transaksi penghapusan akun gagal")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menghapus data akun dari basis data.",
		})
	}

	// 5. Post-commit physical storage cleanup (Multi-Layer Rollback per AGENTS.md Rule 10)
	driver := h.storage
	if driver == nil && cfg != nil {
		driver, _ = storage.NewStorageService(cfg)
	}
	if err := services.RemoveClosedAccountMedia(c.Context(), h.db, driver, cfg, user.ID); err != nil {
		log.Error().Err(err).Uint("user_id", user.ID).Msg("Account media cleanup pending")
	}
	for _, store := range stores {
		if err := services.RemoveStoreMedia(c.Context(), h.db, driver, cfg, store.ID); err != nil {
			log.Error().Err(err).Uint("store_id", store.ID).Msg("Account catalog media cleanup incomplete")
		}
		InvalidateStoreProfileCache(store.Slug)
		InvalidateStoreProductsCache(store.ID)
		if store.CustomDomain != nil && strings.TrimSpace(*store.CustomDomain) != "" {
			database.InvalidateCustomDomainCache(c.Context(), *store.CustomDomain)
		}
	}
	// Blacklist all user session JTIs + clear browser cookies
	for _, s := range activeSess {
		if s.TokenID != "" {
			database.BlacklistToken(s.TokenID, 72*time.Hour)
			middleware.RevokeSessionFingerprint(s.TokenID)
		}
	}
	if claims, ok := c.Locals("claims").(*middleware.JWTClaims); ok && claims != nil && claims.ID != "" {
		database.BlacklistToken(claims.ID, 72*time.Hour)
		middleware.RevokeSessionFingerprint(claims.ID)
	}
	clearSessionCookie(c, cfg)
	clearGoogleRegCookie(c, cfg)

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Akun Anda beserta seluruh profil katalog berhasil dihapus permanen.",
	})
}

// resolvePlanForCheckoutOrRegister resolves an incoming plan code against active SubscriptionPlan rows in DB,
// supporting legacy alias "pro" -> "pro_starter" without duplicating hardcoded pricing tables across handlers.
func resolvePlanForCheckoutOrRegister(db *gorm.DB, rawCode string, defaultCode string) (string, security.Money) {
	code := strings.ToLower(strings.TrimSpace(rawCode))
	if code == "" {
		code = defaultCode
	}
	if code == "pro" {
		code = "pro_starter"
	}

	if db != nil {
		var plan models.SubscriptionPlan
		if err := db.Where("LOWER(code) = ? AND is_active = ?", code, true).First(&plan).Error; err == nil {
			return plan.Code, plan.ResolveEffectivePricingAt(time.Now().UTC()).EffectivePrice
		}
	}

	if code == "pro_business" {
		return "pro_business", security.MoneyFromRupiah(129000)
	}
	if code == "pro_starter" {
		return "pro_starter", security.MoneyFromRupiah(30000)
	}
	return defaultCode, security.ZeroMoney()
}
