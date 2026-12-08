package services

import (
	"bytes"
	"context"
	"image"
	"image/color"
	"os"
	"path/filepath"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/storage"

	"github.com/gen2brain/webp"
)

func TestProductThumbnailKeyHelpers_StrictScoping(t *testing.T) {
	validPrimary := "stores/42/products/2026/12/abc-123.webp"
	wantThumb := "stores/42/products/2026/12/abc-123_thumb.webp"

	if !IsProductMediaWebPKey(validPrimary) {
		t.Fatalf("expected %q to be valid primary product webp key", validPrimary)
	}
	if got := ProductThumbnailKeyFor(validPrimary); got != wantThumb {
		t.Fatalf("ProductThumbnailKeyFor = %q, want %q", got, wantThumb)
	}
	if !IsProductThumbnailKey(wantThumb) {
		t.Fatalf("expected %q to be valid thumbnail key", wantThumb)
	}
	if got := PrimaryKeyFromThumbnailKey(wantThumb); got != validPrimary {
		t.Fatalf("PrimaryKeyFromThumbnailKey = %q, want %q", got, validPrimary)
	}

	// Must reject traversal, private/billing/support, branding, non-webp, store 0, already-thumb
	invalidPrimaries := []string{
		"",
		"stores/42/products/2026/12/abc_thumb.webp",
		"stores/42/branding/2026/12/logo.webp",
		"stores/42/billing/2026/12/proof.webp",
		"private/stores/42/products/2026/12/a.webp",
		"stores/42/products/../../1/products/a.webp",
		"stores/0/products/2026/12/a.webp",
		"stores/42/products/2026/12/a.jpg",
		"platform/branding/2026/12/logo.webp",
	}
	for _, k := range invalidPrimaries {
		if IsProductMediaWebPKey(k) {
			t.Errorf("IsProductMediaWebPKey(%q) = true, want false", k)
		}
		if got := ProductThumbnailKeyFor(k); got != "" {
			t.Errorf("ProductThumbnailKeyFor(%q) = %q, want empty", k, got)
		}
	}

	invalidThumbs := []string{
		"",
		"stores/42/products/2026/12/_thumb.webp",
		"stores/42/branding/2026/12/logo_thumb.webp",
		"stores/42/products/2026/12/a.webp",
		"stores/42/products/../../1/products/a_thumb.webp",
		"private/stores/42/products/2026/12/a_thumb.webp",
	}
	for _, k := range invalidThumbs {
		if IsProductThumbnailKey(k) {
			t.Errorf("IsProductThumbnailKey(%q) = true, want false", k)
		}
	}
}

func makeTexturedTestWebP(t *testing.T, w, h int) []byte {
	t.Helper()
	img := image.NewNRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			a := uint8(255)
			if x < 40 && y < 40 {
				a = 0
			}
			img.SetNRGBA(x, y, color.NRGBA{
				R: uint8((x*7 + y*3) % 255),
				G: uint8((x*11 + y*5) % 255),
				B: uint8((x*13 + y*17) % 255),
				A: a,
			})
		}
	}
	var buf bytes.Buffer
	if err := webp.Encode(&buf, img, webp.Options{Quality: 82, Method: 4}); err != nil {
		t.Fatalf("encode test webp: %v", err)
	}
	return buf.Bytes()
}

