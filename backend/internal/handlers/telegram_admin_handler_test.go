package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/services"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func setupTelegramHandlerTestApp(t *testing.T) (*fiber.App, *gorm.DB, *config.Config, **models.User) {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatalf("open sqlite db: %v", err)
	}
	if err := db.AutoMigrate(
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.TelegramBot{},
		&models.TelegramGroup{},
		&models.TelegramTopic{},
		&models.TelegramOutboxLog{},
		&models.DatabaseBackupPolicy{},
		&models.DatabaseBackupRun{},
		&models.ActivityLog{},
	); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	services.InitRBACService(db)
	services.GetRBACService().RefreshCache()

	cfg := &config.Config{
		AppEnv:           "test",
		JWTSecret:        "test-jwt-secret-telegram-handler-v1",
		MFAEncryptionKey: "test-mfa-key-telegram-handler-v1",
	}
	services.ConfigureTelegramOutboxForTest(db, cfg.MFAEncryptionKey)
	t.Cleanup(func() {
		services.ResetTelegramOutboxForTest()
	})

	var currentOperator *models.User
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		if currentOperator != nil {
			c.Locals("user", currentOperator)
		}
		return c.Next()
	})
	h := NewTelegramAdminHandler(cfg, db)
	h.RegisterRoutes(app, cfg)
	app.Post("/internal/ops/backup-event", h.InternalIngestBackupEvent)
	app.Post("/internal/ops/monitoring-alert", h.InternalIngestMonitoringAlert)

	return app, db, cfg, &currentOperator
}

func tgDoJSONReq(t *testing.T, app *fiber.App, method, url string, payload interface{}) (int, string, map[string]interface{}) {
	t.Helper()
	var bodyReader io.Reader
	if payload != nil {
		raw, err := json.Marshal(payload)
		if err != nil {
			t.Fatalf("marshal payload: %v", err)
		}
		bodyReader = bytes.NewReader(raw)
	}
	req := httptest.NewRequest(method, url, bodyReader)
	req.Header.Set("Content-Type", "application/json")
	resp, err := app.Test(req, 5000)
	if err != nil {
		t.Fatalf("app.Test %s %s: %v", method, url, err)
	}
	defer resp.Body.Close()
	rawResp, _ := io.ReadAll(resp.Body)
	var parsed map[string]interface{}
	_ = json.Unmarshal(rawResp, &parsed)
	return resp.StatusCode, string(rawResp), parsed
}

