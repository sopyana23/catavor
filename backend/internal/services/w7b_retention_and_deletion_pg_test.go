package services

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"catavor-backend/internal/storage"

	"gorm.io/datatypes"
	"gorm.io/gorm"
)

type w7bMockStorage struct {
	mu              sync.Mutex
	driverName      string
	deleteErr       error
	deletePrefixErr error
	deletedKeys     []string
	deletedPrefixes []string
}

func (m *w7bMockStorage) Upload(ctx context.Context, key string, r io.Reader, size int64, contentType string) (string, error) {
	return "/storage/" + strings.TrimLeft(key, "/"), nil
}

func (m *w7bMockStorage) Delete(ctx context.Context, key string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.deletedKeys = append(m.deletedKeys, key)
	return m.deleteErr
}

func (m *w7bMockStorage) DeletePrefix(ctx context.Context, prefix string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.deletedPrefixes = append(m.deletedPrefixes, prefix)
	return m.deletePrefixErr
}

func (m *w7bMockStorage) GetURL(key string) string {
	return "/storage/" + strings.TrimLeft(key, "/")
}

func (m *w7bMockStorage) GetDriverName() string {
	if m.driverName == "" {
		return "local"
	}
	return m.driverName
}

func (m *w7bMockStorage) Get(ctx context.Context, key string) (io.ReadCloser, string, int64, error) {
	return io.NopCloser(strings.NewReader("")), "application/octet-stream", 0, nil
}

func (m *w7bMockStorage) GetPresignedURL(ctx context.Context, key string, expiry time.Duration) (string, error) {
	return "/storage/" + strings.TrimLeft(key, "/"), nil
}

func (m *w7bMockStorage) ListObjects(ctx context.Context, prefix string) ([]storage.StoredObjectInfo, error) {
	return nil, nil
}

