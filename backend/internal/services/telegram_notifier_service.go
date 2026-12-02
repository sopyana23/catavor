package services

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/rs/zerolog/log"
	"gorm.io/gorm"
)

type telegramTarget struct {
	BotToken string
	ChatID   string
	ThreadID int
}

type telegramMessageJob struct {
	target telegramTarget
	text   string
}

var (
	telegramAPIBaseURL = "https://api.telegram.org"
	telegramHTTPClient = &http.Client{Timeout: 6 * time.Second}

	telegramWorkerOnce sync.Once
	telegramQueue      chan telegramMessageJob
	telegramStopCh     chan struct{}
	telegramDoneCh     chan struct{}

	telegramDedupMu sync.Mutex
	telegramDedup   = make(map[string]int64)
)

// InitTelegramNotifier starts the bounded asynchronous Telegram notification worker.
func InitTelegramNotifier() {
	telegramWorkerOnce.Do(func() {
		telegramQueue = make(chan telegramMessageJob, 128)
		telegramStopCh = make(chan struct{})
		telegramDoneCh = make(chan struct{})
		go runTelegramWorker()
	})
}

// ShutdownTelegramNotifier drains pending Telegram notifications within ctx timeout.
func ShutdownTelegramNotifier(ctx context.Context) {
	if telegramStopCh == nil || telegramDoneCh == nil {
		return
	}
	close(telegramStopCh)
	select {
	case <-telegramDoneCh:
	case <-ctx.Done():
	}
}

func runTelegramWorker() {
	defer close(telegramDoneCh)
	for {
		select {
		case job := <-telegramQueue:
			_ = sendTelegramJob(job)
		case <-telegramStopCh:
			for {
				select {
				case job := <-telegramQueue:
					_ = sendTelegramJob(job)
				default:
					return
				}
			}
		}
	}
}

func loadTelegramTarget(kind string) telegramTarget {
	prefix := "TELEGRAM_" + strings.ToUpper(kind) + "_"
	token := strings.TrimSpace(os.Getenv(prefix + "BOT_TOKEN"))
	chatID := strings.TrimSpace(os.Getenv(prefix + "CHAT_ID"))
	if chatID == "" {
		chatID = strings.TrimSpace(os.Getenv("TELEGRAM_CHAT_ID"))
	}
	threadStr := strings.TrimSpace(os.Getenv(prefix + "THREAD_ID"))
	threadID, _ := strconv.Atoi(threadStr)
	if threadID < 0 {
		threadID = 0
	}
	return telegramTarget{
		BotToken: token,
		ChatID:   chatID,
		ThreadID: threadID,
	}
}

func (t telegramTarget) isConfigured() bool {
	return t.BotToken != "" && t.ChatID != ""
}

func claimTelegramDedup(key string, window time.Duration) bool {
	if key == "" || window <= 0 {
		return true
	}
	redisKey := "catavor:tg:dedup:" + database.HashCachePart(key)
	ctx, cancel := context.WithTimeout(context.Background(), 400*time.Millisecond)
	acquired, usedRedis := database.AcquireCooldownKey(ctx, redisKey, window)
	cancel()
	if usedRedis {
		return acquired
	}

	now := time.Now().Unix()
	ttlSec := int64(window.Seconds())
	telegramDedupMu.Lock()
	defer telegramDedupMu.Unlock()
	if len(telegramDedup) > 2000 {
		for k, exp := range telegramDedup {
			if now >= exp {
				delete(telegramDedup, k)
			}
		}
	}
	if exp, ok := telegramDedup[key]; ok && now < exp {
		return false
	}
	telegramDedup[key] = now + ttlSec
	return true
}

func enqueueTelegramJob(target telegramTarget, text string) {
	if !target.isConfigured() || strings.TrimSpace(text) == "" {
		return
	}
	if telegramQueue != nil {
		select {
		case telegramQueue <- telegramMessageJob{target: target, text: text}:
			return
		default:
			log.Warn().Msg("telegram: queue penuh, notifikasi dilewati secara aman")
			return
		}
	}
	go func(j telegramMessageJob) {
		defer func() { _ = recover() }()
		_ = sendTelegramJob(j)
	}(telegramMessageJob{target: target, text: text})
}

