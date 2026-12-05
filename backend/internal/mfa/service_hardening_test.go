package mfa

import (
	"errors"
	"fmt"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/golang-jwt/jwt/v5"
	"gorm.io/gorm"
)

func closedSQLiteDB(t *testing.T) *gorm.DB {
	t.Helper()
	db := newTestDB(t)
	sqlDB, err := db.DB()
	if err != nil {
		t.Fatalf("get sql.DB: %v", err)
	}
	if err := sqlDB.Close(); err != nil {
		t.Fatalf("close sql.DB: %v", err)
	}
	return db
}

func TestPlatformStaffMFAPolicyAndRequirementsBranches(t *testing.T) {
	origCfg := config.AppConfig
	t.Cleanup(func() { config.AppConfig = origCfg })
	config.AppConfig = &config.Config{AppEnv: "production"}

	db := newTestDB(t)
	if err := db.AutoMigrate(&models.Setting{}); err != nil {
		t.Fatalf("migrate settings: %v", err)
	}

	// Row absent -> fail-closed true in production, explicit=false.
	if req, exp := IsPlatformStaffMFAPolicyRequired(db); !req || exp {
		t.Fatalf("missing setting in prod: got (%v, %v), want (true, false)", req, exp)
	}

	// Explicit false values disable global mandatory policy unless user.TwoFactorEnforced is true.
	for _, v := range []string{"false", "0", "off", "no"} {
		db.Where("key = ?", SettingKeyPlatformStaffMFARequired).Delete(&models.Setting{})
		if err := db.Create(&models.Setting{Key: SettingKeyPlatformStaffMFARequired, Value: v}).Error; err != nil {
			t.Fatal(err)
		}
		req, exp := IsPlatformStaffMFAPolicyRequired(db)
		if req || !exp {
			t.Fatalf("setting %q: got (%v, %v), want (false, true)", v, req, exp)
		}
		staff := &models.User{PlatformRole: "support", TwoFactorEnforced: false}
		if IsMFAMandatoryWithDB(db, staff) {
			t.Fatalf("expected staff non-mandatory when explicit false (%q)", v)
		}
		staff.TwoFactorEnforced = true
		if !IsMFAMandatoryWithDB(db, staff) {
			t.Fatalf("expected per-account TwoFactorEnforced to remain mandatory (%q)", v)
		}
	}

	// Explicit true values enforce global policy.
	for _, v := range []string{"true", "1", "on", "yes"} {
		db.Where("key = ?", SettingKeyPlatformStaffMFARequired).Delete(&models.Setting{})
		if err := db.Create(&models.Setting{Key: SettingKeyPlatformStaffMFARequired, Value: v}).Error; err != nil {
			t.Fatal(err)
		}
		req, exp := IsPlatformStaffMFAPolicyRequired(db)
		if !req || !exp {
			t.Fatalf("setting %q: got (%v, %v), want (true, true)", v, req, exp)
		}
	}

	// Unrecognized value falls back to environment default (explicit=false).
	db.Where("key = ?", SettingKeyPlatformStaffMFARequired).Delete(&models.Setting{})
	if err := db.Create(&models.Setting{Key: SettingKeyPlatformStaffMFARequired, Value: "maybe"}).Error; err != nil {
		t.Fatal(err)
	}
	if req, exp := IsPlatformStaffMFAPolicyRequired(db); !req || exp {
		t.Fatalf("unknown setting value: got (%v, %v), want (true, false)", req, exp)
	}

	// Closed DB -> non-missing-table error fails closed (true, false).
	closed := closedSQLiteDB(t)
	if req, exp := IsPlatformStaffMFAPolicyRequired(closed); !req || exp {
		t.Fatalf("closed db: got (%v, %v), want (true, false)", req, exp)
	}

	// Nil user guard on RequiresMFAWithDB.
	if RequiresMFAWithDB(db, nil, true) {
		t.Fatal("nil user must not require MFA")
	}
}

