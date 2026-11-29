package services

import (
	"testing"
	"time"

	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"strings"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// sessionTestDB menyiapkan DB in-memory berisi tabel user_sessions.
func sessionTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("buka sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.User{}, &models.UserSession{}); err != nil {
		t.Fatalf("migrasi: %v", err)
	}
	sqlDB, _ := db.DB()
	sqlDB.SetMaxOpenConns(1)
	return db
}

// useGlobalDB memasang database.DB selama test lalu mengembalikannya.
func useGlobalDB(t *testing.T, db *gorm.DB) {
	t.Helper()
	prev := database.DB
	database.DB = db
	t.Cleanup(func() { database.DB = prev })
}

// Regresi: RecordUserSession dipanggil sebagai `go services.RecordUserSession(...)`
// dari beberapa jalur login. Sebelum diperbaiki, database.DB yang nil membuat
// gorm.Create men-dereference nil pointer di dalam goroutine — panic jenis ini
// tidak tercakup recover middleware Fiber sehingga mematikan seluruh proses.
// Gejalanya sempat muncul sebagai kegagalan intermiten `go test` (flake).
func TestRecordUserSession_TanpaDBTidakPanik(t *testing.T) {
	useGlobalDB(t, nil)

	done := make(chan struct{})
	go func() {
		defer close(done)
		RecordUserSession(1, "token-nil-db", time.Now().Add(time.Hour), "127.0.0.1", "UA")
	}()

	select {
	case <-done:
	case <-time.After(5 * time.Second):
		t.Fatal("RecordUserSession menggantung")
	}
}

func TestTouchUserSession_TanpaDBTidakPanik(t *testing.T) {
	useGlobalDB(t, nil)

	done := make(chan struct{})
	go func() {
		defer close(done)
		TouchUserSession("token-nil-db", "127.0.0.1")
	}()

	select {
	case <-done:
	case <-time.After(5 * time.Second):
		t.Fatal("TouchUserSession menggantung")
	}
}

func TestRecordUserSession_MenyimpanSesi(t *testing.T) {
	db := sessionTestDB(t)
	useGlobalDB(t, db)

	expires := time.Now().Add(24 * time.Hour).UTC().Truncate(time.Second)
	RecordUserSession(7, "token-simpan", expires, "10.1.2.3", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)")

	var sess models.UserSession
	if err := db.Where("token_id = ?", "token-simpan").First(&sess).Error; err != nil {
		t.Fatalf("sesi tidak tersimpan: %v", err)
	}
	if sess.UserID != 7 {
		t.Errorf("user_id = %d, want 7", sess.UserID)
	}
	if sess.IPAddress != "10.1.2.3" {
		t.Errorf("ip = %q, want 10.1.2.3", sess.IPAddress)
	}
	if sess.IsRevoked {
		t.Error("sesi baru tidak boleh langsung revoked")
	}
	if sess.DeviceType == "" {
		t.Error("device_type harus terisi dari User-Agent")
	}
}

// Input tidak lengkap harus no-op, bukan menyimpan sesi setengah jadi.
func TestRecordUserSession_InputTidakLengkapDiabaikan(t *testing.T) {
	db := sessionTestDB(t)
	useGlobalDB(t, db)

	RecordUserSession(0, "token-x", time.Now().Add(time.Hour), "1.1.1.1", "UA")
	RecordUserSession(5, "", time.Now().Add(time.Hour), "1.1.1.1", "UA")

	var count int64
	db.Model(&models.UserSession{}).Count(&count)
	if count != 0 {
		t.Errorf("jumlah sesi = %d, want 0", count)
	}
}

func TestTouchUserSession_MemperbaruiSesiLama(t *testing.T) {
	db := sessionTestDB(t)
	useGlobalDB(t, db)

	old := time.Now().UTC().Add(-1 * time.Hour)
	sess := models.UserSession{
		UserID:       9,
		TokenID:      "token-touch",
		IPAddress:    "1.1.1.1",
		LastActiveAt: old,
		ExpiresAt:    time.Now().UTC().Add(time.Hour),
		IsRevoked:    false,
		CreatedAt:    old,
		UpdatedAt:    old,
	}
	if err := db.Create(&sess).Error; err != nil {
		t.Fatalf("seed sesi: %v", err)
	}

	TouchUserSession("token-touch", "9.9.9.9")

	var got models.UserSession
	if err := db.Where("token_id = ?", "token-touch").First(&got).Error; err != nil {
		t.Fatalf("baca sesi: %v", err)
	}
	if got.IPAddress != "9.9.9.9" {
		t.Errorf("ip = %q, want 9.9.9.9", got.IPAddress)
	}
	if !got.LastActiveAt.After(old) {
		t.Error("last_active_at harus bertambah")
	}
}