func TestW7b_StoreDeletionAndTicketRetention_UnitGuardsAndMediaScoping(t *testing.T) {
	ctx := context.Background()

	// 1. IsInternalStorageReference & StoreScopedPublicMediaKey & HardDeleteStorePublicMedia edge cases
	if IsInternalStorageReference("") || IsInternalStorageReference("https://cdn.external.example/photo.jpg") {
		t.Fatal("external or empty URL must not be classified as internal storage")
	}
	for _, internal := range []string{
		"/storage/stores/1/products/a.jpg",
		"storage/platform/logo.png",
		"stores/1/products/a.jpg",
		"private/support/1/doc.pdf",
		"billing/inv.pdf",
		"support/t1.png",
		"articles/cover.webp",
		"ad_proofs/p1.png",
	} {
		if !IsInternalStorageReference(internal) {
			t.Errorf("expected IsInternalStorageReference(%q) = true", internal)
		}
	}

	if got := StoreScopedPublicMediaKey("stores/5/products/..\\6/x.png", 5, "products"); got != "" {
		t.Errorf("expected backslash/traversal rejected, got %q", got)
	}
	if got := StoreScopedPublicMediaKey("stores/5/products/a:b.png", 5, "products"); got != "" {
		t.Errorf("expected colon rejected, got %q", got)
	}
	if got := StoreScopedPublicMediaKey("stores/5/billing/inv.pdf", 5, "", "billing", "private", "products"); got != "" {
		t.Errorf("expected billing subdir rejected, got %q", got)
	}
	if got := StoreScopedPublicMediaKey("private/stores/5/products/a.png", 5, "products"); got != "" {
		t.Errorf("expected private prefix rejected, got %q", got)
	}
	if got := StoreScopedPublicMediaKey("stores/5/rootfile.png", 5, "billing", "private", "products"); got != "stores/5/rootfile.png" {
		t.Errorf("expected root product file allowed, got %q", got)
	}
	if n, err := HardDeleteStorePublicMedia("https://cdn.external.example/a.png", 5, "products"); err != nil || n != 0 {
		t.Fatalf("out-of-scope HardDeleteStorePublicMedia = (%d, %v), want (0, nil)", n, err)
	}

	// 2. Closed DB & nil guards across store_deletion, ticket_retention, and item_retention
	closedDB := openW7bSQLiteDB(t, &models.User{}, &models.Store{}, &models.SupportTicket{}, &models.SupportMessage{}, &models.SupportAttachment{})
	if sqlDB, err := closedDB.DB(); err == nil {
		_ = sqlDB.Close()
	}

	if err := DeleteStoreRecords(closedDB, 1); err == nil {
		t.Fatal("expected DeleteStoreRecords error on closed DB")
	}
	if err := RemoveStoreMedia(ctx, closedDB, nil, nil, 1); err == nil {
		t.Fatal("expected RemoveStoreMedia error on closed DB")
	}
	if err := QueueClosedAccountMedia(nil, 1, []string{"support/a.png"}); err == nil {
		t.Fatal("expected error for nil tx")
	}
	if err := QueueClosedAccountMedia(closedDB, 0, nil); err == nil {
		t.Fatal("expected error for ownerID=0")
	}
	if err := RemoveClosedAccountMedia(ctx, nil, nil, nil, 1); err == nil {
		t.Fatal("expected error for nil db")
	}
	if err := RemoveClosedAccountMedia(ctx, closedDB, nil, nil, 0); err != nil {
		t.Fatalf("expected nil for ownerID=0, got %v", err)
	}
	if err := RemoveClosedAccountMedia(ctx, closedDB, nil, nil, 1); err == nil {
		t.Fatal("expected error on closed db")
	}

	// RemoveStoreMedia config/driver error paths on SQLite
	sqlDB := openW7bSQLiteDB(t, &models.User{}, &models.Store{})
	if err := sqlDB.Exec(`CREATE TABLE IF NOT EXISTS pending_store_media_deletions (store_id INTEGER PRIMARY KEY, last_attempt_at DATETIME)`).Error; err != nil {
		t.Fatal(err)
	}
	sqlDB.Exec("INSERT INTO pending_store_media_deletions(store_id) VALUES (55)")
	if err := RemoveStoreMedia(ctx, sqlDB, nil, nil, 55); err == nil {
		t.Fatal("expected error when both driver and cfg are nil")
	}
	badS3Cfg := &config.Config{StorageDriver: "s3"}
	if err := RemoveStoreMedia(ctx, sqlDB, nil, badS3Cfg, 55); err == nil {
		t.Fatal("expected NewStorageService error for incomplete S3 config")
	}
	failDrv := &w7bMockStorage{driverName: "local", deletePrefixErr: errors.New("prefix delete failed")}
	if err := RemoveStoreMedia(ctx, sqlDB, failDrv, &config.Config{StorageLocalRoot: t.TempDir(), StoragePrivateRoot: ""}, 55); err == nil {
		t.Fatal("expected DeletePrefix error propagated from RemoveStoreMedia")
	}

	// Optional symlink guard verification (skipped gracefully if Windows lacks symlink privilege)
	symRoot := t.TempDir()
	realTarget := t.TempDir()
	_ = os.MkdirAll(filepath.Join(symRoot, "stores"), 0o755)
	symPath := filepath.Join(symRoot, "stores", "55")
	if symErr := os.Symlink(realTarget, symPath); symErr == nil {
		err := RemoveStoreMedia(ctx, sqlDB, &w7bMockStorage{}, &config.Config{StorageLocalRoot: symRoot}, 55)
		if err == nil || !strings.Contains(err.Error(), "symbolic link") {
			t.Errorf("expected symlink refusal error, got %v", err)
		}
		safeRemoveDirIfNoSymlink(symPath)
		if _, lerr := os.Lstat(symPath); lerr != nil {
			t.Errorf("safeRemoveDirIfNoSymlink should preserve symlink: %v", lerr)
		}
	}
	safeRemoveDirIfNoSymlink("")
	safeRemoveDirIfNoSymlink(filepath.Join(t.TempDir(), "does-not-exist"))

	// 3. Ticket retention guards, DeleteOwnerTicketRecords, RemoveOwnerTicketFiles, PurgeUserTicketsAndAttachments
	if _, err := PreviewTicketRetention(nil, 45); err == nil {
		t.Fatal("expected PreviewTicketRetention(nil) error")
	}
	if _, err := PurgeExpiredClosedTickets(nil, nil); err == nil {
		t.Fatal("expected PurgeExpiredClosedTickets(nil) error")
	}
	if _, err := PurgeExpiredClosedTickets(closedDB, nil); err == nil {
		t.Fatal("expected PurgeExpiredClosedTickets closed DB error")
	}
	if _, _, err := DeleteOwnerTicketRecords(nil, 1); err == nil {
		t.Fatal("expected DeleteOwnerTicketRecords(nil) error")
	}
	if _, _, err := DeleteOwnerTicketRecords(sqlDB, 0); err == nil {
		t.Fatal("expected DeleteOwnerTicketRecords(userID=0) error")
	}
	if n, err := RemoveOwnerTicketFiles(ctx, nil, nil, nil); err != nil || n != 0 {
		t.Fatalf("empty keys should return (0, nil), got (%d, %v)", n, err)
	}
	if _, err := RemoveOwnerTicketFiles(ctx, nil, nil, []string{"support/a.png"}); err == nil {
		t.Fatal("expected error for nil db")
	}
	if _, err := RemoveOwnerTicketFiles(ctx, closedDB, nil, []string{"support/a.png"}); err == nil {
		t.Fatal("expected error on closed db")
	}
	if n, f, err := PurgeUserTicketsAndAttachments(sqlDB, nil, 0); err != nil || n != 0 || f != 0 {
		t.Fatalf("PurgeUserTicketsAndAttachments(0) = (%d, %d, %v)", n, f, err)
	}
	if _, _, err := PurgeUserTicketsAndAttachments(nil, nil, 1); err == nil {
		t.Fatal("expected error for nil db")
	}
	if _, _, err := PurgeUserTicketsAndAttachments(closedDB, nil, 1); err == nil {
		t.Fatal("expected error on closed db")
	}

	// SQLite ticket unit cases: empty key skip, out-of-namespace rejection, ref>0 skip, nil driver, delete error, local .fiber.gz cleanup
	tDB := openW7bSQLiteDB(t, &models.User{}, &models.Store{}, &models.SupportTicket{}, &models.SupportMessage{}, &models.SupportAttachment{})
	uEmpty := models.User{Name: "Ticket UEmpty", Email: "tuempty@example.invalid"}
	u1 := models.User{Name: "Ticket U1", Email: "tu1@example.invalid"}
	u2 := models.User{Name: "Ticket U2", Email: "tu2@example.invalid"}
	tDB.Create(&uEmpty)
	tDB.Create(&u1)
	tDB.Create(&u2)

	// Separate user for empty StorageKey+FileURL so unique partial index on storage_key does not collide with u1
	tkEmpty := models.SupportTicket{TicketNumber: "TKT-EMP-1", UserID: uEmpty.ID, Subject: "Empty Att", Category: "technical", Status: "open"}
	tDB.Create(&tkEmpty)
	msgEmpty := models.SupportMessage{TicketID: tkEmpty.ID, SenderID: uEmpty.ID, SenderType: "user", Message: "empty"}
	tDB.Create(&msgEmpty)
	if err := tDB.Create(&models.SupportAttachment{MessageID: msgEmpty.ID, FileName: "empty.png", StorageKey: "", FileURL: ""}).Error; err != nil {
		t.Fatal(err)
	}
	if tkCnt, fCnt, err := PurgeUserTicketsAndAttachments(tDB, &w7bMockStorage{}, uEmpty.ID); err != nil || tkCnt != 1 || fCnt != 0 {
		t.Fatalf("PurgeUserTicketsAndAttachments(empty key) = (%d, %d, %v), want (1, 0, nil)", tkCnt, fCnt, err)
	}

	tkBad := models.SupportTicket{TicketNumber: "TKT-BAD-1", UserID: u1.ID, Subject: "Bad Att", Category: "technical", Status: "open"}
	tDB.Create(&tkBad)
	msgBad := models.SupportMessage{TicketID: tkBad.ID, SenderID: u1.ID, SenderType: "user", Message: "hi"}
	tDB.Create(&msgBad)
	if err := tDB.Create(&models.SupportAttachment{MessageID: msgBad.ID, FileName: "bad.png", StorageKey: "", FileURL: "/storage/stores/99/escape.png"}).Error; err != nil {
		t.Fatal(err)
	}

	if _, _, err := PurgeUserTicketsAndAttachments(tDB, &w7bMockStorage{}, u1.ID); err == nil {
		t.Fatal("expected out-of-namespace attachment error")
	}

	tkShared := models.SupportTicket{TicketNumber: "TKT-SH-1", UserID: u2.ID, Subject: "Shared", Category: "technical", Status: "open"}
	tDB.Create(&tkShared)
	msgShared := models.SupportMessage{TicketID: tkShared.ID, SenderID: u2.ID, SenderType: "user", Message: "shared"}
	tDB.Create(&msgShared)
	sharedKey := strings.Join([]string{"support", "shared.png"}, "/")
	if err := tDB.Create(&models.SupportAttachment{MessageID: msgShared.ID, FileName: "shared.png", StorageKey: sharedKey, FileURL: "/storage/" + sharedKey}).Error; err != nil {
		t.Fatal(err)
	}

	// Referenced key skipped; unreferenced key requires driver; driver error captured; local driver deletes key + .fiber.gz
	unrefKey := strings.Join([]string{"support", "unreferenced.png"}, "/")
	freeKey := strings.Join([]string{"support", "free.png"}, "/")
	if removed, err := RemoveOwnerTicketFiles(ctx, tDB, nil, []string{sharedKey, unrefKey}); err == nil || removed != 0 {
		t.Fatalf("expected nil driver error for unreferenced key, got removed=%d err=%v", removed, err)
	}
	failLocal := &w7bMockStorage{driverName: "local", deleteErr: errors.New("disk full")}
	if removed, err := RemoveOwnerTicketFiles(ctx, tDB, failLocal, []string{unrefKey}); err == nil || removed != 0 {
		t.Fatalf("expected delete error, got removed=%d err=%v", removed, err)
	}
	okLocal := &w7bMockStorage{driverName: "local"}
	if removed, err := RemoveOwnerTicketFiles(ctx, tDB, okLocal, []string{sharedKey, freeKey}); err != nil || removed != 1 {
		t.Fatalf("expected 1 removed file, got removed=%d err=%v", removed, err)
	}
	if len(okLocal.deletedKeys) != 2 || okLocal.deletedKeys[0] != freeKey || okLocal.deletedKeys[1] != freeKey+".fiber.gz" {
		t.Fatalf("expected local driver to delete key and .fiber.gz, got %v", okLocal.deletedKeys)
	}

	// DeleteOwnerTicketRecords closed-DB error path & retryDeletedStoreMedia guard/missing-table paths
	if _, _, err := DeleteOwnerTicketRecords(closedDB, 1); err == nil {
		t.Fatal("expected DeleteOwnerTicketRecords error on closed DB")
	}
	retryDeletedStoreMedia(nil)
	retryDeletedStoreMedia(sqlDB) // has pending_store_media_deletions, missing pending_owner_media_deletions -> covers owner-table query error

	// 4. Item retention closed-DB error paths (all 5 phases + error heartbeat), legacy faunas/sightings table cleanup, & hasActiveTicket
	if _, err := ProcessItemRetentionCycle(nil, nil); err == nil {
		t.Fatal("expected ProcessItemRetentionCycle(nil) error")
	}
	if _, err := ProcessItemRetentionCycle(closedDB, nil); err == nil {
		t.Fatal("expected ProcessItemRetentionCycle closed DB error across phases")
	}
	if hasActiveTicket(closedDB, 1, 1) {
		t.Fatal("closed DB hasActiveTicket should return false")
	}
	// Store-wide compliance ticket with no #ID tag protects all items in store
	stComp := models.Store{UserID: u2.ID, Slug: "comp-store", StoreTitle: "Comp Store"}
	tDB.Create(&stComp)
	tDB.Create(&models.SupportTicket{
		TicketNumber: "TKT-COMP-1", UserID: u2.ID, StoreID: &stComp.ID,
		Subject: "Banding Kepatuhan Toko", Category: "compliance", Status: "open",
	})
	if !hasActiveTicket(tDB, stComp.ID, 42) {
		t.Fatal("expected store-wide compliance ticket without #ID tag to protect item")
	}

	// Legacy faunas + sightings table retention branches on SQLite (Phases 2, 3, 4, 5)
	legacyDB := openW7bSQLiteDB(t,
		&models.User{}, &models.Store{}, &models.Product{}, &models.ProductImage{},
		&models.ProductVariant{}, &models.Report{}, &models.SupportTicket{},
		&models.Notification{}, &models.ActivityLog{}, &models.Sighting{},
	)
	if err := legacyDB.Exec(`CREATE TABLE faunas (id INTEGER PRIMARY KEY, is_active BOOLEAN, deleted_at DATETIME)`).Error; err != nil {
		t.Fatal(err)
	}
	legNow := time.Now().UTC()
	m35 := legNow.AddDate(0, 0, -35)
	m95 := legNow.AddDate(0, 0, -95)
	d80h := legNow.Add(-80 * time.Hour)
	legOwner := models.User{Name: "Leg Owner", Email: "leg@example.invalid"}
	legacyDB.Create(&legOwner)
	legActive := models.Store{UserID: legOwner.ID, Slug: "leg-active", StoreTitle: "Leg Active", DormancyStatus: "active"}
	legBanned := models.Store{UserID: legOwner.ID, Slug: "leg-banned", StoreTitle: "Leg Banned", DormancyStatus: "banned", DormancyBannedAt: &m95}
	legacyDB.Create(&legActive)
	legacyDB.Create(&legBanned)

	lp30 := models.Product{StoreID: legActive.ID, Name: "LP30", ProductType: "fauna", ModerationStatus: "hidden", ModeratedAt: &m35}
	lp90 := models.Product{StoreID: legActive.ID, Name: "LP90", ProductType: "fauna", ModerationStatus: "banned", ModeratedAt: &m95}
	lpReg := models.Product{StoreID: legActive.ID, Name: "LPReg", ProductType: "fauna", ModerationStatus: "approved"}
	lpBan := models.Product{StoreID: legBanned.ID, Name: "LPBan", ProductType: "fauna", ModerationStatus: "banned"}
	legacyDB.Create(&lp30)
	legacyDB.Create(&lp90)
	legacyDB.Create(&lpReg)
	legacyDB.Create(&lpBan)
	legacyDB.Model(&models.Product{}).Where("id = ?", lp90.ID).Update("deleted_at", m35)
	legacyDB.Model(&models.Product{}).Where("id = ?", lpReg.ID).Update("deleted_at", d80h)
	for _, pid := range []uint{lp30.ID, lp90.ID, lpReg.ID, lpBan.ID} {
		legacyDB.Exec("INSERT INTO faunas(id, is_active) VALUES (?, 1)", pid)
	}
	t.Setenv("SMTP_HOST", "")
	t.Setenv("MAIL_HOST", "")
	if stLeg, err := ProcessItemRetentionCycle(legacyDB, nil); err != nil || stLeg.SoftDeleted != 1 || stLeg.HardDeleted != 1 || stLeg.RegularPurged != 1 || stLeg.BannedStoresPurged != 1 {
		t.Fatalf("legacy faunas/sightings retention unexpected: stats=%+v err=%v", stLeg, err)
	}
}

