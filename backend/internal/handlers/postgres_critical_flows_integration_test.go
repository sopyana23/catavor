package handlers

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"catavor-backend/internal/database"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/alicebob/miniredis/v2"
	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
	"github.com/redis/go-redis/v9"
	"gorm.io/datatypes"
)

func TestProductStockSQL_PostgresJSONBAndVariants_DisposablePostgres(t *testing.T) {
	pgDB := openDisposablePostgres(t)
	cfg := testCfg()

	owner := models.User{Name: "Stock PG Merchant", Email: "stock-pg-merchant@catavor.test", PlatformRole: "merchant"}
	if err := pgDB.Create(&owner).Error; err != nil {
		t.Fatal(err)
	}
	store := models.Store{
		UserID:     owner.ID,
		Slug:       "stock-pg-store",
		StoreTitle: "Toko Stok PG",
		Plan:       "pro_business",
		PlanStatus: "active",
	}
	if err := pgDB.Create(&store).Error; err != nil {
		t.Fatal(err)
	}

	// 1. Variant-backed products: active sum=0 (out), active sum=3 (low), active sum=12 (in; inactive ignored).
	pVarOut := models.Product{StoreID: store.ID, Name: "PG-VAR-OUT", ProductType: "physical", Price: security.MoneyFromRupiah(10000), ConservationStatus: "available", IsActive: true}
	pVarLow := models.Product{StoreID: store.ID, Name: "PG-VAR-LOW", ProductType: "physical", Price: security.MoneyFromRupiah(10000), ConservationStatus: "available", IsActive: true}
	pVarIn := models.Product{StoreID: store.ID, Name: "PG-VAR-IN", ProductType: "physical", Price: security.MoneyFromRupiah(10000), ConservationStatus: "available", IsActive: true}

	// 2. JSONB-backed products: attributes.stock (decimal FLOOR), attributes.stock_qty, detailed_info.stock, non-numeric fallback.
	pAttrOut := models.Product{StoreID: store.ID, Name: "PG-ATTR-OUT", ProductType: "physical", Price: security.MoneyFromRupiah(10000), Attributes: datatypes.JSON(`{"stock":"0"}`), ConservationStatus: "available", IsActive: true}
	pAttrLow := models.Product{StoreID: store.ID, Name: "PG-ATTR-LOW", ProductType: "physical", Price: security.MoneyFromRupiah(10000), Attributes: datatypes.JSON(`{"stock":"4.9"}`), ConservationStatus: "available", IsActive: true}
	pAttrQtyIn := models.Product{StoreID: store.ID, Name: "PG-ATTRQTY-IN", ProductType: "physical", Price: security.MoneyFromRupiah(10000), Attributes: datatypes.JSON(`{"stock_qty":"20"}`), ConservationStatus: "available", IsActive: true}
	pDetailLow := models.Product{StoreID: store.ID, Name: "PG-DETAIL-LOW", ProductType: "physical", Price: security.MoneyFromRupiah(10000), DetailedInfo: datatypes.JSON(`{"stock":"2"}`), ConservationStatus: "available", IsActive: true}
	pStatusOut := models.Product{StoreID: store.ID, Name: "PG-STATUS-OUT", ProductType: "physical", Price: security.MoneyFromRupiah(10000), Attributes: datatypes.JSON(`{"stock":"kosong"}`), ConservationStatus: "sold_out", IsActive: true}
	pStatusLow := models.Product{StoreID: store.ID, Name: "PG-STATUS-LOW", ProductType: "physical", Price: security.MoneyFromRupiah(10000), ConservationStatus: "terbatas", IsActive: true}

	allProds := []*models.Product{&pVarOut, &pVarLow, &pVarIn, &pAttrOut, &pAttrLow, &pAttrQtyIn, &pDetailLow, &pStatusOut, &pStatusLow}
	for _, p := range allProds {
		if err := pgDB.Create(p).Error; err != nil {
			t.Fatalf("seed product %s: %v", p.Name, err)
		}
	}

	variants := []models.ProductVariant{
		{ProductID: pVarOut.ID, VariantName: "Active Zero", StockQty: 0, IsActive: true},
		{ProductID: pVarOut.ID, VariantName: "Inactive Ignored", StockQty: 99, IsActive: false},
		{ProductID: pVarLow.ID, VariantName: "Low A", StockQty: 1, IsActive: true},
		{ProductID: pVarLow.ID, VariantName: "Low B", StockQty: 2, IsActive: true},
		{ProductID: pVarIn.ID, VariantName: "In A", StockQty: 12, IsActive: true},
	}
	for i := range variants {
		wantInactive := !variants[i].IsActive
		if err := pgDB.Create(&variants[i]).Error; err != nil {
			t.Fatalf("seed variant %s: %v", variants[i].VariantName, err)
		}
		if wantInactive {
			if err := pgDB.Model(&variants[i]).Update("is_active", false).Error; err != nil {
				t.Fatalf("set variant inactive: %v", err)
			}
		}
	}

	// Verify PostgreSQL dialector branch directly on out_of_stock, low_stock, and in_stock SQL conditions.
	var outNames, lowNames, inNames []string
	if err := pgDB.Model(&models.Product{}).Where("store_id = ?", store.ID).Where(productOutOfStockCondition(pgDB)).Order("name ASC").Pluck("name", &outNames).Error; err != nil {
		t.Fatalf("PG productOutOfStockCondition failed: %v", err)
	}
	if err := pgDB.Model(&models.Product{}).Where("store_id = ?", store.ID).Where(productLowStockCondition(pgDB)).Order("name ASC").Pluck("name", &lowNames).Error; err != nil {
		t.Fatalf("PG productLowStockCondition failed: %v", err)
	}
	if err := pgDB.Model(&models.Product{}).Where("store_id = ?", store.ID).Where(productInStockCondition(pgDB)).Order("name ASC").Pluck("name", &inNames).Error; err != nil {
		t.Fatalf("PG productInStockCondition failed: %v", err)
	}

	wantOut := "PG-ATTR-OUT,PG-STATUS-OUT,PG-VAR-OUT"
	if got := strings.Join(outNames, ","); got != wantOut {
		t.Fatalf("PG out_of_stock products = %q, want %q", got, wantOut)
	}
	wantLow := "PG-ATTR-LOW,PG-DETAIL-LOW,PG-STATUS-LOW,PG-VAR-LOW"
	if got := strings.Join(lowNames, ","); got != wantLow {
		t.Fatalf("PG low_stock products = %q, want %q", got, wantLow)
	}
	if len(inNames) != 6 {
		t.Fatalf("PG in_stock products = %v (len=%d), want 6 non-out-of-stock products", inNames, len(inNames))
	}

	// Verify HTTP handler path (ProductHandler.GetProducts with ?stock=out_of_stock and ?stock=in_stock).
	ph := NewProductHandler(cfg, pgDB)
	app := fiber.New()
	app.Get("/products", func(c *fiber.Ctx) error {
		c.Locals("store", &store)
		c.Locals("store_id", store.ID)
		c.Locals("user", &owner)
		return ph.Index(c)
	})

	respOut, bodyOut := doHardeningReq(t, app, http.MethodGet, "/products?stock=out_of_stock&limit=20", "", nil)
	if respOut.StatusCode != http.StatusOK || !strings.Contains(bodyOut, "PG-VAR-OUT") || !strings.Contains(bodyOut, "PG-ATTR-OUT") || strings.Contains(bodyOut, "PG-VAR-IN") {
		t.Fatalf("GET /products?stock=out_of_stock = (%d, %s)", respOut.StatusCode, bodyOut)
	}
	respIn, bodyIn := doHardeningReq(t, app, http.MethodGet, "/products?stock=in_stock&limit=20", "", nil)
	if respIn.StatusCode != http.StatusOK || !strings.Contains(bodyIn, "PG-VAR-IN") || !strings.Contains(bodyIn, "PG-ATTRQTY-IN") || strings.Contains(bodyIn, "PG-VAR-OUT") {
		t.Fatalf("GET /products?stock=in_stock = (%d, %s)", respIn.StatusCode, bodyIn)
	}
}

