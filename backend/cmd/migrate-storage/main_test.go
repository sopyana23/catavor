package main

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"

	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"
)

func TestApprovedScope(t *testing.T) {
	e := entry{Key: "stores/9/products/item.webp", Bytes: 5, SHA256: digest([]byte("photo"))}
	line, _ := json.Marshal(e)
	if items, err := approved(bytes.NewReader(line), false); err != nil || len(items) != 1 {
		t.Fatal(err)
	}
	if _, err := approved(strings.NewReader(string(line)+"\n"+string(line)), false); err == nil {
		t.Fatal("duplicate")
	}
	for _, prefix := range []string{`"key":"other",`, `"Key":"other",`, `"unused":0,`} {
		if _, err := approved(strings.NewReader("{"+prefix+string(line[1:])), false); err == nil {
			t.Fatal("ambiguous inventory accepted")
		}
	}
	for _, part := range []string{"ad_proofs", "AD_PROOFS", "Billing", "PRIVATE", "Support"} {
		e.Key = "stores/9/" + part + "/file.webp"
		line, _ = json.Marshal(e)
		if _, err := approved(bytes.NewReader(line), false); err == nil {
			t.Fatalf("public upload accepted private segment %s", part)
		}
		e.Key = "private/" + e.Key
		line, _ = json.Marshal(e)
		if _, err := approved(bytes.NewReader(line), true); err != nil {
			t.Fatal(err)
		}
	}
	for _, k := range []string{"private/stores/9/billing/x", "stores/9/billing/x", "/stores/x", "../x", "x/./z", "a\\b", "a/%2e%2e/x", "stores/.catavor-upload-1", "x.fiber.gz", "index.html", ""} {
		e.Key = k
		line, _ = json.Marshal(e)
		if _, err := approved(bytes.NewReader(line), false); err == nil {
			t.Fatal("unsafe entry accepted")
		}
	}
	e.Key = "private/stores/9/billing/x"
	line, _ = json.Marshal(e)
	if _, err := approved(bytes.NewReader(line), true); err != nil {
		t.Fatal(err)
	}
	if _, err := approved(strings.NewReader("{}"), true); err == nil {
		t.Fatal("empty row")
	}
}

func TestSyncOnlyCreatesMissingAndVerifies(t *testing.T) {
	for _, mode := range []string{"missing", "matching", "conflict", "forbidden", "empty404", "NoSuchBucket", "unknown",
		"duplicate", "trailing", "oversized", "concurrent", "readback", "wrong-source", "link"} {
		t.Run(mode, func(t *testing.T) {
			src := []byte("photo")
			e := entry{Key: "item.webp", Bytes: int64(len(src)), SHA256: digest(src)}
			dir := t.TempDir()
			path := filepath.Join(dir, e.Key)
			if mode == "link" {
				if err := os.Symlink("other", path); err != nil {
					t.Fatal(err)
				}
				path = filepath.Join(dir, "other")
			}
			if err := os.WriteFile(path, src, 0600); err != nil {
				t.Fatal(err)
			}
			root, err := os.OpenRoot(dir)
			if err != nil {
				t.Fatal(err)
			}
			defer root.Close()
			if mode == "wrong-source" {
				e.SHA256 = digest([]byte("other"))
			}
			var mu sync.Mutex
			var data []byte
			writes := 0
			if mode == "matching" {
				data = src
			}
			if mode == "conflict" {
				data = []byte("prior")
			}
			srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				mu.Lock()
				defer mu.Unlock()
				fail := func(n int, code string) {
					w.Header().Set("Content-Type", "application/xml")
					w.WriteHeader(n)
					_, _ = io.WriteString(w, "<Error><Code>"+code+"</Code></Error>")
				}
				if r.URL.Path != "/lab-bucket/item.webp" {
					t.Error("unexpected path")
					fail(403, "AccessDenied")
					return
				}
				switch r.Method {
				case "GET":
					switch mode {
					case "empty404":
						w.WriteHeader(http.StatusNotFound)
						return
					case "duplicate", "trailing", "oversized":
						w.WriteHeader(http.StatusNotFound)
						_, _ = io.WriteString(w, map[string]string{
							"duplicate": "<Error><Code>AccessDenied</Code><Code>NoSuchKey</Code></Error>",
							"trailing":  "<Error><Code>NoSuchKey</Code></Error><Error/>",
							"oversized": "<Error><Code>NoSuchKey</Code></Error>" + strings.Repeat(" ", 64<<10),
						}[mode])
						return
					case "NoSuchBucket", "unknown":
						fail(404, mode)
						return
					}
					if mode == "forbidden" {
						fail(403, "AccessDenied")
						return
					}
					if data == nil {
						fail(404, "NoSuchKey")
						return
					}
					w.Header().Set("ETag", "\"test\"")
					w.Header().Set("Last-Modified", "Wed, 10 Dec 2025 08:00:00 GMT")
					w.Header().Set("Content-Type", "image/webp")
					_, _ = w.Write(data)
				case "PUT":
					writes++
					if r.Header.Get("If-None-Match") != "*" || data != nil {
						t.Error("unconditional or repeated write")
						fail(412, "PreconditionFailed")
						return
					}
					if mode == "concurrent" {
						data = []byte("other")
						fail(412, "PreconditionFailed")
						return
					}
					data, _ = io.ReadAll(r.Body)
					if !bytes.Equal(data, src) {
						t.Errorf("unexpected payload size %d", len(data))
					}
					if mode == "readback" {
						data = []byte("other")
					}
					w.Header().Set("ETag", "\"test\"")
					w.WriteHeader(200)
				default:
					t.Error("unexpected API call")
					fail(403, "AccessDenied")
				}
			}))
			defer srv.Close()
			client, err := minio.NewCore(strings.TrimPrefix(srv.URL, "https://"), &minio.Options{Secure: true, MaxRetries: 1, Transport: strictGet{srv.Client().Transport}, Region: "auto", BucketLookup: minio.BucketLookupPath, Creds: credentials.NewStaticV4("test", "only-for-lab", "")})
			if err != nil {
				t.Fatal(err)
			}
			d := destination{client, "lab-bucket"}
			if mode == "missing" {
				status, err := d.syncOne(context.Background(), root, e, false)
				if err != nil || status != "missing" {
					t.Fatalf("dry run: %s %v", status, err)
				}
			}
			status, err := d.syncOne(context.Background(), root, e, true)
			if (err == nil) != (mode == "missing" || mode == "matching") {
				t.Fatalf("status=%s err=%v", status, err)
			}
			if mode == "missing" {
				if status != "created-and-verified" {
					t.Fatal(status)
				}
				if again, err := d.syncOne(context.Background(), root, e, true); err != nil || again != "matched" {
					t.Fatalf("retry: %s %v", again, err)
				}
			}
			mu.Lock()
			defer mu.Unlock()
			want := 0
			if mode == "missing" || mode == "readback" || mode == "concurrent" {
				want = 1
			}
			if writes != want {
				t.Errorf("PUT count %d want %d", writes, want)
			}
			if mode == "concurrent" && string(data) != "other" {
				t.Error("overwrote concurrent write")
			}
			b, err := os.ReadFile(path)
			if err != nil || !bytes.Equal(b, src) {
				t.Fatal("source changed")
			}
		})
	}
}

