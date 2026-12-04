package handlers

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"
	"catavor-backend/internal/storage"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestP2_RejectSubscriptionOrder_IdempotentNoCouponDoubleDecrement(t *testing.T) {
	db, user, store := setupAulaaCheckoutFlowDB(t)
	now := time.Now().UTC()

	coupon := models.Coupon{
		Code:            "P2SAVE50",
		Label:           "Diskon P2",
		Type:            "discount",
		Discount:        security.MoneyFromRupiah(49500),
		UsageLimit:      10,
		MaxUsesPerStore: 1,
		UsedCount:       2,
		IsActive:        true,
	}
	if err := db.Create(&coupon).Error; err != nil {
		t.Fatalf("create coupon: %v", err)
	}

	order := models.SubscriptionOrder{
		OrderNumber:    "INV-P2-REJECT-001",
		UserID:         user.ID,
		StoreID:        store.ID,
		PlanCode:       "pro_business",
		DurationMonths: 1,
		OriginalAmount: security.MoneyFromRupiah(99000),
		FinalAmount:    security.MoneyFromRupiah(49500),
		CouponCode:     coupon.Code,
		PaymentStatus:  "pending_verification",
		PaymentMode:    "manual_qris",
	}
	if err := db.Create(&order).Error; err != nil {
		t.Fatalf("create order: %v", err)
	}

	sID := store.ID
	uID := user.ID
	oID := order.ID
	redemption := models.CouponRedemption{
		CouponID:  coupon.ID,
		StoreID:   &sID,
		UserID:    &uID,
		OrderID:   &oID,
		Status:    "reserved",
		CreatedAt: now,
	}
	if err := db.Create(&redemption).Error; err != nil {
		t.Fatalf("create redemption: %v", err)
	}

	// First reject releases quota: used_count 2 -> 1
	if _, err := services.RejectSubscriptionOrder(db, order.ID, 1, "Mutasi tidak cocok"); err != nil {
		t.Fatalf("first reject failed: %v", err)
	}
	var afterFirst models.Coupon
	db.First(&afterFirst, coupon.ID)
	if afterFirst.UsedCount != 1 {
		t.Fatalf("after first reject used_count=%d, want 1", afterFirst.UsedCount)
	}

	// Second reject MUST be idempotent and MUST NOT decrement used_count to 0
	if _, err := services.RejectSubscriptionOrder(db, order.ID, 1, "Klik ulang"); err != nil {
		t.Fatalf("second reject should be idempotent, got err: %v", err)
	}
	var afterSecond models.Coupon
	db.First(&afterSecond, coupon.ID)
	if afterSecond.UsedCount != 1 {
		t.Fatalf("second reject double-decremented used_count=%d, want 1", afterSecond.UsedCount)
	}

	// Calling ReleaseCouponRedemptionInTx directly again on an already-released order must also be a no-op
	if err := db.Transaction(func(tx *gorm.DB) error {
		return services.ReleaseCouponRedemptionInTx(tx, order.ID, coupon.Code)
	}); err != nil {
		t.Fatalf("repeat ReleaseCouponRedemptionInTx err: %v", err)
	}
	var afterThird models.Coupon
	db.First(&afterThird, coupon.ID)
	if afterThird.UsedCount != 1 {
		t.Fatalf("repeat ReleaseCouponRedemptionInTx double-decremented used_count=%d, want 1", afterThird.UsedCount)
	}
}

