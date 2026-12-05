#!/usr/bin/env bash
set -euo pipefail

# Daily physical PostgreSQL 17 basebackup for Point-in-Time Recovery (PITR).
# Produces a zstd-compressed tar basebackup via pg_basebackup, encrypts it with
# GPG AES-256 using /etc/catavor/backup-encryption.key, uploads it to isolated
# Cloudflare R2 (private/backups/pitr/basebackups/), and enforces retention.

BACKUP_ROOT="${BACKUP_ROOT:-/var/backups/catavor}"
BASE_DIR="${BACKUP_ROOT}/basebackups"
KEY_FILE="${KEY_FILE:-/etc/catavor/backup-encryption.key}"
PITR_R2_BIN="${PITR_R2_BIN:-/usr/local/sbin/catavor-pitr-r2.py}"
RETENTION_DAYS="${PITR_RETENTION_DAYS:-14}"
LOCAL_RETAIN_DAYS="${PITR_LOCAL_BASE_RETAIN_DAYS:-3}"

TMP_BASE=""
RAW_TAR=""
ENC_TMP=""

cleanup() {
  [ -n "$TMP_BASE" ] && rm -rf "$TMP_BASE" || true
  [ -n "$RAW_TAR" ] && rm -f "$RAW_TAR" || true
  [ -n "$ENC_TMP" ] && rm -f "$ENC_TMP" || true
}

on_error() {
  local rc=$?
  local line="${1:-unknown}"
  cleanup
  logger -t catavor-pitr-basebackup "basebackup failed exit=${rc} line=${line}" || true
  if [ -x /usr/local/sbin/catavor-healthcheck.py ]; then
    /usr/local/sbin/catavor-healthcheck.py --send-alert "[Catavor PITR] Basebackup FAILED" "Physical pg_basebackup gagal (exit=${rc}, line=${line}) pada $(date -u +%Y-%m-%dT%H:%M:%SZ). Periksa journalctl -u catavor-pitr-basebackup.service." >/dev/null 2>&1 || true
  fi
  exit "$rc"
}
trap 'on_error "$LINENO"' ERR
trap cleanup EXIT

if [ "$(id -u)" -ne 0 ]; then
  echo "ERROR: run as root" >&2
  exit 1
fi

if [ ! -f "$KEY_FILE" ]; then
  echo "ERROR: missing encryption key: ${KEY_FILE}" >&2
  exit 1
fi

umask 077
mkdir -p "$BASE_DIR"
chmod 0700 "$BASE_DIR"

STAMP="$(date -u +%Y%m%d-%H%M%S)"
TMP_BASE="$(mktemp -d /var/tmp/catavor_pitr_base_XXXXXX)"
chown postgres:postgres "$TMP_BASE"
chmod 0700 "$TMP_BASE"

RAW_TAR="/var/tmp/pitr-base-${STAMP}.tar.$$"
ENC_TMP="${BASE_DIR}/.pitr-base-${STAMP}.tar.gpg.tmp.$$"
ENC_FINAL="${BASE_DIR}/pitr-base-${STAMP}.tar.gpg"

sudo -u postgres pg_basebackup \
  --pgdata="$TMP_BASE" \
  --format=tar \
  --compress=zstd:3 \
  --wal-method=fetch \
  --checkpoint=fast

if [ ! -s "${TMP_BASE}/base.tar.zst" ] || [ ! -s "${TMP_BASE}/backup_manifest" ]; then
  echo "ERROR: pg_basebackup missing base.tar.zst or backup_manifest" >&2
  exit 1
fi

tar -cf "$RAW_TAR" -C "$TMP_BASE" .
rm -rf "$TMP_BASE"
TMP_BASE=""

gpg --batch --yes --pinentry-mode loopback --passphrase-file "$KEY_FILE" \
  --symmetric --cipher-algo AES256 --s2k-mode 3 --s2k-digest-algo SHA512 --s2k-count 65011712 \
  -o "$ENC_TMP" "$RAW_TAR"
rm -f "$RAW_TAR"
RAW_TAR=""

chmod 0600 "$ENC_TMP"
mv -f "$ENC_TMP" "$ENC_FINAL"
ENC_TMP=""

"$PITR_R2_BIN" upload-basebackup "$ENC_FINAL"
"$PITR_R2_BIN" prune-remote --retention-days "$RETENTION_DAYS"

# Prune old local encrypted basebackups > LOCAL_RETAIN_DAYS while always keeping newest 2
mapfile -t LOCAL_BASES < <(find "$BASE_DIR" -maxdepth 1 -type f -name 'pitr-base-*.tar.gpg' -printf '%T@ %p\n' | sort -nr | cut -d' ' -f2-)
if [ "${#LOCAL_BASES[@]}" -gt 2 ]; then
  CUTOFF_EPOCH="$(( $(date +%s) - LOCAL_RETAIN_DAYS * 86400 ))"
  for (( i=2; i<${#LOCAL_BASES[@]}; i++ )); do
    f="${LOCAL_BASES[$i]}"
    mtime="$(stat -c %Y "$f" 2>/dev/null || echo 0)"
    if [ "$mtime" -lt "$CUTOFF_EPOCH" ]; then
      rm -f "$f"
    fi
  done
fi

echo "PITR_BASEBACKUP_OK file=$(basename "$ENC_FINAL") bytes=$(stat -c %s "$ENC_FINAL")"
