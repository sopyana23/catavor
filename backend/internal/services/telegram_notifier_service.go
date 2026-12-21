package services

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"regexp"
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
	ShutdownTelegramOutbox(ctx)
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
	defer func() {
		if r := recover(); r != nil {
			log.Error().Interface("panic", r).Msg("telegram: worker panic recovered")
		}
		close(telegramDoneCh)
	}()
	var lastSentAt time.Time
	const minSpacing = 200 * time.Millisecond

	paceSend := func(job telegramMessageJob) {
		if !lastSentAt.IsZero() {
			if wait := minSpacing - time.Since(lastSentAt); wait > 0 {
				time.Sleep(wait)
			}
		}
		_ = sendTelegramJob(job)
		lastSentAt = time.Now()
	}

	for {
		select {
		case job := <-telegramQueue:
			paceSend(job)
		case <-telegramStopCh:
			for {
				select {
				case job := <-telegramQueue:
					paceSend(job)
				default:
					return
				}
			}
		}
	}
}

func loadTelegramTarget(kind string) telegramTarget {
	upperKind := strings.ToUpper(strings.TrimSpace(kind))
	prefix := "TELEGRAM_" + upperKind + "_"
	explicitToken := strings.TrimSpace(os.Getenv(prefix + "BOT_TOKEN"))
	token := explicitToken
	// Business sub-rooms (REG, TICKET, REPORT) share Bot 2 (TELEGRAM_TX_BOT_TOKEN) when no separate token is set.
	if token == "" && (upperKind == "REG" || upperKind == "TICKET" || upperKind == "REPORT") {
		token = strings.TrimSpace(os.Getenv("TELEGRAM_TX_BOT_TOKEN"))
	}

	chatID := strings.TrimSpace(os.Getenv(prefix + "CHAT_ID"))
	if chatID == "" {
		chatID = strings.TrimSpace(os.Getenv("TELEGRAM_CHAT_ID"))
	}

	threadStr := strings.TrimSpace(os.Getenv(prefix + "THREAD_ID"))
	threadID, _ := strconv.Atoi(threadStr)
	if threadID < 0 {
		threadID = 0
	}

	// Prevent shared-bot business sub-rooms from leaking into the group's General topic if thread ID is not set yet.
	if (upperKind == "REG" || upperKind == "TICKET" || upperKind == "REPORT") && explicitToken == "" && threadID == 0 {
		return telegramTarget{}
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

const maxTelegramDedupEntries = 4096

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
	if _, exists := telegramDedup[key]; !exists && len(telegramDedup) >= maxTelegramDedupEntries {
		for k, exp := range telegramDedup {
			if now >= exp {
				delete(telegramDedup, k)
			}
		}
		for len(telegramDedup) >= maxTelegramDedupEntries {
			var oldestKey string
			var oldestExp int64
			first := true
			for k, exp := range telegramDedup {
				if first || exp < oldestExp {
					oldestKey = k
					oldestExp = exp
					first = false
				}
			}
			if oldestKey == "" {
				break
			}
			delete(telegramDedup, oldestKey)
		}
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

var telegramBotTokenPathRe = regexp.MustCompile(`/bot[^/\s"']+`)

// redactTelegramErr ensures Telegram Bot API tokens embedded in *url.Error paths never leak into logs (AUDIT-CRIT-04).
func redactTelegramErr(err error, botToken string) error {
	if err == nil {
		return nil
	}
	msg := telegramBotTokenPathRe.ReplaceAllString(err.Error(), "/bot[REDACTED]")
	if trimmed := strings.TrimSpace(botToken); trimmed != "" {
		msg = strings.ReplaceAll(msg, trimmed, "[REDACTED]")
	}
	return errors.New(msg)
}

func postTelegramMessageOnce(target telegramTarget, bodyBytes []byte) (statusCode int, retryAfterSec int, err error) {
	endpoint := fmt.Sprintf("%s/bot%s/sendMessage", strings.TrimRight(telegramAPIBaseURL, "/"), target.BotToken)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(bodyBytes))
	if err != nil {
		return 0, 0, redactTelegramErr(err, target.BotToken)
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := telegramHTTPClient.Do(req)
	if err != nil {
		return 0, 0, redactTelegramErr(err, target.BotToken)
	}
	rawResp, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
	_ = resp.Body.Close()

	if resp.StatusCode == http.StatusTooManyRequests {
		var rateResp struct {
			Parameters struct {
				RetryAfter int `json:"retry_after"`
			} `json:"parameters"`
		}
		_ = json.Unmarshal(rawResp, &rateResp)
		return resp.StatusCode, rateResp.Parameters.RetryAfter, nil
	}
	return resp.StatusCode, 0, nil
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

	status, retryAfter, err := postTelegramMessageOnce(job.target, bodyBytes)
	if err != nil {
		log.Warn().Err(err).Msg("telegram: gagal mengirim notifikasi")
		return err
	}
	if status == http.StatusTooManyRequests {
		wait := time.Duration(retryAfter) * time.Second
		if wait <= 0 {
			wait = 1 * time.Second
		} else if wait > 5*time.Second {
			wait = 5 * time.Second
		}
		time.Sleep(wait)
		status, _, err = postTelegramMessageOnce(job.target, bodyBytes)
		if err != nil {
			log.Warn().Err(err).Msg("telegram: gagal mengirim ulang notifikasi pasca-429")
			return err
		}
	}

	if status < 200 || status >= 300 {
		log.Warn().Int("status", status).Msg("telegram: API mengembalikan status non-2xx")
		return fmt.Errorf("telegram status %d", status)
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

func maskEmailForAlert(email string) string {
	cleaned := strings.TrimSpace(email)
	at := strings.Index(cleaned, "@")
	if at <= 0 || at >= len(cleaned)-1 {
		if cleaned == "" {
			return "-"
		}
		return "***"
	}
	local := []rune(cleaned[:at])
	domain := cleaned[at+1:]
	if len(local) == 1 {
		return string(local[0]) + "***@" + domain
	}
	return string(local[0]) + "***@" + domain
}

func truncateTextForAlert(raw string, maxRunes int) string {
	cleaned := strings.Join(strings.Fields(strings.TrimSpace(raw)), " ")
	if cleaned == "" {
		return "-"
	}
	runes := []rune(cleaned)
	if len(runes) <= maxRunes {
		return cleaned
	}
	return string(runes[:maxRunes]) + "..."
}

func wibTimestampNow() string {
	return time.Now().In(time.FixedZone("WIB", 7*3600)).Format("02 Jan 2006 15:04 WIB")
}

// NotifyTelegramSubscriptionPaid emits a concise transaction confirmation to the private Telegram Transaction room.
func NotifyTelegramSubscriptionPaid(db *gorm.DB, order *models.SubscriptionOrder, source string) {
	if order == nil || order.ID == 0 {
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

	dedupKey := fmt.Sprintf("sub:%d:%s", order.ID, order.OrderNumber)
	msg := fmt.Sprintf(
		"[TRANSAKSI LANGGANAN SUKSES]\nInvoice: %s\nToko: %s\nPaket: %s (%d bln)\nNominal: %s\nMetode: %s\nJalur: %s\nWaktu: %s",
		order.OrderNumber, storeLabel, order.PlanCode, order.DurationMonths,
		formatRupiahSimple(order.FinalAmount), method, source, wibTimestampNow(),
	)
	if DispatchTelegramEvent(TelegramEventInput{
		Category:     TelegramCatTransaction,
		EventKey:     "subscription.paid",
		Severity:     "info",
		DedupKey:     dedupKey,
		DedupWindow:  5 * time.Minute,
		Title:        fmt.Sprintf("Langganan Lunas · %s", order.OrderNumber),
		ShortSummary: fmt.Sprintf("%s · %s (%s)", storeLabel, order.PlanCode, formatRupiahSimple(order.FinalAmount)),
		MessageText:  msg,
	}) {
		return
	}
	target := loadTelegramTarget("TX")
	if !target.isConfigured() {
		return
	}
	if !claimTelegramDedup(dedupKey, 5*time.Minute) {
		return
	}
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramSubscriptionPendingVerification notifies finance/admin in the Transaction room when a manual payment awaits review.
func NotifyTelegramSubscriptionPendingVerification(db *gorm.DB, order *models.SubscriptionOrder) {
	if order == nil || order.ID == 0 || !strings.EqualFold(strings.TrimSpace(order.PaymentStatus), "pending_verification") {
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

	dedupKey := fmt.Sprintf("sub_verif:%d:%s", order.ID, order.OrderNumber)
	msg := fmt.Sprintf(
		"[MENUNGGU VERIFIKASI LANGGANAN]\nInvoice: %s\nToko: %s\nPaket: %s (%d bln)\nNominal: %s\nMetode: %s\nStatus: pending_verification\nWaktu: %s",
		order.OrderNumber, storeLabel, order.PlanCode, order.DurationMonths,
		formatRupiahSimple(order.FinalAmount), method, wibTimestampNow(),
	)
	if DispatchTelegramEvent(TelegramEventInput{
		Category:     TelegramCatTransaction,
		EventKey:     "subscription.pending_verification",
		Severity:     "warning",
		DedupKey:     dedupKey,
		DedupWindow:  5 * time.Minute,
		Title:        fmt.Sprintf("Verifikasi Langganan · %s", order.OrderNumber),
		ShortSummary: fmt.Sprintf("%s menunggu verifikasi %s", storeLabel, formatRupiahSimple(order.FinalAmount)),
		MessageText:  msg,
	}) {
		return
	}
	target := loadTelegramTarget("TX")
	if !target.isConfigured() {
		return
	}
	if !claimTelegramDedup(dedupKey, 5*time.Minute) {
		return
	}
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramSubscriptionRejected emits a rejection alert to the Telegram Transaction room.
func NotifyTelegramSubscriptionRejected(db *gorm.DB, order *models.SubscriptionOrder) {
	if order == nil || order.ID == 0 {
		return
	}
	storeLabel := fmt.Sprintf("Store #%d", order.StoreID)
	if db != nil && order.StoreID > 0 {
		var st models.Store
		if err := db.Select("id, store_title, slug").First(&st, order.StoreID).Error; err == nil && st.StoreTitle != "" {
			storeLabel = fmt.Sprintf("%s (@%s)", st.StoreTitle, st.Slug)
		}
	}
	dedupKey := fmt.Sprintf("sub_reject:%d:%s", order.ID, order.OrderNumber)
	msg := fmt.Sprintf(
		"[TAGIHAN LANGGANAN DITOLAK]\nInvoice: %s\nToko: %s\nNominal: %s\nAlasan: %s\nWaktu: %s",
		order.OrderNumber, storeLabel, formatRupiahSimple(order.FinalAmount), truncateTextForAlert(order.RejectionReason, 120), wibTimestampNow(),
	)
	if DispatchTelegramEvent(TelegramEventInput{
		Category:     TelegramCatTransaction,
		EventKey:     "subscription.rejected",
		Severity:     "warning",
		DedupKey:     dedupKey,
		DedupWindow:  5 * time.Minute,
		Title:        fmt.Sprintf("Tagihan Ditolak · %s", order.OrderNumber),
		ShortSummary: fmt.Sprintf("%s ditolak: %s", storeLabel, truncateTextForAlert(order.RejectionReason, 90)),
		MessageText:  msg,
	}) {
		return
	}
	target := loadTelegramTarget("TX")
	if !target.isConfigured() {
		return
	}
	if !claimTelegramDedup(dedupKey, 5*time.Minute) {
		return
	}
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramAdOrderPaid emits a paid ad-campaign notification to the private Telegram Transaction room.
func NotifyTelegramAdOrderPaid(orderID uint64, storeID uint, campaignName string, amount security.Money, durationDays int) {
	if orderID == 0 {
		return
	}
	dedupKey := fmt.Sprintf("ad:%d", orderID)
	msg := fmt.Sprintf(
		"[TRANSAKSI IKLAN SUKSES]\nAd Order: #%d\nStore ID: %d\nKampanye: %s\nDurasi: %d hari\nNominal: %s\nWaktu: %s",
		orderID, storeID, strings.TrimSpace(campaignName), durationDays, formatRupiahSimple(amount), wibTimestampNow(),
	)
	if DispatchTelegramEvent(TelegramEventInput{
		Category:     TelegramCatTransaction,
		EventKey:     "ads.paid",
		Severity:     "info",
		DedupKey:     dedupKey,
		DedupWindow:  5 * time.Minute,
		Title:        fmt.Sprintf("Iklan Lunas · #%d", orderID),
		ShortSummary: fmt.Sprintf("Kampanye %s (%s)", truncateTextForAlert(campaignName, 50), formatRupiahSimple(amount)),
		MessageText:  msg,
	}) {
		return
	}
	target := loadTelegramTarget("TX")
	if !target.isConfigured() {
		return
	}
	if !claimTelegramDedup(dedupKey, 5*time.Minute) {
		return
	}
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramAdOrderPending notifies admin in the Transaction room when manual ad payment proof awaits verification.
func NotifyTelegramAdOrderPending(orderID uint64, storeID uint, storeTitle string, amount security.Money) {
	if orderID == 0 {
		return
	}
	dedupKey := fmt.Sprintf("ad_verif:%d", orderID)
	msg := fmt.Sprintf(
		"[MENUNGGU VERIFIKASI IKLAN]\nAd Order: #%d\nToko: %s (#%d)\nNominal: %s\nStatus: pending_verification\nWaktu: %s",
		orderID, truncateTextForAlert(storeTitle, 60), storeID, formatRupiahSimple(amount), wibTimestampNow(),
	)
	if DispatchTelegramEvent(TelegramEventInput{
		Category:     TelegramCatTransaction,
		EventKey:     "ads.pending_verification",
		Severity:     "warning",
		DedupKey:     dedupKey,
		DedupWindow:  5 * time.Minute,
		Title:        fmt.Sprintf("Verifikasi Iklan · #%d", orderID),
		ShortSummary: fmt.Sprintf("%s menunggu verifikasi %s", truncateTextForAlert(storeTitle, 50), formatRupiahSimple(amount)),
		MessageText:  msg,
	}) {
		return
	}
	target := loadTelegramTarget("TX")
	if !target.isConfigured() {
		return
	}
	if !claimTelegramDedup(dedupKey, 5*time.Minute) {
		return
	}
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramAdOrderRejected notifies admin in the Transaction room when an ad payment is rejected.
func NotifyTelegramAdOrderRejected(orderID uint64, storeID uint, campaignName string, amount security.Money, reason string) {
	if orderID == 0 {
		return
	}
	dedupKey := fmt.Sprintf("ad_reject:%d", orderID)
	msg := fmt.Sprintf(
		"[TAGIHAN IKLAN DITOLAK]\nAd Order: #%d\nStore ID: %d\nKampanye: %s\nNominal: %s\nAlasan: %s\nWaktu: %s",
		orderID, storeID, truncateTextForAlert(campaignName, 60), formatRupiahSimple(amount), truncateTextForAlert(reason, 120), wibTimestampNow(),
	)
	if DispatchTelegramEvent(TelegramEventInput{
		Category:     TelegramCatTransaction,
		EventKey:     "ads.rejected",
		Severity:     "warning",
		DedupKey:     dedupKey,
		DedupWindow:  5 * time.Minute,
		Title:        fmt.Sprintf("Tagihan Iklan Ditolak · #%d", orderID),
		ShortSummary: fmt.Sprintf("Kampanye %s ditolak: %s", truncateTextForAlert(campaignName, 40), truncateTextForAlert(reason, 80)),
		MessageText:  msg,
	}) {
		return
	}
	target := loadTelegramTarget("TX")
	if !target.isConfigured() {
		return
	}
	if !claimTelegramDedup(dedupKey, 5*time.Minute) {
		return
	}
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramStoreRegistered sends a masked registration alert to the Registration room.
func NotifyTelegramStoreRegistered(user *models.User, store *models.Store, order *models.SubscriptionOrder) {
	if store == nil || store.ID == 0 {
		return
	}
	method := "Email"
	maskedEmail := "-"
	var userID uint
	if user != nil {
		userID = user.ID
		maskedEmail = maskEmailForAlert(user.Email)
		if user.GoogleID != nil && strings.TrimSpace(*user.GoogleID) != "" {
			method = "Google SSO"
		}
	}
	planInfo := strings.TrimSpace(store.Plan)
	if planInfo == "" {
		planInfo = "free"
	}
	if order != nil && order.ID > 0 && order.PlanCode != "" {
		planInfo = fmt.Sprintf("%s (order %s: %s)", planInfo, order.PlanCode, order.PaymentStatus)
	}

	dedupKey := fmt.Sprintf("reg:%d", store.ID)
	msg := fmt.Sprintf(
		"[PENDAFTARAN BARU]\nToko: %s (@%s, #%d)\nUser ID: #%d (%s)\nMetode: %s\nPaket: %s\nWaktu: %s",
		truncateTextForAlert(store.StoreTitle, 60), store.Slug, store.ID,
		userID, maskedEmail, method, planInfo, wibTimestampNow(),
	)
	if DispatchTelegramEvent(TelegramEventInput{
		Category:     TelegramCatRegistration,
		EventKey:     "store.registered",
		Severity:     "info",
		DedupKey:     dedupKey,
		DedupWindow:  5 * time.Minute,
		Title:        fmt.Sprintf("Pendaftaran Baru · @%s", store.Slug),
		ShortSummary: fmt.Sprintf("%s (@%s) via %s · %s", truncateTextForAlert(store.StoreTitle, 45), store.Slug, method, planInfo),
		MessageText:  msg,
	}) {
		return
	}
	target := loadTelegramTarget("REG")
	if !target.isConfigured() {
		return
	}
	if !claimTelegramDedup(dedupKey, 5*time.Minute) {
		return
	}
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramSupportTicketCreated alerts the Ticket room when a merchant/user opens a support ticket.
func NotifyTelegramSupportTicketCreated(ticket *models.SupportTicket) {
	if ticket == nil || ticket.ID == 0 {
		return
	}
	storeInfo := "-"
	if ticket.Store != nil && ticket.Store.Slug != "" {
		storeInfo = fmt.Sprintf("%s (@%s)", ticket.Store.StoreTitle, ticket.Store.Slug)
	} else if ticket.StoreID != nil {
		storeInfo = fmt.Sprintf("Store #%d", *ticket.StoreID)
	}
	dedupKey := fmt.Sprintf("ticket_new:%d", ticket.ID)
	msg := fmt.Sprintf(
		"[TIKET BARU]\nNomor: %s\nToko: %s\nKategori: %s | Prioritas: %s\nSubjek: %s\nWaktu: %s",
		ticket.TicketNumber, storeInfo, ticket.Category, ticket.Priority,
		truncateTextForAlert(ticket.Subject, 100), wibTimestampNow(),
	)
	sev := "info"
	if strings.EqualFold(ticket.Priority, "urgent") || strings.EqualFold(ticket.Priority, "high") {
		sev = "warning"
	}
	if DispatchTelegramEvent(TelegramEventInput{
		Category:     TelegramCatSupport,
		EventKey:     "support.ticket_created",
		Severity:     sev,
		DedupKey:     dedupKey,
		DedupWindow:  5 * time.Minute,
		Title:        fmt.Sprintf("Tiket Baru · %s", ticket.TicketNumber),
		ShortSummary: fmt.Sprintf("%s (%s): %s", storeInfo, ticket.Priority, truncateTextForAlert(ticket.Subject, 80)),
		MessageText:  msg,
	}) {
		return
	}
	target := loadTelegramTarget("TICKET")
	if !target.isConfigured() {
		return
	}
	if !claimTelegramDedup(dedupKey, 5*time.Minute) {
		return
	}
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramSupportTicketReply alerts the Ticket room when a merchant/user replies to an existing ticket.
func NotifyTelegramSupportTicketReply(ticket *models.SupportTicket, senderName, storeSlug, replySnippet string) {
	if ticket == nil || ticket.ID == 0 {
		return
	}
	storeInfo := "-"
	if storeSlug != "" {
		storeInfo = "@" + storeSlug
	}
	dedupKey := fmt.Sprintf("ticket_reply:%d:%s", ticket.ID, truncateTextForAlert(replySnippet, 40))
	msg := fmt.Sprintf(
		"[BALASAN TIKET MERCHANTS]\nNomor: %s (%s)\nPengirim: %s\nSubjek: %s\nCuplikan: %s\nWaktu: %s",
		ticket.TicketNumber, storeInfo, truncateTextForAlert(senderName, 40),
		truncateTextForAlert(ticket.Subject, 80), truncateTextForAlert(replySnippet, 120), wibTimestampNow(),
	)
	if DispatchTelegramEvent(TelegramEventInput{
		Category:     TelegramCatSupport,
		EventKey:     "support.ticket_reply",
		Severity:     "info",
		DedupKey:     dedupKey,
		DedupWindow:  1 * time.Minute,
		Title:        fmt.Sprintf("Balasan Tiket · %s", ticket.TicketNumber),
		ShortSummary: fmt.Sprintf("%s (%s): %s", truncateTextForAlert(senderName, 30), storeInfo, truncateTextForAlert(replySnippet, 80)),
		MessageText:  msg,
	}) {
		return
	}
	target := loadTelegramTarget("TICKET")
	if !target.isConfigured() {
		return
	}
	if !claimTelegramDedup(dedupKey, 1*time.Minute) {
		return
	}
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramSupportSLABreach alerts the Ticket room when the SLA lifecycle worker flags breached tickets.
func NotifyTelegramSupportSLABreach(breachCount int64) {
	if breachCount <= 0 {
		return
	}
	dedupKey := fmt.Sprintf("ticket_sla:%d", breachCount)
	msg := fmt.Sprintf(
		"[PERINGATAN SLA TIKET]\nJumlah tiket melewati target respon SLA: %d tiket\nWaktu: %s",
		breachCount, wibTimestampNow(),
	)
	if DispatchTelegramEvent(TelegramEventInput{
		Category:     TelegramCatSupport,
		EventKey:     "support.sla_breach",
		Severity:     "critical",
		DedupKey:     dedupKey,
		DedupWindow:  10 * time.Minute,
		Title:        fmt.Sprintf("SLA Tiket Terlewati · %d tiket", breachCount),
		ShortSummary: fmt.Sprintf("%d tiket melewati batas respon SLA", breachCount),
		MessageText:  msg,
	}) {
		return
	}
	target := loadTelegramTarget("TICKET")
	if !target.isConfigured() {
		return
	}
	if !claimTelegramDedup(dedupKey, 10*time.Minute) {
		return
	}
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramReportCreated alerts the Compliance/Reports room when a user submits a violation report.
func NotifyTelegramReportCreated(report *models.Report, totalForTarget int64) {
	if report == nil || report.ID == 0 {
		return
	}
	targetSummary := fmt.Sprintf("%s (@%s)", report.StoreTitle, report.StoreSlug)
	if report.TargetType == "item" && report.ItemName != "" {
		itemID := uint(0)
		if report.ProductID != nil {
			itemID = *report.ProductID
		}
		targetSummary = fmt.Sprintf("Item #%d %s (%s)", itemID, truncateTextForAlert(report.ItemName, 60), targetSummary)
	}
	dedupKey := fmt.Sprintf("report:%d:%s", report.ID, report.ReportNumber)
	msg := fmt.Sprintf(
		"[LAPORAN PELANGGARAN BARU]\nNomor: %s\nTarget: %s\nAlasan: %s (%s)\nTotal laporan target ini: %d\nWaktu: %s",
		report.ReportNumber, targetSummary,
		truncateTextForAlert(report.ReasonLabel, 80), report.ReasonCategory, totalForTarget, wibTimestampNow(),
	)
	if DispatchTelegramEvent(TelegramEventInput{
		Category:     TelegramCatModeration,
		EventKey:     "report.created",
		Severity:     "warning",
		DedupKey:     dedupKey,
		DedupWindow:  5 * time.Minute,
		Title:        fmt.Sprintf("Laporan Pelanggaran · %s", report.ReportNumber),
		ShortSummary: fmt.Sprintf("%s — %s (total %d)", truncateTextForAlert(targetSummary, 60), truncateTextForAlert(report.ReasonLabel, 50), totalForTarget),
		MessageText:  msg,
	}) {
		return
	}
	target := loadTelegramTarget("REPORT")
	if !target.isConfigured() {
		return
	}
	if !claimTelegramDedup(dedupKey, 5*time.Minute) {
		return
	}
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramModerationDecision alerts the Compliance/Moderation Telegram room whenever a moderation enforcement or automated escalation is applied.
func NotifyTelegramModerationDecision(reportNumber, storeTitle, storeSlug, targetType, itemName, actionTaken, reasonLabel, actorName string) {
	if strings.TrimSpace(actionTaken) == "" && strings.TrimSpace(reportNumber) == "" {
		return
	}
	targetSummary := fmt.Sprintf("%s (@%s)", storeTitle, storeSlug)
	if targetType == "item" && strings.TrimSpace(itemName) != "" {
		targetSummary = fmt.Sprintf("Item %s (%s)", truncateTextForAlert(itemName, 60), targetSummary)
	}
	actionLabel := actionTaken
	severity := "info"
	switch actionTaken {
	case "warning_issued":
		actionLabel = "Peringatan Resmi (Strike)"
		severity = "warning"
	case "item_needs_fix":
		actionLabel = "Perlu Perbaikan Item"
		severity = "warning"
	case "item_locked", "item_hidden":
		actionLabel = "Sembunyikan / Kunci Item"
		severity = "warning"
	case "item_banned":
		actionLabel = "Blokir Permanen Item"
		severity = "critical"
	case "item_restored":
		actionLabel = "Pulihkan Item"
		severity = "info"
	case "catalog_suspended":
		actionLabel = "Suspend Sementara Katalog"
		severity = "warning"
	case "catalog_banned":
		actionLabel = "Blokir Permanen Katalog"
		severity = "critical"
	case "account_banned":
		actionLabel = "Blokir Permanen Akun & Katalog"
		severity = "critical"
	case "catalog_reactivated":
		actionLabel = "Pulihkan Katalog"
		severity = "info"
	case "appeal_approved":
		actionLabel = "Banding Diterima (Pemulihan Katalog)"
		severity = "info"
	case "appeal_rejected":
		actionLabel = "Banding Ditolak"
		severity = "warning"
	case "ad_campaign_approve":
		actionLabel = "Moderasi Iklan: Disetujui"
		severity = "info"
	case "ad_campaign_reject":
		actionLabel = "Moderasi Iklan: Ditolak"
		severity = "warning"
	case "ad_campaign_suspend":
		actionLabel = "Moderasi Iklan: Ditangguhkan"
		severity = "warning"
	case "ad_campaign_resume":
		actionLabel = "Moderasi Iklan: Diaktifkan Kembali"
		severity = "info"
	case "investigating":
		actionLabel = "Masuk Investigasi"
		severity = "info"
	case "dismissed", "rejected":
		actionLabel = "Laporan Ditolak / Tanpa Sanksi"
		severity = "info"
	}
	actor := strings.TrimSpace(actorName)
	if actor == "" {
		actor = "Tim Kepatuhan"
	}
	dedupKey := fmt.Sprintf("mod-decision:%s:%s:%d", reportNumber, actionTaken, time.Now().UTC().Unix()/30)
	msg := fmt.Sprintf(
		"[KEPUTUSAN MODERASI]\nNomor: %s\nTarget: %s\nKeputusan: %s\nKategori: %s\nPelaksana: %s\nWaktu: %s",
		reportNumber, targetSummary, actionLabel,
		truncateTextForAlert(reasonLabel, 80), actor, wibTimestampNow(),
	)
	if DispatchTelegramEvent(TelegramEventInput{
		Category:     TelegramCatModeration,
		EventKey:     "moderation.decision." + truncateTextForAlert(actionTaken, 40),
		Severity:     severity,
		DedupKey:     dedupKey,
		DedupWindow:  30 * time.Second,
		Title:        fmt.Sprintf("Keputusan Moderasi · %s", actionLabel),
		ShortSummary: fmt.Sprintf("%s (%s) — %s oleh %s", reportNumber, truncateTextForAlert(targetSummary, 50), actionLabel, actor),
		MessageText:  msg,
	}) {
		return
	}
	target := loadTelegramTarget("REPORT")
	if !target.isConfigured() {
		return
	}
	if !claimTelegramDedup(dedupKey, 30*time.Second) {
		return
	}
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramAppealDecision alerts the Moderation room when a merchant compliance appeal is approved or rejected.
func NotifyTelegramAppealDecision(ticketNumber, caseNumber, storeTitle, storeSlug, decision, actorName, officialReason string) {
	decLabel := "Ditolak"
	sev := "warning"
	if strings.EqualFold(strings.TrimSpace(decision), "approve") || strings.EqualFold(strings.TrimSpace(decision), "approved") {
		decLabel = "Diterima (Katalog Dipulihkan)"
		sev = "info"
	}
	actor := strings.TrimSpace(actorName)
	if actor == "" {
		actor = "Tim Kepatuhan"
	}
	dedupKey := fmt.Sprintf("appeal-decision:%s:%s:%d", ticketNumber, decision, time.Now().UTC().Unix()/30)
	msg := fmt.Sprintf(
		"[KEPUTUSAN BANDING]\nTiket: %s\nKasus: %s\nKatalog: %s (@%s)\nKeputusan: %s\nPelaksana: %s\nAlasan: %s\nWaktu: %s",
		ticketNumber, caseNumber, storeTitle, storeSlug, decLabel, actor,
		truncateTextForAlert(officialReason, 120), wibTimestampNow(),
	)
	if DispatchTelegramEvent(TelegramEventInput{
		Category:     TelegramCatModeration,
		EventKey:     "appeal.decision." + strings.ToLower(strings.TrimSpace(decision)),
		Severity:     sev,
		DedupKey:     dedupKey,
		DedupWindow:  30 * time.Second,
		Title:        fmt.Sprintf("Keputusan Banding · %s", decLabel),
		ShortSummary: fmt.Sprintf("%s (@%s) — Banding %s oleh %s", storeTitle, storeSlug, decLabel, actor),
		MessageText:  msg,
	}) {
		return
	}
	target := loadTelegramTarget("REPORT")
	if !target.isConfigured() {
		return
	}
	if !claimTelegramDedup(dedupKey, 30*time.Second) {
		return
	}
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramSystemError emits deduplicated runtime/system failure alerts to the private Telegram Error room.
func NotifyTelegramSystemError(source string, detail string) {
	src := strings.TrimSpace(source)
	if src == "" {
		src = "backend"
	}
	msgDetail := strings.TrimSpace(detail)
	if msgDetail == "" {
		return
	}
	dedupKey := telegramErrorKey(src, msgDetail)
	// Serialize simultaneous reports of the same HTTP incident before the outbox lookup.
	if src == "http_5xx" && !claimTelegramDedup("burst:"+dedupKey, 5*time.Second) {
		return
	}
	msg := fmt.Sprintf("[CATAVOR ERROR] %s\nDetail: %s\nWaktu: %s", src, msgDetail, wibTimestampNow())
	cat := TelegramCatSystemError
	if src == "security_lockout" {
		cat = TelegramCatSecurityAudit
	}
	if DispatchTelegramEvent(TelegramEventInput{
		Category:     cat,
		EventKey:     "system." + truncateTextForAlert(src, 60),
		Severity:     "critical",
		DedupKey:     dedupKey,
		DedupWindow:  5 * time.Minute,
		Title:        fmt.Sprintf("Error Sistem · %s", src),
		ShortSummary: fmt.Sprintf("%s: %s", src, truncateTextForAlert(msgDetail, 120)),
		MessageText:  msg,
	}) {
		return
	}
	target := loadTelegramTarget("ERR")
	if !target.isConfigured() {
		return
	}
	if !claimTelegramDedup(dedupKey, 5*time.Minute) {
		return
	}
	enqueueTelegramJob(target, msg)
}

func telegramErrorKey(source, detail string) string {
	// Request IDs belong in the notification and logs, not in the incident key.
	if source == "http_5xx" {
		if i := strings.LastIndex(detail, " [req_id="); i >= 0 {
			if _, rest, ok := strings.Cut(detail[i:], "]"); ok {
				detail = detail[:i] + rest
			}
		}
	}
	return "err:" + source + ":" + detail
}
