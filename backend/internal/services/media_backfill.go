package services

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	"image/png"
	"io"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"catavor-backend/internal/models"
	"catavor-backend/internal/storage"

	"github.com/gen2brain/webp"
	_ "golang.org/x/image/webp"
	"gorm.io/gorm"
)

const (
	maxBackfillImageBytes      = 25 * 1024 * 1024
	maxBackfillImageDimension  = 8192
	maxBackfillImagePixels     = 36_000_000
	primaryProductMaxDimension = 1600
	storeCoverMaxWidth         = 1600
	storeCoverMaxHeight        = 640
	storeLogoMaxDimension      = 224
	storeBrandingMaxDimension  = 1024
	primaryWebPQuality         = 82
	defaultMinSavingsBytes     = 8192
	defaultMinSavingsPercent   = 10.0
)

// MediaBackfillOptions configures batch optimization of store media and 480px thumbnail backfill.
type MediaBackfillOptions struct {
	Apply           bool
	StoreID         uint
	IncludeBranding bool
	BrandingOnly    bool
	IncludePlatform bool
	PlatformOnly    bool
	RotateKeys      bool
	RebuildThumbs   bool
	SyncQuota       bool
	MinSavingsPct   float64
	MinSavingsBytes int64
}

// MediaBackfillAction records a single planned or executed optimization action.
type MediaBackfillAction struct {
	StoreID      uint   `json:"store_id"`
	Kind         string `json:"kind"` // convert_webp | recompress_webp | rotate_key | create_thumb | skip_optimal | error
	Key          string `json:"key"`
	NewKey       string `json:"new_key,omitempty"`
	BeforeBytes  int64  `json:"before_bytes"`
	AfterBytes   int64  `json:"after_bytes"`
	DeltaBytes   int64  `json:"delta_bytes"`
	WidthBefore  int    `json:"width_before,omitempty"`
	HeightBefore int    `json:"height_before,omitempty"`
	WidthAfter   int    `json:"width_after,omitempty"`
	HeightAfter  int    `json:"height_after,omitempty"`
	Reason       string `json:"reason,omitempty"`
	Error        string `json:"error,omitempty"`
}

// StoreQuotaDelta summarizes reconciled storage_used_bytes before and after apply.
type StoreQuotaDelta struct {
	StoreID     uint   `json:"store_id"`
	Slug        string `json:"slug"`
	BeforeBytes int64  `json:"before_bytes"`
	AfterBytes  int64  `json:"after_bytes"`
	DeltaBytes  int64  `json:"delta_bytes"`
}

// MediaBackfillReport summarizes a dry-run or apply run.
type MediaBackfillReport struct {
	Mode                      string                `json:"mode"`
	StorageDriver             string                `json:"storage_driver"`
	StoresScanned             int                   `json:"stores_scanned"`
	ActiveProductImages       int                   `json:"active_product_images"`
	ActiveBrandingImages      int                   `json:"active_branding_images"`
	PlatformBrandingImages    int                   `json:"platform_branding_images"`
	PlatformBrandingOptimized int                   `json:"platform_branding_optimized"`
	PlatformBytesBefore       int64                 `json:"platform_bytes_before"`
	PlatformBytesAfter        int64                 `json:"platform_bytes_after"`
	NonWebPConverted          int                   `json:"non_webp_converted"`
	NonWebPBeforeBytes        int64                 `json:"non_webp_before_bytes"`
	NonWebPAfterBytes         int64                 `json:"non_webp_after_bytes"`
	WebPRecompressed          int                   `json:"webp_recompressed"`
	WebPRecompressedBefore    int64                 `json:"webp_recompressed_before_bytes"`
	WebPRecompressedAfter     int64                 `json:"webp_recompressed_after_bytes"`
	KeysRotated               int                   `json:"keys_rotated"`
	WebPAlreadyOptimalSkipped int                   `json:"webp_already_optimal_skipped"`
	ThumbsAlreadyPresent      int                   `json:"thumbs_already_present"`
	ThumbsBackfilled          int                   `json:"thumbs_backfilled"`
	ThumbsAddedBytes          int64                 `json:"thumbs_added_bytes"`
	PrimaryBytesBefore        int64                 `json:"primary_bytes_before"`
	PrimaryBytesAfter         int64                 `json:"primary_bytes_after"`
	NetBytesBefore            int64                 `json:"net_bytes_before"`
	NetBytesAfter             int64                 `json:"net_bytes_after"`
	NetDeltaBytes             int64                 `json:"net_delta_bytes"`
	MissingObjectsSkipped     int                   `json:"missing_objects_skipped"`
	ErrorsCount               int                   `json:"errors_count"`
	Actions                   []MediaBackfillAction `json:"actions"`
	QuotaDeltas               []StoreQuotaDelta     `json:"quota_deltas,omitempty"`
}

type mediaTargetRole string

const (
	mediaRoleProduct       mediaTargetRole = "product"
	mediaRoleStoreCover    mediaTargetRole = "store_cover"
	mediaRoleStoreLogo     mediaTargetRole = "store_logo"
	mediaRoleStoreBranding mediaTargetRole = "store_branding"
)

type mediaCandidate struct {
	StoreID uint
	Key     string
	Role    mediaTargetRole
}

func isBackfillSupportedImageExt(ext string) bool {
	switch strings.ToLower(strings.TrimSpace(ext)) {
	case ".webp", ".jpg", ".jpeg", ".png", ".gif":
		return true
	default:
		return false
	}
}

func hasAlphaTransparency(img image.Image) bool {
	if img == nil {
		return false
	}
	if op, ok := img.(interface{ Opaque() bool }); ok {
		return !op.Opaque()
	}
	return false
}

func isBloatedLosslessWebP(raw []byte, w, h int) bool {
	if len(raw) < 16 || (w <= 512 && h <= 512) {
		return false
	}
	head := raw
	if len(head) > 64 {
		head = head[:64]
	}
	return bytes.Contains(head, []byte("VP8L"))
}

