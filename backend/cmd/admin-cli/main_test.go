package main

import (
	"bytes"
	"fmt"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func openCLITestDB(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{
		Logger:  logger.Default.LogMode(logger.Silent),
		NowFunc: func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.UserSession{},
		&models.ActivityLog{},
		&models.TwoFactorRecoveryTicket{},
		&models.MFAAccountLockout{},
		&models.MFAChallengeFailure{},
	); err != nil {
		t.Fatalf("automigrate sqlite: %v", err)
	}
	return db
}

func TestAdminProcessClosesDatabaseBeforeExit(t *testing.T) {
	for _, tc := range []struct {
		name string
		opts cliOptions
		want int
	}{
		{"list", cliOptions{List: true}, 0},
		{"quorum denied", cliOptions{
			CheckGoLive:        true,
			RequireMFAEnrolled: true,
			VerifySchemaFn:     func(*gorm.DB) ([]string, error) { return nil, nil },
		}, 1},
	} {
		t.Run(tc.name, func(t *testing.T) {
			db := openCLITestDB(t)
			pool, err := db.DB()
			if err != nil {
				t.Fatal(err)
			}
			t.Cleanup(func() { _ = pool.Close() })
			if err := pool.Ping(); err != nil {
				t.Fatal(err)
			}
			if got := runAdminProcess(db, tc.opts); got != tc.want {
				t.Fatalf("exit code = %d, want %d", got, tc.want)
			}
			if pool.Stats().OpenConnections != 0 || pool.Ping() == nil {
				t.Fatal("database pool remained open after CLI command")
			}
		})
	}
}

func TestProvisionSuperadminViaStdinAndCheckGoLive(t *testing.T) {
	db := openCLITestDB(t)
	noSchemaIssues := func(*gorm.DB) ([]string, error) { return nil, nil }

	var out, errBuf bytes.Buffer
	// NIST SP 800-63B: passphrase dengan spasi wajib dipertahankan utuh (hanya strip \r\n).
	pass1 := "Correct Horse Battery! 2026"
	code := runAdminCLI(db, cliOptions{
		Email:         "ops1@catavor.com",
		Name:          "Primary Ops Admin",
		PasswordStdin: true,
	}, strings.NewReader(pass1+"\r\n"), &out, &errBuf)
	if code != 0 {
		t.Fatalf("provision superadmin #1 failed (code=%d): %s", code, errBuf.String())
	}

	var u1 models.User
	if err := db.Where("email = ?", "ops1@catavor.com").First(&u1).Error; err != nil {
		t.Fatalf("load u1: %v", err)
	}
	if u1.PlatformRole != "superadmin" || !u1.TwoFactorEnforced || u1.TwoFactorEnabled {
		t.Fatalf("unexpected u1 state: role=%s enforced=%v enabled=%v", u1.PlatformRole, u1.TwoFactorEnforced, u1.TwoFactorEnabled)
	}
	if !u1.CheckPassword(pass1) {
		t.Fatal("passphrase with spaces was mangled instead of preserved")
	}

	// Hanya 1 Superadmin -> check-go-live WAJIB gagal (kuorum Dual-Control minimal 2).
	out.Reset()
	errBuf.Reset()
	code = runAdminCLI(db, cliOptions{
		CheckGoLive:    true,
		VerifySchemaFn: noSchemaIssues,
	}, nil, &out, &errBuf)
	if code == 0 {
		t.Fatal("expected check-go-live to fail with only 1 superadmin")
	}

	// Buat Superadmin kedua -> check-go-live pra-onboarding lulus, tetapi -require-mfa-enrolled masih gagal.
	out.Reset()
	errBuf.Reset()
	code = runAdminCLI(db, cliOptions{
		Email:         "ops2@catavor.com",
		Name:          "Secondary Ops Admin",
		PasswordStdin: true,
	}, strings.NewReader("SecondAdminStrong!2026\n"), &out, &errBuf)
	if code != 0 {
		t.Fatalf("provision superadmin #2 failed: %s", errBuf.String())
	}

	out.Reset()
	errBuf.Reset()
	code = runAdminCLI(db, cliOptions{
		CheckGoLive:    true,
		VerifySchemaFn: noSchemaIssues,
	}, nil, &out, &errBuf)
	if code != 0 {
		t.Fatalf("expected pre-enrollment check-go-live to pass with 2 superadmins, got stderr: %s", errBuf.String())
	}

	out.Reset()
	errBuf.Reset()
	code = runAdminCLI(db, cliOptions{
		CheckGoLive:        true,
		RequireMFAEnrolled: true,
		VerifySchemaFn:     noSchemaIssues,
	}, nil, &out, &errBuf)
	if code == 0 {
		t.Fatal("expected -require-mfa-enrolled to fail before TOTP enrollment")
	}

	// Simulasikan kedua Superadmin telah menyelesaikan aktivasi TOTP MFA.
	enc := "v1:encrypted-totp-secret"
	if err := db.Model(&models.User{}).Where("platform_role = ?", "superadmin").Updates(map[string]interface{}{
		"two_factor_enabled":    true,
		"two_factor_secret_enc": &enc,
	}).Error; err != nil {
		t.Fatalf("update enrolled mfa: %v", err)
	}

	out.Reset()
	errBuf.Reset()
	code = runAdminCLI(db, cliOptions{
		CheckGoLive:        true,
		RequireMFAEnrolled: true,
		VerifySchemaFn:     noSchemaIssues,
	}, nil, &out, &errBuf)
	if code != 0 {
		t.Fatalf("expected -require-mfa-enrolled to pass once 2 superadmins enrolled MFA: %s", errBuf.String())
	}
}

func TestProvisionRejectsMerchantWithStoreAndRevokesSessionsOnStaffPromotion(t *testing.T) {
	db := openCLITestDB(t)

	merchant := models.User{
		Name:         "Merchant Owner",
		Email:        "owner@toko.id",
		Password:     "x",
		PlatformRole: "merchant",
	}
	if err := db.Create(&merchant).Error; err != nil {
		t.Fatalf("create merchant: %v", err)
	}
	store := models.Store{
		UserID:         merchant.ID,
		Slug:           "toko-owner",
		StoreTitle:     "Toko Owner",
		WhatsappNumber: "08123456789",
	}
	if err := db.Create(&store).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}

	var out, errBuf bytes.Buffer
	code := runAdminCLI(db, cliOptions{
		Email:         merchant.Email,
		PasswordStdin: true,
	}, strings.NewReader("SuperStrongPass!2026\n"), &out, &errBuf)
	if code == 0 {
		t.Fatal("expected promoting merchant store owner to superadmin to be rejected")
	}

	// Akun staf support tanpa toko dapat ditingkatkan menjadi superadmin, dan sesi lamanya wajib dicabut.
	staff := models.User{
		Name:              "Support Staff",
		Email:             "support@catavor.com",
		Password:          "x",
		PlatformRole:      "support",
		TwoFactorEnforced: true,
		TokenVersion:      2,
	}
	if err := db.Create(&staff).Error; err != nil {
		t.Fatalf("create staff: %v", err)
	}
	now := time.Now().UTC()
	sess := models.UserSession{
		UserID:       staff.ID,
		TokenID:      "jti-old-staff-session",
		IPAddress:    "127.0.0.1",
		DeviceName:   "Chrome",
		DeviceType:   "desktop",
		LastActiveAt: now,
		ExpiresAt:    now.Add(12 * time.Hour),
		IsRevoked:    false,
	}
	if err := db.Create(&sess).Error; err != nil {
		t.Fatalf("create session: %v", err)
	}

	out.Reset()
	errBuf.Reset()
	code = runAdminCLI(db, cliOptions{
		Email:         staff.Email,
		PasswordStdin: true,
	}, strings.NewReader("PromotedAdmin!2026\n"), &out, &errBuf)
	if code != 0 {
		t.Fatalf("promote staff failed: %s", errBuf.String())
	}

	var updatedStaff models.User
	db.First(&updatedStaff, staff.ID)
	if updatedStaff.PlatformRole != "superadmin" || !updatedStaff.TwoFactorEnforced || updatedStaff.TokenVersion <= 2 {
		t.Fatalf("unexpected promoted staff state: %+v", updatedStaff)
	}
	var updatedSess models.UserSession
	db.First(&updatedSess, sess.ID)
	if !updatedSess.IsRevoked {
		t.Fatal("expected old staff session to be revoked on superadmin promotion")
	}
}

