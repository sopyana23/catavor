package services

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/utils"

	"github.com/rs/zerolog/log"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var (
	safeIdentifierRegex = regexp.MustCompile(`[^a-zA-Z0-9_\-\s]+`)
	cleanSpaceRegex     = regexp.MustCompile(`\s+`)
	analyticsWibLoc     = time.FixedZone("WIB", 7*3600)
)

// AnalyticsLocation returns Asia/Jakarta (+07:00) fixed zone for consistent business analytics reporting.
func AnalyticsLocation() *time.Location {
	return analyticsWibLoc
}

// AnalyticsNow returns current timestamp in AnalyticsLocation() (WIB).
func AnalyticsNow() time.Time {
	return time.Now().In(analyticsWibLoc)
}

// StoreTelemetryEvent represents an incoming tracking event before aggregation.
type StoreTelemetryEvent struct {
	StoreID       uint
	StoreSlug     string
	Event         string // store_view | product_view | direct_wa_click | marketplace_click | rekber_click | video_view | filter_intent | search_click | share_action | gallery_swipe
	ProductID     uint
	ProductName   string
	ProductType   string
	Price         float64
	SearchKeyword string
	ClientIP      string
	SessionID     string
	UserAgent     string
	Source        string
	Medium        string
	Campaign      string
	Referrer      string
	City          string
	Country       string
	Timestamp     time.Time
}

// In-Memory Aggregation Keys
type storeDateKey struct {
	StoreID uint
	Date    string
}

type trafficSourceKey struct {
	StoreID uint
	Date    string
	Source  string
}

type audienceKey struct {
	StoreID        uint
	Date           string
	DimensionType  string
	DimensionValue string
}

type productDateKey struct {
	ProductID   uint
	Date        string
	StoreID     uint
	ProductType string
}

// In-Memory Aggregation Accumulators
type storeMetricsAcc struct {
	StoreViews        int
	UniqueVisitors    int
	ProductViews      int
	Bounces           int
	WaClicks          int
	DirectWaClicks    int
	MarketplaceClicks int
	RekberClicks      int
	VideoViews        int
	TotalActions      int
}

type trafficMetricsAcc struct {
	Views          int
	UniqueVisitors int
	TotalActions   int
}

type audienceMetricsAcc struct {
	Views          int
	UniqueVisitors int
	TotalActions   int
}

type productMetricsAcc struct {
	Views             int
	WaClicks          int
	DirectWaClicks    int
	MarketplaceClicks int
	RekberClicks      int
	VideoViews        int
	TotalActions      int
	PopularityDelta   int
}

// RecentVisitorDTO represents an item in the live activity stream.
type RecentVisitorDTO struct {
	ID          uint64    `json:"id"`
	StoreID     uint      `json:"store_id"`
	StoreSlug   string    `json:"store_slug"`
	Event       string    `json:"event"`
	ProductID   uint      `json:"product_id,omitempty"`
	ProductName string    `json:"product_name,omitempty"`
	Source      string    `json:"source"`
	DeviceType  string    `json:"device_type"`
	Browser     string    `json:"browser"`
	OS          string    `json:"os"`
	City        string    `json:"city"`
	CreatedAt   time.Time `json:"created_at"`
	TimeAgo     string    `json:"time_ago"`
}

// StoreTelemetryService coordinates non-blocking ingestion and async batch flushing.
type StoreTelemetryService struct {
	db        *gorm.DB
	eventChan chan StoreTelemetryEvent
	stopChan  chan struct{}
	closeOnce sync.Once

	// Aggregator Buffer & Lock
	bufferMu       sync.Mutex
	storeBuffer    map[storeDateKey]*storeMetricsAcc
	storeCountDiff map[uint]*storeCountDelta
	trafficBuffer  map[trafficSourceKey]*trafficMetricsAcc
	audienceBuffer map[audienceKey]*audienceMetricsAcc
	productBuffer  map[productDateKey]*productMetricsAcc
	recentEvents   []models.RecentVisitorEvent

	// Live Visitor Ring Buffer (In-Memory per store and global)
	ringMu     sync.RWMutex
	storeRings map[uint][]RecentVisitorDTO // last 50 per store
	globalRing []RecentVisitorDTO          // last 100 global

	// Daily Visitor Deduplication & Bounce Engagement Tracking (HMAC-SHA256 with CSPRNG daily rotating salt — SEC-10)
	dedupMu       sync.RWMutex
	visitorSet    map[string]int64 // hash -> timestamp unix seconds
	engagedSet    map[string]int64 // hash -> timestamp unix seconds (visitors who viewed product or took action)
	saltMu        sync.Mutex
	saltDate      string
	dailySaltKey  []byte
	saltFromRedis bool
	lastFlushUnix atomic.Int64

	// Product & Store Metadata Cache for Live Visitor Feed & Price-Bracket Elasticity enrichment
	prodMetaMu     sync.RWMutex
	prodMetaCache  map[uint]productMetaEntry
	storeTypeCache map[uint]string
	storeTzCache   map[uint]string
}

type productMetaEntry struct {
	Name        string
	ProductType string
	Price       float64
	CachedAt    int64
}

type storeCountDelta struct {
	ViewsDelta   int
	ActionsDelta int
}

var (
	globalStoreTelemetry *StoreTelemetryService
	telemetryInitOnce    sync.Once
)

// InitStoreTelemetryService initializes the singleton high-performance telemetry service.
func InitStoreTelemetryService(db *gorm.DB) *StoreTelemetryService {
	telemetryInitOnce.Do(func() {
		svc := &StoreTelemetryService{
			db:             db,
			eventChan:      make(chan StoreTelemetryEvent, 10000),
			stopChan:       make(chan struct{}),
			storeBuffer:    make(map[storeDateKey]*storeMetricsAcc),
			storeCountDiff: make(map[uint]*storeCountDelta),
			trafficBuffer:  make(map[trafficSourceKey]*trafficMetricsAcc),
			audienceBuffer: make(map[audienceKey]*audienceMetricsAcc),
			productBuffer:  make(map[productDateKey]*productMetricsAcc),
			recentEvents:   make([]models.RecentVisitorEvent, 0, 100),
			storeRings:     make(map[uint][]RecentVisitorDTO),
			globalRing:     make([]RecentVisitorDTO, 0, 100),
			visitorSet:     make(map[string]int64),
			engagedSet:     make(map[string]int64),
			prodMetaCache:  make(map[uint]productMetaEntry),
			storeTypeCache: make(map[uint]string),
			storeTzCache:   make(map[uint]string),
		}

		// Preload initial recent visitors from database if available
		svc.warmupRecentVisitors()

		// Start background processors
		go svc.startWorker()
		go svc.startFlusher()
		go svc.startPeriodicCleaner()

		globalStoreTelemetry = svc
		log.Info().Msg("StoreTelemetryService initialized: In-Memory Pre-Aggregation & 5s Async Batch Flusher active")
	})
	return globalStoreTelemetry
}

