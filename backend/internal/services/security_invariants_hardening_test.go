package services

import (
	"context"
	"strings"
	"testing"

	"catavor-backend/internal/models"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestPaymentPolicy_FirstEnabledChannelsAndCategories(t *testing.T) {
	manualCases := []struct {
		name   string
		policy PlatformPaymentPolicy
		want   string
	}{
		{"bank_first", PlatformPaymentPolicy{ManualBankEnabled: true, ManualQRISEnabled: true}, "bank"},
		{"qris_fallback", PlatformPaymentPolicy{ManualQRISEnabled: true, ManualEWalletEnabled: true}, "qris"},
		{"ewallet_fallback", PlatformPaymentPolicy{ManualEWalletEnabled: true}, "ewallet"},
		{"none_enabled", PlatformPaymentPolicy{}, ""},
	}
	for _, tc := range manualCases {
		if got := tc.policy.FirstEnabledManualMethod(); got != tc.want {
			t.Fatalf("%s: FirstEnabledManualMethod() = %q, want %q", tc.name, got, tc.want)
		}
	}

	aulaaCases := []struct {
		name   string
		policy PlatformPaymentPolicy
		want   string
	}{
		{"qris_first", PlatformPaymentPolicy{AulaaQRIS: true, AulaaVA: true}, "qris"},
		{"va_fallback", PlatformPaymentPolicy{AulaaVA: true, AulaaEWallet: true}, "va"},
		{"ewallet_fallback", PlatformPaymentPolicy{AulaaEWallet: true, AulaaCC: true}, "ewallet"},
		{"cc_fallback", PlatformPaymentPolicy{AulaaCC: true}, "cc"},
		{"none_enabled", PlatformPaymentPolicy{}, ""},
	}
	for _, tc := range aulaaCases {
		if got := tc.policy.FirstEnabledAulaaCategory(); got != tc.want {
			t.Fatalf("%s: FirstEnabledAulaaCategory() = %q, want %q", tc.name, got, tc.want)
		}
	}
}

func TestEmailTemplates_StorageLimitAndOrderStatusLabels(t *testing.T) {
	storageCases := []struct {
		bytes int64
		want  string
	}{
		{0, "100 MB"},
		{-1024, "100 MB"},
		{512, "1 MB"},
		{250 * 1024 * 1024, "250 MB"},
		{2 * 1024 * 1024 * 1024, "2 GB"},
		{int64(1.5 * 1024 * 1024 * 1024), "1.5 GB"},
	}
	for _, tc := range storageCases {
		if got := formatEmailStorageLimit(tc.bytes); got != tc.want {
			t.Fatalf("formatEmailStorageLimit(%d) = %q, want %q", tc.bytes, got, tc.want)
		}
	}

	statusCases := []struct {
		order *models.SubscriptionOrder
		want  string
	}{
		{nil, "Menunggu Pembayaran"},
		{&models.SubscriptionOrder{PaymentStatus: "pending_verification"}, "Menunggu Verifikasi Tim Finance (Est. 1x24 Jam)"},
		{&models.SubscriptionOrder{PaymentStatus: "paid"}, "Lunas & Terverifikasi"},
		{&models.SubscriptionOrder{PaymentStatus: "rejected"}, "Ditolak"},
		{&models.SubscriptionOrder{PaymentStatus: "expired"}, "Kedaluwarsa"},
		{&models.SubscriptionOrder{PaymentStatus: "pending_payment"}, "Menunggu Pembayaran"},
	}
	for _, tc := range statusCases {
		if got := orderPaymentStatusLabel(tc.order); got != tc.want {
			t.Fatalf("orderPaymentStatusLabel(%+v) = %q, want %q", tc.order, got, tc.want)
		}
	}
}

func TestStoreDeletionAndRetention_DefensiveGuardsAndCrossTenantCampaignBlock(t *testing.T) {
	// Guard assertions: nil DB / zero IDs / empty slice
	if err := DeleteStoreRecords(nil); err != nil {
		t.Fatalf("empty storeIDs should return nil, got %v", err)
	}
	if err := DeleteStoreRecords(nil, 1); err == nil {
		t.Fatal("nil tx with storeID must error")
	}
	if err := QueueClosedAccountMedia(nil, 1, nil); err == nil {
		t.Fatal("QueueClosedAccountMedia nil tx must error")
	}
	if err := RemoveClosedAccountMedia(context.Background(), nil, nil, nil, 1); err == nil {
		t.Fatal("RemoveClosedAccountMedia nil db must error")
	}
	if _, err := PreviewTicketRetention(nil, 35); err == nil {
		t.Fatal("PreviewTicketRetention nil db must error")
	}

	// SQLite in-memory check for zero storeID / zero ownerID / cross-tenant ad campaign guard
	db, err := gorm.Open(sqlite.Open("file::memory:?cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatal(err)
	}
	if err := db.Exec(`CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY, store_id INTEGER)`).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Exec(`CREATE TABLE IF NOT EXISTS ad_campaigns (id INTEGER PRIMARY KEY, store_id INTEGER, target_store_id INTEGER, target_product_id INTEGER)`).Error; err != nil {
		t.Fatal(err)
	}

	if err := DeleteStoreRecords(db, 0); err == nil {
		t.Fatal("zero storeID must error")
	}
	if err := QueueClosedAccountMedia(db, 0, nil); err == nil {
		t.Fatal("zero ownerID in QueueClosedAccountMedia must error")
	}
	if err := RemoveClosedAccountMedia(context.Background(), db, nil, nil, 0); err != nil {
		t.Fatalf("zero ownerID in RemoveClosedAccountMedia should no-op cleanly, got %v", err)
	}

	// Seed foreign campaign (store 2 targeting store 1) -> DeleteStoreRecords(db, 1) must refuse!
	if err := db.Exec(`INSERT INTO ad_campaigns(id, store_id, target_store_id, target_product_id) VALUES (1, 2, 1, NULL)`).Error; err != nil {
		t.Fatal(err)
	}
	err = DeleteStoreRecords(db, 1)
	if err == nil || !strings.Contains(err.Error(), "outside the deletion scope") {
		t.Fatalf("expected foreign-campaign isolation guard error, got %v", err)
	}
}
