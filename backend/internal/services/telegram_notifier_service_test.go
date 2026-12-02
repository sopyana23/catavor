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