func TestP2_AulaaWebhook_RefusesTerminalOrderResurrection(t *testing.T) {
	db, user, store := setupAulaaCheckoutFlowDB(t)
	const secret = "p2-webhook-test-secret"
	db.Create(&models.Setting{Key: "aulaa_webhook_secret", Value: secret})

	for _, termStatus := range []string{"rejected", "cancelled", "expired", "failed"} {
		orderNum := "INV-P2-TERM-" + termStatus
		order := models.SubscriptionOrder{
			OrderNumber:    orderNum,
			UserID:         user.ID,
			StoreID:        store.ID,
			PlanCode:       "pro_business",
			DurationMonths: 1,
			OriginalAmount: security.MoneyFromRupiah(99000),
			FinalAmount:    security.MoneyFromRupiah(99000),
			PaymentStatus:  termStatus,
			PaymentMode:    "gateway_aulaa",
		}
		if err := db.Create(&order).Error; err != nil {
			t.Fatalf("create %s order: %v", termStatus, err)
		}

		payload := map[string]interface{}{
			"event":          "payment.paid",
			"order_id":       orderNum,
			"status":         "paid",
			"amount":         99000,
			"payment_method": "va_bni",
		}
		raw, _ := json.Marshal(payload)
		mac := hmac.New(sha256.New, []byte(secret))
		mac.Write(raw)
		sig := hex.EncodeToString(mac.Sum(nil))

		app := fiber.New()
		h := NewPaymentHandler(db)
		app.Post("/api/webhooks/aulaa", h.HandleAulaaWebhook)

		req := httptest.NewRequest(http.MethodPost, "/api/webhooks/aulaa", bytes.NewReader(raw))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Webhook-Signature", sig)
		resp, err := app.Test(req, -1)
		if err != nil {
			t.Fatalf("webhook %s test err: %v", termStatus, err)
		}
		_ = resp.Body.Close()
		if resp.StatusCode != fiber.StatusOK {
			t.Fatalf("webhook %s expected 200 ack (terminal ignored), got %d", termStatus, resp.StatusCode)
		}

		var refreshed models.SubscriptionOrder
		db.First(&refreshed, order.ID)
		if refreshed.PaymentStatus != termStatus {
			t.Fatalf("terminal order (%s) was resurrected to %q by webhook", termStatus, refreshed.PaymentStatus)
		}
	}
}

func TestP2_AdUploadPaymentProof_RefusesPaidOrderOverwrite(t *testing.T) {
	t.Setenv("FEATURE_MERCHANT_SPONSORED_ADS_ENABLED", "true")
	db, user, store := setupAulaaCheckoutFlowDB(t)
	tmpDir := t.TempDir()
	cfg := &config.Config{
		AppEnv:             "local",
		StorageDriver:      "local",
		StorageLocalRoot:   tmpDir,
		StoragePrivateRoot: tmpDir,
	}
	stSvc, err := storage.NewStorageService(cfg)
	if err != nil {
		t.Fatalf("storage service: %v", err)
	}

	slot := models.AdSlot{SlotCode: "HERO_P2", Name: "Hero P2", DefaultRatePerDay: security.MoneyFromRupiah(10000), IsActive: true}
	db.Create(&slot)
	now := time.Now().UTC()
	camp := models.AdCampaign{CampaignCode: "CAMP-P2-1", StoreID: store.ID, AdSlotID: slot.ID, CampaignName: "Camp P2", TargetType: "store", TargetID: uint64(store.ID), StartAt: now, EndAt: now.AddDate(0, 0, 7), Status: "active"}
	db.Create(&camp)
	adOrder := models.AdOrder{
		OrderNumber:   "AD-P2-PAID-1",
		CampaignID:    camp.ID,
		StoreID:       store.ID,
		UserID:        user.ID,
		FinalAmount:   security.MoneyFromRupiah(50000),
		PaymentStatus: "paid",
	}
	db.Create(&adOrder)

	// Build minimal valid PNG multipart upload
	img := image.NewRGBA(image.Rect(0, 0, 16, 16))
	var pngBuf bytes.Buffer
	_ = png.Encode(&pngBuf, img)

	var body bytes.Buffer
	mw := multipart.NewWriter(&body)
	part, _ := mw.CreateFormFile("proof", "proof.png")
	_, _ = part.Write(pngBuf.Bytes())
	_ = mw.Close()

	app := fiber.New()
	adH := NewAdHandler(cfg, db, stSvc)
	app.Post("/api/ads/orders/:order_id/proof", func(c *fiber.Ctx) error {
		c.Locals("user", &user)
		c.Locals("store", &store)
		return c.Next()
	}, adH.UploadPaymentProof)

	req := httptest.NewRequest(http.MethodPost, "/api/ads/orders/1/proof", &body)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	resp, err := app.Test(req, -1)
	if err != nil {
		t.Fatalf("app.Test: %v", err)
	}
	_ = resp.Body.Close()
	if resp.StatusCode != fiber.StatusConflict {
		t.Fatalf("expected 409 Conflict when uploading proof to paid ad order, got %d", resp.StatusCode)
	}

	var refreshed models.AdOrder
	db.First(&refreshed, adOrder.ID)
	if refreshed.PaymentStatus != "paid" {
		t.Fatalf("paid ad order was overwritten to %q", refreshed.PaymentStatus)
	}
}

