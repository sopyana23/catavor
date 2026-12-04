package services

import (
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/models"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestNotificationHub_PrivacyAndTargetedStoreQuotaEvents(t *testing.T) {
	hub := GetNotificationHub()

	storeClient := hub.Register(101, 501, "free", "merchant")
	portalClient := hub.Register(101, 0, "free", "merchant")
	otherStoreClient := hub.Register(102, 502, "free", "merchant")
	complianceClient := hub.Register(1, 0, "free", "compliance")
	defer hub.Unregister(storeClient)
	defer hub.Unregister(portalClient)
	defer hub.Unregister(otherStoreClient)
	defer hub.Unregister(complianceClient)

	// 1. Specific broadcast SSE frame must redact TargetName sibling tenant summary & internal metadata
	specNotif := &models.Notification{
		ID:                  "notif-sse-spec-1",
		TargetType:          "specific",
		TargetName:          "2 Penerima Terpilih (Toko A, Toko Rahasia B)",
		TargetRecipients:    `[{"type":"store","id":501},{"type":"store","id":502}]`,
		TargetAudienceCount: 2,
		CreatedBy:           1,
		Title:               "Info Spesifik",
		Message:             "Konten",
	}
	hub.Broadcast(specNotif)

	select {
	case raw := <-storeClient.Send:
		s := string(raw)
		if strings.Contains(s, "Toko Rahasia B") || strings.Contains(s, `"target_audience_count":2`) {
			t.Fatalf("SSE frame leaked specific broadcast metadata: %s", s)
		}
	case <-time.After(200 * time.Millisecond):
		t.Fatal("storeClient did not receive specific SSE notification")
	}

	// Drain otherStoreClient from specNotif
	select {
	case <-otherStoreClient.Send:
	case <-time.After(100 * time.Millisecond):
	}

	// 2. BroadcastStoreEvent delivers to target store + compliance staff, not other store
	hub.BroadcastStoreEvent("store_status_updated", map[string]any{"slug": "toko-501", "is_suspended": true}, 501, 101)

	select {
	case raw := <-storeClient.Send:
		if !strings.Contains(string(raw), `"event":"store_status_updated"`) {
			t.Fatalf("unexpected store event frame: %s", string(raw))
		}
	case <-time.After(200 * time.Millisecond):
		t.Fatal("storeClient did not receive BroadcastStoreEvent")
	}
	select {
	case raw := <-complianceClient.Send:
		if !strings.Contains(string(raw), `"event":"store_status_updated"`) {
			t.Fatalf("compliance staff did not receive BroadcastStoreEvent: %s", string(raw))
		}
	case <-time.After(200 * time.Millisecond):
		t.Fatal("complianceClient did not receive BroadcastStoreEvent")
	}
	// Drain portalClient (user 101, StoreID==0) from earlier BroadcastStoreEvent
	select {
	case <-portalClient.Send:
	case <-time.After(100 * time.Millisecond):
	}
	select {
	case leaked := <-otherStoreClient.Send:
		t.Fatalf("otherStoreClient MUST NOT receive BroadcastStoreEvent for store 501: %s", string(leaked))
	case <-time.After(40 * time.Millisecond):
	}

	// 3. BroadcastQuotaEvent delivers to target store, portal session (StoreID==0) of targetUserID, + staff, without leaking to other user
	hub.BroadcastQuotaEvent(501, map[string]any{"plan": "pro_starter"}, 101)
	select {
	case raw := <-storeClient.Send:
		if !strings.Contains(string(raw), `"event":"quota_updated"`) {
			t.Fatalf("unexpected quota event frame: %s", string(raw))
		}
	case <-time.After(200 * time.Millisecond):
		t.Fatal("storeClient did not receive BroadcastQuotaEvent")
	}
	select {
	case raw := <-portalClient.Send:
		if !strings.Contains(string(raw), `"event":"quota_updated"`) {
			t.Fatalf("portalClient unexpected quota event frame: %s", string(raw))
		}
	case <-time.After(200 * time.Millisecond):
		t.Fatal("portalClient (StoreID==0, owner user 101) did not receive BroadcastQuotaEvent")
	}
	select {
	case leaked := <-otherStoreClient.Send:
		t.Fatalf("otherStoreClient MUST NOT receive BroadcastQuotaEvent for store 501: %s", string(leaked))
	case <-time.After(40 * time.Millisecond):
	}
}

