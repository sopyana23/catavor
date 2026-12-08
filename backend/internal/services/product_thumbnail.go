package services

import (
	"bytes"
	"context"
	"errors"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"catavor-backend/internal/storage"

	"github.com/gen2brain/webp"
	"github.com/rs/zerolog/log"
	"golang.org/x/image/draw"
	_ "golang.org/x/image/webp"
)

const (
	ProductThumbnailSuffix       = "_thumb.webp"
	ProductThumbnailMaxDimension = 480
	ProductThumbnailWebPQuality  = 78
)

var thumbGenLocks sync.Map // map[string]*sync.Mutex

func lockThumbKey(key string) func() {
	actual, _ := thumbGenLocks.LoadOrStore(key, &sync.Mutex{})
	mu := actual.(*sync.Mutex)
	mu.Lock()
	return mu.Unlock
}

func sanitizeRelativeStorageKey(raw string) string {
	clean := strings.TrimLeft(strings.ReplaceAll(filepath.ToSlash(strings.TrimSpace(raw)), "\\", "/"), "/")
	if clean == "" || strings.Contains(clean, "..") || strings.Contains(clean, ":") || filepath.IsAbs(clean) {
		return ""
	}
	return clean
}

func isValidStoreProductsPath(cleanKey string) bool {
	parts := strings.Split(cleanKey, "/")
	if len(parts) < 4 {
		return false
	}
	if !strings.EqualFold(parts[0], "stores") || !strings.EqualFold(parts[2], "products") {
		return false
	}
	if _, err := strconv.ParseUint(parts[1], 10, 64); err != nil || parts[1] == "0" {
		return false
	}
	for _, seg := range parts {
		switch strings.ToLower(seg) {
		case "", ".", "..", "private", "support", "billing", "ad_proofs":
			return false
		}
	}
	return true
}

// IsProductMediaWebPKey returns true for canonical primary catalog product WebP keys:
// stores/<store_id>/products/<...>/<name>.webp (excluding *_thumb.webp).
func IsProductMediaWebPKey(key string) bool {
	clean := sanitizeRelativeStorageKey(key)
	if clean == "" || !isValidStoreProductsPath(clean) {
		return false
	}
	lower := strings.ToLower(clean)
	return strings.HasSuffix(lower, ".webp") && !strings.HasSuffix(lower, ProductThumbnailSuffix)
}

// IsProductThumbnailKey returns true for deterministic 480px catalog card thumbnail keys:
// stores/<store_id>/products/<...>/<name>_thumb.webp.
func IsProductThumbnailKey(key string) bool {
	clean := sanitizeRelativeStorageKey(key)
	if clean == "" || !isValidStoreProductsPath(clean) {
		return false
	}
	lower := strings.ToLower(clean)
	if !strings.HasSuffix(lower, ProductThumbnailSuffix) {
		return false
	}
	base := filepath.Base(lower)
	return len(base) > len(ProductThumbnailSuffix)
}

// ProductThumbnailKeyFor derives the companion 480px thumbnail key for a primary product WebP key.
// Returns "" for non-product, non-WebP, private, or already-thumbnail keys.
func ProductThumbnailKeyFor(primaryKey string) string {
	clean := sanitizeRelativeStorageKey(primaryKey)
	if !IsProductMediaWebPKey(clean) {
		return ""
	}
	return clean[:len(clean)-len(".webp")] + ProductThumbnailSuffix
}

// PrimaryKeyFromThumbnailKey derives the original 1600px product WebP key from a *_thumb.webp key.
func PrimaryKeyFromThumbnailKey(thumbKey string) string {
	clean := sanitizeRelativeStorageKey(thumbKey)
	if !IsProductThumbnailKey(clean) {
		return ""
	}
	return clean[:len(clean)-len(ProductThumbnailSuffix)] + ".webp"
}

func scaleImageWithinBounds(src image.Image, maxW, maxH int) image.Image {
	if src == nil || maxW <= 0 || maxH <= 0 {
		return src
	}
	b := src.Bounds()
	w, h := b.Dx(), b.Dy()
	if w <= 0 || h <= 0 || (w <= maxW && h <= maxH) {
		return src
	}
	scale := math.Min(float64(maxW)/float64(w), float64(maxH)/float64(h))
	dstW := int(math.Round(float64(w) * scale))
	dstH := int(math.Round(float64(h) * scale))
	if dstW < 1 {
		dstW = 1
	}
	if dstH < 1 {
		dstH = 1
	}
	dst := image.NewNRGBA(image.Rect(0, 0, dstW, dstH))
	draw.CatmullRom.Scale(dst, dst.Bounds(), src, b, draw.Over, nil)
	return dst
}

// EncodeProductThumbnailWebP resizes an image to fit within 480x480 and encodes a compact
// lossy WebP (quality 78, alpha preserved) tailored for storefront catalog cards (~12-28 KB).
func EncodeProductThumbnailWebP(src image.Image) (*bytes.Buffer, error) {
	if src == nil {
		return nil, errors.New("nil source image")
	}
	resized := scaleImageWithinBounds(src, ProductThumbnailMaxDimension, ProductThumbnailMaxDimension)
	buf := new(bytes.Buffer)
	opts := webp.Options{
		Quality:  ProductThumbnailWebPQuality,
		Lossless: false,
		Method:   4,
	}
	if err := webp.Encode(buf, resized, opts); err != nil {
		return nil, err
	}
	if buf.Len() == 0 {
		return nil, errors.New("encoded webp thumbnail is empty")
	}
	return buf, nil
}

