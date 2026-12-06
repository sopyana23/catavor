package handlers

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"
	"catavor-backend/internal/storage"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

type w6MockDNSResolver struct {
	txtRecords map[string][]string
	cnames     map[string]string
	ips        map[string][]string
	failAll    bool
}

func (m *w6MockDNSResolver) LookupTXT(_ context.Context, name string) ([]string, error) {
	if m.failAll {
		return nil, errors.New("dns txt lookup failed")
	}
	if recs, ok := m.txtRecords[strings.ToLower(strings.TrimSuffix(name, "."))]; ok {
		return recs, nil
	}
	return nil, errors.New("no txt")
}

func (m *w6MockDNSResolver) LookupCNAME(_ context.Context, host string) (string, error) {
	if m.failAll {
		return "", errors.New("dns cname lookup failed")
	}
	if c, ok := m.cnames[strings.ToLower(strings.TrimSuffix(host, "."))]; ok {
		return c, nil
	}
	return "", errors.New("no cname")
}

func (m *w6MockDNSResolver) LookupHost(_ context.Context, host string) ([]string, error) {
	if m.failAll {
		return nil, errors.New("dns host lookup failed")
	}
	if ips, ok := m.ips[strings.ToLower(strings.TrimSuffix(host, "."))]; ok {
		return ips, nil
	}
	return nil, errors.New("no host")
}

func w6SetupSubscriptionDB(t *testing.T, prefix string) *gorm.DB {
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
		&models.Setting{},
		&models.ActivityLog{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
	); err != nil {
		t.Fatalf("automigrate %s: %v", prefix, err)
	}
	services.SeedSubscriptionPlans(db)
	return db
}