func TestResolveOrGenerateProductThumbnail_LazyBackfillSweeperAndHardDelete(t *testing.T) {
	tmpRoot := t.TempDir()
	pubRoot := filepath.Join(tmpRoot, "public")
	privRoot := filepath.Join(tmpRoot, "private")

	localCfg := &config.Config{
		StorageDriver:      "local",
		StorageLocalRoot:   pubRoot,
		StoragePrivateRoot: privRoot,
		StoragePublicURL:   "/storage",
	}
	prevCfg := config.AppConfig
	config.AppConfig = localCfg
	t.Cleanup(func() { config.AppConfig = prevCfg })

	localStrg := storage.NewLocalStorageService(localCfg)
	primaryKey := "stores/7/products/2026/12/legacy-card.webp"
	thumbKey := ProductThumbnailKeyFor(primaryKey)

	// 1. Seed a legacy 1200x900 product WebP WITHOUT a pre-existing _thumb.webp
	primaryBytes := makeTexturedTestWebP(t, 1200, 900)
	if _, err := localStrg.Upload(context.Background(), primaryKey, bytes.NewReader(primaryBytes), int64(len(primaryBytes)), "image/webp"); err != nil {
		t.Fatalf("upload primary webp: %v", err)
	}

	// 2. Requesting _thumb.webp resolves via lazy generation (Zero-404) & persists on disk
	thumbBytes, ct, err := ResolveOrGenerateProductThumbnail(context.Background(), localStrg, pubRoot, thumbKey)
	if err != nil {
		t.Fatalf("ResolveOrGenerateProductThumbnail failed: %v", err)
	}
	if ct != "image/webp" || len(thumbBytes) == 0 {
		t.Fatalf("unexpected thumb result: ct=%q len=%d", ct, len(thumbBytes))
	}
	decoded, _, decErr := image.Decode(bytes.NewReader(thumbBytes))
	if decErr != nil {
		t.Fatalf("decode generated thumb failed: %v", decErr)
	}
	if decoded.Bounds().Dx() != 480 || decoded.Bounds().Dy() != 360 {
		t.Fatalf("expected 480x360 thumbnail, got %dx%d", decoded.Bounds().Dx(), decoded.Bounds().Dy())
	}
	if _, _, _, cornerA := decoded.At(2, 2).RGBA(); cornerA != 0 {
		t.Fatalf("expected alpha=0 preserved on 480px WebP thumbnail, got %d", cornerA)
	}
	if len(thumbBytes) >= len(primaryBytes) {
		t.Fatalf("expected thumbnail (%d bytes) to be smaller than 1200x900 primary (%d bytes)", len(thumbBytes), len(primaryBytes))
	}

	thumbDiskPath := filepath.Join(pubRoot, filepath.FromSlash(thumbKey))
	if _, statErr := os.Stat(thumbDiskPath); statErr != nil {
		t.Fatalf("expected lazy-generated thumbnail persisted on disk at %q: %v", thumbDiskPath, statErr)
	}

	// Non-existent primary must return os.ErrNotExist (404)
	if _, _, missErr := ResolveOrGenerateProductThumbnail(context.Background(), localStrg, pubRoot, "stores/7/products/2026/12/missing_thumb.webp"); missErr == nil {
		t.Fatalf("expected error for missing primary image")
	}

	// 3. Storage Sweeper (SyncStoreStorageUsed) MUST protect _thumb.webp for active products (even > 2h old)
	oldTime := time.Now().Add(-5 * time.Hour)
	_ = os.Chtimes(filepath.Join(pubRoot, filepath.FromSlash(primaryKey)), oldTime, oldTime)
	_ = os.Chtimes(thumbDiskPath, oldTime, oldTime)

	db := newHardeningDB(t)
	st := models.Store{ID: 7, UserID: 1, Slug: "toko-thumb", StoreTitle: "Toko Thumb", Plan: "free"}
	if err := db.Create(&st).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}
	prod := models.Product{
		StoreID:  st.ID,
		Name:     "Keramik Thumb",
		ImageURL: "/storage/" + primaryKey,
		IsActive: true,
	}
	if err := db.Create(&prod).Error; err != nil {
		t.Fatalf("create product: %v", err)
	}

	reconciledBytes := SyncStoreStorageUsed(db, st.ID, localStrg)
	expectedBytes := int64(len(primaryBytes) + len(thumbBytes))
	if reconciledBytes != expectedBytes {
		t.Fatalf("SyncStoreStorageUsed = %d, want %d (primary+thumb)", reconciledBytes, expectedBytes)
	}
	if _, statErr := os.Stat(thumbDiskPath); statErr != nil {
		t.Fatalf("SyncStoreStorageUsed falsely pruned active product thumbnail: %v", statErr)
	}

	// 4. HardDeleteFile on primary URL MUST delete BOTH primary AND companion _thumb.webp
	freed, delErr := HardDeleteFile("/storage/"+primaryKey, localStrg)
	if delErr != nil {
		t.Fatalf("HardDeleteFile error: %v", delErr)
	}
	if _, statErr := os.Stat(filepath.Join(pubRoot, filepath.FromSlash(primaryKey))); !os.IsNotExist(statErr) {
		t.Fatalf("expected primary image removed after HardDeleteFile")
	}
	if _, statErr := os.Stat(thumbDiskPath); !os.IsNotExist(statErr) {
		t.Fatalf("expected companion thumbnail removed after HardDeleteFile (freed=%d)", freed)
	}
}
