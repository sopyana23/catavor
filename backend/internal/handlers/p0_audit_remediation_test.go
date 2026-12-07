package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"
	"catavor-backend/internal/storage"

	"github.com/alicebob/miniredis/v2"
	"github.com/gofiber/fiber/v2"
	"github.com/redis/go-redis/v9"
	"github.com/rs/zerolog"
	"github.com/rs/zerolog/log"
	"gorm.io/datatypes"
)

// TestP0_UpdateStore_BlocksCrossTenantAndPlatformFileDeletion verifies POC-01 / AUDIT-CRIT-01:
//   - Attacker store cannot set store_logo_url or promo_banner to another store's media,
//     platform media, or private storage references (400 Bad Request).
//   - Even if legacy/poisoned DB columns contain query-string-tricked paths pointing to
//     another store, platform assets, or private storage, clearing them leaves victim,
//     platform, and private files untouched on disk while still deleting the store's own
//     legitimate branding asset.
func TestP0_UpdateStore_BlocksCrossTenantAndPlatformFileDeletion(t *testing.T) {
	db := newTestDB(t)
	prevDB := database.DB
	database.DB = db
	t.Cleanup(func() { database.DB = prevDB })

	tmp := t.TempDir()
	publicRoot := filepath.Join(tmp, "public", "storage")
	privateRoot := filepath.Join(tmp, "private")

	cfg := testCfg()
	cfg.StorageDriver = "local"
	cfg.StorageLocalRoot = publicRoot
	cfg.StoragePrivateRoot = privateRoot
	cfg.StoragePublicURL = "http://localhost:8000/storage"
	strg := storage.NewLocalStorageService(cfg)

	victimUser := models.User{Name: "Victim", Email: "victim-poc01@catavor.test", Password: "x", PlatformRole: "merchant"}
	attackerUser := models.User{Name: "Attacker", Email: "attacker-poc01@catavor.test", Password: "x", PlatformRole: "merchant"}
	if err := db.Create(&victimUser).Error; err != nil {
		t.Fatalf("create victim user: %v", err)
	}
	if err := db.Create(&attackerUser).Error; err != nil {
		t.Fatalf("create attacker user: %v", err)
	}
	victimStore := models.Store{UserID: victimUser.ID, Slug: "victim-store-poc01", StoreTitle: "Victim Store", Plan: "free"}
	attackerStore := models.Store{UserID: attackerUser.ID, Slug: "attacker-store-poc01", StoreTitle: "Attacker Store", Plan: "free"}
	if err := db.Create(&victimStore).Error; err != nil {
		t.Fatalf("create victim store: %v", err)
	}
	if err := db.Create(&attackerStore).Error; err != nil {
		t.Fatalf("create attacker store: %v", err)
	}

	victimFile := filepath.Join(publicRoot, "stores", fmt.Sprintf("%d", victimStore.ID), "products", "victim.jpg")
	platformFile := filepath.Join(publicRoot, "platform", "qr_logo.png")
	privateFile := filepath.Join(privateRoot, "stores", fmt.Sprintf("%d", attackerStore.ID), "branding", "secret.jpg")
	ownOldLogo := filepath.Join(publicRoot, "stores", fmt.Sprintf("%d", attackerStore.ID), "branding", "old.jpg")
	for _, f := range []string{victimFile, platformFile, privateFile, ownOldLogo} {
		if err := os.MkdirAll(filepath.Dir(f), 0755); err != nil {
			t.Fatalf("mkdir %s: %v", f, err)
		}
		if err := os.WriteFile(f, []byte("precious-bytes"), 0644); err != nil {
			t.Fatalf("write %s: %v", f, err)
		}
	}

	storeH := NewStoreHandler(db, cfg, strg)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Put("/api/stores/:slug", func(c *fiber.Ctx) error {
		var freshStore models.Store
		if err := db.First(&freshStore, attackerStore.ID).Error; err != nil {
			return c.SendStatus(http.StatusInternalServerError)
		}
		c.Locals("user", &attackerUser)
		c.Locals("store", &freshStore)
		return storeH.UpdateStore(c)
	})

	putStore := func(body map[string]interface{}) int {
		raw, _ := json.Marshal(body)
		req := httptest.NewRequest(http.MethodPut, "/api/stores/"+attackerStore.Slug, bytes.NewReader(raw))
		req.Header.Set("Content-Type", "application/json")
		resp, err := app.Test(req, -1)
		if err != nil {
			t.Fatalf("PUT store err=%v", err)
		}
		_ = resp.Body.Close()
		return resp.StatusCode
	}

	// 1. Cross-tenant, platform, and query-string-bypass inputs must be rejected with 400
	poisonVictim := fmt.Sprintf("/storage/stores/%d/products/victim.jpg?x=stores/%d/branding/", victimStore.ID, attackerStore.ID)
	poisonPlatform := fmt.Sprintf("/storage/platform/qr_logo.png?x=stores/%d/branding/", attackerStore.ID)
	poisonPrivate := fmt.Sprintf("/storage/private/stores/%d/branding/secret.jpg", attackerStore.ID)

	for name, payload := range map[string]map[string]interface{}{
		"foreign_logo_qs":    {"store_logo_url": poisonVictim},
		"platform_logo_qs":   {"store_logo_url": poisonPlatform},
		"private_logo":       {"store_logo_url": poisonPrivate},
		"foreign_cover_qs":   {"store_cover_url": poisonVictim},
		"platform_cover_qs":  {"store_cover_url": poisonPlatform},
		"private_cover":      {"store_cover_url": poisonPrivate},
		"foreign_banner_qs":  {"promo_banner": poisonVictim},
		"platform_banner_qs": {"promo_banner": poisonPlatform},
	} {
		if code := putStore(payload); code != http.StatusBadRequest {
			t.Fatalf("case %s: status=%d, want 400 Bad Request", name, code)
		}
	}

	// 2. Even if poisoned legacy values already exist in DB, clearing them must NEVER delete victim/platform/private files
	if err := db.Model(&models.Store{}).Where("id = ?", attackerStore.ID).Updates(map[string]interface{}{
		"store_logo_url":  poisonVictim,
		"store_cover_url": poisonVictim,
		"promo_banner":    poisonPlatform,
	}).Error; err != nil {
		t.Fatalf("seed legacy poisoned store columns: %v", err)
	}
	if code := putStore(map[string]interface{}{"store_logo_url": "", "store_cover_url": "", "promo_banner": ""}); code != http.StatusOK {
		t.Fatalf("clear poisoned fields status=%d, want 200", code)
	}
	time.Sleep(120 * time.Millisecond)

	for label, path := range map[string]string{
		"victimFile":   victimFile,
		"platformFile": platformFile,
		"privateFile":  privateFile,
	} {
		if _, err := os.Stat(path); err != nil {
			t.Fatalf("%s harus tetap utuh di disk, tetapi stat gagal: %v", label, err)
		}
	}

	// 3. Clearing attacker's OWN legitimate branding file MUST delete old.jpg while still leaving private/secret.jpg intact
	ownURL := fmt.Sprintf("/storage/stores/%d/branding/old.jpg", attackerStore.ID)
	if err := db.Model(&models.Store{}).Where("id = ?", attackerStore.ID).Update("store_logo_url", ownURL).Error; err != nil {
		t.Fatalf("seed own branding logo: %v", err)
	}
	if code := putStore(map[string]interface{}{"store_logo_url": ""}); code != http.StatusOK {
		t.Fatalf("clear own branding logo status=%d, want 200", code)
	}

	deleted := false
	for i := 0; i < 30; i++ {
		if _, err := os.Stat(ownOldLogo); os.IsNotExist(err) {
			deleted = true
			break
		}
		time.Sleep(25 * time.Millisecond)
	}
	if !deleted {
		t.Fatalf("berkas branding sah milik toko sendiri (%s) seharusnya terhapus pasca-clear", ownOldLogo)
	}
	if _, err := os.Stat(privateFile); err != nil {
		t.Fatalf("berkas private (%s) tidak boleh ikut terhapus saat hapus branding publik: %v", privateFile, err)
	}
}

