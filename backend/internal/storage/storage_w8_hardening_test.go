package storage

import (
	"bytes"
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"catavor-backend/internal/config"
)

type w8ErrReader struct{ err error }

func (e w8ErrReader) Read(_ []byte) (int, error) { return 0, e.err }

type w8ErrSeeker struct {
	*bytes.Reader
	seekErr error
}

func (s *w8ErrSeeker) Seek(_ int64, _ int) (int64, error) { return 0, s.seekErr }

func TestW8_Storage_NilConfigAndNilReceiverGuards(t *testing.T) {
	localNil := NewLocalStorageService(nil)
	if localNil == nil {
		t.Fatal("NewLocalStorageService(nil) should return non-nil struct")
	}
	if _, err := localNil.Upload(context.Background(), "stores/1/a.txt", strings.NewReader("hi"), 2, "text/plain"); err == nil {
		t.Fatal("expected error uploading with empty local root")
	}

	if _, err := NewS3StorageService(nil); err == nil {
		t.Fatal("expected error from NewS3StorageService(nil)")
	}
	if _, err := NewStorageService(nil); err == nil {
		t.Fatal("expected error from NewStorageService(nil)")
	}

	var nilS3 *S3StorageService
	if _, _, ok := nilS3.resolveMirrorPath("stores/1/a.png"); ok {
		t.Fatal("nil S3 resolveMirrorPath must return false")
	}
	if _, err := nilS3.Upload(context.Background(), "stores/1/a.png", bytes.NewReader([]byte("x")), 1, ""); err == nil {
		t.Fatal("expected error from nil S3 Upload")
	}
	if err := nilS3.Delete(context.Background(), "stores/1/a.png"); err == nil {
		t.Fatal("expected error from nil S3 Delete")
	}
	if _, err := nilS3.ListObjects(context.Background(), "stores/1/"); err == nil {
		t.Fatal("expected error from nil S3 ListObjects")
	}
	if err := nilS3.DeletePrefix(context.Background(), "stores/1/"); err == nil {
		t.Fatal("expected error from nil S3 DeletePrefix")
	}
	if got := nilS3.GetURL("stores/1/a.png"); got != "" {
		t.Fatalf("expected empty URL from nil S3 GetURL, got %q", got)
	}
	if _, _, _, err := nilS3.Get(context.Background(), "stores/1/a.png"); err == nil {
		t.Fatal("expected error from nil S3 Get")
	}
	if _, err := nilS3.GetPresignedURL(context.Background(), "stores/1/a.png", time.Minute); err == nil {
		t.Fatal("expected error from nil S3 GetPresignedURL")
	}

	// Non-nil S3StorageService with nil client
	localRoot := t.TempDir()
	privateRoot := t.TempDir()
	s3NoClient := &S3StorageService{
		bucket:        "b",
		publicBaseURL: "https://cdn.example.test",
		localRoot:     localRoot,
		privateRoot:   privateRoot,
	}

	if _, err := s3NoClient.Upload(context.Background(), "stores/1/a.txt", nil, 0, ""); err == nil {
		t.Fatal("expected error from nil reader Upload")
	}

	// With io.ReadSeeker and configured local mirror, fallback succeeds even with nil S3 client
	u, err := s3NoClient.Upload(context.Background(), "stores/1/fallback.txt", bytes.NewReader([]byte("hello")), 5, "")
	if err != nil {
		t.Fatalf("expected mirror fallback to succeed, got %v", err)
	}
	if u != "https://cdn.example.test/stores/1/fallback.txt" {
		t.Fatalf("unexpected fallback URL %q", u)
	}

	// Private mirror fallback writes to privateRoot with 0700/0600 and returns empty public URL
	privURL, err := s3NoClient.Upload(context.Background(), "private/invoices/inv.pdf", bytes.NewReader([]byte("%PDF")), 4, "application/pdf")
	if err != nil || privURL != "" {
		t.Fatalf("expected private mirror fallback with empty public URL, got (%q, %v)", privURL, err)
	}
	if _, statErr := os.Stat(filepath.Join(privateRoot, "invoices", "inv.pdf")); statErr != nil {
		t.Fatalf("expected private mirror file on disk: %v", statErr)
	}

	// Non-seeker upload with nil client fails cleanly
	if _, err := s3NoClient.Upload(context.Background(), "stores/1/noseek.txt", bytes.NewBufferString("abc"), 3, "text/plain"); err == nil {
		t.Fatal("expected error for non-seeker upload with nil client")
	}

	// Delete removes local mirror and returns nil-client error
	mirrorFile := filepath.Join(localRoot, "stores", "1", "fallback.txt")
	_ = os.WriteFile(mirrorFile+".fiber.gz", []byte("gz"), 0644)
	if err := s3NoClient.Delete(context.Background(), "stores/1/fallback.txt"); err == nil {
		t.Fatal("expected s3 client unavailable on Delete")
	}
	if _, statErr := os.Stat(mirrorFile); !os.IsNotExist(statErr) {
		t.Fatalf("expected mirror file removed before returning error")
	}
	if _, err := s3NoClient.ListObjects(context.Background(), "stores/1/"); err == nil {
		t.Fatal("expected error from ListObjects with nil client")
	}
	if _, _, _, err := s3NoClient.Get(context.Background(), "stores/1/a.txt"); err == nil {
		t.Fatal("expected error from Get with nil client")
	}
	if _, err := s3NoClient.GetPresignedURL(context.Background(), "stores/1/a.txt", time.Minute); err == nil {
		t.Fatal("expected error from GetPresignedURL with nil client")
	}
}

