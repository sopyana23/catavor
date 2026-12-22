#!/usr/bin/env bash
set -euo pipefail

# PostgreSQL 17 Offsite R2 PITR Restore Drill. Switches WAL and optionally writes unique markers.
# Downloads the latest GPG-encrypted physical pg_basebackup + GPG-encrypted WAL
# segments DIRECTLY from Cloudflare R2 (zero reads from local /var/backups),
# starts an isolated ephemeral PG17 instance on 127.0.0.1:55432, verifies
# Point-in-Time Recovery (recovery_target_time) and schema counts, reports sample row counts,
# records RTO metrics to Prometheus textfile collector, and cleans up unconditionally.

DRY_RUN="${DRY_RUN:-0}"
INJECT_MARKERS=0
DRILL_PORT="${DRILL_PORT:-55432}"
PG_BIN_DIR="${PG_BIN_DIR:-/usr/lib/postgresql/17/bin}"
PITR_R2_BIN="${PITR_R2_BIN:-/usr/local/sbin/catavor-pitr-r2.py}"
PG_DB="${PG_DB:-catavor}"
PROMOTE_WAIT_TIMEOUT_SEC="${PROMOTE_WAIT_TIMEOUT_SEC:-600}"
INTERNAL_BACKUP_EVENT_URL="${CATAVOR_INTERNAL_BACKUP_EVENT_URL:-http://127.0.0.1:8000/internal/ops/backup-event}"

report_drill_event() {
  local status="$1"
  local dur_ms="$2"
  local err_msg="$3"
  local payload
  payload="$(python3 -c 'import json,sys; print(json.dumps({
    "job_kind":"pitr_restore_drill",
    "status":sys.argv[1],
    "trigger_source":"systemd_timer",
    "artifact_name":"offsite-r2-pitr-drill",
    "size_bytes":0,
    "checksum_sha256":"",
    "duration_ms":int(sys.argv[2] or 0),
    "encrypted_gpg":True,
    "r2_synced":True,
    "error_message":sys.argv[3]
  }))' "$status" "$dur_ms" "$err_msg" 2>/dev/null || true)"
  if [ -n "$payload" ]; then
    curl -fsS -m 5 -X POST "$INTERNAL_BACKUP_EVENT_URL" \
      -H "Content-Type: application/json" \
      -d "$payload" >/dev/null 2>&1 || true
  fi
}

for arg in "$@"; do
  case "$arg" in
    --inject-pit-markers) INJECT_MARKERS=1 ;;
    --dry-run) DRY_RUN=1 ;;
    *)
      echo "Unknown option: $arg (supported: --inject-pit-markers, --dry-run)" >&2
      exit 2
      ;;
  esac
done

if [ "$DRY_RUN" = "1" ]; then
  echo "[DRY_RUN] run-pitr-restore-drill.sh validated (DRILL_PORT=${DRILL_PORT}, PG_DB=${PG_DB}, INJECT_MARKERS=${INJECT_MARKERS})"
  exit 0
fi

if [ "$(id -u)" -ne 0 ]; then
  echo "ERROR: run as root (sudo bash deploy/run-pitr-restore-drill.sh [--inject-pit-markers])" >&2
  exit 1
fi

umask 077
WORK_DIR="$(mktemp -d /var/tmp/catavor_pitr_drill_XXXXXX)"
DRILL_PGDATA="${WORK_DIR}/pgdata"
DRILL_WAL_DIR="${WORK_DIR}/wal"
DRILL_SOCK_DIR="${WORK_DIR}/sock"
DRILL_LOG="${WORK_DIR}/pg_drill.log"
T_START_MS="$(date +%s%3N)"
DRILL_PASSED=0
START_ATTEMPTED=0
MARKER_CREATED=0
MARKER_SCHEMA="_ops_pitr_$(tr -d '-' </proc/sys/kernel/random/uuid)"
[[ "$MARKER_SCHEMA" =~ ^_ops_pitr_[0-9a-f]{32}$ ]] || exit 1

