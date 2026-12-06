package services

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/alicebob/miniredis/v2"
	"github.com/redis/go-redis/v9"
)

func setupW7MiniRedis(t *testing.T) (*miniredis.Miniredis, *redis.Client, func()) {
	t.Helper()
	mr := miniredis.RunT(t)
	rdb := redis.NewClient(&redis.Options{Addr: mr.Addr()})
	restore := database.SetRedisClientForTesting(rdb, true)
	cleanup := func() {
		restore()
		_ = rdb.Close()
	}
	return mr, rdb, cleanup
}

func TestW7_SSETicketRedisStore_Lifecycle(t *testing.T) {
	// Without Redis -> clears custom ticket store cleanly
	restoreDown := database.SetRedisClientForTesting(nil, false)
	InitDistributedSSETicketStore()
	restoreDown()

	// With miniredis -> Save + single-use Consume + missing + corrupt JSON
	mr, _, cleanup := setupW7MiniRedis(t)
	t.Cleanup(func() {
		security.SetSSETicketStore(nil)
		cleanup()
	})

	InitDistributedSSETicketStore()
	store := &redisSSETicketStore{}
	meta := security.SSETicketMeta{UserID: 42, MFAVerified: true, TokenVersion: 2, TokenID: "jti-42"}
	if err := store.Save("tok-w7-1", meta, 30*time.Second); err != nil {
		t.Fatalf("Save SSE ticket failed: %v", err)
	}
	got, ok := store.Consume("tok-w7-1")
	if !ok || got.UserID != 42 || !got.MFAVerified || got.TokenID != "jti-42" {
		t.Fatalf("Consume valid ticket = %+v, ok=%v", got, ok)
	}
	// Second consume must fail (single-use GETDEL)
	if _, ok := store.Consume("tok-w7-1"); ok {
		t.Fatal("expected second Consume to return false")
	}
	// Corrupt JSON returns false safely
	_ = mr.Set("sse:ticket:corrupt", "{bad-json")
	if _, ok := store.Consume("corrupt"); ok {
		t.Fatal("expected corrupt JSON Consume to return false")
	}
}