func TestEvaluateLoginGateEdgeBranches(t *testing.T) {
	db := newTestDB(t)

	// TwoFactorEnabled=true with missing TwoFactorSecretEnc -> fail-closed ErrNotEnrolled.
	broken := models.User{
		Name:             "Broken Secret",
		Email:            "broken-secret@example.test",
		Password:         "x",
		TwoFactorEnabled: true,
	}
	if err := db.Create(&broken).Error; err != nil {
		t.Fatal(err)
	}
	res := EvaluateLoginGate(db, &broken, true, testKey, testJWT, time.Time{}, "")
	if res.Action != GateFailClosed || !errors.Is(res.Err, ErrNotEnrolled) {
		t.Fatalf("expected GateFailClosed/ErrNotEnrolled for missing secret, got %+v", res)
	}

	// Closed DB while reading LockoutState -> GateFailClosed.
	closed := closedSQLiteDB(t)
	resClosed := EvaluateLoginGate(closed, &broken, true, testKey, testJWT, time.Unix(fixedUnix, 0).UTC(), "")
	if resClosed.Action != GateFailClosed || resClosed.Err == nil {
		t.Fatalf("expected GateFailClosed on DB error, got %+v", resClosed)
	}
}

func TestTokensPendingJTIAndStorageGuards(t *testing.T) {
	now := time.Unix(fixedUnix, 0).UTC()

	// IssueChallengeWithVersion guards + zero time.
	if _, _, _, err := IssueChallengeWithVersion("", 1, 1, now); !errors.Is(err, ErrChallengeInvalid) {
		t.Fatalf("empty secret must fail: %v", err)
	}
	if _, _, _, err := IssueChallengeWithVersion(testJWT, 0, 1, now); !errors.Is(err, ErrChallengeInvalid) {
		t.Fatalf("zero userID must fail: %v", err)
	}
	tokZero, _, _, err := IssueChallengeWithVersion(testJWT, 5, 1, time.Time{}, "slug-a")
	if err != nil {
		t.Fatalf("zero now challenge issue failed: %v", err)
	}
	if _, err := ParseChallenge(testJWT, tokZero, time.Time{}); err != nil {
		t.Fatalf("zero now challenge parse failed: %v", err)
	}

	// ParseChallenge empty/wrong alg/wrong purpose/zero uid.
	if _, err := ParseChallenge("", tokZero, now); !errors.Is(err, ErrChallengeInvalid) {
		t.Fatalf("empty secret parse must fail: %v", err)
	}
	if _, err := ParseChallenge(testJWT, "   ", now); !errors.Is(err, ErrChallengeInvalid) {
		t.Fatalf("empty token parse must fail: %v", err)
	}

	// Wrong signing algorithm (HS384 instead of HS256).
	hs384Challenge, err := jwt.NewWithClaims(jwt.SigningMethodHS384, ChallengeClaims{
		UserID:  5,
		Purpose: ChallengePurpose,
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        "jti-hs384",
			Issuer:    TokenIssuer,
			Audience:  jwt.ClaimStrings{ChallengeAudience},
			ExpiresAt: jwt.NewNumericDate(now.Add(time.Minute)),
		},
	}).SignedString([]byte(testJWT))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := ParseChallenge(testJWT, hs384Challenge, now); !errors.Is(err, ErrChallengeInvalid) {
		t.Fatalf("HS384 challenge must be rejected: %v", err)
	}

	// Valid HS256/iss/aud but tampered purpose.
	badPurposeChallenge, err := jwt.NewWithClaims(jwt.SigningMethodHS256, ChallengeClaims{
		UserID:  5,
		Purpose: "other_purpose",
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        "jti-bad-purpose",
			Issuer:    TokenIssuer,
			Audience:  jwt.ClaimStrings{ChallengeAudience},
			ExpiresAt: jwt.NewNumericDate(now.Add(time.Minute)),
		},
	}).SignedString([]byte(testJWT))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := ParseChallenge(testJWT, badPurposeChallenge, now); !errors.Is(err, ErrChallengeInvalid) {
		t.Fatalf("wrong purpose challenge must be rejected: %v", err)
	}

	// IssueSetupToken zero time + tokenVersion <= 0 defaults to 1.
	setupTok, _, _, err := IssueSetupToken(testJWT, 8, 0, time.Time{})
	if err != nil {
		t.Fatalf("IssueSetupToken zero now/tv: %v", err)
	}
	setupClaims, err := ParseSetupToken(testJWT, setupTok, time.Time{})
	if err != nil || setupClaims.TokenVersion != 1 {
		t.Fatalf("ParseSetupToken got (%+v, %v), want tv=1", setupClaims, err)
	}
	if _, err := ParseSetupToken("", setupTok, now); !errors.Is(err, ErrSetupTokenInvalid) {
		t.Fatalf("empty secret setup parse must fail: %v", err)
	}
	if _, err := ParseSetupToken(testJWT, "", now); !errors.Is(err, ErrSetupTokenInvalid) {
		t.Fatalf("empty token setup parse must fail: %v", err)
	}

	hs384Setup, err := jwt.NewWithClaims(jwt.SigningMethodHS384, SetupClaims{
		UserID:  8,
		Purpose: SetupPurpose,
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        "setup-hs384",
			Issuer:    TokenIssuer,
			Audience:  jwt.ClaimStrings{SetupAudience},
			ExpiresAt: jwt.NewNumericDate(now.Add(time.Minute)),
		},
	}).SignedString([]byte(testJWT))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := ParseSetupToken(testJWT, hs384Setup, now); !errors.Is(err, ErrSetupTokenInvalid) {
		t.Fatalf("HS384 setup token must be rejected: %v", err)
	}

	badPurposeSetup, err := jwt.NewWithClaims(jwt.SigningMethodHS256, SetupClaims{
		UserID:  0,
		Purpose: SetupPurpose,
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        "setup-uid0",
			Issuer:    TokenIssuer,
			Audience:  jwt.ClaimStrings{SetupAudience},
			ExpiresAt: jwt.NewNumericDate(now.Add(time.Minute)),
		},
	}).SignedString([]byte(testJWT))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := ParseSetupToken(testJWT, badPurposeSetup, now); !errors.Is(err, ErrSetupTokenInvalid) {
		t.Fatalf("zero uid setup token must be rejected: %v", err)
	}

	// NewPendingSetupJTI & ValidatePendingSetupJTI edge cases.
	if _, _, err := NewPendingSetupJTI(0, now); !errors.Is(err, ErrPendingSetupInvalid) {
		t.Fatalf("userID=0 must fail NewPendingSetupJTI: %v", err)
	}
	jtiZero, _, err := NewPendingSetupJTI(12, time.Time{})
	if err != nil {
		t.Fatal(err)
	}
	if err := ValidatePendingSetupJTI(jtiZero, 12, time.Time{}); err != nil {
		t.Fatalf("zero now ValidatePendingSetupJTI failed: %v", err)
	}
	for _, bad := range []string{"", "bad-format", "foo:12:9999999999:abc", "enr:12:9999999999:", "enr:notuint:9999999999:abc", "enr:12:notint:abc"} {
		if err := ValidatePendingSetupJTI(bad, 12, now); !errors.Is(err, ErrPendingSetupInvalid) {
			t.Fatalf("expected ErrPendingSetupInvalid for %q, got %v", bad, err)
		}
	}

	// IsTokenJTIUsed & LockoutState guards.
	if _, err := IsTokenJTIUsed(nil, ChallengePurpose, "jti-1"); !errors.Is(err, ErrStorageUnavailable) {
		t.Fatalf("nil DB IsTokenJTIUsed: %v", err)
	}
	db := newTestDB(t)
	if used, err := IsTokenJTIUsed(db, "", "jti-1"); err != nil || used {
		t.Fatalf("empty purpose IsTokenJTIUsed: (%v, %v)", used, err)
	}
	if _, _, err := LockoutState(nil, 1, now); !errors.Is(err, ErrStorageUnavailable) {
		t.Fatalf("nil DB LockoutState: %v", err)
	}
	closed := closedSQLiteDB(t)
	if _, err := IsTokenJTIUsed(closed, ChallengePurpose, "jti-1"); err == nil {
		t.Fatal("expected error from closed DB IsTokenJTIUsed")
	}
	if _, _, err := LockoutState(closed, 1, now); err == nil {
		t.Fatal("expected error from closed DB LockoutState")
	}
}

