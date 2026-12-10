package services

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/glebarez/sqlite"
	"gorm.io/datatypes"
	"gorm.io/gorm"
)

func setupTelegramOutboxTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatalf("open sqlite memory db: %v", err)
	}
	if err := db.AutoMigrate(
		&models.TelegramBot{},
		&models.TelegramGroup{},
		&models.TelegramTopic{},
		&models.TelegramOutboxLog{},
		&models.ActivityLog{},
	); err != nil {
		t.Fatalf("automigrate telegram tables: %v", err)
	}
	return db
}

func seedTelegramRoutingFixture(
	t *testing.T,
	db *gorm.DB,
	keyMaterial, plainToken, chatID string,
	threadID int,
	categories []string,
	dispatchMode string,
	burstSec int,
) (models.TelegramBot, models.TelegramGroup, models.TelegramTopic) {
	t.Helper()
	enc, masked, fp, err := security.SealTelegramBotToken(keyMaterial, plainToken)
	if err != nil {
		t.Fatalf("seal token: %v", err)
	}
	now := time.Now().UTC()
	bot := models.TelegramBot{
		Name:             "Bot Utama Ops",
		BotUsername:      "catavor_ops_bot",
		TokenEncrypted:   enc,
		TokenMasked:      masked,
		TokenFingerprint: fp,
		IsActive:         true,
		CreatedAt:        now,
		UpdatedAt:        now,
	}
	if err := db.Create(&bot).Error; err != nil {
		t.Fatalf("create bot: %v", err)
	}
	grp := models.TelegramGroup{
		DefaultBotID:  bot.ID,
		Name:          "Grup Operasional",
		ChatID:        chatID,
		ChatType:      "supergroup",
		IsForum:       threadID > 0,
		MinIntervalMs: DefaultTelegramGroupIntervalMs,
		IsActive:      true,
		CreatedAt:     now,
		UpdatedAt:     now,
	}
	if err := db.Create(&grp).Error; err != nil {
		t.Fatalf("create group: %v", err)
	}
	rawCats, _ := json.Marshal(categories)
	topic := models.TelegramTopic{
		GroupID:         grp.ID,
		Name:            "Alert Sistem",
		ThreadID:        threadID,
		EventCategories: datatypes.JSON(rawCats),
		DispatchMode:    dispatchMode,
		BurstWindowSec:  burstSec,
		IsActive:        true,
		CreatedAt:       now,
		UpdatedAt:       now,
	}
	if err := db.Create(&topic).Error; err != nil {
		t.Fatalf("create topic: %v", err)
	}
	return bot, grp, topic
}

