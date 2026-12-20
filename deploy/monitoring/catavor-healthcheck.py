#!/usr/bin/env python3
"""Catavor VPS infrastructure healthcheck & dual-path alert dispatcher.

Checks systemd services, local HTTP /healthz & /readyz, Redis, PostgreSQL,
root disk & memory, and encrypted local + Cloudflare R2 backups every 5 minutes.
Telegram alerts use dual-path delivery:
  1. Primary Path (Catavor Dynamic Outbox): POST structured plain-text event to
     http://127.0.0.1:8000/internal/ops/monitoring-alert so alerts are recorded
     in telegram_outbox_logs and routed to Admin-configured dynamic bots/topics.
  2. Automatic Fallback (Direct Telegram): whenever catavor-server is down or
     outbox returns accepted=false, POST directly to https://api.telegram.org
     using /etc/catavor/monitor-alert.env (or /etc/catavor/.env.production).

All bot tokens are redacted before any syslog output.
"""

from __future__ import annotations

import glob
import json
import os
import re
import shutil
import smtplib
import subprocess
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from typing import Any

ENV_PATH = "/etc/catavor/.env.production"
ALERT_CFG_PATH = "/etc/catavor/monitor-alert.env"
STATE_PATH = "/var/log/catavor-health-state.json"
LOG_PATH = "/var/log/catavor-health.log"
BACKUP_DIR = "/var/backups/catavor/postgres"
R2_STATE_PATH = "/var/log/catavor-r2-sync-state.json"
REDIS_CONF = "/etc/redis/redis.conf"
DEFAULT_OUTBOX_INGEST_URL = "http://127.0.0.1:8000/internal/ops/monitoring-alert"

BOT_TOKEN_PATH_RE = re.compile(r"/bot[^/\s\"']+")
WIB_TZ = timezone(timedelta(hours=7))


def redact_secret(text: str, token: str = "") -> str:
    cleaned = BOT_TOKEN_PATH_RE.sub("/bot[REDACTED]", text)
    tok = (token or "").strip()
    if tok:
        cleaned = cleaned.replace(tok, "[REDACTED]")
    return cleaned


def load_env(path: str) -> dict[str, str]:
    env: dict[str, str] = {}
    if not os.path.isfile(path):
        return env
    with open(path, "r", encoding="utf-8") as fh:
        for raw in fh:
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            v = v.strip()
            if len(v) >= 2 and ((v[0] == '"' and v[-1] == '"') or (v[0] == "'" and v[-1] == "'")):
                v = v[1:-1]
            env[k.strip()] = v
    return env


def run_cmd(cmd: list[str], env: dict[str, str] | None = None) -> subprocess.CompletedProcess[str]:
    merged = os.environ.copy()
    if env:
        merged.update(env)
    return subprocess.run(cmd, capture_output=True, text=True, env=merged, timeout=10)


def check_services() -> tuple[dict[str, str], list[str]]:
    alerts: list[str] = []
    states: dict[str, str] = {}
    for svc in ("catavor", "postgresql", "redis-server", "caddy"):
        res = run_cmd(["systemctl", "is-active", svc])
        st = (res.stdout or res.stderr).strip() or "unknown"
        states[svc] = st
        if res.returncode != 0 or st != "active":
            alerts.append(f"service {svc} status={st}")
    return states, alerts


def check_http() -> tuple[dict[str, int], list[str]]:
    alerts: list[str] = []
    codes: dict[str, int] = {}
    for path in ("/healthz", "/readyz"):
        url = f"http://127.0.0.1:8000{path}"
        try:
            with urllib.request.urlopen(url, timeout=5) as resp:
                codes[path] = resp.status
                if resp.status != 200:
                    alerts.append(f"http {path} status={resp.status}")
        except Exception as exc:
            codes[path] = 0
            alerts.append(f"http {path} error={exc}")
    return codes, alerts


