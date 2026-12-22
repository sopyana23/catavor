package main

import (
	"bytes"
	"errors"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestApprovalCodeStdinOnly(t *testing.T) {
	var out bytes.Buffer
	for _, args := range [][]string{
		{"-reset-mfa", "-approver-totp", "654321"},
		{"-reset-mfa", "-approver-totp=654321"},
		{"-approver-totp-stdin"},
		{"-reset-mfa", "-approver-totp-stdin", "-password-stdin"},
		{"-reset-mfa", "-approver-totp-stdin", "-emergency-single-admin-override"},
	} {
		if _, err := parseCLIFlags(args, nil, &out); err == nil || strings.Contains(out.String(), "654321") {
			t.Fatal("invalid approval mode accepted or code printed")
		}
	}
	opts, err := parseCLIFlags([]string{"-reset-mfa", "-approver-totp-stdin"}, nil, &out)
	if err != nil || !opts.ApproverTOTPStdin {
		t.Fatal("valid stdin option rejected")
	}
	for _, input := range []string{"007123", "007123\r\n", "007123\n"} {
		if code, err := readApproverTOTP(strings.NewReader(input)); err != nil || code != "007123" {
			t.Fatal("valid approval code rejected")
		}
	}
	for _, input := range []string{"", "12345", "1234567", "12345a", "123456  ", "123456\r\r\n"} {
		if _, err := readApproverTOTP(strings.NewReader(input)); err == nil {
			t.Fatal("invalid approval code accepted")
		}
	}
	if _, err := readApproverTOTP(failingReader{}); err == nil {
		t.Fatal("approval read failure ignored")
	}
}

type failingReader struct{}

func (failingReader) Read([]byte) (int, error) {
	return 0, errors.New("simulated stdin read error")
}

func openMinimalCLITestDB(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{
		Logger:  logger.Default.LogMode(logger.Silent),
		NowFunc: func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		t.Fatalf("open minimal sqlite: %v", err)
	}
	// Intentionally omit user_sessions and activity_logs to test graceful HasTable guards.
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.TwoFactorRecoveryTicket{},
		&models.MFAAccountLockout{},
		&models.MFAChallengeFailure{},
	); err != nil {
		t.Fatalf("automigrate minimal sqlite: %v", err)
	}
	return db
}

func openClosedCLITestDB(t *testing.T) *gorm.DB {
	t.Helper()
	db := openCLITestDB(t)
	sqlDB, err := db.DB()
	if err != nil {
		t.Fatalf("get sql.DB: %v", err)
	}
	if err := sqlDB.Close(); err != nil {
		t.Fatalf("close sql.DB: %v", err)
	}
	return db
}

func TestCLI_PasswordFallbackConfigAndStdinReadError(t *testing.T) {
	origCfg := config.AppConfig
	t.Cleanup(func() { config.AppConfig = origCfg })
	config.AppConfig = &config.Config{AppEnv: "production"}

	var errBuf bytes.Buffer
	// STDIN I/O failure must propagate cleanly.
	if _, err := resolveCLIPassword(cliOptions{PasswordStdin: true}, failingReader{}, &errBuf); err == nil || !strings.Contains(err.Error(), "STDIN") {
		t.Fatalf("expected STDIN read error, got %v", err)
	}

	// Empty opts.AppEnv must fall back to config.AppConfig.AppEnv ("production") and block -password.
	if _, err := resolveCLIPassword(cliOptions{PasswordFlag: "FlagStrong!2026"}, nil, &errBuf); err == nil || !strings.Contains(err.Error(), "dilarang") {
		t.Fatalf("expected production fallback rejection for -password, got %v", err)
	}
}

