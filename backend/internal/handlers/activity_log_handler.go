package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
	"time"

	"catavor-backend/internal/models"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"github.com/rs/zerolog/log"
	"gorm.io/gorm"
)

const maxAuditExportRows = 10000

type ActivityLogHandler struct {
	db *gorm.DB
}

func NewActivityLogHandler(db *gorm.DB) *ActivityLogHandler {
	return &ActivityLogHandler{db: db}
}

type activityLogFilterParams struct {
	Role        string
	Category    string
	Action      string
	EntityType  string
	SearchQuery string
	StoreID     *uint
	FromTime    *time.Time
	ToTime      *time.Time
}

func resolveAuditViewerTimezone(c *fiber.Ctx) (*time.Location, string) {
	if c != nil {
		if qTz := strings.TrimSpace(c.Query("tz")); qTz != "" && services.IsValidIANATimezone(qTz) {
			return services.ResolveLocationByIANA(qTz)
		}
		if hTz := strings.TrimSpace(c.Get("X-Timezone")); hTz != "" && services.IsValidIANATimezone(hTz) {
			return services.ResolveLocationByIANA(hTz)
		}
		if s, ok := c.Locals("store").(*models.Store); ok && s != nil {
			return services.ResolveStoreLocation(s)
		}
	}
	return services.ResolveLocationByIANA(services.DefaultStoreTimezone)
}

func parseFlexibleAuditDate(raw string, isEnd bool, loc *time.Location) *time.Time {
	s := strings.TrimSpace(raw)
	if s == "" {
		return nil
	}
	if t, err := time.Parse(time.RFC3339, s); err == nil {
		u := t.UTC()
		return &u
	}
	if loc == nil {
		loc, _ = services.ResolveLocationByIANA(services.DefaultStoreTimezone)
	}
	if d, err := time.ParseInLocation("2006-01-02", s, loc); err == nil {
		if isEnd {
			d = d.Add(24*time.Hour - time.Nanosecond)
		}
		u := d.UTC()
		return &u
	}
	return nil
}

func resolveMerchantAuditStore(db *gorm.DB, c *fiber.Ctx, user *models.User, isSummary bool) (*models.Store, error) {
	storeVal := c.Locals("store")
	var activeStore *models.Store
	if st, ok := storeVal.(*models.Store); ok && st != nil {
		activeStore = st
	} else {
		var store models.Store
		if err := db.Where("user_id = ?", user.ID).Order("id asc").First(&store).Error; err != nil {
			_ = c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success": false,
				"message": "Toko tidak ditemukan.",
			})
			return nil, err
		}
		activeStore = &store
	}

	isStaff := user.IsPlatformStaff()
	if isStaff && activeStore != nil && activeStore.UserID != user.ID {
		canReadAudit := user.IsSuperadmin() ||
			services.GetRBACServiceForDB(db).HasPermission(user, "audit:logs:read")
		if !canReadAudit {
			msg := "Akses Ditolak: Anda memerlukan izin 'audit:logs:read' untuk melihat log aktivitas toko lain."
			if isSummary {
				msg = "Akses Ditolak: Anda memerlukan izin 'audit:logs:read' untuk melihat ringkasan aktivitas toko lain."
			}
			_ = c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"message": msg,
			})
			return nil, fiber.ErrForbidden
		}
	}
	if !isStaff && activeStore != nil && (activeStore.DormancyStatus == "suspended" || activeStore.IsSuspended || activeStore.DormancyStatus == "banned" || activeStore.IsBlacklisted) {
		_ = c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "STORE_SUSPENDED",
			"message": "Log aktivitas dinonaktifkan sementara karena operasional profil katalog sedang dibekukan.",
		})
		return nil, fiber.ErrForbidden
	}
	return activeStore, nil
}

