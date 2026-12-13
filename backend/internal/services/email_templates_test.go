package services

import (
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"strings"
	"testing"
	"time"
)

// Semua builder email menerima teks yang berasal dari pengguna (nama toko,
// catatan admin, nama agen, pesan tiket). Body email adalah HTML, jadi setiap
// nilai wajib di-escape sebelum masuk template.
const payloadXSS = `<script>alert(1)</script><img src=x onerror=alert(2)>`

func TestEmailBuilders_EscapeUserInput(t *testing.T) {
	type builder struct {
		name string
		call func() (string, string)
	}
	builders := []builder{
		{"Banned", func() (string, string) {
			return BuildBannedEmail(payloadXSS, payloadXSS, payloadXSS, "RPT-1", payloadXSS)
		}},
		{"Suspended", func() (string, string) {
			return BuildSuspendedEmail(payloadXSS, payloadXSS, payloadXSS, "RPT-2", payloadXSS)
		}},
		{"Restored", func() (string, string) {
			return BuildRestoredEmail(payloadXSS, "RPT-3", payloadXSS)
		}},
		{"Warning", func() (string, string) {
			return BuildWarningEmail(payloadXSS, payloadXSS, payloadXSS, payloadXSS, "RPT-4", payloadXSS)
		}},
		{"SupportReply", func() (string, string) {
			return BuildSupportReplyEmail(payloadXSS, payloadXSS, "TKT-1", payloadXSS, payloadXSS, payloadXSS, payloadXSS)
		}},
		{"ReporterReceived", func() (string, string) {
			return BuildReporterReceivedEmail("RPT-5", payloadXSS, payloadXSS, payloadXSS, payloadXSS, payloadXSS)
		}},
		{"ReporterOutcome", func() (string, string) {
			return BuildReporterOutcomeEmail("RPT-6", payloadXSS, payloadXSS, payloadXSS, payloadXSS, payloadXSS)
		}},
		{"ItemNeedsFix", func() (string, string) {
			return BuildItemNeedsFixEmail(payloadXSS, payloadXSS, payloadXSS, payloadXSS, payloadXSS, "RPT-7", payloadXSS)
		}},
		{"ItemLocked", func() (string, string) {
			return BuildItemLockedEmail(payloadXSS, payloadXSS, payloadXSS, payloadXSS, payloadXSS, "RPT-8", payloadXSS)
		}},
		{"ItemApproved", func() (string, string) {
			return BuildItemApprovedEmail(payloadXSS, payloadXSS, "RPT-9", payloadXSS)
		}},
		{"ItemTakedown", func() (string, string) {
			return BuildItemTakedownEmail(payloadXSS, payloadXSS, payloadXSS, payloadXSS, "RPT-10", payloadXSS)
		}},
		{"ItemBanned", func() (string, string) {
			return BuildItemBannedEmail(payloadXSS, payloadXSS, payloadXSS, payloadXSS, payloadXSS, "RPT-11", payloadXSS)
		}},
		{"ItemRetentionReminder", func() (string, string) {
			return BuildItemRetentionReminderEmail(payloadXSS, payloadXSS, "RPT-12", payloadXSS, 3)
		}},
		{"ItemRetentionSoftDeleted", func() (string, string) {
			return BuildItemRetentionSoftDeletedEmail(payloadXSS, payloadXSS, "RPT-13", payloadXSS)
		}},
		{"PasswordChanged", func() (string, string) {
			return BuildPasswordChangedSecurityEmail(payloadXSS, payloadXSS, payloadXSS, payloadXSS)
		}},
		{"NewDeviceLogin", func() (string, string) {
			return BuildNewDeviceLoginSecurityEmail(payloadXSS, payloadXSS, payloadXSS, payloadXSS)
		}},
		{"SubscriptionDowngradeScheduled", func() (string, string) {
			return BuildSubscriptionDowngradeScheduledEmail(payloadXSS, payloadXSS, payloadXSS, payloadXSS, payloadXSS)
		}},
		{"SubscriptionDowngradeCancelled", func() (string, string) {
			return BuildSubscriptionDowngradeCancelledEmail(payloadXSS, payloadXSS, payloadXSS, payloadXSS)
		}},
		{"SubscriptionRenewalReminderH3", func() (string, string) {
			return BuildSubscriptionRenewalReminderH3Email(payloadXSS, payloadXSS, payloadXSS, payloadXSS, payloadXSS)
		}},
		{"SubscriptionTransitionExecuted", func() (string, string) {
			return BuildSubscriptionTransitionExecutedEmail(payloadXSS, payloadXSS, 15, 3, payloadXSS)
		}},
		{"SubscriptionGracePeriod", func() (string, string) {
			return BuildSubscriptionGracePeriodEmail(payloadXSS, payloadXSS, payloadXSS, payloadXSS)
		}},
		{"EmailChangedSecurity", func() (string, string) {
			return BuildEmailChangedSecurityEmail(payloadXSS, payloadXSS, payloadXSS, payloadXSS, payloadXSS)
		}},
		{"RegistrationExistingNotice", func() (string, string) {
			return BuildRegistrationExistingAccountNoticeEmail(payloadXSS)
		}},
		{"OTPVerification", func() (string, string) {
			return "Subjek " + payloadXSS, BuildOTPEmail(payloadXSS, "registration", "Verifikasi", payloadXSS, "123456", payloadXSS)
		}},
		{"WelcomeStoreFree", func() (string, string) {
			return BuildWelcomeStoreEmail(payloadXSS, payloadXSS, "slug-uji", "free", payloadXSS, 15, 100*1024*1024, nil, "")
		}},
		{"WelcomeStorePending", func() (string, string) {
			ord := &models.SubscriptionOrder{OrderNumber: payloadXSS, FinalAmount: security.MoneyFromRupiah(99000), CouponCode: payloadXSS}
			return BuildWelcomeStoreEmail(payloadXSS, payloadXSS, "slug-uji", "free", "Gratis", 15, 100*1024*1024, ord, payloadXSS)
		}},
		{"SubscriptionOrderPending", func() (string, string) {
			ord := &models.SubscriptionOrder{OrderNumber: payloadXSS, PlanCode: "pro_starter", FinalAmount: security.MoneyFromRupiah(50000), PaymentStatus: "pending_verification"}
			return BuildSubscriptionOrderPendingEmail(payloadXSS, payloadXSS, "slug-uji", ord, payloadXSS)
		}},
		{"SubscriptionActivated", func() (string, string) {
			ord := &models.SubscriptionOrder{OrderNumber: payloadXSS, PlanCode: "pro_business", FinalAmount: security.MoneyFromRupiah(150000), GatewayReference: payloadXSS}
			plan := &models.SubscriptionPlan{Code: "pro_business", Name: payloadXSS, MaxItems: 500, HasCustomDomain: true, HasPrioritySupport: true}
			return BuildSubscriptionActivatedEmail(payloadXSS, payloadXSS, "slug-uji", ord, plan, nil)
		}},
		{"AdOrderActivated", func() (string, string) {
			adOrd := &models.AdOrder{OrderNumber: payloadXSS, SlotNameSnapshot: payloadXSS, FinalAmount: security.MoneyFromRupiah(75000), DurationDays: 7}
			return BuildAdOrderActivatedEmail(payloadXSS, payloadXSS, "slug-uji", payloadXSS, adOrd)
		}},
		{"SubscriptionOrderRejected", func() (string, string) {
			ord := &models.SubscriptionOrder{OrderNumber: payloadXSS, RejectionReason: payloadXSS, CouponCode: payloadXSS}
			return BuildSubscriptionOrderRejectedEmail(payloadXSS, payloadXSS, "slug-uji", ord, payloadXSS)
		}},
		{"SubscriptionOrderExpired", func() (string, string) {
			ord := &models.SubscriptionOrder{OrderNumber: payloadXSS, FinalAmount: security.MoneyFromRupiah(50000), CouponCode: payloadXSS}
			return BuildSubscriptionOrderExpiredEmail(payloadXSS, payloadXSS, "slug-uji", ord, payloadXSS)
		}},
		{"SubscriptionOrderFailed", func() (string, string) {
			ord := &models.SubscriptionOrder{OrderNumber: payloadXSS, FinalAmount: security.MoneyFromRupiah(50000), GatewayReference: payloadXSS, CouponCode: payloadXSS}
			return BuildSubscriptionOrderFailedEmail(payloadXSS, payloadXSS, "slug-uji", ord, payloadXSS)
		}},
		{"AdOrderExpiredOrFailed", func() (string, string) {
			adOrd := &models.AdOrder{OrderNumber: payloadXSS, FinalAmount: security.MoneyFromRupiah(75000)}
			return BuildAdOrderExpiredOrFailedEmail(payloadXSS, payloadXSS, "slug-uji", payloadXSS, adOrd, "failed")
		}},
		{"InvestigationNotice", func() (string, string) {
			return BuildInvestigationNoticeEmail(payloadXSS, payloadXSS, payloadXSS, payloadXSS, "RPT-14", "slug-uji")
		}},
		{"AppealReceived", func() (string, string) {
			return BuildAppealReceivedEmail(payloadXSS, payloadXSS, "TCK-14", "RPT-14", "slug-uji")
		}},
		{"AppealRejected", func() (string, string) {
			until := time.Now().UTC().Add(14 * 24 * time.Hour)
			return BuildAppealRejectedEmail(payloadXSS, payloadXSS, "TCK-15", "RPT-15", payloadXSS, "slug-uji", time.Now().UTC(), &until, 14)
		}},
		{"TicketCreated", func() (string, string) {
			return BuildTicketCreatedEmail(payloadXSS, payloadXSS, "TCK-16", payloadXSS, payloadXSS, "slug-uji")
		}},
		{"AdditionalStoreWelcome", func() (string, string) {
			return BuildAdditionalStoreWelcomeEmail(payloadXSS, payloadXSS, "slug-uji", payloadXSS, 15)
		}},
		{"SubscriptionRenewalH7", func() (string, string) {
			return BuildSubscriptionRenewalReminderEmail(payloadXSS, payloadXSS, payloadXSS, payloadXSS, "slug-uji", 7)
		}},
		{"SubscriptionRenewalH1", func() (string, string) {
			return BuildSubscriptionRenewalReminderEmail(payloadXSS, payloadXSS, payloadXSS, payloadXSS, "slug-uji", 1)
		}},
		{"PaymentRefunded", func() (string, string) {
			return BuildPaymentRefundedEmail(payloadXSS, payloadXSS, "INV-16", payloadXSS, payloadXSS, "slug-uji")
		}},
	}

	for _, b := range builders {
		t.Run(b.name, func(t *testing.T) {
			subject, body := b.call()
			if strings.TrimSpace(subject) == "" {
				t.Fatal("subject kosong")
			}
			if !strings.Contains(body, "<!DOCTYPE html>") {
				t.Error("body bukan dokumen HTML lengkap (layout tidak terpakai)")
			}
			for _, raw := range []string{"<script>", "<img src=x onerror="} {
				if strings.Contains(body, raw) {
					t.Errorf("input pengguna tidak di-escape, ditemukan %q mentah", raw)
				}
			}
			if !strings.Contains(body, "&lt;script&gt;") {
				t.Error("escape HTML tidak menghasilkan entitas &lt;script&gt;")
			}
		})
	}
}