// EncodeOptimizedPrimaryWebP scales an image to fit within maxW x maxH and encodes
// it using Catavor's standard WebP profile (lossy q82 with alpha preservation, comparing
// lossless VP8L for <= 512px alpha graphics and picking whichever produces the smaller payload).
func EncodeOptimizedPrimaryWebP(img image.Image, maxW, maxH int) ([]byte, int, int, error) {
	if img == nil {
		return nil, 0, 0, errors.New("nil image")
	}
	scaled := scaleImageWithinBounds(img, maxW, maxH)
	b := scaled.Bounds()
	w, h := b.Dx(), b.Dy()

	var lossyBuf bytes.Buffer
	lossyErr := webp.Encode(&lossyBuf, scaled, webp.Options{
		Quality:  primaryWebPQuality,
		Lossless: false,
		Method:   4,
	})
	var best []byte
	if lossyErr == nil && lossyBuf.Len() > 0 {
		best = lossyBuf.Bytes()
	}
	if hasAlphaTransparency(scaled) && w <= 512 && h <= 512 {
		var losslessBuf bytes.Buffer
		if err := webp.Encode(&losslessBuf, scaled, webp.Options{
			Lossless: true,
			Method:   4,
		}); err == nil && losslessBuf.Len() > 0 {
			if len(best) == 0 || losslessBuf.Len() < len(best) {
				best = losslessBuf.Bytes()
			}
		}
	}
	if len(best) == 0 {
		if lossyErr != nil {
			return nil, 0, 0, lossyErr
		}
		return nil, 0, 0, errors.New("empty webp output")
	}
	return best, w, h, nil
}