func TestRecordFailureAtomicAndEnrollmentBurn(t *testing.T) {
	db := newTestDB(t)
	now := time.Unix(fixedUnix, 0).UTC()

	// Guards: nil DB, empty JTI, missing user.
	if _, _, err := recordFailureAtomic(nil, testKey, "jti-1", FactorTOTP, "000000", 1, now); !errors.Is(err, ErrStorageUnavailable) {
		t.Fatalf("nil db recordFailureAtomic: %v", err)
	}
	if _, _, err := recordFailureAtomic(db, testKey, "  ", FactorTOTP, "000000", 1, now); !errors.Is(err, ErrChallengeInvalid) {
		t.Fatalf("empty jti recordFailureAtomic: %v", err)
	}
	if _, _, err := recordFailureAtomic(db, testKey, "jti-missing", FactorTOTP, "000000", 9999, now); err == nil {
		t.Fatal("missing user must error in recordFailureAtomic")
	}

	// User with pending enrollment; long JTI > 64 chars gets hashed deterministically.
	setupJTI := "enr-pending-jti-1"
	secret := "v1:pending-secret"
	user := models.User{
		Name:               "Pending User",
		Email:              "pending-mfa@example.test",
		Password:           "x",
		TwoFactorEnabled:   false,
		TwoFactorSetupJTI:  &setupJTI,
		TwoFactorSecretEnc: &secret,
	}
	if err := db.Create(&user).Error; err != nil {
		t.Fatal(err)
	}

	longJTI := "long-jti-" + strings.Repeat("a", 80)
	if locked, exhausted, err := recordFailureAtomic(db, testKey, longJTI, FactorTOTP, "111111", user.ID, now); err != nil || locked || exhausted {
		t.Fatalf("long JTI first failure: locked=%v exhausted=%v err=%v", locked, exhausted, err)
	}

	// Advance beyond FailureWindow -> counter resets to 1 on next failure.
	afterWindow := now.Add(FailureWindow + time.Minute)
	if locked, _, err := recordFailureAtomic(db, testKey, "jti-fresh-win", FactorTOTP, "222222", user.ID, afterWindow); err != nil || locked {
		t.Fatalf("after-window failure: locked=%v err=%v", locked, err)
	}
	var lockRow models.MFAAccountLockout
	if err := db.Where("user_id = ?", user.ID).First(&lockRow).Error; err != nil {
		t.Fatal(err)
	}
	if lockRow.FailedAttempts != 1 {
		t.Fatalf("expected FailedAttempts reset to 1 after FailureWindow, got %d", lockRow.FailedAttempts)
	}

	// RecordEnrollmentFailure nil DB guard.
	if _, _, err := RecordEnrollmentFailure(nil, testKey, setupJTI, "000000", user.ID, afterWindow); !errors.Is(err, ErrStorageUnavailable) {
		t.Fatalf("nil DB RecordEnrollmentFailure: %v", err)
	}

	// 3 distinct bad codes on setupJTI burn pending enrollment!
	for i := 1; i <= MaxChallengeFailures; i++ {
		code := fmt.Sprintf("99900%d", i)
		_, burned, err := RecordEnrollmentFailure(db, testKey, setupJTI, code, user.ID, afterWindow)
		if err != nil {
			t.Fatalf("enrollment fail %d: %v", i, err)
		}
		if i < MaxChallengeFailures && burned {
			t.Fatalf("setup should not burn before %d failures", MaxChallengeFailures)
		}
		if i == MaxChallengeFailures && !burned {
			t.Fatal("setup must burn on 3rd failure")
		}
	}
	var refreshed models.User
	db.First(&refreshed, user.ID)
	if refreshed.TwoFactorSetupJTI != nil || refreshed.TwoFactorSecretEnc != nil {
		t.Fatalf("expected pending setup JTI & secret cleared after burn, got %+v", refreshed)
	}
}