func parseActivityLogFilters(c *fiber.Ctx, includeGlobal bool) activityLogFilterParams {
	viewerLoc, _ := resolveAuditViewerTimezone(c)
	p := activityLogFilterParams{
		Category:    strings.TrimSpace(strings.ToLower(c.Query("category", "all"))),
		Action:      strings.TrimSpace(c.Query("action", "")),
		EntityType:  strings.TrimSpace(strings.ToLower(c.Query("entity_type", ""))),
		SearchQuery: strings.TrimSpace(c.Query("q", "")),
		FromTime:    parseFlexibleAuditDate(c.Query("from", ""), false, viewerLoc),
		ToTime:      parseFlexibleAuditDate(c.Query("to", ""), true, viewerLoc),
	}
	if includeGlobal {
		p.Role = strings.TrimSpace(strings.ToLower(c.Query("role", "all")))
		storeIDParam := strings.TrimSpace(c.Query("store_id", ""))
		if storeIDParam != "" && storeIDParam != "all" {
			if sID, err := strconv.ParseUint(storeIDParam, 10, 64); err == nil {
				u := uint(sID)
				p.StoreID = &u
			}
		}
	}
	return p
}

func expandIndonesianAuditSearchTerms(rawSearch string) (categories []string, actionPrefixes []string) {
	q := strings.ToLower(strings.TrimSpace(rawSearch))
	if len(q) < 3 {
		return nil, nil
	}
	type synonymRule struct {
		keywords   []string
		categories []string
		prefixes   []string
	}
	rules := []synonymRule{
		{
			keywords:   []string{"pembayaran", "bayar", "finansial", "keuangan", "tagihan", "invoice", "faktur"},
			categories: []string{"billing"},
			prefixes:   []string{"billing.", "payment", "subscription"},
		},
		{
			keywords:   []string{"langganan", "paket", "upgrade", "downgrade"},
			categories: []string{"billing"},
			prefixes:   []string{"billing.subscription", "subscription_plan.", "store.plan"},
		},
		{
			keywords:   []string{"kupon", "promo", "diskon", "voucher"},
			categories: []string{"billing"},
			prefixes:   []string{"coupon."},
		},
		{
			keywords:   []string{"moderasi", "kepatuhan", "sanksi"},
			categories: []string{"moderation"},
			prefixes:   []string{"report.", "moderation.", "store.suspend", "store.ban", "product.moderate"},
		},
		{
			keywords:   []string{"laporan", "aduan"},
			categories: []string{"moderation"},
			prefixes:   []string{"report."},
		},
		{
			keywords: []string{"peringatan", "strike", "teguran"},
			prefixes: []string{"report.moderation", "moderation.warning"},
		},
		{
			keywords: []string{"blokir", "banned", "ban"},
			prefixes: []string{"store.ban", "user.ban", "report.moderation", "blacklist"},
		},
		{
			keywords: []string{"suspend", "tangguh", "beku"},
			prefixes: []string{"store.suspend", "dormancy.", "report.moderation"},
		},
		{
			keywords: []string{"banding", "keberatan", "pulih"},
			prefixes: []string{"appeal.", "store.unsuspend", "store.reactivate", "support.appeal"},
		},
		{
			keywords: []string{"tiket", "bantuan", "helpdesk"},
			prefixes: []string{"support.", "ticket."},
		},
		{
			keywords: []string{"siaran", "broadcast", "pengumuman"},
			prefixes: []string{"admin.broadcast", "broadcast."},
		},
		{
			keywords:   []string{"pengaturan", "konfigurasi"},
			categories: []string{"settings"},
			prefixes:   []string{"setting", "store.settings", "payment_settings", "admin.rekber"},
		},
		{
			keywords:   []string{"keamanan", "login", "masuk", "keluar", "logout", "sandi", "password", "mfa", "otp", "sesi"},
			categories: []string{"security"},
			prefixes:   []string{"auth_", "auth.", "user.password", "mfa."},
		},
		{
			keywords: []string{"peran", "rbac", "izin", "staf"},
			prefixes: []string{"rbac_", "rbac."},
		},
		{
			keywords:   []string{"katalog", "produk", "item"},
			categories: []string{"catalog"},
			prefixes:   []string{"product.", "category."},
		},
		{
			keywords:   []string{"toko", "etalase", "domain"},
			categories: []string{"store"},
			prefixes:   []string{"store.", "custom_domain."},
		},
		{
			keywords: []string{"rantai", "ekspor"},
			prefixes: []string{"audit."},
		},
	}

	catSeen := make(map[string]struct{})
	prefSeen := make(map[string]struct{})
	for _, r := range rules {
		matched := false
		for _, kw := range r.keywords {
			if strings.Contains(q, kw) || strings.Contains(kw, q) {
				matched = true
				break
			}
		}
		if !matched {
			continue
		}
		for _, c := range r.categories {
			if _, ok := catSeen[c]; !ok {
				catSeen[c] = struct{}{}
				categories = append(categories, c)
			}
		}
		for _, p := range r.prefixes {
			if _, ok := prefSeen[p]; !ok {
				prefSeen[p] = struct{}{}
				actionPrefixes = append(actionPrefixes, p)
			}
		}
	}
	return categories, actionPrefixes
}

