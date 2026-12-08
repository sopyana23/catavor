package services

import (
	"bytes"
	"context"
	"encoding/json"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"math/rand"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/storage"

	"github.com/gen2brain/webp"
	"github.com/glebarez/sqlite"
	"gorm.io/datatypes"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func makePatternImage(w, h int, withAlpha bool) *image.NRGBA {
	rng := rand.New(rand.NewSource(42))
	img := image.NewNRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			a := uint8(255)
			if withAlpha && x < w/8 && y < h/8 {
				a = 0
			}
			// Smooth gradient + realistic micro-texture noise so lossless VP8L behaves like a real photo
			noise := uint8(rng.Intn(36))
			img.SetNRGBA(x, y, color.NRGBA{
				R: uint8((x*255/max(1, w) + int(noise)) % 256),
				G: uint8((y*255/max(1, h) + int(noise)) % 256),
				B: uint8(((x+y)*127/max(1, w+h) + int(noise)) % 256),
				A: a,
			})
		}
	}
	return img
}

func TestRunMediaBackfillAndOptimization_DryRunAndApplyEndToEnd(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.Store{}, &models.Product{}, &models.ProductImage{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	tmpDir := t.TempDir()
	cfg := &config.Config{
		AppEnv:             "local",
		StorageDriver:      "local",
		StorageLocalRoot:   filepath.Join(tmpDir, "public"),
		StoragePrivateRoot: filepath.Join(tmpDir, "private"),
		StoragePublicURL:   "https://catavor.com/storage",
	}
	config.AppConfig = cfg
	t.Cleanup(func() { config.AppConfig = nil })

	localStrg := storage.NewLocalStorageService(cfg)
	ctx := context.Background()

	// 1. Seed a legacy JPEG product image (1800x1200 -> should convert to <=1600px .webp + _thumb.webp + rewrite DB)
	var jpgBuf bytes.Buffer
	if err := jpeg.Encode(&jpgBuf, makePatternImage(1800, 1200, false), &jpeg.Options{Quality: 95}); err != nil {
		t.Fatalf("encode jpg: %v", err)
	}
	jpgKey := "stores/1/products/2026/10/legacy-photo.jpg"
	if _, err := localStrg.Upload(ctx, jpgKey, bytes.NewReader(jpgBuf.Bytes()), int64(jpgBuf.Len()), "image/jpeg"); err != nil {
		t.Fatalf("upload jpg: %v", err)
	}

	// 2. Seed a bloated lossless VP8L branding WebP (1200x600 with alpha -> should recompress to lossy WebP with alpha)
	var bloatedWebpBuf bytes.Buffer
	if err := webp.Encode(&bloatedWebpBuf, makePatternImage(1200, 600, true), webp.Options{Lossless: true, Method: 4}); err != nil {
		t.Fatalf("encode bloated lossless webp: %v", err)
	}
	brandKey := "stores/1/branding/2026/10/bloated-cover.webp"
	if _, err := localStrg.Upload(ctx, brandKey, bytes.NewReader(bloatedWebpBuf.Bytes()), int64(bloatedWebpBuf.Len()), "image/webp"); err != nil {
		t.Fatalf("upload brand webp: %v", err)
	}

	// 3. Seed an already-optimal product WebP (1000x1000 q82) WITHOUT a _thumb.webp
	optBytes, _, _, err := EncodeOptimizedPrimaryWebP(makePatternImage(1000, 1000, false), 1600, 1600)
	if err != nil {
		t.Fatalf("encode optimal webp: %v", err)
	}
	optKey := "stores/1/products/2026/12/already-optimal.webp"
	if _, err := localStrg.Upload(ctx, optKey, bytes.NewReader(optBytes), int64(len(optBytes)), "image/webp"); err != nil {
		t.Fatalf("upload optimal webp: %v", err)
	}

	// 4. Seed a small transparent logo PNG (128x128) -> should convert to lossless VP8L WebP
	var logoPngBuf bytes.Buffer
	if err := png.Encode(&logoPngBuf, makePatternImage(128, 128, true)); err != nil {
		t.Fatalf("encode logo png: %v", err)
	}
	logoKey := "stores/1/branding/2026/10/small-logo.png"
	if _, err := localStrg.Upload(ctx, logoKey, bytes.NewReader(logoPngBuf.Bytes()), int64(logoPngBuf.Len()), "image/png"); err != nil {
		t.Fatalf("upload logo png: %v", err)
	}

	store := models.Store{
		ID:            1,
		UserID:        1,
		Slug:          "test-store",
		StoreTitle:    "Test Store",
		StoreCoverURL: "https://catavor.com/storage/" + brandKey,
		StoreLogoURL:  "/storage/" + logoKey,
	}
	if err := db.Create(&store).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}

	detailJSON, _ := json.Marshal(map[string]interface{}{
		"images": []string{
			"https://catavor.com/storage/" + jpgKey,
			"https://catavor.com/storage/" + optKey,
		},
	})
	prod := models.Product{
		StoreID:      1,
		Name:         "Sample Item",
		ImageURL:     "https://catavor.com/storage/" + jpgKey,
		DetailedInfo: datatypes.JSON(detailJSON),
	}
	if err := db.Create(&prod).Error; err != nil {
		t.Fatalf("create product: %v", err)
	}
	if err := db.Create(&models.ProductImage{
		ProductID: prod.ID,
		ImageURL:  "https://catavor.com/storage/" + jpgKey,
	}).Error; err != nil {
		t.Fatalf("create product_image: %v", err)
	}

	// A. DRY-RUN MUST NOT MUTATE STORAGE OR DB
	dryReport, err := RunMediaBackfillAndOptimization(ctx, db, localStrg, nil, MediaBackfillOptions{
		Apply:           false,
		IncludeBranding: true,
		SyncQuota:       true,
	})
	if err != nil {
		t.Fatalf("dry-run failed: %v", err)
	}
	if dryReport.Mode != "dry-run" || dryReport.ErrorsCount != 0 {
		t.Fatalf("unexpected dry-run status: mode=%s errors=%d actions=%+v", dryReport.Mode, dryReport.ErrorsCount, dryReport.Actions)
	}
	if dryReport.NonWebPConverted != 2 {
		t.Fatalf("dry-run NonWebPConverted=%d, want 2 (legacy jpg + logo png)", dryReport.NonWebPConverted)
	}
	if dryReport.WebPRecompressed != 1 {
		t.Fatalf("dry-run WebPRecompressed=%d, want 1 (bloated cover)", dryReport.WebPRecompressed)
	}
	if dryReport.WebPAlreadyOptimalSkipped != 1 {
		t.Fatalf("dry-run WebPAlreadyOptimalSkipped=%d, want 1", dryReport.WebPAlreadyOptimalSkipped)
	}
	if dryReport.ThumbsBackfilled != 2 {
		t.Fatalf("dry-run ThumbsBackfilled=%d, want 2", dryReport.ThumbsBackfilled)
	}
	// Verify zero disk/DB mutation during dry-run
	if !objectExistsInStorage(ctx, localStrg, jpgKey) {
		t.Fatalf("dry-run unexpectedly deleted legacy jpg")
	}
	if objectExistsInStorage(ctx, localStrg, ProductThumbnailKeyFor(optKey)) {
		t.Fatalf("dry-run unexpectedly created thumbnail on disk")
	}
	var unchangedProd models.Product
	db.First(&unchangedProd, prod.ID)
	if !strings.HasSuffix(unchangedProd.ImageURL, ".jpg") {
		t.Fatalf("dry-run unexpectedly mutated product image_url to %q", unchangedProd.ImageURL)
	}

	// B. APPLY MUTATES STORAGE, REWRITES DB REFS, CREATES THUMBS, AND RECONCILES QUOTA
	applyReport, err := RunMediaBackfillAndOptimization(ctx, db, localStrg, nil, MediaBackfillOptions{
		Apply:           true,
		IncludeBranding: true,
		SyncQuota:       true,
	})
	if err != nil {
		t.Fatalf("apply failed: %v", err)
	}
	if applyReport.Mode != "apply" || applyReport.ErrorsCount != 0 {
		t.Fatalf("unexpected apply status: mode=%s errors=%d actions=%+v", applyReport.Mode, applyReport.ErrorsCount, applyReport.Actions)
	}
	if applyReport.NonWebPConverted != 2 || applyReport.WebPRecompressed != 1 || applyReport.ThumbsBackfilled != 2 {
		t.Fatalf("apply counters mismatch: %+v", applyReport)
	}

	// Verify legacy jpg removed and converted webp + thumb exist
	newJpgWebpKey := "stores/1/products/2026/10/legacy-photo.webp"
	if objectExistsInStorage(ctx, localStrg, jpgKey) {
		t.Fatalf("expected legacy jpg deleted after apply")
	}
	if !objectExistsInStorage(ctx, localStrg, newJpgWebpKey) {
		t.Fatalf("expected converted webp at %s", newJpgWebpKey)
	}
	if !objectExistsInStorage(ctx, localStrg, ProductThumbnailKeyFor(newJpgWebpKey)) {
		t.Fatalf("expected 480px thumb for converted product")
	}
	if !objectExistsInStorage(ctx, localStrg, ProductThumbnailKeyFor(optKey)) {
		t.Fatalf("expected 480px thumb for existing optimal product")
	}

	// Verify DB references updated cleanly across products, detailed_info, product_images, and stores
	var updatedProd models.Product
	db.First(&updatedProd, prod.ID)
	if updatedProd.ImageURL != "https://catavor.com/storage/"+newJpgWebpKey {
		t.Fatalf("product image_url=%q, want %q", updatedProd.ImageURL, "https://catavor.com/storage/"+newJpgWebpKey)
	}
	var parsedDetail map[string]interface{}
	_ = json.Unmarshal(updatedProd.DetailedInfo, &parsedDetail)
	imgs := parsedDetail["images"].([]interface{})
	if imgs[0].(string) != "https://catavor.com/storage/"+newJpgWebpKey {
		t.Fatalf("detailed_info.images[0]=%q, want converted webp", imgs[0])
	}
	var updatedPI models.ProductImage
	db.Where("product_id = ?", prod.ID).First(&updatedPI)
	if updatedPI.ImageURL != "https://catavor.com/storage/"+newJpgWebpKey {
		t.Fatalf("product_images.image_url=%q, want converted webp", updatedPI.ImageURL)
	}
	var updatedStore models.Store
	db.First(&updatedStore, 1)
	if updatedStore.StoreLogoURL != "/storage/stores/1/branding/2026/10/small-logo.webp" {
		t.Fatalf("store_logo_url=%q, want converted webp", updatedStore.StoreLogoURL)
	}
	if updatedStore.StorageUsedBytes <= 0 {
		t.Fatalf("expected reconciled storage_used_bytes > 0, got %d", updatedStore.StorageUsedBytes)
	}

	// Verify bloated cover rotated to a fresh content-hashed key, old key deleted, DB rewritten, shrank >50%, and preserved alpha
	if objectExistsInStorage(ctx, localStrg, brandKey) {
		t.Fatalf("expected old bloated cover key %s to be deleted after key rotation", brandKey)
	}
	if updatedStore.StoreCoverURL == "https://catavor.com/storage/"+brandKey {
		t.Fatalf("expected store_cover_url to rotate to new CDN-safe key, still %q", updatedStore.StoreCoverURL)
	}
	rotatedCoverKey := sanitizeRelativeStorageKey(ExtractStorageKey(updatedStore.StoreCoverURL))
	if !strings.Contains(rotatedCoverKey, "-opt") || !strings.HasSuffix(rotatedCoverKey, ".webp") {
		t.Fatalf("expected rotated cover key with -opt<hash>.webp, got %q", rotatedCoverKey)
	}
	coverDiskPath := filepath.Join(cfg.StorageLocalRoot, filepath.FromSlash(rotatedCoverKey))
	afterCoverBytes, err := os.ReadFile(coverDiskPath)
	if err != nil {
		t.Fatalf("read optimized cover at rotated key %s: %v", rotatedCoverKey, err)
	}
	if len(afterCoverBytes) >= bloatedWebpBuf.Len()/2 {
		t.Fatalf("expected bloated cover to shrink >50%%: before=%d after=%d", bloatedWebpBuf.Len(), len(afterCoverBytes))
	}
	decCover, _, err := image.Decode(bytes.NewReader(afterCoverBytes))
	if err != nil {
		t.Fatalf("decode optimized cover: %v", err)
	}
	if _, _, _, a := decCover.At(2, 2).RGBA(); a != 0 {
		t.Fatalf("expected transparent pixel preserved after recompression, got alpha=%d", a)
	}

	// C. SECOND RUN MUST BE 100% IDEMPOTENT (0 conversions, 0 recompressions, 0 new thumbs)
	secondReport, err := RunMediaBackfillAndOptimization(ctx, db, localStrg, nil, MediaBackfillOptions{
		Apply:           true,
		IncludeBranding: true,
		SyncQuota:       false,
	})
	if err != nil {
		t.Fatalf("idempotent rerun failed: %v", err)
	}
	if secondReport.NonWebPConverted != 0 || secondReport.WebPRecompressed != 0 || secondReport.KeysRotated != 0 || secondReport.ThumbsBackfilled != 0 || secondReport.ThumbsAlreadyPresent != 2 {
		t.Fatalf("expected idempotent 2nd run, got: %+v", secondReport)
	}
}

