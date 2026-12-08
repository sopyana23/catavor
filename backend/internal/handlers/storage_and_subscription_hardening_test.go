package handlers

import (
	"bytes"
	"context"
	"encoding/base64"
	"fmt"
	"image"
	"image/color"
	"image/jpeg"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"
	"catavor-backend/internal/storage"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func w4MakeJPEGBytes(t *testing.T, w, h int) []byte {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			img.SetRGBA(x, y, color.RGBA{R: 120, G: 80, B: 40, A: 255})
		}
	}
	var buf bytes.Buffer
	if err := jpeg.Encode(&buf, img, &jpeg.Options{Quality: 80}); err != nil {
		t.Fatalf("encode jpeg: %v", err)
	}
	return buf.Bytes()
}

func w4SetupStorageAndSubDB(t *testing.T, prefix string) *gorm.DB {
	t.Helper()
	db := w4OpenSharedMemoryDB(t, prefix)
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Product{},
		&models.SubscriptionPlan{},
		&models.SubscriptionOrder{},
		&models.Coupon{},
		&models.CouponRedemption{},
		&models.Setting{},
		&models.ActivityLog{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
	); err != nil {
		t.Fatalf("automigrate storage/sub tables: %v", err)
	}
	return db
}

func TestW4StorageHandler_ImageHelpersNilGuardsAndDIRBAC(t *testing.T) {
	w3WithNilGlobalDB(t)

	// 1. Direct unit coverage of fitImageWithinBounds & encodeSanitizedImage
	if got := fitImageWithinBounds(nil, 100, 100); got != nil {
		t.Fatalf("fitImageWithinBounds(nil) = %v, want nil", got)
	}
	small := image.NewRGBA(image.Rect(0, 0, 50, 40))
	if got := fitImageWithinBounds(small, 100, 100); got != small {
		t.Fatalf("fitImageWithinBounds(small) resized unexpectedly")
	}
	wide := image.NewNRGBA(image.Rect(0, 0, 2400, 1200))
	wide.SetNRGBA(0, 0, color.NRGBA{R: 10, G: 20, B: 30, A: 128})
	resized := fitImageWithinBounds(wide, 600, 600)
	if resized.Bounds().Dx() != 600 || resized.Bounds().Dy() != 300 {
		t.Fatalf("fitImageWithinBounds(2400x1200, 600, 600) = %dx%d, want 600x300", resized.Bounds().Dx(), resized.Bounds().Dy())
	}

	bufAlpha, ctAlpha, extAlpha, err := encodeSanitizedImage(wide, "jpeg", false)
	if err != nil || ctAlpha != "image/webp" || extAlpha != ".webp" || bufAlpha.Len() == 0 {
		t.Fatalf("alpha image encode got ct=%q ext=%q err=%v", ctAlpha, extAlpha, err)
	}
	if !bytes.HasPrefix(bufAlpha.Bytes(), []byte("RIFF")) || !bytes.Contains(bufAlpha.Bytes()[:16], []byte("WEBP")) {
		t.Fatalf("alpha image output missing RIFF/WEBP header")
	}
	opaque := image.NewYCbCr(image.Rect(0, 0, 16, 16), image.YCbCrSubsampleRatio420)
	bufOpaque, ctOpaque, extOpaque, err := encodeSanitizedImage(opaque, "jpeg", false)
	if err != nil || ctOpaque != "image/webp" || extOpaque != ".webp" || bufOpaque.Len() == 0 {
		t.Fatalf("opaque image encode got ct=%q ext=%q err=%v", ctOpaque, extOpaque, err)
	}
	if !bytes.HasPrefix(bufOpaque.Bytes(), []byte("RIFF")) || !bytes.Contains(bufOpaque.Bytes()[:16], []byte("WEBP")) {
		t.Fatalf("opaque image output missing RIFF/WEBP header")
	}
	bufForced, ctForced, extForced, err := encodeSanitizedImage(opaque, "jpeg", true)
	if err != nil || ctForced != "image/png" || extForced != ".png" || bufForced.Len() == 0 {
		t.Fatalf("forcePNG encode got ct=%q ext=%q err=%v", ctForced, extForced, err)
	}

	// Verify WebP optimization rule:
	// - Small transparent icons (<= 512px) use lossless VP8L for crisp vector-like edges.
	// - Large transparent product cutouts (> 512px) use lossy WebP with alpha (VP8X/VP8 ), NOT bloated VP8L.
	smallAlpha := image.NewNRGBA(image.Rect(0, 0, 128, 128))
	for y := 0; y < 128; y++ {
		for x := 0; x < 128; x++ {
			smallAlpha.SetNRGBA(x, y, color.NRGBA{R: uint8(x * 2), G: uint8(y * 2), B: 180, A: 200})
		}
	}
	bufSmallAlpha, ctSmall, extSmall, err := encodeSanitizedImage(smallAlpha, "png", false)
	if err != nil || ctSmall != "image/webp" || extSmall != ".webp" {
		t.Fatalf("small alpha webp got ct=%q ext=%q err=%v", ctSmall, extSmall, err)
	}
	if !bytes.Contains(bufSmallAlpha.Bytes(), []byte("VP8L")) {
		t.Fatalf("expected small transparent asset (<=512px) to encode as lossless VP8L")
	}

	largeAlpha := image.NewNRGBA(image.Rect(0, 0, 800, 800))
	for y := 0; y < 800; y++ {
		for x := 0; x < 800; x++ {
			a := uint8(255)
			if x < 60 && y < 60 {
				a = 0
			}
			largeAlpha.SetNRGBA(x, y, color.NRGBA{
				R: uint8((x*7 + y*3) % 255),
				G: uint8((x*11 + y*5) % 255),
				B: uint8((x*13 + y*17) % 255),
				A: a,
			})
		}
	}
	bufLargeAlpha, ctLarge, extLarge, err := encodeSanitizedImage(largeAlpha, "png", false)
	if err != nil || ctLarge != "image/webp" || extLarge != ".webp" {
		t.Fatalf("large alpha webp got ct=%q ext=%q err=%v", ctLarge, extLarge, err)
	}
	if bytes.Contains(bufLargeAlpha.Bytes(), []byte("VP8L")) {
		t.Fatalf("expected large transparent photo (>512px) to use lossy WebP with alpha, not bloated VP8L (size=%d)", bufLargeAlpha.Len())
	}
	decodedLarge, _, decErr := image.Decode(bytes.NewReader(bufLargeAlpha.Bytes()))
	if decErr != nil {
		t.Fatalf("decode large alpha webp failed: %v", decErr)
	}
	if _, _, _, cornerA := decodedLarge.At(5, 5).RGBA(); cornerA != 0 {
		t.Fatalf("expected transparent corner to preserve alpha=0 after lossy WebP encode, got %d", cornerA)
	}

	// 2. Setup isolated DB + local storage + RBAC roles
	db := w4SetupStorageAndSubDB(t, "w4_storage")
	w3SeedRBACRole(t, db, "finance", "finance:settings:manage")
	w3SeedRBACRole(t, db, "support", "support:tickets:read")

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
		Code:              "tiny_quota",
		Name:              "Tiny Quota",
		PriceMonthly:      security.ZeroMoney(),
		StorageLimitBytes: 10,
		MaxItems:          15,
		MaxImagesPerItem:  10,
		IsActive:          true,
	})

	tmpDir := t.TempDir()
	cfg := &config.Config{
		AppEnv:             "local",
		StorageDriver:      "local",
		StorageLocalRoot:   filepath.Join(tmpDir, "public"),
		StoragePrivateRoot: filepath.Join(tmpDir, "private"),
		StoragePublicURL:   "/storage",
	}
	localStrg := storage.NewLocalStorageService(cfg)

	// Nil guards on Upload and DeleteFile
	nilApp := fiber.New()
	nilApp.Post("/up-no-strg", NewStorageHandler(cfg, nil, db).Upload)
	nilApp.Post("/up-no-db", NewStorageHandler(cfg, localStrg, nil).Upload)
	nilApp.Delete("/del-no-strg", NewStorageHandler(cfg, nil, db).DeleteFile)
	for _, tc := range []struct {
		method string
		path   string
	}{
		{http.MethodPost, "/up-no-strg"},
		{http.MethodPost, "/up-no-db"},
		{http.MethodDelete, "/del-no-strg"},
	} {
		resp, body := doHardeningReq(t, nilApp, tc.method, tc.path, `{}`, nil)
		if resp.StatusCode != http.StatusServiceUnavailable {
			t.Fatalf("nil guard %s %s status=%d body=%s, want 503", tc.method, tc.path, resp.StatusCode, body)
		}
	}

	merchant := models.User{Name: "Storage Merchant", Email: "w4-strg-m@test.com", PlatformRole: "merchant"}
	mustCreate(t, db, &merchant)
	otherMerchant := models.User{Name: "Other Merchant", Email: "w4-strg-other@test.com", PlatformRole: "merchant"}
	mustCreate(t, db, &otherMerchant)
	financeStaff := models.User{Name: "Finance Storage", Email: "w4-strg-fin@test.com", PlatformRole: "finance"}
	mustCreate(t, db, &financeStaff)
	supportStaff := models.User{Name: "Support Storage", Email: "w4-strg-sup@test.com", PlatformRole: "support"}
	mustCreate(t, db, &supportStaff)

	activeStore := models.Store{UserID: merchant.ID, Slug: "w4-strg-active", StoreTitle: "Active Store", Plan: "free", DormancyStatus: "active"}
	mustCreate(t, db, &activeStore)
	bannedStore := models.Store{UserID: merchant.ID, Slug: "w4-strg-banned", StoreTitle: "Banned Store", Plan: "free", DormancyStatus: "banned", IsBlacklisted: true}
	mustCreate(t, db, &bannedStore)
	suspendedStore := models.Store{UserID: merchant.ID, Slug: "w4-strg-susp", StoreTitle: "Susp Store", Plan: "free", DormancyStatus: "suspended", IsSuspended: true}
	mustCreate(t, db, &suspendedStore)
	fullQuotaStore := models.Store{UserID: merchant.ID, Slug: "w4-strg-full", StoreTitle: "Full Quota", Plan: "tiny_quota", DormancyStatus: "active"}
	mustCreate(t, db, &fullQuotaStore)
	otherStore := models.Store{UserID: otherMerchant.ID, Slug: "w4-strg-other", StoreTitle: "Other Store", Plan: "free", DormancyStatus: "active"}
	mustCreate(t, db, &otherStore)

	h := NewStorageHandler(cfg, localStrg, db)
	var curUser *models.User
	var curStore *models.Store
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		if curUser != nil {
			c.Locals("user", curUser)
		}
		if curStore != nil {
			c.Locals("store", curStore)
		}
		return c.Next()
	})
	app.Post("/upload", h.Upload)
	app.Post("/support/upload", h.Upload)
	app.Delete("/file", h.DeleteFile)

	pngSmall := w4MakePNGBytes(t, 20, 20, false)
	pngLarge := w4MakePNGBytes(t, 1200, 700, true)
	jpgSmall := w4MakeJPEGBytes(t, 32, 32)
	cleanPDF := []byte("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n")
	jsPDF := []byte("%PDF-1.4\n1 0 obj\n<< /JavaScript (alert(1)) >>\nendobj\n")

	// 3. Upload security & validation matrix
	curUser = &merchant
	curStore = &activeStore

	// Missing file -> 400
	resp, _ := w4MultipartReq(t, app, http.MethodPost, "/upload", "", "", nil, nil, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("Upload missing file status=%d, want 400", resp.StatusCode)
	}
	// Corrupt .pdf without %PDF- magic -> 400
	resp, _ = w4MultipartReq(t, app, http.MethodPost, "/support/upload", "file", "fake.pdf", []byte("not pdf"), nil, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("Upload corrupt pdf status=%d, want 400", resp.StatusCode)
	}
	// Clean PDF on products category -> 415
	resp, _ = w4MultipartReq(t, app, http.MethodPost, "/upload?category=products", "file", "doc.pdf", cleanPDF, nil, nil)
	if resp.StatusCode != http.StatusUnsupportedMediaType {
		t.Fatalf("Upload pdf on products status=%d, want 415", resp.StatusCode)
	}
	// PDF with /JavaScript on support -> 400
	resp, _ = w4MultipartReq(t, app, http.MethodPost, "/support/upload", "file", "evil.pdf", jsPDF, nil, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("Upload JS pdf status=%d, want 400", resp.StatusCode)
	}
	// Clean PDF on /support/upload -> 200 (private/support/tickets/...)
	resp, body := w4MultipartReq(t, app, http.MethodPost, "/support/upload", "file", "appeal.pdf", cleanPDF, nil, nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"private/support/tickets/`) {
		t.Fatalf("Upload clean pdf on support status=%d body=%s", resp.StatusCode, body)
	}
	// Non-image text on support & products -> 400
	resp, _ = w4MultipartReq(t, app, http.MethodPost, "/support/upload", "file", "note.txt", []byte("plain text"), nil, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("Upload text on support status=%d, want 400", resp.StatusCode)
	}
	resp, _ = w4MultipartReq(t, app, http.MethodPost, "/upload?category=products", "file", "note.txt", []byte("plain text"), nil, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("Upload text on products status=%d, want 400", resp.StatusCode)
	}

	// Banned & suspended store checks (locals + X-Store-Slug lookup)
	curStore = &bannedStore
	resp, body = w4MultipartReq(t, app, http.MethodPost, "/upload?category=products", "image", "a.png", pngSmall, nil, nil)
	if resp.StatusCode != http.StatusForbidden || !strings.Contains(body, "STORE_BANNED") {
		t.Fatalf("banned store upload status=%d body=%s", resp.StatusCode, body)
	}
	curStore = &suspendedStore
	resp, body = w4MultipartReq(t, app, http.MethodPost, "/upload?category=products", "image", "a.png", pngSmall, nil, nil)
	if resp.StatusCode != http.StatusForbidden || !strings.Contains(body, "STORE_SUSPENDED") {
		t.Fatalf("suspended store upload status=%d body=%s", resp.StatusCode, body)
	}
	curStore = &activeStore
	resp, body = w4MultipartReq(t, app, http.MethodPost, "/upload?category=products", "image", "a.png", pngSmall, nil, map[string]string{"X-Store-Slug": bannedStore.Slug})
	if resp.StatusCode != http.StatusForbidden || !strings.Contains(body, "STORE_BANNED") {
		t.Fatalf("X-Store-Slug banned upload status=%d body=%s", resp.StatusCode, body)
	}
	resp, body = w4MultipartReq(t, app, http.MethodPost, "/upload?category=products", "image", "a.png", pngSmall, nil, map[string]string{"X-Store-Slug": suspendedStore.Slug})
	if resp.StatusCode != http.StatusForbidden || !strings.Contains(body, "STORE_SUSPENDED") {
		t.Fatalf("X-Store-Slug suspended upload status=%d body=%s", resp.StatusCode, body)
	}
	resp, _ = w4MultipartReq(t, app, http.MethodPost, "/upload?category=products", "image", "a.png", pngSmall, nil, map[string]string{"X-Store-Slug": otherStore.Slug})
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("cross-tenant X-Store-Slug upload status=%d, want 403", resp.StatusCode)
	}

	// Quota exceeded -> 403; within quota -> 200 and increments storage_used_bytes
	curStore = &fullQuotaStore
	resp, _ = w4MultipartReq(t, app, http.MethodPost, "/upload?category=products", "image", "a.jpg", jpgSmall, nil, nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("over-quota upload status=%d, want 403", resp.StatusCode)
	}
	curStore = &activeStore
	resp, body = w4MultipartReq(t, app, http.MethodPost, "/upload?category=products", "image", "item.png", pngLarge, nil, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("merchant product upload status=%d body=%s, want 200", resp.StatusCode, body)
	}
	prodPayload := w4ParseJSONBody(t, body)
	merchantProdKey := prodPayload["key"].(string)
	merchantThumbKey := services.ProductThumbnailKeyFor(merchantProdKey)
	if merchantThumbKey == "" {
		t.Fatalf("expected valid thumbnail key for product key %q", merchantProdKey)
	}
	if thumbURL, _ := prodPayload["thumbnail_url"].(string); !strings.HasSuffix(thumbURL, "_thumb.webp") {
		t.Fatalf("expected thumbnail_url ending with _thumb.webp, got %q", thumbURL)
	}
	primaryDiskPath := filepath.Join(cfg.StorageLocalRoot, filepath.FromSlash(merchantProdKey))
	thumbDiskPath := filepath.Join(cfg.StorageLocalRoot, filepath.FromSlash(merchantThumbKey))
	primaryStat, err := os.Stat(primaryDiskPath)
	if err != nil || primaryStat.Size() == 0 {
		t.Fatalf("expected primary webp on disk at %s: %v", primaryDiskPath, err)
	}
	thumbRaw, err := os.ReadFile(thumbDiskPath)
	if err != nil || len(thumbRaw) == 0 {
		t.Fatalf("expected companion 480px _thumb.webp on disk at %s: %v", thumbDiskPath, err)
	}
	thumbImg, _, err := image.Decode(bytes.NewReader(thumbRaw))
	if err != nil {
		t.Fatalf("decode companion thumbnail failed: %v", err)
	}
	if thumbImg.Bounds().Dx() > services.ProductThumbnailMaxDimension || thumbImg.Bounds().Dy() > services.ProductThumbnailMaxDimension {
		t.Fatalf("companion thumbnail exceeds 480px bound: got %dx%d", thumbImg.Bounds().Dx(), thumbImg.Bounds().Dy())
	}
	var reloadedStore models.Store
	db.First(&reloadedStore, activeStore.ID)
	wantMinBytes := primaryStat.Size() + int64(len(thumbRaw))
	if reloadedStore.StorageUsedBytes < wantMinBytes {
		t.Fatalf("expected activeStore.StorageUsedBytes >= %d (primary+thumb), got %d", wantMinBytes, reloadedStore.StorageUsedBytes)
	}

	// Billing category: no store & no user -> 400; user-only -> private/billing/users/<uid>/; store -> private/stores/<sid>/billing/
	curUser = nil
	curStore = nil
	resp, _ = w4MultipartReq(t, app, http.MethodPost, "/upload?category=billing", "image", "b.png", pngSmall, nil, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("billing upload no user/store status=%d, want 400", resp.StatusCode)
	}
	curUser = &merchant
	curStore = nil
	resp, body = w4MultipartReq(t, app, http.MethodPost, "/upload?category=billing", "image", "b.png", pngSmall, nil, nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, fmt.Sprintf("private/billing/users/%d/", merchant.ID)) {
		t.Fatalf("billing upload user-only status=%d body=%s", resp.StatusCode, body)
	}
	curStore = &activeStore
	resp, body = w4MultipartReq(t, app, http.MethodPost, "/upload?category=billing", "image", "b.png", pngSmall, nil, nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, fmt.Sprintf("private/stores/%d/billing/", activeStore.ID)) {
		t.Fatalf("billing upload store-scoped status=%d body=%s", resp.StatusCode, body)
	}
	billingKey := w4ParseJSONBody(t, body)["key"].(string)

	// 4. Platform-scope DI RBAC (database.DB == nil) + variants + folders
	curUser = &merchant
	resp, body = w4MultipartReq(t, app, http.MethodPost, "/upload?category=platform_branding", "image", "logo.png", pngSmall, nil, nil)
	if resp.StatusCode != http.StatusForbidden || !strings.Contains(body, "PLATFORM_SCOPE_FORBIDDEN") {
		t.Fatalf("merchant platform_branding status=%d body=%s, want 403", resp.StatusCode, body)
	}
	curUser = &supportStaff
	curStore = nil
	resp, body = w4MultipartReq(t, app, http.MethodPost, "/upload?category=platform_branding", "image", "logo.png", pngSmall, nil, nil)
	if resp.StatusCode != http.StatusForbidden || !strings.Contains(body, "PLATFORM_SCOPE_FORBIDDEN") {
		t.Fatalf("support staff platform_branding status=%d body=%s, want 403", resp.StatusCode, body)
	}

	// Staff with finance:settings:manage in h.db succeeds across all platform categories + variants
	curUser = &financeStaff
	var brandKey, articleKey string
	for _, variant := range []string{"favicon", "email", "landing_mobile", "landing_tablet", "landing_desktop", "other"} {
		resp, body = w4MultipartReq(t, app, http.MethodPost, "/upload?category=platform_branding&variant="+variant, "image", "brand.png", pngLarge, nil, nil)
		if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"platform/branding/`) {
			t.Fatalf("finance platform_branding variant=%s status=%d body=%s", variant, resp.StatusCode, body)
		}
		brandKey = w4ParseJSONBody(t, body)["key"].(string)
	}
	resp, body = w4MultipartReq(t, app, http.MethodPost, "/upload?category=platform_partners", "image", "p.png", pngSmall, nil, nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"platform/partners/rekber/`) {
		t.Fatalf("finance platform_partners status=%d body=%s", resp.StatusCode, body)
	}
	resp, body = w4MultipartReq(t, app, http.MethodPost, "/upload?category=platform_payments", "image", "q.png", pngSmall, nil, nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"platform/payments/qris/`) {
		t.Fatalf("finance platform_payments status=%d body=%s", resp.StatusCode, body)
	}
	resp, body = w4MultipartReq(t, app, http.MethodPost, "/upload?category=articles", "image", "art.png", pngSmall, nil, nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"articles/`) {
		t.Fatalf("finance articles status=%d body=%s", resp.StatusCode, body)
	}
	articleKey = w4ParseJSONBody(t, body)["key"].(string)

	// Staff support upload goes to private/support/staff/
	resp, body = w4MultipartReq(t, app, http.MethodPost, "/support/upload", "file", "staff.png", pngSmall, nil, nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"private/support/staff/`) {
		t.Fatalf("staff support upload status=%d body=%s", resp.StatusCode, body)
	}

	// 5. DeleteFile authorization + DI RBAC (database.DB == nil)
	curUser = &merchant
	curStore = nil
	resp, _ = doHardeningReq(t, app, http.MethodDelete, "/file", `{"key":""}`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("DeleteFile empty key status=%d, want 400", resp.StatusCode)
	}
	resp, _ = doHardeningReq(t, app, http.MethodDelete, "/file", fmt.Sprintf(`{"key":%q}`, merchantProdKey), nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("DeleteFile merchant without store status=%d, want 403", resp.StatusCode)
	}

	curStore = &activeStore
	// Merchant blocked from deleting private/billing proof
	resp, _ = doHardeningReq(t, app, http.MethodDelete, "/file", fmt.Sprintf(`{"key":%q}`, billingKey), nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("DeleteFile merchant billing proof status=%d, want 403", resp.StatusCode)
	}
	// Merchant blocked from deleting another store's object
	resp, _ = doHardeningReq(t, app, http.MethodDelete, "/file", fmt.Sprintf(`{"key":"stores/%d/products/x.jpg"}`, otherStore.ID), nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("DeleteFile cross-tenant store status=%d, want 403", resp.StatusCode)
	}
	// Merchant deleting own product image -> 200 and cleans BOTH primary .webp and companion _thumb.webp
	resp, body = doHardeningReq(t, app, http.MethodDelete, "/file", fmt.Sprintf(`{"key":%q}`, merchantProdKey), nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("DeleteFile own product image status=%d body=%s, want 200", resp.StatusCode, body)
	}
	if _, err := os.Stat(primaryDiskPath); !os.IsNotExist(err) {
		t.Fatalf("expected primary file removed after DeleteFile, stat err=%v", err)
	}
	if _, err := os.Stat(thumbDiskPath); !os.IsNotExist(err) {
		t.Fatalf("expected companion thumbnail removed after DeleteFile, stat err=%v", err)
	}

	// Support staff (no finance/system settings manage) blocked from deleting platform asset
	curUser = &supportStaff
	curStore = nil
	resp, _ = doHardeningReq(t, app, http.MethodDelete, "/file", fmt.Sprintf(`{"key":%q}`, brandKey), nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("support DeleteFile platform asset status=%d, want 403", resp.StatusCode)
	}
	// Finance staff (finance:settings:manage in h.db) deletes platform & article assets -> 200 + audit log
	curUser = &financeStaff
	resp, body = doHardeningReq(t, app, http.MethodDelete, "/file", fmt.Sprintf(`{"key":%q}`, brandKey), nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("finance DeleteFile platform asset status=%d body=%s, want 200", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, app, http.MethodDelete, "/file", fmt.Sprintf(`{"key":%q}`, articleKey), nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("finance DeleteFile article asset status=%d body=%s, want 200", resp.StatusCode, body)
	}
	var delLogs int64
	db.Model(&models.ActivityLog{}).Where("action = ?", "storage.platform_delete").Count(&delLogs)
	if delLogs < 2 {
		t.Fatalf("expected >=2 storage.platform_delete logs, got %d", delLogs)
	}
}