func TestCLI_ClosedDBAndDefaultSchemaVerificationErrorPaths(t *testing.T) {
	closed := openClosedCLITestDB(t)
	var out, errBuf bytes.Buffer

	// List users fails on closed DB and propagates exit code 1 from runAdminCLI.
	if code := runAdminCLI(closed, cliOptions{List: true}, nil, &out, &errBuf); code != 1 {
		t.Fatalf("expected exit 1 for List on closed DB, got %d", code)
	}
	// Bootstrap schema fails cleanly on closed DB.
	errBuf.Reset()
	if code := runAdminCLI(closed, cliOptions{BootstrapSchema: true}, nil, &out, &errBuf); code != 1 {
		t.Fatalf("expected exit 1 for BootstrapSchema on closed DB, got %d", code)
	}
	// Provision superadmin fails cleanly on closed DB.
	errBuf.Reset()
	if code := runAdminCLI(closed, cliOptions{
		Email:       "closed@catavor.test",
		PasswordEnv: "ClosedStrong!2026",
	}, nil, &out, &errBuf); code != 1 {
		t.Fatalf("expected exit 1 for Provision on closed DB, got %d", code)
	}
	// CheckGoLive with VerifySchemaFn returning error.
	errBuf.Reset()
	if code := runAdminCLI(closed, cliOptions{
		CheckGoLive: true,
		VerifySchemaFn: func(*gorm.DB) ([]string, error) {
			return nil, errors.New("schema inspection error")
		},
	}, nil, &out, &errBuf); code != 1 || !strings.Contains(errBuf.String(), "schema inspection error") {
		t.Fatalf("expected VerifySchemaFn error exit 1, got code=%d stderr=%q", code, errBuf.String())
	}

	// CheckGoLive with VerifySchemaFn == nil invokes default database.VerifyProductionSchema.
	db := openCLITestDB(t)
	out.Reset()
	errBuf.Reset()
	code := runAdminCLI(db, cliOptions{CheckGoLive: true}, nil, &out, &errBuf)
	if code != 1 {
		t.Fatalf("expected default VerifyProductionSchema on partial SQLite schema to fail (exit 1), got %d", code)
	}
}

func TestCLI_ProvisionMinimalSchemaDefaultNameAndMissingAuxTables(t *testing.T) {
	db := openMinimalCLITestDB(t)
	var out, errBuf bytes.Buffer

	// Create new superadmin with blank Name -> defaults to "Super Administrator", works without activity_logs table.
	code := runAdminCLI(db, cliOptions{
		Email:       "default-name@catavor.test",
		Name:        "   ",
		PasswordEnv: "DefaultAdmin!2026",
	}, nil, &out, &errBuf)
	if code != 0 {
		t.Fatalf("expected provision success on minimal DB, got code=%d stderr=%s", code, errBuf.String())
	}
	var created models.User
	if err := db.Where("email = ?", "default-name@catavor.test").First(&created).Error; err != nil {
		t.Fatalf("load created user: %v", err)
	}
	if created.Name != "Super Administrator" {
		t.Fatalf("expected default name 'Super Administrator', got %q", created.Name)
	}

	// Update existing superadmin on minimal DB -> hits revokeSessionsInTx & writeCLIAuditLog HasTable=false guards.
	out.Reset()
	errBuf.Reset()
	code = runAdminCLI(db, cliOptions{
		Email:       "default-name@catavor.test",
		Name:        "Updated Root",
		PasswordEnv: "UpdatedAdmin!2026",
	}, nil, &out, &errBuf)
	if code != 0 {
		t.Fatalf("expected update success on minimal DB, got code=%d stderr=%s", code, errBuf.String())
	}
}

