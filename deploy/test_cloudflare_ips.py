"""Offline tests for the non-root Caddy job."""
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

if __package__:
    from . import cloudflare_ips as cf
else:
    import cloudflare_ips as cf


class EdgeSync(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.path = self.root / cf.INCLUDE
        self.path.parent.mkdir()
        snippet = Path(__file__).with_name("cloudflare-ips.caddy").read_text()
        self.old = cf.canonical(snippet.split("{args[:]} ")[1].split())
        self.new = cf.canonical(self.old[:-1])
        self.path.write_bytes(cf.render(self.old))
        self.before = self.servers(self.old)
        self.live = self.before
        self.requests = []
        mocks = patch.multiple(cf, CADDY=self.root,
                               candidate=lambda k: self.root / k,
                               read_servers=lambda: (self.live, str(len(self.requests))),
                               patch_servers=self.patch_servers,
                               adapt=lambda: self.servers(self.path.read_text().split()[1:]),
                               healthy=lambda: None)
        mocks.start()
        self.addCleanup(mocks.stop)

    def servers(self, ips):
        sites = [{"remote_ip": {"ranges": ["127.0.0.1", "::1"] + ips}} for _ in range(2)]
        return {"srv0": {"trusted_proxies": {"ranges": ips}, "routes": sites}}

    def patch_servers(self, obj, etag):
        self.assertEqual(etag, str(len(self.requests)))
        self.requests.append(obj)
        self.live = obj

    def test_root_forbidden(self):
        with patch.object(os, "geteuid", return_value=0):
            for action in ("publish", "api", "web"):
                with self.assertRaises(ValueError):
                    cf.main(action)

    def test_reject_invalid_networks(self):
        for bad in ("127.0.0.0/8", "10.0.0.0/8", "1.1.1.1/20", "::/0",
                    "2606:4700::/33", self.old[0], "1.2.3.0/24\nimport /tmp/a", "<html>"):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                cf.canonical([bad] + self.old)
        with self.assertRaises(ValueError):
            cf.canonical(self.old[:4])

    def test_sources_and_freshness(self):
        v4 = [v for v in self.old if ":" not in v]
        v6 = [v for v in self.old if ":" in v]
        api = {"success": True, "result": {"ipv4_cidrs": v4, "ipv6_cidrs": v6}}
        with patch.object(cf, "official", side_effect=[
                "\n".join(v4), "\n".join(reversed(v6)), json.dumps(api)]):
            cf.fetch("web")
            cf.fetch("api")
        self.assertEqual(cf.agreed_ranges(), self.old)
        file = cf.candidate("api")
        file.write_text("\n".join(self.new))
        with self.assertRaisesRegex(ValueError, "disagree"):
            cf.agreed_ranges()
        os.utime(file, (0, 0))
        with self.assertRaisesRegex(ValueError, "stale"):
            cf.agreed_ranges()
        file.unlink()
        file.symlink_to(cf.candidate("web"))
        with self.assertRaises(OSError):
            cf.agreed_ranges()

    def test_unchanged_or_check_never_writes(self):
        before = self.path.stat().st_ino
        cf.publish(self.old)
        cf.publish(self.new, check=True)
        self.assertEqual(self.path.stat().st_ino, before)
        self.assertEqual(self.requests, [])

    def test_three_lists_change_together(self):
        cf.publish(self.new)
        self.assertEqual(self.live, self.servers(self.new))
        self.assertEqual(self.path.read_bytes(), cf.render(self.new))
        self.assertEqual(self.path.with_suffix(".previous").read_bytes(), cf.render(self.old))

    def test_reject_drift_or_unexpected_candidate(self):
        self.live = {}
        with self.assertRaisesRegex(ValueError, "disk"):
            cf.publish(self.new)
        self.live = self.before
        with patch.object(cf, "adapt", side_effect=[self.before, {}]):
            with self.assertRaisesRegex(ValueError, "unrelated"):
                cf.publish(self.new)
        self.assertEqual(self.path.read_bytes(), cf.render(self.old))
        self.assertEqual(self.requests, [])

    def test_health_failure_restores_file_and_server(self):
        with patch.object(cf, "healthy", side_effect=[None, ValueError("not ready"), None]):
            with self.assertRaisesRegex(ValueError, "not ready"):
                cf.publish(self.new)
        self.assertEqual(self.requests, [self.servers(self.new), self.before])
        self.assertEqual(self.path.read_bytes(), cf.render(self.old))

    def test_concurrent_change_never_overwritten(self):
        def conflict(*args):
            self.live = {"other": {}}
            raise ValueError("HTTP 412")
        with patch.object(cf, "patch_servers", side_effect=conflict) as patcher:
            with self.assertRaisesRegex(ValueError, "concurrent"):
                cf.publish(self.new)
        patcher.assert_called_once()
        self.assertEqual(self.path.read_bytes(), cf.render(self.old))
        self.assertEqual(self.live, {"other": {}})
