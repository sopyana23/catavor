package storage

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"

	"catavor-backend/internal/config"

	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"
	"github.com/rs/zerolog/log"
)

// StoredObjectInfo holds minimal metadata returned by ObjectLister.
type StoredObjectInfo struct {
	Key          string
	Size         int64
	LastModified time.Time
}

// ObjectLister enumerates objects stored under a key prefix with byte sizes and timestamps.
// Implemented by both LocalStorageService and S3StorageService (Cloudflare R2/S3).
type ObjectLister interface {
	ListObjects(ctx context.Context, prefix string) ([]StoredObjectInfo, error)
}

// StorageService defines the standard enterprise-grade contract for object/file storage.
type StorageService interface {
	Upload(ctx context.Context, key string, r io.Reader, size int64, contentType string) (string, error)
	Delete(ctx context.Context, key string) error
	DeletePrefix(ctx context.Context, prefix string) error
	GetURL(key string) string
	GetDriverName() string
	Get(ctx context.Context, key string) (io.ReadCloser, string, int64, error)
	GetPresignedURL(ctx context.Context, key string, expiry time.Duration) (string, error)
}

// PrivateKeyPrefix menandai object yang tidak boleh disajikan sebagai aset
// publik (bukti pembayaran, lampiran tiket bantuan).
//
// SECURITY (ST-01): sebelumnya seluruh isi storage root dilayani satu route
// statis tanpa autentikasi, sehingga berkas privat dapat diunduh siapa pun
// yang mengetahui URL-nya. Sekarang key privat selalu berawalan "private/"
// dan dipetakan ke root terpisah yang tidak pernah dilayani route statis.
//
// Pola yang sama tetap benar saat pindah ke S3: prefix "private/" berada di
// bucket yang sama, tetapi bucket policy hanya mengizinkan pembacaan anonim
// pada prefix di luar "private/".
const PrivateKeyPrefix = "private/"

// normalizeStorageKey menormalisasi pemisah direktori "\" maupun "/" pada semua OS
// (termasuk Linux di mana filepath.ToSlash tidak mengubah backslash) sebelum pengecekan prefix.
func normalizeStorageKey(raw string) string {
	return strings.TrimLeft(strings.ReplaceAll(filepath.ToSlash(strings.TrimSpace(raw)), "\\", "/"), "/")
}

// IsPrivateKey melaporkan apakah key termasuk namespace privat.
func IsPrivateKey(key string) bool {
	clean := normalizeStorageKey(key)
	return strings.HasPrefix(clean, PrivateKeyPrefix)
}

// LocalStorageService implements StorageService using local filesystem with S3-mirroring key structure.
type LocalStorageService struct {
	localRoot     string
	privateRoot   string
	publicBaseURL string
}

func NewLocalStorageService(cfg *config.Config) *LocalStorageService {
	if cfg == nil {
		return &LocalStorageService{}
	}
	if cfg.StorageLocalRoot != "" {
		_ = os.MkdirAll(cfg.StorageLocalRoot, 0755)
	}
	// Root privat memakai 0700: hanya proses aplikasi yang boleh membacanya.
	if cfg.StoragePrivateRoot != "" {
		_ = os.MkdirAll(cfg.StoragePrivateRoot, 0700)
	}
	return &LocalStorageService{
		localRoot:     cfg.StorageLocalRoot,
		privateRoot:   cfg.StoragePrivateRoot,
		publicBaseURL: strings.TrimRight(cfg.StoragePublicURL, "/"),
	}
}

// targetFor memetakan key ke (root disk, key relatif terhadap root, privat).
// Key privat membuang prefix "private/" saat dipetakan ke disk agar struktur
// direktori privat identik dengan struktur key publik.
func (s *LocalStorageService) targetFor(key string) (string, string, bool) {
	cleanKey := normalizeStorageKey(key)
	if IsPrivateKey(cleanKey) {
		return s.privateRoot, strings.TrimPrefix(cleanKey, PrivateKeyPrefix), true
	}
	return s.localRoot, cleanKey, false
}