func TestTelegramAdminHandler_FullCRUD_ZeroTokenLeak_LogFiltering_AndRBAC(t *testing.T) {
	app, db, _, opPtr := setupTelegramHandlerTestApp(t)

	// 1. RBAC checks: unauthenticated -> 401, merchant -> 403, superadmin -> 200.
	code, _, _ := tgDoJSONReq(t, app, http.MethodGet, "/telegram/overview", nil)
	if code != http.StatusUnauthorized {
		t.Fatalf("unauthenticated overview expected 401, got %d", code)
	}
	*opPtr = &models.User{ID: 55, Name: "Merchant Biasa", PlatformRole: "merchant"}
	code, _, _ = tgDoJSONReq(t, app, http.MethodGet, "/telegram/overview", nil)
	if code != http.StatusForbidden {
		t.Fatalf("merchant overview expected 403, got %d", code)
	}

	// Switch to Superadmin
	*opPtr = &models.User{ID: 1, Name: "Dzik Admin", Email: "dzik@catavor.test", PlatformRole: "superadmin"}

	rawBotToken := "8123456789:AAHSuperSecretTokenMustNeverAppearInAPI99"
	// 2. Create Bot
	code, rawStr, res := tgDoJSONReq(t, app, http.MethodPost, "/telegram/bots", map[string]interface{}{
		"name":         "Bot Operasional Utama",
		"bot_token":    rawBotToken,
		"bot_username": "@catavor_main_bot",
		"description":  "Bot produksi utama",
	})
	if code != http.StatusCreated {
		t.Fatalf("create bot expected 201, got %d: %s", code, rawStr)
	}
	if strings.Contains(rawStr, rawBotToken) || strings.Contains(rawStr, "token_encrypted") {
		t.Fatalf("SECURITY BREACH: raw token or encrypted blob leaked in create response: %s", rawStr)
	}
	botData := res["data"].(map[string]interface{})
	botID := uint(botData["id"].(float64))

	// Duplicate token MUST return 409 Conflict
	code, _, _ = tgDoJSONReq(t, app, http.MethodPost, "/telegram/bots", map[string]interface{}{
		"name":      "Duplikat Bot",
		"bot_token": rawBotToken,
	})
	if code != http.StatusConflict {
		t.Fatalf("duplicate bot token expected 409, got %d", code)
	}

	// 3. Create Group (with auto_create_general_topic=false)
	code, rawStr, res = tgDoJSONReq(t, app, http.MethodPost, "/telegram/groups", map[string]interface{}{
		"default_bot_id":  botID,
		"name":            "Grup Command Center",
		"chat_id":         "-1001888777666",
		"chat_type":       "supergroup",
		"is_forum":        true,
		"min_interval_ms": 3500,
	})
	if code != http.StatusCreated {
		t.Fatalf("create group expected 201, got %d: %s", code, rawStr)
	}
	groupID := uint(res["data"].(map[string]interface{})["id"].(float64))

	// Deleting in-use bot MUST return 409 Conflict
	code, _, _ = tgDoJSONReq(t, app, http.MethodDelete, fmt.Sprintf("/telegram/bots/%d", botID), nil)
	if code != http.StatusConflict {
		t.Fatalf("deleting bot referenced by group expected 409, got %d", code)
	}

	// 4. Create 2 Topics inside Group
	code, rawStr, res = tgDoJSONReq(t, app, http.MethodPost, "/telegram/topics", map[string]interface{}{
		"group_id":         groupID,
		"name":             "Topik Transaksi",
		"thread_id":        10,
		"event_categories": []string{"transaction"},
		"dispatch_mode":    "smart_digest",
		"burst_window_sec": 20,
	})
	if code != http.StatusCreated {
		t.Fatalf("create topic 1 expected 201, got %d: %s", code, rawStr)
	}
	topic1ID := uint(res["data"].(map[string]interface{})["id"].(float64))

	// Duplicate (group_id, thread_id) -> 409 Conflict
	code, _, _ = tgDoJSONReq(t, app, http.MethodPost, "/telegram/topics", map[string]interface{}{
		"group_id":  groupID,
		"name":      "Tabrakan Thread",
		"thread_id": 10,
	})
	if code != http.StatusConflict {
		t.Fatalf("duplicate topic thread_id expected 409, got %d", code)
	}

	code, rawStr, res = tgDoJSONReq(t, app, http.MethodPost, "/telegram/topics", map[string]interface{}{
		"group_id":         groupID,
		"name":             "Topik Error & Keamanan",
		"thread_id":        20,
		"event_categories": []string{"system_error", "security_audit"},
		"dispatch_mode":    "instant_paced",
	})
	if code != http.StatusCreated {
		t.Fatalf("create topic 2 expected 201, got %d: %s", code, rawStr)
	}
	topic2ID := uint(res["data"].(map[string]interface{})["id"].(float64))

	// 5. Verify Overview never leaks raw token and returns accurate counts
	code, rawStr, overviewRes := tgDoJSONReq(t, app, http.MethodGet, "/telegram/overview", nil)
	if code != http.StatusOK {
		t.Fatalf("overview expected 200, got %d: %s", code, rawStr)
	}
	if strings.Contains(rawStr, rawBotToken) || strings.Contains(rawStr, "token_encrypted") {
		t.Fatalf("SECURITY BREACH: raw token leaked in overview: %s", rawStr)
	}
	ovData := overviewRes["data"].(map[string]interface{})
	metrics := ovData["metrics"].(map[string]interface{})
	if metrics["total_bots"].(float64) != 1 || metrics["total_groups"].(float64) != 1 || metrics["total_topics"].(float64) != 2 {
		t.Fatalf("unexpected overview metrics: %+v", metrics)
	}

	// 6. Test Send into topic1 + direct seeded failed log in topic2
	code, rawStr, _ = tgDoJSONReq(t, app, http.MethodPost, "/telegram/test-send", map[string]interface{}{
		"topic_id": topic1ID,
		"message":  "Halo ini tes dari Dzik",
	})
	if code != http.StatusCreated {
		t.Fatalf("test-send expected 201, got %d: %s", code, rawStr)
	}
	now := time.Now().UTC()
	failedLog := models.TelegramOutboxLog{
		BotID: &botID, BotNameSnapshot: "Bot Operasional Utama",
		GroupID: &groupID, GroupNameSnapshot: "Grup Command Center", ChatIDSnapshot: "-1001888777666",
		TopicID: &topic2ID, TopicNameSnapshot: "Topik Error & Keamanan", ThreadIDSnapshot: 20,
		EventCategory: "system_error", EventKey: "panic.test", Severity: "critical",
		Title: "Error Kritis Uji Coba", MessageText: "Simulasi gagal 500",
		BatchCount: 1, Status: "failed", Attempts: 5, MaxAttempts: 5, HTTPStatus: 500,
		LastError: "HTTP 500: Internal Error", ScheduledAt: now, CreatedAt: now, UpdatedAt: now,
	}
	if err := db.Create(&failedLog).Error; err != nil {
		t.Fatalf("seed failed log: %v", err)
	}

	// 7. Filter /logs by topic_id, status, and search query q
	code, _, logsT1 := tgDoJSONReq(t, app, http.MethodGet, fmt.Sprintf("/telegram/logs?topic_id=%d", topic1ID), nil)
	if code != http.StatusOK {
		t.Fatalf("logs topic1 expected 200, got %d", code)
	}
	if len(logsT1["data"].([]interface{})) != 1 {
		t.Fatalf("expected 1 log in topic1, got %d", len(logsT1["data"].([]interface{})))
	}

	code, _, logsFailed := tgDoJSONReq(t, app, http.MethodGet, fmt.Sprintf("/telegram/logs?group_id=%d&status=failed&q=Simulasi", groupID), nil)
	if code != http.StatusOK {
		t.Fatalf("logs failed expected 200, got %d", code)
	}
	if len(logsFailed["data"].([]interface{})) != 1 {
		t.Fatalf("expected 1 failed matching log, got %d", len(logsFailed["data"].([]interface{})))
	}

	// 8. Retry failed log -> status becomes queued
	code, rawStr, _ = tgDoJSONReq(t, app, http.MethodPost, fmt.Sprintf("/telegram/logs/%d/retry", failedLog.ID), nil)
	if code != http.StatusOK {
		t.Fatalf("retry log expected 200, got %d: %s", code, rawStr)
	}
	var refreshed models.TelegramOutboxLog
	_ = db.First(&refreshed, failedLog.ID).Error
	if refreshed.Status != "queued" || refreshed.Attempts != 0 {
		t.Fatalf("expected retried log queued attempts=0, got status=%s attempts=%d", refreshed.Status, refreshed.Attempts)
	}

	// 9. Cancel queued log -> status becomes cancelled
	code, rawStr, _ = tgDoJSONReq(t, app, http.MethodPost, fmt.Sprintf("/telegram/logs/%d/cancel", failedLog.ID), nil)
	if code != http.StatusOK {
		t.Fatalf("cancel log expected 200, got %d: %s", code, rawStr)
	}
	_ = db.First(&refreshed, failedLog.ID).Error
	if refreshed.Status != "cancelled" {
		t.Fatalf("expected cancelled status, got %s", refreshed.Status)
	}
}

