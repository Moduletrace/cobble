#!/usr/bin/env bash
# The socket lives only for this dev session. Sign-ins persist across runs.
set -euo pipefail
if [ "${1:-}" = --regular ]; then
    # Bun loads .env.local for JS, but the shell wrapper runs first.
    if [ -z "${COBBLE_DEV_CLI:-}" ] && grep -qx 'COBBLE_DEV_CLI=1' .env.local 2>/dev/null; then
        export COBBLE_DEV_CLI=1
    fi
    if [ "${COBBLE_DEV_CLI:-}" != 1 ] || [ "${NODE_ENV:-}" = production ]; then
        exec bun src/server.ts
    fi
    export NODE_ENV=development
    export COBBLE_CLI_DEV=1
fi
name=cobble-cli-providers
image=cobble-cli-providers:local
if docker container inspect "$name" >/dev/null 2>&1; then
    if [ "${1:-}" = --regular ]; then
        mount=$(docker inspect -f '{{if eq .Config.Image "cobble-cli-providers:local"}}{{range .Mounts}}{{if eq .Destination "/run/cobble-cli"}}{{.Source}}{{end}}{{end}}{{end}}' "$name")
        if [[ "$mount" == /tmp/cobble-dev-cli-* && -S "$mount/service.sock" ]]; then
            export COBBLE_CLI_SOCKET="$mount/service.sock"
            exec bun src/server.ts
        fi
    fi
    echo "$name already exists. Stop the other dev session or use the installed app." >&2
    exit 1
fi
# Built by hand, like the computer image: `bun run build:cli` after changing it.
if ! docker image inspect "$image" >/dev/null 2>&1; then
    echo "No $image image yet: building it once (bun run build:cli rebuilds it)." >&2
    bun src/scripts/build-cli-image.ts
fi
socket_dir=$(mktemp -d /tmp/cobble-dev-cli-XXXXXXXX)
id=
cleanup() {
    if [ -n "$id" ]; then docker stop "$id" >/dev/null || true; fi
    rm -f "$socket_dir/service.sock"
    rmdir "$socket_dir"
}
trap cleanup EXIT
id=$(docker run --name "$name" -d --rm --init --read-only --cap-drop ALL \
    --security-opt no-new-privileges --pids-limit 256 --memory 1536m --cpus 1 \
    --tmpfs /tmp:rw,nosuid,nodev,size=256m \
    -e "CLAUDE_MODELS=${COBBLE_CLAUDE_MODELS:-}" -e "CODEX_MODELS=${COBBLE_CODEX_MODELS:-}" \
    -v cobble-cli-dev-auth:/home/bun -v "$socket_dir:/run/cobble-cli:Z" "$image")
export COBBLE_CLI_SOCKET="$socket_dir/service.sock"
for _ in {1..50}; do
    if [ -S "$COBBLE_CLI_SOCKET" ]; then break; fi
    sleep 0.1
done
if [ ! -S "$COBBLE_CLI_SOCKET" ]; then
    docker logs "$id"
    exit 1
fi
if [ "${1:-}" = --regular ]; then
    bun src/server.ts
elif [ "${1:-}" = --check ]; then
    bun -e 'const r = await fetch("http://localhost/v1/providers", {unix:process.env.COBBLE_CLI_SOCKET}); const data=await r.json(); if (!r.ok || !data.providers.length || data.providers.some(p=>!p.installed)) process.exit(1); console.log(data.providers)'
else
    # Do not reuse the normal install's users, session key, data or provider keys.
    umask 077
    root="$PWD/.cli-dev"
    mkdir -p "$root/db" "$root/data"
    for secret in key salt; do
        if [ ! -s "$root/$secret" ]; then
            bun --no-env-file -e 'console.log(crypto.randomUUID()+crypto.randomUUID())' > "$root/$secret"
        fi
    done
    export DB_DIR="$root/db" DATA_DIR="$root/data"
    bun run db:schema
    echo "CLI test install at http://127.0.0.1:7327"
    env -i PATH="$PATH" HOME="$HOME" NODE_ENV=development PORT=7327 COBBLE_CLI_DEV=1 \
        DB_DIR="$DB_DIR" DATA_DIR="$DATA_DIR" COBBLE_CLI_SOCKET="$COBBLE_CLI_SOCKET" \
        ENCRYPTION_KEY="$(cat "$root/key")" ENCRYPTION_SALT="$(cat "$root/salt")" \
        bun --no-env-file src/server.ts
fi
