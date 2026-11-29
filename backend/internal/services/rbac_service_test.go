package services

import (
	"context"
	"errors"
	"testing"

	"catavor-backend/internal/models"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func rbacTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("buka sqlite rbac: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Store{},
		&models.UserSession{},
		&models.PlatformRole{},
		&models.PlatformPermission{},
		&models.PlatformRolePermission{},
		&models.ActivityLog{},
	); err != nil {
		t.Fatalf("migrasi rbac: %v", err)
	}
	sqlDB, _ := db.DB()
	sqlDB.SetMaxOpenConns(1)

	// Seed permissions & system roles
	perms := []models.PlatformPermission{
		{Key: "compliance:reports:manage", Group: "compliance", Name: "Kelola Laporan"},
		{Key: "support:tickets:read", Group: "support", Name: "Lihat Tiket"},
		{Key: "finance:orders:read", Group: "finance", Name: "Lihat Order"},
		{Key: "finance:orders:manage", Group: "finance", Name: "Validasi Order"},
		{Key: "finance:settings:manage", Group: "finance", Name: "Konfigurasi Pembayaran"},
		{Key: "finance:revenue:read", Group: "finance", Name: "Lihat Omzet"},
		{Key: "monetization:google:manage", Group: "monetization", Name: "Kelola AdSense"},
		{Key: "audit:logs:read", Group: "audit", Name: "Lihat Audit Log"},
		{Key: "system:admins:manage", Group: "system", Name: "Kelola Staf & RBAC"},
		{Key: "system:settings:manage", Group: "system", Name: "Kelola Master Settings"},
	}
	for i := range perms {
		if err := db.Create(&perms[i]).Error; err != nil {
			t.Fatalf("seed perm %s: %v", perms[i].Key, err)
		}
	}

	sysRoles := []models.PlatformRole{
		{Slug: "superadmin", Name: "Super Administrator", IsSystem: true},
		{Slug: "support", Name: "Customer Support", IsSystem: true},
		{Slug: "finance", Name: "Finance & Billing", IsSystem: true},
		{Slug: "content", Name: "Content & Marketing", IsSystem: true},
	}
	for i := range sysRoles {
		if err := db.Create(&sysRoles[i]).Error; err != nil {
			t.Fatalf("seed role %s: %v", sysRoles[i].Slug, err)
		}
	}

	return db
}

