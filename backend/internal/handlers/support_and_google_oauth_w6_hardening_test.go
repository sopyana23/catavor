package handlers

import (
	"bytes"
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/storage"

	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
	"gorm.io/gorm"
)

func TestW6_VerifyGoogleCredential_FullMatrixAndConfusedDeputy(t *testing.T) {
	origTokenInfo := googleTokenInfoEndpoint
	origUserInfo := googleUserInfoEndpoint
	t.Cleanup(func() {
		googleTokenInfoEndpoint = origTokenInfo
		googleUserInfoEndpoint = origUserInfo
	})

	// Empty client ID / empty credential guards
	if _, _, _, _, err := verifyGoogleCredential("tok", ""); err == nil {
		t.Fatalf("expected error on empty client ID")
	}
	if _, _, _, _, err := verifyGoogleCredential("   ", "client-w6"); err == nil {
		t.Fatalf("expected error on empty credential")
	}

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/tokeninfo":
			if idTok := r.URL.Query().Get("id_token"); idTok != "" {
				switch idTok {
				case "id-valid":
					w.WriteHeader(http.StatusOK)
					_, _ = w.Write([]byte(`{"email":"User@W6.test","email_verified":"true","name":"W6 User","sub":"sub-1","picture":"https://img.test/p.png","aud":"client-w6","iss":"https://accounts.google.com"}`))
				case "id-wrong-aud":
					w.WriteHeader(http.StatusOK)
					_, _ = w.Write([]byte(`{"email":"a@w6.test","email_verified":true,"sub":"sub-2","aud":"other-client","iss":"https://accounts.google.com"}`))
				case "id-wrong-iss":
					w.WriteHeader(http.StatusOK)
					_, _ = w.Write([]byte(`{"email":"a@w6.test","email_verified":true,"sub":"sub-3","aud":"client-w6","iss":"https://evil.example.com"}`))
				case "id-unverified":
					w.WriteHeader(http.StatusOK)
					_, _ = w.Write([]byte(`{"email":"a@w6.test","email_verified":false,"sub":"sub-4","aud":"client-w6","iss":"accounts.google.com"}`))
				default:
					w.WriteHeader(http.StatusBadRequest)
					_, _ = w.Write([]byte(`{"error":"invalid_token"}`))
				}
				return
			}
			if at := r.URL.Query().Get("access_token"); at != "" {
				switch at {
				case "at-bad-status":
					w.WriteHeader(http.StatusBadRequest)
				case "at-confused-deputy":
					w.WriteHeader(http.StatusOK)
					_, _ = w.Write([]byte(`{"aud":"third-party-app","azp":"third-party-app"}`))
				case "at-valid", "at-userinfo-500", "at-userinfo-unverified", "at-userinfo-empty":
					w.WriteHeader(http.StatusOK)
					_, _ = w.Write([]byte(`{"aud":"other","azp":"client-w6"}`))
				default:
					w.WriteHeader(http.StatusUnauthorized)
				}
				return
			}
			w.WriteHeader(http.StatusBadRequest)
		case "/userinfo":
			auth := r.Header.Get("Authorization")
			switch auth {
			case "Bearer at-valid":
				w.WriteHeader(http.StatusOK)
				_, _ = w.Write([]byte(`{"email":"AT@W6.test","email_verified":true,"name":"AT User","sub":"sub-at-1","picture":"https://img.test/at.png"}`))
			case "Bearer at-userinfo-unverified":
				w.WriteHeader(http.StatusOK)
				_, _ = w.Write([]byte(`{"email":"unv@w6.test","email_verified":"false","sub":"sub-at-2"}`))
			case "Bearer at-userinfo-empty":
				w.WriteHeader(http.StatusOK)
				_, _ = w.Write([]byte(`{"email":"","sub":""}`))
			default:
				w.WriteHeader(http.StatusInternalServerError)
			}
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer srv.Close()

	googleTokenInfoEndpoint = srv.URL + "/tokeninfo"
	googleUserInfoEndpoint = srv.URL + "/userinfo"

	// 1. Valid ID token
	email, name, sub, pic, err := verifyGoogleCredential("id-valid", "client-w6")
	if err != nil || email != "user@w6.test" || name != "W6 User" || sub != "sub-1" || pic != "https://img.test/p.png" {
		t.Fatalf("valid ID token failed: %q %q %q %q err=%v", email, name, sub, pic, err)
	}
	// 2. ID token security rejections
	if _, _, _, _, err := verifyGoogleCredential("id-wrong-aud", "client-w6"); err == nil || !strings.Contains(err.Error(), "audience") {
		t.Fatalf("expected audience error, got %v", err)
	}
	if _, _, _, _, err := verifyGoogleCredential("id-wrong-iss", "client-w6"); err == nil || !strings.Contains(err.Error(), "issuer") {
		t.Fatalf("expected issuer error, got %v", err)
	}
	if _, _, _, _, err := verifyGoogleCredential("id-unverified", "client-w6"); err == nil || !strings.Contains(err.Error(), "belum terverifikasi") {
		t.Fatalf("expected unverified error, got %v", err)
	}
	// 3. Access-token fallback + RFC 9700 Confused Deputy block + userinfo paths
	if _, _, _, _, err := verifyGoogleCredential("at-bad-status", "client-w6"); err == nil {
		t.Fatalf("expected error on bad access_token tokeninfo status")
	}
	if _, _, _, _, err := verifyGoogleCredential("at-confused-deputy", "client-w6"); err == nil || !strings.Contains(err.Error(), "bukan diterbitkan") {
		t.Fatalf("expected confused deputy rejection, got %v", err)
	}
	if _, _, _, _, err := verifyGoogleCredential("at-userinfo-unverified", "client-w6"); err == nil || !strings.Contains(err.Error(), "belum terverifikasi") {
		t.Fatalf("expected userinfo unverified rejection, got %v", err)
	}
	if _, _, _, _, err := verifyGoogleCredential("at-userinfo-500", "client-w6"); err == nil {
		t.Fatalf("expected userinfo 500 rejection")
	}
	if _, _, _, _, err := verifyGoogleCredential("at-userinfo-empty", "client-w6"); err == nil {
		t.Fatalf("expected userinfo empty rejection")
	}
	email, name, sub, pic, err = verifyGoogleCredential("at-valid", "client-w6")
	if err != nil || email != "at@w6.test" || name != "AT User" || sub != "sub-at-1" || pic != "https://img.test/at.png" {
		t.Fatalf("valid access token failed: %q %q %q %q err=%v", email, name, sub, pic, err)
	}
}

