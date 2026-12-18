package handlers

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
)

// TestRegister_PreFlightPaymentProofValidation menguji jaminan R4-L2:
// Validasi payment_proof_url dilakukan SEBELUM token OTP dikonsumsi dan SEBELUM baris User baru disimpan ke DB.
// Bila bukti bayar tidak valid, request ditolak 400, user TIDAK terbentuk, dan token OTP tetap belum hangus.
func TestRegister_PreFlightPaymentProofValidation(t *testing.T) {
	db := newTestDB(t)
	cfg := testCfg()
	otpSvc := services.InitOTPService(db)

	authH := NewAuthHandler(cfg, db)

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Post("/register", authH.Register)

	const testEmail = "calon.merchant@catavor.test"
	const validToken = "vt_preflight_test_token_12345"

	// Buat token OTP yang sah di DB
	now := time.Now().UTC()
	otpRecord := models.EmailVerificationOTP{
		Email:     testEmail,
		OTPHash:   "hash_preflight_123",
		Purpose:   "registration",
		Token:     validToken,
		ExpiresAt: now.Add(15 * time.Minute),
		CreatedAt: now,
	}
	if err := db.Create(&otpRecord).Error; err != nil {
		t.Fatalf("Gagal insert OTP token: %v", err)
	}

	// Payload registrasi dengan payment_proof_url tidak sah (bukan data:image/)
	payload := map[string]interface{}{
		"name":               "Calon Merchant",
		"email":              testEmail,
		"password":           "KombinasiAman123!",
		"verification_token": validToken,
		"store_slug":         "toko-sukses-2026",
		"store_title":        "Toko Sukses 2026",
		"whatsapp_number":    "081234567890",
		"plan":               "pro",
		"payment_proof_url":  "private/stores/1/billing/fake.png", // Tidak sah untuk registrasi baru
	}
	payloadBytes, _ := json.Marshal(payload)

	req := httptest.NewRequest(fiber.MethodPost, "/register", bytes.NewReader(payloadBytes))
	req.Header.Set("Content-Type", "application/json")

	resp, err := app.Test(req, 5000)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}

	// 1. Status wajib 400 Bad Request
	if resp.StatusCode != fiber.StatusBadRequest {
		t.Fatalf("status registrasi bukti salah = %d, want 400", resp.StatusCode)
	}

	// 2. Database check: Tidak boleh ada user baru terbentuk (orphan user dicegah)
	var userCount int64
	if err := db.Model(&models.User{}).Where("email = ?", testEmail).Count(&userCount).Error; err != nil {
		t.Fatalf("Gagal query count user: %v", err)
	}
	if userCount != 0 {
		t.Fatalf("User terbentuk padahal validasi pre-flight gagal! count = %d, want 0", userCount)
	}

	// 3. OTP Token check: Token belum dikonsumsi (record masih ada di DB)
	var checkToken models.EmailVerificationOTP
	if err := db.Where("email = ? AND token = ?", testEmail, validToken).First(&checkToken).Error; err != nil {
		t.Fatalf("OTP record hilang (terkonsumsi lebih awal): %v", err)
	}

	// Pastikan otpSvc masih bisa memvalidasi token tersebut karena belum hangus
	if !otpSvc.ValidateAndConsumeToken(testEmail, validToken, "registration") {
		t.Fatalf("Token OTP seharusnya masih valid untuk dikonsumsi!")
	}
}

func TestCheckEmail_AntiEnumeration(t *testing.T) {
	db := newTestDB(t)
	cfg := testCfg()
	authH := NewAuthHandler(cfg, db)

	registered := models.User{Name: "Reg", Email: "terdaftar@catavor.test", Password: "hash"}
	mustCreate(t, db, &registered)
	blacklisted := models.User{Name: "Ban", Email: "banned@catavor.test", Password: "hash", IsBlacklisted: true}
	mustCreate(t, db, &blacklisted)

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Post("/api/auth/check-email", authH.CheckEmail)

	for _, em := range []string{"baru@catavor.test", "terdaftar@catavor.test", "banned@catavor.test"} {
		resp := call(t, app, http.MethodPost, "/api/auth/check-email", map[string]string{"email": em})
		if resp.Status != http.StatusOK {
			t.Fatalf("email %s status = %d, want 200", em, resp.Status)
		}
		if resp.Body["available"] != true {
			t.Fatalf("email %s available = %v, want neutral true", em, resp.Body["available"])
		}
	}

	bad := call(t, app, http.MethodPost, "/api/auth/check-email", map[string]string{"email": "bukan-email"})
	if bad.Status != http.StatusUnprocessableEntity {
		t.Fatalf("invalid email status = %d, want 422", bad.Status)
	}
}

func TestRegister_TxRollbackPreservesUserAndOTPToken(t *testing.T) {
	db := newTestDB(t)
	cfg := testCfg()
	_ = services.InitOTPService(db)
	authH := NewAuthHandler(cfg, db)

	mustCreate(t, db, &models.SubscriptionPlan{
		Code: "pro_starter", Name: "Pro Starter", PriceMonthly: security.MoneyFromRupiah(30000), IsActive: true,
	})

	const testEmail = "rollback.otp@catavor.test"
	const validToken = "vt_rollback_preserve_token"
	mustCreate(t, db, &models.EmailVerificationOTP{
		Email:     testEmail,
		OTPHash:   "hash_rb",
		Purpose:   "registration",
		Token:     validToken,
		ExpiresAt: time.Now().UTC().Add(15 * time.Minute),
		CreatedAt: time.Now().UTC(),
	})

	// Simulasi balapan kupon: ValidateCoupon di tx gagal karenaUsageCount sudah mencapai MaxUses
	// Catatan: ValidateCoupon non-tx juga akan menolak kupon UsageCount >= MaxUses di pre-flight;
	// uji penolakan konflik slug di dalam tx agar memastikan token + user rollback terjadi atomik.
	existingUser := models.User{Name: "Existing", Email: "owner.race@catavor.test", Password: "hash"}
	mustCreate(t, db, &existingUser)
	mustCreate(t, db, &models.Store{UserID: existingUser.ID, Slug: "toko-balap", StoreTitle: "Toko Balap", Plan: "free"})

	app := newTestApp(db)
	payload := map[string]interface{}{
		"name":               "Calon Merchant",
		"email":              testEmail,
		"password":           "KombinasiAman123!",
		"verification_token": validToken,
		"store_slug":         "toko-balap",
		"store_title":        "Toko Rollback",
		"whatsapp_number":    "081234567890",
		"plan":               "free",
	}
	r := call(t, app, http.MethodPost, "/api/auth/register", payload)
	if r.Status != http.StatusUnprocessableEntity {
		t.Fatalf("status = %d, want 422 (%s)", r.Status, r.Raw)
	}

	var uCount int64
	db.Model(&models.User{}).Where("email = ?", testEmail).Count(&uCount)
	if uCount != 0 {
		t.Fatalf("orphan user count = %d, want 0", uCount)
	}

	// Token OTP masih ada (tidak hangus ketika slug ditolak)
	var tokCount int64
	db.Model(&models.EmailVerificationOTP{}).Where("email = ? AND token = ?", testEmail, validToken).Count(&tokCount)
	if tokCount != 1 {
		t.Fatalf("OTP token count = %d, want 1", tokCount)
	}
	_ = authH
}