func TestP2_RBACLeastPrivilege_StoreOwnerAndFinancialNotifications(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
		&models.Notification{},
		&models.NotificationRead{},
		&models.NotificationRecipient{},
	); err != nil {
		t.Fatalf("migrate: %v", err)
	}

	origDB := database.DB
	database.DB = db
	t.Cleanup(func() { database.DB = origDB })

	pContent := models.PlatformPermission{Key: "content:broadcast:send", Group: "content", Name: "Broadcast"}
	pFin := models.PlatformPermission{Key: "finance:orders:read", Group: "finance", Name: "Finance Read"}
	db.Create(&pContent)
	db.Create(&pFin)

	rContent := models.PlatformRole{Slug: "content", Name: "Content"}
	rFin := models.PlatformRole{Slug: "finance", Name: "Finance"}
	db.Create(&rContent)
	db.Create(&rFin)
	db.Create(&models.PlatformRolePermission{RoleID: rContent.ID, PermissionID: pContent.ID})
	db.Create(&models.PlatformRolePermission{RoleID: rFin.ID, PermissionID: pFin.ID})
	services.InitRBACService(db)

	merchant := models.User{Name: "Merchant", Email: "m@example.test", Password: "x"}
	db.Create(&merchant)
	merchantStore := models.Store{UserID: merchant.ID, StoreTitle: "Toko M", Slug: "toko-m", Plan: "free"}
	db.Create(&merchantStore)

	contentStaff := models.User{Name: "Staff Content", Email: "content@example.test", Password: "x", PlatformRole: "content"}
	financeStaff := models.User{Name: "Staff Finance", Email: "finance@example.test", Password: "x", PlatformRole: "finance"}
	db.Create(&contentStaff)
	db.Create(&financeStaff)

	// 1. StoreOwnerRequired: content staff MUST get 403 on cross-tenant GET; finance staff gets 200
	app := fiber.New()
	app.Get("/api/test-store-read", func(c *fiber.Ctx) error {
		if c.Get("X-As") == "finance" {
			c.Locals("user", &financeStaff)
		} else {
			c.Locals("user", &contentStaff)
		}
		return c.Next()
	}, middleware.StoreOwnerRequired(), func(c *fiber.Ctx) error {
		return c.SendStatus(fiber.StatusOK)
	})

	reqContent := httptest.NewRequest(http.MethodGet, "/api/test-store-read?slug=toko-m", nil)
	reqContent.Header.Set("X-As", "content")
	respContent, _ := app.Test(reqContent, -1)
	_ = respContent.Body.Close()
	if respContent.StatusCode != fiber.StatusForbidden {
		t.Fatalf("content staff cross-tenant GET expected 403, got %d", respContent.StatusCode)
	}

	reqFin := httptest.NewRequest(http.MethodGet, "/api/test-store-read?slug=toko-m", nil)
	reqFin.Header.Set("X-As", "finance")
	respFin, _ := app.Test(reqFin, -1)
	_ = respFin.Body.Close()
	if respFin.StatusCode != fiber.StatusOK {
		t.Fatalf("finance staff cross-tenant GET expected 200, got %d", respFin.StatusCode)
	}

	// 2. NotificationHandler: KEUANGAN platform notification hidden from content staff, visible to finance staff
	now := time.Now().UTC()
	db.Create(&models.Notification{
		ID:          "notif-p2-fin-1",
		TargetType:  "superadmin",
		Category:    "KEUANGAN",
		Title:       "Settlement Rp 99.000",
		Message:     "Pembayaran baru",
		Status:      "published",
		PublishedAt: &now,
	})
	db.Create(&models.Notification{
		ID:          "notif-p2-sys-1",
		TargetType:  "superadmin",
		Category:    "SISTEM",
		Title:       "Info Sistem",
		Message:     "Pemeliharaan rutin",
		Status:      "published",
		PublishedAt: &now,
	})

	nh := NewNotificationHandler(db, &config.Config{AppEnv: "local"})
	notifApp := fiber.New()
	notifApp.Get("/api/notifications", func(c *fiber.Ctx) error {
		if c.Get("X-As") == "finance" {
			c.Locals("user", &financeStaff)
		} else {
			c.Locals("user", &contentStaff)
		}
		return c.Next()
	}, nh.GetNotifications)

	fetchNotifIDs := func(as string) map[string]bool {
		req := httptest.NewRequest(http.MethodGet, "/api/notifications?scope=platform", nil)
		req.Header.Set("X-As", as)
		resp, err := notifApp.Test(req, -1)
		if err != nil {
			t.Fatalf("notifications %s: %v", as, err)
		}
		defer resp.Body.Close()
		var out struct {
			Data []struct {
				ID string `json:"id"`
			} `json:"data"`
		}
		_ = json.NewDecoder(resp.Body).Decode(&out)
		ids := make(map[string]bool, len(out.Data))
		for _, item := range out.Data {
			ids[item.ID] = true
		}
		return ids
	}

	contentIDs := fetchNotifIDs("content")
	if contentIDs["notif-p2-fin-1"] {
		t.Fatalf("content staff must NOT see KEUANGAN platform notification, got %v", contentIDs)
	}
	if !contentIDs["notif-p2-sys-1"] {
		t.Fatalf("content staff should still see non-financial SISTEM notification, got %v", contentIDs)
	}

	financeIDs := fetchNotifIDs("finance")
	if !financeIDs["notif-p2-fin-1"] {
		t.Fatalf("finance staff must see KEUANGAN platform notification, got %v", financeIDs)
	}
}

