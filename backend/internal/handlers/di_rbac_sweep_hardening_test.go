package handlers

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/services"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func w4OpenSharedMemoryDB(t *testing.T, prefix string) *gorm.DB {
	t.Helper()
	dsn := fmt.Sprintf("file:%s_%d?mode=memory&cache=shared", prefix, time.Now().UnixNano())
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open shared sqlite %s: %v", prefix, err)
	}
	return db
}

func w4MigrateCommonTables(t *testing.T, db *gorm.DB) {
	t.Helper()
	if err := db.AutoMigrate(
		&models.User{},
		&models.UserSession{},
		&models.Store{},
		&models.Product{},
		&models.Setting{},
		&models.ActivityLog{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
		&models.Notification{},
		&models.NotificationRecipient{},
		&models.NotificationRead{},
	); err != nil {
		t.Fatalf("automigrate common tables: %v", err)
	}
}

func w4ParseJSONBody(t *testing.T, body string) map[string]interface{} {
	t.Helper()
	var out map[string]interface{}
	if err := json.Unmarshal([]byte(body), &out); err != nil {
		t.Fatalf("unmarshal json body=%q: %v", body, err)
	}
	return out
}

func w4ContainsString(items []interface{}, want string) bool {
	for _, it := range items {
		if s, ok := it.(string); ok && s == want {
			return true
		}
	}
	return false
}

func TestW4RBACHandler_DIRBACFullCRUDAndGuards(t *testing.T) {
	w3WithNilGlobalDB(t)
	db := w4OpenSharedMemoryDB(t, "w4_rbac_crud")
	w4MigrateCommonTables(t, db)

	w3SeedRBACRole(t, db, "superadmin", "finance:orders:read", "audit:logs:read", "support:tickets:read")
	w3SeedRBACRole(t, db, "finance", "finance:orders:read")
	w3SeedRBACRole(t, db, "support", "support:tickets:read")

	now := time.Now().UTC()
	superUser := models.User{
		Name:            "W4 Superadmin",
		Email:           "w4-super@test.com",
		PlatformRole:    "superadmin",
		EmailVerifiedAt: &now,
	}
	mustCreate(t, db, &superUser)

	supportUser := models.User{
		Name:            "W4 Support",
		Email:           "w4-support@test.com",
		PlatformRole:    "support",
		EmailVerifiedAt: &now,
	}
	mustCreate(t, db, &supportUser)

	// 1. Nil-safe fallback on direct struct construction (&RBACHandler{db: db})
	bareHandler := &RBACHandler{db: db}
	bareApp := fiber.New()
	bareApp.Get("/matrix", bareHandler.GetMatrix)
	bareApp.Post("/revoke-nil", (&RBACHandler{}).RevokeStaff)

	resp, body := doHardeningReq(t, bareApp, http.MethodGet, "/matrix", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"finance:orders:read"`) {
		t.Fatalf("bare RBACHandler GetMatrix status=%d body=%s", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, bareApp, http.MethodPost, "/revoke-nil", `{}`, nil)
	if resp.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("nil-db RevokeStaff status=%d body=%s, want 503", resp.StatusCode, body)
	}

	// 2. Full CRUD via NewRBACHandler(db) with database.DB == nil
	h := NewRBACHandler(db)
	var currentActor interface{}
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		if currentActor != nil {
			c.Locals("user", currentActor)
		}
		return c.Next()
	})
	app.Get("/me/permissions", h.GetMyPermissions)
	app.Get("/matrix", h.GetMatrix)
	app.Put("/matrix", h.UpdateMatrix)
	app.Get("/staff", h.GetStaff)
	app.Post("/staff", h.CreateStaff)
	app.Post("/staff/assign", h.AssignStaff)
	app.Post("/staff/revoke", h.RevokeStaff)
	app.Delete("/staff/:id", h.RevokeStaff)
	app.Post("/roles", h.CreateRole)
	app.Put("/roles/:slug", h.UpdateRole)
	app.Delete("/roles/:slug", h.DeleteRole)

	// Wrong-type Locals("user") must return 401 without panic
	currentActor = "wrong-type-user"
	resp, body = doHardeningReq(t, app, http.MethodGet, "/me/permissions", "", nil)
	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("wrong-type user GetMyPermissions status=%d body=%s, want 401", resp.StatusCode, body)
	}

	// Superadmin GetMyPermissions
	currentActor = &superUser
	resp, body = doHardeningReq(t, app, http.MethodGet, "/me/permissions", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"is_superadmin":true`) {
		t.Fatalf("superadmin GetMyPermissions status=%d body=%s", resp.StatusCode, body)
	}

	// UpdateMatrix validation + forbidden + success
	resp, _ = doHardeningReq(t, app, http.MethodPut, "/matrix", `{bad`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("UpdateMatrix bad JSON status=%d, want 400", resp.StatusCode)
	}
	resp, _ = doHardeningReq(t, app, http.MethodPut, "/matrix", `{"role_slug":""}`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("UpdateMatrix empty slug status=%d, want 400", resp.StatusCode)
	}
	currentActor = &supportUser
	resp, _ = doHardeningReq(t, app, http.MethodPut, "/matrix", `{"role_slug":"finance","permission_keys":["finance:orders:read"]}`, nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("UpdateMatrix non-superadmin status=%d, want 403", resp.StatusCode)
	}
	currentActor = &superUser
	resp, body = doHardeningReq(t, app, http.MethodPut, "/matrix", `{"role_slug":"finance","permission_keys":["finance:orders:read","audit:logs:read"]}`, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("UpdateMatrix superadmin status=%d body=%s, want 200", resp.StatusCode, body)
	}

	// CreateRole + UpdateRole
	resp, _ = doHardeningReq(t, app, http.MethodPost, "/roles", `{bad`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("CreateRole bad JSON status=%d, want 400", resp.StatusCode)
	}
	resp, body = doHardeningReq(t, app, http.MethodPost, "/roles", `{"slug":"auditor_ops","name":"Auditor Ops","description":"Read audit logs","permission_keys":["audit:logs:read"]}`, nil)
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("CreateRole status=%d body=%s, want 201", resp.StatusCode, body)
	}
	resp, _ = doHardeningReq(t, app, http.MethodPut, "/roles/auditor_ops", `{bad`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("UpdateRole bad JSON status=%d, want 400", resp.StatusCode)
	}
	resp, body = doHardeningReq(t, app, http.MethodPut, "/roles/auditor_ops", `{"name":"Auditor Ops Senior","description":"Audit + support","has_permissions":true,"permission_keys":["audit:logs:read","support:tickets:read"]}`, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("UpdateRole status=%d body=%s, want 200", resp.StatusCode, body)
	}

	// CreateStaff + GetStaff + GetMyPermissions for custom staff role
	resp, _ = doHardeningReq(t, app, http.MethodPost, "/staff", `{bad`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("CreateStaff bad JSON status=%d, want 400", resp.StatusCode)
	}
	// Creating staff runs the production bcrypt work factor even under -race.
	resp, body = doHardeningReqWithin(t, app, 10*time.Second, http.MethodPost, "/staff", `{"name":"Ops Auditor","email":"w4-ops@test.com","password":"K4t4v0r#Rbac9xQm","role_slug":"auditor_ops"}`, nil)
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("CreateStaff status=%d body=%s, want 201", resp.StatusCode, body)
	}
	var createdStaff models.User
	if err := db.Where("email = ?", "w4-ops@test.com").First(&createdStaff).Error; err != nil {
		t.Fatalf("load created staff: %v", err)
	}
	if cost, err := bcrypt.Cost([]byte(createdStaff.Password)); err != nil || cost < 12 {
		t.Fatalf("staff bcrypt cost = %d, want at least 12 (err=%v)", cost, err)
	}

	currentActor = &createdStaff
	resp, body = doHardeningReq(t, app, http.MethodGet, "/me/permissions", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"is_admin":true`) || !strings.Contains(body, `"audit:logs:read"`) {
		t.Fatalf("custom staff GetMyPermissions status=%d body=%s", resp.StatusCode, body)
	}

	currentActor = &superUser
	resp, body = doHardeningReq(t, app, http.MethodGet, "/staff", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"w4-ops@test.com"`) {
		t.Fatalf("GetStaff status=%d body=%s", resp.StatusCode, body)
	}

	// AssignStaff validation + success (re-assign via email alias)
	resp, _ = doHardeningReq(t, app, http.MethodPost, "/staff/assign", `{bad`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("AssignStaff bad JSON status=%d, want 400", resp.StatusCode)
	}
	resp, _ = doHardeningReq(t, app, http.MethodPost, "/staff/assign", `{"email":""}`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("AssignStaff empty status=%d, want 400", resp.StatusCode)
	}
	resp, body = doHardeningReq(t, app, http.MethodPost, "/staff/assign", `{"email":"w4-ops@test.com","role":"finance"}`, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("AssignStaff status=%d body=%s, want 200", resp.StatusCode, body)
	}

	// RevokeStaff: bad JSON, missing target, revoke by email, revoke by :id
	resp, _ = doHardeningReq(t, app, http.MethodPost, "/staff/revoke", `{bad`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("RevokeStaff bad JSON status=%d, want 400", resp.StatusCode)
	}
	resp, _ = doHardeningReq(t, app, http.MethodPost, "/staff/revoke", `{"email":"missing@test.com"}`, nil)
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("RevokeStaff missing email status=%d, want 400", resp.StatusCode)
	}
	resp, body = doHardeningReq(t, app, http.MethodPost, "/staff/revoke", `{"email":"w4-ops@test.com"}`, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("RevokeStaff by email status=%d body=%s, want 200", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, app, http.MethodDelete, fmt.Sprintf("/staff/%d", supportUser.ID), "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("RevokeStaff by :id status=%d body=%s, want 200", resp.StatusCode, body)
	}

	// DeleteRole success + not found
	resp, body = doHardeningReq(t, app, http.MethodDelete, "/roles/auditor_ops", "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("DeleteRole status=%d body=%s, want 200", resp.StatusCode, body)
	}
	resp, _ = doHardeningReq(t, app, http.MethodDelete, "/roles/nonexistent_role", "", nil)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("DeleteRole missing status=%d, want 404", resp.StatusCode)
	}
}

