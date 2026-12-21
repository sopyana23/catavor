"""Offline release checks. All service commands operate on temporary fixtures."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

DEPLOY = Path(__file__).resolve().parent


class ReleaseControls(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.bin = self.root / "bin"
        self.bin.mkdir()
        self.env = {
            "PATH": f"{self.bin}:/usr/bin:/bin",
            "TMPDIR": str(self.root),
            "HOME": str(self.root),
            "APP_USER": "catavor-test-no-such-user",
            "TRACE": str(self.root / "trace"),
            "ENV_FILE": str(self.root / "config"),
            "INSTALL_ROOT": str(self.root / "active"),
            "BACKUP_DIR": str(self.root / "backups"),
        }

    def script(self, path, body):
        path.write_text("#!/bin/bash\nset -eu\n" + body + "\n")
        path.chmod(0o755)

    def test_preflight_checks_actual_tls_persistence_and_eviction(self):
        subprocess.run(["bash", DEPLOY / "generate-prod-secrets.sh"],
                       env=dict(self.env, OUT_FILE=self.env["ENV_FILE"]), capture_output=True, check=True)
        self.script(self.bin / "redis-cli", """
if [[ "${!#}" == ping ]]; then echo PONG; else printf '%s' "$STATUS"; fi""")
        self.script(self.bin / "psql", """
[[ "$*" == *pg_stat_ssl* && "$*" == *pg_backend_pid* ]] && echo "$TLS" """)
        healthy = ("aof_enabled:1\r\naof_last_write_status:ok\r\n"
                   "aof_last_bgrewrite_status:ok\r\nmaxmemory_policy:noeviction\r\n")
        for status, tls, rc in [(healthy, "1", 0), (healthy, "0", 1), (healthy, "", 1), ("", "1", 1),
                                (healthy.replace(":1", ":0"), "1", 1),
                                (healthy.replace("rewrite_status:ok", "rewrite_status:err"), "1", 1),
                                (healthy.replace("write_status:ok", "write_status:err"), "1", 1),
                                (healthy.replace("noeviction", "volatile-lru"), "1", 1)]:
            with self.subTest(tls=tls, status=status):
                result = subprocess.run(["bash", DEPLOY / "preflight-check.sh"], timeout=10,
                                        env=dict(self.env, STATUS=status, TLS=tls), capture_output=True)
                self.assertEqual(result.returncode, rc)

    def test_preflight_stops_wrong_release_identity_before_probes(self):
        marker = self.root / "runtime-postgres.env"
        dropin = self.root / "90-database-runtime.conf"
        script = self.root / "preflight-check.sh"
        script.write_text((DEPLOY / script.name).read_text()
                          .replace("/etc/catavor/runtime-postgres.env", str(marker))
                          .replace("/etc/systemd/system/catavor.service.d/90-database-runtime.conf", str(dropin)))
        self.script(self.bin / "psql", 'echo psql >> "$TRACE"')
        self.script(self.bin / "redis-cli", 'echo redis >> "$TRACE"')
        config = Path(self.env["ENV_FILE"])
        for path, role in [(None, "catavor_migrator"), (marker, "catavor_app"), (dropin, "catavor_app"),
                           (marker, "")]:
            with self.subTest(marker=path, role=role):
                if path:
                    path.touch()
                config.write_text(f'DB_USER="{role}"\n')
                config.chmod(0o600)
                result = subprocess.run(["bash", script], env=self.env, timeout=10, capture_output=True)
                self.assertEqual(result.returncode, 2)
                self.assertIn(b"[HOLD]", result.stderr)
                self.assertFalse(Path(self.env["TRACE"]).exists())
                if path:
                    path.unlink()

    def cutover(self, *, active_after="original", **env):
        root = self.root
        (root / "backend").mkdir()
        (root / "deploy").mkdir()
        for device in ("desktop", "mobile", "tablet"):
            (root / "frontend" / device).mkdir(parents=True)
            (root / "public" / device).mkdir(parents=True)
            (root / "public" / device / "index.html").write_text("candidate")
            prior = root / "active/public" / device
            prior.mkdir(parents=True)
            (prior / "index.html").write_text("original")
        active = root / "active/bin"
        active.mkdir(parents=True)
        if env.get("FAIL_AT") != "partial-install":
            (active / "catavor-server").write_text("original")
        if env.get("FAIL_AT") == "unsafe-build":
            (root / "public/mobile/link").symlink_to(root / "config")
        (root / "config").write_text(
            f"STORAGE_LOCAL_ROOT={root}/data\nSTORAGE_PRIVATE_ROOT={root}/private\n"
            + env.pop("database_settings", "")
        )
        self.script(root / "deploy/preflight-check.sh", '[[ "$SKIP_LIVE_PROBES" == 0 && "$SKIP_PERM_CHECK" == 0 ]]')
        script = root / "deploy/backup-and-cutover.sh"
        shutil.copyfile(DEPLOY / script.name, script)
        self.script(active / "catavor-admin-cli", """