// Sesi yang baru saja aktif tidak perlu ditulis ulang (throttle 5 menit).
func TestTouchUserSession_Throttle(t *testing.T) {
	db := sessionTestDB(t)
	useGlobalDB(t, db)

	recent := time.Now().UTC().Add(-30 * time.Second)
	sess := models.UserSession{
		UserID:       10,
		TokenID:      "token-throttle",
		IPAddress:    "2.2.2.2",
		LastActiveAt: recent,
		ExpiresAt:    time.Now().UTC().Add(time.Hour),
		CreatedAt:    recent,
		UpdatedAt:    recent,
	}
	if err := db.Create(&sess).Error; err != nil {
		t.Fatalf("seed sesi: %v", err)
	}

	TouchUserSession("token-throttle", "8.8.8.8")

	var got models.UserSession
	db.Where("token_id = ?", "token-throttle").First(&got)
	if got.IPAddress != "2.2.2.2" {
		t.Errorf("ip = %q, want tetap 2.2.2.2 (throttled)", got.IPAddress)
	}
}

func TestRevokeSessionByTokenID(t *testing.T) {
	db := sessionTestDB(t)
	useGlobalDB(t, db)

	sess := models.UserSession{
		UserID:       15,
		TokenID:      "token-revoke-test",
		IPAddress:    "1.2.3.4",
		LastActiveAt: time.Now(),
		ExpiresAt:    time.Now().Add(24 * time.Hour),
		IsRevoked:    false,
		CreatedAt:    time.Now(),
		UpdatedAt:    time.Now(),
	}
	if err := db.Create(&sess).Error; err != nil {
		t.Fatalf("seed session: %v", err)
	}

	err := RevokeSessionByTokenID(db, "token-revoke-test")
	if err != nil {
		t.Fatalf("RevokeSessionByTokenID failed: %v", err)
	}

	var updated models.UserSession
	if err := db.Where("token_id = ?", "token-revoke-test").First(&updated).Error; err != nil {
		t.Fatalf("failed to find session: %v", err)
	}
	if !updated.IsRevoked {
		t.Error("expected session to be marked as revoked")
	}
	if updated.RevokedAt == nil {
		t.Error("expected RevokedAt to be populated")
	}
	if !database.IsTokenBlacklisted("token-revoke-test") {
		t.Error("expected token to be present in blacklist cache")
	}
}

func TestRevokeOtherSessionsForUser(t *testing.T) {
	db := sessionTestDB(t)
	useGlobalDB(t, db)

	now := time.Now().UTC()
	sessions := []models.UserSession{
		{UserID: 20, TokenID: "tok-1", ExpiresAt: now.Add(time.Hour), IsRevoked: false, LastActiveAt: now},
		{UserID: 20, TokenID: "tok-2", ExpiresAt: now.Add(time.Hour), IsRevoked: false, LastActiveAt: now},
		{UserID: 20, TokenID: "tok-keep", ExpiresAt: now.Add(time.Hour), IsRevoked: false, LastActiveAt: now},
		{UserID: 21, TokenID: "tok-other-user", ExpiresAt: now.Add(time.Hour), IsRevoked: false, LastActiveAt: now},
	}
	for _, s := range sessions {
		if err := db.Create(&s).Error; err != nil {
			t.Fatalf("seed session: %v", err)
		}
	}

	count, err := RevokeOtherSessionsForUser(db, 20, "tok-keep")
	if err != nil {
		t.Fatalf("RevokeOtherSessionsForUser error: %v", err)
	}
	if count != 2 {
		t.Errorf("expected 2 revoked sessions, got %d", count)
	}

	var activeCount int64
	db.Model(&models.UserSession{}).Where("user_id = ? AND is_revoked = false", 20).Count(&activeCount)
	if activeCount != 1 {
		t.Errorf("expected 1 remaining active session for user 20, got %d", activeCount)
	}

	var keep models.UserSession
	db.Where("token_id = ?", "tok-keep").First(&keep)
	if keep.IsRevoked {
		t.Error("tok-keep should NOT be revoked")
	}

	var otherUserSess models.UserSession
	db.Where("token_id = ?", "tok-other-user").First(&otherUserSess)
	if otherUserSess.IsRevoked {
		t.Error("sessions belonging to user 21 should NOT be revoked")
	}
}