def check_redis() -> tuple[dict[str, Any], list[str]]:
    alerts: list[str] = []
    info: dict[str, Any] = {}
    pw = ""
    if os.path.isfile(REDIS_CONF):
        with open(REDIS_CONF, "r", encoding="utf-8") as fh:
            for line in fh:
                parts = line.strip().split(None, 1)
                if len(parts) == 2 and parts[0] == "requirepass":
                    pw = parts[1]
                    break
    env = {"REDISCLI_AUTH": pw} if pw else {}
    ping_res = run_cmd(["redis-cli", "PING"], env=env)
    info["ping"] = ping_res.stdout.strip()
    if ping_res.returncode != 0 or info["ping"] != "PONG":
        alerts.append("redis PING failed")
        return info, alerts

    mem_res = run_cmd(["redis-cli", "INFO", "memory", "stats"], env=env)
    used = maxm = evicted = 0
    for line in mem_res.stdout.splitlines():
        if ":" not in line:
            continue
        k, v = line.split(":", 1)
        if k == "used_memory":
            used = int(v.strip())
        elif k == "maxmemory":
            maxm = int(v.strip())
        elif k == "evicted_keys":
            evicted = int(v.strip())
    info.update({"used_memory_bytes": used, "maxmemory_bytes": maxm, "evicted_keys": evicted})
    if maxm > 0:
        pct = round((used / maxm) * 100.0, 2)
        info["used_pct"] = pct
        if pct >= 85.0:
            alerts.append(f"redis memory high {pct}%")
    return info, alerts


def check_postgres() -> tuple[dict[str, Any], list[str]]:
    alerts: list[str] = []
    res = run_cmd(
        [
            "su",
            "-",
            "postgres",
            "-c",
            "psql -d catavor -tAc \"SELECT count(*)::text || '/' || current_setting('max_connections') FROM pg_stat_activity;\"",
        ]
    )
    val = res.stdout.strip()
    info: dict[str, Any] = {"connections": val}
    if res.returncode != 0 or "/" not in val:
        alerts.append("postgres connection check failed")
        return info, alerts
    cur, mx = val.split("/", 1)
    pct = round((int(cur) / max(1, int(mx))) * 100.0, 2)
    info["conn_pct"] = pct
    if pct >= 80.0:
        alerts.append(f"postgres connections high {cur}/{mx}")
    return info, alerts


def check_disk_and_mem() -> tuple[dict[str, Any], list[str]]:
    alerts: list[str] = []
    du = shutil.disk_usage("/")
    disk_pct = round((du.used / du.total) * 100.0, 2)
    if disk_pct >= 85.0:
        alerts.append(f"disk / usage high {disk_pct}%")

    mem_avail_mb = 0
    mem_total_mb = 0
    with open("/proc/meminfo", "r", encoding="utf-8") as fh:
        for line in fh:
            if line.startswith("MemTotal:"):
                mem_total_mb = int(line.split()[1]) // 1024
            elif line.startswith("MemAvailable:"):
                mem_avail_mb = int(line.split()[1]) // 1024
    if mem_total_mb > 0 and (mem_avail_mb / mem_total_mb) < 0.10:
        alerts.append(f"low available RAM {mem_avail_mb}MB/{mem_total_mb}MB")
    return {"disk_pct": disk_pct, "mem_avail_mb": mem_avail_mb, "mem_total_mb": mem_total_mb}, alerts


def check_backups() -> tuple[dict[str, Any], list[str]]:
    alerts: list[str] = []
    dumps = sorted(glob.glob(os.path.join(BACKUP_DIR, "catavor-*.dump.gpg")))
    if not dumps:
        dumps = sorted(glob.glob(os.path.join(BACKUP_DIR, "catavor-*.dump")))
    if not dumps:
        alerts.append("no local pg_dump backup found")
        return {"latest": None}, alerts
    latest = dumps[-1]
    age_hours = round((time.time() - os.path.getmtime(latest)) / 3600.0, 2)
    if age_hours > 10.0:
        alerts.append(f"latest backup stale ({age_hours}h old)")
    res: dict[str, Any] = {
        "latest": os.path.basename(latest),
        "age_hours": age_hours,
        "count": len(dumps),
        "encrypted": latest.endswith(".gpg"),
    }
    if os.path.isfile(R2_STATE_PATH):
        try:
            with open(R2_STATE_PATH, "r", encoding="utf-8") as rfh:
                rst = json.load(rfh)
            r2_age = round((time.time() - os.path.getmtime(R2_STATE_PATH)) / 3600.0, 2)
            res["r2_ok"] = bool(rst.get("ok"))
            res["r2_bucket"] = rst.get("bucket")
            res["r2_isolated"] = bool(rst.get("isolated_bucket"))
            res["r2_age_hours"] = r2_age
            if not rst.get("ok"):
                alerts.append("last R2 backup sync failed")
            elif r2_age > 10.0:
                alerts.append(f"R2 sync stale ({r2_age}h old)")
        except Exception as exc:
            alerts.append(f"r2 state unreadable: {exc}")
    else:
        alerts.append("missing R2 backup sync state")
    return res, alerts


