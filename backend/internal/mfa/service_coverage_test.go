package mfa

import (
	"errors"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"gorm.io/gorm"
)

func TestMFAMandatoryAndRequiresPolicy(t *testing.T) {
	prevCfg := config.AppConfig
	defer func() { config.AppConfig = prevCfg }()

	if IsMFAMandatory(nil) {
		t.Error("nil user must not be mandatory")
	}

	config.AppConfig = &config.Config{AppEnv: "local"}
	merchant := &models.User{PlatformRole: "merchant"}
	if IsMFAMandatory(merchant) {
		t.Error("merchant without TwoFactorEnforced must not be mandatory")
	}
	if RequiresMFA(merchant, true) {
		t.Error("merchant without TwoFactorEnabled must not require MFA")
	}
	merchant.TwoFactorEnabled = true
	if RequiresMFA(merchant, false) {
		t.Error("optional merchant with MFA feature flag off must not require MFA")
	}
	if !RequiresMFA(merchant, true) {
		t.Error("merchant with TwoFactorEnabled + feature on must require MFA")
	}

	enforced := &models.User{PlatformRole: "merchant", TwoFactorEnforced: true}
	if !IsMFAMandatory(enforced) || !RequiresMFA(enforced, false) {
		t.Error("TwoFactorEnforced account must require MFA even in local and if feature flag off")
	}

	staffLocal := &models.User{PlatformRole: "support"}
	if IsMFAMandatory(staffLocal) {
		t.Error("staff without TwoFactorEnforced in local env is exempt from mandatory gate")
	}

	config.AppConfig = &config.Config{AppEnv: "production"}
	for _, role := range []string{"support", "superadmin", "finance", "compliance", "content"} {
		st := &models.User{PlatformRole: role}
		if !IsMFAMandatory(st) || !RequiresMFA(st, false) {
			t.Errorf("staff role %q in production must be mandatory and require MFA", role)
		}
	}
}

func TestEvaluateLoginGateAllOutcomes(t *testing.T) {
	db := newTestDB(t)
	now := time.Unix(fixedUnix, 0).UTC()

	t.Run("nil_user_fail_closed", func(t *testing.T) {
		res := EvaluateLoginGate(db, nil, true, testKey, testJWT, now, "")
		if res.Action != GateFailClosed {
			t.Fatalf("Action=%v, want GateFailClosed", res.Action)
		}
	})

	t.Run("merchant_tanpa_mfa_allow_session", func(t *testing.T) {
		u := &models.User{Name: "M1", Email: "m1-gate@example.test", Password: "x", PlatformRole: "merchant"}
		if err := db.Create(u).Error; err != nil {
			t.Fatal(err)
		}
		res := EvaluateLoginGate(db, u, true, testKey, testJWT, now, "")
		if res.Action != GateAllowSession {
			t.Fatalf("Action=%v, want GateAllowSession (err=%v)", res.Action, res.Err)
		}
	})

	t.Run("staf_tanpa_key_fail_closed", func(t *testing.T) {
		u := &models.User{Name: "S1", Email: "s1-gate@example.test", Password: "x", PlatformRole: "support", TwoFactorEnforced: true}
		if err := db.Create(u).Error; err != nil {
			t.Fatal(err)
		}
		res := EvaluateLoginGate(db, u, true, "", testJWT, now, "")
		if res.Action != GateFailClosed {
			t.Fatalf("Action=%v, want GateFailClosed", res.Action)
		}
		resFlagOff := EvaluateLoginGate(db, u, false, testKey, testJWT, now, "")
		if resFlagOff.Action != GateFailClosed {
			t.Fatalf("flag off for staff must fail closed, got %v", resFlagOff.Action)
		}
	})

	t.Run("staf_belum_enroll_require_setup", func(t *testing.T) {
		u := &models.User{Name: "S2", Email: "s2-gate@example.test", Password: "x", PlatformRole: "superadmin", TwoFactorEnforced: true, TokenVersion: 1}
		if err := db.Create(u).Error; err != nil {
			t.Fatal(err)
		}
		res := EvaluateLoginGate(db, u, true, testKey, testJWT, now, "")
		if res.Action != GateRequireSetup || res.Token == "" || res.JTI == "" {
			t.Fatalf("expected GateRequireSetup with token+jti, got %+v", res)
		}
	})

	t.Run("akun_locked_reject_locked", func(t *testing.T) {
		u, _ := enrolledUser(t, db)
		lockedUntil := now.Add(5 * time.Minute)
		lock := models.MFAAccountLockout{
			UserID:          u.ID,
			FailedAttempts:  5,
			WindowStartedAt: now,
			LockedUntil:     &lockedUntil,
			UpdatedAt:       now,
		}
		if err := db.Create(&lock).Error; err != nil {
			t.Fatal(err)
		}
		res := EvaluateLoginGate(db, u, true, testKey, testJWT, now, "toko-x")
		if res.Action != GateRejectLocked || !res.LockedUntil.After(now) {
			t.Fatalf("expected GateRejectLocked, got %+v", res)
		}
	})

	t.Run("akun_enrolled_require_challenge", func(t *testing.T) {
		secret, err := security.GenerateTOTPSecret()
		if err != nil {
			t.Fatal(err)
		}
		sealed, err := security.SealMFASecret(testKey, secret)
		if err != nil {
			t.Fatal(err)
		}
		u := &models.User{
			Name:               "Enrolled",
			Email:              "enrolled-gate@example.test",
			Password:           "x",
			PlatformRole:       "merchant",
			TokenVersion:       2,
			TwoFactorEnabled:   true,
			TwoFactorSecretEnc: &sealed,
		}
		if err := db.Create(u).Error; err != nil {
			t.Fatal(err)
		}
		res := EvaluateLoginGate(db, u, true, testKey, testJWT, now, "toko-y")
		if res.Action != GateRequireChallenge || res.Token == "" || res.JTI == "" {
			t.Fatalf("expected GateRequireChallenge, got %+v", res)
		}
		claims, err := ParseChallenge(testJWT, res.Token, now)
		if err != nil || claims.UserID != u.ID || claims.StoreSlug != "toko-y" {
			t.Fatalf("ParseChallenge=%+v err=%v", claims, err)
		}
	})
}

