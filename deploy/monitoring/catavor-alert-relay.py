#!/usr/bin/env python3
"""Loopback Alertmanager -> Telegram Bot API webhook relay for Catavor VPS.

Binds strictly to 127.0.0.1:9095 and delivers Alertmanager webhook payloads to
Telegram (including Supergroup forum topics via message_thread_id, which
Alertmanager 0.26.0 does not natively support). All bot tokens are strictly
redacted before anything is written to stdout/stderr.
"""

from __future__ import annotations

import html
import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

BOT_TOKEN_PATH_RE = re.compile(r"/bot[^/\s\"']+")
WIB_TZ = timezone(timedelta(hours=7))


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
    status = str(payload.get("status") or "firing").upper()
    alerts = payload.get("alerts") or []
    common_labels = payload.get("commonLabels") or {}
    severity = str(common_labels.get("severity") or "info").upper()
    header = f"[RESOLVED] Catavor Monitoring" if status == "RESOLVED" else f"[FIRING: {severity}] Catavor Monitoring"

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
        lines.append(f"<b>{idx}. {html.escape(name)}</b> ({html.escape(a_status)} | {html.escape(sev)} | {html.escape(comp)})")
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
            raw = resp.read(2048).decode("utf-8", errors="replace")
            return resp.status, redact_secret(raw, bot_token)
    except urllib.error.HTTPError as exc:
        err_body = ""
        try:
            err_body = exc.read(1024).decode("utf-8", errors="replace")
        except Exception:
            pass
        return exc.code, redact_secret(f"HTTP {exc.code}: {err_body}", bot_token)
    except Exception as exc:
        return 0, redact_secret(str(exc), bot_token)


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

        if not bot_token or not chat_id:
            log_json("error", "telegram credentials missing in environment")
            self._send(503, {"error": "telegram_unconfigured"})
            return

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

        text = format_alertmanager_payload(payload)
        status, detail = send_telegram_message(bot_token, chat_id, text, thread_id=thread_id)
        alert_count = len(payload.get("alerts") or [])
        alert_status = str(payload.get("status") or "unknown")

        if 200 <= status < 300:
            log_json(
                "info",
                "telegram alert delivered",
                http_status=status,
                alert_status=alert_status,
                alert_count=alert_count,
                has_thread=bool(thread_id and thread_id > 0),
            )
            self._send(200, {"status": "delivered", "http_status": status})
            return

        log_json(
            "error",
            "telegram alert delivery failed",
            http_status=status,
            alert_status=alert_status,
            alert_count=alert_count,
            detail=detail,
        )
        self._send(502, {"error": "telegram_delivery_failed", "http_status": status})


def main() -> int:
    host = os.environ.get("RELAY_BIND_HOST", "127.0.0.1").strip() or "127.0.0.1"
    if host not in ("127.0.0.1", "::1", "localhost"):
        log_json("error", "refusing non-loopback bind host", host=host)
        return 2
    port = int(os.environ.get("RELAY_BIND_PORT", "9095"))
    server = ThreadingHTTPServer((host, port), AlertRelayHandler)
    log_json("info", "catavor alertmanager telegram relay listening", host=host, port=port)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
