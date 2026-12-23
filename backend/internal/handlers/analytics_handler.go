package handlers

import (
	"bufio"
	"crypto/sha256"
	"fmt"
	"math"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"github.com/rs/zerolog/log"
	"gorm.io/gorm"
)

// In-memory sliding window deduplication cache
type dedupCache struct {
	mu          sync.RWMutex
	entries     map[string]int64 // key -> timestamp unix seconds
	burstWindow map[string]burstCounter
}

type burstCounter struct {
	windowStart int64
	count       int
}

var telemetryDedup = &dedupCache{
	entries:     make(map[string]int64),
	burstWindow: make(map[string]burstCounter),
}

// sanitizePublicSessionID constrains client-supplied session_id to <= 64 safe ASCII
// characters ([a-zA-Z0-9_-]) so attackers cannot inject arbitrary/huge dedup keys.
func sanitizePublicSessionID(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" || len(trimmed) > 64 {
		return ""
	}
	for i := 0; i < len(trimmed); i++ {
		ch := trimmed[i]
		if !((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || (ch >= '0' && ch <= '9') || ch == '-' || ch == '_') {
			return ""
		}
	}
	return trimmed
}

// exceedSessionBurst caps how many distinct session_id rotations from the same
// (IP, UA, store, event, product) bucket can bypass dedup within one TTL window.
func (c *dedupCache) exceedSessionBurst(baseKey string, ttlSeconds int64, maxDistinct int) bool {
	now := time.Now().Unix()
	c.mu.Lock()
	defer c.mu.Unlock()

	if len(c.burstWindow) > 10000 {
		for k, v := range c.burstWindow {
			if now-v.windowStart > 7200 {
				delete(c.burstWindow, k)
			}
		}
		if len(c.burstWindow) > 50000 {
			c.burstWindow = make(map[string]burstCounter)
		}
	}

	cur, ok := c.burstWindow[baseKey]
	if !ok || (now-cur.windowStart) >= ttlSeconds {
		c.burstWindow[baseKey] = burstCounter{windowStart: now, count: 1}
		return false
	}
	if cur.count >= maxDistinct {
		return true
	}
	cur.count++
	c.burstWindow[baseKey] = cur
	return false
}

func (c *dedupCache) isDuplicate(key string, ttlSeconds int64) bool {
	now := time.Now().Unix()
	c.mu.Lock()
	defer c.mu.Unlock()

	// Periodic cleanup of expired keys if cache grows large
	if len(c.entries) > 10000 {
		for k, exp := range c.entries {
			if now-exp > 7200 { // 2 hours old
				delete(c.entries, k)
			}
		}
		// Hard cap protection: if still over 50,000 entries (massive scan/traffic spike), safely prune
		if len(c.entries) > 50000 {
			c.entries = make(map[string]int64)
		}
	}

	lastSeen, exists := c.entries[key]
	if exists && (now-lastSeen) < ttlSeconds {
		return true
	}

	c.entries[key] = now
	return false
}

// In-memory session search attribution cache (3 minutes TTL) for server-side search-to-click tracking
type sessionSearchEntry struct {
	keyword     string
	productType string
	timestamp   int64
}

type sessionSearchCache struct {
	mu      sync.RWMutex
	entries map[string]sessionSearchEntry
}

var globalSessionSearchCache = &sessionSearchCache{
	entries: make(map[string]sessionSearchEntry),
}

const maxSessionSearchCacheEntries = 10000

func (c *sessionSearchCache) put(ip, sessionID, kw, pType string) {
	key := fmt.Sprintf("%s:%s", ip, sessionID)
	now := time.Now().Unix()
	c.mu.Lock()
	defer c.mu.Unlock()
	if len(c.entries) > 5000 {
		for k, v := range c.entries {
			if now-v.timestamp > 300 {
				delete(c.entries, k)
			}
		}
	}
	if _, exists := c.entries[key]; !exists && len(c.entries) >= maxSessionSearchCacheEntries {
		for k, v := range c.entries {
			if now-v.timestamp > 300 {
				delete(c.entries, k)
			}
		}
		for len(c.entries) >= maxSessionSearchCacheEntries {
			var oldestKey string
			var oldestTS int64
			first := true
			for k, v := range c.entries {
				if first || v.timestamp < oldestTS {
					oldestKey = k
					oldestTS = v.timestamp
					first = false
				}
			}
			if oldestKey == "" {
				break
			}
			delete(c.entries, oldestKey)
		}
	}
	c.entries[key] = sessionSearchEntry{
		keyword:     strings.Clone(kw),
		productType: strings.Clone(pType),
		timestamp:   now,
	}
}

func (c *sessionSearchCache) pop(ip, sessionID string) (sessionSearchEntry, bool) {
	key := fmt.Sprintf("%s:%s", ip, sessionID)
	now := time.Now().Unix()
	c.mu.Lock()
	defer c.mu.Unlock()
	if entry, exists := c.entries[key]; exists {
		delete(c.entries, key)
		if now-entry.timestamp <= 180 { // 3-minute attribution window
			return entry, true
		}
	}
	// Fallback to IP-level search key when search beacon was sent without session_id
	if sessionID != "" {
		ipKey := fmt.Sprintf("%s:", ip)
		if entry, exists := c.entries[ipKey]; exists {
			delete(c.entries, ipKey)
			if now-entry.timestamp <= 180 {
				return entry, true
			}
		}
	}
	return sessionSearchEntry{}, false
}

type AnalyticsHandler struct {
	cfg *config.Config
	db  *gorm.DB
}

var analyticsCacheInitOnce sync.Once

func NewAnalyticsHandler(cfg *config.Config, db *gorm.DB) *AnalyticsHandler {
	analyticsCacheInitOnce.Do(func() {
		services.RegisterMarketCacheInvalidator(InvalidateMarketListCache)
	})
	return &AnalyticsHandler{cfg: cfg, db: db}
}

type TrackEventRequest struct {
	StoreSlug   string                 `json:"store_slug"`
	Event       string                 `json:"event"`        // store_view | product_view | direct_wa_click | marketplace_click | rekber_click | video_view
	ProductID   uint                   `json:"product_id"`   // optional product ID
	ProductName string                 `json:"product_name"` // optional product name for live activity feed
	ProductType string                 `json:"product_type"` // optional product type
	SessionID   string                 `json:"session_id"`   // Anonymous session token (CGNAT resilience)
	Source      string                 `json:"source"`       // instagram, tiktok, whatsapp, facebook, google, marketplace, direct, other
	Medium      string                 `json:"medium"`       // referral, bio, story, cpc, organic
	Campaign    string                 `json:"campaign"`     // utm_campaign
	HpCheck     string                 `json:"_hp_check"`    // honeypot field (must be empty)
	Metadata    map[string]interface{} `json:"metadata"`     // optional metadata (platform name, etc.)
}

// In-memory cache for store slug to ID resolution to eliminate redundant database queries
type storeSlugIDCache struct {
	mu      sync.RWMutex
	entries map[string]storeSlugIDEntry
}

type storeSlugIDEntry struct {
	id       uint
	cachedAt int64
}

var globalStoreSlugCache = &storeSlugIDCache{
	entries: make(map[string]storeSlugIDEntry),
}

func (c *storeSlugIDCache) getOrFetch(slug string, db *gorm.DB) (uint, error) {
	slug = strings.TrimSpace(strings.ToLower(slug))
	if slug == "" {
		return 0, fmt.Errorf("empty slug")
	}

	now := time.Now().Unix()
	c.mu.RLock()
	item, exists := c.entries[slug]
	c.mu.RUnlock()

	// 15 minutes TTL
	if exists && (now-item.cachedAt) < 900 {
		return item.id, nil
	}

	c.mu.Lock()
	defer c.mu.Unlock()
	// Double check under write lock
	if item, exists = c.entries[slug]; exists && (now-item.cachedAt) < 900 {
		return item.id, nil
	}

	var st models.Store
	if err := db.Select("id").Where("slug = ?", slug).First(&st).Error; err != nil {
		return 0, err
	}

	// Periodic cleanup of stale cache entries
	if len(c.entries) > 2000 {
		for k, v := range c.entries {
			if now-v.cachedAt > 1800 {
				delete(c.entries, k)
			}
		}
	}

	c.entries[slug] = storeSlugIDEntry{id: st.ID, cachedAt: now}
	return st.ID, nil
}

// isBotOrCrawler checks User-Agent against standard automated crawler and bot signatures.
func isBotOrCrawler(ua string) bool {
	if ua == "" {
		return true
	}
	uaLower := strings.ToLower(ua)
	botPatterns := []string{
		"bot", "crawler", "spider", "slurp", "googlebot", "bingbot", "yandex",
		"baiduspider", "duckduckbot", "facebookexternalhit", "twitterbot",
		"rogerbot", "linkedinbot", "embedly", "quora link preview", "showyoubot",
		"outbrain", "pinterest", "slackbot", "vkshare", "w3c_validator",
		"headlesschrome", "phantomjs", "selenium", "puppeteer", "playwright",
		"curl", "wget", "python-requests", "python-urllib", "postmanruntime",
		"axios", "go-http-client", "node-fetch", "got/", "insomnia",
		"ahrefsbot", "semrushbot", "dotbot", "mj12bot", "screaming frog",
		"bytespider", "petalbot", "gptbot", "chatgpt-user", "claudebot",
		"amazonbot", "dataforseo", "aiohttp", "scrapy",
	}

	for _, pattern := range botPatterns {
		if strings.Contains(uaLower, pattern) {
			return true
		}
	}
	return false
}

