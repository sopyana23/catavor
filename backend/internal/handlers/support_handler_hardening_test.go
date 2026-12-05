package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/storage"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func w3SetupSupportDB(t *testing.T) *gorm.DB {
	t.Helper()
	dsn := fmt.Sprintf("file:w3_support_%d?mode=memory&cache=shared", time.Now().UnixNano())
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.SupportTicket{},
		&models.SupportMessage{},
		&models.SupportAttachment{},
		&models.SupportCannedResponse{},
		&models.HelpArticle{},
		&models.Notification{},
		&models.ActivityLog{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
	); err != nil {
		t.Fatalf("automigrate support: %v", err)
	}
	return db
}

func TestW3SupportHandler_NilDBUnauthAndHelperGuards(t *testing.T) {
	// 1. SeedDefaultCannedResponses(nil) & recordSupportAdminActivity(nil) never panic
	SeedDefaultCannedResponses(nil)
	recordSupportAdminActivity(nil, nil, nil, "test", "title", "desc", nil)

	// 2. isUniqueConstraintErr & isAllowedTicketStatusTransition & storageKeyFromInput & resolveInsideRoot
	if isUniqueConstraintErr(nil) || isUniqueConstraintErr(fmt.Errorf("random error")) {
		t.Fatalf("isUniqueConstraintErr false positive")
	}
	if !isUniqueConstraintErr(fmt.Errorf("UNIQUE constraint failed")) || !isUniqueConstraintErr(fmt.Errorf("duplicate key value")) {
		t.Fatalf("isUniqueConstraintErr missed unique err")
	}
	if !isAllowedTicketStatusTransition("open", "open") {
		t.Fatalf("same-status transition should be allowed")
	}
	if got := storageKeyFromInput("", "https://catavor.com/storage/private/support/tickets/proof.png"); got != "private/support/tickets/proof.png" {
		t.Fatalf("storageKeyFromInput URL fallback = %q", got)
	}
	if got := storageKeyFromInput("", ""); got != "" {
		t.Fatalf("storageKeyFromInput empty = %q", got)
	}
	if _, ok := resolveInsideRoot("", "a.png"); ok {
		t.Fatalf("resolveInsideRoot empty root should fail")
	}
	if _, ok := resolveInsideRoot(t.TempDir(), `C:\evil.txt`); ok {
		t.Fatalf("resolveInsideRoot drive path should fail")
	}
	if _, ok := resolveInsideRoot(t.TempDir(), "../escape.txt"); ok {
		t.Fatalf("resolveInsideRoot traversal should fail")
	}

	// 3. Idempotency helper cap eviction & truncation (cleanup restores global map)
	t.Cleanup(func() {
		supportIdemMu.Lock()
		supportIdemStore = make(map[string]supportIdempotencyEntry)
		supportIdemMu.Unlock()
	})
	longKey := buildSupportIdempotencyCacheKey("create_ticket", 7, strings.Repeat("k", 200))
	if longKey == "" {
		t.Fatalf("expected non-empty truncated cache key")
	}
	now := time.Now().UTC()
	supportIdemMu.Lock()
	supportIdemStore = make(map[string]supportIdempotencyEntry, maxSupportIdemEntries)
	supportIdemStore["expired-1"] = supportIdempotencyEntry{InFlight: false, ExpiresAt: now.Add(-time.Minute)}
	for i := 0; i < maxSupportIdemEntries; i++ {
		supportIdemStore[fmt.Sprintf("live-%d", i)] = supportIdempotencyEntry{
			InFlight:  i%2 == 1,
			ExpiresAt: now.Add(time.Duration(i+1) * time.Second),
		}
	}
	enforceSupportIdemCapLocked("incoming-new", now)
	if len(supportIdemStore) >= maxSupportIdemEntries {
		t.Fatalf("expected eviction below cap, got %d", len(supportIdemStore))
	}
	supportIdemStore = make(map[string]supportIdempotencyEntry)
	supportIdemMu.Unlock()

	// 4. Nil DB 503 guards across all SupportHandler endpoints
	nilH := NewSupportHandler(&config.Config{}, nil, nil)
	nilApp := fiber.New()
	nilApp.Get("/my", nilH.ListMyTickets)
	nilApp.Get("/my/:id", nilH.GetTicketDetails)
	nilApp.Post("/my/:id/read", nilH.MarkTicketAsRead)
	nilApp.Post("/my", nilH.CreateTicket)
	nilApp.Post("/my/:id/reply", nilH.ReplyTicket)
	nilApp.Get("/admin", nilH.ListAllTickets)
	nilApp.Get("/admin/:id", nilH.GetAdminTicketDetails)
	nilApp.Post("/admin/:id/reply", nilH.ReplyAsAdmin)
	nilApp.Put("/admin/:id/assign", nilH.AssignTicket)
	nilApp.Put("/admin/:id/status", nilH.UpdateTicketStatus)
	nilApp.Post("/my/:id/rate", nilH.RateTicket)
	nilApp.Post("/admin/:id/presence", nilH.UpdatePresence)
	nilApp.Get("/admin/:id/presence", nilH.GetPresence)
	nilApp.Get("/canned", nilH.ListCannedResponses)
	nilApp.Post("/canned", nilH.CreateCannedResponse)
	nilApp.Put("/canned/:id", nilH.UpdateCannedResponse)
	nilApp.Delete("/canned/:id", nilH.DeleteCannedResponse)
	nilApp.Post("/canned/reset", nilH.ResetDefaultCannedResponses)
	nilApp.Get("/kb", nilH.GetHelpArticles)
	nilApp.Get("/kb/:slug", nilH.GetHelpArticleBySlug)
	nilApp.Post("/kb/:id/vote", nilH.VoteHelpful)
	nilApp.Get("/ping", nilH.GetSupportTicketsPing)
	nilApp.Get("/att/:id", nilH.ServeAttachment)

	for _, ep := range []struct{ m, p string }{
		{http.MethodGet, "/my"}, {http.MethodGet, "/my/1"}, {http.MethodPost, "/my/1/read"},
		{http.MethodPost, "/my"}, {http.MethodPost, "/my/1/reply"}, {http.MethodGet, "/admin"},
		{http.MethodGet, "/admin/1"}, {http.MethodPost, "/admin/1/reply"}, {http.MethodPut, "/admin/1/assign"},
		{http.MethodPut, "/admin/1/status"}, {http.MethodPost, "/my/1/rate"}, {http.MethodPost, "/admin/1/presence"},
		{http.MethodGet, "/admin/1/presence"}, {http.MethodGet, "/canned"}, {http.MethodPost, "/canned"},
		{http.MethodPut, "/canned/1"}, {http.MethodDelete, "/canned/1"}, {http.MethodPost, "/canned/reset"},
		{http.MethodGet, "/kb"}, {http.MethodGet, "/kb/foo"}, {http.MethodPost, "/kb/1/vote"},
		{http.MethodGet, "/ping"}, {http.MethodGet, "/att/1"},
	} {
		if r, _ := doHardeningReq(t, nilApp, ep.m, ep.p, `{}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusServiceUnavailable {
			t.Fatalf("nil DB %s %s status=%d, want 503", ep.m, ep.p, r.StatusCode)
		}
	}

	// 5. Unauthenticated 401 guards on endpoints requiring user local
	db := w3SetupSupportDB(t)
	h := NewSupportHandler(&config.Config{}, nil, db)
	noAuthApp := fiber.New()
	noAuthApp.Get("/my", h.ListMyTickets)
	noAuthApp.Get("/my/:id", h.GetTicketDetails)
	noAuthApp.Post("/my/:id/read", h.MarkTicketAsRead)
	noAuthApp.Post("/my", h.CreateTicket)
	noAuthApp.Post("/my/:id/reply", h.ReplyTicket)
	noAuthApp.Post("/admin/:id/reply", h.ReplyAsAdmin)
	noAuthApp.Put("/admin/:id/assign", h.AssignTicket)
	noAuthApp.Post("/my/:id/rate", h.RateTicket)
	noAuthApp.Post("/admin/:id/presence", h.UpdatePresence)
	noAuthApp.Get("/admin/:id/presence", h.GetPresence)
	noAuthApp.Post("/canned", h.CreateCannedResponse)
	noAuthApp.Get("/ping", h.GetSupportTicketsPing)
	noAuthApp.Get("/att/:id", h.ServeAttachment)
	for _, ep := range []struct{ m, p string }{
		{http.MethodGet, "/my"}, {http.MethodGet, "/my/1"}, {http.MethodPost, "/my/1/read"},
		{http.MethodPost, "/my"}, {http.MethodPost, "/my/1/reply"}, {http.MethodPost, "/admin/1/reply"},
		{http.MethodPut, "/admin/1/assign"}, {http.MethodPost, "/my/1/rate"}, {http.MethodPost, "/admin/1/presence"},
		{http.MethodGet, "/admin/1/presence"}, {http.MethodPost, "/canned"}, {http.MethodGet, "/ping"},
		{http.MethodGet, "/att/1"},
	} {
		if r, _ := doHardeningReq(t, noAuthApp, ep.m, ep.p, `{}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusUnauthorized {
			t.Fatalf("unauth %s %s status=%d, want 401", ep.m, ep.p, r.StatusCode)
		}
	}
}

func TestW3SupportHandler_TicketsFiltersDIRBACAndLifecycle(t *testing.T) {
	w3WithNilGlobalDB(t)
	t.Cleanup(func() {
		supportIdemMu.Lock()
		supportIdemStore = make(map[string]supportIdempotencyEntry)
		supportIdemMu.Unlock()
		presenceMutex.Lock()
		ticketPresence = make(map[uint]map[uint]AdminPresenceInfo)
		presenceMutex.Unlock()
	})

	db := w3SetupSupportDB(t)
	w3SeedRBACRole(t, db, "support", "support:tickets:read", "support:tickets:reply")
	w3SeedRBACRole(t, db, "finance", "finance:orders:read")

	merchant := models.User{Email: "w3-supp-merch@test.com", Name: "Merchant W3", PlatformRole: "merchant"}
	supportStaff := models.User{Email: "w3-supp-agent@test.com", Name: "Agent W3", PlatformRole: "support"}
	financeStaff := models.User{Email: "w3-supp-fin@test.com", Name: "Fin W3", PlatformRole: "finance"}
	for _, u := range []*models.User{&merchant, &supportStaff, &financeStaff} {
		mustCreate(t, db, u)
	}
	store := models.Store{UserID: merchant.ID, Slug: "w3-supp-store", StoreTitle: "Toko Bantuan W3", Plan: "pro_business"}
	mustCreate(t, db, &store)

	privDir := t.TempDir()
	localDir := t.TempDir()
	// Create real PNG & PDF files in StoragePrivateRoot for buildSupportAttachment MIME verification & ServeAttachment
	pngBytes := []byte("\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde")
	pdfBytes := []byte("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n")
	ticketAttRel := filepath.Join("support", "tickets", "w3-proof.png")
	staffAttRel := filepath.Join("support", "staff", "w3-internal.pdf")
	if err := os.MkdirAll(filepath.Join(privDir, "support", "tickets"), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(privDir, "support", "staff"), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(privDir, ticketAttRel), pngBytes, 0644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(privDir, staffAttRel), pdfBytes, 0644); err != nil {
		t.Fatal(err)
	}

	cfg := &config.Config{
		StoragePrivateRoot: privDir,
		StorageLocalRoot:   localDir,
	}
	// Exercise local-disk MIME sniffing branch of buildSupportAttachment when h.storage == nil (sync os.Open/Close, no fasthttp.FS lock)
	localDiskH := NewSupportHandler(cfg, nil, db)
	if attBuilt, ok := localDiskH.buildSupportAttachment(1, AttachmentPayload{
		StorageKey: "private/support/tickets/w3-proof.png",
		FileURL:    "/storage/private/support/tickets/w3-proof.png",
		FileSize:   -1,
	}, time.Now().UTC()); !ok || attBuilt.FileType != "image/png" || attBuilt.FileSize <= 0 {
		t.Fatalf("buildSupportAttachment local-disk sniff failed: ok=%v att=%+v", ok, attBuilt)
	}
	// Use LocalStorageService for HTTP ServeAttachment so SendStream closes file handles cleanly on Windows
	h := NewSupportHandler(cfg, storage.NewLocalStorageService(cfg), db)

	var caller *models.User = &merchant
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		if caller != nil {
			c.Locals("user", caller)
		}
		return c.Next()
	})
	app.Get("/my", h.ListMyTickets)
	app.Get("/my/:id", h.GetTicketDetails)
	app.Post("/my/:id/read", h.MarkTicketAsRead)
	app.Post("/my", h.CreateTicket)
	app.Post("/my/:id/reply", h.ReplyTicket)
	app.Post("/my/:id/rate", h.RateTicket)
	app.Get("/admin", h.ListAllTickets)
	app.Get("/admin/:id", h.GetAdminTicketDetails)
	app.Post("/admin/:id/reply", h.ReplyAsAdmin)
	app.Put("/admin/:id/assign", h.AssignTicket)
	app.Put("/admin/:id/status", h.UpdateTicketStatus)
	app.Post("/admin/:id/presence", h.UpdatePresence)
	app.Get("/admin/:id/presence", h.GetPresence)
	app.Get("/ping", h.GetSupportTicketsPing)
	app.Get("/att/:id", h.ServeAttachment)

	jsonHdr := map[string]string{"Content-Type": "application/json"}

	// 1. CreateTicket validations
	for _, tc := range []struct {
		name string
		body string
		want int
	}{
		{"bad_json", `{bad`, http.StatusBadRequest},
		{"subject_too_long", fmt.Sprintf(`{"subject":%q,"message":"hi"}`, strings.Repeat("a", 205)), http.StatusUnprocessableEntity},
		{"empty_subject", `{"subject":"   ","message":"hi"}`, http.StatusUnprocessableEntity},
		{"invalid_category", `{"subject":"Test","category":"mars","message":"hi"}`, http.StatusUnprocessableEntity},
		{"invalid_priority", `{"subject":"Test","priority":"superurgent","message":"hi"}`, http.StatusUnprocessableEntity},
		{"empty_body_and_att", `{"subject":"Test","category":"billing","priority":"normal"}`, http.StatusUnprocessableEntity},
	} {
		r, b := doHardeningReq(t, app, http.MethodPost, "/my", tc.body, jsonHdr)
		if r.StatusCode != tc.want {
			t.Fatalf("CreateTicket %s status=%d body=%s, want %d", tc.name, r.StatusCode, b, tc.want)
		}
	}

	// CreateTicket with real local PNG attachment
	createBody := `{"subject":"Kendala Pembayaran W3","category":"billing","priority":"normal","message":"Mohon cek tagihan toko kami","store_slug":"w3-supp-store","attachments":[{"storage_key":"private/support/tickets/w3-proof.png","file_url":"/storage/private/support/tickets/w3-proof.png","file_name":"","file_size":-1,"file_type":""}]}`
	rCr, bCr := doHardeningReq(t, app, http.MethodPost, "/my", createBody, jsonHdr)
	if rCr.StatusCode != http.StatusCreated {
		t.Fatalf("CreateTicket happy status=%d body=%s, want 201", rCr.StatusCode, bCr)
	}
	var crResp struct {
		Data models.SupportTicket `json:"data"`
	}
	_ = json.Unmarshal([]byte(bCr), &crResp)
	tck := crResp.Data

	// Idempotent CreateTicket + replay returns cached 201 + X-Idempotent-Replay: true
	idemBody := `{"subject":"Tiket Idempotent W3","category":"general","priority":"low","message":"Pesan idempotent"}`
	idemHdr := map[string]string{"Content-Type": "application/json", "Idempotency-Key": "w3-idem-create-1"}
	if r, b := doHardeningReq(t, app, http.MethodPost, "/my", idemBody, idemHdr); r.StatusCode != http.StatusCreated {
		t.Fatalf("CreateTicket idempotent first status=%d body=%s", r.StatusCode, b)
	}
	rRep, _ := doHardeningReq(t, app, http.MethodPost, "/my", idemBody, idemHdr)
	if rRep.StatusCode != http.StatusCreated || rRep.Header.Get("X-Idempotent-Replay") != "true" {
		t.Fatalf("CreateTicket replay status=%d hdr=%q", rRep.StatusCode, rRep.Header.Get("X-Idempotent-Replay"))
	}

	// Simulate in-flight idempotency key -> 409 Conflict
	inFlightKey := buildSupportIdempotencyCacheKey("create_ticket", merchant.ID, "w3-inflight")
	supportIdemMu.Lock()
	supportIdemStore[inFlightKey] = supportIdempotencyEntry{InFlight: true, ExpiresAt: time.Now().UTC().Add(time.Minute)}
	supportIdemMu.Unlock()
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/my", `{"subject":"Dup","message":"msg"}`, map[string]string{"Content-Type": "application/json", "Idempotency-Key": "w3-inflight"}); r.StatusCode != http.StatusConflict {
		t.Fatalf("CreateTicket in-flight status=%d, want 409", r.StatusCode)
	}

	// 2. DI RBAC regression (database.DB == nil!): supportStaff creates store-scoped ticket by store_id, reads merchant's ticket via ListMyTickets & GetTicketDetails, gets non-zero Ping!
	caller = &supportStaff
	if r, b := doHardeningReq(t, app, http.MethodPost, "/my", fmt.Sprintf(`{"subject":"Tiket Staff Scoped","store_id":%d,"message":"Investigasi internal"}`, store.ID), jsonHdr); r.StatusCode != http.StatusCreated {
		t.Fatalf("staff DI RBAC CreateTicket by store_id status=%d body=%s", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/my?page=0&limit=500&store_slug=w3-supp-store&status=active&time_range=30d&q=#%s+toko+tagihan+extra1+extra2+extra3", tck.TicketNumber), "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, tck.TicketNumber) {
		t.Fatalf("staff DI RBAC ListMyTickets status=%d body=%s", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/my?store_id=%d&status=resolved&time_range=90d", store.ID), "", nil); r.StatusCode != http.StatusOK {
		t.Fatalf("ListMyTickets store_id/resolved/90d status=%d body=%s", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, app, http.MethodGet, "/my/"+tck.TicketNumber, "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, tck.TicketNumber) {
		t.Fatalf("staff DI RBAC GetTicketDetails status=%d body=%s", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, app, http.MethodGet, "/ping", "", nil); r.StatusCode != http.StatusOK || strings.Contains(b, `"unread_count":0`) {
		t.Fatalf("staff DI RBAC Ping should see open tickets: status=%d body=%s", r.StatusCode, b)
	}

	// Finance staff without support:tickets:read gets unread_count=0 on Ping
	caller = &financeStaff
	if r, b := doHardeningReq(t, app, http.MethodGet, "/ping", "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, `"unread_count":0`) {
		t.Fatalf("finance staff Ping should get 0: status=%d body=%s", r.StatusCode, b)
	}

	// 3. AssignTicket: missing 404, bad json 400, unknown target 404, non-staff target 422, valid DI RBAC support agent 200, self 200, release 200
	caller = &supportStaff
	if r, _ := doHardeningReq(t, app, http.MethodPut, "/admin/TCK-NOPE/assign", `{"self":true}`, jsonHdr); r.StatusCode != http.StatusNotFound {
		t.Fatalf("assign missing ticket status=%d, want 404", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPut, "/admin/"+tck.TicketNumber+"/assign", `{bad`, jsonHdr); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("assign bad json status=%d, want 400", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPut, "/admin/"+tck.TicketNumber+"/assign", `{"assigned_agent_id":99999}`, jsonHdr); r.StatusCode != http.StatusNotFound {
		t.Fatalf("assign missing agent status=%d, want 404", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPut, "/admin/"+tck.TicketNumber+"/assign", fmt.Sprintf(`{"assigned_agent_id":%d}`, merchant.ID), jsonHdr); r.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("assign non-staff agent status=%d, want 422", r.StatusCode)
	}
	if r, b := doHardeningReq(t, app, http.MethodPut, "/admin/"+tck.TicketNumber+"/assign", fmt.Sprintf(`{"assigned_agent_id":%d}`, supportStaff.ID), jsonHdr); r.StatusCode != http.StatusOK {
		t.Fatalf("assign DI RBAC support agent status=%d body=%s, want 200", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, app, http.MethodPut, "/admin/"+tck.TicketNumber+"/assign", `{"self":true}`, jsonHdr); r.StatusCode != http.StatusOK {
		t.Fatalf("assign self status=%d body=%s, want 200", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, app, http.MethodPut, "/admin/"+tck.TicketNumber+"/assign", `{}`, jsonHdr); r.StatusCode != http.StatusOK {
		t.Fatalf("assign release status=%d body=%s, want 200", r.StatusCode, b)
	}
	// Re-assign back to supportStaff for ListAllTickets assigned=me test
	_, _ = doHardeningReq(t, app, http.MethodPut, "/admin/"+tck.TicketNumber+"/assign", `{"self":true}`, jsonHdr)

	// 4. ReplyAsAdmin: SLA breach detection + internal note with PDF attachment (for DI RBAC ServeAttachment test!)
	pastDue := time.Now().UTC().Add(-2 * time.Hour)
	db.Model(&models.SupportTicket{}).Where("id = ?", tck.ID).Update("sla_due_at", pastDue)
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/admin/TCK-NOPE/reply", `{"message":"hi"}`, jsonHdr); r.StatusCode != http.StatusNotFound {
		t.Fatalf("admin reply missing ticket status=%d, want 404", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/admin/"+tck.TicketNumber+"/reply", `{bad`, jsonHdr); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("admin reply bad json status=%d, want 400", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/admin/"+tck.TicketNumber+"/reply", `{"message":""}`, jsonHdr); r.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("admin reply empty msg status=%d, want 422", r.StatusCode)
	}
	if r, b := doHardeningReq(t, app, http.MethodPost, "/admin/"+tck.TicketNumber+"/reply", `{"message":"Kami bantu cek sekarang ya.","is_internal_note":false}`, jsonHdr); r.StatusCode != http.StatusCreated {
		t.Fatalf("admin public reply status=%d body=%s", r.StatusCode, b)
	}
	var chkBreach models.SupportTicket
	db.First(&chkBreach, tck.ID)
	if !chkBreach.SLABreached || chkBreach.FirstResponseAt == nil {
		t.Fatalf("expected SLABreached=true and FirstResponseAt set")
	}

	// Internal note with PDF attachment (empty file_name/file_type to exercise filename/MIME inference in ServeAttachment)
	intReply := `{"message":"Catatan internal staf","is_internal_note":true,"attachments":[{"storage_key":"private/support/staff/w3-internal.pdf","file_url":"/storage/private/support/staff/w3-internal.pdf","file_name":"","file_type":"application/octet-stream"}]}`
	if r, b := doHardeningReq(t, app, http.MethodPost, "/admin/"+tck.TicketNumber+"/reply", intReply, jsonHdr); r.StatusCode != http.StatusCreated {
		t.Fatalf("admin internal reply status=%d body=%s", r.StatusCode, b)
	}

	// ServeAttachment DI RBAC (database.DB == nil!): supportStaff can download internal PDF; merchant gets 404!
	var staffAtt models.SupportAttachment
	db.Where("storage_key = ?", "private/support/staff/w3-internal.pdf").First(&staffAtt)
	if r, _ := doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/att/%d", staffAtt.ID), "", nil); r.StatusCode != http.StatusOK || r.Header.Get("Content-Security-Policy") == "" {
		t.Fatalf("staff DI RBAC ServeAttachment internal PDF status=%d csp=%q", r.StatusCode, r.Header.Get("Content-Security-Policy"))
	}
	caller = &merchant
	if r, _ := doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/att/%d", staffAtt.ID), "", nil); r.StatusCode != http.StatusNotFound {
		t.Fatalf("merchant internal attachment should be 404, got %d", r.StatusCode)
	}
	// Merchant downloading own PNG attachment (inferred filename + inline raster) + Ping with X-Store-Slug + MarkTicketAsRead
	var merchAtt models.SupportAttachment
	db.Where("storage_key = ?", "private/support/tickets/w3-proof.png").First(&merchAtt)
	if r, _ := doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/att/%d", merchAtt.ID), "", nil); r.StatusCode != http.StatusOK || !strings.HasPrefix(r.Header.Get("Content-Disposition"), "inline;") {
		t.Fatalf("merchant PNG attachment status=%d disp=%q", r.StatusCode, r.Header.Get("Content-Disposition"))
	}
	if r, _ := doHardeningReq(t, app, http.MethodGet, "/ping", "", map[string]string{"X-Store-Slug": "w3-supp-store"}); r.StatusCode != http.StatusOK {
		t.Fatalf("merchant ping with X-Store-Slug status=%d", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPost, fmt.Sprintf("/my/%d/read", tck.ID), "", nil); r.StatusCode != http.StatusOK {
		t.Fatalf("MarkTicketAsRead numeric status=%d", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/my/TCK-NOPE/read", "", nil); r.StatusCode != http.StatusNotFound {
		t.Fatalf("MarkTicketAsRead missing status=%d, want 404", r.StatusCode)
	}

	// 5. UpdateTicketStatus, ReplyTicket reopen & closed guard, RateTicket full matrix
	caller = &supportStaff
	if r, _ := doHardeningReq(t, app, http.MethodPut, "/admin/TCK-NOPE/status", `{"status":"resolved"}`, jsonHdr); r.StatusCode != http.StatusNotFound {
		t.Fatalf("status missing ticket=%d, want 404", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPut, "/admin/"+tck.TicketNumber+"/status", `{bad`, jsonHdr); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("status bad json=%d, want 400", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPut, "/admin/"+tck.TicketNumber+"/status", `{"status":"bogus"}`, jsonHdr); r.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("invalid status=%d, want 422", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPut, "/admin/"+tck.TicketNumber+"/status", `{"priority":"bogus"}`, jsonHdr); r.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("invalid priority=%d, want 422", r.StatusCode)
	}
	// Resolve ticket (also exercises priority "normal" -> "medium" and creates resolution system msg + notif)
	if r, b := doHardeningReq(t, app, http.MethodPut, "/admin/"+tck.TicketNumber+"/status", `{"status":"resolved","priority":"normal"}`, jsonHdr); r.StatusCode != http.StatusOK {
		t.Fatalf("resolve ticket status=%d body=%s", r.StatusCode, b)
	}

	// Merchant replies on resolved ticket -> auto-reopens to waiting_agent!
	caller = &merchant
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/my/"+tck.TicketNumber+"/reply", `{bad`, jsonHdr); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("reply bad json status=%d, want 400", r.StatusCode)
	}
	if r, b := doHardeningReq(t, app, http.MethodPost, "/my/"+tck.TicketNumber+"/reply", `{"message":"Masih ada kendala lanjutan"}`, map[string]string{"Content-Type": "application/json", "Idempotency-Key": "w3-reply-1"}); r.StatusCode != http.StatusCreated {
		t.Fatalf("merchant reopen reply status=%d body=%s", r.StatusCode, b)
	}
	// RateTicket while open/waiting_agent -> 400
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/my/"+tck.TicketNumber+"/rate", `{"rating":5}`, jsonHdr); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("rate open ticket status=%d, want 400", r.StatusCode)
	}

	// Close ticket -> merchant & admin replies rejected (400), closed->resolved transition rejected (422), merchant RateTicket validations + happy path + duplicate 409
	caller = &supportStaff
	if r, _ := doHardeningReq(t, app, http.MethodPut, "/admin/"+tck.TicketNumber+"/status", `{"status":"closed"}`, jsonHdr); r.StatusCode != http.StatusOK {
		t.Fatalf("close ticket status=%d", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/admin/"+tck.TicketNumber+"/reply", `{"message":"closed"}`, jsonHdr); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("admin reply closed status=%d, want 400", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPut, "/admin/"+tck.TicketNumber+"/status", `{"status":"resolved"}`, jsonHdr); r.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("closed->resolved status=%d, want 422", r.StatusCode)
	}
	caller = &merchant
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/my/"+tck.TicketNumber+"/reply", `{"message":"closed"}`, jsonHdr); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("merchant reply closed status=%d, want 400", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/my/TCK-NOPE/rate", `{"rating":5}`, jsonHdr); r.StatusCode != http.StatusNotFound {
		t.Fatalf("rate missing ticket status=%d, want 404", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/my/"+tck.TicketNumber+"/rate", `{bad`, jsonHdr); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("rate bad json status=%d, want 400", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/my/"+tck.TicketNumber+"/rate", `{"rating":6}`, jsonHdr); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("rate out of range status=%d, want 400", r.StatusCode)
	}
	if r, b := doHardeningReq(t, app, http.MethodPost, "/my/"+tck.TicketNumber+"/rate", fmt.Sprintf(`{"rating":5,"comment":"Sangat membantu","agent_id":%d}`, supportStaff.ID), jsonHdr); r.StatusCode != http.StatusOK {
		t.Fatalf("rate valid status=%d body=%s", r.StatusCode, b)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/my/"+tck.TicketNumber+"/rate", `{"rating":4}`, jsonHdr); r.StatusCode != http.StatusConflict {
		t.Fatalf("rate duplicate status=%d, want 409", r.StatusCode)
	}

	// 6. ListAllTickets rich filter combinations (including CSAT metrics, action_required, urgent, resolved, sla_breached, assigned=me/unassigned/id, time_range=30d/90d, q)
	caller = &supportStaff
	for _, qs := range []string{
		"page=0&limit=500&status=action_required&category=billing&priority=medium&sla_breached=true&assigned=me&time_range=30d&q=#" + tck.TicketNumber + "+toko+cek+w1+w2+w3",
		"status=urgent&assigned=unassigned&time_range=90d",
		fmt.Sprintf("status=resolved&assigned=%d", supportStaff.ID),
		"status=open",
	} {
		if r, b := doHardeningReq(t, app, http.MethodGet, "/admin?"+qs, "", nil); r.StatusCode != http.StatusOK {
			t.Fatalf("ListAllTickets %q status=%d body=%s", qs, r.StatusCode, b)
		}
	}
	// ListAllTickets assigned=me with nil user -> empty set
	caller = nil
	if r, b := doHardeningReq(t, app, http.MethodGet, "/admin?assigned=me", "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, `"count":0`) {
		t.Fatalf("ListAllTickets assigned=me nil user status=%d body=%s", r.StatusCode, b)
	}

	// 7. UpdatePresence & GetPresence by ticket_number + outer & inner map cap evictions!
	caller = &supportStaff
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/admin/TCK-INVALID-NONE/presence", `{"is_typing":true}`, jsonHdr); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("presence invalid ticket status=%d, want 400", r.StatusCode)
	}
	// Pre-populate ticketPresence to cap to exercise both stale sweep + oldest eviction in UpdatePresence!
	nowP := time.Now()
	presenceMutex.Lock()
	ticketPresence = make(map[uint]map[uint]AdminPresenceInfo, maxTicketPresenceTickets)
	ticketPresence[999990] = map[uint]AdminPresenceInfo{901: {AdminID: 901, LastSeen: nowP.Add(-time.Minute)}}
	for i := 1; i <= maxTicketPresenceTickets; i++ {
		tid := uint(500000 + i)
		ticketPresence[tid] = map[uint]AdminPresenceInfo{
			uint(i): {AdminID: uint(i), LastSeen: nowP.Add(-time.Duration(i%10) * time.Second)},
		}
	}
	presenceMutex.Unlock()
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/admin/"+tck.TicketNumber+"/presence", `{"is_typing":true}`, jsonHdr); r.StatusCode != http.StatusOK {
		t.Fatalf("UpdatePresence outer eviction status=%d", r.StatusCode)
	}
	// Fill inner admin map to maxTicketPresenceAdmins + stale entry to exercise inner eviction
	presenceMutex.Lock()
	ticketPresence[tck.ID] = make(map[uint]AdminPresenceInfo, maxTicketPresenceAdmins+1)
	ticketPresence[tck.ID][88888] = AdminPresenceInfo{AdminID: 88888, LastSeen: nowP.Add(-time.Minute)}
	for i := 1; i <= maxTicketPresenceAdmins; i++ {
		aid := uint(1000 + i)
		ticketPresence[tck.ID][aid] = AdminPresenceInfo{AdminID: aid, LastSeen: nowP.Add(-time.Duration(i%15) * time.Second)}
	}
	presenceMutex.Unlock()
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/admin/"+tck.TicketNumber+"/presence", `{"is_typing":false}`, jsonHdr); r.StatusCode != http.StatusOK {
		t.Fatalf("UpdatePresence inner eviction status=%d", r.StatusCode)
	}
	if r, b := doHardeningReq(t, app, http.MethodGet, "/admin/"+tck.TicketNumber+"/presence", "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, `"success":true`) {
		t.Fatalf("GetPresence by ticket_number status=%d body=%s", r.StatusCode, b)
	}
}