def format_health_snapshot_message(snapshot: dict[str, Any]) -> str:
    """Formats a healthcheck snapshot into concise plain-text Indonesian diagnostics."""
    status = str(snapshot.get("status") or "UNKNOWN").upper()
    alerts = snapshot.get("alerts") or []
    services = snapshot.get("services") or {}
    http_codes = snapshot.get("http") or {}
    system = snapshot.get("system") or {}
    pg = snapshot.get("postgres") or {}
    redis = snapshot.get("redis") or {}
    bkp = snapshot.get("backup") or {}

    ts_raw = str(snapshot.get("ts_utc") or "")
    try:
        dt_wib = datetime.fromisoformat(ts_raw.replace("Z", "+00:00")).astimezone(WIB_TZ)
        ts_label = dt_wib.strftime("%Y-%m-%d %H:%M:%S WIB")
    except ValueError:
        ts_label = ts_raw or "-"

    svc_summary = ", ".join(f"{k}={v}" for k, v in services.items()) or "-"
    http_summary = ", ".join(f"{k}={v}" for k, v in http_codes.items()) or "-"
    lines = [
        f"[CATAVOR VPS HEALTHCHECK · {status}]",
        f"Waktu: {ts_label}",
    ]
    if alerts:
        lines.append("Masalah Terdeteksi:")
        for item in alerts:
            lines.append(f"- {item}")
    else:
        lines.append("Semua layanan utama, database, Redis, resource host, dan backup dalam kondisi normal.")

    lines.extend(
        [
            f"Service: {svc_summary}",
            f"HTTP Lokal: {http_summary}",
            f"Host: disk={system.get('disk_pct', '-')}% | RAM tersedia={system.get('mem_avail_mb', '-')}MB/{system.get('mem_total_mb', '-')}MB",
            f"Database & Redis: PG={pg.get('connections', '-')} ({pg.get('conn_pct', '-')}%) | Redis={redis.get('ping', '-')} ({redis.get('used_pct', '-')}%)",
            f"Backup Terakhir: {bkp.get('latest', '-')} (usia {bkp.get('age_hours', '-')}j, R2 OK={bkp.get('r2_ok', '-')})",
        ]
    )
    return "\n".join(lines)[:3900]


def classify_healthcheck_alert(subject: str, body: str) -> dict[str, Any]:
    subj = (subject or "").strip()
    upper = subj.upper()
    category = "system_error"
    event_key = "healthcheck.alert"
    severity = "critical"
    dedup_key = ""
    dedup_window_sec = 0

    if "TEST ALERT" in upper:
        event_key = "healthcheck.test_alert"
        severity = "info"
    elif "[CATAVOR PITR]" in upper:
        category = "database_backup"
        event_key = "healthcheck.pitr_failed"
        severity = "critical"
        if "WAL SHIPPER" in upper:
            event_key = "healthcheck.pitr_wal_failed"
            dedup_key = "backup_alert:pitr_wal:failed"
        elif "BASEBACKUP" in upper:
            dedup_key = "backup_alert:pitr_basebackup:failed"
        else:
            dedup_key = "backup_alert:pitr:failed"
        dedup_window_sec = 90
    elif "[CATAVOR BACKUP]" in upper:
        category = "database_backup"
        event_key = "healthcheck.backup_failed"
        severity = "critical"
        dedup_key = "backup_alert:pg_dump:failed"
        dedup_window_sec = 90
    elif upper.endswith(" OK") or "] OK" in upper:
        event_key = "healthcheck.status_recovered"
        severity = "info"
    elif "ALERT" in upper:
        event_key = "healthcheck.status_alert"
        severity = "critical"

    clean_body = (body or "").strip()
    full_text = clean_body if clean_body.startswith("[") else f"{subj}\n{clean_body}".strip()
    first_line = next((ln.strip() for ln in clean_body.splitlines() if ln.strip()), subj)

    return {
        "source": "vps_healthcheck",
        "category": category,
        "event_key": event_key,
        "severity": severity,
        "dedup_key": dedup_key,
        "dedup_window_sec": dedup_window_sec,
        "title": subj[:190],
        "short_summary": first_line[:180],
        "message_text": full_text[:3900],
    }


