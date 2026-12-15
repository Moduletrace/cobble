import { AppData } from "./app-data";

export type SshBrowserScriptMode = "install" | "check" | "start" | "stop" | "remove";

type Params = {
    /**
     * `install` sets the browser up (idempotent: what is already there is
     * kept), `check` only tests that it launches, `start` runs Playwright
     * MCP when it isn't answering yet, `stop` ends it, `remove` ends it
     * and deletes its folder, profile included.
     */
    mode: SshBrowserScriptMode;
};

/**
 * The bash script behind an SSH computer's headless browser, run over SSH
 * as the computer's user (`bash -c`, `runSshBrowserScript`). Everything
 * lives in `~/<AppData.SshBrowserDir>`: Node (the server's own when it is
 * new enough and has npm, else nodejs.org's build checked against its
 * `SHASUMS256.txt`), Playwright MCP, Playwright's Chromium
 * (`PLAYWRIGHT_BROWSERS_PATH`), the profile, Playwright MCP's output and
 * `env.sh`, which tells `start` where Node and the MCP are.
 *
 * Nothing needs root but Chromium's system libraries: `install` tries
 * `sudo -n` for them and otherwise reports `needs_root` with the command a
 * root user runs (`COBBLE_BROWSER_ROOT`). It ends with `KEY=value` lines
 * prefixed `COBBLE_BROWSER_` (`parseSshBrowserReport`): `STATE` and
 * `MESSAGE`, plus `ROOT` when root is needed.
 *
 * Playwright MCP listens on the server's loopback only
 * (`AppData.SshBrowserMcpPort`), reached through an SSH tunnel, and only
 * answers a `Host` naming that address (`--allowed-hosts`), so a page in
 * any browser on that server can't reach it by name.
 */