func TestDeleteAccount_FullRetentionMFAConcurrency_DisposablePostgres(t *testing.T) {
	pgDB := openDisposablePostgres(t)
	cfg := testCfg()
	cfg.StorageDriver = "local"
	cfg.StorageLocalRoot = t.TempDir()
	cfg.StoragePrivateRoot = t.TempDir()
	h := NewAuthHandler(cfg, pgDB)

	// Phase 1: Full account deletion with MFA FK RESTRICT tables populated (mfa_auth_completions,
	// mfa_challenge_failures, mfa_account_lockouts), subscription + ad orders retained, policy
	// agreements preserved with NULL IDs, email_jobs/OTPs/notifications cleaned, and physical files removed.
	t.Run("full_mfa_fk_restrict_and_order_retention", func(t *testing.T) {
		email := "pg-full-del-mfa@catavor.test"
		t.Cleanup(func() { database.ResetLoginFailures(email) })

		user := &models.User{
			Name:              "Full MFA Delete Merchant",
			Email:             email,
			PlatformRole:      "merchant",
			HasCustomPassword: true,
		}
		if err := user.SetPassword("RahasiaSuper123!"); err != nil {
			t.Fatal(err)
		}
		mustCreate(t, pgDB, user)
		mfaSecret, _ := w5EnrollUserMFA(t, pgDB, cfg, user)

		store := &models.Store{
			UserID:     user.ID,
			Slug:       "pg-full-del-store",
			StoreTitle: "PG Full Del Store",
			Plan:       "pro_starter",
		}
		mustCreate(t, pgDB, store)

		// Create physical media file under StorageLocalRoot/stores/<id>/sample.txt to confirm post-commit cleanup.
		storeMediaDir := filepath.Join(cfg.StorageLocalRoot, "stores", fmt.Sprintf("%d", store.ID))
		if err := os.MkdirAll(storeMediaDir, 0o755); err != nil {
			t.Fatal(err)
		}
		sampleFile := filepath.Join(storeMediaDir, "sample.txt")
		if err := os.WriteFile(sampleFile, []byte("delete-me"), 0o600); err != nil {
			t.Fatal(err)
		}

		// Populate durable session + ALL 3 MFA ledger tables (including FK RESTRICT mfa_auth_completions.session_id).
		now := time.Now().UTC()
		_, sessJTI, sessExp, err := middleware.GenerateTokenWithOptions(user, store, cfg, middleware.TokenOptions{
			MFAVerified:       true,
			AuthAt:            now,
			AbsoluteExpiresAt: now.Add(7 * 24 * time.Hour),
		})
		if err != nil {
			t.Fatal(err)
		}
		sess, err := services.CreateDurableUserSession(pgDB, user.ID, sessJTI, sessExp, "127.0.0.1", "pg-full-del")
		if err != nil {
			t.Fatal(err)
		}
		mustCreate(t, pgDB, &models.MFAAuthCompletion{
			Purpose:    "login",
			TokenJTI:   "jti-mfa-comp-pg-del-1",
			UserID:     user.ID,
			FactorType: "totp",
			SessionID:  sess.ID,
			PayloadEnc: "ciphertext-dummy",
			Status:     "redis_committed",
			CreatedAt:  now,
			UpdatedAt:  now,
			ExpiresAt:  now.Add(time.Hour),
		})
		mustCreate(t, pgDB, &models.MFAChallengeFailure{
			TokenJTI:        "jti-mfa-fail-pg-del-1",
			LeaseGeneration: 1,
			UserID:          user.ID,
			CreatedAt:       now,
		})
		mustCreate(t, pgDB, &models.MFAAccountLockout{
			UserID:          user.ID,
			FailedAttempts:  1,
			WindowStartedAt: now,
			UpdatedAt:       now,
		})

		// Seed subscription order, ad slot + campaign + ad order, policy agreement, email job, OTP, notification.
		mustCreate(t, pgDB, &models.SubscriptionOrder{
			StoreID:        store.ID,
			UserID:         user.ID,
			OrderNumber:    "INV-DELACC-SUB-01",
			Type:           "initial",
			PlanCode:       "pro_starter",
			OriginalAmount: security.MoneyFromRupiah(99000),
			FinalAmount:    security.MoneyFromRupiah(99000),
			PaymentMethod:  "qris",
			PaymentMode:    "manual_qris",
			PaymentStatus:  "paid",
		})
		slot := models.AdSlot{SlotCode: "delacc_slot_pg", Name: "DelAcc Slot", TargetEntity: "store", PricingModel: "flat_daily", DefaultRatePerDay: security.MoneyFromRupiah(15000), IsActive: true}
		mustCreate(t, pgDB, &slot)
		camp := models.AdCampaign{
			CampaignCode:  "CAMP-DELACC-01",
			StoreID:       store.ID,
			AdSlotID:      slot.ID,
			TargetType:    "store",
			TargetStoreID: &store.ID,
			TargetID:      uint64(store.ID),
			CampaignName:  "DelAcc Camp",
			StartAt:       now,
			EndAt:         now.Add(48 * time.Hour),
			Status:        "active",
			PricingModel:  "flat_daily",
			BudgetAmount:  security.MoneyFromRupiah(30000),
		}
		mustCreate(t, pgDB, &camp)
		mustCreate(t, pgDB, &models.AdOrder{
			OrderNumber:          "INV-DELACC-AD-01",
			CampaignID:           camp.ID,
			StoreID:              store.ID,
			UserID:               user.ID,
			SlotNameSnapshot:     slot.Name,
			PricingModelSnapshot: "flat_daily",
			DurationDays:         2,
			OriginalAmount:       security.MoneyFromRupiah(30000),
			FinalAmount:          security.MoneyFromRupiah(30000),
			PaymentMethod:        "qris",
			PaymentMode:          "manual_qris",
			PaymentStatus:        "paid",
		})
		agreement := models.UserPolicyAgreement{
			UserID:        &user.ID,
			StoreID:       &store.ID,
			PolicyType:    "privacy",
			PolicyVersion: "v2.0",
			AgreedContext: "registration",
			AgreedAt:      now,
		}
		mustCreate(t, pgDB, &agreement)
		mustCreate(t, pgDB, &models.EmailJob{
			ID:             "ej-delacc-pg-1",
			RecipientEmail: email,
			Subject:        "Welcome",
			BodyHTML:       "<p>hi</p>",
			Status:         "pending",
		})
		mustCreate(t, pgDB, &models.EmailVerificationOTP{
			Email:     email,
			OTPHash:   "hash-delacc-1",
			Purpose:   "registration",
			ExpiresAt: now.Add(time.Hour),
		})
		mustCreate(t, pgDB, &models.Notification{
			ID:         "notif-delacc-pg-1",
			TargetType: "single_user",
			TargetID:   user.ID,
			Title:      "Personal Notice",
			Message:    "Hello",
			Type:       "info",
			Category:   "SISTEM",
			Status:     "published",
		})

		totpCode, err := security.GenerateTOTPCode(mfaSecret, security.TOTPStepAt(now))
		if err != nil {
			t.Fatal(err)
		}

		app := fiber.New()
		app.Delete("/account", func(c *fiber.Ctx) error {
			c.Locals("user", user)
			c.Locals("claims", &middleware.JWTClaims{
				UserID:            user.ID,
				StoreID:           store.ID,
				StoreSlug:         store.Slug,
				MfaVerified:       true,
				AuthAt:            jwt.NewNumericDate(now),
				AbsoluteExpiresAt: jwt.NewNumericDate(now.Add(7 * 24 * time.Hour)),
				RegisteredClaims:  jwt.RegisteredClaims{ID: sessJTI, ExpiresAt: jwt.NewNumericDate(sessExp)},
			})
			return h.DeleteAccount(c)
		})

		st, body := w5Req(t, app, http.MethodDelete, "/account", fmt.Sprintf(`{
			"confirm_phrase":"HAPUS AKUN SAYA",
			"password":"RahasiaSuper123!",
			"mfa_code":"%s"
		}`, totpCode), nil)
		if st != http.StatusOK || !strings.Contains(body, `"success":true`) {
			t.Fatalf("full PG DeleteAccount expected 200 success, got (%d, %s)", st, body)
		}

		// Verify retained snapshots (subscription + advertising), nullified policy agreement,
		// cleared MFA/email/OTP/notification/user records, activity log, and physical file removal.
		var retainedCnt, mfaCompCnt, mfaFailCnt, mfaLockCnt, emailCnt, otpCnt, notifCnt, actCnt int64
		pgDB.Table("retained_store_orders").Where("former_store_id = ?", store.ID).Count(&retainedCnt)
		pgDB.Model(&models.MFAAuthCompletion{}).Where("user_id = ?", user.ID).Count(&mfaCompCnt)
		pgDB.Model(&models.MFAChallengeFailure{}).Where("user_id = ?", user.ID).Count(&mfaFailCnt)
		pgDB.Model(&models.MFAAccountLockout{}).Where("user_id = ?", user.ID).Count(&mfaLockCnt)
		pgDB.Model(&models.EmailJob{}).Where("LOWER(recipient_email) = LOWER(?)", email).Count(&emailCnt)
		pgDB.Model(&models.EmailVerificationOTP{}).Where("LOWER(email) = LOWER(?)", email).Count(&otpCnt)
		pgDB.Model(&models.Notification{}).Where("id = ?", "notif-delacc-pg-1").Count(&notifCnt)
		pgDB.Model(&models.ActivityLog{}).Where("action = ? AND entity_title = ?", "account.delete", email).Count(&actCnt)

		if retainedCnt != 2 {
			t.Fatalf("retained_store_orders = %d, want 2", retainedCnt)
		}
		if mfaCompCnt != 0 || mfaFailCnt != 0 || mfaLockCnt != 0 {
			t.Fatalf("MFA ledgers not cleaned: comp=%d fail=%d lock=%d", mfaCompCnt, mfaFailCnt, mfaLockCnt)
		}
		if emailCnt != 0 || otpCnt != 0 || notifCnt != 0 {
			t.Fatalf("user side-tables not cleaned: email=%d otp=%d notif=%d", emailCnt, otpCnt, notifCnt)
		}
		if actCnt != 1 {
			t.Fatalf("account.delete activity log count = %d, want 1", actCnt)
		}
		var reloadedAgree models.UserPolicyAgreement
		if err := pgDB.First(&reloadedAgree, agreement.ID).Error; err != nil || reloadedAgree.UserID != nil || reloadedAgree.StoreID != nil {
			t.Fatalf("policy agreement = (%+v, err=%v), want preserved with user_id=nil & store_id=nil", reloadedAgree, err)
		}
		if _, statErr := os.Stat(sampleFile); !os.IsNotExist(statErr) {
			t.Fatalf("expected physical store file %s removed post-commit, statErr=%v", sampleFile, statErr)
		}
	})

	// Phase 2: Concurrent double-DeleteAccount race on PG 17 -> at most 1 succeeds (200), zero duplicate snapshots.
	t.Run("concurrent_double_delete_account_allows_only_one", func(t *testing.T) {
		oauthUser := &models.User{
			Name:              "OAuth Race Delete",
			Email:             "pg-oauth-race-del@catavor.test",
			PlatformRole:      "merchant",
			HasCustomPassword: false,
		}
		mustCreate(t, pgDB, oauthUser)
		st := &models.Store{UserID: oauthUser.ID, Slug: "pg-oauth-race-store", StoreTitle: "OAuth Race Store"}
		mustCreate(t, pgDB, st)
		mustCreate(t, pgDB, &models.SubscriptionOrder{
			StoreID:        st.ID,
			UserID:         oauthUser.ID,
			OrderNumber:    "INV-RACE-DEL-01",
			Type:           "initial",
			PlanCode:       "pro_starter",
			OriginalAmount: security.MoneyFromRupiah(99000),
			FinalAmount:    security.MoneyFromRupiah(99000),
			PaymentMethod:  "qris",
			PaymentMode:    "manual_qris",
			PaymentStatus:  "paid",
		})

		now := time.Now().UTC()
		app := fiber.New()
		app.Delete("/account", func(c *fiber.Ctx) error {
			uCopy := *oauthUser
			c.Locals("user", &uCopy)
			c.Locals("claims", &middleware.JWTClaims{
				UserID:            oauthUser.ID,
				StoreID:           st.ID,
				AuthAt:            jwt.NewNumericDate(now),
				AbsoluteExpiresAt: jwt.NewNumericDate(now.Add(24 * time.Hour)),
			})
			return h.DeleteAccount(c)
		})

		startGate := make(chan struct{})
		var wg sync.WaitGroup
		var okCount, errCount int32
		for i := 0; i < 2; i++ {
			// Both requests must reach the transaction, not fail SSO or replay checks.
			token, _, err := IssueGoogleReauthToken(cfg, oauthUser)
			if err != nil {
				t.Fatal(err)
			}
			body := fmt.Sprintf(`{"confirm_phrase":"HAPUS AKUN SAYA","google_reauth_token":%q}`, token)
			wg.Add(1)
			go func() {
				defer wg.Done()
				<-startGate
				status, _ := w5Req(t, app, http.MethodDelete, "/account", body, nil)
				if status == http.StatusUnauthorized {
					t.Error("concurrent DeleteAccount rejected before transaction")
				}
				if status == http.StatusOK {
					atomic.AddInt32(&okCount, 1)
				} else {
					atomic.AddInt32(&errCount, 1)
				}
			}()
		}
		close(startGate)
		wg.Wait()

		if okCount != 1 || errCount != 1 {
			t.Fatalf("concurrent double-DeleteAccount: ok=%d err=%d, want exactly 1 ok and 1 rejected", okCount, errCount)
		}
		var retainedCnt int64
		pgDB.Table("retained_store_orders").Where("former_store_id = ?", st.ID).Count(&retainedCnt)
		if retainedCnt != 1 {
			t.Fatalf("retained_store_orders after concurrent double delete = %d, want exactly 1", retainedCnt)
		}
	})
}