func (s *LocalStorageService) Upload(ctx context.Context, key string, r io.Reader, size int64, contentType string) (string, error) {
	root, relKey, _ := s.targetFor(key)
	cleanKey := normalizeStorageKey(relKey)
	if cleanKey == "" || root == "" {
		return "", fmt.Errorf("refusing to upload with empty storage key: %q", key)
	}
	// Tolak path absolut, skema drive, dan traversal sebelum menyentuh disk.
	if filepath.IsAbs(cleanKey) || strings.Contains(cleanKey, ":") ||
		cleanKey == ".." || strings.HasPrefix(cleanKey, "../") || strings.Contains(cleanKey, "/../") ||
		!filepath.IsLocal(filepath.FromSlash(cleanKey)) {
		return "", fmt.Errorf("invalid storage key: %q", key)
	}

	absRoot, err := filepath.Abs(root)
	if err != nil {
		return "", fmt.Errorf("failed to resolve storage root: %w", err)
	}
	if err := os.MkdirAll(absRoot, 0755); err != nil {
		return "", fmt.Errorf("failed to prepare storage root: %w", err)
	}
	if resolvedRoot, err := filepath.EvalSymlinks(absRoot); err == nil {
		absRoot = resolvedRoot
	}

	targetPath := filepath.Join(absRoot, filepath.FromSlash(cleanKey))

	// Ensure subdirectories exist
	if err := os.MkdirAll(filepath.Dir(targetPath), 0755); err != nil {
		return "", fmt.Errorf("failed to create directory structure: %w", err)
	}

	// Verify resolved parent directory remains strictly within absRoot (prevents symlink directory escape)
	resolvedParent, err := filepath.EvalSymlinks(filepath.Dir(targetPath))
	if err != nil {
		return "", fmt.Errorf("failed to resolve destination directory: %w", err)
	}
	relParent, err := filepath.Rel(absRoot, resolvedParent)
	if err != nil || relParent == ".." || strings.HasPrefix(relParent, ".."+string(os.PathSeparator)) || filepath.IsAbs(relParent) {
		return "", fmt.Errorf("refusing to upload outside storage root via symlink: %q", key)
	}

	// Reject writing through an existing symlink file at destination
	if fi, lstatErr := os.Lstat(targetPath); lstatErr == nil && fi.Mode()&os.ModeSymlink != 0 {
		return "", fmt.Errorf("refusing to overwrite symlink at storage destination: %q", key)
	}

	out, err := os.Create(targetPath)
	if err != nil {
		return "", fmt.Errorf("failed to create destination file: %w", err)
	}
	defer out.Close()

	if _, err := io.Copy(out, r); err != nil {
		return "", fmt.Errorf("failed to write file content: %w", err)
	}

	// GetURL memakai key asli agar deteksi namespace privat tetap benar.
	return s.GetURL(key), nil
}

// resolveSafeKey menormalkan key klien dan memastikan hasilnya tetap di dalam
// root yang sesuai (publik atau privat). Mengembalikan (path absolut, true)
// bila aman.
//
// SECURITY (N-40): sebelumnya Delete/DeletePrefix memakai filepath.Join tanpa
// pemeriksaan, sehingga key seperti "../../x" menghapus file di luar root.
// Pemanggil saat ini (storage_handler.go) sudah memvalidasi lewat
// ResolveInsidePrefix, tetapi lapisan storage tidak boleh bergantung pada
// kesopanan pemanggil — satu jalur baru yang lupa memvalidasi cukup untuk
// menghapus data di luar storage.
func (s *LocalStorageService) resolveSafeKey(key string) (string, bool) {
	root, relKey, _ := s.targetFor(key)
	cleanKey := strings.TrimLeft(filepath.ToSlash(strings.TrimSpace(relKey)), "/")
	if cleanKey == "" || root == "" {
		return "", false
	}
	// Tolak path absolut dan skema drive (C:\...) sebelum digabung.
	if filepath.IsAbs(cleanKey) || strings.Contains(cleanKey, ":") {
		return "", false
	}

	absRoot, err := filepath.Abs(root)
	if err != nil {
		return "", false
	}
	if rp, err := filepath.EvalSymlinks(absRoot); err == nil {
		absRoot = rp
	}
	candidate := filepath.Join(absRoot, filepath.FromSlash(cleanKey))

	// EvalSymlinks bila ada, agar symlink keluar root ikut tertangkap.
	resolved := candidate
	if rp, err := filepath.EvalSymlinks(candidate); err == nil {
		resolved = rp
	}

	rel, err := filepath.Rel(absRoot, resolved)
	if err != nil {
		return "", false
	}
	if rel == "." || rel == ".." || strings.HasPrefix(rel, ".."+string(os.PathSeparator)) || filepath.IsAbs(rel) {
		return "", false
	}
	return resolved, true
}

