package handlers

import (
	"bytes"
	"context"
	"fmt"
	"image"
	_ "image/gif"
	"image/jpeg"
	"image/png"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	_ "golang.org/x/image/webp"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/services"
	"catavor-backend/internal/storage"

	"github.com/disintegration/imaging"
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"github.com/rs/zerolog/log"
	"gorm.io/gorm"
)

type StorageHandler struct {
	cfg     *config.Config
	storage storage.StorageService
	db      *gorm.DB
}

func NewStorageHandler(cfg *config.Config, storage storage.StorageService, db *gorm.DB) *StorageHandler {
	return &StorageHandler{
		cfg:     cfg,
		storage: storage,
		db:      db,
	}
}

func imageHasAlphaTransparency(img image.Image) bool {
	if img == nil {
		return false
	}
	if op, ok := img.(interface{ Opaque() bool }); ok {
		return !op.Opaque()
	}
	return false
}

func encodeSanitizedImage(img image.Image, decodedFmt string, forcePNG bool) (*bytes.Buffer, string, string, error) {
	buf := new(bytes.Buffer)
	preferPNG := forcePNG || strings.EqualFold(decodedFmt, "png") || imageHasAlphaTransparency(img)
	if preferPNG {
		if err := png.Encode(buf, img); err != nil {
			return nil, "", "", err
		}
		return buf, "image/png", ".png", nil
	}
	if err := jpeg.Encode(buf, img, &jpeg.Options{Quality: 85}); err != nil {
		buf.Reset()
		if pngErr := png.Encode(buf, img); pngErr != nil {
			return nil, "", "", pngErr
		}
		return buf, "image/png", ".png", nil
	}
	return buf, "image/jpeg", ".jpg", nil
}