func TestBuildRotatedWebPKey_DeterministicAndNeverChainsSuffix(t *testing.T) {
	payloadA := []byte("webp-payload-v1")
	payloadB := []byte("webp-payload-v2")

	k1 := buildRotatedWebPKey("stores/1/branding/2026/12/e04081d1-cover.webp", payloadA)
	if !strings.HasPrefix(k1, "stores/1/branding/2026/12/e04081d1-cover-opt") || !strings.HasSuffix(k1, ".webp") {
		t.Fatalf("unexpected rotated key k1=%q", k1)
	}
	// Repeating with same payload is identical (idempotent)
	if k1Again := buildRotatedWebPKey(k1, payloadA); k1Again != k1 {
		t.Fatalf("expected idempotent key for same payload: got %q want %q", k1Again, k1)
	}
	// Rotating again with new payload replaces old -opt suffix instead of chaining
	k2 := buildRotatedWebPKey(k1, payloadB)
	if k2 == k1 {
		t.Fatalf("expected different key for different payload")
	}
	if strings.Count(k2, "-opt") != 1 {
		t.Fatalf("expected exactly one -opt suffix (no chaining), got %q", k2)
	}
}

func TestRunMediaBackfillAndOptimization_BrandingOnlyRotateKeysAndIdempotency(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.Store{}, &models.Product{}, &models.ProductImage{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	tmpDir := t.TempDir()
	cfg := &config.Config{
		AppEnv:             "local",
		StorageDriver:      "local",
		StorageLocalRoot:   filepath.Join(tmpDir, "public"),
		StoragePrivateRoot: filepath.Join(tmpDir, "private"),
		StoragePublicURL:   "https://catavor.com/storage",
	}
	config.AppConfig = cfg
	t.Cleanup(func() { config.AppConfig = nil })

	localStrg := storage.NewLocalStorageService(cfg)
	ctx := context.Background()

	// Seed an already-optimal WebP cover (simulating R2 file overwritten in place before key rotation existed)
	optCoverBytes, _, _, err := EncodeOptimizedPrimaryWebP(makePatternImage(1200, 400, false), 1600, 640)
	if err != nil {
		t.Fatalf("encode optimal cover: %v", err)
	}
	oldCoverKey := "stores/1/branding/2026/12/stale-cdn-cover.webp"
	if _, err := localStrg.Upload(ctx, oldCoverKey, bytes.NewReader(optCoverBytes), int64(len(optCoverBytes)), "image/webp"); err != nil {
		t.Fatalf("upload cover: %v", err)
	}

	// Seed an already-optimal product WebP that MUST NOT be touched when BrandingOnly=true
	optProdBytes, _, _, err := EncodeOptimizedPrimaryWebP(makePatternImage(800, 800, false), 1600, 1600)
	if err != nil {
		t.Fatalf("encode optimal product: %v", err)
	}
	prodKey := "stores/1/products/2026/12/untouched-prod.webp"
	if _, err := localStrg.Upload(ctx, prodKey, bytes.NewReader(optProdBytes), int64(len(optProdBytes)), "image/webp"); err != nil {
		t.Fatalf("upload prod: %v", err)
	}

	if err := db.Create(&models.Store{
		ID:            1,
		UserID:        1,
		Slug:          "dfunny",
		StoreTitle:    "DFunny",
		StoreCoverURL: "https://catavor.com/storage/" + oldCoverKey,
	}).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}
	if err := db.Create(&models.Product{
		StoreID:  1,
		Name:     "Untouched Product",
		ImageURL: "https://catavor.com/storage/" + prodKey,
	}).Error; err != nil {
		t.Fatalf("create product: %v", err)
	}

	// 1. Apply BrandingOnly + RotateKeys -> rotates ONLY cover (exact bytes preserved), ignores product
	rep1, err := RunMediaBackfillAndOptimization(ctx, db, localStrg, nil, MediaBackfillOptions{
		Apply:        true,
		StoreID:      1,
		BrandingOnly: true,
		RotateKeys:   true,
		SyncQuota:    true,
	})
	if err != nil {
		t.Fatalf("rotate apply failed: %v", err)
	}
	if rep1.ErrorsCount != 0 || rep1.ActiveProductImages != 0 || rep1.ActiveBrandingImages != 1 || rep1.KeysRotated != 1 {
		t.Fatalf("unexpected branding-only rotate report: %+v", rep1)
	}
	if objectExistsInStorage(ctx, localStrg, oldCoverKey) {
		t.Fatalf("expected old cover key removed after rotation")
	}
	if !objectExistsInStorage(ctx, localStrg, prodKey) {
		t.Fatalf("expected product key untouched when BrandingOnly=true")
	}

	var st models.Store
	db.First(&st, 1)
	newCoverKey := sanitizeRelativeStorageKey(ExtractStorageKey(st.StoreCoverURL))
	if newCoverKey == oldCoverKey || !strings.Contains(newCoverKey, "-opt") {
		t.Fatalf("expected rotated store_cover_url, got %q", st.StoreCoverURL)
	}
	gotBytes, err := os.ReadFile(filepath.Join(cfg.StorageLocalRoot, filepath.FromSlash(newCoverKey)))
	if err != nil {
		t.Fatalf("read rotated cover: %v", err)
	}
	if !bytes.Equal(gotBytes, optCoverBytes) {
		t.Fatalf("expected zero-loss byte-for-byte copy on rotate_key (before=%d after=%d)", len(optCoverBytes), len(gotBytes))
	}

	// 2. Rerunning BrandingOnly + RotateKeys MUST be 100% idempotent (0 rotated, 1 skipped)
	rep2, err := RunMediaBackfillAndOptimization(ctx, db, localStrg, nil, MediaBackfillOptions{
		Apply:        true,
		StoreID:      1,
		BrandingOnly: true,
		RotateKeys:   true,
		SyncQuota:    false,
	})
	if err != nil {
		t.Fatalf("idempotent rotate rerun failed: %v", err)
	}
	if rep2.KeysRotated != 0 || rep2.WebPAlreadyOptimalSkipped != 1 || rep2.ErrorsCount != 0 {
		t.Fatalf("expected 100%% idempotent rotate rerun, got: %+v", rep2)
	}
}