func TestTelegramOutbox_SmartBurstDigestCoalescing(t *testing.T) {
	db := setupTelegramOutboxTestDB(t)
	keyMat := "unit-test-telegram-outbox-master-key-v1"
	plainToken := "7654321098:AAH1234567890abcdefghijkLMNOPQRSTUV"

	ConfigureTelegramOutboxForTest(db, keyMat)
	defer ResetTelegramOutboxForTest()

	var sentTexts []string
	var mu sync.Mutex
	msgSeq := int64(100)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		var p struct {
			Text string `json:"text"`
		}
		_ = json.Unmarshal(body, &p)
		mu.Lock()
		sentTexts = append(sentTexts, p.Text)
		msgSeq++
		id := msgSeq
		mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"ok":     true,
			"result": map[string]interface{}{"message_id": id},
		})
	}))
	defer srv.Close()

	prevBase := telegramAPIBaseURL
	telegramAPIBaseURL = srv.URL
	defer func() { telegramAPIBaseURL = prevBase }()

	seedTelegramRoutingFixture(
		t, db, keyMat, plainToken, "-1001999000111", 42,
		[]string{TelegramCatSystemError}, TelegramDispatchSmartDigest, 20,
	)

	// 1st event goes out immediately (zero latency for the first alert).
	ok := DispatchTelegramEvent(TelegramEventInput{
		Category:     TelegramCatSystemError,
		EventKey:     "system.db_timeout",
		Severity:     "critical",
		Title:        "DB Timeout #1",
		ShortSummary: "Timeout koneksi PostgreSQL shard A",
		MessageText:  "[ERROR #1] Timeout koneksi PostgreSQL shard A",
	})
	if !ok {
		t.Fatal("expected DispatchTelegramEvent to return true when DB bot is configured")
	}

	processed, err := ProcessTelegramOutboxBatch(time.Now().UTC())
	if err != nil {
		t.Fatalf("first batch error: %v", err)
	}
	if processed != 1 {
		t.Fatalf("expected 1 processed row, got %d", processed)
	}

	// Next 4 events arrive inside the 20s burst window -> MUST coalesce into ONE queued digest row.
	for i := 2; i <= 5; i++ {
		DispatchTelegramEvent(TelegramEventInput{
			Category:     TelegramCatSystemError,
			EventKey:     "system.db_timeout",
			Severity:     "warning",
			Title:        "DB Timeout",
			ShortSummary: "Timeout berulang shard A",
			MessageText:  "[ERROR] Timeout berulang shard A",
		})
	}

	var queued []models.TelegramOutboxLog
	if err := db.Where("status = 'queued'").Find(&queued).Error; err != nil {
		t.Fatalf("query queued: %v", err)
	}
	if len(queued) != 1 {
		t.Fatalf("expected 4 burst events to coalesce into 1 queued digest row, got %d rows", len(queued))
	}
	if queued[0].BatchCount != 4 {
		t.Fatalf("expected batch_count=4, got %d", queued[0].BatchCount)
	}
	var items []TelegramBatchItem
	if err := json.Unmarshal(queued[0].BatchItems, &items); err != nil {
		t.Fatalf("unmarshal batch_items: %v", err)
	}
	if len(items) != 4 {
		t.Fatalf("expected 4 batch_items stored, got %d", len(items))
	}
	if !strings.Contains(queued[0].MessageText, "[RINGKASAN ANTI-SPAM · 4 KEJADIAN") {
		t.Fatalf("expected digest header in message_text, got: %s", queued[0].MessageText)
	}

	// Running worker before burst window expires MUST NOT flush the digest prematurely.
	if early, _ := ProcessTelegramOutboxBatch(time.Now().UTC().Add(5 * time.Second)); early != 0 {
		t.Fatalf("expected 0 rows sent before burst window expires, got %d", early)
	}

	// After 25s (> 20s burst window), the single digest flushes to Telegram.
	flushed, err := ProcessTelegramOutboxBatch(time.Now().UTC().Add(25 * time.Second))
	if err != nil {
		t.Fatalf("flush digest batch error: %v", err)
	}
	if flushed != 1 {
		t.Fatalf("expected 1 digest row flushed, got %d", flushed)
	}
	mu.Lock()
	totalHTTP := len(sentTexts)
	mu.Unlock()
	if totalHTTP != 2 {
		t.Fatalf("expected exactly 2 Telegram API calls for 5 events (1 instant + 1 digest of 4), got %d", totalHTTP)
	}
}

