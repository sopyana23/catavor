package services

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestWorkerGuard_GuardCycleAndSafeGoAlertTelegram(t *testing.T) {
	telegramDedupMu.Lock()
	telegramDedup = make(map[string]int64)
	telegramDedupMu.Unlock()

	t.Setenv("TELEGRAM_CHAT_ID", "-100999")
	t.Setenv("TELEGRAM_ERR_BOT_TOKEN", "err-tok")
	t.Setenv("TELEGRAM_ERR_THREAD_ID", "3")

	var mu sync.Mutex
	var texts []string

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body map[string]interface{}
		_ = json.NewDecoder(r.Body).Decode(&body)
		mu.Lock()
		if txt, ok := body["text"].(string); ok {
			texts = append(texts, txt)
		}
		mu.Unlock()
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"ok":true}`))
	}))
	defer srv.Close()
	prevBase := telegramAPIBaseURL
	telegramAPIBaseURL = srv.URL
	defer func() { telegramAPIBaseURL = prevBase }()

	// 1. Returned error from GuardCycle triggers Telegram alert
	err := GuardCycle("unit_worker_err", func() error {
		return errors.New("simulated db timeout")
	})
	if err == nil || !strings.Contains(err.Error(), "simulated db timeout") {
		t.Fatalf("expected wrapped/returned error, got %v", err)
	}

	// 2. Panic inside GuardCycle is recovered, converted into error, and alerts Telegram
	panicErr := GuardCycle("unit_worker_panic", func() error {
		panic("unexpected nil deref")
	})
	if panicErr == nil || !strings.Contains(panicErr.Error(), "unexpected nil deref") {
		t.Fatalf("expected panic converted to error, got %v", panicErr)
	}

	// 3. Panic inside SafeGo does not crash test process and alerts Telegram
	done := make(chan struct{})
	SafeGo("unit_safego_panic", func() {
		defer close(done)
		panic("async goroutine boom")
	})
	select {
	case <-done:
	case <-time.After(2 * time.Second):
		t.Fatal("SafeGo timed out waiting for panicked goroutine defer")
	}

	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		mu.Lock()
		count := len(texts)
		mu.Unlock()
		if count >= 3 {
			break
		}
		time.Sleep(25 * time.Millisecond)
	}

	mu.Lock()
	joined := strings.Join(texts, "\n---\n")
	gotCount := len(texts)
	mu.Unlock()

	if gotCount != 3 {
		t.Fatalf("expected 3 Telegram error alerts, got %d (%s)", gotCount, joined)
	}
	for _, want := range []string{"worker:unit_worker_err", "panic:worker:unit_worker_panic", "panic:goroutine:unit_safego_panic", "simulated db timeout", "unexpected nil deref", "async goroutine boom"} {
		if !strings.Contains(joined, want) {
			t.Fatalf("expected Telegram alerts to contain %q, got:\n%s", want, joined)
		}
	}
}
