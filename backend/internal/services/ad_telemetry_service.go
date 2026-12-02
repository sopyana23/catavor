package services

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"math"
	"strconv"
	"strings"
	"sync"
	"time"

	"catavor-backend/internal/database"

	"github.com/rs/zerolog/log"
	"gorm.io/gorm"
)

// =========================================================================================
// AD TELEMETRY & CLICK FRAUD PREVENTION SERVICE
// =========================================================================================
// Service ini menangani:
// 1. In-Memory Atomic Buffer untuk impresi & klik iklan (Mencegah Row-Lock Contention pada PostgreSQL).
// 2. Background Flusher yang melakukan BATCH UPSERT ke ad_daily_metrics setiap 60 detik.
// 3. HMAC-SHA256 Signed Redirect URL dengan masa berlaku ketat (60 detik) untuk mencegah replay attacks.
// 4. Token Bucket Rate Limiter berbasis IP & Sesi Pengunjung untuk mencegah Click Fraud & Budget Draining.
// =========================================================================================

// telemetryKey merepresentasikan identitas unik agregasi per kampanye per hari.
type telemetryKey struct {
	CampaignID uint64
	AdSlotID   uint64
	StoreID    uint
	Date       string // Format YYYY-MM-DD
}

// telemetryCounters menampung akumulasi hit dalam memori sebelum di-flush ke database.
type telemetryCounters struct {
	Impressions int64
	Clicks      int64
	WaClicks    int64
}

// AdTelemetryService adalah singleton pengelola telemetri iklan berkecepatan tinggi.
type AdTelemetryService struct {
	mu                sync.RWMutex
	buffer            map[telemetryKey]*telemetryCounters
	clickTracker      map[string]int64 // Key: "ip:campaign_id" -> Timestamp klik terakhir (Unix)
	trackerMu         sync.RWMutex
	impressionTracker map[string]int64 // Key: "viewer:slot_id:campaign_id" -> Timestamp impresi terakhir (Unix)
	impMu             sync.RWMutex
}

var (
	globalAdTelemetry *AdTelemetryService
	adTelemetryOnce   sync.Once
)

// GetAdTelemetryService mengembalikan instance singleton dari AdTelemetryService.
func GetAdTelemetryService() *AdTelemetryService {
	adTelemetryOnce.Do(func() {
		globalAdTelemetry = &AdTelemetryService{
			buffer:            make(map[telemetryKey]*telemetryCounters),
			clickTracker:      make(map[string]int64),
			impressionTracker: make(map[string]int64),
		}
	})
	return globalAdTelemetry
}