func appendSemanticAuditClause(baseSQL string, baseArgs []interface{}, isPG bool, rawSearch string) (string, []interface{}) {
	cats, prefixes := expandIndonesianAuditSearchTerms(rawSearch)
	if len(cats) == 0 && len(prefixes) == 0 {
		return "(" + baseSQL + ")", baseArgs
	}
	parts := []string{baseSQL}
	args := append([]interface{}{}, baseArgs...)
	if len(cats) > 0 {
		parts = append(parts, "LOWER(activity_logs.category) IN ?")
		args = append(args, cats)
	}
	for _, pref := range prefixes {
		if isPG {
			parts = append(parts, "activity_logs.action ILIKE ? ESCAPE '\\'")
		} else {
			parts = append(parts, "LOWER(activity_logs.action) LIKE LOWER(?) ESCAPE '\\'")
		}
		args = append(args, escapeLikePattern(pref)+"%")
	}
	return "(" + strings.Join(parts, " OR ") + ")", args
}

func applyActivityLogFilters(query *gorm.DB, p activityLogFilterParams, includeActorEmailInSearch bool) *gorm.DB {
	if p.StoreID != nil {
		query = query.Where("store_id = ?", *p.StoreID)
	}
	if p.Role != "" && p.Role != "all" {
		if p.Role == "staff" {
			query = query.Where("actor_role <> '' AND actor_role NOT IN ?", []string{"merchant", "system"})
		} else {
			query = query.Where("LOWER(actor_role) = ?", p.Role)
		}
	}
	if p.Category != "" && p.Category != "all" {
		query = query.Where("LOWER(category) = ?", p.Category)
	}
	if p.Action != "" && p.Action != "all" {
		query = query.Where("action = ?", p.Action)
	}
	if p.EntityType != "" && p.EntityType != "all" {
		query = query.Where("LOWER(entity_type) = ?", p.EntityType)
	}
	if p.FromTime != nil {
		query = query.Where("created_at >= ?", *p.FromTime)
	}
	if p.ToTime != nil {
		query = query.Where("created_at <= ?", *p.ToTime)
	}
	if p.SearchQuery != "" {
		rawSearch := strings.TrimSpace(p.SearchQuery)
		isExactSlugSearch := strings.HasPrefix(rawSearch, "@") && len(rawSearch) > 1
		if isExactSlugSearch {
			cleanSlug := strings.ToLower(strings.TrimSpace(strings.TrimPrefix(rawSearch, "@")))
			query = query.Where("EXISTS (SELECT 1 FROM stores s WHERE s.id = activity_logs.store_id AND LOWER(s.slug) = ?)", cleanSlug)
			return query
		}

		escapedQuery := escapeLikePattern(rawSearch)
		likePattern := "%" + escapedQuery + "%"
		ipPrefixPattern := escapedQuery + "%"
		isIPLike := strings.ContainsAny(rawSearch, ".:") && strings.ContainsAny(rawSearch, "0123456789")
		cleanIDStr := strings.TrimPrefix(rawSearch, "#")
		parsedID, idErr := strconv.ParseUint(cleanIDStr, 10, 64)
		hasNumericID := idErr == nil && parsedID > 0

		isPG := query.Statement != nil && query.Statement.Dialector != nil && query.Statement.Dialector.Name() == "postgres"
		if isPG {
			storeMatchSQL := "EXISTS (SELECT 1 FROM stores s WHERE s.id = activity_logs.store_id AND (s.slug ILIKE ? ESCAPE '\\' OR s.store_title ILIKE ? ESCAPE '\\'))"
			if hasNumericID {
				if includeActorEmailInSearch {
					query = query.Where("(activity_logs.id = ? OR activity_logs.store_id = ? OR activity_logs.entity_id = ? OR activity_logs.entity_title ILIKE ? ESCAPE '\\' OR "+storeMatchSQL+")",
						parsedID, parsedID, parsedID, likePattern, likePattern, likePattern)
				} else {
					query = query.Where("(activity_logs.id = ? OR activity_logs.entity_id = ? OR activity_logs.entity_title ILIKE ? ESCAPE '\\')",
						parsedID, parsedID, likePattern)
				}
			} else if includeActorEmailInSearch {
				if isIPLike {
					query = query.Where("(activity_logs.ip_address ILIKE ? ESCAPE '\\' OR activity_logs.action ILIKE ? ESCAPE '\\' OR activity_logs.entity_title ILIKE ? ESCAPE '\\' OR activity_logs.actor_email ILIKE ? ESCAPE '\\' OR activity_logs.description ILIKE ? ESCAPE '\\' OR "+storeMatchSQL+")",
						ipPrefixPattern, likePattern, likePattern, likePattern, likePattern, likePattern, likePattern)
				} else {
					baseSQL := "activity_logs.entity_title ILIKE ? ESCAPE '\\' OR activity_logs.actor_name ILIKE ? ESCAPE '\\' OR activity_logs.actor_email ILIKE ? ESCAPE '\\' OR activity_logs.action ILIKE ? ESCAPE '\\' OR activity_logs.description ILIKE ? ESCAPE '\\' OR " + storeMatchSQL
					fullSQL, fullArgs := appendSemanticAuditClause(baseSQL, []interface{}{likePattern, likePattern, likePattern, likePattern, likePattern, likePattern, likePattern}, true, rawSearch)
					query = query.Where(fullSQL, fullArgs...)
				}
			} else {
				if isIPLike {
					query = query.Where("(activity_logs.ip_address ILIKE ? ESCAPE '\\' OR activity_logs.action ILIKE ? ESCAPE '\\' OR activity_logs.entity_title ILIKE ? ESCAPE '\\' OR activity_logs.description ILIKE ? ESCAPE '\\')",
						ipPrefixPattern, likePattern, likePattern, likePattern)
				} else {
					baseSQL := "activity_logs.entity_title ILIKE ? ESCAPE '\\' OR activity_logs.actor_name ILIKE ? ESCAPE '\\' OR activity_logs.action ILIKE ? ESCAPE '\\' OR activity_logs.description ILIKE ? ESCAPE '\\'"
					fullSQL, fullArgs := appendSemanticAuditClause(baseSQL, []interface{}{likePattern, likePattern, likePattern, likePattern}, true, rawSearch)
					query = query.Where(fullSQL, fullArgs...)
				}
			}
		} else {
			storeMatchSQL := "EXISTS (SELECT 1 FROM stores s WHERE s.id = activity_logs.store_id AND (LOWER(s.slug) LIKE LOWER(?) ESCAPE '\\' OR LOWER(s.store_title) LIKE LOWER(?) ESCAPE '\\'))"
			if hasNumericID {
				if includeActorEmailInSearch {
					query = query.Where("(activity_logs.id = ? OR activity_logs.store_id = ? OR activity_logs.entity_id = ? OR LOWER(activity_logs.entity_title) LIKE LOWER(?) ESCAPE '\\' OR "+storeMatchSQL+")",
						parsedID, parsedID, parsedID, likePattern, likePattern, likePattern)
				} else {
					query = query.Where("(activity_logs.id = ? OR activity_logs.entity_id = ? OR LOWER(activity_logs.entity_title) LIKE LOWER(?) ESCAPE '\\')",
						parsedID, parsedID, likePattern)
				}
			} else if includeActorEmailInSearch {
				if isIPLike {
					query = query.Where("(LOWER(activity_logs.ip_address) LIKE LOWER(?) ESCAPE '\\' OR LOWER(activity_logs.action) LIKE LOWER(?) ESCAPE '\\' OR LOWER(activity_logs.entity_title) LIKE LOWER(?) ESCAPE '\\' OR LOWER(activity_logs.actor_email) LIKE LOWER(?) ESCAPE '\\' OR LOWER(activity_logs.description) LIKE LOWER(?) ESCAPE '\\' OR "+storeMatchSQL+")",
						ipPrefixPattern, likePattern, likePattern, likePattern, likePattern, likePattern, likePattern)
				} else {
					baseSQL := "LOWER(activity_logs.entity_title) LIKE LOWER(?) ESCAPE '\\' OR LOWER(activity_logs.actor_name) LIKE LOWER(?) ESCAPE '\\' OR LOWER(activity_logs.actor_email) LIKE LOWER(?) ESCAPE '\\' OR LOWER(activity_logs.action) LIKE LOWER(?) ESCAPE '\\' OR LOWER(activity_logs.description) LIKE LOWER(?) ESCAPE '\\' OR " + storeMatchSQL
					fullSQL, fullArgs := appendSemanticAuditClause(baseSQL, []interface{}{likePattern, likePattern, likePattern, likePattern, likePattern, likePattern, likePattern}, false, rawSearch)
					query = query.Where(fullSQL, fullArgs...)
				}
			} else {
				if isIPLike {
					query = query.Where("(LOWER(activity_logs.ip_address) LIKE LOWER(?) ESCAPE '\\' OR LOWER(activity_logs.action) LIKE LOWER(?) ESCAPE '\\' OR LOWER(activity_logs.entity_title) LIKE LOWER(?) ESCAPE '\\' OR LOWER(activity_logs.description) LIKE LOWER(?) ESCAPE '\\')",
						ipPrefixPattern, likePattern, likePattern, likePattern)
				} else {
					baseSQL := "LOWER(activity_logs.entity_title) LIKE LOWER(?) ESCAPE '\\' OR LOWER(activity_logs.actor_name) LIKE LOWER(?) ESCAPE '\\' OR LOWER(activity_logs.action) LIKE LOWER(?) ESCAPE '\\' OR LOWER(activity_logs.description) LIKE LOWER(?) ESCAPE '\\'"
					fullSQL, fullArgs := appendSemanticAuditClause(baseSQL, []interface{}{likePattern, likePattern, likePattern, likePattern}, false, rawSearch)
					query = query.Where(fullSQL, fullArgs...)
				}
			}
		}
	}
	return query
}

