package services

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/storage"

	"gorm.io/gorm"
)

type w7FailingWriter struct{}

func (w7FailingWriter) Write(p []byte) (int, error) { return 0, errors.New("write boom") }

func TestW7_RBAC_NilGuardsLifecycleAndRedisSubscriber(t *testing.T) {
	superActor := &models.User{ID: 1, Name: "Super", Email: "super@w7.local", PlatformRole: "superadmin"}
	nonSuper := &models.User{ID: 2, Name: "Support", Email: "sup@w7.local", PlatformRole: "support"}

	// 1. Nil-receiver and nil-DB safety across ALL RBACService methods
	var nilSvc *RBACService
	nilSvc.RefreshCache()
	if nilSvc.IsRegisteredStaffRole("support") {
		t.Fatal("nilSvc.IsRegisteredStaffRole expected false")
	}
	if nilSvc.HasPermission(superActor, "audit:logs:read") {
		t.Fatal("nilSvc.HasPermission expected false")
	}
	if perms := nilSvc.GetUserPermissions(superActor); len(perms) != 0 {
		t.Fatalf("nilSvc.GetUserPermissions = %v", perms)
	}
	if _, err := nilSvc.GetMatrix(); err == nil {
		t.Fatal("nilSvc.GetMatrix expected error")
	}

	emptySvc := &RBACService{}
	emptySvc.RefreshCache()
	if perms := emptySvc.GetUserPermissions(superActor); len(perms) != 1 || perms[0] != "*" {
		t.Fatalf("nil-db superadmin GetUserPermissions = %v, want [*]", perms)
	}
	if _, err := emptySvc.GetMatrix(); err == nil {
		t.Fatal("emptySvc.GetMatrix expected error")
	}
	if err := emptySvc.UpdateRolePermissions("support", []string{"audit:logs:read"}, superActor); err == nil {
		t.Fatal("emptySvc.UpdateRolePermissions expected error")
	}
	if _, _, err := emptySvc.validateAssignablePermissions([]string{"audit:logs:read"}); err == nil {
		t.Fatal("emptySvc.validateAssignablePermissions expected error")
	}
	if _, err := emptySvc.GetStaffList(); err == nil {
		t.Fatal("emptySvc.GetStaffList expected error")
	}
	if err := emptySvc.AssignStaffRole("x@w7.local", "support", superActor); err == nil {
		t.Fatal("emptySvc.AssignStaffRole expected error")
	}
	if _, err := emptySvc.CreateStaffUser(CreateStaffParams{Name: "A", Email: "a@w7.local", Password: "KopiSore#9472!Zx", RoleSlug: "support", Actor: superActor}); err == nil {
		t.Fatal("emptySvc.CreateStaffUser expected error")
	}
	if err := emptySvc.RevokeStaffRole(99, superActor); err == nil {
		t.Fatal("emptySvc.RevokeStaffRole expected error")
	}
	if _, err := emptySvc.CreateCustomRole("ops_team", "Ops Team", "desc", nil, superActor); err == nil {
		t.Fatal("emptySvc.CreateCustomRole expected error")
	}
	if _, err := emptySvc.UpdateCustomRole("ops_team", "Ops Team", "desc", nil, superActor); err == nil {
		t.Fatal("emptySvc.UpdateCustomRole expected error")
	}
	if err := emptySvc.DeleteCustomRole("ops_team", superActor); err == nil {
		t.Fatal("emptySvc.DeleteCustomRole expected error")
	}

	// 2. shouldEnforceStaffMFA branches
	if !shouldEnforceStaffMFA(nil) {
		t.Fatal("shouldEnforceStaffMFA(nil) expected true")
	}
	db := rbacTestDB(t)
	_ = db.AutoMigrate(&models.Setting{})
	if !shouldEnforceStaffMFA(db) {
		t.Fatal("missing setting should default true")
	}
	_ = db.Create(&models.Setting{Key: "platform_staff_mfa_required", Value: "false"}).Error
	if shouldEnforceStaffMFA(db) {
		t.Fatal("false setting should return false")
	}
	_ = db.Model(&models.Setting{}).Where("key = ?", "platform_staff_mfa_required").Update("value", "true").Error
	if !shouldEnforceStaffMFA(db) {
		t.Fatal("true setting should return true")
	}

	// 3. Full RBAC lifecycle with real SQLite DB
	svc := &RBACService{
		db:        db,
		permCache: make(map[string]map[string]bool),
		roleSlugs: make(map[string]bool),
	}
	uSuper := models.User{Name: "Super Admin", Email: "super@catavor.test", PlatformRole: "superadmin"}
	_ = uSuper.SetPassword("StrongPass!123")
	_ = db.Create(&uSuper).Error

	uMerchant := models.User{Name: "Merchant", Email: "merch@catavor.test", PlatformRole: "merchant"}
	_ = uMerchant.SetPassword("StrongPass!123")
	_ = db.Create(&uMerchant).Error
	_ = db.Create(&models.Store{UserID: uMerchant.ID, Slug: "merch-rbac", StoreTitle: "Merch RBAC"}).Error

	// Cache miss reload paths on HasPermission / GetUserPermissions / IsRegisteredStaffRole
	if !svc.HasPermission(&uSuper, "anything") {
		t.Fatal("superadmin should have wildcard permission")
	}
	if svc.IsRegisteredStaffRole("nonexistent_custom_role") {
		t.Fatal("unknown role should return false")
	}
	if perms := svc.GetUserPermissions(&uSuper); len(perms) == 0 {
		t.Fatal("superadmin GetUserPermissions should return catalog keys")
	}

	// GetMatrix & GetStaffList
	matrix, err := svc.GetMatrix()
	if err != nil || len(matrix.Roles) == 0 || len(matrix.Permissions) == 0 {
		t.Fatalf("GetMatrix = %+v, err=%v", matrix, err)
	}
	// Seed a staff user with an unlisted role to hit strings.Title fallback in GetStaffList
	orphanStaff := models.User{Name: "Orphan Staff", Email: "orphan@catavor.test", PlatformRole: "auditor_legacy"}
	_ = db.Create(&orphanStaff).Error
	staffList, err := svc.GetStaffList()
	if err != nil || len(staffList) < 2 {
		t.Fatalf("GetStaffList = %d, err=%v", len(staffList), err)
	}

	// UpdateRolePermissions errors & valid diff
	if err := svc.UpdateRolePermissions("", nil, &uSuper); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("empty slug err=%v", err)
	}
	if err := svc.UpdateRolePermissions("support", nil, nonSuper); !errors.Is(err, ErrRBACForbidden) {
		t.Fatalf("nonSuper err=%v", err)
	}
	if err := svc.UpdateRolePermissions("superadmin", nil, &uSuper); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("superadmin immutable err=%v", err)
	}
	if err := svc.UpdateRolePermissions("support", []string{rbacSuperadminManagePermKey}, &uSuper); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("exclusive perm err=%v", err)
	}
	if err := svc.UpdateRolePermissions("support", []string{"no:such:perm"}, &uSuper); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("unknown perm err=%v", err)
	}
	if err := svc.UpdateRolePermissions("support", []string{"support:tickets:read", "audit:logs:read", "   ", "support:tickets:read"}, &uSuper); err != nil {
		t.Fatalf("valid UpdateRolePermissions add failed: %v", err)
	}
	// Now swap permissions so both added and removed diff branches execute
	if err := svc.UpdateRolePermissions("support", []string{"finance:orders:read"}, &uSuper); err != nil {
		t.Fatalf("valid UpdateRolePermissions swap failed: %v", err)
	}
	// Empty perm list clears cleanly
	if err := svc.UpdateRolePermissions("support", []string{}, &uSuper); err != nil {
		t.Fatalf("valid UpdateRolePermissions clear failed: %v", err)
	}

	// CreateStaffUser validation, conflicts, and default support role
	if _, err := svc.CreateStaffUser(CreateStaffParams{Name: "", Email: "x@catavor.test", Password: "KopiSore#9472!Zx", Actor: &uSuper}); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("empty name err=%v", err)
	}
	if _, err := svc.CreateStaffUser(CreateStaffParams{Name: "Staff", Email: "bad-email", Password: "KopiSore#9472!Zx", Actor: &uSuper}); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("bad email err=%v", err)
	}
	if _, err := svc.CreateStaffUser(CreateStaffParams{Name: "Staff", Email: "weak@catavor.test", Password: "123", Actor: &uSuper}); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("weak pass err=%v", err)
	}
	if _, err := svc.CreateStaffUser(CreateStaffParams{Name: "Staff", Email: "res@catavor.test", Password: "KopiSore#9472!Zx", RoleSlug: "merchant", Actor: &uSuper}); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("reserved role err=%v", err)
	}
	if _, err := svc.CreateStaffUser(CreateStaffParams{Name: "Dup", Email: "merch@catavor.test", Password: "KopiSore#9472!Zx", RoleSlug: "support", Actor: &uSuper}); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("merchant email conflict err=%v", err)
	}
	if _, err := svc.CreateStaffUser(CreateStaffParams{Name: "DupStaff", Email: "super@catavor.test", Password: "KopiSore#9472!Zx", RoleSlug: "support", Actor: &uSuper}); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("staff email conflict err=%v", err)
	}
	createdStaff, err := svc.CreateStaffUser(CreateStaffParams{Name: "Petugas Baru", Email: "newstaff@catavor.test", Password: "KopiSore#9472!Zx", RoleSlug: "", Actor: &uSuper})
	if err != nil || createdStaff.PlatformRole != "support" {
		t.Fatalf("CreateStaffUser default support = %+v, err=%v", createdStaff, err)
	}

	// Custom role lifecycle (Create -> Update -> Assign -> Delete blocked -> Revoke -> Delete ok)
	if _, err := svc.CreateCustomRole("", "X", "", nil, &uSuper); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("empty custom slug err=%v", err)
	}
	if _, err := svc.CreateCustomRole("merchant", "X", "", nil, &uSuper); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("reserved custom slug err=%v", err)
	}
	if _, err := svc.CreateCustomRole("support", "X", "", nil, &uSuper); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("builtin custom slug err=%v", err)
	}
	if _, err := svc.CreateCustomRole("1bad", "X", "", nil, &uSuper); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("bad regex custom slug err=%v", err)
	}
	customRole, err := svc.CreateCustomRole("ops_lead", "Ops Lead", "Operational lead", []string{"audit:logs:read"}, &uSuper)
	if err != nil || customRole.Slug != "ops_lead" {
		t.Fatalf("CreateCustomRole = %+v, err=%v", customRole, err)
	}
	if _, err := svc.CreateCustomRole("ops_lead", "Dup", "", nil, &uSuper); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("duplicate custom role err=%v", err)
	}
	if _, err := svc.UpdateCustomRole("support", "No", "", nil, &uSuper); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("update system role err=%v", err)
	}
	newPerms := []string{"finance:orders:read"}
	if _, err := svc.UpdateCustomRole("ops_lead", "Ops Lead v2", "Updated", &newPerms, &uSuper); err != nil {
		t.Fatalf("UpdateCustomRole failed: %v", err)
	}

	// AssignStaffRole: merchant conflict, self-demotion / last superadmin, valid swap to custom role
	if err := svc.AssignStaffRole("merch@catavor.test", "ops_lead", &uSuper); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("assign merchant conflict err=%v", err)
	}
	if err := svc.AssignStaffRole("super@catavor.test", "support", &uSuper); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("last superadmin demote err=%v", err)
	}
	if err := svc.AssignStaffRole("newstaff@catavor.test", "ops_lead", &uSuper); err != nil {
		t.Fatalf("AssignStaffRole to custom role failed: %v", err)
	}

	// DeleteCustomRole blocked while active staff holds it; system role blocked
	if err := svc.DeleteCustomRole("support", &uSuper); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("delete system role err=%v", err)
	}
	if err := svc.DeleteCustomRole("ops_lead", &uSuper); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("delete role with active staff err=%v", err)
	}

	// RevokeStaffRole: last superadmin, self-revoke (with 2 superadmins), valid demotion
	if err := svc.RevokeStaffRole(uSuper.ID, &uSuper); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("revoke last superadmin err=%v", err)
	}
	uSuper2 := models.User{Name: "Super 2", Email: "super2@catavor.test", PlatformRole: "superadmin"}
	_ = db.Create(&uSuper2).Error
	if err := svc.RevokeStaffRole(uSuper.ID, &uSuper); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("self-revoke err=%v", err)
	}
	if err := svc.RevokeStaffRole(createdStaff.ID, &uSuper); err != nil {
		t.Fatalf("valid RevokeStaffRole failed: %v", err)
	}
	if err := svc.DeleteCustomRole("ops_lead", &uSuper); err != nil {
		t.Fatalf("DeleteCustomRole after revoke failed: %v", err)
	}

	// 4. StartRBACCacheSubscriber + publishRBACInvalidation with miniredis (race-free shutdown)
	_, _, cleanupRedis := setupW7MiniRedis(t)
	prevDB := database.DB
	database.DB = db
	InitRBACService(db)

	rbacSubStartedMu.Lock()
	prevStarted := rbacSubStarted
	rbacSubStarted = false
	rbacSubStartedMu.Unlock()

	subCtx, subCancel := context.WithCancel(context.Background())
	StartRBACCacheSubscriber(subCtx)
	rbacSubStartedMu.Lock()
	subDone := rbacSubDone
	rbacSubStartedMu.Unlock()
	// Calling twice hits the already-started guard
	StartRBACCacheSubscriber(subCtx)
	time.Sleep(60 * time.Millisecond)
	publishRBACInvalidation()
	time.Sleep(40 * time.Millisecond)

	subCancel()
	if subDone != nil {
		select {
		case <-subDone:
		case <-time.After(3 * time.Second):
			t.Fatal("rbac cache subscriber did not stop after context cancel")
		}
	}

	rbacSubStartedMu.Lock()
	rbacSubStarted = prevStarted
	rbacSubStartedMu.Unlock()
	database.DB = prevDB
	cleanupRedis()
}