func TestTelegramOutbox_PerGroupPacingDoesNotBlockOtherGroup(t *testing.T) {
	db := setupTelegramOutboxTestDB(t)
	keyMat := "unit-test-pacing-key-v1"
	plainToken := "7654321099:AAH1234567890abcdefghijkLMNOPQRSTUV"

	ConfigureTelegramOutboxForTest(db, keyMat)
	defer ResetTelegramOutboxForTest()

	var mu sync.Mutex
	var deliveredChats []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		var p struct {
			ChatID string `json:"chat_id"`
		}
		_ = json.Unmarshal(body, &p)
		mu.Lock()
		deliveredChats = append(deliveredChats, p.ChatID)
		mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"ok":     true,
			"result": map[string]interface{}{"message_id": 501},
		})
	}))
	defer srv.Close()

	prevBase := telegramAPIBaseURL
	telegramAPIBaseURL = srv.URL
	defer func() { telegramAPIBaseURL = prevBase }()

	botA, _, _ := seedTelegramRoutingFixture(
		t, db, keyMat, plainToken, "-1001111111111", 0,
		[]string{TelegramCatTransaction}, TelegramDispatchInstantPaced, 20,
	)

	// Add a second distinct bot + group so bot-level 120ms spacing also does not interfere.
	encB, maskedB, fpB, err := security.SealTelegramBotToken(keyMat, "7654321088:AAH1234567890abcdefghijkLMNOPQRSTUW")
	if err != nil {
		t.Fatalf("seal token B: %v", err)
	}
	now := time.Now().UTC()
	botB := models.TelegramBot{
		Name: "Bot Finance", TokenEncrypted: encB, TokenMasked: maskedB, TokenFingerprint: fpB,
		IsActive: true, CreatedAt: now, UpdatedAt: now,
	}
	_ = db.Create(&botB).Error
	grpB := models.TelegramGroup{
		DefaultBotID: botB.ID, Name: "Grup Support", ChatID: "-1002222222222",
		ChatType: "supergroup", MinIntervalMs: DefaultTelegramGroupIntervalMs, IsActive: true, CreatedAt: now, UpdatedAt: now,
	}
	_ = db.Create(&grpB).Error
	rawSupport, _ := json.Marshal([]string{TelegramCatSupport})
	topicB := models.TelegramTopic{
		GroupID: grpB.ID, Name: "Helpdesk", ThreadID: 0, EventCategories: datatypes.JSON(rawSupport),
		DispatchMode: TelegramDispatchInstantPaced, BurstWindowSec: 20, IsActive: true, CreatedAt: now, UpdatedAt: now,
	}
	_ = db.Create(&topicB).Error
	_ = botA
	InvalidateTelegramRoutingCache()

	// Enqueue 2 instant messages to Group A and 1 message to Group B.
	DispatchTelegramEvent(TelegramEventInput{
		Category: TelegramCatTransaction, EventKey: "tx.1", Title: "TX 1", MessageText: "Transaksi #1",
	})
	DispatchTelegramEvent(TelegramEventInput{
		Category: TelegramCatTransaction, EventKey: "tx.2", Title: "TX 2", MessageText: "Transaksi #2",
	})
	DispatchTelegramEvent(TelegramEventInput{
		Category: TelegramCatSupport, EventKey: "ticket.1", Title: "Tiket 1", MessageText: "Tiket baru #1",
	})

	t0 := time.Now().UTC()
	processed, err := ProcessTelegramOutboxBatch(t0)
	if err != nil {
		t.Fatalf("batch t0 error: %v", err)
	}
	// Expect TX #1 (Group A) and Tiket #1 (Group B) sent; TX #2 rescheduled >= t0 + 3.5s.
	if processed != 2 {
		t.Fatalf("expected 2 messages sent across 2 groups (1 paced on Group A), got %d", processed)
	}

	var remaining models.TelegramOutboxLog
	if err := db.Where("event_key = 'tx.2'").First(&remaining).Error; err != nil {
		t.Fatalf("load tx.2: %v", err)
	}
	if remaining.Status != "queued" {
		t.Fatalf("expected tx.2 to remain queued due to 3.5s group pacing, got %s", remaining.Status)
	}
	if !remaining.ScheduledAt.After(t0.Add(3 * time.Second)) {
		t.Fatalf("expected tx.2 scheduled_at >= t0 + 3.5s, got %v (t0=%v)", remaining.ScheduledAt, t0)
	}

	// After 4s, TX #2 delivers cleanly.
	processed2, err := ProcessTelegramOutboxBatch(t0.Add(4 * time.Second))
	if err != nil {
		t.Fatalf("batch t0+4s error: %v", err)
	}
	if processed2 != 1 {
		t.Fatalf("expected tx.2 delivered after 4s, got %d", processed2)
	}
	mu.Lock()
	count := len(deliveredChats)
	mu.Unlock()
	if count != 3 {
		t.Fatalf("expected 3 total deliveries, got %d", count)
	}
}

