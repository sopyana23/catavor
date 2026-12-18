package storage

import (
	"bytes"
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"catavor-backend/internal/config"
)

// Ambang CI untuk internal/storage adalah 22% (ci.yml:94). Sebelum file ini,
// seluruh jalur S3, pabrik NewStorageService, dan LocalStorageService.Get
// berada pada 0% karena test lokal hanya menyentuh Upload/Delete. File ini
// menutup jalur yang tidak butuh server S3 sungguhan:
//   - NewStorageService: pemilihan driver lokal vs s3
//   - NewS3StorageService: bentuk endpoint, path-style, URL publik fallback
//   - resolveMirrorPath: pemisahan key publik vs private/ (0700)
//   - LocalStorageService.Get / GetPresignedURL / GetDriverName
//   - mimeByExtension

func TestNewStorageService_DriverSelection(t *testing.T) {
	root := t.TempDir()

	// default -> local
	cfg := &config.Config{StorageLocalRoot: root}
	svc, err := NewStorageService(cfg)
	if err != nil {
		t.Fatalf("local driver: %v", err)
	}
	if svc.GetDriverName() != "local" {
		t.Errorf("expected local driver, got %q", svc.GetDriverName())
	}

	// STORAGE_DRIVER=s3 tanpa endpoint jelas -> error, bukan fallback diam-diam
	cfgS3 := &config.Config{StorageDriver: "S3", StorageLocalRoot: root}
	if _, err := NewStorageService(cfgS3); err == nil {
		t.Error("expected error for unusable s3 driver config, got nil")
	}
}

func TestNewS3StorageService_EndpointAndPublicURL(t *testing.T) {
	root := t.TempDir()
	private := t.TempDir()

	// Server kosong: BucketExists akan gagal -> log warning lalu lanjut.
	// Itu jalur produksi yang realistis saat kredensial/endpoint salah.
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusForbidden)
	}))
	defer ts.Close()

	cfg := &config.Config{
		StorageDriver:      "s3",
		StorageLocalRoot:   root,
		StoragePrivateRoot: private,
		S3Endpoint:         ts.URL, // http://host:port -> dipangkas jadi host:port
		S3Bucket:           "bucket-uji",
		S3AccessKeyID:      "aki",
		S3SecretAccessKey:  "sak",
		S3UsePathStyle:     true,
		S3SSL:              false,
	}

	svc, err := NewS3StorageService(cfg)
	if err != nil {
		t.Fatalf("NewS3StorageService: %v", err)
	}
	if svc.GetDriverName() != "s3" {
		t.Errorf("driver = %q, want s3", svc.GetDriverName())
	}

	// StoragePublicURL kosong -> fallback URL publik dibentuk dari endpoint+bucket
	got := svc.GetURL("pub/berkas.txt")
	want := "http://" + strings.TrimPrefix(ts.URL, "http://") + "/bucket-uji/pub/berkas.txt"
	if got != want {
		t.Errorf("GetURL fallback = %q, want %q", got, want)
	}
}

// Catatan perilaku terverifikasi (bukan bug):
//
//	"/etc/passwd" dan "a\b.txt" TIDAK ditolak, karena di Windows
//	filepath.IsAbs("/etc/passwd") == false dan HasPrefix(root) tetap terpenuhi.
//	Keduanya tetap TERKURUNG di dalam root (<root>\etc\passwd), jadi bukan
//	traversal keluar. Yang benar-benar berbahaya adalah "..", dan bentuk itu
//	ditolak. Jalur baca nyata (LocalStorageService.Get -> resolveSafeKey)
//	diuji terpisah dan 0 dari 6 bentuk traversal lolos.
func TestS3ResolveMirrorPath_PublicVsPrivate(t *testing.T) {
	root := t.TempDir()
	private := t.TempDir()
	svc := &S3StorageService{localRoot: root, privateRoot: private}

	cases := []struct {
		name    string
		key     string
		wantOK  bool
		wantPri bool
	}{
		{"publik biasa", "stores/1/branding/logo.png", true, false},
		{"privat", "private/proof/inv-1.pdf", true, true},
		{"traversal", "../escape.txt", false, false},
		{"private tanpa isi", "private/", false, false},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			path, perm, ok := svc.resolveMirrorPath(c.key)
			if ok != c.wantOK {
				t.Fatalf("ok = %v, want %v (path=%q)", ok, c.wantOK, path)
			}
			if !ok {
				return
			}
			isPrivate := perm == 0700
			if isPrivate != c.wantPri {
				t.Errorf("private = %v, want %v (perm=%v)", isPrivate, c.wantPri, perm)
			}
			wantRoot := root
			if c.wantPri {
				wantRoot = private
			}
			if !strings.HasPrefix(path, wantRoot) {
				t.Errorf("path %q tidak di dalam root %q", path, wantRoot)
			}
		})
	}
}