func isLowerHexString(s string) bool {
	if len(s) == 0 {
		return false
	}
	for i := 0; i < len(s); i++ {
		c := s[i]
		if !((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f')) {
			return false
		}
	}
	return true
}

// stripOptHashSuffix removes a trailing "-opt<8-or-12-hex>" content-hash suffix from a key stem
// so repeated key rotations never chain suffixes onto filenames.
func stripOptHashSuffix(stem string) string {
	for _, hexLen := range []int{8, 12} {
		marker := "-opt"
		suffixLen := len(marker) + hexLen
		if len(stem) > suffixLen {
			tail := stem[len(stem)-suffixLen:]
			if strings.HasPrefix(strings.ToLower(tail), marker) && isLowerHexString(strings.ToLower(tail[len(marker):])) {
				return stem[:len(stem)-suffixLen]
			}
		}
	}
	return stem
}

// buildRotatedWebPKey derives a deterministic content-addressed WebP storage key
// ("<stem>-opt<hash8>.webp") so recompressed or rotated immutable-cached assets receive
// a fresh CDN URL without chaining suffixes on repeat runs.
func buildRotatedWebPKey(oldKey string, payload []byte) string {
	clean := sanitizeRelativeStorageKey(oldKey)
	if clean == "" {
		return ""
	}
	ext := filepath.Ext(clean)
	stem := clean
	if strings.EqualFold(ext, ".webp") {
		stem = clean[:len(clean)-len(ext)]
	}
	baseStem := stripOptHashSuffix(stem)
	sum := sha256.Sum256(payload)
	hash8 := hex.EncodeToString(sum[:4])
	candidate := baseStem + "-opt" + hash8 + ".webp"
	return candidate
}

// buildDistinctRotatedWebPKey guarantees the rotated key differs from oldKey even in the
// astronomical event of an 8-hex-char SHA-256 prefix collision after recompression.
func buildDistinctRotatedWebPKey(oldKey string, payload []byte) string {
	candidate := buildRotatedWebPKey(oldKey, payload)
	if candidate == "" || !strings.EqualFold(candidate, sanitizeRelativeStorageKey(oldKey)) {
		return candidate
	}
	clean := sanitizeRelativeStorageKey(oldKey)
	ext := filepath.Ext(clean)
	stem := clean
	if strings.EqualFold(ext, ".webp") {
		stem = clean[:len(clean)-len(ext)]
	}
	baseStem := stripOptHashSuffix(stem)
	sum := sha256.Sum256(payload)
	return baseStem + "-opt" + hex.EncodeToString(sum[:6]) + ".webp"
}

// swapStoreWebPObject uploads payload to newKey, rewrites all store DB references atomically
// (rolling back newKey if DB rewrite fails), and then removes oldKey (plus old companion thumbnail
// for product images) from primary and local fallback storage.
func swapStoreWebPObject(
	ctx context.Context,
	db *gorm.DB,
	primary storage.StorageService,
	localFallback storage.StorageService,
	storeID uint,
	role mediaTargetRole,
	oldKey string,
	newKey string,
	payload []byte,
	inPrimary bool,
	inLocal bool,
) error {
	newSize := int64(len(payload))
	upCtx, cancelUp := context.WithTimeout(ctx, 20*time.Second)
	_, upErr := primary.Upload(upCtx, newKey, bytes.NewReader(payload), newSize, "image/webp")
	cancelUp()
	if upErr != nil {
		return fmt.Errorf("upload rotated webp failed: %w", upErr)
	}

	uploadedLocal := false
	if inLocal && localFallback != nil {
		locCtx, cancelLoc := context.WithTimeout(ctx, 10*time.Second)
		if _, locErr := localFallback.Upload(locCtx, newKey, bytes.NewReader(payload), newSize, "image/webp"); locErr == nil {
			uploadedLocal = true
		}
		cancelLoc()
	}

	if dbErr := rewriteStoreMediaReferencesInDB(db, storeID, oldKey, newKey); dbErr != nil {
		// Rollback newly uploaded objects so we never leave orphaned files on DB error
		delCtx, cancelDel := context.WithTimeout(ctx, 10*time.Second)
		_ = primary.Delete(delCtx, newKey)
		if uploadedLocal && localFallback != nil {
			_ = localFallback.Delete(delCtx, newKey)
		}
		cancelDel()
		return fmt.Errorf("db reference rewrite failed (rolled back): %w", dbErr)
	}

	if !strings.EqualFold(oldKey, newKey) {
		if inPrimary {
			delCtx, cancelDel := context.WithTimeout(ctx, 10*time.Second)
			_ = primary.Delete(delCtx, oldKey)
			cancelDel()
		}
		if inLocal && localFallback != nil {
			delCtx, cancelDel := context.WithTimeout(ctx, 10*time.Second)
			_ = localFallback.Delete(delCtx, oldKey)
			cancelDel()
		}
		if role == mediaRoleProduct {
			oldThumb := ProductThumbnailKeyFor(oldKey)
			newThumb := ProductThumbnailKeyFor(newKey)
			if oldThumb != "" && !strings.EqualFold(oldThumb, newThumb) {
				delCtx, cancelDel := context.WithTimeout(ctx, 10*time.Second)
				if inPrimary {
					_ = primary.Delete(delCtx, oldThumb)
				}
				if inLocal && localFallback != nil {
					_ = localFallback.Delete(delCtx, oldThumb)
				}
				cancelDel()
			}
		}
	}
	return nil
}

func replaceStorageKeyInURL(rawURL, oldKey, newKey string) (string, bool) {
	trimmed := strings.TrimSpace(rawURL)
	if trimmed == "" || oldKey == "" || newKey == "" || strings.EqualFold(oldKey, newKey) {
		return rawURL, false
	}
	extracted := normalizeStorageKeyForLookup(ExtractStorageKey(trimmed))
	normOld := normalizeStorageKeyForLookup(oldKey)
	if extracted == "" || extracted != normOld {
		return rawURL, false
	}
	lowerRaw := strings.ToLower(trimmed)
	idx := strings.Index(lowerRaw, normOld)
	if idx < 0 {
		return rawURL, false
	}
	return trimmed[:idx] + newKey + trimmed[idx+len(oldKey):], true
}

func rewriteStoreMediaReferencesInDB(db *gorm.DB, storeID uint, oldKey, newKey string) error {
	if db == nil || storeID == 0 || oldKey == "" || newKey == "" || strings.EqualFold(oldKey, newKey) {
		return nil
	}
	return db.Transaction(func(tx *gorm.DB) error {
		// 1. Store branding fields (store_logo_url, store_cover_url, promo_banner)
		var st models.Store
		if err := tx.Select("id, store_logo_url, store_cover_url, promo_banner").First(&st, storeID).Error; err == nil {
			updates := map[string]interface{}{}
			if updated, ok := replaceStorageKeyInURL(st.StoreLogoURL, oldKey, newKey); ok {
				updates["store_logo_url"] = updated
			}
			if updated, ok := replaceStorageKeyInURL(st.StoreCoverURL, oldKey, newKey); ok {
				updates["store_cover_url"] = updated
			}
			if updated, ok := replaceStorageKeyInURL(st.PromoBanner, oldKey, newKey); ok {
				updates["promo_banner"] = updated
			}
			if len(updates) > 0 {
				if err := tx.Model(&models.Store{}).Where("id = ?", storeID).Updates(updates).Error; err != nil {
					return err
				}
			}
		}

		// 2. Products (including soft-deleted rows so 72h recovery never breaks)
		var products []models.Product
		if err := tx.Unscoped().Select("id, image_url, detailed_info").Where("store_id = ?", storeID).Find(&products).Error; err != nil {
			return err
		}
		prodIDs := make([]uint, 0, len(products))
		for _, p := range products {
			prodIDs = append(prodIDs, p.ID)
			prodUpdates := map[string]interface{}{}
			if updated, ok := replaceStorageKeyInURL(p.ImageURL, oldKey, newKey); ok {
				prodUpdates["image_url"] = updated
			}
			if len(p.DetailedInfo) > 0 {
				var dInfo map[string]interface{}
				if err := json.Unmarshal(p.DetailedInfo, &dInfo); err == nil {
					if rawImgs, ok := dInfo["images"].([]interface{}); ok {
						changed := false
						for i, raw := range rawImgs {
							if s, ok := raw.(string); ok {
								if updated, replaced := replaceStorageKeyInURL(s, oldKey, newKey); replaced {
									rawImgs[i] = updated
									changed = true
								}
							}
						}
						if changed {
							dInfo["images"] = rawImgs
							if encoded, err := json.Marshal(dInfo); err == nil {
								prodUpdates["detailed_info"] = encoded
							}
						}
					}
				}
			}
			if len(prodUpdates) > 0 {
				if err := tx.Unscoped().Model(&models.Product{}).Where("id = ?", p.ID).Updates(prodUpdates).Error; err != nil {
					return err
				}
			}
		}

		// 3. product_images table (if migrated)
		if len(prodIDs) > 0 && tx.Migrator().HasTable(&models.ProductImage{}) {
			var pImgs []models.ProductImage
			if err := tx.Unscoped().Where("product_id IN ?", prodIDs).Find(&pImgs).Error; err == nil {
				for _, pi := range pImgs {
					if updated, ok := replaceStorageKeyInURL(pi.ImageURL, oldKey, newKey); ok {
						if err := tx.Unscoped().Model(&models.ProductImage{}).Where("id = ?", pi.ID).Update("image_url", updated).Error; err != nil {
							return err
						}
					}
				}
			}
		}
		return nil
	})
}

func readMediaObjectHybrid(
	ctx context.Context,
	primary storage.StorageService,
	localFallback storage.StorageService,
	key string,
) ([]byte, bool, bool, error) {
	readFrom := func(s storage.StorageService) ([]byte, error) {
		if s == nil {
			return nil, errors.New("nil storage")
		}
		rc, _, _, err := s.Get(ctx, key)
		if err != nil {
			return nil, err
		}
		defer rc.Close()
		data, err := io.ReadAll(io.LimitReader(rc, maxBackfillImageBytes+1))
		if err != nil {
			return nil, err
		}
		if len(data) > maxBackfillImageBytes {
			return nil, fmt.Errorf("object %q exceeds %d bytes safety cap", key, maxBackfillImageBytes)
		}
		return data, nil
	}

	var primaryData []byte
	var primaryErr error
	if primary != nil {
		primaryData, primaryErr = readFrom(primary)
	}
	localExists := false
	var localData []byte
	if localFallback != nil {
		if b, err := readFrom(localFallback); err == nil && len(b) > 0 {
			localExists = true
			localData = b
		}
	}

	if primaryErr == nil && len(primaryData) > 0 {
		return primaryData, true, localExists, nil
	}
	if localExists {
		return localData, false, true, nil
	}
	if primaryErr != nil {
		return nil, false, false, primaryErr
	}
	return nil, false, false, errors.New("object not found")
}

func objectExistsInStorage(ctx context.Context, s storage.StorageService, key string) bool {
	if s == nil || strings.TrimSpace(key) == "" {
		return false
	}
	rc, _, _, err := s.Get(ctx, key)
	if err != nil {
		return false
	}
	_ = rc.Close()
	return true
}

func collectActiveStoreMediaCandidates(db *gorm.DB, store models.Store, includeBranding bool, brandingOnly bool) ([]mediaCandidate, error) {
	seen := make(map[string]mediaTargetRole)
	expectedProdPrefix := fmt.Sprintf("stores/%d/products/", store.ID)
	expectedBrandPrefix := fmt.Sprintf("stores/%d/branding/", store.ID)

	register := func(rawURL string, role mediaTargetRole) {
		rawKey := sanitizeRelativeStorageKey(ExtractStorageKey(rawURL))
		if rawKey == "" {
			return
		}
		lower := strings.ToLower(rawKey)
		if strings.HasPrefix(lower, "private/") || strings.HasPrefix(lower, "platform/") || strings.HasSuffix(lower, ProductThumbnailSuffix) {
			return
		}
		if !isBackfillSupportedImageExt(filepath.Ext(lower)) {
			return
		}
		if role == mediaRoleProduct && !strings.HasPrefix(lower, expectedProdPrefix) {
			return
		}
		if role != mediaRoleProduct && !strings.HasPrefix(lower, expectedBrandPrefix) {
			return
		}
		if _, exists := seen[rawKey]; !exists {
			seen[rawKey] = role
		}
	}

	if !brandingOnly {
		var products []models.Product
		if err := db.Select("id, image_url, detailed_info").Where("store_id = ? AND deleted_at IS NULL", store.ID).Find(&products).Error; err != nil {
			return nil, err
		}
		prodIDs := make([]uint, 0, len(products))
		for _, p := range products {
			prodIDs = append(prodIDs, p.ID)
			register(p.ImageURL, mediaRoleProduct)
			if len(p.DetailedInfo) > 0 {
				var dInfo map[string]interface{}
				if err := json.Unmarshal(p.DetailedInfo, &dInfo); err == nil {
					if rawImgs, ok := dInfo["images"].([]interface{}); ok {
						for _, itm := range rawImgs {
							if s, ok := itm.(string); ok {
								register(s, mediaRoleProduct)
							}
						}
					}
				}
			}
		}
		if len(prodIDs) > 0 && db.Migrator().HasTable(&models.ProductImage{}) {
			var pImgs []models.ProductImage
			if err := db.Select("image_url").Where("product_id IN ?", prodIDs).Find(&pImgs).Error; err == nil {
				for _, pi := range pImgs {
					register(pi.ImageURL, mediaRoleProduct)
				}
			}
		}
	}

	if includeBranding || brandingOnly {
		register(store.StoreCoverURL, mediaRoleStoreCover)
		register(store.PromoBanner, mediaRoleStoreBranding)
		register(store.StoreLogoURL, mediaRoleStoreLogo)
	}

	out := make([]mediaCandidate, 0, len(seen))
	for k, role := range seen {
		out = append(out, mediaCandidate{
			StoreID: store.ID,
			Key:     k,
			Role:    role,
		})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Key < out[j].Key })
	return out, nil
}