func TestTelegramOutbox_RateLimit429AndUnauthorized401Handling(t *testing.T) {
	db := setupTelegramOutboxTestDB(t)
	keyMat := "unit-test-429-401-key"
	plainToken := "7777777777:AAHsecretTokenValueThatMustNeverLeak99"

	ConfigureTelegramOutboxForTest(db, keyMat)
	defer ResetTelegramOutboxForTest()

	var mu sync.Mutex
	mode := "429"
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		m := mode
		mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		switch m {
		case "429":
			w.WriteHeader(http.StatusTooManyRequests)
			_ = json.NewEncoder(w).Encode(map[string]interface{}{
				"ok":          false,
				"description": "Too Many Requests: retry after 12",
				"parameters":  map[string]interface{}{"retry_after": 12},
			})
		case "200":
			w.WriteHeader(http.StatusOK)
			_ = json.NewEncoder(w).Encode(map[string]interface{}{
				"ok":     true,
				"result": map[string]interface{}{"message_id": 999},
			})
		case "401":
			w.WriteHeader(http.StatusUnauthorized)
			_ = json.NewEncoder(w).Encode(map[string]interface{}{
				"ok":          false,
				"description": "Unauthorized",
			})
		}
	}))
	defer srv.Close()

	prevBase := telegramAPIBaseURL
	telegramAPIBaseURL = srv.URL
	defer func() { telegramAPIBaseURL = prevBase }()

	bot, grp, topic := seedTelegramRoutingFixture(
		t, db, keyMat, plainToken, "-1003333333333", 0,
		[]string{TelegramCatModeration}, TelegramDispatchInstantPaced, 20,
	)

	DispatchTelegramEvent(TelegramEventInput{
		Category: TelegramCatModeration, EventKey: "report.1", Title: "Laporan #1", MessageText: "Laporan baru",
	})

	t0 := time.Now().UTC()
	if _, err := ProcessTelegramOutboxBatch(t0); err != nil {
		t.Fatalf("unexpected error on 429: %v", err)
	}

	var row models.TelegramOutboxLog
	_ = db.Where("event_key = 'report.1'").First(&row).Error
	if row.Status != "rate_limited" || row.RetryAfterSec != 12 {
		t.Fatalf("expected status=rate_limited retry_after=12, got status=%s retry=%d", row.Status, row.RetryAfterSec)
	}
	var refreshedGrp models.TelegramGroup
	_ = db.First(&refreshedGrp, grp.ID).Error
	if refreshedGrp.RateLimitedUntil == nil || !refreshedGrp.RateLimitedUntil.After(t0.Add(10*time.Second)) {
		t.Fatalf("expected group.RateLimitedUntil set > t0+10s, got %v", refreshedGrp.RateLimitedUntil)
	}

	// Switch Telegram mock to 200 and advance past cooldown (15s).
	mu.Lock()
	mode = "200"
	mu.Unlock()
	if n, err := ProcessTelegramOutboxBatch(t0.Add(15 * time.Second)); err != nil || n != 1 {
		t.Fatalf("expected recovery after 429 cooldown, n=%d err=%v", n, err)
	}
	_ = db.First(&row, row.ID).Error
	if row.Status != "sent" || row.TelegramMessageID != 999 {
		t.Fatalf("expected sent with msg_id=999, got status=%s msg_id=%d", row.Status, row.TelegramMessageID)
	}

	// Now simulate 401 Unauthorized on a test message -> fails immediately, never leaks raw token.
	mu.Lock()
	mode = "401"
	mu.Unlock()
	testLog, err := EnqueueTelegramTestMessage(db, topic.ID, "Tes 401", "Dzik")
	if err != nil {
		t.Fatalf("enqueue test message: %v", err)
	}
	_, _ = ProcessTelegramOutboxBatch(t0.Add(25 * time.Second))
	var failedRow models.TelegramOutboxLog
	_ = db.First(&failedRow, testLog.ID).Error
	if failedRow.Status != "failed" || failedRow.HTTPStatus != 401 {
		t.Fatalf("expected failed HTTP 401, got status=%s http=%d", failedRow.Status, failedRow.HTTPStatus)
	}
	if strings.Contains(failedRow.LastError, plainToken) {
		t.Fatalf("SECURITY BREACH: raw bot token leaked into last_error: %s", failedRow.LastError)
	}
	var refreshedBot models.TelegramBot
	_ = db.First(&refreshedBot, bot.ID).Error
	if refreshedBot.LastError == "" || strings.Contains(refreshedBot.LastError, plainToken) {
		t.Fatalf("expected sanitized bot.LastError populated, got %q", refreshedBot.LastError)
	}
}

