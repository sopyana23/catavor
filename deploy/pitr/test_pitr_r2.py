#!/usr/bin/env python3
"""Unit tests for deploy/pitr/catavor-pitr-r2.py."""

import datetime
import importlib.util
import io
import os
import subprocess
import tarfile
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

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

    def test_dedicated_backup_config_never_falls_back(self):
        valid = dict(S3_ENDPOINT="account.r2.cloudflarestorage.com", S3_BUCKET="backup",
                     S3_SECRET_ACCESS_KEY="test-backup", S3_ACCESS_KEY_ID="backup-id")
        with tempfile.TemporaryDirectory() as td:
            app, backup = Path(td) / "app", Path(td) / "backup"
            app.write_text("S3_BUCKET=app\nS3_ACCESS_KEY_ID=app-id\nS3_SECRET_ACCESS_KEY=test-app\n")
            with self.assertRaises(RuntimeError):
                MOD.resolve_r2_config(app, backup)
            for field in valid:
                for value in ("", dict(S3_BUCKET="app", S3_ACCESS_KEY_ID="app-id",
                                       S3_SECRET_ACCESS_KEY="test-app", S3_ENDPOINT="http://example.invalid")[field]):
                    invalid = {**valid, field: value}
                    backup.write_text("".join(f"BACKUP_{k}={v}\n" for k, v in invalid.items()))
                    with self.assertRaises(RuntimeError):
                        MOD.resolve_r2_config(app, backup)
            backup.write_text("".join(f"BACKUP_{k}={v}\n" for k, v in valid.items()))
            result = MOD.resolve_r2_config(app, backup)
            self.assertTrue(result["isolated"])
            self.assertEqual(result["bucket"], "backup")
            self.assertFalse(MOD.resolve_r2_config(Path(td) / "offline", backup)["isolated"])

    def test_install_and_retention_require_verified_separation_offline(self):
        with mock.patch.object(MOD, "resolve_r2_config", return_value={"isolated": False}) as config, \
                mock.patch.object(MOD, "s3_request") as send, mock.patch("builtins.print"):
            with self.assertRaises(RuntimeError):
                MOD.cmd_check_config(None)
            with self.assertRaises(RuntimeError):
                MOD.cmd_prune_remote(SimpleNamespace(retention_days=14))
            config.return_value = {"isolated": True}
            self.assertEqual(MOD.cmd_check_config(None), 0)
            send.assert_not_called()

    @staticmethod
    def pair(key, day):
        return [dict(key=key + suffix, size=70, last_modified=f"{day}T00:00:00Z")
                for suffix in ("", ".sha256")]

    def test_select_prune_keys_only_recognized_complete_pairs(self):
        cutoff = datetime.datetime(2026, 12, 6, tzinfo=datetime.timezone.utc)
        items = []
        for i in range(1, 4):
            items += self.pair(MOD.BASE_PREFIX + f"pitr-base-2026110{i}-000000.tar.gpg", f"2026-11-0{i}")
        extra = self.pair(MOD.BASE_PREFIX + "foreign.tar.gpg", "2026-10-01")
        extra += self.pair(MOD.BASE_PREFIX + "pitr-base-20261104-000000.tar.gpg", "2026-11-04")[:1]
        extra += self.pair("other/pitr-base-20261001-000000.tar.gpg", "2026-10-01")
        extra += self.pair(MOD.BASE_PREFIX + "orphan", "2026-11-05")[1:]
        result = MOD.select_prune_keys(items + extra, cutoff, 2, ".tar.gpg")
        self.assertEqual(result, [o["key"] for o in items[:2]])
        items[1]["last_modified"] = "2026-12-10T00:00:00Z"
        self.assertNotIn(items[0]["key"], MOD.select_prune_keys(items, cutoff, 2, ".tar.gpg"))

    def test_local_prune_requires_remote_success_and_preserves_unknown_files(self):
        script = Path(MODULE_PATH).with_name("catavor-pitr-basebackup.sh").read_text()
        prune = script[script.index("# Prune old local"):script.index("BASE_BYTES=")]
        with tempfile.TemporaryDirectory() as td:
            names = ["pitr-base-2026110%d-000000.tar.gpg" % n for n in (1, 2, 3)] + ["pitr-base-x.tar.gpg"]
            for i, name in enumerate(names):
                p = Path(td) / name
                p.write_bytes(b"test")
                os.utime(p, (100 + i, 100 + i))
            for status, remaining in [("R2_PRUNE_SKIPPED reason=single_complete_base", names),
                                      ("R2_PRUNE_OK deleted=0", names[1:])]:
                subprocess.run(["bash", "-eu", "-c", prune], check=True,
                               env=dict(BASE_DIR=td, LOCAL_RETAIN_DAYS="3", prune_result=status))
                self.assertCountEqual(os.listdir(td), remaining)

    def test_unpack_only_expected_regular_files_once(self):
        for extra in (None, "../other", "base.tar.zst", "link", "unhandled.tar.zst"):
            with self.subTest(extra=extra), tempfile.TemporaryDirectory() as td:
                archive = Path(td) / "backup.tar"
                target = Path(td) / "tree"
                target.mkdir()
                with tarfile.open(archive, "w") as tf:
                    for name in ["./base.tar.zst", "./backup_manifest"] + ([extra] if extra else []):
                        member = tarfile.TarInfo("pg_wal.tar.zst" if name == "link" else name)
                        if name == "link":
                            member.type = tarfile.SYMTYPE
                            member.linkname = "../other"
                        member.size = 2
                        tf.addfile(member, io.BytesIO(b"ok"))
                if extra:
                    with self.assertRaises(RuntimeError):
                        MOD.unpack_backup(archive, target)
                    self.assertFalse((Path(td) / "other").exists())
                else:
                    MOD.unpack_backup(archive, target)
                    self.assertEqual((target / "base.tar.zst").read_bytes(), b"ok")

    def test_verifybackup_requires_matching_manifest_and_wal(self):
        with tempfile.TemporaryDirectory() as td, mock.patch.object(MOD.subprocess, "run") as run:
            run.side_effect = subprocess.CalledProcessError(1, "pg_verifybackup")
            with self.assertRaises(subprocess.CalledProcessError):
                MOD.verify_physical_backup(td, td)
            run.assert_called_once_with(["/usr/lib/postgresql/17/bin/pg_verifybackup", "-q", "-e", "-m",
                                         os.path.join(td, "backup_manifest"), td], check=True)
            (Path(td) / "postmaster.pid").write_text("1234")
            with self.assertRaisesRegex(RuntimeError, "PID"):
                MOD.verify_physical_backup(td, td)
            (Path(td) / "postmaster.pid").unlink()
            (Path(td) / "unexpected").symlink_to("missing")
            with self.assertRaises(RuntimeError):
                MOD.verify_physical_backup(td, td)
            self.assertEqual(run.call_count, 1)

    def test_drill_never_signals_pid_before_startup_or_removes_running_data(self):
        script = Path(MODULE_PATH).parents[1].joinpath("run-pitr-restore-drill.sh").read_text()
        self.assertNotIn("CASCADE", script)
        self.assertLess(script.index("unexpected PID file"), script.index("START_ATTEMPTED=1"))
        body = script[script.index("stop_drill()"):script.index("trap cleanup EXIT")]
        with tempfile.TemporaryDirectory() as td:
            for started, fail, remaining in [(0, 1, False), (1, 1, True), (1, 0, False)]:
                work = Path(td) / f"work-{started}-{fail}"
                work.mkdir()
                (work / "postmaster.pid").write_text("1234")
                trace = Path(td) / (work.name + ".trace")
                mock_shell = 'remove_markers() { :; }\nsudo() { echo stop >> "$TRACE"; return "$FAIL"; }\n'
                subprocess.run(["bash", "-eu", "-c", mock_shell + body + "\ncleanup"], check=True,
                               env=dict(WORK_DIR=str(work), DRILL_PGDATA=str(work), DRILL_PASSED="1",
                                        START_ATTEMPTED=str(started), PG_BIN_DIR=td, TRACE=str(trace), FAIL=str(fail)),
                               capture_output=True)
                self.assertEqual(work.exists(), remaining)
                self.assertEqual(trace.exists(), bool(started))

    def test_recovery_uses_original_backup_order_even_after_reupload(self):
        older = self.pair(MOD.BASE_PREFIX + "pitr-base-20261101-000000.tar.gpg", "2026-12-01")
        newer = self.pair(MOD.BASE_PREFIX + "pitr-base-20261115-000000.tar.gpg", "2026-11-15")
        unknown = self.pair(MOD.BASE_PREFIX + "foreign.tar.gpg", "2026-12-04")
        partial = self.pair(MOD.BASE_PREFIX + "pitr-base-20261203-000000.tar.gpg", "2026-12-03")[:1]
        with tempfile.TemporaryDirectory() as td, mock.patch.object(MOD, "resolve_r2_config"), \
                mock.patch.object(MOD, "list_objects", return_value=older + newer + unknown + partial), \
                mock.patch.object(MOD, "s3_request", return_value=(503, b"")) as send:
            with self.assertRaisesRegex(RuntimeError, "Failed downloading"):
                MOD.cmd_stage_r2_recovery(SimpleNamespace(work_dir=td))
            self.assertEqual(send.call_args.args[2], newer[0]["key"])

    def test_listing_requires_an_unambiguous_end(self):
        def page(token):
            return (200, f"<ListBucketResult><IsTruncated>true</IsTruncated>"
                         f"<NextContinuationToken>{token}</NextContinuationToken></ListBucketResult>".encode())
        for pages in ([(200, b"<ListBucketResult/>")], [page("a"), page("b"), page("a")]):
            with mock.patch.object(MOD, "s3_request", side_effect=pages), self.assertRaises(RuntimeError):
                MOD.list_objects({}, MOD.BASE_PREFIX)

    def test_remote_prune_aborts_on_error_and_protects_recovery_window(self):
        now = datetime.datetime.now(datetime.timezone.utc)
        def day(age):
            return (now - datetime.timedelta(days=age)).date()
        bases, wals = [], []
        for age in (31, 18, 8, 1):
            bases += self.pair(MOD.BASE_PREFIX + f"pitr-base-{day(age):%Y%m%d}-000000.tar.gpg", day(age))
        for age in (30, 16, 2):
            wals += self.pair(MOD.WAL_PREFIX + f"{age:024X}.zst.gpg", day(age))
        wals += self.pair(MOD.WAL_PREFIX + "00000002.history.zst.gpg", day(40))
        args = SimpleNamespace(retention_days=14)
        bases[1]["last_modified"] = f"{day(15)}T00:00:00Z"
        with mock.patch.object(MOD, "resolve_r2_config", return_value={"isolated": True}), \
                mock.patch.object(MOD, "list_objects", side_effect=lambda cfg, p: bases if p == MOD.BASE_PREFIX else wals), \
                mock.patch.object(MOD, "s3_request") as send, mock.patch("builtins.print") as report:
            for status in (403, 503):
                send.return_value = (status, b"")
                with self.assertRaises(RuntimeError):
                    MOD.cmd_prune_remote(args)
                send.assert_called_once()
                send.reset_mock()
                report.assert_not_called()
            send.return_value = (204, b"")
            self.assertEqual(MOD.cmd_prune_remote(args), 0)
            self.assertEqual([call.args[2] for call in send.call_args_list],
                             [o["key"] for o in bases[:2] + wals[:2]])
            send.reset_mock()
            del bases[2:]
            self.assertEqual(MOD.cmd_prune_remote(args), 0)
            send.assert_not_called()
            bases.clear()
            with self.assertRaises(RuntimeError):
                MOD.cmd_prune_remote(args)
            send.assert_not_called()

    def test_incomplete_listing_cannot_authorize_deletion(self):
        with mock.patch.object(MOD, "s3_request", return_value=(200, b"<List><IsTruncated>true</IsTruncated></List>")):
            with self.assertRaises(RuntimeError):
                MOD.list_objects({}, MOD.BASE_PREFIX)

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