// Upload handles secure, multi-tenant scoped image and support document uploads with magic-byte validation and EXIF sanitization.
func (h *StorageHandler) Upload(c *fiber.Ctx) error {
	file, err := c.FormFile("image")
	if err != nil {
		file, err = c.FormFile("file")
	}
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "File wajib diunggah.",
		})
	}

	// 1. Strict File Size Limit (Max 10MB)
	if file.Size > 10*1024*1024 {
		return c.Status(fiber.StatusRequestEntityTooLarge).JSON(fiber.Map{
			"success": false,
			"message": "Ukuran file maksimal 10MB.",
		})
	}

	src, err := file.Open()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal membuka file unggahan.",
		})
	}
	defer src.Close()

	fileBytes, err := io.ReadAll(src)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal membaca konten file.",
		})
	}

	// Extract user and staff role early
	var userID uint = 0
	var isStaffUser bool = false
	if userVal, ok := c.Locals("user").(*models.User); ok && userVal != nil {
		userID = userVal.ID
		isStaffUser = middleware.IsPlatformStaffRole(userVal.PlatformRole)
	}

	// Determine category
	category := strings.ToLower(strings.TrimSpace(c.Query("category", "")))
	if category == "" {
		category = strings.ToLower(strings.TrimSpace(c.FormValue("category", "")))
	}
	if category == "" {
		if strings.Contains(strings.ToLower(c.Path()), "/support/upload") {
			category = "support"
		} else {
			category = "products"
		}
	}
	switch category {
	case "rekber", "partner", "partners", "escrow", "platform_partner", "platform_partners":
		category = "platform_partners"
	case "platform", "platform_branding":
		category = "platform_branding"
	case "qris", "payment_qris", "platform_qris", "platform_payments", "platform_payment":
		category = "platform_payments"
	case "payment":
		if isStaffUser {
			category = "platform_payments"
		} else {
			category = "billing"
		}
	case "branding", "logo", "banner":
		category = "branding"
	case "articles", "article", "blog":
		category = "articles"
	case "support", "tickets", "ticket", "screenshots", "screenshot":
		category = "support"
	case "billing", "subscription", "proof":
		category = "billing"
	default:
		category = "products"
	}

	isPlatformScope := category == "platform_partners" || category == "platform_branding" || category == "platform_payments" || category == "articles"

	// Check if store is suspended/banned: allow support appeals, block catalog/branding changes
	if store, ok := c.Locals("store").(*models.Store); ok && store != nil {
		if (store.DormancyStatus == "banned" || store.IsBlacklisted) && category != "support" {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"code":    "STORE_BANNED",
				"message": "Operasional toko telah ditangguhkan secara permanen.",
			})
		}
		if (store.DormancyStatus == "suspended" || store.IsSuspended) && category != "support" && category != "billing" {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"code":    "STORE_SUSPENDED",
				"message": "Operasional toko sedang dibekukan sementara. Unggah file produk atau branding ditangguhkan. Silakan ajukan banding melalui Pusat Bantuan.",
			})
		}
	}

	// 2. Anti-MIME Spoofing Magic Number Validation & Processing
	sampleSize := len(fileBytes)
	if sampleSize > 512 {
		sampleSize = 512
	}
	mimeType := http.DetectContentType(fileBytes[:sampleSize])

	buf := new(bytes.Buffer)
	contentType := "image/jpeg"
	ext := ".jpg"

	// Special handling: PDF documents are allowed for support tickets only
	isPDF := bytes.HasPrefix(fileBytes, []byte("%PDF-")) || strings.EqualFold(filepath.Ext(file.Filename), ".pdf")
	if isPDF {
		// Strict verification: must start with PDF magic bytes
		if !bytes.HasPrefix(fileBytes, []byte("%PDF-")) {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "File PDF tidak valid atau rusak (header signature tidak cocok).",
			})
		}
		// SECURITY (N-47): Dokumen PDF hanya diizinkan pada kategori privat tiket bantuan (support).
		if category != "support" {
			return c.Status(fiber.StatusUnsupportedMediaType).JSON(fiber.Map{
				"success": false,
				"message": "Dokumen PDF hanya diizinkan untuk lampiran tiket bantuan.",
			})
		}
		// Tolak dokumen PDF yang menyematkan action/skrip aktif berbahaya (/JavaScript, /JS, /Launch, /OpenAction)
		lowerPDF := bytes.ToLower(fileBytes)
		for _, badToken := range [][]byte{[]byte("/javascript"), []byte("/js"), []byte("/launch"), []byte("/openaction"), []byte("/richmedia")} {
			if bytes.Contains(lowerPDF, badToken) {
				return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
					"success": false,
					"message": "Dokumen PDF ditolak karena memuat skrip atau aksi otomatis yang tidak aman.",
				})
			}
		}
		contentType = "application/pdf"
		ext = ".pdf"
		buf = bytes.NewBuffer(fileBytes)
	} else {
		// Image processing
		if !strings.HasPrefix(mimeType, "image/") {
			if category == "support" {
				return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
					"success": false,
					"message": "Format file tidak valid. Untuk tiket bantuan hanya format gambar (JPG, PNG, WEBP) atau dokumen PDF yang diperbolehkan.",
				})
			}
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Format file tidak valid. Hanya file gambar asli (JPG, PNG, WEBP, GIF) yang diperbolehkan.",
			})
		}

		// 2b. Anti-Decompression Bomb Guard: baca header dimensi sebelum alokasi piksel penuh di RAM
		cfgImg, _, cfgErr := image.DecodeConfig(bytes.NewReader(fileBytes))
		if cfgErr != nil || cfgImg.Width <= 0 || cfgImg.Height <= 0 || cfgImg.Width > 8192 || cfgImg.Height > 8192 || int64(cfgImg.Width)*int64(cfgImg.Height) > 36_000_000 {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Dimensi atau format header gambar tidak valid (maksimal 8192x8192 piksel).",
			})
		}

		// 3. EXIF Payload Stripping & Memory Image Decoding
		img, decodedFmt, err := image.Decode(bytes.NewReader(fileBytes))
		if err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Gagal mendekode gambar. Pastikan integritas file gambar valid.",
			})
		}

		// 4. Auto-Resize maintaining aspect ratio (varian khusus untuk platform_branding agar tajam & ringan)
		bounds := img.Bounds()
		variant := strings.ToLower(strings.TrimSpace(c.Query("variant", c.FormValue("variant", ""))))
		maxW, maxH := 1920, 1920
		if category == "platform_branding" {
			switch variant {
			case "favicon":
				maxW, maxH = 256, 256
			case "email":
				maxW, maxH = 600, 240
			default:
				maxW, maxH = 1024, 512
			}
		}
		if bounds.Dx() > maxW || bounds.Dy() > maxH {
			img = imaging.Fit(img, maxW, maxH, imaging.Lanczos)
		}

		// 5. Re-encode cleanly tanpa EXIF/webshell sambil mempertahankan alpha transparency untuk PNG/platform_branding
		forcePNG := category == "platform_branding" && (variant == "favicon" || strings.EqualFold(decodedFmt, "png") || imageHasAlphaTransparency(img))
		encodedBuf, encCT, encExt, encErr := encodeSanitizedImage(img, decodedFmt, forcePNG)
		if encErr != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Gagal memproses dan mengompresi gambar.",
			})
		}
		buf = encodedBuf
		contentType = encCT
		ext = encExt
	}

	now := time.Now().UTC()
	uniqueID := uuid.New().String()
	var objectKey string

	// Re-verify user ID and staff role if locals were updated
	if userVal, ok := c.Locals("user").(*models.User); ok && userVal != nil {
		userID = userVal.ID
		isStaffUser = middleware.IsPlatformStaffRole(userVal.PlatformRole)
	}

	// SECURITY (N-09): unggahan ke namespace platform (platform/branding,
	// platform/partners) adalah wewenang staf platform berizin.
	if isPlatformScope {
		if !isStaffUser {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"code":    "PLATFORM_SCOPE_FORBIDDEN",
				"message": "Unggahan aset platform hanya diizinkan untuk staf platform.",
			})
		}
		userVal, _ := c.Locals("user").(*models.User)
		canManagePlatform := userVal != nil && (userVal.IsSuperadmin() ||
			services.GetRBACService().HasPermission(userVal, "system:settings:manage") ||
			services.GetRBACService().HasPermission(userVal, "finance:settings:manage"))
		if !canManagePlatform {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"code":    "PLATFORM_SCOPE_FORBIDDEN",
				"message": "Akses Ditolak: Anda memerlukan izin 'system:settings:manage' atau 'finance:settings:manage' untuk mengunggah aset platform atau artikel.",
			})
		}
	}

	var storeID uint = 0
	if !isPlatformScope && category != "support" {
		// Prioritaskan slug spesifik jika dikirim oleh klien (Multi Profil Katalog)
		requestedSlug := strings.TrimSpace(c.Get("X-Store-Slug"))
		if requestedSlug == "" {
			requestedSlug = strings.TrimSpace(c.Query("slug", c.FormValue("slug", "")))
		}
		if requestedSlug != "" {
			var s models.Store
			// Validasi bahwa toko dengan slug tersebut dimiliki oleh user atau diakses oleh superadmin
			userVal, _ := c.Locals("user").(*models.User)
			isSuper := userVal != nil && userVal.IsSuperadmin()
			query := h.db.Where("LOWER(slug) = ?", strings.ToLower(requestedSlug))
			if !isSuper && userID > 0 {
				query = query.Where("user_id = ?", userID)
			}
			if err := query.First(&s).Error; err == nil {
				storeID = s.ID
			} else if !isSuper {
				return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
					"success": false,
					"message": "Akses ditolak: Anda tidak memiliki otoritas atas toko tersebut.",
				})
			}
		}

		// Fallback ke store context yang telah diverifikasi oleh middleware
		if storeID == 0 {
			if storeVal, ok := c.Locals("store").(*models.Store); ok && storeVal != nil {
				storeID = storeVal.ID
			}
		}
	}

	// Capture buffer length BEFORE passing it to storage.Upload (which consumes the buffer)
	uploadSize := int64(buf.Len())

	// Validate Storage Quota for Store Media:
	// Kebijakan Kuota Penyimpanan: HANYA penambahan berkas item katalog/produk yang mengurangi kuota penyimpanan toko.
	// Berkas profil katalog (logo toko, banner promo), bukti transfer billing, tiket bantuan,
	// dan aset platform TIDAK dihitung dalam pemakaian kuota storage toko.
	isQuotaCounted := storeID > 0 && category == "products"
	if isQuotaCounted {
		if allowed, msg := services.CanUploadStorage(h.db, storeID, uploadSize); !allowed {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"message": msg,
			})
		}
	}

	// Best Practice Folder Structure (S3-Ready Key Hierarchy):
	// - Platform Partners: platform/partners/rekber/YYYY/MM/uuid.ext
	// - Platform Branding: platform/branding/YYYY/MM/uuid.ext
	// - Platform Payments (QRIS): platform/payments/qris/YYYY/MM/uuid.ext
	// - Support Tickets (Staff): support/staff/YYYY/MM/uuid.ext
	// - Support Tickets (Tickets): support/tickets/YYYY/MM/uuid.ext
	// - Billing & Invoices: stores/:id/billing/YYYY/MM/uuid.ext or billing/users/:id/...
	// - Store Media (Products/Branding): stores/:id/:category/YYYY/MM/uuid.ext
	// - Articles & News: articles/YYYY/MM/uuid.ext
	if category == "platform_partners" {
		objectKey = fmt.Sprintf("platform/partners/rekber/%d/%02d/%s%s", now.Year(), now.Month(), uniqueID, ext)
	} else if category == "platform_branding" {
		objectKey = fmt.Sprintf("platform/branding/%d/%02d/%s%s", now.Year(), now.Month(), uniqueID, ext)
	} else if category == "platform_payments" {
		objectKey = fmt.Sprintf("platform/payments/qris/%d/%02d/%s%s", now.Year(), now.Month(), uniqueID, ext)
	} else if category == "support" {
		if isStaffUser {
			objectKey = fmt.Sprintf("support/staff/%d/%02d/%s%s", now.Year(), now.Month(), uniqueID, ext)
		} else {
			objectKey = fmt.Sprintf("support/tickets/%d/%02d/%s%s", now.Year(), now.Month(), uniqueID, ext)
		}
	} else if category == "billing" {
		if storeID > 0 {
			objectKey = fmt.Sprintf("stores/%d/billing/%d/%02d/%s%s", storeID, now.Year(), now.Month(), uniqueID, ext)
		} else if userID > 0 {
			objectKey = fmt.Sprintf("billing/users/%d/%d/%02d/%s%s", userID, now.Year(), now.Month(), uniqueID, ext)
		} else {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Unggahan bukti pembayaran memerlukan identitas toko atau pengguna yang valid.",
			})
		}
	} else if category == "articles" {
		objectKey = fmt.Sprintf("articles/%d/%02d/%s%s", now.Year(), now.Month(), uniqueID, ext)
	} else if storeID > 0 {
		objectKey = fmt.Sprintf("stores/%d/%s/%d/%02d/%s%s", storeID, category, now.Year(), now.Month(), uniqueID, ext)
	} else {
		objectKey = fmt.Sprintf("general/%s/%d/%02d/%s%s", category, now.Year(), now.Month(), uniqueID, ext)
	}

	// SECURITY (ST-01, N-47): bukti pembayaran dan lampiran tiket bantuan adalah
	// berkas privat. Key-nya dipetakan ke namespace "private/" sehingga
	// (a) tidak pernah mendapat URL publik dari GetURL, dan (b) tidak pernah
	// berada di pohon direktori yang dilayani route statis /storage.
	if category == "support" || category == "billing" || isPDF {
		if !strings.HasPrefix(objectKey, storage.PrivateKeyPrefix) {
			objectKey = storage.PrivateKeyPrefix + objectKey
		}
	}

	// 7. Store via Abstracted Storage Service (Local / S3 / MinIO)
	// Gunakan bytes.NewReader agar stream bertipe io.ReadSeeker sehingga aman di-rewind saat retry transient
	fileURL, err := h.storage.Upload(c.Context(), objectKey, bytes.NewReader(buf.Bytes()), uploadSize, contentType)
	if err != nil {
		log.Error().Err(err).Str("key", objectKey).Msg("Failed to upload object to storage")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menyimpan file ke penyimpanan cloud / lokal.",
		})
	}

	// Atomically increment store storage_used_bytes with real upload size (only for counted tenant media)
	if isQuotaCounted && uploadSize > 0 {
		h.db.Model(&models.Store{}).Where("id = ?", storeID).UpdateColumn("storage_used_bytes", gorm.Expr("storage_used_bytes + ?", uploadSize))
		database.InvalidateStoreQuotaCache(context.Background(), storeID)
		go services.BroadcastStoreQuotaSync(h.db, storeID)
	}

	origFileName := filepath.Base(file.Filename)

	return c.JSON(fiber.Map{
		"success":        true,
		"key":            objectKey,
		// storage_key adalah nama field yang dipakai klien untuk meneruskan
		// key ke pembuatan record (mis. lampiran tiket bantuan). Untuk objek
		// privat, url kosong dan HANYA key ini yang dapat dipakai untuk
		// mengambil berkas lewat endpoint ber-otorisasi.
		"storage_key":    objectKey,
		"url":            fileURL,
		"file_name":      origFileName,
		"file_size":      file.Size,
		"file_type":      contentType,
		"category":       category,
		"storage_driver": h.storage.GetDriverName(),
	})
}

