package services

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func openServicesCovDB(t *testing.T, dst ...interface{}) *gorm.DB {
	t.Helper()
	name := strings.NewReplacer("/", "_", " ", "_").Replace(t.Name())
	db, err := gorm.Open(sqlite.Open("file:"+name+"?mode=memory&cache=shared"),
		&gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if len(dst) > 0 {
		if err := db.AutoMigrate(dst...); err != nil {
			t.Fatalf("automigrate: %v", err)
		}
	}
	return db
}

func TestCouponServiceFullLifecycleAndRedemption(t *testing.T) {
	if def := GetDefaultCoupons(); len(def) != 0 {
		t.Fatalf("GetDefaultCoupons len=%d, want 0 (no backdoor seed coupons)", len(def))
	}
	if res, err := GetMasterCoupons(nil); err != nil || len(res) != 0 {
		t.Fatalf("GetMasterCoupons(nil) = (%v, %v)", res, err)
	}
	if err := SaveMasterCoupons(nil, nil); err == nil {
		t.Fatal("SaveMasterCoupons(nil) must error")
	}

	db := openServicesCovDB(t, &models.Coupon{}, &models.CouponRedemption{}, &models.Setting{})

	// Legacy JSON setting migration into relational coupons table.
	future := time.Now().UTC().Add(48 * time.Hour)
	legacyPayload, _ := json.Marshal([]MasterCoupon{
		{
			Code:            " legacy50 ",
			Label:           "Legacy 50k",
			Type:            "discount",
			Discount:        security.MoneyFromRupiah(50000),
			UsageLimit:      5,
			MaxUsesPerStore: 1,
			IsActive:        true,
			ExpiresAt:       &future,
		},
		{
			Code: "   ", // ignored blank code
		},
	})
	if err := db.Create(&models.Setting{Key: "master_coupons", Value: string(legacyPayload)}).Error; err != nil {
		t.Fatal(err)
	}

	list, err := GetMasterCoupons(db)
	if err != nil || len(list) != 1 || list[0].Code != "LEGACY50" {
		t.Fatalf("legacy sync GetMasterCoupons = (%+v, %v)", list, err)
	}
	var legacySetting models.Setting
	_ = db.Where("key = ?", "master_coupons").First(&legacySetting).Error
	if legacySetting.Value != "[]" {
		t.Errorf("legacy setting value = %q, want []", legacySetting.Value)
	}

	// CreateCoupon validations, clamping, and conflict detection.
	if _, err := CreateCoupon(db, MasterCoupon{Code: "LEGACY50", Discount: security.MoneyFromRupiah(10000)}); err == nil {
		t.Fatal("duplicate coupon code must be rejected")
	}
	if _, err := CreateCoupon(db, MasterCoupon{Code: "   "}); err == nil {
		t.Fatal("empty coupon code must be rejected")
	}
	created, err := CreateCoupon(db, MasterCoupon{
		Code:            "hemat25",
		Type:            "unknown-type", // normalized to discount
		Discount:        security.MoneyFromRupiah(-500),
		UsageLimit:      -1, // clamped to 0
		MaxUsesPerStore: -1, // normalized to 1
		IsActive:        true,
	})
	if err != nil {
		t.Fatalf("CreateCoupon: %v", err)
	}
	if created.Code != "HEMAT25" || created.Type != "discount" || !created.Discount.IsZero() || created.MaxUsesPerStore != 1 {
		t.Fatalf("unexpected normalized created coupon: %+v", created)
	}

	// UpdateCoupon + ClearExpiry.
	newLabel := "Diskon Spesial"
	newDisc := security.MoneyFromRupiah(25000)
	newLimit := 2
	updated, err := UpdateCoupon(db, "hemat25", CouponUpdatePatch{
		Label:       &newLabel,
		Discount:    &newDisc,
		UsageLimit:  &newLimit,
		ClearExpiry: true,
	})
	if err != nil {
		t.Fatalf("UpdateCoupon: %v", err)
	}
	if updated.Label != newLabel || updated.Discount != security.MoneyFromRupiah(25000) || updated.UsageLimit != 2 || updated.ExpiresAt != nil {
		t.Fatalf("unexpected updated coupon: %+v", updated)
	}
	if _, err := UpdateCoupon(db, "TIDAKADA", CouponUpdatePatch{Label: &newLabel}); err == nil {
		t.Fatal("UpdateCoupon unknown code must error")
	}

	// ToggleCoupon flips IsActive twice.
	toggledOff, err := ToggleCoupon(db, "hemat25")
	if err != nil || toggledOff.IsActive {
		t.Fatalf("ToggleCoupon off = (%+v, %v)", toggledOff, err)
	}
	if _, _, _, err := ValidateCoupon(db, "HEMAT25", "pro", security.MoneyFromRupiah(100000)); err == nil {
		t.Fatal("inactive coupon must fail ValidateCoupon")
	}
	toggledOn, err := ToggleCoupon(db, "hemat25")
	if err != nil || !toggledOn.IsActive {
		t.Fatalf("ToggleCoupon on = (%+v, %v)", toggledOn, err)
	}

	// ValidateCoupon caps discount at originalAmount and rejects blank/expired.
	_, discAmt, finalAmt, err := ValidateCoupon(db, "HEMAT25", "pro", security.MoneyFromRupiah(15000))
	if err != nil || discAmt != security.MoneyFromRupiah(15000) || !finalAmt.IsZero() {
		t.Fatalf("ValidateCoupon cap = (disc=%s final=%s err=%v)", discAmt, finalAmt, err)
	}
	if _, _, _, err := ValidateCoupon(db, "   ", "pro", security.MoneyFromRupiah(10000)); err == nil {
		t.Fatal("blank code must fail validation")
	}

	past := time.Now().UTC().Add(-2 * time.Hour)
	if _, err := CreateCoupon(db, MasterCoupon{Code: "EXPIRED1", IsActive: true, ExpiresAt: &past}); err != nil {
		t.Fatal(err)
	}
	if _, _, _, err := ValidateCouponForStore(db, "EXPIRED1", 1, security.MoneyFromRupiah(50000)); err == nil {
		t.Fatal("expired coupon must fail validation")
	}

	// Free coupon + ValidateAndConsumeCouponInTx / Reserve / Attach / Commit / Release / Decrement.
	freeCpn, err := CreateCoupon(db, MasterCoupon{
		Code:            "GRATIS100",
		Type:            "free",
		UsageLimit:      2,
		MaxUsesPerStore: 1,
		IsActive:        true,
	})
	if err != nil || freeCpn.Type != "free" {
		t.Fatalf("CreateCoupon free = (%+v, %v)", freeCpn, err)
	}

	err = db.Transaction(func(tx *gorm.DB) error {
		cpn, disc, fin, red, rErr := ValidateAndReserveCouponInTx(tx, "HEMAT25", 10, 99, nil, security.MoneyFromRupiah(100000))
		if rErr != nil {
			return rErr
		}
		if cpn.Code != "HEMAT25" || disc != security.MoneyFromRupiah(25000) || fin != security.MoneyFromRupiah(75000) || red == nil || red.Status != "reserved" {
			t.Fatalf("ValidateAndReserveCouponInTx = (%+v, %s, %s, %+v)", cpn, disc, fin, red)
		}
		if err := AttachOrderToCouponRedemptionInTx(tx, red.ID, 501, 10); err != nil {
			return err
		}
		if err := CommitCouponRedemptionInTx(tx, 501); err != nil {
			return err
		}
		// Per-store cap (MaxUsesPerStore == 1) now blocks second reservation for store 10.
		if _, _, _, _, rErr2 := ValidateAndReserveCouponInTx(tx, "HEMAT25", 10, 99, nil, security.MoneyFromRupiah(100000)); rErr2 == nil {
			t.Fatal("expected per-store cap error for store 10")
		}
		// Release returns quota and decrements used_count.
		if err := ReleaseCouponRedemptionInTx(tx, 501, "HEMAT25"); err != nil {
			return err
		}
		return nil
	})
	if err != nil {
		t.Fatalf("reservation transaction failed: %v", err)
	}

	if err := db.Transaction(func(tx *gorm.DB) error {
		_, disc, fin, rErr := ValidateAndConsumeCouponInTx(tx, "GRATIS100", "pro", security.MoneyFromRupiah(120000))
		if rErr != nil {
			return rErr
		}
		if disc != security.MoneyFromRupiah(120000) || !fin.IsZero() {
			t.Fatalf("free coupon consume = (%s, %s)", disc, fin)
		}
		return DecrementCouponUsageInTx(tx, "GRATIS100")
	}); err != nil {
		t.Fatalf("ValidateAndConsumeCouponInTx: %v", err)
	}

	if err := IncrementCouponUsage(db, "HEMAT25"); err != nil {
		t.Fatalf("IncrementCouponUsage: %v", err)
	}

	// SaveMasterCoupons upserts one and removes unmentioned coupons.
	if err := SaveMasterCoupons(db, []MasterCoupon{{
		Code:            "HEMAT25",
		Label:           "Updated Via Save",
		Type:            "discount",
		Discount:        security.MoneyFromRupiah(30000),
		MaxUsesPerStore: 2,
		IsActive:        true,
	}}); err != nil {
		t.Fatalf("SaveMasterCoupons: %v", err)
	}
	afterSave, err := GetMasterCoupons(db)
	if err != nil || len(afterSave) != 1 || afterSave[0].Discount != security.MoneyFromRupiah(30000) {
		t.Fatalf("after SaveMasterCoupons = (%+v, %v)", afterSave, err)
	}

	if deleted, err := DeleteCoupon(db, "HEMAT25"); err != nil || deleted.Code != "HEMAT25" {
		t.Fatalf("DeleteCoupon = (%+v, %v)", deleted, err)
	}
	if _, err := DeleteCoupon(db, "HEMAT25"); err == nil {
		t.Fatal("deleting absent coupon must error")
	}
}

func TestStoreDeletionGuardsAndMediaCleanup(t *testing.T) {
	// storeMediaKey validation & path-traversal rejection.
	if got := storeMediaKey("/storage/stores/7/hero.webp", 7); got != "stores/7/hero.webp" {
		t.Errorf("storeMediaKey valid = %q, want stores/7/hero.webp", got)
	}
	if got := storeMediaKey("stores\\7\\hero.webp", 7); got != "stores/7/hero.webp" {
		t.Errorf("storeMediaKey backslash normalized = %q, want stores/7/hero.webp", got)
	}
	for _, bad := range []string{
		"",
		"stores/8/hero.webp",
		"stores/7/../8/hero.webp",
		"stores/7/C:evil.webp",
	} {
		if got := storeMediaKey(bad, 7); got != "" {
			t.Errorf("storeMediaKey(%q, 7) = %q, want empty", bad, got)
		}
	}

	// DeleteStoreRecords input guards.
	if err := DeleteStoreRecords(nil); err != nil {
		t.Fatalf("DeleteStoreRecords empty slice = %v, want nil", err)
	}
	if err := DeleteStoreRecords(nil, 1); err == nil {
		t.Fatal("DeleteStoreRecords with nil tx and non-zero id must error")
	}

	db := openServicesCovDB(t, &models.Store{}, &models.Product{}, &models.AdCampaign{})
	if err := db.Exec(`CREATE TABLE IF NOT EXISTS pending_store_media_deletions (
		store_id INTEGER PRIMARY KEY,
		last_attempt_at DATETIME
	)`).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Exec(`CREATE TABLE IF NOT EXISTS pending_owner_media_deletions (
		owner_id INTEGER PRIMARY KEY,
		support_keys TEXT,
		last_attempt_at DATETIME
	)`).Error; err != nil {
		t.Fatal(err)
	}

	if err := DeleteStoreRecords(db, 0, 0); err == nil {
		t.Fatal("DeleteStoreRecords zero IDs must error (missing store ID)")
	}

	// Cross-tenant AdCampaign guard must block deletion before touching store rows.
	victim := models.Store{UserID: 1, Slug: "victim-store", StoreTitle: "Victim"}
	otherStore := models.Store{UserID: 2, Slug: "sponsor-store", StoreTitle: "Sponsor"}
	if err := db.Create(&victim).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&otherStore).Error; err != nil {
		t.Fatal(err)
	}
	now := time.Now().UTC()
	crossCamp := models.AdCampaign{
		CampaignCode:  "CAMP-CROSS-1",
		StoreID:       otherStore.ID,
		AdSlotID:      1,
		TargetType:    "store",
		TargetStoreID: &victim.ID,
		TargetID:      uint64(victim.ID),
		CampaignName:  "Cross Sponsor",
		StartAt:       now,
		EndAt:         now.Add(24 * time.Hour),
		Status:        "active",
	}
	if err := db.Create(&crossCamp).Error; err != nil {
		t.Fatal(err)
	}
	if err := DeleteStoreRecords(db, victim.ID); err == nil || !strings.Contains(err.Error(), "outside the deletion scope") {
		t.Fatalf("expected cross-tenant ad_campaigns guard error, got %v", err)
	}

	// RemoveStoreMedia nil / empty / still-existing store guards + real temp disk cleanup.
	ctx := context.Background()
	if err := RemoveStoreMedia(ctx, nil, nil, nil, 1); err == nil {
		t.Fatal("RemoveStoreMedia nil db must return error without panic")
	}
	if err := RemoveStoreMedia(ctx, db, nil, nil, 0); err == nil {
		t.Fatal("RemoveStoreMedia zero id must return error")
	}

	localRoot := t.TempDir()
	privateRoot := t.TempDir()
	cfg := &config.Config{StorageLocalRoot: localRoot, StoragePrivateRoot: privateRoot}

	ghostStoreID := uint(99)
	localDir := filepath.Join(localRoot, "stores", "99")
	privDir := filepath.Join(privateRoot, "stores", "99")
	if err := os.MkdirAll(localDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(privDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(localDir, "foto.webp"), []byte("img"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(privDir, "doc.pdf"), []byte("pdf"), 0o644); err != nil {
		t.Fatal(err)
	}

	// Queue pending media for ghostStoreID (which has NO row in stores).
	if err := db.Exec(`INSERT INTO pending_store_media_deletions(store_id) VALUES (?)`, ghostStoreID).Error; err != nil {
		t.Fatal(err)
	}
	if err := RemoveStoreMedia(ctx, db, nil, cfg, ghostStoreID); err != nil {
		t.Fatalf("RemoveStoreMedia(ghost) = %v", err)
	}
	if _, err := os.Stat(localDir); !os.IsNotExist(err) {
		t.Errorf("expected %s removed, err=%v", localDir, err)
	}
	if _, err := os.Stat(privDir); !os.IsNotExist(err) {
		t.Errorf("expected %s removed, err=%v", privDir, err)
	}
	var remainingPending int64
	_ = db.Table("pending_store_media_deletions").Where("store_id = ?", ghostStoreID).Count(&remainingPending).Error
	if remainingPending != 0 {
		t.Errorf("remainingPending = %d, want 0", remainingPending)
	}

	// Live store still present in `stores` must NOT be wiped even if a stray pending row exists.
	liveDir := filepath.Join(localRoot, "stores", "1")
	if err := os.MkdirAll(liveDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(liveDir, "keep.webp"), []byte("keep"), 0o644); err != nil {
		t.Fatal(err)
	}
	_ = db.Exec(`INSERT INTO pending_store_media_deletions(store_id) VALUES (?)`, victim.ID).Error
	if err := RemoveStoreMedia(ctx, db, nil, cfg, victim.ID); err != nil {
		t.Fatalf("RemoveStoreMedia(live store) = %v", err)
	}
	if _, err := os.Stat(filepath.Join(liveDir, "keep.webp")); err != nil {
		t.Errorf("live store media must NOT be removed while store exists: %v", err)
	}

	retryDeletedStoreMedia(nil)
	retryDeletedStoreMedia(db)
}

func TestSSETicketStoreFallbackWhenRedisUnavailable(t *testing.T) {
	InitDistributedSSETicketStore()
	defer security.SetSSETicketStore(nil)

	store := &redisSSETicketStore{}
	if _, ok := store.Consume("missing-ticket"); ok {
		t.Fatal("Consume without Redis must return false")
	}
}

func TestAdRotatorShowcaseWeightedAndOrganicFallback(t *testing.T) {
	if _, err := GetRotatedShowcase(nil, "home_stores", "all", 4, "sess-1", "secret"); err == nil {
		t.Fatal("GetRotatedShowcase(nil) must error")
	}

	db := openServicesCovDB(t, &models.AdSlot{}, &models.AdCampaign{}, &models.AdDailyMetric{}, &models.Store{}, &models.Product{}, &models.Category{})
	now := time.Now().UTC()

	storeSlot := models.AdSlot{
		SlotCode:          "home_featured",
		Name:              "Toko Pilihan",
		TargetEntity:      "store",
		MaxItemsDisplayed: 4,
		IsActive:          true,
	}
	prodSlot := models.AdSlot{
		SlotCode:          "home_products",
		Name:              "Produk Tren",
		TargetEntity:      "product",
		MaxItemsDisplayed: 4,
		IsActive:          true,
	}
	if err := db.Create(&storeSlot).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&prodSlot).Error; err != nil {
		t.Fatal(err)
	}

	activeStore := models.Store{UserID: 1, Slug: "spon-aktif", StoreTitle: "Sponsor Aktif", PrimaryProductType: "fauna", DormancyStatus: "active"}
	orgStore := models.Store{UserID: 2, Slug: "org-aktif", StoreTitle: "Organik Aktif", PrimaryProductType: "fauna", DormancyStatus: "active", TrendingScore7D: 90}
	bannedStore := models.Store{UserID: 3, Slug: "toko-ban", StoreTitle: "Toko Ban", PrimaryProductType: "fauna", DormancyStatus: "banned", IsBlacklisted: true}
	for _, st := range []*models.Store{&activeStore, &orgStore, &bannedStore} {
		if err := db.Create(st).Error; err != nil {
			t.Fatal(err)
		}
	}

	cat := models.Category{StoreID: orgStore.ID, Name: "Burung", ProductType: "fauna"}
	_ = db.Create(&cat).Error
	prod := models.Product{
		StoreID:         orgStore.ID,
		CategoryID:      &cat.ID,
		Name:            "Murai Batu",
		Price:           security.MoneyFromRupiah(1500000),
		ProductType:     "fauna",
		IsActive:        true,
		TrendingScore7D: 50,
	}
	if err := db.Create(&prod).Error; err != nil {
		t.Fatal(err)
	}

	camps := []models.AdCampaign{
		{
			CampaignCode:      "C-ACTIVE-1",
			StoreID:           activeStore.ID,
			AdSlotID:          storeSlot.ID,
			TargetType:        "store",
			TargetID:          uint64(activeStore.ID),
			StartAt:           now.Add(-time.Hour),
			EndAt:             now.Add(24 * time.Hour),
			Status:            "active",
			PriorityWeight:    20,
			TargetProductType: "fauna",
			CustomBadgeText:   "Disponsori",
		},
		{
			CampaignCode:      "C-BANNED-STORE",
			StoreID:           bannedStore.ID,
			AdSlotID:          storeSlot.ID,
			TargetType:        "store",
			TargetID:          uint64(bannedStore.ID),
			StartAt:           now.Add(-time.Hour),
			EndAt:             now.Add(24 * time.Hour),
			Status:            "active",
			TargetProductType: "all",
		},
		{
			CampaignCode:       "C-CAPPED",
			StoreID:            orgStore.ID,
			AdSlotID:           storeSlot.ID,
			TargetType:         "store",
			TargetID:           uint64(orgStore.ID),
			StartAt:            now.Add(-time.Hour),
			EndAt:              now.Add(24 * time.Hour),
			Status:             "active",
			DailyImpressionCap: 10,
			TargetProductType:  "all",
		},
	}
	for i := range camps {
		if err := db.Create(&camps[i]).Error; err != nil {
			t.Fatal(err)
		}
	}
	if err := db.Create(&models.AdDailyMetric{
		CampaignID:       camps[2].ID,
		AdSlotID:         storeSlot.ID,
		StoreID:          orgStore.ID,
		Date:             now.Format("2006-01-02"),
		ImpressionsCount: 10, // hit DailyImpressionCap
	}).Error; err != nil {
		t.Fatal(err)
	}

	resStore, err := GetRotatedShowcase(db, "home_featured", "fauna", 4, "visitor-abc", "rotator-secret")
	if err != nil {
		t.Fatalf("GetRotatedShowcase store: %v", err)
	}
	if resStore.SponsoredCount != 1 || resStore.OrganicCount != 1 || resStore.TotalReturned != 2 {
		t.Fatalf("unexpected store showcase counts: %+v", resStore)
	}
	if resStore.Items[0].StoreSlug != "spon-aktif" || resStore.Items[1].StoreSlug != "org-aktif" {
		t.Fatalf("unexpected showcase items: %+v", resStore.Items)
	}

	resProd, err := GetRotatedShowcase(db, "home_products", "fauna", 0, "visitor-abc", "rotator-secret")
	if err != nil {
		t.Fatalf("GetRotatedShowcase product: %v", err)
	}
	if resProd.OrganicCount != 1 || resProd.Items[0].ProductName != "Murai Batu" {
		t.Fatalf("unexpected product fallback: %+v", resProd)
	}
}
