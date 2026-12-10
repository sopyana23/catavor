#!/usr/bin/env bash
set -euo pipefail

# Installs and hardens loopback-only Prometheus + Node Exporter + Alertmanager
# + Telegram topic relay on Ubuntu 24.04 VPS for Catavor production monitoring.
# Zero secrets are printed to stdout/stderr.

DRY_RUN="${DRY_RUN:-0}"
ENV_FILE="${ENV_FILE:-/etc/catavor/.env.production}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MON_SRC_DIR="${MON_SRC_DIR:-${SCRIPT_DIR}/monitoring}"

if [ ! -d "$MON_SRC_DIR" ]; then
  echo "ERROR: monitoring config directory not found: $MON_SRC_DIR" >&2
  exit 1
fi

for f in prometheus.yml catavor_alerts.yml alertmanager.yml catavor-alert-relay.py catavor-alert-relay.service; do
  if [ ! -f "${MON_SRC_DIR}/${f}" ]; then
    echo "ERROR: missing required monitoring asset: ${MON_SRC_DIR}/${f}" >&2
    exit 1
  fi
done

if [ "$DRY_RUN" = "1" ]; then
  echo "[DRY_RUN] Validated monitoring assets in $MON_SRC_DIR"
  exit 0
fi

if [ "$(id -u)" -ne 0 ]; then
  echo "ERROR: run this script as root (sudo bash deploy/setup-vps-monitoring.sh)" >&2
  exit 1
fi

if [ ! -f "$ENV_FILE" ]; then
  echo "ERROR: production env file not found: $ENV_FILE" >&2
  exit 1
fi

echo "=== 1. Installing Prometheus, Alertmanager, and Node Exporter ==="
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq prometheus prometheus-alertmanager prometheus-node-exporter python3

echo "=== 2. Enforcing strict 127.0.0.1 loopback bindings ==="
cat > /etc/default/prometheus <<'EOF'
ARGS="--config.file=/etc/prometheus/prometheus.yml --storage.tsdb.path=/var/lib/prometheus/metrics2/ --web.listen-address=127.0.0.1:9090 --storage.tsdb.retention.time=15d --storage.tsdb.retention.size=2GB"
EOF

cat > /etc/default/prometheus-alertmanager <<'EOF'
ARGS="--config.file=/etc/prometheus/alertmanager.yml --storage.path=/var/lib/prometheus/alertmanager/ --web.listen-address=127.0.0.1:9093 --cluster.listen-address="
EOF

mkdir -p /var/lib/prometheus/node-exporter
chown prometheus:prometheus /var/lib/prometheus/node-exporter
chmod 0755 /var/lib/prometheus/node-exporter

cat > /etc/default/prometheus-node-exporter <<'EOF'
ARGS="--web.listen-address=127.0.0.1:9100 --collector.textfile.directory=/var/lib/prometheus/node-exporter"
EOF

echo "=== 3. Extracting Telegram error channel variables (0640 root:prometheus, never printed) ==="
mkdir -p /etc/prometheus/rules
TMP_TG_ENV="$(mktemp /etc/prometheus/.catavor-telegram.env.XXXXXX)"
chmod 0640 "$TMP_TG_ENV"
chown root:prometheus "$TMP_TG_ENV"

python3 - "$ENV_FILE" "$TMP_TG_ENV" <<'PY'
import sys

src_path, dst_path = sys.argv[1], sys.argv[2]
allowed = ("TELEGRAM_CHAT_ID", "TELEGRAM_ERR_BOT_TOKEN", "TELEGRAM_ERR_THREAD_ID")
found = {}

with open(src_path, "r", encoding="utf-8", errors="replace") as fh:
    for raw in fh:
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k in allowed:
            found[k] = v

missing = [k for k in ("TELEGRAM_CHAT_ID", "TELEGRAM_ERR_BOT_TOKEN") if not found.get(k)]
if missing:
    print(f"ERROR: missing required Telegram env keys in {src_path}: {', '.join(missing)}", file=sys.stderr)
    sys.exit(1)

with open(dst_path, "w", encoding="utf-8") as out:
    for k in allowed:
        if found.get(k):
            out.write(f"{k}={found[k]}\n")