// TrackEvent handles public non-blocking telemetry events with Bot Defense & Deduplication.
func (h *AnalyticsHandler) TrackEvent(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var req TrackEventRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Payload telemetry tidak valid.",
		})
	}

	// 1. Honeypot check: If bot filled the hidden honeypot trap, silently return OK
	if strings.TrimSpace(req.HpCheck) != "" {
		return c.JSON(fiber.Map{"success": true, "message": "Event tercatat."})
	}

	// 2. User-Agent Bot & Crawler Filtering
	ua := c.Get("User-Agent")
	if isBotOrCrawler(ua) {
		// Silently drop bot traffic without modifying merchant database metrics
		return c.JSON(fiber.Map{"success": true, "message": "Event tercatat."})
	}

	slug := strings.TrimSpace(strings.ToLower(req.StoreSlug))
	if slug == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "store_slug wajib diisi.",
		})
	}

	event := services.NormalizeStoreTelemetryEventName(req.Event)

	db := h.db

	// Find store by slug using in-memory cache (0 DB query if cached)
	storeID, err := globalStoreSlugCache.getOrFetch(slug, db)
	if err != nil || storeID == 0 {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Toko tidak ditemukan.",
		})
	}

	// 3. Sliding Window Deduplication per Client IP + UA + Store + Event + Product
	// N-15: jangan baca X-Forwarded-For mentah di sini. Fiber sudah menormalkan
	// header ini lewat c.IP() hanya bila peer merupakan proxy terpercaya
	// (EnableTrustedProxyCheck). Membacanya langsung membuat kunci dedup di
	// bawah dapat dipalsukan sehingga penghitung analitik bisa digelembungkan.
	clientIP := c.IP()

	uaHash := fmt.Sprintf("%x", sha256.Sum256([]byte(ua)))[:12]
	sessionToken := sanitizePublicSessionID(req.SessionID)
	baseDedupKey := fmt.Sprintf("%s:%s:%d:%s:%d", clientIP, uaHash, storeID, event, req.ProductID)
	var dedupKey string
	if sessionToken != "" {
		dedupKey = fmt.Sprintf("%s:%s:%s:%d:%s:%d", clientIP, sessionToken, uaHash, storeID, event, req.ProductID)
	} else {
		dedupKey = baseDedupKey
	}

	// TTL: 1 Hour (3600s) for view events; 30 seconds for action clicks to prevent rapid spam clicking
	ttl := int64(3600)
	if event != "store_view" && event != "product_view" {
		ttl = 30
	}

	if telemetryDedup.isDuplicate(dedupKey, ttl) {
		// Event within deduplication window, return OK without duplicating counters
		return c.JSON(fiber.Map{"success": true, "message": "Event tercatat."})
	}
	if sessionToken != "" && telemetryDedup.exceedSessionBurst("evt:"+baseDedupKey, ttl, 8) {
		// Caps random session_id rotation from a single IP+UA within the dedup window.
		return c.JSON(fiber.Map{"success": true, "message": "Event tercatat."})
	}

	// Extract and categorize traffic source
	cleanSource := strings.TrimSpace(strings.ToLower(req.Source))
	ref := c.Get("Referer")
	if cleanSource == "" && req.Metadata != nil {
		if src, ok := req.Metadata["source"].(string); ok {
			cleanSource = strings.TrimSpace(strings.ToLower(src))
		} else if r, ok := req.Metadata["referrer"].(string); ok {
			cleanSource = strings.TrimSpace(strings.ToLower(r))
		}
	}
	if cleanSource == "" && ref != "" {
		cleanSource = ref
	}

	// Extract optional city / country / product_name if provided by CDN / headers or client metadata
	city := ""
	country := ""
	productName := strings.TrimSpace(req.ProductName)
	tz := ""
	if req.Metadata != nil {
		if ct, ok := req.Metadata["city"].(string); ok {
			city = strings.TrimSpace(ct)
		}
		if cy, ok := req.Metadata["country"].(string); ok {
			country = strings.TrimSpace(cy)
		}
		if productName == "" {
			if pn, ok := req.Metadata["product_name"].(string); ok {
				productName = strings.TrimSpace(pn)
			}
		}
		if tzVal, ok := req.Metadata["timezone"].(string); ok {
			tz = strings.TrimSpace(tzVal)
		}
	}
	if city == "" {
		for _, hdr := range []string{"CF-IPCity", "X-Vercel-IP-City", "X-AppEngine-City", "CloudFront-Viewer-City", "X-Geo-City", "X-City"} {
			if val := strings.TrimSpace(c.Get(hdr)); val != "" {
				city = val
				break
			}
		}
	}
	if city == "" && tz != "" {
		// Intelligent timezone-based regional fallback when reverse-proxy GeoIP headers are absent
		switch strings.ToLower(tz) {
		case "asia/jakarta":
			city = "Indonesia (WIB)"
		case "asia/pontianak":
			city = "Kalimantan Barat (WIB)"
		case "asia/makassar", "asia/ujung_pandang":
			city = "Indonesia Tengah (WITA)"
		case "asia/jayapura":
			city = "Indonesia Timur (WIT)"
		case "asia/singapore":
			city = "Singapura"
		case "asia/kuala_lumpur", "asia/kuching":
			city = "Malaysia"
		case "asia/bangkok":
			city = "Bangkok"
		case "asia/tokyo":
			city = "Tokyo"
		case "australia/sydney", "australia/melbourne", "australia/perth":
			city = "Australia"
		}
	}
	if country == "" {
		for _, hdr := range []string{"CF-IPCountry", "X-Vercel-IP-Country", "CloudFront-Viewer-Country", "X-Country"} {
			if val := strings.TrimSpace(c.Get(hdr)); val != "" {
				country = val
				break
			}
		}
	}

	// Extract optional price and search_keyword from request metadata or session search cache
	var searchKw string
	var itemPrice float64
	if req.Metadata != nil {
		if skw, ok := req.Metadata["search_keyword"].(string); ok {
			searchKw = strings.TrimSpace(skw)
		} else if skw2, ok := req.Metadata["search_kw"].(string); ok {
			searchKw = strings.TrimSpace(skw2)
		}
		if pr, ok := req.Metadata["price"].(float64); ok {
			itemPrice = pr
		} else if prStr, ok := req.Metadata["price"].(string); ok {
			if parsed, err := strconv.ParseFloat(prStr, 64); err == nil {
				itemPrice = parsed
			}
		}
	}
	// Server-side session search attribution: if user performed a search within the last 3 minutes
	if searchKw == "" && (event == "product_view" || event == "store_view") {
		if entry, found := globalSessionSearchCache.pop(clientIP, sessionToken); found {
			searchKw = entry.keyword
		}
	}
	if searchKw != "" {
		searchSvc := services.GetSearchTelemetryService()
		if searchSvc != nil {
			searchSvc.RecordSearchClick(searchKw, req.ProductType)
		}
	}

	// Enqueue to high-performance non-blocking telemetry service (0 DB queries in request path)
	svc := services.GetStoreTelemetryService()
	if svc != nil {
		svc.EnqueueEvent(services.StoreTelemetryEvent{
			StoreID:       storeID,
			StoreSlug:     slug,
			Event:         event,
			ProductID:     req.ProductID,
			ProductName:   productName,
			ProductType:   req.ProductType,
			Price:         itemPrice,
			SearchKeyword: searchKw,
			ClientIP:      clientIP,
			SessionID:     sessionToken,
			UserAgent:     ua,
			Source:        cleanSource,
			Medium:        req.Medium,
			Campaign:      req.Campaign,
			Referrer:      ref,
			City:          city,
			Country:       country,
			Timestamp:     time.Now().UTC(),
		})
	}

	return c.Status(fiber.StatusAccepted).JSON(fiber.Map{
		"success": true,
		"message": "Event tercatat.",
	})
}

type DailyMetricPoint struct {
	Date              string `json:"date"`
	StoreViews        int    `json:"store_views"`
	UniqueVisitors    int    `json:"unique_visitors"`
	ProductViews      int    `json:"product_views"`
	Bounces           int    `json:"bounces"`
	WaClicks          int    `json:"wa_clicks"`
	DirectWaClicks    int    `json:"direct_wa_clicks"`
	MarketplaceClicks int    `json:"marketplace_clicks"`
	RekberClicks      int    `json:"rekber_clicks"`
	VideoViews        int    `json:"video_views"`
	TotalActions      int    `json:"total_actions"`
}

type AudienceDimensionSummary struct {
	DimensionValue        string  `json:"dimension_value"`
	Name                  string  `json:"name"`
	Views                 int     `json:"views"`
	UniqueVisitors        int     `json:"unique_visitors"`
	TotalActions          int     `json:"total_actions"`
	Percentage            float64 `json:"percentage"`
	ConversionRatePercent float64 `json:"conversion_rate_percent"`
}

type HourlyTrafficPoint struct {
	Hour  string `json:"hour"` // "00" through "23"
	Views int    `json:"views"`
}

func fetchAudienceDimensions(db *gorm.DB, storeID uint, startDate string) (
	devices []AudienceDimensionSummary,
	operatingSystems []AudienceDimensionSummary,
	browsers []AudienceDimensionSummary,
	locations []AudienceDimensionSummary,
	hourlyHeatmap []HourlyTrafficPoint,
	campaigns []AudienceDimensionSummary,
) {
	return fetchAudienceDimensionsReconciled(db, storeID, startDate, 0)
}