func TestTelegramAdminHandler_DatabaseBackupPolicyRunsAndLoopbackGuard(t *testing.T) {
	app, db, _, opPtr := setupTelegramHandlerTestApp(t)
	*opPtr = &models.User{ID: 1, Name: "Dzik Admin", Email: "dzik@catavor.test", PlatformRole: "superadmin"}

	// Setup a bot, group, and dedicated database_backup topic
	_, _, botRes := tgDoJSONReq(t, app, http.MethodPost, "/telegram/bots", map[string]interface{}{
		"name":      "Bot Backup DB",
		"bot_token": "8555666777:AAH1234567890abcdefghijkLMNOPQRSTUV",
	})
	botID := uint(botRes["data"].(map[string]interface{})["id"].(float64))
	_, _, grpRes := tgDoJSONReq(t, app, http.MethodPost, "/telegram/groups", map[string]interface{}{
		"default_bot_id": botID,
		"name":           "Grup Infra",
		"chat_id":        "-100777888999",
	})
	grpID := uint(grpRes["data"].(map[string]interface{})["id"].(float64))
	code, raw, _ := tgDoJSONReq(t, app, http.MethodPost, "/telegram/topics", map[string]interface{}{
		"group_id":         grpID,
		"name":             "Backup Database",
		"thread_id":        88,
		"event_categories": []string{"database_backup"},
		"dispatch_mode":    "instant_paced",
	})
	if code != http.StatusCreated {
		t.Fatalf("create backup topic expected 201, got %d: %s", code, raw)
	}

	// 1. Non-loopback app.Test (0.0.0.0 remote IP) MUST be rejected with 403
	rawBody, _ := json.Marshal(map[string]interface{}{"job_kind": "pg_dump", "status": "success"})
	nonLoopbackReq := httptest.NewRequest(http.MethodPost, "/internal/ops/backup-event", bytes.NewReader(rawBody))
	nonLoopbackReq.Header.Set("Content-Type", "application/json")
	nonLoopbackResp, err := app.Test(nonLoopbackReq, 5000)
	if err != nil {
		t.Fatalf("non-loopback test err: %v", err)
	}
	_ = nonLoopbackResp.Body.Close()
	if nonLoopbackResp.StatusCode != http.StatusForbidden {
		t.Fatalf("non-loopback /internal/ops/backup-event expected 403, got %d", nonLoopbackResp.StatusCode)
	}

	// 2. Real TCP loopback listener: X-Forwarded-For -> 403, direct 127.0.0.1 -> 201 for both success & failed
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("listen loopback: %v", err)
	}
	defer ln.Close()
	go func() { _ = app.Listener(ln) }()
	defer func() { _ = app.Shutdown() }()

	baseURL := "http://" + ln.Addr().String()
	httpClient := &http.Client{Timeout: 5 * time.Second}

	proxiedReq, _ := http.NewRequest(http.MethodPost, baseURL+"/internal/ops/backup-event", bytes.NewReader(rawBody))
	proxiedReq.Header.Set("Content-Type", "application/json")
	proxiedReq.Header.Set("X-Forwarded-For", "203.0.113.10")
	proxiedResp, err := httpClient.Do(proxiedReq)
	if err != nil {
		t.Fatalf("proxied loopback err: %v", err)
	}
	_ = proxiedResp.Body.Close()
	if proxiedResp.StatusCode != http.StatusForbidden {
		t.Fatalf("proxied loopback /internal/ops/backup-event expected 403, got %d", proxiedResp.StatusCode)
	}

	for _, st := range []string{"success", "failed"} {
		payloadBytes, _ := json.Marshal(map[string]interface{}{
			"job_kind":        "pg_dump",
			"status":          st,
			"trigger_source":  "cron",
			"artifact_name":   "catavor-test-" + st + ".dump.gpg",
			"size_bytes":      285000,
			"checksum_sha256": "deadbeef12345678",
			"duration_ms":     3500,
			"encrypted_gpg":   true,
			"r2_synced":       st == "success",
			"error_message":   map[bool]string{true: "pg_dump exit=2"}[st == "failed"],
		})
		directReq, _ := http.NewRequest(http.MethodPost, baseURL+"/internal/ops/backup-event", bytes.NewReader(payloadBytes))
		directReq.Header.Set("Content-Type", "application/json")
		directResp, err := httpClient.Do(directReq)
		if err != nil {
			t.Fatalf("direct loopback (%s) err: %v", st, err)
		}
		respBytes, _ := io.ReadAll(directResp.Body)
		_ = directResp.Body.Close()
		if directResp.StatusCode != http.StatusCreated {
			t.Fatalf("loopback ingest (%s) expected 201, got %d: %s", st, directResp.StatusCode, string(respBytes))
		}
	}

	// 3. Update backup policy via PUT /telegram/backup-policy
	code, raw, polRes := tgDoJSONReq(t, app, http.MethodPut, "/telegram/backup-policy", map[string]interface{}{
		"expected_interval_hours":        6,
		"grace_minutes":                  45,
		"pitr_basebackup_interval_hours": 24,
		"notify_on_success":              true,
		"notify_on_failure":              true,
		"watchdog_enabled":               true,
	})
	if code != http.StatusOK {
		t.Fatalf("update backup policy expected 200, got %d: %s", code, raw)
	}
	if polRes["data"].(map[string]interface{})["grace_minutes"].(float64) != 45 {
		t.Fatalf("expected updated grace_minutes=45, got %v", polRes["data"])
	}

	// 4. List backup runs via GET /telegram/backup-runs
	code, raw, runsRes := tgDoJSONReq(t, app, http.MethodGet, "/telegram/backup-runs?limit=10", nil)
	if code != http.StatusOK {
		t.Fatalf("list backup runs expected 200, got %d: %s", code, raw)
	}
	if len(runsRes["data"].([]interface{})) != 2 {
		t.Fatalf("expected 2 backup runs, got %d", len(runsRes["data"].([]interface{})))
	}

	// 5. Trigger manual compliance report -> queues 3rd database_backup outbox message
	code, raw, _ = tgDoJSONReq(t, app, http.MethodPost, "/telegram/backup-check", map[string]interface{}{
		"send_report": true,
	})
	if code != http.StatusOK {
		t.Fatalf("backup-check expected 200, got %d: %s", code, raw)
	}

	var outboxCount int64
	_ = db.Model(&models.TelegramOutboxLog{}).Where("event_category = ?", "database_backup").Count(&outboxCount).Error
	if outboxCount != 3 {
		t.Fatalf("expected 3 database_backup Telegram outbox rows (success + failed + manual report), got %d", outboxCount)
	}
}