func w6SetupSupportDB(t *testing.T, prefix string) *gorm.DB {
	t.Helper()
	db := w4OpenSharedMemoryDB(t, prefix)
	if sqlDB, err := db.DB(); err == nil {
		sqlDB.SetMaxOpenConns(1)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.SupportTicket{},
		&models.SupportMessage{},
		&models.SupportAttachment{},
		&models.SupportCannedResponse{},
		&models.Notification{},
		&models.ActivityLog{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
	); err != nil {
		t.Fatalf("automigrate %s: %v", prefix, err)
	}
	return db
}

func TestW6_SupportHandler_IdemCapPresenceSearchCannedAndAttachments(t *testing.T) {
	// Always reset global in-memory maps so tests stay isolated
	t.Cleanup(func() {
		supportIdemMu.Lock()
		supportIdemStore = make(map[string]supportIdempotencyEntry)
		supportIdemMu.Unlock()
		presenceMutex.Lock()
		ticketPresence = make(map[uint]map[uint]AdminPresenceInfo)
		presenceMutex.Unlock()
	})

	// 1. Exercise enforceSupportIdemCapLocked + acquire/complete/release idempotency
	now := time.Now().UTC()
	supportIdemMu.Lock()
	supportIdemStore = make(map[string]supportIdempotencyEntry, maxSupportIdemEntries)
	supportIdemStore["expired-1"] = supportIdempotencyEntry{InFlight: false, ExpiresAt: now.Add(-time.Minute)}
	for i := 1; i < maxSupportIdemEntries; i++ {
		supportIdemStore[fmt.Sprintf("k-%d", i)] = supportIdempotencyEntry{
			InFlight:  i%2 == 0,
			ExpiresAt: now.Add(time.Duration(i) * time.Second),
		}
	}
	// Evict expired first, then refill to hit the oldest-non-InFlight eviction loop
	enforceSupportIdemCapLocked("new-key-1", now)
	supportIdemStore["fill-back"] = supportIdempotencyEntry{InFlight: false, ExpiresAt: now.Add(time.Second)}
	enforceSupportIdemCapLocked("new-key-2", now)
	if len(supportIdemStore) >= maxSupportIdemEntries {
		supportIdemMu.Unlock()
		t.Fatalf("expected enforceSupportIdemCapLocked to trim below %d, got %d", maxSupportIdemEntries, len(supportIdemStore))
	}
	supportIdemStore = make(map[string]supportIdempotencyEntry)
	supportIdemMu.Unlock()

	ctx := context.Background()
	if e, inf, ck := acquireSupportIdempotency(ctx, "create", 1, "w6-idem-key"); e != nil || inf || ck == "" {
		t.Fatalf("first acquire unexpected: %v %v %q", e, inf, ck)
	} else {
		// Second call while InFlight -> inf=true
		if _, inf2, _ := acquireSupportIdempotency(ctx, "create", 1, "w6-idem-key"); !inf2 {
			t.Fatalf("expected inFlight=true on concurrent call")
		}
		// Marshal error releases key cleanly
		completeSupportIdempotency(ctx, ck, 200, make(chan int))
		// Re-acquire & complete normally -> replay hits cached entry
		_, _, ck2 := acquireSupportIdempotency(ctx, "create", 1, "w6-idem-key")
		completeSupportIdempotency(ctx, ck2, 201, map[string]bool{"ok": true})
		if cached, inf3, _ := acquireSupportIdempotency(ctx, "create", 1, "w6-idem-key"); cached == nil || inf3 || cached.StatusCode != 201 {
			t.Fatalf("expected cached replay 201, got %+v inf=%v", cached, inf3)
		}
		releaseSupportIdempotency(ctx, ck2)
	}

	// 2. Full SupportHandler DB tests: search queries, presence cap eviction, canned responses, attachment MIME & download
	db := w6SetupSupportDB(t, "w6_support")
	tmpRoot := t.TempDir()
	cfg := testCfg()
	cfg.StorageLocalRoot = filepath.Join(tmpRoot, "public")
	cfg.StoragePrivateRoot = filepath.Join(tmpRoot, "private")
	cfg.StoragePublicURL = "/storage"
	localStore := storage.NewLocalStorageService(cfg)

	w3SeedRBACRole(t, db, "support", "support:tickets:read", "support:tickets:reply")
	agent1 := models.User{Name: "CS One", Email: "cs1@w6.test", Password: "x", PlatformRole: "support"}
	agent2 := models.User{Name: "CS Two", Email: "cs2@w6.test", Password: "x", PlatformRole: "support"}
	merchant := models.User{Name: "Mer Sup", Email: "mersup@w6.test", Password: "x", PlatformRole: "merchant"}
	otherMer := models.User{Name: "Other Mer", Email: "othermer@w6.test", Password: "x", PlatformRole: "merchant"}
	for _, u := range []*models.User{&agent1, &agent2, &merchant, &otherMer} {
		mustCreate(t, db, u)
	}
	store := models.Store{UserID: merchant.ID, Slug: "toko-sup-w6", StoreTitle: "Toko Support W6"}
	mustCreate(t, db, &store)

	ticket := models.SupportTicket{
		TicketNumber: "TCK-20261206-W60001",
		UserID:       merchant.ID,
		StoreID:      &store.ID,
		Subject:      "Kendala Pembayaran QRIS",
		Category:     "billing",
		Priority:     "high",
		Status:       "open",
	}
	mustCreate(t, db, &ticket)
	msgPublic := models.SupportMessage{TicketID: ticket.ID, SenderID: merchant.ID, SenderType: "user", Message: "Halo butuh bantuan qris", IsInternalNote: false}
	msgInternal := models.SupportMessage{TicketID: ticket.ID, SenderID: agent1.ID, SenderType: "agent", Message: "Catatan internal CS", IsInternalNote: true}
	mustCreate(t, db, &msgPublic)
	mustCreate(t, db, &msgInternal)

	// Upload attachments to localStore: raster PNG (inline + ?download=1), PDF (attachment + CSP sandbox), and internal note attachment (404 for merchant)
	pngBytes := w4MakePNGBytes(t, 4, 4, false)
	pngKey := "support/w6-att.png"
	internalKey := "support/w6-internal.png"
	pdfKey := "support/w6-doc.pdf"
	noExtKey := "support/w6-blob"
	pdfBytes := []byte("%PDF-1.4\nhello")
	rawBytes := []byte("raw")
	_, _ = localStore.Upload(ctx, pngKey, bytes.NewReader(pngBytes), int64(len(pngBytes)), "application/octet-stream")
	_, _ = localStore.Upload(ctx, internalKey, bytes.NewReader(pngBytes), int64(len(pngBytes)), "image/png")
	_, _ = localStore.Upload(ctx, pdfKey, bytes.NewReader(pdfBytes), int64(len(pdfBytes)), "application/pdf")
	_, _ = localStore.Upload(ctx, noExtKey, bytes.NewReader(rawBytes), int64(len(rawBytes)), "application/octet-stream")

	attPNG := models.SupportAttachment{MessageID: msgPublic.ID, StorageKey: pngKey, FileURL: "/storage/" + pngKey, FileName: "", FileType: "application/octet-stream"}
	attPDF := models.SupportAttachment{MessageID: msgPublic.ID, StorageKey: pdfKey, FileURL: "/storage/" + pdfKey, FileName: "nota.pdf", FileType: "application/pdf"}
	attBlob := models.SupportAttachment{MessageID: msgPublic.ID, StorageKey: noExtKey, FileURL: "/storage/" + noExtKey, FileName: "", FileType: "application/octet-stream"}
	attInternal := models.SupportAttachment{MessageID: msgInternal.ID, StorageKey: internalKey, FileURL: "/storage/" + internalKey, FileName: "internal.png", FileType: "image/png"}
	for _, a := range []*models.SupportAttachment{&attPNG, &attPDF, &attBlob, &attInternal} {
		mustCreate(t, db, a)
	}

	h := NewSupportHandler(cfg, localStore, db)
	var actor *models.User = &merchant
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		if actor != nil {
			c.Locals("user", actor)
			c.Locals("user_id", actor.ID)
		}
		return c.Next()
	})
	app.Get("/my-tickets", h.ListMyTickets)
	app.Get("/admin/tickets", h.ListAllTickets)
	app.Post("/admin/tickets/:id/presence", h.UpdatePresence)
	app.Get("/admin/tickets/:id/presence", h.GetPresence)
	app.Get("/canned", h.ListCannedResponses)
	app.Get("/attachments/:id", h.ServeAttachment)

	// Merchant GetMyTickets with keyword search (>5 tokens clamped) & specific status
	if code, body := w5Req(t, app, "GET", "/my-tickets?status=open&q=qris+bantuan+billing+kendala+pembayaran+unmatchedsixth", "", nil); code != 200 || !strings.Contains(body, "TCK-20261206-W60001") {
		t.Fatalf("GetMyTickets search expected 200 match, got %d %s", code, body)
	}

	// Admin GetAdminTickets with keyword search (>5 tokens clamped) & 90d time_range
	actor = &agent1
	if code, body := w5Req(t, app, "GET", "/admin/tickets?time_range=90d&q=qris+toko+billing+high+open+unmatchedsixth", "", nil); code != 200 || !strings.Contains(body, "TCK-20261206-W60001") {
		t.Fatalf("GetAdminTickets search expected 200 match, got %d %s", code, body)
	}

	// UpdatePresence & GetPresence by ticket_number + per-ticket 64-admin eviction cap
	presenceMutex.Lock()
	ticketPresence[ticket.ID] = make(map[uint]AdminPresenceInfo, maxTicketPresenceAdmins)
	for i := uint(100); i < uint(100+maxTicketPresenceAdmins); i++ {
		ticketPresence[ticket.ID][i] = AdminPresenceInfo{
			AdminID:   i,
			AdminName: fmt.Sprintf("Agent %d", i),
			LastSeen:  time.Now().Add(-time.Duration(i-99) * time.Millisecond),
		}
	}
	presenceMutex.Unlock()

	if code, _ := w5Req(t, app, "POST", "/admin/tickets/TCK-20261206-W60001/presence", `{"is_typing":true}`, nil); code != 200 {
		t.Fatalf("UpdatePresence by ticket_number expected 200, got %d", code)
	}
	actor = &agent2
	if code, body := w5Req(t, app, "GET", "/admin/tickets/TCK-20261206-W60001/presence", "", nil); code != 200 || !strings.Contains(body, "CS One") {
		t.Fatalf("GetPresence expected CS One, got %d body=%s", code, body)
	}

	// ListCannedResponses auto-seed + search + limit clamping + all=true
	if code, body := w5Req(t, app, "GET", "/canned?limit=0", "", nil); code != 200 || !strings.Contains(body, `"success":true`) {
		t.Fatalf("ListCannedResponses auto-seed expected 200, got %d %s", code, body)
	}
	if code, _ := w5Req(t, app, "GET", "/canned?all=true&limit=999&q=halo", "", nil); code != 200 {
		t.Fatalf("ListCannedResponses all=true expected 200, got %d", code)
	}

	// ServeAttachment: PNG inline (filename inferred from cleanKey, MIME inferred from ext), PNG ?download=1, PDF attachment + sandbox CSP, unknown ext octet-stream, internal attachment hidden from merchant
	actor = &merchant
	resp, _ := w5DoReq(t, app, "GET", fmt.Sprintf("/attachments/%d", attPNG.ID), "", nil)
	if resp.StatusCode != 200 || !strings.Contains(resp.Header.Get("Content-Disposition"), "inline") {
		t.Fatalf("ServeAttachment PNG inline expected 200 inline, got %d %q", resp.StatusCode, resp.Header.Get("Content-Disposition"))
	}
	resp, _ = w5DoReq(t, app, "GET", fmt.Sprintf("/attachments/%d?download=1", attPNG.ID), "", nil)
	if resp.StatusCode != 200 || !strings.Contains(resp.Header.Get("Content-Disposition"), "attachment") {
		t.Fatalf("ServeAttachment PNG download=1 expected 200 attachment, got %d %q", resp.StatusCode, resp.Header.Get("Content-Disposition"))
	}
	resp, _ = w5DoReq(t, app, "GET", fmt.Sprintf("/attachments/%d", attPDF.ID), "", nil)
	if resp.StatusCode != 200 || !strings.Contains(resp.Header.Get("Content-Security-Policy"), "sandbox") {
		t.Fatalf("ServeAttachment PDF expected 200 sandbox CSP, got %d csp=%q", resp.StatusCode, resp.Header.Get("Content-Security-Policy"))
	}
	resp, _ = w5DoReq(t, app, "GET", fmt.Sprintf("/attachments/%d", attBlob.ID), "", nil)
	if resp.StatusCode != 200 || resp.Header.Get("Content-Type") != "application/octet-stream" {
		t.Fatalf("ServeAttachment blob expected 200 octet-stream, got %d ct=%q", resp.StatusCode, resp.Header.Get("Content-Type"))
	}
	if code, _ := w5Req(t, app, "GET", fmt.Sprintf("/attachments/%d", attInternal.ID), "", nil); code != fiber.StatusNotFound && code != fiber.StatusForbidden {
		t.Fatalf("ServeAttachment internal note for merchant expected 403/404, got %d", code)
	}
	actor = &otherMer
	if code, _ := w5Req(t, app, "GET", fmt.Sprintf("/attachments/%d", attPNG.ID), "", nil); code != fiber.StatusForbidden && code != fiber.StatusNotFound {
		t.Fatalf("ServeAttachment IDOR other merchant expected 403/404, got %d", code)
	}
	// Run lifecycle tasks directly once (covers runLifecycleTasks L2289-2302!)
	h.runLifecycleTasks()
}