// TestP0_ProductDetailedInfoImages_AndRetentionScopedDeletion verifies POC-02 / AUDIT-CRIT-02:
//   - Product Store and Update MUST validate detailed_info.images even when gallery_images is non-empty.
//   - ProcessItemRetentionCycle MUST delete only stores/<storeID>/products/* and NEVER delete
//     cross-tenant, platform, or private files even if legacy DB columns contain poisoned references.
func TestP0_ProductDetailedInfoImages_AndRetentionScopedDeletion(t *testing.T) {
	db := newTestDB(t)
	if err := services.SeedSubscriptionPlans(db); err != nil {
		t.Fatalf("seed subscription plans: %v", err)
	}
	if err := db.AutoMigrate(&models.SupportTicket{}, &models.SupportMessage{}); err != nil {
		t.Fatalf("automigrate support tables: %v", err)
	}
	prevDB := database.DB
	database.DB = db
	t.Cleanup(func() { database.DB = prevDB })

	tmp := t.TempDir()
	publicRoot := filepath.Join(tmp, "public", "storage")
	privateRoot := filepath.Join(tmp, "private")

	cfg := testCfg()
	cfg.StorageDriver = "local"
	cfg.StorageLocalRoot = publicRoot
	cfg.StoragePrivateRoot = privateRoot
	cfg.StoragePublicURL = "http://localhost:8000/storage"
	strg := storage.NewLocalStorageService(cfg)

	victimUser := models.User{Name: "Victim P2", Email: "victim-poc02@catavor.test", Password: "x", PlatformRole: "merchant"}
	attackerUser := models.User{Name: "Attacker P2", Email: "attacker-poc02@catavor.test", Password: "x", PlatformRole: "merchant"}
	if err := db.Create(&victimUser).Error; err != nil {
		t.Fatalf("create victim: %v", err)
	}
	if err := db.Create(&attackerUser).Error; err != nil {
		t.Fatalf("create attacker: %v", err)
	}
	victimStore := models.Store{UserID: victimUser.ID, Slug: "victim-poc02", StoreTitle: "Victim P2", Plan: "pro"}
	attackerStore := models.Store{UserID: attackerUser.ID, Slug: "attacker-poc02", StoreTitle: "Attacker P2", Plan: "pro"}
	if err := db.Create(&victimStore).Error; err != nil {
		t.Fatalf("create victim store: %v", err)
	}
	if err := db.Create(&attackerStore).Error; err != nil {
		t.Fatalf("create attacker store: %v", err)
	}

	victimProdFile := filepath.Join(publicRoot, "stores", fmt.Sprintf("%d", victimStore.ID), "products", "victim_prod.jpg")
	platformFile := filepath.Join(publicRoot, "platform", "platform_asset.png")
	privateFile := filepath.Join(privateRoot, "stores", fmt.Sprintf("%d", attackerStore.ID), "products", "own_del.jpg")
	ownDelFile := filepath.Join(publicRoot, "stores", fmt.Sprintf("%d", attackerStore.ID), "products", "own_del.jpg")
	ownLiveFile := filepath.Join(publicRoot, "stores", fmt.Sprintf("%d", attackerStore.ID), "products", "own.jpg")
	for _, f := range []string{victimProdFile, platformFile, privateFile, ownDelFile, ownLiveFile} {
		if err := os.MkdirAll(filepath.Dir(f), 0755); err != nil {
			t.Fatalf("mkdir %s: %v", f, err)
		}
		if err := os.WriteFile(f, []byte("media-bytes"), 0644); err != nil {
			t.Fatalf("write %s: %v", f, err)
		}
	}

	prodH := NewProductHandler(cfg, db, strg)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Use(func(c *fiber.Ctx) error {
		c.Locals("user", &attackerUser)
		c.Locals("store", &attackerStore)
		return c.Next()
	})
	app.Post("/api/products", prodH.Store)
	app.Put("/api/products/:id", prodH.Update)

	ownURL := fmt.Sprintf("/storage/stores/%d/products/own.jpg", attackerStore.ID)
	poisonVictim := fmt.Sprintf("/storage/stores/%d/products/victim_prod.jpg?x=stores/%d/products/", victimStore.ID, attackerStore.ID)

	// 1. POST /api/products with valid gallery_images + poisoned detailed_info.images MUST return 400
	createBody, _ := json.Marshal(map[string]interface{}{
		"name":           "Item Uji POC02",
		"price":          50000,
		"product_type":   "physical",
		"gallery_images": []string{ownURL},
		"detailed_info": map[string]interface{}{
			"images": []string{poisonVictim},
		},
	})
	reqCreate := httptest.NewRequest(http.MethodPost, "/api/products", bytes.NewReader(createBody))
	reqCreate.Header.Set("Content-Type", "application/json")
	respCreate, err := app.Test(reqCreate, -1)
	if err != nil {
		t.Fatalf("POST /api/products err=%v", err)
	}
	_ = respCreate.Body.Close()
	if respCreate.StatusCode != http.StatusBadRequest {
		t.Fatalf("POST /api/products dengan detailed_info.images lintas tenant harus 400, got %d", respCreate.StatusCode)
	}

	// 2. PUT /api/products/:id with valid gallery_images + poisoned detailed_info.image_url MUST return 400
	existingProd := models.Product{
		StoreID:     attackerStore.ID,
		Name:        "Item Sah",
		Price:       security.MoneyFromRupiah(25000),
		ProductType: "physical",
		ImageURL:    ownURL,
		IsActive:    true,
	}
	if err := db.Create(&existingProd).Error; err != nil {
		t.Fatalf("seed product: %v", err)
	}
	updBody, _ := json.Marshal(map[string]interface{}{
		"name":           "Item Sah Update",
		"price":          25000,
		"product_type":   "physical",
		"gallery_images": []string{ownURL},
		"detailed_info": map[string]interface{}{
			"image_url": "/storage/platform/platform_asset.png",
		},
	})
	reqUpd := httptest.NewRequest(http.MethodPut, fmt.Sprintf("/api/products/%d", existingProd.ID), bytes.NewReader(updBody))
	reqUpd.Header.Set("Content-Type", "application/json")
	respUpd, err := app.Test(reqUpd, -1)
	if err != nil {
		t.Fatalf("PUT /api/products/:id err=%v", err)
	}
	_ = respUpd.Body.Close()
	if respUpd.StatusCode != http.StatusBadRequest {
		t.Fatalf("PUT /api/products/:id dengan detailed_info.image_url platform harus 400, got %d", respUpd.StatusCode)
	}

	// 3. ProcessItemRetentionCycle Phase 2: deletes attacker's own_del.jpg, leaves victim/platform/private intact
	oldMod := time.Now().UTC().AddDate(0, 0, -35)
	poisonedProduct := models.Product{
		StoreID:          attackerStore.ID,
		Name:             "Item Pelanggaran Retensi",
		Price:            security.MoneyFromRupiah(10000),
		ProductType:      "physical",
		ImageURL:         poisonVictim,
		ModerationStatus: "banned",
		ModeratedAt:      &oldMod,
		IsActive:         false,
		DetailedInfo:     datatypes.JSON(`{"images":["/storage/platform/platform_asset.png"]}`),
	}
	if err := db.Create(&poisonedProduct).Error; err != nil {
		t.Fatalf("seed retention product: %v", err)
	}
	if err := db.Create(&models.ProductImage{
		ProductID: poisonedProduct.ID,
		ImageURL:  fmt.Sprintf("/storage/stores/%d/products/own_del.jpg", attackerStore.ID),
		SortOrder: 0,
	}).Error; err != nil {
		t.Fatalf("seed own product image: %v", err)
	}
	if err := db.Create(&models.ProductImage{
		ProductID: poisonedProduct.ID,
		ImageURL:  "/storage/platform/platform_asset.png",
		SortOrder: 1,
	}).Error; err != nil {
		t.Fatalf("seed platform product image: %v", err)
	}

	stats, err := services.ProcessItemRetentionCycle(db, cfg)
	if err != nil {
		t.Fatalf("ProcessItemRetentionCycle err=%v", err)
	}
	if stats == nil || stats.SoftDeleted < 1 {
		t.Fatalf("diharapkan minimal 1 item terproses fase 2, got %+v", stats)
	}
	if _, err := os.Stat(ownDelFile); !os.IsNotExist(err) {
		t.Fatalf("berkas produk sah milik toko sendiri (%s) seharusnya terhapus oleh retensi", ownDelFile)
	}
	for label, path := range map[string]string{
		"victimProdFile": victimProdFile,
		"platformFile":   platformFile,
		"privateFile":    privateFile,
	} {
		if _, err := os.Stat(path); err != nil {
			t.Fatalf("retensi menghapus berkas terlarang %s (%s): %v", label, path, err)
		}
	}
}

