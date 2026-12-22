#!/usr/bin/env python3
"""Catavor PG17 PITR encrypted WAL & physical basebackup sync client for Cloudflare R2.

Pure Python 3 stdlib (no third-party packages). Never prints secrets, keys, or tokens.
Requires dedicated backup credentials from /etc/catavor/backup-r2.env.
"""

import argparse
import datetime
import hashlib
import hmac
import http.client
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.parse
import xml.etree.ElementTree as ET

try:
    import fcntl
except ImportError:  # pragma: no cover - Windows local test fallback
    fcntl = None

APP_ENV_PATH = os.environ.get("CATAVOR_APP_ENV", "/etc/catavor/.env.production")
BACKUP_ENV_PATH = os.environ.get("CATAVOR_BACKUP_R2_ENV", "/etc/catavor/backup-r2.env")
KEY_FILE_PATH = os.environ.get("CATAVOR_BACKUP_KEY_FILE", "/etc/catavor/backup-encryption.key")
SPOOL_DIR = os.environ.get("CATAVOR_WAL_SPOOL_DIR", "/var/lib/postgresql/17/wal_spool")
LOCAL_WAL_ARCHIVE_DIR = os.environ.get("CATAVOR_WAL_ARCHIVE_DIR", "/var/backups/catavor/wal_archive")
PROM_TEXTFILE_PATH = os.environ.get("CATAVOR_PITR_PROM_FILE", "/var/lib/prometheus/node-exporter/catavor_pitr.prom")
LOCK_PATH = os.environ.get("CATAVOR_WAL_SHIPPER_LOCK", "/run/lock/catavor-wal-shipper.lock")

WAL_PREFIX = "private/backups/pitr/wal/"
BASE_PREFIX = "private/backups/pitr/basebackups/"
LOCAL_WAL_RETAIN_HOURS = 48
CHUNK_SIZE = 1024 * 1024
WAL_NAME_RE = re.compile(r"^[0-9A-Za-z._-]+$")


def is_valid_wal_name(name: str) -> bool:
    if not name or len(name) > 128 or ".." in name or "/" in name or "\\" in name:
        return False
    return bool(WAL_NAME_RE.match(name))


def load_env(path: str) -> dict:
    env = {}
    if not path or not os.path.isfile(path):
        return env
    with open(path, "r", encoding="utf-8", errors="replace") as fh:
        for raw in fh:
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip()
            if len(v) >= 2 and ((v[0] == '"' and v[-1] == '"') or (v[0] == "'" and v[-1] == "'")):
                v = v[1:-1]
            env[k] = v
    return env


def resolve_r2_config(app_env_path: str = APP_ENV_PATH, backup_env_path: str = BACKUP_ENV_PATH) -> dict:
    app = load_env(app_env_path)
    backup = load_env(backup_env_path)
    for field in ("S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"):
        if not backup.get("BACKUP_" + field, "").strip():
            raise RuntimeError(f"Missing dedicated backup setting: BACKUP_{field}")
    identities = ("S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY")
    for field in identities:
        if app.get(field, "").strip() == backup["BACKUP_" + field].strip():
            raise RuntimeError(f"Backup and application share {field}")
    endpoint = backup["BACKUP_S3_ENDPOINT"].strip().removeprefix("https://").rstrip("/")
    if not re.fullmatch(r"[a-z0-9-]+(?:\.(?:eu|fedramp))?\.r2\.cloudflarestorage\.com", endpoint):
        raise RuntimeError("Invalid Cloudflare R2 backup endpoint")
    bucket = backup["BACKUP_S3_BUCKET"].strip()
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{1,61}[a-z0-9]", bucket):
        raise RuntimeError("Invalid R2 backup bucket")
    return {
        "endpoint": endpoint,
        "bucket": bucket,
        "region": backup.get("BACKUP_S3_REGION", "").strip() or "auto",
        "access_key": backup["BACKUP_S3_ACCESS_KEY_ID"].strip(),
        "secret_key": backup["BACKUP_S3_SECRET_ACCESS_KEY"].strip(),
        "isolated": all(app.get(field, "").strip() for field in identities),
    }


def _sign(key: bytes, msg: str) -> bytes:
    return hmac.new(key, msg.encode("utf-8"), hashlib.sha256).digest()


def _signature_key(secret: str, datestamp: str, region: str, service: str) -> bytes:
    k_date = _sign(("AWS4" + secret).encode("utf-8"), datestamp)
    k_region = _sign(k_date, region)
    k_service = _sign(k_region, service)
    return _sign(k_service, "aws4_request")


