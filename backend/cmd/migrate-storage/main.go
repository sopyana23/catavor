// Command migrate-storage copies only reviewed, missing objects to an existing bucket.
// It must never use the application's Upload path, which also writes to the source mirror.
package main

import (
	"bufio"
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"encoding/xml"
	"errors"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"

	"catavor-backend/internal/storage"

	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"
	"github.com/rs/zerolog/log"
)

type entry struct {
	Key    string `json:"key"`
	Bytes  int64  `json:"bytes"`
	SHA256 string `json:"sha256"`
}

// JSON struct decoding accepts repeated fields and case aliases. Approval requires exact names.
func parseEntry(line []byte) (entry, error) {
	var row entry
	fields := map[string]any{"key": &row.Key, "bytes": &row.Bytes, "sha256": &row.SHA256}
	dec := json.NewDecoder(bytes.NewReader(line))
	invalid := errors.New("invalid inventory row")
	if token, err := dec.Token(); err != nil || token != json.Delim('{') {
		return row, invalid
	}
	for dec.More() {
		token, err := dec.Token()
		name, ok := token.(string)
		if err != nil || !ok || fields[name] == nil || dec.Decode(fields[name]) != nil {
			return row, invalid
		}
		delete(fields, name)
	}
	if token, err := dec.Token(); err != nil || token != json.Delim('}') || len(fields) != 0 {
		return row, invalid
	}
	if _, err := dec.Token(); err != io.EOF {
		return row, invalid
	}
	return row, nil
}

func digest(data []byte) string {
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}

func approved(r io.Reader, private bool) ([]entry, error) {
	var items []entry
	seen := make(map[string]bool)
	lines := bufio.NewScanner(r)
	for lines.Scan() {
		item, err := parseEntry(lines.Bytes())
		if err != nil {
			return nil, err
		}
		key := item.Key
		sum, err := hex.DecodeString(item.SHA256)
		if err != nil || len(sum) != sha256.Size || hex.EncodeToString(sum) != item.SHA256 || item.Bytes <= 0 || item.Bytes > 12<<20 ||
			seen[key] || !fs.ValidPath(key) || strings.TrimSpace(key) != key ||
			strings.ContainsAny(key, "\\:?#%\x00") || strings.HasSuffix(key, ".fiber.gz") ||
			storage.IsPrivateKey(key) != private || (!private && storage.HasPrivateSegment(key)) {
			return nil, errors.New("invalid, duplicate or out-of-scope entry")
		}
		for _, part := range strings.Split(key, "/") {
			if strings.HasPrefix(part, ".") || strings.EqualFold(part, "index.html") {
				return nil, errors.New("reserved or private media path")
			}
		}
		seen[key] = true
		items = append(items, item)
	}
	if lines.Err() != nil || len(items) == 0 {
		return nil, errors.New("unreadable or empty inventory")
	}
	return items, nil
}

func (e entry) read(root *os.Root) ([]byte, error) {
	name := filepath.FromSlash(strings.TrimPrefix(e.Key, storage.PrivateKeyPrefix))
	for p := name; p != "."; p = filepath.Dir(p) {
		info, err := root.Lstat(p)
		if err != nil || info.Mode()&os.ModeSymlink != 0 || (p == name && (!info.Mode().IsRegular() || info.Size() != e.Bytes)) {
			return nil, errors.New("source unavailable or unsafe")
		}
	}
	file, err := root.Open(name)
	if err != nil {
		return nil, err
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, e.Bytes+1))
	if err != nil || int64(len(data)) != e.Bytes || digest(data) != e.SHA256 {
		return nil, errors.New("source checksum mismatch")
	}
	return data, nil
}

type destination struct {
	client *minio.Core
	bucket string
}

// The SDK can synthesize NoSuchKey for an empty 404 from an intermediary.
// Require the object store's explicit error before allowing a conditional PUT.
type strictGet struct{ http.RoundTripper }

func (t strictGet) RoundTrip(req *http.Request) (*http.Response, error) {
	resp, err := t.RoundTripper.RoundTrip(req)
	if err != nil || req.Method != http.MethodGet || resp.StatusCode != http.StatusNotFound {
		return resp, err
	}
	defer resp.Body.Close()
	const limit = 64 << 10
	data, err := io.ReadAll(io.LimitReader(resp.Body, limit+1))
	var storeError struct {
		XMLName xml.Name `xml:"Error"`
		Code    []string
	}
	dec := xml.NewDecoder(bytes.NewReader(data))
	if err != nil || len(data) > limit || dec.Decode(&storeError) != nil ||
		len(storeError.Code) != 1 || storeError.Code[0] != "NoSuchKey" ||
		len(bytes.TrimSpace(data[dec.InputOffset():])) != 0 {
		return nil, errors.New("unverified object-store 404")
	}
	resp.Body = io.NopCloser(bytes.NewReader(data))
	return resp, nil
}

// Only an explicit NoSuchKey is a missing object. A permission error is not evidence of absence.
func (d destination) matches(ctx context.Context, e entry) (bool, error) {
	body, info, _, err := d.client.GetObject(ctx, d.bucket, e.Key, minio.GetObjectOptions{})
	if err != nil {
		resp := minio.ToErrorResponse(err)
		if resp.Code == "NoSuchKey" && resp.StatusCode == http.StatusNotFound {
			return false, nil
		}
		return false, err
	}
	defer body.Close()
	if info.Size != e.Bytes {
		return false, errors.New("remote size conflict")
	}
	data, err := io.ReadAll(io.LimitReader(body, e.Bytes+1))
	if err != nil || int64(len(data)) != e.Bytes || digest(data) != e.SHA256 {
		return false, errors.New("remote checksum conflict")
	}
	return true, nil
}