func TestRunMediaBackfillAndOptimization_ProductRecompressRotatesKeyAndReplacesOldThumb(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.Store{}, &models.Product{}, &models.ProductImage{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	tmpDir := t.TempDir()
	cfg := &config.Config{
		AppEnv:             "local",
		StorageDriver:      "local",
		StorageLocalRoot:   filepath.Join(tmpDir, "public"),
		StoragePrivateRoot: filepath.Join(tmpDir, "private"),
		StoragePublicURL:   "https://catavor.com/storage",
	}
	config.AppConfig = cfg
	t.Cleanup(func() { config.AppConfig = nil })

	localStrg := storage.NewLocalStorageService(cfg)
	ctx := context.Background()

	// Seed a bloated VP8L product WebP + existing companion _thumb.webp
	var bloatedProd bytes.Buffer
	if err := webp.Encode(&bloatedProd, makePatternImage(1000, 1000, true), webp.Options{Lossless: true, Method: 4}); err != nil {
		t.Fatalf("encode bloated product webp: %v", err)
	}
	oldProdKey := "stores/1/products/2026/12/bloated-prod.webp"
	oldThumbKey := ProductThumbnailKeyFor(oldProdKey)
	if _, err := localStrg.Upload(ctx, oldProdKey, bytes.NewReader(bloatedProd.Bytes()), int64(bloatedProd.Len()), "image/webp"); err != nil {
		t.Fatalf("upload bloated prod: %v", err)
	}
	if _, err := localStrg.Upload(ctx, oldThumbKey, bytes.NewReader([]byte("old-thumb")), 9, "image/webp"); err != nil {
		t.Fatalf("upload old thumb: %v", err)
	}

	if err := db.Create(&models.Store{ID: 1, UserID: 1, Slug: "prod-rotate"}).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}
	prod := models.Product{
		StoreID:  1,
		Name:     "Bloated Product",
		ImageURL: "https://catavor.com/storage/" + oldProdKey,
	}
	if err := db.Create(&prod).Error; err != nil {
		t.Fatalf("create product: %v", err)
	}

	rep, err := RunMediaBackfillAndOptimization(ctx, db, localStrg, nil, MediaBackfillOptions{
		Apply:           true,
		IncludeBranding: false,
		SyncQuota:       true,
	})
	if err != nil {
		t.Fatalf("apply failed: %v", err)
	}
	if rep.ErrorsCount != 0 || rep.WebPRecompressed != 1 || rep.ThumbsBackfilled != 1 {
		t.Fatalf("unexpected product recompress report: %+v", rep)
	}

	var updatedProd models.Product
	db.First(&updatedProd, prod.ID)
	newProdKey := sanitizeRelativeStorageKey(ExtractStorageKey(updatedProd.ImageURL))
	if newProdKey == oldProdKey || !strings.Contains(newProdKey, "-opt") {
		t.Fatalf("expected rotated product key, got %q", updatedProd.ImageURL)
	}
	if objectExistsInStorage(ctx, localStrg, oldProdKey) {
		t.Fatalf("expected old product key deleted")
	}
	if objectExistsInStorage(ctx, localStrg, oldThumbKey) {
		t.Fatalf("expected old orphan thumbnail %s deleted", oldThumbKey)
	}
	if !objectExistsInStorage(ctx, localStrg, newProdKey) {
		t.Fatalf("expected new rotated product key %s to exist", newProdKey)
	}
	if !objectExistsInStorage(ctx, localStrg, ProductThumbnailKeyFor(newProdKey)) {
		t.Fatalf("expected new companion thumbnail %s to exist", ProductThumbnailKeyFor(newProdKey))
	}
}