func TestP2_StorageUpload_SuspendedMultipartSlugAndResizeWithoutImagingPkg(t *testing.T) {
	db, user, activeStore := setupAulaaCheckoutFlowDB(t)
	suspendedStore := models.Store{
		UserID:         user.ID,
		StoreTitle:     "Toko Beku",
		Slug:           "toko-beku",
		Plan:           "free",
		IsSuspended:    true,
		DormancyStatus: "suspended",
	}
	if err := db.Create(&suspendedStore).Error; err != nil {
		t.Fatalf("create suspended store: %v", err)
	}

	tmpDir := t.TempDir()
	cfg := &config.Config{
		AppEnv:             "local",
		StorageDriver:      "local",
		StorageLocalRoot:   tmpDir,
		StoragePrivateRoot: tmpDir,
	}
	stSvc, err := storage.NewStorageService(cfg)
	if err != nil {
		t.Fatalf("storage service: %v", err)
	}
	sh := NewStorageHandler(cfg, stSvc, db)

	app := fiber.New()
	app.Post("/api/storage/upload", func(c *fiber.Ctx) error {
		c.Locals("user", &user)
		c.Locals("store", &activeStore) // active store in header/middleware context
		return c.Next()
	}, sh.Upload)

	makeUploadReq := func(slugField string, w, h int) *http.Request {
		img := image.NewNRGBA(image.Rect(0, 0, w, h))
		img.SetNRGBA(0, 0, color.NRGBA{R: 16, G: 185, B: 129, A: 200})
		var pngBuf bytes.Buffer
		_ = png.Encode(&pngBuf, img)

		var body bytes.Buffer
		mw := multipart.NewWriter(&body)
		_ = mw.WriteField("category", "products")
		if slugField != "" {
			_ = mw.WriteField("slug", slugField)
		}
		part, _ := mw.CreateFormFile("image", "test.png")
		_, _ = part.Write(pngBuf.Bytes())
		_ = mw.Close()

		req := httptest.NewRequest(http.MethodPost, "/api/storage/upload", &body)
		req.Header.Set("Content-Type", mw.FormDataContentType())
		return req
	}

	// 1. Multipart slug pointing to suspended secondary store MUST return 403 STORE_SUSPENDED (AUDIT-MED-02)
	respSusp, err := app.Test(makeUploadReq("toko-beku", 64, 64), -1)
	if err != nil {
		t.Fatalf("upload suspended: %v", err)
	}
	defer respSusp.Body.Close()
	var suspBody map[string]interface{}
	_ = json.NewDecoder(respSusp.Body).Decode(&suspBody)
	if respSusp.StatusCode != fiber.StatusForbidden || suspBody["code"] != "STORE_SUSPENDED" {
		t.Fatalf("expected 403 STORE_SUSPENDED on multipart suspended slug, got %d %v", respSusp.StatusCode, suspBody)
	}

	// 2. Oversized image (2400x1200) resizes cleanly via golang.org/x/image/draw fitImageWithinBounds (AUDIT-MED-11)
	resized := fitImageWithinBounds(image.NewNRGBA(image.Rect(0, 0, 2400, 1200)), 1920, 1920)
	if resized.Bounds().Dx() != 1920 || resized.Bounds().Dy() != 960 {
		t.Fatalf("fitImageWithinBounds(2400x1200 -> 1920x1920) = %dx%d, want 1920x960", resized.Bounds().Dx(), resized.Bounds().Dy())
	}
}

