package services

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"

	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
)

func TestTelegramNotifier_SendsToExpectedBotAndThreadWithDedup(t *testing.T) {
	type capturedReq struct {
		Path     string
		ChatID   string  `json:"chat_id"`
		ThreadID float64 `json:"message_thread_id"`
		Text     string  `json:"text"`
	}

	var mu sync.Mutex
	var reqs []capturedReq

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body capturedReq
		_ = json.NewDecoder(r.Body).Decode(&body)
		body.Path = r.URL.Path
		mu.Lock()
		reqs = append(reqs, body)
		mu.Unlock()
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"ok":true}`))
	}))
	defer srv.Close()

	prevBase := telegramAPIBaseURL
	telegramAPIBaseURL = srv.URL
	defer func() { telegramAPIBaseURL = prevBase }()

	t.Setenv("TELEGRAM_CHAT_ID", "-1005840656498")
	t.Setenv("TELEGRAM_TX_BOT_TOKEN", "tx-token-test")
	t.Setenv("TELEGRAM_TX_THREAD_ID", "2")
	t.Setenv("TELEGRAM_ERR_BOT_TOKEN", "err-token-test")
	t.Setenv("TELEGRAM_ERR_THREAD_ID", "3")

	// Clear in-memory dedup for clean isolated assertion
	telegramDedupMu.Lock()
	telegramDedup = make(map[string]int64)
	telegramDedupMu.Unlock()

	ord := &models.SubscriptionOrder{
		ID:             501,
		OrderNumber:    "INV-TEST-501",
		StoreID:        12,
		PlanCode:       "pro_starter",
		DurationMonths: 1,
		FinalAmount:    security.MoneyFromRupiah(30000),
		PaymentMethod:  "qris",
	}

	// 1. Transaction notification -> thread 2, second call deduplicated
	NotifyTelegramSubscriptionPaid(nil, ord, "aulaa_webhook")
	NotifyTelegramSubscriptionPaid(nil, ord, "aulaa_webhook")

	// 2. System error notification -> thread 3, duplicate error suppressed
	NotifyTelegramSystemError("panic_recover", "GET /api/broken: nil pointer")
	NotifyTelegramSystemError("panic_recover", "GET /api/broken: nil pointer")

	// Poll briefly for async goroutine delivery (since worker wasn't started globally in unit test)
	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		mu.Lock()
		n := len(reqs)
		mu.Unlock()
		if n >= 2 {
			break
		}
		time.Sleep(15 * time.Millisecond)
	}

	mu.Lock()
	defer mu.Unlock()
	if len(reqs) != 2 {
		t.Fatalf("captured requests = %d, want exactly 2 (deduped), got %+v", len(reqs), reqs)
	}

	var sawTx, sawErr bool
	for _, rq := range reqs {
		switch rq.Path {
		case "/bottx-token-test/sendMessage":
			sawTx = true
			if rq.ChatID != "-1005840656498" || rq.ThreadID != 2 {
				t.Fatalf("unexpected tx payload: %+v", rq)
			}
		case "/boterr-token-test/sendMessage":
			sawErr = true
			if rq.ChatID != "-1005840656498" || rq.ThreadID != 3 {
				t.Fatalf("unexpected err payload: %+v", rq)
			}
		default:
			t.Fatalf("unexpected bot path: %s", rq.Path)
		}
	}
	if !sawTx || !sawErr {
		t.Fatalf("missing expected notifications: sawTx=%v sawErr=%v", sawTx, sawErr)
	}
}

func TestTelegramNotifier_SharedBotSubRoomsMaskingAnd429Retry(t *testing.T) {
	type capturedReq struct {
		Path     string
		ChatID   string  `json:"chat_id"`
		ThreadID float64 `json:"message_thread_id"`
		Text     string  `json:"text"`
	}

	var mu sync.Mutex
	var reqs []capturedReq
	attempts := 0

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body capturedReq
		_ = json.NewDecoder(r.Body).Decode(&body)
		body.Path = r.URL.Path

		mu.Lock()
		attempts++
		curAttempt := attempts
		if curAttempt == 1 {
			mu.Unlock()
			w.WriteHeader(http.StatusTooManyRequests)
			_, _ = w.Write([]byte(`{"ok":false,"parameters":{"retry_after":1}}`))
			return
		}
		reqs = append(reqs, body)
		mu.Unlock()

		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"ok":true}`))
	}))
	defer srv.Close()

	prevBase := telegramAPIBaseURL
	telegramAPIBaseURL = srv.URL
	defer func() { telegramAPIBaseURL = prevBase }()

	t.Setenv("TELEGRAM_CHAT_ID", "-1005840656498")
	t.Setenv("TELEGRAM_TX_BOT_TOKEN", "shared-biz-token")
	t.Setenv("TELEGRAM_TX_THREAD_ID", "2")
	t.Setenv("TELEGRAM_REG_THREAD_ID", "")
	t.Setenv("TELEGRAM_TICKET_THREAD_ID", "11")
	t.Setenv("TELEGRAM_REPORT_THREAD_ID", "12")

	telegramDedupMu.Lock()
	telegramDedup = make(map[string]int64)
	telegramDedupMu.Unlock()

	// 1. Guard: unset TELEGRAM_REG_THREAD_ID must NOT send into General (thread 0)
	NotifyTelegramStoreRegistered(
		&models.User{ID: 7, Email: "rahasia@gmail.com"},
		&models.Store{ID: 77, StoreTitle: "Toko Aman", Slug: "toko-aman", Plan: "free"},
		nil,
	)

	// 2. Enable REG thread and trigger registration, ticket, SLA, report, pending_verification
	t.Setenv("TELEGRAM_REG_THREAD_ID", "10")
	NotifyTelegramStoreRegistered(
		&models.User{ID: 8, Email: "dzik@gmail.com"},
		&models.Store{ID: 78, StoreTitle: "Toko Uji", Slug: "toko-uji", Plan: "free"},
		nil,
	)
	NotifyTelegramSupportTicketCreated(&models.SupportTicket{
		ID: 91, TicketNumber: "TKT-91", Category: "billing", Priority: "high", Subject: "Butuh Bantuan",
	})
	NotifyTelegramReportCreated(&models.Report{
		ID: 44, ReportNumber: "RPT-44", TargetType: "store", StoreTitle: "Toko Uji", StoreSlug: "toko-uji",
		ReasonLabel: "Produk Terlarang", ReasonCategory: "prohibited",
	}, 3)
	NotifyTelegramSubscriptionPendingVerification(nil, &models.SubscriptionOrder{
		ID: 61, OrderNumber: "INV-VERIF-61", StoreID: 78, PlanCode: "pro_starter",
		DurationMonths: 1, FinalAmount: security.MoneyFromRupiah(30000), PaymentStatus: "pending_verification",
	})

	deadline := time.Now().Add(4 * time.Second)
	for time.Now().Before(deadline) {
		mu.Lock()
		n := len(reqs)
		mu.Unlock()
		if n >= 4 {
			break
		}
		time.Sleep(25 * time.Millisecond)
	}

	mu.Lock()
	defer mu.Unlock()
	if len(reqs) != 4 {
		t.Fatalf("captured = %d, want 4 (1 guard skipped, 4 delivered with 429 retry), got %+v", len(reqs), reqs)
	}
	threads := map[int]string{}
	for _, rq := range reqs {
		if rq.Path != "/botshared-biz-token/sendMessage" {
			t.Fatalf("expected shared biz bot path, got %s", rq.Path)
		}
		threads[int(rq.ThreadID)] = rq.Text
		if rq.ThreadID == 10 {
			if got := rq.Text; containsRawEmail(got, "dzik@gmail.com") || !containsRawEmail(got, "d***@gmail.com") {
				t.Fatalf("expected masked email d***@gmail.com in registration alert, got %q", got)
			}
		}
	}
	for _, wantThread := range []int{2, 10, 11, 12} {
		if _, ok := threads[wantThread]; !ok {
			t.Fatalf("missing message for thread_id=%d; got threads=%v", wantThread, threads)
		}
	}
}