// TestP0_SSETicket_RejectedOutsideNotificationStream verifies POC-03 / AUDIT-HIGH-02:
// a valid SSE ticket must be rejected (401 SSE_TICKET_SCOPE_VIOLATION) on non-stream
// routes such as POST /api/categories and GET /api/auth/verify, while still working on
// GET /api/notifications/stream.
func TestP0_SSETicket_RejectedOutsideNotificationStream(t *testing.T) {
	db := newTestDB(t)
	prevDB := database.DB
	database.DB = db
	t.Cleanup(func() { database.DB = prevDB })
	cfg := testCfg()

	u := models.User{Name: "SSE Scope Merch", Email: "sse-scope-p0@catavor.test", Password: "x", PlatformRole: "merchant", TokenVersion: 1}
	if err := db.Create(&u).Error; err != nil {
		t.Fatalf("create user: %v", err)
	}
	st := models.Store{UserID: u.ID, Slug: "sse-scope-toko", StoreTitle: "SSE Scope Toko", Plan: "free"}
	if err := db.Create(&st).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}
	_, jti, exp, err := middleware.GenerateTokenWithOptions(&u, &st, cfg, middleware.TokenOptions{})
	if err != nil {
		t.Fatalf("GenerateTokenWithOptions: %v", err)
	}
	if err := db.Create(&models.UserSession{
		UserID:       u.ID,
		TokenID:      jti,
		IPAddress:    "127.0.0.1",
		DeviceName:   "P0 Test",
		DeviceType:   "desktop",
		LastActiveAt: time.Now().UTC(),
		ExpiresAt:    exp,
	}).Error; err != nil {
		t.Fatalf("create session: %v", err)
	}

	ticket, _, err := security.IssueSSETicketWithSession(u.ID, false, u.TokenVersion, jti)
	if err != nil {
		t.Fatalf("IssueSSETicketWithSession: %v", err)
	}

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	api := app.Group("/api", middleware.AuthRequired(cfg))
	api.Post("/categories", func(c *fiber.Ctx) error { return c.SendStatus(http.StatusCreated) })
	api.Get("/auth/verify", func(c *fiber.Ctx) error { return c.SendStatus(http.StatusOK) })
	api.Get("/notifications/stream", func(c *fiber.Ctx) error { return c.SendStatus(http.StatusOK) })

	for _, tc := range []struct {
		method string
		path   string
	}{
		{http.MethodPost, "/api/categories?ticket=" + ticket},
		{http.MethodGet, "/api/auth/verify?ticket=" + ticket},
	} {
		req := httptest.NewRequest(tc.method, tc.path, nil)
		resp, err := app.Test(req, -1)
		if err != nil {
			t.Fatalf("%s %s err=%v", tc.method, tc.path, err)
		}
		var body map[string]interface{}
		_ = json.NewDecoder(resp.Body).Decode(&body)
		_ = resp.Body.Close()
		if resp.StatusCode != http.StatusUnauthorized || body["code"] != "SSE_TICKET_SCOPE_VIOLATION" {
			t.Fatalf("%s %s status=%d body=%v, want 401 SSE_TICKET_SCOPE_VIOLATION", tc.method, tc.path, resp.StatusCode, body)
		}
	}

	// Valid GET /api/notifications/stream must still authenticate with the unconsumed ticket
	reqStream := httptest.NewRequest(http.MethodGet, "/api/notifications/stream?ticket="+ticket, nil)
	respStream, err := app.Test(reqStream, -1)
	if err != nil {
		t.Fatalf("GET /api/notifications/stream err=%v", err)
	}
	_ = respStream.Body.Close()
	if respStream.StatusCode != http.StatusOK {
		t.Fatalf("GET /api/notifications/stream status=%d, want 200", respStream.StatusCode)
	}
}