func boundsForMediaRole(role mediaTargetRole) (int, int) {
	switch role {
	case mediaRoleStoreCover:
		return storeCoverMaxWidth, storeCoverMaxHeight
	case mediaRoleStoreLogo:
		return storeLogoMaxDimension, storeLogoMaxDimension
	case mediaRoleStoreBranding:
		return storeBrandingMaxDimension, storeBrandingMaxDimension
	default:
		return primaryProductMaxDimension, primaryProductMaxDimension
	}
}

// RunMediaBackfillAndOptimization scans active store media across primary storage (R2/S3 or Local)
// plus optional local fallback, converts legacy non-WebP images, re-optimizes oversized/bloated WebP
// assets, and generates missing 480px _thumb.webp companions for all active product images.
// By default (opts.Apply == false), it runs as a zero-mutation dry-run and measures exact byte deltas.
func RunMediaBackfillAndOptimization(
	ctx context.Context,
	db *gorm.DB,
	primary storage.StorageService,
	localFallback storage.StorageService,
	opts MediaBackfillOptions,
) (*MediaBackfillReport, error) {
	if db == nil {
		return nil, errors.New("database connection is required")
	}
	if primary == nil {
		return nil, errors.New("primary storage service is required")
	}
	if ctx == nil {
		ctx = context.Background()
	}
	if opts.MinSavingsPct <= 0 {
		opts.MinSavingsPct = defaultMinSavingsPercent
	}
	if opts.MinSavingsBytes <= 0 {
		opts.MinSavingsBytes = defaultMinSavingsBytes
	}

	// Avoid duplicating localFallback if primary is already the same local storage
	if primary.GetDriverName() != "s3" {
		localFallback = nil
	}

	mode := "dry-run"
	if opts.Apply {
		mode = "apply"
	}
	report := &MediaBackfillReport{
		Mode:          mode,
		StorageDriver: primary.GetDriverName(),
		Actions:       make([]MediaBackfillAction, 0),
	}

	var stores []models.Store
	if !opts.PlatformOnly {
		q := db.Select("id, slug, store_logo_url, store_cover_url, promo_banner, storage_used_bytes").Order("id ASC")
		if opts.StoreID > 0 {
			q = q.Where("id = ?", opts.StoreID)
		}
		if err := q.Find(&stores).Error; err != nil {
			return nil, fmt.Errorf("list stores: %w", err)
		}
	}
	report.StoresScanned = len(stores)

	for _, st := range stores {
		candidates, err := collectActiveStoreMediaCandidates(db, st, opts.IncludeBranding, opts.BrandingOnly)
		if err != nil {
			report.ErrorsCount++
			report.Actions = append(report.Actions, MediaBackfillAction{
				StoreID: st.ID,
				Kind:    "error",
				Key:     fmt.Sprintf("stores/%d", st.ID),
				Error:   err.Error(),
			})
			continue
		}

		storeTouched := false
		for _, cand := range candidates {
			if cand.Role == mediaRoleProduct {
				report.ActiveProductImages++
			} else {
				report.ActiveBrandingImages++
			}

			rawBytes, inPrimary, inLocal, readErr := readMediaObjectHybrid(ctx, primary, localFallback, cand.Key)
			if readErr != nil || len(rawBytes) == 0 {
				report.MissingObjectsSkipped++
				report.Actions = append(report.Actions, MediaBackfillAction{
					StoreID: st.ID,
					Kind:    "missing",
					Key:     cand.Key,
					Reason:  "object referenced in DB not found in storage",
				})
				continue
			}

			origSize := int64(len(rawBytes))
			report.PrimaryBytesBefore += origSize
			report.NetBytesBefore += origSize

			cfgImg, _, cfgErr := image.DecodeConfig(bytes.NewReader(rawBytes))
			if cfgErr != nil || cfgImg.Width <= 0 || cfgImg.Height <= 0 ||
				cfgImg.Width > maxBackfillImageDimension || cfgImg.Height > maxBackfillImageDimension ||
				int64(cfgImg.Width)*int64(cfgImg.Height) > maxBackfillImagePixels {
				report.PrimaryBytesAfter += origSize
				report.NetBytesAfter += origSize
				report.ErrorsCount++
				report.Actions = append(report.Actions, MediaBackfillAction{
					StoreID:     st.ID,
					Kind:        "error",
					Key:         cand.Key,
					BeforeBytes: origSize,
					AfterBytes:  origSize,
					Error:       fmt.Sprintf("invalid image header or dimensions: %v", cfgErr),
				})
				continue
			}

			decodedImg, _, decErr := image.Decode(bytes.NewReader(rawBytes))
			if decErr != nil {
				report.PrimaryBytesAfter += origSize
				report.NetBytesAfter += origSize
				report.ErrorsCount++
				report.Actions = append(report.Actions, MediaBackfillAction{
					StoreID:     st.ID,
					Kind:        "error",
					Key:         cand.Key,
					BeforeBytes: origSize,
					AfterBytes:  origSize,
					Error:       fmt.Sprintf("decode image failed: %v", decErr),
				})
				continue
			}

			ext := strings.ToLower(filepath.Ext(cand.Key))
			maxW, maxH := boundsForMediaRole(cand.Role)
			effectiveKey := cand.Key
			effectiveImg := decodedImg
			effectiveSize := origSize

			if ext != ".webp" {
				// Case 1: Legacy non-WebP (.jpg/.jpeg/.png/.gif) -> convert to .webp + update DB refs
				newKey := cand.Key[:len(cand.Key)-len(ext)] + ".webp"
				encodedBytes, newW, newH, encErr := EncodeOptimizedPrimaryWebP(decodedImg, maxW, maxH)
				if encErr != nil {
					report.PrimaryBytesAfter += origSize
					report.NetBytesAfter += origSize
					report.ErrorsCount++
					report.Actions = append(report.Actions, MediaBackfillAction{
						StoreID:     st.ID,
						Kind:        "error",
						Key:         cand.Key,
						BeforeBytes: origSize,
						AfterBytes:  origSize,
						Error:       fmt.Sprintf("encode webp failed: %v", encErr),
					})
					continue
				}

				newSize := int64(len(encodedBytes))
				if opts.Apply {
					upCtx, cancelUp := context.WithTimeout(ctx, 20*time.Second)
					_, upErr := primary.Upload(upCtx, newKey, bytes.NewReader(encodedBytes), newSize, "image/webp")
					cancelUp()
					if upErr != nil {
						report.PrimaryBytesAfter += origSize
						report.NetBytesAfter += origSize
						report.ErrorsCount++
						report.Actions = append(report.Actions, MediaBackfillAction{
							StoreID:     st.ID,
							Kind:        "error",
							Key:         cand.Key,
							BeforeBytes: origSize,
							AfterBytes:  origSize,
							Error:       fmt.Sprintf("upload converted webp failed: %v", upErr),
						})
						continue
					}
					if dbErr := rewriteStoreMediaReferencesInDB(db, st.ID, cand.Key, newKey); dbErr != nil {
						// Rollback newly uploaded object to prevent orphaned duplicate
						delCtx, cancelDel := context.WithTimeout(ctx, 10*time.Second)
						_ = primary.Delete(delCtx, newKey)
						cancelDel()
						report.PrimaryBytesAfter += origSize
						report.NetBytesAfter += origSize
						report.ErrorsCount++
						report.Actions = append(report.Actions, MediaBackfillAction{
							StoreID:     st.ID,
							Kind:        "error",
							Key:         cand.Key,
							BeforeBytes: origSize,
							AfterBytes:  origSize,
							Error:       fmt.Sprintf("db reference rewrite failed (rolled back): %v", dbErr),
						})
						continue
					}
					if inPrimary {
						delCtx, cancelDel := context.WithTimeout(ctx, 10*time.Second)
						_ = primary.Delete(delCtx, cand.Key)
						cancelDel()
					}
					if inLocal && localFallback != nil {
						delCtx, cancelDel := context.WithTimeout(ctx, 10*time.Second)
						_ = localFallback.Delete(delCtx, cand.Key)
						cancelDel()
					}
					storeTouched = true
				}

				report.NonWebPConverted++
				report.NonWebPBeforeBytes += origSize
				report.NonWebPAfterBytes += newSize
				effectiveKey = newKey
				effectiveSize = newSize
				if reDec, _, err := image.Decode(bytes.NewReader(encodedBytes)); err == nil {
					effectiveImg = reDec
				}
				report.Actions = append(report.Actions, MediaBackfillAction{
					StoreID:      st.ID,
					Kind:         "convert_webp",
					Key:          cand.Key,
					NewKey:       newKey,
					BeforeBytes:  origSize,
					AfterBytes:   newSize,
					DeltaBytes:   newSize - origSize,
					WidthBefore:  cfgImg.Width,
					HeightBefore: cfgImg.Height,
					WidthAfter:   newW,
					HeightAfter:  newH,
					Reason:       fmt.Sprintf("converted legacy %s to WebP", ext),
				})
			} else {
				// Case 2: Already WebP — re-encode ONLY if oversized, bloated lossless VP8L, or saves >= threshold
				isOversized := cfgImg.Width > maxW || cfgImg.Height > maxH
				isBloated := isBloatedLosslessWebP(rawBytes, cfgImg.Width, cfgImg.Height)
				encodedBytes, newW, newH, encErr := EncodeOptimizedPrimaryWebP(decodedImg, maxW, maxH)
				shouldReplace := false
				reason := ""
				if encErr == nil && len(encodedBytes) > 0 {
					newSize := int64(len(encodedBytes))
					savedBytes := origSize - newSize
					savedPct := (float64(savedBytes) / float64(origSize)) * 100.0
					if isOversized && newSize < origSize {
						shouldReplace = true
						reason = fmt.Sprintf("resized %dx%d -> %dx%d", cfgImg.Width, cfgImg.Height, newW, newH)
					} else if isBloated && newSize < origSize {
						shouldReplace = true
						reason = fmt.Sprintf("converted bloated VP8L lossless (%dx%d) to lossy WebP with alpha", cfgImg.Width, cfgImg.Height)
					} else if savedBytes >= opts.MinSavingsBytes && savedPct >= opts.MinSavingsPct {
						shouldReplace = true
						reason = fmt.Sprintf("recompressed WebP (-%.1f%%)", savedPct)
					}
				}

				if shouldReplace {
					newSize := int64(len(encodedBytes))
					newKey := buildDistinctRotatedWebPKey(cand.Key, encodedBytes)
					if opts.Apply {
						if swapErr := swapStoreWebPObject(
							ctx, db, primary, localFallback, st.ID, cand.Role,
							cand.Key, newKey, encodedBytes, inPrimary, inLocal,
						); swapErr != nil {
							report.PrimaryBytesAfter += origSize
							report.NetBytesAfter += origSize
							report.ErrorsCount++
							report.Actions = append(report.Actions, MediaBackfillAction{
								StoreID:     st.ID,
								Kind:        "error",
								Key:         cand.Key,
								NewKey:      newKey,
								BeforeBytes: origSize,
								AfterBytes:  origSize,
								Error:       swapErr.Error(),
							})
							continue
						}
						storeTouched = true
					}
					report.WebPRecompressed++
					report.WebPRecompressedBefore += origSize
					report.WebPRecompressedAfter += newSize
					effectiveKey = newKey
					effectiveSize = newSize
					if reDec, _, err := image.Decode(bytes.NewReader(encodedBytes)); err == nil {
						effectiveImg = reDec
					}
					report.Actions = append(report.Actions, MediaBackfillAction{
						StoreID:      st.ID,
						Kind:         "recompress_webp",
						Key:          cand.Key,
						NewKey:       newKey,
						BeforeBytes:  origSize,
						AfterBytes:   newSize,
						DeltaBytes:   newSize - origSize,
						WidthBefore:  cfgImg.Width,
						HeightBefore: cfgImg.Height,
						WidthAfter:   newW,
						HeightAfter:  newH,
						Reason:       reason,
					})
				} else if opts.RotateKeys {
					// Zero-loss CDN cache-bust rotation for already-optimal WebP files whose
					// key does not yet match their content-hashed "-opt<hash8>.webp" form.
					rotatedKey := buildRotatedWebPKey(cand.Key, rawBytes)
					if rotatedKey != "" && !strings.EqualFold(rotatedKey, cand.Key) {
						if opts.Apply {
							if swapErr := swapStoreWebPObject(
								ctx, db, primary, localFallback, st.ID, cand.Role,
								cand.Key, rotatedKey, rawBytes, inPrimary, inLocal,
							); swapErr != nil {
								report.PrimaryBytesAfter += origSize
								report.NetBytesAfter += origSize
								report.ErrorsCount++
								report.Actions = append(report.Actions, MediaBackfillAction{
									StoreID:     st.ID,
									Kind:        "error",
									Key:         cand.Key,
									NewKey:      rotatedKey,
									BeforeBytes: origSize,
									AfterBytes:  origSize,
									Error:       swapErr.Error(),
								})
								continue
							}
							storeTouched = true
						}
						report.KeysRotated++
						effectiveKey = rotatedKey
						report.Actions = append(report.Actions, MediaBackfillAction{
							StoreID:      st.ID,
							Kind:         "rotate_key",
							Key:          cand.Key,
							NewKey:       rotatedKey,
							BeforeBytes:  origSize,
							AfterBytes:   origSize,
							DeltaBytes:   0,
							WidthBefore:  cfgImg.Width,
							HeightBefore: cfgImg.Height,
							WidthAfter:   cfgImg.Width,
							HeightAfter:  cfgImg.Height,
							Reason:       "rotated immutable CDN key to content hash (zero re-encode)",
						})
					} else {
						report.WebPAlreadyOptimalSkipped++
					}
				} else {
					report.WebPAlreadyOptimalSkipped++
				}
			}

			report.PrimaryBytesAfter += effectiveSize
			report.NetBytesAfter += effectiveSize

			// Pass 2: Backfill 480px _thumb.webp for every active product WebP
			if cand.Role == mediaRoleProduct {
				thumbKey := ProductThumbnailKeyFor(effectiveKey)
				if thumbKey == "" {
					continue
				}
				thumbExists := objectExistsInStorage(ctx, primary, thumbKey)
				if thumbExists && !opts.RebuildThumbs {
					report.ThumbsAlreadyPresent++
					continue
				}

				thumbBuf, thumbErr := EncodeProductThumbnailWebP(effectiveImg)
				if thumbErr != nil || thumbBuf == nil || thumbBuf.Len() == 0 {
					report.ErrorsCount++
					report.Actions = append(report.Actions, MediaBackfillAction{
						StoreID: st.ID,
						Kind:    "error",
						Key:     thumbKey,
						Error:   fmt.Sprintf("encode 480px thumbnail failed: %v", thumbErr),
					})
					continue
				}

				thumbBytes := thumbBuf.Bytes()
				thumbSize := int64(len(thumbBytes))
				if opts.Apply {
					upCtx, cancelUp := context.WithTimeout(ctx, 20*time.Second)
					_, upErr := primary.Upload(upCtx, thumbKey, bytes.NewReader(thumbBytes), thumbSize, "image/webp")
					cancelUp()
					if upErr != nil {
						report.ErrorsCount++
						report.Actions = append(report.Actions, MediaBackfillAction{
							StoreID: st.ID,
							Kind:    "error",
							Key:     thumbKey,
							Error:   fmt.Sprintf("upload 480px thumbnail failed: %v", upErr),
						})
						continue
					}
					storeTouched = true
				}

				report.ThumbsBackfilled++
				report.ThumbsAddedBytes += thumbSize
				report.NetBytesAfter += thumbSize
				tb := scaleImageWithinBounds(effectiveImg, ProductThumbnailMaxDimension, ProductThumbnailMaxDimension).Bounds()
				report.Actions = append(report.Actions, MediaBackfillAction{
					StoreID:     st.ID,
					Kind:        "create_thumb",
					Key:         thumbKey,
					BeforeBytes: 0,
					AfterBytes:  thumbSize,
					DeltaBytes:  thumbSize,
					WidthAfter:  tb.Dx(),
					HeightAfter: tb.Dy(),
					Reason:      "backfill 480px card thumbnail",
				})
			}
		}

		// Pass 3: Reconcile stores.storage_used_bytes when apply mutated anything
		if opts.Apply && opts.SyncQuota && storeTouched {
			afterQuota := SyncStoreStorageUsed(db, st.ID, primary)
			report.QuotaDeltas = append(report.QuotaDeltas, StoreQuotaDelta{
				StoreID:     st.ID,
				Slug:        st.Slug,
				BeforeBytes: st.StorageUsedBytes,
				AfterBytes:  afterQuota,
				DeltaBytes:  afterQuota - st.StorageUsedBytes,
			})
		}
	}

	if opts.IncludePlatform || opts.PlatformOnly {
		runPlatformBrandingOptimization(ctx, db, primary, localFallback, opts, report)
	}

	report.NetDeltaBytes = report.NetBytesAfter - report.NetBytesBefore
	return report, nil
}