create_markers() {
  sudo -u postgres psql -X -d "$PG_DB" -v ON_ERROR_STOP=1 -q -1 -v schema="$MARKER_SCHEMA" -f - <<'SQL'
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '5s';
CREATE SCHEMA :"schema";
CREATE TABLE :"schema".probe (phase text PRIMARY KEY);
INSERT INTO :"schema".probe VALUES ('before_target');
SQL
  MARKER_CREATED=1
}

remove_markers() {
  [[ "$MARKER_CREATED" == 1 ]] || return 0
  sudo -u postgres psql -X -d "$PG_DB" -v ON_ERROR_STOP=1 -q -1 -v schema="$MARKER_SCHEMA" -f - <<'SQL' || return 1
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '5s';
DROP TABLE :"schema".probe RESTRICT;
DROP SCHEMA :"schema" RESTRICT;
SQL
  MARKER_CREATED=0
}

stop_drill() {
  if [[ "$START_ATTEMPTED" == 1 && -f "$DRILL_PGDATA/postmaster.pid" ]]; then
    sudo -u postgres "$PG_BIN_DIR/pg_ctl" -D "$DRILL_PGDATA" -m fast -w -t 30 stop >/dev/null 2>&1 || return 1
  fi
  START_ATTEMPTED=0
}

cleanup() {
  remove_markers || echo "HOLD: marker cleanup requires operator review ($MARKER_SCHEMA)" >&2
  if stop_drill; then
    rm -rf -- "$WORK_DIR"
  else
    echo "HOLD: verify isolated instance shutdown before removing $WORK_DIR" >&2
  fi
  if [ "$DRILL_PASSED" -ne 1 ] && [ -x "$PITR_R2_BIN" ]; then
    local now_ms
    now_ms="$(date +%s%3N)"
    "$PITR_R2_BIN" record-drill --ok 0 --rto-ms "$((now_ms - T_START_MS))" >/dev/null 2>&1 || true
    report_drill_event "failed" "$((now_ms - T_START_MS))" "Uji restore PITR mingguan dari Cloudflare R2 gagal. Periksa journalctl -u catavor-pitr-drill.service."
  fi
}
trap cleanup EXIT

TARGET_TIME_UTC=""

if [ "$INJECT_MARKERS" -eq 1 ]; then
  echo "=== 1. Injecting isolated PITR precision markers (before_target vs after_target) ==="
  create_markers
  sleep 1
  TARGET_TIME_UTC="$(sudo -u postgres psql -d "$PG_DB" -tAc "SELECT to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS.US+00');")"
  sleep 2
  sudo -u postgres psql -X -d "$PG_DB" -v ON_ERROR_STOP=1 -q -c "INSERT INTO ${MARKER_SCHEMA}.probe (phase) VALUES ('after_target_accidental_write');"
  sudo -u postgres psql -d "$PG_DB" -tAc "SELECT pg_switch_wal();" >/dev/null
  sleep 2
  "$PITR_R2_BIN" ship-spool
  remove_markers
  echo "PITR_TARGET_TIME_UTC=${TARGET_TIME_UTC}"
else
  echo "=== 1. Forcing fresh WAL switch and shipping to Cloudflare R2 ==="
  sudo -u postgres psql -d "$PG_DB" -tAc "SELECT pg_switch_wal();" >/dev/null
  sleep 2
  "$PITR_R2_BIN" ship-spool
  # Tanpa --inject-pit-markers, DB produksi mungkin idle sebelum timestamp saat ini sehingga
  # recovery_target_time=<now> memicu FATAL recovery ended before target was reached.
  # Kosongkan TARGET_TIME_UTC agar PG17 memutar seluruh WAL arsip hingga akhir lalu promote.
  TARGET_TIME_UTC=""
  echo "PITR_TARGET_TIME_UTC=(latest_archived_wal)"
