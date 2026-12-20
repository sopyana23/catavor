#!/usr/bin/env bash
# ==============================================================================
# Catavor Zero-Surprise Production Backup & Cutover Orchestrator (VPS Linux)
#
# Urutan eksekusi disiplin produksi (Fail-Fast, bebas ketergantungan python3):
#   1. Preflight, skema aktif dan kuorum MFA
#   2. Backup pra-upgrade atau konfirmasi database kosong
#   3. Build tri-frontend dan biner kandidat
#   4. Migrasi dan pemeriksaan kandidat sebelum mengganti berkas aktif
#   5. Instalasi dan persiapan storage
#   6. Restart dan readiness
#   7. Verifikasi akhir
# ==============================================================================
set -euo pipefail
umask 022

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="${ENV_FILE:-/etc/catavor/.env.production}"
INSTALL_ROOT="${INSTALL_ROOT:-/opt/catavor}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/catavor}"
SERVICE_NAME="${SERVICE_NAME:-catavor.service}"
PROXY_TYPE="${PROXY_TYPE:-none}"
BOOTSTRAP_EMPTY_DB="${BOOTSTRAP_EMPTY_DB:-0}"
APP_USER="${APP_USER:-catavor}"
APP_GROUP="${APP_GROUP:-catavor}"

echo "=== [1/7] Menjalankan Preflight Check Produksi ==="
SKIP_LIVE_PROBES=0 SKIP_PERM_CHECK=0 ENV_FILE="$ENV_FILE" PROXY_TYPE="$PROXY_TYPE" bash "$SCRIPT_DIR/preflight-check.sh"