// enrichLegacySuperadminActorDisplay resolves human actor names/emails at read time
// for legacy pre-deploy superadmin rows that recorded actor_name = 'System',
// without mutating the append-only hash-chained activity_logs table.
func enrichLegacySuperadminActorDisplay(db *gorm.DB, logs []models.ActivityLog) {
	if db == nil || len(logs) == 0 {
		return
	}
	var targetIdx []int
	userIDSet := make(map[uint]struct{})
	needFallbackSuperadmin := false
	for i := range logs {
		role := strings.ToLower(strings.TrimSpace(logs[i].ActorRole))
		name := strings.TrimSpace(logs[i].ActorName)
		if role == "superadmin" && (name == "" || strings.EqualFold(name, "System")) {
			targetIdx = append(targetIdx, i)
			if logs[i].UserID != nil && *logs[i].UserID > 0 {
				userIDSet[*logs[i].UserID] = struct{}{}
			} else {
				needFallbackSuperadmin = true
			}
		}
	}
	if len(targetIdx) == 0 {
		return
	}

	type actorRow struct {
		ID    uint
		Name  string
		Email string
	}
	byID := make(map[uint]actorRow, len(userIDSet))
	if len(userIDSet) > 0 {
		ids := make([]uint, 0, len(userIDSet))
		for id := range userIDSet {
			ids = append(ids, id)
		}
		var rows []actorRow
		if err := db.Model(&models.User{}).Select("id, name, email").Where("id IN ?", ids).Scan(&rows).Error; err == nil {
			for _, r := range rows {
				byID[r.ID] = r
			}
		}
	}

	var fallback actorRow
	if needFallbackSuperadmin {
		_ = db.Model(&models.User{}).
			Select("id, name, email").
			Where("LOWER(COALESCE(platform_role, '')) = ?", "superadmin").
			Order("id ASC").
			Limit(1).
			Scan(&fallback).Error
	}

	for _, idx := range targetIdx {
		var resolved actorRow
		if logs[idx].UserID != nil && *logs[idx].UserID > 0 {
			if row, ok := byID[*logs[idx].UserID]; ok {
				resolved = row
			}
		}
		if strings.TrimSpace(resolved.Name) == "" {
			if fallback.ID == 0 && !needFallbackSuperadmin {
				needFallbackSuperadmin = true
				_ = db.Model(&models.User{}).
					Select("id, name, email").
					Where("LOWER(COALESCE(platform_role, '')) = ?", "superadmin").
					Order("id ASC").
					Limit(1).
					Scan(&fallback).Error
			}
			resolved = fallback
		}
		if cleanName := strings.TrimSpace(resolved.Name); cleanName != "" {
			logs[idx].ActorName = cleanName
		}
		curEmail := strings.TrimSpace(logs[idx].ActorEmail)
		if cleanEmail := strings.TrimSpace(resolved.Email); cleanEmail != "" && (curEmail == "" || strings.EqualFold(curEmail, "system@catavor.com")) {
			logs[idx].ActorEmail = cleanEmail
		}
	}
}