func TestRedeemChallengeBackupCodesReplayExhaustionAndHooks(t *testing.T) {
	db := newTestDB(t)
	user, secret := enrolledUser(t, db)
	now := time.Unix(fixedUnix, 0).UTC()

	codes, hashes, err := security.GenerateBackupCodes(testKey, 3)
	if err != nil {
		t.Fatal(err)
	}
	// Include a >64-char dummy hash entry won't hurt, keep real hashes first.
	encoded, err := EncodeBackupCodeHashes(hashes)
	if err != nil {
		t.Fatal(err)
	}

	makeClaims := func(jti string, uid uint) *ChallengeClaims {
		return &ChallengeClaims{
			UserID:  uid,
			Purpose: ChallengePurpose,
			RegisteredClaims: jwt.RegisteredClaims{
				ID:        jti,
				ExpiresAt: jwt.NewNumericDate(now.Add(ChallengeTTL)),
			},
		}
	}
	goodHook := func(tx *gorm.DB, lockedUser *models.User) (uint, string, error) {
		sess := models.UserSession{
			UserID:    lockedUser.ID,
			TokenID:   fmt.Sprintf("tok-%d", time.Now().UnixNano()),
			ExpiresAt: now.Add(time.Hour),
			CreatedAt: now,
		}
		if err := tx.Create(&sess).Error; err != nil {
			return 0, "", err
		}
		return sess.ID, sess.TokenID, nil
	}

	// 1. Unenrolled user fails with ErrNotEnrolled.
	unenrolled := models.User{Name: "No2FA", Email: "no2fa@example.test", Password: "x"}
	db.Create(&unenrolled)
	if _, _, err := RedeemChallenge(db, testKey, makeClaims("jti-no2fa", unenrolled.ID), "", "123456", time.Time{}, goodHook); !errors.Is(err, ErrNotEnrolled) {
		t.Fatalf("expected ErrNotEnrolled, got %v", err)
	}

	// 2. Backup code disabled (nil TwoFactorBackupCodesHash) -> ErrFactorDisabled.
	if _, _, err := RedeemChallenge(db, testKey, makeClaims("jti-bc-nil", user.ID), FactorBackupCode, codes[0], now, goodHook); !errors.Is(err, ErrFactorDisabled) {
		t.Fatalf("expected ErrFactorDisabled when no backup codes, got %v", err)
	}

	// 3. Corrupt backup code JSON -> error.
	corrupt := "not-json"
	db.Model(user).Update("two_factor_backup_codes_hash", corrupt)
	if _, _, err := RedeemChallenge(db, testKey, makeClaims("jti-bc-badjson", user.ID), FactorBackupCode, codes[0], now, goodHook); err == nil {
		t.Fatal("expected error on corrupt backup code JSON")
	}

	// Restore valid backup codes.
	db.Model(user).Update("two_factor_backup_codes_hash", encoded)

	// 4. Wrong backup code -> ErrFactorInvalid + recorded in failure ledger.
	if _, _, err := RedeemChallenge(db, testKey, makeClaims("jti-bc-exhaust", user.ID), FactorBackupCode, "AAAA-BBBB", now, goodHook); !errors.Is(err, ErrFactorInvalid) {
		t.Fatalf("expected ErrFactorInvalid for wrong backup code, got %v", err)
	}
	// 2 more distinct wrong codes on same JTI -> exhausts JTI (3 failures).
	_, _, _ = RedeemChallenge(db, testKey, makeClaims("jti-bc-exhaust", user.ID), FactorBackupCode, "CCCC-DDDD", now, goodHook)
	_, _, _ = RedeemChallenge(db, testKey, makeClaims("jti-bc-exhaust", user.ID), FactorBackupCode, "EEEE-FFFF", now, goodHook)
	if _, _, err := RedeemChallenge(db, testKey, makeClaims("jti-bc-exhaust", user.ID), FactorBackupCode, codes[0], now, goodHook); !errors.Is(err, ErrChallengeExhausted) {
		t.Fatalf("expected ErrChallengeExhausted after 3 failures on same JTI, got %v", err)
	}

	// 5. CommitHook returning 0 sessionID -> ErrStorageUnavailable and rollback (backup code stays unconsumed).
	if _, _, err := RedeemChallenge(db, testKey, makeClaims("jti-bc-badhook", user.ID), FactorBackupCode, codes[0], now, func(*gorm.DB, *models.User) (uint, string, error) {
		return 0, "", nil
	}); !errors.Is(err, ErrStorageUnavailable) {
		t.Fatalf("expected ErrStorageUnavailable for zero sessionID hook, got %v", err)
	}

	// 6. Valid backup code succeeds via RedeemChallenge, resets failures, and creates completion record.
	verified, factor, err := RedeemChallenge(db, testKey, makeClaims("jti-bc-ok", user.ID), FactorBackupCode, codes[0], now, goodHook)
	if err != nil || factor != FactorBackupCode || verified == nil {
		t.Fatalf("expected backup code redeem success, got (%v, %q, %v)", verified, factor, err)
	}

	// 7. TOTP happy path + replay rejection via RedeemChallenge.
	totpCode, err := security.GenerateTOTPCode(secret, security.TOTPStepAt(now))
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := RedeemChallenge(db, testKey, makeClaims("jti-totp-1", user.ID), "", totpCode, now, goodHook); err != nil {
		t.Fatalf("TOTP redeem failed: %v", err)
	}
	if _, _, err := RedeemChallenge(db, testKey, makeClaims("jti-totp-replay", user.ID), FactorTOTP, totpCode, now, goodHook); !errors.Is(err, ErrReplay) {
		t.Fatalf("expected ErrReplay on reused TOTP step, got %v", err)
	}

	// 8. Lock account via 5 failures -> subsequent RedeemChallenge fails with ErrFactorLocked.
	for i := 0; i < MaxFailedAttempts; i++ {
		_, _, _ = RedeemChallenge(db, testKey, makeClaims(fmt.Sprintf("jti-lock-%d", i), user.ID), FactorTOTP, fmt.Sprintf("10000%d", i), now, goodHook)
	}
	if _, _, err := RedeemChallenge(db, testKey, makeClaims("jti-after-lock", user.ID), FactorBackupCode, codes[1], now, goodHook); !errors.Is(err, ErrFactorLocked) {
		t.Fatalf("expected ErrFactorLocked when locked, got %v", err)
	}

	// 9. Corrupt TOTP secret enc fails decryption cleanly (after lock expires).
	later := now.Add(LockoutDuration + time.Minute)
	badEnc := "v1:not-valid-ciphertext"
	db.Model(user).Update("two_factor_secret_enc", badEnc)
	if _, _, err := RedeemChallenge(db, testKey, makeClaims("jti-badenc", user.ID), FactorTOTP, "123456", later, goodHook); err == nil {
		t.Fatal("expected error for corrupted encrypted TOTP secret")
	}

	// Empty TOTP secret enc -> ErrNotEnrolled.
	emptyEnc := ""
	db.Model(user).Update("two_factor_secret_enc", emptyEnc)
	if _, _, err := RedeemChallenge(db, testKey, makeClaims("jti-emptyenc", user.ID), FactorTOTP, "123456", later, goodHook); !errors.Is(err, ErrNotEnrolled) {
		t.Fatalf("expected ErrNotEnrolled for empty TOTP secret, got %v", err)
	}
}

