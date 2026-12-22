#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

# Catavor PostgreSQL 17 scheduled encrypted logical dump + globals + storage backup
# Syncs verified GPG AES-256 archives to Cloudflare R2 and reports both SUCCESS and FAILURE
# to Catavor backend's loopback-only /internal/ops/backup-event endpoint (non-fatal || true).

BACKUP_ROOT="/var/backups/catavor"
PG_DIR="$BACKUP_ROOT/postgres"
GLOBALS_DIR="$BACKUP_ROOT/globals"
STORAGE_DIR="$BACKUP_ROOT/storage"
KEY_FILE="/etc/catavor/backup-encryption.key"
INTERNAL_BACKUP_EVENT_URL="${CATAVOR_INTERNAL_BACKUP_EVENT_URL:-http://127.0.0.1:8000/internal/ops/backup-event}"
START_MS="$(date +%s%3N)"
TMP_FILES=()

cleanup_tmp() {
    for tf in "${TMP_FILES[@]:-}"; do
        if [[ -n "$tf" ]]; then rm -f "$tf" || true; fi
    done
    TMP_FILES=()
}
trap cleanup_tmp EXIT

report_backup_event() {
    local status="$1"
    local artifact="$2"
    local size_bytes="$3"
    local sha256="$4"
    local r2_synced="$5"
    local err_msg="$6"
    local now_ms dur_ms payload
    now_ms="$(date +%s%3N)"
    dur_ms=$((now_ms - START_MS))
    payload="$(python3 -c 'import json,sys; print(json.dumps({
        "job_kind":"pg_dump",
        "status":sys.argv[1],
        "trigger_source":"cron",
        "artifact_name":sys.argv[2],
        "size_bytes":int(sys.argv[3] or 0),
        "checksum_sha256":sys.argv[4],
        "duration_ms":int(sys.argv[5] or 0),
        "encrypted_gpg":True,
        "r2_synced":sys.argv[6] == "true",
        "error_message":sys.argv[7]
    }))' "$status" "$artifact" "$size_bytes" "$sha256" "$dur_ms" "$r2_synced" "$err_msg" 2>/dev/null || true)"
    if [[ -n "$payload" ]]; then
        curl -fsS -m 5 -X POST "$INTERNAL_BACKUP_EVENT_URL" \
            -H "Content-Type: application/json" \
            -d "$payload" >/dev/null 2>&1 || true
    fi
}

on_backup_error() {
    local rc="$2"
    local line="${1:-unknown}"
    # Command substitutions return their status to the parent. Alert only once.
    if (( BASH_SUBSHELL )); then return "$rc"; fi
    cleanup_tmp
    logger -t catavor-backup "backup failed exit=$rc line=$line" || true
    /usr/local/sbin/catavor-r2-sync.py --record-state "{\"ts_utc\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\",\"ok\":false,\"error\":\"exit=${rc} line=${line}\"}" >/dev/null 2>&1 || true
    report_backup_event "failed" "" "0" "" "false" "Backup terenkripsi pg_dump/globals/storage gagal (exit=${rc}, line=${line}). Periksa /var/log/catavor-pg-backup.log."
    BACKUP_PING_URL="$(awk -F= '/^BACKUP_PING_URL=/{print $2; exit}' /etc/catavor/monitor-alert.env 2>/dev/null || true)"
    [[ -n "$BACKUP_PING_URL" ]] && curl -fsS -m 5 "${BACKUP_PING_URL%/}/fail" >/dev/null 2>&1 || true
    /usr/local/sbin/catavor-healthcheck.py --send-alert "[Catavor Backup] FAILED" "Backup terenkripsi DB/Globals/Storage gagal (exit=$rc, line=$line) pada $(date -u +%Y-%m-%dT%H:%M:%SZ). Periksa /var/log/catavor-pg-backup.log." >/dev/null 2>&1 || true
}
trap 'on_backup_error "$LINENO" "$?"' ERR