func writeAuditExportResponse(c *fiber.Ctx, db *gorm.DB, user *models.User, store *models.Store, isGlobal bool, filters activityLogFilterParams) error {
	format := strings.ToLower(strings.TrimSpace(c.Query("format", "csv")))
	if format != "json" && format != "csv" {
		format = "csv"
	}

	query := db.Model(&models.ActivityLog{})
	query = applyActivityLogFilters(query, filters, isGlobal)

	var logs []models.ActivityLog
	if err := query.Order("created_at DESC, id DESC").Limit(maxAuditExportRows).Find(&logs).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mengekspor data audit trail.",
		})
	}
	if isGlobal {
		enrichLegacySuperadminActorDisplay(db, logs)
	}

	var storeID *uint
	actorRole := user.PlatformStaffRoleLabel()
	actionName := "audit.logs_exported"
	category := "superadmin"
	entityType := "audit_log"
	entityTitle := fmt.Sprintf("Platform Audit Trail (%s)", strings.ToUpper(format))
	prefix := "catavor-audit-trail"
	if !isGlobal && store != nil {
		sID := store.ID
		storeID = &sID
		actorRole = "merchant"
		actionName = "activity_log.export"
		category = "security"
		entityTitle = store.StoreTitle
		prefix = fmt.Sprintf("catavor-activity-%s", store.Slug)
	}

	services.RecordActivity(services.RecordActivityParams{
		DB:          db,
		StoreID:     storeID,
		UserID:      &user.ID,
		ActorRole:   actorRole,
		ActorName:   user.Name,
		ActorEmail:  user.Email,
		Action:      actionName,
		Category:    category,
		EntityType:  entityType,
		EntityTitle: entityTitle,
		Description: fmt.Sprintf("Mengekspor %d rekaman audit trail ke format %s.", len(logs), strings.ToUpper(format)),
		Changes: map[string]interface{}{
			"format":       format,
			"record_count": len(logs),
			"category":     filters.Category,
			"role":         filters.Role,
		},
		IPAddress: c.IP(),
		UserAgent: c.Get("User-Agent"),
	})

	viewerLoc, viewerTz := resolveAuditViewerTimezone(c)
	dateStr := time.Now().In(viewerLoc).Format("20060102-1504")
	c.Set("Cache-Control", "no-store, no-cache, must-revalidate")

	if format == "json" {
		payload, err := json.MarshalIndent(fiber.Map{
			"exported_at_utc": time.Now().UTC().Format(time.RFC3339),
			"timezone":        viewerTz,
			"total_exported":  len(logs),
			"data":            logs,
		}, "", "  ")
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal membuat berkas JSON audit trail.",
			})
		}
		c.Set("Content-Type", "application/json; charset=utf-8")
		c.Set("Content-Disposition", fmt.Sprintf("attachment; filename=\"%s-%s.json\"", prefix, dateStr))
		return c.Send(payload)
	}

	var buf bytes.Buffer
	if err := services.ExportActivityLogsCSV(&buf, logs, viewerTz); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal membuat berkas CSV audit trail.",
		})
	}
	c.Set("Content-Type", "text/csv; charset=utf-8")
	c.Set("Content-Disposition", fmt.Sprintf("attachment; filename=\"%s-%s.csv\"", prefix, dateStr))
	return c.Send(buf.Bytes())
}