func TestCLI_BreakGlassDualControlPrechecksAndSingleAdminOverride(t *testing.T) {
	origCfg := config.AppConfig
	t.Cleanup(func() { config.AppConfig = origCfg })

	db := openCLITestDB(t)
	now := time.Now().UTC()
	fixtureKey := strings.Repeat("cli-hardening-mfa-key-", 2)

	rawSecret, err := security.GenerateTOTPSecret()
	if err != nil {
		t.Fatal(err)
	}

	admin1 := models.User{
		Name:              "Sole Enrolled Admin",
		Email:             "sole-admin-very-long-identifier-for-actor-truncation-test@catavor.test",
		Password:          "x",
		PlatformRole:      "superadmin",
		TwoFactorEnabled:  true,
		TwoFactorEnforced: true,
		TokenVersion:      2,
	}
	unenrolledAdmin := models.User{
		Name:              "Unenforced Admin",
		Email:             "no-mfa-admin@catavor.test",
		Password:          "x",
		PlatformRole:      "superadmin",
		TwoFactorEnabled:  false,
		TwoFactorEnforced: true,
	}
	nonSuperadmin := models.User{
		Name:             "Support Agent",
		Email:            "support-approver@catavor.test",
		Password:         "x",
		PlatformRole:     "support",
		TwoFactorEnabled: true,
	}
	plainMerchant := models.User{
		Name:             "Plain Merchant",
		Email:            "plain-merchant@catavor.test",
		Password:         "x",
		PlatformRole:     "merchant",
		TwoFactorEnabled: false,
	}
	for _, u := range []*models.User{&admin1, &unenrolledAdmin, &nonSuperadmin, &plainMerchant} {
		if err := db.Create(u).Error; err != nil {
			t.Fatalf("seed %s: %v", u.Email, err)
		}
	}
	sealed1, err := security.SealMFASecretForUser(fixtureKey, admin1.ID, rawSecret)
	if err != nil {
		t.Fatal(err)
	}
	db.Model(&admin1).Update("two_factor_secret_enc", sealed1)

	var out, errBuf bytes.Buffer

	// 1. Missing MFA_ENCRYPTION_KEY in both opts and config.AppConfig -> rejected.
	config.AppConfig = &config.Config{MFAEncryptionKey: ""}
	if code := runAdminCLI(db, cliOptions{
		ResetMFA:     true,
		Email:        admin1.Email,
		TicketID:     "INC-2026-201",
		ApprovedBy:   unenrolledAdmin.Email,
		ApproverTOTP: "123456",
	}, nil, &out, &errBuf); code != 1 || !strings.Contains(errBuf.String(), "MFA_ENCRYPTION_KEY") {
		t.Fatalf("expected MFA_ENCRYPTION_KEY error, got code=%d stderr=%q", code, errBuf.String())
	}

	// Set config.AppConfig.MFAEncryptionKey so subsequent calls exercise config fallback.
	config.AppConfig = &config.Config{MFAEncryptionKey: fixtureKey}

	// 2. Approver not found -> rejected.
	errBuf.Reset()
	if code := runAdminCLI(db, cliOptions{
		ResetMFA:     true,
		Email:        admin1.Email,
		TicketID:     "INC-2026-202",
		ApprovedBy:   "ghost-approver@catavor.test",
		ApproverTOTP: "123456",
	}, nil, &out, &errBuf); code != 1 || !strings.Contains(errBuf.String(), "tidak ditemukan") {
		t.Fatalf("expected missing approver error, got code=%d stderr=%q", code, errBuf.String())
	}

	// 3. Approver is not superadmin -> rejected.
	errBuf.Reset()
	if code := runAdminCLI(db, cliOptions{
		ResetMFA:     true,
		Email:        admin1.Email,
		TicketID:     "INC-2026-203",
		ApprovedBy:   nonSuperadmin.Email,
		ApproverTOTP: "123456",
	}, nil, &out, &errBuf); code != 1 || !strings.Contains(errBuf.String(), "bukan Superadmin") {
		t.Fatalf("expected non-superadmin approver rejection, got code=%d stderr=%q", code, errBuf.String())
	}

	// 4. Approver superadmin has not enrolled MFA -> rejected.
	errBuf.Reset()
	if code := runAdminCLI(db, cliOptions{
		ResetMFA:     true,
		Email:        admin1.Email,
		TicketID:     "INC-2026-204",
		ApprovedBy:   unenrolledAdmin.Email,
		ApproverTOTP: "123456",
	}, nil, &out, &errBuf); code != 1 || !strings.Contains(errBuf.String(), "belum mengaktifkan MFA") {
		t.Fatalf("expected unenrolled approver rejection, got code=%d stderr=%q", code, errBuf.String())
	}

	// 5. Closed DB during pre-approver lookup -> rejected cleanly.
	closed := openClosedCLITestDB(t)
	errBuf.Reset()
	if code := runAdminCLI(closed, cliOptions{
		ResetMFA:       true,
		Email:          admin1.Email,
		TicketID:       "INC-2026-205",
		ApprovedBy:     unenrolledAdmin.Email,
		ApproverTOTP:   "123456",
		MFAKeyMaterial: fixtureKey,
	}, nil, &out, &errBuf); code != 1 {
		t.Fatalf("expected closed DB rejection, got %d", code)
	}

	// 6. EmergencySingleAdminOverride with malformed ApprovedBy -> rejected.
	errBuf.Reset()
	if code := runAdminCLI(db, cliOptions{
		ResetMFA:                     true,
		Email:                        admin1.Email,
		TicketID:                     "INC-2026-206",
		ApprovedBy:                   "not-an-email",
		EmergencySingleAdminOverride: true,
	}, nil, &out, &errBuf); code != 1 || !strings.Contains(errBuf.String(), "Format -approved-by") {
		t.Fatalf("expected invalid optional approved-by rejection, got code=%d stderr=%q", code, errBuf.String())
	}

	// 7. Target without MFA enabled/enforced (normal merchant) -> rejected.
	errBuf.Reset()
	if code := runAdminCLI(db, cliOptions{
		ResetMFA:                     true,
		Email:                        plainMerchant.Email,
		TicketID:                     "INC-2026-207",
		EmergencySingleAdminOverride: true,
	}, nil, &out, &errBuf); code != 1 || !strings.Contains(errBuf.String(), "tidak memiliki faktor kedua") {
		t.Fatalf("expected non-MFA merchant rejection, got code=%d stderr=%q", code, errBuf.String())
	}

	// 8. EmergencySingleAdminOverride succeeds when < 2 enrolled superadmins exist (with empty ApprovedBy AND >100-char actorRef).
	out.Reset()
	errBuf.Reset()
	longTicket := "INC-2026-OVERRIDE-" + strings.Repeat("X", 40) // len=58, within 4..64
	if code := runAdminCLI(db, cliOptions{
		ResetMFA:                     true,
		Email:                        admin1.Email,
		TicketID:                     longTicket,
		ApprovedBy:                   "operator-with-very-long-mailbox-address-exceeding-limit@catavor.test",
		EmergencySingleAdminOverride: true,
	}, nil, &out, &errBuf); code != 0 {
		t.Fatalf("expected single-admin override success, got code=%d stderr=%s", code, errBuf.String())
	}

	var ticket models.TwoFactorRecoveryTicket
	if err := db.Where("user_id = ?", admin1.ID).Order("id desc").First(&ticket).Error; err != nil {
		t.Fatalf("load recovery ticket: %v", err)
	}
	if ticket.ExecutionMethod == nil || *ticket.ExecutionMethod != "admin_cli_single_admin_override" {
		t.Fatalf("unexpected execution method: %+v", ticket.ExecutionMethod)
	}
	if ticket.BreakGlassActor == nil || len(*ticket.BreakGlassActor) > 100 {
		t.Fatalf("expected BreakGlassActor truncated to <=100 chars, got %+v", ticket.BreakGlassActor)
	}

	// 9. Second single-admin override with EMPTY ApprovedBy exercises default actor "system-break-glass@local" and nil approverID.
	out.Reset()
	errBuf.Reset()
	db.Model(&admin1).Updates(map[string]interface{}{"two_factor_enabled": true, "two_factor_enrolled_at": &now})
	if code := runAdminCLI(db, cliOptions{
		ResetMFA:                     true,
		Email:                        admin1.Email,
		TicketID:                     "INC-2026-209",
		EmergencySingleAdminOverride: true,
	}, nil, &out, &errBuf); code != 0 {
		t.Fatalf("expected single-admin override with empty ApprovedBy to succeed, got code=%d stderr=%s", code, errBuf.String())
	}
	var audit models.ActivityLog
	if err := db.Where("action = ?", "SECURITY_BREAK_GLASS_MFA_RESET").Order("id desc").First(&audit).Error; err != nil {
		t.Fatalf("load audit log: %v", err)
	}
	if audit.ActorEmail != "system-break-glass@local" {
		t.Fatalf("expected default actor email 'system-break-glass@local', got %q", audit.ActorEmail)
	}
}