func (s *LocalStorageService) Delete(ctx context.Context, key string) error {
	targetPath, ok := s.resolveSafeKey(key)
	if !ok {
		return fmt.Errorf("refusing to delete outside storage root: %q", key)
	}
	if err := os.Remove(targetPath); err != nil && !os.IsNotExist(err) {
		return fmt.Errorf("failed to delete local file: %w", err)
	}
	_ = os.Remove(targetPath + ".fiber.gz")
	return nil
}

func (s *LocalStorageService) ListObjects(ctx context.Context, prefix string) ([]StoredObjectInfo, error) {
	targetDir, ok := s.resolveSafeKey(prefix)
	if !ok {
		return nil, fmt.Errorf("refusing to list outside storage root: %q", prefix)
	}
	if _, err := os.Stat(targetDir); err != nil {
		if os.IsNotExist(err) {
			return []StoredObjectInfo{}, nil
		}
		return nil, err
	}
	root, _, isPrivate := s.targetFor(prefix)
	absRoot, err := filepath.Abs(root)
	if err != nil {
		return nil, fmt.Errorf("invalid storage root: %w", err)
	}
	if rp, err := filepath.EvalSymlinks(absRoot); err == nil {
		absRoot = rp
	}

	var objects []StoredObjectInfo
	walkErr := filepath.Walk(targetDir, func(path string, info os.FileInfo, wErr error) error {
		if ctx != nil && ctx.Err() != nil {
			return ctx.Err()
		}
		if wErr != nil {
			if os.IsNotExist(wErr) {
				return nil
			}
			return wErr
		}
		if info == nil || info.Mode()&os.ModeSymlink != 0 {
			if info != nil && info.IsDir() {
				return filepath.SkipDir
			}
			return nil
		}
		if info.IsDir() {
			return nil
		}
		if strings.HasSuffix(info.Name(), ".fiber.gz") {
			return nil
		}
		rel, relErr := filepath.Rel(absRoot, path)
		if relErr != nil {
			return nil
		}
		relSlash := filepath.ToSlash(rel)
		if relSlash == "." || relSlash == ".." || strings.HasPrefix(relSlash, "../") {
			return nil
		}
		if isPrivate {
			relSlash = PrivateKeyPrefix + relSlash
		}
		objects = append(objects, StoredObjectInfo{
			Key:          relSlash,
			Size:         info.Size(),
			LastModified: info.ModTime(),
		})
		return nil
	})
	if walkErr != nil {
		return nil, walkErr
	}
	return objects, nil
}

func (s *LocalStorageService) DeletePrefix(ctx context.Context, prefix string) error {
	targetDir, ok := s.resolveSafeKey(prefix)
	if !ok {
		return fmt.Errorf("refusing to delete prefix outside storage root: %q", prefix)
	}
	// Jangan pernah RemoveAll pada root storage itu sendiri.
	root, _, _ := s.targetFor(prefix)
	absRoot, err := filepath.Abs(root)
	if err != nil {
		return fmt.Errorf("invalid storage root: %w", err)
	}
	if rp, err := filepath.EvalSymlinks(absRoot); err == nil {
		absRoot = rp
	}
	if filepath.Clean(targetDir) == filepath.Clean(absRoot) || strings.EqualFold(filepath.Clean(targetDir), filepath.Clean(absRoot)) {
		return fmt.Errorf("refusing to delete storage root itself")
	}
	if err := os.RemoveAll(targetDir); err != nil && !os.IsNotExist(err) {
		return fmt.Errorf("failed to delete local prefix directory: %w", err)
	}
	return nil
}