func TestW8_LocalStorage_ListObjectsAndEdgeErrors(t *testing.T) {
	localRoot := t.TempDir()
	privateRoot := t.TempDir()
	svc := NewLocalStorageService(&config.Config{
		StorageLocalRoot:   localRoot,
		StoragePrivateRoot: privateRoot,
		StoragePublicURL:   "https://cdn.catavor.test/",
	})

	// ListObjects rejects traversal
	if _, err := svc.ListObjects(context.Background(), "../outside"); err == nil {
		t.Fatal("expected traversal rejection in ListObjects")
	}
	// Missing prefix returns empty slice, nil error
	empty, err := svc.ListObjects(context.Background(), "stores/999")
	if err != nil || len(empty) != 0 {
		t.Fatalf("expected empty list for non-existent prefix, got (%v, %v)", empty, err)
	}

	// Upload public + private files + .fiber.gz sidecar
	if _, err := svc.Upload(context.Background(), "stores/7/img.png", bytes.NewReader([]byte("pngdata")), 7, "image/png"); err != nil {
		t.Fatalf("public upload failed: %v", err)
	}
	if _, err := svc.Upload(context.Background(), "stores/7/sub/doc.pdf", bytes.NewReader([]byte("pdf")), 3, "application/pdf"); err != nil {
		t.Fatalf("nested upload failed: %v", err)
	}
	if err := os.WriteFile(filepath.Join(localRoot, "stores", "7", "img.png.fiber.gz"), []byte("gz"), 0644); err != nil {
		t.Fatalf("write fiber.gz failed: %v", err)
	}
	if privURL, err := svc.Upload(context.Background(), "private/support/t1/proof.jpg", bytes.NewReader([]byte("jpg")), 3, "image/jpeg"); err != nil || privURL != "" {
		t.Fatalf("private upload failed: url=%q err=%v", privURL, err)
	}

	pubObjs, err := svc.ListObjects(context.Background(), "stores/7")
	if err != nil {
		t.Fatalf("ListObjects public failed: %v", err)
	}
	if len(pubObjs) != 2 {
		t.Fatalf("expected 2 public objects (excluding .fiber.gz), got %d: %+v", len(pubObjs), pubObjs)
	}

	privObjs, err := svc.ListObjects(context.Background(), "private/support/t1")
	if err != nil {
		t.Fatalf("ListObjects private failed: %v", err)
	}
	if len(privObjs) != 1 || privObjs[0].Key != "private/support/t1/proof.jpg" {
		t.Fatalf("expected 1 private object with private/ prefix, got %+v", privObjs)
	}

	// Cancelled context stops walk cleanly
	cancelCtx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := svc.ListObjects(cancelCtx, "stores/7"); !errors.Is(err, context.Canceled) {
		t.Fatalf("expected context.Canceled from ListObjects, got %v", err)
	}

	// Upload edge cases: invalid key, failing reader
	if _, err := svc.Upload(context.Background(), "stores/7/../escape.txt", strings.NewReader("x"), 1, ""); err == nil {
		t.Fatal("expected error for traversal Upload key")
	}
	if _, err := svc.Upload(context.Background(), "stores/7/fail.txt", w8ErrReader{err: errors.New("boom")}, 1, ""); err == nil {
		t.Fatal("expected error for failing reader Upload")
	}

	// Get non-existent file returns error
	if _, _, _, err := svc.Get(context.Background(), "stores/7/missing.txt"); err == nil {
		t.Fatal("expected error from Get on missing file")
	}

	// Delete non-existent file inside root succeeds (idempotent)
	if err := svc.Delete(context.Background(), "stores/7/nonexistent.txt"); err != nil {
		t.Fatalf("expected idempotent Delete for missing file, got %v", err)
	}

	// DeletePrefix rejects traversal and empty/root
	if err := svc.DeletePrefix(context.Background(), "../escape"); err == nil {
		t.Fatal("expected DeletePrefix traversal rejection")
	}
	if err := svc.DeletePrefix(context.Background(), "/"); err == nil {
		t.Fatal("expected DeletePrefix root rejection")
	}
}

