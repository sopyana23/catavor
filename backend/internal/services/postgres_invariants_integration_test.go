package services

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/alicebob/miniredis/v2"
	"github.com/redis/go-redis/v9"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

func TestCouponConcurrencyAndLegacySync_DisposablePostgres(t *testing.T) {
	pgDB := openServicesDisposablePostgres(t)

	owner := models.User{Name: "Coupon PG Owner", Email: "coupon-pg-owner@catavor.test", PlatformRole: "merchant"}
	if err := pgDB.Create(&owner).Error; err != nil {
		t.Fatalf("seed owner: %v", err)
	}
	store := models.Store{UserID: owner.ID, Slug: "coupon-pg-store", StoreTitle: "Toko Kupon PG"}
	if err := pgDB.Create(&store).Error; err != nil {
		t.Fatalf("seed store: %v", err)
	}

	// Phase 1: Regression for PostgreSQL SQLSTATE 25P02 aborted transaction during concurrent
	// legacy settings.master_coupons migration inside ValidateAndReserveCouponForPlanInTx.
	t.Run("concurrent_legacy_sync_and_global_quota_cap", func(t *testing.T) {
		legacyPayload := `[{"code":"RACELEG3","label":"Legacy Race Coupon","type":"discount","discount":25000,"usage_limit":3,"used_count":0,"max_uses_per_store":0,"is_active":true}]`
		if err := pgDB.Exec(
			`INSERT INTO settings (key, value, updated_at) VALUES ('master_coupons', ?, NOW())
			 ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
			legacyPayload,
		).Error; err != nil {
			t.Fatalf("seed legacy master_coupons setting: %v", err)
		}

		const workers = 8
		startGate := make(chan struct{})
		var wg sync.WaitGroup
		var wins int32
		var unexpectedErrs sync.Map

		for i := 0; i < workers; i++ {
			wg.Add(1)
			go func(idx int) {
				defer wg.Done()
				<-startGate
				err := pgDB.Transaction(func(tx *gorm.DB) error {
					_, disc, fin, red, err := ValidateAndReserveCouponForPlanInTx(
						tx, "RACELEG3", store.ID, owner.ID, nil, "pro_starter", security.MoneyFromRupiah(100000),
					)
					if err != nil {
						return err
					}
					if disc != security.MoneyFromRupiah(25000) || fin != security.MoneyFromRupiah(75000) || red == nil || red.ID == 0 {
						return fmt.Errorf("unexpected discount/final/redemption: %v / %v / %+v", disc, fin, red)
					}
					return nil
				})
				if err == nil {
					atomic.AddInt32(&wins, 1)
				} else if !strings.Contains(err.Error(), "habis") {
					// Must never fail with "tidak ditemukan" or SQLSTATE 25P02 aborted transaction.
					unexpectedErrs.Store(idx, err.Error())
				}
			}(i)
		}
		close(startGate)
		wg.Wait()

		unexpectedErrs.Range(func(k, v interface{}) bool {
			t.Errorf("worker %v got unexpected error (possible 25P02/23505 race): %v", k, v)
			return true
		})
		if wins != 3 {
			t.Fatalf("concurrent global quota wins = %d, want exactly 3", wins)
		}

		var coupon models.Coupon
		if err := pgDB.Where("code = ?", "RACELEG3").First(&coupon).Error; err != nil {
			t.Fatalf("query migrated coupon: %v", err)
		}
		if coupon.UsedCount != 3 {
			t.Fatalf("coupons.used_count = %d, want 3", coupon.UsedCount)
		}
		var redCount int64
		if err := pgDB.Model(&models.CouponRedemption{}).Where("coupon_id = ? AND status = ?", coupon.ID, "reserved").Count(&redCount).Error; err != nil {
			t.Fatalf("count redemptions: %v", err)
		}
		if redCount != 3 {
			t.Fatalf("reserved coupon_redemptions = %d, want 3", redCount)
		}
	})

	// Phase 2: Per-store cap concurrency + AttachOrder -> Commit -> Idempotent double Release.
	t.Run("per_store_cap_and_commit_release_idempotency", func(t *testing.T) {
		coupon := models.Coupon{
			Code:            "STOREONCEPG",
			Label:           "Sekali Per Toko PG",
			Type:            "discount",
			Discount:        security.MoneyFromRupiah(40000),
			UsageLimit:      10,
			UsedCount:       0,
			MaxUsesPerStore: 1,
			IsActive:        true,
		}
		if err := pgDB.Create(&coupon).Error; err != nil {
			t.Fatalf("seed STOREONCEPG: %v", err)
		}

		const workers = 6
		startGate := make(chan struct{})
		var wg sync.WaitGroup
		var wins int32
		var wonRedemptionID uint64
		for i := 0; i < workers; i++ {
			wg.Add(1)
			go func() {
				defer wg.Done()
				<-startGate
				err := pgDB.Transaction(func(tx *gorm.DB) error {
					_, _, _, red, err := ValidateAndReserveCouponForPlanInTx(
						tx, "STOREONCEPG", store.ID, owner.ID, nil, "pro_starter", security.MoneyFromRupiah(150000),
					)
					if err != nil {
						return err
					}
					atomic.StoreUint64(&wonRedemptionID, uint64(red.ID))
					return nil
				})
				if err == nil {
					atomic.AddInt32(&wins, 1)
				}
			}()
		}
		close(startGate)
		wg.Wait()

		if wins != 1 || wonRedemptionID == 0 {
			t.Fatalf("per-store concurrent wins = %d (redemption=%d), want exactly 1", wins, wonRedemptionID)
		}

		order := models.SubscriptionOrder{
			StoreID:        store.ID,
			UserID:         owner.ID,
			OrderNumber:    "INV-COUPON-PG-01",
			Type:           "initial",
			PlanCode:       "pro_starter",
			OriginalAmount: security.MoneyFromRupiah(150000),
			DiscountAmount: security.MoneyFromRupiah(40000),
			FinalAmount:    security.MoneyFromRupiah(110000),
			CouponCode:     "STOREONCEPG",
			PaymentMethod:  "qris",
			PaymentMode:    "manual_qris",
			PaymentStatus:  "pending_verification",
		}
		if err := pgDB.Create(&order).Error; err != nil {
			t.Fatalf("seed order: %v", err)
		}

		// Attach + Commit inside PostgreSQL transaction.
		if err := pgDB.Transaction(func(tx *gorm.DB) error {
			if err := AttachOrderToCouponRedemptionInTx(tx, uint(wonRedemptionID), order.ID, store.ID); err != nil {
				return err
			}
			return CommitCouponRedemptionInTx(tx, order.ID)
		}); err != nil {
			t.Fatalf("attach/commit redemption: %v", err)
		}

		var red models.CouponRedemption
		if err := pgDB.First(&red, uint(wonRedemptionID)).Error; err != nil {
			t.Fatalf("reload redemption: %v", err)
		}
		if red.Status != "committed" || red.OrderID == nil || *red.OrderID != order.ID {
			t.Fatalf("redemption after commit = %+v, want committed with order_id=%d", red, order.ID)
		}

		// Idempotent double release: calling ReleaseCouponRedemptionInTx twice must decrement used_count ONCE.
		for attempt := 1; attempt <= 2; attempt++ {
			if err := pgDB.Transaction(func(tx *gorm.DB) error {
				return ReleaseCouponRedemptionInTx(tx, order.ID, "STOREONCEPG")
			}); err != nil {
				t.Fatalf("release attempt %d failed: %v", attempt, err)
			}
		}

		var reloadedCoupon models.Coupon
		if err := pgDB.First(&reloadedCoupon, coupon.ID).Error; err != nil {
			t.Fatalf("reload coupon: %v", err)
		}
		if reloadedCoupon.UsedCount != 0 {
			t.Fatalf("used_count after idempotent double release = %d, want 0", reloadedCoupon.UsedCount)
		}
		if err := pgDB.First(&red, uint(wonRedemptionID)).Error; err != nil {
			t.Fatalf("reload released redemption: %v", err)
		}
		if red.Status != "released" || red.ReleasedAt == nil {
			t.Fatalf("redemption after release = %+v, want released with non-nil released_at", red)
		}

		// Direct IncrementCouponUsage quota guard + DecrementCouponUsageInTx fallback.
		capCoupon := models.Coupon{
			Code:       "CAP1PG",
			Label:      "Cap Satu",
			Type:       "discount",
			Discount:   security.MoneyFromRupiah(10000),
			UsageLimit: 1,
			IsActive:   true,
		}
		if err := pgDB.Create(&capCoupon).Error; err != nil {
			t.Fatalf("seed CAP1PG: %v", err)
		}
		if err := IncrementCouponUsage(pgDB, "CAP1PG"); err != nil {
			t.Fatalf("first IncrementCouponUsage: %v", err)
		}
		if err := IncrementCouponUsage(pgDB, "CAP1PG"); err == nil || !strings.Contains(err.Error(), "habis") {
			t.Fatalf("second IncrementCouponUsage expected quota error, got %v", err)
		}
		if err := pgDB.Transaction(func(tx *gorm.DB) error {
			return DecrementCouponUsageInTx(tx, "CAP1PG")
		}); err != nil {
			t.Fatalf("DecrementCouponUsageInTx: %v", err)
		}
		if err := pgDB.First(&capCoupon, capCoupon.ID).Error; err != nil {
			t.Fatal(err)
		}
		if capCoupon.UsedCount != 0 {
			t.Fatalf("CAP1PG used_count after decrement = %d, want 0", capCoupon.UsedCount)
		}
	})

	// Nil/zero defensive no-ops for helper coverage.
	if err := AttachOrderToCouponRedemptionInTx(nil, 1, 1, 1); err != nil {
		t.Fatalf("nil tx AttachOrder = %v", err)
	}
	if err := CommitCouponRedemptionInTx(nil, 1); err != nil {
		t.Fatalf("nil tx Commit = %v", err)
	}
	if err := ReleaseCouponRedemptionInTx(nil, 1, "X"); err != nil {
		t.Fatalf("nil tx Release = %v", err)
	}
	if err := IncrementCouponUsage(nil, "X"); err != nil {
		t.Fatalf("nil db Increment = %v", err)
	}
	if err := DecrementCouponUsageInTx(nil, "X"); err != nil {
		t.Fatalf("nil tx Decrement = %v", err)
	}
}

func TestStoreDeletionAndRetentionLifecycle_DisposablePostgres(t *testing.T) {
	pgDB := openServicesDisposablePostgres(t)

	ownerA := models.User{Name: "Owner A PG", Email: "owner-a-del@catavor.test", PlatformRole: "merchant"}
	ownerB := models.User{Name: "Owner B PG", Email: "owner-b-del@catavor.test", PlatformRole: "merchant"}
	if err := pgDB.Create(&ownerA).Error; err != nil {
		t.Fatal(err)
	}
	if err := pgDB.Create(&ownerB).Error; err != nil {
		t.Fatal(err)
	}
	storeA := models.Store{UserID: ownerA.ID, Slug: "pg-del-store-a", StoreTitle: "Store A PG"}
	storeB := models.Store{UserID: ownerB.ID, Slug: "pg-del-store-b", StoreTitle: "Store B PG"}
	if err := pgDB.Create(&storeA).Error; err != nil {
		t.Fatal(err)
	}
	if err := pgDB.Create(&storeB).Error; err != nil {
		t.Fatal(err)
	}

	catA := models.Category{StoreID: storeA.ID, Name: "Kategori A", Slug: "kategori-a", ProductType: "physical"}
	if err := pgDB.Create(&catA).Error; err != nil {
		t.Fatal(err)
	}
	prodA := models.Product{
		StoreID:     storeA.ID,
		CategoryID:  &catA.ID,
		Name:        "Produk Store A",
		ProductType: "physical",
		Price:       security.MoneyFromRupiah(75000),
		IsActive:    true,
	}
	if err := pgDB.Create(&prodA).Error; err != nil {
		t.Fatal(err)
	}

	subOrder := models.SubscriptionOrder{
		StoreID:        storeA.ID,
		UserID:         ownerA.ID,
		OrderNumber:    "INV-SUB-RET-A1",
		Type:           "initial",
		PlanCode:       "pro_starter",
		OriginalAmount: security.MoneyFromRupiah(99000),
		FinalAmount:    security.MoneyFromRupiah(99000),
		PaymentMethod:  "qris",
		PaymentMode:    "manual_qris",
		PaymentStatus:  "paid",
	}
	if err := pgDB.Create(&subOrder).Error; err != nil {
		t.Fatal(err)
	}

	coupon := models.Coupon{Code: "RETPG1", Label: "Ret Coupon", Type: "discount", Discount: security.MoneyFromRupiah(10000), IsActive: true}
	if err := pgDB.Create(&coupon).Error; err != nil {
		t.Fatal(err)
	}
	redemption := models.CouponRedemption{
		CouponID: coupon.ID,
		StoreID:  &storeA.ID,
		UserID:   &ownerA.ID,
		OrderID:  &subOrder.ID,
		Status:   "committed",
	}
	if err := pgDB.Create(&redemption).Error; err != nil {
		t.Fatal(err)
	}

	slot := models.AdSlot{
		SlotCode:          "pg_del_slot_hero",
		Name:              "Hero Slot PG",
		TargetEntity:      "mixed",
		PricingModel:      "flat_daily",
		DefaultRatePerDay: security.MoneyFromRupiah(20000),
		IsActive:          true,
	}
	if err := pgDB.Create(&slot).Error; err != nil {
		t.Fatal(err)
	}
	now := time.Now().UTC()
	ownCamp := models.AdCampaign{
		CampaignCode:  "CAMP-OWN-A1",
		StoreID:       storeA.ID,
		AdSlotID:      slot.ID,
		TargetType:    "store",
		TargetStoreID: &storeA.ID,
		TargetID:      uint64(storeA.ID),
		CampaignName:  "Own Campaign A1",
		StartAt:       now,
		EndAt:         now.Add(7 * 24 * time.Hour),
		Status:        "active",
		PricingModel:  "flat_daily",
		BudgetAmount:  security.MoneyFromRupiah(140000),
	}
	if err := pgDB.Create(&ownCamp).Error; err != nil {
		t.Fatal(err)
	}
	adOrder := models.AdOrder{
		OrderNumber:          "INV-AD-RET-A1",
		CampaignID:           ownCamp.ID,
		StoreID:              storeA.ID,
		UserID:               ownerA.ID,
		SlotNameSnapshot:     slot.Name,
		PricingModelSnapshot: "flat_daily",
		DurationDays:         7,
		OriginalAmount:       security.MoneyFromRupiah(140000),
		FinalAmount:          security.MoneyFromRupiah(140000),
		PaymentMethod:        "qris",
		PaymentMode:          "manual_qris",
		PaymentStatus:        "paid",
	}
	if err := pgDB.Create(&adOrder).Error; err != nil {
		t.Fatal(err)
	}

	// Cross-tenant campaign owned by Store B targeting Store A's product.
	foreignCamp := models.AdCampaign{
		CampaignCode:    "CAMP-FOREIGN-B1",
		StoreID:         storeB.ID,
		AdSlotID:        slot.ID,
		TargetType:      "product",
		TargetProductID: &prodA.ID,
		TargetID:        uint64(prodA.ID),
		CampaignName:    "Foreign Campaign B Targeting A",
		StartAt:         now,
		EndAt:           now.Add(7 * 24 * time.Hour),
		Status:          "active",
		PricingModel:    "flat_daily",
		BudgetAmount:    security.MoneyFromRupiah(50000),
	}
	if err := pgDB.Create(&foreignCamp).Error; err != nil {
		t.Fatal(err)
	}

	ticket := models.SupportTicket{
		TicketNumber: "TKT-RET-PG-A1",
		StoreID:      &storeA.ID,
		UserID:       ownerA.ID,
		Subject:      "Ticket Retain Store Null",
		Category:     "billing",
		Status:       "open",
	}
	if err := pgDB.Create(&ticket).Error; err != nil {
		t.Fatal(err)
	}
	agreement := models.UserPolicyAgreement{
		UserID:        &ownerA.ID,
		StoreID:       &storeA.ID,
		PolicyType:    "terms",
		PolicyVersion: "v1.0",
		AgreedContext: "registration",
		AgreedAt:      now,
	}
	if err := pgDB.Create(&agreement).Error; err != nil {
		t.Fatal(err)
	}

	// Phase 1: Cross-tenant campaign blocks deletion and rolls back atomically.
	err := pgDB.Transaction(func(tx *gorm.DB) error {
		return DeleteStoreRecords(tx, storeA.ID)
	})
	if err == nil || !strings.Contains(err.Error(), "outside the deletion scope") {
		t.Fatalf("DeleteStoreRecords with foreign campaign = %v, want outside-scope error", err)
	}
	var retainedCount int64
	pgDB.Table("retained_store_orders").Count(&retainedCount)
	if retainedCount != 0 {
		t.Fatalf("retained_store_orders after rolled-back delete = %d, want 0", retainedCount)
	}
	var subOrderStill int64
	pgDB.Model(&models.SubscriptionOrder{}).Where("id = ?", subOrder.ID).Count(&subOrderStill)
	if subOrderStill != 1 {
		t.Fatalf("subscription_order must remain intact after rollback, count=%d", subOrderStill)
	}

	// Phase 2: Remove foreign campaign -> DeleteStoreRecords commits cleanly and retains both order snapshots.
	if err := pgDB.Unscoped().Delete(&foreignCamp).Error; err != nil {
		t.Fatal(err)
	}
	if err := pgDB.Transaction(func(tx *gorm.DB) error {
		return DeleteStoreRecords(tx, storeA.ID)
	}); err != nil {
		t.Fatalf("DeleteStoreRecords after removing foreign campaign failed: %v", err)
	}

	type retainedRow struct {
		OrderKind     string
		SourceID      uint64
		FormerStoreID uint
		Snapshot      string
	}
	var retainedRows []retainedRow
	if err := pgDB.Raw(`SELECT order_kind, source_id, former_store_id, snapshot::text AS snapshot FROM retained_store_orders WHERE former_store_id = ? ORDER BY order_kind`, storeA.ID).Scan(&retainedRows).Error; err != nil {
		t.Fatalf("query retained_store_orders: %v", err)
	}
	if len(retainedRows) != 2 {
		t.Fatalf("retained_store_orders rows = %d, want 2 (advertising + subscription): %+v", len(retainedRows), retainedRows)
	}
	if retainedRows[0].OrderKind != "advertising" || !strings.Contains(retainedRows[0].Snapshot, "INV-AD-RET-A1") {
		t.Fatalf("unexpected advertising retained snapshot: %+v", retainedRows[0])
	}
	if retainedRows[1].OrderKind != "subscription" || !strings.Contains(retainedRows[1].Snapshot, "INV-SUB-RET-A1") {
		t.Fatalf("unexpected subscription retained snapshot: %+v", retainedRows[1])
	}

	// Verify FK SET NULL preservation on support_tickets, user_policy_agreements, and coupon_redemptions.
	var reloadedTicket models.SupportTicket
	if err := pgDB.First(&reloadedTicket, ticket.ID).Error; err != nil || reloadedTicket.StoreID != nil {
		t.Fatalf("support_ticket after store delete = (%+v, err=%v), want preserved with store_id=nil", reloadedTicket, err)
	}
	var reloadedAgreement models.UserPolicyAgreement
	if err := pgDB.First(&reloadedAgreement, agreement.ID).Error; err != nil || reloadedAgreement.StoreID != nil {
		t.Fatalf("user_policy_agreement after store delete = (%+v, err=%v), want preserved with store_id=nil", reloadedAgreement, err)
	}
	var reloadedRed models.CouponRedemption
	if err := pgDB.First(&reloadedRed, redemption.ID).Error; err != nil || reloadedRed.StoreID != nil || reloadedRed.OrderID != nil {
		t.Fatalf("coupon_redemption after store delete = (%+v, err=%v), want store_id=nil & order_id=nil", reloadedRed, err)
	}

	// Verify pending_store_media_deletions queued and Store B untouched.
	var pendingMedia int64
	pgDB.Table("pending_store_media_deletions").Where("store_id = ?", storeA.ID).Count(&pendingMedia)
	if pendingMedia != 1 {
		t.Fatalf("pending_store_media_deletions for storeA = %d, want 1", pendingMedia)
	}
	var storeBCount int64
	pgDB.Model(&models.Store{}).Where("id = ?", storeB.ID).Count(&storeBCount)
	if storeBCount != 1 {
		t.Fatalf("storeB must remain untouched, count=%d", storeBCount)
	}

	// Deleting a non-existent store ID must return gorm.ErrRecordNotFound.
	if err := pgDB.Transaction(func(tx *gorm.DB) error {
		return DeleteStoreRecords(tx, 999999)
	}); err != gorm.ErrRecordNotFound {
		t.Fatalf("DeleteStoreRecords(nonexistent) = %v, want gorm.ErrRecordNotFound", err)
	}
}

func TestCustomDomainResolutionAndTLSAsk_DisposablePostgresWithRedis(t *testing.T) {
	pgDB := openServicesDisposablePostgres(t)
	mr := miniredis.RunT(t)
	rClient := redis.NewClient(&redis.Options{Addr: mr.Addr()})
	restoreRedis := database.SetRedisClientForTesting(rClient, true)
	t.Cleanup(func() {
		restoreRedis()
		_ = rClient.Close()
	})

	cfg := &config.Config{
		AppURL:         "https://catavor.com",
		AllowedOrigins: []string{"https://catavor.com"},
	}

	if err := pgDB.Exec(
		`INSERT INTO subscription_plans (code, name, has_custom_domain, is_active, created_at, updated_at)
		 VALUES ('pro_business', 'Pro Bisnis', true, true, NOW(), NOW()),
		        ('free', 'Gratis', false, true, NOW(), NOW())
		 ON CONFLICT (code) DO UPDATE SET has_custom_domain = EXCLUDED.has_custom_domain, is_active = true`,
	).Error; err != nil {
		t.Fatalf("seed subscription_plans: %v", err)
	}

	owner := models.User{Name: "CD Owner PG", Email: "cd-owner-pg@catavor.test", PlatformRole: "merchant"}
	if err := pgDB.Create(&owner).Error; err != nil {
		t.Fatal(err)
	}
	now := time.Now().UTC()
	past := now.Add(-24 * time.Hour)

	activeDom := "shop-active.pgtest.id"
	verifyingDom := "shop-verifying.pgtest.id"
	expiredDom := "shop-expired.pgtest.id"
	freeDom := "shop-free.pgtest.id"
	failedDom := "shop-failed.pgtest.id"

	stores := []models.Store{
		{
			UserID:                 owner.ID,
			Slug:                   "cd-active-pg",
			StoreTitle:             "Toko Custom Active",
			Plan:                   "pro_business",
			PlanStatus:             "active",
			CustomDomain:           &activeDom,
			CustomDomainStatus:     "active",
			CustomDomainVerifiedAt: &now,
		},
		{
			UserID:             owner.ID,
			Slug:               "cd-verifying-pg",
			StoreTitle:         "Toko Verifying",
			Plan:               "pro_business",
			PlanStatus:         "active",
			CustomDomain:       &verifyingDom,
			CustomDomainStatus: "verifying",
		},
		{
			UserID:                 owner.ID,
			Slug:                   "cd-expired-pg",
			StoreTitle:             "Toko Expired",
			Plan:                   "pro_business",
			PlanStatus:             "expired",
			GracePeriodUntil:       &past,
			CustomDomain:           &expiredDom,
			CustomDomainStatus:     "active",
			CustomDomainVerifiedAt: &now,
		},
		{
			UserID:                 owner.ID,
			Slug:                   "cd-free-pg",
			StoreTitle:             "Toko Free",
			Plan:                   "free",
			PlanStatus:             "active",
			CustomDomain:           &freeDom,
			CustomDomainStatus:     "active",
			CustomDomainVerifiedAt: &now,
		},
		{
			UserID:                 owner.ID,
			Slug:                   "cd-failed-pg",
			StoreTitle:             "Toko Failed",
			Plan:                   "pro_business",
			PlanStatus:             "active",
			CustomDomain:           &failedDom,
			CustomDomainStatus:     "failed",
			CustomDomainVerifiedAt: &now,
		},
	}
	for i := range stores {
		if err := pgDB.Create(&stores[i]).Error; err != nil {
			t.Fatalf("seed store %s: %v", stores[i].Slug, err)
		}
	}

	// 1. Blank/platform host returns nil immediately.
	if got, err := ResolveActiveStoreByCustomDomain(pgDB, cfg, ""); err != nil || got != nil {
		t.Fatalf("blank host = (%+v, %v), want (nil, nil)", got, err)
	}
	if got, err := ResolveActiveStoreByCustomDomain(pgDB, cfg, "catavor.com"); err != nil || got != nil {
		t.Fatalf("platform host = (%+v, %v), want (nil, nil)", got, err)
	}

	// 2. Cold miss -> PG hit -> Redis cache populated -> second call serves from Redis cache.
	got, err := ResolveActiveStoreByCustomDomain(pgDB, cfg, "SHOP-ACTIVE.PGTEST.ID:443.")
	if err != nil || got == nil || got.StoreSlug != "cd-active-pg" {
		t.Fatalf("first active resolve = (%+v, %v), want cd-active-pg", got, err)
	}
	cachedHit, err := ResolveActiveStoreByCustomDomain(pgDB, cfg, "shop-active.pgtest.id")
	if err != nil || cachedHit == nil || cachedHit.StoreSlug != "cd-active-pg" {
		t.Fatalf("cached active resolve = (%+v, %v), want cd-active-pg", cachedHit, err)
	}

	// 3. Expired, free-plan, and unknown hosts return nil and populate negative "MISS" Redis cache.
	for _, host := range []string{expiredDom, freeDom, "unknown-host.pgtest.id"} {
		res1, err1 := ResolveActiveStoreByCustomDomain(pgDB, cfg, host)
		if err1 != nil || res1 != nil {
			t.Fatalf("ineligible host %s first call = (%+v, %v), want (nil, nil)", host, res1, err1)
		}
		// Second call hits Redis "MISS" fast-path.
		res2, err2 := ResolveActiveStoreByCustomDomain(pgDB, cfg, host)
		if err2 != nil || res2 != nil {
			t.Fatalf("ineligible host %s cached MISS call = (%+v, %v), want (nil, nil)", host, res2, err2)
		}
	}

	// 4. IsAllowedForTLSAsk: invalid domain -> false; active/verifying -> true (and cached); failed/expired/free -> false.
	if IsAllowedForTLSAsk(pgDB, cfg, "not a valid domain!!!") {
		t.Fatal("invalid domain must be rejected by IsAllowedForTLSAsk")
	}
	if !IsAllowedForTLSAsk(pgDB, cfg, activeDom) || !IsAllowedForTLSAsk(pgDB, cfg, activeDom) {
		t.Fatal("active domain must be allowed by IsAllowedForTLSAsk (miss + cache hit)")
	}
	if !IsAllowedForTLSAsk(pgDB, cfg, verifyingDom) {
		t.Fatal("verifying domain must be allowed by IsAllowedForTLSAsk")
	}
	for _, denied := range []string{failedDom, expiredDom, freeDom, "catavor.com"} {
		if IsAllowedForTLSAsk(pgDB, cfg, denied) {
			t.Fatalf("domain %s must NOT be allowed by IsAllowedForTLSAsk", denied)
		}
	}

	// 5. parseReverifyWarnTimestamp edge cases.
	if _, ok := parseReverifyWarnTimestamp("plain error"); ok {
		t.Fatal("plain error must not parse as reverify warn timestamp")
	}
	if _, ok := parseReverifyWarnTimestamp(reverifyWarnPrefix + "no-closing-bracket"); ok {
		t.Fatal("missing closing bracket must not parse")
	}
	if _, ok := parseReverifyWarnTimestamp(reverifyWarnPrefix + "not-a-timestamp] msg"); ok {
		t.Fatal("malformed RFC3339 timestamp must not parse")
	}
	tsStr := now.Truncate(time.Second).Format(time.RFC3339)
	if parsed, ok := parseReverifyWarnTimestamp(reverifyWarnPrefix + tsStr + "] dns glitch"); !ok || !parsed.Equal(now.Truncate(time.Second)) {
		t.Fatalf("valid reverify warn timestamp failed: (%v, %v)", parsed, ok)
	}
}

func TestStoreThemeConfig_SanitizeAndResolve(t *testing.T) {
	if _, _, ok := SanitizeStoreThemeConfigFromAny(nil, "emerald"); ok {
		t.Fatal("nil raw must return ok=false")
	}
	if _, _, ok := SanitizeStoreThemeConfigFromAny("   ", "emerald"); ok {
		t.Fatal("empty string must return ok=false")
	}
	if _, _, ok := SanitizeStoreThemeConfigFromAny("null", "emerald"); ok {
		t.Fatal("null string must return ok=false")
	}
	if _, _, ok := SanitizeStoreThemeConfigFromAny([]byte("  null  "), "emerald"); ok {
		t.Fatal("null bytes must return ok=false")
	}
	if _, _, ok := SanitizeStoreThemeConfigFromAny("{invalid json", "emerald"); ok {
		t.Fatal("invalid JSON string must return ok=false")
	}
	if _, _, ok := SanitizeStoreThemeConfigFromAny(make(chan int), "emerald"); ok {
		t.Fatal("unmarshalable value must return ok=false")
	}

	// Valid string JSON input.
	cfg1, raw1, ok := SanitizeStoreThemeConfigFromAny(`{"palette":"ocean","layout":"editorial","card_density":"airy","about_layout":"split"}`, "emerald")
	if !ok || len(raw1) == 0 || cfg1.Palette == "" {
		t.Fatalf("valid JSON string failed: (%+v, %s, %v)", cfg1, string(raw1), ok)
	}

	// Valid Go map input.
	cfg2, raw2, ok := SanitizeStoreThemeConfigFromAny(map[string]interface{}{
		"palette":      "forest",
		"layout":       "modern",
		"card_density": "compact",
	}, "emerald")
	if !ok || len(raw2) == 0 {
		t.Fatalf("valid map input failed: (%+v, %s, %v)", cfg2, string(raw2), ok)
	}

	// ResolveStoreThemeConfig: valid JSON vs empty/corrupt fallback.
	resolvedValid := ResolveStoreThemeConfig("emerald", raw1)
	if resolvedValid.Palette != cfg1.Palette {
		t.Fatalf("ResolveStoreThemeConfig valid = %+v, want palette %s", resolvedValid, cfg1.Palette)
	}
	resolvedFallback := ResolveStoreThemeConfig("emerald", datatypes.JSON([]byte("not-json")))
	expectedDefault := DefaultStoreThemeConfig("emerald")
	if resolvedFallback != expectedDefault {
		t.Fatalf("ResolveStoreThemeConfig fallback = %+v, want %+v", resolvedFallback, expectedDefault)
	}

	compact := MarshalCompactStoreThemeConfig(resolvedValid)
	var decoded map[string]interface{}
	if err := json.Unmarshal([]byte(compact), &decoded); err != nil || len(decoded) == 0 {
		t.Fatalf("MarshalCompactStoreThemeConfig invalid JSON: %q (%v)", compact, err)
	}
	_ = context.Background()
}