// GetStoreTelemetryService returns the singleton instance.
func GetStoreTelemetryService() *StoreTelemetryService {
	return globalStoreTelemetry
}

// EnqueueEvent pushes an event to the queue without blocking the HTTP request handler (< 0.1ms).
func (s *StoreTelemetryService) EnqueueEvent(item StoreTelemetryEvent) bool {
	if s == nil || s.eventChan == nil {
		return false
	}
	if item.Timestamp.IsZero() {
		item.Timestamp = time.Now().UTC()
	}
	// Detach strings from Fiber/fasthttp mutable request buffers before handoff to async worker goroutine.
	item.StoreSlug = strings.Clone(item.StoreSlug)
	item.Event = strings.Clone(item.Event)
	item.ProductName = strings.Clone(item.ProductName)
	item.ProductType = strings.Clone(item.ProductType)
	item.SearchKeyword = strings.Clone(item.SearchKeyword)
	item.ClientIP = strings.Clone(item.ClientIP)
	item.SessionID = strings.Clone(item.SessionID)
	item.UserAgent = strings.Clone(item.UserAgent)
	item.Source = strings.Clone(item.Source)
	item.Medium = strings.Clone(item.Medium)
	item.Campaign = strings.Clone(item.Campaign)
	item.Referrer = strings.Clone(item.Referrer)
	item.City = strings.Clone(item.City)
	item.Country = strings.Clone(item.Country)

	select {
	case s.eventChan <- item:
		return true
	default:
		// Queue full during extreme traffic spike: drop safely to protect thread pool
		log.Warn().Uint("store_id", item.StoreID).Str("event", item.Event).Msg("Telemetry queue full; event dropped safely")
		return false
	}
}

// startWorker processes incoming events from the channel and pre-aggregates them in RAM.
func (s *StoreTelemetryService) startWorker() {
	defer func() {
		if r := recover(); r != nil {
			log.Error().Interface("panic", r).Msg("Recovered panic in StoreTelemetryService worker, restarting...")
			NotifyTelegramSystemError("panic:store_telemetry_worker", fmt.Sprintf("%v", r))
			go s.startWorker()
		}
	}()

	for {
		select {
		case <-s.stopChan:
			return
		case event := <-s.eventChan:
			s.processEvent(event)
			observeCycle("store_ingest", 0, 1, nil)
		}
	}
}

// resolveDailySaltKey returns a 32-byte CSPRNG secret rotated automatically each UTC day (UU PDP Pasal 3 — SEC-10).
// Synchronizes across workers and restarts via Redis when available, falling back cleanly to local CSPRNG.
func (s *StoreTelemetryService) resolveDailySaltKey(date string) []byte {
	s.saltMu.Lock()
	defer s.saltMu.Unlock()
	if s.saltDate == date && len(s.dailySaltKey) == 32 && (s.saltFromRedis || !database.IsRedisAvailable()) {
		return s.dailySaltKey
	}

	if database.IsRedisAvailable() {
		ctx, cancel := context.WithTimeout(context.Background(), 600*time.Millisecond)
		redisSalt, ok := database.GetOrInitDailyTelemetrySalt(ctx, date, 48*time.Hour)
		cancel()
		if ok && len(redisSalt) == 32 {
			s.saltDate = date
			s.dailySaltKey = redisSalt
			s.saltFromRedis = true
			return s.dailySaltKey
		}
	}

	if s.saltDate == date && len(s.dailySaltKey) == 32 {
		return s.dailySaltKey
	}

	key := make([]byte, 32)
	if _, err := rand.Read(key); err != nil {
		sum := sha256.Sum256([]byte(fmt.Sprintf("ctv_fallback_%s_%d", date, time.Now().UnixNano())))
		key = sum[:]
	}
	s.saltDate = date
	s.dailySaltKey = key
	s.saltFromRedis = false
	return s.dailySaltKey
}

// computeVisitorHash produces an anonymous, un-reversible daily fingerprint using a CSPRNG daily rotating HMAC key.
func (s *StoreTelemetryService) computeVisitorHash(clientIP, sessionID, ua string, storeID uint, date string) string {
	raw := fmt.Sprintf("%s|%s|%s|%d|%s", clientIP, sessionID, ua, storeID, date)
	h := hmac.New(sha256.New, s.resolveDailySaltKey(date))
	h.Write([]byte(raw))
	return hex.EncodeToString(h.Sum(nil))
}

// checkVisitorAndEngagement checks if visitor is new for (store, date) and tracks bounce engagement. Thread-safe.
func (s *StoreTelemetryService) checkVisitorAndEngagement(hash string, event string) (isUnique bool, bounceDelta int) {
	now := time.Now().UTC().Unix()
	s.dedupMu.Lock()
	defer s.dedupMu.Unlock()

	// Prune old entries if map grows beyond 100,000 hashes
	if len(s.visitorSet) > 100000 {
		cutoff := now - 86400 // older than 24h
		for k, ts := range s.visitorSet {
			if ts < cutoff {
				delete(s.visitorSet, k)
				delete(s.engagedSet, k)
			}
		}
	}

	if _, exists := s.visitorSet[hash]; !exists {
		s.visitorSet[hash] = now
		if event == "store_view" {
			// Visitor starts as a single-page session (bounce) until they view a product or trigger an action
			return true, 1
		}
		// Visitor entered directly into a deep interaction (product view or action click)
		s.engagedSet[hash] = now
		return true, 0
	}

	// Visitor already seen today; if they now perform a deeper interaction for the first time, un-bounce them
	if event != "store_view" {
		if _, engaged := s.engagedSet[hash]; !engaged {
			s.engagedSet[hash] = now
			return false, -1
		}
	}

	return false, 0
}

// resolveProductMeta looks up a product's name, product_type, and price by ID with an in-memory TTL cache.
func (s *StoreTelemetryService) resolveProductMeta(productID uint) productMetaEntry {
	if productID == 0 || s.db == nil {
		return productMetaEntry{}
	}
	now := time.Now().UTC().Unix()
	s.prodMetaMu.RLock()
	if meta, ok := s.prodMetaCache[productID]; ok && (now-meta.CachedAt) < 300 {
		s.prodMetaMu.RUnlock()
		return meta
	}
	s.prodMetaMu.RUnlock()

	var prod models.Product
	if err := s.db.Select("name, product_type, price").Where("id = ?", productID).First(&prod).Error; err != nil {
		return productMetaEntry{}
	}
	entry := productMetaEntry{
		Name:        strings.TrimSpace(prod.Name),
		ProductType: strings.TrimSpace(prod.ProductType),
		Price:       prod.Price.Float64(),
		CachedAt:    now,
	}
	if entry.ProductType == "" {
		entry.ProductType = "physical"
	}
	s.prodMetaMu.Lock()
	if len(s.prodMetaCache) > 5000 {
		s.prodMetaCache = make(map[uint]productMetaEntry)
	}
	s.prodMetaCache[productID] = entry
	s.prodMetaMu.Unlock()
	return entry
}