// GetStoreActivityLogs returns paginated activity logs for the merchant's active store.
func (h *ActivityLogHandler) GetStoreActivityLogs(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Autentikasi diperlukan.",
		})
	}

	activeStore, err := resolveMerchantAuditStore(h.db, c, user, false)
	if err != nil {
		return nil
	}

	page, _ := strconv.Atoi(c.Query("page", "1"))
	if page < 1 {
		page = 1
	}
	limit, _ := strconv.Atoi(c.Query("limit", "15"))
	if limit < 1 || limit > 50 {
		limit = 15
	}
	offset := (page - 1) * limit

	filters := parseActivityLogFilters(c, false)
	storeID := activeStore.ID
	filters.StoreID = &storeID

	query := applyActivityLogFilters(h.db.Model(&models.ActivityLog{}), filters, false)

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menghitung total log aktivitas.",
		})
	}

	var logs []models.ActivityLog
	if err := query.Order("created_at DESC, id DESC").Limit(limit).Offset(offset).Find(&logs).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memuat log aktivitas toko.",
		})
	}

	hasMore := int64(offset+len(logs)) < total

	return c.JSON(fiber.Map{
		"success":  true,
		"data":     logs,
		"page":     page,
		"limit":    limit,
		"total":    total,
		"has_more": hasMore,
	})
}

