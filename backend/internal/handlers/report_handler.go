package handlers

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/url"
	"strconv"
	"strings"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"github.com/rs/zerolog/log"
	"gorm.io/gorm"
)

type ReportHandler struct {
	db  *gorm.DB
	cfg *config.Config
}

func NewReportHandler(db *gorm.DB, opts ...interface{}) *ReportHandler {
	h := &ReportHandler{db: db}
	for _, opt := range opts {
		if cfg, ok := opt.(*config.Config); ok {
			h.cfg = cfg
		}
	}
	return h
}

type CreateReportRequest struct {
	TargetType     string `json:"target_type"`          // 'catalog' or 'item'
	StoreID        uint   `json:"store_id"`             // Store ID
	StoreSlug      string `json:"store_slug"`           // Store Slug
	StoreTitle     string `json:"store_title"`          // Store Title snapshot
	ProductID      *uint  `json:"product_id"`           // Universal Product ID
	FaunaID        *uint  `json:"fauna_id"`             // Optional Legacy Fauna/Item ID
	ItemName       string `json:"item_name"`            // Optional Item Name snapshot
	ReasonCategory string `json:"reason_category"`      // Violation category ID
	ReasonLabel    string `json:"reason_label"`         // Human-readable violation title
	Description    string `json:"description"`          // Additional user notes
	ReporterEmail  string `json:"reporter_email"`       // Optional reporter email
	WebsiteHP      string `json:"website_hp,omitempty"` // Anti-bot honeypot
}

// GenerateReportNumber generates a unique, human-readable ticket reference e.g. RPT-20260829-AB12C
func GenerateReportNumber() string {
	nowWIB := services.NowWIB()
	b := make([]byte, 3)
	_, _ = rand.Read(b)
	randHex := strings.ToUpper(hex.EncodeToString(b))
	return fmt.Sprintf("RPT-%s-%s", nowWIB.Format("20060102"), randHex)
}

// InvalidateReportMetricsCache purges cached moderation counts in Redis on new reports or status updates
func InvalidateReportMetricsCache() {
	database.InvalidateReportMetricsCache(context.Background())
}

// GetReportMetrics retrieves aggregated report counts, utilizing Redis cache with graceful DB fallback
func GetReportMetrics(db *gorm.DB) map[string]int64 {
	if db == nil {
		return map[string]int64{
			"pending":       0,
			"investigating": 0,
			"re_review":     0,
			"action_taken":  0,
			"banned":        0,
			"dismissed":     0,
			"resolved":      0,
			"item_count":    0,
			"catalog_count": 0,
			"total":         0,
		}
	}
	ctx := context.Background()
	cacheKey := "catavor:reports:metrics"

	// 1. Try Redis cache (require new item_count/catalog_count keys so stale caches refresh cleanly)
	if database.IsRedisAvailable() && database.RedisClient != nil {
		val, err := database.RedisClient.Get(ctx, cacheKey).Result()
		if err == nil && val != "" {
			var cached map[string]int64
			if err := json.Unmarshal([]byte(val), &cached); err == nil {
				if _, hasItem := cached["item_count"]; hasItem {
					if _, hasCat := cached["catalog_count"]; hasCat {
						return cached
					}
				}
			}
		}
	}

	// 2. Direct DB Aggregation fallback
	var pendingCount, investigatingCount, reReviewCount, actionCount, bannedCount, dismissedCount, resolvedCount, totalCount int64
	var itemCount, catalogCount int64
	db.Model(&models.Report{}).Where("status = ?", "pending").Count(&pendingCount)
	db.Model(&models.Report{}).Where("status = ?", "investigating").Count(&investigatingCount)
	db.Model(&models.Report{}).Where("status = ?", "re_review").Count(&reReviewCount)
	db.Model(&models.Report{}).Where("status = ? AND COALESCE(action_taken, '') NOT IN ('catalog_banned', 'account_banned')", "action_taken").Count(&actionCount)
	db.Model(&models.Report{}).Where("status = ? OR action_taken IN ('catalog_banned', 'account_banned')", "banned").Count(&bannedCount)
	db.Model(&models.Report{}).Where("status = ?", "dismissed").Count(&dismissedCount)
	db.Model(&models.Report{}).Where("status = ?", "resolved").Count(&resolvedCount)
	db.Model(&models.Report{}).Where("target_type NOT IN ?", []string{"catalog", "store"}).Count(&itemCount)
	db.Model(&models.Report{}).Where("target_type IN ?", []string{"catalog", "store"}).Count(&catalogCount)
	db.Model(&models.Report{}).Count(&totalCount)

	metrics := map[string]int64{
		"pending":       pendingCount,
		"investigating": investigatingCount,
		"re_review":     reReviewCount,
		"action_taken":  actionCount,
		"banned":        bannedCount,
		"dismissed":     dismissedCount,
		"resolved":      resolvedCount,
		"item_count":    itemCount,
		"catalog_count": catalogCount,
		"total":         totalCount,
	}

	// 3. Save to Redis Cache (60s TTL)
	if database.IsRedisAvailable() && database.RedisClient != nil {
		if bytes, err := json.Marshal(metrics); err == nil {
			_ = database.RedisClient.Set(ctx, cacheKey, string(bytes), 60*time.Second).Err()
		}
	}

	return metrics
}

func isValidReportStatus(s string) bool {
	switch s {
	case "pending", "investigating", "re_review", "action_taken", "resolved", "rejected", "dismissed", "banned":
		return true
	default:
		return false
	}
}

func isValidModerationAction(a string) bool {
	switch a {
	case "none", "warning_issued", "item_needs_fix", "item_locked", "item_hidden", "item_banned", "item_restored", "catalog_suspended", "catalog_banned", "account_banned", "catalog_reactivated":
		return true
	default:
		return false
	}
}

func isEnforcementAction(a string) bool {
	switch a {
	case "warning_issued", "item_needs_fix", "item_locked", "item_hidden", "item_banned", "catalog_suspended", "catalog_banned", "account_banned":
		return true
	default:
		return false
	}
}

func truncateRunes(s string, max int) string {
	s = strings.TrimSpace(s)
	if max <= 0 || s == "" {
		return ""
	}
	r := []rune(s)
	if len(r) <= max {
		return s
	}
	if max <= 3 {
		return string(r[:max])
	}
	return string(r[:max-3]) + "..."
}

// buildBoundedModerationActionURL constructs a navigation action_url guaranteed to fit
// within VARCHAR(512) (capped at 480 bytes) by omitting admin_notes and bounding optional labels.
func buildBoundedModerationActionURL(basePath string, entries ...[2]string) string {
	const maxURLLen = 480
	q := url.Values{}
	for _, pair := range entries {
		k := pair[0]
		v := strings.TrimSpace(pair[1])
		if v == "" || k == "notes" {
			continue
		}
		if k == "target_name" || k == "reason" {
			v = truncateRunes(v, 80)
		} else if k == "item_type" {
			v = truncateRunes(v, 48)
		}
		q.Set(k, v)
	}

	build := func() string {
		enc := q.Encode()
		if enc == "" {
			return basePath
		}
		return basePath + "?" + enc
	}

	res := build()
	if len(res) <= maxURLLen {
		return res
	}

	// Trim lowest-priority display metadata first so routing keys (action, report, item, edit) remain intact
	for _, dropKey := range []string{"target_name", "reason", "item_type", "target_type"} {
		q.Del(dropKey)
		res = build()
		if len(res) <= maxURLLen {
			return res
		}
	}

	if len(basePath) > maxURLLen {
		return basePath[:maxURLLen]
	}
	return res
}

func applyModerationFaunasTableUpdate(tx *gorm.DB, productID uint, storeID uint, updates map[string]interface{}) error {
	if tx == nil || productID == 0 || !tx.Migrator().HasTable("faunas") {
		return nil
	}
	q := tx.Table("faunas").Where("id = ?", productID)
	if storeID > 0 {
		q = q.Where("store_id = ?", storeID)
	}
	return q.Updates(updates).Error
}