encrypt_file() {
    local src="$1"
    local dst="$2"
    gpg --batch --yes --pinentry-mode loopback --passphrase-file "$KEY_FILE" \
        --symmetric --cipher-algo AES256 --s2k-mode 3 --s2k-digest-algo SHA512 --s2k-count 65011712 \
        -o "$dst" "$src"
    chmod 0600 "$dst"
}

if [[ ! -f "$KEY_FILE" || ! -s "$KEY_FILE" ]]; then
    echo "Missing encryption key: $KEY_FILE" >&2
    on_backup_error "$LINENO" 1
    exit 1
fi

mkdir -p "$PG_DIR" "$GLOBALS_DIR" "$STORAGE_DIR"
chmod 0700 "$BACKUP_ROOT" "$PG_DIR" "$GLOBALS_DIR" "$STORAGE_DIR"
STAMP="$(date -u +%Y%m%d-%H%M%S)"

# --- A. PostgreSQL database custom dump (verified via pg_restore -l, then encrypted) ---
RAW_DUMP="$PG_DIR/catavor-${STAMP}.dump.tmp"
ENC_DUMP_TMP="$PG_DIR/catavor-${STAMP}.dump.gpg.tmp"
ENC_DUMP="$PG_DIR/catavor-${STAMP}.dump.gpg"
TMP_FILES+=("$RAW_DUMP" "$ENC_DUMP_TMP")

# Opt in after measuring the extra reads on a representative database.
# Only the custom-format dump goes to stdout. psql emits counts on stderr after a successful dump.
if [[ ${CATAVOR_BACKUP_INVENTORY:-0} == 1 ]]; then
    COUNTS_TMP="$ENC_DUMP.inventory.tmp"
    TMP_FILES+=("$COUNTS_TMP")
    su - postgres -c 'psql -XqAt -v ON_ERROR_STOP=1 -d catavor' > "$RAW_DUMP" 2> "$COUNTS_TMP" <<'SQL'
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '30s';
SELECT pg_export_snapshot() AS snap \gset
\setenv CATAVOR_SNAPSHOT :snap
SELECT (SELECT count(*) FROM public.users) AS u,
       (SELECT count(*) FROM public.stores) AS s,
       (SELECT count(*) FROM public.products) AS p,
       (SELECT count(*) FROM public.subscription_plans) AS plans,
       (SELECT count(*) FROM public.activity_logs) AS logs \gset
\! pg_dump -Fc --snapshot="$CATAVOR_SNAPSHOT" -d catavor
\if :SHELL_ERROR
ROLLBACK;
\else
COMMIT;
\warn users=:u
\warn stores=:s
\warn products=:p
\warn subscription_plans=:plans
\warn activity_logs=:logs
\endif
SQL
    # Fail closed on partial dumps, unexpected diagnostics or missing counts.
    awk 'BEGIN {split("users stores products subscription_plans activity_logs", names)}
         $0 !~ ("^" names[NR] "=[0-9]+$") {bad=1}
         END {exit (bad || NR != 5)}' "$COUNTS_TMP"
else
    su - postgres -c "pg_dump -Fc -d catavor" > "$RAW_DUMP"
fi
pg_restore -l "$RAW_DUMP" >/dev/null
encrypt_file "$RAW_DUMP" "$ENC_DUMP_TMP"
rm -f "$RAW_DUMP"
mv "$ENC_DUMP_TMP" "$ENC_DUMP"
chmod 0600 "$ENC_DUMP"

# --- B. PostgreSQL globals (roles/grants) encrypted ---
RAW_GLOBALS="$GLOBALS_DIR/globals-${STAMP}.sql.tmp"
ENC_GLOBALS_TMP="$GLOBALS_DIR/globals-${STAMP}.sql.gpg.tmp"
ENC_GLOBALS="$GLOBALS_DIR/globals-${STAMP}.sql.gpg"
TMP_FILES+=("$RAW_GLOBALS" "$ENC_GLOBALS_TMP")