func fetchAudienceDimensionsReconciled(db *gorm.DB, storeID uint, startDate string, expectedTotalViews int) (
	devices []AudienceDimensionSummary,
	operatingSystems []AudienceDimensionSummary,
	browsers []AudienceDimensionSummary,
	locations []AudienceDimensionSummary,
	hourlyHeatmap []HourlyTrafficPoint,
	campaigns []AudienceDimensionSummary,
) {
	type dimRow struct {
		DimensionType  string `gorm:"column:dimension_type"`
		DimensionValue string `gorm:"column:dimension_value"`
		Views          int    `gorm:"column:views"`
		UniqueVisitors int    `gorm:"column:unique_visitors"`
		TotalActions   int    `gorm:"column:total_actions"`
	}

	var rows []dimRow
	_ = db.Model(&models.StoreDailyAudienceMetric{}).
		Select("dimension_type, dimension_value, SUM(views) as views, SUM(unique_visitors) as unique_visitors, SUM(total_actions) as total_actions").
		Where("store_id = ? AND date >= ?", storeID, startDate).
		Group("dimension_type, dimension_value").
		Order("views DESC").
		Find(&rows).Error

	devMap := make(map[string]AudienceDimensionSummary)
	osMap := make(map[string]AudienceDimensionSummary)
	browserMap := make(map[string]AudienceDimensionSummary)
	cityMap := make(map[string]AudienceDimensionSummary)
	hourMap := make(map[string]int)
	campMap := make(map[string]AudienceDimensionSummary)

	totalDevViews := 0
	totalOsViews := 0
	totalBrowserViews := 0
	totalCityViews := 0
	totalCampViews := 0

	for _, r := range rows {
		val := strings.TrimSpace(r.DimensionValue)
		if val == "" {
			continue
		}
		rowViews := r.Views
		rowUnique := r.UniqueVisitors
		if rowViews == 0 && rowUnique > 0 {
			rowViews = rowUnique
		}
		if rowUnique > rowViews {
			rowUnique = rowViews
		}
		switch r.DimensionType {
		case "device":
			name := titleizeWords(val)
			devMap[val] = AudienceDimensionSummary{
				DimensionValue: val,
				Name:           name,
				Views:          rowViews,
				UniqueVisitors: rowUnique,
				TotalActions:   r.TotalActions,
			}
			totalDevViews += rowViews
		case "os":
			osMap[val] = AudienceDimensionSummary{
				DimensionValue: val,
				Name:           val,
				Views:          rowViews,
				UniqueVisitors: rowUnique,
				TotalActions:   r.TotalActions,
			}
			totalOsViews += rowViews
		case "browser":
			browserMap[val] = AudienceDimensionSummary{
				DimensionValue: val,
				Name:           val,
				Views:          rowViews,
				UniqueVisitors: rowUnique,
				TotalActions:   r.TotalActions,
			}
			totalBrowserViews += rowViews
		case "city":
			cityMap[val] = AudienceDimensionSummary{
				DimensionValue: val,
				Name:           val,
				Views:          rowViews,
				UniqueVisitors: rowUnique,
				TotalActions:   r.TotalActions,
			}
			totalCityViews += rowViews
		case "hour":
			hourMap[val] = rowViews
		case "campaign":
			campMap[val] = AudienceDimensionSummary{
				DimensionValue: val,
				Name:           val,
				Views:          rowViews,
				UniqueVisitors: rowUnique,
				TotalActions:   r.TotalActions,
			}
			totalCampViews += rowViews
		}
	}

	reconcileDimensionTotal := func(items map[string]AudienceDimensionSummary, currentTotal int) int {
		if expectedTotalViews > currentTotal && (currentTotal > 0 || (storeID == 0 && expectedTotalViews > 0)) {
			diff := expectedTotalViews - currentTotal
			existing := items["unattributed"]
			existing.DimensionValue = "unattributed"
			existing.Name = "Lainnya (Pra-Telemetri)"
			existing.Views += diff
			items["unattributed"] = existing
			return expectedTotalViews
		}
		return currentTotal
	}
	totalDevViews = reconcileDimensionTotal(devMap, totalDevViews)
	totalOsViews = reconcileDimensionTotal(osMap, totalOsViews)
	totalBrowserViews = reconcileDimensionTotal(browserMap, totalBrowserViews)
	totalCityViews = reconcileDimensionTotal(cityMap, totalCityViews)

	calcPercentAndCTR := func(items map[string]AudienceDimensionSummary, total int) []AudienceDimensionSummary {
		res := make([]AudienceDimensionSummary, 0, len(items))
		for _, item := range items {
			if total > 0 {
				item.Percentage = (float64(item.Views) / float64(total)) * 100.0
			}
			if item.Views > 0 {
				item.ConversionRatePercent = (float64(item.TotalActions) / float64(item.Views)) * 100.0
				if item.ConversionRatePercent > 100.0 {
					item.ConversionRatePercent = 100.0
				}
			}
			res = append(res, item)
		}
		sort.Slice(res, func(i, j int) bool {
			if res[i].Views != res[j].Views {
				return res[i].Views > res[j].Views
			}
			if res[i].TotalActions != res[j].TotalActions {
				return res[i].TotalActions > res[j].TotalActions
			}
			return res[i].Name < res[j].Name
		})
		return res
	}

	devices = calcPercentAndCTR(devMap, totalDevViews)
	operatingSystems = calcPercentAndCTR(osMap, totalOsViews)
	browsers = calcPercentAndCTR(browserMap, totalBrowserViews)
	locations = calcPercentAndCTR(cityMap, totalCityViews)
	campaigns = calcPercentAndCTR(campMap, totalCampViews)

	hourlyHeatmap = make([]HourlyTrafficPoint, 24)
	for h := 0; h < 24; h++ {
		hStr := fmt.Sprintf("%02d", h)
		v := hourMap[hStr]
		hourlyHeatmap[h] = HourlyTrafficPoint{
			Hour:  hStr,
			Views: v,
		}
	}

	return
}

type TopProductSummary struct {
	ID                     uint           `json:"id"`
	Name                   string         `json:"name"`
	ImageURL               string         `json:"image_url"`
	Price                  security.Money `json:"price"`
	Class                  string         `json:"class"`
	ViewCount              int64          `json:"view_count"`
	WaClicksCount          int64          `json:"wa_clicks_count"`
	MarketplaceClicksCount int64          `json:"marketplace_clicks_count"`
	RekberClicksCount      int64          `json:"rekber_clicks_count"`
	VideoViewsCount        int64          `json:"video_views_count"`
	TotalActionsCount      int64          `json:"total_actions_count"`
	ConversionRatePercent  float64        `json:"conversion_rate_percent"`
	ProductType            string         `json:"product_type"`
}

type ProductTypeMetricSummary struct {
	ProductType           string  `json:"product_type"`
	TypeName              string  `json:"type_name"`
	ItemCount             int     `json:"item_count"`
	Views                 int64   `json:"views"`
	DirectWaClicks        int64   `json:"direct_wa_clicks"`
	MarketplaceClicks     int64   `json:"marketplace_clicks"`
	RekberClicks          int64   `json:"rekber_clicks"`
	VideoViews            int64   `json:"video_views"`
	TotalActions          int64   `json:"total_actions"`
	ConversionRatePercent float64 `json:"conversion_rate_percent"`
}

type CategoryMetricSummary struct {
	Category     string `json:"category"`
	Views        int64  `json:"views"`
	TotalActions int64  `json:"total_actions"`
	Items        int    `json:"items"`
}

type SmartInsight struct {
	Type        string `json:"type"` // success | tip | warning
	Title       string `json:"title"`
	Description string `json:"description"`
}

type TrafficSourceSummary struct {
	Source                string  `json:"source"`
	Name                  string  `json:"name"`
	Views                 int     `json:"views"`
	TotalActions          int     `json:"total_actions"`
	Percentage            float64 `json:"percentage"`
	ConversionRatePercent float64 `json:"conversion_rate_percent"`
}

type PeriodGrowthSummary struct {
	StoreViewsGrowthPercent   float64 `json:"store_views_growth_percent"`
	TotalActionsGrowthPercent float64 `json:"total_actions_growth_percent"`
	PrevStoreViews            int     `json:"prev_store_views"`
	PrevTotalActions          int     `json:"prev_total_actions"`
}

type ConversionFunnelSummary struct {
	StoreViews            int     `json:"store_views"`
	ProductViews          int     `json:"product_views"`
	TotalActions          int     `json:"total_actions"`
	ViewToProductRate     float64 `json:"view_to_product_rate"`
	ProductToActionRate   float64 `json:"product_to_action_rate"`
	OverallConversionRate float64 `json:"overall_conversion_rate"`
}

