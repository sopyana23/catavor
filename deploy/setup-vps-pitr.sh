#!/usr/bin/env bash
set -euo pipefail

# Installs and activates PostgreSQL 17 Point-in-Time Recovery (PITR) on Ubuntu 24.04 VPS:
#   - archive_mode = on, archive_timeout = 240s, summarize_wal = on
#   - Decoupled postgres-owned local WAL spool (/var/lib/postgresql/17/wal_spool)
#   - Root-only 60s GPG-AES256 + Cloudflare R2 WAL shipper (RPO < 5 minutes)
#   - Daily encrypted physical pg_basebackup -> Cloudflare R2 + 14-day retention
#   - Weekly R2 PITR restore drill (writes a marker and requests a WAL switch on the source)
#   - Node-Exporter textfile metrics + Prometheus alert rules (11 total rules)

DRY_RUN="${DRY_RUN:-0}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PITR_SRC_DIR="${PITR_SRC_DIR:-${SCRIPT_DIR}/pitr}"
MON_SRC_DIR="${MON_SRC_DIR:-${SCRIPT_DIR}/monitoring}"
PG_CONF_DIR="${PG_CONF_DIR:-/etc/postgresql/17/main/conf.d}"
WAL_SPOOL_DIR="${WAL_SPOOL_DIR:-/var/lib/postgresql/17/wal_spool}"

REQUIRED_PITR_FILES=(
  "98-catavor-pitr.conf"
  "catavor-wal-archive-spool.sh"
  "catavor-pitr-r2.py"
  "catavor-pitr-basebackup.sh"
  "catavor-wal-shipper.service"
  "catavor-wal-shipper.timer"
  "catavor-pitr-basebackup.service"
  "catavor-pitr-basebackup.timer"
  "catavor-pitr-drill.service"
  "catavor-pitr-drill.timer"
)

for f in "${REQUIRED_PITR_FILES[@]}"; do
  if [ ! -f "${PITR_SRC_DIR}/${f}" ]; then
    echo "ERROR: missing required PITR asset: ${PITR_SRC_DIR}/${f}" >&2
    exit 1
  fi
done
if [ ! -f "${SCRIPT_DIR}/run-pitr-restore-drill.sh" ]; then
  echo "ERROR: missing ${SCRIPT_DIR}/run-pitr-restore-drill.sh" >&2
  exit 1
fi

if [ "$DRY_RUN" = "1" ]; then
  echo "[DRY_RUN] Validated all ${#REQUIRED_PITR_FILES[@]} PITR assets in ${PITR_SRC_DIR} and run-pitr-restore-drill.sh"
  exit 0
fi

if [ "$(id -u)" -ne 0 ]; then
  echo "ERROR: run as root (sudo bash deploy/setup-vps-pitr.sh)" >&2
  exit 1
fi

for req_bin in pg_basebackup zstd gpg python3 /usr/lib/postgresql/17/bin/pg_verifybackup; do
  if ! command -v "$req_bin" >/dev/null 2>&1; then
    echo "ERROR: missing required binary: ${req_bin}" >&2
    exit 1
  fi
done

if [ ! -f /etc/catavor/backup-encryption.key ]; then
  echo "ERROR: missing /etc/catavor/backup-encryption.key" >&2
  exit 1
fi

# Check the same default configuration paths used by the installed services.
env -i PATH=/usr/bin:/bin /usr/bin/python3 -I -B "${PITR_SRC_DIR}/catavor-pitr-r2.py" check-config

echo "=== 1. Preparing isolated spool, archive, and textfile directories ==="
mkdir -p "$WAL_SPOOL_DIR"
chown postgres:postgres "$WAL_SPOOL_DIR"
chmod 0700 "$WAL_SPOOL_DIR"

mkdir -p /var/backups/catavor/basebackups /var/backups/catavor/wal_archive
chmod 0700 /var/backups/catavor/basebackups /var/backups/catavor/wal_archive