func TestW7b_Postgres_RetentionDeletionTrendingAndVisitorPrune(t *testing.T) {
	pgDB := openServicesDisposablePostgres(t)
	ctx := context.Background()
	now := time.Now().UTC()

	// Disable SMTP network calls during retention emails
	t.Setenv("SMTP_HOST", "")
	t.Setenv("MAIL_HOST", "")

	// =========================================================================
	// Subtest 1: Ticket Retention Preview & Purge + User Ticket Purge on PG17
	// =========================================================================
	t.Run("ticket_retention_preview_and_purge", func(t *testing.T) {
		if eligible, err := PreviewTicketRetention(pgDB, 45); err != nil || eligible != 1 {
			t.Fatalf("PreviewTicketRetention(45) = (%d, %v), want (1, nil)", eligible, err)
		}
		if eligible, err := PreviewTicketRetention(pgDB, 65); err != nil || eligible != 2 {
			t.Fatalf("PreviewTicketRetention(65) = (%d, %v), want (2, nil)", eligible, err)
		}

		prevCfg := config.AppConfig
		tmpRoot := t.TempDir()
		config.AppConfig = &config.Config{
			StorageDriver:      "local",
			StorageDir:         tmpRoot,
			StorageLocalRoot:   tmpRoot,
			StoragePrivateRoot: t.TempDir(),
		}
		t.Cleanup(func() { config.AppConfig = prevCfg })

		owner := models.User{Name: "PG Ticket Owner", Email: "pg-tk@example.invalid"}
		if err := pgDB.Create(&owner).Error; err != nil {
			t.Fatal(err)
		}
		closed35 := now.AddDate(0, 0, -35)
		closed65 := now.AddDate(0, 0, -65)
		closed40 := now.AddDate(0, 0, -40)

		tkBill := models.SupportTicket{TicketNumber: "TKT-PG-B1", UserID: owner.ID, Subject: "Billing Old", Category: "billing", Status: "closed", ClosedAt: &closed35}
		tkTech := models.SupportTicket{TicketNumber: "TKT-PG-T1", UserID: owner.ID, Subject: "Tech Old", Category: "technical", Status: "closed", ClosedAt: &closed65}
		tkKeep := models.SupportTicket{TicketNumber: "TKT-PG-T2", UserID: owner.ID, Subject: "Tech Keep", Category: "technical", Status: "closed", ClosedAt: &closed40}
		pgDB.Create(&tkBill)
		pgDB.Create(&tkTech)
		pgDB.Create(&tkKeep)

		msgB := models.SupportMessage{TicketID: tkBill.ID, SenderID: owner.ID, SenderType: "user", Message: "lampiran"}
		msgT := models.SupportMessage{TicketID: tkTech.ID, SenderID: owner.ID, SenderType: "user", Message: "lampiran 2"}
		pgDB.Create(&msgB)
		pgDB.Create(&msgT)

		// Physical local file + .fiber.gz under GetStorageRoot()
		localFile := filepath.Join(tmpRoot, "support", "pg_att1.png")
		if err := os.MkdirAll(filepath.Dir(localFile), 0o755); err != nil {
			t.Fatal(err)
		}
		_ = os.WriteFile(localFile, []byte("png-data"), 0o644)
		_ = os.WriteFile(localFile+".fiber.gz", []byte("gz-data"), 0o644)

		pgAttKey := strings.Join([]string{"support", "pg_att1.png"}, "/")
		escapeKey := strings.Join([]string{"stores", "1", "other.png"}, "/")
		if err := pgDB.Create(&models.SupportAttachment{MessageID: msgB.ID, FileName: "pg_att1.png", StorageKey: pgAttKey, FileSize: 8}).Error; err != nil {
			t.Fatal(err)
		}
		if err := pgDB.Create(&models.SupportAttachment{MessageID: msgB.ID, FileName: "url.png", StorageKey: "", FileURL: "https://catavor.com/storage/support/url_att.png", FileSize: 12}).Error; err != nil {
			t.Fatal(err)
		}
		// Separate message/attachment with non-empty out-of-namespace key (avoid duplicate empty storage_key unique index)
		if err := pgDB.Create(&models.SupportAttachment{MessageID: msgT.ID, FileName: "escape.png", StorageKey: escapeKey, FileSize: 9}).Error; err != nil {
			t.Fatal(err)
		}

		// Driver returns error on Delete to exercise warning branch while local cleanup still executes
		drv := &w7bMockStorage{driverName: "s3", deleteErr: errors.New("s3 transient error")}
		stats, err := PurgeExpiredClosedTickets(pgDB, drv)
		if err != nil {
			t.Fatalf("PurgeExpiredClosedTickets failed: %v", err)
		}
		if stats.PurgedTickets != 2 || stats.PurgedFiles != 2 || stats.FreedBytes != 20 {
			t.Fatalf("unexpected TicketRetentionStats: %+v", stats)
		}
		if _, err := os.Stat(localFile); !os.IsNotExist(err) {
			t.Errorf("expected local support file deleted, err=%v", err)
		}
		if _, err := os.Stat(localFile + ".fiber.gz"); !os.IsNotExist(err) {
			t.Errorf("expected local .fiber.gz deleted, err=%v", err)
		}

		// Now purge the remaining ticket for owner via PurgeUserTicketsAndAttachments
		msgKeep := models.SupportMessage{TicketID: tkKeep.ID, SenderID: owner.ID, SenderType: "user", Message: "keep"}
		pgDB.Create(&msgKeep)
		pgDB.Create(&models.SupportAttachment{MessageID: msgKeep.ID, FileName: "u.png", StorageKey: "", FileURL: "/storage/private/support/u_att.png"})
		localDrv := &w7bMockStorage{driverName: "local"}
		purgedTk, purgedFiles, err := PurgeUserTicketsAndAttachments(pgDB, localDrv, owner.ID)
		if err != nil || purgedTk != 1 || purgedFiles != 1 {
			t.Fatalf("PurgeUserTicketsAndAttachments = (%d, %d, %v), want (1, 1, nil)", purgedTk, purgedFiles, err)
		}
	})

	// =========================================================================
	// Subtest 2: Item Retention All 5 Phases + Redis Cache Invalidation on PG17
	// =========================================================================
	t.Run("item_retention_all_five_phases", func(t *testing.T) {
		mr, _, cleanupRedis := setupW7MiniRedis(t)
		t.Cleanup(cleanupRedis)

		pubRoot := t.TempDir()
		dirRoot := t.TempDir()
		privRoot := t.TempDir()
		cfg := &config.Config{
			StorageDriver:      "local",
			StorageLocalRoot:   pubRoot,
			StorageDir:         dirRoot,
			StoragePrivateRoot: privRoot,
		}
		prevCfg := config.AppConfig
		config.AppConfig = cfg
		t.Cleanup(func() { config.AppConfig = prevCfg })

		owner := models.User{Name: "PG Ret Owner", Email: "pg-ret@example.invalid"}
		pgDB.Create(&owner)

		activeStore := models.Store{UserID: owner.ID, Slug: "pg-ret-active", StoreTitle: "PG Ret Active", DormancyStatus: "active"}
		pgDB.Create(&activeStore)

		mod25d := now.AddDate(0, 0, -25)
		mod35d := now.AddDate(0, 0, -35)
		mod95d := now.AddDate(0, 0, -95)
		del80h := now.Add(-80 * time.Hour)

		// Phase 1: H-7 needs_fix, H-7 hidden, and H-7 skipped by active ticket
		pH7Fix := models.Product{StoreID: activeStore.ID, Name: "H7 Fix", ProductType: "physical", ModerationStatus: "needs_fix", ModeratedAt: &mod25d}
		pH7Hid := models.Product{StoreID: activeStore.ID, Name: "H7 Hidden", ProductType: "physical", ModerationStatus: "hidden", ModeratedAt: &mod25d}
		pH7Skip := models.Product{StoreID: activeStore.ID, Name: "H7 Skip", ProductType: "physical", ModerationStatus: "hidden", ModeratedAt: &mod25d}
		pgDB.Create(&pH7Fix)
		pgDB.Create(&pH7Hid)
		pgDB.Create(&pH7Skip)
		pgDB.Create(&models.SupportTicket{
			TicketNumber: "TKT-H7-SKIP", UserID: owner.ID, StoreID: &activeStore.ID,
			Subject: fmt.Sprintf("Banding #%d", pH7Skip.ID), Category: "technical", Status: "open",
		})

		// Phase 2: H-30 soft-delete + H-30 skipped by active ticket
		pH30 := models.Product{StoreID: activeStore.ID, Name: "H30 Soft", ProductType: "physical", ModerationStatus: "locked", ModeratedAt: &mod35d, ImageURL: fmt.Sprintf("/storage/stores/%d/products/h30.png", activeStore.ID)}
		pH30Skip := models.Product{StoreID: activeStore.ID, Name: "H30 Skip", ProductType: "physical", ModerationStatus: "locked", ModeratedAt: &mod35d}
		pgDB.Create(&pH30)
		pgDB.Create(&pH30Skip)
		pgDB.Create(&models.ProductImage{ProductID: pH30.ID, ImageURL: fmt.Sprintf("/storage/stores/%d/products/h30_g.png", activeStore.ID)})
		pgDB.Create(&models.SupportTicket{
			TicketNumber: "TKT-H30-SKIP", UserID: owner.ID, StoreID: &activeStore.ID,
			Subject: fmt.Sprintf("Klarifikasi #%d", pH30Skip.ID), Category: "technical", Status: "open",
		})

		// Phase 3: H-90 hard-delete with images/variants/report + H-90 skipped by active ticket
		pH90 := models.Product{StoreID: activeStore.ID, Name: "H90 Hard", ProductType: "physical", ModerationStatus: "banned", ModeratedAt: &mod95d, ImageURL: fmt.Sprintf("/storage/stores/%d/products/h90.png", activeStore.ID)}
		pH90Skip := models.Product{StoreID: activeStore.ID, Name: "H90 Skip", ProductType: "physical", ModerationStatus: "banned", ModeratedAt: &mod95d}
		pgDB.Create(&pH90)
		pgDB.Create(&pH90Skip)
		pgDB.Model(&models.Product{}).Where("id IN ?", []uint{pH90.ID, pH90Skip.ID}).Update("deleted_at", mod35d)
		pgDB.Create(&models.ProductImage{ProductID: pH90.ID, ImageURL: fmt.Sprintf("/storage/stores/%d/products/h90_g.png", activeStore.ID)})
		pgDB.Create(&models.ProductVariant{ProductID: pH90.ID, VariantName: "V1"})
		pgDB.Create(&models.Report{
			ReportNumber: "RPT-H90-1", TargetType: "item", StoreID: activeStore.ID,
			ProductID: &pH90.ID, FaunaID: &pH90.ID, StoreSlug: activeStore.Slug, StoreTitle: activeStore.StoreTitle,
			ItemName: pH90.Name, ItemType: "physical", ReasonCategory: "illegal", ReasonLabel: "Banned", Status: "resolved",
		})
		pgDB.Create(&models.SupportTicket{
			TicketNumber: "TKT-H90-SKIP", UserID: owner.ID, StoreID: &activeStore.ID,
			Subject: fmt.Sprintf("Sengketa #%d", pH90Skip.ID), Category: "technical", Status: "open",
		})

		// Phase 4: Regular 72h purge with ProductImage + DetailedInfo JSON images, plus one held by pending report
		regImgRel := fmt.Sprintf("stores/%d/products/reg_detail.png", activeStore.ID)
		regAbs := filepath.Join(pubRoot, filepath.FromSlash(regImgRel))
		_ = os.MkdirAll(filepath.Dir(regAbs), 0o755)
		_ = os.WriteFile(regAbs, []byte("img"), 0o644)

		dInfoBytes, _ := json.Marshal(map[string]interface{}{
			"images": []string{"/storage/" + regImgRel},
		})
		pReg := models.Product{
			StoreID: activeStore.ID, Name: "Regular Old", ProductType: "physical",
			ModerationStatus: "approved", ImageURL: fmt.Sprintf("/storage/stores/%d/products/reg_main.png", activeStore.ID),
			DetailedInfo: datatypes.JSON(dInfoBytes),
		}
		pRegHold := models.Product{StoreID: activeStore.ID, Name: "Regular Hold", ProductType: "physical", ModerationStatus: "approved"}
		pgDB.Create(&pReg)
		pgDB.Create(&pRegHold)
		pgDB.Model(&models.Product{}).Where("id IN ?", []uint{pReg.ID, pRegHold.ID}).Update("deleted_at", del80h)
		pgDB.Create(&models.ProductImage{ProductID: pReg.ID, ImageURL: fmt.Sprintf("/storage/stores/%d/products/reg_gallery.png", activeStore.ID)})
		pgDB.Create(&models.Report{
			ReportNumber: "RPT-REG-HOLD", TargetType: "item", StoreID: activeStore.ID,
			ProductID: &pRegHold.ID, StoreSlug: activeStore.Slug, StoreTitle: activeStore.StoreTitle,
			ItemName: pRegHold.Name, ItemType: "physical", ReasonCategory: "fraud", ReasonLabel: "Hold", Status: "pending",
		})

		// Phase 5: Banned stores >= 90d (one skipped by pending dispute, one purged with dirs & Redis caches)
		customDom := "banned-shop.example.invalid"
		stBanHold := models.Store{
			UserID: owner.ID, Slug: "pg-ban-hold", StoreTitle: "Ban Hold",
			DormancyStatus: "banned", DormancyBannedAt: &mod95d, IsBlacklisted: true, IsSuspended: true,
		}
		stBanPurge := models.Store{
			UserID: owner.ID, Slug: "pg-ban-purge", StoreTitle: "Ban Purge", CustomDomain: &customDom,
			DormancyStatus: "banned", DormancyBannedAt: &mod95d, IsBlacklisted: true, IsSuspended: true,
			WhatsappNumber: "6281111111", AboutDescription: "PII desc",
		}
		pgDB.Create(&stBanHold)
		pgDB.Create(&stBanPurge)
		pgDB.Create(&models.Report{
			ReportNumber: "RPT-BAN-HOLD", TargetType: "store", StoreID: stBanHold.ID,
			StoreSlug: stBanHold.Slug, StoreTitle: stBanHold.StoreTitle,
			ReasonCategory: "fraud", ReasonLabel: "Dispute", Status: "pending",
		})
		pBan := models.Product{StoreID: stBanPurge.ID, Name: "Banned Item", ProductType: "physical", ModerationStatus: "banned"}
		pgDB.Create(&pBan)
		pgDB.Create(&models.ProductImage{ProductID: pBan.ID, ImageURL: fmt.Sprintf("/storage/stores/%d/products/b.png", stBanPurge.ID)})

		banPubDir := filepath.Join(pubRoot, "stores", fmt.Sprintf("%d", stBanPurge.ID))
		banAltDir := filepath.Join(dirRoot, "stores", fmt.Sprintf("%d", stBanPurge.ID))
		_ = os.MkdirAll(banPubDir, 0o755)
		_ = os.MkdirAll(banAltDir, 0o755)
		_ = os.WriteFile(filepath.Join(banPubDir, "x.png"), []byte("x"), 0o644)
		_ = os.WriteFile(filepath.Join(banAltDir, "y.png"), []byte("y"), 0o644)

		_ = mr.Set("catavor:store:pg-ban-purge:profile", `{"ok":true}`)
		_ = mr.Set("catavor:domain:"+customDom, `{"ok":true}`)

		stats, err := ProcessItemRetentionCycle(pgDB, cfg)
		if err != nil {
			t.Fatalf("ProcessItemRetentionCycle PG failed: %v", err)
		}
		if stats.RemindersSent != 2 || stats.SoftDeleted != 1 || stats.HardDeleted != 1 ||
			stats.RegularPurged != 1 || stats.BannedStoresPurged != 1 || stats.SkippedActive != 5 {
			t.Fatalf("unexpected ItemRetentionStats: %+v", stats)
		}
		if mr.Exists("catavor:store:pg-ban-purge:profile") {
			t.Error("expected store profile cache invalidated in Redis")
		}
		if mr.Exists("catavor:domain:" + customDom) {
			t.Error("expected custom domain cache invalidated in Redis")
		}
		if _, err := os.Stat(banPubDir); !os.IsNotExist(err) {
			t.Errorf("expected banned store public dir removed, err=%v", err)
		}
		if _, err := os.Stat(banAltDir); !os.IsNotExist(err) {
			t.Errorf("expected banned store StorageDir removed, err=%v", err)
		}
	})

	// =========================================================================
	// Subtest 3: DeleteStoreRecords Cascade, Archiving, Closed Account Media & Retry
	// =========================================================================
	t.Run("store_deletion_archive_and_retry_media", func(t *testing.T) {
		ownerA := models.User{Name: "Del Owner A", Email: "dela@example.invalid"}
		ownerB := models.User{Name: "Del Owner B", Email: "delb@example.invalid"}
		pgDB.Create(&ownerA)
		pgDB.Create(&ownerB)

		stTarget := models.Store{UserID: ownerA.ID, Slug: "pg-del-target", StoreTitle: "Del Target"}
		stForeign := models.Store{UserID: ownerB.ID, Slug: "pg-del-foreign", StoreTitle: "Del Foreign"}
		stFull := models.Store{UserID: ownerA.ID, Slug: "pg-del-full", StoreTitle: "Del Full"}
		pgDB.Create(&stTarget)
		pgDB.Create(&stForeign)
		pgDB.Create(&stFull)

		// 1. Foreign ad campaign guard blocks deleting stTarget alone
		slot := models.AdSlot{SlotCode: "pg_del_slot", Name: "Del Slot", DefaultRatePerDay: security.MoneyFromRupiah(10000), IsActive: true}
		pgDB.Create(&slot)
		foreignCamp := models.AdCampaign{
			CampaignCode: "CMP-FOREIGN-GUARD", StoreID: stForeign.ID, AdSlotID: slot.ID,
			TargetType: "store", TargetStoreID: &stTarget.ID, TargetID: uint64(stTarget.ID),
			CampaignName: "Foreign Ref", StartAt: now, EndAt: now.Add(time.Hour),
			BudgetAmount: security.MoneyFromRupiah(10000),
		}
		pgDB.Create(&foreignCamp)

		err := pgDB.Transaction(func(tx *gorm.DB) error {
			return DeleteStoreRecords(tx, stTarget.ID)
		})
		if err == nil || !strings.Contains(err.Error(), "outside the deletion scope") {
			t.Fatalf("expected foreign campaign guard error, got %v", err)
		}

		// 2. Non-existent store ID returns gorm.ErrRecordNotFound
		err = pgDB.Transaction(func(tx *gorm.DB) error {
			return DeleteStoreRecords(tx, 999888)
		})
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			t.Fatalf("expected gorm.ErrRecordNotFound for missing store, got %v", err)
		}

		// 3. Full cascade on stFull with orders, notifications, articles, products, analytics
		subOrder := models.SubscriptionOrder{
			StoreID: stFull.ID, UserID: ownerA.ID, OrderNumber: "SUB-DEL-1", Type: "initial", PlanCode: "pro_starter",
			BillingCycle: "monthly", DurationMonths: 1,
			OriginalAmount: security.MoneyFromRupiah(50000), FinalAmount: security.MoneyFromRupiah(50000),
			PaymentMethod: "qris", PaymentStatus: "paid",
		}
		if err := pgDB.Create(&subOrder).Error; err != nil {
			t.Fatalf("create subOrder: %v", err)
		}
		fullCamp := models.AdCampaign{
			CampaignCode: "CMP-FULL-DEL", StoreID: stFull.ID, AdSlotID: slot.ID,
			TargetType: "store", TargetStoreID: &stFull.ID, TargetID: uint64(stFull.ID),
			CampaignName: "Full Store Ad", StartAt: now, EndAt: now.Add(time.Hour),
			BudgetAmount: security.MoneyFromRupiah(70000),
		}
		if err := pgDB.Create(&fullCamp).Error; err != nil {
			t.Fatalf("create fullCamp: %v", err)
		}
		adOrder := models.AdOrder{
			StoreID: stFull.ID, UserID: ownerA.ID, CampaignID: fullCamp.ID, OrderNumber: "AD-DEL-1",
			SlotNameSnapshot: "Del Slot", PricingModelSnapshot: "daily", DurationDays: 7,
			OriginalAmount: security.MoneyFromRupiah(70000), FinalAmount: security.MoneyFromRupiah(70000),
			PaymentMethod: "qris", PaymentStatus: "paid",
		}
		if err := pgDB.Create(&adOrder).Error; err != nil {
			t.Fatalf("create adOrder: %v", err)
		}
		tk := models.SupportTicket{TicketNumber: "TKT-DEL-1", UserID: ownerA.ID, StoreID: &stFull.ID, Subject: "Keep Ticket", Category: "technical", Status: "open"}
		pgDB.Create(&tk)
		notif := models.Notification{ID: "notif-del-1", TargetType: "single_store", TargetID: stFull.ID, Category: "INFO", Title: "T", Message: "M"}
		pgDB.Create(&notif)
		pgDB.Create(&models.NotificationRecipient{NotificationID: notif.ID, RecipientType: "store", RecipientID: stFull.ID})
		cat := models.Category{StoreID: stFull.ID, Name: "Cat Del", Slug: "cat-del", ProductType: "physical"}
		pgDB.Create(&cat)
		prod := models.Product{StoreID: stFull.ID, CategoryID: &cat.ID, Name: "Prod Del", ProductType: "physical", Price: security.MoneyFromRupiah(10000)}
		pgDB.Create(&prod)
		pgDB.Create(&models.ProductImage{ProductID: prod.ID, ImageURL: "/storage/stores/1/products/d.png"})
		pgDB.Create(&models.ProductVariant{ProductID: prod.ID, VariantName: "V"})

		if err := pgDB.Transaction(func(tx *gorm.DB) error {
			return DeleteStoreRecords(tx, stFull.ID)
		}); err != nil {
			t.Fatalf("DeleteStoreRecords(stFull) failed: %v", err)
		}

		var retainedCount int64
		pgDB.Table("retained_store_orders").Where("former_store_id = ?", stFull.ID).Count(&retainedCount)
		if retainedCount != 2 {
			t.Fatalf("expected 2 retained_store_orders rows, got %d", retainedCount)
		}
		var tkAfter models.SupportTicket
		pgDB.First(&tkAfter, tk.ID)
		if tkAfter.StoreID != nil {
			t.Fatalf("expected support_tickets.store_id nullified, got %v", *tkAfter.StoreID)
		}

		// 4. QueueClosedAccountMedia & RemoveClosedAccountMedia edge cases on PG17
		const closedOwnerID uint = 888777 // non-existent user ID -> simulates deleted user row
		// Corrupt JSON (object instead of array) triggers unmarshal error
		if err := pgDB.Exec("INSERT INTO pending_owner_media_deletions(owner_id, support_keys) VALUES (?, '{}'::jsonb)", closedOwnerID).Error; err != nil {
			t.Fatal(err)
		}
		if err := RemoveClosedAccountMedia(ctx, pgDB, nil, nil, closedOwnerID); err == nil {
			t.Fatal("expected JSON unmarshal error for non-array support_keys")
		}
		pgDB.Exec("DELETE FROM pending_owner_media_deletions WHERE owner_id = ?", closedOwnerID)

		// Valid queued keys
		if err := QueueClosedAccountMedia(pgDB, closedOwnerID, []string{"private/support/closed_a.png"}); err != nil {
			t.Fatalf("QueueClosedAccountMedia failed: %v", err)
		}
		// Missing driver & cfg error
		if err := RemoveClosedAccountMedia(ctx, pgDB, nil, nil, closedOwnerID); err == nil {
			t.Fatal("expected error when driver & cfg are nil")
		}
		// Bad S3 cfg error
		if err := RemoveClosedAccountMedia(ctx, pgDB, nil, &config.Config{StorageDriver: "s3"}, closedOwnerID); err == nil {
			t.Fatal("expected NewStorageService error for incomplete S3 cfg")
		}
		// Non-local driver error propagation + local private fallback path
		privRoot := t.TempDir()
		s3Fail := &w7bMockStorage{driverName: "s3", deletePrefixErr: errors.New("s3 prefix err")}
		if err := RemoveClosedAccountMedia(ctx, pgDB, s3Fail, &config.Config{StoragePrivateRoot: privRoot}, closedOwnerID); err == nil {
			t.Fatal("expected DeletePrefix error propagated")
		}

		// 5. retryDeletedStoreMedia: first with nil AppConfig (hits error log branches), then with valid local config (clears both queues!)
		prevCfg := config.AppConfig
		t.Cleanup(func() { config.AppConfig = prevCfg })

		config.AppConfig = nil
		retryDeletedStoreMedia(pgDB)

		localRoot := t.TempDir()
		config.AppConfig = &config.Config{
			StorageDriver:      "local",
			StorageDir:         localRoot,
			StorageLocalRoot:   localRoot,
			StoragePrivateRoot: privRoot,
		}
		retryDeletedStoreMedia(pgDB)

		var remStore, remOwner int64
		pgDB.Table("pending_store_media_deletions").Where("store_id = ?", stFull.ID).Count(&remStore)
		pgDB.Table("pending_owner_media_deletions").Where("owner_id = ?", closedOwnerID).Count(&remOwner)
		if remStore != 0 || remOwner != 0 {
			t.Fatalf("expected retryDeletedStoreMedia to clear queues, got store=%d owner=%d", remStore, remOwner)
		}
	})
}