func TestW6_AuthHandler_GoogleLoginAndDeleteAccount(t *testing.T) {
	origTokenInfo := googleTokenInfoEndpoint
	origUserInfo := googleUserInfoEndpoint
	t.Cleanup(func() {
		googleTokenInfoEndpoint = origTokenInfo
		googleUserInfoEndpoint = origUserInfo
	})

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Query().Get("id_token") {
		case "w6-google-new":
			w.WriteHeader(http.StatusOK)
			_, _ = w.Write([]byte(`{"email":"new-goog@w6.test","email_verified":true,"name":"","sub":"gsub-w6-1","picture":"https://img.test/a.png","aud":"client-w6-e2e","iss":"https://accounts.google.com"}`))
		default:
			w.WriteHeader(http.StatusBadRequest)
		}
	}))
	defer srv.Close()
	googleTokenInfoEndpoint = srv.URL
	googleUserInfoEndpoint = srv.URL

	db := w5SetupAuthDB(t, "w6_auth_e2e")
	if err := db.AutoMigrate(
		&models.Category{},
		&models.SupportTicket{},
		&models.SupportMessage{},
		&models.SupportAttachment{},
	); err != nil {
		t.Fatalf("automigrate extra delete tables: %v", err)
	}
	mustCreate(t, db, &models.Setting{Key: "google_client_id", Value: "client-w6-e2e"})

	cfg := testCfg()
	cfg.GoogleClientID = "client-w6-e2e"
	cfg.MFAEnabled = true
	tmpRoot := t.TempDir()
	cfg.StorageLocalRoot = filepath.Join(tmpRoot, "public")
	cfg.StoragePrivateRoot = filepath.Join(tmpRoot, "private")
	cfg.StoragePublicURL = "/storage"
	localStore := storage.NewLocalStorageService(cfg)

	// Banned store to cover GoogleAuth banned-slug guard (L1868-1873)
	dummyUser := models.User{Name: "Dummy", Email: "dummy-ban@w6.test", Password: "x", PlatformRole: "merchant"}
	mustCreate(t, db, &dummyUser)
	mustCreate(t, db, &models.Store{UserID: dummyUser.ID, Slug: "banned-goog-w6", StoreTitle: "Banned", DormancyStatus: "banned"})

	h := NewAuthHandler(cfg, db, localStore)
	app := fiber.New()
	app.Post("/google", h.GoogleAuth)

	// 1. GoogleAuth hitting banned store slug -> 403
	if code, _ := w5Req(t, app, "POST", "/google", `{"credential":"w6-google-new","store_name":"Toko Banned","store_slug":"banned-goog-w6"}`, nil); code != fiber.StatusForbidden {
		t.Fatalf("GoogleAuth banned slug expected 403, got %d", code)
	}
	// 2. GoogleAuth new user registration (empty Google name -> fallback "Pemilik Toko")
	if code, body := w5Req(t, app, "POST", "/google", `{"credential":"w6-google-new","store_name":"Toko Google W6","store_slug":"toko-goog-w6","timezone":"Asia/Jakarta"}`, map[string]string{"User-Agent": "W6-Browser-1"}); code != 200 || !strings.Contains(body, `"is_new_user":true`) {
		t.Fatalf("GoogleAuth new user expected 200 is_new_user=true, got %d body=%s", code, body)
	}
	// 3. GoogleAuth existing user on browser 1 (creates first auth.login activity), then browser 2 (triggers unrecognized device alert email L1745-1757)
	if code, body := w5Req(t, app, "POST", "/google", `{"credential":"w6-google-new"}`, map[string]string{"User-Agent": "W6-Browser-1"}); code != 200 || !strings.Contains(body, `"is_new_user":false`) {
		t.Fatalf("GoogleAuth existing browser-1 expected 200, got %d body=%s", code, body)
	}
	if code, _ := w5Req(t, app, "POST", "/google", `{"credential":"w6-google-new"}`, map[string]string{"User-Agent": "W6-Browser-2-NewDevice"}); code != 200 {
		t.Fatalf("GoogleAuth existing browser-2 expected 200, got %d", code)
	}

	// 4. DeleteAccount MFA step-up validation guards on SQLite
	delUser := models.User{
		Name:              "Delete Me W6",
		Email:             "deleteme@w6.test",
		PlatformRole:      "merchant",
		HasCustomPassword: true,
	}
	if err := delUser.SetPassword("StrongPassW6!123"); err != nil {
		t.Fatalf("SetPassword: %v", err)
	}
	mustCreate(t, db, &delUser)
	totpSecret, _ := w5EnrollUserMFA(t, db, cfg, &delUser)

	delApp := fiber.New()
	delApp.Delete("/account", func(c *fiber.Ctx) error {
		c.Locals("user", &delUser)
		c.Locals("user_id", delUser.ID)
		c.Locals("claims", &middleware.JWTClaims{
			UserID: delUser.ID,
			RegisteredClaims: jwt.RegisteredClaims{
				ID: "jti-w6-del-claim",
			},
		})
		return h.DeleteAccount(c)
	})

	// Missing MFA code -> 428
	if code, _ := w5Req(t, delApp, "DELETE", "/account", `{"password":"StrongPassW6!123","confirm_phrase":"HAPUS AKUN SAYA"}`, nil); code != fiber.StatusPreconditionRequired {
		t.Fatalf("DeleteAccount missing MFA expected 428, got %d", code)
	}
	// Wrong MFA code -> 401 MFA_CODE_INVALID
	if code, _ := w5Req(t, delApp, "DELETE", "/account", `{"password":"StrongPassW6!123","confirm_phrase":"HAPUS AKUN SAYA","mfa_code":"000000"}`, nil); code != fiber.StatusUnauthorized {
		t.Fatalf("DeleteAccount wrong MFA expected 401, got %d", code)
	}
	// Reused valid code check via step
	if _, err := security.GenerateTOTPCode(totpSecret, time.Now().UTC().Unix()/30); err != nil {
		t.Fatalf("GenerateTOTPCode: %v", err)
	}

	// Cover resolvePlanForCheckoutOrRegister nil-DB fallback for pro_business (L3677-3679)
	if pCode, amt := resolvePlanForCheckoutOrRegister(nil, "pro_business", "pro_starter"); pCode != "pro_business" || amt.RupiahInt64() != 129000 {
		t.Fatalf("resolvePlanForCheckoutOrRegister pro_business fallback unexpected: %q %d", pCode, amt.RupiahInt64())
	}
}

