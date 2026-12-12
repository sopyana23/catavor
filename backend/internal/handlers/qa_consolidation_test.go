package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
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