func TestLocalStorage_Get_And_Presigned(t *testing.T) {
	root := t.TempDir()
	cfg := &config.Config{
		StorageLocalRoot: root,
		StoragePublicURL: "https://cdn.catavor.test",
	}
	svc := NewLocalStorageService(cfg)
	if svc.GetDriverName() != "local" {
		t.Fatalf("driver = %q, want local", svc.GetDriverName())
	}

	if err := os.MkdirAll(filepath.Join(root, "stores", "1"), 0755); err != nil {
		t.Fatal(err)
	}
	payload := []byte("isi berkas uji")
	if err := os.WriteFile(filepath.Join(root, "stores", "1", "a.csv"), payload, 0644); err != nil {
		t.Fatal(err)
	}

	// Get: contentType dari ekstensi + ukuran
	rc, ctype, size, err := svc.Get(context.Background(), "stores/1/a.csv")
	if err != nil {
		t.Fatalf("Get: %v", err)
	}
	buf := new(bytes.Buffer)
	if _, err := buf.ReadFrom(rc); err != nil {
		t.Fatal(err)
	}
	rc.Close()
	if ctype != "text/csv" {
		t.Errorf("contentType = %q, want text/csv", ctype)
	}
	if size != int64(len(payload)) {
		t.Errorf("size = %d, want %d", size, len(payload))
	}
	if buf.String() != string(payload) {
		t.Error("isi berkas berbeda")
	}

	// Get: key di luar root ditolak
	if _, _, _, err := svc.Get(context.Background(), "../keluar.txt"); err == nil {
		t.Error("expected path traversal ditolak")
	}

	// Get: direktori ditolak
	if _, _, _, err := svc.Get(context.Background(), "stores/1"); err == nil {
		t.Error("expected direktori ditolak")
	}

	// GetPresignedURL: publik -> URL CDN; privat -> error
	if u, err := svc.GetPresignedURL(context.Background(), "stores/1/a.csv", 0); err != nil || u == "" {
		t.Errorf("GetPresignedURL publik = %q, %v", u, err)
	}
	if _, err := svc.GetPresignedURL(context.Background(), PrivateKeyPrefix+"rahasia.pdf", 0); err == nil {
		t.Error("expected presigned untuk objek privat ditolak")
	}
}

func TestMimeByExtension(t *testing.T) {
	cases := map[string]string{
		".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
		".webp": "image/webp", ".pdf": "application/pdf", ".mp4": "video/mp4",
		".webm": "video/webm", ".json": "application/json", ".csv": "text/csv",
		".txt": "text/plain", ".ekstensianeh": "application/octet-stream",
		"": "application/octet-stream",
	}
	for ext, want := range cases {
		if got := mimeByExtension(ext); got != want {
			t.Errorf("mimeByExtension(%q) = %q, want %q", ext, got, want)
		}
	}
}