// CreateReport handles public submission of a Catalog or Item violation report with Anti-Spam deduplication
func (h *ReportHandler) CreateReport(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var req CreateReportRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data laporan tidak valid.",
		})
	}

	// Security Defense: Anti-bot honeypot check
	if security.IsBotHoneypotTriggered(req.WebsiteHP) {
		return c.JSON(fiber.Map{
			"success": true,
			"message": "Laporan berhasil diterima dan akan ditinjau oleh tim kepatuhan kami.",
			"data": fiber.Map{
				"report_number": GenerateReportNumber(),
			},
		})
	}

	// 1. Validate Target Type ('catalog' or 'item')
	req.TargetType = strings.ToLower(strings.TrimSpace(req.TargetType))
	if req.TargetType != "catalog" && req.TargetType != "item" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Jenis pelaporan harus berupa 'catalog' atau 'item'.",
		})
	}

	// 2. Validate Reason
	req.ReasonCategory = security.SanitizePlainText(req.ReasonCategory, 100)
	req.ReasonLabel = security.SanitizePlainText(req.ReasonLabel, 255)
	if req.ReasonCategory == "" || req.ReasonLabel == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Alasan pelaporan wajib dipilih.",
		})
	}

	// 3. Resolve & Verify Store
	var store models.Store
	if req.StoreID > 0 {
		if err := h.db.First(&store, req.StoreID).Error; err != nil {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success": false,
				"message": "Katalog yang dilaporkan tidak ditemukan.",
			})
		}
	} else if req.StoreSlug != "" {
		sanitizedSlug := security.SanitizeSlug(req.StoreSlug)
		if err := h.db.Where("slug = ?", sanitizedSlug).First(&store).Error; err != nil {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success": false,
				"message": "Katalog dengan slug tersebut tidak ditemukan.",
			})
		}
	} else {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "ID atau slug katalog wajib disertakan.",
		})
	}

	// 3b. Block self-reporting when requester is authenticated as store owner
	effectiveCfg := h.cfg
	if effectiveCfg == nil {
		effectiveCfg = config.AppConfig
	}
	if claims := middleware.ExtractVerifiedOptionalClaims(c, h.db, effectiveCfg); claims != nil && claims.UserID > 0 {
		if store.UserID == claims.UserID {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"code":    "SELF_REPORT_FORBIDDEN",
				"message": "Anda tidak dapat melaporkan profil katalog atau item milik Anda sendiri.",
			})
		}
	}

	// 4. Resolve & Verify Product/Item if TargetType == 'item'
	var product *models.Product
	var itemName string
	if req.TargetType == "item" {
		targetItemID := req.ProductID
		if targetItemID == nil || *targetItemID == 0 {
			targetItemID = req.FaunaID
		}
		if targetItemID == nil || *targetItemID == 0 {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"code":    "ITEM_ID_REQUIRED",
				"message": "ID item katalog wajib disertakan untuk melaporkan item.",
			})
		}
		var p models.Product
		if err := h.db.Where("id = ? AND store_id = ?", *targetItemID, store.ID).First(&p).Error; err != nil {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success": false,
				"code":    "ITEM_NOT_FOUND",
				"message": "Item katalog yang dilaporkan tidak ditemukan pada katalog tersebut.",
			})
		}
		product = &p
		itemName = p.Name
		if itemName == "" && req.ItemName != "" {
			itemName = security.SanitizePlainText(req.ItemName, 255)
		}
		if itemName == "" {
			itemName = "Item Produk"
		}
	}

	// 5. Sanitize Description & Email
	description := security.SanitizeRichText(req.Description, 5000)
	reporterEmail := strings.TrimSpace(req.ReporterEmail)
	if reporterEmail != "" {
		if !security.ValidateEmail(reporterEmail) {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Format alamat email pelapor tidak valid.",
			})
		}
	}

	// 6. Capture Client Metadata
	// N-15: pakai c.IP() saja. Membaca X-Forwarded-For mentah di sini
	// mengabaikan EnableTrustedProxyCheck di Fiber, sehingga header itu bisa
	// dipakai untuk memalsukan IP dan melewati dedup/anti-spam di bawah.
	// c.IP() sudah menormalkan header hanya bila peer-nya proxy terpercaya.
	clientIP := c.IP()
	userAgent := c.Get("User-Agent")

	targetDisplayName := store.StoreTitle
	if req.TargetType == "item" && itemName != "" {
		targetDisplayName = itemName
	}

	// 7. Anti-Spam & Deduplication Guard: Check recent active report from same IP / Email within 24h
	var existingActiveCount int64
	checkQ := h.db.Model(&models.Report{}).
		Where("store_id = ? AND status IN ('pending', 'investigating', 're_review')", store.ID).
		Where("created_at >= ?", time.Now().UTC().Add(-24*time.Hour))

	if req.TargetType == "item" {
		if product != nil {
			checkQ = checkQ.Where("target_type = 'item' AND (product_id = ? OR fauna_id = ?)", product.ID, product.ID)
		} else {
			checkQ = checkQ.Where("target_type = 'item' AND item_name = ?", itemName)
		}
	} else {
		checkQ = checkQ.Where("target_type = 'catalog'")
	}

	if reporterEmail != "" {
		checkQ = checkQ.Where("(reporter_ip = ? OR reporter_email = ?)", clientIP, reporterEmail)
	} else {
		checkQ = checkQ.Where("reporter_ip = ?", clientIP)
	}

	checkQ.Count(&existingActiveCount)
	if existingActiveCount > 0 {
		return c.Status(fiber.StatusOK).JSON(fiber.Map{
			"success":   true,
			"message":   fmt.Sprintf("Laporan Anda untuk \"%s\" sudah tercatat di sistem kami sebelumnya dan sedang dalam antrean peninjauan tim kepatuhan. Terima kasih atas partisipasi Anda menjaga ekosistem Catavor.", targetDisplayName),
			"duplicate": true,
		})
	}

	// 8. Generate Ticket Number & Store Report Record
	reportNumber := GenerateReportNumber()
	report := models.Report{
		ReportNumber:      reportNumber,
		TargetType:        req.TargetType,
		StoreID:           store.ID,
		StoreSlug:         store.Slug,
		StoreTitle:        store.StoreTitle,
		ReasonCategory:    req.ReasonCategory,
		ReasonLabel:       req.ReasonLabel,
		Description:       description,
		ReporterEmail:     reporterEmail,
		ReporterIP:        clientIP,
		ReporterUserAgent: userAgent,
		Status:            "pending",
		ActionTaken:       "none",
	}

	if product != nil {
		report.ProductID = &product.ID
		report.FaunaID = &product.ID
		report.ItemName = itemName
		report.ItemType = product.ProductType
	} else if req.TargetType == "item" && itemName != "" {
		report.ItemName = itemName
	}

	if err := h.db.Create(&report).Error; err != nil {
		log.Error().Err(err).Msg("Failed to store violation report in database")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menyimpan laporan. Silakan coba beberapa saat lagi.",
		})
	}

	// Purge Redis Metrics Cache so dashboard count immediately increases
	InvalidateReportMetricsCache()

	var totalForTarget int64
	countQ := h.db.Model(&models.Report{}).Where("store_id = ? AND target_type = ?", report.StoreID, report.TargetType)
	if report.ProductID != nil {
		countQ = countQ.Where("product_id = ?", *report.ProductID)
	}
	countQ.Count(&totalForTarget)
	services.NotifyTelegramReportCreated(&report, totalForTarget)

	services.RecordActivity(services.RecordActivityParams{
		DB:          h.db,
		StoreID:     nil,
		ActorRole:   "public",
		ActorName:   "Pelapor Publik",
		Action:      "report.submitted",
		Category:    "moderation",
		EntityType:  "report",
		EntityID:    &report.ID,
		EntityTitle: report.ReportNumber,
		Description: fmt.Sprintf("Laporan %s #%s diterima terhadap '%s' (%s).", report.TargetType, report.ReportNumber, report.StoreTitle, report.ReasonLabel),
		Changes: map[string]interface{}{
			"store_id":        report.StoreID,
			"store_slug":      report.StoreSlug,
			"target_type":     report.TargetType,
			"reason_category": report.ReasonCategory,
		},
		IPAddress: clientIP,
		UserAgent: userAgent,
	})

	notifTargetLabel := report.StoreTitle
	if report.TargetType == "item" && report.ItemName != "" {
		notifTargetLabel = fmt.Sprintf("%s (%s)", report.ItemName, report.StoreTitle)
	}
	_, _ = services.CreatePlatformSystemNotification(h.db, models.Notification{
		ID:             fmt.Sprintf("notif_admin_report_%d", report.ID),
		Title:          fmt.Sprintf("Laporan Baru #%s", report.ReportNumber),
		Category:       "MODERASI",
		Message:        fmt.Sprintf("Laporan pelanggaran baru terhadap %s: %s.", notifTargetLabel, report.ReasonLabel),
		Type:           "warning",
		ActionEnabled:  true,
		ActionType:     "navigate",
		LinkSubTab:     "reports",
		ActionLabel:    "Tinjau Laporan",
		ActionURL:      "/admin?tab=reports",
		RetentionHours: 720,
		CreatedAt:      report.CreatedAt,
		UpdatedAt:      report.CreatedAt,
	}, true)

	// Dispatch Transactional Confirmation Email to Reporter (if email was provided)
	if reporterEmail != "" {
		targetName := report.StoreTitle
		if report.TargetType == "item" && report.ItemName != "" {
			targetName = report.ItemName
		}
		reportedAtStr := services.FormatWIB(report.CreatedAt, "02 Jan 2006 15:04") + " WIB"
		repSubject, repHTML := services.BuildReporterReceivedEmail(
			report.ReportNumber,
			report.TargetType,
			targetName,
			report.StoreTitle,
			report.ReasonLabel,
			reportedAtStr,
		)
		_, _ = services.EnqueueEmail(
			reporterEmail,
			"Pelapor Komunitas",
			"Catavor Trust & Safety",
			repSubject,
			repHTML,
			"reporter_receipt",
			report.ReportNumber,
		)
	}

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success": true,
		"message": fmt.Sprintf("Laporan pelanggaran berhasil dikirim dengan nomor tiket #%s. Tim integritas Catavor akan segera menindaklanjuti.", reportNumber),
		"data": fiber.Map{
			"report_number": reportNumber,
			"status":        report.Status,
			"created_at":    report.CreatedAt,
		},
	})
}

// Index lists reports with filtering, pagination, and active case counts
func (h *ReportHandler) Index(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	page := c.QueryInt("page", 1)
	if page < 1 {
		page = 1
	}
	limit := c.QueryInt("limit", 15)
	if limit <= 0 || limit > 100 {
		limit = 15
	}
	offset := (page - 1) * limit

	query := h.db.Model(&models.Report{})

	status := strings.TrimSpace(c.Query("status"))
	if status != "" && status != "all" {
		if status == "banned" {
			query = query.Where("(status = ? OR action_taken IN ('catalog_banned', 'account_banned'))", "banned")
		} else if status == "action_taken" {
			query = query.Where("status = ? AND COALESCE(action_taken, '') NOT IN ('catalog_banned', 'account_banned')", "action_taken")
		} else {
			query = query.Where("status = ?", status)
		}
	}

	reasonCat := strings.TrimSpace(c.Query("reason_category"))
	if reasonCat != "" && reasonCat != "all" {
		query = query.Where("reason_category = ?", reasonCat)
	}

	targetType := strings.TrimSpace(c.Query("target_type"))
	if targetType != "" && targetType != "all" {
		query = query.Where("target_type = ?", targetType)
	}

	if storeID := c.QueryInt("store_id"); storeID > 0 {
		query = query.Where("store_id = ?", storeID)
	}

	search := strings.TrimSpace(c.Query("search"))
	if search != "" {
		likeTerm := "%" + escapeLikePattern(security.SanitizePlainText(search, 100)) + "%"
		if h.db.Dialector.Name() == "postgres" {
			query = query.Where("(report_number ILIKE ? ESCAPE '\\' OR store_title ILIKE ? ESCAPE '\\' OR item_name ILIKE ? ESCAPE '\\' OR reporter_email ILIKE ? ESCAPE '\\' OR reason_label ILIKE ? ESCAPE '\\')",
				likeTerm, likeTerm, likeTerm, likeTerm, likeTerm)
		} else {
			lowerTerm := strings.ToLower(likeTerm)
			query = query.Where("(LOWER(report_number) LIKE ? ESCAPE '\\' OR LOWER(store_title) LIKE ? ESCAPE '\\' OR LOWER(item_name) LIKE ? ESCAPE '\\' OR LOWER(reporter_email) LIKE ? ESCAPE '\\' OR LOWER(reason_label) LIKE ? ESCAPE '\\')",
				lowerTerm, lowerTerm, lowerTerm, lowerTerm, lowerTerm)
		}
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menghitung data laporan.",
		})
	}

	var reports []models.Report
	if err := query.Preload("Product", func(db *gorm.DB) *gorm.DB { return db.Unscoped() }).Preload("Store").Order("created_at DESC").Offset(offset).Limit(limit).Find(&reports).Error; err != nil {
		log.Error().Err(err).Msg("Failed to retrieve reports list")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mengambil data laporan.",
		})
	}

	// Attach active report count for each entity in one batched aggregation query (MED-05: avoid N+1)
	type ReportAggResult struct {
		models.Report
		ActiveReportCount int64 `json:"active_report_count"`
	}

	type activeCountRow struct {
		StoreID    uint   `gorm:"column:store_id"`
		TargetType string `gorm:"column:target_type"`
		EffPID     uint   `gorm:"column:eff_pid"`
		ItemName   string `gorm:"column:item_name"`
		Cnt        int64  `gorm:"column:cnt"`
	}

	catalogActiveCounts := make(map[uint]int64)
	itemIDActiveCounts := make(map[string]int64)
	itemNameActiveCounts := make(map[string]int64)

	if len(reports) > 0 {
		storeIDSet := make(map[uint]struct{}, len(reports))
		storeIDs := make([]uint, 0, len(reports))
		for _, r := range reports {
			if _, seen := storeIDSet[r.StoreID]; !seen {
				storeIDSet[r.StoreID] = struct{}{}
				storeIDs = append(storeIDs, r.StoreID)
			}
		}

		var rows []activeCountRow
		if err := h.db.Model(&models.Report{}).
			Select("store_id, target_type, COALESCE(product_id, fauna_id, 0) AS eff_pid, COALESCE(item_name, '') AS item_name, COUNT(*) AS cnt").
			Where("store_id IN ? AND status IN ('pending', 'investigating', 're_review')", storeIDs).
			Group("store_id, target_type, COALESCE(product_id, fauna_id, 0), COALESCE(item_name, '')").
			Scan(&rows).Error; err == nil {
			for _, row := range rows {
				if row.TargetType == "item" {
					if row.EffPID > 0 {
						key := fmt.Sprintf("%d:%d", row.StoreID, row.EffPID)
						itemIDActiveCounts[key] += row.Cnt
					} else if row.ItemName != "" {
						key := fmt.Sprintf("%d:%s", row.StoreID, row.ItemName)
						itemNameActiveCounts[key] += row.Cnt
					} else {
						catalogActiveCounts[row.StoreID] += row.Cnt
					}
				} else {
					catalogActiveCounts[row.StoreID] += row.Cnt
				}
			}
		}
	}

	results := make([]ReportAggResult, len(reports))
	for i, r := range reports {
		if r.Product != nil && r.Fauna == nil {
			r.Fauna = r.Product
		}
		if r.ItemType == "" && r.Product != nil && r.Product.ProductType != "" {
			r.ItemType = r.Product.ProductType
		}
		var activeCount int64
		targetPID := r.GetTargetProductID()
		if r.TargetType == "item" && targetPID != nil && *targetPID > 0 {
			activeCount = itemIDActiveCounts[fmt.Sprintf("%d:%d", r.StoreID, *targetPID)]
		} else if r.TargetType == "item" && r.ItemName != "" {
			activeCount = itemNameActiveCounts[fmt.Sprintf("%d:%s", r.StoreID, r.ItemName)]
		} else {
			activeCount = catalogActiveCounts[r.StoreID]
		}

		results[i] = ReportAggResult{
			Report:            r,
			ActiveReportCount: activeCount,
		}
	}

	metrics := GetReportMetrics(h.db)
	totalPages := int((total + int64(limit) - 1) / int64(limit))
	if totalPages < 1 {
		totalPages = 1
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data":    results,
		"pagination": fiber.Map{
			"page":        page,
			"limit":       limit,
			"total":       total,
			"total_pages": totalPages,
		},
		"metrics": metrics,
	})
}