// GetStoreAnalytics returns aggregated stats, multi-channel metrics, product type breakdown, and actionable insights.
func (h *AnalyticsHandler) GetStoreAnalytics(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var store *models.Store
	if s, ok := c.Locals("store").(*models.Store); ok {
		store = s
	} else if sVal, ok := c.Locals("store").(models.Store); ok {
		store = &sVal
	}

	if store == nil {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses toko tidak valid.",
		})
	}

	user, _ := c.Locals("user").(*models.User)
	isStaff := user != nil && user.IsPlatformStaff()
	if isStaff && !canStaffInspectTenantStore(h.db, user, store) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "FORBIDDEN_PERMISSION",
			"message": "Akses Ditolak: Anda tidak memiliki izin audit/kepatuhan untuk melihat analitik toko ini.",
		})
	}
	if !isStaff && (store.DormancyStatus == "suspended" || store.IsSuspended || store.DormancyStatus == "banned" || store.IsBlacklisted) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "STORE_SUSPENDED",
			"message": "Analitik dinonaktifkan sementara karena operasional profil katalog sedang dibekukan.",
		})
	}

	period := strings.ToLower(strings.TrimSpace(c.Query("period", "7d")))
	days := 7
	if period == "30d" {
		days = 30
	} else if period == "90d" {
		days = 90
	} else {
		period = "7d"
	}

	nowStore := services.StoreNow(store)
	_, storeTz := services.ResolveStoreLocation(store)
	storeTzLabel := services.TimezoneShortLabel(storeTz, nowStore)
	_, offsetSec := nowStore.Zone()
	storeTzOffset := services.FormatUTCOffset(offsetSec)
	startDate := nowStore.AddDate(0, 0, -(days - 1)).Format("2006-01-02")
	db := h.db

	// Flush any pending in-memory telemetry buffers before querying SQL for 100% read-after-write consistency
	telemetrySvc := services.GetStoreTelemetryService()
	if telemetrySvc != nil {
		telemetrySvc.FlushNow()
	}

	// Query daily analytics for store
	var dailyRecords []models.StoreDailyAnalytics
	if err := db.Where("store_id = ? AND date >= ?", store.ID, startDate).
		Order("date ASC").
		Find(&dailyRecords).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mengambil data statistik.",
		})
	}

	// Build map for quick lookup
	recordMap := make(map[string]models.StoreDailyAnalytics)
	totalStoreViews := 0
	totalUniqueVisitors := 0
	totalPeriodProductViews := 0
	totalBounces := 0
	totalDirectWa := 0
	totalMarketplace := 0
	totalRekber := 0
	totalVideo := 0
	totalActions := 0

	for _, r := range dailyRecords {
		recordMap[r.Date] = r
		totalStoreViews += r.StoreViews
		totalUniqueVisitors += r.UniqueVisitors
		totalPeriodProductViews += r.ProductViews
		totalBounces += r.Bounces
		directWa := r.DirectWaClicks
		if directWa == 0 && r.WaClicks > 0 {
			directWa = r.WaClicks
		}
		totalDirectWa += directWa
		totalMarketplace += r.MarketplaceClicks
		totalRekber += r.RekberClicks
		totalVideo += r.VideoViews

		act := r.TotalActions
		if act == 0 {
			act = directWa + r.MarketplaceClicks + r.RekberClicks + r.VideoViews
		}
		totalActions += act
	}

	// Generate complete sequential date series (fills missing days with 0)
	trends := make([]DailyMetricPoint, 0, days)
	peakViews := 0
	peakDate := ""

	for i := days - 1; i >= 0; i-- {
		dt := nowStore.AddDate(0, 0, -i).Format("2006-01-02")
		if rec, exists := recordMap[dt]; exists {
			directWa := rec.DirectWaClicks
			if directWa == 0 && rec.WaClicks > 0 {
				directWa = rec.WaClicks
			}
			act := rec.TotalActions
			if act == 0 {
				act = directWa + rec.MarketplaceClicks + rec.RekberClicks + rec.VideoViews
			}

			trends = append(trends, DailyMetricPoint{
				Date:              dt,
				StoreViews:        rec.StoreViews,
				UniqueVisitors:    rec.UniqueVisitors,
				ProductViews:      rec.ProductViews,
				Bounces:           rec.Bounces,
				WaClicks:          rec.WaClicks,
				DirectWaClicks:    directWa,
				MarketplaceClicks: rec.MarketplaceClicks,
				RekberClicks:      rec.RekberClicks,
				VideoViews:        rec.VideoViews,
				TotalActions:      act,
			})
			if rec.StoreViews >= peakViews {
				peakViews = rec.StoreViews
				peakDate = dt
			}
		} else {
			trends = append(trends, DailyMetricPoint{
				Date:              dt,
				StoreViews:        0,
				UniqueVisitors:    0,
				ProductViews:      0,
				Bounces:           0,
				WaClicks:          0,
				DirectWaClicks:    0,
				MarketplaceClicks: 0,
				RekberClicks:      0,
				VideoViews:        0,
				TotalActions:      0,
			})
		}
	}

	// Calculate overall store conversion rate (% of visitors who took an action)
	var overallConversionRate float64 = 0
	if totalStoreViews > 0 {
		overallConversionRate = (float64(totalActions) / float64(totalStoreViews)) * 100
		if overallConversionRate > 100 {
			overallConversionRate = 100
		}
	}

	// 1. Query ALL active store products (no Limit(50) before type/category breakdown) & period-scoped daily product analytics
	var products []models.Product
	_ = db.Preload("Category").
		Where("store_id = ? AND is_active = ?", store.ID, true).
		Order("view_count DESC, wa_clicks_count DESC, id DESC").
		Find(&products).Error

	type prodPeriodAggRow struct {
		ProductID         uint  `gorm:"column:product_id"`
		Views             int64 `gorm:"column:views"`
		DirectWaClicks    int64 `gorm:"column:direct_wa_clicks"`
		WaClicks          int64 `gorm:"column:wa_clicks"`
		MarketplaceClicks int64 `gorm:"column:marketplace_clicks"`
		RekberClicks      int64 `gorm:"column:rekber_clicks"`
		VideoViews        int64 `gorm:"column:video_views"`
	}
	var prodPeriodRows []prodPeriodAggRow
	_ = db.Model(&models.ProductDailyAnalytics{}).
		Select("product_id, COALESCE(SUM(views), 0) as views, COALESCE(SUM(direct_wa_clicks), 0) as direct_wa_clicks, COALESCE(SUM(wa_clicks), 0) as wa_clicks, COALESCE(SUM(marketplace_clicks), 0) as marketplace_clicks, COALESCE(SUM(rekber_clicks), 0) as rekber_clicks, COALESCE(SUM(video_views), 0) as video_views").
		Where("store_id = ? AND date >= ?", store.ID, startDate).
		Group("product_id").
		Find(&prodPeriodRows).Error

	prodPeriodMap := make(map[uint]prodPeriodAggRow, len(prodPeriodRows))
	var periodProdViewsSum int64 = 0
	for _, pr := range prodPeriodRows {
		prodPeriodMap[pr.ProductID] = pr
		periodProdViewsSum += pr.Views
	}

	var anyDailyProdCount int64 = 0
	_ = db.Model(&models.ProductDailyAnalytics{}).Where("store_id = ?", store.ID).Limit(1).Count(&anyDailyProdCount).Error
	usePeriodProdMetrics := anyDailyProdCount > 0 || totalStoreViews > 0 || totalPeriodProductViews > 0

	var totalProductViews int64 = 0
	if usePeriodProdMetrics {
		totalProductViews = periodProdViewsSum
		if totalProductViews == 0 && totalPeriodProductViews > 0 {
			totalProductViews = int64(totalPeriodProductViews)
		}
	} else {
		_ = db.Model(&models.Product{}).
			Where("store_id = ? AND is_active = ?", store.ID, true).
			Select("COALESCE(SUM(view_count), 0)").
			Scan(&totalProductViews).Error
	}

	topSummary := make([]TopProductSummary, len(products))
	categoryMap := make(map[string]*CategoryMetricSummary)

	// Map for product type breakdown (aligned with all 7 catalog types)
	typeNames := map[string]string{
		"physical": "Produk Fisik",
		"service":  "Layanan / Jasa",
		"digital":  "File Digital",
		"food":     "Kuliner & FnB",
		"property": "Properti & Listing",
		"fauna":    "Satwa & Fauna",
		"plant":    "Tanaman & Flora",
		"automotive": "Otomotif & Kendaraan",
	}

	prodTypeMap := make(map[string]*ProductTypeMetricSummary)
	for code, name := range typeNames {
		prodTypeMap[code] = &ProductTypeMetricSummary{
			ProductType: code,
			TypeName:    name,
		}
	}

	for i, p := range products {
		pType := strings.ToLower(strings.TrimSpace(p.ProductType))
		if pType == "" {
			pType = "physical"
		}

		var pViews, pWa, pMp, pRek, pVid int64
		if usePeriodProdMetrics {
			if pr, ok := prodPeriodMap[p.ID]; ok {
				pViews = pr.Views
				pWa = pr.DirectWaClicks
				if pWa == 0 {
					pWa = pr.WaClicks
				}
				pMp = pr.MarketplaceClicks
				pRek = pr.RekberClicks
				pVid = pr.VideoViews
			}
		} else {
			pViews = p.ViewCount
			pWa = p.WaClicksCount
			pMp = p.MarketplaceClicksCount
			pRek = p.RekberClicksCount
			pVid = p.VideoViewsCount
		}

		itemActions := pWa + pMp + pRek + pVid
		var itemCtr float64 = 0
		if pViews > 0 {
			itemCtr = (float64(itemActions) / float64(pViews)) * 100
			if itemCtr > 100 {
				itemCtr = 100
			}
		}

		effCategory := p.GetEffectiveCategory()
		topSummary[i] = TopProductSummary{
			ID:                     p.ID,
			Name:                   p.Name,
			ImageURL:               p.ImageURL,
			Price:                  p.Price,
			Class:                  effCategory,
			ViewCount:              pViews,
			WaClicksCount:          pWa,
			MarketplaceClicksCount: pMp,
			RekberClicksCount:      pRek,
			VideoViewsCount:        pVid,
			TotalActionsCount:      itemActions,
			ConversionRatePercent:  itemCtr,
			ProductType:            pType,
		}

		// Update product type summary across 100% of active products
		ptSummary, exists := prodTypeMap[pType]
		if !exists {
			ptSummary = &ProductTypeMetricSummary{
				ProductType: pType,
				TypeName:    titleizeWords(pType),
			}
			prodTypeMap[pType] = ptSummary
		}
		ptSummary.ItemCount++
		ptSummary.Views += pViews
		ptSummary.DirectWaClicks += pWa
		ptSummary.MarketplaceClicks += pMp
		ptSummary.RekberClicks += pRek
		ptSummary.VideoViews += pVid
		ptSummary.TotalActions += itemActions

		// Update category summary across 100% of active products
		catName := effCategory
		if strings.TrimSpace(catName) == "" {
			catName = "Umum"
		}
		if _, exists := categoryMap[catName]; !exists {
			categoryMap[catName] = &CategoryMetricSummary{
				Category:     catName,
				Views:        0,
				TotalActions: 0,
				Items:        0,
			}
		}
		categoryMap[catName].Views += pViews
		categoryMap[catName].TotalActions += itemActions
		categoryMap[catName].Items++
	}

	sort.Slice(topSummary, func(i, j int) bool {
		if topSummary[i].ViewCount != topSummary[j].ViewCount {
			return topSummary[i].ViewCount > topSummary[j].ViewCount
		}
		if topSummary[i].WaClicksCount != topSummary[j].WaClicksCount {
			return topSummary[i].WaClicksCount > topSummary[j].WaClicksCount
		}
		return topSummary[i].ID > topSummary[j].ID
	})
	if len(topSummary) > 50 {
		topSummary = topSummary[:50]
	}

	// Calculate conversion rate for each product type
	prodTypeSummaries := make([]ProductTypeMetricSummary, 0, len(prodTypeMap))
	for _, pt := range prodTypeMap {
		if pt.ItemCount > 0 {
			if pt.Views > 0 {
				pt.ConversionRatePercent = (float64(pt.TotalActions) / float64(pt.Views)) * 100
				if pt.ConversionRatePercent > 100 {
					pt.ConversionRatePercent = 100
				}
			}
			prodTypeSummaries = append(prodTypeSummaries, *pt)
		}
	}
	sort.Slice(prodTypeSummaries, func(i, j int) bool {
		if prodTypeSummaries[i].Views != prodTypeSummaries[j].Views {
			return prodTypeSummaries[i].Views > prodTypeSummaries[j].Views
		}
		if prodTypeSummaries[i].TotalActions != prodTypeSummaries[j].TotalActions {
			return prodTypeSummaries[i].TotalActions > prodTypeSummaries[j].TotalActions
		}
		return prodTypeSummaries[i].TypeName < prodTypeSummaries[j].TypeName
	})

	categories := make([]CategoryMetricSummary, 0, len(categoryMap))
	for _, cSummary := range categoryMap {
		categories = append(categories, *cSummary)
	}
	sort.Slice(categories, func(i, j int) bool {
		if categories[i].Views != categories[j].Views {
			return categories[i].Views > categories[j].Views
		}
		if categories[i].TotalActions != categories[j].TotalActions {
			return categories[i].TotalActions > categories[j].TotalActions
		}
		return categories[i].Category < categories[j].Category
	})

	// Channel distribution breakdown
	channelDist := fiber.Map{
		"direct_wa":   totalDirectWa,
		"marketplace": totalMarketplace,
		"rekber":      totalRekber,
		"video":       totalVideo,
	}

	// Smart Actionable Insights Generator
	insights := make([]SmartInsight, 0)
	if totalStoreViews > 0 {
		if overallConversionRate >= 5.0 {
			insights = append(insights, SmartInsight{
				Type:        "success",
				Title:       "Performa Konversi Sangat Optimal",
				Description: fmt.Sprintf("Katalog Anda memiliki rasio konversi %.1f%%. Pengunjung sangat tertarik untuk melakukan aksi / menghubungi Anda langsung.", overallConversionRate),
			})
		} else if overallConversionRate < 2.0 && totalStoreViews > 20 {
			insights = append(insights, SmartInsight{
				Type:        "tip",
				Title:       "Peluang Tingkatkan Konversi",
				Description: "Tingkatkan minat pengunjung dengan menambahkan foto resolusi tinggi, promo harga menarik, atau menyertakan tautan marketplace/video demo produk.",
			})
		}
	}

	if totalMarketplace > totalDirectWa && totalMarketplace > 0 {
		insights = append(insights, SmartInsight{
			Type:        "tip",
			Title:       "Minat Marketplace Sangat Kuat",
			Description: "Pengunjung lebih gemar bertransaksi via marketplace (Shopee/Tokopedia). Pastikan stok dan harga di toko marketplace Anda selalu sinkron.",
		})
	}

	if totalRekber > 0 {
		insights = append(insights, SmartInsight{
			Type:        "success",
			Title:       "Peminat Rekber Syariah Terdeteksi",
			Description: "Pengunjung menghargai opsi transaksi aman Rekber Syariah untuk produk bernilai tinggi.",
		})
	}

	if len(insights) == 0 {
		insights = append(insights, SmartInsight{
			Type:        "tip",
			Title:       "Siap Menerima Calon Pembeli",
			Description: "Bagikan tautan katalog toko Anda ke media sosial atau status WhatsApp untuk mulai mendatangkan pengunjung dan calon pembeli.",
		})
	}

	// Period-over-period growth calculation
	prevStartDate := nowStore.AddDate(0, 0, -(days*2 - 1)).Format("2006-01-02")
	prevEndDate := nowStore.AddDate(0, 0, -days).Format("2006-01-02")
	var prevDailyRecords []models.StoreDailyAnalytics
	_ = db.Where("store_id = ? AND date >= ? AND date <= ?", store.ID, prevStartDate, prevEndDate).Find(&prevDailyRecords).Error
	prevStoreViews := 0
	prevTotalActions := 0
	for _, r := range prevDailyRecords {
		prevStoreViews += r.StoreViews
		directWa := r.DirectWaClicks
		if directWa == 0 && r.WaClicks > 0 {
			directWa = r.WaClicks
		}
		act := r.TotalActions
		if act == 0 {
			act = directWa + r.MarketplaceClicks + r.RekberClicks + r.VideoViews
		}
		prevTotalActions += act
	}

	calcGrowth := func(curr, prev int) float64 {
		if prev == 0 {
			if curr > 0 {
				return 100.0
			}
			return 0.0
		}
		return ((float64(curr) - float64(prev)) / float64(prev)) * 100.0
	}

	growthData := PeriodGrowthSummary{
		StoreViewsGrowthPercent:   calcGrowth(totalStoreViews, prevStoreViews),
		TotalActionsGrowthPercent: calcGrowth(totalActions, prevTotalActions),
		PrevStoreViews:            prevStoreViews,
		PrevTotalActions:          prevTotalActions,
	}

	// Traffic source breakdown
	var trafficRecords []models.StoreDailyTrafficSource
	_ = db.Where("store_id = ? AND date >= ?", store.ID, startDate).Find(&trafficRecords).Error

	sourceMap := make(map[string]*TrafficSourceSummary)
	sourceLabels := map[string]string{
		"instagram":   "Instagram",
		"tiktok":      "TikTok",
		"whatsapp":    "WhatsApp",
		"facebook":    "Facebook",
		"google":      "Google / Search",
		"marketplace": "Marketplace",
		"direct":      "Direct / Link Langsung",
		"other":       "Sumber Lainnya",
	}

	totalTrafficViews := 0
	for _, tr := range trafficRecords {
		s := tr.Source
		if s == "" {
			s = "direct"
		}
		lbl := sourceLabels[s]
		if lbl == "" {
			lbl = titleizeWords(s)
		}
		if _, exists := sourceMap[s]; !exists {
			sourceMap[s] = &TrafficSourceSummary{
				Source: s,
				Name:   lbl,
			}
		}
		sourceMap[s].Views += tr.Views
		sourceMap[s].TotalActions += tr.TotalActions
		totalTrafficViews += tr.Views
	}

	// If no traffic source rows exist yet (e.g. freshly upgraded), fallback to direct so charts look populated
	if len(sourceMap) == 0 && totalStoreViews > 0 {
		sourceMap["direct"] = &TrafficSourceSummary{
			Source:       "direct",
			Name:         "Direct / Link Langsung",
			Views:        totalStoreViews,
			TotalActions: totalActions,
		}
		totalTrafficViews = totalStoreViews
	}

	trafficSources := make([]TrafficSourceSummary, 0, len(sourceMap))
	for _, sm := range sourceMap {
		if totalTrafficViews > 0 {
			sm.Percentage = (float64(sm.Views) / float64(totalTrafficViews)) * 100.0
		}
		if sm.Views > 0 {
			sm.ConversionRatePercent = (float64(sm.TotalActions) / float64(sm.Views)) * 100.0
			if sm.ConversionRatePercent > 100.0 {
				sm.ConversionRatePercent = 100.0
			}
		}
		trafficSources = append(trafficSources, *sm)
	}
	sort.Slice(trafficSources, func(i, j int) bool {
		if trafficSources[i].Views != trafficSources[j].Views {
			return trafficSources[i].Views > trafficSources[j].Views
		}
		if trafficSources[i].TotalActions != trafficSources[j].TotalActions {
			return trafficSources[i].TotalActions > trafficSources[j].TotalActions
		}
		return trafficSources[i].Name < trafficSources[j].Name
	})

	// Conversion Funnel metrics (Prefer period-scoped product views; fallback to active product total for legacy data)
	funnelProductViews := totalPeriodProductViews
	if funnelProductViews <= 0 && totalProductViews > 0 {
		funnelProductViews = int(totalProductViews)
	}
	viewToProdRate := 0.0
	if totalStoreViews > 0 {
		viewToProdRate = (float64(funnelProductViews) / float64(totalStoreViews)) * 100.0
		if viewToProdRate > 100.0 {
			viewToProdRate = 100.0
		}
	}
	prodToActionRate := 0.0
	if funnelProductViews > 0 {
		prodToActionRate = (float64(totalActions) / float64(funnelProductViews)) * 100.0
		if prodToActionRate > 100.0 {
			prodToActionRate = 100.0
		}
	}
	funnelData := ConversionFunnelSummary{
		StoreViews:            totalStoreViews,
		ProductViews:          funnelProductViews,
		TotalActions:          totalActions,
		ViewToProductRate:     viewToProdRate,
		ProductToActionRate:   prodToActionRate,
		OverallConversionRate: overallConversionRate,
	}

	bounceRatePercent := 0.0
	if totalStoreViews > 0 {
		bounceRatePercent = (float64(totalBounces) / float64(totalStoreViews)) * 100.0
		if bounceRatePercent > 100.0 {
			bounceRatePercent = 100.0
		}
	}

	devices, operatingSystems, browsers, locations, hourlyHeatmap, campaigns := fetchAudienceDimensionsReconciled(db, store.ID, startDate, totalStoreViews)
	var recentVisitors []services.RecentVisitorDTO
	if telemetrySvc != nil {
		recentVisitors = telemetrySvc.GetRecentVisitors(store.ID, 30)
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data": fiber.Map{
			"period":                   period,
			"days":                     days,
			"timezone":                 storeTz,
			"timezone_label":           storeTzLabel,
			"timezone_offset":          storeTzOffset,
			"total_store_views":        totalStoreViews,
			"total_unique_visitors":    totalUniqueVisitors,
			"total_product_views":      totalProductViews,
			"total_bounces":            totalBounces,
			"bounce_rate_percent":      bounceRatePercent,
			"total_wa_clicks":          totalDirectWa, // backward compatibility
			"total_direct_wa":          totalDirectWa,
			"total_marketplace_clicks": totalMarketplace,
			"total_rekber_clicks":      totalRekber,
			"total_video_views":        totalVideo,
			"total_actions":            totalActions,
			"conversion_rate_percent":  overallConversionRate,
			"peak_date":                peakDate,
			"peak_views":               peakViews,
			"trends":                   trends,
			"channels":                 channelDist,
			"product_types":            prodTypeSummaries,
			"top_products":             topSummary,
			"categories":               categories,
			"insights":                 insights,
			"growth":                   growthData,
			"traffic_sources":          trafficSources,
			"devices":                  devices,
			"operating_systems":        operatingSystems,
			"browsers":                 browsers,
			"locations":                locations,
			"hourly_heatmap":           hourlyHeatmap,
			"campaigns":                campaigns,
			"recent_visitors":          recentVisitors,
			"funnel":                   funnelData,
			"bot_defense_active":       true,
		},
	})
}