func TestW7_AulaaService_SSRFWebhookCacheAndHTTPLifecycle(t *testing.T) {
	// 1. ValidateAulaaBaseURL SSRF matrix without AULAA_ALLOW_LOCAL_HTTP
	t.Setenv("AULAA_ALLOW_LOCAL_HTTP", "false")
	if got, err := ValidateAulaaBaseURL("   "); err != nil || got != DefaultAulaaBaseURL {
		t.Fatalf("empty BaseURL = %q, %v", got, err)
	}
	badURLs := []string{
		"://bad-url",
		"https://user:pass@api.aulaa.co/v1",
		"http://api.aulaa.co/v1",
		"https://localhost/v1",
		"https://internal.local/v1",
		"https://meta.internal/v1",
		"https://127.0.0.1/v1",
		"https://10.0.0.5/v1",
		"https://169.254.169.254/latest",
		"https://100.64.0.1/v1",
		"https://[64:ff9b::1]/v1",
		"https://[2002:7f00:1::1]/v1",
	}
	for _, u := range badURLs {
		if _, err := ValidateAulaaBaseURL(u); err == nil {
			t.Fatalf("ValidateAulaaBaseURL(%q) expected SSRF rejection", u)
		}
	}
	if !isDisallowedAulaaIP(nil) || !isDisallowedAulaaIP(net.ParseIP("::ffff:127.0.0.1")) || isDisallowedAulaaIP(net.ParseIP("1.1.1.1")) {
		t.Fatal("isDisallowedAulaaIP edge cases failed")
	}

	// Custom resolver SSRF checks: DNS error, empty IP list, poisoned dual-record DNS
	cErr := newSafeAulaaHTTPClientWithResolver(func(ctx context.Context, host string) ([]net.IPAddr, error) {
		return nil, errors.New("dns fail")
	})
	if _, err := cErr.Get("https://example.invalid/test"); err == nil {
		t.Fatal("expected DNS error")
	}
	cEmpty := newSafeAulaaHTTPClientWithResolver(func(ctx context.Context, host string) ([]net.IPAddr, error) {
		return nil, nil
	})
	if _, err := cEmpty.Get("https://example.invalid/test"); err == nil {
		t.Fatal("expected empty DNS result error")
	}
	cPoison := newSafeAulaaHTTPClientWithResolver(func(ctx context.Context, host string) ([]net.IPAddr, error) {
		return []net.IPAddr{{IP: net.ParseIP("1.1.1.1")}, {IP: net.ParseIP("127.0.0.1")}}, nil
	})
	if _, err := cPoison.Get("https://example.invalid/test"); err == nil || !strings.Contains(err.Error(), "SSRF guard") {
		t.Fatalf("expected poisoned dual-record SSRF block, got %v", err)
	}

	// 2. Pure helpers: IsAulaaConfigured, channels, webhook parsing, PaidAt, HMAC signature
	if IsAulaaConfigured(AulaaConfig{APIKey: ""}) || IsAulaaConfigured(AulaaConfig{APIKey: "sk_****_123"}) || IsAulaaConfigured(AulaaConfig{APIKey: "sk_xxxxxxxx"}) {
		t.Fatal("placeholder API keys must not be configured")
	}
	if !IsAulaaConfigured(AulaaConfig{APIKey: "sk_live_real_99999"}) {
		t.Fatal("real key should be configured")
	}
	if ResolveAulaaChannelCategory("qris", "") != "qris" ||
		ResolveAulaaChannelCategory("cc", "") != "cc" ||
		ResolveAulaaChannelCategory("bca", "") != "va" ||
		ResolveAulaaChannelCategory("dana", "") != "ewallet" ||
		ResolveAulaaChannelCategory("cash", "offline") != "" {
		t.Fatal("ResolveAulaaChannelCategory mismatch")
	}
	if ResolveAulaaAPIMethodCode("va") != "" || ResolveAulaaAPIMethodCode("cc") != "credit_card" || ResolveAulaaAPIMethodCode("qris") != "qris" {
		t.Fatal("ResolveAulaaAPIMethodCode mismatch")
	}

	// Envelope + flat + malformed webhook payloads
	pEnv, err := ParseAulaaWebhookPayload([]byte(`{"event":"payment.paid","data":{"order_id":"ORD-1","amount":30000}}`))
	if err != nil || pEnv.OrderID != "ORD-1" || pEnv.Status != "paid" {
		t.Fatalf("ParseAulaaWebhookPayload envelope = %+v, err=%v", pEnv, err)
	}
	pFlat, err := ParseAulaaWebhookPayload([]byte(`{"event":"payment.expired","order_id":"ORD-2","amount":15000}`))
	if err != nil || pFlat.OrderID != "ORD-2" || pFlat.Status != "expired" {
		t.Fatalf("ParseAulaaWebhookPayload flat = %+v, err=%v", pFlat, err)
	}
	if _, err := ParseAulaaWebhookPayload([]byte(`{bad`)); err == nil {
		t.Fatal("ParseAulaaWebhookPayload bad JSON expected error")
	}

	fbTime := time.Date(2026, 5, 1, 0, 0, 0, 0, time.UTC)
	if !ParseAulaaPaidAt("", fbTime).Equal(fbTime) || !ParseAulaaPaidAt("not-a-date", fbTime).Equal(fbTime) {
		t.Fatal("ParseAulaaPaidAt fallback failed")
	}
	if ParseAulaaPaidAt("2026-06-01T12:00:00Z", fbTime).Year() != 2026 {
		t.Fatal("ParseAulaaPaidAt RFC3339 failed")
	}

	raw := []byte(`{"order_id":"ORD-1"}`)
	mac := hmac.New(sha256.New, []byte("whsec_w7"))
	mac.Write(raw)
	validSig := hex.EncodeToString(mac.Sum(nil))
	if VerifyAulaaSignature(nil, validSig, "whsec_w7") || VerifyAulaaSignature(raw, "bad", "whsec_w7") || !VerifyAulaaSignature(raw, validSig, "whsec_w7") {
		t.Fatal("VerifyAulaaSignature checks failed")
	}

	// 3. HTTP endpoints + methods caching via httptest.NewServer
	t.Setenv("AULAA_ALLOW_LOCAL_HTTP", "true")
	InvalidateAulaaMethodsCache()
	t.Cleanup(InvalidateAulaaMethodsCache)

	var methodsMode atomic.Int32
	var methodsHits atomic.Int32
	var failEndpoints atomic.Bool
	var badJSON atomic.Bool

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if failEndpoints.Load() {
			w.WriteHeader(http.StatusInternalServerError)
			_, _ = w.Write([]byte(`{"error":"err"}`))
			return
		}
		if badJSON.Load() {
			w.WriteHeader(http.StatusOK)
			_, _ = w.Write([]byte(`not-json`))
			return
		}
		switch {
		case r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/payments"):
			_ = json.NewEncoder(w).Encode(AulaaCreatePaymentResponse{ID: "pay-1", OrderID: "O-1", Status: "pending", PaymentLink: "https://pay.test/1"})
		case r.Method == http.MethodGet && strings.HasSuffix(r.URL.Path, "/payments/methods"):
			methodsHits.Add(1)
			switch methodsMode.Load() {
			case 0:
				_, _ = w.Write([]byte(`{"methods":[{"code":"QRIS","name":"QRIS"},{"code":"off","is_available":false},{"code":"   "}]}`))
			case 1:
				_, _ = w.Write([]byte(`{"success":true,"data":[{"code":"bca","name":"BCA VA"}]}`))
			case 2:
				_, _ = w.Write([]byte(`{"methods":[]}`))
			case 3:
				_, _ = w.Write([]byte(`[{"code":"dana","name":"DANA"}]`))
			}
		case r.Method == http.MethodGet && strings.Contains(r.URL.Path, "/payments/"):
			_ = json.NewEncoder(w).Encode(AulaaPaymentStatusResponse{ID: "pay-1", OrderID: "O-1", Status: "paid"})
		case r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/cancel"):
			w.WriteHeader(http.StatusOK)
			_, _ = w.Write([]byte(`{"status":"cancelled"}`))
		}
	}))
	defer srv.Close()

	cfg := AulaaConfig{BaseURL: srv.URL, APIKey: "sk_live_w7_key"}

	// Validation errors (missing key / missing paymentID)
	if _, err := CreateAulaaPayment(AulaaConfig{}, AulaaCreatePaymentRequest{}); err == nil {
		t.Fatal("CreateAulaaPayment empty key expected error")
	}
	if _, err := CheckAulaaPaymentStatus(AulaaConfig{}, "p1"); err == nil {
		t.Fatal("CheckAulaaPaymentStatus empty key expected error")
	}
	if _, err := CheckAulaaPaymentStatus(cfg, "   "); err == nil {
		t.Fatal("CheckAulaaPaymentStatus empty paymentID expected error")
	}
	if _, err := GetAulaaPaymentMethods(AulaaConfig{}); err == nil {
		t.Fatal("GetAulaaPaymentMethods empty key expected error")
	}
	if _, err := GetCachedAulaaPaymentMethods(AulaaConfig{}); err == nil {
		t.Fatal("GetCachedAulaaPaymentMethods empty key expected error")
	}
	if err := CancelAulaaPayment(AulaaConfig{}, "p1"); err == nil {
		t.Fatal("CancelAulaaPayment empty key expected error")
	}
	if err := CancelAulaaPayment(cfg, "   "); err == nil {
		t.Fatal("CancelAulaaPayment empty paymentID expected error")
	}

	// Happy paths + cache hit/invalidation + all 4 methods response shapes
	if resp, err := CreateAulaaPayment(cfg, AulaaCreatePaymentRequest{OrderID: "O-1", Amount: 30000.4, PaymentMethod: "qris"}); err != nil || resp.ID != "pay-1" {
		t.Fatalf("CreateAulaaPayment = %+v, err=%v", resp, err)
	}
	if stResp, err := CheckAulaaPaymentStatus(cfg, "pay-1"); err != nil || stResp.Status != "paid" {
		t.Fatalf("CheckAulaaPaymentStatus = %+v, err=%v", stResp, err)
	}
	if err := CancelAulaaPayment(cfg, "pay-1"); err != nil {
		t.Fatalf("CancelAulaaPayment failed: %v", err)
	}

	items1, err := GetCachedAulaaPaymentMethods(cfg)
	if err != nil || len(items1) != 1 || items1[0].Code != "qris" {
		t.Fatalf("GetCachedAulaaPaymentMethods miss = %+v, err=%v", items1, err)
	}
	items2, err := GetCachedAulaaPaymentMethods(cfg)
	if err != nil || len(items2) != 1 || methodsHits.Load() != 1 {
		t.Fatalf("expected cache hit with hits=1, got hits=%d err=%v", methodsHits.Load(), err)
	}
	InvalidateAulaaMethodsCache()
	for mode := int32(1); mode <= 3; mode++ {
		methodsMode.Store(mode)
		if _, err := GetAulaaPaymentMethods(cfg); err != nil {
			t.Fatalf("GetAulaaPaymentMethods mode %d failed: %v", mode, err)
		}
	}

	// Error status & malformed JSON paths
	failEndpoints.Store(true)
	if _, err := CreateAulaaPayment(cfg, AulaaCreatePaymentRequest{}); err == nil {
		t.Fatal("CreateAulaaPayment 500 expected error")
	}
	if _, err := CheckAulaaPaymentStatus(cfg, "pay-1"); err == nil {
		t.Fatal("CheckAulaaPaymentStatus 500 expected error")
	}
	if _, err := GetCachedAulaaPaymentMethods(cfg); err == nil {
		t.Fatal("GetCachedAulaaPaymentMethods 500 expected error")
	}
	if err := CancelAulaaPayment(cfg, "pay-1"); err == nil {
		t.Fatal("CancelAulaaPayment 500 expected error")
	}
	failEndpoints.Store(false)
	badJSON.Store(true)
	if _, err := CreateAulaaPayment(cfg, AulaaCreatePaymentRequest{}); err == nil {
		t.Fatal("CreateAulaaPayment bad JSON expected error")
	}
	if _, err := CheckAulaaPaymentStatus(cfg, "pay-1"); err == nil {
		t.Fatal("CheckAulaaPaymentStatus bad JSON expected error")
	}
	if _, err := GetAulaaPaymentMethods(cfg); err == nil {
		t.Fatal("GetAulaaPaymentMethods bad JSON expected error")
	}
}