// TestP0_TicketsPing_ZeroTicketsNoScanError verifies POC-06 / AUDIT-HIGH-06:
// a merchant with 0 support tickets calling GET /api/support/tickets-ping must
// receive 200 OK without logging any SQL NULL scan error into time.Time.
func TestP0_TicketsPing_ZeroTicketsNoScanError(t *testing.T) {
	db := newTestDB(t)
	if err := db.AutoMigrate(&models.SupportTicket{}, &models.SupportMessage{}); err != nil {
		t.Fatalf("automigrate support tables: %v", err)
	}
	prevDB := database.DB
	database.DB = db
	t.Cleanup(func() { database.DB = prevDB })
	cfg := testCfg()

	u := models.User{Name: "Zero Ticket Merch", Email: "zero-ticket-p0@catavor.test", Password: "x", PlatformRole: "merchant"}
	if err := db.Create(&u).Error; err != nil {
		t.Fatalf("create user: %v", err)
	}
	st := models.Store{UserID: u.ID, Slug: "zero-ticket-toko", StoreTitle: "Zero Ticket Toko", Plan: "free"}
	if err := db.Create(&st).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}

	var logBuf bytes.Buffer
	prevLogger := log.Logger
	log.Logger = zerolog.New(&logBuf)
	t.Cleanup(func() { log.Logger = prevLogger })

	supH := NewSupportHandler(cfg, nil, db)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Get("/api/support/tickets-ping", func(c *fiber.Ctx) error {
		c.Locals("user", &u)
		c.Locals("store", &st)
		return supH.GetSupportTicketsPing(c)
	})

	resp, err := app.Test(httptest.NewRequest(http.MethodGet, "/api/support/tickets-ping?store_slug="+st.Slug, nil), -1)
	if err != nil {
		t.Fatalf("GET /api/support/tickets-ping err=%v", err)
	}
	var body map[string]interface{}
	_ = json.NewDecoder(resp.Body).Decode(&body)
	_ = resp.Body.Close()

	if resp.StatusCode != http.StatusOK || body["success"] != true {
		t.Fatalf("tickets-ping status=%d body=%v, want 200 success=true", resp.StatusCode, body)
	}
	if strings.Contains(logBuf.String(), "Failed to aggregate support ping metadata") || strings.Contains(logBuf.String(), "converting NULL") {
		t.Fatalf("tickets-ping mencatat error scan SQL NULL pada 0 tiket: %s", logBuf.String())
	}
}

