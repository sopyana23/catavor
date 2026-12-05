package services

import (
	"context"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/storage"
)

type mockS3ListerStorage struct {
	mu      sync.Mutex
	objects map[string]storage.StoredObjectInfo
	deleted []string
	listErr error
}

func (m *mockS3ListerStorage) Upload(ctx context.Context, key string, r io.Reader, size int64, contentType string) (string, error) {
	return "https://catavor.com/storage/" + strings.TrimLeft(key, "/"), nil
}

func (m *mockS3ListerStorage) Delete(ctx context.Context, key string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	clean := strings.TrimLeft(key, "/")
	delete(m.objects, clean)
	m.deleted = append(m.deleted, clean)
	return nil
}

func (m *mockS3ListerStorage) DeletePrefix(ctx context.Context, prefix string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	clean := strings.TrimLeft(prefix, "/")
	for k := range m.objects {
		if strings.HasPrefix(k, clean) {
			delete(m.objects, k)
		}
	}
	return nil
}

func (m *mockS3ListerStorage) GetURL(key string) string {
	return "https://catavor.com/storage/" + strings.TrimLeft(key, "/")
}

func (m *mockS3ListerStorage) GetDriverName() string {
	return "s3"
}

func (m *mockS3ListerStorage) Get(ctx context.Context, key string) (io.ReadCloser, string, int64, error) {
	return io.NopCloser(strings.NewReader("")), "image/png", 0, nil
}

func (m *mockS3ListerStorage) GetPresignedURL(ctx context.Context, key string, expiry time.Duration) (string, error) {
	return "https://catavor.com/storage/" + strings.TrimLeft(key, "/"), nil
}

func (m *mockS3ListerStorage) ListObjects(ctx context.Context, prefix string) ([]storage.StoredObjectInfo, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.listErr != nil {
		return nil, m.listErr
	}
	clean := strings.TrimLeft(prefix, "/")
	var out []storage.StoredObjectInfo
	for k, v := range m.objects {
		if strings.HasPrefix(k, clean) {
			out = append(out, v)
		}
	}
	return out, nil
}

func TestExtractStorageKey_StripsQueryAndFragment(t *testing.T) {
	if got := ExtractStorageKey("/storage/stores/42/products/2026/12/a.png?v=2#top"); got != "stores/42/products/2026/12/a.png" {
		t.Fatalf("ExtractStorageKey relative with query = %q", got)
	}
	if got := ExtractStorageKey("https://cdn.example.com/stores/42/products/2026/12/a.png?width=400"); got != "stores/42/products/2026/12/a.png" {
		t.Fatalf("ExtractStorageKey custom CDN = %q", got)
	}
}

func setTestLocalStorageConfig(t *testing.T, localRoot string) {
	t.Helper()
	prevCfg := config.AppConfig
	t.Cleanup(func() { config.AppConfig = prevCfg })
	config.AppConfig = &config.Config{
		StorageDriver:      "local",
		StorageDir:         localRoot,
		StorageLocalRoot:   localRoot,
		StoragePrivateRoot: t.TempDir(),
	}
}