def sha256_file(path: str):
    h = hashlib.sha256()
    size = 0
    with open(path, "rb") as fh:
        while True:
            buf = fh.read(CHUNK_SIZE)
            if not buf:
                break
            h.update(buf)
            size += len(buf)
    return h.hexdigest(), size


def s3_request(
    cfg: dict,
    method: str,
    key_path: str = "",
    query_params: dict = None,
    body_bytes: bytes = b"",
    file_path: str = None,
    content_sha256: str = None,
    content_length: int = None,
    content_type: str = None,
    dest_file: str = None,
    retries: int = 3,
):
    endpoint = cfg["endpoint"]
    bucket = cfg["bucket"]
    region = cfg["region"]
    last_err = None

    for attempt in range(1, retries + 1):
        now = datetime.datetime.now(datetime.timezone.utc)
        amz_date = now.strftime("%Y%m%dT%H%M%SZ")
        datestamp = now.strftime("%Y%m%d")

        clean_key = key_path.lstrip("/")
        encoded_key = "/".join(urllib.parse.quote(seg, safe="~_-.") for seg in clean_key.split("/")) if clean_key else ""
        canonical_uri = f"/{bucket}/{encoded_key}" if encoded_key else f"/{bucket}"

        canonical_qs = ""
        if query_params:
            items = sorted(query_params.items(), key=lambda kv: (kv[0], str(kv[1])))
            canonical_qs = "&".join(
                f"{urllib.parse.quote(k, safe='~_-.')}={urllib.parse.quote(str(v), safe='~_-.')}"
                for k, v in items
            )

        if file_path is not None:
            if content_sha256 is None or content_length is None:
                content_sha256, content_length = sha256_file(file_path)
            payload_hash = content_sha256
        else:
            payload_hash = hashlib.sha256(body_bytes).hexdigest()
            content_length = len(body_bytes)

        headers = {
            "host": endpoint,
            "x-amz-content-sha256": payload_hash,
            "x-amz-date": amz_date,
        }
        if content_type:
            headers["content-type"] = content_type
        if method == "PUT":
            headers["content-length"] = str(content_length)

        signed_keys = sorted(headers.keys())
        canonical_headers = "".join(f"{k}:{headers[k]}\n" for k in signed_keys)
        signed_headers = ";".join(signed_keys)

        canonical_request = "\n".join([
            method,
            canonical_uri,
            canonical_qs,
            canonical_headers,
            signed_headers,
            payload_hash,
        ])
        scope = f"{datestamp}/{region}/s3/aws4_request"
        string_to_sign = "\n".join([
            "AWS4-HMAC-SHA256",
            amz_date,
            scope,
            hashlib.sha256(canonical_request.encode("utf-8")).hexdigest(),
        ])
        sig_key = _signature_key(cfg["secret_key"], datestamp, region, "s3")
        signature = hmac.new(sig_key, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()

        req_headers = dict(headers)
        req_headers["authorization"] = (
            f"AWS4-HMAC-SHA256 Credential={cfg['access_key']}/{scope}, "
            f"SignedHeaders={signed_headers}, Signature={signature}"
        )

        req_target = f"{canonical_uri}?{canonical_qs}" if canonical_qs else canonical_uri
        conn = http.client.HTTPSConnection(endpoint, timeout=45)
        try:
            conn.putrequest(method, req_target, skip_host=True)
            for k, v in req_headers.items():
                conn.putheader(k, v)
            conn.endheaders()

            if method == "PUT":
                if file_path is not None:
                    with open(file_path, "rb") as fh:
                        while True:
                            buf = fh.read(CHUNK_SIZE)
                            if not buf:
                                break
                            conn.send(buf)
                elif body_bytes:
                    conn.send(body_bytes)

            resp = conn.getresponse()
            status = resp.status
            if dest_file is not None and status == 200:
                tmp_dest = f"{dest_file}.tmp.{os.getpid()}"
                try:
                    with open(tmp_dest, "wb") as out_fh:
                        while True:
                            buf = resp.read(CHUNK_SIZE)
                            if not buf:
                                break
                            out_fh.write(buf)
                    os.replace(tmp_dest, dest_file)
                except Exception:
                    if os.path.exists(tmp_dest):
                        os.remove(tmp_dest)
                    raise
                return status, b""

            data = resp.read()
            if status >= 500 and attempt < retries:
                time.sleep(min(2 * attempt, 5))
                continue
            return status, data
        except Exception as exc:
            last_err = exc
            if attempt < retries:
                time.sleep(min(2 * attempt, 5))
                continue
            raise
        finally:
            conn.close()
    raise RuntimeError(f"S3 request failed after {retries} attempts: {last_err}")


def list_objects(cfg: dict, prefix: str) -> list:
    objs = []
    seen = set()
    continuation = None
    while True:
        qp = {"list-type": "2", "prefix": prefix}
        if continuation:
            qp["continuation-token"] = continuation
        status, data = s3_request(cfg, "GET", "", query_params=qp)
        if status != 200:
            raise RuntimeError(f"ListObjectsV2 failed status={status} prefix={prefix}")
        root = ET.fromstring(data)
        ns = root.tag.split("}", 1)[0] + "}" if root.tag.startswith("{") else ""
        for item in root.findall(f"{ns}Contents"):
            k = item.findtext(f"{ns}Key", "")
            sz = int(item.findtext(f"{ns}Size", "0"))
            lm = item.findtext(f"{ns}LastModified", "")
            objs.append({"key": k, "size": sz, "last_modified": lm})
        truncated = (root.findtext(f"{ns}IsTruncated") or "").lower()
        continuation = root.findtext(f"{ns}NextContinuationToken")
        if truncated == "false" and not continuation:
            break
        if truncated != "true" or not continuation or continuation in seen:
            raise RuntimeError("Incomplete R2 listing")
        seen.add(continuation)
    return objs


def parse_iso_utc(ts_str: str) -> datetime.datetime:
    return datetime.datetime.fromisoformat(ts_str.replace("Z", "+00:00"))


def base_start(key):
    return datetime.datetime.strptime(key[len(BASE_PREFIX):], "pitr-base-%Y%m%d-%H%M%S.tar.gpg").replace(
        tzinfo=datetime.timezone.utc)


def backup_pairs(objects, prefix):
    """Only files produced by the backup jobs with an intact sidecar are candidates."""
    names = {o["key"]: o for o in objects}
    if len(names) != len(objects):
        raise RuntimeError("Ambiguous R2 listing")
    pattern = {
        BASE_PREFIX: r"pitr-base-[0-9]{8}-[0-9]{6}\.tar\.gpg",
        WAL_PREFIX: r"[0-9A-F]{24}(?:\.[0-9A-F]{8}\.backup|\.partial)?\.zst\.gpg",
    }[prefix]
    pairs = []
    for key, obj in names.items():
        if not key.startswith(prefix) or not re.fullmatch(pattern, key[len(prefix):]):
            continue
        sidecar = names.get(key + ".sha256")
        if not sidecar or not all(o.get("size", 0) > 0 and o.get("last_modified") for o in (obj, sidecar)):
            continue
        stamp = max(parse_iso_utc(o["last_modified"]) for o in (obj, sidecar))
        pairs.append((stamp, key))
    # An updated sidecar delays deletion, but cannot make a backup more recent.
    if prefix == BASE_PREFIX:
        return sorted(pairs, key=lambda pair: base_start(pair[1]), reverse=True)
    return sorted(pairs, reverse=True)


def select_prune_keys(objects, cutoff_utc, keep_newest_min=0, suffix_filter=""):
    prefix = {".tar.gpg": BASE_PREFIX, ".zst.gpg": WAL_PREFIX}[suffix_filter]
    pairs = backup_pairs(objects, prefix)
    candidates = pairs[max(0, keep_newest_min):]
    return sorted(name for ts, key in candidates if ts < cutoff_utc for name in (key, key + ".sha256"))


def load_prom_metrics(path: str) -> dict:
    metrics = {}
    if not path or not os.path.isfile(path):
        return metrics
    with open(path, "r", encoding="utf-8", errors="replace") as fh:
        for raw in fh:
            line = raw.strip()
            if not line or line.startswith("#"):
                continue
            parts = line.split()
            if len(parts) == 2:
                try:
                    metrics[parts[0]] = float(parts[1])
                except ValueError:
                    pass
    return metrics


METRIC_META = {
    "catavor_pitr_wal_ship_last_success_timestamp_seconds": ("gauge", "Unix timestamp of last successful PG17 WAL ship run to R2"),
    "catavor_pitr_wal_shipped_total": ("counter", "Cumulative count of encrypted WAL segments shipped to R2"),
    "catavor_pitr_wal_ship_failures_total": ("counter", "Cumulative count of WAL ship errors"),
    "catavor_pitr_wal_ship_consecutive_failures": ("gauge", "Consecutive WAL ship failures (0 when healthy)"),
    "catavor_pitr_wal_spool_pending_files": ("gauge", "Pending WAL segment files waiting in local spool"),
    "catavor_pitr_basebackup_last_success_timestamp_seconds": ("gauge", "Unix timestamp of last successful encrypted PG17 basebackup uploaded to R2"),
    "catavor_pitr_basebackup_size_bytes": ("gauge", "Encrypted byte size of latest PG17 basebackup uploaded to R2"),
    "catavor_pitr_drill_last_success_timestamp_seconds": ("gauge", "Unix timestamp of last passed offsite R2 PITR restore drill"),
    "catavor_pitr_drill_last_rto_seconds": ("gauge", "Measured total RTO seconds of last offsite R2 PITR restore drill"),
}


def update_prom_metrics(updates: dict, path: str = PROM_TEXTFILE_PATH, increments: dict = None) -> dict:
    parent = os.path.dirname(path)
    if parent:
        os.makedirs(parent, exist_ok=True)
    current = load_prom_metrics(path)
    for k, v in (updates or {}).items():
        current[k] = float(v)
    for k, delta in (increments or {}).items():
        current[k] = float(current.get(k, 0.0)) + float(delta)

    lines = []
    for name in sorted(current.keys()):
        if name in METRIC_META:
            mtype, mhelp = METRIC_META[name]
            lines.append(f"# HELP {name} {mhelp}")
            lines.append(f"# TYPE {name} {mtype}")
        val = current[name]
        if float(val).is_integer():
            lines.append(f"{name} {int(val)}")
        else:
            lines.append(f"{name} {val:.3f}")
    body = "\n".join(lines) + "\n"

    tmp_path = f"{path}.tmp.{os.getpid()}"
    with open(tmp_path, "w", encoding="utf-8") as fh:
        fh.write(body)
    os.chmod(tmp_path, 0o644)
    os.replace(tmp_path, path)
    return current


def gpg_encrypt_file(src_path: str, dst_path: str, s2k_count: int = 4194304):
    if not os.path.isfile(KEY_FILE_PATH):
        raise RuntimeError(f"Missing encryption key: {KEY_FILE_PATH}")
    cmd = [
        "gpg", "--batch", "--yes", "--pinentry-mode", "loopback",
        "--passphrase-file", KEY_FILE_PATH,
        "--symmetric", "--cipher-algo", "AES256",
        "--s2k-mode", "3", "--s2k-digest-algo", "SHA512",
        "--s2k-count", str(s2k_count),
        "-o", dst_path, src_path,
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    os.chmod(dst_path, 0o600)


def gpg_decrypt_file(src_path: str, dst_path: str):
    if not os.path.isfile(KEY_FILE_PATH):
        raise RuntimeError(f"Missing encryption key: {KEY_FILE_PATH}")
    cmd = [
        "gpg", "--batch", "--yes", "--pinentry-mode", "loopback",
        "--passphrase-file", KEY_FILE_PATH,
        "--decrypt", "-o", dst_path, src_path,
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    os.chmod(dst_path, 0o600)


def send_alert_safe(title: str, body: str):
    hc = "/usr/local/sbin/catavor-healthcheck.py"
    if os.path.isfile(hc) and os.access(hc, os.X_OK):
        try:
            subprocess.run([hc, "--send-alert", title, body], check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=15)
        except Exception:
            pass


def upload_file_with_sha(cfg: dict, local_path: str, obj_key: str):
    sha_hex, fsize = sha256_file(local_path)
    base_name = os.path.basename(local_path)
    st, _ = s3_request(
        cfg,
        "PUT",
        obj_key,
        file_path=local_path,
        content_sha256=sha_hex,
        content_length=fsize,
        content_type="application/octet-stream",
    )
    if st not in (200, 201):
        raise RuntimeError(f"R2 PUT failed status={st} key={obj_key}")
    sha_body = f"{sha_hex}  {base_name}\n".encode("utf-8")
    st2, _ = s3_request(cfg, "PUT", obj_key + ".sha256", body_bytes=sha_body, content_type="text/plain")
    if st2 not in (200, 201):
        raise RuntimeError(f"R2 PUT sha256 failed status={st2} key={obj_key}.sha256")
    return sha_hex, fsize


def cmd_ship_spool(_args):
    os.makedirs(os.path.dirname(LOCK_PATH), exist_ok=True)
    lock_fh = open(LOCK_PATH, "w", encoding="utf-8")
    if fcntl is not None:
        try:
            fcntl.flock(lock_fh.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            print("WAL_SHIP_SKIPPED reason=lock_busy")
            return 0

    try:
        os.makedirs(LOCAL_WAL_ARCHIVE_DIR, mode=0o700, exist_ok=True)
        os.chmod(LOCAL_WAL_ARCHIVE_DIR, 0o700)
        if not os.path.isdir(SPOOL_DIR):
            raise RuntimeError(f"Spool directory missing: {SPOOL_DIR}")

        candidates = sorted(
            f for f in os.listdir(SPOOL_DIR)
            if f.endswith(".zst") and not f.startswith(".")
        )
        if not candidates:
            now_ts = int(time.time())
            update_prom_metrics({
                "catavor_pitr_wal_ship_last_success_timestamp_seconds": now_ts,
                "catavor_pitr_wal_ship_consecutive_failures": 0,
                "catavor_pitr_wal_spool_pending_files": 0,
            })
            print("WAL_SHIP_OK shipped=0 pending=0")
            return 0

        cfg = resolve_r2_config()
        shipped = 0
        for fname in candidates:
            wal_name = fname[:-4]  # strip .zst
            if not is_valid_wal_name(wal_name):
                continue
            src_zst = os.path.join(SPOOL_DIR, fname)
            if not os.path.isfile(src_zst):
                continue

            tmp_gpg = os.path.join(LOCAL_WAL_ARCHIVE_DIR, f".{wal_name}.zst.gpg.tmp.{os.getpid()}")
            final_gpg = os.path.join(LOCAL_WAL_ARCHIVE_DIR, f"{wal_name}.zst.gpg")
            try:
                gpg_encrypt_file(src_zst, tmp_gpg, s2k_count=4194304)
                obj_key = f"{WAL_PREFIX}{wal_name}.zst.gpg"
                upload_file_with_sha(cfg, tmp_gpg, obj_key)
                os.replace(tmp_gpg, final_gpg)
                os.chmod(final_gpg, 0o600)
                os.remove(src_zst)
                shipped += 1
            except Exception:
                if os.path.exists(tmp_gpg):
                    os.remove(tmp_gpg)
                raise

        # Prune local WAL hot cache older than LOCAL_WAL_RETAIN_HOURS
        cutoff_epoch = time.time() - LOCAL_WAL_RETAIN_HOURS * 3600
        for cached in os.listdir(LOCAL_WAL_ARCHIVE_DIR):
            if not cached.endswith(".zst.gpg"):
                continue
            cp = os.path.join(LOCAL_WAL_ARCHIVE_DIR, cached)
            try:
                if os.path.isfile(cp) and os.path.getmtime(cp) < cutoff_epoch:
                    os.remove(cp)
            except OSError:
                pass

        remaining = len([f for f in os.listdir(SPOOL_DIR) if f.endswith(".zst") and not f.startswith(".")])
        update_prom_metrics(
            {
                "catavor_pitr_wal_ship_last_success_timestamp_seconds": int(time.time()),
                "catavor_pitr_wal_ship_consecutive_failures": 0,
                "catavor_pitr_wal_spool_pending_files": remaining,
            },
            increments={"catavor_pitr_wal_shipped_total": shipped},
        )
        print(f"WAL_SHIP_OK shipped={shipped} pending={remaining} isolated_bucket={cfg['isolated']}")
        return 0
    except Exception as exc:
        pending = 0
        if os.path.isdir(SPOOL_DIR):
            pending = len([f for f in os.listdir(SPOOL_DIR) if f.endswith(".zst") and not f.startswith(".")])
        try:
            update_prom_metrics(
                {"catavor_pitr_wal_spool_pending_files": pending},
                increments={
                    "catavor_pitr_wal_ship_failures_total": 1,
                    "catavor_pitr_wal_ship_consecutive_failures": 1,
                },
            )
        except Exception:
            pass
        send_alert_safe(
            "[Catavor PITR] WAL Shipper FAILED",
            f"Pengiriman WAL terenkripsi ke Cloudflare R2 gagal (pending={pending}): {type(exc).__name__}. Periksa journalctl -u catavor-wal-shipper.service.",
        )
        print(f"WAL_SHIP_ERROR: {exc}", file=sys.stderr)
        return 1
    finally:
        lock_fh.close()


def cmd_upload_basebackup(args):
    local_path = args.file
    if not os.path.isfile(local_path) or os.path.getsize(local_path) == 0:
        raise RuntimeError(f"Invalid basebackup file: {local_path}")
    cfg = resolve_r2_config()
    base_name = os.path.basename(local_path)
    obj_key = f"{BASE_PREFIX}{base_name}"
    sha_hex, fsize = upload_file_with_sha(cfg, local_path, obj_key)

    # Confirm object size on R2
    objs = list_objects(cfg, obj_key)
    matched = [o for o in objs if o["key"] == obj_key and o["size"] == fsize]
    if not matched:
        raise RuntimeError(f"Remote size verification failed for {obj_key}")

    update_prom_metrics({
        "catavor_pitr_basebackup_last_success_timestamp_seconds": int(time.time()),
        "catavor_pitr_basebackup_size_bytes": fsize,
    })
    print(f"R2_BASEBACKUP_OK key={obj_key} bytes={fsize} sha256={sha_hex[:16]}... isolated={cfg['isolated']}")
    return 0


def retention_config():
    cfg = resolve_r2_config()
    if not cfg["isolated"]:
        raise RuntimeError("Cannot confirm separate application and backup identities for retention")
    return cfg


def cmd_check_config(_args):
    retention_config()
    print("PITR_CONFIG_OK")
    return 0


def cmd_prune_remote(args):
    if args.retention_days < 1:
        raise RuntimeError("Invalid retention period")
    cfg = retention_config()
    cutoff = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=args.retention_days)
    base_objs = list_objects(cfg, BASE_PREFIX)
    pairs = backup_pairs(base_objs, BASE_PREFIX)
    if not pairs:
        raise RuntimeError("No complete base backup pair for pruning")
    if len(pairs) == 1:
        print("R2_PRUNE_SKIPPED reason=single_complete_base deleted=0")
        return 0

    # Retain the last base at or before the cutoff as an anchor for point-in-time recovery.
    anchor = next((key for _, key in pairs if base_start(key) <= cutoff), None)
    completed = next((key for stamp, key in pairs if stamp <= cutoff and base_start(key) <= cutoff), None)
    base_del = select_prune_keys(base_objs, cutoff, keep_newest_min=2, suffix_filter=".tar.gpg")
    protected = {name for key in (anchor, completed) if key for name in (key, key + ".sha256")}
    base_del = [key for key in base_del if key not in protected]
    retained = [key for _, key in pairs if key not in base_del]
    oldest = min(map(base_start, retained))
    wal_objs = list_objects(cfg, WAL_PREFIX)
    wal_del = select_prune_keys(wal_objs, oldest - datetime.timedelta(hours=2),
                               suffix_filter=".zst.gpg") if completed else []

    deleted = 0
    for k in base_del + wal_del:
        st, _ = s3_request(cfg, "DELETE", k)
        if st not in (200, 204):
            raise RuntimeError(f"R2 retention stopped status={st} deleted={deleted}")
        deleted += 1
    print(f"R2_PRUNE_OK deleted={deleted} base_kept={len(base_objs) - len(base_del)} wal_kept={len(wal_objs) - len(wal_del)}")
    return 0


def cmd_list_pitr(_args):
    cfg = resolve_r2_config()
    bases = list_objects(cfg, BASE_PREFIX)
    wals = list_objects(cfg, WAL_PREFIX)
    base_files = [o for o in bases if o["key"].endswith(".tar.gpg")]
    wal_files = [o for o in wals if o["key"].endswith(".zst.gpg")]
    print(f"R2_PITR_BASEBACKUPS={len(base_files)}")
    for o in sorted(base_files, key=lambda x: x["last_modified"], reverse=True)[:5]:
        print(f"  BASE\t{o['key']}\t{o['size']}\t{o['last_modified']}")
    print(f"R2_PITR_WAL_SEGMENTS={len(wal_files)}")
    for o in sorted(wal_files, key=lambda x: x["last_modified"], reverse=True)[:5]:
        print(f"  WAL\t{o['key']}\t{o['size']}\t{o['last_modified']}")
    return 0


def _verify_sha256_sidecar(cfg: dict, obj_key: str, local_path: str):
    st, data = s3_request(cfg, "GET", obj_key + ".sha256")
    if st != 200 or not data:
        raise RuntimeError(f"Missing R2 sha256 sidecar for {obj_key} (status={st})")
    expected = data.decode("utf-8", errors="replace").strip().split()[0].lower()
    actual, _ = sha256_file(local_path)
    if actual.lower() != expected:
        raise RuntimeError(f"SHA256 mismatch for {obj_key}: expected={expected} actual={actual}")


def unpack_backup(raw_tar_path, unpack_dir):
    # Only copy the regular files emitted by our single-tablespace basebackup job.
    allowed = {"base.tar.zst", "pg_wal.tar.zst", "backup_manifest"}
    seen = set()
    with tarfile.open(raw_tar_path, "r") as tf:
        for member in tf:
            if member.isdir() and member.name in (".", "./"):
                continue
            name = member.name.removeprefix("./")
            if name not in allowed or name in seen or not member.isfile() or member.size <= 0:
                raise RuntimeError("Unexpected physical backup member")
            seen.add(name)
            with tf.extractfile(member) as source, open(os.path.join(unpack_dir, name), "xb") as dest:
                shutil.copyfileobj(source, dest, CHUNK_SIZE)
    if not {"base.tar.zst", "backup_manifest"} <= seen:
        raise RuntimeError("Incomplete physical backup")


def verify_physical_backup(pgdata_dir, unpack_dir):
    # The current basebackup job includes its required WAL (--wal-method=fetch).
    if os.path.lexists(os.path.join(pgdata_dir, "postmaster.pid")):
        raise RuntimeError("Unexpected PID file in staged PostgreSQL backup")
    for root, dirs, files in os.walk(pgdata_dir):
        if any(os.path.islink(os.path.join(root, n)) for n in dirs + files):
            raise RuntimeError("Unexpected symbolic link in staged PostgreSQL files")
    subprocess.run(["/usr/lib/postgresql/17/bin/pg_verifybackup", "-q", "-e", "-m",
                    os.path.join(unpack_dir, "backup_manifest"), pgdata_dir], check=True)


def cmd_stage_r2_recovery(args):
    work_dir = os.path.abspath(args.work_dir)
    pgdata_dir = os.path.join(work_dir, "pgdata")
    wal_dir = os.path.join(work_dir, "wal")
    dl_dir = os.path.join(work_dir, "download")
    for d in (pgdata_dir, wal_dir, dl_dir):
        os.makedirs(d, mode=0o700, exist_ok=False)

    cfg = resolve_r2_config()

    # 1. Fetch newest encrypted physical basebackup directly from Cloudflare R2
    t0 = time.monotonic()
    bases = list_objects(cfg, BASE_PREFIX)
    pairs = backup_pairs(bases, BASE_PREFIX)
    if not pairs:
        raise RuntimeError("No complete encrypted physical basebackups found in R2")
    base_key = pairs[0][1]
    latest_base = next(o for o in bases if o["key"] == base_key)
    base_ts = base_start(base_key)

    enc_base_path = os.path.join(dl_dir, os.path.basename(base_key))
    st, _ = s3_request(cfg, "GET", base_key, dest_file=enc_base_path)
    if st != 200:
        raise RuntimeError(f"Failed downloading R2 basebackup {base_key}: status={st}")
    _verify_sha256_sidecar(cfg, base_key, enc_base_path)

    raw_tar_path = os.path.join(dl_dir, "basebackup.tar")
    gpg_decrypt_file(enc_base_path, raw_tar_path)
    os.remove(enc_base_path)

    unpack_dir = os.path.join(dl_dir, "unpacked")
    os.makedirs(unpack_dir, mode=0o700, exist_ok=True)
    unpack_backup(raw_tar_path, unpack_dir)
    os.remove(raw_tar_path)

    base_zst = os.path.join(unpack_dir, "base.tar.zst")
    pgwal_zst = os.path.join(unpack_dir, "pg_wal.tar.zst")
    extract = ["tar", "--zstd", "--no-same-owner", "--no-same-permissions", "-xf"]
    subprocess.run([*extract, base_zst, "-C", pgdata_dir], check=True)
    if os.path.isfile(pgwal_zst):
        pgwal_target = os.path.join(pgdata_dir, "pg_wal")
        os.makedirs(pgwal_target, mode=0o700, exist_ok=True)
        if os.path.islink(pgwal_target):
            raise RuntimeError("Unexpected symbolic link for WAL directory")
        subprocess.run([*extract, pgwal_zst, "-C", pgwal_target], check=True)
    verify_physical_backup(pgdata_dir, unpack_dir)
    shutil.rmtree(unpack_dir, ignore_errors=True)
    if not os.path.isfile(os.path.join(pgdata_dir, "PG_VERSION")):
        raise RuntimeError("Extracted PGDATA missing PG_VERSION")
    base_ms = int((time.monotonic() - t0) * 1000)

    # 2. Fetch & decrypt all R2 WAL segments from (base_ts - 2h) onward
    t1 = time.monotonic()
    wal_cutoff = base_ts - datetime.timedelta(hours=2)
    wal_objs = [o for o in list_objects(cfg, WAL_PREFIX) if o["key"].endswith(".zst.gpg")]
    fetched_wal = 0
    for o in sorted(wal_objs, key=lambda x: x["key"]):
        fname = o["key"].removeprefix(WAL_PREFIX)
        wal_name = fname[:-8]  # strip .zst.gpg
        if not is_valid_wal_name(wal_name):
            continue
        if not wal_name.endswith(".history") and parse_iso_utc(o["last_modified"]) < wal_cutoff:
            continue
        enc_wal = os.path.join(dl_dir, fname)
        zst_wal = os.path.join(dl_dir, wal_name + ".zst")
        raw_wal = os.path.join(wal_dir, wal_name)

        st_w, _ = s3_request(cfg, "GET", o["key"], dest_file=enc_wal)
        if st_w != 200:
            raise RuntimeError(f"Failed downloading R2 WAL {o['key']}: status={st_w}")
        _verify_sha256_sidecar(cfg, o["key"], enc_wal)
        gpg_decrypt_file(enc_wal, zst_wal)
        os.remove(enc_wal)
        subprocess.run(["zstd", "-q", "-d", "-f", zst_wal, "-o", raw_wal], check=True)
        os.remove(zst_wal)
        os.chmod(raw_wal, 0o600)
        fetched_wal += 1
    wal_ms = int((time.monotonic() - t1) * 1000)

    print(f"BASEBACKUP_KEY={base_key}")
    print(f"BASEBACKUP_BYTES={latest_base['size']}")
    print(f"BASEBACKUP_R2_MS={base_ms}")
    print(f"WAL_FILES_FETCHED={fetched_wal}")
    print(f"WAL_R2_MS={wal_ms}")
    return 0


def cmd_record_drill(args):
    updates = {"catavor_pitr_drill_last_rto_seconds": round(float(args.rto_ms) / 1000.0, 3)}
    if int(args.ok) == 1:
        updates["catavor_pitr_drill_last_success_timestamp_seconds"] = int(time.time())
    update_prom_metrics(updates)
    print(f"PITR_DRILL_METRIC_RECORDED ok={args.ok} rto_ms={args.rto_ms}")
    return 0


def main():
    parser = argparse.ArgumentParser(description="Catavor PG17 PITR R2 sync and recovery tool")
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("check-config", help="Check dedicated backup settings offline before installation")

    sub.add_parser("ship-spool", help="Encrypt and ship pending local WAL spool to R2")

    p_up = sub.add_parser("upload-basebackup", help="Upload encrypted physical basebackup to R2")
    p_up.add_argument("file", help="Path to encrypted .tar.gpg basebackup")

    p_pr = sub.add_parser("prune-remote", help="Prune aged R2 PITR basebackups and WAL segments")
    p_pr.add_argument("--retention-days", type=int, default=14)

    sub.add_parser("list-pitr", help="List recent R2 PITR basebackups and WAL segments")

    p_st = sub.add_parser("stage-r2-recovery", help="Download and decrypt basebackup + WAL from R2 for PITR")
    p_st.add_argument("--work-dir", required=True)

    p_dr = sub.add_parser("record-drill", help="Record PITR restore drill result into Prometheus textfile")
    p_dr.add_argument("--ok", type=int, choices=[0, 1], required=True)
    p_dr.add_argument("--rto-ms", type=int, required=True)

    args = parser.parse_args()
    dispatch = {
        "check-config": cmd_check_config,
        "ship-spool": cmd_ship_spool,
        "upload-basebackup": cmd_upload_basebackup,
        "prune-remote": cmd_prune_remote,
        "list-pitr": cmd_list_pitr,
        "stage-r2-recovery": cmd_stage_r2_recovery,
        "record-drill": cmd_record_drill,
    }
    sys.exit(dispatch[args.cmd](args))


if __name__ == "__main__":
    main()