declare -A ENV_MAP=()
while IFS= read -r raw_line || [[ -n "$raw_line" ]]; do
    line="${raw_line%$'\r'}"
    trimmed="${line#"${line%%[![:space:]]*}"}"
    if [[ -z "$trimmed" || "${trimmed:0:1}" == "#" || "$trimmed" != *"="* ]]; then
        continue
    fi
    k="${trimmed%%=*}"
    v="${trimmed#*=}"
    k="${k%"${k##*[![:space:]]}"}"
    v="${v#"${v%%[![:space:]]*}"}"
    v="${v%"${v##*[![:space:]]}"}"
    if [[ ${#v} -ge 2 ]]; then
        if [[ "${v:0:1}" == '"' && "${v: -1}" == '"' ]]; then
            v="${v:1:${#v}-2}"
        elif [[ "${v:0:1}" == "'" && "${v: -1}" == "'" ]]; then
            v="${v:1:${#v}-2}"
        fi
    fi
    ENV_MAP["$k"]="$v"
done < "$ENV_FILE"

DB_HOST="${ENV_MAP[DB_HOST]:-127.0.0.1}"
DB_PORT="${ENV_MAP[DB_PORT]:-5432}"
DB_USER="${ENV_MAP[DB_USER]:-postgres}"
DB_PASS="${ENV_MAP[DB_PASSWORD]:-}"
DB_NAME="${ENV_MAP[DB_NAME]:-catavor}"
DB_SSL="${ENV_MAP[DB_SSLMODE]:-require}"
STORAGE_PUB="${ENV_MAP[STORAGE_LOCAL_ROOT]:-/var/lib/catavor/storage}"
STORAGE_PRIV="${ENV_MAP[STORAGE_PRIVATE_ROOT]:-/var/lib/catavor/private_storage}"
VITE_G_ID="${ENV_MAP[VITE_GOOGLE_CLIENT_ID]:-}"
PORT_VAL="${ENV_MAP[PORT]:-8000}"

# Split-role releases consume a complete runtime environment. The temporary
# migrator is issued and retired separately, before installing this release.
if [[ "$DB_USER" == catavor_migrator ]]; then
    echo "[HOLD] Kredensial migrator hanya untuk CLI migrasi terpisah." >&2
    exit 2
fi
if [[ "$DB_USER" == catavor_runtime ]]; then
    if [[ "${ENV_MAP[SKIP_DB_MIGRATE]:-}" != true || "${ENV_MAP[DB_AUTO_MIGRATE]:-}" != false || "$BOOTSTRAP_EMPTY_DB" != 0 ]]; then
        echo "[HOLD] Runtime memerlukan SKIP_DB_MIGRATE=true, DB_AUTO_MIGRATE=false dan skema yang sudah siap." >&2
        exit 2
    fi
fi

run_cli_with_env() {
    (
        local cli="$1"
        shift
        local -a runner=()
        # Never run an installed, potentially service-owned CLI with root privileges.
        if [[ "$1" == "-check-go-live" && "$EUID" == 0 ]]; then
            runner=(runuser -u "$APP_USER" --)
        fi
        for k in "${!ENV_MAP[@]}"; do
            export "$k=${ENV_MAP[$k]}"
        done
        export SKIP_DOTENV=true
        if [[ "$1" == "-check-go-live" ]]; then
            export PGOPTIONS="-c default_transaction_read_only=on"
        fi
        exec "${runner[@]}" "$cli" "$@"
    )
}

check_go_live() {
    run_cli_with_env "$1" -check-go-live -require-mfa-enrolled
}

# Keep release files separate from mutable data and the build tree.
mkdir -p "$INSTALL_ROOT/bin" "$INSTALL_ROOT/public"
exec 9<"$INSTALL_ROOT"
flock -n 9 || { echo "[HOLD] Cutover lain masih berjalan." >&2; exit 2; }
if [[ "$(realpath "$INSTALL_ROOT/public")" == "$(realpath -m "$REPO_ROOT/public")" ]]; then
    echo "[HOLD] Pisahkan direktori build dari artefak aktif." >&2
    exit 2
fi
paths=(bin/catavor-server bin/catavor-admin-cli public/desktop public/tablet public/mobile)
for dir in "$INSTALL_ROOT" "$INSTALL_ROOT/bin" "$INSTALL_ROOT/public"; do
    [[ ! -L "$dir" && -O "$dir" && -z "$(find "$dir" -maxdepth 0 -perm /022 -print)" ]] || {
        echo "[HOLD] Direktori instalasi harus dimiliki dan hanya dapat ditulis operator rilis." >&2
        exit 2
    }
done

verify_release_tree() (
    cd "$1"
    unsafe="$(find "${paths[@]}" \( ! -uid "$EUID" -o -perm /022 -o ! \( -type f -o -type d \) \) -print -quit)"
    [[ -z "$unsafe" && -f bin/catavor-server && -f bin/catavor-admin-cli ]] || {
        echo "[HOLD] Berkas rilis tidak lolos pemeriksaan kepemilikan atau jenis berkas." >&2
        exit 2
    }
    for spa in desktop tablet mobile; do
        [[ -s "public/$spa/index.html" && -f "public/$spa/index.html" ]] || exit 2
    done
)

if [[ "$BOOTSTRAP_EMPTY_DB" == "0" ]]; then
    verify_release_tree "$INSTALL_ROOT"
    echo "=== [1/7] Memeriksa skema aktif, kuorum dan MFA sebelum perubahan ==="
    check_go_live "$INSTALL_ROOT/bin/catavor-admin-cli" || {
        echo "[ABORT] Pemeriksaan awal gagal. Tidak ada migrasi atau pergantian berkas." >&2
        exit 2
    }
    # Snapshot only the verified release tree, never storage or credentials.
    echo "=== [2/7] Membuat Snapshot Backup PostgreSQL Pra-Cutover ==="
    PREVIOUS_UMASK="$(umask)"
    umask 077
    mkdir -p "$BACKUP_DIR"
    [[ ! -L "$BACKUP_DIR" && -O "$BACKUP_DIR" ]] || exit 2
    chmod 0700 "$BACKUP_DIR"
    TS_UTC="$(date -u +%Y%m%dT%H%M%SZ)"
    SNAPSHOT="$(mktemp -d "$BACKUP_DIR/pre_cutover_${TS_UTC}.XXXXXXXX")"
    DUMP_FILE="$SNAPSHOT/database.dump"
    RELEASE_FILE="$SNAPSHOT/release.tar"
    tar -cf "$RELEASE_FILE" -C "$INSTALL_ROOT" "${paths[@]}"
    tar -tf "$RELEASE_FILE" >/dev/null
    sha256sum "$RELEASE_FILE" > "$RELEASE_FILE.sha256"
    sha256sum --check --status "$RELEASE_FILE.sha256"

    PGPASSWORD="$DB_PASS" PGSSLMODE="$DB_SSL" pg_dump \
        -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
        -Fc --no-owner --no-acl -f "$DUMP_FILE"

    if [[ ! -s "$DUMP_FILE" ]]; then
        echo "[ABORT] Berkas backup $DUMP_FILE kosong! Menghentikan proses cutover." >&2
        exit 1
    fi
    pg_restore --list "$DUMP_FILE" >/dev/null
    sha256sum "$DUMP_FILE" > "${DUMP_FILE}.sha256"
    chmod 0600 "$DUMP_FILE" "${DUMP_FILE}.sha256"
    sha256sum --check --status "${DUMP_FILE}.sha256"
    umask "$PREVIOUS_UMASK"
    echo "[OK] Backup terverifikasi: $DUMP_FILE"
elif [[ "$BOOTSTRAP_EMPTY_DB" == "1" ]]; then
    EMPTY_DB="$(PGPASSWORD="$DB_PASS" PGSSLMODE="$DB_SSL" psql -X -Atq -v ON_ERROR_STOP=1 \
        -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
        -c "SELECT NOT EXISTS (SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema' AND c.relkind IN ('r','p','v','m','f','S'))")"
    for path in "${paths[@]}"; do
        if [[ -e "$INSTALL_ROOT/$path" || -L "$INSTALL_ROOT/$path" ]]; then
            echo "[HOLD] Ditemukan artefak instalasi lama." >&2
            exit 2
        fi
    done
    if [[ "$EMPTY_DB" != t ]] || ! STATE="$(systemctl show --value -p ActiveState "$SERVICE_NAME")" || [[ "$STATE" != inactive ]]; then
        echo "[ABORT] Bootstrap hanya untuk instalasi baru yang kosong dan tidak aktif." >&2
        exit 2
    fi
    echo "=== [2/7] Mode BOOTSTRAP_EMPTY_DB=1 aktif (instalasi perdana DB kosong) ==="
else
    echo "[ABORT] BOOTSTRAP_EMPTY_DB hanya menerima 0 atau 1." >&2
    exit 2
fi

echo "=== [3/7] Mengompilasi Tri-Frontend & Binary Backend Go ==="
for spa in desktop tablet mobile; do
    echo "  -> Membangun frontend/$spa ..."
    (
        cd "$REPO_ROOT/frontend/$spa"
        npm ci --no-audit --no-fund
        VITE_GOOGLE_CLIENT_ID="$VITE_G_ID" NODE_OPTIONS="--max-old-space-size=4096" npm run build
    )
done

STAGE_BIN="$(mktemp -d "$INSTALL_ROOT/.cutover.XXXXXXXX")"
SWITCH_STARTED=0

check_ready() {
    local endpoint status
    for endpoint in healthz readyz; do
        status="$(curl -q --noproxy '*' -sS -m 2 -o /dev/null -w '%{http_code}' \
            "http://127.0.0.1:${PORT_VAL}/$endpoint")" || return 1
        [[ "$status" == 200 ]] || return 1
    done
}

wait_ready() {
    local i
    for (( i=0; i<30; i++ )); do
        if check_ready; then return 0; fi
        sleep 1
    done
    return 1
}

switch_files() {
    local source="$1" displaced="$2" spa
    mkdir "$displaced"
    for spa in desktop tablet mobile; do
        if [[ -d "$INSTALL_ROOT/public/$spa" ]]; then
            mv -T "$INSTALL_ROOT/public/$spa" "$displaced/$spa"
        fi
        mv -T "$source/public/$spa" "$INSTALL_ROOT/public/$spa"
    done
    mv -fT "$source/bin/catavor-server" "$INSTALL_ROOT/bin/catavor-server"
    mv -fT "$source/bin/catavor-admin-cli" "$INSTALL_ROOT/bin/catavor-admin-cli"
}

restore_release() {
    local recovery="$STAGE_BIN/recovery"
    sha256sum --check --status "$RELEASE_FILE.sha256"
    mkdir -m 0755 "$recovery"
    tar -xf "$RELEASE_FILE" -C "$recovery"
    verify_release_tree "$recovery"
    check_go_live "$recovery/bin/catavor-admin-cli"
    switch_files "$recovery" "$STAGE_BIN/rejected"
    systemctl restart "$SERVICE_NAME"
    wait_ready
    check_go_live "$INSTALL_ROOT/bin/catavor-admin-cli"
}

cleanup_stage() {
    local rc=$?
    trap - EXIT
    if (( rc != 0 && SWITCH_STARTED == 1 )); then
        echo "[HOLD] Pertahankan isolasi trafik. Snapshot tersimpan di $SNAPSHOT." >&2
        if [[ "${ROLLBACK_COMPATIBLE:-0}" == 1 ]]; then
            set +e
            (set -e; restore_release)
            if (( $? == 0 )); then
                echo "[HOLD] Artefak lama pulih dan lolos pemeriksaan. Periksa insiden sebelum membuka trafik." >&2
            else
                echo "[HOLD] Pemulihan belum terverifikasi. Pertahankan isolasi dan periksa skema." >&2
            fi
        fi
    fi
    rm -rf -- "$STAGE_BIN"
    exit "$rc"
}
trap cleanup_stage EXIT

(
    cd "$REPO_ROOT/backend"
    CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o "$STAGE_BIN/catavor-server" ./cmd/server
    CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o "$STAGE_BIN/catavor-admin-cli" ./cmd/admin-cli
)

mkdir -p "$STAGE_BIN/bin" "$STAGE_BIN/public"
install -m 0755 "$STAGE_BIN/catavor-server" "$STAGE_BIN/catavor-admin-cli" "$STAGE_BIN/bin/"
for spa in desktop tablet mobile; do
    test -s "$REPO_ROOT/public/$spa/index.html"
    cp -R "$REPO_ROOT/public/$spa" "$STAGE_BIN/public/$spa"
done
verify_release_tree "$STAGE_BIN"

echo "=== [4/7] Memastikan skema kandidat siap sebelum instalasi ==="
CANDIDATE_CLI="$STAGE_BIN/bin/catavor-admin-cli"
if [[ "$BOOTSTRAP_EMPTY_DB" == "1" ]]; then
    run_cli_with_env "$CANDIDATE_CLI" -bootstrap-schema
else
    if (( EUID == 0 )); then
        chgrp "$APP_GROUP" "$STAGE_BIN" "$CANDIDATE_CLI"
        chmod 0750 "$STAGE_BIN" "$CANDIDATE_CLI"
    fi
    if [[ "$DB_USER" == catavor_runtime ]]; then
        echo "[INFO] Pemeriksaan runtime hanya-baca. Terapkan migrasi tertunda melalui prosedur DBA terpisah."
    else
        run_cli_with_env "$CANDIDATE_CLI" -migrate
    fi
    check_go_live "$CANDIDATE_CLI" || {
        echo "[HOLD] Periksa skema pascamigrasi. Berkas aktif dan layanan belum diganti." >&2
        exit 2
    }
fi

if [[ "$BOOTSTRAP_EMPTY_DB" == 0 ]]; then
    sha256sum --check --status "$RELEASE_FILE.sha256"
    SWITCH_STARTED=1
fi
switch_files "$STAGE_BIN" "$STAGE_BIN/previous"

echo "=== [5/7] Menyiapkan Direktori Storage Terisolasi ==="
mkdir -p "$STORAGE_PUB" "$STORAGE_PRIV"
chmod 0750 "$STORAGE_PUB"
chmod 0700 "$STORAGE_PRIV"
if id "$APP_USER" >/dev/null 2>&1; then
    chown "$APP_USER:$APP_GROUP" "$STORAGE_PUB" "$STORAGE_PRIV"
fi

if [[ "$BOOTSTRAP_EMPTY_DB" == "1" ]]; then
    echo "[HOLD] Skema baru siap. Lakukan onboarding secara privat sebelum membuka trafik."
    exit 2
fi

echo "=== [6/7] Merestart Layanan $SERVICE_NAME & Memeriksa Probe Kesehatan ==="
systemctl daemon-reload
systemctl restart "$SERVICE_NAME"

if ! wait_ready; then
    echo "[HOLD] Probe healthz dan readyz belum sama-sama mengembalikan HTTP 200." >&2
    exit 2
fi

echo "=== [7/7] Memeriksa Gate #5 (Kuorum >= 2 Superadmin & Penegakan MFA Staf) ==="
if ! check_go_live "$INSTALL_ROOT/bin/catavor-admin-cli"; then
    echo "[HOLD] Pemeriksaan akhir gagal. Hentikan promosi dan ikuti prosedur insiden." >&2
    exit 2
fi

echo "[SELESAI] Pemeriksaan cutover selesai. Konfirmasikan bukti gerbang operasional sebelum promosi."