func TestSyncStoreStorageUsed_R2ModeQuotaSyncAndOrphanPrune(t *testing.T) {
	db := newRetentionDB(t)

	// Point local storage root to an empty temp dir so ZERO local files exist (simulating pure R2 production).
	setTestLocalStorageConfig(t, t.TempDir())

	owner := models.User{Name: "R2 Owner", Email: "r2@toko.test", Password: "x"}
	if err := db.Create(&owner).Error; err != nil {
		t.Fatal(err)
	}
	store := models.Store{
		UserID:           owner.ID,
		Slug:             "r2store",
		StoreTitle:       "R2 Store",
		StorageUsedBytes: 999999, // Stale elevated value before delete/replace sync
	}
	if err := db.Create(&store).Error; err != nil {
		t.Fatal(err)
	}

	now := time.Now().UTC()
	activeKey := "stores/1/products/2026/12/active.png"
	galleryKey := "stores/1/products/2026/12/gallery.jpg"
	softDelKey := "stores/1/products/2026/12/softdel.png"
	draftKey := "stores/1/products/2026/12/draft.png"
	staleOrphanKey := "stores/1/products/2026/12/orphan-old.png"

	// Active product references activeKey + galleryKey
	prod := models.Product{
		StoreID:     store.ID,
		Name:        "Active Item",
		ImageURL:    "https://catavor.com/storage/" + activeKey,
		ProductType: "physical",
	}
	if err := db.Create(&prod).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&models.ProductImage{ProductID: prod.ID, ImageURL: "/storage/" + galleryKey}).Error; err != nil {
		t.Fatal(err)
	}

	// Soft-deleted product within 72h retention references softDelKey
	delProd := models.Product{
		StoreID:     store.ID,
		Name:        "Deleted Item",
		ImageURL:    "/storage/" + softDelKey,
		ProductType: "physical",
	}
	if err := db.Create(&delProd).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Delete(&delProd).Error; err != nil {
		t.Fatal(err)
	}

	r2 := &mockS3ListerStorage{
		objects: map[string]storage.StoredObjectInfo{
			activeKey:      {Key: activeKey, Size: 1200, LastModified: now.Add(-5 * time.Hour)},
			galleryKey:     {Key: galleryKey, Size: 800, LastModified: now.Add(-5 * time.Hour)},
			softDelKey:     {Key: softDelKey, Size: 4000, LastModified: now.Add(-5 * time.Hour)},
			draftKey:       {Key: draftKey, Size: 500, LastModified: now.Add(-15 * time.Minute)},
			staleOrphanKey: {Key: staleOrphanKey, Size: 3000, LastModified: now.Add(-3 * time.Hour)},
		},
	}

	gotBytes := SyncStoreStorageUsed(db, store.ID, r2)
	// Expected: active (1200) + gallery (800) + recent draft (<2h grace, 500) = 2500 bytes.
	// Excluded: softDelKey (72h legal retention, 4000) and staleOrphanKey (deleted, 3000).
	if gotBytes != 2500 {
		t.Fatalf("gotBytes = %d, want 2500", gotBytes)
	}

	var refreshed models.Store
	if err := db.First(&refreshed, store.ID).Error; err != nil {
		t.Fatal(err)
	}
	if refreshed.StorageUsedBytes != 2500 {
		t.Fatalf("DB StorageUsedBytes = %d, want 2500", refreshed.StorageUsedBytes)
	}

	r2.mu.Lock()
	_, orphanStillPresent := r2.objects[staleOrphanKey]
	_, retainedStillPresent := r2.objects[softDelKey]
	_, draftStillPresent := r2.objects[draftKey]
	r2.mu.Unlock()

	if orphanStillPresent {
		t.Fatal("stale orphan (>=2h) should be pruned from R2")
	}
	if !retainedStillPresent {
		t.Fatal("72h soft-deleted evidence object must be retained in R2")
	}
	if !draftStillPresent {
		t.Fatal("recent draft upload (<2h) must be preserved in R2")
	}

	// Transient R2 ListObjects failure must preserve DB quota instead of resetting to 0
	r2.listErr = errors.New("r2 temporary timeout")
	errBytes := SyncStoreStorageUsed(db, store.ID, r2)
	if errBytes != 2500 {
		t.Fatalf("on ListObjects error expected preserved 2500 bytes, got %d", errBytes)
	}

	// Simulate replacing/removing all active photos & deleting drafts -> quota drops accurately to 0
	r2.listErr = nil
	r2.mu.Lock()
	delete(r2.objects, activeKey)
	delete(r2.objects, galleryKey)
	delete(r2.objects, draftKey)
	r2.mu.Unlock()

	afterClear := SyncStoreStorageUsed(db, store.ID, r2)
	if afterClear != 0 {
		t.Fatalf("expected quota to reconcile to 0 after removing product media in R2 mode, got %d", afterClear)
	}
}

