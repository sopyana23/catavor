package services

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/storage"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestStoreDeletion_GuardsMediaCleanupAndKeyValidation(t *testing.T) {
	// DeleteStoreRecords guard paths
	if err := DeleteStoreRecords(nil, 1); err == nil {
		t.Errorf("expected error for nil tx")
	}
	if err := DeleteStoreRecords(nil); err != nil {
		t.Errorf("expected nil for empty storeIDs, got %v", err)
	}

	db, err := gorm.Open(sqlite.Open("file:"+t.Name()+"?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.User{}, &models.Store{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	if err := db.Exec(`CREATE TABLE IF NOT EXISTS pending_store_media_deletions (
		store_id INTEGER PRIMARY KEY,
		last_attempt_at DATETIME
	)`).Error; err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if sqlDB, err := db.DB(); err == nil {
			_ = sqlDB.Close()
		}
	})

	if err := DeleteStoreRecords(db, 0); err == nil {
		t.Errorf("expected error for storeID=0")
	}

	// storeMediaKey isolation checks
	cases := []struct {
		raw     string
		storeID uint
		want    string
	}{
		{"/storage/stores/7/photo.webp", 7, "stores/7/photo.webp"},
		{"private/stores/7/proof.pdf", 7, "private/stores/7/proof.pdf"},
		{"stores/8/other.webp", 7, ""},
		{"stores/7/../8/escape.webp", 7, ""},
		{"stores/7/photo.webp", 0, ""},
	}
	for _, tc := range cases {
		if got := storeMediaKey(tc.raw, tc.storeID); got != tc.want {
			t.Errorf("storeMediaKey(%q, %d) = %q, want %q", tc.raw, tc.storeID, got, tc.want)
		}
	}

	// RemoveStoreMedia guards & physical folder cleanup
	ctx := context.Background()
	if err := RemoveStoreMedia(ctx, db, nil, nil, 0); err == nil {
		t.Errorf("expected error for storeID=0")
	}
	if err := RemoveStoreMedia(ctx, nil, nil, nil, 9); err == nil {
		t.Errorf("expected error for nil db")
	}

	localRoot := t.TempDir()
	privRoot := t.TempDir()
	cfg := &config.Config{
		StorageDriver:      "local",
		StorageDir:         localRoot,
		StorageLocalRoot:   localRoot,
		StoragePrivateRoot: privRoot,
	}
	drv, err := storage.NewStorageService(cfg)
	if err != nil {
		t.Fatalf("storage service: %v", err)
	}

	// Guard: if store row STILL exists in DB, pending cleanup must NOT delete files
	u := models.User{Name: "Del Guard", Email: "delguard@example.invalid"}
	db.Create(&u)
	liveStore := models.Store{UserID: u.ID, Slug: "live-store-del", StoreTitle: "Live"}
	db.Create(&liveStore)
	db.Exec("INSERT INTO pending_store_media_deletions(store_id) VALUES (?)", liveStore.ID)
	liveDir := filepath.Join(localRoot, "stores", "1")
	_ = os.MkdirAll(liveDir, 0o755)
	_ = os.WriteFile(filepath.Join(liveDir, "keep.webp"), []byte("ok"), 0o644)
	if err := RemoveStoreMedia(ctx, db, drv, cfg, liveStore.ID); err != nil {
		t.Fatalf("RemoveStoreMedia live guard error: %v", err)
	}
	if _, statErr := os.Stat(filepath.Join(liveDir, "keep.webp")); statErr != nil {
		t.Errorf("media of existing store should NOT be deleted: %v", statErr)
	}

	// Orphaned deleted store ID=99 -> must remove both public & private directories and clear pending queue
	pubDir := filepath.Join(localRoot, "stores", "99")
	privDir := filepath.Join(privRoot, "stores", "99")
	_ = os.MkdirAll(pubDir, 0o755)
	_ = os.MkdirAll(privDir, 0o755)
	_ = os.WriteFile(filepath.Join(pubDir, "a.webp"), []byte("img"), 0o644)
	_ = os.WriteFile(filepath.Join(privDir, "p.pdf"), []byte("pdf"), 0o644)
	db.Exec("INSERT INTO pending_store_media_deletions(store_id) VALUES (99)")

	if err := RemoveStoreMedia(ctx, db, drv, cfg, 99); err != nil {
		t.Fatalf("RemoveStoreMedia(99) failed: %v", err)
	}
	if _, err := os.Stat(pubDir); !os.IsNotExist(err) {
		t.Errorf("expected pubDir deleted, err=%v", err)
	}
	if _, err := os.Stat(privDir); !os.IsNotExist(err) {
		t.Errorf("expected privDir deleted, err=%v", err)
	}
	var rem int64
	db.Table("pending_store_media_deletions").Where("store_id = 99").Count(&rem)
	if rem != 0 {
		t.Errorf("pending_store_media_deletions remaining = %d, want 0", rem)
	}

	_ = strings.TrimSpace("")
}
