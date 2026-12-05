package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/models"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func w3SetupReportDB(t *testing.T) *gorm.DB {
	t.Helper()
	dsn := fmt.Sprintf("file:w3_report_%d?mode=memory&cache=shared", time.Now().UnixNano())
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.Product{},
		&models.ProductImage{},
		&models.SubscriptionPlan{},
		&models.Report{},
		&models.Notification{},
		&models.ActivityLog{},
		&models.SupportTicket{},
		&models.BlacklistedSlug{},
		&models.UserSession{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
	); err != nil {
		t.Fatalf("automigrate report: %v", err)
	}
	return db
}

func TestW3ReportHandler_MetricsNilGuardAndActionURLBounds(t *testing.T) {
	// 1. Nil DB guard must never panic and must return all 10 zeroed keys
	nilMetrics := GetReportMetrics(nil)
	for _, k := range []string{"pending", "investigating", "re_review", "action_taken", "banned", "dismissed", "resolved", "item_count", "catalog_count", "total"} {
		v, ok := nilMetrics[k]
		if !ok || v != 0 {
			t.Fatalf("GetReportMetrics(nil)[%q] = (%d, %v), want (0, true)", k, v, ok)
		}
	}

	// 2. Populated DB metrics count all buckets accurately
	db := w3SetupReportDB(t)
	seedStatuses := []struct {
		st, tt, act string
	}{
		{"pending", "item", "none"},
		{"investigating", "item", "none"},
		{"re_review", "catalog", "none"},
		{"action_taken", "item", "item_locked"},
		{"banned", "catalog", "catalog_banned"},
		{"dismissed", "item", "none"},
		{"resolved", "catalog", "catalog_reactivated"},
	}
	for i, s := range seedStatuses {
		mustCreate(t, db, &models.Report{
			ReportNumber: fmt.Sprintf("RPT-W3-MET-%d", i+1),
			TargetType:   s.tt,
			StoreID:      1,
			StoreSlug:    "met-store",
			StoreTitle:   "Met Store",
			Status:       s.st,
			ActionTaken:  s.act,
		})
	}
	m := GetReportMetrics(db)
	if m["total"] != 7 || m["item_count"] != 4 || m["catalog_count"] != 3 || m["banned"] != 1 || m["resolved"] != 1 {
		t.Fatalf("unexpected GetReportMetrics(db): %+v", m)
	}

	// 3. buildBoundedModerationActionURL: empty query, notes skipped, >480 progressive key drop, and >480 basePath truncation
	if got := buildBoundedModerationActionURL("/toko/admin/help", [2]string{"notes", "ignored"}, [2]string{"empty", "   "}); got != "/toko/admin/help" {
		t.Fatalf("empty query url = %q, want /toko/admin/help", got)
	}
	longBase := "/" + strings.Repeat("a", 340) + "/admin/help"
	bounded := buildBoundedModerationActionURL(
		longBase,
		[2]string{"action", "appeal"},
		[2]string{"report", "RPT-20261205-ABC123"},
		[2]string{"target_type", "item"},
		[2]string{"target_name", strings.Repeat("Nama Panjang ", 10)},
		[2]string{"item_type", "Barang Fisik"},
		[2]string{"reason", strings.Repeat("Pelanggaran ", 10)},
	)
	if len(bounded) > 480 || !strings.Contains(bounded, "report=RPT-20261205-ABC123") {
		t.Fatalf("bounded url failed constraints: len=%d url=%q", len(bounded), bounded)
	}
	tooLongBase := "/" + strings.Repeat("x", 520)
	if got := buildBoundedModerationActionURL(tooLongBase, [2]string{"action", "appeal"}); len(got) != 480 {
		t.Fatalf("truncated basePath len=%d, want 480", len(got))
	}

	// 4. purgeBannedStore zero storeID no-op
	if err := purgeBannedStore(db, 0, "", "", "RPT-0", "spam", "Admin"); err != nil {
		t.Fatalf("purgeBannedStore(0) err=%v, want nil", err)
	}
}

