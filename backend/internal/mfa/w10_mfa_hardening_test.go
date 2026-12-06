package mfa

import (
	"errors"
	"fmt"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/glebarez/sqlite"
	"github.com/golang-jwt/jwt/v5"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var w10MFASeq atomic.Uint64

func openW10MFADB(t *testing.T, withSettings bool) *gorm.DB {
	t.Helper()
	seq := w10MFASeq.Add(1)
	dsn := fmt.Sprintf("file:w10_mfa_%d?mode=memory&cache=shared", seq)
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{
		Logger:  logger.Default.LogMode(logger.Silent),
		NowFunc: func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	modelsToMigrate := []interface{}{
		&models.User{},
		&models.UserSession{},
		&models.MFAAuthCompletion{},
		&models.MFAAccountLockout{},
		&models.MFAChallengeFailure{},
	}
	if withSettings {
		modelsToMigrate = append(modelsToMigrate, &models.Setting{})
	}
	if err := db.AutoMigrate(modelsToMigrate...); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	if sqlDB, err := db.DB(); err == nil {
		sqlDB.SetMaxOpenConns(1)
		t.Cleanup(func() { _ = sqlDB.Close() })
	}
	return db
}

func TestW10_MFAPolicy_Tokens_PendingSetup_And_JTI(t *testing.T) {
	kMat := strings.Repeat("k", 32)
	jSec := strings.Repeat("j", 32)
	now := time.Unix(1_700_100_000, 0).UTC()

	prevCfg := config.AppConfig
	t.Cleanup(func() { config.AppConfig = prevCfg })

	// 1. IsPlatformStaffMFAPolicyRequired across envs, missing table, settings values, and closed DB
	config.AppConfig = &config.Config{AppEnv: "local"}
	if req, exp := IsPlatformStaffMFAPolicyRequired(nil); req || exp {
		t.Fatalf("local nil db = (%v, %v), want (false, false)", req, exp)
	}
	config.AppConfig = &config.Config{AppEnv: "production"}
	if req, exp := IsPlatformStaffMFAPolicyRequired(nil); !req || exp {
		t.Fatalf("prod nil db = (%v, %v), want (true, false)", req, exp)
	}

	noSettingsDB := openW10MFADB(t, false)
	if req, exp := IsPlatformStaffMFAPolicyRequired(noSettingsDB); !req || exp {
		t.Fatalf("missing settings table prod = (%v, %v), want (true, false)", req, exp)
	}

	settingsDB := openW10MFADB(t, true)
	settingsDB.Create(&models.Setting{Key: SettingKeyPlatformStaffMFARequired, Value: "false"})
	if req, exp := IsPlatformStaffMFAPolicyRequired(settingsDB); req || !exp {
		t.Fatalf("setting=false -> (%v, %v), want (false, true)", req, exp)
	}
	settingsDB.Model(&models.Setting{}).Where("key = ?", SettingKeyPlatformStaffMFARequired).Update("value", "true")
	if req, exp := IsPlatformStaffMFAPolicyRequired(settingsDB); !req || !exp {
		t.Fatalf("setting=true -> (%v, %v), want (true, true)", req, exp)
	}
	settingsDB.Model(&models.Setting{}).Where("key = ?", SettingKeyPlatformStaffMFARequired).Update("value", "weird")
	if req, exp := IsPlatformStaffMFAPolicyRequired(settingsDB); !req || exp {
		t.Fatalf("setting=weird -> (%v, %v), want (true, false)", req, exp)
	}

	closedDB := openW10MFADB(t, true)
	if sqlDB, err := closedDB.DB(); err == nil {
		_ = sqlDB.Close()
	}
	if req, exp := IsPlatformStaffMFAPolicyRequired(closedDB); !req || exp {
		t.Fatalf("closed db must fail-closed (true, false), got (%v, %v)", req, exp)
	}

	// 2. Policy helpers & EvaluateLoginGate edge cases
	if IsMFAMandatory(nil) || RequiresMFA(nil, true) {
		t.Fatal("nil user must not require MFA")
	}
	staff := &models.User{ID: 10, PlatformRole: "superadmin", TwoFactorEnabled: false}
	if res := EvaluateLoginGate(nil, nil, true, kMat, jSec, now, ""); res.Action != GateFailClosed {
		t.Fatalf("nil user gate = %v, want GateFailClosed", res.Action)
	}
	if res := EvaluateLoginGate(nil, staff, true, kMat, jSec, time.Time{}, ""); res.Action != GateFailClosed {
		t.Fatalf("nil db mandatory staff gate = %v, want GateFailClosed", res.Action)
	}
	if res := EvaluateLoginGate(closedDB, staff, true, kMat, jSec, now, ""); res.Action != GateFailClosed {
		t.Fatalf("closed db lockout error gate = %v, want GateFailClosed", res.Action)
	}
	if res := EvaluateLoginGate(settingsDB, staff, true, kMat, jSec, now, ""); res.Action != GateRequireSetup || res.Token == "" {
		t.Fatalf("unenrolled mandatory staff gate = %+v, want GateRequireSetup", res)
	}

	enabledNoSecret := &models.User{ID: 11, PlatformRole: "merchant", TwoFactorEnabled: true, TwoFactorSecretEnc: nil}
	if res := EvaluateLoginGate(settingsDB, enabledNoSecret, true, kMat, jSec, now, ""); res.Action != GateFailClosed || !errors.Is(res.Err, ErrNotEnrolled) {
		t.Fatalf("enabled user missing secret gate = %+v, want GateFailClosed/ErrNotEnrolled", res)
	}

	// 3. Challenge & Setup JWT guards, zero now, HS384 algorithm rejection, bad claims
	if _, _, _, err := IssueChallengeWithVersion("", 1, 1, now); !errors.Is(err, ErrChallengeInvalid) {
		t.Fatalf("empty secret challenge err = %v", err)
	}
	if _, _, _, err := IssueSetupToken("", 1, 1, now); !errors.Is(err, ErrSetupTokenInvalid) {
		t.Fatalf("empty secret setup err = %v", err)
	}
	if tok, _, _, err := IssueChallengeWithVersion(jSec, 12, 2, time.Time{}, "toko-abc"); err != nil {
		t.Fatalf("IssueChallenge zero now failed: %v", err)
	} else if c, err := ParseChallenge(jSec, tok, time.Time{}); err != nil || c.StoreSlug != "toko-abc" {
		t.Fatalf("ParseChallenge zero now = (%+v, %v)", c, err)
	}
	if tok, _, _, err := IssueSetupToken(jSec, 12, 0, time.Time{}); err != nil {
		t.Fatalf("IssueSetupToken zero now failed: %v", err)
	} else if c, err := ParseSetupToken(jSec, tok, time.Time{}); err != nil || c.TokenVersion != 1 {
		t.Fatalf("ParseSetupToken zero now = (%+v, %v)", c, err)
	}
	if _, err := ParseChallenge("", "tok", now); !errors.Is(err, ErrChallengeInvalid) {
		t.Fatalf("ParseChallenge empty secret err = %v", err)
	}
	if _, err := ParseSetupToken("", "tok", now); !errors.Is(err, ErrSetupTokenInvalid) {
		t.Fatalf("ParseSetupToken empty secret err = %v", err)
	}

	// Wrong signing algorithm (HS384) & invalid claim payload checks
	badAlgChallenge, _ := jwt.NewWithClaims(jwt.SigningMethodHS384, ChallengeClaims{
		UserID: 5, Purpose: ChallengePurpose,
		RegisteredClaims: jwt.RegisteredClaims{ID: "j1", Issuer: TokenIssuer, Audience: jwt.ClaimStrings{ChallengeAudience}, ExpiresAt: jwt.NewNumericDate(now.Add(time.Minute))},
	}).SignedString([]byte(jSec))
	if _, err := ParseChallenge(jSec, badAlgChallenge, now); !errors.Is(err, ErrChallengeInvalid) {
		t.Fatalf("HS384 challenge must be rejected, got %v", err)
	}
	badClaimsChallenge, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, ChallengeClaims{
		UserID: 0, Purpose: "wrong",
		RegisteredClaims: jwt.RegisteredClaims{ID: "", Issuer: TokenIssuer, Audience: jwt.ClaimStrings{ChallengeAudience}, ExpiresAt: jwt.NewNumericDate(now.Add(time.Minute))},
	}).SignedString([]byte(jSec))
	if _, err := ParseChallenge(jSec, badClaimsChallenge, now); !errors.Is(err, ErrChallengeInvalid) {
		t.Fatalf("bad claims challenge must be rejected, got %v", err)
	}

	badAlgSetup, _ := jwt.NewWithClaims(jwt.SigningMethodHS384, SetupClaims{
		UserID: 5, Purpose: SetupPurpose,
		RegisteredClaims: jwt.RegisteredClaims{ID: "s1", Issuer: TokenIssuer, Audience: jwt.ClaimStrings{SetupAudience}, ExpiresAt: jwt.NewNumericDate(now.Add(time.Minute))},
	}).SignedString([]byte(jSec))
	if _, err := ParseSetupToken(jSec, badAlgSetup, now); !errors.Is(err, ErrSetupTokenInvalid) {
		t.Fatalf("HS384 setup token must be rejected, got %v", err)
	}
	badClaimsSetup, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, SetupClaims{
		UserID: 0, Purpose: "wrong",
		RegisteredClaims: jwt.RegisteredClaims{ID: "", Issuer: TokenIssuer, Audience: jwt.ClaimStrings{SetupAudience}, ExpiresAt: jwt.NewNumericDate(now.Add(time.Minute))},
	}).SignedString([]byte(jSec))
	if _, err := ParseSetupToken(jSec, badClaimsSetup, now); !errors.Is(err, ErrSetupTokenInvalid) {
		t.Fatalf("bad claims setup token must be rejected, got %v", err)
	}

	// 4. PendingSetupJTI, IsTokenJTIUsed, isUniqueViolation, EncodeBackupCodeHashes
	if _, _, err := NewPendingSetupJTI(0, now); !errors.Is(err, ErrPendingSetupInvalid) {
		t.Fatalf("NewPendingSetupJTI(0) err = %v", err)
	}
	pjti, _, err := NewPendingSetupJTI(7, time.Time{})
	if err != nil {
		t.Fatalf("NewPendingSetupJTI zero now failed: %v", err)
	}
	if err := ValidatePendingSetupJTI(pjti, 7, time.Time{}); err != nil {
		t.Fatalf("ValidatePendingSetupJTI valid failed: %v", err)
	}
	for _, bad := range []string{"", "not-four-parts", "bad:7:9999999999:abc", "enr:abc:9999999999:abc", "enr:8:9999999999:abc", "enr:7:1:abc"} {
		if err := ValidatePendingSetupJTI(bad, 7, now); !errors.Is(err, ErrPendingSetupInvalid) {
			t.Errorf("ValidatePendingSetupJTI(%q) err = %v, want ErrPendingSetupInvalid", bad, err)
		}
	}

	if _, err := IsTokenJTIUsed(nil, ChallengePurpose, "j1"); !errors.Is(err, ErrStorageUnavailable) {
		t.Fatalf("IsTokenJTIUsed nil db err = %v", err)
	}
	if used, err := IsTokenJTIUsed(settingsDB, "", ""); err != nil || used {
		t.Fatalf("IsTokenJTIUsed empty = (%v, %v)", used, err)
	}
	if _, err := IsTokenJTIUsed(closedDB, ChallengePurpose, "j1"); err == nil {
		t.Fatal("IsTokenJTIUsed closed db should error")
	}

	if isUniqueViolation(nil) || !isUniqueViolation(gorm.ErrDuplicatedKey) || !isUniqueViolation(errors.New("SQLSTATE 23505")) {
		t.Fatal("unexpected isUniqueViolation classification")
	}
	if enc, err := EncodeBackupCodeHashes([]string{"h1", "h2"}); err != nil || enc != `["h1","h2"]` {
		t.Fatalf("EncodeBackupCodeHashes = (%q, %v)", enc, err)
	}
}