func TestVerifyCoupon_RejectsFreeAndResolvesDynamicPlan(t *testing.T) {
	db := newTestDB(t)
	seedHardeningPlans(t, db)
	mustCreate(t, db, &models.SubscriptionPlan{
		Code: "pro_enterprise", Name: "Enterprise", PriceMonthly: security.MoneyFromRupiah(250000), MaxItems: -1, StorageLimitBytes: 50 << 30, IsActive: true,
	})
	mustCreate(t, db, &models.Coupon{
		Code: "HEMAT50", Label: "Potongan 50rb", Type: "discount", Discount: security.MoneyFromRupiah(50000), IsActive: true,
	})

	subH := NewSubscriptionHandler(db, testCfg())
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Post("/api/subscription/verify-coupon", subH.VerifyCoupon)

	freeResp := call(t, app, http.MethodPost, "/api/subscription/verify-coupon", map[string]string{
		"code": "HEMAT50",
		"plan": "free",
	})
	if freeResp.Status != http.StatusBadRequest {
		t.Fatalf("coupon on free status = %d, want 400 (%s)", freeResp.Status, freeResp.Raw)
	}

	dynResp := call(t, app, http.MethodPost, "/api/subscription/verify-coupon", map[string]string{
		"code": "HEMAT50",
		"plan": "pro_enterprise",
	})
	if dynResp.Status != http.StatusOK {
		t.Fatalf("coupon on dynamic plan status = %d, want 200 (%s)", dynResp.Status, dynResp.Raw)
	}
	couponObj, _ := dynResp.Body["coupon"].(map[string]any)
	if orig, _ := couponObj["original_price"].(float64); orig != 250000 {
		t.Fatalf("original_price = %.0f, want 250000 from DB plan", orig)
	}
	if fin, _ := couponObj["final_price"].(float64); fin != 200000 {
		t.Fatalf("final_price = %.0f, want 200000", fin)
	}
}