func TestIsTokenJTIUsedAndVerifyStepUpAndMutate(t *testing.T) {
	db := newTestDB(t)
	now := time.Unix(fixedUnix, 0).UTC()
	user, secret := enrolledUser(t, db)

	codes, hashes, err := security.GenerateBackupCodes(testKey, 2)
	if err != nil {
		t.Fatal(err)
	}
	encodedHashes, err := EncodeBackupCodeHashes(hashes)
	if err != nil {
		t.Fatal(err)
	}
	if err := db.Model(user).Update("two_factor_backup_codes_hash", encodedHashes).Error; err != nil {
		t.Fatal(err)
	}

	used, err := IsTokenJTIUsed(db, ChallengePurpose, "non-existent-jti")
	if err != nil || used {
		t.Fatalf("IsTokenJTIUsed empty = (%v, %v), want (false, nil)", used, err)
	}

	// Valid TOTP step-up commits mutation and advances step watermark.
	totpCode, _ := security.GenerateTOTPCode(secret, security.TOTPStepAt(now))
	mutated := false
	factor, err := VerifyStepUpAndMutate(db, testKey, user.ID, totpCode, FactorTOTP, "stepup-1", now, func(tx *gorm.DB, locked *models.User, usedFactor string) error {
		mutated = true
		return nil
	})
	if err != nil || !mutated || factor != FactorTOTP {
		t.Fatalf("VerifyStepUpAndMutate TOTP = (%q, %v, mutated=%v)", factor, err, mutated)
	}

	// Replaying the same TOTP step must fail with ErrReplay.
	if _, err := VerifyStepUpAndMutate(db, testKey, user.ID, totpCode, FactorTOTP, "stepup-2", now, func(tx *gorm.DB, locked *models.User, usedFactor string) error {
		return nil
	}); !errors.Is(err, ErrReplay) {
		t.Fatalf("replay same step err=%v, want ErrReplay", err)
	}

	// Mutation hook failure rolls back backup code consumption cleanly.
	sentinelErr := errors.New("simulasi gagal simpan DB")
	if _, err := VerifyStepUpAndMutate(db, testKey, user.ID, codes[0], FactorBackupCode, "stepup-3", now, func(tx *gorm.DB, locked *models.User, usedFactor string) error {
		return sentinelErr
	}); !errors.Is(err, sentinelErr) {
		t.Fatalf("mutate err=%v, want sentinelErr", err)
	}

	// Backup code was rolled back, so it must still succeed on real retry and burn once.
	factorB, err := VerifyStepUpAndMutate(db, testKey, user.ID, codes[0], FactorBackupCode, "stepup-4", now, func(tx *gorm.DB, locked *models.User, usedFactor string) error {
		return nil
	})
	if err != nil || factorB != FactorBackupCode {
		t.Fatalf("backup code step-up retry = (%q, %v)", factorB, err)
	}
	if _, err := VerifyStepUpAndMutate(db, testKey, user.ID, codes[0], FactorBackupCode, "stepup-5", now, func(tx *gorm.DB, locked *models.User, usedFactor string) error {
		return nil
	}); !errors.Is(err, ErrFactorInvalid) {
		t.Fatalf("reusing burned backup code err=%v, want ErrFactorInvalid", err)
	}

	// User not enrolled must return ErrNotEnrolled.
	nonEnrolled := models.User{Name: "NoMFA", Email: "nomfa-step@example.test", Password: "x"}
	if err := db.Create(&nonEnrolled).Error; err != nil {
		t.Fatal(err)
	}
	if _, err := VerifyStepUpAndMutate(db, testKey, nonEnrolled.ID, "123456", "", "", now, func(tx *gorm.DB, locked *models.User, usedFactor string) error {
		return nil
	}); !errors.Is(err, ErrNotEnrolled) {
		t.Fatalf("non-enrolled step-up err=%v, want ErrNotEnrolled", err)
	}

	// Invalid TOTP repeatedly + RecordEnrollmentFailure path.
	for i := 0; i < 6; i++ {
		_, _, recErr := RecordEnrollmentFailure(db, testKey, "enroll-jti-1", "00000"+string(rune('1'+i)), nonEnrolled.ID, now.Add(time.Duration(i)*time.Second))
		if recErr != nil {
			t.Fatalf("RecordEnrollmentFailure %d err=%v", i, recErr)
		}
	}

	// Unwrap on factorFailureSentinel works cleanly.
	sentinel := factorFailureSentinel{cause: ErrFactorInvalid}
	if !strings.Contains(sentinel.Error(), ErrFactorInvalid.Error()) || !errors.Is(sentinel, ErrFactorInvalid) {
		t.Fatalf("factorFailureSentinel unwrap failed")
	}
}