func TestW7_NotificationHub_LimitsBuffersTargetsAndRedisBridge(t *testing.T) {
	// 1. Limits, eviction, buffer-full skip, unmarshalable payloads, and target match matrix
	hub := &NotificationHub{
		clients: make(map[*SSEClient]bool),
		nodeID:  "w7-local-hub",
	}
	hub.SetLimits(0, 0)
	hub.SetLimits(3, 1)

	c1, ok := hub.TryRegisterWithSession(10, 100, "", "merchant", "sess-1")
	if !ok || c1 == nil || c1.StorePlan != "free" {
		t.Fatalf("c1 register failed: %+v ok=%v", c1, ok)
	}
	// Second connection for same user evicts c1 due to maxPerUser=1
	c1b, ok := hub.TryRegisterWithSession(10, 100, "pro_starter", "merchant", "sess-1b")
	if !ok || c1b == nil {
		t.Fatalf("c1b register failed")
	}
	select {
	case <-c1.Done:
	default:
		t.Fatal("expected c1 to be evicted and closed")
	}

	c2, ok := hub.TryRegisterWithSession(20, 0, "free", "merchant", "sess-2")
	if !ok || c2 == nil {
		t.Fatal("c2 register failed")
	}
	c3, ok := hub.TryRegisterWithSession(30, 0, "free", "finance", "sess-3", false)
	if !ok || c3 == nil {
		t.Fatal("c3 register failed")
	}
	// Global cap (3) reached -> TryRegisterWithSession rejects
	if c4, ok := hub.TryRegisterWithSession(40, 200, "free", "support", "sess-4"); ok || c4 != nil {
		t.Fatalf("expected global cap rejection, got %+v ok=%v", c4, ok)
	}
	// RegisterWithSession evicts oldest globally (c1b)
	c4 := hub.RegisterWithSession(40, 200, "pro_business", "superadmin", "sess-4", true)
	if c4 == nil || hub.GetActiveClientsCount() != 3 {
		t.Fatalf("expected global eviction with 3 clients, got %d", hub.GetActiveClientsCount())
	}

	// Safe no-ops & updates
	hub.Unregister(nil)
	if n := hub.UpdateClientSessionToken("", "x"); n != 0 {
		t.Fatalf("empty token update = %d", n)
	}
	if n := hub.UpdateClientSessionToken("sess-2", "sess-2-rot"); n != 1 {
		t.Fatalf("UpdateClientSessionToken = %d, want 1", n)
	}
	if n := hub.UpdateStorePlan(0, "pro_starter"); n != 0 {
		t.Fatalf("UpdateStorePlan(0) = %d", n)
	}
	if n := hub.UpdateStorePlan(200, ""); n != 1 || c4.StorePlan != "free" {
		t.Fatalf("UpdateStorePlan empty -> free failed: n=%d plan=%q", n, c4.StorePlan)
	}
	if n := hub.DisconnectSession("   "); n != 0 {
		t.Fatalf("DisconnectSession empty = %d", n)
	}
	if n := hub.DisconnectOtherSessions(0, "x"); n != 0 {
		t.Fatalf("DisconnectOtherSessions(0) = %d", n)
	}

	// Nil / empty / unmarshalable guards
	hub.Broadcast(nil)
	hub.BroadcastRemoval("  ", nil)
	hub.BroadcastQuotaEvent(0, nil)
	badPayload := make(chan int)
	hub.BroadcastTicketEvent("ticket_reply", badPayload, 20, 0, "")
	hub.BroadcastStoreEvent("store_updated", badPayload, 200)
	hub.BroadcastQuotaEvent(200, badPayload)

	// Fill c2's channel buffer (cap 64) so every dispatch hits buffer-full skip safely
	for i := 0; i < cap(c2.Send); i++ {
		c2.Send <- []byte(`{"fill":true}`)
	}
	hub.Broadcast(&models.Notification{ID: "n-all", TargetType: "all"})
	hub.BroadcastRemoval("n-all", &models.Notification{ID: "n-all", TargetType: "all"})
	hub.BroadcastTicketEvent("ticket_reply", map[string]string{"id": "t1"}, 20, 0, "")
	hub.BroadcastTicketEvent("ticket_role", map[string]string{"id": "t2"}, 0, 0, "finance")
	hub.BroadcastTicketEvent("ticket_all", map[string]string{"id": "t3"}, 0, 0, "")
	hub.BroadcastStoreEvent("store_all", map[string]string{"s": "1"}, 0)
	hub.BroadcastStoreEvent("store_user", map[string]string{"s": "2"}, 999, 20)
	hub.BroadcastQuotaEvent(999, map[string]string{"q": "1"}, 20)

	// Target matching edge cases
	if hub.IsClientTargetMatchForTest(nil, &models.Notification{TargetType: "all"}) {
		t.Fatal("nil client matched")
	}
	if hub.IsClientTargetMatchForTest(c2, &models.Notification{TargetType: "unknown"}) {
		t.Fatal("unknown target type matched")
	}
	if hub.IsClientTargetMatchForTest(c2, &models.Notification{TargetType: "specific", TargetRecipients: ""}) {
		t.Fatal("empty specific recipients matched")
	}
	if !hub.IsClientTargetMatchForTest(c2, &models.Notification{TargetType: "specific", TargetRecipients: `[{"type":"user","id":20}]`}) {
		t.Fatal("specific user match failed")
	}
	if !hub.IsClientTargetMatchForTest(c4, &models.Notification{TargetType: "specific", TargetRecipients: `[{"type":"store","id":200}]`}) {
		t.Fatal("specific store match failed")
	}

	// 2. Redis Pub/Sub Bridge across two hubs with miniredis
	_, rdb, cleanupRedis := setupW7MiniRedis(t)
	ctx, cancel := context.WithCancel(context.Background())

	hubPub := &NotificationHub{clients: make(map[*SSEClient]bool), nodeID: "w7-node-pub"}
	hubSub := &NotificationHub{clients: make(map[*SSEClient]bool), nodeID: "w7-node-sub"}
	hubSub.StartRedisPubSubBridge(ctx)

	t.Cleanup(func() {
		cancel()
		hubSub.mu.RLock()
		done := hubSub.bridgeDone
		hubSub.mu.RUnlock()
		if done != nil {
			select {
			case <-done:
			case <-time.After(3 * time.Second):
				t.Errorf("redis SSE pubsub bridge did not stop after cancel")
			}
		}
		cleanupRedis()
	})

	// Wait briefly for subscription to establish
	time.Sleep(60 * time.Millisecond)

	subClient := hubSub.RegisterWithSession(55, 505, "pro_starter", "superadmin", "sess-sub-55", true)
	subClientOther := hubSub.RegisterWithSession(55, 505, "pro_starter", "merchant", "sess-sub-55-other", false)
	subClientRevoke := hubSub.RegisterWithSession(77, 707, "free", "merchant", "sess-sub-77", false)

	// Publish malformed JSON + same-origin envelope (both skipped safely)
	_ = rdb.Publish(ctx, redisNotificationPubSubChannel, "{invalid-json").Err()
	sameOrigin, _ := json.Marshal(hubPubSubEnvelope{OriginNode: hubSub.nodeID, Kind: "notification", Notification: &models.Notification{ID: "skip"}})
	_ = rdb.Publish(ctx, redisNotificationPubSubChannel, string(sameOrigin)).Err()

	// Publish all 7 event kinds from hubPub -> bridged into hubSub
	hubPub.Broadcast(&models.Notification{ID: "n-redis-1", TargetType: "all", TargetRecipients: `[{"type":"store","id":505}]`})
	hubPub.BroadcastRemoval("n-redis-1", &models.Notification{ID: "n-redis-1", TargetType: "all"})
	hubPub.BroadcastTicketEvent("ticket_created", map[string]string{"no": "T-1"}, 55, 505, "support")
	hubPub.BroadcastStoreEvent("store_status_updated", map[string]string{"slug": "s505"}, 505, 55)
	hubPub.BroadcastQuotaEvent(505, map[string]int{"max": 150}, 55)

	// Drain at least 1 bridged message on subClient
	select {
	case msg := <-subClient.Send:
		if len(msg) == 0 {
			t.Fatal("empty bridged SSE payload")
		}
	case <-time.After(2 * time.Second):
		t.Fatal("timed out waiting for bridged Redis SSE message")
	}

	// Disconnect single session & disconnect other sessions across nodes
	hubPub.DisconnectSession("sess-sub-77")
	hubPub.DisconnectOtherSessions(55, "sess-sub-55")

	select {
	case <-subClientRevoke.Done:
	case <-time.After(2 * time.Second):
		t.Fatal("expected subClientRevoke to be closed via Redis session_revoked")
	}
	select {
	case <-subClientOther.Done:
	case <-time.After(2 * time.Second):
		t.Fatal("expected subClientOther to be closed via Redis sessions_revoked_others")
	}
	// DisconnectAllUserSessions directly on hubPub
	hubPub.DisconnectAllUserSessions(55)
}