func TestMigrationChecksWholePlanBeforeWrite(t *testing.T) {
	dir := t.TempDir()
	manifest := filepath.Join(dir, "approved.jsonl")
	src := []byte("photo")
	var rows [][]byte
	for _, key := range []string{"one.webp", "two.webp"} {
		if err := os.WriteFile(filepath.Join(dir, key), src, 0600); err != nil {
			t.Fatal(err)
		}
		line, _ := json.Marshal(entry{Key: key, Bytes: int64(len(src)), SHA256: digest(src)})
		rows = append(rows, line)
	}
	if err := os.WriteFile(manifest, bytes.Join(rows, []byte("\n")), 0600); err != nil {
		t.Fatal(err)
	}
	var mu sync.Mutex
	var calls []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		calls = append(calls, r.Method+" "+r.URL.Path)
		if r.Method != "GET" {
			t.Error("unexpected write")
			w.WriteHeader(403)
			return
		}
		if r.URL.Path == "/lab-bucket/one.webp" {
			w.Header().Set("Content-Type", "application/xml")
			w.WriteHeader(404)
			_, _ = io.WriteString(w, "<Error><Code>NoSuchKey</Code></Error>")
			return
		}
		w.Header().Set("ETag", "\"existing\"")
		w.Header().Set("Last-Modified", "Wed, 10 Dec 2025 08:00:00 GMT")
		_, _ = io.WriteString(w, "prior")
	}))
	defer srv.Close()
	for k, v := range map[string]string{"STORAGE_LOCAL_ROOT": dir, "STORAGE_PRIVATE_ROOT": "", "S3_ENDPOINT": srv.URL, "S3_REGION": "auto", "S3_BUCKET": "lab-bucket", "S3_SSL": "false", "S3_USE_PATH_STYLE": "true", "S3_ACCESS_KEY_ID": "test", "S3_SECRET_ACCESS_KEY": "only-for-lab"} {
		t.Setenv(k, v)
	}
	if run(nil) == nil {
		t.Fatal("missing manifest accepted")
	}
	args := []string{"-approved", manifest}
	if run(append(args, "-private")) == nil {
		t.Fatal("published with wrong scope")
	}
	if run(append(args, "-apply")) == nil {
		t.Fatal("conflict accepted")
	}
	if err := os.WriteFile(manifest, rows[0], 0600); err != nil {
		t.Fatal(err)
	}
	if err := run(args); err != nil {
		t.Fatalf("dry run failed: %v", err)
	}
	t.Setenv("S3_ENDPOINT", "http://bucket.example.invalid")
	if run(args) == nil {
		t.Fatal("plaintext remote accepted")
	}
	mu.Lock()
	defer mu.Unlock()
	if strings.Join(calls, ";") != "GET /lab-bucket/one.webp;GET /lab-bucket/two.webp;GET /lab-bucket/one.webp" {
		t.Fatalf("unexpected sequence: %v", calls)
	}
}