func TestW3SupportHandler_CannedResponsesAndKBEdges(t *testing.T) {
	t.Cleanup(func() {
		helpfulVoteDedup.mu.Lock()
		helpfulVoteDedup.seen = make(map[string]time.Time)
		helpfulVoteDedup.mu.Unlock()
	})
	db := w3SetupSupportDB(t)
	staff := models.User{Email: "w3-canned-staff@test.com", Name: "Canned Staff", PlatformRole: "superadmin"}
	mustCreate(t, db, &staff)

	h := NewSupportHandler(&config.Config{}, nil, db)
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		c.Locals("user", &staff)
		return c.Next()
	})
	app.Get("/canned", h.ListCannedResponses)
	app.Post("/canned", h.CreateCannedResponse)
	app.Put("/canned/:id", h.UpdateCannedResponse)
	app.Delete("/canned/:id", h.DeleteCannedResponse)
	app.Post("/canned/reset", h.ResetDefaultCannedResponses)
	app.Get("/kb", h.GetHelpArticles)
	app.Get("/kb/:slug", h.GetHelpArticleBySlug)
	app.Post("/kb/:id/vote", h.VoteHelpful)

	jsonHdr := map[string]string{"Content-Type": "application/json"}

	// SeedDefaultCannedResponses idempotency (second call returns early)
	SeedDefaultCannedResponses(db)
	SeedDefaultCannedResponses(db)

	// ListCannedResponses filters: page=0, limit=500, all=true, include_inactive=true, category, q
	if r, _ := doHardeningReq(t, app, http.MethodGet, "/canned?page=0&limit=500&category=billing&q=pembayaran&include_inactive=true", "", nil); r.StatusCode != http.StatusOK {
		t.Fatalf("ListCannedResponses filtered status=%d", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodGet, "/canned?all=true", "", nil); r.StatusCode != http.StatusOK {
		t.Fatalf("ListCannedResponses all=true status=%d", r.StatusCode)
	}

	// CreateCannedResponse validation & happy path
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/canned", `{bad`, jsonHdr); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("create canned bad json=%d, want 400", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/canned", fmt.Sprintf(`{"title":%q,"content":"isi"}`, strings.Repeat("x", 65)), jsonHdr); r.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("create canned long title=%d, want 422", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/canned", `{"title":"","content":""}`, jsonHdr); r.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("create canned empty=%d, want 422", r.StatusCode)
	}
	rCr, bCr := doHardeningReq(t, app, http.MethodPost, "/canned", `{"title":"Template Uji","shortcut":"/uji","category":"","content":"Halo uji","is_active":false,"sort_order":9}`, jsonHdr)
	if rCr.StatusCode != http.StatusCreated {
		t.Fatalf("create canned happy=%d body=%s", rCr.StatusCode, bCr)
	}
	var crCanned struct {
		Data models.SupportCannedResponse `json:"data"`
	}
	_ = json.Unmarshal([]byte(bCr), &crCanned)

	// UpdateCannedResponse validation & full field update
	if r, _ := doHardeningReq(t, app, http.MethodPut, "/canned/not-an-id", `{}`, jsonHdr); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("update canned bad id=%d, want 400", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPut, "/canned/999999", `{}`, jsonHdr); r.StatusCode != http.StatusNotFound {
		t.Fatalf("update canned missing=%d, want 404", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPut, fmt.Sprintf("/canned/%d", crCanned.Data.ID), `{bad`, jsonHdr); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("update canned bad json=%d, want 400", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPut, fmt.Sprintf("/canned/%d", crCanned.Data.ID), fmt.Sprintf(`{"title":%q}`, strings.Repeat("y", 65)), jsonHdr); r.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("update canned long title=%d, want 422", r.StatusCode)
	}
	if r, b := doHardeningReq(t, app, http.MethodPut, fmt.Sprintf("/canned/%d", crCanned.Data.ID), `{"title":"Template Baru","content":"Konten Baru","category":"technical","shortcut":"/baru","is_active":true,"sort_order":2}`, jsonHdr); r.StatusCode != http.StatusOK {
		t.Fatalf("update canned happy=%d body=%s", r.StatusCode, b)
	}

	// DeleteCannedResponse bad id & valid, then ResetDefaultCannedResponses
	if r, _ := doHardeningReq(t, app, http.MethodDelete, "/canned/bad-id", "", nil); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("delete canned bad id=%d, want 400", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodDelete, fmt.Sprintf("/canned/%d", crCanned.Data.ID), "", nil); r.StatusCode != http.StatusOK {
		t.Fatalf("delete canned valid=%d, want 200", r.StatusCode)
	}
	if r, b := doHardeningReq(t, app, http.MethodPost, "/canned/reset", "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, `"success":true`) {
		t.Fatalf("reset canned status=%d body=%s", r.StatusCode, b)
	}

	// Help articles & VoteHelpful edge cases (expired vote sweep + invalid ID)
	art := models.HelpArticle{Slug: "panduan-w3", Title: "Panduan W3", Category: "billing", Content: "Langkah bayar", IsPublished: true}
	mustCreate(t, db, &art)
	if r, b := doHardeningReq(t, app, http.MethodGet, "/kb?category=billing&q=bayar", "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, "panduan-w3") {
		t.Fatalf("GetHelpArticles status=%d body=%s", r.StatusCode, b)
	}
	if r, _ := doHardeningReq(t, app, http.MethodGet, "/kb/tidak-ada", "", nil); r.StatusCode != http.StatusNotFound {
		t.Fatalf("GetHelpArticleBySlug missing=%d, want 404", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, app, http.MethodPost, "/kb/bad-id/vote", "", nil); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("VoteHelpful bad id=%d, want 400", r.StatusCode)
	}
	helpfulVoteDedup.mu.Lock()
	helpfulVoteDedup.seen["stale-ip:999"] = time.Now().Add(-48 * time.Hour)
	helpfulVoteDedup.mu.Unlock()
	if r, _ := doHardeningReq(t, app, http.MethodPost, fmt.Sprintf("/kb/%d/vote", art.ID), "", nil); r.StatusCode != http.StatusOK {
		t.Fatalf("VoteHelpful valid=%d, want 200", r.StatusCode)
	}
}