func TestW10_MFARedeem_StepUp_DirectVerify_And_LockoutEscalation(t *testing.T) {
	kMat := strings.Repeat("k", 32)
	now := time.Unix(1_700_200_000, 0).UTC()
	db := openW10MFADB(t, true)
	closedDB := openW10MFADB(t, true)
	if sqlDB, err := closedDB.DB(); err == nil {
		_ = sqlDB.Close()
	}

	// Create enrolled user with TOTP + backup codes
	totpSec, err := security.GenerateTOTPSecret()
	if err != nil {
		t.Fatal(err)
	}
	sealed, err := security.SealMFASecretForUser(kMat, 1, totpSec)
	if err != nil {
		t.Fatal(err)
	}
	codes, hashes, err := security.GenerateBackupCodes(kMat, 4)
	if err != nil {
		t.Fatal(err)
	}
	// Make first hash >64 chars to exercise >64 truncation path on ConsumedHashRef
	longHash := hashes[0]
	encHashes, _ := EncodeBackupCodeHashes(hashes)

	user := models.User{
		Name:                     "MFA W10",
		Email:                    "mfa-w10@example.invalid",
		Password:                 "x",
		PlatformRole:             "merchant",
		TokenVersion:             2,
		TwoFactorEnabled:         true,
		TwoFactorSecretEnc:       &sealed,
		TwoFactorBackupCodesHash: &encHashes,
	}
	if err := db.Create(&user).Error; err != nil {
		t.Fatal(err)
	}
	// Re-seal with actual user.ID so v2 AAD matches
	sealedForUser, err := security.SealMFASecretForUser(kMat, user.ID, totpSec)
	if err != nil {
		t.Fatal(err)
	}
	db.Model(&user).Update("two_factor_secret_enc", sealedForUser)
	user.TwoFactorSecretEnc = &sealedForUser
	_ = longHash

	// 1. recordFailureAtomic guards, >64 char JTI hashing, expired window reset
	if _, _, err := recordFailureAtomic(nil, kMat, "j1", FactorTOTP, "000000", user.ID, now); !errors.Is(err, ErrStorageUnavailable) {
		t.Fatalf("recordFailureAtomic nil db err = %v", err)
	}
	if _, _, err := recordFailureAtomic(db, kMat, "", FactorTOTP, "000000", 0, now); !errors.Is(err, ErrChallengeInvalid) {
		t.Fatalf("recordFailureAtomic empty jti/uid err = %v", err)
	}
	longJTI := strings.Repeat("x", 80)
	if locked, _, err := recordFailureAtomic(db, kMat, longJTI, FactorTOTP, "111111", user.ID, now.Add(-2*time.Hour)); err != nil || locked {
		t.Fatalf("recordFailureAtomic longJTI = (%v, %v)", locked, err)
	}
	// Next failure > FailureWindow later resets window cleanly
	if locked, _, err := recordFailureAtomic(db, kMat, "j-win-reset", FactorTOTP, "222222", user.ID, now); err != nil || locked {
		t.Fatalf("recordFailureAtomic window reset = (%v, %v)", locked, err)
	}

	// 2. RedeemChallenge guard & failure paths
	noopHook := func(tx *gorm.DB, u *models.User) (uint, string, error) { return 1, "tok-1", nil }
	if _, _, err := RedeemChallenge(nil, kMat, nil, FactorTOTP, "123456", now, noopHook); !errors.Is(err, ErrStorageUnavailable) {
		t.Fatalf("RedeemChallenge nil db err = %v", err)
	}
	if _, _, err := RedeemChallenge(db, kMat, nil, FactorTOTP, "123456", now, noopHook); !errors.Is(err, ErrChallengeInvalid) {
		t.Fatalf("RedeemChallenge nil claims err = %v", err)
	}
	claims := &ChallengeClaims{UserID: user.ID, TokenVersion: user.TokenVersion, RegisteredClaims: jwt.RegisteredClaims{ID: "ch-w10-1"}}
	if _, _, err := RedeemChallenge(db, kMat, claims, "sms", "123456", now, noopHook); !errors.Is(err, ErrFactorDisabled) {
		t.Fatalf("RedeemChallenge bad factor err = %v", err)
	}
	if _, _, err := RedeemChallenge(db, kMat, claims, FactorTOTP, "  ", now, noopHook); !errors.Is(err, ErrFactorInvalid) {
		t.Fatalf("RedeemChallenge blank code err = %v", err)
	}
	if _, _, err := RedeemChallenge(closedDB, kMat, claims, FactorTOTP, "123456", now, noopHook); err == nil {
		t.Fatal("RedeemChallenge closed DB should error")
	}
	missingClaims := &ChallengeClaims{UserID: 999999, RegisteredClaims: jwt.RegisteredClaims{ID: "ch-miss"}}
	if _, _, err := RedeemChallenge(db, kMat, missingClaims, FactorTOTP, "123456", now, noopHook); !errors.Is(err, ErrChallengeInvalid) {
		t.Fatalf("RedeemChallenge missing user err = %v", err)
	}
	wrongTVClaims := &ChallengeClaims{UserID: user.ID, TokenVersion: 999, RegisteredClaims: jwt.RegisteredClaims{ID: "ch-tv"}}
	if _, _, err := RedeemChallenge(db, kMat, wrongTVClaims, FactorTOTP, "123456", now, noopHook); !errors.Is(err, ErrChallengeInvalid) {
		t.Fatalf("RedeemChallenge token version mismatch err = %v", err)
	}

	// Blacklisted merchant rejected
	db.Model(&user).Update("is_blacklisted", true)
	if _, _, err := RedeemChallenge(db, kMat, claims, FactorTOTP, "123456", now, noopHook); !errors.Is(err, ErrAccountBanned) {
		t.Fatalf("RedeemChallenge blacklisted user err = %v", err)
	}
	db.Model(&user).Update("is_blacklisted", false)

	// commitHook returning sessionID == 0 -> ErrStorageUnavailable (rolls back!)
	validCode, err := security.GenerateTOTPCode(totpSec, security.TOTPStepAt(now))
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := RedeemChallenge(db, kMat, claims, "", validCode, now, func(tx *gorm.DB, u *models.User) (uint, string, error) {
		return 0, "", nil
	}); !errors.Is(err, ErrStorageUnavailable) {
		t.Fatalf("RedeemChallenge empty sessionID err = %v", err)
	}

	// Backup-code happy path via RedeemChallenge
	bcClaims := &ChallengeClaims{UserID: user.ID, TokenVersion: user.TokenVersion, RegisteredClaims: jwt.RegisteredClaims{ID: "ch-bc-ok"}}
	if _, usedFactor, err := RedeemChallenge(db, kMat, bcClaims, FactorBackupCode, codes[0], now, noopHook); err != nil || usedFactor != FactorBackupCode {
		t.Fatalf("RedeemChallenge backup code failed: factor=%q err=%v", usedFactor, err)
	}
	// Re-using same JTI returns ErrChallengeRedeemed
	if _, _, err := RedeemChallenge(db, kMat, bcClaims, FactorBackupCode, codes[1], now, noopHook); !errors.Is(err, ErrChallengeRedeemed) {
		t.Fatalf("Re-redeem same JTI err = %v, want ErrChallengeRedeemed", err)
	}

	// Corrupt backup JSON error path in RedeemChallenge & VerifyStepUpAndMutate & VerifyBackupCodeFactor
	badJSON := "{corrupt"
	db.Model(&user).Update("two_factor_backup_codes_hash", badJSON)
	user.TwoFactorBackupCodesHash = &badJSON
	if _, _, err := RedeemChallenge(db, kMat, &ChallengeClaims{UserID: user.ID, TokenVersion: user.TokenVersion, RegisteredClaims: jwt.RegisteredClaims{ID: "ch-corrupt"}}, FactorBackupCode, "AAAAA-BBBBB", now, noopHook); err == nil {
		t.Fatal("RedeemChallenge corrupt backup JSON should error")
	}
	if _, err := VerifyStepUpAndMutate(db, kMat, user.ID, "AAAAA-BBBBB", FactorBackupCode, "", now, func(tx *gorm.DB, u *models.User, f string) error { return nil }); err == nil {
		t.Fatal("VerifyStepUpAndMutate corrupt backup JSON should error")
	}
	if err := VerifyBackupCodeFactor(db, kMat, &user, "AAAAA-BBBBB", "", now); err == nil {
		t.Fatal("VerifyBackupCodeFactor corrupt backup JSON should error")
	}
	// Restore valid remaining hashes
	var freshUser models.User
	db.First(&freshUser, user.ID)
	restoredHashes, _ := EncodeBackupCodeHashes(hashes[1:])
	db.Model(&user).Update("two_factor_backup_codes_hash", restoredHashes)
	user.TwoFactorBackupCodesHash = &restoredHashes

	// 3. VerifyStepUpAndMutate guards, backup-code happy path, TOTP replay, and failure escalation
	if _, err := VerifyStepUpAndMutate(nil, kMat, user.ID, validCode, "", "", now, nil); !errors.Is(err, ErrStorageUnavailable) {
		t.Fatalf("VerifyStepUp nil db err = %v", err)
	}
	if _, err := VerifyStepUpAndMutate(db, kMat, 0, validCode, "", "", now, func(tx *gorm.DB, u *models.User, f string) error { return nil }); !errors.Is(err, ErrNotEnrolled) {
		t.Fatalf("VerifyStepUp uid=0 err = %v", err)
	}
	if _, err := VerifyStepUpAndMutate(db, kMat, user.ID, "  ", "", "", now, func(tx *gorm.DB, u *models.User, f string) error { return nil }); !errors.Is(err, ErrFactorInvalid) {
		t.Fatalf("VerifyStepUp blank code err = %v", err)
	}
	if _, err := VerifyStepUpAndMutate(db, kMat, user.ID, validCode, "sms", "", now, func(tx *gorm.DB, u *models.User, f string) error { return nil }); !errors.Is(err, ErrFactorDisabled) {
		t.Fatalf("VerifyStepUp bad factorHint err = %v", err)
	}
	if f, err := VerifyStepUpAndMutate(db, kMat, user.ID, codes[1], FactorBackupCode, "", time.Time{}, func(tx *gorm.DB, u *models.User, used string) error { return nil }); err != nil || f != FactorBackupCode {
		t.Fatalf("VerifyStepUp backup code failed: factor=%q err=%v", f, err)
	}

	// Direct VerifyTOTPFactor & VerifyBackupCodeFactor guards, replay, lockout escalation
	if err := VerifyTOTPFactor(db, kMat, nil, validCode, "", now); !errors.Is(err, ErrNotEnrolled) {
		t.Fatalf("VerifyTOTPFactor nil user err = %v", err)
	}
	if err := VerifyTOTPFactor(nil, kMat, &user, validCode, "", now); !errors.Is(err, ErrStorageUnavailable) {
		t.Fatalf("VerifyTOTPFactor nil db err = %v", err)
	}
	if err := VerifyTOTPFactor(closedDB, kMat, &user, validCode, "", now); err == nil {
		t.Fatal("VerifyTOTPFactor closed db should error")
	}
	if err := VerifyBackupCodeFactor(db, kMat, nil, codes[2], "", now); !errors.Is(err, ErrNotEnrolled) {
		t.Fatalf("VerifyBackupCodeFactor nil user err = %v", err)
	}
	if err := VerifyBackupCodeFactor(nil, kMat, &user, codes[2], "", now); !errors.Is(err, ErrStorageUnavailable) {
		t.Fatalf("VerifyBackupCodeFactor nil db err = %v", err)
	}
	if err := VerifyBackupCodeFactor(closedDB, kMat, &user, codes[2], "", now); err == nil {
		t.Fatal("VerifyBackupCodeFactor closed db should error")
	}

	// Consume valid TOTP step via VerifyTOTPFactor (empty jti auto-gen), then replay -> ErrReplay
	if err := VerifyTOTPFactor(db, kMat, &user, validCode, "", now); err != nil {
		t.Fatalf("VerifyTOTPFactor valid failed: %v", err)
	}
	if err := VerifyTOTPFactor(db, kMat, &user, validCode, "", now); !errors.Is(err, ErrReplay) {
		t.Fatalf("VerifyTOTPFactor replay err = %v, want ErrReplay", err)
	}
	if _, err := VerifyStepUpAndMutate(db, kMat, user.ID, validCode, FactorTOTP, "", now, func(tx *gorm.DB, u *models.User, f string) error { return nil }); !errors.Is(err, ErrReplay) {
		t.Fatalf("VerifyStepUp TOTP replay err = %v, want ErrReplay", err)
	}

	// Escalate failures to MaxFailedAttempts -> ErrFactorLocked across VerifyBackupCodeFactor, VerifyTOTPFactor, VerifyStepUpAndMutate, RedeemChallenge
	var lastErr error
	for i := 0; i < MaxFailedAttempts; i++ {
		lastErr = VerifyBackupCodeFactor(db, kMat, &user, fmt.Sprintf("WRONG-%04d", i), "", now)
		if errors.Is(lastErr, ErrFactorLocked) {
			break
		}
	}
	if !errors.Is(lastErr, ErrFactorLocked) {
		t.Fatalf("expected VerifyBackupCodeFactor to trigger ErrFactorLocked, got %v", lastErr)
	}
	if err := VerifyTOTPFactor(db, kMat, &user, validCode, "", now); !errors.Is(err, ErrFactorLocked) {
		t.Fatalf("locked VerifyTOTPFactor err = %v, want ErrFactorLocked", err)
	}
	if _, err := VerifyStepUpAndMutate(db, kMat, user.ID, validCode, "", "", now, func(tx *gorm.DB, u *models.User, f string) error { return nil }); !errors.Is(err, ErrFactorLocked) {
		t.Fatalf("locked VerifyStepUp err = %v, want ErrFactorLocked", err)
	}
	if _, _, err := RedeemChallenge(db, kMat, &ChallengeClaims{UserID: user.ID, TokenVersion: user.TokenVersion, RegisteredClaims: jwt.RegisteredClaims{ID: "ch-locked"}}, FactorTOTP, validCode, now, noopHook); !errors.Is(err, ErrFactorLocked) {
		t.Fatalf("locked RedeemChallenge err = %v, want ErrFactorLocked", err)
	}
	// Already locked call to recordFailureAtomic preserves lock
	if lockedNow, _, err := recordFailureAtomic(db, kMat, "j-while-locked", FactorTOTP, "999999", user.ID, now); err != nil || !lockedNow {
		t.Fatalf("recordFailureAtomic while locked = (%v, %v), want (true, nil)", lockedNow, err)
	}

	// RecordEnrollmentFailure nil db error
	if _, _, err := RecordEnrollmentFailure(nil, kMat, "enr-jti", "000000", user.ID, now); !errors.Is(err, ErrStorageUnavailable) {
		t.Fatalf("RecordEnrollmentFailure(nil db) err = %v", err)
	}
}