func TestSyncStoreStorageUsed_R2HybridIncludesLocalOnlyAssetsWithoutDoubleCount(t *testing.T) {
	db := newRetentionDB(t)

	localRoot := t.TempDir()
	setTestLocalStorageConfig(t, localRoot)

	owner := models.User{Name: "Hybrid Owner", Email: "hybrid@toko.test", Password: "x"}
	if err := db.Create(&owner).Error; err != nil {
		t.Fatal(err)
	}
	store := models.Store{
		UserID:     owner.ID,
		Slug:       "hybridstore",
		StoreTitle: "Hybrid Store",
	}
	if err := db.Create(&store).Error; err != nil {
		t.Fatal(err)
	}

	now := time.Now().UTC()
	localOnlyKey := "stores/1/products/2026/11/legacy-single.jpg"
	r2MirroredKey := "stores/1/products/2026/12/cloud-and-mirror.jpg"
	localRetainedKey := "stores/1/products/2026/11/softdel-local.jpg"
	localOrphanKey := "stores/1/products/2026/11/orphan-local.jpg"

	writeLocal := func(key string, size int, age time.Duration) {
		t.Helper()
		full := filepath.Join(localRoot, filepath.FromSlash(key))
		if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(full, make([]byte, size), 0o644); err != nil {
			t.Fatal(err)
		}
		ts := now.Add(-age)
		if err := os.Chtimes(full, ts, ts); err != nil {
			t.Fatal(err)
		}
	}

	writeLocal(localOnlyKey, 1500, 48*time.Hour)
	writeLocal(r2MirroredKey, 2000, 1*time.Hour) // Same key exists in both R2 & local mirror
	writeLocal(localRetainedKey, 3500, 48*time.Hour)
	writeLocal(localOrphanKey, 900, 5*time.Hour)

	// Product 1: 1-image legacy item stored only on local disk
	if err := db.Create(&models.Product{
		StoreID:     store.ID,
		Name:        "Legacy 1-Image",
		ImageURL:    "/storage/" + localOnlyKey,
		ProductType: "physical",
	}).Error; err != nil {
		t.Fatal(err)
	}

	// Product 2: new R2 item mirrored locally
	if err := db.Create(&models.Product{
		StoreID:     store.ID,
		Name:        "R2 Mirrored Item",
		ImageURL:    "https://catavor.com/storage/" + r2MirroredKey,
		ProductType: "physical",
	}).Error; err != nil {
		t.Fatal(err)
	}

	// Soft-deleted local item within 72h retention
	delProd := models.Product{
		StoreID:     store.ID,
		Name:        "Retained Local Item",
		ImageURL:    "/storage/" + localRetainedKey,
		ProductType: "physical",
	}
	if err := db.Create(&delProd).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Delete(&delProd).Error; err != nil {
		t.Fatal(err)
	}

	r2 := &mockS3ListerStorage{
		objects: map[string]storage.StoredObjectInfo{
			r2MirroredKey: {Key: r2MirroredKey, Size: 2000, LastModified: now.Add(-1 * time.Hour)},
		},
	}

	gotBytes := SyncStoreStorageUsed(db, store.ID, r2)
	// Expected: localOnly (1500) + r2Mirrored (2000, counted once!) = 3500 bytes.
	if gotBytes != 3500 {
		t.Fatalf("gotBytes = %d, want 3500 (hybrid local-only + R2 without double counting)", gotBytes)
	}

	if _, err := os.Stat(filepath.Join(localRoot, filepath.FromSlash(localRetainedKey))); err != nil {
		t.Fatalf("expected 72h soft-deleted local file to remain on disk: %v", err)
	}
	if _, err := os.Stat(filepath.Join(localRoot, filepath.FromSlash(localOrphanKey))); !os.IsNotExist(err) {
		t.Fatalf("expected stale local-only orphan (>2h) to be pruned from disk, stat err=%v", err)
	}
}