func TestW4SubscriptionHandler_DIRBACPlansProofsDomainsAndCoupons(t *testing.T) {
	w3WithNilGlobalDB(t)
	db := w4SetupStorageAndSubDB(t, "w4_subscription")
	w3SeedRBACRole(t, db, "finance", "finance:orders:read")
	w3SeedRBACRole(t, db, "support", "support:tickets:read")

	tmpDir := t.TempDir()
	cfg := &config.Config{
		AppEnv:                  "local",
		StorageDriver:           "local",
		StorageLocalRoot:        filepath.Join(tmpDir, "public"),
		StoragePrivateRoot:      filepath.Join(tmpDir, "private"),
		StoragePublicURL:        "/storage",
		CustomDomainCNAMETarget: "edge.catavor.com",
		CustomDomainEdgeIP:      "203.0.113.10",
		PlatformDomains:         []string{"catavor.com"},
	}
	localStrg := storage.NewLocalStorageService(cfg)

	// 1. Nil-DB guards across key SubscriptionHandler endpoints
	hNil := NewSubscriptionHandler(nil)
	appNil := fiber.New()
	appNil.Get("/plans", hNil.GetPlans)
	appNil.Get("/admin/plans", hNil.AdminListPlans)
	appNil.Put("/admin/plans/:code", hNil.AdminUpdatePlan)
	appNil.Get("/quota", hNil.GetStoreQuota)
	appNil.Get("/orders", hNil.GetOrders)
	appNil.Get("/orders/:id/proof", hNil.GetOrderProof)
	appNil.Put("/admin/coupons/:code", hNil.AdminUpdateCoupon)
	appNil.Post("/admin/coupons/:code/toggle", hNil.AdminToggleCoupon)
	appNil.Delete("/admin/coupons/:code", hNil.AdminDeleteCoupon)
	for _, tc := range []struct {
		method string
		path   string
	}{
		{http.MethodGet, "/plans"},
		{http.MethodGet, "/admin/plans"},
		{http.MethodPut, "/admin/plans/free"},
		{http.MethodGet, "/quota"},
		{http.MethodGet, "/orders"},
		{http.MethodGet, "/orders/1/proof"},
		{http.MethodPut, "/admin/coupons/TEST"},
		{http.MethodPost, "/admin/coupons/TEST/toggle"},
		{http.MethodDelete, "/admin/coupons/TEST"},
	} {
		resp, body := doHardeningReq(t, appNil, tc.method, tc.path, `{}`, nil)
		if resp.StatusCode != http.StatusServiceUnavailable {
			t.Fatalf("nil-db %s %s status=%d body=%s, want 503", tc.method, tc.path, resp.StatusCode, body)
		}
	}

	merchant1 := models.User{Name: "Sub M1", Email: "w4-sub-m1@test.com", PlatformRole: "merchant"}
	mustCreate(t, db, &merchant1)
	merchant2 := models.User{Name: "Sub M2", Email: "w4-sub-m2@test.com", PlatformRole: "merchant"}
	mustCreate(t, db, &merchant2)
	financeStaff := models.User{Name: "Sub Finance", Email: "w4-sub-fin@test.com", PlatformRole: "finance"}
	mustCreate(t, db, &financeStaff)
	supportStaff := models.User{Name: "Sub Support", Email: "w4-sub-sup@test.com", PlatformRole: "support"}
	mustCreate(t, db, &supportStaff)

	customDom := "shop.w4example.com"
	store1 := models.Store{
		UserID:             merchant1.ID,
		Slug:               "w4-sub-store1",
		StoreTitle:         "Sub Store 1",
		Plan:               "pro_business",
		PlanStatus:         "active",
		DormancyStatus:     "active",
		CustomDomain:       &customDom,
		CustomDomainStatus: "pending",
	}
	mustCreate(t, db, &store1)

	h := NewSubscriptionHandler(db, cfg, localStrg)
	var curUser *models.User
	var curStore *models.Store
	var curStoreID interface{}
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		if curUser != nil {
			c.Locals("user", curUser)
			c.Locals("user_id", curUser.ID)
		}
		if curStore != nil {
			c.Locals("store", curStore)
		}
		if curStoreID != nil {
			c.Locals("store_id", curStoreID)
		}
		return c.Next()
	})
	app.Get("/plans", h.GetPlans)
	app.Get("/admin/plans", h.AdminListPlans)
	app.Put("/admin/plans/:code", h.AdminUpdatePlan)
	app.Get("/quota", h.GetStoreQuota)
	app.Get("/orders", h.GetOrders)
	app.Get("/orders/:id/proof", h.GetOrderProof)
	app.Put("/domain", h.UpdateCustomDomain)
	app.Post("/admin/coupons", h.AdminCreateCoupon)
	app.Put("/admin/coupons/:code", h.AdminUpdateCoupon)
	app.Post("/admin/coupons/:code/toggle", h.AdminToggleCoupon)
	app.Delete("/admin/coupons/:code", h.AdminDeleteCoupon)

	// 2. GetPlans & AdminListPlans auto-seed when empty
	resp, body := doHardeningReq(t, app, http.MethodGet, "/admin/plans", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"pro_starter"`) {
		t.Fatalf("AdminListPlans auto-seed status=%d body=%s", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, app, http.MethodGet, "/plans", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"pro_business"`) {
		t.Fatalf("GetPlans status=%d body=%s", resp.StatusCode, body)
	}

	// 3. AdminUpdatePlan: bad JSON, 404, 409 version conflict, 200 valid update
	curUser = &financeStaff
	resp, _ = doHardeningReq(t, app, http.MethodPut, "/admin/plans/pro_starter", `{bad`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("AdminUpdatePlan bad JSON status=%d, want 400", resp.StatusCode)
	}
	resp, _ = doHardeningReq(t, app, http.MethodPut, "/admin/plans/nonexistent_tier", `{"name":"X"}`, nil)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("AdminUpdatePlan missing status=%d, want 404", resp.StatusCode)
	}
	var starterPlan models.SubscriptionPlan
	if err := db.Where("code = ?", "pro_starter").First(&starterPlan).Error; err != nil {
		t.Fatalf("load pro_starter plan: %v", err)
	}
	resp, body = doHardeningReq(t, app, http.MethodPut, "/admin/plans/pro_starter",
		`{"expected_version":999,"name":"Stale","description":"Deskripsi paket pro starter versi lama","price_monthly":60000,"storage_limit_bytes":1073741824,"max_items":100,"max_images_per_item":10,"features":[{"label":"100 item katalog","included":true}]}`, nil)
	if resp.StatusCode != http.StatusConflict || !strings.Contains(body, "PLAN_VERSION_CONFLICT") {
		t.Fatalf("AdminUpdatePlan conflict status=%d body=%s, want 409", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, app, http.MethodPut, "/admin/plans/pro_starter",
		fmt.Sprintf(`{"expected_version":%d,"name":"Pro Starter W4","description":"Paket Pro Starter Wave 4 yang diperbarui","price_monthly":55000,"storage_limit_bytes":2147483648,"max_items":180,"max_images_per_item":10,"features":[{"label":"180 item katalog","included":true}]}`, starterPlan.Version), nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, "Pro Starter W4") {
		t.Fatalf("AdminUpdatePlan valid status=%d body=%s, want 200", resp.StatusCode, body)
	}

	// 4. DI RBAC + wrong-type store_id guard on GetStoreQuota & GetOrders (database.DB == nil)
	curUser = &merchant1
	curStore = nil
	curStoreID = "not-a-uint"
	resp, body = doHardeningReq(t, app, http.MethodGet, "/quota", "", nil)
	if resp.StatusCode != http.StatusForbidden || !strings.Contains(body, "STORE_REQUIRED") {
		t.Fatalf("wrong-type store_id GetStoreQuota status=%d body=%s, want 403 STORE_REQUIRED", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, app, http.MethodGet, "/orders", "", nil)
	if resp.StatusCode != http.StatusForbidden || !strings.Contains(body, "STORE_REQUIRED") {
		t.Fatalf("wrong-type store_id GetOrders status=%d body=%s, want 403 STORE_REQUIRED", resp.StatusCode, body)
	}

	// Support staff (no finance:orders:read) inspecting merchant's store -> 403
	curUser = &supportStaff
	curStore = &store1
	curStoreID = store1.ID
	resp, _ = doHardeningReq(t, app, http.MethodGet, "/quota", "", nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("support GetStoreQuota on merchant store status=%d, want 403", resp.StatusCode)
	}
	resp, _ = doHardeningReq(t, app, http.MethodGet, "/orders", "", nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("support GetOrders on merchant store status=%d, want 403", resp.StatusCode)
	}

	// Finance staff (finance:orders:read in h.db, database.DB == nil) inspecting merchant's store -> 200
	curUser = &financeStaff
	resp, body = doHardeningReq(t, app, http.MethodGet, "/quota", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"pro_business"`) {
		t.Fatalf("finance GetStoreQuota status=%d body=%s, want 200", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, app, http.MethodGet, "/orders", "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("finance GetOrders status=%d body=%s, want 200", resp.StatusCode, body)
	}

	// 5. GetOrderProof: storage streaming, user-scoped non-image attachment, data URI whitelist, DI RBAC, path isolation
	pngBytes := w4MakePNGBytes(t, 16, 16, false)
	storeProofKey := fmt.Sprintf("private/stores/%d/billing/2026/12/proof-ok.png", store1.ID)
	if _, err := localStrg.Upload(context.Background(), storeProofKey, bytes.NewReader(pngBytes), int64(len(pngBytes)), "image/png"); err != nil {
		t.Fatalf("seed store proof: %v", err)
	}
	userProofKey := fmt.Sprintf("private/billing/users/%d/2026/12/proof-svg.png", merchant1.ID)
	svgPayload := []byte("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>")
	if _, err := localStrg.Upload(context.Background(), userProofKey, bytes.NewReader(svgPayload), int64(len(svgPayload)), "image/svg+xml"); err != nil {
		t.Fatalf("seed user proof: %v", err)
	}

	orderStore := models.SubscriptionOrder{
		OrderNumber:     "INV-SUB-W4-STORE",
		StoreID:         store1.ID,
		UserID:          merchant1.ID,
		PlanCode:        "pro_starter",
		FinalAmount:     security.MoneyFromRupiah(55000),
		PaymentProofURL: storeProofKey,
		PaymentStatus:   "pending",
	}
	mustCreate(t, db, &orderStore)

	orderUser := models.SubscriptionOrder{
		OrderNumber:     "INV-SUB-W4-USER",
		StoreID:         0,
		UserID:          merchant1.ID,
		PlanCode:        "pro_starter",
		FinalAmount:     security.MoneyFromRupiah(55000),
		PaymentProofURL: userProofKey,
		PaymentStatus:   "pending",
	}
	mustCreate(t, db, &orderUser)

	// Unauth -> 401; cross-tenant merchant -> 404; support staff -> 403; finance staff -> 200 inline PNG + CSP sandbox
	curUser = nil
	curStore = nil
	curStoreID = nil
	resp, _ = doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/orders/%d/proof", orderStore.ID), "", nil)
	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("unauth GetOrderProof status=%d, want 401", resp.StatusCode)
	}
	curUser = &merchant2
	resp, _ = doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/orders/%d/proof", orderStore.ID), "", nil)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("cross-tenant merchant GetOrderProof status=%d, want 404", resp.StatusCode)
	}
	curUser = &supportStaff
	resp, _ = doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/orders/%d/proof", orderStore.ID), "", nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("support staff GetOrderProof status=%d, want 403", resp.StatusCode)
	}
	curUser = &financeStaff
	resp, _ = doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/orders/%d/proof", orderStore.ID), "", nil)
	if resp.StatusCode != http.StatusOK || resp.Header.Get("Content-Type") != "image/png" || !strings.HasPrefix(resp.Header.Get("Content-Disposition"), "inline;") || resp.Header.Get("Content-Security-Policy") != "sandbox; default-src 'none'" {
		t.Fatalf("finance GetOrderProof store PNG status=%d ct=%q disp=%q csp=%q",
			resp.StatusCode, resp.Header.Get("Content-Type"), resp.Header.Get("Content-Disposition"), resp.Header.Get("Content-Security-Policy"))
	}

	// Non-image SVG bytes under user billing prefix MUST be forced to application/octet-stream + attachment
	resp, _ = doHardeningReq(t, app, http.MethodGet, "/orders/INV-SUB-W4-USER/proof", "", nil)
	if resp.StatusCode != http.StatusOK || resp.Header.Get("Content-Type") != "application/octet-stream" || !strings.HasPrefix(resp.Header.Get("Content-Disposition"), "attachment;") {
		t.Fatalf("GetOrderProof SVG forced attachment status=%d ct=%q disp=%q",
			resp.StatusCode, resp.Header.Get("Content-Type"), resp.Header.Get("Content-Disposition"))
	}

	// Data URI XSS rejection vs valid PNG data URI + external URL rejection + bad prefixes
	testProofCases := []struct {
		url  string
		want int
	}{
		{"data:text/html;base64,PHNjcmlwdD4=", http.StatusBadRequest},
		{"data:image/png;base64," + base64.StdEncoding.EncodeToString(pngBytes), http.StatusOK},
		{"https://evil.example/phish.png", http.StatusBadRequest},
		{"private/stores/99999/billing/2026/12/x.png", http.StatusNotFound},
		{"private/products/2026/12/x.png", http.StatusNotFound},
	}
	for _, tc := range testProofCases {
		db.Model(&models.SubscriptionOrder{}).Where("id = ?", orderStore.ID).Update("payment_proof_url", tc.url)
		resp, body = doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/orders/%d/proof", orderStore.ID), "", nil)
		if resp.StatusCode != tc.want {
			t.Fatalf("GetOrderProof url=%q status=%d body=%s, want %d", tc.url, resp.StatusCode, body, tc.want)
		}
	}

	// 6. UpdateCustomDomain: invalid domain -> 400; empty input clears custom domain -> 200
	curUser = &merchant1
	curStore = &store1
	curStoreID = store1.ID
	resp, _ = doHardeningReq(t, app, http.MethodPut, "/domain", `{"custom_domain":"http://bad..domain"}`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("UpdateCustomDomain invalid status=%d, want 400", resp.StatusCode)
	}
	resp, body = doHardeningReq(t, app, http.MethodPut, "/domain", `{"custom_domain":""}`, nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"custom_domain_status":"none"`) {
		t.Fatalf("UpdateCustomDomain remove status=%d body=%s, want 200", resp.StatusCode, body)
	}

	// 7. Admin Coupon Lifecycle (Create -> Update validations & success -> Toggle -> Delete -> 404s)
	curUser = &financeStaff
	curStore = nil
	curStoreID = nil
	resp, body = doHardeningReq(t, app, http.MethodPost, "/admin/coupons",
		`{"code":"W4PROMO","label":"Promo Wave 4","type":"discount","discount":10000,"applicable_plans":["pro_starter"],"usage_limit":50,"max_uses_per_store":1}`, nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"W4PROMO"`) {
		t.Fatalf("AdminCreateCoupon status=%d body=%s, want 200", resp.StatusCode, body)
	}

	for _, payload := range []string{
		`{bad`,
		`{"usage_limit":-1}`,
		`{"max_uses_per_store":-2}`,
		`{"discount":-500}`,
		`{"type":"discount","discount":0}`,
	} {
		resp, _ = doHardeningReq(t, app, http.MethodPut, "/admin/coupons/W4PROMO", payload, nil)
		if resp.StatusCode != http.StatusBadRequest {
			t.Fatalf("AdminUpdateCoupon invalid %s status=%d, want 400", payload, resp.StatusCode)
		}
	}
	resp, _ = doHardeningReq(t, app, http.MethodPut, "/admin/coupons/NO_SUCH_CODE", `{"label":"X"}`, nil)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("AdminUpdateCoupon missing status=%d, want 404", resp.StatusCode)
	}
	resp, body = doHardeningReq(t, app, http.MethodPut, "/admin/coupons/W4PROMO", `{"label":"Promo Wave 4 Updated","discount":15000}`, nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, "Promo Wave 4 Updated") {
		t.Fatalf("AdminUpdateCoupon valid status=%d body=%s, want 200", resp.StatusCode, body)
	}

	resp, _ = doHardeningReq(t, app, http.MethodPost, "/admin/coupons/NO_SUCH_CODE/toggle", "", nil)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("AdminToggleCoupon missing status=%d, want 404", resp.StatusCode)
	}
	resp, body = doHardeningReq(t, app, http.MethodPost, "/admin/coupons/W4PROMO/toggle", "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("AdminToggleCoupon valid status=%d body=%s, want 200", resp.StatusCode, body)
	}

	resp, _ = doHardeningReq(t, app, http.MethodDelete, "/admin/coupons/NO_SUCH_CODE", "", nil)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("AdminDeleteCoupon missing status=%d, want 404", resp.StatusCode)
	}
	resp, body = doHardeningReq(t, app, http.MethodDelete, "/admin/coupons/W4PROMO", "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("AdminDeleteCoupon valid status=%d body=%s, want 200", resp.StatusCode, body)
	}
}