func sendTelegramJob(job telegramMessageJob) error {
	if !job.target.isConfigured() {
		return nil
	}
	msg := job.text
	if runes := []rune(msg); len(runes) > 3900 {
		msg = string(runes[:3900]) + "\n..."
	}

	payload := map[string]interface{}{
		"chat_id":                  job.target.ChatID,
		"text":                     msg,
		"disable_web_page_preview": true,
	}
	if job.target.ThreadID > 0 {
		payload["message_thread_id"] = job.target.ThreadID
	}
	bodyBytes, err := json.Marshal(payload)
	if err != nil {
		return err
	}

	endpoint := fmt.Sprintf("%s/bot%s/sendMessage", strings.TrimRight(telegramAPIBaseURL, "/"), job.target.BotToken)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(bodyBytes))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := telegramHTTPClient.Do(req)
	if err != nil {
		log.Warn().Err(err).Msg("telegram: gagal mengirim notifikasi")
		return err
	}
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))
	_ = resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		log.Warn().Int("status", resp.StatusCode).Msg("telegram: API mengembalikan status non-2xx")
		return fmt.Errorf("telegram status %d", resp.StatusCode)
	}
	return nil
}

func formatRupiahSimple(m security.Money) string {
	val := m.RupiahInt64()
	neg := val < 0
	if neg {
		val = -val
	}
	s := strconv.FormatInt(val, 10)
	var out []byte
	for i, c := range s {
		if i > 0 && (len(s)-i)%3 == 0 {
			out = append(out, '.')
		}
		out = append(out, byte(c))
	}
	if neg {
		return "-Rp " + string(out)
	}
	return "Rp " + string(out)
}

// NotifyTelegramSubscriptionPaid emits a concise transaction confirmation to the private Telegram Transaction room.
func NotifyTelegramSubscriptionPaid(db *gorm.DB, order *models.SubscriptionOrder, source string) {
	if order == nil || order.ID == 0 {
		return
	}
	target := loadTelegramTarget("TX")
	if !target.isConfigured() {
		return
	}
	dedupKey := fmt.Sprintf("sub:%d:%s", order.ID, order.OrderNumber)
	if !claimTelegramDedup(dedupKey, 5*time.Minute) {
		return
	}

	storeLabel := fmt.Sprintf("Store #%d", order.StoreID)
	if db != nil && order.StoreID > 0 {
		var st models.Store
		if err := db.Select("id, store_title, slug").First(&st, order.StoreID).Error; err == nil && st.StoreTitle != "" {
			storeLabel = fmt.Sprintf("%s (@%s)", st.StoreTitle, st.Slug)
		}
	}

	method := strings.TrimSpace(order.PaymentMethod)
	if method == "" {
		method = strings.TrimSpace(order.PaymentMode)
	}
	if method == "" {
		method = "-"
	}

	wib := time.Now().In(time.FixedZone("WIB", 7*3600)).Format("02 Jan 2006 15:04 WIB")
	msg := fmt.Sprintf(
		"[TRANSAKSI LANGGANAN SUKSES]\nInvoice: %s\nToko: %s\nPaket: %s (%d bln)\nNominal: %s\nMetode: %s\nJalur: %s\nWaktu: %s",
		order.OrderNumber, storeLabel, order.PlanCode, order.DurationMonths,
		formatRupiahSimple(order.FinalAmount), method, source, wib,
	)
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramAdOrderPaid emits a paid ad-campaign notification to the private Telegram Transaction room.
func NotifyTelegramAdOrderPaid(orderID uint64, storeID uint, campaignName string, amount security.Money, durationDays int) {
	if orderID == 0 {
		return
	}
	target := loadTelegramTarget("TX")
	if !target.isConfigured() {
		return
	}
	dedupKey := fmt.Sprintf("ad:%d", orderID)
	if !claimTelegramDedup(dedupKey, 5*time.Minute) {
		return
	}
	wib := time.Now().In(time.FixedZone("WIB", 7*3600)).Format("02 Jan 2006 15:04 WIB")
	msg := fmt.Sprintf(
		"[TRANSAKSI IKLAN SUKSES]\nAd Order: #%d\nStore ID: %d\nKampanye: %s\nDurasi: %d hari\nNominal: %s\nWaktu: %s",
		orderID, storeID, strings.TrimSpace(campaignName), durationDays, formatRupiahSimple(amount), wib,
	)
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramSystemError emits deduplicated runtime/system failure alerts to the private Telegram Error room.
func NotifyTelegramSystemError(source string, detail string) {
	target := loadTelegramTarget("ERR")
	if !target.isConfigured() {
		return
	}
	src := strings.TrimSpace(source)
	if src == "" {
		src = "backend"
	}
	msgDetail := strings.TrimSpace(detail)
	if msgDetail == "" {
		return
	}
	if !claimTelegramDedup("err:"+src+":"+msgDetail, 5*time.Minute) {
		return
	}
	wib := time.Now().In(time.FixedZone("WIB", 7*3600)).Format("02 Jan 2006 15:04 WIB")
	msg := fmt.Sprintf("[CATAVOR ERROR] %s\nDetail: %s\nWaktu: %s", src, msgDetail, wib)
	enqueueTelegramJob(target, msg)
}
