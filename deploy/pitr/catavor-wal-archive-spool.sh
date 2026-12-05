#!/usr/bin/env bash
set -euo pipefail

# Stage 1 of Catavor PG17 PITR WAL archiving (executed by OS user postgres).
# Compresses completed WAL / .history / .backup files atomically into a
# postgres-owned spool directory without ever exposing R2 or GPG secrets
# to the PostgreSQL service account.

if [ "$#" -ne 2 ]; then
  echo "Usage: $0 <wal_source_path> <wal_file_name>" >&2
  exit 2
fi

WAL_PATH="$1"
WAL_NAME="$2"
SPOOL_DIR="${WAL_SPOOL_DIR:-/var/lib/postgresql/17/wal_spool}"
MIN_FREE_KB="${WAL_MIN_FREE_KB:-1048576}"

if [ -z "$WAL_NAME" ] || [[ ! "$WAL_NAME" =~ ^[0-9A-Za-z._-]+$ ]] || [[ "$WAL_NAME" == *".."* ]]; then
  logger -t catavor-wal-spool "REJECTED invalid WAL filename: ${WAL_NAME}" || true
  exit 2
fi

if [ ! -f "$WAL_PATH" ] || [ ! -r "$WAL_PATH" ]; then
  logger -t catavor-wal-spool "ERROR unreadable WAL source: ${WAL_PATH}" || true
  exit 1
fi

if [ ! -d "$SPOOL_DIR" ]; then
  logger -t catavor-wal-spool "ERROR missing spool directory: ${SPOOL_DIR}" || true
  exit 1
fi

DST="${SPOOL_DIR}/${WAL_NAME}.zst"
TMP="${SPOOL_DIR}/.${WAL_NAME}.zst.tmp.$$"

# Idempotent per PostgreSQL archive_command contract
if [ -s "$DST" ]; then
  exit 0
fi

# Safety guard: refuse spooling if root filesystem has < 1 GB free so PG retains WAL safely in pg_wal
AVAIL_KB="$(df -Pk "$SPOOL_DIR" | awk 'NR==2 {print $4}')"
if [ -z "$AVAIL_KB" ] || [ "$AVAIL_KB" -lt "$MIN_FREE_KB" ]; then
  logger -t catavor-wal-spool "CRITICAL low disk (${AVAIL_KB:-0} KB < ${MIN_FREE_KB} KB), deferring archive of ${WAL_NAME}" || true
  exit 1
fi

umask 077
trap 'rm -f "$TMP" || true' EXIT

zstd -q -3 -f "$WAL_PATH" -o "$TMP"
chmod 0600 "$TMP"
mv -f "$TMP" "$DST"
trap - EXIT