// DeleteFile handles secure deletion of files with ownership authorization.
func (h *StorageHandler) DeleteFile(c *fiber.Ctx) error {
	var payload struct {
		Key string `json:"key"`
	}

	if err := c.BodyParser(&payload); err != nil || payload.Key == "" {
		payload.Key = c.Query("key")
	}

	if payload.Key == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Kunci objek (key) wajib disertakan.",
		})
	}

	cleanKey := strings.TrimLeft(filepath.ToSlash(payload.Key), "/")

	// Key privat hidup di root terpisah dan berawalan "private/". Namespace itu
	// dilepas dulu supaya pemeriksaan kepemilikan tetap dihitung pada path
	// "stores/{id}/..." yang sebenarnya.
	isPrivate := storage.IsPrivateKey(cleanKey)
	ownerScopedKey := cleanKey
	if isPrivate {
		ownerScopedKey = strings.TrimPrefix(cleanKey, storage.PrivateKeyPrefix)
	}

	// Anti-IDOR Ownership Verification:
	// A store can only delete objects prefixed with "stores/{store_id}/"
	// Platform staff can manage and delete objects prefixed with "platform/"
	var isStaffDelete bool = false
	if userVal, ok := c.Locals("user").(*models.User); ok && userVal != nil {
		isStaffDelete = middleware.IsPlatformStaffRole(userVal.PlatformRole)
	}

	store, ok := c.Locals("store").(*models.Store)
	if !isStaffDelete && (!ok || store == nil) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses ditolak: Anda harus memiliki toko aktif.",
		})
	}

	// SECURITY (N-03): satu panggilan menutup dua kelas serangan sekaligus —
	// (a) keluar dari storage root, dan (b) perpindahan antar-tenant di dalam root
	// (mis. "stores/5/../../2/x"). Prefix diperiksa SETELAH normalisasi, jadi
	// ".." tidak bisa dipakai untuk melewatinya.
	absRoot, ok := services.GetStorageRootAbs()
	if !ok {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Konfigurasi penyimpanan tidak valid.",
		})
	}
	if isPrivate {
		if privateRoot, ok := services.GetStoragePrivateRootAbs(); ok {
			absRoot = privateRoot
		} else {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"message": "Konfigurasi penyimpanan privat tidak valid.",
			})
		}
	}

	var expectedPrefix string
	if isStaffDelete && (strings.HasPrefix(ownerScopedKey, "platform/") || strings.HasPrefix(ownerScopedKey, "articles/")) {
		userVal, _ := c.Locals("user").(*models.User)
		canManagePlatform := userVal != nil && (userVal.IsSuperadmin() ||
			services.GetRBACService().HasPermission(userVal, "system:settings:manage") ||
			services.GetRBACService().HasPermission(userVal, "finance:settings:manage"))
		if !canManagePlatform {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"message": "Akses Ditolak: Anda memerlukan izin 'system:settings:manage' atau 'finance:settings:manage' untuk menghapus aset platform atau artikel.",
			})
		}
		if strings.HasPrefix(ownerScopedKey, "articles/") {
			expectedPrefix = "articles"
		} else {
			expectedPrefix = "platform"
		}
	} else if store != nil && store.ID > 0 {
		// Merchant tidak boleh menghapus bukti pembayaran billing karena menjadi barang bukti audit finansial
		if !isStaffDelete && (isPrivate || strings.Contains(strings.ToLower(ownerScopedKey), "/billing/")) {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"success": false,
				"message": "Berkas bukti pembayaran dan dokumen privat audit tidak dapat dihapus secara mandiri.",
			})
		}
		expectedPrefix = fmt.Sprintf("stores/%d", store.ID)
	} else {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses tidak sah untuk menghapus file ini.",
		})
	}

	targetPath, ok := services.ResolveInsidePrefix(absRoot, ownerScopedKey, expectedPrefix)
	if !ok {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses tidak sah: Anda hanya diizinkan menghapus file dalam cakupan otoritas Anda.",
		})
	}

	// Gunakan key hasil normalisasi untuk operasi hapus (bukan input mentah).
	relKey, err := filepath.Rel(absRoot, targetPath)
	if err != nil {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"success": false,
			"message": "Akses tidak sah: path file tidak valid.",
		})
	}
	cleanKey = filepath.ToSlash(relKey)
	if isPrivate {
		cleanKey = storage.PrivateKeyPrefix + cleanKey
	}
	_ = os.Remove(targetPath + ".fiber.gz")

	if err := h.storage.Delete(c.Context(), cleanKey); err != nil {
		log.Error().Err(err).Str("key", cleanKey).Msg("Failed to delete object from storage")
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal menghapus file dari penyimpanan.",
		})
	}

	if store != nil && store.ID > 0 {
		services.SyncStoreStorageUsed(h.db, store.ID)
		database.InvalidateStoreQuotaCache(context.Background(), store.ID)
		go services.BroadcastStoreQuotaSync(h.db, store.ID)
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": "File berhasil dihapus dari penyimpanan.",
		"key":     cleanKey,
	})
}