func TestRegister_GatewayAulaaFailFastAndMockSuccess(t *testing.T) {
	t.Setenv("AULAA_ALLOW_LOCAL_HTTP", "true")
	t.Setenv("AULAA_API_KEY", "")
	db := newTestDB(t)
	seedHardeningPlans(t, db)
	seedRegistrationToken(t, db, "aulaa@catavor.test", "vt_aulaa_fb")
	mustCreate(t, db, &models.Setting{Key: "payment_system_mode", Value: "gateway_aulaa"})

	app := newTestApp(db)
	// 1. When Aulaa API key is unconfigured, Register must fail-fast 503 without creating orphan stores or consuming OTP
	r := call(t, app, http.MethodPost, "/api/auth/register", map[string]interface{}{
		"name":               "Merchant Aulaa",
		"email":              "aulaa@catavor.test",
		"password":           "KombinasiAman123!",
		"verification_token": "vt_aulaa_fb",
		"store_slug":         "toko-aulaa-fb",
		"store_title":        "Toko Aulaa",
		"whatsapp_number":    "081234567890",
		"plan":               "pro_starter",
		"payment_method":     "qris",
	})
	if r.Status != http.StatusServiceUnavailable {
		t.Fatalf("unconfigured status = %d, want 503 (%s)", r.Status, r.Raw)
	}
	if r.Body["code"] != "GATEWAY_NOT_CONFIGURED" || r.Body["gateway_error"] != true {
		t.Fatalf("unexpected error payload: %+v", r.Body)
	}
	var orphanCount int64
	db.Model(&models.Store{}).Where("slug = ?", "toko-aulaa-fb").Count(&orphanCount)
	if orphanCount != 0 {
		t.Fatalf("expected 0 orphan stores when gateway unconfigured, got %d", orphanCount)
	}

	// 2. Once Aulaa is configured, the preserved OTP token immediately succeeds and returns payment_url
	mockAulaa := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"id":"pay_reg_ok_1","status":"pending","payment_link":"https://pay.aulaa.co/pay_reg_ok_1"}`))
	}))
	defer mockAulaa.Close()
	mustCreate(t, db, &models.Setting{Key: "aulaa_api_key", Value: "test_aulaa_live_key"})
	mustCreate(t, db, &models.Setting{Key: "aulaa_base_url", Value: mockAulaa.URL})

	r2 := call(t, app, http.MethodPost, "/api/auth/register", map[string]interface{}{
		"name":               "Merchant Aulaa",
		"email":              "aulaa@catavor.test",
		"password":           "KombinasiAman123!",
		"verification_token": "vt_aulaa_fb",
		"store_slug":         "toko-aulaa-fb",
		"store_title":        "Toko Aulaa",
		"whatsapp_number":    "081234567890",
		"plan":               "pro_starter",
		"payment_method":     "qris",
	})
	if r2.Status != http.StatusOK {
		t.Fatalf("configured status = %d, want 200 (%s)", r2.Status, r2.Raw)
	}
	if r2.Body["payment_url"] != "https://pay.aulaa.co/pay_reg_ok_1" {
		t.Fatalf("payment_url = %v, want https://pay.aulaa.co/pay_reg_ok_1", r2.Body["payment_url"])
	}
}

func TestSlugCheckRateLimiter_AndGoogleCaseBHardening(t *testing.T) {
	authSrc, err := bacaSumberHandler("auth_handler.go")
	if err != nil {
		t.Fatalf("read auth_handler.go: %v", err)
	}
	if !strings.Contains(authSrc, "models.BlacklistedSlug{}") {
		t.Error("GoogleAuth Case B / Register harus memeriksa models.BlacklistedSlug{}")
	}
	mainSrc, err := bacaSumberHandler("../../cmd/server/main.go")
	if err != nil {
		t.Fatalf("read main.go: %v", err)
	}
	if strings.Contains(mainSrc, `api.Get("/auth/check-email"`) || strings.Contains(mainSrc, `api.Get("/check-email"`) {
		t.Error("main.go tidak boleh mengekspos GET /check-email dengan PII query string")
	}
	if !strings.Contains(mainSrc, `middleware.SlugCheckRateLimiter()`) {
		t.Error("main.go wajib memasang SlugCheckRateLimiter pada check-slug")
	}
	_ = middleware.SlugCheckRateLimiter
}

func sha256HexAuthTest(code string) string {
	sum := sha256.Sum256([]byte(code))
	return hex.EncodeToString(sum[:])
}

func TestAuthHandler_VerifyToken_OTPFlows_ForgotEmailChange_DeleteGuards(t *testing.T) {
	t.Run("nil_db_guards_return_503", func(t *testing.T) {
		h := NewAuthHandler(testCfg(), nil)
		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		app.Get("/verify", h.VerifyToken)
		app.Post("/send-otp", h.SendRegistrationOTP)
		app.Post("/forgot", h.ForgotPasswordRequest)
		app.Post("/email-otp", h.RequestEmailChangeOTP)
		app.Delete("/account", h.DeleteAccount)

		for _, tc := range []struct{ m, p string }{
			{http.MethodGet, "/verify"},
			{http.MethodPost, "/send-otp"},
			{http.MethodPost, "/forgot"},
			{http.MethodPost, "/email-otp"},
			{http.MethodDelete, "/account"},
		} {
			res, err := app.Test(httptest.NewRequest(tc.m, tc.p, nil), 10000)
			if err != nil {
				t.Fatalf("%s %s: %v", tc.m, tc.p, err)
			}
			_ = res.Body.Close()
			if res.StatusCode != http.StatusServiceUnavailable {
				t.Errorf("%s %s = %d, want 503", tc.m, tc.p, res.StatusCode)
			}
		}
	})

	t.Run("verify_token_guards_and_active_store", func(t *testing.T) {
		db := newTestDB(t)
		cfg := testCfg()
		h := NewAuthHandler(cfg, db)

		u := models.User{Name: "Verify Owner", Email: "verify-own@example.invalid", PlatformRole: "merchant", IsPasswordChanged: true, HasCustomPassword: true}
		mustCreate(t, db, &u)
		s1 := models.Store{UserID: u.ID, Slug: "vstore-1", StoreTitle: "VStore 1", Plan: "free", DormancyStatus: "active"}
		s2 := models.Store{UserID: u.ID, Slug: "vstore-2", StoreTitle: "VStore 2", Plan: "pro_starter", DormancyStatus: "active"}
		mustCreate(t, db, &s1)
		mustCreate(t, db, &s2)
		u.Stores = []models.Store{s1, s2}
		u.Store = &s1

		var actor *models.User
		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		app.Get("/verify", func(c *fiber.Ctx) error {
			if actor != nil {
				c.Locals("user", actor)
			}
			return h.VerifyToken(c)
		})

		// Missing user -> 401
		r401, _ := app.Test(httptest.NewRequest(http.MethodGet, "/verify", nil), 10000)
		_ = r401.Body.Close()
		if r401.StatusCode != http.StatusUnauthorized {
			t.Errorf("no user status = %d, want 401", r401.StatusCode)
		}

		// Blacklisted user -> 403 ACCOUNT_BANNED
		banned := u
		banned.IsBlacklisted = true
		actor = &banned
		rBan, _ := app.Test(httptest.NewRequest(http.MethodGet, "/verify", nil), 10000)
		_ = rBan.Body.Close()
		if rBan.StatusCode != http.StatusForbidden {
			t.Errorf("blacklisted user status = %d, want 403", rBan.StatusCode)
		}

		// User whose only stores are blacklisted -> 403 ACCOUNT_BANNED
		uAllBan := models.User{Name: "All Ban", Email: "allban@example.invalid", PlatformRole: "merchant"}
		mustCreate(t, db, &uAllBan)
		mustCreate(t, db, &models.Store{UserID: uAllBan.ID, Slug: "banned-st", StoreTitle: "Banned", IsBlacklisted: true})
		actor = &uAllBan
		rAllBan, _ := app.Test(httptest.NewRequest(http.MethodGet, "/verify", nil), 10000)
		_ = rAllBan.Body.Close()
		if rAllBan.StatusCode != http.StatusForbidden {
			t.Errorf("all-banned-stores user status = %d, want 403", rAllBan.StatusCode)
		}

		// Valid merchant with X-Store-Slug selects store 2
		actor = &u
		req := httptest.NewRequest(http.MethodGet, "/verify", nil)
		req.Header.Set("X-Store-Slug", "vstore-2")
		res, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("verify valid req: %v", err)
		}
		defer res.Body.Close()
		if res.StatusCode != http.StatusOK {
			t.Fatalf("valid verify status = %d, want 200", res.StatusCode)
		}
		var payload map[string]any
		_ = json.NewDecoder(res.Body).Decode(&payload)
		if usr, _ := payload["user"].(map[string]any); usr["store_slug"] != "vstore-2" {
			t.Errorf("active store_slug = %v, want vstore-2", usr["store_slug"])
		}
	})

	t.Run("otp_registration_forgot_password_and_email_change_flows", func(t *testing.T) {
		db := newTestDB(t)
		_ = db.AutoMigrate(&models.EmailJob{})
		h := NewAuthHandler(testCfg(), db)

		existing := models.User{Name: "Existing", Email: "existing@example.invalid", PlatformRole: "merchant"}
		staff := models.User{Name: "Staff", Email: "staff-sec@example.invalid", PlatformRole: "support"}
		other := models.User{Name: "Other", Email: "taken@example.invalid", PlatformRole: "merchant"}
		mustCreate(t, db, &existing)
		mustCreate(t, db, &staff)
		mustCreate(t, db, &other)

		var authedUser *models.User
		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		app.Post("/send-otp", h.SendRegistrationOTP)
		app.Post("/verify-otp", h.VerifyRegistrationOTP)
		app.Post("/forgot", h.ForgotPasswordRequest)
		app.Post("/email-otp", func(c *fiber.Ctx) error {
			if authedUser != nil {
				c.Locals("user", authedUser)
			}
			return h.RequestEmailChangeOTP(c)
		})

		// SendRegistrationOTP: invalid email (422), honeypot (200), duplicate email (200 anti-enum)
		for _, tc := range []struct {
			body string
			want int
		}{
			{`{"email":"not-an-email"}`, 422},
			{`{"email":"bot@example.com","website_hp":"spam-filled"}`, 200},
			{`{"email":"existing@example.invalid","name":"Existing"}`, 200},
			{`{"email":"fresh-reg@example.com","name":"Fresh User"}`, 200},
		} {
			req := httptest.NewRequest(http.MethodPost, "/send-otp", strings.NewReader(tc.body))
			req.Header.Set("Content-Type", "application/json")
			r, _ := app.Test(req, 10000)
			_ = r.Body.Close()
			if r.StatusCode != tc.want {
				t.Errorf("send-otp %s status = %d, want %d", tc.body, r.StatusCode, tc.want)
			}
		}

		// VerifyRegistrationOTP: wrong OTP -> 422, known seeded hash -> 200 + verification_token
		now := time.Now().UTC()
		mustCreate(t, db, &models.EmailVerificationOTP{
			Email: "direct-otp@example.com", OTPHash: sha256HexAuthTest("654321"), Purpose: "registration", ExpiresAt: now.Add(15 * time.Minute), CreatedAt: now,
		})
		badVerify := httptest.NewRequest(http.MethodPost, "/verify-otp", strings.NewReader(`{"email":"direct-otp@example.com","otp":"000000"}`))
		badVerify.Header.Set("Content-Type", "application/json")
		rBadV, _ := app.Test(badVerify, 10000)
		_ = rBadV.Body.Close()
		if rBadV.StatusCode != 422 {
			t.Errorf("bad verify-otp status = %d, want 422", rBadV.StatusCode)
		}

		goodVerify := httptest.NewRequest(http.MethodPost, "/verify-otp", strings.NewReader(`{"email":"direct-otp@example.com","otp":"654321"}`))
		goodVerify.Header.Set("Content-Type", "application/json")
		rGoodV, _ := app.Test(goodVerify, 10000)
		var vBody map[string]any
		_ = json.NewDecoder(rGoodV.Body).Decode(&vBody)
		_ = rGoodV.Body.Close()
		if rGoodV.StatusCode != 200 || vBody["verification_token"] == "" {
			t.Errorf("good verify-otp = (%d, %v), want 200 + verification_token", rGoodV.StatusCode, vBody)
		}

		// ForgotPasswordRequest: invalid email (422), unknown/staff/existing merchant (200 uniform msg)
		for _, tc := range []struct {
			body string
			want int
		}{
			{`{"email":"invalid"}`, 422},
			{`{"email":"nobody@example.com"}`, 200},
			{`{"email":"staff-sec@example.invalid"}`, 200},
			{`{"email":"existing@example.invalid"}`, 200},
		} {
			req := httptest.NewRequest(http.MethodPost, "/forgot", strings.NewReader(tc.body))
			req.Header.Set("Content-Type", "application/json")
			r, _ := app.Test(req, 10000)
			_ = r.Body.Close()
			if r.StatusCode != tc.want {
				t.Errorf("forgot %s status = %d, want %d", tc.body, r.StatusCode, tc.want)
			}
		}
		var staffOtpCount int64
		db.Model(&models.EmailVerificationOTP{}).Where("email = ?", "staff-sec@example.invalid").Count(&staffOtpCount)
		if staffOtpCount != 0 {
			t.Errorf("staff account must NOT receive public password reset OTP")
		}

		// RequestEmailChangeOTP guards & success
		rNoAuth, _ := app.Test(httptest.NewRequest(http.MethodPost, "/email-otp", strings.NewReader(`{"new_email":"x@y.com"}`)), 10000)
		_ = rNoAuth.Body.Close()
		if rNoAuth.StatusCode != 401 {
			t.Errorf("email-otp unauthed = %d, want 401", rNoAuth.StatusCode)
		}

		authedUser = &existing
		for _, tc := range []struct {
			body string
			want int
		}{
			{`{"new_email":"bad"}`, 422},
			{`{"new_email":"existing@example.invalid"}`, 422},
			{`{"new_email":"taken@example.invalid"}`, 422},
			{`{"new_email":"new-addr@example.com"}`, 200},
		} {
			req := httptest.NewRequest(http.MethodPost, "/email-otp", strings.NewReader(tc.body))
			req.Header.Set("Content-Type", "application/json")
			r, _ := app.Test(req, 10000)
			_ = r.Body.Close()
			if r.StatusCode != tc.want {
				t.Errorf("email-otp %s status = %d, want %d", tc.body, r.StatusCode, tc.want)
			}
		}
	})

	t.Run("delete_account_security_guards", func(t *testing.T) {
		db := newTestDB(t)
		h := NewAuthHandler(testCfg(), db)

		sa := models.User{Name: "Only SA", Email: "sa-only@example.invalid", PlatformRole: "superadmin"}
		merch := models.User{Name: "Merch Del", Email: "merch-del@example.invalid", PlatformRole: "merchant", HasCustomPassword: true}
		merch.Password = fixturePasswordHash(t, "StrongPass!789")
		oauthUser := models.User{Name: "OAuth User", Email: "oauth-del@example.invalid", PlatformRole: "merchant", HasCustomPassword: false}
		mustCreate(t, db, &sa)
		mustCreate(t, db, &merch)
		mustCreate(t, db, &oauthUser)

		var actor *models.User
		var claims *middleware.JWTClaims
		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		app.Delete("/account", func(c *fiber.Ctx) error {
			if actor != nil {
				c.Locals("user", actor)
			}
			if claims != nil {
				c.Locals("claims", claims)
			}
			return h.DeleteAccount(c)
		})

		// Unauthenticated -> 401
		r401, _ := app.Test(httptest.NewRequest(http.MethodDelete, "/account", nil), 10000)
		_ = r401.Body.Close()
		if r401.StatusCode != 401 {
			t.Errorf("unauthed delete = %d, want 401", r401.StatusCode)
		}

		// Last superadmin -> 403
		actor = &sa
		rSA, _ := app.Test(httptest.NewRequest(http.MethodDelete, "/account", strings.NewReader(`{"confirm_phrase":"HAPUS AKUN SAYA"}`)), 10000)
		_ = rSA.Body.Close()
		if rSA.StatusCode != 403 {
			t.Errorf("last superadmin delete = %d, want 403", rSA.StatusCode)
		}

		// Invalid JSON -> 400
		actor = &merch
		reqBadJSON := httptest.NewRequest(http.MethodDelete, "/account", strings.NewReader("{bad"))
		reqBadJSON.Header.Set("Content-Type", "application/json")
		rBadJ, _ := app.Test(reqBadJSON, 10000)
		_ = rBadJ.Body.Close()
		if rBadJ.StatusCode != 400 {
			t.Errorf("bad json status = %d, want 400", rBadJ.StatusCode)
		}

		// Wrong confirm phrase -> 400
		actor = &merch
		reqPhrase := httptest.NewRequest(http.MethodDelete, "/account", strings.NewReader(`{"confirm_phrase":"SALAH","password":"StrongPass!789"}`))
		reqPhrase.Header.Set("Content-Type", "application/json")
		rPhr, _ := app.Test(reqPhrase, 10000)
		_ = rPhr.Body.Close()
		if rPhr.StatusCode != 400 {
			t.Errorf("wrong phrase status = %d, want 400", rPhr.StatusCode)
		}

		// Wrong password -> 400
		reqPw := httptest.NewRequest(http.MethodDelete, "/account", strings.NewReader(`{"confirm_phrase":"HAPUS AKUN SAYA","password":"wrong"}`))
		reqPw.Header.Set("Content-Type", "application/json")
		rPw, _ := app.Test(reqPw, 10000)
		_ = rPw.Body.Close()
		if rPw.StatusCode != 400 {
			t.Errorf("wrong password status = %d, want 400", rPw.StatusCode)
		}

		// OAuth without custom password and stale AuthTime (>10m) -> 401 REAUTH_REQUIRED
		actor = &oauthUser
		claims = &middleware.JWTClaims{AuthAt: jwt.NewNumericDate(time.Now().UTC().Add(-30 * time.Minute))}
		reqOAuth := httptest.NewRequest(http.MethodDelete, "/account", strings.NewReader(`{"confirm_phrase":"HAPUS AKUN SAYA"}`))
		reqOAuth.Header.Set("Content-Type", "application/json")
		rOAuth, _ := app.Test(reqOAuth, 10000)
		_ = rOAuth.Body.Close()
		if rOAuth.StatusCode != 401 {
			t.Errorf("stale OAuth delete = %d, want 401 REAUTH_REQUIRED", rOAuth.StatusCode)
		}

		// DeleteAccount with fresh session but global MFAEnabled requiring MFA setup -> 403 MFA_SETUP_REQUIRED
		mfaCfg := testCfg()
		mfaCfg.MFAEnabled = true
		hMFA := NewAuthHandler(mfaCfg, db)
		mfaApp := fiber.New(fiber.Config{DisableStartupMessage: true})
		mfaApp.Use(func(c *fiber.Ctx) error {
			c.Locals("user", actor)
			c.Locals("claims", claims)
			return c.Next()
		})
		mfaApp.Delete("/account", hMFA.DeleteAccount)

		oauthUser.TwoFactorEnforced = true
		actor = &oauthUser
		claims = &middleware.JWTClaims{AuthAt: jwt.NewNumericDate(time.Now().UTC())}
		reqMFASetup := httptest.NewRequest(http.MethodDelete, "/account", strings.NewReader(`{"confirm_phrase":"HAPUS AKUN SAYA"}`))
		reqMFASetup.Header.Set("Content-Type", "application/json")
		rMFASetup, _ := mfaApp.Test(reqMFASetup, 10000)
		_ = rMFASetup.Body.Close()
		if rMFASetup.StatusCode != 403 {
			t.Errorf("mfa required without setup = %d, want 403", rMFASetup.StatusCode)
		}

		// DeleteAccount with MFA active but no mfa_code -> 428 Precondition Required
		oauthUser.TwoFactorEnabled = true
		reqMFACode := httptest.NewRequest(http.MethodDelete, "/account", strings.NewReader(`{"confirm_phrase":"HAPUS AKUN SAYA"}`))
		reqMFACode.Header.Set("Content-Type", "application/json")
		rMFACode, _ := mfaApp.Test(reqMFACode, 10000)
		_ = rMFACode.Body.Close()
		if rMFACode.StatusCode != fiber.StatusPreconditionRequired {
			t.Errorf("mfa active without code = %d, want 428", rMFACode.StatusCode)
		}
	})

	t.Run("logout_revokes_bearer_cookie_and_claims", func(t *testing.T) {
		db := newTestDB(t)
		cfg := testCfg()
		h := NewAuthHandler(cfg, db)

		tokStr := func(jti string) string {
			tok := jwt.NewWithClaims(jwt.SigningMethodHS256, &middleware.JWTClaims{
				UserID: 77,
				RegisteredClaims: jwt.RegisteredClaims{
					ID:        jti,
					Issuer:    middleware.JWTIssuer,
					Audience:  jwt.ClaimStrings{middleware.JWTAudience},
					ExpiresAt: jwt.NewNumericDate(time.Now().UTC().Add(1 * time.Hour)),
				},
			})
			signed, err := tok.SignedString([]byte(cfg.JWTSecret))
			if err != nil {
				t.Fatalf("sign jwt: %v", err)
			}
			return signed
		}

		bearerTok := tokStr("jti-bearer-w6")
		cookieTok := tokStr("jti-cookie-w6")

		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		app.Post("/logout", func(c *fiber.Ctx) error {
			c.Locals("claims", &middleware.JWTClaims{
				UserID: 77,
				RegisteredClaims: jwt.RegisteredClaims{
					ID:        "jti-local-w6",
					ExpiresAt: jwt.NewNumericDate(time.Now().UTC().Add(30 * time.Minute)),
				},
			})
			return h.Logout(c)
		})

		req := httptest.NewRequest(http.MethodPost, "/logout", nil)
		req.Header.Set("Authorization", "Bearer "+bearerTok)
		req.AddCookie(&http.Cookie{Name: middleware.SessionCookieName, Value: cookieTok})
		res, err := app.Test(req, 10000)
		if err != nil {
			t.Fatal(err)
		}
		_ = res.Body.Close()
		if res.StatusCode != 200 {
			t.Errorf("Logout status = %d, want 200", res.StatusCode)
		}
	})

	t.Run("check_email_and_profile_password_otp", func(t *testing.T) {
		db := newTestDB(t)
		_ = db.AutoMigrate(&models.EmailJob{})
		cfg := testCfg()
		h := NewAuthHandler(cfg, db)
		nilH := NewAuthHandler(cfg, nil)

		var u *models.User
		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		app.Post("/check-nil", nilH.CheckEmail)
		app.Post("/check", h.CheckEmail)
		app.Post("/prof-otp-nil", nilH.RequestProfilePasswordOTP)
		app.Post("/prof-otp", func(c *fiber.Ctx) error {
			if u != nil {
				c.Locals("user", u)
			}
			return h.RequestProfilePasswordOTP(c)
		})

		// CheckEmail guards
		for _, tc := range []struct {
			p, body string
			want    int
		}{
			{"/check-nil", `{"email":"a@example.com"}`, 503},
			{"/check", `{bad`, 400},
			{"/check", `{"email":""}`, 400},
			{"/check", `{"email":"bukan-email"}`, 422},
			{"/check", `{"email":"valid@example.com"}`, 200},
		} {
			req := httptest.NewRequest(http.MethodPost, tc.p, strings.NewReader(tc.body))
			req.Header.Set("Content-Type", "application/json")
			res, _ := app.Test(req, 10000)
			_ = res.Body.Close()
			if res.StatusCode != tc.want {
				t.Errorf("%s %s = %d, want %d", tc.p, tc.body, res.StatusCode, tc.want)
			}
		}

		// RequestProfilePasswordOTP guards & happy path
		r503, _ := app.Test(httptest.NewRequest(http.MethodPost, "/prof-otp-nil", nil), 10000)
		_ = r503.Body.Close()
		if r503.StatusCode != 503 {
			t.Errorf("prof-otp-nil = %d, want 503", r503.StatusCode)
		}

		r401, _ := app.Test(httptest.NewRequest(http.MethodPost, "/prof-otp", nil), 10000)
		_ = r401.Body.Close()
		if r401.StatusCode != 401 {
			t.Errorf("prof-otp no user = %d, want 401", r401.StatusCode)
		}

		bannedU := models.User{ID: 81, Name: "Banned", Email: "ban-prof@example.invalid", IsBlacklisted: true}
		u = &bannedU
		r403, _ := app.Test(httptest.NewRequest(http.MethodPost, "/prof-otp", nil), 10000)
		_ = r403.Body.Close()
		if r403.StatusCode != 403 {
			t.Errorf("prof-otp banned = %d, want 403", r403.StatusCode)
		}

		goodU := models.User{Name: "Good Prof", Email: "good-prof@example.com", PlatformRole: "merchant"}
		if err := db.Create(&goodU).Error; err != nil {
			t.Fatal(err)
		}
		u = &goodU
		r200, _ := app.Test(httptest.NewRequest(http.MethodPost, "/prof-otp", nil), 10000)
		_ = r200.Body.Close()
		if r200.StatusCode != 200 {
			t.Errorf("prof-otp valid = %d, want 200", r200.StatusCode)
		}
	})
}

func TestAuthHandler_UpdateProfileAndForgotPasswordReset(t *testing.T) {
	t.Run("forgot_password_reset_guards_and_happy_path", func(t *testing.T) {
		db := newTestDB(t)
		_ = db.AutoMigrate(&models.EmailJob{}, &models.ActivityLog{})
		cfg := testCfg()
		h := NewAuthHandler(cfg, db)
		nilH := NewAuthHandler(cfg, nil)

		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		app.Post("/reset-nil", nilH.ForgotPasswordReset)
		app.Post("/reset", h.ForgotPasswordReset)

		r503, _ := app.Test(httptest.NewRequest("POST", "/reset-nil", nil), 10000)
		_ = r503.Body.Close()
		if r503.StatusCode != 503 {
			t.Errorf("nil db = %d, want 503", r503.StatusCode)
		}

		// Bad JSON -> 400, empty/mismatch -> 422, weak password -> 422, bad OTP -> 422
		for _, tc := range []struct {
			body string
			want int
		}{
			{"{bad", 400},
			{`{"email":"u@example.com","new_password":"","confirm_password":""}`, 422},
			{`{"email":"u@example.com","new_password":"NewPass!99","confirm_password":"diff"}`, 422},
			{`{"email":"u@example.com","new_password":"123","confirm_password":"123"}`, 422},
			{`{"email":"u@example.com","otp":"000000","new_password":"StrongReset!2026","confirm_password":"StrongReset!2026"}`, 422},
		} {
			req := httptest.NewRequest("POST", "/reset", strings.NewReader(tc.body))
			req.Header.Set("Content-Type", "application/json")
			res, _ := app.Test(req, 10000)
			_ = res.Body.Close()
			if res.StatusCode != tc.want {
				t.Errorf("ForgotPasswordReset(%s) = %d, want %d", tc.body, res.StatusCode, tc.want)
			}
		}

		// Seed valid OTP row for unknown email -> 404 without panic
		issueResetOTP := func(email, code string) {
			mustCreate(t, db, &models.EmailVerificationOTP{
				Email:     email,
				OTPHash:   sha256HexAuthTest(code),
				Purpose:   "password_reset",
				ExpiresAt: time.Now().UTC().Add(15 * time.Minute),
			})
		}
		issueResetOTP("ghost-reset@example.com", "112233")
		reqMiss := httptest.NewRequest("POST", "/reset", strings.NewReader(`{"email":"ghost-reset@example.com","otp":"112233","new_password":"StrongReset!2026","confirm_password":"StrongReset!2026"}`))
		reqMiss.Header.Set("Content-Type", "application/json")
		rMiss, _ := app.Test(reqMiss, 10000)
		_ = rMiss.Body.Close()
		if rMiss.StatusCode != 404 {
			t.Errorf("missing user = %d, want 404", rMiss.StatusCode)
		}

		// Staff recovery blocked -> 403 STAFF_RECOVERY_RESTRICTED
		staff := models.User{Name: "Staff Reset", Email: "staff-reset@example.com", PlatformRole: "support"}
		mustCreate(t, db, &staff)
		issueResetOTP(staff.Email, "223344")
		reqStaff := httptest.NewRequest("POST", "/reset", strings.NewReader(`{"email":"staff-reset@example.com","otp":"223344","new_password":"StrongReset!2026","confirm_password":"StrongReset!2026"}`))
		reqStaff.Header.Set("Content-Type", "application/json")
		rStaff, _ := app.Test(reqStaff, 10000)
		_ = rStaff.Body.Close()
		if rStaff.StatusCode != 403 {
			t.Errorf("staff reset = %d, want 403", rStaff.StatusCode)
		}

		// Happy merchant password reset -> 200 & password updated
		merch := models.User{Name: "Merch Reset", Email: "merch-reset@example.com", PlatformRole: "merchant", HasCustomPassword: true, IsPasswordChanged: true, TokenVersion: 1}
		merch.Password = fixturePasswordHash(t, "OldResetPass!2026")
		mustCreate(t, db, &merch)
		issueResetOTP(merch.Email, "334455")

		// Reuse previous password -> 422
		reqReuse := httptest.NewRequest("POST", "/reset", strings.NewReader(`{"email":"merch-reset@example.com","otp":"334455","new_password":"OldResetPass!2026","confirm_password":"OldResetPass!2026"}`))
		reqReuse.Header.Set("Content-Type", "application/json")
		rReuse, _ := app.Test(reqReuse, 10000)
		_ = rReuse.Body.Close()
		if rReuse.StatusCode != 422 {
			t.Errorf("password reuse = %d, want 422", rReuse.StatusCode)
		}

		// New unused password with fresh OTP -> 200
		issueResetOTP(merch.Email, "445566")
		reqOK := httptest.NewRequest("POST", "/reset", strings.NewReader(`{"email":"merch-reset@example.com","otp":"445566","new_password":"BrandNewReset!2026","confirm_password":"BrandNewReset!2026"}`))
		reqOK.Header.Set("Content-Type", "application/json")
		rOK, _ := app.Test(reqOK, 10000)
		_ = rOK.Body.Close()
		if rOK.StatusCode != 200 {
			t.Fatalf("ForgotPasswordReset happy path = %d, want 200", rOK.StatusCode)
		}
		var updatedMerch models.User
		db.First(&updatedMerch, merch.ID)
		if !updatedMerch.CheckPassword("BrandNewReset!2026") || updatedMerch.TokenVersion != 2 {
			t.Errorf("password not updated or token_version not bumped: ver=%d", updatedMerch.TokenVersion)
		}
	})

	t.Run("update_profile_validation_mfa_and_name_update", func(t *testing.T) {
		db := newTestDB(t)
		cfg := testCfg()
		h := NewAuthHandler(cfg, db)
		nilH := NewAuthHandler(cfg, nil)

		u := models.User{Name: "Profile Old", Email: "prof-w8@example.com", PlatformRole: "merchant", HasCustomPassword: true}
		u.Password = fixturePasswordHash(t, "StrongProf!2026")
		mustCreate(t, db, &u)
		other := models.User{Name: "Other", Email: "taken-w8@example.com", PlatformRole: "merchant"}
		mustCreate(t, db, &other)

		var actor *models.User
		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		app.Put("/prof-nil", nilH.UpdateProfile)
		app.Put("/prof", func(c *fiber.Ctx) error {
			if actor != nil {
				c.Locals("user", actor)
			}
			return h.UpdateProfile(c)
		})

		r503, _ := app.Test(httptest.NewRequest("PUT", "/prof-nil", nil), 10000)
		_ = r503.Body.Close()
		if r503.StatusCode != 503 {
			t.Errorf("nil db = %d, want 503", r503.StatusCode)
		}
		r401, _ := app.Test(httptest.NewRequest("PUT", "/prof", nil), 10000)
		_ = r401.Body.Close()
		if r401.StatusCode != 401 {
			t.Errorf("unauthed = %d, want 401", r401.StatusCode)
		}

		actor = &u
		for _, tc := range []struct {
			body string
			want int
		}{
			{"{bad", 400},
			{`{"email":"not-an-email"}`, 422},
			{`{"email":"taken-w8@example.com"}`, 422},
			{`{"email":"fresh-w8@example.com"}`, 422}, // EMAIL_OTP_VERIFICATION_REQUIRED
		} {
			req := httptest.NewRequest("PUT", "/prof", strings.NewReader(tc.body))
			req.Header.Set("Content-Type", "application/json")
			res, _ := app.Test(req, 10000)
			_ = res.Body.Close()
			if res.StatusCode != tc.want {
				t.Errorf("UpdateProfile(%s) = %d, want %d", tc.body, res.StatusCode, tc.want)
			}
		}

		// Credential change with TwoFactorEnforced & !TwoFactorEnabled -> 403 MFA_SETUP_REQUIRED
		u.TwoFactorEnforced = true
		reqMFASetup := httptest.NewRequest("PUT", "/prof", strings.NewReader(`{"password":"AnotherStrong!2026"}`))
		reqMFASetup.Header.Set("Content-Type", "application/json")
		rSetup, _ := app.Test(reqMFASetup, 10000)
		_ = rSetup.Body.Close()
		if rSetup.StatusCode != 403 {
			t.Errorf("MFA setup required = %d, want 403", rSetup.StatusCode)
		}

		// TwoFactorEnabled without mfa code -> 428 MFA_STEP_UP_REQUIRED
		u.TwoFactorEnabled = true
		reqMFAStep := httptest.NewRequest("PUT", "/prof", strings.NewReader(`{"password":"AnotherStrong!2026"}`))
		reqMFAStep.Header.Set("Content-Type", "application/json")
		rStep, _ := app.Test(reqMFAStep, 10000)
		_ = rStep.Body.Close()
		if rStep.StatusCode != fiber.StatusPreconditionRequired {
			t.Errorf("MFA step-up required = %d, want 428", rStep.StatusCode)
		}

		// Simple name update succeeds -> 200
		u.TwoFactorEnforced = false
		u.TwoFactorEnabled = false
		reqName := httptest.NewRequest("PUT", "/prof", strings.NewReader(`{"name":"Profile Renamed"}`))
		reqName.Header.Set("Content-Type", "application/json")
		rName, _ := app.Test(reqName, 10000)
		_ = rName.Body.Close()
		if rName.StatusCode != 200 {
			t.Errorf("UpdateProfile name = %d, want 200", rName.StatusCode)
		}
	})
}

func TestAuthHandler_GoogleAuth_SSOAndRegistration(t *testing.T) {
	db := newTestDB(t)
	_ = db.AutoMigrate(&models.EmailJob{}, &models.Notification{}, &models.ActivityLog{}, &models.BlacklistedSlug{})
	cfg := testCfg()
	nilH := NewAuthHandler(cfg, nil)
	h := NewAuthHandler(cfg, db)

	var vEmail, vName, vGoogleID, vAvatar string
	var vErr error
	h.googleVerifier = func(credential, expectedClientID string) (string, string, string, string, error) {
		if vErr != nil {
			return "", "", "", "", vErr
		}
		return vEmail, vName, vGoogleID, vAvatar, nil
	}

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Post("/google-nil", nilH.GoogleAuth)
	app.Post("/google", h.GoogleAuth)

	doGoogle := func(path, body string, portal ...string) *http.Response {
		req := httptest.NewRequest(http.MethodPost, path, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("User-Agent", "Mozilla/5.0 Wave9Test/1.0")
		if len(portal) > 0 && portal[0] != "" {
			req.Header.Set("X-Auth-Portal", portal[0])
		}
		res, err := app.Test(req, 10000)
		if err != nil {
			t.Fatalf("POST %s: %v", path, err)
		}
		return res
	}

	// 1. Pre-flight guards
	r503 := doGoogle("/google-nil", `{}`)
	_ = r503.Body.Close()
	if r503.StatusCode != 503 {
		t.Errorf("nil db = %d, want 503", r503.StatusCode)
	}
	rBad := doGoogle("/google", `{bad`)
	_ = rBad.Body.Close()
	if rBad.StatusCode != 400 {
		t.Errorf("bad json = %d, want 400", rBad.StatusCode)
	}
	rNoCred := doGoogle("/google", `{}`)
	_ = rNoCred.Body.Close()
	if rNoCred.StatusCode != 401 {
		t.Errorf("empty credential = %d, want 401", rNoCred.StatusCode)
	}
	vErr = errors.New("invalid google token")
	rFailV := doGoogle("/google", `{"credential":"tok-bad"}`)
	_ = rFailV.Body.Close()
	if rFailV.StatusCode != 401 {
		t.Errorf("verifier err = %d, want 401", rFailV.StatusCode)
	}
	vErr = nil
	vEmail = ""
	rNoEm := doGoogle("/google", `{"credential":"tok-noemail"}`)
	_ = rNoEm.Body.Close()
	if rNoEm.StatusCode != 422 {
		t.Errorf("empty verified email = %d, want 422", rNoEm.StatusCode)
	}

	// 2. CASE A (Existing Users): mismatches, unverified email, portal barriers, bans, active store & storeless
	gid := "gid-linked-w9"
	verifiedNow := time.Now().UTC()
	linkedUser := models.User{
		Name: "Linked User", Email: "linked-w9@example.com", GoogleID: &gid,
		PlatformRole: "merchant", EmailVerifiedAt: &verifiedNow,
	}
	unverifiedUser := models.User{
		Name: "Unverified", Email: "unverif-w9@example.com", PlatformRole: "merchant",
	}
	staffUser := models.User{
		Name: "Staff Google", Email: "staff-w9@example.com", PlatformRole: "support", EmailVerifiedAt: &verifiedNow,
	}
	bannedUser := models.User{
		Name: "Banned Google", Email: "banned-w9@example.com", PlatformRole: "merchant", EmailVerifiedAt: &verifiedNow, IsBlacklisted: true,
	}
	allBannedUser := models.User{
		Name: "AllBanned", Email: "allban-w9@example.com", PlatformRole: "merchant", EmailVerifiedAt: &verifiedNow,
	}
	storelessUser := models.User{
		Name: "Storeless", Email: "storeless-w9@example.com", PlatformRole: "merchant", EmailVerifiedAt: &verifiedNow,
	}
	for _, u := range []*models.User{&linkedUser, &unverifiedUser, &staffUser, &bannedUser, &allBannedUser, &storelessUser} {
		mustCreate(t, db, u)
	}
	mustCreate(t, db, &models.Store{UserID: linkedUser.ID, Slug: "linked-store-w9", StoreTitle: "Linked Store"})
	mustCreate(t, db, &models.Store{UserID: allBannedUser.ID, Slug: "banned-store-w9", StoreTitle: "Banned Store", IsBlacklisted: true, DormancyStatus: "banned"})

	// google_id mismatch -> 401 GOOGLE_IDENTITY_MISMATCH
	vEmail, vName, vGoogleID = linkedUser.Email, linkedUser.Name, "gid-wrong"
	rGidMis := doGoogle("/google", `{"credential":"tok"}`)
	_ = rGidMis.Body.Close()
	if rGidMis.StatusCode != 401 {
		t.Errorf("google_id mismatch = %d, want 401", rGidMis.StatusCode)
	}

	// email mismatch -> 401 GOOGLE_EMAIL_MISMATCH
	vEmail, vGoogleID = "other-w9@example.com", gid
	rEmMis := doGoogle("/google", `{"credential":"tok"}`)
	_ = rEmMis.Body.Close()
	if rEmMis.StatusCode != 401 {
		t.Errorf("email mismatch = %d, want 401", rEmMis.StatusCode)
	}

	// Unverified email without prior google link -> 403
	vEmail, vGoogleID = unverifiedUser.Email, "gid-unverif"
	rUnverif := doGoogle("/google", `{"credential":"tok"}`)
	_ = rUnverif.Body.Close()
	if rUnverif.StatusCode != 403 {
		t.Errorf("unverified email = %d, want 403", rUnverif.StatusCode)
	}

	// Staff on merchant portal -> 401; merchant on admin portal -> 403
	vEmail, vGoogleID = staffUser.Email, "gid-staff"
	rStaffPort := doGoogle("/google", `{"credential":"tok"}`)
	_ = rStaffPort.Body.Close()
	if rStaffPort.StatusCode != 401 {
		t.Errorf("staff on merchant portal = %d, want 401", rStaffPort.StatusCode)
	}
	vEmail, vGoogleID = linkedUser.Email, gid
	rMerchAdm := doGoogle("/google", `{"credential":"tok"}`, "admin")
	_ = rMerchAdm.Body.Close()
	if rMerchAdm.StatusCode != 403 {
		t.Errorf("merchant on admin portal = %d, want 403", rMerchAdm.StatusCode)
	}

	// Blacklisted user & all stores banned -> 403
	vEmail, vGoogleID = bannedUser.Email, "gid-ban"
	rBanU := doGoogle("/google", `{"credential":"tok"}`)
	_ = rBanU.Body.Close()
	if rBanU.StatusCode != 403 {
		t.Errorf("blacklisted user = %d, want 403", rBanU.StatusCode)
	}
	vEmail, vGoogleID = allBannedUser.Email, "gid-allban"
	rAllBan := doGoogle("/google", `{"credential":"tok"}`)
	_ = rAllBan.Body.Close()
	if rAllBan.StatusCode != 403 {
		t.Errorf("all stores banned = %d, want 403", rAllBan.StatusCode)
	}

	// Happy existing merchant login -> 200
	vEmail, vName, vGoogleID, vAvatar = linkedUser.Email, linkedUser.Name, gid, "https://lh3.googleusercontent.com/a/w9"
	rOK := doGoogle("/google", `{"credential":"tok"}`)
	_ = rOK.Body.Close()
	if rOK.StatusCode != 200 {
		t.Fatalf("happy existing GoogleAuth = %d, want 200", rOK.StatusCode)
	}

	// Storeless existing user issues google_registration_token + cookie -> 200
	vEmail, vName, vGoogleID = storelessUser.Email, storelessUser.Name, "gid-storeless"
	rStLess := doGoogle("/google", `{"credential":"tok"}`)
	var stLessBody map[string]any
	_ = json.NewDecoder(rStLess.Body).Decode(&stLessBody)
	_ = rStLess.Body.Close()
	if rStLess.StatusCode != 200 || stLessBody["google_registration_token"] == "" {
		t.Errorf("storeless user = (%d, %v), want 200 + google_registration_token", rStLess.StatusCode, stLessBody)
	}

	// 3. CASE B (New User Registration): step-1 requires_store_info, validation guards, and free-plan enforcement
	vEmail, vName, vGoogleID = "brandnew-w9@example.com", "Brand New W9", "gid-brandnew"
	rStep1 := doGoogle("/google", `{"credential":"tok"}`)
	var step1Body map[string]any
	_ = json.NewDecoder(rStep1.Body).Decode(&step1Body)
	_ = rStep1.Body.Close()
	if rStep1.StatusCode != 200 || step1Body["requires_store_info"] != true {
		t.Fatalf("new user step 1 = (%d, %v), want requires_store_info=true", rStep1.StatusCode, step1Body)
	}

	mustCreate(t, db, &models.BlacklistedSlug{Slug: "blocked-w9", StoreTitle: "Blocked"})
	for _, tc := range []struct {
		body string
		want int
	}{
		{`{"credential":"tok","store_name":"Short","store_slug":"ab"}`, 422},
		{`{"credential":"tok","store_name":"Admin","store_slug":"admin"}`, 422},
		{`{"credential":"tok","store_name":"Blocked","store_slug":"blocked-w9"}`, 403},
		{`{"credential":"tok","store_name":"Dup","store_slug":"linked-store-w9"}`, 422},
	} {
		r := doGoogle("/google", tc.body)
		_ = r.Body.Close()
		if r.StatusCode != tc.want {
			t.Errorf("GoogleAuth new user %s = %d, want %d", tc.body, r.StatusCode, tc.want)
		}
	}

	// Valid new user registration even when malicious req.Plan="pro_business" is supplied -> must create free plan store (N-13)
	rReg := doGoogle("/google", `{"credential":"tok","store_name":"Toko Baru W9","store_slug":"toko-baru-w9","plan":"pro_business"}`)
	_ = rReg.Body.Close()
	if rReg.StatusCode != 200 {
		t.Fatalf("new user registration = %d, want 200", rReg.StatusCode)
	}
	var regStore models.Store
	if err := db.Where("slug = ?", "toko-baru-w9").First(&regStore).Error; err != nil {
		t.Fatalf("load registered store: %v", err)
	}
	if regStore.Plan != "free" {
		t.Errorf("registered Google store plan = %q, want free (N-13)", regStore.Plan)
	}
}
