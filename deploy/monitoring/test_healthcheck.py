import importlib.util
import json
import pathlib
import threading
import unittest
from unittest.mock import patch
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MOD_PATH = pathlib.Path(__file__).with_name("catavor-healthcheck.py")
SPEC = importlib.util.spec_from_file_location("catavor_healthcheck", MOD_PATH)
assert SPEC and SPEC.loader
hc = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(hc)


def _start_mock_server(handler_cls):
    srv = ThreadingHTTPServer(("127.0.0.1", 0), handler_cls)
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    host, port = srv.server_address
    return srv, f"http://{host}:{port}"


class TestCatavorHealthcheckDualPath(unittest.TestCase):
    def test_http_200_without_telegram_acceptance_fails(self):
        for payload in (b'{"ok":false}', b'{"ok":"true"}', b'{}', b'not json'):
            with self.subTest(payload=payload), patch.object(hc.urllib.request, "urlopen") as urlopen:
                response = urlopen.return_value.__enter__.return_value
                response.status = 200
                response.read.return_value = payload
                cfg = {"TELEGRAM_BOT_TOKEN": "dummy", "TELEGRAM_CHAT_ID": "1"}
                ok, path, _ = hc.deliver_telegram_dual_path("test", "body", {}, cfg, ingest_url="")
                self.assertFalse(ok)
                self.assertEqual(path, "direct_telegram_fallback")

    def test_cli_exits_nonzero_when_no_channel_accepts(self):
        for flag, label in (("--test-alert", "TEST_ALERT"), ("--send-alert", "ALERT")):
            with self.subTest(flag=flag), patch.object(hc.sys, "argv", ["hc", flag]), \
                    patch.object(hc, "load_env", return_value={}), \
                    patch.object(hc, "send_via_catavor_outbox", return_value=(False, 503, "")), \
                    patch("builtins.print") as output:
                with self.assertRaises(SystemExit) as error:
                    hc.main()
                self.assertEqual(error.exception.code, 1)
                output.assert_called_once_with(label + "_FAILED", file=hc.sys.stderr)

    def test_cli_distinguishes_outbox_acceptance_and_direct_fallback(self):
        for path in ("catavor_outbox", "direct_telegram_fallback"):
            with self.subTest(path=path), patch.object(hc.sys, "argv", ["hc", "--test-alert"]), \
                    patch.object(hc, "load_env", return_value={}), patch.object(hc, "_syslog"), \
                    patch.object(hc, "deliver_telegram_dual_path", return_value=(True, path, "")), \
                    patch("builtins.print") as output:
                hc.main()
                output.assert_called_once_with("TEST_ALERT_ACCEPTED via=" + path)

    def test_secondary_channels_report_only_acceptance(self):
        with patch.object(hc, "deliver_telegram_dual_path", return_value=(False, "unconfigured", "")), \
                patch.object(hc.urllib.request, "urlopen") as urlopen, patch.object(hc.smtplib, "SMTP") as smtp:
            env = {"SMTP_HOST": "smtp.invalid", "SMTP_FROM": "test@example.invalid"}
            cfg = {"ALERT_WEBHOOK_URL": "https://example.invalid", "ALERT_EMAIL_TO": "to@example.invalid"}
            response = urlopen.return_value.__enter__.return_value
            mail = smtp.return_value.__enter__.return_value
            response.status = 204
            mail.send_message.return_value = {}
            self.assertEqual(hc.notify_if_configured("test", "body", env, cfg), ["webhook", "smtp"])
            response.status = 503
            mail.send_message.return_value = {"to@example.invalid": (550, "rejected")}
            self.assertEqual(hc.notify_if_configured("test", "body", env, cfg), [])

    def test_redact_secret_scrubs_token(self) -> None:
        tok = "987654:AAHsecret_healthcheck_token"
        raw = f"URLError https://api.telegram.org/bot{tok}/sendMessage ({tok})"
        clean = hc.redact_secret(raw, tok)
        self.assertNotIn(tok, clean)
        self.assertIn("/bot[REDACTED]/sendMessage", clean)

    def test_format_snapshot_and_backup_dedup_classification(self) -> None:
        snap = {
            "ts_utc": "2026-12-10T17:10:32Z",
            "status": "ALERT",
            "alerts": ["disk / usage high 88.5%"],
            "services": {"catavor": "active", "postgresql": "active"},
            "http": {"/healthz": 200, "/readyz": 200},
            "system": {"disk_pct": 88.5, "mem_avail_mb": 4200, "mem_total_mb": 11925},
            "postgres": {"connections": "15/100", "conn_pct": 15.0},
            "redis": {"ping": "PONG", "used_pct": 0.2},
            "backup": {"latest": "catavor-20261210-170235.dump.gpg", "age_hours": 0.13, "r2_ok": True},
        }
        msg = hc.format_health_snapshot_message(snap)
        self.assertIn("[CATAVOR VPS HEALTHCHECK", msg)
        self.assertIn("disk / usage high 88.5%", msg)
        self.assertIn("2026-12-11 00:10:32 WIB", msg)

        ev_pg = hc.classify_healthcheck_alert("[Catavor Backup] FAILED", "pg_dump exit=1")
        self.assertEqual(ev_pg["category"], "database_backup")
        self.assertEqual(ev_pg["dedup_key"], "backup_alert:pg_dump:failed")
        self.assertEqual(ev_pg["dedup_window_sec"], 90)

        ev_pitr = hc.classify_healthcheck_alert("[Catavor PITR] Basebackup FAILED", "pg_basebackup exit=2")
        self.assertEqual(ev_pitr["category"], "database_backup")
        self.assertEqual(ev_pitr["dedup_key"], "backup_alert:pitr_basebackup:failed")

        wal = hc.classify_healthcheck_alert("[Catavor PITR] WAL Shipper FAILED", "error")
        retry = hc.classify_healthcheck_alert("[Catavor PITR] WAL Shipper FAILED", "retry")
        self.assertEqual(wal["category"], "database_backup")
        self.assertNotEqual(wal["event_key"], ev_pitr["event_key"])
        self.assertEqual(wal["dedup_key"], "backup_alert:pitr_wal:failed")
        self.assertEqual(retry["dedup_key"], wal["dedup_key"])
        self.assertEqual(wal["dedup_window_sec"], 90)

        ev_test = hc.classify_healthcheck_alert("[Catavor Monitor] TEST ALERT", "uji koneksi")
        self.assertEqual(ev_test["category"], "system_error")
        self.assertEqual(ev_test["event_key"], "healthcheck.test_alert")
        self.assertEqual(ev_test["severity"], "info")

    def test_dual_path_outbox_primary_and_direct_fallback(self) -> None:
        outbox_calls = []
        tg_calls = []

        class OutboxOK(BaseHTTPRequestHandler):
            def log_message(self, *args):
                return

            def do_POST(self):
                length = int(self.headers.get("Content-Length", "0"))
                outbox_calls.append(json.loads(self.rfile.read(length).decode("utf-8")))
                raw = json.dumps({"success": True, "accepted": True, "enqueued_count": 1}).encode("utf-8")
                self.send_response(201)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)

        class TgDirect(BaseHTTPRequestHandler):
            def log_message(self, *args):
                return

            def do_POST(self):
                length = int(self.headers.get("Content-Length", "0"))
                tg_calls.append(json.loads(self.rfile.read(length).decode("utf-8")))
                raw = json.dumps({"ok": True}).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)

        outbox_srv, outbox_base = _start_mock_server(OutboxOK)
        tg_srv, tg_base = _start_mock_server(TgDirect)
        try:
            alert_cfg = {
                "TELEGRAM_BOT_TOKEN": "222222:AAHfallbackhealthcheck",
                "TELEGRAM_CHAT_ID": "-100999",
                "TELEGRAM_THREAD_ID": "3",
            }
            # 1. Primary outbox path succeeds -> 0 direct Telegram calls
            ok1, path1, _ = hc.deliver_telegram_dual_path(
                "[Catavor Monitor] TEST ALERT",
                "uji koneksi",
                env={},
                alert_cfg=alert_cfg,
                ingest_url=f"{outbox_base}/internal/ops/monitoring-alert",
                api_base=tg_base,
            )
            self.assertTrue(ok1)
            self.assertEqual(path1, "catavor_outbox")
            self.assertEqual(len(outbox_calls), 1)
            self.assertEqual(len(tg_calls), 0)

            # 2. Outbox down -> automatic fallback to direct Telegram
            outbox_srv.shutdown()
            outbox_srv.server_close()
            ok2, path2, _ = hc.deliver_telegram_dual_path(
                "[Catavor Monitor] ALERT",
                "service catavor status=failed",
                env={},
                alert_cfg=alert_cfg,
                ingest_url=f"{outbox_base}/internal/ops/monitoring-alert",
                api_base=tg_base,
            )
            self.assertTrue(ok2)
            self.assertEqual(path2, "direct_telegram_fallback")
            self.assertEqual(len(tg_calls), 1)
            self.assertEqual(tg_calls[0]["message_thread_id"], 3)
        finally:
            try:
                outbox_srv.server_close()
            except Exception:
                pass
            tg_srv.shutdown()
            tg_srv.server_close()


if __name__ == "__main__":
    unittest.main()
