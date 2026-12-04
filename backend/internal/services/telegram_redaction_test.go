package services

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/rs/zerolog"
	"github.com/rs/zerolog/log"
)

// TestSendTelegramJob_NetworkErrorRedactsBotToken verifies AUDIT-CRIT-04:
// transport/URL errors from Telegram HTTP requests must scrub `/bot<token>`
// and raw bot tokens before logging or returning to callers.
func TestSendTelegramJob_NetworkErrorRedactsBotToken(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))
	closedURL := srv.URL
	srv.Close()

	prevBase := telegramAPIBaseURL
	telegramAPIBaseURL = closedURL
	t.Cleanup(func() { telegramAPIBaseURL = prevBase })

	var logBuf bytes.Buffer
	prevLogger := log.Logger
	log.Logger = zerolog.New(&logBuf)
	t.Cleanup(func() { log.Logger = prevLogger })

	secretToken := "123456789:AAH_SUPER_SECRET_TEST_TOKEN_XYZ"
	err := sendTelegramJob(telegramMessageJob{
		target: telegramTarget{
			BotToken: secretToken,
			ChatID:   "-100123456789",
		},
		text: "uji redaksi token telegram",
	})
	if err == nil {
		t.Fatal("diharapkan error koneksi terhadap server tertutup, dapat nil")
	}

	errText := err.Error()
	logText := logBuf.String()

	if strings.Contains(errText, secretToken) || strings.Contains(errText, "AAH_SUPER_SECRET") || strings.Contains(errText, "123456789:AAH") {
		t.Fatalf("error mengembalikan token Telegram mentah: %s", errText)
	}
	if !strings.Contains(errText, "[REDACTED]") {
		t.Fatalf("error seharusnya memuat marker [REDACTED], got: %s", errText)
	}
	if strings.Contains(logText, secretToken) || strings.Contains(logText, "AAH_SUPER_SECRET") || strings.Contains(logText, "123456789:AAH") {
		t.Fatalf("log zerolog membocorkan token Telegram mentah: %s", logText)
	}
	if !strings.Contains(logText, "[REDACTED]") {
		t.Fatalf("log zerolog seharusnya memuat marker [REDACTED], got: %s", logText)
	}
}
