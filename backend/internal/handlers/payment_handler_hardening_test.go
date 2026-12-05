package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func w3SetupPaymentDB(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Product{},
		&models.SubscriptionPlan{},
		&models.SubscriptionOrder{},
		&models.Coupon{},
		&models.CouponRedemption{},
		&models.AdSlot{},
		&models.AdCampaign{},
		&models.AdOrder{},
		&models.Setting{},
		&models.Notification{},
		&models.ActivityLog{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	mustCreate(t, db, &models.SubscriptionPlan{
		Code:              "free",
		Name:              "Free",
		PriceMonthly:      security.ZeroMoney(),
		StorageLimitBytes: 100 << 20,
		MaxItems:          15,
		MaxImagesPerItem:  10,
		IsActive:          true,
	})
	mustCreate(t, db, &models.SubscriptionPlan{
		Code:              "pro_starter",
		Name:              "Pro Starter",
		PriceMonthly:      security.MoneyFromRupiah(50000),
		StorageLimitBytes: 2 << 30,
		MaxItems:          150,
		MaxImagesPerItem:  10,
		IsActive:          true,
	})
	mustCreate(t, db, &models.Setting{Key: "aulaa_webhook_secret", Value: "whsec_w3_payment_secret"})
	mustCreate(t, db, &models.Setting{Key: "payment_system_mode", Value: "gateway_aulaa"})
	return db
}

func w3SeedRBACRole(t *testing.T, db *gorm.DB, slug string, permKeys ...string) {
	t.Helper()
	role := models.PlatformRole{Slug: slug, Name: strings.ToUpper(slug), IsSystem: true}
	if err := db.Where("slug = ?", slug).FirstOrCreate(&role).Error; err != nil {
		t.Fatalf("seed role %s: %v", slug, err)
	}
	for _, key := range permKeys {
		perm := models.PlatformPermission{Key: key, Group: "test", Name: key}
		if err := db.Where("key = ?", key).FirstOrCreate(&perm).Error; err != nil {
			t.Fatalf("seed perm %s: %v", key, err)
		}
		rp := models.PlatformRolePermission{RoleID: role.ID, PermissionID: perm.ID}
		if err := db.Where("role_id = ? AND permission_id = ?", role.ID, perm.ID).FirstOrCreate(&rp).Error; err != nil {
			t.Fatalf("link role %s -> %s: %v", slug, key, err)
		}
	}
}

func w3WithNilGlobalDB(t *testing.T) {
	t.Helper()
	orig := database.DB
	database.DB = nil
	t.Cleanup(func() {
		database.DB = orig
	})
}

func TestW3PaymentHandler_WebhookEdgeCasesAndNilGuards(t *testing.T) {
	// 1. Nil DB guard returns 503
	nilApp := fiber.New()
	nilApp.Post("/wh", NewPaymentHandler(nil).HandleAulaaWebhook)
	resp, body := doHardeningReq(t, nilApp, http.MethodPost, "/wh", `{}`, nil)
	if resp.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("nil DB webhook status=%d body=%s, want 503", resp.StatusCode, body)
	}

	db := w3SetupPaymentDB(t)
	h := NewPaymentHandler(db)
	app := fiber.New()
	app.Post("/wh", h.HandleAulaaWebhook)

	owner := models.User{Email: "w3-wh-owner@test.com", Name: "Owner", PlatformRole: "merchant"}
	mustCreate(t, db, &owner)
	store := models.Store{UserID: owner.ID, Slug: "w3-wh-store", StoreTitle: "W3 Store", Plan: "free", PlanStatus: "active"}
	mustCreate(t, db, &store)

	secret := "whsec_w3_payment_secret"
	postWH := func(raw []byte) (*http.Response, string) {
		return doHardeningReq(t, app, http.MethodPost, "/wh", string(raw), map[string]string{
			"Content-Type":        "application/json",
			"X-Webhook-Signature": signPaymentWebhookBody(secret, raw),
		})
	}

	// 2. Bad JSON -> 400; missing order_id -> 400
	if r, b := postWH([]byte(`{not-json`)); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("bad json status=%d body=%s, want 400", r.StatusCode, b)
	}
	if r, b := postWH([]byte(`{"status":"paid","amount":50000}`)); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("empty order_id status=%d body=%s, want 400", r.StatusCode, b)
	}

	// 3. Subscription webhook: refunded idempotent, terminal non-payable ignores paid, failure on non-pending, duplicate failure, default pending
	refundedSub := models.SubscriptionOrder{
		StoreID: store.ID, UserID: owner.ID, OrderNumber: "INV-W3-SUB-REF",
		PlanCode: "pro_starter", PaymentStatus: "refunded", FinalAmount: security.MoneyFromRupiah(50000),
	}
	rejectedSub := models.SubscriptionOrder{
		StoreID: store.ID, UserID: owner.ID, OrderNumber: "INV-W3-SUB-REJ",
		PlanCode: "pro_starter", PaymentStatus: "rejected", FinalAmount: security.MoneyFromRupiah(50000),
	}
	pendingSub := models.SubscriptionOrder{
		StoreID: store.ID, UserID: owner.ID, OrderNumber: "INV-W3-SUB-PND",
		PlanCode: "pro_starter", PaymentStatus: "pending", FinalAmount: security.MoneyFromRupiah(50000),
	}
	mustCreate(t, db, &refundedSub)
	mustCreate(t, db, &rejectedSub)
	mustCreate(t, db, &pendingSub)

	for _, tc := range []struct {
		name string
		raw  string
	}{
		{"sub_already_refunded", `{"order_id":"INV-W3-SUB-REF","status":"paid","amount":50000}`},
		{"sub_terminal_ignores_paid", `{"order_id":"INV-W3-SUB-REJ","status":"paid","amount":50000}`},
		{"sub_non_pending_ignores_failed", `{"order_id":"INV-W3-SUB-REJ","status":"failed","amount":50000}`},
		{"sub_pending_default_status", `{"order_id":"INV-W3-SUB-PND","status":"pending","amount":50000}`},
		{"sub_cancelled_transition", `{"order_id":"INV-W3-SUB-PND","status":"cancelled","amount":50000,"payment_method":"qris"}`},
		{"sub_duplicate_cancelled", `{"order_id":"INV-W3-SUB-PND","status":"cancelled","amount":50000}`},
	} {
		r, b := postWH([]byte(tc.raw))
		if r.StatusCode != http.StatusOK {
			t.Fatalf("%s: status=%d body=%s, want 200", tc.name, r.StatusCode, b)
		}
	}
	var chkSub models.SubscriptionOrder
	db.First(&chkSub, pendingSub.ID)
	if chkSub.PaymentStatus != "cancelled" {
		t.Fatalf("pendingSub status=%q, want cancelled", chkSub.PaymentStatus)
	}

	// 4. AdOrder webhook: refunded idempotent, paid ignores failure, terminal ignores paid, DurationDays<1 fallback, failure duplicate & non-pending, default pending
	slot := models.AdSlot{SlotCode: "w3_slot", Name: "W3 Slot", TargetEntity: "store", DefaultRatePerDay: security.MoneyFromRupiah(10000)}
	mustCreate(t, db, &slot)
	mkCamp := func(code string) models.AdCampaign {
		c := models.AdCampaign{CampaignCode: code, StoreID: store.ID, AdSlotID: slot.ID, TargetID: uint64(store.ID), CampaignName: code, Status: "pending_payment"}
		mustCreate(t, db, &c)
		return c
	}
	c1, c2, c3, c4 := mkCamp("CMP-W3-1"), mkCamp("CMP-W3-2"), mkCamp("CMP-W3-3"), mkCamp("CMP-W3-4")
	adRef := models.AdOrder{OrderNumber: "INV-W3-AD-REF", CampaignID: c1.ID, StoreID: store.ID, UserID: owner.ID, FinalAmount: security.MoneyFromRupiah(20000), PaymentStatus: "refunded"}
	adRej := models.AdOrder{OrderNumber: "INV-W3-AD-REJ", CampaignID: c2.ID, StoreID: store.ID, UserID: owner.ID, FinalAmount: security.MoneyFromRupiah(20000), PaymentStatus: "rejected"}
	adZeroDays := models.AdOrder{OrderNumber: "INV-W3-AD-0D", CampaignID: c3.ID, StoreID: store.ID, UserID: owner.ID, DurationDays: 0, FinalAmount: security.MoneyFromRupiah(20000), PaymentStatus: "pending"}
	adFail := models.AdOrder{OrderNumber: "INV-W3-AD-FAIL", CampaignID: c4.ID, StoreID: store.ID, UserID: owner.ID, DurationDays: 2, FinalAmount: security.MoneyFromRupiah(20000), PaymentStatus: "pending"}
	mustCreate(t, db, &adRef)
	mustCreate(t, db, &adRej)
	mustCreate(t, db, &adZeroDays)
	mustCreate(t, db, &adFail)

	for _, tc := range []struct {
		name string
		raw  string
	}{
		{"ad_already_refunded", `{"order_id":"INV-W3-AD-REF","status":"paid","amount":20000}`},
		{"ad_terminal_ignores_paid", `{"order_id":"INV-W3-AD-REJ","status":"paid","amount":20000}`},
		{"ad_non_pending_ignores_failed", `{"order_id":"INV-W3-AD-REJ","status":"failed","amount":20000}`},
		{"ad_default_pending_noop", `{"order_id":"INV-W3-AD-0D","status":"pending","amount":20000}`},
		{"ad_paid_zero_days_coerced", `{"order_id":"INV-W3-AD-0D","status":"paid","amount":20000,"payment_method":"qris"}`},
		{"ad_paid_ignores_expired", `{"order_id":"INV-W3-AD-0D","status":"expired","amount":20000}`},
		{"ad_failed_transition", `{"order_id":"INV-W3-AD-FAIL","status":"failed","amount":20000,"payment_method":"bca_va"}`},
		{"ad_duplicate_failed", `{"order_id":"INV-W3-AD-FAIL","status":"failed","amount":20000}`},
	} {
		r, b := postWH([]byte(tc.raw))
		if r.StatusCode != http.StatusOK {
			t.Fatalf("%s: status=%d body=%s, want 200", tc.name, r.StatusCode, b)
		}
	}
	var chkCamp3 models.AdCampaign
	db.First(&chkCamp3, c3.ID)
	if chkCamp3.Status != "active" || chkCamp3.EndAt.Sub(chkCamp3.StartAt) < 23*time.Hour {
		t.Fatalf("adZeroDays camp status=%q start=%v end=%v, want active with >=1 day", chkCamp3.Status, chkCamp3.StartAt, chkCamp3.EndAt)
	}
	var chkCamp4 models.AdCampaign
	db.First(&chkCamp4, c4.ID)
	if chkCamp4.Status != "cancelled" {
		t.Fatalf("adFail camp status=%q, want cancelled", chkCamp4.Status)
	}
}