func TestW3ReportHandler_CreateIndexShow_ValidationAndSiblings(t *testing.T) {
	// 1. Nil DB guards on CreateReport, Show, UpdateStatus
	nilH := NewReportHandler(nil)
	nilApp := fiber.New()
	nilApp.Post("/reports", nilH.CreateReport)
	nilApp.Get("/reports/:id", nilH.Show)
	nilApp.Put("/reports/:id", nilH.UpdateStatus)
	for _, ep := range []struct{ m, p string }{
		{http.MethodPost, "/reports"},
		{http.MethodGet, "/reports/1"},
		{http.MethodPut, "/reports/1"},
	} {
		if r, _ := doHardeningReq(t, nilApp, ep.m, ep.p, `{}`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusServiceUnavailable {
			t.Fatalf("nil DB %s %s status=%d, want 503", ep.m, ep.p, r.StatusCode)
		}
	}

	db := w3SetupReportDB(t)
	owner := models.User{Email: "w3-rpt-owner@test.com", Name: "Owner", PlatformRole: "merchant"}
	mustCreate(t, db, &owner)
	store := models.Store{UserID: owner.ID, Slug: "w3-rpt-store", StoreTitle: "Toko Lapor W3", Plan: "free"}
	mustCreate(t, db, &store)
	unnamedProd := models.Product{StoreID: store.ID, Name: "", ProductType: "fauna", IsActive: true}
	mustCreate(t, db, &unnamedProd)

	h := NewReportHandler(db)
	app := fiber.New()
	app.Post("/reports", h.CreateReport)
	app.Get("/reports", h.Index)
	app.Get("/reports/:id", h.Show)

	postRpt := func(payload string) (*http.Response, string) {
		return doHardeningReq(t, app, http.MethodPost, "/reports", payload, map[string]string{"Content-Type": "application/json"})
	}

	// Bad JSON -> 400
	if r, _ := postRpt(`{bad`); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("bad json status=%d, want 400", r.StatusCode)
	}
	// Honeypot triggered -> 200 silent trap without DB row
	if r, b := postRpt(`{"website_hp":"https://spam.bot","target_type":"catalog"}`); r.StatusCode != http.StatusOK || !strings.Contains(b, "report_number") {
		t.Fatalf("honeypot status=%d body=%s", r.StatusCode, b)
	}
	var cnt int64
	db.Model(&models.Report{}).Count(&cnt)
	if cnt != 0 {
		t.Fatalf("honeypot inserted %d rows, want 0", cnt)
	}

	// Validation rejections -> 400 / 404
	for _, tc := range []struct {
		name string
		body string
		want int
	}{
		{"invalid_target_type", `{"target_type":"unknown","reason_category":"fraud","reason_label":"Penipuan","store_id":1}`, http.StatusBadRequest},
		{"missing_reason", `{"target_type":"catalog","store_id":1}`, http.StatusBadRequest},
		{"missing_store_identifier", `{"target_type":"catalog","reason_category":"fraud","reason_label":"Penipuan"}`, http.StatusBadRequest},
		{"store_id_not_found", `{"target_type":"catalog","reason_category":"fraud","reason_label":"Penipuan","store_id":99999}`, http.StatusNotFound},
		{"store_slug_not_found", `{"target_type":"catalog","reason_category":"fraud","reason_label":"Penipuan","store_slug":"toko-ga-ada"}`, http.StatusNotFound},
		{"invalid_email", `{"target_type":"catalog","reason_category":"fraud","reason_label":"Penipuan","store_slug":"w3-rpt-store","reporter_email":"not-an-email"}`, http.StatusBadRequest},
	} {
		r, b := postRpt(tc.body)
		if r.StatusCode != tc.want {
			t.Fatalf("%s status=%d body=%s, want %d", tc.name, r.StatusCode, b, tc.want)
		}
	}

	// Catalog report via store_slug + valid reporter_email -> 201, then duplicate within 24h -> 200 duplicate:true
	catPayload := `{"target_type":"catalog","store_slug":"w3-rpt-store","reason_category":"scam","reason_label":"Dugaan Penipuan","description":"Indikasi katalog fiktif","reporter_email":"pelapor1@test.com"}`
	r1, b1 := postRpt(catPayload)
	if r1.StatusCode != http.StatusCreated {
		t.Fatalf("catalog report status=%d body=%s, want 201", r1.StatusCode, b1)
	}
	rDup, bDup := postRpt(catPayload)
	if rDup.StatusCode != http.StatusOK || !strings.Contains(bDup, `"duplicate":true`) {
		t.Fatalf("duplicate catalog report status=%d body=%s", rDup.StatusCode, bDup)
	}

	// Item report via legacy fauna_id with unnamed product -> falls back to "Item Produk"
	itemPayload := fmt.Sprintf(`{"target_type":"item","store_id":%d,"fauna_id":%d,"reason_category":"prohibited","reason_label":"Satwa Dilindungi","description":"Tes fallback nama","reporter_email":"pelapor2@test.com"}`, store.ID, unnamedProd.ID)
	rItem, bItem := postRpt(itemPayload)
	if rItem.StatusCode != http.StatusCreated {
		t.Fatalf("legacy fauna_id report status=%d body=%s, want 201", rItem.StatusCode, bItem)
	}

	// Seed legacy item-name-only active & history reports and catalog history report for Show & Index sibling queries
	rNameActive1 := models.Report{ReportNumber: "RPT-W3-NAME-1", TargetType: "item", StoreID: store.ID, StoreSlug: store.Slug, StoreTitle: store.StoreTitle, ItemName: "Burung Langka", Status: "pending", ReasonCategory: "prohibited", ReasonLabel: "Terlarang"}
	rNameActive2 := models.Report{ReportNumber: "RPT-W3-NAME-2", TargetType: "item", StoreID: store.ID, StoreSlug: store.Slug, StoreTitle: store.StoreTitle, ItemName: "Burung Langka", Status: "investigating", ReasonCategory: "prohibited", ReasonLabel: "Terlarang"}
	rNameHist := models.Report{ReportNumber: "RPT-W3-NAME-H", TargetType: "item", StoreID: store.ID, StoreSlug: store.Slug, StoreTitle: store.StoreTitle, ItemName: "Burung Langka", Status: "dismissed", ReasonCategory: "prohibited", ReasonLabel: "Terlarang"}
	rCatHist := models.Report{ReportNumber: "RPT-W3-CAT-H", TargetType: "catalog", StoreID: store.ID, StoreSlug: store.Slug, StoreTitle: store.StoreTitle, Status: "resolved", ReasonCategory: "scam", ReasonLabel: "Scam"}
	for _, rpt := range []*models.Report{&rNameActive1, &rNameActive2, &rNameHist, &rCatHist} {
		mustCreate(t, db, rpt)
	}

	// Index filters + pagination clamps + empty search totalPages=1
	if r, b := doHardeningReq(t, app, http.MethodGet, fmt.Sprintf("/reports?page=0&limit=500&status=pending&reason_category=prohibited&target_type=item&store_id=%d&search=Burung", store.ID), "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, "RPT-W3-NAME-1") {
		t.Fatalf("Index filtered status=%d body=%s", r.StatusCode, b)
	}
	if r, b := doHardeningReq(t, app, http.MethodGet, "/reports?search=tidak-mungkin-ada-xyz999", "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, `"total_pages":1`) {
		t.Fatalf("Index empty status=%d body=%s", r.StatusCode, b)
	}

	// Show: not found -> 404; lookup by string report_number for item-name sibling matching; catalog sibling matching
	if r, _ := doHardeningReq(t, app, http.MethodGet, "/reports/RPT-NOPE-404", "", nil); r.StatusCode != http.StatusNotFound {
		t.Fatalf("Show missing status=%d, want 404", r.StatusCode)
	}
	if r, b := doHardeningReq(t, app, http.MethodGet, "/reports/RPT-W3-NAME-1", "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, "RPT-W3-NAME-2") || !strings.Contains(b, "RPT-W3-NAME-H") {
		t.Fatalf("Show item_name siblings status=%d body=%s", r.StatusCode, b)
	}
	var catRpt models.Report
	db.Where("target_type = ? AND status = ?", "catalog", "pending").First(&catRpt)
	if r, b := doHardeningReq(t, app, http.MethodGet, "/reports/"+catRpt.ReportNumber, "", nil); r.StatusCode != http.StatusOK || !strings.Contains(b, "RPT-W3-CAT-H") {
		t.Fatalf("Show catalog siblings status=%d body=%s", r.StatusCode, b)
	}
}