// Show retrieves details of a specific report, including other active reports for the same entity and prior review history
func (h *ReportHandler) Show(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	id := c.Params("id")
	var report models.Report
	query := h.db.Preload("Store.User").Preload("Product", func(db *gorm.DB) *gorm.DB { return db.Unscoped() })
	if numID, err := strconv.ParseUint(id, 10, 64); err == nil {
		query = query.Where("id = ? OR report_number = ?", numID, id)
	} else {
		query = query.Where("report_number = ?", id)
	}

	if err := query.First(&report).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Data laporan tidak ditemukan.",
		})
	}
	if report.Product != nil && report.Fauna == nil {
		report.Fauna = report.Product
	}

	// 1. Fetch other active reports for the same entity (Multi-Reporter Evidence Timeline)
	var activeReports []models.Report
	targetPID := report.GetTargetProductID()
	actQ := h.db.Where("store_id = ? AND id != ? AND status IN ('pending', 'investigating', 're_review')", report.StoreID, report.ID)
	if report.TargetType == "item" && targetPID != nil && *targetPID > 0 {
		actQ = actQ.Where("target_type = 'item' AND (product_id = ? OR fauna_id = ?)", *targetPID, *targetPID)
	} else if report.TargetType == "item" && report.ItemName != "" {
		actQ = actQ.Where("target_type = 'item' AND item_name = ?", report.ItemName)
	} else {
		actQ = actQ.Where("target_type = 'catalog'")
	}
	_ = actQ.Order("created_at DESC").Find(&activeReports).Error

	// 2. Fetch prior review history for this entity (Prior Audit History Ledger)
	var historyReports []models.Report
	histQ := h.db.Where("store_id = ? AND id != ? AND status IN ('action_taken', 'banned', 'dismissed', 'resolved')", report.StoreID, report.ID)
	if report.TargetType == "item" && targetPID != nil && *targetPID > 0 {
		histQ = histQ.Where("target_type = 'item' AND (product_id = ? OR fauna_id = ?)", *targetPID, *targetPID)
	} else if report.TargetType == "item" && report.ItemName != "" {
		histQ = histQ.Where("target_type = 'item' AND item_name = ?", report.ItemName)
	} else {
		histQ = histQ.Where("target_type = 'catalog'")
	}
	_ = histQ.Order("reviewed_at DESC, updated_at DESC").Limit(10).Find(&historyReports).Error

	return c.JSON(fiber.Map{
		"success":         true,
		"data":            report,
		"active_reports":  activeReports,
		"history_reports": historyReports,
	})
}