func TestBreakGlassMFAResetDualControlAndAuditTrail(t *testing.T) {
	db := openCLITestDB(t)
	now := time.Now().UTC()
	fixtureMaterial := strings.Repeat("unit-test-mfa-fixture-", 2)
	secret := "v1:cipher"
	backups := `["hash1","hash2"]`

	adminA := models.User{
		Name:                     "Admin Locked",
		Email:                    "admin-a@catavor.com",
		Password:                 "x",
		PlatformRole:             "superadmin",
		TwoFactorEnabled:         true,
		TwoFactorEnforced:        true,
		TwoFactorSecretEnc:       &secret,
		TwoFactorBackupCodesHash: &backups,
		TwoFactorEnrolledAt:      &now,
		TwoFactorLastTOTPStep:    999,
		TokenVersion:             4,
	}
	adminB := models.User{
		Name:               "Admin Approver",
		Email:              "admin-b@catavor.com",
		Password:           "x",
		PlatformRole:       "superadmin",
		TwoFactorEnabled:   true,
		TwoFactorEnforced:  true,
		TwoFactorSecretEnc: &secret,
		TokenVersion:       1,
	}
	if err := db.Create(&adminA).Error; err != nil {
		t.Fatalf("create adminA: %v", err)
	}
	if err := db.Create(&adminB).Error; err != nil {
		t.Fatalf("create adminB: %v", err)
	}
	// Daftarkan rahasia TOTP terenkripsi nyata milik adminB agar verifikasi kriptografis Dual-Control teruji utuh.
	rawSecretB, err := security.GenerateTOTPSecret()
	if err != nil {
		t.Fatalf("generate totp secret: %v", err)
	}
	sealedSecretB, err := security.SealMFASecretForUser(fixtureMaterial, adminB.ID, rawSecretB)
	if err != nil {
		t.Fatalf("seal totp secret: %v", err)
	}
	if err := db.Model(&models.User{}).Where("id = ?", adminB.ID).Update("two_factor_secret_enc", sealedSecretB).Error; err != nil {
		t.Fatalf("update adminB secret: %v", err)
	}
	validCodeB, err := security.GenerateTOTPCode(rawSecretB, security.TOTPStepAt(time.Now().UTC()))
	if err != nil {
		t.Fatalf("generate totp code: %v", err)
	}
	wrongCodeB := "000000"
	if validCodeB == wrongCodeB {
		wrongCodeB = "999999"
	}

	lockedUntil := now.Add(30 * time.Minute)
	db.Create(&models.MFAAccountLockout{
		UserID:          adminA.ID,
		FailedAttempts:  8,
		WindowStartedAt: now,
		LockedUntil:     &lockedUntil,
		UpdatedAt:       now,
	})
	db.Create(&models.UserSession{
		UserID:       adminA.ID,
		TokenID:      "jti-admin-a-active",
		IPAddress:    "127.0.0.1",
		DeviceName:   "Firefox",
		DeviceType:   "desktop",
		LastActiveAt: now,
		ExpiresAt:    now.Add(6 * time.Hour),
		IsRevoked:    false,
	})

	var out, errBuf bytes.Buffer
	// 1. Self-approval WAJIB ditolak.
	if code := runAdminCLI(db, cliOptions{
		ResetMFA:       true,
		Email:          adminA.Email,
		TicketID:       "INC-2026-101",
		ApprovedBy:     adminA.Email,
		ApproverTOTP:   validCodeB,
		MFAKeyMaterial: fixtureMaterial,
	}, nil, &out, &errBuf); code == 0 {
		t.Fatal("self-approval must be rejected")
	}

	// 2. Emergency single-admin override WAJIB ditolak saat >= 2 Superadmin ber-MFA aktif tersedia.
	out.Reset()
	errBuf.Reset()
	if code := runAdminCLI(db, cliOptions{
		ResetMFA:                     true,
		Email:                        adminA.Email,
		TicketID:                     "INC-2026-102",
		EmergencySingleAdminOverride: true,
	}, nil, &out, &errBuf); code == 0 {
		t.Fatal("single-admin override must be rejected when 2 enrolled superadmins exist")
	}

	// 2b. Dual-Control TANPA -approver-totp-stdin WAJIB ditolak (AUDIT-MED-04).
	out.Reset()
	errBuf.Reset()
	if code := runAdminCLI(db, cliOptions{
		ResetMFA:       true,
		Email:          adminA.Email,
		TicketID:       "INC-2026-102B",
		ApprovedBy:     adminB.Email,
		MFAKeyMaterial: fixtureMaterial,
	}, nil, &out, &errBuf); code == 0 {
		t.Fatal("dual-control without approver TOTP must be rejected")
	}

	// 2c. Dual-Control dengan kode TOTP salah WAJIB ditolak dan MFA target tetap aktif.
	out.Reset()
	errBuf.Reset()
	if code := runAdminCLI(db, cliOptions{
		ResetMFA:       true,
		Email:          adminA.Email,
		TicketID:       "INC-2026-102C",
		ApprovedBy:     adminB.Email,
		ApproverTOTP:   wrongCodeB,
		MFAKeyMaterial: fixtureMaterial,
	}, nil, &out, &errBuf); code == 0 {
		t.Fatal("dual-control with invalid approver TOTP must be rejected")
	}
	var stillEnabled models.User
	db.First(&stillEnabled, adminA.ID)
	if !stillEnabled.TwoFactorEnabled {
		t.Fatal("target MFA must stay enabled after wrong approver TOTP")
	}

	// 3. Dual-Control sah (adminB menyetujui pemulihan adminA dengan TOTP aktif) -> sukses!
	out.Reset()
	errBuf.Reset()
	if code := runAdminCLI(db, cliOptions{
		ResetMFA:          true,
		Email:             adminA.Email,
		TicketID:          "INC-2026-103",
		ApprovedBy:        adminB.Email,
		ApproverTOTPStdin: true,
		MFAKeyMaterial:    fixtureMaterial,
	}, strings.NewReader(validCodeB+"\n"), &out, &errBuf); code != 0 {
		t.Fatalf("dual-control break-glass reset failed: %s", errBuf.String())
	}

	if !strings.Contains(out.String(), "wajib mendaftarkan MFA") {
		t.Fatal("staff reset must report mandatory enrollment")
	}
	// 3b. Replay kode TOTP yang sama pada step waktu yang sama WAJIB ditolak.
	out.Reset()
	errBuf.Reset()
	if code := runAdminCLI(db, cliOptions{
		ResetMFA:       true,
		Email:          adminA.Email,
		TicketID:       "INC-2026-103-REPLAY",
		ApprovedBy:     adminB.Email,
		ApproverTOTP:   validCodeB,
		MFAKeyMaterial: fixtureMaterial,
	}, nil, &out, &errBuf); code == 0 {
		t.Fatal("replaying the same approver TOTP step must be rejected")
	}

	var refreshed models.User
	if err := db.First(&refreshed, adminA.ID).Error; err != nil {
		t.Fatalf("reload adminA: %v", err)
	}
	if refreshed.TwoFactorEnabled || !refreshed.TwoFactorEnforced {
		t.Fatalf("expected TwoFactorEnabled=false and TwoFactorEnforced=true, got enabled=%v enforced=%v",
			refreshed.TwoFactorEnabled, refreshed.TwoFactorEnforced)
	}
	if refreshed.TwoFactorSecretEnc != nil || refreshed.TwoFactorBackupCodesHash != nil || refreshed.TwoFactorLastTOTPStep != 0 {
		t.Fatalf("expected MFA secrets and step cleared, got %+v", refreshed)
	}
	if refreshed.TokenVersion <= 4 {
		t.Fatalf("expected TokenVersion incremented (>4), got %d", refreshed.TokenVersion)
	}

	var lockCount int64
	db.Model(&models.MFAAccountLockout{}).Where("user_id = ?", adminA.ID).Count(&lockCount)
	if lockCount != 0 {
		t.Fatalf("expected MFA lockout cleared, got %d", lockCount)
	}

	var activeSessions int64
	db.Model(&models.UserSession{}).Where("user_id = ? AND is_revoked = ?", adminA.ID, false).Count(&activeSessions)
	if activeSessions != 0 {
		t.Fatalf("expected all active sessions revoked, got %d", activeSessions)
	}

	var tickets []models.TwoFactorRecoveryTicket
	db.Where("user_id = ?", adminA.ID).Find(&tickets)
	if len(tickets) != 1 || tickets[0].State != "EXECUTED" || tickets[0].Approver1StaffID == nil || *tickets[0].Approver1StaffID != adminB.ID {
		t.Fatalf("unexpected recovery ticket ledger: %+v", tickets)
	}

	var logs []models.ActivityLog
	db.Where("action = ?", "SECURITY_BREAK_GLASS_MFA_RESET").Find(&logs)
	if len(logs) != 1 || !strings.Contains(logs[0].Description, "INC-2026-103") {
		t.Fatalf("expected immutable SECURITY_BREAK_GLASS_MFA_RESET audit log, got %+v", logs)
	}
}

