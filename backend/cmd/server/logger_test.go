package main

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"

	"github.com/rs/zerolog"
)

func TestConfigureLogger_ProductionJSONAndLogLevel(t *testing.T) {
	prevLevel := zerolog.GlobalLevel()
	defer zerolog.SetGlobalLevel(prevLevel)

	var jsonBuf, consoleBuf bytes.Buffer
	l := configureLogger("production", "warn", "", &jsonBuf, &consoleBuf)
	l.Info().Msg("suppressed-info-message")
	l.Warn().Str("request_id", "req-99").Msg("visible-warn-message")

	if consoleBuf.Len() != 0 {
		t.Fatalf("production mode must not write to console writer, got: %s", consoleBuf.String())
	}
	line := strings.TrimSpace(jsonBuf.String())
	if strings.Contains(line, "suppressed-info-message") {
		t.Fatalf("LOG_LEVEL=warn must suppress info logs, got: %s", line)
	}
	var parsed map[string]any
	if err := json.Unmarshal([]byte(line), &parsed); err != nil {
		t.Fatalf("production log must be valid JSON, got %q err=%v", line, err)
	}
	if parsed["service"] != "catavor-backend" || parsed["env"] != "production" || parsed["message"] != "visible-warn-message" || parsed["request_id"] != "req-99" {
		t.Fatalf("unexpected structured log fields: %v", parsed)
	}
}
