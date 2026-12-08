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

	// Verify bloated cover shrank significantly and preserved alpha
	coverDiskPath := filepath.Join(cfg.StorageLocalRoot, filepath.FromSlash(brandKey))
	afterCoverBytes, err := os.ReadFile(coverDiskPath)
	if err != nil {
		t.Fatalf("read optimized cover: %v", err)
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
	if secondReport.NonWebPConverted != 0 || secondReport.WebPRecompressed != 0 || secondReport.ThumbsBackfilled != 0 || secondReport.ThumbsAlreadyPresent != 2 {
		t.Fatalf("expected idempotent 2nd run, got: %+v", secondReport)
	}
}