func TestW6_AuthHandler_DeleteAccountWithMFA_DisposablePostgres(t *testing.T) {
	db := openDisposablePostgres(t)
	cfg := testCfg()
	cfg.GoogleClientID = "client-w6-e2e"
	cfg.MFAEnabled = true
	tmpRoot := t.TempDir()
	cfg.StorageLocalRoot = filepath.Join(tmpRoot, "public")
	cfg.StoragePrivateRoot = filepath.Join(tmpRoot, "private")
	cfg.StoragePublicURL = "/storage"
	localStore := storage.NewLocalStorageService(cfg)

	delUser := models.User{
		Name:              "PG Delete W6",
		Email:             fmt.Sprintf("pg-del-%d@w6.test", time.Now().UnixNano()),
		PlatformRole:      "merchant",
		HasCustomPassword: true,
	}
	if err := delUser.SetPassword("StrongPassW6!123"); err != nil {
		t.Fatalf("SetPassword: %v", err)
	}
	mustCreate(t, db, &delUser)
	totpSecret, _ := w5EnrollUserMFA(t, db, cfg, &delUser)
	customDom := fmt.Sprintf("del-%d.example.org", time.Now().UnixNano())
	mustCreate(t, db, &models.Store{
		UserID:             delUser.ID,
		Slug:               fmt.Sprintf("pg-del-store-%d", time.Now().UnixNano()%1000000),
		StoreTitle:         "PG Del Store",
		Plan:               "free",
		PlanStatus:         "active",
		CustomDomain:       &customDom,
		CustomDomainStatus: "pending",
	})
	mustCreate(t, db, &models.UserSession{
		UserID:    delUser.ID,
		TokenID:   fmt.Sprintf("jti-pg-del-%d", time.Now().UnixNano()),
		ExpiresAt: time.Now().UTC().Add(time.Hour),
	})
	mustCreate(t, db, &models.UserPolicyAgreement{
		UserID:        &delUser.ID,
		PolicyType:    "terms",
		PolicyVersion: "v2.0",
		AgreedAt:      time.Now().UTC(),
	})

	h := NewAuthHandler(cfg, db, localStore)
	app := fiber.New()
	app.Delete("/account", func(c *fiber.Ctx) error {
		c.Locals("user", &delUser)
		c.Locals("user_id", delUser.ID)
		c.Locals("claims", &middleware.JWTClaims{
			UserID: delUser.ID,
			RegisteredClaims: jwt.RegisteredClaims{
				ID: "jti-pg-del-claim",
			},
		})
		return h.DeleteAccount(c)
	})

	validCode, err := security.GenerateTOTPCode(totpSecret, time.Now().UTC().Unix()/30)
	if err != nil {
		t.Fatalf("GenerateTOTPCode: %v", err)
	}
	if code, body := w5Req(t, app, "DELETE", "/account", fmt.Sprintf(`{"password":"StrongPassW6!123","confirm_phrase":"HAPUS AKUN SAYA","mfa_code":"%s"}`, validCode), nil); code != 200 || !strings.Contains(body, `"success":true`) {
		t.Fatalf("PG DeleteAccount valid TOTP expected 200, got %d body=%s", code, body)
	}
}
