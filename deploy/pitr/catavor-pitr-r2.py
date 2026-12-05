#!/usr/bin/env python3
"""Catavor PG17 PITR encrypted WAL & physical basebackup sync client for Cloudflare R2.

Pure Python 3 stdlib (no third-party packages). Never prints secrets, keys, or tokens.
Uses isolated backup bucket credentials from /etc/catavor/backup-r2.env when present
(falling back to /etc/catavor/.env.production S3_* variables).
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
    app_cfg = load_env(app_env_path)
    bkp_cfg = load_env(backup_env_path)
    isolated = all(bkp_cfg.get(k) for k in ("BACKUP_S3_BUCKET", "BACKUP_S3_ACCESS_KEY_ID", "BACKUP_S3_SECRET_ACCESS_KEY"))
    if isolated:
        cfg = {
            "endpoint": (bkp_cfg.get("BACKUP_S3_ENDPOINT") or app_cfg.get("S3_ENDPOINT", "")).replace("https://", "").replace("http://", "").strip("/"),
            "bucket": bkp_cfg["BACKUP_S3_BUCKET"].strip(),
            "region": (bkp_cfg.get("BACKUP_S3_REGION") or "auto").strip(),
            "access_key": bkp_cfg["BACKUP_S3_ACCESS_KEY_ID"].strip(),
            "secret_key": bkp_cfg["BACKUP_S3_SECRET_ACCESS_KEY"].strip(),
            "isolated": True,
        }
    else:
        cfg = {
            "endpoint": app_cfg.get("S3_ENDPOINT", "").replace("https://", "").replace("http://", "").strip("/"),
            "bucket": app_cfg.get("S3_BUCKET", "").strip(),
            "region": (app_cfg.get("S3_REGION") or "auto").strip(),
            "access_key": app_cfg.get("S3_ACCESS_KEY_ID", "").strip(),
            "secret_key": app_cfg.get("S3_SECRET_ACCESS_KEY", "").strip(),
            "isolated": False,
        }
    for req_k in ("endpoint", "bucket", "access_key", "secret_key"):
        if not cfg.get(req_k):
            raise RuntimeError(f"Missing R2 config field: {req_k}")
    return cfg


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
        truncated = (root.findtext(f"{ns}IsTruncated", "false") or "").lower() == "true"
        continuation = root.findtext(f"{ns}NextContinuationToken")
        if not truncated or not continuation:
            break
    return objs


def parse_iso_utc(ts_str: str) -> datetime.datetime:
    return datetime.datetime.fromisoformat(ts_str.replace("Z", "+00:00"))


def select_prune_keys(objects: list, cutoff_utc: datetime.datetime, keep_newest_min: int = 0, suffix_filter: str = "") -> list:
    """Return object keys eligible for retention deletion while preserving at least keep_newest_min primary objects."""
    primary = []
    all_by_key = {o["key"]: o for o in objects}
    for o in objects:
        k = o["key"]
        if suffix_filter and not k.endswith(suffix_filter):
            continue
        if not o.get("last_modified"):
            continue
        primary.append((parse_iso_utc(o["last_modified"]), k))
    primary.sort(key=lambda pair: pair[0], reverse=True)

    protected = {k for _, k in primary[:max(0, keep_newest_min)]}
    for k in list(protected):
        protected.add(k + ".sha256")

    to_delete = []
    for o in objects:
        k = o["key"]
        if k in protected or not o.get("last_modified"):
            continue
        ts = parse_iso_utc(o["last_modified"])
        if ts < cutoff_utc:
            to_delete.append(k)
    return sorted(set(to_delete))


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


def cmd_prune_remote(args):
    cfg = resolve_r2_config()
    cutoff = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=args.retention_days)

    base_objs = list_objects(cfg, BASE_PREFIX)
    base_del = select_prune_keys(base_objs, cutoff, keep_newest_min=2, suffix_filter=".tar.gpg")
    wal_objs = list_objects(cfg, WAL_PREFIX)
    wal_del = select_prune_keys(wal_objs, cutoff, keep_newest_min=0, suffix_filter=".zst.gpg")

    deleted = 0
    for k in base_del + wal_del:
        st, _ = s3_request(cfg, "DELETE", k)
        if st in (200, 204):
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


def cmd_stage_r2_recovery(args):
    work_dir = os.path.abspath(args.work_dir)
    pgdata_dir = os.path.join(work_dir, "pgdata")
    wal_dir = os.path.join(work_dir, "wal")
    dl_dir = os.path.join(work_dir, "download")
    for d in (pgdata_dir, wal_dir, dl_dir):
        os.makedirs(d, mode=0o700, exist_ok=True)

    cfg = resolve_r2_config()

    # 1. Fetch newest encrypted physical basebackup directly from Cloudflare R2
    t0 = time.monotonic()
    bases = [o for o in list_objects(cfg, BASE_PREFIX) if o["key"].endswith(".tar.gpg")]
    if not bases:
        raise RuntimeError("No encrypted physical basebackups found in R2")
    bases.sort(key=lambda o: o["last_modified"], reverse=True)
    latest_base = bases[0]
    base_key = latest_base["key"]
    base_ts = parse_iso_utc(latest_base["last_modified"])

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
    with tarfile.open(raw_tar_path, "r") as tf:
        tf.extractall(unpack_dir)
    os.remove(raw_tar_path)

    base_zst = os.path.join(unpack_dir, "base.tar.zst")
    pgwal_zst = os.path.join(unpack_dir, "pg_wal.tar.zst")
    if not os.path.isfile(base_zst):
        raise RuntimeError("Decrypted basebackup archive missing base.tar.zst")

    subprocess.run(["tar", "--zstd", "-xf", base_zst, "-C", pgdata_dir], check=True)
    if os.path.isfile(pgwal_zst):
        pgwal_target = os.path.join(pgdata_dir, "pg_wal")
        os.makedirs(pgwal_target, mode=0o700, exist_ok=True)
        subprocess.run(["tar", "--zstd", "-xf", pgwal_zst, "-C", pgwal_target], check=True)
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
        if o.get("last_modified") and parse_iso_utc(o["last_modified"]) < wal_cutoff:
            continue
        fname = os.path.basename(o["key"])
        wal_name = fname[:-8]  # strip .zst.gpg
        if not is_valid_wal_name(wal_name):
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
