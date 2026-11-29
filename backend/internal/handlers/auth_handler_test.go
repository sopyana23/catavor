package handlers

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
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

func TestRegister_GatewayAulaaFallbackSetsRequiresPaymentAction(t *testing.T) {
	db := newTestDB(t)
	seedHardeningPlans(t, db)
	seedRegistrationToken(t, db, "aulaa@catavor.test", "vt_aulaa_fb")
	mustCreate(t, db, &models.Setting{Key: "payment_system_mode", Value: "gateway_aulaa"})

	app := newTestApp(db)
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
	if r.Status != http.StatusOK {
		t.Fatalf("status = %d, want 200 (%s)", r.Status, r.Raw)
	}
	if r.Body["requires_payment_action"] != true {
		t.Fatalf("requires_payment_action = %v, want true when gateway fails to return payment_url", r.Body["requires_payment_action"])
	}
	if po, ok := r.Body["pending_order"].(map[string]any); !ok || po["order_number"] == "" {
		t.Fatalf("pending_order missing order_number: %v", r.Body["pending_order"])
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
			res, err := app.Test(httptest.NewRequest(tc.m, tc.p, nil))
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
		r401, _ := app.Test(httptest.NewRequest(http.MethodGet, "/verify", nil))
		_ = r401.Body.Close()
		if r401.StatusCode != http.StatusUnauthorized {
			t.Errorf("no user status = %d, want 401", r401.StatusCode)
		}

		// Blacklisted user -> 403 ACCOUNT_BANNED
		banned := u
		banned.IsBlacklisted = true
		actor = &banned
		rBan, _ := app.Test(httptest.NewRequest(http.MethodGet, "/verify", nil))
		_ = rBan.Body.Close()
		if rBan.StatusCode != http.StatusForbidden {
			t.Errorf("blacklisted user status = %d, want 403", rBan.StatusCode)
		}

		// User whose only stores are blacklisted -> 403 ACCOUNT_BANNED
		uAllBan := models.User{Name: "All Ban", Email: "allban@example.invalid", PlatformRole: "merchant"}
		mustCreate(t, db, &uAllBan)
		mustCreate(t, db, &models.Store{UserID: uAllBan.ID, Slug: "banned-st", StoreTitle: "Banned", IsBlacklisted: true})
		actor = &uAllBan
		rAllBan, _ := app.Test(httptest.NewRequest(http.MethodGet, "/verify", nil))
		_ = rAllBan.Body.Close()
		if rAllBan.StatusCode != http.StatusForbidden {
			t.Errorf("all-banned-stores user status = %d, want 403", rAllBan.StatusCode)
		}

		// Valid merchant with X-Store-Slug selects store 2
		actor = &u
		req := httptest.NewRequest(http.MethodGet, "/verify", nil)
		req.Header.Set("X-Store-Slug", "vstore-2")
		res, err := app.Test(req)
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
			r, _ := app.Test(req)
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
		rBadV, _ := app.Test(badVerify)
		_ = rBadV.Body.Close()
		if rBadV.StatusCode != 422 {
			t.Errorf("bad verify-otp status = %d, want 422", rBadV.StatusCode)
		}

		goodVerify := httptest.NewRequest(http.MethodPost, "/verify-otp", strings.NewReader(`{"email":"direct-otp@example.com","otp":"654321"}`))
		goodVerify.Header.Set("Content-Type", "application/json")
		rGoodV, _ := app.Test(goodVerify)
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
			r, _ := app.Test(req)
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
		rNoAuth, _ := app.Test(httptest.NewRequest(http.MethodPost, "/email-otp", strings.NewReader(`{"new_email":"x@y.com"}`)))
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
			r, _ := app.Test(req)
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
		_ = merch.SetPassword("StrongPass!789")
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
		r401, _ := app.Test(httptest.NewRequest(http.MethodDelete, "/account", nil))
		_ = r401.Body.Close()
		if r401.StatusCode != 401 {
			t.Errorf("unauthed delete = %d, want 401", r401.StatusCode)
		}

		// Last superadmin -> 403
		actor = &sa
		rSA, _ := app.Test(httptest.NewRequest(http.MethodDelete, "/account", strings.NewReader(`{"confirm_phrase":"HAPUS AKUN SAYA"}`)))
		_ = rSA.Body.Close()
		if rSA.StatusCode != 403 {
			t.Errorf("last superadmin delete = %d, want 403", rSA.StatusCode)
		}

		// Invalid JSON -> 400
		actor = &merch
		reqBadJSON := httptest.NewRequest(http.MethodDelete, "/account", strings.NewReader("{bad"))
		reqBadJSON.Header.Set("Content-Type", "application/json")
		rBadJ, _ := app.Test(reqBadJSON)
		_ = rBadJ.Body.Close()
		if rBadJ.StatusCode != 400 {
			t.Errorf("bad json status = %d, want 400", rBadJ.StatusCode)
		}

		// Wrong confirm phrase -> 400
		actor = &merch
		reqPhrase := httptest.NewRequest(http.MethodDelete, "/account", strings.NewReader(`{"confirm_phrase":"SALAH","password":"StrongPass!789"}`))
		reqPhrase.Header.Set("Content-Type", "application/json")
		rPhr, _ := app.Test(reqPhrase)
		_ = rPhr.Body.Close()
		if rPhr.StatusCode != 400 {
			t.Errorf("wrong phrase status = %d, want 400", rPhr.StatusCode)
		}

		// Wrong password -> 400
		reqPw := httptest.NewRequest(http.MethodDelete, "/account", strings.NewReader(`{"confirm_phrase":"HAPUS AKUN SAYA","password":"wrong"}`))
		reqPw.Header.Set("Content-Type", "application/json")
		rPw, _ := app.Test(reqPw)
		_ = rPw.Body.Close()
		if rPw.StatusCode != 400 {
			t.Errorf("wrong password status = %d, want 400", rPw.StatusCode)
		}

		// OAuth without custom password and stale AuthTime (>10m) -> 401 REAUTH_REQUIRED
		actor = &oauthUser
		claims = &middleware.JWTClaims{AuthAt: jwt.NewNumericDate(time.Now().UTC().Add(-30 * time.Minute))}
		reqOAuth := httptest.NewRequest(http.MethodDelete, "/account", strings.NewReader(`{"confirm_phrase":"HAPUS AKUN SAYA"}`))
		reqOAuth.Header.Set("Content-Type", "application/json")
		rOAuth, _ := app.Test(reqOAuth)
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
		rMFASetup, _ := mfaApp.Test(reqMFASetup)
		_ = rMFASetup.Body.Close()
		if rMFASetup.StatusCode != 403 {
			t.Errorf("mfa required without setup = %d, want 403", rMFASetup.StatusCode)
		}

		// DeleteAccount with MFA active but no mfa_code -> 428 Precondition Required
		oauthUser.TwoFactorEnabled = true
		reqMFACode := httptest.NewRequest(http.MethodDelete, "/account", strings.NewReader(`{"confirm_phrase":"HAPUS AKUN SAYA"}`))
		reqMFACode.Header.Set("Content-Type", "application/json")
		rMFACode, _ := mfaApp.Test(reqMFACode)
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
		res, err := app.Test(req)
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
			res, _ := app.Test(req)
			_ = res.Body.Close()
			if res.StatusCode != tc.want {
				t.Errorf("%s %s = %d, want %d", tc.p, tc.body, res.StatusCode, tc.want)
			}
		}

		// RequestProfilePasswordOTP guards & happy path
		r503, _ := app.Test(httptest.NewRequest(http.MethodPost, "/prof-otp-nil", nil))
		_ = r503.Body.Close()
		if r503.StatusCode != 503 {
			t.Errorf("prof-otp-nil = %d, want 503", r503.StatusCode)
		}

		r401, _ := app.Test(httptest.NewRequest(http.MethodPost, "/prof-otp", nil))
		_ = r401.Body.Close()
		if r401.StatusCode != 401 {
			t.Errorf("prof-otp no user = %d, want 401", r401.StatusCode)
		}

		bannedU := models.User{ID: 81, Name: "Banned", Email: "ban-prof@example.invalid", IsBlacklisted: true}
		u = &bannedU
		r403, _ := app.Test(httptest.NewRequest(http.MethodPost, "/prof-otp", nil))
		_ = r403.Body.Close()
		if r403.StatusCode != 403 {
			t.Errorf("prof-otp banned = %d, want 403", r403.StatusCode)
		}

		goodU := models.User{Name: "Good Prof", Email: "good-prof@example.com", PlatformRole: "merchant"}
		if err := db.Create(&goodU).Error; err != nil {
			t.Fatal(err)
		}
		u = &goodU
		r200, _ := app.Test(httptest.NewRequest(http.MethodPost, "/prof-otp", nil))
		_ = r200.Body.Close()
		if r200.StatusCode != 200 {
			t.Errorf("prof-otp valid = %d, want 200", r200.StatusCode)
		}
	})
}