PY
mv -f "$TMP_TG_ENV" /etc/prometheus/catavor-telegram.env
chmod 0640 /etc/prometheus/catavor-telegram.env
chown root:prometheus /etc/prometheus/catavor-telegram.env

echo "=== 4. Installing Prometheus, Alertmanager, and Relay configurations ==="
install -o root -g prometheus -m 0644 "${MON_SRC_DIR}/prometheus.yml" /etc/prometheus/prometheus.yml
install -o root -g prometheus -m 0644 "${MON_SRC_DIR}/catavor_alerts.yml" /etc/prometheus/rules/catavor_alerts.yml
install -o root -g prometheus -m 0644 "${MON_SRC_DIR}/alertmanager.yml" /etc/prometheus/alertmanager.yml
install -o root -g root -m 0755 "${MON_SRC_DIR}/catavor-alert-relay.py" /usr/local/bin/catavor-alert-relay.py
install -o root -g root -m 0644 "${MON_SRC_DIR}/catavor-alert-relay.service" /etc/systemd/system/catavor-alert-relay.service
if [ -f "${MON_SRC_DIR}/catavor-healthcheck.py" ]; then
  install -o root -g root -m 0700 "${MON_SRC_DIR}/catavor-healthcheck.py" /usr/local/sbin/catavor-healthcheck.py
fi

# Optional: if METRICS_BEARER_TOKEN is configured in production env, wire credentials_file cleanly
python3 - "$ENV_FILE" <<'PY'
import os, sys

src_path = sys.argv[1]
token = ""
with open(src_path, "r", encoding="utf-8", errors="replace") as fh:
    for raw in fh:
        line = raw.strip()
        if line.startswith("METRICS_BEARER_TOKEN="):
            token = line.split("=", 1)[1].strip().strip('"').strip("'")
            break

cred_path = "/etc/prometheus/catavor_metrics_token"
if token:
    with open(cred_path, "w", encoding="utf-8") as out:
        out.write(token)
    os.chmod(cred_path, 0o640)
    with open("/etc/prometheus/prometheus.yml", "r", encoding="utf-8") as fh:
        cfg = fh.read()
    if "credentials_file:" not in cfg:
        cfg = cfg.replace(
            "metrics_path: /internal/metrics\n",
            "metrics_path: /internal/metrics\n    authorization:\n      type: Bearer\n      credentials_file: /etc/prometheus/catavor_metrics_token\n",
            1,
        )
        with open("/etc/prometheus/prometheus.yml", "w", encoding="utf-8") as out:
            out.write(cfg)
else:
    if os.path.exists(cred_path):
        os.remove(cred_path)
PY
if [ -f /etc/prometheus/catavor_metrics_token ]; then
  chown root:prometheus /etc/prometheus/catavor_metrics_token
  chmod 0640 /etc/prometheus/catavor_metrics_token
fi

echo "=== 5. Validating configurations with promtool & amtool ==="
promtool check config /etc/prometheus/prometheus.yml
promtool check rules /etc/prometheus/rules/catavor_alerts.yml
amtool check-config /etc/prometheus/alertmanager.yml

echo "=== 6. Enabling and starting services ==="
systemctl daemon-reload
systemctl enable --now catavor-alert-relay.service prometheus-node-exporter.service prometheus-alertmanager.service prometheus.service
systemctl restart catavor-alert-relay.service prometheus-node-exporter.service prometheus-alertmanager.service prometheus.service

echo "=== 7. Waiting for loopback readiness probes ==="
for endpoint in \
  "http://127.0.0.1:9095/healthz" \
  "http://127.0.0.1:9100/metrics" \
  "http://127.0.0.1:9093/-/ready" \
  "http://127.0.0.1:9090/-/ready"; do
  ready=0
  for _ in $(seq 1 20); do
    if curl -fsS --max-time 2 "$endpoint" >/dev/null 2>&1; then
      ready=1
      break
    fi
    sleep 0.5
  done
  if [ "$ready" -ne 1 ]; then
    echo "ERROR: monitoring endpoint did not become ready in time: $endpoint" >&2
    exit 1
  fi
done

echo "=== Monitoring stack provisioned successfully ==="