func TestVerifyStepUpAndFactorEdgeBranches(t *testing.T) {
	db := newTestDB(t)
	user, secret := enrolledUser(t, db)
	now := time.Unix(fixedUnix, 0).UTC()

	codes, hashes, err := security.GenerateBackupCodes(testKey, 2)
	if err != nil {
		t.Fatal(err)
	}
	encoded, err := EncodeBackupCodeHashes(hashes)
	if err != nil {
		t.Fatal(err)
	}
	db.Model(user).Update("two_factor_backup_codes_hash", encoded)
	user.TwoFactorBackupCodesHash = &encoded

	noopMutate := func(*gorm.DB, *models.User, string) error { return nil }

	// Input guards for VerifyStepUpAndMutate.
	if _, err := VerifyStepUpAndMutate(nil, testKey, user.ID, "123456", "", "", now, noopMutate); !errors.Is(err, ErrStorageUnavailable) {
		t.Fatalf("nil db step-up: %v", err)
	}
	if _, err := VerifyStepUpAndMutate(db, testKey, 0, "123456", "", "", now, noopMutate); !errors.Is(err, ErrNotEnrolled) {
		t.Fatalf("zero userID step-up: %v", err)
	}
	if _, err := VerifyStepUpAndMutate(db, testKey, user.ID, "   ", "", "", time.Time{}, noopMutate); !errors.Is(err, ErrFactorInvalid) {
		t.Fatalf("empty code step-up: %v", err)
	}
	if _, err := VerifyStepUpAndMutate(db, testKey, 99999, "123456", "", "", now, noopMutate); err == nil {
		t.Fatal("missing user step-up must fail")
	}
	if _, err := VerifyStepUpAndMutate(db, testKey, user.ID, "123456", "sms", "", now, noopMutate); !errors.Is(err, ErrFactorDisabled) {
		t.Fatalf("invalid factorHint must fail with ErrFactorDisabled, got %v", err)
	}

	// VerifyBackupCodeFactor guards & auto-generated JTI & CAS miss.
	if err := VerifyBackupCodeFactor(db, testKey, nil, codes[0], "", now); !errors.Is(err, ErrNotEnrolled) {
		t.Fatalf("nil user backup code: %v", err)
	}
	if err := VerifyBackupCodeFactor(nil, testKey, user, codes[0], "", now); !errors.Is(err, ErrStorageUnavailable) {
		t.Fatalf("nil db backup code: %v", err)
	}
	noBackupUser := *user
	noBackupUser.TwoFactorBackupCodesHash = nil
	if err := VerifyBackupCodeFactor(db, testKey, &noBackupUser, codes[0], "", now); !errors.Is(err, ErrFactorDisabled) {
		t.Fatalf("nil hashes backup code: %v", err)
	}
	corruptStr := "{bad"
	corruptUser := *user
	corruptUser.TwoFactorBackupCodesHash = &corruptStr
	if err := VerifyBackupCodeFactor(db, testKey, &corruptUser, codes[0], "", now); err == nil {
		t.Fatal("expected error for corrupt backup hashes JSON")
	}
	// Valid backup code with empty JTI (auto-generates JTI).
	staleCopy := *user
	if err := VerifyBackupCodeFactor(db, testKey, user, codes[0], "", now); err != nil {
		t.Fatalf("backup code with empty JTI failed: %v", err)
	}
	// Stale user copy carrying old hashes triggers CAS miss -> ErrFactorInvalid.
	if err := VerifyBackupCodeFactor(db, testKey, &staleCopy, codes[1], "jti-cas-miss", now); !errors.Is(err, ErrFactorInvalid) {
		t.Fatalf("expected ErrFactorInvalid on backup code CAS miss, got %v", err)
	}

	// VerifyTOTPFactor with empty JTI + lockout on repeated bad backup codes + VerifyStepUpAndMutate locked rejection.
	totpCode, _ := security.GenerateTOTPCode(secret, security.TOTPStepAt(now))
	if err := VerifyTOTPFactor(db, testKey, user, totpCode, "", now); err != nil {
		t.Fatalf("VerifyTOTPFactor empty JTI failed: %v", err)
	}

	// Drive 5 failures via VerifyStepUpAndMutate with empty factorHint to hit lockout return path.
	var lastErr error
	for i := 0; i < MaxFailedAttempts; i++ {
		_, lastErr = VerifyStepUpAndMutate(db, testKey, user.ID, fmt.Sprintf("88880%d", i), "", "", now, noopMutate)
	}
	if !errors.Is(lastErr, ErrFactorLocked) {
		t.Fatalf("expected 5th step-up failure to return ErrFactorLocked, got %v", lastErr)
	}
	if _, err := VerifyStepUpAndMutate(db, testKey, user.ID, codes[1], "", "", now, noopMutate); !errors.Is(err, ErrFactorLocked) {
		t.Fatalf("expected locked user rejected by VerifyStepUpAndMutate, got %v", err)
	}
	if err := VerifyBackupCodeFactor(db, testKey, user, codes[1], "jti-bc-locked", now); !errors.Is(err, ErrFactorLocked) {
		t.Fatalf("expected locked user rejected by VerifyBackupCodeFactor, got %v", err)
	}

	// Corrupt secret on VerifyTOTPFactor and VerifyStepUpAndMutate after lock expires.
	later := now.Add(LockoutDuration + time.Minute)
	badEnc := "v1:broken-cipher"
	db.Model(user).Update("two_factor_secret_enc", badEnc)
	user.TwoFactorSecretEnc = &badEnc
	if err := VerifyTOTPFactor(db, testKey, user, "123456", "jti-bad-sec", later); err == nil {
		t.Fatal("expected decryption error from VerifyTOTPFactor")
	}
	if _, err := VerifyStepUpAndMutate(db, testKey, user.ID, "123456", FactorTOTP, "", later, noopMutate); err == nil {
		t.Fatal("expected decryption error from VerifyStepUpAndMutate")
	}
}