func (s *LocalStorageService) GetURL(key string) string {
	cleanKey := strings.TrimLeft(filepath.ToSlash(key), "/")
	// Object privat tidak punya URL publik. Konsumen wajib menyajikannya
	// lewat endpoint ber-otorisasi (mis. GET /api/support/attachments/:id).
	if IsPrivateKey(cleanKey) {
		return ""
	}
	return fmt.Sprintf("%s/%s", s.publicBaseURL, cleanKey)
}

func (s *LocalStorageService) GetDriverName() string {
	return "local"
}

func (s *LocalStorageService) Get(ctx context.Context, key string) (io.ReadCloser, string, int64, error) {
	targetPath, ok := s.resolveSafeKey(key)
	if !ok {
		return nil, "", 0, fmt.Errorf("refusing to access file outside storage root: %q", key)
	}
	info, err := os.Stat(targetPath)
	if err != nil {
		return nil, "", 0, err
	}
	if info.IsDir() {
		return nil, "", 0, fmt.Errorf("path is a directory")
	}

	f, err := os.Open(targetPath)
	if err != nil {
		return nil, "", 0, err
	}

	ext := strings.ToLower(filepath.Ext(targetPath))
	contentType := mimeByExtension(ext)

	return f, contentType, info.Size(), nil
}

func (s *LocalStorageService) GetPresignedURL(ctx context.Context, key string, expiry time.Duration) (string, error) {
	url := s.GetURL(key)
	if url == "" {
		return "", fmt.Errorf("cannot generate presigned url for private local object")
	}
	return url, nil
}

// S3StorageService implements StorageService for AWS S3, MinIO, Cloudflare R2, and S3-compatible providers.
type S3StorageService struct {
	client        *minio.Client
	bucket        string
	publicBaseURL string
	localRoot     string
	privateRoot   string
}

func NewS3StorageService(cfg *config.Config) (*S3StorageService, error) {
	if cfg == nil {
		return nil, errors.New("storage configuration unavailable")
	}
	endpoint := cfg.S3Endpoint
	// Extract host:port from endpoint if full URL provided
	if strings.HasPrefix(endpoint, "http://") || strings.HasPrefix(endpoint, "https://") {
		u, err := url.Parse(endpoint)
		if err == nil {
			endpoint = u.Host
		}
	}

	// ST-07: S3_USE_PATH_STYLE harus sampai ke SDK, bukan hanya dipakai saat
	// menyusun URL publik. Tanpa BucketLookup eksplisit, minio-go memakai
	// resolusi DNS virtual-host (bucket.endpoint) yang GAGAL pada MinIO,
	// Cloudflare R2, dan sebagian besar S3-compatible on-prem.
	lookup := minio.BucketLookupAuto
	if cfg.S3UsePathStyle {
		lookup = minio.BucketLookupPath
	}

	client, err := minio.New(endpoint, &minio.Options{
		Creds:        credentials.NewStaticV4(cfg.S3AccessKeyID, cfg.S3SecretAccessKey, ""),
		Secure:       cfg.S3SSL,
		Region:       cfg.S3Region,
		BucketLookup: lookup,
	})
	if err != nil {
		return nil, fmt.Errorf("failed to initialize S3 client: %w", err)
	}

	// Verify bucket existence or create if accessible
	ctx := context.Background()
	exists, err := client.BucketExists(ctx, cfg.S3Bucket)
	if err != nil {
		log.Warn().Err(err).Str("bucket", cfg.S3Bucket).Msg("S3 Bucket verification warning (proceeding)")
	} else if !exists {
		log.Info().Str("bucket", cfg.S3Bucket).Msg("S3 Bucket not found, attempting to create...")
		err = client.MakeBucket(ctx, cfg.S3Bucket, minio.MakeBucketOptions{Region: cfg.S3Region})
		if err != nil {
			log.Warn().Err(err).Str("bucket", cfg.S3Bucket).Msg("Failed to auto-create S3 bucket; ensure it exists on cloud provider")
		} else {
			log.Info().Str("bucket", cfg.S3Bucket).Msg("S3 Bucket created successfully")
		}
	}

	publicBaseURL := strings.TrimRight(cfg.StoragePublicURL, "/")
	if publicBaseURL == "" {
		// Fallback to direct S3 public URL format if no explicit public URL configured
		scheme := "http"
		if cfg.S3SSL {
			scheme = "https"
		}
		if cfg.S3UsePathStyle {
			publicBaseURL = fmt.Sprintf("%s://%s/%s", scheme, endpoint, cfg.S3Bucket)
		} else {
			publicBaseURL = fmt.Sprintf("%s://%s.%s", scheme, cfg.S3Bucket, endpoint)
		}
	}

	if cfg.StoragePrivateRoot != "" {
		_ = os.MkdirAll(cfg.StoragePrivateRoot, 0700)
	}

	return &S3StorageService{
		client:        client,
		bucket:        cfg.S3Bucket,
		publicBaseURL: publicBaseURL,
		localRoot:     cfg.StorageLocalRoot,
		privateRoot:   cfg.StoragePrivateRoot,
	}, nil
}