func TestSwapStoreWebPObject_RollsBackNewKeyWhenDBRewriteFails(t *testing.T) {
	// Open a DB WITHOUT migrating the products table so rewriteStoreMediaReferencesInDB fails mid-transaction
	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.Store{}); err != nil {
		t.Fatalf("automigrate store only: %v", err)
	}

	tmpDir := t.TempDir()
	cfg := &config.Config{
		AppEnv:             "local",
		StorageDriver:      "local",
		StorageLocalRoot:   filepath.Join(tmpDir, "public"),
		StoragePrivateRoot: filepath.Join(tmpDir, "private"),
		StoragePublicURL:   "https://catavor.com/storage",
	}
	localStrg := storage.NewLocalStorageService(cfg)
	ctx := context.Background()

	oldKey := "stores/1/branding/2026/12/keep-me.webp"
	newKey := "stores/1/branding/2026/12/keep-me-opt12345678.webp"
	if _, err := localStrg.Upload(ctx, oldKey, bytes.NewReader([]byte("old-bytes")), 9, "image/webp"); err != nil {
		t.Fatalf("upload old key: %v", err)
	}

	swapErr := swapStoreWebPObject(ctx, db, localStrg, nil, 1, mediaRoleStoreCover, oldKey, newKey, []byte("new-bytes"), true, false)
	if swapErr == nil {
		t.Fatalf("expected swapStoreWebPObject to fail when products table is missing")
	}
	if objectExistsInStorage(ctx, localStrg, newKey) {
		t.Fatalf("expected newly uploaded key %s to be rolled back on DB failure", newKey)
	}
	if !objectExistsInStorage(ctx, localStrg, oldKey) {
		t.Fatalf("expected original key %s to remain intact on DB failure", oldKey)
	}
}