func TestSupportIdempotency_RedisSetNXAndFallback(t *testing.T) {
	ctx := context.Background()

	// 1. Redis-backed SetNX flow via miniredis.
	mr := miniredis.RunT(t)
	rClient := redis.NewClient(&redis.Options{Addr: mr.Addr()})
	restoreRedis := database.SetRedisClientForTesting(rClient, true)
	t.Cleanup(func() {
		restoreRedis()
		_ = rClient.Close()
	})

	// Empty key -> no-op.
	if cached, inFlight, key := acquireSupportIdempotency(ctx, "create_ticket", 42, "   "); cached != nil || inFlight || key != "" {
		t.Fatalf("empty key = (%+v, %v, %q), want (nil, false, '')", cached, inFlight, key)
	}
	completeSupportIdempotency(ctx, "", 200, map[string]string{"ok": "1"})
	releaseSupportIdempotency(ctx, "")

	// First acquire wins SetNX slot.
	cached, inFlight, cacheKey := acquireSupportIdempotency(ctx, "create_ticket", 42, "idem-redis-001")
	if cached != nil || inFlight || cacheKey == "" {
		t.Fatalf("first Redis acquire = (%+v, %v, %q), want (nil, false, non-empty)", cached, inFlight, cacheKey)
	}

	// Second concurrent acquire while in-flight -> inFlight=true.
	cached2, inFlight2, _ := acquireSupportIdempotency(ctx, "create_ticket", 42, "idem-redis-001")
	if cached2 != nil || !inFlight2 {
		t.Fatalf("second Redis acquire during in-flight = (%+v, %v), want (nil, true)", cached2, inFlight2)
	}

	// Complete stores serialized response in Redis -> third acquire replays cached entry.
	completeSupportIdempotency(ctx, cacheKey, http.StatusCreated, map[string]interface{}{"success": true, "ticket": "TKT-IDEM-1"})
	cached3, inFlight3, _ := acquireSupportIdempotency(ctx, "create_ticket", 42, "idem-redis-001")
	if cached3 == nil || inFlight3 || cached3.StatusCode != http.StatusCreated || !strings.Contains(string(cached3.Body), "TKT-IDEM-1") {
		t.Fatalf("replayed Redis entry = (%+v, %v), want 201 with TKT-IDEM-1", cached3, inFlight3)
	}

	// Corrupt Redis payload falls back to safe inFlight=true (never duplicates write).
	_ = mr.Set(cacheKey, "{corrupt-json")
	if cBad, inflightBad, _ := acquireSupportIdempotency(ctx, "create_ticket", 42, "idem-redis-001"); cBad != nil || !inflightBad {
		t.Fatalf("corrupt Redis payload = (%+v, %v), want (nil, true)", cBad, inflightBad)
	}

	// Release deletes Redis key -> fresh acquire succeeds again.
	releaseSupportIdempotency(ctx, cacheKey)
	cached4, inFlight4, _ := acquireSupportIdempotency(ctx, "create_ticket", 42, "idem-redis-001")
	if cached4 != nil || inFlight4 {
		t.Fatalf("acquire after Redis release = (%+v, %v), want (nil, false)", cached4, inFlight4)
	}
	// Unmarshalable payload in completeSupportIdempotency safely releases lock.
	completeSupportIdempotency(ctx, cacheKey, http.StatusOK, make(chan int))
	if mr.Exists(cacheKey) {
		t.Fatal("expected cacheKey released when payload json.Marshal fails")
	}

	// 2. In-memory fallback expiry sweep when Redis is unavailable.
	restoreOff := database.SetRedisClientForTesting(nil, false)
	t.Cleanup(restoreOff)

	supportIdemMu.Lock()
	supportIdemStore["support:idem:expired_test"] = supportIdempotencyEntry{
		InFlight:   false,
		StatusCode: 200,
		Body:       json.RawMessage(`{"expired":true}`),
		ExpiresAt:  time.Now().UTC().Add(-time.Minute),
	}
	supportIdemMu.Unlock()

	_, _, memKey := acquireSupportIdempotency(ctx, "create_ticket", 43, "idem-mem-001")
	if memKey == "" {
		t.Fatal("expected non-empty memory cacheKey")
	}
	supportIdemMu.Lock()
	_, expiredStillThere := supportIdemStore["support:idem:expired_test"]
	delete(supportIdemStore, memKey)
	supportIdemMu.Unlock()
	if expiredStillThere {
		t.Fatal("expected expired in-memory idempotency entry swept")
	}
}