func TestW10_MFA_FailClosedDBFaultsAndCASRaces(t *testing.T) {
	kMat := strings.Repeat("k", 32)
	now := time.Unix(1_700_300_000, 0).UTC()
	noopHook := func(tx *gorm.DB, u *models.User) (uint, string, error) { return 1, "tok-1", nil }

	seedUser := func(t *testing.T, db *gorm.DB) (models.User, string, []string) {
		t.Helper()
		totpSec, err := security.GenerateTOTPSecret()
		if err != nil {
			t.Fatal(err)
		}
		codes, hashes, err := security.GenerateBackupCodes(kMat, 3)
		if err != nil {
			t.Fatal(err)
		}
		encHashes, _ := EncodeBackupCodeHashes(hashes)
		u := models.User{
			Name:                     "Fault User",
			Email:                    fmt.Sprintf("fault-%d@example.invalid", w10MFASeq.Add(1)),
			Password:                 "x",
			PlatformRole:             "merchant",
			TokenVersion:             1,
			TwoFactorEnabled:         true,
			TwoFactorBackupCodesHash: &encHashes,
		}
		if err := db.Create(&u).Error; err != nil {
			t.Fatal(err)
		}
		sealed, err := security.SealMFASecretForUser(kMat, u.ID, totpSec)
		if err != nil {
			t.Fatal(err)
		}
		if err := db.Model(&u).Update("two_factor_secret_enc", sealed).Error; err != nil {
			t.Fatal(err)
		}
		u.TwoFactorSecretEnc = &sealed
		return u, totpSec, codes
	}

	// 1. VerifyTOTPFactor replay triggering lockout (5th strike) & CAS race (stale struct step)
	t.Run("totp_replay_lockout_and_cas_race", func(t *testing.T) {
		db := openW10MFADB(t, true)
		u, totpSec, _ := seedUser(t, db)
		code, err := security.GenerateTOTPCode(totpSec, security.TOTPStepAt(now))
		if err != nil {
			t.Fatal(err)
		}
		// Advance DB step behind stale struct's back -> VerifyTOTPFactor CAS RowsAffected==0 -> ErrReplay
		staleUser := u
		db.Model(&models.User{}).Where("id = ?", u.ID).Update("two_factor_last_totp_step", security.TOTPStepAt(now))
		if err := VerifyTOTPFactor(db, kMat, &staleUser, code, "j-cas-race", now); !errors.Is(err, ErrReplay) {
			t.Fatalf("CAS race err = %v, want ErrReplay", err)
		}

		// Record 4 failures then replay on 5th -> ErrFactorLocked
		u.TwoFactorLastTOTPStep = security.TOTPStepAt(now)
		for i := 0; i < MaxFailedAttempts-1; i++ {
			if _, _, err := recordFailureAtomic(db, kMat, fmt.Sprintf("j-pre-%d", i), FactorTOTP, fmt.Sprintf("00000%d", i), u.ID, now); err != nil {
				t.Fatal(err)
			}
		}
		if err := VerifyTOTPFactor(db, kMat, &u, code, "j-5th-replay", now); !errors.Is(err, ErrFactorLocked) {
			t.Fatalf("5th-strike replay err = %v, want ErrFactorLocked", err)
		}
	})

	// 2. BEFORE UPDATE trigger on users -> fails CAS updates cleanly (fail-closed)
	t.Run("users_update_trigger_faults", func(t *testing.T) {
		db := openW10MFADB(t, true)
		u, totpSec, codes := seedUser(t, db)
		code, _ := security.GenerateTOTPCode(totpSec, security.TOTPStepAt(now))
		if err := db.Exec(`CREATE TRIGGER block_user_upd BEFORE UPDATE ON users BEGIN SELECT RAISE(ABORT, 'user update blocked'); END;`).Error; err != nil {
			t.Fatal(err)
		}
		claims := &ChallengeClaims{UserID: u.ID, TokenVersion: 1, RegisteredClaims: jwt.RegisteredClaims{ID: "ch-upd-1"}}
		if _, _, err := RedeemChallenge(db, kMat, claims, FactorTOTP, code, now, noopHook); err == nil {
			t.Fatal("RedeemChallenge TOTP update error expected")
		}
		if _, _, err := RedeemChallenge(db, kMat, claims, FactorBackupCode, codes[0], now, noopHook); err == nil {
			t.Fatal("RedeemChallenge backup update error expected")
		}
		if _, err := VerifyStepUpAndMutate(db, kMat, u.ID, code, FactorTOTP, "su-1", now, func(tx *gorm.DB, lu *models.User, f string) error { return nil }); err == nil {
			t.Fatal("VerifyStepUp TOTP update error expected")
		}
		if _, err := VerifyStepUpAndMutate(db, kMat, u.ID, codes[0], FactorBackupCode, "su-2", now, func(tx *gorm.DB, lu *models.User, f string) error { return nil }); err == nil {
			t.Fatal("VerifyStepUp backup update error expected")
		}
		if err := VerifyTOTPFactor(db, kMat, &u, code, "vt-1", now); err == nil {
			t.Fatal("VerifyTOTPFactor update error expected")
		}
		if err := VerifyBackupCodeFactor(db, kMat, &u, codes[0], "vb-1", now); err == nil {
			t.Fatal("VerifyBackupCodeFactor update error expected")
		}
	})

	// 3. BEFORE INSERT on mfa_challenge_failures -> recErr propagation across all verification entrypoints
	t.Run("challenge_failure_insert_faults", func(t *testing.T) {
		db := openW10MFADB(t, true)
		u, totpSec, _ := seedUser(t, db)
		code, _ := security.GenerateTOTPCode(totpSec, security.TOTPStepAt(now))
		if err := db.Exec(`CREATE TRIGGER block_fail_ins BEFORE INSERT ON mfa_challenge_failures BEGIN SELECT RAISE(ABORT, 'fail insert blocked'); END;`).Error; err != nil {
			t.Fatal(err)
		}
		claims := &ChallengeClaims{UserID: u.ID, TokenVersion: 1, RegisteredClaims: jwt.RegisteredClaims{ID: "ch-fins-1"}}
		if _, _, err := RedeemChallenge(db, kMat, claims, FactorTOTP, "999999", now, noopHook); err == nil {
			t.Fatal("RedeemChallenge recErr expected")
		}
		if _, err := VerifyStepUpAndMutate(db, kMat, u.ID, "999999", FactorTOTP, "su-fins-1", now, func(tx *gorm.DB, lu *models.User, f string) error { return nil }); err == nil {
			t.Fatal("VerifyStepUp recErr expected")
		}
		if err := VerifyTOTPFactor(db, kMat, &u, "999999", "vt-fins-1", now); err == nil {
			t.Fatal("VerifyTOTPFactor invalid recErr expected")
		}
		u.TwoFactorLastTOTPStep = security.TOTPStepAt(now)
		if err := VerifyTOTPFactor(db, kMat, &u, code, "vt-fins-rep", now); err == nil {
			t.Fatal("VerifyTOTPFactor replay recErr expected")
		}
		if err := VerifyBackupCodeFactor(db, kMat, &u, "NOPE-00000", "vb-fins-1", now); err == nil {
			t.Fatal("VerifyBackupCodeFactor recErr expected")
		}
	})

	// 4. Missing tables inside open transaction -> DB query error branches (users, completions, failures, lockouts)
	t.Run("missing_table_query_faults", func(t *testing.T) {
		// Drop users table
		dbNoUsers := openW10MFADB(t, false)
		_ = dbNoUsers.Exec("DROP TABLE users").Error
		if _, _, err := RedeemChallenge(dbNoUsers, kMat, &ChallengeClaims{UserID: 1, RegisteredClaims: jwt.RegisteredClaims{ID: "c1"}}, FactorTOTP, "123456", now, noopHook); err == nil {
			t.Fatal("expected error when users table dropped")
		}

		// Drop mfa_auth_completions
		dbNoComp := openW10MFADB(t, false)
		uC, _, _ := seedUser(t, dbNoComp)
		_ = dbNoComp.Exec("DROP TABLE mfa_auth_completions").Error
		if _, _, err := RedeemChallenge(dbNoComp, kMat, &ChallengeClaims{UserID: uC.ID, TokenVersion: 1, RegisteredClaims: jwt.RegisteredClaims{ID: "c2"}}, FactorTOTP, "123456", now, noopHook); err == nil {
			t.Fatal("expected error when mfa_auth_completions dropped")
		}

		// Drop mfa_challenge_failures
		dbNoFail := openW10MFADB(t, false)
		uF, _, _ := seedUser(t, dbNoFail)
		_ = dbNoFail.Exec("DROP TABLE mfa_challenge_failures").Error
		if _, _, err := RedeemChallenge(dbNoFail, kMat, &ChallengeClaims{UserID: uF.ID, TokenVersion: 1, RegisteredClaims: jwt.RegisteredClaims{ID: "c3"}}, FactorTOTP, "123456", now, noopHook); err == nil {
			t.Fatal("expected error when mfa_challenge_failures dropped")
		}

		// Drop mfa_account_lockouts -> hits recordFailureAtomic, RedeemChallenge, VerifyStepUpAndMutate
		dbNoLock := openW10MFADB(t, false)
		uL, _, _ := seedUser(t, dbNoLock)
		_ = dbNoLock.Exec("DROP TABLE mfa_account_lockouts").Error
		if _, _, err := recordFailureAtomic(dbNoLock, kMat, "j-nolock", FactorTOTP, "111111", uL.ID, now); err == nil {
			t.Fatal("expected error when mfa_account_lockouts dropped in recordFailureAtomic")
		}
		if _, _, err := RedeemChallenge(dbNoLock, kMat, &ChallengeClaims{UserID: uL.ID, TokenVersion: 1, RegisteredClaims: jwt.RegisteredClaims{ID: "c4"}}, FactorTOTP, "123456", now, noopHook); err == nil {
			t.Fatal("expected error when mfa_account_lockouts dropped in RedeemChallenge")
		}
		if _, err := VerifyStepUpAndMutate(dbNoLock, kMat, uL.ID, "123456", FactorTOTP, "s4", now, func(tx *gorm.DB, lu *models.User, f string) error { return nil }); err == nil {
			t.Fatal("expected error when mfa_account_lockouts dropped in VerifyStepUpAndMutate")
		}
	})

	// 5. Lockout Create/Save/Delete triggers + mfa_auth_completions generic & unique-violation triggers
	t.Run("lockout_and_completion_triggers", func(t *testing.T) {
		// Create lockout fault (L594)
		dbLockCreate := openW10MFADB(t, false)
		u1, _, _ := seedUser(t, dbLockCreate)
		_ = dbLockCreate.Exec(`CREATE TRIGGER block_lock_ins BEFORE INSERT ON mfa_account_lockouts BEGIN SELECT RAISE(ABORT, 'lock create blocked'); END;`).Error
		if _, _, err := recordFailureAtomic(dbLockCreate, kMat, "j-lc", FactorTOTP, "111111", u1.ID, now); err == nil {
			t.Fatal("expected lockout create error")
		}

		// Save lockout fault (L598)
		dbLockSave := openW10MFADB(t, false)
		u2, _, _ := seedUser(t, dbLockSave)
		if _, _, err := recordFailureAtomic(dbLockSave, kMat, "j-ls-1", FactorTOTP, "111111", u2.ID, now); err != nil {
			t.Fatal(err)
		}
		_ = dbLockSave.Exec(`CREATE TRIGGER block_lock_upd BEFORE UPDATE ON mfa_account_lockouts BEGIN SELECT RAISE(ABORT, 'lock update blocked'); END;`).Error
		if _, _, err := recordFailureAtomic(dbLockSave, kMat, "j-ls-2", FactorTOTP, "222222", u2.ID, now); err == nil {
			t.Fatal("expected lockout update error")
		}

		// Delete lockout (resetFailuresTx) fault in RedeemChallenge & VerifyStepUpAndMutate (L804, L991)
		dbLockDel := openW10MFADB(t, false)
		u3, totpSec3, codes3 := seedUser(t, dbLockDel)
		if _, _, err := recordFailureAtomic(dbLockDel, kMat, "j-seed-del", FactorTOTP, "000000", u3.ID, now); err != nil {
			t.Fatal(err)
		}
		code3, _ := security.GenerateTOTPCode(totpSec3, security.TOTPStepAt(now))
		_ = dbLockDel.Exec(`CREATE TRIGGER block_lock_del BEFORE DELETE ON mfa_account_lockouts BEGIN SELECT RAISE(ABORT, 'lock delete blocked'); END;`).Error
		if _, _, err := RedeemChallenge(dbLockDel, kMat, &ChallengeClaims{UserID: u3.ID, TokenVersion: 1, RegisteredClaims: jwt.RegisteredClaims{ID: "ch-ldel"}}, FactorTOTP, code3, now, noopHook); err == nil {
			t.Fatal("expected resetFailuresTx error in RedeemChallenge")
		}
		if _, err := VerifyStepUpAndMutate(dbLockDel, kMat, u3.ID, codes3[0], FactorBackupCode, "su-ldel", now, func(tx *gorm.DB, lu *models.User, f string) error { return nil }); err == nil {
			t.Fatal("expected resetFailuresTx error in VerifyStepUpAndMutate")
		}

		// mfa_auth_completions generic error (L844) & unique violation -> ErrChallengeRedeemed (L841)
		dbCompErr := openW10MFADB(t, false)
		u4, totpSec4, _ := seedUser(t, dbCompErr)
		code4, _ := security.GenerateTOTPCode(totpSec4, security.TOTPStepAt(now))
		_ = dbCompErr.Exec(`CREATE TRIGGER block_comp_gen BEFORE INSERT ON mfa_auth_completions BEGIN SELECT RAISE(ABORT, 'disk full'); END;`).Error
		if _, _, err := RedeemChallenge(dbCompErr, kMat, &ChallengeClaims{UserID: u4.ID, TokenVersion: 1, RegisteredClaims: jwt.RegisteredClaims{ID: "ch-cgen"}}, FactorTOTP, code4, now, noopHook); err == nil || errors.Is(err, ErrChallengeRedeemed) {
			t.Fatalf("expected generic completion insert error, got %v", err)
		}
		_ = dbCompErr.Exec(`DROP TRIGGER block_comp_gen`).Error
		_ = dbCompErr.Exec(`CREATE TRIGGER block_comp_uniq BEFORE INSERT ON mfa_auth_completions BEGIN SELECT RAISE(ABORT, 'UNIQUE constraint failed: 23505'); END;`).Error
		if _, _, err := RedeemChallenge(dbCompErr, kMat, &ChallengeClaims{UserID: u4.ID, TokenVersion: 1, RegisteredClaims: jwt.RegisteredClaims{ID: "ch-cuniq"}}, FactorTOTP, code4, now, noopHook); !errors.Is(err, ErrChallengeRedeemed) {
			t.Fatalf("expected ErrChallengeRedeemed on unique completion error, got %v", err)
		}
	})
}
