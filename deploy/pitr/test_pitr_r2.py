#!/usr/bin/env python3
"""Unit tests for deploy/pitr/catavor-pitr-r2.py."""

import datetime
import importlib.util
import os
import tempfile
import unittest

MODULE_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "catavor-pitr-r2.py")
SPEC = importlib.util.spec_from_file_location("catavor_pitr_r2", MODULE_PATH)
MOD = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MOD)


class TestCatavorPitrR2(unittest.TestCase):
    def test_valid_wal_names(self):
        for ok in (
            "00000001000000000000000A",
            "00000001000000000000000A.00000028.backup",
            "00000002.history",
            "00000001000000000000000A.partial",
        ):
            self.assertTrue(MOD.is_valid_wal_name(ok), f"expected valid: {ok}")

        for bad in (
            "",
            "../etc/passwd",
            "sub/00000001000000000000000A",
            "00000001;rm -rf /",
            "00000001$(id)",
            "a\\b",
        ):
            self.assertFalse(MOD.is_valid_wal_name(bad), f"expected invalid: {bad}")

    def test_select_prune_keys_preserves_newest_two_basebackups(self):
        now = datetime.datetime(2026, 12, 20, 0, 0, tzinfo=datetime.timezone.utc)
        cutoff = now - datetime.timedelta(days=14)
        objects = [
            {"key": "private/backups/pitr/basebackups/pitr-base-old1.tar.gpg", "size": 100, "last_modified": "2026-11-01T01:30:00Z"},
            {"key": "private/backups/pitr/basebackups/pitr-base-old1.tar.gpg.sha256", "size": 70, "last_modified": "2026-11-01T01:30:00Z"},
            {"key": "private/backups/pitr/basebackups/pitr-base-old2.tar.gpg", "size": 100, "last_modified": "2026-11-15T01:30:00Z"},
            {"key": "private/backups/pitr/basebackups/pitr-base-old2.tar.gpg.sha256", "size": 70, "last_modified": "2026-11-15T01:30:00Z"},
            {"key": "private/backups/pitr/basebackups/pitr-base-old3.tar.gpg", "size": 100, "last_modified": "2026-11-25T01:30:00Z"},
            {"key": "private/backups/pitr/basebackups/pitr-base-old3.tar.gpg.sha256", "size": 70, "last_modified": "2026-11-25T01:30:00Z"},
        ]
        # Even though all 3 are older than cutoff, newest 2 (old2 & old3 + sha256) MUST be kept!
        to_del = MOD.select_prune_keys(objects, cutoff, keep_newest_min=2, suffix_filter=".tar.gpg")
        self.assertEqual(
            to_del,
            [
                "private/backups/pitr/basebackups/pitr-base-old1.tar.gpg",
                "private/backups/pitr/basebackups/pitr-base-old1.tar.gpg.sha256",
            ],
        )

    def test_update_prom_metrics_merges_and_increments(self):
        with tempfile.TemporaryDirectory() as td:
            prom_file = os.path.join(td, "catavor_pitr.prom")
            MOD.update_prom_metrics(
                {"catavor_pitr_basebackup_size_bytes": 4096, "catavor_pitr_wal_ship_consecutive_failures": 0},
                path=prom_file,
                increments={"catavor_pitr_wal_shipped_total": 3},
            )
            merged = MOD.update_prom_metrics(
                {"catavor_pitr_wal_spool_pending_files": 0},
                path=prom_file,
                increments={"catavor_pitr_wal_shipped_total": 2},
            )
            self.assertEqual(merged["catavor_pitr_basebackup_size_bytes"], 4096.0)
            self.assertEqual(merged["catavor_pitr_wal_shipped_total"], 5.0)
            with open(prom_file, "r", encoding="utf-8") as fh:
                content = fh.read()
            self.assertIn("catavor_pitr_wal_shipped_total 5", content)
            self.assertIn("catavor_pitr_basebackup_size_bytes 4096", content)


if __name__ == "__main__":
    unittest.main()