// resolveStorePrimaryType looks up a store's primary_product_type by ID with an in-memory cache.
func (s *StoreTelemetryService) resolveStorePrimaryType(storeID uint) string {
	if storeID == 0 || s.db == nil {
		return ""
	}
	s.prodMetaMu.RLock()
	if pType, ok := s.storeTypeCache[storeID]; ok {
		s.prodMetaMu.RUnlock()
		return pType
	}
	s.prodMetaMu.RUnlock()

	var st models.Store
	if err := s.db.Select("primary_product_type").Where("id = ?", storeID).First(&st).Error; err != nil {
		return ""
	}
	pType := strings.TrimSpace(st.PrimaryProductType)
	if pType != "" {
		s.prodMetaMu.Lock()
		if len(s.storeTypeCache) > 2000 {
			s.storeTypeCache = make(map[uint]string)
		}
		s.storeTypeCache[storeID] = pType
		s.prodMetaMu.Unlock()
	}
	return pType
}

// resolveStoreLocation looks up and caches the store's configured reporting *time.Location.
func (s *StoreTelemetryService) resolveStoreLocation(storeID uint) *time.Location {
	if storeID == 0 || s == nil || s.db == nil {
		return analyticsWibLoc
	}
	s.prodMetaMu.RLock()
	cachedTz, ok := s.storeTzCache[storeID]
	s.prodMetaMu.RUnlock()
	if ok && cachedTz != "" {
		loc, _ := ResolveLocationByIANA(cachedTz)
		return loc
	}

	var st models.Store
	if err := s.db.Select("id, timezone, registration_timezone").Where("id = ?", storeID).First(&st).Error; err != nil {
		return analyticsWibLoc
	}
	loc, normTz := ResolveStoreLocation(&st)
	s.prodMetaMu.Lock()
	if s.storeTzCache == nil {
		s.storeTzCache = make(map[uint]string)
	}
	if len(s.storeTzCache) > 2000 {
		s.storeTzCache = make(map[uint]string)
	}
	s.storeTzCache[storeID] = normTz
	s.prodMetaMu.Unlock()
	return loc
}

// InvalidateStoreTimezone clears cached timezone for storeID after store settings change.
func (s *StoreTelemetryService) InvalidateStoreTimezone(storeID uint) {
	if s == nil || storeID == 0 {
		return
	}
	s.prodMetaMu.Lock()
	delete(s.storeTzCache, storeID)
	s.prodMetaMu.Unlock()
}

// NormalizeStoreTelemetryEventName canonicalizes legacy/frontend event aliases
// so StoreViews and ProductViews stay consistent regardless of client alias.
func NormalizeStoreTelemetryEventName(raw string) string {
	event := strings.TrimSpace(strings.ToLower(raw))
	switch event {
	case "", "page_view", "store_open", "catalog_view":
		return "store_view"
	case "item_view":
		return "product_view"
	case "wa_click", "product_wa_click":
		return "direct_wa_click"
	case "marketplace_clicks":
		return "marketplace_click"
	case "rekber_clicks":
		return "rekber_click"
	case "video_views":
		return "video_view"
	default:
		return event
	}
}