// UpdateStatus executes ACID transactional enforcement with auto-rollback, multi-channel alerts, and audit logging
func (h *ReportHandler) UpdateStatus(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	id := c.Params("id")
	var report models.Report
	query := h.db.Preload("Store.User")
	if numID, err := strconv.ParseUint(id, 10, 64); err == nil {
		query = query.Where("id = ? OR report_number = ?", numID, id)
	} else {
		query = query.Where("report_number = ?", id)
	}

	if err := query.First(&report).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"success": false,
			"message": "Data laporan tidak ditemukan.",
		})
	}

	var req struct {
		Status              string `json:"status"`
		AdminNotes          string `json:"admin_notes"`
		InternalNotes       string `json:"internal_notes"`
		OfficialReason      string `json:"official_reason"`
		SuspendDurationDays int    `json:"suspend_duration_days"`
		ActionTaken         string `json:"action_taken"`
		ApplyEnforcement    *bool  `json:"apply_enforcement"`
	}

	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	prevActionTaken := report.ActionTaken
	prevStatus := report.Status
	newStatus := report.Status
	if req.Status != "" {
		newStatus = strings.ToLower(strings.TrimSpace(security.SanitizePlainText(req.Status, 50)))
		if !isValidReportStatus(newStatus) {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"code":    "INVALID_REPORT_STATUS",
				"message": "Status laporan tidak valid.",
			})
		}
	}

	// Strict separation (#14): admin_notes / internal_notes is strictly for internal audit trail and NEVER sent to merchant emails/notifications.
	// Only official_reason is delivered to merchant-facing channels.
	adminNotes := report.AdminNotes
	if strings.TrimSpace(req.InternalNotes) != "" {
		adminNotes = security.SanitizeRichText(req.InternalNotes, 5000)
	} else if strings.TrimSpace(req.AdminNotes) != "" {
		adminNotes = security.SanitizeRichText(req.AdminNotes, 5000)
	}

	officialReason := report.OfficialReason
	if strings.TrimSpace(req.OfficialReason) != "" {
		officialReason = security.SanitizeRichText(req.OfficialReason, 2000)
	}

	suspendDurationDays := req.SuspendDurationDays
	if suspendDurationDays < 0 {
		suspendDurationDays = 0
	}
	if suspendDurationDays > 365 {
		suspendDurationDays = 365
	}

	actionTaken := report.ActionTaken
	if req.ActionTaken != "" {
		actionTaken = strings.ToLower(strings.TrimSpace(security.SanitizePlainText(req.ActionTaken, 100)))
		if !isValidModerationAction(actionTaken) {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"code":    "INVALID_MODERATION_ACTION",
				"message": "Tindakan moderasi tidak valid.",
			})
		}
	}

	targetProductID := report.GetTargetProductID()

	// Closing a report as dismissed/rejected clears any stale sanction action so prior actions are not re-applied or mis-notified
	if newStatus == "dismissed" || newStatus == "rejected" {
		actionTaken = "none"
	}

	if (actionTaken == "catalog_banned" || actionTaken == "account_banned") && (newStatus == "" || newStatus == "action_taken" || newStatus == "investigating" || newStatus == "pending" || newStatus == "re_review") {
		newStatus = "banned"
	}
	if actionTaken == "item_banned" && (newStatus == "" || newStatus == "action_taken" || newStatus == "investigating" || newStatus == "pending" || newStatus == "re_review") {
		newStatus = "banned"
	}
	if actionTaken == "catalog_suspended" && (newStatus == "" || newStatus == "investigating" || newStatus == "pending" || newStatus == "re_review") {
		newStatus = "action_taken"
	}
	if actionTaken == "catalog_reactivated" && (newStatus == "" || newStatus == "action_taken" || newStatus == "investigating" || newStatus == "re_review") {
		newStatus = "resolved"
	}

	// Automatic Failsafe: Promote action_taken if status is banned/resolved/action_taken but action_taken was omitted or none
	if newStatus == "banned" && (actionTaken == "" || actionTaken == "none") {
		if report.TargetType == "item" && targetProductID != nil && *targetProductID > 0 {
			actionTaken = "item_banned"
		} else {
			actionTaken = "catalog_banned"
		}
	} else if newStatus == "action_taken" && (actionTaken == "" || actionTaken == "none") {
		if report.TargetType == "item" && targetProductID != nil && *targetProductID > 0 {
			actionTaken = "item_hidden"
		} else {
			actionTaken = "catalog_suspended"
		}
	} else if newStatus == "resolved" && (actionTaken == "" || actionTaken == "none") {
		if report.TargetType == "item" && targetProductID != nil && *targetProductID > 0 {
			actionTaken = "item_restored"
		} else {
			actionTaken = "catalog_reactivated"
		}
	}

	applyEnforcement := true
	if req.ApplyEnforcement != nil {
		applyEnforcement = *req.ApplyEnforcement
	}

	// Strict RBAC enforcement check:
	// A staff member with only compliance:reports:manage cannot execute store suspension/ban or reactivation
	// (even when apply_enforcement is false, since status/action still reflects store-level sanction).
	// They require compliance:stores:suspend or superadmin role.
	isStoreEnforcement := actionTaken == "catalog_suspended" || actionTaken == "catalog_banned" ||
		actionTaken == "catalog_reactivated" || actionTaken == "account_banned"
	if isStoreEnforcement {
		userVal, _ := c.Locals("user").(*models.User)
		canSuspendStore := userVal != nil && (userVal.IsSuperadmin() || services.GetRBACServiceForDB(h.db).HasPermission(userVal, "compliance:stores:suspend"))
		if !canSuspendStore {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"code":    "FORBIDDEN_PERMISSION_REQUIRED",
				"message": "Akses ditolak: Anda memerlukan izin 'compliance:stores:suspend' untuk menerapkan penegakan sanksi toko.",
			})
		}
	}

	// Prevent zombie reactivation or state regression of permanently banned stores/items (CRIT-03)
	if applyEnforcement {
		if (actionTaken == "catalog_reactivated" || actionTaken == "catalog_suspended") && report.StoreID > 0 {
			var targetStore models.Store
			if err := h.db.Select("id, dormancy_status, is_blacklisted").First(&targetStore, report.StoreID).Error; err == nil {
				if targetStore.DormancyStatus == "banned" || targetStore.DormancyStatus == "purged" || targetStore.IsBlacklisted {
					return c.Status(fiber.StatusConflict).JSON(fiber.Map{
						"success": false,
						"code":    "STORE_PERMANENTLY_BANNED",
						"message": "Katalog ini telah diblokir secara permanen dan tidak dapat dipulihkan atau diubah status penangguhannya.",
					})
				}
			}
		}
		if (actionTaken == "item_restored" || actionTaken == "item_needs_fix" || actionTaken == "item_locked" || actionTaken == "item_hidden") && targetProductID != nil && *targetProductID > 0 {
			var targetProd models.Product
			if err := h.db.Unscoped().Select("id, moderation_status").Where("id = ? AND store_id = ?", *targetProductID, report.StoreID).First(&targetProd).Error; err == nil {
				if targetProd.ModerationStatus == "banned" {
					return c.Status(fiber.StatusConflict).JSON(fiber.Map{
						"success": false,
						"code":    "ITEM_PERMANENTLY_BANNED",
						"message": "Item ini telah diblokir permanen dan tidak dapat dipulihkan atau diubah status moderasinya.",
					})
				}
			}
		}
	}

	// Idempotency guard: If this report was already processed with identical status, action_taken, notes, and official_reason, prevent duplicate execution
	if report.Status == newStatus && report.ActionTaken == actionTaken && report.AdminNotes == adminNotes && report.OfficialReason == officialReason && report.ReviewedAt != nil {
		return c.JSON(fiber.Map{
			"success": true,
			"message": "Tindakan moderasi telah diproses sebelumnya.",
			"data":    report,
		})
	}

	now := time.Now().UTC()
	var actorUserID *uint
	var actorName = "Admin Kepatuhan"
	var actorEmail = "compliance@catavor.com"
	var actorRole = "superadmin"

	if user, ok := c.Locals("user").(*models.User); ok && user != nil {
		actorUserID = &user.ID
		if user.Name != "" {
			actorName = user.Name
		}
		if user.Email != "" {
			actorEmail = user.Email
		}
		if user.PlatformRole != "" {
			actorRole = user.PlatformRole
		}
	}

	var notificationCreated *models.Notification

	// Ensure report.StoreID is populated if StoreSlug exists
	if report.StoreID <= 0 && report.StoreSlug != "" {
		var s models.Store
		if err := h.db.Select("id").Where("LOWER(slug) = ?", strings.ToLower(report.StoreSlug)).First(&s).Error; err == nil {
			report.StoreID = s.ID
		}
	}

	// Capture merchant owner email beforehand for transactional email dispatch
	merchantOwnerEmail := ""
	if report.StoreID > 0 {
		var s models.Store
		if err := h.db.Preload("User").Where("id = ?", report.StoreID).First(&s).Error; err == nil {
			if s.User != nil && s.User.Email != "" {
				merchantOwnerEmail = s.User.Email
			}
		}
	}

	// Capture all unique reporter emails with each report's ORIGINAL reason_label so multi-report resolution never mutates case categories (#15)
	type reporterOutcomeTarget struct {
		ReportNumber string
		ReasonLabel  string
	}
	reporterMap := make(map[string]reporterOutcomeTarget) // email -> {reportNumber, reasonLabel}
	if strings.TrimSpace(report.ReporterEmail) != "" {
		reporterMap[strings.ToLower(strings.TrimSpace(report.ReporterEmail))] = reporterOutcomeTarget{
			ReportNumber: report.ReportNumber,
			ReasonLabel:  report.ReasonLabel,
		}
	}

	var relatedReports []models.Report
	relQ := h.db.Select("id, report_number, reporter_email, reason_label").
		Where("store_id = ? AND id != ? AND status IN ('pending', 'investigating', 're_review')", report.StoreID, report.ID)
	if report.TargetType == "item" && targetProductID != nil && *targetProductID > 0 {
		relQ = relQ.Where("target_type = 'item' AND (product_id = ? OR fauna_id = ?)", *targetProductID, *targetProductID)
	} else if report.TargetType == "item" && report.ItemName != "" {
		relQ = relQ.Where("target_type = 'item' AND item_name = ?", report.ItemName)
	} else {
		relQ = relQ.Where("target_type = 'catalog'")
	}
	if err := relQ.Find(&relatedReports).Error; err == nil {
		for _, rr := range relatedReports {
			em := strings.ToLower(strings.TrimSpace(rr.ReporterEmail))
			if em != "" {
				if _, exists := reporterMap[em]; !exists {
					rrReason := strings.TrimSpace(rr.ReasonLabel)
					if rrReason == "" {
						rrReason = report.ReasonLabel
					}
					reporterMap[em] = reporterOutcomeTarget{
						ReportNumber: rr.ReportNumber,
						ReasonLabel:  rrReason,
					}
				}
			}
		}
	}

	effectiveSuspendDays := suspendDurationDays
	if actionTaken == "catalog_suspended" && effectiveSuspendDays <= 0 {
		effectiveSuspendDays = 7
	}
	merchantFacingReason := strings.TrimSpace(officialReason)
	productModReason := merchantFacingReason
	if productModReason == "" {
		productModReason = report.ReasonLabel
	}

	// 1. ACID DATABASE TRANSACTION (TRY - CATCH - AUTO-ROLLBACK)
	txErr := h.db.Transaction(func(tx *gorm.DB) error {
		// A. Update current report
		report.Status = newStatus
		report.AdminNotes = adminNotes
		report.OfficialReason = merchantFacingReason
		if effectiveSuspendDays > 0 {
			report.SuspendDurationDays = effectiveSuspendDays
		}
		report.ActionTaken = actionTaken
		report.ReviewedAt = &now
		report.ReviewedBy = actorUserID

		if err := tx.Save(&report).Error; err != nil {
			return err
		}

		// B. Bulk-update all other pending/investigating/re_review reports for this same entity
		bulkUpdateQ := tx.Model(&models.Report{}).
			Where("store_id = ? AND id != ? AND status IN ('pending', 'investigating', 're_review')", report.StoreID, report.ID)
		if report.TargetType == "item" && targetProductID != nil && *targetProductID > 0 {
			bulkUpdateQ = bulkUpdateQ.Where("target_type = 'item' AND (product_id = ? OR fauna_id = ?)", *targetProductID, *targetProductID)
		} else if report.TargetType == "item" && report.ItemName != "" {
			bulkUpdateQ = bulkUpdateQ.Where("target_type = 'item' AND item_name = ?", report.ItemName)
		} else {
			bulkUpdateQ = bulkUpdateQ.Where("target_type = 'catalog'")
		}
		if err := bulkUpdateQ.Updates(map[string]interface{}{
			"status":          newStatus,
			"action_taken":    actionTaken,
			"reviewed_at":     &now,
			"reviewed_by":     actorUserID,
			"admin_notes":     adminNotes,
			"official_reason": merchantFacingReason,
		}).Error; err != nil {
			return err
		}

		// C. Execute Technical Enforcement
		if applyEnforcement {
			// If a re_review/open item report is dismissed or rejected while item is stuck in in_review, restore it cleanly
			if (newStatus == "dismissed" || newStatus == "rejected") && report.TargetType == "item" && targetProductID != nil && *targetProductID > 0 {
				var currentProd models.Product
				if err := tx.Select("id, moderation_status").Where("id = ? AND store_id = ?", *targetProductID, report.StoreID).First(&currentProd).Error; err == nil {
					if currentProd.ModerationStatus == "in_review" {
						updates := map[string]interface{}{
							"is_active":             true,
							"moderation_status":     "none",
							"moderation_reason":     "",
							"moderated_at":          nil,
							"resubmitted_at":        nil,
							"is_shipping_available": true,
						}
						if err := tx.Model(&models.Product{}).Where("id = ? AND store_id = ?", *targetProductID, report.StoreID).Updates(updates).Error; err != nil {
							return err
						}
						if err := applyModerationFaunasTableUpdate(tx, *targetProductID, report.StoreID, updates); err != nil {
							return err
						}
					}
				}
			}
			switch actionTaken {
			case "item_banned":
				// Immediate soft delete for banned item: releases merchant quota & removes from catalog
				// Forensic media & metadata preserved 90 days in vault for law enforcement compliance (UU ITE & PP 71/2019)
				if targetProductID != nil && *targetProductID > 0 {
					updates := map[string]interface{}{
						"is_active":             false,
						"moderation_status":     "banned",
						"moderation_reason":     productModReason,
						"moderated_at":          &now,
						"deleted_at":            &now,
						"is_shipping_available": false,
					}
					if err := tx.Model(&models.Product{}).Where("id = ? AND store_id = ?", *targetProductID, report.StoreID).Updates(updates).Error; err != nil {
						return err
					}
					if err := applyModerationFaunasTableUpdate(tx, *targetProductID, report.StoreID, updates); err != nil {
						return err
					}
				}
			case "warning_issued":
				if report.StoreID > 0 && prevActionTaken != "warning_issued" {
					if err := tx.Model(&models.Store{}).Where("id = ?", report.StoreID).Updates(map[string]interface{}{
						"strike_count":   gorm.Expr("COALESCE(strike_count, 0) + 1"),
						"last_strike_at": &now,
					}).Error; err != nil {
						return err
					}
				}
			case "item_needs_fix":
				if targetProductID != nil && *targetProductID > 0 {
					updates := map[string]interface{}{
						"is_active":             false,
						"moderation_status":     "needs_fix",
						"moderation_reason":     productModReason,
						"moderated_at":          &now,
						"is_shipping_available": false,
					}
					if err := tx.Model(&models.Product{}).Where("id = ? AND store_id = ?", *targetProductID, report.StoreID).Updates(updates).Error; err != nil {
						return err
					}
					if err := applyModerationFaunasTableUpdate(tx, *targetProductID, report.StoreID, updates); err != nil {
						return err
					}
				}
			case "item_locked", "item_hidden":
				if targetProductID != nil && *targetProductID > 0 {
					updates := map[string]interface{}{
						"is_active":             false,
						"moderation_status":     "locked",
						"moderation_reason":     productModReason,
						"moderated_at":          &now,
						"is_shipping_available": false,
					}
					if err := tx.Model(&models.Product{}).Where("id = ? AND store_id = ?", *targetProductID, report.StoreID).Updates(updates).Error; err != nil {
						return err
					}
					if err := applyModerationFaunasTableUpdate(tx, *targetProductID, report.StoreID, updates); err != nil {
						return err
					}
				}
			case "item_restored":
				if targetProductID != nil && *targetProductID > 0 {
					updates := map[string]interface{}{
						"is_active":             true,
						"moderation_status":     "none",
						"moderation_reason":     "",
						"moderated_at":          nil,
						"resubmitted_at":        nil,
						"is_shipping_available": true,
					}
					if err := tx.Model(&models.Product{}).Where("id = ? AND store_id = ?", *targetProductID, report.StoreID).Updates(updates).Error; err != nil {
						return err
					}
					if err := applyModerationFaunasTableUpdate(tx, *targetProductID, report.StoreID, updates); err != nil {
						return err
					}
				}
				if report.StoreID > 0 {
					_ = tx.Model(&models.SupportTicket{}).
						Where("store_id = ? AND status IN ('open', 'in_progress', 'waiting_user', 'waiting_agent') AND (category IN ('compliance', 'appeal') OR LOWER(subject) LIKE '%banding%')", report.StoreID).
						Updates(map[string]interface{}{
							"status":      "resolved",
							"resolved_at": now,
							"updated_at":  now,
						}).Error
				}
			case "catalog_suspended":
				if report.StoreID > 0 {
					suspendedUntil := now.AddDate(0, 0, effectiveSuspendDays)
					if err := tx.Model(&models.Store{}).Where("id = ?", report.StoreID).Updates(map[string]interface{}{
						"dormancy_status":       "suspended",
						"is_suspended":          true,
						"suspension_reason":     "moderation_violation",
						"dormancy_suspended_at": &now,
						"suspended_until":       &suspendedUntil,
						"reactivation_token":    "",
					}).Error; err != nil {
						return err
					}
				}
			case "catalog_banned", "account_banned":
				if report.StoreID > 0 {
					if err := tx.Model(&models.Store{}).Where("id = ?", report.StoreID).Update("reactivation_token", "").Error; err != nil {
						return err
					}
					if err := purgeBannedStore(tx, report.StoreID, report.StoreSlug, report.StoreTitle, report.ReportNumber, report.ReasonLabel, actorName, actionTaken == "account_banned"); err != nil {
						return err
					}
				}
			case "catalog_reactivated":
				if report.StoreID > 0 {
					if err := tx.Model(&models.Store{}).Where("id = ?", report.StoreID).Updates(map[string]interface{}{
						"dormancy_status":       "active",
						"is_suspended":          false,
						"suspension_reason":     "none",
						"dormancy_suspended_at": nil,
						"suspended_until":       nil,
						"reactivation_token":    "",
					}).Error; err != nil {
						return err
					}

					// Mark any active appeal/compliance tickets from the past suspension as resolved (including category='appeal' & case-insensitive subjects)
					if err := tx.Model(&models.SupportTicket{}).
						Where("store_id = ? AND status IN ('open', 'in_progress', 'waiting_user', 'waiting_agent') AND (category IN ('compliance', 'appeal', 'catalog_help') OR LOWER(subject) LIKE '%banding%' OR LOWER(subject) LIKE '%pembekuan%')", report.StoreID).
						Updates(map[string]interface{}{
							"status":      "resolved",
							"resolved_at": now,
							"updated_at":  now,
						}).Error; err != nil {
						return err
					}
				}
			}
		}

		// D. Generate In-App Notification for Merchant (models.Notification)
		if applyEnforcement && report.StoreID > 0 && actionTaken != "none" {
			targetEntityName := report.StoreTitle
			itemTypeLabel := ""
			rawItemType := report.ItemType
			if report.TargetType == "item" {
				if report.ItemName != "" {
					targetEntityName = report.ItemName
				}
				if targetProductID != nil && *targetProductID > 0 {
					var p models.Product
					if err := tx.Select("id, name, product_type").Where("id = ?", *targetProductID).First(&p).Error; err == nil {
						if rawItemType == "" {
							rawItemType = p.ProductType
						}
						if report.ItemName == "" && p.Name != "" {
							targetEntityName = p.Name
						}
					}
				}
				itemTypeLabel = mapProductTypeLabel(rawItemType)
			}

			notifTitle, notifMsg, notifType, notifActionLabel := buildModerationNotificationContent(actionTaken, targetEntityName, report.ReportNumber, report.TargetType, merchantFacingReason)
			if notifTitle != "" {
				detailArticle := buildModerationDetailArticle(actionTaken, report.StoreTitle, targetEntityName, report.TargetType, itemTypeLabel, report.ReportNumber, report.ReasonLabel, merchantFacingReason, now)
				actionURL := buildBoundedModerationActionURL(
					fmt.Sprintf("/%s/admin/help", report.StoreSlug),
					[2]string{"action", "appeal"},
					[2]string{"report", report.ReportNumber},
					[2]string{"target_type", report.TargetType},
					[2]string{"target_name", targetEntityName},
					[2]string{"item_type", itemTypeLabel},
					[2]string{"reason", report.ReasonLabel},
				)
				targetSubTab := ""
				actionType := "detail"
				notifCategory := "KEAMANAN"
				actionEnabled := true
				if actionTaken == "item_banned" {
					notifCategory = "KEAMANAN"
					actionURL = buildBoundedModerationActionURL(
						fmt.Sprintf("/%s/admin/notifications", report.StoreSlug),
						[2]string{"action", "item_banned"},
						[2]string{"target_type", "item"},
						[2]string{"target_name", targetEntityName},
						[2]string{"report", report.ReportNumber},
						[2]string{"reason", report.ReasonLabel},
					)
					targetSubTab = ""
					actionType = "detail"
					actionEnabled = true
				} else if actionTaken == "catalog_banned" || actionTaken == "account_banned" {
					notifCategory = "KEAMANAN"
					actionURL = buildBoundedModerationActionURL(
						fmt.Sprintf("/%s/admin/notifications", report.StoreSlug),
						[2]string{"action", "catalog_banned"},
						[2]string{"target_type", "store"},
						[2]string{"target_name", report.StoreTitle},
						[2]string{"report", report.ReportNumber},
						[2]string{"reason", report.ReasonLabel},
					)
					targetSubTab = ""
					actionType = "detail"
					actionEnabled = false
				} else if actionTaken == "warning_issued" {
					notifCategory = "PERINGATAN"
					entries := [][2]string{
						{"action", "warning_issued"},
						{"target_type", report.TargetType},
						{"target_name", targetEntityName},
						{"report", report.ReportNumber},
						{"reason", report.ReasonLabel},
					}
					if targetProductID != nil && *targetProductID > 0 {
						entries = append(entries, [2]string{"item_id", strconv.FormatUint(uint64(*targetProductID), 10)})
					}
					actionURL = buildBoundedModerationActionURL(
						fmt.Sprintf("/%s/admin/notifications", report.StoreSlug),
						entries...,
					)
					targetSubTab = ""
					actionType = "detail"
					actionEnabled = true
				} else if actionTaken == "item_needs_fix" {
					notifCategory = "PERBAIKAN"
					entries := [][2]string{
						{"report", report.ReportNumber},
						{"reason", report.ReasonLabel},
					}
					if targetProductID != nil && *targetProductID > 0 {
						itemStr := strconv.FormatUint(uint64(*targetProductID), 10)
						entries = append(entries, [2]string{"item", itemStr}, [2]string{"edit", itemStr})
					}
					actionURL = buildBoundedModerationActionURL(
						fmt.Sprintf("/%s/admin/items", report.StoreSlug),
						entries...,
					)
					targetSubTab = "items"
					actionType = "detail"
					actionEnabled = true
				} else if actionTaken == "item_locked" || actionTaken == "item_hidden" {
					notifCategory = "KEAMANAN"
					actionURL = buildBoundedModerationActionURL(
						fmt.Sprintf("/%s/admin/help", report.StoreSlug),
						[2]string{"action", "appeal"},
						[2]string{"report", report.ReportNumber},
						[2]string{"target_type", "item"},
						[2]string{"target_name", targetEntityName},
						[2]string{"item_type", itemTypeLabel},
						[2]string{"reason", report.ReasonLabel},
					)
					targetSubTab = "help"
					actionType = "detail"
					actionEnabled = true
				} else if actionTaken == "catalog_reactivated" || actionTaken == "item_restored" {
					notifCategory = "KEAMANAN"
					actionURL = buildBoundedModerationActionURL(
						fmt.Sprintf("/%s/admin", report.StoreSlug),
						[2]string{"action", "restored"},
						[2]string{"report", report.ReportNumber},
						[2]string{"reason", report.ReasonLabel},
					)
					targetSubTab = "items"
					actionType = "detail"
					actionEnabled = true
				}

				// Smart Moderation Notification & Full Audit Integrity standard:
				// 1. If an existing notification for this exact report and same action already exists: update in-place (do NOT duplicate row)
				// 2. If status/action changed (e.g., from suspend to banned, or from warning to suspend): create a NEW notification row,
				//    strictly PRESERVING all previous notifications intact so the merchant retains their complete compliance audit trail.
				var existingNotif models.Notification
				hasExisting := false
				if err := tx.Where("target_type = 'single_store' AND target_id = ? AND (action_url LIKE ? ESCAPE '\\' OR message LIKE ? ESCAPE '\\')",
					report.StoreID, "%"+escapeLikePattern(report.ReportNumber)+"%", "%#"+escapeLikePattern(report.ReportNumber)+"%").
					Order("created_at DESC").First(&existingNotif).Error; err == nil && existingNotif.ID != "" {
					hasExisting = true
				}

				if hasExisting && existingNotif.Category == notifCategory && existingNotif.Title == notifTitle {
					// Identical action for this report: update existing record in-place to avoid duplicate rows
					updates := map[string]interface{}{
						"message":        notifMsg,
						"detail_content": detailArticle,
						"action_url":     actionURL,
						"action_label":   notifActionLabel,
						"action_enabled": actionEnabled,
						"action_type":    actionType,
						"link_sub_tab":   targetSubTab,
						"type":           notifType,
						"updated_at":     now,
					}
					if err := tx.Model(&models.Notification{}).Where("id = ?", existingNotif.ID).Updates(updates).Error; err != nil {
						log.Error().Err(err).Str("report_number", report.ReportNumber).Str("notif_id", existingNotif.ID).Msg("Failed to update moderation in-app notification")
						return err
					}
					existingNotif.Message = notifMsg
					existingNotif.DetailContent = detailArticle
					existingNotif.ActionURL = actionURL
					existingNotif.ActionLabel = notifActionLabel
					existingNotif.ActionEnabled = actionEnabled
					existingNotif.ActionType = actionType
					existingNotif.LinkSubTab = targetSubTab
					existingNotif.Type = notifType
					existingNotif.UpdatedAt = now
					notificationCreated = &existingNotif
					log.Info().Str("report_number", report.ReportNumber).Str("notif_id", existingNotif.ID).Msg("Updated existing in-app notification in-place without duplication")
				} else {
					// Check if a linked report for the same target entity already sent an identical notification within the last 24h
					var dupEntityNotifCount int64
					searchPattern := "%" + escapeLikePattern(targetEntityName) + "%"
					_ = tx.Model(&models.Notification{}).
						Where("target_type = 'single_store' AND target_id = ? AND category = ? AND title = ? AND message LIKE ? ESCAPE '\\' AND created_at >= ?",
							report.StoreID, notifCategory, notifTitle, searchPattern, now.Add(-24*time.Hour)).
						Count(&dupEntityNotifCount).Error

					if dupEntityNotifCount > 0 && !hasExisting {
						log.Info().Str("report_number", report.ReportNumber).Str("entity", targetEntityName).Msg("Skipping duplicate notification: identical action already notified for entity")
					} else {
						// New distinct lifecycle event or escalation (e.g. Warning -> Suspend, or Suspend -> Banned):
						// Create new record while preserving all prior notifications intact in database for full historical audit trail
						notifID := fmt.Sprintf("notif_mod_%d_%d", report.StoreID, now.UnixNano())
						notif := models.Notification{
							ID:            notifID,
							TargetType:    "single_store",
							TargetID:      report.StoreID,
							TargetName:    report.StoreTitle,
							Title:         notifTitle,
							Category:      notifCategory,
							Message:       notifMsg,
							Type:          notifType,
							ActionEnabled: actionEnabled,
							ActionType:    actionType,
							LinkSubTab:    targetSubTab,
							ActionLabel:   notifActionLabel,
							ActionURL:     actionURL,
							DetailContent: detailArticle,
							ExpiresAt:     nil,
							CreatedAt:     now,
							UpdatedAt:     now,
						}
						if err := tx.Create(&notif).Error; err != nil {
							log.Error().Err(err).Str("report_number", report.ReportNumber).Msg("Failed to create moderation in-app notification")
							return err
						}
						notificationCreated = &notif
					}
				}
			}
		}

		// E. Create Enterprise Activity Log (Audit Trail)
		auditDesc := fmt.Sprintf("Laporan #%s (%s) diputuskan: Status %s, Tindakan %s.", report.ReportNumber, report.ReasonLabel, humanReportStatusLabel(report.Status), humanModerationActionLabel(report.ActionTaken))
		if strings.TrimSpace(adminNotes) != "" {
			auditDesc += " Catatan internal: " + adminNotes
		}
		if err := services.RecordActivityErr(services.RecordActivityParams{
			DB:          tx,
			StoreID:     &report.StoreID,
			UserID:      actorUserID,
			ActorRole:   actorRole,
			ActorName:   actorName,
			ActorEmail:  actorEmail,
			Action:      "report.moderation_enforce",
			Category:    "moderation",
			EntityType:  "report",
			EntityID:    &report.ID,
			EntityTitle: report.ReportNumber,
			Description: auditDesc,
			IPAddress:   c.IP(),
			UserAgent:   c.Get("User-Agent"),
		}); err != nil {
			return err
		}

		return nil
	})

	if txErr != nil {
		log.Error().Err(txErr).Str("report_number", report.ReportNumber).Msg("Moderation transaction failed and rolled back successfully")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memproses transaksi moderasi. Seluruh perubahan telah dibatalkan dengan aman.",
		})
	}

	// 2. POST-TRANSACTION ACTIONS
	// Synchronize store storage used and invalidate catalog cache
	if report.StoreID > 0 {
		services.SyncStoreStorageUsed(h.db, report.StoreID)
		database.InvalidateStoreQuotaCache(context.Background(), report.StoreID)
		InvalidateStoreProductsCache(report.StoreID)
		if report.StoreSlug != "" {
			InvalidateStoreProfileCache(report.StoreSlug)
		}
		services.SafeGo("report_quota_sync", func() {
			services.BroadcastStoreQuotaSync(h.db, report.StoreID)
		})
	}

	// Broadcast real-time store lifecycle events to merchant stream
	var merchantOwnerUserID uint
	if report.StoreID > 0 {
		var st models.Store
		if err := h.db.Select("id, user_id, custom_domain").Where("id = ?", report.StoreID).First(&st).Error; err == nil {
			merchantOwnerUserID = st.UserID
			if st.CustomDomain != nil && strings.TrimSpace(*st.CustomDomain) != "" {
				database.InvalidateCustomDomainCache(context.Background(), *st.CustomDomain)
			}
		}
	}

	if applyEnforcement && actionTaken == "catalog_reactivated" && report.StoreID > 0 {
		services.SafeGo("report_store_reactivated_sse", func() {
			services.GetNotificationHub().BroadcastStoreEvent("store_status_updated", map[string]interface{}{
				"store_id":        report.StoreID,
				"slug":            report.StoreSlug,
				"is_suspended":    false,
				"dormancy_status": "active",
				"official_reason": merchantFacingReason,
				"message":         "Akun toko Anda telah dipulihkan oleh Tim Kepatuhan platform.",
			}, report.StoreID, merchantOwnerUserID)
		})
	} else if applyEnforcement && actionTaken == "catalog_suspended" && report.StoreID > 0 {
		suspendedUntilISO := now.AddDate(0, 0, effectiveSuspendDays).Format(time.RFC3339)
		services.SafeGo("report_store_suspended_sse", func() {
			services.GetNotificationHub().BroadcastStoreEvent("store_status_updated", map[string]interface{}{
				"store_id":          report.StoreID,
				"slug":              report.StoreSlug,
				"is_suspended":      true,
				"dormancy_status":   "suspended",
				"suspension_reason": "moderation_violation",
				"suspended_until":   suspendedUntilISO,
				"official_reason":   merchantFacingReason,
				"message":           "Akun toko Anda telah ditangguhkan sementara oleh Tim Kepatuhan platform.",
			}, report.StoreID, merchantOwnerUserID)
		})
	} else if applyEnforcement && (actionTaken == "catalog_banned" || actionTaken == "account_banned") && report.StoreID > 0 {
		storeName := report.StoreTitle
		if storeName == "" {
			storeName = report.StoreSlug
		}
		services.SafeGo("report_store_banned_sse", func() {
			services.GetNotificationHub().BroadcastStoreEvent("store_status_updated", map[string]interface{}{
				"store_id":          report.StoreID,
				"slug":              report.StoreSlug,
				"is_banned":         true,
				"dormancy_status":   "banned",
				"suspension_reason": "moderation_violation",
				"official_reason":   merchantFacingReason,
				"message":           fmt.Sprintf("Profil katalog '%s' telah dinonaktifkan secara permanen karena pelanggaran pedoman platform.", storeName),
			}, report.StoreID, merchantOwnerUserID)
		})
	}

	// A. Broadcast In-App Notification via WebSocket Hub
	if notificationCreated != nil {
		n := notificationCreated
		services.SafeGo("report_notif_sse", func() {
			services.GetNotificationHub().Broadcast(n)
		})
	}

	// B. Dispatch Transactional Email via SMTP (strictly using officialReason, NEVER internal adminNotes!)
	targetRecipientEmail := merchantOwnerEmail
	if targetRecipientEmail == "" && report.Store != nil && report.Store.User != nil {
		targetRecipientEmail = report.Store.User.Email
	}
	if targetRecipientEmail != "" {
		targetEntityName := report.StoreTitle
		if report.TargetType == "item" && report.ItemName != "" {
			targetEntityName = report.ItemName
		}
		if applyEnforcement && actionTaken != "none" {
			itemTypeLabel := mapProductTypeLabel(report.ItemType)
			sendModerationEmail(targetRecipientEmail, report.StoreTitle, targetEntityName, actionTaken, merchantFacingReason, report.ReportNumber, report.ReasonLabel, report.StoreSlug, itemTypeLabel)
		} else if newStatus == "investigating" && prevStatus != "investigating" {
			invSubj, invHTML := services.BuildInvestigationNoticeEmail(report.StoreTitle, targetEntityName, report.ReasonLabel, merchantFacingReason, report.ReportNumber, report.StoreSlug)
			_, _ = services.EnqueueEmail(targetRecipientEmail, report.StoreTitle, "Catavor Trust & Safety", invSubj, invHTML, "compliance_investigating", report.ReportNumber)
		}
	}

	// B2. Dispatch Telegram Moderation Decision Log (#13)
	telegramDecisionAction := actionTaken
	if telegramDecisionAction == "none" || telegramDecisionAction == "" {
		telegramDecisionAction = newStatus
	}
	services.NotifyTelegramModerationDecision(
		report.ReportNumber,
		report.StoreTitle,
		report.StoreSlug,
		report.TargetType,
		report.ItemName,
		telegramDecisionAction,
		report.ReasonLabel,
		actorName,
	)

	// C. Dispatch Resolution / Outcome Notification to Reporter(s) ONLY when report reaches a final state (never while investigating/pending/re_review)
	isFinalReporterOutcome := newStatus == "action_taken" || newStatus == "resolved" || newStatus == "dismissed" || newStatus == "rejected" || newStatus == "banned"
	if isFinalReporterOutcome && len(reporterMap) > 0 {
		targetEntityName := report.StoreTitle
		if report.TargetType == "item" && report.ItemName != "" {
			targetEntityName = report.ItemName
		}
		for repEmail, repTarget := range reporterMap {
			repSubject, repHTML := services.BuildReporterOutcomeEmail(
				repTarget.ReportNumber,
				report.TargetType,
				targetEntityName,
				report.StoreTitle,
				repTarget.ReasonLabel,
				actionTaken,
			)
			category := "reporter_dismissed"
			if isEnforcementAction(actionTaken) && newStatus != "rejected" && newStatus != "dismissed" {
				category = "reporter_enforced"
			}
			_, _ = services.EnqueueEmail(
				repEmail,
				"Pelapor Komunitas",
				"Catavor Trust & Safety",
				repSubject,
				repHTML,
				category,
				repTarget.ReportNumber,
			)
		}
	}

	// D. Invalidate Redis Metrics Cache
	InvalidateReportMetricsCache()

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Tindakan moderasi berhasil diterapkan secara transaksional, notifikasi telah dikirim ke merchant, dan audit trail telah tersimpan.",
		"data":    report,
	})
}