su - postgres -c "pg_dumpall --globals-only" > "$RAW_GLOBALS"
encrypt_file "$RAW_GLOBALS" "$ENC_GLOBALS_TMP"
rm -f "$RAW_GLOBALS"
mv "$ENC_GLOBALS_TMP" "$ENC_GLOBALS"
chmod 0600 "$ENC_GLOBALS"

# --- C. Local storage assets (/var/lib/catavor/storage & private_storage) compressed + encrypted ---
RAW_STORAGE="$STORAGE_DIR/storage-${STAMP}.tar.zst.tmp"
ENC_STORAGE_TMP="$STORAGE_DIR/storage-${STAMP}.tar.zst.gpg.tmp"
ENC_STORAGE="$STORAGE_DIR/storage-${STAMP}.tar.zst.gpg"
TMP_FILES+=("$RAW_STORAGE" "$ENC_STORAGE_TMP")

tar --zstd --exclude='.catavor-upload-*' -cf "$RAW_STORAGE" -C /var/lib/catavor storage private_storage
encrypt_file "$RAW_STORAGE" "$ENC_STORAGE_TMP"
rm -f "$RAW_STORAGE"
mv "$ENC_STORAGE_TMP" "$ENC_STORAGE"
chmod 0600 "$ENC_STORAGE"

DUMP_SHA="$(sha256sum "$ENC_DUMP" | awk '{print $1}')"
if [[ ${CATAVOR_BACKUP_INVENTORY:-0} == 1 ]]; then
    printf 'sha256=%s\n' "$DUMP_SHA" >> "$COUNTS_TMP"
    chmod 0600 "$COUNTS_TMP"
    mv "$COUNTS_TMP" "$ENC_DUMP.inventory"
fi

# Sync all 3 verified encrypted archives off-site to Cloudflare R2
SYNC_DB="$(/usr/local/sbin/catavor-r2-sync.py --prefix private/backups/postgres "$ENC_DUMP")"
SYNC_GL="$(/usr/local/sbin/catavor-r2-sync.py --prefix private/backups/globals "$ENC_GLOBALS")"
SYNC_ST="$(/usr/local/sbin/catavor-r2-sync.py --prefix private/backups/storage "$ENC_STORAGE")"

# Preserve the previous recovery set if any of the three uploads failed.
find "$PG_DIR" -maxdepth 1 -type f \( -name 'catavor-*.dump.gpg' -o -name 'catavor-*.dump.gpg.inventory' -o -name 'catavor-*.dump' \) -mtime +14 -delete
find "$GLOBALS_DIR" -maxdepth 1 -type f -name 'globals-*.sql.gpg' -mtime +14 -delete
find "$STORAGE_DIR" -maxdepth 1 -type f -name 'storage-*.tar.zst.gpg' -mtime +14 -delete

DUMP_BYTES="$(stat -c%s "$ENC_DUMP")"
TS_NOW="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
/usr/local/sbin/catavor-r2-sync.py --record-state "{\"ts_utc\":\"${TS_NOW}\",\"ok\":true,\"dump_file\":\"$(basename "$ENC_DUMP")\",\"dump_bytes\":${DUMP_BYTES},\"dump_sha256\":\"${DUMP_SHA}\"}" >/dev/null
report_backup_event "success" "$(basename "$ENC_DUMP")" "$DUMP_BYTES" "$DUMP_SHA" "true" ""

BACKUP_PING_URL="$(awk -F= '/^BACKUP_PING_URL=/{print $2; exit}' /etc/catavor/monitor-alert.env 2>/dev/null || true)"
[[ -n "$BACKUP_PING_URL" ]] && curl -fsS -m 5 "$BACKUP_PING_URL" >/dev/null 2>&1 || true
echo "OK db=${ENC_DUMP} (${DUMP_BYTES}B) globals=${ENC_GLOBALS} storage=${ENC_STORAGE}"
echo "$SYNC_DB"
echo "$SYNC_GL"
echo "$SYNC_ST"