func TestW7_OnboardingAndBillingNotifications_FullBranches(t *testing.T) {
	// ResolveFriendlyPlanName nil-DB fallback matrix
	if got := ResolveFriendlyPlanName(nil, "pro_business"); got != "Pro Bisnis" {
		t.Fatalf("ResolveFriendlyPlanName pro_business = %q", got)
	}
	if got := ResolveFriendlyPlanName(nil, "pro_starter"); got != "Pro Starter" {
		t.Fatalf("ResolveFriendlyPlanName pro_starter = %q", got)
	}
	if got := ResolveFriendlyPlanName(nil, "unknown"); got != "Gratis Terbatas" {
		t.Fatalf("ResolveFriendlyPlanName unknown = %q", got)
	}

	// Nil DB / empty ID guards
	if ok, err := CreateStoreSystemNotification(nil, models.Notification{}, false); ok || err != nil {
		t.Fatalf("CreateStoreSystemNotification(nil) = %v, %v", ok, err)
	}
	if ok, err := CreatePlatformSystemNotification(nil, models.Notification{}, false); ok || err != nil {
		t.Fatalf("CreatePlatformSystemNotification(nil) = %v, %v", ok, err)
	}
	EnsureStoreOnboardingNotifications(nil, nil, nil)
	DispatchAdOrderActivated(nil, nil, "")
	DispatchSubscriptionOrderRejected(nil, nil)
	DispatchSubscriptionOrderExpired(nil, nil)
	DispatchSubscriptionOrderFailed(nil, nil)
	DispatchSubscriptionOrderCancelled(nil, nil, true)
	DispatchAdOrderExpiredOrFailed(nil, nil, "", "expired")

	db := newOnboardingNotifTestDB(t)
	_ = db.AutoMigrate(&models.AdOrder{})
	if _, err := CreateStoreSystemNotification(db, models.Notification{ID: "   "}, false); err == nil {
		t.Fatal("CreateStoreSystemNotification empty ID expected error")
	}
	if _, err := CreatePlatformSystemNotification(db, models.Notification{ID: "   "}, false); err == nil {
		t.Fatal("CreatePlatformSystemNotification empty ID expected error")
	}

	// Enable manual payment method so activeManualMethodsIfAllowed returns non-empty guidance
	_ = db.Model(&models.Setting{}).Where("key = ?", "payment_system_mode").Update("value", "manual_qris").Error

	u, st := seedHardeningUserStore(t, db, "w7-onb-store", "", nil)

	// Seed a pending subscription order and call EnsureStoreOnboardingNotifications with pendingOrder=nil to hit DB fallback
	subOrd := models.SubscriptionOrder{
		StoreID:          st.ID,
		UserID:           u.ID,
		OrderNumber:      "INV-SUB-W7-ONB",
		PlanCode:         "pro_starter",
		DurationMonths:   1,
		OriginalAmount:   security.MoneyFromRupiah(30000),
		FinalAmount:      security.MoneyFromRupiah(25000),
		CouponCode:       "PROMO5K",
		PaymentMode:      "gateway_aulaa",
		PaymentMethod:    "qris",
		GatewayProvider:  "aulaa",
		GatewayReference: "gw-ref-99",
		PaymentStatus:    "pending",
	}
	if err := db.Create(&subOrd).Error; err != nil {
		t.Fatalf("create subOrd: %v", err)
	}
	EnsureStoreOnboardingNotifications(db, st, nil)
	DispatchSubscriptionOrderPending(db, &subOrd)

	// Transition order out of pending, then fire Expired, Failed, Cancelled (byGateway false & true), Rejected
	_ = db.Model(&subOrd).Update("payment_status", "expired").Error
	DispatchSubscriptionOrderExpired(db, &subOrd)

	// Verify notif_sub_pending_<id> was revoked and notif_welcome_<storeID> was restored from warning -> info
	var pendingN, welcomeN models.Notification
	_ = db.First(&pendingN, "id = ?", fmt.Sprintf("notif_sub_pending_%d", subOrd.ID)).Error
	if pendingN.Status != "revoked" {
		t.Fatalf("expected pending notif revoked, got %q", pendingN.Status)
	}
	_ = db.First(&welcomeN, "id = ?", fmt.Sprintf("notif_welcome_%d", st.ID)).Error
	if welcomeN.Type != "info" {
		t.Fatalf("expected welcome notif restored to info, got %q", welcomeN.Type)
	}

	// Re-mark welcome warning on a pro_starter store so restore path hits pro_starter success branch too
	st.Plan = "pro_starter"
	_ = db.Model(st).Update("plan", "pro_starter").Error
	_ = db.Model(&models.Notification{}).Where("id = ?", welcomeN.ID).Update("type", "warning").Error
	DispatchSubscriptionOrderFailed(db, &subOrd)

	DispatchSubscriptionOrderCancelled(db, &subOrd, false)
	DispatchSubscriptionOrderCancelled(db, &subOrd, true)

	subOrd.RejectionReason = ""
	DispatchSubscriptionOrderRejected(db, &subOrd)

	// AdOrder activated, expired, failed, and invalid status
	paidAt := time.Now().UTC()
	adOrd := models.AdOrder{
		ID:               501,
		StoreID:          st.ID,
		UserID:           u.ID,
		CampaignID:       88,
		OrderNumber:      "INV-AD-W7-501",
		SlotNameSnapshot: "Banner Utama",
		DurationDays:     0, // hits <1 default to 1
		FinalAmount:      security.MoneyFromRupiah(50000),
		PaymentMode:      "gateway_aulaa",
		PaymentMethod:    "qris",
		GatewayProvider:  "aulaa",
		PaidAt:           &paidAt,
	}
	DispatchAdOrderActivated(db, &adOrd, "")
	DispatchAdOrderExpiredOrFailed(db, &adOrd, "", "unknown_status")
	DispatchAdOrderExpiredOrFailed(db, &adOrd, "", "expired")
	DispatchAdOrderExpiredOrFailed(db, &adOrd, "Promo Lebaran", "failed")

	var adNotifs int64
	db.Model(&models.Notification{}).Where("id IN ?", []string{
		"notif_ad_active_501",
		"notif_admin_ad_paid_501",
		"notif_ad_expired_501",
		"notif_ad_failed_501",
	}).Count(&adNotifs)
	if adNotifs != 4 {
		t.Fatalf("expected 4 ad notifications, got %d", adNotifs)
	}
}