// mapProductTypeLabel maps raw product type strings to human-friendly Indonesian labels
func mapProductTypeLabel(pType string) string {
	switch strings.ToLower(strings.TrimSpace(pType)) {
	case "fauna":
		return "Hewan / Satwa (Fauna)"
	case "physical":
		return "Barang Fisik"
	case "digital":
		return "Produk Digital"
	case "service":
		return "Jasa / Layanan"
	case "food":
		return "Kuliner / Makanan & Minuman"
	case "property":
		return "Properti"
	case "automotive":
		return "Otomotif & Kendaraan"
	default:
		if pType != "" {
			return pType
		}
		return "Barang Fisik"
	}
}

// buildModerationNotificationContent returns in-app notification title, message, type, and actionLabel
func buildModerationNotificationContent(actionTaken, targetName, reportNumber, targetType, adminNotes string) (title, message, notifType, actionLabel string) {
	isItem := targetType == "item"
	notesSuffix := ""
	cleanNotes := strings.TrimSpace(adminNotes)
	if cleanNotes != "" {
		notesSuffix = fmt.Sprintf(" Catatan Tim Kepatuhan: \"%s\".", cleanNotes)
	}

	switch actionTaken {
	case "item_banned":
		return "Pemblokiran atau Penghapusan Item Katalog",
			fmt.Sprintf("Item katalog \"%s\" telah diblokir secara permanen dan dihapus (#%s) sehubungan dengan pelanggaran fatal pedoman platform.%s Beban kuota item katalog Anda telah dikembalikan (0 byte). Keputusan bersifat final tanpa opsi pengajuan banding.", targetName, reportNumber, notesSuffix),
			"danger",
			"Lihat Salinan Keputusan →"
	case "warning_issued":
		if isItem {
			return "Peringatan Kepatuhan Konten Item Katalog",
				fmt.Sprintf("Peringatan resmi untuk item katalog \"%s\" (#%s).%s Status operasional katalog dan item tetap aktif. Anda diminta memeriksa kesesuaian atribut konten dan memastikan kepatuhan terhadap pedoman platform.", targetName, reportNumber, notesSuffix),
				"warning",
				""
		}
		return "Peringatan Kepatuhan Profil Katalog",
			fmt.Sprintf("Peringatan resmi untuk profil katalog \"%s\" (#%s).%s Status operasional katalog tetap aktif. Buka rincian untuk panduan kepatuhan operasional.", targetName, reportNumber, notesSuffix),
			"warning",
			""
	case "item_needs_fix":
		return "Perlu Perbaikan Informasi Item Katalog",
			fmt.Sprintf("Item katalog \"%s\" memerlukan penyesuaian informasi (#%s).%s Buka menu inventaris untuk mengedit data dan mengajukan peninjauan ulang.", targetName, reportNumber, notesSuffix),
			"warning",
			"Perbaiki Item Sekarang →"
	case "item_locked", "item_hidden":
		return "Penonaktifan & Penguncian Item Katalog (Pelanggaran Keras)",
			fmt.Sprintf("Item katalog \"%s\" dinonaktifkan & dikunci sementara oleh Tim Kepatuhan (#%s) karena dugaan pelanggaran kebijakan keras.%s Anda masih berhak mengajukan banding resmi kepatuhan.", targetName, reportNumber, notesSuffix),
			"danger",
			"Ajukan Banding Kepatuhan →"
	case "item_restored":
		return "Item Katalog Berhasil Dipulihkan",
			fmt.Sprintf("Item katalog \"%s\" telah diaktifkan kembali ke etalase publik (#%s).%s Akses normal.", targetName, reportNumber, notesSuffix),
			"success",
			"Lihat Rincian Pemulihan →"
	case "catalog_suspended":
		return "Penangguhan Operasional Profil Katalog",
			fmt.Sprintf("Operasional profil katalog \"%s\" ditangguhkan sementara (#%s).%s Anda masih diberi kesempatan mengajukan banding kepatuhan resmi.", targetName, reportNumber, notesSuffix),
			"warning",
			"Ajukan Banding Kepatuhan →"
	case "catalog_banned", "account_banned":
		return "Penonaktifan Permanen Akun & Seluruh Item Katalog",
			fmt.Sprintf("Akses akun pemilik dan seluruh item katalog pada profil \"%s\" telah dinonaktifkan secara permanen (#%s).%s Sanksi penonaktifan ini bersifat final tanpa pengajuan banding.", targetName, reportNumber, notesSuffix),
			"danger",
			"Lihat Rincian Keputusan →"
	case "catalog_reactivated":
		return "Pemulihan Operasional Profil Katalog Berhasil",
			fmt.Sprintf("Penangguhan untuk profil katalog \"%s\" telah resmi dicabut.%s Etalase publik dan seluruh fitur operasional Anda kini telah aktif kembali secara normal.", targetName, notesSuffix),
			"success",
			"Lihat Status Pemulihan →"
	default:
		return "", "", "", ""
	}
}