func TestNotificationCleaner_PreservesComplianceAndPurgesExpiredOrOrphaned(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	_ = db.AutoMigrate(&models.Notification{}, &models.NotificationRead{}, &models.User{}, &models.Store{}, &models.UserSession{})

	now := time.Now().UTC()
	past := now.Add(-1 * time.Hour)
	old35d := now.Add(-35 * 24 * time.Hour)

	fixtures := []models.Notification{
		{ID: "exp-1", TargetType: "all", Title: "Expired", Message: "m", ExpiresAt: &past, CreatedAt: now},
		{ID: "old-guid-1", TargetType: "single_store", TargetID: 1, Category: "PANDUAN", Title: "Old Guide", Message: "m", CreatedAt: old35d},
		{ID: "old-sec-keep", TargetType: "single_store", TargetID: 1, Category: "KEAMANAN", Title: "Security Keep", Message: "m", CreatedAt: old35d},
	}
	for _, n := range fixtures {
		if err := db.Create(&n).Error; err != nil {
			t.Fatalf("seed notif %s: %v", n.ID, err)
		}
	}
	_ = db.Create(&models.NotificationRead{NotificationID: "non-existent-notif", UserID: 1, ReadAt: now}).Error

	if err := runCleanup(db); err != nil {
		t.Fatalf("runCleanup failed: %v", err)
	}

	var countExp, countOldGuide, countSec, countOrphan int64
	db.Model(&models.Notification{}).Where("id = ?", "exp-1").Count(&countExp)
	db.Model(&models.Notification{}).Where("id = ?", "old-guid-1").Count(&countOldGuide)
	db.Model(&models.Notification{}).Where("id = ?", "old-sec-keep").Count(&countSec)
	db.Model(&models.NotificationRead{}).Where("notification_id = ?", "non-existent-notif").Count(&countOrphan)

	if countExp != 0 || countOldGuide != 0 || countSec != 1 || countOrphan != 0 {
		t.Fatalf("unexpected cleanup state: exp=%d oldGuide=%d secKeep=%d orphan=%d", countExp, countOldGuide, countSec, countOrphan)
	}
}

func TestNotificationHub_TargetMatchingSessionsAndTicketRemoval(t *testing.T) {
	// 1. PlanMatchesTarget coverage
	planCases := []struct {
		client, target string
		want           bool
	}{
		{"pro_starter", "", false},
		{"", "free", true},
		{"pro_starter", "pro", true},
		{"pro_business", "pro", true},
		{"free", "pro", false},
		{"PRO_STARTER", " pro_starter ", true},
	}
	for _, tc := range planCases {
		if got := PlanMatchesTarget(tc.client, tc.target); got != tc.want {
			t.Errorf("PlanMatchesTarget(%q, %q) = %v, want %v", tc.client, tc.target, got, tc.want)
		}
	}

	hub := GetNotificationHub()
	if hub.IsClientTargetMatchForTest(nil, &models.Notification{TargetType: "all"}) {
		t.Errorf("nil client must return false")
	}

	// 2. RegisterWithSession, UpdateClientSessionToken, DisconnectSession, DisconnectOtherSessions, UpdateStorePlan
	c1 := hub.RegisterWithSession(701, 801, "free", "merchant", "jti-a")
	c2 := hub.RegisterWithSession(701, 801, "free", "merchant", "jti-b")
	c3 := hub.RegisterWithSession(702, 802, "pro_starter", "support", "jti-c", true)
	defer hub.Unregister(c1)
	defer hub.Unregister(c2)
	defer hub.Unregister(c3)

	if hub.GetActiveClientsCount() < 3 {
		t.Errorf("GetActiveClientsCount = %d, want >= 3", hub.GetActiveClientsCount())
	}

	// UpdateStorePlan updates c1 & c2 for store 801
	if n := hub.UpdateStorePlan(801, " pro_business "); n != 2 {
		t.Errorf("UpdateStorePlan(801) = %d, want 2", n)
	}
	if hub.UpdateStorePlan(0, "free") != 0 {
		t.Errorf("UpdateStorePlan(0) must be 0")
	}

	// IsClientTargetMatchForTest across target types
	for _, tc := range []struct {
		name  string
		c     *SSEClient
		notif *models.Notification
		want  bool
	}{
		{"all", c1, &models.Notification{TargetType: "all"}, true},
		{"plan_pro", c1, &models.Notification{TargetType: "plan", TargetPlanCode: "pro"}, true},
		{"single_store_hit", c1, &models.Notification{TargetType: "single_store", TargetID: 801}, true},
		{"single_store_miss", c1, &models.Notification{TargetType: "single_store", TargetID: 999}, false},
		{"single_user_hit", c1, &models.Notification{TargetType: "single_user", TargetID: 701}, true},
		{"role_staff_hit", c3, &models.Notification{TargetType: "superadmin"}, true},
		{"role_merch_miss", c1, &models.Notification{TargetType: "role"}, false},
		{"specific_user", c3, &models.Notification{TargetType: "specific", TargetRecipients: `[{"type":"user","id":702}]`}, true},
		{"specific_empty", c1, &models.Notification{TargetType: "specific"}, false},
		{"unknown", c1, &models.Notification{TargetType: "other"}, false},
	} {
		if got := hub.IsClientTargetMatchForTest(tc.c, tc.notif); got != tc.want {
			t.Errorf("target match %s = %v, want %v", tc.name, got, tc.want)
		}
	}

	// BroadcastTicketEvent (merchant + CanReadSupport vs broadcast-all)
	hub.BroadcastTicketEvent("ticket_replied", map[string]any{"id": 1}, 701, 801, "support")
	select {
	case raw := <-c1.Send:
		if !strings.Contains(string(raw), `"event":"ticket_replied"`) {
			t.Errorf("c1 ticket frame = %s", string(raw))
		}
	case <-time.After(150 * time.Millisecond):
		t.Errorf("c1 missed BroadcastTicketEvent")
	}
	select {
	case raw := <-c3.Send:
		if !strings.Contains(string(raw), `"event":"ticket_replied"`) {
			t.Errorf("c3 support staff ticket frame = %s", string(raw))
		}
	case <-time.After(150 * time.Millisecond):
		t.Errorf("c3 missed BroadcastTicketEvent")
	}
	// Drain c2
	select {
	case <-c2.Send:
	case <-time.After(50 * time.Millisecond):
	}

	// BroadcastRemoval empty ID no-op + scoped notification_deleted delivery
	hub.BroadcastRemoval("   ", nil)
	hub.BroadcastRemoval("del-notif-1", &models.Notification{TargetType: "single_store", TargetID: 801})
	select {
	case raw := <-c1.Send:
		if !strings.Contains(string(raw), `"event":"notification_deleted"`) {
			t.Errorf("c1 removal frame = %s", string(raw))
		}
	case <-time.After(150 * time.Millisecond):
		t.Errorf("c1 missed BroadcastRemoval")
	}

	// UpdateClientSessionToken & session disconnect helpers
	if hub.UpdateClientSessionToken("jti-a", "jti-a") != 0 {
		t.Errorf("same token update should return 0")
	}
	if n := hub.UpdateClientSessionToken("jti-a", "jti-a-rot"); n != 1 {
		t.Errorf("UpdateClientSessionToken = %d, want 1", n)
	}
	if n := hub.DisconnectOtherSessions(701, "jti-a-rot"); n != 1 {
		t.Errorf("DisconnectOtherSessions = %d, want 1 (jti-b)", n)
	}
	if n := hub.DisconnectSession("jti-a-rot"); n != 1 {
		t.Errorf("DisconnectSession(jti-a-rot) = %d, want 1", n)
	}
	if hub.DisconnectAllUserSessions(702) != 1 {
		t.Errorf("DisconnectAllUserSessions(702) want 1")
	}
}