func (s *StoreTelemetryService) processEvent(ev StoreTelemetryEvent) {
	if ev.StoreID == 0 {
		return
	}
	ev.Event = NormalizeStoreTelemetryEventName(ev.Event)
	storeLoc := s.resolveStoreLocation(ev.StoreID)
	storeTime := ev.Timestamp.In(storeLoc)
	date := storeTime.Format("2006-01-02")
	storeHourStr := storeTime.Format("15") // "00" .. "23" in store reporting timezone

	wibTime := ev.Timestamp.In(analyticsWibLoc)
	wibDate := wibTime.Format("2006-01-02")
	wibHourStr := wibTime.Format("15") // "00" .. "23" (WIB) for platform macro benchmarks

	isMicroEvent := (ev.Event == "filter_intent" || ev.Event == "search_click" || ev.Event == "share_action" || ev.Event == "gallery_swipe")

	// 1. Calculate Unique Visitor Flag & Bounce Engagement Delta (Skip for non-intrusive micro-events)
	var isUnique bool
	var bounceDelta int
	if !isMicroEvent {
		visitorHash := s.computeVisitorHash(ev.ClientIP, ev.SessionID, ev.UserAgent, ev.StoreID, date)
		isUnique, bounceDelta = s.checkVisitorAndEngagement(visitorHash, ev.Event)
	}

	// 1b. Enrich ProductName, ProductType, and Price from product/store metadata cache if omitted by client
	if ev.ProductID > 0 {
		meta := s.resolveProductMeta(ev.ProductID)
		if strings.TrimSpace(ev.ProductName) == "" {
			ev.ProductName = meta.Name
		}
		if strings.TrimSpace(ev.ProductType) == "" || ev.ProductType == "all" {
			ev.ProductType = meta.ProductType
		}
		if ev.Price <= 0 {
			ev.Price = meta.Price
		}
	} else if strings.TrimSpace(ev.ProductType) == "" || ev.ProductType == "all" {
		ev.ProductType = s.resolveStorePrimaryType(ev.StoreID)
	}

	// 2. Resolve Device, OS, Browser
	devInfo := utils.ParseUserAgent(ev.UserAgent)
	deviceType := devInfo.DeviceType
	if deviceType == "" {
		deviceType = "mobile"
	}
	osName := devInfo.OS
	if osName == "" {
		osName = "Sistem Operasi Lainnya"
	}
	browserName := devInfo.Browser
	if browserName == "" {
		browserName = "Browser Web"
	}

	// 3. Resolve & Sanitize City & Country (SEC-08: bounded cardinality & length)
	city := sanitizeGeoLabel(ev.City, "Indonesia")
	country := sanitizeGeoLabel(ev.Country, "Indonesia")

	// 4. Resolve Source
	normSource := "direct"
	sLower := strings.ToLower(ev.Source)
	switch {
	case strings.Contains(sLower, "instagram") || strings.Contains(sLower, "ig"):
		normSource = "instagram"
	case strings.Contains(sLower, "tiktok"):
		normSource = "tiktok"
	case strings.Contains(sLower, "whatsapp") || strings.Contains(sLower, "wa.me"):
		normSource = "whatsapp"
	case strings.Contains(sLower, "facebook") || strings.Contains(sLower, "fb"):
		normSource = "facebook"
	case strings.Contains(sLower, "google"):
		normSource = "google"
	case strings.Contains(sLower, "shopee") || strings.Contains(sLower, "tokopedia") || strings.Contains(sLower, "lazada"):
		normSource = "marketplace"
	case sLower != "" && !strings.Contains(sLower, "direct") && !strings.Contains(sLower, "catavor") && !strings.Contains(sLower, "localhost"):
		normSource = "other"
	}

	cleanCampaign := ""
	if ev.Campaign != "" {
		cleanCampaign = safeIdentifierRegex.ReplaceAllString(ev.Campaign, "_")
		cleanCampaign = cleanSpaceRegex.ReplaceAllString(cleanCampaign, "_")
		if len(cleanCampaign) > 60 {
			cleanCampaign = cleanCampaign[:60]
		}
	}

	isAction := !isMicroEvent && (ev.Event != "store_view" && ev.Event != "product_view")
	isStoreEntryView := !isMicroEvent && (ev.Event == "store_view" || isUnique)
	isAnyView := !isMicroEvent && (ev.Event == "store_view" || ev.Event == "product_view")
	actionWeight := 0
	if isAction {
		actionWeight = 1
	}

	uniqueIncrement := 0
	if isUnique && !isMicroEvent {
		uniqueIncrement = 1
	}

	// Lock in-memory accumulation buffers
	s.bufferMu.Lock()

	// A. Store Daily Metrics (Skip for non-intrusive micro events so merchant conversion metrics stay pure)
	if !isMicroEvent {
		sKey := storeDateKey{StoreID: ev.StoreID, Date: date}
		sAcc, exists := s.storeBuffer[sKey]
		if !exists {
			sAcc = &storeMetricsAcc{}
			s.storeBuffer[sKey] = sAcc
		}
		sAcc.UniqueVisitors += uniqueIncrement
		sAcc.Bounces += bounceDelta

		cDelta, cExists := s.storeCountDiff[ev.StoreID]
		if !cExists {
			cDelta = &storeCountDelta{}
			s.storeCountDiff[ev.StoreID] = cDelta
		}

		switch ev.Event {
		case "store_view":
			sAcc.StoreViews++
			cDelta.ViewsDelta++
		case "product_view":
			sAcc.ProductViews++
			if isUnique {
				// Ensure direct deep-link to a product also registers a store session view
				sAcc.StoreViews++
			}
			cDelta.ViewsDelta++
		case "direct_wa_click":
			if isUnique {
				sAcc.StoreViews++
				cDelta.ViewsDelta++
			}
			sAcc.DirectWaClicks++
			sAcc.WaClicks++
			sAcc.TotalActions++
			cDelta.ActionsDelta++
		case "marketplace_click", "marketplace_clicks":
			if isUnique {
				sAcc.StoreViews++
				cDelta.ViewsDelta++
			}
			sAcc.MarketplaceClicks++
			sAcc.TotalActions++
			cDelta.ActionsDelta++
		case "rekber_click", "rekber_clicks":
			if isUnique {
				sAcc.StoreViews++
				cDelta.ViewsDelta++
			}
			sAcc.RekberClicks++
			sAcc.TotalActions++
			cDelta.ActionsDelta++
		case "video_view", "video_views":
			if isUnique {
				sAcc.StoreViews++
				cDelta.ViewsDelta++
			}
			sAcc.VideoViews++
			sAcc.TotalActions++
			cDelta.ActionsDelta++
		default:
			if isUnique {
				// Guarantee StoreViews >= UniqueVisitors even for unseen event aliases
				sAcc.StoreViews++
				cDelta.ViewsDelta++
			}
		}
	}

	// B. Traffic Source Metrics (Reconciled 1:1 with StoreViews & Actions)
	if !isMicroEvent {
		tKey := trafficSourceKey{StoreID: ev.StoreID, Date: date, Source: normSource}
		tAcc, tExists := s.trafficBuffer[tKey]
		if !tExists {
			tAcc = &trafficMetricsAcc{}
			s.trafficBuffer[tKey] = tAcc
		}
		if isStoreEntryView {
			tAcc.Views++
		} else if isAction {
			tAcc.TotalActions++
		}
		tAcc.UniqueVisitors += uniqueIncrement
	}

	// C. Audience Dimension Metrics (store-level in store timezone and global macro aggregate store_id=0 in WIB)
	recordAudience := func(stID uint, bucketDate, dimType, dimVal string) {
		if strings.TrimSpace(dimVal) == "" {
			return
		}
		// Cap distinct campaign values per (store, date) to 50 to prevent cardinality inflation from arbitrary utm_campaign floods.
		const maxDistinctCampaignsPerStoreDay = 50
		if dimType == "campaign" && dimVal != "other" {
			checkKey := audienceKey{
				StoreID:        stID,
				Date:           bucketDate,
				DimensionType:  dimType,
				DimensionValue: dimVal,
			}
			if _, alreadyPresent := s.audienceBuffer[checkKey]; !alreadyPresent {
				distinctCount := 0
				for k := range s.audienceBuffer {
					if k.StoreID == stID && k.Date == bucketDate && k.DimensionType == "campaign" && k.DimensionValue != "other" {
						distinctCount++
						if distinctCount >= maxDistinctCampaignsPerStoreDay {
							dimVal = "other"
							break
						}
					}
				}
			}
		}

		aKey := audienceKey{
			StoreID:        stID,
			Date:           bucketDate,
			DimensionType:  dimType,
			DimensionValue: dimVal,
		}
		aAcc, aExists := s.audienceBuffer[aKey]
		if !aExists {
			aAcc = &audienceMetricsAcc{}
			s.audienceBuffer[aKey] = aAcc
		}
		if isStoreEntryView {
			aAcc.Views++
		} else if isAction {
			aAcc.TotalActions++
		} else if isMicroEvent {
			aAcc.Views++
		}
		aAcc.UniqueVisitors += uniqueIncrement
	}

	// Dedicated macro-cube recorder so every store/product view & CTA action is counted in elasticity/matrix cubes
	recordMacroCube := func(dimType, dimVal string) {
		if strings.TrimSpace(dimVal) == "" {
			return
		}
		aKey := audienceKey{
			StoreID:        0,
			Date:           wibDate,
			DimensionType:  dimType,
			DimensionValue: dimVal,
		}
		aAcc, aExists := s.audienceBuffer[aKey]
		if !aExists {
			aAcc = &audienceMetricsAcc{}
			s.audienceBuffer[aKey] = aAcc
		}
		if isAnyView {
			aAcc.Views++
		} else if isAction {
			aAcc.TotalActions++
		}
		aAcc.UniqueVisitors += uniqueIncrement
	}

	if !isMicroEvent {
		recordAudience(ev.StoreID, date, "device", deviceType)
		recordAudience(ev.StoreID, date, "os", osName)
		recordAudience(ev.StoreID, date, "browser", browserName)
		recordAudience(ev.StoreID, date, "city", city)
		recordAudience(ev.StoreID, date, "country", country)
		recordAudience(ev.StoreID, date, "hour", storeHourStr)
		if cleanCampaign != "" {
			recordAudience(ev.StoreID, date, "campaign", cleanCampaign)
		}

		recordAudience(0, wibDate, "device", deviceType)
		recordAudience(0, wibDate, "os", osName)
		recordAudience(0, wibDate, "browser", browserName)
		recordAudience(0, wibDate, "city", city)
		recordAudience(0, wibDate, "country", country)
		recordAudience(0, wibDate, "hour", wibHourStr)
		if cleanCampaign != "" {
			recordAudience(0, wibDate, "campaign", cleanCampaign)
		}

		// Platform Macro Cross-Dimensional Cube (store_id = 0)
		if ev.ProductType != "" && ev.ProductType != "all" {
			pType := strings.ToLower(ev.ProductType)
			recordMacroCube("geo_type", fmt.Sprintf("%s|%s", city, pType))
			recordMacroCube("device_type", fmt.Sprintf("%s|%s", osName, pType))
			recordMacroCube("hour_type", fmt.Sprintf("%s|%s", wibHourStr, pType))

			// Price-Bracket Elasticity
			if ev.Price > 0 {
				bracket := "<50rb"
				switch {
				case ev.Price >= 50000000:
					bracket = ">50jt"
				case ev.Price >= 5000000:
					bracket = "5jt-50jt"
				case ev.Price >= 1000000:
					bracket = "1jt-5jt"
				case ev.Price >= 250000:
					bracket = "250rb-1jt"
				case ev.Price >= 50000:
					bracket = "50rb-250rb"
				}
				recordMacroCube("price_bracket", fmt.Sprintf("%s|%s", pType, bracket))
			}
		}
		if ev.SearchKeyword != "" {
			pType := strings.ToLower(ev.ProductType)
			if pType == "" {
				pType = "all"
			}
			recordMacroCube("buyer_intent", fmt.Sprintf("search_click|%s", pType))
		}
	} else {
		// Non-intrusive micro-event recording to macro audience dimensions
		switch ev.Event {
		case "filter_intent":
			recordAudience(0, wibDate, "buyer_intent", fmt.Sprintf("filter|%s", normSource))
		case "search_click":
			pType := ev.ProductType
			if pType == "" {
				pType = "all"
			}
			recordAudience(0, wibDate, "buyer_intent", fmt.Sprintf("search_click|%s", pType))
		case "share_action":
			recordAudience(0, wibDate, "micro_engage", fmt.Sprintf("share|%s", normSource))
		case "gallery_swipe":
			recordAudience(0, wibDate, "micro_engage", "gallery|swipe")
		}
	}

	// D. Product-Level Metrics (Only for standard storefront/product interactions)
	if !isMicroEvent && ev.ProductID > 0 {
		pType := ev.ProductType
		if pType == "" {
			pType = "physical"
		}
		pKey := productDateKey{
			ProductID:   ev.ProductID,
			Date:        date,
			StoreID:     ev.StoreID,
			ProductType: pType,
		}
		pAcc, pExists := s.productBuffer[pKey]
		if !pExists {
			pAcc = &productMetricsAcc{}
			s.productBuffer[pKey] = pAcc
		}

		switch ev.Event {
		case "product_view", "store_view":
			pAcc.Views++
			pAcc.PopularityDelta += 1
		case "direct_wa_click":
			pAcc.DirectWaClicks++
			pAcc.WaClicks++
			pAcc.TotalActions++
			pAcc.PopularityDelta += 3
		case "marketplace_click", "marketplace_clicks":
			pAcc.MarketplaceClicks++
			pAcc.TotalActions++
			pAcc.PopularityDelta += 2
		case "rekber_click", "rekber_clicks":
			pAcc.RekberClicks++
			pAcc.TotalActions++
			pAcc.PopularityDelta += 5
		case "video_view", "video_views":
			pAcc.VideoViews++
			pAcc.TotalActions++
			pAcc.PopularityDelta += 1
		}
	}

	// E. Recent Visitor Item (Prepared for batch DB write; skip micro-events)
	cleanName := ev.ProductName
	if len(cleanName) > 250 {
		cleanName = cleanName[:250]
	}
	if !isMicroEvent {
		recentItem := models.RecentVisitorEvent{
			StoreID:     ev.StoreID,
			StoreSlug:   ev.StoreSlug,
			Event:       ev.Event,
			ProductID:   ev.ProductID,
			ProductName: cleanName,
			Source:      normSource,
			DeviceType:  deviceType,
			Browser:     browserName,
			OS:          osName,
			City:        city,
			CreatedAt:   ev.Timestamp,
		}
		s.recentEvents = append(s.recentEvents, recentItem)
	}

	s.bufferMu.Unlock()

	// F. Update In-Memory Live Visitor Ring Buffer (skip micro-events)
	if !isMicroEvent {
		dto := RecentVisitorDTO{
			StoreID:     ev.StoreID,
			StoreSlug:   ev.StoreSlug,
			Event:       ev.Event,
			ProductID:   ev.ProductID,
			ProductName: cleanName,
			Source:      normSource,
			DeviceType:  deviceType,
			Browser:     browserName,
			OS:          osName,
			City:        city,
			CreatedAt:   ev.Timestamp,
			TimeAgo:     "Baru saja",
		}

		s.ringMu.Lock()
		// Store ring (max 50)
		stList := s.storeRings[ev.StoreID]
		stList = append([]RecentVisitorDTO{dto}, stList...)
		if len(stList) > 50 {
			stList = stList[:50]
		}
		s.storeRings[ev.StoreID] = stList

		// Global ring (max 100)
		s.globalRing = append([]RecentVisitorDTO{dto}, s.globalRing...)
		if len(s.globalRing) > 100 {
			s.globalRing = s.globalRing[:100]
		}
		s.ringMu.Unlock()
	}
	_ = actionWeight
}

