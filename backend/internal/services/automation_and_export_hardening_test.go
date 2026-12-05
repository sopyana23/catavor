package services

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/csv"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/glebarez/sqlite"
	"gorm.io/datatypes"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func isBotRunning(tr *AutomationTracker, botName string) bool {
	tr.mu.RLock()
	defer tr.mu.RUnlock()
	return tr.runningBots[botName]
}

func waitForBotUnlock(t *testing.T, tr *AutomationTracker, botName string) {
	t.Helper()
	deadline := time.Now().Add(3 * time.Second)
	for time.Now().Before(deadline) {
		if !isBotRunning(tr, botName) {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("bot %q remained locked after 3s", botName)
}

func TestAutomationTracker_NilDBGuardsFailFastWithoutLockingOrPanicking(t *testing.T) {
	tr := newIsolatedAutomationTracker(nil)

	if _, err := tr.RunDiagnostic(nil, "flash_sale", "Admin"); err == nil || !strings.Contains(err.Error(), "database") {
		t.Fatalf("RunDiagnostic(nil) = %v, want nil-DB error", err)
	}
	if _, err := tr.TriggerSupportLifecycleManual(nil, "Admin"); err == nil || !strings.Contains(err.Error(), "database") {
		t.Fatalf("TriggerSupportLifecycleManual(nil) = %v, want nil-DB error", err)
	}
	if isBotRunning(tr, "support_lifecycle") {
		t.Fatal("support_lifecycle must not be locked after nil-DB error")
	}

	if _, err := tr.TriggerItemRetentionManual(nil, nil); err == nil || !strings.Contains(err.Error(), "database") {
		t.Fatalf("TriggerItemRetentionManual(nil) = %v, want nil-DB error", err)
	}
	if isBotRunning(tr, "item_retention_worker") {
		t.Fatal("item_retention_worker must not be locked after nil-DB error")
	}

	if _, err := tr.TriggerTicketRetentionManual(nil); err == nil || !strings.Contains(err.Error(), "database") {
		t.Fatalf("TriggerTicketRetentionManual(nil) = %v, want nil-DB error", err)
	}
	if isBotRunning(tr, "ticket_retention_worker") {
		t.Fatal("ticket_retention_worker must not be locked after nil-DB error")
	}

	if err := tr.TriggerMarketIntelManual(nil); err == nil || !strings.Contains(err.Error(), "database") {
		t.Fatalf("TriggerMarketIntelManual(nil) = %v, want nil-DB error", err)
	}
	if isBotRunning(tr, "market_intel_worker") {
		t.Fatal("market_intel_worker must not be locked after nil-DB error")
	}

	// ScheduledMarketRollup(nil) must return early without locking or panicking.
	tr.ScheduledMarketRollup(nil)
	if isBotRunning(tr, "market_intel_worker") {
		t.Fatal("market_intel_worker must not be locked after ScheduledMarketRollup(nil)")
	}

	if _, err := tr.TriggerStorageSweeperManual(nil); err == nil || !strings.Contains(err.Error(), "database") {
		t.Fatalf("TriggerStorageSweeperManual(nil) = %v, want nil-DB error", err)
	}
	if isBotRunning(tr, "storage_sweeper") {
		t.Fatal("storage_sweeper must not be locked after nil-DB error")
	}

	// Direct runMarketRollup(nil) defensive guard records error heartbeat without panicking.
	tr.runMarketRollup(nil, "manual_admin", "Audit")
	tr.mu.RLock()
	ws := tr.workers["market_intel_worker"]
	status, lastErr := ws.Status, ws.LastError
	tr.mu.RUnlock()
	if status != "error" || !strings.Contains(lastErr, "database") {
		t.Fatalf("runMarketRollup(nil) heartbeat = (%q, %q), want error", status, lastErr)
	}
}

func TestAutomationTracker_FallbackDBPropagatesActorAndRunsAsyncWorkersCleanly(t *testing.T) {
	db := openAutomationTestDB(t)
	actorDB := db.Set("automation_actor", "ops-lead@catavor.test").Session(&gorm.Session{})
	tr := newIsolatedAutomationTracker(actorDB)
	tr.workers["store_expiry"] = &WorkerStatus{Name: "store_expiry", Title: "Store Expiry", IntervalDesc: "1h"}

	if _, err := tr.TriggerSupportLifecycleManual(nil, "Ops Lead"); err != nil {
		t.Fatalf("TriggerSupportLifecycleManual fallback t.db failed: %v", err)
	}
	if _, err := tr.TriggerItemRetentionManual(nil, nil); err != nil {
		t.Fatalf("TriggerItemRetentionManual fallback t.db failed: %v", err)
	}
	if _, err := tr.TriggerTicketRetentionManual(nil); err != nil {
		t.Fatalf("TriggerTicketRetentionManual fallback t.db failed: %v", err)
	}
	if _, err := tr.TriggerStorageSweeperManual(nil); err != nil {
		t.Fatalf("TriggerStorageSweeperManual fallback t.db failed: %v", err)
	}

	// Verify manualActor(targetDB) resolved "ops-lead@catavor.test" instead of falling back to "Admin Portal".
	logs, _, err := tr.GetLogs("storage_sweeper", "all", "", 20, 1)
	if err != nil || len(logs) == 0 {
		t.Fatalf("expected storage_sweeper log, got (%d, %v)", len(logs), err)
	}
	if logs[0].TriggeredBy != "ops-lead@catavor.test" {
		t.Fatalf("expected TriggeredBy='ops-lead@catavor.test' via targetDB fallback, got %q", logs[0].TriggeredBy)
	}

	// Async workers with valid fallback t.db execute and unlock cleanly without racing DB teardown.
	if err := tr.TriggerStoreExpiryManual(nil, nil); err != nil {
		t.Fatalf("TriggerStoreExpiryManual failed: %v", err)
	}
	waitForBotUnlock(t, tr, "store_expiry")

	if err := tr.TriggerCleanerManual(nil); err != nil {
		t.Fatalf("TriggerCleanerManual failed: %v", err)
	}
	waitForBotUnlock(t, tr, "cleaner_worker")

	if err := tr.TriggerMarketIntelManual(nil); err != nil {
		t.Fatalf("TriggerMarketIntelManual failed: %v", err)
	}
	waitForBotUnlock(t, tr, "market_intel_worker")

	// Verify recoverCycle records error heartbeat and panic_recovered audit entry.
	func() {
		defer tr.recoverCycle("market_intel_worker")
		panic("boom-worker-panic")
	}()
	pLogs, _, err := tr.GetLogs("market_intel_worker", "error", "panic", 10, 1)
	if err != nil || len(pLogs) == 0 || pLogs[0].Action != "panic_recovered" {
		t.Fatalf("expected panic_recovered log entry, got (%+v, %v)", pLogs, err)
	}
}

func openExportHardeningDB(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open("file:"+strings.ReplaceAll(t.Name(), "/", "_")+"?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Category{},
		&models.Product{},
		&models.ProductImage{},
		&models.ProductVariant{},
		&models.StoreDailyAnalytics{},
		&models.ProductDailyAnalytics{},
		&models.StoreDailyTrafficSource{},
		&models.StoreDailyAudienceMetric{},
		&models.Setting{},
	); err != nil {
		t.Fatalf("automigrate export db: %v", err)
	}
	t.Cleanup(func() {
		if sqlDB, err := db.DB(); err == nil {
			_ = sqlDB.Close()
		}
	})
	return db
}

func TestAnalyticsAndCatalogExports_AllReportTypesTenantIsolationAndFormulaSanitization(t *testing.T) {
	db := openExportHardeningDB(t)

	u1 := models.User{Name: "Owner One", Email: "exp-owner1@catavor.test"}
	u2 := models.User{Name: "Owner Two", Email: "exp-owner2@catavor.test"}
	db.Create(&u1)
	db.Create(&u2)

	storeA := models.Store{UserID: u1.ID, Slug: "toko-alpha", StoreTitle: "Toko Alpha\nBaris", Timezone: "Asia/Makassar"}
	storeB := models.Store{UserID: u2.ID, Slug: "toko-beta", StoreTitle: "Toko Beta", Timezone: "Asia/Jakarta"}
	db.Create(&storeA)
	db.Create(&storeB)

	catA := models.Category{StoreID: storeA.ID, Name: "=CMD('calc')", Slug: "cmd-cat"}
	db.Create(&catA)

	today := StoreNow(&storeA).Format("2006-01-02")
	maxOrd := 5
	archivedNow := time.Now().UTC()
	overridePrice := security.MoneyFromRupiah(150000)

	// Store A products (including formula-injection prefixes =, +, -, @ and multiple product types).
	prodA1 := models.Product{
		StoreID:                storeA.ID,
		CategoryID:             &catA.ID,
		Name:                   "=HYPERLINK(\"http://evil\",\"Klik\")",
		ProductType:            "food",
		Price:                  security.MoneyFromRupiah(50000),
		MinOrder:               1,
		MaxOrder:               &maxOrd,
		IsActive:               true,
		IsShippingAvailable:    true,
		Description:            "Line1\r\nLine2",
		Attributes:             datatypes.JSON(`{"stock": 12}`),
		DetailedInfo:           datatypes.JSON(`{"origin": "Bandung"}`),
		ViewCount:              100,
		WaClicksCount:          20,
		MarketplaceClicksCount: 5,
		RekberClicksCount:      3,
		VideoViewsCount:        2,
	}
	prodA2 := models.Product{
		StoreID:             storeA.ID,
		Name:                "+SUM(A1:A5)",
		ProductType:         "service",
		Price:               security.MoneyFromRupiah(200000),
		IsActive:            true,
		IsShippingAvailable: false,
		Attributes:          datatypes.JSON(`{"stock_qty": 7}`),
		ViewCount:           50,
		WaClicksCount:       40,
	}
	prodA3 := models.Product{
		StoreID:      storeA.ID,
		Name:         "-2+3",
		ProductType:  "plant",
		Price:        security.MoneyFromRupiah(75000),
		IsActive:     false,
		ArchivedAt:   &archivedNow,
		DetailedInfo: datatypes.JSON(`{"stock": 4}`),
	}
	// Store B product — MUST NEVER leak into Store A exports!
	prodB := models.Product{
		StoreID:     storeB.ID,
		Name:        "SECRET-TENANT-B-ITEM",
		ProductType: "physical",
		Price:       security.MoneyFromRupiah(999000),
		IsActive:    true,
		ViewCount:   500,
	}
	for _, p := range []*models.Product{&prodA1, &prodA2, &prodA3, &prodB} {
		if err := db.Create(p).Error; err != nil {
			t.Fatalf("seed product %s: %v", p.Name, err)
		}
	}
	db.Create(&models.ProductImage{ProductID: prodA1.ID, ImageURL: "/storage/stores/1/img1.webp", SortOrder: 1})
	db.Create(&models.ProductImage{ProductID: prodA1.ID, ImageURL: "   ", SortOrder: 2})
	db.Create(&models.ProductVariant{ProductID: prodA1.ID, VariantName: "Large", SKU: "SKU-L", PriceOverride: &overridePrice, StockQty: 8, IsActive: true})
	db.Create(&models.ProductVariant{ProductID: prodA1.ID, VariantName: "Small", SKU: "", StockQty: 4, IsActive: true})

	// Daily analytics, product daily analytics, traffic sources (with custom source -> formatLabelWords), audience dimensions (with custom dim + hour).
	db.Create(&models.StoreDailyAnalytics{StoreID: storeA.ID, Date: today, UniqueVisitors: 40, StoreViews: 100, ProductViews: 60, Bounces: 120, WaClicks: 15, MarketplaceClicks: 10, RekberClicks: 5, VideoViews: 10})
	db.Create(&models.StoreDailyAnalytics{StoreID: storeB.ID, Date: today, UniqueVisitors: 999, StoreViews: 999})
	db.Create(&models.ProductDailyAnalytics{StoreID: storeA.ID, ProductID: prodA1.ID, Date: today, Views: 80, WaClicks: 12, MarketplaceClicks: 4, RekberClicks: 2, VideoViews: 1})
	db.Create(&models.ProductDailyAnalytics{StoreID: storeA.ID, ProductID: prodA2.ID, Date: today, Views: 10, DirectWaClicks: 25})
	db.Create(&models.StoreDailyTrafficSource{StoreID: storeA.ID, Date: today, Source: "@evil_partner", Views: 30, UniqueVisitors: 20, TotalActions: 40})
	db.Create(&models.StoreDailyTrafficSource{StoreID: storeA.ID, Date: today, Source: "", Views: 10, UniqueVisitors: 8, TotalActions: 2})
	db.Create(&models.StoreDailyTrafficSource{StoreID: storeB.ID, Date: today, Source: "SECRET_SOURCE_B", Views: 888})
	db.Create(&models.StoreDailyAudienceMetric{StoreID: storeA.ID, Date: today, DimensionType: "custom_segment", DimensionValue: "=IMPORTXML()", Views: 25, UniqueVisitors: 10, TotalActions: 30})
	db.Create(&models.StoreDailyAudienceMetric{StoreID: storeA.ID, Date: today, DimensionType: "hour", DimensionValue: "14", Views: 25, UniqueVisitors: 10, TotalActions: 5})
	db.Create(&models.StoreDailyAudienceMetric{StoreID: storeA.ID, Date: today, DimensionType: "city", DimensionValue: "   ", Views: 5})
	db.Create(&models.StoreDailyAudienceMetric{StoreID: storeB.ID, Date: today, DimensionType: "city", DimensionValue: "SECRET_CITY_B", Views: 777})

	// Nil argument guards on ExecuteAnalyticsExport must return error without panicking.
	var nilGuardBuf bytes.Buffer
	if _, _, err := ExecuteAnalyticsExport(nil, &storeA, "daily", "7d", ProductExportFilter{}, db); err == nil {
		t.Fatal("ExecuteAnalyticsExport(nil writer) must return error")
	}
	if _, _, err := ExecuteAnalyticsExport(&nilGuardBuf, nil, "daily", "7d", ProductExportFilter{}, db); err == nil {
		t.Fatal("ExecuteAnalyticsExport(nil store) must return error")
	}
	if _, _, err := ExecuteAnalyticsExport(&nilGuardBuf, &storeA, "daily", "7d", ProductExportFilter{}, nil); err == nil {
		t.Fatal("ExecuteAnalyticsExport(nil db) must return error")
	}

	// Metadata nil-store and slug sanitization checks.
	fnNil, ctNil := GetAnalyticsExportMetadata(nil, "daily", "7d")
	if !strings.Contains(fnNil, "-store-daily-7d-") || ctNil != "text/csv; charset=utf-8" {
		t.Fatalf("GetAnalyticsExportMetadata(nil) = (%q, %q)", fnNil, ctNil)
	}
	if got := sanitizeExportSlug(strings.Repeat("a", 80)); len(got) != 60 {
		t.Fatalf("sanitizeExportSlug truncation failed: len=%d", len(got))
	}
	if got := sanitizeExportSlug("!!!"); got != "store" {
		t.Fatalf("sanitizeExportSlug fallback = %q, want store", got)
	}
	for _, pType := range []string{"service", "digital", "food", "property", "fauna", "plant", "physical"} {
		if formatProductType(pType) == "" {
			t.Fatalf("empty label for product type %q", pType)
		}
	}

	// ExecuteAnalyticsExport across all 6 report types + unknown default -> ZIP.
	for _, tc := range []struct {
		reportType string
		period     string
		wantCT     string
		wantSubstr string
	}{
		{"daily", "7d", "text/csv; charset=utf-8", "Pengunjung Unik"},
		{"products", "30d", "text/csv; charset=utf-8", "'=HYPERLINK"},
		{"traffic_sources", "90d", "text/csv; charset=utf-8", "'@evil_partner"},
		{"audience", "all", "text/csv; charset=utf-8", "'=IMPORTXML()"},
		{"hourly", "30d", "text/csv; charset=utf-8", "14:00"},
		{"unknown_report_defaults_zip", "all-time", "application/zip", ""},
	} {
		var buf bytes.Buffer
		fn, ct, err := ExecuteAnalyticsExport(&buf, &storeA, tc.reportType, tc.period, ProductExportFilter{}, db)
		if err != nil {
			t.Fatalf("ExecuteAnalyticsExport(%s, %s) failed: %v", tc.reportType, tc.period, err)
		}
		if ct != tc.wantCT || fn == "" {
			t.Fatalf("ExecuteAnalyticsExport(%s) meta = (%q, %q), want ct=%q", tc.reportType, fn, ct, tc.wantCT)
		}
		if tc.wantCT == "application/zip" {
			zr, zErr := zip.NewReader(bytes.NewReader(buf.Bytes()), int64(buf.Len()))
			if zErr != nil {
				t.Fatalf("invalid zip output: %v", zErr)
			}
			if len(zr.File) != 6 {
				t.Fatalf("expected 6 files in analytics zip, got %d", len(zr.File))
			}
			for _, f := range zr.File {
				rc, _ := f.Open()
				raw, _ := io.ReadAll(rc)
				_ = rc.Close()
				body := string(raw)
				if strings.Contains(body, "SECRET-TENANT-B-ITEM") || strings.Contains(body, "SECRET_SOURCE_B") || strings.Contains(body, "SECRET_CITY_B") {
					t.Fatalf("multi-tenant leakage in zip entry %s", f.Name)
				}
			}
		} else {
			body := buf.String()
			if !strings.HasPrefix(body, "\xef\xbb\xbf") {
				t.Fatalf("%s CSV missing UTF-8 BOM", tc.reportType)
			}
			if tc.wantSubstr != "" && !strings.Contains(body, tc.wantSubstr) {
				t.Fatalf("%s CSV missing expected %q; got:\n%s", tc.reportType, tc.wantSubstr, body)
			}
			if strings.Contains(body, "SECRET-TENANT-B-ITEM") || strings.Contains(body, "SECRET_SOURCE_B") || strings.Contains(body, "SECRET_CITY_B") {
				t.Fatalf("multi-tenant leakage in %s CSV", tc.reportType)
			}
		}
	}

	// Exercise all sort modes & filters in ExportProductsPerformanceCSVWithPeriod (both period-scoped and all-time).
	for _, sortOpt := range []string{"price_desc", "price_asc", "actions", "ctr", "views"} {
		var pBuf bytes.Buffer
		if err := ExportProductsPerformanceCSVWithPeriod(&pBuf, &storeA, "30d", 30, false, ProductExportFilter{Sort: sortOpt}, db); err != nil {
			t.Fatalf("period sort %s failed: %v", sortOpt, err)
		}
	}
	var filtBuf bytes.Buffer
	if err := ExportProductsPerformanceCSV(&filtBuf, &storeA, ProductExportFilter{ProductType: "food", Search: "HYPERLINK", Sort: "price_desc"}, db); err != nil {
		t.Fatalf("all-time filtered product export failed: %v", err)
	}
	if !strings.Contains(filtBuf.String(), "'=HYPERLINK") || strings.Contains(filtBuf.String(), "+SUM") {
		t.Fatalf("unexpected filtered product export:\n%s", filtBuf.String())
	}

	// Catalog export helpers (FormatGalleryImages, CalculateMainStock, FormatVariantsSummary, ExportCatalogCSV, BuildExportProducts).
	var preloaded []models.Product
	if err := db.Preload("Category").Preload("Images").Preload("Variants").Where("store_id = ?", storeA.ID).Order("id ASC").Find(&preloaded).Error; err != nil {
		t.Fatal(err)
	}
	if got := FormatGalleryImages(nil); got != "-" {
		t.Fatalf("FormatGalleryImages(nil) = %q", got)
	}
	if got := FormatGalleryImages([]models.ProductImage{{ImageURL: "  "}}); got != "-" {
		t.Fatalf("FormatGalleryImages(blank) = %q", got)
	}
	if got := FormatGalleryImages(preloaded[0].Images); got != "/storage/stores/1/img1.webp" {
		t.Fatalf("FormatGalleryImages(valid) = %q", got)
	}
	if got := CalculateMainStock(&preloaded[0]); got != 12 { // 8 + 4 from variants
		t.Fatalf("CalculateMainStock(variants) = %d, want 12", got)
	}
	if got := CalculateMainStock(&preloaded[1]); got != 7 { // Attributes["stock_qty"]
		t.Fatalf("CalculateMainStock(stock_qty) = %d, want 7", got)
	}
	if got := CalculateMainStock(&preloaded[2]); got != 4 { // DetailedInfo["stock"]
		t.Fatalf("CalculateMainStock(detailed_info) = %d, want 4", got)
	}
	if got := CalculateMainStock(&models.Product{Attributes: datatypes.JSON(`{"stock": 19}`)}); got != 19 {
		t.Fatalf("CalculateMainStock(attributes stock) = %d, want 19", got)
	}
	if got := CalculateMainStock(&models.Product{}); got != 0 {
		t.Fatalf("CalculateMainStock(empty) = %d, want 0", got)
	}
	if got := FormatVariantsSummary(preloaded[0].Variants); !strings.Contains(got, "Rp150000") || !strings.Contains(got, "SKU: -") {
		t.Fatalf("FormatVariantsSummary = %q", got)
	}

	var catCSV bytes.Buffer
	if err := ExportCatalogCSV(&catCSV, &storeA, preloaded); err != nil {
		t.Fatalf("ExportCatalogCSV failed: %v", err)
	}
	rows, err := csv.NewReader(strings.NewReader(strings.TrimPrefix(catCSV.String(), "\xef\xbb\xbf"))).ReadAll()
	if err != nil || len(rows) != 4 { // 1 header + 3 products
		t.Fatalf("ExportCatalogCSV rows = (%d, %v)", len(rows), err)
	}
	if rows[1][1] != "'=HYPERLINK(\"http://evil\",\"Klik\")" || rows[2][1] != "'+SUM(A1:A5)" || rows[3][1] != "'-2+3" {
		t.Fatalf("formula injection sanitization mismatch: %q, %q, %q", rows[1][1], rows[2][1], rows[3][1])
	}
	exportedJSON := BuildExportProducts(preloaded)
	if len(exportedJSON) != 3 || len(exportedJSON[0].Images) != 1 || len(exportedJSON[0].Variants) != 2 {
		t.Fatalf("BuildExportProducts unexpected output: %+v", exportedJSON)
	}
}

func TestPaymentPolicyTimezoneAndStorageDeletionHardening(t *testing.T) {
	db := openExportHardeningDB(t)

	// 1. Payment policy settings resolution across maintenance, combined, manual, and gateway modes.
	if p := LoadPlatformPaymentPolicy(nil); p.SystemMode != "gateway_aulaa" || !p.AllowsGatewayAulaa() || p.AllowsManual() {
		t.Fatalf("default nil-db policy mismatch: %+v", p)
	}
	for _, tc := range []struct {
		raw string
		def bool
		out bool
	}{
		{"", true, true},
		{"1", false, true},
		{"off", true, false},
		{"invalid_flag", true, true},
	} {
		if got := ParseBoolSettingFlag(tc.raw, tc.def); got != tc.out {
			t.Fatalf("ParseBoolSettingFlag(%q,%v) = %v, want %v", tc.raw, tc.def, got, tc.out)
		}
	}
	if PaymentModeFamily("unknown_mode") != "unknown" || PaymentModeFamily("maintenance") != "maintenance" {
		t.Fatal("PaymentModeFamily mismatch")
	}

	seedSettings := func(kv map[string]string) {
		db.Where("1 = 1").Delete(&models.Setting{})
		for k, v := range kv {
			db.Create(&models.Setting{Key: k, Value: v})
		}
	}

	seedSettings(map[string]string{"payment_system_mode": "maintenance"})
	maintPolicy := LoadPlatformPaymentPolicy(db)
	if !maintPolicy.IsMaintenance() {
		t.Fatal("expected maintenance policy")
	}
	if _, _, _, err := ValidatePaidCheckoutSelection(maintPolicy, "gateway_aulaa", "qris"); err == nil {
		t.Fatal("expected maintenance rejection")
	}

	seedSettings(map[string]string{
		"payment_system_mode":            "combined",
		"payment_gateway_aulaa_enabled":  "1",
		"payment_manual_enabled":         "1",
		"payment_manual_qris_enabled":    "1",
		"payment_manual_bank_enabled":    "1",
		"payment_manual_ewallet_enabled": "1",
		"payment_qris_manual_merchant":   "Catavor QRIS",
		"payment_bank_name":              "Mandiri",
		"payment_bank_account":           "112233",
		"payment_bank_holder":            "PT Catavor",
		"payment_ewallet_provider":       "OVO",
		"payment_ewallet_number":         "08123",
		"payment_ewallet_holder":         "PT Catavor",
		"payment_aulaa_channel_qris":     "0",
		"payment_aulaa_channel_va":       "1",
		"payment_aulaa_channel_ewallet":  "1",
		"payment_aulaa_channel_cc":       "1",
	})
	comb := LoadPlatformPaymentPolicy(db)
	if comb.ManualBankName != "Mandiri" || comb.FirstEnabledAulaaCategory() != "va" || !comb.IsAulaaCategoryEnabled("cc") || comb.IsAulaaCategoryEnabled("unknown_cat") {
		t.Fatalf("combined policy fields mismatch: %+v", comb)
	}
	if desc := comb.DescribeActiveManualMethods(); !strings.Contains(desc, "QRIS Manual") || !strings.Contains(desc, "E-Wallet Manual") {
		t.Fatalf("DescribeActiveManualMethods(3) = %q", desc)
	}
	if !ManualMethodNeedsUniqueCode("manual_ewallet") || ManualMethodNeedsUniqueCode("qris") {
		t.Fatal("ManualMethodNeedsUniqueCode mismatch")
	}
	if ManualPaymentModeForMethod("ewallet") != "manual_ewallet" || ManualPaymentModeForMethod("bank") != "manual_bank" {
		t.Fatal("ManualPaymentModeForMethod mismatch")
	}

	// ValidatePaidCheckoutSelection edge matrix.
	if fam, mode, meth, err := ValidatePaidCheckoutSelection(comb, "", "qris"); err != nil || fam != "manual" || mode != "manual_qris" || meth != "qris" {
		t.Fatalf("combined qris fallback to manual when AulaaQRIS=false: got (%q,%q,%q,%v)", fam, mode, meth, err)
	}
	if fam, _, meth, err := ValidatePaidCheckoutSelection(comb, "", "bank_transfer"); err != nil || fam != "manual" || meth != "bank" {
		t.Fatalf("combined bank inference: got (%q,%q,%v)", fam, meth, err)
	}
	if fam, _, meth, err := ValidatePaidCheckoutSelection(comb, "", ""); err != nil || fam != "gateway_aulaa" || meth != "va" {
		t.Fatalf("combined empty inference: got (%q,%q,%v)", fam, meth, err)
	}
	if _, _, _, err := ValidatePaidCheckoutSelection(comb, "invalid_mode", "qris"); err == nil {
		t.Fatal("invalid requested mode must fail")
	}
	if _, _, _, err := ValidatePaidCheckoutSelection(comb, "manual", "crypto"); err == nil {
		t.Fatal("unsupported manual method must fail")
	}
	if _, _, _, err := ValidatePaidCheckoutSelection(comb, "gateway_aulaa", "qris"); err == nil {
		t.Fatal("disabled gateway channel qris must fail")
	}

	// Single-family manual_ewallet policy + disabled channel rejection.
	seedSettings(map[string]string{
		"payment_system_mode":            "manual_ewallet",
		"payment_manual_qris_enabled":    "0",
		"payment_manual_bank_enabled":    "0",
		"payment_manual_ewallet_enabled": "1",
	})
	manOnly := LoadPlatformPaymentPolicy(db)
	if fam, mode, meth, err := ValidatePaidCheckoutSelection(manOnly, "", ""); err != nil || fam != "manual" || mode != "manual_ewallet" || meth != "ewallet" {
		t.Fatalf("manual_ewallet inference: got (%q,%q,%q,%v)", fam, mode, meth, err)
	}
	if _, _, _, err := ValidatePaidCheckoutSelection(manOnly, "gateway_aulaa", "va"); err == nil {
		t.Fatal("gateway request when manual-only must fail")
	}
	if _, _, _, err := ValidatePaidCheckoutSelection(manOnly, "manual", "bank"); err == nil {
		t.Fatal("disabled manual bank must fail")
	}
	if manOnly.FirstEnabledManualMethod() != "ewallet" || manOnly.DescribeActiveManualMethods() != "E-Wallet Manual" {
		t.Fatalf("manual-only description mismatch: %q / %q", manOnly.FirstEnabledManualMethod(), manOnly.DescribeActiveManualMethods())
	}

	// Zero-channels enabled policy triggers maintenance error.
	disabledAll := PlatformPaymentPolicy{SystemMode: "combined", GatewayAulaaEnabled: false, ManualEnabled: false}
	if _, _, _, err := ValidatePaidCheckoutSelection(disabledAll, "", ""); err == nil {
		t.Fatal("both families disabled must fail")
	}

	// FormatGatewayIssueGuidance & FormatOrderPaymentChannelLabel coverage across branches.
	for _, kind := range []string{"uninitialized", "ad_not_configured", "ad_unavailable", "unavailable", "not_configured"} {
		for _, allowFree := range []bool{false, true} {
			msgYes, hasManual := FormatGatewayIssueGuidance(comb, kind, allowFree)
			if !hasManual || msgYes == "" {
				t.Fatalf("expected manual guidance for kind=%s allowFree=%v", kind, allowFree)
			}
			msgNo, hasManualNo := FormatGatewayIssueGuidance(disabledAll, kind, allowFree)
			if hasManualNo || msgNo == "" {
				t.Fatalf("expected no-manual guidance for kind=%s allowFree=%v", kind, allowFree)
			}
		}
	}
	for _, tc := range [][3]string{
		{"coupon_free", "", ""},
		{"gateway_aulaa", "qris", "aulaa"},
		{"gateway_aulaa", "dana", "aulaa"},
		{"gateway_aulaa", "ovo", "aulaa"},
		{"gateway_aulaa", "gopay", "aulaa"},
		{"gateway_aulaa", "shopeepay", "aulaa"},
		{"gateway_aulaa", "linkaja", "aulaa"},
		{"gateway_aulaa", "ewallet", "aulaa"},
		{"gateway_aulaa", "va", "aulaa"},
		{"gateway_aulaa", "bca_va", "aulaa"},
		{"gateway_aulaa", "cc", "aulaa"},
		{"gateway_aulaa", "alfamart", "aulaa"},
		{"gateway_aulaa", "indomaret", "aulaa"},
		{"gateway_aulaa", "other_pay", "aulaa"},
		{"manual_qris", "qris", ""},
		{"manual_ewallet", "ewallet", ""},
		{"manual_bank", "bank", ""},
	} {
		if lbl := FormatOrderPaymentChannelLabel(tc[0], tc[1], tc[2]); lbl == "" {
			t.Fatalf("empty channel label for %v", tc)
		}
	}

	// 2. Timezone helpers coverage.
	for _, tc := range []struct {
		raw  string
		want string
		ok   bool
	}{
		{"", DefaultStoreTimezone, false},
		{"Local", DefaultStoreTimezone, false},
		{"WIB", "Asia/Jakarta", true},
		{"WITA", "Asia/Makassar", true},
		{"WIT", "Asia/Jayapura", true},
		{"UTC", "UTC", true},
		{"Asia/Tokyo", "Asia/Tokyo", true},
		{"Invalid/Zone", DefaultStoreTimezone, false},
	} {
		if got := NormalizeIANATimezone(tc.raw); got != tc.want {
			t.Fatalf("NormalizeIANATimezone(%q) = %q, want %q", tc.raw, got, tc.want)
		}
		if got := IsValidIANATimezone(tc.raw); got != tc.ok {
			t.Fatalf("IsValidIANATimezone(%q) = %v, want %v", tc.raw, got, tc.ok)
		}
	}
	if _, tz := ResolveStoreLocation(nil); tz != DefaultStoreTimezone {
		t.Fatalf("ResolveStoreLocation(nil) = %q", tz)
	}
	if _, tz := ResolveStoreLocation(&models.Store{RegistrationTimezone: "Asia/Jayapura"}); tz != "Asia/Jayapura" {
		t.Fatalf("ResolveStoreLocation(registration fallback) = %q", tz)
	}
	if FormatUTCOffset(0) != "UTC" || FormatUTCOffset(5*3600+1800) != "UTC+05:30" || FormatUTCOffset(-5*3600) != "UTC-05:00" {
		t.Fatal("FormatUTCOffset mismatch")
	}
	refT := time.Date(2026, 6, 15, 12, 0, 0, 0, time.UTC)
	if TimezoneShortLabel("Asia/Jakarta", refT) != "WIB" ||
		TimezoneShortLabel("Asia/Makassar", refT) != "WITA" ||
		TimezoneShortLabel("Asia/Jayapura", refT) != "WIT" ||
		TimezoneShortLabel("UTC", refT) != "UTC" ||
		TimezoneShortLabel("Asia/Tokyo", refT) == "" ||
		TimezoneShortLabel("Asia/Kolkata", refT) == "" ||
		TimezoneShortLabel("Etc/GMT+5", refT) == "" {
		t.Fatal("TimezoneShortLabel mismatch")
	}
	if FormatTimestampInTimezone(time.Time{}, "Asia/Jakarta", time.RFC3339) != "-" {
		t.Fatal("FormatTimestampInTimezone(zero) must return '-'")
	}
	if got := FormatTimestampInTimezone(refT, "Asia/Makassar", "2006-01-02 15:04"); !strings.HasSuffix(got, " WITA") {
		t.Fatalf("FormatTimestampInTimezone = %q", got)
	}

	// 3. Storage deletion & sweeper & buffer guards.
	if err := DeleteStoreRecords(nil); err != nil {
		t.Fatalf("DeleteStoreRecords(empty ids) = %v", err)
	}
	if err := DeleteStoreRecords(nil, 1); err == nil {
		t.Fatal("DeleteStoreRecords(nil tx, 1) must error")
	}
	if err := DeleteStoreRecords(db, 0); err == nil {
		t.Fatal("DeleteStoreRecords(db, 0) must error")
	}
	if err := RemoveStoreMedia(context.Background(), db, nil, nil, 0); err == nil {
		t.Fatal("RemoveStoreMedia(0) must error")
	}
	if err := RemoveStoreMedia(context.Background(), nil, nil, nil, 1); err == nil {
		t.Fatal("RemoveStoreMedia(nil db) must error")
	}
	if storeMediaKey("/storage/stores/7/a.webp", 7) == "" || storeMediaKey("/storage/stores/8/a.webp", 7) != "" {
		t.Fatal("storeMediaKey isolation mismatch")
	}
	if !IsInternalStorageReference("/storage/stores/1/a.webp") || IsInternalStorageReference("") || IsInternalStorageReference("https://cdn.example.com/pic.jpg") {
		t.Fatal("IsInternalStorageReference mismatch")
	}

	// RemoveStoreMedia local directory cleanup using t.TempDir() (zero leaked temp dirs).
	autoDB := openAutomationTestDB(t)
	tmpRoot := t.TempDir()
	pubDir := filepath.Join(tmpRoot, "public")
	privDir := filepath.Join(tmpRoot, "private")
	storeDir := filepath.Join(pubDir, "stores", "77")
	if err := os.MkdirAll(storeDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(storeDir, "old.webp"), []byte("x"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := autoDB.Exec("INSERT INTO pending_store_media_deletions(store_id) VALUES (77)").Error; err != nil {
		t.Fatal(err)
	}
	localCfg := &config.Config{StorageDriver: "local", StorageLocalRoot: pubDir, StoragePrivateRoot: privDir}
	if err := RemoveStoreMedia(context.Background(), autoDB, nil, localCfg, 77); err != nil {
		t.Fatalf("RemoveStoreMedia local cleanup failed: %v", err)
	}
	if _, err := os.Stat(storeDir); !os.IsNotExist(err) {
		t.Fatalf("expected storeDir %s removed, stat err=%v", storeDir, err)
	}

	// Storage sweeper & product view buffer & trending nil-DB guards.
	if n, err := RunStorageSweepErr(nil); n != 0 || err != nil {
		t.Fatalf("RunStorageSweepErr(nil) = (%d, %v)", n, err)
	}
	if n := RunStorageSweep(nil); n != 0 {
		t.Fatalf("RunStorageSweep(nil) = %d", n)
	}
	if err := CalculateRolling7DayTrendingScores(nil); err == nil {
		t.Fatal("CalculateRolling7DayTrendingScores(nil) must error")
	}
	if n, err := FlushProductViewDeltas(context.Background(), nil); n != 0 || err != nil {
		t.Fatalf("FlushProductViewDeltas(nil) = (%d, %v)", n, err)
	}
	StartProductViewFlusher(context.Background(), nil, 0)
	flusherCtx, flusherCancel := context.WithCancel(context.Background())
	StartProductViewFlusher(flusherCtx, db, 15*time.Millisecond)
	time.Sleep(40 * time.Millisecond)
	flusherCancel()
	time.Sleep(15 * time.Millisecond)
}

func TestTelegramNotifier_RoutingRedactionDedupAndDeliveryHardening(t *testing.T) {
	// Save & restore package globals cleanly.
	origBase := telegramAPIBaseURL
	origQueue := telegramQueue
	t.Cleanup(func() {
		telegramAPIBaseURL = origBase
		telegramQueue = origQueue
		telegramDedupMu.Lock()
		telegramDedup = make(map[string]int64)
		telegramDedupMu.Unlock()
	})

	// Pure helper assertions.
	if formatRupiahSimple(security.MoneyFromRupiah(-1250000)) != "-Rp 1.250.000" {
		t.Fatalf("formatRupiahSimple negative = %q", formatRupiahSimple(security.MoneyFromRupiah(-1250000)))
	}
	if maskEmailForAlert("") != "-" || maskEmailForAlert("notanemail") != "***" || maskEmailForAlert("a@b.id") != "a***@b.id" || maskEmailForAlert("ops@catavor.id") != "o***@catavor.id" {
		t.Fatal("maskEmailForAlert mismatch")
	}
	if truncateTextForAlert("   ", 10) != "-" || truncateTextForAlert("hello   world", 5) != "hello..." {
		t.Fatal("truncateTextForAlert mismatch")
	}
	redacted := redactTelegramErr(errors.New("Post https://api.telegram.org/botSECRET123/sendMessage: timeout SECRET123"), "SECRET123")
	if strings.Contains(redacted.Error(), "SECRET123") || !strings.Contains(redacted.Error(), "/bot[REDACTED]") {
		t.Fatalf("redactTelegramErr leaked token: %v", redacted)
	}
	if redactTelegramErr(nil, "tok") != nil {
		t.Fatal("redactTelegramErr(nil) must return nil")
	}

	// Shared-bot sub-room without THREAD_ID must return unconfigured target to prevent leaking to General topic.
	t.Setenv("TELEGRAM_TX_BOT_TOKEN", "shared-tx-token")
	t.Setenv("TELEGRAM_CHAT_ID", "-100999888")
	t.Setenv("TELEGRAM_REG_BOT_TOKEN", "")
	t.Setenv("TELEGRAM_REG_THREAD_ID", "")
	if tgt := loadTelegramTarget("REG"); tgt.isConfigured() {
		t.Fatalf("expected unconfigured REG target without thread ID, got %+v", tgt)
	}

	// Mock Telegram Bot API supporting 200 OK, 429 retry-after, and 500 error.
	var callCount int32
	var forceMode atomic.Int32 // 0=200, 1=429-then-200, 2=500
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		n := atomic.AddInt32(&callCount, 1)
		mode := forceMode.Load()
		if mode == 1 && n == 1 {
			w.WriteHeader(http.StatusTooManyRequests)
			_ = json.NewEncoder(w).Encode(map[string]interface{}{
				"parameters": map[string]int{"retry_after": 1},
			})
			return
		}
		if mode == 2 {
			w.WriteHeader(http.StatusInternalServerError)
			return
		}
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"ok":true}`))
	}))
	defer srv.Close()
	telegramAPIBaseURL = srv.URL

	// 1. Direct sendTelegramJob: 429 retry -> 200 + >3900-rune truncation + thread ID.
	forceMode.Store(1)
	tgt := telegramTarget{BotToken: "tok-1", ChatID: "-1001", ThreadID: 42}
	if err := sendTelegramJob(telegramMessageJob{target: tgt, text: strings.Repeat("A", 4000)}); err != nil {
		t.Fatalf("sendTelegramJob 429 retry failed: %v", err)
	}
	if atomic.LoadInt32(&callCount) != 2 {
		t.Fatalf("expected 2 HTTP calls for 429 retry, got %d", atomic.LoadInt32(&callCount))
	}

	// 2. Non-2xx returns error; unconfigured target is no-op.
	forceMode.Store(2)
	if err := sendTelegramJob(telegramMessageJob{target: tgt, text: "fail"}); err == nil {
		t.Fatal("expected error on Telegram 500 status")
	}
	if err := sendTelegramJob(telegramMessageJob{target: telegramTarget{}, text: "skip"}); err != nil {
		t.Fatalf("unconfigured sendTelegramJob should be no-op: %v", err)
	}

	// 3. Intercept queued notifications deterministically using a local buffered channel.
	forceMode.Store(0)
	localQ := make(chan telegramMessageJob, 32)
	telegramQueue = localQ

	t.Setenv("TELEGRAM_REG_THREAD_ID", "11")
	t.Setenv("TELEGRAM_TICKET_THREAD_ID", "12")
	t.Setenv("TELEGRAM_REPORT_THREAD_ID", "13")
	t.Setenv("TELEGRAM_ERR_BOT_TOKEN", "err-bot-token")

	db := openExportHardeningDB(t)
	owner := models.User{Name: "TG Owner", Email: "tg-owner@catavor.test"}
	googleID := "google-sub-123"
	owner.GoogleID = &googleID
	db.Create(&owner)
	store := models.Store{UserID: owner.ID, Slug: "tg-store", StoreTitle: "Toko TG", Plan: "pro"}
	db.Create(&store)

	subOrder := &models.SubscriptionOrder{
		ID:              101,
		StoreID:         store.ID,
		OrderNumber:     "INV-TG-101",
		PlanCode:        "pro",
		DurationMonths:  1,
		FinalAmount:     security.MoneyFromRupiah(99000),
		PaymentStatus:   "pending_verification",
		RejectionReason: "Bukti tidak jelas",
	}
	NotifyTelegramSubscriptionPaid(db, subOrder, "manual_approve")
	NotifyTelegramSubscriptionPaid(db, subOrder, "manual_approve") // deduped
	NotifyTelegramSubscriptionPendingVerification(db, subOrder)
	NotifyTelegramSubscriptionRejected(db, subOrder)
	NotifyTelegramAdOrderPaid(201, store.ID, "Promo Lebaran", security.MoneyFromRupiah(50000), 7)
	NotifyTelegramAdOrderPending(202, store.ID, store.StoreTitle, security.MoneyFromRupiah(50000))
	NotifyTelegramAdOrderRejected(203, store.ID, "Promo Lebaran", security.MoneyFromRupiah(50000), "Nominal kurang")
	NotifyTelegramStoreRegistered(&owner, &store, subOrder)

	sid := store.ID
	pid := uint(55)
	NotifyTelegramSupportTicketCreated(&models.SupportTicket{ID: 301, TicketNumber: "TKT-301", StoreID: &sid, Category: "billing", Priority: "high", Subject: "Butuh bantuan"})
	NotifyTelegramSupportTicketReply(&models.SupportTicket{ID: 301, TicketNumber: "TKT-301", Subject: "Butuh bantuan"}, "Budi", store.Slug, "Sudah saya upload")
	NotifyTelegramSupportSLABreach(3)
	NotifyTelegramReportCreated(&models.Report{
		ID: 401, ReportNumber: "RPT-401", StoreTitle: store.StoreTitle, StoreSlug: store.Slug,
		TargetType: "item", ProductID: &pid, ItemName: "Produk Uji", ReasonLabel: "Konten terlarang", ReasonCategory: "policy",
	}, 2)
	NotifyTelegramSystemError("", "db pool exhausted")

	// Guard nil/zero paths do not panic or enqueue.
	NotifyTelegramSubscriptionPaid(db, nil, "x")
	NotifyTelegramAdOrderPaid(0, store.ID, "x", security.ZeroMoney(), 1)
	NotifyTelegramStoreRegistered(nil, nil, nil)
	NotifyTelegramSupportTicketCreated(nil)
	NotifyTelegramSupportTicketReply(nil, "", "", "")
	NotifyTelegramSupportSLABreach(0)
	NotifyTelegramReportCreated(nil, 0)
	NotifyTelegramSystemError("src", "   ")

	if got := len(localQ); got != 12 {
		t.Fatalf("expected 12 distinct Telegram notifications enqueued, got %d", got)
	}
	// Verify full queue drops safely without blocking.
	fullQ := make(chan telegramMessageJob, 1)
	fullQ <- telegramMessageJob{target: tgt, text: "already-full"}
	telegramQueue = fullQ
	enqueueTelegramJob(tgt, "dropped-safely")
}