// resolveMirrorPath memetakan key S3 ke direktori lokal yang tepat:
// key berawalan "private/" WAJIB diarahkan ke StoragePrivateRoot (0700) dan
// TIDAK PERNAH bocor ke dalam StorageLocalRoot (public/storage) yang dilayani statis.
func (s *S3StorageService) resolveMirrorPath(cleanKey string) (string, os.FileMode, bool) {
	if s == nil || cleanKey == "" || strings.Contains(cleanKey, "..") || filepath.IsAbs(cleanKey) || strings.Contains(cleanKey, ":") || strings.Contains(cleanKey, "\\") {
		return "", 0, false
	}
	root := s.localRoot
	relKey := cleanKey
	dirPerm := os.FileMode(0755)
	if IsPrivateKey(cleanKey) {
		root = s.privateRoot
		relKey = strings.TrimPrefix(cleanKey, PrivateKeyPrefix)
		dirPerm = 0700
	}
	if root == "" || relKey == "" {
		return "", 0, false
	}
	absRoot, err := filepath.Abs(root)
	if err != nil {
		return "", 0, false
	}
	cand := filepath.Clean(filepath.Join(absRoot, filepath.FromSlash(relKey)))
	prefix := absRoot + string(os.PathSeparator)
	if !strings.HasPrefix(strings.ToLower(cand), strings.ToLower(prefix)) {
		return "", 0, false
	}
	return cand, dirPerm, true
}