func TestGetBaseURL(t *testing.T) {
	t.Run("default", func(t *testing.T) {
		t.Setenv("APP_URL", "")
		if got := getBaseURL(); got != "http://localhost:8000" {
			t.Errorf("getBaseURL() = %q, want default", got)
		}
	})
	t.Run("trailing_slash_dibuang", func(t *testing.T) {
		t.Setenv("APP_URL", "https://catavor.id///")
		if got := getBaseURL(); got != "https://catavor.id" {
			t.Errorf("getBaseURL() = %q, want https://catavor.id", got)
		}
	})
}

func TestWrapEmailLayout_CTA(t *testing.T) {
	t.Setenv("APP_URL", "https://catavor.id")

	t.Run("relatif_dijadikan_absolut", func(t *testing.T) {
		out := wrapEmailLayout("BADGE", "#000", "Judul", "Sub", "<p>x</p>", "Buka", "/catalogs")
		if !strings.Contains(out, `href="https://catavor.id/catalogs"`) {
			t.Error("URL relatif tidak dinormalisasi ke base URL")
		}
		if !strings.Contains(out, "BADGE") || !strings.Contains(out, "Judul") || !strings.Contains(out, "<p>x</p>") {
			t.Error("konten layout tidak lengkap")
		}
	})

	t.Run("absolut_dipertahankan", func(t *testing.T) {
		out := wrapEmailLayout("B", "#000", "J", "S", "<p>x</p>", "Buka", "https://lain.example/path")
		if !strings.Contains(out, `href="https://lain.example/path"`) {
			t.Error("URL absolut diubah padahal seharusnya dipertahankan")
		}
	})

	t.Run("tanpa_cta", func(t *testing.T) {
		out := wrapEmailLayout("B", "#000", "J", "S", "<p>x</p>", "", "")
		if strings.Contains(out, "max-width: 380px") {
			t.Error("tombol CTA muncul padahal label/URL kosong")
		}
	})

	t.Run("label_tanpa_url", func(t *testing.T) {
		out := wrapEmailLayout("B", "#000", "J", "S", "<p>x</p>", "Buka", "")
		if strings.Contains(out, "max-width: 380px") {
			t.Error("tombol CTA muncul padahal URL kosong")
		}
	})
}