// TestP0_NotificationMarkAsRead_ConcurrentPostgresNo23505 verifies AUDIT-HIGH-06:
// 20 concurrent MarkAsRead requests against real PostgreSQL 17 with partial unique
// indexes must all succeed with 200 OK (0 SQLSTATE 23505 errors) and leave 1 row.
func TestP0_NotificationMarkAsRead_ConcurrentPostgresNo23505(t *testing.T) {
	pgDB := openDisposablePostgres(t)
	prevDB := database.DB
	database.DB = pgDB
	t.Cleanup(func() { database.DB = prevDB })
	cfg := testCfg()

	u := models.User{Name: "Notif Race Merch", Email: "notif-race-p0@catavor.test", Password: "x", PlatformRole: "merchant"}
	if err := pgDB.Create(&u).Error; err != nil {
		t.Fatalf("create user: %v", err)
	}
	st := models.Store{
		UserID:     u.ID,
		Slug:       "notif-race-toko",
		StoreTitle: "Notif Race Toko",
		Plan:       "free",
		CreatedAt:  time.Now().UTC().Add(-1 * time.Hour),
	}
	if err := pgDB.Create(&st).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}

	notif := models.Notification{
		ID:         "notif_p0_race_test_001",
		TargetType: "all",
		Status:     "published",
		Title:      "Pengumuman Uji Konkurensi",
		Message:    "Uji upsert notification_reads atomik",
		Category:   "SISTEM",
		Type:       "info",
		CreatedAt:  time.Now().UTC(),
		UpdatedAt:  time.Now().UTC(),
	}
	if err := pgDB.Create(&notif).Error; err != nil {
		t.Fatalf("create notification: %v", err)
	}

	notifH := NewNotificationHandler(pgDB, cfg)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Put("/api/notifications/:id/read", func(c *fiber.Ctx) error {
		userCopy := u
		storeCopy := st
		c.Locals("user", &userCopy)
		c.Locals("store", &storeCopy)
		return notifH.MarkAsRead(c)
	})

	const workers = 20
	var wg sync.WaitGroup
	errs := make(chan string, workers)
	for i := 0; i < workers; i++ {
		wg.Add(1)
		go func(idx int) {
			defer wg.Done()
			req := httptest.NewRequest(http.MethodPut, "/api/notifications/"+notif.ID+"/read", nil)
			resp, err := app.Test(req, -1)
			if err != nil {
				errs <- fmt.Sprintf("worker %d err=%v", idx, err)
				return
			}
			_ = resp.Body.Close()
			if resp.StatusCode != http.StatusOK {
				errs <- fmt.Sprintf("worker %d status=%d", idx, resp.StatusCode)
			}
		}(i)
	}
	wg.Wait()
	close(errs)

	for msg := range errs {
		t.Fatalf("concurrent MarkAsRead gagal: %s", msg)
	}

	var count int64
	if err := pgDB.Model(&models.NotificationRead{}).
		Where("notification_id = ? AND store_id = ?", notif.ID, st.ID).
		Count(&count).Error; err != nil {
		t.Fatalf("count notification_reads: %v", err)
	}
	if count != 1 {
		t.Fatalf("jumlah baris notification_reads=%d, want 1", count)
	}
}