func (s *S3StorageService) Upload(ctx context.Context, key string, r io.Reader, size int64, contentType string) (string, error) {
	if s == nil {
		return "", errors.New("s3 storage service unavailable")
	}
	if r == nil {
		return "", errors.New("empty upload stream")
	}
	cleanKey := strings.TrimLeft(filepath.ToSlash(key), "/")
	if contentType == "" {
		contentType = "application/octet-stream"
	}

	seeker, isSeeker := r.(io.ReadSeeker)
	const maxRetries = 3
	var lastErr error

	if s.client == nil {
		lastErr = errors.New("s3 client unavailable")
	} else {
		for attempt := 1; attempt <= maxRetries; attempt++ {
			if isSeeker {
				if _, seekErr := seeker.Seek(0, io.SeekStart); seekErr != nil {
					return "", fmt.Errorf("failed to rewind upload stream before attempt %d: %w", attempt, seekErr)
				}
			}

			_, err := s.client.PutObject(ctx, s.bucket, cleanKey, r, size, minio.PutObjectOptions{
				ContentType: contentType,
				UserMetadata: map[string]string{
					"x-amz-meta-uploaded-by": "catavor-core",
				},
			})
			if err == nil {
				// Mirror copy ke disk lokal (publik ke localRoot, privat ke privateRoot 0700)
				if isSeeker {
					if targetPath, dirPerm, ok := s.resolveMirrorPath(cleanKey); ok {
						if mkErr := os.MkdirAll(filepath.Dir(targetPath), dirPerm); mkErr == nil {
							filePerm := os.FileMode(0644)
							if dirPerm == 0700 {
								filePerm = 0600
							}
							if out, crErr := os.OpenFile(targetPath, os.O_WRONLY|os.O_CREATE|os.O_TRUNC, filePerm); crErr == nil {
								if _, skErr := seeker.Seek(0, io.SeekStart); skErr == nil {
									_, _ = io.Copy(out, seeker)
								}
								_ = out.Close()
							}
						}
					}
				}
				return s.GetURL(cleanKey), nil
			}

			lastErr = err
			log.Warn().Err(err).Int("attempt", attempt).Int("max_attempts", maxRetries).Str("key", cleanKey).Msg("Transient error uploading object to Cloud Storage; retrying...")

			if ctx.Err() != nil {
				return "", ctx.Err()
			}
			if !isSeeker {
				// Stream cannot be rewound; break immediately to prevent corrupt partial uploads
				break
			}

			if attempt < maxRetries {
				select {
				case <-ctx.Done():
					return "", ctx.Err()
				case <-time.After(time.Duration(attempt*200) * time.Millisecond):
				}
			}
		}
	}

	// Resilient fallback: bila Cloud Storage tidak dapat dijangkau setelah retry,
	// simpan salinan lokal ke root yang sesuai (publik -> localRoot, privat -> privateRoot 0700).
	if isSeeker {
		if targetPath, dirPerm, ok := s.resolveMirrorPath(cleanKey); ok {
			if mkErr := os.MkdirAll(filepath.Dir(targetPath), dirPerm); mkErr == nil {
				filePerm := os.FileMode(0644)
				if dirPerm == 0700 {
					filePerm = 0600
				}
				if out, crErr := os.OpenFile(targetPath, os.O_WRONLY|os.O_CREATE|os.O_TRUNC, filePerm); crErr == nil {
					if _, skErr := seeker.Seek(0, io.SeekStart); skErr == nil {
						_, _ = io.Copy(out, seeker)
						_ = out.Close()
						log.Warn().Err(lastErr).Str("key", cleanKey).Msg("Cloud storage unavailable; saved to local storage mirror successfully")
						return s.GetURL(cleanKey), nil
					}
					_ = out.Close()
				}
			}
		}
	}

	return "", fmt.Errorf("failed to upload object to S3 after retries: %w", lastErr)
}

func (s *S3StorageService) Delete(ctx context.Context, key string) error {
	if s == nil {
		return errors.New("s3 storage service unavailable")
	}
	cleanKey := strings.TrimLeft(filepath.ToSlash(key), "/")
	if targetPath, _, ok := s.resolveMirrorPath(cleanKey); ok {
		_ = os.Remove(targetPath)
		_ = os.Remove(targetPath + ".fiber.gz")
	}
	if s.client == nil {
		return errors.New("s3 client unavailable")
	}
	err := s.client.RemoveObject(ctx, s.bucket, cleanKey, minio.RemoveObjectOptions{})
	if err != nil {
		return fmt.Errorf("failed to delete S3 object: %w", err)
	}
	return nil
}