func TestW7_TelegramNotifier_RaceFreeDeliveryDedupAndAllAlerts(t *testing.T) {
	// Save & restore globals + use synchronous telegramQueue so zero untracked goroutines spawn (race-free!)
	prevQueue := telegramQueue
	prevBase := telegramAPIBaseURL
	prevClient := telegramHTTPClient

	var reqCount atomic.Int32
	var forceMode atomic.Int32 // 0=200, 1=429-then-200, 2=500
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		n := reqCount.Add(1)
		switch forceMode.Load() {
		case 1:
			if n == 1 {
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(http.StatusTooManyRequests)
				_, _ = w.Write([]byte(`{"ok":false,"parameters":{"retry_after":1}}`))
				return
			}
		case 2:
			w.WriteHeader(http.StatusInternalServerError)
			_, _ = w.Write([]byte(`{"ok":false,"description":"upstream error"}`))
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"ok":true}`))
	}))
	defer srv.Close()

	q := make(chan telegramMessageJob, 64)
	telegramQueue = q
	telegramAPIBaseURL = srv.URL
	telegramHTTPClient = srv.Client()

	clearDedup := func() {
		telegramDedupMu.Lock()
		telegramDedup = make(map[string]int64)
		telegramDedupMu.Unlock()
	}
	clearDedup()
	t.Cleanup(func() {
		telegramQueue = prevQueue
		telegramAPIBaseURL = prevBase
		telegramHTTPClient = prevClient
		clearDedup()
	})

	// 1. loadTelegramTarget negative thread_id & shared-bot thread-0 anti-leak guard
	t.Setenv("TELEGRAM_TX_BOT_TOKEN", "123456:SECRET_TX_TOKEN")
	t.Setenv("TELEGRAM_CHAT_ID", "-100999888")
	t.Setenv("TELEGRAM_REG_BOT_TOKEN", "")
	t.Setenv("TELEGRAM_REG_THREAD_ID", "-5")
	if tgt := loadTelegramTarget("REG"); tgt.isConfigured() {
		t.Fatalf("expected shared-bot REG with negative/0 thread_id to be blocked, got %+v", tgt)
	}
	t.Setenv("TELEGRAM_REG_THREAD_ID", "12")
	t.Setenv("TELEGRAM_TICKET_THREAD_ID", "13")
	t.Setenv("TELEGRAM_REPORT_THREAD_ID", "14")
	t.Setenv("TELEGRAM_ERR_BOT_TOKEN", "999999:SECRET_ERR_TOKEN")
	t.Setenv("TELEGRAM_TX_THREAD_ID", "11")

	// 2. claimTelegramDedup: empty key, Redis path, and in-memory 4096 cap eviction
	if !claimTelegramDedup("", time.Minute) {
		t.Fatal("empty key dedup should return true")
	}
	_, _, cleanupRedis := setupW7MiniRedis(t)
	if !claimTelegramDedup("w7-redis-k", time.Minute) {
		t.Fatal("first redis dedup should succeed")
	}
	if claimTelegramDedup("w7-redis-k", time.Minute) {
		t.Fatal("duplicate redis dedup should return false")
	}
	cleanupRedis()

	// Fill in-memory dedup map past maxTelegramDedupEntries (4096) with expired + active entries
	nowSec := time.Now().Unix()
	telegramDedupMu.Lock()
	for i := 0; i < maxTelegramDedupEntries; i++ {
		if i < 10 {
			telegramDedup[fmt.Sprintf("exp-%d", i)] = nowSec - 10
		} else {
			telegramDedup[fmt.Sprintf("act-%d", i)] = nowSec + 300 + int64(i)
		}
	}
	telegramDedupMu.Unlock()
	if !claimTelegramDedup("w7-after-evict-1", time.Minute) {
		t.Fatal("dedup after expired cleanup should succeed")
	}
	// Fill strictly active entries up to cap to exercise oldest-entry eviction loop
	telegramDedupMu.Lock()
	telegramDedup = make(map[string]int64, maxTelegramDedupEntries)
	for i := 0; i < maxTelegramDedupEntries; i++ {
		telegramDedup[fmt.Sprintf("live-%d", i)] = nowSec + 100 + int64(i)
	}
	telegramDedupMu.Unlock()
	if !claimTelegramDedup("w7-after-evict-2", time.Minute) {
		t.Fatal("dedup after oldest eviction should succeed")
	}
	clearDedup()

	// 3. sendTelegramJob: >3900 rune truncation + ThreadID + 429 retry + 500 error redaction
	longMsg := strings.Repeat("A", 4050)
	tgt := telegramTarget{BotToken: "123456:SECRET_TX_TOKEN", ChatID: "-100999888", ThreadID: 11}
	forceMode.Store(1) // first request returns 429 retry_after=1, second returns 200
	reqCount.Store(0)
	if err := sendTelegramJob(telegramMessageJob{target: tgt, text: longMsg}); err != nil {
		t.Fatalf("sendTelegramJob 429->200 failed: %v", err)
	}
	if reqCount.Load() != 2 {
		t.Fatalf("expected 2 requests (429 retry), got %d", reqCount.Load())
	}

	forceMode.Store(2) // HTTP 500
	if err := sendTelegramJob(telegramMessageJob{target: tgt, text: "hello"}); err == nil || strings.Contains(err.Error(), "SECRET_TX_TOKEN") {
		t.Fatalf("expected redacted 500 error, got %v", err)
	}
	forceMode.Store(0)

	// 4. All NotifyTelegram* emitters (pushed synchronously into q, then drained via sendTelegramJob)
	db := newHardeningDB(t)
	u, st := seedHardeningUserStore(t, db, "w7-tg-store", "free", nil)
	googleID := "google-sub-w7"
	u.GoogleID = &googleID
	subOrd := &models.SubscriptionOrder{
		ID:              901,
		StoreID:         st.ID,
		OrderNumber:     "INV-TG-901",
		PlanCode:        "pro_starter",
		DurationMonths:  1,
		FinalAmount:     security.MoneyFromRupiah(30000),
		PaymentStatus:   "pending_verification",
		RejectionReason: "Nominal transfer kurang",
	}
	NotifyTelegramSubscriptionPaid(db, subOrd, "webhook")
	NotifyTelegramSubscriptionPaid(db, subOrd, "webhook") // dedup hit
	NotifyTelegramSubscriptionPendingVerification(db, subOrd)
	NotifyTelegramSubscriptionPendingVerification(db, subOrd) // dedup hit
	NotifyTelegramSubscriptionRejected(db, subOrd)
	NotifyTelegramSubscriptionRejected(db, subOrd) // dedup hit
	NotifyTelegramAdOrderPaid(801, st.ID, "Promo W7", security.MoneyFromRupiah(50000), 7)
	NotifyTelegramAdOrderPaid(801, st.ID, "Promo W7", security.MoneyFromRupiah(50000), 7) // dedup hit
	NotifyTelegramAdOrderPending(802, st.ID, st.StoreTitle, security.MoneyFromRupiah(50000))
	NotifyTelegramAdOrderPending(802, st.ID, st.StoreTitle, security.MoneyFromRupiah(50000)) // dedup hit
	NotifyTelegramAdOrderRejected(803, st.ID, "Promo W7", security.MoneyFromRupiah(50000), "Bukti buram")
	NotifyTelegramAdOrderRejected(803, st.ID, "Promo W7", security.MoneyFromRupiah(50000), "Bukti buram") // dedup hit
	NotifyTelegramStoreRegistered(u, st, subOrd)
	NotifyTelegramStoreRegistered(u, st, subOrd) // dedup hit

	sid := st.ID
	tkt := &models.SupportTicket{ID: 701, TicketNumber: "TKT-701", StoreID: &sid, Store: st, Category: "billing", Priority: "high", Subject: "Butuh bantuan"}
	NotifyTelegramSupportTicketCreated(tkt)
	NotifyTelegramSupportTicketCreated(tkt) // dedup hit
	NotifyTelegramSupportTicketReply(tkt, "Budi", st.Slug, "Halo admin")
	NotifyTelegramSupportTicketReply(tkt, "Budi", st.Slug, "Halo admin") // dedup hit
	NotifyTelegramSupportSLABreach(3)
	NotifyTelegramSupportSLABreach(3) // dedup hit

	pid := uint(55)
	rep := &models.Report{ID: 601, ReportNumber: "REP-601", TargetType: "item", ProductID: &pid, ItemName: "Produk Uji", StoreTitle: st.StoreTitle, StoreSlug: st.Slug, ReasonLabel: "Spam", ReasonCategory: "policy"}
	NotifyTelegramReportCreated(rep, 2)
	NotifyTelegramReportCreated(rep, 2) // dedup hit
	NotifyTelegramSystemError("", "db timeout")
	NotifyTelegramSystemError("", "") // blank detail ignored

	// Drain all queued jobs synchronously
	drained := 0
	for len(q) > 0 {
		job := <-q
		if err := sendTelegramJob(job); err != nil {
			t.Fatalf("sendTelegramJob drained #%d failed: %v", drained, err)
		}
		drained++
	}
	if drained < 12 {
		t.Fatalf("expected >= 12 unique Telegram alert jobs, got %d", drained)
	}

	// Queue-full drop guard & unconfigured no-op guard
	enqueueTelegramJob(telegramTarget{}, "ignored")
	fullQ := make(chan telegramMessageJob, 1)
	fullQ <- telegramMessageJob{target: tgt, text: "occupy"}
	telegramQueue = fullQ
	enqueueTelegramJob(tgt, "dropped safely when queue full")
}

func TestW7_EmailTemplates_ReporterOutcomeAndAdActivated(t *testing.T) {
	actions := []string{
		"item_banned",
		"item_hidden",
		"item_locked",
		"item_needs_fix",
		"catalog_suspended",
		"catalog_banned",
		"warning_issued",
		"item_restored",
		"action_taken",
		"dismissed",
	}
	for _, act := range actions {
		targetType := "item"
		if strings.HasPrefix(act, "catalog_") {
			targetType = "catalog"
		}
		subj, body := BuildReporterOutcomeEmail("REP-100", targetType, "Produk Uji", "Toko Uji", "Konten Terlarang", act)
		if subj == "" || !strings.Contains(body, "REP-100") {
			t.Fatalf("BuildReporterOutcomeEmail(%s) invalid output", act)
		}
	}

	// BuildAdOrderActivatedEmail: nil order + full order with PaidAt & timezone
	subjNil, bodyNil := BuildAdOrderActivatedEmail("", "Toko Uji", "toko-uji", "", nil)
	if subjNil == "" || bodyNil == "" {
		t.Fatal("BuildAdOrderActivatedEmail(nil) returned empty")
	}
	now := time.Now().UTC()
	subjFull, bodyFull := BuildAdOrderActivatedEmail("Budi", "Toko Uji", "toko-uji", "", &models.AdOrder{
		CampaignID:       12,
		OrderNumber:      "INV-AD-99",
		SlotNameSnapshot: "Slot Hero",
		DurationDays:     7,
		FinalAmount:      security.MoneyFromRupiah(75000),
		PaymentMode:      "gateway_aulaa",
		PaymentMethod:    "qris",
		GatewayProvider:  "aulaa",
		PaidAt:           &now,
	}, "Asia/Makassar")
	if !strings.Contains(subjFull, "Kampanye Iklan #12") || !strings.Contains(bodyFull, "INV-AD-99") {
		t.Fatalf("BuildAdOrderActivatedEmail full mismatch: subj=%q", subjFull)
	}
}