func humanReportStatusLabel(s string) string {
	switch strings.ToLower(strings.TrimSpace(s)) {
	case "pending":
		return "Menunggu Peninjauan"
	case "investigating":
		return "Investigasi Aktif"
	case "re_review":
		return "Tinjauan Ulang"
	case "action_taken":
		return "Sanksi Diterapkan"
	case "resolved":
		return "Selesai / Dipulihkan"
	case "dismissed", "rejected":
		return "Ditolak (Tanpa Sanksi)"
	case "banned":
		return "Diblokir Permanen"
	default:
		return s
	}
}

func humanModerationActionLabel(a string) string {
	switch strings.ToLower(strings.TrimSpace(a)) {
	case "none", "":
		return "Tanpa Sanksi"
	case "warning_issued":
		return "Peringatan Resmi (Strike)"
	case "item_needs_fix":
		return "Perlu Perbaikan Item"
	case "item_locked", "item_hidden":
		return "Sembunyikan & Kunci Item"
	case "item_banned":
		return "Blokir Permanen Item"
	case "item_restored":
		return "Pulihkan Item"
	case "catalog_suspended":
		return "Tangguhkan Sementara Katalog"
	case "catalog_banned":
		return "Blokir Permanen Katalog"
	case "account_banned":
		return "Blokir Permanen Akun & Katalog"
	case "catalog_reactivated":
		return "Pulihkan Katalog"
	default:
		return a
	}
}

