import importlib.util
import pathlib
import unittest

MOD_PATH = pathlib.Path(__file__).with_name("catavor-alert-relay.py")
SPEC = importlib.util.spec_from_file_location("catavor_alert_relay", MOD_PATH)
assert SPEC and SPEC.loader
relay = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(relay)


class TestCatavorAlertRelay(unittest.TestCase):
    def test_redact_secret_scrubs_bot_url_and_raw_token(self) -> None:
        tok = "123456:ABC-DEF_secret_token_999"
        err = f"Post https://api.telegram.org/bot{tok}/sendMessage failed (token={tok})"
        redacted = relay.redact_secret(err, tok)
        self.assertNotIn(tok, redacted)
        self.assertIn("/bot[REDACTED]/sendMessage", redacted)
        self.assertIn("[REDACTED]", redacted)

    def test_format_alertmanager_firing_and_resolved_without_emojis(self) -> None:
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
        msg = relay.format_alertmanager_payload(payload)
        self.assertIn("[FIRING: CRITICAL] Catavor Monitoring", msg)
        self.assertIn("CatavorRedisDegraded", msg)
        self.assertIn("&lt;prod&gt;", msg)
        self.assertIn("2026-12-05 03:00:00 WIB", msg)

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
        msg_res = relay.format_alertmanager_payload(resolved_payload)
        self.assertIn("[RESOLVED] Catavor Monitoring", msg_res)
        self.assertIn("2026-12-05 03:05:00 WIB", msg_res)


if __name__ == "__main__":
    unittest.main()