// GetStoreAnalyticsProducts returns server-side paginated product performance analytics with filtering, search, and sorting.
func (h *AnalyticsHandler) GetStoreAnalyticsProducts(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var store *models.Store
	if s, ok := c.Locals("store").(*models.Store); ok {
		store = s
	} else if sVal, ok := c.Locals("store").(models.Store); ok {
		store = &sVal
	}

	if store == nil {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses toko tidak valid.",
		})
	}

	user, _ := c.Locals("user").(*models.User)
	isStaff := user != nil && user.IsPlatformStaff()
	if isStaff && !canStaffInspectTenantStore(h.db, user, store) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "FORBIDDEN_PERMISSION",
			"message": "Akses Ditolak: Anda tidak memiliki izin audit/kepatuhan untuk melihat analitik toko ini.",
		})
	}
	if !isStaff && (store.DormancyStatus == "suspended" || store.IsSuspended || store.DormancyStatus == "banned" || store.IsBlacklisted) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "STORE_SUSPENDED",
			"message": "Analitik produk dinonaktifkan sementara karena operasional profil katalog sedang dibekukan.",
		})
	}

	db := h.db

	// Parse pagination parameters
	page := 1
	if p, err := strconv.Atoi(strings.TrimSpace(c.Query("page", "1"))); err == nil && p > 0 {
		page = p
	}

	perPage := 10
	if l, err := strconv.Atoi(strings.TrimSpace(c.Query("per_page", c.Query("limit", "10")))); err == nil && l > 0 {
		perPage = l
		if perPage > 100 {
			perPage = 100
		}
	}

	search := strings.TrimSpace(c.Query("search", c.Query("q", "")))
	productType := strings.TrimSpace(strings.ToLower(c.Query("product_type", c.Query("type", "all"))))
	sortOption := strings.TrimSpace(strings.ToLower(c.Query("sort", "views")))

	// 1. Calculate Product Type Counts across all active store products (for filter badges)
	type typeCountRow struct {
		ProductType string `gorm:"column:product_type"`
		Count       int64  `gorm:"column:count"`
	}
	var typeCounts []typeCountRow
	_ = db.Model(&models.Product{}).
		Select("COALESCE(NULLIF(product_type, ''), 'physical') as product_type, COUNT(*) as count").
		Where("store_id = ? AND is_active = ?", store.ID, true).
		Group("COALESCE(NULLIF(product_type, ''), 'physical')").
		Find(&typeCounts).Error

	var totalActiveProducts int64 = 0
	typeCountsMap := map[string]int64{
		"all":      0,
		"physical": 0,
		"service":  0,
		"digital":  0,
		"food":     0,
		"property": 0,
		"fauna":    0,
		"automotive": 0,
	}

	for _, tc := range typeCounts {
		pType := tc.ProductType
		if pType == "" {
			pType = "physical"
		}
		typeCountsMap[pType] = tc.Count
		totalActiveProducts += tc.Count
	}
	typeCountsMap["all"] = totalActiveProducts

	// 2. Build Base Query for Paginated Result
	query := db.Model(&models.Product{}).
		Where("store_id = ? AND is_active = ?", store.ID, true)

	// Filter by product type
	if productType != "" && productType != "all" {
		query = query.Where("COALESCE(NULLIF(product_type, ''), 'physical') = ?", productType)
	}

	// Filter by search term
	if search != "" {
		escapedSearch := escapeLikePattern(strings.ToLower(search))
		searchLike := "%" + escapedSearch + "%"
		query = query.Where("(LOWER(name) LIKE ? ESCAPE '\\' OR LOWER(class) LIKE ? ESCAPE '\\' OR LOWER(scientific_name) LIKE ? ESCAPE '\\')", searchLike, searchLike, searchLike)
	}

	// Get total matching count
	var totalMatching int64
	if err := query.Count(&totalMatching).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menghitung total data performa produk.",
		})
	}

	totalPages := int((totalMatching + int64(perPage) - 1) / int64(perPage))
	if totalPages < 1 {
		totalPages = 1
	}
	if page > totalPages {
		page = totalPages
	}

	offset := (page - 1) * perPage
	if offset < 0 {
		offset = 0
	}

	// Apply Sorting
	orderClause := "view_count DESC, id DESC"
	switch sortOption {
	case "views":
		orderClause = "view_count DESC, id DESC"
	case "actions":
		orderClause = "(COALESCE(wa_clicks_count, 0) + COALESCE(marketplace_clicks_count, 0) + COALESCE(rekber_clicks_count, 0) + COALESCE(video_views_count, 0)) DESC, id DESC"
	case "ctr":
		orderClause = "(CASE WHEN view_count > 0 THEN ((COALESCE(wa_clicks_count, 0) + COALESCE(marketplace_clicks_count, 0) + COALESCE(rekber_clicks_count, 0) + COALESCE(video_views_count, 0))::float / view_count::float) ELSE 0 END) DESC, id DESC"
	case "price_desc":
		orderClause = "price DESC, id DESC"
	case "price_asc":
		orderClause = "price ASC, id DESC"
	}

	var products []models.Product
	if err := query.
		Select("id, name, image_url, price, class, view_count, wa_clicks_count, marketplace_clicks_count, rekber_clicks_count, video_views_count, product_type").
		Order(orderClause).
		Offset(offset).
		Limit(perPage).
		Find(&products).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mengambil daftar performa produk.",
		})
	}

	productSummaries := make([]TopProductSummary, len(products))
	for i, p := range products {
		pType := p.ProductType
		if pType == "" {
			pType = "physical"
		}
		itemActions := p.WaClicksCount + p.MarketplaceClicksCount + p.RekberClicksCount + p.VideoViewsCount
		var itemCtr float64 = 0
		if p.ViewCount > 0 {
			itemCtr = (float64(itemActions) / float64(p.ViewCount)) * 100
			if itemCtr > 100 {
				itemCtr = 100
			}
		}

		productSummaries[i] = TopProductSummary{
			ID:                     p.ID,
			Name:                   p.Name,
			ImageURL:               p.ImageURL,
			Price:                  p.Price,
			Class:                  p.Class,
			ViewCount:              p.ViewCount,
			WaClicksCount:          p.WaClicksCount,
			MarketplaceClicksCount: p.MarketplaceClicksCount,
			RekberClicksCount:      p.RekberClicksCount,
			VideoViewsCount:        p.VideoViewsCount,
			TotalActionsCount:      itemActions,
			ConversionRatePercent:  itemCtr,
			ProductType:            pType,
		}
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data": fiber.Map{
			"products":     productSummaries,
			"total":        totalMatching,
			"page":         page,
			"per_page":     perPage,
			"total_pages":  totalPages,
			"has_next":     page < totalPages,
			"has_prev":     page > 1,
			"type_counts":  typeCountsMap,
			"sort":         sortOption,
			"product_type": productType,
			"search":       search,
		},
	})
}

