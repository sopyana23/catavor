package storage

import (
	"context"
	"crypto/rand"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

// Keep incomplete writes away from the object used by readers and backups.
type pendingObject struct {
	root    *os.Root
	file    *os.File
	tmp     string
	target  string
	private bool
}

// Backups and listings reserve these names for temporary files and generated caches.
func validUploadKey(key string) bool {
	return fs.ValidPath(key) && key != "." && !strings.Contains(key, ":") &&
		!strings.Contains("/"+key, "/.catavor-upload-") && !strings.HasSuffix(key, ".fiber.gz")
}

func (s *LocalStorageService) beginObject(key string) (*pendingObject, error) {
	dir, rel, private := s.targetFor(key)
	target := filepath.FromSlash(rel)
	if dir == "" || !filepath.IsLocal(target) || !validUploadKey(rel) {
		return nil, errors.New("invalid storage destination")
	}
	dirMode := os.FileMode(0755)
	if private {
		dirMode = 0700
	}
	if err := os.MkdirAll(dir, dirMode); err != nil {
		return nil, err
	}
	root, err := os.OpenRoot(dir)
	if err != nil {
		return nil, err
	}
	parent := filepath.Dir(target)
	if err := root.MkdirAll(parent, dirMode); err != nil {
		root.Close()
		return nil, err
	}
	if info, err := root.Lstat(target); err == nil && !info.Mode().IsRegular() {
		root.Close()
		return nil, errors.New("storage target must be a regular file")
	} else if err != nil && !errors.Is(err, os.ErrNotExist) {
		root.Close()
		return nil, err
	}
	tmp := filepath.Join(parent, ".catavor-upload-"+rand.Text())
	file, err := root.OpenFile(tmp, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		root.Close()
		return nil, err
	}
	return &pendingObject{root: root, file: file, tmp: tmp, target: target, private: private}, nil
}

func (p *pendingObject) close() {
	if p.file != nil {
		_ = p.file.Close()
	}
	if p.tmp != "" {
		_ = p.root.Remove(p.tmp)
	}
	_ = p.root.Close()
}

func (p *pendingObject) commit(ctx context.Context, size int64) error {
	if ctx != nil && ctx.Err() != nil {
		return ctx.Err()
	}
	info, err := p.file.Stat()
	if err != nil {
		return err
	}
	if size >= 0 && info.Size() != size {
		return errors.New("stored object size mismatch")
	}
	if !p.private {
		if err := p.file.Chmod(0644); err != nil {
			return err
		}
	}
	if err := p.file.Sync(); err != nil {
		return err
	}
	err = p.file.Close()
	p.file = nil
	if err != nil {
		return err
	}
	if err := p.root.Rename(p.tmp, p.target); err != nil {
		return err
	}
	p.tmp = ""
	_ = p.root.Remove(p.target + ".fiber.gz")
	return nil
}