func TestW3PaymentHandler_SyncOrderAndAdOrder_DIRBACAndGatewayStates(t *testing.T) {
	t.Setenv("AULAA_ALLOW_LOCAL_HTTP", "true")
	w3WithNilGlobalDB(t)

	db := w3SetupPaymentDB(t)
	w3SeedRBACRole(t, db, "finance", "finance:orders:read")
	w3SeedRBACRole(t, db, "content", "monetization:google:manage")
	w3SeedRBACRole(t, db, "support", "support:tickets:read")

	owner := models.User{Email: "w3-sync-owner@test.com", Name: "Owner", PlatformRole: "merchant"}
	otherOwner := models.User{Email: "w3-sync-other@test.com", Name: "Other", PlatformRole: "merchant"}
	financeStaff := models.User{Email: "w3-sync-fin@test.com", Name: "Fin Staff", PlatformRole: "finance"}
	monetStaff := models.User{Email: "w3-sync-mon@test.com", Name: "Mon Staff", PlatformRole: "content"}
	supportStaff := models.User{Email: "w3-sync-sup@test.com", Name: "Sup Staff", PlatformRole: "support"}
	for _, u := range []*models.User{&owner, &otherOwner, &financeStaff, &monetStaff, &supportStaff} {
		mustCreate(t, db, u)
	}

	store := models.Store{UserID: owner.ID, Slug: "w3-sync-store", StoreTitle: "Sync Store", Plan: "free", PlanStatus: "active"}
	otherStore := models.Store{UserID: otherOwner.ID, Slug: "w3-other-store", StoreTitle: "Other Store", Plan: "free", PlanStatus: "active"}
	mustCreate(t, db, &store)
	mustCreate(t, db, &otherStore)

	var (
		createStatusCode = http.StatusOK
		createLink       = "https://pay.aulaa.test/session/lazy-1"
		checkStatusCode  = http.StatusOK
		checkRemoteState = "pending"
		checkAmount      = 50000.0
	)
	mockAulaa := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		if r.Method == http.MethodPost && r.URL.Path == "/v1/payments" {
			if createStatusCode != http.StatusOK {
				w.WriteHeader(createStatusCode)
				_, _ = w.Write([]byte(`{"error":"upstream fail"}`))
				return
			}
			_, _ = fmt.Fprintf(w, `{"id":"pay_lazy_001","order_id":"INV-W3-LAZY","amount":50000,"status":"pending","payment_link":%q,"expired_at":"2026-12-31T10:00:00Z"}`, createLink)
			return
		}
		if r.Method == http.MethodGet && strings.HasPrefix(r.URL.Path, "/v1/payments/") {
			if checkStatusCode != http.StatusOK {
				w.WriteHeader(checkStatusCode)
				_, _ = w.Write([]byte(`{"error":"bad gateway"}`))
				return
			}
			ref := strings.TrimPrefix(r.URL.Path, "/v1/payments/")
			_, _ = fmt.Fprintf(w, `{"id":%q,"order_id":"ORD","amount":%.0f,"status":%q,"payment_method":"qris","paid_at":"2026-12-05T10:00:00Z"}`, ref, checkAmount, checkRemoteState)
			return
		}
		w.WriteHeader(http.StatusNotFound)
	}))
	defer mockAulaa.Close()

	mustCreate(t, db, &models.Setting{Key: "aulaa_base_url", Value: mockAulaa.URL + "/v1"})
	mustCreate(t, db, &models.Setting{Key: "aulaa_api_key", Value: "au_w3_live_key"})

	h := NewPaymentHandler(db)
	makeApp := func(u *models.User, sid uint) *fiber.App {
		app := fiber.New()
		app.Use(func(c *fiber.Ctx) error {
			if u != nil {
				c.Locals("user", u)
			}
			if sid > 0 {
				c.Locals("store_id", sid)
			}
			return c.Next()
		})
		app.Post("/sub/:id/sync", h.SyncOrderStatus)
		app.Post("/ad/:order_id/sync", h.SyncAdOrderStatus)
		return app
	}

	// 1. Not-found numeric & string lookups on SyncOrderStatus
	ownerApp := makeApp(&owner, store.ID)
	if r, _ := doHardeningReq(t, ownerApp, http.MethodPost, "/sub/999999/sync", "", nil); r.StatusCode != http.StatusNotFound {
		t.Fatalf("missing numeric sub order status=%d, want 404", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, ownerApp, http.MethodPost, "/sub/INV-NOPE/sync", "", nil); r.StatusCode != http.StatusNotFound {
		t.Fatalf("missing string sub order status=%d, want 404", r.StatusCode)
	}

	// 2. Already terminal subscription orders (expired, failed, cancelled, rejected)
	for _, st := range []string{"expired", "failed", "cancelled", "rejected"} {
		ord := models.SubscriptionOrder{
			StoreID: store.ID, UserID: owner.ID, OrderNumber: "INV-W3-TERM-" + st,
			PlanCode: "pro_starter", PaymentMode: "gateway_aulaa", PaymentStatus: st,
			FinalAmount: security.MoneyFromRupiah(50000),
		}
		mustCreate(t, db, &ord)
		r, b := doHardeningReq(t, ownerApp, http.MethodPost, "/sub/"+ord.OrderNumber+"/sync", "", nil)
		if r.StatusCode != http.StatusOK || !strings.Contains(b, "already_"+st) {
			t.Fatalf("terminal %s sync status=%d body=%s", st, r.StatusCode, b)
		}
	}

	// 3. Lazy session creation failure -> 409, then success -> 200 session_created with expires_at
	lazyOrd := models.SubscriptionOrder{
		StoreID: store.ID, UserID: owner.ID, OrderNumber: "INV-W3-LAZY",
		PlanCode: "pro_starter", DurationMonths: 1, PaymentMode: "gateway_aulaa",
		PaymentStatus: "pending", FinalAmount: security.MoneyFromRupiah(50000),
	}
	mustCreate(t, db, &lazyOrd)

	createStatusCode = http.StatusBadGateway
	if r, b := doHardeningReq(t, ownerApp, http.MethodPost, "/sub/INV-W3-LAZY/sync", "", nil); r.StatusCode != http.StatusConflict || !strings.Contains(b, "GATEWAY_SESSION_UNINITIALIZED") {
		t.Fatalf("lazy fail status=%d body=%s, want 409", r.StatusCode, b)
	}

	createStatusCode = http.StatusOK
	r, b := doHardeningReq(t, ownerApp, http.MethodPost, "/sub/INV-W3-LAZY/sync", "", nil)
	if r.StatusCode != http.StatusOK || !strings.Contains(b, "session_created") {
		t.Fatalf("lazy success status=%d body=%s, want 200 session_created", r.StatusCode, b)
	}
	db.First(&lazyOrd, lazyOrd.ID)
	if lazyOrd.GatewayReference != "pay_lazy_001" || lazyOrd.ExpiresAt == nil {
		t.Fatalf("lazy session not persisted: ref=%q exp=%v", lazyOrd.GatewayReference, lazyOrd.ExpiresAt)
	}

	// 4. SyncOrderStatus remote statuses: pending, expired, failed, cancelled, unreachable (502), and finance staff paid via DI RBAC (database.DB == nil)
	checkRemoteState = "pending"
	if r, b := doHardeningReq(t, ownerApp, http.MethodPost, "/sub/INV-W3-LAZY/sync", "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, "checked_pending") {
		t.Fatalf("remote pending status=%d body=%s", r.StatusCode, b)
	}

	for _, failState := range []string{"expired", "failed", "cancelled"} {
		ord := models.SubscriptionOrder{
			StoreID: store.ID, UserID: owner.ID, OrderNumber: "INV-W3-REM-" + failState,
			PlanCode: "pro_starter", DurationMonths: 1, PaymentMode: "gateway_aulaa",
			GatewayProvider: "aulaa", GatewayReference: "pay_rem_" + failState,
			PaymentStatus: "pending", FinalAmount: security.MoneyFromRupiah(50000),
		}
		mustCreate(t, db, &ord)
		checkRemoteState = failState
		r, b := doHardeningReq(t, ownerApp, http.MethodPost, "/sub/"+ord.OrderNumber+"/sync", "", nil)
		if r.StatusCode != http.StatusOK || !strings.Contains(b, "checked_"+failState) {
			t.Fatalf("remote %s status=%d body=%s", failState, r.StatusCode, b)
		}
		db.First(&ord, ord.ID)
		if ord.PaymentStatus != failState {
			t.Fatalf("order %s PaymentStatus=%q, want %q", ord.OrderNumber, ord.PaymentStatus, failState)
		}
	}

	// DI RBAC regression: financeStaff has finance:orders:read in h.db while global database.DB == nil!
	finOrd := models.SubscriptionOrder{
		StoreID: store.ID, UserID: owner.ID, OrderNumber: "INV-W3-FIN-DI",
		PlanCode: "pro_starter", DurationMonths: 1, PaymentMode: "gateway_aulaa",
		GatewayProvider: "aulaa", GatewayReference: "pay_fin_di",
		PaymentStatus: "pending", FinalAmount: security.MoneyFromRupiah(50000),
	}
	mustCreate(t, db, &finOrd)
	checkRemoteState = "paid"
	checkAmount = 50000

	// Support staff (no finance perm) -> 403
	supApp := makeApp(&supportStaff, 0)
	if r, b := doHardeningReq(t, supApp, http.MethodPost, "/sub/INV-W3-FIN-DI/sync", "", nil); r.StatusCode != http.StatusForbidden {
		t.Fatalf("support staff sub sync status=%d body=%s, want 403", r.StatusCode, b)
	}
	// Finance staff (finance:orders:read in h.db) -> 200 paid + activity log recorded!
	finApp := makeApp(&financeStaff, 0)
	if r, b := doHardeningReq(t, finApp, http.MethodPost, "/sub/INV-W3-FIN-DI/sync", "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, `"sync_action":"paid"`) {
		t.Fatalf("finance staff DI RBAC sub sync status=%d body=%s, want 200 paid", r.StatusCode, b)
	}
	var actCount int64
	db.Model(&models.ActivityLog{}).Where("action = ? AND entity_title = ?", "billing.subscription_sync_paid", "INV-W3-FIN-DI").Count(&actCount)
	if actCount == 0 {
		t.Fatalf("expected billing.subscription_sync_paid activity log for finance staff")
	}

	// Unconfigured API key -> 503 GATEWAY_NOT_CONFIGURED
	db.Model(&models.Setting{}).Where("key = ?", "aulaa_api_key").Update("value", "")
	if r, b := doHardeningReq(t, ownerApp, http.MethodPost, "/sub/INV-W3-LAZY/sync", "", nil); r.StatusCode != http.StatusServiceUnavailable || !strings.Contains(b, "GATEWAY_NOT_CONFIGURED") {
		t.Fatalf("unconfigured sub sync status=%d body=%s, want 503", r.StatusCode, b)
	}
	db.Model(&models.Setting{}).Where("key = ?", "aulaa_api_key").Update("value", "au_w3_live_key")

	// 5. SyncAdOrderStatus: nil DB, lookups, IDOR, DI RBAC (monetization:google:manage), manual/uninit/unconfigured/502/underpaid/paid/failed/pending
	nilAdApp := fiber.New()
	nilAdApp.Post("/ad/:order_id/sync", NewPaymentHandler(nil).SyncAdOrderStatus)
	if r, _ := doHardeningReq(t, nilAdApp, http.MethodPost, "/ad/1/sync", "", nil); r.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("nil DB ad sync status=%d, want 503", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, ownerApp, http.MethodPost, "/ad/99999/sync", "", nil); r.StatusCode != http.StatusNotFound {
		t.Fatalf("missing numeric ad order status=%d, want 404", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, ownerApp, http.MethodPost, "/ad/INV-AD-NOPE/sync", "", nil); r.StatusCode != http.StatusNotFound {
		t.Fatalf("missing string ad order status=%d, want 404", r.StatusCode)
	}

	slot := models.AdSlot{SlotCode: "w3_sync_ad", Name: "Ad Sync Slot", TargetEntity: "store", DefaultRatePerDay: security.MoneyFromRupiah(25000)}
	mustCreate(t, db, &slot)
	mkAd := func(num, mode, ref, status string, days int) (models.AdCampaign, models.AdOrder) {
		c := models.AdCampaign{CampaignCode: "CMP-" + num, StoreID: store.ID, AdSlotID: slot.ID, TargetID: uint64(store.ID), CampaignName: "Camp " + num, Status: "pending_payment"}
		mustCreate(t, db, &c)
		o := models.AdOrder{
			OrderNumber: num, CampaignID: c.ID, StoreID: store.ID, UserID: owner.ID,
			DurationDays: days, FinalAmount: security.MoneyFromRupiah(50000),
			PaymentMode: mode, PaymentStatus: status, GatewayProvider: "", GatewayReference: ref,
		}
		if mode == "gateway_aulaa" {
			o.GatewayProvider = "aulaa"
		}
		mustCreate(t, db, &o)
		return c, o
	}

	_, adPaid := mkAd("INV-W3-AD-PAID", "gateway_aulaa", "pay_ad_paid", "paid", 2)
	_, adTerm := mkAd("INV-W3-AD-TERM", "gateway_aulaa", "pay_ad_term", "expired", 2)
	_, adManual := mkAd("INV-W3-AD-MAN", "manual_transfer", "", "pending", 2)
	_, adNoRef := mkAd("INV-W3-AD-NOREF", "gateway_aulaa", "", "pending", 2)
	campStaff, adStaff := mkAd("INV-W3-AD-STAFF", "gateway_aulaa", "pay_ad_staff", "pending", 0)
	campFail, adFail := mkAd("INV-W3-AD-EXP", "gateway_aulaa", "pay_ad_exp", "pending", 2)

	// Cross-tenant merchant -> 404; unauthorized support staff -> 403
	otherApp := makeApp(&otherOwner, otherStore.ID)
	if r, _ := doHardeningReq(t, otherApp, http.MethodPost, fmt.Sprintf("/ad/%d/sync", adPaid.ID), "", nil); r.StatusCode != http.StatusNotFound {
		t.Fatalf("cross-tenant ad sync status=%d, want 404", r.StatusCode)
	}
	if r, _ := doHardeningReq(t, supApp, http.MethodPost, "/ad/"+adStaff.OrderNumber+"/sync", "", nil); r.StatusCode != http.StatusForbidden {
		t.Fatalf("support staff ad sync status=%d, want 403", r.StatusCode)
	}

	// Already paid, already terminal, manual, uninitialized ref
	if r, b := doHardeningReq(t, ownerApp, http.MethodPost, fmt.Sprintf("/ad/%d/sync", adPaid.ID), "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, "already_paid") {
		t.Fatalf("ad already_paid status=%d body=%s", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, ownerApp, http.MethodPost, "/ad/"+adTerm.OrderNumber+"/sync", "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, "already_expired") {
		t.Fatalf("ad already_expired status=%d body=%s", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, ownerApp, http.MethodPost, "/ad/"+adManual.OrderNumber+"/sync", "", nil); r.StatusCode != http.StatusBadRequest || !strings.Contains(b, "MANUAL_ORDER_NO_GATEWAY_SYNC") {
		t.Fatalf("ad manual status=%d body=%s", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, ownerApp, http.MethodPost, "/ad/"+adNoRef.OrderNumber+"/sync", "", nil); r.StatusCode != http.StatusConflict || !strings.Contains(b, "GATEWAY_SESSION_UNINITIALIZED") {
		t.Fatalf("ad no ref status=%d body=%s", r.StatusCode, b)
	}

	// Unconfigured Aulaa -> 503
	db.Model(&models.Setting{}).Where("key = ?", "aulaa_api_key").Update("value", "")
	if r, b := doHardeningReq(t, ownerApp, http.MethodPost, "/ad/"+adStaff.OrderNumber+"/sync", "", nil); r.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("ad unconfigured status=%d body=%s, want 503", r.StatusCode, b)
	}
	db.Model(&models.Setting{}).Where("key = ?", "aulaa_api_key").Update("value", "au_w3_live_key")

	// Upstream 502 -> 502; Underpayment -> 400
	checkStatusCode = http.StatusBadGateway
	if r, _ := doHardeningReq(t, ownerApp, http.MethodPost, "/ad/"+adStaff.OrderNumber+"/sync", "", nil); r.StatusCode != http.StatusBadGateway {
		t.Fatalf("ad upstream 502 status=%d, want 502", r.StatusCode)
	}
	checkStatusCode = http.StatusOK
	checkRemoteState = "paid"
	checkAmount = 10000
	if r, _ := doHardeningReq(t, ownerApp, http.MethodPost, "/ad/"+adStaff.OrderNumber+"/sync", "", nil); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("ad underpaid status=%d, want 400", r.StatusCode)
	}

	// DI RBAC regression: monetization staff (monetization:google:manage in h.db while database.DB == nil) syncs ad order -> 200 paid + activity log!
	checkAmount = 50000
	monApp := makeApp(&monetStaff, 0)
	if r, b := doHardeningReq(t, monApp, http.MethodPost, "/ad/"+adStaff.OrderNumber+"/sync", "", nil); r.StatusCode != http.StatusOK {
		t.Fatalf("monetization staff DI RBAC ad sync status=%d body=%s, want 200", r.StatusCode, b)
	}
	db.First(&campStaff, campStaff.ID)
	if campStaff.Status != "active" {
		t.Fatalf("campStaff status=%q, want active", campStaff.Status)
	}
	var adActCount int64
	db.Model(&models.ActivityLog{}).Where("action = ? AND entity_title = ?", "ad.order_sync_paid", adStaff.OrderNumber).Count(&adActCount)
	if adActCount == 0 {
		t.Fatalf("expected ad.order_sync_paid activity log")
	}

	// Non-paid remote status: pending then expired (cancels campaign)
	checkRemoteState = "pending"
	if r, b := doHardeningReq(t, ownerApp, http.MethodPost, "/ad/"+adFail.OrderNumber+"/sync", "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, "checked_pending") {
		t.Fatalf("ad remote pending status=%d body=%s", r.StatusCode, b)
	}
	checkRemoteState = "expired"
	if r, b := doHardeningReq(t, ownerApp, http.MethodPost, "/ad/"+adFail.OrderNumber+"/sync", "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, "checked_expired") {
		t.Fatalf("ad remote expired status=%d body=%s", r.StatusCode, b)
	}
	db.First(&campFail, campFail.ID)
	if campFail.Status != "cancelled" {
		t.Fatalf("campFail status=%q, want cancelled", campFail.Status)
	}
}

func TestW3PaymentHandler_PublicMethodsAndTestConnection_N42SSRF(t *testing.T) {
	db := w3SetupPaymentDB(t)
	services.InvalidateAulaaMethodsCache()

	staff := models.User{Email: "w3-admin-conn@test.com", Name: "Admin Conn", PlatformRole: "superadmin"}
	mustCreate(t, db, &staff)

	h := NewPaymentHandler(db)
	app := fiber.New()
	app.Get("/methods", h.GetPublicAulaaMethods)
	app.Post("/test-conn", func(c *fiber.Ctx) error {
		c.Locals("user", &staff)
		return h.TestAulaaConnection(c)
	})

	// 1. GetPublicAulaaMethods when unconfigured -> gateway_status: unconfigured
	r, b := doHardeningReq(t, app, http.MethodGet, "/methods", "", nil)
	if r.StatusCode != http.StatusOK || !strings.Contains(b, `"gateway_status":"unconfigured"`) {
		t.Fatalf("unconfigured methods status=%d body=%s", r.StatusCode, b)
	}

	// 2. TestAulaaConnection SSRF guard without AULAA_ALLOW_LOCAL_HTTP -> 400
	t.Setenv("AULAA_ALLOW_LOCAL_HTTP", "false")
	for _, badURL := range []string{
		"http://127.0.0.1:8080/v1",
		"https://169.254.169.254/latest/meta-data",
		"https://user:pass@api.aulaa.co/v1",
	} {
		payload, _ := json.Marshal(map[string]string{"base_url": badURL, "api_key": "au_test_123"})
		resp, body := doHardeningReq(t, app, http.MethodPost, "/test-conn", string(payload), map[string]string{"Content-Type": "application/json"})
		if resp.StatusCode != http.StatusBadRequest {
			t.Fatalf("SSRF url %q status=%d body=%s, want 400", badURL, resp.StatusCode, body)
		}
	}

	// 3. N-42 stored API key exfiltration guard: changing base_url with masked/empty key -> 400
	mustCreate(t, db, &models.Setting{Key: "aulaa_base_url", Value: "https://api.aulaa.co/v1"})
	mustCreate(t, db, &models.Setting{Key: "aulaa_api_key", Value: "au_real_stored_secret"})
	for _, keyInput := range []string{"", "au_r****cret"} {
		payload, _ := json.Marshal(map[string]string{"base_url": "https://attacker.example.com/v1", "api_key": keyInput})
		resp, body := doHardeningReq(t, app, http.MethodPost, "/test-conn", string(payload), map[string]string{"Content-Type": "application/json"})
		if resp.StatusCode != http.StatusBadRequest {
			t.Fatalf("N-42 exfil guard key=%q status=%d body=%s, want 400", keyInput, resp.StatusCode, body)
		}
	}

	// 4. Local mock Aulaa server: unreachable (502) and live success (200 + activity log)
	t.Setenv("AULAA_ALLOW_LOCAL_HTTP", "true")
	methodsHTTPCode := http.StatusBadGateway
	mockGW := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if methodsHTTPCode != http.StatusOK {
			w.WriteHeader(methodsHTTPCode)
			_, _ = w.Write([]byte(`{"error":"down"}`))
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"methods":[{"code":"qris","name":"QRIS","type":"qr_code"},{"code":"dana","name":"DANA","type":"ewallet"}]}`))
	}))
	defer mockGW.Close()

	db.Model(&models.Setting{}).Where("key = ?", "aulaa_base_url").Update("value", mockGW.URL+"/v1")
	services.InvalidateAulaaMethodsCache()

	// GetPublicAulaaMethods unreachable
	r, b = doHardeningReq(t, app, http.MethodGet, "/methods", "", nil)
	if r.StatusCode != http.StatusOK || !strings.Contains(b, `"gateway_status":"unreachable"`) {
		t.Fatalf("unreachable methods status=%d body=%s", r.StatusCode, b)
	}

	// TestAulaaConnection 502 when upstream fails
	payload, _ := json.Marshal(map[string]string{"base_url": mockGW.URL + "/v1", "api_key": "au_explicit_key"})
	if r, b := doHardeningReq(t, app, http.MethodPost, "/test-conn", string(payload), map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusBadGateway {
		t.Fatalf("test-conn 502 status=%d body=%s, want 502", r.StatusCode, b)
	}

	// TestAulaaConnection 200 when upstream succeeds + records activity log
	methodsHTTPCode = http.StatusOK
	if r, b := doHardeningReq(t, app, http.MethodPost, "/test-conn", string(payload), map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusOK || !strings.Contains(b, `"qris"`) {
		t.Fatalf("test-conn 200 status=%d body=%s, want 200", r.StatusCode, b)
	}
	var connAct int64
	db.Model(&models.ActivityLog{}).Where("action = ?", "system.aulaa_test_connection").Count(&connAct)
	if connAct == 0 {
		t.Fatalf("expected system.aulaa_test_connection activity log")
	}

	// GetPublicAulaaMethods live with category resolution from empty Category
	services.InvalidateAulaaMethodsCache()
	if r, b := doHardeningReq(t, app, http.MethodGet, "/methods", "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, `"gateway_status":"ready"`) || !strings.Contains(b, `"dana"`) {
		t.Fatalf("live methods status=%d body=%s", r.StatusCode, b)
	}
}
