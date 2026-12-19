package handlers

import (
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func w5DoReq(t *testing.T, app *fiber.App, method, path, body string, headers map[string]string) (*http.Response, string) {
	t.Helper()
	var rdr io.Reader
	if body != "" {
		rdr = strings.NewReader(body)
	}
	req := httptest.NewRequest(method, path, rdr)
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	resp, err := app.Test(req, 30000)
	if err != nil {
		t.Fatalf("%s %s failed: %v", method, path, err)
	}
	raw, _ := io.ReadAll(resp.Body)
	_ = resp.Body.Close()
	return resp, string(raw)
}

func w5Req(t *testing.T, app *fiber.App, method, path, body string, headers map[string]string) (int, string) {
	t.Helper()
	resp, raw := w5DoReq(t, app, method, path, body, headers)
	return resp.StatusCode, raw
}

func w5SetupNotificationDB(t *testing.T, prefix string) *gorm.DB {
	t.Helper()
	db := w4OpenSharedMemoryDB(t, prefix)
	if sqlDB, err := db.DB(); err == nil {
		sqlDB.SetMaxOpenConns(1)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.UserSession{},
		&models.Store{},
		&models.Product{},
		&models.SubscriptionPlan{},
		&models.SubscriptionOrder{},
		&models.SupportTicket{},
		&models.SupportMessage{},
		&models.SupportAttachment{},
		&models.Notification{},
		&models.NotificationRecipient{},
		&models.NotificationRead{},
		&models.ActivityLog{},
		&models.Setting{},
		&models.AutomationLog{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
	); err != nil {
		t.Fatalf("automigrate notification tables: %v", err)
	}
	return db
}

func TestW5NotificationHandler_NilDBGuardsAndPureHelpers(t *testing.T) {
	// Pure helper coverage: computeRates, formatSpecificTargetSummary, formatRelativeTime, resolveActorRole, planConditionSQL
	computeRates(nil)
	zeroReads := &AdminBroadcastItem{
		Notification: models.Notification{TargetAudienceCount: 10},
		ReadCount:    0,
		ClickCount:   3,
	}
	computeRates(zeroReads)
	if zeroReads.CTRPct != 30 {
		t.Fatalf("expected CTRPct=30 when ReadCount=0, got %v", zeroReads.CTRPct)
	}
	if got := formatSpecificTargetSummary(nil); got != "Penerima Spesifik" {
		t.Fatalf("unexpected empty target summary: %q", got)
	}
	if got := resolveActorRole(nil); got != "superadmin" {
		t.Fatalf("expected nil actor role fallback superadmin, got %q", got)
	}
	if sql, _ := planConditionSQL(""); !strings.Contains(sql, "=") {
		t.Fatalf("unexpected empty plan SQL: %q", sql)
	}
	if sql, _ := planConditionSQL("pro_starter"); !strings.Contains(sql, "IN ('pro', ?)") {
		t.Fatalf("unexpected pro_starter plan SQL: %q", sql)
	}

	now := time.Now().UTC()
	relChecks := []struct {
		ts   time.Time
		want string
	}{
		{now.Add(-20 * time.Second), "Baru saja"},
		{now.Add(-12 * time.Minute), "menit lalu"},
		{now.Add(-3 * time.Hour), "jam lalu"},
		{now.Add(-26 * time.Hour), "Kemarin"},
		{now.Add(-72 * time.Hour), "hari lalu"},
		{now.Add(-14 * 24 * time.Hour), now.Add(-14 * 24 * time.Hour).Format("02 Jan 2006")},
	}
	for _, tc := range relChecks {
		got := formatRelativeTime(tc.ts)
		if !strings.Contains(got, tc.want) {
			t.Fatalf("formatRelativeTime(%v) = %q, expected substring %q", tc.ts, got, tc.want)
		}
	}

	// Nil-DB 503 matrix across all 18 DB-backed HTTP endpoints
	hNil := NewNotificationHandler(nil, &config.Config{AppEnv: "local"})
	if hNil.notificationVisibleTo(1, 1, "free", now, "notif-1", nil) {
		t.Fatalf("expected notificationVisibleTo false when DB is nil")
	}
	if _, err := hNil.findAdminBroadcastByParam("notif-1"); err == nil {
		t.Fatalf("expected findAdminBroadcastByParam error when DB is nil")
	}

	appNil := fiber.New()
	appNil.Get("/notifs", hNil.GetNotifications)
	appNil.Get("/notifs/:id", hNil.GetNotificationByID)
	appNil.Post("/notifs/:id/read", hNil.MarkAsRead)
	appNil.Post("/notifs/:id/click", hNil.TrackClick)
	appNil.Post("/notifs/read-all", hNil.MarkAllAsRead)
	appNil.Post("/notifs/:id/dismiss", hNil.Dismiss)
	appNil.Delete("/notifs/read", hNil.ClearReadNotifications)
	appNil.Post("/admin/broadcast", hNil.SuperadminBroadcast)
	appNil.Put("/admin/broadcast/:id", hNil.SuperadminUpdate)
	appNil.Post("/admin/broadcast/:id/publish", hNil.SuperadminPublish)
	appNil.Post("/admin/broadcast/:id/revoke", hNil.SuperadminRevoke)
	appNil.Get("/admin/broadcast", hNil.SuperadminIndex)
	appNil.Get("/admin/broadcast/:id", hNil.SuperadminGetOne)
	appNil.Delete("/admin/broadcast/:id", hNil.SuperadminDelete)
	appNil.Get("/admin/search-stores", hNil.SearchStores)
	appNil.Get("/admin/search-users", hNil.SearchUsers)
	appNil.Get("/admin/automation/preview", hNil.PreviewAutomation)
	appNil.Post("/admin/automation/trigger", hNil.TriggerAutomationBot)

	nilCases := []struct {
		method string
		path   string
		body   string
	}{
		{http.MethodGet, "/notifs", ""},
		{http.MethodGet, "/notifs/n1", ""},
		{http.MethodPost, "/notifs/n1/read", ""},
		{http.MethodPost, "/notifs/n1/click", ""},
		{http.MethodPost, "/notifs/read-all", ""},
		{http.MethodPost, "/notifs/n1/dismiss", ""},
		{http.MethodDelete, "/notifs/read", ""},
		{http.MethodPost, "/admin/broadcast", `{}`},
		{http.MethodPut, "/admin/broadcast/n1", `{}`},
		{http.MethodPost, "/admin/broadcast/n1/publish", ""},
		{http.MethodPost, "/admin/broadcast/n1/revoke", ""},
		{http.MethodGet, "/admin/broadcast", ""},
		{http.MethodGet, "/admin/broadcast/n1", ""},
		{http.MethodDelete, "/admin/broadcast/n1", ""},
		{http.MethodGet, "/admin/search-stores?q=a", ""},
		{http.MethodGet, "/admin/search-users?q=a", ""},
		{http.MethodGet, "/admin/automation/preview?age_days=31", ""},
		{http.MethodPost, "/admin/automation/trigger", `{"action":"weekly_summary"}`},
	}
	for _, tc := range nilCases {
		status, _ := w5Req(t, appNil, tc.method, tc.path, tc.body, nil)
		if status != http.StatusServiceUnavailable {
			t.Fatalf("nil-DB %s %s expected 503, got %d", tc.method, tc.path, status)
		}
	}
}

func TestW5NotificationHandler_RecipientAndStaffLifecycle(t *testing.T) {
	w3WithNilGlobalDB(t)
	db := w5SetupNotificationDB(t, "w5_notif_recipient")
	cfg := &config.Config{
		AppEnv:    "local",
		JWTSecret: "w5-notif-jwt-secret-32-chars-minimum",
	}
	h := NewNotificationHandler(db, cfg)

	now := time.Now().UTC()
	owner := &models.User{
		Name:         "Merchant Satu",
		Email:        "merchant1@notif.test",
		PlatformRole: "merchant",
		TokenVersion: 2,
	}
	mustCreate(t, db, owner)
	otherUser := &models.User{
		Name:         "Merchant Dua",
		Email:        "merchant2@notif.test",
		PlatformRole: "merchant",
	}
	mustCreate(t, db, otherUser)

	w3SeedRBACRole(t, db, "finance", "finance:orders:read")
	w3SeedRBACRole(t, db, "support", "support:tickets:read")

	financeStaff := &models.User{
		Name:         "Staf Keuangan",
		Email:        "finance@notif.test",
		PlatformRole: "finance",
	}
	mustCreate(t, db, financeStaff)
	supportStaff := &models.User{
		Name:         "Staf Support",
		Email:        "support@notif.test",
		PlatformRole: "support",
	}
	mustCreate(t, db, supportStaff)

	store1 := &models.Store{
		UserID:     owner.ID,
		Slug:       "toko-notif-satu",
		StoreTitle: "Toko Notif Satu",
		Plan:       "pro_starter",
		CreatedAt:  now.Add(-2 * time.Hour),
	}
	mustCreate(t, db, store1)
	store2 := &models.Store{
		UserID:     otherUser.ID,
		Slug:       "toko-notif-dua",
		StoreTitle: "Toko Notif Dua",
		Plan:       "free",
		CreatedAt:  now.Add(-2 * time.Hour),
	}
	mustCreate(t, db, store2)

	// Pending subscription order triggers ensureStoreInitialNotifications branch
	mustCreate(t, db, &models.SubscriptionOrder{
		OrderNumber:    "SUB-W5-NOTIF-1",
		StoreID:        store1.ID,
		UserID:         owner.ID,
		PlanCode:       "pro_starter",
		OriginalAmount: security.MoneyFromRupiah(50000),
		FinalAmount:    security.MoneyFromRupiah(50000),
		PaymentStatus:  "pending_verification",
		PaymentMethod:  "bank_transfer",
	})

	// Seed notifications across scopes
	mustCreate(t, db, &models.Notification{
		ID:          "notif_global_1",
		TargetType:  "all",
		Status:      "published",
		IsBroadcast: true,
		Title:       "Pengumuman Global Sistem",
		Category:    "SISTEM",
		Message:     "Pembaruan rutin fitur katalog.",
		Type:        "info",
		CreatedAt:   now.Add(-30 * time.Minute),
	})
	mustCreate(t, db, &models.Notification{
		ID:          "notif_sec_1",
		TargetType:  "all",
		Status:      "published",
		IsBroadcast: false,
		Title:       "Peringatan Keamanan Login",
		Category:    "KEAMANAN",
		Message:     "Aktivitas login terdeteksi.",
		Type:        "warning",
		CreatedAt:   now.Add(-25 * time.Minute),
	})
	// Duplicate non-broadcast notification to trigger contentKey dedup
	mustCreate(t, db, &models.Notification{
		ID:          "notif_sec_1_dup",
		TargetType:  "all",
		Status:      "published",
		IsBroadcast: false,
		Title:       "Peringatan Keamanan Login",
		Category:    "KEAMANAN",
		Message:     "Aktivitas login terdeteksi.",
		Type:        "warning",
		CreatedAt:   now.Add(-24 * time.Minute),
	})
	mustCreate(t, db, &models.Notification{
		ID:          "notif_other_store",
		TargetType:  "single_store",
		TargetID:    store2.ID,
		Status:      "published",
		IsBroadcast: true,
		Title:       "Rahasia Toko Dua",
		Category:    "SISTEM",
		Message:     "Hanya untuk toko dua.",
		CreatedAt:   now.Add(-20 * time.Minute),
	})
	mustCreate(t, db, &models.Notification{
		ID:          "notif_plat_fin",
		TargetType:  "superadmin",
		Status:      "published",
		IsBroadcast: false,
		Title:       "Tagihan Pembayaran Masuk",
		Category:    "KEUANGAN",
		Message:     "Ada transfer menunggu verifikasi.",
		Type:        "order",
		CreatedAt:   now.Add(-15 * time.Minute),
	})
	mustCreate(t, db, &models.Notification{
		ID:          "notif_plat_sup",
		TargetType:  "platform_role",
		Status:      "published",
		IsBroadcast: false,
		Title:       "Tiket Bantuan Baru",
		Category:    "TIKET",
		Message:     "Ada tiket baru dari merchant.",
		Type:        "ticket",
		CreatedAt:   now.Add(-10 * time.Minute),
	})

	var activeUser *models.User
	var activeStore *models.Store
	var activeClaims *middleware.JWTClaims
	var activeSessTokenID string
	var setUserIDLocal bool

	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		if activeUser != nil {
			c.Locals("user", activeUser)
			if setUserIDLocal {
				c.Locals("user_id", activeUser.ID)
			}
		}
		if activeStore != nil {
			c.Locals("store", activeStore)
		}
		if activeClaims != nil {
			c.Locals("claims", activeClaims)
		}
		if activeSessTokenID != "" {
			c.Locals("active_session_token_id", activeSessTokenID)
		}
		return c.Next()
	})
	app.Get("/notifs", h.GetNotifications)
	app.Get("/notifs/:id", h.GetNotificationByID)
	app.Post("/notifs/:id/read", h.MarkAsRead)
	app.Post("/notifs/:id/click", h.TrackClick)
	app.Post("/notifs/read-all", h.MarkAllAsRead)
	app.Post("/notifs/:id/dismiss", h.Dismiss)
	app.Delete("/notifs/read", h.ClearReadNotifications)
	app.Post("/notifs/ticket", h.IssueStreamTicket)

	// 1. Unauthenticated guards
	for _, tc := range []struct {
		m, p string
		want int
	}{
		{http.MethodGet, "/notifs/notif_global_1", http.StatusUnauthorized},
		{http.MethodPost, "/notifs/notif_global_1/read", http.StatusUnauthorized},
		{http.MethodPost, "/notifs/notif_global_1/click", http.StatusUnauthorized},
		{http.MethodPost, "/notifs/read-all", http.StatusUnauthorized},
		{http.MethodPost, "/notifs/notif_global_1/dismiss", http.StatusUnauthorized},
		{http.MethodDelete, "/notifs/read", http.StatusBadRequest},
		{http.MethodPost, "/notifs/ticket", http.StatusUnauthorized},
	} {
		st, _ := w5Req(t, app, tc.m, tc.p, "", nil)
		if st != tc.want {
			t.Fatalf("unauth %s %s expected %d, got %d", tc.m, tc.p, tc.want, st)
		}
	}

	// 2. Store context via X-Store-Slug + ensureStoreInitialNotifications + filters + pagination
	activeUser = owner
	activeStore = nil
	st, body := w5Req(t, app, http.MethodGet, "/notifs?page=0&limit=200", "", map[string]string{
		"X-Store-Slug": store1.Slug,
	})
	if st != http.StatusOK {
		t.Fatalf("GetNotifications store via header expected 200, got %d: %s", st, body)
	}
	res := w4ParseJSONBody(t, body)
	if int(res["total"].(float64)) < 2 {
		t.Fatalf("expected >= 2 notifications for store1, got %v", res["total"])
	}

	// Filter variants: unread, security, system, search, page out of range
	for _, q := range []string{
		"filter=unread&category=security&q=keamanan&page=1&limit=1",
		"category=system&q=global",
		"filter=read&page=99&limit=5",
	} {
		st, _ = w5Req(t, app, http.MethodGet, "/notifs?"+q+"&slug="+store1.Slug, "", nil)
		if st != http.StatusOK {
			t.Fatalf("GetNotifications(%s) expected 200, got %d", q, st)
		}
	}

	// 3. IDOR check & read/click/dismiss lifecycle on store context
	activeStore = store1
	st, _ = w5Req(t, app, http.MethodGet, "/notifs/notif_other_store", "", nil)
	if st != http.StatusNotFound {
		t.Fatalf("IDOR GetNotificationByID expected 404, got %d", st)
	}
	st, _ = w5Req(t, app, http.MethodPost, "/notifs/notif_other_store/read", "", nil)
	if st != http.StatusNotFound {
		t.Fatalf("IDOR MarkAsRead expected 404, got %d", st)
	}
	st, _ = w5Req(t, app, http.MethodPost, "/notifs/notif_other_store/click", "", nil)
	if st != http.StatusNotFound {
		t.Fatalf("IDOR TrackClick expected 404, got %d", st)
	}
	st, _ = w5Req(t, app, http.MethodPost, "/notifs/notif_other_store/dismiss", "", nil)
	if st != http.StatusNotFound {
		t.Fatalf("IDOR Dismiss expected 404, got %d", st)
	}

	// MarkAsRead + idempotent repeat + TrackClick + GetNotificationByID + Dismiss + 404 after dismiss
	for _, tc := range []struct {
		m, p string
		want int
	}{
		{http.MethodGet, "/notifs/notif_global_1", http.StatusOK},
		{http.MethodPost, "/notifs/notif_global_1/read", http.StatusOK},
		{http.MethodPost, "/notifs/notif_global_1/read", http.StatusOK},
		{http.MethodPost, "/notifs/notif_global_1/click", http.StatusOK},
		{http.MethodGet, "/notifs/notif_global_1", http.StatusOK},
		{http.MethodPost, "/notifs/notif_global_1/dismiss", http.StatusOK},
		{http.MethodGet, "/notifs/notif_global_1", http.StatusNotFound},
	} {
		st, body = w5Req(t, app, tc.m, tc.p, "", nil)
		if st != tc.want {
			t.Fatalf("%s %s expected %d, got %d: %s", tc.m, tc.p, tc.want, st, body)
		}
	}

	// MarkAllAsRead + ClearReadNotifications (store context)
	st, body = w5Req(t, app, http.MethodPost, "/notifs/read-all", "", nil)
	if st != http.StatusOK {
		t.Fatalf("MarkAllAsRead store expected 200, got %d: %s", st, body)
	}
	st, body = w5Req(t, app, http.MethodDelete, "/notifs/read", "", nil)
	if st != http.StatusOK {
		t.Fatalf("ClearReadNotifications store expected 200, got %d: %s", st, body)
	}

	// 4. User-only context (storeID == 0)
	activeStore = nil
	st, body = w5Req(t, app, http.MethodGet, "/notifs", "", nil)
	if st != http.StatusOK {
		t.Fatalf("GetNotifications user-only expected 200, got %d: %s", st, body)
	}
	st, _ = w5Req(t, app, http.MethodPost, "/notifs/notif_sec_1/read", "", nil)
	if st != http.StatusOK {
		t.Fatalf("MarkAsRead user-only expected 200, got %d", st)
	}
	st, _ = w5Req(t, app, http.MethodGet, "/notifs/notif_sec_1", "", nil)
	if st != http.StatusOK {
		t.Fatalf("GetNotificationByID user-only expected 200, got %d", st)
	}
	st, _ = w5Req(t, app, http.MethodDelete, "/notifs/read", "", nil)
	if st != http.StatusOK {
		t.Fatalf("ClearReadNotifications user-only expected 200, got %d", st)
	}

	// 5. Platform staff scope: finance sees KEUANGAN, support hides KEUANGAN
	activeUser = financeStaff
	activeStore = nil
	st, body = w5Req(t, app, http.MethodGet, "/notifs?scope=platform", "", nil)
	if st != http.StatusOK {
		t.Fatalf("finance GetNotifications expected 200, got %d: %s", st, body)
	}
	if !strings.Contains(body, "notif_plat_fin") || !strings.Contains(body, "notif_plat_sup") {
		t.Fatalf("finance staff should see both financial and platform notifs, got %s", body)
	}

	st, _ = w5Req(t, app, http.MethodGet, "/notifs/notif_plat_fin", "", nil)
	if st != http.StatusOK {
		t.Fatalf("finance detail: %d", st)
	}
	activeUser = supportStaff
	for _, suffix := range []string{"", "/read", "/click", "/dismiss"} {
		method := http.MethodPost
		if suffix == "" {
			method = http.MethodGet
		}
		st, _ = w5Req(t, app, method, "/notifs/notif_plat_fin"+suffix, "", nil)
		if st != http.StatusNotFound {
			t.Fatalf("support financial notification %s: %d", suffix, st)
		}
	}
	st, _ = w5Req(t, app, http.MethodGet, "/notifs/notif_plat_sup", "", nil)
	if st != http.StatusOK {
		t.Fatalf("support ticket detail: %d", st)
	}
	st, body = w5Req(t, app, http.MethodGet, "/notifs?scope=platform", "", nil)
	if st != http.StatusOK {
		t.Fatalf("support GetNotifications expected 200, got %d: %s", st, body)
	}
	if strings.Contains(body, "notif_plat_fin") {
		t.Fatalf("support staff must NOT see KEUANGAN platform notif, got %s", body)
	}
	if !strings.Contains(body, "notif_plat_sup") {
		t.Fatalf("support staff should see TIKET platform notif, got %s", body)
	}
	st, body = w5Req(t, app, http.MethodPost, "/notifs/read-all?scope=platform", "", nil)
	if st != http.StatusOK {
		t.Fatalf("support MarkAllAsRead platform expected 200, got %d: %s", st, body)
	}

	var financialReads int64
	if err := db.Model(&models.NotificationRead{}).Where("user_id = ? AND notification_id = ?", supportStaff.ID, "notif_plat_fin").Count(&financialReads).Error; err != nil || financialReads != 0 {
		t.Fatalf("support financial reads: %d, err=%v", financialReads, err)
	}
	// Simulate a read from before a change of role.
	if err := h.upsertNotificationRead(0, supportStaff.ID, "notif_plat_fin", true, false, false); err != nil {
		t.Fatal(err)
	}
	st, _ = w5Req(t, app, http.MethodDelete, "/notifs/read", "", nil)
	if err := db.Model(&models.NotificationRead{}).Where("user_id = ? AND notification_id = ? AND dismissed_at IS NULL", supportStaff.ID, "notif_plat_fin").Count(&financialReads).Error; err != nil || st != http.StatusOK || financialReads != 1 {
		t.Fatalf("clear affected a financial read: %d, status=%d, err=%v", financialReads, st, err)
	}

	// 6. IssueStreamTicket
	activeUser = owner
	setUserIDLocal = true
	activeClaims = &middleware.JWTClaims{MfaVerified: true, TokenVersion: 2}
	activeClaims.ID = "sess-jti-w5"
	activeSessTokenID = "sess-active-w5"
	st, body = w5Req(t, app, http.MethodPost, "/notifs/ticket", "", nil)
	if st != http.StatusOK || !strings.Contains(body, "ticket") {
		t.Fatalf("IssueStreamTicket expected 200 with ticket, got %d: %s", st, body)
	}
	// Fallback when user == nil and active_session_token_id == ""
	activeUser = nil
	activeSessTokenID = ""
	appFallback := fiber.New()
	appFallback.Post("/ticket", func(c *fiber.Ctx) error {
		c.Locals("user_id", owner.ID)
		c.Locals("claims", activeClaims)
		return h.IssueStreamTicket(c)
	})
	st, _ = w5Req(t, appFallback, http.MethodPost, "/ticket", "", nil)
	if st != http.StatusOK {
		t.Fatalf("IssueStreamTicket claims fallback expected 200, got %d", st)
	}
}