// startFlusher wakes up every 5 seconds to persist pre-aggregated metrics in batch.
func (s *StoreTelemetryService) startFlusher() {
	defer func() {
		if r := recover(); r != nil {
			log.Error().Interface("panic", r).Msg("Recovered panic in StoreTelemetryService flusher, restarting...")
			NotifyTelegramSystemError("panic:store_telemetry_flusher", fmt.Sprintf("%v", r))
			go s.startFlusher()
		}
	}()

	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-s.stopChan:
			s.flushBatch()
			return
		case <-ticker.C:
			s.flushBatch()
		}
	}
}

func sanitizeGeoLabel(raw string, fallback string) string {
	cleaned := safeIdentifierRegex.ReplaceAllString(strings.TrimSpace(raw), " ")
	cleaned = strings.TrimSpace(cleanSpaceRegex.ReplaceAllString(cleaned, " "))
	if cleaned == "" {
		return fallback
	}
	if len(cleaned) > 60 {
		cleaned = strings.TrimSpace(cleaned[:60])
	}
	if cleaned == "" {
		return fallback
	}
	return cleaned
}

// FlushNow drains pending events and flushes buffers to DB with a 3-second cooldown
// to prevent synchronous DoS amplification and global Market Intelligence cache thrashing (SEC-08).
func (s *StoreTelemetryService) FlushNow() {
	if s == nil {
		return
	}
	nowUnix := time.Now().Unix()
	last := s.lastFlushUnix.Load()
	if nowUnix-last < 3 {
		return
	}
	if !s.lastFlushUnix.CompareAndSwap(last, nowUnix) {
		return
	}
	for {
		select {
		case ev := <-s.eventChan:
			s.processEvent(ev)
		default:
			s.flushBatch()
			return
		}
	}
}