func TestW4ActivityLogHandler_DIRBACAndStoreLocalGuard(t *testing.T) {
	w3WithNilGlobalDB(t)
	db := w4OpenSharedMemoryDB(t, "w4_audit_di")
	w4MigrateCommonTables(t, db)

	w3SeedRBACRole(t, db, "finance", "audit:logs:read")
	w3SeedRBACRole(t, db, "support", "support:tickets:read")

	merchant := models.User{Name: "Merchant Audit", Email: "w4-merch-audit@test.com", PlatformRole: "merchant"}
	mustCreate(t, db, &merchant)
	activeStore := models.Store{UserID: merchant.ID, Slug: "w4-audit-active", StoreTitle: "Audit Active", Plan: "free", DormancyStatus: "active"}
	mustCreate(t, db, &activeStore)
	suspendedStore := models.Store{UserID: merchant.ID, Slug: "w4-audit-susp", StoreTitle: "Audit Suspended", Plan: "free", DormancyStatus: "suspended", IsSuspended: true}
	mustCreate(t, db, &suspendedStore)

	auditStaff := models.User{Name: "Audit Staff", Email: "w4-audit-staff@test.com", PlatformRole: "finance"}
	mustCreate(t, db, &auditStaff)
	noAuditStaff := models.User{Name: "No Audit Staff", Email: "w4-noaudit-staff@test.com", PlatformRole: "support"}
	mustCreate(t, db, &noAuditStaff)

	sID := activeStore.ID
	mustCreate(t, db, &models.ActivityLog{
		StoreID:     &sID,
		ActorRole:   "merchant",
		ActorName:   merchant.Name,
		ActorEmail:  merchant.Email,
		Action:      "product.created",
		Category:    "catalog",
		EntityType:  "product",
		EntityTitle: "Item A",
		Description: "Created item",
	})

	h := NewActivityLogHandler(db)
	var currentUser *models.User
	var currentStore interface{}
	app := fiber.New()
	app.Use(func(c *fiber.Ctx) error {
		if currentUser != nil {
			c.Locals("user", currentUser)
		}
		if currentStore != nil {
			c.Locals("store", currentStore)
		}
		return c.Next()
	})
	app.Get("/store/logs", h.GetStoreActivityLogs)
	app.Get("/store/summary", h.GetActivitySummary)
	app.Get("/admin/logs", h.GetSuperadminAuditLogs)
	app.Get("/admin/export", h.ExportSuperadminAuditLogs)
	app.Get("/admin/verify", h.VerifySuperadminAuditChain)

	// 1. Wrong-type Locals("store") safely falls back to DB lookup without panic
	currentUser = &merchant
	currentStore = "invalid-store-type"
	resp, body := doHardeningReq(t, app, http.MethodGet, "/store/logs", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"product.created"`) {
		t.Fatalf("wrong-type store local GetStoreActivityLogs status=%d body=%s", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, app, http.MethodGet, "/store/summary", "", nil)
	if resp.StatusCode != http.StatusOK || !strings.Contains(body, `"catalog":1`) {
		t.Fatalf("wrong-type store local GetActivitySummary status=%d body=%s", resp.StatusCode, body)
	}

	// 2. Suspended merchant store gets 403 STORE_SUSPENDED
	currentStore = &suspendedStore
	resp, body = doHardeningReq(t, app, http.MethodGet, "/store/logs", "", nil)
	if resp.StatusCode != http.StatusForbidden || !strings.Contains(body, "STORE_SUSPENDED") {
		t.Fatalf("suspended merchant logs status=%d body=%s, want 403 STORE_SUSPENDED", resp.StatusCode, body)
	}

	// 3. Staff with audit:logs:read reading merchant's store under database.DB == nil -> 200
	currentUser = &auditStaff
	currentStore = &activeStore
	resp, body = doHardeningReq(t, app, http.MethodGet, "/store/logs", "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("audit staff GetStoreActivityLogs status=%d body=%s, want 200", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, app, http.MethodGet, "/store/summary", "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("audit staff GetActivitySummary status=%d body=%s, want 200", resp.StatusCode, body)
	}

	// 4. Staff WITHOUT audit:logs:read reading merchant's store -> 403 on logs & summary
	currentUser = &noAuditStaff
	resp, body = doHardeningReq(t, app, http.MethodGet, "/store/logs", "", nil)
	if resp.StatusCode != http.StatusForbidden {
		t.Fatalf("no-audit staff logs status=%d body=%s, want 403", resp.StatusCode, body)
	}
	resp, body = doHardeningReq(t, app, http.MethodGet, "/store/summary", "", nil)
	if resp.StatusCode != http.StatusForbidden || !strings.Contains(body, "ringkasan aktivitas") {
		t.Fatalf("no-audit staff summary status=%d body=%s, want 403", resp.StatusCode, body)
	}

	// 5. Superadmin audit endpoints under database.DB == nil
	currentUser = &auditStaff
	currentStore = nil
	for _, path := range []string{"/admin/logs", "/admin/export?format=json", "/admin/verify"} {
		resp, body = doHardeningReq(t, app, http.MethodGet, path, "", nil)
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("audit staff %s status=%d body=%s, want 200", path, resp.StatusCode, body)
		}
	}
	currentUser = &noAuditStaff
	for _, path := range []string{"/admin/logs", "/admin/export", "/admin/verify"} {
		resp, _ = doHardeningReq(t, app, http.MethodGet, path, "", nil)
		if resp.StatusCode != http.StatusForbidden {
			t.Fatalf("no-audit staff %s status=%d, want 403", path, resp.StatusCode)
		}
	}
}

func TestW4AuthAndStoreHandlers_DIRBACPermissions(t *testing.T) {
	w3WithNilGlobalDB(t)
	db := w4OpenSharedMemoryDB(t, "w4_auth_store_di")
	w4MigrateCommonTables(t, db)

	w3SeedRBACRole(t, db, "finance", "finance:orders:read", "finance:settings:manage")
	mustCreate(t, db, &models.Setting{Key: "platform_staff_mfa_required", Value: "false"})

	now := time.Now().UTC()
	staff := models.User{
		Name:              "W4 Finance Staff",
		Email:             "w4-fin-auth@test.com",
		PlatformRole:      "finance",
		EmailVerifiedAt:   &now,
		IsPasswordChanged: true,
		HasCustomPassword: true,
		TokenVersion:      1,
	}
	staff.Password = fixturePasswordHash(t, "K4t4v0r#Rbac9xQm")
	mustCreate(t, db, &staff)

	cfg := &config.Config{
		AppEnv:    "local",
		JWTSecret: "w4-test-jwt-secret-key-32-chars-minimum",
		AppURL:    "http://localhost:8080",
	}
	authHandler := NewAuthHandler(cfg, db, nil)

	// 1. Login returns permissions resolved from h.db even when database.DB == nil
	loginApp := fiber.New()
	loginApp.Post("/login", authHandler.Login)
	resp, body := doHardeningReq(t, loginApp, http.MethodPost, "/login", `{"email":"w4-fin-auth@test.com","password":"K4t4v0r#Rbac9xQm","portal":"admin"}`, nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("Login status=%d body=%s, want 200", resp.StatusCode, body)
	}
	parsed := w4ParseJSONBody(t, body)
	userMap, _ := parsed["user"].(map[string]interface{})
	perms, _ := userMap["permissions"].([]interface{})
	if !w4ContainsString(perms, "finance:orders:read") {
		t.Fatalf("Login user.permissions=%v, want finance:orders:read", perms)
	}

	// 2. VerifyToken returns permissions resolved from h.db when database.DB == nil
	verifyApp := fiber.New()
	verifyApp.Get("/verify", func(c *fiber.Ctx) error {
		c.Locals("user", &staff)
		return authHandler.VerifyToken(c)
	})
	resp, body = doHardeningReq(t, verifyApp, http.MethodGet, "/verify", "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("VerifyToken status=%d body=%s, want 200", resp.StatusCode, body)
	}
	parsed = w4ParseJSONBody(t, body)
	userMap, _ = parsed["user"].(map[string]interface{})
	perms, _ = userMap["permissions"].([]interface{})
	if !w4ContainsString(perms, "finance:orders:read") {
		t.Fatalf("VerifyToken user.permissions=%v, want finance:orders:read", perms)
	}

	// 3. RefreshToken returns permissions resolved from h.db when database.DB == nil
	jti := "w4-refresh-jti-001"
	exp := time.Now().UTC().Add(24 * time.Hour)
	mustCreate(t, db, &models.UserSession{
		UserID:       staff.ID,
		TokenID:      jti,
		DeviceName:   "w4-test",
		DeviceType:   "desktop",
		IPAddress:    "127.0.0.1",
		ExpiresAt:    exp,
		LastActiveAt: time.Now().UTC(),
	})
	refreshApp := fiber.New()
	refreshApp.Post("/refresh", func(c *fiber.Ctx) error {
		c.Locals("user", &staff)
		c.Locals("claims", &middleware.JWTClaims{
			UserID:            staff.ID,
			Email:             staff.Email,
			MfaVerified:       true,
			AuthAt:            jwt.NewNumericDate(time.Now().UTC()),
			AbsoluteExpiresAt: jwt.NewNumericDate(time.Now().UTC().Add(6 * 24 * time.Hour)),
			RegisteredClaims: jwt.RegisteredClaims{
				ID:        jti,
				ExpiresAt: jwt.NewNumericDate(exp),
			},
		})
		return authHandler.RefreshToken(c)
	})
	resp, body = doHardeningReq(t, refreshApp, http.MethodPost, "/refresh", "", nil)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("RefreshToken status=%d body=%s, want 200", resp.StatusCode, body)
	}
	parsed = w4ParseJSONBody(t, body)
	userMap, _ = parsed["user"].(map[string]interface{})
	perms, _ = userMap["permissions"].([]interface{})
	if !w4ContainsString(perms, "finance:orders:read") {
		t.Fatalf("RefreshToken user.permissions=%v, want finance:orders:read", perms)
	}

	// 4. StoreHandler helper buildSwitchUserPayload uses DI db cleanly
	if got := buildSwitchUserPayload(db, nil, nil); got != nil {
		t.Fatalf("buildSwitchUserPayload(nil) = %v, want nil", got)
	}
	switchPayload := buildSwitchUserPayload(db, &staff, nil)
	rawPerms, ok := switchPayload["permissions"].([]string)
	if !ok {
		t.Fatalf("buildSwitchUserPayload permissions type=%T, want []string", switchPayload["permissions"])
	}
	foundPerm := false
	for _, p := range rawPerms {
		if p == "finance:orders:read" {
			foundPerm = true
			break
		}
	}
	if !foundPerm {
		t.Fatalf("buildSwitchUserPayload permissions=%v, want finance:orders:read", rawPerms)
	}
}

func TestW4NotificationHandler_StreamDIRBACSupportFlag(t *testing.T) {
	w3WithNilGlobalDB(t)
	db := w4OpenSharedMemoryDB(t, "w4_notif_sse_di")
	w4MigrateCommonTables(t, db)

	w3SeedRBACRole(t, db, "support", "support:tickets:read")
	w3SeedRBACRole(t, db, "finance", "finance:orders:read")

	supportUser := models.User{Name: "SSE Support", Email: "w4-sse-sup@test.com", PlatformRole: "support"}
	mustCreate(t, db, &supportUser)
	financeUser := models.User{Name: "SSE Finance", Email: "w4-sse-fin@test.com", PlatformRole: "finance"}
	mustCreate(t, db, &financeUser)

	hub := services.GetNotificationHub()
	h := NewNotificationHandler(db, &config.Config{AppURL: "https://catavor.com"})

	runStreamProbe := func(user *models.User, sessionJTI, eventName string) string {
		app := fiber.New()
		app.Get("/stream", func(c *fiber.Ctx) error {
			c.Locals("user", user)
			c.Locals("claims", &middleware.JWTClaims{
				UserID:           user.ID,
				RegisteredClaims: jwt.RegisteredClaims{ID: sessionJTI},
			})
			return h.Stream(c)
		})

		done := make(chan struct{})
		go func() {
			defer close(done)
			deadline := time.Now().Add(2 * time.Second)
			for time.Now().Before(deadline) {
				time.Sleep(25 * time.Millisecond)
				hub.BroadcastTicketEvent(eventName, fiber.Map{"probe": eventName}, 0, 0, "support")
				time.Sleep(20 * time.Millisecond)
				if hub.DisconnectSession(sessionJTI) > 0 {
					return
				}
			}
		}()

		req := httptest.NewRequest(http.MethodGet, "/stream", nil)
		resp, err := app.Test(req, 5000)
		<-done
		if err != nil {
			t.Fatalf("SSE stream test %s: %v", eventName, err)
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("SSE stream %s status=%d, want 200", eventName, resp.StatusCode)
		}
		b, _ := io.ReadAll(resp.Body)
		return string(b)
	}

	// Staff with support:tickets:read in h.DB (while database.DB == nil) receives admin ticket events
	supBody := runStreamProbe(&supportUser, "w4-sse-jti-support", "w4_di_support_probe")
	if !strings.Contains(supBody, "event: connected") || !strings.Contains(supBody, "w4_di_support_probe") {
		t.Fatalf("support SSE body missing expected frames: %q", supBody)
	}

	// Staff without support:tickets:read in h.DB does NOT receive admin ticket events
	finBody := runStreamProbe(&financeUser, "w4-sse-jti-finance", "w4_di_finance_blocked")
	if !strings.Contains(finBody, "event: connected") {
		t.Fatalf("finance SSE body missing connected frame: %q", finBody)
	}
	if strings.Contains(finBody, "w4_di_finance_blocked") {
		t.Fatalf("finance SSE unexpectedly received support-only ticket event: %q", finBody)
	}
}
