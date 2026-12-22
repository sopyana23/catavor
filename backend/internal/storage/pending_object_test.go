package storage

import (
	"context"
	"errors"
	"io"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestInterruptedObjectPreservesPreviousVersion(t *testing.T) {
	root := t.TempDir()
	local := &LocalStorageService{privateRoot: root}
	cloud := &S3StorageService{privateRoot: root}
	key := "private/tickets/proof.pdf"
	path := filepath.Join(root, "tickets", "proof.pdf")
	ctx := context.Background()
	if _, err := local.Upload(ctx, key, strings.NewReader("original"), 8, ""); err != nil {
		t.Fatal(err)
	}
	if runtime.GOOS != "windows" {
		for file, want := range map[string]os.FileMode{path: 0600, filepath.Dir(path): 0700} {
			if st, err := os.Stat(file); err != nil || st.Mode().Perm() != want {
				t.Fatalf("private mode, want %o: %v", want, err)
			}
		}
	}
	if err := os.WriteFile(path+".fiber.gz", []byte("cached"), 0600); err != nil {
		t.Fatal(err)
	}
	broken := io.MultiReader(strings.NewReader("part"), w8ErrReader{err: io.ErrUnexpectedEOF})
	if _, err := local.Upload(ctx, key, broken, 8, ""); !errors.Is(err, io.ErrUnexpectedEOF) {
		t.Fatalf("lost copy error: %v", err)
	}
	for _, svc := range []StorageService{local, cloud} {
		if _, err := svc.Upload(ctx, key, strings.NewReader("short"), 8, ""); err == nil {
			t.Fatal("incomplete upload reported success")
		}
	}
	if data, err := os.ReadFile(path); err != nil || string(data) != "original" {
		t.Fatalf("old object changed: %v", err)
	}
	if files, err := os.ReadDir(filepath.Dir(path)); err != nil || len(files) != 2 {
		t.Fatalf("unexpected temporary files: %v", err)
	}
	if _, err := cloud.Upload(ctx, key, strings.NewReader("complete"), 8, ""); err != nil {
		t.Fatal(err)
	}
	if data, err := os.ReadFile(path); err != nil || string(data) != "complete" {
		t.Fatalf("replacement failed: %v", err)
	}
	if _, err := os.Stat(path + ".fiber.gz"); !os.IsNotExist(err) {
		t.Fatal("stale compressed copy survived replacement")
	}
}

func TestUploadReservesBackupExclusions(t *testing.T) {
	for _, svc := range []StorageService{
		&LocalStorageService{localRoot: t.TempDir(), privateRoot: t.TempDir()},
		&S3StorageService{localRoot: t.TempDir(), privateRoot: t.TempDir()},
	} {
		for _, key := range []string{".catavor-upload-x", "stores/.catavor-upload-y/photo", "private/proof.fiber.gz"} {
			if _, err := svc.Upload(context.Background(), key, strings.NewReader("data"), 4, ""); err == nil {
				t.Fatalf("reserved key accepted by %T", svc)
			}
		}
	}
}

func TestMirrorDoesNotPublishPartialWrites(t *testing.T) {
	svc := &LocalStorageService{localRoot: t.TempDir()}
	obj, err := svc.beginObject("stores/2/item")
	if err != nil {
		t.Fatal(err)
	}
	defer obj.close()
	if files, err := svc.ListObjects(context.Background(), "stores/2"); err != nil || len(files) != 0 {
		t.Fatalf("pending file listed: %v", err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if err := obj.commit(ctx, 0); !errors.Is(err, context.Canceled) {
		t.Fatalf("canceled write: %v", err)
	}
	if err := obj.file.Close(); err != nil {
		t.Fatal(err)
	}
	mirror := &mirrorWriter{dest: obj.file}
	if n, err := io.Copy(io.Discard, io.TeeReader(strings.NewReader("primary"), mirror)); err != nil || n != 7 || mirror.err == nil {
		t.Fatalf("primary bytes=%d err=%v mirror error=%v", n, err, mirror.err)
	}
}
