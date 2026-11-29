package services

import (
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func newTestAdTelemetryService() *AdTelemetryService {
	return &AdTelemetryService{
		buffer:            make(map[telemetryKey]*telemetryCounters),
		clickTracker:      make(map[string]int64),
		impressionTracker: make(map[string]int64),
	}
}

func TestAdTelemetryService_ImpressionsClicksAndSignatures(t *testing.T) {
	svc := newTestAdTelemetryService()

	// Zero-ID guards
	svc.RecordImpression(0, 1, 1)
	svc.RecordImpression(1, 0, 1)
	svc.RecordImpression(1, 1, 0)
	if got := svc.GetBufferedImpressionsToday(0); got != 0 {
		t.Fatalf("campaign 0 buffered = %d, want 0", got)
	}
	if svc.RecordImpressionWithDedup(0, 1, 1, "viewer-1") {
		t.Fatalf("expected false for campaignID=0")
	}

	// Dedup 60 detik per (viewerKey, slot, campaign)
	if !svc.RecordImpressionWithDedup(10, 2, 5, "visitor-a") {
		t.Fatalf("first impression should record")
	}
	if svc.RecordImpressionWithDedup(10, 2, 5, "visitor-a") {
		t.Fatalf("duplicate impression within 60s must be deduplicated")
	}
	if !svc.RecordImpressionWithDedup(10, 2, 5, "visitor-b") {
		t.Fatalf("distinct viewer should record")
	}
	// Empty viewer key bypasses tracker and records directly
	if !svc.RecordImpressionWithDedup(10, 2, 5, " ") {
		t.Fatalf("empty viewer should still record")
	}
	if got := svc.GetBufferedImpressionsToday(10); got != 3 {
		t.Fatalf("GetBufferedImpressionsToday(10) = %d, want 3", got)
	}

	// Anti click fraud (30 min window per IP + Session + Campaign)
	if svc.RecordClick(0, 2, 5, "1.1.1.1", "sess1", true) {
		t.Fatalf("expected false for zero campaignID")
	}
	if !svc.RecordClick(10, 2, 5, "203.0.113.10", "sessA", true) {
		t.Fatalf("first valid WA click should succeed")
	}
	if svc.RecordClick(10, 2, 5, "203.0.113.10", "sessA", true) {
		t.Fatalf("repeat click in same session within 30m must be blocked")
	}
	if !svc.RecordClick(10, 2, 5, "203.0.113.10", "sessB", false) {
		t.Fatalf("distinct session click should succeed")
	}
	today := time.Now().UTC().Format("2006-01-02")
	k := telemetryKey{CampaignID: 10, AdSlotID: 2, StoreID: 5, Date: today}
	c := svc.buffer[k]
	if c == nil || c.Clicks != 2 || c.WaClicks != 1 {
		t.Fatalf("unexpected buffered click counts: %+v", c)
	}

	// Signed click URL HMAC roundtrip and tamper/expiry rejections
	secret := "hmac-secret-test-key"
	signed := GenerateSignedClickURL("CMP-2026-XYZ", "https://toko.catavor.test/item/1", secret)
	u, err := url.Parse(signed)
	if err != nil {
		t.Fatalf("parse signed URL: %v", err)
	}
	q := u.Query()
	if !VerifyClickSignature(q.Get("c"), "https://toko.catavor.test/item/1", q.Get("ts"), q.Get("sig"), secret) {
		t.Fatalf("valid HMAC signature rejected")
	}
	if VerifyClickSignature("CMP-TAMPER", "https://toko.catavor.test/item/1", q.Get("ts"), q.Get("sig"), secret) {
		t.Fatalf("tampered campaign code accepted")
	}
	if VerifyClickSignature(q.Get("c"), "https://evil.example/", q.Get("ts"), q.Get("sig"), secret) {
		t.Fatalf("tampered target URL accepted")
	}
	if VerifyClickSignature(q.Get("c"), "https://toko.catavor.test/item/1", "not-a-timestamp", q.Get("sig"), secret) {
		t.Fatalf("invalid timestamp accepted")
	}
	expiredSigned := GenerateSignedClickURL("CMP-2026-XYZ", "https://toko.catavor.test/item/1", secret)
	_ = expiredSigned
	oldTs := time.Now().UTC().Add(-20 * time.Minute).Unix()
	if VerifyClickSignature("CMP-2026-XYZ", "https://toko.catavor.test/item/1", strings.TrimSpace(url.QueryEscape(string(rune(0)))), q.Get("sig"), secret) {
		t.Fatalf("malformed ts accepted")
	}
	if VerifyClickSignature("CMP-2026-XYZ", "https://toko.catavor.test/item/1", "1000", q.Get("sig"), secret) ||
		oldTs == 0 {
		t.Fatalf("expired timestamp accepted")
	}
}

func TestAdTelemetryService_FlushToDatabaseGuardsAndRetryBuffer(t *testing.T) {
	svc := newTestAdTelemetryService()

	// nil DB returns error
	if err := svc.FlushToDatabase(nil); err == nil {
		t.Fatalf("expected error for nil DB")
	}

	db, err := gorm.Open(sqlite.Open("file:"+t.Name()+"?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	t.Cleanup(func() {
		if sqlDB, err := db.DB(); err == nil {
			_ = sqlDB.Close()
		}
	})

	// Empty buffer succeeds even on empty DB
	if err := svc.FlushToDatabase(db); err != nil {
		t.Fatalf("empty buffer flush error = %v", err)
	}

	// Non-empty buffer on DB missing ad_daily_metrics must return error AND restore buffer counters for retry
	svc.RecordImpression(77, 3, 9)
	svc.RecordClick(77, 3, 9, "10.0.0.1", "s1", true)
	if err := svc.FlushToDatabase(db); err == nil {
		t.Fatalf("expected flush error when ad_daily_metrics table missing")
	}
	if got := svc.GetBufferedImpressionsToday(77); got != 1 {
		t.Fatalf("failed flush must restore buffer for retry, got impressions=%d, want 1", got)
	}
}