type platformBrandingSpec struct {
	settingKey string
	maxW       int
	maxH       int
	forcePNG   bool
}

var platformBrandingSpecs = []platformBrandingSpec{
	{settingKey: "platform_favicon_url", maxW: 192, maxH: 192, forcePNG: true},
	{settingKey: "platform_logo_email_url", maxW: 600, maxH: 240, forcePNG: true},
	{settingKey: "platform_logo_primary_url", maxW: 1024, maxH: 512, forcePNG: false},
	{settingKey: "platform_logo_dark_url", maxW: 1024, maxH: 512, forcePNG: false},
	{settingKey: "platform_logo_landing_desktop_url", maxW: 360, maxH: 144, forcePNG: false},
	{settingKey: "platform_logo_landing_tablet_url", maxW: 480, maxH: 192, forcePNG: false},
	{settingKey: "platform_logo_landing_mobile_url", maxW: 512, maxH: 256, forcePNG: false},
}

func buildRotatedPlatformAssetKey(oldKey string, newExt string, payload []byte) string {
	clean := sanitizeRelativeStorageKey(oldKey)
	if clean == "" {
		return ""
	}
	ext := filepath.Ext(clean)
	stem := clean
	if ext != "" {
		stem = clean[:len(clean)-len(ext)]
	}
	baseStem := stripOptHashSuffix(stem)
	sum := sha256.Sum256(payload)
	hash8 := hex.EncodeToString(sum[:4])
	candidate := baseStem + "-opt" + hash8 + newExt
	if strings.EqualFold(candidate, clean) {
		return baseStem + "-opt" + hex.EncodeToString(sum[:6]) + newExt
	}
	return candidate
}

