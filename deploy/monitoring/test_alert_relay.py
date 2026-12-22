import importlib.util
import json
import pathlib
import threading
import unittest
from unittest.mock import patch
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MOD_PATH = pathlib.Path(__file__).with_name("catavor-alert-relay.py")
SPEC = importlib.util.spec_from_file_location("catavor_alert_relay", MOD_PATH)
assert SPEC and SPEC.loader
relay = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(relay)


def _start_mock_server(handler_cls):
    srv = ThreadingHTTPServer(("127.0.0.1", 0), handler_cls)
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    host, port = srv.server_address
    return srv, f"http://{host}:{port}"


class TestCatavorAlertRelay(unittest.TestCase):
    def test_http_200_without_telegram_acceptance_fails(self):
        for payload in (b'{"ok":false}', b'{"ok":"true"}', b'{}', b'not json'):
            with self.subTest(payload=payload), patch.object(relay.urllib.request, "urlopen") as urlopen:
                response = urlopen.return_value.__enter__.return_value
                response.status = 200
                response.read.return_value = payload
                status, _ = relay.send_telegram_message("dummy", "1", "test")
                self.assertFalse(200 <= status < 300)

    def test_redact_secret_scrubs_bot_url_and_raw_token(self) -> None:
        tok = "123456:ABC-DEF_secret_token_999"
        err = f"Post https://api.telegram.org/bot{tok}/sendMessage failed (token={tok})"
        redacted = relay.redact_secret(err, tok)
        self.assertNotIn(tok, redacted)
        self.assertIn("/bot[REDACTED]/sendMessage", redacted)
        self.assertIn("[REDACTED]", redacted)

    def test_format_html_and_plain_and_category_classification(self) -> None:
        payload = {
            "status": "firing",
            "commonLabels": {"severity": "critical"},
            "alerts": [
                {
                    "status": "firing",
                    "labels": {
                        "alertname": "CatavorRedisDegraded",
                        "severity": "critical",
                        "component": "redis",
                    },
                    "annotations": {
                        "summary": "Koneksi Redis produksi bermasalah",
                        "description": "catavor_redis_status == 0 pada <prod>",
                    },
                    "startsAt": "2026-12-04T20:00:00Z",
                }
            ],
        }
        html_msg = relay.format_alertmanager_payload(payload)
        self.assertIn("<b>[FIRING: CRITICAL] Catavor Monitoring</b>", html_msg)
        self.assertIn("&lt;prod&gt;", html_msg)
        self.assertIn("2026-12-05 03:00:00 WIB", html_msg)

        plain_msg = relay.format_alertmanager_plain(payload)
        self.assertNotIn("<b>", plain_msg)
        self.assertNotIn("&lt;", plain_msg)
        self.assertIn("catavor_redis_status == 0 pada <prod>", plain_msg)

        ev = relay.build_outbox_event_from_alertmanager(payload)
        self.assertEqual(ev["category"], "system_error")
        self.assertEqual(ev["severity"], "critical")
        self.assertEqual(ev["event_key"], "prometheus.firing.CatavorRedisDegraded")

        pitr_payload = {
            "status": "firing",
            "commonLabels": {"severity": "critical"},
            "alerts": [
                {
                    "status": "firing",
                    "labels": {"alertname": "CatavorPITRWalShipFailure", "severity": "critical", "component": "database"},
                    "annotations": {"summary": "WAL PITR gagal"},
                    "startsAt": "2026-12-04T20:00:00Z",
                }
            ],
        }
        pitr_ev = relay.build_outbox_event_from_alertmanager(pitr_payload)
        self.assertEqual(pitr_ev["category"], "database_backup")

        resolved_payload = {
            "status": "resolved",
            "commonLabels": {"severity": "critical"},
            "alerts": [
                {
                    "status": "resolved",
                    "labels": {"alertname": "CatavorRedisDegraded", "severity": "critical", "component": "redis"},
                    "annotations": {"summary": "Koneksi Redis pulih"},
                    "startsAt": "2026-12-04T20:00:00Z",
                    "endsAt": "2026-12-04T20:05:00Z",
                }
            ],
        }
        res_ev = relay.build_outbox_event_from_alertmanager(resolved_payload)
        self.assertEqual(res_ev["severity"], "info")
        self.assertIn("[RESOLVED]", res_ev["title"])

    def test_dual_path_prefers_outbox_and_skips_direct_telegram(self) -> None:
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

        class TgSpy(BaseHTTPRequestHandler):
            def log_message(self, *args):
                return

            def do_POST(self):
                length = int(self.headers.get("Content-Length", "0"))
                tg_calls.append(self.rfile.read(length))
                raw = json.dumps({"ok": True}).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)

        outbox_srv, outbox_base = _start_mock_server(OutboxOK)
        tg_srv, tg_base = _start_mock_server(TgSpy)
        try:
            payload = {
                "status": "firing",
                "commonLabels": {"severity": "warning"},
                "alerts": [{"status": "firing", "labels": {"alertname": "CatavorHighP95Latency"}, "annotations": {"summary": "Latensi naik"}}],
            }
            ok, path, status, _ = relay.deliver_alertmanager_dual_path(
                payload=payload,
                bot_token="111111:AAHtestfallbacktoken",
                chat_id="-100123456",
                thread_id=3,
                ingest_url=f"{outbox_base}/internal/ops/monitoring-alert",
                api_base=tg_base,
            )
            self.assertTrue(ok)
            self.assertEqual(path, "catavor_outbox")
            self.assertEqual(status, 201)
            self.assertEqual(len(outbox_calls), 1)
            self.assertEqual(len(tg_calls), 0)
            self.assertNotIn("<b>", outbox_calls[0]["message_text"])
        finally:
            outbox_srv.shutdown()
            outbox_srv.server_close()
            tg_srv.shutdown()
            tg_srv.server_close()

    def test_dual_path_falls_back_to_direct_telegram_on_503_or_connection_refused(self) -> None:
        tg_calls = []

        class OutboxReject503(BaseHTTPRequestHandler):
            def log_message(self, *args):
                return

            def do_POST(self):
                raw = json.dumps({"success": False, "accepted": False, "reason": "no_active_routes"}).encode("utf-8")
                self.send_response(503)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)

        class TgDirectOK(BaseHTTPRequestHandler):
            def log_message(self, *args):
                return

            def do_POST(self):
                length = int(self.headers.get("Content-Length", "0"))
                tg_calls.append(json.loads(self.rfile.read(length).decode("utf-8")))
                raw = json.dumps({"ok": True, "result": {"message_id": 42}}).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)

        outbox_srv, outbox_base = _start_mock_server(OutboxReject503)
        tg_srv, tg_base = _start_mock_server(TgDirectOK)
        try:
            payload = {
                "status": "firing",
                "commonLabels": {"severity": "critical"},
                "alerts": [{"status": "firing", "labels": {"alertname": "CatavorBackendDown"}, "annotations": {"summary": "Backend mati"}}],
            }
            # Case A: outbox returns 503 accepted=false
            ok1, path1, status1, _ = relay.deliver_alertmanager_dual_path(
                payload=payload,
                bot_token="111111:AAHtestfallbacktoken",
                chat_id="-100123456",
                thread_id=3,
                ingest_url=f"{outbox_base}/internal/ops/monitoring-alert",
                api_base=tg_base,
            )
            self.assertTrue(ok1)
            self.assertEqual(path1, "direct_telegram_fallback")
            self.assertEqual(status1, 200)
            self.assertEqual(len(tg_calls), 1)
            self.assertEqual(tg_calls[0]["message_thread_id"], 3)
            self.assertEqual(tg_calls[0]["parse_mode"], "HTML")

            # Case B: backend completely unreachable (closed local port)
            outbox_srv.shutdown()
            outbox_srv.server_close()
            ok2, path2, status2, _ = relay.deliver_alertmanager_dual_path(
                payload=payload,
                bot_token="111111:AAHtestfallbacktoken",
                chat_id="-100123456",
                thread_id=3,
                ingest_url=f"{outbox_base}/internal/ops/monitoring-alert",
                api_base=tg_base,
            )
            self.assertTrue(ok2)
            self.assertEqual(path2, "direct_telegram_fallback")
            self.assertEqual(status2, 200)
            self.assertEqual(len(tg_calls), 2)
        finally:
            try:
                outbox_srv.server_close()
            except Exception:
                pass
            tg_srv.shutdown()
            tg_srv.server_close()


if __name__ == "__main__":
    unittest.main()