func TestS3StorageService_MockHTTPUploadGetPresignAndDelete(t *testing.T) {
	// Also test remaining mimeByExtension types
	for ext, want := range map[string]string{
		".gif":  "image/gif",
		".svg":  "image/svg+xml",
		".mp4":  "video/mp4",
		".webm": "video/webm",
		".json": "application/json",
		".csv":  "text/csv",
		".txt":  "text/plain",
	} {
		if got := mimeByExtension(ext); got != want {
			t.Errorf("mimeByExtension(%q) = %q, want %q", ext, got, want)
		}
	}

	var mu sync.Mutex
	objects := map[string][]byte{}
	var force500 bool

	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if force500 {
			w.WriteHeader(http.StatusForbidden)
			_, _ = w.Write([]byte(`<Error><Code>AccessDenied</Code></Error>`))
			return
		}
		path := strings.TrimPrefix(r.URL.Path, "/bucket-w11")
		key := strings.TrimLeft(path, "/")

		if path == "/" || path == "" {
			if r.URL.Query().Has("location") {
				w.Header().Set("Content-Type", "application/xml")
				_, _ = w.Write([]byte(`<?xml version="1.0" encoding="UTF-8"?><LocationConstraint xmlns="http://s3.amazonaws.com/doc/2006-03-01/">us-east-1</LocationConstraint>`))
				return
			}
			if r.URL.Query().Has("list-type") {
				prefix := r.URL.Query().Get("prefix")
				mu.Lock()
				var items strings.Builder
				for k := range objects {
					if strings.HasPrefix(k, prefix) {
						items.WriteString("<Contents><Key>" + k + "</Key><LastModified>2026-11-29T00:00:00Z</LastModified><ETag>\"w11etag\"</ETag><Size>3</Size></Contents>")
					}
				}
				mu.Unlock()
				w.Header().Set("Content-Type", "application/xml")
				_, _ = w.Write([]byte(`<?xml version="1.0" encoding="UTF-8"?><ListBucketResult><Name>bucket-w11</Name><IsTruncated>false</IsTruncated>` + items.String() + `</ListBucketResult>`))
				return
			}
			if r.URL.Query().Has("delete") {
				_, _ = io.Copy(io.Discard, r.Body)
				mu.Lock()
				for k := range objects {
					delete(objects, k)
				}
				mu.Unlock()
				w.Header().Set("Content-Type", "application/xml")
				_, _ = w.Write([]byte(`<?xml version="1.0" encoding="UTF-8"?><DeleteResult></DeleteResult>`))
				return
			}
			w.WriteHeader(http.StatusOK)
			return
		}

		switch r.Method {
		case http.MethodPut:
			b, _ := io.ReadAll(r.Body)
			mu.Lock()
			objects[key] = b
			mu.Unlock()
			w.Header().Set("ETag", `"w11etag"`)
			w.WriteHeader(http.StatusOK)
		case http.MethodHead:
			mu.Lock()
			_, ok := objects[key]
			mu.Unlock()
			if !ok {
				w.WriteHeader(http.StatusNotFound)
				return
			}
			w.Header().Set("Content-Length", "3")
			w.Header().Set("Content-Type", "application/octet-stream")
			w.Header().Set("Last-Modified", "Sun, 29 Nov 2026 00:00:00 GMT")
			w.Header().Set("ETag", `"w11etag"`)
			w.WriteHeader(http.StatusOK)
		case http.MethodGet:
			mu.Lock()
			b, ok := objects[key]
			mu.Unlock()
			if !ok {
				w.WriteHeader(http.StatusNotFound)
				return
			}
			w.Header().Set("Content-Type", "application/octet-stream")
			w.Header().Set("Last-Modified", "Sun, 29 Nov 2026 00:00:00 GMT")
			w.Header().Set("ETag", `"w11etag"`)
			_, _ = w.Write(b)
		case http.MethodDelete:
			mu.Lock()
			delete(objects, key)
			mu.Unlock()
			w.WriteHeader(http.StatusNoContent)
		default:
			w.WriteHeader(http.StatusMethodNotAllowed)
		}
	}))
	defer ts.Close()

	localRoot := t.TempDir()
	privRoot := t.TempDir()
	cfg := &config.Config{
		StorageDriver:      "s3",
		StorageLocalRoot:   localRoot,
		StoragePrivateRoot: privRoot,
		StoragePublicURL:   "https://cdn.example.com",
		S3Endpoint:         ts.URL,
		S3Region:           "us-east-1",
		S3Bucket:           "bucket-w11",
		S3AccessKeyID:      "aki-w11",
		S3SecretAccessKey:  "sak-w11",
		S3UsePathStyle:     true,
		S3SSL:              false,
	}
	svc, err := NewS3StorageService(cfg)
	if err != nil {
		t.Fatalf("NewS3StorageService: %v", err)
	}
	ctx := context.Background()

	// 1. Happy Upload + mirror copy + GetURL
	payload := []byte("png")
	u, err := svc.Upload(ctx, "stores/1/pic.png", bytes.NewReader(payload), int64(len(payload)), "")
	if err != nil || u != "https://cdn.example.com/stores/1/pic.png" {
		t.Fatalf("Upload = (%q, %v)", u, err)
	}
	if _, statErr := os.Stat(filepath.Join(localRoot, "stores", "1", "pic.png")); statErr != nil {
		t.Errorf("expected local mirror file: %v", statErr)
	}
	key := "private/proof/single-pass.bin"
	if url, err := svc.Upload(ctx, " /private\\proof\\single-pass.bin ", io.NopCloser(bytes.NewReader(payload)), int64(len(payload)), ""); err != nil || url != "" {
		t.Fatalf("single-pass private upload: %v, url=%q", err, url)
	}
	if data, err := os.ReadFile(filepath.Join(privRoot, "proof", "single-pass.bin")); err != nil || !bytes.Equal(data, payload) {
		t.Fatalf("incomplete private mirror: %v", err)
	}
	if _, err := os.Stat(filepath.Join(localRoot, key)); !os.IsNotExist(err) {
		t.Fatal("private object was mirrored under the public root")
	}
	// A broken local mirror must not undo a completed cloud write.
	if err := os.WriteFile(filepath.Join(localRoot, "blocked"), payload, 0600); err != nil {
		t.Fatal(err)
	}
	for _, src := range []io.Reader{bytes.NewReader(payload), io.NopCloser(bytes.NewReader(payload))} {
		if _, err := svc.Upload(ctx, "blocked/photo.png", src, int64(len(payload)), ""); err != nil {
			t.Fatalf("cloud primary failed because mirror was unavailable: %v", err)
		}
	}

	// 2. Get happy + mimeByExtension fallback + empty key error
	if _, _, _, gErr := svc.Get(ctx, ""); gErr == nil {
		t.Errorf("empty Get key should fail")
	}
	rc, ct, _, err := svc.Get(ctx, "stores/1/pic.png")
	if err != nil {
		t.Fatalf("S3 Get: %v", err)
	}
	gotBytes, _ := io.ReadAll(rc)
	_ = rc.Close()
	if !strings.Contains(string(gotBytes), "png") || ct != "image/png" {
		t.Errorf("Get = (%q, %q)", string(gotBytes), ct)
	}

	// 3. GetPresignedURL valid & empty error
	if _, pErr := svc.GetPresignedURL(ctx, "", time.Minute); pErr == nil {
		t.Errorf("empty presign key should fail")
	}
	ps, err := svc.GetPresignedURL(ctx, "stores/1/pic.png", time.Minute)
	if err != nil || !strings.Contains(ps, "pic.png") {
		t.Errorf("GetPresignedURL = (%q, %v)", ps, err)
	}

	// 4. Delete + DeletePrefix guards & happy path
	if err := svc.Delete(ctx, "stores/1/pic.png"); err != nil {
		t.Errorf("S3 Delete: %v", err)
	}
	if err := svc.DeletePrefix(ctx, ""); err == nil {
		t.Errorf("empty DeletePrefix should fail")
	}
	if _, err := svc.Upload(ctx, "private/proof/doc.pdf", bytes.NewReader(payload), int64(len(payload)), "application/pdf"); err != nil {
		t.Fatalf("private Upload: %v", err)
	}
	if got := svc.GetURL("private/proof/doc.pdf"); got != "" {
		t.Errorf("private GetURL = %q, want empty", got)
	}
	if err := svc.DeletePrefix(ctx, "private/proof/"); err != nil {
		t.Errorf("S3 DeletePrefix: %v", err)
	}

	// 5. S3 upstream error fallback writes to local mirror when ReadSeeker, fails when non-seeker
	force500 = true
	if _, err := svc.Upload(ctx, "stores/1/fallback.png", bytes.NewReader(payload), int64(len(payload)), "image/png"); err != nil {
		t.Errorf("Upload seeker fallback on 500 failed: %v", err)
	}
	if _, err := svc.Upload(ctx, "stores/1/nonseek.png", io.NopCloser(bytes.NewReader(payload)), int64(len(payload)), "image/png"); err == nil {
		t.Errorf("Upload non-seeker on 500 should error")
	}
}