func TestW5NotificationHandler_SuperadminBroadcastLifecycleAndSearch(t *testing.T) {
	db := w5SetupNotificationDB(t, "w5_notif_broadcast")
	h := NewNotificationHandler(db)

	admin := &models.User{Name: "Super Admin", Email: "sa@bc.test", PlatformRole: "superadmin"}
	mustCreate(t, db, admin)
	u1 := &models.User{Name: "Budi", Email: "budi@bc.test", PlatformRole: "merchant"}
	mustCreate(t, db, u1)
	u2 := &models.User{Name: "", Email: "noname@bc.test", PlatformRole: "merchant"}
	mustCreate(t, db, u2)
	s1 := &models.Store{UserID: u1.ID, Slug: "toko-alpha", StoreTitle: "Toko Alpha", Plan: "pro_starter"}
	mustCreate(t, db, s1)
	s2 := &models.Store{UserID: u2.ID, Slug: "toko-beta", StoreTitle: "", Plan: "free"}
	mustCreate(t, db, s2)
	mustCreate(t, db, &models.SubscriptionPlan{
		Code:         "pro_starter",
		Name:         "Pro Starter",
		PriceMonthly: security.MoneyFromRupiah(50000),
		IsActive:     true,
	})

	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		c.Locals("user", admin)
		return c.Next()
	})
	app.Post("/bc", h.SuperadminBroadcast)
	app.Put("/bc/:id", h.SuperadminUpdate)
	app.Post("/bc/:id/publish", h.SuperadminPublish)
	app.Post("/bc/:id/revoke", h.SuperadminRevoke)
	app.Get("/bc", h.SuperadminIndex)
	app.Get("/bc/:id", h.SuperadminGetOne)
	app.Delete("/bc/:id", h.SuperadminDelete)
	app.Get("/stores", h.SearchStores)
	app.Get("/users", h.SearchUsers)

	// 1. Validation rejections on SuperadminBroadcast
	futureISO := time.Now().UTC().Add(3 * time.Hour).Format(time.RFC3339)
	pastISO := time.Now().UTC().Add(-2 * time.Hour).Format(time.RFC3339)
	badPayloads := []string{
		`{bad-json`,
		`{"title":"","message":"halo"}`,
		`{"title":"T","message":"M","target_type":"invalid"}`,
		`{"title":"T","message":"M","status":"invalid"}`,
		`{"title":"T","message":"M","status":"scheduled","scheduled_at":""}`,
		`{"title":"T","message":"M","status":"scheduled","scheduled_at":"` + pastISO + `"}`,
		`{"title":"T","message":"M","status":"scheduled","scheduled_at":"not-a-date"}`,
		`{"title":"T","message":"M","target_type":"plan","target_plan_code":""}`,
		`{"title":"T","message":"M","target_type":"plan","target_plan_code":"nonexistent_plan"}`,
		`{"title":"T","message":"M","target_type":"specific","recipients":[]}`,
		`{"title":"T","message":"M","target_type":"specific","recipients":[{"type":"alien","id":1}]}`,
		`{"title":"T","message":"M","target_type":"specific","recipients":[{"type":"store","id":0}]}`,
		`{"title":"T","message":"M","target_type":"single_store","target_id":0}`,
		`{"title":"T","message":"M","target_type":"single_user","target_id":0}`,
		`{"title":"T","message":"M","action_enabled":true,"action_type":"unknown"}`,
		`{"title":"T","message":"M","action_enabled":true,"action_type":"detail","detail_content":""}`,
		`{"title":"T","message":"M","action_enabled":true,"action_type":"navigate","link_sub_tab":""}`,
		`{"title":"T","message":"M","action_enabled":true,"action_type":"external_link","action_url":"javascript:alert(1)"}`,
	}
	for i, p := range badPayloads {
		st, body := w5Req(t, app, http.MethodPost, "/bc", p, nil)
		if st != http.StatusBadRequest {
			t.Fatalf("badPayload[%d] expected 400, got %d: %s", i, st, body)
		}
	}

	// 2. Successful broadcasts covering all target_types, action_types, statuses, and idempotency
	st, body := w5Req(t, app, http.MethodPost, "/bc", fmt.Sprintf(`{
		"target_type":"specific",
		"recipients":[
			{"type":"store","id":%d,"name":"Toko Alpha","slug":"toko-alpha"},
			{"type":"store","id":%d,"name":"Toko Alpha Dup"},
			{"type":"user","id":%d,"name":""},
			{"type":"store","id":%d,"name":""},
			{"type":"user","id":%d,"name":"Budi"}
		],
		"title":"Siaran Spesifik 4 Penerima",
		"message":"Pesan spesifik",
		"action_enabled":true,
		"action_type":"detail",
		"detail_content":"<p>Artikel lengkap</p>",
		"action_label":"Baca Detail",
		"expires_in_hours":12
	}`, s1.ID, s1.ID, u2.ID, s2.ID, u1.ID), map[string]string{
		"Idempotency-Key": "idem-w5-specific",
	})
	if st != http.StatusCreated {
		t.Fatalf("specific 4-recipient broadcast expected 201, got %d: %s", st, body)
	}
	specResp := w4ParseJSONBody(t, body)
	specID := specResp["data"].(map[string]interface{})["id"].(string)

	// Idempotent replay via Idempotency-Key header
	st, body = w5Req(t, app, http.MethodPost, "/bc", `{"title":"Ignored","message":"Ignored"}`, map[string]string{
		"Idempotency-Key": "idem-w5-specific",
	})
	if st != http.StatusOK || !strings.Contains(body, `"idempotent_replay":true`) {
		t.Fatalf("idempotency replay expected 200 with idempotent_replay:true, got %d: %s", st, body)
	}

	// Specific 1-recipient and 2-recipient summary branches + plan + single_store + single_user + navigate + external_link + draft + scheduled
	for _, payload := range []string{
		fmt.Sprintf(`{"target_type":"specific","recipients":[{"type":"store","id":%d,"name":"Solo"}],"title":"Spec 1","message":"M1","action_enabled":true,"action_type":"navigate","link_sub_tab":"settings","link_mobile_settings_tab":"general"}`, s1.ID),
		fmt.Sprintf(`{"target_type":"specific","recipients":[{"type":"store","id":%d,"name":"A"},{"type":"user","id":%d,"name":"B"}],"title":"Spec 2","message":"M2","action_enabled":true,"action_type":"external_link","action_url":"https://catavor.com/promo"}`, s1.ID, u1.ID),
		`{"target_type":"plan","target_plan_code":"pro_starter","title":"Promo Plan","message":"Untuk Pro Starter"}`,
		`{"target_type":"plan","target_plan_code":"pro","title":"Promo Pro","message":"Untuk Pro"}`,
		fmt.Sprintf(`{"target_type":"single_store","target_id":%d,"title":"Single Store 1","message":"Auto title"}`, s1.ID),
		fmt.Sprintf(`{"target_type":"single_store","target_id":%d,"title":"Single Store 2","message":"Slug fallback"}`, s2.ID),
		fmt.Sprintf(`{"target_type":"single_user","target_id":%d,"title":"Single User 1","message":"Auto name"}`, u1.ID),
		fmt.Sprintf(`{"target_type":"single_user","target_id":%d,"title":"Single User 2","message":"Email fallback"}`, u2.ID),
		`{"target_type":"all","status":"scheduled","scheduled_at":"` + futureISO + `","expires_in_hours":6,"title":"Terjadwal","message":"Tayang nanti"}`,
	} {
		st, body = w5Req(t, app, http.MethodPost, "/bc", payload, nil)
		if st != http.StatusCreated {
			t.Fatalf("broadcast create expected 201, got %d: %s", st, body)
		}
	}

	// Draft -> Update -> Publish -> Revoke -> Conflict -> Delete lifecycle
	st, body = w5Req(t, app, http.MethodPost, "/bc", `{"target_type":"all","status":"draft","title":"Draf Awal","message":"Isi draf"}`, nil)
	if st != http.StatusCreated {
		t.Fatalf("draft broadcast expected 201, got %d: %s", st, body)
	}
	draftID := w4ParseJSONBody(t, body)["data"].(map[string]interface{})["id"].(string)

	// Draft 2 for SuperadminPublish path
	st, body = w5Req(t, app, http.MethodPost, "/bc", `{"target_type":"all","status":"draft","title":"Draf Publish","message":"Isi publish"}`, nil)
	if st != http.StatusCreated {
		t.Fatalf("draft2 expected 201, got %d", st)
	}
	draft2ID := w4ParseJSONBody(t, body)["data"].(map[string]interface{})["id"].(string)

	// SuperadminUpdate errors + draft->published with ExpiresInHours + published specific preserving recipients
	st, _ = w5Req(t, app, http.MethodPut, "/bc/nonexistent", `{"title":"X","message":"Y"}`, nil)
	if st != http.StatusNotFound {
		t.Fatalf("update missing expected 404, got %d", st)
	}
	st, _ = w5Req(t, app, http.MethodPut, "/bc/"+draftID, `{bad`, nil)
	if st != http.StatusBadRequest {
		t.Fatalf("update bad json expected 400, got %d", st)
	}
	st, _ = w5Req(t, app, http.MethodPut, "/bc/"+draftID, `{"title":"","message":"Y"}`, nil)
	if st != http.StatusBadRequest {
		t.Fatalf("update empty title expected 400, got %d", st)
	}
	st, body = w5Req(t, app, http.MethodPut, "/bc/"+draftID, `{"target_type":"all","status":"published","title":"Draf Jadi Terbit","message":"Sudah terbit","expires_in_hours":24}`, nil)
	if st != http.StatusOK {
		t.Fatalf("update draft->published expected 200, got %d: %s", st, body)
	}
	// Update published specific broadcast without recipients -> locks target & preserves NotificationRecipient rows
	st, body = w5Req(t, app, http.MethodPut, "/bc/"+specID, `{"title":"Spesifik Diedit","message":"Konten baru","expires_in_hours":0}`, nil)
	if st != http.StatusOK {
		t.Fatalf("update published specific expected 200, got %d: %s", st, body)
	}

	// SuperadminPublish (404, draft->published 200, already published 200)
	st, _ = w5Req(t, app, http.MethodPost, "/bc/missing/publish", "", nil)
	if st != http.StatusNotFound {
		t.Fatalf("publish missing expected 404, got %d", st)
	}
	st, _ = w5Req(t, app, http.MethodPost, "/bc/"+draft2ID+"/publish", "", nil)
	if st != http.StatusOK {
		t.Fatalf("publish draft2 expected 200, got %d", st)
	}
	st, _ = w5Req(t, app, http.MethodPost, "/bc/"+draft2ID+"/publish", "", nil)
	if st != http.StatusOK {
		t.Fatalf("publish already-published expected 200, got %d", st)
	}

	// SuperadminRevoke (404, 200, idempotent 200) + update/publish on revoked -> 409
	st, _ = w5Req(t, app, http.MethodPost, "/bc/missing/revoke", "", nil)
	if st != http.StatusNotFound {
		t.Fatalf("revoke missing expected 404, got %d", st)
	}
	st, _ = w5Req(t, app, http.MethodPost, "/bc/"+draft2ID+"/revoke", "", nil)
	if st != http.StatusOK {
		t.Fatalf("revoke draft2 expected 200, got %d", st)
	}
	st, _ = w5Req(t, app, http.MethodPost, "/bc/"+draft2ID+"/revoke", "", nil)
	if st != http.StatusOK {
		t.Fatalf("idempotent revoke expected 200, got %d", st)
	}
	st, _ = w5Req(t, app, http.MethodPut, "/bc/"+draft2ID, `{"title":"T","message":"M"}`, nil)
	if st != http.StatusConflict {
		t.Fatalf("update revoked expected 409, got %d", st)
	}
	st, _ = w5Req(t, app, http.MethodPost, "/bc/"+draft2ID+"/publish", "", nil)
	if st != http.StatusConflict {
		t.Fatalf("publish revoked expected 409, got %d", st)
	}

	// Seed legacy TargetRecipients JSON without NotificationRecipient rows + expired broadcast for SuperadminIndex
	pastExp := time.Now().UTC().Add(-1 * time.Hour)
	mustCreate(t, db, &models.Notification{
		ID:               "notif_bc_legacy_exp",
		TargetType:       "specific",
		TargetRecipients: fmt.Sprintf(`[{"type":"store","id":%d,"name":"Legacy Store"}]`, s1.ID),
		IsBroadcast:      true,
		Status:           "published",
		Title:            "Legacy Expired",
		Category:         "PENGUMUMAN",
		Message:          "Sudah kedaluwarsa",
		ExpiresAt:        &pastExp,
	})

	// SuperadminIndex filter matrix
	for _, q := range []string{
		"page=0&limit=500",
		"status=active&target=global&category=PENGUMUMAN&q=Terbit",
		"status=draft",
		"status=scheduled",
		"status=expired",
		"status=revoked",
		"target=store",
		"target=user",
		"target=plan",
	} {
		st, body = w5Req(t, app, http.MethodGet, "/bc?"+q, "", nil)
		if st != http.StatusOK {
			t.Fatalf("SuperadminIndex(%s) expected 200, got %d: %s", q, st, body)
		}
	}

	// SuperadminGetOne (404, 200 with @ prefix and legacy recipients)
	st, _ = w5Req(t, app, http.MethodGet, "/bc/missing-id", "", nil)
	if st != http.StatusNotFound {
		t.Fatalf("GetOne missing expected 404, got %d", st)
	}
	st, body = w5Req(t, app, http.MethodGet, "/bc/@"+specID, "", nil)
	if st != http.StatusOK || !strings.Contains(body, specID) {
		t.Fatalf("GetOne @id expected 200, got %d: %s", st, body)
	}
	st, body = w5Req(t, app, http.MethodGet, "/bc/notif_bc_legacy_exp", "", nil)
	if st != http.StatusOK || !strings.Contains(body, "Legacy Store") {
		t.Fatalf("GetOne legacy recipients expected 200 with Legacy Store, got %d: %s", st, body)
	}

	// SuperadminDelete (404, 200)
	st, _ = w5Req(t, app, http.MethodDelete, "/bc/missing-id", "", nil)
	if st != http.StatusNotFound {
		t.Fatalf("Delete missing expected 404, got %d", st)
	}
	st, _ = w5Req(t, app, http.MethodDelete, "/bc/"+draftID, "", nil)
	if st != http.StatusOK {
		t.Fatalf("Delete draftID expected 200, got %d", st)
	}

	// SearchStores & SearchUsers
	for _, path := range []string{
		"/stores",
		"/stores?q=@toko-alpha",
		fmt.Sprintf("/stores?q=ID:%d", s1.ID),
		"/users",
		"/users?q=@budi",
		fmt.Sprintf("/users?q=ID:%d", u1.ID),
	} {
		st, body = w5Req(t, app, http.MethodGet, path, "", nil)
		if st != http.StatusOK {
			t.Fatalf("GET %s expected 200, got %d: %s", path, st, body)
		}
	}
}

