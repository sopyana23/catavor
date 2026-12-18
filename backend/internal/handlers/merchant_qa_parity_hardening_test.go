package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"

	"github.com/gofiber/fiber/v2"
)

func TestMerchantAuditLogs_SupportCloseNotificationsAndSelfReportGuard(t *testing.T) {
	db := supportDB(t)
	if err := db.AutoMigrate(&models.Report{}); err != nil {
		t.Fatalf("automigrate reports: %v", err)
	}
	cfg := &config.Config{
		AppEnv:    "test",
		JWTSecret: "qa-parity-jwt-secret-0123456789abcdef",
	}

	verifiedAt := time.Now().UTC()
	owner := models.User{Name: "QA Merchant", Email: "qa-merchant@test.com", PlatformRole: "merchant", EmailVerifiedAt: &verifiedAt}
	owner.Password = fixturePasswordHash(t, "Secret123!")
	if err := db.Create(&owner).Error; err != nil {
		t.Fatalf("create owner: %v", err)
	}
	otherUser := models.User{Name: "Other Visitor", Email: "other-visitor@test.com", PlatformRole: "merchant"}
	otherUser.Password = fixturePasswordHash(t, "Secret123!")
	if err := db.Create(&otherUser).Error; err != nil {
		t.Fatalf("create otherUser: %v", err)
	}

	store := models.Store{
		UserID:         owner.ID,
		Slug:           "qamerchant-test",
		StoreTitle:     "QA Merchant Store",
		WhatsappNumber: "6281234567890",
		Plan:           "free",
	}
	if err := db.Create(&store).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}
	otherStore := models.Store{
		UserID:         otherUser.ID,
		Slug:           "otherstore-test",
		StoreTitle:     "Other Store",
		WhatsappNumber: "6281234567891",
		Plan:           "free",
	}
	if err := db.Create(&otherStore).Error; err != nil {
		t.Fatalf("create otherStore: %v", err)
	}

	// 1. resolveUserAuditStoreID + logAuthEvent must attribute merchant store_id so merchant Riwayat Log sees security events
	appAuthProbe := fiber.New()
	appAuthProbe.Get("/probe", func(c *fiber.Ctx) error {
		logAuthEvent(db, c, "AUTH_LOGIN_FAILED", "Simulasi salah sandi", &owner, map[string]interface{}{"method": "password"})
		return c.SendStatus(fiber.StatusOK)
	})
	respProbe, err := appAuthProbe.Test(httptest.NewRequest(http.MethodGet, "/probe", nil), -1)
	if err != nil || respProbe.StatusCode != http.StatusOK {
		t.Fatalf("probe failed: %v", err)
	}
	var authLog models.ActivityLog
	if err := db.Where("action = ? AND user_id = ?", "AUTH_LOGIN_FAILED", owner.ID).First(&authLog).Error; err != nil {
		t.Fatalf("expected AUTH_LOGIN_FAILED activity log: %v", err)
	}
	if authLog.StoreID == nil || *authLog.StoreID != store.ID {
		t.Fatalf("expected merchant auth log StoreID=%d, got %v", store.ID, authLog.StoreID)
	}

	// 2. Support ticket create, reply, close (merchant self-close), IDOR isolation, audit logs & notifications
	supH := NewSupportHandler(cfg, nil, db)
	actH := NewActivityLogHandler(db)
	supApp := fiber.New(fiber.Config{DisableStartupMessage: true})
	injectActor := func(c *fiber.Ctx) error {
		switch c.Get("X-Actor") {
		case "owner":
			c.Locals("user", &owner)
			c.Locals("user_id", owner.ID)
			c.Locals("store", &store)
			c.Locals("store_id", store.ID)
		case "other":
			c.Locals("user", &otherUser)
			c.Locals("user_id", otherUser.ID)
			c.Locals("store", &otherStore)
			c.Locals("store_id", otherStore.ID)
		}
		return c.Next()
	}
	supApp.Post("/support/tickets", injectActor, supH.CreateTicket)
	supApp.Post("/support/tickets/:id/reply", injectActor, supH.ReplyTicket)
	supApp.Post("/support/tickets/:id/close", injectActor, supH.CloseMyTicket)
	supApp.Get("/activity-logs", injectActor, actH.GetStoreActivityLogs)

	reqCreate := httptest.NewRequest(http.MethodPost, "/support/tickets", strings.NewReader(`{"subject":"Kendala Paket","category":"billing","priority":"medium","message":"Butuh bantuan tagihan"}`))
	reqCreate.Header.Set("Content-Type", "application/json")
	reqCreate.Header.Set("X-Actor", "owner")
	resCreate, err := supApp.Test(reqCreate, -1)
	if err != nil || resCreate.StatusCode != http.StatusCreated {
		t.Fatalf("CreateTicket status=%v err=%v", resCreate, err)
	}
	var createdBody struct {
		Success bool                 `json:"success"`
		Data    models.SupportTicket `json:"data"`
	}
	_ = json.NewDecoder(resCreate.Body).Decode(&createdBody)
	if createdBody.Data.ID == 0 || createdBody.Data.TicketNumber == "" {
		t.Fatalf("invalid created ticket payload: %+v", createdBody)
	}

	// Merchant reply
	reqReply := httptest.NewRequest(http.MethodPost, "/support/tickets/"+createdBody.Data.TicketNumber+"/reply", strings.NewReader(`{"message":"Lampirkan update"}`))
	reqReply.Header.Set("Content-Type", "application/json")
	reqReply.Header.Set("X-Actor", "owner")
	resReply, err := supApp.Test(reqReply, -1)
	if err != nil || resReply.StatusCode != http.StatusCreated {
		t.Fatalf("ReplyTicket status=%v err=%v", resReply, err)
	}

	// IDOR guard: another user cannot close owner's ticket -> 404
	reqOtherClose := httptest.NewRequest(http.MethodPost, "/support/tickets/"+createdBody.Data.TicketNumber+"/close", nil)
	reqOtherClose.Header.Set("X-Actor", "other")
	resOtherClose, _ := supApp.Test(reqOtherClose, -1)
	if resOtherClose.StatusCode != http.StatusNotFound {
		t.Fatalf("non-owner close status=%d, want 404", resOtherClose.StatusCode)
	}

	// Owner closes ticket -> 200 & status=closed & system message appended
	reqClose := httptest.NewRequest(http.MethodPost, "/support/tickets/"+createdBody.Data.TicketNumber+"/close", nil)
	reqClose.Header.Set("X-Actor", "owner")
	resClose, _ := supApp.Test(reqClose, -1)
	if resClose.StatusCode != http.StatusOK {
		t.Fatalf("owner close status=%d, want 200", resClose.StatusCode)
	}
	var reloaded models.SupportTicket
	if err := db.First(&reloaded, createdBody.Data.ID).Error; err != nil || reloaded.Status != "closed" {
		t.Fatalf("expected ticket status=closed, got %q (err=%v)", reloaded.Status, err)
	}

	// Idempotent double close -> 200
	resCloseAgain, _ := supApp.Test(httptest.NewRequest(http.MethodPost, "/support/tickets/"+createdBody.Data.TicketNumber+"/close", nil), -1)
	if resCloseAgain.StatusCode != http.StatusUnauthorized {
		t.Fatalf("unauth close status=%d, want 401", resCloseAgain.StatusCode)
	}
	reqCloseIdem := httptest.NewRequest(http.MethodPost, "/support/tickets/"+createdBody.Data.TicketNumber+"/close", nil)
	reqCloseIdem.Header.Set("X-Actor", "owner")
	resCloseIdem, _ := supApp.Test(reqCloseIdem, -1)
	if resCloseIdem.StatusCode != http.StatusOK {
		t.Fatalf("idempotent owner close status=%d, want 200", resCloseIdem.StatusCode)
	}

	// Verify merchant GET /activity-logs returns all recorded entries (>= 4: AUTH_LOGIN_FAILED + created + reply + closed)
	reqLogs := httptest.NewRequest(http.MethodGet, "/activity-logs", nil)
	reqLogs.Header.Set("X-Actor", "owner")
	resLogs, _ := supApp.Test(reqLogs, -1)
	if resLogs.StatusCode != http.StatusOK {
		t.Fatalf("GET /activity-logs status=%d, want 200", resLogs.StatusCode)
	}
	var logsResp struct {
		Success bool                 `json:"success"`
		Total   int64                `json:"total"`
		Data    []models.ActivityLog `json:"data"`
	}
	_ = json.NewDecoder(resLogs.Body).Decode(&logsResp)
	if logsResp.Total < 4 {
		t.Fatalf("expected >=4 store-scoped activity logs, got %d (%+v)", logsResp.Total, logsResp.Data)
	}

	// Verify ticket notifications exist for merchant (create + reply + close = 3) & platform staff
	var merchantNotifCount, platformNotifCount int64
	db.Model(&models.Notification{}).Where("target_type = 'single_store' AND target_id = ?", store.ID).Count(&merchantNotifCount)
	db.Model(&models.Notification{}).Where("target_type = 'superadmin'").Count(&platformNotifCount)
	if merchantNotifCount < 3 || platformNotifCount < 3 {
		t.Fatalf("expected merchantNotifCount>=3 (got %d) and platformNotifCount>=3 (got %d)", merchantNotifCount, platformNotifCount)
	}

	// 3. ReportHandler: blocks authenticated store owner self-report (403 SELF_REPORT_FORBIDDEN), allows other user (201) + SuperAdmin log/notif
	rptH := NewReportHandler(db, cfg)
	rptApp := fiber.New(fiber.Config{DisableStartupMessage: true})
	rptApp.Post("/reports", rptH.CreateReport)

	ownerJWT, _, _, err := middleware.GenerateTokenWithID(&owner, &store, cfg)
	if err != nil {
		t.Fatalf("generate ownerJWT: %v", err)
	}
	otherJWT, _, _, err := middleware.GenerateTokenWithID(&otherUser, &otherStore, cfg)
	if err != nil {
		t.Fatalf("generate otherJWT: %v", err)
	}

	reqSelfRpt := httptest.NewRequest(http.MethodPost, "/reports", strings.NewReader(`{"target_type":"catalog","store_slug":"qamerchant-test","reason_category":"spam_abuse","reason_label":"Spam"}`))
	reqSelfRpt.Header.Set("Content-Type", "application/json")
	reqSelfRpt.Header.Set("Authorization", "Bearer "+ownerJWT)
	resSelfRpt, _ := rptApp.Test(reqSelfRpt, -1)
	if resSelfRpt.StatusCode != http.StatusForbidden {
		t.Fatalf("self-report status=%d, want 403", resSelfRpt.StatusCode)
	}

	reqVisitorRpt := httptest.NewRequest(http.MethodPost, "/reports", strings.NewReader(`{"target_type":"catalog","store_slug":"qamerchant-test","reason_category":"spam_abuse","reason_label":"Spam"}`))
	reqVisitorRpt.Header.Set("Content-Type", "application/json")
	reqVisitorRpt.Header.Set("Authorization", "Bearer "+otherJWT)
	resVisitorRpt, _ := rptApp.Test(reqVisitorRpt, -1)
	if resVisitorRpt.StatusCode != http.StatusCreated {
		t.Fatalf("third-party report status=%d, want 201", resVisitorRpt.StatusCode)
	}

	// Verify report.submitted audit log stays Superadmin-only (store_id IS NULL) and platform notif was created
	var rptAudit models.ActivityLog
	if err := db.Where("action = ?", "report.submitted").First(&rptAudit).Error; err != nil {
		t.Fatalf("expected report.submitted audit log: %v", err)
	}
	if rptAudit.StoreID != nil {
		t.Fatalf("expected report.submitted StoreID=nil (superadmin-only before moderation), got %v", *rptAudit.StoreID)
	}
	var rptNotifCount int64
	db.Model(&models.Notification{}).Where("id LIKE 'notif_admin_report_%'").Count(&rptNotifCount)
	if rptNotifCount != 1 {
		t.Fatalf("expected 1 platform report notification, got %d", rptNotifCount)
	}
}