// GetGlobalAnalyticsOverview returns platform-wide aggregated metrics, top stores, audience breakdown, and live activity feed for superadmin.
func (h *AnalyticsHandler) GetGlobalAnalyticsOverview(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}

	user, _ := c.Locals("user").(*models.User)
	if user == nil || !user.IsPlatformStaff() {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses khusus platform staff / superadmin.",
		})
	}
	c.Set("Cache-Control", "private, no-store, no-cache, must-revalidate")
	c.Set("Pragma", "no-cache")

	period := strings.ToLower(strings.TrimSpace(c.Query("period", "7d")))
	days := 7
	if period == "30d" {
		days = 30
	} else if period == "90d" {
		days = 90
	} else {
		period = "7d"
	}

	nowUTC := time.Now().UTC()
	startDate := nowUTC.AddDate(0, 0, -(days - 1)).Format("2006-01-02")
	db := h.db

	if telemetrySvc := services.GetStoreTelemetryService(); telemetrySvc != nil {
		telemetrySvc.FlushNow()
	}

	// 1. Total Platform Telemetry Aggregates
	type aggResult struct {
		TotalViews          int64 `gorm:"column:total_views"`
		TotalUniqueVisitors int64 `gorm:"column:total_unique_visitors"`
		TotalProductViews   int64 `gorm:"column:total_product_views"`
		TotalBounces        int64 `gorm:"column:total_bounces"`
		TotalDirectWa       int64 `gorm:"column:total_direct_wa"`
		TotalMarketplace    int64 `gorm:"column:total_marketplace"`
		TotalRekber         int64 `gorm:"column:total_rekber"`
		TotalVideo          int64 `gorm:"column:total_video"`
		TotalActions        int64 `gorm:"column:total_actions"`
	}
	var agg aggResult
	_ = db.Model(&models.StoreDailyAnalytics{}).
		Where("date >= ?", startDate).
		Select(`
			COALESCE(SUM(CASE WHEN store_views < unique_visitors THEN unique_visitors ELSE store_views END), 0) as total_views,
			COALESCE(SUM(unique_visitors), 0) as total_unique_visitors,
			COALESCE(SUM(product_views), 0) as total_product_views,
			COALESCE(SUM(bounces), 0) as total_bounces,
			COALESCE(SUM(direct_wa_clicks), 0) as total_direct_wa,
			COALESCE(SUM(marketplace_clicks), 0) as total_marketplace,
			COALESCE(SUM(rekber_clicks), 0) as total_rekber,
			COALESCE(SUM(video_views), 0) as total_video,
			COALESCE(SUM(total_actions), 0) as total_actions
		`).Scan(&agg).Error
	if agg.TotalUniqueVisitors > agg.TotalViews {
		agg.TotalViews = agg.TotalUniqueVisitors
	}

	// Daily trends platform-wide
	type dailyTrendRow struct {
		Date           string `gorm:"column:date"`
		StoreViews     int    `gorm:"column:store_views"`
		UniqueVisitors int    `gorm:"column:unique_visitors"`
		TotalActions   int    `gorm:"column:total_actions"`
	}
	var trendRows []dailyTrendRow
	_ = db.Model(&models.StoreDailyAnalytics{}).
		Where("date >= ?", startDate).
		Select("date, COALESCE(SUM(CASE WHEN store_views < unique_visitors THEN unique_visitors ELSE store_views END), 0) as store_views, COALESCE(SUM(unique_visitors), 0) as unique_visitors, COALESCE(SUM(total_actions), 0) as total_actions").
		Group("date").
		Order("date ASC").
		Find(&trendRows).Error

	trendMap := make(map[string]dailyTrendRow)
	for _, tr := range trendRows {
		if tr.UniqueVisitors > tr.StoreViews {
			tr.StoreViews = tr.UniqueVisitors
		}
		trendMap[tr.Date] = tr
	}
	trends := make([]fiber.Map, 0, days)
	for i := days - 1; i >= 0; i-- {
		dt := nowUTC.AddDate(0, 0, -i).Format("2006-01-02")
		if rec, exists := trendMap[dt]; exists {
			trends = append(trends, fiber.Map{
				"date":            dt,
				"store_views":     rec.StoreViews,
				"unique_visitors": rec.UniqueVisitors,
				"total_actions":   rec.TotalActions,
			})
		} else {
			trends = append(trends, fiber.Map{
				"date":            dt,
				"store_views":     0,
				"unique_visitors": 0,
				"total_actions":   0,
			})
		}
	}

	// 2. Top Performing Stores by Traffic
	type topStoreRow struct {
		StoreID      uint   `gorm:"column:store_id" json:"store_id"`
		StoreSlug    string `gorm:"column:slug" json:"slug"`
		StoreTitle   string `gorm:"column:store_title" json:"store_title"`
		Views        int64  `gorm:"column:views" json:"views"`
		TotalActions int64  `gorm:"column:total_actions" json:"total_actions"`
	}
	topStores := make([]topStoreRow, 0)
	_ = db.Table("store_daily_analytics").
		Select("store_daily_analytics.store_id, stores.slug, stores.store_title, SUM(CASE WHEN store_daily_analytics.store_views < store_daily_analytics.unique_visitors THEN store_daily_analytics.unique_visitors ELSE store_daily_analytics.store_views END) as views, SUM(store_daily_analytics.total_actions) as total_actions").
		Joins("JOIN stores ON stores.id = store_daily_analytics.store_id").
		Where("store_daily_analytics.date >= ?", startDate).
		Group("store_daily_analytics.store_id, stores.slug, stores.store_title").
		Order("views DESC").
		Limit(10).
		Find(&topStores).Error

	// 3. Global Audience Dimensions (store_id = 0)
	devices, osList, browsers, locations, hourlyHeatmap, campaigns := fetchAudienceDimensionsReconciled(db, 0, startDate, int(agg.TotalViews))

	// 4. Real-time Live Global Visitors
	telemetrySvc := services.GetStoreTelemetryService()
	recentVisitors := make([]services.RecentVisitorDTO, 0)
	if telemetrySvc != nil {
		if rv := telemetrySvc.GetGlobalRecentVisitors(50); rv != nil {
			recentVisitors = rv
		}
	}

	bounceRate := 0.0
	bounceDenom := agg.TotalUniqueVisitors
	if bounceDenom <= 0 {
		bounceDenom = agg.TotalViews
	}
	if bounceDenom > 0 && agg.TotalBounces > 0 {
		bounceRate = math.Round(((float64(agg.TotalBounces)/float64(bounceDenom))*100.0)*100) / 100
		if bounceRate > 100.0 {
			bounceRate = 100.0
		}
	}
	conversionRate := 0.0
	if agg.TotalViews > 0 && agg.TotalActions > 0 {
		conversionRate = math.Round(((float64(agg.TotalActions)/float64(agg.TotalViews))*100.0)*100) / 100
		if conversionRate > 100.0 {
			conversionRate = 100.0
		}
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data": fiber.Map{
			"period":                period,
			"days":                  days,
			"total_views":           agg.TotalViews,
			"total_unique_visitors": agg.TotalUniqueVisitors,
			"total_product_views":   agg.TotalProductViews,
			"total_bounces":         agg.TotalBounces,
			"bounce_rate_percent":   bounceRate,
			"total_actions":         agg.TotalActions,
			"conversion_rate":       conversionRate,
			"channels": fiber.Map{
				"direct_wa":   agg.TotalDirectWa,
				"marketplace": agg.TotalMarketplace,
				"rekber":      agg.TotalRekber,
				"video":       agg.TotalVideo,
			},
			"trends":            trends,
			"top_stores":        topStores,
			"devices":           devices,
			"operating_systems": osList,
			"browsers":          browsers,
			"locations":         locations,
			"hourly_heatmap":    hourlyHeatmap,
			"campaigns":         campaigns,
			"recent_visitors":   recentVisitors,
		},
	})
}

// isMarketIntelAllowed checks whether the Market Intelligence feature toggle is active.
// Platform staff members (Admin/Superadmin) are always permitted to inspect the data.
func (h *AnalyticsHandler) isMarketIntelAllowed(c *fiber.Ctx) bool {
	if u, ok := c.Locals("user").(*models.User); ok && u != nil && u.IsPlatformStaff() {
		return true
	}
	var setting models.Setting
	if err := h.db.Where("key = ?", "market_intel_enabled").First(&setting).Error; err == nil {
		if setting.Value == "0" || strings.EqualFold(setting.Value, "false") {
			return false
		}
	}
	return true
}