func TestRBACService_CustomRoleLifecycleAndDynamicStaff(t *testing.T) {
	db := rbacTestDB(t)
	useGlobalDB(t, db)
	svc := InitRBACService(db)
	t.Cleanup(func() { InitRBACService(nil) })

	root := &models.User{ID: 1, Name: "Root", Email: "root@catavor.local", PlatformRole: "superadmin"}
	if err := db.Create(root).Error; err != nil {
		t.Fatalf("seed root: %v", err)
	}

	// 1. Tolak slug reserved, built-in, atau format tidak sah
	for _, badSlug := range []string{"admin", "merchant", "superadmin", "support", "a", "Bad-Slug!", "audit log"} {
		if _, err := svc.CreateCustomRole(badSlug, "Bad Role", "desc", []string{"audit:logs:read"}, root); err == nil {
			t.Errorf("slug %q seharusnya ditolak", badSlug)
		}
	}

	// 2. Tolak Opsi A escalation (system:admins:manage) & unknown permission keys
	if _, err := svc.CreateCustomRole("escalated_role", "Escalated", "", []string{"system:admins:manage"}, root); !errors.Is(err, ErrRBACValidation) {
		t.Errorf("create custom role dengan system:admins:manage harus gagal ErrRBACValidation, dapat: %v", err)
	}
	if _, err := svc.CreateCustomRole("ghost_perm_role", "Ghost Perm", "", []string{"nonexistent:perm:key"}, root); !errors.Is(err, ErrRBACValidation) {
		t.Errorf("create custom role dengan permission key fiktif harus gagal ErrRBACValidation, dapat: %v", err)
	}

	// 3. Buat custom role valid secara atomik
	role, err := svc.CreateCustomRole("custom_auditor", "Auditor Internal", "Hanya audit & order", []string{"audit:logs:read", "finance:orders:read"}, root)
	if err != nil {
		t.Fatalf("CreateCustomRole valid gagal: %v", err)
	}
	if role.IsSystem {
		t.Error("custom role baru tidak boleh bertanda IsSystem=true")
	}

	// 4. Fail-open whitelist fix: models.IsPlatformStaffRole & HasPermission & GetUserPermissions wajib mengenali custom role!
	if !models.IsPlatformStaffRole("custom_auditor") {
		t.Fatal("models.IsPlatformStaffRole harus mengenali custom role yang terdaftar di DB")
	}
	if !models.IsPlatformStaffRole("  CUSTOM_AUDITOR ") {
		t.Fatal("models.IsPlatformStaffRole harus menormalisasi spasi & kapitalisasi pada custom role")
	}
	auditorUser := &models.User{ID: 10, Name: "Audi", Email: "audi@catavor.local", PlatformRole: "custom_auditor"}
	if err := db.Create(auditorUser).Error; err != nil {
		t.Fatalf("create auditor user: %v", err)
	}
	if !svc.HasPermission(auditorUser, "audit:logs:read") || !svc.HasPermission(auditorUser, "finance:orders:read") {
		t.Fatal("pemegang custom role harus memiliki permission miliknya")
	}
	if svc.HasPermission(auditorUser, "system:admins:manage") {
		t.Fatal("pemegang custom role tidak boleh mewarisi system:admins:manage")
	}
	perms := svc.GetUserPermissions(auditorUser)
	if len(perms) != 2 {
		t.Fatalf("GetUserPermissions(custom_auditor) = %v, want 2 keys", perms)
	}

	// 5. UpdateCustomRole mengubah metadata & menyinkronkan izin, sambil tetap memblokir Opsi A
	updatedPerms := []string{"audit:logs:read"}
	if _, err := svc.UpdateCustomRole("custom_auditor", "Auditor Senior", "Revisi deskripsi", &updatedPerms, root); err != nil {
		t.Fatalf("UpdateCustomRole gagal: %v", err)
	}
	if svc.HasPermission(auditorUser, "finance:orders:read") {
		t.Error("izin finance:orders:read seharusnya sudah dicabut setelah UpdateCustomRole")
	}
	badUpdatePerms := []string{"system:admins:manage"}
	if _, err := svc.UpdateCustomRole("custom_auditor", "Auditor Senior", "Hack", &badUpdatePerms, root); !errors.Is(err, ErrRBACValidation) {
		t.Errorf("UpdateCustomRole dengan system:admins:manage harus ditolak, dapat: %v", err)
	}

	// 6. System role tidak dapat di-update via UpdateCustomRole maupun dihapus via DeleteCustomRole
	if _, err := svc.UpdateCustomRole("support", "CS Hacked", "", nil, root); !errors.Is(err, ErrRBACConflict) {
		t.Errorf("UpdateCustomRole untuk system role harus 409 Conflict, dapat: %v", err)
	}
	if err := svc.DeleteCustomRole("support", root); !errors.Is(err, ErrRBACConflict) {
		t.Errorf("DeleteCustomRole untuk system role harus 409 Conflict, dapat: %v", err)
	}

	// 7. DeleteCustomRole ditolak (409 Conflict) selama masih ada user aktif memegang role tersebut
	if err := svc.DeleteCustomRole("custom_auditor", root); !errors.Is(err, ErrRBACConflict) {
		t.Errorf("DeleteCustomRole selagi ada staf aktif harus gagal 409 Conflict, dapat: %v", err)
	}

	// 8. Setelah staf di-revoke, custom role dapat dihapus bersih + tidak lagi dikenal IsPlatformStaffRole
	if err := svc.RevokeStaffRole(auditorUser.ID, root); err != nil {
		t.Fatalf("RevokeStaffRole gagal: %v", err)
	}
	if err := svc.DeleteCustomRole("custom_auditor", root); err != nil {
		t.Fatalf("DeleteCustomRole setelah tidak ada staf aktif gagal: %v", err)
	}
	if models.IsPlatformStaffRole("custom_auditor") {
		t.Error("custom role yang sudah dihapus tidak boleh masih dianggap staf oleh IsPlatformStaffRole")
	}
}

