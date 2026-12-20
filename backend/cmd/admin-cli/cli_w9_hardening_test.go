package main

import (
	"bytes"
	"errors"
	"strings"
	"testing"

	"catavor-backend/internal/models"

	"gorm.io/gorm"
)

func TestW9_CLI_FlagParsingAndRedisInitPredicate(t *testing.T) {
	var errOut bytes.Buffer
	env := func(k string) string {
		if k == "ADMIN_CLI_PASSWORD" {
			return "EnvSecret!2026"
		}
		return ""
	}

	opts, err := parseCLIFlags([]string{
		"-list",
		"-migrate",
		"-bootstrap-schema",
		"-check-go-live",
		"-require-mfa-enrolled",
		"-reset-mfa",
		"-email", "ops@catavor.com",
		"-name", "Ops Root",
		"-password-stdin",
		"-password", "FlagPass!2026",
		"-ticket", "INC-2026-900",
		"-approved-by", "approver@catavor.com",
		"-emergency-single-admin-override",
	}, env, &errOut)
	if err != nil {
		t.Fatalf("parseCLIFlags valid flags failed: %v", err)
	}
	if !opts.List || !opts.Migrate || !opts.BootstrapSchema || !opts.CheckGoLive ||
		!opts.RequireMFAEnrolled || !opts.ResetMFA || !opts.PasswordStdin ||
		!opts.EmergencySingleAdminOverride ||
		opts.Email != "ops@catavor.com" || opts.Name != "Ops Root" ||
		opts.PasswordFlag != "FlagPass!2026" || opts.PasswordEnv != "EnvSecret!2026" ||
		opts.TicketID != "INC-2026-900" || opts.ApprovedBy != "approver@catavor.com" ||
		opts.ApproverTOTPStdin {
		t.Fatalf("parsed opts mismatch: %+v", opts)
	}

	// Unknown flag returns parse error without killing process
	errOut.Reset()
	if _, err := parseCLIFlags([]string{"-does-not-exist"}, nil, &errOut); err == nil {
		t.Fatal("expected error for unknown CLI flag")
	}

	// shouldInitRedisForCLI truth table
	cases := []struct {
		name string
		opts cliOptions
		want bool
	}{
		{"reset-mfa", cliOptions{ResetMFA: true}, true},
		{"provision email", cliOptions{Email: "ops@catavor.com"}, true},
		{"list then provision", cliOptions{List: true, Email: "ops@catavor.com"}, true},
		{"list only", cliOptions{List: true}, false},
		{"check-go-live", cliOptions{CheckGoLive: true, Email: "ops@catavor.com"}, false},
		{"migrate", cliOptions{Migrate: true, Email: "ops@catavor.com"}, false},
		{"bootstrap", cliOptions{BootstrapSchema: true, Email: "ops@catavor.com"}, false},
		{"empty default list", cliOptions{}, false},
	}
	for _, tc := range cases {
		if got := shouldInitRedisForCLI(tc.opts); got != tc.want {
			t.Fatalf("shouldInitRedisForCLI(%s) = %v, want %v", tc.name, got, tc.want)
		}
	}
}