// GetMarketIntelligenceSummary returns macro industry trends, channel metrics, and price benchmarks with zero PII.
func (h *AnalyticsHandler) GetMarketIntelligenceSummary(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	if !h.isMarketIntelAllowed(c) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Fitur Market Intelligence saat ini sedang dinonaktifkan oleh administrator.",
		})
	}
	c.Set("Cache-Control", "private, no-store")

	summary, err := services.GetMacroMarketSummary(h.db)
	if err != nil {
		log.Error().Err(err).Msg("analytics: gagal mengagregasi market intelligence")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mengagregasi data market intelligence.",
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data":    summary,
	})
}

func (h *AnalyticsHandler) recordMarketIntelExportAudit(c *fiber.Ctx, format string) {
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil || h.db == nil {
		return
	}
	actorRole := "merchant"
	if user.IsPlatformStaff() {
		actorRole = strings.TrimSpace(string(user.PlatformRole))
		if actorRole == "" {
			actorRole = "superadmin"
		}
	}
	var storeIDPtr *uint
	if store, ok := c.Locals("store").(*models.Store); ok && store != nil && store.ID > 0 {
		id := store.ID
		storeIDPtr = &id
	} else if sVal, ok := c.Locals("store").(models.Store); ok && sVal.ID > 0 {
		id := sVal.ID
		storeIDPtr = &id
	}
	uID := user.ID
	services.RecordActivity(services.RecordActivityParams{
		DB:          h.db,
		StoreID:     storeIDPtr,
		UserID:      &uID,
		ActorRole:   actorRole,
		ActorName:   user.Name,
		ActorEmail:  user.Email,
		Action:      "market_intel_exported",
		Category:    "market_intel",
		EntityType:  "market_intelligence",
		Description: fmt.Sprintf("Mengekspor dataset Riset Pasar B2B format '%s'", format),
		IPAddress:   c.IP(),
		UserAgent:   c.Get("User-Agent"),
	})
}

// ExportMarketIntelligenceData streams an anonymized CSV or JSON export of market trends.
func (h *AnalyticsHandler) ExportMarketIntelligenceData(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	if !h.isMarketIntelAllowed(c) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Fitur Market Intelligence saat ini sedang dinonaktifkan oleh administrator.",
		})
	}
	format := strings.ToLower(strings.TrimSpace(c.Query("format", "csv")))
	if format != "csv" && format != "json" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format ekspor tidak didukung. Gunakan csv atau json.",
		})
	}

	dateStamp := services.AnalyticsNow().Format("20060102")
	c.Set("Cache-Control", "no-store, no-cache, must-revalidate")
	c.Set("Pragma", "no-cache")
	c.Set("X-Content-Type-Options", "nosniff")

	if format == "json" {
		summary, err := services.GetMacroMarketSummary(h.db)
		if err != nil {
			log.Error().Err(err).Msg("analytics: gagal mengekspor market intelligence")
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal mengekspor data.",
			})
		}
		h.recordMarketIntelExportAudit(c, "json")
		filename := fmt.Sprintf("catavor-market-intelligence-%s.json", dateStamp)
		c.Set("Content-Disposition", fmt.Sprintf("attachment; filename=%q", filename))
		return c.JSON(summary)
	}

	csvData, err := services.GenerateMarketIntelligenceCSV(h.db)
	if err != nil {
		log.Error().Err(err).Msg("analytics: gagal membuat berkas CSV")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal membuat berkas CSV.",
		})
	}

	h.recordMarketIntelExportAudit(c, "csv")
	filename := fmt.Sprintf("catavor-market-intelligence-%s.csv", dateStamp)
	c.Set("Content-Type", "text/csv; charset=utf-8")
	c.Set("Content-Disposition", fmt.Sprintf("attachment; filename=%q", filename))
	return c.Send(csvData)
}

type TrackSearchRequest struct {
	Keyword      string `json:"keyword"`
	StoreSlug    string `json:"store_slug"`
	CategorySlug string `json:"category_slug"`
	ProductType  string `json:"product_type"`
	ResultCount  int    `json:"result_count"`
	IsZeroResult bool   `json:"is_zero_result"`
	City         string `json:"city"`
	SessionID    string `json:"session_id"`
	HpCheck      string `json:"_hp_check"`
}

// TrackSearchEvent handles public non-blocking ingestion of search keywords & zero-result demand gaps.
func (h *AnalyticsHandler) TrackSearchEvent(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{"success": false})
	}
	var req TrackSearchRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "message": "Payload search tidak valid."})
	}
	if strings.TrimSpace(req.HpCheck) != "" {
		return c.JSON(fiber.Map{"success": true, "message": "Search tercatat."})
	}
	ua := c.Get("User-Agent")
	if isBotOrCrawler(ua) {
		return c.JSON(fiber.Map{"success": true, "message": "Search tercatat."})
	}

	kw := strings.TrimSpace(req.Keyword)
	if !services.IsValidSearchKeyword(kw) {
		return c.JSON(fiber.Map{"success": true, "message": "Search diabaikan."})
	}

	cleanKw := services.CleanSearchKeyword(kw)
	if cleanKw == "" {
		return c.JSON(fiber.Map{"success": true, "message": "Search diabaikan."})
	}

	storeSlug := strings.TrimSpace(req.StoreSlug)
	if len(storeSlug) > 100 {
		storeSlug = storeSlug[:100]
	}
	catSlug := strings.Map(func(r rune) rune {
		if r == '\r' || r == '\n' || r == '\t' || r == '<' || r == '>' {
			return ' '
		}
		return r
	}, strings.TrimSpace(req.CategorySlug))
	catSlug = strings.Join(strings.Fields(catSlug), " ")
	if runes := []rune(catSlug); len(runes) > 100 {
		catSlug = strings.TrimSpace(string(runes[:100]))
	}
	pType := strings.ToLower(strings.TrimSpace(req.ProductType))
	switch pType {
	case "all", "physical", "food", "digital", "service", "plant", "fauna", "property", "automotive":
	default:
		pType = "all"
	}

	// Cache session search intent for server-side search-to-click attribution
	rawSessID := strings.TrimSpace(req.SessionID)
	if rawSessID == "" {
		rawSessID = c.Get("X-Session-ID")
	}
	sessID := sanitizePublicSessionID(rawSessID)
	globalSessionSearchCache.put(c.IP(), sessID, cleanKw, pType)

	// Sliding-window keyword deduplication per IP + SessionID (CGNAT resilience) + Store + Keyword (TTL 60s)
	// Prevents repeated enter-pressing and random session_id rotation from inflating search analytics.
	baseSearchKey := fmt.Sprintf("search:%s:%s:%s", c.IP(), strings.ToLower(storeSlug), cleanKw)
	dedupKey := fmt.Sprintf("search:%s:%s:%s:%s", c.IP(), sessID, strings.ToLower(storeSlug), cleanKw)
	if telemetryDedup.isDuplicate(dedupKey, 60) || (sessID != "" && telemetryDedup.exceedSessionBurst(baseSearchKey, 60, 8)) {
		return c.Status(fiber.StatusAccepted).JSON(fiber.Map{
			"success": true,
			"message": "Search telemetry deduplicated.",
		})
	}

	svc := services.GetSearchTelemetryService()
	if svc == nil {
		return c.JSON(fiber.Map{"success": true, "message": "Search service offline."})
	}

	var storeID *uint
	if storeSlug != "" {
		if sid, err := globalStoreSlugCache.getOrFetch(storeSlug, h.db); err == nil && sid > 0 {
			storeID = &sid
		}
	}

	city := strings.Map(func(r rune) rune {
		if r == '\r' || r == '\n' || r == '\t' || r == '<' || r == '>' {
			return ' '
		}
		return r
	}, strings.TrimSpace(req.City))
	city = strings.Join(strings.Fields(city), " ")
	if runes := []rune(city); len(runes) > 60 {
		city = strings.TrimSpace(string(runes[:60]))
	}
	if city == "" {
		city = "Indonesia"
	}

	resCount := req.ResultCount
	if resCount < 0 {
		resCount = 0
	}

	event := models.SearchAnalytics{
		StoreID:      storeID,
		StoreSlug:    storeSlug,
		Keyword:      kw,
		CategorySlug: catSlug,
		ProductType:  pType,
		City:         city,
		ResultCount:  resCount,
		IsZeroResult: req.IsZeroResult || resCount == 0,
		Date:         time.Now().UTC().Format("2006-01-02"),
		CreatedAt:    time.Now().UTC(),
	}

	svc.EnqueueSearchEvent(event)
	return c.Status(fiber.StatusAccepted).JSON(fiber.Map{
		"success": true,
		"message": "Search telemetry queued.",
	})
}

type TrendingItem struct {
	Keyword      string  `json:"keyword"`
	ProductType  string  `json:"product_type"`
	SearchVolume int64   `json:"search_volume"`
	ZeroCount    int64   `json:"zero_count"`
	CTR          float64 `json:"ctr"`
}

type GapItem struct {
	Keyword         string `json:"keyword"`
	ProductType     string `json:"product_type"`
	ZeroResultCount int64  `json:"zero_result_count"`
	TotalSearches   int64  `json:"total_searches"`
}

type marketIntelListCache struct {
	mu           sync.RWMutex
	trendingData []TrendingItem
	trendingAt   int64
	gapsData     []GapItem
	gapsAt       int64
}

var globalMarketListCache = &marketIntelListCache{}

// InvalidateMarketListCache clears cached trending keywords and demand gaps so fresh queries reflect new data.
func InvalidateMarketListCache() {
	globalMarketListCache.mu.Lock()
	globalMarketListCache.trendingData = nil
	globalMarketListCache.trendingAt = 0
	globalMarketListCache.gapsData = nil
	globalMarketListCache.gapsAt = 0
	globalMarketListCache.mu.Unlock()
}