mkdir -p /var/lib/prometheus/node-exporter
chown prometheus:prometheus /var/lib/prometheus/node-exporter
chmod 0755 /var/lib/prometheus/node-exporter

echo "=== 2. Installing PITR scripts and systemd units ==="
install -o root -g root -m 0755 "${PITR_SRC_DIR}/catavor-wal-archive-spool.sh" /usr/local/sbin/catavor-wal-archive-spool.sh
install -o root -g root -m 0700 "${PITR_SRC_DIR}/catavor-pitr-r2.py" /usr/local/sbin/catavor-pitr-r2.py
install -o root -g root -m 0700 "${PITR_SRC_DIR}/catavor-pitr-basebackup.sh" /usr/local/sbin/catavor-pitr-basebackup.sh
install -o root -g root -m 0700 "${SCRIPT_DIR}/run-pitr-restore-drill.sh" /usr/local/sbin/catavor-run-pitr-restore-drill.sh

for unit in \
  catavor-wal-shipper.service \
  catavor-wal-shipper.timer \
  catavor-pitr-basebackup.service \
  catavor-pitr-basebackup.timer \
  catavor-pitr-drill.service \
  catavor-pitr-drill.timer; do
  install -o root -g root -m 0644 "${PITR_SRC_DIR}/${unit}" "/etc/systemd/system/${unit}"
done

echo "=== 3. Configuring PostgreSQL 17 PITR drop-in and restarting postgresql ==="
install -o postgres -g postgres -m 0644 "${PITR_SRC_DIR}/98-catavor-pitr.conf" "${PG_CONF_DIR}/98-catavor-pitr.conf"
systemctl restart postgresql

for i in $(seq 1 20); do
  if sudo -u postgres pg_isready -q; then
    break
  fi
  sleep 1
done
sudo -u postgres pg_isready -q

echo "=== 4. Enabling node-exporter textfile collector & updated Prometheus alert rules ==="
cat > /etc/default/prometheus-node-exporter <<'EOF'
ARGS="--web.listen-address=127.0.0.1:9100 --collector.textfile.directory=/var/lib/prometheus/node-exporter"
EOF
systemctl restart prometheus-node-exporter.service

if [ -f "${MON_SRC_DIR}/catavor_alerts.yml" ] && [ -d /etc/prometheus/rules ]; then
  install -o root -g prometheus -m 0644 "${MON_SRC_DIR}/catavor_alerts.yml" /etc/prometheus/rules/catavor_alerts.yml
  promtool check rules /etc/prometheus/rules/catavor_alerts.yml
  systemctl reload prometheus.service || systemctl restart prometheus.service
fi

echo "=== 5. Enabling PITR systemd timers ==="
systemctl daemon-reload
systemctl enable --now catavor-wal-shipper.timer catavor-pitr-basebackup.timer catavor-pitr-drill.timer

echo "=== 6. Taking initial encrypted physical basebackup & shipping first WAL segment ==="
/usr/local/sbin/catavor-pitr-basebackup.sh
sudo -u postgres psql -tAc "SELECT pg_switch_wal();" >/dev/null
sleep 2
/usr/local/sbin/catavor-pitr-r2.py ship-spool

echo "=== 7. Live PITR verification summary ==="
sudo -u postgres psql -tAc "SELECT name || '=' || setting FROM pg_settings WHERE name IN ('wal_level','archive_mode','archive_timeout','summarize_wal') ORDER BY name;"
sudo -u postgres psql -tAc "SELECT 'ARCHIVED_COUNT=' || archived_count || ' FAILED_COUNT=' || failed_count FROM pg_stat_archiver;"
/usr/local/sbin/catavor-pitr-r2.py list-pitr
echo "APP_HEALTHZ=$(curl -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:8000/healthz)"
echo "APP_READYZ=$(curl -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:8000/readyz)"
echo "PITR_SETUP_OK"