func TestCLI_ListMigrateBootstrapPasswordValidationAndPromote_Wave14(t *testing.T) {
	db := openCLITestDB(t)
	_ = db.AutoMigrate(&models.SubscriptionPlan{})

	var out, errBuf bytes.Buffer

	// 1. executeListUsers via List flag and default noActionArgs
	staffEnrolled := models.User{
		Name:              "Staff MFA",
		Email:             "mfa-cli@catavor.test",
		Password:          "x",
		PlatformRole:      "finance",
		TwoFactorEnabled:  true,
		TwoFactorEnforced: true,
	}
	blacklistedUser := models.User{
		Name:          "Blocked Merch",
		Email:         "blk-cli@catavor.test",
		Password:      "x",
		PlatformRole:  "merchant",
		IsBlacklisted: true,
	}
	unenforcedStaff := models.User{
		Name:              "Unenforced Support",
		Email:             "unenforced-cli@catavor.test",
		Password:          "x",
		PlatformRole:      "support",
		TwoFactorEnforced: false,
	}
	for _, u := range []*models.User{&staffEnrolled, &blacklistedUser, &unenforcedStaff} {
		if err := db.Create(u).Error; err != nil {
			t.Fatalf("seed user %s: %v", u.Email, err)
		}
	}

	if code := runAdminCLI(db, cliOptions{List: true}, nil, &out, &errBuf); code != 0 {
		t.Fatalf("List failed code=%d err=%s", code, errBuf.String())
	}
	if !strings.Contains(out.String(), "Aktif (TOTP)") || !strings.Contains(out.String(), "Blacklisted") || !strings.Contains(out.String(), "Wajib-Belum") {
		t.Fatalf("unexpected list output:\n%s", out.String())
	}

	out.Reset()
	errBuf.Reset()
	if code := runAdminCLI(db, cliOptions{}, nil, &out, &errBuf); code != 0 {
		t.Fatalf("noActionArgs default list failed code=%d err=%s", code, errBuf.String())
	}

	// 2. executeCheckGoLive detects unenforced staff & schema verify error
	noSchemaIssues := func(*gorm.DB) ([]string, error) { return nil, nil }
	errBuf.Reset()
	if code := executeCheckGoLive(db, cliOptions{CheckGoLive: true, VerifySchemaFn: noSchemaIssues}, &out, &errBuf); code == 0 {
		t.Fatal("expected check-go-live failure due to unenforced staff")
	}
	if !strings.Contains(errBuf.String(), "two_factor_enforced = false") {
		t.Fatalf("expected unenforced staff warning in stderr, got: %s", errBuf.String())
	}

	// 3. resolveCLIPassword & normalizeValidEmail branches
	if _, err := normalizeValidEmail("  "); err == nil {
		t.Fatal("expected empty email error")
	}
	if _, err := normalizeValidEmail("bad-email"); err == nil {
		t.Fatal("expected invalid email error")
	}
	if got, err := normalizeValidEmail(" OPS@Catavor.ID "); err != nil || got != "ops@catavor.id" {
		t.Fatalf("normalizeValidEmail got=(%q, %v)", got, err)
	}

	if _, err := resolveCLIPassword(cliOptions{}, nil, &errBuf); err == nil {
		t.Fatal("expected error with zero password sources")
	}
	if _, err := resolveCLIPassword(cliOptions{PasswordStdin: true, PasswordEnv: "EnvPass!2026"}, strings.NewReader("x\n"), &errBuf); err == nil {
		t.Fatal("expected error with ambiguous multiple password sources")
	}
	if _, err := resolveCLIPassword(cliOptions{PasswordStdin: true}, nil, &errBuf); err == nil {
		t.Fatal("expected error with nil stdin")
	}
	if _, err := resolveCLIPassword(cliOptions{PasswordStdin: true}, strings.NewReader("\n"), &errBuf); err == nil {
		t.Fatal("expected error with empty stdin password")
	}
	if pw, err := resolveCLIPassword(cliOptions{PasswordEnv: "EnvStrong!2026"}, nil, &errBuf); err != nil || pw != "EnvStrong!2026" {
		t.Fatalf("PasswordEnv got=(%q, %v)", pw, err)
	}
	errBuf.Reset()
	if pw, err := resolveCLIPassword(cliOptions{PasswordFlag: "FlagStrong!2026", AppEnv: "local"}, nil, &errBuf); err != nil || pw != "FlagStrong!2026" || !strings.Contains(errBuf.String(), "PERINGATAN KEAMANAN") {
		t.Fatalf("PasswordFlag local got=(%q,%v) stderr=%q", pw, err, errBuf.String())
	}
	for _, prodEnv := range []string{"production", "prod", "staging"} {
		if _, err := resolveCLIPassword(cliOptions{PasswordFlag: "FlagStrong!2026", AppEnv: prodEnv}, nil, &errBuf); err == nil {
			t.Fatalf("expected PasswordFlag rejection in %s environment", prodEnv)
		}
	}

	// 4. executeProvisionSuperadmin: invalid email, weak password, merchant store block, and promote existing staff
	for _, opts := range []cliOptions{
		{Email: "bad", PasswordEnv: "StrongPass!2026"},
		{Email: "ok@catavor.test", PasswordEnv: "short"},
		{Email: "ok@catavor.test"},
	} {
		errBuf.Reset()
		if code := executeProvisionSuperadmin(db, opts, nil, &out, &errBuf); code == 0 {
			t.Fatalf("expected provision failure for opts %+v", opts)
		}
	}

	if err := db.Create(&models.Store{UserID: blacklistedUser.ID, Slug: "blk-store-cli", StoreTitle: "Blk Store"}).Error; err != nil {
		t.Fatalf("seed merchant store: %v", err)
	}
	errBuf.Reset()
	if code := runAdminCLI(db, cliOptions{Email: blacklistedUser.Email, PasswordEnv: "StrongPass!2026"}, nil, &out, &errBuf); code == 0 {
		t.Fatal("expected store-owning merchant promotion rejection")
	}

	out.Reset()
	errBuf.Reset()
	if code := runAdminCLI(db, cliOptions{Email: staffEnrolled.Email, Name: "Promoted Root", PasswordEnv: "PromotedRoot!2026"}, nil, &out, &errBuf); code != 0 {
		t.Fatalf("promote existing user failed (code=%d): %s", code, errBuf.String())
	}
	var promoted models.User
	_ = db.First(&promoted, staffEnrolled.ID).Error
	if promoted.PlatformRole != "superadmin" || !promoted.CheckPassword("PromotedRoot!2026") {
		t.Fatalf("unexpected promoted user: %+v", promoted)
	}

	// 5. executeBreakGlassMFAReset extra validation branches
	for _, opts := range []cliOptions{
		{ResetMFA: true, Email: "bad"},
		{ResetMFA: true, Email: staffEnrolled.Email, TicketID: "12"},
		{ResetMFA: true, Email: staffEnrolled.Email, TicketID: "INC-2026-999", ApprovedBy: "bad"},
		{ResetMFA: true, Email: "missing@catavor.test", TicketID: "INC-2026-999", EmergencySingleAdminOverride: true},
		{ResetMFA: true, Email: blacklistedUser.Email, TicketID: "INC-2026-999", EmergencySingleAdminOverride: true},
	} {
		errBuf.Reset()
		if code := runAdminCLI(db, opts, nil, &out, &errBuf); code == 0 {
			t.Fatalf("expected reset-mfa failure for opts %+v", opts)
		}
	}

	// 6. executeBootstrapSchema & executeMigrate execution on SQLite
	errBuf.Reset()
	out.Reset()
	if code := runAdminCLI(db, cliOptions{BootstrapSchema: true}, nil, &out, &errBuf); code != 0 {
		t.Fatalf("expected BootstrapSchema to succeed idempotently, code=%d stderr=%s", code, errBuf.String())
	}
	var seededPlans int64
	db.Model(&models.SubscriptionPlan{}).Count(&seededPlans)
	if seededPlans < 3 {
		t.Fatalf("expected >=3 subscription plans after bootstrap, got %d", seededPlans)
	}
	errBuf.Reset()
	// Ensure executeMigrate fails cleanly on Postgres-only migration SQL under SQLite rather than panicking
	_ = runAdminCLI(db, cliOptions{Migrate: true}, nil, &out, &errBuf)
}

