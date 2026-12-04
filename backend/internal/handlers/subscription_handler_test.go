package handlers

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/gofiber/fiber/v2"
)

func TestSubscriptionHandler_PlansQuotaDowngradeOrdersCouponsAndProof(t *testing.T) {
	t.Run("nil_db_guards_503", func(t *testing.T) {
		h := NewSubscriptionHandler(nil)
		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		app.Get("/plans", h.GetPlans)
		app.Get("/quota", h.GetStoreQuota)
		app.Post("/upgrade", h.UpgradePlan)
		app.Post("/downgrade", h.ScheduleDowngrade)
		app.Post("/downgrade/cancel", h.CancelDowngrade)
		app.Post("/orders", h.CreateOrder)
		app.Get("/orders", h.GetOrders)
		app.Post("/orders/:id/cancel", h.CancelOrder)
		app.Get("/orders/:id/proof", h.GetOrderProof)
		app.Get("/admin/orders", h.AdminListOrders)
		app.Get("/admin/coupons", h.AdminListCoupons)
		app.Post("/coupons/verify", h.VerifyCoupon)

		for _, tc := range []struct{ m, p string }{
			{"GET", "/plans"},
			{"GET", "/quota"},
			{"POST", "/upgrade"},
			{"POST", "/downgrade"},
			{"POST", "/downgrade/cancel"},
			{"POST", "/orders"},
			{"GET", "/orders"},
			{"POST", "/orders/1/cancel"},
			{"GET", "/orders/1/proof"},
			{"GET", "/admin/orders"},
			{"GET", "/admin/coupons"},
			{"POST", "/coupons/verify"},
		} {
			res, err := app.Test(httptest.NewRequest(tc.m, tc.p, nil), 10000)
			if err != nil {
				t.Fatalf("%s %s: %v", tc.m, tc.p, err)
			}
			_ = res.Body.Close()
			if res.StatusCode != http.StatusServiceUnavailable {
				t.Errorf("%s %s nil db = %d, want 503", tc.m, tc.p, res.StatusCode)
			}
		}
	})

	t.Run("get_plans_quota_upgrade_and_downgrade_lifecycle", func(t *testing.T) {
		db := newTestDB(t)
		_ = db.AutoMigrate(&models.ActivityLog{}, &models.Notification{})
		h := NewSubscriptionHandler(db)

		var curUser *models.User
		var curStore *models.Store
		var setStoreID bool

		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		app.Use(func(c *fiber.Ctx) error {
			if curUser != nil {
				c.Locals("user", curUser)
				c.Locals("user_id", curUser.ID)
				c.Locals("platform_role", curUser.PlatformRole)
				c.Locals("is_superadmin", curUser.IsSuperadmin())
			}
			if curStore != nil {
				c.Locals("store", curStore)
			}
			if setStoreID && curStore != nil {
				c.Locals("store_id", curStore.ID)
			}
			return c.Next()
		})
		app.Get("/plans", h.GetPlans)
		app.Get("/quota", h.GetStoreQuota)
		app.Post("/upgrade", h.UpgradePlan)
		app.Post("/downgrade", h.ScheduleDowngrade)
		app.Post("/downgrade/cancel", h.CancelDowngrade)

		// 1. GetPlans auto-seeds plans on empty DB + Cache-Control header
		rPlans, err := app.Test(httptest.NewRequest("GET", "/plans", nil), 10000)
		if err != nil || rPlans.StatusCode != 200 {
			t.Fatalf("GetPlans status=%d err=%v", rPlans.StatusCode, err)
		}
		_ = rPlans.Body.Close()
		if cc := rPlans.Header.Get("Cache-Control"); !strings.Contains(cc, "no-store") {
			t.Errorf("GetPlans Cache-Control = %q, want no-store to prevent stale plan pricing", cc)
		}

		owner := models.User{Name: "Sub Merch", Email: "sub-merch@example.invalid", PlatformRole: "merchant"}
		mustCreate(t, db, &owner)
		super := models.User{Name: "Sub Super", Email: "sub-super@example.invalid", PlatformRole: "superadmin"}
		mustCreate(t, db, &super)
		otherStaff := models.User{Name: "Support Staff", Email: "sub-supp@example.invalid", PlatformRole: "support"}
		mustCreate(t, db, &otherStaff)

		store := models.Store{UserID: owner.ID, Slug: "sub-store-w8", StoreTitle: "Sub Store W8", Plan: "free", PlanStatus: "active"}
		mustCreate(t, db, &store)

		// 2. GetStoreQuota guards: non-staff without store_id -> 403; staff without store_id -> platform_staff quota
		curUser = &owner
		curStore = nil
		setStoreID = false
		rQ403, _ := app.Test(httptest.NewRequest("GET", "/quota", nil), 10000)
		_ = rQ403.Body.Close()
		if rQ403.StatusCode != 403 {
			t.Errorf("merchant no store quota = %d, want 403", rQ403.StatusCode)
		}

		curUser = &super
		rQStaff, _ := app.Test(httptest.NewRequest("GET", "/quota", nil), 10000)
		_ = rQStaff.Body.Close()
		if rQStaff.StatusCode != 200 {
			t.Errorf("superadmin no store quota = %d, want 200", rQStaff.StatusCode)
		}

		// Non-owner support staff lacking finance:orders:read inspecting store quota -> 403
		curUser = &otherStaff
		curStore = &store
		setStoreID = true
		rQDeny, _ := app.Test(httptest.NewRequest("GET", "/quota", nil), 10000)
		_ = rQDeny.Body.Close()
		if rQDeny.StatusCode != 403 {
			t.Errorf("unauthorized staff inspecting store quota = %d, want 403", rQDeny.StatusCode)
		}

		// Owner reads own quota -> 200 + Cache-Control: no-store
		curUser = &owner
		rQOwn, _ := app.Test(httptest.NewRequest("GET", "/quota", nil), 10000)
		_ = rQOwn.Body.Close()
		if rQOwn.StatusCode != 200 {
			t.Errorf("owner quota = %d, want 200", rQOwn.StatusCode)
		}
		if cc := rQOwn.Header.Get("Cache-Control"); !strings.Contains(strings.ToLower(cc), "no-store") {
			t.Errorf("owner quota Cache-Control = %q, want no-store", cc)
		}

		// 3. UpgradePlan RBAC guard (merchant forbidden), bad JSON, and superadmin upgrade -> pro_starter
		setStoreID = false
		rUpNoStore, _ := app.Test(httptest.NewRequest("POST", "/upgrade", nil), 10000)
		_ = rUpNoStore.Body.Close()
		if rUpNoStore.StatusCode != 403 {
			t.Errorf("upgrade no store = %d, want 403", rUpNoStore.StatusCode)
		}

		setStoreID = true
		curUser = &owner
		rUpMerch, _ := app.Test(httptest.NewRequest("POST", "/upgrade", strings.NewReader(`{"plan_code":"pro_starter","months":1}`)), 10000)
		_ = rUpMerch.Body.Close()
		if rUpMerch.StatusCode != 403 {
			t.Errorf("merchant UpgradePlan = %d, want 403", rUpMerch.StatusCode)
		}

		curUser = &super
		badUp := httptest.NewRequest("POST", "/upgrade", strings.NewReader("{bad"))
		badUp.Header.Set("Content-Type", "application/json")
		rBadUp, _ := app.Test(badUp, 10000)
		_ = rBadUp.Body.Close()
		if rBadUp.StatusCode != 400 {
			t.Errorf("superadmin bad JSON upgrade = %d, want 400", rBadUp.StatusCode)
		}

		okUp := httptest.NewRequest("POST", "/upgrade", strings.NewReader(`{"plan_code":"pro_starter","months":2}`))
		okUp.Header.Set("Content-Type", "application/json")
		rOkUp, _ := app.Test(okUp, 10000)
		_ = rOkUp.Body.Close()
		if rOkUp.StatusCode != 200 {
			t.Fatalf("superadmin UpgradePlan = %d, want 200", rOkUp.StatusCode)
		}

		// 4. ScheduleDowngrade + CancelDowngrade
		curUser = &owner
		schedReq := httptest.NewRequest("POST", "/downgrade", strings.NewReader(`{"target_plan_code":"free"}`))
		schedReq.Header.Set("Content-Type", "application/json")
		rSched, _ := app.Test(schedReq, 10000)
		_ = rSched.Body.Close()
		if rSched.StatusCode != 200 {
			t.Fatalf("ScheduleDowngrade = %d, want 200", rSched.StatusCode)
		}

		rCancelDg, _ := app.Test(httptest.NewRequest("POST", "/downgrade/cancel", nil), 10000)
		_ = rCancelDg.Body.Close()
		if rCancelDg.StatusCode != 200 {
			t.Fatalf("CancelDowngrade = %d, want 200", rCancelDg.StatusCode)
		}

		// ScheduleDowngrade blocked (409 PENDING_ORDER_EXISTS) when pending order exists
		mustCreate(t, db, &models.SubscriptionOrder{
			StoreID:       store.ID,
			UserID:        owner.ID,
			OrderNumber:   "INV-PEND-DG",
			PlanCode:      "pro_business",
			PaymentStatus: "pending",
			FinalAmount:   security.MoneyFromRupiah(129000),
		})
		schedConflict := httptest.NewRequest("POST", "/downgrade", strings.NewReader(`{"target_plan_code":"free"}`))
		schedConflict.Header.Set("Content-Type", "application/json")
		rConf, _ := app.Test(schedConflict, 10000)
		_ = rConf.Body.Close()
		if rConf.StatusCode != 409 {
			t.Errorf("ScheduleDowngrade with pending order = %d, want 409", rConf.StatusCode)
		}
	})

	t.Run("orders_create_list_cancel_admin_list_and_proof_security", func(t *testing.T) {
		db := newTestDB(t)
		_ = db.AutoMigrate(&models.ActivityLog{}, &models.Notification{})
		seedHardeningPlans(t, db)
		mustCreate(t, db, &models.Setting{Key: "payment_system_mode", Value: "manual_qris"})

		h := NewSubscriptionHandler(db)
		owner := models.User{Name: "Order Merch", Email: "ord-merch@example.invalid", PlatformRole: "merchant"}
		stranger := models.User{Name: "Stranger", Email: "ord-stranger@example.invalid", PlatformRole: "merchant"}
		suppStaff := models.User{Name: "Support NoFin", Email: "ord-supp@example.invalid", PlatformRole: "support"}
		super := models.User{Name: "Admin Fin", Email: "ord-super@example.invalid", PlatformRole: "superadmin"}
		for _, u := range []*models.User{&owner, &stranger, &suppStaff, &super} {
			mustCreate(t, db, u)
		}

		store := models.Store{UserID: owner.ID, Slug: "ord-store-w8", StoreTitle: "Order Store", Plan: "free", PlanStatus: "active"}
		mustCreate(t, db, &store)

		var curUser *models.User
		var curStore *models.Store
		var setStoreID bool
		var setUserID bool

		app := fiber.New(fiber.Config{DisableStartupMessage: true})
		app.Use(func(c *fiber.Ctx) error {
			if curUser != nil {
				c.Locals("user", curUser)
				c.Locals("platform_role", curUser.PlatformRole)
				c.Locals("is_superadmin", curUser.IsSuperadmin())
				if setUserID {
					c.Locals("user_id", curUser.ID)
				}
			}
			if curStore != nil {
				c.Locals("store", curStore)
			}
			if setStoreID && curStore != nil {
				c.Locals("store_id", curStore.ID)
			}
			return c.Next()
		})
		app.Post("/orders", h.CreateOrder)
		app.Get("/orders", h.GetOrders)
		app.Post("/orders/:id/cancel", h.CancelOrder)
		app.Get("/orders/:id/proof", h.GetOrderProof)
		app.Get("/admin/orders", h.AdminListOrders)
		app.Get("/admin/coupons", h.AdminListCoupons)

		// CreateOrder missing auth/store guards
		curUser = &owner
		curStore = &store
		setUserID, setStoreID = false, false
		rNoUID, _ := app.Test(httptest.NewRequest("POST", "/orders", nil), 10000)
		_ = rNoUID.Body.Close()
		if rNoUID.StatusCode != 401 {
			t.Errorf("CreateOrder no user_id = %d, want 401", rNoUID.StatusCode)
		}

		setUserID = true
		rNoSt, _ := app.Test(httptest.NewRequest("POST", "/orders", nil), 10000)
		_ = rNoSt.Body.Close()
		if rNoSt.StatusCode != 403 {
			t.Errorf("CreateOrder no store_id = %d, want 403", rNoSt.StatusCode)
		}

		// Bad JSON -> 400
		setStoreID = true
		badOrd := httptest.NewRequest("POST", "/orders", strings.NewReader("{bad"))
		badOrd.Header.Set("Content-Type", "application/json")
		rBadOrd, _ := app.Test(badOrd, 10000)
		_ = rBadOrd.Body.Close()
		if rBadOrd.StatusCode != 400 {
			t.Errorf("CreateOrder bad json = %d, want 400", rBadOrd.StatusCode)
		}

		// Valid manual QRIS order -> 200 & duplicate pending order -> 409 PENDING_ORDER_EXISTS
		proofPath := fmt.Sprintf("/storage/stores/%d/billing/proof-w8.png", store.ID)
		ordPayload := fmt.Sprintf(`{"plan_code":"pro_starter","billing_cycle":"monthly","payment_method":"qris","payment_mode":"manual_qris","sender_account_name":"Order Merch","sender_phone":"08123456789","payment_proof_url":%q}`, proofPath)
		ordReq := httptest.NewRequest("POST", "/orders", strings.NewReader(ordPayload))
		ordReq.Header.Set("Content-Type", "application/json")
		rOrd, _ := app.Test(ordReq, 10000)
		rawOrd, _ := io.ReadAll(rOrd.Body)
		_ = rOrd.Body.Close()
		if rOrd.StatusCode != 200 {
			t.Fatalf("CreateOrder valid = %d body=%s", rOrd.StatusCode, string(rawOrd))
		}
		var createdResp struct {
			Order models.SubscriptionOrder `json:"order"`
		}
		if err := json.Unmarshal(rawOrd, &createdResp); err != nil {
			t.Fatal(err)
		}

		dupReq := httptest.NewRequest("POST", "/orders", strings.NewReader(ordPayload))
		dupReq.Header.Set("Content-Type", "application/json")
		rDup, _ := app.Test(dupReq, 10000)
		_ = rDup.Body.Close()
		if rDup.StatusCode != 409 {
			t.Errorf("duplicate CreateOrder = %d, want 409", rDup.StatusCode)
		}

		// GetOrders checks: non-staff without store_id 403, super without store_id empty 200, staff no perm 403, owner 200
		setStoreID = false
		rGetMerchNoSt, _ := app.Test(httptest.NewRequest("GET", "/orders", nil), 10000)
		_ = rGetMerchNoSt.Body.Close()
		if rGetMerchNoSt.StatusCode != 403 {
			t.Errorf("GetOrders merchant no store = %d, want 403", rGetMerchNoSt.StatusCode)
		}
		curUser = &super
		rGetSuperNoSt, _ := app.Test(httptest.NewRequest("GET", "/orders", nil), 10000)
		_ = rGetSuperNoSt.Body.Close()
		if rGetSuperNoSt.StatusCode != 200 {
			t.Errorf("GetOrders superadmin no store = %d, want 200", rGetSuperNoSt.StatusCode)
		}
		curUser = &suppStaff
		setStoreID = true
		rGetStaffDeny, _ := app.Test(httptest.NewRequest("GET", "/orders", nil), 10000)
		_ = rGetStaffDeny.Body.Close()
		if rGetStaffDeny.StatusCode != 403 {
			t.Errorf("GetOrders staff no finance perm = %d, want 403", rGetStaffDeny.StatusCode)
		}
		curUser = &owner
		rGetOwner, _ := app.Test(httptest.NewRequest("GET", "/orders", nil), 10000)
		_ = rGetOwner.Body.Close()
		if rGetOwner.StatusCode != 200 {
			t.Errorf("GetOrders owner = %d, want 200", rGetOwner.StatusCode)
		}

		// CancelOrder guards & state transitions
		pendOrd := models.SubscriptionOrder{
			StoreID:       store.ID,
			UserID:        owner.ID,
			OrderNumber:   "INV-PEND-W8",
			PlanCode:      "pro_starter",
			PaymentStatus: "pending",
			FinalAmount:   security.MoneyFromRupiah(30000),
		}
		mustCreate(t, db, &pendOrd)
		for _, tc := range []struct {
			id   string
			want int
		}{
			{"abc", 400},
			{"999999", 404},
			{fmt.Sprintf("%d", pendOrd.ID), 200},
			{fmt.Sprintf("%d", pendOrd.ID), 409},           // now cancelled -> INVALID_ORDER_STATE
			{fmt.Sprintf("%d", createdResp.Order.ID), 409}, // pending_verification -> CANNOT_CANCEL_VERIFYING
		} {
			res, _ := app.Test(httptest.NewRequest("POST", "/orders/"+tc.id+"/cancel", nil), 10000)
			_ = res.Body.Close()
			if res.StatusCode != tc.want {
				t.Errorf("CancelOrder(%s) = %d, want %d", tc.id, res.StatusCode, tc.want)
			}
		}

		// Maintenance mode blocks CreateOrder -> 503 PAYMENT_GATEWAY_MAINTENANCE (on clean store without pending orders)
		store2 := models.Store{UserID: stranger.ID, Slug: "ord-store2-w8", StoreTitle: "Order Store 2", Plan: "free", PlanStatus: "active"}
		mustCreate(t, db, &store2)
		curUser = &stranger
		curStore = &store2
		setStoreID = true
		db.Model(&models.Setting{}).Where("key = ?", "payment_system_mode").Update("value", "maintenance")
		maintReq := httptest.NewRequest("POST", "/orders", strings.NewReader(`{"plan_code":"pro_starter","billing_cycle":"monthly","payment_method":"qris"}`))
		maintReq.Header.Set("Content-Type", "application/json")
		rMaint, _ := app.Test(maintReq, 10000)
		_ = rMaint.Body.Close()
		if rMaint.StatusCode != 503 {
			t.Errorf("CreateOrder maintenance = %d, want 503", rMaint.StatusCode)
		}
		curStore = &store

		// GetOrderProof authorization, data-URI MIME whitelist, external URL & prefix checks
		validPNG := base64.StdEncoding.EncodeToString([]byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n', 0, 0, 0, 1})
		ordPNG := models.SubscriptionOrder{StoreID: store.ID, UserID: owner.ID, OrderNumber: "INV-PNG-W8", PaymentStatus: "paid", PaymentProofURL: "data:image/png;base64," + validPNG}
		ordHTML := models.SubscriptionOrder{StoreID: store.ID, UserID: owner.ID, OrderNumber: "INV-HTML-W8", PaymentStatus: "paid", PaymentProofURL: "data:text/html;base64,PHNjcmlwdD4="}
		ordExt := models.SubscriptionOrder{StoreID: store.ID, UserID: owner.ID, OrderNumber: "INV-EXT-W8", PaymentStatus: "paid", PaymentProofURL: "https://evil.example/a.png"}
		for _, o := range []*models.SubscriptionOrder{&ordPNG, &ordHTML, &ordExt} {
			mustCreate(t, db, o)
		}

		curUser = &stranger
		rCross, _ := app.Test(httptest.NewRequest("GET", "/orders/INV-PNG-W8/proof", nil), 10000)
		_ = rCross.Body.Close()
		if rCross.StatusCode != 404 {
			t.Errorf("cross-tenant GetOrderProof = %d, want 404 (anti-existence-oracle)", rCross.StatusCode)
		}

		curUser = &owner
		rPNG, _ := app.Test(httptest.NewRequest("GET", "/orders/INV-PNG-W8/proof", nil), 10000)
		_ = rPNG.Body.Close()
		if rPNG.StatusCode != 200 || rPNG.Header.Get("X-Content-Type-Options") != "nosniff" {
			t.Errorf("valid data PNG proof status=%d nosniff=%q", rPNG.StatusCode, rPNG.Header.Get("X-Content-Type-Options"))
		}

		rHTML, _ := app.Test(httptest.NewRequest("GET", "/orders/INV-HTML-W8/proof", nil), 10000)
		_ = rHTML.Body.Close()
		if rHTML.StatusCode != 400 {
			t.Errorf("data text/html proof = %d, want 400", rHTML.StatusCode)
		}

		rExt, _ := app.Test(httptest.NewRequest("GET", "/orders/INV-EXT-W8/proof", nil), 10000)
		_ = rExt.Body.Close()
		if rExt.StatusCode != 400 {
			t.Errorf("external proof URL = %d, want 400", rExt.StatusCode)
		}

		rMiss, _ := app.Test(httptest.NewRequest("GET", "/orders/NO-SUCH-ORD/proof", nil), 10000)
		_ = rMiss.Body.Close()
		if rMiss.StatusCode != 404 {
			t.Errorf("missing order proof = %d, want 404", rMiss.StatusCode)
		}
	})

	t.Run("normalizeOrderProofContentType_sniffer", func(t *testing.T) {
		pngBytes := []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n'}
		if ct, attach := normalizeOrderProofContentType("", "x.bin", pngBytes); ct != "image/png" || attach {
			t.Errorf("png sniff = (%q, %v)", ct, attach)
		}
		if ct, attach := normalizeOrderProofContentType("", "x.txt", []byte("<html>not image</html>")); ct != "application/octet-stream" || !attach {
			t.Errorf("html sniff = (%q, %v)", ct, attach)
		}
		if ct, attach := normalizeOrderProofContentType("", "proof.webp", nil); ct != "image/webp" || attach {
			t.Errorf("webp ext = (%q, %v)", ct, attach)
		}
		if ct, attach := normalizeOrderProofContentType("", "proof.svg", nil); ct != "application/octet-stream" || !attach {
			t.Errorf("svg ext = (%q, %v)", ct, attach)
		}
	})
}
