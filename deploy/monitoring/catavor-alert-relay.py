#!/usr/bin/env python3
"""Loopback Alertmanager -> Catavor Dynamic Outbox (with Direct Telegram Fallback) relay.

Binds strictly to 127.0.0.1:9095 and delivers Alertmanager webhook payloads using
a dual-path resilience model:
  1. Primary Path (Catavor Dynamic Outbox): POST plain-text structured event to
     http://127.0.0.1:8000/internal/ops/monitoring-alert so alerts are durably logged
     in telegram_outbox_logs and routed to Admin-configured dynamic Telegram bots/topics.
  2. Automatic Fallback (Out-of-Band Direct Telegram): whenever catavor-server is down,
     restarting, or rejects outbox ingestion (HTTP 503 / accepted=false), immediately
     POST HTML-formatted alert directly to https://api.telegram.org using static env
     credentials so outages like CatavorBackendDown are never missed.

All bot tokens are strictly redacted before anything is written to stdout/stderr.
"""

from __future__ import annotations

import html
import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

BOT_TOKEN_PATH_RE = re.compile(r"/bot[^/\s\"']+")
WIB_TZ = timezone(timedelta(hours=7))
DEFAULT_OUTBOX_INGEST_URL = "http://127.0.0.1:8000/internal/ops/monitoring-alert"
BACKUP_ALERT_PREFIXES = ("CatavorPITR", "CatavorBackup")


def redact_secret(text: str, token: str = "") -> str:
    cleaned = BOT_TOKEN_PATH_RE.sub("/bot[REDACTED]", text)
    tok = token.strip()
    if tok:
        cleaned = cleaned.replace(tok, "[REDACTED]")
    return cleaned


def _format_wib(raw_iso: str) -> str:
    val = (raw_iso or "").strip()
    if not val or val.startswith("0001-01-01"):
        return "-"
    try:
        dt = datetime.fromisoformat(val.replace("Z", "+00:00"))
        return dt.astimezone(WIB_TZ).strftime("%Y-%m-%d %H:%M:%S WIB")
    except ValueError:
        return val


def format_alertmanager_payload(payload: dict[str, Any]) -> str:
    """HTML-escaped message formatter used for direct api.telegram.org fallback."""
    status = str(payload.get("status") or "firing").upper()
    alerts = payload.get("alerts") or []
    common_labels = payload.get("commonLabels") or {}
    severity = str(common_labels.get("severity") or "info").upper()
    header = "[RESOLVED] Catavor Monitoring" if status == "RESOLVED" else f"[FIRING: {severity}] Catavor Monitoring"

    lines = [f"<b>{html.escape(header)}</b>"]
    if not alerts:
        lines.append("Tidak ada detail alert pada payload.")
        return "\n".join(lines)

    for idx, alert in enumerate(alerts[:8], start=1):
        labels = alert.get("labels") or {}
        ann = alert.get("annotations") or {}
        name = str(labels.get("alertname") or "UnknownAlert")
        sev = str(labels.get("severity") or severity).upper()
        comp = str(labels.get("component") or "system")
        a_status = str(alert.get("status") or status).upper()
        summary = str(ann.get("summary") or name)
        desc = str(ann.get("description") or "")
        started = _format_wib(str(alert.get("startsAt") or ""))
        ended = _format_wib(str(alert.get("endsAt") or ""))

        lines.append("")
        lines.append(
            f"<b>{idx}. {html.escape(name)}</b> ({html.escape(a_status)} | {html.escape(sev)} | {html.escape(comp)})"
        )
        lines.append(f"Ringkasan: {html.escape(summary)}")
        if desc:
            lines.append(f"Detail: {html.escape(desc)}")
        if a_status == "RESOLVED" and ended != "-":
            lines.append(f"Selesai: {html.escape(ended)}")
        else:
            lines.append(f"Mulai: {html.escape(started)}")

    if len(alerts) > 8:
        lines.append(f"\n... dan {len(alerts) - 8} alert tambahan.")

    return "\n".join(lines)[:3900]