fi

echo "=== 2. Staging encrypted basebackup + WAL segments DIRECTLY from Cloudflare R2 ==="
T_RTO_START_MS="$(date +%s%3N)"
"$PITR_R2_BIN" stage-r2-recovery --work-dir "$WORK_DIR"

if [[ -e "$DRILL_PGDATA/postmaster.pid" || -L "$DRILL_PGDATA/postmaster.pid" ]]; then
  echo "ERROR: unexpected PID file in restored archive" >&2
  exit 1
fi
mkdir -p "$DRILL_SOCK_DIR"
chmod 0700 "$WORK_DIR" "$DRILL_PGDATA" "$DRILL_WAL_DIR" "$DRILL_SOCK_DIR"

echo "=== 3. Configuring ephemeral PG17 recovery instance on 127.0.0.1:${DRILL_PORT} ==="
cat > "${DRILL_PGDATA}/pg_hba.conf" <<'EOF'
local   all             postgres                                peer
host    all             all             127.0.0.1/32            reject
host    all             all             ::1/128                 reject
EOF
: > "${DRILL_PGDATA}/pg_ident.conf"

cat > "${DRILL_PGDATA}/postgresql.conf" <<EOF
data_directory = '${DRILL_PGDATA}'
hba_file = '${DRILL_PGDATA}/pg_hba.conf'
ident_file = '${DRILL_PGDATA}/pg_ident.conf'
port = ${DRILL_PORT}
listen_addresses = '127.0.0.1'
unix_socket_directories = '${DRILL_SOCK_DIR}'
ssl = off
shared_buffers = 256MB
max_connections = 200
hot_standby = on
logging_collector = off
archive_mode = off
archive_command = ''
restore_command = 'cp "${DRILL_WAL_DIR}/%f" "%p"'
recovery_target_action = 'promote'
EOF
if [ -n "$TARGET_TIME_UTC" ]; then
  echo "recovery_target_time = '${TARGET_TIME_UTC}'" >> "${DRILL_PGDATA}/postgresql.conf"
fi
rm -f "${DRILL_PGDATA}/postgresql.auto.conf"
chmod 0600 "${DRILL_PGDATA}/postgresql.conf" "${DRILL_PGDATA}/pg_hba.conf" "${DRILL_PGDATA}/pg_ident.conf"
touch "${DRILL_PGDATA}/recovery.signal"
chown -R postgres:postgres "$WORK_DIR"

T_REPLAY_START_MS="$(date +%s%3N)"
START_ATTEMPTED=1
if ! sudo -u postgres PGHOST="$DRILL_SOCK_DIR" "${PG_BIN_DIR}/pg_ctl" -D "$DRILL_PGDATA" -l "$DRILL_LOG" -w -t 60 start >/dev/null; then
  echo "ERROR: pg_ctl failed to start ephemeral PG17 drill instance; log tail:" >&2
  tail -n 60 "$DRILL_LOG" >&2 || true
  exit 1
fi

PROMOTED=0
for _ in $(seq 1 "$PROMOTE_WAIT_TIMEOUT_SEC"); do
  if ! sudo -u postgres "${PG_BIN_DIR}/pg_ctl" -D "$DRILL_PGDATA" status >/dev/null 2>&1; then
    echo "ERROR: ephemeral PG17 process stopped before promotion; log tail:" >&2
    tail -n 60 "$DRILL_LOG" >&2 || true
    exit 1
  fi
  IN_REC="$(sudo -u postgres psql -h "$DRILL_SOCK_DIR" -p "$DRILL_PORT" -d "$PG_DB" -tAc "SELECT pg_is_in_recovery();" 2>/dev/null || echo "t")"
  if [ "$IN_REC" = "f" ]; then
    PROMOTED=1
    break
  fi
  sleep 1