func TestRecordUserSession_LRU_Eviction(t *testing.T) {
	db := sessionTestDB(t)
	useGlobalDB(t, db)

	baseTime := time.Now().Add(-10 * time.Hour)
	// Seed 10 active sessions for user 30
	for i := 1; i <= 10; i++ {
		s := models.UserSession{
			UserID:       30,
			TokenID:      "tok-lru-" + string(rune('A'+i-1)),
			ExpiresAt:    time.Now().Add(24 * time.Hour),
			LastActiveAt: baseTime.Add(time.Duration(i) * time.Hour),
			IsRevoked:    false,
		}
		if err := db.Create(&s).Error; err != nil {
			t.Fatalf("seed session %d: %v", i, err)
		}
	}

	// Now record the 11th session (should evict the oldest: tok-lru-A)
	RecordUserSession(30, "tok-lru-new", time.Now().Add(24*time.Hour), "127.0.0.1", "Mozilla/5.0")

	// Verify total active sessions for user 30 is exactly 10
	var activeCount int64
	db.Model(&models.UserSession{}).Where("user_id = ? AND is_revoked = false", 30).Count(&activeCount)
	if activeCount != 10 {
		t.Errorf("expected 10 active sessions after LRU eviction, got %d", activeCount)
	}

	// Verify the oldest session (tok-lru-A) is now revoked
	var oldest models.UserSession
	if err := db.Where("token_id = ?", "tok-lru-A").First(&oldest).Error; err != nil {
		t.Fatalf("find oldest session: %v", err)
	}
	if !oldest.IsRevoked {
		t.Error("expected oldest session tok-lru-A to be revoked via LRU")
	}
}

func TestCleanupExpiredUserSessions(t *testing.T) {
	db := sessionTestDB(t)
	useGlobalDB(t, db)

	now := time.Now()
	// Session expired 40 days ago
	oldExpired := models.UserSession{
		UserID:    40,
		TokenID:   "tok-expired-40d",
		ExpiresAt: now.AddDate(0, 0, -40),
		IsRevoked: true,
	}
	// Session expired 5 days ago (should not be purged yet, < 30 days retention)
	recentExpired := models.UserSession{
		UserID:    40,
		TokenID:   "tok-expired-5d",
		ExpiresAt: now.AddDate(0, 0, -5),
		IsRevoked: true,
	}
	// Session active expiring tomorrow
	active := models.UserSession{
		UserID:    40,
		TokenID:   "tok-active",
		ExpiresAt: now.Add(24 * time.Hour),
		IsRevoked: false,
	}

	db.Create(&oldExpired)
	db.Create(&recentExpired)
	db.Create(&active)

	deleted, err := CleanupExpiredUserSessions(db)
	if err != nil {
		t.Fatalf("CleanupExpiredUserSessions error: %v", err)
	}
	if deleted != 1 {
		t.Errorf("expected 1 session deleted, got %d", deleted)
	}

	var count int64
	db.Model(&models.UserSession{}).Where("user_id = ?", 40).Count(&count)
	if count != 2 {
		t.Errorf("expected 2 sessions remaining, got %d", count)
	}
}