func TestRBACService_AntiSelfLastSuperadminAndMerchantIsolation(t *testing.T) {
	db := rbacTestDB(t)
	useGlobalDB(t, db)
	svc := InitRBACService(db)
	t.Cleanup(func() { InitRBACService(nil) })

	root := &models.User{ID: 1, Name: "Root", Email: "root@catavor.local", PlatformRole: "superadmin", TokenVersion: 1}
	merchant := &models.User{ID: 2, Name: "Toko", Email: "merchant@catavor.local", PlatformRole: "merchant"}
	supportUser := &models.User{ID: 3, Name: "CS", Email: "cs@catavor.local", PlatformRole: "support", TokenVersion: 1}
	db.Create(root)
	db.Create(merchant)
	db.Create(supportUser)
	db.Create(&models.Store{UserID: merchant.ID, Slug: "toko-m", StoreTitle: "Toko M"})

	// 1. AssignStaffRole ke email merchant ditolak 409 Conflict
	if err := svc.AssignStaffRole(merchant.Email, "support", root); !errors.Is(err, ErrRBACConflict) {
		t.Errorf("AssignStaffRole merchant seharusnya gagal Conflict, dapat: %v", err)
	}

	// 2. AssignStaffRole tidak boleh mengirim role "merchant" (harus pakai RevokeStaffRole)
	if err := svc.AssignStaffRole(supportUser.Email, "merchant", root); !errors.Is(err, ErrRBACValidation) {
		t.Errorf("AssignStaffRole ke 'merchant' harus gagal Validation, dapat: %v", err)
	}

	// 3. AssignStaffRole self-demotion superadmin ditolak Conflict
	if err := svc.AssignStaffRole(root.Email, "finance", root); !errors.Is(err, ErrRBACConflict) {
		t.Errorf("superadmin tidak boleh menurunkan role dirinya sendiri via AssignStaffRole: %v", err)
	}

	// 4. Anti last-superadmin protection lewat AssignStaffRole: buat superadmin kedua yang mencoba menurunkan root? Tunggu — jika cuma 1 superadmin, aktor lain tidak bisa assign; uji skenario 1 superadmin oleh dirinya sudah tertangkap, dan jika superadmin#2 bukan superadmin ia sudah tertolak actor gate. Jika ada 2 superadmin, turunkan 1 -> sukses; turunkan terakhir -> gagal self-demote!
	// Uji sukses AssignStaffRole menaikkan TokenVersion + Enforce TwoFactorEnforced + RevokeAllSessions
	if err := svc.AssignStaffRole(supportUser.Email, "finance", root); err != nil {
		t.Fatalf("AssignStaffRole support->finance gagal: %v", err)
	}
	var updated models.User
	db.First(&updated, supportUser.ID)
	if updated.PlatformRole != "finance" || !updated.TwoFactorEnforced || updated.TokenVersion <= 1 {
		t.Errorf("post-AssignStaffRole state invalid: role=%s twoFA=%v tokenVer=%d", updated.PlatformRole, updated.TwoFactorEnforced, updated.TokenVersion)
	}

	// 5. UpdateRolePermissions menolak superadmin & system:admins:manage
	if err := svc.UpdateRolePermissions("finance", []string{"system:admins:manage"}, root); !errors.Is(err, ErrRBACValidation) {
		t.Errorf("UpdateRolePermissions dengan system:admins:manage harus ditolak Validation, dapat: %v", err)
	}

	// 6. CreateStaffUser menolak role "merchant" & mencatat TwoFactorEnforced=true bahkan untuk custom role
	created, err := svc.CreateStaffUser(CreateStaffParams{
		Name:     "Finance Ops",
		Email:    "finops@catavor.local",
		Password: "K9v!mQ4#xL8zR2w",
		RoleSlug: "finance",
		Actor:    root,
	})
	if err != nil {
		t.Fatalf("CreateStaffUser valid gagal: %v", err)
	}
	if !created.TwoFactorEnforced || created.TokenVersion != 1 {
		t.Errorf("created staff user invariants invalid: TwoFactorEnforced=%v TokenVersion=%d", created.TwoFactorEnforced, created.TokenVersion)
	}
	if _, err := svc.CreateStaffUser(CreateStaffParams{
		Name:     "Merchant Bypass",
		Email:    "mbypass@catavor.local",
		Password: "K9v!mQ4#xL8zR2w",
		RoleSlug: "merchant",
		Actor:    root,
	}); !errors.Is(err, ErrRBACValidation) {
		t.Errorf("CreateStaffUser dengan role 'merchant' seharusnya ditolak Validation, dapat: %v", err)
	}
}