done
if [ "$PROMOTED" -ne 1 ]; then
  echo "ERROR: ephemeral PG17 drill instance did not finish promotion within timeout" >&2
  tail -n 40 "$DRILL_LOG" >&2 || true
  exit 1
fi
T_PROMOTED_MS="$(date +%s%3N)"
REPLAY_PROMOTE_MS="$((T_PROMOTED_MS - T_REPLAY_START_MS))"
TOTAL_PITR_RTO_MS="$((T_PROMOTED_MS - T_RTO_START_MS))"
echo "REPLAY_PROMOTE_MS=${REPLAY_PROMOTE_MS}"
echo "TOTAL_PITR_RTO_MS=${TOTAL_PITR_RTO_MS}"

echo "=== 4. Verifying Point-in-Time precision and schema counts (live rows are informational) ==="
if [ "$INJECT_MARKERS" -eq 1 ]; then
  BEFORE_ROWS="$(sudo -u postgres psql -X -h "$DRILL_SOCK_DIR" -p "$DRILL_PORT" -d "$PG_DB" -tAc "SELECT COUNT(*) FROM ${MARKER_SCHEMA}.probe WHERE phase = 'before_target';")"
  AFTER_ROWS="$(sudo -u postgres psql -X -h "$DRILL_SOCK_DIR" -p "$DRILL_PORT" -d "$PG_DB" -tAc "SELECT COUNT(*) FROM ${MARKER_SCHEMA}.probe WHERE phase = 'after_target_accidental_write';")"
  echo "BEFORE_TARGET_ROWS=${BEFORE_ROWS}"
  echo "AFTER_TARGET_ROWS=${AFTER_ROWS}"
  if [ "$BEFORE_ROWS" != "1" ] || [ "$AFTER_ROWS" != "0" ]; then
    echo "ERROR: PITR target precision failed (expected before=1 after=0, got before=${BEFORE_ROWS} after=${AFTER_ROWS})" >&2
    exit 1
  fi
fi

TABLES_ORIG="$(sudo -u postgres psql -d "$PG_DB" -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE';")"
TABLES_RESTORED="$(sudo -u postgres psql -h "$DRILL_SOCK_DIR" -p "$DRILL_PORT" -d "$PG_DB" -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE';")"
MIGS_ORIG="$(sudo -u postgres psql -d "$PG_DB" -tAc "SELECT count(*) FROM schema_migrations;")"
MIGS_RESTORED="$(sudo -u postgres psql -h "$DRILL_SOCK_DIR" -p "$DRILL_PORT" -d "$PG_DB" -tAc "SELECT count(*) FROM schema_migrations;")"

echo "TABLES_ORIG=${TABLES_ORIG}"
echo "TABLES_RESTORED=${TABLES_RESTORED}"
echo "MIGRATIONS_ORIG=${MIGS_ORIG}"
echo "MIGRATIONS_RESTORED=${MIGS_RESTORED}"

if [ "$TABLES_ORIG" != "$TABLES_RESTORED" ] || [ "$MIGS_ORIG" != "$MIGS_RESTORED" ]; then
  echo "ERROR: schema/migration parity mismatch" >&2
  exit 1
fi

for tbl in users stores products subscription_plans subscription_orders; do
  c_orig="$(sudo -u postgres psql -d "$PG_DB" -tAc "SELECT count(*) FROM public.${tbl};")"
  c_rest="$(sudo -u postgres psql -h "$DRILL_SOCK_DIR" -p "$DRILL_PORT" -d "$PG_DB" -tAc "SELECT count(*) FROM public.${tbl};")"
  echo "ROW_PARITY_${tbl}=${c_orig}/${c_rest}"
done

stop_drill
"$PITR_R2_BIN" record-drill --ok 1 --rto-ms "$TOTAL_PITR_RTO_MS"
DRILL_PASSED=1
report_drill_event "success" "$TOTAL_PITR_RTO_MS" ""
echo "OFFSITE_R2_PITR_DRILL=PASSED"