func containsRawEmail(haystack, needle string) bool {
	return len(needle) > 0 && len(haystack) >= len(needle) && (func() bool {
		for i := 0; i <= len(haystack)-len(needle); i++ {
			if haystack[i:i+len(needle)] == needle {
				return true
			}
		}
		return false
	})()
}

func TestHTTPAlertDedupAcrossRequestIDs(t *testing.T) {
	const first = "POST /api/orders -> status 503 [req_id=abc]"
	key := telegramErrorKey("http_5xx", first)
	if key != telegramErrorKey("http_5xx", "POST /api/orders -> status 503 [req_id=xyz]") {
		t.Fatal("request IDs split the same incident")
	}
	for _, detail := range []string{"POST /api/orders -> status 500 [req_id=abc]", "GET /api/orders -> status 503 [req_id=abc]", "POST /api/users -> status 503 [req_id=abc]"} {
		if key == telegramErrorKey("http_5xx", detail) {
			t.Fatalf("merged unrelated incident %q", detail)
		}
	}
	if telegramErrorKey("http_5xx", "GET /x (502) [req_id=a]: unavailable") != telegramErrorKey("http_5xx", "GET /x (502) [req_id=b]: unavailable") {
		t.Fatal("Fiber errors should ignore request IDs")
	}
	if telegramErrorKey("security_lockout", first) != "err:security_lockout:"+first {
		t.Fatal("changed non-HTTP alerts")
	}
}
