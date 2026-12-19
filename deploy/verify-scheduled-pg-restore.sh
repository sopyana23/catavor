#!/usr/bin/env bash
# Run as a non-root user in a disposable offline Linux container with a private /tmp.
# Input is the scheduled encrypted pg_dump, its independently recorded SHA-256 and key file.
set -euo pipefail
umask 077
export PATH=/usr/lib/postgresql/17/bin:/usr/bin:/bin
fail() { echo "Restore check failed ($1)." >&2; exit 1; }

[[ ( $# == 3 || $# == 4 ) && $EUID != 0 ]] || fail "expected non-root, archive, SHA-256, key path and optional inventory"
if [[ $# == 4 ]]; then
    [[ -f $4 && -s $4 && ! -L $4 && -O $4 ]] || fail "private inventory required"
    [[ $(stat -c %a -- "$4") =~ ^[46]00$ ]] || fail "inventory permissions"
fi
[[ -d /sys/class/net/lo ]] || fail "no network namespace evidence"
for device in /sys/class/net/*; do
    [[ $device == /sys/class/net/lo ]] || fail "offline lab required"
done
[[ -f $1 && -s $1 && ! -L $1 && $2 =~ ^[a-f0-9]{64}$ ]] || fail "archive or digest"
[[ -f $3 && -s $3 && ! -L $3 && -O $3 ]] || fail "private key file required"
[[ $(stat -c %a -- "$3") =~ ^[46]00$ ]] || fail "key permissions"
[[ $(pg_restore --version) == *" 17."* ]] || fail "PostgreSQL 17 required"

work=$(mktemp -d /tmp/catavor-restore.XXXXXXXXXX)
export GNUPGHOME="$work/gpg"
cleanup() {
    if [[ -e "$work/data/postmaster.pid" ]]; then
        pg_ctl -D "$work/data" -m immediate -w stop >/dev/null || fail "dispose of lab"
    fi
    gpgconf --kill gpg-agent >/dev/null 2>&1 || true
    [[ $work == /tmp/catavor-restore.?????????? ]] || fail "temporary path"
    rm -rf -- "$work"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
mkdir "$GNUPGHOME"
cp -- "$1" "$work/archive.gpg"
printf '%s  %s\n' "$2" "$work/archive.gpg" | sha256sum --check --status || fail "archive digest"
gpg --no-options --batch --pinentry-mode loopback --passphrase-fd 3 --status-fd 4 \
    --output "$work/archive.dump" --decrypt "$work/archive.gpg" \
    3<"$3" 4>"$work/status" 2>"$work/gpg.log" || fail "decryption"
grep -qxF '[GNUPG:] DECRYPTION_OKAY' "$work/status" || fail "decryption status"
grep -qxF '[GNUPG:] GOODMDC' "$work/status" || fail "archive authentication"
pg_restore --list "$work/archive.dump" >/dev/null || fail "archive format"

# Use a new cluster on a private socket. Ignore all inherited connection parameters.
db() { env -i PATH="$PATH" HOME="$work" PGHOST="$work" PGPORT=5432 PGUSER=postgres "$@"; }
db initdb -U postgres --auth-local=trust --auth-host=reject -D "$work/data" >/dev/null
db pg_ctl -D "$work/data" -l "$work/postgres.log" -o "-c listen_addresses='' -k $work" -w start >/dev/null
db createdb catavor_drill
db pg_restore --exit-on-error --single-transaction --no-owner --no-privileges \
    --dbname=catavor_drill "$work/archive.dump" 2>"$work/restore.log" || fail "restore"
for table in users stores products subscription_plans activity_logs; do
    count=$(db psql -XAt -v ON_ERROR_STOP=1 -d catavor_drill -c "SELECT count(*) FROM public.$table")
    printf '%s=%s\n' "$table" "$count"
done > "$work/counts"
cat "$work/counts"
if [[ $# == 4 ]]; then
    printf 'sha256=%s\n' "$2" >> "$work/counts"
    cmp -s -- "$4" "$work/counts" || fail "inventory mismatch"
    echo 'SNAPSHOT_COUNTS=PASSED'
else
    echo 'SNAPSHOT_COUNTS=NOT_CHECKED'
fi
cleanup
trap - EXIT
echo 'SCHEDULED_DUMP_RESTORE=PASSED'