// ExportStoreActivityLogs exports tenant-scoped activity logs as CSV (BOM + formula safe) or JSON.
func (h *ActivityLogHandler) ExportStoreActivityLogs(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Autentikasi diperlukan.",
		})
	}

	activeStore, err := resolveMerchantAuditStore(h.db, c, user, false)
	if err != nil {
		return nil
	}

	filters := parseActivityLogFilters(c, false)
	storeID := activeStore.ID
	filters.StoreID = &storeID
	return writeAuditExportResponse(c, h.db, user, activeStore, false, filters)
}

// GetSuperadminAuditLogs returns system-wide audit logs across all stores (RBAC audit:logs:read).
func (h *ActivityLogHandler) GetSuperadminAuditLogs(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Autentikasi diperlukan.",
		})
	}

	// RBAC Permission Check
	if !services.GetRBACServiceForDB(h.db).HasPermission(user, "audit:logs:read") {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "FORBIDDEN_PERMISSION_REQUIRED",
			"message": "Akses ditolak: Anda memerlukan izin 'audit:logs:read' untuk melihat System Audit Trail.",
		})
	}

	page, _ := strconv.Atoi(c.Query("page", "1"))
	if page < 1 {
		page = 1
	}
	limit, _ := strconv.Atoi(c.Query("limit", "20"))
	if limit < 1 || limit > 100 {
		limit = 20
	}
	offset := (page - 1) * limit

	filters := parseActivityLogFilters(c, true)
	query := applyActivityLogFilters(h.db.Model(&models.ActivityLog{}), filters, true)

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menghitung total system audit logs.",
		})
	}

	var logs []models.ActivityLog
	if err := query.Order("created_at DESC, id DESC").Limit(limit).Offset(offset).Find(&logs).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memuat system audit logs.",
		})
	}
	enrichLegacySuperadminActorDisplay(h.db, logs)

	log.Info().
		Uint("actor_id", user.ID).
		Str("actor_email", user.Email).
		Str("role_filter", filters.Role).
		Str("category_filter", filters.Category).
		Int64("total_matched", total).
		Msg("audit_logs_read")

	hasMore := int64(offset+len(logs)) < total

	return c.JSON(fiber.Map{
		"success":  true,
		"data":     logs,
		"page":     page,
		"limit":    limit,
		"total":    total,
		"has_more": hasMore,
	})
}