// flushBatch swaps the in-memory buffer (< 0.1ms) and writes to PostgreSQL in background.
func (s *StoreTelemetryService) flushBatch() {
	if s == nil || s.db == nil {
		return
	}

	// 1. Atomically swap buffers under lock
	s.bufferMu.Lock()
	if len(s.storeBuffer) == 0 && len(s.trafficBuffer) == 0 && len(s.audienceBuffer) == 0 && len(s.productBuffer) == 0 && len(s.recentEvents) == 0 {
		s.bufferMu.Unlock()
		return
	}

	stores := s.storeBuffer
	s.storeBuffer = make(map[storeDateKey]*storeMetricsAcc)

	storeDiffs := s.storeCountDiff
	s.storeCountDiff = make(map[uint]*storeCountDelta)

	traffics := s.trafficBuffer
	s.trafficBuffer = make(map[trafficSourceKey]*trafficMetricsAcc)

	audiences := s.audienceBuffer
	s.audienceBuffer = make(map[audienceKey]*audienceMetricsAcc)

	products := s.productBuffer
	s.productBuffer = make(map[productDateKey]*productMetricsAcc)

	recents := s.recentEvents
	s.recentEvents = make([]models.RecentVisitorEvent, 0, 100)

	s.bufferMu.Unlock()

	// 2. Perform Batch Upserts asynchronously
	var batchErr error
	defer func() {
		if r := recover(); r != nil {
			batchErr = errors.Join(batchErr, fmt.Errorf("flush interrupted: %v", r))
			log.Error().Interface("panic", r).Msg("Recovered panic in StoreTelemetryService flushBatch")
		}
		observeCycle("store_flush", 0, 0, batchErr)
	}()

	now := time.Now().UTC()

	// A. Store Daily Metrics
	for k, m := range stores {
		assignments := map[string]interface{}{
			"updated_at": now,
		}
		if m.StoreViews > 0 {
			assignments["store_views"] = gorm.Expr("store_daily_analytics.store_views + ?", m.StoreViews)
		}
		if m.UniqueVisitors > 0 {
			assignments["unique_visitors"] = gorm.Expr("store_daily_analytics.unique_visitors + ?", m.UniqueVisitors)
		}
		if m.ProductViews > 0 {
			assignments["product_views"] = gorm.Expr("store_daily_analytics.product_views + ?", m.ProductViews)
		}
		if m.Bounces != 0 {
			assignments["bounces"] = gorm.Expr("CASE WHEN store_daily_analytics.bounces + ? < 0 THEN 0 ELSE store_daily_analytics.bounces + ? END", m.Bounces, m.Bounces)
		}
		if m.DirectWaClicks > 0 {
			assignments["direct_wa_clicks"] = gorm.Expr("store_daily_analytics.direct_wa_clicks + ?", m.DirectWaClicks)
			assignments["wa_clicks"] = gorm.Expr("store_daily_analytics.wa_clicks + ?", m.DirectWaClicks)
		}
		if m.MarketplaceClicks > 0 {
			assignments["marketplace_clicks"] = gorm.Expr("store_daily_analytics.marketplace_clicks + ?", m.MarketplaceClicks)
		}
		if m.RekberClicks > 0 {
			assignments["rekber_clicks"] = gorm.Expr("store_daily_analytics.rekber_clicks + ?", m.RekberClicks)
		}
		if m.VideoViews > 0 {
			assignments["video_views"] = gorm.Expr("store_daily_analytics.video_views + ?", m.VideoViews)
		}
		if m.TotalActions > 0 {
			assignments["total_actions"] = gorm.Expr("store_daily_analytics.total_actions + ?", m.TotalActions)
		}

		initBounces := m.Bounces
		if initBounces < 0 {
			initBounces = 0
		}

		initStore := models.StoreDailyAnalytics{
			StoreID:           k.StoreID,
			Date:              k.Date,
			StoreViews:        m.StoreViews,
			UniqueVisitors:    m.UniqueVisitors,
			ProductViews:      m.ProductViews,
			Bounces:           initBounces,
			DirectWaClicks:    m.DirectWaClicks,
			WaClicks:          m.DirectWaClicks,
			MarketplaceClicks: m.MarketplaceClicks,
			RekberClicks:      m.RekberClicks,
			VideoViews:        m.VideoViews,
			TotalActions:      m.TotalActions,
		}

		batchErr = errors.Join(batchErr, s.db.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "store_id"}, {Name: "date"}},
			DoUpdates: clause.Assignments(assignments),
		}).Create(&initStore).Error)
	}

	// B. Stores Count Delta
	for storeID, diff := range storeDiffs {
		updates := map[string]interface{}{}
		if diff.ViewsDelta > 0 {
			updates["view_count"] = gorm.Expr("view_count + ?", diff.ViewsDelta)
		}
		if diff.ActionsDelta > 0 {
			updates["total_actions_count"] = gorm.Expr("total_actions_count + ?", diff.ActionsDelta)
		}
		if len(updates) > 0 {
			batchErr = errors.Join(batchErr, s.db.Model(&models.Store{}).Where("id = ?", storeID).UpdateColumns(updates).Error)
		}
	}

	// C. Traffic Sources
	for k, m := range traffics {
		tAssign := map[string]interface{}{
			"updated_at": now,
		}
		if m.Views > 0 {
			tAssign["views"] = gorm.Expr("store_daily_traffic_sources.views + ?", m.Views)
		}
		if m.UniqueVisitors > 0 {
			tAssign["unique_visitors"] = gorm.Expr("store_daily_traffic_sources.unique_visitors + ?", m.UniqueVisitors)
		}
		if m.TotalActions > 0 {
			tAssign["total_actions"] = gorm.Expr("store_daily_traffic_sources.total_actions + ?", m.TotalActions)
		}

		initTraffic := models.StoreDailyTrafficSource{
			StoreID:        k.StoreID,
			Date:           k.Date,
			Source:         k.Source,
			Views:          m.Views,
			UniqueVisitors: m.UniqueVisitors,
			TotalActions:   m.TotalActions,
		}

		batchErr = errors.Join(batchErr, s.db.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "store_id"}, {Name: "date"}, {Name: "source"}},
			DoUpdates: clause.Assignments(tAssign),
		}).Create(&initTraffic).Error)
	}

	// D. Audience Dimension Metrics
	for k, m := range audiences {
		aAssign := map[string]interface{}{
			"updated_at": now,
		}
		if m.Views > 0 {
			aAssign["views"] = gorm.Expr("store_daily_audience_metrics.views + ?", m.Views)
		}
		if m.UniqueVisitors > 0 {
			aAssign["unique_visitors"] = gorm.Expr("store_daily_audience_metrics.unique_visitors + ?", m.UniqueVisitors)
		}
		if m.TotalActions > 0 {
			aAssign["total_actions"] = gorm.Expr("store_daily_audience_metrics.total_actions + ?", m.TotalActions)
		}

		initAudience := models.StoreDailyAudienceMetric{
			StoreID:        k.StoreID,
			Date:           k.Date,
			DimensionType:  k.DimensionType,
			DimensionValue: k.DimensionValue,
			Views:          m.Views,
			UniqueVisitors: m.UniqueVisitors,
			TotalActions:   m.TotalActions,
		}

		batchErr = errors.Join(batchErr, s.db.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "store_id"}, {Name: "date"}, {Name: "dimension_type"}, {Name: "dimension_value"}},
			DoUpdates: clause.Assignments(aAssign),
		}).Create(&initAudience).Error)
	}

	// E. Product Daily Metrics
	for k, m := range products {
		pAssign := map[string]interface{}{
			"updated_at": now,
		}
		if m.Views > 0 {
			pAssign["views"] = gorm.Expr("product_daily_analytics.views + ?", m.Views)
		}
		if m.DirectWaClicks > 0 {
			pAssign["direct_wa_clicks"] = gorm.Expr("product_daily_analytics.direct_wa_clicks + ?", m.DirectWaClicks)
			pAssign["wa_clicks"] = gorm.Expr("product_daily_analytics.wa_clicks + ?", m.DirectWaClicks)
		}
		if m.MarketplaceClicks > 0 {
			pAssign["marketplace_clicks"] = gorm.Expr("product_daily_analytics.marketplace_clicks + ?", m.MarketplaceClicks)
		}
		if m.RekberClicks > 0 {
			pAssign["rekber_clicks"] = gorm.Expr("product_daily_analytics.rekber_clicks + ?", m.RekberClicks)
		}
		if m.VideoViews > 0 {
			pAssign["video_views"] = gorm.Expr("product_daily_analytics.video_views + ?", m.VideoViews)
		}
		if m.TotalActions > 0 {
			pAssign["total_actions"] = gorm.Expr("product_daily_analytics.total_actions + ?", m.TotalActions)
		}

		initProd := models.ProductDailyAnalytics{
			StoreID:           k.StoreID,
			ProductID:         k.ProductID,
			ProductType:       k.ProductType,
			Date:              k.Date,
			Views:             m.Views,
			DirectWaClicks:    m.DirectWaClicks,
			WaClicks:          m.DirectWaClicks,
			MarketplaceClicks: m.MarketplaceClicks,
			RekberClicks:      m.RekberClicks,
			VideoViews:        m.VideoViews,
			TotalActions:      m.TotalActions,
		}

		batchErr = errors.Join(batchErr, s.db.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "product_id"}, {Name: "date"}},
			DoUpdates: clause.Assignments(pAssign),
		}).Create(&initProd).Error)

		// Update product entity counts
		prodUpdates := map[string]interface{}{}
		if m.Views > 0 {
			prodUpdates["view_count"] = gorm.Expr("view_count + ?", m.Views)
		}
		if m.DirectWaClicks > 0 {
			prodUpdates["wa_clicks_count"] = gorm.Expr("wa_clicks_count + ?", m.DirectWaClicks)
		}
		if m.MarketplaceClicks > 0 {
			prodUpdates["marketplace_clicks_count"] = gorm.Expr("marketplace_clicks_count + ?", m.MarketplaceClicks)
		}
		if m.RekberClicks > 0 {
			prodUpdates["rekber_clicks_count"] = gorm.Expr("rekber_clicks_count + ?", m.RekberClicks)
		}
		if m.VideoViews > 0 {
			prodUpdates["video_views_count"] = gorm.Expr("video_views_count + ?", m.VideoViews)
		}
		if m.PopularityDelta > 0 {
			prodUpdates["popularity_score"] = gorm.Expr("popularity_score + ?", m.PopularityDelta)
		}
		if len(prodUpdates) > 0 {
			batchErr = errors.Join(batchErr, s.db.Model(&models.Product{}).Where("id = ?", k.ProductID).UpdateColumns(prodUpdates).Error)
		}
	}

	// F. Recent Visitors Batch Insert (Max 100 per flush)
	if len(recents) > 0 {
		batchSize := 50
		for i := 0; i < len(recents); i += batchSize {
			end := i + batchSize
			if end > len(recents) {
				end = len(recents)
			}
			batchErr = errors.Join(batchErr, s.db.CreateInBatches(recents[i:end], batchSize).Error)
		}
	}
}