func TestRBACService_MatrixRolePermsStaffListAndSubscribers(t *testing.T) {
	db := rbacTestDB(t)
	svc := GetRBACServiceForDB(db)
	if svc == nil {
		t.Fatalf("GetRBACServiceForDB returned nil")
	}
	if globalSvc := GetRBACServiceForDB(nil); globalSvc == nil {
		t.Fatalf("GetRBACServiceForDB(nil) returned nil")
	}

	// StartRBACCacheSubscriber safely returns when Redis is unavailable.
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	StartRBACCacheSubscriber(ctx)

	root := &models.User{
		Name:         "Root Super",
		Email:        "root-rbac-w12@catavor.test",
		Password:     "hash",
		PlatformRole: "superadmin",
	}
	finUser := &models.User{
		Name:         "Staff Finance",
		Email:        "fin-rbac-w12@catavor.test",
		Password:     "hash",
		PlatformRole: "finance",
	}
	merchUser := &models.User{
		Name:         "Merchant Biasa",
		Email:        "merch-rbac-w12@catavor.test",
		Password:     "hash",
		PlatformRole: "merchant",
	}
	for _, u := range []*models.User{root, finUser, merchUser} {
		if err := db.Create(u).Error; err != nil {
			t.Fatalf("create user %s: %v", u.Email, err)
		}
	}

	// IsRegisteredStaffRole checks
	if !svc.IsRegisteredStaffRole("superadmin") || !svc.IsRegisteredStaffRole("finance") {
		t.Fatalf("expected builtin staff roles to be registered")
	}
	if svc.IsRegisteredStaffRole("merchant") || svc.IsRegisteredStaffRole("bad\x00role") || svc.IsRegisteredStaffRole("unknown_role") {
		t.Fatalf("unexpected positive IsRegisteredStaffRole on invalid/merchant slug")
	}

	// GetMatrix
	matrix, err := svc.GetMatrix()
	if err != nil {
		t.Fatalf("GetMatrix err=%v", err)
	}
	if len(matrix.Roles) != 4 || len(matrix.Permissions) != 10 {
		t.Fatalf("unexpected GetMatrix sizes: roles=%d perms=%d", len(matrix.Roles), len(matrix.Permissions))
	}

	// UpdateRolePermissions guards & valid update
	if err := svc.UpdateRolePermissions("", []string{"audit:logs:read"}, root); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("empty slug err=%v, want ErrRBACValidation", err)
	}
	if err := svc.UpdateRolePermissions("support", []string{"audit:logs:read"}, finUser); !errors.Is(err, ErrRBACForbidden) {
		t.Fatalf("non-superadmin err=%v, want ErrRBACForbidden", err)
	}
	if err := svc.UpdateRolePermissions("superadmin", []string{"audit:logs:read"}, root); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("superadmin target err=%v, want ErrRBACConflict", err)
	}
	if err := svc.UpdateRolePermissions("no_such_role", []string{"audit:logs:read"}, root); !errors.Is(err, ErrRBACNotFound) {
		t.Fatalf("unknown role err=%v, want ErrRBACNotFound", err)
	}
	if err := svc.UpdateRolePermissions("finance", []string{"finance:orders:read", "finance:revenue:read"}, root); err != nil {
		t.Fatalf("UpdateRolePermissions finance err=%v", err)
	}

	// GetUserPermissions & HasPermission
	if got := svc.GetUserPermissions(nil); len(got) != 0 {
		t.Fatalf("nil user perms=%v, want empty", got)
	}
	if got := svc.GetUserPermissions(merchUser); len(got) != 0 {
		t.Fatalf("merchant perms=%v, want empty", got)
	}
	if got := (&RBACService{}).GetUserPermissions(root); len(got) != 1 || got[0] != "*" {
		t.Fatalf("nil-db superadmin perms=%v, want [*]", got)
	}
	if got := svc.GetUserPermissions(root); len(got) != 10 {
		t.Fatalf("db superadmin perms=%d, want 10", len(got))
	}
	if got := svc.GetUserPermissions(finUser); len(got) != 2 {
		t.Fatalf("finance perms=%v, want 2 keys", got)
	}
	if !svc.HasPermission(finUser, "finance:orders:read") || svc.HasPermission(finUser, "system:settings:manage") {
		t.Fatalf("HasPermission mismatch for updated finance role")
	}

	// GetStaffList excludes merchant
	staffList, err := svc.GetStaffList()
	if err != nil {
		t.Fatalf("GetStaffList err=%v", err)
	}
	if len(staffList) != 2 {
		t.Fatalf("GetStaffList len=%d, want 2 (superadmin+finance)", len(staffList))
	}

	// CreateCustomRole -> UpdateCustomRole -> DeleteCustomRole guards & happy path
	custom, err := svc.CreateCustomRole("ops_auditor", "Ops Auditor", "Read audit logs", []string{"audit:logs:read"}, root)
	if err != nil {
		t.Fatalf("CreateCustomRole err=%v", err)
	}
	if !svc.IsRegisteredStaffRole(custom.Slug) {
		t.Fatalf("expected custom role %q registered", custom.Slug)
	}
	newPerms := []string{"audit:logs:read", "support:tickets:read"}
	updated, err := svc.UpdateCustomRole("ops_auditor", "Senior Ops Auditor", "Updated desc", &newPerms, root)
	if err != nil || updated.Name != "Senior Ops Auditor" {
		t.Fatalf("UpdateCustomRole got=(%+v, %v)", updated, err)
	}

	// Assign finance user to custom role, assert delete blocked while in use, then revoke & delete
	_ = db.Model(finUser).Update("platform_role", "ops_auditor").Error
	if err := svc.DeleteCustomRole("ops_auditor", root); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("DeleteCustomRole in-use err=%v, want ErrRBACConflict", err)
	}

	// RevokeStaffRole guards & happy revoke
	if err := svc.RevokeStaffRole(finUser.ID, finUser); !errors.Is(err, ErrRBACForbidden) {
		t.Fatalf("non-superadmin revoke err=%v, want ErrRBACForbidden", err)
	}
	if err := svc.RevokeStaffRole(999999, root); !errors.Is(err, ErrRBACNotFound) {
		t.Fatalf("missing user revoke err=%v, want ErrRBACNotFound", err)
	}
	if err := svc.RevokeStaffRole(root.ID, root); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("last superadmin/self revoke err=%v, want ErrRBACConflict", err)
	}
	if err := svc.RevokeStaffRole(finUser.ID, root); err != nil {
		t.Fatalf("RevokeStaffRole err=%v", err)
	}
	var demoted models.User
	_ = db.First(&demoted, finUser.ID).Error
	if demoted.PlatformRole != "merchant" || demoted.TokenVersion <= finUser.TokenVersion {
		t.Fatalf("unexpected demoted user state: role=%q tokenVersion=%d", demoted.PlatformRole, demoted.TokenVersion)
	}

	if err := svc.DeleteCustomRole("finance", root); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("DeleteCustomRole builtin err=%v, want ErrRBACConflict", err)
	}
	if err := svc.DeleteCustomRole("ops_auditor", root); err != nil {
		t.Fatalf("DeleteCustomRole ops_auditor err=%v", err)
	}
	if svc.IsRegisteredStaffRole("ops_auditor") {
		t.Fatalf("deleted custom role still registered in cache")
	}

	// AssignStaffRole validation, conflict, and valid promotion/switch paths
	if err := svc.AssignStaffRole("fin-rbac-w12@catavor.test", "support", finUser); !errors.Is(err, ErrRBACForbidden) {
		t.Fatalf("non-superadmin AssignStaffRole err=%v, want ErrRBACForbidden", err)
	}
	if err := svc.AssignStaffRole("", "support", root); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("empty target AssignStaffRole err=%v, want ErrRBACValidation", err)
	}
	if err := svc.AssignStaffRole("fin-rbac-w12@catavor.test", "merchant", root); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("reserved merchant AssignStaffRole err=%v, want ErrRBACValidation", err)
	}
	if err := svc.AssignStaffRole("nonexistent@catavor.test", "support", root); !errors.Is(err, ErrRBACNotFound) {
		t.Fatalf("missing user AssignStaffRole err=%v, want ErrRBACNotFound", err)
	}
	// Promote a plain non-merchant staff-eligible user without store records via AssignStaffRole
	staffCandidate := &models.User{
		Name:         "Candidate Ops",
		Email:        "cand-rbac-w12@catavor.test",
		Password:     "hash",
		PlatformRole: "content",
	}
	if err := db.Create(staffCandidate).Error; err != nil {
		t.Fatalf("create staffCandidate: %v", err)
	}
	if err := svc.AssignStaffRole("cand-rbac-w12@catavor.test", "missing_role", root); !errors.Is(err, ErrRBACNotFound) {
		t.Fatalf("missing role AssignStaffRole err=%v, want ErrRBACNotFound", err)
	}
	if err := svc.AssignStaffRole("cand-rbac-w12@catavor.test", "support", root); err != nil {
		t.Fatalf("valid AssignStaffRole err=%v", err)
	}
	if err := svc.AssignStaffRole(root.Email, "support", root); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("self-demotion AssignStaffRole err=%v, want ErrRBACConflict", err)
	}

	// CreateStaffUser guard & happy creation branches (default role -> support, duplicate staff conflict, unknown role)
	if _, err := svc.CreateStaffUser(CreateStaffParams{Name: "NoAuth", Email: "x@catavor.test", Password: "StrongPass!2026w12", Actor: finUser}); !errors.Is(err, ErrRBACForbidden) {
		t.Fatalf("non-superadmin CreateStaffUser err=%v, want ErrRBACForbidden", err)
	}
	if _, err := svc.CreateStaffUser(CreateStaffParams{Name: "", Email: "x@catavor.test", Password: "StrongPass!2026w12", Actor: root}); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("empty name CreateStaffUser err=%v, want ErrRBACValidation", err)
	}
	if _, err := svc.CreateStaffUser(CreateStaffParams{Name: "BadEmail", Email: "invalid-email", Password: "StrongPass!2026w12", Actor: root}); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("bad email CreateStaffUser err=%v, want ErrRBACValidation", err)
	}
	if _, err := svc.CreateStaffUser(CreateStaffParams{Name: "WeakPwd", Email: "weak@catavor.test", Password: "123", Actor: root}); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("weak pwd CreateStaffUser err=%v, want ErrRBACValidation", err)
	}
	if _, err := svc.CreateStaffUser(CreateStaffParams{Name: "DupStaff", Email: root.Email, Password: "StrongPass!2026w12", RoleSlug: "support", Actor: root}); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("duplicate staff CreateStaffUser err=%v, want ErrRBACConflict", err)
	}
	if _, err := svc.CreateStaffUser(CreateStaffParams{Name: "MissingRole", Email: "new-miss@catavor.test", Password: "StrongPass!2026w12", RoleSlug: "does_not_exist", Actor: root}); !errors.Is(err, ErrRBACNotFound) {
		t.Fatalf("missing role CreateStaffUser err=%v, want ErrRBACNotFound", err)
	}
	createdStaff, err := svc.CreateStaffUser(CreateStaffParams{Name: "New Default Support", Email: "support-default-w12@catavor.test", Password: "StrongPass!2026w12", RoleSlug: "", Actor: root})
	if err != nil || createdStaff.PlatformRole != "support" {
		t.Fatalf("default CreateStaffUser=(%+v, %v), want role support", createdStaff, err)
	}

	// UpdateCustomRole & DeleteCustomRole extra guards
	if _, err := svc.UpdateCustomRole("finance", "Hack", "", nil, finUser); !errors.Is(err, ErrRBACForbidden) {
		t.Fatalf("non-superadmin UpdateCustomRole err=%v, want ErrRBACForbidden", err)
	}
	if _, err := svc.UpdateCustomRole("", "", "", nil, root); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("empty UpdateCustomRole err=%v, want ErrRBACValidation", err)
	}
	if _, err := svc.UpdateCustomRole("ghost_role", "Ghost", "", nil, root); !errors.Is(err, ErrRBACNotFound) {
		t.Fatalf("missing UpdateCustomRole err=%v, want ErrRBACNotFound", err)
	}
	if _, err := svc.UpdateCustomRole("finance", "Mutated Sys", "", nil, root); !errors.Is(err, ErrRBACConflict) {
		t.Fatalf("system role UpdateCustomRole err=%v, want ErrRBACConflict", err)
	}
	if err := svc.DeleteCustomRole("superadmin", finUser); !errors.Is(err, ErrRBACForbidden) {
		t.Fatalf("non-superadmin DeleteCustomRole err=%v, want ErrRBACForbidden", err)
	}
	if err := svc.DeleteCustomRole("", root); !errors.Is(err, ErrRBACValidation) {
		t.Fatalf("empty DeleteCustomRole err=%v, want ErrRBACValidation", err)
	}
	if err := svc.DeleteCustomRole("ghost_role", root); !errors.Is(err, ErrRBACNotFound) {
		t.Fatalf("missing DeleteCustomRole err=%v, want ErrRBACNotFound", err)
	}
}