func TestW8_S3_NewBucketAutoCreateAndVirtualHostURL(t *testing.T) {
	var makeBucketStatus atomic.Int32
	makeBucketStatus.Store(http.StatusOK)

	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case http.MethodHead:
			w.WriteHeader(http.StatusNotFound)
		case http.MethodPut:
			w.WriteHeader(int(makeBucketStatus.Load()))
		default:
			w.WriteHeader(http.StatusOK)
		}
	}))
	defer ts.Close()

	// 1. Bucket missing -> MakeBucket succeeds
	svc1, err := NewS3StorageService(&config.Config{
		StorageDriver:      "s3",
		S3Endpoint:         ts.URL,
		S3Bucket:           "auto-bucket",
		S3AccessKeyID:      "ak",
		S3SecretAccessKey:  "sk",
		S3Region:           "us-east-1",
		S3UsePathStyle:     true,
		S3SSL:              false,
		StoragePrivateRoot: t.TempDir(),
	})
	if err != nil || svc1 == nil {
		t.Fatalf("NewS3StorageService auto-create failed: %v", err)
	}

	// 2. Bucket missing -> MakeBucket fails (still returns service with warning)
	makeBucketStatus.Store(http.StatusForbidden)
	svc2, err := NewS3StorageService(&config.Config{
		StorageDriver:     "s3",
		S3Endpoint:        ts.URL,
		S3Bucket:          "fail-bucket",
		S3AccessKeyID:     "ak",
		S3SecretAccessKey: "sk",
		S3Region:          "us-east-1",
		S3UsePathStyle:    true,
		S3SSL:             false,
	})
	if err != nil || svc2 == nil {
		t.Fatalf("NewS3StorageService MakeBucket warning path failed: %v", err)
	}

	// 3. SSL + virtual-host URL builder (no explicit StoragePublicURL)
	// Point to closed port so BucketExists quickly warns without hitting network
	svc3, err := NewS3StorageService(&config.Config{
		StorageDriver:     "s3",
		S3Endpoint:        "https://" + strings.TrimPrefix(ts.URL, "http://"),
		S3Bucket:          "vhost-bucket",
		S3AccessKeyID:     "ak",
		S3SecretAccessKey: "sk",
		S3Region:          "us-east-1",
		S3UsePathStyle:    false,
		S3SSL:             true,
	})
	if err != nil {
		t.Fatalf("NewS3StorageService vhost SSL failed: %v", err)
	}
	wantHost := "https://vhost-bucket." + strings.TrimPrefix(ts.URL, "http://") + "/stores/1/a.png"
	if got := svc3.GetURL("stores/1/a.png"); got != wantHost {
		t.Fatalf("expected vhost HTTPS URL %q, got %q", wantHost, got)
	}
}