func TestExecuteCheckGoLive_FlagsCustomRBACStaffWithoutMFAEnforcement(t *testing.T) {
	db := openCLITestDB(t)
	if err := db.AutoMigrate(&models.PlatformRole{}); err != nil {
		t.Fatalf("migrate platform_roles: %v", err)
	}
	if err := db.Create(&models.PlatformRole{Slug: "security_auditor", Name: "Security Auditor"}).Error; err != nil {
		t.Fatalf("seed custom role: %v", err)
	}
	for i := 1; i <= 2; i++ {
		sa := models.User{
			Name:              fmt.Sprintf("Root %d", i),
			Email:             fmt.Sprintf("root%d-custom@catavor.test", i),
			PlatformRole:      "superadmin",
			TwoFactorEnforced: true,
		}
		if err := db.Create(&sa).Error; err != nil {
			t.Fatal(err)
		}
	}
	customStaff := models.User{
		Name:              "Unenforced Custom Staff",
		Email:             "custom-unenforced@catavor.test",
		PlatformRole:      "security_auditor",
		TwoFactorEnforced: false,
	}
	if err := db.Create(&customStaff).Error; err != nil {
		t.Fatal(err)
	}

	var out, errBuf bytes.Buffer
	code := runAdminCLI(db, cliOptions{
		CheckGoLive: true,
		VerifySchemaFn: func(*gorm.DB) ([]string, error) {
			return nil, nil
		},
	}, nil, &out, &errBuf)
	if code == 0 {
		t.Fatalf("expected non-zero exit when custom RBAC staff has two_factor_enforced=false; stdout=%s", out.String())
	}
	if !strings.Contains(errBuf.String(), "two_factor_enforced = false") {
		t.Fatalf("expected unenforced staff warning in stderr, got: %s", errBuf.String())
	}
}