func encodePlatformAsset(img image.Image, spec platformBrandingSpec) ([]byte, string, string, int, int, error) {
	scaled := scaleImageWithinBounds(img, spec.maxW, spec.maxH)
	b := scaled.Bounds()
	w, h := b.Dx(), b.Dy()
	if spec.forcePNG {
		var out bytes.Buffer
		enc := png.Encoder{CompressionLevel: png.BestCompression}
		if err := enc.Encode(&out, scaled); err != nil {
			return nil, "", "", 0, 0, err
		}
		if out.Len() == 0 {
			return nil, "", "", 0, 0, errors.New("empty png output")
		}
		return out.Bytes(), "image/png", ".png", w, h, nil
	}

	var lossyBuf bytes.Buffer
	lossyErr := webp.Encode(&lossyBuf, scaled, webp.Options{
		Quality:  86,
		Lossless: false,
		Method:   4,
	})
	var best []byte
	if lossyErr == nil && lossyBuf.Len() > 0 {
		best = lossyBuf.Bytes()
	}
	if w <= 512 && h <= 512 && hasAlphaTransparency(scaled) {
		var losslessBuf bytes.Buffer
		if err := webp.Encode(&losslessBuf, scaled, webp.Options{
			Lossless: true,
			Method:   4,
		}); err == nil && losslessBuf.Len() > 0 {
			if len(best) == 0 || losslessBuf.Len() < len(best) {
				best = losslessBuf.Bytes()
			}
		}
	}
	if len(best) == 0 {
		if lossyErr != nil {
			return nil, "", "", 0, 0, lossyErr
		}
		return nil, "", "", 0, 0, errors.New("empty webp output")
	}
	return best, "image/webp", ".webp", w, h, nil
}

