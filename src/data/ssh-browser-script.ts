import { SshBrowserCommands } from "@/src/dict/computer-dict";
import shellQuote from "@/src/utils/shell-quote";
import { AppData } from "./app-data";

export type SshBrowserScriptMode = "probe" | "install" | "check" | "start" | "stop" | "remove";

type Params = {
    /**
     * `probe` lists the server's installed browsers and whether it has the
     * virtual screen, changing nothing. `install` sets the browser up with
     * `binary` (idempotent: what is already there is kept) and starts it,
     * `check` and `start` start whatever of it isn't running, `stop` ends
     * it, `remove` ends it and deletes its folder, profiles included.
     */
    mode: SshBrowserScriptMode;
    /**
     * For `install`: the browser to run, an absolute path `probe` found.
     */
    binary?: string;
};

/**
 * The bash script behind an SSH computer's browser, run over SSH as the
 * computer's user (`bash -c`, `runSshBrowserScript`). It uses a browser
 * already installed on the server (`SshBrowserCommands`, picked by the
 * super admin from `probe`) and runs it with a window, as a person would,
 * on a virtual screen of its own: TigerVNC's Xvnc, listening only on a Unix
 * socket only this user can open (`vnc.sock`, which the app reaches over
 * SSH for the computer's view) and with its own X cookie. The browser is
 * launched by the script, never by automation (no automation flags, so
 * sign-ins treat it as an ordinary browser), with its DevTools port on the
 * server's loopback (`AppData.SshBrowserCdpPort`), and Playwright MCP
 * attaches to it there, so bots and the user share one browser and its
 * logins. Each browser keeps its own profile (`profiles/`).
 *
 * Everything else lives in `~/<AppData.SshBrowserDir>` too: Node (the
 * server's own when it is new enough and has npm, else nodejs.org's build
 * checked against its `SHASUMS256.txt`), Playwright MCP, its output and
 * `env.sh`, which tells the other modes what to run. Only the browser and
 * the screen need root, so the script never installs them: `probe` and
 * `install` report `needs_root` with the command a root user runs
 * (`COBBLE_BROWSER_ROOT`).
 *
 * It ends with `KEY=value` lines prefixed `COBBLE_BROWSER_`
 * (`parseSshBrowserReport`): `STATE` and `MESSAGE`, plus `ROOT` when root is
 * needed. `probe` prints `FOUND` (path, tab, version), `XVNC` and `XAUTH`
 * lines first (`parseSshBrowserProbe`).
 *
 * Playwright MCP listens on the server's loopback only
 * (`AppData.SshBrowserMcpPort`), reached through an SSH tunnel, and only
 * answers a `Host` naming that address (`--allowed-hosts`), so a page in
 * any browser on that server can't reach it by name. The DevTools port has
 * no such guard: another account on the same server could drive the
 * browser through it.
 */