// RecordImpression mencatat 1 impresi ke dalam in-memory buffer secara non-blocking (< 0.1ms).
// Fungsi ini dipanggil setiap kali sebuah kartu iklan disajikan pada landing page.
func (s *AdTelemetryService) RecordImpression(campaignID, adSlotID uint64, storeID uint) {
	if campaignID == 0 || adSlotID == 0 || storeID == 0 {
		return
	}
	today := time.Now().UTC().Format("2006-01-02")
	k := telemetryKey{
		CampaignID: campaignID,
		AdSlotID:   adSlotID,
		StoreID:    storeID,
		Date:       today,
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	entry, exists := s.buffer[k]
	if !exists {
		entry = &telemetryCounters{}
		s.buffer[k] = entry
	}
	entry.Impressions++
}

// RecordImpressionWithDedup mencatat impresi dari endpoint publik dengan jendela deduplikasi 60 detik
// per (viewerKey, adSlotID, campaignID) untuk mencegah serangan amplifikasi impresi.
func (s *AdTelemetryService) RecordImpressionWithDedup(campaignID, adSlotID uint64, storeID uint, viewerKey string) bool {
	if campaignID == 0 || adSlotID == 0 || storeID == 0 {
		return false
	}
	cleanViewer := strings.TrimSpace(viewerKey)
	if cleanViewer != "" {
		impKey := fmt.Sprintf("%s:%d:%d", cleanViewer, adSlotID, campaignID)
		redisKey := "catavor:ad:imp_dedup:" + database.HashCachePart(impKey)
		ctx, cancel := context.WithTimeout(context.Background(), 400*time.Millisecond)
		acquired, usedRedis := database.AcquireCooldownKey(ctx, redisKey, 60*time.Second)
		cancel()
		if usedRedis {
			if !acquired {
				return false
			}
		} else {
			now := time.Now().UTC().Unix()
			s.impMu.Lock()
			lastSeen, seen := s.impressionTracker[impKey]
			if seen && now-lastSeen <= 60 {
				s.impMu.Unlock()
				return false
			}
			s.impressionTracker[impKey] = now
			if len(s.impressionTracker) > 100000 {
				for k, ts := range s.impressionTracker {
					if now-ts > 120 {
						delete(s.impressionTracker, k)
					}
				}
			}
			s.impMu.Unlock()
		}
	}
	s.RecordImpression(campaignID, adSlotID, storeID)
	return true
}

// GetBufferedImpressionsToday mengembalikan jumlah impresi hari ini (UTC) yang masih berada di buffer memori.
func (s *AdTelemetryService) GetBufferedImpressionsToday(campaignID uint64) uint64 {
	if campaignID == 0 {
		return 0
	}
	today := time.Now().UTC().Format("2006-01-02")
	s.mu.RLock()
	defer s.mu.RUnlock()
	var total uint64
	for k, c := range s.buffer {
		if k.CampaignID == campaignID && k.Date == today && c != nil && c.Impressions > 0 {
			total += uint64(c.Impressions)
		}
	}
	return total
}

// RecordClick mencatat klik iklan dengan perlindungan Anti-Click-Fraud (Token Bucket per IP/Sesi).
// Mengembalikan isChargeable = true jika klik sah, atau false jika klik berulang dalam 30 menit (tidak menambah counter).
func (s *AdTelemetryService) RecordClick(campaignID, adSlotID uint64, storeID uint, clientIP, sessionID string, isWAClick bool) bool {
	if campaignID == 0 || adSlotID == 0 || storeID == 0 {
		return false
	}
	now := time.Now().UTC().Unix()
	trackerKey := fmt.Sprintf("%s:%d", strings.TrimSpace(clientIP), campaignID)
	if sessionID != "" {
		trackerKey = fmt.Sprintf("%s:%s:%d", strings.TrimSpace(clientIP), strings.TrimSpace(sessionID), campaignID)
	}

	// 1. Periksa batas waktu klik (Anti-Click-Fraud: Maksimal 1 klik sah per 30 menit per IP/Sesi)
	redisKey := "catavor:ad:click_dedup:" + database.HashCachePart(trackerKey)
	ctx, cancel := context.WithTimeout(context.Background(), 500*time.Millisecond)
	acquired, usedRedis := database.AcquireCooldownKey(ctx, redisKey, 1800*time.Second)
	cancel()
	if usedRedis {
		if !acquired {
			return false
		}
	} else {
		s.trackerMu.Lock()
		lastClick, seen := s.clickTracker[trackerKey]
		if seen && now-lastClick <= 1800 {
			s.trackerMu.Unlock()
			return false
		}
		s.clickTracker[trackerKey] = now
		if len(s.clickTracker) > 100000 {
			for k, ts := range s.clickTracker {
				if now-ts > 1800 {
					delete(s.clickTracker, k)
				}
			}
		}
		s.trackerMu.Unlock()
	}

	// 2. Akumulasi ke buffer telemetri hanya untuk klik sah
	today := time.Now().UTC().Format("2006-01-02")
	k := telemetryKey{
		CampaignID: campaignID,
		AdSlotID:   adSlotID,
		StoreID:    storeID,
		Date:       today,
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	entry, exists := s.buffer[k]
	if !exists {
		entry = &telemetryCounters{}
		s.buffer[k] = entry
	}
	entry.Clicks++
	if isWAClick {
		entry.WaClicks++
	}

	return true
}

// FlushToDatabase memindahkan data akumulasi dari memori ke PostgreSQL menggunakan BATCH UPSERT.
// Dipanggil secara otomatis oleh background worker setiap 60 detik.
func (s *AdTelemetryService) FlushToDatabase(db *gorm.DB) (cycleErr error) {
	defer func() { observeCycle("ad_flush", time.Minute, 0, cycleErr) }()
	if db == nil {
		return fmt.Errorf("database handle nil")
	}

	s.mu.Lock()
	if len(s.buffer) == 0 {
		s.mu.Unlock()
		return nil
	}
	// Salin buffer dan reset buffer aktif agar request baru tidak terhambat
	snapshot := s.buffer
	s.buffer = make(map[telemetryKey]*telemetryCounters)
	s.mu.Unlock()

	// Eksekusi Batch Upsert ke ad_daily_metrics
	var flushErr error
	for k, c := range snapshot {
		if c.Impressions == 0 && c.Clicks == 0 && c.WaClicks == 0 {
			continue
		}

		initCTR := 0.0
		if c.Impressions > 0 {
			initCTR = math.Round((float64(c.Clicks)/float64(c.Impressions))*10000) / 100
		}

		// Kueri Idempoten PostgreSQL ON CONFLICT DO UPDATE
		query := `
			INSERT INTO ad_daily_metrics (campaign_id, ad_slot_id, store_id, date, impressions_count, clicks_count, wa_clicks_count, ctr_percentage, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
			ON CONFLICT (campaign_id, date) 
			DO UPDATE SET 
				impressions_count = ad_daily_metrics.impressions_count + EXCLUDED.impressions_count,
				clicks_count = ad_daily_metrics.clicks_count + EXCLUDED.clicks_count,
				wa_clicks_count = ad_daily_metrics.wa_clicks_count + EXCLUDED.wa_clicks_count,
				ctr_percentage = CASE 
					WHEN (ad_daily_metrics.impressions_count + EXCLUDED.impressions_count) > 0 
					THEN ROUND(((ad_daily_metrics.clicks_count + EXCLUDED.clicks_count)::decimal / (ad_daily_metrics.impressions_count + EXCLUDED.impressions_count)::decimal) * 100.0, 2)
					ELSE 0 
				END,
				updated_at = CURRENT_TIMESTAMP;
		`
		if err := db.Exec(query, k.CampaignID, k.AdSlotID, k.StoreID, k.Date, c.Impressions, c.Clicks, c.WaClicks, initCTR).Error; err != nil {
			s.mu.Lock()
			if pending := s.buffer[k]; pending != nil {
				pending.Impressions += c.Impressions
				pending.Clicks += c.Clicks
				pending.WaClicks += c.WaClicks
			} else {
				s.buffer[k] = c
			}
			s.mu.Unlock()
			flushErr = errors.Join(flushErr, err)
			log.Warn().Err(err).
				Uint64("campaign_id", k.CampaignID).
				Str("date", k.Date).
				Msg("Gagal melakukan batch upsert telemetri iklan")
		}
	}

	return flushErr
}

// GenerateSignedClickURL membuat URL redirect iklan terenkripsi HMAC-SHA256 dengan masa kedaluwarsa 900 detik (15 menit).
// URL ini mencegah manipulasi ID kampanye dan replay attack oleh bot sekaligus memberi ruang cache 60 detik di edge.
func GenerateSignedClickURL(campaignCode, targetURL, secret string) string {
	ts := time.Now().UTC().Unix()
	payload := fmt.Sprintf("%s|%s|%d", campaignCode, targetURL, ts)
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(payload))
	signature := hex.EncodeToString(mac.Sum(nil))

	return fmt.Sprintf("/api/public/ads/click?c=%s&ts=%d&sig=%s", campaignCode, ts, signature)
}

// VerifyClickSignature memvalidasi integritas dan masa berlaku URL redirect iklan.
// Mengembalikan true jika tanda tangan valid dan usia request <= 900 detik.
func VerifyClickSignature(campaignCode, targetURL, tsStr, signature, secret string) bool {
	ts, err := strconv.ParseInt(tsStr, 10, 64)
	if err != nil {
		return false
	}
	now := time.Now().UTC().Unix()
	// Tolak jika token kedaluwarsa (> 900 detik / 15 menit) atau berasal dari masa depan (> 10 detik toleransi drift)
	if now-ts > 900 || ts-now > 10 {
		return false
	}

	payload := fmt.Sprintf("%s|%s|%d", campaignCode, targetURL, ts)
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(payload))
	expectedSignature := hex.EncodeToString(mac.Sum(nil))

	return hmac.Equal([]byte(signature), []byte(expectedSignature))
}