def format_alertmanager_plain(payload: dict[str, Any]) -> str:
    """Clean plain-text formatter used for Catavor dynamic Telegram outbox (no HTML tags)."""
    status = str(payload.get("status") or "firing").upper()
    alerts = payload.get("alerts") or []
    common_labels = payload.get("commonLabels") or {}
    severity = str(common_labels.get("severity") or "info").upper()
    header = "[RESOLVED] Catavor Monitoring" if status == "RESOLVED" else f"[FIRING: {severity}] Catavor Monitoring"

    lines = [header]
    if not alerts:
        lines.append("Tidak ada detail alert pada payload.")
        return "\n".join(lines)

    for idx, alert in enumerate(alerts[:8], start=1):
        labels = alert.get("labels") or {}
        ann = alert.get("annotations") or {}
        name = str(labels.get("alertname") or "UnknownAlert")
        sev = str(labels.get("severity") or severity).upper()
        comp = str(labels.get("component") or "system")
        a_status = str(alert.get("status") or status).upper()
        summary = str(ann.get("summary") or name)
        desc = str(ann.get("description") or "")
        started = _format_wib(str(alert.get("startsAt") or ""))
        ended = _format_wib(str(alert.get("endsAt") or ""))

        lines.append("")
        lines.append(f"{idx}. {name} ({a_status} | {sev} | {comp})")
        lines.append(f"Ringkasan: {summary}")
        if desc:
            lines.append(f"Detail: {desc}")
        if a_status == "RESOLVED" and ended != "-":
            lines.append(f"Selesai: {ended}")
        else:
            lines.append(f"Mulai: {started}")

    if len(alerts) > 8:
        lines.append(f"\n... dan {len(alerts) - 8} alert tambahan.")

    return "\n".join(lines)[:3900]


def _rank_severity(raw: str) -> int:
    low = (raw or "").strip().lower()
    if low == "critical":
        return 3
    if low == "warning":
        return 2
    return 1