func TestTelegramOutbox_CriticalAuditRoutingAndRetentionPurge(t *testing.T) {
	db := setupTelegramOutboxTestDB(t)
	keyMat := "unit-test-audit-retention-key"
	plainToken := "7888888888:AAH1234567890abcdefghijkLMNOPQRSTUV"

	ConfigureTelegramOutboxForTest(db, keyMat)
	defer ResetTelegramOutboxForTest()

	seedTelegramRoutingFixture(
		t, db, keyMat, plainToken, "-1004444444444", 7,
		[]string{TelegramCatSecurityAudit}, TelegramDispatchInstantPaced, 20,
	)

	// Critical superadmin RBAC action MUST route into security_audit outbox.
	if err := RecordActivityErr(RecordActivityParams{
		DB:          db,
		Category:    "superadmin",
		Action:      "rbac.role_update",
		ActorRole:   "superadmin",
		ActorName:   "Dzik",
		EntityType:  "role",
		EntityTitle: "Moderator",
		Description: "Memperbarui izin moderasi",
	}); err != nil {
		t.Fatalf("RecordActivityErr superadmin: %v", err)
	}
	// Routine merchant product edit MUST NOT route into security_audit outbox.
	if err := RecordActivityErr(RecordActivityParams{
		DB:          db,
		Category:    "product",
		Action:      "product.update",
		ActorRole:   "merchant",
		ActorName:   "Toko A",
		EntityType:  "product",
		EntityTitle: "Produk 1",
		Description: "Ubah harga",
	}); err != nil {
		t.Fatalf("RecordActivityErr merchant: %v", err)
	}

	var auditLogs []models.TelegramOutboxLog
	_ = db.Where("event_category = ?", TelegramCatSecurityAudit).Find(&auditLogs).Error
	if len(auditLogs) != 1 {
		t.Fatalf("expected exactly 1 critical audit outbox row, got %d", len(auditLogs))
	}
	if auditLogs[0].EventKey != "rbac.role_update" {
		t.Fatalf("unexpected event_key: %s", auditLogs[0].EventKey)
	}

	// Test retention cleaner (30d sent, 60d failed).
	now := time.Now().UTC()
	oldSent := models.TelegramOutboxLog{
		ChatIDSnapshot: "-1004444444444", EventCategory: TelegramCatTest, EventKey: "old.sent",
		Title: "Old Sent", MessageText: "old", Status: "sent", ScheduledAt: now.AddDate(0, 0, -40),
		CreatedAt: now.AddDate(0, 0, -40), UpdatedAt: now.AddDate(0, 0, -40),
	}
	freshSent := models.TelegramOutboxLog{
		ChatIDSnapshot: "-1004444444444", EventCategory: TelegramCatTest, EventKey: "fresh.sent",
		Title: "Fresh Sent", MessageText: "fresh", Status: "sent", ScheduledAt: now.AddDate(0, 0, -5),
		CreatedAt: now.AddDate(0, 0, -5), UpdatedAt: now.AddDate(0, 0, -5),
	}
	oldFailed := models.TelegramOutboxLog{
		ChatIDSnapshot: "-1004444444444", EventCategory: TelegramCatTest, EventKey: "old.failed",
		Title: "Old Failed", MessageText: "old fail", Status: "failed", ScheduledAt: now.AddDate(0, 0, -70),
		CreatedAt: now.AddDate(0, 0, -70), UpdatedAt: now.AddDate(0, 0, -70),
	}
	recentFailed := models.TelegramOutboxLog{
		ChatIDSnapshot: "-1004444444444", EventCategory: TelegramCatTest, EventKey: "recent.failed",
		Title: "Recent Failed", MessageText: "recent fail", Status: "failed", ScheduledAt: now.AddDate(0, 0, -40),
		CreatedAt: now.AddDate(0, 0, -40), UpdatedAt: now.AddDate(0, 0, -40),
	}
	for _, r := range []*models.TelegramOutboxLog{&oldSent, &freshSent, &oldFailed, &recentFailed} {
		if err := db.Create(r).Error; err != nil {
			t.Fatalf("seed retention row %s: %v", r.EventKey, err)
		}
	}

	deleted, err := PurgeOldTelegramOutboxLogs(db, 30, 60)
	if err != nil {
		t.Fatalf("PurgeOldTelegramOutboxLogs: %v", err)
	}
	if deleted != 2 {
		t.Fatalf("expected 2 expired logs purged (oldSent + oldFailed), got %d", deleted)
	}

	var remainKeys []string
	var remain []models.TelegramOutboxLog
	_ = db.Find(&remain).Error
	for _, r := range remain {
		remainKeys = append(remainKeys, r.EventKey)
	}
	joined := strings.Join(remainKeys, ",")
	if !strings.Contains(joined, "fresh.sent") || !strings.Contains(joined, "recent.failed") {
		t.Fatalf("expected fresh.sent and recent.failed preserved, got: %s", joined)
	}
}
