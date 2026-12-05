package storage

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"catavor-backend/internal/config"
)

func TestNormalizeSafeS3DeletePrefix(t *testing.T) {
	// Valid tenant prefix gets enforced trailing slash so "stores/7" cannot touch "stores/70/"
	got, err := normalizeSafeS3DeletePrefix("stores/7")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if got != "stores/7/" {
		t.Fatalf("got %q, want %q", got, "stores/7/")
	}

	gotPriv, err := normalizeSafeS3DeletePrefix(`/private\support\ticket_99`)
	if err != nil {
		t.Fatalf("unexpected error for private prefix: %v", err)
	}
	if gotPriv != "private/support/ticket_99/" {
		t.Fatalf("got %q, want %q", gotPriv, "private/support/ticket_99/")
	}

	invalid := []string{
		"",
		"   ",
		"/",
		"stores",
		"stores/",
		"private",
		"private/stores",
		"support/",
		"stores/../other",
		"stores/./7",
		"C:/Windows/System32",
	}
	for _, bad := range invalid {
		if res, err := normalizeSafeS3DeletePrefix(bad); err == nil {
			t.Errorf("expected error for %q, got %q", bad, res)
		}
	}
}

func TestLocalStorageServiceUpload_RejectsTraversalAndSymlink(t *testing.T) {
	root := t.TempDir()
	priv := t.TempDir()
	svc := NewLocalStorageService(&config.Config{
		StorageLocalRoot:   root,
		StoragePrivateRoot: priv,
		StoragePublicURL:   "/storage",
	})

	// Normal upload succeeds
	url, err := svc.Upload(context.Background(), "stores/7/item.txt", bytes.NewBufferString("hello"), 5, "text/plain")
	if err != nil {
		t.Fatalf("normal upload failed: %v", err)
	}
	if !strings.HasSuffix(url, "/stores/7/item.txt") {
		t.Fatalf("unexpected url: %q", url)
	}

	// Traversal rejected
	if _, err := svc.Upload(context.Background(), "stores/7/../../escape.txt", bytes.NewBufferString("x"), 1, "text/plain"); err == nil {
		t.Fatal("expected traversal upload to fail")
	}

	// Symlink destination file rejected (skip gracefully if OS denies symlink creation without privilege)
	outside := filepath.Join(t.TempDir(), "outside.txt")
	_ = os.WriteFile(outside, []byte("secret"), 0o644)
	symPath := filepath.Join(root, "stores", "7", "link.txt")
	if symErr := os.Symlink(outside, symPath); symErr == nil {
		if _, err := svc.Upload(context.Background(), "stores/7/link.txt", bytes.NewBufferString("overwrite"), 9, "text/plain"); err == nil {
			t.Fatal("expected symlink overwrite to be rejected")
		}
	}
}