func TestW7_StoreDeletionActivityLogAndSessionHardening(t *testing.T) {
	// 1. Nil-DB / nil-tx guards for store_deletion, ticket_retention, activity_log
	if err := QueueClosedAccountMedia(nil, 1, nil); err == nil {
		t.Fatal("QueueClosedAccountMedia(nil) expected error")
	}
	if err := RemoveClosedAccountMedia(context.Background(), nil, nil, nil, 1); err == nil {
		t.Fatal("RemoveClosedAccountMedia(nil) expected error")
	}
	if _, err := PreviewTicketRetention(nil, 45); err == nil {
		t.Fatal("PreviewTicketRetention(nil) expected error")
	}
	if _, err := PurgeExpiredClosedTickets(nil, nil); err == nil {
		t.Fatal("PurgeExpiredClosedTickets(nil) expected error")
	}
	if _, _, err := DeleteOwnerTicketRecords(nil, 1); err == nil {
		t.Fatal("DeleteOwnerTicketRecords(nil) expected error")
	}
	if _, err := RemoveOwnerTicketFiles(context.Background(), nil, nil, []string{"support/a.txt"}); err == nil {
		t.Fatal("RemoveOwnerTicketFiles(nil, keys) expected error")
	}
	if n, err := RemoveOwnerTicketFiles(context.Background(), nil, nil, nil); err != nil || n != 0 {
		t.Fatalf("RemoveOwnerTicketFiles empty keys = %d, %v", n, err)
	}
	if _, _, err := PurgeUserTicketsAndAttachments(nil, nil, 1); err == nil {
		t.Fatal("PurgeUserTicketsAndAttachments(nil) expected error")
	}
	if _, err := CleanOldActivityLogs(nil); err == nil {
		t.Fatal("CleanOldActivityLogs(nil) expected error")
	}

	// Pure storage namespace helpers in store_deletion.go
	if IsInternalStorageReference("") || IsInternalStorageReference("https://cdn.example.com/img.png") {
		t.Fatal("external/empty should not be internal storage ref")
	}
	if !IsInternalStorageReference("/storage/stores/1/products/a.jpg") || !IsInternalStorageReference("private/billing/users/1/p.jpg") {
		t.Fatal("internal storage refs not detected")
	}
	if StoreScopedPublicMediaKey("/storage/stores/5/products/a.jpg", 0, "products") != "" ||
		StoreScopedPublicMediaKey("/storage/private/stores/5/products/a.jpg", 5, "products") != "" ||
		StoreScopedPublicMediaKey("/storage/stores/5/billing/a.jpg", 5, "billing") != "" ||
		StoreScopedPublicMediaKey("/storage/stores/6/products/a.jpg", 5, "products") != "" ||
		StoreScopedPublicMediaKey("/storage/stores/5/other/a.jpg", 5, "products") != "" ||
		StoreScopedPublicMediaKey("/storage/stores/5/products/a.jpg", 5, "products") == "" ||
		StoreScopedPublicMediaKey("/storage/stores/5/flat.jpg", 5, "products") == "" {
		t.Fatal("StoreScopedPublicMediaKey matrix failed")
	}
	if n, err := HardDeleteStorePublicMedia("/storage/stores/99/products/a.jpg", 5, "products"); err != nil || n != 0 {
		t.Fatalf("HardDeleteStorePublicMedia foreign store = %d, %v", n, err)
	}

	// 2. Activity log chain tampering, CSV export, and StartActivityLogCleaner
	if ComputeActivityHash(nil, nil) != "" {
		t.Fatal("ComputeActivityHash(nil) expected empty")
	}
	if truncateString("halo dunia panjang", 4) != "halo" {
		t.Fatal("truncateString failed")
	}
	if err := RecordActivityErr(RecordActivityParams{DB: nil}); err != nil {
		t.Fatalf("RecordActivityErr(nil DB) = %v", err)
	}

	actDB := openServicesCovDB(t, &models.ActivityLog{}, &models.ArchivedActivityLog{}, &models.Store{})
	repEmpty, err := VerifyActivityLogChain(actDB, 0)
	if err != nil || !repEmpty.Intact || repEmpty.CheckedCount != 0 {
		t.Fatalf("VerifyActivityLogChain empty = %+v, err=%v", repEmpty, err)
	}

	// Seed legacy unchained row -> intact with UnchainedLegacyCount=1
	legacy := models.ActivityLog{ActorRole: "system", Action: "legacy.init", CreatedAt: time.Now().UTC()}
	_ = actDB.Create(&legacy).Error
	repLeg, err := VerifyActivityLogChain(actDB, 100)
	if err != nil || !repLeg.Intact || repLeg.UnchainedLegacyCount != 1 {
		t.Fatalf("VerifyActivityLogChain legacy = %+v, err=%v", repLeg, err)
	}

	// Record 2 chained rows
	_ = RecordActivityErr(RecordActivityParams{DB: actDB, Action: "a.1", Description: "first", Changes: map[string]string{"api_key": "secret123", "ok": "v"}})
	_ = RecordActivityErr(RecordActivityParams{DB: actDB, Action: "a.2", Description: "second"})
	repOK, err := VerifyActivityLogChain(actDB, 100)
	if err != nil || !repOK.Intact || repOK.ChainedCount != 2 {
		t.Fatalf("VerifyActivityLogChain valid = %+v, err=%v", repOK, err)
	}

	// Tamper #1: modify description of row 2 -> HMAC mismatch
	var rows []models.ActivityLog
	actDB.Where("chain_seq > 0").Order("chain_seq ASC").Find(&rows)
	_ = actDB.Model(&models.ActivityLog{}).Where("id = ?", rows[1].ID).Update("description", "tampered").Error
	repHMAC, _ := VerifyActivityLogChain(actDB, 100)
	if repHMAC.Intact || repHMAC.BrokenAtID == nil {
		t.Fatalf("expected HMAC tamper detection, got %+v", repHMAC)
	}

	// Tamper #2: broken PrevHash on row 2
	_ = actDB.Model(&models.ActivityLog{}).Where("id = ?", rows[1].ID).Updates(map[string]interface{}{
		"description": "second",
		"prev_hash":   "bad_prev_hash",
	}).Error
	repPrev, _ := VerifyActivityLogChain(actDB, 100)
	if repPrev.Intact {
		t.Fatalf("expected PrevHash tamper detection, got %+v", repPrev)
	}

	// Tamper #3: broken ChainSeq gap on row 2
	_ = actDB.Model(&models.ActivityLog{}).Where("id = ?", rows[1].ID).Updates(map[string]interface{}{
		"prev_hash": rows[0].EntryHash,
		"chain_seq": 9,
	}).Error
	repSeq, _ := VerifyActivityLogChain(actDB, 100)
	if repSeq.Intact {
		t.Fatalf("expected ChainSeq gap detection, got %+v", repSeq)
	}

	// Tamper #4: unchained row injected AFTER chain started (chain_seq=2, entry_hash="")
	_ = actDB.Model(&models.ActivityLog{}).Where("id = ?", rows[1].ID).Updates(map[string]interface{}{
		"chain_seq":  2,
		"entry_hash": "",
	}).Error
	repInjected, _ := VerifyActivityLogChain(actDB, 100)
	if repInjected.Intact {
		t.Fatalf("expected injected unchained row detection, got %+v", repInjected)
	}

	// ExportActivityLogsCSV valid + error writer
	var csvBuf bytes.Buffer
	if err := ExportActivityLogsCSV(&csvBuf, rows, "Asia/Jayapura"); err != nil || !strings.Contains(csvBuf.String(), "WIT") {
		t.Fatalf("ExportActivityLogsCSV failed: err=%v", err)
	}
	if err := ExportActivityLogsCSV(w7FailingWriter{}, rows); err == nil {
		t.Fatal("ExportActivityLogsCSV failing writer expected error")
	}

	// StartActivityLogCleaner short lifecycle
	cleanCtx, cleanCancel := context.WithCancel(context.Background())
	StartActivityLogCleaner(cleanCtx, actDB, 15*time.Millisecond)
	time.Sleep(40 * time.Millisecond)
	cleanCancel()
	time.Sleep(25 * time.Millisecond)

	// 3. Session service hardening: LRU 10-session eviction, grace rotation, prev_token revoke, MFA cleanup
	sessDB := openServicesCovDB(t, &models.User{}, &models.UserSession{}, &models.MFAAuthCompletion{})
	prevGlobalDB := database.DB
	database.DB = nil
	t.Cleanup(func() { database.DB = prevGlobalDB })

	if resolveSessionBlacklistTTL(time.Time{}, time.Time{}) != defaultBlacklistFallbackTTL {
		t.Fatal("zero expiresAt TTL fallback failed")
	}
	if resolveSessionBlacklistTTL(time.Now().UTC().Add(-time.Hour), time.Time{}) != time.Minute {
		t.Fatal("past expiresAt TTL clamp failed")
	}
	if _, _, err := CreateUserSessionTx(nil, 1, "t", time.Now().Add(time.Hour), "", "", time.Time{}); !errors.Is(err, ErrSessionStorageUnavailable) {
		t.Fatalf("CreateUserSessionTx(nil) = %v", err)
	}
	if _, _, err := CreateUserSessionTx(sessDB, 0, "", time.Time{}, "", "", time.Time{}); !errors.Is(err, ErrSessionInvalidInput) {
		t.Fatalf("CreateUserSessionTx invalid = %v", err)
	}
	if _, err := CreateDurableUserSession(nil, 1, "t", time.Now().Add(time.Hour), "", ""); !errors.Is(err, ErrSessionStorageUnavailable) {
		t.Fatalf("CreateDurableUserSession(nil) = %v", err)
	}
	if err := RevokeSessionByTokenID(nil, ""); err != nil {
		t.Fatalf("RevokeSessionByTokenID empty = %v", err)
	}
	if err := RevokeSessionByTokenID(nil, "tok-x"); err != nil {
		t.Fatalf("RevokeSessionByTokenID nil DB = %v", err)
	}
	if n, err := RevokeOtherSessionsForUser(nil, 0, ""); err != nil || n != 0 {
		t.Fatalf("RevokeOtherSessionsForUser(0) = %d, %v", n, err)
	}
	if n, err := RevokeOtherSessionsForUser(nil, 1, ""); err != nil || n != 0 {
		t.Fatalf("RevokeOtherSessionsForUser(nil) = %d, %v", n, err)
	}
	if n, err := CleanupExpiredUserSessions(nil); err != nil || n != 0 {
		t.Fatalf("CleanupExpiredUserSessions(nil) = %d, %v", n, err)
	}
	if err := RevokeAllSessionsForUser(nil, 0); err != nil {
		t.Fatalf("RevokeAllSessionsForUser(0) = %v", err)
	}
	if err := RevokeAllSessionsForUser(nil, 1); !errors.Is(err, ErrSessionStorageUnavailable) {
		t.Fatalf("RevokeAllSessionsForUser(nil) = %v", err)
	}
	if err := RotateUserSessionToken(nil, "", "new", time.Now().Add(time.Hour), ""); err != nil {
		t.Fatalf("RotateUserSessionToken empty = %v", err)
	}
	if err := RotateUserSessionToken(nil, "old", "new", time.Now().Add(time.Hour), ""); err != nil {
		t.Fatalf("RotateUserSessionToken nil DB = %v", err)
	}
	if err := RotateUserSessionTokenStrictWithGrace(nil, 1, "o", "n", time.Now().Add(time.Hour), "", 0); !errors.Is(err, ErrSessionStorageUnavailable) {
		t.Fatalf("RotateUserSessionTokenStrictWithGrace(nil) = %v", err)
	}
	if err := RotateUserSessionTokenStrictWithGrace(sessDB, 0, "", "", time.Time{}, "", 0); !errors.Is(err, ErrSessionInvalidInput) {
		t.Fatalf("RotateUserSessionTokenStrictWithGrace invalid = %v", err)
	}

	uSess := models.User{Name: "Sess User", Email: "sess@w7.local", PlatformRole: "merchant"}
	_ = sessDB.Create(&uSess).Error
	expFuture := time.Now().UTC().Add(24 * time.Hour)
	// Create 11 sessions to trigger 10-session LRU eviction
	for i := 0; i < 11; i++ {
		if _, err := CreateDurableUserSession(sessDB, uSess.ID, fmt.Sprintf("jti-%d", i), expFuture, "10.0.0.1, 10.0.0.2", ""); err != nil {
			t.Fatalf("CreateDurableUserSession #%d: %v", i, err)
		}
	}
	BlacklistTokenIDs([]string{"jti-0"}, 0)

	// Rotate with grace -> then revoke by previous token ID!
	if err := RotateUserSessionTokenStrictWithGrace(sessDB, uSess.ID, "jti-10", "jti-10-rot", expFuture, "1.2.3.4", time.Minute); err != nil {
		t.Fatalf("RotateUserSessionTokenStrictWithGrace failed: %v", err)
	}
	if err := RevokeSessionByTokenID(sessDB, "jti-10"); err != nil {
		t.Fatalf("RevokeSessionByTokenID by prev_token_id failed: %v", err)
	}
	// Missing token fallback
	if err := RevokeSessionByTokenID(sessDB, "does-not-exist"); err == nil {
		t.Fatal("RevokeSessionByTokenID missing expected error")
	}
	// Rotate with no grace -> then RevokeOtherSessionsForUser -> then RevokeAllSessionsForUser
	if err := RotateUserSessionTokenStrict(sessDB, uSess.ID, "jti-9", "jti-9-rot", expFuture, "1.2.3.5"); err != nil {
		t.Fatalf("RotateUserSessionTokenStrict failed: %v", err)
	}
	if err := RotateUserSessionToken(sessDB, "jti-8", "jti-8-rot", expFuture, "1.2.3.6"); err != nil {
		t.Fatalf("RotateUserSessionToken failed: %v", err)
	}
	if n, err := RevokeOtherSessionsForUser(sessDB, uSess.ID, "jti-9-rot"); err != nil || n < 1 {
		t.Fatalf("RevokeOtherSessionsForUser = %d, err=%v", n, err)
	}
	if err := RevokeAllSessionsForUser(sessDB, uSess.ID); err != nil {
		t.Fatalf("RevokeAllSessionsForUser failed: %v", err)
	}

	// Expired session > 30d + MFAAuthCompletion cleanup
	oldExp := time.Now().UTC().AddDate(0, 0, -40)
	expiredSess := models.UserSession{UserID: uSess.ID, TokenID: "jti-expired-40d", ExpiresAt: oldExp, LastActiveAt: oldExp}
	_ = sessDB.Create(&expiredSess).Error
	if n, err := CleanupExpiredUserSessions(sessDB); err != nil || n < 1 {
		t.Fatalf("CleanupExpiredUserSessions = %d, err=%v", n, err)
	}
}