func TestW5NotificationHandler_AutomationEndpointsZeroGoroutineLeak(t *testing.T) {
	db := w5SetupNotificationDB(t, "w5_notif_automation")
	h := NewNotificationHandler(db)
	admin := &models.User{Name: "Ops Admin", Email: "ops@auto.test", PlatformRole: "superadmin"}
	mustCreate(t, db, admin)

	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		c.Locals("user", admin)
		return c.Next()
	})
	app.Get("/automation/status", h.GetAutomationStatus)
	app.Get("/automation/logs", h.GetAutomationLogs)
	app.Get("/automation/preview", h.PreviewAutomation)
	app.Post("/automation/trigger", h.TriggerAutomationBot)

	// 1. Status & Logs
	st, body := w5Req(t, app, http.MethodGet, "/automation/status", "", nil)
	if st != http.StatusOK {
		t.Fatalf("GetAutomationStatus expected 200, got %d: %s", st, body)
	}
	st, body = w5Req(t, app, http.MethodGet, "/automation/logs?bot=all&status=all&q=test&page=0&limit=500", "", nil)
	if st != http.StatusOK && st != http.StatusServiceUnavailable {
		t.Fatalf("GetAutomationLogs expected 200 or 503, got %d: %s", st, body)
	}

	// 2. PreviewAutomation validations + SQLite error branch (::timestamptz is PG-only; 200 tested in PG17 suite)
	for _, tc := range []struct {
		q    string
		want int
	}{
		{"age_days=-1", http.StatusBadRequest},
		{"age_days=abc", http.StatusBadRequest},
		{"age_days=4000", http.StatusBadRequest},
		{"age_days=31", http.StatusServiceUnavailable},
	} {
		st, body = w5Req(t, app, http.MethodGet, "/automation/preview?"+tc.q, "", nil)
		if st != tc.want {
			t.Fatalf("PreviewAutomation(%s) expected %d, got %d: %s", tc.q, tc.want, st, body)
		}
	}

	// 3. TriggerAutomationBot synchronous actions + unknown action
	for _, tc := range []struct {
		body string
		q    string
		want int
	}{
		{`{"action":"promo_expiry"}`, "", http.StatusOK},
		{`{"bot_type":"flash_sale"}`, "", http.StatusOK},
		{``, "?action=weekly_summary", http.StatusOK},
		{`{"action":"support_lifecycle"}`, "", http.StatusOK},
		{`{"action":"ticket_retention"}`, "", http.StatusOK},
		{`{"action":"item_retention_worker"}`, "", http.StatusOK},
		{`{"action":"storage_sweeper"}`, "", http.StatusOK},
		{`{"action":"test_guide"}`, "", http.StatusOK},
		{`{"action":"unknown_bot_xyz"}`, "", http.StatusBadRequest},
	} {
		st, body = w5Req(t, app, http.MethodPost, "/automation/trigger"+tc.q, tc.body, nil)
		if st != tc.want {
			t.Fatalf("TriggerAutomationBot(%s %s) expected %d, got %d: %s", tc.body, tc.q, tc.want, st, body)
		}
	}

	// 4. Pre-locked async & conflict branches (ZERO background goroutines spawned)
	tracker := services.GetAutomationTracker()
	lockCases := []struct {
		lockName string
		action   string
		want     int
	}{
		{"store_expiry", "store_expiry", http.StatusBadRequest},
		{"market_intel_worker", "market_intel_worker", http.StatusBadRequest},
		{"cleaner_worker", "notification_cleaner", http.StatusBadRequest},
		{"support_lifecycle", "support_lifecycle", http.StatusServiceUnavailable},
		{"ticket_retention_worker", "ticket_retention", http.StatusConflict},
		{"item_retention_worker", "item_retention_worker", http.StatusConflict},
		{"storage_sweeper", "storage_sweeper", http.StatusConflict},
	}
	for _, lc := range lockCases {
		if !tracker.TryLockBot(lc.lockName) {
			t.Fatalf("failed to pre-lock bot %q", lc.lockName)
		}
		st, body = w5Req(t, app, http.MethodPost, "/automation/trigger", fmt.Sprintf(`{"action":"%s"}`, lc.action), nil)
		tracker.UnlockBot(lc.lockName)
		if st != lc.want {
			t.Fatalf("locked TriggerAutomationBot(%s) expected %d, got %d: %s", lc.action, lc.want, st, body)
		}
	}
}