def send_via_catavor_outbox(
    event: dict[str, Any],
    ingest_url: str = DEFAULT_OUTBOX_INGEST_URL,
    timeout: float = 2.5,
) -> tuple[bool, int, str]:
    target = (ingest_url or "").strip()
    if not target:
        return False, 0, "outbox_url_empty"

    data = json.dumps(event).encode("utf-8")
    req = urllib.request.Request(
        target,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read(2048).decode("utf-8", errors="replace")
            try:
                parsed = json.loads(raw) if raw else {}
            except ValueError:
                parsed = {}
            if 200 <= resp.status < 300 and parsed.get("accepted") is True:
                return True, resp.status, redact_secret(raw)
            reason = str(parsed.get("reason") or f"HTTP {resp.status}: accepted=false")
            return False, resp.status, redact_secret(reason)
    except urllib.error.HTTPError as exc:
        err_body = ""
        try:
            err_body = exc.read(1024).decode("utf-8", errors="replace")
        except Exception:
            pass
        return False, exc.code, redact_secret(f"HTTP {exc.code}: {err_body}")
    except Exception as exc:
        return False, 0, redact_secret(str(exc))


def deliver_telegram_dual_path(
    subject: str,
    body: str,
    env: dict[str, str],
    alert_cfg: dict[str, str],
    ingest_url: str | None = None,
    api_base: str = "https://api.telegram.org",
    outbox_timeout: float = 2.5,
    telegram_timeout: float = 10.0,
) -> tuple[bool, str, str]:
    """Send Telegram alert via Path 1 (Catavor dynamic outbox), with Path 2 direct fallback."""
    target_outbox = (
        ingest_url
        if ingest_url is not None
        else os.environ.get("CATAVOR_OUTBOX_INGEST_URL", DEFAULT_OUTBOX_INGEST_URL)
    )
    event = classify_healthcheck_alert(subject, body)
    outbox_ok, _outbox_code, outbox_detail = send_via_catavor_outbox(
        event, ingest_url=target_outbox, timeout=outbox_timeout
    )
    if outbox_ok:
        return True, "catavor_outbox", outbox_detail

    tg_token = (
        alert_cfg.get("TELEGRAM_BOT_TOKEN")
        or env.get("TELEGRAM_BOT_TOKEN")
        or env.get("TELEGRAM_ERR_BOT_TOKEN")
        or ""
    ).strip()
    tg_chat = (alert_cfg.get("TELEGRAM_CHAT_ID") or env.get("TELEGRAM_CHAT_ID") or "").strip()
    tg_thread = (
        alert_cfg.get("TELEGRAM_THREAD_ID")
        or env.get("TELEGRAM_THREAD_ID")
        or env.get("TELEGRAM_ERR_THREAD_ID")
        or ""
    ).strip()

    if not tg_token or not tg_chat:
        return False, "unconfigured", redact_secret(f"outbox_failed={outbox_detail}", tg_token)

    try:
        tg_url = f"{api_base.rstrip('/')}/bot{tg_token}/sendMessage"
        tg_text = f"{subject}\n{body}"[:4000]
        payload_obj: dict[str, Any] = {
            "chat_id": tg_chat,
            "text": tg_text,
            "disable_web_page_preview": True,
        }
        if tg_thread.isdigit() and int(tg_thread) > 0:
            payload_obj["message_thread_id"] = int(tg_thread)
        tg_payload = json.dumps(payload_obj).encode("utf-8")
        tg_req = urllib.request.Request(
            tg_url,
            data=tg_payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(tg_req, timeout=telegram_timeout) as resp:
            reply = json.loads(resp.read(65536))
            if not isinstance(reply, dict) or reply.get("ok") is not True:
                return False, "direct_telegram_fallback", "telegram_not_accepted"
            return 200 <= resp.status < 300, "direct_telegram_fallback", f"status={resp.status}"
    except Exception as exc:
        return False, "direct_telegram_fallback", redact_secret(str(exc), tg_token)


def _syslog(msg: str) -> None:
    try:
        subprocess.run(["logger", "-t", "catavor-monitor", msg], check=False)
    except Exception:
        pass


def notify_if_configured(subject: str, body: str, env: dict[str, str], alert_cfg: dict[str, str]) -> list[str]:
    accepted = []
    to_addr = alert_cfg.get("ALERT_EMAIL_TO", "").strip()
    webhook = alert_cfg.get("ALERT_WEBHOOK_URL", "").strip()

    tg_ok, tg_path, tg_detail = deliver_telegram_dual_path(subject, body, env, alert_cfg)
    if tg_ok:
        accepted.append(tg_path)
        _syslog(f"telegram alert accepted via {tg_path}")
    elif tg_path != "unconfigured":
        _syslog(f"telegram notify failed ({tg_path}): {tg_detail}")

    if webhook:
        try:
            data = json.dumps({"title": subject, "text": body}).encode("utf-8")
            req = urllib.request.Request(webhook, data=data, headers={"Content-Type": "application/json"}, method="POST")
            with urllib.request.urlopen(req, timeout=10) as response:
                if 200 <= response.status < 300:
                    accepted.append("webhook")
        except Exception as exc:
            _syslog(f"webhook notify failed: {exc}")

    smtp_host = (env.get("SMTP_HOST") or env.get("MAIL_HOST") or "").strip()
    smtp_user = (env.get("SMTP_USER") or env.get("MAIL_USERNAME") or "").strip()
    smtp_pass = (env.get("SMTP_PASSWORD") or env.get("MAIL_PASSWORD") or "").strip()
    smtp_from = (env.get("SMTP_FROM") or env.get("MAIL_FROM_ADDRESS") or smtp_user).strip()
    if to_addr and smtp_host and smtp_from:
        try:
            smtp_port = int((env.get("SMTP_PORT") or env.get("MAIL_PORT") or "587").strip() or 587)
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = smtp_from
            msg["To"] = to_addr
            msg.set_content(body)
            with smtplib.SMTP(smtp_host, smtp_port, timeout=15) as srv:
                srv.starttls()
                if smtp_user and smtp_pass:
                    srv.login(smtp_user, smtp_pass)
                if not srv.send_message(msg):
                    accepted.append("smtp")
        except Exception as exc:
            _syslog(f"smtp notify failed: {exc}")
    return accepted


def main() -> None:
    if len(sys.argv) > 1 and sys.argv[1] in ("--test-alert", "--send-alert"):
        testing = sys.argv[1] == "--test-alert"
        if testing:
            subj = "[Catavor Monitor] TEST ALERT"
            body = "Uji pengiriman alarm Catavor VPS. Konfirmasi penerimaan di kanal tujuan."
        else:
            subj = sys.argv[2] if len(sys.argv) > 2 else "[Catavor Monitor] ALERT"
            body = sys.argv[3] if len(sys.argv) > 3 else "Terjadi kegagalan job di VPS."
        accepted = notify_if_configured(subj, body, load_env(ENV_PATH), load_env(ALERT_CFG_PATH))
        label = "TEST_ALERT" if testing else "ALERT"
        if not accepted:
            print(f"{label}_FAILED", file=sys.stderr)
            sys.exit(1)
        print(f"{label}_ACCEPTED via={','.join(accepted)}")
        return

    svc_info, a1 = check_services()
    http_info, a2 = check_http()
    redis_info, a3 = check_redis()
    pg_info, a4 = check_postgres()
    sys_info, a5 = check_disk_and_mem()
    bkp_info, a6 = check_backups()

    alerts = a1 + a2 + a3 + a4 + a5 + a6
    status = "ALERT" if alerts else "OK"
    snapshot: dict[str, Any] = {
        "ts_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "status": status,
        "alerts": alerts,
        "services": svc_info,
        "http": http_info,
        "redis": redis_info,
        "postgres": pg_info,
        "system": sys_info,
        "backup": bkp_info,
    }

    prev_status = "UNKNOWN"
    prev_alerts: list[str] = []
    if os.path.isfile(STATE_PATH):
        try:
            with open(STATE_PATH, "r", encoding="utf-8") as fh:
                prev = json.load(fh)
                prev_status = prev.get("status", "UNKNOWN")
                prev_alerts = prev.get("alerts", [])
        except Exception:
            pass

    with open(STATE_PATH, "w", encoding="utf-8") as fh:
        json.dump(snapshot, fh, indent=2)

    line = (
        f"[{snapshot['ts_utc']}] status={status} disk={sys_info['disk_pct']}% "
        f"mem_avail={sys_info['mem_avail_mb']}MB pg={pg_info.get('connections')} "
        f"redis_used={redis_info.get('used_memory_bytes', 0)} "
        f"backup_age={bkp_info.get('age_hours')}h alerts={alerts}"
    )
    with open(LOG_PATH, "a", encoding="utf-8") as fh:
        fh.write(line + "\n")

    if status != prev_status or alerts != prev_alerts:
        _syslog(line)
        if prev_status != "UNKNOWN" or status == "ALERT":
            env = load_env(ENV_PATH)
            alert_cfg = load_env(ALERT_CFG_PATH)
            readable_body = format_health_snapshot_message(snapshot)
            notify_if_configured(f"[Catavor Monitor] {status}", readable_body, env, alert_cfg)

    ping_cfg = load_env(ALERT_CFG_PATH)
    ping_url = ping_cfg.get("HEALTHCHECK_PING_URL", "").strip()
    if ping_url:
        try:
            target_url = ping_url.rstrip("/") + ("/fail" if alerts else "")
            with urllib.request.urlopen(urllib.request.Request(target_url, method="GET"), timeout=5):
                pass
        except Exception as exc:
            _syslog(f"external ping failed: {exc}")

    print(json.dumps(snapshot, indent=2))
    sys.exit(1 if alerts else 0)


if __name__ == "__main__":
    main()