// GetRecentVisitors returns recent events for a given store from memory in < 0.1ms.
func (s *StoreTelemetryService) GetRecentVisitors(storeID uint, limit int) []RecentVisitorDTO {
	if s == nil {
		return []RecentVisitorDTO{}
	}
	if limit <= 0 || limit > 50 {
		limit = 30
	}

	s.ringMu.RLock()
	list, exists := s.storeRings[storeID]
	if !exists || len(list) == 0 {
		s.ringMu.RUnlock()
		return []RecentVisitorDTO{}
	}

	now := time.Now().UTC()
	result := make([]RecentVisitorDTO, 0, limit)
	for i := 0; i < len(list) && i < limit; i++ {
		item := list[i]
		item.TimeAgo = formatRelativeTime(now, item.CreatedAt)
		result = append(result, item)
	}
	s.ringMu.RUnlock()
	return result
}

// GetGlobalRecentVisitors returns recent platform-wide events from memory in < 0.1ms.
func (s *StoreTelemetryService) GetGlobalRecentVisitors(limit int) []RecentVisitorDTO {
	if s == nil {
		return []RecentVisitorDTO{}
	}
	if limit <= 0 || limit > 100 {
		limit = 50
	}

	s.ringMu.RLock()
	now := time.Now().UTC()
	result := make([]RecentVisitorDTO, 0, limit)
	for i := 0; i < len(s.globalRing) && i < limit; i++ {
		item := s.globalRing[i]
		item.TimeAgo = formatRelativeTime(now, item.CreatedAt)
		result = append(result, item)
	}
	s.ringMu.RUnlock()
	return result
}