// buildModerationDetailArticle formats a professional, official compliance decision document in Markdown
func buildModerationDetailArticle(actionTaken, storeTitle, targetName, targetType, itemTypeLabel, reportNumber, reasonLabel, adminNotes string, issuedAt time.Time) string {
	dateStr := services.FormatWIB(issuedAt, "02 Jan 2006, 15:04") + " WIB"

	actionHeadline := ""
	actionExplanation := ""
	switch actionTaken {
	case "item_banned":
		actionHeadline = "Pemblokiran atau Penghapusan Item Katalog (Keputusan Final)"
		actionExplanation = fmt.Sprintf("Item katalog **%s** telah diblokir secara permanen dan dihapus seketika dari inventaris katalog Anda oleh Tim Kepatuhan Catavor sehubungan dengan pelanggaran fatal pedoman platform / regulasi komoditas terlarang. Sanksi ini berlaku khusus pada item terkait, sedangkan profil katalog Anda tetap beroperasi secara normal untuk item lainnya. Beban kuota item dan kapasitas penyimpanan katalog Anda telah langsung dipulihkan kembali (0 byte terhitung). Sesuai Kebijakan Platform & UU ITE, keputusan ini bersifat final dan tidak dapat diajukan banding.", targetName)
	case "warning_issued":
		if targetType == "item" {
			actionHeadline = "Peringatan Resmi Kepatuhan Konten Item Katalog"
			actionExplanation = fmt.Sprintf("Tim Kepatuhan menemukan ketidaksesuaian konten pada item katalog **%s** dengan Standar Kebijakan Komunitas Catavor. Anda diminta meninjau dan melakukan perbaikan mandiri terhadap foto, deskripsi, izin, atau atribut item terkait. Peringatan ini bersifat teguran resmi tanpa penonaktifan item dan tidak memerlukan pengajuan banding. Pastikan kepatuhan konten senantiasa dijaga untuk mencegah sanksi penonaktifan di masa mendatang.", targetName)
		} else {
			actionHeadline = "Peringatan Resmi Kepatuhan Profil Katalog"
			actionExplanation = fmt.Sprintf("Tim Kepatuhan menemukan ketidaksesuaian konten pada profil katalog **%s** dengan Standar Kebijakan Komunitas Catavor. Anda diminta meninjau operasional dan kepatuhan profil katalog Anda. Peringatan ini bersifat teguran resmi tanpa sanksi pembekuan profil dan tidak memerlukan pengajuan banding.", storeTitle)
		}
	case "item_needs_fix":
		actionHeadline = "Pemberitahuan Resmi Penyesuaian & Koreksi Item Katalog"
		actionExplanation = fmt.Sprintf("Item katalog **%s** telah disembunyikan sementara dari etalase publik karena informasi item belum memenuhi standar komunitas. Anda memiliki kesempatan untuk mengoreksi data item katalog (foto, deskripsi, harga, spesifikasi) dan mengajukan peninjauan kembali melalui tombol **Simpan & Ajukan Tinjauan Ulang** pada form inventaris.", targetName)
	case "item_locked", "item_hidden":
		actionHeadline = "Penonaktifan & Penguncian Item Katalog (Pelanggaran Keras)"
		actionExplanation = fmt.Sprintf("Item katalog **%s** telah dinonaktifkan dan dikunci sementara oleh Tim Kepatuhan Catavor sehubungan dengan dugaan pelanggaran kebijakan keras / standar integritas komunitas. Fitur pengeditan mandiri dikunci sementara demi kepatuhan, namun Anda memiliki hak penuh untuk mengajukan permohonan banding kepatuhan resmi dengan menyertakan bukti kelayakan atau dokumen legalitas.", targetName)
	case "item_restored":
		actionHeadline = "Pemulihan Visibilitas Item Katalog"
		actionExplanation = fmt.Sprintf("Peninjauan atas item katalog **%s** telah selesai dievaluasi. Item telah diaktifkan kembali secara penuh ke etalase publik dan kini dapat diakses normal oleh pelanggan.", targetName)
	case "catalog_suspended":
		actionHeadline = "Penangguhan Operasional Profil Katalog (Suspend Sementara)"
		actionExplanation = fmt.Sprintf("Operasional profil katalog **%s** telah ditangguhkan sementara sehubungan dengan evaluasi kepatuhan komunitas. Anda masih diberi kesempatan penuh untuk mengajukan permohonan banding kepatuhan resmi sebelum batas waktu 30 hari kerja.", storeTitle)
	case "catalog_banned", "account_banned":
		actionHeadline = "Penonaktifan Permanen Akun & Seluruh Item Katalog (Banned)"
		actionExplanation = fmt.Sprintf("Akses akun pemilik, profil katalog **%s**, dan seluruh item katalog terkait telah dinonaktifkan secara permanen oleh Tim Kepatuhan & Moderasi Catavor karena pelanggaran berat terhadap standar integritas platform. Seluruh item katalog terdampak dan dinonaktifkan. Keputusan sanksi ini bersifat final dan tidak lagi dibuka pengajuan sanggahan banding.", storeTitle)
	case "catalog_reactivated":
		actionHeadline = "Keputusan Resmi Pemulihan Operasional Profil Katalog"
		actionExplanation = fmt.Sprintf("Berdasarkan verifikasi komprehensif dan klarifikasi kepatuhan, penangguhan atas profil katalog **%s** telah **resmi dicabut**. Seluruh etalase publik, fitur pengelolaan item, dan kanal komunikasi kini telah kembali aktif normal sepenuhnya.", storeTitle)
	}

	notesBlock := ""
	cleanNotes := strings.TrimSpace(adminNotes)
	if cleanNotes != "" {
		notesBlock = fmt.Sprintf("\n---\n### Catatan Resmi Tim Kepatuhan:\n> **Pesan Peninjau:** \"%s\"", cleanNotes)
	}

	itemTypeRow := ""
	if targetType == "item" && itemTypeLabel != "" {
		itemTypeRow = fmt.Sprintf("\n• Jenis / Tipe Katalog: **%s**", itemTypeLabel)
	}

	if actionTaken == "catalog_reactivated" || actionTaken == "item_restored" {
		return fmt.Sprintf(`### %s
Pemberitahuan Resmi Pencabutan Sanksi & Pemulihan Akses Platform Catavor.

---
### Rincian Pemulihan Resmi:
• Nomor Berkas: **#%s**
• Tanggal Pemulihan: **%s**
• Nama Profil Katalog: **%s**
• Entitas Terkait: **%s**%s
• Kategori Evaluasi: **%s**%s

---
### Penjelasan Keputusan Pemulihan:
%s

---
### Status Layanan & Fitur Pasca-Pemulihan:
1. **Etalase Publik Aktif**: Pengunjung umum kini dapat kembali mengakses tautan katalog digital dan melakukan interaksi langsung.
2. **Katalog & Etalase Terbuka Penuh**: Anda dapat mengelola item, memperbarui ketersediaan, serta memperbarui informasi katalog tanpa hambatan.
3. **Integritas Akun Terjaga**: Status kepatuhan akun Anda telah kembali normal dan berkas peninjauan telah ditutup secara tertib.`,
			actionHeadline, reportNumber, dateStr, storeTitle, targetName, itemTypeRow, reasonLabel, notesBlock, actionExplanation)
	}

	if actionTaken == "warning_issued" {
		return fmt.Sprintf(`### %s
Pemberitahuan Resmi Peringatan Kepatuhan Platform Catavor.

---
### Rincian Peringatan Resmi:
• Nomor Berkas: **#%s**
• Tanggal Penerbitan: **%s**
• Nama Profil Terdaftar: **%s**
• Entitas Terkait: **%s**%s
• Kategori Evaluasi: **%s**%s

---
### Penjelasan Peringatan Resmi:
%s

---
### Status Layanan & Panduan Kepatuhan:
1. **Status Operasional Tetap Aktif**: Profil katalog dan item Anda tetap dapat diakses publik secara normal. Tidak ada tindakan penonaktifan atau pembekuan (suspend) yang diberlakukan.
2. **Pemeriksaan Mandiri**: Tinjau kembali informasi, foto, deskripsi, atau atribut item Anda agar senantiasa selaras dengan Pedoman Komunitas Catavor.
3. **Sifat Peringatan**: Peringatan resmi ini merupakan teguran pembinaan kepatuhan tanpa mekanisme pengajuan banding. Pastikan untuk mematuhi pedoman platform guna mencegah penjatuhan sanksi penonaktifan di masa mendatang.`,
			actionHeadline, reportNumber, dateStr, storeTitle, targetName, itemTypeRow, reasonLabel, notesBlock, actionExplanation)
	}

	if actionTaken == "item_needs_fix" {
		return fmt.Sprintf(`### %s
Dokumen Resmi Penegakan Standar Komunitas & Kepatuhan Platform Catavor.

---
### Rincian Kasus Kepatuhan:
• Nomor Tiket Kepatuhan: **#%s**
• Tanggal Penerbitan: **%s**
• Nama Profil Terdaftar: **%s**
• Entitas Terkait: **%s**%s
• Kategori Dugaan Pelanggaran: **%s**%s

---
### Penjelasan Keputusan & Tindak Lanjut:
%s

---
### Hak Koreksi & Langkah Perbaikan (Action Required):
Platform Catavor memberikan kesempatan bagi mitra untuk memperbaiki data item agar selaras dengan Pedoman Komunitas:
1. **Lakukan Koreksi Mandiri**: Buka menu inventaris item Anda, perbaiki atribut yang bermasalah (foto, deskripsi, kelengkapan data, atau spesifikasi).
2. **Ajukan Tinjauan Ulang**: Tekan tombol **Simpan & Ajukan Tinjauan Ulang** pada form edit item. Tim Kepatuhan akan segera meninjau kembali perbaikan Anda dalam 1x24 jam kerja.
3. **Opsi Hapus Item**: Jika Anda tidak berniat menampilkan item ini lagi, Anda dipersilakan menghapus item secara mandiri untuk menjaga reputasi profil katalog Anda.`,
			actionHeadline, reportNumber, dateStr, storeTitle, targetName, itemTypeRow, reasonLabel, notesBlock, actionExplanation)
	}

	if actionTaken == "item_banned" {
		return fmt.Sprintf(`### %s
Dokumen Resmi Penegakan Standar Komunitas & Kepatuhan Platform Catavor (Keputusan Final).

---
### Rincian Keputusan Pemblokiran:
• Nomor Berkas Kepatuhan: **#%s**
• Tanggal Penegakan: **%s**
• Nama Profil Terdaftar: **%s**
• Entitas Item Terkait: **%s**%s
• Kategori Pelanggaran: **%s**%s

---
### Penjelasan Keputusan Resmi:
%s

---
### Konsekuensi Penegakan Kepatuhan:
1. **Penghapusan Inventaris Item**: Item telah diblokir secara permanen dan dihapus dari inventaris profil katalog Anda dan tidak dapat diakses publik. Profil katalog Anda tetap beroperasi normal untuk item lainnya.
2. **Pemulihan Kuota & Storage**: Beban kuota item dan kapasitas storage pada akun katalog Anda telah langsung dibebaskan kembali (0 byte terhitung).
3. **Keputusan Bersifat Final**: Sesuai Kebijakan Platform & UU ITE, sanksi pemblokiran atas item komoditas yang dilarang bersifat tetap dan tidak tersedia opsi sanggahan banding.
4. **Retensi Bukti Hukum (90 Hari)**: Data arsip digital disimpan secara pasif di brankas bukti hukum platform selama 90 hari untuk pemenuhan kepatuhan UU ITE & PP 71/2019 sebelum pemusnahan permanen.`,
			actionHeadline, reportNumber, dateStr, storeTitle, targetName, itemTypeRow, reasonLabel, notesBlock, actionExplanation)
	}
	if actionTaken == "catalog_banned" || actionTaken == "account_banned" {
		return fmt.Sprintf(`### %s
Dokumen Resmi Penegakan Standar Komunitas & Kepatuhan Platform Catavor (Keputusan Final).

---
### Rincian Keputusan Penonaktifan Akun:
• Nomor Berkas Kepatuhan: **#%s**
• Tanggal Penegakan: **%s**
• Nama Profil Terdaftar: **%s**
• Entitas Terdampak: **Akun Pemilik & Seluruh Item Katalog**
• Kategori Pelanggaran: **%s**%s

---
### Penjelasan Keputusan Resmi:
%s

---
### Konsekuensi Penegakan Kepatuhan:
1. **Penonaktifan Akses Permanen**: Profil katalog, akun pemilik, dan seluruh item katalog terkait telah dinonaktifkan secara permanen dari akses publik.
2. **Keputusan Bersifat Final**: Sesuai Kebijakan Platform & Standar Integritas Komunitas Catavor, sanksi pemblokiran tingkat akun ini bersifat final dan tidak lagi dibuka pengajuan sanggahan banding.
3. **Retensi Bukti Hukum (90 Hari)**: Data arsip digital dan audit trail disimpan secara pasif di brankas bukti hukum platform selama 90 hari untuk pemenuhan kepatuhan UU ITE & PP 71/2019 sebelum pemusnahan permanen.`,
			actionHeadline, reportNumber, dateStr, storeTitle, reasonLabel, notesBlock, actionExplanation)
	}

	return fmt.Sprintf(`### %s
Dokumen Resmi Penegakan Standar Komunitas & Kepatuhan Platform Catavor.

---
### Rincian Kasus Kepatuhan:
• Nomor Tiket Kepatuhan: **#%s**
• Tanggal Penerbitan: **%s**
• Nama Profil Terdaftar: **%s**
• Entitas Terkait: **%s**%s
• Kategori Dugaan Pelanggaran: **%s**%s

---
### Penjelasan Keputusan & Tindak Lanjut:
%s

---
### Hak Banding & Klarifikasi Mitra (Right to Appeal):
Platform Catavor berkomitmen penuh menjaga ekosistem katalog bisnis yang adil, aman, dan transparan. Jika Anda meyakini keputusan ini terjadi karena kekeliruan, atau jika Anda telah melakukan perbaikan serta memiliki dokumen / bukti keabsahan pendukung, Anda berhak mengajukan permohonan banding resmi ke Tim Kepatuhan.

Klik tombol **Ajukan Banding Kepatuhan** di bawah untuk langsung membuka formulir pengaduan resmi dengan draf tiket yang telah disiapkan secara otomatis.`,
		actionHeadline, reportNumber, dateStr, storeTitle, targetName, itemTypeRow, reasonLabel, notesBlock, actionExplanation)
}