func TestNotificationHub_ConnectionLimitsPerUserAndGlobal(t *testing.T) {
	hub := &NotificationHub{
		clients:           make(map[*SSEClient]bool),
		nodeID:            "test-node-limits",
		maxGlobalClients:  3,
		maxClientsPerUser: 2,
	}

	// 1. Per-user limit (2): membuka tab ke-3 untuk user 10 menggusur tab pertama miliknya.
	c1, ok1 := hub.TryRegisterWithSession(10, 1, "free", "merchant", "jti-1")
	c2, ok2 := hub.TryRegisterWithSession(10, 1, "free", "merchant", "jti-2")
	c3, ok3 := hub.TryRegisterWithSession(10, 1, "free", "merchant", "jti-3")
	if !ok1 || !ok2 || !ok3 || c1 == nil || c2 == nil || c3 == nil {
		t.Fatalf("expected per-user registration to succeed via oldest eviction")
	}
	select {
	case <-c1.Done:
	default:
		t.Fatal("expected oldest client c1 to be closed upon per-user cap eviction")
	}
	if hub.GetActiveClientsCount() != 2 {
		t.Fatalf("expected 2 active clients for user 10 after eviction, got %d", hub.GetActiveClientsCount())
	}

	// 2. Global limit (3): user 20 berhasil masuk (slot 3/3), user 30 ditolak (ok=false -> HTTP 429).
	c4, ok4 := hub.TryRegisterWithSession(20, 2, "free", "merchant", "jti-4")
	if !ok4 || c4 == nil {
		t.Fatal("expected user 20 to take global slot 3/3")
	}
	c5, ok5 := hub.TryRegisterWithSession(30, 3, "free", "merchant", "jti-5")
	if ok5 || c5 != nil {
		t.Fatalf("expected global capacity rejection (429 path), got ok=%v client=%v", ok5, c5)
	}

	// 3. Setelah unregister 1 klien, user 30 kembali dapat terhubung.
	hub.Unregister(c4)
	c6, ok6 := hub.TryRegisterWithSession(30, 3, "free", "merchant", "jti-6")
	if !ok6 || c6 == nil {
		t.Fatal("expected user 30 to connect after slot freed")
	}
	hub.Unregister(c2)
	hub.Unregister(c3)
	hub.Unregister(c6)
}