func TestP2_GetOrderProof_NoCrossTenant403Oracle(t *testing.T) {
	db, ownerA, storeA := setupAulaaCheckoutFlowDB(t)
	ownerB := models.User{Name: "Merchant B", Email: "mb@example.test", Password: "x"}
	db.Create(&ownerB)
	storeB := models.Store{UserID: ownerB.ID, StoreTitle: "Toko B", Slug: "toko-b", Plan: "free"}
	db.Create(&storeB)

	orderB := models.SubscriptionOrder{
		OrderNumber:     "INV-P2-ORACLE-B",
		UserID:          ownerB.ID,
		StoreID:         storeB.ID,
		PlanCode:        "pro_business",
		DurationMonths:  1,
		OriginalAmount:  security.MoneyFromRupiah(99000),
		FinalAmount:     security.MoneyFromRupiah(99000),
		PaymentStatus:   "pending_verification",
		PaymentProofURL: "private/billing/proof-b.jpg",
	}
	db.Create(&orderB)

	cfg := &config.Config{AppEnv: "local"}
	subH := NewSubscriptionHandler(db, cfg, nil)

	app := fiber.New()
	app.Get("/api/subscription/orders/:id/proof", func(c *fiber.Ctx) error {
		c.Locals("user", &ownerA)
		c.Locals("store", &storeA)
		return c.Next()
	}, subH.GetOrderProof)

	req := httptest.NewRequest(http.MethodGet, "/api/subscription/orders/INV-P2-ORACLE-B/proof", nil)
	resp, err := app.Test(req, -1)
	if err != nil {
		t.Fatalf("app.Test: %v", err)
	}
	_ = resp.Body.Close()
	if resp.StatusCode != fiber.StatusNotFound {
		t.Fatalf("cross-tenant GetOrderProof expected uniform 404 (no 403 oracle), got %d", resp.StatusCode)
	}
}