func rewritePlatformSettingMediaRefsInDB(db *gorm.DB, settingKeys []string, oldKey, newKey string) error {
	if db == nil || len(settingKeys) == 0 || oldKey == "" || newKey == "" || strings.EqualFold(oldKey, newKey) {
		return nil
	}
	return db.Transaction(func(tx *gorm.DB) error {
		var rows []models.Setting
		if err := tx.Where("key IN ?", settingKeys).Find(&rows).Error; err != nil {
			return err
		}
		for _, r := range rows {
			if updated, ok := replaceStorageKeyInURL(r.Value, oldKey, newKey); ok {
				if err := tx.Model(&models.Setting{}).Where("key = ?", r.Key).Update("value", updated).Error; err != nil {
					return err
				}
			}
		}
		return nil
	})
}

func runPlatformBrandingOptimization(
	ctx context.Context,
	db *gorm.DB,
	primary storage.StorageService,
	localFallback storage.StorageService,
	opts MediaBackfillOptions,
	report *MediaBackfillReport,
) {
	if db == nil || primary == nil || report == nil {
		return
	}
	if !db.Migrator().HasTable(&models.Setting{}) {
		return
	}

	keys := make([]string, 0, len(platformBrandingSpecs))
	specBySetting := make(map[string]platformBrandingSpec, len(platformBrandingSpecs))
	for _, sp := range platformBrandingSpecs {
		keys = append(keys, sp.settingKey)
		specBySetting[sp.settingKey] = sp
	}

	var rows []models.Setting
	if err := db.Where("key IN ?", keys).Find(&rows).Error; err != nil {
		report.ErrorsCount++
		report.Actions = append(report.Actions, MediaBackfillAction{
			Kind:  "error",
			Key:   "platform/branding",
			Error: fmt.Sprintf("query platform branding settings failed: %v", err),
		})
		return
	}

	type groupedPlatformCandidate struct {
		storageKey  string
		settingKeys []string
		spec        platformBrandingSpec
	}
	byStorageKey := make(map[string]*groupedPlatformCandidate)
	order := make([]string, 0, len(rows))

	for _, r := range rows {
		rawKey := sanitizeRelativeStorageKey(ExtractStorageKey(r.Value))
		if rawKey == "" {
			continue
		}
		lower := strings.ToLower(rawKey)
		if !strings.HasPrefix(lower, "platform/branding/") {
			continue
		}
		if !isBackfillSupportedImageExt(filepath.Ext(lower)) {
			continue
		}
		sp := specBySetting[r.Key]
		if existing, ok := byStorageKey[rawKey]; ok {
			existing.settingKeys = append(existing.settingKeys, r.Key)
			if sp.forcePNG {
				existing.spec.forcePNG = true
			}
			if sp.maxW > existing.spec.maxW {
				existing.spec.maxW = sp.maxW
			}
			if sp.maxH > existing.spec.maxH {
				existing.spec.maxH = sp.maxH
			}
			continue
		}
		byStorageKey[rawKey] = &groupedPlatformCandidate{
			storageKey:  rawKey,
			settingKeys: []string{r.Key},
			spec:        sp,
		}
		order = append(order, rawKey)
	}
	sort.Strings(order)

	for _, storageKey := range order {
		cand := byStorageKey[storageKey]
		report.PlatformBrandingImages++

		rawBytes, inPrimary, inLocal, readErr := readMediaObjectHybrid(ctx, primary, localFallback, storageKey)
		if readErr != nil || len(rawBytes) == 0 {
			report.MissingObjectsSkipped++
			report.Actions = append(report.Actions, MediaBackfillAction{
				Kind:   "missing",
				Key:    storageKey,
				Reason: "platform branding object not found in storage",
			})
			continue
		}

		origSize := int64(len(rawBytes))
		report.PlatformBytesBefore += origSize
		report.PrimaryBytesBefore += origSize
		report.NetBytesBefore += origSize

		cfgImg, _, cfgErr := image.DecodeConfig(bytes.NewReader(rawBytes))
		if cfgErr != nil || cfgImg.Width <= 0 || cfgImg.Height <= 0 || cfgImg.Width > maxBackfillImageDimension || cfgImg.Height > maxBackfillImageDimension || int64(cfgImg.Width)*int64(cfgImg.Height) > maxBackfillImagePixels {
			report.PlatformBytesAfter += origSize
			report.PrimaryBytesAfter += origSize
			report.NetBytesAfter += origSize
			report.ErrorsCount++
			report.Actions = append(report.Actions, MediaBackfillAction{
				Kind:        "error",
				Key:         storageKey,
				BeforeBytes: origSize,
				AfterBytes:  origSize,
				Error:       "invalid platform branding image dimensions or header",
			})
			continue
		}

		decodedImg, _, decErr := image.Decode(bytes.NewReader(rawBytes))
		if decErr != nil {
			report.PlatformBytesAfter += origSize
			report.PrimaryBytesAfter += origSize
			report.NetBytesAfter += origSize
			report.ErrorsCount++
			report.Actions = append(report.Actions, MediaBackfillAction{
				Kind:        "error",
				Key:         storageKey,
				BeforeBytes: origSize,
				AfterBytes:  origSize,
				Error:       fmt.Sprintf("decode platform branding image failed: %v", decErr),
			})
			continue
		}

		encBytes, encCT, encExt, newW, newH, encErr := encodePlatformAsset(decodedImg, cand.spec)
		if encErr != nil || len(encBytes) == 0 {
			report.PlatformBytesAfter += origSize
			report.PrimaryBytesAfter += origSize
			report.NetBytesAfter += origSize
			report.ErrorsCount++
			report.Actions = append(report.Actions, MediaBackfillAction{
				Kind:        "error",
				Key:         storageKey,
				BeforeBytes: origSize,
				AfterBytes:  origSize,
				Error:       fmt.Sprintf("encode platform branding image failed: %v", encErr),
			})
			continue
		}

		curExt := strings.ToLower(filepath.Ext(storageKey))
		newSize := int64(len(encBytes))
		savedBytes := origSize - newSize
		savedPct := (float64(savedBytes) / float64(origSize)) * 100.0
		isOversized := cfgImg.Width > cand.spec.maxW || cfgImg.Height > cand.spec.maxH
		isFormatUpgrade := curExt != encExt

		shouldOptimize := false
		reason := ""
		if isFormatUpgrade && newSize < origSize {
			shouldOptimize = true
			reason = fmt.Sprintf("converted platform branding %s -> %s (-%.1f%%)", curExt, encExt, savedPct)
		} else if isOversized && newSize < origSize {
			shouldOptimize = true
			reason = fmt.Sprintf("resized platform branding %dx%d -> %dx%d (-%.1f%%)", cfgImg.Width, cfgImg.Height, newW, newH, savedPct)
		} else if savedBytes >= 2048 && savedPct >= opts.MinSavingsPct {
			shouldOptimize = true
			reason = fmt.Sprintf("recompressed platform branding (-%.1f%%)", savedPct)
		}

		if !shouldOptimize {
			report.PlatformBytesAfter += origSize
			report.PrimaryBytesAfter += origSize
			report.NetBytesAfter += origSize
			report.WebPAlreadyOptimalSkipped++
			continue
		}

		newKey := buildRotatedPlatformAssetKey(storageKey, encExt, encBytes)
		if opts.Apply {
			upCtx, cancelUp := context.WithTimeout(ctx, 20*time.Second)
			_, upErr := primary.Upload(upCtx, newKey, bytes.NewReader(encBytes), newSize, encCT)
			cancelUp()
			if upErr != nil {
				report.PlatformBytesAfter += origSize
				report.PrimaryBytesAfter += origSize
				report.NetBytesAfter += origSize
				report.ErrorsCount++
				report.Actions = append(report.Actions, MediaBackfillAction{
					Kind:        "error",
					Key:         storageKey,
					NewKey:      newKey,
					BeforeBytes: origSize,
					AfterBytes:  origSize,
					Error:       fmt.Sprintf("upload platform branding failed: %v", upErr),
				})
				continue
			}
			uploadedLocal := false
			if inLocal && localFallback != nil {
				locCtx, cancelLoc := context.WithTimeout(ctx, 10*time.Second)
				if _, locErr := localFallback.Upload(locCtx, newKey, bytes.NewReader(encBytes), newSize, encCT); locErr == nil {
					uploadedLocal = true
				}
				cancelLoc()
			}
			if dbErr := rewritePlatformSettingMediaRefsInDB(db, cand.settingKeys, storageKey, newKey); dbErr != nil {
				delCtx, cancelDel := context.WithTimeout(ctx, 10*time.Second)
				_ = primary.Delete(delCtx, newKey)
				if uploadedLocal && localFallback != nil {
					_ = localFallback.Delete(delCtx, newKey)
				}
				cancelDel()
				report.PlatformBytesAfter += origSize
				report.PrimaryBytesAfter += origSize
				report.NetBytesAfter += origSize
				report.ErrorsCount++
				report.Actions = append(report.Actions, MediaBackfillAction{
					Kind:        "error",
					Key:         storageKey,
					NewKey:      newKey,
					BeforeBytes: origSize,
					AfterBytes:  origSize,
					Error:       fmt.Sprintf("platform setting DB rewrite failed (rolled back): %v", dbErr),
				})
				continue
			}
			if !strings.EqualFold(storageKey, newKey) {
				if inPrimary {
					delCtx, cancelDel := context.WithTimeout(ctx, 10*time.Second)
					_ = primary.Delete(delCtx, storageKey)
					cancelDel()
				}
				if inLocal && localFallback != nil {
					delCtx, cancelDel := context.WithTimeout(ctx, 10*time.Second)
					_ = localFallback.Delete(delCtx, storageKey)
					cancelDel()
				}
			}
		}

		report.PlatformBrandingOptimized++
		report.PlatformBytesAfter += newSize
		report.PrimaryBytesAfter += newSize
		report.NetBytesAfter += newSize
		report.Actions = append(report.Actions, MediaBackfillAction{
			Kind:         "platform_branding",
			Key:          storageKey,
			NewKey:       newKey,
			BeforeBytes:  origSize,
			AfterBytes:   newSize,
			DeltaBytes:   newSize - origSize,
			WidthBefore:  cfgImg.Width,
			HeightBefore: cfgImg.Height,
			WidthAfter:   newW,
			HeightAfter:  newH,
			Reason:       fmt.Sprintf("%s [%s]", reason, strings.Join(cand.settingKeys, ",")),
		})
	}
}