func (d destination) syncOne(ctx context.Context, root *os.Root, e entry, apply bool) (string, error) {
	ctx, cancel := context.WithTimeout(ctx, 2*time.Minute)
	defer cancel()
	data, err := e.read(root)
	if err != nil {
		return "source-rejected", err
	}
	present, err := d.matches(ctx, e)
	if err != nil {
		return "remote-unverified", err
	}
	if present {
		return "matched", nil
	}
	if !apply {
		return "missing", nil
	}
	opts := minio.PutObjectOptions{ContentType: http.DetectContentType(data), DisableMultipart: true, SendContentMd5: true}
	opts.SetMatchETagExcept("*")
	_, err = d.client.Client.PutObject(ctx, d.bucket, e.Key, bytes.NewReader(data), e.Bytes, opts)
	if err != nil {
		return "create-unconfirmed", err
	}
	if ok, checkErr := d.matches(ctx, e); checkErr != nil || !ok {
		return "readback-failed", errors.New("remote bytes unverified")
	}
	return "created-and-verified", nil
}

func run(args []string) error {
	flags := flag.NewFlagSet("migrate-storage", flag.ContinueOnError)
	manifest := flags.String("approved", "", "Protected JSONL with reviewed key, bytes and sha256 fields")
	private := flags.Bool("private", false, "Only private/ objects, after checking the bucket's access policy")
	apply := flags.Bool("apply", false, "Create missing objects after checking the full inventory")
	if err := flags.Parse(args); err != nil {
		return err
	}
	if *manifest == "" || flags.NArg() != 0 {
		return errors.New("provide -approved with a reviewed manifest; default is read-only")
	}
	info, err := os.Lstat(*manifest)
	if err != nil || !info.Mode().IsRegular() || info.Mode().Perm()&0077 != 0 {
		return errors.New("manifest must be a private regular file")
	}
	f, err := os.Open(*manifest)
	if err != nil {
		return errors.New("cannot read manifest")
	}
	defer f.Close()
	if current, err := f.Stat(); err != nil || !os.SameFile(info, current) || current.Mode().Perm()&0077 != 0 {
		return errors.New("manifest changed while opening")
	}
	items, err := approved(f, *private)
	if err != nil {
		return err
	}
	// A storage-only maintenance job should not need application secrets or discover .env files.
	id, secret := os.Getenv("S3_ACCESS_KEY_ID"), os.Getenv("S3_SECRET_ACCESS_KEY")
	bucket, endpoint := os.Getenv("S3_BUCKET"), os.Getenv("S3_ENDPOINT")
	if id == "" || secret == "" || bucket == "" || endpoint == "" {
		return errors.New("incomplete S3 configuration")
	}
	dir := os.Getenv("STORAGE_LOCAL_ROOT")
	if *private {
		dir = os.Getenv("STORAGE_PRIVATE_ROOT")
	}
	if !filepath.IsAbs(dir) || filepath.Dir(filepath.Clean(dir)) == filepath.Clean(dir) {
		return errors.New("provide an absolute storage directory")
	}
	if real, err := filepath.EvalSymlinks(dir); err != nil || real != filepath.Clean(dir) {
		return errors.New("storage directory unavailable or linked")
	}
	root, err := os.OpenRoot(dir)
	if err != nil {
		return errors.New("cannot open configured storage root")
	}
	defer root.Close()
	lookup := minio.BucketLookupAuto
	if os.Getenv("S3_USE_PATH_STYLE") != "false" {
		lookup = minio.BucketLookupPath
	}
	secure := os.Getenv("S3_SSL") == "true" || strings.HasPrefix(endpoint, "https://")
	endpoint = strings.TrimSuffix(strings.TrimPrefix(strings.TrimPrefix(endpoint, "https://"), "http://"), "/")
	u, err := url.Parse("//" + endpoint)
	if err != nil || u.User != nil || u.Host != endpoint || (!secure && u.Hostname() != "127.0.0.1" && u.Hostname() != "::1" && u.Hostname() != "localhost") {
		return errors.New("use TLS for remote S3 endpoints")
	}
	transport, err := minio.DefaultTransport(secure)
	if err != nil {
		return errors.New("cannot configure S3 transport")
	}
	client, err := minio.NewCore(endpoint, &minio.Options{
		Transport: strictGet{transport},
		Creds:     credentials.NewStaticV4(id, secret, ""),
		Region:    os.Getenv("S3_REGION"), Secure: secure, BucketLookup: lookup,
	})
	if err != nil {
		return errors.New("invalid S3 configuration")
	}
	dest := destination{client, bucket}
	var missing []entry
	for _, e := range items {
		status, err := dest.syncOne(context.Background(), root, e, false)
		log.Info().Str("object_id", digest([]byte(e.Key))).Str("result", status).Msg("Storage preflight")
		if err != nil {
			return errors.New("preflight failed; no uploads started")
		}
		if status == "missing" {
			missing = append(missing, e)
		}
	}
	if !*apply {
		return nil
	}
	for _, e := range missing {
		status, err := dest.syncOne(context.Background(), root, e, true)
		log.Info().Str("object_id", digest([]byte(e.Key))).Str("result", status).Msg("Storage reconciliation")
		if err != nil {
			return errors.New("stopped; check existing copies before resuming")
		}
	}
	return nil
}

func main() {
	if err := run(os.Args[1:]); err != nil && !errors.Is(err, flag.ErrHelp) {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