export default function sshBrowserScript({ mode }: Params) {
    return `set -u
MODE=${mode}
DIR="$HOME/${AppData.SshBrowserDir}"
PORT=${AppData.SshBrowserMcpPort}
MCP_VERSION=${AppData.SshBrowserMcpVersion}
NODE_VERSION=${AppData.SshBrowserNodeVersion}
NODE_MIN=${AppData.SshBrowserNodeMinMajor}
START_WAIT=${Math.ceil(AppData.SshBrowserStartTimeoutMs / 1000)}
CONNECT_ATTEMPT_MS=${AppData.SshBrowserConnectAttemptMs}
export PLAYWRIGHT_BROWSERS_PATH="$DIR/ms-playwright"

report() {
    printf '\\nCOBBLE_BROWSER_STATE=%s\\n' "$1"
    printf 'COBBLE_BROWSER_MESSAGE=%s\\n' "$(printf %s "$2" | tr '\\n' ' ')"
    if [ -n "\${3:-}" ]; then printf 'COBBLE_BROWSER_ROOT=%s\\n' "$3"; fi
    exit 0
}

port_open() {
    (exec 3<>"/dev/tcp/127.0.0.1/$PORT") 2>/dev/null
}

stop_mcp() {
    if [ -f "$DIR/mcp.pid" ]; then
        pid=$(cat "$DIR/mcp.pid" 2>/dev/null || true)
        if [ -n "$pid" ]; then
            kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
        fi
        rm -f "$DIR/mcp.pid"
    fi
}

# Node gives each address only 250 ms to connect, so a slow link (or an
# advertised IPv6 that goes nowhere) fails every one of them where curl
# gets through. A Node too old for the flag is left as it is.
node_network_options() {
    flag="--network-family-autoselection-attempt-timeout=$CONNECT_ATTEMPT_MS"
    if "$NODE" "$flag" -e 0 >/dev/null 2>&1; then
        export NODE_OPTIONS="$flag\${NODE_OPTIONS:+ $NODE_OPTIONS}"
    fi
}

launch_test() {
    (cd "$DIR/mcp" && "$NODE" -e '
require("playwright").chromium
    .launch({ channel: "chrome-for-testing", headless: true })
    .then((browser) => browser.close())
    .then(() => process.exit(0), (error) => { console.error(String(error && error.message || error).slice(0, 2000)); process.exit(1); });
' 2>&1)
}

if [ "$MODE" = stop ]; then
    stop_mcp
    report none "The browser was stopped."
fi

if [ "$MODE" = remove ]; then
    stop_mcp
    rm -rf "$DIR"
    report none "The browser was removed."
fi

if [ "$MODE" = check ] || [ "$MODE" = start ]; then
    if [ ! -f "$DIR/env.sh" ]; then report none "The browser isn't set up on this server."; fi
    . "$DIR/env.sh"
    node_network_options
fi

if [ "$MODE" = start ]; then
    if port_open; then report ready "The browser is running."; fi
    stop_mcp
    rm -f "$DIR/profile/SingletonLock" "$DIR/profile/SingletonSocket" "$DIR/profile/SingletonCookie"
    mkdir -p "$DIR/output" "$DIR/profile"
    LAUNCH=nohup
    if command -v setsid >/dev/null 2>&1; then LAUNCH="setsid nohup"; fi
    cd "$HOME" || exit 1
    $LAUNCH "$NODE" "$MCP_CLI" \\
        --headless --browser chromium \\
        --user-data-dir "$DIR/profile" \\
        --host 127.0.0.1 --port "$PORT" --allowed-hosts "127.0.0.1:$PORT" \\
        --ignore-roots --allow-unrestricted-file-access \\
        --codegen none --no-webmcp \\
        --output-dir "$DIR/output" --output-max-size 268435456 --file-paths absolute \\
        >"$DIR/mcp.log" 2>&1 </dev/null &
    echo $! >"$DIR/mcp.pid"
    i=0
    while [ "$i" -lt "$((START_WAIT * 4))" ]; do
        if port_open; then report ready "The browser started."; fi
        sleep 0.25
        i=$((i + 1))
    done
    report failed "The browser didn't start: $(tail -c 1500 "$DIR/mcp.log" 2>/dev/null)"
fi

if [ "$MODE" = install ]; then
    mkdir -p "$DIR/mcp" "$DIR/profile" "$DIR/output" "$PLAYWRIGHT_BROWSERS_PATH" || report failed "Couldn't make $DIR."

    fetch_to() {
        if command -v curl >/dev/null 2>&1; then curl -fsSL "$1" -o "$2"
        elif command -v wget >/dev/null 2>&1; then wget -q -O "$2" "$1"
        else return 2
        fi
    }

    NODE=""
    if command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1; then
        major=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
        if [ "$major" -ge "$NODE_MIN" ] 2>/dev/null; then NODE=$(command -v node); NPM=$(command -v npm); fi
    fi
    if [ -z "$NODE" ] && [ -x "$DIR/node/bin/node" ] && [ "$("$DIR/node/bin/node" -v 2>/dev/null)" = "v$NODE_VERSION" ]; then
        NODE="$DIR/node/bin/node"; NPM="$DIR/node/bin/npm"
    fi
    if [ -z "$NODE" ]; then
        case "$(uname -m)" in
            x86_64|amd64) arch=x64 ;;
            aarch64|arm64) arch=arm64 ;;
            *) report failed "This server's CPU ($(uname -m)) has no Node.js build. Install Node.js $NODE_MIN or newer with npm, then set the browser up again." ;;
        esac
        name="node-v$NODE_VERSION-linux-$arch"
        tmp=$(mktemp -d)
        echo "Downloading Node.js $NODE_VERSION ..."
        fetch_to "https://nodejs.org/dist/v$NODE_VERSION/$name.tar.gz" "$tmp/node.tar.gz"
        code=$?
        if [ "$code" = 2 ]; then report failed "This server has neither curl nor wget, so Node.js can't be downloaded. Install one of them (or Node.js $NODE_MIN or newer with npm)."; fi
        if [ "$code" != 0 ]; then report failed "Couldn't download Node.js from nodejs.org."; fi
        fetch_to "https://nodejs.org/dist/v$NODE_VERSION/SHASUMS256.txt" "$tmp/SHASUMS256.txt" || report failed "Couldn't download Node.js's checksums."
        want=$(grep " $name.tar.gz\\$" "$tmp/SHASUMS256.txt" | cut -d' ' -f1)
        got=$(sha256sum "$tmp/node.tar.gz" | cut -d' ' -f1)
        if [ -z "$want" ] || [ "$want" != "$got" ]; then rm -rf "$tmp"; report failed "The Node.js download didn't match its checksum."; fi
        rm -rf "$DIR/node" && mkdir -p "$DIR/node"
        tar xzf "$tmp/node.tar.gz" -C "$DIR/node" --strip-components=1 || report failed "Couldn't unpack Node.js."
        rm -rf "$tmp"
        NODE="$DIR/node/bin/node"; NPM="$DIR/node/bin/npm"
    fi
    export PATH="$(dirname "$NODE"):$PATH"
    node_network_options

    have=$("$NODE" -p 'require(process.argv[1]).version' "$DIR/mcp/node_modules/@playwright/mcp/package.json" 2>/dev/null || true)
    if [ "$have" != "$MCP_VERSION" ]; then
        echo "Installing Playwright MCP $MCP_VERSION ..."
        "$NPM" install --prefix "$DIR/mcp" --omit=dev --no-audit --no-fund --loglevel=error "@playwright/mcp@$MCP_VERSION" || report failed "npm couldn't install Playwright MCP."
    fi

    MCP_CLI="$DIR/mcp/node_modules/@playwright/mcp/cli.js"
    PW_CLI="$DIR/mcp/node_modules/playwright/cli.js"
    if [ ! -f "$PW_CLI" ]; then PW_CLI="$DIR/mcp/node_modules/@playwright/mcp/node_modules/playwright/cli.js"; fi
    if [ ! -f "$MCP_CLI" ] || [ ! -f "$PW_CLI" ]; then report failed "Playwright MCP was installed without its Playwright."; fi

    echo "Installing Chromium ..."
    "$NODE" "$PW_CLI" install chromium || report failed "Playwright couldn't download Chromium."

    printf 'NODE=%q\\nMCP_CLI=%q\\nPW_CLI=%q\\n' "$NODE" "$MCP_CLI" "$PW_CLI" >"$DIR/env.sh"
fi

ROOT_COMMAND="PLAYWRIGHT_BROWSERS_PATH='$PLAYWRIGHT_BROWSERS_PATH' '$NODE' '$PW_CLI' install-deps chromium"

if out=$(launch_test); then
    report ready "Chromium launches."
fi
echo "$out"

if [ "$MODE" = install ] && command -v sudo >/dev/null 2>&1 && sudo -n true 2>/dev/null; then
    echo "Installing Chromium's system libraries with sudo ..."
    sudo -n env "PATH=$PATH" "PLAYWRIGHT_BROWSERS_PATH=$PLAYWRIGHT_BROWSERS_PATH" "$NODE" "$PW_CLI" install-deps chromium || report failed "Installing Chromium's system libraries with sudo failed."
    if out=$(launch_test); then report ready "Chromium launches."; fi
    report failed "Chromium still doesn't launch: $out"
fi

if [ "$(id -u)" = 0 ] || ! printf %s "$out" | grep -qiE 'missing (system )?dependencies|missing libraries|shared libraries|install-deps'; then
    report failed "Chromium doesn't launch: $out"
fi

report needs_root "Chromium needs system libraries only root can install." "$ROOT_COMMAND"
`;
}