func TestW8_S3_ListObjectsUploadRetriesDeletePrefixAndErrors(t *testing.T) {
	var mu sync.Mutex
	objects := map[string][]byte{
		"stores/42/a.png": []byte("png"),
		"stores/42/b.jpg": []byte("jpeg"),
	}
	var failPut atomic.Bool
	var failList atomic.Bool
	var failDelete atomic.Bool

	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path := strings.TrimPrefix(r.URL.Path, "/bucket-w8")
		key := strings.TrimLeft(path, "/")

		if path == "/" || path == "" {
			if r.URL.Query().Has("location") {
				w.Header().Set("Content-Type", "application/xml")
				_, _ = w.Write([]byte(`<?xml version="1.0" encoding="UTF-8"?><LocationConstraint xmlns="http://s3.amazonaws.com/doc/2006-03-01/">us-east-1</LocationConstraint>`))
				return
			}
			if r.URL.Query().Has("list-type") {
				if failList.Load() {
					w.WriteHeader(http.StatusForbidden)
					_, _ = w.Write([]byte(`<Error><Code>AccessDenied</Code></Error>`))
					return
				}
				prefix := r.URL.Query().Get("prefix")
				mu.Lock()
				var items strings.Builder
				// Include a zero-size folder marker to exercise skip branch
				items.WriteString("<Contents><Key>" + prefix + "</Key><LastModified>2026-12-01T00:00:00Z</LastModified><ETag>\"dir\"</ETag><Size>0</Size></Contents>")
				for k, b := range objects {
					if strings.HasPrefix(k, prefix) {
						items.WriteString("<Contents><Key>" + k + "</Key><LastModified>2026-12-01T00:00:00Z</LastModified><ETag>\"w8etag\"</ETag><Size>")
						items.WriteString(strings.Repeat("1", 0))
						_, _ = items.WriteString("4")
						_ = b
						items.WriteString("</Size></Contents>")
					}
				}
				mu.Unlock()
				w.Header().Set("Content-Type", "application/xml")
				_, _ = w.Write([]byte(`<?xml version="1.0" encoding="UTF-8"?><ListBucketResult><Name>bucket-w8</Name><IsTruncated>false</IsTruncated>` + items.String() + `</ListBucketResult>`))
				return
			}
			if r.URL.Query().Has("delete") {
				_, _ = io.Copy(io.Discard, r.Body)
				if failDelete.Load() {
					w.Header().Set("Content-Type", "application/xml")
					_, _ = w.Write([]byte(`<?xml version="1.0" encoding="UTF-8"?><DeleteResult><Error><Key>stores/42/a.png</Key><Code>AccessDenied</Code><Message>denied</Message></Error></DeleteResult>`))
					return
				}
				w.Header().Set("Content-Type", "application/xml")
				_, _ = w.Write([]byte(`<?xml version="1.0" encoding="UTF-8"?><DeleteResult></DeleteResult>`))
				return
			}
			w.WriteHeader(http.StatusOK)
			return
		}

		switch r.Method {
		case http.MethodPut:
			if failPut.Load() {
				w.WriteHeader(http.StatusForbidden)
				_, _ = w.Write([]byte(`<Error><Code>AccessDenied</Code></Error>`))
				return
			}
			b, _ := io.ReadAll(r.Body)
			mu.Lock()
			objects[key] = b
			mu.Unlock()
			w.Header().Set("ETag", `"w8etag"`)
			w.WriteHeader(http.StatusOK)
		case http.MethodHead, http.MethodGet:
			mu.Lock()
			b, ok := objects[key]
			mu.Unlock()
			if !ok {
				w.WriteHeader(http.StatusNotFound)
				return
			}
			w.Header().Set("Content-Type", "application/octet-stream")
			w.Header().Set("Last-Modified", "Tue, 01 Dec 2026 00:00:00 GMT")
			w.Header().Set("ETag", `"w8etag"`)
			w.WriteHeader(http.StatusOK)
			if r.Method == http.MethodGet {
				_, _ = w.Write(b)
			}
		case http.MethodDelete:
			if failDelete.Load() {
				w.WriteHeader(http.StatusForbidden)
				return
			}
			w.WriteHeader(http.StatusNoContent)
		default:
			w.WriteHeader(http.StatusOK)
		}
	}))
	defer ts.Close()

	localRoot := t.TempDir()
	privateRoot := t.TempDir()
	svc, err := NewS3StorageService(&config.Config{
		StorageDriver:      "s3",
		StorageLocalRoot:   localRoot,
		StoragePrivateRoot: privateRoot,
		StoragePublicURL:   "https://cdn.w8.test",
		S3Endpoint:         ts.URL,
		S3Bucket:           "bucket-w8",
		S3AccessKeyID:      "ak",
		S3SecretAccessKey:  "sk",
		S3Region:           "us-east-1",
		S3UsePathStyle:     true,
		S3SSL:              false,
	})
	if err != nil {
		t.Fatalf("NewS3StorageService: %v", err)
	}

	// ListObjects: empty prefix rejected
	if _, err := svc.ListObjects(context.Background(), " / "); err == nil {
		t.Fatal("expected error for empty ListObjects prefix")
	}
	// ListObjects: happy path skips zero-size folder marker
	listed, err := svc.ListObjects(context.Background(), "stores/42/")
	if err != nil {
		t.Fatalf("ListObjects failed: %v", err)
	}
	if len(listed) != 2 {
		t.Fatalf("expected 2 listed objects, got %d: %+v", len(listed), listed)
	}
	// ListObjects: server error
	failList.Store(true)
	if _, err := svc.ListObjects(context.Background(), "stores/42/"); err == nil {
		t.Fatal("expected error from ListObjects when S3 fails")
	}
	failList.Store(false)

	// Upload private key -> mirrors into privateRoot with 0600/0700 and returns empty public URL
	privURL, err := svc.Upload(context.Background(), "private/tickets/9/doc.pdf", bytes.NewReader([]byte("pdf")), 3, "")
	if err != nil || privURL != "" {
		t.Fatalf("private S3 upload failed: url=%q err=%v", privURL, err)
	}
	if _, err := os.Stat(filepath.Join(privateRoot, "tickets", "9", "doc.pdf")); err != nil {
		t.Fatalf("expected private mirror file after S3 upload: %v", err)
	}

	// Upload with seeker error fails immediately
	badSeek := &w8ErrSeeker{Reader: bytes.NewReader([]byte("abc")), seekErr: errors.New("seek fail")}
	if _, err := svc.Upload(context.Background(), "stores/42/badseek.txt", badSeek, 3, "text/plain"); err == nil {
		t.Fatal("expected seek error from Upload")
	}

	// Upload non-seeker when S3 fails breaks immediately on attempt 1
	failPut.Store(true)
	if _, err := svc.Upload(context.Background(), "stores/42/noseek.txt", io.NopCloser(strings.NewReader("abc")), 3, "text/plain"); err == nil {
		t.Fatal("expected error for non-seeker S3 upload failure")
	}

	// Upload seeker with cancelled context during failure returns ctx.Err()
	cancelCtx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := svc.Upload(cancelCtx, "stores/42/canceled.txt", bytes.NewReader([]byte("abc")), 3, "text/plain"); err == nil {
		t.Fatal("expected error on cancelled context upload")
	}
	failPut.Store(false)

	// Get & GetPresignedURL empty key + missing object errors
	if _, _, _, err := svc.Get(context.Background(), "/"); err == nil {
		t.Fatal("expected error from S3 Get with empty key")
	}
	if _, _, _, err := svc.Get(context.Background(), "stores/42/does-not-exist.png"); err == nil {
		t.Fatal("expected error from S3 Get on 404")
	}
	if _, err := svc.GetPresignedURL(context.Background(), "/", time.Minute); err == nil {
		t.Fatal("expected error from S3 GetPresignedURL with empty key")
	}

	// DeletePrefix rejects unsafe prefixes
	for _, bad := range []string{"", "/", "stores", "private", "private/stores", "stores/../x", "C:/stores/1", "stores//1"} {
		if err := svc.DeletePrefix(context.Background(), bad); err == nil {
			t.Fatalf("expected DeletePrefix(%q) to be rejected", bad)
		}
	}

	// DeletePrefix surfaces RemoveObjects error + ListObjects error
	failDelete.Store(true)
	if err := svc.DeletePrefix(context.Background(), "stores/42"); err == nil {
		t.Fatal("expected DeletePrefix to return RemoveObjects error")
	}
	failDelete.Store(false)

	failList.Store(true)
	if err := svc.DeletePrefix(context.Background(), "stores/42"); err == nil {
		t.Fatal("expected DeletePrefix to return ListObjects error")
	}
	failList.Store(false)
}