func TestW9_CLI_NilDBBootstrapMigrateSeamsAndListPlusProvision(t *testing.T) {
	var out, errBuf bytes.Buffer

	// 1. Nil DB guard
	if code := runAdminCLI(nil, cliOptions{}, nil, &out, &errBuf); code != 1 || !strings.Contains(errBuf.String(), "tidak tersedia") {
		t.Fatalf("nil DB expected exit 1, got code=%d stderr=%q", code, errBuf.String())
	}

	db := openCLITestDB(t)
	if err := db.AutoMigrate(&models.SubscriptionPlan{}); err != nil {
		t.Fatalf("automigrate SubscriptionPlan: %v", err)
	}

	// 2. executeBootstrapSchema: BootstrapSchemaFn ok + SeedPlansFn error -> exit 1
	out.Reset()
	errBuf.Reset()
	code := runAdminCLI(db, cliOptions{
		BootstrapSchema:   true,
		BootstrapSchemaFn: func(*gorm.DB) error { return nil },
		SeedPlansFn:       func(*gorm.DB) error { return errors.New("seed plans failure") },
	}, nil, &out, &errBuf)
	if code != 1 || !strings.Contains(errBuf.String(), "Seeding master paket langganan gagal") {
		t.Fatalf("expected SeedPlansFn failure exit 1, got code=%d stderr=%q", code, errBuf.String())
	}

	// 3. executeMigrate: RunMigrationsFn error -> exit 1
	errBuf.Reset()
	code = runAdminCLI(db, cliOptions{
		Migrate:         true,
		RunMigrationsFn: func(*gorm.DB) error { return errors.New("mig sql boom") },
	}, nil, &out, &errBuf)
	if code != 1 || !strings.Contains(errBuf.String(), "Migrasi SQL gagal") {
		t.Fatalf("expected RunMigrationsFn failure exit 1, got code=%d stderr=%q", code, errBuf.String())
	}

	// 4. executeMigrate: RunMigrationsFn ok + EnsureMFASchemaFn error -> exit 1
	errBuf.Reset()
	code = runAdminCLI(db, cliOptions{
		Migrate:           true,
		RunMigrationsFn:   func(*gorm.DB) error { return nil },
		EnsureMFASchemaFn: func(*gorm.DB) error { return errors.New("n60 mfa boom") },
	}, nil, &out, &errBuf)
	if code != 1 || !strings.Contains(errBuf.String(), "Penyelarasan skema N-60 MFA gagal") {
		t.Fatalf("expected EnsureMFASchemaFn failure exit 1, got code=%d stderr=%q", code, errBuf.String())
	}

	// 5. executeMigrate: happy path seeds SubscriptionPlan when planCount == 0 -> exit 0
	out.Reset()
	errBuf.Reset()
	code = runAdminCLI(db, cliOptions{
		Migrate:           true,
		RunMigrationsFn:   func(*gorm.DB) error { return nil },
		EnsureMFASchemaFn: func(*gorm.DB) error { return nil },
	}, nil, &out, &errBuf)
	if code != 0 || !strings.Contains(out.String(), "[BERHASIL]") {
		t.Fatalf("expected executeMigrate success, got code=%d stdout=%q stderr=%q", code, out.String(), errBuf.String())
	}
	var planCount int64
	db.Model(&models.SubscriptionPlan{}).Count(&planCount)
	if planCount < 3 {
		t.Fatalf("expected >=3 seeded plans after migrate, got %d", planCount)
	}

	// 6. Combined -list + -email runs list first, then provisions superadmin
	out.Reset()
	errBuf.Reset()
	code = runAdminCLI(db, cliOptions{
		List:        true,
		Email:       "combo-w9@catavor.test",
		Name:        "Combo Admin",
		PasswordEnv: "ComboStrong!2026",
	}, nil, &out, &errBuf)
	if code != 0 || !strings.Contains(out.String(), "DAFTAR PENGGUNA") || !strings.Contains(out.String(), "combo-w9@catavor.test") {
		t.Fatalf("combined list+provision failed: code=%d stdout=%q stderr=%q", code, out.String(), errBuf.String())
	}
}

