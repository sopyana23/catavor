package services

import (
	"context"
	"errors"
	"io"
	"strings"
	"sync"
	"testing"
	"time"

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

func TestSyncStoreStorageUsed_R2ModeQuotaSyncAndOrphanPrune(t *testing.T) {
	db := newRetentionDB(t)

	// Point local storage root to an empty temp dir so ZERO local files exist (simulating pure R2 production).
	t.Setenv("STORAGE_LOCAL_ROOT", t.TempDir())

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
		StoreID:   store.ID,
		Name:      "Active Item",
		ImageURL:  "https://catavor.com/storage/" + activeKey,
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