echo "active $*" >> "$TRACE"
test "$1 $2" = "-check-go-live -require-mfa-enrolled"
[[ "${FAIL_AT:-}" != hold-old || "$0" != */recovery/* ]]
test "$FAIL_AT" != active""")
        self.script(self.bin / "candidate", """
echo "candidate $*" >> "$TRACE"
if [[ "$1" == -check-go-live ]]; then
    test "$2" = -require-mfa-enrolled
    test "$FAIL_AT" != candidate
    if [[ "$0" == "$INSTALL_ROOT/bin/catavor-admin-cli" ]]; then
        case "$FAIL_AT" in
            corrupt) echo damaged >> "$BACKUP_DIR"/*/release.tar; exit 2 ;;
            final|hold-old) exit 2 ;;
        esac
    fi
fi""")
        self.script(self.bin / "go", """
while [[ "$1" != -o ]]; do shift; done
cp "$TMPDIR/bin/candidate" "$2" """)
        self.script(self.bin / "pg_dump", 'echo dump >> "$TRACE"; echo data > "${!#}"')
        self.script(self.bin / "psql", 'echo t')
        self.script(self.bin / "systemctl", """
echo "service $*" >> "$TRACE"
test "$1" != is-active
if [[ "$1" == restart && "$FAIL_AT" == restart ]] && ! grep -q original "$INSTALL_ROOT/bin/catavor-server"; then
    exit 2
fi""")
        self.script(self.bin / "curl", """
echo health >> "$TRACE"
[[ "$*" == *"%{http_code}"* ]]
if [[ "$FAIL_AT" == redirect && "${!#}" == */readyz ]] && ! grep -q original "$INSTALL_ROOT/bin/catavor-server"; then
    echo 302
else
    echo 200
fi""")
        self.script(self.bin / "sleep", "true")
        self.script(self.bin / "runuser", 'shift 3; exec "$@"')
        for tool in ("pg_restore", "npm", "chgrp"):
            self.script(self.bin / tool, "true")
        result = subprocess.run(["bash", script], env={**self.env, **env}, cwd=root,
                                capture_output=True, text=True, timeout=10)
        success = env.get("FAIL_AT") == "none"
        self.assertEqual(result.returncode, 0 if success else 2, result.stderr)
        if env.get("FAIL_AT") == "partial-install":
            self.assertFalse((active / "catavor-server").exists())
            self.assertTrue((active / "catavor-admin-cli").exists())
        else:
            self.assertEqual((active / "catavor-server").read_text() == "original",
                             not success and active_after == "original")
        for device in ("desktop", "mobile", "tablet"):
            self.assertEqual((root / "active/public" / device / "index.html").read_text(),
                             "candidate" if success else active_after)
        if env.get("FAIL_AT") not in (None, "active", "partial-install"):
            archive, = (root / "backups").glob("*/release.tar")
            intact = Path(str(archive) + ".sha256").read_text().split()[0] == hashlib.sha256(archive.read_bytes()).hexdigest()
            self.assertEqual(intact, env.get("FAIL_AT") != "corrupt")
        trace = root / "trace"
        return trace.read_text().splitlines() if trace.exists() else []

    def test_runtime_cutover_only_checks_schema(self):
        trace = self.cutover(FAIL_AT="none", database_settings=(
            "DB_USER=catavor_runtime\nSKIP_DB_MIGRATE=true\nDB_AUTO_MIGRATE=false\n"
        ))
        self.assertIn("dump", trace)
        self.assertNotIn("candidate -migrate", trace)
        self.assertEqual(trace.count("candidate -check-go-live -require-mfa-enrolled"), 2)
        self.assertIn("service restart catavor.service", trace)

    def test_runtime_pending_migration_stops_before_switch(self):
        trace = self.cutover(FAIL_AT="candidate", database_settings=(
            "DB_USER=catavor_runtime\nSKIP_DB_MIGRATE=true\nDB_AUTO_MIGRATE=false\n"
        ))
        self.assertEqual(trace, [
            "active -check-go-live -require-mfa-enrolled", "dump",
            "candidate -check-go-live -require-mfa-enrolled",
        ])

    def test_runtime_requires_explicit_migration_flags(self):
        self.assertEqual(self.cutover(database_settings="DB_USER=catavor_runtime\n"), [])

    def test_runtime_cannot_bootstrap_empty_database(self):
        self.assertEqual(self.cutover(BOOTSTRAP_EMPTY_DB="1", database_settings=(
            "DB_USER=catavor_runtime\nSKIP_DB_MIGRATE=true\nDB_AUTO_MIGRATE=false\n"
        )), [])

    def test_runtime_rejects_automatic_migration(self):
        self.assertEqual(self.cutover(database_settings=(
            "DB_USER=catavor_runtime\nSKIP_DB_MIGRATE=true\nDB_AUTO_MIGRATE=true\n"
        )), [])

    def test_migrator_never_runs_application_release(self):
        self.assertEqual(self.cutover(database_settings="DB_USER=catavor_migrator\n"), [])

    def test_missing_quorum_stops_before_backup(self):
        self.assertEqual(self.cutover(FAIL_AT="active"),
                         ["active -check-go-live -require-mfa-enrolled"])

    def test_failed_candidate_stops_before_install_or_restart(self):
        self.assertEqual(self.cutover(FAIL_AT="candidate"), [
            "active -check-go-live -require-mfa-enrolled", "dump",
            "candidate -migrate", "candidate -check-go-live -require-mfa-enrolled",
        ])

    def test_success_rechecks_strict_gate_after_readiness(self):
        self.assertEqual(self.cutover(FAIL_AT="none"), [
            "active -check-go-live -require-mfa-enrolled", "dump", "candidate -migrate",
            "candidate -check-go-live -require-mfa-enrolled", "service daemon-reload",
            "service restart catavor.service", "health", "health",
            "candidate -check-go-live -require-mfa-enrolled",
        ])

    def test_compatible_rollback_rechecks_previous_release_on_redirect(self):
        trace = self.cutover(FAIL_AT="redirect", ROLLBACK_COMPATIBLE="1")
        self.assertEqual(trace.count("service restart catavor.service"), 2)
        self.assertEqual(trace[-3:], ["health", "health", "active -check-go-live -require-mfa-enrolled"])

    def test_compatible_rollback_on_restart_failure(self):
        trace = self.cutover(FAIL_AT="restart", ROLLBACK_COMPATIBLE="1")
        self.assertEqual(trace[-3:], ["health", "health", "active -check-go-live -require-mfa-enrolled"])

    def test_compatible_rollback_on_failed_final_gate(self):
        trace = self.cutover(FAIL_AT="final", ROLLBACK_COMPATIBLE="1")
        self.assertEqual(trace[-3:], ["health", "health", "active -check-go-live -require-mfa-enrolled"])

    def test_bootstrap_refuses_existing_install(self):
        self.assertEqual(self.cutover(BOOTSTRAP_EMPTY_DB="1"), [])

    def test_bootstrap_refuses_remaining_spa_and_cli_even_without_server(self):
        self.assertEqual(self.cutover(BOOTSTRAP_EMPTY_DB="1", FAIL_AT="partial-install"), [])

    def test_unsafe_build_stops_before_migration(self):
        self.assertEqual(self.cutover(FAIL_AT="unsafe-build"),
                         ["active -check-go-live -require-mfa-enrolled", "dump"])

    def test_no_automatic_downgrade_without_compatibility(self):
        trace = self.cutover(FAIL_AT="final", active_after="candidate")
        self.assertEqual(trace.count("service restart catavor.service"), 1)

    def test_rollback_rejects_damaged_archive(self):
        trace = self.cutover(FAIL_AT="corrupt", ROLLBACK_COMPATIBLE="1", active_after="candidate")
        self.assertEqual(trace.count("service restart catavor.service"), 1)

    def test_rollback_requires_previous_cli_to_accept_current_schema(self):
        trace = self.cutover(FAIL_AT="hold-old", ROLLBACK_COMPATIBLE="1", active_after="candidate")
        self.assertEqual(trace.count("service restart catavor.service"), 1)
        self.assertTrue(trace[-1].startswith("active -check-go-live"))

    def test_offline_media_inventory(self):
        source, restored = self.root / "source", self.root / "restored"
        def item(key, digest="a"):
            return json.dumps(dict(key="private/" + key, bytes=19, sha256=digest * 64)) + "\n"
        source.write_text(item("a") + item("b") + item("c"))
        for content, code in [(source.read_text(), 0), (item("a") + item("c", "b") + item("d"), 1),
                              (item("a") * 2, 2), (item("b") + item("a"), 2), ("{}", 2),
                              ('{"key":"alias",' + item("a")[1:], 2),
                              ('{"Key":"alias",' + item("a")[1:], 2)]:
            restored.write_text(content)
            result = subprocess.run(["python3", DEPLOY / "verify_media_restore.py", source, restored],
                                    env=self.env, capture_output=True, text=True, timeout=10)
            self.assertEqual(result.returncode, code)
            self.assertNotIn("private/", result.stdout + result.stderr)
            if code == 1:
                self.assertEqual(json.loads(result.stdout), dict(matched=1, missing=1, extra=1, changed=1))

    def test_cloudflare_job_is_separate_from_application_files(self):
        publisher = (DEPLOY / "catavor-cloudflare-ips.service").read_text()
        fetch = (DEPLOY / "catavor-cf-fetch@.service").read_text()
        for unit in (publisher, fetch):
            self.assertNotIn("/opt/catavor", "\n".join(
                line for line in unit.splitlines() if not line.startswith("InaccessiblePaths=")))
            self.assertNotIn("User=root", unit)
            self.assertNotIn("ExecStart=+", unit)
            for entry in ("ProtectSystem=strict", "NoNewPrivileges=true", "CapabilityBoundingSet=",
                          "PrivateTmp=true", "ProtectHome=true"):
                self.assertIn(entry, unit.splitlines())
        self.assertIn("User=cv-cf-%i", fetch.splitlines())
        self.assertIn("DynamicUser=yes", fetch.splitlines())
        self.assertIn("IPAddressDeny=127.0.0.0/8 ::1/128", fetch)
        self.assertNotIn("ReadWritePaths=", fetch)
        self.assertIn("User=catavor-cf-apply", publisher.splitlines())
        self.assertIn("IPAddressDeny=any", publisher.splitlines())
        self.assertIn("IPAddressAllow=127.0.0.1/32", publisher.splitlines())
        self.assertEqual([s for s in publisher.splitlines() if s.startswith("ReadWritePaths=")],
                         ["ReadWritePaths=/etc/caddy/catavor-edge"])
        for name in ("web", "api"):
            self.assertIn("catavor-cf-fetch@" + name + ".service", publisher)
            self.assertIn(f"BindReadOnlyPaths=/run/private/catavor-cf-{name}:/run/catavor-cf-{name}",
                          publisher.splitlines())
        self.assertIn("cloudflare_ips.py publish", publisher)

    def test_cloudflare_sync_suite(self):
        result = subprocess.run(
            ["python3", "-I", "-B", "-m", "unittest", "discover", "-s", str(DEPLOY),
             "-p", "test_cloudflare_ips.py"],
            env=self.env, capture_output=True, text=True, timeout=15)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("test", result.stderr)
        self.assertNotIn("Ran 0 tests", result.stderr)

    def test_snapshot_reconciliation(self):
        src, dst = self.root / "source", self.root / "target"
        for tree in (src, dst):
            for folder in ("storage", "private_storage"):
                (tree / folder).mkdir(parents=True)
        cmd = ["python3", DEPLOY / "verify_media_restore.py", "--trees", src, dst]
        for tree in (src, dst):
            (tree / "storage/product").write_bytes(b"ok")
        (src / "private_storage/proof").write_bytes(b"paid")
        (src / "storage/missing").write_bytes(b"missing")
        (dst / "private_storage/proof").write_bytes(b"lost")
        (dst / "storage/extra").write_bytes(b"extra")
        (dst / "storage/.catavor-upload-pending").write_bytes(b"partial")
        plan = self.root / "retry.jsonl"
        result = subprocess.run(cmd + ["--retry-plan", plan], capture_output=True, text=True)
        self.assertEqual(result.returncode, 1)
        self.assertEqual(json.loads(result.stdout), dict(changed=1, matched=1, extra=1, missing=1))
        self.assertEqual(plan.stat().st_mode & 0o777, 0o600)
        self.assertNotIn("proof", result.stdout + result.stderr + plan.read_text())
        tasks = [json.loads(line) for line in plan.read_text().splitlines()]
        self.assertEqual(tasks, [dict(object_id=hashlib.sha256(k).hexdigest(), reason=r)
                                 for k, r in [(b"missing", "missing"), (b"private/proof", "changed")]])
        self.assertEqual(subprocess.run(cmd + ["--retry-plan", plan], capture_output=True).returncode, 2)
        self.assertEqual(tasks, [json.loads(line) for line in plan.read_text().splitlines()])
        self.assertEqual(subprocess.run(cmd + ["--retry-plan", src / "plan"], capture_output=True).returncode, 2)
        reserved = dst / "storage/.catavor-upload-folder"
        reserved.mkdir()
        self.assertEqual(subprocess.run(cmd, capture_output=True).returncode, 2)
        reserved.rmdir()
        (dst / "storage/link").symlink_to(src / "storage/product")
        self.assertEqual(subprocess.run(cmd, capture_output=True).returncode, 2)
        (dst / "storage/link").unlink()
        (dst / "storage/extra").unlink()
        (dst / "storage/missing").write_bytes(b"missing")
        (dst / "private_storage/proof").write_bytes(b"paid")
        self.assertEqual(subprocess.run(cmd, capture_output=True).returncode, 0)

    def test_archive_only_requires_independent_evidence(self):
        src, active, archive = (self.root / name for name in ("disk", "active", "recovered"))
        index = self.root / "index"
        plan = self.root / "plan"
        key = "private/stores/1/billing/test.webp"
        old = dict(key=key, bytes=8, sha256="a"*64)
        public = dict(key="stores/9/products/item", bytes=2, sha256="b"*64)
        rows = "".join(json.dumps(r) + "\n" for r in (old, public))
        src.write_text(rows)
        active.write_text(json.dumps(public))
        archive.write_text(rows)
        item = dict(object_id=hashlib.sha256(key.encode()).hexdigest(), bytes=8,
                    sha256="a"*64, scope="private")
        index.write_text(json.dumps(dict(version=1, objects=[item],
                                         classification="archive-only-no-automatic-publication")))
        cmd = ["python3", DEPLOY / "verify_media_restore.py", src, active, "--archive-index", index,
               "--index-sha256", hashlib.sha256(index.read_bytes()).hexdigest(), "--archive-copy"]
        def verify(copy, code):
            r = subprocess.run(cmd + [copy, "--retry-plan", plan], text=True, capture_output=True, timeout=10)
            self.assertEqual(r.returncode, code)
            self.assertNotIn(key, r.stdout + r.stderr)
            if code == 2:
                self.assertFalse(plan.exists())
            return r
        verify(src, 2)
        archive.write_text(json.dumps(public))
        verify(archive, 2)
        archive.write_text(rows.replace("a"*64, "c"*64))
        verify(archive, 2)
        archive.write_text(rows)
        active.write_text(rows)
        verify(archive, 2)
        active.write_text(json.dumps(public))
        src.write_text(rows.replace("a"*64, "d"*64))
        verify(archive, 2)
        src.write_text(rows)
        signed = index.read_bytes()
        index.write_bytes(signed + b" ")
        verify(archive, 2)
        index.write_bytes(signed)
        self.assertEqual(json.loads(verify(archive, 0).stdout),
                         dict(matched=1, archived_only=1, changed=0, missing=0, extra=0))
        self.assertEqual(plan.read_bytes(), b"")
        plan.unlink()
        active.write_text("")
        self.assertEqual(json.loads(verify(archive, 1).stdout)["missing"], 1)
        self.assertEqual(json.loads(plan.read_text())["object_id"], hashlib.sha256(public["key"].encode()).hexdigest())

    def test_archive_index_requires_matching_scope_across_three_trees(self):
        disk, active, recovered = (self.root / n for n in ("disk", "active", "recovered"))
        for tree in (disk, active, recovered):
            for folder in ("storage", "private_storage"):
                (tree / folder).mkdir(parents=True)
            (tree / "storage/product").write_bytes(b"ok")
            if tree != active:
                (tree / "private_storage/proof").write_bytes(b"paid")
        index = self.root / "index"
        for scope, rc in [("public", 2), ("private", 0)]:
            entry = dict(object_id=hashlib.sha256(b"private/proof").hexdigest(), scope=scope,
                         bytes=4, sha256=hashlib.sha256(b"paid").hexdigest())
            index.write_text(json.dumps(dict(version=1, objects=[entry],
                                             classification="archive-only-no-automatic-publication")))
            cmd = ["python3", DEPLOY / "verify_media_restore.py", "--trees", disk, active,
                   "--archive-index", index, "--index-sha256", hashlib.sha256(index.read_bytes()).hexdigest(),
                   "--archive-copy", recovered]
            result = subprocess.run(cmd, env=self.env, capture_output=True, timeout=10)
            self.assertEqual(result.returncode, rc)
            if not rc:
                self.assertEqual(json.loads(result.stdout)["archived_only"], 1)

    def test_backup_failure_keeps_previous_recovery_set(self):
        backup = self.root / "archives"
        old = backup / "postgres/catavor-old.dump.gpg"
        old.parent.mkdir(parents=True)
        old.write_text("previous")
        os.utime(old, (1, 1))
        key = self.root / "backup-encryption.key"
        (self.root / "monitor-alert.env").write_text("")
        script = self.root / "backup.sh"
        source = (DEPLOY / "catavor-pg-backup.sh").read_text()
        for path, dst in [("/var/backups/catavor", backup), ("/usr/local/sbin", self.bin),
                          ("/etc/catavor", self.root), ("/var/lib/catavor", self.root)]:
            source = source.replace(path, str(dst))
        script.write_text(source)
        self.script(self.bin / "su", """
if [[ "$*" == *psql* ]]; then
    grep -F -- '--snapshot="$CATAVOR_SNAPSHOT"' >/dev/null || exit 1
    echo 'users=2' >&2
    if [[ "$MODE" != partial ]]; then
        printf 'stores=2\\nproducts=5\\nsubscription_plans=3\\nactivity_logs=0\\n' >&2
    fi
fi
echo synthetic""")
        self.script(self.bin / "pg_restore", "true")
        self.script(self.bin / "gpg", """
cp "${!#}" "${@: -2:1}"
if [[ "$MODE" = encryption-failure ]]; then exit 23; fi""")
        self.script(self.bin / "tar", """[[ "$2" = '--exclude=.catavor-upload-*' ]]
echo synthetic > "$4" """)
        self.script(self.bin / "catavor-r2-sync.py", """
if [[ "$1" = --record-state ]]; then exit 0; fi
if [[ "$2" = "private/backups/$MODE" ]]; then exit 1; fi""")
        self.script(self.bin / "logger", "true")
        self.script(self.bin / "curl", 'echo "$*" >> "$TRACE"')
        self.script(self.bin / "catavor-healthcheck.py", 'echo alert >> "$TRACE"')
        trace = self.root / "trace"
        for mode in ("missing-key", "directory-key", "empty-key", "encryption-failure",
                     "postgres", "globals", "storage", "partial", "success"):
            if mode == "directory-key":
                key.mkdir()
            elif mode == "empty-key":
                key.rmdir()
                key.touch()
            elif mode != "missing-key":
                key.write_text("fixture")
            trace.write_text("")
            env = dict(self.env, MODE=mode, CATAVOR_BACKUP_INVENTORY="1" if mode in ("partial", "success") else "0")
            result = subprocess.run(["bash", script], env=env, capture_output=True, timeout=10)
            self.assertEqual(result.returncode == 0, mode == "success", mode)
            self.assertEqual(old.exists(), mode != "success", mode)
            self.assertEqual(trace.read_text().count("alert"), int(mode != "success"), mode)
            if mode == "encryption-failure":
                self.assertEqual(result.returncode, 23)
                self.assertIn("exit=23", trace.read_text())
            self.assertIn('"success"' if mode == "success" else '"failed"', trace.read_text())
            self.assertFalse(list(backup.rglob("*.tmp")), mode)
            if mode == "success":
                inventory, = backup.rglob("*.inventory")
                self.assertEqual(inventory.stat().st_mode & 0o777, 0o600)
                self.assertRegex(inventory.read_text(), r"^users=2\nstores=2\nproducts=5\nsubscription_plans=3\nactivity_logs=0\nsha256=[a-f0-9]{64}\n$")

    def test_caddy_candidate_and_rollback(self):
        config = self.root / "etc-caddy"
        config.mkdir()
        target = config / "cloudflare-ips.caddy"
        target.write_text("previous")
        self.ranges()
        self.script(self.bin / "curl", """
case "$4" in
    */ips-v4) cp "$TMPDIR/v4" "$6" ;;
    */ips-v6) cp "$TMPDIR/v6" "$6" ;;
    *) if [[ "$(grep -c reload "$TRACE")" = 1 ]]; then echo "$FIRST_STATUS"; else echo "$SECOND_STATUS"; fi ;;