func TestW9_CLI_CheckGoLiveQueryErrorsAndPromoteAndMerchantMFAReset(t *testing.T) {
	db := openCLITestDB(t)
	if err := db.AutoMigrate(&models.PlatformRole{}); err != nil {
		t.Fatal(err)
	}

	// Seed existing user with EmailVerifiedAt == nil and custom Name
	existing := models.User{
		Name:         "Existing Custom Name",
		Email:        "unverified-staff@catavor.test",
		Password:     "x",
		PlatformRole: "support",
	}
	if err := db.Create(&existing).Error; err != nil {
		t.Fatal(err)
	}
	// Promote using default Name="Super Administrator" -> preserves "Existing Custom Name" and sets EmailVerifiedAt
	var out, errBuf bytes.Buffer
	code := runAdminCLI(db, cliOptions{
		Email:       existing.Email,
		Name:        "Super Administrator",
		PasswordEnv: "PromoteW9Strong!2026",
	}, nil, &out, &errBuf)
	if code != 0 {
		t.Fatalf("promote unverified staff failed: code=%d stderr=%s", code, errBuf.String())
	}
	var refreshed models.User
	db.First(&refreshed, existing.ID)
	if refreshed.Name != "Existing Custom Name" || refreshed.EmailVerifiedAt == nil {
		t.Fatalf("expected custom name preserved & email verified set, got %+v", refreshed)
	}

	// Break-glass reset on a merchant with voluntary 2FA (TwoFactorEnabled=true, TwoFactorEnforced=false) -> enforcedAfterReset=false
	merchant2FA := models.User{
		Name:              "Merchant Voluntary 2FA",
		Email:             "merch-2fa@catavor.test",
		Password:          "x",
		PlatformRole:      "merchant",
		TwoFactorEnabled:  true,
		TwoFactorEnforced: false,
	}
	if err := db.Create(&merchant2FA).Error; err != nil {
		t.Fatal(err)
	}
	out.Reset()
	errBuf.Reset()
	code = runAdminCLI(db, cliOptions{
		ResetMFA:                     true,
		Email:                        merchant2FA.Email,
		TicketID:                     "INC-2026-W9M",
		EmergencySingleAdminOverride: true,
	}, nil, &out, &errBuf)
	if code != 0 {
		t.Fatalf("merchant voluntary 2FA reset failed: code=%d stderr=%s", code, errBuf.String())
	}
	if !strings.Contains(out.String(), "bersifat opsional") {
		t.Fatal("merchant reset must report voluntary enrollment")
	}
	var mAfter models.User
	db.First(&mAfter, merchant2FA.ID)
	if mAfter.TwoFactorEnabled || mAfter.TwoFactorEnforced {
		t.Fatalf("expected merchant TwoFactorEnabled=false and TwoFactorEnforced=false after reset, got %+v", mAfter)
	}

	// Exercise executeCheckGoLive DB query failure branches (query #1, #2, #3, #4) via GORM query callback
	noSchemaIssues := func(*gorm.DB) ([]string, error) { return nil, nil }
	for failAt := 1; failAt <= 4; failAt++ {
		qDB := openCLITestDB(t)
		_ = qDB.AutoMigrate(&models.PlatformRole{})
		queryCount := 0
		target := failAt
		cbName := "w9_fail_query"
		_ = qDB.Callback().Query().Before("gorm:query").Register(cbName, func(tx *gorm.DB) {
			queryCount++
			if queryCount == target {
				_ = tx.AddError(errors.New("simulated db query error"))
			}
		})
		out.Reset()
		errBuf.Reset()
		if c := executeCheckGoLive(qDB, cliOptions{CheckGoLive: true, VerifySchemaFn: noSchemaIssues}, &out, &errBuf); c != 1 {
			t.Fatalf("check-go-live failAt=%d expected exit 1, got %d (stderr=%q)", failAt, c, errBuf.String())
		}
	}

	// Exercise transactional failure rollbacks in executeProvisionSuperadmin & executeBreakGlassMFAReset
	t.Run("provision_create_and_update_tx_errors", func(t *testing.T) {
		// 1. Fail on new user Create
		cDB := openCLITestDB(t)
		_ = cDB.Callback().Create().Before("gorm:create").Register("w9_fail_create", func(tx *gorm.DB) {
			_ = tx.AddError(errors.New("create failed"))
		})
		out.Reset()
		errBuf.Reset()
		if c := executeProvisionSuperadmin(cDB, cliOptions{Email: "newfail@catavor.test", PasswordEnv: "FailCreate!2026"}, nil, &out, &errBuf); c != 1 {
			t.Fatalf("expected exit 1 on Create failure, got %d", c)
		}

		// 2. Fail on audit log Create (2nd create inside new user tx)
		cDB2 := openCLITestDB(t)
		n := 0
		_ = cDB2.Callback().Create().Before("gorm:create").Register("w9_fail_audit_create", func(tx *gorm.DB) {
			n++
			if n == 2 {
				_ = tx.AddError(errors.New("audit create failed"))
			}
		})
		out.Reset()
		errBuf.Reset()
		if c := executeProvisionSuperadmin(cDB2, cliOptions{Email: "auditfail@catavor.test", PasswordEnv: "FailAudit!2026"}, nil, &out, &errBuf); c != 1 {
			t.Fatalf("expected exit 1 on audit Create failure, got %d", c)
		}

		// 3. Fail on store count, tx.Save, revokeSessionsInTx, and audit log inside existing-user promotion tx
		for _, failStage := range []string{"store_count", "save", "revoke", "audit"} {
			uDB := openCLITestDB(t)
			u := models.User{Name: "Promotee", Email: "promotee@catavor.test", Password: "x", PlatformRole: "support"}
			if err := uDB.Create(&u).Error; err != nil {
				t.Fatal(err)
			}
			switch failStage {
			case "store_count":
				q := 0
				_ = uDB.Callback().Query().Before("gorm:query").Register("w9_fail_sc", func(tx *gorm.DB) {
					q++
					if q == 2 {
						_ = tx.AddError(errors.New("store count err"))
					}
				})
			case "save":
				_ = uDB.Callback().Update().Before("gorm:update").Register("w9_fail_save", func(tx *gorm.DB) {
					_ = tx.AddError(errors.New("save err"))
				})
			case "revoke":
				uCnt := 0
				_ = uDB.Callback().Update().Before("gorm:update").Register("w9_fail_rev", func(tx *gorm.DB) {
					uCnt++
					if uCnt == 2 {
						_ = tx.AddError(errors.New("revoke err"))
					}
				})
			case "audit":
				_ = uDB.Callback().Create().Before("gorm:create").Register("w9_fail_aud", func(tx *gorm.DB) {
					_ = tx.AddError(errors.New("audit err"))
				})
			}
			out.Reset()
			errBuf.Reset()
			if c := executeProvisionSuperadmin(uDB, cliOptions{Email: u.Email, PasswordEnv: "PromoteFail!2026"}, nil, &out, &errBuf); c != 1 {
				t.Fatalf("provision failStage=%s expected exit 1, got %d", failStage, c)
			}
		}
	})

	t.Run("break_glass_tx_error_rollbacks", func(t *testing.T) {
		for _, failStage := range []string{"enrolled_count", "reset_update", "del_lockout", "del_failure", "revoke_sess", "create_ticket", "create_audit"} {
			bDB := openCLITestDB(t)
			u := models.User{
				Name:              "Target Admin",
				Email:             "target-bg@catavor.test",
				Password:          "x",
				PlatformRole:      "superadmin",
				TwoFactorEnabled:  true,
				TwoFactorEnforced: true,
			}
			if err := bDB.Create(&u).Error; err != nil {
				t.Fatal(err)
			}
			switch failStage {
			case "enrolled_count":
				q := 0
				_ = bDB.Callback().Query().Before("gorm:query").Register("w9_bg_ec", func(tx *gorm.DB) {
					q++
					if q == 2 {
						_ = tx.AddError(errors.New("count err"))
					}
				})
			case "reset_update":
				_ = bDB.Callback().Update().Before("gorm:update").Register("w9_bg_ru", func(tx *gorm.DB) {
					_ = tx.AddError(errors.New("reset update err"))
				})
			case "del_lockout":
				_ = bDB.Callback().Delete().Before("gorm:delete").Register("w9_bg_dl", func(tx *gorm.DB) {
					_ = tx.AddError(errors.New("del lockout err"))
				})
			case "del_failure":
				d := 0
				_ = bDB.Callback().Delete().Before("gorm:delete").Register("w9_bg_df", func(tx *gorm.DB) {
					d++
					if d == 2 {
						_ = tx.AddError(errors.New("del failure err"))
					}
				})
			case "revoke_sess":
				up := 0
				_ = bDB.Callback().Update().Before("gorm:update").Register("w9_bg_rs", func(tx *gorm.DB) {
					up++
					if up == 2 {
						_ = tx.AddError(errors.New("revoke err"))
					}
				})
			case "create_ticket":
				_ = bDB.Callback().Create().Before("gorm:create").Register("w9_bg_ct", func(tx *gorm.DB) {
					_ = tx.AddError(errors.New("ticket create err"))
				})
			case "create_audit":
				cr := 0
				_ = bDB.Callback().Create().Before("gorm:create").Register("w9_bg_ca", func(tx *gorm.DB) {
					cr++
					if cr == 2 {
						_ = tx.AddError(errors.New("audit create err"))
					}
				})
			}
			out.Reset()
			errBuf.Reset()
			c := runAdminCLI(bDB, cliOptions{
				ResetMFA:                     true,
				Email:                        u.Email,
				TicketID:                     "INC-2026-ERR",
				EmergencySingleAdminOverride: true,
			}, nil, &out, &errBuf)
			if c != 1 {
				t.Fatalf("break-glass failStage=%s expected exit 1, got %d", failStage, c)
			}
		}
	})
}