func TestSessionService_RotateStrictGraceRevokeTxAndHelpers(t *testing.T) {
	// 1. Helpers: RegisterSessionFingerprintRevoker, resolveSessionBlacklistTTL, sanitizeSessionIP, runBackground
	var revoked []string
	RegisterSessionFingerprintRevoker(func(tid string) { revoked = append(revoked, tid) })
	t.Cleanup(func() { RegisterSessionFingerprintRevoker(nil) })

	invokeFingerprintRevoker("  ") // ignored
	invokeFingerprintRevoker("tok-fp-1")
	if len(revoked) != 1 || revoked[0] != "tok-fp-1" {
		t.Errorf("revoked callbacks = %v, want [tok-fp-1]", revoked)
	}

	now := time.Now().UTC()
	if ttl := resolveSessionBlacklistTTL(time.Time{}, now); ttl != defaultBlacklistFallbackTTL {
		t.Errorf("zero exp ttl = %v", ttl)
	}
	if ttl := resolveSessionBlacklistTTL(now.Add(-5*time.Minute), now); ttl != time.Minute {
		t.Errorf("expired ttl = %v, want 1m", ttl)
	}
	if ttl := resolveSessionBlacklistTTL(now.Add(2*time.Hour), now); ttl != 2*time.Hour {
		t.Errorf("future ttl = %v, want 2h", ttl)
	}

	if ip := sanitizeSessionIP(""); ip != "0.0.0.0" {
		t.Errorf("empty ip = %q", ip)
	}
	if ip := sanitizeSessionIP(" 203.0.113.5, 10.0.0.1 "); ip != "203.0.113.5" {
		t.Errorf("comma ip = %q", ip)
	}
	if ip := sanitizeSessionIP(strings.Repeat("1", 80)); len(ip) != 64 {
		t.Errorf("truncated ip len = %d, want 64", len(ip))
	}

	runBackground("panic_test", func() { panic("recovered cleanly") })

	// 2. DB lifecycle: RevokeUserSessionsTx, RotateUserSessionToken, Strict & StrictWithGrace, RevokeAll
	db := sessionTestDB(t)
	useGlobalDB(t, db)

	if _, err := RevokeUserSessionsTx(nil, 1, "", now); err != ErrSessionStorageUnavailable {
		t.Errorf("RevokeUserSessionsTx(nil) = %v", err)
	}
	if ids, err := RevokeUserSessionsTx(db, 0, "", now); err != nil || len(ids) != 0 {
		t.Errorf("RevokeUserSessionsTx(0) = (%v, %v)", ids, err)
	}

	exp := now.Add(24 * time.Hour)
	_, err := CreateDurableUserSession(db, 55, "tok-rot-1", exp, "198.51.100.1", "Mozilla/5.0")
	if err != nil {
		t.Fatalf("CreateDurableUserSession: %v", err)
	}
	_, err = CreateDurableUserSession(db, 55, "tok-keep-1", exp, "198.51.100.2", "Mozilla/5.0")
	if err != nil {
		t.Fatalf("CreateDurableUserSession keep: %v", err)
	}

	// Non-strict RotateUserSessionToken sets grace
	if err := RotateUserSessionToken(db, "tok-rot-1", "tok-rot-2", exp.Add(time.Hour), "198.51.100.3, 10.0.0.2"); err != nil {
		t.Fatalf("RotateUserSessionToken: %v", err)
	}
	var rotRow models.UserSession
	db.Where("token_id = ?", "tok-rot-2").First(&rotRow)
	if rotRow.PrevTokenID != "tok-rot-1" || rotRow.PrevTokenGraceUntil == nil {
		t.Errorf("non-strict rotate prev/grace = (%q, %v)", rotRow.PrevTokenID, rotRow.PrevTokenGraceUntil)
	}

	// StrictWithGrace guards & transitions
	useGlobalDB(t, nil)
	if err := RotateUserSessionTokenStrict(nil, 55, "tok-rot-2", "tok-rot-3", exp, ""); err != ErrSessionStorageUnavailable {
		t.Errorf("nil global+arg db = %v, want ErrSessionStorageUnavailable", err)
	}
	useGlobalDB(t, db)
	if err := RotateUserSessionTokenStrict(db, 0, "tok-rot-2", "tok-rot-3", exp, ""); err != ErrSessionInvalidInput {
		t.Errorf("zero userID strict = %v, want ErrSessionInvalidInput", err)
	}
	if err := RotateUserSessionTokenStrict(db, 55, "tok-missing", "tok-rot-3", exp, ""); err != ErrSessionNotFound {
		t.Errorf("missing token strict = %v, want ErrSessionNotFound", err)
	}

	// nil db arg falls back to global database.DB cleanly
	if err := RotateUserSessionTokenStrictWithGrace(nil, 55, "tok-rot-2", "tok-rot-3", exp.Add(2*time.Hour), "198.51.100.4", 45*time.Second); err != nil {
		t.Fatalf("StrictWithGrace: %v", err)
	}
	if err := RotateUserSessionTokenStrict(db, 55, "tok-rot-3", "tok-rot-4", exp.Add(3*time.Hour), "198.51.100.5"); err != nil {
		t.Fatalf("Strict without grace: %v", err)
	}
	var rotStrictRow models.UserSession
	db.Where("token_id = ?", "tok-rot-4").First(&rotStrictRow)
	if rotStrictRow.PrevTokenID != "" || rotStrictRow.PrevTokenGraceUntil != nil {
		t.Errorf("strict rotate should clear prev/grace, got (%q, %v)", rotStrictRow.PrevTokenID, rotStrictRow.PrevTokenGraceUntil)
	}

	// RevokeUserSessionsTx except tok-keep-1 returns tok-rot-4 and preserves tok-keep-1
	revIDs, err := RevokeUserSessionsTx(db, 55, "tok-keep-1", now)
	if err != nil || len(revIDs) != 1 || revIDs[0] != "tok-rot-4" {
		t.Errorf("RevokeUserSessionsTx = (%v, %v), want [tok-rot-4]", revIDs, err)
	}

	// RevokeAllSessionsForUser revokes remaining active session tok-keep-1
	if err := RevokeAllSessionsForUser(db, 55); err != nil {
		t.Fatalf("RevokeAllSessionsForUser: %v", err)
	}
	var remActive int64
	db.Model(&models.UserSession{}).Where("user_id = ? AND is_revoked = false", 55).Count(&remActive)
	if remActive != 0 {
		t.Errorf("remaining active sessions = %d, want 0", remActive)
	}
}