func TestCategoryMasterOptionAuditLogsAndNotificationBuckets(t *testing.T) {
	db := supportDB(t)
	if err := db.AutoMigrate(&models.Category{}, &models.Product{}, &models.Notification{}, &models.NotificationRead{}); err != nil {
		t.Fatalf("automigrate category/notif: %v", err)
	}

	owner := models.User{
		Name:     "QA Merchant",
		Email:    "qa-cat@catavor.test",
		Password: "secret",
	}
	if err := db.Create(&owner).Error; err != nil {
		t.Fatalf("create owner: %v", err)
	}
	store := models.Store{
		UserID:         owner.ID,
		Slug:           "qa-cat-store",
		StoreTitle:     "QA Category Store",
		WhatsappNumber: "6281111111111",
		Plan:           "free",
		PlanStatus:     "active",
	}
	if err := db.Create(&store).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}

	catH := NewCategoryHandler(db)
	storeH := NewStoreHandler(db, &config.Config{JWTSecret: "qa-test-secret-key"})
	notifH := NewNotificationHandler(db)

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	inject := func(c *fiber.Ctx) error {
		c.Locals("user", &owner)
		c.Locals("user_id", owner.ID)
		c.Locals("store", &store)
		c.Locals("store_id", store.ID)
		return c.Next()
	}
	app.Post("/categories", inject, catH.Store)
	app.Put("/categories/:id", inject, catH.Update)
	app.Delete("/categories/:id", inject, catH.Destroy)
	app.Post("/stores/add-master-option", inject, storeH.AddMasterOption)
	app.Post("/stores/rename-master-option", inject, storeH.RenameMasterOption)
	app.Post("/stores/delete-master-option", inject, storeH.DeleteMasterOption)
	app.Get("/notifications", inject, notifH.GetNotifications)

	// 1. Category CRUD writes category.create / category.update / category.delete into activity_logs
	reqCatCreate := httptest.NewRequest(http.MethodPost, "/categories", strings.NewReader(`{"name":"Aksesori Gecko","product_type":"fauna"}`))
	reqCatCreate.Header.Set("Content-Type", "application/json")
	resCatCreate, err := app.Test(reqCatCreate, -1)
	if err != nil || resCatCreate.StatusCode != http.StatusCreated {
		t.Fatalf("POST /categories status=%v err=%v", resCatCreate, err)
	}
	var catResp struct {
		Data models.Category `json:"data"`
	}
	_ = json.NewDecoder(resCatCreate.Body).Decode(&catResp)
	if catResp.Data.ID == 0 {
		t.Fatalf("expected created category ID > 0")
	}

	reqCatUpd := httptest.NewRequest(http.MethodPut, fmt.Sprintf("/categories/%d", catResp.Data.ID), strings.NewReader(`{"name":"Aksesori Reptil"}`))
	reqCatUpd.Header.Set("Content-Type", "application/json")
	if res, err := app.Test(reqCatUpd, -1); err != nil || res.StatusCode != http.StatusOK {
		t.Fatalf("PUT /categories status=%v err=%v", res, err)
	}

	reqCatDel := httptest.NewRequest(http.MethodDelete, fmt.Sprintf("/categories/%d", catResp.Data.ID), nil)
	if res, err := app.Test(reqCatDel, -1); err != nil || res.StatusCode != http.StatusOK {
		t.Fatalf("DELETE /categories status=%v err=%v", res, err)
	}

	// 2. Store master option mutations write master_option.* audit logs
	reqMOAdd := httptest.NewRequest(http.MethodPost, "/stores/add-master-option", strings.NewReader(`{"field":"habitat","value":"Gurun Kering"}`))
	reqMOAdd.Header.Set("Content-Type", "application/json")
	if res, err := app.Test(reqMOAdd, -1); err != nil || res.StatusCode != http.StatusOK {
		t.Fatalf("POST /stores/add-master-option status=%v err=%v", res, err)
	}

	for _, expectedAction := range []string{"category.create", "category.update", "category.delete", "master_option.create"} {
		var cnt int64
		db.Model(&models.ActivityLog{}).Where("store_id = ? AND action = ?", store.ID, expectedAction).Count(&cnt)
		if cnt != 1 {
			t.Fatalf("expected 1 activity_log row for action %q, got %d", expectedAction, cnt)
		}
	}

	// 3. Notification bucket filtering separates KEAMANAN, BANTUAN CS, TAGIHAN (even with type=warning), and PANDUAN (even with LinkSubTab=subscription) strictly
	now := time.Now().UTC()
	seedNotifs := []models.Notification{
		{ID: "n_sec_1", TargetType: "single_store", TargetID: store.ID, Title: "Peringatan Keamanan Akun", Category: "KEAMANAN", Message: "Deteksi akses baru", Type: "warning", Status: "published", CreatedAt: now, UpdatedAt: now},
		{ID: "n_sup_1", TargetType: "single_store", TargetID: store.ID, Title: "Tiket Bantuan #TCK-1", Category: "BANTUAN CS", Message: "Terkirim", Type: "ticket", LinkSubTab: "help", Status: "published", CreatedAt: now, UpdatedAt: now},
		{ID: "n_bil_1", TargetType: "single_store", TargetID: store.ID, Title: "Pembayaran Diverifikasi", Category: "TAGIHAN", Message: "Invoice INV-1", Type: "warning", LinkSubTab: "subscription", Status: "published", CreatedAt: now, UpdatedAt: now},
		{ID: "n_sys_1", TargetType: "single_store", TargetID: store.ID, Title: "Selamat Datang di Catavor (Paket Gratis Terbatas)", Category: "PANDUAN", Message: "Selamat datang", Type: "info", LinkSubTab: "subscription", Status: "published", CreatedAt: now, UpdatedAt: now},
	}
	for _, n := range seedNotifs {
		if err := db.Create(&n).Error; err != nil {
			t.Fatalf("seed notif %s: %v", n.ID, err)
		}
	}

	resAll, _ := app.Test(httptest.NewRequest(http.MethodGet, "/notifications?category=all", nil), -1)
	var allPayload struct {
		SecurityCount int                   `json:"security_count"`
		SupportCount  int                   `json:"support_count"`
		BillingCount  int                   `json:"billing_count"`
		SystemCount   int                   `json:"system_count"`
		Data          []models.Notification `json:"data"`
	}
	_ = json.NewDecoder(resAll.Body).Decode(&allPayload)
	if allPayload.SecurityCount != 1 || allPayload.SupportCount != 1 || allPayload.BillingCount != 1 {
		t.Fatalf("unexpected bucket counts: sec=%d sup=%d bil=%d sys=%d", allPayload.SecurityCount, allPayload.SupportCount, allPayload.BillingCount, allPayload.SystemCount)
	}

	for _, tc := range []struct {
		cat    string
		wantID string
	}{
		{"security", "n_sec_1"},
		{"support", "n_sup_1"},
		{"billing", "n_bil_1"},
		{"system", "n_sys_1"},
	} {
		res, err := app.Test(httptest.NewRequest(http.MethodGet, "/notifications?category="+tc.cat, nil), -1)
		if err != nil || res.StatusCode != http.StatusOK {
			t.Fatalf("GET /notifications?category=%s status=%v err=%v", tc.cat, res, err)
		}
		var body struct {
			Data []models.Notification `json:"data"`
		}
		_ = json.NewDecoder(res.Body).Decode(&body)
		found := false
		for _, item := range body.Data {
			if item.ID == tc.wantID {
				found = true
			}
			if (tc.cat == "system" && (item.Category == "TAGIHAN" || item.Category == "KEAMANAN")) ||
				(tc.cat == "security" && (item.Category == "TAGIHAN" || item.Category == "PANDUAN")) {
				t.Fatalf("category=%s leaked wrong item %q (%s)", tc.cat, item.ID, item.Category)
			}
		}
		if !found {
			t.Fatalf("category=%s did not return expected item %q (got %+v)", tc.cat, tc.wantID, body.Data)
		}
	}
}