func TestW7_TicketRetentionAndClosedAccountMedia_DisposablePostgres(t *testing.T) {
	pgDB := openServicesDisposablePostgres(t)

	// 1. PreviewTicketRetention age thresholds (15 -> 0, 45 -> 1, 75 -> 2)
	c15, err := PreviewTicketRetention(pgDB, 15)
	if err != nil || c15 != 0 {
		t.Fatalf("PreviewTicketRetention(15) = %d, %v", c15, err)
	}
	c45, err := PreviewTicketRetention(pgDB, 45)
	if err != nil || c45 != 1 {
		t.Fatalf("PreviewTicketRetention(45) = %d, %v", c45, err)
	}
	c75, err := PreviewTicketRetention(pgDB, 75)
	if err != nil || c75 != 2 {
		t.Fatalf("PreviewTicketRetention(75) = %d, %v", c75, err)
	}

	// 2. Prepare temp local storage root & driver
	tmpPublic := t.TempDir()
	tmpPrivate := t.TempDir()
	t.Setenv("STORAGE_LOCAL_ROOT", tmpPublic)
	t.Setenv("STORAGE_PRIVATE_ROOT", tmpPrivate)
	cfg := &config.Config{
		StorageDriver:      "local",
		StorageLocalRoot:   tmpPublic,
		StoragePrivateRoot: tmpPrivate,
	}
	driver := storage.NewLocalStorageService(cfg)

	writeFile := func(base, rel, content string) {
		full := filepath.Join(base, filepath.FromSlash(rel))
		if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
			t.Fatalf("mkdir %s: %v", full, err)
		}
		if err := os.WriteFile(full, []byte(content), 0o600); err != nil {
			t.Fatalf("write %s: %v", full, err)
		}
	}

	// Seed users & expired billing ticket + fresh technical ticket
	owner1 := models.User{Name: "Ticket Owner 1", Email: "tkt1@w7.local", PlatformRole: "merchant"}
	if err := pgDB.Create(&owner1).Error; err != nil {
		t.Fatalf("create owner1: %v", err)
	}
	closed35d := time.Now().UTC().AddDate(0, 0, -35)
	closed10d := time.Now().UTC().AddDate(0, 0, -10)

	tktExpired := models.SupportTicket{
		TicketNumber: "TKT-W7-EXP-1",
		UserID:       owner1.ID,
		Category:     "billing",
		Status:       "closed",
		Subject:      "Expired billing ticket",
		ClosedAt:     &closed35d,
	}
	tktFresh := models.SupportTicket{
		TicketNumber: "TKT-W7-FRESH-1",
		UserID:       owner1.ID,
		Category:     "technical",
		Status:       "closed",
		Subject:      "Fresh technical ticket",
		ClosedAt:     &closed10d,
	}
	_ = pgDB.Create(&tktExpired).Error
	_ = pgDB.Create(&tktFresh).Error

	msgExp := models.SupportMessage{TicketID: tktExpired.ID, SenderID: owner1.ID, SenderType: "user", Message: "lampiran"}
	_ = pgDB.Create(&msgExp).Error

	writeFile(tmpPublic, "support/t1.txt", "file1")
	writeFile(tmpPublic, "support/t1.txt.fiber.gz", "gz1")
	writeFile(tmpPublic, "support/t2.txt", "file2")

	atts := []models.SupportAttachment{
		{MessageID: msgExp.ID, FileName: "t1.txt", StorageKey: "support/t1.txt", FileSize: 5},
		{MessageID: msgExp.ID, FileName: "t2.txt", FileURL: "/storage/support/t2.txt", FileSize: 5},
		{MessageID: msgExp.ID, FileName: "bad.txt", StorageKey: "../outside/evil.txt", FileSize: 5},
		{MessageID: msgExp.ID, FileName: "empty.txt", StorageKey: "", FileURL: "", FileSize: 0},
	}
	for i := range atts {
		_ = pgDB.Create(&atts[i]).Error
	}

	stats, err := PurgeExpiredClosedTickets(pgDB, driver)
	if err != nil {
		t.Fatalf("PurgeExpiredClosedTickets: %v", err)
	}
	if stats.PurgedTickets != 1 || stats.PurgedFiles != 2 {
		t.Fatalf("unexpected PurgeExpiredClosedTickets stats: %+v", stats)
	}

	// 3. PurgeUserTicketsAndAttachments + QueueClosedAccountMedia + RemoveClosedAccountMedia
	msgFresh := models.SupportMessage{TicketID: tktFresh.ID, SenderID: owner1.ID, SenderType: "user", Message: "lampiran fresh"}
	_ = pgDB.Create(&msgFresh).Error
	writeFile(tmpPrivate, "support/owner1.txt", "ownerfile")
	_ = pgDB.Create(&models.SupportAttachment{
		MessageID:  msgFresh.ID,
		FileName:   "owner1.txt",
		StorageKey: "private/support/owner1.txt",
		FileSize:   9,
	}).Error

	purgedT, purgedF, err := PurgeUserTicketsAndAttachments(pgDB, driver, owner1.ID)
	if err != nil || purgedT != 1 || purgedF != 1 {
		t.Fatalf("PurgeUserTicketsAndAttachments = (%d,%d), err=%v", purgedT, purgedF, err)
	}

	// QueueClosedAccountMedia + delete user + RemoveClosedAccountMedia cleans private billing prefix & pending row
	writeFile(tmpPrivate, fmt.Sprintf("billing/users/%d/proof.png", owner1.ID), "pngdata")
	writeFile(tmpPrivate, "support/queued.txt", "qdata")
	if err := pgDB.Transaction(func(tx *gorm.DB) error {
		if err := QueueClosedAccountMedia(tx, owner1.ID, []string{"private/support/queued.txt"}); err != nil {
			return err
		}
		return tx.Unscoped().Delete(&models.User{}, owner1.ID).Error
	}); err != nil {
		t.Fatalf("queue & delete owner1: %v", err)
	}
	if err := RemoveClosedAccountMedia(context.Background(), pgDB, driver, cfg, owner1.ID); err != nil {
		t.Fatalf("RemoveClosedAccountMedia: %v", err)
	}
	var remPending int64
	pgDB.Table("pending_owner_media_deletions").Where("owner_id = ?", owner1.ID).Count(&remPending)
	if remPending != 0 {
		t.Fatalf("expected 0 pending_owner_media_deletions, got %d", remPending)
	}

	// retryDeletedStoreMedia exercises both pending tables cleanly (with nil & live DB)
	retryDeletedStoreMedia(nil)
	prevAppCfg := config.AppConfig
	config.AppConfig = cfg
	t.Cleanup(func() { config.AppConfig = prevAppCfg })
	retryDeletedStoreMedia(pgDB)
}