func TestRunMediaBackfillAndOptimization_PlatformBrandingFaviconAndLogos(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.Setting{}, &models.Store{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	tmpDir := t.TempDir()
	cfg := &config.Config{
		AppEnv:             "local",
		StorageDriver:      "local",
		StorageLocalRoot:   filepath.Join(tmpDir, "public"),
		StoragePrivateRoot: filepath.Join(tmpDir, "private"),
		StoragePublicURL:   "https://catavor.com/storage",
	}
	config.AppConfig = cfg
	t.Cleanup(func() { config.AppConfig = nil })

	localStrg := storage.NewLocalStorageService(cfg)
	ctx := context.Background()

	// 1. Seed 256x256 uncompressed favicon PNG -> should resize <=192x192 PNG and shrink
	var favBuf bytes.Buffer
	if err := png.Encode(&favBuf, makePatternImage(256, 256, true)); err != nil {
		t.Fatalf("encode favicon png: %v", err)
	}
	favKey := "platform/branding/2026/11/fav-legacy.png"
	if _, err := localStrg.Upload(ctx, favKey, bytes.NewReader(favBuf.Bytes()), int64(favBuf.Len()), "image/png"); err != nil {
		t.Fatalf("upload favicon: %v", err)
	}

	// 2. Seed 500x500 primary/dark PNG shared across two settings -> should convert to WebP and update BOTH rows
	var logoBuf bytes.Buffer
	if err := png.Encode(&logoBuf, makePatternImage(500, 500, true)); err != nil {
		t.Fatalf("encode logo png: %v", err)
	}
	sharedLogoKey := "platform/branding/2026/11/primary-shared.png"
	if _, err := localStrg.Upload(ctx, sharedLogoKey, bytes.NewReader(logoBuf.Bytes()), int64(logoBuf.Len()), "image/png"); err != nil {
		t.Fatalf("upload primary logo: %v", err)
	}

	// 3. Seed 1024x256 desktop landing PNG -> should convert to WebP
	var deskBuf bytes.Buffer
	if err := png.Encode(&deskBuf, makePatternImage(1024, 256, true)); err != nil {
		t.Fatalf("encode desktop logo png: %v", err)
	}
	deskKey := "platform/branding/2026/12/landing-desk.png"
	if _, err := localStrg.Upload(ctx, deskKey, bytes.NewReader(deskBuf.Bytes()), int64(deskBuf.Len()), "image/png"); err != nil {
		t.Fatalf("upload desktop logo: %v", err)
	}

	for _, row := range []models.Setting{
		{Key: "platform_favicon_url", Value: "https://catavor.com/storage/" + favKey},
		{Key: "platform_logo_primary_url", Value: "https://catavor.com/storage/" + sharedLogoKey},
		{Key: "platform_logo_dark_url", Value: "https://catavor.com/storage/" + sharedLogoKey},
		{Key: "platform_logo_landing_desktop_url", Value: "https://catavor.com/storage/" + deskKey},
	} {
		if err := db.Create(&row).Error; err != nil {
			t.Fatalf("create setting %s: %v", row.Key, err)
		}
	}

	// Apply platform-only optimization
	rep, err := RunMediaBackfillAndOptimization(ctx, db, localStrg, nil, MediaBackfillOptions{
		Apply:        true,
		PlatformOnly: true,
	})
	if err != nil {
		t.Fatalf("platform optimize failed: %v", err)
	}
	if rep.ErrorsCount != 0 || rep.StoresScanned != 0 || rep.PlatformBrandingImages != 3 || rep.PlatformBrandingOptimized != 3 {
		t.Fatalf("unexpected platform optimize report: %+v", rep)
	}
	if rep.PlatformBytesAfter >= rep.PlatformBytesBefore/2 {
		t.Fatalf("expected >50%% savings on platform branding assets: before=%d after=%d", rep.PlatformBytesBefore, rep.PlatformBytesAfter)
	}

	// Verify favicon stayed PNG, resized to <=192x192, and rotated key
	var favRow, primRow, darkRow, deskRow models.Setting
	db.Where("key = ?", "platform_favicon_url").First(&favRow)
	db.Where("key = ?", "platform_logo_primary_url").First(&primRow)
	db.Where("key = ?", "platform_logo_dark_url").First(&darkRow)
	db.Where("key = ?", "platform_logo_landing_desktop_url").First(&deskRow)

	if !strings.HasSuffix(favRow.Value, ".png") || !strings.Contains(favRow.Value, "-opt") {
		t.Fatalf("expected rotated PNG favicon, got %q", favRow.Value)
	}
	newFavKey := sanitizeRelativeStorageKey(ExtractStorageKey(favRow.Value))
	favBytes, err := os.ReadFile(filepath.Join(cfg.StorageLocalRoot, filepath.FromSlash(newFavKey)))
	if err != nil {
		t.Fatalf("read optimized favicon: %v", err)
	}
	favCfg, favFmt, err := image.DecodeConfig(bytes.NewReader(favBytes))
	if err != nil || favFmt != "png" || favCfg.Width > 192 || favCfg.Height > 192 {
		t.Fatalf("unexpected favicon format/dims: fmt=%s %dx%d err=%v", favFmt, favCfg.Width, favCfg.Height, err)
	}

	// Verify both shared logo settings point to the SAME rotated .webp and old PNG deleted
	if primRow.Value != darkRow.Value || !strings.HasSuffix(primRow.Value, ".webp") {
		t.Fatalf("expected shared primary/dark settings rewritten to same .webp: prim=%q dark=%q", primRow.Value, darkRow.Value)
	}
	if !strings.HasSuffix(deskRow.Value, ".webp") {
		t.Fatalf("expected desktop landing logo converted to .webp, got %q", deskRow.Value)
	}
	newDeskKey := sanitizeRelativeStorageKey(ExtractStorageKey(deskRow.Value))
	deskOutBytes, err := os.ReadFile(filepath.Join(cfg.StorageLocalRoot, filepath.FromSlash(newDeskKey)))
	if err != nil {
		t.Fatalf("read optimized desktop landing logo: %v", err)
	}
	deskCfg, deskFmt, err := image.DecodeConfig(bytes.NewReader(deskOutBytes))
	if err != nil || deskFmt != "webp" || deskCfg.Width > 360 || deskCfg.Height > 144 {
		t.Fatalf("unexpected desktop landing logo format/dims: fmt=%s %dx%d err=%v", deskFmt, deskCfg.Width, deskCfg.Height, err)
	}
	if objectExistsInStorage(ctx, localStrg, favKey) || objectExistsInStorage(ctx, localStrg, sharedLogoKey) || objectExistsInStorage(ctx, localStrg, deskKey) {
		t.Fatalf("expected legacy platform PNG keys deleted after optimization")
	}

	// Verify 2nd run is 100% idempotent
	rep2, err := RunMediaBackfillAndOptimization(ctx, db, localStrg, nil, MediaBackfillOptions{
		Apply:        true,
		PlatformOnly: true,
	})
	if err != nil {
		t.Fatalf("2nd platform optimize run failed: %v", err)
	}
	if rep2.PlatformBrandingOptimized != 0 || rep2.ErrorsCount != 0 || rep2.WebPAlreadyOptimalSkipped != 3 {
		t.Fatalf("expected idempotent 2nd platform run, got: %+v", rep2)
	}
}

func TestRunMediaBackfillAndOptimization_StoreLogoDownscalesWhilePromoBannerPreserved(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.Store{}, &models.Product{}, &models.ProductImage{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	tmpDir := t.TempDir()
	cfg := &config.Config{
		AppEnv:             "local",
		StorageDriver:      "local",
		StorageLocalRoot:   filepath.Join(tmpDir, "public"),
		StoragePrivateRoot: filepath.Join(tmpDir, "private"),
		StoragePublicURL:   "https://catavor.com/storage",
	}
	config.AppConfig = cfg
	t.Cleanup(func() { config.AppConfig = nil })

	localStrg := storage.NewLocalStorageService(cfg)
	ctx := context.Background()

	// 1. Oversized 1024x1024 WebP store logo -> must downscale to <= 224x224 and rotate key
	var bigLogoBuf bytes.Buffer
	if err := webp.Encode(&bigLogoBuf, makePatternImage(1024, 1024, false), webp.Options{Quality: 82, Method: 4}); err != nil {
		t.Fatalf("encode 1024 logo webp: %v", err)
	}
	oldLogoKey := "stores/1/branding/2026/12/avatar-big.webp"
	if _, err := localStrg.Upload(ctx, oldLogoKey, bytes.NewReader(bigLogoBuf.Bytes()), int64(bigLogoBuf.Len()), "image/webp"); err != nil {
		t.Fatalf("upload big logo: %v", err)
	}

	// 2. Optimal 1024x512 WebP promo banner -> must NOT be shrunk to 224x224
	promoBytes, _, _, err := EncodeOptimizedPrimaryWebP(makePatternImage(1024, 512, false), 1024, 1024)
	if err != nil {
		t.Fatalf("encode promo banner: %v", err)
	}
	promoKey := "stores/1/branding/2026/12/promo-banner.webp"
	if _, err := localStrg.Upload(ctx, promoKey, bytes.NewReader(promoBytes), int64(len(promoBytes)), "image/webp"); err != nil {
		t.Fatalf("upload promo banner: %v", err)
	}

	st := models.Store{
		ID:            1,
		Slug:          "avatar-store",
		StoreTitle:    "Avatar Store",
		StoreLogoURL:  "https://catavor.com/storage/" + oldLogoKey,
		PromoBanner:   "https://catavor.com/storage/" + promoKey,
		DormancyStatus: "active",
	}
	if err := db.Create(&st).Error; err != nil {
		t.Fatalf("create store: %v", err)
	}

	rep, err := RunMediaBackfillAndOptimization(ctx, db, localStrg, nil, MediaBackfillOptions{
		Apply:        true,
		BrandingOnly: true,
	})
	if err != nil {
		t.Fatalf("apply branding-only failed: %v", err)
	}
	if rep.ErrorsCount != 0 || rep.WebPRecompressed != 1 || rep.WebPAlreadyOptimalSkipped != 1 {
		t.Fatalf("expected 1 logo downscaled and 1 promo banner skipped, got: %+v", rep)
	}

	var updated models.Store
	if err := db.First(&updated, 1).Error; err != nil {
		t.Fatalf("reload store: %v", err)
	}
	if !strings.Contains(updated.StoreLogoURL, "-opt") || updated.StoreLogoURL == st.StoreLogoURL {
		t.Fatalf("expected rotated store_logo_url, got %q", updated.StoreLogoURL)
	}
	if updated.PromoBanner != st.PromoBanner {
		t.Fatalf("expected promo_banner untouched, got %q", updated.PromoBanner)
	}
	newLogoKey := sanitizeRelativeStorageKey(ExtractStorageKey(updated.StoreLogoURL))
	newLogoBytes, err := os.ReadFile(filepath.Join(cfg.StorageLocalRoot, filepath.FromSlash(newLogoKey)))
	if err != nil {
		t.Fatalf("read resized logo: %v", err)
	}
	logoCfg, logoFmt, err := image.DecodeConfig(bytes.NewReader(newLogoBytes))
	if err != nil || logoFmt != "webp" || logoCfg.Width > 224 || logoCfg.Height > 224 {
		t.Fatalf("expected <=224x224 webp logo, got fmt=%s %dx%d err=%v", logoFmt, logoCfg.Width, logoCfg.Height, err)
	}
	if len(newLogoBytes) >= bigLogoBuf.Len() {
		t.Fatalf("expected resized logo smaller than original: before=%d after=%d", bigLogoBuf.Len(), len(newLogoBytes))
	}
}