func formatRelativeTime(now, past time.Time) string {
	diff := now.Sub(past)
	if diff < 10*time.Second {
		return "Baru saja"
	}
	if diff < time.Minute {
		return fmt.Sprintf("%d dtk lalu", int(diff.Seconds()))
	}
	if diff < time.Hour {
		return fmt.Sprintf("%d mnt lalu", int(diff.Minutes()))
	}
	if diff < 24*time.Hour {
		return fmt.Sprintf("%d jam lalu", int(diff.Hours()))
	}
	return past.Format("02 Jan 15:04")
}

// warmupRecentVisitors pre-populates in-memory ring buffers from database on boot.
func (s *StoreTelemetryService) warmupRecentVisitors() {
	if s == nil || s.db == nil {
		return
	}
	var recentDB []models.RecentVisitorEvent
	if err := s.db.Order("created_at DESC").Limit(100).Find(&recentDB).Error; err == nil {
		now := time.Now().UTC()
		s.ringMu.Lock()
		for _, r := range recentDB {
			dto := RecentVisitorDTO{
				ID:          r.ID,
				StoreID:     r.StoreID,
				StoreSlug:   r.StoreSlug,
				Event:       r.Event,
				ProductID:   r.ProductID,
				ProductName: r.ProductName,
				Source:      r.Source,
				DeviceType:  r.DeviceType,
				Browser:     r.Browser,
				OS:          r.OS,
				City:        r.City,
				CreatedAt:   r.CreatedAt,
				TimeAgo:     formatRelativeTime(now, r.CreatedAt),
			}
			s.globalRing = append(s.globalRing, dto)
			s.storeRings[r.StoreID] = append(s.storeRings[r.StoreID], dto)
		}
		s.ringMu.Unlock()
	}
}

// EnqueueSupplySignal buffers merchant supply-side intelligence (price changes, restocks, sold-out velocity)
// with zero PII into the global platform dimension stream (store_id = 0).
func (s *StoreTelemetryService) EnqueueSupplySignal(productType, signalType, signalValue string) {
	if s == nil || strings.TrimSpace(signalValue) == "" {
		return
	}
	cleanType := strings.TrimSpace(productType)
	if cleanType == "" {
		cleanType = "all"
	}
	dimType := strings.TrimSpace(signalType)
	if dimType == "" {
		dimType = "supply_signal"
	}
	dimVal := strings.TrimSpace(signalValue)
	if len(dimVal) > 95 {
		dimVal = dimVal[:95]
	}

	date := AnalyticsNow().Format("2006-01-02")
	aKey := audienceKey{
		StoreID:        0,
		Date:           date,
		DimensionType:  dimType,
		DimensionValue: dimVal,
	}

	s.bufferMu.Lock()
	aAcc, exists := s.audienceBuffer[aKey]
	if !exists {
		aAcc = &audienceMetricsAcc{}
		s.audienceBuffer[aKey] = aAcc
	}
	aAcc.Views++
	aAcc.TotalActions++
	s.bufferMu.Unlock()
}

// startPeriodicCleaner prunes recent_visitor_events older than 7 days once per hour,
// preserving anonymous co-visitation aggregates before hard deletion.
func (s *StoreTelemetryService) startPeriodicCleaner() {
	defer RecoverAndAlert("worker:store_telemetry_cleaner", nil)
	ticker := time.NewTicker(1 * time.Hour)
	defer ticker.Stop()

	for {
		select {
		case <-s.stopChan:
			return
		case <-ticker.C:
			_ = GuardCycle("visitor_retention", func() error {
				err := s.PruneRecentVisitors(time.Now().UTC())
				if err != nil {
					log.Error().Err(err).Msg("Recent visitor retention failed")
				}
				return err
			})
		}
	}
}

// PruneRecentVisitors aggregates exactly the rows removed by this invocation.
// A failed aggregate rolls back the deletion in the same PostgreSQL statement.
func (s *StoreTelemetryService) PruneRecentVisitors(now time.Time) (cycleErr error) {
	defer func() { observeCycle("visitor_retention", time.Hour, 0, cycleErr) }()
	if s == nil || s.db == nil {
		return nil
	}
	return s.db.Exec(`
					WITH expired AS (
						DELETE FROM recent_visitor_events WHERE created_at < ?
						RETURNING created_at, device_type, city, store_id, event
					)
					INSERT INTO store_daily_audience_metrics (store_id, date, dimension_type, dimension_value, views, unique_visitors, total_actions, created_at, updated_at)
					SELECT 
						0 as store_id,
						TO_CHAR(created_at, 'YYYY-MM-DD') as date,
						'co_visit' as dimension_type,
						SUBSTRING(CONCAT(device_type, '|', city) FROM 1 FOR 95) as dimension_value,
						COUNT(*) as views,
						COUNT(DISTINCT store_id) as unique_visitors,
						SUM(CASE WHEN event NOT IN ('store_view', 'product_view') THEN 1 ELSE 0 END) as total_actions,
						NOW(),
						NOW()
					FROM expired
					GROUP BY TO_CHAR(created_at, 'YYYY-MM-DD'), device_type, city
					ON CONFLICT (store_id, date, dimension_type, dimension_value) DO UPDATE SET
						views = store_daily_audience_metrics.views + EXCLUDED.views,
						unique_visitors = store_daily_audience_metrics.unique_visitors + EXCLUDED.unique_visitors,
						total_actions = store_daily_audience_metrics.total_actions + EXCLUDED.total_actions,
						updated_at = NOW()
				`, now.UTC().AddDate(0, 0, -7)).Error
}

// Stop gracefully flushes remaining in-memory buffers when server shuts down.
func (s *StoreTelemetryService) Stop() {
	if s == nil {
		return
	}
	s.closeOnce.Do(func() {
		close(s.stopChan)
		s.flushBatch()
		log.Info().Msg("StoreTelemetryService stopped: all buffers safely flushed to DB")
	})
}