def build_outbox_event_from_alertmanager(payload: dict[str, Any]) -> dict[str, Any]:
    status_lower = str(payload.get("status") or "firing").strip().lower()
    if status_lower not in ("firing", "resolved"):
        status_lower = "firing"

    alerts = payload.get("alerts") or []
    common_labels = payload.get("commonLabels") or {}
    names: list[str] = []
    max_sev = str(common_labels.get("severity") or "info").strip().lower()
    first_summary = ""

    for alert in alerts:
        labels = alert.get("labels") or {}
        ann = alert.get("annotations") or {}
        name = str(labels.get("alertname") or "").strip()
        if name:
            names.append(name)
        sev_candidate = str(labels.get("severity") or "").strip().lower()
        if _rank_severity(sev_candidate) > _rank_severity(max_sev):
            max_sev = sev_candidate
        if not first_summary:
            first_summary = str(ann.get("summary") or name).strip()

    first_name = names[0] if names else str(common_labels.get("alertname") or "AlertmanagerWebhook")
    is_all_backup = bool(names) and all(n.startswith(BACKUP_ALERT_PREFIXES) for n in names)
    category = "database_backup" if is_all_backup else "system_error"

    if status_lower == "resolved":
        severity = "info"
        title_prefix = "[RESOLVED] Prometheus"
    else:
        severity = max_sev if max_sev in ("critical", "warning", "info") else "warning"
        title_prefix = f"[FIRING: {severity.upper()}] Prometheus"

    extra = f" (+{len(alerts) - 1} lainnya)" if len(alerts) > 1 else ""
    title = f"{title_prefix} - {first_name}{extra}"[:190]
    event_key = f"prometheus.{status_lower}.{first_name}"[:95]
    short_summary = (first_summary or title)[:180]

    return {
        "source": "prometheus_alertmanager",
        "category": category,
        "event_key": event_key,
        "severity": severity,
        "title": title,
        "short_summary": short_summary,
        "message_text": format_alertmanager_plain(payload),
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


def send_telegram_message(
    bot_token: str,
    chat_id: str,
    text: str,
    thread_id: int | None = None,
    api_base: str = "https://api.telegram.org",
    timeout: float = 8.0,
) -> tuple[int, str]:
    endpoint = f"{api_base.rstrip('/')}/bot{bot_token}/sendMessage"
    body: dict[str, Any] = {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "HTML",
        "disable_web_page_preview": True,
    }
    if thread_id and thread_id > 0:
        body["message_thread_id"] = thread_id

    data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(
        endpoint,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            reply = json.loads(resp.read(65536))
            if not isinstance(reply, dict) or reply.get("ok") is not True:
                return 0, "telegram_not_accepted"
            return resp.status, "telegram_accepted"
    except urllib.error.HTTPError as exc:
        err_body = ""
        try:
            err_body = exc.read(1024).decode("utf-8", errors="replace")
        except Exception:
            pass
        return exc.code, redact_secret(f"HTTP {exc.code}: {err_body}", bot_token)
    except Exception as exc:
        return 0, redact_secret(str(exc), bot_token)


def deliver_alertmanager_dual_path(
    payload: dict[str, Any],
    bot_token: str,
    chat_id: str,
    thread_id: int | None = None,
    ingest_url: str = DEFAULT_OUTBOX_INGEST_URL,
    api_base: str = "https://api.telegram.org",
    outbox_timeout: float = 2.5,
    telegram_timeout: float = 8.0,
) -> tuple[bool, str, int, str]:
    """Deliver alert via Path 1 (Catavor dynamic outbox); fallback to Path 2 (direct Telegram)."""
    event = build_outbox_event_from_alertmanager(payload)
    outbox_ok, outbox_code, outbox_detail = send_via_catavor_outbox(
        event, ingest_url=ingest_url, timeout=outbox_timeout
    )
    if outbox_ok:
        return True, "catavor_outbox", outbox_code, outbox_detail

    tok = (bot_token or "").strip()
    cid = (chat_id or "").strip()
    if not tok or not cid:
        return (
            False,
            "unconfigured",
            503,
            redact_secret(f"outbox_failed={outbox_detail}; direct_fallback=unconfigured", tok),
        )

    html_text = format_alertmanager_payload(payload)
    tg_status, tg_detail = send_telegram_message(
        tok,
        cid,
        html_text,
        thread_id=thread_id,
        api_base=api_base,
        timeout=telegram_timeout,
    )
    combined = redact_secret(f"outbox_fallback_reason={outbox_detail}; telegram={tg_detail}", tok)
    if 200 <= tg_status < 300:
        return True, "direct_telegram_fallback", tg_status, combined
    return False, "direct_telegram_fallback", tg_status, combined


def log_json(level: str, msg: str, **fields: Any) -> None:
    entry = {
        "level": level,
        "service": "catavor-alert-relay",
        "time": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "message": msg,
        **fields,
    }
    print(json.dumps(entry, ensure_ascii=True), flush=True)


class AlertRelayHandler(BaseHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:
        return

    def _send(self, code: int, payload: dict[str, Any]) -> None:
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self) -> None:
        if self.path == "/healthz":
            self._send(200, {"status": "ok"})
            return
        self._send(404, {"error": "not_found"})

    def do_POST(self) -> None:
        if self.path != "/alertmanager":
            self._send(404, {"error": "not_found"})
            return

        bot_token = os.environ.get("TELEGRAM_ERR_BOT_TOKEN", "").strip()
        chat_id = os.environ.get("TELEGRAM_CHAT_ID", "").strip()
        raw_thread = os.environ.get("TELEGRAM_ERR_THREAD_ID", "").strip()
        thread_id = int(raw_thread) if raw_thread.isdigit() else None
        ingest_url = os.environ.get("CATAVOR_OUTBOX_INGEST_URL", DEFAULT_OUTBOX_INGEST_URL).strip()

        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > 1024 * 1024:
                self._send(400, {"error": "invalid_content_length"})
                return
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
        except Exception as exc:
            log_json("warn", "invalid alertmanager json payload", error=redact_secret(str(exc), bot_token))
            self._send(400, {"error": "invalid_json"})
            return

        ok, delivery_path, status, detail = deliver_alertmanager_dual_path(
            payload=payload,
            bot_token=bot_token,
            chat_id=chat_id,
            thread_id=thread_id,
            ingest_url=ingest_url,
        )
        alert_count = len(payload.get("alerts") or [])
        alert_status = str(payload.get("status") or "unknown")

        if ok:
            log_json(
                "info",
                "alert delivered",
                delivery_path=delivery_path,
                http_status=status,
                alert_status=alert_status,
                alert_count=alert_count,
                has_fallback_thread=bool(thread_id and thread_id > 0),
            )
            self._send(200, {"status": "delivered", "delivery_path": delivery_path, "http_status": status})
            return

        if delivery_path == "unconfigured":
            log_json("error", "outbox unavailable and telegram fallback credentials missing", detail=detail)
            self._send(503, {"error": "telegram_unconfigured"})
            return

        log_json(
            "error",
            "alert delivery failed on both outbox and direct telegram fallback",
            delivery_path=delivery_path,
            http_status=status,
            alert_status=alert_status,
            alert_count=alert_count,
            detail=detail,
        )
        self._send(502, {"error": "telegram_delivery_failed", "delivery_path": delivery_path, "http_status": status})


def main() -> int:
    host = os.environ.get("RELAY_BIND_HOST", "127.0.0.1").strip() or "127.0.0.1"
    if host not in ("127.0.0.1", "::1", "localhost"):
        log_json("error", "refusing non-loopback bind host", host=host)
        return 2
    port = int(os.environ.get("RELAY_BIND_PORT", "9095"))
    server = ThreadingHTTPServer((host, port), AlertRelayHandler)
    log_json(
        "info",
        "catavor alertmanager dual-path relay listening",
        host=host,
        port=port,
        outbox_ingest_url=os.environ.get("CATAVOR_OUTBOX_INGEST_URL", DEFAULT_OUTBOX_INGEST_URL),
    )
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