// GetTrendingKeywords returns top trending search keywords across the ecosystem with Zero PII.
func (h *AnalyticsHandler) GetTrendingKeywords(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{"success": false})
	}
	if !h.isMarketIntelAllowed(c) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Fitur Market Intelligence saat ini sedang dinonaktifkan oleh administrator.",
		})
	}
	c.Set("Cache-Control", "private, no-store")

	now := time.Now().Unix()
	globalMarketListCache.mu.RLock()
	if globalMarketListCache.trendingData != nil && (now-globalMarketListCache.trendingAt) < 180 {
		cached := globalMarketListCache.trendingData
		globalMarketListCache.mu.RUnlock()
		return c.JSON(fiber.Map{
			"success": true,
			"data":    cached,
		})
	}
	globalMarketListCache.mu.RUnlock()

	results := make([]TrendingItem, 0)
	// Try daily rollups first (30 days UTC window)
	startDate := time.Now().UTC().AddDate(0, 0, -30).Format("2006-01-02")
	if err := h.db.Raw(`
		SELECT 
			keyword,
			COALESCE(NULLIF(product_type, ''), 'all') as product_type,
			SUM(search_volume) as search_volume,
			SUM(zero_result_count) as zero_count,
			CASE WHEN SUM(search_volume) > 0 THEN
				CASE WHEN (CAST(SUM(clicked_product_count) AS DOUBLE PRECISION) / CAST(SUM(search_volume) AS DOUBLE PRECISION)) * 100.0 > 100.0
				THEN 100.0
				ELSE (CAST(SUM(clicked_product_count) AS DOUBLE PRECISION) / CAST(SUM(search_volume) AS DOUBLE PRECISION)) * 100.0
				END
			ELSE 0 END as ctr
		FROM search_daily_rollups
		WHERE date >= ?
		GROUP BY keyword, COALESCE(NULLIF(product_type, ''), 'all')
		ORDER BY search_volume DESC
		LIMIT 25
	`, startDate).Scan(&results).Error; err != nil {
		log.Warn().Err(err).Str("section", "trending_keywords_rollup").Msg("MarketIntel list query error")
	}

	// Fallback to raw search_analytics if rollups are not yet populated
	if len(results) == 0 {
		if err := h.db.Raw(`
			SELECT 
				clean_keyword as keyword,
				COALESCE(NULLIF(product_type, ''), 'all') as product_type,
				COUNT(*) as search_volume,
				SUM(CASE WHEN is_zero_result THEN 1 ELSE 0 END) as zero_count,
				0 as ctr
			FROM search_analytics
			WHERE date >= ?
			GROUP BY clean_keyword, COALESCE(NULLIF(product_type, ''), 'all')
			ORDER BY search_volume DESC
			LIMIT 25
		`, startDate).Scan(&results).Error; err != nil {
			log.Warn().Err(err).Str("section", "trending_keywords_raw").Msg("MarketIntel list query error")
		}
	}

	for i := range results {
		results[i].CTR = math.Round(results[i].CTR*100) / 100
		if results[i].CTR > 100.0 {
			results[i].CTR = 100.0
		} else if results[i].CTR < 0 {
			results[i].CTR = 0
		}
	}
	if results == nil {
		results = make([]TrendingItem, 0)
	}

	globalMarketListCache.mu.Lock()
	globalMarketListCache.trendingData = results
	globalMarketListCache.trendingAt = now
	globalMarketListCache.mu.Unlock()

	return c.JSON(fiber.Map{
		"success": true,
		"data":    results,
	})
}

// GetDemandGaps returns keywords with high searches but zero results (unmet market demand).
func (h *AnalyticsHandler) GetDemandGaps(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{"success": false})
	}
	if !h.isMarketIntelAllowed(c) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Fitur Market Intelligence saat ini sedang dinonaktifkan oleh administrator.",
		})
	}
	c.Set("Cache-Control", "private, no-store")

	now := time.Now().Unix()
	globalMarketListCache.mu.RLock()
	if globalMarketListCache.gapsData != nil && (now-globalMarketListCache.gapsAt) < 180 {
		cached := globalMarketListCache.gapsData
		globalMarketListCache.mu.RUnlock()
		return c.JSON(fiber.Map{
			"success": true,
			"data":    cached,
		})
	}
	globalMarketListCache.mu.RUnlock()

	gaps := make([]GapItem, 0)
	startDate := time.Now().UTC().AddDate(0, 0, -30).Format("2006-01-02")

	// Read from search_daily_rollups first (consistent with GetMacroMarketSummary and GetTrendingKeywords)
	if err := h.db.Raw(`
		SELECT 
			keyword,
			COALESCE(NULLIF(product_type, ''), 'all') as product_type,
			SUM(zero_result_count) as zero_result_count,
			SUM(search_volume) as total_searches
		FROM search_daily_rollups
		WHERE date >= ?
		GROUP BY keyword, COALESCE(NULLIF(product_type, ''), 'all')
		HAVING SUM(zero_result_count) > 0
		ORDER BY zero_result_count DESC
		LIMIT 20
	`, startDate).Scan(&gaps).Error; err != nil {
		log.Warn().Err(err).Str("section", "demand_gaps_rollup").Msg("MarketIntel list query error")
	}

	if len(gaps) == 0 {
		if err := h.db.Raw(`
			SELECT 
				clean_keyword as keyword,
				COALESCE(NULLIF(product_type, ''), 'all') as product_type,
				SUM(CASE WHEN is_zero_result THEN 1 ELSE 0 END) as zero_result_count,
				COUNT(*) as total_searches
			FROM search_analytics
			WHERE date >= ?
			GROUP BY clean_keyword, COALESCE(NULLIF(product_type, ''), 'all')
			HAVING SUM(CASE WHEN is_zero_result THEN 1 ELSE 0 END) > 0
			ORDER BY zero_result_count DESC
			LIMIT 20
		`, startDate).Scan(&gaps).Error; err != nil {
			log.Warn().Err(err).Str("section", "demand_gaps_raw").Msg("MarketIntel list query error")
		}
	}

	if gaps == nil {
		gaps = make([]GapItem, 0)
	}

	globalMarketListCache.mu.Lock()
	globalMarketListCache.gapsData = gaps
	globalMarketListCache.gapsAt = now
	globalMarketListCache.mu.Unlock()

	return c.JSON(fiber.Map{
		"success": true,
		"data":    gaps,
	})
}

// GetCategoryPriceBenchmarks returns statistical price distributions with K-Anonymity (>= 3 unique stores).
func (h *AnalyticsHandler) GetCategoryPriceBenchmarks(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{"success": false})
	}
	if !h.isMarketIntelAllowed(c) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Fitur Market Intelligence saat ini sedang dinonaktifkan oleh administrator.",
		})
	}
	c.Set("Cache-Control", "private, no-store")

	summary, err := services.GetMacroMarketSummary(h.db)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"success": false, "message": "Gagal menghitung benchmark harga."})
	}

	benchmarks := summary.PriceBenchmarks
	if benchmarks == nil {
		benchmarks = make([]services.CategoryPriceBenchmark, 0)
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data":    benchmarks,
	})
}

// ExportStoreAnalytics streams modular, Excel-compatible CSV reports or a full ZIP package of the store's performance metrics.
// Supports periods ('7d', '30d', '90d', 'all') and report types ('daily', 'products', 'traffic_sources', 'audience', 'hourly', 'package').
func (h *AnalyticsHandler) ExportStoreAnalytics(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var store *models.Store
	if s, ok := c.Locals("store").(*models.Store); ok {
		store = s
	} else if sVal, ok := c.Locals("store").(models.Store); ok {
		store = &sVal
	}

	if store == nil {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses toko tidak valid.",
		})
	}

	user, _ := c.Locals("user").(*models.User)
	isStaff := user != nil && user.IsPlatformStaff()
	if isStaff && !canStaffInspectTenantStore(h.db, user, store) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "FORBIDDEN_PERMISSION",
			"message": "Akses Ditolak: Anda tidak memiliki izin audit/kepatuhan untuk mengekspor analitik toko ini.",
		})
	}
	if !isStaff && (store.DormancyStatus == "suspended" || store.IsSuspended || store.DormancyStatus == "banned" || store.IsBlacklisted) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "STORE_SUSPENDED",
			"message": "Ekspor analitik dinonaktifkan sementara karena operasional profil katalog sedang dibekukan.",
		})
	}

	// 1. Flush any pending in-memory telemetry buffers to guarantee zero data drift
	telemetrySvc := services.GetStoreTelemetryService()
	if telemetrySvc != nil {
		telemetrySvc.FlushNow()
	}

	period := strings.ToLower(strings.TrimSpace(c.Query("period", "30d")))
	reportType := strings.ToLower(strings.TrimSpace(c.Query("type", "package")))
	if reportType == "" || reportType == "full" {
		reportType = "package"
	}

	filter := services.ProductExportFilter{
		ProductType: strings.TrimSpace(strings.ToLower(c.Query("product_type", c.Query("type_filter", "")))),
		Search:      strings.TrimSpace(c.Query("search", c.Query("q", ""))),
		Sort:        strings.TrimSpace(strings.ToLower(c.Query("sort", "views"))),
	}

	filename, contentType := services.GetAnalyticsExportMetadata(store, reportType, period)

	// 2. Log audit activity asynchronously (Zero impact on request latency)
	if user != nil {
		actorRole := "merchant"
		if user.IsPlatformStaff() {
			actorRole = string(user.PlatformRole)
		}
		sID := store.ID
		uID := user.ID
		uName := user.Name
		uEmail := user.Email
		ip := strings.Clone(c.IP())
		ua := strings.Clone(c.Get("User-Agent"))
		repTypeCopy := strings.Clone(reportType)
		periodCopy := strings.Clone(period)
		services.SafeGo("analytics_export_audit", func() {
			services.RecordActivity(services.RecordActivityParams{
				DB:          h.db,
				StoreID:     &sID,
				UserID:      &uID,
				ActorRole:   actorRole,
				ActorName:   uName,
				ActorEmail:  uEmail,
				Action:      "analytics.export_data",
				Category:    "analytics",
				EntityType:  "store",
				EntityID:    &sID,
				Description: fmt.Sprintf("Mengekspor data analitika tipe '%s' periode '%s'", repTypeCopy, periodCopy),
				IPAddress:   ip,
				UserAgent:   ua,
			})
		})
	}

	// 3. Set streaming headers (quoted filename against Content-Disposition parameter injection)
	c.Set("Content-Type", contentType)
	c.Set("Content-Disposition", fmt.Sprintf("attachment; filename=%q", filename))
	c.Set("Cache-Control", "no-store, no-cache, must-revalidate")
	c.Set("Pragma", "no-cache")

	// 4. Stream response via Fiber SetBodyStreamWriter (Constant O(1) Memory, Anti-OOM)
	c.Context().SetBodyStreamWriter(func(w *bufio.Writer) {
		defer func() {
			if r := recover(); r != nil {
				log.Error().Interface("recover", r).Msg("Recovered from analytics export stream panic")
				services.NotifyTelegramSystemError("panic:analytics_export", fmt.Sprintf("Store #%d (%s): %v", store.ID, reportType, r))
			}
		}()

		_, _, err := services.ExecuteAnalyticsExport(w, store, reportType, period, filter, h.db)
		if err != nil {
			log.Error().Err(err).Uint("store_id", store.ID).Str("type", reportType).Msg("Error streaming analytics export")
			services.NotifyTelegramSystemError("analytics_export", fmt.Sprintf("Store #%d (%s): %s", store.ID, reportType, err.Error()))
		}
		_ = w.Flush()
	})

	return nil
}

func titleizeWords(raw string) string {
	words := strings.Fields(raw)
	for i, w := range words {
		if len(w) > 0 {
			words[i] = strings.ToUpper(w[:1]) + strings.ToLower(w[1:])
		}
	}
	return strings.Join(words, " ")
}