func TestTelegramAdminHandler_InternalMonitoringAlertLoopbackAndFallbackSignal(t *testing.T) {
	app, db, _, opPtr := setupTelegramHandlerTestApp(t)
	*opPtr = &models.User{ID: 77, Name: "Super Admin Ops", Email: "ops@catavor.com", PlatformRole: "superadmin"}

	// 1. Non-loopback app.Test MUST return 403
	bodyBytes, _ := json.Marshal(map[string]interface{}{
		"source":       "prometheus_alertmanager",
		"category":     "system_error",
		"event_key":    "prometheus.firing.CatavorRedisDegraded",
		"severity":     "critical",
		"title":        "[FIRING: CRITICAL] Prometheus · CatavorRedisDegraded",
		"message_text": "Redis degraded test body",
	})
	nonLoopReq := httptest.NewRequest(http.MethodPost, "/internal/ops/monitoring-alert", bytes.NewReader(bodyBytes))
	nonLoopReq.Header.Set("Content-Type", "application/json")
	nonLoopResp, err := app.Test(nonLoopReq, 5000)
	if err != nil {
		t.Fatalf("non-loopback monitoring-alert err: %v", err)
	}
	_ = nonLoopResp.Body.Close()
	if nonLoopResp.StatusCode != http.StatusForbidden {
		t.Fatalf("non-loopback /internal/ops/monitoring-alert expected 403, got %d", nonLoopResp.StatusCode)
	}

	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("listen loopback: %v", err)
	}
	defer ln.Close()
	go func() { _ = app.Listener(ln) }()
	defer func() { _ = app.Shutdown() }()

	baseURL := "http://" + ln.Addr().String()
	httpClient := &http.Client{Timeout: 5 * time.Second}

	// 2. Spoofed X-Forwarded-For on loopback MUST return 403
	spoofReq, _ := http.NewRequest(http.MethodPost, baseURL+"/internal/ops/monitoring-alert", bytes.NewReader(bodyBytes))
	spoofReq.Header.Set("Content-Type", "application/json")
	spoofReq.Header.Set("X-Forwarded-For", "198.51.100.7")
	spoofResp, err := httpClient.Do(spoofReq)
	if err != nil {
		t.Fatalf("spoof monitoring-alert err: %v", err)
	}
	_ = spoofResp.Body.Close()
	if spoofResp.StatusCode != http.StatusForbidden {
		t.Fatalf("spoofed XFF /internal/ops/monitoring-alert expected 403, got %d", spoofResp.StatusCode)
	}

	// 3. Direct loopback with 0 configured bots/routes MUST return 503 (accepted=false) -> signals direct fallback!
	noRouteReq, _ := http.NewRequest(http.MethodPost, baseURL+"/internal/ops/monitoring-alert", bytes.NewReader(bodyBytes))
	noRouteReq.Header.Set("Content-Type", "application/json")
	noRouteResp, err := httpClient.Do(noRouteReq)
	if err != nil {
		t.Fatalf("direct no-route err: %v", err)
	}
	_ = noRouteResp.Body.Close()
	if noRouteResp.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("no-route /internal/ops/monitoring-alert expected 503, got %d", noRouteResp.StatusCode)
	}

	// 4. Create active bot, group, and system_error topic, then verify 201 Created + persisted outbox log
	_, _, botRes := tgDoJSONReq(t, app, http.MethodPost, "/telegram/bots", map[string]interface{}{
		"name":      "Ops Alert Bot",
		"bot_token": "7555111888:AAH1234567890abcdefghijkLMNOPQRSTUV",
	})
	botID := uint(botRes["data"].(map[string]interface{})["id"].(float64))
	_, _, grpRes := tgDoJSONReq(t, app, http.MethodPost, "/telegram/groups", map[string]interface{}{
		"default_bot_id": botID,
		"name":           "Grup Ops",
		"chat_id":        "-100777666555",
	})
	grpID := uint(grpRes["data"].(map[string]interface{})["id"].(float64))
	code, raw, _ := tgDoJSONReq(t, app, http.MethodPost, "/telegram/topics", map[string]interface{}{
		"group_id":         grpID,
		"name":             "Error Sistem & Keamanan",
		"thread_id":        3,
		"event_categories": []string{"system_error"},
		"dispatch_mode":    "smart_digest",
	})
	if code != http.StatusCreated {
		t.Fatalf("create system_error topic expected 201, got %d: %s", code, raw)
	}

	okReq, _ := http.NewRequest(http.MethodPost, baseURL+"/internal/ops/monitoring-alert", bytes.NewReader(bodyBytes))
	okReq.Header.Set("Content-Type", "application/json")
	okResp, err := httpClient.Do(okReq)
	if err != nil {
		t.Fatalf("direct accepted err: %v", err)
	}
	okRaw, _ := io.ReadAll(okResp.Body)
	_ = okResp.Body.Close()
	if okResp.StatusCode != http.StatusCreated {
		t.Fatalf("accepted /internal/ops/monitoring-alert expected 201, got %d: %s", okResp.StatusCode, string(okRaw))
	}

	retry, err := httpClient.Post(baseURL+"/internal/ops/monitoring-alert", "application/json", bytes.NewReader(bodyBytes))
	if err != nil {
		t.Fatal(err)
	}
	retryBody, err := io.ReadAll(retry.Body)
	retry.Body.Close()
	if err != nil || retry.StatusCode != http.StatusOK || !bytes.Contains(retryBody, []byte(`"deduplicated":true`)) {
		t.Fatalf("duplicate must be acknowledged without fallback: %d %s", retry.StatusCode, retryBody)
	}
	var rows int64
	if err := db.Model(&models.TelegramOutboxLog{}).Where("event_key = ?", "prometheus.firing.CatavorRedisDegraded").Count(&rows).Error; err != nil || rows != 1 {
		t.Fatalf("duplicate persisted: %d %v", rows, err)
	}
	var stored models.TelegramOutboxLog
	if err := db.Where("event_key = ?", "prometheus.firing.CatavorRedisDegraded").First(&stored).Error; err != nil {
		t.Fatalf("expected persisted monitoring outbox row: %v", err)
	}
	if stored.EventCategory != "system_error" || stored.MessageText != "Redis degraded test body" {
		t.Fatalf("unexpected persisted row: cat=%s text=%s", stored.EventCategory, stored.MessageText)
	}
}