// GenerateProductThumbnailWebPFromBytes decodes raw image bytes with anti-decompression-bomb
// guards and encodes a 480px WebP thumbnail.
func GenerateProductThumbnailWebPFromBytes(raw []byte) ([]byte, error) {
	if len(raw) == 0 {
		return nil, errors.New("empty image payload")
	}
	cfgImg, _, err := image.DecodeConfig(bytes.NewReader(raw))
	if err != nil {
		return nil, err
	}
	if cfgImg.Width <= 0 || cfgImg.Height <= 0 || cfgImg.Width > 8192 || cfgImg.Height > 8192 || int64(cfgImg.Width)*int64(cfgImg.Height) > 36_000_000 {
		return nil, errors.New("image dimensions exceed safe thumbnail limits")
	}
	img, _, err := image.Decode(bytes.NewReader(raw))
	if err != nil {
		return nil, err
	}
	buf, err := EncodeProductThumbnailWebP(img)
	if err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

func readStorageBytes(ctx context.Context, strg storage.StorageService, localRootAbs string, key string) ([]byte, string, bool) {
	if strg != nil {
		if rc, ct, _, err := strg.Get(ctx, key); err == nil && rc != nil {
			data, readErr := io.ReadAll(io.LimitReader(rc, 12*1024*1024))
			_ = rc.Close()
			if readErr == nil && len(data) > 0 {
				return data, ct, true
			}
		}
	}
	if localRootAbs != "" {
		if diskPath, safe := ResolveInsideRoot(localRootAbs, key); safe {
			if fi, err := os.Stat(diskPath); err == nil && !fi.IsDir() && fi.Size() > 0 && fi.Size() <= 12*1024*1024 {
				if data, readErr := os.ReadFile(diskPath); readErr == nil && len(data) > 0 {
					ct := "image/webp"
					if !strings.HasSuffix(strings.ToLower(key), ".webp") {
						ct = http.DetectContentType(data)
					}
					return data, ct, true
				}
			}
		}
	}
	return nil, "", false
}

// ResolveOrGenerateProductThumbnail resolves a *_thumb.webp product thumbnail for both newly
// uploaded and legacy pre-existing products without ever returning a spurious 404 when the
// primary product photo exists. Newly generated legacy thumbnails are cached back to storage
// so subsequent requests hit static storage directly.
func ResolveOrGenerateProductThumbnail(
	ctx context.Context,
	strg storage.StorageService,
	localRootAbs string,
	thumbKey string,
) ([]byte, string, error) {
	cleanThumb := sanitizeRelativeStorageKey(thumbKey)
	if !IsProductThumbnailKey(cleanThumb) {
		return nil, "", os.ErrNotExist
	}

	// Fast path: thumbnail already exists
	if data, ct, ok := readStorageBytes(ctx, strg, localRootAbs, cleanThumb); ok {
		if ct == "" {
			ct = "image/webp"
		}
		return data, ct, nil
	}

	// Serialize on-demand generation per key to prevent duplicate CPU work under burst traffic
	unlock := lockThumbKey(strings.ToLower(cleanThumb))
	defer unlock()

	// Double-check after acquiring lock
	if data, ct, ok := readStorageBytes(ctx, strg, localRootAbs, cleanThumb); ok {
		if ct == "" {
			ct = "image/webp"
		}
		return data, ct, nil
	}

	primaryKey := PrimaryKeyFromThumbnailKey(cleanThumb)
	if primaryKey == "" {
		return nil, "", os.ErrNotExist
	}

	primaryBytes, primaryCT, ok := readStorageBytes(ctx, strg, localRootAbs, primaryKey)
	if !ok {
		return nil, "", os.ErrNotExist
	}

	thumbBytes, genErr := GenerateProductThumbnailWebPFromBytes(primaryBytes)
	if genErr != nil {
		// Graceful fallback: serve primary image with 200 rather than failing the card
		log.Warn().Err(genErr).Str("key", primaryKey).Msg("thumbnail: fallback serving primary image")
		if primaryCT == "" {
			primaryCT = "image/webp"
		}
		return primaryBytes, primaryCT, nil
	}

	// Persist generated thumbnail back to active storage so future visitors get an O(1) hit
	persisted := false
	if strg != nil {
		upCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		if _, upErr := strg.Upload(upCtx, cleanThumb, bytes.NewReader(thumbBytes), int64(len(thumbBytes)), "image/webp"); upErr == nil {
			persisted = true
		} else {
			log.Warn().Err(upErr).Str("key", cleanThumb).Msg("thumbnail: lazy persist to storage driver failed (non-fatal)")
		}
		cancel()
	}
	if !persisted && localRootAbs != "" {
		if diskPath, safe := ResolveInsideRoot(localRootAbs, cleanThumb); safe {
			if mkErr := os.MkdirAll(filepath.Dir(diskPath), 0755); mkErr == nil {
				tmpPath := diskPath + ".tmp"
				if writeErr := os.WriteFile(tmpPath, thumbBytes, 0644); writeErr == nil {
					_ = os.Rename(tmpPath, diskPath)
				} else {
					_ = os.Remove(tmpPath)
				}
			}
		}
	}

	return thumbBytes, "image/webp", nil
}