func (s *S3StorageService) ListObjects(ctx context.Context, prefix string) ([]StoredObjectInfo, error) {
	if s == nil || s.client == nil {
		return nil, errors.New("s3 client unavailable")
	}
	cleanPrefix := strings.TrimLeft(filepath.ToSlash(strings.TrimSpace(prefix)), "/")
	if cleanPrefix == "" {
		return nil, fmt.Errorf("refusing to list empty prefix from S3 bucket")
	}

	opts := minio.ListObjectsOptions{
		Prefix:    cleanPrefix,
		Recursive: true,
	}
	var objects []StoredObjectInfo
	for obj := range s.client.ListObjects(ctx, s.bucket, opts) {
		if obj.Err != nil {
			return nil, fmt.Errorf("failed to list S3 objects under %q: %w", cleanPrefix, obj.Err)
		}
		objKey := strings.TrimLeft(filepath.ToSlash(obj.Key), "/")
		if objKey == "" || (strings.HasSuffix(objKey, "/") && obj.Size == 0) {
			continue
		}
		objects = append(objects, StoredObjectInfo{
			Key:          objKey,
			Size:         obj.Size,
			LastModified: obj.LastModified,
		})
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	return objects, nil
}

// normalizeSafeS3DeletePrefix validates a prefix before bulk S3/mirror deletion.
// Rejects empty strings, traversal segments, and bare root namespaces ("stores",
// "private"), and always appends a trailing "/" so "stores/7" never matches "stores/70/".
func normalizeSafeS3DeletePrefix(prefix string) (string, error) {
	raw := strings.TrimSpace(prefix)
	if raw == "" {
		return "", fmt.Errorf("refusing to delete empty prefix from S3 bucket")
	}
	normalized := strings.ReplaceAll(raw, `\`, "/")
	normalized = strings.TrimLeft(normalized, "/")
	if normalized == "" || strings.Contains(normalized, ":") {
		return "", fmt.Errorf("invalid S3 delete prefix: %q", prefix)
	}
	trimmed := strings.TrimRight(normalized, "/")
	if trimmed == "" {
		return "", fmt.Errorf("refusing to delete root prefix from S3 bucket")
	}
	segments := strings.Split(trimmed, "/")
	for _, seg := range segments {
		if seg == "" || seg == "." || seg == ".." {
			return "", fmt.Errorf("invalid traversal segment in S3 delete prefix: %q", prefix)
		}
	}
	switch strings.ToLower(trimmed) {
	case "stores", "private", "private/stores", "support", "private/support", "branding", "public":
		return "", fmt.Errorf("refusing to delete bare root namespace prefix: %q", prefix)
	}
	return trimmed + "/", nil
}

func (s *S3StorageService) DeletePrefix(ctx context.Context, prefix string) error {
	if s == nil {
		return errors.New("s3 storage service unavailable")
	}
	cleanPrefix, err := normalizeSafeS3DeletePrefix(prefix)
	if err != nil {
		return err
	}

	// Mirror cleanup: remove local mirror directory if configured and contained within root.
	if mirrorDir, _, ok := s.resolveMirrorPath(strings.TrimSuffix(cleanPrefix, "/")); ok {
		if rmErr := os.RemoveAll(mirrorDir); rmErr != nil && !os.IsNotExist(rmErr) {
			log.Warn().Err(rmErr).Str("prefix", cleanPrefix).Str("mirror_dir", mirrorDir).Msg("S3 DeletePrefix: failed to clean local mirror directory")
		}
	}

	if s.client == nil {
		return fmt.Errorf("s3 client unavailable")
	}

	opts := minio.ListObjectsOptions{
		Prefix:    cleanPrefix,
		Recursive: true,
	}

	listCtx, stopList := context.WithCancel(ctx)
	defer stopList()
	listDone := make(chan error, 1)
	objectsCh := make(chan minio.ObjectInfo)
	go func() {
		defer close(objectsCh)
		defer func() {
			if r := recover(); r != nil {
				select {
				case listDone <- fmt.Errorf("s3 listObjects panic: %v", r):
				default:
				}
			}
		}()
		for obj := range s.client.ListObjects(listCtx, s.bucket, opts) {
			if obj.Err != nil {
				listDone <- obj.Err
				return
			}
			select {
			case objectsCh <- obj:
			case <-listCtx.Done():
				listDone <- listCtx.Err()
				return
			}
		}
		listDone <- nil
	}()
	var deleteErr error
	for failure := range s.client.RemoveObjects(ctx, s.bucket, objectsCh, minio.RemoveObjectsOptions{}) {
		if failure.Err != nil {
			deleteErr = errors.Join(deleteErr, failure.Err)
		}
	}
	stopList()
	return errors.Join(deleteErr, <-listDone, ctx.Err())
}

func (s *S3StorageService) GetURL(key string) string {
	if s == nil {
		return ""
	}
	cleanKey := strings.TrimLeft(filepath.ToSlash(key), "/")
	// Object privat tidak punya URL publik (lihat PrivateKeyPrefix). Bucket
	// policy S3 wajib menolak pembacaan anonim pada prefix "private/".
	if IsPrivateKey(cleanKey) {
		return ""
	}
	return fmt.Sprintf("%s/%s", s.publicBaseURL, cleanKey)
}

func (s *S3StorageService) GetDriverName() string {
	return "s3"
}

func (s *S3StorageService) Get(ctx context.Context, key string) (io.ReadCloser, string, int64, error) {
	if s == nil || s.client == nil {
		return nil, "", 0, errors.New("s3 client unavailable")
	}
	cleanKey := strings.TrimLeft(filepath.ToSlash(key), "/")
	if cleanKey == "" {
		return nil, "", 0, fmt.Errorf("empty storage key")
	}

	obj, err := s.client.GetObject(ctx, s.bucket, cleanKey, minio.GetObjectOptions{})
	if err != nil {
		return nil, "", 0, fmt.Errorf("failed to get s3 object: %w", err)
	}

	info, err := obj.Stat()
	if err != nil {
		_ = obj.Close()
		return nil, "", 0, fmt.Errorf("failed to stat s3 object: %w", err)
	}

	contentType := info.ContentType
	if contentType == "" || contentType == "application/octet-stream" {
		ext := strings.ToLower(filepath.Ext(cleanKey))
		contentType = mimeByExtension(ext)
	}

	return obj, contentType, info.Size, nil
}

func (s *S3StorageService) GetPresignedURL(ctx context.Context, key string, expiry time.Duration) (string, error) {
	if s == nil || s.client == nil {
		return "", errors.New("s3 client unavailable")
	}
	cleanKey := strings.TrimLeft(filepath.ToSlash(key), "/")
	if cleanKey == "" {
		return "", fmt.Errorf("empty storage key")
	}
	presignedURL, err := s.client.PresignedGetObject(ctx, s.bucket, cleanKey, expiry, nil)
	if err != nil {
		return "", fmt.Errorf("failed to generate presigned URL: %w", err)
	}
	return presignedURL.String(), nil
}

func mimeByExtension(ext string) string {
	switch strings.ToLower(ext) {
	case ".jpg", ".jpeg":
		return "image/jpeg"
	case ".png":
		return "image/png"
	case ".webp":
		return "image/webp"
	case ".gif":
		return "image/gif"
	case ".svg":
		return "image/svg+xml"
	case ".pdf":
		return "application/pdf"
	case ".mp4":
		return "video/mp4"
	case ".webm":
		return "video/webm"
	case ".json":
		return "application/json"
	case ".csv":
		return "text/csv"
	case ".txt":
		return "text/plain"
	default:
		return "application/octet-stream"
	}
}

// NewStorageService is the factory function that creates the appropriate storage driver based on configuration.
func NewStorageService(cfg *config.Config) (StorageService, error) {
	if cfg == nil {
		return nil, errors.New("storage configuration unavailable")
	}
	switch strings.ToLower(cfg.StorageDriver) {
	case "s3", "minio", "r2":
		log.Info().Str("driver", "s3").Str("bucket", cfg.S3Bucket).Str("endpoint", cfg.S3Endpoint).Msg("Initializing S3 / Cloud Object Storage driver")
		return NewS3StorageService(cfg)
	default:
		log.Info().Str("driver", "local").Str("root", cfg.StorageLocalRoot).Str("public_url", cfg.StoragePublicURL).Msg("Initializing Local Disk Storage driver")
		return NewLocalStorageService(cfg), nil
	}
}