func TestW3ReportHandler_UpdateStatus_DIRBACFailsafesAndNotifications(t *testing.T) {
	w3WithNilGlobalDB(t)

	db := w3SetupReportDB(t)
	w3SeedRBACRole(t, db, "compliance_ro", "compliance:reports:manage")
	w3SeedRBACRole(t, db, "compliance", "compliance:reports:manage", "compliance:stores:suspend")

	owner := models.User{Email: "w3-mod-owner@test.com", Name: "Owner Mod", PlatformRole: "merchant"}
	staffNoSuspend := models.User{Email: "w3-mod-nosusp@test.com", Name: "Staff RO", PlatformRole: "compliance_ro"}
	staffCanSuspend := models.User{Email: "w3-mod-susp@test.com", Name: "Staff Suspend", PlatformRole: "compliance"}
	for _, u := range []*models.User{&owner, &staffNoSuspend, &staffCanSuspend} {
		mustCreate(t, db, u)
	}

	dom := "mod-w3.example.id"
	store := models.Store{UserID: owner.ID, Slug: "w3-mod-store", StoreTitle: "Toko Mod W3", Plan: "pro_business", CustomDomain: &dom}
	mustCreate(t, db, &store)

	prodWarn := models.Product{StoreID: store.ID, Name: "Produk Peringatan", ProductType: "physical", IsActive: true}
	prodFix := models.Product{StoreID: store.ID, Name: "Produk Koreksi", ProductType: "digital", IsActive: true}
	prodLock := models.Product{StoreID: store.ID, Name: "Produk Kunci", ProductType: "service", IsActive: true}
	prodBan := models.Product{StoreID: store.ID, Name: "Produk Ban", ProductType: "food", IsActive: true}
	for _, p := range []*models.Product{&prodWarn, &prodFix, &prodLock, &prodBan} {
		mustCreate(t, db, p)
	}

	// Open compliance support ticket that must auto-resolve on catalog_reactivated
	appealTicket := models.SupportTicket{
		TicketNumber: "TCK-W3-APPEAL-1",
		UserID:       owner.ID,
		StoreID:      &store.ID,
		Subject:      "Banding Pembekuan Katalog",
		Category:     "compliance",
		Priority:     "high",
		Status:       "open",
	}
	mustCreate(t, db, &appealTicket)

	h := NewReportHandler(db)
	var actor = &staffCanSuspend
	app := fiber.New()
	app.Put("/reports/:id", func(c *fiber.Ctx) error {
		if actor != nil {
			c.Locals("user", actor)
		}
		return h.UpdateStatus(c)
	})

	putMod := func(id string, payload map[string]any) (*http.Response, string) {
		raw, _ := json.Marshal(payload)
		return doHardeningReq(t, app, http.MethodPut, "/reports/"+id, string(raw), map[string]string{"Content-Type": "application/json"})
	}

	// 1. Not found -> 404; bad JSON -> 400
	if r, _ := putMod("RPT-MISSING-404", map[string]any{"status": "dismissed"}); r.StatusCode != http.StatusNotFound {
		t.Fatalf("missing report status=%d, want 404", r.StatusCode)
	}
	rCatalog := models.Report{
		ReportNumber: "RPT-W3-CAT-1", TargetType: "catalog", StoreID: 0, StoreSlug: store.Slug, StoreTitle: store.StoreTitle,
		ReasonCategory: "scam", ReasonLabel: "Pelanggaran Katalog", ReporterEmail: "rep-cat1@test.com", Status: "pending", ActionTaken: "none",
	}
	rCatalogSibling := models.Report{
		ReportNumber: "RPT-W3-CAT-2", TargetType: "catalog", StoreID: store.ID, StoreSlug: store.Slug, StoreTitle: store.StoreTitle,
		ReasonCategory: "scam", ReasonLabel: "Pelanggaran Katalog", ReporterEmail: "rep-cat2@test.com", Status: "pending", ActionTaken: "none",
	}
	mustCreate(t, db, &rCatalog)
	mustCreate(t, db, &rCatalogSibling)

	if r, _ := doHardeningReq(t, app, http.MethodPut, "/reports/RPT-W3-CAT-1", `{bad`, map[string]string{"Content-Type": "application/json"}); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("bad json status=%d, want 400", r.StatusCode)
	}

	// 2. DI RBAC regression (database.DB == nil!):
	// Staff without compliance:stores:suspend -> 403; staff WITH compliance:stores:suspend in h.db -> 200!
	actor = &staffNoSuspend
	if r, b := putMod("RPT-W3-CAT-1", map[string]any{"status": "action_taken", "admin_notes": "Suspend uji RBAC"}); r.StatusCode != http.StatusForbidden || !strings.Contains(b, "FORBIDDEN_PERMISSION_REQUIRED") {
		t.Fatalf("staff without suspend perm status=%d body=%s, want 403", r.StatusCode, b)
	}

	// Staff WITH compliance:stores:suspend in h.db executes catalog_suspended (auto-promoted from status=action_taken + empty action_taken, AND auto-resolves StoreID from StoreSlug!)
	actor = &staffCanSuspend
	if r, b := putMod("RPT-W3-CAT-1", map[string]any{"status": "action_taken", "admin_notes": "Penangguhan sementara katalog"}); r.StatusCode != http.StatusOK {
		t.Fatalf("DI RBAC suspend status=%d body=%s, want 200", r.StatusCode, b)
	}
	var stAfterSusp models.Store
	db.First(&stAfterSusp, store.ID)
	if !stAfterSusp.IsSuspended || stAfterSusp.DormancyStatus != "suspended" {
		t.Fatalf("store not suspended: %+v", stAfterSusp)
	}

	// Idempotency guard (L844): repeating exact same status/action/notes returns 200 immediately
	if r, b := putMod("RPT-W3-CAT-1", map[string]any{"status": "action_taken", "action_taken": "catalog_suspended", "admin_notes": "Penangguhan sementara katalog"}); r.StatusCode != http.StatusOK || !strings.Contains(b, "telah diproses sebelumnya") {
		t.Fatalf("idempotent update status=%d body=%s", r.StatusCode, b)
	}

	// In-place notification update (L1233-1260): updating admin_notes with same action updates existing notif without duplicating row
	var beforeNotifCount int64
	db.Model(&models.Notification{}).Where("target_id = ?", store.ID).Count(&beforeNotifCount)
	if r, b := putMod("RPT-W3-CAT-1", map[string]any{"status": "action_taken", "action_taken": "catalog_suspended", "admin_notes": "Catatan revisi penangguhan"}); r.StatusCode != http.StatusOK {
		t.Fatalf("in-place notif update status=%d body=%s", r.StatusCode, b)
	}
	var afterNotifCount int64
	db.Model(&models.Notification{}).Where("target_id = ?", store.ID).Count(&afterNotifCount)
	if afterNotifCount != beforeNotifCount {
		t.Fatalf("in-place notif duplicated rows: before=%d after=%d", beforeNotifCount, afterNotifCount)
	}

	// Catalog warning_issued + catalog_reactivated (auto-promoted from status=resolved + resolves appealTicket!)
	rCatWarn := models.Report{
		ReportNumber: "RPT-W3-CAT-WARN", TargetType: "catalog", StoreID: store.ID, StoreSlug: store.Slug, StoreTitle: store.StoreTitle,
		ReasonCategory: "info", ReasonLabel: "Info Kurang", Status: "pending", ActionTaken: "none",
	}
	mustCreate(t, db, &rCatWarn)
	if r, b := putMod("RPT-W3-CAT-WARN", map[string]any{"status": "action_taken", "action_taken": "warning_issued", "admin_notes": "Teguran profil"}); r.StatusCode != http.StatusOK {
		t.Fatalf("catalog warning status=%d body=%s", r.StatusCode, b)
	}
	if r, b := putMod("RPT-W3-CAT-1", map[string]any{"status": "resolved", "action_taken": "catalog_reactivated", "admin_notes": "Banding diterima"}); r.StatusCode != http.StatusOK {
		t.Fatalf("catalog reactivate status=%d body=%s", r.StatusCode, b)
	}
	var chkTicket models.SupportTicket
	db.First(&chkTicket, appealTicket.ID)
	if chkTicket.Status != "resolved" {
		t.Fatalf("appealTicket status=%q, want resolved after catalog_reactivated", chkTicket.Status)
	}

	// 3. Item enforcement matrix: warning_issued, item_needs_fix, item_locked (auto-promoted item_hidden), item_restored (auto-promoted from resolved), item_banned (auto-promoted from banned), duplicate-entity notif skip
	mkItemRpt := func(num string, pid uint, ptype, name string) models.Report {
		p := pid
		r := models.Report{
			ReportNumber: num, TargetType: "item", StoreID: store.ID, StoreSlug: store.Slug, StoreTitle: store.StoreTitle,
			ProductID: &p, FaunaID: &p, ItemName: name, ItemType: ptype,
			ReasonCategory: "policy", ReasonLabel: "Konten Item", ReporterEmail: "itemrep@test.com", Status: "pending", ActionTaken: "none",
		}
		mustCreate(t, db, &r)
		return r
	}

	rWarn1 := mkItemRpt("RPT-W3-IW-1", prodWarn.ID, "physical", prodWarn.Name)
	rWarn2 := mkItemRpt("RPT-W3-IW-2", prodWarn.ID, "physical", prodWarn.Name)
	rFix := mkItemRpt("RPT-W3-IFIX", prodFix.ID, "digital", prodFix.Name)
	rLock := mkItemRpt("RPT-W3-ILOCK", prodLock.ID, "service", prodLock.Name)
	rBan := mkItemRpt("RPT-W3-IBAN", prodBan.ID, "food", prodBan.Name)
	_ = rWarn1
	_ = rWarn2

	// warning_issued on item
	if r, b := putMod("RPT-W3-IW-1", map[string]any{"status": "action_taken", "action_taken": "warning_issued", "admin_notes": "Peringatan item"}); r.StatusCode != http.StatusOK {
		t.Fatalf("item warning status=%d body=%s", r.StatusCode, b)
	}
	// Second distinct report for same entity & same warning_issued within 24h hits duplicate-entity notification skip (L1270)
	if r, b := putMod("RPT-W3-IW-2", map[string]any{"status": "action_taken", "action_taken": "warning_issued", "admin_notes": "Peringatan item kedua"}); r.StatusCode != http.StatusOK {
		t.Fatalf("item warning dup-entity status=%d body=%s", r.StatusCode, b)
	}
	// item_needs_fix
	if r, b := putMod(rFix.ReportNumber, map[string]any{"status": "action_taken", "action_taken": "item_needs_fix", "admin_notes": "Perbaiki foto"}); r.StatusCode != http.StatusOK {
		t.Fatalf("item_needs_fix status=%d body=%s", r.StatusCode, b)
	}
	// status=action_taken with empty action_taken -> auto-promotes to item_hidden (locks item)
	if r, b := putMod(rLock.ReportNumber, map[string]any{"status": "action_taken", "admin_notes": "Kunci item"}); r.StatusCode != http.StatusOK {
		t.Fatalf("item auto-promote hidden status=%d body=%s", r.StatusCode, b)
	}
	// status=resolved with empty action_taken -> auto-promotes to item_restored
	rLockRestore := mkItemRpt("RPT-W3-IREST", prodLock.ID, "service", prodLock.Name)
	if r, b := putMod(rLockRestore.ReportNumber, map[string]any{"status": "resolved", "admin_notes": "Pulihkan item"}); r.StatusCode != http.StatusOK {
		t.Fatalf("item auto-promote restored status=%d body=%s", r.StatusCode, b)
	}
	// status=banned with empty action_taken -> auto-promotes to item_banned (soft deletes product)
	if r, b := putMod(rBan.ReportNumber, map[string]any{"status": "banned", "admin_notes": "Pelanggaran berat"}); r.StatusCode != http.StatusOK {
		t.Fatalf("item auto-promote banned status=%d body=%s", r.StatusCode, b)
	}
	var chkBan models.Product
	db.Unscoped().First(&chkBan, prodBan.ID)
	if chkBan.ModerationStatus != "banned" || !chkBan.DeletedAt.Valid {
		t.Fatalf("prodBan not banned/soft-deleted: status=%q deleted=%v", chkBan.ModerationStatus, chkBan.DeletedAt.Valid)
	}
}