export default function sshBrowserScript({ mode, binary = "" }: Params) {
    const screen = AppData.SshBrowserScreen;

    return `set -u
MODE=${mode}
BINARY=${shellQuote({ text: binary })}
DIR="$HOME/${AppData.SshBrowserDir}"
PORT=${AppData.SshBrowserMcpPort}
CDP=${AppData.SshBrowserCdpPort}
MCP_VERSION=${AppData.SshBrowserMcpVersion}
NODE_VERSION=${AppData.SshBrowserNodeVersion}
NODE_MIN=${AppData.SshBrowserNodeMinMajor}
START_WAIT=${Math.ceil(AppData.SshBrowserStartTimeoutMs / 1000)}
CONNECT_ATTEMPT_MS=${AppData.SshBrowserConnectAttemptMs}
SCREEN_W=${screen.width}
SCREEN_H=${screen.height}
DISPLAY_FIRST=${AppData.SshBrowserDisplayFirst}
BROWSER_COMMANDS="${SshBrowserCommands.join(" ")}"

report() {
    printf '\\nCOBBLE_BROWSER_STATE=%s\\n' "$1"
    printf 'COBBLE_BROWSER_MESSAGE=%s\\n' "$(printf %s "$2" | tr '\\n' ' ')"
    if [ -n "\${3:-}" ]; then printf 'COBBLE_BROWSER_ROOT=%s\\n' "$3"; fi
    exit 0
}

port_open() {
    (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null
}

alive() {
    [ -f "$DIR/$1" ] && kill -0 "$(cat "$DIR/$1" 2>/dev/null)" 2>/dev/null
}

stop_pid() {
    if [ -f "$DIR/$1" ]; then
        pid=$(cat "$DIR/$1" 2>/dev/null || true)
        if [ -n "$pid" ]; then
            kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
        fi
        rm -f "$DIR/$1"
    fi
}

stop_all() {
    stop_pid mcp.pid
    stop_pid browser.pid
    stop_pid xvnc.pid
    rm -f "$DIR/vnc.sock"
}

# Waits for a check to pass, up to START_WAIT seconds.
wait_for() {
    local deadline=$((SECONDS + START_WAIT))
    while [ "$SECONDS" -lt "$deadline" ]; do
        if "$@"; then return 0; fi
        sleep 0.25
    done
    return 1
}

socket_up() {
    [ -S "$DIR/vnc.sock" ]
}

cdp_up() {
    port_open "$CDP" && "$NODE" -e '
        fetch("http://127.0.0.1:" + process.argv[1] + "/json/version", {signal: AbortSignal.timeout(2500)})
            .then(r => r.json()).then(data => process.exit(data.webSocketDebuggerUrl ? 0 : 1)).catch(() => process.exit(1))
    ' "$CDP"
}

cdp_down() {
    ! port_open "$CDP"
}

mcp_up() {
    port_open "$PORT" && "$NODE" -e '
        const url = "http://127.0.0.1:" + process.argv[1] + "/mcp"
        fetch(url, {method: "POST", signal: AbortSignal.timeout(3000),
            headers: {"Content-Type":"application/json", Accept:"application/json, text/event-stream"},
            body: JSON.stringify({jsonrpc:"2.0", id:1, method:"initialize",
                params:{protocolVersion:"2025-03-26", capabilities:{}, clientInfo:{name:"health", version:"1"}}})
        }).then(async r => {
            const id = r.headers.get("mcp-session-id")
            const ok = r.ok && (await r.text()).includes("protocolVersion")
            if (id) await fetch(url, {method:"DELETE", headers:{"mcp-session-id":id}, signal:AbortSignal.timeout(1500)}).catch(()=>{})
            process.exit(ok ? 0 : 1)
        }).catch(() => process.exit(1))
    ' "$PORT"
}

# Stops the browser and waits for its DevTools port to close, so the next
# check doesn't find the old one still answering.
stop_browser() {
    stop_pid browser.pid
    wait_for cdp_down || true
}

# Xvnc, as TigerVNC names it; only one that can listen on a Unix socket
# will do, since a TCP port would let anyone on the server watch.
find_xvnc() {
    for name in Xvnc Xtigervnc; do
        path=$(command -v "$name" 2>/dev/null) || continue
        if "$path" -help 2>&1 | grep -q rfbunixpath; then printf %s "$path"; return 0; fi
    done
    return 1
}

# What root must install for the browser to run: a browser when the server
# has none, the virtual screen and xauth when they're missing.
root_packages() {
    packages=""
    if [ "$1" = 0 ]; then packages="chromium"; fi
    if ! find_xvnc >/dev/null; then packages="$packages tigervnc-standalone-server"; fi
    if ! command -v xauth >/dev/null 2>&1; then packages="$packages xauth"; fi
    printf %s "$packages" | sed 's/^ *//'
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

LAUNCH=nohup
if command -v setsid >/dev/null 2>&1; then LAUNCH="setsid nohup"; fi

if [ "$MODE" = probe ]; then
    seen=" "
    count=0
    for name in $BROWSER_COMMANDS; do
        path=$(command -v "$name" 2>/dev/null) || continue
        real=$(readlink -f "$path" 2>/dev/null || printf %s "$path")
        case "$real" in /snap/*) continue ;; esac
        if [ "$(head -c 2 "$real" 2>/dev/null)" = "#!" ] && grep -q "/snap/" "$real" 2>/dev/null; then continue; fi
        case "$seen" in *" $real "*) continue ;; esac
        seen="$seen$real "
        version=$(timeout 15 "$path" --version 2>/dev/null | head -n 1 | tr '\\t' ' ')
        printf 'COBBLE_BROWSER_FOUND=%s\\t%s\\n' "$path" "$version"
        count=$((count + 1))
    done
    printf 'COBBLE_BROWSER_XVNC=%s\\n' "$(find_xvnc || true)"
    printf 'COBBLE_BROWSER_XAUTH=%s\\n' "$(command -v xauth 2>/dev/null || true)"
    missing=$(root_packages "$count")
    if [ -n "$missing" ]; then
        report needs_root "This server is missing: $missing." "apt-get install -y $missing"
    fi
    report none "Found $count browser(s)."
fi

if [ "$MODE" = stop ]; then
    stop_all
    report none "The browser was stopped."
fi

if [ "$MODE" = remove ]; then
    stop_all
    rm -rf "$DIR"
    report none "The browser was removed."
fi

if [ "$MODE" = install ]; then
    if [ -z "$BINARY" ] || [ ! -x "$BINARY" ]; then
        report failed "$BINARY isn't an installed browser on this server. Look for browsers again."
    fi
    missing=$(root_packages 1)
    if [ -n "$missing" ]; then
        report needs_root "This server is missing: $missing." "apt-get install -y $missing"
    fi

    mkdir -p "$DIR/mcp" "$DIR/profiles" "$DIR/output" || report failed "Couldn't make $DIR."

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
    if [ ! -f "$MCP_CLI" ]; then report failed "Playwright MCP wasn't installed."; fi

    # What older versions set up: Playwright's own headless Chromium and its
    # profile, neither used any more.
    rm -rf "$DIR/ms-playwright" "$DIR/profile"

    real=$(readlink -f "$BINARY" 2>/dev/null || printf %s "$BINARY")
    PROFILE="$DIR/profiles/$(printf %s "$real" | tr -c 'A-Za-z0-9._-' '_')"
    XVNC=$(find_xvnc)

    # Another browser picked: stop the one running, so the next start
    # launches the new one.
    if [ -f "$DIR/env.sh" ] && ! grep -qF "BROWSER=$(printf %q "$BINARY")" "$DIR/env.sh"; then
        stop_pid mcp.pid
        stop_browser
    fi

    printf 'NODE=%q\\nMCP_CLI=%q\\nBROWSER=%q\\nPROFILE=%q\\nXVNC=%q\\n' "$NODE" "$MCP_CLI" "$BINARY" "$PROFILE" "$XVNC" >"$DIR/env.sh"
fi

# check, start, and the end of install: start whatever isn't running.
if [ ! -f "$DIR/env.sh" ]; then report none "The browser isn't set up on this server."; fi
. "$DIR/env.sh"
if [ -z "\${BROWSER:-}" ]; then
    report none "This server's browser was set up by an older version. Set it up again to pick one of its own browsers."
fi
if [ ! -x "$BROWSER" ]; then
    report failed "$BROWSER is no longer installed on this server. Look for browsers again and pick another, or reinstall it."
fi
if [ -z "\${XVNC:-}" ] || [ ! -x "$XVNC" ]; then
    missing=$(root_packages 1)
    report needs_root "This server is missing: \${missing:-tigervnc-standalone-server}." "apt-get install -y \${missing:-tigervnc-standalone-server}"
fi
node_network_options
mkdir -p "$DIR/output" "$PROFILE"
cd "$HOME" || exit 1

# The screen: a display number nobody uses, its own X cookie, and VNC on a
# socket only this account can open.
if alive xvnc.pid && socket_up && [ -f "$DIR/display" ]; then
    n=$(cat "$DIR/display")
else
    stop_pid xvnc.pid
    rm -f "$DIR/vnc.sock"
    n=$DISPLAY_FIRST
    while [ -e "/tmp/.X11-unix/X$n" ] || [ -e "/tmp/.X$n-lock" ]; do
        n=$((n + 1))
        if [ "$n" -gt "$((DISPLAY_FIRST + 100))" ]; then report failed "No free X display number on this server."; fi
    done
    auth=""
    if command -v xauth >/dev/null 2>&1; then
        cookie=$(od -An -N16 -tx1 /dev/urandom | tr -d ' \\n')
        rm -f "$DIR/Xauthority"
        xauth -f "$DIR/Xauthority" add ":$n" . "$cookie" >/dev/null 2>&1 && auth="$DIR/Xauthority"
    fi
    $LAUNCH "$XVNC" ":$n" -geometry "\${SCREEN_W}x\${SCREEN_H}" -depth 24 \\
        -rfbunixpath "$DIR/vnc.sock" -rfbunixmode 0600 -SecurityTypes None \\
        -AlwaysShared -FrameRate 20 -nolisten tcp -desktop Cobble \${auth:+-auth "$auth"} \\
        >"$DIR/xvnc.log" 2>&1 </dev/null &
    echo $! >"$DIR/xvnc.pid"
    echo "$n" >"$DIR/display"
    wait_for socket_up || report failed "The virtual screen didn't start: $(tail -c 1500 "$DIR/xvnc.log" 2>/dev/null)"
    # A new screen: the browser on the old one is gone with it.
    stop_browser
fi
export DISPLAY=":$n"
if [ -f "$DIR/Xauthority" ]; then export XAUTHORITY="$DIR/Xauthority"; fi

# The browser, launched as a person would, its window filling the screen.
restarted=0
if ! cdp_up && ! cdp_up; then
    stop_browser
    rm -f "$PROFILE/SingletonLock" "$PROFILE/SingletonSocket" "$PROFILE/SingletonCookie"
    $LAUNCH "$BROWSER" \\
        --user-data-dir="$PROFILE" \\
        --remote-debugging-port="$CDP" \\
        --password-store=basic \\
        --no-first-run --no-default-browser-check --hide-crash-restore-bubble \\
        --window-position=0,0 --window-size="$SCREEN_W,$SCREEN_H" \\
        --disk-cache-size=536870912 \\
        --ignore-gpu-blocklist --disable-gpu-compositing \\
        about:blank \\
        >"$DIR/browser.log" 2>&1 </dev/null &
    echo $! >"$DIR/browser.pid"
    wait_for cdp_up || report failed "The browser didn't start: $(tail -c 1500 "$DIR/browser.log" 2>/dev/null)"
    restarted=1
fi

# Playwright MCP, attached to that browser. A browser started again means
# the MCP's hold on the old one is gone, so it starts again too.
if [ "$restarted" = 1 ] || ! mcp_up; then
    stop_pid mcp.pid
    $LAUNCH "$NODE" "$MCP_CLI" \\
        --cdp-endpoint "http://127.0.0.1:$CDP" \\
        --host 127.0.0.1 --port "$PORT" --allowed-hosts "127.0.0.1:$PORT" \\
        --shared-browser-context \\
        --ignore-roots --allow-unrestricted-file-access \\
        --codegen none --no-webmcp \\
        --output-dir "$DIR/output" --output-max-size 268435456 --file-paths absolute \\
        >"$DIR/mcp.log" 2>&1 </dev/null &
    echo $! >"$DIR/mcp.pid"
    wait_for mcp_up || report failed "Playwright MCP didn't start: $(tail -c 1500 "$DIR/mcp.log" 2>/dev/null)"
fi

report ready "The browser is running."
`;
}
