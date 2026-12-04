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

	msg := fmt.Sprintf(
		"[TRANSAKSI LANGGANAN SUKSES]\nInvoice: %s\nToko: %s\nPaket: %s (%d bln)\nNominal: %s\nMetode: %s\nJalur: %s\nWaktu: %s",
		order.OrderNumber, storeLabel, order.PlanCode, order.DurationMonths,
		formatRupiahSimple(order.FinalAmount), method, source, wibTimestampNow(),
	)
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramSubscriptionPendingVerification notifies finance/admin in the Transaction room when a manual payment awaits review.
func NotifyTelegramSubscriptionPendingVerification(db *gorm.DB, order *models.SubscriptionOrder) {
	if order == nil || order.ID == 0 || !strings.EqualFold(strings.TrimSpace(order.PaymentStatus), "pending_verification") {
		return
	}
	target := loadTelegramTarget("TX")
	if !target.isConfigured() {
		return
	}
	dedupKey := fmt.Sprintf("sub_verif:%d:%s", order.ID, order.OrderNumber)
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

	msg := fmt.Sprintf(
		"[MENUNGGU VERIFIKASI LANGGANAN]\nInvoice: %s\nToko: %s\nPaket: %s (%d bln)\nNominal: %s\nMetode: %s\nStatus: pending_verification\nWaktu: %s",
		order.OrderNumber, storeLabel, order.PlanCode, order.DurationMonths,
		formatRupiahSimple(order.FinalAmount), method, wibTimestampNow(),
	)
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramSubscriptionRejected emits a rejection alert to the Telegram Transaction room.
func NotifyTelegramSubscriptionRejected(db *gorm.DB, order *models.SubscriptionOrder) {
	if order == nil || order.ID == 0 {
		return
	}
	target := loadTelegramTarget("TX")
	if !target.isConfigured() {
		return
	}
	dedupKey := fmt.Sprintf("sub_reject:%d:%s", order.ID, order.OrderNumber)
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
	msg := fmt.Sprintf(
		"[TAGIHAN LANGGANAN DITOLAK]\nInvoice: %s\nToko: %s\nNominal: %s\nAlasan: %s\nWaktu: %s",
		order.OrderNumber, storeLabel, formatRupiahSimple(order.FinalAmount), truncateTextForAlert(order.RejectionReason, 120), wibTimestampNow(),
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
	msg := fmt.Sprintf(
		"[TRANSAKSI IKLAN SUKSES]\nAd Order: #%d\nStore ID: %d\nKampanye: %s\nDurasi: %d hari\nNominal: %s\nWaktu: %s",
		orderID, storeID, strings.TrimSpace(campaignName), durationDays, formatRupiahSimple(amount), wibTimestampNow(),
	)
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramAdOrderPending notifies admin in the Transaction room when manual ad payment proof awaits verification.
func NotifyTelegramAdOrderPending(orderID uint64, storeID uint, storeTitle string, amount security.Money) {
	if orderID == 0 {
		return
	}
	target := loadTelegramTarget("TX")
	if !target.isConfigured() {
		return
	}
	dedupKey := fmt.Sprintf("ad_verif:%d", orderID)
	if !claimTelegramDedup(dedupKey, 5*time.Minute) {
		return
	}
	msg := fmt.Sprintf(
		"[MENUNGGU VERIFIKASI IKLAN]\nAd Order: #%d\nToko: %s (#%d)\nNominal: %s\nStatus: pending_verification\nWaktu: %s",
		orderID, truncateTextForAlert(storeTitle, 60), storeID, formatRupiahSimple(amount), wibTimestampNow(),
	)
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramAdOrderRejected notifies admin in the Transaction room when an ad payment is rejected.
func NotifyTelegramAdOrderRejected(orderID uint64, storeID uint, campaignName string, amount security.Money, reason string) {
	if orderID == 0 {
		return
	}
	target := loadTelegramTarget("TX")
	if !target.isConfigured() {
		return
	}
	dedupKey := fmt.Sprintf("ad_reject:%d", orderID)
	if !claimTelegramDedup(dedupKey, 5*time.Minute) {
		return
	}
	msg := fmt.Sprintf(
		"[TAGIHAN IKLAN DITOLAK]\nAd Order: #%d\nStore ID: %d\nKampanye: %s\nNominal: %s\nAlasan: %s\nWaktu: %s",
		orderID, storeID, truncateTextForAlert(campaignName, 60), formatRupiahSimple(amount), truncateTextForAlert(reason, 120), wibTimestampNow(),
	)
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramStoreRegistered sends a masked registration alert to the Registration room.
func NotifyTelegramStoreRegistered(user *models.User, store *models.Store, order *models.SubscriptionOrder) {
	if store == nil || store.ID == 0 {
		return
	}
	target := loadTelegramTarget("REG")
	if !target.isConfigured() {
		return
	}
	dedupKey := fmt.Sprintf("reg:%d", store.ID)
	if !claimTelegramDedup(dedupKey, 5*time.Minute) {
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

	msg := fmt.Sprintf(
		"[PENDAFTARAN BARU]\nToko: %s (@%s, #%d)\nUser ID: #%d (%s)\nMetode: %s\nPaket: %s\nWaktu: %s",
		truncateTextForAlert(store.StoreTitle, 60), store.Slug, store.ID,
		userID, maskedEmail, method, planInfo, wibTimestampNow(),
	)
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramSupportTicketCreated alerts the Ticket room when a merchant/user opens a support ticket.
func NotifyTelegramSupportTicketCreated(ticket *models.SupportTicket) {
	if ticket == nil || ticket.ID == 0 {
		return
	}
	target := loadTelegramTarget("TICKET")
	if !target.isConfigured() {
		return
	}
	dedupKey := fmt.Sprintf("ticket_new:%d", ticket.ID)
	if !claimTelegramDedup(dedupKey, 5*time.Minute) {
		return
	}

	storeInfo := "-"
	if ticket.Store != nil && ticket.Store.Slug != "" {
		storeInfo = fmt.Sprintf("%s (@%s)", ticket.Store.StoreTitle, ticket.Store.Slug)
	} else if ticket.StoreID != nil {
		storeInfo = fmt.Sprintf("Store #%d", *ticket.StoreID)
	}
	msg := fmt.Sprintf(
		"[TIKET BARU]\nNomor: %s\nToko: %s\nKategori: %s | Prioritas: %s\nSubjek: %s\nWaktu: %s",
		ticket.TicketNumber, storeInfo, ticket.Category, ticket.Priority,
		truncateTextForAlert(ticket.Subject, 100), wibTimestampNow(),
	)
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramSupportTicketReply alerts the Ticket room when a merchant/user replies to an existing ticket.
func NotifyTelegramSupportTicketReply(ticket *models.SupportTicket, senderName, storeSlug, replySnippet string) {
	if ticket == nil || ticket.ID == 0 {
		return
	}
	target := loadTelegramTarget("TICKET")
	if !target.isConfigured() {
		return
	}
	dedupKey := fmt.Sprintf("ticket_reply:%d:%s", ticket.ID, truncateTextForAlert(replySnippet, 40))
	if !claimTelegramDedup(dedupKey, 1*time.Minute) {
		return
	}
	storeInfo := "-"
	if storeSlug != "" {
		storeInfo = "@" + storeSlug
	}
	msg := fmt.Sprintf(
		"[BALASAN TIKET MERCHANTS]\nNomor: %s (%s)\nPengirim: %s\nSubjek: %s\nCuplikan: %s\nWaktu: %s",
		ticket.TicketNumber, storeInfo, truncateTextForAlert(senderName, 40),
		truncateTextForAlert(ticket.Subject, 80), truncateTextForAlert(replySnippet, 120), wibTimestampNow(),
	)
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramSupportSLABreach alerts the Ticket room when the SLA lifecycle worker flags breached tickets.
func NotifyTelegramSupportSLABreach(breachCount int64) {
	if breachCount <= 0 {
		return
	}
	target := loadTelegramTarget("TICKET")
	if !target.isConfigured() {
		return
	}
	if !claimTelegramDedup(fmt.Sprintf("ticket_sla:%d", breachCount), 10*time.Minute) {
		return
	}
	msg := fmt.Sprintf(
		"[PERINGATAN SLA TIKET]\nJumlah tiket melewati target respon SLA: %d tiket\nWaktu: %s",
		breachCount, wibTimestampNow(),
	)
	enqueueTelegramJob(target, msg)
}

// NotifyTelegramReportCreated alerts the Compliance/Reports room when a user submits a violation report.
func NotifyTelegramReportCreated(report *models.Report, totalForTarget int64) {
	if report == nil || report.ID == 0 {
		return
	}
	target := loadTelegramTarget("REPORT")
	if !target.isConfigured() {
		return
	}
	dedupKey := fmt.Sprintf("report:%d:%s", report.ID, report.ReportNumber)
	if !claimTelegramDedup(dedupKey, 5*time.Minute) {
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

	msg := fmt.Sprintf(
		"[LAPORAN PELANGGARAN BARU]\nNomor: %s\nTarget: %s\nAlasan: %s (%s)\nTotal laporan target ini: %d\nWaktu: %s",
		report.ReportNumber, targetSummary,
		truncateTextForAlert(report.ReasonLabel, 80), report.ReasonCategory, totalForTarget, wibTimestampNow(),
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
	msg := fmt.Sprintf("[CATAVOR ERROR] %s\nDetail: %s\nWaktu: %s", src, msgDetail, wibTimestampNow())
	enqueueTelegramJob(target, msg)
}
