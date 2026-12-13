package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"gorm.io/datatypes"
)

func TestQAConsolidation_BillingAuditActorNotSystem(t *testing.T) {
	db := newTestDB(t)
	if err := db.AutoMigrate(&models.SubscriptionPlan{}, &models.SubscriptionOrder{}, &models.ActivityLog{}, &models.Notification{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	_, st := merchantFixtures(t, db)
	_ = services.SeedSubscriptionPlans(db)
	admin := models.User{
		Name:         "Budi Finance",
		Email:        "budi.finance@catavor.test",
		Password:     "hash",
		PlatformRole: "superadmin",
	}
	mustCreate(t, db, &admin)

	ord := models.SubscriptionOrder{
		OrderNumber:    "INV-SUB-QA-ACTOR-01",
		StoreID:        st.ID,
		PlanCode:       "pro_starter",
		DurationMonths: 1,
		OriginalAmount: security.MoneyFromRupiah(30000),
		FinalAmount:    security.MoneyFromRupiah(30000),
		PaymentMode:    "manual",
		PaymentMethod:  "qris_manual",
		PaymentStatus:  "pending_verification",
	}
	mustCreate(t, db, &ord)

	sh := NewSubscriptionHandler(db, testCfg())
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	injectAdmin := func(c *fiber.Ctx) error {
		c.Locals("user", &admin)
		c.Locals("user_id", admin.ID)
		return c.Next()
	}
	app.Post("/admin/subscription/orders/:id/approve", injectAdmin, sh.ApproveOrder)
	app.Post("/admin/subscription/orders/:id/reject", injectAdmin, sh.RejectOrder)

	res := call(t, app, http.MethodPost, fmt.Sprintf("/admin/subscription/orders/%d/approve", ord.ID), nil)
	if res.Status != http.StatusOK {
		t.Fatalf("approve order status=%d body=%s", res.Status, res.Raw)
	}

	var logEntry models.ActivityLog
	if err := db.Where("action = ?", "billing.subscription_approve").Order("id DESC").First(&logEntry).Error; err != nil {
		t.Fatalf("expected billing.subscription_approve activity log: %v", err)
	}
	if logEntry.ActorName != "Budi Finance" || logEntry.ActorEmail != "budi.finance@catavor.test" {
		t.Fatalf("audit actor fell back to System: name=%q email=%q", logEntry.ActorName, logEntry.ActorEmail)
	}
}

func TestQAConsolidation_StrikeComplianceAndAppealLifecycle(t *testing.T) {
	db := newTestDB(t)
	if err := db.AutoMigrate(
		&models.Report{},
		&models.SupportTicket{},
		&models.SupportMessage{},
		&models.SupportAttachment{},
		&models.Notification{},
		&models.ActivityLog{},
		&models.BlacklistedSlug{},
		&models.SubscriptionPlan{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	merchant, store := merchantFixtures(t, db)
	admin := models.User{
		Name:         "Sari Kepatuhan",
		Email:        "sari.mod@catavor.test",
		Password:     "hash",
		PlatformRole: "superadmin",
	}
	mustCreate(t, db, &admin)

	rpt := models.Report{
		ReportNumber:   "RPT-QA-STRIKE-1",
		TargetType:     "catalog",
		StoreID:        store.ID,
		StoreSlug:      store.Slug,
		StoreTitle:     store.StoreTitle,
		ReasonCategory: "spam_abuse",
		ReasonLabel:    "Spam Berlebihan",
		Status:         "pending",
		ActionTaken:    "none",
	}
	mustCreate(t, db, &rpt)

	rh := NewReportHandler(db)
	sth := NewStoreHandler(db, testCfg())
	suph := NewSupportHandler(testCfg(), nil, db)

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	injectAdmin := func(c *fiber.Ctx) error {
		c.Locals("user", &admin)
		c.Locals("user_id", admin.ID)
		return c.Next()
	}
	injectMerchant := func(c *fiber.Ctx) error {
		c.Locals("user", merchant)
		c.Locals("user_id", merchant.ID)
		c.Locals("store", store)
		return c.Next()
	}

	app.Put("/api/admin/reports/:id", injectAdmin, rh.UpdateStatus)
	app.Get("/api/stores/compliance", injectMerchant, sth.GetStoreComplianceStatus)
	app.Post("/api/stores/compliance/acknowledge-strike", injectMerchant, sth.AcknowledgeStoreStrikes)
	app.Get("/api/admin/appeals", injectAdmin, suph.AdminListAppeals)
	app.Post("/api/admin/appeals/:id/decide", injectAdmin, suph.AdminDecideAppeal)

	// 1. Issue warning -> increments strike_count to 1 and keeps internal note private
	rWarn := call(t, app, http.MethodPut, fmt.Sprintf("/api/admin/reports/%d", rpt.ID), map[string]any{
		"status":          "action_taken",
		"action_taken":    "warning_issued",
		"official_reason": "Mohon kurangi duplikasi produk.",
		"internal_notes":  "INTERNAL_FLAG_DO_NOT_SHOW",
	})
	if rWarn.Status != http.StatusOK {
		t.Fatalf("warning status=%d body=%s", rWarn.Status, rWarn.Raw)
	}

	compRes := call(t, app, http.MethodGet, "/api/stores/compliance", nil)
	if compRes.Status != http.StatusOK {
		t.Fatalf("compliance status=%d body=%s", compRes.Status, compRes.Raw)
	}
	if strings.Contains(compRes.Raw, "INTERNAL_FLAG_DO_NOT_SHOW") {
		t.Fatalf("internal_notes leaked into merchant compliance endpoint: %s", compRes.Raw)
	}
	var compBody struct {
		Data struct {
			StrikeCount             int  `json:"strike_count"`
			HasUnacknowledgedStrike bool `json:"has_unacknowledged_strike"`
		} `json:"data"`
	}
	_ = json.Unmarshal([]byte(compRes.Raw), &compBody)
	if compBody.Data.StrikeCount != 1 || !compBody.Data.HasUnacknowledgedStrike {
		t.Fatalf("expected strike_count=1 unacknowledged=true, got %+v", compBody.Data)
	}

	// Acknowledge strike
	ackRes := call(t, app, http.MethodPost, "/api/stores/compliance/acknowledge-strike", nil)
	if ackRes.Status != http.StatusOK || !strings.Contains(ackRes.Raw, `"has_unacknowledged_strike":false`) {
		t.Fatalf("ack strike failed: status=%d body=%s", ackRes.Status, ackRes.Raw)
	}

	// 2. Suspend store with 7-day duration and create an appeal ticket
	rSusp := call(t, app, http.MethodPut, fmt.Sprintf("/api/admin/reports/%d", rpt.ID), map[string]any{
		"status":                "action_taken",
		"action_taken":          "catalog_suspended",
		"suspend_duration_days": 7,
		"official_reason":       "Pelanggaran berulang setelah peringatan.",
	})
	if rSusp.Status != http.StatusOK {
		t.Fatalf("suspend status=%d body=%s", rSusp.Status, rSusp.Raw)
	}
	var reloadedStore models.Store
	db.First(&reloadedStore, store.ID)
	if !reloadedStore.IsSuspended || reloadedStore.SuspendedUntil == nil {
		t.Fatalf("expected store suspended with suspended_until set, got %+v", reloadedStore)
	}

	ticket := models.SupportTicket{
		TicketNumber:  "TCK-QA-APPEAL-1",
		UserID:        merchant.ID,
		StoreID:       &store.ID,
		Subject:       "Banding Pembekuan Katalog",
		Category:      "appeal",
		Priority:      "high",
		Status:        "waiting_agent",
		LastMessageAt: time.Now().UTC(),
	}
	mustCreate(t, db, &ticket)
	mustCreate(t, db, &models.SupportMessage{
		TicketID:   ticket.ID,
		SenderID:   merchant.ID,
		SenderType: "user",
		Message:    "Saya sudah memperbaiki semua konten katalog.",
		CreatedAt:  time.Now().UTC(),
	})

	// List dedicated appeals queue
	appList := call(t, app, http.MethodGet, "/api/admin/appeals?status=pending", nil)
	if appList.Status != http.StatusOK || !strings.Contains(appList.Raw, "TCK-QA-APPEAL-1") || !strings.Contains(appList.Raw, "Saya sudah memperbaiki semua konten katalog.") {
		t.Fatalf("appeals queue unexpected: status=%d body=%s", appList.Status, appList.Raw)
	}

	// Approve appeal -> restores store & closes ticket atomically
	appDecide := call(t, app, http.MethodPost, fmt.Sprintf("/api/admin/appeals/%d/decide", ticket.ID), map[string]any{
		"decision":        "approve",
		"official_reason": "Perbaikan terverifikasi, katalog dipulihkan.",
	})
	if appDecide.Status != http.StatusOK {
		t.Fatalf("decide appeal status=%d body=%s", appDecide.Status, appDecide.Raw)
	}

	db.First(&reloadedStore, store.ID)
	var reloadedTicket models.SupportTicket
	db.First(&reloadedTicket, ticket.ID)
	if reloadedStore.IsSuspended || reloadedStore.DormancyStatus != "active" || reloadedTicket.Status != "resolved" {
		t.Fatalf("expected store active & ticket resolved, got store.suspended=%v dormancy=%q ticket.status=%q",
			reloadedStore.IsSuspended, reloadedStore.DormancyStatus, reloadedTicket.Status)
	}
}

func TestQAConsolidation_PublicVerifiedBadgeAndTelegramFilterSummary(t *testing.T) {
	db := newTestDB(t)
	if err := db.AutoMigrate(&models.SubscriptionPlan{}, &models.TelegramOutboxLog{}, &models.BlacklistedSlug{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	_, st := merchantFixtures(t, db)
	_ = services.SeedSubscriptionPlans(db)
	db.Model(st).Updates(map[string]any{"plan": "pro_starter", "plan_status": "active"})

	sth := NewStoreHandler(db, testCfg())
	tgh := NewTelegramAdminHandler(testCfg(), db)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Get("/api/u/:slug", sth.ShowStore)
	app.Get("/api/admin/telegram/logs", tgh.ListOutboxLogs)

	pubRes := call(t, app, http.MethodGet, "/api/u/"+st.Slug, nil)
	if pubRes.Status != http.StatusOK || !strings.Contains(pubRes.Raw, `"is_verified":true`) || !strings.Contains(pubRes.Raw, `"has_verified_badge":true`) {
		t.Fatalf("expected public Pro store to expose is_verified=true, got status=%d body=%s", pubRes.Status, pubRes.Raw)
	}

	// Seed 2 Telegram logs in different categories & statuses
	mustCreate(t, db, &models.TelegramOutboxLog{EventCategory: "moderation", EventKey: "moderation.decision", Status: "sent", Title: "Keputusan Moderasi", MessageText: "Suspend toko", Severity: "warning"})
	mustCreate(t, db, &models.TelegramOutboxLog{EventCategory: "transaction", EventKey: "sub.paid", Status: "processing", Title: "Pembayaran Lunas", MessageText: "Invoice paid", Severity: "info"})

	// Filter by event_category=moderation must scope summary_by_status too!
	tgRes := call(t, app, http.MethodGet, "/api/admin/telegram/logs?event_category=moderation", nil)
	if tgRes.Status != http.StatusOK {
		t.Fatalf("telegram logs status=%d body=%s", tgRes.Status, tgRes.Raw)
	}
	var tgBody struct {
		Data            []map[string]any `json:"data"`
		SummaryByStatus map[string]int64 `json:"summary_by_status"`
	}
	_ = json.Unmarshal([]byte(tgRes.Raw), &tgBody)
	if len(tgBody.Data) != 1 || tgBody.SummaryByStatus["total"] != 1 || tgBody.SummaryByStatus["sent"] != 1 {
		t.Fatalf("expected filtered summary_by_status total=1 sent=1, got data=%d summary=%+v", len(tgBody.Data), tgBody.SummaryByStatus)
	}

	// status=queued must also return processing rows
	tgQ := call(t, app, http.MethodGet, "/api/admin/telegram/logs?status=queued", nil)
	var tgQBody struct {
		Data []map[string]any `json:"data"`
	}
	_ = json.Unmarshal([]byte(tgQ.Raw), &tgQBody)
	if len(tgQBody.Data) != 1 {
		t.Fatalf("expected status=queued to include processing row, got %d body=%s", len(tgQBody.Data), tgQ.Raw)
	}
}

func TestQAConsolidation_Retest13Des_ItemCountNotificationIsolationTelegramAndAnalytics(t *testing.T) {
	db := newTestDB(t)
	if err := db.AutoMigrate(
		&models.Product{},
		&models.Notification{},
		&models.NotificationRead{},
		&models.NotificationRecipient{},
		&models.Report{},
		&models.SupportTicket{},
		&models.SupportMessage{},
		&models.SupportAttachment{},
		&models.ActivityLog{},
		&models.BlacklistedSlug{},
		&models.SubscriptionPlan{},
		&models.StoreDailyAnalytics{},
		&models.StoreDailyAudienceMetric{},
		&models.StoreDailyTrafficSource{},
		&models.TelegramBot{},
		&models.TelegramGroup{},
		&models.TelegramTopic{},
		&models.TelegramOutboxLog{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	merchant, store1 := merchantFixtures(t, db)
	store2 := models.Store{
		UserID:         merchant.ID,
		Slug:           "qamerchant2",
		StoreTitle:     "QA Merchant Dua",
		Plan:           "free",
		DormancyStatus: "active",
	}
	mustCreate(t, db, &store2)

	// 1. Item count excludes archived (is_active = false) items (#1)
	mustCreate(t, db, &models.Product{StoreID: store1.ID, Name: "Aktif 1", Price: security.MoneyFromRupiah(10000), IsActive: true})
	pArch := models.Product{StoreID: store1.ID, Name: "Arsip 1", Price: security.MoneyFromRupiah(20000), IsActive: true}
	mustCreate(t, db, &pArch)
	db.Model(&pArch).Update("is_active", false)

	summaries, _, err := buildUserStoreSummaries(db, merchant.ID)
	if err != nil {
		t.Fatalf("buildUserStoreSummaries: %v", err)
	}
	for _, sm := range summaries {
		if sm["slug"] == store1.Slug {
			if got, ok := sm["item_count"].(int64); !ok || got != 1 {
				t.Fatalf("expected active-only item_count=1 for %s, got %#v", store1.Slug, sm["item_count"])
			}
		}
	}

	// 2. Notification cross-catalog isolation & legacy SISTEM ticket reply bucketed as support (#2)
	now := time.Now().UTC()
	mustCreate(t, db, &models.Notification{
		ID:         "notif_legacy_ticket_store1",
		Title:      "Balasan Baru dari CS Catavor: #TCK-101",
		Message:    "Halo toko satu",
		Category:   "SISTEM",
		Type:       "ticket",
		TargetType: "single_user",
		TargetID:   merchant.ID,
		ActionURL:  fmt.Sprintf("/%s/admin?tab=help", store1.Slug),
		LinkSubTab: "help",
		Status:     "published",
		CreatedAt:  now,
	})
	mustCreate(t, db, &models.Notification{
		ID:         "notif_legacy_ticket_store2",
		Title:      "Balasan Baru dari CS Catavor: #TCK-202",
		Message:    "Halo toko dua",
		Category:   "SISTEM",
		Type:       "ticket",
		TargetType: "single_user",
		TargetID:   merchant.ID,
		ActionURL:  fmt.Sprintf("/%s/admin?tab=help", store2.Slug),
		LinkSubTab: "help",
		Status:     "published",
		CreatedAt:  now,
	})

	nh := NewNotificationHandler(db, testCfg())
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	injectMerchant := func(c *fiber.Ctx) error {
		c.Locals("user", merchant)
		c.Locals("user_id", merchant.ID)
		return c.Next()
	}
	app.Get("/api/notifications", injectMerchant, nh.GetNotifications)

	reqNotif := httptest.NewRequest(http.MethodGet, "/api/notifications?category=support&slug="+store2.Slug, nil)
	reqNotif.Header.Set("X-Store-Slug", store2.Slug)
	respNotif, err := app.Test(reqNotif, -1)
	if err != nil {
		t.Fatalf("GET /api/notifications: %v", err)
	}
	var notifBody struct {
		Data         []map[string]any `json:"data"`
		SupportCount int              `json:"support_count"`
		SystemCount  int              `json:"system_count"`
	}
	if err := json.NewDecoder(respNotif.Body).Decode(&notifBody); err != nil {
		t.Fatalf("decode notifications: %v", err)
	}
	_ = respNotif.Body.Close()
	if notifBody.SupportCount < 1 {
		t.Fatalf("expected legacy SISTEM ticket reply to be bucketed in support, got support=%d system=%d", notifBody.SupportCount, notifBody.SystemCount)
	}
	for _, n := range notifBody.Data {
		if n["id"] == "notif_legacy_ticket_store1" {
			t.Fatalf("notification for %s leaked into %s feed!", store1.Slug, store2.Slug)
		}
		if n["id"] == "notif_legacy_ticket_store2" && n["store_slug"] != store2.Slug {
			t.Fatalf("expected store_slug=%q on enriched notification, got %#v", store2.Slug, n["store_slug"])
		}
	}

	// 3. Global telemetry clamps legacy unique_visitors > store_views (#8)
	admin := models.User{Name: "Admin Analitik", Email: "admin.an@catavor.test", Password: "hash", PlatformRole: "superadmin"}
	mustCreate(t, db, &admin)
	todayStr := time.Now().UTC().Format("2006-01-02")
	mustCreate(t, db, &models.StoreDailyAnalytics{
		StoreID:        store1.ID,
		Date:           todayStr,
		StoreViews:     9,
		UniqueVisitors: 36,
	})
	ah := NewAnalyticsHandler(testCfg(), db)
	injectAdmin := func(c *fiber.Ctx) error {
		c.Locals("user", &admin)
		c.Locals("user_id", admin.ID)
		return c.Next()
	}
	app.Get("/api/admin/analytics/overview", injectAdmin, ah.GetGlobalAnalyticsOverview)
	anRes := call(t, app, http.MethodGet, "/api/admin/analytics/overview?period=7d", nil)
	if anRes.Status != http.StatusOK {
		t.Fatalf("global analytics status=%d body=%s", anRes.Status, anRes.Raw)
	}
	var anBody struct {
		Data struct {
			TotalViews          int64 `json:"total_views"`
			TotalUniqueVisitors int64 `json:"total_unique_visitors"`
		} `json:"data"`
	}
	_ = json.Unmarshal([]byte(anRes.Raw), &anBody)
	if anBody.Data.TotalViews < anBody.Data.TotalUniqueVisitors || anBody.Data.TotalViews != 36 {
		t.Fatalf("expected clamped total_views >= total_unique_visitors (36), got views=%d unique=%d raw=%s",
			anBody.Data.TotalViews, anBody.Data.TotalUniqueVisitors, anRes.Raw)
	}

	// 4. Moderation & Appeal decisions write rows into telegram_outbox_logs with category=moderation (#7)
	services.ConfigureTelegramOutboxForTest(db, "test-secret-key-32-chars-minimum!!")
	t.Cleanup(func() { services.ConfigureTelegramOutboxForTest(nil, "") })

	bot := models.TelegramBot{Name: "Test Mod Bot", TokenEncrypted: "enc:dummy", TokenMasked: "123...xyz", TokenFingerprint: "fp-qa-mod-bot", IsActive: true}
	mustCreate(t, db, &bot)
	grp := models.TelegramGroup{Name: "Mod Group", ChatID: "-1001234567890", DefaultBotID: bot.ID, IsActive: true}
	mustCreate(t, db, &grp)
	topic := models.TelegramTopic{
		GroupID:         grp.ID,
		Name:            "Laporan & Moderasi",
		ThreadID:        0,
		EventCategories: datatypes.JSON(`["moderation"]`),
		MinSeverity:     "info",
		DispatchMode:    "immediate",
		IsActive:        true,
	}
	mustCreate(t, db, &topic)

	rpt := models.Report{
		ReportNumber:   "RPT-TG-MOD-01",
		TargetType:     "catalog",
		StoreID:        store1.ID,
		StoreSlug:      store1.Slug,
		StoreTitle:     store1.StoreTitle,
		ReasonCategory: "spam_abuse",
		ReasonLabel:    "Spam",
		Status:         "pending",
		ActionTaken:    "none",
	}
	mustCreate(t, db, &rpt)

	rh := NewReportHandler(db)
	suph := NewSupportHandler(testCfg(), nil, db)
	app.Put("/api/admin/reports/:id", injectAdmin, rh.UpdateStatus)
	app.Post("/api/admin/appeals/:id/decide", injectAdmin, suph.AdminDecideAppeal)

	modRes := call(t, app, http.MethodPut, fmt.Sprintf("/api/admin/reports/%d", rpt.ID), map[string]any{
		"status":          "action_taken",
		"action_taken":    "warning_issued",
		"official_reason": "Peringatan konten duplikat.",
	})
	if modRes.Status != http.StatusOK {
		t.Fatalf("moderation update status=%d body=%s", modRes.Status, modRes.Raw)
	}

	var modOutboxCount int64
	db.Model(&models.TelegramOutboxLog{}).
		Where("event_category = ? AND event_key LIKE ?", "moderation", "moderation.decision.%").
		Count(&modOutboxCount)
	if modOutboxCount < 1 {
		t.Fatalf("expected moderation decision row in telegram_outbox_logs, got count=%d", modOutboxCount)
	}

	// 5. Legacy superadmin 'System' audit log is enriched at read time without breaking hash chain integrity (#5)
	services.RecordActivity(services.RecordActivityParams{
		DB:          db,
		UserID:      &admin.ID,
		ActorRole:   "superadmin",
		ActorName:   "System",
		ActorEmail:  "system@catavor.com",
		Action:      "billing.subscription_approve",
		Category:    "billing",
		EntityType:  "subscription_order",
		EntityTitle: "ORD-LEGACY-01",
		Description: "Legacy approval row with System actor name",
	})
	alh := NewActivityLogHandler(db)
	app.Get("/api/admin/audit-logs", injectAdmin, alh.GetSuperadminAuditLogs)
	alRes := call(t, app, http.MethodGet, "/api/admin/audit-logs?q=ORD-LEGACY-01", nil)
	if alRes.Status != http.StatusOK {
		t.Fatalf("admin audit logs status=%d body=%s", alRes.Status, alRes.Raw)
	}
	var alBody struct {
		Data []struct {
			ActorName  string `json:"actor_name"`
			ActorEmail string `json:"actor_email"`
			Action     string `json:"action"`
		} `json:"data"`
	}
	_ = json.Unmarshal([]byte(alRes.Raw), &alBody)
	if len(alBody.Data) != 1 || alBody.Data[0].ActorName != admin.Name || alBody.Data[0].ActorEmail != admin.Email {
		t.Fatalf("expected read-time enriched actor %q <%s>, got %+v raw=%s", admin.Name, admin.Email, alBody.Data, alRes.Raw)
	}
	chainReport, err := services.VerifyActivityLogChain(db, 100)
	if err != nil || !chainReport.Intact {
		t.Fatalf("expected intact audit hash chain after read-time enrichment, err=%v report=%+v", err, chainReport)
	}
}

func TestQAConsolidation_Retest13DesSiang_WebsiteUrlAuditSearchTelemetryAndTelegram(t *testing.T) {
	db := newTestDB(t)
	if err := db.AutoMigrate(
		&models.Product{},
		&models.Report{},
		&models.ActivityLog{},
		&models.BlacklistedSlug{},
		&models.Notification{},
		&models.NotificationRead{},
		&models.NotificationRecipient{},
		&models.StoreDailyAnalytics{},
		&models.StoreDailyAudienceMetric{},
		&models.StoreDailyTrafficSource{},
		&models.TelegramBot{},
		&models.TelegramGroup{},
		&models.TelegramTopic{},
		&models.TelegramOutboxLog{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	merchant, store := merchantFixtures(t, db)
	admin := models.User{Name: "Super Admin 1", Email: "sa1@catavor.test", Password: "hash", PlatformRole: "superadmin"}
	mustCreate(t, db, &admin)

	app := fiber.New()
	injectMerchant := func(c *fiber.Ctx) error {
		c.Locals("user", merchant)
		c.Locals("user_id", merchant.ID)
		c.Locals("store", store)
		c.Locals("store_id", store.ID)
		return c.Next()
	}
	injectAdmin := func(c *fiber.Ctx) error {
		c.Locals("user", &admin)
		c.Locals("user_id", admin.ID)
		return c.Next()
	}

	// 1. Invalid official_website rejected with 400 + specific Indonesian message (#1)
	sh := NewStoreHandler(db, testCfg())
	app.Put("/api/store/settings", injectMerchant, sh.UpdateStore)
	badSiteRes := call(t, app, http.MethodPut, "/api/store/settings", map[string]any{
		"official_website": "website-tanpa-skema",
	})
	if badSiteRes.Status != http.StatusBadRequest || !strings.Contains(badSiteRes.Raw, "http:// atau https://") {
		t.Fatalf("expected 400 with specific Indonesian URL error, got status=%d body=%s", badSiteRes.Status, badSiteRes.Raw)
	}
	goodSiteRes := call(t, app, http.MethodPut, "/api/store/settings", map[string]any{
		"official_website": "https://tokokami.com",
	})
	if goodSiteRes.Status != http.StatusOK {
		t.Fatalf("expected 200 for valid official_website, got status=%d body=%s", goodSiteRes.Status, goodSiteRes.Raw)
	}

	// 2. Audit trail Indonesian semantic search for "pembayaran" matches billing rows (#5b)
	services.RecordActivity(services.RecordActivityParams{
		DB:          db,
		StoreID:     &store.ID,
		UserID:      &admin.ID,
		ActorRole:   "superadmin",
		ActorName:   admin.Name,
		ActorEmail:  admin.Email,
		Action:      "billing.subscription_approve",
		Category:    "billing",
		EntityType:  "subscription_order",
		EntityTitle: "ORD-SEMANTIC-01",
		Description: "Menyetujui pesanan langganan Pro Starter.",
	})
	alh := NewActivityLogHandler(db)
	app.Get("/api/admin/audit-logs", injectAdmin, alh.GetSuperadminAuditLogs)
	paySearchRes := call(t, app, http.MethodGet, "/api/admin/audit-logs?q=pembayaran", nil)
	if paySearchRes.Status != http.StatusOK || !strings.Contains(paySearchRes.Raw, "ORD-SEMANTIC-01") {
		t.Fatalf("expected q=pembayaran to match billing row, status=%d body=%s", paySearchRes.Status, paySearchRes.Raw)
	}

	// 3. Global analytics audience breakdown reconciles with clamped headline total_views (#5a)
	todayStr := time.Now().UTC().Format("2006-01-02")
	mustCreate(t, db, &models.StoreDailyAnalytics{
		StoreID:        store.ID,
		Date:           todayStr,
		StoreViews:     544,
		UniqueVisitors: 524,
	})
	mustCreate(t, db, &models.StoreDailyAudienceMetric{
		StoreID:        0,
		Date:           todayStr,
		DimensionType:  "device",
		DimensionValue: "desktop",
		Views:          200,
		UniqueVisitors: 250,
	})
	mustCreate(t, db, &models.StoreDailyAudienceMetric{
		StoreID:        0,
		Date:           todayStr,
		DimensionType:  "device",
		DimensionValue: "mobile",
		Views:          152,
		UniqueVisitors: 120,
	})
	ah := NewAnalyticsHandler(testCfg(), db)
	app.Get("/api/admin/analytics/overview", injectAdmin, ah.GetGlobalAnalyticsOverview)
	ovRes := call(t, app, http.MethodGet, "/api/admin/analytics/overview?period=7d", nil)
	if ovRes.Status != http.StatusOK {
		t.Fatalf("global analytics overview status=%d body=%s", ovRes.Status, ovRes.Raw)
	}
	var ovBody struct {
		Data struct {
			TotalViews int `json:"total_views"`
			Devices    []struct {
				Name           string `json:"name"`
				Views          int    `json:"views"`
				UniqueVisitors int    `json:"unique_visitors"`
			} `json:"devices"`
		} `json:"data"`
	}
	_ = json.Unmarshal([]byte(ovRes.Raw), &ovBody)
	sumDevViews := 0
	for _, d := range ovBody.Data.Devices {
		if d.UniqueVisitors > d.Views {
			t.Fatalf("expected device %q unique_visitors (%d) <= views (%d)", d.Name, d.UniqueVisitors, d.Views)
		}
		sumDevViews += d.Views
	}
	if sumDevViews != ovBody.Data.TotalViews || ovBody.Data.TotalViews != 544 {
		t.Fatalf("expected devices sum (%d) == total_views (%d, want 544) raw=%s", sumDevViews, ovBody.Data.TotalViews, ovRes.Raw)
	}

	// 4. Smart-digest topic MUST NOT coalesce moderation.decision.* into queued report.created (#4)
	services.ConfigureTelegramOutboxForTest(db, "test-secret-key-32-chars-minimum!!")
	t.Cleanup(func() { services.ConfigureTelegramOutboxForTest(nil, "") })
	bot := models.TelegramBot{Name: "Digest Mod Bot", TokenEncrypted: "enc:dummy", TokenMasked: "123...xyz", TokenFingerprint: "fp-digest-mod", IsActive: true}
	mustCreate(t, db, &bot)
	grp := models.TelegramGroup{Name: "Digest Group", ChatID: "-100999888777", DefaultBotID: bot.ID, IsActive: true}
	mustCreate(t, db, &grp)
	topic := models.TelegramTopic{
		GroupID:         grp.ID,
		Name:            "Laporan & Moderasi",
		ThreadID:        13,
		EventCategories: datatypes.JSON(`["moderation"]`),
		MinSeverity:     "info",
		DispatchMode:    "smart_digest",
		BurstWindowSec:  60,
		IsActive:        true,
	}
	mustCreate(t, db, &topic)

	rpt := models.Report{
		ReportNumber:   "RPT-DIGEST-01",
		TargetType:     "catalog",
		StoreID:        store.ID,
		StoreSlug:      store.Slug,
		StoreTitle:     store.StoreTitle,
		ReasonCategory: "spam_abuse",
		ReasonLabel:    "Spam",
		Status:         "pending",
		ActionTaken:    "none",
	}
	mustCreate(t, db, &rpt)

	services.NotifyTelegramReportCreated(&rpt, 1)
	rh := NewReportHandler(db)
	app.Put("/api/admin/reports/:id", injectAdmin, rh.UpdateStatus)
	decRes := call(t, app, http.MethodPut, fmt.Sprintf("/api/admin/reports/%d", rpt.ID), map[string]any{
		"status":          "action_taken",
		"action_taken":    "warning_issued",
		"official_reason": "Peringatan resmi uji smart_digest.",
	})
	if decRes.Status != http.StatusOK {
		t.Fatalf("moderation decision status=%d body=%s", decRes.Status, decRes.Raw)
	}

	var rows []models.TelegramOutboxLog
	db.Order("id ASC").Find(&rows)
	hasCreated, hasDecision := false, false
	for _, r := range rows {
		if r.EventKey == "report.created" {
			hasCreated = true
		}
		if r.EventKey == "moderation.decision.warning_issued" {
			hasDecision = true
		}
	}
	if !hasCreated || !hasDecision {
		t.Fatalf("expected BOTH report.created and moderation.decision.warning_issued under smart_digest, got rows=%+v", rows)
	}
}

func TestQAConsolidation_AppealRejectionVisibilityCooldownAndAdModerationTelegram(t *testing.T) {
	db := newTestDB(t)
	if err := db.AutoMigrate(
		&models.Report{},
		&models.SupportTicket{},
		&models.SupportMessage{},
		&models.SupportAttachment{},
		&models.ActivityLog{},
		&models.Notification{},
		&models.TelegramBot{},
		&models.TelegramGroup{},
		&models.TelegramTopic{},
		&models.TelegramOutboxLog{},
		&models.AdCampaign{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	user, st := merchantFixtures(t, db)
	suspAt := time.Now().UTC().Add(-2 * time.Hour)
	suspUntil := time.Now().UTC().Add(14 * 24 * time.Hour)
	db.Model(st).Updates(map[string]any{
		"is_suspended":          true,
		"dormancy_status":       "suspended",
		"suspension_reason":     "moderation_violation",
		"dormancy_suspended_at": &suspAt,
		"suspended_until":       &suspUntil,
	})
	st.IsSuspended = true
	st.DormancyStatus = "suspended"
	st.SuspensionReason = "moderation_violation"
	st.DormancySuspendedAt = &suspAt
	st.SuspendedUntil = &suspUntil

	admin := models.User{
		Name:         "Moderator Tim",
		Email:        "moderator@catavor.test",
		Password:     "hash",
		PlatformRole: "superadmin",
	}
	mustCreate(t, db, &admin)

	services.ConfigureTelegramOutboxForTest(db, "test-secret-key-32-chars-minimum!!")
	t.Cleanup(func() { services.ConfigureTelegramOutboxForTest(nil, "") })
	bot := models.TelegramBot{Name: "Mod Bot", TokenEncrypted: "enc:dummy", TokenMasked: "123...xyz", TokenFingerprint: "fp-mod-app", IsActive: true}
	mustCreate(t, db, &bot)
	grp := models.TelegramGroup{Name: "Mod Group", ChatID: "-100111222333", DefaultBotID: bot.ID, IsActive: true}
	mustCreate(t, db, &grp)
	topic := models.TelegramTopic{
		GroupID:         grp.ID,
		Name:            "Moderasi & Banding",
		ThreadID:        4,
		EventCategories: datatypes.JSON(`["moderation"]`),
		MinSeverity:     "info",
		DispatchMode:    "realtime",
		IsActive:        true,
	}
	mustCreate(t, db, &topic)

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	supH := NewSupportHandler(testCfg(), nil, db)
	stH := NewStoreHandler(db, testCfg())
	adH := NewAdHandler(testCfg(), db, nil)
	tgH := NewTelegramAdminHandler(testCfg(), db)

	injectMerchant := func(c *fiber.Ctx) error {
		c.Locals("user", user)
		c.Locals("user_id", user.ID)
		c.Locals("store", st)
		return c.Next()
	}
	injectAdmin := func(c *fiber.Ctx) error {
		c.Locals("user", &admin)
		c.Locals("user_id", admin.ID)
		return c.Next()
	}

	app.Post("/api/support/tickets", injectMerchant, supH.CreateTicket)
	app.Get("/api/support/tickets", injectMerchant, supH.ListMyTickets)
	app.Get("/api/support/tickets/:id", injectMerchant, supH.GetTicketDetails)
	app.Post("/api/support/tickets/:id/reply", injectMerchant, supH.ReplyTicket)
	app.Get("/api/stores/compliance", injectMerchant, stH.GetStoreComplianceStatus)
	app.Get("/api/admin/appeals", injectAdmin, supH.AdminListAppeals)
	app.Put("/api/admin/appeals/:id/decide", injectAdmin, supH.AdminDecideAppeal)
	app.Put("/api/admin/ads/campaigns/:id/moderate", injectAdmin, adH.ModerateCampaign)
	app.Get("/api/admin/telegram/logs", injectAdmin, tgH.ListOutboxLogs)

	// 1. Create first compliance appeal
	createRes := call(t, app, http.MethodPost, "/api/support/tickets", map[string]any{
		"subject":  "Banding Kepatuhan: Profil Katalog",
		"category": "compliance",
		"priority": "high",
		"store_id": st.ID,
		"message":  "Klarifikasi bukti pertama",
	})
	if createRes.Status != http.StatusCreated {
		t.Fatalf("create appeal failed status=%d body=%s", createRes.Status, createRes.Raw)
	}
	var createBody struct {
		Data struct {
			ID           uint   `json:"id"`
			TicketNumber string `json:"ticket_number"`
		} `json:"data"`
	}
	_ = json.Unmarshal([]byte(createRes.Raw), &createBody)

	// 2. Submitting second active appeal while first is open MUST be blocked (409 Conflict)
	dupRes := call(t, app, http.MethodPost, "/api/support/tickets", map[string]any{
		"subject":  "Banding Kepatuhan Duplikat",
		"category": "compliance",
		"priority": "high",
		"store_id": st.ID,
		"message":  "Coba duplikat",
	})
	if dupRes.Status != http.StatusConflict {
		t.Fatalf("expected 409 when active appeal already exists, got %d body=%s", dupRes.Status, dupRes.Raw)
	}

	// 3. Admin rejects appeal with official reason
	decRes := call(t, app, http.MethodPut, fmt.Sprintf("/api/admin/appeals/%d/decide", createBody.Data.ID), map[string]any{
		"decision":        "reject",
		"official_reason": "Bukti izin usaha belum dilampirkan lengkap.",
	})
	if decRes.Status != http.StatusOK {
		t.Fatalf("decide reject failed status=%d body=%s", decRes.Status, decRes.Raw)
	}

	// 4. Reply on rejected appeal ticket MUST be blocked (read-only)
	replyRes := call(t, app, http.MethodPost, fmt.Sprintf("/api/support/tickets/%d/reply", createBody.Data.ID), map[string]any{
		"message": "Balasan setelah ditolak",
	})
	if replyRes.Status != http.StatusBadRequest {
		t.Fatalf("expected 400 read-only on rejected appeal reply, got %d body=%s", replyRes.Status, replyRes.Raw)
	}

	// 5. Re-appealing immediately after rejection MUST be blocked by 24h cooldown (429 Too Many Requests)
	coolRes := call(t, app, http.MethodPost, "/api/support/tickets", map[string]any{
		"subject":  "Banding Ulang Segera",
		"category": "compliance",
		"priority": "high",
		"store_id": st.ID,
		"message":  "Coba ulang langsung tanpa jeda",
	})
	if coolRes.Status != http.StatusTooManyRequests {
		t.Fatalf("expected 429 during 24h reappeal cooldown, got %d body=%s", coolRes.Status, coolRes.Raw)
	}

	// 6. GetStoreComplianceStatus exposes Ditolak + official_reason + cooldown policy
	compRes := call(t, app, http.MethodGet, "/api/stores/compliance", nil)
	if compRes.Status != http.StatusOK || !strings.Contains(compRes.Raw, `"decision":"rejected"`) || !strings.Contains(compRes.Raw, `Bukti izin usaha belum dilampirkan lengkap.`) || !strings.Contains(compRes.Raw, `"can_reappeal":false`) {
		t.Fatalf("compliance missing rejected decision or policy: status=%d body=%s", compRes.Status, compRes.Raw)
	}

	// 7. AdminListAppeals exposes explicit appeal_decision=rejected and decision_official_reason
	queueRes := call(t, app, http.MethodGet, "/api/admin/appeals?status=resolved", nil)
	if queueRes.Status != http.StatusOK || !strings.Contains(queueRes.Raw, `"appeal_decision":"rejected"`) || !strings.Contains(queueRes.Raw, `Bukti izin usaha belum dilampirkan lengkap.`) {
		t.Fatalf("admin appeals queue missing rejected outcome: status=%d body=%s", queueRes.Status, queueRes.Raw)
	}

	// 8. ListMyTickets & GetTicketDetails expose appeal_decision=rejected
	listRes := call(t, app, http.MethodGet, "/api/support/tickets", nil)
	if listRes.Status != http.StatusOK || !strings.Contains(listRes.Raw, `"appeal_decision":"rejected"`) {
		t.Fatalf("ListMyTickets missing appeal_decision=rejected: body=%s", listRes.Raw)
	}
	detRes := call(t, app, http.MethodGet, fmt.Sprintf("/api/support/tickets/%d", createBody.Data.ID), nil)
	if detRes.Status != http.StatusOK || !strings.Contains(detRes.Raw, `"appeal_decision":"rejected"`) {
		t.Fatalf("GetTicketDetails missing appeal_decision=rejected: body=%s", detRes.Raw)
	}

	// 9. AdHandler.ModerateCampaign emits Telegram outbox entry & ListOutboxLogs?q=moderasi finds moderation events
	camp := models.AdCampaign{
		CampaignCode: "CMP-MOD-01",
		StoreID:      st.ID,
		AdSlotID:     1,
		TargetType:   "store",
		TargetID:     uint64(st.ID),
		CampaignName: "Kampanye Uji Moderasi",
		StartAt:      time.Now().UTC(),
		EndAt:        time.Now().UTC().Add(24 * time.Hour),
		Status:       "in_review",
	}
	mustCreate(t, db, &camp)
	adModRes := call(t, app, http.MethodPut, fmt.Sprintf("/api/admin/ads/campaigns/%d/moderate", camp.ID), map[string]any{
		"action": "reject",
		"reason": "Konten promosi melanggar panduan.",
	})
	if adModRes.Status != http.StatusOK {
		t.Fatalf("ad moderate failed status=%d body=%s", adModRes.Status, adModRes.Raw)
	}

	logsRes := call(t, app, http.MethodGet, "/api/admin/telegram/logs?q=moderasi", nil)
	if logsRes.Status != http.StatusOK || !strings.Contains(logsRes.Raw, "appeal.decision.reject") || !strings.Contains(logsRes.Raw, "ad_campaign_reject") {
		t.Fatalf("expected telegram logs ?q=moderasi to return appeal & ad moderation alerts, status=%d body=%s", logsRes.Status, logsRes.Raw)
	}
}