esac""")
        self.script(self.bin / "caddy", """
test "$1" = validate
test "$(grep -c 'import cloudflare-ips.caddy.tmp ' "$5")" = 3
echo validated >> "$TRACE"
test "$VALID" = yes""")
        self.script(self.bin / "systemctl", """
if [[ "$1" == reload ]]; then echo reload >> "$TRACE"; fi""")
        trace = self.root / "trace"
        current = (DEPLOY / "Caddyfile").read_text()
        for config_text, valid, first, second, code, reloads in [
            ("# no import", "yes", 200, 200, 1, 0),
            ("import cloudflare-ips.caddy", "yes", 200, 200, 1, 0),
            (current.replace("@staging_direct_origin_bypass", "@missing"), "yes", 200, 200, 1, 0),
            (current, "no", 200, 200, 1, 0),
            (current, "yes", 302, 200, 2, 2),
            (current, "yes", 503, 503, 3, 2),
            (current, "yes", 200, 200, 0, 1),
        ]:
            with self.subTest(valid=valid, first=first, second=second, expected=code):
                trace.write_text("")
                (config / "Caddyfile").write_text(config_text)
                env = dict(self.env, PROXY_TYPE="caddy", CADDY_DIR=str(config),
                           DEPLOY_DIR=str(self.root), VALID=valid,
                           FIRST_STATUS=str(first), SECOND_STATUS=str(second))
                check = subprocess.run(["bash", DEPLOY / "update-cloudflare-ips.sh"], env=env,
                                       capture_output=True, text=True, timeout=10)
                self.assertEqual(check.returncode, code, check.stderr)
                self.assertEqual(trace.read_text().splitlines().count("reload"), reloads)
                if code:
                    self.assertEqual(target.read_text(), "previous")
                else:
                    self.assertTrue(target.read_text().startswith("{args[:]} "))
                self.assertFalse((self.root / target.name).exists())

    def test_edge_ranges_are_shared_with_nginx_and_both_hostnames(self):
        cidrs, _, _ = self.ranges()
        nginx = [l.split()[1].rstrip(";") for l in (DEPLOY / "cloudflare-ips.conf")
                 .read_text().splitlines() if l.strip().startswith("set_real_ip_from ")]
        self.assertCountEqual(cidrs, nginx)
        caddy = (DEPLOY / "Caddyfile").read_text()
        self.assertEqual(caddy.count("import cloudflare-ips.caddy "), 3)
        for matcher in ("direct_origin_bypass", "staging_direct_origin_bypass"):
            self.assertIn(f"import cloudflare-ips.caddy @{matcher} not remote_ip 127.0.0.1 ::1", caddy)
        self.assertFalse(any(cidr in caddy for cidr in cidrs))

    def ranges(self):
        ranges = next(line.split()[1:] for line in (DEPLOY / "cloudflare-ips.caddy")
                      .read_text().splitlines() if line.startswith("{args[:]} "))
        v4 = self.root / "v4"
        v6 = self.root / "v6"
        v4.write_text("\n".join(x for x in ranges if ":" not in x))
        v6.write_text("\n".join(x for x in ranges if ":" in x))
        return ranges, v4, v6

    def test_bad_range_preserves_previous_snippet(self):
        ranges, v4, v6 = self.ranges()
        env = dict(self.env, PROXY_TYPE="none", DEPLOY_DIR=str(self.root),
                   CF_IPS_V4_FILE=str(v4), CF_IPS_V6_FILE=str(v6))
        command = ["bash", DEPLOY / "update-cloudflare-ips.sh"]
        subprocess.run(command, env=env, check=True, timeout=10)
        result = self.root / "test-output/cloudflare-ips.test.caddy"
        good = result.read_bytes()
        self.assertTrue(all(x.encode() in good for x in ranges))
        original = v4.read_text()
        for bad in ["0.0.0.0/0", "10.0.0.0/8", original.splitlines()[0], "103.21.244.0/23", "invalid"]:
            v4.write_text(original + "\n" + bad)
            check = subprocess.run(command, env=env, capture_output=True, timeout=10)
            self.assertNotEqual(check.returncode, 0)
            self.assertEqual(result.read_bytes(), good)


if __name__ == "__main__":
    unittest.main()
