package handlers

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestAdminListStores_StorageFUPMonitoringAndFilters(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.User{}, &models.Store{}, &models.Product{}, &models.Category{}, &models.SubscriptionPlan{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	// Seed plans with authoritative limits (100 MB free, 2 GB starter, 10 GB business)
	plans := []models.SubscriptionPlan{
		{Code: "free", Name: "Gratis", PriceMonthly: security.ZeroMoney(), StorageLimitBytes: 100 << 20, MaxItems: 15, MaxImagesPerItem: 10, IsActive: true},
		{Code: "pro_starter", Name: "Pro Starter", PriceMonthly: security.MoneyFromRupiah(30000), StorageLimitBytes: 2 << 30, MaxItems: 150, MaxImagesPerItem: 10, IsActive: true},
		{Code: "pro_business", Name: "Pro Bisnis", PriceMonthly: security.MoneyFromRupiah(129000), StorageLimitBytes: 10 << 30, MaxItems: -1, MaxImagesPerItem: 10, IsActive: true},
	}
	for i := range plans {
		if err := db.Create(&plans[i]).Error; err != nil {
			t.Fatalf("seed plan %s: %v", plans[i].Code, err)
		}
	}

	owner := models.User{Name: "FUP Owner", Email: "fup-owner@test.com", PlatformRole: "merchant"}
	if err := db.Create(&owner).Error; err != nil {
		t.Fatalf("seed user: %v", err)
	}

	stores := []models.Store{
		// 1. Free store at 95 MB / 100 MB -> 95.0% (critical + heavy)
		{UserID: owner.ID, Slug: "fup-critical", StoreTitle: "Toko Kritis", Plan: "free", DormancyStatus: "active", StorageUsedBytes: 95 << 20},
		// 2. Free store at 78 MB / 100 MB -> 78.0% (warning + heavy)
		{UserID: owner.ID, Slug: "fup-warning", StoreTitle: "Toko Waspada", Plan: "free", DormancyStatus: "active", StorageUsedBytes: 78 << 20},
		// 3. Pro Business store at 600 MB / 10 GB -> 5.9% (normal, BUT heavy >= 50 MB and largest raw bytes!)
		{UserID: owner.ID, Slug: "fup-heavy-normal", StoreTitle: "Toko Besar Normal", Plan: "pro_business", DormancyStatus: "active", StorageUsedBytes: 600 << 20},
		// 4. Pro Starter store at 10 MB / 2 GB -> 0.5% (normal, not heavy)
		{UserID: owner.ID, Slug: "fup-small", StoreTitle: "Toko Ringan", Plan: "pro_starter", DormancyStatus: "active", StorageUsedBytes: 10 << 20},
		// 5. Banned store at 99 MB / 100 MB -> MUST NOT pollute active FUP stats
		{UserID: owner.ID, Slug: "fup-banned", StoreTitle: "Toko Banned", Plan: "free", DormancyStatus: "banned", IsBlacklisted: true, StorageUsedBytes: 99 << 20},
	}
	for i := range stores {
		if err := db.Create(&stores[i]).Error; err != nil {
			t.Fatalf("seed store %s: %v", stores[i].Slug, err)
		}
	}

	h := NewStoreHandler(db, &config.Config{AppEnv: "test"}, nil)
	app := fiber.New()
	app.Get("/admin/stores", h.AdminListStores)
	app.Get("/admin/stores/:id", h.AdminGetStoreDetail)

	fetchList := func(query string) (struct {
		Success bool                 `json:"success"`
		Data    []AdminStoreListItem `json:"data"`
		Stats   struct {
			TotalActive           int64 `json:"total_active"`
			TotalStorageUsedBytes int64 `json:"total_storage_used_bytes"`
			TotalFUPWarning       int64 `json:"total_fup_warning"`
			TotalFUPCritical      int64 `json:"total_fup_critical"`
			TotalFUPAlert         int64 `json:"total_fup_alert"`
			TotalHeavyStorage     int64 `json:"total_heavy_storage"`
		} `json:"stats"`
	}) {
		t.Helper()
		resp, err := app.Test(httptest.NewRequest(http.MethodGet, "/admin/stores?"+query, nil), 5000)
		if err != nil {
			t.Fatalf("GET /admin/stores?%s: %v", query, err)
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("GET /admin/stores?%s status=%d, want 200", query, resp.StatusCode)
		}
		var out struct {
			Success bool                 `json:"success"`
			Data    []AdminStoreListItem `json:"data"`
			Stats   struct {
				TotalActive           int64 `json:"total_active"`
				TotalStorageUsedBytes int64 `json:"total_storage_used_bytes"`
				TotalFUPWarning       int64 `json:"total_fup_warning"`
				TotalFUPCritical      int64 `json:"total_fup_critical"`
				TotalFUPAlert         int64 `json:"total_fup_alert"`
				TotalHeavyStorage     int64 `json:"total_heavy_storage"`
			} `json:"stats"`
		}
		if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
			t.Fatalf("decode response: %v", err)
		}
		return out
	}

	// 1. Verify global FUP stats & sort=storage_desc
	resBytes := fetchList("status=active&sort=storage_desc")
	wantTotalBytes := int64((95 + 78 + 600 + 10) << 20)
	if resBytes.Stats.TotalStorageUsedBytes != wantTotalBytes {
		t.Fatalf("total_storage_used_bytes=%d, want %d", resBytes.Stats.TotalStorageUsedBytes, wantTotalBytes)
	}
	if resBytes.Stats.TotalFUPWarning != 1 || resBytes.Stats.TotalFUPCritical != 1 || resBytes.Stats.TotalFUPAlert != 2 || resBytes.Stats.TotalHeavyStorage != 3 {
		t.Fatalf("unexpected FUP stats: %+v", resBytes.Stats)
	}
	if len(resBytes.Data) != 4 || resBytes.Data[0].Slug != "fup-heavy-normal" || resBytes.Data[0].StorageLimitBytes != 10<<30 {
		t.Fatalf("sort=storage_desc expected fup-heavy-normal (10GB limit) first, got %+v", resBytes.Data)
	}

	// 2. Verify sort=storage_pct_desc puts 95% critical first, then 78% warning
	resPct := fetchList("status=active&sort=storage_pct_desc")
	if len(resPct.Data) != 4 || resPct.Data[0].Slug != "fup-critical" || resPct.Data[0].StorageFUPStatus != "critical" || resPct.Data[1].Slug != "fup-warning" || resPct.Data[1].StorageFUPStatus != "warning" {
		t.Fatalf("sort=storage_pct_desc order mismatch: %+v", resPct.Data)
	}

	// 3. Verify all storage_filter buckets
	for _, tc := range []struct {
		filter    string
		wantSlugs []string
	}{
		{"alert", []string{"fup-critical", "fup-warning"}},
		{"critical", []string{"fup-critical"}},
		{"warning", []string{"fup-warning"}},
		{"heavy", []string{"fup-heavy-normal", "fup-critical", "fup-warning"}},
		{"normal", []string{"fup-heavy-normal", "fup-small"}},
	} {
		got := fetchList("status=active&sort=storage_desc&storage_filter=" + tc.filter)
		if len(got.Data) != len(tc.wantSlugs) {
			t.Fatalf("storage_filter=%s len=%d, want %d (%v)", tc.filter, len(got.Data), len(tc.wantSlugs), tc.wantSlugs)
		}
		for i, wantSlug := range tc.wantSlugs {
			if got.Data[i].Slug != wantSlug {
				t.Fatalf("storage_filter=%s[%d]=%s, want %s", tc.filter, i, got.Data[i].Slug, wantSlug)
			}
		}
	}

	// 4. Verify AdminGetStoreDetail exposes authoritative storage_limit_bytes, storage_usage_percent, storage_fup_status
	respDetail, err := app.Test(httptest.NewRequest(http.MethodGet, "/admin/stores/1", nil), 5000)
	if err != nil {
		t.Fatalf("GET /admin/stores/1: %v", err)
	}
	defer respDetail.Body.Close()
	var detail struct {
		Success             bool    `json:"success"`
		StorageLimitBytes   int64   `json:"storage_limit_bytes"`
		StorageUsagePercent float64 `json:"storage_usage_percent"`
		StorageFUPStatus    string  `json:"storage_fup_status"`
	}
	if err := json.NewDecoder(respDetail.Body).Decode(&detail); err != nil {
		t.Fatalf("decode detail: %v", err)
	}
	if !detail.Success || detail.StorageLimitBytes != 100<<20 || detail.StorageUsagePercent != 95.0 || detail.StorageFUPStatus != "critical" {
		t.Fatalf("unexpected AdminGetStoreDetail FUP fields: %+v", detail)
	}
}