func TestTelegramAdminHandler_TopicMinSeverityCreateUpdateOverview(t *testing.T) {
	app, db, _, opPtr := setupTelegramHandlerTestApp(t)
	*opPtr = &models.User{ID: 1, Name: "Dzik Admin", Email: "dzik@catavor.test", PlatformRole: "superadmin"}

	_, _, botRes := tgDoJSONReq(t, app, http.MethodPost, "/telegram/bots", map[string]interface{}{
		"name":      "Bot Filter",
		"bot_token": "7666111222:AAH1234567890abcdefghijkLMNOPQRSTUV",
	})
	botID := uint(botRes["data"].(map[string]interface{})["id"].(float64))
	_, _, grpRes := tgDoJSONReq(t, app, http.MethodPost, "/telegram/groups", map[string]interface{}{
		"default_bot_id": botID,
		"name":           "Grup Filter",
		"chat_id":        "-100888999000",
	})
	grpID := uint(grpRes["data"].(map[string]interface{})["id"].(float64))

	code, raw, createRes := tgDoJSONReq(t, app, http.MethodPost, "/telegram/topics", map[string]interface{}{
		"group_id":         grpID,
		"name":             "Audit Kritis",
		"thread_id":        44,
		"event_categories": []string{"security_audit"},
		"dispatch_mode":    "instant_paced",
		"min_severity":     "warning",
	})
	if code != http.StatusCreated {
		t.Fatalf("create topic with min_severity expected 201, got %d: %s", code, raw)
	}
	topicData := createRes["data"].(map[string]interface{})
	if topicData["min_severity"] != "warning" {
		t.Fatalf("expected created topic min_severity=warning, got %v", topicData["min_severity"])
	}
	topicID := uint(topicData["id"].(float64))

	code, raw, _ = tgDoJSONReq(t, app, http.MethodPut, fmt.Sprintf("/telegram/topics/%d", topicID), map[string]interface{}{
		"min_severity": "critical",
	})
	if code != http.StatusOK {
		t.Fatalf("update topic min_severity expected 200, got %d: %s", code, raw)
	}

	var storedTopic models.TelegramTopic
	if err := db.First(&storedTopic, topicID).Error; err != nil {
		t.Fatalf("load topic: %v", err)
	}
	if storedTopic.MinSeverity != "critical" {
		t.Fatalf("expected stored MinSeverity=critical, got %q", storedTopic.MinSeverity)
	}

	code, _, ovRes := tgDoJSONReq(t, app, http.MethodGet, "/telegram/overview", nil)
	if code != http.StatusOK {
		t.Fatalf("overview expected 200, got %d", code)
	}
	topics := ovRes["data"].(map[string]interface{})["topics"].([]interface{})
	if len(topics) != 1 || topics[0].(map[string]interface{})["min_severity"] != "critical" {
		t.Fatalf("expected overview topic min_severity=critical, got %+v", topics)
	}
}
