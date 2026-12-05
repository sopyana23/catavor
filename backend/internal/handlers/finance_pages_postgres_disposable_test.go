package handlers

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/datatypes"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestFinancePages_DisposablePostgres_OrdersCouponsAndRBACRedaction(t *testing.T) {
	pgDB := openDisposablePostgres(t)

	// 1. Nil DB guards on AdminListOrders and AdminListCoupons -> 503.
	nilH := NewSubscriptionHandler(nil)
	nilApp := fiber.New()
	nilApp.Get("/orders", nilH.AdminListOrders)
	nilApp.Get("/coupons", nilH.AdminListCoupons)
	if resp, _ := doHardeningReq(t, nilApp, http.MethodGet, "/orders", "", nil); resp.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("AdminListOrders(nil db) = %d, want 503", resp.StatusCode)
	}
	if resp, _ := doHardeningReq(t, nilApp, http.MethodGet, "/coupons", "", nil); resp.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("AdminListCoupons(nil db) = %d, want 503", resp.StatusCode)
	}

	h := NewSubscriptionHandler(pgDB)
	makeApp := func(u *models.User) *fiber.App {
		app := fiber.New()
		app.Use(func(c *fiber.Ctx) error {
			if u != nil {
				c.Locals("user", u)
			}
			return c.Next()
		})
		app.Get("/orders", h.AdminListOrders)
		app.Get("/coupons", h.AdminListCoupons)
		return app
	}

	// 2. Empty tables -> 200 with Total == 0 and empty slice data.
	emptyApp := makeApp(nil)
	resp, body := doHardeningReq(t, emptyApp, http.MethodGet, "/orders", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"total":0`) {
		t.Fatalf("empty AdminListOrders = (%d, %s)", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, emptyApp, http.MethodGet, "/coupons", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"total":0`) {
		t.Fatalf("empty AdminListCoupons = (%d, %s)", resp.StatusCode, body)
	}

	// 3. Seed users, store, 4 orders covering every status & channel bucket, plus active & inactive coupons.
	merchant := models.User{Name: "Merchant Finance", Email: "fin-merchant@catavor.test", PlatformRole: "merchant"}
	superAdmin := models.User{Name: "Super Finance", Email: "fin-super@catavor.test", PlatformRole: "superadmin"}
	supportStaff := models.User{Name: "Support Viewer", Email: "fin-support@catavor.test", PlatformRole: "support"}
	for _, u := range []*models.User{&merchant, &superAdmin, &supportStaff} {
		if err := pgDB.Create(u).Error; err != nil {
			t.Fatalf("seed user %s: %v", u.Email, err)
		}
	}
	store := models.Store{UserID: merchant.ID, Slug: "fin-pg-store", StoreTitle: "Toko Finance PG", WhatsappNumber: "08120000111"}
	if err := pgDB.Create(&store).Error; err != nil {
		t.Fatalf("seed store: %v", err)
	}

	now := time.Now().UTC()
	orders := []models.SubscriptionOrder{
		{
			StoreID:          store.ID,
			UserID:           merchant.ID,
			OrderNumber:      "INV-PG-AULAA-01",
			Type:             "initial",
			PlanCode:         "pro_starter",
			OriginalAmount:   security.MoneyFromRupiah(150000),
			FinalAmount:      security.MoneyFromRupiah(150000),
			PaymentMethod:    "va",
			PaymentMode:      "gateway_aulaa",
			GatewayProvider:  "aulaa",
			GatewayReference: "REF-AULAA-01",
			PaymentStatus:    "paid",
			ApprovedByUserID: &superAdmin.ID,
			PaidAt:           &now,
			CreatedAt:        now.Add(-4 * time.Hour),
		},
		{
			StoreID:        store.ID,
			UserID:         merchant.ID,
			OrderNumber:    "INV-PG-QRIS-02",
			Type:           "renewal",
			PlanCode:       "pro_starter",
			OriginalAmount: security.MoneyFromRupiah(99000),
			FinalAmount:    security.MoneyFromRupiah(99000),
			PaymentMethod:  "qris",
			PaymentMode:    "manual_qris",
			PaymentStatus:  "pending_verification",
			CreatedAt:      now.Add(-3 * time.Hour),
		},
		{
			StoreID:        store.ID,
			UserID:         merchant.ID,
			OrderNumber:    "INV-PG-BANK-03",
			Type:           "upgrade",
			PlanCode:       "pro_business",
			OriginalAmount: security.MoneyFromRupiah(250000),
			FinalAmount:    security.MoneyFromRupiah(250000),
			PaymentMethod:  "bank",
			PaymentMode:    "manual_bank",
			PaymentStatus:  "rejected",
			CreatedAt:      now.Add(-2 * time.Hour),
		},
		{
			StoreID:        store.ID,
			UserID:         merchant.ID,
			OrderNumber:    "INV-PG-COUPON-04",
			Type:           "initial",
			PlanCode:       "pro_starter",
			OriginalAmount: security.MoneyFromRupiah(99000),
			DiscountAmount: security.MoneyFromRupiah(99000),
			FinalAmount:    security.ZeroMoney(),
			CouponCode:     "FREE100PG",
			PaymentMethod:  "coupon_free",
			PaymentMode:    "coupon_free",
			PaymentStatus:  "active",
			CreatedAt:      now.Add(-1 * time.Hour),
		},
	}
	for i := range orders {
		if err := pgDB.Create(&orders[i]).Error; err != nil {
			t.Fatalf("seed order %s: %v", orders[i].OrderNumber, err)
		}
	}

	coupons := []models.Coupon{
		{
			Code:            "HEMAT50PG",
			Label:           "Promo Diskon 50rb",
			Type:            "discount",
			Discount:        security.MoneyFromRupiah(50000),
			ApplicablePlans: datatypes.JSON(`["pro_starter"]`),
			IsActive:        true,
		},
		{
			Code:     "GRATISPG",
			Label:    "Kupon Gratis Nonaktif",
			Type:     "free",
			Discount: security.ZeroMoney(),
			IsActive: false,
		},
	}
	for i := range coupons {
		if err := pgDB.Create(&coupons[i]).Error; err != nil {
			t.Fatalf("seed coupon %s: %v", coupons[i].Code, err)
		}
		if !coupons[i].IsActive {
			if err := pgDB.Model(&coupons[i]).Update("is_active", false).Error; err != nil {
				t.Fatalf("set coupon inactive: %v", err)
			}
		}
	}

	// 4. Superadmin full orders page -> exact total, non-redacted revenue, preloaded relations.
	saApp := makeApp(&superAdmin)
	resp, body = doHardeningReq(t, saApp, http.MethodGet, "/orders?page=1&limit=10", "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("superadmin GET /orders = (%d, %s)", resp.StatusCode, body)
	}
	var saRes map[string]interface{}
	if err := json.Unmarshal([]byte(body), &saRes); err != nil {
		t.Fatalf("unmarshal superadmin orders: %v", err)
	}
	if int(saRes["total"].(float64)) != 4 {
		t.Fatalf("superadmin orders total = %v, want 4", saRes["total"])
	}
	saSummary := saRes["summary"].(map[string]interface{})
	if saSummary["revenue"] == nil || saSummary["revenue_redacted"] != nil {
		t.Fatalf("superadmin revenue should be visible, got summary=%+v", saSummary)
	}

	// 5. Summary-only mode returns empty data array while keeping totals and facets.
	resp, body = doHardeningReq(t, saApp, http.MethodGet, "/orders?summary=1", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"data":[]`) || !strings.Contains(body, `"total":4`) {
		t.Fatalf("summary=1 GET /orders = (%d, %s)", resp.StatusCode, body)
	}

	// 6. Status + channel + ILIKE keyword filter returns only INV-PG-QRIS-02.
	resp, body = doHardeningReq(t, saApp, http.MethodGet, "/orders?status=pending&channel=manual_qris&q=INV-PG-QRIS", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, "INV-PG-QRIS-02") || strings.Contains(body, "INV-PG-AULAA-01") {
		t.Fatalf("filtered GET /orders = (%d, %s)", resp.StatusCode, body)
	}

	// 7. RBAC revenue redaction: support staff without finance:revenue:read / finance:orders:manage gets redacted revenue.
	supportApp := makeApp(&supportStaff)
	resp, body = doHardeningReq(t, supportApp, http.MethodGet, "/orders?page=1&limit=10", "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("support GET /orders = (%d, %s)", resp.StatusCode, body)
	}
	var supRes map[string]interface{}
	if err := json.Unmarshal([]byte(body), &supRes); err != nil {
		t.Fatalf("unmarshal support orders: %v", err)
	}
	supSummary := supRes["summary"].(map[string]interface{})
	if supSummary["revenue"] != nil || supSummary["revenue_redacted"] != true {
		t.Fatalf("expected support revenue redacted, got summary=%+v", supSummary)
	}

	// 8. Coupons page: full list, filtered by status=active + type=discount + q=HEMAT, and invalid query 400.
	resp, body = doHardeningReq(t, saApp, http.MethodGet, "/coupons?page=1&limit=10", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, "HEMAT50PG") || !strings.Contains(body, "GRATISPG") {
		t.Fatalf("GET /coupons all = (%d, %s)", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, saApp, http.MethodGet, "/coupons?status=active&type=discount&q=HEMAT", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, "HEMAT50PG") || strings.Contains(body, "GRATISPG") {
		t.Fatalf("GET /coupons filtered = (%d, %s)", resp.StatusCode, body)
	}
	if resp, _ = doHardeningReq(t, saApp, http.MethodGet, "/orders?page=0", "", nil); resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("GET /orders?page=0 = %d, want 400", resp.StatusCode)
	}
	if resp, _ = doHardeningReq(t, saApp, http.MethodGet, "/coupons?limit=0", "", nil); resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("GET /coupons?limit=0 = %d, want 400", resp.StatusCode)
	}

	// 9. Closed DB handle triggers 500 cleanly on both financeOrdersPage and financeCouponsPage.
	closedDB, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		t.Fatal(err)
	}
	sqlDB, _ := closedDB.DB()
	_ = sqlDB.Close()
	errH := NewSubscriptionHandler(closedDB)
	errApp := fiber.New()
	errApp.Get("/orders", errH.AdminListOrders)
	errApp.Get("/coupons", errH.AdminListCoupons)
	if resp, _ = doHardeningReq(t, errApp, http.MethodGet, "/orders", "", nil); resp.StatusCode != http.StatusInternalServerError {
		t.Fatalf("closed DB /orders = %d, want 500", resp.StatusCode)
	}
	if resp, _ = doHardeningReq(t, errApp, http.MethodGet, "/coupons", "", nil); resp.StatusCode != http.StatusInternalServerError {
		t.Fatalf("closed DB /coupons = %d, want 500", resp.StatusCode)
	}
}