// sendModerationEmail dispatches official transactional email to merchant owner via persistent queue
func sendModerationEmail(toEmail, storeTitle, targetName, actionTaken, adminNotes, reportNumber, reasonLabel, storeSlug, itemTypeLabel string) {
	toEmail = strings.TrimSpace(toEmail)
	if toEmail == "" {
		return
	}

	var subject, bodyHTML, category string

	switch actionTaken {
	case "catalog_banned", "account_banned":
		subject, bodyHTML = services.BuildBannedEmail(storeTitle, reasonLabel, adminNotes, reportNumber, toEmail)
		category = "compliance_banned"
	case "item_banned":
		subject, bodyHTML = services.BuildItemBannedEmail(storeTitle, targetName, itemTypeLabel, reasonLabel, adminNotes, reportNumber, storeSlug)
		category = "compliance_item_banned"
	case "catalog_suspended":
		subject, bodyHTML = services.BuildSuspendedEmail(storeTitle, reasonLabel, adminNotes, reportNumber, storeSlug)
		category = "compliance_suspended"
	case "catalog_reactivated":
		subject, bodyHTML = services.BuildRestoredEmail(storeTitle, reportNumber, storeSlug)
		category = "compliance_restored"
	case "warning_issued":
		subject, bodyHTML = services.BuildWarningEmail(storeTitle, targetName, reasonLabel, adminNotes, reportNumber, storeSlug)
		category = "compliance_warning"
	case "item_needs_fix":
		subject, bodyHTML = services.BuildItemNeedsFixEmail(storeTitle, targetName, itemTypeLabel, reasonLabel, adminNotes, reportNumber, storeSlug)
		category = "compliance_item_needs_fix"
	case "item_locked", "item_hidden":
		subject, bodyHTML = services.BuildItemLockedEmail(storeTitle, targetName, itemTypeLabel, reasonLabel, adminNotes, reportNumber, storeSlug)
		category = "compliance_item_locked"
	case "item_restored":
		subject, bodyHTML = services.BuildItemApprovedEmail(storeTitle, targetName, reportNumber, storeSlug)
		category = "compliance_item_restored"
	default:
		log.Warn().Str("action_taken", actionTaken).Str("report_number", reportNumber).Msg("Skipping moderation email for unhandled action")
		return
	}

	_, _ = services.EnqueueEmail(toEmail, storeTitle, "Catavor Trust & Safety", subject, bodyHTML, category, reportNumber)
}

// extractStorageKeyFromURL parses the object key from standard or local upload URLs
func extractStorageKeyFromURL(rawURL string) string {
	return services.ExtractStorageKey(rawURL)
}

// purgeBannedStore safely and permanently bans a catalog store, deactivates all products,
// secures the slug in blacklisted_slugs, and cleans media files while preserving database integrity
// and relational foreign keys (reports, activity_logs, support_tickets).
func purgeBannedStore(tx *gorm.DB, storeID uint, storeSlug, storeTitle, reportNumber, reasonLabel, reviewerName string, forceAccountBan ...bool) error {
	if storeID == 0 {
		return nil
	}

	var store models.Store
	if err := tx.Where("id = ?", storeID).First(&store).Error; err != nil {
		return err
	}

	cleanSlug := strings.ToLower(strings.TrimSpace(storeSlug))
	if cleanSlug == "" && store.Slug != "" {
		cleanSlug = strings.ToLower(strings.TrimSpace(store.Slug))
	}
	if storeTitle == "" && store.StoreTitle != "" {
		storeTitle = store.StoreTitle
	}

	now := time.Now().UTC()

	// 1. Fetch Owner Email for Blacklist metadata
	var ownerEmail string
	if store.UserID > 0 {
		var u models.User
		if err := tx.Select("id, email").Where("id = ?", store.UserID).First(&u).Error; err == nil {
			ownerEmail = u.Email
		}
	}

	// 2. Insert into blacklisted_slugs table (safe check with Count to avoid ErrRecordNotFound in Postgres tx)
	if cleanSlug != "" {
		var count int64
		_ = tx.Model(&models.BlacklistedSlug{}).Where("LOWER(slug) = ?", cleanSlug).Count(&count).Error
		if count == 0 {
			bannedRecord := models.BlacklistedSlug{
				Slug:         cleanSlug,
				StoreTitle:   storeTitle,
				OwnerEmail:   ownerEmail,
				Reason:       reasonLabel,
				BannedBy:     reviewerName,
				ReportNumber: reportNumber,
				BannedAt:     now,
				CreatedAt:    now,
			}
			if err := tx.Create(&bannedRecord).Error; err != nil {
				return err
			}
		}
	}

	// 3. Update Store Status in database: mark as banned, blacklisted, and record timestamp
	if err := tx.Model(&models.Store{}).Where("id = ?", storeID).Updates(map[string]interface{}{
		"dormancy_status":    "banned",
		"is_suspended":       true,
		"is_blacklisted":     true,
		"dormancy_banned_at": &now,
		"suspension_reason":  "moderation_violation",
	}).Error; err != nil {
		return err
	}

	// 4. Deactivate and hide all products of this store in catalog
	if err := tx.Model(&models.Product{}).Where("store_id = ?", storeID).Updates(map[string]interface{}{
		"is_active":             false,
		"moderation_status":     "banned",
		"moderation_reason":     reasonLabel,
		"is_shipping_available": false,
	}).Error; err != nil {
		return err
	}

	// 5. Update User Status: force blacklist & ban all owned stores for account_banned, or blacklist when no active stores remain
	isAccountBan := len(forceAccountBan) > 0 && forceAccountBan[0]
	if store.UserID > 0 {
		if isAccountBan {
			var otherStores []models.Store
			_ = tx.Where("user_id = ? AND id != ? AND dormancy_status != 'banned'", store.UserID, storeID).Find(&otherStores).Error
			for _, os := range otherStores {
				oSlug := strings.ToLower(strings.TrimSpace(os.Slug))
				if oSlug != "" {
					var cnt int64
					_ = tx.Model(&models.BlacklistedSlug{}).Where("LOWER(slug) = ?", oSlug).Count(&cnt).Error
					if cnt == 0 {
						_ = tx.Create(&models.BlacklistedSlug{
							Slug:         oSlug,
							StoreTitle:   os.StoreTitle,
							OwnerEmail:   ownerEmail,
							Reason:       reasonLabel,
							BannedBy:     reviewerName,
							ReportNumber: reportNumber,
							BannedAt:     now,
							CreatedAt:    now,
						}).Error
					}
				}
				_ = tx.Model(&models.Store{}).Where("id = ?", os.ID).Updates(map[string]interface{}{
					"dormancy_status":    "banned",
					"is_suspended":       true,
					"is_blacklisted":     true,
					"dormancy_banned_at": &now,
					"suspension_reason":  "moderation_violation",
				}).Error
				_ = tx.Model(&models.Product{}).Where("store_id = ?", os.ID).Updates(map[string]interface{}{
					"is_active":             false,
					"moderation_status":     "banned",
					"moderation_reason":     reasonLabel,
					"is_shipping_available": false,
				}).Error
			}
			_ = tx.Model(&models.User{}).Where("id = ?", store.UserID).Update("is_blacklisted", true).Error
			_ = services.RevokeAllSessionsForUser(tx, store.UserID)
		} else {
			var remainingActiveCount int64
			_ = tx.Model(&models.Store{}).
				Where("user_id = ? AND id != ? AND dormancy_status != 'banned' AND is_blacklisted = false", store.UserID, storeID).
				Count(&remainingActiveCount).Error
			if remainingActiveCount == 0 {
				_ = tx.Model(&models.User{}).Where("id = ?", store.UserID).Update("is_blacklisted", true).Error
				_ = services.RevokeAllSessionsForUser(tx, store.UserID)
			}
		}
	}

	// 6. Media Files Retention:
	// In accordance with enterprise best practice and legal evidence standards (UU ITE & UU Perlindungan Konsumen),
	// physical media files (store logo, banner, and product photos) are PRESERVED in the storage vault
	// for a 90-day retention period before being permanently purged by the retention bot worker.
	// This guarantees that digital evidence remains fully accessible if law enforcement or consumer disputes arise.
	log.Info().
		Uint("store_id", storeID).
		Str("slug", cleanSlug).
		Str("report", reportNumber).
		Msg("Permanently banned store, locked slug in blacklisted_slugs, entered 90-day forensic evidence retention.")

	return nil
}