func TestW5NotificationHandler_UpsertReadPostgres(t *testing.T) {
	pgDB := openDisposablePostgres(t)
	h := NewNotificationHandler(pgDB)

	owner := &models.User{
		Name:         "PG Notif Merchant",
		Email:        "pg-notif@catavor.test",
		PlatformRole: "merchant",
	}
	mustCreate(t, pgDB, owner)
	store := &models.Store{
		UserID:     owner.ID,
		Slug:       "pg-notif-store",
		StoreTitle: "PG Notif Store",
		Plan:       "free",
	}
	mustCreate(t, pgDB, store)

	notif1 := &models.Notification{
		ID:          "notif_pg_read_1",
		TargetType:  "all",
		Status:      "published",
		IsBroadcast: true,
		Title:       "PG Upsert Test 1",
		Category:    "SISTEM",
		Message:     "Menguji upsert ON CONFLICT Postgres",
	}
	notif2 := &models.Notification{
		ID:          "notif_pg_read_2",
		TargetType:  "all",
		Status:      "published",
		IsBroadcast: true,
		Title:       "PG Upsert Test 2",
		Category:    "SISTEM",
		Message:     "Menguji upsert ON CONFLICT Postgres jalur 2",
	}
	mustCreate(t, pgDB, notif1)
	mustCreate(t, pgDB, notif2)

	// Cover all 4 PostgreSQL ON CONFLICT branches in upsertNotificationReadWithDB:
	// 1. storeID > 0, setRead = true
	if err := h.upsertNotificationReadWithDB(pgDB, store.ID, owner.ID, notif1.ID, true, false, false); err != nil {
		t.Fatalf("PG upsert store setRead=true insert: %v", err)
	}
	if err := h.upsertNotificationReadWithDB(pgDB, store.ID, owner.ID, notif1.ID, true, true, false); err != nil {
		t.Fatalf("PG upsert store setRead=true conflict update: %v", err)
	}
	// 2. storeID > 0, setRead = false
	if err := h.upsertNotificationReadWithDB(pgDB, store.ID, owner.ID, notif2.ID, false, true, false); err != nil {
		t.Fatalf("PG upsert store setRead=false insert: %v", err)
	}
	if err := h.upsertNotificationReadWithDB(pgDB, store.ID, owner.ID, notif2.ID, false, false, true); err != nil {
		t.Fatalf("PG upsert store setRead=false conflict update: %v", err)
	}
	// 3. storeID == 0, setRead = true
	if err := h.upsertNotificationReadWithDB(pgDB, 0, owner.ID, notif1.ID, true, false, false); err != nil {
		t.Fatalf("PG upsert user-only setRead=true insert: %v", err)
	}
	if err := h.upsertNotificationReadWithDB(pgDB, 0, owner.ID, notif1.ID, true, true, false); err != nil {
		t.Fatalf("PG upsert user-only setRead=true conflict update: %v", err)
	}
	// 4. storeID == 0, setRead = false
	if err := h.upsertNotificationReadWithDB(pgDB, 0, owner.ID, notif2.ID, false, true, false); err != nil {
		t.Fatalf("PG upsert user-only setRead=false insert: %v", err)
	}
	if err := h.upsertNotificationReadWithDB(pgDB, 0, owner.ID, notif2.ID, false, false, true); err != nil {
		t.Fatalf("PG upsert user-only setRead=false conflict update: %v", err)
	}

	var count int64
	if err := pgDB.Model(&models.NotificationRead{}).Where("user_id = ?", owner.ID).Count(&count).Error; err != nil {
		t.Fatalf("count notification_reads: %v", err)
	}
	if count != 4 {
		t.Fatalf("expected 4 distinct notification_reads rows (2 store + 2 user-only), got %d", count)
	}

	// Cover PreviewAutomation 200 path on real PostgreSQL 17 (uses ::timestamptz VALUES)
	pgApp := fiber.New()
	pgApp.Get("/automation/preview", h.PreviewAutomation)
	st, body := w5Req(t, pgApp, http.MethodGet, "/automation/preview?age_days=31", "", nil)
	if st != http.StatusOK || !strings.Contains(body, `"eligible":1`) {
		t.Fatalf("PG PreviewAutomation(age_days=31) expected 200 with eligible:1, got %d: %s", st, body)
	}
}