// ExportSuperadminAuditLogs exports system-wide audit logs to CSV/JSON with RBAC & audit tracking.
func (h *ActivityLogHandler) ExportSuperadminAuditLogs(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Autentikasi diperlukan.",
		})
	}

	if !services.GetRBACServiceForDB(h.db).HasPermission(user, "audit:logs:read") {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "FORBIDDEN_PERMISSION_REQUIRED",
			"message": "Akses ditolak: Anda memerlukan izin 'audit:logs:read' untuk mengekspor System Audit Trail.",
		})
	}

	filters := parseActivityLogFilters(c, true)
	return writeAuditExportResponse(c, h.db, user, nil, true, filters)
}

// VerifySuperadminAuditChain verifies hash-chain and HMAC integrity across activity logs.
func (h *ActivityLogHandler) VerifySuperadminAuditChain(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Autentikasi diperlukan.",
		})
	}

	if !services.GetRBACServiceForDB(h.db).HasPermission(user, "audit:logs:read") {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"code":    "FORBIDDEN_PERMISSION_REQUIRED",
			"message": "Akses ditolak: Anda memerlukan izin 'audit:logs:read' untuk memverifikasi integritas audit trail.",
		})
	}

	limit, _ := strconv.Atoi(c.Query("limit", "5000"))
	report, err := services.VerifyActivityLogChain(h.db, limit)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memverifikasi integritas rantai audit trail.",
		})
	}

	services.RecordActivity(services.RecordActivityParams{
		DB:          h.db,
		UserID:      &user.ID,
		ActorRole:   user.PlatformStaffRoleLabel(),
		ActorName:   user.Name,
		ActorEmail:  user.Email,
		Action:      "audit.chain_verified",
		Category:    "security",
		EntityType:  "audit_log",
		EntityTitle: "Audit Chain Verification",
		Description: fmt.Sprintf("Verifikasi rantai hash audit trail: intact=%v, checked=%d, chained=%d.", report.Intact, report.CheckedCount, report.ChainedCount),
		Changes: map[string]interface{}{
			"intact":                 report.Intact,
			"checked_count":          report.CheckedCount,
			"chained_count":          report.ChainedCount,
			"unchained_legacy_count": report.UnchainedLegacyCount,
			"last_chain_seq":         report.LastChainSeq,
		},
		IPAddress: c.IP(),
		UserAgent: c.Get("User-Agent"),
	})

	return c.JSON(fiber.Map{
		"success": true,
		"data":    report,
	})
}

// GetActivitySummary returns activity counts by category for the last 30 days.
func (h *ActivityLogHandler) GetActivitySummary(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Autentikasi diperlukan.",
		})
	}

	activeStore, err := resolveMerchantAuditStore(h.db, c, user, true)
	if err != nil {
		return nil
	}

	thirtyDaysAgo := time.Now().UTC().AddDate(0, 0, -30)

	type CategoryCount struct {
		Category string `json:"category"`
		Count    int64  `json:"count"`
	}

	var counts []CategoryCount
	h.db.Model(&models.ActivityLog{}).
		Select("category, count(*) as count").
		Where("store_id = ? AND created_at >= ?", activeStore.ID, thirtyDaysAgo).
		Group("category").
		Scan(&counts)

	summary := map[string]int64{
		"security":   0,
		"catalog":    0,
		"store":      0,
		"billing":    0,
		"moderation": 0,
		"total":      0,
	}

	for _, item := range counts {
		key := strings.ToLower(strings.TrimSpace(item.Category))
		if key != "" {
			summary[key] = item.Count
		}
		summary["total"] += item.Count
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data":    summary,
	})
}
