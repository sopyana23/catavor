#!/usr/bin/env bash
set -euo pipefail

# Non-destructive PostgreSQL 17 Disaster Recovery (RPO/RTO) verification drill.
# Dumps the live database to a private temporary custom-format archive, restores
# it into an ephemeral database, validates table and core row-count parity, and
# cleans up both the temporary dump and ephemeral database unconditionally on exit.
# Zero secrets are printed to stdout/stderr.

DRY_RUN="${DRY_RUN:-0}"
PG_DB="${PG_DB:-catavor}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/catavor}"

if [ "$DRY_RUN" = "1" ]; then
  echo "[DRY_RUN] verify-pg-backup-restore.sh validated (PG_DB=${PG_DB}, BACKUP_DIR=${BACKUP_DIR})"
  exit 0
fi

if [ "$(id -u)" -ne 0 ]; then
  echo "ERROR: run as root (sudo bash deploy/verify-pg-backup-restore.sh)" >&2
  exit 1
fi

umask 077
DR_DB="catavor_dr_drill_$$"
TMP_DUMP="/tmp/catavor_dr_drill_$$.dump"

cleanup() {
  rm -f "$TMP_DUMP" || true
  sudo -u postgres psql -v ON_ERROR_STOP=0 -q -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${DR_DB}' AND pid <> pg_backend_pid();" >/dev/null 2>&1 || true
  sudo -u postgres psql -v ON_ERROR_STOP=0 -q -c "DROP DATABASE IF EXISTS ${DR_DB};" >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "=== 1. Checking latest offsite/local scheduled backup age (RPO probe) ==="
if [ -d "$BACKUP_DIR" ]; then
  LATEST_FILE="$(find "$BACKUP_DIR" -maxdepth 3 -type f \( -name '*.gpg' -o -name '*.dump' -o -name '*.sql.gz' -o -name '*.zst' \) -printf '%T@ %p\n' 2>/dev/null | sort -nr | head -n 1 | cut -d' ' -f2- || true)"
  if [ -n "$LATEST_FILE" ] && [ -f "$LATEST_FILE" ]; then
    NOW_EPOCH="$(date +%s)"
    FILE_EPOCH="$(stat -c %Y "$LATEST_FILE")"
    FILE_BYTES="$(stat -c %s "$LATEST_FILE")"
    AGE_SEC="$((NOW_EPOCH - FILE_EPOCH))"
    echo "LATEST_BACKUP_FILE=$(basename "$LATEST_FILE")"
    echo "LATEST_BACKUP_BYTES=${FILE_BYTES}"
    echo "LATEST_BACKUP_AGE_SECONDS=${AGE_SEC}"
  else
    echo "LATEST_BACKUP_FILE=none_found"
    echo "LATEST_BACKUP_AGE_SECONDS=-1"
  fi
else
  echo "LATEST_BACKUP_FILE=dir_missing"
  echo "LATEST_BACKUP_AGE_SECONDS=-1"
fi

echo "=== 2. Running custom-format pg_dump on ${PG_DB} ==="
T0="$(date +%s%3N)"
sudo -u postgres pg_dump -Fc --compress=6 "$PG_DB" -f "$TMP_DUMP"
T1="$(date +%s%3N)"
DUMP_BYTES="$(stat -c %s "$TMP_DUMP")"
DUMP_MS="$((T1 - T0))"
echo "DUMP_BYTES=${DUMP_BYTES}"
echo "DUMP_MS=${DUMP_MS}"

echo "=== 3. Restoring dump into ephemeral database ${DR_DB} ==="
sudo -u postgres createdb "$DR_DB"
T2="$(date +%s%3N)"
sudo -u postgres pg_restore -d "$DR_DB" --no-owner --no-privileges --exit-on-error "$TMP_DUMP"
T3="$(date +%s%3N)"
RESTORE_MS="$((T3 - T2))"
TOTAL_RTO_MS="$((T3 - T0))"
echo "RESTORE_MS=${RESTORE_MS}"
echo "TOTAL_RTO_MS=${TOTAL_RTO_MS}"

echo "=== 4. Verifying table count and core row-count parity ==="
TABLES_ORIG="$(sudo -u postgres psql -tA -d "$PG_DB" -c "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE';")"
TABLES_RESTORED="$(sudo -u postgres psql -tA -d "$DR_DB" -c "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE';")"
echo "TABLES_ORIG=${TABLES_ORIG}"
echo "TABLES_RESTORED=${TABLES_RESTORED}"
if [ "$TABLES_ORIG" != "$TABLES_RESTORED" ]; then
  echo "ERROR: table count mismatch (${TABLES_ORIG} vs ${TABLES_RESTORED})" >&2
  exit 1
fi

for tbl in users stores products subscription_plans activity_logs; do
  c_orig="$(sudo -u postgres psql -tA -d "$PG_DB" -c "SELECT count(*) FROM public.${tbl};")"
  c_rest="$(sudo -u postgres psql -tA -d "$DR_DB" -c "SELECT count(*) FROM public.${tbl};")"
  echo "ROW_PARITY_${tbl}=${c_orig}/${c_rest}"
  if [ "$c_orig" != "$c_rest" ]; then
    echo "ERROR: row count mismatch on public.${tbl} (${c_orig} vs ${c_rest})" >&2
    exit 1
  fi
done

echo "SCHEDULED_DUMP_RESTORE=NOT_TESTED"
echo "DR_RESTORE_DRILL=PASSED"