// TestP0_HealthReadiness_ProductionRedisFailureReturns503 verifies AUDIT-CRIT-03:
// /readyz must return HTTP 503 not_ready when APP_ENV is production/staging and Redis is degraded/unavailable.
func TestP0_HealthReadiness_ProductionRedisFailureReturns503(t *testing.T) {
	db := newTestDB(t)
	h := NewHealthHandler(db)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Get("/readyz", h.Readiness)

	mr, err := miniredis.Run()
	if err != nil {
		t.Fatalf("miniredis: %v", err)
	}
	rc := redis.NewClient(&redis.Options{
		Addr:        mr.Addr(),
		DialTimeout: 200 * time.Millisecond,
		ReadTimeout: 200 * time.Millisecond,
		MaxRetries:  0,
	})
	t.Cleanup(func() { _ = rc.Close() })
	restoreRedis := database.SetRedisClientForTesting(rc, true)
	t.Cleanup(restoreRedis)

	mr.Close()

	prevCfg := config.AppConfig
	config.AppConfig = &config.Config{AppEnv: "production"}
	t.Cleanup(func() { config.AppConfig = prevCfg })
	t.Setenv("APP_ENV", "production")

	resp, err := app.Test(httptest.NewRequest(http.MethodGet, "/readyz", nil), -1)
	if err != nil {
		t.Fatalf("GET /readyz err=%v", err)
	}
	var body map[string]interface{}
	_ = json.NewDecoder(resp.Body).Decode(&body)
	_ = resp.Body.Close()

	if resp.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("GET /readyz saat Redis degraded di production status=%d body=%v, want 503", resp.StatusCode, body)
	}
	if body["status"] != "not_ready" || body["redis"] != "degraded" {
		t.Fatalf("payload /readyz tidak sesuai: %v", body)
	}
}