func TestNL2BR(t *testing.T) {
	cases := map[string]string{
		"":              "",
		"satu":          "satu",
		"a\nb":          "a<br>b",
		"a\n\nb":        "a<br><br>b",
		"sudah<br>html": "sudah<br>html",
	}
	for in, want := range cases {
		if got := nl2br(in); got != want {
			t.Errorf("nl2br(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestEmailUnifiedTheme_ResponsiveDarkModeAndContextualCTA(t *testing.T) {
	t.Setenv("APP_URL", "https://catavor.id")

	samples := []struct {
		name      string
		html      string
		wantCTABg string
	}{
		{
			name: "DangerSecurityEmail",
			html: func() string {
				_, b := BuildPasswordChangedSecurityEmail("Budi", "budi@example.com", "Chrome", "1.2.3.4")
				return b
			}(),
			wantCTABg: "background-color: #b91c1c",
		},
		{
			name: "EmailChangedNotice",
			html: func() string {
				_, b := BuildEmailChangedSecurityEmail("Budi", "old@example.com", "new@example.com", "Firefox", "1.2.3.4")
				return b
			}(),
			wantCTABg: "background-color: #b91c1c",
		},
		{
			name:      "RegistrationExistingNotice",
			html:      func() string { _, b := BuildRegistrationExistingAccountNoticeEmail("budi@example.com"); return b }(),
			wantCTABg: "background-color: #0f172a",
		},
		{
			name: "SuccessActivated",
			html: func() string {
				ord := &models.SubscriptionOrder{OrderNumber: "INV-1", FinalAmount: security.MoneyFromRupiah(150000)}
				plan := &models.SubscriptionPlan{Code: "pro_starter", Name: "Pro Starter", MaxItems: 100}
				_, b := BuildSubscriptionActivatedEmail("Budi", "Toko Uji", "toko-uji", ord, plan, nil)
				return b
			}(),
			wantCTABg: "background-color: #047857",
		},
		{
			name: "TransitionWarningNoRGBA",
			html: func() string {
				_, b := BuildSubscriptionTransitionExecutedEmail("Toko Uji", "Gratis", 15, 4, "toko-uji")
				return b
			}(),
			wantCTABg: "background-color: #0f172a",
		},
		{
			name: "OTPUnified",
			html: BuildOTPEmail("Budi", "registration", "Verifikasi Pendaftaran Akun Catavor", "Gunakan kode berikut:", "482910", "Catavor"),
		},
	}

	for _, tc := range samples {
		t.Run(tc.name, func(t *testing.T) {
			for _, required := range []string{
				"@media only screen and (max-width: 600px)",
				"@media only screen and (max-width: 400px)",
				"@media (prefers-color-scheme: dark)",
				"[data-ogsc]",
			} {
				if !strings.Contains(tc.html, required) {
					t.Errorf("template %s missing responsive/dark-mode rule %q", tc.name, required)
				}
			}
			for _, forbidden := range []string{"#38bdf8", "rgba(245", "background: rgba", "1.05rem", "1rem"} {
				if strings.Contains(tc.html, forbidden) {
					t.Errorf("template %s still contains forbidden legacy style token %q", tc.name, forbidden)
				}
			}
			if tc.wantCTABg != "" && !strings.Contains(tc.html, tc.wantCTABg) {
				t.Errorf("template %s expected contextual CTA style %q", tc.name, tc.wantCTABg)
			}
		})
	}
}

func TestComplianceAndOTPDispatch_UseUnifiedTheme(t *testing.T) {
	t.Setenv("APP_URL", "https://catavor.example")
	db := setupEmailQueueTestDB(t)
	if err := db.AutoMigrate(&models.EmailVerificationOTP{}); err != nil {
		t.Fatalf("automigrate otp: %v", err)
	}
	prevQueue := globalEmailQueue
	globalEmailQueue = &EmailQueueService{db: db}
	t.Cleanup(func() { globalEmailQueue = prevQueue })

	drain := func() {
		for {
			select {
			case <-queueTriggerChan:
			default:
				return
			}
		}
	}

	SendSingleCatalogBannedEmail("single@example.com", "Toko Melanggar", "toko-melanggar", "RPT-10", "Spam", "Ditutup")
	drain()
	SendIdentityBannedEmail("identity@example.com", "Pelaku Berat", "ID-20", "Penipuan", "Diblokir")
	drain()

	otpSvc := &OTPService{db: db}
	code, err := otpSvc.GenerateAndSendRegistrationOTP("otpuser@example.com", "Siti")
	if err != nil || len(code) != 6 {
		t.Fatalf("GenerateAndSendRegistrationOTP failed: code=%q err=%v", code, err)
	}
	drain()

	var singleJob, identityJob, otpJob models.EmailJob
	if err := db.Where("recipient_email = ?", "single@example.com").First(&singleJob).Error; err != nil {
		t.Fatalf("load singleJob: %v", err)
	}
	if err := db.Where("recipient_email = ?", "identity@example.com").First(&identityJob).Error; err != nil {
		t.Fatalf("load identityJob: %v", err)
	}
	if err := db.Where("recipient_email = ?", "otpuser@example.com").First(&otpJob).Error; err != nil {
		t.Fatalf("load otpJob: %v", err)
	}

	if !strings.Contains(singleJob.BodyHTML, "https://catavor.example/catalogs") {
		t.Error("single catalog ban should use configured base URL for /catalogs CTA")
	}
	if strings.Contains(singleJob.BodyHTML, "https://catavor.com") || strings.Contains(singleJob.BodyHTML, "1.05rem") {
		t.Error("single catalog ban contains legacy hardcoded URL or rem unit")
	}

	if strings.Contains(identityJob.BodyHTML, "max-width: 380px") || strings.Contains(identityJob.BodyHTML, "Buka Portal Katalog") {
		t.Error("identity ban email MUST NOT display a portal CTA button to a permanently banned user")
	}

	if !strings.Contains(otpJob.BodyHTML, code) || !strings.Contains(otpJob.BodyHTML, "otp-code") || !strings.Contains(otpJob.BodyHTML, "@media (prefers-color-scheme: dark)") {
		t.Error("OTP email did not render unified responsive dark-mode layout")
	}
	if strings.Contains(otpJob.BodyHTML, "#38bdf8") || strings.Contains(otpJob.BodyHTML, "linear-gradient") {
		t.Error("OTP email still contains legacy neon gradient/dashed cyan styling")
	}
	if !strings.HasPrefix(otpJob.Subject, "[Catavor Keamanan] ") || otpJob.FromName != "Catavor Keamanan" {
		t.Errorf("expected registration OTP subject [Catavor Keamanan] and sender Catavor Keamanan, got subj=%q from=%q", otpJob.Subject, otpJob.FromName)
	}

	// Verify subject prefixes & WIB / sanction period rendering in BuildAppealRejectedEmail
	decidedAt := time.Date(2026, 12, 13, 2, 42, 0, 0, time.UTC) // 09:42 WIB
	until := time.Date(2026, 12, 27, 2, 42, 0, 0, time.UTC)
	rejSubj, rejHTML := BuildAppealRejectedEmail("Pemilik", "Toko Uji", "TCK-20261213-79D5D9", "RPT-1", "Dokumen belum cukup", "toko-uji", decidedAt, &until, 14)
	if !strings.HasPrefix(rejSubj, "[Catavor Kepatuhan] ") {
		t.Errorf("unexpected rejected appeal prefix: %q", rejSubj)
	}
	if !strings.Contains(rejHTML, "WIB") || !strings.Contains(rejHTML, "Tersisa 14 hari") || !strings.Contains(rejHTML, "24 jam") || !strings.Contains(rejHTML, "2 kali banding") {
		t.Errorf("BuildAppealRejectedEmail missing WIB decision time, remaining sanction days, or re-appeal limit guidance")
	}

	subPaidSubj, _ := BuildSubscriptionActivatedEmail("Pemilik", "Toko Uji", "toko-uji", nil, &models.SubscriptionPlan{Code: "pro_starter", Name: "Pro Starter", MaxItems: 150}, nil)
	if !strings.HasPrefix(subPaidSubj, "[Catavor Tagihan] ") {
		t.Errorf("expected billing settled prefix [Catavor Tagihan], got %q", subPaidSubj)
	}
	adPaidSubj, _ := BuildAdOrderActivatedEmail("Pemilik", "Toko Uji", "toko-uji", "Promo", nil)
	if !strings.HasPrefix(adPaidSubj, "[Catavor Tagihan] ") {
		t.Errorf("expected ad settled prefix [Catavor Tagihan], got %q", adPaidSubj)
	}
	addWelcomeSubj, _ := BuildAdditionalStoreWelcomeEmail("Pemilik", "Toko Baru", "toko-baru", "Gratis", 15)
	if !strings.HasPrefix(addWelcomeSubj, "[Catavor Selamat Datang] ") {
		t.Errorf("expected additional store welcome prefix [Catavor Selamat Datang], got %q", addWelcomeSubj)
	}

	// Verify BuildOTPEmail strips [Catavor ...] bracket tag from inner HTML <h1> while keeping subject clean
	otpHTML := BuildOTPEmail("Budi", "registration", "[Catavor Keamanan] Kode Pendaftaran Akun", "Masukkan kode ini:", "654321", "Catavor")
	if strings.Contains(otpHTML, ">[Catavor Keamanan]") {
		t.Error("BuildOTPEmail leaked [Catavor Keamanan] category prefix inside HTML body heading")
	}
	if !strings.Contains(otpHTML, "Kode Pendaftaran Akun") {
		t.Error("BuildOTPEmail missing stripped clean heading title 'Kode Pendaftaran Akun'")
	}
}