func TestW6_SubscriptionHandler_SafeLocalsAndNilDBGuards(t *testing.T) {
	// 1. Nil-DB 503 guards (including newly hardened AdminUpdateOrder & ResolveCustomDomain)
	cfg := &config.Config{AppURL: "https://catavor.com"}
	nilH := NewSubscriptionHandler(nil, cfg)
	nilApp := fiber.New()
	nilApp.Get("/plans", nilH.GetPlans)
	nilApp.Put("/admin/orders/:id", nilH.AdminUpdateOrder)
	nilApp.Post("/admin/orders/:id/approve", nilH.ApproveOrder)
	nilApp.Post("/admin/orders/:id/reject", nilH.RejectOrder)
	nilApp.Get("/domain/resolve", nilH.ResolveCustomDomain)
	nilApp.Put("/domain", nilH.UpdateCustomDomain)
	nilApp.Post("/domain/verify", nilH.VerifyCustomDomain)
	nilApp.Delete("/domain", nilH.RemoveCustomDomain)
	nilApp.Post("/coupons/verify", nilH.VerifyCoupon)
	nilApp.Post("/admin/coupons", nilH.AdminCreateCoupon)

	for _, tc := range [][2]string{
		{"GET", "/plans"}, {"PUT", "/admin/orders/1"}, {"POST", "/admin/orders/1/approve"},
		{"POST", "/admin/orders/1/reject"}, {"PUT", "/domain"}, {"POST", "/domain/verify"},
		{"DELETE", "/domain"}, {"POST", "/coupons/verify"}, {"POST", "/admin/coupons"},
	} {
		if code, _ := w5Req(t, nilApp, tc[0], tc[1], `{}`, nil); code != fiber.StatusServiceUnavailable {
			t.Fatalf("nil-db SubscriptionHandler %s %s expected 503, got %d", tc[0], tc[1], code)
		}
	}
	// ResolveCustomDomain on platform host works without DB, on custom host returns 503 cleanly
	if resp, body := w6DoHostReq(t, nilApp, "catavor.com", "GET", "/domain/resolve", nil); resp.StatusCode != 200 || !strings.Contains(body, `"is_custom_domain":false`) {
		t.Fatalf("ResolveCustomDomain platform host expected 200, got %d %s", resp.StatusCode, body)
	}
	if resp, _ := w6DoHostReq(t, nilApp, "custom-nil.example.com", "GET", "/domain/resolve", nil); resp.StatusCode != fiber.StatusServiceUnavailable {
		t.Fatalf("ResolveCustomDomain nil-db custom host expected 503, got %d", resp.StatusCode)
	}

	// 2. Wrong-type & uint(0) Locals("store_id") / Locals("user_id") across all hardened endpoints -> zero panic!
	db := w6SetupSubscriptionDB(t, "w6_sub_locals")
	h := NewSubscriptionHandler(db, cfg)
	for _, mode := range []string{"wrong_type", "zero_uint"} {
		m := mode
		app := fiber.New()
		app.Use(func(c *fiber.Ctx) error {
			if m == "wrong_type" {
				c.Locals("store_id", "bad-string")
				c.Locals("user_id", "bad-string")
			} else {
				c.Locals("store_id", uint(0))
				c.Locals("user_id", uint(0))
			}
			return c.Next()
		})
		app.Post("/upgrade", h.UpgradePlan)
		app.Post("/downgrade", h.ScheduleDowngrade)
		app.Delete("/downgrade", h.CancelDowngrade)
		app.Put("/domain", h.UpdateCustomDomain)
		app.Post("/domain/verify", h.VerifyCustomDomain)
		app.Delete("/domain", h.RemoveCustomDomain)
		app.Post("/orders", h.CreateOrder)
		app.Post("/orders/:id/cancel", h.CancelOrder)
		app.Post("/admin/orders/:id/approve", h.ApproveOrder)
		app.Post("/admin/orders/:id/reject", h.RejectOrder)
		app.Put("/admin/orders/:id", h.AdminUpdateOrder)

		for _, tc := range [][2]string{
			{"POST", "/upgrade"}, {"POST", "/downgrade"}, {"DELETE", "/downgrade"},
			{"PUT", "/domain"}, {"POST", "/domain/verify"}, {"DELETE", "/domain"},
			{"POST", "/orders/1/cancel"},
		} {
			if code, _ := w5Req(t, app, tc[0], tc[1], `{}`, nil); code != fiber.StatusForbidden {
				t.Fatalf("mode=%s %s %s expected 403, got %d", mode, tc[0], tc[1], code)
			}
		}
		if code, _ := w5Req(t, app, "POST", "/orders", `{}`, nil); code != fiber.StatusUnauthorized {
			t.Fatalf("mode=%s CreateOrder expected 401, got %d", mode, code)
		}
		// Approve/Reject/AdminUpdateOrder with non-uint user_id must NOT panic (returns 400 on nonexistent order 9999)
		if code, _ := w5Req(t, app, "POST", "/admin/orders/9999/approve", `{}`, nil); code != fiber.StatusBadRequest {
			t.Fatalf("mode=%s ApproveOrder expected 400 (no panic), got %d", mode, code)
		}
		if code, _ := w5Req(t, app, "POST", "/admin/orders/9999/reject", `{"rejection_reason":"invalid"}`, nil); code != fiber.StatusBadRequest {
			t.Fatalf("mode=%s RejectOrder expected 400 (no panic), got %d", mode, code)
		}
		if code, _ := w5Req(t, app, "PUT", "/admin/orders/9999", `{"status":"pending_verification"}`, nil); code != fiber.StatusBadRequest {
			t.Fatalf("mode=%s AdminUpdateOrder expected 400 (no panic), got %d", mode, code)
		}
	}
}

func TestW6_SubscriptionHandler_CustomDomainLifecycleAndTLSAsk(t *testing.T) {
	db := w6SetupSubscriptionDB(t, "w6_sub_dom")
	cfg := &config.Config{
		AppURL:                   "https://catavor.com",
		CustomDomainCNAMETarget:  "domains.catavor.com",
		CustomDomainEdgeIP:       "168.110.196.231",
		CustomDomainTLSAskSecret: "tls-secret-w6",
	}

	owner := models.User{Name: "Dom Owner", Email: "dom@w6.test", Password: "x", PlatformRole: "merchant"}
	mustCreate(t, db, &owner)
	future := time.Now().UTC().Add(30 * 24 * time.Hour)
	past := time.Now().UTC().Add(-2 * time.Hour)

	storeFree := models.Store{UserID: owner.ID, Slug: "free-w6", StoreTitle: "Free", Plan: "free", PlanStatus: "active"}
	storeSusp := models.Store{UserID: owner.ID, Slug: "susp-w6", StoreTitle: "Susp", Plan: "pro_business", PlanStatus: "active", IsSuspended: true}
	storeGrace := models.Store{UserID: owner.ID, Slug: "grace-w6", StoreTitle: "Grace", Plan: "pro_business", PlanStatus: "grace_period", GracePeriodUntil: &past}
	storePro := models.Store{UserID: owner.ID, Slug: "pro-w6", StoreTitle: "Pro W6", Plan: "pro_business", PlanStatus: "active", PlanExpiresAt: &future}
	staleDom := "shop-w6.example.org"
	storeStale := models.Store{UserID: owner.ID, Slug: "stale-w6", StoreTitle: "Stale", Plan: "pro_business", PlanStatus: "active", PlanExpiresAt: &future, CustomDomain: &staleDom, CustomDomainStatus: "pending"}
	for _, s := range []*models.Store{&storeFree, &storeSusp, &storeGrace, &storePro, &storeStale} {
		mustCreate(t, db, s)
	}

	mockDNS := &w6MockDNSResolver{
		txtRecords: map[string][]string{},
		cnames:     map[string]string{},
		ips:        map[string][]string{},
	}
	h := NewSubscriptionHandler(db, cfg, mockDNS)

	activeStoreID := storePro.ID
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		c.Locals("store_id", activeStoreID)
		c.Locals("user_id", owner.ID)
		return c.Next()
	})
	app.Put("/domain", h.UpdateCustomDomain)
	app.Post("/domain/verify", h.VerifyCustomDomain)
	app.Delete("/domain", h.RemoveCustomDomain)
	app.Get("/domain/resolve", h.ResolveCustomDomain)
	app.Get("/tls/ask", h.CheckTLSAsk)

	// Guard checks on UpdateCustomDomain & VerifyCustomDomain
	activeStoreID = 999999
	if code, _ := w5Req(t, app, "PUT", "/domain", `{"custom_domain":"a.example.org"}`, nil); code != fiber.StatusNotFound {
		t.Fatalf("UpdateCustomDomain missing store expected 404, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/domain/verify", `{}`, nil); code != fiber.StatusNotFound {
		t.Fatalf("VerifyCustomDomain missing store expected 404, got %d", code)
	}
	if code, _ := w5Req(t, app, "DELETE", "/domain", "", nil); code != fiber.StatusNotFound {
		t.Fatalf("RemoveCustomDomain missing store expected 404, got %d", code)
	}

	activeStoreID = storeSusp.ID
	if code, _ := w5Req(t, app, "PUT", "/domain", `{"custom_domain":"a.example.org"}`, nil); code != fiber.StatusForbidden {
		t.Fatalf("UpdateCustomDomain suspended expected 403, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/domain/verify", `{}`, nil); code != fiber.StatusForbidden {
		t.Fatalf("VerifyCustomDomain suspended expected 403, got %d", code)
	}

	activeStoreID = storeFree.ID
	if code, _ := w5Req(t, app, "PUT", "/domain", `{"custom_domain":"a.example.org"}`, nil); code != fiber.StatusForbidden {
		t.Fatalf("UpdateCustomDomain free plan expected 403, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/domain/verify", `{}`, nil); code != fiber.StatusForbidden {
		t.Fatalf("VerifyCustomDomain free plan expected 403, got %d", code)
	}

	activeStoreID = storeGrace.ID
	if code, _ := w5Req(t, app, "PUT", "/domain", `{"custom_domain":"a.example.org"}`, nil); code != fiber.StatusForbidden {
		t.Fatalf("UpdateCustomDomain grace period expected 403, got %d", code)
	}

	// Pro Bisnis store: bad JSON, verify without domain, set invalid domain, set valid domain, verify fail -> verify pass (cleans stale store!)
	activeStoreID = storePro.ID
	if code, _ := w5Req(t, app, "PUT", "/domain", `{bad`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("UpdateCustomDomain bad json expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/domain/verify", `{}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("VerifyCustomDomain without saved domain expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", "/domain", `{"custom_domain":"catavor.com"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("UpdateCustomDomain platform domain expected 400, got %d", code)
	}

	code, body := w5Req(t, app, "PUT", "/domain", `{"custom_domain":"shop-w6.example.org"}`, nil)
	if code != 200 {
		t.Fatalf("UpdateCustomDomain valid expected 200, got %d body=%s", code, body)
	}
	var savedPro models.Store
	db.First(&savedPro, storePro.ID)
	if savedPro.CustomDomainVerificationToken == "" {
		t.Fatalf("expected verification token generated")
	}

	// DNS fails first -> 422
	mockDNS.failAll = true
	if code, _ := w5Req(t, app, "POST", "/domain/verify", `{}`, nil); code != fiber.StatusUnprocessableEntity {
		t.Fatalf("VerifyCustomDomain failing DNS expected 422, got %d", code)
	}

	// DNS succeeds -> 200 active + stale store marked failed!
	mockDNS.failAll = false
	mockDNS.txtRecords["_catavor-verify.shop-w6.example.org"] = []string{savedPro.CustomDomainVerificationToken}
	mockDNS.cnames["shop-w6.example.org"] = "domains.catavor.com."
	mockDNS.ips["shop-w6.example.org"] = []string{"168.110.196.231"}
	if code, body := w5Req(t, app, "POST", "/domain/verify", `{}`, nil); code != 200 {
		t.Fatalf("VerifyCustomDomain passing DNS expected 200, got %d body=%s", code, body)
	}
	var refreshedStale models.Store
	db.First(&refreshedStale, storeStale.ID)
	if refreshedStale.CustomDomainStatus != "failed" {
		t.Fatalf("expected stale pending store marked failed, got %q", refreshedStale.CustomDomainStatus)
	}

	// Re-submitting same already-active domain preserves active status (hits L664-666!)
	if code, body := w5Req(t, app, "PUT", "/domain", `{"custom_domain":"shop-w6.example.org"}`, nil); code != 200 || !strings.Contains(body, "aktif") {
		t.Fatalf("re-submit active domain expected 200 active, got %d %s", code, body)
	}

	// Stale store trying to claim already-active domain gets 409 conflict
	activeStoreID = storeStale.ID
	if code, _ := w5Req(t, app, "PUT", "/domain", `{"custom_domain":"shop-w6.example.org"}`, nil); code != fiber.StatusConflict {
		t.Fatalf("conflict on active custom domain expected 409, got %d", code)
	}

	// ResolveCustomDomain & CheckTLSAsk + isTrustedInternalCaller TrustedProxies coverage
	if resp, body := w6DoHostReq(t, app, "shop-w6.example.org", "GET", "/domain/resolve", nil); resp.StatusCode != 200 || !strings.Contains(body, "pro-w6") {
		t.Fatalf("ResolveCustomDomain active expected 200, got %d %s", resp.StatusCode, body)
	}
	if resp, _ := w6DoHostReq(t, app, "unknown-w6.example.org", "GET", "/domain/resolve", nil); resp.StatusCode != fiber.StatusNotFound {
		t.Fatalf("ResolveCustomDomain unknown expected 404, got %d", resp.StatusCode)
	}
	// app.Test remote IP is 0.0.0.0; first verify non-loopback caller is blocked when TrustedProxies is empty
	if code, _ := w5Req(t, app, "GET", "/tls/ask?domain=shop-w6.example.org&secret=tls-secret-w6", "", nil); code != fiber.StatusForbidden {
		t.Fatalf("CheckTLSAsk untrusted peer expected 403, got %d", code)
	}
	// Now exercise TrustedProxies CIDR + single-IP matching in isTrustedInternalCaller (L426-440)
	cfg.TrustedProxies = []string{"", "10.0.0.1", "0.0.0.0/8"}
	if code, _ := w5Req(t, app, "GET", "/tls/ask?domain=shop-w6.example.org", "", map[string]string{"X-Forwarded-For": "1.2.3.4"}); code != fiber.StatusForbidden {
		t.Fatalf("CheckTLSAsk forwarded header expected 403, got %d", code)
	}
	if code, _ := w5Req(t, app, "GET", "/tls/ask?domain=shop-w6.example.org", "", map[string]string{"X-TLS-Ask-Secret": "wrong"}); code != fiber.StatusForbidden {
		t.Fatalf("CheckTLSAsk wrong secret expected 403, got %d", code)
	}
	if code, _ := w5Req(t, app, "GET", "/tls/ask?domain=shop-w6.example.org&secret=tls-secret-w6", "", nil); code != 200 {
		t.Fatalf("CheckTLSAsk valid secret & domain expected 200, got %d", code)
	}
	if code, _ := w5Req(t, app, "GET", "/tls/ask?domain=unauthorized.example.org&secret=tls-secret-w6", "", nil); code != fiber.StatusForbidden {
		t.Fatalf("CheckTLSAsk unauthorized domain expected 403, got %d", code)
	}
	if h.isTrustedInternalCaller(nil) {
		t.Fatalf("isTrustedInternalCaller(nil) expected false")
	}

	// Clear via empty string & RemoveCustomDomain
	activeStoreID = storePro.ID
	if code, _ := w5Req(t, app, "PUT", "/domain", `{"custom_domain":""}`, nil); code != 200 {
		t.Fatalf("UpdateCustomDomain empty clear expected 200, got %d", code)
	}
	if code, _ := w5Req(t, app, "DELETE", "/domain", "", nil); code != 200 {
		t.Fatalf("RemoveCustomDomain expected 200, got %d", code)
	}
	if hasForwardedClientHeaders(nil) {
		t.Fatalf("hasForwardedClientHeaders(nil) expected false")
	}
}

func TestW6_SubscriptionHandler_OrdersProofsCouponsAndPlans(t *testing.T) {
	db := w6SetupSubscriptionDB(t, "w6_sub_orders")
	tmpRoot := t.TempDir()
	privRoot := filepath.Join(tmpRoot, "private")
	pubRoot := filepath.Join(tmpRoot, "public")
	_ = os.MkdirAll(privRoot, 0o755)
	_ = os.MkdirAll(pubRoot, 0o755)
	cfg := &config.Config{
		AppURL:             "https://catavor.com",
		StoragePrivateRoot: privRoot,
		StorageLocalRoot:   pubRoot,
		StoragePublicURL:   "/storage",
	}
	localStore := storage.NewLocalStorageService(cfg)

	w3SeedRBACRole(t, db, "finance", "finance:orders:read", "finance:orders:manage")
	admin := models.User{Name: "Fin Admin", Email: "fin-admin@w6.test", Password: "x", PlatformRole: "finance"}
	owner := models.User{Name: "Ord Owner", Email: "ord-owner@w6.test", Password: "x", PlatformRole: "merchant"}
	other := models.User{Name: "Ord Other", Email: "ord-other@w6.test", Password: "x", PlatformRole: "merchant"}
	for _, u := range []*models.User{&admin, &owner, &other} {
		mustCreate(t, db, u)
	}
	store := models.Store{UserID: owner.ID, Slug: "toko-ord-w6", StoreTitle: "Toko Ord W6", Plan: "free", PlanStatus: "active"}
	mustCreate(t, db, &store)

	// Write a local PNG & PDF proof under privRoot to exercise local filesystem fallback & normalizeOrderProofContentType!
	storeBillingDir := filepath.Join(privRoot, "stores", fmt.Sprintf("%d", store.ID), "billing")
	_ = os.MkdirAll(storeBillingDir, 0o755)
	pngBytes := w4MakePNGBytes(t, 4, 4, false)
	_ = os.WriteFile(filepath.Join(storeBillingDir, "proof.png"), pngBytes, 0o644)
	_ = os.WriteFile(filepath.Join(storeBillingDir, "proof.pdf"), []byte("%PDF-1.4\ntest"), 0o644)
	_ = os.WriteFile(filepath.Join(storeBillingDir, "proof.jpg"), []byte("not-a-jpg"), 0o644)
	_ = os.WriteFile(filepath.Join(storeBillingDir, "proof.webp"), []byte("not-a-webp"), 0o644)

	// Also upload one proof into storage service for the h.storage.Get path
	storageKey := fmt.Sprintf("private/stores/%d/billing/from-storage.png", store.ID)
	_, _ = localStore.Upload(context.Background(), storageKey, bytes.NewReader(pngBytes), int64(len(pngBytes)), "image/png")

	mkOrder := func(num, status, proof string) models.SubscriptionOrder {
		o := models.SubscriptionOrder{
			OrderNumber:     num,
			StoreID:         store.ID,
			UserID:          owner.ID,
			PlanCode:        "pro_starter",
			DurationMonths:  1,
			FinalAmount:     security.MoneyFromRupiah(49000),
			PaymentStatus:   status,
			PaymentProofURL: proof,
		}
		mustCreate(t, db, &o)
		return o
	}

	b64PNG := "data:image/png;base64," + base64.StdEncoding.EncodeToString(pngBytes)
	ordDataPNG := mkOrder("ORD-W6-1", "pending_verification", b64PNG)
	ordBadB64 := mkOrder("ORD-W6-2", "pending_verification", "data:image/png;base64,!!!notbase64!!!")
	ordExtURL := mkOrder("ORD-W6-3", "pending_verification", "https://evil.example.com/phish.png")
	ordWrongStore := mkOrder("ORD-W6-4", "pending_verification", "/storage/stores/99999/billing/other.png")
	ordWrongUser := mkOrder("ORD-W6-5", "pending_verification", "/storage/billing/users/99999/other.png")
	ordLocalPNG := mkOrder("ORD-W6-6", "pending_verification", fmt.Sprintf("/storage/private/stores/%d/billing/proof.png", store.ID))
	ordLocalPDF := mkOrder("ORD-W6-7", "pending_verification", fmt.Sprintf("/storage/private/stores/%d/billing/proof.pdf", store.ID))
	ordLocalJPG := mkOrder("ORD-W6-8", "pending_verification", fmt.Sprintf("/storage/private/stores/%d/billing/proof.jpg", store.ID))
	ordLocalWEBP := mkOrder("ORD-W6-9", "pending_verification", fmt.Sprintf("/storage/private/stores/%d/billing/proof.webp", store.ID))
	ordStoragePNG := mkOrder("ORD-W6-10", "pending_verification", "/storage/"+storageKey)
	ordMissingFile := mkOrder("ORD-W6-11", "pending_verification", fmt.Sprintf("/storage/private/stores/%d/billing/ghost.png", store.ID))
	ordPending := mkOrder("ORD-W6-12", "pending", "")

	h := NewSubscriptionHandler(db, cfg, localStore)
	var actor *models.User = &admin
	var storeID uint = store.ID

	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		if actor != nil {
			c.Locals("user", actor)
			c.Locals("user_id", actor.ID)
			c.Locals("email", actor.Email)
		}
		if storeID > 0 {
			c.Locals("store_id", storeID)
		}
		return c.Next()
	})
	app.Get("/plans", h.GetPlans)
	app.Get("/quota", h.GetStoreQuota)
	app.Post("/upgrade", h.UpgradePlan)
	app.Post("/downgrade", h.ScheduleDowngrade)
	app.Delete("/downgrade", h.CancelDowngrade)
	app.Post("/orders/:id/cancel", h.CancelOrder)
	app.Get("/orders/:id/proof", h.GetOrderProof)
	app.Put("/admin/orders/:id", h.AdminUpdateOrder)
	app.Post("/coupons/verify", h.VerifyCoupon)
	app.Post("/admin/coupons", h.AdminCreateCoupon)
	app.Put("/admin/coupons/:code", h.AdminUpdateCoupon)
	app.Delete("/admin/coupons/:code", h.AdminDeleteCoupon)
	app.Patch("/admin/coupons/:code/toggle", h.AdminToggleCoupon)

	// UpgradePlan with defaults (empty plan_code & months<=0) + ScheduleDowngrade + CancelDowngrade
	if code, _ := w5Req(t, app, "POST", "/upgrade", `{bad`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("UpgradePlan bad json expected 400, got %d", code)
	}
	if code, body := w5Req(t, app, "POST", "/upgrade", `{"plan_code":"","months":0}`, nil); code != 200 {
		t.Fatalf("UpgradePlan valid expected 200, got %d body=%s", code, body)
	}
	if code, _ := w5Req(t, app, "POST", "/downgrade", `{bad`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("ScheduleDowngrade bad json expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/downgrade", `{"target_plan_code":""}`, nil); code != fiber.StatusConflict {
		t.Fatalf("ScheduleDowngrade with pending order expected 409, got %d", code)
	}
	// CancelDowngrade on missing store -> 400
	storeID = 999999
	if code, _ := w5Req(t, app, "DELETE", "/downgrade", "", nil); code != fiber.StatusBadRequest {
		t.Fatalf("CancelDowngrade missing store expected 400, got %d", code)
	}

	// Clean Pro store with no pending orders: ScheduleDowngrade -> 200 and CancelDowngrade -> 200
	futureExp := time.Now().UTC().Add(20 * 24 * time.Hour)
	cleanStore := models.Store{UserID: owner.ID, Slug: "clean-dg-w6", StoreTitle: "Clean DG", Plan: "pro_starter", PlanStatus: "active", PlanExpiresAt: &futureExp}
	mustCreate(t, db, &cleanStore)
	storeID = cleanStore.ID
	if code, body := w5Req(t, app, "POST", "/downgrade", `{"target_plan_code":"free"}`, nil); code != 200 {
		t.Fatalf("ScheduleDowngrade clean store expected 200, got %d %s", code, body)
	}
	if code, body := w5Req(t, app, "DELETE", "/downgrade", "", nil); code != 200 {
		t.Fatalf("CancelDowngrade clean store expected 200, got %d %s", code, body)
	}
	storeID = store.ID

	// GetOrderProof comprehensive matrix
	resp, _ := w5DoReq(t, app, "GET", fmt.Sprintf("/orders/%d/proof", ordDataPNG.ID), "", nil)
	if resp.StatusCode != 200 || resp.Header.Get("Content-Type") != "image/png" {
		t.Fatalf("GetOrderProof data URI PNG expected 200 image/png, got %d %q", resp.StatusCode, resp.Header.Get("Content-Type"))
	}
	if code, _ := w5Req(t, app, "GET", fmt.Sprintf("/orders/%d/proof", ordBadB64.ID), "", nil); code != fiber.StatusBadRequest {
		t.Fatalf("GetOrderProof bad base64 expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "GET", fmt.Sprintf("/orders/%d/proof", ordExtURL.ID), "", nil); code != fiber.StatusBadRequest {
		t.Fatalf("GetOrderProof external URL expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "GET", fmt.Sprintf("/orders/%d/proof", ordWrongStore.ID), "", nil); code != fiber.StatusNotFound {
		t.Fatalf("GetOrderProof wrong store prefix expected 404, got %d", code)
	}
	if code, _ := w5Req(t, app, "GET", fmt.Sprintf("/orders/%d/proof", ordWrongUser.ID), "", nil); code != fiber.StatusNotFound {
		t.Fatalf("GetOrderProof wrong user prefix expected 404, got %d", code)
	}
	if resp, _ := w5DoReq(t, app, "GET", fmt.Sprintf("/orders/%d/proof", ordStoragePNG.ID), "", nil); resp.StatusCode != 200 {
		t.Fatalf("GetOrderProof storage PNG expected 200, got %d", resp.StatusCode)
	}
	if resp, _ := w5DoReq(t, app, "GET", fmt.Sprintf("/orders/%d/proof", ordLocalPNG.ID), "", nil); resp.StatusCode != 200 || !strings.Contains(resp.Header.Get("Content-Disposition"), "inline") {
		t.Fatalf("GetOrderProof local PNG expected 200 inline, got %d %q", resp.StatusCode, resp.Header.Get("Content-Disposition"))
	}
	// .pdf path is rejected by ValidatePaymentProofURL (404 defense-in-depth against non-image proofs)
	if resp, _ := w5DoReq(t, app, "GET", fmt.Sprintf("/orders/%d/proof", ordLocalPDF.ID), "", nil); resp.StatusCode != fiber.StatusNotFound {
		t.Fatalf("GetOrderProof local PDF expected 404 (rejected by ValidatePaymentProofURL), got %d", resp.StatusCode)
	}
	// Also unit-test normalizeOrderProofContentType fallback on non-image bytes and .pdf extension
	if ct, att := normalizeOrderProofContentType("", "proof.pdf", nil); ct != "application/octet-stream" || !att {
		t.Fatalf("normalizeOrderProofContentType(.pdf) expected octet-stream attachment, got %q %v", ct, att)
	}
	if ct, att := normalizeOrderProofContentType("", "proof.png", []byte("not-an-image")); ct != "application/octet-stream" || !att {
		t.Fatalf("normalizeOrderProofContentType(non-image sample) expected octet-stream attachment, got %q %v", ct, att)
	}
	if resp, _ := w5DoReq(t, app, "GET", fmt.Sprintf("/orders/%d/proof", ordLocalJPG.ID), "", nil); resp.StatusCode != 200 {
		t.Fatalf("GetOrderProof local JPG expected 200, got %d", resp.StatusCode)
	}
	if resp, _ := w5DoReq(t, app, "GET", fmt.Sprintf("/orders/%d/proof", ordLocalWEBP.ID), "", nil); resp.StatusCode != 200 {
		t.Fatalf("GetOrderProof local WEBP expected 200, got %d", resp.StatusCode)
	}
	if code, _ := w5Req(t, app, "GET", fmt.Sprintf("/orders/%d/proof", ordMissingFile.ID), "", nil); code != fiber.StatusNotFound {
		t.Fatalf("GetOrderProof missing file expected 404, got %d", code)
	}
	// IDOR check: another merchant gets 404
	actor = &other
	storeID = 0
	if code, _ := w5Req(t, app, "GET", fmt.Sprintf("/orders/%d/proof", ordLocalPNG.ID), "", nil); code != fiber.StatusNotFound {
		t.Fatalf("GetOrderProof foreign merchant expected 404, got %d", code)
	}

	// CancelOrder & AdminUpdateOrder branches
	actor = &admin
	storeID = store.ID
	if code, _ := w5Req(t, app, "POST", "/orders/0/cancel", `{}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("CancelOrder id=0 expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", fmt.Sprintf("/orders/%d/cancel", ordDataPNG.ID), `{}`, nil); code != fiber.StatusConflict {
		t.Fatalf("CancelOrder verifying expected 409, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", fmt.Sprintf("/orders/%d/cancel", ordPending.ID), `{}`, nil); code != 200 {
		t.Fatalf("CancelOrder pending expected 200, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", fmt.Sprintf("/admin/orders/%d", ordDataPNG.ID), `{bad`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("AdminUpdateOrder bad json expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", fmt.Sprintf("/admin/orders/%d", ordDataPNG.ID), `{"status":"invalid_st"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("AdminUpdateOrder invalid status expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", "/admin/orders/0", `{"status":"pending_verification"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("AdminUpdateOrder id=0 expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", fmt.Sprintf("/admin/orders/%d", ordDataPNG.ID), `{"status":"rejected","rejection_reason":"blur"}`, nil); code != 200 {
		t.Fatalf("AdminUpdateOrder rejected expected 200, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", fmt.Sprintf("/admin/orders/%d", ordDataPNG.ID), `{"status":"pending_verification"}`, nil); code != 200 {
		t.Fatalf("AdminUpdateOrder reset pending_verification expected 200, got %d", code)
	}
	if code, _ := w5Req(t, app, "PUT", fmt.Sprintf("/admin/orders/%d", ordDataPNG.ID), `{"status":"active"}`, nil); code != 200 {
		t.Fatalf("AdminUpdateOrder active expected 200, got %d", code)
	}

	// VerifyCoupon & AdminCreateCoupon validation + CRUD
	if code, _ := w5Req(t, app, "POST", "/coupons/verify", `{"code":"   "}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("VerifyCoupon empty code expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/coupons/verify", `{"code":"PROMO","plan":"free"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("VerifyCoupon free plan expected 400, got %d", code)
	}
	for _, badBody := range []string{
		`{"code":""}`,
		`{"code":"!@"}`,
		`{"code":"W6BAD1","usage_limit":-1}`,
		`{"code":"W6BAD2","discount":-100}`,
		`{"code":"W6BAD3","max_uses_per_store":-1,"discount":1000}`,
		`{"code":"W6BAD4","type":"discount","discount":0}`,
	} {
		if code, _ := w5Req(t, app, "POST", "/admin/coupons", badBody, nil); code != fiber.StatusBadRequest {
			t.Fatalf("AdminCreateCoupon bad %s expected 400, got %d", badBody, code)
		}
	}
	if code, body := w5Req(t, app, "POST", "/admin/coupons", `{"code":"W6FREE","type":"free","applicable_plans":["pro_starter"],"is_active":true}`, nil); code != fiber.StatusOK {
		t.Fatalf("AdminCreateCoupon free expected 200, got %d %s", code, body)
	}
	if code, _ := w5Req(t, app, "POST", "/admin/coupons", `{"code":"W6FREE","type":"free"}`, nil); code != fiber.StatusConflict {
		t.Fatalf("AdminCreateCoupon duplicate expected 409, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/coupons/verify", `{"code":"W6FREE","plan_code":"pro_business"}`, nil); code != fiber.StatusBadRequest {
		t.Fatalf("VerifyCoupon plan mismatch expected 400, got %d", code)
	}
	if code, _ := w5Req(t, app, "POST", "/coupons/verify", `{"code":"W6FREE","plan_code":"pro_starter"}`, nil); code != 200 {
		t.Fatalf("VerifyCoupon valid expected 200, got %d", code)
	}
	if code, _ := w5Req(t, app, "PATCH", "/admin/coupons/W6FREE/toggle", `{}`, nil); code != 200 {
		t.Fatalf("AdminToggleCoupon expected 200, got %d", code)
	}
	if code, _ := w5Req(t, app, "DELETE", "/admin/coupons/W6FREE", "", nil); code != 200 {
		t.Fatalf("AdminDeleteCoupon expected 200, got %d", code)
	}

	// Nil order safety on catatAktivitasApprove / catatAktivitasReject
	catatAktivitasApprove(db, nil, "a", "d", nil, 1, "a@b.c")
	catatAktivitasReject(db, nil, "a", "d", nil, 1, "a@b.c", "r")
}
